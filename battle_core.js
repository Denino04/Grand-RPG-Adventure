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
// SECTION 2: SKILL REQUIREMENTS, SCALING & COMBAT FORMULAS
// =============================================================================

/**
 * Checks whether `entity` meets the weapon, armor, catalyst, or elemental
 * requirements to use or benefit from `skillId`.
 */
function checkSkillRequirements(skillId, entity = player) {
    if (!entity || typeof SKILL_TREE === 'undefined' || !SKILL_TREE[skillId]) {
        return { allowed: true, required: '' };
    }

    const skill = SKILL_TREE[skillId];
    const weapon = entity.equippedWeapon || WEAPONS['fists'];
    const armor = entity.equippedArmor || ARMOR['travelers_garb'];
    const shield = entity.equippedShield || SHIELDS['no_shield'];

    const isArmorOrShieldSkill = Boolean(
        skill.armorReq ||
        ['shield_bash', 'buckler_toss'].includes(skill.effect?.action) ||
        ['lockdown', 'mana_steel_aura'].includes(skill.effect?.toggle)
    );

    if (!isArmorOrShieldSkill) {
        if ((skill.branch === 'Strength' || skill.branch === 'Might') && !STR_WEAPONS.includes(weapon.class)) {
            return { allowed: false, required: 'Heavy Weapon (Fist, Longsword, Axe, Hammer, Lance)' };
        }
        if ((skill.branch === 'Dexterity' || skill.branch === 'Finesse') && !DEX_WEAPONS.includes(weapon.class)) {
            return { allowed: false, required: 'Swift Weapon (Dagger, Rapier, Curved Sword, Reaper, Bow)' };
        }
    }

    if (skill.weaponReq && weapon.class !== skill.weaponReq) {
        return { allowed: false, required: `${skill.weaponReq}` };
    }

    if (skill.armorReq) {
        const armorKey = armor.key || findKeyByInstance(ARMOR, armor) || 'travelers_garb';
        const currentType = ARMOR_TYPE_MAP[armorKey] || (armor.metallic ? 'Heavy' : 'Light');
        if (currentType !== skill.armorReq) {
            return { allowed: false, required: `${skill.armorReq} Armor` };
        }
    }

    if (skill.elementReq && skill.elementReq !== 'none') {
        const req = skill.elementReq.toLowerCase();
        const activeElements = [];
        if (entity.weaponElement) activeElements.push(entity.weaponElement);
        if (weapon.element) activeElements.push(weapon.element);
        if (weapon.damageType && weapon.damageType !== 'physical') activeElements.push(weapon.damageType);
        if (entity.armorElement) activeElements.push(entity.armorElement);
        if (entity.shieldElement) activeElements.push(entity.shieldElement);
        if (armor.element) activeElements.push(armor.element);
        if (shield.element) activeElements.push(shield.element);

        // Allow pure casters who know a spell of the matching element to satisfy elemental branches
        if (entity.spells) {
            Object.keys(entity.spells).forEach(sk => {
                const spEl = SPELLS[sk]?.element;
                if (spEl && spEl !== 'none' && spEl !== 'healing') activeElements.push(spEl);
            });
        }

        const elemList = ['fire', 'water', 'earth', 'wind', 'lightning', 'nature', 'light', 'void'];
        const hasMatch = req === 'elemental'
            ? activeElements.some(el => elemList.includes(el) || el === 'all')
            : (activeElements.includes(req) || activeElements.includes('all'));

        if (!hasMatch) {
            return { allowed: false, required: `${capitalize(req)} Affinity / Gear / Spell` };
        }
    }

    return { allowed: true, required: '' };
}

/**
 * Returns the effective `[diceCount, diceSides]` for a weapon after applying
 * Dwarf Lv20+, Constellation die-step passives, Whetstone, and Elementals Lv20+.
 */
function getEffectiveWeaponDice(weapon, entity = player) {
    if (!weapon || !Array.isArray(weapon.damage)) return [1, 4];
    const prog = typeof DICE_PROGRESSION !== 'undefined' ? DICE_PROGRESSION : [1, 2, 4, 6, 8, 10, 12, 16, 20];
    let count = weapon.damage[0];
    let sides = weapon.damage[1];

    const stepUp = (steps = 1, maxSide = 20) => {
        let idx = prog.indexOf(sides);
        if (idx === -1) return;
        const targetIdx = Math.min(prog.length - 1, idx + steps);
        const candidate = prog[targetIdx];
        if (candidate <= maxSide) sides = candidate;
    };

    if (entity) {
        if (entity.race === 'Dwarf' && entity.level >= 20 && (sides === 6 || sides === 8)) {
            stepUp(1, 20);
        }
        if (entity.isSkillActive?.('weapon_mastery_str') && STR_WEAPONS.includes(weapon.class)) {
            stepUp(1, 20);
        }
        if (entity.isSkillActive?.('weapon_mastery_dex') && DEX_WEAPONS.includes(weapon.class)) {
            stepUp(1, 20);
        }
        if (entity.isSkillActive?.('quality_whetstone') && weapon.class === 'Longsword') {
            stepUp(1, 20);
        }
        if (entity.isSkillActive?.('high_quality_hammer') && entity.isSkillActive?.('dwarven_battle_arts') && weapon.class === 'Hammer') {
            stepUp(1, 20);
        }
        if (entity.statusEffects?.buff_whetstone?.diceStepUp && sides < 12) {
            stepUp(1, 12);
        }
        if (entity.race === 'Elementals' && entity.level >= 20 && entity.elementalAffinity && entity.weaponElement === entity.elementalAffinity) {
            count += 1;
        }
    }

    return [count, sides];
}

/**
 * Calculates final MP cost for casting `spellKey` after all discounts and stance multipliers.
 */
function calculateEffectiveSpellCost(spellKey) {
    const spellData = SPELLS[spellKey];
    const pSpell = player?.spells?.[spellKey];
    if (!spellData || !pSpell) return 0;

    const tierIndex = Math.max(0, (pSpell.tier || 1) - 1);
    const spell = spellData.tiers[tierIndex] || spellData.tiers[0];
    let cost = spell.cost || 0;

    // Flat gear discounts
    const catalyst = player.equippedCatalyst;
    if (catalyst?.effect?.mana_discount) cost = Math.max(1, cost - catalyst.effect.mana_discount);
    if (player.equippedArmor?.effect?.mana_discount_flat) cost = Math.max(1, cost - player.equippedArmor.effect.mana_discount_flat);

    // Percentage Mana Control reductions (cumulative up to -30%)
    let pctDiscount = 0;
    if (player.isSkillActive('mana_control')) pctDiscount += 0.05;
    if (player.isSkillActive('higher_mana_control')) pctDiscount += 0.10;
    if (player.isSkillActive('innate_manipulation')) pctDiscount += 0.15;
    if (pctDiscount > 0) cost = Math.max(1, Math.floor(cost * (1 - pctDiscount)));

    // Stance & Class Multipliers
    if (spellData.type === 'aoe') {
        if (player.isSkillActive('siege_protocol')) cost = Math.ceil(cost * 1.10);
        if (player.skillToggles?.['rain_of_ruin']) cost = Math.ceil(cost * 1.50);
        if (player.skillToggles?.['singularity']) cost = Math.ceil(cost * 2.00);
    } else if (spellData.type === 'st') {
        if (player.skillToggles?.['power_blast']) cost = Math.ceil(cost * 1.50);
        if (player.skillToggles?.['mana_barrage']) cost = Math.ceil(cost * 1.50);
        if (player.skillToggles?.['aetheric_lance']) cost += 10;
    }

    if (spellData.element === 'void' && player.skillToggles?.['oblivions_hunger']) cost = Math.ceil(cost * 1.25);
    if (player.skillToggles?.['mana_overload']) cost = Math.ceil(cost * 2.00);
    if (player._classKey === 'magus' && player.activeModeIndex > -1 && spellData.type !== 'support') cost = Math.ceil(cost * 1.30);
    if (player._classKey === 'warlock' && player.signatureAbilityToggleActive) cost = Math.ceil(cost * 1.25);
    if (player.statusEffects?.magic_dampen) cost = Math.ceil(cost * 2.00);

    return Math.max(1, Math.floor(cost));
}

function applyElementalMastery(damage, element, calcLog = null) {
    if (!element || element === 'none' || element === 'physical') return damage;
    let mult = 1.0;
    if (['fire', 'water', 'earth', 'wind'].includes(element) && player.isSkillActive('classical_understanding')) mult += 0.10;
    if (['lightning', 'nature'].includes(element) && player.isSkillActive('natural_study')) mult += 0.10;
    if (['light', 'void'].includes(element) && player.isSkillActive('paradox_research')) mult += 0.10;

    if (mult > 1.0) {
        damage = Math.floor(damage * mult);
        if (calcLog?.steps) calcLog.steps.push({ description: 'Elemental Mastery', value: `x${mult.toFixed(2)}`, result: damage });
    }
    return damage;
}

function applyVoltaicMomentum(damage, element, calcLog = null) {
    if (element === 'lightning' && player.staticCharge > 0) {
        const bonus = player.staticCharge * 0.10;
        damage = Math.floor(damage * (1 + bonus));
        if (calcLog?.steps) calcLog.steps.push({ description: `Voltaic Momentum (x${player.staticCharge})`, value: `+${Math.round(bonus * 100)}%`, result: damage });
        addToLog(`⚡ Static Charge discharges (+${Math.round(bonus * 100)}% Lightning Dmg)!`, 'text-yellow-300 text-xs');
        player.staticCharge = 0;
    }
    return damage;
}

function applyPrismaticConvergence(damage, element, calcLog = null) {
    if (!element || ['none', 'physical', 'healing'].includes(element)) return damage;
    if (!player.isSkillActive('elemental_ignition')) return damage;

    player.encounterFlags = player.encounterFlags || {};
    player.encounterFlags.usedElements = player.encounterFlags.usedElements || {};
    if (!player.encounterFlags.usedElements[element]) {
        player.encounterFlags.usedElements[element] = true;
        damage = Math.floor(damage * 1.10);
        if (calcLog?.steps) calcLog.steps.push({ description: 'Prismatic Convergence', value: 'x1.10', result: damage });
    }
    return damage;
}

function getSecondaryChance(rarity) {
    const map = { Broken: 0.10, Common: 0.10, Uncommon: 0.15, Rare: 0.20, Epic: 0.25, Legendary: 0.30 };
    return map[rarity] || 0.10;
}

function getLifestealPercentage(rarity) {
    const map = { Broken: 0.05, Common: 0.05, Uncommon: 0.10, Rare: 0.15, Epic: 0.20, Legendary: 0.25 };
    return map[rarity] || 0.05;
}

function getChainTarget(originEntity, maxRange = 3, excludeEntity = null) {
    if (!originEntity) return null;
    const candidates = currentEnemies.filter(e =>
        e && e.isAlive() && e !== excludeEntity && e !== originEntity &&
        (Math.abs(e.x - originEntity.x) + Math.abs(e.y - originEntity.y)) <= maxRange
    );
    if (candidates.length === 0) return null;
    candidates.sort((a, b) =>
        (Math.abs(a.x - originEntity.x) + Math.abs(a.y - originEntity.y)) -
        (Math.abs(b.x - originEntity.x) + Math.abs(b.y - originEntity.y))
    );
    return candidates[0];
}

// =============================================================================
// SECTION 3: GRID COLLISION, KNOCKBACK, HAZARDS, PORTALS & AURAS
// =============================================================================

/**
 * Checks whether tile `(x, y)` is blocked for landing or spawning.
 * Entity collision is ALWAYS enforced when `ignoreEntities === false` so flying
 * or phasing units can never stack on top of another unit.
 */
