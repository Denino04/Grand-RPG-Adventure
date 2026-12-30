// battle_core.js
// Part 1 of 4 of the split Battle System:
// Combat constants, skill requirement checks, hazard/aura/knockback utilities,
// battle initialization, grid/menu rendering, and input dispatch.

// =============================================================================
// SECTION 1: STATE FLAGS & COMBAT CONSTANTS
// =============================================================================

let preTrainingState = null;
let isProcessingAction = false;
let isTouchDragging = false;
let dragTarget = null;
let longPressTimer = null;
let isLongPressing = false;
let ignoreNextClick = false;

const CLEANSABLE_DEBUFFS = [
    'poison', 'poisoned', 'toxic', 'burned', 'paralyzed', 'petrified',
    'frozen', 'stunned', 'bleeding', 'weakened', 'blinded', 'rot',
    'cursed', 'jolted', 'drenched', 'saponified', 'slowed', 'rooted',
    'inaccurate', 'clumsy', 'fumble', 'magic_dampen', 'elemental_vuln'
];

const PURGEABLE_BUFFS = [
    'regenerating', 'hasted', 'strengthened', 'focused', 'shielded',
    'stoneskin', 'empowered', 'invisible', 'enrage', 'living_shield',
    'fortify', 'buff_thunderous_prayers', 'buff_flex', 'buff_talos_plating',
    'buff_immovable_wall', 'incarnation_of_thunderstorm'
];

const STR_WEAPONS = ['Hand-to-Hand', 'Longsword', 'Axe', 'Hammer', 'Lance'];
const DEX_WEAPONS = ['Dagger', 'Thrusting Sword', 'Curved Sword', 'Reaper', 'Bow'];

// Uses ARMOR_TYPES from engine_world.js as single source of truth when available
const ARMOR_TYPE_MAP = typeof ARMOR_TYPES !== 'undefined' ? ARMOR_TYPES : {
    'travelers_garb': 'Light', 'leather_armor': 'Light', 'padded_leather': 'Light',
    'silenced_leather_armor': 'Light', 'lightning_gambeson': 'Light',
    'assassin_cloak_armor': 'Light', 'vacuum_encaser': 'Light', 'pelt_of_hercelaus': 'Light',
    'chainmail_armor': 'Heavy', 'half_plate_armor': 'Heavy', 'steel_plate_armor': 'Heavy',
    'adamantine_armor': 'Heavy', 'mirror_mail': 'Heavy', 'soul_steel_armor': 'Heavy',
    'obsidian_golem_armor': 'Heavy',
    'apprentices_robe': 'Magic', 'scholars_hood': 'Magic',
    'warmages_armor': 'Magic', 'archmages_robes': 'Magic', 'thunderous_cloak': 'Magic'
};

const STATUS_ICONS = {
    'poison': '🤢', 'toxic': '🤮', 'paralyzed': '⚡', 'jolted': '⚡',
    'petrified': '🗿', 'frozen': '🧊', 'frostbite': '❄️', 'burning': '🔥',
    'drenched': '💧', 'saponified': '🫧', 'rooted': '🕸️', 'stunned': '💫',
    'swallowed': '👅', 'shredded': '🛡️💔', 'sundered': '🛡️💔', 'scorned': '💢',
    'blinded': '👁️‍🗨️', 'silenced': '😶', 'buff_strength': '💪', 'buff_enrage': '😡',
    'buff_haste': '⏩', 'buff_swiftness': '🍃', 'buff_defense': '🛡️',
    'buff_magic_shield': '✨', 'buff_regeneration': '💚', 'buff_thorns': '🌵',
    'buff_divine': '🌟', 'buff_void': '🟣', 'buff_aqueous_aegis': '🫧',
    'mark': '🎯', 'bow_mark': '🎯', 'arcane_sigil': '🔮'
};

// =============================================================================
// SECTION 2: SKILL REQUIREMENTS, SCALING & VISUAL HELPERS
// =============================================================================

/**
 * Returns upgraded `[numDice, sides]` for a weapon after applying mastery passives.
 */
function getEffectiveWeaponDice(weapon, actor) {
    const count = weapon.damage[0];
    let sides = weapon.damage[1];
    const prog = typeof DICE_PROGRESSION !== 'undefined' ? DICE_PROGRESSION : [1, 2, 4, 6, 8, 10, 12, 16, 20];

    let steps = 0;
    if (STR_WEAPONS.includes(weapon.class) && actor.isSkillActive('weapon_mastery_str')) steps += 1;
    if (weapon.class === 'Longsword' && actor.isSkillActive('quality_whetstone')) steps += 1;
    if (DEX_WEAPONS.includes(weapon.class) && actor.isSkillActive('weapon_mastery_dex')) steps += 1;
    if (weapon.class === 'Hammer' && actor.isSkillActive('high_quality_hammer')) steps += 1;
    if (actor.race === 'Dwarf' && actor.level >= 20 && (sides === 6 || sides === 8)) steps += 1;
    if (actor.statusEffects?.buff_whetstone?.diceStepUp && sides < 12) steps += 1;

    if (steps > 0) {
        const idx = prog.indexOf(sides);
        if (idx !== -1) sides = prog[Math.min(prog.length - 1, idx + steps)];
    }
    return [count, sides];
}

function getSecondaryChance(rarity) {
    switch ((rarity || 'common').toLowerCase()) {
        case 'uncommon':  return 0.15;
        case 'rare':      return 0.20;
        case 'epic':      return 0.25;
        case 'legendary': return 0.30;
        default:          return 0.10;
    }
}

function getLifestealPercentage(rarity) {
    switch ((rarity || 'common').toLowerCase()) {
        case 'uncommon':  return 0.10;
        case 'rare':      return 0.15;
        case 'epic':      return 0.20;
        case 'legendary': return 0.25;
        default:          return 0.05;
    }
}

function getChainTarget(origin, rangeLimit, excludeEntity) {
    if (typeof currentEnemies === 'undefined') return null;

    let closest = null;
    let minDist = Infinity;

    currentEnemies.forEach(e => {
        if (!e.isAlive() || e === excludeEntity || e === origin) return;
        const dist = Math.max(Math.abs(origin.x - e.x), Math.abs(origin.y - e.y));
        if (dist <= rangeLimit && dist < minDist) {
            minDist = dist;
            closest = e;
        }
    });
    return closest;
}

/**
 * Validates whether `entity` meets weapon, armor, shield, and elemental requirements
 * for a given Skill Tree node.
 */
function checkSkillRequirements(skillId, entity = null) {
    const target = entity || player;
    if (!target) return { allowed: false, required: "System Error: No Entity" };
    if (typeof SKILL_TREE === 'undefined') return { allowed: true };

    const skillNode = SKILL_TREE[skillId];
    if (!skillNode) return { allowed: true };

    const weapon = target.equippedWeapon;
    const armor = target.equippedArmor;
    const shield = target.equippedShield;
    const catalyst = target.equippedCatalyst;

    const isShieldArt = Boolean(
        skillNode.effect && (
            skillNode.effect.action === 'shield_bash' ||
            skillNode.effect.action === 'buckler_toss' ||
            skillNode.effect.toggle === 'lockdown'
        )
    );
    const isAegis = Boolean(skillNode.effect && skillNode.effect.toggle === 'mana_steel_aura');

    // Classify equipped armor
    let currentArmorType = 'Light';
    if (armor) {
        const armorKey = armor.key || findKeyByInstance(ARMOR, armor);
        if (armorKey && ARMOR_TYPE_MAP[armorKey]) {
            currentArmorType = ARMOR_TYPE_MAP[armorKey];
        } else if (armor.metallic || armor.name?.includes('Plate') || armor.name?.includes('Mail')) {
            currentArmorType = 'Heavy';
        } else if (armor.name?.includes('Robe') || armor.name?.includes('Hood') || (armor.magicDefense || 0) > (armor.defense || 0) * 1.5) {
            currentArmorType = 'Magic';
        }
    }

    // 1. Branch Weapon Family (exempts armor defense passives and shield arts)
    if (!skillNode.armorReq && !isShieldArt && !isAegis) {
        if (skillNode.branch === 'Strength') {
            if (!weapon || !STR_WEAPONS.includes(weapon.class)) {
                return { allowed: false, required: "Strength Weapon" };
            }
        }
        if (skillNode.branch === 'Dexterity') {
            if (!weapon || !DEX_WEAPONS.includes(weapon.class)) {
                return { allowed: false, required: "Dexterity Weapon" };
            }
        }
    }

    // 2. Specific Weapon Class
    if (skillNode.weaponReq && !isAegis) {
        if (!weapon || weapon.class !== skillNode.weaponReq) {
            return { allowed: false, required: skillNode.weaponReq === 'Hand-to-Hand' ? "Fists/Unarmed" : skillNode.weaponReq };
        }
    }

    // 3. Armor Weight
    if (skillNode.armorReq) {
        if (isAegis) {
            if (!armor || armor.name === 'naked') return { allowed: false, required: "Any Armor Equipped" };
        } else if (currentArmorType !== skillNode.armorReq) {
            return { allowed: false, required: `${skillNode.armorReq} Armor` };
        }
    }

    // 4. Greatshield Check (Immovable Object)
    if (skillNode.effect?.toggle === 'lockdown') {
        const isGreatshield = Boolean(shield && (
            shield.name?.includes('Greatshield') ||
            shield.name?.includes('Slabshield') ||
            shield.name?.includes('Wall') ||
            (shield.blockChance && shield.blockChance >= 0.20)
        ));
        if (!isGreatshield) return { allowed: false, required: "Greatshield" };
    }

    // 5. Elemental Gear Requirement
    if (skillNode.elementReq && skillNode.elementReq !== 'none' && skillNode.elementReq !== 'elemental') {
        const req = skillNode.elementReq;
        const gearElements = [];
        if (target.weaponElement) gearElements.push(target.weaponElement);
        if (weapon && (weapon.damageType === 'elemental' || weapon.damageType === req)) {
            gearElements.push(weapon.element || weapon.damageType);
        }
        if (armor && target.armorElement) gearElements.push(target.armorElement);
        if (shield && target.shieldElement) gearElements.push(target.shieldElement);
        if (catalyst?.element) gearElements.push(catalyst.element);

        if (!gearElements.some(el => el === req || el === 'all')) {
            return { allowed: false, required: `${capitalize(req)} Element Gear` };
        }
    }

    return { allowed: true };
}

function isSkillActive(skillId) {
    if (!player || !player.isSkillActive(skillId)) return false;
    const node = SKILL_TREE[skillId];
    if (node?.type === 'toggle' && !player.skillToggles[node.effect.toggle]) return false;
    return checkSkillRequirements(skillId).allowed;
}

function restoreDefaultAffinities() {
    if (!player?.statusEffects?.void_feedback) return;
    const mem = player.statusEffects.void_feedback;

    if (player.equippedArmor) player.equippedArmor.element = mem.originalArmorEl;
    if (player.equippedShield) player.equippedShield.element = mem.originalShieldEl;
    player.weaponElement = mem.originalWeaponEl !== undefined
        ? mem.originalWeaponEl
        : (player.equippedWeapon?.element || 'none');

    delete player.statusEffects.void_feedback;
    updateStatsView();
    addToLog("Void Feedback dissipated. Affinities restored.", "text-blue-300");
}

// Note: createFloatingText() is provided globally by the Combat VFX Engine in ui_helpers.js

function generateDynamicBattleLayout(isBoss = false) {
    const min = 5;
    const max = isBoss ? 10 : 8;
    let width, height;

    if (Math.random() < 0.60) {
        width = height = Math.floor(Math.random() * (max - min + 1)) + min;
    } else {
        width = Math.floor(Math.random() * (max - min + 1)) + min;
        height = Math.floor(Math.random() * (max - min + 1)) + min;
    }

    return { width, height, layout: new Array(width * height).fill(1) };
}

function isCellBlocked(x, y, ignoreEntities = false, isFlying = false) {
    if (x < 0 || x >= gameState.gridWidth || y < 0 || y >= gameState.gridHeight) return true;

    const isPhasing = Boolean(player?.skillToggles?.['nihility_form']);
    const obj = gameState.gridObjects.find(o => o.x === x && o.y === y);
    if (obj && (obj.type === 'terrain' || obj.type === 'obstacle' || obj.type === 'totem')) {
        if (!isFlying && !isPhasing) return true;
    }

    // Always enforce entity occupancy when ignoreEntities is false so flying/phasing units cannot stack on top of other units
    if (!ignoreEntities) {
        if (currentEnemies.some(e => e.x === x && e.y === y && e.isAlive())) return true;
        if (player.npcAlly && player.npcAlly.hp > 0 && !player.npcAlly.isFled && player.npcAlly.x === x && player.npcAlly.y === y) return true;
        if (player.x === x && player.y === y) return true;
        if (gameState.activeDrone?.isAlive() && gameState.activeDrone.x === x && gameState.activeDrone.y === y) return true;
        if (gameState.npcActiveDrone?.isAlive() && gameState.npcActiveDrone.x === x && gameState.npcActiveDrone.y === y) return true;
    }

    return false;
}

function getLineTargets(source, target, range) {
    const targets = [];
    const dx = Math.sign(target.x - source.x);
    const dy = Math.sign(target.y - source.y);
    if (dx !== 0 && dy !== 0 && Math.abs(target.x - source.x) !== Math.abs(target.y - source.y)) return [];

    let cx = source.x;
    let cy = source.y;
    for (let i = 0; i < range; i++) {
        cx += dx;
        cy += dy;
        if (cx < 0 || cx >= gameState.gridWidth || cy < 0 || cy >= gameState.gridHeight) break;
        const enemy = currentEnemies.find(e => e.x === cx && e.y === cy && e.isAlive());
        if (enemy) targets.push(enemy);
    }
    return targets;
}

// =============================================================================
// SECTION 3: ELEMENTAL SYNERGIES, HAZARDS, KNOCKBACK & AURAS
// =============================================================================

function applyPrismaticConvergence(damage, element, calcLog) {
    if (!player || !player.hasSkill('elemental_ignition')) return damage;
    if (!gameState.usedElements) gameState.usedElements = [];

    const checkEl = element ? element.toLowerCase() : 'none';
    const valid = ['fire', 'water', 'earth', 'wind', 'lightning', 'nature', 'light', 'void', 'ice'];
    if (!valid.includes(checkEl) || gameState.usedElements.includes(checkEl)) return damage;

    const newDamage = Math.floor(damage * 1.10);
    gameState.usedElements.push(checkEl);
    if (calcLog?.steps) calcLog.steps.push({ description: "Prismatic Convergence", value: `x1.10 (First ${checkEl})`, result: newDamage });
    addToLog(`Prismatic Convergence ignites! (${checkEl})`, "text-yellow-300 font-bold");
    return newDamage;
}

