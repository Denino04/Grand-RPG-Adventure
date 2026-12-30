// rendering_skilltree.js
// Part 2 of 4 of the split Rendering System:
// Cross-platform (PC & Mobile) Constellation Skill Tree renderer, radial layout,
// unified pointer pan & pinch-to-zoom engine, floating HUD controls, interactive
// Skill Inspector card, dual-sort/search sidebar & mobile drawer, and Loadout modals.

// =============================================================================
// SECTION 1: VIEWPORT CONSTANTS & SHARED HELPERS
// =============================================================================

const SKILL_TREE_MIN_ZOOM = 0.05;
const SKILL_TREE_MAX_ZOOM = 2.5;
const SKILL_TREE_SIDEBAR_WIDTH = 288; // Tailwind w-72 on md+ screens

let _skillTreeRuntime = {
    x: 0,
    y: 0,
    scale: 0.45,
    centerX: 1000,
    centerY: 1000,
    canvasSize: 2000,
    lastDragEndTime: 0,
    cleanupFn: null
};

function _isMobileViewport() {
    return window.innerWidth < 768;
}

function _getVisibleCanvasRect(viewport) {
    const rect = viewport.getBoundingClientRect();
    const sidebarOpen = !_isMobileViewport() && !gameState.skillTreeSidebarCollapsed;
    const sidebarW = sidebarOpen ? SKILL_TREE_SIDEBAR_WIDTH : 0;
    const visibleW = Math.max(120, rect.width - sidebarW);
    return {
        width: rect.width,
        height: rect.height,
        visibleW,
        centerX: visibleW / 2,
        centerY: rect.height / 2,
        left: rect.left,
        top: rect.top
    };
}

function _applySkillTreeTransform(smooth = false) {
    const content = document.getElementById('skill-tree-content');
    if (!content) return;

    _skillTreeRuntime.scale = Math.min(Math.max(SKILL_TREE_MIN_ZOOM, _skillTreeRuntime.scale), SKILL_TREE_MAX_ZOOM);

    content.style.transition = smooth ? 'transform 0.22s ease-out' : 'none';
    content.style.transform = `translate(${_skillTreeRuntime.x}px, ${_skillTreeRuntime.y}px) scale(${_skillTreeRuntime.scale})`;

    if (smooth) {
        clearTimeout(_skillTreeRuntime._transitionTimer);
        _skillTreeRuntime._transitionTimer = setTimeout(() => {
            if (content) content.style.transition = 'none';
        }, 240);
    }

    if (gameState.skillTreeConfig) {
        gameState.skillTreeConfig.x = _skillTreeRuntime.x;
        gameState.skillTreeConfig.y = _skillTreeRuntime.y;
        gameState.skillTreeConfig.zoom = _skillTreeRuntime.scale;
    }

    const zoomReadout = document.getElementById('skill-tree-zoom-readout');
    if (zoomReadout) {
        zoomReadout.textContent = `${Math.round(_skillTreeRuntime.scale * 100)}%`;
    }
}

function _cleanupSkillTreeListeners() {
    if (typeof _skillTreeRuntime.cleanupFn === 'function') {
        _skillTreeRuntime.cleanupFn();
        _skillTreeRuntime.cleanupFn = null;
    }
}

// =============================================================================
// SECTION 2: TOOLTIPS, INSPECTOR CARD & CAMERA CONTROLS
// =============================================================================

/**
 * Hover tooltip for desktop (also used by battle_core.js for battle skill buttons).
 */
window.showSkillNodeTooltip = function(skillId, event) {
    if (gameState.blockTooltips || typeof SKILL_TREE === 'undefined') return;
    if (_isMobileViewport() && gameState.currentView === 'skill_tree') return;

    const node = SKILL_TREE[skillId];
    if (!node) return;

    const typeColors = {
        active:  'text-red-400',
        toggle:  'text-purple-400',
        passive: 'text-cyan-400',
        trigger: 'text-yellow-400',
        synergy: 'text-amber-400 font-bold',
        mastery: 'text-fuchsia-400 font-bold uppercase tracking-widest border-b-2 border-fuchsia-500'
    };

    const typeColorClass = typeColors[node.type] || 'text-gray-400';
    const match = (node.description || '').match(/^"(.+?)"\s*(.*)$/);
    const flavorText = match ? `"${match[1]}"` : '';
    const statsText = match ? match[2] : (node.description || '');
    const mode = player.skillDescriptionMode || 'detailed';
    const displayDesc = (mode === 'simple' && flavorText)
        ? `<span class="italic text-yellow-100/80">${flavorText}</span>`
        : (statsText || flavorText);

    const content = `
        <div class="text-left min-w-[200px] max-w-[260px]">
            <div class="font-bold text-yellow-300 text-base mb-1">${node.name}</div>
            <div class="text-xs ${typeColorClass} font-bold uppercase tracking-wider mb-2 border-b border-slate-600 pb-1">${node.type.toUpperCase()}</div>
            <div class="text-sm text-gray-300 leading-snug">${displayDesc}</div>
            ${mode === 'simple' && flavorText ? '<div class="mt-2 text-[10px] text-gray-500 uppercase">Detailed stats hidden</div>' : ''}
        </div>`;

    showSimpleTooltip(content, event);
};

/**
 * Renders or hides the floating Skill Inspector card without rebuilding the SVG tree.
 * Gives mobile and desktop users a safe way to read requirements & unlock/equip skills.
 */
