// battle_skills.js
// Part 2 of 4 of the split Battle System:
// Execution of all Skill Tree Active Arts (Elemental, Weapon, Shield, General)
// and Cook's On-Field Cooking signature ability.

/**
 * Executes an equipped Skill Tree Active Art.
 * Fixed: centralizes MP deduction so skills like self_flagellation, gore_crazed_howl,
 * last_stand, weak_point_attack, and glacial_palm no longer deduct MP twice.
 */
async function executeActiveSkill(skillId, target, variableCost = null) {
    const skillNode = SKILL_TREE[skillId];
    if (!skillNode) {
        isProcessingAction = false;
        return;
    }

    const reqCheck = checkSkillRequirements(skillId);
    if (!reqCheck.allowed) {
        addToLog(`Cannot use ${skillNode.name}: Requires ${reqCheck.required}!`, "text-red-400");
        isProcessingAction = false;
        renderBattleGrid();
        return;
    }

    let cost = skillNode.effect.cost || 0;
    const isUnarmored = !player.equippedArmor || ["Traveler's Garb", "Traveler's Armor", "Traveler’s Armor", "naked"].includes(player.equippedArmor.name);

    // Skill Cost Modifiers
    if (player.skillToggles?.['vacuum_fist'] && player.equippedWeapon?.class === 'Hand-to-Hand' && isUnarmored) {
        cost += 10;
    }
    if (skillId === 'eternal_dance') {
        if (player.skillToggles?.['flowing_curvature']) {
            if (variableCost === null) {
                renderUnendingFlowInput(target);
                return;
            }
            cost = variableCost;
        } else {
            cost = 20;
        }
    }
    if (skillId === 'hallowed_barrage') {
        if (!player.equippedCatalyst || player.equippedCatalyst.name === 'None') {
            addToLog("Hallowed Barrage requires a Catalyst!", "text-red-400");
            isProcessingAction = false;
            return;
        }
        if (variableCost === null) {
            renderVariableCostInput("Hallowed Barrage", 20, "Bolt", target, (selectedCost) => {
                executeActiveSkill('hallowed_barrage', target, selectedCost);
            });
            return;
        }
        cost = variableCost;
    }

    if (player.skillToggles?.['void_trance'] && cost > 0) {
        addToLog("You cannot use MP-consuming skills while Meditating!", "text-purple-400");
        isProcessingAction = false;
        renderBattleGrid();
        return;
    }

    if (cost > 0 && player.mp < cost) {
        addToLog(`Not enough MP! (Need ${cost})`, "text-red-400");
        isProcessingAction = false;
        renderBattleGrid();
        return;
    }

    // Pay base cost once up front (refunded if a skill-specific check aborts below)
    const refundCost = () => {
        if (cost > 0) {
            player.mp += cost;
            updateStatsView();
        }
        isProcessingAction = false;
        renderBattleGrid();
    };

    if (cost > 0) {
        player.mp -= cost;
        updateStatsView();
    }

    const actionType = skillNode.effect.action;
    const isHeavy = STR_WEAPONS.includes(player.equippedWeapon?.class);
    const activeArtMultiplier = (isHeavy && player.isSkillActive('blessing_of_giants')) ? 1.20 : 1.0;

    // Shared helpers for Fist Arts
    const getRefDmg = () => (player.physicalDamageBonus || 0) + 10;
    const handleAeroVajraPierce = (targetEntity, damageAmount) => {
        if (!(player.skillToggles?.['vacuum_fist'] && player.isSkillActive('way_of_empty_hand') && isUnarmored)) return;
        const dx = Math.sign(targetEntity.x - player.x);
        const dy = Math.sign(targetEntity.y - player.y);
        let cx = player.x + dx;
        let cy = player.y + dy;
        while (cx !== targetEntity.x || cy !== targetEntity.y) {
            const collateral = currentEnemies.find(e => e.x === cx && e.y === cy && e.isAlive());
            if (collateral) {
                collateral.takeDamage(Math.floor(damageAmount * 0.50), { element: 'wind', isMagic: true }, player);
                addToLog(`Aero-Vajra pierces ${collateral.name}!`, "text-purple-300 text-xs");
            }
            cx += dx;
            cy += dy;
            if (Math.abs(cx - player.x) > 10 || Math.abs(cy - player.y) > 10) break;
        }
    };
    const handleShatterpoint = (targetEntity) => {
        if (targetEntity?.isAlive?.() && player.isSkillActive('shatterpoint_impact') && player.rollForEffect(0.15, "Shatterpoint Art")) {
            applyStatusEffect(targetEntity, 'paralyzed', { duration: 1 }, player.name);
            addToLog("Concussive Blast! Target paralyzed.", "text-cyan-300 font-bold text-xs");
        }
    };

    // =========================================================================
    // 1. WATER ARTS
    // =========================================================================
    if (actionType === 'aqueous_aegis') {
        if (player.statusEffects?.cd_aqueous_aegis) {
            addToLog("Aqueous Aegis is on cooldown!", "text-red-400");
            refundCost();
            return;
        }
        player.statusEffects.buff_aqueous_aegis = {
            name: "Aqueous Aegis", duration: 4, icon: '🫧', description: "Negates 65% of next hit."
        };
        addToLog(`${player.name} is surrounded by a shimmering protective bubble!`, "text-blue-300 font-bold");
        finalizePlayerAction();
        return;
    }

    if (actionType === 'glacial_ordnance') {
        if (player.weaponElement !== 'water') {
            addToLog("Requires a Water-Infused Weapon!", "text-red-400");
            refundCost();
            return;
        }
        const targets = [];
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const enemy = currentEnemies.find(e => e.x === target.x + dx && e.y === target.y + dy && e.isAlive());
                if (enemy) targets.push(enemy);
            }
        }
        addToLog(`${player.name} fires a Glacial Ordnance!`, "text-cyan-300 font-bold");
        gameState.suppressTurnEnd = true;
        for (const t of targets) {
            if (!t.statusEffects.frostbite) t.statusEffects.frostbite = { stacks: 0 };
            t.statusEffects.frostbite.stacks++;
            await performPlayerAttack(t);
            await new Promise(r => setTimeout(r, 150));
        }
        gameState.suppressTurnEnd = false;
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (skillId === 'sudsy_minefield') {
        if (player.weaponElement !== 'water') {
            addToLog("Hydrostatic Minefield requires a Water-Infused Weapon!", "text-red-400");
            refundCost();
            return;
        }
        const isOccupied = isCellBlocked(target.x, target.y, false, false) ||
            gameState.gridObjects.some(o => o.x === target.x && o.y === target.y);
        if (isOccupied) {
            addToLog("You must place the minefield on an empty tile.", "text-red-400");
            refundCost();
            return;
        }
        const dmg = rollDice(1, 6, "Hydrostatic Minefield Setup").total + player.physicalDamageBonus;
        gameState.gridObjects.push({
            type: 'trap', subtype: 'sudsy_minefield', x: target.x, y: target.y,
            emoji: '🫧', name: 'Hydrostatic Minefield', damageSnapshot: dmg, duration: 4, source: player
        });
        addToLog(`${player.name} deploys a Hydrostatic Minefield!`, "text-cyan-300");
        gameState.isPlayerTurn = false;
        renderBattleGrid();
        finalizePlayerAction();
        return;
    }

    if (actionType === 'hoarfrost_haze') {
        if (player.weaponElement !== 'water') {
            addToLog("Frozen Armament requires a Water-Infused Weapon!", "text-red-400");
            refundCost();
            return;
        }
        applyStatusEffect(player, 'buff_frozen_armament', {
            name: 'Frozen Armament', type: 'buff', duration: 4, icon: '❄️',
            description: 'Weapon coated in Rime-Ice. +1d8 Water Dmg, +1 Frostbite per hit.', isFrozenArmament: true
        }, player.name);

        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const offsets = Math.abs(dx) >= Math.abs(dy)
            ? [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }, { x: dx >= 0 ? 1 : -1, y: 0 }, { x: dx >= 0 ? 1 : -1, y: 1 }, { x: dx >= 0 ? 1 : -1, y: -1 }]
            : [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: dy >= 0 ? 1 : -1 }, { x: 1, y: dy >= 0 ? 1 : -1 }, { x: -1, y: dy >= 0 ? 1 : -1 }];

        offsets.forEach(off => {
            const tx = target.x + off.x;
            const ty = target.y + off.y;
            if (tx < 0 || tx >= gameState.gridWidth || ty < 0 || ty >= gameState.gridHeight) return;
            const existing = gameState.gridObjects.find(o => o.x === tx && o.y === ty);
            if (existing && ['obstacle', 'terrain', 'totem'].includes(existing.type)) return;
            if (existing && existing.subtype === 'frozen_mist') gameState.gridObjects.splice(gameState.gridObjects.indexOf(existing), 1);
            gameState.gridObjects.push({ type: 'hazard', subtype: 'frozen_mist', x: tx, y: ty, emoji: '🌫️', name: 'Frozen Mist', duration: 4, source: player });
        });

        addToLog(`${player.name} unleashes a freezing mist and coats their weapon in ice!`, "text-cyan-300");
        gameState.isPlayerTurn = false;
        renderBattleGrid();
        finalizePlayerAction();
        return;
    }

    // =========================================================================
    // 2. EARTH ARTS
    // =========================================================================
    if (actionType === 'gravitational_anchor') {
        const targetLoc = { x: target.x, y: target.y };
        addToLog(`${player.name} manifests a gravity well!`, "text-orange-500 font-bold");

        player.tempAttackMods = { multiplier: 1.50 * activeArtMultiplier };
        const origEl = player.weaponElement;
        player.weaponElement = 'earth';
        await performPlayerAttack(target);
        player.weaponElement = origEl;
        delete player.tempAttackMods;

        spawnJaggedEarthPattern(targetLoc, 'single');

        if (target.isAlive?.()) {
            if (player.skillToggles?.['geomantic_polarity']) {
                addToLog(`${target.name} is violently repelled by the inverted gravity!`, "text-orange-400");
                await applyKnockback(target, player, 2);
            } else if (!target.speciesData?.status_immunities?.includes('pulled')) {
                addToLog(`${target.name} is dragged by the gravity!`, "text-orange-400");
                for (let i = 0; i < 2; i++) {
                    const nextX = target.x + Math.sign(player.x - target.x);
                    const nextY = target.y + Math.sign(player.y - target.y);
                    if (nextX === player.x && nextY === player.y) break;
                    if (!isCellBlocked(nextX, nextY, false, false)) {
                        target.x = nextX;
                        target.y = nextY;
                        renderBattleGrid();
                        await new Promise(r => setTimeout(r, 140));
                    } else break;
                }
            }
        }
        finalizePlayerAction();
        return;
    }

    if (actionType === 'terrestrial_rejection') {
        const isInverted = Boolean(player.skillToggles?.['geomantic_polarity']);
        addToLog(`${player.name} ${isInverted ? "creates a vacuum with Geomantic Polarity!" : "reverses gravity with Terrestrial Rejection!"}`, "text-orange-500 font-bold");
        spawnJaggedEarthPattern({ x: player.x, y: player.y }, 'ring');

        const radius = isInverted ? 2 : 1;
        const targets = currentEnemies.filter(e =>
            e.isAlive() &&
            Math.abs(e.x - player.x) <= radius &&
            Math.abs(e.y - player.y) <= radius &&
            !(e.x === player.x && e.y === player.y)
        );

        gameState.suppressTurnEnd = true;
        const origEl = player.weaponElement;
        for (const t of targets) {
            player.tempAttackMods = { multiplier: 1.0 * activeArtMultiplier };
            player.weaponElement = 'earth';
            await performPlayerAttack(t);
            player.weaponElement = origEl;
            delete player.tempAttackMods;

            if (t.isAlive()) {
                if (isInverted) {
                    const destX = t.x + Math.sign(player.x - t.x);
                    const destY = t.y + Math.sign(player.y - t.y);
                    if (!isCellBlocked(destX, destY, false, false)) {
                        t.x = destX;
                        t.y = destY;
                        renderBattleGrid();
                    }
                } else {
                    await applyKnockback(t, player, 2);
                }
            }
            await new Promise(r => setTimeout(r, 100));
        }
        gameState.suppressTurnEnd = false;
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'spawn_totem') {
        const tx = target.x;
        const ty = target.y;
        const enemyOnTile = (target.isAlive && target.speciesData)
            ? target
            : currentEnemies.find(e => e.x === tx && e.y === ty && e.isAlive());

        if (enemyOnTile) {
            addToLog(`${player.name} raises the Totem directly under ${enemyOnTile.name}!`, "text-orange-500 font-bold");
            const weapon = player.equippedWeapon;
            const rawDmg = rollDice(weapon.damage[0], weapon.damage[1], "Totem Crush").total;
            const magicDmg = Math.floor((rawDmg + player.magicalDamageBonus) * 2.0);
            const res = enemyOnTile.takeDamage(magicDmg, { isMagic: true, element: 'earth' }, player);
            addToLog(`The earth erupts beneath them for <span class="font-bold text-purple-300">${res.damageDealt}</span> damage!`, "text-yellow-300");
            await applyKnockback(enemyOnTile, player, 1);
        }

        if (isCellBlocked(tx, ty, false, false)) {
            if (!enemyOnTile) {
                addToLog("Cannot summon Totem there!", "text-red-400");
                refundCost();
                return;
            }
            addToLog("The enemy was too heavy to move! The Totem crumbles.", "text-red-400");
            checkBattleStatus(true);
            finalizePlayerAction();
            return;
        }

        addToLog(`${player.name} raises the Lithic Sovereign!`, "text-orange-500 font-bold title-glow");
        gameState.gridObjects.push({
            type: 'totem', subtype: 'lithic_sovereign', x: tx, y: ty,
            emoji: '🗿', name: 'Totem Stela', duration: 5, radius: 2, faction: 'player'
        });
        updateTotemAuras(player);
        if (player.npcAlly) updateTotemAuras(player.npcAlly);
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    // =========================================================================
    // 3. WIND ARTS
    // =========================================================================
    if (actionType === 'gale_cannon') {
        const dx = Math.sign(target.x - player.x);
        const dy = Math.sign(target.y - player.y);
        if (dx === 0 && dy === 0) {
            addToLog("You cannot fire the cannon at yourself.", "text-red-400");
            refundCost();
            return;
        }

        addToLog(`${player.name} fires the Tempest Piercer!`, "text-cyan-300 font-bold");
        let currentMult = 2.0;
        let cx = player.x;
        let cy = player.y;
        const origEl = player.weaponElement;

        gameState.suppressTurnEnd = true;
        for (let i = 0; i < 6; i++) {
            cx += dx;
            cy += dy;
            if (cx < 0 || cx >= gameState.gridWidth || cy < 0 || cy >= gameState.gridHeight) break;

            const obs = gameState.gridObjects.find(o => o.x === cx && o.y === cy && o.type === 'obstacle');
            if (obs) {
                addToLog(`The gale shatters the ${obs.name}!`, "text-cyan-400");
                gameState.gridObjects.splice(gameState.gridObjects.indexOf(obs), 1);
                break;
            }

            const enemy = currentEnemies.find(e => e.x === cx && e.y === cy && e.isAlive());
            if (enemy) {
                player.tempAttackMods = { multiplier: currentMult * activeArtMultiplier };
                player.weaponElement = 'wind';
                await performPlayerAttack(enemy);
                player.weaponElement = origEl;
                delete player.tempAttackMods;
                currentMult *= 0.5;
                await new Promise(r => setTimeout(r, 140));
            }
        }
        renderBattleGrid();
        gameState.suppressTurnEnd = false;
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'condensed_gale') {
        if (!player.equippedCatalyst || player.equippedCatalyst.name === 'None') {
            addToLog("Condensed Gale requires a Catalyst!", "text-red-400");
            refundCost();
            return;
        }
        addToLog(`${player.name} hurls a compressed sphere of storm!`, "text-cyan-300 font-bold");
        const amp = (player.equippedCatalyst.effect?.dice_amp || 0) + (player.equippedCatalyst.effect?.spell_amp || 0) +
            (player.equippedArmor?.effect?.dice_amp || 0) + (player.equippedArmor?.effect?.spell_amp || 0);
        const roll = rollDice(2 + amp, 6, "Condensed Gale");
        const statBonus = player.magicalDamageBonus;
        let dmg = Math.floor(roll.total * (1 + statBonus / 20)) + Math.floor(statBonus / 5);
        if (player.equippedCatalyst.effect?.elemental_boost === 'wind') dmg = Math.floor(dmg * 1.15);

        if (typeof animateMagicAttack === 'function') {
            await animateMagicAttack(player, target, { element: 'wind' });
        }
        const res = target.takeDamage(dmg, { element: 'wind', isMagic: true }, player);
        addToLog(`${target.name} is blasted for <span class="font-bold text-cyan-300">${res.damageDealt}</span> damage!`);
        if (target.isAlive()) {
            await applyKnockback(target, player, 2);
            if (player.rollForEffect(0.20, "Condensed Gale Stun")) {
                applyStatusEffect(target, 'stunned', { duration: 1 }, player.name);
            }
        }
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'maelstrom_imperative') {
        if (!player.equippedCatalyst || player.equippedCatalyst.name === 'None') {
            addToLog("Maelstrom Imperative requires a Catalyst!", "text-red-400");
            refundCost();
            return;
        }
        const amp = (player.equippedCatalyst.effect?.dice_amp || 0) + (player.equippedCatalyst.effect?.spell_amp || 0) +
            (player.equippedArmor?.effect?.dice_amp || 0) + (player.equippedArmor?.effect?.spell_amp || 0);
        const existingIdx = gameState.gridObjects.findIndex(o => o.subtype === 'tornado');
        if (existingIdx > -1) gameState.gridObjects.splice(existingIdx, 1);

        gameState.gridObjects.push({
            type: 'hazard', subtype: 'tornado', x: target.x, y: target.y,
            emoji: '🌪️', name: 'Maelstrom', duration: 5, snapshotAmp: amp, source: player
        });
        addToLog(`${player.name} tears open the sky!`, "text-cyan-300 font-bold title-glow");
        renderBattleGrid();
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    // =========================================================================
    // 4. FIRE ARTS
    // =========================================================================
    if (actionType === 'solar_prominence') {
        if (player.weaponElement !== 'fire') {
            addToLog("Requires a Fire-Infused Weapon!", "text-red-400");
            refundCost();
            return;
        }
        const dx = Math.sign(target.x - player.x);
        const dy = Math.sign(target.y - player.y);
        const sideOffsets = Math.abs(dx) > Math.abs(dy) ? [{ x: 0, y: -1 }, { x: 0, y: 1 }] : [{ x: -1, y: 0 }, { x: 1, y: 0 }];

        const tileCoords = [{ x: target.x, y: target.y }];
        const targets = target.isAlive?.() && target.speciesData ? [target] : [];

        sideOffsets.forEach(off => {
            const sx = target.x + off.x;
            const sy = target.y + off.y;
            tileCoords.push({ x: sx, y: sy });
            const enemy = currentEnemies.find(e => e.isAlive() && e.x === sx && e.y === sy);
            if (enemy) targets.push(enemy);
        });

        addToLog(`${player.name} swings the Blade of Fire!`, "text-orange-500 font-bold");
        gameState.suppressTurnEnd = true;
        for (const t of targets) {
            player.tempAttackMods = { multiplier: (2.0 + Math.random() * 0.5) * activeArtMultiplier };
            await performPlayerAttack(t);
            delete player.tempAttackMods;
            await new Promise(r => setTimeout(r, 140));
        }

        player.statusEffects.buff_blade_of_fire = {
            name: "Blade of Fire", type: 'buff', duration: 3, icon: '🔥',
            description: "Blade covered in fire. Deals +1d8 Magical Fire dmg.", damage: [1, 8], element: 'fire', isMagic: true
        };
        addToLog("Your blade is wreathed in everlasting flame!", "text-orange-300");

        if (player.isSkillActive('corona_ballet')) {
            const trapDmg = rollDice(player.equippedWeapon.damage[0], player.equippedWeapon.damage[1], 'Corona Ballet').total + player.physicalDamageBonus;
            tileCoords.forEach(pos => {
                if (pos.x >= 0 && pos.x < gameState.gridWidth && pos.y >= 0 && pos.y < gameState.gridHeight &&
                    !gameState.gridObjects.some(o => o.x === pos.x && o.y === pos.y && o.type === 'obstacle')) {
                    gameState.gridObjects.push({ type: 'trap', subtype: 'unstable_fire', x: pos.x, y: pos.y, duration: 2, damageSnapshot: trapDmg, emoji: '🔥', name: 'Unstable Fire' });
                }
            });
        }

        gameState.suppressTurnEnd = false;
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'pyroclastic_geode') {
        if (!player.equippedCatalyst || player.equippedCatalyst.name === 'None' || !isElementalStateActive('fire')) {
            addToLog("Pyroclastic Geode requires a Catalyst and Fire Affinity!", "text-red-400");
            refundCost();
            return;
        }
        addToLog(`${player.name} plants a catastrophe!`, "text-orange-500 font-bold");
        const totalAmp =
            (player.equippedCatalyst.effect?.dice_amp || 0) + (player.equippedCatalyst.effect?.spell_amp || 0) +
            (player.equippedArmor?.effect?.dice_amp || 0) + (player.equippedArmor?.effect?.spell_amp || 0);
        const roll = rollDice(2 + totalAmp, 6, "Geode Impact");
        const statBonus = player.magicalDamageBonus;
        const magicDmg = Math.floor(roll.total * (1 + statBonus / 20)) + Math.floor(statBonus / 5);

        if (target.isAlive?.() && target.speciesData) {
            if (typeof animateMagicAttack === 'function') {
                await animateMagicAttack(player, target, { element: 'fire', isAoE: true, aoeRadius: 1 });
            }
            const res = target.takeDamage(magicDmg, { element: 'fire', isMagic: true }, player);
            addToLog(`The geode strikes ${target.name} for <span class="font-bold text-orange-300">${res.damageDealt}</span> damage!`, "text-orange-200");
        }

        gameState.gridObjects.push({
            type: 'trap', subtype: 'pyroclastic_geode', x: target.x, y: target.y, emoji: '💥',
            name: 'Volatile Geode', duration: 1, source: player,
            storedDice: 1 + Math.floor(totalAmp / 2), shouldRespawn: player.isSkillActive('continuous_magma')
        });
        addToLog("A Volatile Geode is planted, pulsating with heat...", "text-orange-400 italic");
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'valkyrie_of_flame') {
        if (!isElementalStateActive('fire')) {
            addToLog("Valkyrie of Flame requires Fire Affinity!", "text-red-400");
            refundCost();
            return;
        }
        addToLog(`${player.name} raises a hand, summoning the daughters of ash!`, "text-orange-500 font-bold title-glow");
        const offsets = shuffleArray([
            { x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 },
            { x: 1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: -1, y: -1 }
        ]);
        let count = 0;
        for (const off of offsets) {
            if (count >= 3) break;
            const sx = player.x + off.x;
            const sy = player.y + off.y;
            if (!isCellBlocked(sx, sy, false, false)) {
                gameState.gridObjects.push({
                    type: 'minion', subtype: 'spritefire', name: 'Spritefire', emoji: '🧚‍♀️',
                    x: sx, y: sy, duration: 3, faction: 'player',
                    weaponSnapshot: JSON.parse(JSON.stringify(player.equippedWeapon)),
                    statBonusSnapshot: player.physicalDamageBonus
                });
                count++;
            }
        }
        addToLog(count > 0 ? `${count} Spritefires materialize from the heat!` : "No room for the flames to take shape.", count > 0 ? "text-yellow-300" : "text-gray-400");
        gameState.isPlayerTurn = false;
        renderBattleGrid();
        finalizePlayerAction();
        return;
    }

    // =========================================================================
    // 5. LIGHTNING ARTS
    // =========================================================================
    if (actionType === 'wrath_of_keraunos') {
        addToLog(`${player.name} calls down the Wrath of Keraunos!`, "text-blue-400 font-bold title-glow");
        player.tempAttackMods = { multiplier: 1.5 * activeArtMultiplier };
        const origEl = player.weaponElement;
        player.weaponElement = 'lightning';
        await performPlayerAttack(target);
        player.weaponElement = origEl;
        delete player.tempAttackMods;

        applyStatusEffect(player, 'buff_keraunos_charge', {
            name: "Keraunos' Charge", type: 'buff', duration: 4, icon: '⚡',
            description: 'Weapon crackles with electricity. +1d8 Lightning Dmg on hit.', damage: [1, 8], element: 'lightning'
        }, player.name);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'aspect_of_tempest') {
        addToLog(`${player.name} becomes the Aspect of the Tempest!`, "text-blue-400 font-bold title-glow");
        applyStatusEffect(player, 'buff_stormhearted', {
            name: "Stormhearted", type: 'buff', duration: 4, icon: '🌩️',
            description: '+30% Dmg, +1 Move. Weak to Earth/Lightning.'
        }, player.name);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'blink_bolt') {
        const dx = target.x - player.x;
        const dy = target.y - player.y;
        if (dx !== 0 && dy !== 0) { addToLog("Thunderclap Flash must be in a straight line!", "text-red-400"); refundCost(); return; }

        const travelDist = (Math.abs(dx) + Math.abs(dy)) - 1;
        if (travelDist < 1) { addToLog("Target is too close to dash.", "text-red-400"); refundCost(); return; }

        const extraCost = travelDist * 10;
        if (player.mp < extraCost) { addToLog(`Not enough MP for this distance! Need ${extraCost} more.`, "text-red-400"); refundCost(); return; }

        const stepX = Math.sign(dx);
        const stepY = Math.sign(dy);
        const dashPath = [];
        for (let i = 1; i <= travelDist; i++) {
            const cx = player.x + stepX * i;
            const cy = player.y + stepY * i;
            if (isCellBlocked(cx, cy, false, _isPlayerFlying())) { addToLog("The path is obstructed!", "text-red-400"); refundCost(); return; }
            dashPath.push({ x: cx, y: cy });
        }

        player.mp -= extraCost;
        updateStatsView();
        addToLog("You flash across the gap!", "text-cyan-300 font-bold");

        for (const step of dashPath) {
            player.x = step.x;
            player.y = step.y;
            renderBattleGrid();
            await new Promise(r => setTimeout(r, 40));
        }
        player.tilesMovedThisTurn += travelDist;

        if (player.isSkillActive('voltaic_momentum')) {
            player.staticCharge = Math.min(5, (player.staticCharge || 0) + travelDist);
        }

        player.tempAttackMods = { multiplier: (1.5 + 0.30 * travelDist) * activeArtMultiplier };
        const origEl = player.weaponElement;
        player.weaponElement = 'lightning';
        await performPlayerAttack(target);
        player.weaponElement = origEl;
        delete player.tempAttackMods;

        renderBattleGrid();
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'flowering_thunderbolt') {
        if (!player.equippedCatalyst || player.equippedCatalyst.name === 'None') {
            addToLog("Fulgurous Bloom requires a Catalyst!", "text-red-400");
            refundCost();
            return;
        }
        addToLog(`${player.name} plants the seed of thunder!`, "text-yellow-300 font-bold");
        const spellAmp = (player.equippedCatalyst.effect?.spell_amp || 0) + (player.equippedArmor?.effect?.spell_amp || 0);
        const roll = rollDice(2 + spellAmp, 8, "Fulgurous Bloom");
        const statBonus = player.magicalDamageBonus;
        let dmg = Math.floor(roll.total * (1 + statBonus / 20)) + Math.floor(statBonus / 5);
        if (player.equippedCatalyst.effect?.elemental_boost === 'lightning') dmg = Math.floor(dmg * 1.15);
        if (player.race === 'Dragonborn') dmg = Math.floor(dmg * (player.level >= 20 ? 1.20 : 1.10));
        dmg = applyVoltaicMomentum(dmg, 'lightning');

        if (target?.isAlive?.()) {
            if (typeof animateMagicAttack === 'function') {
                await animateMagicAttack(player, target, { element: 'lightning' });
            }
            applyStatusEffect(target, 'conductive_pollen', {
                name: "Conductive Pollen", duration: 4, icon: '🌸',
                description: "Lightning Dmg Taken +25%", elemental_vuln: { amount: 0.25 }
            }, player.name);
            target.takeDamage(dmg, { element: 'lightning', isMagic: true }, player);
        }
        renderBattleGrid();
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    // =========================================================================
    // 6. NATURE ARTS
    // =========================================================================
    if (actionType === 'miasma_of_decay') {
        if (player.weaponElement !== 'nature') { addToLog("Miasma of Decay requires a Nature-Infused Weapon!", "text-red-400"); refundCost(); return; }
        applyStatusEffect(player, 'buff_decaying_touch', {
            name: 'Decaying Touch', type: 'buff', duration: 4, icon: '🤢',
            description: 'Weapon coated in rot. +1d8 Nature Dmg.', damage: [1, 8], element: 'nature'
        }, player.name);

        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const offsets = Math.abs(dx) >= Math.abs(dy)
            ? [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }, { x: dx >= 0 ? 1 : -1, y: 0 }, { x: dx >= 0 ? 1 : -1, y: 1 }, { x: dx >= 0 ? 1 : -1, y: -1 }]
            : [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: dy >= 0 ? 1 : -1 }, { x: 1, y: dy >= 0 ? 1 : -1 }, { x: -1, y: dy >= 0 ? 1 : -1 }];

        offsets.forEach(off => {
            const tx = target.x + off.x;
            const ty = target.y + off.y;
            if (tx < 0 || tx >= gameState.gridWidth || ty < 0 || ty >= gameState.gridHeight) return;
            const existing = gameState.gridObjects.find(o => o.x === tx && o.y === ty);
            if (existing && ['obstacle', 'terrain', 'totem'].includes(existing.type)) return;
            if (existing) gameState.gridObjects.splice(gameState.gridObjects.indexOf(existing), 1);
            gameState.gridObjects.push({ type: 'hazard', subtype: 'poison_mist', x: tx, y: ty, emoji: '🤢', name: 'Miasma', duration: 4, source: player });
        });

        addToLog(`${player.name} exhales a cloud of decay!`, "text-green-400 font-bold");
        gameState.isPlayerTurn = false;
        renderBattleGrid();
        finalizePlayerAction();
        return;
    }

    if (actionType === 'crucible_of_bloom') {
        if (!player.equippedCatalyst || player.equippedCatalyst.name === 'None') { addToLog("Crucible of Bloom requires a Catalyst!", "text-red-400"); refundCost(); return; }
        addToLog(`${player.name} sows the seeds of the Crucible!`, "text-green-400 font-bold");
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const tx = target.x + dx;
                const ty = target.y + dy;
                if (tx < 0 || tx >= gameState.gridWidth || ty < 0 || ty >= gameState.gridHeight) continue;
                const existing = gameState.gridObjects.find(o => o.x === tx && o.y === ty);
                if (existing && ['obstacle', 'terrain', 'totem'].includes(existing.type)) continue;
                if (existing) gameState.gridObjects.splice(gameState.gridObjects.indexOf(existing), 1);
                gameState.gridObjects.push({ type: 'hazard', subtype: 'blooming_powder', x: tx, y: ty, emoji: '🌸', name: 'Blooming Powder', duration: 4, source: player });
            }
        }
        gameState.isPlayerTurn = false;
        renderBattleGrid();
        finalizePlayerAction();
        return;
    }

    if (actionType === 'carrion_bloom') {
        if (player.weaponElement !== 'nature') { addToLog("Carrion Bloom requires a Nature-Infused Weapon!", "text-red-400"); refundCost(); return; }
        addToLog(`${player.name} strikes to force the bloom!`, "text-green-400 font-bold");
        player.tempAttackMods = { multiplier: 0.5 * activeArtMultiplier };
        await performPlayerAttack(target);
        delete player.tempAttackMods;

        if (target.isAlive()) {
            let detonateDmg = 0;
            if (target.statusEffects.poison) {
                const p = target.statusEffects.poison;
                detonateDmg += (p.damage || Math.max(1, Math.floor(target.maxHp * (target.isBoss ? 0.01 : 0.05)))) * p.duration;
                delete target.statusEffects.poison;
            }
            if (target.statusEffects.toxic) {
                const t = target.statusEffects.toxic;
                detonateDmg += (t.damage || Math.max(1, Math.floor(target.maxHp * (target.isBoss ? 0.02 : 0.10)))) * t.duration;
                delete target.statusEffects.toxic;
            }
            if (target.statusEffects.decaying_poison) {
                const d = target.statusEffects.decaying_poison;
                detonateDmg += Math.max(1, Math.floor(target.maxHp * (target.isBoss ? 0.01 : 0.05) * (d.stacks || 1))) * d.duration;
                delete target.statusEffects.decaying_poison;
            }

            if (detonateDmg > 0) {
                const res = target.takeDamage(detonateDmg, { element: 'nature', isMagic: true }, player);
                addToLog(`The seeds bloom instantly for <span class="font-bold text-red-500">${res.damageDealt}</span> damage!`, "text-pink-400 font-bold");
                if (player.isSkillActive('symbiosis_of_decay')) {
                    let heal = Math.floor(res.damageDealt * 0.5);
                    if (player.statusEffects?.buff_fertilized) {
                        heal = Math.floor(heal * (player.statusEffects.buff_fertilized.healMultiplier || 1.5));
                    }
                    if (heal > 0) { player.hp = Math.min(player.maxHp, player.hp + heal); updateStatsView(); }
                }
            }
        }
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    // =========================================================================
    // 7. LIGHT ARTS
    // =========================================================================
    if (actionType === 'hallowed_ground') {
        trySpawnDivineSeal();
        addToLog("You sanctify the earth beneath your feet!", "text-yellow-300 font-bold");
        const units = player.npcAlly?.isAlive() ? [player, player.npcAlly] : [player];
        units.forEach(u => {
            if (Math.abs(u.x - player.x) + Math.abs(u.y - player.y) <= 5) {
                CLEANSABLE_DEBUFFS.forEach(d => delete u.statusEffects[d]);
                addToLog(`${u.name} is purified of corruption!`, "text-blue-300");
            }
        });
        renderBattleGrid();
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'hallowed_barrage') {
        const hits = Math.floor(cost / 20);
        addToLog(`${player.name} channels Hallowed Barrage! (${hits} Bolts)`, "text-yellow-200 font-bold");
        gameState.suppressTurnEnd = true;
        const origEl = player.weaponElement;

        for (let i = 0; i < hits; i++) {
            if (!target.isAlive?.()) break;
            player.weaponElement = 'light';
            player.tempAttackMods = { skillName: "Hallowed Barrage", multiplier: 0.40, description: `Hallowed Bolt (${i + 1}/${hits})` };
            await performAttack(target, { isInitiation: false, strikeIndex: 2, preventFollowUp: true });
            await new Promise(r => setTimeout(r, 90));
        }

        player.weaponElement = origEl;
        delete player.tempAttackMods;
        gameState.suppressTurnEnd = false;
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'michaellas_verdict') {
        addToLog(`${player.name} calls down Michaella's Verdict!`, "text-yellow-100 font-bold title-glow");
        gameState.suppressTurnEnd = true;
        const tiles = [];
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) tiles.push({ x: target.x + dx, y: target.y + dy });
        tiles.push({ x: target.x, y: target.y - 2 }, { x: target.x, y: target.y + 2 }, { x: target.x - 2, y: target.y }, { x: target.x + 2, y: target.y });

        const origEl = player.weaponElement;
        for (const tile of tiles) {
            if (tile.x < 0 || tile.x >= gameState.gridWidth || tile.y < 0 || tile.y >= gameState.gridHeight) continue;
            const enemy = currentEnemies.find(e => e.x === tile.x && e.y === tile.y && e.isAlive());
            if (enemy) {
                player.weaponElement = 'light';
                player.tempAttackMods = { skillName: "Michaella's Verdict", description: "Michaella's Verdict" };
                await performPlayerAttack(enemy);
                delete player.tempAttackMods;
                for (const key in enemy.statusEffects) {
                    if (key.startsWith('buff_') || PURGEABLE_BUFFS.includes(key)) delete enemy.statusEffects[key];
                }
            }
            [player, player.npcAlly].filter(a => a && a.x === tile.x && a.y === tile.y).forEach(ally => {
                CLEANSABLE_DEBUFFS.forEach(d => delete ally.statusEffects[d]);
            });
        }
        player.weaponElement = origEl;
        gameState.suppressTurnEnd = false;
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'sanctuary_of_zenith') {
        trySpawnDivineSeal();
        addToLog(`${player.name} consecrates the Sanctuary of Zenith!`, "text-yellow-200 font-bold title-glow");
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                const tx = player.x + dx;
                const ty = player.y + dy;
                if (tx < 0 || tx >= gameState.gridWidth || ty < 0 || ty >= gameState.gridHeight) continue;
                const existing = gameState.gridObjects.find(o => o.x === tx && o.y === ty);
                if (existing && (existing.type === 'obstacle' || existing.type === 'terrain')) continue;
                if (existing) gameState.gridObjects.splice(gameState.gridObjects.indexOf(existing), 1);
                gameState.gridObjects.push({ type: 'hazard', subtype: 'sanctuary', x: tx, y: ty, emoji: '✨', name: 'Sanctuary', duration: 4 });
            }
        }
        renderBattleGrid();
        finalizePlayerAction();
        return;
    }

    if (actionType === 'banquet_of_einherjar') {
        trySpawnDivineSeal();
        addToLog(`${player.name} begins preparing the Banquet of the Einherjar! (50% Damage Reduction while preparing)`, "text-yellow-200 font-bold title-glow");
        player.statusEffects.preparing_feast = { duration: 2, name: "Preparing Feast", icon: "🍲", description: "50% Damage Reduction while preparing feast." };
        player.statusEffects.rooted = { duration: 2 };
        finalizePlayerAction();
        return;
    }

    // =========================================================================
    // 8. VOID ARTS
    // =========================================================================
    if (actionType === 'nullity_sphere') {
        if (!player.equippedCatalyst || player.equippedCatalyst.name === 'None') { addToLog("Nullity Sphere requires a Catalyst!", "text-red-400"); isProcessingAction = false; return; }
        const hpCost = Math.floor(player.maxHp * 0.20);
        if (player.hp <= hpCost) { addToLog("You don't have enough life force to sacrifice!", "text-red-400"); isProcessingAction = false; return; }

        player.hp -= hpCost;
        updateStatsView();
        addToLog(`${player.name} sacrifices <span class="text-red-400">${hpCost} HP</span> to unleash the Nullity Sphere!`, "text-purple-400 font-bold");

        const gearAmp = (player.equippedCatalyst.effect?.spell_amp || 0) + (player.equippedArmor?.effect?.spell_amp || 0);
        const roll = rollDice(2 + Math.floor(gearAmp * 0.5), 8, "Nullity Sphere");
        const statBonus = player.magicalDamageBonus;
        let totalDamage = Math.floor(roll.total * (1 + statBonus / 20)) + Math.floor(statBonus / 5) + hpCost;
        if (player.skillToggles?.['mana_overload']) totalDamage = Math.floor(totalDamage * 1.5);

        if (typeof animateMagicAttack === 'function') {
            await animateMagicAttack(player, target, { element: 'void' });
        }
        const res = target.takeDamage(totalDamage, { element: 'void', isMagic: true, ignore_defense: 0.20 }, player);
        addToLog(`Nullity Sphere deals <span class="font-bold text-purple-300">${res.damageDealt}</span> Void damage!`);
        if (player.skillToggles?.['oblivions_hunger'] && target.isAlive()) {
            applyStatusEffect(target, 'essence_devoured', { duration: 4 }, player.name);
        }
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'space_rift') {
        if (isCellBlocked(target.x, target.y, false, false)) {
            addToLog("Cannot open a Rift inside an obstacle!", "text-red-400");
            refundCost();
            return;
        }
        if (!player.tempRiftEntrance) {
            player.tempRiftEntrance = { x: target.x, y: target.y };
            if (cost > 0) {
                player.mp += cost;
                updateStatsView();
            }
            addToLog("Entrance set. Select Exit (Range 4).", "text-purple-300 font-bold");
            isProcessingAction = false;
            gameState.action = 'skill_target';
            gameState.currentActiveSkill = 'space_rift';
            renderBattleGrid(true, 'skill');
            createFloatingText(target.x, target.y, "⚓ Start", "text-purple-400");
            return;
        }
        const dist = Math.hypot(target.x - player.tempRiftEntrance.x, target.y - player.tempRiftEntrance.y);
        if (dist > 4) {
            addToLog("Exit is too far from Entrance! (Max 4)", "text-red-400");
            refundCost();
            return;
        }
        const riftId = Date.now();
        gameState.gridObjects.push(
            { type: 'portal', subtype: 'void_rift', name: "Abyssal Breach (In)", emoji: '🌀', x: player.tempRiftEntrance.x, y: player.tempRiftEntrance.y, duration: 5, pairId: riftId, destination: { x: target.x, y: target.y } },
            { type: 'portal', subtype: 'void_rift', name: "Abyssal Breach (Out)", emoji: '🌀', x: target.x, y: target.y, duration: 5, pairId: riftId, destination: { x: player.tempRiftEntrance.x, y: player.tempRiftEntrance.y } }
        );
        delete player.tempRiftEntrance;
        addToLog(`${player.name} tears the fabric of reality!`, "text-purple-500 font-bold");
        renderBattleGrid();
        finalizePlayerAction();
        return;
    }

    if (actionType === 'event_horizon') {
        addToLog(`${player.name} becomes the center of the void!`, "text-purple-500 font-bold");
        const targets = currentEnemies.filter(e => e.isAlive() && Math.max(Math.abs(e.x - player.x), Math.abs(e.y - player.y)) <= 2);
        const devouredCount = Math.min(5, currentEnemies.filter(e => e.isAlive() && e.statusEffects.essence_devoured).length);
        const dmgMult = 1.5 + (devouredCount * 0.30);

        const origEl = player.weaponElement;
        player.weaponElement = 'void';
        player.tempAttackMods = { multiplier: dmgMult };
        for (const t of targets) {
            createFloatingText(t.x, t.y, "VOID", "text-purple-400");
            await performPlayerAttack(t);
            await new Promise(r => setTimeout(r, 100));
        }
        player.weaponElement = origEl;
        delete player.tempAttackMods;

        if (currentEnemies.some(e => e.isAlive())) {
            player.statusEffects.void_feedback = {
                name: "Void Feedback", type: 'debuff', duration: 3, icon: '∅',
                description: "Elemental affinities are consumed by the void.",
                originalWeaponEl: player.weaponElement,
                originalArmorEl: player.equippedArmor?.element || null,
                originalShieldEl: player.equippedShield?.element || null
            };
            player.weaponElement = 'none';
            if (player.equippedArmor) player.equippedArmor.element = null;
            if (player.equippedShield) player.equippedShield.element = null;
            addToLog("Your elemental attunement has been devoured!", "text-red-400 italic");
        }
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    // =========================================================================
    // 9. SCYTHE, RAPIER, CURVED SWORD, BOW & DAGGER ARTS (DEXTERITY)
    // =========================================================================
    if (actionType === 'deathly_flourish') {
        player.tempAttackMods = { multiplier: 1.5 * activeArtMultiplier };
        addToLog(`${player.name} sweeps the scythe!`, "text-purple-400 font-bold");
        await performPlayerAttack(target);
        delete player.tempAttackMods;
        player.statusEffects.buff_swiftness = { duration: 1 };
        addToLog("Swiftness! (Free Move Action)", "text-cyan-300");
        finalizePlayerAction();
        return;
    }

    if (actionType === 'self_flagellation') {
        const hpCost = Math.floor(player.maxHp * 0.20);
        if (player.hp <= hpCost) {
            addToLog("Not enough HP! The ritual would kill you.", "text-red-500");
            refundCost();
            return;
        }
        player.hp -= hpCost;
        createFloatingText(player.x, player.y, `-${hpCost}`, "text-red-600");

        if (player.isSkillActive('seppuku') && player.skillToggles?.['force_switch_blade']) {
            applyStatusEffect(player, 'buff_sepulchral', { name: "Sepulchral Rite", duration: 3, icon: "☠️", description: "Crit +25%, Crit Mult +1.0x, +50% Grease Effect", type: 'buff', greaseMult: 1.5 }, player.name);
            addToLog("Sepulchral Rite! Death is invited in...", "text-purple-400 font-bold");
        } else {
            applyStatusEffect(player, 'buff_crimson_penance', { name: "Crimson Penance", duration: 3, icon: "🩸", description: "Damage +25%, Lifesteal +15%", type: 'buff', lifesteal: 0.15, multiplier: 1.25 }, player.name);
            addToLog("Crimson Penance! The blood boils.", "text-red-400");
        }
        updateStatsView();
        finalizePlayerAction();
        return;
    }

    if (actionType === 'deadly_dance') {
        const hasCyclone = player.isSkillActive('cyclone_trigger') && player.skillToggles?.['force_switch_blade'];
        const hasBlood = player.isSkillActive('blood_dance') && (player.statusEffects.buff_crimson_penance || player.statusEffects.buff_sepulchral);
        let targets = [];

        if (hasBlood) {
            const offsets = [{ x: 0, y: -2 }, { x: 0, y: 2 }, { x: -2, y: 0 }, { x: 2, y: 0 }];
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) offsets.push({ x: dx, y: dy });
            offsets.forEach(o => {
                const e = currentEnemies.find(en => en.isAlive() && en.x === target.x + o.x && en.y === target.y + o.y);
                if (e && !targets.includes(e)) targets.push(e);
            });
        } else if (hasCyclone) {
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const e = currentEnemies.find(en => en.isAlive() && en.x === target.x + dx && en.y === target.y + dy);
                    if (e) targets.push(e);
                }
            }
        } else {
            targets = currentEnemies.filter(e => e.isAlive() && Math.max(Math.abs(e.x - player.x), Math.abs(e.y - player.y)) === 1);
        }

        let killCount = 0;
        let hitCount = 0;
        gameState.suppressTurnEnd = true;
        for (const t of targets) {
            player.tempAttackMods = { multiplier: (hasBlood ? 0.75 : 1.50) * activeArtMultiplier };
            await performPlayerAttack(t);
            delete player.tempAttackMods;
            hitCount++;
            if (!t.isAlive()) {
                killCount++;
                if (player.isSkillActive('harvest_festival') && !preTrainingState) {
                    player.gainXp(Math.floor((t.xpReward || 0) * 0.20));
                }
            }
            await new Promise(r => setTimeout(r, 100));
        }
        gameState.suppressTurnEnd = false;

        if (hasBlood && hitCount > 0) {
            const heal = Math.floor(player.maxHp * 0.025) * hitCount;
            if (heal > 0) { player.hp = Math.min(player.maxHp, player.hp + heal); updateStatsView(); }
        }
        if (killCount > 0) {
            const heal = Math.floor(player.maxHp * 0.05 * killCount);
            player.hp = Math.min(player.maxHp, player.hp + heal);
            const newBonus = 0.05 * killCount;
            if (!player.statusEffects.buff_deadly_dance || newBonus > player.statusEffects.buff_deadly_dance.damageMult) {
                player.statusEffects.buff_deadly_dance = { name: "Deadly Dance", type: 'buff', duration: 3, damageMult: newBonus, icon: '💃' };
            }
            updateStatsView();
        }
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'culling_hook') {
        addToLog(`${player.name} hooks ${target.name} and drags them closer!`, "text-red-400 font-bold");
        player.tempAttackMods = { multiplier: 2.0 * activeArtMultiplier, pierce: 0.50 };
        await performPlayerAttack(target);
        delete player.tempAttackMods;
        if (target.isAlive() && !target.speciesData?.status_immunities?.includes('pulled')) {
            for (let i = 0; i < 2; i++) {
                const nx = target.x + Math.sign(player.x - target.x);
                const ny = target.y + Math.sign(player.y - target.y);
                if ((nx === player.x && ny === player.y) || isCellBlocked(nx, ny, false, false)) break;
                target.x = nx;
                target.y = ny;
                renderBattleGrid();
                await new Promise(r => setTimeout(r, 140));
            }
        }
        finalizePlayerAction();
        return;
    }

    if (actionType === 'rapid_strike') {
        const hasBloodTax = player.isSkillActive('blood_tax');
        const hasSpeed = player.isSkillActive('heightened_speed') && player.skillToggles?.['quicksilver_reaction'];
        const lightHits = hasSpeed ? 6 : 4;
        const heavyHits = hasSpeed ? 2 : 1;
        const lightMult = hasSpeed ? (hasBloodTax ? 0.35 : 0.30) : (hasBloodTax ? 0.50 : 0.40);
        const heavyMult = hasSpeed ? (hasBloodTax ? 0.50 : 0.40) : (hasBloodTax ? 0.75 : 0.60);

        const targets = [target];
        if (player.skillToggles?.['zone_of_death']) {
            targets.push(...currentEnemies.filter(e => e !== target && e.isAlive())
                .sort((a, b) => (Math.abs(a.x - player.x) + Math.abs(a.y - player.y)) - (Math.abs(b.x - player.x) + Math.abs(b.y - player.y)))
                .slice(0, 2));
        }

        const healBloodTax = () => {
            if (!hasBloodTax || player.hp >= player.maxHp) return;
            const heal = Math.max(1, Math.floor(player.maxHp * 0.01));
            player.hp = Math.min(player.maxHp, player.hp + heal);
            updateStatsView();
            createFloatingText(player.x, player.y, `+${heal}`, "text-green-400");
        };

        addToLog(`${player.name} unleashes a flurry of thrusts!`, "text-cyan-300 font-bold");
        gameState.suppressTurnEnd = true;
        for (let i = 0; i < lightHits; i++) {
            const t = targets[i % targets.length];
            if (!t.isAlive()) continue;
            player.tempAttackMods = { multiplier: lightMult * activeArtMultiplier };
            await performPlayerAttack(t);
            healBloodTax();
            delete player.tempAttackMods;
            await new Promise(r => setTimeout(r, 90));
        }
        for (let i = 0; i < heavyHits; i++) {
            const t = targets[i % targets.length];
            if (!t.isAlive()) continue;
            player.tempAttackMods = { multiplier: heavyMult * activeArtMultiplier };
            await performPlayerAttack(t);
            healBloodTax();
            delete player.tempAttackMods;
            await new Promise(r => setTimeout(r, 150));
        }
        gameState.suppressTurnEnd = false;
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'needle_shot') {
        addToLog(`${player.name} lunges with precise lethality!`, "text-red-500 font-bold");
        player.tempAttackMods = { description: "Heart-Piercer", multiplier: 2.0 * activeArtMultiplier, critChanceFlat: 0.10, critMultFlat: 0.5, pierce: 0.10 };
        await performPlayerAttack(target);
        delete player.tempAttackMods;
        finalizePlayerAction();
        return;
    }

    if (actionType === 'flash_of_flurry') {
        const hasVoid = player.isSkillActive('void_flurry');
        const hasEclipse = player.isSkillActive('waltz_of_void_and_light');
        const hitCount = hasEclipse ? 6 : 4;
        const dmgMult = hasEclipse ? 0.40 : 0.30;
        const ignoreDef = hasVoid ? 0.50 : 0;
        const skillName = hasEclipse ? "Eclipse Dance" : (hasVoid ? "Abyssal Bloom" : "Cardinal Bloom");

        const offsets = [{ x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }];
        if (hasVoid) offsets.push({ x: 1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: -1, y: -1 });
        const targets = offsets.map(o => currentEnemies.find(e => e.x === player.x + o.x && e.y === player.y + o.y && e.isAlive())).filter(Boolean);

        addToLog(`${player.name} performs ${skillName}!`, "text-cyan-300 font-bold title-glow");
        gameState.suppressTurnEnd = true;
        for (let i = 0; i < hitCount; i++) {
            if (targets.every(t => !t.isAlive())) break;
            for (const t of targets) {
                if (!t.isAlive()) continue;
                player.tempAttackMods = { multiplier: dmgMult * activeArtMultiplier, ignore_defense: ignoreDef, description: `${skillName} (${i + 1})` };
                await performPlayerAttack(t);
                delete player.tempAttackMods;
            }
            await new Promise(r => setTimeout(r, 120));
        }
        gameState.suppressTurnEnd = false;
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'eternal_dance') {
        if (player.skillToggles?.['flowing_curvature']) {
            const hits = Math.floor(cost / 20);
            addToLog(`Unending Flow! Consumed ${cost} MP for ${hits} strikes!`, "text-red-500 font-bold");
            gameState.suppressTurnEnd = true;
            for (let i = 0; i < hits; i++) {
                if (!target.isAlive()) break;
                player.tempAttackMods = { multiplier: 0.40 * activeArtMultiplier };
                await performPlayerAttack(target);
                delete player.tempAttackMods;
                await new Promise(r => setTimeout(r, 90));
            }
            gameState.suppressTurnEnd = false;
            checkBattleStatus(true);
        } else {
            player.statusEffects.buff_unending_flow = { duration: 4, name: "Unending Flow", type: 'buff', icon: '🌊' };
            addToLog("Unending Flow! Dance potency increased.", "text-cyan-300");
        }
        finalizePlayerAction();
        return;
    }

    if (actionType === 'flash_point') {
        const dx = Math.sign(target.x - player.x);
        const dy = Math.sign(target.y - player.y);
        const maxDist = (player.equippedWeapon.range || 1) + 2;
        const enemiesHit = [];
        let landingX = player.x;
        let landingY = player.y;

        for (let i = 1; i <= maxDist; i++) {
            const nx = player.x + dx * i;
            const ny = player.y + dy * i;
            if (nx < 0 || nx >= gameState.gridWidth || ny < 0 || ny >= gameState.gridHeight) break;
            const enemy = currentEnemies.find(e => e.x === nx && e.y === ny && e.isAlive());
            if (enemy) enemiesHit.push(enemy);
            else if (gameState.gridObjects.some(o => o.x === nx && o.y === ny && o.type === 'obstacle')) break;
            else if (!isCellBlocked(nx, ny, false, _isPlayerFlying())) { landingX = nx; landingY = ny; }
        }

        player.x = landingX;
        player.y = landingY;
        renderBattleGrid();
        addToLog("Void-Step Strike!", "text-purple-400 font-bold");

        for (const e of enemiesHit) {
            const rawDmg = rollDice(player.equippedWeapon.damage[0], player.equippedWeapon.damage[1], "Flash Point").total;
            const finalDmg = Math.floor((rawDmg + player.physicalDamageBonus) * activeArtMultiplier);
            e.takeDamage(finalDmg, { ignore_defense: true, element: player.weaponElement }, player);
            addToLog(`${e.name} is caught in the dash for ${finalDmg} damage!`);
        }
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'covet') {
        addToLog(`${player.name} mugs ${target.name}!`, "text-yellow-300");
        player.tempAttackMods = { multiplier: 0.75 * activeArtMultiplier };
        await performPlayerAttack(target);
        delete player.tempAttackMods;
        if (target.isAlive() && !preTrainingState) {
            let stolenGold = Math.floor((target.goldReward || 0) * 0.10);
            if (player.skillToggles?.['daggershot_rune'] && player.isSkillActive('trickshot_rune')) stolenGold = Math.floor(stolenGold * 1.15);
            if (stolenGold > 0) { player.gold += stolenGold; addToLog(`Stole ${stolenGold} G!`, "text-yellow-300"); }
            if (Math.random() < 0.5) {
                const drop = Object.keys(target.lootTable || {})[0];
                if (drop) { player.addToInventory(drop, 1, true); addToLog("You snatched an item!", "text-green-300"); }
            }
        }
        finalizePlayerAction();
        return;
    }

    if (actionType === 'thiefs_gambit') {
        player.x = target.x;
        player.y = target.y;
        renderBattleGrid();
        addToLog("Flicker Strike! You shift through the shadows!", "text-purple-300");
        const adjEnemies = currentEnemies.filter(e => e.isAlive() && (Math.abs(e.x - player.x) + Math.abs(e.y - player.y)) === 1);
        if (adjEnemies.length > 0) {
            const victim = adjEnemies[Math.floor(Math.random() * adjEnemies.length)];
            player.tempAttackMods = { multiplier: 1.5, critChanceFlat: 0.10 };
            await performPlayerAttack(victim);
            delete player.tempAttackMods;
        }
        finalizePlayerAction();
        return;
    }

    if (actionType === 'mighty_shot') {
        player.tempAttackMods = { multiplier: 2.0, pierce: 0.25 };
        addToLog(`${player.name} fires Sky-Piercer!`, "text-yellow-300 font-bold");
        await performPlayerAttack(target);
        delete player.tempAttackMods;
        finalizePlayerAction();
        return;
    }

    if (actionType === 'spreadshot') {
        const isEclipse = Boolean(player.skillToggles?.['barrage'] && player.isSkillActive('longbowmans_volley'));
        if (isEclipse) {
            addToLog(`${player.name} initiates Eclipse of Steel!`, "text-yellow-300 font-bold title-glow");
            player.mp += cost; // Refund base 20 MP; charge 10 MP per wave instead
            gameState.suppressTurnEnd = true;

            for (let wave = 1; wave <= 3; wave++) {
                if (gameState.battleEnded || player.mp < 10) break;
                player.mp -= 10;
                updateStatsView();
                const waveTargets = currentEnemies.filter(e => e.isAlive() && Math.abs(e.x - target.x) <= 1 && Math.abs(e.y - target.y) <= 1);
                for (const t of waveTargets) {
                    player.tempAttackMods = { multiplier: 0.50, description: `Eclipse Volley (Wave ${wave})` };
                    await performAttack(t, { isInitiation: false, preventFollowUp: true });
                    delete player.tempAttackMods;
                }
                await new Promise(r => setTimeout(r, 250));
            }
            gameState.suppressTurnEnd = false;
            checkBattleStatus(true);
            finalizePlayerAction();
            return;
        }

        const primary = target.speciesData ? target : currentEnemies.find(e => e.x === target.x && e.y === target.y && e.isAlive());
        if (!primary) { addToLog("Select a valid target.", "text-red-400"); refundCost(); return; }

        const range = _getPlayerWeaponRange();
        const extras = shuffleArray(currentEnemies.filter(e => e !== primary && e.isAlive() && (Math.abs(e.x - player.x) + Math.abs(e.y - player.y)) <= range));
        const targets = [primary, ...extras.slice(0, 2)];

        if (player.isSkillActive('horde_breaker') && targets.some(t => t.isMarked || t.statusEffects?.bow_mark)) {
            addToLog("Cascading Dread spreads Stalker's Gaze!", "text-yellow-300 font-bold");
            targets.forEach(t => {
                if (!t.statusEffects.bow_mark) {
                    applyStatusEffect(t, 'bow_mark', { name: "Stalker's Gaze", type: 'debuff', duration: 5, damageMod: 1.20, critMod: 0.50, icon: '🎯' }, player.name);
                }
            });
        }

        const hasKnockback = player.isSkillActive('shotgun_blast');
        addToLog(`${player.name} fires Tri-Vector Shot!`, "text-yellow-300 font-bold");
        gameState.suppressTurnEnd = true;
        for (const t of targets) {
            if (!t.isAlive()) continue;
            player.tempAttackMods = { multiplier: 0.80, description: "Tri-Vector Shot" };
            await performAttack(t, { isInitiation: false, preventFollowUp: true });
            delete player.tempAttackMods;
            if (hasKnockback && t.isAlive() && player.rollForEffect(0.20, "Gale-Force Impact")) {
                await applyKnockback(t, player, 1);
            }
            await new Promise(r => setTimeout(r, 150));
        }
        gameState.suppressTurnEnd = false;
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'hunters_mark_skill') {
        applyStatusEffect(target, 'bow_mark', {
            name: "Stalker's Gaze", type: 'debuff', duration: 5, damageMod: 1.20, critMod: 0.50, icon: '🎯',
            description: "Takes +20% Bow Dmg, +0.5x Crit Dmg"
        }, player.name);
        addToLog(`${target.name} is painted by the Stalker's Gaze!`, "text-red-400 font-bold");
        finalizePlayerAction();
        return;
    }

    // =========================================================================
    // 10. HAMMER, AXE, LONGSWORD, LANCE & FIST ARTS (STRENGTH)
    // =========================================================================
    if (actionType === 'impact_tremor') {
        let dmgMult = 1.5;
        if (player.isSkillActive('high_quality_hammer') && player.isSkillActive('dwarven_battle_arts')) dmgMult += 0.5;
        const extraSplash = Boolean(player.isSkillActive('divine_mining_arts') && player.skillToggles?.['titan_swing']);
        if (extraSplash) dmgMult = 2.0;

        addToLog(`${player.name} slams the ground!`, "text-orange-500 font-bold");
        const primary = target.speciesData ? target : currentEnemies.find(e => e.x === target.x && e.y === target.y && e.isAlive());
        let baseSplashDmg = 0;

        if (primary) {
            player.tempAttackMods = { multiplier: dmgMult * activeArtMultiplier };
            const res = await performPlayerAttack(primary);
            delete player.tempAttackMods;
            baseSplashDmg = res?.damageDealt || Math.floor((rollDice(...player.equippedWeapon.damage, 'Tremor').total + player.physicalDamageBonus) * dmgMult);
        } else {
            baseSplashDmg = Math.floor((rollDice(...player.equippedWeapon.damage, 'Ground Impact').total + player.physicalDamageBonus) * dmgMult);
        }

        if (baseSplashDmg > 0) {
            const neighbors = currentEnemies.filter(e => e !== primary && e.isAlive() && Math.abs(e.x - target.x) <= 1 && Math.abs(e.y - target.y) <= 1);
            if (extraSplash) {
                neighbors.push(...currentEnemies.filter(e => e !== primary && e.isAlive() && (
                    (e.x === target.x && Math.abs(e.y - target.y) === 2) ||
                    (e.y === target.y && Math.abs(e.x - target.x) === 2)
                )));
            }
            neighbors.forEach(n => n.takeDamage(Math.floor(baseSplashDmg * 0.75), { element: 'earth' }, player));
        }
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'heavy_meteoric_charge') {
        const chargeDist = 2 + (player.isSkillActive('titans_range') ? 1 : 0);
        const dx = Math.sign(target.x - player.x);
        const dy = Math.sign(target.y - player.y);

        gameState.isPlayerTurn = false;
        addToLog(`${player.name} charges forward like a meteor!`, "text-red-500 font-bold");
        for (let i = 0; i < chargeDist; i++) {
            const nx = player.x + dx;
            const ny = player.y + dy;
            if ((nx === target.x && ny === target.y) || isCellBlocked(nx, ny, false, _isPlayerFlying())) break;
            player.x = nx;
            player.y = ny;
            renderBattleGrid();
            await new Promise(r => setTimeout(r, 140));
        }

        const victim = target.speciesData ? target : currentEnemies.find(e => e.x === target.x && e.y === target.y && e.isAlive());
        if (!victim) {
            addToLog("The charge hits nothing!", "text-gray-400");
            finalizePlayerAction();
            return;
        }

        let dmgMult = 1.5;
        if (player.isSkillActive('high_quality_hammer') && player.isSkillActive('dwarven_battle_arts')) dmgMult += 0.5;
        const extraSplash = Boolean(player.isSkillActive('divine_mining_arts') && player.skillToggles?.['titan_swing']);

        player.tempAttackMods = { multiplier: dmgMult * activeArtMultiplier };
        const res = await performPlayerAttack(victim);
        delete player.tempAttackMods;

        if (victim.isAlive() && Math.random() < 0.50) applyStatusEffect(victim, 'paralyzed', { duration: 2 }, player.name);

        const dealt = res?.damageDealt || Math.floor((rollDice(...player.equippedWeapon.damage, 'Meteor').total + player.physicalDamageBonus) * dmgMult);
        if (dealt > 0) {
            currentEnemies
                .filter(e => e !== victim && e.isAlive() && Math.abs(e.x - victim.x) <= 1 && Math.abs(e.y - victim.y) <= 1)
                .forEach(n => n.takeDamage(dealt, { element: 'earth' }, player));
            if (extraSplash) {
                currentEnemies
                    .filter(e => e !== victim && e.isAlive() && ((e.x === victim.x && Math.abs(e.y - victim.y) === 2) || (e.y === victim.y && Math.abs(e.x - victim.x) === 2)))
                    .forEach(ex => ex.takeDamage(Math.floor(dealt * 0.75), { element: 'earth' }, player));
            }
        }
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'tomahawk_hurl') {
        let dmgMult = 1.5;
        let critBonus = 0.10;
        let critMultFlat = 0;

        if (player.isSkillActive('head_hunters_discipline')) dmgMult += 0.5;
        if (player.isSkillActive('predators_wisdom') && player.skillToggles?.['crimson_feast']) {
            critBonus += 0.15;
            critMultFlat = 0.5;
        }

        addToLog(`${player.name} hurls the axe!`, "text-red-400 font-bold");
        player.tempAttackMods = {
            description: "Tomahawk Hurl",
            multiplier: dmgMult * activeArtMultiplier,
            critChanceFlat: critBonus,
            critMultFlat
        };
        await performPlayerAttack(target);
        delete player.tempAttackMods;
        finalizePlayerAction();
        return;
    }

    if (actionType === 'earth_splitter') {
        const dx = Math.sign(target.x - player.x);
        const dy = Math.sign(target.y - player.y);
        const tiles = [{ x: target.x, y: target.y }];
        if (Math.abs(dx) > Math.abs(dy)) {
            tiles.push({ x: target.x + dx, y: target.y - 1 }, { x: target.x + dx, y: target.y }, { x: target.x + dx, y: target.y + 1 });
            for (let o = -2; o <= 2; o++) tiles.push({ x: target.x + dx * 2, y: target.y + o });
        } else {
            tiles.push({ x: target.x - 1, y: target.y + dy }, { x: target.x, y: target.y + dy }, { x: target.x + 1, y: target.y + dy });
            for (let o = -2; o <= 2; o++) tiles.push({ x: target.x + o, y: target.y + dy * 2 });
        }

        const stacksToApply = (player.skillToggles?.['crimson_feast'] && player.isSkillActive('predators_wisdom')) ? 3 : 2;
        addToLog(`${player.name} splits the earth asunder!`, "text-orange-500 font-bold");

        const targets = tiles.map(t => currentEnemies.find(e => e.isAlive() && e.x === t.x && e.y === t.y)).filter(Boolean);
        for (const t of targets) {
            const raw = rollDice(...player.equippedWeapon.damage, "Earth-Splitter").total;
            const totalDmg = Math.floor((raw + player.physicalDamageBonus) * 2.0 * activeArtMultiplier);
            t.takeDamage(totalDmg, { element: 'earth' }, player);

            if (player.skillToggles?.['crimson_feast']) {
                const heal = Math.floor(player.maxHp * 0.05);
                player.hp = Math.min(player.maxHp, player.hp + heal);
            }
            if (player.isSkillActive('woodcutter')) {
                player.combatTags = player.combatTags || {};
                player.combatTags.hewingLastTarget = t.id;
                player.combatTags.hewingStacks = Math.min(5, (player.combatTags.hewingStacks || 0) + stacksToApply);
            }
        }
        updateStatsView();
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'gore_crazed_howl') {
        const hasInstinct = player.isSkillActive('scavengers_eye');
        applyStatusEffect(player, 'buff_gore_howl', {
            duration: 3, name: "Gore-Crazed", icon: "🐺",
            description: "+50% Dmg, -50% Def" + (hasInstinct ? ", 3-Hit Chain" : ""),
            atkMult: 1.5, defMult: 0.5, enableMultiHit: hasInstinct
        }, player.name);
        addToLog(`${player.name} lets out a blood-curdling howl!`, "text-red-600 font-bold");
        updateStatsView();
        finalizePlayerAction();
        return;
    }

    if (actionType === 'armor_cleave') {
        const dmgMult = player.isSkillActive('cleave_aura') ? 2.0 : 1.5;
        player.tempAttackMods = { multiplier: dmgMult * activeArtMultiplier };
        addToLog(`${player.name} performs a Sundering Hew!`, "text-red-500 font-bold");
        await performPlayerAttack(target);
        delete player.tempAttackMods;

        if (target.isAlive()) {
            applyStatusEffect(target, 'sundered', { duration: 4, multiplier: 0.5 }, player.name);
        }
        if (player.isSkillActive('cleave_aura')) {
            const dx = Math.sign(target.x - player.x);
            const dy = Math.sign(target.y - player.y);
            for (let i = 1; i <= 3; i++) {
                const enemy = currentEnemies.find(e => e.x === player.x + dx * i && e.y === player.y + dy * i && e.isAlive() && e !== target);
                if (enemy) {
                    player.tempAttackMods = { multiplier: 0.5 * activeArtMultiplier };
                    await performPlayerAttack(enemy);
                    delete player.tempAttackMods;
                }
            }
        }
        finalizePlayerAction();
        return;
    }

    if (actionType === 'mordhau') {
        if (!player.skillToggles?.['fools_guard']) { addToLog("Requires Gallows' Invitation stance!", "text-red-400"); refundCost(); return; }
        player.tempAttackMods = { multiplier: 0.75 * activeArtMultiplier };
        addToLog(`${player.name} delivers a Murder-Stroke!`, "text-red-500 font-bold");
        await performPlayerAttack(target);
        delete player.tempAttackMods;
        if (target.isAlive()) applyStatusEffect(target, 'paralyzed', { duration: 2 }, player.name);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'jokers_jest') {
        addToLog(`${player.name} performs a Scornful Slash!`, "text-purple-400");
        player.tempAttackMods = { multiplier: 1.25 * activeArtMultiplier };
        await performPlayerAttack(target);
        delete player.tempAttackMods;
        if (target.isAlive()) {
            applyStatusEffect(target, 'scorned', { duration: 4, atkMult: 0.8, defMult: 0.8 }, player.name);
            if (player.rollForEffect(0.25, "Scornful Slash Blind")) {
                applyStatusEffect(target, 'inaccurate', { duration: 3, accuracy: -0.20 }, player.name);
                addToLog(`${target.name}'s vision is clouded! (Inaccurate)`, "text-purple-300 text-xs");
            }
        }
        finalizePlayerAction();
        return;
    }

    if (actionType === 'heavy_guillotine') {
        const defLowered = Boolean(target.statusEffects.sundered || target.statusEffects.scorned || target.statusEffects.shredded);
        player.tempAttackMods = defLowered
            ? { multiplier: 2.0 * activeArtMultiplier, critChanceFlat: 10.0, critMultFlat: 1.5 }
            : { multiplier: 2.0 * activeArtMultiplier };
        addToLog(defLowered ? "Defense compromised! FINAL VERDICT!" : `${player.name} executes a heavy strike.`, "text-red-500 font-bold");
        await performPlayerAttack(target);
        delete player.tempAttackMods;
        finalizePlayerAction();
        return;
    }

    if (actionType === 'tempest_lance') {
        addToLog(`${player.name} hurls the Tempest Lance!`, "text-cyan-300 font-bold");
        if (player.encounterFlags?.nextTempestIsCharge) {
            const destX = target.x - Math.sign(target.x - player.x);
            const destY = target.y - Math.sign(target.y - player.y);
            if (!isCellBlocked(destX, destY, false, _isPlayerFlying())) {
                player.x = destX;
                player.y = destY;
                renderBattleGrid();
            }
            delete player.encounterFlags.nextTempestIsCharge;
        }

        gameState.currentActiveSkill = 'tempest_lance';
        player.tempAttackMods = { multiplier: 2.0 * activeArtMultiplier };
        await performPlayerAttack(target);
        delete player.tempAttackMods;
        gameState.currentActiveSkill = null;

        if (player.isSkillActive('thunderous_tempest')) {
            const arcs = currentEnemies.filter(e => e !== target && e.isAlive() && Math.abs(e.x - target.x) <= 1 && Math.abs(e.y - target.y) <= 1).slice(0, 2);
            for (const arcTarget of arcs) {
                player.tempAttackMods = { multiplier: 0.50 * activeArtMultiplier };
                await performPlayerAttack(arcTarget);
                delete player.tempAttackMods;
            }
        }
        if (player.encounterFlags?.forceMomentum) delete player.encounterFlags.forceMomentum;
        finalizePlayerAction();
        return;
    }

    if (actionType === 'last_stand') {
        addToLog(`${player.name} screams into the void! (ATK/DEF +25%, Cannot Flee)`, "text-red-500 font-bold");
        applyStatusEffect(player, 'buff_final_horizon', { name: "The Final Horizon", duration: 999, description: "Atk/Def +25%, Cannot Flee", icon: "⚔️" }, player.name);
        player.encounterFlags = player.encounterFlags || {};
        player.encounterFlags.cannotFlee = true;
        player.encounterFlags.nextTempestIsCharge = true;
        player.encounterFlags.forceMomentum = true;
        updateStatsView();
        finalizePlayerAction();
        return;
    }

    if (actionType === 'savage_beast_claw') {
        gameState.suppressTurnEnd = true;
        addToLog(`${player.name} unleashes Bone-Breaker Flurry!`, "text-red-500 font-bold");
        handleAeroVajraPierce(target, getRefDmg());
        for (let i = 0; i < 5; i++) {
            if (!target.isAlive()) break;
            player.tempAttackMods = { multiplier: 0.35 * activeArtMultiplier };
            await performPlayerAttack(target, { preventFollowUp: true });
            delete player.tempAttackMods;
            await new Promise(r => setTimeout(r, 120));
        }
        handleShatterpoint(target);
        gameState.suppressTurnEnd = false;
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'glacial_palm') {
        if (player.isSkillActive('tectonic_shift') && player.skillToggles?.['iron_mountain']) {
            addToLog("Tectonic Shift! 3 strikes!", "text-orange-400 font-bold");
            handleAeroVajraPierce(target, getRefDmg());
            for (let i = 1; i <= 3; i++) {
                if (!target.isAlive()) break;
                player.tempAttackMods = { multiplier: 1.0 * activeArtMultiplier };
                await performPlayerAttack(target, { preventFollowUp: true });
                delete player.tempAttackMods;
                if (i === 3) await applyKnockback(target, player, 1);
                else await new Promise(r => setTimeout(r, 160));
            }
            handleShatterpoint(target);
            finalizePlayerAction();
            return;
        }
        applyStatusEffect(player, 'charging_resonant_palm', {
            name: "Concentrating Ki", type: 'buff', duration: 99, icon: "🧘",
            description: "Unleashes Resonant Palm next turn", target
        }, player.name);
        addToLog(`${player.name} begins to concentrate ki...`, "text-cyan-300 animate-pulse");
        finalizePlayerAction();
        return;
    }

    if (actionType === 'avalanche_drop') {
        player.tempAttackMods = { multiplier: 1.5 * activeArtMultiplier, scaleWithDefense: true };
        addToLog(`${player.name} crashes down with Meteor Drop!`, "text-red-500");
        handleAeroVajraPierce(target, getRefDmg() * 1.5);
        await performPlayerAttack(target, { preventFollowUp: true });
        delete player.tempAttackMods;
        if (target.isAlive() && Math.random() < 0.25) applyStatusEffect(target, 'paralyzed', { duration: 2 }, player.name);
        handleShatterpoint(target);
        finalizePlayerAction();
        return;
    }

    // =========================================================================
    // 11. SHIELD & GENERAL ARTS
    // =========================================================================
    if (actionType === 'shield_bash') {
        const shield = player.equippedShield;
        if (!shield || shield.name === 'None') { addToLog("You need a shield!", "text-red-400"); refundCost(); return; }
        const totalDmg = Math.max(1, Math.floor(((shield.defense || 0) + player.physicalDamageBonus) * activeArtMultiplier));
        addToLog(`${player.name} slams their shield into ${target.name}!`, "text-yellow-300 font-bold");
        if (typeof animateMeleeAttack === 'function') {
            await animateMeleeAttack(player, target, { style: 'bludgeon', element: player.shieldElement || 'physical' });
        }
        target.takeDamage(totalDmg, { element: 'physical' }, player);
        if (target.isAlive()) await applyKnockback(target, player, 1);
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'buckler_toss') {
        const shield = player.equippedShield;
        if (!shield || shield.name === 'None') { addToLog("You need a shield!", "text-red-400"); refundCost(); return; }

        const targets = [target];
        const visited = new Set([target]);
        if (player.isSkillActive('chain_deflection')) {
            let curr = target;
            for (let b = 0; b < 3; b++) {
                const next = currentEnemies.find(e => e.isAlive() && !visited.has(e) && Math.max(Math.abs(e.x - curr.x), Math.abs(e.y - curr.y)) <= 1);
                if (!next) break;
                targets.push(next);
                visited.add(next);
                curr = next;
            }
        }

        const totalDmg = Math.max(1, Math.floor(((shield.defense || 0) + player.physicalDamageBonus) * activeArtMultiplier));
        addToLog(`${player.name} hurls their shield!`, "text-teal-300 font-bold");
        if (typeof animateRangedProjectile === 'function') {
            await animateRangedProjectile(player, target, { element: player.shieldElement || 'physical' });
        }
        targets.forEach(t => {
            t.takeDamage(totalDmg, { element: 'physical' }, player);
            applyStatusEffect(t, 'rooted', { duration: 2 }, player.name);
        });
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'misty_step') {
        player.x = target.x;
        player.y = target.y;
        addToLog("Flicker! You vanish into mist.", "text-purple-300");
        renderBattleGrid();
        finalizePlayerAction();
        return;
    }

    if (actionType === 'arcane_sigil') {
        applyStatusEffect(target, 'arcane_sigil', { duration: Infinity, multiplier: 1.2 }, player.name);
        addToLog(`${target.name} is marked by the Arcane Sigil!`, "text-purple-400");
        finalizePlayerAction();
        return;
    }

    if (actionType === 'power_swing') {
        const mult = (player.isSkillActive('heavier_swing') ? 1.7 : 1.5) * activeArtMultiplier;
        player.tempAttackMods = { multiplier: mult, pierce: 0.20 };
        addToLog(`${player.name} sunders ${target.name}'s defense!`, "text-red-400");
        await performPlayerAttack(target);
        delete player.tempAttackMods;
        finalizePlayerAction();
        return;
    }

    if (actionType === 'barbaric_swing') {
        gameState.suppressTurnEnd = true;
        addToLog("Red Mist! 3 Strikes!", "text-red-600 font-bold");
        for (let i = 0; i < 3; i++) {
            if (!target.isAlive()) break;
            player.tempAttackMods = { multiplier: 0.6 * activeArtMultiplier };
            await performPlayerAttack(target);
            delete player.tempAttackMods;
            await new Promise(r => setTimeout(r, 140));
        }
        gameState.suppressTurnEnd = false;
        checkBattleStatus(true);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'bone_shatter') {
        player.tempAttackMods = { multiplier: 2.0 * activeArtMultiplier };
        addToLog("Cataclysmic Slam!", "text-red-500 font-bold");
        await performPlayerAttack(target);
        delete player.tempAttackMods;
        if (target.isAlive() && Math.random() < 0.25) applyStatusEffect(target, 'paralyzed', { duration: 2 }, player.name);
        finalizePlayerAction();
        return;
    }

    if (actionType === 'weak_point_attack') {
        addToLog(`${player.name} aims for a vital spot! (Heartseeker)`, "text-red-400 font-bold");
        player.tempAttackMods = { multiplier: 1.5 * activeArtMultiplier, critChanceFlat: 0.25, critMultFlat: 0.5 };
        await performPlayerAttack(target);
        delete player.tempAttackMods;
        finalizePlayerAction();
        return;
    }

    finalizePlayerAction();
}

