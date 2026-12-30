// =============================================================================
// SECTION 1: GLOBAL STATE & CONFIGURATION
// =============================================================================

// Firebase & Auth References
let db = null;
let auth = null;
let userId = null;
let app = null;
let firebaseInitialized = false;
let initialAuthCheckCompleted = false;

const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

// Save/Load Concurrency & Rate-Limit Guards (clears Firestore's > 1s write rule)
const CLOUD_SAVE_COOLDOWN_MS = 1600;
const GHOST_SAVE_COOLDOWN_MS = 10000;
let lastCloudWriteCompletedAt = 0;
let lastGhostWriteCompletedAt = 0;
let isCloudSaveInFlight = false;
let cloudSaveTimer = null;
let pendingCloudSave = false;
let pendingCloudSaveManual = false;
let isLoadingGame = false;

// Core Game References
let player = null;
let currentEnemies = [];
let lastViewBeforeInventory = 'main_menu';

// Centralized Runtime State
let gameState = {
    currentView: 'main_menu',
    isPlayerTurn: true,
    currentBiome: null,
    playerIsDying: false,

    // Battle Action & Targeting State
    action: null,
    spellToCast: null,
    itemToUse: null,
    currentActiveSkill: null,
    pendingTarget: null,
    isMovementOnlyTurn: false,
    suppressTurnEnd: false,
    comboTarget: null,
    comboCount: 0,
    lastSpellElement: 'none',
    markedTarget: null,

    // Battle Grid & Entities
    gridWidth: 0,
    gridHeight: 0,
    gridLayout: [],
    gridObjects: [],
    tempObstacles: [],
    tempHazards: [],
    slagRemnants: [],
    zeusStakes: [],
    battleEnded: false,
    activeDrone: null,
    npcActiveDrone: null,

    // Expedition (Biome Map) State
    currentMap: null,
    currentNodeId: null,
    currentEncounterType: null,
    initialRunGold: 0,

    // Dungeon State
    isDungeon: false,
    currentDungeon: null,
    dungeonFloor: 0,
    currentBossDeck: null
};

// System Flags, Timers & Skill Tree Viewport State
let isDebugVisible = false;
let isTutorialEnabled = true;
let realTimeInterval = null;
let gardenInterval = null;
let idleInterval = null;

const IDLE_TIMEOUT_MS = 60000;
let lastUserActivity = Date.now();

window.skillTreeOffset = { x: 0, y: 0 };
window.skillTreeZoom = 1.0;

// Fallback Firebase Configuration (Local Development)
const fallbackFirebaseConfig = {
    apiKey: "AIzaSyD4exnjoWEpKGkrGeiRe4A8dvX74-tjdyk",
    authDomain: "epic-rpg-adventure.firebaseapp.com",
    projectId: "epic-rpg-adventure",
    storageBucket: "epic-rpg-adventure.appspot.com",
    messagingSenderId: "656335421665",
    appId: "1:656335421665:web:df487548cdce32e01777a0",
    measurementId: "G-11EKCNE68D"
};

/**
 * Displays an error message via the in-game modal without using native alert().
 */
function notifyUserError(title, message) {
    console.error(`[${title}] ${message}`);
    if (typeof showModal === 'function') {
        showModal(title, message);
    } else if (typeof addToLog === 'function') {
        addToLog(`${title}: ${message}`, 'text-red-400');
    }
}

/**
 * Escapes HTML special characters for safe rendering in menus.
 */
