// rendering_world.js
// Part 3 of 4 of the split Rendering System:
// Town Square & Districts, General Store / Black Market / Sell, Blacksmith,
// Sage's Tower, Enchanter, Witch's Coven (incl. Divine Transposition), Inn,
// Quest Board, Library, Barracks & Ally Management, Wilderness & Dungeons,
// Expedition Biome Map & Event Nodes, Post-Battle Menu, and On-Field Cooking UI.

// =============================================================================
// SECTION 1: TOWN SQUARE & DISTRICTS
// =============================================================================

function renderTownSquare() {
    if (!player) return;
    gameState.currentView = 'town';
    gameState.currentMap = null;
    gameState.currentNodeId = null;
    gameState.currentEncounterType = null;
    gameState.isDungeon = false;
    gameState.currentDungeon = null;

    updateRealTimePalette();
    updateStatsView();

    const showBetty = player.level >= 2 && !player.dialogueFlags?.bettyMet;
    const bettyPopup = $('#betty-encounter-popup');
    if (bettyPopup) {
        if (showBetty) {
            bettyPopup.innerHTML = `<p class="font-bold text-purple-300 text-sm">A nervous researcher waves at you from the corner...</p><p class="text-xs text-gray-400 mt-1">Click to speak with Betty.</p>`;
            bettyPopup.onclick = startBettyDialogue;
            bettyPopup.classList.remove('hidden');
        } else {
            bettyPopup.classList.add('hidden');
        }
    }

    const canAccessArcane = Boolean(
        player.unlocks?.sageTower || player.unlocks?.enchanter ||
        player.unlocks?.witchCoven || player.unlocks?.arcaneCasino ||
        player.inventory?.items?.['tower_key']
    );

    const bettyBtnHtml = player.dialogueFlags?.bettyMet
        ? `<button type="button" onclick="startBettyDialogue()" class="btn btn-secondary">Speak to Betty</button>`
        : '';

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `
        <div class="w-full max-w-2xl text-center">
            <h2 class="font-medieval text-4xl mb-2 title-glow">Town Square</h2>
            <p class="text-gray-400 italic mb-6">Snow drifts gently across the cobblestones of Cocytus's last frontier outpost.</p>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <button type="button" onclick="renderWildernessMenu()" class="btn btn-action py-4 text-xl md:col-span-2">⚔️ Venture into the Wilderness ⚔️</button>
                <button type="button" onclick="renderCommercialDistrict()" class="btn btn-primary py-3 text-lg">🏪 Commercial District</button>
                <button type="button" onclick="renderResidentialDistrict()" class="btn btn-primary py-3 text-lg">🏡 Residential Area</button>
                ${canAccessArcane
                    ? `<button type="button" onclick="renderArcaneQuarter()" class="btn btn-magic py-3 text-lg md:col-span-2">🔮 Arcane Quarter</button>`
                    : `<button type="button" class="btn btn-secondary py-3 text-lg md:col-span-2 opacity-60" disabled title="Find a Tower Key, Elemental Essence, or reach Level 10 to unlock">🔒 Arcane Quarter (Locked)</button>`}
            </div>

            ${bettyBtnHtml ? `<div class="flex justify-center">${bettyBtnHtml}</div>` : ''}
        </div>`;

    render(container);
    saveGame();
}

// Legacy alias preserved for older callers
const renderTown = renderTownSquare;

function renderCommercialDistrict() {
    gameState.currentView = 'commercial_district';
    updateRealTimePalette();

    const hasBlacksmith = Boolean(player.unlocks?.blacksmith || player.inventory?.items?.['blacksmith_key']);
    if (player.inventory?.items?.['blacksmith_key'] && !player.unlocks.blacksmith) {
        player.unlocks.blacksmith = true;
        addToLog("Your Blacksmith's Key unlocks the roaring forge in the Commercial District!", "text-yellow-300 font-bold");
    }

    const hasBlackMarket = Boolean(player.unlocks?.blackMarket || player.level >= 5);

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `
        <div class="w-full max-w-xl text-center">
            <h2 class="font-medieval text-3xl mb-2 title-glow">Commercial District</h2>
            <p class="text-gray-400 italic mb-6">Merchants hawk potions, steel, and whispered secrets beneath glowing braziers.</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                <button type="button" onclick="renderShop('store')" class="btn btn-primary py-3">🧪 General Store</button>
                <button type="button" onclick="renderSell()" class="btn btn-item py-3">💰 Sell Loot</button>
                ${hasBlacksmith
                    ? `<button type="button" onclick="renderBlacksmithMenu()" class="btn btn-action py-3">⚒️ Blacksmith</button>`
                    : `<button type="button" class="btn btn-secondary py-3 opacity-60" disabled>🔒 Blacksmith (Needs Key)</button>`}
                ${hasBlackMarket
                    ? `<button type="button" onclick="renderShop('black_market')" class="btn btn-magic py-3">🕶️ Black Market</button>`
                    : `<button type="button" class="btn btn-secondary py-3 opacity-60" disabled>🔒 Black Market (Lvl 5)</button>`}
            </div>
            <button type="button" onclick="renderTownSquare()" class="btn btn-secondary">Back to Town Square</button>
        </div>`;
    render(container);
}

