// ui_helpers.js
// Utility functions for DOM manipulation, theming, tooltips, modals,
// tutorial flow, combat calculation logging, and the Developer Debug Console.

// =============================================================================
// SECTION 0: AUDIO ENGINE
// =============================================================================

const SOUNDS = {
    // 'hover': new Audio('path/to/your/hover.mp3'),
    // 'click': new Audio('path/to/your/click.mp3')
};

/**
 * Plays a registered sound effect from SOUNDS, rewinding it to the start.
 */
function playSound(soundName) {
    if (typeof SOUNDS === 'undefined') return;
    const sound = SOUNDS[soundName];
    if (sound) {
        sound.currentTime = 0;
        sound.play().catch(e => console.warn(`Audio error [${soundName}]:`, e.message));
    }
}

// =============================================================================
// SECTION 1: CORE UTILITIES, DICE & LOGGING
// =============================================================================

const $ = (selector) => document.querySelector(selector);

let logElement = null;
let mainView = null;
let characterSheetOriginalStats = null;
let logScrollPending = false;
let _lastRenderedView = null;

/**
 * Caches primary DOM references and initializes UI listeners on load.
 */
function initUIElements() {
    logElement = $('#game-log');
    mainView = $('#main-view');
    characterSheetOriginalStats = null;

    setupSkillTreeDoubleTap();
}

/**
 * Capitalizes the first character of a string.
 */
function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Rolls `numDice` dice with `sides` faces and logs debug output when enabled.
 */
function rollDice(numDice, sides, purpose = 'Generic Roll') {
    const rolls = [];
    for (let i = 0; i < numDice; i++) {
        rolls.push(Math.floor(Math.random() * sides) + 1);
    }
    const total = rolls.reduce((a, b) => a + b, 0);

    if (typeof isDebugVisible !== 'undefined' && isDebugVisible) {
        const purposeText = typeof purpose === 'string' ? purpose : (purpose?.source || 'Roll');
        addToLog(`DEBUG (Dice): ${purposeText} - Rolled ${numDice}d${sides} -> [${rolls.join(', ')}] = ${total}`, 'text-gray-500');
    }
    return { total, rolls };
}

/**
 * Upgrades Light damage die size by one step if Lumina's Grace is unlocked.
 */
function getLightDiceSize(originalSize) {
    if (player && typeof player.hasSkill === 'function' && player.hasSkill('luminas_grace')) {
        const progression = [2, 4, 6, 8, 10, 12, 16, 20];
        const idx = progression.indexOf(originalSize);
        if (idx !== -1 && idx < progression.length - 1) {
            return progression[idx + 1];
        }
    }
    return originalSize;
}

/**
 * Upgrades Nature damage die size by one step if Gaia's Dominion is active.
 */
function getNatureDiceSize(originalSides) {
    if (
        !player ||
        typeof player.hasSkill !== 'function' ||
        !player.hasSkill('gaias_dominion') ||
        typeof isElementalStateActive !== 'function' ||
        !isElementalStateActive('nature')
    ) {
        return originalSides;
    }

    const progression = [2, 4, 6, 8, 10, 12, 16, 20];
    const index = progression.indexOf(originalSides);
    if (index > -1 && index < progression.length - 1) {
        return progression[index + 1];
    }
    return originalSides;
}

/**
 * Appends a message to the game log, capping history at 100 entries and
 * batching scroll-to-bottom updates on animation frames.
 */
function addToLog(message, colorClass = '') {
    if (!logElement) return;

    const cleanMessage = String(message).replace(/<script.*?>.*?<\/script>/gi, '');
    const p = document.createElement('p');
    p.innerHTML = cleanMessage;
    p.className = `mb-1 coc-log-entry ${colorClass}`;

    logElement.appendChild(p);

    while (logElement.children.length > 100) {
        logElement.removeChild(logElement.firstChild);
    }

    if (!logScrollPending) {
        logScrollPending = true;
        requestAnimationFrame(() => {
            if (logElement) {
                logElement.scrollTop = logElement.scrollHeight;
            }
            logScrollPending = false;
        });
    }
}

/**
 * Looks up an item, spell, recipe, or casino tool across all known data tables.
 */
function getItemDetails(itemKey) {
    if (!itemKey) return null;

    const sources = [
        typeof WEAPONS !== 'undefined' ? WEAPONS : null,
        typeof ARMOR !== 'undefined' ? ARMOR : null,
        typeof SHIELDS !== 'undefined' ? SHIELDS : null,
        typeof CATALYSTS !== 'undefined' ? CATALYSTS : null,
        typeof ITEMS !== 'undefined' ? ITEMS : null,
        typeof LURES !== 'undefined' ? LURES : null,
        typeof SPELLS !== 'undefined' ? SPELLS : null,
        typeof COOKING_RECIPES !== 'undefined' ? COOKING_RECIPES : null,
        typeof BJ_PASSIVE_MODIFIERS !== 'undefined' ? BJ_PASSIVE_MODIFIERS : null,
        typeof BJ_CONSUMABLES !== 'undefined' ? BJ_CONSUMABLES : null,
        typeof BJ_RUN_UPGRADES !== 'undefined' ? BJ_RUN_UPGRADES : null,
        typeof BJ_ARCANA_RITUALS !== 'undefined' ? BJ_ARCANA_RITUALS : null,
        typeof BJ_CONJURE_PACKS !== 'undefined' ? BJ_CONJURE_PACKS : null,
        typeof BJ_ARCANA_PACKS !== 'undefined' ? BJ_ARCANA_PACKS : null
    ];

    for (const source of sources) {
        if (source && source[itemKey]) return source[itemKey];
    }
    return null;
}

// =============================================================================
// SECTION 2: VIEW MANAGEMENT & COMBAT CALCULATION LOGGING
// =============================================================================

/**
 * Mounts a DOM element into #main-view, clears active tooltips, and updates
 * the body's `view-*` class for CSS visibility hooks.
 */
function render(viewElement) {
    if (!mainView) return;

    hideTooltip(true);
    hideEnemyInfo();

    const baseClasses = "bg-slate-900/50 rounded-lg flex-grow flex items-center justify-center p-4 min-h-[260px] md:min-h-0 overflow-y-auto inventory-scrollbar";
    mainView.className = baseClasses;
    mainView.innerHTML = '';

    // Smooth entry animation when switching screens (skipped on in-place battle grid redraws)
    const nextView = typeof gameState !== 'undefined' ? gameState.currentView : null;
    if (nextView !== 'town') {
        $('#betty-encounter-popup')?.classList.add('hidden');
    } else if (typeof player !== 'undefined' && player && typeof getPendingBestiaryMasteries === 'function') {
        const pendingMasteries = getPendingBestiaryMasteries(player);
        const bettyPopup = $('#betty-encounter-popup');
        if (bettyPopup && pendingMasteries.length > 0 && player.bettyQuestState === 'accepted') {
            const firstSpeciesName = MONSTER_SPECIES?.[pendingMasteries[0]]?.name || pendingMasteries[0];
            bettyPopup.className = 'fixed bottom-5 right-5 bg-slate-800 border-2 border-yellow-400 p-4 rounded-lg shadow-2xl max-w-sm cursor-pointer z-20 animate-pulse';
            bettyPopup.innerHTML = `
                <p class="font-bold text-yellow-300 text-sm">🏆 Betty is waving with a fresh dossier!</p>
                <p class="text-xs text-gray-200 mt-1">${pendingMasteries.length === 1
                    ? `Tier 5 research complete for <strong>${firstSpeciesName}</strong>! Click to claim your Mastery Keepsake.`
                    : `<strong>${pendingMasteries.length}</strong> Tier 5 species reports ready (starting with <strong>${firstSpeciesName}</strong>)! Click to claim.`}</p>`;
            bettyPopup.onclick = () => {
                bettyPopup.classList.add('hidden');
                if (typeof renderBettyMasteryEvent === 'function') renderBettyMasteryEvent(pendingMasteries[0]);
                else if (typeof startBettyDialogue === 'function') startBettyDialogue();
            };
            bettyPopup.classList.remove('hidden');
        }
    }
    if (viewElement && viewElement.nodeType === 1 && nextView !== _lastRenderedView) {
        viewElement.classList.add('coc-view-enter');
    }
    _lastRenderedView = nextView;

    mainView.appendChild(viewElement);

    document.body.className = document.body.className.replace(/\s?view-\S+/g, '');
    if (document.body.classList.contains('in-game') && typeof gameState !== 'undefined') {
        document.body.classList.add(`view-${gameState.currentView}`);
    }

    updateDebugView();
}

/**
 * Configures #main-view for full-height segmented panel layouts (pinned header/footer
 * with smooth inner scrolling and no outer micro-scrollbar).
 */
function setPanelViewLayout() {
    if (!mainView) return;
    mainView.classList.remove('items-center', 'justify-center', 'p-4', 'p-6', 'overflow-y-auto');
    mainView.classList.add('p-3', 'overflow-hidden');
}

/**
 * Returns consistent icon, rarity border accent, badge styling, and a concise
 * 1-line stat/effect subtitle for any equipment, consumable, recipe, or spell key.
 */
function getItemCardMeta(itemKey, overrideElement = null) {
    const rarityStyles = {
        Broken:    { border: 'border-l-slate-500',  badge: 'text-slate-300 bg-slate-900/80 border-slate-600/60' },
        Common:    { border: 'border-l-slate-400',  badge: 'text-slate-200 bg-slate-900/80 border-slate-600/60' },
        Uncommon:  { border: 'border-l-emerald-400', badge: 'text-emerald-300 bg-emerald-950/70 border-emerald-700/60' },
        Rare:      { border: 'border-l-sky-400',    badge: 'text-sky-300 bg-sky-950/70 border-sky-700/60' },
        Epic:      { border: 'border-l-purple-400', badge: 'text-purple-300 bg-purple-950/70 border-purple-700/60' },
        Legendary: { border: 'border-l-amber-400',  badge: 'text-amber-300 bg-amber-950/70 border-amber-600/70' }
    };

    const elemMeta = {
        fire:      { icon: '🔥', border: 'border-l-red-500',     text: 'text-red-300' },
        water:     { icon: '💧', border: 'border-l-sky-400',     text: 'text-sky-300' },
        earth:     { icon: '🪨', border: 'border-l-amber-500',   text: 'text-amber-300' },
        wind:      { icon: '💨', border: 'border-l-teal-400',    text: 'text-teal-300' },
        lightning: { icon: '⚡', border: 'border-l-yellow-400',  text: 'text-yellow-300' },
        nature:    { icon: '🌿', border: 'border-l-green-500',   text: 'text-green-300' },
        light:     { icon: '✨', border: 'border-l-yellow-200',  text: 'text-yellow-100' },
        void:      { icon: '⚫', border: 'border-l-purple-500',  text: 'text-purple-300' },
        healing:   { icon: '💚', border: 'border-l-emerald-400', text: 'text-emerald-300' },
        none:      { icon: '🔮', border: 'border-l-indigo-400',  text: 'text-indigo-200' }
    };

    const details = getItemDetails(itemKey);
    if (!details) {
        return { icon: '📦', border: 'border-l-slate-500', badge: rarityStyles.Common.badge, rarity: 'Common', subtitle: '' };
    }

    const rarity = details.rarity || 'Common';
    const rStyle = rarityStyles[rarity] || rarityStyles.Common;
    let icon = '📦';
    let border = rStyle.border;
    const parts = [];

    if (typeof WEAPONS !== 'undefined' && itemKey in WEAPONS) {
        const wIcons = {
            'Hand-to-Hand': '🥊', 'Dagger': '🗡️', 'Thrusting Sword': '🤺', 'Curved Sword': '🌙',
            'Longsword': '⚔️', 'Axe': '🪓', 'Hammer': '🔨', 'Lance': '🔱', 'Reaper': '☠️', 'Bow': '🏹', 'Unarmed': '✊'
        };
        icon = wIcons[details.class] || '⚔️';
        if (details.damage) parts.push(`${details.damage[0]}d${details.damage[1]}`);
        if (details.class) parts.push(details.class);
        if (details.range && details.range > 1) parts.push(`R${details.range}`);
        if (details.effect?.critChance) parts.push(`Crit ${Math.round(details.effect.critChance * 100)}%`);
        if (details.effect?.armorPierce) parts.push(`Pierce ${Math.round(details.effect.armorPierce * 100)}%`);
        if (details.effect?.lifesteal) parts.push(`LS ${Math.round(details.effect.lifesteal * 100)}%`);
        if (details.effect?.parry) parts.push(`Parry ${Math.round(details.effect.parry * 100)}%`);
    } else if (typeof CATALYSTS !== 'undefined' && itemKey in CATALYSTS) {
        icon = '🔮';
        if (details.range) parts.push(`Range ${details.range}`);
        if (details.effect?.spell_amp) parts.push(`+${details.effect.spell_amp} Dice`);
        if (details.effect?.mana_discount) parts.push(`-${details.effect.mana_discount} MP`);
        if (details.effect?.spell_crit_chance) parts.push(`Crit ${Math.round(details.effect.spell_crit_chance * 100)}%`);
        if (details.effect?.spell_penetration) parts.push(`Pen ${Math.round(details.effect.spell_penetration * 100)}%`);
        if (details.effect?.mp_regen_percent) parts.push(`+${Math.round(details.effect.mp_regen_percent * 100)}% MP/t`);
        if (details.effect?.hp_regen_percent) parts.push(`+${Math.round(details.effect.hp_regen_percent * 100)}% HP/t`);
    } else if (typeof ARMOR !== 'undefined' && itemKey in ARMOR) {
        const aType = typeof ARMOR_TYPES !== 'undefined' ? ARMOR_TYPES[itemKey] : (details.metallic ? 'Heavy' : 'Light');
        icon = aType === 'Heavy' ? '🛡️' : (aType === 'Magic' ? '👘' : '🧥');
        parts.push(`Def ${details.defense || 0}`);
        if (details.magicDefense) parts.push(`Mag ${details.magicDefense}`);
        if (details.effect?.blockChance) parts.push(`Blk ${Math.round(details.effect.blockChance * 100)}%`);
        if (details.effect?.type === 'dodge') parts.push(`Ddg ${Math.round(details.effect.chance * 100)}%`);
        if (details.effect?.type === 'reflect') parts.push(`Refl ${Math.round(details.effect.amount * 100)}%`);
        if (aType) parts.push(aType);
    } else if (typeof SHIELDS !== 'undefined' && itemKey in SHIELDS) {
        icon = '🛡️';
        parts.push(`Def ${details.defense || 0}`);
        if (details.magicDefense) parts.push(`Mag ${details.magicDefense}`);
        if (details.blockChance) parts.push(`Block ${Math.round(details.blockChance * 100)}%`);
        if (details.effect?.type === 'parry') parts.push(`Parry ${Math.round(details.effect.chance * 100)}%`);
        if (details.effect?.movement_speed) parts.push(`+${details.effect.movement_speed} Move`);
    } else if (typeof LURES !== 'undefined' && itemKey in LURES) {
        icon = '🎣';
        const targetSpecies = typeof MONSTER_SPECIES !== 'undefined' ? MONSTER_SPECIES[details.lureTarget] : null;
        parts.push(targetSpecies ? `Attracts ${targetSpecies.name}` : 'Monster Lure');
    } else if (typeof SPELLS !== 'undefined' && itemKey in SPELLS) {
        const em = elemMeta[details.element] || elemMeta.none;
        icon = em.icon;
        border = em.border;
        parts.push(`${capitalize(details.element === 'none' ? 'Arcane' : details.element)} • ${details.type.toUpperCase()}`);
    } else {
        // Items & Consumables
        if (details.type === 'healing') {
            icon = '🧪';
            parts.push(`+${details.amount} HP${details.mp_restore ? ` / +${details.mp_restore} MP` : ''}`);
        } else if (details.type === 'mana_restore') {
            icon = '🔷';
            parts.push(`+${details.amount} MP`);
        } else if (details.type === 'cleanse') {
            icon = '💧';
            parts.push('Cures all debuffs');
        } else if (details.type === 'cleanse_specific') {
            icon = '💉';
            parts.push(`Cures ${(details.effects_to_cleanse || []).map(capitalize).join(', ')}`);
        } else if (details.type === 'enchant') {
            const elKey = itemKey.replace('_essence', '');
            const em = elemMeta[elKey] || elemMeta.none;
            icon = em.icon;
            border = em.border;
            parts.push(`Essence • Range ${details.range || 4}`);
        } else if (details.type === 'trap') {
            icon = '✴️';
            parts.push(`Ground Trap • Range ${details.range || 3}`);
        } else if (details.type === 'debuff_apply' || details.type === 'debuff_special') {
            icon = '💣';
            parts.push(`Throwable${details.range ? ` • R${details.range}` : ''}`);
        } else if (details.type === 'experimental') {
            icon = '⚗️';
            parts.push(`Tier ${details.tier || 1} Random Brew`);
        } else if (details.type === 'recipe') {
            icon = '📜';
            parts.push(`${capitalize(details.recipeType || '')} Scroll`);
        } else if (details.type === 'seed' || details.type === 'sapling') {
            icon = details.type === 'sapling' ? '🌳' : '🌱';
            parts.push(details.type === 'sapling' ? 'Tree Sapling' : 'Garden Seed');
        } else if (details.type === 'food_ingredient') {
            icon = details.cookingType === 'meat' ? '🥩' : (details.cookingType === 'seasoning' ? '🌶️' : '🥕');
            parts.push(`Cooking (${capitalize(details.cookingType || 'Ingredient')})`);
        } else if (details.type === 'alchemy') {
            icon = '🧪';
            parts.push('Alchemy / Crafting Material');
        } else if (details.isBestiaryRelic) {
            icon = details.icon || '🏆';
            const isBossRelic = typeof isBestiaryBossSpecies === 'function' && isBestiaryBossSpecies(details.speciesKey);
            const spName = typeof MONSTER_SPECIES !== 'undefined' ? (MONSTER_SPECIES[details.speciesKey]?.name || details.speciesKey) : details.speciesKey;
            parts.push(`+${isBossRelic ? '10' : '5'}% Dmg / Gold / Loot vs ${spName}`);
        } else if (details.type === 'key') {
            icon = '🔑';
            parts.push('Key Item');
        } else if (details.type === 'junk') {
            icon = '🦴';
            parts.push('Trophy / Material');
        } else if (details.effect?.type === 'buff_elemental_grease') {
            const em = elemMeta[details.effect.element] || elemMeta.none;
            icon = em.icon;
            border = em.border;
            parts.push(`+1d8 ${capitalize(details.effect.element)} Coating`);
        } else if (details.effect?.type?.startsWith('resist_')) {
            const el = details.effect.type.replace('resist_', '');
            const em = elemMeta[el] || elemMeta.none;
            icon = '🛡️';
            border = em.border;
            parts.push(`+${Math.round((1 - (details.effect.multiplier || 0.85)) * 100)}% ${capitalize(el)} Resist`);
        } else {
            icon = '✨';
            parts.push(capitalize((details.type || 'Item').replace(/_/g, ' ')));
        }
    }

    if (overrideElement && overrideElement !== 'none' && elemMeta[overrideElement]) {
        border = elemMeta[overrideElement].border;
    }

    return {
        icon,
        border,
        badge: rStyle.badge,
        rarity,
        subtitle: parts.join(' • ')
    };
}