function escapeHtmlText(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// =============================================================================
// SECTION 2: FIREBASE INITIALIZATION & AUTHENTICATION
// =============================================================================

async function initFirebase() {
    if (firebaseInitialized) return;

    try {
        const config = (typeof __firebase_config !== 'undefined' && __firebase_config)
            ? JSON.parse(__firebase_config)
            : fallbackFirebaseConfig;

        app = firebase.initializeApp(config);
        auth = firebase.auth();
        db = firebase.firestore();

        // Enable IndexedDB offline cache when supported
        try {
            await db.enablePersistence({ synchronizeTabs: true });
            console.log("Firestore Persistence enabled.");
        } catch (err) {
            console.warn(`Persistence failed: ${err.code}`);
        }

        firebaseInitialized = true;
        document.body.classList.add('logged-out');

        auth.onAuthStateChanged(async (user) => {
            userId = user ? user.uid : null;
            document.body.classList.toggle('logged-in', !!user);
            document.body.classList.toggle('logged-out', !user);

            const userDisplay = $('#user-display');
            if (userDisplay) {
                userDisplay.textContent = user
                    ? (user.isAnonymous ? 'Playing as Guest' : `Welcome, ${user.displayName}!`)
                    : '';
            }

            await updateLoadGameButtonVisibility();

            if (!initialAuthCheckCompleted) {
                initialAuthCheckCompleted = true;
            }
            handleRouteChange();
        });
    } catch (error) {
        console.error("Firebase Init Error:", error);
        if (typeof addToLog === 'function') {
            addToLog("Could not connect to game services. Offline mode.", "text-red-500");
        }
        // Still run routing so local saves remain accessible if offline
        handleRouteChange();
    }
}

async function signInWithProvider(provider) {
    if (!auth) return;
    try {
        await auth.signInWithPopup(provider);
    } catch (error) {
        console.error("Sign-In Error:", error);
        addToLog("Sign-In failed.", "text-red-400");
    }
}

const signInWithGoogle = () => signInWithProvider(new firebase.auth.GoogleAuthProvider());

const signInAnonymously = async () => {
    if (!auth) return;
    try {
        await auth.signInAnonymously();
    } catch (error) {
        console.error("Guest Sign-In Error:", error);
        addToLog("Could not start guest session.", "text-red-400");
    }
};

async function signOutUser() {
    if (!auth) return;
    try {
        clearPendingCloudSave();
        await auth.signOut();
        player = null;
        cleanupIntervals();
        window.location.hash = 'menu';
        showStartScreen();
    } catch (error) {
        console.error("Sign Out Error:", error);
    }
}

/**
 * Cancels any scheduled trailing cloud save (used when returning to menu or signing out).
 */
function clearPendingCloudSave() {
    if (cloudSaveTimer) {
        clearTimeout(cloudSaveTimer);
        cloudSaveTimer = null;
    }
    pendingCloudSave = false;
    pendingCloudSaveManual = false;
}

// =============================================================================
// SECTION 3: ROUTING, TIMERS & GAME LIFECYCLE
// =============================================================================

/**
 * Starts background intervals required during active gameplay.
 */
function startGameIntervals() {
    if (!realTimeInterval) {
        realTimeInterval = setInterval(updateRealTimePalette, 60000);
    }
    if (!gardenInterval) {
        gardenInterval = setInterval(updateGarden, 1000);
    }
    if (!idleInterval) {
        idleInterval = setInterval(checkIdleDialogue, 15000);
    }
}

/**
 * Clears all active gameplay intervals when returning to menus.
 */
function cleanupIntervals() {
    if (realTimeInterval) clearInterval(realTimeInterval);
    if (gardenInterval) clearInterval(gardenInterval);
    if (idleInterval) clearInterval(idleInterval);
    realTimeInterval = null;
    gardenInterval = null;
    idleInterval = null;
}

/**
 * Safely navigates to #game for a given save key without triggering double loads.
 */
function launchSaveFromMenu(saveKey) {
    sessionStorage.setItem('activeSaveKey', saveKey);
    if (window.location.hash !== '#game') {
        window.location.hash = 'game'; // Triggers hashchange -> handleRouteChange()
    } else {
        handleRouteChange();
    }
}

/**
 * Synchronizes the visible screen with the current URL hash and session state.
 */
function handleRouteChange() {
    const route = window.location.hash || '#menu';
    const activeSaveKey = sessionStorage.getItem('activeSaveKey');
    const canLoadLocalOffline = activeSaveKey === 'local';

    if (route === '#game' && activeSaveKey && (auth?.currentUser || canLoadLocalOffline)) {
        if (!player || !document.body.classList.contains('in-game')) {
            loadGameFromKey(activeSaveKey);
        } else if (gameState.currentView !== 'battle' && gameState.currentView !== 'character_sheet_levelup') {
            renderTownSquare();
        }
    } else {
        showStartScreen();
    }
}

/**
 * Resolves a class key from its display name for legacy save compatibility.
 */
function findClassKeyByName_local(className) {
    if (!className || typeof CLASSES === 'undefined') return null;
    return Object.keys(CLASSES).find(
        key => CLASSES[key].name.toLowerCase() === className.toLowerCase()
    ) || null;
}

/**
 * Initializes a brand-new character, saves it, and transitions into the game.
 */
async function initGame(playerName, gender, raceKey, classKey, backgroundKey, difficulty, elementalAffinity = null) {
    console.log("Initializing Game...");

    const classData = CLASSES[classKey];
    const backgroundData = BACKGROUNDS[backgroundKey];
    if (!classData || !backgroundData) {
        notifyUserError("Creation Error", "Invalid class or background selection.");
        return;
    }

    player = new Player(playerName, raceKey, classKey);

    Object.assign(player, {
        gender,
        class: classData.name,
        background: backgroundData.name,
        backgroundKey,
        difficulty,
        elementalAffinity,
        totalXp: 0,
        inventory: {
            items: {},
            weapons: ['fists'],
            catalysts: ['no_catalyst'],
            armor: ['travelers_garb'],
            shields: ['no_shield'],
            lures: {},
            craftedCounts: {},
            craftedAvgValues: {}
        },
        spells: {},
        dialogueFlags: {},
        knownCookingRecipes: [],
        knownAlchemyRecipes: [],
        enchantments: {},
        biomeClears: {},
        bestiaryResearch: {},
        bestiaryVariants: {},
        bestiaryMasteryClaimed: {},
        _bestiaryMigrated: true,
        seed: Math.floor(Math.random() * 1000000),
        killsSinceLevel4: 0,
        killsSinceLevel7: 0,
        unlocks: {
            blacksmith: false,
            sageTower: false,
            houseAvailable: false,
            blackMarket: false,
            enchanter: false,
            witchCoven: false,
            hasBlacksmithKey: false,
            hasTowerKey: false,
            barracks: false,
            arcaneCasino: false,
            roguelikeCardGame: false,
            dungeons: false
        },
        barracksRoster: []
    });

    // Apply Class Stat Bonuses
    for (const stat in classData.bonusStats) {
        const statLower = stat.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(player, statLower)) {
            player[statLower] += classData.bonusStats[stat];
        }
    }

    // Starting Consumables
    for (const itemKey in classData.startingItems) {
        player.addToInventory(itemKey, classData.startingItems[itemKey], false);
    }

    // Starting Equipment (equip silently on Player to avoid prematurely rendering UI)
    Object.values(classData.startingEquipment).forEach(itemKey => {
        if (!itemKey) return;
        const alreadyInBag =
            player.inventory.weapons.includes(itemKey) ||
            player.inventory.catalysts.includes(itemKey) ||
            player.inventory.armor.includes(itemKey) ||
            player.inventory.shields.includes(itemKey);

        if (!alreadyInBag) {
            player.addToInventory(itemKey, 1, false);
        }
        player.equipItem(itemKey, true);
    });

    // Starting Spells
    for (const spellKey in classData.startingSpells) {
        player.spells[spellKey] = { tier: classData.startingSpells[spellKey] };
    }

    // Class-Specific Random Starters (Ranger Lures, Magus Spells, Cook Recipes)
    if (classData.randomLures) {
        const validLures = Object.keys(LURES).filter(k => {
            const target = MONSTER_SPECIES[LURES[k].lureTarget];
            return target && classData.randomLures.types.includes(target.class.toLowerCase());
        });
        for (let i = 0; i < classData.randomLures.count; i++) {
            if (validLures.length > 0) {
                const chosen = validLures[Math.floor(Math.random() * validLures.length)];
                player.addToInventory(chosen, 1, false);
            }
        }
    }

    if (classData.randomSpells) {
        const spells = shuffleArray([...classData.randomSpells.types]);
        for (let i = 0; i < classData.randomSpells.count; i++) {
            if (spells.length > 0) {
                player.spells[spells.pop()] = { tier: 1 };
            }
        }
    }

    if (classData.randomCookingRecipes) {
        const recipes = shuffleArray([...classData.randomCookingRecipes.keys]);
        for (let i = 0; i < classData.randomCookingRecipes.count; i++) {
            if (recipes.length > 0) {
                player.learnRecipe(`recipe_${recipes.pop()}`, false);
            }
        }
    }

    // Sync Derived Stats, Abilities & Starting View
    player.updateAbilityReferences();
    player.recalculateGrowthBonuses();
    player.hp = player.maxHp;
    player.mp = player.maxMp;
    gameState.playerIsDying = false;
    gameState.currentView = 'town';

    // World Initialization
    generateRandomizedBiomeOrder();
    generateBlackMarketStock();
    await generateBarracksRoster();
    updatePlayerTier();

    // Persist & Launch (uses launchSaveFromMenu to prevent double load on hashchange)
    sessionStorage.setItem('isNewGame', 'true');
    await saveGame(false, true);

    const saveKey = player.firestoreId || 'local';
    // Reset player reference before launch so loadGameFromKey hydrates cleanly
    player = null;
    launchSaveFromMenu(saveKey);
}