function renderArcaneQuarter() {
    gameState.currentView = 'arcane_quarter';
    applyTheme('magic');

    if (player.inventory?.items?.['tower_key'] && !player.unlocks.sageTower) {
        player.unlocks.sageTower = true;
        addToLog("Your Tower Key resonates with the gate of the Sage's Tower!", "text-purple-300 font-bold");
    }

    const hasTower = Boolean(player.unlocks?.sageTower);
    const hasEnchanter = Boolean(player.unlocks?.enchanter);
    const hasWitch = Boolean(player.unlocks?.witchCoven);
    const hasCasino = Boolean(player.unlocks?.arcaneCasino || player.level >= 10);

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `
        <div class="w-full max-w-xl text-center">
            <h2 class="font-medieval text-3xl mb-2 title-glow">Arcane Quarter</h2>
            <p class="text-gray-400 italic mb-6">Floating lanterns illuminate spires of crystal, smoky cauldrons, and gilded dens of chance.</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                ${hasTower
                    ? `<button type="button" onclick="renderSageTowerMenu()" class="btn btn-magic py-3">📜 Sage's Tower</button>`
                    : `<button type="button" class="btn btn-secondary py-3 opacity-60" disabled>🔒 Sage's Tower (Needs Key)</button>`}
                ${hasEnchanter
                    ? `<button type="button" onclick="renderEnchanterMenu()" class="btn btn-primary py-3">✨ Enchantress</button>`
                    : `<button type="button" class="btn btn-secondary py-3 opacity-60" disabled>🔒 Enchantress (Lvl 7 + Essence)</button>`}
                ${hasWitch
                    ? `<button type="button" onclick="renderWitchsCoven()" class="btn btn-action py-3">🧙‍♀️ Witch's Coven</button>`
                    : `<button type="button" class="btn btn-secondary py-3 opacity-60" disabled>🔒 Witch's Coven (Lvl 10 + Heart)</button>`}
                ${hasCasino
                    ? `<button type="button" onclick="renderArcaneCasino()" class="btn btn-primary py-3 border-yellow-500 text-yellow-200">🃏 The Crooked Card</button>`
                    : `<button type="button" class="btn btn-secondary py-3 opacity-60" disabled>🔒 Arcane Casino (Lvl 10)</button>`}
            </div>
            <button type="button" onclick="renderTownSquare()" class="btn btn-secondary">Back to Town Square</button>
        </div>`;
    render(container);
}

function renderResidentialDistrict() {
    gameState.currentView = 'residential_district';
    updateRealTimePalette();

    const canBuildHouse = Boolean(player.unlocks?.houseAvailable || player.level >= 5 || player.house?.owned);
    const hasBarracks = Boolean(player.unlocks?.barracks || player.level >= BARRACKS_UNLOCK_LEVEL);

    const houseBtn = player.house?.owned
        ? `<button type="button" onclick="renderHouse()" class="btn btn-item py-3">🏠 Your House</button>`
        : (canBuildHouse
            ? `<button type="button" onclick="renderHouse()" class="btn btn-primary py-3">🏗️ Empty Plot (1000 G)</button>`
            : `<button type="button" class="btn btn-secondary py-3 opacity-60" disabled>🔒 Empty Plot (Lvl 5)</button>`);

    const barracksBtn = hasBarracks
        ? `<button type="button" onclick="renderBarracks()" class="btn btn-action py-3">🛡️ Town Barracks</button>`
        : `<button type="button" class="btn btn-secondary py-3 opacity-60" disabled>🔒 Town Barracks (Lvl ${BARRACKS_UNLOCK_LEVEL})</button>`;

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `
        <div class="w-full max-w-xl text-center">
            <h2 class="font-medieval text-3xl mb-2 title-glow">Residential Area</h2>
            <p class="text-gray-400 italic mb-6">Warm hearths, bulletin boards, and quiet archives welcome weary adventurers.</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                <button type="button" onclick="renderInn()" class="btn btn-primary py-3">🛏️ The Frostbite Inn</button>
                <button type="button" onclick="renderQuestBoard()" class="btn btn-primary py-3">📋 Quest Board</button>
                <button type="button" onclick="renderLibrary()" class="btn btn-magic py-3">📚 Town Library</button>
                ${houseBtn}
                <div class="sm:col-span-2">${barracksBtn}</div>
            </div>
            <button type="button" onclick="renderTownSquare()" class="btn btn-secondary">Back to Town Square</button>
        </div>`;
    render(container);
}

// =============================================================================
// SECTION 2: GENERAL STORE, BLACK MARKET & SELLING
// =============================================================================

function renderShop(shopType = 'store') {
    const isBlackMarket = shopType === 'black_market';
    gameState.currentView = isBlackMarket ? 'black_market' : 'shop';

    if (isBlackMarket && (!player.blackMarketStock?.seasonal || player.blackMarketStock.seasonal.length === 0)) {
        generateBlackMarketStock();
    }

    const baseCatalog = isBlackMarket
        ? { 'Seasonal Stock': player.blackMarketStock?.seasonal || [], ...BLACK_MARKET_INVENTORY }
        : SHOP_INVENTORY;

    const activeTab = isBlackMarket ? blackMarketActiveTab : shopActiveTab;
    const tabSetter = isBlackMarket ? 'setBlackMarketTab' : 'setShopTab';
    const categories = Object.keys(baseCatalog);

    const tabsHtml = `
        <div class="flex flex-wrap justify-center gap-1 mb-3">
            <button type="button" onclick="${tabSetter}('all')" class="btn ${activeTab === 'all' ? 'bg-yellow-600 border-yellow-800' : 'btn-secondary'} text-xs py-1 px-2">All</button>
            ${categories.map(cat => `<button type="button" onclick="${tabSetter}('${cat}')" class="btn ${activeTab === cat ? 'bg-yellow-600 border-yellow-800' : 'btn-secondary'} text-xs py-1 px-2">${cat}</button>`).join('')}
        </div>`;

    let listHtml = '';
    const displayCats = activeTab === 'all' ? categories : categories.filter(c => c === activeTab);

    displayCats.forEach(cat => {
        const items = (baseCatalog[cat] || []).filter(k => getItemDetails(k));
        if (items.length === 0) return;

        const isSeasonal = isBlackMarket && cat === 'Seasonal Stock';
        const seasonalMult = (isSeasonal && player.isSkillActive('underground_connections')) ? 0.80 : 1.0;

        listHtml += `<h4 class="font-bold text-yellow-300 text-xs uppercase tracking-wider mt-3 mb-1 border-b border-slate-700 pb-1">${cat}</h4>`;
        listHtml += items.map(key => {
            const details = getItemDetails(key);
            const price = window.calculateAdjustedPrice(key, seasonalMult);
            const canAfford = player.gold >= price;
            return `<div class="flex justify-between items-center p-2 bg-slate-800 rounded text-sm mb-1"
                         onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()" onclick="showTooltip('${key}', event)">
                <span>${details.name}</span>
                <div class="flex items-center gap-2">
                    <span class="text-yellow-300 font-bold text-xs">${price} G</span>
                    <button type="button" onclick="event.stopPropagation(); buyItem('${key}', '${shopType}', ${price})" class="btn btn-primary text-xs py-1 px-3" ${!canAfford ? 'disabled' : ''}>Buy</button>
                </div>
            </div>`;
        }).join('');
    });

    if (!listHtml) listHtml = `<p class="text-gray-400 text-center mt-6">Nothing in stock right now.</p>`;

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `
        <div class="w-full h-full flex flex-col">
            <h2 class="font-medieval text-3xl mb-2 text-center title-glow">${isBlackMarket ? 'Black Market' : 'General Store'}</h2>
            ${tabsHtml}
            <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-72">${listHtml}</div>
            <div class="text-center mt-3 flex justify-center gap-3">
                <button type="button" onclick="renderSell()" class="btn btn-item text-sm">Sell Items</button>
                <button type="button" onclick="renderCommercialDistrict()" class="btn btn-secondary text-sm">Back</button>
            </div>
        </div>`;
    render(container);
}

function renderSell() {
    gameState.currentView = 'sell';
    const tabs = [
        { key: 'consumables', label: 'Items' },
        { key: 'weapons', label: 'Weapons' },
        { key: 'catalysts', label: 'Catalysts' },
        { key: 'armor', label: 'Armor' },
        { key: 'shields', label: 'Shields' },
        { key: 'lures', label: 'Lures' }
    ];

    const tabsHtml = `<div class="flex flex-wrap justify-center gap-1 mb-3">` +
        tabs.map(t => `<button type="button" onclick="setSellTab('${t.key}')" class="btn ${sellActiveTab === t.key ? 'bg-yellow-600 border-yellow-800' : 'btn-secondary'} text-xs py-1 px-3">${t.label}</button>`).join('') +
        `</div>`;

    let listHtml = '';
    const cat = sellActiveTab === 'consumables' ? 'items' : sellActiveTab;

    if (cat === 'items' || cat === 'lures') {
        const entries = Object.keys(player.inventory[cat] || {})
            .filter(k => (player.inventory[cat][k] || 0) > 0 && getItemDetails(k)?.type !== 'key')
            .sort((a, b) => getItemDetails(a).name.localeCompare(getItemDetails(b).name));

        listHtml = entries.map(key => {
            const details = getItemDetails(key);
            const count = player.inventory[cat][key];
            const basePrice = details.sellPrice !== undefined ? details.sellPrice : Math.floor((details.price || 0) / 2);
            const isCrafted = (player.inventory.craftedCounts?.[key] || 0) > 0;
            const displayPrice = (isCrafted && player.inventory.craftedAvgValues?.[key])
                ? Math.floor(player.inventory.craftedAvgValues[key] * 1.5)
                : basePrice;

            return `<div class="flex justify-between items-center p-2 bg-slate-800 rounded text-sm mb-1"
                         onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
                <span>${details.name} (x${count})${isCrafted ? ' <span class="text-xs text-green-400">[Crafted]</span>' : ''}</span>
                <div class="flex items-center gap-2">
                    <span class="text-yellow-300 text-xs font-bold">${displayPrice} G</span>
                    <button type="button" onclick="sellItem('${cat}', '${key}', ${basePrice}, ${isCrafted})" class="btn btn-item text-xs py-1 px-3">Sell 1</button>
                </div>
            </div>`;
        }).join('');
    } else {
        const counts = {};
        (player.inventory[cat] || []).forEach(k => {
            const d = getItemDetails(k);
            if (d && d.price > 0) counts[k] = (counts[k] || 0) + 1;
        });

        const equippedKey =
            cat === 'weapons' ? findKeyByInstance(WEAPONS, player.equippedWeapon) :
            cat === 'catalysts' ? findKeyByInstance(CATALYSTS, player.equippedCatalyst) :
            cat === 'armor' ? findKeyByInstance(ARMOR, player.equippedArmor) :
            findKeyByInstance(SHIELDS, player.equippedShield);

        listHtml = Object.keys(counts).sort().map(key => {
            const details = getItemDetails(key);
            const sellableCount = counts[key] - (key === equippedKey ? 1 : 0);
            if (sellableCount <= 0) return '';
            const basePrice = Math.floor((details.price || 0) / 2);

            return `<div class="flex justify-between items-center p-2 bg-slate-800 rounded text-sm mb-1"
                         onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
                <span>${details.name} (x${sellableCount} unequipped)</span>
                <div class="flex items-center gap-2">
                    <span class="text-yellow-300 text-xs font-bold">${basePrice} G</span>
                    <button type="button" onclick="sellItem('${cat}', '${key}', ${basePrice}, false)" class="btn btn-item text-xs py-1 px-3">Sell 1</button>
                </div>
            </div>`;
        }).join('');
    }

    if (!listHtml) listHtml = `<p class="text-gray-400 text-center mt-6">Nothing sellable in this category.</p>`;

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `
        <div class="w-full h-full flex flex-col">
            <h2 class="font-medieval text-3xl mb-2 text-center title-glow">Sell Loot</h2>
            ${tabsHtml}
            <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-72">${listHtml}</div>
            <div class="text-center mt-3"><button type="button" onclick="renderCommercialDistrict()" class="btn btn-secondary">Back</button></div>
        </div>`;
    render(container);
}

// =============================================================================
// SECTION 3: BLACKSMITH, SAGE'S TOWER, ENCHANTER & WITCH'S COVEN
// =============================================================================

function renderBlacksmithMenu() {
    gameState.currentView = 'blacksmith';
    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `
        <div class="w-full max-w-md text-center">
            <h2 class="font-medieval text-3xl mb-2 title-glow">The Forge</h2>
            <p class="text-gray-400 italic mb-6">Sparks fly from the anvil as masterwork steel takes shape.</p>
            <div class="flex flex-col gap-3 mb-6">
                <button type="button" onclick="renderBlacksmithBuy()" class="btn btn-primary py-3">⚔️ Buy Arms & Armor</button>
                <button type="button" onclick="renderBlacksmithCraft()" class="btn btn-action py-3">⚒️ Commission Crafting</button>
            </div>
            <button type="button" onclick="renderCommercialDistrict()" class="btn btn-secondary">Back</button>
        </div>`;
    render(container);
}

function renderBlacksmithBuy() {
    gameState.currentView = 'blacksmith_buy';
    const cats = Object.keys(BLACKSMITH_INVENTORY);
    const active = blacksmithActiveTab === 'craft' ? 'all' : blacksmithActiveTab;

    const tabsHtml = `<div class="flex flex-wrap justify-center gap-1 mb-3">
        <button type="button" onclick="setBlacksmithTab('all')" class="btn ${active === 'all' ? 'bg-yellow-600 border-yellow-800' : 'btn-secondary'} text-xs py-1 px-2">All</button>
        ${cats.map(c => `<button type="button" onclick="setBlacksmithTab('${c}')" class="btn ${active === c ? 'bg-yellow-600 border-yellow-800' : 'btn-secondary'} text-xs py-1 px-2">${c}</button>`).join('')}
    </div>`;

    let listHtml = '';
    (active === 'all' ? cats : [active]).forEach(cat => {
        const items = (BLACKSMITH_INVENTORY[cat] || []).filter(k => getItemDetails(k));
        if (items.length === 0) return;
        listHtml += `<h4 class="font-bold text-yellow-300 text-xs uppercase mt-3 mb-1 border-b border-slate-700 pb-1">${cat}</h4>`;
        listHtml += items.map(key => {
            const details = getItemDetails(key);
            const price = window.calculateAdjustedPrice(key, 1.0);
            return `<div class="flex justify-between items-center p-2 bg-slate-800 rounded text-sm mb-1"
                         onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
                <span>${details.name}</span>
                <div class="flex items-center gap-2">
                    <span class="text-yellow-300 text-xs font-bold">${price} G</span>
                    <button type="button" onclick="buyItem('${key}', 'blacksmith', ${price})" class="btn btn-primary text-xs py-1 px-3" ${player.gold < price ? 'disabled' : ''}>Buy</button>
                </div>
            </div>`;
        }).join('');
    });

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-2 text-center title-glow">Blacksmith Shop</h2>
        ${tabsHtml}
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-72">${listHtml}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderBlacksmithMenu()" class="btn btn-secondary">Back</button></div>
    </div>`;
    render(container);
}

