// rendering_core.js
// Part 1 of 4 of the split Rendering System:
// Shared UI tab state, Vanity Mirror modal, Sidebar Stats HUD, Character Sheet &
// Stat Allocation, Character Creation, Inventory, Settings, Graveyard, Changelog,
// Bestiary, Betty Dialogue, and View Routing.

// =============================================================================
// SECTION 1: SHARED UI TAB STATE & SETTERS
// =============================================================================

let statAllocationAmount = 1;
let storageSortOrder = 'category';

let inventoryActiveTab = 'consumables';
let sellActiveTab = 'consumables';
let storagePlayerInvTab = 'consumables';
let storageChestTab = 'consumables';
let shopActiveTab = 'all';
let blacksmithActiveTab = 'all';
let blackMarketActiveTab = 'all';
let sageTowerActiveTab = 'all';
let enchanterActiveTab = 'all';

function setStorageSortOrder(order) {
    storageSortOrder = order;
    renderHouseStorage();
}

window.setStoragePlayerInvTab = function(tabName) {
    storagePlayerInvTab = tabName;
    renderHouseStorage();
};

window.setStorageChestTab = function(tabName) {
    storageChestTab = tabName;
    renderHouseStorage();
};

window.setShopTab = function(tabName) {
    shopActiveTab = tabName;
    renderShop('store');
};

window.setBlacksmithTab = function(tabName) {
    blacksmithActiveTab = tabName;
    if (tabName === 'craft') renderBlacksmithCraft();
    else renderBlacksmithBuy();
};

window.setBlackMarketTab = function(tabName) {
    blackMarketActiveTab = tabName;
    renderShop('black_market');
};

window.setSageTowerTab = function(tabName) {
    sageTowerActiveTab = tabName;
    renderSageTowerBuy();
};

window.setEnchanterTab = function(tabName) {
    enchanterActiveTab = tabName;
    renderEnchanterShop();
};

window.setInventoryTab = function(tabName) {
    inventoryActiveTab = tabName;
    renderInventory();
};

window.setSellTab = function(tabName) {
    sellActiveTab = tabName;
    renderSell();
};

// =============================================================================
// SECTION 2: VANITY MIRROR MODAL
// =============================================================================

window.openMirror = function() {
    const modal = document.getElementById('mirror-modal');
    if (!modal) {
        addToLog("The mirror seems cracked... (Missing HTML Modal)", "text-red-400");
        return;
    }

    const nameInput = document.getElementById('mirror-name-input');
    const iconInput = document.getElementById('mirror-icon-input');
    const colorInput = document.getElementById('mirror-color-input');
    const colorPreview = document.getElementById('mirror-color-preview');

    if (nameInput) nameInput.value = player.name || "Wanderer";
    if (iconInput) iconInput.value = player.icon || getPlayerEmoji();

    const currentColor = player.tileColor || '#16a34a';
    if (colorInput) {
        colorInput.value = currentColor;
        colorInput.oninput = (e) => {
            if (colorPreview) {
                colorPreview.textContent = e.target.value;
                colorPreview.style.color = e.target.value;
            }
        };
    }
    if (colorPreview) {
        colorPreview.textContent = currentColor;
        colorPreview.style.color = currentColor;
    }

    modal.classList.remove('hidden');
};

window.closeMirror = function() {
    document.getElementById('mirror-modal')?.classList.add('hidden');
};

window.saveMirrorChanges = function() {
    const nameInput = document.getElementById('mirror-name-input');
    const iconInput = document.getElementById('mirror-icon-input');
    const colorInput = document.getElementById('mirror-color-input');

    const newName = nameInput ? nameInput.value.trim() : player.name;
    const newIcon = iconInput ? iconInput.value.trim() : player.icon;
    const newColor = colorInput ? colorInput.value : player.tileColor;

    if (!newName) {
        addToLog("Reflections cannot be nameless...", "text-red-400");
        return;
    }

    player.name = newName;

    // Preserves multi-codepoint grapheme clusters (such as ZWJ emojis like 🧙‍♂️)
    if (newIcon && newIcon.length > 0) {
        if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
            const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
            const firstGrapheme = segmenter.segment(newIcon)[Symbol.iterator]().next().value?.segment;
            if (firstGrapheme) player.icon = firstGrapheme;
        } else {
            player.icon = newIcon.slice(0, 12);
        }
    }

    player.tileColor = newColor;
    addToLog("You step away from the mirror, looking... different.", "text-purple-400");
    closeMirror();

    updateStatsView();
    if (typeof renderHouse === 'function' && gameState.currentView === 'house') renderHouse();
    saveGame();
};

// =============================================================================
// SECTION 3: SIDEBAR STATS HUD
// =============================================================================

function getWeaponStatsString(weapon) {
    if (!weapon || !weapon.name) return 'None';

    const stats = [];
    let damageString = `${weapon.damage[0]}d${weapon.damage[1]}`;
    const elementText = player.weaponElement !== 'none'
        ? ` <span class="font-bold text-cyan-300">[${capitalize(player.weaponElement)}]</span>`
        : '';

    if (player.weaponElement !== 'none') damageString += ' + 1d8';
    stats.push(damageString);

    if (weapon.range) stats.push(`Range: ${weapon.range}`);
    if (weapon.effect?.critChance) stats.push(`Crit: ${Math.round(weapon.effect.critChance * 100)}%`);
    if (weapon.effect?.armorPierce) stats.push(`Pierce: ${Math.round(weapon.effect.armorPierce * 100)}%`);

    return `${weapon.name} (${stats.join(', ')})${elementText}`;
}

function getCatalystStatsString(catalyst) {
    if (!catalyst || !catalyst.name || catalyst.name === 'None') return 'None';

    const stats = [];
    if (catalyst.effect?.spell_amp) stats.push(`+${catalyst.effect.spell_amp} Dice`);
    if (catalyst.effect?.mana_discount) stats.push(`-${catalyst.effect.mana_discount} Cost`);
    if (catalyst.effect?.hp_regen_percent) stats.push(`+${Math.round(catalyst.effect.hp_regen_percent * 100)}% HP/t`);
    if (catalyst.effect?.mp_regen_percent) stats.push(`+${Math.round(catalyst.effect.mp_regen_percent * 100)}% MP/t`);
    if (catalyst.effect?.spell_crit_chance) stats.push(`${Math.round(catalyst.effect.spell_crit_chance * 100)}% Crit`);
    if (catalyst.effect?.spell_vamp) stats.push('Vamp');
    if (catalyst.effect?.spell_penetration) stats.push('Pen');
    if (catalyst.effect?.overdrive) stats.push('Overdrive');
    if (catalyst.effect?.spell_weaver) stats.push('Weaver');

    return `${catalyst.name}${stats.length > 0 ? ` (${stats.join(', ')})` : ''}`;
}

function updateStatsView() {
    if (!player) return;

    const elements = {
        name: $('#player-name'), details: $('#player-details'), level: $('#player-level'), gold: $('#player-gold'),
        hp: $('#player-hp-text'), mp: $('#player-mp-text'), xp: $('#player-xp-text'), weapon: $('#equipped-weapon'),
        catalyst: $('#equipped-catalyst'), armor: $('#equipped-armor'), shield: $('#equipped-shield'), lure: $('#equipped-lure'),
        questTracker: $('#quest-tracker'), legacyQuestTracker: $('#legacy-quest-tracker')
    };
    if (!elements.name || !elements.hp) return;

    elements.name.textContent = player.name;

    const detailsText = [];
    if (player.gender) detailsText.push(player.gender);
    if (player.race) {
        detailsText.push(player.race);
        if (player.race === 'Elementals' && player.elementalAffinity) {
            detailsText.push(`(${capitalize(player.elementalAffinity)})`);
        }
    }
    if (player.class) detailsText.push(player.class);
    if (player.background) detailsText.push(player.background);
    if (player.difficulty) detailsText.push(capitalize(player.difficulty));
    elements.details.textContent = detailsText.join(' | ');

    elements.level.textContent = player.level;
    elements.gold.textContent = player.gold;
    elements.hp.textContent = `${player.hp} / ${player.maxHp}`;
    elements.mp.textContent = `${player.mp} / ${player.maxMp}`;
    elements.xp.textContent = `${player.xp} / ${player.xpToNextLevel}`;

    const pct = (cur, max) => max > 0 ? Math.max(0, Math.min(100, ((Number(cur) || 0) / max) * 100)) : 0;
    $('#player-hp-bar').style.width = `${pct(player.hp, player.maxHp)}%`;
    $('#player-mp-bar').style.width = `${pct(player.mp, player.maxMp)}%`;
    $('#player-xp-bar').style.width = `${pct(player.xp, player.xpToNextLevel)}%`;

    elements.weapon.innerHTML = getWeaponStatsString(player.equippedWeapon);
    elements.catalyst.textContent = getCatalystStatsString(player.equippedCatalyst);

    const armor = player.equippedArmor || ARMOR['travelers_garb'];
    const armorStats = [`Def: ${armor.defense}`];
    if (armor.magicDefense) armorStats.push(`MagDef: ${armor.magicDefense}`);
    if (armor.blockChance > 0) armorStats.push(`Block: ${Math.round(armor.blockChance * 100)}%`);
    if (armor.effect?.type === 'dodge') armorStats.push(`Dodge: ${Math.round(armor.effect.chance * 100)}%`);
    const armorEl = player.armorElement !== 'none' ? ` <span class="font-bold text-cyan-300">[${capitalize(player.armorElement)}]</span>` : '';
    elements.armor.innerHTML = `${armor.name} (${armorStats.join(', ')})${armorEl}`;

    const shield = player.equippedShield || SHIELDS['no_shield'];
    const shieldStats = [`Def: ${shield.defense}`];
    if (shield.magicDefense) shieldStats.push(`MagDef: ${shield.magicDefense}`);
    if (shield.blockChance > 0) shieldStats.push(`Block: ${Math.round(shield.blockChance * 100)}%`);
    if (shield.effect?.type === 'parry') shieldStats.push(`Parry: ${Math.round(shield.effect.chance * 100)}%`);
    const shieldEl = player.shieldElement !== 'none' ? ` <span class="font-bold text-cyan-300">[${capitalize(player.shieldElement)}]</span>` : '';
    elements.shield.innerHTML = `${shield.name} (${shieldStats.join(', ')})${shieldEl}`;

    elements.lure.textContent = LURES[player.equippedLure]?.name || 'None';

    if (player.activeQuest) {
        const quest = getQuestDetails(player.activeQuest);
        if (quest) {
            elements.questTracker.innerHTML = `<strong>Quest:</strong> ${quest.title} (${player.questProgress} / ${quest.required})`;
        } else {
            elements.questTracker.innerHTML = '';
        }
    } else {
        elements.questTracker.innerHTML = '';
    }

    const legacyQuest = LEGACY_QUESTS['collector_of_legend'];
    const completedCount = Object.keys(player.legacyQuestProgress || {}).length;
    elements.legacyQuestTracker.innerHTML = `<strong class="text-purple-400">Legacy:</strong> ${legacyQuest.title} (${completedCount} / ${legacyQuest.targets.length})`;

    updateDebugView();
}

// =============================================================================
// SECTION 4: CHARACTER SHEET & STAT ALLOCATION
// =============================================================================

function getStatDisplayMode() {
    if (player && (player.statDisplayMode === 'simple' || player.statDisplayMode === 'detailed')) {
        return player.statDisplayMode;
    }
    try {
        const saved = localStorage.getItem('cocStatDisplayMode');
        if (saved === 'simple' || saved === 'detailed') return saved;
    } catch (e) {}
    return 'simple';
}

window.setStatDisplayMode = function(mode) {
    const cleanMode = mode === 'detailed' ? 'detailed' : 'simple';
    if (player) player.statDisplayMode = cleanMode;
    try { localStorage.setItem('cocStatDisplayMode', cleanMode); } catch (e) {}
    addToLog(`Character Sheet set to <span class="font-bold">${cleanMode === 'detailed' ? 'Detailed Stats' : 'Simple Stats'}</span>.`, 'text-cyan-300');
    if (typeof saveGame === 'function') saveGame(false, false);
    if (gameState.currentView === 'settings') renderSettingsMenu(lastViewBeforeInventory);
    else if (gameState.currentView === 'character_sheet' || gameState.currentView === 'character_sheet_levelup') {
        renderCharacterSheet(gameState.currentView === 'character_sheet_levelup');
    }
};

function _buildCharSheetMainStats(currentStatPoints, disableAllocation = false) {
    const mainStats = ['vigor', 'focus', 'stamina', 'strength', 'intelligence', 'luck'];
    return mainStats.map(stat => {
        const bonusKey = 'bonus' + capitalize(stat);
        const totalStat = (player[stat] || 0) + (player[bonusKey] || 0);
        const spentThisSession = (player[bonusKey] || 0) - (characterSheetOriginalStats[bonusKey] || 0);
        const canDecrease = !disableAllocation && spentThisSession >= statAllocationAmount;
        const canIncrease = !disableAllocation && currentStatPoints >= statAllocationAmount;

        return `<div class="grid grid-cols-3 items-center bg-slate-800 px-1 py-0.5 rounded">
            <span class="font-semibold capitalize text-sm col-span-1">${stat}</span>
            <div class="col-span-2 flex items-center justify-end">
                <button type="button" onclick="deallocatePoint('${stat}', statAllocationAmount)" class="btn btn-action text-sm py-0 px-2 leading-none w-7 h-7" ${!canDecrease ? 'disabled' : ''}>-</button>
                <span class="text-sm mx-1 w-8 text-center font-semibold">${totalStat}</span>
                <button type="button" onclick="allocatePoint('${stat}', statAllocationAmount)" class="btn btn-primary text-sm py-0 px-2 leading-none w-7 h-7" ${!canIncrease ? 'disabled' : ''}>+</button>
            </div>
        </div>`;
    }).join('');
}

/**
 * Builds the compact Derived Stats summary rows for Simple Stats mode.
 */
function _buildCharSheetDerivedStats() {
    const moveSpeed = typeof player.getMovementSpeed === 'function' ? player.getMovementSpeed() : 3;
    const rows = [
        ['Max HP', player.maxHp, 'text-red-300'],
        ['Max MP', player.maxMp, 'text-blue-300'],
        ['Phys Defense', Math.floor(player.physicalDefense), 'text-gray-200'],
        ['Mag Defense', Math.floor(player.magicalDefense), 'text-purple-200'],
        ['Phys Dmg Bonus', `+${player.physicalDamageBonus}`, 'text-orange-300'],
        ['Mag Dmg Bonus', `+${player.magicalDamageBonus}`, 'text-cyan-300'],
        ['Crit Chance', `${(player.critChance * 100).toFixed(1)}%`, 'text-yellow-300'],
        ['Evasion Chance', `${(player.evasionChance * 100).toFixed(1)}%`, 'text-teal-300'],
        ['Debuff Resist', `${(player.resistanceChance * 100).toFixed(1)}%`, 'text-indigo-300'],
        ['Move Speed', `${moveSpeed} tiles`, 'text-green-300']
    ];

    return rows.map(([label, value, colorClass]) => `
        <div class="flex justify-between text-xs border-b border-slate-700/40 last:border-b-0 py-0.5">
            <span class="text-gray-300">${label}</span>
            <span class="font-mono font-semibold ${colorClass}">${value}</span>
        </div>`).join('');
}