// =============================================================================
// SECTION 2B: UNIFIED SORTING SYSTEM (PERSISTENT PER SCREEN)
// =============================================================================

const COC_RARITY_RANK = {
    Broken: 0,
    Common: 1,
    Uncommon: 2,
    Rare: 3,
    Epic: 4,
    Legendary: 5
};

const COC_ELEMENT_ORDER = [
    'fire', 'water', 'earth', 'wind', 'lightning', 'nature', 'light', 'void', 'healing', 'none'
];

let _cocSortPrefsCache = null;

function _loadSortPrefs() {
    if (_cocSortPrefsCache) return _cocSortPrefsCache;
    try {
        _cocSortPrefsCache = JSON.parse(localStorage.getItem('cocSortPrefs') || '{}') || {};
    } catch (e) {
        _cocSortPrefsCache = {};
    }
    return _cocSortPrefsCache;
}

/**
 * Returns the saved sort mode for `screenKey`, falling back to `defaultMode`.
 */
function getSortMode(screenKey, defaultMode = 'name_asc') {
    const prefs = _loadSortPrefs();
    return prefs[screenKey] || defaultMode;
}

/**
 * Persists the selected sort mode for `screenKey` and triggers the panel re-render.
 */
window.setSortMode = function(screenKey, mode, rerenderFnName = null, rerenderArg = undefined) {
    const prefs = _loadSortPrefs();
    prefs[screenKey] = mode;
    try { localStorage.setItem('cocSortPrefs', JSON.stringify(prefs)); } catch (e) {}

    if (typeof rerenderFnName === 'string' && typeof window[rerenderFnName] === 'function') {
        if (rerenderArg !== undefined) window[rerenderFnName](rerenderArg);
        else window[rerenderFnName]();
    }
};

/**
 * Builds a compact dark-themed sort `<select>` control for panel headers.
 */
function buildSortControl(screenKey, options, currentMode, onchangeExpr) {
    const optsHtml = options.map(opt =>
        `<option value="${opt.value}" ${currentMode === opt.value ? 'selected' : ''}>${opt.label}</option>`
    ).join('');

    return `<label class="inline-flex items-center gap-1 bg-slate-800/95 border border-slate-600/80 rounded-md px-2 py-0.5 text-[11px] text-gray-300 flex-shrink-0" title="Sort items">
        <span class="text-cyan-300 font-bold select-none">⇅</span>
        <select onchange="${onchangeExpr}" class="bg-slate-800 text-gray-100 text-[11px] font-semibold focus:outline-none cursor-pointer pr-1">
            ${optsHtml}
        </select>
    </label>`;
}

/**
 * Computes a numeric Power / Stat score for sorting equipment and consumables.
 */
function getItemPowerScore(itemKey) {
    const d = getItemDetails(itemKey);
    if (!d) return 0;

    if (typeof WEAPONS !== 'undefined' && itemKey in WEAPONS && Array.isArray(d.damage)) {
        const avg = d.damage[0] * ((d.damage[1] + 1) / 2);
        const hits = (d.class === 'Hand-to-Hand' || d.effect?.doubleStrike) ? 2 : 1;
        return (avg * hits) + (d.effect?.armorPierce || 0) * 10 + (d.effect?.critChance || 0) * 10;
    }
    if (typeof ARMOR !== 'undefined' && itemKey in ARMOR) {
        return (d.defense || 0) + (d.magicDefense || 0) + (d.effect?.blockChance || 0) * 40 + (d.effect?.type === 'dodge' ? (d.effect.chance || 0) * 40 : 0);
    }
    if (typeof SHIELDS !== 'undefined' && itemKey in SHIELDS) {
        return (d.defense || 0) + (d.magicDefense || 0) + (d.blockChance || 0) * 40 + (d.effect?.type === 'parry' ? (d.effect.chance || 0) * 40 : 0);
    }
    if (typeof CATALYSTS !== 'undefined' && itemKey in CATALYSTS) {
        return (d.effect?.spell_amp || 0) * 10 + (d.effect?.mana_discount || 0) + (d.effect?.spell_crit_chance || 0) * 40 + (d.range || 0);
    }
    if (d.type === 'healing') return (d.amount || 0) + (d.mp_restore || 0);
    if (d.type === 'mana_restore') return d.amount || 0;
    if (d.effect?.damage) return d.effect.damage;
    return d.price || 0;
}

/**
 * Sorts an array of item/gear keys using the requested `sortMode`.
 * Optional `ctx`: `{ counts, prices, equippedKey }`.
 */
function sortItemKeys(keys, sortMode = 'name_asc', ctx = {}) {
    const arr = [...keys];
    const getName = (k) => getItemDetails(k)?.name || k;
    const getRarity = (k) => COC_RARITY_RANK[getItemDetails(k)?.rarity || 'Common'] ?? 1;
    const getPrice = (k) => {
        if (ctx.prices && ctx.prices[k] !== undefined) return ctx.prices[k];
        const d = getItemDetails(k);
        return d?.sellPrice !== undefined && ctx.useSellPrice ? d.sellPrice : (d?.price || 0);
    };
    const getQty = (k) => (ctx.counts ? (ctx.counts[k] || 0) : 0);

    arr.sort((a, b) => {
        if (sortMode === 'equipped' && ctx.equippedKey) {
            const aEq = a === ctx.equippedKey ? 1 : 0;
            const bEq = b === ctx.equippedKey ? 1 : 0;
            if (aEq !== bEq) return bEq - aEq;
        }
        switch (sortMode) {
            case 'name_desc':
                return getName(b).localeCompare(getName(a));
            case 'rarity_desc':
                return (getRarity(b) - getRarity(a)) || (getPrice(b) - getPrice(a)) || getName(a).localeCompare(getName(b));
            case 'rarity_asc':
                return (getRarity(a) - getRarity(b)) || (getPrice(a) - getPrice(b)) || getName(a).localeCompare(getName(b));
            case 'price_asc':
                return (getPrice(a) - getPrice(b)) || getName(a).localeCompare(getName(b));
            case 'price_desc':
                return (getPrice(b) - getPrice(a)) || getName(a).localeCompare(getName(b));
            case 'qty_desc':
                return (getQty(b) - getQty(a)) || getName(a).localeCompare(getName(b));
            case 'power_desc':
                return (getItemPowerScore(b) - getItemPowerScore(a)) || (getRarity(b) - getRarity(a)) || getName(a).localeCompare(getName(b));
            case 'equipped':
                return (getRarity(b) - getRarity(a)) || (getItemPowerScore(b) - getItemPowerScore(a)) || getName(a).localeCompare(getName(b));
            case 'name_asc':
            default:
                return getName(a).localeCompare(getName(b));
        }
    });
    return arr;
}

/**
 * Sorts an array of spell keys by element, name, MP cost, tier, or average dice power.
 */
function sortSpellKeys(keys, sortMode = 'element', owner = null) {
    const entity = owner || (typeof player !== 'undefined' ? player : null);
    const arr = [...keys];

    const getTier = (k) => entity?.spells?.[k]?.tier || 1;
    const getTierObj = (k) => {
        const tree = SPELLS[k];
        if (!tree) return null;
        return tree.tiers[Math.max(0, getTier(k) - 1)] || tree.tiers[0];
    };
    const getName = (k) => getTierObj(k)?.name || k;
    const getElemIdx = (k) => {
        const idx = COC_ELEMENT_ORDER.indexOf(SPELLS[k]?.element || 'none');
        return idx === -1 ? 99 : idx;
    };
    const getCost = (k) => {
        if (entity === player && typeof calculateEffectiveSpellCost === 'function' && entity?.spells?.[k]) {
            return calculateEffectiveSpellCost(k);
        }
        return getTierObj(k)?.cost || 0;
    };
    const getPower = (k) => {
        const dmg = getTierObj(k)?.damage;
        if (!Array.isArray(dmg)) return 0;
        return dmg[0] * ((dmg[1] + 1) / 2);
    };

    arr.sort((a, b) => {
        switch (sortMode) {
            case 'name_asc':
                return getName(a).localeCompare(getName(b));
            case 'name_desc':
                return getName(b).localeCompare(getName(a));
            case 'cost_asc':
                return (getCost(a) - getCost(b)) || getName(a).localeCompare(getName(b));
            case 'cost_desc':
                return (getCost(b) - getCost(a)) || getName(a).localeCompare(getName(b));
            case 'tier_desc':
                return (getTier(b) - getTier(a)) || (getElemIdx(a) - getElemIdx(b)) || getName(a).localeCompare(getName(b));
            case 'power_desc':
                return (getPower(b) - getPower(a)) || (getCost(b) - getCost(a)) || getName(a).localeCompare(getName(b));
            case 'element':
            default:
                return (getElemIdx(a) - getElemIdx(b)) || getName(a).localeCompare(getName(b));
        }
    });
    return arr;
}

/**
 * Sorts Constellation skill IDs inside the Battle Skills & Passives menus.
 */
function sortBattleSkillIds(ids, sortMode = 'usable', owner = null) {
    const entity = owner || (typeof player !== 'undefined' ? player : null);
    const arr = [...ids];
    const getNode = (id) => (typeof SKILL_TREE !== 'undefined' ? SKILL_TREE[id] : null);
    const getName = (id) => getNode(id)?.name || id;
    const getCost = (id) => getNode(id)?.effect?.cost || 0;
    const getBranch = (id) => {
        const n = getNode(id);
        return n?.weaponReq || n?.armorReq || n?.elementReq || n?.branch || 'General';
    };
    const isUsable = (id) => {
        const n = getNode(id);
        if (!n) return 0;
        const reqOk = typeof checkSkillRequirements === 'function' ? checkSkillRequirements(id, entity).allowed : true;
        if (!reqOk) return 0;
        if (n.type === 'toggle' && entity?.skillToggles?.[n.effect?.toggle]) return 3;
        const cost = n.effect?.cost || 0;
        if (cost === 0 || (entity?.mp || 0) >= cost) return 2;
        return 1;
    };

    arr.sort((a, b) => {
        switch (sortMode) {
            case 'name_asc':
                return getName(a).localeCompare(getName(b));
            case 'name_desc':
                return getName(b).localeCompare(getName(a));
            case 'cost_asc':
                return (getCost(a) - getCost(b)) || getName(a).localeCompare(getName(b));
            case 'cost_desc':
                return (getCost(b) - getCost(a)) || getName(a).localeCompare(getName(b));
            case 'branch':
                return getBranch(a).localeCompare(getBranch(b)) || getName(a).localeCompare(getName(b));
            case 'usable':
            default:
                return (isUsable(b) - isUsable(a)) || getName(a).localeCompare(getName(b));
        }
    });
    return arr;
}

/**
 * Sorts `[key, recipe]` or normalized `{ key, name, cost, rarity, tier, canCraft }` arrays.
 */
function sortRecipeItems(items, sortMode = 'craftable') {
    const arr = [...items];
    arr.sort((a, b) => {
        const rA = COC_RARITY_RANK[a.rarity || 'Common'] ?? 1;
        const rB = COC_RARITY_RANK[b.rarity || 'Common'] ?? 1;
        switch (sortMode) {
            case 'name_asc':
                return (a.name || '').localeCompare(b.name || '');
            case 'name_desc':
                return (b.name || '').localeCompare(a.name || '');
            case 'cost_asc':
                return ((a.cost || 0) - (b.cost || 0)) || (a.name || '').localeCompare(b.name || '');
            case 'cost_desc':
                return ((b.cost || 0) - (a.cost || 0)) || (a.name || '').localeCompare(b.name || '');
            case 'rarity_desc':
                return (rB - rA) || ((b.cost || 0) - (a.cost || 0)) || (a.name || '').localeCompare(b.name || '');
            case 'tier_asc':
                return ((a.tier || 1) - (b.tier || 1)) || (a.name || '').localeCompare(b.name || '');
            case 'tier_desc':
                return ((b.tier || 1) - (a.tier || 1)) || (a.name || '').localeCompare(b.name || '');
            case 'craftable':
            default:
                return (Number(Boolean(b.canCraft)) - Number(Boolean(a.canCraft))) || (rB - rA) || (a.name || '').localeCompare(b.name || '');
        }
    });
    return arr;
}

window.logDamageDetails = false;

/**
 * Toggles detailed step-by-step damage breakdown tables in the combat log.
 */
function toggleDamageLogging() {
    window.logDamageDetails = !window.logDamageDetails;

    const btn = document.getElementById('debug-damage-log-toggle');
    if (btn) {
        btn.textContent = `Dmg Log: ${window.logDamageDetails ? 'ON' : 'OFF'}`;
        btn.classList.toggle('bg-green-600', window.logDamageDetails);
        btn.classList.toggle('bg-red-900', !window.logDamageDetails);
    }
    addToLog(`Detailed Damage Logging: ${window.logDamageDetails ? 'ENABLED' : 'DISABLED'}`, "text-purple-300");
}

/**
 * Logs a formatted breakdown table of an attack or spell's damage calculation
 * when detailed damage logging is enabled via the Debug Console.
 */
function logDamageCalculation({ source, targetName, baseDamage, steps = [], finalDamage }) {
    if (!window.logDamageDetails) return;

    const rows = steps.map(s => {
        const valStr = String(s.value ?? '');
        let valClass = "text-gray-400";
        if (valStr.startsWith("+") || (valStr.startsWith("x") && parseFloat(valStr.substring(1)) > 1)) {
            valClass = "text-green-400";
        } else if (valStr.startsWith("-") || (valStr.startsWith("x") && parseFloat(valStr.substring(1)) < 1)) {
            valClass = "text-red-400";
        }

        if (String(s.description).startsWith("===")) {
            return `<tr><td colspan="3" class="py-1 text-center text-[10px] font-bold text-slate-500 tracking-widest uppercase border-b border-slate-700/50 pt-2">${s.description.replace(/=/g, '').trim()}</td></tr>`;
        }

        return `
        <tr class="border-b border-slate-800/50 hover:bg-white/5">
            <td class="py-0.5 px-2 text-gray-300 w-1/2">${s.description}</td>
            <td class="py-0.5 px-2 text-right font-mono ${valClass} w-1/4">${valStr}</td>
            <td class="py-0.5 px-2 text-right font-mono text-cyan-200 w-1/4">${s.result !== undefined ? s.result : ''}</td>
        </tr>`;
    }).join('');

    addToLog(`
        <div class="my-2 bg-slate-950 rounded border border-slate-600 shadow-xl font-mono text-[11px] overflow-hidden max-w-sm mx-auto">
            <div class="bg-slate-900 px-2 py-1 flex justify-between items-center border-b border-slate-600">
                <span class="font-bold text-yellow-400">⚔️ ${source}</span>
                <span class="text-xs text-gray-500">vs ${targetName}</span>
            </div>
            <div class="px-2 py-1 flex justify-between border-b border-slate-800 bg-slate-900/50">
                <span class="text-gray-400 italic">Base Roll</span>
                <span class="text-cyan-300 font-bold">${baseDamage ?? '-'}</span>
            </div>
            <table class="w-full text-left border-collapse">
                <tbody>${rows}</tbody>
            </table>
            <div class="bg-slate-800 px-2 py-1 flex justify-between items-center border-t border-slate-600">
                <span class="text-gray-400 uppercase text-[10px]">Final Dmg</span>
                <span class="font-bold text-white text-sm">${finalDamage}</span>
            </div>
        </div>`);
}

/**
 * Returns the elemental advantage multiplier (2x strong, 0.5x weak, 1x neutral),
 * plus any monster-class bonus (Light vs. Undead, Void vs. Construct).
 */
function calculateElementalModifier(atk, def, targetClass = null) {
    if (!atk || atk === 'none' || typeof ELEMENTS === 'undefined') return 1;
    const aData = ELEMENTS[atk];
    if (!aData) return 1;

    let modifier = 1;

    // 1. Element vs. Element matchup (strength checked first so Light <-> Void deal 2x)
    if (def && def !== 'none' && ELEMENTS[def]) {
        if (aData.strength.includes(def)) {
            modifier *= 2;
        } else if (aData.weakness.includes(def)) {
            modifier *= 0.5;
        }
    }

    // 2. Element vs. Monster Class bonus (applies even when target element is 'none')
    if (targetClass && aData.classStrength) {
        const classKey = Object.keys(aData.classStrength).find(
            k => k.toLowerCase() === String(targetClass).toLowerCase()
        );
        if (classKey) {
            modifier *= aData.classStrength[classKey];
        }
    }

    return modifier;
}

// =============================================================================
// SECTION 3: THEMING, MAP STYLES & BATTLE OVERLAYS
// =============================================================================

const WINTRY_BASE_COLOR = '#0f172a';
const WINTRY_PALETTE = {
    '--bg-main': `linear-gradient(to bottom right, ${WINTRY_BASE_COLOR}, #020617)`,
    '--bg-secondary': '#020617',
    '--bg-log': 'rgba(2, 6, 23, 0.5)',
    '--bg-tooltip': '#020617',
    '--border-main': '#334155',
    '--text-main': '#dbeafe',
    '--text-accent': '#60a5fa',
    '--btn-primary-bg': '#1e3a8a',
    '--btn-primary-bg-hover': '#1e40af',
    '--btn-primary-border': '#1e40af',
    '--btn-primary-border-hover': '#1d4ed8'
};

