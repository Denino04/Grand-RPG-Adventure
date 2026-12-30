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

    hideTooltip();
    hideEnemyInfo();

    const baseClasses = "bg-slate-900/50 rounded-lg flex-grow flex items-center justify-center p-6 min-h-[300px] md:min-h-0 overflow-y-auto inventory-scrollbar";
    mainView.className = baseClasses;
    mainView.innerHTML = '';

    // Smooth entry animation when switching screens (skipped on in-place battle grid redraws)
    const nextView = typeof gameState !== 'undefined' ? gameState.currentView : null;
    if (nextView !== 'town') {
        $('#betty-encounter-popup')?.classList.add('hidden');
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
 * Injects battle grid targeting border and AoE preview overlays.
 */
(function injectBattleStyles() {
    const existingStyle = document.getElementById('battle-dynamic-styles');
    if (existingStyle) existingStyle.remove();

    const s = document.createElement('style');
    s.id = 'battle-dynamic-styles';
    s.textContent = `
        /* Layer 0: Positioning & Content Z-Index */
        .grid-cell { position: relative !important; }
        .grid-cell > .text-2xl, .grid-cell > .enemy-emoji, .grid-cell > .ally-emoji { position: relative !important; z-index: 20 !important; }
        .enemy-hp-bar-bg, .ally-hp-bar-bg, .grid-cell > .absolute { z-index: 20 !important; }

        /* Layer 1: Targeting Borders */
        .grid-cell.attackable::before,
        .grid-cell.magic-attackable::before,
        .grid-cell.item-attackable::before,
        .grid-cell.item-targetable-ally::before,
        .grid-cell.magic-targetable-ally::before {
            content: ""; position: absolute; inset: 0; border-style: solid; border-width: 4px; z-index: 15; pointer-events: none;
        }
        .grid-cell.attackable::before { border-color: #f97316; }
        .grid-cell.magic-attackable::before { border-color: #a855f7; }
        .grid-cell.item-attackable::before { border-color: #16a34a; }
        .grid-cell.item-targetable-ally::before,
        .grid-cell.magic-targetable-ally::before { border-color: #0d9488; }

        /* Layer 2: AoE Tint Overlay */
        .grid-cell.splash-targetable::after,
        .aoe-preview::after {
            content: ""; position: absolute; inset: 0; background-color: rgba(239, 68, 68, 0.5); z-index: 10; pointer-events: none;
        }

        /* Layer 3: Trap Highlights & Mobile Confirm Badge */
        .unstable-fire { animation: pulse-unstable 0.8s infinite alternate; box-shadow: inset 0 0 20px rgba(255, 69, 0, 0.8); border: 1px solid rgba(255, 140, 0, 0.8); }
        @keyframes pulse-unstable { from { background-color: rgba(255, 69, 0, 0.3); } to { background-color: rgba(255, 140, 0, 0.6); } }

        .pending-confirmation::after {
            content: "Confirm";
            position: absolute;
            top: 50%; left: 50%;
            transform: translate(-50%, -50%);
            font-size: 0.7rem;
            font-weight: bold;
            color: white;
            background-color: rgba(0, 0, 0, 0.7);
            padding: 2px 4px;
            border-radius: 4px;
            pointer-events: none;
            z-index: 50;
            animation: pulse-confirm 1s infinite;
        }
        @keyframes pulse-confirm {
            0% { opacity: 0.8; transform: translate(-50%, -50%) scale(1); }
            50% { opacity: 1; transform: translate(-50%, -50%) scale(1.1); }
            100% { opacity: 0.8; transform: translate(-50%, -50%) scale(1); }
        }

        /* Override base solid fills so borders/overlays render cleanly */
        .grid-cell.attackable, .grid-cell.magic-attackable, .grid-cell.item-attackable, .grid-cell.splash-targetable, .aoe-preview {
            background-color: transparent !important; border: none !important; box-shadow: none !important; animation: none !important;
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

let activeTooltipItem = null;
let simpleTooltipTimer = null;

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
    if (simpleTooltipTimer) clearTimeout(simpleTooltipTimer);

    const el = $('#tooltip');
    if (!el || !text || !event) {
        hideTooltip();
        return;
    }

    el.innerHTML = `<div class="text-gray-300 text-sm">${text}</div>`;
    el.style.display = 'block';
    activeTooltipItem = `simple-tooltip-${String(text).substring(0, 10)}`;
    _positionTooltip(el, event);
}

function hideSimpleTooltip() {
    simpleTooltipTimer = setTimeout(() => {
        if (activeTooltipItem && activeTooltipItem.startsWith('simple-tooltip-')) {
            const el = $('#tooltip');
            if (el) el.style.display = 'none';
            activeTooltipItem = null;
        }
    }, 100);
}

function showTooltip(itemKey, event) {
    const el = $('#tooltip');
    if (!el) return;

    if (event?.type === 'click' && el.style.display === 'block' && activeTooltipItem === itemKey) {
        hideTooltip();
        return;
    }
    if (!itemKey) {
        hideTooltip();
        return;
    }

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

            // Fixed impossible condition (previously checked e.type === 'buff' && e.type.startsWith('temp_'))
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
    _positionTooltip(el, event);
}

function hideTooltip() {
    if (simpleTooltipTimer) clearTimeout(simpleTooltipTimer);
    const el = $('#tooltip');
    if (el) el.style.display = 'none';
    activeTooltipItem = null;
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

    const key = `enemy-${enemy.name}`;
    if (event?.type === 'click' && el.style.display === 'block' && activeTooltipItem === key) {
        hideEnemyInfo();
        return;
    }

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
    _positionTooltip(el, event);
}

function hideEnemyInfo() {
    hideTooltip();
}

function showPlayerInfo(playerEntity, event) {
    const el = $('#tooltip');
    if (!el || !playerEntity) return;

    const key = 'player-self';
    if (event?.type === 'click' && el.style.display === 'block' && activeTooltipItem === key) {
        hideTooltip();
        return;
    }

    let content = `<h4 class="font-bold text-green-400 mb-1">${playerEntity.name}</h4>
                   <p class="text-xs text-gray-400 mb-2">You</p>
                   <p>HP: ${playerEntity.hp} / ${playerEntity.maxHp}</p>
                   <p>MP: ${playerEntity.mp} / ${playerEntity.maxMp}</p>`;

    content += _buildStatusEffectListHtml(playerEntity.statusEffects, false);

    el.innerHTML = content;
    el.style.display = 'block';
    activeTooltipItem = key;
    _positionTooltip(el, event);
}

function showAllyInfo(ally, event, forceShow = false) {
    const el = $('#tooltip');
    if (!el || !ally) return;

    const key = `ally-${ally.name}`;
    if (event?.type === 'click' && el.style.display === 'block' && activeTooltipItem === key && !forceShow) {
        hideTooltip();
        return;
    }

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
    _positionTooltip(el, event);
}

function showBiomeTooltip(biomeKey, event) {
    const el = $('#tooltip');
    if (!el || typeof BIOMES === 'undefined') return;

    if (event?.type === 'click' && el.style.display === 'block' && activeTooltipItem === biomeKey) {
        hideTooltip();
        return;
    }

    const biome = BIOMES[biomeKey];
    if (!biome) return;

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
    _positionTooltip(el, event);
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

const ELEMENT_VFX_THEMES = {
    fire:      { color: '#f97316', glow: 'rgba(249, 115, 22, 0.85)', icon: '🔥' },
    water:     { color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.85)', icon: '💧' },
    earth:     { color: '#d97706', glow: 'rgba(217, 119, 6, 0.85)',  icon: '🪨' },
    wind:      { color: '#2dd4bf', glow: 'rgba(45, 212, 191, 0.85)', icon: '💨' },
    lightning: { color: '#facc15', glow: 'rgba(250, 204, 21, 0.90)', icon: '⚡' },
    nature:    { color: '#4ade80', glow: 'rgba(74, 222, 128, 0.85)', icon: '🌿' },
    light:     { color: '#fef08a', glow: 'rgba(254, 240, 138, 0.95)', icon: '✨' },
    void:      { color: '#c084fc', glow: 'rgba(168, 85, 247, 0.90)', icon: '⚫' },
    healing:   { color: '#4ade80', glow: 'rgba(74, 222, 128, 0.90)', icon: '💚' },
    physical:  { color: '#f8fafc', glow: 'rgba(248, 250, 252, 0.75)', icon: '⚔️' },
    none:      { color: '#f8fafc', glow: 'rgba(248, 250, 252, 0.75)', icon: '💥' }
};

function _prefersReducedMotion() {
    return typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Returns the DOM cell element for grid coordinate `(x, y)`.
 */
function getBattleCellElement(gridX, gridY) {
    const grid = document.getElementById('battle-grid');
    if (!grid || typeof gameState === 'undefined' || gameState.gridWidth <= 0) return null;
    if (gridX < 0 || gridY < 0 || gridX >= gameState.gridWidth || gridY >= gameState.gridHeight) return null;
    return grid.children[gridY * gameState.gridWidth + gridX] || null;
}

/**
 * Spawns crisp, viewport-anchored floating combat text over `(gridX, gridY)`.
 * Survives battle grid redraws and jitters slightly so multi-hit bursts stay legible.
 */
function createFloatingText(gridX, gridY, text, colorClass = "text-white", options = {}) {
    const cell = getBattleCellElement(gridX, gridY);
    if (!cell) return;

    const rect = cell.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const jitterX = (Math.random() - 0.5) * 22;
    const jitterY = (Math.random() - 0.5) * 10;
    const cx = rect.left + (rect.width / 2) + jitterX;
    const cy = rect.top + (rect.height * 0.38) + jitterY;

    const el = document.createElement('div');
    el.textContent = text;
    const sizeCls = options.isCrit ? 'text-xl tracking-wide' : (options.large ? 'text-base' : 'text-sm');
    el.className = `fixed z-[96] font-bold pointer-events-none select-none whitespace-nowrap ${sizeCls} ${colorClass}`;
    el.style.left = `${cx}px`;
    el.style.top = `${cy}px`;
    el.style.transform = 'translate(-50%, -50%)';
    el.style.textShadow = options.isCrit
        ? '0 0 10px rgba(250, 204, 21, 0.9), 0 2px 4px #000'
        : '0 2px 4px rgba(0, 0, 0, 0.95)';

    document.body.appendChild(el);

    const risePx = options.isCrit ? 54 : 38;
    const duration = options.isCrit ? 1100 : 880;
    const anim = el.animate([
        { transform: 'translate(-50%, -50%) scale(0.65)', opacity: 0.2 },
        { transform: `translate(-50%, calc(-50% - 10px)) scale(${options.isCrit ? 1.35 : 1.08})`, opacity: 1, offset: 0.18 },
        { transform: `translate(-50%, calc(-50% - ${risePx}px)) scale(0.95)`, opacity: 0 }
    ], { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });

    const cleanup = () => { if (el.parentNode) el.parentNode.removeChild(el); };
    anim.onfinish = cleanup;
    setTimeout(cleanup, duration + 100);
}

/**
 * Triggers a micro screen-shake on the battle grid (used for crits & heavy blows).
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
 * Animates a brief directional lunge on the attacker's grid tile toward the target.
 */
function animateAttackLunge(attacker, target) {
    if (_prefersReducedMotion() || !attacker || !target) return;
    const cell = getBattleCellElement(attacker.x, attacker.y);
    if (!cell) return;

    const dx = Math.sign(target.x - attacker.x) * 12;
    const dy = Math.sign(target.y - attacker.y) * 12;
    if (dx === 0 && dy === 0) return;

    cell.animate([
        { transform: 'translate(0, 0) scale(1)' },
        { transform: `translate(${dx}px, ${dy}px) scale(1.12)`, offset: 0.45 },
        { transform: 'translate(0, 0) scale(1)' }
    ], { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
}

/**
 * Launches a fast elemental projectile from `(from.x, from.y)` to `(to.x, to.y)`.
 * Returns a Promise that resolves on impact (~180ms) so spells/ranged attacks feel punchy.
 */
function animateProjectile(from, to, element = 'none') {
    if (_prefersReducedMotion() || !from || !to) return Promise.resolve();
    const startCell = getBattleCellElement(from.x, from.y);
    const endCell = getBattleCellElement(to.x, to.y);
    if (!startCell || !endCell || startCell === endCell) return Promise.resolve();

    const sRect = startCell.getBoundingClientRect();
    const eRect = endCell.getBoundingClientRect();
    if (sRect.width === 0 || eRect.width === 0) return Promise.resolve();

    const theme = ELEMENT_VFX_THEMES[(element || 'none').toLowerCase()] || ELEMENT_VFX_THEMES.none;
    const sx = sRect.left + sRect.width / 2;
    const sy = sRect.top + sRect.height / 2;
    const ex = eRect.left + eRect.width / 2;
    const ey = eRect.top + eRect.height / 2;
    const angle = Math.atan2(ey - sy, ex - sx) * (180 / Math.PI);

    const bolt = document.createElement('div');
    bolt.className = 'fixed z-[94] pointer-events-none select-none flex items-center justify-center rounded-full';
    bolt.style.left = `${sx}px`;
    bolt.style.top = `${sy}px`;
    bolt.style.width = '20px';
    bolt.style.height = '20px';
    bolt.style.background = `radial-gradient(circle, #ffffff 15%, ${theme.color} 65%, transparent 100%)`;
    bolt.style.boxShadow = `0 0 16px 4px ${theme.glow}`;
    bolt.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`;
    bolt.innerHTML = `<span style="font-size: 13px; transform: rotate(${-angle}deg);">${theme.icon}</span>`;
    document.body.appendChild(bolt);

    const distPx = Math.hypot(ex - sx, ey - sy);
    const duration = Math.max(130, Math.min(260, Math.round(distPx * 0.6)));

    return new Promise((resolve) => {
        const anim = bolt.animate([
            { left: `${sx}px`, top: `${sy}px`, transform: `translate(-50%, -50%) rotate(${angle}deg) scale(0.75)`, opacity: 0.9 },
            { left: `${ex}px`, top: `${ey}px`, transform: `translate(-50%, -50%) rotate(${angle}deg) scale(1.2)`, opacity: 1 }
        ], { duration, easing: 'cubic-bezier(0.32, 0, 0.67, 0)' });

        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            if (bolt.parentNode) bolt.parentNode.removeChild(bolt);
            resolve();
        };
        anim.onfinish = finish;
        setTimeout(finish, duration + 60);
    });
}

/**
 * Triggers a visual impact burst ring & tile shake at `(gridX, gridY)`.
 * Supports types: 'hit', 'crit', 'heal', 'block', 'dodge', 'death'.
 */
function animateTileHit(gridX, gridY, options = {}) {
    if (_prefersReducedMotion()) return;
    const cell = getBattleCellElement(gridX, gridY);
    if (!cell) return;

    const rect = cell.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const type = options.type || (options.isCrit ? 'crit' : 'hit');
    const theme = ELEMENT_VFX_THEMES[(options.element || (type === 'heal' ? 'healing' : 'none')).toLowerCase()] || ELEMENT_VFX_THEMES.none;

    // 1. Shake tile on damage hits
    if (type === 'hit' || type === 'crit') {
        cell.classList.remove('coc-hit-shake');
        void cell.offsetWidth;
        cell.classList.add('coc-hit-shake');
        setTimeout(() => cell.classList.remove('coc-hit-shake'), 300);
        if (type === 'crit') triggerBattleShake();
    }

    // 2. Expanding Shockwave / Flash Overlay anchored to viewport
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const baseSize = Math.max(28, Math.min(rect.width, rect.height));

    const ring = document.createElement('div');
    ring.className = 'fixed z-[93] pointer-events-none rounded-full';
    ring.style.left = `${cx}px`;
    ring.style.top = `${cy}px`;
    ring.style.width = `${baseSize}px`;
    ring.style.height = `${baseSize}px`;
    ring.style.transform = 'translate(-50%, -50%)';

    if (type === 'heal') {
        ring.style.border = '3px solid #4ade80';
        ring.style.boxShadow = '0 0 18px rgba(74, 222, 128, 0.85), inset 0 0 12px rgba(74, 222, 128, 0.5)';
    } else if (type === 'block') {
        ring.style.border = '4px solid #38bdf8';
        ring.style.boxShadow = '0 0 18px rgba(56, 189, 248, 0.9)';
    } else if (type === 'dodge') {
        ring.style.border = '2px dashed #a7f3d0';
        ring.style.boxShadow = '0 0 12px rgba(167, 243, 208, 0.7)';
    } else if (type === 'death') {
        ring.style.background = 'radial-gradient(circle, rgba(254, 202, 202, 0.9) 0%, rgba(220, 38, 38, 0.5) 55%, transparent 100%)';
        ring.style.boxShadow = '0 0 24px rgba(239, 68, 68, 0.9)';
    } else {
        ring.style.border = `${type === 'crit' ? 4 : 3}px solid ${theme.color}`;
        ring.style.background = `radial-gradient(circle, ${theme.glow} 0%, transparent 70%)`;
        ring.style.boxShadow = `0 0 ${type === 'crit' ? 24 : 14}px ${theme.glow}`;
    }

    document.body.appendChild(ring);

    const endScale = type === 'crit' ? 1.9 : (type === 'death' ? 2.1 : 1.45);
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