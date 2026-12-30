// battle_combat.js
// Part 3 of 4 of the split Battle System:
// Long-press preview helpers, movement & trail hazards, weapon/obstacle attacks,
// follow-up strikes, full attack & spell pipelines, and swallow escape logic.

// =============================================================================
// SECTION 1: TOUCH PREVIEW & COMBAT UTILITY HELPERS
// =============================================================================

/**
 * Starts a 500ms long-press timer to preview AoE shapes on touch devices.
 */
function startLongPress(x, y) {
    isLongPressing = false;
    ignoreNextClick = false;
    longPressTimer = setTimeout(() => {
        isLongPressing = true;
        previewAoE(x, y, true);
    }, 500);
}

/**
 * Ends the long-press timer, hiding previews and swallowing the trailing click.
 */
function endLongPress() {
    clearTimeout(longPressTimer);
    previewAoE(0, 0, false);
    if (isLongPressing) {
        ignoreNextClick = true;
    }
    isLongPressing = false;
}

/**
 * Cancels an active long-press without suppressing the next click.
 */
function cancelLongPress() {
    clearTimeout(longPressTimer);
    previewAoE(0, 0, false);
    isLongPressing = false;
}

/**
 * Adds a Poisoning stack (from Antspur Injection). At 3 stacks, converts
 * into true Poison (5% Max HP/turn, or 1% on bosses).
 */
function applyPoisoningStack(target) {
    if (!target || !target.isAlive()) return;

    if (!target.statusEffects.poisoning) {
        target.statusEffects.poisoning = { stacks: 0, duration: 5 };
    }
    target.statusEffects.poisoning.stacks += 1;
    target.statusEffects.poisoning.duration = 5;

    if (target.statusEffects.poisoning.stacks >= 3) {
        delete target.statusEffects.poisoning;
        const percent = target.isBoss ? 0.01 : 0.05;
        const poisonDmg = Math.max(1, Math.floor(target.maxHp * percent));

        applyStatusEffect(target, 'poison', {
            duration: 5,
            damage: poisonDmg,
            source: player.name
        }, "Accumulated Decay");
        addToLog(`${target.name} is overcome by the toxins! (True Poison)`, "text-green-500 font-bold");
    } else {
        addToLog(`${target.name}: Poisoning Stacks (${target.statusEffects.poisoning.stacks}/3)`, "text-green-200");
    }
}

/**
 * Handles Void Rift closure damage for any expired portals.
 */
function updateRiftMechanics() {
    if (!Array.isArray(gameState.gridObjects)) return;

    for (let i = gameState.gridObjects.length - 1; i >= 0; i--) {
        const obj = gameState.gridObjects[i];
        if (obj.type !== 'portal' || obj.subtype !== 'void_rift' || obj.duration > 0) continue;

        addToLog("The Rift collapses violently!", "text-purple-500 font-bold");

        const victims = [player, player.npcAlly, ...currentEnemies]
            .filter(entity => entity && entity.isAlive() && entity.x === obj.x && entity.y === obj.y);

        victims.forEach(v => {
            const dmg = Math.floor(v.maxHp * 0.25);
            v.takeDamage(dmg, { element: 'void', ignore_defense: true });
            addToLog(`${v.name} is crushed by the closing rift! (-${dmg})`, "text-red-400");
            if (typeof createFloatingText === 'function') {
                createFloatingText(v.x, v.y, `-${dmg}`, "text-red-500");
            }
        });

        gameState.gridObjects.splice(i, 1);
    }
}

/**
 * Recursively chains a Reaper strike to the nearest living foe in range after a kill.
 */
async function triggerGrimHarvestChain(previousTarget) {
    if (gameState.battleEnded) return;

    const weaponRange = _getPlayerWeaponRange();
    const candidates = currentEnemies.filter(e =>
        e.isAlive() &&
        e !== previousTarget &&
        Math.max(Math.abs(e.x - player.x), Math.abs(e.y - player.y)) <= weaponRange
    );

    if (candidates.length === 0) {
        addToLog("The harvest ends (No targets in range).", "text-gray-500 italic");
        return;
    }

    candidates.sort((a, b) =>
        (Math.abs(a.x - player.x) + Math.abs(a.y - player.y)) -
        (Math.abs(b.x - player.x) + Math.abs(b.y - player.y))
    );
    const nextVictim = candidates[0];

    await new Promise(r => setTimeout(r, 250));
    addToLog(`Grim Harvest momentum carries to ${nextVictim.name}!`, "text-cyan-300 font-bold");

    player.tempAttackMods = { description: "Grim Harvest", multiplier: 1.0 };
    await performPlayerAttack(nextVictim);
    delete player.tempAttackMods;

    if (!nextVictim.isAlive()) {
        await triggerGrimHarvestChain(nextVictim);
    }
}

// =============================================================================
// SECTION 2: PLAYER MOVEMENT & DRIVE-BY EFFECTS
// =============================================================================

/**
 * Moves the player along an A* path to `(x, y)`, respecting stance locks,
 * flight, phasing, terrain step costs, traps, portals, and Flowing Curvature.
 */
async function movePlayer(x, y) {
    const cancelMove = (message, color = 'text-red-400') => {
        addToLog(message, color);
        gameState.action = null;
        document.querySelectorAll('.grid-cell').forEach(c => c.classList.remove('walkable'));
        isProcessingAction = false;
    };

    // 1. Stance & Status Root Checks
    if (player.skillToggles?.['phalanx_formation']) {
        cancelMove("Iron Bastion makes you immovable! Toggle it off to move.", "text-gray-400");
        return;
    }
    if (player.skillToggles?.['vital_stasis']) {
        cancelMove("You are rooted in Vital Stasis and cannot move!", "text-green-400");
        return;
    }
    if (player.skillToggles?.['world_turtle_formation']) {
        cancelMove("You are anchored in your defensive stance and cannot move!", "text-red-400");
        return;
    }
    if (player.statusEffects?.rooted) {
        cancelMove("You are rooted and cannot move!", "text-red-400");
        return;
    }

    // 2. Flight & Phasing Flags (single source of truth from engine_world.js)
    const isFlying = typeof _isPlayerFlying === 'function' ? _isPlayerFlying() : (player.race === 'Pinionfolk');
    const isPhasing = typeof _isPlayerPhasing === 'function' ? _isPlayerPhasing() : Boolean(player.skillToggles?.['nihility_form']);
    const windFlight = Boolean(player.skillToggles?.['take_flight']);

    // 3. Destination Validation
    const occupiedByEntity =
        currentEnemies.some(e => e.x === x && e.y === y && e.isAlive()) ||
        (player.npcAlly?.hp > 0 && !player.npcAlly.isFled && player.npcAlly.x === x && player.npcAlly.y === y) ||
        (gameState.activeDrone?.isAlive() && gameState.activeDrone.x === x && gameState.activeDrone.y === y) ||
        (gameState.npcActiveDrone?.isAlive() && gameState.npcActiveDrone.x === x && gameState.npcActiveDrone.y === y);

    if (occupiedByEntity) {
        cancelMove("You cannot land on an occupied space!");
        return;
    }
    if (gameState.tempObstacles?.some(obs => obs.x === x && obs.y === y)) {
        cancelMove("You cannot move there, the ground is scorched!", "text-orange-400");
        return;
    }

    const targetObj = gameState.gridObjects.find(o => o.x === x && o.y === y);
    if (targetObj && (targetObj.type === 'terrain' || targetObj.type === 'totem' || (targetObj.type === 'obstacle' && !isFlying && !isPhasing))) {
        cancelMove("You can't move there, it's blocked!");
        return;
    }
    if (!isPhasing && isCellBlocked(x, y, false, isFlying)) {
        cancelMove("You can't move there, it's blocked!");
        return;
    }

    // 4. Calculate Movement Budget (single source of truth via Player.getMovementSpeed())
    let moveDistance = player.getMovementSpeed();
    if (player.statusEffects?.drenched && player.isSkillActive('crashing_wake')) {
        moveDistance = Math.max(1, Math.floor(moveDistance / 2));
    }

    // 5. Pathfinding & Step Loop
    const path = findPath({ x: player.x, y: player.y }, { x, y }, isFlying);
    if (!path || path.length <= 1) {
        cancelMove("No path found or destination unreachable.");
        return;
    }

    player.hasMovedThisTurn = true;
    gameState.isPlayerTurn = false;

    // Reset stationary weapon momentum stacks on move
    if (player.combatTags) {
        if (player.combatTags.momentumStacks > 0) {
            player.combatTags.momentumStacks = 0;
            player.combatTags.momentumLastTarget = null;
            addToLog("Hammer Momentum lost.", "text-gray-400");
        }
        if (player.combatTags.hewingStacks > 0) {
            player.combatTags.hewingStacks = 0;
            player.combatTags.hewingLastTarget = null;
        }
    }

    // Slipstream Velocity: Takeoff Knockback
    if (player.hasSkill('slipstream_velocity') && windFlight) {
        await triggerSlipstreamKnockback(player.x, player.y);
    }

    const enemiesHitThisMove = new Set();
    let remainingMovement = moveDistance;
    let stepIndex = 1;

    while (remainingMovement > 0 && stepIndex < path.length) {
        await new Promise(resolve => setTimeout(resolve, 140));

        const nextStep = path[stepIndex];
        const stepObj = gameState.gridObjects.find(o => o.x === nextStep.x && o.y === nextStep.y);

        // Sync movement step cost with findPath & findReachableCells
        let stepCost = 1;
        if (!isFlying && stepObj) {
            if (stepObj.subtype === 'jagged_earth') stepCost = 3;
            else if (stepObj.subtype === 'thorny_vine') stepCost = 2;
            else if (stepObj.type === 'trap') stepCost = 3;
        }

        if (remainingMovement < stepCost) {
            addToLog("The terrain is too difficult to traverse further.", "text-orange-400");
            break;
        }
        if (gameState.tempObstacles?.some(obs => obs.x === nextStep.x && obs.y === nextStep.y)) {
            addToLog("You halt before stepping into the blazing wreckage!", "text-orange-400");
            break;
        }

        const prevX = player.x;
        const prevY = player.y;
        if (nextStep.x !== prevX) player.facing = nextStep.x > prevX ? 1 : -1;
        player.x = nextStep.x;
        player.y = nextStep.y;
        player.tilesMovedThisTurn++;

        // Dryad's Embrace trail vines
        if (player.isSkillActive('dryads_embrace') && isElementalStateActive('nature')) {
            spawnThornyVine(prevX, prevY, 2);
        }

        // Voltaic Momentum charge accumulation
        if (player.isSkillActive('voltaic_momentum')) {
            player.staticCharge = Math.min(5, (player.staticCharge || 0) + 1);
            if (player.staticCharge === 5) addToLog("You are fully charged!", "text-yellow-300 font-bold");
        }

        // Trap check (Caltrops)
        if (!isFlying) {
            const trapIdx = gameState.gridObjects.findIndex(
                o => o.x === player.x && o.y === player.y && o.type === 'trap' && o.subtype === 'caltrops'
            );
            if (trapIdx !== -1) {
                const trap = gameState.gridObjects[trapIdx];
                player.takeDamage(Math.max(1, Math.floor(player.maxHp * trap.damagePercent)), { ignore_defense: true });
                addToLog("You stepped on Caltrops!", "text-red-500 font-bold");
                gameState.gridObjects.splice(trapIdx, 1);
                renderBattleGrid();
                checkPortalEntry(player);
                break;
            }
        }

        // Void Rift portal teleport
        if (checkPortalEntry(player)) {
            updateTotemAuras(player);
            break;
        }

        updateTotemAuras(player);
        renderBattleGrid();

        remainingMovement -= stepCost;
        stepIndex++;

        // Jagged Earth damage
        if (!isFlying && stepObj?.subtype === 'jagged_earth') {
            player.takeDamage(Math.max(1, Math.floor(player.maxHp * 0.05)), { ignore_defense: true });
            addToLog("You are cut by the Jagged Earth!", "text-red-400");
            if (!player.isAlive()) break;
        }

        // Flowing Curvature (Tidal Momentum) drive-by slashes
        if (player.skillToggles?.['flowing_curvature']) {
            const adj = [
                { x: player.x + 1, y: player.y }, { x: player.x - 1, y: player.y },
                { x: player.x, y: player.y + 1 }, { x: player.x, y: player.y - 1 }
            ];
            for (const n of adj) {
                const enemy = currentEnemies.find(e => e.x === n.x && e.y === n.y && e.isAlive());
                if (!enemy || enemiesHitThisMove.has(enemy) || player.mp < 10) continue;

                player.mp -= 10;
                updateStatsView();
                addToLog(`Flowing Curvature strikes ${enemy.name}!`, "text-cyan-300");

                const weapon = player.equippedWeapon;
                const baseRoll = rollDice(weapon.damage[0], weapon.damage[1], "Flowing Curvature").total;
                const totalAtk = baseRoll + player.physicalDamageBonus;
                const mainDmg = Math.floor(totalAtk * 0.75);

                const res = enemy.takeDamage(mainDmg, { element: player.weaponElement }, player);
                logDamageCalculation({
                    source: "Flowing Curvature",
                    targetName: enemy.name,
                    baseDamage: baseRoll,
                    steps: [{ description: "Drive-By (75%)", value: `${totalAtk} x 0.75`, result: mainDmg }],
                    finalDamage: res.damageDealt
                });
                enemiesHitThisMove.add(enemy);

                // Slipstream Cascade wind shear
                if (player.hasSkill('slipstream_cascade') && player.hasSkill('flash_of_flurry')) {
                    const splashOffsets = [{ x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }];
                    let hitSplash = false;
                    for (const off of splashOffsets) {
                        const sx = enemy.x + off.x;
                        const sy = enemy.y + off.y;
                        if (sx === player.x && sy === player.y) continue;
                        const splashTarget = currentEnemies.find(e => e.x === sx && e.y === sy && e.isAlive());
                        if (splashTarget) {
                            hitSplash = true;
                            const splashDmg = Math.max(1, Math.floor(totalAtk * 0.50));
                            splashTarget.takeDamage(splashDmg, { element: player.weaponElement }, player);
                        }
                    }
                    if (hitSplash) addToLog("Slipstream Cascade cuts nearby foes!", "text-cyan-200 text-sm");
                }
            }
        }
    }

    // Safety push-out if phasing ended inside a solid tile
    const endObj = gameState.gridObjects.find(o => o.x === player.x && o.y === player.y);
    if (endObj && ['obstacle', 'terrain', 'totem'].includes(endObj.type) && !isFlying) {
        addToLog("Reality snaps back! You are pushed out of the solid matter!", "text-purple-400");
        const neighbors = [{ x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }];
        const safe = neighbors.find(n => !isCellBlocked(player.x + n.x, player.y + n.y, false, false));
        if (safe) {
            player.x += safe.x;
            player.y += safe.y;
        } else {
            player.takeDamage(999, { ignore_defense: true, undodgeable: true });
            addToLog("You materialized inside a wall and were crushed.", "text-red-600 font-bold");
        }
    }

    // Slipstream Velocity: Landing Knockback
    if (player.hasSkill('slipstream_velocity') && windFlight) {
        await triggerSlipstreamKnockback(player.x, player.y);
    }

    renderBattleGrid();
    if (!gameState.battleEnded) checkBattleStatus(true);
    finalizePlayerAction();
}