function applyElementalMastery(damage, element, calcLog) {
    if (!player) return damage;
    const el = element ? element.toLowerCase() : 'physical';

    let skillName = '';
    if (player.isSkillActive('classical_understanding') && ['fire', 'water', 'earth', 'wind'].includes(el)) skillName = 'Primal Elements';
    else if (player.isSkillActive('natural_study') && ['lightning', 'nature'].includes(el)) skillName = 'Storm and Root';
    else if (player.isSkillActive('paradox_research') && ['light', 'void'].includes(el)) skillName = 'Cosmic Duality';

    if (skillName) {
        damage = Math.floor(damage * 1.10);
        if (calcLog?.steps) calcLog.steps.push({ description: skillName, value: "x1.10", result: damage });
    }
    return damage;
}

function applyVoltaicMomentum(damage, element, calcLog = null) {
    if (element !== 'lightning' || !player.staticCharge || player.staticCharge <= 0) return damage;
    if (!player.isSkillActive('voltaic_momentum')) return damage;

    const stacks = player.staticCharge;
    const mult = 1 + (stacks * 0.10);
    const finalDmg = Math.floor(damage * mult);

    addToLog(`Voltaic Momentum discharges! (x${mult.toFixed(1)})`, "text-yellow-300 font-bold");
    if (calcLog?.steps) calcLog.steps.push({ description: "Voltaic Momentum", value: `x${mult.toFixed(1)} (${stacks} stacks)`, result: finalDmg });
    player.staticCharge = 0;
    return finalDmg;
}

function triggerSudsyBurst(x, y, source) {
    if (!player.isSkillActive('saponification_cascade')) return;

    addToLog("The Hydrostatic Minefield detonates in a cascade of foam!", "text-cyan-300 font-bold");
    const offsets = [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }];
    const weapon = player.equippedWeapon;
    const roll = rollDice(weapon.damage[0], weapon.damage[1], 'Bubble Burst');
    const totalDmg = Math.floor((roll.total + player.physicalDamageBonus) * 0.5);

    offsets.forEach(off => {
        const tx = x + off.x;
        const ty = y + off.y;
        if (tx < 0 || tx >= gameState.gridWidth || ty < 0 || ty >= gameState.gridHeight) return;

        const existing = gameState.gridObjects.find(o => o.x === tx && o.y === ty);
        if (!existing || (existing.type !== 'obstacle' && existing.type !== 'terrain')) {
            if (existing) gameState.gridObjects.splice(gameState.gridObjects.indexOf(existing), 1);
            gameState.gridObjects.push({
                type: 'hazard', subtype: 'slippery_ground', x: tx, y: ty, emoji: '💧',
                name: 'Slippery Ground', duration: 4, source
            });
        }

        const enemy = currentEnemies.find(e => e.x === tx && e.y === ty && e.isAlive());
        if (enemy) {
            const calcLog = { source: "Bubble Burst", targetName: enemy.name, baseDamage: roll.total, steps: [] };
            const res = enemy.takeDamage(totalDmg, { element: 'water' }, source);
            if (res.defenseSteps) calcLog.steps = calcLog.steps.concat(res.defenseSteps);
            calcLog.finalDamage = res.damageDealt;
            logDamageCalculation(calcLog);

            applyStatusEffect(enemy, 'saponified', { duration: 4, multiplier: 0.75, move: -1 }, "Bubble Burst");
            applyStatusEffect(enemy, 'tripped', { duration: 2 }, "Slippery Ground");
            applyStatusEffect(enemy, 'rooted', { duration: 1 }, "Slippery Ground");
        }
    });
    renderBattleGrid();
}

function trySpawnDivineSeal() {
    if (!player.isSkillActive('seal_of_divine_architect')) return;
    const idx = gameState.gridObjects.findIndex(o => o.x === player.x && o.y === player.y && o.subtype === 'god_seal');
    if (idx > -1) gameState.gridObjects.splice(idx, 1);

    gameState.gridObjects.push({
        type: 'hazard', subtype: 'god_seal', x: player.x, y: player.y,
        emoji: '💠', name: 'Divine Seal', duration: 4
    });
    addToLog("A Divine Seal is etched into the ground beneath you.", "text-cyan-200");
}

function spawnJaggedEarth(x, y) {
    if (x < 0 || x >= gameState.gridWidth || y < 0 || y >= gameState.gridHeight) return;
    const idx = gameState.gridObjects.findIndex(o => o.x === x && o.y === y);
    if (idx > -1) {
        if (gameState.gridObjects[idx].type === 'obstacle' || gameState.gridObjects[idx].type === 'terrain') return;
        gameState.gridObjects.splice(idx, 1);
    }
    gameState.gridObjects.push({
        type: 'hazard', subtype: 'jagged_earth', x, y,
        emoji: '⛰️', name: 'Jagged Earth', duration: 4, moveCost: 3
    });
}

function spawnJaggedEarthPattern(center, patternType) {
    if (!player.isSkillActive('geodesic_fracture')) return;
    const tiles = [];

    if (patternType === 'single') {
        tiles.push({ x: center.x, y: center.y });
    } else if (patternType === '3x3' || patternType === 'ring') {
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                if (patternType === 'ring' && dx === 0 && dy === 0) continue;
                tiles.push({ x: center.x + dx, y: center.y + dy });
            }
        }
    }
    tiles.forEach(t => spawnJaggedEarth(t.x, t.y));
}

function spawnThornyVine(x, y, duration = 2) {
    if (x < 0 || x >= gameState.gridWidth || y < 0 || y >= gameState.gridHeight) return;
    const existing = gameState.gridObjects.find(o => o.x === x && o.y === y);
    if (existing) {
        if (existing.subtype === 'thorny_vine') existing.duration = duration;
        return;
    }
    if (player.npcAlly && player.npcAlly.x === x && player.npcAlly.y === y) return;

    gameState.gridObjects.push({
        type: 'hazard', subtype: 'thorny_vine', x, y,
        emoji: '🌿', name: 'Thorny Vine', duration, moveCost: 2, source: player
    });
}

function updateTotemAuras(entity) {
    if (!entity || !entity.isAlive()) return;
    const totems = gameState.gridObjects.filter(o => o.type === 'totem' && o.subtype === 'lithic_sovereign');
    const inRange = totems.some(t => (Math.abs(entity.x - t.x) + Math.abs(entity.y - t.y)) <= t.radius);

    if (inRange) {
        entity.statusEffects.buff_lithic_aura = {
            name: "Lithic Aura", type: 'buff', duration: 2, icon: '🗿',
            description: "+25% Atk/Def, +50% CC Resist"
        };
        if (entity === player) updateStatsView();
    } else if (entity.statusEffects.buff_lithic_aura) {
        delete entity.statusEffects.buff_lithic_aura;
        if (entity === player) {
            addToLog("You leave the Lithic Sovereign's protection.", "text-gray-400");
            updateStatsView();
        }
    }
}

async function applyKnockback(target, source, distance) {
    if (!target || !target.isAlive() || !source || distance <= 0) return;

    if (target.speciesData?.status_immunities?.includes('knockback')) {
        addToLog(`${target.name} cannot be knocked back!`, "text-gray-400 text-xs");
        return;
    }
    if (target === player && player.skillToggles?.['gravimetric_ascension'] && player.skillToggles?.['geomantic_polarity']) {
        addToLog("Geomantic Polarity anchors you immovably to the earth!", "text-orange-400 font-bold");
        return;
    }

    const dx = target.x - source.x;
    const dy = target.y - source.y;
    let dirX = 0;
    let dirY = 0;

    if (Math.abs(dx) > Math.abs(dy)) dirX = dx > 0 ? 1 : -1;
    else if (Math.abs(dy) > 0) dirY = dy > 0 ? 1 : -1;
    else {
        const dirs = [{ x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }];
        const pick = dirs[Math.floor(Math.random() * dirs.length)];
        dirX = pick.x;
        dirY = pick.y;
    }

    let finalX = target.x;
    let finalY = target.y;
    let collisionDamage = 0;

    const canFly = target === player
        ? _isPlayerFlying()
        : (target.movement?.type === 'flying');

    for (let i = 0; i < distance; i++) {
        const nextX = finalX + dirX;
        const nextY = finalY + dirY;

        if (nextX < 0 || nextX >= gameState.gridWidth || nextY < 0 || nextY >= gameState.gridHeight ||
            !gameState.gridLayout || gameState.gridLayout[nextY * gameState.gridWidth + nextX] !== 1) {
            addToLog(`${target.name} is knocked against the edge of the arena!`);
            collisionDamage = rollDice(1, 6, 'Knockback Wall Collision').total;
            break;
        }

        if (!canFly) {
            const obj = gameState.gridObjects.find(o => o.x === nextX && o.y === nextY);
            if (obj && (obj.type === 'obstacle' || obj.type === 'terrain')) {
                addToLog(`${target.name} slams into a ${obj.name || 'barrier'}!`);
                collisionDamage = rollDice(1, 6, 'Knockback Obstacle Collision').total;
                break;
            }
        }

        const blockedByEntity =
            (target !== player && player.x === nextX && player.y === nextY) ||
            (player.npcAlly?.isAlive() && !player.npcAlly.isFled && target !== player.npcAlly && player.npcAlly.x === nextX && player.npcAlly.y === nextY) ||
            currentEnemies.some(e => e.isAlive() && e !== target && e.x === nextX && e.y === nextY);

        if (blockedByEntity) {
            addToLog(`${target.name} is knocked into another combatant!`);
            collisionDamage = rollDice(1, 4, 'Knockback Entity Collision').total;
            break;
        }

        finalX = nextX;
        finalY = nextY;
    }

    if (finalX !== target.x || finalY !== target.y) {
        target.x = finalX;
        target.y = finalY;
        renderBattleGrid();
        await new Promise(resolve => setTimeout(resolve, 180));
    }

    if (collisionDamage > 0) {
        const { damageDealt } = target.takeDamage(collisionDamage, { ignore_defense: true, isMagic: false, attacker: source });
        addToLog(`The collision deals <span class="font-bold text-red-400">${damageDealt}</span> damage to ${target.name}!`);
        if (target === player && !player.isAlive()) checkPlayerDeath();
        else if (target !== player && !target.isAlive() && !gameState.battleEnded) checkBattleStatus(true);
    }
}

async function triggerSlipstreamKnockback(originX, originY) {
    const neighbors = [
        { x: 0, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 0 }, { x: 1, y: 1 },
        { x: 0, y: 1 }, { x: -1, y: 1 }, { x: -1, y: 0 }, { x: -1, y: -1 }
    ];
    let hit = false;
    for (const off of neighbors) {
        const enemy = currentEnemies.find(e => e.x === originX + off.x && e.y === originY + off.y && e.isAlive());
        if (enemy) {
            await applyKnockback(enemy, { x: originX, y: originY }, 1);
            hit = true;
        }
    }
    if (hit) addToLog("Slipstream blast repels nearby enemies!", "text-cyan-300 text-xs");
}

function checkPortalEntry(entity) {
    const portal = gameState.gridObjects.find(
        o => o.type === 'portal' && o.subtype === 'void_rift' && o.x === entity.x && o.y === entity.y
    );
    if (!portal?.destination) return false;

    const dest = portal.destination;
    if (!isCellBlocked(dest.x, dest.y, true, entity.race === 'Pinionfolk')) {
        addToLog(`${entity.name} steps into the rift and reappears elsewhere!`, "text-purple-300 font-bold");
        entity.x = dest.x;
        entity.y = dest.y;
        playSound('magic_teleport');
        if (gameState.currentView === 'battle') renderBattleGrid();
        return true;
    }
    addToLog("The rift exit is blocked!", "text-gray-400");
    return false;
}

async function processTornadoActions() {
    const tornados = gameState.gridObjects.filter(o => o.subtype === 'tornado');
    if (tornados.length === 0) return;

    const moves = [
        { x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 },
        { x: 1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: -1, y: -1 }
    ];

    for (const tornado of tornados) {
        const step = moves[Math.floor(Math.random() * moves.length)];
        const nx = tornado.x + step.x;
        const ny = tornado.y + step.y;
        if (nx >= 0 && nx < gameState.gridWidth && ny >= 0 && ny < gameState.gridHeight) {
            tornado.x = nx;
            tornado.y = ny;
        }

        addToLog("The Maelstrom roars across the battlefield!", "text-cyan-300 font-bold");
        renderBattleGrid();
        await new Promise(r => setTimeout(r, 250));

        // Vacuum pull (Range 5)
        const toPull = currentEnemies.filter(e => e.isAlive() && (Math.abs(e.x - tornado.x) + Math.abs(e.y - tornado.y)) <= 5);
        for (const enemy of toPull) {
            if (enemy.speciesData?.status_immunities?.includes('pulled')) continue;
            const dx = Math.sign(tornado.x - enemy.x);
            const dy = Math.sign(tornado.y - enemy.y);
            if (!isCellBlocked(enemy.x + dx, enemy.y + dy, false, false)) { enemy.x += dx; enemy.y += dy; }
            else if (dx !== 0 && !isCellBlocked(enemy.x + dx, enemy.y, false, false)) enemy.x += dx;
            else if (dy !== 0 && !isCellBlocked(enemy.x, enemy.y + dy, false, false)) enemy.y += dy;
        }
        renderBattleGrid();

        // Damage (Radius 2)
        const diceCount = 2 + (tornado.snapshotAmp || 0);
        const baseDmg = rollDice(diceCount, 10, "Maelstrom").total;
        const statBonus = player.magicalDamageBonus;
        const totalDmg = Math.floor(baseDmg * (1 + statBonus / 20)) + Math.floor(statBonus / 5);

        currentEnemies.forEach(e => {
            if (e.isAlive() && Math.abs(e.x - tornado.x) <= 2 && Math.abs(e.y - tornado.y) <= 2) {
                e.takeDamage(totalDmg, { element: 'wind', isMagic: true }, player);
            }
        });
        if (Math.abs(player.x - tornado.x) <= 2 && Math.abs(player.y - tornado.y) <= 2) {
            const selfDmg = Math.floor(totalDmg / 2);
            player.takeDamage(selfDmg, { element: 'wind', isMagic: true, attacker: player });
            addToLog(`You are buffeted by your own storm! (-${selfDmg})`, "text-orange-300");
        }
        if (player.npcAlly?.isAlive() && !player.npcAlly.isFled &&
            Math.abs(player.npcAlly.x - tornado.x) <= 2 && Math.abs(player.npcAlly.y - tornado.y) <= 2) {
            player.npcAlly.takeDamage(Math.floor(totalDmg / 2), { element: 'wind', isMagic: true, attacker: player });
        }
    }
    checkBattleStatus(true);
}

