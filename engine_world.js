// engine_world.js
// Part 1 of 4 of the split Engine:
// Shared constants, RNG/lookup utilities, A* pathfinding, expedition map
// generation, dungeon floor orchestration, and world/enemy/roster spawners.

// =============================================================================
// SECTION 1: SHARED CONSTANTS & LOOKUP HELPERS
// =============================================================================

const STR_WEAPONS_CHECK = ['Hand-to-Hand', 'Longsword', 'Axe', 'Hammer', 'Lance'];
const DEX_WEAPONS_CHECK = ['Dagger', 'Thrusting Sword', 'Curved Sword', 'Reaper', 'Bow'];

// Canonical armor class lookup (used by skill checks & discounts)
const ARMOR_TYPES = {
    'travelers_garb': 'Light',
    'leather_armor': 'Light',
    'padded_leather': 'Light',
    'silenced_leather_armor': 'Light',
    'lightning_gambeson': 'Light',
    'assassin_cloak_armor': 'Light',
    'vacuum_encaser': 'Light',
    'pelt_of_hercelaus': 'Light',
    'chainmail_armor': 'Heavy',
    'half_plate_armor': 'Heavy',
    'steel_plate_armor': 'Heavy',
    'adamantine_armor': 'Heavy',
    'mirror_mail': 'Heavy',
    'soul_steel_armor': 'Heavy',
    'obsidian_golem_armor': 'Heavy',
    'apprentices_robe': 'Magic',
    'scholars_hood': 'Magic',
    'warmages_armor': 'Magic',
    'archmages_robes': 'Magic',
    'thunderous_cloak': 'Magic'
};

const ELEMENTAL_AFFINITY_EMOJIS = {
    'fire': '🔥',
    'water': '💧',
    'earth': '🏔️',
    'wind': '💨',
    'lightning': '⚡',
    'nature': '🌿',
    'light': '✨',
    'void': '⚫',
    'default': '🔥'
};

/**
 * Creates a deterministic Mulberry32 PRNG from a numeric seed.
 */