function isCellBlocked(x, y, ignoreEntities = false, isFlying = false) {
    if (x < 0 || x >= gameState.gridWidth || y < 0 || y >= gameState.gridHeight) return true;
    if (!gameState.gridLayout || gameState.gridLayout[y * gameState.gridWidth + x] !== 1) return true;

    if (!ignoreEntities) {
        if (player && player.x === x && player.y === y) return true;
        if (player?.npcAlly && player.npcAlly.hp > 0 && !player.npcAlly.isFled && player.npcAlly.x === x && player.npcAlly.y === y) return true;
        if (gameState.activeDrone?.isAlive() && gameState.activeDrone.x === x && gameState.activeDrone.y === y) return true;
        if (gameState.npcActiveDrone?.isAlive() && gameState.npcActiveDrone.x === x && gameState.npcActiveDrone.y === y) return true;
        if (currentEnemies.some(e => e && e.isAlive() && e.x === x && e.y === y)) return true;
    }

    if (!isFlying) {
        if (gameState.gridObjects?.some(o => o.x === x && o.y === y && ['obstacle', 'terrain', 'totem'].includes(o.type))) return true;
        if (gameState.tempObstacles?.some(obs => obs.x === x && obs.y === y)) return true;
    }

    return false;
}

async function applyKnockback(target, source, distance = 1) {
    if (!target || !source || !target.isAlive?.()) return;
    if (target.speciesData?.status_immunities?.includes('knockback')) {
        addToLog(`${target.name} is immune to knockback!`, 'text-gray-400 text-xs');
        return;
    }
    if (target === player && (
        player.skillToggles?.['lockdown'] ||
        (player.skillToggles?.['gravimetric_ascension'] && player.skillToggles?.['geomantic_polarity'])
    )) {
        addToLog('You stand immovable against the knockback!', 'text-yellow-300 text-xs');
        return;
    }

    const dx = Math.sign(target.x - source.x);
    const dy = Math.sign(target.y - source.y);
    if (dx === 0 && dy === 0) return;

    const isFlying = target === player ? _isPlayerFlying() : (target.movement?.type === 'flying');
    for (let i = 0; i < distance; i++) {
        const nx = target.x + dx;
        const ny = target.y + dy;

        const outOfBounds = nx < 0 || nx >= gameState.gridWidth || ny < 0 || ny >= gameState.gridHeight ||
            gameState.gridLayout[ny * gameState.gridWidth + nx] !== 1;
        const hitObstacle = gameState.gridObjects?.some(o => o.x === nx && o.y === ny && ['obstacle', 'totem'].includes(o.type));

        if (outOfBounds || hitObstacle) {
            const wallDmg = rollDice(1, 6, 'Wall Collision').total;
            target.takeDamage(wallDmg, { ignore_defense: true, undodgeable: true });
            addToLog(`${target.name} slams into a barrier for ${wallDmg} damage!`, 'text-orange-400 text-xs');
            break;
        }

        const otherUnit = currentEnemies.find(e => e !== target && e.isAlive() && e.x === nx && e.y === ny) ||
            (player !== target && player.x === nx && player.y === ny ? player : null);
        if (otherUnit) {
            const colDmg = rollDice(1, 4, 'Unit Collision').total;
            target.takeDamage(colDmg, { ignore_defense: true, undodgeable: true });
            otherUnit.takeDamage(colDmg, { ignore_defense: true, undodgeable: true });
            addToLog(`${target.name} collides with ${otherUnit.name} (${colDmg} dmg)!`, 'text-orange-300 text-xs');
            break;
        }

        if (isCellBlocked(nx, ny, false, isFlying)) break;

        target.x = nx;
        target.y = ny;
        renderBattleGrid();
        await new Promise(r => setTimeout(r, 110));
    }
}

async function triggerSlipstreamKnockback(originX, originY) {
    const adj = currentEnemies.filter(e =>
        e.isAlive() && Math.abs(e.x - originX) <= 1 && Math.abs(e.y - originY) <= 1 && !(e.x === originX && e.y === originY)
    );
    for (const enemy of adj) {
        await applyKnockback(enemy, { x: originX, y: originY }, 1);
    }
}

function spawnJaggedEarthPattern(center, pattern = 'single') {
    if (!center || !player.isSkillActive('geodesic_fracture')) return;
    const coords = [];
    if (pattern === 'single') {
        coords.push({ x: center.x, y: center.y });
    } else if (pattern === 'ring' || pattern === '3x3') {
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (pattern === 'ring' && dx === 0 && dy === 0) continue;
                coords.push({ x: center.x + dx, y: center.y + dy });
            }
        }
    }

    coords.forEach(pt => {
        if (pt.x < 0 || pt.x >= gameState.gridWidth || pt.y < 0 || pt.y >= gameState.gridHeight) return;
        if (gameState.gridLayout[pt.y * gameState.gridWidth + pt.x] !== 1) return;
        if (gameState.gridObjects.some(o => o.x === pt.x && o.y === pt.y && ['obstacle', 'terrain', 'totem'].includes(o.type))) return;
        const existing = gameState.gridObjects.findIndex(o => o.x === pt.x && o.y === pt.y && o.subtype === 'jagged_earth');
        if (existing > -1) gameState.gridObjects[existing].duration = 3;
        else gameState.gridObjects.push({ type: 'hazard', subtype: 'jagged_earth', x: pt.x, y: pt.y, emoji: '🪨', name: 'Jagged Earth', duration: 3 });
    });
}

function spawnThornyVine(x, y, duration = 2) {
    if (x < 0 || x >= gameState.gridWidth || y < 0 || y >= gameState.gridHeight) return;
    if (gameState.gridLayout[y * gameState.gridWidth + x] !== 1) return;
    if (gameState.gridObjects.some(o => o.x === x && o.y === y && ['obstacle', 'terrain', 'totem'].includes(o.type))) return;
    const existing = gameState.gridObjects.find(o => o.x === x && o.y === y && o.subtype === 'thorny_vine');
    if (existing) existing.duration = Math.max(existing.duration, duration);
    else gameState.gridObjects.push({ type: 'trap', subtype: 'thorny_vine', x, y, emoji: '🌿', name: 'Thorny Vines', duration });
}

function triggerSudsyBurst(x, y, source = player) {
    if (!player.isSkillActive('saponification_cascade')) return;
    const cross = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
    const weapon = player.equippedWeapon || WEAPONS['fists'];
    const baseDmg = Math.max(1, Math.floor((rollDice(...weapon.damage, 'Bubble Burst').total + player.physicalDamageBonus) * 0.50));
    addToLog('Explosive Bubble Bomb bursts in a foamy cross!', 'text-cyan-300 font-bold');

    cross.forEach(o => {
        const tx = x + o.x;
        const ty = y + o.y;
        if (tx < 0 || tx >= gameState.gridWidth || ty < 0 || ty >= gameState.gridHeight) return;
        const enemy = currentEnemies.find(e => e.isAlive() && e.x === tx && e.y === ty);
        if (enemy) {
            enemy.takeDamage(baseDmg, { element: 'water', isMagic: true }, source);
            applyStatusEffect(enemy, 'saponified', { duration: 3 }, 'Bubble Bomb');
        }
        if (!gameState.gridObjects.some(obj => obj.x === tx && obj.y === ty && ['obstacle', 'terrain', 'totem'].includes(obj.type))) {
            gameState.gridObjects.push({ type: 'hazard', subtype: 'slippery_ground', x: tx, y: ty, emoji: '🫧', name: 'Slippery Ground', duration: 3 });
        }
    });
}

function trySpawnDivineSeal() {
    if (!player.isSkillActive('seal_of_divine_architect')) return;
    const existing = gameState.gridObjects.findIndex(o => o.x === player.x && o.y === player.y && o.subtype === 'god_seal');
    if (existing > -1) gameState.gridObjects[existing].duration = 3;
    else gameState.gridObjects.push({ type: 'hazard', subtype: 'god_seal', x: player.x, y: player.y, emoji: '✡️', name: 'Divine Seal', duration: 3 });
}

function updateTotemAuras(entity) {
    if (!entity) return;
    const nearTotem = gameState.gridObjects?.some(o =>
        o.type === 'totem' && o.subtype === 'lithic_sovereign' &&
        (Math.abs(entity.x - o.x) + Math.abs(entity.y - o.y)) <= (o.radius || 2)
    );
    if (nearTotem) {
        entity.statusEffects.buff_lithic_aura = { name: 'Lithic Aura', type: 'buff', duration: Infinity, icon: '🗿' };
    } else {
        delete entity.statusEffects.buff_lithic_aura;
    }
}

function checkPortalEntry(entity) {
    if (!entity || !Array.isArray(gameState.gridObjects)) return false;
    const portal = gameState.gridObjects.find(o => o.type === 'portal' && o.x === entity.x && o.y === entity.y && o.destination);
    if (!portal) return false;

    const { x: dx, y: dy } = portal.destination;
    if (isCellBlocked(dx, dy, false, false)) return false;

    entity.x = dx;
    entity.y = dy;
    addToLog(`${entity.name} warps through the Void Rift!`, 'text-purple-400 font-bold');
    renderBattleGrid();
    return true;
}

async function checkLanceOpportunityAttack(enemy, oldX, oldY, newX, newY) {
    if (!enemy?.isAlive() || player.equippedWeapon?.class !== 'Lance') return false;
    if (!player.skillToggles?.['phalanx_formation']) return false;

    const lanceRange = _getPlayerWeaponRange();
    const oldDist = Math.abs(oldX - player.x) + Math.abs(oldY - player.y);
    const newDist = Math.abs(newX - player.x) + Math.abs(newY - player.y);
    const isTurtle = Boolean(player.skillToggles?.['world_turtle_formation']);
    const triggered = isTurtle ? (newDist <= lanceRange) : (oldDist > lanceRange && newDist <= lanceRange);

    if (!triggered) return false;
    if (isTurtle) {
        if (player.mp < 15) {
            player.skillToggles['world_turtle_formation'] = false;
            return false;
        }
        player.mp -= 15;
        updateStatsView();
    }

    addToLog(`Iron Bastion opportunity strike against ${enemy.name}!`, 'text-yellow-300 font-bold');
    player.tempAttackMods = { multiplier: 0.50, description: 'Iron Bastion' };
    await performPlayerAttack(enemy, { preventFollowUp: true });
    delete player.tempAttackMods;
    checkBattleStatus(true);
    return !enemy.isAlive();
}

