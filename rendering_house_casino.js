// rendering_house_casino.js
// Part 4 of 4 of the split Rendering System:
// Player Housing (Storage, Home Improvements, Garden & Seedmaker, Kitchen,
// Home Alchemy Lab, Training Grounds), Arcane Casino Hub & Classic Games
// (Blackjack, Poker, Slots, Baccarat, Roulette), Le Tricheur (Roguelike Blackjack),
// and Legacy Save Migration screens.

// =============================================================================
// SECTION 1: PLAYER HOUSING, STORAGE & HOME IMPROVEMENTS
// =============================================================================

function renderHouse() {
    gameState.currentView = 'house';
    updateRealTimePalette();

    if (!player.house?.owned) {
        const container = document.createElement('div');
        container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
        container.innerHTML = `<div class="w-full max-w-md text-center">
            <h2 class="font-medieval text-3xl mb-2 title-glow">Empty Homestead Plot</h2>
            <p class="text-gray-400 mb-6">A sturdy timber cottage can be raised here for <strong>1000 G</strong>, granting free rest, storage, a garden, kitchen, alchemy lab, and training arena.</p>
            <div class="flex justify-center gap-3">
                <button type="button" onclick="buildHouse()" class="btn btn-item px-6 py-2" ${player.gold < 1000 || player.level < 5 ? 'disabled' : ''}>Build House (1000 G)</button>
                <button type="button" onclick="renderResidentialDistrict()" class="btn btn-secondary">Back</button>
            </div>
        </div>`;
        render(container);
        return;
    }

    const h = player.house;
    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `<div class="w-full max-w-2xl text-center">
        <h2 class="font-medieval text-3xl mb-2 title-glow">${escapeHtmlText(player.name)}'s Homestead</h2>
        <p class="text-gray-400 italic mb-5">A warm refuge against the endless winter of Cocytus.</p>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
            <button type="button" onclick="restAtHouse()" class="btn btn-item py-3">🛏️ Rest (Free)</button>
            <button type="button" onclick="renderHouseStorage()" class="btn btn-primary py-3">📦 Storage Chest</button>
            <button type="button" onclick="openMirror()" class="btn btn-magic py-3">🪞 Vanity Mirror</button>
            ${h.gardenTier > 0 ? `<button type="button" onclick="renderGarden()" class="btn btn-item py-3">🌱 Garden</button>` : `<button type="button" class="btn btn-secondary py-3 opacity-60" disabled>🔒 Garden</button>`}
            ${h.kitchenTier > 0 ? `<button type="button" onclick="renderKitchen()" class="btn btn-primary py-3">🍲 Kitchen</button>` : `<button type="button" class="btn btn-secondary py-3 opacity-60" disabled>🔒 Kitchen</button>`}
            ${h.alchemyTier > 0 ? `<button type="button" onclick="renderAlchemyLab()" class="btn btn-magic py-3">⚗️ Alchemy Lab</button>` : `<button type="button" class="btn btn-secondary py-3 opacity-60" disabled>🔒 Alchemy Lab</button>`}
            ${h.trainingTier > 0 ? `<button type="button" onclick="renderTrainingGrounds()" class="btn btn-action py-3">⚔️ Training Grounds</button>` : `<button type="button" class="btn btn-secondary py-3 opacity-60" disabled>🔒 Training Grounds</button>`}
            <button type="button" onclick="renderHomeImprovements()" class="btn btn-primary py-3 col-span-2 sm:col-span-2">🔨 Home Improvements</button>
        </div>
        <button type="button" onclick="renderResidentialDistrict()" class="btn btn-secondary">Back to Residential Area</button>
    </div>`;
    render(container);
}