async function processConduitOfStorm() {
    if (!player.skillToggles?.['conduit_of_storm']) return;
    if (player.mp < 30) {
        player.skillToggles['conduit_of_storm'] = false;
        addToLog("Conduit of the Storm flickers and dies (Insufficient MP).", "text-gray-400");
        updateStatsView();
        return;
    }
    player.mp -= 30;
    isProcessingAction = true;

    const strikes = [{ x: player.x, y: player.y }];
    const neighbors = [];
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = player.x + dx;
            const ny = player.y + dy;
            if (nx >= 0 && nx < gameState.gridWidth && ny >= 0 && ny < gameState.gridHeight) {
                neighbors.push({ x: nx, y: ny });
            }
        }
    }
    shuffleArray(neighbors);
    strikes.push(...neighbors.slice(0, 3));

    renderBattleGrid();
    addToLog("The air crackles with impending doom...", "text-yellow-300 italic");

    const gridContainer = document.getElementById('battle-grid');
    if (gridContainer) {
        strikes.forEach(coord => {
            const cell = gridContainer.children[coord.y * gameState.gridWidth + coord.x];
            if (!cell) return;
            cell.style.position = 'relative';
            const overlay = document.createElement('div');
            overlay.innerHTML = '⚡';
            overlay.className = 'absolute inset-0 flex items-center justify-center text-3xl font-bold animate-pulse z-50';
            overlay.style.textShadow = '0 0 10px yellow';
            overlay.style.color = '#fef08a';
            cell.appendChild(overlay);
        });
    }

    await new Promise(resolve => setTimeout(resolve, 500));

    const extraDice =
        (player.equippedCatalyst?.effect?.dice_amp || 0) + (player.equippedCatalyst?.effect?.spell_amp || 0) +
        (player.equippedArmor?.effect?.dice_amp || 0) + (player.equippedArmor?.effect?.spell_amp || 0);
    const diceCount = 1 + extraDice;
    const roll = rollDice(diceCount, 8, "Conduit Roll");
    const magBonus = player.magicalDamageBonus || 0;
    const currentDmg = Math.floor(roll.total * (1 + magBonus / 20)) + Math.floor(magBonus / 5);

    logDamageCalculation({
        source: "Conduit of the Storm",
        targetName: "Area",
        baseDamage: roll.total,
        steps: [{ description: `Base (${diceCount}d8) + Int`, value: `${roll.total}`, result: currentDmg }],
        finalDamage: currentDmg
    });

    let hitCount = 0;
    for (const c of strikes) {
        const target = currentEnemies.find(e => e.x === c.x && e.y === c.y && e.isAlive());
        if (target) { target.takeDamage(currentDmg, { element: 'lightning', isMagic: true, attacker: player }, player); hitCount++; }
        if (player.x === c.x && player.y === c.y) player.takeDamage(currentDmg, { element: 'lightning', isMagic: true, attacker: player });
        if (player.npcAlly?.isAlive() && !player.npcAlly.isFled && player.npcAlly.x === c.x && player.npcAlly.y === c.y) {
            player.npcAlly.takeDamage(currentDmg, { element: 'lightning', isMagic: true, attacker: player });
        }
    }

    addToLog(hitCount > 0 ? `The storm strikes down ${hitCount} enemies!` : "The lightning grounds itself harmlessly.", hitCount > 0 ? "text-yellow-200 font-bold" : "text-gray-500");
    updateStatsView();
    isProcessingAction = false;
}

async function processInsatiableVoidStart() {
    if (!player.skillToggles?.['insatiable_void']) return;
    if (player.mp < 30) {
        player.skillToggles['insatiable_void'] = false;
        addToLog("The singularity collapses (Insufficient MP).", "text-gray-400");
        updateStatsView();
        return;
    }
    player.mp -= 30;

    addToLog("The Insatiable Void drags everything closer...", "text-purple-400 font-bold title-glow");
    const shredVal = player.skillToggles['entropy_edge'] ? 0.10 : 0;

    applyStatusEffect(player, 'buff_insatiable_void', {
        name: "Insatiable Void", type: 'buff', duration: 2, icon: '⚫',
        description: shredVal > 0 ? "+30% Lifesteal. +10% Void Shred." : "+30% Lifesteal.",
        lifesteal: 0.30, voidShred: shredVal
    }, player.name);

    const targets = currentEnemies
        .filter(e => e.isAlive() && (Math.abs(e.x - player.x) + Math.abs(e.y - player.y)) <= 2)
        .sort((a, b) => (Math.abs(a.x - player.x) + Math.abs(a.y - player.y)) - (Math.abs(b.x - player.x) + Math.abs(b.y - player.y)));

    let pulled = false;
    for (const enemy of targets) {
        if (enemy.speciesData?.status_immunities?.includes('pulled')) continue;
        const nextX = enemy.x + Math.sign(player.x - enemy.x);
        const nextY = enemy.y + Math.sign(player.y - enemy.y);
        if (!isCellBlocked(nextX, nextY, false, false)) {
            enemy.x = nextX;
            enemy.y = nextY;
            pulled = true;
        }
    }

    if (pulled) {
        renderBattleGrid();
        await new Promise(r => setTimeout(r, 200));
    }
    player.hasAttackedThisTurn = false;
    updateStatsView();
}

function processInsatiableVoidEnd() {
    if (!player.skillToggles?.['insatiable_void'] || player.hasAttackedThisTurn) return;
    const selfDmg = Math.floor(player.maxHp * 0.10);
    player.takeDamage(selfDmg, { element: 'void', ignore_defense: true, undodgeable: true });
    addToLog(`The Void hungers... it consumes you! (-${selfDmg} HP)`, "text-red-500 font-bold");
    createFloatingText(player.x, player.y, `-${selfDmg}`, "text-red-500");
    updateStatsView();
    if (player.hp <= 0) checkPlayerDeath();
}

async function performOpportunityAttack(target, multiplier = 1.0) {
    if (!target || !target.isAlive()) return;
    addToLog(`${player.name} seizes the moment! (Opportunity Attack)`, "text-yellow-300 font-bold");
    player.tempAttackMods = { multiplier };
    await performPlayerAttack(target);
    delete player.tempAttackMods;
}

async function checkLanceOpportunityAttack(enemy, prevX, prevY, nextX, nextY) {
    try {
        if (!player?.skillToggles || player.equippedWeapon?.class !== 'Lance') return false;
        const bastion = player.skillToggles['phalanx_formation'];
        const turtle = player.skillToggles['world_turtle_formation'];
        if (!bastion && !turtle) return false;

        let weaponRange = player.equippedWeapon.range || 1;
        if (player.race === 'Pinionfolk' && player.level >= 20) weaponRange += 2;
        if (player.statusEffects?.bonus_range) weaponRange += player.statusEffects.bonus_range.range;

        const distOld = Math.abs(player.x - prevX) + Math.abs(player.y - prevY);
        const distNew = Math.abs(player.x - nextX) + Math.abs(player.y - nextY);

        if (turtle && distNew <= weaponRange && player.mp >= 15) {
            player.mp -= 15;
            addToLog("Aspidochelone Stance active!", "text-teal-300");
            await performOpportunityAttack(enemy, 1.0);
            updateStatsView();
        } else if (bastion && distOld > weaponRange && distNew <= weaponRange) {
            addToLog("Iron Bastion impales the approaching foe!", "text-yellow-300");
            await performOpportunityAttack(enemy, 0.5);
            updateStatsView();
        }
    } catch (err) {
        console.error("Lance Opportunity Attack fallback:", err);
    }
    return false;
}

// =============================================================================
// SECTION 4: BATTLE INITIALIZATION & DRONE SPAWNING
// =============================================================================

/**
 * Spawns an Artificer Magic Drone for either the Player (`activeDrone`)
 * or an NPC Ally (`npcActiveDrone`).
 */
function spawnDrone(owner, isNpc = false) {
    const slotKey = isNpc ? 'npcActiveDrone' : 'activeDrone';
    if (!owner || !owner.isAlive() || gameState[slotKey]) return;

    const drone = new Drone(owner);
    const potentialSpawns = [
        { x: owner.x + 1, y: owner.y }, { x: owner.x - 1, y: owner.y },
        { x: owner.x, y: owner.y + 1 }, { x: owner.x, y: owner.y - 1 }
    ];

    const spawnCell = potentialSpawns.find(c => !isCellBlocked(c.x, c.y, false, false));
    if (spawnCell) {
        drone.x = spawnCell.x;
        drone.y = spawnCell.y;
        gameState[slotKey] = drone;
        addToLog(`A whirring drone materializes beside ${owner.name}!`, "text-cyan-400");
        renderBattleGrid();
    } else {
        addToLog(`No space for ${owner.name} to summon their drone!`, 'text-red-400');
        owner.mp += owner.signatureAbilityData?.cost || 0;
        owner.signatureAbilityUsed = false;
    }
}

// Backwards-compatible alias for NPC Ally drone summoning
function spawnNpcDrone(ally) {
    spawnDrone(ally, ally !== player);
}

function _activateNpcStartOfBattleAbilities(ally) {
    if (!ally?.signatureAbilityData) return;
    const ability = ally.signatureAbilityData;
    const cost = ability.cost || 0;

    if (ability.type === 'toggle') {
        if (ally.mp >= ally.mpToggleThreshold) {
            ally.signatureAbilityToggleActive = true;
            addToLog(`${ally.name} activates ${ability.name}!`, 'text-blue-300');
            if (ally._classKey === 'magus') ally.activeModeIndex = -1;
        }
    } else if (ability.type === 'signature' && (ally._classKey === 'barbarian' || ally._classKey === 'artificer')) {
        if (ally.mp >= cost) {
            ally.mp -= cost;
            ally.signatureAbilityUsed = true;
            addToLog(`${ally.name} uses ${ability.name}!`, 'text-blue-300 font-bold');
            if (ally._classKey === 'barbarian') {
                ally.statusEffects.buff_enrage = { duration: ability.duration };
                addToLog(`${ally.name} flies into a rage!`, 'text-red-400');
            } else if (ally._classKey === 'artificer') {
                spawnDrone(ally, true);
            }
        }
    }
}