// =============================================================================
// SECTION 4: WORLD PROGRESSION, THEMING & SETTINGS
// =============================================================================

function checkIdleDialogue() {
    if (!player || gameState.currentView === 'battle') return;
    if (Date.now() - lastUserActivity > IDLE_TIMEOUT_MS) {
        if (player.npcAlly && typeof player.npcAlly._getDialogue === 'function') {
            logAllyDialogueChance(player.npcAlly, 'ON_IDLE');
        }
    }
}

function resetActivityTimer() {
    lastUserActivity = Date.now();
}

function generateRandomizedBiomeOrder() {
    if (!player) return;
    if (!player.seed) player.seed = Math.floor(Math.random() * 1000000);

    const rng = seededRandom(player.seed);
    const biomesByTier = {};

    for (const k in BIOMES) {
        const b = BIOMES[k];
        if (!biomesByTier[b.tier]) biomesByTier[b.tier] = [];
        biomesByTier[b.tier].push(k);
    }

    player.biomeOrder = [];
    Object.keys(biomesByTier)
        .sort((a, b) => Number(a) - Number(b))
        .forEach(tier => {
            player.biomeOrder.push(...shuffleArray(biomesByTier[tier], rng));
        });

    player.biomeUnlockLevels = {};
    let currentLvl = 1;
    let increment = 3;
    let step = 0;

    player.biomeOrder.forEach(k => {
        player.biomeUnlockLevels[k] = currentLvl;
        currentLvl += increment;
        step++;
        if (step === 2) increment = 4;
        else if (step === 3) {
            increment = 3;
            step = 0;
        }
    });
}

function updatePlayerTier() {
    if (!player) return;
    if (!player.biomeOrder || player.biomeOrder.length === 0) {
        generateRandomizedBiomeOrder();
    }

    let maxTier = 1;
    player.biomeOrder.forEach(k => {
        if (player.biomeUnlockLevels && player.level >= player.biomeUnlockLevels[k]) {
            maxTier = Math.max(maxTier, BIOMES[k]?.tier || 0);
        }
    });
    player.playerTier = maxTier;
}

/**
 * Applies a time-of-day palette when exploring town/hub views.
 * Preserves active combat, dungeon, and specialized shop themes.
 */
function updateRealTimePalette() {
    if (!document.body.classList.contains('in-game')) {
        applyTheme('default');
        return;
    }
    if (gameState.currentView === 'battle' || gameState.isDungeon) {
        return;
    }

    const hour = new Date().getHours();
    const theme = (hour >= 18 || hour < 5)
        ? 'midnight'
        : (hour >= 16 ? 'sunset' : 'noon');

    applyTheme(theme);
}

function setDifficulty(newDifficulty) {
    if (!player || player.difficulty === newDifficulty) return;
    player.difficulty = newDifficulty;
    addToLog(`Difficulty changed to <span class="font-bold">${capitalize(newDifficulty)}</span>.`, 'text-yellow-400');
    saveGame(false, true);
    updateStatsView();
    renderSettingsMenu();
}

// =============================================================================
// SECTION 5: SAVE, LOAD & MIGRATION SYSTEM
// =============================================================================

/**
 * Safely serializes the player and relevant world state into a plain JSON object,
 * stripping circular Entity references and ephemeral runtime function hooks.
 */
function serializePlayerData(targetPlayer) {
    const safeJson = JSON.stringify(targetPlayer, (key, value) => {
        // Strip circular Entity references inside statusEffects (e.g., swallowed/charging)
        if (key === 'source' || key === 'target' || key === 'owner') {
            if (typeof Entity !== 'undefined' && value instanceof Entity) {
                return undefined;
            }
        }
        if (key === 'racialPassive' || key === 'signatureAbilityData' || key === 'lastUpdated') {
            return undefined;
        }
        return value;
    });

    const saveData = JSON.parse(safeJson);

    // Store Equipment as stable lookup keys
    saveData.equippedWeaponKey = findKeyByInstance(WEAPONS, targetPlayer.equippedWeapon);
    saveData.equippedCatalystKey = findKeyByInstance(CATALYSTS, targetPlayer.equippedCatalyst);
    saveData.equippedArmorKey = findKeyByInstance(ARMOR, targetPlayer.equippedArmor);
    saveData.equippedShieldKey = findKeyByInstance(SHIELDS, targetPlayer.equippedShield);

    if (saveData.npcAlly && targetPlayer.npcAlly) {
        saveData.npcAlly.equippedWeaponKey = findKeyByInstance(WEAPONS, targetPlayer.npcAlly.equippedWeapon);
        saveData.npcAlly.equippedCatalystKey = findKeyByInstance(CATALYSTS, targetPlayer.npcAlly.equippedCatalyst);
        saveData.npcAlly.equippedArmorKey = findKeyByInstance(ARMOR, targetPlayer.npcAlly.equippedArmor);
        saveData.npcAlly.equippedShieldKey = findKeyByInstance(SHIELDS, targetPlayer.npcAlly.equippedShield);
    }

    // Persist Expedition & View State
    saveData.lastView = gameState.currentView;
    saveData.currentMap = gameState.currentMap;
    saveData.currentNodeId = gameState.currentNodeId;
    saveData.currentBiome = gameState.currentBiome;

    return saveData;
}

/**
 * Schedules a single trailing cloud save once the Firestore 1s rate-limit window clears.
 */
function scheduleTrailingCloudSave(delayMs, manual = false) {
    pendingCloudSave = true;
    if (manual) pendingCloudSaveManual = true;
    if (cloudSaveTimer) return;

    cloudSaveTimer = setTimeout(() => {
        cloudSaveTimer = null;
        if (!player || !pendingCloudSave) return;
        const shouldNotify = pendingCloudSaveManual;
        pendingCloudSave = false;
        pendingCloudSaveManual = false;
        saveGame(shouldNotify, false);
    }, Math.max(150, delayMs));
}