function renderHomeImprovements(activeCategory = 'storage') {
    gameState.currentView = 'home_improvements';
    const cats = Object.keys(HOME_IMPROVEMENTS);
    const catTabs = `<div class="flex flex-wrap justify-center gap-1 mb-4">` +
        cats.map(k => `<button type="button" onclick="renderHomeImprovements('${k}')" class="btn ${activeCategory === k ? 'bg-yellow-600 border-yellow-800' : 'btn-secondary'} text-xs py-1 px-2">${HOME_IMPROVEMENTS[k].name}</button>`).join('') +
        `</div>`;

    const cat = HOME_IMPROVEMENTS[activeCategory] || HOME_IMPROVEMENTS.storage;
    const curTier = player.house[`${activeCategory}Tier`] || 0;

    const upgradesHtml = cat.upgrades.map((u, idx) => {
        const owned = idx < curTier;
        const isNext = idx === curTier;
        return `<div class="p-3 bg-slate-800 rounded-lg border ${owned ? 'border-green-500' : (isNext ? 'border-yellow-500' : 'border-slate-700 opacity-60')} mb-2 flex justify-between items-center text-left">
            <div>
                <p class="font-bold ${owned ? 'text-green-400' : 'text-yellow-300'}">${u.name}</p>
                <p class="text-xs text-gray-300">${u.description}</p>
            </div>
            ${owned
                ? `<span class="text-xs font-bold text-green-400">OWNED</span>`
                : `<button type="button" onclick="purchaseHouseUpgrade('${activeCategory}')" class="btn btn-primary text-xs py-1 px-3" ${!isNext || player.gold < u.cost ? 'disabled' : ''}>Buy (${u.cost} G)</button>`}
        </div>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-2 text-center title-glow">Home Improvements</h2>
        ${catTabs}
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-72">${upgradesHtml}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderHouse()" class="btn btn-secondary">Back to House</button></div>
    </div>`;
    render(container);
}

function renderHouseStorage() {
    gameState.currentView = 'house_storage';
    const limits = typeof _getStorageLimits === 'function' ? _getStorageLimits() : { unique: 10, stack: 10 };
    const uniqueCount = typeof _getStorageUniqueSet === 'function' ? _getStorageUniqueSet().size : 0;

    const cats = [
        { key: 'consumables', cat: 'items', label: 'Items' },
        { key: 'weapons', cat: 'weapons', label: 'Wpns' },
        { key: 'catalysts', cat: 'catalysts', label: 'Cats' },
        { key: 'armor', cat: 'armor', label: 'Armor' },
        { key: 'shields', cat: 'shields', label: 'Shlds' },
        { key: 'lures', cat: 'lures', label: 'Lures' }
    ];

    const renderPane = (sourceObj, activeTab, setterName, actionFn, btnLabel, isPlayerInv) => {
        const currentCat = cats.find(c => c.key === activeTab)?.cat || 'items';
        const tabs = `<div class="flex flex-wrap gap-1 mb-2">` +
            cats.map(c => `<button type="button" onclick="${setterName}('${c.key}')" class="btn ${activeTab === c.key ? 'bg-yellow-600 border-yellow-800' : 'btn-secondary'} text-[10px] py-0.5 px-1.5">${c.label}</button>`).join('') +
            `</div>`;

        let rows = '';
        if (currentCat === 'items' || currentCat === 'lures') {
            rows = Object.keys(sourceObj[currentCat] || {})
                .filter(k => (sourceObj[currentCat][k] || 0) > 0 && getItemDetails(k)?.type !== 'key')
                .sort()
                .map(k => `<div class="flex justify-between items-center p-1.5 bg-slate-800 rounded text-xs mb-1" onmouseover="showTooltip('${k}', event)" onmouseout="hideTooltip()">
                    <span>${getItemDetails(k).name} (x${sourceObj[currentCat][k]})</span>
                    <button type="button" onclick="${actionFn}('${currentCat}', '${k}')" class="btn btn-primary text-[10px] py-0.5 px-2">${btnLabel}</button>
                </div>`).join('');
        } else {
            const counts = {};
            (sourceObj[currentCat] || []).forEach(k => { if (getItemDetails(k)?.rarity !== 'Broken') counts[k] = (counts[k] || 0) + 1; });
            const equippedKey = isPlayerInv ? (
                currentCat === 'weapons' ? findKeyByInstance(WEAPONS, player.equippedWeapon) :
                currentCat === 'catalysts' ? findKeyByInstance(CATALYSTS, player.equippedCatalyst) :
                currentCat === 'armor' ? findKeyByInstance(ARMOR, player.equippedArmor) :
                findKeyByInstance(SHIELDS, player.equippedShield)
            ) : null;

            rows = Object.keys(counts).sort().map(k => {
                const avail = counts[k] - (k === equippedKey ? 1 : 0);
                if (avail <= 0) return '';
                return `<div class="flex justify-between items-center p-1.5 bg-slate-800 rounded text-xs mb-1" onmouseover="showTooltip('${k}', event)" onmouseout="hideTooltip()">
                    <span>${getItemDetails(k).name} (x${avail})</span>
                    <button type="button" onclick="${actionFn}('${currentCat}', '${k}')" class="btn btn-primary text-[10px] py-0.5 px-2">${btnLabel}</button>
                </div>`;
            }).join('');
        }
        return `${tabs}<div class="h-56 overflow-y-auto inventory-scrollbar pr-1">${rows || '<p class="text-xs text-gray-500 italic">Empty.</p>'}</div>`;
    };

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <div class="flex justify-between items-center mb-2">
            <h2 class="font-medieval text-2xl title-glow">Storage (${uniqueCount}/${limits.unique} types • Max ${limits.stack}/stack)</h2>
            <div class="flex gap-1">
                <button type="button" onclick="placeAllInStorage()" class="btn btn-primary text-xs py-1 px-2">Deposit All</button>
                <button type="button" onclick="takeAllFromStorage()" class="btn btn-item text-xs py-1 px-2">Take All</button>
            </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 flex-grow">
            <div class="bg-slate-900/60 p-2 rounded border border-slate-700">
                <h4 class="text-xs font-bold text-yellow-300 uppercase mb-1">Your Bag</h4>
                ${renderPane(player.inventory, storagePlayerInvTab, 'setStoragePlayerInvTab', 'moveToStorage', 'Store', true)}
            </div>
            <div class="bg-slate-900/60 p-2 rounded border border-slate-700">
                <h4 class="text-xs font-bold text-cyan-300 uppercase mb-1">Storage Chest</h4>
                ${renderPane(player.house.storage, storageChestTab, 'setStorageChestTab', 'moveFromStorage', 'Take', false)}
            </div>
        </div>
        <div class="text-center mt-2"><button type="button" onclick="renderHouse()" class="btn btn-secondary">Back to House</button></div>
    </div>`;
    render(container);
}

// =============================================================================
// SECTION 2: GARDEN, KITCHEN, ALCHEMY LAB & TRAINING GROUNDS
// =============================================================================

let activeSeedSelection = null;

function showSeedSelection(plotIndex, isTreePlot) {
    activeSeedSelection = { plotIndex, isTreePlot };
    const panel = document.getElementById('seed-selection-panel');
    if (!panel) return;

    const seeds = Object.keys(player.inventory.items || {}).filter(k => {
        const d = ITEMS[k];
        if (!d || (player.inventory.items[k] || 0) <= 0) return false;
        return isTreePlot ? d.type === 'sapling' : d.type === 'seed';
    });

    panel.innerHTML = seeds.length === 0
        ? `<p class="text-xs text-gray-400">No ${isTreePlot ? 'saplings' : 'seeds'} in your bag.</p><button type="button" onclick="hideSeedSelection()" class="btn btn-secondary text-xs mt-2">Close</button>`
        : `<p class="text-xs font-bold text-yellow-300 mb-2">Choose a ${isTreePlot ? 'Sapling' : 'Seed'} to Plant:</p>
           <div class="flex flex-wrap gap-1 justify-center">${seeds.map(k =>
               `<button type="button" onclick="plantSeed(${plotIndex}, '${k}', ${isTreePlot})" class="btn btn-item text-xs py-1 px-2">${ITEMS[k].name} (x${player.inventory.items[k]})</button>`
           ).join('')}</div>
           <button type="button" onclick="hideSeedSelection()" class="btn btn-secondary text-xs mt-2">Cancel</button>`;
    panel.classList.remove('hidden');
}

function hideSeedSelection() {
    activeSeedSelection = null;
    document.getElementById('seed-selection-panel')?.classList.add('hidden');
}

function renderGarden() {
    gameState.currentView = 'garden';
    const tier = player.house.gardenTier || 1;
    const upgrade = HOME_IMPROVEMENTS.garden.upgrades[tier - 1];
    const width = upgrade?.size?.width || 2;
    const now = Date.now();

    const formatPlot = (plot, idx, isTree) => {
        if (!plot || !plot.seed) {
            return `<button type="button" onclick="showSeedSelection(${idx}, ${isTree})" class="garden-plot garden-plot-dirt ${isTree ? 'tree-plot' : ''}" title="Empty Plot">🟫</button>`;
        }
        const info = SEEDS[plot.seed];
        if (plot.growthStage >= 3) {
            return `<button type="button" onclick="harvestPlant(${idx}, ${isTree})" class="garden-plot garden-plot-ready ${isTree ? 'tree-plot' : ''}" title="Ready to harvest!">${info?.harvestEmoji || '🌾'}</button>`;
        }
        let totalTime = info?.growthTime || 900000;
        if (player.isSkillActive('verdant_touch')) totalTime = Math.floor(totalTime * 0.90);
        if (plot.isAccelerated) totalTime = Math.floor(totalTime * 0.75);
        const remMin = Math.max(1, Math.ceil((totalTime - (now - plot.plantedAt)) / 60000));
        const stageIcon = plot.growthStage === 0 ? '🌰' : (plot.growthStage === 1 ? '🌱' : '🌿');
        return `<div class="garden-plot garden-plot-growing ${isTree ? 'tree-plot' : ''}">${stageIcon}<span class="garden-timer">${remMin}m</span></div>`;
    };

    const plotsHtml = (player.house.garden || []).map((p, i) => formatPlot(p, i, false)).join('');
    let treeHtml = '';
    if (upgrade?.treeSize && player.house.treePlots?.length > 0) {
        treeHtml = `<div class="mt-3">
            <h4 class="text-xs font-bold text-green-300 uppercase mb-1">Arboretum (Trees)</h4>
            <div class="grid gap-2 mx-auto" style="grid-template-columns: repeat(${upgrade.treeSize.width}, minmax(48px, 60px)); width: fit-content;">
                ${player.house.treePlots.map((p, i) => formatPlot(p, i, true)).join('')}
            </div>
        </div>`;
    }

    const processable = Object.keys(player.inventory.items || {}).filter(k =>
        (player.inventory.items[k] || 0) > 0 && Object.values(SEEDS).some(s => s.growsInto === k)
    );
    const seedmakerHtml = processable.length > 0
        ? `<div class="mt-3 p-2 bg-slate-800/80 rounded border border-slate-700">
            <h4 class="text-xs font-bold text-yellow-300 uppercase mb-1">Seedmaker (1 Crop → 2 Seeds)</h4>
            <div class="flex flex-wrap gap-1 justify-center">${processable.map(k =>
                `<button type="button" onclick="processPlantInSeedmaker('${k}'); renderGarden();" class="btn btn-primary text-[10px] py-0.5 px-2">${ITEMS[k].name} (x${player.inventory.items[k]})</button>`
            ).join('')}</div>
          </div>`
        : '';

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col text-center">
        <h2 class="font-medieval text-3xl mb-2 title-glow">Backyard Garden</h2>
        <div id="seed-selection-panel" class="hidden mb-3 p-2 bg-slate-900 border border-yellow-500 rounded-lg"></div>
        <div class="flex-grow overflow-y-auto inventory-scrollbar">
            <div class="grid gap-2 mx-auto" style="grid-template-columns: repeat(${width}, minmax(44px, 56px)); width: fit-content;">${plotsHtml}</div>
            ${treeHtml}
            ${seedmakerHtml}
        </div>
        <div class="mt-3"><button type="button" onclick="renderHouse()" class="btn btn-secondary">Back to House</button></div>
    </div>`;
    render(container);
}

function renderKitchen() {
    gameState.currentView = 'kitchen';
    const known = (player.knownCookingRecipes || []).filter(k => COOKING_RECIPES[k]);

    const listHtml = known.length === 0
        ? `<p class="text-gray-400 text-center mt-6">You don't know any cooking recipes yet. Buy scrolls at the General Store or find them in the Wilderness!</p>`
        : known.map(key => {
            const r = COOKING_RECIPES[key];
            const ingText = Object.entries(r.ingredients).map(([ik, amt]) => {
                const label = ['meat', 'veggie', 'seasoning'].includes(ik) ? `Any ${capitalize(ik)}` : (getItemDetails(ik)?.name || ik);
                return `${amt}x ${label}`;
            }).join(', ');
            return `<div class="p-3 bg-slate-800 rounded-lg border border-slate-700 mb-2 flex justify-between items-center text-left"
                         onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
                <div>
                    <p class="font-bold text-amber-300">${r.name} <span class="text-xs text-gray-400">(Tier ${r.tier})</span></p>
                    <p class="text-xs text-gray-300">${ingText}</p>
                </div>
                <button type="button" onclick="cookRecipe('${key}')" class="btn btn-item text-xs py-1 px-3">Cook & Eat</button>
            </div>`;
        }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-2 text-center title-glow">Home Kitchen</h2>
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-80">${listHtml}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderHouse()" class="btn btn-secondary">Back to House</button></div>
    </div>`;
    render(container);
}

// --- Home Alchemy Lab ---
let alchemySlotsState = [];
let activeAlchemySlotIndex = null;

function renderAlchemyLab() {
    gameState.currentView = 'alchemy_lab';
    const tier = player.house.alchemyTier || 1;
    const slotCount = tier >= 2 ? 4 : 3;

    if (alchemySlotsState.length !== slotCount) {
        alchemySlotsState = new Array(slotCount).fill(null);
    }

    const slotCls = tier >= 2 ? 'slot-tier-2' : 'slot-tier-1';
    const slotsHtml = alchemySlotsState.map((itemKey, idx) => {
        const label = itemKey ? (getItemDetails(itemKey)?.name || itemKey) : `Slot ${idx + 1}`;
        return `<div onclick="openAlchemyIngredientPicker(${idx})" class="alchemy-slot ${slotCls} ${itemKey ? 'filled' : ''}">${label}<div class="alchemy-connector"></div></div>`;
    }).join('');

    const allFilled = alchemySlotsState.every(Boolean);
    const previewOutcome = allFilled ? determineBrewingOutcome(alchemySlotsState) : null;
    const outputLabel = previewOutcome ? (getItemDetails(previewOutcome.potion)?.name || 'Unknown Brew') : 'Output';

    let pickerHtml = '';
    if (activeAlchemySlotIndex !== null) {
        // Count how many of each item are already reserved in other slots
        const reserved = {};
        alchemySlotsState.forEach((k, i) => { if (k && i !== activeAlchemySlotIndex) reserved[k] = (reserved[k] || 0) + 1; });

        const candidates = Object.keys(player.inventory.items || {}).filter(k => {
            const avail = (player.inventory.items[k] || 0) - (reserved[k] || 0);
            const d = ITEMS[k];
            return avail > 0 && d && (d.alchemyType || d.cookingType === 'veggie' || d.type === 'enchant');
        }).sort();

        pickerHtml = `<div class="ingredient-picker mt-3">
            <div class="flex justify-between items-center mb-2">
                <span class="text-xs font-bold text-yellow-300">Select Reagent for Slot ${activeAlchemySlotIndex + 1}</span>
                <button type="button" onclick="clearAlchemySlot(${activeAlchemySlotIndex})" class="btn btn-action text-[10px] py-0.5 px-2">Clear Slot</button>
            </div>
            <div class="ingredient-picker-grid">
                ${candidates.map(k => {
                    const avail = (player.inventory.items[k] || 0) - (reserved[k] || 0);
                    return `<button type="button" onclick="selectAlchemyIngredient(${activeAlchemySlotIndex}, '${k}')" class="ingredient-item p-2 rounded text-xs hover:border-yellow-400">${ITEMS[k].name} (x${avail})</button>`;
                }).join('') || '<p class="text-xs text-gray-400">No reagents available.</p>'}
            </div>
        </div>`;
    }

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col text-center">
        <h2 class="font-medieval text-3xl mb-1 title-glow">Home Alchemy Lab (Tier ${tier})</h2>
        <p class="text-xs text-gray-400 mb-3">Combine ${slotCount} reagents to synthesize potions or experiment.</p>
        <div class="flex-grow overflow-y-auto inventory-scrollbar">
            <div class="alchemy-station">
                ${slotsHtml}
                <div class="alchemy-slot alchemy-output ${allFilled ? 'filled' : ''}">${outputLabel}</div>
            </div>
            <div class="flex justify-center gap-3 mt-4">
                <button type="button" onclick="executeHomeBrew()" class="btn btn-magic px-6" ${!allFilled ? 'disabled' : ''}>⚗️ Brew</button>
                <button type="button" onclick="alchemySlotsState = []; activeAlchemySlotIndex = null; renderAlchemyLab();" class="btn btn-secondary">Clear All</button>
            </div>
            ${pickerHtml}
        </div>
        <div class="mt-3"><button type="button" onclick="alchemySlotsState = []; activeAlchemySlotIndex = null; renderHouse();" class="btn btn-secondary">Back to House</button></div>
    </div>`;
    render(container);
}

window.openAlchemyIngredientPicker = function(idx) {
    activeAlchemySlotIndex = idx;
    renderAlchemyLab();
};

window.selectAlchemyIngredient = function(idx, itemKey) {
    alchemySlotsState[idx] = itemKey;
    activeAlchemySlotIndex = null;
    renderAlchemyLab();
};

window.clearAlchemySlot = function(idx) {
    alchemySlotsState[idx] = null;
    activeAlchemySlotIndex = null;
    renderAlchemyLab();
};

window.executeHomeBrew = function() {
    if (!alchemySlotsState.every(Boolean)) return;
    const outcome = determineBrewingOutcome(alchemySlotsState);
    brewHomePotion(outcome);
    alchemySlotsState = [];
    activeAlchemySlotIndex = null;
    renderAlchemyLab();
};

// --- Training Grounds ---
let trainingConfigState = { gridSize: 5, enemies: [{ key: 'goblin', rarity: 'common', element: 'none' }] };

function renderTrainingGrounds() {
    gameState.currentView = 'training_grounds';
    const tier = player.house.trainingTier || 1;
    const unlockedSpecies = Object.keys(player.slainMonsters || {}).filter(k => (player.slainMonsters[k] || 0) > 0 && MONSTER_SPECIES[k]);
    if (unlockedSpecies.length === 0) unlockedSpecies.push('goblin');

    if (tier === 1) {
        const container = document.createElement('div');
        container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
        container.innerHTML = `<div class="w-full max-w-md text-center">
            <h2 class="font-medieval text-3xl mb-2 title-glow">Sparring Circle</h2>
            <p class="text-gray-400 mb-6">Practice your rotations against a simulated foe. HP and MP are restored when training ends.</p>
            <div class="flex flex-col gap-3">
                <button type="button" onclick="startTrainingBattle()" class="btn btn-action py-3">⚔️ Start 1v1 Spar</button>
                <button type="button" onclick="renderHouse()" class="btn btn-secondary">Back to House</button>
            </div>
        </div>`;
        render(container);
        return;
    }

    const rowsHtml = trainingConfigState.enemies.map((cfg, idx) => `
        <div class="flex flex-wrap gap-2 items-center bg-slate-800 p-2 rounded mb-2">
            <select onchange="trainingConfigState.enemies[${idx}].key = this.value" class="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-white flex-grow">
                ${unlockedSpecies.map(k => `<option value="${k}" ${cfg.key === k ? 'selected' : ''}>${MONSTER_SPECIES[k].name}</option>`).join('')}
            </select>
            <select onchange="trainingConfigState.enemies[${idx}].rarity = this.value" class="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-white">
                ${Object.keys(MONSTER_RARITY).map(r => `<option value="${r}" ${cfg.rarity === r ? 'selected' : ''}>${capitalize(r)}</option>`).join('')}
            </select>
            <select onchange="trainingConfigState.enemies[${idx}].element = this.value" class="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-white">
                ${Object.keys(ELEMENTS).filter(e => e !== 'healing').map(e => `<option value="${e}" ${cfg.element === e ? 'selected' : ''}>${capitalize(e)}</option>`).join('')}
            </select>
            ${trainingConfigState.enemies.length > 1 ? `<button type="button" onclick="trainingConfigState.enemies.splice(${idx}, 1); renderTrainingGrounds();" class="btn btn-action text-xs py-0.5 px-2">&times;</button>` : ''}
        </div>`).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col text-center">
        <h2 class="font-medieval text-3xl mb-2 title-glow">Arena of Champions</h2>
        <div class="flex justify-center items-center gap-3 mb-3 text-xs">
            <label>Grid Size:
                <select onchange="trainingConfigState.gridSize = parseInt(this.value, 10)" class="bg-slate-800 border border-slate-600 rounded px-2 py-1 text-white ml-1">
                    ${[5, 6, 7, 8, 9, 10].map(n => `<option value="${n}" ${trainingConfigState.gridSize === n ? 'selected' : ''}>${n}x${n}</option>`).join('')}
                </select>
            </label>
            <button type="button" onclick="if (trainingConfigState.enemies.length < 6) { trainingConfigState.enemies.push({ key: '${unlockedSpecies[0]}', rarity: 'common', element: 'none' }); renderTrainingGrounds(); }" class="btn btn-primary text-xs py-1 px-2">+ Add Enemy</button>
        </div>
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-1 h-64">${rowsHtml}</div>
        <div class="flex justify-center gap-3 mt-3">
            <button type="button" onclick="startTrainingBattle()" class="btn btn-action px-6">⚔️ Begin Simulation</button>
            <button type="button" onclick="renderHouse()" class="btn btn-secondary">Back</button>
        </div>
    </div>`;
    render(container);
}

window.startTrainingBattle = function() {
    const safeBiome = player.biomeOrder?.[0] || 'forest';
    const cfg = player.house.trainingTier >= 2
        ? { gridSize: trainingConfigState.gridSize, enemies: JSON.parse(JSON.stringify(trainingConfigState.enemies)) }
        : { gridSize: 5, enemies: [{ key: 'goblin', rarity: 'common', element: 'none' }] };
    startBattle(safeBiome, { trainingConfig: cfg });
};

function endTraining() {
    if (preTrainingState) {
        player.hp = preTrainingState.hp;
        player.mp = preTrainingState.mp;
        preTrainingState = null;
    }
    player.clearBattleBuffs();
    currentEnemies = [];
    addToLog("Training session concluded. Your HP and MP have been restored.", "text-green-400");
    updateStatsView();
    renderTrainingGrounds();
}

// =============================================================================
// SECTION 3: ARCANE CASINO HUB & CLASSIC GAMES
// =============================================================================

let casinoSecretProgress = 0;

window.triggerCasinoSecretStep = function(step) {
    if (player.unlocks?.roguelikeCardGame) return;
    if (step === casinoSecretProgress + 1) {
        casinoSecretProgress++;
        if (casinoSecretProgress >= 3) {
            player.unlocks.roguelikeCardGame = true;
            casinoSecretProgress = 0;
            addToLog("A hidden velvet curtain parts... You have discovered Le Tricheur!", "text-purple-400 font-bold title-glow");
            saveGame(false, true);
            renderArcaneCasino();
        }
    } else {
        casinoSecretProgress = step === 1 ? 1 : 0;
    }
};

function renderArcaneCasino() {
    gameState.currentView = 'casino_hub';
    applyTheme('casino');

    const hasAllClues = ['ripped_paper_1', 'ripped_paper_2', 'ripped_paper_3', 'ripped_paper_4', 'ripped_paper_5']
        .every(k => (player.inventory.items?.[k] || 0) > 0);

    const secretUnlocked = Boolean(player.unlocks?.roguelikeCardGame);

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `<div class="w-full max-w-xl text-center">
        <h2 class="font-medieval text-4xl text-yellow-300 mb-2 title-glow">The Crooked Card</h2>
        <p class="text-gray-300 italic mb-6 text-sm">
            "Fortunes rise and <span onclick="triggerCasinoSecretStep(1)" class="cursor-pointer hover:text-yellow-300">bal</span>ance
            <span onclick="triggerCasinoSecretStep(2)" class="cursor-pointer hover:text-yellow-300">at</span> the
            <span onclick="triggerCasinoSecretStep(3)" class="cursor-pointer hover:text-yellow-300">ro</span>yal tables of Cocytus."
        </p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            <button type="button" onclick="renderBlackjack()" class="btn btn-primary py-3">🃏 Arcane 21 (Blackjack)</button>
            <button type="button" onclick="renderPoker()" class="btn btn-primary py-3">♠️ Wizard's Folly (5-Card Draw)</button>
            <button type="button" onclick="renderSlots()" class="btn btn-primary py-3">🎰 Arcane Slots</button>
            <button type="button" onclick="renderBaccarat()" class="btn btn-primary py-3">💎 Banker's Favor (Baccarat)</button>
            <button type="button" onclick="renderRoulette()" class="btn btn-primary py-3 sm:col-span-2">🎡 Spinner of Fate (Roulette)</button>
            ${secretUnlocked
                ? `<button type="button" onclick="renderRoguelikeBuyInScreen()" class="btn btn-magic py-3 sm:col-span-2 border-yellow-400 text-yellow-200">👑 Le Tricheur (Backroom Stakes)</button>`
                : (hasAllClues ? `<button type="button" onclick="player.unlocks.roguelikeCardGame = true; renderArcaneCasino();" class="btn btn-magic py-2 sm:col-span-2">🔑 Piece Together the Ripped Papers</button>` : '')}
        </div>
        <button type="button" onclick="renderArcaneQuarter()" class="btn btn-secondary">Leave Casino</button>
    </div>`;
    render(container);
}

function _formatCardBadge(card, hidden = false) {
    if (hidden) return `<span class="inline-flex items-center justify-center w-12 h-16 bg-purple-950 border-2 border-purple-400 rounded text-xl font-bold shadow">🂠</span>`;
    const isRed = card.suit === '♥' || card.suit === '♦' || card.suit === 'JOKER_RED';
    const suitTxt = card.suit === 'JOKER_RED' ? '🃏' : (card.suit === 'JOKER_BLACK' ? '🃏' : card.suit);
    const abilityTag = card.abilityName ? `<span class="text-[9px] text-purple-600 font-bold leading-none">${card.abilityName}</span>` : '';
    return `<span class="inline-flex flex-col items-center justify-center min-w-[3rem] h-16 px-1 bg-slate-100 ${isRed ? 'text-red-600' : 'text-slate-900'} border-2 ${card.ability ? 'border-purple-500' : 'border-slate-400'} rounded font-bold shadow">
        <span class="text-sm leading-tight">${card.value}${suitTxt}</span>${abilityTag}
    </span>`;
}

// --- Blackjack ---
function renderBlackjack() {
    gameState.currentView = 'blackjack';
    updateBlackjackUI();
}

function updateBlackjackUI() {
    const s = blackjackState;
    const hideDealerHole = s.gamePhase === 'playerTurn';
    const dealerCards = s.dealerHand.map((c, i) => _formatCardBadge(c, hideDealerHole && i === 1)).join(' ');
    const playerCards = s.playerHand.map(c => _formatCardBadge(c)).join(' ');
    const dealerScore = hideDealerHole ? '?' : calculateHandValue(s.dealerHand);
    const playerScore = calculateHandValue(s.playerHand);

    let controls = '';
    if (s.gamePhase === 'betting' || s.gamePhase === 'results') {
        const defBet = Math.min(player.gold, player.lastCasinoBet || 10) || 10;
        controls = `<div class="flex justify-center items-center gap-2 mt-4">
            <input type="number" id="bj-bet-input" min="1" max="${player.gold}" value="${defBet}" class="w-28 bg-slate-800 border border-slate-600 rounded px-2 py-1 text-white text-center">
            <button type="button" onclick="startBlackjack(parseInt(document.getElementById('bj-bet-input').value, 10))" class="btn btn-primary">Deal</button>
        </div>`;
    } else if (s.gamePhase === 'playerTurn') {
        controls = `<div class="flex justify-center gap-3 mt-4">
            <button type="button" onclick="playerHit()" class="btn btn-action">Hit</button>
            <button type="button" onclick="playerStand()" class="btn btn-item">Stand</button>
        </div>`;
    }

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full max-w-lg text-center">
        <h2 class="font-medieval text-3xl text-yellow-300 mb-2 title-glow">Arcane 21</h2>
        <p class="text-sm text-cyan-200 mb-4">${s.statusMessage}</p>
        <div class="mb-4"><p class="text-xs text-gray-400 mb-1">Dealer (${dealerScore})</p><div class="flex justify-center gap-2 min-h-[4rem]">${dealerCards}</div></div>
        <div class="mb-4"><p class="text-xs text-gray-400 mb-1">You (${playerScore})</p><div class="flex justify-center gap-2 min-h-[4rem]">${playerCards}</div></div>
        ${controls}
        <div class="mt-6"><button type="button" onclick="renderArcaneCasino()" class="btn btn-secondary">Back to Casino</button></div>
    </div>`;
    render(container);
}

// --- 5-Card Draw Poker ---
function renderPoker() {
    gameState.currentView = 'poker';
    updatePokerUI();
}

window.togglePokerDiscard = function(idx) {
    if (pokerState.gamePhase !== 'drawing') return;
    const pos = pokerState.playerDiscards.indexOf(idx);
    if (pos > -1) pokerState.playerDiscards.splice(pos, 1);
    else pokerState.playerDiscards.push(idx);
    updatePokerUI();
};

function updatePokerUI() {
    const s = pokerState;
    const showDealer = s.gamePhase === 'results';
    const dealerCards = s.dealerHand.map(c => _formatCardBadge(c, !showDealer)).join(' ');
    const playerCards = s.playerHand.map((c, i) => {
        const marked = s.playerDiscards.includes(i);
        return `<div onclick="togglePokerDiscard(${i})" class="cursor-pointer transition-transform ${marked ? '-translate-y-2 ring-2 ring-red-500 rounded' : ''}">${_formatCardBadge(c)}</div>`;
    }).join('');

    let controls = '';
    if (s.gamePhase === 'betting' || s.gamePhase === 'results') {
        const defAnte = Math.min(player.gold, player.lastCasinoAnte || 10) || 10;
        controls = `<div class="flex justify-center items-center gap-2 mt-4">
            <input type="number" id="poker-ante-input" min="1" max="${player.gold}" value="${defAnte}" class="w-28 bg-slate-800 border border-slate-600 rounded px-2 py-1 text-white text-center">
            <button type="button" onclick="startPoker(parseInt(document.getElementById('poker-ante-input').value, 10))" class="btn btn-primary">Deal Ante</button>
        </div>`;
    } else if (s.gamePhase === 'drawing') {
        controls = `<div class="mt-4"><button type="button" onclick="playerDraw()" class="btn btn-action">Draw (${s.playerDiscards.length} Discards)</button></div>`;
    }

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full max-w-lg text-center">
        <h2 class="font-medieval text-3xl text-yellow-300 mb-2 title-glow">Wizard's Folly</h2>
        <p class="text-sm text-cyan-200 mb-4">${s.statusMessage}</p>
        <div class="mb-4"><p class="text-xs text-gray-400 mb-1">Dealer</p><div class="flex justify-center gap-2 min-h-[4rem]">${dealerCards}</div></div>
        <div class="mb-4"><p class="text-xs text-gray-400 mb-1">Your Hand (Click cards to discard)</p><div class="flex justify-center gap-2 min-h-[4rem]">${playerCards}</div></div>
        ${controls}
        <div class="mt-6"><button type="button" onclick="renderArcaneCasino()" class="btn btn-secondary">Back to Casino</button></div>
    </div>`;
    render(container);
}

// --- Slots ---
function renderSlots() {
    gameState.currentView = 'slots';
    const stripHtml = Array(4).fill(REELS).flat().map(sym => `<div class="reel-symbol">${sym}</div>`).join('');
    const defBet = Math.min(player.gold, player.lastCasinoBet || 10) || 10;

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full max-w-lg text-center">
        <h2 class="font-medieval text-3xl text-yellow-300 mb-2 title-glow">Arcane Slots</h2>
        <p id="slot-status-msg" class="text-sm text-cyan-200 mb-4">${slotState.statusMessage}</p>
        <div class="flex justify-center gap-3 mb-4">
            ${[0, 1, 2].map(i => `<div class="slot-reel-window"><div id="reel-strip-${i}" class="reel-strip">${stripHtml}</div></div>`).join('')}
        </div>
        <div class="flex justify-center items-center gap-2 mb-3">
            <input type="number" id="slot-bet-input" min="1" max="${player.gold}" value="${defBet}" class="w-28 bg-slate-800 border border-slate-600 rounded px-2 py-1 text-white text-center">
            <button type="button" id="slot-spin-btn" onclick="startSlots(parseInt(document.getElementById('slot-bet-input').value, 10))" class="btn btn-action">Spin!</button>
        </div>
        <p class="text-[11px] text-gray-400 mb-4">💎x3: 500x • 💰x3: 100x • 7️⃣x3: 75x • 🧈x3: 25x • 🍒x3: 10x • 🍒x2: 5x • 🍒x1: 2x</p>
        <button type="button" onclick="renderArcaneCasino()" class="btn btn-secondary">Back to Casino</button>
    </div>`;
    render(container);
}

function updateSlotUI() {
    const statusEl = document.getElementById('slot-status-msg');
    const spinBtn = document.getElementById('slot-spin-btn');
    if (statusEl) statusEl.textContent = slotState.statusMessage;
    if (spinBtn) spinBtn.disabled = slotState.gamePhase === 'spinning';
}

// --- Baccarat ---
function renderBaccarat() {
    gameState.currentView = 'baccarat';
    updateBaccaratUI();
}

function updateBaccaratUI() {
    const s = baccaratState;
    const pCards = s.playerHand.map(c => _formatCardBadge(c)).join(' ');
    const bCards = s.bankerHand.map(c => _formatCardBadge(c)).join(' ');
    const defBet = Math.min(player.gold, player.lastCasinoBet || 10) || 10;

    const controls = (s.gamePhase === 'betting' || s.gamePhase === 'results')
        ? `<div class="mt-4 space-y-2">
            <input type="number" id="bacc-bet-input" min="1" max="${player.gold}" value="${defBet}" class="w-28 bg-slate-800 border border-slate-600 rounded px-2 py-1 text-white text-center">
            <div class="flex justify-center gap-2">
                <button type="button" onclick="startBaccarat(parseInt(document.getElementById('bacc-bet-input').value, 10), 'player')" class="btn btn-primary text-sm">Bet Player (1:1)</button>
                <button type="button" onclick="startBaccarat(parseInt(document.getElementById('bacc-bet-input').value, 10), 'banker')" class="btn btn-action text-sm">Bet Banker (0.95:1)</button>
                <button type="button" onclick="startBaccarat(parseInt(document.getElementById('bacc-bet-input').value, 10), 'tie')" class="btn btn-magic text-sm">Bet Tie (8:1)</button>
            </div>
        </div>`
        : '';

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full max-w-lg text-center">
        <h2 class="font-medieval text-3xl text-yellow-300 mb-2 title-glow">Banker's Favor</h2>
        <p class="text-sm text-cyan-200 mb-4">${s.statusMessage}</p>
        <div class="grid grid-cols-2 gap-4 mb-4">
            <div><p class="text-xs text-gray-400 mb-1">Player (${s.playerScore})</p><div class="flex justify-center gap-1 min-h-[4rem]">${pCards}</div></div>
            <div><p class="text-xs text-gray-400 mb-1">Banker (${s.bankerScore})</p><div class="flex justify-center gap-1 min-h-[4rem]">${bCards}</div></div>
        </div>
        ${controls}
        <div class="mt-6"><button type="button" onclick="renderArcaneCasino()" class="btn btn-secondary">Back to Casino</button></div>
    </div>`;
    render(container);
}

// --- Roulette ---
function renderRoulette() {
    gameState.currentView = 'roulette';
    rouletteState.gamePhase = 'betting';
    rouletteState.bets = {};
    rouletteState.totalBet = 0;
    rouletteState.winningNumber = null;
    rouletteState.statusMessage = 'Place your bets!';
    _mountRouletteBoard();
}

function _mountRouletteBoard() {
    const s = rouletteState;
    let tableHtml = `<div id="roulette-cell-0" onclick="placeRouletteBet('straight_0')" class="roulette-cell green" style="grid-column: 1 / 2; grid-row: 1 / 4;">0<span class="bet-chip-count" id="chip-straight_0"></span></div>`;

    for (let col = 0; col < 12; col++) {
        [3, 2, 1].forEach((rowOffset, rIdx) => {
            const num = col * 3 + rowOffset;
            const color = ROULETTE_NUMBERS[num].color;
            tableHtml += `<div id="roulette-cell-${num}" onclick="placeRouletteBet('straight_${num}')" class="roulette-cell ${color}" style="grid-column: ${col + 2}; grid-row: ${rIdx + 1};">${num}<span class="bet-chip-count" id="chip-straight_${num}"></span></div>`;
        });
    }

    // Outside bets (Rows 4–7)
    tableHtml += `
        <div id="roulette-cell-1st12" onclick="placeRouletteBet('1st12')" class="roulette-cell outside" style="grid-column: 2 / 6; grid-row: 4;">1st 12<span class="bet-chip-count" id="chip-1st12"></span></div>
        <div id="roulette-cell-2nd12" onclick="placeRouletteBet('2nd12')" class="roulette-cell outside" style="grid-column: 6 / 10; grid-row: 4;">2nd 12<span class="bet-chip-count" id="chip-2nd12"></span></div>
        <div id="roulette-cell-3rd12" onclick="placeRouletteBet('3rd12')" class="roulette-cell outside" style="grid-column: 10 / 14; grid-row: 4;">3rd 12<span class="bet-chip-count" id="chip-3rd12"></span></div>
        <div id="roulette-cell-low" onclick="placeRouletteBet('low')" class="roulette-cell outside" style="grid-column: 2 / 4; grid-row: 5;">1-18<span class="bet-chip-count" id="chip-low"></span></div>
        <div id="roulette-cell-even" onclick="placeRouletteBet('even')" class="roulette-cell outside" style="grid-column: 4 / 6; grid-row: 5;">EVEN<span class="bet-chip-count" id="chip-even"></span></div>
        <div id="roulette-cell-red" onclick="placeRouletteBet('red')" class="roulette-cell red" style="grid-column: 6 / 8; grid-row: 5;">RED<span class="bet-chip-count" id="chip-red"></span></div>
        <div id="roulette-cell-black" onclick="placeRouletteBet('black')" class="roulette-cell black" style="grid-column: 8 / 10; grid-row: 5;">BLACK<span class="bet-chip-count" id="chip-black"></span></div>
        <div id="roulette-cell-odd" onclick="placeRouletteBet('odd')" class="roulette-cell outside" style="grid-column: 10 / 12; grid-row: 5;">ODD<span class="bet-chip-count" id="chip-odd"></span></div>
        <div id="roulette-cell-high" onclick="placeRouletteBet('high')" class="roulette-cell outside" style="grid-column: 12 / 14; grid-row: 5;">19-36<span class="bet-chip-count" id="chip-high"></span></div>
        <div id="roulette-cell-col1" onclick="placeRouletteBet('col1')" class="roulette-cell outside" style="grid-column: 2 / 6; grid-row: 6;">Col 1<span class="bet-chip-count" id="chip-col1"></span></div>
        <div id="roulette-cell-col2" onclick="placeRouletteBet('col2')" class="roulette-cell outside" style="grid-column: 6 / 10; grid-row: 6;">Col 2<span class="bet-chip-count" id="chip-col2"></span></div>
        <div id="roulette-cell-col3" onclick="placeRouletteBet('col3')" class="roulette-cell outside" style="grid-column: 10 / 14; grid-row: 6;">Col 3<span class="bet-chip-count" id="chip-col3"></span></div>`;

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center';
    container.innerHTML = `<div class="roulette-container text-center">
        <h2 class="font-medieval text-2xl text-yellow-300 title-glow">Spinner of Fate</h2>
        <p id="roulette-status" class="text-xs text-cyan-200 mb-1">${s.statusMessage}</p>
        <div id="roulette-result-display">?</div>
        <div class="roulette-table p-1 rounded mb-3">${tableHtml}</div>
        <div class="flex flex-wrap justify-center items-center gap-2 text-xs">
            <label>Chip: <input type="number" id="roulette-chip-val" value="${s.betAmountPerChip}" min="1" onchange="rouletteState.betAmountPerChip = Math.max(1, parseInt(this.value, 10) || 10); recalculateTotalRouletteBet(); updateRouletteUI();" class="w-16 bg-slate-800 border border-slate-600 rounded px-1 py-0.5 text-white"></label>
            <span id="roulette-total-bet" class="font-bold text-yellow-300">Total: 0 G</span>
            <button type="button" id="roulette-spin-btn" onclick="spinRouletteWheel()" class="btn btn-action text-xs py-1 px-3">Spin</button>
            <button type="button" onclick="clearRouletteBets()" class="btn btn-secondary text-xs py-1 px-2">Clear</button>
            <button type="button" onclick="renderRoulette()" class="btn btn-primary text-xs py-1 px-2">New Round</button>
            <button type="button" onclick="renderArcaneCasino()" class="btn btn-secondary text-xs py-1 px-2">Back</button>
        </div>
    </div>`;
    render(container);
    updateRouletteUI();
}

function updateRouletteUI(isSpinTick = false, displayNum = null) {
    const s = rouletteState;
    const statusEl = document.getElementById('roulette-status');
    const resultEl = document.getElementById('roulette-result-display');
    const totalEl = document.getElementById('roulette-total-bet');
    const spinBtn = document.getElementById('roulette-spin-btn');

    if (statusEl) statusEl.textContent = s.statusMessage;
    if (totalEl) totalEl.textContent = `Total: ${s.totalBet} G`;
    if (spinBtn) spinBtn.disabled = s.gamePhase !== 'betting' || s.totalBet === 0;

    if (resultEl) {
        const shown = isSpinTick ? displayNum : s.winningNumber;
        resultEl.textContent = shown !== null && shown !== undefined ? shown : '?';
    }

    document.querySelectorAll('.bet-chip-count').forEach(el => { el.textContent = ''; });
    for (const betType in s.bets) {
        const chipEl = document.getElementById(`chip-${betType}`);
        if (chipEl && s.bets[betType] > 0) chipEl.textContent = `x${s.bets[betType]}`;
    }
}

// =============================================================================
// SECTION 4: LE TRICHEUR (ROGUELIKE BLACKJACK UI)
// =============================================================================

function renderRoguelikeGame() {
    const state = player.roguelikeBlackjackState;
    if (!state || !state.runActive) {
        renderRoguelikeBuyInScreen();
        return;
    }

    switch (state.gamePhase) {
        case 'shop':
            renderRoguelikeShop();
            break;
        case 'conjuring':
            renderRoguelikeConjure();
            break;
        case 'arcana_choice':
            renderRoguelikeArcanaChoice();
            break;
        case 'arcana_selection':
            renderRoguelikeArcanaSelection();
            break;
        case 'hand_results':
            renderRoguelikeResultsUI();
            break;
        case 'patron_skill_choice':
            renderPatronSkillChoice(state.lastSkillPool || []);
            break;
        default:
            renderRoguelikeHandUI();
            break;
    }
}

function renderRoguelikeBuyInScreen() {
    gameState.currentView = 'roguelike_buy_in';
    applyTheme('void');

    const state = player.roguelikeBlackjackState;
    const canResume = !state.runActive && (state.currentAnteIndex > 0 || state.currentVingtUnIndex > 0);
    const highestCleared = state.highestAnteCleared || 0;

    const deckUnlockReqs = {
        base_deck: 0,
        pebble_deck: 1,
        unstable_deck: 2,
        stable_deck: 3,
        greed_deck: 4,
        blighted_deck: 5,
        glass_deck: 6
    };

    const deckOptions = Object.entries(DECK_DEFINITIONS).map(([k, d]) => {
        const reqAnte = deckUnlockReqs[k] ?? 0;
        if (highestCleared >= reqAnte) {
            return `<option value="${k}">${d.name} — ${d.description}</option>`;
        }
        return `<option value="${k}" disabled>🔒 ??? (Clear Ante ${reqAnte} to unlock)</option>`;
    }).join('');

    const defaultBuyIn = Math.min(Math.max(100, state.buyIn || 500), Math.max(100, player.gold));

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full max-w-lg text-center">
        <h2 class="font-medieval text-3xl text-yellow-300 mb-2 title-glow">Le Tricheur</h2>
        <p class="text-xs text-gray-300 mb-4">Conquer 8 escalating Antes of modified Blackjack. Clear Antes to unlock new Decks and massive Gold multipliers.</p>
        ${canResume
            ? `<div class="p-3 bg-purple-950/60 border border-purple-500 rounded-lg mb-4">
                <p class="text-sm text-purple-200 mb-2">Paused Run Detected — Ante ${state.currentAnteIndex + 1}</p>
                <button type="button" onclick="startRoguelikeRun(0)" class="btn btn-magic w-full">Resume Saved Run</button>
              </div>`
            : ''}
        <div class="bg-slate-800/80 p-4 rounded-lg border border-slate-700 space-y-3 mb-4 text-left">
            <div>
                <label for="rl-deck-select" class="text-xs font-bold text-yellow-300 block mb-1">Choose Deck</label>
                <select id="rl-deck-select" class="w-full bg-slate-900 border border-slate-600 rounded px-2 py-2 text-xs text-white">${deckOptions}</select>
            </div>
            <div>
                <label for="rl-buyin-input" class="text-xs font-bold text-yellow-300 block mb-1">Buy-In (Min 100 G)</label>
                <input type="number" id="rl-buyin-input" min="100" max="${player.gold}" value="${defaultBuyIn}" class="w-full bg-slate-900 border border-slate-600 rounded px-2 py-1.5 text-sm text-white">
            </div>
            <button type="button" onclick="startRoguelikeRun(parseInt(document.getElementById('rl-buyin-input').value, 10), document.getElementById('rl-deck-select').value)" class="btn btn-primary w-full py-2" ${player.gold < 100 ? 'disabled' : ''}>Start New Run</button>
        </div>
        <button type="button" onclick="renderArcaneCasino()" class="btn btn-secondary">Back to Casino</button>
    </div>`;
    render(container);
}

function renderRoguelikeHandUI() {
    gameState.currentView = 'roguelike_hand_ui';
    applyTheme('casino');

    const s = player.roguelikeBlackjackState;
    const ante = ANTE_STRUCTURE[s.currentAnteIndex];
    const vingtUn = ante?.vingtUns?.[s.currentVingtUnIndex];
    if (!ante || !vingtUn) { renderRoguelikeBuyInScreen(); return; }

    const hideDealerHole = s.gamePhase === 'player_draft' || s.gamePhase === 'dealer_draft';
    const dealerScore = s.dealerHand.length > 0
        ? (hideDealerHole ? `${s.dealerHand[0].weight} + ?` : calculateHandValue(s.dealerHand))
        : 0;
    const playerScore = calculateHandValue(s.playerHand);
    const { base, mult, finalScore } = getRoguelikeScoreComponents(false);
    const maxHandSize = s.runUpgrades.handSize + (hasPatronSkill(s, 'Jester Gambit') ? 1 : 0);
    const canDraft = s.gamePhase === 'player_draft' && (s.playerHand.length < maxHandSize || s.spectralHandActive);

    const patronHtml = (s.patronSkills || []).map(key => {
        const sk = PATRON_SKILLS[key];
        if (!sk) return '';
        const desc = sk.desc.replace(/'/g, "\\'");
        return `<div class="text-[11px] p-1 bg-slate-800 rounded border border-purple-700/60" onmouseover="showSimpleTooltip('${desc}', event)" onmouseout="hideSimpleTooltip()"><strong>${sk.name}</strong></div>`;
    }).join('') || '<p class="text-[11px] text-gray-500">None</p>';

    const passivesHtml = (s.passiveModifiers || []).map(key => {
        const mod = BJ_PASSIVE_MODIFIERS[key];
        if (!mod) return '';
        const sell = Math.floor(mod.cost * 0.5);
        const desc = mod.desc.replace(/'/g, "\\'");
        return `<div class="flex justify-between items-center text-[11px] p-1 bg-slate-800 rounded" onmouseover="showSimpleTooltip('${desc}', event)" onmouseout="hideSimpleTooltip()">
            <span class="font-bold truncate pr-1">${mod.name}</span>
            <button type="button" onclick="sellRoguelikePassive('${key}')" class="btn btn-action text-[10px] py-0 px-1.5" ${s.gamePhase !== 'player_draft' ? 'disabled' : ''}>Sell (${sell})</button>
        </div>`;
    }).join('') || '<p class="text-[11px] text-gray-500">None</p>';

    const consumablesHtml = (s.consumables || []).map((key, idx) => {
        const item = BJ_CONSUMABLES[key];
        if (!item) return '';
        const sell = Math.floor(item.cost * 0.5);
        const desc = item.desc.replace(/'/g, "\\'");
        return `<div class="flex items-center gap-1 text-[11px]" onmouseover="showSimpleTooltip('${desc}', event)" onmouseout="hideSimpleTooltip()">
            <button type="button" onclick="roguelikePlayerDraft(null, '${key}')" class="btn btn-item text-[10px] py-0.5 px-2 flex-grow truncate" ${s.gamePhase !== 'player_draft' ? 'disabled' : ''}>${item.name}</button>
            <button type="button" onclick="sellRoguelikeConsumable(${idx})" class="btn btn-action text-[10px] py-0.5 px-1.5" ${s.gamePhase !== 'player_draft' ? 'disabled' : ''}>${sell}</button>
        </div>`;
    }).join('') || '<p class="text-[11px] text-gray-500">None</p>';

    const poolHtml = (s.sharedPool || []).map((card, idx) => `
        <div ${canDraft ? `onclick="roguelikePlayerDraft(${idx})"` : ''} class="${canDraft ? 'cursor-pointer hover:-translate-y-1 transition-transform' : 'opacity-60'}">
            ${_formatCardBadge(card)}
        </div>`).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col text-center p-1">
        <div class="flex flex-wrap justify-between items-center gap-2 mb-2 px-1 text-xs">
            <span class="font-medieval text-base text-yellow-300">Ante ${s.currentAnteIndex + 1}: ${vingtUn.name} • <span class="text-amber-300">${s.currentCrookards} C</span></span>
            <span class="font-bold text-green-300">Chips: ${s.currentChips} / ${vingtUn.chipsToWin}</span>
            <span class="font-bold text-cyan-200">Hands: ${s.currentHandsLeft}</span>
            <div class="flex gap-1">
                <button type="button" onclick="renderDeckViewerModal()" class="btn btn-primary text-[10px] py-0.5 px-2">Deck (${s.deck.length}/${s.masterDeckList.length})</button>
                <button type="button" onclick="roguelikePauseRun()" class="btn btn-secondary text-[10px] py-0.5 px-2">Pause</button>
            </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-2 flex-grow overflow-hidden">
            <div class="flex flex-col gap-2 overflow-y-auto inventory-scrollbar text-left">
                <div class="bg-slate-900/60 p-2 rounded border border-slate-700">
                    <h4 class="text-[10px] font-bold text-purple-300 uppercase mb-1">Patron Skills</h4>
                    <div class="space-y-1">${patronHtml}</div>
                </div>
                <div class="bg-slate-900/60 p-2 rounded border border-slate-700">
                    <h4 class="text-[10px] font-bold text-yellow-300 uppercase mb-1">Passives (${s.passiveModifiers.length}/${s.runUpgrades.passiveSlots})</h4>
                    <div class="space-y-1">${passivesHtml}</div>
                </div>
                <div class="bg-slate-900/60 p-2 rounded border border-slate-700">
                    <h4 class="text-[10px] font-bold text-green-300 uppercase mb-1">Consumables (${s.consumables.length}/${s.runUpgrades.consumableSlots})</h4>
                    <div class="space-y-1">${consumablesHtml}</div>
                </div>
            </div>
            <div class="flex flex-col justify-between bg-slate-900/40 p-2 rounded border border-slate-700">
                <div>
                    <p class="text-xs font-bold text-red-400 mb-1">Dealer (${dealerScore})</p>
                    <div class="flex flex-wrap justify-center gap-1.5 min-h-[4rem]">${s.dealerHand.map((c, i) => _formatCardBadge(c, hideDealerHole && i > 0)).join('')}</div>
                </div>
                <div class="my-2">
                    <p class="text-xs text-yellow-300 font-bold mb-1">${s.statusMessage}</p>
                    <div class="bg-slate-950/70 rounded py-1 px-2 text-xs font-bold">
                        <span class="text-yellow-300">${base}</span> × <span class="text-cyan-300">${mult}</span> = <span class="text-green-400 text-sm">${finalScore}</span>
                    </div>
                </div>
                <div>
                    <p class="text-xs font-bold text-green-400 mb-1">Your Hand (${playerScore})</p>
                    <div class="flex flex-wrap justify-center gap-1.5 min-h-[4rem] mb-2">${s.playerHand.map(c => _formatCardBadge(c)).join('')}</div>
                    <div class="flex justify-center gap-2">
                        <button type="button" onclick="roguelikePlayerStand()" class="btn btn-primary text-xs py-1.5 px-4" ${s.gamePhase !== 'player_draft' ? 'disabled' : ''}>Stand</button>
                        <button type="button" onclick="roguelikePlayerRerollPool()" class="btn btn-action text-xs py-1.5 px-3" ${s.gamePhase !== 'player_draft' || s.currentRerollsLeft <= 0 || s.runUpgrades.rerollsToHands ? 'disabled' : ''}>Reroll (${s.currentRerollsLeft})</button>
                    </div>
                </div>
            </div>
            <div class="bg-slate-900/60 p-2 rounded border border-slate-700 flex flex-col overflow-y-auto inventory-scrollbar">
                <h4 class="text-xs font-bold text-yellow-300 uppercase mb-2">Shared Pool (Click to Draft)</h4>
                <div class="flex flex-wrap justify-center gap-2">${poolHtml}</div>
            </div>
        </div>
    </div>`;
    render(container);
    mainView.classList.remove('items-center', 'p-6');
    mainView.classList.add('p-2');
}

function renderRoguelikeResultsUI() {
    gameState.currentView = 'roguelike_results_ui';
    applyTheme('casino');
    updateStatsView();

    const s = player.roguelikeBlackjackState;
    const ante = ANTE_STRUCTURE[s.currentAnteIndex];
    const vingtUn = ante?.vingtUns?.[s.currentVingtUnIndex];
    const targetChips = vingtUn?.chipsToWin || 0;
    const scoreMet = s.currentChips >= targetChips;
    const pEval = s.playerFinalEval || { rawValue: 0, handName: 'N/A' };
    const dEval = s.dealerFinalEval || { rawValue: 0, handName: 'N/A' };

    let nextBtn = '';
    if (scoreMet) {
        const label = s.currentVingtUnIndex === 2 ? 'Vingt-un Complete! Claim Patron Reward' : 'Vingt-un Complete! Visit Void Market';
        nextBtn = `<button type="button" onclick="completeVingtUn()" class="btn btn-item px-6 py-2">${label}</button>`;
    } else if (s.currentHandsLeft > 0) {
        nextBtn = `<button type="button" onclick="startNextHand()" class="btn btn-primary px-6 py-2">Next Hand (${s.currentHandsLeft} Left)</button>`;
    } else {
        nextBtn = `<button type="button" onclick="roguelikeLoseRun('out of hands')" class="btn btn-action px-6 py-2">Out of Hands — End Run</button>`;
    }

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full max-w-2xl text-center">
        <h2 class="font-medieval text-3xl text-yellow-300 mb-3 title-glow">Hand Complete</h2>
        <div class="grid grid-cols-2 gap-4 mb-4">
            <div class="bg-slate-800/80 p-3 rounded border border-slate-700">
                <p class="font-bold text-green-400 text-sm">You (${pEval.rawValue}) — ${pEval.handName}</p>
                <div class="flex flex-wrap justify-center gap-1 mt-2">${s.playerHand.map(c => _formatCardBadge(c)).join('')}</div>
            </div>
            <div class="bg-slate-800/80 p-3 rounded border border-slate-700">
                <p class="font-bold text-red-400 text-sm">Dealer (${dEval.rawValue}) — ${dEval.handName}</p>
                <div class="flex flex-wrap justify-center gap-1 mt-2">${s.dealerHand.map(c => _formatCardBadge(c)).join('')}</div>
            </div>
        </div>
        <p class="text-sm text-gray-300 mb-1">${s.statusMessage}</p>
        <p class="text-4xl font-bold ${s.lastScore > 0 ? 'text-green-400' : 'text-red-400'} mb-2">+${s.lastScore} Chips</p>
        <p class="text-lg font-bold text-yellow-300 mb-5">Progress: ${s.currentChips} / ${targetChips}</p>
        ${nextBtn}
    </div>`;
    render(container);
}

function renderRoguelikeShop() {
    gameState.currentView = 'roguelike_shop';
    applyTheme('void');

    const s = player.roguelikeBlackjackState;
    if (!s.shopStock || s.shopStock.length === 0) generateRoguelikeShopStock();

    const nextVingtUn = ANTE_STRUCTURE[s.currentAnteIndex]?.vingtUns?.[s.currentVingtUnIndex];
    const continueBtn = nextVingtUn
        ? `<button type="button" onclick="startVingtUn()" class="btn btn-item text-sm">Next: ${nextVingtUn.name} (${nextVingtUn.chipsToWin} Chips)</button>`
        : `<button type="button" onclick="renderCashOutPrompt()" class="btn btn-item text-sm">Finish Ante ${s.currentAnteIndex + 1}</button>`;

    const lockCost = s.runUpgrades.cheaperLocks ? 1 : (s.shopLockCost || 2);
    const shopHtml = (s.shopStock || []).map(key => {
        const tool = BJ_PASSIVE_MODIFIERS[key] || BJ_CONSUMABLES[key] || BJ_RUN_UPGRADES[key] || BJ_CONJURE_PACKS[key] || BJ_ARCANA_PACKS[key] || BJ_ARCANA_RITUALS[key];
        if (!tool) return '';
        const isLocked = (s.shopLockedSlots || []).includes(key);
        const desc = (tool.desc || '').replace(/'/g, "\\'");
        return `<div class="p-2.5 bg-slate-800 rounded border ${isLocked ? 'border-yellow-400' : 'border-purple-700/60'} text-left mb-2" onmouseover="showSimpleTooltip('${desc}', event)" onmouseout="hideSimpleTooltip()">
            <div class="flex justify-between items-center gap-2">
                <div>
                    <p class="font-bold text-sm text-yellow-200">${tool.name}</p>
                    <p class="text-[11px] text-gray-300">${tool.desc}</p>
                </div>
                <div class="flex flex-col gap-1 flex-shrink-0">
                    <button type="button" onclick="buyRoguelikeTool('${key}')" class="btn btn-primary text-xs py-1 px-2.5" ${s.currentCrookards < tool.cost ? 'disabled' : ''}>Buy (${tool.cost} C)</button>
                    <button type="button" onclick="toggleShopLock('${key}')" class="btn ${isLocked ? 'btn-action' : 'btn-secondary'} text-[10px] py-0.5 px-2" ${!isLocked && s.currentCrookards < lockCost ? 'disabled' : ''}>${isLocked ? 'Unlock 🔒' : `Lock (${lockCost} C)`}</button>
                </div>
            </div>
        </div>`;
    }).join('');

    let drawerHtml = '';
    if (roguelikeShopActiveDrawer === 'patron') {
        drawerHtml = (s.patronSkills || []).map(k => `<div class="p-1.5 bg-slate-800 rounded text-xs mb-1"><strong>${PATRON_SKILLS[k]?.name || k}</strong><p class="text-[10px] text-gray-400">${PATRON_SKILLS[k]?.desc || ''}</p></div>`).join('') || '<p class="text-xs text-gray-500">None</p>';
    } else if (roguelikeShopActiveDrawer === 'upgrades') {
        const u = s.runUpgrades || {};
        drawerHtml = `<div class="text-xs space-y-1 text-left">
            <p>Passive Slots: <strong>${u.passiveSlots}</strong></p>
            <p>Consumable Slots: <strong>${u.consumableSlots}</strong></p>
            <p>Hand Size: <strong>${u.handSize}</strong></p>
            <p>Bonus Hands/Vingt-un: <strong>+${u.bonusHandsPerVingtUn || 0}</strong></p>
            <p>Bonus Rerolls/Vingt-un: <strong>+${u.bonusRerollsPerVingtUn || 0}</strong></p>
            <p>Base Multiplier: <strong>+${u.baseMultiplier || 0}</strong></p>
        </div>`;
    } else if (roguelikeShopActiveDrawer === 'consumables') {
        drawerHtml = (s.consumables || []).map((k, idx) => {
            const it = BJ_CONSUMABLES[k];
            const sell = Math.floor((it?.cost || 2) * 0.5);
            return `<div class="flex justify-between items-center p-1.5 bg-slate-800 rounded text-xs mb-1"><span>${it?.name || k}</span><button type="button" onclick="sellRoguelikeConsumableShop(${idx})" class="btn btn-action text-[10px] py-0.5 px-2">Sell (${sell})</button></div>`;
        }).join('') || '<p class="text-xs text-gray-500">None</p>';
    } else {
        drawerHtml = (s.passiveModifiers || []).map(k => {
            const m = BJ_PASSIVE_MODIFIERS[k];
            const sell = Math.floor((m?.cost || 4) * 0.5);
            return `<div class="flex justify-between items-center p-1.5 bg-slate-800 rounded text-xs mb-1"><span>${m?.name || k}</span><button type="button" onclick="sellRoguelikePassiveShop('${k}')" class="btn btn-action text-[10px] py-0.5 px-2">Sell (${sell})</button></div>`;
        }).join('') || '<p class="text-xs text-gray-500">None</p>';
    }

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col text-center p-1">
        <div class="flex justify-between items-center mb-2">
            <h2 class="font-medieval text-2xl text-purple-300 title-glow">The Void Market</h2>
            <span class="font-bold text-yellow-300">Crookards: ${s.currentCrookards}</span>
            <button type="button" onclick="renderDeckViewerModal()" class="btn btn-primary text-xs py-1 px-2">Deck (${s.masterDeckList.length})</button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-5 gap-3 flex-grow overflow-hidden">
            <div class="md:col-span-3 overflow-y-auto inventory-scrollbar pr-1 h-72">${shopHtml}</div>
            <div class="md:col-span-2 flex flex-col bg-slate-900/60 p-2 rounded border border-slate-700 overflow-hidden">
                <div class="grid grid-cols-4 gap-1 mb-2">
                    ${[['passives', 'Passives'], ['consumables', 'Items'], ['patron', 'Patron'], ['upgrades', 'Stats']].map(([dk, dl]) =>
                        `<button type="button" onclick="setRoguelikeShopDrawer('${dk}')" class="btn ${roguelikeShopActiveDrawer === dk ? 'bg-yellow-600 border-yellow-800' : 'btn-secondary'} text-[10px] py-1 px-1">${dl}</button>`
                    ).join('')}
                </div>
                <div class="flex-grow overflow-y-auto inventory-scrollbar pr-1 h-56">${drawerHtml}</div>
            </div>
        </div>
        <div class="flex flex-wrap justify-center gap-2 mt-3">
            ${continueBtn}
            <button type="button" onclick="roguelikeRerollShop()" class="btn btn-action text-sm" ${!hasPatronSkill(s, 'Shopaholic') && s.currentCrookards < s.shopRerollCost ? 'disabled' : ''}>Reroll (${hasPatronSkill(s, 'Shopaholic') ? 'Free' : `${s.shopRerollCost} C`})</button>
            <button type="button" onclick="roguelikePauseRun()" class="btn btn-secondary text-sm">Pause Run</button>
        </div>
    </div>`;
    render(container);
}

function renderPatronSkillChoice(skillPoolKeys = []) {
    gameState.currentView = 'patron_skill_choice';
    applyTheme('void');

    const s = player.roguelikeBlackjackState;
    const cardsHtml = skillPoolKeys.map(key => {
        const sk = PATRON_SKILLS[key];
        if (!sk) return '';
        const owned = hasPatronSkill(s, key);
        return `<div class="p-3 bg-slate-800 rounded-lg border border-purple-600 flex flex-col justify-between text-left ${owned ? 'opacity-50' : ''}">
            <div>
                <h4 class="font-bold text-yellow-300 text-base mb-1">${sk.name}</h4>
                <p class="text-xs text-gray-300 mb-2">${sk.desc}</p>
            </div>
            <button type="button" onclick="awardPatronSkill('${key}')" class="btn btn-magic text-xs w-full py-1.5" ${owned ? 'disabled' : ''}>${owned ? 'Already Owned' : 'Choose Boon'}</button>
        </div>`;
    }).join('');

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full max-w-2xl text-center">
        <h2 class="font-medieval text-3xl text-yellow-300 mb-2 title-glow">The Patron's Favor</h2>
        <p class="text-xs text-gray-400 mb-4">Choose one permanent Patron Skill for the remainder of your run.</p>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">${cardsHtml}</div>
        <button type="button" onclick="skipPatronSkillChoice()" class="btn btn-secondary text-xs">Skip</button>
    </div>`;
    render(container);
}

function renderCashOutPrompt() {
    gameState.currentView = 'cash_out_prompt';
    const s = player.roguelikeBlackjackState;
    const ante = ANTE_STRUCTURE[s.currentAnteIndex];
    const payout = s.buyIn * (ante?.payoutRatio || 2);

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full max-w-md text-center">
        <h2 class="font-medieval text-3xl text-yellow-300 mb-2 title-glow">Ante ${s.currentAnteIndex + 1} Cleared!</h2>
        <p class="text-gray-300 mb-6">Cash out now for <strong>${payout} G</strong>, or risk it all in Ante ${s.currentAnteIndex + 2}?</p>
        <div class="flex flex-col gap-3">
            <button type="button" onclick="roguelikeCashOut()" class="btn btn-item py-3">💰 Cash Out (${payout} G)</button>
            <button type="button" onclick="startNextAnte()" class="btn btn-action py-3">🔥 Push On to Ante ${s.currentAnteIndex + 2}</button>
        </div>
    </div>`;
    render(container);
}

function renderRoguelikeConjure() {
    const s = player.roguelikeBlackjackState;
    const disp = s.conjurePackDisplay;
    const pack = BJ_CONJURE_PACKS[disp.packKey];
    if (!pack) { renderRoguelikeShop(); return; }

    const cardsHtml = disp.cards.map((c, idx) => {
        const chosen = disp.chosenIndices.includes(idx);
        return `<div onclick="selectConjuredCard(${idx})" class="cursor-pointer transition-transform ${chosen ? '-translate-y-2 ring-2 ring-yellow-400 rounded' : ''}">${_formatCardBadge(c)}</div>`;
    }).join('');

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full max-w-lg text-center">
        <h2 class="font-medieval text-3xl text-purple-300 mb-2 title-glow">${pack.name}</h2>
        <p class="text-xs text-gray-300 mb-4">Select ${pack.choose} card(s) to bind to your deck (${disp.chosenIndices.length}/${pack.choose}).</p>
        <div class="flex flex-wrap justify-center gap-3 mb-6">${cardsHtml}</div>
        <div class="flex justify-center gap-3">
            <button type="button" onclick="confirmConjuredCards()" class="btn btn-item" ${disp.chosenIndices.length !== pack.choose ? 'disabled' : ''}>Confirm</button>
            <button type="button" onclick="cancelConjure()" class="btn btn-secondary">Skip</button>
        </div>
    </div>`;
    render(container);
}

function renderRoguelikeArcanaChoice() {
    const s = player.roguelikeBlackjackState;
    const disp = s.arcanaPackDisplay;
    if (!disp) { renderRoguelikeShop(); return; }

    const cardsHtml = disp.arcana.map(k => {
        const a = BJ_ARCANA_RITUALS[k];
        const sel = disp.chosenKey === k;
        return `<div onclick="selectArcanaChoice('${k}')" class="p-3 bg-slate-800 rounded border-2 ${sel ? 'border-yellow-400' : 'border-purple-700'} cursor-pointer text-left">
            <p class="font-bold text-purple-300 text-sm">${a.name}</p>
            <p class="text-xs text-gray-300 mt-1">${a.desc}</p>
        </div>`;
    }).join('');

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full max-w-2xl text-center">
        <h2 class="font-medieval text-3xl text-purple-300 mb-2 title-glow">Choose an Arcana</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">${cardsHtml}</div>
        <div class="flex justify-center gap-3">
            <button type="button" onclick="confirmArcanaChoice()" class="btn btn-magic" ${!disp.chosenKey ? 'disabled' : ''}>Invoke</button>
            <button type="button" onclick="cancelArcanaChoice()" class="btn btn-secondary">Refund & Back</button>
        </div>
    </div>`;
    render(container);
}

function renderRoguelikeArcanaSelection(deckOverride = null, statusMsg = '') {
    const s = player.roguelikeBlackjackState;
    const arcana = BJ_ARCANA_RITUALS[s.activeArcanaKey];
    if (!arcana) { renderRoguelikeShop(); return; }
    const selectedIds = s.arcanaSelection?.cardIds || [];
    const canConfirmEarly = arcana.subType === 'ritual_pick_4_erase' && selectedIds.length >= 1;

    const cardsHtml = (deckOverride || s.masterDeckList).map(c => {
        const picked = selectedIds.includes(c.uniqueId);
        return `<div onclick="applyArcanaToCard('${s.activeArcanaKey}', '${c.uniqueId}')" class="cursor-pointer ${picked ? 'ring-2 ring-yellow-400 rounded -translate-y-1' : ''}">${_formatCardBadge(c)}</div>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col text-center">
        <h2 class="font-medieval text-2xl text-purple-300 mb-1">${arcana.name}</h2>
        <p class="text-xs text-gray-300 mb-1">${arcana.desc}</p>
        ${statusMsg ? `<p class="text-xs text-yellow-300 font-bold mb-2">${statusMsg}</p>` : ''}
        <div class="flex flex-wrap justify-center gap-2 flex-grow overflow-y-auto inventory-scrollbar p-2 bg-slate-900/50 rounded h-64">${cardsHtml}</div>
        <div class="mt-2 flex justify-center gap-3">
            ${canConfirmEarly ? `<button type="button" onclick="executeArcanaRitual('${s.activeArcanaKey}', player.roguelikeBlackjackState.arcanaSelection.cardIds)" class="btn btn-magic text-xs">Confirm Erase (${selectedIds.length})</button>` : ''}
            <button type="button" onclick="cancelArcanaSelection()" class="btn btn-secondary text-xs">Cancel Ritual</button>
        </div>
    </div>`;
    render(container);
}

function closeArcanaSelection() {
    document.getElementById('arcana-suit-modal')?.remove();
}

function renderArcanaSuitPicker(arcanaKey) {
    closeArcanaSuitPicker();
    const modal = document.createElement('div');
    modal.id = 'arcana-suit-modal';
    modal.className = 'fixed inset-0 bg-black/80 z-[110] flex items-center justify-center p-4';
    modal.innerHTML = `<div class="bg-slate-900 border-2 border-purple-500 rounded-lg p-5 max-w-xs w-full text-center">
        <h3 class="font-medieval text-2xl text-purple-300 mb-4">Choose a Suit</h3>
        <div class="grid grid-cols-2 gap-3 mb-4">
            ${CARD_SUITS.map(suit => `<button type="button" onclick="applyArcanaRitual_Suit('${arcanaKey}', '${suit}')" class="btn btn-primary text-2xl py-2">${suit}</button>`).join('')}
        </div>
        <button type="button" onclick="closeArcanaSuitPicker()" class="btn btn-secondary text-xs">Cancel</button>
    </div>`;
    document.body.appendChild(modal);
}

function closeArcanaSuitPicker() {
    document.getElementById('arcana-suit-modal')?.remove();
}

window.renderDeckViewerModal = function() {
    document.getElementById('deck-viewer-modal')?.remove();
    const s = player.roguelikeBlackjackState;
    const modal = document.createElement('div');
    modal.id = 'deck-viewer-modal';
    modal.className = 'fixed inset-0 bg-black/85 z-[110] flex items-center justify-center p-4';
    modal.innerHTML = `<div class="bg-slate-900 border-2 border-purple-500 rounded-lg p-5 max-w-2xl w-full max-h-[80vh] flex flex-col text-center">
        <h3 class="font-medieval text-2xl text-yellow-300 mb-2">Master Deck (${s.masterDeckList.length} Cards)</h3>
        <div class="flex flex-wrap justify-center gap-2 overflow-y-auto inventory-scrollbar p-2 flex-grow">${s.masterDeckList.map(c => _formatCardBadge(c)).join('')}</div>
        <button type="button" onclick="document.getElementById('deck-viewer-modal').remove()" class="btn btn-primary mt-4">Close</button>
    </div>`;
    document.body.appendChild(modal);
};

// =============================================================================
// SECTION 5: LEGACY SAVE MIGRATION SCREENS
// =============================================================================

function renderRaceSelectionForOldSave(loadedPlayer, docId) {
    $('#start-screen')?.classList.add('hidden');
    $('#changelog-screen')?.classList.add('hidden');
    const screen = $('#old-save-race-selection-screen');
    if (!screen) return;
    screen.classList.remove('hidden');

    $('#old-save-char-name').textContent = loadedPlayer.name;
    let chosenRace = null;

    const affSelect = $('#old-save-elemental-affinity-select');
    affSelect.innerHTML = Object.keys(ELEMENTS).filter(e => e !== 'none' && e !== 'healing').map(e => `<option value="${e}">${capitalize(e)}</option>`).join('');

    const list = $('#old-save-race-list');
    list.innerHTML = '';
    Object.keys(RACES).forEach(raceKey => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-primary w-full text-left';
        btn.textContent = raceKey;
        btn.onclick = () => {
            chosenRace = raceKey;
            $('#old-save-race-name').textContent = raceKey;
            $('#old-save-race-description').textContent = RACES[raceKey].description;
            $('#old-save-elemental-affinity-container').classList.toggle('hidden', raceKey !== 'Elementals');
            $('#confirm-old-save-race-btn').disabled = false;
        };
        list.appendChild(btn);
    });

    $('#confirm-old-save-race-btn').onclick = async () => {
        if (!chosenRace) return;
        loadedPlayer.race = chosenRace;
        loadedPlayer.elementalAffinity = chosenRace === 'Elementals' ? affSelect.value : null;
        player = loadedPlayer;
        await saveGame(false, true);
        screen.classList.add('hidden');
        loadGameFromKey(docId);
    };
}

function renderClassBackgroundSelectionForOldSave(loadedPlayer, docId) {
    $('#start-screen')?.classList.add('hidden');
    $('#changelog-screen')?.classList.add('hidden');
    const screen = $('#old-save-class-background-screen');
    if (!screen) return;
    screen.classList.remove('hidden');

    $('#old-save-cb-char-name').textContent = loadedPlayer.name;
    let chosenClass = null;
    let chosenBg = null;

    const updateBtn = () => { $('#confirm-old-save-class-background-btn').disabled = !(chosenClass && chosenBg); };

    const cList = $('#old-save-class-list');
    cList.innerHTML = '';
    Object.keys(CLASSES).forEach(k => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-primary w-full text-left';
        btn.textContent = CLASSES[k].name;
        btn.onclick = () => {
            chosenClass = k;
            $('#old-save-class-details-name').textContent = CLASSES[k].name;
            $('#old-save-class-details-description').textContent = CLASSES[k].description;
            updateBtn();
        };
        cList.appendChild(btn);
    });

    const bList = $('#old-save-background-list');
    bList.innerHTML = '';
    Object.keys(BACKGROUNDS).forEach(k => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-primary w-full text-left';
        btn.textContent = BACKGROUNDS[k].name;
        btn.onclick = () => {
            chosenBg = k;
            $('#old-save-background-details-name').textContent = BACKGROUNDS[k].name;
            $('#old-save-background-details-description').textContent = BACKGROUNDS[k].description;
            updateBtn();
        };
        bList.appendChild(btn);
    });

    $('#confirm-old-save-class-background-btn').onclick = async () => {
        if (!chosenClass || !chosenBg) return;
        loadedPlayer._classKey = chosenClass;
        loadedPlayer.class = CLASSES[chosenClass].name;
        loadedPlayer.backgroundKey = chosenBg;
        loadedPlayer.background = BACKGROUNDS[chosenBg].name;
        player = loadedPlayer;
        await saveGame(false, true);
        screen.classList.add('hidden');
        loadGameFromKey(docId);
    };
}