function updateSkillInspectorCard(skillId = null) {
    gameState.selectedSkillId = skillId;

    // Update node selection ring on canvas
    document.querySelectorAll('.skill-node-selected').forEach(el => el.classList.remove('skill-node-selected'));
    if (skillId) {
        document.getElementById(`skill-node-${skillId}`)?.classList.add('skill-node-selected');
    }

    const host = document.getElementById('skill-inspector-host');
    if (!host) return;

    if (!skillId || !SKILL_TREE[skillId]) {
        host.innerHTML = '';
        host.classList.add('hidden');
        return;
    }

    const node = SKILL_TREE[skillId];
    const isOwned = player.hasSkill(skillId);
    const canUnlock = player.canUnlockSkill(skillId);
    const isEquipped = player.isSkillEquipped(skillId);
    const canEquip = isOwned && (node.type === 'active' || node.type === 'toggle');
    const lockedExclusive = Boolean(node.exclusiveWith && player.hasSkill(node.exclusiveWith));

    const reqCheck = typeof checkSkillRequirements === 'function' ? checkSkillRequirements(skillId) : { allowed: true };
    const reqBadge = !reqCheck.allowed
        ? `<span class="px-1.5 py-0.5 rounded bg-red-950/80 border border-red-600/60 text-red-300 text-[10px]">Requires: ${reqCheck.required}</span>`
        : `<span class="px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-600/50 text-emerald-300 text-[10px]">Gear Compatible</span>`;

    const match = (node.description || '').match(/^"(.+?)"\s*(.*)$/);
    const flavorText = match ? `"${match[1]}"` : '';
    const statsText = match ? match[2] : (node.description || '');
    const mode = player.skillDescriptionMode || 'detailed';
    const bodyDesc = (mode === 'simple' && flavorText)
        ? `<p class="italic text-yellow-100/80 text-xs leading-relaxed">${flavorText}</p>`
        : `${flavorText ? `<p class="italic text-gray-400 text-[11px] mb-1.5 leading-snug">${flavorText}</p>` : ''}
           <div class="text-xs text-gray-200 leading-relaxed">${statsText}</div>`;

    // Missing parent prerequisites info
    let prereqHtml = '';
    if (!isOwned && Array.isArray(node.parents) && node.parents.length > 0) {
        const missing = node.parents.filter(pid => !player.hasSkill(pid)).map(pid => SKILL_TREE[pid]?.name || pid);
        if (missing.length > 0) {
            prereqHtml = `<p class="text-[11px] text-amber-300 mt-2">Requires parent skill: <strong>${missing.join(', ')}</strong></p>`;
        }
    }

    let actionBtnHtml = '';
    if (lockedExclusive) {
        actionBtnHtml = `<button type="button" class="btn btn-secondary text-xs w-full py-2 opacity-60" disabled>Locked (Mutually Exclusive)</button>`;
    } else if (!isOwned) {
        const isMastery = node.costType === 'mastery';
        const ptLabel = isMastery ? '1 Mastery Point' : '1 Skill Point';
        const hasPts = isMastery ? (player.masteryPoints || 0) > 0 : (player.skillPoints || 0) > 0;
        const disabledReason = !canUnlock ? (hasPts ? 'Unlock Parent First' : `Need ${ptLabel}`) : '';

        actionBtnHtml = canUnlock
            ? `<button type="button" onclick="confirmUnlockSkillNode('${skillId}')" class="btn btn-item text-xs w-full py-2 shadow-md">✨ Unlock (${ptLabel})</button>`
            : `<button type="button" class="btn btn-secondary text-xs w-full py-2 opacity-70" disabled>${disabledReason}</button>`;
    } else if (canEquip) {
        actionBtnHtml = isEquipped
            ? `<button type="button" onclick="toggleSkillEquip('${skillId}')" class="btn btn-action text-xs w-full py-2">Unequip from Loadout</button>`
            : `<button type="button" onclick="toggleSkillEquip('${skillId}')" class="btn btn-primary text-xs w-full py-2">Equip to Loadout (${player.equippedSkills.length}/${player.maxSkillCapacity})</button>`;
    } else {
        actionBtnHtml = `<div class="text-center text-[11px] text-cyan-300 font-semibold py-1 bg-cyan-950/40 rounded border border-cyan-800/50">✓ Passive Active Automatically</div>`;
    }

    host.innerHTML = `
        <div class="bg-slate-900/95 backdrop-blur-md border-2 border-yellow-500/80 rounded-xl p-3 shadow-2xl text-left w-full max-w-sm pointer-events-auto">
            <div class="flex justify-between items-start gap-2 mb-1.5">
                <div>
                    <h3 class="font-bold text-yellow-300 text-sm leading-tight">${node.name}</h3>
                    <div class="flex flex-wrap items-center gap-1.5 mt-1">
                        <span class="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-purple-300 border border-slate-700">${node.type}</span>
                        <span class="text-[10px] text-gray-400">${_getSkillCategoryName(node)}</span>
                        ${reqBadge}
                    </div>
                </div>
                <button type="button" onclick="updateSkillInspectorCard(null)" class="text-gray-400 hover:text-white text-lg leading-none px-1" aria-label="Close details">&times;</button>
            </div>
            <div class="max-h-36 overflow-y-auto inventory-scrollbar pr-1 my-2 border-t border-slate-700/70 pt-2">
                ${bodyDesc}
                ${prereqHtml}
            </div>
            <div class="mt-2">${actionBtnHtml}</div>
        </div>`;

    host.classList.remove('hidden');
}

window.confirmUnlockSkillNode = function(skillId) {
    if (!player || !player.canUnlockSkill(skillId)) return;
    hideSimpleTooltip();
    player.unlockSkill(skillId);
    // Keep inspector open on the newly unlocked node so user can immediately equip it
    updateSkillInspectorCard(skillId);
    saveGame();
};

window.handleNodeClick = function(skillId, canUnlock) {
    // Prevent accidental taps right after a pan or pinch gesture
    if (Date.now() - _skillTreeRuntime.lastDragEndTime < 150) return;
    hideSimpleTooltip();
    updateSkillInspectorCard(skillId);
};

window.focusSkillNode = function(skillId, openInspector = true) {
    const viewport = document.getElementById('skill-tree-viewport');
    const layout = gameState.skillTreeConfig?.layout;
    if (!viewport || !layout || !layout[skillId]) return;

    const vis = _getVisibleCanvasRect(viewport);
    const nodeX = _skillTreeRuntime.centerX + layout[skillId].x;
    const nodeY = _skillTreeRuntime.centerY + layout[skillId].y;

    _skillTreeRuntime.scale = Math.max(_skillTreeRuntime.scale, _isMobileViewport() ? 0.35 : 0.55);
    _skillTreeRuntime.x = vis.centerX - (nodeX * _skillTreeRuntime.scale);
    _skillTreeRuntime.y = vis.centerY - (nodeY * _skillTreeRuntime.scale);
    _applySkillTreeTransform(true);

    if (openInspector) updateSkillInspectorCard(skillId);
    if (_isMobileViewport()) {
        document.getElementById('mobile-skill-drawer')?.classList.add('translate-y-full');
        document.getElementById('mobile-drawer-backdrop')?.classList.add('hidden');
    }
};

window.zoomSkillTree = function(factor) {
    const viewport = document.getElementById('skill-tree-viewport');
    if (!viewport) return;

    const vis = _getVisibleCanvasRect(viewport);
    const wx = (vis.centerX - _skillTreeRuntime.x) / _skillTreeRuntime.scale;
    const wy = (vis.centerY - _skillTreeRuntime.y) / _skillTreeRuntime.scale;

    _skillTreeRuntime.scale = Math.min(Math.max(SKILL_TREE_MIN_ZOOM, _skillTreeRuntime.scale * factor), SKILL_TREE_MAX_ZOOM);
    _skillTreeRuntime.x = vis.centerX - (wx * _skillTreeRuntime.scale);
    _skillTreeRuntime.y = vis.centerY - (wy * _skillTreeRuntime.scale);
    _applySkillTreeTransform(true);
};

window.centerSkillTreeView = function(fitVisible = false) {
    const viewport = document.getElementById('skill-tree-viewport');
    const layout = gameState.skillTreeConfig?.layout;
    if (!viewport || !layout) return;

    const vis = _getVisibleCanvasRect(viewport);

    if (fitVisible) {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const id in layout) {
            const nodeData = SKILL_TREE[id];
            if (!nodeData) continue;
            const visible = player.hasSkill(id) || id === 'the_root' || (nodeData.parents?.some(p => player.hasSkill(p)));
            if (!visible) continue;
            const nx = _skillTreeRuntime.centerX + layout[id].x;
            const ny = _skillTreeRuntime.centerY + layout[id].y;
            if (nx < minX) minX = nx;
            if (nx > maxX) maxX = nx;
            if (ny < minY) minY = ny;
            if (ny > maxY) maxY = ny;
        }
        if (minX < Infinity) {
            const pad = 350;
            const boxW = Math.max(600, (maxX - minX) + pad * 2);
            const boxH = Math.max(600, (maxY - minY) + pad * 2);
            const midX = (minX + maxX) / 2;
            const midY = (minY + maxY) / 2;

            _skillTreeRuntime.scale = Math.min(
                0.75,
                Math.max(SKILL_TREE_MIN_ZOOM, Math.min(vis.visibleW / boxW, vis.height / boxH) * 0.9)
            );
            _skillTreeRuntime.x = vis.centerX - (midX * _skillTreeRuntime.scale);
            _skillTreeRuntime.y = vis.centerY - (midY * _skillTreeRuntime.scale);
            _applySkillTreeTransform(true);
            return;
        }
    }

    // Default: center directly on The First Breath (the_root)
    const defaultZoom = _isMobileViewport() ? 0.28 : 0.42;
    _skillTreeRuntime.scale = defaultZoom;
    _skillTreeRuntime.x = vis.centerX - (_skillTreeRuntime.centerX * defaultZoom);
    _skillTreeRuntime.y = vis.centerY - (_skillTreeRuntime.centerY * defaultZoom);
    _applySkillTreeTransform(true);
};

window.toggleSkillDescMode = function(shouldRender = true) {
    hideSimpleTooltip();
    player.skillDescriptionMode = player.skillDescriptionMode === 'simple' ? 'detailed' : 'simple';
    if (shouldRender) renderSkillTree();
};

window.toggleSkillEquip = function(skillId) {
    hideSimpleTooltip();
    gameState.blockTooltips = true;
    setTimeout(() => { gameState.blockTooltips = false; }, 250);
    player.toggleSkillEquip(skillId);
    renderSkillTree();
};