/**
 * Saves the current game state locally (Guest/Offline) or to Firestore (Signed In).
 * Respects Firestore's strict >1s per-document rate limit by coalescing rapid writes
 * into a trailing save after the previous write completes.
 * @param {boolean} manual - Shows confirmation log once the save completes.
 * @param {boolean} force  - Marks a critical state transition (still respects server rate limit on existing docs).
 */
async function saveGame(manual = false, force = false) {
    if (!player) return;

    // 1. Local Storage (Guest or Offline)
    const activeUid = auth?.currentUser?.uid || userId;
    if (!auth?.currentUser || auth.currentUser.isAnonymous || !db || !activeUid) {
        let localData;
        try {
            localData = serializePlayerData(player);
            localStorage.setItem('rpgSaveData_local', JSON.stringify(localData));
            if (manual) addToLog('Game Saved Locally!', 'text-green-400 font-bold');
        } catch (e) {
            console.error("Local Save Error:", e);
            addToLog('Error: Local storage save failed.', 'text-red-400');
        }
        return;
    }

    // 2. Cloud Rate-Limit Gate (new docs without firestoreId bypass rate limit since resource == null)
    const isExistingDoc = Boolean(player.firestoreId);
    const elapsedSinceLastWrite = Date.now() - lastCloudWriteCompletedAt;

    if (isCloudSaveInFlight || (isExistingDoc && elapsedSinceLastWrite < CLOUD_SAVE_COOLDOWN_MS)) {
        const waitMs = isCloudSaveInFlight
            ? CLOUD_SAVE_COOLDOWN_MS
            : (CLOUD_SAVE_COOLDOWN_MS - elapsedSinceLastWrite);
        scheduleTrailingCloudSave(waitMs, manual);
        return;
    }

    // Clear any pending timer since we are flushing the latest state right now
    const notifyOnSuccess = manual || pendingCloudSaveManual;
    clearPendingCloudSave();

    let saveData;
    try {
        saveData = serializePlayerData(player);
    } catch (e) {
        console.error("Serialization Error:", e);
        addToLog('Error: Could not prepare save data.', 'text-red-400');
        return;
    }

    // 3. Cloud Storage (Firestore)
    isCloudSaveInFlight = true;
    try {
        saveData.lastUpdated = firebase.firestore.FieldValue.serverTimestamp();
        const charRef = db.collection(`artifacts/${appId}/users/${activeUid}/characters`);

        if (player.firestoreId) {
            await charRef.doc(player.firestoreId).set(saveData, { merge: true });
        } else {
            const docRef = await charRef.add(saveData);
            player.firestoreId = docRef.id;
        }

        lastCloudWriteCompletedAt = Date.now();
        if (notifyOnSuccess) addToLog('Game Saved to Cloud!', 'text-green-400 font-bold');

        // 4. Public Ghost Ally Snapshot (throttled separately so it never hits the 1s rule)
        const now = Date.now();
        if (player.firestoreId && (now - lastGhostWriteCompletedAt >= GHOST_SAVE_COOLDOWN_MS)) {
            lastGhostWriteCompletedAt = now;
            const snapshotData = {
                name: saveData.name,
                raceKey: saveData.race,
                _classKey: saveData._classKey,
                backgroundKey: saveData.backgroundKey,
                backgroundName: saveData.background,
                level: saveData.level,
                baseGender: saveData.gender,
                lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
                userId: activeUid,
                equippedWeaponKey: saveData.equippedWeaponKey,
                equippedCatalystKey: saveData.equippedCatalystKey,
                equippedArmorKey: saveData.equippedArmorKey,
                equippedShieldKey: saveData.equippedShieldKey,
                spells: saveData.spells,
                items: saveData.inventory?.items || {}
            };

            db.collection(`artifacts/${appId}/public/data/characters`)
                .doc(player.firestoreId)
                .set(snapshotData, { merge: true })
                .then(() => { lastGhostWriteCompletedAt = Date.now(); })
                .catch(e => console.warn("Ghost Snapshot skipped:", e.code || e.message));
        }
    } catch (error) {
        console.error("Cloud Save Error:", error);
        // Back up locally so progress is never lost if Firestore rejects the write
        try {
            const localBackup = { ...saveData };
            delete localBackup.lastUpdated;
            localStorage.setItem('rpgSaveData_local', JSON.stringify(localBackup));
            const reason = error?.code === 'permission-denied'
                ? 'Cloud save rate-limited/denied — backed up locally!'
                : 'Cloud save unavailable — backed up locally!';
            if (notifyOnSuccess || force) addToLog(reason, 'text-yellow-400');
        } catch (localErr) {
            console.error("Local Fallback Save Error:", localErr);
            addToLog('Error: Could not save game.', 'text-red-400');
        }
    } finally {
        isCloudSaveInFlight = false;
        if (pendingCloudSave && !cloudSaveTimer && player) {
            scheduleTrailingCloudSave(CLOUD_SAVE_COOLDOWN_MS, pendingCloudSaveManual);
        }
    }
}

/**
 * Ensures older or partially initialized save files contain all required properties.
 */