function renderBlacksmithCraft() {
    gameState.currentView = 'blacksmith_craft';
    const hasDiscount = player.isSkillActive('forge_economy');

    const recipesHtml = Object.entries(BLACKSMITH_RECIPES).map(([rKey, recipe]) => {
        if (recipe.requiredRecipe && !player.inventory.items?.[recipe.requiredRecipe]) return '';

        const outDetails = getItemDetails(recipe.output);
        if (!outDetails) return '';

        const craftCost = hasDiscount ? Math.floor(recipe.cost * 0.75) : recipe.cost;
        let canCraft = player.gold >= craftCost;

        const ingLines = Object.entries(recipe.ingredients).map(([ingKey, req]) => {
            const owned = typeof _countIngredientOwned === 'function' ? _countIngredientOwned(ingKey) : (player.inventory.items[ingKey] || 0);
            if (owned < req) canCraft = false;
            const color = owned >= req ? 'text-green-400' : 'text-red-400';
            return `<span class="${color}">${getItemDetails(ingKey)?.name || ingKey}: ${owned}/${req}</span>`;
        });

        let flexHtml = '';
        if (recipe.flexibleIngredient) {
            const equippedKey = findKeyByInstance(WEAPONS, player.equippedWeapon);
            const counts = {};
            (player.inventory.weapons || []).forEach(k => { counts[k] = (counts[k] || 0) + 1; });
            const eligible = Object.keys(counts).filter(k => {
                const available = counts[k] - (k === equippedKey ? 1 : 0);
                return available > 0 && recipe.flexibleIngredient.check(k);
            });
            if (eligible.length === 0) canCraft = false;
            flexHtml = `<div class="mt-2">
                <label class="text-xs text-yellow-300 block mb-1">${recipe.flexibleIngredient.description}:</label>
                <select id="flex-select-${rKey}" class="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs w-full text-white">
                    ${eligible.length > 0
                        ? eligible.map(k => `<option value="${k}">${WEAPONS[k].name}</option>`).join('')
                        : `<option value="">No eligible unequipped sword</option>`}
                </select>
            </div>`;
        }

        const yieldTag = recipe.yield && recipe.yield > 1 ? ` (x${recipe.yield})` : '';
        return `<div class="p-3 bg-slate-800 rounded-lg border border-slate-700 mb-2 text-left" onmouseover="showTooltip('${recipe.output}', event)" onmouseout="hideTooltip()">
            <div class="flex justify-between items-center mb-1">
                <span class="font-bold text-yellow-300">${outDetails.name}${yieldTag}</span>
                <button type="button" onclick="craftBlacksmithItem('${rKey}')" class="btn btn-action text-xs py-1 px-3" ${!canCraft ? 'disabled' : ''}>Forge (${craftCost} G)</button>
            </div>
            <div class="text-xs flex flex-wrap gap-x-3 gap-y-1">${ingLines.join(' • ')}</div>
            ${flexHtml}
        </div>`;
    }).filter(Boolean).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-2 text-center title-glow">Forge Crafting</h2>
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-80">${recipesHtml || '<p class="text-gray-400 text-center">No recipes available.</p>'}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderBlacksmithMenu()" class="btn btn-secondary">Back</button></div>
    </div>`;
    render(container);
}

// --- Sage's Tower ---
function renderSageTowerMenu() {
    gameState.currentView = 'sage_tower_menu';
    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `
        <div class="w-full max-w-md text-center">
            <h2 class="font-medieval text-3xl mb-2 title-glow">Sage's Tower</h2>
            <p class="text-gray-400 italic mb-6">Tomes float lazily between crystalline shelves humming with arcane resonance.</p>
            <div class="flex flex-col gap-3 mb-6">
                <button type="button" onclick="renderSageTowerTrain()" class="btn btn-magic py-3">📖 Learn & Upgrade Spells</button>
                <button type="button" onclick="renderSageTowerBuy()" class="btn btn-primary py-3">🔮 Buy Catalysts & Dust</button>
                <button type="button" onclick="renderSageTowerCraft()" class="btn btn-action py-3">✨ Craft Legendary Staves</button>
            </div>
            <button type="button" onclick="renderArcaneQuarter()" class="btn btn-secondary">Back</button>
        </div>`;
    render(container);
}

function renderSageTowerTrain() {
    gameState.currentView = 'sage_tower_train';
    const learnableKeys = Object.keys(SPELLS).filter(k => !SPELLS[k].tomeOnly);

    const listHtml = learnableKeys.map(key => {
        const tree = SPELLS[key];
        const owned = player.spells[key];
        const tier = owned ? owned.tier : 0;
        const isMax = tier >= tree.tiers.length;
        const displayTier = isMax ? tree.tiers[tree.tiers.length - 1] : tree.tiers[Math.max(0, tier - 1)];

        let actionHtml = '';
        let reqHtml = '';

        if (!owned) {
            const cost = tree.learnCost || 250;
            actionHtml = `<button type="button" onclick="upgradeSpell('${key}')" class="btn btn-magic text-xs py-1 px-3" ${player.gold < cost ? 'disabled' : ''}>Learn (${cost} G)</button>`;
        } else if (isMax) {
            actionHtml = `<span class="text-xs text-green-400 font-bold uppercase">Mastered</span>`;
        } else {
            const curData = tree.tiers[tier - 1];
            const nextData = tree.tiers[tier];
            const essences = curData.upgradeEssences || {};
            let canAfford = player.gold >= curData.upgradeCost;
            const essStrings = Object.entries(essences).map(([ek, req]) => {
                const have = player.inventory.items[ek] || 0;
                if (have < req) canAfford = false;
                return `<span class="${have >= req ? 'text-green-400' : 'text-red-400'}">${getItemDetails(ek)?.name || ek}: ${have}/${req}</span>`;
            });
            reqHtml = `<div class="text-xs text-gray-400 mt-1">Next: <span class="text-purple-300">${nextData.name}</span> — ${essStrings.join(', ')}</div>`;
            actionHtml = `<button type="button" onclick="upgradeSpell('${key}')" class="btn btn-primary text-xs py-1 px-3" ${!canAfford ? 'disabled' : ''}>Upgrade (${curData.upgradeCost} G)</button>`;
        }

        return `<div class="p-3 bg-slate-800 rounded-lg border border-slate-700 mb-2 text-left" onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
            <div class="flex justify-between items-center">
                <div>
                    <span class="font-bold text-purple-300">${displayTier.name}</span>
                    <span class="text-xs text-gray-400 ml-2">${capitalize(tree.element)} / ${tree.type.toUpperCase()} ${owned ? `(Tier ${tier})` : '(Unlearned)'}</span>
                </div>
                ${actionHtml}
            </div>
            ${reqHtml}
        </div>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-2 text-center title-glow">Arcane Training</h2>
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-80">${listHtml}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderSageTowerMenu()" class="btn btn-secondary">Back</button></div>
    </div>`;
    render(container);
}

function renderSageTowerBuy() {
    gameState.currentView = 'sage_tower_buy';
    const allItems = [...(MAGIC_SHOP_INVENTORY.Catalysts || []), ...(MAGIC_SHOP_INVENTORY.Consumables || [])].filter(k => getItemDetails(k));

    const listHtml = allItems.map(key => {
        const details = getItemDetails(key);
        const price = window.calculateAdjustedPrice(key, 1.0);
        return `<div class="flex justify-between items-center p-2 bg-slate-800 rounded text-sm mb-1" onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
            <span>${details.name}</span>
            <div class="flex items-center gap-2">
                <span class="text-yellow-300 text-xs font-bold">${price} G</span>
                <button type="button" onclick="buyItem('${key}', 'sage_tower', ${price})" class="btn btn-magic text-xs py-1 px-3" ${player.gold < price ? 'disabled' : ''}>Buy</button>
            </div>
        </div>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-2 text-center title-glow">Arcane Emporium</h2>
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-80">${listHtml}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderSageTowerMenu()" class="btn btn-secondary">Back</button></div>
    </div>`;
    render(container);
}

function renderSageTowerCraft() {
    gameState.currentView = 'sage_tower_craft';
    const hasDiscount = player.isSkillActive('resonant_synthesis');

    const html = Object.entries(MAGIC_SHOP_RECIPES).map(([rKey, recipe]) => {
        const outDetails = getItemDetails(recipe.output);
        if (!outDetails) return '';
        const cost = hasDiscount ? Math.floor(recipe.cost * 0.75) : recipe.cost;
        let canCraft = player.gold >= cost;

        const ingHtml = Object.entries(recipe.ingredients).map(([k, req]) => {
            const have = player.inventory.items[k] || 0;
            if (have < req) canCraft = false;
            return `<span class="${have >= req ? 'text-green-400' : 'text-red-400'}">${getItemDetails(k)?.name || k}: ${have}/${req}</span>`;
        }).join(' • ');

        return `<div class="p-3 bg-slate-800 rounded-lg border border-slate-700 mb-2 text-left" onmouseover="showTooltip('${recipe.output}', event)" onmouseout="hideTooltip()">
            <div class="flex justify-between items-center mb-1">
                <span class="font-bold text-purple-300">${outDetails.name}</span>
                <button type="button" onclick="craftGear('${rKey}', 'magic')" class="btn btn-magic text-xs py-1 px-3" ${!canCraft ? 'disabled' : ''}>Craft (${cost} G)</button>
            </div>
            <div class="text-xs">${ingHtml}</div>
        </div>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-2 text-center title-glow">Staff Synthesis</h2>
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-80">${html}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderSageTowerMenu()" class="btn btn-secondary">Back</button></div>
    </div>`;
    render(container);
}

// --- Enchanter ---
function renderEnchanterMenu() {
    gameState.currentView = 'enchanter_menu';
    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `
        <div class="w-full max-w-md text-center">
            <h2 class="font-medieval text-3xl mb-2 title-glow">The Enchantress</h2>
            <p class="text-gray-400 italic mb-6">Elemental runes dance along her fingers, ready to bind raw essence to your steel.</p>
            <div class="flex flex-col gap-3 mb-6">
                <button type="button" onclick="renderEnchanterEnchant('fire')" class="btn btn-magic py-3">✨ Infuse Equipped Gear</button>
                <button type="button" onclick="renderEnchanterShop()" class="btn btn-primary py-3">💎 Buy Essences & Oils</button>
            </div>
            <button type="button" onclick="renderArcaneQuarter()" class="btn btn-secondary">Back</button>
        </div>`;
    render(container);
}

function renderEnchanterShop() {
    gameState.currentView = 'enchanter_shop';
    const cats = Object.keys(ENCHANTER_INVENTORY);
    let listHtml = '';

    cats.forEach(cat => {
        listHtml += `<h4 class="font-bold text-yellow-300 text-xs uppercase mt-3 mb-1 border-b border-slate-700 pb-1">${cat}</h4>`;
        listHtml += (ENCHANTER_INVENTORY[cat] || []).map(key => {
            const details = getItemDetails(key);
            if (!details) return '';
            const price = window.calculateAdjustedPrice(key, 1.0);
            return `<div class="flex justify-between items-center p-2 bg-slate-800 rounded text-sm mb-1" onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
                <span>${details.name}</span>
                <div class="flex items-center gap-2">
                    <span class="text-yellow-300 text-xs font-bold">${price} G</span>
                    <button type="button" onclick="buyItem('${key}', 'enchanter', ${price}); renderEnchanterShop();" class="btn btn-primary text-xs py-1 px-3" ${player.gold < price ? 'disabled' : ''}>Buy</button>
                </div>
            </div>`;
        }).join('');
    });

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-2 text-center title-glow">Essence Emporium</h2>
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-80">${listHtml}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderEnchanterMenu()" class="btn btn-secondary">Back</button></div>
    </div>`;
    render(container);
}