function startBattle(biomeKey, options = {}) {
    gameState.tempHazards = [];
    gameState.slagRemnants = [];
    gameState.zeusStakes = [];
    gameState.isDungeon = Boolean(options?.isDungeon);
    preTrainingState = (options?.trainingConfig && !gameState.isDungeon)
        ? { hp: player.hp, mp: player.mp }
        : null;

    player.specialWeaponStates = {};
    player.encounterFlags = {};
    player.tilesMovedThisTurn = 0;
    player.tilesMovedLastTurn = 0;
    player.curvedSwordMomentum = 0;
    player.hasHitEnemyThisTurn = false;
    player.staticCharge = 0;
    delete player.tempRiftEntrance;

    gameState.battleEnded = false;
    gameState.bladeWaltzTriggered = false;
    gameState.currentBiome = biomeKey;
    gameState.consecutionStacks = 0;
    gameState.lastTargetId = null;
    gameState.usedElements = [];
    gameState.tempObstacles = [];
    gameState.action = null;
    gameState.comboTarget = null;
    gameState.comboCount = 0;
    gameState.lastSpellElement = 'none';
    gameState.gridObjects = [];
    gameState.activeDrone = null;
    gameState.npcActiveDrone = null;
    gameState.markedTarget = null;

    if ($('#inventory-btn')) $('#inventory-btn').disabled = false;
    if ($('#character-sheet-btn')) $('#character-sheet-btn').disabled = false;

    player.clearBattleBuffs();
    player.combatTags = {};
    player.signatureAbilityUsed = false;
    player.signatureAbilityToggleActive = false;

    // Reset Ally
    if (player.npcAlly) {
        player.npcAlly.isFled = false;
        player.npcAlly.clearBattleBuffs();
        player.npcAlly.hp = Math.min(player.npcAlly.maxHp, player.npcAlly.hp);
        player.npcAlly.mp = Math.min(player.npcAlly.maxMp, player.npcAlly.mp);
        player.npcAlly.x = -1;
        player.npcAlly.y = -1;
        player.npcAlly.signatureAbilityUsed = false;
        player.npcAlly.signatureAbilityToggleActive = false;
        player.npcAlly.activeModeIndex = -1;
        player.npcAlly.npcAllyMarkedTarget = null;

        if (!player.npcAlly.isResting && player.encountersSinceLastPay < 5) {
            player.npcAlly._50PercentLogged = false;
            player.npcAlly._10PercentLogged = false;
            const dialogueType = options?.trainingConfig ? 'START_TRAIN' : 'START_BATTLE';
            addToLog(`(${player.npcAlly.name})<br>"${player.npcAlly._getDialogue(dialogueType, player.name)}"`, 'text-gray-400');
        }
    }

    // Determine Grid Layout
    const isTutorial = tutorialState.isActive && ['wilderness_select', 'map_node_select'].includes(tutorialState.sequence[tutorialState.currentIndex]?.id);
    const isTraining = Boolean(options?.trainingConfig);
    const isMapNode = Boolean(options?.nodeType);

    let gridData;
    if (isTutorial) {
        gridData = BATTLE_GRIDS['square_5x5'];
    } else if (isTraining) {
        const safeSize = Math.max(5, Math.min(15, options.trainingConfig.gridSize || 5));
        gridData = { width: safeSize, height: safeSize, layout: new Array(safeSize * safeSize).fill(1) };
    } else {
        gridData = generateDynamicBattleLayout(options?.nodeType === 'boss');
    }

    gameState.gridWidth = gridData.width;
    gameState.gridHeight = gridData.height;
    gameState.gridLayout = gridData.layout;

    // Generate Enemies
    if (isMapNode || isTraining || isTutorial) currentEnemies = [];

    if (currentEnemies.length === 0) {
        if (isTutorial) {
            currentEnemies.push(new Enemy(MONSTER_SPECIES['goblin'], MONSTER_RARITY['common'], player.level));
        } else if (isTraining) {
            const mult = options.trainingConfig.statMultiplier || 1.0;
            options.trainingConfig.enemies.forEach(cfg => {
                const species = MONSTER_SPECIES[cfg.key];
                const rarity = MONSTER_RARITY[cfg.rarity];
                if (!species || !rarity) return;

                let elementData = { key: 'none', adjective: '' };
                if (cfg.element && cfg.element !== 'none' && ELEMENTS[cfg.element]) {
                    elementData = { key: cfg.element, adjective: ELEMENTS[cfg.element].adjective };
                }

                const enemy = new Enemy(species, rarity, player.level, elementData);
                if (cfg.isBoss) {
                    enemy.isBoss = true;
                }
                if (mult !== 1.0) {
                    enemy.maxHp = Math.floor(enemy.maxHp * mult);
                    enemy.hp = enemy.maxHp;
                    enemy.strength = Math.floor(enemy.strength * mult);
                }
                currentEnemies.push(enemy);
            });
        } else if (isMapNode) {
            if (options.nodeType === 'elite') {
                const temp = generateEnemy(biomeKey);
                const rarityKey = Math.random() < 0.7 ? 'rare' : 'epic';
                currentEnemies.push(new Enemy(temp.speciesData, MONSTER_RARITY[rarityKey], player.level));
            } else if (options.nodeType === 'boss') {
                const species = MONSTER_SPECIES[options.bossKey] || generateEnemy(biomeKey).speciesData;
                const boss = new Enemy(species, MONSTER_RARITY['legendary'], player.level);
                boss.hp = Math.floor(boss.maxHp * 5);
                boss.maxHp = boss.hp;
                boss.strength = Math.floor(boss.strength * 2);
                boss.isBoss = true;
                currentEnemies.push(boss);
            } else if (options.nodeType === 'monster_lured') {
                const species = MONSTER_SPECIES[options.speciesKey] || generateEnemy(biomeKey).speciesData;
                currentEnemies.push(new Enemy(species, MONSTER_RARITY['common'], player.level));
            } else {
                let minE = 1, maxE = 1;
                if (player.level >= 20) { minE = 3; maxE = 5; }
                else if (player.level >= 10) { minE = 2; maxE = 4; }
                else if (player.level >= 6) { minE = 1; maxE = 3; }
                else if (player.level >= 4) { minE = 1; maxE = 2; }

                let numEnemies = Math.floor(Math.random() * (maxE - minE + 1)) + minE;
                if (player.statusEffects.monster_lure) numEnemies = Math.min(6, numEnemies + 2);

                for (let i = 0; i < numEnemies; i++) {
                    let enemy = generateEnemy(biomeKey);
                    let safety = 0;
                    while (enemy.rarityData.key === 'legendary' && safety < 10) {
                        enemy = generateEnemy(biomeKey);
                        safety++;
                    }
                    currentEnemies.push(enemy);
                }
            }
        } else {
            let numEnemies = (player.level >= 6 && Math.random() > 0.8) ? 2 : 1;
            if (player.statusEffects.monster_lure) numEnemies = Math.min(4, numEnemies + 2);
            for (let i = 0; i < numEnemies; i++) currentEnemies.push(generateEnemy(biomeKey));
        }
    }

    // Place Entities & Obstacles
    const validCells = [];
    for (let y = 0; y < gameState.gridHeight; y++) {
        for (let x = 0; x < gameState.gridWidth; x++) {
            if (gameState.gridLayout[y * gameState.gridWidth + x] === 1) validCells.push({ x, y });
        }
    }

    const occupied = new Set();
    const pickFree = (list) => {
        const free = list.filter(c => !occupied.has(`${c.x},${c.y}`));
        return free.length > 0 ? free[Math.floor(Math.random() * free.length)] : null;
    };

    const pCell = pickFree(validCells.filter(c => c.y >= Math.floor(gameState.gridHeight / 2))) || pickFree(validCells);
    player.x = pCell.x;
    player.y = pCell.y;
    occupied.add(`${player.x},${player.y}`);

    const enemyArea = validCells.filter(c => c.y < Math.floor(gameState.gridHeight / 2));
    currentEnemies.forEach((enemy, idx) => {
        enemy.id = enemy.id || `enemy_${Date.now()}_${idx}`;
        enemy.isMarked = false;
        enemy.hasDealtDamageThisEncounter = false;
        const cell = pickFree(enemyArea) || pickFree(validCells);
        if (cell) {
            enemy.x = cell.x;
            enemy.y = cell.y;
            occupied.add(`${cell.x},${cell.y}`);
        } else {
            enemy.x = -1;
            enemy.y = -1;
        }
    });

    if (player.npcAlly && player.npcAlly.hp > 0 && !player.npcAlly.isResting && player.encountersSinceLastPay < 5) {
        const adj = [
            { x: player.x + 1, y: player.y }, { x: player.x - 1, y: player.y },
            { x: player.x, y: player.y + 1 }, { x: player.x, y: player.y - 1 }
        ].filter(c =>
            c.x >= 0 && c.x < gameState.gridWidth &&
            c.y >= 0 && c.y < gameState.gridHeight &&
            gameState.gridLayout[c.y * gameState.gridWidth + c.x] === 1 &&
            !occupied.has(`${c.x},${c.y}`)
        );

        if (adj.length > 0) {
            const spot = adj[Math.floor(Math.random() * adj.length)];
            player.npcAlly.x = spot.x;
            player.npcAlly.y = spot.y;
            occupied.add(`${spot.x},${spot.y}`);
            _activateNpcStartOfBattleAbilities(player.npcAlly);
        } else {
            addToLog("No room for ally!", "text-yellow-400");
        }
    }

    const totalCells = gameState.gridWidth * gameState.gridHeight;
    const obsDef = BIOMES[biomeKey]?.obstacle || { char: '🪨', name: 'Rock' };
    for (let i = 0; i < Math.max(2, Math.floor(totalCells * 0.08)); i++) {
        const cell = pickFree(validCells);
        if (cell) {
            gameState.gridObjects.push({ x: cell.x, y: cell.y, type: 'obstacle', hp: 1, emoji: obsDef.char, name: obsDef.name });
            occupied.add(`${cell.x},${cell.y}`);
        }
    }
    for (let i = 0; i < Math.max(1, Math.floor(totalCells * 0.05)); i++) {
        const cell = pickFree(validCells);
        if (cell) {
            gameState.gridObjects.push({ x: cell.x, y: cell.y, type: 'terrain', hp: Infinity, emoji: '🔳', name: 'Deep Terrain' });
            occupied.add(`${cell.x},${cell.y}`);
        }
    }

    // Apply Theme & Minerva Aegis Start-of-Battle Heal
    if (gameState.isDungeon) applyTheme(gameState.currentDungeon);
    else if (!isTraining) applyTheme(BIOMES[biomeKey]?.theme || 'default');
    else applyTheme('town');

    lastViewBeforeInventory = 'battle';
    gameState.currentView = 'battle';

    const enemyNames = currentEnemies.map(e => `<span class="font-bold text-red-400">${e.name}</span>`).join(', ');
    const allyLog = (player.npcAlly && player.npcAlly.x !== -1) ? ` with your ally, <span class="font-bold text-blue-400">${player.npcAlly.name}</span>,` : "";
    addToLog(isTraining && !gameState.isDungeon ? `Training against: ${enemyNames}!` : `You encounter: ${enemyNames}${allyLog}!`, isTraining && !gameState.isDungeon ? 'text-yellow-300' : '');

    const healCfg = player.equippedShield?.effect?.start_battle_heal;
    if (healCfg) {
        const thresholdHp = Math.floor(player.maxHp * healCfg.threshold);
        if (player.hp < thresholdHp) {
            const healAmount = Math.min(Math.floor(player.maxHp * healCfg.amount), thresholdHp - player.hp);
            if (healAmount > 0) {
                player.hp = Math.min(player.maxHp, player.hp + healAmount);
                addToLog(`Your ${player.equippedShield.name} glows softly! Recovered ${healAmount} HP.`, "text-green-400 font-bold");
                updateStatsView();
            }
        }
    }

    beginPlayerTurn();
    if (isTutorial) advanceTutorial();
}

function returnToBattleFromInventory() {
    gameState.currentView = 'battle';
    const turnWasConsumed = !gameState.isPlayerTurn;
    isProcessingAction = false;

    if (turnWasConsumed) {
        renderBattleGrid();
        setTimeout(finalizePlayerAction, 50);
    } else {
        gameState.action = null;
        renderBattleGrid();
    }
}

// =============================================================================
// SECTION 5: AOE PREVIEW, BATTLE MENUS, GRID RENDERING & INPUT DISPATCH
// =============================================================================

function previewAoE(tx, ty, show) {
    document.querySelectorAll('.aoe-preview').forEach(el => el.classList.remove('aoe-preview'));
    if (!show) return;

    const offsets = [];
    const skillId = gameState.currentActiveSkill;

    if (gameState.action === 'magic_cast') {
        const spell = SPELLS[gameState.spellToCast];
        if (spell?.type === 'aoe' && !player.skillToggles?.['singularity']) {
            const r = (player._classKey === 'magus' && player.activeModeIndex === 1) ? 2 : 1;
            for (let dy = -r; dy <= r; dy++) {
                for (let dx = -r; dx <= r; dx++) {
                    if (dx === 0 && dy === 0) continue;
                    offsets.push({ x: dx, y: dy });
                }
            }
        }
    } else if (gameState.action === 'skill_target') {
        if (skillId === 'solar_prominence') {
            const dx = Math.sign(tx - player.x);
            const dy = Math.sign(ty - player.y);
            if (Math.abs(dx) > Math.abs(dy)) offsets.push({ x: 0, y: -1 }, { x: 0, y: 1 });
            else offsets.push({ x: -1, y: 0 }, { x: 1, y: 0 });
        } else if (skillId === 'spreadshot' && player.skillToggles?.['barrage'] && player.isSkillActive('longbowmans_volley')) {
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) offsets.push({ x: dx, y: dy });
        } else if (skillId === 'deadly_dance') {
            const hasCyclone = player.isSkillActive('cyclone_trigger') && player.skillToggles?.['force_switch_blade'];
            const hasBlood = player.isSkillActive('blood_dance') && (player.statusEffects.buff_crimson_penance || player.statusEffects.buff_sepulchral);
            if (hasBlood) {
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) offsets.push({ x: dx, y: dy });
                offsets.push({ x: 0, y: -2 }, { x: 0, y: 2 }, { x: -2, y: 0 }, { x: 2, y: 0 });
            } else if (hasCyclone) {
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) offsets.push({ x: dx, y: dy });
            } else if (tx === player.x && ty === player.y) {
                offsets.push({ x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: -1, y: -1 });
            }
        } else if (skillId === 'earth_splitter') {
            const dx = Math.sign(tx - player.x);
            const dy = Math.sign(ty - player.y);
            offsets.push({ x: 0, y: 0 });
            if (Math.abs(dx) > Math.abs(dy)) {
                offsets.push({ x: dx, y: -1 }, { x: dx, y: 0 }, { x: dx, y: 1 });
                offsets.push({ x: dx * 2, y: -2 }, { x: dx * 2, y: -1 }, { x: dx * 2, y: 0 }, { x: dx * 2, y: 1 }, { x: dx * 2, y: 2 });
            } else {
                offsets.push({ x: -1, y: dy }, { x: 0, y: dy }, { x: 1, y: dy });
                offsets.push({ x: -2, y: dy * 2 }, { x: -1, y: dy * 2 }, { x: 0, y: dy * 2 }, { x: 1, y: dy * 2 }, { x: 2, y: dy * 2 });
            }
        } else if (['impact_tremor', 'heavy_meteoric_charge', 'glacial_ordnance', 'crucible_of_bloom'].includes(skillId)) {
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) offsets.push({ x: dx, y: dy });
            if (skillId !== 'glacial_ordnance' && player.isSkillActive('divine_mining_arts') && player.skillToggles?.['titan_swing']) {
                offsets.push({ x: 0, y: -2 }, { x: 0, y: 2 }, { x: -2, y: 0 }, { x: 2, y: 0 });
            }
        } else if (skillId === 'gale_cannon') {
            const dx = Math.sign(tx - player.x);
            const dy = Math.sign(ty - player.y);
            for (let i = 1; i <= 6; i++) offsets.push({ x: dx * i, y: dy * i });
        } else if (skillId === 'flash_of_flurry') {
            offsets.push({ x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 });
            if (player.isSkillActive('void_flurry')) {
                offsets.push({ x: 1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: -1, y: -1 });
            }
        } else if (skillId === 'hoarfrost_haze' || skillId === 'miasma_of_decay') {
            const dx = tx - player.x;
            const dy = ty - player.y;
            if (Math.abs(dx) >= Math.abs(dy)) {
                const dirX = dx >= 0 ? 1 : -1;
                offsets.push({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }, { x: dirX, y: 0 }, { x: dirX, y: 1 }, { x: dirX, y: -1 });
            } else {
                const dirY = dy >= 0 ? 1 : -1;
                offsets.push({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: dirY }, { x: 1, y: dirY }, { x: -1, y: dirY });
            }
        } else if (skillId === 'michaellas_verdict') {
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) offsets.push({ x: dx, y: dy });
            offsets.push({ x: 0, y: -2 }, { x: 0, y: 2 }, { x: -2, y: 0 }, { x: 2, y: 0 });
        }
    }

    offsets.forEach(o => {
        const cell = document.querySelector(`.grid-cell[data-x="${tx + o.x}"][data-y="${ty + o.y}"]`);
        if (cell) cell.classList.add('aoe-preview');
    });
}

function renderStatusIcons() {
    return '';
}

/**
 * Helper to compute the effective MP cost of a spell with all active skills,
 * gear discounts, toggles, and debuffs applied.
 */
function calculateEffectiveSpellCost(spellKey) {
    const spellTree = SPELLS[spellKey];
    const pSpell = player.spells[spellKey];
    if (!spellTree || !pSpell) return 999;

    const spell = spellTree.tiers[pSpell.tier - 1] || spellTree.tiers[0];
    let cost = spell.cost;
    let flatReduction = 0;

    if (player.equippedCatalyst?.effect?.mana_discount) flatReduction += player.equippedCatalyst.effect.mana_discount;
    if (player.equippedArmor?.effect?.mana_discount) flatReduction += player.equippedArmor.effect.mana_discount;
    if (player.equippedArmor?.effect?.mana_discount_flat) flatReduction += player.equippedArmor.effect.mana_discount_flat;

    cost = Math.max(1, cost - flatReduction);

    // Percentage MP discounts from Mana Control chain (5% + 10% + 15% = up to 30% off)
    let pctDiscount = 0;
    if (player.isSkillActive('mana_control')) pctDiscount += 0.05;
    if (player.isSkillActive('higher_mana_control')) pctDiscount += 0.10;
    if (player.isSkillActive('innate_manipulation')) pctDiscount += 0.15;
    if (pctDiscount > 0) {
        cost = Math.max(1, Math.floor(cost * (1 - pctDiscount)));
    }

    if (player.skillToggles) {
        if (player.skillToggles['mana_overload']) cost = Math.ceil(cost * 2);
        if (spellTree.type === 'st') {
            if (player.skillToggles['power_blast']) cost = Math.ceil(cost * 1.50);
            if (player.skillToggles['aetheric_lance']) cost += 10;
            if (player.skillToggles['mana_barrage']) cost = Math.ceil(cost * 1.50);
        }
        if (spellTree.type === 'aoe') {
            if (player.isSkillActive('siege_protocol')) cost = Math.ceil(cost * 1.10);
            if (player.skillToggles['rain_of_ruin']) cost = Math.ceil(cost * 1.50);
            if (player.skillToggles['singularity']) cost = Math.ceil(cost * 2.0);
        }
        if (player.skillToggles['oblivions_hunger'] && spellTree.element === 'void') {
            cost = Math.ceil(cost * 1.25);
        }
    }

    if (player._classKey === 'warlock' && player.signatureAbilityToggleActive) cost = Math.ceil(cost * 1.25);
    if (player._classKey === 'magus' && player.activeModeIndex > -1) cost = Math.ceil(cost * 1.30);
    if (player.statusEffects?.magic_dampen) cost = Math.floor(cost * (1 / player.statusEffects.magic_dampen.multiplier));

    return Math.max(1, cost);
}