async function performAttackOnObstacle(obstacle) {
    const range = _getPlayerWeaponRange();
    if (Math.abs(player.x - obstacle.x) + Math.abs(player.y - obstacle.y) > range) {
        addToLog("You are too far away to attack the obstacle!", 'text-red-400');
        isProcessingAction = false;
        return;
    }

    gameState.isPlayerTurn = false;
    addToLog("You attack the obstacle!", "text-yellow-300");

    const weapon = player.equippedWeapon || WEAPONS['fists'];
    const obsDist = Math.abs(player.x - obstacle.x) + Math.abs(player.y - obstacle.y);
    const atkStyle = typeof getWeaponAttackStyle === 'function' ? getWeaponAttackStyle(weapon, obsDist) : 'slash';
    const atkEl = (player.weaponElement && player.weaponElement !== 'none') ? player.weaponElement : 'physical';
    if (atkStyle === 'projectile' && typeof animateRangedProjectile === 'function') {
        await animateRangedProjectile(player, obstacle, { element: atkEl });
    } else if (typeof animateMeleeAttack === 'function') {
        await animateMeleeAttack(player, obstacle, { style: atkStyle, element: atkEl });
    }

    obstacle.hp -= 1;
    if (obstacle.hp <= 0) {
        addToLog(`You destroyed the ${obstacle.name}!`, "text-green-400");

        const dropChance = 0.1 + (player.totalLuck / 200);
        if (player.rollForEffect(dropChance, 'Obstacle Seed Drop')) {
            const chosenRarity = choices(['Common', 'Uncommon', 'Rare'], [70, 25, 5]);
            const availableSeeds = Object.keys(ITEMS).filter(key => {
                const d = ITEMS[key];
                return d && (d.type === 'seed' || d.type === 'sapling') && d.rarity === chosenRarity;
            });
            if (availableSeeds.length > 0) {
                player.addToInventory(availableSeeds[Math.floor(Math.random() * availableSeeds.length)], 1);
            }
        }

        const idx = gameState.gridObjects.indexOf(obstacle);
        if (idx > -1) gameState.gridObjects.splice(idx, 1);
    }

    renderBattleGrid();
    finalizePlayerAction();
}

async function performShieldFollowUpAttack(target) {
    if (!target || !target.isAlive()) return;

    const shield = player.equippedShield;
    const isQuicksilver = player.skillToggles?.['quicksilver_reaction'] && player.equippedWeapon?.class === 'Thrusting Sword';
    const hasEffect = Boolean(shield?.effect?.attack_follow_up);
    if (!hasEffect && !isQuicksilver) return;

    let damage = hasEffect && shield.effect.attack_follow_up.damage
        ? rollDice(...shield.effect.attack_follow_up.damage, 'Shield Follow-up').total
        : (shield?.defense || 2);

    // Fixed: uses real Player stats instead of nonexistent `getCharacterStat(player, 'dexterity')`
    if (isQuicksilver) {
        damage += (player.luck + player.bonusLuck);
        damage = Math.floor(damage * 1.5);
    } else if (player.isSkillActive('shield_mastery')) {
        damage += Math.floor((player.strength + player.bonusStrength) / 2);
    }

    const skillName = isQuicksilver ? "Quicksilver Reaction" : `${shield.name} Retaliation`;
    const calcLog = {
        source: skillName,
        targetName: target.name,
        baseDamage: damage,
        steps: [{ description: "Base Bash", value: `${damage}`, result: damage }]
    };

    const attackEffects = { element: player.shieldElement || 'none', attacker: player };
    if (isQuicksilver) {
        attackEffects.ignore_defense = 0.25;
        calcLog.steps.push({ description: "Velocity Pierce", value: "25%", result: "Ignored" });
    }

    const res = target.takeDamage(damage, attackEffects, player);
    if (attackEffects.element === 'light' && target.hp <= 0) target.killedByLight = true;
    if (res.defenseSteps) calcLog.steps = calcLog.steps.concat(res.defenseSteps);
    calcLog.finalDamage = res.damageDealt;

    addToLog(`${skillName} slams into ${target.name} for <span class="font-bold text-orange-400">${res.damageDealt}</span> damage!`, isQuicksilver ? "text-cyan-300 font-bold" : "text-orange-400");
    logDamageCalculation(calcLog);

    let stunChance = isQuicksilver ? 0.40 : 0.0;
    if (hasEffect && shield.effect.attack_follow_up.paralyze_chance > stunChance) {
        stunChance = shield.effect.attack_follow_up.paralyze_chance;
    }

    if (target.isAlive() && player.rollForEffect(stunChance, "Shield Stun")) {
        const duration = hasEffect && shield.effect.attack_follow_up.duration
            ? shield.effect.attack_follow_up.duration + 1
            : 1;
        applyStatusEffect(target, 'paralyzed', { duration }, player.name);
    }

    if (!gameState.battleEnded) checkBattleStatus(true);
}

// =============================================================================
// SECTION 4: PRIMARY WEAPON ATTACK PIPELINE
// =============================================================================