function renderEnchanterEnchant(selectedElement = 'fire') {
    gameState.currentView = 'enchanter_enchant';
    const elemList = ['fire', 'water', 'earth', 'wind', 'lightning', 'nature', 'light', 'void'];
    const essenceKey = `${selectedElement}_essence`;
    const ownedEssences = player.inventory.items[essenceKey] || 0;

    const elemButtons = elemList.map(el =>
        `<button type="button" onclick="renderEnchanterEnchant('${el}')" class="btn ${selectedElement === el ? 'bg-yellow-600 border-yellow-800' : 'btn-secondary'} text-xs py-1 px-2">${capitalize(el)}</button>`
    ).join('');

    const slots = [
        { type: 'weapon', label: 'Weapon', gear: player.equippedWeapon, current: player.weaponElement },
        { type: 'armor',  label: 'Armor',  gear: player.equippedArmor,  current: player.armorElement },
        { type: 'shield', label: 'Shield', gear: player.equippedShield, current: player.shieldElement }
    ];

    const slotCards = slots.map(s => {
        const valid = s.gear && s.gear.rarity && s.gear.rarity !== 'Broken';
        const cost = valid ? ENCHANTING_COSTS[s.gear.rarity] : null;
        const canInfuse = Boolean(valid && cost && s.current !== selectedElement && player.gold >= cost.gold && ownedEssences >= cost.essence);

        return `<div class="p-3 bg-slate-800 rounded-lg border border-slate-700 flex justify-between items-center text-left mb-2">
            <div>
                <p class="font-bold text-yellow-300">${s.label}: ${s.gear?.name || 'None'}</p>
                <p class="text-xs text-gray-400">Current Infusion: <span class="text-cyan-300 font-bold">${capitalize(s.current || 'none')}</span></p>
                ${cost ? `<p class="text-xs text-gray-300 mt-1">Cost: ${cost.gold} G & ${cost.essence}x ${capitalize(selectedElement)} Essence</p>` : `<p class="text-xs text-red-400 mt-1">Cannot infuse Broken/None gear.</p>`}
            </div>
            <button type="button" onclick="enchantItem('${s.type}', '${selectedElement}')" class="btn btn-magic text-xs py-1 px-3" ${!canInfuse ? 'disabled' : ''}>Infuse</button>
        </div>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-2 text-center title-glow">Elemental Infusion</h2>
        <div class="flex flex-wrap justify-center gap-1 mb-2">${elemButtons}</div>
        <p class="text-center text-xs text-cyan-300 mb-3">Owned ${capitalize(selectedElement)} Essence: <span class="font-bold">${ownedEssences}</span></p>
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2">${slotCards}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderEnchanterMenu()" class="btn btn-secondary">Back</button></div>
    </div>`;
    render(container);
}

// --- Witch's Coven ---
function renderWitchsCoven(tab = 'transmute') {
    gameState.currentView = 'witchs_coven';
    const hearts = player.inventory.items['undying_heart'] || 0;

    const tabs = [
        { key: 'transmute', label: 'Transmute' },
        { key: 'brew', label: 'Brew' },
        { key: 'transpose', label: 'Divine Transposition' },
        { key: 'rebirth', label: 'Rebirth' },
        { key: 'reset_skills', label: 'Reset Skills' }
    ];

    const tabsHtml = `<div class="flex flex-wrap justify-center gap-1 mb-3">` +
        tabs.map(t => `<button type="button" onclick="renderWitchsCoven('${t.key}')" class="btn ${tab === t.key ? 'bg-purple-700 border-purple-900' : 'btn-secondary'} text-xs py-1 px-2">${t.label}</button>`).join('') +
        `</div>`;

    let bodyHtml = '';

    if (tab === 'transmute' || tab === 'brew') {
        const isBrew = tab === 'brew';
        const discountSkill = isBrew ? 'apothecary_wisdom' : 'resonant_synthesis';
        const hasDiscount = player.isSkillActive(discountSkill);

        bodyHtml = Object.entries(WITCH_COVEN_RECIPES)
            .filter(([, r]) => isBrew ? r.hearts !== undefined : r.hearts === undefined)
            .map(([rKey, recipe]) => {
                const out = getItemDetails(recipe.output);
                const cost = hasDiscount ? Math.floor(recipe.cost * 0.75) : recipe.cost;
                let canDo = player.gold >= cost && (!isBrew || hearts >= recipe.hearts);

                const ings = Object.entries(recipe.ingredients).map(([k, req]) => {
                    const have = player.inventory.items[k] || 0;
                    if (have < req) canDo = false;
                    return `<span class="${have >= req ? 'text-green-400' : 'text-red-400'}">${getItemDetails(k)?.name || k}: ${have}/${req}</span>`;
                }).join(' • ');

                const fn = isBrew ? 'brewWitchPotion' : 'transmuteWitchItem';
                return `<div class="p-2 bg-slate-800 rounded border border-slate-700 mb-2 text-left" onmouseover="showTooltip('${recipe.output}', event)" onmouseout="hideTooltip()">
                    <div class="flex justify-between items-center">
                        <span class="font-bold text-purple-300 text-sm">${out?.name || recipe.output}</span>
                        <button type="button" onclick="${fn}('${rKey}')" class="btn btn-magic text-xs py-1 px-3" ${!canDo ? 'disabled' : ''}>${isBrew ? 'Brew' : 'Transmute'} (${cost} G)</button>
                    </div>
                    <div class="text-xs mt-1">${ings}</div>
                </div>`;
            }).join('');
    } else if (tab === 'transpose') {
        bodyHtml = `<p class="text-xs text-gray-400 italic mb-3 text-center">Extract legendary weapons and lost grimoires from the souls of fallen deities.</p>` +
            Object.entries(TRANSPOSITION_RECIPES).map(([rKey, recipe]) => {
                const out = getItemDetails(recipe.output);
                let canDo = player.gold >= recipe.cost;
                const ings = Object.entries(recipe.ingredients).map(([k, req]) => {
                    const have = player.inventory.items[k] || 0;
                    if (have < req) canDo = false;
                    return `<span class="${have >= req ? 'text-green-400' : 'text-red-400'}">${getItemDetails(k)?.name || k}: ${have}/${req}</span>`;
                }).join(' • ');

                return `<div class="p-3 bg-slate-800 rounded border border-yellow-600/50 mb-2 text-left" onmouseover="showTooltip('${recipe.output}', event)" onmouseout="hideTooltip()">
                    <div class="flex justify-between items-center">
                        <span class="font-bold text-yellow-300">${out?.name || recipe.output}</span>
                        <button type="button" onclick="transposeSoul('${rKey}')" class="btn btn-primary text-xs py-1 px-3" ${!canDo ? 'disabled' : ''}>Transpose</button>
                    </div>
                    <div class="text-xs mt-1">${ings}</div>
                </div>`;
            }).join('');
    } else if (tab === 'rebirth') {
        const s = WITCH_COVEN_SERVICES;
        bodyHtml = `
            <div class="space-y-3 text-left">
                <div class="p-3 bg-slate-800 rounded border border-slate-700 flex justify-between items-center">
                    <div>
                        <p class="font-bold text-yellow-300">Reset Stat Points</p>
                        <p class="text-xs text-gray-400">Cost: ${s.resetStats.gold} G, ${s.resetStats.hearts} Undying Hearts</p>
                    </div>
                    <button type="button" onclick="resetStatsCoven()" class="btn btn-action text-xs py-1 px-3" ${player.gold < s.resetStats.gold || hearts < s.resetStats.hearts ? 'disabled' : ''}>Reset Stats</button>
                </div>
                <div class="p-3 bg-slate-800 rounded border border-slate-700">
                    <p class="font-bold text-purple-300 mb-1">Change Race (${s.changeRace.gold} G, ${s.changeRace.hearts} Hearts)</p>
                    <div class="flex gap-2 items-center">
                        <select id="race-change-select" onchange="document.getElementById('race-change-select-affinity').classList.toggle('hidden', this.value !== 'Elementals')" class="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs flex-grow text-white">
                            ${Object.keys(RACES).map(r => `<option value="${r}" ${player.race === r ? 'selected' : ''}>${r}</option>`).join('')}
                        </select>
                        <select id="race-change-select-affinity" class="${player.race === 'Elementals' ? '' : 'hidden'} bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-white">
                            ${Object.keys(ELEMENTS).filter(e => e !== 'none' && e !== 'healing').map(e => `<option value="${e}">${capitalize(e)}</option>`).join('')}
                        </select>
                        <button type="button" onclick="changeCharacterAspect('race', document.getElementById('race-change-select').value)" class="btn btn-magic text-xs py-1 px-3" ${player.gold < s.changeRace.gold || hearts < s.changeRace.hearts ? 'disabled' : ''}>Reborn</button>
                    </div>
                </div>
                <div class="p-3 bg-slate-800 rounded border border-slate-700">
                    <p class="font-bold text-purple-300 mb-1">Change Class (${s.changeClass.gold} G, ${s.changeClass.hearts} Hearts)</p>
                    <div class="flex gap-2">
                        <select id="class-change-select" class="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs flex-grow text-white">
                            ${Object.entries(CLASSES).map(([k, c]) => `<option value="${k}" ${player._classKey === k ? 'selected' : ''}>${c.name}</option>`).join('')}
                        </select>
                        <button type="button" onclick="changeCharacterAspect('class', document.getElementById('class-change-select').value)" class="btn btn-magic text-xs py-1 px-3" ${player.gold < s.changeClass.gold || hearts < s.changeClass.hearts ? 'disabled' : ''}>Reclass</button>
                    </div>
                </div>
                <div class="p-3 bg-slate-800 rounded border border-slate-700">
                    <p class="font-bold text-purple-300 mb-1">Change Background (${s.changeBackground.gold} G, ${s.changeBackground.hearts} Hearts)</p>
                    <div class="flex gap-2">
                        <select id="bg-change-select" class="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs flex-grow text-white">
                            ${Object.entries(BACKGROUNDS).map(([k, b]) => `<option value="${k}" ${player.backgroundKey === k ? 'selected' : ''}>${b.name}</option>`).join('')}
                        </select>
                        <button type="button" onclick="changeCharacterAspect('background', document.getElementById('bg-change-select').value)" class="btn btn-magic text-xs py-1 px-3" ${player.gold < s.changeBackground.gold || hearts < s.changeBackground.hearts ? 'disabled' : ''}>Rewrite</button>
                    </div>
                </div>
            </div>`;
    } else if (tab === 'reset_skills') {
        let spentMastery = 0;
        (player.unlockedSkills || []).forEach(id => {
            if (SKILL_TREE[id]?.costType === 'mastery' && id !== 'the_root') spentMastery++;
        });
        const srv = WITCH_COVEN_SERVICES.resetSkills;
        const totalGold = srv.base.gold + (spentMastery * srv.perMastery.gold);
        const totalHearts = srv.base.hearts + (spentMastery * srv.perMastery.hearts);

        bodyHtml = `<div class="p-4 bg-slate-800 rounded-lg border border-purple-700 text-center">
            <h3 class="font-bold text-xl text-purple-300 mb-2">Unravel the Constellation</h3>
            <p class="text-sm text-gray-300 mb-4">Refunds all spent Skill Points and Mastery Points, resetting your tree to The First Breath.</p>
            <p class="text-sm font-bold text-yellow-300 mb-4">Cost: ${totalGold} G & ${totalHearts} Undying Hearts</p>
            <button type="button" onclick="resetSkillsCoven()" class="btn btn-action px-6 py-2" ${player.gold < totalGold || hearts < totalHearts ? 'disabled' : ''}>Reset Skill Tree</button>
        </div>`;
    }

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-1 text-center title-glow">Witch's Coven</h2>
        <p class="text-center text-xs text-purple-300 mb-2">Undying Hearts Owned: <span class="font-bold">${hearts}</span></p>
        ${tabsHtml}
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-72">${bodyHtml}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderArcaneQuarter()" class="btn btn-secondary">Back</button></div>
    </div>`;
    render(container);
}

// =============================================================================
// SECTION 4: INN, QUEST BOARD, LIBRARY & BARRACKS
// =============================================================================

function renderInn() {
    gameState.currentView = 'inn';
    const cost = Math.max(10, player.level * 10);

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `
        <div class="w-full max-w-md text-center">
            <h2 class="font-medieval text-3xl mb-2 title-glow">The Frostbite Inn</h2>
            <p class="text-gray-400 italic mb-6">A crackling hearth and a soft bed restore HP, MP, and refresh daily town offerings.</p>
            <div class="flex flex-col gap-3 mb-6">
                <button type="button" onclick="restAtInn(${cost})" class="btn btn-item py-3" ${player.gold < cost ? 'disabled' : ''}>🛏️ Rest for the Night (${cost} G)</button>
                <button type="button" onclick="restAtInn(0)" class="btn btn-secondary py-2 text-sm">Rest on the Floor (Free)</button>
            </div>
            <button type="button" onclick="renderResidentialDistrict()" class="btn btn-primary">Back</button>
        </div>`;
    render(container);
}

function renderQuestBoard() {
    gameState.currentView = 'quest_board';
    let bodyHtml = '';

    if (player.activeQuest) {
        const q = getQuestDetails(player.activeQuest);
        const progress = player.questProgress || 0;
        const canComplete = q && progress >= q.required;
        const cancelFee = Math.max(50, (q?.tier || 1) * 25);

        bodyHtml = q ? `<div class="p-4 bg-slate-800 rounded-lg border border-amber-500 text-left mb-4">
            <h3 class="font-bold text-xl text-amber-300 mb-1">Active Quest: ${q.title}</h3>
            <p class="text-sm text-gray-300 mb-3">${q.description}</p>
            <p class="text-sm font-bold text-yellow-300 mb-2">Progress: ${progress} / ${q.required}</p>
            <p class="text-xs text-gray-400 mb-4">Reward: ${q.reward.xp} XP, ${q.reward.gold} G</p>
            <div class="flex gap-3">
                <button type="button" onclick="completeQuest()" class="btn btn-item text-sm" ${!canComplete ? 'disabled' : ''}>Turn In Quest</button>
                <button type="button" onclick="cancelQuest()" class="btn btn-action text-sm" ${player.gold < cancelFee ? 'disabled' : ''}>Abandon (${cancelFee} G)</button>
            </div>
        </div>` : '';
    } else {
        const eligible = Object.entries(QUESTS).filter(([k, q]) =>
            q.tier <= (player.playerTier || 1) && !(player.questsTakenToday || []).includes(k)
        );
        bodyHtml = eligible.length === 0
            ? `<p class="text-gray-400 text-center mt-6">No new contracts available today. Rest at the Inn or your House to refresh.</p>`
            : eligible.map(([key, q]) => {
                const cat = q.type || 'extermination';
                return `<div class="p-3 bg-slate-800 rounded-lg border border-slate-700 mb-2 text-left flex justify-between items-center gap-3">
                    <div>
                        <p class="font-bold text-amber-300">${q.title} <span class="text-xs text-gray-400 font-normal">(Tier ${q.tier} ${capitalize(cat)})</span></p>
                        <p class="text-xs text-gray-300">${q.description}</p>
                        <p class="text-xs text-yellow-300 mt-1">Reward: ${q.reward.xp} XP • ${q.reward.gold} G</p>
                    </div>
                    <button type="button" onclick="acceptQuest('${cat}', '${key}')" class="btn btn-primary text-xs py-1 px-3 flex-shrink-0">Accept</button>
                </div>`;
            }).join('');
    }

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-3 text-center title-glow">Town Quest Board</h2>
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-80">${bodyHtml}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderResidentialDistrict()" class="btn btn-secondary">Back</button></div>
    </div>`;
    render(container);
}

function renderLibrary(selectedBookKey = null) {
    gameState.currentView = 'library';

    if (selectedBookKey && LIBRARY_BOOKS[selectedBookKey]) {
        const book = LIBRARY_BOOKS[selectedBookKey];
        let chaptersHtml = (book.chapters || []).map(ch => `
            <div class="mb-4 pb-3 border-b border-slate-700">
                <h3 class="font-bold text-lg text-yellow-300 mb-2">${ch.title}</h3>
                <div class="text-sm text-gray-300 leading-relaxed">${ch.content}</div>
            </div>`).join('');

        if (book.isDynamic) {
            if (book.recipeType === 'cooking') {
                const known = player.knownCookingRecipes || [];
                chaptersHtml += known.length === 0
                    ? `<p class="text-gray-400 italic text-sm">No cooking recipes recorded yet.</p>`
                    : known.filter(k => COOKING_RECIPES[k]).map(k => `
                        <div class="mb-4 pb-3 border-b border-slate-700">
                            <h3 class="font-bold text-lg text-amber-300 mb-1">${COOKING_RECIPES[k].name}</h3>
                            <div class="text-sm text-gray-300">${COOKING_RECIPES[k].library_description || COOKING_RECIPES[k].description}</div>
                        </div>`).join('');
            } else if (book.recipeType === 'alchemy') {
                const isGreaseBook = selectedBookKey === 'home_grease_recipes';
                const known = (player.knownAlchemyRecipes || []).filter(k => {
                    const r = ALCHEMY_RECIPES[k];
                    if (!r || r.tier !== book.tier) return false;
                    return isGreaseBook ? r.author === 'Nathalie' : r.author !== 'Nathalie';
                });
                chaptersHtml += known.length === 0
                    ? `<p class="text-gray-400 italic text-sm">No formulations of this volume recorded yet.</p>`
                    : known.map(k => {
                        const r = ALCHEMY_RECIPES[k];
                        const name = getItemDetails(r.output)?.name || k;
                        return `<div class="mb-4 pb-3 border-b border-slate-700">
                            <h3 class="font-bold text-lg text-cyan-300 mb-1">${name}</h3>
                            <div class="text-sm text-gray-300">${r.library_description || ''}</div>
                        </div>`;
                    }).join('');
            } else if (book.recipeType === 'clues') {
                const clues = ['ripped_paper_1', 'ripped_paper_2', 'ripped_paper_3', 'ripped_paper_4', 'ripped_paper_5']
                    .filter(k => (player.inventory.items?.[k] || 0) > 0);
                chaptersHtml += clues.length === 0
                    ? `<p class="text-gray-400 italic text-sm">You haven't found any mysterious scraps yet.</p>`
                    : `<div class="flex flex-wrap gap-2 mt-2">${clues.map(k => `<span class="px-3 py-1 bg-slate-900 border border-purple-500 rounded text-purple-200 font-bold">${ITEMS[k].name}</span>`).join('')}</div>`;
            }
        }

        const container = document.createElement('div');
        container.className = 'w-full h-full flex flex-col';
        container.innerHTML = `<div class="w-full h-full flex flex-col text-left">
            <h2 class="font-medieval text-2xl text-center text-yellow-300 mb-1">${book.title}</h2>
            <p class="text-xs text-gray-400 text-center mb-3">By ${book.author}</p>
            <div class="flex-grow overflow-y-auto inventory-scrollbar bg-slate-800/80 p-4 rounded-lg border border-slate-700 h-72">${chaptersHtml}</div>
            <div class="text-center mt-3"><button type="button" onclick="renderLibrary()" class="btn btn-primary">Back to Shelves</button></div>
        </div>`;
        render(container);
        return;
    }

    const booksHtml = Object.entries(LIBRARY_BOOKS).map(([key, book]) => `
        <button type="button" onclick="renderLibrary('${key}')" class="p-3 bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-600 text-left transition-all">
            <p class="font-bold text-yellow-300">📕 ${book.title}</p>
            <p class="text-xs text-gray-400">Author: ${book.author}</p>
        </button>`).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-3 text-center title-glow">Town Library</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-grow overflow-y-auto inventory-scrollbar pr-2">${booksHtml}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderResidentialDistrict()" class="btn btn-secondary">Back</button></div>
    </div>`;
    render(container);
}

// --- Town Barracks & NPC Ally Management ---
function renderBarracks() {
    gameState.currentView = 'barracks';
    let bodyHtml = '';

    if (player.npcAlly) {
        const ally = player.npcAlly;
        const payDue = player.encountersSinceLastPay >= 5;
        const salary = Math.max(100, ally.level * 50);

        bodyHtml = `<div class="p-4 bg-slate-800 rounded-lg border border-blue-500 text-left mb-4">
            <div class="flex justify-between items-center mb-2">
                <div>
                    <h3 class="font-bold text-xl text-blue-300">${getNpcAllyEmoji(ally)} ${ally.name} ${ally.isGhost ? '<span class="text-xs text-purple-300">[Ghost Hero]</span>' : ''}</h3>
                    <p class="text-xs text-gray-400">Lvl ${ally.level} ${ally.race} ${ally.class} (${ally.background || 'Mercenary'})</p>
                </div>
                <span class="text-xs font-bold ${ally.isResting ? 'text-yellow-300' : 'text-green-400'}">${ally.isResting ? 'Resting' : 'Active'}</span>
            </div>
            <div class="grid grid-cols-2 gap-2 text-xs bg-slate-900/70 p-2 rounded mb-3">
                <span>HP: ${ally.hp}/${ally.maxHp}</span>
                <span>MP: ${ally.mp}/${ally.maxMp}</span>
                <span>Weapon: ${ally.equippedWeapon?.name || 'Fists'}</span>
                <span>Armor: ${ally.equippedArmor?.name || 'None'}</span>
            </div>
            <p class="text-xs ${payDue ? 'text-red-400 font-bold' : 'text-gray-400'} mb-3">
                ${payDue ? `Salary Due (${salary} G)! ${ally.name} will not fight until paid.` : `Expeditions until next salary (${salary} G): ${Math.max(0, 5 - player.encountersSinceLastPay)}`}
            </p>
            <div class="flex flex-wrap gap-2">
                ${payDue ? `<button type="button" onclick="payAllySalary()" class="btn btn-item text-xs" ${player.gold < salary ? 'disabled' : ''}>Pay Salary (${salary} G)</button>` : ''}
                <button type="button" onclick="renderNpcInventory()" class="btn btn-primary text-xs">Manage Gear & Bag</button>
                <button type="button" onclick="renderNpcSpellTraining()" class="btn btn-magic text-xs">Train Spells</button>
                <button type="button" onclick="toggleAllyRest()" class="btn btn-secondary text-xs">${ally.isResting ? 'Call to Active Duty' : 'Bench at Barracks'}</button>
                <button type="button" onclick="dismissAlly()" class="btn btn-action text-xs">Dismiss</button>
            </div>
        </div>`;
    } else {
        const hireCost = Math.max(250, player.level * 100);
        const roster = player.barracksRoster || [];
        bodyHtml = roster.length === 0
            ? `<p class="text-gray-400 text-center mt-6">No recruits available today. Rest at the Inn to refresh the roster.</p>`
            : roster.map((r, idx) => `
                <div class="p-3 bg-slate-800 rounded-lg border border-slate-700 mb-2 flex justify-between items-center text-left">
                    <div>
                        <p class="font-bold text-yellow-300">${r.name} ${r.isGhost ? '<span class="text-xs text-purple-300">[Ghost Hero]</span>' : ''}</p>
                        <p class="text-xs text-gray-400">${r.raceKey} • ${CLASSES[r.classKey]?.name || r.classKey} • ${r.backgroundName || 'Mercenary'}</p>
                    </div>
                    <button type="button" onclick="recruitAlly(${idx})" class="btn btn-primary text-xs py-1 px-3" ${player.gold < hireCost ? 'disabled' : ''}>Hire (${hireCost} G)</button>
                </div>`).join('');
    }

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-3 text-center title-glow">Town Barracks</h2>
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-80">${bodyHtml}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderResidentialDistrict()" class="btn btn-secondary">Back</button></div>
    </div>`;
    render(container);
}

function renderNpcInventory() {
    if (!player.npcAlly) { renderBarracks(); return; }
    gameState.currentView = 'npc_inventory';
    const ally = player.npcAlly;

    const equippedHtml = [
        { type: 'weapon', label: 'Weapon', item: ally.equippedWeapon, def: 'Fists' },
        { type: 'catalyst', label: 'Catalyst', item: ally.equippedCatalyst, def: 'None' },
        { type: 'armor', label: 'Armor', item: ally.equippedArmor, def: 'Traveler’s Armor' },
        { type: 'shield', label: 'Shield', item: ally.equippedShield, def: 'None' }
    ].map(slot => `
        <div class="flex justify-between items-center p-2 bg-slate-800 rounded text-xs mb-1">
            <span><strong>${slot.label}:</strong> ${slot.item?.name || slot.def}</span>
            ${slot.item && slot.item.name !== slot.def ? `<button type="button" onclick="unequipAllyGearToPlayer('${slot.type}')" class="btn btn-action text-[10px] py-0.5 px-2">Unequip</button>` : ''}
        </div>`).join('');

    const allyBagHtml = Object.entries(ally.inventory.items || {}).map(([k, qty]) => `
        <div class="flex justify-between items-center p-1.5 bg-slate-800 rounded text-xs mb-1">
            <span>${getItemDetails(k)?.name || k} (x${qty})</span>
            <button type="button" onclick="takeConsumableFromAlly('${k}')" class="btn btn-secondary text-[10px] py-0.5 px-2">Take</button>
        </div>`).join('') || '<p class="text-xs text-gray-500 italic">Empty pouch.</p>';

    // Transferable player consumables & unequipped gear
    const potKeys = Object.keys(player.inventory.items || {}).filter(k =>
        (player.inventory.items[k] || 0) > 0 && ['healing', 'mana_restore', 'buff'].includes(ITEMS[k]?.type)
    );
    const givePotsHtml = potKeys.map(k => `
        <div class="flex justify-between items-center p-1.5 bg-slate-800 rounded text-xs mb-1">
            <span>${ITEMS[k].name} (x${player.inventory.items[k]})</span>
            <button type="button" onclick="giveConsumableToAlly('${k}')" class="btn btn-item text-[10px] py-0.5 px-2">Give</button>
        </div>`).join('');

    const gearCats = [
        { cat: 'weapons', equipped: findKeyByInstance(WEAPONS, player.equippedWeapon) },
        { cat: 'catalysts', equipped: findKeyByInstance(CATALYSTS, player.equippedCatalyst) },
        { cat: 'armor', equipped: findKeyByInstance(ARMOR, player.equippedArmor) },
        { cat: 'shields', equipped: findKeyByInstance(SHIELDS, player.equippedShield) }
    ];
    let giveGearHtml = '';
    gearCats.forEach(({ cat, equipped }) => {
        const counts = {};
        (player.inventory[cat] || []).forEach(k => { if (getItemDetails(k)?.price > 0) counts[k] = (counts[k] || 0) + 1; });
        Object.keys(counts).forEach(k => {
            if (counts[k] - (k === equipped ? 1 : 0) <= 0) return;
            giveGearHtml += `<div class="flex justify-between items-center p-1.5 bg-slate-800 rounded text-xs mb-1">
                <span>${getItemDetails(k).name}</span>
                <button type="button" onclick="equipAllyGearFromPlayer('${cat}', '${k}')" class="btn btn-primary text-[10px] py-0.5 px-2">Equip on Ally</button>
            </div>`;
        });
    });

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-2xl mb-2 text-center title-glow">${ally.name}'s Equipment & Pouch</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 flex-grow overflow-y-auto inventory-scrollbar pr-1 h-72">
            <div>
                <h4 class="text-xs font-bold text-yellow-300 uppercase mb-1">Equipped</h4>
                ${equippedHtml}
                <h4 class="text-xs font-bold text-yellow-300 uppercase mt-3 mb-1">Ally Pouch</h4>
                ${allyBagHtml}
            </div>
            <div>
                <h4 class="text-xs font-bold text-cyan-300 uppercase mb-1">Equip From Your Bag</h4>
                ${giveGearHtml || '<p class="text-xs text-gray-500 italic mb-2">No spare gear.</p>'}
                <h4 class="text-xs font-bold text-green-300 uppercase mt-3 mb-1">Give Consumables</h4>
                ${givePotsHtml || '<p class="text-xs text-gray-500 italic">No potions to give.</p>'}
            </div>
        </div>
        <div class="text-center mt-3"><button type="button" onclick="renderBarracks()" class="btn btn-secondary">Back to Barracks</button></div>
    </div>`;
    render(container);
}

function renderNpcSpellTraining() {
    if (!player.npcAlly) { renderBarracks(); return; }
    gameState.currentView = 'npc_spell_training';
    const ally = player.npcAlly;

    const listHtml = Object.keys(SPELLS).filter(k => !SPELLS[k].tomeOnly && SPELLS[k].type !== 'support').map(key => {
        const tree = SPELLS[key];
        const tier = ally.spells[key]?.tier || 0;
        const isMax = tier >= tree.tiers.length;
        const cost = tier === 0 ? (tree.learnCost || 250) : (tree.tiers[tier - 1]?.upgradeCost || 750);

        return `<div class="flex justify-between items-center p-2 bg-slate-800 rounded text-xs mb-1">
            <span><strong>${tree.tiers[Math.max(0, tier - 1)].name}</strong> (${capitalize(tree.element)}) ${tier > 0 ? `Tier ${tier}` : '(Unlearned)'}</span>
            ${isMax
                ? `<span class="text-green-400 font-bold">MAX</span>`
                : `<button type="button" onclick="teachAllySpell('${key}')" class="btn btn-magic text-[10px] py-1 px-2" ${player.gold < cost ? 'disabled' : ''}>${tier === 0 ? 'Teach' : 'Upgrade'} (${cost} G)</button>`}
        </div>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-2xl mb-2 text-center title-glow">Train ${ally.name}'s Spells</h2>
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-72">${listHtml}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderBarracks()" class="btn btn-secondary">Back</button></div>
    </div>`;
    render(container);
}

// =============================================================================
// SECTION 5: WILDERNESS, DUNGEONS & EXPEDITION MAP
// =============================================================================

function renderWildernessMenu() {
    gameState.currentView = 'wilderness';
    updateRealTimePalette();

    if (!player.biomeOrder || player.biomeOrder.length === 0) generateRandomizedBiomeOrder();

    const biomesHtml = player.biomeOrder.map(biomeKey => {
        const biome = BIOMES[biomeKey];
        if (!biome) return '';
        const reqLvl = player.biomeUnlockLevels?.[biomeKey] || 1;
        const unlocked = player.level >= reqLvl;
        const clears = player.biomeClears?.[biomeKey] || 0;

        return `<div class="p-3 bg-slate-800 rounded-lg border border-slate-700 flex justify-between items-center text-left"
                     onmouseover="showBiomeTooltip('${biomeKey}', event)" onmouseout="hideTooltip()">
            <div>
                <p class="font-bold ${unlocked ? 'text-yellow-300' : 'text-gray-500'}">${biome.name} <span class="text-xs font-normal text-gray-400">(Tier ${biome.tier})</span></p>
                <p class="text-xs text-gray-400">${unlocked ? `Clears: ${clears}` : `Unlocks at Level ${reqLvl}`}</p>
            </div>
            <button type="button" onclick="enterBiomeMap('${biomeKey}')" class="btn btn-action text-xs py-1 px-3" ${!unlocked ? 'disabled' : ''}>Explore</button>
        </div>`;
    }).join('');

    let dungeonsHtml = '';
    if (player.unlocks?.dungeons || player.level >= 100) {
        dungeonsHtml = `<h3 class="font-bold text-purple-400 text-sm uppercase mt-4 mb-2 border-b border-purple-800 pb-1">Ancient Dungeons</h3>` +
            Object.entries(DUNGEONS).map(([dKey, d]) => `
                <div class="p-3 bg-purple-950/50 rounded-lg border border-purple-500 flex justify-between items-center text-left mb-2">
                    <div>
                        <p class="font-bold text-yellow-300">⚡ ${d.name}</p>
                        <p class="text-xs text-gray-300">${d.description}</p>
                    </div>
                    <button type="button" onclick="enterDungeon('${dKey}')" class="btn btn-magic text-xs py-1 px-3">Ascend</button>
                </div>`).join('');
    }

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-3 text-center title-glow">The Wilderness</h2>
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 space-y-2 h-80">${biomesHtml}${dungeonsHtml}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderTownSquare()" class="btn btn-secondary">Back to Town</button></div>
    </div>`;
    render(container);
}

window.enterBiomeMap = function(biomeKey) {
    generateNewBiomeMap(biomeKey);
    renderBiomeMap(biomeKey);
};

window.enterDungeon = function(dungeonKey) {
    if (!DUNGEONS[dungeonKey]) return;
    gameState.isDungeon = true;
    gameState.currentDungeon = dungeonKey;
    gameState.dungeonFloor = 1;
    gameState.currentBossDeck = null;
    startDungeonFloor();
};

function renderBiomeMap(biomeKey) {
    injectMapStyles();
    const map = gameState.currentMap;
    const biome = BIOMES[biomeKey];
    if (!map || !biome) { renderWildernessMenu(); return; }

    gameState.currentView = 'biome_map';
    applyTheme(biome.theme || 'default');

    const rules = biome.map_generation;
    const floorHeight = 90;
    const totalHeight = (rules.depth + 1) * floorHeight;

    const getPos = (node) => {
        const xPct = ((node.col + 0.5) / rules.width) * 80 + 10 + (node.offset?.x || 0) * 0.4;
        const yPx = totalHeight - ((node.floor + 1) * floorHeight) + (node.offset?.y || 0) * 0.2;
        return { xPct: Math.max(8, Math.min(92, xPct)), yPx };
    };

    const icons = { monster: '⚔️', monster_lured: '🎣', elite: '💀', event: '❓', rest: '🔥', shop: '💰', boss: '👑' };
    let svgLines = '';
    let nodesHtml = '';

    map.nodes.forEach(node => {
        const from = getPos(node);
        (node.connections || []).forEach(targetId => {
            const target = map.nodes.find(n => n.id === targetId);
            if (!target) return;
            const to = getPos(target);
            const activeLine = node.state === 'visited' && target.state === 'next_available';
            svgLines += `<line x1="${from.xPct}%" y1="${from.yPx}" x2="${to.xPct}%" y2="${to.yPx}" stroke="${activeLine ? '#fbbf24' : '#475569'}" stroke-width="${activeLine ? 3 : 2}" stroke-dasharray="${activeLine ? 'none' : '5,5'}" />`;
        });

        const clickable = node.state === 'next_available';
        nodesHtml += `<button type="button" ${clickable ? `onclick="selectMapNode('${node.id}')"` : 'disabled'}
            class="map-node ${node.state} type-${node.type}"
            style="left: ${from.xPct}%; top: ${from.yPx}px;"
            title="${capitalize(node.type)} (Floor ${node.floor + 1})">
            ${icons[node.type] || '•'}
        </button>`;
    });

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <div class="flex justify-between items-center mb-2">
            <h2 class="font-medieval text-2xl title-glow">${biome.name} Expedition</h2>
            <button type="button" onclick="endBiomeRun('flee')" class="btn btn-flee text-xs py-1 px-3">Abandon Expedition</button>
        </div>
        <div id="expedition-scroll" class="map-container flex-grow inventory-scrollbar" style="--map-bg-start: #0f172a; --map-bg-end: #1e293b;">
            <div style="position: relative; width: 100%; height: ${totalHeight}px;">
                <svg class="map-svg-layer" width="100%" height="${totalHeight}">${svgLines}</svg>
                ${nodesHtml}
            </div>
        </div>
    </div>`;
    render(container);

    const scrollEl = document.getElementById('expedition-scroll');
    if (scrollEl) {
        const nextNode = map.nodes.find(n => n.state === 'next_available');
        scrollEl.scrollTop = nextNode ? Math.max(0, getPos(nextNode).yPx - 200) : totalHeight;
    }
    saveGame();
}

window.selectMapNode = function(nodeId) {
    const map = gameState.currentMap;
    if (!map) return;
    const node = map.nodes.find(n => n.id === nodeId);
    if (!node || node.state !== 'next_available') return;

    map.nodes.forEach(n => { if (n.state === 'next_available') n.state = 'locked'; });
    node.state = 'visited';
    gameState.currentNodeId = node.id;

    (node.connections || []).forEach(connId => {
        const next = map.nodes.find(n => n.id === connId);
        if (next) next.state = 'next_available';
    });

    triggerNodeEvent(node);
};

// =============================================================================
// SECTION 6: EXPEDITION NODES, POST-BATTLE & ON-FIELD COOKING
// =============================================================================

function renderRestNode() {
    gameState.currentView = 'event_rest';
    const healHp = Math.floor(player.maxHp * 0.50);
    const healMp = Math.floor(player.maxMp * 0.50);

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `<div class="w-full max-w-md text-center">
        <h2 class="font-medieval text-3xl text-orange-400 mb-2 title-glow">Campfire Rest Site</h2>
        <p class="text-gray-300 mb-6">A sheltered alcove lets you catch your breath—or retreat to town safely with all loot.</p>
        <div class="flex flex-col gap-3">
            <button type="button" onclick="useRestNode('rest')" class="btn btn-item py-3">🔥 Rest (+${healHp} HP, +${healMp} MP)</button>
            <button type="button" onclick="endBiomeRun('flee')" class="btn btn-primary py-3">🏡 Extract Safely to Town (Keep 100% Gold)</button>
        </div>
    </div>`;
    render(container);
}

window.useRestNode = function() {
    player.hp = Math.min(player.maxHp, player.hp + Math.floor(player.maxHp * 0.50));
    player.mp = Math.min(player.maxMp, player.mp + Math.floor(player.maxMp * 0.50));
    if (player.npcAlly && !player.npcAlly.isFled) {
        player.npcAlly.hp = Math.min(player.npcAlly.maxHp, player.npcAlly.hp + Math.floor(player.npcAlly.maxHp * 0.50));
        player.npcAlly.mp = Math.min(player.npcAlly.maxMp, player.npcAlly.mp + Math.floor(player.npcAlly.maxMp * 0.50));
    }
    addToLog("You warm yourself by the campfire and recover half your HP and MP.", "text-green-400");
    updateStatsView();
    renderBiomeMap(gameState.currentMap.biomeKey);
};

function renderTreasureNode() {
    gameState.currentView = 'event_treasure';
    const goldFound = Math.floor((50 + player.level * 25) * (0.8 + Math.random() * 0.4));
    player.gold += goldFound;
    addToLog(`You discover an abandoned cache containing <span class="font-bold text-yellow-300">${goldFound} G</span>!`, "text-green-400");
    updateStatsView();

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `<div class="w-full max-w-md text-center">
        <h2 class="font-medieval text-3xl text-yellow-300 mb-2 title-glow">Hidden Cache</h2>
        <p class="text-5xl my-4">💰</p>
        <p class="text-gray-300 mb-6">You recover <strong>${goldFound} G</strong> from a frost-covered chest!</p>
        <button type="button" onclick="renderBiomeMap(gameState.currentMap.biomeKey)" class="btn btn-primary">Continue Expedition</button>
    </div>`;
    render(container);
}

function renderMerchantNode() {
    gameState.currentView = 'event_shop';
    const items = Object.values(TRAVELING_MERCHANT_STOCK).flat().filter(k => getItemDetails(k));

    const listHtml = items.map(key => {
        const d = getItemDetails(key);
        const price = window.calculateAdjustedPrice(key, 1.0);
        return `<div class="flex justify-between items-center p-2 bg-slate-800 rounded text-sm mb-1" onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
            <span>${d.name}</span>
            <div class="flex items-center gap-2">
                <span class="text-yellow-300 text-xs font-bold">${price} G</span>
                <button type="button" onclick="buyItem('${key}', 'event_shop', ${price})" class="btn btn-primary text-xs py-1 px-3" ${player.gold < price ? 'disabled' : ''}>Buy</button>
            </div>
        </div>`;
    }).join('');

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col';
    container.innerHTML = `<div class="w-full h-full flex flex-col">
        <h2 class="font-medieval text-3xl mb-2 text-center title-glow">Traveling Merchant</h2>
        <div class="flex-grow overflow-y-auto inventory-scrollbar pr-2 h-72">${listHtml}</div>
        <div class="text-center mt-3"><button type="button" onclick="renderBiomeMap(gameState.currentMap.biomeKey)" class="btn btn-primary">Continue Expedition</button></div>
    </div>`;
    render(container);
}
const renderEventShop = renderMerchantNode;

function renderLockedChestPuzzle() {
    gameState.currentView = 'event_puzzle';
    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `<div class="w-full max-w-md text-center">
        <h2 class="font-medieval text-3xl text-yellow-300 mb-2 title-glow">Runic Chest</h2>
        <p class="text-gray-300 mb-6">An ironbound chest hums with a delicate trap mechanism. How do you open it?</p>
        <div class="flex flex-col gap-3">
            <button type="button" onclick="resolveLockedChest('pick')" class="btn btn-primary py-2">🔓 Pick the Lock (Luck Check)</button>
            <button type="button" onclick="resolveLockedChest('smash')" class="btn btn-action py-2">💥 Smash It Open (Risk Trap)</button>
            <button type="button" onclick="renderBiomeMap(gameState.currentMap.biomeKey)" class="btn btn-secondary py-2">Leave It</button>
        </div>
    </div>`;
    render(container);
}

window.resolveLockedChest = function(method) {
    const bonus = Math.floor(100 + player.level * 40);
    if (method === 'pick') {
        if (player.rollForEffect(0.5 + (player.totalLuck / 100), 'Lockpick')) {
            player.gold += bonus;
            addToLog(`Click! You disarm the lock and claim ${bonus} G!`, "text-green-400");
        } else {
            addToLog("The lock jams shut permanently.", "text-gray-400");
        }
    } else {
        player.gold += bonus;
        const trapDmg = Math.floor(player.maxHp * 0.10);
        player.hp = Math.max(1, player.hp - trapDmg);
        addToLog(`You smash the chest for ${bonus} G, taking ${trapDmg} damage from the spring-trap!`, "text-yellow-300");
    }
    updateStatsView();
    renderBiomeMap(gameState.currentMap.biomeKey);
};

function renderSphinxRiddleQuiz() {
    gameState.currentView = 'event_riddle';
    const riddles = [
        { q: "I have cities, but no houses. I have mountains, but no trees. I have water, but no fish. What am I?", a: "A Map", opts: ["A Map", "A Dream", "A Cloud"] },
        { q: "The more of me you take, the more you leave behind. What am I?", a: "Footsteps", opts: ["Gold", "Footsteps", "Breath"] },
        { q: "I speak without a mouth and hear without ears. I come alive with wind. What am I?", a: "An Echo", opts: ["A Ghost", "An Echo", "A Flame"] }
    ];
    const pick = riddles[Math.floor(Math.random() * riddles.length)];
    window._activeRiddleAnswer = pick.a;

    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `<div class="w-full max-w-md text-center">
        <h2 class="font-medieval text-3xl text-purple-300 mb-3 title-glow">Stone Sphinx</h2>
        <p class="text-gray-200 italic mb-6">"${pick.q}"</p>
        <div class="flex flex-col gap-2">
            ${pick.opts.map(opt => `<button type="button" onclick="answerSphinxRiddle('${opt}')" class="btn btn-magic py-2">${opt}</button>`).join('')}
        </div>
    </div>`;
    render(container);
}

window.answerSphinxRiddle = function(choice) {
    if (choice === window._activeRiddleAnswer) {
        const xp = Math.floor(player.xpToNextLevel * 0.25);
        addToLog("The Sphinx nods approvingly and blesses your mind!", "text-green-400 font-bold");
        player.gainXp(xp);
    } else {
        addToLog("The Sphinx falls silent, disappointed by your answer.", "text-gray-400");
    }
    renderBiomeMap(gameState.currentMap.biomeKey);
};

function renderPoisonedStreamRisk() {
    gameState.currentView = 'event_stream';
    const container = document.createElement('div');
    container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
    container.innerHTML = `<div class="w-full max-w-md text-center">
        <h2 class="font-medieval text-3xl text-cyan-300 mb-2 title-glow">Shimmering Spring</h2>
        <p class="text-gray-300 mb-6">A glowing pool bubbles amid the frost. It smells of both herbs and sulfur.</p>
        <div class="flex flex-col gap-3">
            <button type="button" onclick="resolveStream(true)" class="btn btn-item py-2">💧 Drink from the Spring</button>
            <button type="button" onclick="resolveStream(false)" class="btn btn-secondary py-2">Walk Past</button>
        </div>
    </div>`;
    render(container);
}

window.resolveStream = function(drink) {
    if (drink) {
        if (Math.random() < 0.65) {
            player.hp = player.maxHp;
            player.mp = player.maxMp;
            addToLog("Pure restorative water! Your HP and MP are fully restored!", "text-green-400 font-bold");
        } else {
            const dmg = Math.floor(player.maxHp * 0.15);
            player.hp = Math.max(1, player.hp - dmg);
            addToLog(`Bitter toxin! You suffer ${dmg} damage.`, "text-red-400");
        }
        updateStatsView();
    }
    renderBiomeMap(gameState.currentMap.biomeKey);
};

function renderPostBattleMenu() {
    gameState.currentView = 'post_battle';
    if (preTrainingState !== null && !gameState.isDungeon) {
        endTraining();
        return;
    }

    player.clearEncounterBuffs();
    if (player.npcAlly && typeof player.npcAlly.clearEncounterBuffs === 'function') {
        player.npcAlly.clearEncounterBuffs();
    }
    updateStatsView();

    if (gameState.isDungeon) {
        const dungeon = DUNGEONS[gameState.currentDungeon];
        const floor = gameState.dungeonFloor;
        const isFinal = dungeon && floor >= dungeon.maxFloor;

        if (isFinal) {
            addToLog(`*** YOU HAVE CONQUERED ${dungeon.name.toUpperCase()}! ***`, "text-yellow-300 font-bold text-xl title-glow");
            escapeDungeon();
            return;
        }
        if (floor % 10 === 0) {
            renderBonfire();
            return;
        }

        const container = document.createElement('div');
        container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
        container.innerHTML = `<div class="w-full max-w-md text-center">
            <h2 class="font-medieval text-3xl text-green-400 mb-2 title-glow">Floor ${floor} Cleared!</h2>
            <p class="text-gray-300 mb-6">The storm howls higher up the peak.</p>
            <div class="flex flex-col gap-3">
                <button type="button" onclick="gameState.dungeonFloor++; startDungeonFloor();" class="btn btn-action py-3">⚔️ Ascend to Floor ${floor + 1}</button>
                <button type="button" onclick="escapeDungeon()" class="btn btn-secondary py-2">Return to Town</button>
            </div>
        </div>`;
        render(container);
        return;
    }

    if (gameState.currentMap) {
        const container = document.createElement('div');
        container.className = 'w-full h-full flex flex-col items-center justify-center p-4';
        container.innerHTML = `<div class="w-full max-w-md text-center">
            <h2 class="font-medieval text-3xl text-green-400 mb-2 title-glow">Victory!</h2>
            <p class="text-gray-300 mb-6">The path ahead is clear. Check your bag or return to the expedition map.</p>
            <div class="flex flex-col gap-3">
                <button type="button" onclick="renderBiomeMap(gameState.currentMap.biomeKey)" class="btn btn-primary py-3">🗺️ Return to Expedition Map</button>
                <button type="button" onclick="endBiomeRun('flee')" class="btn btn-flee py-2">Abandon Expedition</button>
            </div>
        </div>`;
        render(container);
        return;
    }

    renderTownSquare();
}

function renderOnFieldCookingUI() {
    const known = (player.knownCookingRecipes || []).filter(k => COOKING_RECIPES[k]);
    const listHtml = known.length === 0
        ? `<p class="text-gray-400 text-center">You do not know any cooking recipes yet!</p>`
        : known.map(key => {
            const r = COOKING_RECIPES[key];
            return `<button type="button" onclick="executeOnFieldCooking('${key}')" class="btn btn-item w-full text-left mb-2" onmouseover="showTooltip('${key}', event)" onmouseout="hideTooltip()">
                <div class="flex justify-between"><span>${r.name}</span><span class="text-xs">Tier ${r.tier}</span></div>
            </button>`;
        }).join('');

    const container = document.createElement('div');
    container.innerHTML = `<div class="w-full text-center">
        <h2 class="font-medieval text-3xl mb-4 title-glow">On-Field Cooking</h2>
        <div class="h-72 overflow-y-auto inventory-scrollbar pr-2 mb-4">${listHtml}</div>
        <button type="button" onclick="renderBattleGrid()" class="btn btn-secondary">Cancel</button>
    </div>`;
    render(container);
}