async function processTornadoActions() {
    const tornados = (gameState.gridObjects || []).filter(o => o.subtype === 'tornado');
    for (const t of tornados) {
        const dirs = shuffleArray([{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]);
        for (const d of dirs) {
            const nx = t.x + d.x;
            const ny = t.y + d.y;
            if (nx >= 0 && nx < gameState.gridWidth && ny >= 0 && ny < gameState.gridHeight && gameState.gridLayout[ny * gameState.gridWidth + nx] === 1) {
                t.x = nx;
                t.y = ny;
                break;
            }
        }
        const dmg = rollDice(2 + (t.snapshotAmp || 0), 10, 'Maelstrom').total + Math.floor(player.magicalDamageBonus / 2);
        currentEnemies.filter(e => e.isAlive()).forEach(e => {
            const dist = Math.abs(e.x - t.x) + Math.abs(e.y - t.y);
            if (dist <= 2) {
                e.takeDamage(dmg, { element: 'wind', isMagic: true }, player);
            } else if (dist <= 5 && !e.speciesData?.status_immunities?.includes('pulled')) {
                const px = e.x + Math.sign(t.x - e.x);
                const py = e.y + Math.sign(t.y - e.y);
                if (!isCellBlocked(px, py, false, false)) { e.x = px; e.y = py; }
            }
        });
    }
}

async function processConduitOfStorm() {
    if (!player.skillToggles?.['conduit_of_storm']) return;
    if (player.mp < 30) {
        player.skillToggles['conduit_of_storm'] = false;
        addToLog('Conduit of the Storm fades (Low MP).', 'text-yellow-300');
        return;
    }
    player.mp -= 30;
    updateStatsView();

    const amp = (player.equippedCatalyst?.effect?.spell_amp || 0) + (player.equippedArmor?.effect?.spell_amp || 0);
    const dmg = rollDice(1 + amp, 8, 'Conduit Bolt').total + Math.floor(player.magicalDamageBonus / 2);
    const adj = currentEnemies.filter(e => e.isAlive() && Math.abs(e.x - player.x) <= 1 && Math.abs(e.y - player.y) <= 1);

    addToLog('⚡ Conduit of the Storm rains lightning around you!', 'text-yellow-300 font-bold');
    player.takeDamage(dmg, { element: 'lightning', isMagic: true, attacker: player });
    for (let i = 0; i < 3 && adj.length > 0; i++) {
        const victim = adj[Math.floor(Math.random() * adj.length)];
        if (victim.isAlive()) victim.takeDamage(dmg, { element: 'lightning', isMagic: true }, player);
    }
}

async function processInsatiableVoidStart() {
    if (!player.skillToggles?.['insatiable_void']) {
        delete player.statusEffects.buff_insatiable_void;
        return;
    }
    if (player.mp < 30) {
        player.skillToggles['insatiable_void'] = false;
        delete player.statusEffects.buff_insatiable_void;
        addToLog('Insatiable Void fades (Low MP).', 'text-purple-400');
        return;
    }
    player.mp -= 30;
    updateStatsView();
    player.statusEffects.buff_insatiable_void = {
        name: 'Insatiable Void', type: 'buff', duration: 2, icon: '⚫',
        lifesteal: 0.30, voidShred: player.skillToggles?.['entropy_edge'] ? 0.10 : 0
    };

    currentEnemies.filter(e => e.isAlive()).forEach(e => {
        const dist = Math.abs(e.x - player.x) + Math.abs(e.y - player.y);
        if (dist <= 2 && dist > 1 && !e.speciesData?.status_immunities?.includes('pulled')) {
            const nx = e.x + Math.sign(player.x - e.x);
            const ny = e.y + Math.sign(player.y - e.y);
            if (!isCellBlocked(nx, ny, false, false)) { e.x = nx; e.y = ny; }
        }
    });
}

function processInsatiableVoidEnd() {
    if (player.skillToggles?.['insatiable_void'] && !player.hasAttackedThisTurn && !gameState.battleEnded) {
        const selfDmg = Math.max(1, Math.floor(player.maxHp * 0.10));
        player.hp = Math.max(0, player.hp - selfDmg);
        addToLog(`Insatiable Void hungers! You lose ${selfDmg} HP for not attacking.`, 'text-red-400');
        updateStatsView();
    }
}

function restoreDefaultAffinities() {
    const fb = player?.statusEffects?.void_feedback;
    if (!fb) return;
    player.weaponElement = fb.originalWeaponEl || 'none';
    if (player.equippedArmor) player.equippedArmor.element = fb.originalArmorEl || null;
    if (player.equippedShield) player.equippedShield.element = fb.originalShieldEl || null;
    delete player.statusEffects.void_feedback;
}

function spawnDrone(owner, isNpc = false) {
    if (!owner) return null;
    const drone = new Drone(owner);
    const offsets = shuffleArray([{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]);
    let placed = false;
    for (const o of offsets) {
        if (!isCellBlocked(owner.x + o.x, owner.y + o.y, false, false)) {
            drone.x = owner.x + o.x;
            drone.y = owner.y + o.y;
            placed = true;
            break;
        }
    }
    if (!placed) {
        drone.x = owner.x;
        drone.y = owner.y;
    }
    if (isNpc) gameState.npcActiveDrone = drone;
    else gameState.activeDrone = drone;
    addToLog(`${owner.name} deploys a ${drone.name}!`, 'text-cyan-300 font-bold');
    renderBattleGrid();
    return drone;
}

// =============================================================================
// SECTION 4: BATTLE INITIALIZATION, SUB-MENUS & AOE PREVIEW
// =============================================================================

function startBattle(biomeKey, options = {}) {
    if (!player) return;

    const isTraining = Boolean(options.trainingConfig && !options.isDungeon);
    if (isTraining) {
        preTrainingState = { hp: player.hp, mp: player.mp };
        player.hp = player.maxHp;
        player.mp = player.maxMp;
    } else if (!options.isDungeon) {
        preTrainingState = null;
    }

    gameState.currentView = 'battle';
    gameState.currentBiome = biomeKey;
    gameState.battleEnded = false;
    gameState.playerIsDying = false;
    gameState.isPlayerTurn = true;
    gameState.action = null;
    gameState.spellToCast = null;
    gameState.itemToUse = null;
    gameState.currentActiveSkill = null;
    gameState.pendingTarget = null;
    gameState.isMovementOnlyTurn = false;
    gameState.suppressTurnEnd = false;
    gameState.comboTarget = null;
    gameState.comboTargetId = null;
    gameState.comboCount = 0;
    gameState.markedTarget = null;
    gameState.activeDrone = null;
    gameState.npcActiveDrone = null;
    gameState.gridObjects = [];
    gameState.tempObstacles = [];
    gameState.tempHazards = [];
    gameState.slagRemnants = [];
    gameState.zeusStakes = [];
    gameState.battleZoom = 1;
    gameState.battlePanX = 0;
    gameState.battlePanY = 0;
    isProcessingAction = false;

    player.signatureAbilityUsed = false;
    player.encounterFlags = {};
    player.specialWeaponStates = {};
    player.tilesMovedThisTurn = 0;
    player.tilesMovedLastTurn = 0;
    player.hasMovedThisTurn = false;
    player.hasAttackedThisTurn = false;
    player.stealthBrokenThisTurn = false;
    player.staticCharge = 0;
    player.curvedSwordMomentum = 0;
    delete player.tempRiftEntrance;

    // Minerva Aegis start-of-battle heal
    if (player.equippedShield?.effect?.start_battle_heal) {
        const { threshold, amount } = player.equippedShield.effect.start_battle_heal;
        if (player.hp < player.maxHp * threshold) {
            const heal = Math.floor(player.maxHp * amount);
            player.hp = Math.min(player.maxHp, player.hp + heal);
            addToLog(`Minerva Aegis surges, restoring ${heal} HP!`, 'text-yellow-300 font-bold');
        }
    }

    // 1. Setup Grid Dimensions
    if (options.trainingConfig?.gridSize) {
        const sz = options.trainingConfig.gridSize;
        gameState.gridWidth = sz;
        gameState.gridHeight = sz;
        gameState.gridLayout = new Array(sz * sz).fill(1);
    } else {
        const gridKeys = Object.keys(BATTLE_GRIDS);
        const picked = BATTLE_GRIDS[gridKeys[Math.floor(Math.random() * gridKeys.length)]] || BATTLE_GRIDS.square_5x5;
        gameState.gridWidth = picked.width;
        gameState.gridHeight = picked.height;
        gameState.gridLayout = [...picked.layout];
    }

    const cols = gameState.gridWidth;
    const rows = gameState.gridHeight;

    // 2. Spawn Enemies
    currentEnemies = [];
    if (options.trainingConfig?.enemies) {
        const statMult = options.trainingConfig.statMultiplier || 1.0;
        options.trainingConfig.enemies.forEach((cfg, idx) => {
            const species = MONSTER_SPECIES[cfg.key] || MONSTER_SPECIES['goblin'];
            const rarity = MONSTER_RARITY[cfg.rarity] || MONSTER_RARITY['common'];
            const elKey = cfg.element || 'none';
            const elData = elKey !== 'none' && ELEMENTS[elKey]
                ? { key: elKey, adjective: ELEMENTS[elKey].adjective }
                : { key: 'none', adjective: '' };
            const enemy = new Enemy(species, rarity, player.level, elData);
            if (cfg.isBoss) enemy.isBoss = true;
            if (statMult !== 1.0) {
                enemy.maxHp = Math.floor(enemy.maxHp * statMult);
                enemy.hp = enemy.maxHp;
                enemy.strength = Math.floor(enemy.strength * statMult);
            }
            enemy.id = `enemy_${idx}_${Date.now()}`;
            currentEnemies.push(enemy);
        });
    } else if (options.nodeType === 'boss' && options.bossKey && MONSTER_SPECIES[options.bossKey]) {
        const species = MONSTER_SPECIES[options.bossKey];
        const rarity = MONSTER_RARITY['legendary'];
        const elKey = resolveEnemyElement(species, biomeKey);
        const elData = elKey !== 'none' && ELEMENTS[elKey] ? { key: elKey, adjective: ELEMENTS[elKey].adjective } : { key: 'none', adjective: '' };
        const boss = new Enemy(species, rarity, player.level, elData);
        boss.isBoss = true;
        boss.maxHp = Math.floor(boss.maxHp * 5);
        boss.hp = boss.maxHp;
        boss.strength = Math.floor(boss.strength * 2);
        boss.name = species.rarityNames?.boss || `Boss ${boss.name}`;
        boss.id = `boss_${Date.now()}`;
        currentEnemies.push(boss);
    } else {
        let count = options.nodeType === 'elite' ? (Math.floor(Math.random() * 2) + 2) : (Math.floor(Math.random() * 3) + 1);
        if (player.statusEffects?.monster_lure) count += 2;
        count = Math.min(count, Math.max(1, Math.floor((cols * rows) / 4)));
        for (let i = 0; i < count; i++) {
            const enemy = generateEnemy(biomeKey);
            if (options.nodeType === 'elite' && i === 0) {
                enemy.maxHp = Math.floor(enemy.maxHp * 1.5);
                enemy.hp = enemy.maxHp;
            }
            enemy.id = `enemy_${i}_${Date.now()}`;
            currentEnemies.push(enemy);
        }
    }

    // 3. Place Player & NPC Ally on Bottom Row
    player.x = Math.floor(cols / 2);
    player.y = rows - 1;
    player.facing = 1;

    const ally = player.npcAlly;
    if (ally && !ally.isResting && player.encountersSinceLastPay < 5 && !isTraining) {
        ally.hp = Math.max(1, ally.hp);
        ally.isFled = false;
        ally.signatureAbilityUsed = false;
        ally.x = Math.max(0, player.x - 1);
        ally.y = rows - 1;
        ally.facing = 1;
    } else if (ally) {
        ally.x = -1;
        ally.y = -1;
    }

    // 4. Place Enemies in Upper Half
    const enemySlots = [];
    for (let y = 0; y < Math.max(2, Math.floor(rows / 2)); y++) {
        for (let x = 0; x < cols; x++) {
            if (!(x === player.x && y === player.y)) enemySlots.push({ x, y });
        }
    }
    shuffleArray(enemySlots);
    currentEnemies.forEach((enemy, idx) => {
        const slot = enemySlots[idx] || { x: idx % cols, y: 0 };
        enemy.x = slot.x;
        enemy.y = slot.y;
        enemy.facing = -1;
    });

    // 5. Place Biome Obstacles on Free Tiles
    const biome = BIOMES[biomeKey];
    if (biome?.obstacle && !options.isDungeon) {
        const obsCount = Math.min(4, Math.floor((cols * rows) / 10));
        for (let i = 0; i < obsCount; i++) {
            const ox = Math.floor(Math.random() * cols);
            const oy = Math.floor(Math.random() * rows);
            if (!isCellBlocked(ox, oy, false, false)) {
                gameState.gridObjects.push({
                    type: 'obstacle', x: ox, y: oy, hp: 3,
                    emoji: biome.obstacle.char, name: biome.obstacle.name
                });
            }
        }
    }

    applyTheme(options.isDungeon ? (gameState.currentDungeon || 'olympus_mons') : (biome?.theme || 'default'));
    addToLog(`Battle started against ${currentEnemies.map(e => e.name).join(', ')}!`, 'text-red-400 font-bold');
    updateStatsView();
    renderBattleGrid();
}

/**
 * Formats a concise one-line effect summary for battle item cards.
 */
function _getBattleItemSummary(details) {
    if (!details) return '';
    if (details.type === 'healing') {
        const mpPart = details.mp_restore ? ` • +${details.mp_restore} MP` : '';
        return `Restores +${details.amount} HP${mpPart}`;
    }
    if (details.type === 'mana_restore') return `Restores +${details.amount} MP`;
    if (details.type === 'cleanse') return 'Cleanses all negative debuffs';
    if (details.type === 'cleanse_specific') {
        const list = (details.effects_to_cleanse || []).map(capitalize).join(', ');
        return list ? `Cures ${list}` : 'Removes specific debuffs';
    }
    if (details.type === 'trap') return `Range ${details.range || 3} • Ground Trap`;
    if (details.type === 'enchant') return `Range ${details.range || 4} • Elemental Blast`;
    if (details.type === 'debuff_apply' || details.type === 'debuff_special') {
        const rng = details.range ? `Range ${details.range} • ` : '';
        const dmg = details.effect?.damage ? `${details.effect.damage} Dmg • ` : '';
        return `${rng}${dmg}Debuff`;
    }
    if (details.type === 'experimental') return `Tier ${details.tier || 1} • Random Effect`;
    if (details.effect?.type === 'buff_elemental_grease') {
        return `+1d8 ${capitalize(details.effect.element || '')} Weapon Coating`;
    }
    if (details.effect?.type === 'grant_bounty') return 'Consume for XP & Gold Bounty';
    if (details.effect?.type?.startsWith('resist_')) {
        const el = capitalize(details.effect.type.replace('resist_', ''));
        const pct = Math.round((1 - (details.effect.multiplier || 0.85)) * 100);
        return `+${pct}% ${el} Resist (${details.effect.duration || 10}t)`;
    }
    return capitalize((details.type || 'Item').replace(/_/g, ' '));
}

function renderBattle(mode = 'grid') {
    if (mode === 'grid') {
        renderBattleGrid();
        return;
    }

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-left';

    const elemMeta = {
        fire:      { icon: '🔥', border: 'border-l-red-500',     badge: 'text-red-300 bg-red-950/60 border-red-700/60' },
        water:     { icon: '💧', border: 'border-l-sky-400',     badge: 'text-sky-300 bg-sky-950/60 border-sky-700/60' },
        earth:     { icon: '🪨', border: 'border-l-amber-500',   badge: 'text-amber-300 bg-amber-950/60 border-amber-700/60' },
        wind:      { icon: '💨', border: 'border-l-teal-400',    badge: 'text-teal-300 bg-teal-950/60 border-teal-700/60' },
        lightning: { icon: '⚡', border: 'border-l-yellow-400',  badge: 'text-yellow-300 bg-yellow-950/60 border-yellow-700/60' },
        nature:    { icon: '🌿', border: 'border-l-green-500',   badge: 'text-green-300 bg-green-950/60 border-green-700/60' },
        light:     { icon: '✨', border: 'border-l-yellow-200',  badge: 'text-yellow-100 bg-yellow-900/40 border-yellow-500/50' },
        void:      { icon: '⚫', border: 'border-l-purple-500',  badge: 'text-purple-300 bg-purple-950/70 border-purple-700/60' },
        healing:   { icon: '💚', border: 'border-l-emerald-400', badge: 'text-emerald-300 bg-emerald-950/60 border-emerald-700/60' },
        none:      { icon: '🔮', border: 'border-l-indigo-400',  badge: 'text-indigo-200 bg-indigo-950/60 border-indigo-700/60' }
    };

    if (mode === 'magic') {
        const hasCatalyst = Boolean(player.equippedCatalyst && player.equippedCatalyst.name !== 'None');
        const known = Object.keys(player.spells || {}).filter(k => SPELLS[k]);

        const groups = [
            { title: 'Single-Target Spells', icon: '🎯', accent: 'text-purple-300 border-purple-500/40', keys: [] },
            { title: 'Area-of-Effect Spells', icon: '💥', accent: 'text-fuchsia-300 border-fuchsia-500/40', keys: [] },
            { title: 'Support & Healing', icon: '✨', accent: 'text-emerald-300 border-emerald-500/40', keys: [] }
        ];

        const elOrder = ['fire', 'water', 'earth', 'wind', 'lightning', 'nature', 'light', 'void', 'healing', 'none'];
        known.sort((a, b) => {
            const diff = elOrder.indexOf(SPELLS[a].element || 'none') - elOrder.indexOf(SPELLS[b].element || 'none');
            return diff !== 0 ? diff : SPELLS[a].tiers[0].name.localeCompare(SPELLS[b].tiers[0].name);
        });

        known.forEach(key => {
            const tree = SPELLS[key];
            if (tree.element === 'healing' || tree.type === 'support') groups[2].keys.push(key);
            else if (tree.type === 'aoe') groups[1].keys.push(key);
            else groups[0].keys.push(key);
        });

        // Show active magic modifiers if any are enabled
        const magicTags = [];
        if (player._classKey === 'magus' && player.activeModeIndex > -1) {
            magicTags.push(player.signatureAbilityData?.modes?.[player.activeModeIndex] || 'Arcane Mode');
        }
        if (player.skillToggles?.['mana_overload']) magicTags.push('Soul Burn (1.5x Dmg / 2x MP)');
        if (player.skillToggles?.['singularity']) magicTags.push('Singularity (AoE → ST 200%)');
        if (player.skillToggles?.['rain_of_ruin']) magicTags.push('Bombardment (3 Waves)');
        if (player.skillToggles?.['mana_barrage']) magicTags.push('Aetheric Torrent (3x Burst)');
        if (player.skillToggles?.['void_trance']) magicTags.push('Meditating (Casting Locked)');

        const sectionsHtml = groups.filter(g => g.keys.length > 0).map(g => {
            const cards = g.keys.map(key => {
                const tree = SPELLS[key];
                const tier = player.spells[key].tier || 1;
                const sp = tree.tiers[tier - 1] || tree.tiers[0];
                const cost = calculateEffectiveSpellCost(key);
                const canAfford = player.mp >= cost;
                const disabled = !hasCatalyst || !canAfford || Boolean(player.skillToggles?.['void_trance']);
                const meta = elemMeta[tree.element] || elemMeta.none;

                const subInfo = tree.type === 'support'
                    ? 'Self / Battle Buff'
                    : (sp.damage ? `${sp.damage[0]}d${sp.damage[1]} ${capitalize(tree.element === 'none' ? 'Arcane' : tree.element)}${tree.type === 'aoe' ? ' • AoE' : ''}` : capitalize(tree.element));

                return `<button type="button"
                    onclick="hideTooltip(); battleAction('magic_select', '${key}')"
                    onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()"
                    ${disabled ? 'disabled' : ''}
                    class="w-full text-left p-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700/90 border border-slate-600/80 border-l-4 ${meta.border} transition-all flex items-center justify-between gap-2 shadow-sm disabled:opacity-45 disabled:cursor-not-allowed">
                    <div class="min-w-0">
                        <div class="flex items-center gap-1.5">
                            <span class="text-sm leading-none">${meta.icon}</span>
                            <span class="font-bold text-sm text-white truncate">${sp.name}</span>
                            <span class="text-[10px] font-mono px-1.5 py-0.5 rounded border ${meta.badge} flex-shrink-0">T${tier}</span>
                        </div>
                        <p class="text-[11px] text-gray-400 mt-0.5 truncate">${subInfo}</p>
                    </div>
                    <span class="text-xs font-mono font-bold px-2 py-1 rounded flex-shrink-0 ${canAfford ? 'bg-blue-950/80 text-blue-300 border border-blue-700/60' : 'bg-red-950/80 text-red-400 border border-red-700/60'}">${cost} MP</span>
                </button>`;
            }).join('');

            return `<div class="mb-3 last:mb-0">
                <div class="flex items-center justify-between border-b ${g.accent} pb-1 mb-2">
                    <h3 class="text-xs font-bold uppercase tracking-wider ${g.accent.split(' ')[0]}">${g.icon} ${g.title}</h3>
                    <span class="text-[10px] text-gray-400 font-mono">${g.keys.length}</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${cards}</div>
            </div>`;
        }).join('');

        container.innerHTML = `
            <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
                <div>
                    <h2 class="font-medieval text-2xl text-purple-200 title-glow leading-none">Cast Magic</h2>
                    <p class="text-[11px] text-gray-400 mt-0.5">Catalyst: <span class="${hasCatalyst ? 'text-purple-300 font-semibold' : 'text-red-400 font-semibold'}">${hasCatalyst ? player.equippedCatalyst.name : 'None Equipped'}</span></p>
                </div>
                <div class="text-right">
                    <span class="text-xs font-mono font-bold px-2.5 py-1 rounded bg-blue-950/80 border border-blue-600/60 text-blue-300">MP: ${player.mp} / ${player.maxMp}</span>
                </div>
            </div>
            ${magicTags.length > 0 ? `<div class="flex flex-wrap gap-1.5 mb-2 flex-shrink-0">${magicTags.map(t => `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-950/80 border border-purple-500/60 text-purple-200">⚡ ${t}</span>`).join('')}</div>` : ''}
            <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1">
                ${sectionsHtml || '<p class="text-gray-400 text-center mt-8">You have not learned any spells yet.</p>'}
            </div>
            <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center flex-shrink-0">
                <button type="button" onclick="hideTooltip(); renderBattleGrid()" class="btn btn-secondary text-sm px-5 py-1.5">Back to Battlefield</button>
            </div>`;
    } else if (mode === 'item') {
        const usable = Object.keys(player.inventory.items || {}).filter(k => {
            const d = ITEMS[k];
            return (player.inventory.items[k] || 0) > 0 && d &&
                ['healing', 'mana_restore', 'buff', 'buff_apply', 'cleanse', 'cleanse_specific', 'debuff_apply', 'debuff_special', 'enchant', 'trap', 'experimental'].includes(d.type);
        });

        const itemGroups = [
            { title: 'Restoration & Recovery', icon: '🧪', accent: 'text-emerald-300 border-emerald-500/40', border: 'border-l-emerald-500', types: ['healing', 'mana_restore'], keys: [] },
            { title: 'Cleansing & Remedies', icon: '💧', accent: 'text-cyan-300 border-cyan-500/40', border: 'border-l-cyan-400', types: ['cleanse', 'cleanse_specific'], keys: [] },
            { title: 'Buffs & Weapon Enhancements', icon: '✨', accent: 'text-amber-300 border-amber-500/40', border: 'border-l-amber-400', types: ['buff', 'buff_apply'], keys: [] },
            { title: 'Throwables & Traps', icon: '💣', accent: 'text-orange-300 border-orange-500/40', border: 'border-l-orange-500', types: ['debuff_apply', 'debuff_special', 'trap'], keys: [] },
            { title: 'Elemental Essences', icon: '💎', accent: 'text-purple-300 border-purple-500/40', border: 'border-l-purple-400', types: ['enchant'], keys: [] },
            { title: 'Experimental Concoctions', icon: '⚗️', accent: 'text-fuchsia-300 border-fuchsia-500/40', border: 'border-l-fuchsia-500', types: ['experimental'], keys: [] }
        ];

        usable.sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
        usable.forEach(key => {
            const type = ITEMS[key].type;
            const grp = itemGroups.find(g => g.types.includes(type));
            if (grp) grp.keys.push(key);
        });

        const sectionsHtml = itemGroups.filter(g => g.keys.length > 0).map(g => {
            const cards = g.keys.map(key => {
                const d = ITEMS[key];
                const qty = player.inventory.items[key];
                const summary = _getBattleItemSummary(d);
                let itemBorder = g.border;
                let itemIcon = g.icon;

                if (d.type === 'mana_restore') { itemBorder = 'border-l-blue-500'; itemIcon = '🔷'; }
                else if (d.type === 'enchant') {
                    const elKey = key.replace('_essence', '');
                    if (elemMeta[elKey]) { itemBorder = elemMeta[elKey].border; itemIcon = elemMeta[elKey].icon; }
                } else if (d.type === 'trap') {
                    itemIcon = '✴️';
                }

                return `<button type="button"
                    onclick="hideTooltip(); battleAction('item_select', { itemKey: '${key}' })"
                    onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()"
                    class="w-full text-left p-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700/90 border border-slate-600/80 border-l-4 ${itemBorder} transition-all flex items-center justify-between gap-2 shadow-sm">
                    <div class="min-w-0">
                        <div class="flex items-center gap-1.5">
                            <span class="text-sm leading-none">${itemIcon}</span>
                            <span class="font-bold text-sm text-white truncate">${d.name}</span>
                        </div>
                        <p class="text-[11px] text-gray-400 mt-0.5 truncate">${summary}</p>
                    </div>
                    <span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-900/90 border border-slate-600 text-emerald-300 flex-shrink-0">x${qty}</span>
                </button>`;
            }).join('');

            return `<div class="mb-3 last:mb-0">
                <div class="flex items-center justify-between border-b ${g.accent} pb-1 mb-2">
                    <h3 class="text-xs font-bold uppercase tracking-wider ${g.accent.split(' ')[0]}">${g.icon} ${g.title}</h3>
                    <span class="text-[10px] text-gray-400 font-mono">${g.keys.length}</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${cards}</div>
            </div>`;
        }).join('');

        container.innerHTML = `
            <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
                <div>
                    <h2 class="font-medieval text-2xl text-emerald-300 title-glow leading-none">Use Item</h2>
                    <p class="text-[11px] text-gray-400 mt-0.5">Select a consumable, weapon oil, trap, or essence</p>
                </div>
                <div class="flex gap-1.5 text-xs font-mono font-bold">
                    <span class="px-2 py-1 rounded bg-red-950/70 border border-red-700/60 text-red-300">HP ${player.hp}/${player.maxHp}</span>
                    <span class="px-2 py-1 rounded bg-blue-950/70 border border-blue-700/60 text-blue-300">MP ${player.mp}/${player.maxMp}</span>
                </div>
            </div>
            <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1">
                ${sectionsHtml || '<p class="text-gray-400 text-center mt-8">You have no usable battle items.</p>'}
            </div>
            <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center flex-shrink-0">
                <button type="button" onclick="hideTooltip(); renderBattleGrid()" class="btn btn-secondary text-sm px-5 py-1.5">Back to Battlefield</button>
            </div>`;
    } else if (mode === 'skills') {
        const sections = [];

        // 1. Class Signature Ability
        const sig = player.signatureAbilityData;
        if (sig) {
            const isToggle = sig.type === 'toggle';
            const isActive = player._classKey === 'magus'
                ? player.activeModeIndex > -1
                : Boolean(player.signatureAbilityToggleActive);
            const activeLabel = player._classKey === 'magus'
                ? (player.activeModeIndex > -1 ? sig.modes[player.activeModeIndex] : 'OFF')
                : (player.signatureAbilityToggleActive ? 'ON' : 'OFF');
            const disabled = !isToggle && (player.signatureAbilityUsed || player.mp < (sig.cost || 0));

            const statusBadge = isToggle
                ? `<span class="text-xs font-mono font-bold px-2.5 py-1 rounded border ${isActive ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500' : 'bg-slate-900 text-gray-400 border-slate-600'}">${activeLabel}</span>`
                : (player.signatureAbilityUsed
                    ? `<span class="text-xs font-mono font-bold px-2 py-1 rounded bg-slate-900 text-gray-500 border border-slate-700">USED</span>`
                    : `<span class="text-xs font-mono font-bold px-2 py-1 rounded ${player.mp >= (sig.cost || 0) ? 'bg-blue-950/80 text-blue-300 border border-blue-600/60' : 'bg-red-950/80 text-red-400 border border-red-700/60'}">${sig.cost > 0 ? `${sig.cost} MP` : 'FREE'}</span>`);

            sections.push(`<div class="mb-3">
                <div class="flex items-center justify-between border-b border-yellow-500/40 pb-1 mb-2">
                    <h3 class="text-xs font-bold uppercase tracking-wider text-yellow-300">⭐ Class Signature Ability</h3>
                    <span class="text-[10px] text-gray-400 uppercase">${capitalize(sig.type)}</span>
                </div>
                <button type="button" onclick="hideSimpleTooltip(); battleAction('signature_ability')" ${disabled ? 'disabled' : ''}
                    class="w-full text-left p-2.5 rounded-lg bg-gradient-to-r from-indigo-950/90 to-slate-800/90 hover:from-indigo-900/90 hover:to-slate-700/90 border ${isActive ? 'border-yellow-400 ring-1 ring-yellow-400/50' : 'border-yellow-600/60'} border-l-4 border-l-yellow-400 transition-all flex items-center justify-between gap-3 shadow disabled:opacity-45 disabled:cursor-not-allowed">
                    <div class="min-w-0">
                        <div class="font-bold text-sm text-yellow-200">${sig.name}</div>
                        <p class="text-[11px] text-gray-300 mt-0.5 line-clamp-2">${sig.description}</p>
                    </div>
                    <div class="flex-shrink-0">${statusBadge}</div>
                </button>
            </div>`);
        }

        // Split equipped Constellation skills into Active Arts vs. Stances/Toggles
        const equipped = (player.equippedSkills || []).filter(id => SKILL_TREE[id]);
        const activeArts = equipped.filter(id => SKILL_TREE[id].type === 'active');
        const stances = equipped.filter(id => SKILL_TREE[id].type === 'toggle');

        const buildSkillCard = (id, isToggle) => {
            const node = SKILL_TREE[id];
            const req = checkSkillRequirements(id);
            const cost = node.effect?.cost || 0;
            const isOn = isToggle && Boolean(player.skillToggles?.[node.effect?.toggle]);
            const canAfford = isToggle || cost === 0 || player.mp >= cost;
            const disabled = !req.allowed || !canAfford;

            const catTag = node.weaponReq || (node.armorReq ? `${node.armorReq} Armor` : (node.elementReq ? `${capitalize(node.elementReq)}` : (node.branch || 'Art')));
            const borderCls = isToggle
                ? (isOn ? 'border-emerald-400 border-l-emerald-400 bg-purple-950/75 ring-1 ring-emerald-400/40' : 'border-slate-600/80 border-l-purple-500 bg-slate-800/90 hover:bg-slate-700/90')
                : 'border-slate-600/80 border-l-red-500 bg-slate-800/90 hover:bg-slate-700/90';

            const rightBadge = isToggle
                ? `<span class="text-[11px] font-mono font-bold px-2 py-0.5 rounded border flex-shrink-0 ${isOn ? 'bg-emerald-950 text-emerald-300 border-emerald-500' : 'bg-slate-900 text-gray-400 border-slate-600'}">${isOn ? 'ON' : 'OFF'}</span>`
                : `<span class="text-[11px] font-mono font-bold px-2 py-0.5 rounded border flex-shrink-0 ${canAfford ? 'bg-blue-950/80 text-blue-300 border-blue-700/60' : 'bg-red-950/80 text-red-400 border-red-700/60'}">${cost > 0 ? `${cost} MP` : (id === 'nullity_sphere' ? '20% HP' : 'VAR MP')}</span>`;

            const subtitle = !req.allowed
                ? `<span class="text-red-400">🔒 Requires ${req.required}</span>`
                : `<span class="text-gray-400">${catTag}</span>`;

            return `<button type="button"
                onclick="hideSimpleTooltip(); battleAction('use_skill', '${id}')"
                onmouseover="showSkillNodeTooltip('${id}', event)" onmouseout="hideSimpleTooltip()"
                ${disabled ? 'disabled' : ''}
                class="w-full text-left p-2.5 rounded-lg border border-l-4 ${borderCls} transition-all flex items-center justify-between gap-2 shadow-sm disabled:opacity-45 disabled:cursor-not-allowed">
                <div class="min-w-0">
                    <div class="font-bold text-sm text-white truncate">${node.name}</div>
                    <p class="text-[11px] mt-0.5 truncate">${subtitle}</p>
                </div>
                ${rightBadge}
            </button>`;
        };

        if (activeArts.length > 0) {
            sections.push(`<div class="mb-3">
                <div class="flex items-center justify-between border-b border-red-500/40 pb-1 mb-2">
                    <h3 class="text-xs font-bold uppercase tracking-wider text-red-300">⚔️ Active Combat Arts</h3>
                    <span class="text-[10px] text-gray-400 font-mono">${activeArts.length}</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${activeArts.map(id => buildSkillCard(id, false)).join('')}</div>
            </div>`);
        }

        if (stances.length > 0) {
            sections.push(`<div class="mb-2">
                <div class="flex items-center justify-between border-b border-purple-500/40 pb-1 mb-2">
                    <h3 class="text-xs font-bold uppercase tracking-wider text-purple-300">🔮 Stances &amp; Toggles</h3>
                    <span class="text-[10px] text-gray-400 font-mono">${stances.length}</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${stances.map(id => buildSkillCard(id, true)).join('')}</div>
            </div>`);
        }

        if (activeArts.length === 0 && stances.length === 0) {
            sections.push(`<div class="p-4 rounded-lg bg-slate-800/50 border border-slate-700 text-center text-xs text-gray-400">
                No Constellation Arts or Stances equipped. Open <strong>Character → Skills</strong> outside battle to equip them.
            </div>`);
        }

        const passiveCount = (player.unlockedSkills || []).filter(id => {
            const n = SKILL_TREE[id];
            return n && !['active', 'toggle'].includes(n.type);
        }).length;

        container.innerHTML = `
            <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
                <div>
                    <h2 class="font-medieval text-2xl text-cyan-200 title-glow leading-none">Combat Skills</h2>
                    <p class="text-[11px] text-gray-400 mt-0.5">Equipped: ${player.equippedWeapon?.name || 'Fists'} • ${player.equippedArmor?.name || 'Traveler’s Armor'}</p>
                </div>
                <div class="flex items-center gap-2">
                    <button type="button" onclick="hideSimpleTooltip(); renderBattle('passives_select')" class="btn btn-secondary text-xs py-1 px-2.5">Passives (${passiveCount})</button>
                    <span class="text-xs font-mono font-bold px-2.5 py-1 rounded bg-blue-950/80 border border-blue-600/60 text-blue-300">MP: ${player.mp}/${player.maxMp}</span>
                </div>
            </div>
            <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1">
                ${sections.join('')}
            </div>
            <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center flex-shrink-0">
                <button type="button" onclick="hideSimpleTooltip(); renderBattleGrid()" class="btn btn-secondary text-sm px-5 py-1.5">Back to Battlefield</button>
            </div>`;
    } else if (mode === 'passives_select') {
        const pinned = player.pinnedPassives || [];
        const allPassives = (player.unlockedSkills || []).filter(id => {
            const n = SKILL_TREE[id];
            return n && !['active', 'toggle'].includes(n.type);
        });

        const activeList = allPassives.filter(id => player.isSkillActive(id));
        const inactiveList = allPassives.filter(id => !player.isSkillActive(id));

        const renderPassiveGroup = (title, icon, accent, ids, isActiveGroup) => {
            if (ids.length === 0) return '';
            const sorted = [...ids].sort((a, b) => Number(pinned.includes(b)) - Number(pinned.includes(a)));
            const cards = sorted.map(id => {
                const node = SKILL_TREE[id];
                const isPinned = pinned.includes(id);
                const req = !isActiveGroup ? checkSkillRequirements(id) : null;
                return `<div onmouseover="showSkillNodeTooltip('${id}', event)" onmouseout="hideSimpleTooltip()"
                    class="p-2 rounded-lg bg-slate-800/90 border ${isPinned ? 'border-yellow-500/70' : 'border-slate-700'} border-l-4 ${isActiveGroup ? 'border-l-cyan-400' : 'border-l-slate-500 opacity-65'} flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <div class="font-bold text-xs text-white truncate">${node.name}</div>
                        <p class="text-[10px] ${isActiveGroup ? 'text-cyan-300/80' : 'text-red-400'} truncate">${isActiveGroup ? (node.branch || 'Passive') : `Inactive (${req?.required || 'Gear Mismatch'})`}</p>
                    </div>
                    <button type="button" onclick="togglePassivePin('${id}')" class="text-xs px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 hover:border-yellow-400" title="Pin Passive">${isPinned ? '📌' : '📍'}</button>
                </div>`;
            }).join('');

            return `<div class="mb-3 last:mb-0">
                <div class="flex items-center justify-between border-b ${accent} pb-1 mb-2">
                    <h3 class="text-xs font-bold uppercase tracking-wider ${accent.split(' ')[0]}">${icon} ${title}</h3>
                    <span class="text-[10px] text-gray-400 font-mono">${ids.length}</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${cards}</div>
            </div>`;
        };

        container.innerHTML = `
            <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
                <h2 class="font-medieval text-2xl text-cyan-200 title-glow leading-none">Learned Passives</h2>
                <button type="button" onclick="hideSimpleTooltip(); renderBattle('skills')" class="btn btn-primary text-xs py-1 px-3">Back to Skills</button>
            </div>
            <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1">
                ${renderPassiveGroup('Active With Current Gear', '✅', 'text-cyan-300 border-cyan-500/40', activeList, true)}
                ${renderPassiveGroup('Inactive (Gear Requirement Not Met)', '🔒', 'text-gray-400 border-slate-600', inactiveList, false)}
                ${allPassives.length === 0 ? '<p class="text-gray-400 text-center mt-8">No passives unlocked yet.</p>' : ''}
            </div>
            <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center flex-shrink-0">
                <button type="button" onclick="hideSimpleTooltip(); renderBattleGrid()" class="btn btn-secondary text-sm px-5 py-1.5">Back to Battlefield</button>
            </div>`;
    }

    render(container);
    mainView.classList.remove('items-center', 'justify-center', 'p-4', 'p-6', 'overflow-y-auto');
    mainView.classList.add('p-3', 'overflow-hidden');
}

function returnToBattleFromInventory() {
    gameState.currentView = 'battle';
    renderBattleGrid();
    if (!gameState.isPlayerTurn && isProcessingAction) {
        finalizePlayerAction();
    }
}

function previewAoE(x, y, show) {
    if (typeof window.clearAoEHighlights === 'function') window.clearAoEHighlights();
    if (!show || typeof window.highlightAoE !== 'function') return;

    if (gameState.action === 'magic_cast' && gameState.spellToCast) {
        const sp = SPELLS[gameState.spellToCast];
        if (sp?.type === 'aoe' && !player.skillToggles?.['singularity']) {
            const radius = (player._classKey === 'magus' && player.activeModeIndex === 1) ? 2 : 1;
            window.highlightAoE(x, y, 'square', player.x, player.y, radius);
        }
    } else if (gameState.action === 'skill_target' && gameState.currentActiveSkill) {
        const sk = gameState.currentActiveSkill;
        if (['glacial_ordnance', 'crucible_of_bloom', 'pyroclastic_geode'].includes(sk)) {
            window.highlightAoE(x, y, 'square', player.x, player.y, 1);
        } else if (sk === 'earth_splitter') {
            window.highlightAoE(x, y, 'cone', player.x, player.y, 1);
        }
    }
}

// =============================================================================
// SECTION 5: PERSISTENT 2.5D ENTITY LAYER & GRID RENDERING
// =============================================================================

/**
 * Computes a stable idle animation phase delay from an entity ID so moving
 * across tiles never jumps or resets its breathing/hover cycle.
 */
function _getEntityPhaseDelay(idStr) {
    let hash = 0;
    const str = String(idStr || 'entity');
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) - hash) + str.charCodeAt(i);
        hash |= 0;
    }
    return -((Math.abs(hash) % 185) / 100).toFixed(2);
}