const PALETTES = {
    'default': WINTRY_PALETTE,
    'town': {
        '--bg-main': `linear-gradient(to bottom right, ${WINTRY_BASE_COLOR} 30%, #44403c 100%)`,
        '--bg-secondary': '#292524',
        '--bg-log': 'rgba(20,10,0,0.3)',
        '--bg-tooltip': '#292524',
        '--border-main': '#57534e',
        '--text-main': '#e7e5e4',
        '--text-accent': '#f59e0b',
        '--btn-primary-bg': '#a16207',
        '--btn-primary-bg-hover': '#b45309',
        '--btn-primary-border': '#713f12',
        '--btn-primary-border-hover': '#854d0e'
    },
    'forest': {
        '--bg-main': `linear-gradient(to bottom right, ${WINTRY_BASE_COLOR} 30%, #14532d 100%)`,
        '--bg-secondary': '#064e3b',
        '--bg-log': 'rgba(0,10,5,0.3)',
        '--bg-tooltip': '#064e3b',
        '--border-main': '#065f46',
        '--text-main': '#d1fae5',
        '--text-accent': '#a3e635',
        '--btn-primary-bg': '#059669',
        '--btn-primary-bg-hover': '#047857',
        '--btn-primary-border': '#065f46',
        '--btn-primary-border-hover': '#064e3b'
    },
    'cave': {
        '--bg-main': `linear-gradient(to bottom right, ${WINTRY_BASE_COLOR} 30%, #262626 100%)`,
        '--bg-secondary': '#171717',
        '--bg-log': 'rgba(0,0,0,0.5)',
        '--bg-tooltip': '#171717',
        '--border-main': '#404040',
        '--text-main': '#a3a3a3',
        '--text-accent': '#eab308',
        '--btn-primary-bg': '#525252',
        '--btn-primary-bg-hover': '#737373',
        '--btn-primary-border': '#262626',
        '--btn-primary-border-hover': '#404040'
    },
    'mountain': {
        '--bg-main': `linear-gradient(to bottom right, ${WINTRY_BASE_COLOR} 30%, #075985 100%)`,
        '--bg-secondary': '#0c4a6e',
        '--bg-log': 'rgba(0,5,20,0.3)',
        '--bg-tooltip': '#0c4a6e',
        '--border-main': '#0369a1',
        '--text-main': '#e0f2fe',
        '--text-accent': '#f0f9ff',
        '--btn-primary-bg': '#0ea5e9',
        '--btn-primary-bg-hover': '#38bdf8',
        '--btn-primary-border': '#0369a1',
        '--btn-primary-border-hover': '#075985'
    },
    'volcano': {
        '--bg-main': `linear-gradient(to bottom right, ${WINTRY_BASE_COLOR} 30%, #2d3748 100%)`,
        '--bg-secondary': '#1a202c',
        '--bg-log': 'rgba(0,0,0,0.5)',
        '--bg-tooltip': '#1a202c',
        '--border-main': '#4a5568',
        '--text-main': '#e2e8f0',
        '--text-accent': '#f56565',
        '--btn-primary-bg': '#c53030',
        '--btn-primary-bg-hover': '#e53e3e',
        '--btn-primary-border': '#9b2c2c',
        '--btn-primary-border-hover': '#c53030'
    },
    'magic': {
        '--bg-main': `linear-gradient(to bottom right, ${WINTRY_BASE_COLOR} 30%, #2c1b47 100%)`,
        '--bg-secondary': '#1a102d',
        '--bg-log': 'rgba(10, 5, 20, 0.5)',
        '--bg-tooltip': '#1a102d',
        '--border-main': '#4a3a6b',
        '--text-main': '#e6defe',
        '--text-accent': '#f0abfc',
        '--btn-primary-bg': '#4a3a6b',
        '--btn-primary-bg-hover': '#6a5a8b',
        '--btn-primary-border': '#2c215d',
        '--btn-primary-border-hover': '#4a3a6b'
    },
    'casino': {
        '--bg-main': `linear-gradient(to bottom right, ${WINTRY_BASE_COLOR} 30%, #4a1d68 100%)`,
        '--bg-secondary': '#2b103d',
        '--bg-log': 'rgba(20, 10, 30, 0.5)',
        '--bg-tooltip': '#2b103d',
        '--border-main': '#7a3ea5',
        '--text-main': '#e9d5ff',
        '--text-accent': '#fde047',
        '--btn-primary-bg': '#dc2626',
        '--btn-primary-bg-hover': '#ef4444',
        '--btn-primary-border': '#991b1b',
        '--btn-primary-border-hover': '#b91c1c'
    },
    'olympus_mons': {
        '--bg-main': `linear-gradient(to bottom right, #0f172a 10%, #2e1065 60%, #170f2e 100%)`,
        '--bg-secondary': '#1e1b4b',
        '--bg-log': 'rgba(10, 5, 25, 0.7)',
        '--bg-tooltip': '#2e1065',
        '--border-main': '#6d28d9',
        '--text-main': '#e0e7ff',
        '--text-accent': '#fde047',
        '--btn-primary-bg': '#4c1d95',
        '--btn-primary-bg-hover': '#6d28d9',
        '--btn-primary-border': '#5b21b6',
        '--btn-primary-border-hover': '#7c3aed'
    },
    // Fallbacks
    'swamp': WINTRY_PALETTE,
    'tundra': WINTRY_PALETTE,
    'void': WINTRY_PALETTE,
    'necropolis': WINTRY_PALETTE,
    'noon': WINTRY_PALETTE,
    'sunset': WINTRY_PALETTE,
    'midnight': WINTRY_PALETTE
};

/**
 * Applies a color palette to CSS root variables.
 * Automatically prioritizes the active dungeon theme when inside a dungeon.
 */
function applyTheme(themeName = 'default') {
    if (typeof gameState !== 'undefined' && gameState.isDungeon && gameState.currentDungeon) {
        themeName = gameState.currentDungeon;
    }

    const palette = PALETTES[themeName] || PALETTES['default'];
    const finalPalette = {
        '--btn-action-bg': '#dc2626',
        '--btn-action-bg-hover': '#ef4444',
        '--btn-action-border': '#991b1b',
        '--btn-action-border-hover': '#b91c1c',
        '--btn-magic-bg': '#9333ea',
        '--btn-magic-bg-hover': '#a855f7',
        '--btn-magic-border': '#6b21a8',
        '--btn-magic-border-hover': '#7e22ce',
        '--btn-item-bg': '#16a34a',
        '--btn-item-bg-hover': '#22c55e',
        '--btn-item-border': '#15803d',
        '--btn-item-border-hover': '#16a34a',
        '--btn-flee-bg': '#6b7280',
        '--btn-flee-bg-hover': '#4b5563',
        '--btn-flee-border': '#374151',
        '--btn-flee-border-hover': '#1f2937',
        ...palette
    };

    for (const key in finalPalette) {
        document.documentElement.style.setProperty(key, finalPalette[key]);
    }
}

/**
 * Injects CSS for the node-based expedition map once.
 */
function injectMapStyles() {
    if (document.getElementById('roguelike-map-styles')) return;
    const s = document.createElement('style');
    s.id = 'roguelike-map-styles';
    s.textContent = `
        .map-container { position: relative; width: 100%; height: 100%; overflow-y: auto; background: linear-gradient(to top, var(--map-bg-start), var(--map-bg-end)); border-radius: 0.5rem; box-shadow: inset 0 0 20px #000; }
        .map-svg-layer { position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 0; }
        .map-node { position: absolute; width: 48px; height: 48px; transform: translate(-50%, -50%); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.5rem; background-color: #1e293b; border: 2px solid #475569; z-index: 1; transition: all 0.3s ease; color: #94a3b8; cursor: default; }
        .map-node.next_available { cursor: pointer; border-color: #fbbf24; color: #fff; background-color: #334155; box-shadow: 0 0 15px rgba(251, 191, 36, 0.4); animation: pulse-node 2s infinite; }
        .map-node.next_available:hover { transform: translate(-50%, -50%) scale(1.15); background-color: #475569; }
        .map-node.visited { filter: grayscale(100%); opacity: 0.5; }
        .map-node.type-boss { border-color: #dc2626; background-color: #450a0a; width: 80px; height: 80px; font-size: 3rem; z-index: 2; }
        @keyframes pulse-node { 0% { box-shadow: 0 0 0 0 rgba(251, 191, 36, 0.4); } 70% { box-shadow: 0 0 0 10px rgba(251, 191, 36, 0); } 100% { box-shadow: 0 0 0 0 rgba(251, 191, 36, 0); } }
    `;
    document.head.appendChild(s);
}

/**
 * Injects battle grid targeting border and AoE preview overlays tuned for 2.5D tiles.
 */
(function injectBattleStyles() {
    const existingStyle = document.getElementById('battle-dynamic-styles');
    if (existingStyle) existingStyle.remove();

    const s = document.createElement('style');
    s.id = 'battle-dynamic-styles';
    s.textContent = `
        /* Layer 0: Positioning & 3D Depth */
        .grid-cell { position: relative !important; }

        /* Layer 1: Holographic 2.5D Targeting Beacons */
        .grid-cell.attackable::before,
        .grid-cell.magic-attackable::before,
        .grid-cell.item-attackable::before,
        .grid-cell.item-targetable-ally::before,
        .grid-cell.magic-targetable-ally::before,
        .grid-cell.walkable::before {
            content: ""; position: absolute; inset: 2px; border-radius: 3px;
            border-style: solid; border-width: 3px; z-index: 15; pointer-events: none;
            animation: cocTargetPulse 1.4s ease-in-out infinite;
        }
        .grid-cell.walkable::before { border-color: #4ade80; background: rgba(34, 197, 94, 0.22); }
        .grid-cell.attackable::before { border-color: #fb923c; background: rgba(249, 115, 22, 0.22); }
        .grid-cell.magic-attackable::before { border-color: #c084fc; background: rgba(168, 85, 247, 0.24); }
        .grid-cell.item-attackable::before { border-color: #22c55e; background: rgba(22, 163, 74, 0.24); }
        .grid-cell.item-targetable-ally::before,
        .grid-cell.magic-targetable-ally::before { border-color: #2dd4bf; background: rgba(20, 184, 166, 0.26); }

        @keyframes cocTargetPulse {
            0%, 100% { opacity: 0.78; transform: scale(0.98); }
            50%      { opacity: 1; transform: scale(1); }
        }

        /* Layer 2: AoE Preview Tint Overlay */
        .grid-cell.splash-targetable::after,
        .aoe-preview::after {
            content: ""; position: absolute; inset: 0; border-radius: 3px;
            background: radial-gradient(circle, rgba(248, 113, 113, 0.62) 0%, rgba(220, 38, 38, 0.35) 100%);
            border: 2px solid rgba(254, 202, 202, 0.75);
            z-index: 16; pointer-events: none;
        }

        /* Layer 3: Trap Highlights & Mobile Confirm Badge */
        .unstable-fire { animation: pulse-unstable 0.8s infinite alternate; box-shadow: inset 0 0 20px rgba(255, 69, 0, 0.8); border: 1px solid rgba(255, 140, 0, 0.8); }
        @keyframes pulse-unstable { from { background-color: rgba(255, 69, 0, 0.3); } to { background-color: rgba(255, 140, 0, 0.6); } }

        .pending-confirmation::after {
            content: "Confirm";
            position: absolute;
            top: 50%; left: 50%;
            transform: translate(-50%, -50%) rotateZ(var(--standee-rz, 0deg)) rotateX(var(--standee-rx, 0deg));
            font-size: 0.7rem;
            font-weight: bold;
            color: white;
            background-color: rgba(0, 0, 0, 0.82);
            border: 1px solid #facc15;
            padding: 2px 6px;
            border-radius: 4px;
            pointer-events: none;
            z-index: 50;
            animation: pulse-confirm 1s infinite;
        }
        @keyframes pulse-confirm {
            0% { opacity: 0.85; transform: translate(-50%, -50%) rotateZ(var(--standee-rz, 0deg)) rotateX(var(--standee-rx, 0deg)) scale(1); }
            50% { opacity: 1; transform: translate(-50%, -50%) rotateZ(var(--standee-rz, 0deg)) rotateX(var(--standee-rx, 0deg)) scale(1.1); }
            100% { opacity: 0.85; transform: translate(-50%, -50%) rotateZ(var(--standee-rz, 0deg)) rotateX(var(--standee-rx, 0deg)) scale(1); }
        }
    `;
    document.head.appendChild(s);
})();

window.clearAoEHighlights = function() {
    document.querySelectorAll('.aoe-preview').forEach(el => el.classList.remove('aoe-preview', 'aoe-center'));
};

window.highlightAoE = function(tx, ty, pattern, sx, sy, size = 1) {
    window.clearAoEHighlights();
    const offsets = [];

    if (pattern === 'square') {
        for (let y = -size; y <= size; y++) {
            for (let x = -size; x <= size; x++) {
                offsets.push({ x, y });
            }
        }
    } else if (pattern === 'cross') {
        offsets.push({ x: 0, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 });
    } else if (pattern === 'cone') {
        const dx = Math.sign(tx - sx);
        const dy = Math.sign(ty - sy);
        offsets.push({ x: 0, y: 0 });
        if (Math.abs(dx) > Math.abs(dy)) {
            offsets.push({ x: dx, y: 0 });
            offsets.push({ x: dx * 2, y: 0 }, { x: dx * 2, y: 1 }, { x: dx * 2, y: -1 });
            offsets.push({ x: dx * 3, y: 0 }, { x: dx * 3, y: 1 }, { x: dx * 3, y: -1 }, { x: dx * 3, y: 2 }, { x: dx * 3, y: -2 });
        } else {
            offsets.push({ x: 0, y: dy });
            offsets.push({ x: 0, y: dy * 2 }, { x: 1, y: dy * 2 }, { x: -1, y: dy * 2 });
            offsets.push({ x: 0, y: dy * 3 }, { x: 1, y: dy * 3 }, { x: -1, y: dy * 3 }, { x: 2, y: dy * 3 }, { x: -2, y: dy * 3 });
        }
    }

    offsets.forEach(o => {
        const cell = document.querySelector(`.grid-cell[data-x="${tx + o.x}"][data-y="${ty + o.y}"]`);
        if (cell) cell.classList.add('aoe-preview');
    });
};

// =============================================================================
// SECTION 4: REUSABLE UI BUILDERS
// =============================================================================

function createButton({ text, onclick, classes = 'btn-primary', disabled = false }) {
    return `<button type="button" onclick="${onclick}" class="btn ${classes}" ${disabled ? 'disabled' : ''}>${text}</button>`;
}

function createItemList({ items, detailsFn, actionsHtmlFn }) {
    if (!items || items.length === 0) return '';

    const itemsToSort = items.map(key => {
        const details = detailsFn(key);
        return { key, price: details ? (details.price || 0) : 0, details };
    }).sort((a, b) => a.price - b.price);

    return itemsToSort.map(({ key, details }) => {
        if (!details || !details.name) {
            return `<div class="flex justify-between items-center p-2 bg-slate-800 rounded">
                <span>${key} (Missing Data)</span>
                <div>${actionsHtmlFn(key, { name: key, price: 0 })}</div>
            </div>`;
        }

        return `<div class="flex justify-between items-center p-2 bg-slate-800 rounded"
                     onmouseover="showTooltip('${key}', event)"
                     onmouseout="hideTooltip()"
                     onclick="showTooltip('${key}', event)">
            <span>${details.name}</span>
            <div>${actionsHtmlFn(key, details)}</div>
        </div>`;
    }).join('');
}

function createSelectionListWithDetails({ data, listId, buttonTextFn, onHoverFn, onClickFn }) {
    const listContainer = $(`#${listId}`);
    if (!listContainer) return;

    listContainer.innerHTML = '';
    Object.keys(data).forEach(key => {
        const itemData = data[key];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-primary w-full text-left';
        button.dataset.key = key;
        button.textContent = buttonTextFn(key, itemData);
        button.onmouseenter = () => onHoverFn(key, itemData);
        button.onclick = () => {
            listContainer.querySelectorAll('button').forEach(btn => {
                btn.classList.remove('bg-yellow-600', 'border-yellow-800');
                btn.classList.add('btn-primary');
            });
            button.classList.add('bg-yellow-600', 'border-yellow-800');
            button.classList.remove('btn-primary');
            onClickFn(key);
        };
        listContainer.appendChild(button);
    });
}

// =============================================================================
// SECTION 5: TOOLTIPS
// =============================================================================

const PC_TOOLTIP_HOVER_DELAY_MS = 550;

let activeTooltipItem = null;
let pendingTooltipKey = null;
let tooltipHoverDelayTimer = null;
let tooltipHideGraceTimer = null;
let simpleTooltipTimer = null;
let lastTooltipPointer = { clientX: 0, clientY: 0 };

if (typeof window !== 'undefined' && !window._cocTooltipPointerTrackerBound) {
    window._cocTooltipPointerTrackerBound = true;
    document.addEventListener('mousemove', (e) => {
        lastTooltipPointer = { clientX: e.clientX, clientY: e.clientY };
    }, { passive: true });
}

function _captureTooltipPointer(event) {
    if (!event) return lastTooltipPointer;
    const cx = event.clientX ?? event.touches?.[0]?.clientX;
    const cy = event.clientY ?? event.touches?.[0]?.clientY;
    if (typeof cx === 'number' && typeof cy === 'number') {
        lastTooltipPointer = { clientX: cx, clientY: cy };
    }
    return lastTooltipPointer;
}

/**
 * Delays hover tooltips on PC so sweeping the mouse across menus or the
 * battlefield doesn't spam popups, while keeping clicks and mobile instant.
 */
function _scheduleTooltipDisplay(key, event, renderFn) {
    const el = $('#tooltip');
    if (!el || !key) return;

    _captureTooltipPointer(event);
    const isImmediate =
        window.innerWidth <= 768 ||
        !event ||
        event.type === 'click' ||
        event.pointerType === 'touch';

    if (tooltipHideGraceTimer) {
        clearTimeout(tooltipHideGraceTimer);
        tooltipHideGraceTimer = null;
    }
    if (simpleTooltipTimer) {
        clearTimeout(simpleTooltipTimer);
        simpleTooltipTimer = null;
    }

    // Keep tooltip steady when hovering across child spans inside the same card
    if (!isImmediate && el.style.display === 'block' && activeTooltipItem === key) {
        return;
    }
    if (!isImmediate && pendingTooltipKey === key && tooltipHoverDelayTimer) {
        return;
    }

    // Moving to a new target clears any previous tooltip or pending countdown
    if (tooltipHoverDelayTimer) {
        clearTimeout(tooltipHoverDelayTimer);
        tooltipHoverDelayTimer = null;
    }
    if (activeTooltipItem && activeTooltipItem !== key) {
        el.style.display = 'none';
        activeTooltipItem = null;
    }

    if (isImmediate) {
        pendingTooltipKey = null;
        renderFn(event || lastTooltipPointer);
        return;
    }

    pendingTooltipKey = key;
    tooltipHoverDelayTimer = setTimeout(() => {
        tooltipHoverDelayTimer = null;
        if (pendingTooltipKey !== key) return;
        pendingTooltipKey = null;
        renderFn(lastTooltipPointer);
    }, PC_TOOLTIP_HOVER_DELAY_MS);
}

/**
 * Positions #tooltip near the cursor on desktop (clamped to viewport bounds)
 * or centered on mobile viewports.
 */
function _positionTooltip(tooltipEl, event) {
    if (!tooltipEl) return;
    tooltipEl.classList.remove('hidden');

    const isMobile = window.innerWidth <= 768;
    if (isMobile) {
        tooltipEl.style.position = 'fixed';
        tooltipEl.style.left = '50%';
        tooltipEl.style.top = '50%';
        tooltipEl.style.transform = 'translate(-50%, -50%)';
        tooltipEl.style.width = '90%';
        tooltipEl.style.maxWidth = '400px';
        return;
    }

    tooltipEl.style.position = 'fixed';
    tooltipEl.style.width = '256px';
    tooltipEl.style.maxWidth = '256px';
    tooltipEl.style.transform = '';

    const cx = event?.clientX ?? event?.touches?.[0]?.clientX ?? (window.innerWidth / 2);
    const cy = event?.clientY ?? event?.touches?.[0]?.clientY ?? (window.innerHeight / 2);

    let x = cx + 15;
    let y = cy + 15;

    if (x + tooltipEl.offsetWidth > window.innerWidth - 8) {
        x = cx - tooltipEl.offsetWidth - 15;
    }
    if (y + tooltipEl.offsetHeight > window.innerHeight - 8) {
        y = cy - tooltipEl.offsetHeight - 15;
    }

    tooltipEl.style.left = `${Math.max(8, x)}px`;
    tooltipEl.style.top = `${Math.max(8, y)}px`;
}

function showSimpleTooltip(text, event) {
    const el = $('#tooltip');
    if (!el || !text || !event) {
        hideTooltip(true);
        return;
    }

    const key = `simple-tooltip-${String(text).substring(0, 48)}`;
    _scheduleTooltipDisplay(key, event, (posEvent) => {
        el.innerHTML = `<div class="text-gray-300 text-sm">${text}</div>`;
        el.style.display = 'block';
        activeTooltipItem = key;
        _positionTooltip(el, posEvent);
    });
}

function hideSimpleTooltip(immediate = false) {
    hideTooltip(immediate);
}