// =============================================================================
// SECTION 2: COOK SIGNATURE ABILITY — ON-FIELD COOKING
// =============================================================================

function executeOnFieldCooking(recipeKey) {
    if (!player || player._classKey !== 'cook' || player.signatureAbilityUsed) {
        addToLog("Cannot cook right now.", "text-red-400");
        renderBattleGrid();
        return;
    }

    const recipeData = COOKING_RECIPES[recipeKey];
    if (!recipeData) {
        addToLog("Invalid recipe selected.", "text-red-400");
        renderBattleGrid();
        return;
    }

    const availableGeneric = { meat: [], veggie: [], seasoning: [] };
    Object.keys(player.inventory.items).forEach(itemKey => {
        const details = getItemDetails(itemKey);
        const count = player.inventory.items[itemKey];
        if (details?.cookingType && count > 0 && availableGeneric[details.cookingType]) {
            for (let i = 0; i < count; i++) {
                availableGeneric[details.cookingType].push({ key: itemKey, price: details.price || 0 });
            }
        }
    });
    for (const type in availableGeneric) availableGeneric[type].sort((a, b) => a.price - b.price);

    const mpCosts = { 'Broken': 0, 'Common': 5, 'Uncommon': 10, 'Rare': 15, 'Epic': 20, 'Legendary': 25 };
    const ingredientsToConsume = {};
    let mpCost = 0;

    for (const reqKey in recipeData.ingredients) {
        const reqAmt = recipeData.ingredients[reqKey];
        if (['meat', 'veggie', 'seasoning'].includes(reqKey)) {
            const used = Math.min(availableGeneric[reqKey].length, reqAmt);
            for (let i = 0; i < used; i++) {
                const k = availableGeneric[reqKey][i].key;
                ingredientsToConsume[k] = (ingredientsToConsume[k] || 0) + 1;
            }
            mpCost += (reqAmt - used) * mpCosts.Common;
        } else {
            const owned = player.inventory.items[reqKey] || 0;
            const used = Math.min(owned, reqAmt);
            if (used > 0) ingredientsToConsume[reqKey] = (ingredientsToConsume[reqKey] || 0) + used;
            const missing = reqAmt - used;
            if (missing > 0) {
                const rarity = getItemDetails(reqKey)?.rarity || 'Common';
                mpCost += missing * (mpCosts[rarity] || 5);
            }
        }
    }

    if (player.mp < mpCost) {
        addToLog(`Not enough MP (${mpCost}) to substitute missing ingredients!`, 'text-blue-400');
        isProcessingAction = false;
        renderBattleGrid();
        return;
    }

    player.signatureAbilityUsed = true;
    player.mp -= mpCost;
    if (mpCost > 0) addToLog(`Substituted missing ingredients for ${mpCost} MP.`, 'text-blue-300');

    for (const k in ingredientsToConsume) {
        if (player.inventory.items[k]) {
            player.inventory.items[k] -= ingredientsToConsume[k];
            if (player.inventory.items[k] <= 0) delete player.inventory.items[k];
        }
    }

    const recipients = player.npcAlly ? [player, player.npcAlly] : [player];
    const effect = recipeData.effect;

    recipients.forEach(entity => {
        entity.clearFoodBuffs();
        if (effect.heal) entity.hp = Math.min(entity.maxHp, entity.hp + effect.heal);
        if (effect.type === 'full_restore') {
            entity.hp = entity.maxHp;
            entity.mp = entity.maxMp;
        } else if (effect.type === 'buff' && Array.isArray(effect.buffs)) {
            effect.buffs.forEach(b => { entity.foodBuffs[b.stat] = { value: b.value, duration: 4 }; });
            entity.hp = Math.min(entity.hp, entity.maxHp);
            entity.mp = Math.min(entity.mp, entity.maxMp);
        }
    });

    addToLog(`You quickly cook and eat ${recipeData.name}!`, "text-green-400 font-bold");
    if (player.npcAlly) {
        addToLog(`${player.npcAlly.name} shares in the meal!`, "text-blue-300");
        renderBattleGrid();
    }
    updateStatsView();
    gameState.isPlayerTurn = false;
    finalizePlayerAction();
}