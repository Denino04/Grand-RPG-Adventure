// rendering_house_casino.js
// Part 4 of 4 of the split Rendering System:
// Player Housing (Home Hub, Improvements, Segmented Storage Chest, Garden &
// Seedmaker, Segmented Kitchen, Symmetrical SVG Alchemy Lab, Training Grounds),
// Arcane Casino Hub & Classic Table Games (Blackjack, 5-Card Draw Poker, Slots,
// Baccarat, Roulette), and "Le Tricheur" Roguelike Blackjack UI.

// =============================================================================
// SECTION 1: HOUSE HUB, HOME IMPROVEMENTS & SEGMENTED STORAGE CHEST
// =============================================================================

let alchemySlotsState = [];
let activeAlchemySlotIndex = null;
let trainingGridSize = 5;
let trainingSelectedEnemies = [];
let _secretCasinoProgress = [];

function _buildHouseSectionBlock(title, icon, accentClass, cardsHtml, count, colsClass = 'grid-cols-1 sm:grid-cols-2') {
    return `<div class="mb-3 last:mb-0">
        <div class="flex items-center justify-between border-b ${accentClass} pb-1 mb-2">
            <h4 class="text-xs font-bold uppercase tracking-wider ${accentClass.split(' ')[0]}">${icon} ${title}</h4>
            <span class="text-[10px] text-gray-400 font-mono">${count}</span>
        </div>
        <div class="grid ${colsClass} gap-2">${cardsHtml}</div>
    </div>`;
}

function renderHouse() {
    if (!player) return;
    gameState.currentView = 'house';
    updateRealTimePalette();

    if (!player.house?.owned) {
        const canAfford = player.gold >= 1000 && player.level >= 5;
        const container = document.createElement('div');
        container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
        container.innerHTML = `
            <div class="w-full max-w-md text-center">
                <h2 class="font-medieval text-3xl mb-2 title-glow">Empty Plot</h2>
                <p class="text-gray-400 italic mb-6">A quiet snow-covered clearing at the edge of town—perfect for building a personal homestead.</p>
                <div class="p-4 bg-slate-800 rounded-lg border border-slate-700 mb-6 text-left text-sm space-y-1">
                    <p class="font-bold text-yellow-300">Homestead Benefits:</p>
                    <p class="text-gray-300">• Free, ambush-free resting &amp; daily world refresh</p>
                    <p class="text-gray-300">• Personal Storage Chest &amp; Vanity Mirror</p>
                    <p class="text-gray-300">• Expandable Garden, Kitchen, Alchemy Lab &amp; Training Grounds</p>
                </div>
                <div class="flex flex-col gap-3">
                    <button type="button" onclick="buildHouse()" class="btn btn-item py-3" ${!canAfford ? 'disabled' : ''}>🏗️ Build House (1000 G${player.level < 5 ? ' • Lvl 5' : ''})</button>
                    <button type="button" onclick="renderResidentialDistrict()" class="btn btn-secondary">Back to Residential Area</button>
                </div>
            </div>`;
        render(container);
        return;
    }

    const h = player.house;
    const hasGarden = (h.gardenTier || 0) > 0;
    const hasKitchen = (h.kitchenTier || 0) > 0;
    const hasAlchemy = (h.alchemyTier || 0) > 0;
    const hasTraining = (h.trainingTier || 0) > 0;

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `
        <div class="w-full max-w-2xl text-center">
            <h2 class="font-medieval text-4xl mb-1 title-glow">${escapeHtmlText(player.name)}'s Homestead</h2>
            <p class="text-gray-400 italic text-sm mb-5">A warm sanctuary against the biting winds of Cocytus.</p>

            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
                <button type="button" onclick="restAtHouse()" class="btn btn-item py-3 text-sm">🛏️ Rest in Bed</button>
                <button type="button" onclick="renderHouseStorage()" class="btn btn-primary py-3 text-sm">📦 Storage Chest</button>
                <button type="button" onclick="openMirror()" class="btn btn-magic py-3 text-sm">🪞 Vanity Mirror</button>
                ${hasGarden
                    ? `<button type="button" onclick="renderGarden()" class="btn btn-item py-3 text-sm">🌱 Garden (T${h.gardenTier})</button>`
                    : `<button type="button" class="btn btn-secondary py-3 text-sm opacity-55" disabled>🔒 Garden</button>`}
                ${hasKitchen
                    ? `<button type="button" onclick="renderKitchen()" class="btn btn-primary py-3 text-sm">🍲 Kitchen</button>`
                    : `<button type="button" class="btn btn-secondary py-3 text-sm opacity-55" disabled>🔒 Kitchen</button>`}
                ${hasAlchemy
                    ? `<button type="button" onclick="renderAlchemyLab()" class="btn btn-magic py-3 text-sm">⚗️ Alchemy Lab (T${h.alchemyTier})</button>`
                    : `<button type="button" class="btn btn-secondary py-3 text-sm opacity-55" disabled>🔒 Alchemy Lab</button>`}
                ${hasTraining
                    ? `<button type="button" onclick="renderTrainingGrounds()" class="btn btn-action py-3 text-sm sm:col-span-2">⚔️ Training Grounds (T${h.trainingTier})</button>`
                    : `<button type="button" class="btn btn-secondary py-3 text-sm sm:col-span-2 opacity-55" disabled>🔒 Training Grounds</button>`}
                <button type="button" onclick="renderHomeImprovements('storage')" class="btn btn-primary py-3 text-sm border-yellow-500 text-yellow-200">🛠️ Upgrades</button>
            </div>

            <button type="button" onclick="renderResidentialDistrict()" class="btn btn-secondary text-sm px-6">Back to Residential Area</button>
        </div>`;
    render(container);
}