function migrateLoadedPlayerData(p) {
    // Housing Defaults
    if (!p.house) {
        p.house = {
            owned: false,
            storage: { items: {}, weapons: [], armor: [], shields: [], catalysts: [], lures: {} },
            garden: [],
            treePlots: []
        };
    }
    ['storageTier', 'gardenTier', 'kitchenTier', 'alchemyTier', 'trainingTier'].forEach(t => {
        if (p.house[t] === undefined) p.house[t] = 0;
    });
    if (!p.house.storage) {
        p.house.storage = { items: {}, weapons: [], armor: [], shields: [], catalysts: [], lures: {} };
    }
    p.house.garden = Array.isArray(p.house.garden) ? p.house.garden : [];
    p.house.treePlots = Array.isArray(p.house.treePlots) ? p.house.treePlots : [];

    // Inventory Defaults
    if (!p.inventory) p.inventory = {};
    if (!p.inventory.items) p.inventory.items = {};
    if (!p.inventory.lures) p.inventory.lures = {};
    if (!Array.isArray(p.inventory.weapons)) p.inventory.weapons = ['fists'];
    if (!Array.isArray(p.inventory.catalysts)) p.inventory.catalysts = ['no_catalyst'];
    if (!Array.isArray(p.inventory.armor)) p.inventory.armor = ['travelers_garb'];
    if (!Array.isArray(p.inventory.shields)) p.inventory.shields = ['no_shield'];
    if (!p.inventory.craftedCounts) p.inventory.craftedCounts = {};
    if (!p.inventory.craftedAvgValues) p.inventory.craftedAvgValues = {};

    // Collections & Skill Tree Defaults
    p.knownCookingRecipes = Array.isArray(p.knownCookingRecipes) ? p.knownCookingRecipes : [];
    p.knownAlchemyRecipes = Array.isArray(p.knownAlchemyRecipes) ? p.knownAlchemyRecipes : [];
    p.enchantments = p.enchantments || {};
    p.biomeClears = p.biomeClears || {};
    p.barracksRoster = Array.isArray(p.barracksRoster) ? p.barracksRoster : [];
    p.equippedSkills = Array.isArray(p.equippedSkills) ? p.equippedSkills : [];
    p.unlockedSkills = Array.isArray(p.unlockedSkills) && p.unlockedSkills.length > 0 ? p.unlockedSkills : ['the_root'];
    p.skillToggles = p.skillToggles || {};
    p.skillLoadouts = Array.isArray(p.skillLoadouts) ? p.skillLoadouts : [];
    p.pinnedPassives = Array.isArray(p.pinnedPassives) ? p.pinnedPassives : [];
    p.slainMonsters = p.slainMonsters || {};
    p.bestiaryResearch = p.bestiaryResearch || {};
    p.bestiaryVariants = p.bestiaryVariants || {};
    p.bestiaryMasteryClaimed = p.bestiaryMasteryClaimed || {};

    // Retroactive one-time Bestiary RP migration for existing saves
    if (!p._bestiaryMigrated && typeof BESTIARY_DATA !== 'undefined') {
        for (const speciesKey in BESTIARY_DATA) {
            const kills = p.slainMonsters[speciesKey] || 0;
            if (kills > 0 && !p.bestiaryResearch[speciesKey]) {
                if (typeof isBestiaryBossSpecies === 'function' && isBestiaryBossSpecies(speciesKey)) {
                    p.bestiaryResearch[speciesKey] = kills;
                } else {
                    const legacyBonus = p.legacyQuestProgress?.[speciesKey] ? 15 : 0;
                    p.bestiaryResearch[speciesKey] = Math.max(1, Math.floor(kills * 2.5) + legacyBonus);
                }
            }
        }
        p._bestiaryMigrated = true;
    }

    p.statusEffects = p.statusEffects || {};
    p.foodBuffs = p.foodBuffs || {};
    p.legacyQuestProgress = p.legacyQuestProgress || {};
    p.questsTakenToday = Array.isArray(p.questsTakenToday) ? p.questsTakenToday : [];

    // Retroactive Level & Key Unlocks
    if (!p.unlocks) p.unlocks = {};
    const u = p.unlocks;
    if (p.level >= 5) { u.houseAvailable = true; u.blackMarket = true; }
    if (p.level >= 8) { u.barracks = true; }
    if (p.level >= 10) { u.arcaneCasino = true; }
    if (p.level >= 100) { u.dungeons = true; }
    if (p.inventory.items['blacksmith_key']) u.blacksmith = true;
    if (p.inventory.items['tower_key']) u.sageTower = true;

    // Roguelike Casino State Defaults
    if (!p.roguelikeBlackjackState) {
        p.roguelikeBlackjackState = {
            runActive: false,
            buyIn: 500,
            currentAnteIndex: 0,
            currentVingtUnIndex: 0,
            currentCrookards: 0,
            passiveModifiers: [],
            consumables: [],
            patronSkills: [],
            runUpgrades: {
                passiveSlots: 5,
                consumableSlots: 2,
                handSize: 5,
                baseShopRerollCost: 2,
                shopRerollCost: 2,
                bonusHandsPerVingtUn: 0,
                bonusRerollsPerVingtUn: 0,
                baseMultiplier: 0,
                rerollsToHands: false
            },
            currentChips: 0,
            currentHandsLeft: 0,
            currentRerollsLeft: 0,
            vingtUnBustSafety: true,
            deck: [],
            playerHand: [],
            dealerHand: [],
            sharedPool: [],
            lastScore: 0,
            gamePhase: 'buy_in',
            statusMessage: '',
            shopStock: [],
            masterDeckList: [],
            discardPile: [],
            shopLockedSlots: [],
            shopLockCost: 2,
            deckAbilities: {},
            cardEnhancements: {},
            cardPairs: [],
            purchasedArcana: [],
            conjurePackDisplay: { packKey: null, cards: [], chosenIndices: [] },
            highestAnteCleared: 0
        };
    } else {
        const rl = p.roguelikeBlackjackState;
        if (rl.highestAnteCleared === undefined) rl.highestAnteCleared = rl.currentAnteIndex || 0;
        if (!Array.isArray(rl.masterDeckList)) rl.masterDeckList = [];
        if (!Array.isArray(rl.discardPile)) rl.discardPile = [];
        if (!Array.isArray(rl.purchasedArcana)) rl.purchasedArcana = [];
        if (!Array.isArray(rl.shopLockedSlots)) rl.shopLockedSlots = [];
        if (!rl.deckAbilities) rl.deckAbilities = {};
        if (!rl.cardEnhancements) rl.cardEnhancements = {};
        if (!Array.isArray(rl.cardPairs)) rl.cardPairs = [];
        if (!rl.runUpgrades) rl.runUpgrades = {};
        if (rl.runUpgrades.baseShopRerollCost === undefined) rl.runUpgrades.baseShopRerollCost = 2;
        if (rl.runUpgrades.rerollsToHands === undefined) rl.runUpgrades.rerollsToHands = false;
    }
}

/**
 * Loads a character save from localStorage ('local') or Firestore (docId)
 * and rehydrates all class instances, equipment references, and timers.
 */