window.handleUnequipAll = function() {
    if (!player) return;
    player.unequipAllSkills();
    renderSkillTree();
};

window.togglePassivePin = function(skillId) {
    player.pinnedPassives = player.pinnedPassives || [];
    const idx = player.pinnedPassives.indexOf(skillId);
    if (idx > -1) player.pinnedPassives.splice(idx, 1);
    else player.pinnedPassives.push(skillId);
    renderBattle('passives_select');
};

window.setSkillTreeSortPrimary = function(mode) {
    if (!player) return;
    player.skillTreeSortPrimary = mode;
    renderSkillTree();
};

window.setSkillTreeSortSecondary = function(mode) {
    if (!player) return;
    player.skillTreeSortSecondary = mode;
    renderSkillTree();
};

window.toggleSkillTreeFullScreen = function() {
    const container = document.getElementById('skill-tree-container');
    if (!container) return;
    const constraints = ['md:relative', 'md:inset-auto', 'md:z-auto'];
    const isFull = !container.classList.contains('md:relative');
    if (isFull) {
        container.classList.add(...constraints);
        container.classList.remove('z-[80]');
    } else {
        container.classList.remove(...constraints);
        container.classList.add('z-[80]');
    }
};

window.toggleSkillTreeSidebar = function() {
    gameState.skillTreeSidebarCollapsed = !gameState.skillTreeSidebarCollapsed;
    renderSkillTree();
};

window.toggleSkillDrawer = function(forceClose = false) {
    const drawer = document.getElementById('mobile-skill-drawer');
    const backdrop = document.getElementById('mobile-drawer-backdrop');
    if (!drawer) return;

    const shouldClose = forceClose || !drawer.classList.contains('translate-y-full');
    drawer.classList.toggle('translate-y-full', shouldClose);
    if (backdrop) backdrop.classList.toggle('hidden', shouldClose);
};

window.toggleLoadoutDetail = function(index) {
    gameState.skillLoadoutOpenSlot = gameState.skillLoadoutOpenSlot === index ? null : index;
    renderSkillTree();
};

window.exitSkillTree = function() {
    _cleanupSkillTreeListeners();
    hideSimpleTooltip();
    gameState.selectedSkillId = null;
    document.body.classList.remove('view-skill_tree');
    renderCharacterSheet();
};

// =============================================================================
// SECTION 3: CATEGORY LABELS, COLORS & DUAL-SORTING
// =============================================================================

function _getSkillCategoryName(skill) {
    if (skill.id === 'the_root' || skill.branch === 'Core') return 'Core / Passive';
    if (['Mercantile', 'Craftsmanship', 'Gardener'].includes(skill.branch)) return skill.branch;
    if (skill.armorReq === 'Heavy') return 'Heavy Armor Defense';
    if (skill.armorReq === 'Light') return 'Light Armor Defense';
    if (skill.weaponReq) return `${skill.weaponReq} Arts`;
    if (skill.elementReq === 'elemental') return 'Elemental Mastery';
    if (skill.elementReq) return `${capitalize(skill.elementReq)} Magic`;
    if (skill.branch === 'Magic - ST') return 'Single Target Magic';
    if (skill.branch === 'Magic - AoE') return 'Area of Effect Magic';
    if (skill.branch === 'Magic - Utility') return 'Utility Magic';
    if (skill.branch === 'Magic') return 'General Magic';
    if (skill.branch === 'Strength') return 'Strength General';
    if (skill.branch === 'Dexterity') return 'Dexterity General';
    if (skill.branch === 'Physical') return 'Physical';
    if (skill.costType === 'mastery') return 'Mastery Arts';
    return skill.branch || 'Miscellaneous';
}

function _getSkillTypeColor(type, costType) {
    if (costType === 'mastery') return '#4a044e';
    if (type === 'active') return '#450a0a';
    if (type === 'toggle') return '#3b0764';
    if (type === 'synergy') return '#431407';
    if (type === 'trigger') return '#422006';
    return '#083344';
}

function _getSkillCategoryColor(skill) {
    const elemColors = {
        fire: '#b91c1c', water: '#0369a1', earth: '#57534e', wind: '#0d9488',
        lightning: '#facc15', nature: '#15803d', light: '#e2e8f0', void: '#171717', elemental: '#7c3aed'
    };
    if (skill.elementReq && elemColors[skill.elementReq]) return elemColors[skill.elementReq];

    const wepColors = {
        'Hand-to-Hand': '#c2410c', 'Longsword': '#1e40af', 'Axe': '#991b1b', 'Hammer': '#92400e', 'Lance': '#b45309',
        'Dagger': '#1e293b', 'Thrusting Sword': '#be185d', 'Curved Sword': '#0f766e', 'Reaper': '#6b21a8', 'Bow': '#15803d'
    };
    if (skill.weaponReq && wepColors[skill.weaponReq]) return wepColors[skill.weaponReq];

    const branchColors = {
        'Mercantile': '#fbbf24', 'Craftsmanship': '#2dd4bf', 'Gardener': '#a3e635',
        'Magic - ST': '#be185d', 'Magic - AoE': '#a21caf', 'Magic - Utility': '#0ea5e9',
        'Strength': '#450a0a', 'Dexterity': '#064e3b'
    };
    if (branchColors[skill.branch]) return branchColors[skill.branch];
    if (skill.branch?.startsWith('Magic')) return '#581c87';
    return '#334155';
}

function getDualSortedSkills(unlockedIds) {
    const skills = unlockedIds
        .filter(id => SKILL_TREE[id])
        .map(id => ({ ...SKILL_TREE[id], id }));

    const primary = player.skillTreeSortPrimary || 'branch';
    const secondary = player.skillTreeSortSecondary || 'tier';

    const depthCache = {};
    const getDepth = (nodeId) => {
        if (depthCache[nodeId] !== undefined) return depthCache[nodeId];
        if (nodeId === 'the_root') return (depthCache[nodeId] = 0);
        const node = SKILL_TREE[nodeId];
        if (!node?.parents?.length) return (depthCache[nodeId] = 0);
        return (depthCache[nodeId] = Math.max(...node.parents.map(getDepth)) + 1);
    };

    const getComparator = (mode) => {
        if (mode === 'alpha') return (a, b) => a.name.localeCompare(b.name);
        if (mode === 'tier') return (a, b) => getDepth(a.id) - getDepth(b.id);
        if (mode === 'type') {
            const order = ['mastery', 'active', 'toggle', 'synergy', 'trigger', 'passive'];
            return (a, b) => order.indexOf(a.costType === 'mastery' ? 'mastery' : a.type) - order.indexOf(b.costType === 'mastery' ? 'mastery' : b.type);
        }
        if (mode === 'branch') return (a, b) => _getSkillCategoryName(a).localeCompare(_getSkillCategoryName(b));
        return () => 0;
    };

    const groups = {};
    skills.forEach(skill => {
        let groupKey = 'General';
        if (primary === 'alpha') groupKey = 'All Skills';
        else if (primary === 'tier') groupKey = `Tier ${getDepth(skill.id)}`;
        else if (primary === 'type') {
            groupKey = skill.costType === 'mastery' ? 'Mastery Arts'
                : (skill.type === 'active' ? 'Active'
                : (skill.type === 'toggle' ? 'Stance'
                : (skill.type === 'synergy' ? 'Synergy'
                : (skill.type === 'trigger' ? 'Trigger' : 'Passive'))));
        } else if (primary === 'branch') {
            groupKey = _getSkillCategoryName(skill);
        }
        if (!groups[groupKey]) groups[groupKey] = [];
        groups[groupKey].push(skill);
    });

    const comp = getComparator(secondary);
    const alpha = getComparator('alpha');
    const sortFn = (a, b) => comp(a, b) || alpha(a, b);

    if (player.equippedSkills?.length > 0) {
        const equipped = player.equippedSkills
            .filter(id => SKILL_TREE[id])
            .map(id => ({ ...SKILL_TREE[id], id }))
            .sort(sortFn);
        if (equipped.length > 0) groups['Equipped Skills'] = equipped;
    }

    Object.keys(groups).forEach(k => groups[k].sort(sortFn));

    const order = [
        'Equipped Skills', 'Core / Passive', 'Mercantile', 'Craftsmanship', 'Gardener',
        'Physical', 'Strength General', 'Heavy Armor Defense', 'Dexterity General', 'Light Armor Defense',
        'Hand-to-Hand Arts', 'Longsword Arts', 'Axe Arts', 'Hammer Arts', 'Lance Arts',
        'Dagger Arts', 'Thrusting Sword Arts', 'Curved Sword Arts', 'Reaper Arts', 'Bow Arts',
        'General Magic', 'Utility Magic', 'Single Target Magic', 'Area of Effect Magic', 'Elemental Mastery',
        'Fire Magic', 'Water Magic', 'Earth Magic', 'Wind Magic', 'Lightning Magic', 'Nature Magic', 'Light Magic', 'Void Magic',
        'Mastery Arts', 'Active', 'Stance', 'Synergy', 'Trigger', 'Passive'
    ];

    const ordered = {};
    Object.keys(groups).sort((a, b) => {
        if (a.startsWith('Tier') && b.startsWith('Tier')) return parseInt(a.split(' ')[1], 10) - parseInt(b.split(' ')[1], 10);
        const iA = order.indexOf(a), iB = order.indexOf(b);
        if (iA !== -1 && iB !== -1) return iA - iB;
        if (iA !== -1) return -1;
        if (iB !== -1) return 1;
        return a.localeCompare(b);
    }).forEach(k => { ordered[k] = groups[k]; });

    return ordered;
}