/**
 * Builds the Racial Passive and Class Signature Ability HTML blocks for the Character Sheet.
 */
function _buildCharSheetAbilities() {
    const raceData = typeof RACES !== 'undefined' ? RACES[player.race] : null;
    const passive = raceData?.passive;
    let racialPassiveHtml = `<p class="text-gray-500 italic">None</p>`;

    if (passive) {
        const isEvolved = player.level >= 20;
        const affinityTag = (player.race === 'Elementals' && player.elementalAffinity)
            ? ` <span class="text-cyan-300">[${capitalize(player.elementalAffinity)}]</span>`
            : '';
        const evoHtml = passive.evolutionDescription
            ? `<p class="mt-1 text-[11px] ${isEvolved ? 'text-green-400' : 'text-gray-500'}"><strong>${isEvolved ? 'Evolved (Lv 20+):' : 'Evolves at Lv 20:'}</strong> ${passive.evolutionDescription}</p>`
            : '';

        racialPassiveHtml = `
            <p class="font-bold text-cyan-300">${passive.name}${affinityTag}</p>
            <p class="text-gray-300 mt-0.5">${passive.description}</p>
            ${evoHtml}`;
    }

    const sig = player.signatureAbilityData || (
        typeof CLASSES !== 'undefined' && player._classKey ? CLASSES[player._classKey]?.signatureAbility : null
    );
    let classAbilityHtml = `<p class="text-gray-500 italic">None</p>`;

    if (sig) {
        const costText = sig.cost > 0 ? ` • <span class="text-blue-400">${sig.cost} MP</span>` : '';
        classAbilityHtml = `
            <p class="font-bold text-yellow-300">${sig.name} <span class="text-[11px] text-gray-400 font-normal">(${capitalize(sig.type)})${costText}</span></p>
            <p class="text-gray-300 mt-0.5">${sig.description}</p>`;
    }

    return { racialPassiveHtml, classAbilityHtml };
}

/**
 * Builds the active kitchen meal buffs tracker shared by Simple and Detailed Stats views.
 */
function _buildCharSheetFoodBuffs() {
    const buffs = player?.foodBuffs || {};
    const entries = Object.entries(buffs).filter(([, data]) => data && data.duration > 0);

    if (entries.length === 0) {
        return `<p class="text-[11px] text-gray-500 italic">No active meal buffs.</p>`;
    }

    return entries.map(([stat, data]) => {
        const label = capitalize(stat.replace(/_/g, ' '));
        let valueText;
        if (stat === 'movement_speed') {
            valueText = `+${data.value} tiles`;
        } else if (stat.includes('regen_percent')) {
            valueText = `+${Math.round(data.value * 100)}%/turn`;
        } else {
            valueText = `+${Math.round((data.value - 1) * 100)}%`;
        }

        return `<div class="flex justify-between text-[11px] text-amber-300">
            <span>🍲 ${label}: <strong>${valueText}</strong></span>
            <span class="font-mono text-gray-400">${data.duration} enc</span>
        </div>`;
    }).join('');
}

function _buildDetailedStatsBreakdown(isInBattle) {
    const weapon = player.equippedWeapon || WEAPONS['fists'];
    const armor = player.equippedArmor || ARMOR['travelers_garb'];
    const shield = player.equippedShield || SHIELDS['no_shield'];
    const catalyst = player.equippedCatalyst || CATALYSTS['no_catalyst'];
    const toggles = player.skillToggles || {};
    const effects = player.statusEffects || {};

    // Live combat defense snapshots
    const physDefStats = typeof player._getDefenseStats === 'function'
        ? player._getDefenseStats(false, 'none')
        : { dodge: player.evasionChance, parry: 0, block: 0, flatDef: player.physicalDefense, gearPercent: 0, damageMultiplier: 1 };
    const magDefStats = typeof player._getDefenseStats === 'function'
        ? player._getDefenseStats(true, 'none')
        : { dodge: player.evasionChance, parry: 0, block: 0, flatDef: player.magicalDefense, gearPercent: 0, damageMultiplier: 1 };

    // 1. Attribute Breakdown (Base + Allocated = Total)
    const attrRows = ['vigor', 'focus', 'stamina', 'strength', 'intelligence', 'luck'].map(stat => {
        const base = player[stat] || 0;
        const alloc = player['bonus' + capitalize(stat)] || 0;
        return `<div class="flex justify-between text-[11px] border-b border-slate-700/40 py-0.5">
            <span class="capitalize text-gray-300">${stat}</span>
            <span class="font-mono"><span class="text-gray-400">${base}</span> + <span class="text-green-400">${alloc}</span> = <strong class="text-white">${base + alloc}</strong></span>
        </div>`;
    }).join('');

    // 2. Offense & Scaling Breakdown
    const effDice = typeof getEffectiveWeaponDice === 'function' ? getEffectiveWeaponDice(weapon, player) : (weapon.damage || [1, 4]);
    let scalingVal = player.physicalDamageBonus;
    let scalingLabel = 'Strength';
    if (weapon.effect?.intScaling) {
        scalingVal += Math.floor(player.magicalDamageBonus * weapon.effect.intScaling);
        scalingLabel = `Str + ${Math.round(weapon.effect.intScaling * 100)}% Int`;
    } else if (weapon.effect?.adaptiveScaling && player.magicalDamageBonus > scalingVal) {
        scalingVal = player.magicalDamageBonus;
        scalingLabel = 'Adaptive (Int)';
    }
    const scaleMult = 1 + (scalingVal / 20);
    const scaleFlat = Math.floor(scalingVal / 5);

    // Active Offensive Multipliers
    let physMult = 1.0;
    const activeOffMods = [];
    const addOff = (label, mult) => { physMult *= mult; activeOffMods.push(`${label} (x${mult.toFixed(2)})`); };

    if (player.isSkillActive('muscle_control')) addOff('Kinetic Awakening', 1.05);
    if (player.isSkillActive('power_strengthening') && typeof STR_WEAPONS_CHECK !== 'undefined' && STR_WEAPONS_CHECK.includes(weapon.class)) addOff('Titanic Grip', 1.10);
    if (player.isSkillActive('dextrous_control') && typeof DEX_WEAPONS_CHECK !== 'undefined' && DEX_WEAPONS_CHECK.includes(weapon.class)) addOff('Flow State', 1.10);
    if (player.race === 'Dragonborn') addOff('Bloodline', player.level >= 20 ? 1.20 : 1.10);
    if (player.foodBuffs?.physical_damage) addOff('Meal', player.foodBuffs.physical_damage.value);
    if (toggles['barbaric_strength']) addOff('Reckless Abandon', 1.25);
    if (toggles['nihility_form']) addOff('Nihility Form', 1.25);
    if (toggles['avatar_of_tempest']) addOff('Avatar of Tempest', 1.30);
    if (effects.buff_strength) addOff('Flame Strength', effects.buff_strength.multiplier || 1.5);
    if (effects.buff_chaos_strength) addOff('Chaos Blood', effects.buff_chaos_strength.strMultiplier || 2.0);
    if (effects.buff_titan) addOff("Titan's Blood", effects.buff_titan.strMultiplier || 1.5);
    if (effects.buff_enrage) addOff('Enrage', 1.50);
    if (effects.buff_gore_howl) addOff('Gore-Crazed Howl', 1.50);
    if (effects.buff_crimson_penance) addOff('Crimson Penance', 1.25);
    if (effects.buff_stormhearted) addOff('Stormhearted', 1.30);
    if (effects.buff_magmatic_stress) addOff('Heating Rock', 1.25);
    if (effects.buff_lithic_aura) addOff('Lithic Aura', 1.25);
    if (effects.buff_final_horizon) addOff('Final Horizon', 1.25);
    if (effects.buff_valhalla) addOff("Einherjar's Vigor", effects.buff_valhalla.atkMult || 1.20);
    if (weapon.class === 'Curved Sword' && (player.curvedSwordMomentum || 0) > 0) {
        const mPer = weapon.key === 'unending_dance' ? 0.05 : 0.025;
        addOff(`Momentum x${player.curvedSwordMomentum}`, 1 + player.curvedSwordMomentum * mPer);
    }

    // Effective Crit & Pierce
    let effCrit = player.critChance + (weapon.class === 'Dagger' ? 0.10 : 0) + (weapon.effect?.critChance || 0);
    if (effects.buff_whetstone?.critEnable) effCrit += 0.10;
    if (effects.bonus_crit?.critChance) effCrit += effects.bonus_crit.critChance;
    if (effects.buff_sepulchral) effCrit += 0.25;
    if (player.isSkillActive('sharpened_dagger') && weapon.class === 'Dagger') effCrit += 0.10;
    if (toggles['precision_training'] && weapon.class === 'Dagger') effCrit += 0.10;
    if (effects.buff_shroud || effects.buff_voidwalker) effCrit *= 1.5;
    effCrit = Math.min(1.0, effCrit);

    let effPierce = (weapon.class === 'Thrusting Sword' ? 0.05 : 0) + (weapon.effect?.armorPierce || 0);
    if (player.weaponElement === 'void' || weapon.damageType === 'void') effPierce += 0.10;
    if (toggles['nihility_form']) effPierce += 0.10;
    if (toggles['piercing_fang'] && weapon.class === 'Thrusting Sword') effPierce += 0.10;
    if (typeof DEX_WEAPONS_CHECK !== 'undefined' && DEX_WEAPONS_CHECK.includes(weapon.class)) {
        if (player.isSkillActive('defense_exploitation')) effPierce += 0.05;
        if (player.isSkillActive('tailors_instinct')) effPierce += 0.05;
    }

    const spellAmp = (catalyst.effect?.spell_amp || 0) + (armor.effect?.spell_amp || 0);
    let mpDiscountPct = 0;
    if (player.isSkillActive('mana_control')) mpDiscountPct += 5;
    if (player.isSkillActive('higher_mana_control')) mpDiscountPct += 10;
    if (player.isSkillActive('innate_manipulation')) mpDiscountPct += 15;
    const flatMpDisc = (catalyst.effect?.mana_discount || 0) + (armor.effect?.mana_discount_flat || 0);

    // 3. Defense Deltas (Compare live combat values vs. base stats)
    const fmtDelta = (live, base, suffix = '') => {
        const diff = live - base;
        if (Math.abs(diff) < 0.05) return `<span class="text-white font-mono">${live}${suffix}</span>`;
        const sign = diff > 0 ? '+' : '';
        const col = diff > 0 ? 'text-green-400' : 'text-red-400';
        const dTxt = Number.isInteger(diff) ? `${sign}${diff}` : `${sign}${diff.toFixed(1)}`;
        return `<span class="${col} font-mono font-bold">${live}${suffix} <span class="text-[10px]">(${dTxt}${suffix})</span></span>`;
    };

    const baseMove = 3;
    const liveMove = player.getMovementSpeed();
    const isFlying = typeof _isPlayerFlying === 'function' ? _isPlayerFlying() : false;
    const isPhasing = typeof _isPlayerPhasing === 'function' ? _isPlayerPhasing() : false;
    const moveTags = [isFlying ? 'Flying' : null, isPhasing ? 'Phasing' : null].filter(Boolean).join(', ');

    // 4. Current Battle Changes (Active Statuses, Stances & Counters)
    const activeStatuses = Object.entries(effects).filter(([, v]) => v);
    const activeToggles = Object.entries(toggles).filter(([, on]) => on).map(([k]) => {
        const node = typeof SKILL_TREE !== 'undefined'
            ? Object.values(SKILL_TREE).find(n => n.effect?.toggle === k)
            : null;
        return node ? node.name : capitalize(k.replace(/_/g, ' '));
    });

    const counters = [];
    if (player.staticCharge > 0) counters.push(`⚡ Static Charge: ${player.staticCharge}/5 (+${player.staticCharge * 10}% Lightning)`);
    if (player.curvedSwordMomentum > 0) counters.push(`🌀 Blade Momentum: ${player.curvedSwordMomentum} stacks`);
    if (player.combatTags?.momentumStacks > 0) counters.push(`🔨 Hammer Momentum: ${player.combatTags.momentumStacks}/5`);
    if (player.combatTags?.hewingStacks > 0) counters.push(`🪓 Hewing Shred: ${player.combatTags.hewingStacks}/5`);
    if (player.rhythmStacks > 0) counters.push(`🎯 Rhythm of Ruin: ${player.rhythmStacks}/3`);
    if (isInBattle && player.tilesMovedThisTurn > 0) counters.push(`👣 Tiles Moved This Turn: ${player.tilesMovedThisTurn}`);

    const statusRowsHtml = activeStatuses.length === 0
        ? `<p class="text-[11px] text-gray-500 italic">No active battle buffs or debuffs.</p>`
        : activeStatuses.map(([k, eff]) => {
            const isBuff = k.startsWith('buff_') || eff.type === 'buff' || ['stonehide', 'alchemical_barrier', 'bonus_speed', 'bonus_crit', 'bonus_range'].includes(k);
            const dur = (eff.duration && eff.duration !== Infinity) ? `${eff.duration}t` : '∞';
            const label = eff.name || capitalize(k.replace(/^(buff_|debuff_)/, '').replace(/_/g, ' '));
            const icon = (typeof STATUS_ICONS !== 'undefined' && STATUS_ICONS[k]) || eff.icon || (isBuff ? '✨' : '💀');
            return `<div class="flex justify-between text-[11px] ${isBuff ? 'text-green-300' : 'text-red-400'}">
                <span>${icon} ${label}${eff.stacks ? ` (x${eff.stacks})` : ''}</span>
                <span class="font-mono text-gray-400">${dur}</span>
            </div>`;
        }).join('');

    return `
        <div class="space-y-1.5">
            <div class="bg-slate-800 p-2 rounded border border-slate-700">
                <h3 class="font-bold text-xs text-yellow-300 uppercase tracking-wider mb-1">Attributes (Base + Bonus)</h3>
                ${attrRows}
            </div>
            <div class="bg-slate-800 p-2 rounded border border-slate-700 space-y-0.5">
                <h3 class="font-bold text-xs text-orange-300 uppercase tracking-wider mb-1">Offense &amp; Magic Breakdown</h3>
                <div class="flex justify-between text-[11px]"><span>Weapon Dice:</span><span class="font-mono text-yellow-200">${effDice[0]}d${effDice[1]} ${player.weaponElement !== 'none' ? `[${capitalize(player.weaponElement)}]` : ''}</span></div>
                <div class="flex justify-between text-[11px]"><span>Scaling (${scalingLabel}):</span><span class="font-mono text-cyan-300">x${scaleMult.toFixed(2)} + ${scaleFlat}</span></div>
                <div class="flex justify-between text-[11px]"><span>Active Attack Mult:</span>${fmtDelta(Number(physMult.toFixed(2)), 1, 'x')}</div>
                <div class="flex justify-between text-[11px]"><span>Effective Crit / Pierce:</span><span class="font-mono text-white">${(effCrit * 100).toFixed(1)}% / ${(effPierce * 100).toFixed(0)}%</span></div>
                <div class="flex justify-between text-[11px]"><span>Spell Amp / MP Disc:</span><span class="font-mono text-purple-300">+${spellAmp} Dice / -${mpDiscountPct}%${flatMpDisc > 0 ? ` -${flatMpDisc}` : ''}</span></div>
                ${activeOffMods.length > 0 ? `<p class="text-[10px] text-amber-200/80 pt-1 border-t border-slate-700/60 leading-tight">Active: ${activeOffMods.join(' • ')}</p>` : ''}
            </div>
        </div>
        <div class="space-y-1.5 mt-1.5 md:mt-0">
            <div class="bg-slate-800 p-2 rounded border border-slate-700 space-y-0.5">
                <h3 class="font-bold text-xs text-cyan-300 uppercase tracking-wider mb-1">Defense &amp; Mobility (Live)</h3>
                <div class="flex justify-between text-[11px]"><span>Flat Phys Defense:</span>${fmtDelta(physDefStats.flatDef, Math.floor(player.physicalDefense))}</div>
                <div class="flex justify-between text-[11px]"><span>Flat Mag Defense:</span>${fmtDelta(magDefStats.flatDef, Math.floor(player.magicalDefense))}</div>
                <div class="flex justify-between text-[11px]"><span>Gear Mitigation (P / M):</span><span class="font-mono text-cyan-200">${Math.round(physDefStats.gearPercent * 100)}% / ${Math.round(magDefStats.gearPercent * 100)}%</span></div>
                <div class="flex justify-between text-[11px]"><span>Incoming Dmg Mult (P / M):</span><span class="font-mono ${physDefStats.damageMultiplier < 1 ? 'text-green-400' : (physDefStats.damageMultiplier > 1 ? 'text-red-400' : 'text-white')}">x${physDefStats.damageMultiplier.toFixed(2)} / x${magDefStats.damageMultiplier.toFixed(2)}</span></div>
                <div class="flex justify-between text-[11px]"><span>Dodge / Parry / Block:</span><span class="font-mono text-teal-300">${(physDefStats.dodge * 100).toFixed(1)}% / ${(physDefStats.parry * 100).toFixed(1)}% / ${(physDefStats.block * 100).toFixed(1)}%</span></div>
                <div class="flex justify-between text-[11px]"><span>Debuff Resistance:</span><span class="font-mono text-blue-300">${(player.resistanceChance * 100).toFixed(1)}%</span></div>
                <div class="flex justify-between text-[11px]"><span>Move Speed:</span><span>${fmtDelta(liveMove, baseMove)}${moveTags ? ` <span class="text-[10px] text-purple-300">(${moveTags})</span>` : ''}</span></div>
            </div>
            <div class="bg-slate-800 p-2 rounded border ${isInBattle ? 'border-yellow-500/70' : 'border-slate-700'} space-y-1">
                <h3 class="font-bold text-xs ${isInBattle ? 'text-yellow-300' : 'text-purple-300'} uppercase tracking-wider">${isInBattle ? '⚔️ Current Battle Changes' : 'Active Stances &amp; Statuses'}</h3>
                ${activeToggles.length > 0 ? `<p class="text-[11px] text-purple-300"><strong>Stances ON:</strong> ${activeToggles.join(', ')}</p>` : ''}
                ${counters.length > 0 ? `<div class="text-[11px] text-amber-300 space-y-0.5">${counters.map(c => `<p>${c}</p>`).join('')}</div>` : ''}
                <div class="space-y-0.5 pt-0.5">${statusRowsHtml}</div>
                <div class="pt-1 border-t border-slate-700/60">
                    <span class="text-[10px] uppercase text-gray-400 font-bold">Food Buffs:</span>
                    ${_buildCharSheetFoodBuffs()}
                </div>
            </div>
        </div>`;
}