async function loadGameFromKey(docId, isImport = false) {
    if (isLoadingGame) return;
    isLoadingGame = true;

    console.log(`Loading Game: ${docId}`);
    let parsedData = null;

    try {
        if (docId === 'local') {
            const localSave = localStorage.getItem('rpgSaveData_local');
            if (!localSave) throw new Error("No local save found.");
            parsedData = JSON.parse(localSave);
        } else {
            if (!db || !userId) throw new Error("Database connection missing.");
            const doc = await db.collection(`artifacts/${appId}/users/${userId}/characters`).doc(docId).get();
            if (!doc.exists) throw new Error("Save file missing.");
            parsedData = doc.data();
        }
    } catch (e) {
        isLoadingGame = false;
        notifyUserError("Load Error", e.message || "Could not load save file.");
        sessionStorage.removeItem('activeSaveKey');
        window.location.hash = 'menu';
        return;
    }

    if (!parsedData) {
        isLoadingGame = false;
        notifyUserError("Load Error", "Failed to parse save data.");
        window.location.hash = 'menu';
        return;
    }

    try {
        // Rehydrate Player Instance
        player = new Player("Loading...", parsedData.race || "Human");
        player.seed = parsedData.seed || Math.floor(Math.random() * 1000000);

        // Rehydrate NPC Ally Instance (if present)
        if (parsedData.npcAlly) {
            const ad = parsedData.npcAlly;
            const newAlly = new NpcAlly(ad.name, ad._classKey, ad.raceKey, ad.level || 1, ad.backgroundKey, ad.background);
            Object.assign(newAlly, ad);
            newAlly.updateAbilityReferences();

            newAlly.inventory = newAlly.inventory || { items: {}, size: 10, stack: 10 };
            newAlly.equipmentOrder = Array.isArray(newAlly.equipmentOrder) ? newAlly.equipmentOrder : [];
            newAlly.isResting = Boolean(newAlly.isResting);
            newAlly.enchantments = newAlly.enchantments || {};
            newAlly.statusEffects = newAlly.statusEffects || {};
            newAlly.foodBuffs = newAlly.foodBuffs || {};

            const allyWepKey = ad.equippedWeaponKey || findKeyByInstance(WEAPONS, ad.equippedWeapon);
            const allyCatKey = ad.equippedCatalystKey || findKeyByInstance(CATALYSTS, ad.equippedCatalyst);
            const allyArmKey = ad.equippedArmorKey || findKeyByInstance(ARMOR, ad.equippedArmor);
            const allyShdKey = ad.equippedShieldKey || findKeyByInstance(SHIELDS, ad.equippedShield);

            newAlly.equippedWeapon = WEAPONS[allyWepKey] || WEAPONS['fists'];
            newAlly.equippedCatalyst = CATALYSTS[allyCatKey] || CATALYSTS['no_catalyst'];
            newAlly.equippedArmor = ARMOR[allyArmKey] || ARMOR['travelers_garb'];
            newAlly.equippedShield = SHIELDS[allyShdKey] || SHIELDS['no_shield'];

            parsedData.npcAlly = newAlly;
        }

        Object.assign(player, parsedData);
        if (docId !== 'local') player.firestoreId = docId;

        // Restore World/Expedition State
        gameState.currentMap = parsedData.currentMap || null;
        gameState.currentNodeId = parsedData.currentNodeId || null;
        gameState.currentBiome = parsedData.currentBiome || null;
        gameState.isDungeon = false;
        gameState.currentDungeon = null;
        gameState.dungeonFloor = 0;
        const lastView = parsedData.lastView || 'town';

        // Run Migrations & Defaults
        migrateLoadedPlayerData(player);

        // Legacy Character Completeness Checks
        if (!player.race) {
            isLoadingGame = false;
            if (typeof renderRaceSelectionForOldSave === 'function') {
                renderRaceSelectionForOldSave(player, docId, isImport);
                return;
            }
            player.race = 'Human';
        }
        if (!player.class || !player.backgroundKey) {
            isLoadingGame = false;
            if (typeof renderClassBackgroundSelectionForOldSave === 'function') {
                renderClassBackgroundSelectionForOldSave(player, docId, isImport);
                return;
            }
            player.class = player.class || CLASSES['fighter'].name;
            player._classKey = player._classKey || 'fighter';
            player.backgroundKey = player.backgroundKey || 'wretch';
            player.background = player.background || BACKGROUNDS['wretch'].name;
        }

        if (!player._classKey && player.class) {
            player._classKey = findClassKeyByName_local(player.class);
        }

        // Recalculate Progression & Derived Stats
        player.updateAbilityReferences();
        if (player.totalXp === undefined) {
            let estXp = 0;
            for (let i = 1; i < player.level; i++) {
                estXp += player.calculateXpToNextLevel(i);
            }
            player.totalXp = estXp + (player.xp || 0);
        }
        player.recalculateLevelFromTotalXp();
        player.recalculateGrowthBonuses();
        if (typeof player.recalculateSkillPoints === 'function') player.recalculateSkillPoints();
        if (typeof player.checkSkillMigration === 'function') player.checkSkillMigration();

        player.hp = Math.min(player.hp, player.maxHp);
        player.mp = Math.min(player.mp, player.maxMp);

        // Sync Ally Stats
        if (player.npcAlly) {
            player.npcAlly.calculateStats(player.level);
            player.npcAlly.hp = Math.min(player.npcAlly.hp, player.npcAlly.maxHp);
        }

        // Restore Player Equipment Objects (with fallback to embedded object names for legacy exports)
        const wepKey = parsedData.equippedWeaponKey || findKeyByInstance(WEAPONS, parsedData.equippedWeapon);
        const catKey = parsedData.equippedCatalystKey || findKeyByInstance(CATALYSTS, parsedData.equippedCatalyst);
        const armKey = parsedData.equippedArmorKey || findKeyByInstance(ARMOR, parsedData.equippedArmor);
        const shdKey = parsedData.equippedShieldKey || findKeyByInstance(SHIELDS, parsedData.equippedShield);

        player.equippedWeapon = WEAPONS[wepKey] || WEAPONS['fists'];
        player.equippedCatalyst = CATALYSTS[catKey] || CATALYSTS['no_catalyst'];
        player.equippedArmor = ARMOR[armKey] || ARMOR['travelers_garb'];
        player.equippedShield = SHIELDS[shdKey] || SHIELDS['no_shield'];

        // Enter Game View & Start Background Loops
        document.body.classList.add('in-game');
        startGameIntervals();

        const isNewGame = sessionStorage.getItem('isNewGame') === 'true';
        addToLog(isNewGame ? `Welcome to Cocytus, ${player.name}!` : `Welcome back, ${player.name}!`);
        if (isNewGame) sessionStorage.removeItem('isNewGame');

        requestAnimationFrame(() => {
            updateRealTimePalette();
            updateStatsView();

            if (isNewGame && isTutorialEnabled) {
                setTimeout(() => startTutorialSequence('main_game_screen'), 500);
            } else if (player.statPoints > 0) {
                setTimeout(() => renderCharacterSheet(true), 1500);
            } else {
                routeToSavedView(lastView);
            }
        });
    } catch (err) {
        console.error("Error hydrating save:", err);
        notifyUserError("Load Failed", "The save file could not be loaded cleanly.");
        window.location.hash = 'menu';
    } finally {
        isLoadingGame = false;
    }
}