/**
 * Reconciles persistent 2.5D entity standees inside `#battle-entity-layer` in place.
 * Existing entities glide smoothly to new tiles with a parabolic hop, update HP bars
 * and facing without restarting idle CSS animations, and dying units dissolve cleanly.
 */
function _reconcileBattleEntities(entityLayer, cols, rows) {
    if (!entityLayer) return;

    const desired = [];
    const playerIsFlying = typeof _isPlayerFlying === 'function' ? _isPlayerFlying() : (player.race === 'Pinionfolk');

    // 1. Player
    let pBadges = '';
    if (player.staticCharge > 0) pBadges += `<span class="coc-mini-badge text-yellow-300 border-yellow-500">⚡${player.staticCharge}</span>`;
    if (player.statusEffects?.buff_aqueous_aegis) pBadges += `<span class="coc-mini-badge text-cyan-300 border-cyan-500">🫧</span>`;
    if (player.skillToggles?.['assassins_gambit'] && !player.stealthBrokenThisTurn) pBadges += `<span class="coc-mini-badge text-purple-300 border-purple-500">👻</span>`;

    desired.push({
        id: 'player',
        gx: player.x,
        gy: player.y,
        emoji: player.icon || getPlayerEmoji(),
        isFlying: playerIsFlying,
        isBoss: false,
        isProp: false,
        isEnemy: false,
        facing: player.facing || 1,
        hpPct: (player.hp / Math.max(1, player.maxHp)) * 100,
        barClass: 'player-mini-bar',
        badgesHtml: pBadges
    });

    // 2. Active Drones
    if (gameState.activeDrone?.isAlive()) {
        desired.push({
            id: 'drone',
            gx: gameState.activeDrone.x,
            gy: gameState.activeDrone.y,
            emoji: '🤖',
            isFlying: true,
            isProp: false,
            isEnemy: false,
            facing: 1,
            hpPct: (gameState.activeDrone.hp / Math.max(1, gameState.activeDrone.maxHp)) * 100,
            barClass: 'ally-hp-bar',
            badgesHtml: ''
        });
    }
    if (gameState.npcActiveDrone?.isAlive()) {
        desired.push({
            id: 'npc_drone',
            gx: gameState.npcActiveDrone.x,
            gy: gameState.npcActiveDrone.y,
            emoji: '🛸',
            isFlying: true,
            isProp: false,
            isEnemy: false,
            facing: 1,
            hpPct: (gameState.npcActiveDrone.hp / Math.max(1, gameState.npcActiveDrone.maxHp)) * 100,
            barClass: 'ally-hp-bar',
            badgesHtml: ''
        });
    }

    // 3. NPC Ally
    const ally = player.npcAlly;
    if (ally && ally.hp > 0 && !ally.isFled && ally.x >= 0 && ally.y >= 0) {
        desired.push({
            id: 'ally',
            gx: ally.x,
            gy: ally.y,
            emoji: getNpcAllyEmoji(ally),
            isFlying: ally.race === 'Pinionfolk',
            isBoss: false,
            isProp: false,
            isEnemy: false,
            facing: ally.facing || 1,
            hpPct: (ally.hp / Math.max(1, ally.maxHp)) * 100,
            barClass: 'ally-hp-bar',
            badgesHtml: ''
        });
    }

    // 4. Living Enemies
    currentEnemies.forEach((enemy, idx) => {
        if (!enemy || !enemy.isAlive() || enemy.x < 0 || enemy.y < 0) return;
        if (!enemy.id) enemy.id = `enemy_live_${idx}_${Date.now()}`;
        let eBadges = '';
        if (enemy.isMarked || enemy.statusEffects?.bow_mark) eBadges += `<span class="coc-mini-badge text-red-400 border-red-500">🎯</span>`;
        if (enemy.statusEffects?.frostbite?.stacks) eBadges += `<span class="coc-mini-badge text-cyan-300 border-cyan-500">❄️${enemy.statusEffects.frostbite.stacks}</span>`;
        if (enemy.statusEffects?.frozen) eBadges += `<span class="coc-mini-badge text-cyan-200 border-cyan-400">🧊</span>`;
        if (enemy.statusEffects?.shredded?.stacks) eBadges += `<span class="coc-mini-badge text-orange-400 border-orange-500">💔${enemy.statusEffects.shredded.stacks}</span>`;
        if (enemy.statusEffects?.poisoning?.stacks) eBadges += `<span class="coc-mini-badge text-green-300 border-green-500">🤢${enemy.statusEffects.poisoning.stacks}</span>`;
        if (enemy.statusEffects?.jolted) eBadges += `<span class="coc-mini-badge text-yellow-300 border-yellow-500">⚡</span>`;

        desired.push({
            id: enemy.id,
            gx: enemy.x,
            gy: enemy.y,
            emoji: enemy.speciesData?.emoji || '👾',
            isFlying: enemy.movement?.type === 'flying',
            isBoss: Boolean(enemy.isBoss),
            isProp: false,
            isEnemy: true,
            facing: enemy.facing || -1,
            hpPct: (enemy.hp / Math.max(1, enemy.maxHp)) * 100,
            barClass: 'enemy-hp-bar',
            badgesHtml: eBadges
        });
    });

    // 5. Upright Props (Obstacles, Totems, Minions, Structures — skip if occupied by a combatant)
    const combatantTiles = new Set(desired.map(d => `${d.gx},${d.gy}`));
    (gameState.gridObjects || []).forEach((obj, idx) => {
        if (!obj || !['obstacle', 'totem', 'minion', 'structure'].includes(obj.type)) return;
        if (combatantTiles.has(`${obj.x},${obj.y}`)) return;
        if (!obj._uid) obj._uid = `prop_${obj.type}_${obj.x}_${obj.y}_${idx}`;

        desired.push({
            id: obj._uid,
            gx: obj.x,
            gy: obj.y,
            emoji: obj.emoji || '🪨',
            isFlying: obj.subtype === 'spritefire',
            isBoss: false,
            isProp: obj.type !== 'minion',
            isEnemy: false,
            facing: 1,
            hpPct: null,
            barClass: 'ally-hp-bar',
            badgesHtml: ''
        });
    });

    const desiredIds = new Set(desired.map(d => d.id));
    const reducedMotion = typeof _prefersReducedMotion === 'function' && _prefersReducedMotion();

    // Remove or dissolve entities no longer present
    Array.from(entityLayer.children).forEach(slot => {
        const id = slot.dataset.entityId;
        if (!desiredIds.has(id) && !slot.classList.contains('coc-entity-dying')) {
            if (slot.dataset.isProp === 'true' || reducedMotion) {
                slot.remove();
            } else {
                slot.classList.add('coc-entity-dying');
                setTimeout(() => { if (slot.parentNode) slot.remove(); }, 430);
            }
        }
    });

    // Create or smoothly update each desired entity
    desired.forEach(item => {
        let slot = entityLayer.querySelector(`.coc-entity-slot[data-entity-id="${CSS.escape(item.id)}"]:not(.coc-entity-dying)`);
        const isNew = !slot;

        if (isNew) {
            const phaseDelay = _getEntityPhaseDelay(item.id);
            slot = document.createElement('div');
            slot.className = 'coc-entity-slot coc-no-pos-transition';
            slot.dataset.entityId = item.id;
            slot.dataset.gx = String(item.gx);
            slot.dataset.gy = String(item.gy);
            slot.dataset.isProp = String(Boolean(item.isProp));
            slot.style.setProperty('--gx', String(item.gx));
            slot.style.setProperty('--gy', String(item.gy));
            slot.style.zIndex = String(20 + item.gy * 2 + (item.isProp ? 0 : 1));

            const shadowIdleCls = (!item.isProp && !item.isFlying) ? ' coc-shadow-idle' : '';
            const shadowCls = `coc-ground-shadow${shadowIdleCls}${item.isFlying ? ' coc-shadow-flying' : ''}${item.isBoss ? ' coc-shadow-boss' : ''}`;
            const standeeCls = `coc-standee${item.isFlying ? ' coc-flying' : ''}${item.isBoss ? ' coc-boss-standee' : ''}${item.isProp ? ' coc-prop-standee' : ''}`;
            const bodyIdleCls = item.isProp ? '' : `coc-entity-idle${item.isEnemy ? ' coc-idle-enemy' : ''}`;
            const barHtml = item.hpPct !== null
                ? `<div class="coc-overhead-bar"><div class="${item.barClass}" style="width: ${Math.max(0, Math.min(100, item.hpPct))}%"></div></div>`
                : '';

            slot.innerHTML = `
                <div class="${shadowCls}" style="animation-delay:${phaseDelay}s"></div>
                <div class="${standeeCls}" data-entity-id="${item.id}" data-gx="${item.gx}" data-gy="${item.gy}">
                    <div class="coc-standee-motion">
                        <div class="coc-badge-row">${item.badgesHtml}</div>
                        ${barHtml}
                        <div class="coc-entity-body ${bodyIdleCls}" style="animation-delay:${phaseDelay}s">
                            <span class="coc-entity-flip${item.facing < 0 ? ' coc-facing-left' : ''}">${item.emoji}</span>
                        </div>
                    </div>
                </div>`;
            entityLayer.appendChild(slot);

            // Re-enable smooth glide transitions after initial placement frame
            requestAnimationFrame(() => {
                slot.classList.remove('coc-no-pos-transition');
            });
            return;
        }

        // Existing entity: update ONLY what actually changed (never touches idle animations!)
        const prevGx = Number(slot.dataset.gx);
        const prevGy = Number(slot.dataset.gy);
        const moved = prevGx !== item.gx || prevGy !== item.gy;

        if (moved) {
            const tileDist = Math.hypot(item.gx - prevGx, item.gy - prevGy);
            slot.dataset.gx = String(item.gx);
            slot.dataset.gy = String(item.gy);
            slot.style.setProperty('--gx', String(item.gx));
            slot.style.setProperty('--gy', String(item.gy));
            slot.style.zIndex = String(20 + item.gy * 2 + (item.isProp ? 0 : 1));

            const standee = slot.querySelector('.coc-standee');
            if (standee) {
                standee.dataset.gx = String(item.gx);
                standee.dataset.gy = String(item.gy);
            }

            // Parabolic vertical hop arc while CSS left/top glides smoothly across the grid
            if (!reducedMotion && !item.isProp) {
                const motion = slot.querySelector('.coc-standee-motion');
                if (motion) {
                    const hopPx = item.isFlying ? 8 : Math.min(28, 12 + tileDist * 6);
                    motion.animate([
                        { transform: 'translateY(0px) scale(0.95, 1.06)' },
                        { transform: `translateY(${-hopPx}px) scale(1.05, 0.95)`, offset: 0.48 },
                        { transform: 'translateY(2px) scale(1.10, 0.88)', offset: 0.86 },
                        { transform: 'translateY(0px) scale(1, 1)' }
                    ], { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
                }
                if (!item.isFlying && typeof spawnDustPuff === 'function') {
                    const pt = typeof _getStandeeScreenPoint === 'function' ? _getStandeeScreenPoint(item.gx, item.gy, item.id) : null;
                    if (pt) spawnDustPuff(pt.x, pt.y + 12);
                }
            }
        }

        // Update HP bar smoothly in place (CSS transition glides width!)
        if (item.hpPct !== null) {
            const bar = slot.querySelector(`.${item.barClass}`);
            const targetW = `${Math.max(0, Math.min(100, item.hpPct))}%`;
            if (bar && bar.style.width !== targetW) {
                bar.style.width = targetW;
            }
        }

        // Update status badges only when changed
        const badgeRow = slot.querySelector('.coc-badge-row');
        if (badgeRow && badgeRow.innerHTML !== item.badgesHtml) {
            badgeRow.innerHTML = item.badgesHtml;
        }

        // Update facing flip & emoji only when changed
        const flipEl = slot.querySelector('.coc-entity-flip');
        if (flipEl) {
            flipEl.classList.toggle('coc-facing-left', item.facing < 0);
            if (flipEl.textContent !== item.emoji) flipEl.textContent = item.emoji;
        }

        // Update flying state if toggled mid-battle (e.g., Zephyr's Ascension / Living Cloud)
        const standeeEl = slot.querySelector('.coc-standee');
        const shadowEl = slot.querySelector('.coc-ground-shadow');
        if (standeeEl) standeeEl.classList.toggle('coc-flying', Boolean(item.isFlying));
        if (shadowEl) {
            shadowEl.classList.toggle('coc-shadow-flying', Boolean(item.isFlying));
            shadowEl.classList.toggle('coc-shadow-idle', !item.isProp && !item.isFlying);
        }
    });
}

function renderBattleGrid(highlightTargets = false, highlightType = 'magic') {
    if (!gameState.gridLayout || gameState.gridWidth <= 0) return;

    try {
        const cols = gameState.gridWidth;
        const rows = gameState.gridHeight;

        // 1. Determine Camera Perspective & Biome Arena Theme
        let cameraMode = gameState.battleCameraMode;
        if (!cameraMode) {
            try { cameraMode = localStorage.getItem('cocBattleCameraMode'); } catch (e) {}
            if (!['2.5d', 'iso', '2d'].includes(cameraMode)) cameraMode = '2.5d';
            gameState.battleCameraMode = cameraMode;
        }
        const activeTheme = gameState.isDungeon
            ? (gameState.currentDungeon || 'olympus_mons')
            : (preTrainingState !== null ? 'town' : (BIOMES[gameState.currentBiome]?.theme || 'default'));

        // 2. Reuse Existing Persistent Battle Stage If Already Mounted (Eliminates Animation Reset!)
        let stage = document.getElementById('battle-stage');
        let gridContainer = document.getElementById('battle-grid');
        let entityLayer = document.getElementById('battle-entity-layer');
        const isReusingStage = Boolean(
            stage &&
            gridContainer &&
            entityLayer &&
            mainView &&
            mainView.contains(stage) &&
            Number(gridContainer.dataset.cols) === cols &&
            Number(gridContainer.dataset.rows) === rows
        );

        if (!isReusingStage) {
            const template = document.getElementById('template-battle').content.cloneNode(true);
            stage = template.getElementById('battle-stage');
            gridContainer = template.getElementById('battle-grid');
            const ambientContainer = template.getElementById('battle-ambient-fx');
            gridContainer.innerHTML = '';

            if (stage) {
                stage.setAttribute('data-camera', cameraMode);
                stage.classList.add(`arena-${activeTheme}`);
                stage.querySelectorAll('.camera-mode-btn[data-cam]').forEach(btn => {
                    btn.classList.toggle('active', btn.dataset.cam === cameraMode);
                });
                const vfxEnabled = !(typeof _prefersReducedMotion === 'function' && _prefersReducedMotion());
                document.body.classList.toggle('coc-vfx-off', !vfxEnabled);
                const vfxBtn = stage.querySelector('#battle-vfx-toggle-btn');
                if (vfxBtn) vfxBtn.classList.toggle('active', vfxEnabled);
            }

            // Ambient Arena Particles (created once per battle mount so they drift continuously)
            if (ambientContainer && !(typeof _prefersReducedMotion === 'function' && _prefersReducedMotion())) {
                const moteColors = {
                    forest: '#86efac', volcano: '#fb923c', olympus_mons: '#fde047',
                    necropolis: '#c084fc', void: '#a855f7', cave: '#fcd34d',
                    mountain: '#e0f2fe', town: '#fde68a', default: '#dbeafe'
                };
                const moteColor = moteColors[activeTheme] || '#dbeafe';
                let motesHtml = '';
                for (let m = 0; m < 8; m++) {
                    const left = 6 + ((m * 13) % 88);
                    const size = 3 + (m % 3) * 1.5;
                    const dur = 4.5 + (m % 4) * 1.4;
                    const delay = -(m * 0.9);
                    motesHtml += `<span class="coc-ambient-mote" style="left:${left}%; top:${(m % 3) * 8}%; width:${size}px; height:${size}px; background:${moteColor}; box-shadow: 0 0 8px ${moteColor}; animation-duration:${dur}s; animation-delay:${delay}s;"></span>`;
                }
                ambientContainer.innerHTML = motesHtml;
            }

            gridContainer.className = 'grid gap-1 mx-auto content-center justify-center flex-shrink-0';
            gridContainer.dataset.cols = String(cols);
            gridContainer.dataset.rows = String(rows);
            gridContainer.style.setProperty('--grid-cols', String(cols));
            gridContainer.style.setProperty('--grid-rows', String(rows));
            gridContainer.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
            gridContainer.style.gridTemplateRows = `repeat(${rows}, 1fr)`;

            const hasFinePointer = window.matchMedia('(pointer: fine)').matches;

            // Create persistent grid cells once with dynamic event handlers
            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    const cell = document.createElement('div');
                    cell.dataset.x = String(x);
                    cell.dataset.y = String(y);

                    if (gameState.gridLayout[y * cols + x] === 1) {
                        cell.className = `w-full h-full relative grid-cell flex items-center justify-center${(x + y) % 2 === 1 ? ' tile-alt' : ''}`;

                        cell.addEventListener('click', (e) => {
                            if (!gameState.action) {
                                if (player.x === x && player.y === y) showPlayerInfo(player, e);
                                else {
                                    const en = currentEnemies.find(en => en && en.x === x && en.y === y && en.isAlive());
                                    const al = player.npcAlly;
                                    if (en) showEnemyInfo(en, e);
                                    else if (al && al.hp > 0 && !al.isFled && al.x === x && al.y === y) showAllyInfo(al, e);
                                }
                            }
                            handleCellClick(x, y);
                        });
                    } else {
                        cell.className = 'w-full h-full relative grid-cell-empty';
                    }
                    gridContainer.appendChild(cell);
                }
            }

            // Delegated hover tracking on #battle-grid prevents rapid 3D/ISO flicker
            if (hasFinePointer) {
                let hoveredCellEl = null;
                let hoveredKey = null;

                const clearGridHover = () => {
                    if (hoveredCellEl) {
                        hoveredCellEl.classList.remove('coc-tile-hover');
                        hoveredCellEl = null;
                    }
                    if (hoveredKey !== null) {
                        hoveredKey = null;
                        if (gameState.action === 'magic_cast' || gameState.action === 'skill_target') {
                            previewAoE(0, 0, false);
                        } else if (typeof hideTooltip === 'function') {
                            hideTooltip();
                        }
                    }
                };

                gridContainer.addEventListener('pointermove', (e) => {
                    if (e.pointerType !== 'mouse') return;
                    const cell = e.target.closest('.grid-cell');
                    if (!cell || !gridContainer.contains(cell)) {
                        clearGridHover();
                        return;
                    }

                    const cx = Number(cell.dataset.x);
                    const cy = Number(cell.dataset.y);
                    const nextKey = `${cx},${cy}`;
                    if (nextKey === hoveredKey) return;

                    if (hoveredCellEl) hoveredCellEl.classList.remove('coc-tile-hover');
                    hoveredCellEl = cell;
                    hoveredCellEl.classList.add('coc-tile-hover');
                    hoveredKey = nextKey;

                    if (gameState.action === 'magic_cast' || gameState.action === 'skill_target') {
                        previewAoE(cx, cy, true);
                    } else if (!gameState.action) {
                        if (player.x === cx && player.y === cy) showPlayerInfo(player, e);
                        else {
                            const en = currentEnemies.find(en => en && en.x === cx && en.y === cy && en.isAlive());
                            const al = player.npcAlly;
                            if (en) showEnemyInfo(en, e);
                            else if (al && al.hp > 0 && !al.isFled && al.x === cx && al.y === cy) showAllyInfo(al, e);
                            else if (typeof hideTooltip === 'function') hideTooltip();
                        }
                    }
                });

                gridContainer.addEventListener('pointerleave', clearGridHover);
            }

            // Append Persistent Entity Layer as the final child of #battle-grid
            entityLayer = document.createElement('div');
            entityLayer.id = 'battle-entity-layer';
            gridContainer.appendChild(entityLayer);

            renderBattleActions(template);
            render(template);
            mainView.classList.remove('p-6', 'p-4', 'overflow-y-auto');
            mainView.classList.add('p-1.5', 'overflow-hidden');

            // Refresh live DOM references post-mount
            stage = document.getElementById('battle-stage');
            gridContainer = document.getElementById('battle-grid');
            entityLayer = document.getElementById('battle-entity-layer');

            fitBattleGridToStage();
            if (typeof applyBattlefieldTransform === 'function') applyBattlefieldTransform(false);
            if (typeof initBattleStageZoomPan === 'function') initBattleStageZoomPan();
        } else {
            // Reusing mounted stage: update action buttons only if mode changed
            renderBattleActions(document);
        }

        // 3. Pre-calculate Highlight Sets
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
                walkableSet.add(`${player.x},${player.y}`);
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

        // 4. Reconcile Floor Tile Highlights, Auras & Ground Traps In-Place
        const ally = player.npcAlly;
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                if (gameState.gridLayout[y * cols + x] !== 1) continue;
                const cell = gridContainer.children[y * cols + x];
                if (!cell || !cell.classList.contains('grid-cell')) continue;

                const key = `${x},${y}`;
                const isPlayerTile = player.x === x && player.y === y;
                const isDroneTile = (gameState.activeDrone?.isAlive() && gameState.activeDrone.x === x && gameState.activeDrone.y === y) ||
                                    (gameState.npcActiveDrone?.isAlive() && gameState.npcActiveDrone.x === x && gameState.npcActiveDrone.y === y);
                const enemy = !isPlayerTile && !isDroneTile ? currentEnemies.find(e => e && e.x === x && e.y === y && e.isAlive()) : null;
                const isAllyTile = !isPlayerTile && !isDroneTile && !enemy && Boolean(ally && ally.hp > 0 && !ally.isFled && ally.x === x && ally.y === y);
                const hasCombatant = isPlayerTile || isDroneTile || Boolean(enemy) || isAllyTile;

                const gridObject = gameState.gridObjects.find(o => o && o.x === x && o.y === y);
                const hasTempObs = Boolean(gameState.tempObstacles?.some(obs => obs.x === x && obs.y === y));
                const hasTempHaz = Boolean(gameState.tempHazards?.some(haz => haz.x === x && haz.y === y));

                // Toggle highlight & occupancy classes in place (zero CSS animation restarts)
                cell.classList.toggle('attackable', attackableSet.has(key) || groundItemTargetSet.has(key));
                cell.classList.toggle('magic-attackable', magicTargetSet.has(key));
                cell.classList.toggle('item-attackable', itemTargetSet.has(key));
                cell.classList.toggle('item-targetable-ally', healTargetSet.has(key));
                cell.classList.toggle('walkable', walkableSet.has(key));
                cell.classList.toggle('player', isPlayerTile);
                cell.classList.toggle('enemy', Boolean(enemy));
                cell.classList.toggle('ally', isDroneTile || isAllyTile);
                cell.classList.toggle('coc-boss-aura', Boolean(enemy?.isBoss));
                cell.classList.toggle('unstable-fire', Boolean(gridObject?.subtype === 'unstable_fire'));
                cell.classList.toggle('obstacle', Boolean(!hasCombatant && gridObject?.type === 'obstacle'));
                cell.classList.toggle('terrain', Boolean(!hasCombatant && gridObject?.type === 'terrain'));
                cell.classList.toggle('totem', Boolean(!hasCombatant && gridObject?.type === 'totem'));
                cell.classList.toggle('bg-red-950', hasTempObs);
                cell.classList.toggle('border-orange-500', hasTempObs);
                cell.classList.toggle('bg-yellow-900/40', hasTempHaz);
                cell.classList.toggle('border-yellow-400', hasTempHaz);
                cell.classList.toggle('border-dashed', hasTempHaz);

                // Custom tile accents (player tileColor, magma pool, spritefire glow)
                if (isPlayerTile && player.tileColor) {
                    cell.style.boxShadow = `inset 0 0 18px ${player.tileColor}, 0 0 8px ${player.tileColor}`;
                    cell.style.borderColor = player.tileColor;
                } else if (!hasCombatant && gridObject?.subtype === 'spritefire') {
                    cell.style.boxShadow = 'inset 0 0 15px rgba(255, 100, 0, 0.45)';
                    cell.style.borderColor = '';
                } else {
                    cell.style.boxShadow = '';
                    cell.style.borderColor = '';
                }
                cell.style.background = gridObject?.subtype === 'magma'
                    ? 'radial-gradient(circle, rgba(234,88,12,0.75) 0%, rgba(124,45,18,0.6) 100%)'
                    : '';

                // Floor overlay HTML (only updated if changed!)
                let floorHtml = '';
                if (hasTempObs) {
                    floorHtml += '<div class="absolute inset-0 flex items-center justify-center text-2xl opacity-75 pointer-events-none z-10">🔥</div>';
                }
                if (gridObject) {
                    if (gridObject.type === 'trap' || gridObject.type === 'hazard') {
                        floorHtml += `<div class="absolute inset-0 flex items-center justify-center text-xl opacity-85 pointer-events-none z-10">${gridObject.emoji || '⚠️'}</div>`;
                    } else if (gridObject.type === 'portal') {
                        floorHtml += `<div class="absolute inset-0 flex items-center justify-center text-3xl z-10 pointer-events-none filter drop-shadow-[0_0_10px_rgba(168,85,247,1)] animate-pulse">${gridObject.emoji || '🌀'}</div>`;
                    } else if (gridObject.type === 'terrain' && !hasCombatant) {
                        floorHtml += `<div class="text-xl opacity-55 pointer-events-none select-none">${gridObject.emoji || '🔳'}</div>`;
                    } else if (hasCombatant && ['obstacle', 'terrain', 'totem', 'minion', 'structure'].includes(gridObject.type)) {
                        floorHtml += `<div class="absolute bottom-0 right-0 text-sm opacity-60 z-10 pointer-events-none grayscale">${gridObject.emoji || 'O'}</div>`;
                    }
                }

                if (cell.dataset.floorHtml !== floorHtml) {
                    cell.dataset.floorHtml = floorHtml;
                    cell.innerHTML = floorHtml;
                }
            }
        }

        // 5. Reconcile Persistent Upright 2.5D Standees In-Place
        _reconcileBattleEntities(entityLayer, cols, rows);
    } catch (e) {
        console.error("Critical Render Crash intercepted:", e);
        isProcessingAction = false;
        gameState.isPlayerTurn = true;
    }
}