function renderBattle(subView = 'main', actionData = null) {
    if (gameState.battleEnded) return;
    if (currentEnemies.length === 0 && !['item', 'buff', 'main'].includes(subView)) return;

    if (subView === 'main') {
        renderBattleGrid();
        return;
    }

    // 1. Magic Submenu
    if (subView === 'magic') {
        const elementOrder = ['none', 'fire', 'water', 'earth', 'wind', 'lightning', 'nature', 'light', 'void', 'healing'];
        const typeOrder = ['st', 'aoe', 'support', 'healing'];

        // Include Tome-unlocked Lightning Stake if player carries the Tome
        const spellKeys = [...Object.keys(player.spells)];
        if (player.inventory?.items?.['tome_of_lightning_stake'] && !spellKeys.includes('lightning_stake')) {
            player.spells['lightning_stake'] = { tier: 1 };
            spellKeys.push('lightning_stake');
        }

        const sortedKeys = spellKeys.filter(k => SPELLS[k]).sort((a, b) => {
            const sA = SPELLS[a];
            const sB = SPELLS[b];
            const elA = elementOrder.indexOf(sA.element);
            const elB = elementOrder.indexOf(sB.element);
            if (elA !== elB) return (elA === -1 ? 99 : elA) - (elB === -1 ? 99 : elB);
            const tA = typeOrder.indexOf(sA.type);
            const tB = typeOrder.indexOf(sB.type);
            if (tA !== tB) return (tA === -1 ? 99 : tA) - (tB === -1 ? 99 : tB);
            return sA.tiers[0].name.localeCompare(sB.tiers[0].name);
        });

        let spellsHtml = '';
        let lastElement = null;

        sortedKeys.forEach(key => {
            const spellTree = SPELLS[key];
            const spell = spellTree.tiers[(player.spells[key]?.tier || 1) - 1] || spellTree.tiers[0];

            if (spellTree.element !== lastElement) {
                lastElement = spellTree.element;
                const headerName = lastElement === 'none' ? 'Null' : capitalize(lastElement);
                spellsHtml += `<div class="col-span-1 md:col-span-2 text-yellow-300 font-bold text-xs uppercase tracking-wider border-b border-white/10 mt-2 mb-1 py-1 text-center sticky top-1 bg-slate-900/90 backdrop-blur z-10">${headerName}</div>`;
            }

            const displayCost = calculateEffectiveSpellCost(key);
            const canCast = player.mp >= displayCost;

            spellsHtml += `<button type="button" onclick="battleAction('magic_select', '${key}')" class="btn btn-magic w-full text-left" ${!canCast ? 'disabled' : ''} onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
                <div class="flex justify-between"><span>${spell.name}</span><span>${displayCost} MP</span></div>
            </button>`;
        });

        if (!spellsHtml) spellsHtml = `<p class="col-span-1 md:col-span-2 text-gray-500 text-center italic">No spells learned.</p>`;

        const container = document.createElement('div');
        container.innerHTML = `<div class="w-full text-center">
            <h2 class="font-medieval text-3xl mb-4 title-glow">Cast a Spell</h2>
            <div class="h-80 overflow-y-auto inventory-scrollbar pr-2 mb-4">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2">${spellsHtml}</div>
            </div>
            <button type="button" onclick="renderBattleGrid()" class="btn btn-primary">Back</button>
        </div>`;
        render(container);
        return;
    }

    // 2. Skills & Signature Submenu
    if (subView === 'skills') {
        const existingList = document.getElementById('skills-list-scroll');
        const scrollPos = existingList ? existingList.scrollTop : 0;
        const mode = player.skillDescriptionMode || 'detailed';
        const toggleBtnText = mode === 'simple' ? "Show Stats" : "Show Flavor";

        let html = `<div class="w-full text-center h-full flex flex-col relative">
            <div class="flex justify-between items-center mb-2 flex-shrink-0 w-full px-1 bg-slate-900/50 rounded py-1">
                <h2 class="font-medieval text-2xl title-glow text-left pl-1">Combat Arts</h2>
                <button type="button" onclick="event.stopPropagation(); toggleSkillDescMode(false); renderBattle('skills')" class="btn btn-secondary text-[10px] py-0.5 px-2 h-6 whitespace-nowrap z-10">${toggleBtnText}</button>
            </div>
            <div id="skills-list-scroll" class="flex-grow overflow-y-auto inventory-scrollbar pr-1 space-y-2 text-left">`;

        // Signature Ability
        if (player.signatureAbilityData && player.signatureAbilityData.type !== 'passive_action') {
            const ability = player.signatureAbilityData;
            let statusText = "";
            let btnClass = "btn-primary";
            let isDisabled = false;

            if (ability.type === 'signature') {
                if (player.signatureAbilityUsed) {
                    statusText = "<span class='text-gray-500 text-xs uppercase font-bold'>Depleted</span>";
                    isDisabled = true;
                    btnClass = "btn-primary opacity-50";
                } else {
                    statusText = `<span class='text-blue-300 text-xs font-bold'>${ability.cost} MP</span>`;
                    if (player.mp < ability.cost) { isDisabled = true; btnClass = "btn-primary opacity-50"; }
                }
            } else if (ability.type === 'toggle') {
                const isActive = player.signatureAbilityToggleActive;
                statusText = isActive
                    ? "<span class='text-green-400 text-xs font-bold uppercase'>Active</span>"
                    : "<span class='text-gray-400 text-xs uppercase'>Inactive</span>";
                btnClass = isActive ? "btn-item" : "btn-primary";
                if (player._classKey === 'magus' && ability.modes) {
                    const modeName = player.activeModeIndex > -1 ? ability.modes[player.activeModeIndex] : "Off";
                    statusText = `<span class='text-cyan-300 text-xs font-bold'>${modeName}</span>`;
                    btnClass = player.activeModeIndex > -1 ? "btn-item" : "btn-primary";
                }
            }

            html += `<div class="bg-slate-800/80 rounded-lg p-2 border border-blue-900/50 shadow-sm">
                <div class="flex justify-between items-center mb-1">
                    <h4 class="font-bold text-cyan-300 text-xs uppercase tracking-wider">Signature</h4>
                    ${statusText}
                </div>
                <button type="button" onclick="battleAction('signature_ability')" class="btn ${btnClass} w-full py-2 mb-1 flex justify-center items-center text-sm" ${isDisabled ? 'disabled' : ''}>${ability.name}</button>
                <p class="text-[10px] text-gray-400 leading-tight">${ability.description}</p>
            </div>`;
        }

        const equippedObjs = (player.equippedSkills || []).map(id => ({ id, data: SKILL_TREE[id] })).filter(s => s.data);
        const activeSkills = equippedObjs.filter(s => s.data.type === 'active');
        const toggleSkills = equippedObjs.filter(s => s.data.type === 'toggle');
        const displayPassives = (player.pinnedPassives || []).map(id => ({ id, data: SKILL_TREE[id] })).filter(s => s.data);

        const renderSkillBtn = ({ id, data }) => {
            const cost = data.effect?.cost || 0;
            let btnClass = data.type === 'active' ? "btn-action" : "btn-primary";
            let statusLabel = cost > 0 ? `${cost} MP` : "";
            let isDisabled = false;

            const reqCheck = checkSkillRequirements(id);
            if (!reqCheck.allowed) { isDisabled = true; btnClass += " opacity-50 grayscale"; statusLabel = "REQ"; }

            if (data.type === 'toggle') {
                const isOn = Boolean(player.skillToggles[data.effect.toggle]);
                statusLabel = isOn ? "ON" : "OFF";
                if (isOn) btnClass = "btn-item border-green-500";
            } else if (player.mp < cost && !isDisabled) {
                isDisabled = true;
                btnClass += " opacity-50";
            }

            return `<button type="button" onclick="battleAction('use_skill', '${id}')" class="btn ${btnClass} flex flex-col justify-center items-center h-14 p-1 text-xs relative overflow-hidden w-full shadow-sm" ${isDisabled ? 'disabled' : ''} onmouseover="showSkillNodeTooltip('${id}', event)" onmouseout="hideSimpleTooltip()">
                <span class="font-bold leading-tight line-clamp-2 w-full text-center pointer-events-none">${data.name}</span>
                <span class="text-xs opacity-80 mt-0.5 pointer-events-none">${statusLabel}</span>
            </button>`;
        };

        if (activeSkills.length > 0) {
            html += `<div class="bg-slate-900/40 rounded-lg p-2 mt-2">
                <h4 class="font-bold text-yellow-300 text-[10px] uppercase tracking-widest mb-1 border-b border-slate-700 pb-0.5">Active Abilities</h4>
                <div class="grid grid-cols-2 gap-2">${activeSkills.map(renderSkillBtn).join('')}</div>
            </div>`;
        }
        if (toggleSkills.length > 0) {
            html += `<div class="bg-slate-900/40 rounded-lg p-2 mt-2">
                <h4 class="font-bold text-purple-300 text-[10px] uppercase tracking-widest mb-1 border-b border-slate-700 pb-0.5">Stances & Toggles</h4>
                <div class="grid grid-cols-2 gap-2">${toggleSkills.map(renderSkillBtn).join('')}</div>
            </div>`;
        }

        if (displayPassives.length > 0) {
            html += `<div class="bg-slate-900/40 rounded-lg p-2 mt-2 relative">
                <div class="flex justify-between items-end border-b border-slate-700 pb-0.5 mb-1">
                    <h4 class="font-bold text-cyan-300 text-[10px] uppercase tracking-widest">Tracked Passives</h4>
                    <button type="button" onclick="renderBattle('passives_select')" class="text-[9px] text-gray-400 hover:text-white underline">Manage</button>
                </div>
                <div class="flex flex-wrap gap-1.5">`;
            displayPassives.forEach(({ id, data }) => {
                const ok = checkSkillRequirements(id).allowed;
                const cls = ok ? "bg-slate-800 text-gray-300 border-slate-600 hover:border-cyan-400 hover:text-white" : "bg-slate-900/50 text-gray-600 border-slate-800";
                html += `<div class="${cls} border rounded px-2 py-1 text-[10px] cursor-help transition-colors flex items-center gap-1" onmouseover="showSkillNodeTooltip('${id}', event)" onmouseout="hideSimpleTooltip()">
                    <span class="${ok ? 'text-cyan-400/70' : 'text-gray-700'} text-[8px] uppercase font-bold tracking-wider">[${data.branch || 'Passive'}]</span>
                    <span>${data.name}</span>
                </div>`;
            });
            html += `</div></div>`;
        } else {
            html += `<div class="mt-4 text-center"><button type="button" onclick="renderBattle('passives_select')" class="btn btn-secondary text-xs py-1 px-3">Select Passives to Track</button></div>`;
        }

        html += `</div>
            <div class="mt-2 flex-shrink-0 w-full pt-2 border-t border-slate-700/50">
                <button type="button" onclick="renderBattleGrid()" class="btn btn-primary w-full py-2 text-sm shadow-md">Back to Battle</button>
            </div></div>`;

        const container = document.createElement('div');
        container.className = 'w-full h-full max-w-[320px] mx-auto flex flex-col';
        container.innerHTML = html;
        render(container);
        if (existingList) document.getElementById('skills-list-scroll').scrollTop = scrollPos;
        mainView.classList.remove('p-6');
        mainView.classList.add('p-2');
        return;
    }

    // 3. Passive Tracking Selector
    if (subView === 'passives_select') {
        const listId = 'passives-list-scroll';
        const scrollPos = document.getElementById(listId)?.scrollTop || 0;
        const pinned = player.pinnedPassives || [];

        const allPassives = (player.unlockedSkills || [])
            .map(id => {
                const data = SKILL_TREE[id];
                if (!data || !['passive', 'trigger', 'synergy', 'mastery'].includes(data.type)) return null;
                const active = checkSkillRequirements(id).allowed;
                const category = (data.elementReq && data.elementReq !== 'none') ? capitalize(data.elementReq) : (data.branch || 'General');
                return { id, data, isActive: active, category };
            })
            .filter(Boolean)
            .sort((a, b) => {
                const ap = pinned.includes(a.id), bp = pinned.includes(b.id);
                if (ap !== bp) return ap ? -1 : 1;
                if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
                if (a.category !== b.category) return a.category.localeCompare(b.category);
                return a.data.name.localeCompare(b.data.name);
            });

        let listHtml = allPassives.length === 0
            ? `<p class="text-gray-500 italic text-center mt-10">You haven't learned any passives yet.</p>`
            : allPassives.map(s => {
                const isPinned = pinned.includes(s.id);
                const border = isPinned ? "border-green-500 bg-slate-800" : (s.isActive ? "border-slate-600 bg-slate-900/60" : "border-slate-800 bg-slate-900/30 opacity-60");
                const txt = isPinned ? "text-white" : (s.isActive ? "text-gray-300" : "text-gray-600");
                const dot = s.isActive ? "<span class='text-green-400 text-[10px]'>●</span>" : "<span class='text-red-900 text-[10px]'>●</span>";
                return `<button type="button" onclick="togglePassivePin('${s.id}')" class="w-full flex items-center justify-between p-2 rounded border ${border} transition-all hover:bg-slate-800 mb-1">
                    <div class="flex flex-col items-start">
                        <span class="${txt} font-bold text-xs text-left leading-tight">${s.data.name}</span>
                        <span class="text-[9px] text-gray-400 uppercase tracking-wider flex items-center gap-1 mt-0.5">${dot} ${s.category}</span>
                    </div>
                    <div class="${isPinned ? 'text-green-400' : 'text-slate-700'} text-lg font-bold ml-2">${isPinned ? '✓' : '+'}</div>
                </button>`;
            }).join('');

        const container = document.createElement('div');
        container.className = 'w-full h-full max-w-[320px] mx-auto flex flex-col';
        container.innerHTML = `<div class="w-full text-center h-full flex flex-col">
            <h2 class="font-medieval text-2xl mb-2 title-glow">Manage Display</h2>
            <p class="text-xs text-gray-400 mb-2 px-2">Select passives to display in Battle UI.</p>
            <div id="${listId}" class="flex-grow overflow-y-auto inventory-scrollbar pr-1 space-y-1 text-left">${listHtml}</div>
            <div class="mt-2 flex-shrink-0 w-full pt-2 border-t border-slate-700/50">
                <button type="button" onclick="renderBattle('skills')" class="btn btn-primary w-full py-2 text-sm shadow-md">Done</button>
            </div></div>`;
        render(container);
        const newList = document.getElementById(listId);
        if (newList) newList.scrollTop = scrollPos;
        return;
    }

    // 4. Item Submenu
    if (subView === 'item') {
        const typeOrder = ['healing', 'mana_restore', 'buff', 'cleanse', 'cleanse_specific', 'debuff_apply', 'debuff_special', 'trap', 'enchant', 'experimental'];
        const typeMap = {
            healing: 'Healing Potions', mana_restore: 'Mana Potions', buff: 'Buff Items',
            cleanse: 'Cleansing Items', cleanse_specific: 'Antidotes/Needles',
            debuff_apply: 'Throwables (Debuff)', debuff_special: 'Throwables (Special)',
            trap: 'Traps', enchant: 'Essences', experimental: 'Mysterious Concoctions'
        };

        const usableItems = Object.keys(player.inventory.items)
            .filter(k => ITEMS[k] && typeOrder.includes(ITEMS[k].type) && player.inventory.items[k] > 0)
            .map(key => ({ key, details: ITEMS[key] }))
            .sort((a, b) => {
                const diff = typeOrder.indexOf(a.details.type) - typeOrder.indexOf(b.details.type);
                return diff !== 0 ? diff : a.details.name.localeCompare(b.details.name);
            });

        let itemsHtml = '';
        let currentType = '';
        usableItems.forEach(({ key, details }) => {
            if (details.type !== currentType) {
                currentType = details.type;
                itemsHtml += `<h4 class="font-semibold text-yellow-300 text-xs uppercase tracking-wider pt-2 col-span-1 md:col-span-2">${typeMap[currentType] || capitalize(currentType)}</h4>`;
            }
            itemsHtml += `<button type="button" onclick="battleAction('item_select', { itemKey: '${key}' })" class="btn btn-item w-full text-left" onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
                <div class="flex justify-between"><span>${details.name}</span><span>x${player.inventory.items[key]}</span></div>
            </button>`;
        });

        if (!itemsHtml) itemsHtml = `<p class="text-gray-400 text-center col-span-1 md:col-span-2">You have no usable items.</p>`;

        const container = document.createElement('div');
        container.innerHTML = `<div class="w-full text-center">
            <h2 class="font-medieval text-3xl mb-4 title-glow">Use Item</h2>
            <div class="h-80 overflow-y-auto inventory-scrollbar pr-2 mb-4">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2">${itemsHtml}</div>
            </div>
            <button type="button" onclick="renderBattleGrid()" class="btn btn-primary">Back</button>
        </div>`;
        render(container);
    }
}