async function deleteSave(docId) {
    if (docId === 'local') {
        localStorage.removeItem('rpgSaveData_local');
        addToLog("Guest save deleted.", "text-yellow-400");
    } else if (db && userId) {
        try {
            await db.collection(`artifacts/${appId}/users/${userId}/characters`).doc(docId).delete();
            addToLog("Cloud save deleted.", "text-yellow-400");
            if (sessionStorage.getItem('activeSaveKey') === docId) {
                sessionStorage.removeItem('activeSaveKey');
            }
        } catch (e) {
            console.error("Delete Save Error:", e);
        }
    }
    await renderLoadMenu();
    await updateLoadGameButtonVisibility();
}

/**
 * Imports a Base64-encoded save string, persists it, and launches the character.
 */
async function importSave(saveString) {
    try {
        const json = decodeURIComponent(escape(atob(saveString)));
        const data = JSON.parse(json);
        if (!data || !data.name) throw new Error("Invalid character data.");

        delete data.firestoreId;
        player = new Player(data.name, data.race || "Human", data._classKey);
        Object.assign(player, data);

        // Restore equipment instances before saveGame() converts them to keys
        const wepKey = data.equippedWeaponKey || findKeyByInstance(WEAPONS, data.equippedWeapon);
        const catKey = data.equippedCatalystKey || findKeyByInstance(CATALYSTS, data.equippedCatalyst);
        const armKey = data.equippedArmorKey || findKeyByInstance(ARMOR, data.equippedArmor);
        const shdKey = data.equippedShieldKey || findKeyByInstance(SHIELDS, data.equippedShield);

        player.equippedWeapon = WEAPONS[wepKey] || WEAPONS['fists'];
        player.equippedCatalyst = CATALYSTS[catKey] || CATALYSTS['no_catalyst'];
        player.equippedArmor = ARMOR[armKey] || ARMOR['travelers_garb'];
        player.equippedShield = SHIELDS[shdKey] || SHIELDS['no_shield'];

        player.updateAbilityReferences();

        await saveGame(false, true);
        addToLog(`Imported: ${player.name}`, "text-green-400");

        const key = player.firestoreId || 'local';
        player = null;
        launchSaveFromMenu(key);
    } catch (e) {
        console.error("Import Save Error:", e);
        notifyUserError("Import Failed", "The save key is invalid or corrupted.");
    }
}

/**
 * Copies a Base64-encoded save string to the clipboard using execCommand('copy').
 */
async function exportSave() {
    if (!player) return;
    try {
        const serialized = serializePlayerData(player);
        const str = btoa(unescape(encodeURIComponent(JSON.stringify(serialized))));

        const ta = document.createElement("textarea");
        ta.value = str;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);

        addToLog('Save Key copied to clipboard!', 'text-green-400');
    } catch (e) {
        console.error("Export Save Error:", e);
        addToLog('Export failed.', 'text-red-400');
    }
}

// =============================================================================
// SECTION 6: START SCREEN & MENU NAVIGATION
// =============================================================================

async function renderLoadMenu() {
    let html = `
        <div class="w-full text-center">
            <h2 class="font-medieval text-3xl mb-4">Load Character</h2>
            <div class="h-80 overflow-y-auto inventory-scrollbar pr-2 space-y-3">`;

    let hasSaves = false;

    const createSaveHTML = (data, key, isGuest) => {
        const safeName = escapeHtmlText(data.name || 'Unnamed Hero');
        const safeRace = escapeHtmlText(data.race || 'Unknown');
        const safeClass = escapeHtmlText(data.class || 'Adventurer');
        const safeLevel = Number(data.level) || 1;
        const safeKey = escapeHtmlText(key);

        return `
            <div class="p-3 bg-slate-800 ${isGuest ? 'border-l-4 border-yellow-400' : ''} rounded-lg flex justify-between items-center text-left">
                <div>
                    <p class="font-bold text-yellow-300">${safeName} ${isGuest ? '(Guest)' : ''}</p>
                    <p class="text-sm text-gray-400">Lvl ${safeLevel} ${safeRace} ${safeClass}</p>
                </div>
                <div class="flex gap-2">
                    <button type="button" onclick="launchSaveFromMenu('${safeKey}')" class="btn btn-primary text-sm py-1 px-3">Load</button>
                    <button type="button" onclick="deleteSave('${safeKey}')" class="btn btn-action text-sm py-1 px-3">Delete</button>
                </div>
            </div>`;
    };

    const localSave = localStorage.getItem('rpgSaveData_local');
    if (localSave) {
        try {
            html += createSaveHTML(JSON.parse(localSave), 'local', true);
            hasSaves = true;
        } catch (e) {
            console.warn("Corrupted local save skipped in menu:", e);
        }
    }

    if (db && userId) {
        try {
            const snaps = await db.collection(`artifacts/${appId}/users/${userId}/characters`).get();
            if (!snaps.empty) {
                hasSaves = true;
                snaps.forEach(doc => {
                    html += createSaveHTML(doc.data(), doc.id, false);
                });
            }
        } catch (e) {
            console.error("Cloud Load Menu Error:", e);
            html += `<p class="text-red-400">Cloud error.</p>`;
        }
    }

    if (!hasSaves) {
        html += `<p class="text-gray-400">No saves found.</p>`;
    }

    html += `
            </div>
            <div class="text-center mt-4">
                <button type="button" onclick="showStartScreen()" class="btn btn-primary">Back</button>
            </div>
        </div>`;

    $('#start-screen').classList.add('hidden');
    const container = $('#changelog-screen');
    container.innerHTML = html;
    container.classList.remove('hidden');
}