function generateSkillListHtml(groups) {
    let html = '';
    const search = (gameState.skillTreeSearchTerm || '').toLowerCase().trim();

    Object.keys(groups).forEach(groupName => {
        let skills = groups[groupName];
        if (search) {
            skills = skills.filter(s =>
                s.name.toLowerCase().includes(search) ||
                (s.branch || '').toLowerCase().includes(search) ||
                _getSkillCategoryName(s).toLowerCase().includes(search)
            );
            if (skills.length === 0) return;
        }

        const headerColor = groupName === 'Equipped Skills'
            ? 'text-green-400 font-bold tracking-widest border-green-600/50'
            : 'text-yellow-300';

        const cards = skills.map(skill => {
            const canEquip = skill.type === 'active' || skill.type === 'toggle';
            const isEquipped = player.isSkillEquipped(skill.id);
            const gradient = `background-image: linear-gradient(135deg, ${_getSkillTypeColor(skill.type, skill.costType)} 20%, ${_getSkillCategoryColor(skill)} 80%);`;
            const border = isEquipped
                ? 'border-2 border-green-400 shadow-[0_0_8px_rgba(74,222,128,0.5)]'
                : 'border border-transparent opacity-90 hover:opacity-100 hover:border-white/25';

            // Active/Toggle cards toggle equip on tap; Passive cards jump to & inspect the node.
            // Every card also has a tiny locate button to jump directly to its node in the tree.
            const mainClick = canEquip ? `toggleSkillEquip('${skill.id}')` : `focusSkillNode('${skill.id}', true)`;

            return `<div class="rounded p-2 min-h-[3.25rem] flex items-center justify-center text-center relative cursor-pointer shadow-md transition-all ${border}"
                         style="${gradient}"
                         onclick="${mainClick}"
                         onmouseover="showSkillNodeTooltip('${skill.id}', event)" onmouseout="hideSimpleTooltip()">
                ${isEquipped ? '<div class="absolute -top-1 -right-1 bg-slate-900 text-green-400 text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center border border-green-500">✓</div>' : ''}
                <button type="button" onclick="event.stopPropagation(); focusSkillNode('${skill.id}', true)"
                        class="absolute bottom-0.5 right-0.5 w-5 h-5 rounded bg-black/50 hover:bg-black/80 text-[10px] text-gray-200 flex items-center justify-center"
                        title="Locate & Inspect">⌖</button>
                <span class="text-[11px] font-bold text-white leading-tight line-clamp-2 pr-3 pointer-events-none" style="text-shadow: 0 1px 3px black;">${skill.name}</span>
            </div>`;
        }).join('');

        html += `<div class="bg-slate-800/50 rounded border border-slate-700 p-2">
            <h4 class="text-[10px] font-bold ${headerColor} uppercase mb-2 border-b border-slate-700 pb-1">${groupName}</h4>
            <div class="grid grid-cols-2 gap-2">${cards}</div>
        </div>`;
    });

    return html || `<div class="p-4 text-center text-gray-500 text-xs italic">No skills matching "${escapeHtmlText(search)}"</div>`;
}

window.filterSkillTreeList = function(searchTerm) {
    gameState.skillTreeSearchTerm = searchTerm;
    const html = generateSkillListHtml(getDualSortedSkills(player.unlockedSkills));
    const pc = document.getElementById('skill-tree-list-pc');
    const mob = document.getElementById('skill-tree-list-mobile');
    if (pc) pc.innerHTML = html;
    if (mob) mob.innerHTML = html;
};

// =============================================================================
// SECTION 4: SKILL LOADOUT STRIP & MODAL HANDLERS (NO NATIVE prompt/confirm)
// =============================================================================

function renderLoadoutUI() {
    const maxSlots = player.getMaxLoadoutSlots();
    const openSlot = gameState.skillLoadoutOpenSlot;

    let html = `<div class="bg-slate-900/50 border-y border-slate-700/50 py-2 mb-1 select-none">
        <div class="flex justify-between items-center mb-1 px-1">
            <span class="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Loadouts</span>
        </div>
        <div class="flex flex-wrap gap-1.5 px-1">`;

    for (let i = 0; i < maxSlots; i++) {
        const loadout = player.skillLoadouts[i];
        const hasData = Boolean(loadout?.skills?.length > 0);
        const isOpen = openSlot === i;
        const label = (hasData && loadout.name && !loadout.name.startsWith('Loadout'))
            ? loadout.name.substring(0, 2).toUpperCase()
            : String(i + 1);

        const stateCls = isOpen
            ? "bg-yellow-900/40 border-yellow-500 text-yellow-200 ring-1 ring-yellow-500/50 z-10"
            : (hasData ? "bg-slate-800 border-slate-600 text-cyan-400 hover:bg-slate-700" : "bg-slate-900/50 border-slate-800 border-dashed text-gray-600 hover:border-gray-500");

        html += `<button type="button" onclick="toggleLoadoutDetail(${i})" class="w-9 h-9 rounded border flex items-center justify-center cursor-pointer transition-all relative ${stateCls}" title="${hasData ? escapeHtmlText(loadout.name || `Loadout ${i + 1}`) : 'Empty Slot'}">
            <span class="font-bold text-xs font-mono">${label}</span>
            ${hasData ? '<div class="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-cyan-400"></div>' : ''}
        </button>`;
    }
    html += `</div>`;

    if (openSlot !== undefined && openSlot !== null && openSlot < maxSlots) {
        const loadout = player.skillLoadouts[openSlot];
        const hasData = Boolean(loadout?.skills?.length > 0);
        const displayName = hasData ? escapeHtmlText(loadout.name || `Loadout ${openSlot + 1}`) : `Empty Slot ${openSlot + 1}`;

        html += `<div class="mx-1 mt-2 p-2 bg-slate-800/90 rounded border border-slate-600 shadow-xl">
            <div class="flex justify-between items-center mb-2 border-b border-slate-700/50 pb-1">
                <div class="flex items-center gap-2">
                    <span class="text-[11px] font-bold ${hasData ? 'text-cyan-100' : 'text-gray-500'}">${displayName}</span>
                    ${hasData ? `<button type="button" onclick="handleRenameLoadout(${openSlot})" class="text-xs text-gray-400 hover:text-yellow-300" title="Rename Loadout">✏️</button>` : ''}
                </div>
                ${hasData ? `<span class="text-[10px] text-gray-400 font-mono">${loadout.skills.length} Skills</span>` : ''}
            </div>`;

        if (hasData) {
            html += `<div class="flex flex-wrap gap-1 mb-3 max-h-28 overflow-y-auto">` +
                loadout.skills.filter(id => SKILL_TREE[id]).map(id => {
                    const s = SKILL_TREE[id];
                    const cls = s.type === 'active' ? 'border-red-900/50 text-red-200 bg-red-950/30' : 'border-purple-900/50 text-purple-200 bg-purple-950/30';
                    return `<div class="px-1.5 py-0.5 rounded border ${cls} text-[10px] truncate max-w-full">${s.name}</div>`;
                }).join('') +
                `</div>
                <div class="flex gap-2">
                    <button type="button" onclick="handleLoadLoadout(${openSlot})" class="flex-1 btn btn-primary text-xs py-1.5">Equip Build</button>
                    <button type="button" onclick="handleSaveLoadout(${openSlot})" class="px-3 btn btn-secondary text-xs py-1.5">Save Over</button>
                </div>`;
        } else {
            html += `<div class="text-center py-2">
                <p class="text-[11px] text-gray-500 mb-2 italic">No skills stored in this slot.</p>
                <button type="button" onclick="handleSaveLoadout(${openSlot})" class="w-full btn btn-secondary text-xs py-1.5 border-dashed border-gray-600">Save Current Skills</button>
            </div>`;
        }
        html += `</div>`;
    }

    html += `</div>`;
    return html;
}