async function performAttack(targetOrIndex, options = {}) {
    if (Array.isArray(targetOrIndex)) {
        for (const t of targetOrIndex) {
            await performAttack(t, options);
        }
        return { damageDealt: 0 };
    }

    let target = typeof targetOrIndex === 'number' ? currentEnemies[targetOrIndex] : targetOrIndex;
    if (target && typeof target.isAlive !== 'function') {
        target = (target.x !== undefined && target.y !== undefined)
            ? currentEnemies.find(e => e.x === target.x && e.y === target.y && e.isAlive())
            : null;
    }

    if (!target || !target.isAlive()) {
        isProcessingAction = false;
        if (typeof renderBattleGrid === 'function') renderBattleGrid();
        return { damageDealt: 0 };
    }

    const weapon = player.equippedWeapon || WEAPONS['fists'];
    const isEntity = typeof target.takeDamage === 'function';
    const isInitiation = options.isInitiation !== false;
    const strikeIndex = options.strikeIndex || 1;
    const preventFollowUp = Boolean(options.preventFollowUp);
    const sourceLabel = options.sourceLabel || player.tempAttackMods?.description || "Player Attack";

    // --- 1. INITIATION (Range Check & Bow Barrage Loop) ---
    if (isInitiation) {
        const weaponRange = _getPlayerWeaponRange();
        if (Math.abs(player.x - target.x) + Math.abs(player.y - target.y) > weaponRange) {
            addToLog("You are too far away to attack!", 'text-red-400');
            isProcessingAction = false;
            return { damageDealt: 0 };
        }

        gameState.isPlayerTurn = false;

        // Hailstorm / Spectral Hail loop
        if (player.skillToggles?.['barrage'] && weapon.class === 'Bow') {
            const isSoul = player.isSkillActive('soul_barrage');
            const damageMult = isSoul ? 0.55 : 0.40;
            const mpCost = isSoul ? 7 : 5;
            const skillName = isSoul ? "Spectral Hail" : "Hailstorm";
            const isMarked = target.isMarked || target.statusEffects?.bow_mark;
            const totalShots = (isMarked && player.isSkillActive('pin_cushion')) ? 4 : 3;

            addToLog(`${player.name} begins ${skillName}!`, "text-purple-300 font-bold");
            gameState.suppressTurnEnd = true;

            for (let i = 0; i < totalShots; i++) {
                if (!target.isAlive() || gameState.battleEnded) break;
                const currentCost = i === 3 ? 0 : mpCost;
                if (player.mp < currentCost) {
                    addToLog("Not enough MP to continue barrage.", "text-gray-500");
                    break;
                }
                if (currentCost > 0) { player.mp -= currentCost; updateStatsView(); }
                else addToLog("Cruel Opportunity! Free bonus shot!", "text-yellow-300 text-xs");

                player.tempAttackMods = { multiplier: damageMult, description: `${skillName} (Shot ${i + 1})` };
                await performAttack(target, { isInitiation: false, strikeIndex: i === 0 ? 1 : 2, preventFollowUp: true });
                delete player.tempAttackMods;
                await new Promise(r => setTimeout(r, 180));
            }

            gameState.suppressTurnEnd = false;
            checkBattleStatus(true);
            finalizePlayerAction();
            return { damageDealt: 0 };
        }
    }

    // --- 2. SETUP & DICE ---
    player.hasAttackedThisTurn = true;
    player.stealthBrokenThisTurn = true;

    // Player accuracy / fumble debuff check (e.g., from Mysterious Concoctions)
    if (isEntity) {
        if (player.statusEffects?.inaccurate && Math.random() < Math.abs(player.statusEffects.inaccurate.accuracy || 0.20)) {
            addToLog("Your blurred vision makes your attack miss!", "text-gray-400");
            if (isInitiation) finalizePlayerAction();
            return { damageDealt: 0 };
        }
        if (player.statusEffects?.fumble && Math.random() < (player.statusEffects.fumble.chance || 0.20)) {
            addToLog("Your trembling hands fumble the strike!", "text-red-400");
            if (isInitiation) finalizePlayerAction();
            return { damageDealt: 0 };
        }
        if (target.statusEffects?.invisible && Math.random() < 0.50) {
            addToLog(`Your attack swings through empty air—${target.name} is invisible!`, "text-purple-300");
            if (isInitiation) finalizePlayerAction();
            return { damageDealt: 0 };
        }
    }

    const calcLog = { source: sourceLabel, targetName: isEntity ? target.name : "Ground", baseDamage: 0, steps: [], finalDamage: 0 };
    const messageLog = [];
    const attackEffects = { element: player.weaponElement || 'none', attacker: player };

    // Elemental Sword dynamically adopts the last spell element cast when unenchanted
    const dynamicSwordEl = (
        player.weaponElement === 'none' &&
        weapon.key === 'elemental_sword' &&
        gameState.lastSpellElement &&
        !['none', 'healing'].includes(gameState.lastSpellElement)
    ) ? gameState.lastSpellElement : null;

    if (dynamicSwordEl) {
        attackEffects.element = dynamicSwordEl;
    } else if (player.weaponElement === 'none' && weapon.damageType && weapon.damageType !== 'physical' && weapon.damageType !== 'elemental') {
        attackEffects.element = weapon.damageType === 'holy' ? 'light' : (weapon.damageType === 'necrotic' ? 'void' : weapon.damageType);
    }

    const attackDamageDice = [...getEffectiveWeaponDice(weapon, player)];

    // Lance: God-Eater (+2 dice steps vs Legendary/Boss)
    if (isEntity && weapon.class === 'Lance' && player.isSkillActive('divine_slayer')) {
        if (target.isBoss || target.rarityData?.key === 'legendary') {
            const prog = typeof DICE_PROGRESSION !== 'undefined' ? DICE_PROGRESSION : [1, 2, 4, 6, 8, 10, 12, 16, 20];
            const idx = prog.indexOf(attackDamageDice[1]);
            if (idx !== -1) {
                const newSides = prog[Math.min(prog.length - 1, idx + 2)];
                if (newSides > attackDamageDice[1]) {
                    calcLog.steps.push({ description: "God-Eater (Dice Up)", value: `d${attackDamageDice[1]}→d${newSides}`, result: "Active" });
                    attackDamageDice[1] = newSides;
                }
            }
        }
    }

    // --- 3. CRITICAL HIT EVALUATION ---
    let isCrit = false;
    let forceCrit = false;

    // Rogue Signature: Assassinate (auto-crit on untouched full-HP target)
    if (
        isEntity && player._classKey === 'rogue' && player.signatureAbilityToggleActive &&
        target.hp === target.maxHp && !target.hasDealtDamageThisEncounter
    ) {
        forceCrit = true;
        messageLog.push("ASSASSINATE!");
    }

    // Dagger Passive: First Blood (15 MP guaranteed crit on first attack)
    if (
        isEntity && !forceCrit && weapon.class === 'Dagger' &&
        player.isSkillActive('sneak_attack') && !player.encounterFlags?.firstBloodUsed && player.mp >= 15
    ) {
        player.mp -= 15;
        player.encounterFlags = player.encounterFlags || {};
        player.encounterFlags.firstBloodUsed = true;
        forceCrit = true;
        messageLog.push("FIRST BLOOD!");
        updateStatsView();
    }

    const isRangerMarked = isEntity && target.isMarked && target === gameState.markedTarget;
    const isBloodSynergy = Boolean(player.skillToggles?.['rite_old_gods'] && player.skillToggles?.['crimson_feast']);
    const canCrit = forceCrit ||
        weapon.class === 'Dagger' ||
        Boolean(weapon.critChance > 0 || weapon.effect?.critChance > 0) ||
        Boolean(player.statusEffects?.buff_whetstone?.critEnable) ||
        Boolean(player.tempCritChanceFlat > 0) ||
        Boolean(player.tempAttackMods?.critChanceFlat > 0) ||
        Boolean(player.skillToggles?.['mountain_magic_arts'] && weapon.class === 'Hammer') ||
        Boolean(player.isSkillActive('predators_wisdom') && player.skillToggles?.['crimson_feast'] && weapon.class === 'Axe') ||
        Boolean(player.statusEffects?.buff_sepulchral) ||
        isRangerMarked ||
        isBloodSynergy;

    if (canCrit) {
        let critChance = player.critChance;
        if (player.tempCritChanceFlat) critChance += player.tempCritChanceFlat;
        if (player.tempAttackMods?.critChanceFlat) critChance += player.tempAttackMods.critChanceFlat;
        if (weapon.class === 'Dagger') critChance += 0.10;
        if (weapon.effect?.critChance) critChance += weapon.effect.critChance;
        if (player.statusEffects?.buff_sepulchral) critChance += 0.25;
        if (player.statusEffects?.buff_whetstone?.critEnable) critChance += 0.10;
        if (player.statusEffects?.bonus_crit?.critChance) critChance += player.statusEffects.bonus_crit.critChance;
        if (player.statusEffects?.buff_shroud || player.statusEffects?.buff_voidwalker) critChance *= 1.5;
        if (player.isSkillActive('sharpened_dagger') && weapon.class === 'Dagger') critChance += 0.10;
        if (player.skillToggles?.['precision_training'] && weapon.class === 'Dagger') critChance += 0.10;
        if (player.skillToggles?.['mountain_magic_arts'] && weapon.class === 'Hammer') critChance += 0.05;
        if (player.isSkillActive('predators_wisdom') && player.skillToggles?.['crimson_feast'] && weapon.class === 'Axe' && !player.tempAttackMods) {
            critChance += 0.05;
        }
        if (isRangerMarked) critChance += 0.10;
        if (isBloodSynergy) critChance += 0.10;
        critChance = Math.min(1.0, critChance);

        calcLog.steps.push({ description: "Crit Chance", value: `${(critChance * 100).toFixed(0)}%`, result: forceCrit ? "FORCED" : "" });

        if (forceCrit || player.rollForEffect(critChance, 'Crit Roll')) {
            isCrit = true;
            if (!forceCrit) messageLog.push("CRITICAL HIT!");
            if (player.isSkillActive('sneak_attack_passive') && weapon.class === 'Dagger') {
                attackDamageDice[0] *= 2;
                calcLog.steps.push({ description: "Vital Precision", value: "Dice x2", result: `${attackDamageDice[0]}d${attackDamageDice[1]}` });
            }
        }
    }

    // --- 4. BASE WEAPON ROLL (+ Fighter Weapon Mastery reroll on 1s) ---
    let rollResult = rollDice(attackDamageDice[0], attackDamageDice[1], sourceLabel);
    if (player._classKey === 'fighter' && player.signatureAbilityToggleActive && rollResult.rolls.includes(1)) {
        const rerollCost = attackDamageDice[1];
        if (player.mp >= rerollCost) {
            player.mp -= rerollCost;
            rollResult = rollDice(attackDamageDice[0], attackDamageDice[1], `${sourceLabel} (Weapon Mastery Reroll)`);
            addToLog(`Weapon Mastery rerolls your attack! (-${rerollCost} MP)`, 'text-yellow-300 text-xs');
            updateStatsView();
        }
    }

    let baseWeaponDamage = rollResult.total;
    calcLog.steps.push({ description: isCrit ? "Base Roll (Crit)" : "Base Roll", value: rollResult.rolls.join('+'), result: baseWeaponDamage });

    // Iron Mountain bonus (+1d4)
    if (player.skillToggles?.['iron_mountain'] && weapon.class === 'Hand-to-Hand') {
        const imRoll = rollDice(1, 4, 'Iron Mountain').total;
        baseWeaponDamage += imRoll;
        calcLog.steps.push({ description: "Iron Mountain", value: `+${imRoll}`, result: baseWeaponDamage });
    }

    // Ranger Hunter's Mark bonus (+1d8)
    if (isRangerMarked) {
        const markRoll = rollDice(1, 8, "Hunter's Mark").total;
        baseWeaponDamage += markRoll;
        calcLog.steps.push({ description: "Hunter's Mark", value: `+${markRoll}`, result: baseWeaponDamage });
    }

    // Bow Titanfall bonus (+1d8 or +1d10 vs Boss/Legendary)
    if (isEntity && player.isSkillActive('colossus_slayer') && weapon.class === 'Bow') {
        if (target.isMarked || target.statusEffects?.bow_mark) {
            const isBig = target.isBoss || target.rarityData?.key === 'legendary';
            const titanRoll = rollDice(1, isBig ? 10 : 8, "Titanfall").total;
            baseWeaponDamage += titanRoll;
            calcLog.steps.push({ description: isBig ? "Titanfall (Boss)" : "Titanfall", value: `+${titanRoll}`, result: baseWeaponDamage });
        }
    }

    // --- 5. ON-HIT INFUSION & FOLLOW-UP DICE ---
    const elements = ['fire', 'water', 'earth', 'wind', 'lightning', 'nature', 'light', 'void', 'ice'];
    const followUpSources = [
        { condition: () => player.statusEffects.buff_blade_of_fire, name: "Blade of Fire", element: 'fire', dice: [1, 8], cost: 0 },
        { condition: () => player.statusEffects.skill_force_infusion, name: "Kinetic Infusion", element: 'physical', dice: [1, 8], cost: 0 },
        {
            condition: () => player.statusEffects.buff_frozen_armament,
            name: "Frozen Armament", element: 'water', dice: [1, 8], cost: 0,
            onHit: (t) => {
                if (!isEntity || !t.isAlive()) return;
                if (!t.statusEffects.frostbite) {
                    t.statusEffects.frostbite = { name: "Frostbite", duration: 3, stacks: 0, multiplier: 1.05 };
                }
                t.statusEffects.frostbite.stacks += 1;
                t.statusEffects.frostbite.duration = 3;
            }
        },
        { condition: () => player.statusEffects.buff_keraunos_charge, name: "Keraunos' Charge", element: 'lightning', dice: [1, 8], cost: 0 },
        { condition: () => player.statusEffects.buff_decaying_touch, name: "Decaying Touch", element: 'nature', dice: () => [1, getNatureDiceSize(8)], cost: 0 },
        { condition: () => player.skillToggles?.['crucible_of_the_beast'], name: "Beast Strike", element: 'nature', dice: () => [2, getNatureDiceSize(6)], cost: 20 },
        { condition: () => player.skillToggles?.['wrathful_smite'], name: "Benediction of Fire", element: 'light', dice: () => [2, getLightDiceSize(8)], cost: 30 },
        { condition: () => player.skillToggles?.['tectonic_edge'], name: "Tectonic Edge", element: 'earth', dice: [1, 8], cost: 0 },
        { condition: () => player.skillToggles?.['entropy_edge'], name: "Entropy Edge", element: 'void', dice: [1, 10], cost: 0 },
        { condition: () => player.skillToggles?.['zephyrs_edge'], name: "Zephyr's Edge", element: 'wind', dice: [1, 8], cost: 0 },
        { condition: () => player.tempAttackMods?.skillName === "Michaella's Verdict", name: "Holy Smite", element: 'light', dice: () => [2, getLightDiceSize(8)], cost: 0 },
        { condition: () => player.tempAttackMods?.skillName === "Hallowed Barrage", name: "Hallowed Light", element: 'light', dice: () => [1, getLightDiceSize(4)], cost: 0 },
        {
            condition: () => player.statusEffects.buff_elemental_grease,
            name: "Weapon Grease",
            element: () => player.statusEffects.buff_elemental_grease?.element || 'physical',
            dice: () => player.statusEffects.buff_elemental_grease?.damage || [1, 8],
            cost: 0
        },
        {
            condition: () => elements.some(el => player.statusEffects[`buff_${el}_infusion`]) ||
                (player.weaponElement && !['physical', 'none'].includes(player.weaponElement)) ||
                Boolean(dynamicSwordEl),
            name: () => {
                const buffEl = elements.find(el => player.statusEffects[`buff_${el}_infusion`]);
                if (buffEl) return `Elemental Infusion (${capitalize(buffEl)})`;
                if (dynamicSwordEl) return `Elemental Echo (${capitalize(dynamicSwordEl)})`;
                return `Innate Infusion (${capitalize(player.weaponElement)})`;
            },
            element: () => elements.find(el => player.statusEffects[`buff_${el}_infusion`]) || dynamicSwordEl || player.weaponElement || 'physical',
            dice: () => {
                const isConsumable = elements.some(el => player.statusEffects[`buff_${el}_infusion`]);
                let sides = player.hasSkill('greater_infusion') ? 10 : 8;
                if (weapon.key === 'elemental_sword') sides = sides === 8 ? 10 : 12;
                const count = (isConsumable && player.hasSkill('essence_mastery')) ? 2 : 1;
                return [count, sides];
            },
            cost: 0
        }
    ];

    for (const src of followUpSources) {
        if (!src.condition()) continue;
        if (src.cost > 0) {
            if (player.mp < src.cost) continue;
            player.mp -= src.cost;
            updateStatsView();
        }
        const dName = typeof src.name === 'function' ? src.name() : src.name;
        const [dCount, dSides] = typeof src.dice === 'function' ? src.dice() : src.dice;
        let roll = rollDice(dCount, dSides, dName).total;
        if (dName === "Weapon Grease" && player.statusEffects.buff_sepulchral?.greaseMult) {
            roll = Math.floor(roll * player.statusEffects.buff_sepulchral.greaseMult);
        }
        baseWeaponDamage += roll;
        calcLog.steps.push({ description: dName, value: `+${roll} (${dCount}d${dSides})`, result: baseWeaponDamage });

        if (src.onHit && isEntity && target.isAlive()) src.onHit(target);
        const el = typeof src.element === 'function' ? src.element() : src.element;
        if (attackEffects.element === 'none' || attackEffects.element === 'physical') {
            attackEffects.element = el;
        }
    }

    // Insatiable Void + Entropy Edge shred (applies real `shredded` status so Enemy.takeDamage & grid icon read it)
    if (isEntity && player.statusEffects.buff_insatiable_void?.voidShred > 0) {
        applyStatusEffect(target, 'shredded', {
            name: "Void Shred", type: 'debuff', duration: 3, stacks: 1, defenseMult: 0.90, icon: '💔'
        }, player.name);
        addToLog(`${target.name} is shredded by the Void!`, "text-purple-300 text-xs");
    }

    // Daggershot (Phantom Throw) MP upkeep
    let isDaggershot = false;
    if (weapon.class === 'Dagger' && player.skillToggles?.['daggershot_rune']) {
        if (player.mp >= 5) {
            player.mp -= 5;
            isDaggershot = true;
            updateStatsView();
        } else {
            player.skillToggles['daggershot_rune'] = false;
            addToLog("Phantom Throw deactivated (No MP).", "text-red-400");
        }
    }

    // Viper's Bite (Tripping Blow)
    if (isEntity && weapon.class === 'Thrusting Sword' && player.skillToggles?.['tripping_blow'] && strikeIndex === 1) {
        if (player.mp >= 15) {
            player.mp -= 15;
            updateStatsView();
            if (player.rollForEffect(0.20, "Viper's Bite Trip")) {
                addToLog(`${target.name} is Tripped by the blow!`, "text-yellow-300 font-bold");
                applyStatusEffect(target, 'stunned', { duration: 1 }, player.name);
                applyStatusEffect(target, 'sundered', { name: "Tripped (Exposed)", type: 'debuff', duration: 2, multiplier: 0.75, icon: '🦶' }, player.name);
            }
        } else {
            player.skillToggles['tripping_blow'] = false;
            addToLog("Viper's Bite deactivated (Insufficient MP).", "text-gray-400");
        }
    }

    calcLog.baseDamage = baseWeaponDamage;
    let damage = baseWeaponDamage;

    // --- 6. STAT SCALING ---
    if (player.tempAttackMods?.scaleWithDefense) {
        const bonus = Math.floor((player.physicalDefense || 0) / 2);
        damage += bonus;
        calcLog.steps.push({ description: "Defense Scaling", value: `+${bonus}`, result: damage });
    } else {
        let scalingVal = player.physicalDamageBonus;
        let scaleLabel = "Stat Scaling";

        if (weapon.effect?.intScaling) {
            scalingVal += Math.floor(player.magicalDamageBonus * weapon.effect.intScaling);
            scaleLabel = "Dual Scaling (Str + Int)";
        } else if (weapon.effect?.adaptiveScaling && player.magicalDamageBonus > scalingVal) {
            scalingVal = player.magicalDamageBonus;
            scaleLabel = "Adaptive Scaling (Magic)";
        }

        const scaleMult = 1 + (scalingVal / 20);
        const flatBonus = Math.floor(scalingVal / 5);
        damage = Math.floor(damage * scaleMult) + flatBonus;
        calcLog.steps.push({ description: scaleLabel, value: `x${scaleMult.toFixed(2)} + ${flatBonus}`, result: damage });
    }

    // --- 7. MULTIPLIERS ---
    calcLog.steps.push({ description: "=== MULTIPLIERS ===", value: "", result: "" });
    damage = applyElementalMastery(damage, attackEffects.element, calcLog);

    if (attackEffects.element === 'fire') {
        const fireFluct = player.isSkillActive('rage_of_the_sun')
            ? 0.7 + (Math.random() * 0.9)   // Rage of the Sun: volatile (0.7–1.6x, avg 1.15x)
            : 0.8 + (Math.random() * 0.4);  // Base Fire: 0.8–1.2x
        damage = Math.floor(damage * fireFluct);
        calcLog.steps.push({ description: "Fire Fluctuation", value: `x${fireFluct.toFixed(2)}`, result: damage });
    }

    if (isEntity && weapon.effect?.bonusVsDragon) {
        const sKey = (target.speciesData?.key || '').toLowerCase();
        const eName = (target.name || '').toLowerCase();
        if (sKey === 'dragon' || ['cockatrice', 'livyatan', 'dragon', 'wyvern', 'drake', 'wyrm'].some(n => eName.includes(n))) {
            damage = Math.floor(damage * weapon.effect.bonusVsDragon);
            calcLog.steps.push({ description: "Dragon Slayer", value: `x${weapon.effect.bonusVsDragon}`, result: damage });
        }
    }
    if (isEntity && weapon.effect?.bonusVsLegendary && (target.isBoss || target.rarityData?.key === 'legendary')) {
        damage = Math.floor(damage * weapon.effect.bonusVsLegendary);
        calcLog.steps.push({ description: "Giant Slayer", value: `x${weapon.effect.bonusVsLegendary}`, result: damage });
    }
    if (isEntity && target.speciesData?.key && typeof player.getBestiaryMasteryBonus === 'function') {
        const masteryDmg = player.getBestiaryMasteryBonus(target.speciesData.key).damage;
        if (masteryDmg > 0) {
            const mMult = 1 + masteryDmg;
            damage = Math.floor(damage * mMult);
            calcLog.steps.push({ description: "Bestiary Mastery", value: `x${mMult.toFixed(2)}`, result: damage });
        }
    }

    // Item-Triggered Elemental Amplifiers (Oil Bomb, Pocket Cragblade, Artificial Light Stone)
    if (isEntity && attackEffects.element === 'fire' && target.statusEffects?.debuff_oiled) {
        damage *= 2;
        delete target.statusEffects.debuff_oiled;
        addToLog("The oil ignites violently! (2x Fire Damage)", "text-orange-500 font-bold");
        calcLog.steps.push({ description: "Oil Ignition", value: "x2.0", result: damage });
    }
    if (isEntity && attackEffects.element === 'earth' && player.statusEffects?.buff_cragblade) {
        const mult = player.statusEffects.buff_cragblade.damageMultiplier || 1.5;
        damage = Math.floor(damage * mult);
        delete player.statusEffects.buff_cragblade;
        applyStatusEffect(target, 'paralyzed', { duration: 2 }, "Pocket Cragblade");
        calcLog.steps.push({ description: "Pocket Cragblade", value: `x${mult}`, result: damage });
    }
    if (isEntity && attackEffects.element === 'wind' && target.statusEffects?.debuff_lightstone_primed) {
        const mult = target.statusEffects.debuff_lightstone_primed.damageMultiplier || 1.5;
        damage = Math.floor(damage * mult);
        delete target.statusEffects.debuff_lightstone_primed;
        await applyKnockback(target, player, 2);
        calcLog.steps.push({ description: "Light Stone Prime", value: `x${mult}`, result: damage });
    }

    if (isEntity && target.statusEffects?.bow_mark && weapon.class === 'Bow') {
        const mod = target.statusEffects.bow_mark.damageMod || 1.2;
        damage = Math.floor(damage * mod);
        calcLog.steps.push({ description: "Stalker's Gaze", value: `x${mod}`, result: damage });
    }
    if (player.isSkillActive('muscle_control')) { damage = Math.floor(damage * 1.05); calcLog.steps.push({ description: "Kinetic Awakening", value: "x1.05", result: damage }); }
    if (player.isSkillActive('dextrous_control') && DEX_WEAPONS.includes(weapon.class)) { damage = Math.floor(damage * 1.10); calcLog.steps.push({ description: "Flow State", value: "x1.10", result: damage }); }
    if (player.isSkillActive('focal_agility') && ['Reaper', 'Thrusting Sword', 'Curved Sword'].includes(weapon.class)) { damage = Math.floor(damage * 1.05); calcLog.steps.push({ description: "Weapon Resonance", value: "x1.05", result: damage }); }
    if (player.isSkillActive('power_strengthening') && STR_WEAPONS.includes(weapon.class)) { damage = Math.floor(damage * 1.10); calcLog.steps.push({ description: "Titanic Grip", value: "x1.10", result: damage }); }
    if (player.isSkillActive('honor_bound_teaching') && ['Longsword', 'Lance'].includes(weapon.class)) {
        const livingFoes = currentEnemies.filter(e => e.isAlive()).length;
        if (livingFoes >= 3) {
            damage = Math.floor(damage * 1.10);
            calcLog.steps.push({ description: "The Knight's Code (3+ Foes)", value: "x1.10", result: damage });
        }
    }
    if (player.isSkillActive('standing_elegance') && weapon.class === 'Thrusting Sword' && !player.hasMovedThisTurn) { damage = Math.floor(damage * 1.10); calcLog.steps.push({ description: "Stillness of Mind", value: "x1.10", result: damage }); }

    if (player.isSkillActive('swinging_momentum') && weapon.class === 'Hammer') {
        player.combatTags = player.combatTags || {};
        if (player.combatTags.momentumLastTarget === target.id) {
            const bonus = Math.min((player.combatTags.momentumStacks || 0) * 0.10, 0.50);
            if (bonus > 0) {
                damage = Math.floor(damage * (1 + bonus));
                calcLog.steps.push({ description: "Swinging Momentum", value: `+${(bonus * 100).toFixed(0)}%`, result: damage });
            }
        } else {
            player.combatTags.momentumStacks = 0;
        }
    }

    if (weapon.class === 'Curved Sword' && player.curvedSwordMomentum > 0) {
        const perStack = weapon.key === 'unending_dance' ? 0.05 : 0.025;
        const mult = 1 + (player.curvedSwordMomentum * perStack);
        damage = Math.floor(damage * mult);
        calcLog.steps.push({ description: `Momentum (x${player.curvedSwordMomentum})`, value: `x${mult.toFixed(2)}`, result: damage });
    }

    if (isEntity && player.isSkillActive('consecution_technique') && DEX_WEAPONS.includes(weapon.class)) {
        if (player.rhythmTargetId === target) player.rhythmStacks = Math.min(3, (player.rhythmStacks || 0) + 1);
        else { player.rhythmStacks = 0; player.rhythmTargetId = target; }
        if (player.rhythmStacks > 0) {
            const mult = 1 + (player.rhythmStacks * 0.10);
            damage = Math.floor(damage * mult);
            calcLog.steps.push({ description: `Rhythm of Ruin (x${player.rhythmStacks})`, value: `x${mult.toFixed(2)}`, result: damage });
        }
    }

    if (weapon.class === 'Lance' && player.isSkillActive('charge') && (player.tilesMovedThisTurn >= 2 || player.encounterFlags?.forceMomentum)) {
        damage = Math.floor(damage * 1.50);
        calcLog.steps.push({ description: "Momentum", value: "x1.50", result: damage });
    }

    if (isEntity && weapon.class === 'Lance' && player.skillToggles?.['giant_hunt']) {
        if (player.mp >= 15) {
            player.mp -= 15;
            const rarityMap = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
            const rIndex = rarityMap[target.rarityData?.key || 'common'] || 0;
            const bonus = (rIndex * 0.10) + (target.isBoss ? 0.10 : 0);
            if (bonus > 0) {
                damage = Math.floor(damage * (1 + bonus));
                calcLog.steps.push({ description: "Behemoth Stalker", value: `x${(1 + bonus).toFixed(2)}`, result: damage });
            }
            if (player.isSkillActive('mortal_smite') && gameState.currentActiveSkill === 'tempest_lance' && (target.isBoss || rIndex === 4)) {
                damage = Math.floor(damage * 1.50);
                calcLog.steps.push({ description: "Titan-Bane (Slayer)", value: "x1.50", result: damage });
            }
            updateStatsView();
        } else {
            player.skillToggles['giant_hunt'] = false;
            addToLog("Behemoth Stalker deactivated (No MP).", "text-gray-500");
        }
    }

    if (player.equippedArmor?.effect?.strWeaponBoost && STR_WEAPONS.includes(weapon.class)) {
        damage = Math.floor(damage * (1 + player.equippedArmor.effect.strWeaponBoost));
        calcLog.steps.push({ description: "Pelt of Hercelaus", value: `x${(1 + player.equippedArmor.effect.strWeaponBoost).toFixed(2)}`, result: damage });
    }

    if (player.skillToggles?.['barbaric_strength']) { damage = Math.floor(damage * 1.25); calcLog.steps.push({ description: "Reckless Abandon", value: "x1.25", result: damage }); }
    if (player.statusEffects.buff_final_horizon) { damage = Math.floor(damage * 1.25); calcLog.steps.push({ description: "Final Horizon", value: "x1.25", result: damage }); }
    if (player.skillToggles?.['nihility_form']) { damage = Math.floor(damage * 1.25); calcLog.steps.push({ description: "Nihility Form", value: "x1.25", result: damage }); }
    if (weapon.class === 'Hammer' && player.isSkillActive('dwarven_battle_arts')) {
        const mult = player.isSkillActive('landslide_movement_arts') ? 1.15 : 1.10;
        damage = Math.floor(damage * mult);
        calcLog.steps.push({ description: "Dwarven Arts", value: `x${mult.toFixed(2)}`, result: damage });
    }
    if (player.skillToggles?.['titan_swing'] && weapon.class === 'Hammer') { damage = Math.floor(damage * 1.10); calcLog.steps.push({ description: "Titan's Swing", value: "x1.10", result: damage }); }
    if (weapon.class === 'Reaper' && player.skillToggles?.['force_switch_blade']) { damage = Math.floor(damage * 1.10); calcLog.steps.push({ description: "Executioner's Stance", value: "x1.10", result: damage }); }
    if (player.statusEffects.buff_crimson_penance) { damage = Math.floor(damage * 1.25); calcLog.steps.push({ description: "Crimson Penance", value: "x1.25", result: damage }); }
    if (player.isSkillActive('patience_devotion') && weapon.class === 'Reaper' && player.statusEffects.buff_crimson_penance && ['light', 'void'].includes(attackEffects.element)) {
        damage = Math.floor(damage * 1.20);
        calcLog.steps.push({ description: "Martyr's Fervor", value: "x1.20", result: damage });
    }
    if (player.statusEffects.buff_deadly_dance) {
        const bonus = player.statusEffects.buff_deadly_dance.damageMult;
        damage = Math.floor(damage * (1 + bonus));
        calcLog.steps.push({ description: "Deadly Dance", value: `x${(1 + bonus).toFixed(2)}`, result: damage });
    }
    if (isBloodSynergy) { damage = Math.floor(damage * 1.10); calcLog.steps.push({ description: "Blood Synergy", value: "x1.10", result: damage }); }
    if (player.foodBuffs?.physical_damage) { damage = Math.floor(damage * player.foodBuffs.physical_damage.value); }
    if (player.statusEffects.buff_strength) { damage = Math.floor(damage * player.statusEffects.buff_strength.multiplier); }
    if (player.statusEffects.buff_chaos_strength) { damage = Math.floor(damage * player.statusEffects.buff_chaos_strength.strMultiplier); }
    if (player.statusEffects.buff_titan) { damage = Math.floor(damage * player.statusEffects.buff_titan.strMultiplier); }
    if (player.statusEffects.buff_enrage) { damage = Math.floor(damage * 1.50); calcLog.steps.push({ description: "Enrage", value: "x1.50", result: damage }); }
    if (player.statusEffects.buff_gore_howl) { damage = Math.floor(damage * 1.50); calcLog.steps.push({ description: "Gore-Crazed Howl", value: "x1.50", result: damage }); }
    if (player.statusEffects.buff_valhalla) { damage = Math.floor(damage * player.statusEffects.buff_valhalla.atkMult); }
    if (player.statusEffects.buff_magmatic_stress) { damage = Math.floor(damage * 1.25); }
    if (player.statusEffects.buff_lithic_aura) { damage = Math.floor(damage * 1.25); }
    if (player.statusEffects.buff_stormhearted) { damage = Math.floor(damage * 1.30); calcLog.steps.push({ description: "Stormhearted", value: "x1.30", result: damage }); }
    if (player.skillToggles?.['avatar_of_tempest']) { damage = Math.floor(damage * 1.30); calcLog.steps.push({ description: "Avatar of Tempest", value: "x1.30", result: damage }); }
    if (player.race === 'Dragonborn') { damage = Math.floor(damage * (player.level >= 20 ? 1.20 : 1.10)); }
    if (strikeIndex === 3 && weapon.class === 'Hand-to-Hand') { damage = Math.floor(damage * 0.50); calcLog.steps.push({ description: "Swift Agility (3rd)", value: "x0.50", result: damage }); }

    const skillMult = player.tempAttackMods?.multiplier;
    if (skillMult && skillMult !== 1.0) {
        damage = Math.floor(damage * skillMult);
        calcLog.steps.push({ description: player.tempAttackMods.description || "Art Multiplier", value: `x${skillMult.toFixed(2)}`, result: damage });
    }
    // Curved Sword Multi-Hit Penalty (boosted by inactive Unending Flow buff)
    const isActiveSkill = Boolean(player.tempAttackMods?.multiplier !== undefined);
    const hasFlowBuff = Boolean(player.statusEffects?.buff_unending_flow);
    if (weapon.class === 'Curved Sword' && !isActiveSkill) {
        let multiMod = 1.0;
        if (player.skillToggles?.['pure_elegance']) {
            if (strikeIndex === 1) {
                if (player.mp >= 15) {
                    player.mp -= 15;
                    updateStatsView();
                    multiMod = hasFlowBuff ? 0.45 : 0.40;
                } else {
                    player.skillToggles['pure_elegance'] = false;
                    addToLog("Dervish's Grace deactivated (Insufficient MP).", "text-gray-400");
                    if (player.hasSkill('sword_dance')) multiMod = hasFlowBuff ? 0.70 : 0.60;
                }
            } else {
                multiMod = hasFlowBuff ? 0.45 : 0.40;
            }
        } else if (player.hasSkill('sword_dance')) {
            multiMod = hasFlowBuff ? 0.70 : 0.60;
        }
        if (multiMod < 1.0) {
            damage = Math.floor(damage * multiMod);
            calcLog.steps.push({ description: hasFlowBuff ? "Multi-Hit Mod (Flow)" : "Multi-Hit Mod", value: `x${multiMod.toFixed(2)}`, result: damage });
        }
    }

    // Apply Critical Multiplier
    if (isCrit) {
        let baseMult = (forceCrit && player._classKey === 'rogue') ? Math.max(2.0, weapon.effect?.critMultiplier || 1.5) : (weapon.effect?.critMultiplier || 1.5);
        if (player.skillToggles?.['mountain_magic_arts'] && weapon.class === 'Hammer') baseMult = 2.0;

        let bonusMult = (player.tempAttackMods?.critMultFlat || 0);
        if (isEntity && target.statusEffects?.bow_mark && weapon.class === 'Bow') bonusMult += (target.statusEffects.bow_mark.critMod || 0.5);
        if (player.isSkillActive('standing_elegance') && weapon.class === 'Thrusting Sword' && !player.hasMovedThisTurn) bonusMult += 0.2;
        if (player.statusEffects?.buff_sepulchral) bonusMult += 1.0;
        if (player.isSkillActive('sharpened_dagger') && weapon.class === 'Dagger') bonusMult += 0.5;
        if (player.statusEffects?.buff_voidwalker) bonusMult += 0.5;

        const finalMult = baseMult + bonusMult;
        damage = Math.floor(damage * finalMult);
        calcLog.steps.push({ description: "CRITICAL", value: `x${finalMult.toFixed(2)}`, result: damage });
    }
    delete player.tempCritChanceFlat;

    damage = applyVoltaicMomentum(damage, attackEffects.element, calcLog);
    damage = applyPrismaticConvergence(damage, attackEffects.element, calcLog);

    // --- 8. ARMOR PIERCE ---
    let totalPierce = attackEffects.ignore_defense || 0;
    if (player.tempAttackMods?.pierce) totalPierce += player.tempAttackMods.pierce;
    if (player.tempAttackMods?.ignore_defense === true) totalPierce = 1.0;
    if (weapon.class === 'Thrusting Sword') totalPierce += 0.05;
    if (weapon.effect?.armorPierce) totalPierce += weapon.effect.armorPierce;
    if (attackEffects.element === 'void') totalPierce += 0.10;
    if (DEX_WEAPONS.includes(weapon.class)) {
        if (player.isSkillActive('defense_exploitation')) totalPierce += 0.05;
        if (player.isSkillActive('tailors_instinct')) totalPierce += 0.05;
    }
    if (weapon.class === 'Thrusting Sword' && player.skillToggles?.['piercing_fang']) {
        if (strikeIndex === 1) {
            if (player.mp >= 5) {
                player.mp -= 5;
                totalPierce += 0.10;
                updateStatsView();
            } else {
                player.skillToggles['piercing_fang'] = false;
                addToLog("Needlepoint Stance deactivated (Insufficient MP).", "text-gray-400");
            }
        } else {
            totalPierce += 0.10;
        }
    }
    if (player.skillToggles?.['nihility_form']) totalPierce += 0.10;
    if (isDaggershot && player.isSkillActive('slipshot_rune')) totalPierce += 0.50;
    if (weapon.class === 'Lance' && player.isSkillActive('mortal_smite') && gameState.currentActiveSkill === 'tempest_lance') {
        const rarityMap = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
        totalPierce += (rarityMap[target.rarityData?.key || 'common'] || 0) * 0.10;
    }
    if (player.isSkillActive('woodcutter') && weapon.class === 'Axe' && player.combatTags?.hewingLastTarget === target.id) {
        totalPierce += Math.min((player.combatTags.hewingStacks || 0) * 0.05, 0.25);
    }
    attackEffects.ignore_defense = Math.min(1.0, totalPierce);

    // --- 9. APPLY DAMAGE ---
    let finalDamage = 0;
    const isFeastActive = Boolean(player.skillToggles?.['crimson_feast']);
    const isChainAttack = isEntity && Boolean(player.statusEffects.buff_gore_howl) && player.isSkillActive('scavengers_eye') && weapon.class === 'Axe';
    const dmgTypeLabel = (attackEffects.element && !['physical', 'none'].includes(attackEffects.element))
        ? ` ${capitalize(attackEffects.element)}`
        : '';

    if (isEntity) {
        calcLog.steps.push({ description: "=== DEFENSE ===", value: "", result: "" });
        // Visual Attack Animation: Typed Melee (Slash/Pierce/Bludgeon) or Ranged Projectile, color-coded by element
        if (target.x !== player.x) player.facing = target.x > player.x ? 1 : -1;
        const atkDist = Math.abs(player.x - target.x) + Math.abs(player.y - target.y);
        const atkEl = attackEffects.element && attackEffects.element !== 'none' ? attackEffects.element : 'physical';
        const atkStyle = typeof getWeaponAttackStyle === 'function'
            ? getWeaponAttackStyle(weapon, atkDist)
            : (atkDist > 1 ? 'projectile' : 'slash');

        if (atkStyle === 'projectile' && typeof animateRangedProjectile === 'function') {
            await animateRangedProjectile(player, target, { element: atkEl, isCrit });
        } else if (typeof animateMeleeAttack === 'function') {
            await animateMeleeAttack(player, target, { style: atkStyle, element: atkEl, isCrit });
        }

        // Headless Executioner instant-kill check (skips normal takeDamage if triggered)
        let executed = false;
        if (target.isAlive() && weapon.effect?.execute) {
            const isBoss = target.isBoss || target.rarityData?.key === 'legendary';
            const thresholdRatio = isBoss ? 0.10 : 0.25;
            if (target.hp <= Math.floor(target.maxHp * thresholdRatio) && Math.random() < thresholdRatio) {
                executed = true;
                finalDamage = target.hp;
                target.hp = 0;
                addToLog(`${target.name} is executed by the ${weapon.name}!`, "text-red-600 font-bold title-glow");
                createFloatingText(target.x, target.y, "EXECUTE!", "text-red-500", { isCrit: true });
                if (typeof animateTileHit === 'function') animateTileHit(target.x, target.y, { type: 'death', element: 'void' });
                calcLog.steps.push({ description: "Execution", value: `<${thresholdRatio * 100}% HP`, result: "FATAL" });
            }
        }

        if (!executed) {
            if (isChainAttack) {
                addToLog(">> GORE-CRAZED CHAIN! (3 Hits) <<", "text-red-500 font-bold");
                const perHit = Math.floor(damage * 0.50);
                for (let i = 1; i <= 3; i++) {
                    if (!target.isAlive()) break;
                    const res = target.takeDamage(perHit, { ...attackEffects, isChainHit: true, isCritVisual: isCrit }, player);
                    finalDamage += res.damageDealt;
                    addToLog(`Chain Hit ${i}: <span class="font-bold text-yellow-300">${res.damageDealt}</span>${dmgTypeLabel} damage.`);
                    if (isFeastActive) {
                        const heal = Math.floor(player.maxHp * 0.05) + Math.floor(res.damageDealt * 0.05);
                        player.hp = Math.min(player.maxHp, player.hp + heal);
                    }
                }
            } else {
                const res = target.takeDamage(damage, { ...attackEffects, silent: true, isCritVisual: isCrit }, player);
                finalDamage = res.damageDealt;
                if (res.defenseSteps) calcLog.steps = calcLog.steps.concat(res.defenseSteps);

                if (finalDamage > 0 && weapon.class === 'Curved Sword') {
                    const cap = weapon.key === 'unending_dance' ? Infinity : 20;
                    if ((player._curvedMomentumGainedThisTurn || 0) < 2) {
                        player.curvedSwordMomentum = Math.min(cap, (player.curvedSwordMomentum || 0) + 1);
                        player._curvedMomentumGainedThisTurn = (player._curvedMomentumGainedThisTurn || 0) + 1;
                    }
                    player.hasHitEnemyThisTurn = true;
                }

                // Blade Waltz (Curved Sword Passive: +15% Dodge for 1 turn after attacking)
                if (weapon.class === 'Curved Sword' && player.isSkillActive('certificate_of_dance') && !gameState.bladeWaltzTriggered) {
                    gameState.bladeWaltzTriggered = true;
                    applyStatusEffect(player, 'buff_blade_waltz', {
                        name: "Blade Waltz", type: 'buff', duration: 2, icon: '💃', description: "+15% Dodge Chance"
                    }, player.name);
                }

                const extraLog = messageLog.length > 0 ? `(${messageLog.join(', ')})` : "";
                addToLog(`You hit ${target.name} for <span class="font-bold text-yellow-300">${finalDamage}</span>${dmgTypeLabel} damage. ${extraLog}`);

                if (player.statusEffects.buff_magmatic_stress && finalDamage > 0 && target.isAlive()) {
                    await applyKnockback(target, player, 1);
                }
                if (finalDamage > 0 && target.isAlive() && weapon.class === 'Hand-to-Hand' && player.isSkillActive('shatterpoint_impact')) {
                    if (player.rollForEffect(0.05, "Shatterpoint")) applyStatusEffect(target, 'paralyzed', { duration: 1 }, player.name);
                }
            }
        }

        // Tag Light kills for Divine Blessing permadeath against Undead
        if (target.hp <= 0 && attackEffects.element === 'light') {
            target.killedByLight = true;
        }

        // Godslayer True Damage (The Greatsword: 5% Target Max HP bypassing defense/mitigation)
        if (!executed && finalDamage > 0 && target.isAlive() && weapon.effect?.type === 'godslayer') {
            const godDmg = Math.max(1, Math.floor((target.maxHp || 0) * (weapon.effect.percent_hp_damage || 0.05)));
            const godRes = target.takeDamage(godDmg, { ignore_defense: true, attacker: player, silent: true, isCritVisual: true }, player);
            finalDamage += godRes.damageDealt;
            addToLog(`Godslayer carves away <span class="font-bold text-red-400">${godRes.damageDealt}</span> True Damage!`, "text-red-300 text-xs font-bold");
            calcLog.steps.push({ description: "Godslayer (True Dmg)", value: `+${godRes.damageDealt}`, result: finalDamage });
            if (target.hp <= 0 && attackEffects.element === 'light') {
                target.killedByLight = true;
            }
        }
    }

    calcLog.finalDamage = finalDamage;
    logDamageCalculation(calcLog);

    // --- 10. POST-HIT PROCS, LIFESTEAL, GREASES & ON-HIT EFFECTS ---
    if (isEntity && finalDamage > 0) {
        // A. Lifesteal
        const isUndeadOrConstruct = ['Undead', 'Construct'].includes(target.speciesData?.class);
        if (!isUndeadOrConstruct) {
            let lsPct = 0;
            if (weapon.class === 'Reaper' && !player.skillToggles?.['force_switch_blade']) lsPct += 0.10;
            if (weapon.effect?.lifesteal) lsPct += weapon.effect.lifesteal;
            if (isFeastActive && !isChainAttack) lsPct += 0.05;
            if (player.statusEffects.buff_crimson_penance?.lifesteal) lsPct += player.statusEffects.buff_crimson_penance.lifesteal;
            if (player.statusEffects.buff_insatiable_void?.lifesteal) lsPct += player.statusEffects.buff_insatiable_void.lifesteal;
            if (player.hasSkill('necrotic_ascension')) lsPct += 0.20;
            if (player.isSkillActive('bloodcarver_dagger') && weapon.class === 'Dagger') lsPct *= 1.5;

            let totalHeal = Math.floor(finalDamage * lsPct);
            if (isFeastActive && !isChainAttack) totalHeal += Math.floor(player.maxHp * 0.05);
            if (totalHeal > 0) {
                player.hp = Math.min(player.maxHp, player.hp + totalHeal);
                addToLog(`You drain <span class="font-bold text-green-400">${totalHeal}</span> HP.`, 'text-green-300 text-xs');
                if (typeof animateTileHit === 'function') animateTileHit(player.x, player.y, { type: 'heal' });
                updateStatsView();
            }
        }

        // B. Weapon Specialty Effects
        if (weapon.effect?.cleanseChance && player.rollForEffect(weapon.effect.cleanseChance, 'Weapon Cleanse')) {
            const debuffs = Object.keys(player.statusEffects).filter(k => CLEANSABLE_DEBUFFS.includes(k));
            if (debuffs.length > 0) {
                debuffs.forEach(k => delete player.statusEffects[k]);
                addToLog(`${weapon.name} purifies you of all ailments!`, 'text-yellow-200 font-bold');
                updateStatsView();
            }
        }

        if (target.isAlive()) {
            if (weapon.effect?.toxicChance && player.rollForEffect(weapon.effect.toxicChance, 'Weapon Toxic')) {
                const dmg = Math.max(1, Math.floor(target.maxHp * (target.isBoss ? 0.02 : 0.10)));
                applyStatusEffect(target, 'toxic', { duration: 4, damage: dmg, source: player.name }, weapon.name);
            }
            if (weapon.effect?.petrifyChance && player.rollForEffect(weapon.effect.petrifyChance, 'Weapon Petrify')) {
                applyStatusEffect(target, 'petrified', { duration: 1 }, weapon.name);
            }

            // Hammer innate 10% Stun + weapon paralyzeChance (Dwarven Warhammer, Earthshaker Hammer)
            let hammerStunChance = weapon.class === 'Hammer' ? 0.10 : 0;
            if (weapon.effect?.paralyzeChance) hammerStunChance += weapon.effect.paralyzeChance;
            if (hammerStunChance > 0 && player.rollForEffect(hammerStunChance, 'Hammer Paralyze')) {
                applyStatusEffect(target, 'paralyzed', { duration: 2 }, weapon.name);
            }

            // Poison & Paralysis Greases (uses totalLuck)
            if (player.statusEffects.buff_poison_grease) {
                const chance = (player.statusEffects.buff_poison_grease.poisonChance || 0.20) + (player.totalLuck * 0.005);
                if (player.rollForEffect(chance, 'Poison Grease')) {
                    const avgWepDmg = weapon.damage[0] * ((weapon.damage[1] + 1) / 2);
                    const pDmg = Math.max(1, Math.floor(avgWepDmg * 0.25) + Math.floor(player.physicalDamageBonus * 0.10));
                    applyStatusEffect(target, 'poison', { duration: 3, damage: pDmg, source: player.name }, 'Poison Grease');
                }
            }
            if (player.statusEffects.buff_paralysis_grease) {
                const chance = (player.statusEffects.buff_paralysis_grease.paralyzeChance || 0.20) + (player.totalLuck * 0.005);
                if (player.rollForEffect(chance, 'Paralysis Grease')) {
                    applyStatusEffect(target, 'paralyzed', { duration: 1 }, 'Paralysis Grease');
                }
            }

            // Antspur Injection (Dex Toggle: 5 MP/hit, 35% Poisoning stack)
            if (player.skillToggles?.['antspur_piercing'] && DEX_WEAPONS.includes(weapon.class)) {
                if (player.mp >= 5) {
                    player.mp -= 5;
                    updateStatsView();
                    if (player.rollForEffect(0.35, 'Antspur Poisoning')) applyPoisoningStack(target);
                } else {
                    player.skillToggles['antspur_piercing'] = false;
                    addToLog("Antspur Injection deactivated (Insufficient MP).", "text-gray-400");
                }
            }

            // Longsword Cruel Serration (Bleed)
            if (weapon.class === 'Longsword' && player.isSkillActive('serrated_blade')) {
                const bleedChance = isActiveSkill ? 0.20 : 0.10;
                if (player.rollForEffect(bleedChance, 'Longsword Bleed')) {
                    applyStatusEffect(target, 'bleeding', { duration: 3, damage: Math.max(2, Math.ceil(player.level / 2)) }, player.name);
                }
            }

            // Earth Tectonic Edge (10% Paralyze)
            if (player.skillToggles?.['tectonic_edge'] && player.rollForEffect(0.10, 'Tectonic Edge Paralyze')) {
                applyStatusEffect(target, 'paralyzed', { duration: 1 }, 'Tectonic Edge');
            }

            // Void Entropy Edge (Void Erosion stacks, throttled to max 2/turn)
            if (player.skillToggles?.['entropy_edge'] && (target._voidErosionGainedThisTurn || 0) < 2) {
                target._voidErosionGainedThisTurn = (target._voidErosionGainedThisTurn || 0) + 1;
                if (!target.statusEffects.void_erosion) {
                    target.statusEffects.void_erosion = { name: "Void Erosion", duration: 4, stacks: 0, icon: '🟣' };
                }
                target.statusEffects.void_erosion.stacks = Math.min(5, target.statusEffects.void_erosion.stacks + 1);
                target.statusEffects.void_erosion.duration = 4;
            }

            // Hammer Titan's Swing Knockback + Landslide Stance Chase
            if (weapon.class === 'Hammer' && player.skillToggles?.['titan_swing']) {
                const kbChance = player.isSkillActive('titans_range') ? 1.0 : 0.50;
                if (player.rollForEffect(kbChance, 'Titan Swing Knockback')) {
                    const oldTx = target.x;
                    const oldTy = target.y;
                    await applyKnockback(target, player, 1);
                    if (player.isSkillActive('landslide_movement_arts') && (target.x !== oldTx || target.y !== oldTy) && target.isAlive()) {
                        if (!isCellBlocked(oldTx, oldTy, false, _isPlayerFlying())) {
                            player.x = oldTx;
                            player.y = oldTy;
                            renderBattleGrid();
                            const chaseDmg = Math.max(1, Math.floor(finalDamage * 0.25));
                            target.takeDamage(chaseDmg, { element: attackEffects.element }, player);
                            addToLog(`Landslide Stance chases ${target.name} for ${chaseDmg} bonus damage!`, "text-orange-300 text-xs");
                        }
                    }
                }
            }

            // Elemental Weapon Secondary Effects
            const el = attackEffects.element;
            if (el && !['none', 'physical'].includes(el)) {
                const secChance = getSecondaryChance(weapon.rarity || 'Common');
                if (el === 'water' && player.rollForEffect(player.isSkillActive('crashing_wake') ? 1.0 : secChance, 'Water Weapon')) {
                    applyStatusEffect(target, 'drenched', { duration: 3, move: -1, multiplier: 0.80 }, player.name);
                } else if (el === 'earth' && !target.statusEffects.paralyzed && player.rollForEffect(secChance, 'Earth Weapon')) {
                    applyStatusEffect(target, 'paralyzed', { duration: 2 }, player.name);
                } else if (el === 'wind' && player.rollForEffect(secChance, 'Wind Weapon')) {
                    await applyKnockback(target, player, 1);
                } else if (el === 'nature') {
                    let nHeal = Math.floor(finalDamage * getLifestealPercentage(weapon.rarity || 'Common'));
                    if (player.isSkillActive('gaias_love')) nHeal = Math.floor(nHeal * 1.25);
                    if (player.statusEffects?.buff_fertilized) nHeal = Math.floor(nHeal * (player.statusEffects.buff_fertilized.healMultiplier || 1.5));
                    if (nHeal > 0) {
                        player.hp = Math.min(player.maxHp, player.hp + nHeal);
                        updateStatsView();
                    }
                } else if (el === 'lightning') {
                    if (player.rollForEffect(secChance, 'Lightning Weapon Chain')) {
                        const bounce = getChainTarget(target, 3, target);
                        if (bounce) bounce.takeDamage(Math.max(1, Math.floor(finalDamage * 0.50)), { element: 'lightning', isMagic: true }, player);
                    }
                    if (player.isSkillActive('might_of_olympus') && target.isAlive() && player.rollForEffect(0.25, 'Might of the Heaven')) {
                        const boltDmg = Math.max(1, Math.floor(finalDamage * 0.50));
                        const boltRes = target.takeDamage(boltDmg, { element: 'lightning', isMagic: true }, player);
                        addToLog(`⚡ Might of the Heaven strikes ${target.name} again for <span class="font-bold text-yellow-300">${boltRes.damageDealt}</span>!`, 'text-yellow-300 font-bold');
                    }
                } else if (el === 'light' && player.rollForEffect(secChance, 'Light Weapon')) {
                    const myDebuffs = Object.keys(player.statusEffects).filter(k => CLEANSABLE_DEBUFFS.includes(k));
                    if (myDebuffs.length > 0) { delete player.statusEffects[myDebuffs[0]]; updateStatsView(); }
                    else {
                        const eBuffs = Object.keys(target.statusEffects).filter(k => PURGEABLE_BUFFS.includes(k));
                        if (eBuffs.length > 0) delete target.statusEffects[eBuffs[0]];
                    }
                }
            }
        }

        // C. Cleave / Pierce-Behind / Chain Buffs (runs even if primary died)
        const dirX = Math.sign(target.x - player.x);
        const dirY = Math.sign(target.y - player.y);

        if (player.skillToggles?.['zephyrs_edge']) {
            const behind = currentEnemies.find(e => e.isAlive() && e.x === target.x + dirX && e.y === target.y + dirY);
            if (behind) behind.takeDamage(Math.max(1, Math.floor(finalDamage * 0.50)), { element: 'wind' }, player);
        }

        if (isDaggershot) {
            if (player.isSkillActive('scattershot_rune')) {
                const sideOffsets = Math.abs(dirX) >= Math.abs(dirY) ? [{ x: 0, y: -1 }, { x: 0, y: 1 }] : [{ x: -1, y: 0 }, { x: 1, y: 0 }];
                sideOffsets.forEach(o => {
                    const sideEnemy = currentEnemies.find(e => e.isAlive() && e.x === target.x + o.x && e.y === target.y + o.y);
                    if (sideEnemy) sideEnemy.takeDamage(Math.max(1, Math.floor(finalDamage * 0.50)), { element: attackEffects.element }, player);
                });
            }
            if (player.isSkillActive('slipshot_rune')) {
                const behind = currentEnemies.find(e => e.isAlive() && e.x === target.x + dirX && e.y === target.y + dirY);
                if (behind) behind.takeDamage(Math.max(1, Math.floor(finalDamage * 0.50)), { element: attackEffects.element, ignore_defense: 0.50 }, player);
            }
        }

        if (player.statusEffects.buff_lightning_rod) {
            const rodBounce = getChainTarget(target, 4, target);
            if (rodBounce) {
                const rodDmg = Math.max(1, Math.floor(finalDamage * (player.statusEffects.buff_lightning_rod.chainMultiplier || 0.25)));
                rodBounce.takeDamage(rodDmg, { element: 'lightning', isMagic: true }, player);
                addToLog(`Lightning Rod arcs to ${rodBounce.name} for ${rodDmg} damage!`, 'text-yellow-300 text-xs');
            }
        }

        if (player.statusEffects.buff_ion_other && player.rollForEffect(0.50, 'Thunderbolt Blessings Chain')) {
            const ionBounce = getChainTarget(target, 4, target);
            if (ionBounce) {
                const ionDmg = Math.max(1, Math.floor(finalDamage * 0.50));
                ionBounce.takeDamage(ionDmg, { element: 'lightning', isMagic: true }, player);
                addToLog(`Thunderbolt Blessings arcs to ${ionBounce.name} for ${ionDmg} damage!`, 'text-yellow-300 text-xs');
            }
        } else if (player.statusEffects.buff_ion_self && player.rollForEffect(0.50, 'Unstable Ion Chain')) {
            const ionDmg = Math.max(1, Math.floor(finalDamage * 0.50));
            const ionBounce = getChainTarget(target, 4, target);
            if (ionBounce && Math.random() < 0.65) {
                ionBounce.takeDamage(ionDmg, { element: 'lightning', isMagic: true }, player);
                addToLog(`Unstable Ion arcs to ${ionBounce.name} for ${ionDmg} damage!`, 'text-yellow-300 text-xs');
            } else {
                player.takeDamage(ionDmg, { element: 'lightning', isMagic: true, attacker: player });
                addToLog(`Unstable Ion arcs back onto you for ${ionDmg} damage!`, 'text-red-400 text-xs');
            }
        }

        // D. Paladin Signature: Divine Smite
        if (player._classKey === 'paladin' && player.signatureAbilityToggleActive && target.isAlive()) {
            const cat = player.equippedCatalyst;
            if (cat && cat.name !== 'None' && player.mp >= 15) {
                player.mp -= 15;
                const smiteDice = Math.min(6, 2 + (cat.effect?.spell_amp || 0));
                const smiteSides = getLightDiceSize(8);
                const smiteDmg = rollDice(smiteDice, smiteSides, 'Divine Smite').total + Math.floor(player.magicalDamageBonus / 2);
                const smiteRes = target.takeDamage(smiteDmg, { element: 'light', isMagic: true }, player);
                if (target.hp <= 0) target.killedByLight = true;
                addToLog(`Divine Smite erupts for <span class="font-bold text-yellow-200">${smiteRes.damageDealt}</span> Light damage!`, 'text-yellow-100');
                updateStatsView();
            }
        }
    }

    // --- 11. RECURSIVE MULTI-HIT COMBOS ---
    if (!gameState.battleEnded && isEntity && target.isAlive() && !preventFollowUp) {
        const isUnarmored = !player.equippedArmor || ["Traveler's Garb", "Traveler's Armor", "Traveler’s Armor", "naked"].includes(player.equippedArmor.name);
        if (weapon.class === 'Hand-to-Hand') {
            if (strikeIndex === 1) {
                await new Promise(r => setTimeout(r, 180));
                await performAttack(target, { isInitiation: false, strikeIndex: 2 });
            } else if (strikeIndex === 2 && player.isSkillActive('flowing_water') && isUnarmored) {
                addToLog("Swift Agility! A third strike flows like water!", "text-cyan-300 font-bold");
                await new Promise(r => setTimeout(r, 180));
                await performAttack(target, { isInitiation: false, strikeIndex: 3 });
            }
        }
        if (weapon.class === 'Curved Sword' && !isActiveSkill) {
            const maxHits = player.skillToggles?.['pure_elegance'] ? 4 : (player.hasSkill('sword_dance') ? 2 : 1);
            if (strikeIndex < maxHits) {
                await new Promise(r => setTimeout(r, 140));
                await performAttack(target, { isInitiation: false, strikeIndex: strikeIndex + 1, sourceLabel: maxHits === 4 ? "Dervish's Grace" : "Twin-Moon Crescent" });
            }
        }
    }

    // Post-hit Momentum & Hewing stack updates
    if (player.isSkillActive('swinging_momentum') && weapon.class === 'Hammer' && isEntity) {
        player.combatTags = player.combatTags || {};
        if (player.combatTags.momentumLastTarget === target.id) player.combatTags.momentumStacks = (player.combatTags.momentumStacks || 0) + 1;
        else { player.combatTags.momentumStacks = 1; player.combatTags.momentumLastTarget = target.id; }
    }
    if (player.isSkillActive('woodcutter') && weapon.class === 'Axe' && isEntity) {
        player.combatTags = player.combatTags || {};
        if (player.combatTags.hewingLastTarget === target.id) player.combatTags.hewingStacks = Math.min(5, (player.combatTags.hewingStacks || 0) + 1);
        else { player.combatTags.hewingStacks = 1; player.combatTags.hewingLastTarget = target.id; }
    }

    // --- 12. FINALIZATION ---
    if (isInitiation) {
        if (gameState.battleEnded) { isProcessingAction = false; return { damageDealt: finalDamage }; }
        if (player.equippedShield?.effect?.attack_follow_up && isEntity && target.isAlive()) {
            await new Promise(r => setTimeout(r, 200));
            await performShieldFollowUpAttack(target);
        }
        if (weapon.effect?.doubleStrike && isEntity && target.isAlive() && strikeIndex === 1) {
            await new Promise(r => setTimeout(r, 200));
            addToLog("You strike again!", "text-yellow-300");
            await performAttack(target, { isInitiation: false, strikeIndex: 2 });
        }
        if (!gameState.battleEnded) checkBattleStatus();
        finalizePlayerAction();
    } else if (strikeIndex === 1 && !gameState.battleEnded) {
        await new Promise(r => setTimeout(r, 40));
        checkBattleStatus();
    }

    return { damageDealt: finalDamage };
}