function renderBattleGrid(highlightTargets = false, highlightType = 'magic') {
    if (!gameState.gridLayout || gameState.gridWidth <= 0) return;

    try {
        const template = document.getElementById('template-battle').content.cloneNode(true);
        const rootDiv = template.querySelector('div');
        if (rootDiv) rootDiv.className = 'w-full h-full flex flex-col justify-center items-center py-2 gap-4 overflow-hidden';

        const gridContainer = template.getElementById('battle-grid');
        gridContainer.innerHTML = '';

        const cols = gameState.gridWidth;
        const rows = gameState.gridHeight;
        const ratio = cols / rows;

        gridContainer.className = 'grid gap-1 mx-auto content-center justify-center transition-all duration-300 flex-shrink-0';
        gridContainer.style.maxHeight = '55vh';
        gridContainer.style.maxWidth = '95%';
        gridContainer.style.aspectRatio = `${cols} / ${rows}`;
        if (rows >= cols) {
            gridContainer.style.height = '55vh';
            gridContainer.style.width = `calc(55vh * ${ratio})`;
        } else {
            gridContainer.style.width = '100%';
            gridContainer.style.height = 'auto';
        }
        gridContainer.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
        gridContainer.style.gridTemplateRows = `repeat(${rows}, 1fr)`;

        const addInfoListeners = (element, entity, showFn) => {
            element.addEventListener('click', (e) => { if (!gameState.action) showFn(entity, e); });
            if (window.matchMedia('(pointer: fine)').matches) {
                element.addEventListener('mouseenter', (e) => { if (!gameState.action) showFn(entity, e); });
                element.addEventListener('mouseleave', () => { if (typeof hideTooltip === 'function') hideTooltip(); });
            }
        };

        // Pre-calculate Highlight Sets
        const attackableSet = new Set();
        const magicTargetSet = new Set();
        const itemTargetSet = new Set();
        const groundItemTargetSet = new Set();
        const healTargetSet = new Set();
        const walkableSet = new Set();

        if (highlightTargets) {
            const spellData = gameState.spellToCast ? SPELLS[gameState.spellToCast] : null;
            const itemData = gameState.itemToUse ? ITEMS[gameState.itemToUse] : null;

            const weaponRange = _getPlayerWeaponRange();
            const spellRange = spellData ? _getPlayerSpellRange(spellData) : 0;
            const itemRange = itemData?.range || 0;

            if (gameState.action === 'move') {
                const maxMove = player.getMovementSpeed();
                const reachable = findReachableCells({ x: player.x, y: player.y }, maxMove);
                reachable.forEach(c => walkableSet.add(`${c.x},${c.y}`));
                walkableSet.add(`${player.x},${player.y}`); // Allow Hold Position
            } else {
                for (let y = 0; y < rows; y++) {
                    for (let x = 0; x < cols; x++) {
                        if (gameState.gridLayout[y * cols + x] !== 1) continue;
                        const dist = Math.abs(player.x - x) + Math.abs(player.y - y);
                        const key = `${x},${y}`;
                        const enemy = currentEnemies.find(e => e && e.x === x && e.y === y && e.isAlive());
                        const obstacle = gameState.gridObjects.find(o => o.x === x && o.y === y && o.type === 'obstacle');

                        if (gameState.action === 'attack') {
                            if (dist <= weaponRange && (enemy || obstacle)) attackableSet.add(key);
                        } else if (gameState.action === 'skill_target' && highlightType === 'skill') {
                            const skillId = gameState.currentActiveSkill;
                            const activeRange = _getActiveSkillRange(skillId, weaponRange, enemy);
                            const canTargetGround = _isGroundTargetableSkill(skillId);
                            if (canTargetGround) {
                                if (dist <= activeRange && (!isCellBlocked(x, y, false, false) || enemy)) attackableSet.add(key);
                            } else if (dist <= activeRange && enemy) {
                                attackableSet.add(key);
                            }
                        } else if (gameState.action === 'magic_cast' && spellData && spellRange > 0 && dist <= spellRange) {
                            if (spellData.element === 'healing') {
                                const ally = player.npcAlly;
                                if ((x === player.x && y === player.y) || (ally && ally.hp > 0 && !ally.isFled && ally.x === x && ally.y === y)) {
                                    healTargetSet.add(key);
                                }
                            } else if (enemy || (spellData.type === 'aoe' && !isCellBlocked(x, y, false, true))) {
                                magicTargetSet.add(key);
                            }
                        } else if (gameState.action === 'item_target' && itemData) {
                            const ally = player.npcAlly;
                            if (itemData.type === 'trap') {
                                const occ = enemy || (ally && ally.x === x && ally.y === y) || (player.x === x && player.y === y);
                                if (dist <= itemRange && !isCellBlocked(x, y, false, false) && !occ) groundItemTargetSet.add(key);
                            } else if (['healing', 'mana_restore', 'buff', 'cleanse', 'cleanse_specific'].includes(itemData.type)) {
                                const isSelf = (x === player.x && y === player.y);
                                const isAdjAlly = Boolean(ally && ally.hp > 0 && !ally.isFled && ally.x === x && ally.y === y && dist <= 1);
                                if (isSelf || isAdjAlly) healTargetSet.add(key);
                            } else if (itemRange > 0 && dist <= itemRange && enemy) {
                                itemTargetSet.add(key);
                            }
                        } else if (gameState.action === 'mark_target' && enemy) {
                            attackableSet.add(key);
                        }
                    }
                }
            }
        }

        // Render Cells
        const renderEmoji = (emoji, isUnit = false) =>
            `<div class="text-2xl leading-none filter drop-shadow-md select-none z-20 relative ${isUnit ? 'coc-entity-idle' : ''}">${emoji}</div>`;

        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const cell = document.createElement('div');
                cell.className = 'w-full h-full relative';
                cell.dataset.x = x;
                cell.dataset.y = y;

                if (gameState.gridLayout[y * cols + x] === 1) {
                    cell.classList.add('grid-cell', 'flex', 'items-center', 'justify-center');
                    const key = `${x},${y}`;

                    if (attackableSet.has(key) || groundItemTargetSet.has(key)) cell.classList.add('attackable');
                    if (magicTargetSet.has(key)) cell.classList.add('magic-attackable');
                    if (itemTargetSet.has(key)) cell.classList.add('item-attackable');
                    if (healTargetSet.has(key)) cell.classList.add('item-targetable-ally');
                    if (walkableSet.has(key)) cell.classList.add('walkable');

                    if (gameState.action === 'magic_cast' || gameState.action === 'skill_target') {
                        cell.onmouseenter = () => previewAoE(x, y, true);
                        cell.onmouseleave = () => previewAoE(x, y, false);
                    }

                    let entityHtml = '';
                    let objectHtml = '';
                    let trapHtml = '';

                    if (gameState.tempObstacles?.some(obs => obs.x === x && obs.y === y)) {
                        cell.classList.add('bg-red-950', 'border-orange-500', 'border', 'animate-pulse');
                        trapHtml += '<div class="absolute inset-0 flex items-center justify-center text-2xl opacity-60 pointer-events-none z-10">🔥</div>';
                    }
                    if (gameState.tempHazards?.some(haz => haz.x === x && haz.y === y)) {
                        cell.classList.add('bg-yellow-900/40', 'border-yellow-400', 'border-2', 'border-dashed', 'animate-pulse');
                    }

                    // Entities
                    if (player.x === x && player.y === y) {
                        cell.classList.add('player');
                        entityHtml = renderEmoji(player.icon || getPlayerEmoji(), true);
                        if (player.tileColor) {
                            cell.style.backgroundColor = player.tileColor;
                            cell.style.boxShadow = `0 0 10px ${player.tileColor}`;
                            cell.style.borderColor = "rgba(255,255,255,0.5)";
                        }
                        if (player.staticCharge > 0) {
                            entityHtml += `<div class="absolute top-[-5px] right-[-5px] text-[10px] font-bold text-yellow-300 bg-black/80 px-1 rounded z-30 border border-yellow-500">⚡${player.staticCharge}</div>`;
                        }
                        addInfoListeners(cell, player, showPlayerInfo);
                    } else if (gameState.activeDrone?.isAlive() && gameState.activeDrone.x === x && gameState.activeDrone.y === y) {
                        cell.classList.add('ally');
                        entityHtml = renderEmoji('🤖', true);
                    } else if (gameState.npcActiveDrone?.isAlive() && gameState.npcActiveDrone.x === x && gameState.npcActiveDrone.y === y) {
                        cell.classList.add('ally');
                        entityHtml = renderEmoji('🛸', true);
                    } else {
                        const enemy = currentEnemies.find(e => e && e.x === x && e.y === y && e.isAlive());
                        const ally = player.npcAlly;
                        if (enemy) {
                            cell.classList.add('enemy');
                            if (enemy.isBoss) cell.classList.add('coc-boss-aura');
                            let stackHtml = '';
                            if (enemy.statusEffects?.frostbite?.stacks) stackHtml += `<div class="absolute top-[-4px] left-[-4px] text-[10px] font-bold text-cyan-300 bg-black/80 px-1 rounded z-30 border border-cyan-500">❄️${enemy.statusEffects.frostbite.stacks}</div>`;
                            if (enemy.statusEffects?.shredded?.stacks) stackHtml += `<div class="absolute bottom-[16px] left-[-4px] text-[10px] font-bold text-orange-400 bg-black/80 px-1 rounded z-30 border border-orange-500">💔${enemy.statusEffects.shredded.stacks}</div>`;
                            if (enemy.statusEffects?.poisoning?.stacks) stackHtml += `<div class="absolute top-[-4px] right-[-4px] text-[10px] font-bold text-green-300 bg-black/80 px-1 rounded z-30 border border-green-500">🤢${enemy.statusEffects.poisoning.stacks}</div>`;
                            const mark = (enemy.isMarked || enemy.statusEffects?.bow_mark) ? '<span class="absolute top-0 right-1 text-red-500 font-bold text-lg z-20">🎯</span>' : '';
                            entityHtml = `${stackHtml}${mark}<div class="enemy-emoji">${renderEmoji(enemy.speciesData?.emoji || '👾', true)}</div><div class="enemy-hp-bar-bg z-20"><div class="enemy-hp-bar" style="width: ${(enemy.hp / Math.max(1, enemy.maxHp)) * 100}%"></div></div>`;
                            addInfoListeners(cell, enemy, showEnemyInfo);
                        } else if (ally && ally.hp > 0 && !ally.isFled && ally.x === x && ally.y === y) {
                            cell.classList.add('ally');
                            entityHtml = `<div class="ally-emoji coc-entity-idle">${getNpcAllyEmoji(ally)}</div><div class="ally-hp-bar-bg z-20"><div class="ally-hp-bar" style="width: ${(ally.hp / Math.max(1, ally.maxHp)) * 100}%"></div></div>`;
                            addInfoListeners(cell, ally, showAllyInfo);
                        }
                    }

                    // Grid Objects & Hazards
                    const gridObject = gameState.gridObjects.find(o => o && o.x === x && o.y === y);
                    if (gridObject) {
                        if (gridObject.type === 'trap' || gridObject.type === 'hazard') {
                            if (gridObject.subtype === 'unstable_fire') cell.classList.add('unstable-fire');
                            if (gridObject.subtype === 'magma') cell.style.backgroundColor = 'rgba(200, 50, 0, 0.4)';
                            trapHtml = `<div class="absolute inset-0 flex items-center justify-center text-xl opacity-85 pointer-events-none z-10">${gridObject.emoji || '⚠️'}</div>`;
                        } else if (['obstacle', 'terrain', 'totem', 'minion', 'structure'].includes(gridObject.type)) {
                            if (entityHtml) {
                                objectHtml = `<div class="absolute bottom-0 right-0 text-sm opacity-60 z-10 pointer-events-none grayscale">${renderEmoji(gridObject.emoji || 'O')}</div>`;
                            } else {
                                if (gridObject.subtype === 'spritefire') cell.style.boxShadow = "inset 0 0 15px rgba(255, 100, 0, 0.3)";
                                else cell.classList.add(gridObject.type);
                                objectHtml = renderEmoji(gridObject.emoji || 'O');
                            }
                        } else if (gridObject.type === 'portal') {
                            trapHtml = `<div class="absolute inset-0 flex items-center justify-center text-3xl z-10 pointer-events-none filter drop-shadow-[0_0_8px_rgba(168,85,247,1)] animate-pulse">${gridObject.emoji || '🌀'}</div>`;
                        }
                    }

                    cell.innerHTML = trapHtml + objectHtml + entityHtml;
                    cell.addEventListener('click', () => handleCellClick(x, y));
                } else {
                    cell.classList.add('grid-cell-empty');
                }
                gridContainer.appendChild(cell);
            }
        }

        renderBattleActions(template);
        render(template);
        mainView.classList.remove('p-6');
        mainView.classList.add('p-1');
    } catch (e) {
        console.error("Critical Render Crash intercepted:", e);
        isProcessingAction = false;
        gameState.isPlayerTurn = true;
    }
}