window.handleRenameLoadout = function(index) {
    if (!player || !player.skillLoadouts[index]) return;
    const currentName = player.skillLoadouts[index].name || `Loadout ${index + 1}`;

    document.getElementById('loadout-rename-modal')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'loadout-rename-modal';
    overlay.className = 'fixed inset-0 bg-black/80 z-[130] flex items-center justify-center p-4';
    overlay.innerHTML = `
        <div class="bg-slate-900 border-2 border-yellow-500 rounded-lg p-5 max-w-xs w-full text-center shadow-2xl">
            <h3 class="font-medieval text-xl text-yellow-300 mb-3">Rename Loadout</h3>
            <input type="text" id="loadout-rename-input" maxlength="20" value="${escapeHtmlText(currentName)}"
                   class="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-sm text-white mb-4 focus:border-yellow-400 outline-none">
            <div class="flex justify-center gap-3">
                <button type="button" id="loadout-rename-cancel" class="btn btn-secondary text-xs px-4 py-1.5">Cancel</button>
                <button type="button" id="loadout-rename-save" class="btn btn-primary text-xs px-4 py-1.5">Save</button>
            </div>
        </div>`;

    document.body.appendChild(overlay);
    const input = overlay.querySelector('#loadout-rename-input');
    input.focus();
    input.select();

    overlay.querySelector('#loadout-rename-cancel').onclick = () => overlay.remove();
    overlay.querySelector('#loadout-rename-save').onclick = () => {
        const val = input.value.trim();
        if (val) {
            player.renameLoadout(index, val);
            saveGame();
        }
        overlay.remove();
        renderSkillTree();
    };
};

window.handleSaveLoadout = function(index) {
    if (player.equippedSkills.length === 0) {
        addToLog("Equip some skills before saving a loadout!", "text-yellow-300");
        return;
    }

    const doSave = () => {
        player.saveLoadout(index);
        addToLog(`Loadout ${index + 1} saved.`, "text-green-300");
        saveGame();
        if (gameState.currentView === 'skill_tree') renderSkillTree();
    };

    const existing = player.skillLoadouts[index];
    if (existing?.skills?.length > 0 && typeof showModal === 'function') {
        showModal("Overwrite Loadout?", `Overwrite "${escapeHtmlText(existing.name || `Loadout ${index + 1}`)}" with your currently equipped skills?`, "Overwrite", doSave);
    } else {
        doSave();
    }
};

window.handleLoadLoadout = function(index) {
    if (player.loadLoadout(index)) {
        addToLog(`Loadout ${index + 1} equipped!`, "text-cyan-300");
        if (gameState.currentView === 'skill_tree') renderSkillTree();
    } else {
        addToLog("Empty slot.", "text-gray-400");
    }
};

// =============================================================================
// SECTION 5: RADIAL LAYOUT & CONSTELLATION RENDERER
// =============================================================================

function _computeSkillTreeLayout() {
    const layout = {};
    const childrenMap = {};
    Object.keys(SKILL_TREE).forEach(id => { childrenMap[id] = []; });

    Object.keys(SKILL_TREE).forEach(id => {
        if (id === 'the_root') return;
        const parentId = SKILL_TREE[id].parents?.[0] || 'the_root';
        if (!childrenMap[parentId]) childrenMap[parentId] = [];
        childrenMap[parentId].push(id);
    });

    const leafCounts = {};
    const countLeaves = (id) => {
        const kids = childrenMap[id] || [];
        if (kids.length === 0) return (leafCounts[id] = 1);
        return (leafCounts[id] = kids.reduce((acc, c) => acc + countLeaves(c), 0));
    };
    countLeaves('the_root');

    // Slightly wider radial spacing so deep leaf labels don't collide
    const spacing = 640;
    const assignCoords = (id, startAngle, endAngle, depth) => {
        const mid = startAngle + (endAngle - startAngle) / 2;
        const radius = depth * spacing;
        layout[id] = { x: Math.cos(mid) * radius, y: Math.sin(mid) * radius, angle: mid, id, depth };

        const kids = childrenMap[id] || [];
        let cursor = startAngle;
        const span = endAngle - startAngle;
        kids.forEach(childId => {
            const wedge = (leafCounts[childId] / leafCounts[id]) * span;
            assignCoords(childId, cursor, cursor + wedge, depth + 1);
            cursor += wedge;
        });
    };

    assignCoords('the_root', -Math.PI / 2, (Math.PI * 3) / 2, 0);
    return layout;
}

