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

function _buildCharSheetMainStats(currentStatPoints) {
    const mainStats = ['vigor', 'focus', 'stamina', 'strength', 'intelligence', 'luck'];
    return mainStats.map(stat => {
        const bonusKey = 'bonus' + capitalize(stat);
        const totalStat = (player[stat] || 0) + (player[bonusKey] || 0);
        const spentThisSession = (player[bonusKey] || 0) - (characterSheetOriginalStats[bonusKey] || 0);
        const canDecrease = spentThisSession >= statAllocationAmount;
        const canIncrease = currentStatPoints >= statAllocationAmount;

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

function _buildCharSheetDerivedStats() {
    const derivedStats = {
        'Max HP': 'maxHp', 'Max MP': 'maxMp',
        'Physical Def': 'physicalDefense', 'Magical Def': 'magicalDefense',
        'Physical Dmg Bonus': 'physicalDamageBonus', 'Magical Dmg Bonus': 'magicalDamageBonus',
        'Crit Chance': 'critChance', 'Evasion Chance': 'evasionChance', 'Debuff Resist': 'resistanceChance'
    };

    const originalState = characterSheetOriginalStats ? player.clone(characterSheetOriginalStats) : player;

    return Object.entries(derivedStats).map(([label, key]) => {
        const curVal = player[key];
        const origVal = originalState[key];
        let display = 'N/A';
        let changed = false;

        if (typeof curVal === 'number') {
            if (key.includes('Chance') || key.includes('Resist')) {
                changed = Math.round(curVal * 1000) !== Math.round(origVal * 1000);
                display = `${(curVal * 100).toFixed(1)}%`;
            } else {
                changed = Math.floor(curVal) !== Math.floor(origVal);
                display = Math.floor(curVal);
            }
        }

        const hl = changed ? 'text-green-400 font-bold' : '';
        return `<div class="flex justify-between text-xs"><span class="${hl}">${label}:</span><span class="font-semibold ${hl}">${display}</span></div>`;
    }).join('');
}

function _buildCharSheetAbilities() {
    const racial = RACES[player.race]?.passive;
    let racialPassiveHtml = '<p class="text-gray-500">None</p>';
    if (racial) {
        racialPassiveHtml = `<p class="font-semibold text-cyan-300">${racial.name}</p>
            <p class="text-gray-400 mt-1">${racial.description}</p>`;
        if (racial.evolutionDescription && player.level >= 20) {
            racialPassiveHtml += `<p class="text-green-400 mt-1">Level 20+ Evolution: ${racial.evolutionDescription}</p>`;
        }
    }

    const sig = player.signatureAbilityData;
    let classAbilityHtml = '<p class="text-gray-500">None</p>';
    if (sig) {
        classAbilityHtml = `<p class="font-semibold text-cyan-300">${sig.name} <span class="text-gray-400 font-normal">(${capitalize(sig.type)})</span></p>
            <p class="text-gray-400 mt-1">${sig.description}</p>`;
        if (sig.cost > 0 && sig.type !== 'toggle') {
            classAbilityHtml += `<p class="text-blue-400 text-xs">Cost: ${sig.cost} MP</p>`;
        }
    }

    return { racialPassiveHtml, classAbilityHtml };
}

function _buildCharSheetFoodBuffs() {
    const keys = Object.keys(player.foodBuffs || {});
    if (keys.length === 0) return '<p class="text-center text-gray-500 text-xs">None</p>';

    return keys.map(buffKey => {
        const buff = player.foodBuffs[buffKey];
        const statName = capitalize(buffKey.replace(/_/g, ' '));
        const val = buffKey === 'movement_speed'
            ? `+${buff.value}`
            : (buffKey.includes('regen_percent') ? `+${Math.round(buff.value * 100)}%` : `+${((buff.value - 1) * 100).toFixed(0)}%`);
        return `<div class="flex justify-between text-xs"><span>${statName}:</span><span class="font-semibold text-green-400">${val} (${buff.duration} enc.)</span></div>`;
    }).join('');
}

function renderCharacterSheet(isLevelUp = false) {
    if (gameState.currentView === 'battle') {
        addToLog("You cannot access your character sheet during combat!", 'text-red-400');
        return;
    }
    if (!player) return;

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
    const hasChanges = currentStatPoints !== characterSheetOriginalStats.statPoints;
    const { racialPassiveHtml, classAbilityHtml } = _buildCharSheetAbilities();

    const skillTreeBtnHtml = player.level >= 5
        ? `<button type="button" onclick="renderSkillTree()" class="btn btn-magic text-sm px-3 py-1 ${(player.skillPoints || 0) > 0 ? 'animate-pulse ring-2 ring-yellow-400' : ''}">Skills (${player.skillPoints || 0})</button>`
        : '';

    const container = document.createElement('div');
    container.className = 'w-full h-full';
    container.innerHTML = `
    <div class="w-full text-left flex flex-col h-full overflow-hidden">
        <h2 class="font-medieval text-xl mb-1 text-center title-glow">Character Sheet</h2>
        <div class="flex justify-between items-center mb-1 p-1 bg-slate-900/50 rounded-lg text-xs flex-shrink-0">
            <div>
                <span class="mr-1 font-semibold">Allocate:</span>
                ${[1, 5, 25, 100].map(amt => `<button type="button" onclick="setStatAllocationAmount(${amt})" class="btn ${statAllocationAmount === amt ? 'bg-yellow-600 border-yellow-800' : 'btn-primary'} text-xs py-0 px-2 h-6">${amt}x</button>`).join(' ')}
            </div>
            <p class="text-green-400 font-bold">Points: <span id="stat-points">${currentStatPoints}</span></p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-x-2 flex-grow overflow-y-auto inventory-scrollbar pr-1">
            <div class="space-y-1">
                <div>
                    <h3 class="font-bold text-sm text-yellow-300 mb-0.5">Main Stats</h3>
                    <div class="space-y-px">${_buildCharSheetMainStats(currentStatPoints)}</div>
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
            </div>
        </div>
        <div class="text-center mt-2 flex justify-center gap-3 flex-shrink-0 pt-1 border-t border-slate-700">
            <button type="button" onclick="resetStatAllocation()" class="btn btn-action text-sm px-4 py-1" ${!hasChanges ? 'disabled' : ''}>Reset</button>
            ${skillTreeBtnHtml}
            <button type="button" onclick="confirmStatAllocation()" class="btn btn-primary text-sm px-4 py-1">Done</button>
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
    characterSheetOriginalStats = null;
    addToLog("Your attributes have been confirmed.", "text-green-400");
    saveGame(false, true);

    if (gameState.currentView === 'character_sheet_levelup') renderTownSquare();
    else returnFromInventory();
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
    const scrollPos = mainView.querySelector(`#inventory-${inventoryActiveTab}-list`)?.scrollTop || 0;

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

    const getElementHtml = (element) => {
        if (!element || element === 'none') return '';
        const colors = {
            fire: 'text-red-400', water: 'text-blue-400', earth: 'text-stone-400',
            wind: 'text-teal-400', lightning: 'text-yellow-400', nature: 'text-green-400',
            light: 'text-yellow-100', void: 'text-purple-400'
        };
        return ` <span class="font-bold ${colors[element] || 'text-cyan-300'} text-xs uppercase">[${capitalize(element)}]</span>`;
    };

    const renderList = (category, title) => {
        const consumableOrder = ['healing', 'mana_restore', 'buff', 'cleanse', 'cleanse_specific', 'buff_apply', 'debuff_apply', 'debuff_special', 'trap', 'experimental'];
        const typeMapConsumables = {
            healing: 'Healing Potions', mana_restore: 'Mana Potions', buff: 'Buff Items',
            cleanse: 'Cleansing Items', cleanse_specific: 'Antidotes/Needles',
            buff_apply: 'Greases/Enhancements', debuff_apply: 'Throwables (Debuff)',
            debuff_special: 'Throwables (Special)', trap: 'Traps', experimental: 'Mysterious Concoctions'
        };
        const materialOrder = ['food_ingredient', 'alchemy', 'enchant', 'special', 'junk'];
        const typeMapMaterials = {
            food_ingredient: 'Cooking Ingredients', alchemy: 'Alchemy Reagents',
            enchant: 'Essences (Crafting)', special: 'Special Items', junk: 'Junk & Trophies'
        };

        let list = [];
        const itemCounts = {};

        if (['items', 'gardens', 'materials'].includes(category)) {
            const allowedTypes = category === 'items' ? consumableOrder : (category === 'gardens' ? ['seed', 'sapling'] : materialOrder);
            list = Object.keys(player.inventory.items || {})
                .filter(k => (player.inventory.items[k] || 0) > 0 && allowedTypes.includes(getItemDetails(k)?.type))
                .map(key => ({ key, details: getItemDetails(key) }))
                .sort((a, b) => {
                    const diff = allowedTypes.indexOf(a.details.type) - allowedTypes.indexOf(b.details.type);
                    return diff !== 0 ? diff : a.details.name.localeCompare(b.details.name);
                });
        } else if (category === 'lures') {
            list = Object.keys(player.inventory.lures || {})
                .filter(k => (player.inventory.lures[k] || 0) > 0 && getItemDetails(k))
                .sort((a, b) => getItemDetails(a).name.localeCompare(getItemDetails(b).name));
        } else {
            if (!Array.isArray(player.inventory[category])) player.inventory[category] = [];
            player.inventory[category] = player.inventory[category].filter(k => getItemDetails(k));
            player.inventory[category].forEach(k => { itemCounts[k] = (itemCounts[k] || 0) + 1; });

            const wepOrder = ['Hand-to-Hand', 'Dagger', 'Thrusting Sword', 'Curved Sword', 'Longsword', 'Axe', 'Hammer', 'Lance', 'Reaper', 'Bow'];
            list = Object.keys(itemCounts).sort((a, b) => {
                const dA = getItemDetails(a), dB = getItemDetails(b);
                if (category === 'weapons') {
                    const iA = wepOrder.indexOf(dA.class || ''), iB = wepOrder.indexOf(dB.class || '');
                    if (iA !== iB) return (iA === -1 ? 99 : iA) - (iB === -1 ? 99 : iB);
                }
                return dA.name.localeCompare(dB.name);
            });
        }

        if (list.length === 0) return `<p class="text-gray-400 text-center mt-4">No ${title.toLowerCase()} found.</p>`;

        let html = `<div id="inventory-${category}-list" class="h-full overflow-y-auto inventory-scrollbar pr-2 space-y-2">`;

        if (['items', 'gardens', 'materials'].includes(category)) {
            const typeMap = category === 'items' ? typeMapConsumables : (category === 'materials' ? typeMapMaterials : { seed: 'Seeds', sapling: 'Saplings' });
            let lastSub = '';
            list.forEach(({ key, details }) => {
                if (details.type !== lastSub) {
                    lastSub = details.type;
                    html += `<h4 class="font-semibold text-yellow-300 text-xs uppercase tracking-wider pt-2">${typeMap[lastSub] || capitalize(lastSub)}</h4>`;
                }
                const count = player.inventory.items[key] || 0;
                const countStr = count > 1 ? `(x${count})` : '';
                let btnHtml = '';
                if (category === 'items') {
                    if (isInBattle) {
                        btnHtml = `<button type="button" class="btn btn-item text-sm py-1 px-3" disabled title="Use via 'Item' action">Use</button>`;
                    } else if (['enchant', 'debuff_apply', 'debuff_special', 'trap'].includes(details.type)) {
                        btnHtml = `<button type="button" class="btn btn-item text-sm py-1 px-3" disabled>Use (Battle)</button>`;
                    } else {
                        btnHtml = `<button type="button" onclick="useItem('${key}')" class="btn btn-item text-sm py-1 px-3">Use</button>`;
                    }
                }
                html += `<div class="flex justify-between items-center p-2 bg-slate-800 rounded text-sm" onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()" onclick="showTooltip('${key}', event)">
                    <span>${details.name}${getElementHtml(details.element)} ${countStr}</span>${btnHtml}
                </div>`;
            });
        } else {
            list.forEach(key => {
                const details = getItemDetails(key);
                const count = category === 'lures' ? (player.inventory.lures[key] || 0) : (itemCounts[key] || 0);
                const countStr = category === 'lures' ? `(x${count} uses)` : (count > 1 ? `(x${count})` : '');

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

                const canInteract = !isInBattle || canTakeActionInBattle;
                let btnHtml = '';

                if (isEquipped) {
                    const slotType = category === 'armor' ? 'armor' : (category === 'lures' ? 'lure' : category.slice(0, -1));
                    const isDefault = ['fists', 'no_catalyst', 'travelers_garb', 'no_shield', 'no_lure'].includes(key);
                    if (!isDefault && !(isInBattle && slotType === 'lure')) {
                        btnHtml = `<button type="button" onclick="unequipItem('${slotType}', true, ${isInBattle})" class="btn btn-action text-sm py-1 px-3" ${!canInteract ? 'disabled' : ''}>Unequip</button>`;
                    }
                } else {
                    btnHtml = (isInBattle && category === 'lures')
                        ? `<button type="button" class="btn btn-primary text-sm py-1 px-3" disabled title="Cannot equip lures in battle">Equip</button>`
                        : `<button type="button" onclick="equipItem('${key}', ${isInBattle})" class="btn btn-primary text-sm py-1 px-3" ${!canInteract ? 'disabled' : ''}>Equip</button>`;
                }

                html += `<div class="flex justify-between items-center p-2 bg-slate-800 rounded text-sm" onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()" onclick="showTooltip('${key}', event)">
                    <span>${details.name}${getElementHtml(activeEl)} ${countStr} ${isEquipped ? "<span class='text-green-400 font-bold ml-2'>[E]</span>" : ''}</span>${btnHtml}
                </div>`;
            });
        }

        html += `</div>`;
        return html;
    };

    const renderSpellbook = () => {
        if (player.inventory.items?.['tome_of_lightning_stake'] && !player.spells['lightning_stake']) {
            player.spells['lightning_stake'] = { tier: 1 };
            addToLog("The Tome of the Lightning Stake hums... Its ancient knowledge flows into your mind!", "text-yellow-300 font-bold italic");
        }

        const known = Object.keys(player.spells || {}).filter(k => SPELLS[k]);
        if (known.length === 0) return `<p class="text-gray-400 text-center mt-4">You have not learned any spells.</p>`;

        const elOrder = ['fire', 'water', 'earth', 'wind', 'lightning', 'nature', 'light', 'void', 'healing', 'none'];
        known.sort((a, b) => {
            const iA = elOrder.indexOf(SPELLS[a].element || 'none');
            const iB = elOrder.indexOf(SPELLS[b].element || 'none');
            if (iA !== iB) return (iA === -1 ? 99 : iA) - (iB === -1 ? 99 : iB);
            return SPELLS[a].tiers[0].name.localeCompare(SPELLS[b].tiers[0].name);
        });

        const colors = { fire: 'text-red-300', water: 'text-blue-300', earth: 'text-stone-300', wind: 'text-teal-300', lightning: 'text-yellow-300', nature: 'text-green-300', light: 'text-yellow-100', void: 'text-purple-400' };
        return `<div id="inventory-spells-list" class="space-y-2 h-full overflow-y-auto inventory-scrollbar pr-2">` + known.map(key => {
            const tree = SPELLS[key];
            const tier = player.spells[key].tier || 1;
            const details = tree.tiers[tier - 1] || tree.tiers[0];
            let btn = '';
            if (tree.element === 'healing') {
                btn = isInBattle
                    ? `<button type="button" class="btn btn-item text-sm py-1 px-3" disabled title="Use via 'Magic' action">Cast</button>`
                    : `<button type="button" onclick="castHealingSpellOutsideCombat('${key}')" class="btn btn-item text-sm py-1 px-3" ${player.hp >= player.maxHp ? 'disabled' : ''}>Cast</button>`;
            }
            return `<div class="p-2 bg-slate-800 rounded text-sm border border-transparent hover:border-white/10" onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()" onclick="showTooltip('${key}', event)">
                <div class="flex justify-between items-center">
                    <span class="font-bold ${colors[tree.element] || 'text-purple-200'}">${details.name} (T${tier})</span>
                    <div class="flex items-center gap-2"><span class="text-blue-400 text-xs">${details.cost} MP</span>${btn}</div>
                </div>
            </div>`;
        }).join('') + `</div>`;
    };

    const renderKeyItemsList = () => {
        const keyItems = Object.keys(player.inventory.items || {}).filter(k => getItemDetails(k)?.type === 'key' && player.inventory.items[k] > 0);
        if (keyItems.length === 0) return `<p class="text-gray-400 text-center mt-4">No key items found.</p>`;
        return `<div id="inventory-key_items-list" class="space-y-2 h-full overflow-y-auto inventory-scrollbar pr-2">` + keyItems.map(key => {
            const btn = key === 'bestiary_notebook' ? `<button type="button" onclick="event.stopPropagation(); renderBestiaryMenu('inventory')" class="btn btn-primary text-sm py-1 px-3">Open</button>` : '';
            return `<div class="flex justify-between items-center p-2 bg-slate-800 rounded text-sm" onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()" onclick="showTooltip('${key}', event)"><span>${getItemDetails(key).name}</span>${btn}</div>`;
        }).join('') + `</div>`;
    };

    const tabHtml = '<div class="grid grid-cols-5 gap-1 mb-2">' + tabs.map(tab => {
        const cls = inventoryActiveTab === tab.key ? 'bg-yellow-600 border-yellow-800' : 'bg-slate-700 hover:bg-slate-600 border-slate-900';
        return `<button type="button" onclick="setInventoryTab('${tab.key}')" class="btn ${cls} text-xs py-1 px-2 flex items-center justify-center gap-1 w-full">${tab.icon} ${tab.title}</button>`;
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
    container.innerHTML = `
        <div class="w-full text-left h-full flex flex-col">
            <h2 class="font-medieval text-3xl mb-2 text-center title-glow">Inventory</h2>
            ${isInBattle ? '<p class="text-center text-yellow-400 text-sm mb-2">Equipping gear consumes your turn! Use items via the Item action.</p>' : ''}
            ${tabHtml}
            <div class="flex-grow overflow-hidden h-72">${(contentMap[inventoryActiveTab] || contentMap.consumables)()}</div>
            <div class="text-center mt-3">
                <button type="button" onclick="${isInBattle ? 'returnToBattleFromInventory()' : 'returnFromInventory()'}" class="btn btn-primary">Back</button>
            </div>
        </div>`;
    render(container);

    const newActiveList = mainView.querySelector(`#inventory-${inventoryActiveTab}-list`);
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
                <h3 class="text-md font-bold mb-2 text-yellow-300 text-left">Change Difficulty</h3>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">${cardsHtml}</div>
            </div>
            <div class="p-2 bg-slate-900/50 rounded-lg border border-slate-700 text-xs text-gray-400 flex flex-col sm:flex-row justify-between items-center mt-auto">
                <div><span class="font-bold text-yellow-300">Developer:</span> Discord: Grand Alter Arshya</div>
                <div>Email: <a href="#" onclick="window.location.href='mai' + 'lto:' + 'fatearshya.alter' + '@' + 'gmail.com'; return false;" class="hover:text-white underline">Contact Developer</a></div>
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
 * Fetches fallen Hardcore heroes from Firestore (with local fallback).
 */
async function renderGraveyard() {
    let entries = [];
    if (typeof db !== 'undefined' && db) {
        try {
            const snap = await db.collection(`artifacts/${appId}/public/data/graveyard`).limit(50).get();
            snap.forEach(doc => entries.push(doc.data()));
        } catch (err) {
            console.warn("Graveyard cloud fetch failed, using local fallback:", err);
        }
    }
    if (entries.length === 0) {
        try { entries = JSON.parse(localStorage.getItem('rpgGraveyard') || '[]'); } catch (e) { entries = []; }
    }

    const listHtml = entries.length === 0
        ? `<p class="text-gray-400 text-center">No heroes have fallen... yet.</p>`
        : entries.map(entry => `
            <div class="p-3 bg-slate-800 rounded-lg">
                <p class="font-bold text-yellow-300">${escapeHtmlText(entry.name)} - Level ${Number(entry.level) || 1}</p>
                <p class="text-sm text-gray-400">${escapeHtmlText(entry.cause)}</p>
                <p class="text-xs text-gray-500 mt-1">${escapeHtmlText(entry.date)}</p>
            </div>`).join('');

    $('#start-screen').classList.add('hidden');
    const screen = $('#changelog-screen');
    screen.innerHTML = `<div class="w-full text-center">
        <h2 class="font-medieval text-3xl mb-4 text-center title-glow">Graveyard</h2>
        <div class="h-80 overflow-y-auto inventory-scrollbar pr-2 space-y-3 text-left">${listHtml}</div>
        <div class="text-center mt-4"><button type="button" onclick="showStartScreen()" class="btn btn-primary">Back</button></div>
    </div>`;
    screen.classList.remove('hidden');
}

function renderChangelog() {
    $('#start-screen').classList.add('hidden');
    const screen = $('#changelog-screen');
    screen.classList.remove('hidden');

    const bodyHtml = CHANGELOG_DATA.map(v => `
        <div>
            <h3 class="font-bold text-lg text-yellow-300">${v.version} <span class="text-sm text-gray-400 font-normal">- ${v.date}</span></h3>
            <ul class="list-disc list-inside mt-2 space-y-1 text-gray-300">
                ${v.changes.map(c => `<li>${c}</li>`).join('')}
            </ul>
        </div>`).join('');

    screen.innerHTML = `<h2 class="font-medieval text-4xl mb-4 text-center text-yellow-400 title-glow">Changelog</h2>
        <div class="bg-slate-800 rounded-lg p-6 h-96 overflow-y-auto inventory-scrollbar space-y-6">${bodyHtml}</div>
        <div class="text-center mt-6"><button type="button" onclick="showStartScreen()" class="btn btn-primary">Back</button></div>`;
}

/**
 * Displays all monsters catalogued in `player.slainMonsters`.
 */
function renderBestiaryMenu(origin = 'inventory') {
    hideTooltip();
    gameState.currentView = 'bestiary';
    const backAction = origin === 'betty' ? "startBettyDialogue()" : "renderInventory()";
    const slain = player.slainMonsters || {};
    const discovered = Object.keys(slain).filter(k => slain[k] > 0 && MONSTER_SPECIES[k]);

    const listHtml = discovered.length === 0
        ? `<p class="text-gray-500">You haven't discovered any creatures yet.</p>`
        : discovered.map(key => {
            const m = MONSTER_SPECIES[key];
            const legBadge = player.legacyQuestProgress?.[key] ? `<span class="text-xs text-purple-300 font-bold ml-2">★ Legendary Slain</span>` : '';
            return `<div class="p-3 bg-slate-800 rounded-lg flex justify-between items-center text-left">
                <div>
                    <p class="font-bold text-yellow-300">${m.emoji || '👾'} ${m.name} ${legBadge}</p>
                    <p class="text-xs text-gray-400">Tier ${m.tier} • ${m.class} • ${m.location || 'Wilderness'}</p>
                </div>
                <span class="text-sm font-bold text-gray-300">Slain: ${slain[key]}</span>
            </div>`;
        }).join('');

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full text-center">
        <h2 class="font-medieval text-3xl mb-4 title-glow">Bestiary (${discovered.length} / ${Object.keys(MONSTER_SPECIES).length})</h2>
        <div class="h-80 overflow-y-auto inventory-scrollbar pr-2 space-y-2">${listHtml}</div>
        <div class="text-center mt-4"><button type="button" onclick="${backAction}" class="btn btn-primary">Back</button></div>
    </div>`;
    render(container);
}

// --- Betty Dialogue ---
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
        const idle = BETTY_DIALOGUE.betty_idle[Math.floor(Math.random() * BETTY_DIALOGUE.betty_idle.length)];
        const container = document.createElement('div');
        container.innerHTML = `<div class="w-full h-full flex flex-col items-center justify-center p-4">
            <div class="w-full max-w-lg text-center">
                <h2 class="font-medieval text-2xl mb-4 title-glow">Betty's Corner</h2>
                <p class="text-gray-400 mb-6 italic">"${idle}"</p>
                <div class="flex justify-center gap-4">
                    <button type="button" onclick="renderBestiaryMenu('betty')" class="btn btn-primary">View Bestiary</button>
                    <button type="button" onclick="renderTown()" class="btn btn-primary">Leave</button>
                </div>
            </div>
        </div>`;
        render(container);
    }
}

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