function showTooltip(itemKey, event) {
    const el = $('#tooltip');
    if (!el) return;

    if (event?.type === 'click' && el.style.display === 'block' && activeTooltipItem === itemKey) {
        hideTooltip(true);
        return;
    }
    if (!itemKey) {
        hideTooltip(true);
        return;
    }

    _scheduleTooltipDisplay(itemKey, event, (posEvent) => {
        let details;
        let content = '';

        // 1. Spells
        if (typeof SPELLS !== 'undefined' && itemKey in SPELLS) {
            const tree = SPELLS[itemKey];
            const pSpell = player?.spells?.[itemKey];
            const tier = pSpell ? pSpell.tier : 1;
            details = tree.tiers[tier - 1] || tree.tiers[0];

            content = `<h4 class="font-bold mb-1" style="color: var(--text-accent);">${details.name} (Tier ${tier})</h4>
                       <p class="text-xs text-gray-400 mb-2">${capitalize(tree.element)} / ${tree.type.toUpperCase()}</p>`;
            if (details.damage) content += `<p>Power: ${details.damage[0]}d${details.damage[1]} (Cap: ${details.cap})</p>`;
            if (details.cost) content += `<p class="text-blue-400">Cost: ${details.cost} MP</p>`;
            if (details.splash) content += `<p>Splash: ${Math.round(details.splash * 100)}%</p>`;
            if (details.description) content += `<p class="text-gray-400 mt-2 text-sm"><em>${details.description}</em></p>`;
        }
        // 2. Cooking Recipes
        else if (typeof COOKING_RECIPES !== 'undefined' && itemKey in COOKING_RECIPES) {
            details = COOKING_RECIPES[itemKey];
            content = `<h4 class="font-bold mb-1" style="color: var(--text-accent);">${details.name}</h4>
                       <p class="text-xs mb-2 text-gray-400">Tier ${details.tier} Meal</p>
                       <p class="text-gray-400 mt-2 text-sm"><em>${details.description}</em></p>`;

            if (details.effect) {
                content += '<div class="mt-2 pt-2 border-t border-gray-600 text-cyan-300 text-xs"><ul class="list-disc list-inside space-y-1">';
                if (details.effect.heal) content += `<li>Heals ${details.effect.heal} HP</li>`;
                if (details.effect.buffs) {
                    details.effect.buffs.forEach(b => {
                        const stat = b.stat.replace(/_/g, ' ');
                        const val = (b.stat === 'movement_speed')
                            ? `+${b.value}`
                            : (b.stat.includes('regen_percent') ? `+${Math.round(b.value * 100)}%` : `+${((b.value - 1) * 100).toFixed(0)}%`);
                        content += `<li>${val} ${capitalize(stat)} (${b.duration} enc)</li>`;
                    });
                }
                if (details.effect.type === 'full_restore') content += `<li>Full HP/MP Restore</li>`;
                content += '</ul></div>';
            }
        }
        // 3. General Equipment, Consumables & Casino Tools
        else {
            details = getItemDetails(itemKey);
            if (!details) return;

            content = `<h4 class="font-bold mb-1" style="color: var(--text-accent);">${details.name}</h4>`;

            let typeLabel = details.rarity || 'Common';
            if (details.class) typeLabel += ` | ${details.class}`;
            content += `<p class="text-xs mb-2 text-gray-400">${typeLabel}</p>`;

            // Stored Enchantment Badge
            const infusedElement = player?.enchantments?.[itemKey];
            if (infusedElement && infusedElement !== 'none') {
                content += `<p class="text-xs font-bold text-cyan-300 mb-2 border-b border-cyan-900 pb-1">Infused: ${capitalize(infusedElement)}</p>`;
            }

            if (details.damage) content += `<p>Damage: ${details.damage[0]}d${details.damage[1]}</p>`;
            if (details.range) content += `<p class="text-yellow-200">Range: ${details.range}</p>`;

            // Physical / Magic Defense Split
            if (details.defense !== undefined || details.magicDefense !== undefined) {
                const phys = details.defense || 0;
                const mag = details.magicDefense || 0;
                if (mag > 0) {
                    content += `<div class="grid grid-cols-2 gap-x-2 text-sm">
                                    <span>Phys Def: <span class="text-gray-300">${phys}</span></span>
                                    <span>Mag Def: <span class="text-purple-300">${mag}</span></span>
                                </div>`;
                } else {
                    content += `<p>Defense: ${phys}</p>`;
                }
            }

            if (details.amount && details.type === 'healing') content += `<p class="text-green-400">Heals: ${details.amount} HP</p>`;
            if (details.mp_restore) content += `<p class="text-blue-400">Restores: ${details.mp_restore} MP</p>`;
            if (details.type === 'mana_restore') content += `<p class="text-blue-400">Restores: ${details.amount} MP</p>`;

            // Secondary Effects List
            const effectList = [];
            const e = details.effect;

            if (e) {
                if (e.critChance) effectList.push(`Crit: +${Math.round(e.critChance * 100)}% (x${e.critMultiplier || 1.5})`);
                if (e.lifesteal) effectList.push(`Lifesteal: ${Math.round(e.lifesteal * 100)}%`);
                if (e.paralyzeChance) effectList.push(`Paralyze: ${Math.round(e.paralyzeChance * 100)}%`);
                if (e.toxicChance) effectList.push(`Toxic: ${Math.round(e.toxicChance * 100)}%`);
                if (e.armorPierce) effectList.push(`Pierce: ${Math.round(e.armorPierce * 100)}% Def`);

                if (e.spell_amp) effectList.push(`Spell Power: +${e.spell_amp} Dice`);
                if (e.mana_discount) effectList.push(`Spell Cost: -${e.mana_discount} MP`);
                if (e.hp_regen_percent) effectList.push(`HP Regen: +${Math.round(e.hp_regen_percent * 100)}%`);
                if (e.mp_regen_percent) effectList.push(`MP Regen: +${Math.round(e.mp_regen_percent * 100)}%`);

                if (e.type === 'dodge') effectList.push(`Dodge: +${Math.round(e.chance * 100)}%`);
                if (e.blockChance) effectList.push(`Block: +${Math.round(e.blockChance * 100)}%`);
                if (e.type === 'reflect') effectList.push(`Reflect: ${Math.round(e.amount * 100)}% Dmg`);

                if (e.type === 'parry') {
                    let pMsg = `Parry: ${Math.round(e.chance * 100)}%`;
                    if (e.parryDamage) pMsg += ` (Riposte: +${e.parryDamage[0]}d${e.parryDamage[1]})`;
                    effectList.push(pMsg);
                }

                if (e.mana_discount_flat) effectList.push(`Spell Cost: -${e.mana_discount_flat} MP`);
                if (e.movement_speed) effectList.push(`Move Speed: +${e.movement_speed}`);
                if (e.type === 'debuff_resist') effectList.push(`Debuff Resist: ${Math.round(e.chance * 100)}%`);

                if (typeof e.type === 'string' && e.type.startsWith('temp_') && e.stat && e.multiplier) {
                    effectList.push(`Buff: +${Math.round((e.multiplier - 1) * 100)}% ${capitalize(e.stat)} (${e.duration} enc)`);
                }
            }

            if (details.blockChance && (!e || !e.blockChance)) {
                effectList.push(`Block: +${Math.round(details.blockChance * 100)}%`);
            }

            if (effectList.length > 0) {
                content += '<div class="mt-2 pt-2 border-t border-gray-600 text-cyan-300 text-xs"><ul class="list-disc list-inside space-y-1">';
                effectList.forEach(eff => content += `<li>${eff}</li>`);
                content += '</ul></div>';
            }

            const descText = details.description || details.desc || '';
            if (descText) {
                content += `<p class="text-gray-400 mt-2 text-sm"><em>${descText}</em></p>`;
            }
        }

        el.innerHTML = content;
        el.style.display = 'block';
        activeTooltipItem = itemKey;
        _positionTooltip(el, posEvent);
    });
}

function hideTooltip(immediate = false) {
    if (simpleTooltipTimer) {
        clearTimeout(simpleTooltipTimer);
        simpleTooltipTimer = null;
    }
    if (tooltipHideGraceTimer) {
        clearTimeout(tooltipHideGraceTimer);
        tooltipHideGraceTimer = null;
    }

    const performHide = () => {
        if (tooltipHoverDelayTimer) {
            clearTimeout(tooltipHoverDelayTimer);
            tooltipHoverDelayTimer = null;
        }
        pendingTooltipKey = null;
        const el = $('#tooltip');
        if (el) el.style.display = 'none';
        activeTooltipItem = null;
    };

    if (immediate) {
        performHide();
    } else {
        // Brief 40ms grace avoids cancelling countdowns when moving across child spans inside one card
        tooltipHideGraceTimer = setTimeout(() => {
            tooltipHideGraceTimer = null;
            performHide();
        }, 40);
    }
}

/**
 * Formats an entity's statusEffects map into an HTML list for tooltips.
 */
function _buildStatusEffectListHtml(statusEffects, isHostile = false) {
    if (!statusEffects) return '';
    let effectList = '';

    for (const k in statusEffects) {
        const eff = statusEffects[k];
        if (!eff) continue;

        const dur = (eff.duration && eff.duration !== Infinity) ? ` (${eff.duration})` : '';
        const stacks = eff.stacks ? ` (x${eff.stacks})` : '';
        const name = eff.name || capitalize(k.replace(/buff_|debuff_/g, '').replace(/_/g, ' '));
        const isBuff = k.startsWith('buff_') || eff.type === 'buff' || ['enrage', 'stonehide'].includes(k);
        const color = isBuff ? 'text-green-400' : 'text-red-400';

        let icon = (typeof STATUS_ICONS !== 'undefined' && STATUS_ICONS[k]) ? STATUS_ICONS[k] : (eff.icon || '');
        if (!icon) {
            icon = isBuff ? (isHostile ? '✨' : '🛡️') : '💀';
        }

        effectList += `<li class="${color}">${icon} ${name}${stacks}${dur}</li>`;
    }

    if (!effectList) return '';
    return `<div class="mt-2 pt-2 border-t border-gray-600 text-xs"><ul class="list-disc list-inside">${effectList}</ul></div>`;
}

function showEnemyInfo(enemy, event) {
    const el = $('#tooltip');
    if (!el || !enemy) return;

    const key = `enemy-${enemy.id || `${enemy.name}_${enemy.x}_${enemy.y}`}`;
    if (event?.type === 'click' && el.style.display === 'block' && activeTooltipItem === key) {
        hideEnemyInfo();
        return;
    }

    _scheduleTooltipDisplay(key, event, (posEvent) => {
        if (!enemy.isAlive?.()) return;
        let content = `<h4 class="font-bold text-red-400 mb-1">${enemy.name}</h4>
                       <p class="text-xs text-gray-400 mb-2">${enemy.rarityData?.name || 'Monster'}</p>
                       <p>HP: ${enemy.hp} / ${enemy.maxHp}</p>`;

        content += _buildStatusEffectListHtml(enemy.statusEffects, true);
        if (enemy.isMarked) {
            content += `<div class="mt-2 pt-2 border-t border-gray-600 text-xs text-yellow-400">🎯 Marked</div>`;
        }

        el.innerHTML = content;
        el.style.display = 'block';
        activeTooltipItem = key;
        _positionTooltip(el, posEvent);
    });
}

function hideEnemyInfo() {
    hideTooltip(true);
}

function showPlayerInfo(playerEntity, event) {
    const el = $('#tooltip');
    if (!el || !playerEntity) return;

    const key = 'player-self';
    if (event?.type === 'click' && el.style.display === 'block' && activeTooltipItem === key) {
        hideTooltip(true);
        return;
    }

    _scheduleTooltipDisplay(key, event, (posEvent) => {
        let content = `<h4 class="font-bold text-green-400 mb-1">${playerEntity.name}</h4>
                       <p class="text-xs text-gray-400 mb-2">You</p>
                       <p>HP: ${playerEntity.hp} / ${playerEntity.maxHp}</p>
                       <p>MP: ${playerEntity.mp} / ${playerEntity.maxMp}</p>`;

        content += _buildStatusEffectListHtml(playerEntity.statusEffects, false);

        el.innerHTML = content;
        el.style.display = 'block';
        activeTooltipItem = key;
        _positionTooltip(el, posEvent);
    });
}

function showAllyInfo(ally, event, forceShow = false) {
    const el = $('#tooltip');
    if (!el || !ally) return;

    const key = `ally-${ally.name}`;
    if (event?.type === 'click' && el.style.display === 'block' && activeTooltipItem === key && !forceShow) {
        hideTooltip(true);
        return;
    }

    _scheduleTooltipDisplay(key, event, (posEvent) => {
        let content = `<h4 class="font-bold text-blue-400 mb-1">${ally.name} (Lvl ${ally.level})</h4>
                       <p class="text-xs text-gray-400 mb-2">${ally.class}</p>
                       <p>HP: ${ally.hp}/${ally.maxHp} | MP: ${ally.mp}/${ally.maxMp}</p>`;

        content += _buildStatusEffectListHtml(ally.statusEffects, false);
        content += `<div class="mt-2 pt-2 border-t border-gray-600 text-xs">
            <p>Wpn: ${ally.equippedWeapon?.name || 'None'}</p>
            <p>Arm: ${ally.equippedArmor?.name || 'None'}</p>
        </div>`;

        el.innerHTML = content;
        el.style.display = 'block';
        activeTooltipItem = key;
        _positionTooltip(el, posEvent);
    });
}

function showBiomeTooltip(biomeKey, event) {
    const el = $('#tooltip');
    if (!el || typeof BIOMES === 'undefined') return;

    if (event?.type === 'click' && el.style.display === 'block' && activeTooltipItem === biomeKey) {
        hideTooltip(true);
        return;
    }

    const biome = BIOMES[biomeKey];
    if (!biome) return;

    _scheduleTooltipDisplay(biomeKey, event, (posEvent) => {
        const clears = player?.biomeClears?.[biomeKey] || 0;
        let content = `<h4 class="font-bold mb-1" style="color: var(--text-accent);">${biome.name} (Tier ${biome.tier})</h4>
                       <p class="text-xs text-gray-400 mb-2"><em>${biome.description}</em></p>
                       <p class="text-sm">Clears: ${clears}</p>`;

        if (clears >= 10 && typeof MONSTER_SPECIES !== 'undefined') {
            content += `<div class="mt-2 pt-2 border-t border-gray-600"><p class="font-semibold text-sm">Known Enemies:</p><div class="flex flex-wrap gap-1 mt-1">`;
            Object.keys(biome.monsters).forEach(k => {
                const m = MONSTER_SPECIES[k];
                if (m) content += `<span class="text-xs bg-slate-700 px-1 rounded">${m.emoji} ${m.name}</span>`;
            });
            content += `</div></div>`;
        } else {
            content += `<p class="text-xs text-gray-500 mt-2">Clear more to reveal intel.</p>`;
        }

        el.innerHTML = content;
        el.style.display = 'block';
        activeTooltipItem = biomeKey;
        _positionTooltip(el, posEvent);
    });
}

// =============================================================================
// SECTION 6: MODALS
// =============================================================================

/**
 * Displays a styled, Escape/backdrop-dismissible modal dialog.
 */
function showModal(title, message, buttonText = "OK", onConfirm = null) {
    const existing = document.getElementById('simple-modal');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'simple-modal';
    overlay.className = 'fixed inset-0 bg-black/70 flex items-center justify-center z-[100] p-4';

    overlay.innerHTML = `
        <div class="bg-slate-800 p-6 rounded-lg shadow-xl max-w-md w-full text-center border border-slate-600">
            <h2 class="font-medieval text-2xl mb-4 text-yellow-300">${title}</h2>
            <p class="text-gray-300 mb-6">${message}</p>
            <button type="button" id="modal-btn" class="btn btn-primary px-6 py-2">${buttonText}</button>
        </div>`;

    const close = () => {
        overlay.remove();
        document.removeEventListener('keydown', escListener);
    };

    const escListener = (e) => {
        if (e.key === 'Escape') close();
    };

    document.addEventListener('keydown', escListener);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) close();
    });

    document.body.appendChild(overlay);
    const btn = overlay.querySelector('#modal-btn');
    btn.onclick = () => {
        close();
        if (typeof onConfirm === 'function') {
            onConfirm();
        } else if (typeof onConfirm === 'string' && typeof window[onConfirm] === 'function') {
            try {
                window[onConfirm]();
            } catch (e) {
                console.error("Modal callback error:", e);
            }
        }
    };
    btn.focus();
}

// =============================================================================
// SECTION 7: TUTORIAL SYSTEM
// =============================================================================

let tutorialState = {
    isActive: false,
    sequence: [],
    currentIndex: -1,
    currentTriggerController: null,
    flags: new Set()
};

function startTutorialSequence(sequenceKey) {
    if (!isTutorialEnabled || typeof TUTORIAL_SEQUENCES === 'undefined') return;

    if (sequenceKey === 'main_game_screen') {
        const skip = $('#skip-tutorial-btn');
        if (skip) {
            skip.classList.remove('hidden');
            skip.onclick = endTutorial;
        }
    }

    const seq = TUTORIAL_SEQUENCES[sequenceKey];
    if (seq) {
        tutorialState.isActive = true;
        tutorialState.sequence = [...seq];
        tutorialState.currentIndex = -1;
        tutorialState.flags.clear();
        advanceTutorial();
    }
}

function advanceTutorial(param = '') {
    if (!tutorialState.isActive) return;

    if (tutorialState.currentTriggerController) {
        tutorialState.currentTriggerController.abort();
        tutorialState.currentTriggerController = null;
    }

    // Only accept string parameters (guards against DOM Event objects)
    const choiceKey = typeof param === 'string' ? param : '';
    const prev = tutorialState.sequence[tutorialState.currentIndex];

    if (choiceKey && prev?.type === 'choice' && prev.choices?.[choiceKey]) {
        const branch = TUTORIAL_SEQUENCES[prev.choices[choiceKey]] || [];
        const cont = TUTORIAL_SEQUENCES['continue_main_tutorial'] || [];
        tutorialState.sequence.splice(tutorialState.currentIndex + 1, 0, ...branch, ...cont);
    }

    tutorialState.currentIndex++;
    if (tutorialState.currentIndex >= tutorialState.sequence.length) {
        endTutorial();
        return;
    }

    const step = tutorialState.sequence[tutorialState.currentIndex];

    if (step.type === 'trigger_only') {
        if (step.preAction && typeof window[step.preAction] === 'function') {
            window[step.preAction]();
        }
        const box = $('#tutorial-box');
        if (box) box.classList.add('hidden');
        setupTutorialTrigger(step.trigger);
        return;
    }

    if (step.type === 'checkpoint') {
        handleTutorialCheckpoint(step);
        return;
    }

    let content = step.content || '';
    const charName = player?.name || window.tempCreationState?.name || choiceKey;
    if (charName && content) {
        content = content.replace(/<Charname>/g, charName);
    }

    if (step.preAction && typeof window[step.preAction] === 'function') {
        window[step.preAction]();
    }

    showTutorialStep(step, content);

    if (step.type !== 'modal' && step.type !== 'choice') {
        setupTutorialTrigger(step.trigger);
    }
}

/**
 * Handles multi-district tour checkpoints without softlocking if a district
 * button (such as Arcane Quarter at Level 1) is currently locked/hidden.
 */