function renderHomeImprovements(activeCategory = 'storage') {
    gameState.currentView = 'home_improvements';
    const categories = Object.keys(HOME_IMPROVEMENTS);
    const catIcons = { storage: '📦', garden: '🌱', kitchen: '🍲', alchemy: '⚗️', training: '⚔️' };

    const tabsHtml = `<div class="flex flex-wrap justify-center gap-1 mb-3 flex-shrink-0">` +
        categories.map(cat => `<button type="button" onclick="renderHomeImprovements('${cat}')" class="btn ${activeCategory === cat ? 'bg-yellow-600 border-yellow-800' : 'btn-secondary'} text-[11px] py-1 px-2.5">${catIcons[cat] || ''} ${HOME_IMPROVEMENTS[cat].name}</button>`).join('') +
        `</div>`;

    const catData = HOME_IMPROVEMENTS[activeCategory] || HOME_IMPROVEMENTS.storage;
    const currentTier = player.house[`${activeCategory}Tier`] || 0;

    const upgradesHtml = catData.upgrades.map((upg, idx) => {
        const tierNum = idx + 1;
        const owned = currentTier >= tierNum;
        const isNext = currentTier === idx;
        const canBuy = isNext && player.gold >= upg.cost;

        let statusHtml = '';
        if (owned) {
            statusHtml = `<span class="text-[11px] font-bold px-2.5 py-1 rounded bg-emerald-950/80 border border-emerald-500 text-emerald-300 flex-shrink-0">BUILT</span>`;
        } else if (isNext) {
            statusHtml = `<button type="button" onclick="purchaseHouseUpgrade('${activeCategory}')" class="btn btn-item text-xs py-1 px-3 font-mono flex-shrink-0" ${!canBuy ? 'disabled' : ''}>Build ${upg.cost} G</button>`;
        } else {
            statusHtml = `<span class="text-[11px] font-bold px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-gray-500 flex-shrink-0">LOCKED</span>`;
        }

        return `<div class="p-3 rounded-lg bg-slate-800/90 border ${owned ? 'border-emerald-600/60 border-l-emerald-400' : (isNext ? 'border-yellow-500/70 border-l-yellow-400' : 'border-slate-700 border-l-slate-600 opacity-65')} border-l-4 flex items-center justify-between gap-3 text-left">
            <div class="min-w-0">
                <div class="font-bold text-sm text-white">Tier ${tierNum}: ${upg.name}</div>
                <p class="text-xs text-gray-400 mt-0.5">${upg.description}</p>
            </div>
            ${statusHtml}
        </div>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-left';
    container.innerHTML = `
        <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
            <div>
                <h2 class="font-medieval text-2xl text-yellow-200 title-glow leading-none">Home Improvements</h2>
                <p class="text-[11px] text-gray-400 mt-0.5">${catData.name} — Current Tier: ${currentTier}/${catData.upgrades.length}</p>
            </div>
            <span class="text-xs font-mono font-bold px-2.5 py-1 rounded bg-amber-950/70 border border-amber-600/60 text-amber-300">${player.gold} G</span>
        </div>
        ${tabsHtml}
        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1 space-y-2">${upgradesHtml}</div>
        <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center flex-shrink-0">
            <button type="button" onclick="renderHouse()" class="btn btn-secondary text-sm px-5 py-1.5">Back to House</button>
        </div>`;
    render(container);
    setPanelViewLayout();
}

function renderHouseStorage() {
    gameState.currentView = 'house_storage';
    player.house.storage = player.house.storage || { items: {}, weapons: [], armor: [], shields: [], catalysts: [], lures: {} };

    const tier = player.house.storageTier || 0;
    const limits = tier > 0
        ? (HOME_IMPROVEMENTS.storage.upgrades[tier - 1]?.limits || { unique: 10, stack: 10 })
        : { unique: 10, stack: 10 };

    const storage = player.house.storage;
    const uniqueCount = new Set([
        ...Object.keys(storage.items || {}),
        ...Object.keys(storage.lures || {}),
        ...(storage.weapons || []),
        ...(storage.armor || []),
        ...(storage.shields || []),
        ...(storage.catalysts || [])
    ]).size;

    const tabs = [
        { key: 'consumables', label: '🧪 Items' },
        { key: 'weapons', label: '⚔️ Wpn' },
        { key: 'catalysts', label: '🔮 Cat' },
        { key: 'armor', label: '🧥 Arm' },
        { key: 'shields', label: '🛡️ Shd' },
        { key: 'lures', label: '🎣 Lure' }
    ];

    const buildPaneHtml = (sourceObj, activeTab, isChest) => {
        const cat = activeTab === 'consumables' ? 'items' : activeTab;
        const actionFn = isChest ? 'moveFromStorage' : 'moveToStorage';
        const btnLabel = isChest ? 'Take' : 'Store';
        const btnCls = isChest ? 'btn-primary' : 'btn-item';

        const equippedKey = !isChest ? (
            cat === 'weapons' ? findKeyByInstance(WEAPONS, player.equippedWeapon) :
            cat === 'catalysts' ? findKeyByInstance(CATALYSTS, player.equippedCatalyst) :
            cat === 'armor' ? findKeyByInstance(ARMOR, player.equippedArmor) :
            cat === 'shields' ? findKeyByInstance(SHIELDS, player.equippedShield) :
            (cat === 'lures' ? player.equippedLure : null)
        ) : null;

        let entries = [];
        if (cat === 'items' || cat === 'lures') {
            entries = Object.keys(sourceObj[cat] || {})
                .filter(k => {
                    const qty = sourceObj[cat][k] || 0;
                    const d = getItemDetails(k);
                    return qty > 0 && d && d.type !== 'key' && d.rarity !== 'Broken';
                })
                .map(k => ({ key: k, count: sourceObj[cat][k] }));
        } else {
            const counts = {};
            (sourceObj[cat] || []).forEach(k => {
                const d = getItemDetails(k);
                if (d && d.rarity !== 'Broken') counts[k] = (counts[k] || 0) + 1;
            });
            entries = Object.keys(counts).map(k => ({
                key: k,
                count: counts[k] - (!isChest && k === equippedKey ? 1 : 0)
            })).filter(e => e.count > 0);
        }

        entries.sort((a, b) => getItemDetails(a.key).name.localeCompare(getItemDetails(b.key).name));
        if (entries.length === 0) {
            return `<p class="text-xs text-gray-500 italic text-center mt-6">Empty category.</p>`;
        }

        const buildRow = ({ key, count }) => {
            const d = getItemDetails(key);
            const meta = getItemCardMeta(key);
            return `<div class="p-2 rounded-lg bg-slate-800/90 hover:bg-slate-700/80 border border-slate-700/80 border-l-4 ${meta.border} flex items-center justify-between gap-2 mb-1.5"
                         onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
                <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                        <span class="text-xs leading-none">${meta.icon}</span>
                        <span class="font-bold text-xs text-white truncate">${d.name}</span>
                        <span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-900 border border-slate-700 text-cyan-300 flex-shrink-0">x${count}</span>
                    </div>
                    <p class="text-[10px] text-gray-400 truncate">${meta.subtitle}</p>
                </div>
                <button type="button" onclick="${actionFn}('${cat}', '${key}')" class="btn ${btnCls} text-[10px] py-0.5 px-2 flex-shrink-0">${btnLabel}</button>
            </div>`;
        };

        if (cat === 'items') {
            const groups = [
                { title: 'Consumables', icon: '🧪', accent: 'text-emerald-300 border-emerald-500/40', types: ['healing', 'mana_restore', 'buff', 'buff_apply', 'cleanse', 'cleanse_specific', 'debuff_apply', 'debuff_special', 'trap', 'experimental'] },
                { title: 'Ingredients & Essences', icon: '⚗️', accent: 'text-cyan-300 border-cyan-500/40', types: ['food_ingredient', 'alchemy', 'enchant', 'special'] },
                { title: 'Seeds & Saplings', icon: '🌱', accent: 'text-green-300 border-green-500/40', types: ['seed', 'sapling'] },
                { title: 'Trophies & Scrolls', icon: '🦴', accent: 'text-amber-300 border-amber-500/40', types: ['junk', 'recipe'] }
            ];
            return groups.map(g => {
                const sub = entries.filter(e => g.types.includes(getItemDetails(e.key)?.type));
                if (sub.length === 0) return '';
                return `<div class="mb-2.5 last:mb-0">
                    <div class="flex justify-between text-[10px] font-bold uppercase ${g.accent} border-b pb-0.5 mb-1.5">
                        <span>${g.icon} ${g.title}</span><span class="font-mono text-gray-400">${sub.length}</span>
                    </div>
                    ${sub.map(buildRow).join('')}
                </div>`;
            }).join('');
        }

        return entries.map(buildRow).join('');
    };

    const makeTabs = (active, setter) => `<div class="grid grid-cols-3 gap-1 mb-2 flex-shrink-0">` +
        tabs.map(t => `<button type="button" onclick="${setter}('${t.key}')" class="btn ${active === t.key ? 'bg-yellow-600 border-yellow-800' : 'btn-secondary'} text-[10px] py-0.5 px-1">${t.label}</button>`).join('') +
        `</div>`;

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-left';
    container.innerHTML = `
        <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
            <div>
                <h2 class="font-medieval text-2xl text-amber-200 title-glow leading-none">Storage Chest</h2>
                <p class="text-[11px] text-gray-400 mt-0.5">Unique Slots: <strong class="text-cyan-300 font-mono">${uniqueCount} / ${limits.unique}</strong> • Max Stack: <strong class="text-cyan-300 font-mono">${limits.stack}</strong></p>
            </div>
            <div class="flex gap-1.5">
                <button type="button" onclick="placeAllInStorage()" class="btn btn-item text-[11px] py-1 px-2.5">Store All</button>
                <button type="button" onclick="takeAllFromStorage()" class="btn btn-primary text-[11px] py-1 px-2.5">Take All</button>
            </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 min-h-0 overflow-hidden">
            <div class="bg-slate-900/50 p-2 rounded-lg border border-slate-700/80 flex flex-col min-h-0 overflow-hidden">
                <h3 class="text-xs font-bold text-yellow-300 uppercase tracking-wider mb-1.5 flex-shrink-0">🎒 Your Bag</h3>
                ${makeTabs(storagePlayerInvTab, 'setStoragePlayerInvTab')}
                <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1">${buildPaneHtml(player.inventory, storagePlayerInvTab, false)}</div>
            </div>
            <div class="bg-slate-900/50 p-2 rounded-lg border border-slate-700/80 flex flex-col min-h-0 overflow-hidden">
                <h3 class="text-xs font-bold text-cyan-300 uppercase tracking-wider mb-1.5 flex-shrink-0">📦 Storage Chest</h3>
                ${makeTabs(storageChestTab, 'setStorageChestTab')}
                <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1">${buildPaneHtml(storage, storageChestTab, true)}</div>
            </div>
        </div>
        <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center flex-shrink-0">
            <button type="button" onclick="renderHouse()" class="btn btn-secondary text-sm px-5 py-1.5">Back to House</button>
        </div>`;
    render(container);
    setPanelViewLayout();
}

// =============================================================================
// SECTION 2: GARDEN, KITCHEN, SYMMETRICAL ALCHEMY LAB & TRAINING GROUNDS
// =============================================================================

function _formatGardenRemaining(plot) {
    if (!plot || !plot.seed || plot.growthStage >= 3) return '';
    const info = SEEDS[plot.seed];
    if (!info) return '';
    let total = info.growthTime;
    if (player.isSkillActive('verdant_touch')) total = Math.floor(total * 0.90);
    if (plot.isAccelerated) total = Math.floor(total * 0.75);
    const remMs = Math.max(0, total - (Date.now() - plot.plantedAt));
    const mins = Math.ceil(remMs / 60000);
    if (mins >= 60) return `${Math.floor(mins / 60)}h ${mins % 60}m`;
    return `${mins}m`;
}

function renderGarden() {
    gameState.currentView = 'garden';
    const gTier = player.house.gardenTier || 1;
    const upg = HOME_IMPROVEMENTS.garden.upgrades[gTier - 1] || HOME_IMPROVEMENTS.garden.upgrades[0];
    const plotCount = upg.size.width * upg.size.height;

    if (!Array.isArray(player.house.garden) || player.house.garden.length < plotCount) {
        const prev = player.house.garden || [];
        player.house.garden = Array.from({ length: plotCount }, (_, i) => prev[i] || { seed: null, plantedAt: 0, growthStage: 0 });
    }

    const renderPlotTile = (plot, idx, isTree) => {
        if (!plot || !plot.seed) {
            return `<button type="button" onclick="openSeedSelection(${idx}, ${isTree})" class="garden-plot garden-plot-dirt ${isTree ? 'tree-plot' : ''}" title="Click to plant ${isTree ? 'a sapling' : 'a seed'}">🟫</button>`;
        }
        const info = SEEDS[plot.seed];
        if (plot.growthStage >= 3) {
            return `<button type="button" onclick="harvestPlant(${idx}, ${isTree})" class="garden-plot garden-plot-ready ${isTree ? 'tree-plot' : ''}" title="Ready to harvest!">${info?.harvestEmoji || '🌾'}</button>`;
        }
        const icon = plot.growthStage === 0 ? '🌰' : (plot.growthStage === 1 ? '🌱' : '🌿');
        return `<div class="garden-plot garden-plot-growing ${isTree ? 'tree-plot' : ''}" title="Growing ${getItemDetails(plot.seed)?.name || ''}">
            <span>${icon}</span>
            <span class="garden-timer">${_formatGardenRemaining(plot)}</span>
        </div>`;
    };

    const gardenGrid = `<div class="grid gap-1.5 mx-auto" style="grid-template-columns: repeat(${upg.size.width}, minmax(44px, 56px));">
        ${player.house.garden.slice(0, plotCount).map((p, i) => renderPlotTile(p, i, false)).join('')}
    </div>`;

    let treeHtml = '';
    if (upg.treeSize) {
        const tCount = upg.treeSize.width * upg.treeSize.height;
        if (!Array.isArray(player.house.treePlots) || player.house.treePlots.length < tCount) {
            const prev = player.house.treePlots || [];
            player.house.treePlots = Array.from({ length: tCount }, (_, i) => prev[i] || { seed: null, plantedAt: 0, growthStage: 0 });
        }
        treeHtml = `<div class="mt-3 pt-3 border-t border-slate-700/80">
            <h4 class="text-xs font-bold text-emerald-300 uppercase tracking-wider mb-2 text-center">🌳 Arboretum Tree Plots</h4>
            <div class="grid gap-1.5 mx-auto justify-center" style="grid-template-columns: repeat(${upg.treeSize.width}, minmax(48px, 60px));">
                ${player.house.treePlots.slice(0, tCount).map((p, i) => renderPlotTile(p, i, true)).join('')}
            </div>
        </div>`;
    }

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-left';
    container.innerHTML = `
        <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
            <div>
                <h2 class="font-medieval text-2xl text-emerald-300 title-glow leading-none">Homestead Garden</h2>
                <p class="text-[11px] text-gray-400 mt-0.5">Click empty soil to plant • Click glowing crops to harvest</p>
            </div>
            <button type="button" onclick="renderSeedmaker()" class="btn btn-primary text-xs py-1 px-3">⚙️ Seedmaker</button>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1 flex flex-col items-center">
            ${gardenGrid}
            ${treeHtml}
            <div id="seed-selection-panel" class="hidden w-full max-w-lg mt-3 p-3 bg-slate-800 rounded-lg border border-emerald-500"></div>
        </div>
        <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center flex-shrink-0">
            <button type="button" onclick="renderHouse()" class="btn btn-secondary text-sm px-5 py-1.5">Back to House</button>
        </div>`;
    render(container);
    setPanelViewLayout();
}

window.openSeedSelection = function(plotIndex, isTreePlot) {
    const panel = document.getElementById('seed-selection-panel');
    if (!panel) return;
    const reqType = isTreePlot ? 'sapling' : 'seed';
    const owned = Object.keys(player.inventory.items || {}).filter(k =>
        (player.inventory.items[k] || 0) > 0 && ITEMS[k]?.type === reqType
    ).sort();

    if (owned.length === 0) {
        panel.innerHTML = `<div class="flex justify-between items-center">
            <p class="text-xs text-gray-400">You don't have any ${isTreePlot ? 'tree saplings' : 'seeds'} in your bag.</p>
            <button type="button" onclick="hideSeedSelection()" class="btn btn-secondary text-xs py-0.5 px-2">Close</button>
        </div>`;
    } else {
        const cards = owned.map(k => {
            const d = ITEMS[k];
            const info = SEEDS[k];
            return `<button type="button" onclick="plantSeed(${plotIndex}, '${k}', ${isTreePlot})"
                class="p-2 rounded bg-slate-900 hover:bg-slate-700 border border-slate-600 text-left flex justify-between items-center text-xs">
                <span>${info?.harvestEmoji || '🌱'} ${d.name}</span>
                <span class="font-mono text-emerald-300">x${player.inventory.items[k]}</span>
            </button>`;
        }).join('');
        panel.innerHTML = `
            <div class="flex justify-between items-center mb-2">
                <h4 class="text-xs font-bold text-emerald-300 uppercase">Select ${isTreePlot ? 'Sapling' : 'Seed'} for Plot #${plotIndex + 1}</h4>
                <button type="button" onclick="hideSeedSelection()" class="btn btn-secondary text-[10px] py-0.5 px-2">Cancel</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">${cards}</div>`;
    }
    panel.classList.remove('hidden');
};

window.hideSeedSelection = function() {
    document.getElementById('seed-selection-panel')?.classList.add('hidden');
};

window.renderSeedmaker = function() {
    const processable = Object.keys(player.inventory.items || {}).filter(k =>
        (player.inventory.items[k] || 0) > 0 && Object.values(SEEDS).some(s => s.growsInto === k)
    ).sort();

    const cards = processable.map(k => {
        const d = getItemDetails(k);
        const seedKey = Object.keys(SEEDS).find(sk => SEEDS[sk].growsInto === k);
        const meta = getItemCardMeta(k);
        return `<div class="p-2.5 rounded-lg bg-slate-800/90 border border-slate-700/80 border-l-4 ${meta.border} flex items-center justify-between gap-2">
            <div class="min-w-0">
                <div class="font-bold text-xs text-white truncate">${meta.icon} ${d.name} <span class="font-mono text-emerald-300">x${player.inventory.items[k]}</span></div>
                <p class="text-[10px] text-gray-400 truncate">Yields 2x ${getItemDetails(seedKey)?.name || 'Seeds'} (10% chance for 3x)</p>
            </div>
            <button type="button" onclick="processPlantInSeedmaker('${k}'); renderSeedmaker();" class="btn btn-item text-[11px] py-1 px-2.5 flex-shrink-0">Convert</button>
        </div>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-left';
    container.innerHTML = `
        <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
            <div>
                <h2 class="font-medieval text-2xl text-emerald-300 title-glow leading-none">Seedmaker</h2>
                <p class="text-[11px] text-gray-400 mt-0.5">Mill harvested crops back into fresh seeds &amp; saplings</p>
            </div>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1">
            ${cards ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${cards}</div>` : '<p class="text-gray-400 text-center mt-8">No harvested crops in your inventory to process.</p>'}
        </div>
        <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center flex-shrink-0">
            <button type="button" onclick="renderGarden()" class="btn btn-secondary text-sm px-5 py-1.5">Back to Garden</button>
        </div>`;
    render(container);
    setPanelViewLayout();
};

// --- Home Kitchen ---
function renderKitchen() {
    gameState.currentView = 'kitchen';
    const known = (player.knownCookingRecipes || []).filter(k => COOKING_RECIPES[k]);

    const genericCounts = { meat: 0, veggie: 0, seasoning: 0 };
    Object.keys(player.inventory.items || {}).forEach(k => {
        const d = getItemDetails(k);
        const qty = player.inventory.items[k] || 0;
        if (d?.cookingType && qty > 0 && genericCounts[d.cookingType] !== undefined) {
            genericCounts[d.cookingType] += qty;
        }
    });

    const tierMeta = {
        1: { title: "Tier 1 — Apprentice's Plates", accent: 'text-emerald-300 border-emerald-500/40', border: 'border-l-emerald-400' },
        2: { title: "Tier 2 — Journeyman's Bistro", accent: 'text-sky-300 border-sky-500/40', border: 'border-l-sky-400' },
        3: { title: "Tier 3 — Master Chef's Creations", accent: 'text-amber-300 border-amber-500/40', border: 'border-l-amber-400' }
    };

    const bodyHtml = [1, 2, 3].map(tier => {
        const tierKeys = known.filter(k => COOKING_RECIPES[k].tier === tier);
        if (tierKeys.length === 0) return '';

        const cards = tierKeys.map(key => {
            const recipe = COOKING_RECIPES[key];
            let canCook = true;
            const ingChips = Object.entries(recipe.ingredients).map(([ingKey, req]) => {
                const isGen = ['meat', 'veggie', 'seasoning'].includes(ingKey);
                const have = isGen ? genericCounts[ingKey] : (player.inventory.items[ingKey] || 0);
                if (have < req) canCook = false;
                const label = isGen ? `Any ${capitalize(ingKey)}` : (getItemDetails(ingKey)?.name || ingKey);
                const cls = have >= req
                    ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
                    : 'bg-red-950/70 border-red-800/60 text-red-300';
                return `<span class="text-[10px] px-1.5 py-0.5 rounded border ${cls}">${label} ${have}/${req}</span>`;
            }).join('');

            const buffParts = [];
            if (recipe.effect?.heal) buffParts.push(`+${recipe.effect.heal} HP`);
            (recipe.effect?.buffs || []).forEach(b => {
                const val = b.stat === 'movement_speed' ? `+${b.value} Move` : (b.stat.includes('regen') ? `+${Math.round(b.value * 100)}%` : `+${Math.round((b.value - 1) * 100)}%`);
                buffParts.push(`${val} ${capitalize(b.stat.replace(/_/g, ' '))}`);
            });

            return `<div class="p-2.5 rounded-lg bg-slate-800/90 border border-slate-700/80 border-l-4 ${tierMeta[tier].border} flex flex-col justify-between gap-2 text-left"
                         onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <div class="font-bold text-xs text-white truncate">🍲 ${recipe.name}</div>
                        <p class="text-[11px] text-amber-300/90 mt-0.5 truncate">${buffParts.join(' • ')}</p>
                    </div>
                    <button type="button" onclick="cookRecipe('${key}')" class="btn btn-item text-[11px] py-1 px-2.5 flex-shrink-0" ${!canCook ? 'disabled' : ''}>Cook</button>
                </div>
                <div class="flex flex-wrap gap-1">${ingChips}</div>
            </div>`;
        }).join('');

        return _buildHouseSectionBlock(tierMeta[tier].title, '🍲', tierMeta[tier].accent, cards, tierKeys.length);
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-left';
    container.innerHTML = `
        <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
            <div>
                <h2 class="font-medieval text-2xl text-amber-200 title-glow leading-none">Home Kitchen</h2>
                <p class="text-[11px] text-gray-400 mt-0.5">Meals buff both you and your Ally for 3 encounters (replaces prior meal)</p>
            </div>
            <div class="flex gap-1.5 text-[10px] font-mono">
                <span class="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-red-300">🥩 ${genericCounts.meat}</span>
                <span class="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-green-300">🥕 ${genericCounts.veggie}</span>
                <span class="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-amber-300">🌶️ ${genericCounts.seasoning}</span>
            </div>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1">
            ${bodyHtml || '<p class="text-gray-400 text-center mt-8">No cooking recipes learned yet. Buy scrolls at the General Store or hunt monsters!</p>'}
        </div>
        <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center flex-shrink-0">
            <button type="button" onclick="renderHouse()" class="btn btn-secondary text-sm px-5 py-1.5">Back to House</button>
        </div>`;
    render(container);
    setPanelViewLayout();
}

// --- Symmetrical SVG Alchemy Lab ---
function renderAlchemyLab() {
    gameState.currentView = 'alchemy_lab';
    const tier = player.house.alchemyTier || 1;
    const slotCount = tier === 1 ? 3 : 4;

    if (!Array.isArray(alchemySlotsState) || alchemySlotsState.length !== slotCount) {
        alchemySlotsState = new Array(slotCount).fill(null);
        activeAlchemySlotIndex = null;
    }

    const filledKeys = alchemySlotsState.filter(Boolean);
    const allFilled = filledKeys.length === slotCount;
    const previewOutcome = allFilled ? determineBrewingOutcome(filledKeys) : null;
    const outputDetails = previewOutcome ? getItemDetails(previewOutcome.potion) : null;

    // Exact center X coordinates for 3-slot (16.67%, 50%, 83.33%) or 4-slot (12.5%, 37.5%, 62.5%, 87.5%)
    const slotCenters = slotCount === 3
        ? [100 / 6, 50, 500 / 6]
        : [12.5, 37.5, 62.5, 87.5];

    const strokeReadyColor = previewOutcome
        ? (previewOutcome.success ? '#22c55e' : '#a855f7')
        : '#38bdf8';

    const svgPaths = slotCenters.map((cx, i) => {
        const isFilled = Boolean(alchemySlotsState[i]);
        const stroke = allFilled ? strokeReadyColor : (isFilled ? '#38bdf8' : '#475569');
        const width = isFilled ? 3 : 2;
        return `<path d="M ${cx} 0 L ${cx} 26 L 50 26 L 50 54" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
                <circle cx="${cx}" cy="3" r="2.2" fill="${stroke}" />`;
    }).join('');

    const slotsHtml = alchemySlotsState.map((itemKey, idx) => {
        const details = itemKey ? getItemDetails(itemKey) : null;
        const meta = itemKey ? getItemCardMeta(itemKey) : null;
        const isActive = activeAlchemySlotIndex === idx;
        return `<div class="alchemy-slot-cell">
            <button type="button" onclick="openAlchemyIngredientPicker(${idx})"
                class="alchemy-slot ${itemKey ? 'filled' : ''} ${isActive ? 'active-pick' : ''}">
                ${details
                    ? `<span class="text-lg leading-none mb-1">${meta.icon}</span>
                       <span class="text-[11px] leading-tight line-clamp-2">${details.name}</span>
                       <span onclick="event.stopPropagation(); clearAlchemySlot(${idx})" class="absolute top-1 right-1.5 text-red-400 hover:text-red-200 text-xs font-bold" title="Remove">×</span>`
                    : `<span class="text-lg opacity-50 mb-0.5">+</span><span class="text-[10px]">Slot ${idx + 1}</span>`}
            </button>
        </div>`;
    }).join('');

    let outputCardClass = 'alchemy-output-card';
    let outputContent = `<span class="text-xs text-gray-500">Place ${slotCount} reagents to synthesize</span>`;
    if (previewOutcome && outputDetails) {
        const outMeta = getItemCardMeta(previewOutcome.potion);
        outputCardClass += previewOutcome.success ? ' ready-known' : ' ready-mystery';
        outputContent = `
            <span class="text-xl leading-none mb-1">${outMeta.icon}</span>
            <span class="text-xs font-bold ${previewOutcome.success ? 'text-emerald-300' : 'text-purple-300'}">${outputDetails.name}</span>
            <span class="text-[10px] text-gray-400 mt-0.5">${previewOutcome.success ? 'Stable Formula Ready' : 'Experimental Concoction'}</span>`;
    }

    // Build Reagent Picker if a slot is currently active
    let pickerHtml = '';
    if (activeAlchemySlotIndex !== null) {
        // Count how many of each item are already placed in OTHER slots
        const usedCounts = {};
        alchemySlotsState.forEach((k, i) => {
            if (k && i !== activeAlchemySlotIndex) usedCounts[k] = (usedCounts[k] || 0) + 1;
        });

        const availableReagents = Object.keys(player.inventory.items || {}).filter(k => {
            const d = getItemDetails(k);
            const remaining = (player.inventory.items[k] || 0) - (usedCounts[k] || 0);
            return remaining > 0 && d && (d.alchemyType || d.cookingType === 'veggie');
        }).sort((a, b) => getItemDetails(a).name.localeCompare(getItemDetails(b).name));

        const reagentGroups = [
            { title: 'Base Potions', icon: '🧪', accent: 'text-emerald-300 border-emerald-500/40', filter: d => d.alchemyType === 'base_potion' },
            { title: 'Catalysts', icon: '🫧', accent: 'text-cyan-300 border-cyan-500/40', filter: d => d.alchemyType === 'catalyst' },
            { title: 'Primary Reagents', icon: '🌿', accent: 'text-amber-300 border-amber-500/40', filter: d => d.alchemyType === 'primary_reagent' },
            { title: 'Secondary Reagents & Essences', icon: '💎', accent: 'text-purple-300 border-purple-500/40', filter: d => d.alchemyType === 'secondary_reagent' || (!d.alchemyType && d.cookingType === 'veggie') }
        ];

        const pickerBody = reagentGroups.map(grp => {
            const keys = availableReagents.filter(k => grp.filter(getItemDetails(k)));
            if (keys.length === 0) return '';
            const cards = keys.map(k => {
                const d = getItemDetails(k);
                const meta = getItemCardMeta(k);
                const rem = (player.inventory.items[k] || 0) - (usedCounts[k] || 0);
                return `<button type="button" onclick="selectAlchemyIngredient(${activeAlchemySlotIndex}, '${k}')"
                    onmouseover="showTooltip('${k}', event)" onmouseout="hideTooltip()"
                    class="p-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 border-l-4 ${meta.border} flex items-center justify-between gap-2 text-left text-xs">
                    <span class="truncate">${meta.icon} ${d.name}</span>
                    <span class="font-mono text-cyan-300 flex-shrink-0">x${rem}</span>
                </button>`;
            }).join('');
            return _buildHouseSectionBlock(grp.title, grp.icon, grp.accent, cards, keys.length);
        }).join('');

        pickerHtml = `<div class="ingredient-picker w-full mt-3">
            <div class="flex justify-between items-center mb-2">
                <h4 class="text-xs font-bold text-yellow-300 uppercase">Choose Reagent for Slot #${activeAlchemySlotIndex + 1}</h4>
                <button type="button" onclick="activeAlchemySlotIndex = null; renderAlchemyLab();" class="btn btn-secondary text-[10px] py-0.5 px-2">Close</button>
            </div>
            ${pickerBody || '<p class="text-xs text-gray-500 italic text-center py-2">No eligible reagents remaining in your bag.</p>'}
        </div>`;
    }

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-left';
    container.innerHTML = `
        <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
            <div>
                <h2 class="font-medieval text-2xl text-purple-200 title-glow leading-none">Alchemy Laboratory (Tier ${tier})</h2>
                <p class="text-[11px] text-gray-400 mt-0.5">Select ${slotCount} reagents to synthesize potions • Check the Library for known formulas</p>
            </div>
            <button type="button" onclick="clearAllAlchemySlots()" class="btn btn-secondary text-xs py-1 px-2.5" ${filledKeys.length === 0 ? 'disabled' : ''}>Clear Slots</button>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1">
            <div class="alchemy-station-wrap py-2">
                <div class="alchemy-slots-row ${slotCount === 3 ? 'tier-1' : 'tier-2'}">${slotsHtml}</div>
                <svg class="alchemy-conduit-svg" viewBox="0 0 100 54" preserveAspectRatio="none" aria-hidden="true">
                    ${svgPaths}
                    <circle cx="50" cy="51" r="3" fill="${allFilled ? strokeReadyColor : '#475569'}" />
                </svg>
                <div class="${outputCardClass}" ${previewOutcome ? `onmouseover="showTooltip('${previewOutcome.potion}', event)" onmouseout="hideTooltip()"` : ''}>
                    ${outputContent}
                </div>
                <div class="mt-3">
                    <button type="button" onclick="executeHomeBrew()" class="btn btn-magic px-6 py-1.5 text-sm" ${!allFilled ? 'disabled' : ''}>⚗️ Synthesize Brew</button>
                </div>
            </div>
            ${pickerHtml}
        </div>
        <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center flex-shrink-0">
            <button type="button" onclick="alchemySlotsState = []; activeAlchemySlotIndex = null; renderHouse();" class="btn btn-secondary text-sm px-5 py-1.5">Back to House</button>
        </div>`;
    render(container);
    setPanelViewLayout();
}

window.openAlchemyIngredientPicker = function(idx) {
    activeAlchemySlotIndex = activeAlchemySlotIndex === idx ? null : idx;
    renderAlchemyLab();
};

window.selectAlchemyIngredient = function(slotIdx, itemKey) {
    alchemySlotsState[slotIdx] = itemKey;
    const nextEmpty = alchemySlotsState.findIndex(v => !v);
    activeAlchemySlotIndex = nextEmpty !== -1 ? nextEmpty : null;
    renderAlchemyLab();
};

window.clearAlchemySlot = function(slotIdx) {
    alchemySlotsState[slotIdx] = null;
    renderAlchemyLab();
};

window.clearAllAlchemySlots = function() {
    alchemySlotsState = alchemySlotsState.map(() => null);
    activeAlchemySlotIndex = null;
    renderAlchemyLab();
};

window.executeHomeBrew = function() {
    const filled = alchemySlotsState.filter(Boolean);
    if (filled.length < alchemySlotsState.length) return;
    const outcome = determineBrewingOutcome(filled);
    if (brewHomePotion(outcome)) {
        alchemySlotsState = alchemySlotsState.map(() => null);
        activeAlchemySlotIndex = null;
        renderAlchemyLab();
    }
};

// --- Training Grounds ---
function renderTrainingGrounds() {
    gameState.currentView = 'training_grounds';
    const tier = player.house.trainingTier || 1;

    if (tier === 1) {
        const container = document.createElement('div');
        container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
        container.innerHTML = `<div class="w-full max-w-md text-center">
            <h2 class="font-medieval text-3xl mb-2 title-glow">Sparring Circle</h2>
            <p class="text-gray-400 italic mb-6">Test your weapons, spells, and combos safely—HP and MP are fully restored afterward.</p>
            <div class="flex flex-col gap-3">
                <button type="button" onclick="startTrainingBattle(true)" class="btn btn-action py-3">⚔️ Spar vs. Training Dummy</button>
                <button type="button" onclick="renderHouse()" class="btn btn-secondary">Back to House</button>
            </div>
        </div>`;
        render(container);
        return;
    }

    const unlockedMonsters = Object.keys(MONSTER_SPECIES)
        .filter(k => (player.slainMonsters?.[k] || 0) > 0 && !['obsidian_pillar', 'aurum_aegis_copy'].includes(k))
        .sort((a, b) => MONSTER_SPECIES[a].name.localeCompare(MONSTER_SPECIES[b].name));

    const rosterHtml = trainingSelectedEnemies.length === 0
        ? `<p class="text-xs text-gray-500 italic text-center py-3">No enemies queued. Add up to 6 monsters below.</p>`
        : trainingSelectedEnemies.map((en, idx) => {
            const sp = MONSTER_SPECIES[en.key];
            return `<div class="p-2 rounded bg-slate-800 border border-slate-700 flex justify-between items-center text-xs">
                <span>${sp?.emoji || '👾'} <strong>${sp?.name || en.key}</strong> <span class="text-yellow-300">(${capitalize(en.rarity)})</span> ${en.element !== 'none' ? `<span class="text-cyan-300">[${capitalize(en.element)}]</span>` : ''}</span>
                <button type="button" onclick="removeTrainingEnemy(${idx})" class="btn btn-action text-[10px] py-0.5 px-2">Remove</button>
            </div>`;
        }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-left';
    container.innerHTML = `
        <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-700/80 flex-shrink-0">
            <div>
                <h2 class="font-medieval text-2xl text-red-300 title-glow leading-none">Arena of Champions</h2>
                <p class="text-[11px] text-gray-400 mt-0.5">Configure custom grid size &amp; opponents from your Bestiary (Zero risk)</p>
            </div>
            <div class="flex items-center gap-2 text-xs">
                <label for="training-grid-size" class="text-gray-400">Grid:</label>
                <select id="training-grid-size" onchange="trainingGridSize = parseInt(this.value, 10)" class="bg-slate-800 border border-slate-600 rounded px-2 py-1 text-white">
                    ${[5, 6, 7, 8, 9, 10].map(n => `<option value="${n}" ${trainingGridSize === n ? 'selected' : ''}>${n}x${n}</option>`).join('')}
                </select>
            </div>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1 space-y-3">
            <div class="p-3 bg-slate-800/80 rounded-lg border border-slate-700">
                <h4 class="text-xs font-bold text-yellow-300 uppercase mb-2">Add Challenger (${unlockedMonsters.length} Discovered)</h4>
                ${unlockedMonsters.length === 0
                    ? `<p class="text-xs text-gray-400">Defeat monsters in the Wilderness first to unlock them here.</p>`
                    : `<div class="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <select id="training-monster-select" class="bg-slate-900 border border-slate-600 rounded px-2 py-1.5 text-xs text-white sm:col-span-2">
                            ${unlockedMonsters.map(k => `<option value="${k}">${MONSTER_SPECIES[k].emoji || ''} ${MONSTER_SPECIES[k].name}</option>`).join('')}
                        </select>
                        <select id="training-rarity-select" class="bg-slate-900 border border-slate-600 rounded px-2 py-1.5 text-xs text-white">
                            ${Object.keys(MONSTER_RARITY).map(r => `<option value="${r}">${capitalize(r)}</option>`).join('')}
                        </select>
                        <select id="training-element-select" class="bg-slate-900 border border-slate-600 rounded px-2 py-1.5 text-xs text-white">
                            ${Object.keys(ELEMENTS).filter(e => e !== 'healing').map(e => `<option value="${e}">${e === 'none' ? 'Neutral' : capitalize(e)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="mt-2 flex justify-end">
                        <button type="button" onclick="addTrainingEnemy()" class="btn btn-primary text-xs py-1 px-4" ${trainingSelectedEnemies.length >= 6 ? 'disabled' : ''}>+ Add to Arena</button>
                    </div>`}
            </div>
            <div class="p-3 bg-slate-900/60 rounded-lg border border-slate-700 space-y-1.5">
                <h4 class="text-xs font-bold text-red-300 uppercase mb-1">Queued Challengers (${trainingSelectedEnemies.length}/6)</h4>
                ${rosterHtml}
            </div>
        </div>
        <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center gap-3 flex-shrink-0">
            <button type="button" onclick="startTrainingBattle(false)" class="btn btn-action text-sm px-5 py-1.5" ${trainingSelectedEnemies.length === 0 ? 'disabled' : ''}>⚔️ Start Simulation</button>
            <button type="button" onclick="renderHouse()" class="btn btn-secondary text-sm px-5 py-1.5">Back to House</button>
        </div>`;
    render(container);
    setPanelViewLayout();
}

window.addTrainingEnemy = function() {
    if (trainingSelectedEnemies.length >= 6) return;
    const key = document.getElementById('training-monster-select')?.value;
    const rarity = document.getElementById('training-rarity-select')?.value || 'common';
    const element = document.getElementById('training-element-select')?.value || 'none';
    if (!key || !MONSTER_SPECIES[key]) return;
    trainingSelectedEnemies.push({ key, rarity, element });
    renderTrainingGrounds();
};

window.removeTrainingEnemy = function(idx) {
    trainingSelectedEnemies.splice(idx, 1);
    renderTrainingGrounds();
};

window.startTrainingBattle = function(isSimpleDummy = false) {
    const enemies = isSimpleDummy
        ? [{ key: 'slime', rarity: 'common', element: 'none' }]
        : [...trainingSelectedEnemies];
    if (enemies.length === 0) return;

    startBattle('forest', {
        trainingConfig: {
            gridSize: isSimpleDummy ? 5 : trainingGridSize,
            enemies
        },
        isDungeon: false
    });
};

function endTraining() {
    if (preTrainingState) {
        player.hp = Math.min(player.maxHp, preTrainingState.hp);
        player.mp = Math.min(player.maxMp, preTrainingState.mp);
        preTrainingState = null;
    }
    player.clearBattleBuffs();
    if (player.npcAlly) player.npcAlly.clearBattleBuffs();
    updateStatsView();
    addToLog("Training session complete. HP and MP restored to pre-training levels.", "text-cyan-300");
    renderTrainingGrounds();
}

// =============================================================================
// SECTION 3: ARCANE CASINO HUB & CLASSIC TABLE GAMES
// =============================================================================

function _renderCardPill(card, extraClass = '') {
    if (!card) return '';
    const isRed = card.suit === '♥' || card.suit === '♦' || card.suit === 'JOKER_RED';
    const suitLabel = card.suit === 'JOKER_RED' ? '🃏' : (card.suit === 'JOKER_BLACK' ? '🃏' : (card.suit === 'Special' ? '🪨' : card.suit));
    const colorCls = isRed ? 'text-red-500' : (card.suit === 'Special' ? 'text-amber-400' : 'text-slate-900');
    const abilityTag = card.abilityName
        ? `<span class="text-[8px] leading-none px-1 rounded bg-purple-700 text-purple-100 mt-0.5 truncate max-w-full">${card.abilityName}</span>`
        : '';

    return `<div class="inline-flex flex-col items-center justify-center w-12 h-16 bg-slate-100 rounded-md border-2 border-slate-300 shadow font-bold select-none px-0.5 ${extraClass}">
        <span class="text-sm leading-none ${colorCls}">${card.value}</span>
        <span class="text-base leading-none ${colorCls}">${suitLabel}</span>
        ${abilityTag}
    </div>`;
}

window.clickSecretCasinoSyllable = function(part) {
    const seq = ['bal', 'at', 'ro'];
    const expected = seq[_secretCasinoProgress.length];
    if (part === expected) {
        _secretCasinoProgress.push(part);
        if (_secretCasinoProgress.length === seq.length) {
            _secretCasinoProgress = [];
            player.unlocks.roguelikeCardGame = true;
            addToLog("A hidden velvet curtain parts behind the poker tables... 'Le Tricheur' is now open!", "text-purple-300 font-bold title-glow");
            saveGame(false, true);
            renderArcaneCasino();
        }
    } else {
        _secretCasinoProgress = part === 'bal' ? ['bal'] : [];
    }
};

function renderArcaneCasino() {
    gameState.currentView = 'casino_hub';
    applyTheme('casino');

    const hasAllPapers = ['ripped_paper_1', 'ripped_paper_2', 'ripped_paper_3', 'ripped_paper_4', 'ripped_paper_5']
        .every(k => (player.inventory.items?.[k] || 0) > 0);
    if (hasAllPapers && !player.unlocks.roguelikeCardGame) {
        player.unlocks.roguelikeCardGame = true;
        addToLog("The five torn scraps align—revealing the secret backroom of The Crooked Card!", "text-yellow-300 font-bold");
        saveGame(false, true);
    }

    const backroomBtn = player.unlocks?.roguelikeCardGame
        ? `<button type="button" onclick="renderRoguelikeGame()" class="btn btn-magic py-3 sm:col-span-2 border-yellow-400 text-yellow-200 shadow-lg">🎭 Backroom: Le Tricheur (Roguelike 21)</button>`
        : '';

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `
        <div class="w-full max-w-xl text-center">
            <h2 class="font-medieval text-4xl text-yellow-300 mb-2 title-glow">The Crooked Card</h2>
            <p class="text-purple-200/80 italic text-sm mb-6">
                "Fortune favors the <span onclick="clickSecretCasinoSyllable('bal')" class="cursor-pointer hover:text-yellow-200">bal</span>anced mind—wh<span onclick="clickSecretCasinoSyllable('at')" class="cursor-pointer hover:text-yellow-200">at</span>ever th<span onclick="clickSecretCasinoSyllable('ro')" class="cursor-pointer hover:text-yellow-200">ro</span>ne you seek."
            </p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                <button type="button" onclick="renderBlackjack()" class="btn btn-primary py-3">🃏 Arcane 21 (Blackjack)</button>
                <button type="button" onclick="renderPoker()" class="btn btn-primary py-3">♠️ Wizard's Folly (5-Card Draw)</button>
                <button type="button" onclick="renderSlots()" class="btn btn-action py-3">🎰 Arcane Slots</button>
                <button type="button" onclick="renderBaccarat()" class="btn btn-primary py-3">🏛️ Banker's Favor (Baccarat)</button>
                <button type="button" onclick="renderRoulette()" class="btn btn-item py-3 sm:col-span-2">🎡 Spinner of Fate (Roulette)</button>
                ${backroomBtn}
            </div>
            <button type="button" onclick="renderArcaneQuarter()" class="btn btn-secondary">Leave Casino</button>
        </div>`;
    render(container);
}

// --- Blackjack ("Arcane 21") ---
function renderBlackjack() {
    gameState.currentView = 'blackjack';
    blackjackState = { deck: [], playerHand: [], dealerHand: [], bet: 0, gamePhase: 'betting', statusMessage: 'Place your bet to begin.' };
    updateBlackjackUI();
}

function updateBlackjackUI() {
    const st = blackjackState;
    const hideDealerHole = st.gamePhase === 'playerTurn';
    const dealerCardsHtml = st.dealerHand.map((c, i) =>
        (hideDealerHole && i === 1)
            ? `<div class="inline-flex items-center justify-center w-12 h-16 bg-purple-900 rounded-md border-2 border-purple-400 text-xl">🂠</div>`
            : _renderCardPill(c)
    ).join('');
    const playerCardsHtml = st.playerHand.map(c => _renderCardPill(c)).join('');

    const controlsHtml = (st.gamePhase === 'betting' || st.gamePhase === 'results')
        ? `<div class="flex items-center justify-center gap-2">
               <input type="number" id="bj-bet-input" min="1" max="${player.gold}" value="${Math.min(player.gold, player.lastCasinoBet || 10)}" class="w-28 bg-slate-800 border border-slate-600 rounded px-2 py-1.5 text-center text-white font-mono">
               <button type="button" onclick="startBlackjack(parseInt(document.getElementById('bj-bet-input').value, 10))" class="btn btn-item">Deal</button>
           </div>`
        : (st.gamePhase === 'playerTurn'
            ? `<div class="flex justify-center gap-3">
                   <button type="button" onclick="playerHit()" class="btn btn-primary px-6">Hit</button>
                   <button type="button" onclick="playerStand()" class="btn btn-action px-6">Stand</button>
               </div>`
            : `<p class="text-xs text-purple-300 animate-pulse">Dealer is acting...</p>`);

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col justify-between items-center p-3 text-center';
    container.innerHTML = `
        <h2 class="font-medieval text-3xl text-yellow-300 title-glow">Arcane 21</h2>
        <div class="space-y-4 my-auto w-full max-w-md">
            <div>
                <p class="text-xs text-gray-400 mb-1">Dealer ${st.dealerHand.length > 0 && !hideDealerHole ? `(${calculateHandValue(st.dealerHand)})` : ''}</p>
                <div class="flex justify-center gap-2 min-h-[64px]">${dealerCardsHtml || '<span class="text-xs text-gray-600 self-center">Waiting for bet...</span>'}</div>
            </div>
            <p class="text-sm font-bold text-yellow-200">${st.statusMessage}</p>
            <div>
                <p class="text-xs text-gray-400 mb-1">Your Hand ${st.playerHand.length > 0 ? `(${calculateHandValue(st.playerHand)})` : ''}</p>
                <div class="flex justify-center gap-2 min-h-[64px]">${playerCardsHtml}</div>
            </div>
            <div class="pt-2">${controlsHtml}</div>
        </div>
        <button type="button" onclick="renderArcaneCasino()" class="btn btn-secondary text-sm">Back to Casino</button>`;
    render(container);
}

// --- 5-Card Draw Poker ("Wizard's Folly") ---
function renderPoker() {
    gameState.currentView = 'poker';
    pokerState = { deck: [], playerHand: [], dealerHand: [], bet: 0, pot: 0, gamePhase: 'betting', statusMessage: 'Place your ante to play.', playerDiscards: [] };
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
    const st = pokerState;
    const showDealer = st.gamePhase === 'results';

    const dealerHtml = st.dealerHand.map(c =>
        showDealer ? _renderCardPill(c) : `<div class="inline-flex items-center justify-center w-12 h-16 bg-purple-900 rounded-md border-2 border-purple-400 text-xl">🂠</div>`
    ).join('');

    const playerHtml = st.playerHand.map((c, i) => {
        const selected = st.playerDiscards.includes(i);
        return `<button type="button" onclick="togglePokerDiscard(${i})" class="transition-transform ${selected ? '-translate-y-2 ring-2 ring-red-400 rounded-md' : ''}">${_renderCardPill(c)}</button>`;
    }).join('');

    const controlsHtml = (st.gamePhase === 'betting' || st.gamePhase === 'results')
        ? `<div class="flex items-center justify-center gap-2">
               <input type="number" id="poker-ante-input" min="1" max="${player.gold}" value="${Math.min(player.gold, player.lastCasinoAnte || 10)}" class="w-28 bg-slate-800 border border-slate-600 rounded px-2 py-1.5 text-center text-white font-mono">
               <button type="button" onclick="startPoker(parseInt(document.getElementById('poker-ante-input').value, 10))" class="btn btn-item">Deal Hand</button>
           </div>`
        : (st.gamePhase === 'drawing'
            ? `<button type="button" onclick="playerDraw()" class="btn btn-primary px-6">Draw (${st.playerDiscards.length} Discards)</button>`
            : `<p class="text-xs text-purple-300 animate-pulse">Resolving...</p>`);

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col justify-between items-center p-3 text-center';
    container.innerHTML = `
        <h2 class="font-medieval text-3xl text-yellow-300 title-glow">Wizard's Folly</h2>
        <div class="space-y-4 my-auto w-full max-w-lg">
            <div>
                <p class="text-xs text-gray-400 mb-1">Dealer ${showDealer ? `(${evaluatePokerHand(st.dealerHand).handName})` : ''}</p>
                <div class="flex justify-center gap-1.5 min-h-[64px]">${dealerHtml}</div>
            </div>
            <p class="text-sm font-bold text-yellow-200">${st.statusMessage}</p>
            <div>
                <p class="text-xs text-gray-400 mb-1">Your Hand ${st.playerHand.length === 5 ? `(${evaluatePokerHand(st.playerHand).handName})` : ''}</p>
                <div class="flex justify-center gap-1.5 min-h-[64px]">${playerHtml}</div>
            </div>
            <div class="pt-2">${controlsHtml}</div>
        </div>
        <button type="button" onclick="renderArcaneCasino()" class="btn btn-secondary text-sm">Back to Casino</button>`;
    render(container);
}

// --- Slot Machine ("Arcane Slots") ---
function renderSlots() {
    gameState.currentView = 'slots';
    slotState = { reels: ['🍒', '7️⃣', '💎'], bet: player.lastCasinoBet || 10, gamePhase: 'betting', statusMessage: 'Place your bet to spin.' };

    const stripSymbols = [...REELS, ...REELS, ...REELS, ...REELS].map(s => `<div class="reel-symbol">${s}</div>`).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col justify-between items-center p-3 text-center';
    container.innerHTML = `
        <h2 class="font-medieval text-3xl text-yellow-300 title-glow">Arcane Slots</h2>
        <div class="my-auto flex flex-col items-center gap-4">
            <div class="flex gap-3 p-3 bg-slate-900/90 rounded-xl border-2 border-yellow-600 shadow-2xl">
                <div class="slot-reel-window"><div id="reel-strip-0" class="reel-strip">${stripSymbols}</div></div>
                <div class="slot-reel-window"><div id="reel-strip-1" class="reel-strip">${stripSymbols}</div></div>
                <div class="slot-reel-window"><div id="reel-strip-2" class="reel-strip">${stripSymbols}</div></div>
            </div>
            <p id="slot-status-msg" class="text-sm font-bold text-yellow-200">${slotState.statusMessage}</p>
            <div class="flex items-center gap-2">
                <input type="number" id="slot-bet-input" min="1" max="${player.gold}" value="${Math.min(player.gold, slotState.bet)}" class="w-28 bg-slate-800 border border-slate-600 rounded px-2 py-1.5 text-center text-white font-mono">
                <button type="button" id="slot-spin-btn" onclick="startSlots(parseInt(document.getElementById('slot-bet-input').value, 10))" class="btn btn-action px-6">Spin!</button>
            </div>
            <p class="text-[11px] text-gray-400">💎💎💎 500x • 💰💰💰 100x • 7️⃣7️⃣7️⃣ 75x • 🧈🧈🧈 25x • 🍒🍒🍒 10x • 2x🍒 5x • 1x🍒 2x</p>
        </div>
        <button type="button" onclick="renderArcaneCasino()" class="btn btn-secondary text-sm">Back to Casino</button>`;
    render(container);
}

function updateSlotUI() {
    const msg = document.getElementById('slot-status-msg');
    const btn = document.getElementById('slot-spin-btn');
    if (msg) msg.textContent = slotState.statusMessage;
    if (btn) btn.disabled = slotState.gamePhase === 'spinning';
}

// --- Baccarat ("Banker's Favor") ---
function renderBaccarat() {
    gameState.currentView = 'baccarat';
    baccaratState = { deck: [], playerHand: [], bankerHand: [], playerScore: 0, bankerScore: 0, bet: 0, betOn: null, gamePhase: 'betting', statusMessage: 'Choose Player, Banker, or Tie.' };
    updateBaccaratUI();
}

function updateBaccaratUI() {
    const st = baccaratState;
    const isIdle = st.gamePhase === 'betting' || st.gamePhase === 'results';

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col justify-between items-center p-3 text-center';
    container.innerHTML = `
        <h2 class="font-medieval text-3xl text-yellow-300 title-glow">Banker's Favor</h2>
        <div class="space-y-4 my-auto w-full max-w-lg">
            <div class="grid grid-cols-2 gap-4">
                <div class="p-3 bg-slate-800/80 rounded-lg border border-slate-700">
                    <p class="text-xs text-cyan-300 font-bold mb-2">Player (${st.playerScore})</p>
                    <div class="flex justify-center gap-1.5 min-h-[64px]">${st.playerHand.map(c => _renderCardPill(c)).join('')}</div>
                </div>
                <div class="p-3 bg-slate-800/80 rounded-lg border border-slate-700">
                    <p class="text-xs text-amber-300 font-bold mb-2">Banker (${st.bankerScore})</p>
                    <div class="flex justify-center gap-1.5 min-h-[64px]">${st.bankerHand.map(c => _renderCardPill(c)).join('')}</div>
                </div>
            </div>
            <p class="text-sm font-bold text-yellow-200">${st.statusMessage}</p>
            ${isIdle ? `
                <div class="flex flex-col items-center gap-2">
                    <input type="number" id="bac-bet-input" min="1" max="${player.gold}" value="${Math.min(player.gold, player.lastCasinoBet || 10)}" class="w-32 bg-slate-800 border border-slate-600 rounded px-2 py-1 text-center text-white font-mono">
                    <div class="flex gap-2">
                        <button type="button" onclick="startBaccarat(parseInt(document.getElementById('bac-bet-input').value, 10), 'player')" class="btn btn-primary text-xs">Bet Player (1:1)</button>
                        <button type="button" onclick="startBaccarat(parseInt(document.getElementById('bac-bet-input').value, 10), 'banker')" class="btn btn-action text-xs">Bet Banker (0.95:1)</button>
                        <button type="button" onclick="startBaccarat(parseInt(document.getElementById('bac-bet-input').value, 10), 'tie')" class="btn btn-magic text-xs">Bet Tie (8:1)</button>
                    </div>
                </div>` : ''}
        </div>
        <button type="button" onclick="renderArcaneCasino()" class="btn btn-secondary text-sm">Back to Casino</button>`;
    render(container);
}

// --- Roulette ("Spinner of Fate") ---
function renderRoulette() {
    gameState.currentView = 'roulette';
    rouletteState = { betAmountPerChip: player.lastCasinoBet || 10, bets: {}, totalBet: 0, gamePhase: 'betting', statusMessage: 'Click cells to place chips!', winningNumber: null };

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-center';
    container.innerHTML = `
        <div class="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-700/80 flex-shrink-0">
            <h2 class="font-medieval text-2xl text-yellow-300 title-glow leading-none">Spinner of Fate</h2>
            <div class="flex items-center gap-2 text-xs">
                <label for="roulette-chip-input" class="text-gray-400">Chip:</label>
                <input type="number" id="roulette-chip-input" min="1" value="${rouletteState.betAmountPerChip}" onchange="rouletteState.betAmountPerChip = Math.max(1, parseInt(this.value, 10) || 10); recalculateTotalRouletteBet(); updateRouletteUI();" class="w-20 bg-slate-800 border border-slate-600 rounded px-1.5 py-0.5 text-center text-white font-mono">
                <span id="roulette-total-bet" class="font-mono font-bold text-amber-300">Total: 0 G</span>
            </div>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar flex flex-col items-center justify-center gap-2 py-1">
            <div class="flex items-center gap-4">
                <div id="roulette-result-display" class="!m-0 !w-14 !h-14 !text-2xl">-</div>
                <p id="roulette-status" class="text-sm font-bold text-yellow-200 max-w-xs text-left">${rouletteState.statusMessage}</p>
            </div>
            <div class="roulette-container mx-auto">${_buildRouletteTable()}</div>
        </div>
        <div class="pt-2 mt-1.5 border-t border-slate-700/80 flex justify-center gap-2 flex-shrink-0">
            <button type="button" id="roulette-spin-btn" onclick="spinRouletteWheel()" class="btn btn-item text-xs px-5 py-1.5">Spin Wheel</button>
            <button type="button" id="roulette-clear-btn" onclick="clearRouletteBets()" class="btn btn-action text-xs px-4 py-1.5">Clear</button>
            <button type="button" id="roulette-new-btn" onclick="renderRoulette()" class="btn btn-primary text-xs px-4 py-1.5 hidden">New Round</button>
            <button type="button" onclick="renderArcaneCasino()" class="btn btn-secondary text-xs px-4 py-1.5">Back</button>
        </div>`;
    render(container);
    setPanelViewLayout();
    updateRouletteUI();
}

function _buildRouletteTable() {
    let html = `<div class="roulette-table p-1 rounded-lg border border-emerald-700">`;
    html += `<div id="roulette-cell-0" onclick="placeRouletteBet('straight_0')" class="roulette-cell green" style="grid-column: 1; grid-row: 1 / span 3;">0<span class="bet-chip-count"></span></div>`;

    for (let col = 0; col < 12; col++) {
        const nums = [col * 3 + 3, col * 3 + 2, col * 3 + 1];
        nums.forEach((n, rowIdx) => {
            const info = ROULETTE_NUMBERS[n];
            html += `<div id="roulette-cell-${n}" onclick="placeRouletteBet('straight_${n}')" class="roulette-cell ${info.color} !min-h-[30px] !py-1 !text-xs" style="grid-column: ${col + 2}; grid-row: ${rowIdx + 1};">${n}<span class="bet-chip-count"></span></div>`;
        });
    }

    const extras = [
        { id: '1st12', label: '1st 12', col: '2 / span 4', row: 4 },
        { id: '2nd12', label: '2nd 12', col: '6 / span 4', row: 4 },
        { id: '3rd12', label: '3rd 12', col: '10 / span 4', row: 4 },
        { id: 'low',   label: '1-18',   col: '2 / span 2', row: 5 },
        { id: 'even',  label: 'EVEN',   col: '4 / span 2', row: 5 },
        { id: 'red',   label: 'RED',    col: '6 / span 2', row: 5, cls: 'red' },
        { id: 'black', label: 'BLK',    col: '8 / span 2', row: 5, cls: 'black' },
        { id: 'odd',   label: 'ODD',    col: '10 / span 2', row: 5 },
        { id: 'high',  label: '19-36',  col: '12 / span 2', row: 5 },
        { id: 'col1',  label: 'Col 1',  col: '2 / span 4', row: 6 },
        { id: 'col2',  label: 'Col 2',  col: '6 / span 4', row: 6 },
        { id: 'col3',  label: 'Col 3',  col: '10 / span 4', row: 6 }
    ];

    extras.forEach(ex => {
        html += `<div id="roulette-cell-${ex.id}" onclick="placeRouletteBet('${ex.id}')" class="roulette-cell ${ex.cls || 'outside'} !min-h-[28px] !py-1 !text-[11px]" style="grid-column: ${ex.col}; grid-row: ${ex.row};">${ex.label}<span class="bet-chip-count"></span></div>`;
    });

    html += `</div>`;
    return html;
}

function updateRouletteUI(isSpinTick = false, displayNum = null) {
    const st = rouletteState;
    const display = document.getElementById('roulette-result-display');
    const statusEl = document.getElementById('roulette-status');
    const totalEl = document.getElementById('roulette-total-bet');

    if (display) {
        const shown = isSpinTick ? displayNum : st.winningNumber;
        display.textContent = shown !== null && shown !== undefined ? shown : '-';
        if (shown !== null && shown !== undefined && ROULETTE_NUMBERS[shown]) {
            const c = ROULETTE_NUMBERS[shown].color;
            display.style.backgroundColor = c === 'red' ? '#dc2626' : (c === 'green' ? '#15803d' : '#171717');
        }
    }
    if (isSpinTick) return;

    if (statusEl) statusEl.textContent = st.statusMessage;
    if (totalEl) totalEl.textContent = `Total: ${st.totalBet} G`;

    document.querySelectorAll('.roulette-cell .bet-chip-count').forEach(el => { el.textContent = ''; });
    for (const betType in st.bets) {
        const cellId = betType.startsWith('straight_') ? `roulette-cell-${betType.split('_')[1]}` : `roulette-cell-${betType}`;
        const badge = document.querySelector(`#${cellId} .bet-chip-count`);
        if (badge && st.bets[betType] > 0) badge.textContent = st.bets[betType];
    }

    const spinBtn = document.getElementById('roulette-spin-btn');
    const clearBtn = document.getElementById('roulette-clear-btn');
    const newBtn = document.getElementById('roulette-new-btn');
    if (spinBtn) spinBtn.disabled = st.gamePhase !== 'betting' || st.totalBet === 0;
    if (clearBtn) clearBtn.disabled = st.gamePhase !== 'betting';
    if (newBtn) newBtn.classList.toggle('hidden', st.gamePhase !== 'results');
}

// =============================================================================
// SECTION 4: "LE TRICHEUR" (ROGUELIKE BLACKJACK UI)
// =============================================================================

function renderRoguelikeGame() {
    const state = player.roguelikeBlackjackState;
    if (!state || !state.runActive || state.gamePhase === 'buy_in') {
        renderRoguelikeBuyInScreen();
        return;
    }

    switch (state.gamePhase) {
        case 'hand_results':        renderRoguelikeResultsUI(); break;
        case 'shop':                renderRoguelikeShop(); break;
        case 'patron_skill_choice': renderPatronSkillChoice(state.lastSkillPool || []); break;
        case 'conjuring':           renderRoguelikeConjure(); break;
        case 'arcana_choice':       renderRoguelikeArcanaChoice(); break;
        case 'arcana_selection':    renderRoguelikeArcanaSelection(); break;
        case 'cash_out_prompt':     renderCashOutPrompt(); break;
        default:                    renderRoguelikeHandUI(); break;
    }
}

function renderRoguelikeBuyInScreen() {
    gameState.currentView = 'roguelike_buy_in';
    applyTheme('casino');
    const state = player.roguelikeBlackjackState;
    const isResuming = !state.runActive && (state.currentAnteIndex > 0 || state.currentVingtUnIndex > 0);
    const cleared = state.highestAnteCleared || 0;

    const deckUnlocks = {
        base_deck: 0,
        pebble_deck: 1,
        unstable_deck: 2,
        stable_deck: 3,
        greed_deck: 4,
        blighted_deck: 5,
        glass_deck: 6
    };

    const selectedDeck = state.deckKey && DECK_DEFINITIONS[state.deckKey] && cleared >= (deckUnlocks[state.deckKey] || 0)
        ? state.deckKey
        : 'base_deck';

    const deckOptionsHtml = Object.entries(DECK_DEFINITIONS).map(([dKey, def]) => {
        const reqAnte = deckUnlocks[dKey] || 0;
        const unlocked = cleared >= reqAnte;
        return `<option value="${dKey}" ${selectedDeck === dKey ? 'selected' : ''} ${!unlocked ? 'disabled' : ''}>
            ${unlocked ? def.name : `🔒 ${def.name} (Clear Ante ${reqAnte})`}
        </option>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `
        <div class="w-full max-w-lg text-center bg-slate-900/90 border-2 border-purple-500 rounded-xl p-6 shadow-2xl">
            <h2 class="font-medieval text-4xl text-yellow-300 mb-1 title-glow">Le Tricheur</h2>
            <p class="text-xs text-purple-300 italic mb-5">Highest Ante Cleared: ${cleared} / ${ANTE_STRUCTURE.length}</p>

            ${isResuming ? `
                <div class="p-3 bg-purple-950/60 border border-yellow-500 rounded-lg mb-4">
                    <p class="text-sm text-yellow-200 font-bold mb-2">Paused Run Detected — Ante ${state.currentAnteIndex + 1}</p>
                    <button type="button" onclick="startRoguelikeRun(0)" class="btn btn-item w-full py-2">Resume Paused Run</button>
                </div>` : ''}

            <div class="space-y-4 text-left mb-5">
                <div>
                    <label for="rl-deck-select" class="text-xs font-bold text-gray-300 uppercase block mb-1">Choose Deck</label>
                    <select id="rl-deck-select" onchange="document.getElementById('rl-deck-desc').textContent = DECK_DEFINITIONS[this.value]?.description || ''"
                            class="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-sm text-white">
                        ${deckOptionsHtml}
                    </select>
                    <p id="rl-deck-desc" class="text-xs text-gray-400 mt-1">${DECK_DEFINITIONS[selectedDeck]?.description || ''}</p>
                </div>
                <div>
                    <label for="rl-buyin-input" class="text-xs font-bold text-gray-300 uppercase block mb-1">Buy-In (Min 100 G • Your Gold: ${player.gold} G)</label>
                    <input type="number" id="rl-buyin-input" min="100" max="${Math.max(100, player.gold)}" value="${Math.min(player.gold, Math.max(100, state.buyIn || 500))}"
                           class="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-white font-mono">
                </div>
            </div>

            <div class="flex justify-center gap-3">
                <button type="button" onclick="startRoguelikeRun(parseInt(document.getElementById('rl-buyin-input').value, 10), document.getElementById('rl-deck-select').value)"
                        class="btn btn-magic px-6 py-2" ${player.gold < 100 ? 'disabled' : ''}>Start New Run</button>
                <button type="button" onclick="renderArcaneCasino()" class="btn btn-secondary px-5 py-2">Back</button>
            </div>
        </div>`;
    render(container);
}

function renderRoguelikeHandUI() {
    gameState.currentView = 'roguelike_hand_ui';
    applyTheme('casino');
    const state = player.roguelikeBlackjackState;
    const ante = ANTE_STRUCTURE[state.currentAnteIndex] || ANTE_STRUCTURE[0];
    const vingtUn = ante.vingtUns[state.currentVingtUnIndex] || ante.vingtUns[0];
    const canAct = state.gamePhase === 'player_draft';
    const scoreComp = getRoguelikeScoreComponents(false);
    const pVal = calculateHandValue(state.playerHand);

    const poolHtml = state.sharedPool.map((card, idx) =>
        `<button type="button" onclick="roguelikePlayerDraft(${idx})" ${!canAct ? 'disabled' : ''}
                 class="transition-transform hover:-translate-y-1.5 disabled:opacity-60">${_renderCardPill(card)}</button>`
    ).join('');

    const dealerHtml = state.dealerHand.map((card, idx) =>
        idx === 0
            ? _renderCardPill(card)
            : `<div class="inline-flex items-center justify-center w-12 h-16 bg-purple-900 rounded-md border-2 border-purple-400 text-xl">🂠</div>`
    ).join('');

    const playerHtml = state.playerHand.map(c => _renderCardPill(c)).join('');

    const passivesHtml = state.passiveModifiers.length === 0
        ? `<span class="text-[11px] text-gray-500 italic">No Passives</span>`
        : state.passiveModifiers.map(key => {
            const mod = BJ_PASSIVE_MODIFIERS[key];
            return `<span onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()"
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-950 border border-purple-600 text-[11px] text-purple-200">
                ${mod?.name || key}
                ${canAct ? `<button type="button" onclick="sellRoguelikePassive('${key}')" class="text-red-400 hover:text-red-200 font-bold ml-0.5" title="Sell">×</button>` : ''}
            </span>`;
        }).join('');

    const consumablesHtml = state.consumables.length === 0
        ? `<span class="text-[11px] text-gray-500 italic">No Consumables</span>`
        : state.consumables.map((key, idx) => {
            const item = BJ_CONSUMABLES[key];
            return `<span onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()"
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950 border border-emerald-600 text-[11px] text-emerald-200">
                <button type="button" onclick="roguelikePlayerDraft(null, '${key}')" ${!canAct || key === 'second_guess' ? 'disabled' : ''} class="hover:underline disabled:no-underline">${item?.name || key}</button>
                ${canAct ? `<button type="button" onclick="sellRoguelikeConsumable(${idx})" class="text-red-400 hover:text-red-200 font-bold ml-0.5" title="Sell">×</button>` : ''}
            </span>`;
        }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-center';
    container.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-purple-700/70 flex-shrink-0 text-xs">
            <div class="text-left">
                <span class="font-medieval text-lg text-yellow-300">Ante ${state.currentAnteIndex + 1}: ${vingtUn.name}</span>
                <span class="ml-2 font-mono text-emerald-300">Chips: <strong>${state.currentChips} / ${vingtUn.chipsToWin}</strong></span>
            </div>
            <div class="flex items-center gap-2 font-mono">
                <span class="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-cyan-300">Hands: ${state.currentHandsLeft}</span>
                <span class="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-purple-300">Rerolls: ${state.currentRerollsLeft}</span>
                <span class="px-2 py-0.5 rounded bg-amber-950 border border-amber-600 text-amber-300">🪙 ${state.currentCrookards}</span>
                <button type="button" onclick="roguelikePauseRun()" class="btn btn-secondary text-[10px] py-0.5 px-2">Pause</button>
            </div>
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar flex flex-col justify-between gap-2 py-1">
            <div>
                <p class="text-[11px] text-gray-400 mb-1">Dealer Hand (${state.dealerHand.length} cards)</p>
                <div class="flex justify-center gap-1.5">${dealerHtml}</div>
            </div>

            <div class="p-2 bg-purple-950/40 rounded-lg border border-purple-700/60">
                <p class="text-[11px] text-purple-200 font-semibold mb-1.5">Shared Pool (Click a card to Draft)</p>
                <div class="flex flex-wrap justify-center gap-1.5">${poolHtml}</div>
            </div>

            <div>
                <p class="text-xs font-bold text-yellow-200 mb-1">${state.statusMessage}</p>
                <p class="text-[11px] text-cyan-300 mb-1">Your Hand (Val: <strong>${pVal}</strong> • Est. Score: <strong>${scoreComp.base} × ${scoreComp.mult} = ${scoreComp.finalScore}</strong>)</p>
                <div class="flex justify-center gap-1.5">${playerHtml}</div>
            </div>

            <div class="flex flex-wrap justify-center gap-1.5 text-left px-1">
                ${passivesHtml}
                <span class="text-slate-600">|</span>
                ${consumablesHtml}
            </div>
        </div>

        <div class="pt-2 mt-1.5 border-t border-purple-700/70 flex justify-center gap-3 flex-shrink-0">
            <button type="button" onclick="roguelikePlayerStand()" class="btn btn-action text-xs px-5 py-1.5" ${!canAct ? 'disabled' : ''}>Stand</button>
            <button type="button" onclick="roguelikePlayerRerollPool()" class="btn btn-magic text-xs px-4 py-1.5" ${!canAct || state.currentRerollsLeft <= 0 || state.runUpgrades.rerollsToHands ? 'disabled' : ''}>Reroll Pool (${state.currentRerollsLeft})</button>
        </div>`;
    render(container);
    setPanelViewLayout();
}

function renderRoguelikeResultsUI() {
    gameState.currentView = 'roguelike_results_ui';
    const state = player.roguelikeBlackjackState;
    const ante = ANTE_STRUCTURE[state.currentAnteIndex] || ANTE_STRUCTURE[0];
    const vingtUn = ante.vingtUns[state.currentVingtUnIndex] || ante.vingtUns[0];

    const targetMet = state.currentChips >= vingtUn.chipsToWin;
    const outOfHands = !targetMet && state.currentHandsLeft <= 0;

    let nextBtnHtml = `<button type="button" onclick="startNextHand()" class="btn btn-primary px-6 py-2">Next Hand (${state.currentHandsLeft} Left)</button>`;
    if (targetMet) {
        nextBtnHtml = `<button type="button" onclick="completeVingtUn()" class="btn btn-item px-6 py-2">Claim Victory &amp; Continue</button>`;
    } else if (outOfHands) {
        nextBtnHtml = `<button type="button" onclick="roguelikeLoseRun('out of hands')" class="btn btn-action px-6 py-2">Run Ended — Leave Table</button>`;
    }

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col justify-between items-center p-4 text-center';
    container.innerHTML = `
        <h2 class="font-medieval text-3xl text-yellow-300 title-glow">Hand Showdown</h2>
        <div class="my-auto space-y-4 w-full max-w-lg">
            <div class="grid grid-cols-2 gap-3">
                <div class="p-3 bg-slate-800/80 rounded-lg border border-slate-700">
                    <p class="text-xs text-red-300 font-bold mb-1">Dealer (${state.dealerFinalEval?.rawValue ?? calculateHandValue(state.dealerHand)})</p>
                    <p class="text-[11px] text-gray-400 mb-2">${state.dealerFinalEval?.handName || ''}</p>
                    <div class="flex flex-wrap justify-center gap-1">${state.dealerHand.map(c => _renderCardPill(c)).join('')}</div>
                </div>
                <div class="p-3 bg-slate-800/80 rounded-lg border border-slate-700">
                    <p class="text-xs text-emerald-300 font-bold mb-1">You (${state.playerFinalEval?.rawValue ?? calculateHandValue(state.playerHand)})</p>
                    <p class="text-[11px] text-gray-400 mb-2">${state.playerFinalEval?.handName || ''}</p>
                    <div class="flex flex-wrap justify-center gap-1">${state.playerHand.map(c => _renderCardPill(c)).join('')}</div>
                </div>
            </div>
            <p class="text-base font-bold text-yellow-200">${state.statusMessage}</p>
            <p class="text-sm font-mono text-emerald-300">Vingt-un Progress: <strong>${state.currentChips} / ${vingtUn.chipsToWin} Chips</strong></p>
            <div>${nextBtnHtml}</div>
        </div>`;
    render(container);
}

function renderPatronSkillChoice(skillPool = []) {
    gameState.currentView = 'patron_skill_choice';
    const state = player.roguelikeBlackjackState;
    const available = skillPool.filter(k => PATRON_SKILLS[k] && !hasPatronSkill(state, k));

    const cardsHtml = available.map(key => {
        const s = PATRON_SKILLS[key];
        return `<div class="p-3 bg-slate-800 rounded-lg border-2 border-purple-500 hover:border-yellow-400 text-left flex flex-col justify-between gap-2">
            <div>
                <h4 class="font-bold text-yellow-300 text-sm">${s.name}</h4>
                <p class="text-xs text-gray-300 mt-1">${s.desc}</p>
                <p class="text-[11px] text-purple-300 italic mt-1">${s.flavor}</p>
            </div>
            <button type="button" onclick="awardPatronSkill('${key}')" class="btn btn-magic text-xs w-full py-1.5">Claim Patron Skill</button>
        </div>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-center p-2';
    container.innerHTML = `
        <h2 class="font-medieval text-3xl text-yellow-300 title-glow mb-1 flex-shrink-0">Patron's Favor</h2>
        <p class="text-xs text-purple-300 mb-3 flex-shrink-0">You conquered the Ante Patron. Choose a permanent blessing for this run.</p>
        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar grid grid-cols-1 md:grid-cols-3 gap-3 pr-1">
            ${cardsHtml || '<p class="text-gray-400 col-span-3 self-center">You already hold every Patron Skill from this tier.</p>'}
        </div>
        <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center flex-shrink-0">
            <button type="button" onclick="skipPatronSkillChoice()" class="btn btn-secondary text-xs px-5 py-1.5">Skip &amp; Enter Void Market</button>
        </div>`;
    render(container);
    setPanelViewLayout();
}

function renderCashOutPrompt() {
    gameState.currentView = 'cash_out_prompt';
    const state = player.roguelikeBlackjackState;
    const anteData = ANTE_STRUCTURE[state.currentAnteIndex] || ANTE_STRUCTURE[0];
    const cashOutGold = state.buyIn * anteData.payoutRatio;

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4 text-center';
    container.innerHTML = `
        <div class="w-full max-w-md bg-slate-900 border-2 border-yellow-500 rounded-xl p-6 shadow-2xl">
            <h2 class="font-medieval text-3xl text-yellow-300 mb-2 title-glow">Ante ${state.currentAnteIndex + 1} Cleared!</h2>
            <p class="text-gray-300 text-sm mb-5">Walk away now with <strong class="text-amber-300">${cashOutGold} G</strong>, or risk it all on Ante ${state.currentAnteIndex + 2}?</p>
            <div class="flex flex-col gap-3">
                <button type="button" onclick="roguelikeCashOut()" class="btn btn-item py-2.5">💰 Cash Out (${cashOutGold} G)</button>
                <button type="button" onclick="startNextAnte()" class="btn btn-action py-2.5">🔥 Push to Ante ${state.currentAnteIndex + 2}</button>
            </div>
        </div>`;
    render(container);
}

function renderRoguelikeShop() {
    gameState.currentView = 'roguelike_shop';
    applyTheme('casino');
    const state = player.roguelikeBlackjackState;
    if (!state.shopStock || state.shopStock.length === 0) {
        state.shopStock = generateRoguelikeShopStock();
    }

    const isBetweenAntes = state.currentVingtUnIndex >= 3;
    const anteData = ANTE_STRUCTURE[state.currentAnteIndex] || ANTE_STRUCTURE[0];
    const cashOutGold = state.buyIn * anteData.payoutRatio;
    const lockCost = state.runUpgrades.cheaperLocks ? 1 : (state.shopLockCost || 2);
    const rerollCost = hasPatronSkill(state, 'Shopaholic') ? 0 : (state.shopRerollCost || 2);

    const stockCards = state.shopStock.map(key => {
        const tool = BJ_PASSIVE_MODIFIERS[key] || BJ_CONSUMABLES[key] || BJ_RUN_UPGRADES[key] || BJ_CONJURE_PACKS[key] || BJ_ARCANA_PACKS[key];
        if (!tool) return '';
        const isLocked = (state.shopLockedSlots || []).includes(key);
        const typeColor = tool.type === 'passive' ? 'border-l-purple-400' : (tool.type === 'consumable' ? 'border-l-emerald-400' : (tool.type === 'upgrade' ? 'border-l-amber-400' : 'border-l-cyan-400'));

        return `<div class="p-2.5 rounded-lg bg-slate-800/90 border ${isLocked ? 'border-yellow-400' : 'border-slate-700'} border-l-4 ${typeColor} flex flex-col justify-between gap-2 text-left"
                     onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
            <div>
                <div class="flex justify-between items-start gap-1">
                    <span class="font-bold text-xs text-white leading-tight">${tool.name}</span>
                    <button type="button" onclick="toggleShopLock('${key}')" class="text-xs px-1 rounded bg-slate-900 border border-slate-700" title="${isLocked ? 'Unlock' : `Lock (${lockCost} Cr)`}">${isLocked ? '🔒' : '🔓'}</button>
                </div>
                <p class="text-[10px] text-gray-400 mt-0.5 line-clamp-2">${tool.desc}</p>
            </div>
            <button type="button" onclick="buyRoguelikeTool('${key}')" class="btn btn-magic text-[11px] py-1 w-full font-mono" ${state.currentCrookards < tool.cost ? 'disabled' : ''}>Buy (${tool.cost} 🪙)</button>
        </div>`;
    }).join('');

    let drawerHtml = '';
    if (roguelikeShopActiveDrawer === 'passives') {
        drawerHtml = state.passiveModifiers.map(key => {
            const mod = BJ_PASSIVE_MODIFIERS[key];
            const sell = Math.floor((mod?.cost || 2) * 0.5);
            return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-950 border border-purple-600 text-[11px] text-purple-200" onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
                ${mod?.name || key}
                <button type="button" onclick="sellRoguelikePassiveShop('${key}')" class="text-amber-300 hover:text-white font-mono ml-1" title="Sell for ${sell} Cr">+$${sell}</button>
            </span>`;
        }).join('') || '<span class="text-xs text-gray-500 italic">No passives equipped.</span>';
    } else if (roguelikeShopActiveDrawer === 'consumables') {
        drawerHtml = state.consumables.map((key, idx) => {
            const item = BJ_CONSUMABLES[key];
            const sell = Math.floor((item?.cost || 2) * 0.5);
            return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950 border border-emerald-600 text-[11px] text-emerald-200" onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
                ${item?.name || key}
                <button type="button" onclick="sellRoguelikeConsumableShop(${idx})" class="text-amber-300 hover:text-white font-mono ml-1" title="Sell for ${sell} Cr">+$${sell}</button>
            </span>`;
        }).join('') || '<span class="text-xs text-gray-500 italic">No consumables held.</span>';
    } else if (roguelikeShopActiveDrawer === 'patron') {
        drawerHtml = state.patronSkills.map(k =>
            `<span class="px-2 py-0.5 rounded bg-amber-950 border border-amber-500 text-[11px] text-amber-200">${PATRON_SKILLS[k]?.name || k}</span>`
        ).join('') || '<span class="text-xs text-gray-500 italic">No Patron Skills yet.</span>';
    } else {
        drawerHtml = `<span class="text-xs text-cyan-300 font-mono">Deck Size: ${state.masterDeckList.length} cards (${Object.keys(state.cardEnhancements || {}).length} Enhanced)</span>`;
    }

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-left';
    container.innerHTML = `
        <div class="flex items-center justify-between pb-2 mb-2 border-b border-purple-700/70 flex-shrink-0">
            <div>
                <h2 class="font-medieval text-2xl text-yellow-300 title-glow leading-none">Void Market</h2>
                <p class="text-[11px] text-purple-300 mt-0.5">Passives ${state.passiveModifiers.length}/${state.runUpgrades.passiveSlots} • Consumables ${state.consumables.length}/${state.runUpgrades.consumableSlots}</p>
            </div>
            <div class="flex items-center gap-2">
                <span class="text-xs font-mono font-bold px-2.5 py-1 rounded bg-amber-950 border border-amber-500 text-amber-300">🪙 ${state.currentCrookards}</span>
                <button type="button" onclick="roguelikeRerollShop()" class="btn btn-primary text-xs py-1 px-2.5" ${state.currentCrookards < rerollCost ? 'disabled' : ''}>Reroll (${rerollCost} 🪙)</button>
            </div>
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar pr-1">
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mb-3">${stockCards}</div>
            <div class="p-2 bg-slate-900/80 rounded-lg border border-slate-700">
                <div class="flex gap-1 mb-2">
                    <button type="button" onclick="setRoguelikeShopDrawer('passives')" class="btn ${roguelikeShopActiveDrawer === 'passives' ? 'bg-purple-700 border-purple-900' : 'btn-secondary'} text-[10px] py-0.5 px-2">Passives</button>
                    <button type="button" onclick="setRoguelikeShopDrawer('consumables')" class="btn ${roguelikeShopActiveDrawer === 'consumables' ? 'bg-emerald-700 border-emerald-900' : 'btn-secondary'} text-[10px] py-0.5 px-2">Consumables</button>
                    <button type="button" onclick="setRoguelikeShopDrawer('patron')" class="btn ${roguelikeShopActiveDrawer === 'patron' ? 'bg-amber-700 border-amber-900' : 'btn-secondary'} text-[10px] py-0.5 px-2">Patron Skills</button>
                    <button type="button" onclick="setRoguelikeShopDrawer('deck')" class="btn ${roguelikeShopActiveDrawer === 'deck' ? 'bg-cyan-700 border-cyan-900' : 'btn-secondary'} text-[10px] py-0.5 px-2">Deck</button>
                </div>
                <div class="flex flex-wrap gap-1.5">${drawerHtml}</div>
            </div>
        </div>

        <div class="pt-2 mt-2 border-t border-purple-700/70 flex flex-wrap justify-center gap-2 flex-shrink-0">
            ${isBetweenAntes
                ? `<button type="button" onclick="roguelikeCashOut()" class="btn btn-item text-xs px-4 py-1.5">💰 Cash Out (${cashOutGold} G)</button>
                   <button type="button" onclick="startNextAnte()" class="btn btn-action text-xs px-5 py-1.5">Begin Ante ${state.currentAnteIndex + 2}</button>`
                : `<button type="button" onclick="startVingtUn()" class="btn btn-item text-xs px-5 py-1.5">Next Vingt-un</button>`}
            <button type="button" onclick="roguelikePauseRun()" class="btn btn-secondary text-xs px-4 py-1.5">Save &amp; Pause</button>
        </div>`;
    render(container);
    setPanelViewLayout();
}

function renderRoguelikeConjure() {
    const state = player.roguelikeBlackjackState;
    const disp = state.conjurePackDisplay;
    const pack = BJ_CONJURE_PACKS[disp?.packKey];
    if (!pack) { renderRoguelikeShop(); return; }

    const cardsHtml = disp.cards.map((card, i) => {
        const chosen = disp.chosenIndices.includes(i);
        return `<button type="button" onclick="selectConjuredCard(${i})" class="transition-transform ${chosen ? '-translate-y-2 ring-2 ring-yellow-400 rounded-md' : 'opacity-85 hover:opacity-100'}">${_renderCardPill(card)}</button>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col justify-between items-center p-4 text-center';
    container.innerHTML = `
        <div>
            <h2 class="font-medieval text-3xl text-cyan-300 title-glow">${pack.name}</h2>
            <p class="text-xs text-gray-400 mt-1">Select ${pack.choose} card(s) to bind to your deck (${disp.chosenIndices.length}/${pack.choose}).</p>
        </div>
        <div class="flex flex-wrap justify-center gap-3 my-auto">${cardsHtml}</div>
        <div class="flex gap-3">
            <button type="button" onclick="confirmConjuredCards()" class="btn btn-item text-sm px-5" ${disp.chosenIndices.length !== pack.choose ? 'disabled' : ''}>Confirm</button>
            <button type="button" onclick="cancelConjure()" class="btn btn-secondary text-sm px-4">Skip</button>
        </div>`;
    render(container);
}

function renderRoguelikeArcanaChoice() {
    const state = player.roguelikeBlackjackState;
    const disp = state.arcanaPackDisplay;
    if (!disp) { renderRoguelikeShop(); return; }

    const cardsHtml = disp.arcana.map(key => {
        const a = BJ_ARCANA_RITUALS[key];
        const chosen = disp.chosenKey === key;
        return `<button type="button" onclick="selectArcanaChoice('${key}')"
            class="p-3 rounded-lg bg-slate-800 border-2 ${chosen ? 'border-yellow-400 ring-2 ring-yellow-400/40' : 'border-purple-600/60 hover:border-purple-400'} text-left flex flex-col justify-between">
            <div>
                <h4 class="font-bold text-sm text-purple-200">${a?.name || key}</h4>
                <p class="text-xs text-gray-300 mt-1">${a?.desc || ''}</p>
            </div>
            <p class="text-[10px] text-purple-400 italic mt-2">${a?.flavor || ''}</p>
        </button>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-center';
    container.innerHTML = `
        <h2 class="font-medieval text-2xl text-purple-200 title-glow mb-2 flex-shrink-0">Choose an Arcana Ritual</h2>
        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pr-1">${cardsHtml}</div>
        <div class="pt-2 mt-2 border-t border-slate-700/80 flex justify-center gap-3 flex-shrink-0">
            <button type="button" onclick="confirmArcanaChoice()" class="btn btn-magic text-sm px-5 py-1.5" ${!disp.chosenKey ? 'disabled' : ''}>Perform Ritual</button>
            <button type="button" onclick="cancelArcanaChoice()" class="btn btn-secondary text-sm px-4 py-1.5">Cancel &amp; Refund</button>
        </div>`;
    render(container);
    setPanelViewLayout();
}

function renderRoguelikeArcanaSelection(filterFn = null, statusMsg = null) {
    const state = player.roguelikeBlackjackState;
    const arcanaKey = state.activeArcanaKey;
    const arcana = BJ_ARCANA_RITUALS[arcanaKey];
    if (!arcana) { renderRoguelikeShop(); return; }

    const selectedIds = state.arcanaSelection?.cardIds || [];
    const cards = filterFn ? state.masterDeckList.filter(filterFn) : state.masterDeckList;
    const canEarlyConfirmDeath = arcana.subType === 'ritual_pick_4_erase' && selectedIds.length >= 1;

    const cardsHtml = cards.map(card => {
        const isSel = selectedIds.includes(card.uniqueId);
        return `<button type="button" onclick="applyArcanaToCard('${arcanaKey}', '${card.uniqueId}')"
            class="transition-transform ${isSel ? '-translate-y-1.5 ring-2 ring-yellow-400 rounded-md' : 'opacity-90 hover:opacity-100'}">${_renderCardPill(card)}</button>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col overflow-hidden text-center';
    container.innerHTML = `
        <div class="pb-2 mb-2 border-b border-purple-700/70 flex-shrink-0">
            <h2 class="font-medieval text-2xl text-purple-200 title-glow leading-none">${arcana.name}</h2>
            <p class="text-xs text-gray-300 mt-1">${statusMsg || arcana.desc}</p>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto inventory-scrollbar p-2 flex flex-wrap justify-center content-start gap-2">${cardsHtml}</div>
        <div class="pt-2 mt-2 border-t border-purple-700/70 flex justify-center gap-3 flex-shrink-0">
            ${canEarlyConfirmDeath ? `<button type="button" onclick="executeArcanaRitual('${arcanaKey}', player.roguelikeBlackjackState.arcanaSelection.cardIds)" class="btn btn-action text-sm px-5 py-1.5">Confirm Erase (${selectedIds.length}/4)</button>` : ''}
            <button type="button" onclick="cancelArcanaSelection()" class="btn btn-secondary text-sm px-4 py-1.5">Cancel</button>
        </div>`;
    render(container);
    setPanelViewLayout();
}

function closeArcanaSelection() {
    document.getElementById('arcana-suit-picker-modal')?.remove();
}

function renderArcanaSuitPicker(arcanaKey) {
    document.getElementById('arcana-suit-picker-modal')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'arcana-suit-picker-modal';
    overlay.className = 'fixed inset-0 bg-black/80 z-[120] flex items-center justify-center p-4';
    overlay.innerHTML = `
        <div class="bg-slate-900 border-2 border-purple-500 rounded-xl p-5 max-w-xs w-full text-center">
            <h3 class="font-medieval text-2xl text-yellow-300 mb-4">Choose a Suit</h3>
            <div class="grid grid-cols-2 gap-2 mb-4">
                ${['♠', '♥', '♦', '♣'].map(suit => `<button type="button" onclick="applyArcanaRitual_Suit('${arcanaKey}', '${suit}')" class="btn btn-primary text-2xl py-2">${suit}</button>`).join('')}
            </div>
            <button type="button" onclick="closeArcanaSuitPicker()" class="btn btn-secondary text-xs">Cancel</button>
        </div>`;
    document.body.appendChild(overlay);
}

function closeArcanaSuitPicker() {
    document.getElementById('arcana-suit-picker-modal')?.remove();
}