/**
 * Dynamically fits #battle-grid to the exact pixel space inside #battle-stage
 * (above #battle-actions) and applies `gameState.battleZoom` directly to layout
 * dimensions and `--cell-size` so zoomed emojis render at crisp native vector resolution.
 */
function fitBattleGridToStage() {
    const stage = document.getElementById('battle-stage');
    const grid = document.getElementById('battle-grid');
    if (!stage || !grid || !gameState.gridWidth || !gameState.gridHeight) return;

    const cols = gameState.gridWidth;
    const rows = gameState.gridHeight;
    const ratio = cols / rows;
    const cam = stage.getAttribute('data-camera') || '2.5d';
    const zoom = Math.min(2.4, Math.max(0.7, Number(gameState.battleZoom) || 1));

    const padX = cam === 'iso' ? 40 : 24;
    const padY = cam === '2d' ? 24 : (cam === 'iso' ? 44 : 40);

    const maxW = Math.max(140, stage.clientWidth - padX);
    const maxH = Math.max(140, stage.clientHeight - padY);

    let gridW;
    let gridH;
    if (maxW / maxH > ratio) {
        gridH = maxH;
        gridW = gridH * ratio;
    } else {
        gridW = maxW;
        gridH = gridW / ratio;
    }

    gridW = Math.floor(gridW * zoom);
    gridH = Math.floor(gridH * zoom);

    grid.style.width = `${gridW}px`;
    grid.style.height = `${gridH}px`;
    grid.style.maxWidth = 'none';
    grid.style.maxHeight = 'none';

    const cellPx = Math.max(16, Math.floor(Math.min(gridW / cols, gridH / rows)));
    grid.style.setProperty('--cell-size', `${cellPx}px`);
}