function handleTutorialCheckpoint(step) {
    const districtMap = {
        commercial_visited: {
            label: 'Commercial District',
            selector: 'button[onclick*="renderCommercialDistrict"]',
            tour: 'commercial_district_tour'
        },
        arcane_visited: {
            label: 'Arcane Quarter',
            selector: 'button[onclick*="renderArcaneQuarter"]',
            tour: 'arcane_district_tour'
        },
        residential_visited: {
            label: 'Residential Area',
            selector: 'button[onclick*="renderResidentialDistrict"]',
            tour: 'residential_district_tour'
        }
    };

    const required = step.requiredFlags || [];
    const remaining = [];

    // Auto-satisfy any district whose button isn't currently unlocked in Town Square
    required.forEach(flag => {
        if (tutorialState.flags.has(flag)) return;
        const info = districtMap[flag];
        if (!info || !document.querySelector(info.selector)) {
            tutorialState.flags.add(flag);
        } else {
            remaining.push({ flag, ...info });
        }
    });

    if (remaining.length === 0) {
        advanceTutorial();
        return;
    }

    // Keep index pointing at this checkpoint so returning to Town Square re-checks it
    tutorialState.currentIndex--;

    const names = remaining.map(r => `<strong>${r.label}</strong>`).join(', ');
    showTutorialStep(
        { ...step, type: 'tooltip' },
        `Explore the town before heading out! Visit: ${names}.`
    );

    const nextBtn = $('#tutorial-next-btn');
    if (nextBtn) nextBtn.style.display = 'none';

    tutorialState.currentTriggerController = new AbortController();
    const { signal } = tutorialState.currentTriggerController;

    remaining.forEach(item => {
        const btn = document.querySelector(item.selector);
        if (!btn) return;
        btn.addEventListener('click', () => {
            const tourSteps = TUTORIAL_SEQUENCES[item.tour] || [];
            tutorialState.sequence.splice(tutorialState.currentIndex + 1, 0, ...tourSteps);
            advanceTutorial();
        }, { once: true, signal });
    });
}

function showTutorialStep(step, content) {
    const box = $('#tutorial-box');
    const text = $('#tutorial-text');
    const nextBtn = $('#tutorial-next-btn');
    const choices = $('#tutorial-choice-buttons');
    if (!box || !text || !nextBtn || !choices) return;

    text.innerHTML = content || '';
    box.classList.remove('hidden');
    choices.innerHTML = '';
    nextBtn.style.display = 'none';
    box.className = box.className.replace(/arrow-\w+/g, '').trim();

    if (step.type === 'modal' || step.type === 'choice') {
        box.style.cssText = "position:fixed; top:50%; left:50%; transform:translate(-50%, -50%); opacity:1; z-index:110;";

        if (step.type === 'choice') {
            Object.keys(step.choices).forEach(c => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'btn btn-primary text-sm py-1 px-3';
                btn.textContent = c;
                btn.onclick = () => advanceTutorial(c);
                choices.appendChild(btn);
            });
        } else {
            nextBtn.style.display = 'block';
            nextBtn.onclick = () => {
                if (step.nextButtonAction) {
                    const fnName = step.nextButtonAction.replace(/\(\)\s*;?$/, '');
                    if (typeof window[fnName] === 'function') {
                        window[fnName]();
                        return;
                    }
                }
                advanceTutorial();
            };
        }
        return;
    }

    const target = step.targetId ? document.querySelector(step.targetId) : null;
    if (!target) {
        advanceTutorial();
        return;
    }

    const tRect = target.getBoundingClientRect();
    const bRect = box.getBoundingClientRect();
    const offset = 15;
    const margin = 10;
    const pos = step.position || 'right';
    let top;
    let left;

    box.style.position = 'fixed';
    box.style.zIndex = '105';

    if (pos === 'left') {
        left = tRect.left - bRect.width - offset;
        top = tRect.top + (tRect.height / 2) - (bRect.height / 2);
        box.classList.add('arrow-right');
    } else if (pos === 'top') {
        left = tRect.left + (tRect.width / 2) - (bRect.width / 2);
        top = tRect.top - bRect.height - offset;
        box.classList.add('arrow-bottom');
    } else if (pos === 'bottom') {
        left = tRect.left + (tRect.width / 2) - (bRect.width / 2);
        top = tRect.bottom + offset;
        box.classList.add('arrow-top');
    } else {
        left = tRect.right + offset;
        top = tRect.top + (tRect.height / 2) - (bRect.height / 2);
        box.classList.add('arrow-left');
    }

    // Clamp inside viewport
    left = Math.max(margin, Math.min(left, window.innerWidth - bRect.width - margin));
    top = Math.max(margin, Math.min(top, window.innerHeight - bRect.height - margin));

    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
    box.style.transform = '';
    box.style.opacity = '1';
}

function setupTutorialTrigger(trigger) {
    const nextBtn = $('#tutorial-next-btn');
    if (nextBtn) {
        if (trigger) {
            nextBtn.style.display = 'none';
        } else {
            nextBtn.style.display = 'block';
            nextBtn.onclick = () => advanceTutorial();
        }
    }

    tutorialState.currentTriggerController = new AbortController();
    const { signal } = tutorialState.currentTriggerController;
    if (!trigger) return;

    if (trigger.type === 'click') {
        const targets = document.querySelectorAll(trigger.targetId);
        targets.forEach(el => {
            el.addEventListener('click', () => {
                if (trigger.setFlag) tutorialState.flags.add(trigger.setFlag);
                if (trigger.nextSequence && typeof TUTORIAL_SEQUENCES !== 'undefined') {
                    const next = TUTORIAL_SEQUENCES[trigger.nextSequence] || [];
                    tutorialState.sequence.splice(tutorialState.currentIndex + 1, 0, ...next);
                }
                advanceTutorial();
            }, { once: true, signal });
        });
    } else if (trigger.type === 'input') {
        const el = document.querySelector(trigger.targetId);
        if (el) {
            el.addEventListener('input', () => advanceTutorial(), { once: true, signal });
        }
    }
}

/**
 * Tutorial preAction hook referenced by dialogue.js to ensure Wilderness is clickable.
 */
function enableWilderness() {
    const btn = document.querySelector('button[onclick*="renderWildernessMenu"]');
    if (btn) btn.disabled = false;
}

function completeBattleTutorial() {
    endTutorial();
    if (typeof renderTownSquare === 'function') renderTownSquare();
}

function tutorial_callInitGame() {
    if (window.tempCreationState) {
        const s = window.tempCreationState;
        endTutorial();
        setTimeout(() => initGame(s.name, s.gender, s.race, s.class, s.background, s.difficulty, s.elementalAffinity), 0);
        window.tempCreationState = null;
    } else {
        window.location.hash = 'menu';
    }
}

function endTutorial() {
    const box = $('#tutorial-box');
    const skip = $('#skip-tutorial-btn');
    if (box) box.classList.add('hidden');
    if (skip) skip.classList.add('hidden');

    tutorialState.isActive = false;
    tutorialState.sequence = [];
    if (tutorialState.currentTriggerController) {
        tutorialState.currentTriggerController.abort();
        tutorialState.currentTriggerController = null;
    }
    enableWilderness();
}

// =============================================================================
// SECTION 8: DEVELOPER DEBUG CONSOLE
// =============================================================================

let logChanceCalculations = false;
let debugInitialized = false;
let isDebugMinimized = false;

const debugPanelState = {
    isDragging: false,
    startX: 0,
    startY: 0,
    initialLeft: 0,
    initialTop: 0,
    lastHeight: '66vh'
};

function toggleLogChanceCalculations() {
    logChanceCalculations = !logChanceCalculations;
    const btn = document.getElementById('debug-log-chance-toggle');
    if (btn) {
        btn.textContent = `Log Chance: ${logChanceCalculations ? 'ON' : 'OFF'}`;
        btn.classList.toggle('bg-green-600', logChanceCalculations);
    }
}

function toggleDebug() {
    isDebugVisible = !isDebugVisible;
    const panel = $('#debug-panel');
    if (!panel) return;

    panel.classList.toggle('hidden', !isDebugVisible);

    if (isDebugVisible) {
        if (!debugInitialized) {
            initDebugDraggable();
            debugInitialized = true;
        }
        updateDebugView();
        updateDebugAddItemOptions();
        populateDebugStatInputs();
        if (typeof window.updateDebugBossOrder === 'function') {
            window.updateDebugBossOrder();
        }
    }
}

function updateDebugView() {
    if (!isDebugVisible || !player) return;
    const contentEl = $('#debug-content');
    if (!contentEl) return;

    try {
        const seen = new WeakSet();
        contentEl.textContent = JSON.stringify({ player, gameState, currentEnemies }, (k, v) => {
            if (k === 'source' || k === 'target' || k === 'owner') {
                return (typeof Entity !== 'undefined' && v instanceof Entity) ? `Entity(${v.name})` : v;
            }
            if (typeof v === 'object' && v !== null) {
                if (seen.has(v)) return '[Circular]';
                seen.add(v);
            }
            return v;
        }, 2);
    } catch (err) {
        contentEl.textContent = `State dump error: ${err.message}`;
    }
}

function updateDebugAddItemOptions() {
    if (!isDebugVisible) return;
    const sel = $('#debug-item-select');
    if (!sel) return;

    sel.innerHTML = '';
    const cats = {};
    if (typeof WEAPONS !== 'undefined') cats['Weapons'] = WEAPONS;
    if (typeof CATALYSTS !== 'undefined') cats['Catalysts'] = CATALYSTS;
    if (typeof ARMOR !== 'undefined') cats['Armor'] = ARMOR;
    if (typeof SHIELDS !== 'undefined') cats['Shields'] = SHIELDS;
    if (typeof LURES !== 'undefined') cats['Lures'] = LURES;
    if (typeof ITEMS !== 'undefined') cats['Items'] = ITEMS;

    for (const cat in cats) {
        const grp = document.createElement('optgroup');
        grp.label = cat;
        Object.keys(cats[cat]).sort().forEach(k => {
            const item = cats[cat][k];
            if (item && item.name) {
                const opt = document.createElement('option');
                opt.value = k;
                opt.textContent = item.name;
                grp.appendChild(opt);
            }
        });
        sel.appendChild(grp);
    }
}

function debugAddItem() {
    if (!player) return;
    const sel = $('#debug-item-select');
    const k = sel ? sel.value : null;
    if (k) {
        player.addToInventory(k);
        if (gameState.currentView === 'inventory' && typeof renderInventory === 'function') {
            renderInventory();
        }
        updateDebugView();
    }
}

function populateDebugStatInputs() {
    if (!isDebugVisible || !player) return;

    const keys = [
        'level', 'gold', 'xp', 'statPoints', 'hp', 'mp', 'xpMultiplier',
        'vigor', 'focus', 'stamina', 'strength', 'intelligence', 'luck'
    ];

    keys.forEach(id => {
        const el = $(`#debug-${id}`);
        if (el) {
            el.value = player[id] !== undefined ? player[id] : (id === 'xpMultiplier' ? 1 : 0);
        }
    });
}

function debugUpdateVariables() {
    if (!player) return;

    const keys = [
        'level', 'gold', 'xp', 'statPoints', 'hp', 'mp', 'xpMultiplier',
        'vigor', 'focus', 'stamina', 'strength', 'intelligence', 'luck'
    ];

    keys.forEach(key => {
        const el = $(`#debug-${key}`);
        if (!el) return;
        const val = key === 'xpMultiplier' ? parseFloat(el.value) : parseInt(el.value, 10);
        player[key] = isNaN(val) ? (key === 'xpMultiplier' ? 1 : 0) : val;
    });

    // Recompute totalXp to match the edited level & xp so loadGameFromKey() won't revert it
    let syncedTotalXp = Math.max(0, player.xp || 0);
    for (let lvl = 1; lvl < Math.max(1, player.level); lvl++) {
        syncedTotalXp += player.calculateXpToNextLevel(lvl);
    }
    player.totalXp = syncedTotalXp;

    player.xpToNextLevel = player.calculateXpToNextLevel();
    player.recalculateGrowthBonuses();
    if (typeof player.recalculateSkillPoints === 'function') player.recalculateSkillPoints();
    if (typeof updatePlayerTier === 'function') updatePlayerTier();

    updateStatsView();
    updateDebugView();
    addToLog("Stats updated from Debug Panel.", "text-purple-400");
}

window.updateDebugBossOrder = function() {
    const container = document.getElementById('debug-boss-order');
    if (!container) return;

    const dungeon = typeof DUNGEONS !== 'undefined' ? DUNGEONS[gameState.currentDungeon] : null;

    if (dungeon && gameState.currentBossDeck) {
        const interval = dungeon.randomizationInterval || 20;
        let html = '<div class="space-y-1">';

        gameState.currentBossDeck.forEach((bossKey, index) => {
            const floor = (index + 1) * interval;
            const bossName = (typeof MONSTER_SPECIES !== 'undefined' && MONSTER_SPECIES[bossKey])
                ? MONSTER_SPECIES[bossKey].name
                : bossKey;

            html += `<div class="flex justify-between border-b border-gray-800 pb-1">
                        <span class="text-gray-400">Floor ${floor}</span>
                        <span class="text-white font-bold text-right">${bossName}</span>
                     </div>`;
        });

        const apexMilestone = dungeon.milestones?.[dungeon.maxFloor];
        if (apexMilestone) {
            const apexKey = apexMilestone.enemy;
            const apexName = (typeof MONSTER_SPECIES !== 'undefined' && MONSTER_SPECIES[apexKey])
                ? MONSTER_SPECIES[apexKey].name
                : apexKey;

            html += `<div class="flex justify-between pt-1">
                        <span class="text-gray-400">Floor ${dungeon.maxFloor}</span>
                        <span class="text-yellow-400 font-bold text-right">${apexName}</span>
                     </div>`;
        }

        html += '</div>';
        container.innerHTML = html;
    } else {
        container.innerHTML = '<span class="text-gray-500 italic">Not inside a randomized dungeon.</span>';
    }
};

function initDebugDraggable() {
    const panel = document.getElementById('debug-panel');
    const header = document.getElementById('debug-header');
    if (!panel || !header) return;

    header.addEventListener('mousedown', (e) => {
        if (e.target.tagName === 'BUTTON') return;
        debugPanelState.isDragging = true;
        debugPanelState.startX = e.clientX;
        debugPanelState.startY = e.clientY;

        // Use bounding rect instead of computedStyle.left (which is 'auto' initially)
        const rect = panel.getBoundingClientRect();
        debugPanelState.initialLeft = rect.left;
        debugPanelState.initialTop = rect.top;

        panel.style.right = 'auto';
        panel.style.bottom = 'auto';
        panel.style.left = `${rect.left}px`;
        panel.style.top = `${rect.top}px`;

        document.body.style.userSelect = 'none';
    });

    document.addEventListener('mousemove', (e) => {
        if (!debugPanelState.isDragging) return;
        const dx = e.clientX - debugPanelState.startX;
        const dy = e.clientY - debugPanelState.startY;
        panel.style.left = `${debugPanelState.initialLeft + dx}px`;
        panel.style.top = `${debugPanelState.initialTop + dy}px`;
    });

    document.addEventListener('mouseup', () => {
        if (!debugPanelState.isDragging) return;
        debugPanelState.isDragging = false;
        document.body.style.userSelect = '';
    });
}

function toggleDebugMinimize() {
    const panel = document.getElementById('debug-panel');
    const body = document.getElementById('debug-body');
    const btn = document.getElementById('debug-minimize-btn');
    if (!panel || !body || !btn) return;

    isDebugMinimized = !isDebugMinimized;

    if (isDebugMinimized) {
        debugPanelState.lastHeight = panel.style.height;
        body.style.display = 'none';
        panel.style.height = 'auto';
        panel.style.resize = 'none';
        btn.textContent = '+';
    } else {
        body.style.display = 'flex';
        panel.style.height = debugPanelState.lastHeight || '66vh';
        panel.style.resize = 'both';
        btn.textContent = '_';
    }
}

// =============================================================================
// SECTION 9: SKILL TREE VIEWPORT GESTURES
// =============================================================================

/**
 * Registers double-tap (mobile) and double-click (desktop) to re-center the
 * Skill Tree only when interacting with the open canvas background.
 */
function setupSkillTreeDoubleTap() {
    const container = document.getElementById('main-view');
    if (!container) {
        console.warn("Setup Failed: 'main-view' container not found.");
        return;
    }

    let lastTapTime = 0;

    const isCanvasBackground = (target) =>
        target && (target.id === 'skill-tree-viewport' || target.id === 'skill-tree-content');

    container.addEventListener('touchend', (e) => {
        if (typeof gameState === 'undefined' || gameState.currentView !== 'skill_tree') return;
        if (e.touches.length > 0 || !isCanvasBackground(e.target)) return;

        const currentTime = Date.now();
        const tapLength = currentTime - lastTapTime;

        if (tapLength < 300 && tapLength > 0) {
            if (e.cancelable) e.preventDefault();
            e.stopPropagation();
            resetSkillTreeView();
            lastTapTime = 0;
            return;
        }
        lastTapTime = currentTime;
    });

    container.addEventListener('dblclick', (e) => {
        if (typeof gameState === 'undefined' || gameState.currentView !== 'skill_tree') return;
        if (!isCanvasBackground(e.target)) return;

        e.preventDefault();
        resetSkillTreeView();
    });
}

/**
 * Resets Skill Tree zoom and pan offsets back to the root node.
 */
function resetSkillTreeView() {
    if (typeof window.centerSkillTreeView === 'function') {
        window.centerSkillTreeView(false);
        return;
    }

    if (typeof gameState !== 'undefined' && gameState.skillTreeConfig) {
        gameState.skillTreeConfig.zoom = null;
        gameState.skillTreeConfig.x = null;
        gameState.skillTreeConfig.y = null;
    }

    if (typeof renderSkillTree === 'function') {
        renderSkillTree();
    }
}

// =============================================================================
// SECTION 10: COMBAT VFX & ANIMATION ENGINE
// Renders floating numbers, directional lunges, elemental projectiles, impact
// rings, and screen shakes on fixed viewport overlays so grid redraws never
// interrupt active animations.
// =============================================================================
// SECTION 10: 2.5D COMBAT VFX & LIVE ANIMATION ENGINE
// Renders parabolic movement hops, distinct melee animations (slash, pierce,
// bludgeon), ranged projectiles, arcane magic casts, sky-strikes, particle
// fountains, death dissolutions, and floating numbers color-coded by element.
// =============================================================================