function seededRandom(seed) {
    let currentSeed = Number(seed);
    if (isNaN(currentSeed)) {
        console.warn("Invalid seed provided to seededRandom, falling back to Math.random(). Seed:", seed);
        return Math.random;
    }

    return function() {
        let t = currentSeed += 0x6D2B79F5;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        currentSeed = t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Shuffles an array in place using Fisher-Yates.
 */
function shuffleArray(array, rng) {
    const randomFunc = rng || Math.random;
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(randomFunc() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

/**
 * Selects a random element from `population` using corresponding `weights`.
 */
function choices(population, weights, rng) {
    const randomFunc = rng || Math.random;
    const totalWeight = weights.reduce((acc, w) => acc + w, 0);
    if (totalWeight <= 0) {
        console.warn("Total weight in choices() is <= 0. Returning uniform random element.");
        return population[Math.floor(randomFunc() * population.length)];
    }

    let roll = randomFunc() * totalWeight;
    for (let i = 0; i < population.length; i++) {
        if (roll < weights[i]) return population[i];
        roll -= weights[i];
    }
    return population[population.length - 1];
}

/**
 * Finds the registry key matching an item's display name.
 */
function findKeyByName(name, object) {
    if (!name || !object) return null;
    return Object.keys(object).find(key => object[key].name === name) || null;
}

/**
 * Finds the registry key of an equipped gear object (checks `.key` fast-path first).
 */
function findKeyByInstance(dataObject, instance) {
    if (!instance || !dataObject) return null;
    if (instance.key && dataObject[instance.key]) return instance.key;
    if (!instance.name) return null;
    return Object.keys(dataObject).find(key => dataObject[key].name === instance.name) || null;
}

/**
 * Upgrades a weapon/spell dice tuple `[numDice, sides]` by one step on DICE_PROGRESSION.
 */
function getUpgradedDice(currentDice) {
    const sides = currentDice[1];
    const index = DICE_PROGRESSION.indexOf(sides);
    if (index === -1 || index >= DICE_PROGRESSION.length - 1) return currentDice;
    return [currentDice[0], DICE_PROGRESSION[index + 1]];
}

/**
 * Returns the avatar emoji for the player based on race, gender, and affinity.
 */
function getPlayerEmoji() {
    if (!player || !player.race) return '🧑';
    if (player.race === 'Elementals') {
        return ELEMENTAL_AFFINITY_EMOJIS[player.elementalAffinity] || ELEMENTAL_AFFINITY_EMOJIS.default;
    }
    const raceEmojis = PLAYER_EMOJIS[player.race];
    if (!raceEmojis) return '🧑';
    return raceEmojis[player.gender] || raceEmojis['Neutral'] || '🧑';
}

/**
 * Returns the avatar emoji for an NPC ally.
 */
function getNpcAllyEmoji(ally) {
    if (!ally || !ally.raceKey) return '🛡️';
    if (ally.raceKey === 'Elementals') return ELEMENTAL_AFFINITY_EMOJIS.fire;
    const raceEmojis = PLAYER_EMOJIS[ally.raceKey];
    if (!raceEmojis) return '🛡️';
    return raceEmojis['Neutral'] || raceEmojis['Male'] || raceEmojis['Female'] || '🛡️';
}

/**
 * Checks whether the player currently has any equipped gear/enchantment attuned to `element`.
 */
function isElementalStateActive(element) {
    if (!element) return true;
    if (!player) return false;
    const req = element.toLowerCase();

    if (player.weaponElement === req || player.weaponElement === 'all') return true;
    if (player.equippedWeapon?.damageType === 'elemental' &&
        (player.equippedWeapon.element === req || player.equippedWeapon.element === 'all')) return true;
    if (player.armorElement === req || player.equippedArmor?.element === req) return true;
    if (player.shieldElement === req || player.equippedShield?.element === req) return true;
    if (player.equippedCatalyst?.element === req) return true;

    return false;
}

/**
 * Calculates dynamic enemy rarity weights [common, uncommon, rare, epic, legendary]
 * scaling with player level and monster class.
 */
function getDynamicRarityWeights(playerLevel, monsterClass) {
    const weights = monsterClass === 'Monstrosity'
        ? { common: 35, uncommon: 30, rare: 18, epic: 12, legendary: 5 }
        : { common: 50, uncommon: 25, rare: 15, epic: 9, legendary: 1 };

    if (playerLevel > 5) {
        const transferPoints = Math.min(35, Math.floor((playerLevel - 5) / 1.5));
        weights.common -= transferPoints;
        weights.uncommon += Math.ceil(transferPoints * 0.5);
        weights.rare += Math.ceil(transferPoints * 0.3);
        weights.epic += Math.floor(transferPoints * 0.2);
    }

    const finalWeights = Object.values(weights);
    const total = finalWeights.reduce((a, b) => a + b, 0);
    finalWeights[0] += (100 - total);

    // Ensure common weight never drops below 5
    if (finalWeights[0] < 5) {
        let excess = 5 - finalWeights[0];
        finalWeights[0] = 5;
        for (let i = 1; i <= 2 && excess > 0; i++) {
            const deduction = Math.min(finalWeights[i], excess);
            finalWeights[i] -= deduction;
            excess -= deduction;
        }
    }

    return finalWeights;
}

// =============================================================================
// SECTION 2: GRID PATHFINDING & MOVEMENT REACHABILITY
// =============================================================================

/**
 * Helper to determine if the player currently has phase/incorporeal movement
 * (Phantom Step + Ethereal Permeability OR Void Nihility Form).
 */
function _isPlayerPhasing() {
    if (!player || !player.skillToggles) return false;
    const ghostWalk = player.skillToggles['assassins_gambit'] && player.isSkillActive('ethereal_permeability');
    const nihility = Boolean(player.skillToggles['nihility_form']);
    return ghostWalk || nihility;
}

/**
 * Helper to determine if the player is currently flying.
 */
function _isPlayerFlying() {
    if (!player) return false;
    const toggles = player.skillToggles || {};
    const ascension = toggles['gravimetric_ascension'] && !toggles['geomantic_polarity'];
    const zephyr = Boolean(toggles['take_flight']);
    const itemFlight = Boolean(player.statusEffects?.['buff_flight']);
    return player.race === 'Pinionfolk' || ascension || zephyr || itemFlight;
}

/**
 * A* pathfinding across the active battle grid.
 * Accounts for flying, phasing (Ethereal Permeability / Nihility Form), and difficult terrain.
 */
function findPath(start, end, isFlying = false) {
    const openSet = [start];
    const cameFrom = {};
    const gScore = {};
    const fScore = {};

    for (let y = 0; y < gameState.gridHeight; y++) {
        for (let x = 0; x < gameState.gridWidth; x++) {
            gScore[`${x},${y}`] = Infinity;
            fScore[`${x},${y}`] = Infinity;
        }
    }

    gScore[`${start.x},${start.y}`] = 0;
    fScore[`${start.x},${start.y}`] = Math.abs(start.x - end.x) + Math.abs(start.y - end.y);

    const isPlayerStart = player && start.x === player.x && start.y === player.y;
    const isGhost = isPlayerStart && _isPlayerPhasing();

    while (openSet.length > 0) {
        let current = openSet.reduce((a, b) =>
            fScore[`${a.x},${a.y}`] < fScore[`${b.x},${b.y}`] ? a : b
        );

        if (current.x === end.x && current.y === end.y) {
            const path = [];
            while (current) {
                path.unshift(current);
                current = cameFrom[`${current.x},${current.y}`];
            }
            return path;
        }

        openSet.splice(openSet.indexOf(current), 1);

        const neighbors = [
            { x: current.x, y: current.y - 1 },
            { x: current.x, y: current.y + 1 },
            { x: current.x - 1, y: current.y },
            { x: current.x + 1, y: current.y }
        ];

        for (const neighbor of neighbors) {
            if (
                neighbor.x < 0 || neighbor.x >= gameState.gridWidth ||
                neighbor.y < 0 || neighbor.y >= gameState.gridHeight ||
                !gameState.gridLayout ||
                gameState.gridLayout[neighbor.y * gameState.gridWidth + neighbor.x] !== 1
            ) {
                continue;
            }

            const isDestination = neighbor.x === end.x && neighbor.y === end.y;

            // 1. Entity blocking check
            const ally = player?.npcAlly;
            const allyAtTile = ally && ally.hp > 0 && !ally.isFled && ally.x === neighbor.x && ally.y === neighbor.y;
            const occupied =
                currentEnemies.some(e => e.isAlive() && e.x === neighbor.x && e.y === neighbor.y) ||
                (player && player.x === neighbor.x && player.y === neighbor.y) ||
                allyAtTile;

            if (occupied) {
                if (!isGhost && !isFlying) {
                    if (!isDestination) continue;
                } else if (isDestination) {
                    continue; // Cannot stop on another entity
                }
            }

            // 2. Obstacle / Terrain check
            const gridObject = gameState.gridObjects.find(o => o.x === neighbor.x && o.y === neighbor.y);
            const isBlockingObj = gridObject && (gridObject.type === 'obstacle' || gridObject.type === 'terrain');
            const isTempObstacle = Boolean(gameState.tempObstacles?.some(obs => obs.x === neighbor.x && obs.y === neighbor.y));

            if (isBlockingObj || isTempObstacle) {
                if (!isFlying && !isGhost) {
                    if (!isDestination) continue;
                } else if (isDestination) {
                    continue; // Flying/phasing units can pass over obstacles but cannot stop inside them
                }
            }

            // 3. Movement cost (difficult terrain / vines)
            let moveCost = 1;
            if (!isFlying && gridObject) {
                if (gridObject.subtype === 'jagged_earth') moveCost = 3;
                else if (gridObject.subtype === 'thorny_vine') moveCost = 2;
                else if (gridObject.type === 'trap') moveCost = 3;
            }

            const tentativeG = gScore[`${current.x},${current.y}`] + moveCost;
            const nKey = `${neighbor.x},${neighbor.y}`;

            if (tentativeG < gScore[nKey]) {
                cameFrom[nKey] = current;
                gScore[nKey] = tentativeG;
                fScore[nKey] = tentativeG + Math.abs(neighbor.x - end.x) + Math.abs(neighbor.y - end.y);
                if (!openSet.some(node => node.x === neighbor.x && node.y === neighbor.y)) {
                    openSet.push(neighbor);
                }
            }
        }
    }

    return null;
}

/**
 * Dijkstra flood-fill returning all valid landing cells within `maxMovement` cost.
 */
function findReachableCells(start, maxMovement) {
    const reachable = [];
    const costMap = new Map();
    costMap.set(`${start.x},${start.y}`, 0);

    const queue = [{ x: start.x, y: start.y, cost: 0 }];
    const isFlying = _isPlayerFlying();
    const isGhost = _isPlayerPhasing();

    while (queue.length > 0) {
        queue.sort((a, b) => a.cost - b.cost);
        const current = queue.shift();

        if (current.cost > costMap.get(`${current.x},${current.y}`)) continue;

        if (current.cost > 0) {
            const occupied =
                currentEnemies.some(e => e.isAlive() && e.x === current.x && e.y === current.y) ||
                (player.npcAlly && player.npcAlly.hp > 0 && !player.npcAlly.isFled &&
                    player.npcAlly.x === current.x && player.npcAlly.y === current.y);
            const gridObject = gameState.gridObjects.find(o => o.x === current.x && o.y === current.y);
            const isBlocking = gridObject && (gridObject.type === 'obstacle' || gridObject.type === 'terrain');
            const isTempObstacle = Boolean(gameState.tempObstacles?.some(obs => obs.x === current.x && obs.y === current.y));

            if (!occupied && !isBlocking && !isTempObstacle) {
                reachable.push(current);
            }
        }

        const neighbors = [
            { x: current.x, y: current.y - 1 },
            { x: current.x, y: current.y + 1 },
            { x: current.x - 1, y: current.y },
            { x: current.x + 1, y: current.y }
        ];

        for (const neighbor of neighbors) {
            if (
                neighbor.x < 0 || neighbor.x >= gameState.gridWidth ||
                neighbor.y < 0 || neighbor.y >= gameState.gridHeight ||
                !gameState.gridLayout ||
                gameState.gridLayout[neighbor.y * gameState.gridWidth + neighbor.x] !== 1
            ) {
                continue;
            }

            const occupied =
                currentEnemies.some(e => e.isAlive() && e.x === neighbor.x && e.y === neighbor.y) ||
                (player.x === neighbor.x && player.y === neighbor.y) ||
                (player.npcAlly && player.npcAlly.hp > 0 && !player.npcAlly.isFled &&
                    player.npcAlly.x === neighbor.x && player.npcAlly.y === neighbor.y);
            const gridObject = gameState.gridObjects.find(o => o.x === neighbor.x && o.y === neighbor.y);
            const isBlocking = gridObject && (gridObject.type === 'obstacle' || gridObject.type === 'terrain');
            const isTempObstacle = Boolean(gameState.tempObstacles?.some(obs => obs.x === neighbor.x && obs.y === neighbor.y));

            if ((occupied || isBlocking || isTempObstacle) && !isFlying && !isGhost) continue;

            let stepCost = 1;
            if (!isFlying && gridObject) {
                if (gridObject.subtype === 'jagged_earth') stepCost = 3;
                else if (gridObject.subtype === 'thorny_vine') stepCost = 2;
                else if (gridObject.type === 'trap') stepCost = 3;
            }

            const newCost = current.cost + stepCost;
            const key = `${neighbor.x},${neighbor.y}`;

            if (newCost <= maxMovement && (!costMap.has(key) || newCost < costMap.get(key))) {
                costMap.set(key, newCost);
                queue.push({ x: neighbor.x, y: neighbor.y, cost: newCost });
            }
        }
    }

    return reachable;
}

// =============================================================================
// SECTION 3: EXPEDITION MAP GENERATION & NODE EVENTS
// =============================================================================

/**
 * Generates a fresh Slay-the-Spire-style node graph for a biome expedition,
 * guaranteeing a halfway Rest site, a pre-boss Rest site, and pruning dead ends.
 */
function generateNewBiomeMap(biomeKey) {
    const biome = BIOMES[biomeKey];
    if (!biome) return null;

    const rules = biome.map_generation;
    const rng = Math.random;
    const nodes = [];
    const nodesByFloor = [];

    const bossNodeId = 'node-boss';
    const preBossRestId = 'node-pre-boss-rest';
    const halfwayRestId = 'node-halfway-rest';

    gameState.initialRunGold = player.gold;

    const bossKey = rules.bosses[Math.floor(rng() * rules.bosses.length)];
    const halfwayFloor = Math.floor(rules.depth / 2);

    const getOffset = () => ({ x: (rng() * 12) - 6, y: (rng() * 50) - 25 });
    const getStableOffset = () => ({ x: 0, y: 0 });

    for (let f = 0; f < rules.depth; f++) {
        nodesByFloor[f] = [];

        if (f === 0) {
            const count = Math.floor(rng() * 2) + 2;
            const seg = rules.width / count;
            for (let i = 0; i < count; i++) {
                const col = Math.floor((i * seg) + (seg / 2));
                const node = {
                    id: `node-${f}-${col}`,
                    floor: f, col, type: 'monster',
                    state: 'next_available', connections: [],
                    offset: getOffset()
                };
                nodesByFloor[f].push(node);
                nodes.push(node);
            }
        } else if (f === halfwayFloor) {
            const node = {
                id: halfwayRestId,
                floor: f, col: Math.floor(rules.width / 2), type: 'rest',
                state: 'hidden', connections: [],
                offset: getStableOffset()
            };
            nodesByFloor[f].push(node);
            nodes.push(node);
            nodesByFloor[f - 1]?.forEach(prev => prev.connections.push(node.id));
        } else if (f === rules.depth - 2) {
            const node = {
                id: preBossRestId,
                floor: f, col: Math.floor(rules.width / 2), type: 'rest',
                state: 'hidden', connections: [bossNodeId],
                offset: getStableOffset()
            };
            nodesByFloor[f].push(node);
            nodes.push(node);
            nodesByFloor[f - 1]?.forEach(prev => prev.connections.push(node.id));
        } else if (f === rules.depth - 1) {
            const node = {
                id: bossNodeId,
                floor: f, col: Math.floor(rules.width / 2), type: 'boss',
                bossId: bossKey, state: 'hidden', connections: [],
                offset: getStableOffset()
            };
            nodesByFloor[f].push(node);
            nodes.push(node);
        } else {
            const prevFloorNodes = nodesByFloor[f - 1];
            if (!prevFloorNodes || prevFloorNodes.length === 0) continue;

            const count = Math.floor(rng() * 4) + 2;
            const seg = rules.width / count;

            for (let i = 0; i < count; i++) {
                let col = Math.floor((i * seg) + (seg / 2));
                if (rng() > 0.5) col += Math.floor(rng() * 2) - 1;
                col = Math.max(0, Math.min(rules.width - 1, col));

                let nodeType = 'monster';
                const typeRoll = rng();
                let cumulative = 0;
                for (const type in rules.node_pool) {
                    cumulative += rules.node_pool[type];
                    if (typeRoll < cumulative) {
                        nodeType = type;
                        break;
                    }
                }
                if (f < 4 && (nodeType === 'elite' || nodeType === 'rest')) nodeType = 'monster';

                const node = {
                    id: `node-${f}-${col}-${i}`,
                    floor: f, col, type: nodeType,
                    state: 'hidden', connections: [],
                    offset: getOffset()
                };
                nodesByFloor[f].push(node);
                nodes.push(node);
            }

            // Connect previous floor nodes to this floor
            prevFloorNodes.forEach(prevNode => {
                const created = nodesByFloor[f];
                let validTargets = created.filter(
                    n => !(['elite', 'rest', 'shop'].includes(n.type) && n.type === prevNode.type)
                );
                if (validTargets.length === 0) validTargets = [...created];

                shuffleArray(validTargets);
                prevNode.connections.push(validTargets[0].id);

                if (rng() < 0.4 && validTargets.length > 1) {
                    prevNode.connections.push(validTargets[1].id);
                }
            });
        }
    }

    // Prune unreachable nodes and dead-end branches that cannot reach the boss
    const accessibleIds = new Set(nodesByFloor[0].map(n => n.id));
    const queue = [...nodesByFloor[0]];
    while (queue.length > 0) {
        const curr = queue.shift();
        curr.connections.forEach(childId => {
            if (!accessibleIds.has(childId)) {
                accessibleIds.add(childId);
                const childNode = nodes.find(n => n.id === childId);
                if (childNode) queue.push(childNode);
            }
        });
    }

    const reachesBossIds = new Set([bossNodeId]);
    for (let f = rules.depth - 2; f >= 0; f--) {
        nodesByFloor[f].forEach(node => {
            if (node.connections.some(connId => reachesBossIds.has(connId))) {
                reachesBossIds.add(node.id);
            }
        });
    }

    const finalNodes = nodes.filter(n => accessibleIds.has(n.id) && reachesBossIds.has(n.id));
    finalNodes.forEach(node => {
        node.connections = node.connections.filter(id => accessibleIds.has(id) && reachesBossIds.has(id));
    });

    const map = { biomeKey, nodes: finalNodes };
    gameState.currentMap = map;
    return map;
}

/**
 * Dispatches the encounter or UI screen associated with a selected map node.
 * (Deduplicated: preserves lured species, bossId, and full random event routing.)
 */
function triggerNodeEvent(node) {
    if (!node || !gameState.currentMap) return;
    gameState.currentEncounterType = node.type;

    switch (node.type) {
        case 'monster_lured': {
            const lureDetails = LURES[player.equippedLure];
            startBattle(gameState.currentMap.biomeKey, {
                nodeType: 'monster_lured',
                speciesKey: lureDetails?.lureTarget
            });
            break;
        }
        case 'monster':
            startBattle(gameState.currentMap.biomeKey, { nodeType: 'monster' });
            break;
        case 'elite':
            startBattle(gameState.currentMap.biomeKey, { nodeType: 'elite' });
            break;
        case 'boss':
            startBattle(gameState.currentMap.biomeKey, {
                nodeType: 'boss',
                bossKey: node.bossId
            });
            break;
        case 'event':
            handleRandomEvent(node);
            break;
        case 'rest':
            renderRestNode();
            break;
        case 'shop':
            renderMerchantNode();
            break;
        default:
            renderBiomeMap(gameState.currentMap.biomeKey);
    }
}

/**
 * Selects and routes an expedition Mystery ('event') node.
 */
function handleRandomEvent(node) {
    if (!node.eventData) {
        const eventTypes = ['Treasure', 'LockedChest', 'SphinxRiddle', 'PoisonedStream'];
        const weights = [40, 25, 20, 15];
        node.eventData = { type: choices(eventTypes, weights, Math.random), state: 'active' };
    }

    switch (node.eventData.type) {
        case 'LockedChest':
            if (typeof renderLockedChestPuzzle === 'function') { renderLockedChestPuzzle(node); break; }
            renderTreasureNode();
            break;
        case 'SphinxRiddle':
            if (typeof renderSphinxRiddleQuiz === 'function') { renderSphinxRiddleQuiz(node); break; }
            renderTreasureNode();
            break;
        case 'PoisonedStream':
            if (typeof renderPoisonedStreamRisk === 'function') { renderPoisonedStreamRisk(node); break; }
            renderTreasureNode();
            break;
        case 'Treasure':
        default:
            renderTreasureNode();
            break;
    }
}

/**
 * Concludes an expedition run (victory, flee, or death), applies flee penalties
 * unless at a Rest Site, advances ally pay counters, and returns to Town.
 */
function endBiomeRun(reason) {
    const map = gameState.currentMap;
    if (!map) return;

    const biome = BIOMES[map.biomeKey];
    if (!biome) {
        console.error(`Invalid biome key '${map.biomeKey}' detected. Returning to town.`);
        addToLog("The magic of this expedition has faded. Returning to town...", "text-red-400");
        gameState.currentMap = null;
        gameState.currentNodeId = null;
        gameState.currentEncounterType = null;
        setTimeout(renderTownSquare, 1000);
        return;
    }

    let goldMessage = "";
    if (reason === 'flee') {
        const currentNode = map.nodes.find(n => n.id === gameState.currentNodeId);
        const isSafeZone = currentNode && currentNode.type === 'rest';

        if (isSafeZone) {
            goldMessage = "You chose to leave safely from a Rest Site. You keep all your winnings!";
        } else {
            const earnedGold = Math.max(0, player.gold - (gameState.initialRunGold || 0));
            if (earnedGold > 0) {
                const currentFloor = currentNode ? currentNode.floor : 0;
                const penaltyPct = Math.min(1.0, currentFloor * 0.1);
                const penalty = Math.floor(earnedGold * penaltyPct);

                if (penalty > 0) {
                    player.gold -= penalty;
                    goldMessage = `You dropped <span class="font-bold text-red-400">${penalty} G</span> of your winnings while fleeing in panic.`;
                } else {
                    goldMessage = "You managed to flee with all your winnings!";
                }
            } else {
                goldMessage = "You made no profit, so you lost nothing.";
            }
        }
    }

    gameState.currentMap = null;
    gameState.currentNodeId = null;
    gameState.currentEncounterType = null;
    gameState.initialRunGold = 0;

    if (reason === 'victory') {
        addToLog(`You have conquered the ${biome.name}!`, "text-green-400 font-bold");
        if (player.npcAlly && !player.npcAlly.isResting) {
            player.encountersSinceLastPay++;
            addToLog(`Your ally's service counter advanced. (${Math.max(0, 5 - player.encountersSinceLastPay)} expeditions left until pay.)`, "text-gray-400");
        }
        setTimeout(renderTownSquare, 1500);
    } else if (reason === 'flee') {
        addToLog(`You fled the expedition! ${goldMessage}`, "text-yellow-400");
        if (player.npcAlly && !player.npcAlly.isResting) {
            player.encountersSinceLastPay++;
            addToLog(`Your ally's service counter advanced. (${Math.max(0, 5 - player.encountersSinceLastPay)} expeditions left until pay.)`, "text-gray-400");
        }
        setTimeout(renderTownSquare, 1500);
    } else if (reason === 'death') {
        renderTownSquare();
    }

    player.clearBattleBuffs();
    if (player.npcAlly) player.npcAlly.clearBattleBuffs();
    updateStatsView();
}

/**
 * Debug helper: unlocks every monster in MONSTER_SPECIES for the Training Grounds.
 */
function unlockAllTrainingMonsters() {
    if (!player) {
        addToLog("Error: Player not initialized.", "text-red-500");
        return;
    }

    player.slainMonsters = player.slainMonsters || {};
    for (const key in MONSTER_SPECIES) {
        player.slainMonsters[key] = Math.max(1, player.slainMonsters[key] || 0);
    }

    addToLog("Debug: All monsters unlocked in Training Grounds.", "text-purple-400");
    if (gameState.currentView === 'training_grounds' && typeof renderTrainingGrounds === 'function') {
        renderTrainingGrounds();
    }
}

// =============================================================================
// SECTION 4: DUNGEON SYSTEM (OLYMPUS MONS & BONFIRES)
// =============================================================================

window.startDungeonFloor = function() {
    const dungeon = typeof DUNGEONS !== 'undefined' ? DUNGEONS[gameState.currentDungeon] : null;
    if (!dungeon) {
        addToLog("Dungeon data not found.", "text-red-500");
        return;
    }

    const floor = gameState.dungeonFloor;
    const milestone = dungeon.milestones[floor];

    // Initialize randomized miniboss deck once per dungeon run
    if (dungeon.randomizedBosses && !gameState.currentBossDeck) {
        const bosses = shuffleArray([...dungeon.randomizedBosses]);
        const interval = dungeon.randomizationInterval || 20;
        const maxFloor = dungeon.maxFloor || 100;
        const numMinibosses = Math.floor(maxFloor / interval) - 1;

        gameState.currentBossDeck = bosses.slice(0, numMinibosses);
        if (typeof updateDebugBossOrder === 'function') updateDebugBossOrder();
    }

    const getMobElement = (mobKey) => {
        const mobData = typeof MONSTER_SPECIES !== 'undefined' ? MONSTER_SPECIES[mobKey] : null;
        if (mobData?.fixed_elements?.length > 0) {
            return mobData.fixed_elements[Math.floor(Math.random() * mobData.fixed_elements.length)];
        }
        return 'none';
    };

    const enemiesToSpawn = [];
    const activeMilestone = milestone ? { ...milestone } : null;

    if (activeMilestone) {
        addToLog(`Floor ${floor}: A terrifying presence approaches!`, 'text-red-500 font-bold title-glow');

        // Swap placeholder miniboss with the shuffled boss deck entry
        if (gameState.currentBossDeck && floor !== dungeon.maxFloor) {
            const interval = dungeon.randomizationInterval || 20;
            const bracketIndex = Math.floor(floor / interval) - 1;
            if (bracketIndex >= 0 && bracketIndex < gameState.currentBossDeck.length) {
                activeMilestone.enemy = gameState.currentBossDeck[bracketIndex];
            }
        }

        enemiesToSpawn.push({
            key: activeMilestone.enemy,
            rarity: activeMilestone.rarity,
            element: getMobElement(activeMilestone.enemy),
            isBoss: true
        });

        if (activeMilestone.type === 'miniboss') {
            const minionCount = Math.floor(Math.random() * 2) + 1;
            for (let i = 0; i < minionCount; i++) {
                const randomMob = dungeon.mobPool[Math.floor(Math.random() * dungeon.mobPool.length)];
                enemiesToSpawn.push({ key: randomMob, rarity: 'epic', element: getMobElement(randomMob) });
            }
        }
    } else {
        addToLog(`Ascending to Floor ${floor}...`, 'text-gray-400 italic');
        const numEnemies = Math.min(4, Math.max(1, Math.floor(Math.random() * 3) + Math.floor(floor / 25)));

        for (let i = 0; i < numEnemies; i++) {
            const randomMob = dungeon.mobPool[Math.floor(Math.random() * dungeon.mobPool.length)];
            const roll = Math.random() * 100;
            let rarity = 'common';

            if (floor > 70) {
                if (roll < 10) rarity = 'legendary';
                else if (roll < 50) rarity = 'epic';
                else if (roll < 80) rarity = 'rare';
                else rarity = 'uncommon';
            } else if (floor > 30) {
                if (roll < 2) rarity = 'legendary';
                else if (roll < 15) rarity = 'epic';
                else if (roll < 40) rarity = 'rare';
                else if (roll < 80) rarity = 'uncommon';
            } else {
                if (roll < 1) rarity = 'epic';
                else if (roll < 10) rarity = 'rare';
                else if (roll < 30) rarity = 'uncommon';
            }

            enemiesToSpawn.push({ key: randomMob, rarity, element: getMobElement(randomMob) });
        }
    }

    let gridSize = Math.max(5, Math.min(10, 4 + enemiesToSpawn.length));
    if (floor % 20 === 0) gridSize = 10;

    const floorsFinished = floor - 1;
    const bossesBeaten = Math.floor(floorsFinished / 20);
    const statMult = 1.0 + (floorsFinished * 0.01) + (bossesBeaten * 0.10);
    const safeBiome = player.biomeOrder?.[0] || 'forest';

    startBattle(safeBiome, {
        trainingConfig: { gridSize, enemies: enemiesToSpawn, statMultiplier: statMult },
        isDungeon: true
    });

    // Center the milestone boss near the top row (uses activeMilestone.enemy after boss-deck swap)
    if (activeMilestone && currentEnemies.length > 0) {
        const boss = currentEnemies.find(e => e.speciesData?.key === activeMilestone.enemy);
        if (boss) {
            const targetX = Math.floor(gameState.gridWidth / 2);
            const targetY = 1;
            const occupant = currentEnemies.find(e => e !== boss && e.x === targetX && e.y === targetY);
            if (occupant) {
                occupant.x = boss.x;
                occupant.y = boss.y;
            }
            boss.x = targetX;
            boss.y = targetY;
            if (typeof renderBattleGrid === 'function') renderBattleGrid();
        }
    }
};

window.renderBonfire = function() {
    gameState.currentView = 'bonfire';
    applyTheme('dark');

    const dungeon = DUNGEONS[gameState.currentDungeon];
    const floor = gameState.dungeonFloor;
    const isBossNext = Boolean(dungeon?.milestones?.[floor + 1]);

    const container = document.createElement('div');
    container.className = 'w-full h-full';
    container.innerHTML = `
        <div class="w-full h-full flex flex-col justify-center items-center text-center p-4">
            <h2 class="font-medieval text-4xl text-orange-500 mb-2 title-glow">Bonfire Lit</h2>
            <p class="text-gray-300 mb-8">Floor ${floor} Cleared. The air is quiet here.</p>
            <div class="text-6xl animate-pulse mb-8 filter drop-shadow-[0_0_15px_rgba(255,100,0,0.8)]">🔥</div>
            <div class="flex flex-col gap-4 w-64">
                <button type="button" onclick="restAtBonfire('hp')" class="btn bg-green-900 border border-green-500 hover:bg-green-700">Rest (Recover 50% HP)</button>
                <button type="button" onclick="restAtBonfire('mp')" class="btn bg-blue-900 border border-blue-500 hover:bg-blue-700">Meditate (Recover 50% MP)</button>
            </div>
            <div class="mt-12 flex flex-col gap-3 w-64">
                ${isBossNext ? `<p class="text-red-400 font-bold text-sm animate-pulse">Warning: A massive presence lies ahead.</p>` : ''}
                <button type="button" onclick="gameState.dungeonFloor++; startDungeonFloor();" class="btn btn-primary border-red-500">Descend Deeper</button>
                <button type="button" onclick="escapeDungeon()" class="btn btn-action">Return to Town</button>
            </div>
        </div>`;
    render(container);
};

window.restAtBonfire = function(type) {
    if (type === 'hp') {
        player.hp = Math.min(player.maxHp, player.hp + Math.floor(player.maxHp * 0.5));
        addToLog("You rest by the flames. Your wounds knit together.", "text-green-400");
    } else {
        player.mp = Math.min(player.maxMp, player.mp + Math.floor(player.maxMp * 0.5));
        addToLog("You clear your mind. Your mana is restored.", "text-blue-400");
    }

    if (typeof updateStatsView === 'function') updateStatsView();
    gameState.dungeonFloor++;
    startDungeonFloor();
};

window.escapeDungeon = function() {
    const dungeonName = DUNGEONS[gameState.currentDungeon]?.name || 'the Dungeon';
    addToLog(`You escaped ${dungeonName} at Floor ${gameState.dungeonFloor}.`, "text-gray-400");

    gameState.currentDungeon = null;
    gameState.dungeonFloor = 0;
    gameState.isDungeon = false;
    gameState.currentBossDeck = null;
    gameState.tempHazards = [];
    gameState.slagRemnants = [];
    gameState.zeusStakes = [];

    if (gameState.gridObjects) {
        gameState.gridObjects = gameState.gridObjects.filter(o =>
            o.subtype !== 'molten_slag' &&
            o.subtype !== 'lightning_stake' &&
            o.subtype !== 'titanomachia_warning'
        );
    }

    renderWildernessMenu();
};

// =============================================================================
// SECTION 5: ENEMY, BARRACKS & BLACK MARKET GENERATORS
// =============================================================================

/**
 * Resolves a newly spawned enemy's element using species fixed elements,
 * biome overrides, or the global elemental distribution.
 */
function resolveEnemyElement(speciesData, biomeKey) {
    if (speciesData.fixed_elements?.length > 0) {
        return speciesData.fixed_elements[Math.floor(Math.random() * speciesData.fixed_elements.length)];
    }

    const biome = BIOMES[biomeKey];
    if (biome?.elements?.length > 0) {
        return biome.elements[Math.floor(Math.random() * biome.elements.length)];
    }

    const elementPopulation = ['none', 'fire', 'water', 'earth', 'wind', 'lightning', 'nature', 'light', 'void'];
    const elementWeights = [60, 6, 6, 6, 6, 6, 6, 2, 2];
    return choices(elementPopulation, elementWeights);
}

/**
 * Spawns a biome-appropriate Enemy instance, respecting equipped Monster Lures.
 */
function generateEnemy(biomeKey) {
    const biomeData = BIOMES[biomeKey];
    const monsterPool = biomeData.monsters;
    let speciesKey;

    const lureDetails = LURES[player.equippedLure];
    if (
        player.equippedLure !== 'no_lure' &&
        lureDetails &&
        player.inventory.lures[player.equippedLure] > 0 &&
        monsterPool[lureDetails.lureTarget] &&
        player.rollForEffect(0.75, 'Monster Lure')
    ) {
        speciesKey = lureDetails.lureTarget;
        addToLog(`Your ${lureDetails.name} attracts a monster!`, 'text-yellow-300');

        player.inventory.lures[player.equippedLure]--;
        if (player.inventory.lures[player.equippedLure] <= 0) {
            addToLog(`Your ${lureDetails.name} has been fully used.`, 'text-gray-400');
            delete player.inventory.lures[player.equippedLure];
            player.equippedLure = 'no_lure';
        }
        updateStatsView();
    } else {
        speciesKey = choices(Object.keys(monsterPool), Object.values(monsterPool));
    }

    const speciesData = MONSTER_SPECIES[speciesKey];
    const rarityKeys = Object.keys(MONSTER_RARITY);
    const rarityWeights = getDynamicRarityWeights(player.level, speciesData.class);
    const chosenRarityKey = choices(rarityKeys, rarityWeights);
    const rarityData = MONSTER_RARITY[chosenRarityKey];

    const chosenElementKey = resolveEnemyElement(speciesData, biomeKey);
    let elementData = { key: 'none', adjective: '' };
    if (chosenElementKey !== 'none' && chosenElementKey !== 'physical' && ELEMENTS[chosenElementKey]) {
        elementData = { key: chosenElementKey, adjective: ELEMENTS[chosenElementKey].adjective };
    }

    return new Enemy(speciesData, rarityData, player.level, elementData);
}

/**
 * Picks a weighted background suited to a generated Barracks recruit's top stats.
 */
function _determineWeightedBackground(raceKey, classKey, rng) {
    const raceData = RACES[raceKey] || RACES['Human'];
    const classData = CLASSES[classKey] || CLASSES['fighter'];
    const statKeys = ['vigor', 'focus', 'stamina', 'strength', 'intelligence', 'luck'];
    const baseStats = {};

    statKeys.forEach(stat => {
        const cap = capitalize(stat);
        baseStats[stat] = (raceData[cap] || 0) + (classData.bonusStats?.[cap] || 0);
    });

    const sortedStats = Object.entries(baseStats).sort((a, b) => b[1] - a[1]);
    const highestStat = sortedStats[0][0];
    const secondHighestStat = sortedStats[1][0];

    const primaryPool = [];
    const secondaryPool = [];
    const tertiaryPool = [];

    Object.keys(BACKGROUNDS).forEach(bgKey => {
        if (bgKey === 'wretch') return;
        const favored = BACKGROUNDS[bgKey].favoredStats.map(s => s.toLowerCase());
        if (favored.includes(highestStat)) primaryPool.push(bgKey);
        else if (favored.includes(secondHighestStat)) secondaryPool.push(bgKey);
        else tertiaryPool.push(bgKey);
    });

    const roll = rng() * 100;
    let chosenPool;
    if (roll < 60 && primaryPool.length > 0) chosenPool = primaryPool;
    else if (roll < 90 && secondaryPool.length > 0) chosenPool = secondaryPool;
    else if (tertiaryPool.length > 0) chosenPool = tertiaryPool;
    else chosenPool = secondaryPool.length > 0 ? secondaryPool : primaryPool;

    if (!chosenPool || chosenPool.length === 0) {
        return { backgroundKey: 'wretch', backgroundName: BACKGROUNDS['wretch'].name };
    }

    const chosenKey = chosenPool[Math.floor(rng() * chosenPool.length)];
    return { backgroundKey: chosenKey, backgroundName: BACKGROUNDS[chosenKey].name };
}

/**
 * Generates the daily 5-recruit Barracks roster (4 procedural NPCs + 1 public Ghost hero if online).
 */
async function generateBarracksRoster() {
    if (!player) return;

    if (player.seed === null || player.seed === undefined || isNaN(Number(player.seed))) {
        player.seed = Math.floor(Math.random() * 1000000);
    }
    const rng = seededRandom(player.seed);
    player.barracksRoster = [];

    const allNames = shuffleArray([
        ...NPC_RANDOM_NAMES.Male.map(n => ({ name: n, gender: 'Male' })),
        ...NPC_RANDOM_NAMES.Female.map(n => ({ name: n, gender: 'Female' })),
        ...NPC_RANDOM_NAMES.Neutral.map(n => ({ name: n, gender: 'Neutral' }))
    ], rng);

    const availableRaces = Object.keys(RACES);
    const availableClasses = Object.keys(CLASSES);

    const pushRandomNpc = () => {
        if (allNames.length === 0) return;
        const recruitData = allNames.pop();
        const raceKey = availableRaces[Math.floor(rng() * availableRaces.length)];
        const classKey = availableClasses[Math.floor(rng() * availableClasses.length)];
        const { backgroundKey, backgroundName } = _determineWeightedBackground(raceKey, classKey, rng);

        player.barracksRoster.push({
            name: recruitData.name,
            raceKey,
            classKey,
            backgroundKey,
            backgroundName,
            baseGender: recruitData.gender,
            isGhost: false
        });
    };

    for (let i = 0; i < 4; i++) pushRandomNpc();

    // Attempt to pull 1 public Ghost Ally from Firestore
    let ghostAdded = false;
    if (typeof db !== 'undefined' && db && typeof userId !== 'undefined' && userId && auth?.currentUser && !auth.currentUser.isAnonymous) {
        try {
            const publicRef = db.collection(`artifacts/${appId}/public/data/characters`);
            const snapshot = await publicRef.limit(20).get();

            if (!snapshot.empty) {
                const potentialGhosts = [];
                snapshot.forEach(doc => {
                    if (doc.id !== player.firestoreId) {
                        potentialGhosts.push(doc.data());
                    }
                });

                if (potentialGhosts.length > 0) {
                    const ghost = potentialGhosts[Math.floor(rng() * potentialGhosts.length)];
                    player.barracksRoster.push({
                        name: ghost.name,
                        raceKey: ghost.raceKey,
                        classKey: ghost._classKey,
                        backgroundKey: ghost.backgroundKey,
                        backgroundName: ghost.backgroundName,
                        baseGender: ghost.baseGender,
                        isGhost: true,
                        equippedWeaponKey: ghost.equippedWeaponKey,
                        equippedCatalystKey: ghost.equippedCatalystKey,
                        equippedArmorKey: ghost.equippedArmorKey,
                        equippedShieldKey: ghost.equippedShieldKey,
                        spells: ghost.spells,
                        items: ghost.items
                    });
                    ghostAdded = true;
                }
            }
        } catch (error) {
            console.error("Failed to fetch ghost ally:", error);
        }
    }

    if (!ghostAdded) pushRandomNpc();

    player.barracksRoster = shuffleArray(player.barracksRoster, rng);
}

/**
 * Generates the daily rotating Black Market seasonal stock based on `player.seed`.
 */
function generateBlackMarketStock() {
    if (!player) return;

    const restrictedItems = [
        // Legendary Weapons
        'livyatans_scaleclaw', 'the_black_knife', 'void_greatsword', 'the_greatsword',
        'dragon_scale_cragblade', 'unending_dance', 'headless_executioner',
        'earthshaker_hammer', 'giant_hunter', 'vacuum_greatbow', 'grims_beloved',
        'smithing_god_greatblade', 'divine_thunderbolt',
        // Legendary Catalysts & Shields
        'mountain_carver', 'deep_sea_staff', 'dragons_heart', 'blackshadow_staff',
        'heavy_slabshield', 'exa_reflector', 'minerva_aegis',
        // Legendary & Boss Armor
        'adamantine_armor', 'mirror_mail', 'soul_steel_armor', 'vacuum_encaser',
        'obsidian_golem_armor', 'pelt_of_hercelaus', 'thunderous_cloak',
        // Restricted Epics & Specials
        'trolls_knight_sword', 'vampiric_dagger', 'undying_heart'
    ];

    if (player.seed === null || player.seed === undefined || isNaN(Number(player.seed))) {
        player.seed = Math.floor(Math.random() * 1000000);
    }
    const rng = seededRandom(player.seed);
    const potentialStock = [];

    [WEAPONS, ARMOR, SHIELDS, CATALYSTS].forEach(catalog => {
        Object.keys(catalog).forEach(key => {
            const item = catalog[key];
            if (item.price > 0 && item.rarity !== 'Legendary' && item.rarity !== 'Broken') {
                potentialStock.push(key);
            }
        });
    });

    Object.keys(ITEMS).forEach(key => {
        const item = ITEMS[key];
        if (item.price > 0 && (item.type === 'seed' || item.type === 'sapling')) {
            potentialStock.push(key);
        } else if (item.price > 50 && item.type === 'alchemy' && item.rarity === 'Rare') {
            potentialStock.push(key);
        }
    });

    const filtered = potentialStock.filter(key => !restrictedItems.includes(key));
    const shuffled = shuffleArray(filtered, rng);

    let stockCount = 3 + Math.floor(rng() * 3);
    if (player.isSkillActive('underground_connections')) stockCount += 1;

    player.blackMarketStock = player.blackMarketStock || {};
    player.blackMarketStock.seasonal = shuffled.slice(0, stockCount);
}