function renderCharacterSheet(isLevelUp = false) {
    if (!player) return;

    const isInBattle = gameState.currentView === 'battle' || lastViewBeforeInventory === 'battle';
    if (isInBattle && isLevelUp) return;

    if (!characterSheetOriginalStats) {
        characterSheetOriginalStats = {
            vigor: player.vigor, focus: player.focus, stamina: player.stamina,
            strength: player.strength, intelligence: player.intelligence, luck: player.luck,
            statPoints: player.statPoints || 0,
            bonusVigor: player.bonusVigor || 0, bonusFocus: player.bonusFocus || 0, bonusStamina: player.bonusStamina || 0,
            bonusStrength: player.bonusStrength || 0, bonusIntelligence: player.bonusIntelligence || 0, bonusLuck: player.bonusLuck || 0
        };
    }

    if (gameState.currentView !== 'character_sheet' && gameState.currentView !== 'character_sheet_levelup') {
        lastViewBeforeInventory = gameState.currentView;
    }
    gameState.currentView = isLevelUp ? 'character_sheet_levelup' : 'character_sheet';

    const currentStatPoints = player.statPoints || 0;
    const hasChanges = !isInBattle && currentStatPoints !== characterSheetOriginalStats.statPoints;
    const statMode = getStatDisplayMode();
    const { racialPassiveHtml, classAbilityHtml } = _buildCharSheetAbilities();

    const skillTreeBtnHtml = (!isInBattle && player.level >= 5)
        ? `<button type="button" onclick="renderSkillTree()" class="btn btn-magic text-sm px-3 py-1 ${(player.skillPoints || 0) > 0 ? 'animate-pulse ring-2 ring-yellow-400' : ''}">Skills (${player.skillPoints || 0})</button>`
        : '';

    const allocationBarHtml = isInBattle
        ? `<div class="flex justify-between items-center mb-1.5 p-1.5 bg-yellow-950/40 border border-yellow-600/40 rounded-lg text-xs flex-shrink-0">
               <span class="text-yellow-300 font-bold">⚔️ Combat Inspection Mode (${statMode === 'detailed' ? 'Detailed' : 'Simple'})</span>
               <button type="button" onclick="setStatDisplayMode('${statMode === 'detailed' ? 'simple' : 'detailed'}')" class="btn btn-secondary text-[11px] py-0.5 px-2">Switch to ${statMode === 'detailed' ? 'Simple' : 'Detailed'}</button>
           </div>`
        : `<div class="flex justify-between items-center mb-1 p-1 bg-slate-900/50 rounded-lg text-xs flex-shrink-0">
               <div>
                   <span class="mr-1 font-semibold">Allocate:</span>
                   ${[1, 5, 25, 100].map(amt => `<button type="button" onclick="setStatAllocationAmount(${amt})" class="btn ${statAllocationAmount === amt ? 'bg-yellow-600 border-yellow-800' : 'btn-primary'} text-xs py-0 px-2 h-6">${amt}x</button>`).join(' ')}
               </div>
               <div class="flex items-center gap-2">
                   <p class="text-green-400 font-bold">Points: <span id="stat-points">${currentStatPoints}</span></p>
               </div>
           </div>`;

    const bodyGridHtml = statMode === 'detailed'
        ? `${!isInBattle && currentStatPoints > 0 ? `<div class="md:col-span-2 mb-1.5"><h3 class="font-bold text-xs text-yellow-300 mb-0.5">Allocate Stat Points</h3><div class="grid grid-cols-2 sm:grid-cols-3 gap-1">${_buildCharSheetMainStats(currentStatPoints, isInBattle)}</div></div>` : ''}${_buildDetailedStatsBreakdown(isInBattle)}`
        : `<div class="space-y-1">
               <div>
                   <h3 class="font-bold text-sm text-yellow-300 mb-0.5">Main Stats</h3>
                   <div class="space-y-px">${_buildCharSheetMainStats(currentStatPoints, isInBattle)}</div>
               </div>
               <div>
                   <h3 class="font-bold text-sm text-yellow-300 mb-0.5 mt-1">Derived Stats</h3>
                   <div class="space-y-0.5 bg-slate-800 p-1.5 rounded">${_buildCharSheetDerivedStats()}</div>
               </div>
           </div>
           <div class="space-y-1 mt-1 md:mt-0">
               <div>
                   <h3 class="font-bold text-sm text-yellow-300 mb-0.5">Racial Passive</h3>
                   <div class="text-xs bg-slate-800 p-1.5 rounded leading-tight">${racialPassiveHtml}</div>
               </div>
               <div>
                   <h3 class="font-bold text-sm text-yellow-300 mb-0.5">Class Ability</h3>
                   <div class="text-xs bg-slate-800 p-1.5 rounded leading-tight">${classAbilityHtml}</div>
               </div>
               <div>
                   <h3 class="font-bold text-sm text-yellow-300 mb-0.5">Active Food Buffs</h3>
                   <div id="food-buff-tracker" class="space-y-0.5 bg-slate-800 p-1.5 rounded leading-tight">${_buildCharSheetFoodBuffs()}</div>
               </div>
           </div>`;

    const container = document.createElement('div');
    container.className = 'w-full h-full';
    container.innerHTML = `
    <div class="w-full text-left flex flex-col h-full overflow-hidden">
        <div class="flex justify-between items-center mb-1 px-1 flex-shrink-0">
            <span class="w-16"></span>
            <h2 class="font-medieval text-xl text-center title-glow">Character Sheet</h2>
            <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-cyan-300">${statMode}</span>
        </div>
        ${allocationBarHtml}
        <div class="grid grid-cols-1 md:grid-cols-2 gap-x-2 flex-grow overflow-y-auto inventory-scrollbar pr-1">
            ${bodyGridHtml}
        </div>
        <div class="text-center mt-2 flex justify-center gap-3 flex-shrink-0 pt-1 border-t border-slate-700">
            ${!isInBattle ? `<button type="button" onclick="resetStatAllocation()" class="btn btn-action text-sm px-4 py-1" ${!hasChanges ? 'disabled' : ''}>Reset</button>` : ''}
            ${skillTreeBtnHtml}
            <button type="button" onclick="confirmStatAllocation()" class="btn btn-primary text-sm px-4 py-1">${isInBattle ? 'Back to Battle' : 'Done'}</button>
        </div>
    </div>`;

    render(container);
    mainView.classList.remove('items-center', 'p-6', 'p-4');
    mainView.classList.add('p-2');
}

window.setStatAllocationAmount = function(amount) {
    statAllocationAmount = amount;
    renderCharacterSheet(gameState.currentView === 'character_sheet_levelup');
};

window.allocatePoint = function(stat, amount) {
    const pts = player.statPoints || 0;
    if (pts < amount) return;

    const oldHp = player.hp;
    const oldMp = player.mp;
    const bonusKey = 'bonus' + capitalize(stat);
    player[bonusKey] = (player[bonusKey] || 0) + amount;
    player.statPoints = pts - amount;
    player.recalculateGrowthBonuses();

    player.hp = Math.min(player.maxHp, oldHp + (stat === 'vigor' ? amount * 5 : 0));
    player.mp = Math.min(player.maxMp, oldMp + (stat === 'focus' ? amount * 5 : 0));

    updateStatsView();
    renderCharacterSheet(gameState.currentView === 'character_sheet_levelup');
};

window.deallocatePoint = function(stat, amount) {
    const bonusKey = 'bonus' + capitalize(stat);
    const orig = characterSheetOriginalStats ? (characterSheetOriginalStats[bonusKey] || 0) : 0;
    const cur = player[bonusKey] || 0;
    if (cur - orig < amount) return;

    const oldHp = player.hp;
    const oldMp = player.mp;
    player[bonusKey] = cur - amount;
    player.statPoints = (player.statPoints || 0) + amount;
    player.recalculateGrowthBonuses();

    player.hp = Math.min(player.maxHp, oldHp);
    player.mp = Math.min(player.maxMp, oldMp);

    updateStatsView();
    renderCharacterSheet(gameState.currentView === 'character_sheet_levelup');
};

function resetStatAllocation() {
    if (!characterSheetOriginalStats) return;

    const oldHp = player.hp;
    const oldMp = player.mp;
    ['Vigor', 'Focus', 'Stamina', 'Strength', 'Intelligence', 'Luck'].forEach(s => {
        player[`bonus${s}`] = characterSheetOriginalStats[`bonus${s}`] || 0;
    });
    player.statPoints = characterSheetOriginalStats.statPoints || 0;
    player.recalculateGrowthBonuses();

    player.hp = Math.min(player.maxHp, oldHp);
    player.mp = Math.min(player.maxMp, oldMp);

    addToLog("Stat allocation has been reset.", "text-yellow-400");
    updateStatsView();
    renderCharacterSheet(gameState.currentView === 'character_sheet_levelup');
}

function confirmStatAllocation() {
    if (!player) return;
    const wasInBattle = lastViewBeforeInventory === 'battle';
    characterSheetOriginalStats = null;
    if (!wasInBattle) {
        addToLog("Your attributes have been confirmed.", "text-green-400");
        saveGame(false, true);
    }

    if (gameState.currentView === 'character_sheet_levelup') renderTownSquare();
    else if (wasInBattle) {
        gameState.currentView = 'battle';
        renderBattleGrid();
    } else returnFromInventory();
}

// =============================================================================
// SECTION 5: CHARACTER CREATION FLOW
// =============================================================================