const ELEMENT_VFX_THEMES = {
    fire:      { color: '#ef4444', secondary: '#fb923c', core: '#fef08a', glow: 'rgba(239, 68, 68, 0.92)',   icon: '🔥', particle: '#f97316' },
    water:     { color: '#3b82f6', secondary: '#38bdf8', core: '#e0f2fe', glow: 'rgba(59, 130, 246, 0.92)',  icon: '💧', particle: '#60a5fa' },
    earth:     { color: '#d97706', secondary: '#a16207', core: '#fef3c7', glow: 'rgba(217, 119, 6, 0.92)',   icon: '🪨', particle: '#f59e0b' },
    wind:      { color: '#14b8a6', secondary: '#5eead4', core: '#ccfbf1', glow: 'rgba(20, 184, 166, 0.92)',  icon: '💨', particle: '#2dd4bf' },
    lightning: { color: '#facc15', secondary: '#fde047', core: '#ffffff', glow: 'rgba(250, 204, 21, 0.96)',  icon: '⚡', particle: '#fef08a' },
    nature:    { color: '#22c55e', secondary: '#86efac', core: '#dcfce7', glow: 'rgba(34, 197, 94, 0.92)',   icon: '🌿', particle: '#4ade80' },
    light:     { color: '#fde047', secondary: '#ffffff', core: '#ffffff', glow: 'rgba(254, 240, 138, 0.98)', icon: '✨', particle: '#fef9c3' },
    void:      { color: '#a855f7', secondary: '#7e22ce', core: '#f3e8ff', glow: 'rgba(168, 85, 247, 0.95)',  icon: '⚫', particle: '#c084fc' },
    healing:   { color: '#4ade80', secondary: '#86efac', core: '#f0fdf4', glow: 'rgba(74, 222, 128, 0.92)',  icon: '💚', particle: '#86efac' },
    physical:  { color: '#e2e8f0', secondary: '#94a3b8', core: '#ffffff', glow: 'rgba(226, 232, 240, 0.85)', icon: '⚔️', particle: '#f1f5f9' },
    none:      { color: '#e2e8f0', secondary: '#94a3b8', core: '#ffffff', glow: 'rgba(226, 232, 240, 0.85)', icon: '💥', particle: '#e2e8f0' }
};

window._battleEntityRects = null;

function _getElementTheme(element) {
    const key = String(element || 'none').toLowerCase();
    return ELEMENT_VFX_THEMES[key] || ELEMENT_VFX_THEMES.none;
}

/**
 * Checks whether battle animations are enabled (defaults ON unless toggled off
 * via the in-battle FX pill, so Windows desktop settings never silently hide VFX).
 */
function _prefersReducedMotion() {
    if (typeof window === 'undefined') return false;
    try {
        return localStorage.getItem('cocBattleVfxEnabled') === 'false';
    } catch (e) {
        return false;
    }
}

window.toggleBattleAnimations = function() {
    const currentlyDisabled = _prefersReducedMotion();
    const nextEnabled = currentlyDisabled;
    try { localStorage.setItem('cocBattleVfxEnabled', String(nextEnabled)); } catch (e) {}
    document.body.classList.toggle('coc-vfx-off', !nextEnabled);
    const btn = document.getElementById('battle-vfx-toggle-btn');
    if (btn) btn.classList.toggle('active', nextEnabled);
};

/**
 * Maps a weapon and attack distance to one of: 'slash', 'pierce', 'bludgeon', or 'projectile'.
 */
function getWeaponAttackStyle(weapon, distance = 1) {
    if (!weapon) return 'bludgeon';
    const wClass = weapon.class || 'Unarmed';
    const wKey = (weapon.key || '').toLowerCase();

    if (wClass === 'Bow') return 'projectile';
    if (wClass === 'Dagger') return distance > 1 ? 'projectile' : 'pierce';
    if (wClass === 'Lance') {
        const isThrownSpear = wKey === 'lightning_javelin' || wKey === 'divine_thunderbolt';
        return (distance > 3 || (isThrownSpear && distance > 1)) ? 'projectile' : 'pierce';
    }
    if (wClass === 'Thrusting Sword') return 'pierce';
    if (wClass === 'Hammer' || wClass === 'Unarmed') return 'bludgeon';
    if (wClass === 'Hand-to-Hand') {
        return wKey.includes('claw') ? 'slash' : 'bludgeon';
    }
    if (['Longsword', 'Curved Sword', 'Axe', 'Reaper'].includes(wClass)) return 'slash';
    return 'slash';
}

/**
 * Maps an enemy attack to 'magic', 'projectile', 'slash', 'pierce', or 'bludgeon'.
 */
function getEnemyAttackStyle(enemy, isMagic = false, distance = 1) {
    if (isMagic) return 'magic';
    if (distance > 1) return 'projectile';
    const key = (enemy?.speciesData?.key || '').toLowerCase();
    const mClass = enemy?.speciesData?.class || '';
    if (['unicorn', 'lightning_ram', 'cave_spider'].includes(key)) return 'pierce';
    if (mClass === 'Construct' || ['mountain_goliath', 'one_eyed_troll', 'talos', 'adamantis'].includes(key)) return 'bludgeon';
    return 'slash';
}

/**
 * Switches the live battle camera between '2.5d' (Diorama), 'iso' (Isometric), and '2d'.
 */
window.setBattleCameraMode = function(mode) {
    if (!['2.5d', 'iso', '2d'].includes(mode)) mode = '2.5d';
    if (typeof gameState !== 'undefined') gameState.battleCameraMode = mode;
    try { localStorage.setItem('cocBattleCameraMode', mode); } catch (e) {}

    const stage = document.getElementById('battle-stage');
    if (stage) {
        stage.setAttribute('data-camera', mode);
        stage.querySelectorAll('.camera-mode-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.cam === mode);
        });
    }
    if (typeof fitBattleGridToStage === 'function') {
        fitBattleGridToStage();
    }
    if (typeof applyBattlefieldTransform === 'function') {
        applyBattlefieldTransform(false);
    }
    // Reset cached positions so camera change doesn't fake a hop animation
    window._battleEntityRects = null;
};

/**
 * Applies the current battlefield zoom and pan offsets onto #battle-stage.
 * Resizes the grid natively when `updateLayout` is true so emojis stay sharp.
 */
window.applyBattlefieldTransform = function(resetSnapshot = true, updateLayout = true) {
    const stage = document.getElementById('battle-stage');
    if (!stage || typeof gameState === 'undefined') return;

    const zoom = Math.min(2.4, Math.max(0.7, Number(gameState.battleZoom) || 1));
    gameState.battleZoom = zoom;

    if (updateLayout && typeof fitBattleGridToStage === 'function') {
        fitBattleGridToStage();
    }

    const maxPanX = zoom > 1 ? Math.round((stage.clientWidth * 0.48) * (zoom - 1)) : 0;
    const maxPanY = zoom > 1 ? Math.round((stage.clientHeight * 0.48) * (zoom - 1)) : 0;
    const panX = Math.max(-maxPanX, Math.min(maxPanX, Number(gameState.battlePanX) || 0));
    const panY = Math.max(-maxPanY, Math.min(maxPanY, Number(gameState.battlePanY) || 0));
    gameState.battlePanX = panX;
    gameState.battlePanY = panY;

    stage.style.setProperty('--board-zoom', zoom.toFixed(3));
    stage.style.setProperty('--board-pan-x', `${Math.round(panX)}px`);
    stage.style.setProperty('--board-pan-y', `${Math.round(panY)}px`);
    stage.style.cursor = zoom > 1.02 ? 'grab' : '';

    const readout = document.getElementById('battle-zoom-readout');
    if (readout) {
        readout.textContent = `${Math.round(zoom * 100)}%`;
        readout.classList.toggle('active', Math.abs(zoom - 1) > 0.02);
    }

    if (resetSnapshot) {
        window._battleEntityRects = null;
    }
};

/**
 * Zooms the battlefield in or out by `delta` (e.g., +0.2 or -0.2).
 */
window.zoomBattlefield = function(delta) {
    if (typeof gameState === 'undefined') return;
    const current = Number(gameState.battleZoom) || 1;
    gameState.battleZoom = Math.min(2.4, Math.max(0.7, Math.round((current + delta) * 100) / 100));
    if (gameState.battleZoom <= 1.01) {
        gameState.battlePanX = 0;
        gameState.battlePanY = 0;
    }
    applyBattlefieldTransform(true);
};

/**
 * Resets battlefield zoom to 100% and centers the board.
 */
window.resetBattlefieldZoom = function() {
    if (typeof gameState === 'undefined') return;
    gameState.battleZoom = 1;
    gameState.battlePanX = 0;
    gameState.battlePanY = 0;
    applyBattlefieldTransform(true);
};

/**
 * Binds mouse-wheel zoom, drag-to-pan (when zoomed in), and 2-finger pinch zoom
 * onto #battle-stage without interfering with tile clicks.
 */
window.initBattleStageZoomPan = function() {
    const stage = document.getElementById('battle-stage');
    if (!stage || stage.dataset.zoomBound === 'true') return;
    stage.dataset.zoomBound = 'true';

    const pointers = new Map();
    let dragging = false;
    let movedFar = false;
    let startX = 0;
    let startY = 0;
    let originPanX = 0;
    let originPanY = 0;
    let prevPinchDist = 0;

    stage.addEventListener('wheel', (e) => {
        if (e.target.closest('#battle-camera-controls')) return;
        e.preventDefault();
        const step = e.deltaY < 0 ? 0.14 : -0.14;
        zoomBattlefield(step);
    }, { passive: false });

    stage.addEventListener('pointerdown', (e) => {
        if (e.target.closest('#battle-camera-controls')) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (pointers.size === 1 && (Number(gameState.battleZoom) || 1) > 1.02) {
            dragging = true;
            movedFar = false;
            startX = e.clientX;
            startY = e.clientY;
            originPanX = Number(gameState.battlePanX) || 0;
            originPanY = Number(gameState.battlePanY) || 0;
        } else if (pointers.size === 2) {
            dragging = false;
            movedFar = true;
            const pts = Array.from(pointers.values());
            prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            stage.classList.add('coc-dragging');
        }
    });

    stage.addEventListener('pointermove', (e) => {
        if (!pointers.has(e.pointerId)) return;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (pointers.size === 2) {
            const pts = Array.from(pointers.values());
            const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            if (prevPinchDist > 0 && dist > 0) {
                const factor = dist / prevPinchDist;
                gameState.battleZoom = Math.min(2.4, Math.max(0.7, (Number(gameState.battleZoom) || 1) * factor));
                applyBattlefieldTransform(true);
            }
            prevPinchDist = dist;
            return;
        }

        if (dragging && pointers.size === 1) {
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            if (!movedFar && Math.hypot(dx, dy) > 8) {
                movedFar = true;
                stage.classList.add('coc-dragging');
            }
            if (movedFar) {
                gameState.battlePanX = originPanX + dx;
                gameState.battlePanY = originPanY + dy;
                applyBattlefieldTransform(true, false);
            }
        }
    });

    const endPointer = (e) => {
        if (!pointers.has(e.pointerId)) return;
        pointers.delete(e.pointerId);
        if (movedFar) {
            window._battlePanSuppressClickUntil = Date.now() + 180;
        }
        if (pointers.size < 2) prevPinchDist = 0;
        if (pointers.size === 0) {
            dragging = false;
            movedFar = false;
            stage.classList.remove('coc-dragging');
        }
    };

    stage.addEventListener('pointerup', endPointer);
    stage.addEventListener('pointercancel', endPointer);
    stage.addEventListener('pointerleave', endPointer);
};

/**
 * Returns the DOM cell element for grid coordinate `(x, y)`.
 */
function getBattleCellElement(gridX, gridY) {
    const grid = document.getElementById('battle-grid');
    if (!grid || typeof gameState === 'undefined' || gameState.gridWidth <= 0) return null;
    if (gridX < 0 || gridY < 0 || gridX >= gameState.gridWidth || gridY >= gameState.gridHeight) return null;
    const cell = grid.children[gridY * gameState.gridWidth + gridX];
    if (cell && cell.classList.contains('grid-cell')) return cell;
    return grid.querySelector(`.grid-cell[data-x="${gridX}"][data-y="${gridY}"]`) || null;
}

/**
 * Returns the persistent `.coc-entity-slot` element for an entity (by ID or grid coords).
 */
function getBattleEntitySlot(gridX, gridY, entityId = null) {
    const layer = document.getElementById('battle-entity-layer');
    if (!layer) return null;
    if (entityId) {
        const byId = layer.querySelector(`.coc-entity-slot[data-entity-id="${entityId}"]:not(.coc-entity-dying)`);
        if (byId) return byId;
    }
    const slots = layer.querySelectorAll(`.coc-entity-slot[data-gx="${gridX}"][data-gy="${gridY}"]:not(.coc-entity-dying)`);
    if (slots.length === 0) return null;
    // Prefer living combatant standees over static props when sharing a tile
    for (const slot of slots) {
        if (slot.dataset.isProp !== 'true') return slot;
    }
    return slots[0];
}

/**
 * Returns the upright screen anchor center for an entity/tile (shifted upward onto the standee torso).
 */
function _getStandeeScreenPoint(gridX, gridY, entityId = null) {
    const slot = getBattleEntitySlot(gridX, gridY, entityId);
    if (slot) {
        const standee = slot.querySelector('.coc-entity-body');
        if (standee) {
            const sr = standee.getBoundingClientRect();
            if (sr.width > 0 && sr.height > 0) {
                return { x: sr.left + sr.width / 2, y: sr.top + sr.height / 2, size: Math.max(sr.width, sr.height) };
            }
        }
    }
    const cell = getBattleCellElement(gridX, gridY);
    if (!cell) return null;
    const standee = cell.querySelector('.coc-entity-body');
    if (standee) {
        const sr = standee.getBoundingClientRect();
        if (sr.width > 0 && sr.height > 0) {
            return { x: sr.left + sr.width / 2, y: sr.top + sr.height / 2, size: Math.max(sr.width, sr.height) };
        }
    }
    const r = cell.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.4, size: Math.max(28, Math.min(r.width, r.height)) };
}

/**
 * Legacy snapshot hook (no-op when persistent #battle-entity-layer is active).
 */
function snapshotBattleEntityPositions() {
    if (document.getElementById('battle-entity-layer')) return;
    if (_prefersReducedMotion()) return;
    const grid = document.getElementById('battle-grid');
    if (!grid) return;

    const map = {};
    grid.querySelectorAll('.coc-standee[data-entity-id]').forEach(el => {
        const id = el.dataset.entityId;
        const body = el.querySelector('.coc-entity-body') || el;
        const rect = body.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            map[id] = {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
                gx: Number(el.dataset.gx),
                gy: Number(el.dataset.gy),
                time: Date.now()
            };
        }
    });
    window._battleEntityRects = map;
}

/**
 * Legacy post-redraw hop hook (no-op when persistent #battle-entity-layer is active).
 */
function playEntityMovementTransitions() {
    if (document.getElementById('battle-entity-layer')) return;
    if (_prefersReducedMotion() || !window._battleEntityRects) return;
    const grid = document.getElementById('battle-grid');
    if (!grid) return;

    const prevMap = window._battleEntityRects;
    const now = Date.now();

    grid.querySelectorAll('.coc-standee[data-entity-id]').forEach(el => {
        const id = el.dataset.entityId;
        const prev = prevMap[id];
        if (!prev || (now - prev.time) > 1200) return;

        const gx = Number(el.dataset.gx);
        const gy = Number(el.dataset.gy);
        if (gx === prev.gx && gy === prev.gy) return;

        const motion = el.querySelector('.coc-standee-motion');
        const body = el.querySelector('.coc-entity-body') || el;
        if (!motion) return;

        const rect = body.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;

        const curX = rect.left + rect.width / 2;
        const curY = rect.top + rect.height / 2;
        const dx = prev.x - curX;
        const dy = prev.y - curY;
        const dist = Math.hypot(dx, dy);
        if (dist < 4) return;

        const isFlying = el.classList.contains('coc-flying');
        const hopHeight = isFlying ? 10 : Math.min(34, Math.max(16, dist * 0.28));
        const duration = Math.min(300, Math.max(150, Math.round(dist * 1.35)));

        // Dust puff at takeoff and landing for grounded units
        if (!isFlying) {
            spawnDustPuff(prev.x, prev.y + 10);
            setTimeout(() => spawnDustPuff(curX, curY + 12), Math.max(100, duration - 40));
        }

        motion.animate([
            { transform: `translate(${dx}px, ${dy}px) scale(0.94, 1.08)` },
            { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - hopHeight}px) scale(1.06, 0.94)`, offset: 0.48 },
            { transform: `translate(0px, 3px) scale(1.12, 0.86)`, offset: 0.86 },
            { transform: 'translate(0px, 0px) scale(1, 1)' }
        ], { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    });
}

/**
 * Spawns tiny ground dust puffs when a grounded character hops or lands.
 */
function spawnDustPuff(screenX, screenY) {
    if (_prefersReducedMotion()) return;
    for (let i = 0; i < 3; i++) {
        const puff = document.createElement('div');
        const angle = (Math.random() * Math.PI) + Math.PI; // spread outward & slightly up
        const dist = 10 + Math.random() * 14;
        const size = 5 + Math.random() * 5;
        puff.className = 'fixed z-[91] pointer-events-none rounded-full';
        puff.style.left = `${screenX}px`;
        puff.style.top = `${screenY}px`;
        puff.style.width = `${size}px`;
        puff.style.height = `${size}px`;
        puff.style.background = 'rgba(203, 213, 225, 0.55)';
        puff.style.filter = 'blur(1px)';
        document.body.appendChild(puff);

        const tx = Math.cos(angle) * dist;
        const ty = Math.sin(angle) * (dist * 0.45) - 4;
        const anim = puff.animate([
            { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0.7 },
            { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(1.6)`, opacity: 0 }
        ], { duration: 280 + Math.random() * 100, easing: 'ease-out' });

        const cleanup = () => { if (puff.parentNode) puff.parentNode.removeChild(puff); };
        anim.onfinish = cleanup;
        setTimeout(cleanup, 420);
    }
}

/**
 * Spawns a radial burst of glowing elemental spark particles at `(gridX, gridY)`.
 */