if (typeof window !== 'undefined' && !window._cocBattleResizeBound) {
    window._cocBattleResizeBound = true;
    window.addEventListener('resize', () => {
        if (typeof gameState !== 'undefined' && gameState.currentView === 'battle') {
            fitBattleGridToStage();
            if (typeof applyBattlefieldTransform === 'function') applyBattlefieldTransform(false, false);
        }
    });
}

function renderBattleActions(root) {
    const actionsContainer = root.getElementById ? root.getElementById('battle-actions') : document.getElementById('battle-actions');
    if (!actionsContainer) return;

    const modeKey = player.statusEffects.swallowed
        ? 'swallowed'
        : (gameState.isMovementOnlyTurn ? 'swiftness' : (gameState.isDungeon ? 'dungeon' : 'normal'));

    if (actionsContainer.dataset.modeKey === modeKey) return;
    actionsContainer.dataset.modeKey = modeKey;
    actionsContainer.className = 'grid grid-cols-3 gap-1.5 justify-items-center w-full max-w-[500px] mx-auto flex-shrink-0';

    if (modeKey === 'swallowed') {
        actionsContainer.innerHTML = `<button type="button" onclick="struggleSwallow()" class="btn btn-action w-full rounded-full col-span-3 px-4 py-1.5 text-sm">Struggle!</button>`;
    } else if (modeKey === 'swiftness') {
        actionsContainer.innerHTML = `<button type="button" onclick="battleAction('move')" class="btn btn-primary rounded-full px-3 py-1.5 w-full text-sm col-span-3">Move (Swiftness)</button>`;
    } else {
        const fleeClass = gameState.isDungeon
            ? "btn bg-gray-600 text-gray-400 cursor-not-allowed opacity-50 rounded-full px-3 py-1.5 w-full text-sm"
            : "btn btn-flee rounded-full px-3 py-1.5 w-full text-sm";

        actionsContainer.innerHTML = `
            <button type="button" onclick="battleAction('move')" class="btn btn-primary rounded-full px-3 py-1.5 w-full text-sm">Move</button>
            <button type="button" onclick="battleAction('attack')" class="btn btn-action rounded-full px-3 py-1.5 w-full text-sm">Attack</button>
            <button type="button" onclick="battleAction('magic')" class="btn btn-magic rounded-full px-3 py-1.5 w-full text-sm">Magic</button>
            <button type="button" onclick="battleAction('skills')" class="btn btn-primary rounded-full px-3 py-1.5 w-full text-sm">Skills</button>
            <button type="button" onclick="battleAction('item')" class="btn btn-item rounded-full px-3 py-1.5 w-full text-sm">Item</button>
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
    if (window._battlePanSuppressClickUntil && Date.now() < window._battlePanSuppressClickUntil) return;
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