function renderBattleActions(template) {
    const actionsContainer = template.getElementById('battle-actions');
    actionsContainer.className = 'grid grid-cols-3 gap-2 justify-items-center w-full max-w-[500px] mx-auto flex-shrink-0';

    if (player.statusEffects.swallowed) {
        actionsContainer.innerHTML = `<button type="button" onclick="struggleSwallow()" class="btn btn-action w-full rounded-full col-span-3 px-4 text-sm">Struggle!</button>`;
    } else if (gameState.isMovementOnlyTurn) {
        actionsContainer.innerHTML = `<button type="button" onclick="battleAction('move')" class="btn btn-primary rounded-full px-3 w-full text-sm col-span-3">Move (Swiftness)</button>`;
    } else {
        const fleeClass = gameState.isDungeon
            ? "btn bg-gray-600 text-gray-400 cursor-not-allowed opacity-50 rounded-full px-3 w-full text-sm"
            : "btn btn-flee rounded-full px-3 w-full text-sm";

        actionsContainer.innerHTML = `
            <button type="button" onclick="battleAction('move')" class="btn btn-primary rounded-full px-3 w-full text-sm">Move</button>
            <button type="button" onclick="battleAction('attack')" class="btn btn-action rounded-full px-3 w-full text-sm">Attack</button>
            <button type="button" onclick="battleAction('magic')" class="btn btn-magic rounded-full px-3 w-full text-sm">Magic</button>
            <button type="button" onclick="battleAction('skills')" class="btn btn-primary rounded-full px-3 w-full text-sm">Skills</button>
            <button type="button" onclick="battleAction('item')" class="btn btn-item rounded-full px-3 w-full text-sm">Item</button>
            <button type="button" onclick="battleAction('flee')" class="${fleeClass}" ${gameState.isDungeon ? 'disabled' : ''}>Flee</button>`;
    }
}

// --- Range Helpers ---
function _getPlayerWeaponRange() {
    const weapon = player.equippedWeapon || WEAPONS['fists'];
    let range = weapon.range || 1;
    if (player.race === 'Pinionfolk' && player.level >= 20) range += 2;
    if (player.statusEffects?.bonus_range) range += player.statusEffects.bonus_range.range;
    if (weapon.class === 'Hammer' && player.isSkillActive('titans_range')) range += 1;
    if (weapon.class === 'Dagger' && player.skillToggles?.['daggershot_rune']) range += 2;
    if (weapon.class === 'Bow' && player.skillToggles?.['precision_training']) range += 2;
    if (weapon.class === 'Thrusting Sword' && player.skillToggles?.['zone_of_death']) range += 1;
    if (weapon.class === 'Reaper' && player.skillToggles?.['force_switch_blade']) range += 1;
    return range;
}

function _getPlayerSpellRange(spellData) {
    let range = player.equippedCatalyst?.range || 3;
    if (spellData.type === 'st') {
        if (player.isSkillActive('spell_sniper')) range += 1;
        if (player.isSkillActive('focused_fire')) range += 1;
    }
    if (spellData.type === 'aoe' && player.isSkillActive('lobbed_fire')) range += 1;
    if (player.race === 'Pinionfolk' && player.level >= 20) range += 2;
    if (player.equippedCatalyst?.effect?.spell_sniper) range = Math.floor(range * (1 + player.equippedCatalyst.effect.spell_sniper));
    if (player.statusEffects?.buff_magic_dust?.rangeIncrease) range += player.statusEffects.buff_magic_dust.rangeIncrease;
    return range;
}

function _getActiveSkillRange(skillId, baseWeaponRange, targetEnemy = null) {
    let range = baseWeaponRange;
    if (skillId === 'misty_step' || skillId === 'thiefs_gambit') return 5;
    if (skillId === 'blink_bolt' || skillId === 'gale_cannon') return 6;
    if (skillId === 'space_rift') return 4;
    if (skillId === 'glacial_ordnance' || skillId === 'sudsy_minefield') return 3;
    if (skillId === 'shield_bash' || skillId === 'the_iron_kiss' || skillId === 'lithic_sovereign') return 1;
    if (skillId === 'flash_point' || skillId === 'gravitational_anchor') return range + 2;
    if (skillId === 'buckler_toss' || skillId === 'michaellas_verdict') return range + 3;
    if (skillId === 'culling_hook') return range + 1;
    if (skillId === 'tomahawk_hurl') return range + 2 + (player.isSkillActive('head_hunters_discipline') ? 1 : 0);
    if (skillId === 'heavy_meteoric_charge') return range + (player.isSkillActive('titans_range') ? 1 : 0);
    if (skillId === 'hoarfrost_haze' || skillId === 'miasma_of_decay') {
        return player.equippedWeapon?.class === 'Bow' ? 2 : (player.equippedWeapon?.range || 1);
    }
    if (skillId === 'tempest_lance') {
        range += 2;
        if (player.isSkillActive('mortal_smite') && player.skillToggles?.['giant_hunt'] &&
            targetEnemy && (targetEnemy.isBoss || targetEnemy.rarityData?.key === 'legendary')) {
            range += 1;
        }
        return range;
    }
    if (['hallowed_barrage', 'crucible_of_bloom', 'flowering_thunderbolt', 'condensed_gale', 'maelstrom_imperative', 'nullity_sphere', 'pyroclastic_geode'].includes(skillId)) {
        return _getPlayerSpellRange({ type: 'st' });
    }
    if (['savage_beast_claw', 'glacial_palm', 'palm_blast', 'avalanche_drop'].includes(skillId)) {
        const armorName = player.equippedArmor?.name || "";
        const isUnarmored = !player.equippedArmor || ["Traveler's Garb", "Traveler's Armor", "Traveler’s Armor"].includes(armorName);
        if (player.skillToggles?.['vacuum_fist'] && player.isSkillActive('way_of_empty_hand') && isUnarmored) range += 2;
    }
    return range;
}

function _isGroundTargetableSkill(skillId) {
    const groundSkills = [
        'misty_step', 'thiefs_gambit', 'flash_point', 'hoarfrost_haze',
        'earth_splitter', 'heavy_meteoric_charge', 'solar_prominence',
        'impact_tremor', 'deadly_dance', 'glacial_ordnance',
        'sudsy_minefield', 'michaellas_verdict', 'lithic_sovereign',
        'miasma_of_decay', 'crucible_of_bloom', 'gale_cannon',
        'maelstrom_imperative', 'space_rift', 'event_horizon', 'pyroclastic_geode'
    ];
    if (groundSkills.includes(skillId)) return true;
    return Boolean(skillId === 'spreadshot' && player.skillToggles?.['barrage'] && player.isSkillActive('longbowmans_volley'));
}

function battleAction(type, actionData = null) {
    if (!player.isAlive()) { checkPlayerDeath(); return; }
    if (!gameState.isPlayerTurn || isProcessingAction) return;

    gameState.pendingTarget = null;
    document.querySelectorAll('.pending-confirmation').forEach(el => el.classList.remove('pending-confirmation'));

    if (type !== 'attack') {
        gameState.comboTarget = null;
        gameState.comboCount = 0;
    }

    if (gameState.isMovementOnlyTurn && type !== 'move') {
        addToLog("You can only Move during a Swiftness turn!", "text-red-400");
        return;
    }

    gameState.action = type;
    document.querySelectorAll('.grid-cell').forEach(c =>
        c.classList.remove('walkable', 'attackable', 'magic-attackable', 'splash-targetable', 'item-attackable')
    );

    switch (type) {
        case 'move':
            renderBattleGrid(true);
            break;

        // Fixed: restored missing `case 'attack'` so clicking Attack highlights targets instead of cancelling
        case 'attack':
            addToLog("Select a target to attack.", "text-orange-300");
            renderBattleGrid(true, 'attack');
            break;

        case 'magic':
            renderBattle('magic');
            break;

        case 'magic_select': {
            const spellData = SPELLS[actionData];
            if (!spellData) return;
            if (spellData.type === 'support') {
                castSpell(actionData, -2);
            } else {
                gameState.spellToCast = actionData;
                gameState.action = 'magic_cast';
                addToLog(spellData.element === 'healing' ? "Select a target (Self or Ally)..." : "Select a target...", spellData.element === 'healing' ? "text-green-300" : "text-cyan-300");
                renderBattleGrid(true, 'magic');
            }
            break;
        }

        case 'item':
            renderBattle('item');
            break;

        case 'item_select': {
            const itemKey = actionData.itemKey;
            const itemDetails = ITEMS[itemKey];
            if (!itemDetails) { gameState.action = null; return; }

            const friendlyTypes = ['healing', 'mana_restore', 'buff', 'cleanse', 'cleanse_specific'];
            const hasLivingAlly = Boolean(player.npcAlly && player.npcAlly.hp > 0 && !player.npcAlly.isFled && player.npcAlly.x !== -1);

            if (['debuff_apply', 'debuff_special', 'enchant', 'trap'].includes(itemDetails.type)) {
                gameState.action = 'item_target';
                gameState.itemToUse = itemKey;
                addToLog(`Select a target for ${itemDetails.name}.`, 'text-yellow-400');
                renderBattleGrid(true, 'item');
            } else if (friendlyTypes.includes(itemDetails.type) && hasLivingAlly) {
                gameState.action = 'item_target';
                gameState.itemToUse = itemKey;
                addToLog(`Select yourself or your adjacent ally to use ${itemDetails.name}.`, 'text-green-300');
                renderBattleGrid(true, 'item');
            } else {
                useItem(itemKey, true);
                gameState.action = null;
            }
            break;
        }

        case 'flee':
            if (gameState.isDungeon) {
                addToLog("The dungeon doors are sealed. You must fight or die.", "text-red-500 font-bold");
                gameState.action = null;
                return;
            }
            if (player.statusEffects.buff_final_horizon || player.statusEffects.buff_ingrain || player.statusEffects.buff_mother_nature) {
                addToLog("You cannot flee right now!", "text-red-500 font-bold");
                gameState.action = null;
                return;
            }
            gameState.isPlayerTurn = false;
            if (player.statusEffects.buff_voidwalker || player.rollForEffect(0.8, 'Flee')) {
                addToLog("You successfully escaped!", 'text-green-400');
                restoreDefaultAffinities();
                if (preTrainingState !== null) endTraining();
                else setTimeout(() => endBiomeRun('flee'), 500);
            } else {
                addToLog("You failed to escape!", 'text-red-400');
                finalizePlayerAction();
            }
            break;

        case 'skills':
            renderBattle('skills');
            break;

        case 'use_skill': {
            const skillId = actionData;
            const skillNode = SKILL_TREE[skillId];
            if (!skillNode) return;

            const reqCheck = checkSkillRequirements(skillId);
            if (!reqCheck.allowed) {
                addToLog(`Requires ${reqCheck.required}!`, "text-red-400");
                return;
            }

            const selfCastSkills = [
                'aqueous_aegis', 'gore_crazed_howl', 'last_stand', 'sanctuary_of_zenith',
                'banquet_of_einherjar', 'terrestrial_rejection', 'valkyrie_of_flame',
                'self_flagellation', 'aspect_of_tempest', 'hallowed_ground', 'flash_of_flurry', 'event_horizon'
            ];

            if (selfCastSkills.includes(skillId)) {
                if (skillId === 'aqueous_aegis' && player.statusEffects?.cd_aqueous_aegis) {
                    addToLog(`Aqueous Aegis is on cooldown (${player.statusEffects.cd_aqueous_aegis.duration} turn(s) left).`, "text-red-400");
                    return;
                }
                const cost = skillNode.effect?.cost || 0;
                if (cost > 0 && player.mp < cost) {
                    addToLog("Not enough MP!", "text-red-400");
                    return;
                }
                isProcessingAction = true;
                gameState.action = null;
                executeActiveSkill(skillId, player);
                return;
            }

            if (skillNode.type === 'toggle') {
                const toggleKey = skillNode.effect.toggle;
                if (toggleKey === 'lockdown' && (!player.equippedShield?.blockChance || player.equippedShield.blockChance <= 0)) {
                    addToLog("Immovable Object requires a Greatshield!", "text-red-400");
                    return;
                }
                if (toggleKey === 'world_turtle_formation' && !player.skillToggles[toggleKey]) {
                    if (!player.skillToggles['phalanx_formation'] || !player.skillToggles['giant_hunt']) {
                        addToLog("Aspidochelone Stance requires Iron Bastion and Behemoth Stalker!", "text-red-400");
                        return;
                    }
                }

                // Single toggle flip (fixed double-toggle bug on crucible_of_the_beast)
                player.skillToggles[toggleKey] = !player.skillToggles[toggleKey];

                // Mutually exclusive AoE stance guard (Singularity vs. Bombardment)
                if (toggleKey === 'singularity' && player.skillToggles['singularity'] && player.skillToggles['rain_of_ruin']) {
                    player.skillToggles['rain_of_ruin'] = false;
                    addToLog("Bombardment deactivated (Mutually exclusive with Unstable Concentration).", "text-yellow-300");
                } else if (toggleKey === 'rain_of_ruin' && player.skillToggles['rain_of_ruin'] && player.skillToggles['singularity']) {
                    player.skillToggles['singularity'] = false;
                    addToLog("Unstable Concentration deactivated (Mutually exclusive with Bombardment).", "text-yellow-300");
                }

                if (toggleKey === 'crucible_of_the_beast') {
                    if (player.skillToggles[toggleKey]) {
                        player.statusEffects.buff_crucible_beast = { name: "Beast Form", type: 'buff', duration: Infinity, defMult: 1.10, icon: '🐺' };
                        addToLog("You unleash the beast within!", "text-green-400 font-bold");
                    } else {
                        delete player.statusEffects.buff_crucible_beast;
                        addToLog("You suppress the primal urge.", "text-gray-400");
                    }
                } else {
                    addToLog(`${skillNode.name} is now ${player.skillToggles[toggleKey] ? 'Active' : 'Inactive'}.`, "text-yellow-300");
                }

                if ((toggleKey === 'phalanx_formation' || toggleKey === 'giant_hunt') && !player.skillToggles[toggleKey]) {
                    if (player.skillToggles['world_turtle_formation']) {
                        player.skillToggles['world_turtle_formation'] = false;
                        addToLog("Aspidochelone Stance collapsed.", "text-yellow-300");
                    }
                }

                renderBattle('skills');
                updateStatsView();
                saveGame();
                return;
            }

            if (skillNode.type === 'active') {
                const cost = skillNode.effect?.cost || 0;
                if (cost > 0 && player.mp < cost) {
                    addToLog("Not enough MP!", "text-red-400");
                    return;
                }
                gameState.currentActiveSkill = skillId;
                gameState.action = 'skill_target';
                addToLog(`Select a target for ${skillNode.name}.`, "text-cyan-300");
                renderBattleGrid(true, 'skill');
            }
            break;
        }

        case 'signature_ability': {
            const ability = player.signatureAbilityData;
            if (!ability) { gameState.action = null; return; }

            if (ability.type === 'signature') {
                if (player.signatureAbilityUsed) { addToLog(`${ability.name} has already been used this encounter!`, 'text-red-400'); gameState.action = null; return; }
                if (player.mp < ability.cost) { addToLog(`Not enough MP to use ${ability.name}!`, 'text-blue-400'); gameState.action = null; return; }
                if (player.skillToggles?.['void_trance'] && ability.cost > 0) { addToLog("Cannot use MP abilities while Meditating!", "text-purple-400"); gameState.action = null; return; }

                if (player._classKey === 'ranger') {
                    addToLog("Select a target to mark.", 'text-yellow-400');
                    gameState.action = 'mark_target';
                    renderBattleGrid(true, 'mark');
                    return;
                }

                if (player._classKey === 'cleric' && (!player.equippedCatalyst || player.equippedCatalyst.name === 'None')) {
                    addToLog("Holy Blessings requires a catalyst!", 'text-red-400');
                    gameState.action = null;
                    return;
                }

                if (player._classKey === 'cook') {
                    renderOnFieldCookingUI();
                    return;
                }

                player.mp -= ability.cost;
                player.signatureAbilityUsed = true;
                updateStatsView();
                addToLog(`You activate ${ability.name}!`, 'text-yellow-300 font-bold');

                if (player._classKey === 'barbarian') {
                    player.statusEffects.buff_enrage = { duration: ability.duration };
                    addToLog("You fly into a rage!", 'text-red-500');
                } else if (player._classKey === 'artificer') {
                    // Fixed: spawns player's activeDrone instead of npcActiveDrone
                    spawnDrone(player, false);
                } else if (player._classKey === 'cleric') {
                    const diceCount = Math.min(7, 3 + Math.floor(player.level / 10) + (player.equippedCatalyst?.effect?.spell_amp || 0));
                    const healAmount = rollDice(diceCount, 8, 'Holy Blessings Heal').total;
                    player.hp = Math.min(player.maxHp, player.hp + healAmount);
                    addToLog(`Divine light heals for <span class="font-bold text-green-400">${healAmount}</span> HP!`, 'text-yellow-200');
                    CLEANSABLE_DEBUFFS.forEach(k => delete player.statusEffects[k]);
                    updateStatsView();
                }

                gameState.isPlayerTurn = false;
                gameState.action = null;
                finalizePlayerAction();
            } else if (ability.type === 'toggle') {
                if (player._classKey === 'magus' && ability.modes) {
                    player.activeModeIndex = (player.activeModeIndex + 1 >= ability.modes.length) ? -1 : player.activeModeIndex + 1;
                    const modeName = player.activeModeIndex > -1 ? ability.modes[player.activeModeIndex] : "Off";
                    addToLog(`Arcane Mode: ${modeName}`, 'text-yellow-300');
                } else if (player._classKey === 'paladin' && !player.signatureAbilityToggleActive && (!player.equippedCatalyst || player.equippedCatalyst.name === 'None')) {
                    addToLog("Divine Smite requires a catalyst!", 'text-red-400');
                } else {
                    player.signatureAbilityToggleActive = !player.signatureAbilityToggleActive;
                    addToLog(`${ability.name} ${player.signatureAbilityToggleActive ? 'activated!' : 'deactivated.'}`, 'text-yellow-300');
                }
                gameState.action = null;
                renderBattleGrid();
            }
            break;
        }

        default:
            gameState.action = null;
    }
}