function spawnImpactParticles(gridX, gridY, element = 'none', count = 8, isCrit = false) {
    if (_prefersReducedMotion()) return;
    const pt = _getStandeeScreenPoint(gridX, gridY);
    if (!pt) return;

    const theme = ELEMENT_VFX_THEMES[(element || 'none').toLowerCase()] || ELEMENT_VFX_THEMES.none;
    const total = isCrit ? Math.round(count * 1.6) : count;

    for (let i = 0; i < total; i++) {
        const spark = document.createElement('div');
        const angle = (Math.PI * 2 * i) / total + (Math.random() - 0.5) * 0.5;
        const velocity = (isCrit ? 34 : 22) + Math.random() * (isCrit ? 34 : 22);
        const size = (isCrit ? 5 : 4) + Math.random() * 4;

        spark.className = 'fixed z-[95] pointer-events-none rounded-full';
        spark.style.left = `${pt.x}px`;
        spark.style.top = `${pt.y}px`;
        spark.style.width = `${size}px`;
        spark.style.height = `${size}px`;
        spark.style.backgroundColor = i % 3 === 0 ? '#ffffff' : theme.particle;
        spark.style.boxShadow = `0 0 8px ${theme.glow}`;
        document.body.appendChild(spark);

        const tx = Math.cos(angle) * velocity;
        const ty = Math.sin(angle) * velocity - 10;
        const dur = 260 + Math.random() * 180;

        const anim = spark.animate([
            { transform: 'translate(-50%, -50%) scale(1.2)', opacity: 1 },
            { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0.2)`, opacity: 0 }
        ], { duration: dur, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });

        const cleanup = () => { if (spark.parentNode) spark.parentNode.removeChild(spark); };
        anim.onfinish = cleanup;
        setTimeout(cleanup, dur + 80);
    }
}

/**
 * Draws a glowing directional SVG weapon slash arc across the defender's standee.
 * Elemental color controls the blade energy (red = fire, blue = water, etc.).
 */
function animateSlashArc(from, to, element = 'physical', isCrit = false) {
    if (_prefersReducedMotion() || !to) return;
    const pt = _getStandeeScreenPoint(to.x, to.y);
    if (!pt) return;

    const theme = _getElementTheme(element);
    const fromPt = from ? _getStandeeScreenPoint(from.x, from.y) : null;
    const angle = fromPt ? Math.atan2(pt.y - fromPt.y, pt.x - fromPt.x) * (180 / Math.PI) : -35;
    const size = isCrit ? 110 : 84;

    const spawnArc = (rotOffset, delayMs, flip = 1) => {
        const wrap = document.createElement('div');
        wrap.className = 'fixed z-[96] pointer-events-none select-none';
        wrap.style.left = `${pt.x}px`;
        wrap.style.top = `${pt.y}px`;
        wrap.style.width = `${size}px`;
        wrap.style.height = `${size}px`;
        wrap.innerHTML = `
            <svg viewBox="0 0 120 120" class="w-full h-full overflow-visible">
                <path d="M 10 98 Q 60 6 110 24 Q 68 38 24 108 Z"
                      fill="${theme.color}" stroke="${theme.core}" stroke-width="${isCrit ? 3.5 : 2.5}"
                      style="filter: drop-shadow(0 0 ${isCrit ? 16 : 10}px ${theme.glow}) drop-shadow(0 0 4px ${theme.secondary});" />
                <path d="M 22 92 Q 62 22 100 32" fill="none" stroke="${theme.core}" stroke-width="3" stroke-linecap="round" opacity="0.9" />
            </svg>`;
        document.body.appendChild(wrap);

        const baseRot = angle + rotOffset;
        const anim = wrap.animate([
            { transform: `translate(-50%, -50%) rotate(${baseRot - 48}deg) scale(${0.35 * flip}, 0.35)`, opacity: 0.15 },
            { transform: `translate(-50%, -50%) rotate(${baseRot + 14}deg) scale(${(isCrit ? 1.25 : 1.08) * flip}, ${isCrit ? 1.25 : 1.08})`, opacity: 1, offset: 0.38 },
            { transform: `translate(-50%, -50%) rotate(${baseRot + 46}deg) scale(${1.18 * flip}, 1.18)`, opacity: 0 }
        ], { duration: isCrit ? 360 : 280, delay: delayMs, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });

        const cleanup = () => { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); };
        anim.onfinish = cleanup;
        setTimeout(cleanup, (isCrit ? 420 : 340) + delayMs);
    };

    spawnArc(0, 0, 1);
    if (isCrit) spawnArc(88, 65, -1); // Cross-slash X on critical hits!
}

/**
 * Draws a high-velocity elemental piercing thrust streak + puncture shock-ring.
 */
function animatePierceThrust(from, to, element = 'physical', isCrit = false) {
    if (_prefersReducedMotion() || !to) return;
    const tPt = _getStandeeScreenPoint(to.x, to.y);
    if (!tPt) return;
    const fPt = from ? _getStandeeScreenPoint(from.x, from.y) : { x: tPt.x - 60, y: tPt.y };
    const angle = Math.atan2(tPt.y - fPt.y, tPt.x - fPt.x) * (180 / Math.PI);
    const theme = _getElementTheme(element);
    const len = isCrit ? 128 : 98;
    const thickness = isCrit ? 40 : 30;

    // 1. Directional Lance/Needle Thrust Streak
    const thrust = document.createElement('div');
    thrust.className = 'fixed z-[96] pointer-events-none select-none';
    thrust.style.left = `${tPt.x}px`;
    thrust.style.top = `${tPt.y}px`;
    thrust.style.width = `${len}px`;
    thrust.style.height = `${thickness}px`;
    thrust.innerHTML = `
        <svg viewBox="0 0 140 40" class="w-full h-full overflow-visible">
            <polygon points="0,20 96,9 140,20 96,31" fill="${theme.color}" stroke="${theme.core}" stroke-width="2"
                     style="filter: drop-shadow(0 0 ${isCrit ? 16 : 10}px ${theme.glow});" />
            <line x1="16" y1="20" x2="132" y2="20" stroke="${theme.core}" stroke-width="4" stroke-linecap="round" />
            <line x1="4" y1="10" x2="62" y2="10" stroke="${theme.secondary}" stroke-width="2" stroke-linecap="round" opacity="0.75" />
            <line x1="4" y1="30" x2="62" y2="30" stroke="${theme.secondary}" stroke-width="2" stroke-linecap="round" opacity="0.75" />
        </svg>`;
    document.body.appendChild(thrust);

    const rad = angle * (Math.PI / 180);
    const startShiftX = -Math.cos(rad) * 34;
    const startShiftY = -Math.sin(rad) * 34;
    const endShiftX = Math.cos(rad) * 26;
    const endShiftY = Math.sin(rad) * 26;

    const anim = thrust.animate([
        { transform: `translate(calc(-50% + ${startShiftX}px), calc(-50% + ${startShiftY}px)) rotate(${angle}deg) scaleX(0.25)`, opacity: 0.2 },
        { transform: `translate(-50%, -50%) rotate(${angle}deg) scaleX(1.15)`, opacity: 1, offset: 0.35 },
        { transform: `translate(calc(-50% + ${endShiftX}px), calc(-50% + ${endShiftY}px)) rotate(${angle}deg) scaleX(1.35) scaleY(0.2)`, opacity: 0 }
    ], { duration: isCrit ? 340 : 260, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });

    const cleanup = () => { if (thrust.parentNode) thrust.parentNode.removeChild(thrust); };
    anim.onfinish = cleanup;
    setTimeout(cleanup, 400);

    // 2. Puncture Entry Ring perpendicular to thrust
    const ring = document.createElement('div');
    ring.className = 'fixed z-[95] pointer-events-none rounded-full';
    ring.style.left = `${tPt.x}px`;
    ring.style.top = `${tPt.y}px`;
    ring.style.width = '18px';
    ring.style.height = `${isCrit ? 58 : 44}px`;
    ring.style.border = `3px solid ${theme.color}`;
    ring.style.boxShadow = `0 0 14px ${theme.glow}, inset 0 0 8px ${theme.core}`;
    document.body.appendChild(ring);

    const rAnim = ring.animate([
        { transform: `translate(-50%, -50%) rotate(${angle}deg) scale(0.3)`, opacity: 1 },
        { transform: `translate(-50%, -50%) rotate(${angle}deg) scale(1.45)`, opacity: 0 }
    ], { duration: 280, easing: 'ease-out' });

    const rCleanup = () => { if (ring.parentNode) ring.parentNode.removeChild(ring); };
    rAnim.onfinish = rCleanup;
    setTimeout(rCleanup, 340);
}

/**
 * Draws a heavy crushing elemental bludgeon impact star + ground crater shockwave.
 */
function animateBludgeonSlam(to, element = 'physical', isCrit = false) {
    if (_prefersReducedMotion() || !to) return;
    const pt = _getStandeeScreenPoint(to.x, to.y);
    if (!pt) return;

    const theme = _getElementTheme(element);
    const size = isCrit ? 114 : 88;

    // 1. Crushing Impact Starburst SVG
    const burst = document.createElement('div');
    burst.className = 'fixed z-[96] pointer-events-none select-none';
    burst.style.left = `${pt.x}px`;
    burst.style.top = `${pt.y}px`;
    burst.style.width = `${size}px`;
    burst.style.height = `${size}px`;
    burst.innerHTML = `
        <svg viewBox="0 0 120 120" class="w-full h-full overflow-visible">
            <polygon points="60,4 72,38 112,24 84,56 116,82 76,78 72,116 54,84 18,104 38,68 4,48 44,44"
                     fill="${theme.color}" stroke="${theme.core}" stroke-width="3" stroke-linejoin="round"
                     style="filter: drop-shadow(0 0 ${isCrit ? 18 : 12}px ${theme.glow});" />
            <circle cx="60" cy="60" r="18" fill="${theme.core}" opacity="0.92" />
        </svg>`;
    document.body.appendChild(burst);

    const bAnim = burst.animate([
        { transform: 'translate(-50%, -50%) scale(0.2) rotate(-18deg)', opacity: 1 },
        { transform: 'translate(-50%, -50%) scale(1.18) rotate(8deg)', opacity: 1, offset: 0.35 },
        { transform: 'translate(-50%, -50%) scale(1.38) rotate(18deg)', opacity: 0 }
    ], { duration: isCrit ? 380 : 300, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });

    const bCleanup = () => { if (burst.parentNode) burst.parentNode.removeChild(burst); };
    bAnim.onfinish = bCleanup;
    setTimeout(bCleanup, 440);

    // 2. Elliptical 2.5D Floor Crater Shockwave
    const crater = document.createElement('div');
    crater.className = 'fixed z-[94] pointer-events-none rounded-full';
    crater.style.left = `${pt.x}px`;
    crater.style.top = `${pt.y + 14}px`;
    crater.style.width = `${size}px`;
    crater.style.height = `${Math.round(size * 0.48)}px`;
    crater.style.border = `4px solid ${theme.color}`;
    crater.style.background = `radial-gradient(ellipse, ${theme.glow} 0%, transparent 72%)`;
    crater.style.boxShadow = `0 0 20px ${theme.glow}`;
    document.body.appendChild(crater);

    const cAnim = crater.animate([
        { transform: 'translate(-50%, -50%) scale(0.25)', opacity: 0.95 },
        { transform: 'translate(-50%, -50%) scale(1.65)', opacity: 0 }
    ], { duration: 360, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });

    const cCleanup = () => { if (crater.parentNode) crater.parentNode.removeChild(crater); };
    cAnim.onfinish = cCleanup;
    setTimeout(cCleanup, 420);

    triggerBattleShake();
}

/**
 * Draws a brief rotating elemental casting sigil around the caster when using magic.
 */
function animateMagicCastSigil(caster, element = 'none') {
    if (_prefersReducedMotion() || !caster) return;
    const pt = _getStandeeScreenPoint(caster.x, caster.y);
    if (!pt) return;

    const theme = _getElementTheme(element);
    const sigil = document.createElement('div');
    sigil.className = 'fixed z-[94] pointer-events-none select-none';
    sigil.style.left = `${pt.x}px`;
    sigil.style.top = `${pt.y + 6}px`;
    sigil.style.width = '76px';
    sigil.style.height = '76px';
    sigil.innerHTML = `
        <svg viewBox="0 0 100 100" class="w-full h-full overflow-visible">
            <circle cx="50" cy="50" r="42" fill="none" stroke="${theme.color}" stroke-width="3" stroke-dasharray="10 5"
                    style="filter: drop-shadow(0 0 10px ${theme.glow});" />
            <polygon points="50,10 85,72 15,72" fill="none" stroke="${theme.core}" stroke-width="2" opacity="0.9" />
            <polygon points="50,90 85,28 15,28" fill="none" stroke="${theme.secondary}" stroke-width="2" opacity="0.85" />
        </svg>`;
    document.body.appendChild(sigil);

    const anim = sigil.animate([
        { transform: 'translate(-50%, -50%) scale(0.3) rotate(0deg)', opacity: 0.2 },
        { transform: 'translate(-50%, -50%) scale(1.1) rotate(90deg)', opacity: 0.95, offset: 0.4 },
        { transform: 'translate(-50%, -50%) scale(1.35) rotate(180deg)', opacity: 0 }
    ], { duration: 360, easing: 'ease-out' });

    const cleanup = () => { if (sigil.parentNode) sigil.parentNode.removeChild(sigil); };
    anim.onfinish = cleanup;
    setTimeout(cleanup, 420);
}

/**
 * Complete awaitable Melee Attack animation supporting 'slash', 'pierce', and 'bludgeon'.
 * Resolves right at impact (~190ms) so damage numbers & target recoil sync cleanly before any grid redraw.
 */
function animateMeleeAttack(attacker, target, options = {}) {
    if (_prefersReducedMotion() || !attacker || !target) return Promise.resolve();

    const style = options.style || 'slash';
    const element = options.element || 'physical';
    const isCrit = Boolean(options.isCrit);

    const aSlot = getBattleEntitySlot(attacker.x, attacker.y, attacker.id || (attacker === player ? 'player' : null));
    const aCell = aSlot || getBattleCellElement(attacker.x, attacker.y);
    const aPt = _getStandeeScreenPoint(attacker.x, attacker.y);
    const tPt = _getStandeeScreenPoint(target.x, target.y);
    if (!aPt || !tPt) return Promise.resolve();

    const motion = aCell ? (aCell.querySelector('.coc-standee-motion') || aCell) : null;
    const rawDx = tPt.x - aPt.x;
    const rawDy = tPt.y - aPt.y;
    const lungeX = Math.max(-78, Math.min(78, rawDx * 0.68));
    const lungeY = Math.max(-78, Math.min(78, rawDy * 0.68));

    if (motion) {
        if (style === 'bludgeon') {
            // Heavy overhead windup -> crushing downward slam
            motion.animate([
                { transform: 'translate(0, 0) scale(1)' },
                { transform: `translate(${-lungeX * 0.12}px, -24px) scale(0.92, 1.14)`, offset: 0.30 },
                { transform: `translate(${lungeX}px, ${lungeY + 6}px) scale(1.24, 0.80)`, offset: 0.56 },
                { transform: 'translate(0, 0) scale(1)' }
            ], { duration: 310, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        } else if (style === 'pierce') {
            // Fast horizontal darting lunge straight through the gap
            motion.animate([
                { transform: 'translate(0, 0) scale(1)' },
                { transform: `translate(${-lungeX * 0.22}px, ${-lungeY * 0.22}px) scale(0.88, 1.06)`, offset: 0.20 },
                { transform: `translate(${lungeX * 1.12}px, ${lungeY * 1.12}px) scale(1.26, 0.88)`, offset: 0.48 },
                { transform: 'translate(0, 0) scale(1)' }
            ], { duration: 260, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
        } else {
            // Sweeping slash leap with body twist
            const twist = rawDx >= 0 ? 14 : -14;
            motion.animate([
                { transform: 'translate(0, 0) scale(1) rotate(0deg)' },
                { transform: `translate(${-lungeX * 0.15}px, ${-lungeY * 0.15}px) scale(0.94, 1.06) rotate(${-twist}deg)`, offset: 0.20 },
                { transform: `translate(${lungeX}px, ${lungeY - 8}px) scale(1.18, 0.94) rotate(${twist}deg)`, offset: 0.50 },
                { transform: 'translate(0, 0) scale(1) rotate(0deg)' }
            ], { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }
    }

    const impactDelay = style === 'bludgeon' ? 145 : (style === 'pierce' ? 105 : 115);

    return new Promise((resolve) => {
        setTimeout(() => {
            if (style === 'bludgeon') animateBludgeonSlam(target, element, isCrit);
            else if (style === 'pierce') animatePierceThrust(attacker, target, element, isCrit);
            else animateSlashArc(attacker, target, element, isCrit);
            spawnImpactParticles(target.x, target.y, element, isCrit ? 12 : 8, isCrit);
            setTimeout(resolve, 65);
        }, impactDelay);
    });
}

/**
 * Backwards-compatible wrapper for melee lunges.
 */
function animateAttackLunge(attacker, target, element = 'physical', isCrit = false, style = 'slash') {
    return animateMeleeAttack(attacker, target, { style, element, isCrit });
}

/**
 * Launches a sleek, color-coded physical ranged projectile (arrow, dart, javelin, buckler)
 * from `from` to `to` with motion-streak trail and sharp puncture burst.
 */
function animateRangedProjectile(from, to, options = {}) {
    if (_prefersReducedMotion() || !from || !to) return Promise.resolve();

    const element = options.element || 'physical';
    const isCrit = Boolean(options.isCrit);
    const sPt = _getStandeeScreenPoint(from.x, from.y);
    const ePt = _getStandeeScreenPoint(to.x, to.y);
    if (!sPt || !ePt || Math.hypot(ePt.x - sPt.x, ePt.y - sPt.y) < 4) return Promise.resolve();

    const theme = _getElementTheme(element);
    const angle = Math.atan2(ePt.y - sPt.y, ePt.x - sPt.x) * (180 / Math.PI);
    const distPx = Math.hypot(ePt.x - sPt.x, ePt.y - sPt.y);

    // Quick draw/recoil on shooter standee
    const sSlot = getBattleEntitySlot(from.x, from.y, from.id || (from === player ? 'player' : null));
    const sCell = sSlot || getBattleCellElement(from.x, from.y);
    const sMotion = sCell?.querySelector('.coc-standee-motion');
    if (sMotion) {
        const rad = angle * (Math.PI / 180);
        sMotion.animate([
            { transform: 'translate(0, 0)' },
            { transform: `translate(${-Math.cos(rad) * 10}px, ${-Math.sin(rad) * 10}px) scale(0.95, 1.05)`, offset: 0.35 },
            { transform: 'translate(0, 0)' }
        ], { duration: 190, easing: 'ease-out' });
    }

    // Sleek glowing SVG Arrow/Bolt oriented along flight path
    const arrow = document.createElement('div');
    arrow.className = 'fixed z-[96] pointer-events-none select-none';
    arrow.style.left = `${sPt.x}px`;
    arrow.style.top = `${sPt.y}px`;
    arrow.style.width = isCrit ? '74px' : '58px';
    arrow.style.height = isCrit ? '24px' : '18px';
    arrow.innerHTML = `
        <svg viewBox="0 0 80 24" class="w-full h-full overflow-visible">
            <line x1="0" y1="12" x2="62" y2="12" stroke="${theme.color}" stroke-width="4" stroke-linecap="round"
                  style="filter: drop-shadow(0 0 8px ${theme.glow});" />
            <line x1="12" y1="12" x2="66" y2="12" stroke="${theme.core}" stroke-width="2" stroke-linecap="round" />
            <polygon points="56,4 80,12 56,20 62,12" fill="${theme.core}" stroke="${theme.color}" stroke-width="1.5"
                     style="filter: drop-shadow(0 0 8px ${theme.glow});" />
            <polygon points="2,6 14,12 2,18 6,12" fill="${theme.secondary}" opacity="0.9" />
        </svg>`;
    document.body.appendChild(arrow);

    const duration = Math.max(170, Math.min(310, Math.round(distPx * 0.68)));

    // Trailing wind/elemental sparks along flight vector
    [0.28, 0.56, 0.80].forEach(t => {
        setTimeout(() => {
            const tx = sPt.x + (ePt.x - sPt.x) * t;
            const ty = sPt.y + (ePt.y - sPt.y) * t;
            const streak = document.createElement('div');
            streak.className = 'fixed z-[94] pointer-events-none rounded-full';
            streak.style.left = `${tx}px`;
            streak.style.top = `${ty}px`;
            streak.style.width = '18px';
            streak.style.height = '4px';
            streak.style.background = theme.color;
            streak.style.boxShadow = `0 0 10px ${theme.glow}`;
            document.body.appendChild(streak);

            const sa = streak.animate([
                { transform: `translate(-50%, -50%) rotate(${angle}deg) scaleX(1.2)`, opacity: 0.9 },
                { transform: `translate(-50%, -50%) rotate(${angle}deg) scaleX(0.2)`, opacity: 0 }
            ], { duration: 170, easing: 'ease-out' });
            const sc = () => { if (streak.parentNode) streak.parentNode.removeChild(streak); };
            sa.onfinish = sc;
            setTimeout(sc, 210);
        }, Math.round(duration * t));
    });

    return new Promise((resolve) => {
        const anim = arrow.animate([
            { left: `${sPt.x}px`, top: `${sPt.y}px`, transform: `translate(-50%, -50%) rotate(${angle}deg) scale(0.8)`, opacity: 0.9 },
            { left: `${ePt.x}px`, top: `${ePt.y}px`, transform: `translate(-50%, -50%) rotate(${angle}deg) scale(1.12)`, opacity: 1 }
        ], { duration, easing: 'cubic-bezier(0.2, 0.05, 0.2, 1)' });

        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            if (arrow.parentNode) arrow.parentNode.removeChild(arrow);
            spawnImpactParticles(to.x, to.y, element, isCrit ? 12 : 7, isCrit);
            resolve();
        };
        anim.onfinish = finish;
        setTimeout(finish, duration + 60);
    });
}

/**
 * Launches a full Ranged Magic animation: caster arcane sigil -> glowing elemental
 * energy orb (or sky-strike for Lightning/Light) -> arcane detonation (+ AoE shockwave).
 */
function animateMagicAttack(from, to, options = {}) {
    if (_prefersReducedMotion() || !from || !to) return Promise.resolve();

    const element = (options.element || 'none').toLowerCase();
    const isCrit = Boolean(options.isCrit);
    const isAoE = Boolean(options.isAoE);
    const aoeRadius = options.aoeRadius || 1;
    const theme = _getElementTheme(element);

    // 1. Caster Rune Circle & Channeling Lift
    animateMagicCastSigil(from, element);
    const fSlot = getBattleEntitySlot(from.x, from.y, from.id || (from === player ? 'player' : null));
    const fCell = fSlot || getBattleCellElement(from.x, from.y);
    const fMotion = fCell?.querySelector('.coc-standee-motion');
    if (fMotion) {
        fMotion.animate([
            { transform: 'translateY(0) scale(1)' },
            { transform: 'translateY(-10px) scale(1.08)', offset: 0.45 },
            { transform: 'translateY(0) scale(1)' }
        ], { duration: 260, easing: 'ease-out' });
    }

    // 2. Sky-Strike for Lightning & Light Magic
    if (element === 'lightning' || element === 'light') {
        return new Promise((resolve) => {
            setTimeout(async () => {
                await animateSkyStrike(to.x, to.y, element);
                if (isAoE) animateAoEWave(to.x, to.y, element, aoeRadius);
                resolve();
            }, 90);
        });
    }

    const sPt = _getStandeeScreenPoint(from.x, from.y);
    const ePt = _getStandeeScreenPoint(to.x, to.y);
    if (!sPt || !ePt) return Promise.resolve();

    const distPx = Math.hypot(ePt.x - sPt.x, ePt.y - sPt.y);
    if (distPx < 4) {
        if (isAoE) animateAoEWave(to.x, to.y, element, aoeRadius);
        return Promise.resolve();
    }

    const arcLift = Math.min(60, Math.max(20, distPx * 0.24));
    const midX = (sPt.x + ePt.x) / 2;
    const midY = (sPt.y + ePt.y) / 2 - arcLift;

    const orbSize = isCrit ? 34 : 28;
    const orb = document.createElement('div');
    orb.className = 'fixed z-[96] pointer-events-none select-none flex items-center justify-center rounded-full';
    orb.style.left = `${sPt.x}px`;
    orb.style.top = `${sPt.y}px`;
    orb.style.width = `${orbSize}px`;
    orb.style.height = `${orbSize}px`;
    orb.style.background = `radial-gradient(circle, ${theme.core} 20%, ${theme.color} 62%, transparent 100%)`;
    orb.style.boxShadow = `0 0 22px 8px ${theme.glow}, inset 0 0 8px ${theme.core}`;
    orb.innerHTML = `<span style="font-size: 14px; filter: drop-shadow(0 0 4px #000);">${theme.icon}</span>`;
    document.body.appendChild(orb);

    const duration = Math.max(210, Math.min(340, Math.round(distPx * 0.78)));

    // Swirling arcane trail orbs along the quadratic bezier arc
    [0.24, 0.48, 0.72].forEach(t => {
        setTimeout(() => {
            const tx = (1 - t) * (1 - t) * sPt.x + 2 * (1 - t) * t * midX + t * t * ePt.x;
            const ty = (1 - t) * (1 - t) * sPt.y + 2 * (1 - t) * t * midY + t * t * ePt.y;
            const wisp = document.createElement('div');
            wisp.className = 'fixed z-[95] pointer-events-none rounded-full';
            wisp.style.left = `${tx}px`;
            wisp.style.top = `${ty}px`;
            wisp.style.width = '14px';
            wisp.style.height = '14px';
            wisp.style.background = `radial-gradient(circle, ${theme.core}, ${theme.color})`;
            wisp.style.boxShadow = `0 0 12px ${theme.glow}`;
            document.body.appendChild(wisp);
            const wa = wisp.animate([
                { transform: 'translate(-50%, -50%) scale(1.1)', opacity: 0.9 },
                { transform: 'translate(-50%, -50%) scale(0.1)', opacity: 0 }
            ], { duration: 220, easing: 'ease-out' });
            const wc = () => { if (wisp.parentNode) wisp.parentNode.removeChild(wisp); };
            wa.onfinish = wc;
            setTimeout(wc, 260);
        }, Math.round(duration * t));
    });

    return new Promise((resolve) => {
        const anim = orb.animate([
            { left: `${sPt.x}px`, top: `${sPt.y}px`, transform: 'translate(-50%, -50%) scale(0.6) rotate(0deg)', opacity: 0.9 },
            { left: `${midX}px`, top: `${midY}px`, transform: 'translate(-50%, -50%) scale(1.28) rotate(180deg)', opacity: 1, offset: 0.5 },
            { left: `${ePt.x}px`, top: `${ePt.y}px`, transform: 'translate(-50%, -50%) scale(1.2) rotate(360deg)', opacity: 1 }
        ], { duration, easing: 'cubic-bezier(0.25, 0.1, 0.25, 1)' });

        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            if (orb.parentNode) orb.parentNode.removeChild(orb);
            animateMagicCastSigil(to, element);
            if (isAoE) animateAoEWave(to.x, to.y, element, aoeRadius);
            else spawnImpactParticles(to.x, to.y, element, isCrit ? 14 : 9, isCrit);
            resolve();
        };
        anim.onfinish = finish;
        setTimeout(finish, duration + 70);
    });
}

/**
 * Backwards-compatible wrapper that routes projectile/magic calls cleanly.
 */
function animateProjectile(from, to, element = 'none', mode = 'magic') {
    if (mode === 'projectile') return animateRangedProjectile(from, to, { element });
    return animateMagicAttack(from, to, { element });
}

/**
 * Drops a dramatic vertical sky-strike (jagged Lightning bolt or golden Light pillar)
 * onto `(gridX, gridY)`.
 */
function animateSkyStrike(gridX, gridY, element = 'lightning') {
    if (_prefersReducedMotion()) return Promise.resolve();
    const pt = _getStandeeScreenPoint(gridX, gridY);
    if (!pt) return Promise.resolve();

    const theme = _getElementTheme(element);
    const isLight = element === 'light';
    const beam = document.createElement('div');
    beam.className = 'fixed z-[96] pointer-events-none select-none';
    beam.style.left = `${pt.x}px`;
    beam.style.top = `${pt.y}px`;
    beam.style.width = isLight ? '56px' : '48px';
    beam.style.height = '220px';

    beam.innerHTML = isLight
        ? `<svg viewBox="0 0 60 220" class="w-full h-full overflow-visible">
               <rect x="14" y="0" width="32" height="212" rx="16" fill="${theme.color}" opacity="0.65"
                     style="filter: drop-shadow(0 0 18px ${theme.glow});" />
               <rect x="24" y="0" width="12" height="212" rx="6" fill="#ffffff" />
           </svg>`
        : `<svg viewBox="0 0 60 220" class="w-full h-full overflow-visible">
               <polyline points="34,0 14,68 38,94 12,158 36,176 24,218"
                         fill="none" stroke="${theme.color}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"
                         style="filter: drop-shadow(0 0 14px ${theme.glow});" />
               <polyline points="34,0 14,68 38,94 12,158 36,176 24,218"
                         fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
           </svg>`;

    document.body.appendChild(beam);
    spawnImpactParticles(gridX, gridY, element, 10, false);

    return new Promise((resolve) => {
        const anim = beam.animate([
            { opacity: 0, transform: 'translate(-50%, -115%) scaleX(0.4)' },
            { opacity: 1, transform: 'translate(-50%, -95%) scaleX(1.15)', offset: 0.25 },
            { opacity: 0.85, transform: 'translate(-50%, -95%) scaleX(0.9)', offset: 0.6 },
            { opacity: 0, transform: 'translate(-50%, -95%) scaleX(0.2)' }
        ], { duration: 280, easing: 'ease-out' });

        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            if (beam.parentNode) beam.parentNode.removeChild(beam);
            resolve();
        };
        anim.onfinish = finish;
        setTimeout(finish, 340);
    });
}

/**
 * Triggers an expanding elemental shockwave across an AoE center tile.
 */
function animateAoEWave(gridX, gridY, element = 'fire', radius = 1) {
    if (_prefersReducedMotion()) return;
    const pt = _getStandeeScreenPoint(gridX, gridY);
    if (!pt) return;

    const theme = ELEMENT_VFX_THEMES[(element || 'fire').toLowerCase()] || ELEMENT_VFX_THEMES.fire;
    const ring = document.createElement('div');
    const basePx = 48 + (radius * 26);

    ring.className = 'fixed z-[92] pointer-events-none rounded-full';
    ring.style.left = `${pt.x}px`;
    ring.style.top = `${pt.y + 8}px`;
    ring.style.width = `${basePx}px`;
    ring.style.height = `${Math.round(basePx * 0.68)}px`;
    ring.style.border = `4px solid ${theme.color}`;
    ring.style.background = `radial-gradient(ellipse, ${theme.glow} 0%, transparent 72%)`;
    ring.style.boxShadow = `0 0 26px ${theme.glow}`;
    document.body.appendChild(ring);

    spawnImpactParticles(gridX, gridY, element, 12, true);

    const anim = ring.animate([
        { transform: 'translate(-50%, -50%) scale(0.25)', opacity: 0.95 },
        { transform: 'translate(-50%, -50%) scale(2.4)', opacity: 0 }
    ], { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });

    const cleanup = () => { if (ring.parentNode) ring.parentNode.removeChild(ring); };
    anim.onfinish = cleanup;
    setTimeout(cleanup, 480);
}

/**
 * Plays a floating ghost-dissolve death animation anchored on `document.body`
 * so defeated enemies visibly shatter and fade even after being spliced from the grid.
 */
function animateEntityDeath(gridX, gridY, emoji = '👾', element = 'none') {
    if (_prefersReducedMotion()) return;
    const pt = _getStandeeScreenPoint(gridX, gridY);
    if (!pt) return;

    spawnImpactParticles(gridX, gridY, element === 'none' ? 'fire' : element, 14, true);

    const ghost = document.createElement('div');
    ghost.textContent = emoji;
    ghost.className = 'fixed z-[95] pointer-events-none select-none';
    ghost.style.left = `${pt.x}px`;
    ghost.style.top = `${pt.y}px`;
    ghost.style.fontSize = '2.2rem';
    ghost.style.lineHeight = '1';
    ghost.style.filter = 'brightness(2.2) drop-shadow(0 0 12px rgba(239, 68, 68, 0.9))';
    document.body.appendChild(ghost);

    const anim = ghost.animate([
        { transform: 'translate(-50%, -50%) scale(1.15) rotate(0deg)', opacity: 1 },
        { transform: 'translate(-50%, calc(-50% - 14px)) scale(1.35) rotate(-14deg)', opacity: 0.85, offset: 0.35 },
        { transform: 'translate(-50%, calc(-50% - 46px)) scale(0.3) rotate(18deg)', opacity: 0 }
    ], { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });

    const cleanup = () => { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); };
    anim.onfinish = cleanup;
    setTimeout(cleanup, 580);
}

/**
 * Spawns crisp, viewport-anchored floating combat text over the entity's upright standee.
 */
function createFloatingText(gridX, gridY, text, colorClass = "text-white", options = {}) {
    const pt = _getStandeeScreenPoint(gridX, gridY);
    if (!pt) return;

    const jitterX = (Math.random() - 0.5) * 24;
    const jitterY = (Math.random() - 0.5) * 10;
    const cx = pt.x + jitterX;
    const cy = pt.y - 14 + jitterY;

    const el = document.createElement('div');
    el.textContent = text;
    const sizeCls = options.isCrit ? 'text-xl tracking-wide' : (options.large ? 'text-base' : 'text-sm');
    el.className = `fixed z-[98] font-bold pointer-events-none select-none whitespace-nowrap ${sizeCls} ${colorClass}`;
    el.style.left = `${cx}px`;
    el.style.top = `${cy}px`;
    el.style.transform = 'translate(-50%, -50%)';
    el.style.textShadow = options.isCrit
        ? '0 0 12px rgba(250, 204, 21, 0.95), 0 2px 4px #000'
        : '0 2px 4px rgba(0, 0, 0, 0.95)';

    document.body.appendChild(el);

    const risePx = options.isCrit ? 58 : 42;
    const duration = options.isCrit ? 1120 : 900;
    const anim = el.animate([
        { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0.2 },
        { transform: `translate(-50%, calc(-50% - 12px)) scale(${options.isCrit ? 1.38 : 1.12})`, opacity: 1, offset: 0.18 },
        { transform: `translate(-50%, calc(-50% - ${risePx}px)) scale(0.95)`, opacity: 0 }
    ], { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });

    const cleanup = () => { if (el.parentNode) el.parentNode.removeChild(el); };
    anim.onfinish = cleanup;
    setTimeout(cleanup, duration + 100);
}

/**
 * Triggers a micro screen-shake on the 2.5D battle slab (used for crits & heavy blows).
 */
function triggerBattleShake() {
    if (_prefersReducedMotion()) return;
    const grid = document.getElementById('battle-grid');
    if (!grid) return;
    grid.classList.remove('coc-grid-shake');
    void grid.offsetWidth;
    grid.classList.add('coc-grid-shake');
    setTimeout(() => grid.classList.remove('coc-grid-shake'), 360);
}

/**
 * Triggers standee recoil/flash, directional impact spark burst, and shockwave ring at `(gridX, gridY)`.
 */
function animateTileHit(gridX, gridY, options = {}) {
    if (_prefersReducedMotion()) return;
    const slot = getBattleEntitySlot(gridX, gridY);
    const cell = slot || getBattleCellElement(gridX, gridY);
    const pt = _getStandeeScreenPoint(gridX, gridY);
    if (!cell || !pt) return;

    const type = options.type || (options.isCrit ? 'crit' : 'hit');
    const elKey = (options.element || (type === 'heal' ? 'healing' : 'none')).toLowerCase();
    const theme = ELEMENT_VFX_THEMES[elKey] || ELEMENT_VFX_THEMES.none;

    // 1. Recoil & white hit-flash directly on the upright standee
    if (type === 'hit' || type === 'crit') {
        const standeeMotion = cell.querySelector('.coc-standee-motion');
        if (standeeMotion) {
            standeeMotion.animate([
                { transform: 'translate(0, 0) scale(1)', filter: 'brightness(1)' },
                { transform: 'translate(-7px, -4px) scale(1.12, 0.88)', filter: 'brightness(2.4) saturate(0.2)', offset: 0.22 },
                { transform: 'translate(6px, 2px) scale(0.94, 1.06)', filter: 'brightness(1.4)', offset: 0.56 },
                { transform: 'translate(0, 0) scale(1)', filter: 'brightness(1)' }
            ], { duration: 300, easing: 'cubic-bezier(0.36, 0.07, 0.19, 0.97)' });
        }
        spawnImpactParticles(gridX, gridY, elKey, type === 'crit' ? 12 : 7, type === 'crit');
        if (type === 'crit') triggerBattleShake();
    } else if (type === 'heal') {
        spawnImpactParticles(gridX, gridY, 'healing', 8, false);
    } else if (type === 'dodge') {
        const standeeMotion = cell.querySelector('.coc-standee-motion');
        if (standeeMotion) {
            standeeMotion.animate([
                { transform: 'translate(0, 0)', opacity: 1 },
                { transform: 'translate(16px, -6px) skewX(-12deg)', opacity: 0.45, offset: 0.45 },
                { transform: 'translate(0, 0)', opacity: 1 }
            ], { duration: 280, easing: 'ease-out' });
        }
    }

    // 2. Expanding Impact Shockwave Ring
    const baseSize = Math.max(30, pt.size);
    const ring = document.createElement('div');
    ring.className = 'fixed z-[93] pointer-events-none rounded-full';
    ring.style.left = `${pt.x}px`;
    ring.style.top = `${pt.y}px`;
    ring.style.width = `${baseSize}px`;
    ring.style.height = `${baseSize}px`;
    ring.style.transform = 'translate(-50%, -50%)';

    if (type === 'heal') {
        ring.style.border = '3px solid #4ade80';
        ring.style.boxShadow = '0 0 18px rgba(74, 222, 128, 0.85), inset 0 0 12px rgba(74, 222, 128, 0.5)';
    } else if (type === 'block') {
        ring.style.border = '4px solid #38bdf8';
        ring.style.boxShadow = '0 0 20px rgba(56, 189, 248, 0.95)';
    } else if (type === 'dodge') {
        ring.style.border = '2px dashed #a7f3d0';
        ring.style.boxShadow = '0 0 12px rgba(167, 243, 208, 0.7)';
    } else if (type === 'death') {
        ring.style.background = 'radial-gradient(circle, rgba(254, 202, 202, 0.92) 0%, rgba(220, 38, 38, 0.55) 55%, transparent 100%)';
        ring.style.boxShadow = '0 0 26px rgba(239, 68, 68, 0.95)';
    } else {
        ring.style.border = `${type === 'crit' ? 4 : 3}px solid ${theme.color}`;
        ring.style.background = `radial-gradient(circle, ${theme.glow} 0%, transparent 70%)`;
        ring.style.boxShadow = `0 0 ${type === 'crit' ? 24 : 14}px ${theme.glow}`;
    }

    document.body.appendChild(ring);

    const endScale = type === 'crit' ? 2.0 : (type === 'death' ? 2.2 : 1.5);
    const duration = type === 'crit' || type === 'death' ? 420 : 300;

    const anim = ring.animate([
        { transform: 'translate(-50%, -50%) scale(0.35)', opacity: 0.95 },
        { transform: `translate(-50%, -50%) scale(${endScale})`, opacity: 0 }
    ], { duration, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });

    const cleanup = () => { if (ring.parentNode) ring.parentNode.removeChild(ring); };
    anim.onfinish = cleanup;
    setTimeout(cleanup, duration + 80);
}

/**
 * Plays a celebratory golden aura pulse on the sidebar stats card upon Level Up.
 */
function triggerLevelUpFX() {
    if (_prefersReducedMotion()) return;
    const statsPanel = document.getElementById('stats-view');
    if (!statsPanel) return;
    statsPanel.classList.remove('coc-levelup-flash');
    void statsPanel.offsetWidth;
    statsPanel.classList.add('coc-levelup-flash');
    setTimeout(() => statsPanel.classList.remove('coc-levelup-flash'), 1150);
}