function renderSkillTree() {
    lastViewBeforeInventory = 'skill_tree';
    gameState.currentView = 'skill_tree';

    // Sync body view class so CSS hides persistent buttons and locks mobile page scroll
    document.body.className = document.body.className.replace(/\s?view-\S+/g, '');
    document.body.classList.add('view-skill_tree');

    const pcScrollTop = document.getElementById('skill-tree-list-pc')?.scrollTop || 0;
    const mobileScrollTop = document.getElementById('skill-tree-list-mobile')?.scrollTop || 0;
    const isDrawerOpen = Boolean(
        document.getElementById('mobile-skill-drawer') &&
        !document.getElementById('mobile-skill-drawer').classList.contains('translate-y-full')
    );

    if (!gameState.skillTreeConfig) {
        gameState.skillTreeConfig = { zoom: null, x: null, y: null, layout: null };
    }
    if (!player.skillTreeSortPrimary) player.skillTreeSortPrimary = 'branch';
    if (!player.skillTreeSortSecondary) player.skillTreeSortSecondary = 'tier';

    if (!gameState.skillTreeConfig.layout) {
        gameState.skillTreeConfig.layout = _computeSkillTreeLayout();
    }

    const layout = gameState.skillTreeConfig.layout;
    let maxDist = 0;
    for (const id in layout) {
        const dist = Math.max(Math.abs(layout[id].x), Math.abs(layout[id].y));
        if (dist > maxDist) maxDist = dist;
    }

    const canvasSize = Math.max(2400, (maxDist * 2) + 2000);
    const centerX = canvasSize / 2;
    const centerY = canvasSize / 2;
    _skillTreeRuntime.canvasSize = canvasSize;
    _skillTreeRuntime.centerX = centerX;
    _skillTreeRuntime.centerY = centerY;

    let svgLines = '';
    let nodesHtml = '';

    for (const id in layout) {
        const nodeData = SKILL_TREE[id];
        if (!nodeData) continue;

        const isOwned = player.hasSkill(id);
        const isVisible = isOwned || id === 'the_root' || (nodeData.parents?.some(p => player.hasSkill(p)));
        if (!isVisible) continue;

        const nodeX = centerX + layout[id].x;
        const nodeY = centerY + layout[id].y;
        const canUnlock = player.canUnlockSkill(id);
        const isEquipped = player.isSkillEquipped(id);
        const isSelected = gameState.selectedSkillId === id;

        (nodeData.visualConnections || nodeData.parents || []).forEach(parentId => {
            if (!layout[parentId]) return;
            const px = centerX + layout[parentId].x;
            const py = centerY + layout[parentId].y;
            const parentOwned = player.hasSkill(parentId);
            const stroke = isOwned ? '#fbbf24' : (canUnlock ? '#94a3b8' : (parentOwned ? '#475569' : '#1e293b'));
            const lw = isOwned ? 22 : 14;
            const dash = (!isOwned && canUnlock) ? '22,18' : 'none';
            svgLines += `<line x1="${px}" y1="${py}" x2="${nodeX}" y2="${nodeY}" stroke="${stroke}" stroke-width="${lw}" stroke-dasharray="${dash}" stroke-linecap="round" opacity="${isOwned ? 1 : 0.75}" />`;
        });

        const pulse = (canUnlock && !isOwned) ? 'animate-pulse' : '';
        const lockedExclusive = nodeData.exclusiveWith && player.hasSkill(nodeData.exclusiveWith);
        let shapeStyles = 'width: 120px; height: 120px; transform: translate(-50%, -50%); border-radius: 50%;';
        let contentIcon = '';

        if (nodeData.costType === 'mastery' || nodeData.type === 'mastery') {
            shapeStyles = 'width: 240px; height: 240px; transform: translate(-50%, -50%);';
            contentIcon = `<div class="relative w-full h-full flex items-center justify-center drop-shadow-lg ${pulse}">
                <svg viewBox="0 0 100 100" class="absolute inset-0 w-full h-full overflow-visible"><polygon points="50,2 63,38 98,38 69,59 79,92 50,75 21,92 31,59 2,38 37,38" fill="${isOwned ? '#fbbf24' : (canUnlock ? '#b45309' : '#1e293b')}" stroke="${isOwned ? '#f59e0b' : '#fbbf24'}" stroke-width="8" stroke-linejoin="round" /></svg>
                <span class="relative z-10 text-6xl select-none">${nodeData.icon || '⭐'}</span>
            </div>`;
        } else if (nodeData.type === 'toggle') {
            shapeStyles = 'width: 190px; height: 190px; transform: translate(-50%, -50%);';
            contentIcon = `<svg width="100%" height="100%" viewBox="0 0 100 100" class="${pulse}"><polygon points="50,10 10,90 90,90" fill="${isOwned ? '#a855f7' : (canUnlock ? '#581c87' : '#0f172a')}" stroke="${isOwned ? '#e9d5ff' : (canUnlock ? '#a855f7' : '#334155')}" stroke-width="10" stroke-linejoin="round" /></svg>`;
        } else if (nodeData.type === 'active') {
            shapeStyles = 'width: 148px; height: 148px; transform: translate(-50%, -50%); border-radius: 22px;';
            contentIcon = `<div class="w-full h-full ${pulse} border-[12px] shadow-lg" style="background:${isOwned ? '#dc2626' : (canUnlock ? '#7f1d1d' : '#0f172a')}; border-color:${isOwned ? '#fecaca' : (canUnlock ? '#dc2626' : '#334155')}; border-radius:22px;"></div>`;
        } else if (nodeData.type === 'synergy') {
            shapeStyles = 'width: 170px; height: 170px; transform: translate(-50%, -50%);';
            contentIcon = `<svg width="100%" height="100%" viewBox="0 0 100 100" class="${pulse}"><polygon points="50,5 95,50 50,95 5,50" fill="${isOwned ? '#d97706' : (canUnlock ? '#92400e' : '#0f172a')}" stroke="${isOwned ? '#fcd34d' : (canUnlock ? '#d97706' : '#334155')}" stroke-width="10" stroke-linejoin="round" /></svg>`;
        } else {
            contentIcon = `<div class="w-full h-full ${pulse} border-[10px] shadow-lg" style="background:${isOwned ? '#06b6d4' : (canUnlock ? '#155e75' : '#0f172a')}; border-color:${isOwned ? '#cffafe' : (canUnlock ? '#06b6d4' : '#334155')}; border-radius:50%;"></div>`;
        }

        nodesHtml += `
            <div id="skill-node-${id}"
                 data-skill-node="${id}"
                 class="skill-tree-node absolute z-20 flex items-center justify-center transition-transform duration-150 hover:scale-110 cursor-pointer ${isSelected ? 'skill-node-selected' : ''} ${lockedExclusive ? 'opacity-40 grayscale cursor-not-allowed' : ''}"
                 style="left: ${nodeX}px; top: ${nodeY}px; ${shapeStyles} ${isEquipped ? 'filter: drop-shadow(0 0 24px #4ade80);' : ''}"
                 onclick="event.stopPropagation(); handleNodeClick('${id}', ${canUnlock})"
                 onmouseover="showSkillNodeTooltip('${id}', event)" onmouseout="hideSimpleTooltip()">
                ${contentIcon}
                ${isEquipped && nodeData.type !== 'toggle' ? '<div class="absolute -top-4 -right-4 text-3xl bg-black/80 rounded-full px-3 text-green-400 font-bold border-4 border-green-500">✓</div>' : ''}
                ${isEquipped && nodeData.type === 'toggle' ? '<div class="absolute -bottom-6 left-1/2 -translate-x-1/2 text-lg bg-black/85 px-4 py-1 rounded text-green-300 font-bold border-2 border-green-500">ON</div>' : ''}
            </div>
            <div class="absolute z-30 text-xl font-bold ${isOwned ? 'text-white' : (canUnlock ? 'text-yellow-100' : 'text-gray-500')} text-center max-w-[280px] whitespace-normal leading-tight cursor-pointer hover:text-yellow-200"
                 style="left: ${nodeX}px; top: ${nodeY + 115}px; transform: translateX(-50%); text-shadow: 0 3px 6px black; background-color: rgba(2,6,23,0.78); padding: 6px 14px; border-radius: 10px; border: 1px solid ${canUnlock ? 'rgba(251,191,36,0.45)' : 'rgba(255,255,255,0.08)'};"
                 onclick="event.stopPropagation(); handleNodeClick('${id}', ${canUnlock})"
                 onmouseover="showSkillNodeTooltip('${id}', event)" onmouseout="hideSimpleTooltip()">
                ${nodeData.name}
            </div>`;
    }

    const listItemsHtml = generateSkillListHtml(getDualSortedSkills(player.unlockedSkills));
    const loadoutHtml = renderLoadoutUI();
    const toggleBtnText = (player.skillDescriptionMode || 'detailed') === 'simple' ? 'Flavor' : 'Stats';
    const sortOptions = { branch: 'Branch', tier: 'Tier', type: 'Type', alpha: 'Name' };
    const savedSearch = escapeHtmlText(gameState.skillTreeSearchTerm || '');

    const makeSelect = (fn, prefix, current) =>
        `<select onchange="${fn}(this.value)" class="bg-slate-800 text-[11px] border border-slate-600 rounded px-1.5 py-1 text-gray-200 w-1/2">` +
        Object.entries(sortOptions).map(([k, l]) => `<option value="${k}" ${current === k ? 'selected' : ''}>${prefix}: ${l}</option>`).join('') +
        `</select>`;

    const primarySelect = makeSelect('setSkillTreeSortPrimary', 'Group', player.skillTreeSortPrimary);
    const secondarySelect = makeSelect('setSkillTreeSortSecondary', 'Sort', player.skillTreeSortSecondary);
    const searchInput = (id) => `<input type="text" id="${id}" placeholder="Search learned skills..." value="${savedSearch}" oninput="filterSkillTreeList(this.value)" class="w-full bg-slate-800 text-xs border border-slate-600 rounded px-2 py-1.5 text-gray-200 focus:border-yellow-500 mt-1 outline-none">`;

    const sidebarCollapsed = Boolean(gameState.skillTreeSidebarCollapsed);

    mainView.className = "w-full h-full flex-grow flex flex-col relative overflow-hidden bg-slate-950 p-0";
    mainView.style = "";
    mainView.innerHTML = `
        <div id="skill-tree-container" class="w-full h-full fixed inset-0 z-50 md:relative md:inset-auto md:z-auto bg-slate-950 flex flex-col overflow-hidden select-none">

            <!-- Top Left & Mobile Top Right HUD -->
            <div class="absolute top-0 left-0 w-full z-20 p-2.5 pointer-events-none flex justify-between items-start">
                <div class="bg-slate-900/90 backdrop-blur border border-slate-700 rounded-lg px-3 py-2 pointer-events-auto shadow-lg flex flex-col gap-1">
                    <div class="flex justify-between items-center gap-3">
                        <h2 class="font-medieval text-lg text-white leading-none title-glow">Constellation</h2>
                        <div class="hidden md:flex items-center gap-2">
                            <button type="button" onclick="toggleSkillTreeSidebar()" class="text-gray-400 hover:text-white text-xs px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700" title="Toggle Sidebar">${sidebarCollapsed ? '◀ Panel' : 'Panel ▶'}</button>
                            <button type="button" onclick="toggleSkillTreeFullScreen()" class="text-gray-400 hover:text-white text-sm" title="Toggle Full Screen">⛶</button>
                        </div>
                    </div>
                    <p class="text-[11px] text-gray-300 mt-0.5">
                        SP: <span class="text-yellow-300 font-bold text-sm">${player.skillPoints}</span>
                        ${player.masteryPoints > 0 ? `<span class="ml-2">MP: <span class="text-fuchsia-400 font-bold text-sm">${player.masteryPoints}</span></span>` : ''}
                    </p>
                </div>

                <!-- Mobile Quick Header Controls -->
                <div class="flex items-center gap-2 pointer-events-auto md:hidden">
                    <div class="bg-slate-900/90 border border-slate-700 rounded-lg px-2.5 py-1 text-center">
                        <p class="text-[9px] text-gray-400 uppercase leading-none">Equipped</p>
                        <p class="text-xs text-green-300 font-bold">${player.equippedSkills?.length || 0}/${player.maxSkillCapacity}</p>
                    </div>
                    <button type="button" onclick="exitSkillTree()" class="btn btn-action text-xs py-2 px-3">Back</button>
                </div>
            </div>

            <!-- Interactive Pan & Pinch Canvas -->
            <div id="skill-tree-viewport" class="absolute inset-0 w-full h-full bg-slate-950 cursor-grab active:cursor-grabbing" style="touch-action: none; z-index: 1;">
                <div id="skill-tree-content" style="width: ${canvasSize}px; height: ${canvasSize}px; position: absolute; left: 0; top: 0; transform-origin: 0 0; will-change: transform;">
                    <svg width="${canvasSize}" height="${canvasSize}" class="absolute top-0 left-0 pointer-events-none z-0">${svgLines}</svg>
                    ${nodesHtml}
                </div>
            </div>

            <!-- Floating Zoom & Re-Center Controls (PC & Mobile) -->
            <div class="absolute bottom-4 left-3 z-20 flex items-center gap-1.5 bg-slate-900/90 backdrop-blur border border-slate-700 rounded-full px-2 py-1.5 shadow-xl pointer-events-auto">
                <button type="button" onclick="zoomSkillTree(0.8)" class="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-white font-bold text-base flex items-center justify-center border border-slate-600" title="Zoom Out" aria-label="Zoom Out">−</button>
                <span id="skill-tree-zoom-readout" class="text-[11px] font-mono text-gray-300 w-10 text-center">45%</span>
                <button type="button" onclick="zoomSkillTree(1.25)" class="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-white font-bold text-base flex items-center justify-center border border-slate-600" title="Zoom In" aria-label="Zoom In">+</button>
                <div class="w-px h-5 bg-slate-700 mx-0.5"></div>
                <button type="button" onclick="centerSkillTreeView(false)" class="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-yellow-300 text-sm flex items-center justify-center border border-slate-600" title="Center on Root" aria-label="Center on Root">⌖</button>
                <button type="button" onclick="centerSkillTreeView(true)" class="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-cyan-300 text-sm flex items-center justify-center border border-slate-600" title="Fit Discovered Tree" aria-label="Fit Discovered Tree">⊡</button>
            </div>

            <!-- Selected Skill Inspector Card (Responsive bottom-center on Mobile, bottom-left above controls on PC) -->
            <div id="skill-inspector-host" class="hidden absolute z-30 bottom-16 left-3 right-3 md:right-auto md:w-80 flex justify-center md:justify-start pointer-events-none"></div>

            <!-- PC Sidebar -->
            <div class="${sidebarCollapsed ? 'hidden' : 'hidden md:flex'} absolute top-0 right-0 bottom-0 w-72 bg-slate-900/95 backdrop-blur border-l border-slate-700 z-30 shadow-2xl flex-col pointer-events-auto">
                <div class="p-3 border-b border-slate-700 bg-slate-900 flex-none flex flex-col gap-2">
                    <div class="flex justify-between items-center">
                        <h3 class="text-yellow-300 font-bold text-sm uppercase tracking-wide">Mastered Arts</h3>
                        <button type="button" onclick="exitSkillTree()" class="btn btn-action text-[11px] py-1 px-2.5">Back</button>
                    </div>
                    <div class="flex gap-1 w-full">${primarySelect}${secondarySelect}</div>
                    ${searchInput('skill-search-pc')}
                    ${loadoutHtml}
                    <div class="flex justify-between items-center mt-1">
                        <span class="text-[11px] text-gray-300">Slots: <strong class="text-green-300">${player.equippedSkills?.length || 0}/${player.maxSkillCapacity}</strong></span>
                        <div class="flex gap-1">
                            <button type="button" onclick="handleUnequipAll()" class="btn btn-action text-[10px] py-0.5 px-2">Clear</button>
                            <button type="button" onclick="toggleSkillDescMode()" class="btn btn-secondary text-[10px] py-0.5 px-2">${toggleBtnText}</button>
                        </div>
                    </div>
                </div>
                <div id="skill-tree-list-pc" class="flex-1 overflow-y-auto inventory-scrollbar space-y-3 p-2 pb-16 min-h-0">${listItemsHtml}</div>
            </div>

            <!-- Mobile Drawer Backdrop -->
            <div id="mobile-drawer-backdrop" onclick="toggleSkillDrawer(true)" class="md:hidden ${isDrawerOpen ? '' : 'hidden'} fixed inset-0 bg-black/60 z-30"></div>

            <!-- Mobile Bottom Drawer -->
            <div id="mobile-skill-drawer" class="absolute bottom-0 left-0 w-full h-[76%] bg-slate-900 border-t-2 border-yellow-600 z-40 transform transition-transform duration-300 ${isDrawerOpen ? '' : 'translate-y-full'} md:hidden flex flex-col rounded-t-2xl shadow-2xl">
                <div class="w-full py-2.5 bg-slate-800 flex-none flex flex-col items-center cursor-pointer border-b border-slate-700 rounded-t-2xl" onclick="toggleSkillDrawer(true)">
                    <div class="w-12 h-1.5 bg-slate-500 rounded-full mb-1"></div>
                    <span class="text-[10px] text-gray-400 uppercase tracking-wider">Mastered Arts & Loadouts (Tap to Close)</span>
                </div>
                <div class="p-3 border-b border-slate-700 bg-slate-900 flex-none flex flex-col gap-2">
                    <div class="flex gap-1.5 w-full">${primarySelect}${secondarySelect}</div>
                    ${searchInput('skill-search-mobile')}
                    ${loadoutHtml}
                    <div class="flex justify-between items-center">
                        <span class="text-xs text-gray-300">Slots: <strong class="text-green-300">${player.equippedSkills?.length || 0}/${player.maxSkillCapacity}</strong></span>
                        <div class="flex gap-1.5">
                            <button type="button" onclick="handleUnequipAll()" class="btn btn-action text-[11px] py-1 px-2.5">Clear</button>
                            <button type="button" onclick="toggleSkillDescMode()" class="btn btn-secondary text-[11px] py-1 px-2.5">${toggleBtnText}</button>
                            <button type="button" onclick="toggleSkillDrawer(true)" class="btn btn-primary text-[11px] py-1 px-2.5">Done</button>
                        </div>
                    </div>
                </div>
                <div id="skill-tree-list-mobile" class="flex-1 overflow-y-auto inventory-scrollbar space-y-3 p-2 pb-16 min-h-0">${listItemsHtml}</div>
            </div>

            <!-- Mobile Drawer Toggle FAB -->
            <button type="button" onclick="toggleSkillDrawer()" class="md:hidden absolute bottom-4 right-3 h-11 px-4 bg-yellow-600 hover:bg-yellow-500 rounded-full shadow-xl flex items-center justify-center gap-1.5 border-2 border-yellow-300 z-20 text-white font-bold text-xs">
                <span>⚔️</span><span>Arts</span>
            </button>
        </div>`;

    const newPc = document.getElementById('skill-tree-list-pc');
    const newMob = document.getElementById('skill-tree-list-mobile');
    if (newPc) newPc.scrollTop = pcScrollTop;
    if (newMob) newMob.scrollTop = mobileScrollTop;

    initSkillTreeInteractions(centerX, centerY);

    if (gameState.selectedSkillId && SKILL_TREE[gameState.selectedSkillId]) {
        updateSkillInspectorCard(gameState.selectedSkillId);
    }
}