function handleCellClick(x, y) {
    if (ignoreNextClick) { ignoreNextClick = false; return; }
    if (!gameState.isPlayerTurn || isProcessingAction) return;

    // Mobile double-tap confirmation
    if (window.innerWidth <= 768 && gameState.action) {
        if (!gameState.pendingTarget || gameState.pendingTarget.x !== x || gameState.pendingTarget.y !== y) {
            gameState.pendingTarget = { x, y };
            document.querySelectorAll('.pending-confirmation').forEach(el => el.classList.remove('pending-confirmation'));
            document.querySelector(`.grid-cell[data-x="${x}"][data-y="${y}"]`)?.classList.add('pending-confirmation');
            return;
        }
        gameState.pendingTarget = null;
        document.querySelectorAll('.pending-confirmation').forEach(el => el.classList.remove('pending-confirmation'));
    }

    const clickedEnemy = currentEnemies.find(e => e.x === x && e.y === y && e.isAlive());
    const clickedObstacle = gameState.gridObjects.find(o => o.x === x && o.y === y && o.type === 'obstacle');
    const clickedAlly = (player.npcAlly?.hp > 0 && !player.npcAlly.isFled && player.npcAlly.x === x && player.npcAlly.y === y) ? player.npcAlly : null;

    if (gameState.action === 'move') {
        if (x === player.x && y === player.y) {
            addToLog("You hold your ground.", "text-gray-400");
            gameState.action = null;
            gameState.isPlayerTurn = false;
            finalizePlayerAction();
            return;
        }
        const dist = Math.abs(player.x - x) + Math.abs(player.y - y);
        let maxDist = player.getMovementSpeed();
        if (player.statusEffects.drenched && player.isSkillActive('crashing_wake')) maxDist = Math.max(1, Math.floor(maxDist / 2));
        if (dist > maxDist) { addToLog("Too far!", "text-red-400"); return; }

        isProcessingAction = true;
        gameState.action = null;
        movePlayer(x, y);
        return;
    }

    if (gameState.action === 'attack') {
        const range = _getPlayerWeaponRange();
        const dist = Math.abs(player.x - x) + Math.abs(player.y - y);
        if (dist > range) { addToLog("Target out of range!", "text-red-400"); return; }

        if (clickedEnemy) {
            isProcessingAction = true;
            gameState.action = null;
            performAttack(currentEnemies.indexOf(clickedEnemy));
        } else if (clickedObstacle) {
            isProcessingAction = true;
            gameState.action = null;
            performAttackOnObstacle(clickedObstacle);
        } else {
            addToLog("Select a valid target.", "text-gray-400");
        }
        return;
    }

    if (gameState.action === 'magic_cast') {
        const spellData = SPELLS[gameState.spellToCast];
        if (!spellData) return;

        if (spellData.type === 'aoe') {
            isProcessingAction = true;
            castSpell(gameState.spellToCast, { x, y });
        } else if (clickedEnemy) {
            isProcessingAction = true;
            castSpell(gameState.spellToCast, currentEnemies.indexOf(clickedEnemy));
        } else if (clickedAlly && spellData.element === 'healing') {
            isProcessingAction = true;
            castSpell(gameState.spellToCast, -1);
        } else if (x === player.x && y === player.y && spellData.element === 'healing') {
            isProcessingAction = true;
            castSpell(gameState.spellToCast, -2);
        } else {
            gameState.action = null;
            gameState.spellToCast = null;
            renderBattleGrid();
            addToLog("Casting cancelled.", "text-gray-400");
        }
        return;
    }

    if (gameState.action === 'skill_target') {
        const skillId = gameState.currentActiveSkill;
        const range = _getActiveSkillRange(skillId, _getPlayerWeaponRange(), clickedEnemy);
        const dist = Math.abs(player.x - x) + Math.abs(player.y - y);
        if (dist > range) { addToLog("Target out of range!", "text-red-400"); return; }

        if (_isGroundTargetableSkill(skillId)) {
            if (['misty_step', 'thiefs_gambit'].includes(skillId) && isCellBlocked(x, y, false, _isPlayerFlying())) {
                addToLog("Cannot target blocked terrain.", "text-red-400");
                return;
            }
            isProcessingAction = true;
            const targetArg = clickedEnemy || { x, y };
            executeActiveSkill(skillId, targetArg);

            if (!(skillId === 'space_rift' && player.tempRiftEntrance)) {
                gameState.action = null;
                gameState.currentActiveSkill = null;
            }
            return;
        }

        if (clickedEnemy) {
            isProcessingAction = true;
            gameState.action = null;
            gameState.currentActiveSkill = null;
            executeActiveSkill(skillId, clickedEnemy);
        } else {
            addToLog("Invalid target for this skill.", "text-gray-400");
        }
        return;
    }

    if (gameState.action === 'item_target') {
        const itemKey = gameState.itemToUse;
        const details = ITEMS[itemKey];
        if (!details) return;

        if (details.type === 'trap') {
            isProcessingAction = true;
            if (!useItem(itemKey, true, { x, y })) {
                isProcessingAction = false;
            } else {
                gameState.action = null;
                gameState.itemToUse = null;
            }
            return;
        }
        if (clickedEnemy && ['debuff_apply', 'debuff_special', 'enchant'].includes(details.type)) {
            const dist = Math.abs(player.x - x) + Math.abs(player.y - y);
            if (dist > (details.range || 4)) {
                addToLog("Target out of item range!", "text-red-400");
                return;
            }
            isProcessingAction = true;
            gameState.action = null;
            gameState.itemToUse = null;
            useItem(itemKey, true, currentEnemies.indexOf(clickedEnemy));
        } else if (x === player.x && y === player.y && ['healing', 'mana_restore', 'buff', 'cleanse', 'cleanse_specific'].includes(details.type)) {
            isProcessingAction = true;
            gameState.action = null;
            gameState.itemToUse = null;
            useItem(itemKey, true, null);
        } else if (clickedAlly && ['healing', 'mana_restore', 'buff', 'cleanse', 'cleanse_specific'].includes(details.type)) {
            const dist = Math.abs(player.x - x) + Math.abs(player.y - y);
            if (dist > 1) {
                addToLog("You must stand adjacent to your ally to use that item on them!", "text-red-400");
                return;
            }
            isProcessingAction = true;
            gameState.action = null;
            gameState.itemToUse = null;
            useItem(itemKey, true, -1);
        } else {
            gameState.action = null;
            gameState.itemToUse = null;
            renderBattleGrid();
            addToLog("Item use cancelled.", "text-gray-400");
        }
        return;
    }

    if (gameState.action === 'mark_target') {
        if (clickedEnemy) {
            isProcessingAction = true;
            gameState.action = null;
            player.mp -= player.signatureAbilityData.cost;
            player.signatureAbilityUsed = true;
            updateStatsView();
            gameState.markedTarget = clickedEnemy;
            clickedEnemy.isMarked = true;
            addToLog(`You mark ${clickedEnemy.name} as your prey!`, 'text-yellow-400');
            renderBattleGrid();
            gameState.isPlayerTurn = false;
            finalizePlayerAction();
        } else {
            gameState.action = null;
            isProcessingAction = false;
            renderBattleGrid();
            addToLog("Mark cancelled.", "text-gray-400");
        }
    }
}

/**
 * Shared slider modal for variable-MP channeled skills (Hallowed Barrage & Unending Flow).
 */
function renderVariableCostInput(skillName, mpPerUnit, unitName, target, callback, maxMpCap = 200) {
    const cap = Math.min(player.mp, maxMpCap);
    if (cap < mpPerUnit) {
        addToLog(`Not enough MP (Min ${mpPerUnit}).`, "text-red-400");
        isProcessingAction = false;
        return;
    }

    const modalId = 'variable-cost-modal';
    document.getElementById(modalId)?.remove();

    const overlay = document.createElement('div');
    overlay.id = modalId;
    overlay.className = 'fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-4';
    const initialUnits = Math.floor(cap / mpPerUnit);

    overlay.innerHTML = `
        <div class="bg-slate-900 border-2 border-yellow-500 rounded-lg p-6 max-w-sm w-full text-center shadow-[0_0_20px_rgba(234,179,8,0.3)]">
            <h3 class="font-medieval text-2xl text-yellow-300 mb-2 title-glow">${skillName}</h3>
            <p class="text-gray-400 text-sm mb-6">Channel your energy.<br>(${mpPerUnit} MP = 1 ${unitName})</p>
            <div class="mb-6">
                <input type="range" id="var-slider" min="${mpPerUnit}" max="${cap}" step="${mpPerUnit}" value="${cap}"
                       class="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-yellow-400">
                <div class="flex justify-between mt-2 font-bold">
                    <span class="text-blue-400"><span id="var-cost">${cap}</span> MP</span>
                    <span class="text-red-400"><span id="var-units">${initialUnits}</span> ${unitName}s</span>
                </div>
            </div>
            <div class="flex gap-4 justify-center">
                <button type="button" id="var-cancel" class="btn btn-secondary px-4 py-2">Cancel</button>
                <button type="button" id="var-confirm" class="btn btn-primary px-4 py-2 bg-yellow-700 hover:bg-yellow-600 border-yellow-800">Unleash</button>
            </div>
        </div>`;

    document.body.appendChild(overlay);
    const slider = overlay.querySelector('#var-slider');
    const costDisplay = overlay.querySelector('#var-cost');
    const unitsDisplay = overlay.querySelector('#var-units');

    slider.oninput = () => {
        const val = parseInt(slider.value, 10);
        costDisplay.textContent = val;
        unitsDisplay.textContent = Math.floor(val / mpPerUnit);
    };

    overlay.querySelector('#var-cancel').onclick = () => {
        overlay.remove();
        isProcessingAction = false;
    };

    overlay.querySelector('#var-confirm').onclick = () => {
        const finalCost = parseInt(slider.value, 10);
        overlay.remove();
        isProcessingAction = true;
        callback(finalCost);
    };
}

function renderUnendingFlowInput(target) {
    renderVariableCostInput("Unending Flow", 20, "Strike", target, (selectedCost) => {
        executeActiveSkill('eternal_dance', target, selectedCost);
        gameState.action = null;
        gameState.currentActiveSkill = null;
    });
}