const performPlayerAttack = (target, options = {}) => performAttack(target, { ...options, isInitiation: false });

// =============================================================================
// SECTION 5: SPELLCASTING PIPELINE
// =============================================================================

async function castSpell(spellKey, targetOrIndex) {
    if (player.skillToggles?.['void_trance']) {
        addToLog("You cannot cast spells while in Void Trance!", "text-purple-400");
        isProcessingAction = false;
        return;
    }

    player.hasAttackedThisTurn = true;
    const spellData = SPELLS[spellKey];
    const playerSpell = player.spells[spellKey];
    if (!spellData || !playerSpell) {
        addToLog("Spell data not found.", "text-red-400");
        isProcessingAction = false;
        return;
    }

    // 1. Resolve Target
    let target = null;
    let targetIndex = null;

    if (typeof targetOrIndex === 'object' && targetOrIndex !== null && targetOrIndex.x !== undefined) {
        const enemyAt = currentEnemies.find(e => e.x === targetOrIndex.x && e.y === targetOrIndex.y && e.isAlive());
        const allyAt = (player.npcAlly?.hp > 0 && !player.npcAlly.isFled && player.npcAlly.x === targetOrIndex.x && player.npcAlly.y === targetOrIndex.y) ? player.npcAlly : null;

        if (enemyAt) { target = enemyAt; targetIndex = currentEnemies.indexOf(enemyAt); }
        else if (player.x === targetOrIndex.x && player.y === targetOrIndex.y) { target = player; targetIndex = -2; }
        else if (allyAt) { target = allyAt; targetIndex = -1; }
        else {
            target = { x: targetOrIndex.x, y: targetOrIndex.y, name: "Ground", isAlive: () => true, isGround: true, statusEffects: {}, hp: 9999, maxHp: 9999, takeDamage: () => ({ damageDealt: 0 }) };
            targetIndex = -999;
        }
    } else {
        targetIndex = targetOrIndex;
        if (targetIndex === -1) target = player.npcAlly;
        else if (targetIndex === -2) target = player;
        else if (targetIndex >= 0) target = currentEnemies[targetIndex];
    }

    const isTargetValid = Boolean(target && (target === player || target.isGround || (typeof target.isAlive === 'function' ? target.isAlive() : target.hp > 0)));
    if ((spellData.type === 'st' || spellData.type === 'aoe') && !isTargetValid) {
        addToLog("Invalid target selected.", "text-red-400");
        isProcessingAction = false;
        renderBattleGrid();
        return;
    }

    // 2. Catalyst, Range & Cost Check
    const catalyst = player.equippedCatalyst;
    if (!catalyst || catalyst.name === 'None') {
        addToLog("You need a catalyst equipped to cast spells.", 'text-red-400');
        isProcessingAction = false;
        return;
    }

    const tierIndex = playerSpell.tier - 1;
    const spell = spellData.tiers[tierIndex] || spellData.tiers[0];
    const spellRange = _getPlayerSpellRange(spellData);

    if (spellData.type !== 'support' && (Math.abs(player.x - target.x) + Math.abs(player.y - target.y)) > spellRange) {
        addToLog("You are too far away to cast that spell!", 'text-red-400');
        isProcessingAction = false;
        return;
    }

    const finalCost = calculateEffectiveSpellCost(spellKey);
    if (player.mp < finalCost) {
        addToLog(`Not enough MP to cast ${spell.name} (${finalCost} MP needed).`, 'text-red-400');
        isProcessingAction = false;
        return;
    }

    player.mp -= finalCost;
    gameState.isPlayerTurn = false;
    gameState.lastSpellElement = spellData.element;
    updateStatsView();
    addToLog(`You cast <span class="font-bold text-purple-300">${spell.name}</span>!`);

    const usedMagicDust = Boolean(player.statusEffects.buff_magic_dust);
    if (usedMagicDust) delete player.statusEffects.buff_magic_dust;

    const spellAmp = (catalyst.effect?.spell_amp || 0) + (player.equippedArmor?.effect?.spell_amp || 0);
    const statBonus = player.magicalDamageBonus;

    // 3A. Healing Spells
    if (spellData.element === 'healing') {
        const diceCount = Math.min(spell.cap, spell.damage[0] + spellAmp);
        const baseHeal = rollDice(diceCount, spell.damage[1], 'Healing Spell').total;
        let heal = Math.floor(baseHeal * (1 + statBonus / 20)) + Math.floor(statBonus / 5);
        if (player.race === 'Elementals' && spellData.element === player.elementalAffinity) heal = Math.floor(heal * (player.level >= 20 ? 1.20 : 1.10));
        if (player.race === 'Dragonborn') heal = Math.floor(heal * (player.level >= 20 ? 1.20 : 1.10));

        target.hp = Math.min(target.maxHp, target.hp + heal);
        addToLog(`You heal ${target === player ? 'yourself' : target.name} for <span class="font-bold text-green-400">${heal}</span> HP.`, 'text-green-300');
        if (typeof animateMagicCastSigil === 'function') animateMagicCastSigil(player, 'healing');
        if (typeof animateTileHit === 'function') animateTileHit(target.x, target.y, { type: 'heal', element: 'healing' });
        if (typeof createFloatingText === 'function') createFloatingText(target.x, target.y, `+${heal} HP`, 'text-green-400', { large: true });
        if (target === player) updateStatsView();
        else renderBattleGrid();
    }
    // 3B. Support Spells (Fixed: debuff_strength now affects all living enemies!)
    else if (spellData.type === 'support' && spell.effect) {
        if (typeof animateMagicCastSigil === 'function') animateMagicCastSigil(player, spellData.element);
        if (spell.effect.type.startsWith('buff_')) {
            const buffCopy = { ...spell.effect };
            if (
                (buffCopy.type === 'buff_haste' || buffCopy.type === 'buff_hermes') &&
                player.isSkillActive('unending_winds')
            ) {
                buffCopy.duration += 1;
                addToLog("Unending Winds extends your Haste by 1 turn!", "text-cyan-300 text-xs");
            }
            player.statusEffects[spell.effect.type] = buffCopy;
            if (typeof animateTileHit === 'function') animateTileHit(player.x, player.y, { type: 'heal', element: spellData.element });
            if (typeof createFloatingText === 'function') createFloatingText(player.x, player.y, `✨ ${spell.name}`, 'text-yellow-300');
            addToLog(`You are filled with the power of ${spell.name}!`, 'text-yellow-300');
            if (spell.effect.cleanse) {
                CLEANSABLE_DEBUFFS.forEach(d => delete player.statusEffects[d]);
                addToLog("You are cleansed of ailments!", 'text-blue-300');
            }
        } else if (spell.effect.type === 'debuff_strength') {
            currentEnemies.filter(e => e.isAlive()).forEach(e => {
                applyStatusEffect(e, 'debuff_strength', { ...spell.effect }, spell.name);
            });
            addToLog(`All enemies are weakened by ${spell.name}!`, 'text-blue-300');
        } else if (spell.effect.type === 'cleanse') {
            CLEANSABLE_DEBUFFS.forEach(d => delete player.statusEffects[d]);
            addToLog("You are cleansed of ailments!", 'text-blue-300');
        }
        updateStatsView();
    }
    // 3C. Offensive Spells (ST & AoE)
    else {
        player.stealthBrokenThisTurn = true;

        // Player accuracy / fumble check on offensive spell casts
        if (player.statusEffects?.inaccurate && Math.random() < Math.abs(player.statusEffects.inaccurate.accuracy || 0.20)) {
            addToLog(`Your blurred vision sends ${spell.name} wide of the mark!`, "text-gray-400");
            gameState.action = null;
            gameState.spellToCast = null;
            finalizePlayerAction();
            return;
        }
        if (player.statusEffects?.fumble && Math.random() < (player.statusEffects.fumble.chance || 0.20)) {
            addToLog(`Your trembling hands cause ${spell.name} to fizzle!`, "text-red-400");
            gameState.action = null;
            gameState.spellToCast = null;
            finalizePlayerAction();
            return;
        }
        if (spellData.type === 'st' && target?.statusEffects?.invisible && Math.random() < 0.50) {
            addToLog(`${spell.name} sails past empty air—${target.name} is invisible!`, "text-purple-300");
            gameState.action = null;
            gameState.spellToCast = null;
            finalizePlayerAction();
            return;
        }

        const diceCount = Math.min(spell.cap, spell.damage[0] + spellAmp);
        const spellDice = [...spell.damage];

        if (usedMagicDust) {
            const steps = { 2: 4, 3: 4, 4: 6, 6: 8, 8: 10, 10: 12 };
            if (steps[spellDice[1]]) spellDice[1] = steps[spellDice[1]];
        }
        if (spellData.element === 'nature') spellDice[1] = getNatureDiceSize(spellDice[1]);
        if (spellData.element === 'light') spellDice[1] = getLightDiceSize(spellDice[1]);

        const rollResult = rollDice(diceCount, spellDice[1], spell.name);
        if (player.isSkillActive('harmonic_attunement')) {
            rollResult.rolls = rollResult.rolls.map(r => (r === 1 ? 2 : r));
            rollResult.total = rollResult.rolls.reduce((a, b) => a + b, 0);
        }

        const baseSteps = [{ description: `Base (${diceCount}d${spellDice[1]})`, value: rollResult.rolls.join('+'), result: rollResult.total }];
        let damage = Math.floor(rollResult.total * (1 + statBonus / 20)) + Math.floor(statBonus / 5);
        baseSteps.push({ description: "Int Scaling", value: `x${(1 + statBonus / 20).toFixed(2)}`, result: damage });

        const sharedLog = { steps: baseSteps };
        if (player.isSkillActive('focus_point')) { damage = Math.floor(damage * 1.05); baseSteps.push({ description: "Third Eye Open", value: "x1.05", result: damage }); }
        damage = applyElementalMastery(damage, spellData.element, sharedLog);

        if (player.skillToggles?.['mana_overload']) damage = Math.floor(damage * 1.5);
        if (spellData.type === 'st') {
            if (player.isSkillActive('concentration_training')) damage = Math.floor(damage * 1.10);
            if (player.skillToggles?.['power_blast']) damage = Math.floor(damage * 1.25);
            if (player.skillToggles?.['mana_barrage']) damage = Math.floor(damage * 0.60);
            if (player.isSkillActive('harmonic_escalation') && target.id && gameState.comboTargetId === target.id) {
                damage = Math.floor(damage * (1 + Math.min(5, gameState.comboCount) * 0.10));
            }
        } else if (spellData.type === 'aoe') {
            if (player.skillToggles?.['singularity']) damage = Math.floor(damage * 2.0);
            if (player.skillToggles?.['rain_of_ruin']) damage = Math.floor(damage * 0.60);
            if (player.isSkillActive('flux_control')) damage = Math.floor(damage * 1.10);
            if (player.isSkillActive('siege_protocol')) damage = Math.floor(damage * 1.15);
        }

        if (player.foodBuffs?.magical_damage) damage = Math.floor(damage * player.foodBuffs.magical_damage.value);
        if (player.statusEffects.buff_magic_shield) damage = Math.floor(damage * 1.20);
        if (player.statusEffects.buff_divine && spellData.element === 'light') damage = Math.floor(damage * 1.25);
        if (usedMagicDust) damage = Math.floor(damage * 1.50);
        if (player._classKey === 'warlock' && player.signatureAbilityToggleActive) damage = Math.floor(damage * 1.20);
        if (catalyst.effect?.elemental_boost === spellData.element) damage = Math.floor(damage * 1.15);
        if (player.race === 'Elementals' && spellData.element === player.elementalAffinity) damage = Math.floor(damage * (player.level >= 20 ? 1.20 : 1.10));
        if (player.race === 'Dragonborn') damage = Math.floor(damage * (player.level >= 20 ? 1.20 : 1.10));
        if (player.statusEffects.buff_magmatic_stress) damage = Math.floor(damage * 1.25);

        damage = applyVoltaicMomentum(damage, spellData.element, sharedLog);
        if (spellData.element === 'fire') {
            const fluct = player.isSkillActive('rage_of_the_sun') ? (0.7 + Math.random() * 0.9) : (0.8 + Math.random() * 0.4);
            damage = Math.floor(damage * fluct);
        }
        damage = applyPrismaticConvergence(damage, spellData.element, sharedLog);

        // Spell Critical Check
        let spellIsCrit = false;
        const spellCritChance = player.critChance + (catalyst.effect?.spell_crit_chance || 0);
        if (catalyst.effect?.spell_crit_chance && player.rollForEffect(spellCritChance, 'Spell Crit')) {
            spellIsCrit = true;
            damage = Math.floor(damage * (catalyst.effect.spell_crit_multiplier || 1.5));
            addToLog("CRITICAL SPELL!", "text-yellow-300 font-bold");
        }

        // Overdrive Tome backlash
        if (catalyst.effect?.overdrive && Math.random() < catalyst.effect.overdrive.chance) {
            damage = Math.floor(damage * catalyst.effect.overdrive.multiplier);
            const selfDmg = Math.floor(player.maxHp * catalyst.effect.overdrive.self_damage);
            player.takeDamage(selfDmg, { ignore_defense: true, undodgeable: true });
            addToLog(`Overdrive Tome surges (3x Dmg)! Backlash deals ${selfDmg} damage.`, "text-red-400 font-bold");
        }

        // Collect Targets (respecting Singularity, Bombardment & Magus Wide/Chain Magic)
        let targets = [];
        if (spellData.type === 'st') {
            if (targetIndex !== -999 && target.speciesData) targets.push(target);
            if (player._classKey === 'magus' && player.activeModeIndex === 0 && targets.length > 0) {
                const chain = getChainTarget(target, 3, target);
                if (chain) targets.push(chain);
            }
            if (player.skillToggles?.['mana_barrage'] && targets.length > 0) {
                targets = [targets[0], targets[0], targets[0]];
                addToLog("Aetheric Torrent fires a 3-round burst!", "text-cyan-300 text-xs");
            }
        } else {
            const aoeRadius = (player._classKey === 'magus' && player.activeModeIndex === 1) ? 2 : 1;
            let pool = currentEnemies.filter(e => e.isAlive() && Math.abs(e.x - target.x) <= aoeRadius && Math.abs(e.y - target.y) <= aoeRadius);
            if (player.skillToggles?.['singularity']) {
                if (targetIndex !== -999 && target.speciesData) {
                    pool = [target];
                    addToLog("Singularity compresses the storm into a single point!", "text-purple-400 font-bold");
                } else {
                    addToLog("Unstable Concentration requires a direct enemy target!", "text-red-400");
                    player.mp += finalCost;
                    isProcessingAction = false;
                    gameState.isPlayerTurn = true;
                    updateStatsView();
                    return;
                }
            }
            if (player.skillToggles?.['rain_of_ruin']) {
                addToLog("Bombardment rains destruction! (3 Waves)", "text-red-400 font-bold");
                pool = [...pool, ...pool, ...pool];
            }
            targets = pool;
        }

        const attackOptions = {
            element: spellData.element,
            isMagic: true,
            spell_penetration: catalyst.effect?.spell_penetration || 0,
            armorPierce: (spellData.element === 'void' ? 0.10 : 0) + (player.skillToggles?.['aetheric_lance'] ? 0.10 : 0)
        };
        if (spellData.element === 'void' && player.rollForEffect(0.20 + (tierIndex * 0.05), 'Spell Void Bypass')) {
            attackOptions.ignore_defense = 0.20;
            addToLog("Void magic distorts reality! (Ignores 20% Def)", "text-purple-400 text-xs");
        }
        const warlockProcMult = (player._classKey === 'warlock' && player.signatureAbilityToggleActive) ? 1.5 : 1.0;

        // Launch Ranged Magic Cast Sigil + Elemental Orb/Sky-Strike & AoE Shockwave
        if (target && target.x !== player.x) player.facing = target.x > player.x ? 1 : -1;
        if (target && typeof animateMagicAttack === 'function') {
            const isAoESpell = spellData.type === 'aoe' && !player.skillToggles?.['singularity'];
            const waveRadius = (player._classKey === 'magus' && player.activeModeIndex === 1) ? 2 : 1;
            await animateMagicAttack(player, target, {
                element: spellData.element,
                isCrit: spellIsCrit,
                isAoE: isAoESpell,
                aoeRadius: waveRadius
            });
        }

        for (const t of targets) {
            if (!t.isAlive()) continue;
            let instanceDmg = damage;
            const instanceLog = { source: `Spell (${spell.name})`, targetName: t.name, baseDamage: rollResult.total, steps: [...baseSteps], finalDamage: 0 };

            const isSingularity = Boolean(player.skillToggles?.['singularity']);
            const isDirect = t.x === target.x && t.y === target.y;

            if (spellData.type === 'aoe' && !isSingularity && !isDirect) {
                let splashMult = spell.splash || (playerSpell.tier >= 3 ? 0.90 : (playerSpell.tier === 2 ? 0.75 : 0.50));
                if (player.isSkillActive('concentrated_spread')) splashMult += 0.10;
                if (player.skillToggles?.['ground_zero'] && !player.isSkillActive('aftershock')) splashMult -= 0.50;
                instanceDmg = Math.floor(instanceDmg * Math.max(0, Math.min(1.0, splashMult)));
            } else if (spellData.type === 'aoe' && player.skillToggles?.['ground_zero']) {
                instanceDmg = Math.floor(instanceDmg * 1.30);
            }

            if (spellData.element === 'fire' && t.statusEffects?.debuff_oiled) {
                instanceDmg *= 2;
                delete t.statusEffects.debuff_oiled;
                addToLog("The oil ignites! (2x Fire Damage)", "text-orange-500 font-bold");
            }
            if (t.speciesData?.key && typeof player.getBestiaryMasteryBonus === 'function') {
                const masteryDmg = player.getBestiaryMasteryBonus(t.speciesData.key).damage;
                if (masteryDmg > 0) {
                    const mMult = 1 + masteryDmg;
                    instanceDmg = Math.floor(instanceDmg * mMult);
                    instanceLog.steps.push({ description: "Bestiary Mastery", value: `x${mMult.toFixed(2)}`, result: instanceDmg });
                }
            }

            const result = t.takeDamage(instanceDmg, { ...attackOptions, isCritVisual: spellIsCrit }, player);
            if (spellData.element === 'light' && t.hp <= 0) t.killedByLight = true;
            addToLog(`You hit ${t.name} for <span class="font-bold text-purple-300">${result.damageDealt}</span> ${spellData.element} damage.`);

            if (result.defenseSteps) instanceLog.steps = instanceLog.steps.concat(result.defenseSteps);
            instanceLog.finalDamage = result.damageDealt;
            logDamageCalculation(instanceLog);

            // Vampiric Orb spell vamp
            if (catalyst.effect?.spell_vamp && result.damageDealt > 0) {
                const vamp = Math.floor(result.damageDealt * catalyst.effect.spell_vamp);
                if (vamp > 0) { player.hp = Math.min(player.maxHp, player.hp + vamp); updateStatsView(); }
            }

            // Might of the Heaven (Lightning Spell aftershock: 25% chance for 50% follow-up bolt)
            if (
                spellData.element === 'lightning' &&
                result.damageDealt > 0 &&
                t.isAlive() &&
                player.isSkillActive('might_of_olympus') &&
                player.rollForEffect(0.25, "Might of the Heaven")
            ) {
                const boltDmg = Math.max(1, Math.floor(result.damageDealt * 0.50));
                const boltRes = t.takeDamage(boltDmg, { element: 'lightning', isMagic: true }, player);
                addToLog(`⚡ Might of the Heaven triggers a second bolt on ${t.name} for <span class="font-bold text-yellow-300">${boltRes.damageDealt}</span>!`, "text-yellow-300 font-bold");
            }

            // Lightning Stake Jolted proc
            if (spellData.statusEffect?.type === 'jolted' && t.isAlive()) {
                const snap = Math.max(1, Math.floor(result.damageDealt * 0.25));
                applyStatusEffect(t, 'jolted', { duration: spellData.statusEffect.duration, damageSnapshot: snap }, spellData.name || spell.name);
            }

            // Aetheric Lance pierce & Overcharge knockback
            if (spellData.type === 'st' && player.skillToggles?.['aetheric_lance'] && result.damageDealt > 0) {
                const behind = currentEnemies.find(e => e.x === t.x + Math.sign(t.x - player.x) && e.y === t.y + Math.sign(t.y - player.y) && e.isAlive());
                if (behind) behind.takeDamage(Math.floor(instanceDmg * 0.50), attackOptions, player);
            }
            if (spellData.type === 'st' && player.skillToggles?.['power_blast'] && t.isAlive()) {
                await applyKnockback(t, player, 1);
            }
            if (player.skillToggles?.['oblivions_hunger'] && spellData.element === 'void' && t.isAlive()) {
                applyStatusEffect(t, 'essence_devoured', { duration: 4 }, player.name);
            }

            // Elemental Secondary Effects (with Warlock Eldritch Blessings +50% proc boost)
            if (result.damageDealt > 0 && t.isAlive()) {
                const secChance = getSecondaryChance(catalyst.rarity || 'Common') * warlockProcMult;
                switch (spellData.element) {
                    case 'water':
                        if (player.rollForEffect(player.isSkillActive('crashing_wake') ? 1.0 : secChance, "Water Spell")) {
                            applyStatusEffect(t, 'drenched', { duration: 3, move: -1, multiplier: 0.80 }, player.name);
                        }
                        break;
                    case 'earth':
                        if (!t.statusEffects.paralyzed && player.rollForEffect(secChance, 'Earth Spell')) {
                            applyStatusEffect(t, 'paralyzed', { duration: 2 }, player.name);
                        }
                        break;
                    case 'wind':
                        if (player.rollForEffect(secChance, 'Wind Spell')) await applyKnockback(t, player, 1);
                        break;
                    case 'nature': {
                        let heal = Math.floor(result.damageDealt * getLifestealPercentage(catalyst.rarity || 'Common'));
                        if (player.isSkillActive('gaias_love')) heal = Math.floor(heal * 1.25);
                        if (player.statusEffects?.buff_fertilized) heal = Math.floor(heal * (player.statusEffects.buff_fertilized.healMultiplier || 1.5));
                        if (heal > 0) { player.hp = Math.min(player.maxHp, player.hp + heal); updateStatsView(); }
                        break;
                    }
                    case 'lightning':
                        if (player.rollForEffect(secChance, 'Lightning Spell')) {
                            const bounce = getChainTarget(t, 3, t);
                            if (bounce) bounce.takeDamage(Math.floor(result.damageDealt * 0.50), { element: 'lightning', isMagic: true }, player);
                        }
                        break;
                    case 'light':
                        if (player.rollForEffect(secChance, 'Light Spell')) {
                            const myDebuffs = Object.keys(player.statusEffects).filter(e => CLEANSABLE_DEBUFFS.includes(e));
                            if (myDebuffs.length > 0) { delete player.statusEffects[myDebuffs[0]]; updateStatsView(); }
                            else {
                                const enemyBuffs = Object.keys(t.statusEffects).filter(e => PURGEABLE_BUFFS.includes(e));
                                if (enemyBuffs.length > 0) delete t.statusEffects[enemyBuffs[0]];
                            }
                        }
                        break;
                }

                // Spellweaver Catalyst: random bonus elemental secondary effect
                if (catalyst.effect?.spell_weaver && player.rollForEffect(catalyst.effect.spell_weaver * warlockProcMult, 'Spellweaver Catalyst')) {
                    const weavePool = ['water', 'earth', 'wind', 'nature', 'lightning', 'light'].filter(el => el !== spellData.element);
                    const wovenEl = weavePool[Math.floor(Math.random() * weavePool.length)];
                    addToLog(`Spellweaver weaves chaotic ${capitalize(wovenEl)} energy into ${spell.name}!`, 'text-fuchsia-300 text-xs font-bold');

                    if (wovenEl === 'water') {
                        applyStatusEffect(t, 'drenched', { duration: 3, move: -1, multiplier: 0.80 }, 'Spellweaver');
                    } else if (wovenEl === 'earth' && !t.statusEffects.paralyzed) {
                        applyStatusEffect(t, 'paralyzed', { duration: 2 }, 'Spellweaver');
                    } else if (wovenEl === 'wind') {
                        await applyKnockback(t, player, 1);
                    } else if (wovenEl === 'nature') {
                        let heal = Math.max(1, Math.floor(result.damageDealt * 0.15));
                        if (player.isSkillActive('gaias_love')) heal = Math.floor(heal * 1.25);
                        if (player.statusEffects?.buff_fertilized) heal = Math.floor(heal * (player.statusEffects.buff_fertilized.healMultiplier || 1.5));
                        player.hp = Math.min(player.maxHp, player.hp + heal);
                        updateStatsView();
                    } else if (wovenEl === 'lightning') {
                        const bounce = getChainTarget(t, 3, t);
                        if (bounce) bounce.takeDamage(Math.max(1, Math.floor(result.damageDealt * 0.50)), { element: 'lightning', isMagic: true }, player);
                    } else if (wovenEl === 'light') {
                        const myDebuffs = Object.keys(player.statusEffects).filter(e => CLEANSABLE_DEBUFFS.includes(e));
                        if (myDebuffs.length > 0) { delete player.statusEffects[myDebuffs[0]]; updateStatsView(); }
                    }
                }
            }

            if (player.isSkillActive('monolith_of_earth') && spellData.element === 'earth') {
                applyStatusEffect(player, 'buff_monolith', { name: "Monolith", duration: 2, icon: '🗿', description: "+25% Armor" }, player.name);
            }

            // Fire Ground Effects: Magma Pool & Echoes of Cinder (Unstable Fire)
            if (spellData.element === 'fire' && isElementalStateActive('fire')) {
                if (player.skillToggles?.['magma_pool']) {
                    const magmaDur = 2 + (player.isSkillActive('continuous_magma') ? 1 : 0);
                    const tDice = Math.max(1, Math.floor(diceCount / 2));
                    const offsets = player.isSkillActive('greater_magma_pool')
                        ? [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]
                        : [{ x: 0, y: 0 }];
                    offsets.forEach(off => {
                        const tx = t.x + off.x;
                        const ty = t.y + off.y;
                        if (tx >= 0 && tx < gameState.gridWidth && ty >= 0 && ty < gameState.gridHeight &&
                            !gameState.gridObjects.some(o => o.x === tx && o.y === ty && ['trap', 'obstacle', 'terrain'].includes(o.type))) {
                            gameState.gridObjects.push({ type: 'trap', subtype: 'magma', x: tx, y: ty, duration: magmaDur, diceCount: tDice, diceSides: spellDice[1], flatDamageBonus: 0, emoji: '🌋', name: 'Magma Pool' });
                        }
                    });
                }
                if (player.isSkillActive('pillar_of_fire') && !gameState.gridObjects.some(o => o.x === t.x && o.y === t.y && o.subtype === 'unstable_fire')) {
                    gameState.gridObjects.push({ type: 'trap', subtype: 'unstable_fire', x: t.x, y: t.y, duration: 2, damageSnapshot: Math.max(1, result.damageDealt), emoji: '🔥', name: 'Unstable Fire' });
                }
            }
        }
    }

    // 4. Post-Cast Bookkeeping
    if (spellData.element === 'earth') {
        spawnJaggedEarthPattern(target, spellData.type === 'aoe' ? '3x3' : 'single');
    }
    if (spellData.type === 'st' && spellData.element !== 'healing' && target?.speciesData) {
        target.id = target.id || `enemy_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        if (gameState.comboTargetId === target.id) gameState.comboCount++;
        else { gameState.comboTargetId = target.id; gameState.comboCount = 1; }
    } else {
        gameState.comboTargetId = null;
        gameState.comboCount = 0;
    }

    gameState.action = null;
    gameState.spellToCast = null;
    if (!gameState.battleEnded) checkBattleStatus();
    finalizePlayerAction();
}

// =============================================================================
// SECTION 6: SWALLOW ESCAPE ACTION
// =============================================================================

function struggleSwallow() {
    if (!player.statusEffects.swallowed) return;
    const swallower = player.statusEffects.swallowed.source;

    if (!swallower || !swallower.isAlive()) {
        delete player.statusEffects.swallowed;
        addToLog("Your captor has fallen! You crawl out.", 'text-green-400');
        renderBattleGrid();
        finalizePlayerAction();
        return;
    }

    const struggleDmg = Math.floor((rollDice(1, 6, 'Struggle').total + Math.floor(player.totalStrength / 2)) * 0.5);
    addToLog("You struggle violently inside the beast!", 'text-yellow-300');
    const { damageDealt } = swallower.takeDamage(struggleDmg, { ignore_defense: 0.5 }, player);
    addToLog(`You dealt <span class="font-bold text-yellow-300">${damageDealt}</span> damage from the inside!`);

    if (!gameState.battleEnded) checkBattleStatus(true);

    if (gameState.battleEnded || !swallower.isAlive()) {
        delete player.statusEffects.swallowed;
        addToLog("You burst free from the fallen beast!", 'text-green-400 font-bold');
        isProcessingAction = false;
        return;
    }

    const escapeChance = 0.05 + (player.totalIntelligence / 100);
    if (player.rollForEffect(escapeChance, 'Struggle Escape')) {
        delete player.statusEffects.swallowed;
        addToLog("You find an opening and squirm free!", 'text-green-300');
    } else {
        addToLog("You fail to escape!", 'text-red-400');
    }

    gameState.isPlayerTurn = false;
    finalizePlayerAction();
}