function renderCharacterCreation() {
    $('#start-screen').classList.add('hidden');
    $('#character-creation-screen').classList.remove('hidden');

    for (let i = 0; i <= 4; i++) $(`#creation-step-${i}`)?.classList.add('hidden');
    $('#creation-step-0')?.classList.remove('hidden');

    if (isTutorialEnabled) startTutorialSequence('character_creation_flow');

    const creationState = { name: '', gender: null, race: null, class: null, background: null, difficulty: 'hardcore', elementalAffinity: null };
    const statDescriptions = {
        'Vigor': "Vigor represents the vitality stored inside you. In charge of Max HP and physical defense.",
        'Focus': "Focus represents how deep your spiritual well is. In charge of Max MP and magical defense.",
        'Stamina': "Stamina represents how durable you are. In charge of physical and magical defense.",
        'Strength': "Strength represents the explosive power of your body. In charge of Physical Damage.",
        'Intelligence': "Intelligence represents your understanding of the world. In charge of Magical Damage.",
        'Luck': "Luck represents the dice of life that you are playing with. In charge of all chance-based effects."
    };

    const switchStep = (from, to) => {
        $(`#creation-step-${from}`)?.classList.add('hidden');
        $(`#creation-step-${to}`)?.classList.remove('hidden');
        if (to === 1) $('#new-char-name')?.focus();
    };

    // Step 0: Difficulty
    ['easy', 'medium', 'hardcore'].forEach(diff => {
        const el = $(`#difficulty-${diff}`);
        if (!el) return;
        el.classList.add('tutorial-difficulty-btn');
        el.onclick = () => { creationState.difficulty = diff; switchStep(0, 1); };
    });
    $('#creation-back-to-start-btn').onclick = showStartScreen;

    // Step 1: Name & Gender
    const genderButtons = document.querySelectorAll('#gender-selection button');
    genderButtons.forEach(button => {
        button.onclick = () => {
            genderButtons.forEach(btn => { btn.classList.remove('bg-yellow-600', 'border-yellow-800'); btn.classList.add('btn-primary'); });
            button.classList.add('bg-yellow-600', 'border-yellow-800');
            button.classList.remove('btn-primary');
            creationState.gender = button.dataset.gender;
        };
    });
    $('#back-to-step-0-btn').onclick = () => switchStep(1, 0);
    $('#to-step-2-btn').onclick = () => {
        const nameInput = $('#new-char-name');
        creationState.name = nameInput.value.trim();
        let err = false;
        nameInput.classList.toggle('border-red-500', !creationState.name);
        if (!creationState.name) err = true;
        if (!creationState.gender) {
            $('#gender-label').classList.add('animate-pulse', 'text-red-400');
            setTimeout(() => $('#gender-label').classList.remove('animate-pulse', 'text-red-400'), 1000);
            err = true;
        }
        if (!err) switchStep(1, 2);
    };

    // Step 2: Race & Affinity
    const affinityContainer = $('#elemental-affinity-container');
    const affinitySelect = $('#elemental-affinity-select');
    affinitySelect.innerHTML = Object.keys(ELEMENTS)
        .filter(e => e !== 'none' && e !== 'healing')
        .map(e => `<option value="${e}">${capitalize(e)}</option>`).join('');
    affinitySelect.value = 'fire';
    affinitySelect.onchange = () => { creationState.elementalAffinity = affinitySelect.value; };

    const raceList = $('#race-selection-list');
    raceList.innerHTML = '';
    Object.keys(RACES).forEach(raceKey => {
        const raceData = RACES[raceKey];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-primary w-full text-left';
        btn.textContent = raceKey;

        const showDetails = () => {
            const statsHtml = Object.entries(raceData)
                .filter(([k]) => k !== 'description' && k !== 'passive')
                .map(([stat, value]) => {
                    const desc = (statDescriptions[stat] || '').replace(/'/g, "\\'");
                    return `<div class="grid grid-cols-2">
                        <span onmouseenter="showSimpleTooltip('${desc}', event)" onmouseleave="hideSimpleTooltip()" class="cursor-help">${stat}</span>
                        <span class="font-bold text-yellow-300 text-right">${value}</span>
                    </div>`;
                }).join('');

            const abilityHtml = raceData.passive
                ? `<h5 class="font-bold mt-3 mb-1 text-cyan-300">Passive: ${raceData.passive.name}</h5><p>${raceData.passive.description}</p>`
                : '';

            $('#race-details').innerHTML = `
                <h4 class="font-bold text-xl text-yellow-300 mb-2">${raceKey}</h4>
                <p class="text-sm text-gray-400 mb-4">${raceData.description}</p>
                <div class="text-sm space-y-1 mb-4">${statsHtml}</div>
                <div class="text-xs border-t border-slate-600 pt-2 mt-2">${abilityHtml}</div>`;
        };

        btn.addEventListener('mouseenter', showDetails);
        btn.addEventListener('click', () => {
            raceList.querySelectorAll('button').forEach(b => { b.classList.remove('bg-yellow-600', 'border-yellow-800'); b.classList.add('btn-primary'); });
            btn.classList.add('bg-yellow-600', 'border-yellow-800');
            btn.classList.remove('btn-primary');
            creationState.race = raceKey;
            if (raceKey === 'Elementals') {
                affinityContainer.classList.remove('hidden');
                creationState.elementalAffinity = affinitySelect.value;
            } else {
                affinityContainer.classList.add('hidden');
                creationState.elementalAffinity = null;
            }
            showDetails();
        });
        raceList.appendChild(btn);
    });

    $('#back-to-step-1-btn').onclick = () => switchStep(2, 1);
    $('#to-step-3-btn').onclick = () => {
        if (!creationState.race) {
            $('#race-label').classList.add('animate-pulse', 'text-red-400');
            setTimeout(() => $('#race-label').classList.remove('animate-pulse', 'text-red-400'), 1000);
            return;
        }
        switchStep(2, 3);
    };

    // Step 3: Class
    const classList = $('#class-selection-list');
    classList.innerHTML = '';
    Object.keys(CLASSES).forEach(classKey => {
        const classData = CLASSES[classKey];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-primary w-full text-left';
        btn.textContent = classData.name;

        const showDetails = () => {
            const statsHtml = '<h5 class="font-bold mt-3 mb-1 text-yellow-300">Stat Bonuses</h5><div class="grid grid-cols-2">' +
                Object.entries(classData.bonusStats).map(([stat, val]) => {
                    const desc = (statDescriptions[stat] || '').replace(/'/g, "\\'");
                    return `<span onmouseenter="showSimpleTooltip('${desc}', event)" onmouseleave="hideSimpleTooltip()" class="cursor-help">${capitalize(stat)}</span>
                            <span class="${val > 0 ? 'text-green-400' : 'text-red-400'} text-right">${val > 0 ? '+' : ''}${val}</span>`;
                }).join('') + '</div>';

            const gear = Object.values(classData.startingEquipment).map(k => getItemDetails(k)?.name).filter(Boolean).join(', ') || 'None';
            const sig = classData.signatureAbility;
            const abilityHtml = sig
                ? `<h5 class="font-bold mt-3 mb-1 text-cyan-300">Ability: ${sig.name} <span class="text-gray-400 font-normal">(${capitalize(sig.type)})</span></h5>
                   <p>${sig.description}</p>${sig.cost > 0 ? `<p class="text-blue-400">Cost: ${sig.cost} MP</p>` : ''}`
                : '';

            $('#class-details').innerHTML = `
                <h4 class="font-bold text-xl text-yellow-300 mb-2">${classData.name}</h4>
                <p class="text-sm text-gray-400 mb-4">${classData.description}</p>
                <div class="text-sm space-y-1 mb-4">${statsHtml}<h5 class="font-bold mt-3 mb-1 text-yellow-300">Starting Gear</h5><p class="text-xs">${gear}</p></div>
                <div class="text-xs border-t border-slate-600 pt-2 mt-2">${abilityHtml}</div>`;
        };

        btn.addEventListener('mouseenter', showDetails);
        btn.addEventListener('click', () => {
            classList.querySelectorAll('button').forEach(b => { b.classList.remove('bg-yellow-600', 'border-yellow-800'); b.classList.add('btn-primary'); });
            btn.classList.add('bg-yellow-600', 'border-yellow-800');
            btn.classList.remove('btn-primary');
            creationState.class = classKey;
            showDetails();
        });
        classList.appendChild(btn);
    });

    $('#back-to-step-2-btn').onclick = () => switchStep(3, 2);
    $('#to-step-4-btn').onclick = () => {
        if (!creationState.class) {
            $('#class-label').classList.add('animate-pulse', 'text-red-400');
            setTimeout(() => $('#class-label').classList.remove('animate-pulse', 'text-red-400'), 1000);
            return;
        }
        switchStep(3, 4);
    };

    // Step 4: Background
    const bgList = $('#background-selection-list');
    bgList.innerHTML = '';
    Object.keys(BACKGROUNDS).forEach(bgKey => {
        const bgData = BACKGROUNDS[bgKey];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-primary w-full text-left';
        btn.textContent = bgData.name;

        const showDetails = () => {
            const favored = bgData.favoredStats.map(s => {
                const stat = capitalize(s);
                const desc = (statDescriptions[stat] || '').replace(/'/g, "\\'");
                return `<span onmouseenter="showSimpleTooltip('${desc}', event)" onmouseleave="hideSimpleTooltip()" class="cursor-help">${stat}</span>`;
            }).join(', ') || 'All';

            $('#background-details').innerHTML = `
                <h4 class="font-bold text-xl text-yellow-300 mb-2">${bgData.name}</h4>
                <p class="text-sm text-gray-400 mb-4">${bgData.description}</p>
                <div class="text-sm space-y-1"><h5 class="font-bold mt-3 mb-1 text-yellow-300">Favored Stats</h5><p class="text-xs">${favored}</p></div>`;
        };

        btn.addEventListener('mouseenter', showDetails);
        btn.addEventListener('click', () => {
            bgList.querySelectorAll('button').forEach(b => { b.classList.remove('bg-yellow-600', 'border-yellow-800'); b.classList.add('btn-primary'); });
            btn.classList.add('bg-yellow-600', 'border-yellow-800');
            btn.classList.remove('btn-primary');
            creationState.background = bgKey;
            showDetails();
        });
        bgList.appendChild(btn);
    });

    $('#back-to-step-3-btn').onclick = () => switchStep(4, 3);
    $('#finalize-creation-btn').onclick = () => {
        if (!creationState.background) {
            $('#background-label').classList.add('animate-pulse', 'text-red-400');
            setTimeout(() => $('#background-label').classList.remove('animate-pulse', 'text-red-400'), 1000);
            return;
        }
        window.tempCreationState = creationState;
        if (!isTutorialEnabled) {
            initGame(creationState.name, creationState.gender, creationState.race, creationState.class, creationState.background, creationState.difficulty, creationState.elementalAffinity);
        }
    };
}

// =============================================================================
// SECTION 6: INVENTORY & OUT-OF-COMBAT HEALING
// =============================================================================

function renderInventory() {
    const isInBattle = lastViewBeforeInventory === 'battle' || gameState.currentView === 'battle';
    const canTakeActionInBattle = isInBattle && gameState.isPlayerTurn && !isProcessingAction;
    const prevScrollEl = mainView.querySelector('.inventory-scroll-body');
    const scrollPos = prevScrollEl ? prevScrollEl.scrollTop : 0;

    if (gameState.currentView !== 'inventory') {
        lastViewBeforeInventory = gameState.currentView;
    }
    gameState.currentView = 'inventory';

    const tabs = [
        { key: 'spells', icon: '✨', title: 'Spells' },
        { key: 'key_items', icon: '🔑', title: 'Key Items' },
        { key: 'consumables', icon: '🧪', title: 'Consumables' },
        { key: 'gardens', icon: '🌱', title: 'Gardens' },
        { key: 'materials', icon: '🧱', title: 'Materials' },
        { key: 'weapons', icon: '⚔️', title: 'Weapons' },
        { key: 'catalysts', icon: '🔮', title: 'Catalysts' },
        { key: 'armor', icon: '⛊', title: 'Armor' },
        { key: 'shields', icon: '🛡️', title: 'Shields' },
        { key: 'lures', icon: '🎣', title: 'Lures' }
    ];

    const isSpellTab = inventoryActiveTab === 'spells';
    const isGearTab = ['weapons', 'catalysts', 'armor', 'shields'].includes(inventoryActiveTab);
    const sortKey = isSpellTab ? 'inv_spells' : (isGearTab ? 'inv_gear' : 'inv_items');
    const defaultSort = isSpellTab ? 'element' : (isGearTab ? 'equipped' : 'name_asc');
    const activeSort = getSortMode(sortKey, defaultSort);

    const sortOptions = isSpellTab
        ? [
            { value: 'element', label: 'Element' },
            { value: 'name_asc', label: 'Name (A–Z)' },
            { value: 'cost_asc', label: 'MP Cost ↑' },
            { value: 'cost_desc', label: 'MP Cost ↓' },
            { value: 'tier_desc', label: 'Tier ↓' },
            { value: 'power_desc', label: 'Power ↓' }
          ]
        : (isGearTab
            ? [
                { value: 'equipped', label: 'Equipped & Rarity' },
                { value: 'rarity_desc', label: 'Rarity ↓' },
                { value: 'rarity_asc', label: 'Rarity ↑' },
                { value: 'power_desc', label: 'Power ↓' },
                { value: 'price_desc', label: 'Value ↓' },
                { value: 'name_asc', label: 'Name (A–Z)' }
              ]
            : [
                { value: 'name_asc', label: 'Name (A–Z)' },
                { value: 'name_desc', label: 'Name (Z–A)' },
                { value: 'qty_desc', label: 'Quantity ↓' },
                { value: 'rarity_desc', label: 'Rarity ↓' },
                { value: 'price_desc', label: 'Value ↓' },
                { value: 'power_desc', label: 'Potency ↓' }
              ]);

    const sortControlHtml = buildSortControl(sortKey, sortOptions, activeSort, `setSortMode('${sortKey}', this.value, 'renderInventory')`);

    const getElementBadge = (element) => {
        if (!element || element === 'none') return '';
        const colors = {
            fire: 'text-red-300 bg-red-950/70 border-red-700/60',
            water: 'text-sky-300 bg-sky-950/70 border-sky-700/60',
            earth: 'text-amber-300 bg-amber-950/70 border-amber-700/60',
            wind: 'text-teal-300 bg-teal-950/70 border-teal-700/60',
            lightning: 'text-yellow-300 bg-yellow-950/70 border-yellow-700/60',
            nature: 'text-green-300 bg-green-950/70 border-green-700/60',
            light: 'text-yellow-100 bg-yellow-900/50 border-yellow-500/60',
            void: 'text-purple-300 bg-purple-950/70 border-purple-700/60'
        };
        return `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded border ${colors[element] || 'text-cyan-300 bg-cyan-950/70 border-cyan-700/60'} flex-shrink-0">${capitalize(element)}</span>`;
    };

    const renderSectionBlock = (title, icon, accentClass, cardsHtml, count) => `
        <div class="mb-3 last:mb-0">
            <div class="flex items-center justify-between border-b ${accentClass} pb-1 mb-2">
                <h4 class="text-xs font-bold uppercase tracking-wider ${accentClass.split(' ')[0]}">${icon} ${title}</h4>
                <span class="text-[10px] text-gray-400 font-mono">${count}</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${cardsHtml}</div>
        </div>`;

    const renderList = (category, title) => {
        const consumableGroups = [
            { title: 'Restoration & Recovery', icon: '🧪', accent: 'text-emerald-300 border-emerald-500/40', types: ['healing', 'mana_restore'] },
            { title: 'Cleansing & Remedies', icon: '💧', accent: 'text-cyan-300 border-cyan-500/40', types: ['cleanse', 'cleanse_specific'] },
            { title: 'Buffs & Weapon Coatings', icon: '✨', accent: 'text-amber-300 border-amber-500/40', types: ['buff', 'buff_apply'] },
            { title: 'Throwables & Traps', icon: '💣', accent: 'text-orange-300 border-orange-500/40', types: ['debuff_apply', 'debuff_special', 'trap'] },
            { title: 'Experimental Concoctions', icon: '⚗️', accent: 'text-fuchsia-300 border-fuchsia-500/40', types: ['experimental'] }
        ];
        const gardenGroups = [
            { title: 'Garden Seeds', icon: '🌱', accent: 'text-green-300 border-green-500/40', types: ['seed'] },
            { title: 'Tree Saplings', icon: '🌳', accent: 'text-emerald-300 border-emerald-500/40', types: ['sapling'] }
        ];
        const materialGroups = [
            { title: 'Elemental Essences', icon: '💎', accent: 'text-purple-300 border-purple-500/40', types: ['enchant'] },
            { title: 'Cooking Ingredients', icon: '🥕', accent: 'text-amber-300 border-amber-500/40', types: ['food_ingredient'] },
            { title: 'Alchemy & Forging Reagents', icon: '⚗️', accent: 'text-cyan-300 border-cyan-500/40', types: ['alchemy'] },
            { title: 'Special & Boss Relics', icon: '🌟', accent: 'text-yellow-300 border-yellow-500/40', types: ['special'] },
            { title: 'Trophies & Junk', icon: '🦴', accent: 'text-gray-300 border-slate-600', types: ['junk'] }
        ];

        let html = '';

        if (['items', 'gardens', 'materials'].includes(category)) {
            const groupDefs = category === 'items' ? consumableGroups : (category === 'gardens' ? gardenGroups : materialGroups);
            const allowedTypes = groupDefs.flatMap(g => g.types);
            const ownedKeys = sortItemKeys(
                Object.keys(player.inventory.items || {})
                    .filter(k => (player.inventory.items[k] || 0) > 0 && allowedTypes.includes(getItemDetails(k)?.type)),
                activeSort,
                { counts: player.inventory.items }
            );

            if (ownedKeys.length === 0) return `<p class="text-gray-400 text-center mt-8">No ${title.toLowerCase()} found.</p>`;

            html = groupDefs.map(grp => {
                const keys = ownedKeys.filter(k => grp.types.includes(getItemDetails(k).type));
                if (keys.length === 0) return '';
                const cards = keys.map(key => {
                    const details = getItemDetails(key);
                    const count = player.inventory.items[key] || 0;
                    const meta = getItemCardMeta(key);
                    let btnHtml = '';

                    if (category === 'items') {
                        if (isInBattle) {
                            btnHtml = `<button type="button" class="btn btn-item text-[11px] py-1 px-2.5 flex-shrink-0" disabled title="Use via 'Item' action">Battle</button>`;
                        } else if (['enchant', 'debuff_apply', 'debuff_special', 'trap'].includes(details.type)) {
                            btnHtml = `<span class="text-[10px] text-gray-500 font-semibold px-1.5 flex-shrink-0">Battle Only</span>`;
                        } else {
                            btnHtml = `<button type="button" onclick="event.stopPropagation(); useItem('${key}')" class="btn btn-item text-[11px] py-1 px-2.5 flex-shrink-0">Use</button>`;
                        }
                    }

                    return `<div class="p-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700/80 border border-slate-700/80 border-l-4 ${meta.border} flex items-center justify-between gap-2 transition-all"
                                 onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()" onclick="showTooltip('${key}', event)">
                        <div class="min-w-0">
                            <div class="flex items-center gap-1.5">
                                <span class="text-sm leading-none">${meta.icon}</span>
                                <span class="font-bold text-xs text-white truncate">${details.name}</span>
                                <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-emerald-300 flex-shrink-0">x${count}</span>
                            </div>
                            <p class="text-[11px] text-gray-400 mt-0.5 truncate">${meta.subtitle}</p>
                        </div>
                        ${btnHtml}
                    </div>`;
                }).join('');

                return renderSectionBlock(grp.title, grp.icon, grp.accent, cards, keys.length);
            }).join('');

            return `<div id="inventory-${category}-list" class="inventory-scroll-body h-full overflow-y-auto inventory-scrollbar pr-1">${html}</div>`;
        }

        // Lures & Equipment Categories
        const itemCounts = {};
        let keys = [];

        if (category === 'lures') {
            keys = sortItemKeys(
                Object.keys(player.inventory.lures || {}).filter(k => (player.inventory.lures[k] || 0) > 0 && getItemDetails(k)),
                activeSort,
                { counts: player.inventory.lures, equippedKey: player.equippedLure }
            );
        } else {
            if (!Array.isArray(player.inventory[category])) player.inventory[category] = [];
            player.inventory[category] = player.inventory[category].filter(k => getItemDetails(k));
            player.inventory[category].forEach(k => { itemCounts[k] = (itemCounts[k] || 0) + 1; });
            const equippedGearKey =
                category === 'weapons' ? findKeyByInstance(WEAPONS, player.equippedWeapon) :
                category === 'catalysts' ? findKeyByInstance(CATALYSTS, player.equippedCatalyst) :
                category === 'armor' ? findKeyByInstance(ARMOR, player.equippedArmor) :
                findKeyByInstance(SHIELDS, player.equippedShield);
            keys = sortItemKeys(Object.keys(itemCounts), activeSort, { counts: itemCounts, equippedKey: equippedGearKey });
        }

        if (keys.length === 0) return `<p class="text-gray-400 text-center mt-8">No ${title.toLowerCase()} found.</p>`;

        const renderGearCard = (key) => {
            const details = getItemDetails(key);
            const count = category === 'lures' ? (player.inventory.lures[key] || 0) : (itemCounts[key] || 0);
            const countBadge = category === 'lures'
                ? `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300 flex-shrink-0">${count} uses</span>`
                : (count > 1 ? `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-gray-300 flex-shrink-0">x${count}</span>` : '');

            const isEquipped =
                (category === 'weapons' && details.name === player.equippedWeapon?.name) ||
                (category === 'catalysts' && details.name === player.equippedCatalyst?.name) ||
                (category === 'armor' && details.name === player.equippedArmor?.name) ||
                (category === 'shields' && details.name === player.equippedShield?.name) ||
                (category === 'lures' && key === player.equippedLure);

            let activeEl = player.enchantments?.[key] || details.element || 'none';
            if (isEquipped) {
                if (category === 'weapons' && player.weaponElement !== 'none') activeEl = player.weaponElement;
                else if (category === 'armor' && player.armorElement !== 'none') activeEl = player.armorElement;
                else if (category === 'shields' && player.shieldElement !== 'none') activeEl = player.shieldElement;
            }

            const meta = getItemCardMeta(key, activeEl);
            const canInteract = !isInBattle || canTakeActionInBattle;
            let btnHtml = '';

            if (isEquipped) {
                const slotType = category === 'armor' ? 'armor' : (category === 'lures' ? 'lure' : category.slice(0, -1));
                const isDefault = ['fists', 'no_catalyst', 'travelers_garb', 'no_shield', 'no_lure'].includes(key);
                if (!isDefault && !(isInBattle && slotType === 'lure')) {
                    btnHtml = `<button type="button" onclick="event.stopPropagation(); unequipItem('${slotType}', true, ${isInBattle})" class="btn btn-action text-[11px] py-1 px-2.5 flex-shrink-0" ${!canInteract ? 'disabled' : ''}>Unequip</button>`;
                } else {
                    btnHtml = `<span class="text-[10px] font-bold text-emerald-400 px-1.5 flex-shrink-0">ACTIVE</span>`;
                }
            } else {
                btnHtml = (isInBattle && category === 'lures')
                    ? `<button type="button" class="btn btn-primary text-[11px] py-1 px-2.5 flex-shrink-0" disabled title="Cannot equip lures in battle">Equip</button>`
                    : `<button type="button" onclick="event.stopPropagation(); equipItem('${key}', ${isInBattle})" class="btn btn-primary text-[11px] py-1 px-2.5 flex-shrink-0" ${!canInteract ? 'disabled' : ''}>Equip</button>`;
            }

            return `<div class="p-2.5 rounded-lg ${isEquipped ? 'bg-slate-800 ring-1 ring-emerald-500/60 border-emerald-500/70' : 'bg-slate-800/90 hover:bg-slate-700/80 border-slate-700/80'} border border-l-4 ${meta.border} flex items-center justify-between gap-2 transition-all"
                         onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()" onclick="showTooltip('${key}', event)">
                <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="text-sm leading-none">${meta.icon}</span>
                        <span class="font-bold text-xs text-white truncate">${details.name}</span>
                        ${isEquipped ? '<span class="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-950 border border-emerald-500 text-emerald-300">EQUIPPED</span>' : ''}
                        ${getElementBadge(activeEl)}
                        ${countBadge}
                    </div>
                    <p class="text-[11px] text-gray-400 mt-0.5 truncate">${meta.subtitle}</p>
                </div>
                ${btnHtml}
            </div>`;
        };

        if (category === 'weapons') {
            const wepOrder = ['Hand-to-Hand', 'Longsword', 'Axe', 'Hammer', 'Lance', 'Dagger', 'Thrusting Sword', 'Curved Sword', 'Reaper', 'Bow', 'Unarmed'];
            const byClass = {};
            keys.forEach(k => {
                const cls = getItemDetails(k).class || 'Other';
                if (!byClass[cls]) byClass[cls] = [];
                byClass[cls].push(k);
            });
            html = wepOrder.filter(c => byClass[c]?.length > 0).map(cls =>
                renderSectionBlock(cls, '⚔️', 'text-amber-300 border-amber-500/40', byClass[cls].map(renderGearCard).join(''), byClass[cls].length)
            ).join('');
        } else if (category === 'armor') {
            const armorGroups = [
                { title: 'Light Armor', icon: '🧥', accent: 'text-teal-300 border-teal-500/40', keys: [] },
                { title: 'Heavy Armor', icon: '🛡️', accent: 'text-amber-300 border-amber-500/40', keys: [] },
                { title: 'Magic Robes', icon: '👘', accent: 'text-purple-300 border-purple-500/40', keys: [] }
            ];
            keys.forEach(k => {
                const aType = typeof ARMOR_TYPES !== 'undefined' ? ARMOR_TYPES[k] : (ARMOR[k]?.metallic ? 'Heavy' : 'Light');
                if (aType === 'Heavy') armorGroups[1].keys.push(k);
                else if (aType === 'Magic') armorGroups[2].keys.push(k);
                else armorGroups[0].keys.push(k);
            });
            html = armorGroups.filter(g => g.keys.length > 0).map(g =>
                renderSectionBlock(g.title, g.icon, g.accent, g.keys.map(renderGearCard).join(''), g.keys.length)
            ).join('');
        } else if (category === 'shields') {
            const shieldGroups = [
                { title: 'Blocking Shields', icon: '🛡️', accent: 'text-sky-300 border-sky-500/40', keys: [] },
                { title: 'Parrying Bucklers', icon: '⚔️', accent: 'text-yellow-300 border-yellow-500/40', keys: [] },
                { title: 'Utility & Arcane Shields', icon: '✨', accent: 'text-purple-300 border-purple-500/40', keys: [] }
            ];
            keys.forEach(k => {
                const s = SHIELDS[k];
                if (s?.effect?.type === 'parry') shieldGroups[1].keys.push(k);
                else if ((s?.blockChance || 0) > 0) shieldGroups[0].keys.push(k);
                else shieldGroups[2].keys.push(k);
            });
            html = shieldGroups.filter(g => g.keys.length > 0).map(g =>
                renderSectionBlock(g.title, g.icon, g.accent, g.keys.map(renderGearCard).join(''), g.keys.length)
            ).join('');
        } else {
            const icon = category === 'catalysts' ? '🔮' : '🎣';
            const accent = category === 'catalysts' ? 'text-purple-300 border-purple-500/40' : 'text-cyan-300 border-cyan-500/40';
            html = renderSectionBlock(title, icon, accent, keys.map(renderGearCard).join(''), keys.length);
        }

        return `<div id="inventory-${category}-list" class="inventory-scroll-body h-full overflow-y-auto inventory-scrollbar pr-1">${html}</div>`;
    };

    const renderSpellbook = () => {
        if (player.inventory.items?.['tome_of_lightning_stake'] && !player.spells['lightning_stake']) {
            player.spells['lightning_stake'] = { tier: 1 };
            addToLog("The Tome of the Lightning Stake hums... Its ancient knowledge flows into your mind!", "text-yellow-300 font-bold italic");
        }

        const known = sortSpellKeys(
            Object.keys(player.spells || {}).filter(k => SPELLS[k]),
            activeSort,
            player
        );
        if (known.length === 0) return `<p class="text-gray-400 text-center mt-8">You have not learned any spells yet.</p>`;

        const groups = [
            { title: 'Single-Target Spells', icon: '🎯', accent: 'text-purple-300 border-purple-500/40', keys: [] },
            { title: 'Area-of-Effect Spells', icon: '💥', accent: 'text-fuchsia-300 border-fuchsia-500/40', keys: [] },
            { title: 'Support & Healing', icon: '✨', accent: 'text-emerald-300 border-emerald-500/40', keys: [] }
        ];

        known.forEach(k => {
            const t = SPELLS[k];
            if (t.element === 'healing' || t.type === 'support') groups[2].keys.push(k);
            else if (t.type === 'aoe') groups[1].keys.push(k);
            else groups[0].keys.push(k);
        });

        const html = groups.filter(g => g.keys.length > 0).map(g => {
            const cards = g.keys.map(key => {
                const tree = SPELLS[key];
                const tier = player.spells[key].tier || 1;
                const sp = tree.tiers[tier - 1] || tree.tiers[0];
                const meta = getItemCardMeta(key);
                const cost = typeof calculateEffectiveSpellCost === 'function' ? calculateEffectiveSpellCost(key) : sp.cost;
                const sub = tree.type === 'support' ? 'Support Buff' : (sp.damage ? `${sp.damage[0]}d${sp.damage[1]} ${capitalize(tree.element === 'none' ? 'Arcane' : tree.element)}` : meta.subtitle);

                let btn = '';
                if (tree.element === 'healing') {
                    btn = isInBattle
                        ? `<button type="button" class="btn btn-item text-[11px] py-1 px-2.5 flex-shrink-0" disabled title="Use via 'Magic' action">Battle</button>`
                        : `<button type="button" onclick="event.stopPropagation(); castHealingSpellOutsideCombat('${key}')" class="btn btn-item text-[11px] py-1 px-2.5 flex-shrink-0" ${player.hp >= player.maxHp ? 'disabled' : ''}>Cast</button>`;
                }

                return `<div class="p-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700/80 border border-slate-700/80 border-l-4 ${meta.border} flex items-center justify-between gap-2 transition-all"
                             onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()" onclick="showTooltip('${key}', event)">
                    <div class="min-w-0">
                        <div class="flex items-center gap-1.5">
                            <span class="text-sm leading-none">${meta.icon}</span>
                            <span class="font-bold text-xs text-white truncate">${sp.name}</span>
                            <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 border border-slate-600 text-purple-300 flex-shrink-0">T${tier}</span>
                        </div>
                        <p class="text-[11px] text-gray-400 mt-0.5 truncate">${sub}</p>
                    </div>
                    <div class="flex items-center gap-1.5 flex-shrink-0">
                        <span class="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-blue-950/80 border border-blue-700/60 text-blue-300">${cost} MP</span>
                        ${btn}
                    </div>
                </div>`;
            }).join('');
            return renderSectionBlock(g.title, g.icon, g.accent, cards, g.keys.length);
        }).join('');

        return `<div id="inventory-spells-list" class="inventory-scroll-body h-full overflow-y-auto inventory-scrollbar pr-1">${html}</div>`;
    };

    const renderKeyItemsList = () => {
        const keyItems = sortItemKeys(
            Object.keys(player.inventory.items || {}).filter(k => getItemDetails(k)?.type === 'key' && player.inventory.items[k] > 0),
            activeSort,
            { counts: player.inventory.items }
        );
        if (keyItems.length === 0) return `<p class="text-gray-400 text-center mt-8">No key items found.</p>`;

        const keepsakes = keyItems.filter(k => getItemDetails(k)?.isBestiaryRelic);
        const blueprints = keyItems.filter(k => !getItemDetails(k)?.isBestiaryRelic && k.includes('blueprint'));
        const relics = keyItems.filter(k => !getItemDetails(k)?.isBestiaryRelic && !k.includes('blueprint'));

        const buildKeyCard = (key) => {
            const d = getItemDetails(key);
            const meta = getItemCardMeta(key);
            const btn = key === 'bestiary_notebook'
                ? `<button type="button" onclick="event.stopPropagation(); renderBestiaryMenu('inventory')" class="btn btn-primary text-[11px] py-1 px-2.5 flex-shrink-0">Open</button>`
                : (d.isBestiaryRelic
                    ? `<button type="button" onclick="event.stopPropagation(); renderBestiaryEntry('${d.speciesKey}', 'inventory')" class="btn btn-secondary text-[10px] py-0.5 px-2 flex-shrink-0">Dossier</button>`
                    : '');
            const iconChar = d.isBestiaryRelic ? (d.icon || '🏆') : (key.includes('blueprint') ? '📐' : '🔑');
            return `<div class="p-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700/80 border border-slate-700/80 border-l-4 ${meta.border} flex items-center justify-between gap-2 transition-all"
                         onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()" onclick="showTooltip('${key}', event)">
                <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                        <span class="text-sm leading-none">${iconChar}</span>
                        <span class="font-bold text-xs text-white truncate">${d.name}</span>
                    </div>
                    <p class="text-[11px] ${d.isBestiaryRelic ? 'text-amber-300/90' : 'text-gray-400'} mt-0.5 truncate">${d.isBestiaryRelic ? meta.subtitle : `${d.rarity || 'Key'} Item`}</p>
                </div>
                ${btn}
            </div>`;
        };

        const totalBestiarySpecies = typeof getBestiarySpeciesList === 'function' ? getBestiarySpeciesList().length : 34;
        let html = '';
        if (relics.length > 0) html += renderSectionBlock('Keys, Books & Tomes', '🔑', 'text-yellow-300 border-yellow-500/40', relics.map(buildKeyCard).join(''), relics.length);
        if (keepsakes.length > 0) html += renderSectionBlock(`Bestiary Mastery Keepsakes (${keepsakes.length} / ${totalBestiarySpecies})`, '🏆', 'text-amber-300 border-amber-400/50', keepsakes.map(buildKeyCard).join(''), keepsakes.length);
        if (blueprints.length > 0) html += renderSectionBlock('Smithing Blueprints', '📐', 'text-orange-300 border-orange-500/40', blueprints.map(buildKeyCard).join(''), blueprints.length);

        return `<div id="inventory-key_items-list" class="inventory-scroll-body h-full overflow-y-auto inventory-scrollbar pr-1">${html}</div>`;
    };

    const tabHtml = '<div class="grid grid-cols-5 gap-1 mb-2 flex-shrink-0">' + tabs.map(tab => {
        const cls = inventoryActiveTab === tab.key ? 'bg-yellow-600 border-yellow-800' : 'bg-slate-700 hover:bg-slate-600 border-slate-900';
        return `<button type="button" onclick="setInventoryTab('${tab.key}')" class="btn ${cls} text-[11px] py-1 px-1.5 flex items-center justify-center gap-1 w-full">${tab.icon} <span class="truncate">${tab.title}</span></button>`;
    }).join('') + '</div>';

    const contentMap = {
        spells: renderSpellbook,
        key_items: renderKeyItemsList,
        consumables: () => renderList('items', 'Consumables'),
        gardens: () => renderList('gardens', 'Gardens'),
        materials: () => renderList('materials', 'Materials'),
        weapons: () => renderList('weapons', 'Weapons'),
        catalysts: () => renderList('catalysts', 'Catalysts'),
        armor: () => renderList('armor', 'Armor'),
        shields: () => renderList('shields', 'Shields'),
        lures: () => renderList('lures', 'Lures')
    };

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-left';
    container.innerHTML = `
        <div class="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
            <div class="min-w-0">
                <h2 class="font-medieval text-2xl text-yellow-200 title-glow leading-none">Inventory</h2>
                ${isInBattle ? '<p class="text-[11px] text-amber-300 mt-0.5 truncate">Equipping gear consumes your turn • Use items via the Item button</p>' : '<p class="text-[11px] text-gray-400 mt-0.5 truncate">Hover any card for full lore &amp; secondary effects</p>'}
            </div>
            <div class="flex items-center gap-1.5 flex-shrink-0">
                ${sortControlHtml}
                <span class="text-xs font-mono font-bold px-2.5 py-1 rounded bg-amber-950/70 border border-amber-600/60 text-amber-300">${player.gold} G</span>
            </div>
        </div>
        ${tabHtml}
        <div class="flex-1 min-h-0 overflow-hidden">${(contentMap[inventoryActiveTab] || contentMap.consumables)()}</div>
        <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center flex-shrink-0">
            <button type="button" onclick="${isInBattle ? 'returnToBattleFromInventory()' : 'returnFromInventory()'}" class="btn btn-secondary text-sm px-5 py-1.5">${isInBattle ? 'Back to Battlefield' : 'Back'}</button>
        </div>`;
    render(container);
    setPanelViewLayout();

    const newActiveList = mainView.querySelector('.inventory-scroll-body');
    if (newActiveList) newActiveList.scrollTop = scrollPos;
}

window.castHealingSpellOutsideCombat = function(spellKey) {
    const spellData = SPELLS[spellKey];
    if (!spellData || spellData.element !== 'healing') return;

    if (player.hp >= player.maxHp) { addToLog("You are already at full health.", "text-yellow-400"); return; }
    const catalyst = player.equippedCatalyst;
    if (!catalyst || catalyst.name === 'None') { addToLog("You need a catalyst equipped to cast spells.", 'text-red-400'); return; }

    const tier = player.spells[spellKey]?.tier || 1;
    const spell = spellData.tiers[tier - 1] || spellData.tiers[0];
    const cost = typeof calculateEffectiveSpellCost === 'function' ? calculateEffectiveSpellCost(spellKey) : spell.cost;
    if (player.mp < cost) { addToLog(`Not enough MP to cast ${spell.name}.`, 'text-red-400'); return; }

    player.mp -= cost;
    const diceCount = Math.min(spell.cap, spell.damage[0] + (catalyst.effect?.spell_amp || 0) + (player.equippedArmor?.effect?.spell_amp || 0));
    let healAmount = rollDice(diceCount, spell.damage[1], `Healing Spell: ${spell.name}`).total + player.magicalDamageBonus;
    if (player.race === 'Dragonborn') healAmount = Math.floor(healAmount * (player.level >= 20 ? 1.20 : 1.10));

    player.hp = Math.min(player.maxHp, player.hp + healAmount);
    addToLog(`You cast ${spell.name} and recover <span class="font-bold text-green-400">${healAmount}</span> HP.`, 'text-green-300');
    updateStatsView();
    renderInventory();
};

// =============================================================================
// SECTION 7: SETTINGS, GRAVEYARD, CHANGELOG, BESTIARY & BETTY DIALOGUE
// =============================================================================

function renderSettingsMenu(originView = 'town') {
    lastViewBeforeInventory = originView;
    gameState.currentView = 'settings';
    updateRealTimePalette();

    const difficulties = {
        easy:     { name: "Child's Play",       color: "text-green-400",  border: "border-green-400",  desc: "When you die, you simply pass out and wake up at the inn, fully restored." },
        medium:   { name: "Medium is Premium",  color: "text-yellow-400", border: "border-yellow-400", desc: "When you die, you wake up at the inn, losing half your gold." },
        hardcore: { name: "Hardcore Savages",   color: "text-red-400",    border: "border-red-400",    desc: "Death is permanent. Your save file is deleted and your name is added to the Graveyard." }
    };

    const cardsHtml = Object.entries(difficulties).map(([key, diff]) => `
        <div onclick="setDifficulty('${key}')" class="p-3 bg-slate-800 rounded-lg border-2 ${player.difficulty === key ? diff.border : 'border-transparent'} hover:${diff.border} cursor-pointer flex flex-col justify-start text-left">
            <h4 class="font-bold text-lg ${diff.color} mb-1">${diff.name}</h4>
            <p class="text-[11px] text-gray-400 leading-tight">${diff.desc}</p>
        </div>`).join('');

    const statMode = getStatDisplayMode();

    const container = document.createElement('div');
    container.className = 'w-full h-full';
    container.innerHTML = `<div class="w-full max-w-4xl text-center flex flex-col h-full p-2 overflow-hidden">
        <div class="flex justify-between items-center mb-3 pb-2 border-b border-slate-700 flex-shrink-0">
            <h2 class="font-medieval text-2xl title-glow m-0">Settings</h2>
            <div class="flex gap-2">
                <button type="button" onclick="saveGame(true)" class="btn btn-primary py-1 px-3 text-sm">Save Game</button>
                <button type="button" onclick="exportSave()" class="btn btn-primary py-1 px-3 text-sm">Export Save</button>
            </div>
        </div>
        <div class="flex-grow overflow-y-auto inventory-scrollbar px-1 flex flex-col gap-3">
            <div>
                <h3 class="text-md font-bold mb-2 text-yellow-300 text-left">Character Stats Display</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-left">
                    <div onclick="setStatDisplayMode('simple')" class="p-3 bg-slate-800 rounded-lg border-2 ${statMode === 'simple' ? 'border-cyan-400' : 'border-transparent'} hover:border-cyan-400 cursor-pointer">
                        <h4 class="font-bold text-base text-cyan-300 mb-0.5">Simple Stats</h4>
                        <p class="text-[11px] text-gray-400 leading-tight">Clean overview of your core attributes, derived stats, abilities, and meal buffs.</p>
                    </div>
                    <div onclick="setStatDisplayMode('detailed')" class="p-3 bg-slate-800 rounded-lg border-2 ${statMode === 'detailed' ? 'border-purple-400' : 'border-transparent'} hover:border-purple-400 cursor-pointer">
                        <h4 class="font-bold text-base text-purple-300 mb-0.5">Detailed Stats</h4>
                        <p class="text-[11px] text-gray-400 leading-tight">Full breakdown of Base + Bonus stats, weapon scaling, pierce, mitigation, avoidance, and live battle changes.</p>
                    </div>
                </div>
            </div>
            <div>
                <h3 class="text-md font-bold mb-2 text-yellow-300 text-left">Change Difficulty</h3>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">${cardsHtml}</div>
            </div>
            <div class="p-2 bg-slate-900/50 rounded-lg border border-slate-700 text-xs text-gray-400 flex flex-col sm:flex-row justify-between items-center gap-1 sm:gap-4 mt-auto">
                <div><span class="font-bold text-yellow-300">Developer:</span> Discord: <a href="https://discordapp.com/users/685367502641168394" target="_blank" rel="noopener noreferrer" class="text-indigo-300 hover:text-indigo-200 underline">Grand Alter Arshya</a></div>
                <div>Gmail: <a href="mailto:fatearshya.alter@gmail.com" class="text-cyan-300 hover:text-white underline">fatearshya.alter@gmail.com</a></div>
            </div>
        </div>
        <div class="mt-2 pt-2 border-t border-slate-800 flex-shrink-0">
            <button type="button" onclick="returnFromInventory()" class="btn btn-primary text-sm px-6 py-1">Back</button>
        </div>
    </div>`;

    render(container);
    mainView.classList.remove('items-center', 'p-6', 'p-4');
    mainView.classList.add('p-2');
}

/**
 * Displays the full 5-Tier Bestiary Journal with filters, sorting, RP bars,
 * elemental variant badges, and clickable 5-chapter Monster Dossiers.
 */
let bestiaryActiveTab = 'all';
let bestiaryLastOrigin = 'inventory';

window.setBestiaryTab = function(tab) {
    bestiaryActiveTab = tab;
    renderBestiaryMenu(bestiaryLastOrigin);
};

function renderBestiaryMenu(origin = 'inventory') {
    hideTooltip();
    gameState.currentView = 'bestiary';
    bestiaryLastOrigin = origin;
    const backAction = origin === 'betty' ? "startBettyDialogue()" : "renderInventory()";

    const allSpecies = typeof getBestiarySpeciesList === 'function'
        ? getBestiarySpeciesList()
        : Object.keys(MONSTER_SPECIES || {});

    const sortMode = getSortMode('bestiary_journal', 'tier_desc');
    const sortHtml = buildSortControl('bestiary_journal', [
        { value: 'tier_desc', label: 'Research Tier ↓' },
        { value: 'kills_desc', label: 'Kills ↓' },
        { value: 'game_tier', label: 'Danger Tier ↑' },
        { value: 'name_asc', label: 'Name (A–Z)' }
    ], sortMode, `setSortMode('bestiary_journal', this.value, 'renderBestiaryMenu', '${origin}')`);

    const entries = allSpecies.map(key => {
        const m = MONSTER_SPECIES[key];
        const prog = typeof getBestiaryProgress === 'function'
            ? getBestiaryProgress(key, player)
            : { value: player.slainMonsters?.[key] || 0, rawKills: player.slainMonsters?.[key] || 0, tier: (player.slainMonsters?.[key] || 0) > 0 ? 1 : 0, progressPct: 0, isBoss: false, unitLabel: 'RP', nextThreshold: 50, maxThreshold: 1000, variants: [], isMaxed: false, isClaimed: false, isPendingClaim: false };
        return { key, m, prog };
    });

    const discoveredCount = entries.filter(e => e.prog.tier > 0).length;
    const masteredCount = entries.filter(e => e.prog.isClaimed).length;
    const pendingCount = entries.filter(e => e.prog.isPendingClaim).length;

    const tabs = [
        { key: 'all', label: `All (${allSpecies.length})` },
        { key: 'wilderness', label: 'Wilderness' },
        { key: 'olympus', label: 'Olympus Mons' },
        { key: 'bosses', label: 'Unique Bosses' },
        { key: 'mastered', label: `Mastered (${masteredCount})` }
    ];

    const filtered = entries.filter(({ m, prog }) => {
        if (bestiaryActiveTab === 'wilderness') return m.location !== 'Olympus Mons';
        if (bestiaryActiveTab === 'olympus') return m.location === 'Olympus Mons' && !prog.isBoss;
        if (bestiaryActiveTab === 'bosses') return prog.isBoss;
        if (bestiaryActiveTab === 'mastered') return prog.isMaxed;
        return true;
    });

    filtered.sort((a, b) => {
        // Always surface discovered species above undiscovered silhouettes
        const aDisc = a.prog.tier > 0 ? 1 : 0;
        const bDisc = b.prog.tier > 0 ? 1 : 0;
        if (aDisc !== bDisc) return bDisc - aDisc;

        switch (sortMode) {
            case 'kills_desc':
                return (b.prog.rawKills - a.prog.rawKills) || a.m.name.localeCompare(b.m.name);
            case 'game_tier':
                return ((a.m.tier || 1) - (b.m.tier || 1)) || a.m.name.localeCompare(b.m.name);
            case 'name_asc':
                return a.m.name.localeCompare(b.m.name);
            case 'tier_desc':
            default:
                return (Number(b.prog.isPendingClaim) - Number(a.prog.isPendingClaim)) ||
                       (b.prog.tier - a.prog.tier) ||
                       (b.prog.value - a.prog.value) ||
                       a.m.name.localeCompare(b.m.name);
        }
    });

    const elemIcons = { fire: '🔥', water: '💧', earth: '🪨', wind: '💨', lightning: '⚡', nature: '🌿', light: '✨', void: '⚫' };

    const cardsHtml = filtered.map(({ key, m, prog }) => {
        if (prog.tier === 0) {
            return `<div class="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 border-l-4 border-l-slate-700 flex items-center justify-between gap-2 opacity-60">
                <div class="min-w-0">
                    <div class="font-bold text-xs text-gray-500">❓ Undiscovered Specimen</div>
                    <p class="text-[10px] text-gray-600 mt-0.5">${m.location || 'Wilderness'} • Danger Tier ${m.tier}${prog.isBoss ? ' • Boss' : ''}</p>
                </div>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-950 text-gray-600 border border-slate-800">T0 / 5</span>
            </div>`;
        }

        const tMeta = BESTIARY_CONFIG.tierMeta[prog.tier - 1] || BESTIARY_CONFIG.tierMeta[0];
        const statusPill = prog.isPendingClaim
            ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-950 border border-amber-400 text-amber-300 animate-pulse">🎁 Report to Betty</span>`
            : (prog.isClaimed
                ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-950/90 border border-amber-500/80 text-amber-300">🏆 Mastered</span>`
                : `<span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-900 border ${tMeta.border} ${tMeta.color}">Tier ${prog.tier}/5</span>`);

        const variantPills = prog.variants.length > 0
            ? `<span class="text-[10px] ml-1">${prog.variants.map(v => elemIcons[v] || '').join('')}</span>`
            : '';

        const barColor = prog.isMaxed ? 'bg-amber-400' : (prog.tier >= 4 ? 'bg-purple-400' : (prog.tier >= 3 ? 'bg-sky-400' : 'bg-emerald-400'));
        const progressLabel = prog.isMaxed
            ? `${prog.value} ${prog.unitLabel} (MAX)`
            : `${prog.value} / ${prog.nextThreshold} ${prog.unitLabel}`;

        return `<button type="button" onclick="renderBestiaryEntry('${key}', '${origin}')"
            class="w-full text-left p-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700/90 border ${prog.isPendingClaim ? 'border-amber-400' : 'border-slate-700/80'} border-l-4 ${tMeta.border} transition-all flex flex-col gap-1.5 shadow-sm">
            <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                        <span class="text-base leading-none">${m.emoji || '👾'}</span>
                        <span class="font-bold text-xs text-white truncate">${m.name}</span>
                        ${variantPills}
                    </div>
                    <p class="text-[10px] text-gray-400 mt-0.5 truncate">${m.class} • ${m.location || 'Wilderness'} • Slain: ${prog.rawKills}</p>
                </div>
                <div class="flex-shrink-0">${statusPill}</div>
            </div>
            <div class="w-full">
                <div class="flex justify-between text-[10px] text-gray-400 mb-0.5">
                    <span class="${tMeta.color} font-semibold">${tMeta.voice}</span>
                    <span class="font-mono">${progressLabel}</span>
                </div>
                <div class="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                    <div class="${barColor} h-full rounded-full" style="width: ${prog.progressPct}%"></div>
                </div>
            </div>
        </button>`;
    }).join('');

    const tabsHtml = `<div class="flex flex-wrap justify-center gap-1 mb-2 flex-shrink-0">` +
        tabs.map(t => `<button type="button" onclick="setBestiaryTab('${t.key}')" class="btn ${bestiaryActiveTab === t.key ? 'bg-yellow-600 border-yellow-800' : 'btn-secondary'} text-[11px] py-1 px-2.5">${t.label}</button>`).join('') +
        `</div>`;

    const pendingBanner = pendingCount > 0
        ? `<div class="mb-2 px-3 py-1.5 rounded-lg bg-amber-950/60 border border-amber-500/70 flex items-center justify-between gap-2 text-xs flex-shrink-0">
               <span class="text-amber-200">🏆 <strong>${pendingCount}</strong> Tier 5 Mastery report${pendingCount > 1 ? 's' : ''} ready for Betty!</span>
               ${origin === 'betty' ? `<button type="button" onclick="startBettyDialogue()" class="btn btn-item text-[11px] py-0.5 px-2.5">Report Now</button>` : `<span class="text-[10px] text-amber-300/80">Visit Betty in Town Square</span>`}
           </div>`
        : '';

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-left';
    container.innerHTML = `
        <div class="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
            <div class="min-w-0">
                <h2 class="font-medieval text-2xl text-amber-200 title-glow leading-none">Bestiary Compendium</h2>
                <p class="text-[11px] text-gray-400 mt-0.5">Discovered: <strong class="text-white">${discoveredCount}/${allSpecies.length}</strong> • Mastered: <strong class="text-amber-300">${masteredCount}/${allSpecies.length}</strong></p>
            </div>
            ${sortHtml}
        </div>
        ${pendingBanner}
        ${tabsHtml}
        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${cardsHtml || '<p class="text-gray-400 text-center col-span-2 mt-8">No entries in this category yet.</p>'}</div>
        </div>
        <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center flex-shrink-0">
            <button type="button" onclick="${backAction}" class="btn btn-secondary text-sm px-5 py-1.5">Back</button>
        </div>`;
    render(container);
    setPanelViewLayout();
}

/**
 * Renders an individual species' 5-Tier Dossier with progressive tactical intel
 * and all unlocked Lore Chapters.
 */
window.renderBestiaryEntry = function(speciesKey, origin = 'inventory') {
    hideTooltip();
    gameState.currentView = 'bestiary_entry';
    const m = MONSTER_SPECIES?.[speciesKey];
    const bData = BESTIARY_DATA?.[speciesKey];
    if (!m || !bData) {
        renderBestiaryMenu(origin);
        return;
    }

    const prog = getBestiaryProgress(speciesKey, player);
    const thresholds = getBestiaryThresholds(speciesKey);
    const relic = getBestiaryRelicForSpecies(speciesKey);

    // Find Wilderness biomes where this species spawns
    const habitats = [];
    if (m.location) habitats.push(m.location);
    if (typeof BIOMES !== 'undefined') {
        Object.values(BIOMES).forEach(b => {
            if (b.monsters?.[speciesKey] || b.map_generation?.bosses?.includes(speciesKey)) {
                habitats.push(b.name);
            }
        });
    }

    // Progressive Intel Panels
    const tier2Intel = prog.tier >= 2
        ? `<div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] bg-slate-900/70 p-2 rounded border border-emerald-700/40">
               <div><span class="text-gray-400">Base HP:</span> <strong class="text-red-300 font-mono">${m.base_hp}</strong></div>
               <div><span class="text-gray-400">Base Str:</span> <strong class="text-orange-300 font-mono">${m.base_strength}</strong></div>
               <div><span class="text-gray-400">Base Def:</span> <strong class="text-sky-300 font-mono">${m.base_defense || 0}</strong></div>
               <div><span class="text-gray-400">Spell Res:</span> <strong class="text-purple-300 font-mono">${Math.round((m.spell_resistance || 0) * 100)}%</strong></div>
               <div><span class="text-gray-400">Range:</span> <strong class="text-yellow-200 font-mono">${m.range || 1}</strong></div>
               <div><span class="text-gray-400">Move:</span> <strong class="text-teal-300 font-mono">${m.movement?.speed ?? 2} (${capitalize(m.movement?.type || 'ground')})</strong></div>
               <div class="col-span-2"><span class="text-gray-400">Damage Type:</span> <strong class="text-white">${capitalize(m.damage_type || 'physical')}</strong></div>
           </div>`
        : `<p class="text-[11px] text-gray-500 italic bg-slate-900/40 p-2 rounded border border-slate-800">🔒 Reach Tier 2 (${thresholds[1]} ${prog.unitLabel}) to unlock base combat statistics.</p>`;

    const immunities = m.status_immunities?.length ? m.status_immunities.map(capitalize).join(', ') : (m.fire_immunity ? 'Fire' : 'None');
    const fixedEls = m.fixed_elements?.length ? m.fixed_elements.map(capitalize).join(', ') : 'Adaptive (All Elements)';
    const abilityLabel = m.ability && m.ability !== 'none' ? capitalize(m.ability.replace(/_/g, ' ')) : 'None';

    const tier3Intel = prog.tier >= 3
        ? `<div class="text-[11px] bg-slate-900/70 p-2 rounded border border-sky-700/40 space-y-1">
               <div class="flex flex-wrap gap-x-4 gap-y-0.5">
                   <span><span class="text-gray-400">Signature Ability:</span> <strong class="text-yellow-300">${abilityLabel}</strong></span>
                   <span><span class="text-gray-400">Elements:</span> <strong class="text-cyan-300">${fixedEls}</strong></span>
                   <span><span class="text-gray-400">Immunities:</span> <strong class="text-red-300">${immunities}</strong></span>
               </div>
               ${m.rarityNames ? `<p class="text-[10px] text-gray-400">Known Ranks: <span class="text-gray-200">${Object.values(m.rarityNames).join(' → ')}</span></p>` : ''}
           </div>`
        : `<p class="text-[11px] text-gray-500 italic bg-slate-900/40 p-2 rounded border border-slate-800">🔒 Reach Tier 3 (${thresholds[2]} ${prog.unitLabel}) to unlock abilities, elements &amp; immunities.</p>`;

    const lootEntries = Object.entries(m.loot_table || {}).sort((a, b) => b[1] - a[1]);
    const tier4Intel = prog.tier >= 4
        ? `<div class="bg-slate-900/70 p-2 rounded border border-purple-700/40">
               <p class="text-[10px] font-bold uppercase text-purple-300 mb-1">Catalogued Loot Table (Base Rates)</p>
               <div class="flex flex-wrap gap-1">${lootEntries.length > 0
                   ? lootEntries.map(([k, rate]) => `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-gray-200" onmouseover="showTooltip('${k}', event)" onmouseout="hideTooltip()">${getItemDetails(k)?.name || k} <strong class="text-amber-300">${Math.round(rate * 100)}%</strong></span>`).join('')
                   : '<span class="text-[11px] text-gray-500">No item drops.</span>'}</div>
           </div>`
        : `<p class="text-[11px] text-gray-500 italic bg-slate-900/40 p-2 rounded border border-slate-800">🔒 Reach Tier 4 (${thresholds[3]} ${prog.unitLabel}) to unlock the full loot table.</p>`;

    // Mastery Keepsake Banner
    const masteryPct = prog.isBoss ? '10%' : '5%';
    const masteryBanner = prog.isClaimed && relic
        ? `<div class="p-2.5 rounded-lg bg-amber-950/50 border border-amber-400/70 flex items-center justify-between gap-2">
               <div>
                   <p class="text-xs font-bold text-amber-300">${relic.icon} Mastery Keepsake: ${relic.name}</p>
                   <p class="text-[11px] text-amber-100/90">Active Perk: <strong>+${masteryPct} Damage, Gold &amp; Loot Drop Chance</strong> vs. ${m.name}.</p>
               </div>
               <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500 text-emerald-300 flex-shrink-0">ACTIVE</span>
           </div>`
        : (prog.isPendingClaim && relic
            ? `<div class="p-2.5 rounded-lg bg-amber-950/60 border border-amber-400 flex items-center justify-between gap-2">
                   <div>
                       <p class="text-xs font-bold text-amber-300">🎁 Tier 5 Research Complete!</p>
                       <p class="text-[11px] text-gray-200">Speak with <strong>Betty</strong> in Town Square to receive <strong>${relic.name}</strong> (+${masteryPct} Dmg/Gold/Loot).</p>
                   </div>
               </div>`
            : '');

    // Elemental Variants Strip
    const elemIcons = { fire: '🔥', water: '💧', earth: '🪨', wind: '💨', lightning: '⚡', nature: '🌿', light: '✨', void: '⚫' };
    const variantsHtml = Object.keys(elemIcons).map(el => {
        const found = prog.variants.includes(el);
        return `<span class="text-[10px] px-1.5 py-0.5 rounded border ${found ? 'bg-slate-800 border-cyan-500/70 text-white' : 'bg-slate-950 border-slate-800 text-gray-600 opacity-50'}" title="${capitalize(el)} Variant">${elemIcons[el]} ${capitalize(el)}</span>`;
    }).join('');

    // 5 Lore Chapters
    const chaptersHtml = BESTIARY_CONFIG.tierMeta.map((meta, idx) => {
        const req = thresholds[idx];
        const unlocked = prog.tier >= meta.tier;
        if (!unlocked) {
            return `<div class="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800 border-l-4 border-l-slate-700 opacity-65">
                <div class="flex justify-between items-center text-xs">
                    <span class="font-bold text-gray-500">🔒 Tier ${meta.tier} — ${meta.voice}</span>
                    <span class="font-mono text-[10px] text-gray-500">Requires ${req} ${prog.unitLabel}</span>
                </div>
            </div>`;
        }
        return `<div class="p-3 rounded-lg bg-slate-800/85 border border-slate-700/80 border-l-4 ${meta.border}">
            <div class="flex justify-between items-center mb-1">
                <span class="text-xs font-bold ${meta.color}">Tier ${meta.tier} — ${meta.voice}</span>
                <span class="text-[10px] font-mono text-gray-400">${req} ${prog.unitLabel}</span>
            </div>
            <p class="text-xs text-gray-200 leading-relaxed">${bData.entries[idx]}</p>
        </div>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-left';
    container.innerHTML = `
        <div class="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
            <div class="min-w-0">
                <div class="flex items-center gap-2">
                    <span class="text-2xl leading-none">${m.emoji || '👾'}</span>
                    <h2 class="font-medieval text-2xl text-amber-200 title-glow leading-none truncate">${m.name}</h2>
                </div>
                <p class="text-[11px] text-gray-400 mt-1 truncate">${m.class} • Danger Tier ${m.tier} • Habitat: ${habitats.join(', ') || 'Unknown'}</p>
            </div>
            <div class="text-right flex-shrink-0">
                <div class="text-xs font-bold text-purple-300">Tier ${prog.tier} / 5</div>
                <div class="text-[11px] font-mono text-gray-300">${prog.value}${prog.isMaxed ? '' : `/${prog.nextThreshold}`} ${prog.unitLabel} • ${prog.rawKills} Slain</div>
            </div>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1 space-y-2">
            ${masteryBanner}
            <div class="flex flex-wrap items-center gap-1 bg-slate-900/50 p-1.5 rounded border border-slate-800">
                <span class="text-[10px] uppercase font-bold text-gray-400 mr-1">Variants (+10 RP each):</span>
                ${variantsHtml}
            </div>
            ${tier2Intel}
            ${tier3Intel}
            ${tier4Intel}
            <div class="pt-1 space-y-2">
                <h3 class="text-xs font-bold uppercase tracking-wider text-yellow-300 border-b border-yellow-500/30 pb-1">📖 Field Chronicles</h3>
                ${chaptersHtml}
            </div>
        </div>
        <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center gap-3 flex-shrink-0">
            <button type="button" onclick="renderBestiaryMenu('${origin}')" class="btn btn-primary text-sm px-5 py-1.5">Back to Bestiary</button>
        </div>`;
    render(container);
    setPanelViewLayout();
};

// --- Betty Dialogue & Tier 5 Mastery Hand-In ---
function startBettyDialogue() {
    $('#betty-encounter-popup')?.classList.add('hidden');
    if (!player) return;

    gameState.currentView = 'dialogue';
    player.dialogueFlags = player.dialogueFlags || {};
    player.dialogueFlags.bettyMet = true;

    if (player.bettyQuestState === 'not_started') {
        renderBettyDialogue('first_encounter');
    } else if (player.bettyQuestState === 'declined') {
        renderBettyDialogue('re_engage');
    } else {
        const pending = typeof getPendingBestiaryMasteries === 'function' ? getPendingBestiaryMasteries(player) : [];
        const totalSpecies = typeof getBestiarySpeciesList === 'function' ? getBestiarySpeciesList().length : 34;
        const claimedCount = Object.keys(player.bestiaryMasteryClaimed || {}).filter(k => player.bestiaryMasteryClaimed[k]).length;
        const idle = BETTY_DIALOGUE.betty_idle[Math.floor(Math.random() * BETTY_DIALOGUE.betty_idle.length)];

        const pendingSection = pending.length > 0
            ? `<div class="mb-5 p-3 rounded-lg bg-amber-950/60 border-2 border-amber-400/80 text-left space-y-2">
                   <p class="text-xs font-bold text-amber-300 uppercase tracking-wider">🏆 Tier 5 Mastery Reports Ready (${pending.length})</p>
                   <div class="flex flex-wrap gap-2">
                       ${pending.map(k => {
                           const m = MONSTER_SPECIES?.[k];
                           return `<button type="button" onclick="renderBettyMasteryEvent('${k}')" class="btn btn-item text-xs py-1 px-3">${m?.emoji || '📖'} Report ${m?.name || k}</button>`;
                       }).join('')}
                   </div>
               </div>`
            : '';

        const container = document.createElement('div');
        container.innerHTML = `<div class="w-full h-full flex flex-col items-center justify-center p-4">
            <div class="w-full max-w-xl text-center">
                <h2 class="font-medieval text-3xl mb-1 title-glow">Betty's Corner</h2>
                <p class="text-xs text-amber-300/90 mb-4">Mastered Species Keepsakes: <strong>${claimedCount} / ${totalSpecies}</strong></p>
                <p class="text-gray-300 mb-5 italic">"${idle}"</p>
                ${pendingSection}
                <div class="flex justify-center gap-4">
                    <button type="button" onclick="renderBestiaryMenu('betty')" class="btn btn-primary">View Bestiary</button>
                    <button type="button" onclick="renderTownSquare()" class="btn btn-secondary">Leave</button>
                </div>
            </div>
        </div>`;
        render(container);
    }
}

/**
 * Displays Betty's unique species-specific Tier 5 Mastery celebration scene
 * and presents the thematic Keepsake Key Item for the player to claim.
 */
window.renderBettyMasteryEvent = function(speciesKey) {
    $('#betty-encounter-popup')?.classList.add('hidden');
    const m = MONSTER_SPECIES?.[speciesKey];
    const bData = BESTIARY_DATA?.[speciesKey];
    const relic = getBestiaryRelicForSpecies(speciesKey);
    if (!m || !bData || !relic) {
        startBettyDialogue();
        return;
    }

    gameState.currentView = 'dialogue';
    const isBoss = isBestiaryBossSpecies(speciesKey);
    const bonusPct = isBoss ? '10%' : '5%';
    const dialogueData = typeof getBettyMasteryDialogue === 'function'
        ? getBettyMasteryDialogue(speciesKey)
        : (BETTY_DIALOGUE?.mastery_handins?.[speciesKey] || bData.bettyDialogue);
    const linesHtml = (dialogueData?.intro || []).map(l => `<p class="text-gray-200 italic leading-relaxed">"${l}"</p>`).join('');
    const giftNote = dialogueData?.giftNote || `Take this ${relic.name} as thanks for your research!`;

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-3 overflow-y-auto inventory-scrollbar';
    container.innerHTML = `<div class="w-full max-w-2xl bg-slate-900/95 border-2 border-amber-400/80 rounded-xl p-5 shadow-2xl text-center space-y-4">
        <div>
            <p class="text-[11px] font-bold uppercase tracking-widest text-amber-300">🏆 Bestiary Tier 5 Mastery Achieved</p>
            <h2 class="font-medieval text-3xl text-white title-glow mt-1">${m.emoji || '📖'} ${m.name}</h2>
        </div>
        <div class="bg-slate-800/80 rounded-lg p-4 border border-slate-700 space-y-2.5 text-sm text-left">
            <p class="text-xs font-bold text-purple-300 uppercase">Betty — Researcher of the Eight Towers</p>
            ${linesHtml}
            <p class="text-amber-200 italic pt-1 border-t border-slate-700/80">"${giftNote}"</p>
        </div>
        <div class="p-3 rounded-lg bg-amber-950/50 border border-amber-500/70 flex items-center justify-between gap-3 text-left">
            <div class="flex items-center gap-3 min-w-0">
                <span class="text-3xl leading-none flex-shrink-0">${relic.icon || '🏆'}</span>
                <div class="min-w-0">
                    <p class="font-bold text-sm text-amber-300">${relic.name}</p>
                    <p class="text-xs text-gray-300 mt-0.5">${relic.description}</p>
                </div>
            </div>
            <span class="text-xs font-mono font-bold px-2.5 py-1 rounded bg-emerald-950 border border-emerald-500 text-emerald-300 flex-shrink-0">+${bonusPct} ALL</span>
        </div>
        <div class="flex justify-center gap-3 pt-1">
            <button type="button" onclick="claimBettyMastery('${speciesKey}')" class="btn btn-item px-6 py-2">Accept ${relic.name}</button>
        </div>
    </div>`;
    render(container);
};

window.claimBettyMastery = function(speciesKey) {
    if (!player || !BESTIARY_DATA?.[speciesKey]) return;
    player.bestiaryMasteryClaimed = player.bestiaryMasteryClaimed || {};

    if (!player.bestiaryMasteryClaimed[speciesKey]) {
        player.bestiaryMasteryClaimed[speciesKey] = true;
        const relicKey = BESTIARY_DATA[speciesKey].relicKey;
        if (relicKey && !(player.inventory.items?.[relicKey] > 0)) {
            player.addToInventory(relicKey, 1, true);
        }
        const mName = MONSTER_SPECIES?.[speciesKey]?.name || speciesKey;
        const pct = isBestiaryBossSpecies(speciesKey) ? '10%' : '5%';
        addToLog(`🏆 Species Mastery Unlocked for <span class="font-bold text-amber-300">${mName}</span> (+${pct} Damage, Gold &amp; Loot)!`, 'text-amber-300 font-bold');
        updateStatsView();
        saveGame(false, true);
    }

    const remaining = typeof getPendingBestiaryMasteries === 'function' ? getPendingBestiaryMasteries(player) : [];
    if (remaining.length > 0) {
        renderBettyMasteryEvent(remaining[0]);
    } else {
        startBettyDialogue();
    }
};

function renderBettyDialogue(sceneKey) {
    const scene = BETTY_DIALOGUE[sceneKey];
    if (!scene) return;

    const optionsHtml = Object.entries(scene.options || {}).map(([key, opt]) =>
        `<button type="button" onclick="handleBettyResponse('${sceneKey}', '${key}')" class="btn btn-primary text-left">${opt.text}</button>`
    ).join('');

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full h-full flex flex-col items-center justify-center p-4">
        <div class="w-full max-w-2xl mx-auto p-4 bg-slate-800 rounded-lg text-center">
            <p class="mb-6 italic text-gray-300">"${scene.prompt}"</p>
            <div class="flex flex-col gap-3">${optionsHtml}</div>
        </div>
    </div>`;
    render(container);
}

function handleBettyResponse(sceneKey, optionKey) {
    const option = BETTY_DIALOGUE[sceneKey]?.options?.[optionKey];
    if (!option) return;

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full h-full flex flex-col items-center justify-center p-4">
        <div class="w-full max-w-2xl mx-auto p-4 bg-slate-800 rounded-lg text-center">
            <p class="mb-6 italic text-gray-300">"${option.response}"</p>
        </div>
    </div>`;
    render(container);

    setTimeout(() => {
        if (sceneKey === 'first_encounter') {
            renderBettyQuestProposal();
        } else if (sceneKey === 'quest_proposal' || sceneKey === 're_engage') {
            if (optionKey === 'B') {
                player.bettyQuestState = 'declined';
                setTimeout(renderTown, 1500);
            } else {
                player.bettyQuestState = 'accepted';
                player.addToInventory('bestiary_notebook');
                const closing = optionKey === 'C' ? BETTY_DIALOGUE.quest_proposal.after_accept_silent : BETTY_DIALOGUE.quest_proposal.after_accept;
                const done = document.createElement('div');
                done.innerHTML = `<div class="w-full h-full flex flex-col items-center justify-center p-4">
                    <div class="w-full max-w-2xl mx-auto p-4 bg-slate-800 rounded-lg text-center">
                        <p class="mb-6 italic text-gray-300">"${closing}"</p>
                        <button type="button" onclick="renderTown()" class="btn btn-primary">Finish</button>
                    </div>
                </div>`;
                render(done);
            }
        }
    }, 2000);
}

function renderBettyQuestProposal() {
    const scene = BETTY_DIALOGUE.quest_proposal;
    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full h-full flex flex-col items-center justify-center p-4">
        <div class="w-full max-w-2xl mx-auto p-4 bg-slate-800 rounded-lg text-center">
            <div class="space-y-4 mb-6 italic text-gray-300">${scene.intro.map(l => `<p>"${l}"</p>`).join('')}</div>
            <div class="flex flex-col gap-3">
                ${Object.entries(scene.options).map(([k, o]) => `<button type="button" onclick="handleBettyResponse('quest_proposal', '${k}')" class="btn btn-primary text-left">${o.text}</button>`).join('')}
            </div>
        </div>
    </div>`;
    render(container);
}

// =============================================================================
// SECTION 8: VIEW NAVIGATION & EXIT ROUTING
// =============================================================================

function returnFromInventory() {
    if (lastViewBeforeInventory === 'character_sheet' || gameState.currentView === 'character_sheet_levelup') {
        characterSheetOriginalStats = null;
    }
    inventoryActiveTab = 'consumables';

    if (player && gameState.currentMap?.biomeKey) {
        renderBiomeMap(gameState.currentMap.biomeKey);
        isProcessingAction = false;
        return;
    }

    const routes = {
        town: renderTownSquare,
        character_sheet: renderTownSquare,
        commercial_district: renderCommercialDistrict,
        arcane_quarter: renderArcaneQuarter,
        residential_district: renderResidentialDistrict,
        wilderness: renderWildernessMenu,
        settings: renderTownSquare,
        battle: renderBattleGrid,
        post_battle: renderPostBattleMenu,
        shop: () => renderShop('store'),
        black_market: () => renderShop('black_market'),
        sell: renderSell,
        blacksmith: renderBlacksmithMenu,
        blacksmith_buy: renderBlacksmithBuy,
        blacksmith_craft: renderBlacksmithCraft,
        sage_tower_menu: renderSageTowerMenu,
        sage_tower_train: renderSageTowerTrain,
        sage_tower_buy: renderSageTowerBuy,
        sage_tower_craft: renderSageTowerCraft,
        enchanter: renderArcaneQuarter,
        enchanter_menu: renderEnchanterMenu,
        enchanter_shop: renderEnchanterShop,
        enchanter_enchant: renderEnchanterEnchant,
        witchs_coven: renderWitchsCoven,
        house: renderHouse,
        house_storage: renderHouseStorage,
        garden: renderGarden,
        kitchen: renderKitchen,
        alchemy_lab: renderAlchemyLab,
        training_grounds: renderTrainingGrounds,
        library: renderLibrary,
        home_improvements: renderHomeImprovements,
        barracks: renderBarracks,
        npc_inventory: renderNpcInventory,
        npc_spell_training: renderNpcSpellTraining,
        quest_board: renderQuestBoard,
        inn: renderInn,
        casino_hub: renderArcaneCasino,
        blackjack: renderBlackjack,
        poker: renderPoker,
        slots: renderSlots,
        baccarat: renderBaccarat,
        roulette: renderRoulette,
        roguelike_buy_in: renderRoguelikeBuyInScreen,
        roguelike_hand_ui: renderRoguelikeHandUI,
        roguelike_results_ui: renderRoguelikeResultsUI,
        patron_skill_choice: () => player.roguelikeBlackjackState?.lastSkillPool
            ? renderPatronSkillChoice(player.roguelikeBlackjackState.lastSkillPool)
            : renderArcaneCasino(),
        cash_out_prompt: renderCashOutPrompt,
        roguelike_shop: renderRoguelikeShop
    };

    (routes[lastViewBeforeInventory] || renderTownSquare)();
}

function routeToSavedView(viewKey) {
    if (gameState.currentMap && gameState.currentBiome && (viewKey === 'biome_map' || viewKey.startsWith('event_'))) {
        renderBiomeMap(gameState.currentBiome);
        return;
    }

    const savedRoutes = {
        commercial_district: renderCommercialDistrict,
        arcane_quarter: renderArcaneQuarter,
        residential_district: renderResidentialDistrict,
        house: renderHouse,
        house_storage: renderHouseStorage,
        garden: renderGarden,
        kitchen: renderKitchen,
        alchemy_lab: renderAlchemyLab,
        training_grounds: renderTrainingGrounds,
        barracks: renderBarracks,
        shop: () => renderShop('store'),
        black_market: () => renderShop('black_market')
    };

    (savedRoutes[viewKey] || renderTownSquare)();
}

function exitGame() {
    addToLog('Saving your progress...');
    saveGame(false, true);
    setTimeout(() => {
        window.location.hash = 'menu';
        showStartScreen();
    }, 800);
}