// =============================================================================
// SECTION 6: UNIFIED PC MOUSE + MOBILE TOUCH PAN & PINCH-TO-ZOOM ENGINE
// =============================================================================

function initSkillTreeInteractions(centerX, centerY) {
    _cleanupSkillTreeListeners();

    const viewport = document.getElementById('skill-tree-viewport');
    const content = document.getElementById('skill-tree-content');
    if (!viewport || !content) return;

    const vis = _getVisibleCanvasRect(viewport);
    const saved = gameState.skillTreeConfig || {};

    if (typeof saved.x === 'number' && typeof saved.y === 'number' && typeof saved.zoom === 'number') {
        _skillTreeRuntime.scale = saved.zoom;
        _skillTreeRuntime.x = saved.x;
        _skillTreeRuntime.y = saved.y;
    } else {
        const initialZoom = _isMobileViewport() ? 0.28 : 0.42;
        _skillTreeRuntime.scale = initialZoom;
        _skillTreeRuntime.x = vis.centerX - (centerX * initialZoom);
        _skillTreeRuntime.y = vis.centerY - (centerY * initialZoom);
    }
    _applySkillTreeTransform(false);

    // Unified active pointer tracker (handles 1-finger/mouse pan AND 2-finger pinch smoothly)
    const activePointers = new Map();
    let dragStartX = 0;
    let dragStartY = 0;
    let lastPanX = 0;
    let lastPanY = 0;
    let hasDragged = false;
    let prevPinchDist = 0;
    let prevMidX = 0;
    let prevMidY = 0;

    const getPinchMetrics = () => {
        const pts = Array.from(activePointers.values());
        const rect = viewport.getBoundingClientRect();
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = ((pts[0].x + pts[1].x) / 2) - rect.left;
        const midY = ((pts[0].y + pts[1].y) / 2) - rect.top;
        return { dist, midX, midY };
    };

    const onPointerDown = (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (activePointers.size === 1) {
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            lastPanX = e.clientX;
            lastPanY = e.clientY;
            hasDragged = false;
            prevPinchDist = 0;
        } else if (activePointers.size === 2) {
            hasDragged = true;
            const m = getPinchMetrics();
            prevPinchDist = m.dist;
            prevMidX = m.midX;
            prevMidY = m.midY;
        }
    };

    const onPointerMove = (e) => {
        if (!activePointers.has(e.pointerId)) return;
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (activePointers.size === 1) {
            const dx = e.clientX - lastPanX;
            const dy = e.clientY - lastPanY;

            if (!hasDragged && Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) > 6) {
                hasDragged = true;
            }
            if (hasDragged) {
                _skillTreeRuntime.x += dx;
                _skillTreeRuntime.y += dy;
                _applySkillTreeTransform(false);
            }
            lastPanX = e.clientX;
            lastPanY = e.clientY;
        } else if (activePointers.size === 2) {
            const m = getPinchMetrics();
            if (prevPinchDist > 0 && m.dist > 0) {
                const factor = m.dist / prevPinchDist;
                const wx = (prevMidX - _skillTreeRuntime.x) / _skillTreeRuntime.scale;
                const wy = (prevMidY - _skillTreeRuntime.y) / _skillTreeRuntime.scale;

                _skillTreeRuntime.scale = Math.min(Math.max(SKILL_TREE_MIN_ZOOM, _skillTreeRuntime.scale * factor), SKILL_TREE_MAX_ZOOM);
                _skillTreeRuntime.x = m.midX - (wx * _skillTreeRuntime.scale);
                _skillTreeRuntime.y = m.midY - (wy * _skillTreeRuntime.scale);
                _applySkillTreeTransform(false);
            }
            prevPinchDist = m.dist;
            prevMidX = m.midX;
            prevMidY = m.midY;
        }
    };

    const onPointerUp = (e) => {
        if (!activePointers.has(e.pointerId)) return;
        activePointers.delete(e.pointerId);

        if (hasDragged) {
            _skillTreeRuntime.lastDragEndTime = Date.now();
        }

        if (activePointers.size === 1) {
            // Smooth handoff from 2-finger pinch back to 1-finger pan without jumping
            const remaining = Array.from(activePointers.values())[0];
            lastPanX = remaining.x;
            lastPanY = remaining.y;
            prevPinchDist = 0;
        } else if (activePointers.size === 0) {
            prevPinchDist = 0;
            hasDragged = false;
        }
    };

    const onWheel = (e) => {
        e.preventDefault();
        const rect = viewport.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const wx = (mx - _skillTreeRuntime.x) / _skillTreeRuntime.scale;
        const wy = (my - _skillTreeRuntime.y) / _skillTreeRuntime.scale;

        const zoomDelta = Math.exp(-e.deltaY * 0.0015);
        _skillTreeRuntime.scale = Math.min(Math.max(SKILL_TREE_MIN_ZOOM, _skillTreeRuntime.scale * zoomDelta), SKILL_TREE_MAX_ZOOM);
        _skillTreeRuntime.x = mx - (wx * _skillTreeRuntime.scale);
        _skillTreeRuntime.y = my - (wy * _skillTreeRuntime.scale);
        _applySkillTreeTransform(false);
    };

    const onBackgroundClick = (e) => {
        if (Date.now() - _skillTreeRuntime.lastDragEndTime < 150) return;
        if (e.target === viewport || e.target === content) {
            hideSimpleTooltip();
            updateSkillInspectorCard(null);
        }
    };

    const onKeyDown = (e) => {
        if (gameState.currentView !== 'skill_tree') return;
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
        if (e.key === 'Escape') {
            if (gameState.selectedSkillId) updateSkillInspectorCard(null);
            else exitSkillTree();
        } else if (e.key === '+' || e.key === '=') {
            zoomSkillTree(1.2);
        } else if (e.key === '-') {
            zoomSkillTree(0.8);
        } else if (e.key === '0') {
            centerSkillTreeView(false);
        }
    };

    viewport.addEventListener('pointerdown', onPointerDown);
    viewport.addEventListener('wheel', onWheel, { passive: false });
    viewport.addEventListener('click', onBackgroundClick);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);

    _skillTreeRuntime.cleanupFn = () => {
        viewport.removeEventListener('pointerdown', onPointerDown);
        viewport.removeEventListener('wheel', onWheel);
        viewport.removeEventListener('click', onBackgroundClick);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        window.removeEventListener('keydown', onKeyDown);
    };
}