function showStartScreen() {
    clearPendingCloudSave();
    document.body.classList.remove('in-game');
    document.body.className = document.body.className.replace(/\s?view-\S+/g, '');

    [
        '#changelog-screen',
        '#character-creation-screen',
        '#old-save-race-selection-screen',
        '#old-save-class-background-screen',
        '#betty-encounter-popup',
        '#tutorial-box',
        '#mirror-modal'
    ].forEach(selector => {
        const el = $(selector);
        if (el) el.classList.add('hidden');
    });
    if (typeof hideTooltip === 'function') hideTooltip();

    const start = $('#start-screen');
    if (start) start.classList.remove('hidden');

    if (logElement) logElement.innerHTML = '';
    player = null;
    currentEnemies = [];
    sessionStorage.removeItem('activeSaveKey');

    updateLoadGameButtonVisibility();
    cleanupIntervals();
    applyTheme('default');
}

async function updateLoadGameButtonVisibility() {
    const loadBtn = $('#load-game-btn');
    const graveBtn = $('#graveyard-btn');
    if (!loadBtn || !graveBtn) return;

    graveBtn.classList.add('hidden');
    const hasLocal = !!localStorage.getItem('rpgSaveData_local');

    if (!db || !userId) {
        loadBtn.classList.toggle('hidden', !hasLocal);
        return;
    }

    try {
        const snaps = await db.collection(`artifacts/${appId}/users/${userId}/characters`).limit(1).get();
        loadBtn.classList.toggle('hidden', !hasLocal && snaps.empty);

        const graveSnaps = await db.collection(`artifacts/${appId}/public/data/graveyard`).limit(1).get();
        graveBtn.classList.toggle('hidden', graveSnaps.empty);
    } catch (e) {
        console.warn("Could not check cloud saves:", e);
        loadBtn.classList.toggle('hidden', !hasLocal);
    }
}

function handleStartScreenClicks(e) {
    const btn = e.target.closest('button');
    if (!btn) return;

    switch (btn.id) {
        case 'google-signin-btn':
            signInWithGoogle();
            break;
        case 'anonymous-signin-btn':
            signInAnonymously();
            break;
        case 'start-game-btn':
            renderCharacterCreation();
            break;
        case 'load-game-btn':
            renderLoadMenu();
            break;
        case 'sign-out-btn':
            signOutUser();
            break;
        case 'graveyard-btn':
            renderGraveyard();
            break;
        case 'changelog-btn':
            renderChangelog();
            break;
        case 'import-save-btn': {
            const val = $('#import-save-input')?.value.trim();
            if (val) {
                importSave(val);
            } else {
                notifyUserError("Import Save", "Please paste a Save Key first.");
            }
            break;
        }
        default:
            break;
    }
}

// =============================================================================
// SECTION 7: GLOBAL EVENT LISTENERS & BOOTSTRAP
// =============================================================================

function setupEventListeners() {
    // UI Button Audio Hooks
    document.body.addEventListener('mousedown', (e) => {
        if (e.target.closest('.btn') && typeof playSound === 'function') playSound('click');
    });
    document.body.addEventListener('mouseenter', (e) => {
        if (e.target.closest('.btn') && typeof playSound === 'function') playSound('hover');
    }, true);

    const startScreen = $('#start-screen');
    if (startScreen) {
        startScreen.addEventListener('click', handleStartScreenClicks);
    }

    const tutorialToggle = $('#tutorial-toggle');
    if (tutorialToggle) {
        tutorialToggle.addEventListener('change', () => {
            isTutorialEnabled = tutorialToggle.checked;
            localStorage.setItem('rpgTutorialEnabled', isTutorialEnabled);
        });
    }

    // Secret Dev Mode Trigger #1: Konami Code
    const konami = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright'];
    let kIdx = 0;

    // Secret Dev Mode Trigger #2: Typed Sequence ("mydebug")
    const debugSeq = ['m', 'y', 'd', 'e', 'b', 'u', 'g'];
    let dIdx = 0;

    document.addEventListener('keydown', (e) => {
        const key = e.key.toLowerCase();

        // Konami Sequence
        if (key === konami[kIdx]) {
            kIdx++;
            if (kIdx === konami.length) {
                e.preventDefault();
                toggleDebug();
                kIdx = 0;
                addToLog("Dev Mode Active.", "text-purple-400");
            }
        } else {
            kIdx = (key === konami[0]) ? 1 : 0;
        }

        // Ignore typed letter sequences while focused inside form fields
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
            return;
        }

        // "mydebug" Sequence (fixed restart check to match debugSeq[0] = 'm')
        if (key === debugSeq[dIdx]) {
            dIdx++;
            if (dIdx === debugSeq.length) {
                e.preventDefault();
                toggleDebug();
                dIdx = 0;
                addToLog("Dev Mode Active.", "text-purple-400");
            }
        } else {
            dIdx = (key === debugSeq[0]) ? 1 : 0;
        }
    });

    // Secret Dev Mode Trigger #3: Mobile 4-Corner Tap (TL -> TR -> BL -> BR)
    const corners = ['tl', 'tr', 'bl', 'br'];
    let cIdx = 0;
    const cornerSize = 100;

    document.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) {
            cIdx = 0;
            return;
        }
        const t = e.touches[0];
        const w = window.innerWidth;
        const h = window.innerHeight;
        let hit = '';

        if (t.clientY < cornerSize) {
            hit = t.clientX < cornerSize ? 'tl' : (t.clientX > w - cornerSize ? 'tr' : '');
        } else if (t.clientY > h - cornerSize) {
            hit = t.clientX < cornerSize ? 'bl' : (t.clientX > w - cornerSize ? 'br' : '');
        }

        if (hit === corners[cIdx]) {
            cIdx++;
            if (cIdx === corners.length) {
                e.preventDefault();
                toggleDebug();
                cIdx = 0;
                addToLog("Dev Mode Active (Mobile).", "text-purple-400");
            }
        } else {
            cIdx = (hit === corners[0]) ? 1 : 0;
        }
    }, { passive: false });
}

window.addEventListener('load', async () => {
    // initUIElements() also initializes setupSkillTreeDoubleTap()
    initUIElements();
    await initFirebase();

    window.addEventListener('hashchange', handleRouteChange);

    const savedTut = localStorage.getItem('rpgTutorialEnabled');
    isTutorialEnabled = savedTut !== 'false';
    const toggle = $('#tutorial-toggle');
    if (toggle) toggle.checked = isTutorialEnabled;

    setupEventListeners();

    document.addEventListener('mousemove', resetActivityTimer, { passive: true });
    document.addEventListener('keydown', resetActivityTimer, { passive: true });
    document.addEventListener('mousedown', resetActivityTimer, { passive: true });
});