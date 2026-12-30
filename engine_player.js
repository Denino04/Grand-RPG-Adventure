// engine_player.js
// Part 2 of 4 of the split Engine:
// Base Entity class, Player class (stats, skill tree, equipment, defense/reaction
// pipeline, leveling), Artificer Drone class, and NpcAlly class + dialogue helpers.

// =============================================================================
// SECTION 1: BASE ENTITY
// =============================================================================

class Entity {
    constructor(name) {
        this.name = name;
        this.statusEffects = {};
    }
    isAlive() {
        return this.hp > 0;
    }
}

// =============================================================================
// SECTION 2: PLAYER CLASS
// =============================================================================

class Player extends Entity {
    constructor(name, raceKey, classKey = null) {
        super(name);
        this.x = 0;
        this.y = 0;

        // Identity & Progression
        this.level = 1;
        this.xp = 0;
        this.xpMultiplier = 1;
        this.totalXp = 0;
        this.xpToNextLevel = this.calculateXpToNextLevel();
        this.gold = 100;
        this.statPoints = 0;
        this.gender = 'Neutral';
        this.race = raceKey || 'Human';
        this.class = '';
        this._classKey = classKey;
        this.background = '';
        this.backgroundKey = '';
        this.difficulty = 'hardcore';
        this.elementalAffinity = null;

        // World, Companion & Housing State
        this.biomeClears = {};
        this.npcAlly = null;
        this.enchantments = {};
        this.encountersSinceLastPay = 0;
        this.house = {
            owned: false,
            storage: { items: {}, weapons: [], armor: [], shields: [], catalysts: [], lures: {} },
            storageTier: 0,
            gardenTier: 0,
            kitchenTier: 0,
            alchemyTier: 0,
            trainingTier: 0,
            garden: [],
            treePlots: []
        };
        this.dialogueFlags = {};
        this.bettyQuestState = 'not_started';
        this.knownCookingRecipes = [];
        this.knownAlchemyRecipes = [];
        this.barracksRoster = [];
        this.killsSinceLevel4 = 0;
        this.killsSinceLevel7 = 0;
        this.slainMonsters = {};
        this.bestiaryResearch = {};
        this.bestiaryVariants = {};
        this.bestiaryMasteryClaimed = {};
        this.unlocks = {
            blacksmith: false,
            sageTower: false,
            houseAvailable: false,
            blackMarket: false,
            enchanter: false,
            witchCoven: false,
            barracks: false,
            arcaneCasino: false,
            hasBlacksmithKey: false,
            hasTowerKey: false,
            roguelikeCardGame: false,
            dungeons: false
        };

        // Casino State
        this.lastCasinoBet = 10;
        this.lastCasinoAnte = 10;
        this.roguelikeBlackjackState = {
            runActive: false,
            buyIn: 500,
            highestAnteCleared: 0,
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
            conjurePackDisplay: { packKey: null, cards: [], chosenIndices: [] }
        };

        // Skill Tree & Combat Counters
        this.skillPoints = 0;
        this.masteryPoints = 0;
        this.unlockedSkills = ['the_root'];
        this.equippedSkills = [];
        this.skillLoadouts = [];
        this.skillToggles = {};
        this.combatTags = {};
        this.tilesMovedThisTurn = 0;
        this.woodcutterStacks = 0;
        this.lastTargetId = null;
        this.skillDescriptionMode = 'detailed';

        // Base Attributes from Race
        const raceStats = RACES[this.race] || RACES['Human'];
        this.vigor = raceStats.Vigor;
        this.focus = raceStats.Focus;
        this.stamina = raceStats.Stamina;
        this.strength = raceStats.Strength;
        this.intelligence = raceStats.Intelligence;
        this.luck = raceStats.Luck;

        // Allocated Level-Up Stat Points
        this.bonusVigor = 0;
        this.bonusFocus = 0;
        this.bonusStamina = 0;
        this.bonusStrength = 0;
        this.bonusIntelligence = 0;
        this.bonusLuck = 0;

        // Derived Background Growth Bonuses
        this.bonusHp = 0;
        this.bonusMp = 0;
        this.bonusPhysicalDefense = 0;
        this.bonusMagicalDefense = 0;
        this.bonusPhysicalDamage = 0;
        this.bonusMagicalDamage = 0;
        this.bonusEvasion = 0;
        this.bonusCritChance = 0;

        // Racial & Class Abilities
        this.racialPassive = (chance) => chance;
        this.signatureAbilityData = null;
        this.signatureAbilityUsed = false;
        this.signatureAbilityToggleActive = false;
        this.activeModeIndex = -1;

        // Gear, Buffs & Inventory
        this.foodBuffs = {};
        this.firestoreId = null;
        this.seed = null;
        this.playerTier = 1;
        this.specialWeaponStates = {};
        this.blackMarketStock = { seasonal: [] };

        this.equippedWeapon = WEAPONS['fists'];
        this.equippedCatalyst = CATALYSTS['no_catalyst'];
        this.equippedArmor = ARMOR['travelers_garb'];
        this.equippedShield = SHIELDS['no_shield'];
        this.equippedLure = 'no_lure';

        this.weaponElement = 'none';
        this.armorElement = 'none';
        this.shieldElement = 'none';
        this.equipmentOrder = [];

        this.inventory = {
            items: { 'health_potion': 3, 'mana_potion': 1 },
            weapons: ['fists'],
            catalysts: ['no_catalyst'],
            armor: ['travelers_garb'],
            shields: ['no_shield'],
            lures: {},
            craftedCounts: {},
            craftedAvgValues: {}
        };
        this.spells = {};
        this.activeQuest = null;
        this.questProgress = 0;
        this.legacyQuestProgress = {};
        this.questsTakenToday = [];
        this.biomeOrder = [];
        this.biomeUnlockLevels = {};

        // Initialize Vitals from Derived Getters
        this.hp = this.maxHp;
        this.mp = this.maxMp;
    }

    // -------------------------------------------------------------------------
    // SKILL TREE, REQUIREMENTS & LOADOUTS
    // -------------------------------------------------------------------------

    checkRequirements(skillId) {
        const result = checkSkillRequirements(skillId, this);
        if (!result.allowed) {
            if (typeof addToLog === 'function') {
                addToLog(`Requirement not met: ${result.required}`, "text-red-400");
            }
            return false;
        }
        return true;
    }

    /**
     * Checks ownership only (ignores currently equipped gear). Safe for UI & unlocking.
     */
    hasSkill(skillId) {
        return this.unlockedSkills.includes(skillId) ||
            (Array.isArray(this.equippedSkills) && this.equippedSkills.includes(skillId));
    }

    /**
     * Checks whether a skill is both owned AND compatible with currently equipped gear/element.
     */
    isSkillActive(skillId) {
        if (!this.hasSkill(skillId)) return false;
        if (typeof SKILL_TREE === 'undefined' || !SKILL_TREE[skillId]) return true;

        const skill = SKILL_TREE[skillId];
        const weapon = this.equippedWeapon || { class: 'Unarmed', element: 'none' };
        const armor = this.equippedArmor || { key: 'travelers_garb', name: 'naked', element: 'none' };
        const shield = this.equippedShield || { element: 'none' };

        const isArmorOrShieldSkill = Boolean(
            skill.armorReq ||
            ['shield_bash', 'buckler_toss'].includes(skill.effect?.action) ||
            ['lockdown', 'mana_steel_aura'].includes(skill.effect?.toggle)
        );

        // 1. Branch weapon family check (exempts armor defense passives and shield arts)
        if (!isArmorOrShieldSkill) {
            if (skill.branch === 'Strength' || skill.branch === 'Might') {
                if (!STR_WEAPONS_CHECK.includes(weapon.class)) return false;
            }
            if (skill.branch === 'Dexterity' || skill.branch === 'Finesse') {
                if (!DEX_WEAPONS_CHECK.includes(weapon.class)) return false;
            }
        }

        // 2. Specific weapon class requirement
        if (skill.weaponReq && weapon.class !== skill.weaponReq) return false;

        // 3. Armor weight requirement
        if (skill.armorReq) {
            const armorKey = armor.key || findKeyByInstance(ARMOR, armor) || 'travelers_garb';
            const currentType = ARMOR_TYPES[armorKey] || (armor.metallic ? 'Heavy' : 'Light');
            if (currentType !== skill.armorReq) return false;
        }

        // 4. Elemental attunement requirement
        if (skill.elementReq && skill.elementReq !== 'none') {
            const req = skill.elementReq;
            const activeElements = [];

            if (this.weaponElement) activeElements.push(this.weaponElement);
            if (weapon.element) activeElements.push(weapon.element);
            if (weapon.damageType && weapon.damageType !== 'physical') activeElements.push(weapon.damageType);
            if (this.armorElement) activeElements.push(this.armorElement);
            if (this.shieldElement) activeElements.push(this.shieldElement);
            if (armor.element) activeElements.push(armor.element);
            if (shield.element) activeElements.push(shield.element);

            const elementalList = ['fire', 'water', 'earth', 'wind', 'lightning', 'nature', 'light', 'void'];
            const hasMatch = req === 'elemental'
                ? activeElements.some(el => elementalList.includes(el) || el === 'all')
                : (activeElements.includes(req) || activeElements.includes('all'));

            if (!hasMatch) return false;
        }

        return true;
    }

    /**
     * Checks whether the player owns the Tier 5 Bestiary Mastery Keepsake for `speciesKey`.
     */
    hasBestiaryMastery(speciesKey) {
        if (!speciesKey || typeof BESTIARY_DATA === 'undefined') return false;
        const relicKey = BESTIARY_DATA[speciesKey]?.relicKey;
        if (relicKey && (this.inventory?.items?.[relicKey] || 0) > 0) return true;
        return Boolean(this.bestiaryMasteryClaimed?.[speciesKey]);
    }

    /**
     * Returns the passive Tier 5 Mastery bonus (+5% mobs / +10% bosses) for `speciesKey`.
     */
    getBestiaryMasteryBonus(speciesKey) {
        if (!this.hasBestiaryMastery(speciesKey) || typeof BESTIARY_CONFIG === 'undefined') {
            return { damage: 0, loot: 0, gold: 0 };
        }
        return isBestiaryBossSpecies(speciesKey)
            ? BESTIARY_CONFIG.masteryBonus.boss
            : BESTIARY_CONFIG.masteryBonus.mob;
    }

    /**
     * Checks if a skill node can be purchased.
     * Fixed: checks ownership via hasSkill() instead of gear-dependent isSkillActive().
     */
    canUnlockSkill(skillId) {
        if (this.hasSkill(skillId)) return false;

        const node = SKILL_TREE[skillId];
        if (!node) return false;

        if (node.costType === 'mastery') {
            if ((this.masteryPoints || 0) <= 0) return false;
        } else {
            if ((this.skillPoints || 0) <= 0) return false;
        }

        if (node.exclusiveWith && this.hasSkill(node.exclusiveWith)) return false;
        if (!node.parents || node.parents.length === 0) return true;

        return node.parents.every(parentId => this.hasSkill(parentId));
    }

    unlockSkill(skillId) {
        if (!this.canUnlockSkill(skillId)) return;

        const node = SKILL_TREE[skillId];
        if (node.costType === 'mastery') {
            this.masteryPoints--;
            addToLog(`Mastered Art: <span class="font-bold text-purple-400">${node.name}</span>`, 'text-purple-300');
        } else {
            this.skillPoints--;
            addToLog(`Learned Skill: <span class="font-bold text-yellow-300">${node.name}</span>`, 'text-yellow-300');
        }

        this.unlockedSkills.push(skillId);
        if (gameState.currentView === 'skill_tree' && typeof renderSkillTree === 'function') {
            renderSkillTree();
        }
    }

    isSkillEquipped(skillId) {
        if (!Array.isArray(this.equippedSkills)) this.equippedSkills = [];
        return this.equippedSkills.includes(skillId);
    }

    get maxSkillCapacity() {
        let capacity = 8;
        if (this.isSkillActive('magnates_ledger')) capacity += 2;
        if (this.isSkillActive('grandmasters_touch')) capacity += 2;
        if (this.isSkillActive('verdant_transmutation')) capacity += 2;
        return capacity;
    }

    equipSkill(skillId) {
        if (!Array.isArray(this.equippedSkills)) this.equippedSkills = [];
        if (this.isSkillEquipped(skillId)) return;

        if (this.equippedSkills.length >= this.maxSkillCapacity) {
            addToLog(`Skill Loadout full (Max ${this.maxSkillCapacity}). Unequip something first.`, "text-red-400");
            return;
        }
        this.equippedSkills.push(skillId);
    }

    unequipSkill(skillId) {
        const index = this.equippedSkills.indexOf(skillId);
        if (index === -1) return;

        this.equippedSkills.splice(index, 1);

        if (typeof SKILL_TREE !== 'undefined') {
            const node = SKILL_TREE[skillId];
            if (node?.type === 'toggle' && node.effect?.toggle) {
                const toggleKey = node.effect.toggle;
                if (this.skillToggles[toggleKey]) {
                    this.skillToggles[toggleKey] = false;
                    if (typeof addToLog === 'function') {
                        addToLog(`${node.name} deactivated (Unequipped).`, "text-yellow-300");
                    }
                }
            }
        }
    }

    toggleSkillEquip(skillId) {
        if (this.isSkillEquipped(skillId)) this.unequipSkill(skillId);
        else this.equipSkill(skillId);
    }

    unequipAllSkills() {
        if (!this.equippedSkills || this.equippedSkills.length === 0) return;

        let deactivatedCount = 0;
        this.equippedSkills.forEach(skillId => {
            const node = typeof SKILL_TREE !== 'undefined' ? SKILL_TREE[skillId] : null;
            if (node?.type === 'toggle' && node.effect?.toggle && this.skillToggles[node.effect.toggle]) {
                this.skillToggles[node.effect.toggle] = false;
                deactivatedCount++;
            }
        });

        this.equippedSkills = [];
        if (typeof addToLog === 'function') {
            let msg = "Skill loadout cleared.";
            if (deactivatedCount > 0) msg += ` (${deactivatedCount} active stances deactivated)`;
            addToLog(msg, "text-yellow-300");
        }
    }

    /**
     * One-time auto-equip migration for legacy saves upgrading to the Loadout system.
     */
    checkSkillMigration() {
        if (this.hasMigratedSkills) return;
        if (!Array.isArray(this.equippedSkills)) this.equippedSkills = [];

        if (this.equippedSkills.length === 0 && this.unlockedSkills.length > 0 && typeof SKILL_TREE !== 'undefined') {
            this.unlockedSkills.forEach(id => {
                const skill = SKILL_TREE[id];
                if (skill && (skill.type === 'active' || skill.type === 'toggle')) {
                    if (this.equippedSkills.length < this.maxSkillCapacity) {
                        this.equippedSkills.push(id);
                    }
                }
            });
        }
        this.hasMigratedSkills = true;
    }

    getSpentSkillPoints() {
        if (typeof SKILL_TREE === 'undefined') return 0;
        let spent = 0;
        this.unlockedSkills.forEach(id => {
            const skill = SKILL_TREE[id];
            if (skill && skill.costType !== 'mastery') spent += (skill.cost || 1);
        });
        return spent;
    }

    getMaxLoadoutSlots() {
        return 4;
    }

    saveLoadout(slotIndex) {
        if (slotIndex < 0 || slotIndex >= this.getMaxLoadoutSlots()) return false;
        const currentName = this.skillLoadouts[slotIndex]?.name || `Loadout ${slotIndex + 1}`;
        while (this.skillLoadouts.length <= slotIndex) this.skillLoadouts.push(null);

        this.skillLoadouts[slotIndex] = {
            name: currentName,
            timestamp: Date.now(),
            skills: [...this.equippedSkills]
        };
        return true;
    }

    renameLoadout(slotIndex, newName) {
        if (!this.skillLoadouts[slotIndex]) return false;
        this.skillLoadouts[slotIndex].name = newName.trim().substring(0, 20);
        return true;
    }

    loadLoadout(slotIndex) {
        if (!this.skillLoadouts[slotIndex]) return false;

        const validSkills = this.skillLoadouts[slotIndex].skills.filter(id => this.hasSkill(id));
        if (validSkills.length > this.maxSkillCapacity) {
            this.equippedSkills = validSkills.slice(0, this.maxSkillCapacity);
            if (typeof addToLog === 'function') addToLog("Loadout truncated to fit current capacity.", "text-yellow-300");
        } else {
            this.equippedSkills = validSkills;
        }

        // Turn off toggles that are no longer equipped or incompatible
        for (const toggleKey in this.skillToggles) {
            if (!this.skillToggles[toggleKey]) continue;
            const ownerId = this.unlockedSkills.find(id => SKILL_TREE[id]?.effect?.toggle === toggleKey);
            if (ownerId && !this.isSkillEquipped(ownerId)) {
                this.skillToggles[toggleKey] = false;
            }
        }
        this.validateWeaponToggles();
        return true;
    }

    // -------------------------------------------------------------------------
    // ABILITIES & PROBABILITY ENGINE
    // -------------------------------------------------------------------------

    updateAbilityReferences() {
        const classData = this._classKey ? CLASSES[this._classKey] : null;
        this.signatureAbilityData = classData ? classData.signatureAbility : null;
        this.racialPassive = RACES[this.race]?.passive?.applyEffect || ((chance) => chance);
    }

    applyRacialPassive(baseChance) {
        if (this.race === 'Human' && typeof this.racialPassive === 'function') {
            return this.racialPassive(baseChance, this.level);
        }
        return baseChance;
    }

    /**
     * Centralized probability roller applying Dragonborn penalty, Human bonus,
     * Hammer/Dagger passives, and Halfling second-chance rerolls.
     */
    rollForEffect(baseChance, debugPurpose = "Unknown Effect") {
        if (logChanceCalculations) {
            addToLog(`DEBUG (Chance) [${debugPurpose}]: Base = ${(baseChance * 100).toFixed(1)}%`, 'text-gray-500');
        }
        if (baseChance <= 0) return false;
        if (baseChance >= 1) return true;

        let modifiedChance = baseChance;

        if (this.skillToggles?.['mountain_magic_arts'] && this.equippedWeapon?.class === 'Hammer') {
            modifiedChance *= 2.0;
        }
        if (this.isSkillActive('bloodcarver_dagger') && this.equippedWeapon?.class === 'Dagger') {
            if (/Poison|Bleed|Paralyze|Toxic/i.test(debugPurpose)) {
                modifiedChance *= 1.5;
            }
        }
        if (this.race === 'Dragonborn') {
            modifiedChance *= (this.level >= 20 ? 0.25 : 0.5);
        }
        if (this.race === 'Human' && typeof this.racialPassive === 'function') {
            modifiedChance = this.applyRacialPassive(modifiedChance);
        }

        const roll = Math.random();
        if (logChanceCalculations) {
            addToLog(`DEBUG (Chance) [${debugPurpose}]: Rolled ${roll.toFixed(3)} vs ${(modifiedChance * 100).toFixed(1)}%`, 'text-gray-500');
        }
        if (roll < modifiedChance) return true;

        // Halfling Failed Successfully reroll
        if (this.race === 'Halfling') {
            const rerollChance = this.level >= 20 ? (1 / 6) : 0.10;
            if (Math.random() < rerollChance && Math.random() < modifiedChance) {
                addToLog("Your uncanny luck grants you a second chance... and it succeeds!", "text-green-300");
                return true;
            }
        }

        return false;
    }

    // -------------------------------------------------------------------------
    // DERIVED STATS & MOVEMENT SPEED
    // -------------------------------------------------------------------------

    get totalVigor() { return (this.vigor || 0) + (this.bonusVigor || 0); }
    get totalFocus() { return (this.focus || 0) + (this.bonusFocus || 0); }
    get totalStamina() { return (this.stamina || 0) + (this.bonusStamina || 0); }
    get totalStrength() { return (this.strength || 0) + (this.bonusStrength || 0); }
    get totalIntelligence() { return (this.intelligence || 0) + (this.bonusIntelligence || 0); }
    get totalLuck() { return (this.luck || 0) + (this.bonusLuck || 0); }

    get maxHp() {
        let finalHp = (this.totalVigor * 5) + this.bonusHp;
        if (this.foodBuffs?.max_hp) finalHp *= this.foodBuffs.max_hp.value;
        return Math.floor(finalHp);
    }

    get maxMp() {
        let finalMp = (this.totalFocus * 5) + this.bonusMp;
        if (this.foodBuffs?.max_mp) finalMp *= this.foodBuffs.max_mp.value;
        return Math.floor(finalMp);
    }

    get physicalDefense() {
        return Math.floor((this.totalStamina + this.totalVigor) / 2) + this.bonusPhysicalDefense;
    }

    get magicalDefense() {
        return Math.floor((this.totalStamina + this.totalFocus) / 2) + this.bonusMagicalDefense;
    }

    get physicalDamageBonus() {
        return this.totalStrength + this.bonusPhysicalDamage;
    }

    get magicalDamageBonus() {
        return this.totalIntelligence + this.bonusMagicalDamage;
    }

    get critChance() {
        return Math.min(0.3, ((this.totalLuck * 0.5) / 100) + this.bonusCritChance);
    }

    get evasionChance() {
        return Math.min(0.2, ((this.totalLuck * 0.5) / 100) + this.bonusEvasion);
    }

    get resistanceChance() {
        let baseResist = Math.min(0.5, this.totalLuck / 100);
        if (this.skillToggles?.['mana_steel_aura']) baseResist += 0.50;
        if (this.race === 'Clankers') {
            baseResist = Math.min(0.80, baseResist * (this.level >= 20 ? 2.0 : 1.5));
        }
        return baseResist;
    }

    getMovementSpeed() {
        let moveDistance = 3;

        if (this.skillToggles?.['iron_mountain']) moveDistance = 1;
        if (this.skillToggles?.['titan_swing']) moveDistance -= 1;
        if (this.skillToggles?.['crucible_of_the_beast']) moveDistance += 1;
        if (this.statusEffects?.buff_stormhearted) moveDistance += 1;

        if (this.skillToggles?.['gravimetric_ascension']) {
            moveDistance = this.skillToggles?.['geomantic_polarity']
                ? moveDistance + 2
                : Math.max(1, moveDistance - 1);
        }

        if (this.skillToggles?.['avatar_of_tempest']) moveDistance += 1;
        if (this.isSkillActive('slipstream_velocity')) moveDistance += 1;

        const armorName = this.equippedArmor?.name || 'naked';
        const isUnarmored = !this.equippedArmor || ["Traveler's Garb", "Traveler's Armor", "Traveler’s Armor", "naked"].includes(armorName);
        if (this.isSkillActive('flowing_water') && isUnarmored && this.equippedWeapon?.class === 'Hand-to-Hand') {
            moveDistance += 2;
        }
        if (this.race === 'Elf' && (!this.equippedArmor || !this.equippedArmor.metallic)) {
            moveDistance += (this.level >= 20 ? 2 : 1);
        }

        if (this.statusEffects?.bonus_speed) moveDistance += this.statusEffects.bonus_speed.move;
        if (this.statusEffects?.buff_valhalla) moveDistance += this.statusEffects.buff_valhalla.move;
        if (this.foodBuffs?.movement_speed) moveDistance += this.foodBuffs.movement_speed.value;
        if (this.statusEffects?.slowed) {
            moveDistance = Math.max(1, moveDistance + this.statusEffects.slowed.move);
        }

        return Math.max(0, moveDistance);
    }

    // -------------------------------------------------------------------------
    // LEVELING, XP & BACKGROUND GROWTH
    // -------------------------------------------------------------------------

    calculateXpToNextLevel(level) {
        const lvl = level || this.level;
        if (lvl < 1) return 100;
        return Math.floor(100 * Math.pow(lvl, 1.15));
    }

    recalculateLevelFromTotalXp() {
        const oldLevel = this.level;
        let newLevel = 1;
        let xpPool = Math.max(0, this.totalXp || 0);
        let xpForNext = this.calculateXpToNextLevel(newLevel);

        while (xpPool >= xpForNext && newLevel < 999) {
            xpPool -= xpForNext;
            newLevel++;
            xpForNext = this.calculateXpToNextLevel(newLevel);
            if (xpForNext <= 0) break;
        }

        this.level = newLevel;
        this.xp = xpPool;
        this.xpToNextLevel = this.calculateXpToNextLevel(this.level);

        const maxPossiblePoints = Math.max(0, (this.level - 1) * 5);
        const totalSpentPoints =
            (this.bonusVigor || 0) + (this.bonusFocus || 0) + (this.bonusStamina || 0) +
            (this.bonusStrength || 0) + (this.bonusIntelligence || 0) + (this.bonusLuck || 0);

        if (totalSpentPoints > maxPossiblePoints) {
            console.warn("Spent points exceed possible points for level. Resetting bonus stats.");
            this.bonusVigor = this.bonusFocus = this.bonusStamina = 0;
            this.bonusStrength = this.bonusIntelligence = this.bonusLuck = 0;
            this.statPoints = maxPossiblePoints;
            this.recalculateGrowthBonuses();
        } else {
            this.statPoints = Math.max(0, maxPossiblePoints - totalSpentPoints);
        }

        return this.level - oldLevel;
    }

    recalculateGrowthBonuses() {
        this.bonusHp = 0;
        this.bonusMp = 0;
        this.bonusPhysicalDefense = 0;
        this.bonusMagicalDefense = 0;
        this.bonusPhysicalDamage = 0;
        this.bonusMagicalDamage = 0;
        this.bonusEvasion = 0;
        this.bonusCritChance = 0;

        if (!this.backgroundKey || !BACKGROUNDS[this.backgroundKey]) return;

        if (this.seed === null || this.seed === undefined || isNaN(Number(this.seed))) {
            this.seed = Math.floor(Math.random() * 1000000);
        }
        const rng = seededRandom(this.seed);
        const bg = BACKGROUNDS[this.backgroundKey];

        if (bg.growthBonus.wretch) {
            const totalSpent =
                (this.bonusVigor || 0) + (this.bonusFocus || 0) + (this.bonusStamina || 0) +
                (this.bonusStrength || 0) + (this.bonusIntelligence || 0) + (this.bonusLuck || 0);
            const procs = Math.floor(totalSpent / 2);
            const stats = ['vigor', 'focus', 'stamina', 'strength', 'intelligence', 'luck'];
            for (let i = 0; i < procs; i++) {
                this.applyBonusForStat(stats[Math.floor(rng() * stats.length)], 1, rng, true);
            }
        }

        this.applyBonusForStat('vigor', this.bonusVigor || 0, rng);
        this.applyBonusForStat('focus', this.bonusFocus || 0, rng);
        this.applyBonusForStat('stamina', this.bonusStamina || 0, rng);
        this.applyBonusForStat('strength', this.bonusStrength || 0, rng);
        this.applyBonusForStat('intelligence', this.bonusIntelligence || 0, rng);
        this.applyBonusForStat('luck', this.bonusLuck || 0, rng);
    }

    applyBonusForStat(stat, points, rng, isWretchProc = false) {
        points = Math.max(0, points || 0);
        if (!this.backgroundKey || !BACKGROUNDS[this.backgroundKey] || points === 0) return;

        const background = BACKGROUNDS[this.backgroundKey];
        const favored = background.favoredStats.map(s => s.toLowerCase());
        if (!isWretchProc && !background.growthBonus.wretch && !favored.includes(stat)) return;

        switch (stat) {
            case 'vigor':        this.bonusHp += 5 * points; break;
            case 'focus':        this.bonusMp += 5 * points; break;
            case 'strength':     this.bonusPhysicalDamage += points; break;
            case 'intelligence': this.bonusMagicalDamage += points; break;
            case 'stamina':
                for (let i = 0; i < points; i++) {
                    if (rng() < 0.5) this.bonusPhysicalDefense += 0.5;
                    else this.bonusMagicalDefense += 0.5;
                }
                break;
            case 'luck':
                for (let i = 0; i < points; i++) {
                    if (rng() < 0.5) this.bonusEvasion += 0.005;
                    else this.bonusCritChance += 0.005;
                }
                break;
        }
    }

    recalculateSkillPoints() {
        const totalEarned = this.level < 6 ? 0 : Math.floor((this.level - 6) / 3) + 1;
        const uniqueUnlocked = new Set(this.unlockedSkills);

        let spent = 0;
        let masterySpent = 0;
        uniqueUnlocked.forEach(skillId => {
            if (skillId === 'the_root') return;
            const node = SKILL_TREE[skillId];
            if (!node) return;
            if (node.costType === 'mastery') masterySpent++;
            else spent++;
        });

        this.skillPoints = Math.max(0, totalEarned - spent);
        const masteryEarned = Math.floor(this.level / 100);
        this.masteryPoints = Math.max(0, masteryEarned - masterySpent);
    }

    gainXp(amount) {
        const multiplier = this.xpMultiplier !== undefined ? this.xpMultiplier : 1;
        let modifiedAmount = Math.floor(amount * multiplier);
        if (this.foodBuffs?.xp_gain) {
            modifiedAmount = Math.floor(modifiedAmount * this.foodBuffs.xp_gain.value);
        }

        this.xp += modifiedAmount;
        this.totalXp = (isNaN(this.totalXp) ? 0 : this.totalXp) + modifiedAmount;

        addToLog(`You gained <span class="font-bold">${modifiedAmount}</span> XP!`, 'text-yellow-400');

        while (this.xp >= this.xpToNextLevel && this.level < 999) {
            this.levelUp();
        }
        updateStatsView();
    }

    levelUp() {
        this.xp -= this.xpToNextLevel;
        this.level++;
        this.xpToNextLevel = this.calculateXpToNextLevel();
        this.statPoints = (this.statPoints || 0) + 5;

        if (this.level >= 6 && (this.level - 6) % 3 === 0) {
            this.skillPoints = (this.skillPoints || 0) + 1;
            addToLog('You gained <span class="font-bold text-purple-300">1 Skill Point</span>!', 'text-purple-300');
        }
        if (this.level % 100 === 0) {
            this.masteryPoints = (this.masteryPoints || 0) + 1;
            addToLog('You gained <span class="font-bold text-yellow-300">1 Mastery Point</span>!', 'text-yellow-300');
        }

        this.hp = this.maxHp;
        this.mp = this.maxMp;
        addToLog(`*** LEVEL UP! You are now level ${this.level}! ***`, 'text-yellow-200 font-bold text-lg');
        addToLog('You have <span class="font-bold text-green-400">5</span> stat points to allocate!', 'text-green-300');
        if (typeof triggerLevelUpFX === 'function') triggerLevelUpFX();

        updatePlayerTier();
        characterSheetOriginalStats = null;

        // Level-Based Town Unlocks
        if (this.level >= 5 && !this.unlocks.houseAvailable) {
            this.unlocks.houseAvailable = true;
            addToLog("A 'For Sale' sign has appeared on that empty plot at the edge of town. Looks like you could build your own house there!");
        }
        if (this.level >= 5 && !this.unlocks.blackMarket) {
            this.unlocks.blackMarket = true;
            addToLog("The whispers of shady dealings start to fly around. It looks like the black market has reached this frontier town.");
        }
        if (this.level >= BARRACKS_UNLOCK_LEVEL && !this.unlocks.barracks) {
            this.unlocks.barracks = true;
            addToLog("The town Barracks has opened its doors! You can now recruit an ally in the Residential Area.", "text-blue-300");
        }
        if (this.level >= 10 && !this.unlocks.arcaneCasino) {
            this.unlocks.arcaneCasino = true;
            addToLog("You've heard whispers of a new 'entertainment' venue opening in the Arcane Quarter. Might be worth a look.");
        }
        if (this.level >= 100 && !this.unlocks.dungeons) {
            this.unlocks.dungeons = true;
            addToLog("A violent tremor echoes across the land... The ancient Dungeons have revealed themselves!", "text-purple-500 font-bold title-glow text-lg");
            addToLog("Check the Wilderness to explore these new depths.", "text-gray-300 italic");
        }

        // Sync NPC Ally Level
        if (this.npcAlly) {
            this.npcAlly.calculateStats(this.level);
            this.npcAlly.hp = this.npcAlly.maxHp;
            this.npcAlly.mp = this.npcAlly.maxMp;
        }

        if (gameState.currentView !== 'battle' && gameState.currentView !== 'character_sheet_levelup') {
            setTimeout(() => {
                if (gameState.currentView !== 'battle') renderCharacterSheet(true);
            }, 1000);
        }
    }

    // -------------------------------------------------------------------------
    // BUFF LIFECYCLE
    // -------------------------------------------------------------------------

    clearFoodBuffs() {
        if (Object.keys(this.foodBuffs).length > 0) {
            this.foodBuffs = {};
            addToLog("The effects of your last meal have worn off.", "text-gray-400");
            this.hp = Math.min(this.hp, this.maxHp);
            this.mp = Math.min(this.mp, this.maxMp);
        }
    }

    clearEncounterBuffs() {
        let cleared = false;
        for (const key in this.foodBuffs) {
            this.foodBuffs[key].duration--;
            if (this.foodBuffs[key].duration <= 0) {
                delete this.foodBuffs[key];
                cleared = true;
            }
        }
        if (cleared) {
            addToLog("The lingering effects of your meal begin to fade...", "text-purple-400");
            this.hp = Math.min(this.hp, this.maxHp);
            this.mp = Math.min(this.mp, this.maxMp);
            updateStatsView();
        }
    }

    clearBattleBuffs() {
        this.staticCharge = 0;
        this.hammerMomentumStacks = 0;
        this.hewingStacks = 0;
        this.tilesMovedThisTurn = 0;
        this.tilesMovedLastTurn = 0;
        this.hasMovedThisTurn = false;
        this.combatTags = {};
        this.tempAttackMods = {};
        delete this.tempCritChanceFlat;
        this.specialWeaponStates = {};
        this.encounterFlags = {};
        this.lastTargetId = null;

        let cleared = false;
        for (const key in this.statusEffects) {
            // Preserve permanent equipment buffs (e.g., Rabbit's Foot Shield)
            if (this.statusEffects[key]?.source === 'equipment') continue;
            delete this.statusEffects[key];
            cleared = true;
        }

        if (cleared) {
            addToLog("The temporary effects of the battle wear off.", "text-gray-400");
            if (typeof updateStatsView === 'function') updateStatsView();
        }
    }

    // -------------------------------------------------------------------------
    // INVENTORY & EQUIPMENT MANAGEMENT
    // -------------------------------------------------------------------------

    validateWeaponToggles() {
        if (typeof SKILL_TREE === 'undefined') return;
        let deactivated = 0;

        for (const toggleKey in this.skillToggles) {
            if (!this.skillToggles[toggleKey]) continue;
            const skillId = this.unlockedSkills.find(id =>
                SKILL_TREE[id]?.type === 'toggle' && SKILL_TREE[id]?.effect?.toggle === toggleKey
            );
            if (skillId && SKILL_TREE[skillId].weaponReq && this.equippedWeapon?.class !== SKILL_TREE[skillId].weaponReq) {
                this.skillToggles[toggleKey] = false;
                deactivated++;
                if (typeof addToLog === 'function') {
                    addToLog(`${SKILL_TREE[skillId].name} deactivated (Incompatible Weapon).`, "text-yellow-300");
                }
            }
        }
        if (deactivated > 0 && typeof updateStatsView === 'function') updateStatsView();
    }

    equipItem(itemKey, silent = false) {
        const details = getItemDetails(itemKey);
        if (!details) return null;

        let itemType = null;
        if (WEAPONS[itemKey]) itemType = 'weapon';
        else if (CATALYSTS[itemKey]) itemType = 'catalyst';
        else if (SHIELDS[itemKey]) itemType = 'shield';
        else if (ARMOR[itemKey]) itemType = 'armor';
        else if (LURES[itemKey]) itemType = 'lure';

        if (itemType === 'armor') {
            if (this.equippedArmor?.name === details.name) return null;
            const oldKey = this.equippedArmor?.name !== ARMOR['travelers_garb'].name
                ? findKeyByInstance(ARMOR, this.equippedArmor)
                : null;
            this.equippedArmor = details;
            this.armorElement = this.enchantments[itemKey] || 'none';
            if (!silent) addToLog(`Equipped: ${details.name}.`);
            return oldKey;
        }

        if (itemType === 'lure') {
            this.equippedLure = itemKey;
            if (!silent) addToLog(`Equipped: ${details.name}.`);
            return null;
        }

        if (itemType === 'weapon' || itemType === 'catalyst' || itemType === 'shield') {
            const canOneHandFists =
                (this.race === 'Beastkin' && this.level >= 20) ||
                (this.isSkillActive('titans_grip') && this.skillToggles?.['iron_mountain']);

            let isTwoHanded = details.class === 'Hand-to-Hand' || Boolean(details.effect?.dualWield);
            if (isTwoHanded && details.class === 'Hand-to-Hand' && canOneHandFists) isTwoHanded = false;

            let unequippedItemKey = null;

            if (isTwoHanded) {
                if (this.equippedShield?.name !== SHIELDS['no_shield'].name) {
                    unequippedItemKey = this.unequipItem('shield', silent);
                }
                if (this.equippedCatalyst?.name !== CATALYSTS['no_catalyst'].name) {
                    const k2 = this.unequipItem('catalyst', silent);
                    if (!unequippedItemKey) unequippedItemKey = k2;
                }
            } else {
                const isEquipped2H =
                    (this.equippedWeapon?.class === 'Hand-to-Hand' && !canOneHandFists) ||
                    Boolean(this.equippedWeapon?.effect?.dualWield);

                if ((itemType === 'shield' || itemType === 'catalyst') && isEquipped2H) {
                    if (!silent) addToLog(`Cannot use a ${itemType} while using ${this.equippedWeapon.name}.`, 'text-red-400');
                    return null;
                }

                if (!Array.isArray(this.equipmentOrder)) this.equipmentOrder = [];
                const typeIndex = this.equipmentOrder.indexOf(itemType);
                if (typeIndex > -1) this.equipmentOrder.splice(typeIndex, 1);

                const isDefaultItem =
                    (itemType === 'catalyst' && itemKey === 'no_catalyst') ||
                    (itemType === 'shield' && itemKey === 'no_shield') ||
                    (itemType === 'weapon' && itemKey === 'fists');

                if (!isDefaultItem) {
                    if (this.equipmentOrder.length >= 2) {
                        const typeToUnequip = this.equipmentOrder.shift();
                        if (typeToUnequip && typeToUnequip !== itemType) {
                            unequippedItemKey = this.unequipItem(typeToUnequip, silent);
                        }
                    }
                    this.equipmentOrder.push(itemType);
                }
            }

            if (itemType === 'weapon') {
                if (this.equippedWeapon?.name !== WEAPONS['fists'].name && !unequippedItemKey) {
                    unequippedItemKey = findKeyByInstance(WEAPONS, this.equippedWeapon);
                }
                this.equippedWeapon = details;
                this.weaponElement = this.enchantments[itemKey] || 'none';
                this.validateWeaponToggles();
            } else if (itemType === 'catalyst') {
                if (this.equippedCatalyst?.name !== CATALYSTS['no_catalyst'].name && !unequippedItemKey) {
                    unequippedItemKey = findKeyByInstance(CATALYSTS, this.equippedCatalyst);
                }
                this.equippedCatalyst = details;
            } else if (itemType === 'shield') {
                if (this.equippedShield?.name !== SHIELDS['no_shield'].name) {
                    const prevShield = this.unequipItem('shield', true);
                    if (!unequippedItemKey) unequippedItemKey = prevShield;
                }
                this.equippedShield = details;
                this.shieldElement = this.enchantments[itemKey] || 'none';

                if (details.effect?.movement_speed) {
                    this.statusEffects.bonus_speed = {
                        move: details.effect.movement_speed,
                        dodge: 0,
                        duration: Infinity,
                        source: 'equipment'
                    };
                    if (!silent) addToLog(`You feel lighter on your feet! (+${details.effect.movement_speed} Move)`);
                }
            }

            if (!silent) addToLog(`Equipped: ${details.name}.`);
            return unequippedItemKey;
        }

        return null;
    }

    unequipItem(itemType, silent = false) {
        let oldItemKey = null;

        switch (itemType) {
            case 'weapon':
                if (!this.equippedWeapon || this.equippedWeapon.name === WEAPONS['fists'].name) return null;
                oldItemKey = findKeyByInstance(WEAPONS, this.equippedWeapon);
                if (!silent) addToLog(`Unequipped: ${this.equippedWeapon.name}.`);
                this.equippedWeapon = WEAPONS['fists'];
                this.weaponElement = 'none';
                this.validateWeaponToggles();
                break;

            case 'catalyst':
                if (!this.equippedCatalyst || this.equippedCatalyst.name === CATALYSTS['no_catalyst'].name) return null;
                oldItemKey = findKeyByInstance(CATALYSTS, this.equippedCatalyst);
                if (!silent) addToLog(`Unequipped: ${this.equippedCatalyst.name}.`);
                this.equippedCatalyst = CATALYSTS['no_catalyst'];
                break;

            case 'armor':
                if (!this.equippedArmor || this.equippedArmor.name === ARMOR['travelers_garb'].name) return null;
                oldItemKey = findKeyByInstance(ARMOR, this.equippedArmor);
                if (!silent) addToLog(`Unequipped: ${this.equippedArmor.name}.`);
                this.equippedArmor = ARMOR['travelers_garb'];
                this.armorElement = 'none';
                break;

            case 'shield':
                if (!this.equippedShield || this.equippedShield.name === SHIELDS['no_shield'].name) return null;
                oldItemKey = findKeyByInstance(SHIELDS, this.equippedShield);
                if (this.equippedShield.effect?.movement_speed && this.statusEffects.bonus_speed?.source === 'equipment') {
                    delete this.statusEffects.bonus_speed;
                    if (!silent) addToLog("You feel your normal weight return.");
                }
                if (!silent) addToLog(`Unequipped: ${this.equippedShield.name}.`);
                this.equippedShield = SHIELDS['no_shield'];
                this.shieldElement = 'none';
                break;

            case 'lure':
                if (this.equippedLure === 'no_lure') return null;
                if (!silent) addToLog(`Unequipped: ${LURES[this.equippedLure]?.name || this.equippedLure}.`);
                this.equippedLure = 'no_lure';
                break;

            default:
                return null;
        }

        const typeIndex = this.equipmentOrder.indexOf(itemType);
        if (typeIndex > -1) this.equipmentOrder.splice(typeIndex, 1);

        return oldItemKey;
    }

    /**
     * Adds an item/equipment to the player's inventory, handles unlock flags,
     * auto-learns recipes, and tracks weighted average ingredient cost for crafted potions.
     */
    addToInventory(itemKey, quantity = 1, verbose = true, isCrafted = false, batchCost = 0) {
        if (itemKey === 'blacksmith_key') { this.unlocks.hasBlacksmithKey = true; saveGame(); }
        if (itemKey === 'tower_key') { this.unlocks.hasTowerKey = true; saveGame(); }

        const details = getItemDetails(itemKey);
        if (!details) {
            if (itemKey === 'blacksmith_key' || itemKey === 'tower_key') {
                this.inventory.items = this.inventory.items || {};
                this.inventory.items[itemKey] = (this.inventory.items[itemKey] || 0) + quantity;
                if (verbose) addToLog(`You received: <span class="font-bold text-yellow-300">${itemKey.replace(/_/g, ' ')}</span>!`, 'text-green-400');
                return;
            }
            console.warn(`Attempted to add invalid item: ${itemKey}`);
            return;
        }

        // Item-triggered Town Unlocks
        if (itemKey.endsWith('_essence') && this.level >= 7 && !this.unlocks.enchanter) {
            this.unlocks.enchanter = true;
            setTimeout(() => addToLog("The essence you picked up starts to pulsate warmly, seemingly drawn towards a specific building in the Arcane Quarter. You might want to check it out!", 'text-purple-300'), 100);
            saveGame();
        }
        if (itemKey === 'undying_heart' && this.level >= 10 && !this.unlocks.witchCoven) {
            this.unlocks.witchCoven = true;
            setTimeout(() => addToLog("The still beating Undying Heart thrums in your hand, attracting unseen attention. It feels like the Witch in the Arcane Quarter wants to meet you.", 'text-purple-300'), 100);
            saveGame();
        }

        if (details.type === 'recipe') {
            for (let i = 0; i < quantity; i++) this.learnRecipe(itemKey, verbose);
            return;
        }

        if (verbose || details.type !== 'key') {
            addToLog(`You received: <span class="font-bold" style="color: var(--text-accent);">${details.name}</span>!`, 'text-green-400');
        }

        const category =
            itemKey in WEAPONS ? 'weapons' :
            itemKey in CATALYSTS ? 'catalysts' :
            itemKey in ARMOR ? 'armor' :
            itemKey in SHIELDS ? 'shields' :
            itemKey in LURES ? 'lures' : 'items';

        if (!this.inventory[category]) {
            this.inventory[category] = (category === 'items' || category === 'lures') ? {} : [];
        }

        if (category === 'lures') {
            this.inventory.lures[itemKey] = (this.inventory.lures[itemKey] || 0) + ((details.uses || 5) * quantity);
        } else if (category === 'items') {
            this.inventory.items[itemKey] = (this.inventory.items[itemKey] || 0) + quantity;

            if (isCrafted) {
                this.inventory.craftedCounts = this.inventory.craftedCounts || {};
                this.inventory.craftedAvgValues = this.inventory.craftedAvgValues || {};

                const prevCount = this.inventory.craftedCounts[itemKey] || 0;
                const prevAvg = this.inventory.craftedAvgValues[itemKey] || 0;
                const newCount = prevCount + quantity;

                this.inventory.craftedCounts[itemKey] = newCount;
                if (batchCost > 0) {
                    const unitCost = batchCost / Math.max(1, quantity);
                    this.inventory.craftedAvgValues[itemKey] = ((prevAvg * prevCount) + (unitCost * quantity)) / newCount;
                }
            }
        } else {
            for (let i = 0; i < quantity; i++) {
                this.inventory[category].push(itemKey);
            }
        }
    }

    learnRecipe(itemKey, verbose = true) {
        const details = ITEMS[itemKey];
        if (!details || details.type !== 'recipe') return;

        const actualRecipeKey = details.recipeKey;
        const isCooking = details.recipeType === 'cooking';
        const recipeList = isCooking ? COOKING_RECIPES : ALCHEMY_RECIPES;
        const knownListKey = isCooking ? 'knownCookingRecipes' : 'knownAlchemyRecipes';

        if (!Array.isArray(this[knownListKey])) this[knownListKey] = [];

        if (recipeList?.[actualRecipeKey] && !this[knownListKey].includes(actualRecipeKey)) {
            this[knownListKey].push(actualRecipeKey);
            const recipeName = recipeList[actualRecipeKey].name || getItemDetails(recipeList[actualRecipeKey].output)?.name || actualRecipeKey;
            if (verbose) addToLog(`You learned a new ${details.recipeType} recipe: <span class="font-bold text-yellow-300">${recipeName}</span>!`, 'text-green-400');
        } else if (verbose) {
            if (recipeList?.[actualRecipeKey]) {
                addToLog("You already know this recipe. You sell the spare for a small profit.");
                this.gold += Math.floor((details.price || 0) / 4);
                updateStatsView();
            } else {
                addToLog("This recipe scroll seems incomplete or damaged.");
            }
        }
    }

    // -------------------------------------------------------------------------
    // DEFENSE, DAMAGE RESOLUTION & COUNTER REACTIONS
    // -------------------------------------------------------------------------

    _getDefenseStats(isMagic, element, attacker = null) {
        const shield = this.equippedShield;
        const armor = this.equippedArmor;
        const weapon = this.equippedWeapon;
        const toggles = this.skillToggles || {};
        const effects = this.statusEffects || {};

        const armorKey = armor?.key || findKeyByInstance(ARMOR, armor);
        const isLightArmor = Boolean(armor && ARMOR_TYPES[armorKey] === 'Light');
        const isUnarmored = !armor || ["Traveler's Garb", "Traveler's Armor", "Traveler’s Armor", "naked"].includes(armor.name);

        // A. Avoidance Chances
        let dodge = Number(this.evasionChance) || 0;
        let block = 0;
        let parry = 0;
        let canBlock = false;
        let canParry = false;

        const getGearDodge = (item) => {
            if (item?.effect?.type === 'dodge') return Number(item.effect.chance) || 0;
            if (item?.effect?.dodge) return Number(item.effect.dodge) || 0;
            return 0;
        };
        const hasMonarchsSight = this.isSkillActive('royal_third_eye') && weapon?.class === 'Thrusting Sword';
        const gearAvoidMult = hasMonarchsSight ? 1.5 : 1.0;

        dodge += ((getGearDodge(armor) + getGearDodge(shield)) * gearAvoidMult) + getGearDodge(weapon);
        if (this.isSkillActive('light_armor_proficiency') && isLightArmor) dodge += 0.05;
        if (toggles['take_flight']) dodge += 0.10;
        if (toggles['assassins_gambit'] && !this.stealthBrokenThisTurn) dodge += 0.20;
        if (effects.buff_blade_waltz) dodge += 0.15;
        if (weapon && (weapon.class === 'Axe' || weapon.class === 'Hammer')) dodge *= 0.5;

        // Block
        if (shield && shield.name !== 'None') {
            canBlock = true;
            block += ((Number(shield.blockChance) || 0) + (Number(shield.effect?.blockChance) || 0)) * gearAvoidMult;
        }
        const armorBlock = (Number(armor?.blockChance) || 0) + (Number(armor?.effect?.blockChance) || 0);
        if (armorBlock > 0) { canBlock = true; block += armorBlock * gearAvoidMult; }
        if (this.isSkillActive('heavy_armor_proficiency') && armor?.metallic) { canBlock = true; block += 0.05; }
        if (this.isSkillActive('absolute_defense') && weapon?.class === 'Lance') { canBlock = true; block += 0.10; }
        if (this.isSkillActive('way_of_empty_hand') && weapon?.class === 'Hand-to-Hand' && isUnarmored) {
            canBlock = true;
            block += 0.10;
            dodge += 0.10;
        } else if (toggles['cyclone_mantle']) {
            canBlock = true;
            block += 0.10;
        }

        // Parry
        const getGearParry = (item) => {
            if (!item?.effect) return 0;
            if (item.effect.parry) return Number(item.effect.parry);
            if (item.effect.type === 'parry') return Number(item.effect.chance);
            return 0;
        };
        const gearParry = getGearParry(shield) + getGearParry(weapon);
        if (gearParry > 0) { canParry = true; parry += gearParry; }

        if (toggles['quicksilver_reaction'] && weapon?.class === 'Thrusting Sword') {
            canParry = true;
            parry += 0.10 + (hasMonarchsSight ? 0.10 : 0);
        } else if (toggles['fools_guard'] && weapon?.class === 'Longsword') {
            canParry = true;
            parry += 0.15;
        }

        // Avoidance Modifiers
        if (canBlock && toggles['lockdown']) {
            block *= 1.25;
        }
        if (toggles['fools_guard'] && weapon?.class === 'Longsword') {
            dodge *= 1.3;
            if (canParry) parry *= 1.3;
            if (canBlock) block *= 1.3;
        }
        if (this.race === 'Beastkin') {
            dodge *= 1.25;
            if (canParry) parry *= 1.25;
            if (canBlock) block *= 1.25;
        }
        if (this.race === 'Elf' && (!armor || !armor.metallic)) dodge += Math.min(dodge * 0.5, 0.50);
        if (effects.buff_shroud || effects.buff_voidwalker) dodge *= 1.5;
        if (effects.buff_hermes) dodge *= 2;
        if (effects.bonus_speed?.dodge) dodge += effects.bonus_speed.dodge;
        if (effects.slowed?.dodge) dodge = Math.max(0, dodge + effects.slowed.dodge);
        if (effects.clumsy?.dodge) dodge = Math.max(0, dodge + effects.clumsy.dodge);
        if (shield && ['Tower Greatshield', 'Heavy Slabshield'].includes(shield.name)) dodge *= 0.5;
        if (armor?.metallic && !this.isSkillActive('heavy_armor_proficiency')) dodge *= 0.75;

        // B. Flat & Gear Defense
        let flatDef = isMagic ? (Number(this.magicalDefense) || 0) : (Number(this.physicalDefense) || 0);
        if (toggles['mana_steel_aura']) flatDef = Math.floor(flatDef * (isMagic ? 1.10 : 1.20));
        if (toggles['lockdown']) flatDef = Math.floor(flatDef * 1.25);
        if (effects.buff_monolith) flatDef = Math.floor(flatDef * 1.25);
        if (effects.buff_crucible_beast) flatDef = Math.floor(flatDef * (effects.buff_crucible_beast.defMult || 1.10));
        if (effects.buff_living_armor) flatDef = Math.floor(flatDef * 2.0); // Shard of Aegis buff
        if (effects.buff_valhalla) flatDef = Math.floor(flatDef * 1.20);

        let shieldDef = isMagic ? (Number(shield?.magicDefense) || 0) : (Number(shield?.defense) || 0);
        let armorDef = isMagic ? (Number(armor?.magicDefense) || 0) : (Number(armor?.defense) || 0);

        if (this.isSkillActive('leather_padding') && isLightArmor && !isMagic) armorDef *= 1.5;
        if (this.isSkillActive('high_quality_alloy') && armor?.metallic && !isMagic) armorDef *= 1.2;

        let gearDef = shieldDef + armorDef;
        if (this.isSkillActive('way_of_empty_hand') && weapon?.class === 'Hand-to-Hand' && isUnarmored) flatDef *= 2;
        if (isMagic && this.isSkillActive('null_steel_plating') && armor?.metallic) gearDef += (Number(armor.defense) || 0) * 0.2;
        if (toggles['avatar_of_tempest']) { flatDef *= 0.75; gearDef *= 0.75; }
        if (toggles['iron_mountain']) flatDef += Math.floor(flatDef * 0.50);
        if (toggles['nihility_form']) flatDef += Math.floor(flatDef * 0.25);
        if (effects.buff_gore_howl) { flatDef = Math.floor(flatDef * 0.50); gearDef = Math.floor(gearDef * 0.50); }

        const gearPercent = Math.min(0.95, gearDef / 100);

        // C. Damage Multipliers & Resistances
        let mult = 1.0;

        if (this.race === 'Orc') {
            if (!isMagic) mult *= 0.9;
            else if (this.level < 20) mult *= 1.1;
        }
        if (effects.buff_enrage && !isMagic) mult *= 1.5;

        // Elemental Matchups (Armor/Shield Enchantments + Potion Resists + Necrotic Ascension)
        const atkElem = (element && element !== 'none') ? element : (attacker?.element || 'none');
        if (atkElem && atkElem !== 'none') {
            const armorMod = typeof calculateElementalModifier === 'function' ? calculateElementalModifier(atkElem, this.armorElement) : 1;
            const shieldMod = typeof calculateElementalModifier === 'function' ? calculateElementalModifier(atkElem, this.shieldElement) : 1;
            const absorbActive = this.isSkillActive('elemental_absorption');

            if (armorMod === 2 || shieldMod === 2) mult *= (absorbActive ? 1.75 : 2.0);
            else if (armorMod < 1 || shieldMod < 1) mult *= 0.5;

            if (absorbActive) mult *= 0.90;
            if (effects[`resist_${atkElem}`]) mult *= effects[`resist_${atkElem}`].multiplier;
            if (this.race === 'Elementals' && this.level >= 20 && atkElem === this.elementalAffinity) mult *= 0.75;
            if (this.hasSkill('necrotic_ascension') && atkElem === 'light') mult *= 1.50;
        }

        if (effects.elemental_vuln && atkElem === effects.elemental_vuln.element) mult *= 1.5;
        if ((toggles['avatar_of_tempest'] || effects.buff_stormhearted) && ['earth', 'lightning', 'wind'].includes(atkElem)) mult *= 1.5;

        if (toggles['iron_mountain']) mult *= 0.65;
        if (toggles['phalanx_formation'] && weapon?.class === 'Lance') mult *= toggles['world_turtle_formation'] ? 0.50 : 0.70;
        if (toggles['lockdown'] && (shield?.blockChance > 0 || shield?.effect?.blockChance > 0)) mult *= 0.85;
        if (toggles['cyclone_mantle']) mult *= 0.85;
        if (toggles['divine_unalloyed_soul']) mult *= 0.50;
        if (effects.preparing_feast) mult *= 0.50;
        if (effects.buff_defense) mult *= 0.70;
        if (effects.buff_magic_defense && isMagic) mult *= 0.70;
        if (effects.buff_titan) mult *= 0.70;
        if (effects.buff_divine && isMagic) mult *= 0.40;
        if (effects.stonehide) mult *= 0.80;
        if (effects.buff_lithic_aura) mult *= 0.75;
        if (effects.buff_magmatic_stress) mult *= 0.75;
        if (effects.buff_final_horizon) mult *= 0.75;
        if (this.isSkillActive('dwarven_battle_arts') && weapon?.class === 'Hammer') {
            mult *= this.isSkillActive('landslide_movement_arts') ? 0.85 : 0.90;
        }
        if (this.isSkillActive('honor_bound_teaching') && typeof currentEnemies !== 'undefined') {
            const living = currentEnemies.filter(e => e.isAlive());
            if (living.length === 1 && ['Longsword', 'Lance'].includes(weapon?.class)) mult *= 0.90;
        }
        if (toggles['rite_old_gods'] && toggles['crimson_feast']) mult *= 0.90;
        if (effects.buff_chaos_strength) mult *= 1.25;
        if (toggles['fools_guard']) mult *= 1.15;
        if (toggles['barbaric_strength']) mult *= 1.15;
        if (atkElem === 'void') mult *= 1.50;
        if (effects.void_erosion) mult *= (1 + ((effects.void_erosion.stacks || 1) * 0.05));

        return {
            dodge: Math.max(0, Math.min(0.95, dodge)),
            parry: Math.max(0, Math.min(0.95, parry)),
            block: Math.max(0, Math.min(0.95, block)),
            canBlock,
            flatDef: Math.floor(Math.max(0, flatDef)),
            gearPercent,
            damageMultiplier: Math.max(0, mult)
        };
    }

    takeDamage(damage, options = {}, source = null) {
        let currentDmg = Number(damage) || 0;
        const defenseSteps = [];
        const element = (options.element || 'none').toLowerCase();
        const isMagic = Boolean(options.isMagic);
        const attacker = source || options.attacker || null;

        // 1. Lightning Reconstitution (50% Lightning Resistance + Heal 10% of raw Lightning damage)
        if (this.hasSkill('galvanic_reconstitution') && element === 'lightning') {
            if (isElementalStateActive('lightning')) {
                const heal = Math.floor(currentDmg * 0.10);
                currentDmg = Math.floor(currentDmg * 0.50);
                defenseSteps.push({ description: "Galvanic Reconstitution", value: "-50% Dmg", result: currentDmg });
                if (heal > 0) {
                    this.hp = Math.min(this.maxHp, this.hp + heal);
                    addToLog(`Galvanic Reconstitution grounds the shock! (-50% Dmg, +${heal} HP)`, 'text-green-300 font-bold');
                    if (typeof createFloatingText === 'function') createFloatingText(this.x, this.y, `+${heal}`, "text-green-400");
                    if (typeof updateStatsView === 'function') updateStatsView();
                }
            }
        }

        // 2. Penetration & Critical Handling
        let penetration = options.ignore_defense === true ? 1.0 : (typeof options.ignore_defense === 'number' ? options.ignore_defense : 0);
        if (options.armorPierce) penetration += options.armorPierce;
        penetration = Math.min(1.0, Math.max(0, penetration));

        let isCritical = Boolean(options.isCritical);
        if (isCritical && this.isSkillActive('impenetrable_alloy') && this.equippedArmor?.metallic) {
            isCritical = false;
            defenseSteps.push({ description: "Adamantine Skin", value: "Crit Immune", result: currentDmg });
        }
        if (isCritical) {
            currentDmg = Math.floor(currentDmg * 1.5);
            defenseSteps.push({ description: "Critical Hit!", value: "x1.5", result: currentDmg });
        }

        const stats = this._getDefenseStats(isMagic, element, attacker);

        // 3. Alchemical Barrier
        if (this.statusEffects.alchemical_barrier?.hp > 0) {
            const absorbed = Math.min(currentDmg, this.statusEffects.alchemical_barrier.hp);
            this.statusEffects.alchemical_barrier.hp -= absorbed;
            currentDmg -= absorbed;
            addToLog(`Alchemical Barrier absorbs ${absorbed} damage!`, 'text-cyan-400');
            if (this.statusEffects.alchemical_barrier.hp <= 0) delete this.statusEffects.alchemical_barrier;
            if (currentDmg <= 0) return { damageDealt: 0, defenseSteps };
        }

        // 4. Avoidance (Dodge & Parry)
        if (!options.undodgeable) {
            if (this.rollForEffect(stats.dodge, 'Dodge')) {
                addToLog("You dodged the attack!", "text-green-400");
                if (typeof animateTileHit === 'function') animateTileHit(this.x, this.y, { type: 'dodge' });
                if (typeof createFloatingText === 'function') createFloatingText(this.x, this.y, "DODGE", "text-teal-300");
                if (this.isSkillActive('connivers_backslash') && this.skillToggles?.['fools_guard'] && attacker) {
                    this._executeReaction('traitor', attacker);
                }
                return { damageDealt: 0, defenseSteps: [{ description: "Dodge", value: "Evaded", result: 0 }] };
            }
            if (!isMagic && this.rollForEffect(stats.parry, 'Parry')) {
                addToLog("You parried the attack!", "text-yellow-300");
                if (typeof animateTileHit === 'function') animateTileHit(this.x, this.y, { type: 'block' });
                if (typeof createFloatingText === 'function') createFloatingText(this.x, this.y, "PARRY!", "text-yellow-300", { large: true });
                if (attacker) {
                    attacker.attackParried = true;
                    this._executeReaction('parry', attacker);
                    if (this.skillToggles?.['quicksilver_reaction'] && this.mp >= 15) {
                        this._executeReaction('quicksilver', attacker);
                    }
                }
                return { damageDealt: 0, defenseSteps: [{ description: "Parry", value: "Negated", result: 0 }] };
            }
        }

        // 5. Buff Absorptions
        if (this.skillToggles?.['nihility_form']) currentDmg = Math.ceil(currentDmg * 0.75);
        if (this.statusEffects.buff_aqueous_aegis) {
            const blockedAmount = Math.floor(currentDmg * 0.65);
            currentDmg -= blockedAmount;
            defenseSteps.push({ description: "Aqueous Aegis", value: "-65%", result: currentDmg });
            addToLog(`The bubble bursts, absorbing <span class="text-white font-bold">${blockedAmount}</span> damage!`, "text-blue-300");
            if (typeof createFloatingText === 'function') createFloatingText(this.x, this.y, "🫧 Pop!", "text-cyan-300");
            delete this.statusEffects.buff_aqueous_aegis;
            this.statusEffects.cd_aqueous_aegis = {
                duration: 2, name: "Aegis Cooldown", icon: "⏳", description: "Cannot recast Aqueous Aegis."
            };
            if (typeof updateStatsView === 'function') updateStatsView();
        }

        // 6. Blocking
        if (stats.canBlock && penetration < 1.0 && this.rollForEffect(stats.block, 'Block')) {
            const dmgMult = this.skillToggles?.['lockdown'] ? 0.1 : 0.2;
            const blockedAmount = Math.floor(currentDmg * (1 - dmgMult));
            currentDmg = Math.floor(currentDmg * dmgMult);
            addToLog("Blocked! Damage reduced significantly.", "text-blue-300");
            if (typeof animateTileHit === 'function') animateTileHit(this.x, this.y, { type: 'block' });
            if (typeof createFloatingText === 'function') createFloatingText(this.x, this.y, "🛡️ BLOCK", "text-cyan-300");
            defenseSteps.push({ description: "Block", value: `-${blockedAmount}`, result: currentDmg });

            if (this.isSkillActive('connivers_backslash') && this.skillToggles?.['fools_guard'] && attacker) {
                this._executeReaction('traitor', attacker);
            }
        }

        // 7. Flat & Percentage Armor Reduction
        let effFlat = stats.flatDef;
        if (penetration > 0) effFlat -= Math.floor(effFlat * penetration);
        if (effFlat > 0) {
            currentDmg = Math.max(0, currentDmg - effFlat);
            defenseSteps.push({ description: "Flat Defense", value: `-${effFlat}`, result: currentDmg });
        }

        const effPercent = penetration > 0 ? stats.gearPercent * (1.0 - penetration) : stats.gearPercent;
        if (effPercent > 0) {
            currentDmg = Math.floor(currentDmg * (1 - effPercent));
            defenseSteps.push({ description: "Gear Mitigation", value: `-${(effPercent * 100).toFixed(0)}%`, result: currentDmg });
        }

        // 8. Gear Specialty Resists & Final Multiplier
        if (this.equippedArmor?.effect?.storm_insulation && (element === 'lightning' || element === 'wind')) {
            const reduction = Math.floor(currentDmg * 0.20);
            if (reduction > 0) {
                currentDmg -= reduction;
                defenseSteps.push({ description: "Storm Insulation", value: "-20%", result: currentDmg });
                addToLog(`The ${this.equippedArmor.name} grounds the strike! Damage reduced by ${reduction}.`, "text-yellow-300");
            }
        }

        if (this.equippedShield?.effect?.lesserResist && attacker?.rarityData) {
            if (['common', 'uncommon'].includes(attacker.rarityData.key)) {
                const reduction = Math.floor(currentDmg * this.equippedShield.effect.lesserResist);
                currentDmg -= reduction;
                defenseSteps.push({ description: "Lesser Resist", value: `-${(this.equippedShield.effect.lesserResist * 100).toFixed(0)}%`, result: currentDmg });
            }
        }

        if (stats.damageMultiplier !== 1.0) {
            currentDmg = Math.floor(currentDmg * stats.damageMultiplier);
            defenseSteps.push({ description: "Buffs/Resists", value: `x${stats.damageMultiplier.toFixed(2)}`, result: currentDmg });
        }

        // 9. Apply Damage
        const finalDamage = Math.max(0, currentDmg);
        this.hp = Math.max(0, this.hp - finalDamage);

        if (finalDamage > 0) {
            if (typeof animateTileHit === 'function') animateTileHit(this.x, this.y, { type: isCritical ? 'crit' : 'hit', element });
            if (typeof createFloatingText === 'function') {
                createFloatingText(this.x, this.y, isCritical ? `💥 -${finalDamage}` : `-${finalDamage}`, isCritical ? "text-red-400" : "text-red-300", { isCrit: isCritical });
            }
        }

        const dmgTypeStr = element !== 'none' ? ` ${ELEMENTS[element]?.name || element}` : (isMagic ? ' magical' : '');
        addToLog(`You take <span class="font-bold text-red-400">${finalDamage}</span>${dmgTypeStr} damage.`);

        // 10. Post-Damage Triggers & Reflections
        if (finalDamage > 0) {
            if (attacker?.isAlive?.() && attacker.statusEffects?.['jolted']) {
                const dischargeDmg = attacker.statusEffects['jolted'].damageSnapshot || 20;
                addToLog(`Static Pressure discharges on ${attacker.name}!`, "text-yellow-300 font-bold");
                attacker.takeDamage(dischargeDmg, { element: 'lightning', ignore_defense: true });
                if (typeof createFloatingText === 'function') createFloatingText(attacker.x, attacker.y, `⚡${dischargeDmg}`, "text-yellow-300");
                delete attacker.statusEffects['jolted'];
            }

            if (this.isSkillActive('magmatic_stress')) {
                this.combatTags = this.combatTags || {};
                this.combatTags.magmaDmg = (this.combatTags.magmaDmg || 0) + finalDamage;
                this.combatTags.magmaHits = (this.combatTags.magmaHits || 0) + 1;

                if (this.combatTags.magmaDmg >= 1000 || this.combatTags.magmaHits >= 5) {
                    if (typeof applyStatusEffect === 'function') {
                        applyStatusEffect(this, 'buff_magmatic_stress', {
                            duration: 2, name: "Heating Rock", icon: "🌋",
                            description: "Dmg +25%, Taken -25%, Knockback"
                        }, "Magmatic Stress");
                    }
                    addToLog(`${this.name}'s Magmatic Stress erupts!`, "text-orange-500 font-bold");
                    this.combatTags.magmaDmg = 0;
                    this.combatTags.magmaHits = 0;
                }
            }

            if (attacker?.isAlive?.()) {
                this._executeReaction('reflection', attacker, { damage: finalDamage, raw: Number(damage) || 0 });
                if (this.skillToggles?.['riposte']) this._executeReaction('vengeful_guard', attacker);

                if (this.equippedArmor?.effect?.shatterDamage) {
                    const dist = Math.max(Math.abs(this.x - attacker.x), Math.abs(this.y - attacker.y));
                    if (dist <= 1) {
                        const [minDmg, maxDmg] = this.equippedArmor.effect.shatterDamage;
                        const shatterDmg = Math.floor(Math.random() * (maxDmg - minDmg + 1)) + minDmg;
                        attacker.takeDamage(shatterDmg, { element: 'earth', ignore_defense: true }, this);
                        addToLog(`The Obsidian Golem Armor shatters, cutting ${attacker.name} for ${shatterDmg} damage!`, "text-gray-400 font-bold");
                        if (typeof createFloatingText === 'function') createFloatingText(attacker.x, attacker.y, `💥${shatterDmg}`, "text-gray-400");
                    }
                }
            }
        }

        if (typeof updateStatsView === 'function') updateStatsView();
        return { damageDealt: finalDamage, knockback: 0, defenseSteps };
    }

    _executeReaction(type, target, data = {}) {
        if (!target || !target.isAlive() || gameState.battleEnded) return;

        const weapon = this.equippedWeapon || WEAPONS['fists'];
        let delay = 200;
        let message = "";
        let action = null;

        switch (type) {
            case 'traitor':
                message = "Traitor's Riposte! You strike back!";
                action = () => {
                    const [min, max] = weapon.damage || [1, 4];
                    const dmg = Math.floor((rollDice(min, max, "Traitor Counter").total + this.physicalDamageBonus) * 0.5);
                    target.takeDamage(dmg, { element: this.weaponElement }, this);
                };
                break;

            case 'quicksilver':
                message = "Quicksilver Reflex! A flash of steel!";
                this.mp -= 15;
                action = () => {
                    const dmgMult = this.isSkillActive('royal_third_eye') ? 0.75 : 0.50;
                    const [min, max] = weapon.damage || [1, 4];
                    const dmg = Math.floor((rollDice(min, max, "Quicksilver").total + this.physicalDamageBonus) * dmgMult);
                    target.takeDamage(dmg, { element: this.weaponElement, ignore_defense: true }, this);
                };
                break;

            case 'vengeful_guard':
                if (this.mp < 10) return;
                this.mp -= 10;
                delay = 0;
                message = "Vengeful Guard! Counter-attack!";
                action = () => {
                    const dmg = Math.floor(this.totalStrength * 1.5);
                    target.takeDamage(dmg, { element: 'physical' }, this);
                };
                break;

            case 'reflection':
                delay = 0;
                action = () => {
                    let refDmg = 0;
                    let refEl = 'none';
                    let sourceName = '';
                    const rawDamage = Number(data.raw) || 0;

                    if (this.equippedArmor?.effect?.type === 'reflect') {
                        refDmg = rawDamage * (this.equippedArmor.effect.amount || 0);
                        refEl = this.armorElement;
                        sourceName = this.equippedArmor.name;
                    } else if (this.equippedShield?.effect?.type === 'reflect') {
                        refDmg = rawDamage * (this.equippedShield.effect.amount || 0);
                        refEl = this.shieldElement;
                        sourceName = this.equippedShield.name;
                    } else if (this.statusEffects.buff_ion_other) {
                        refDmg = rawDamage * 0.25;
                        refEl = 'lightning';
                        sourceName = 'Unstable Energy';
                    }

                    if (refDmg > 0) {
                        const res = target.takeDamage(Math.floor(refDmg), { element: refEl });
                        addToLog(`Your ${sourceName} reflects ${res.damageDealt} damage!`, 'text-orange-300');
                    }

                    if (this.race === 'Tiefling' && rawDamage > 0) {
                        const cost = this.level >= 20 ? 0 : 5;
                        if (this.mp >= cost) {
                            this.mp -= cost;
                            const tieflingDmg = Math.floor(rawDamage * 0.10);
                            if (tieflingDmg > 0) {
                                const res = target.takeDamage(tieflingDmg, { element: 'fire', ignore_defense: 1.0, isMagic: true });
                                addToLog(`Infernal Rebuke deals ${res.damageDealt}!`, 'text-orange-400');
                            }
                        }
                    }
                };
                break;

            case 'parry':
            default:
                delay = 300;
                message = "You launch a swift counter-attack!";
                action = () => {
                    const attackDice = [...(weapon.damage || [1, 4])];
                    if (this.race === 'Dwarf' && this.level >= 20) {
                        if (attackDice[1] === 6) attackDice[1] = 8;
                        else if (attackDice[1] === 8) attackDice[1] = 10;
                    }

                    let allowCrit = false;
                    if (this.statusEffects.buff_whetstone) {
                        if (this.statusEffects.buff_whetstone.diceStepUp) {
                            const steps = { 2: 4, 3: 4, 4: 6, 6: 8, 8: 10, 10: 12 };
                            if (steps[attackDice[1]]) attackDice[1] = steps[attackDice[1]];
                        }
                        if (this.statusEffects.buff_whetstone.critEnable) allowCrit = true;
                    }

                    let dmg = rollDice(attackDice[0], attackDice[1], "Parry Counter").total;
                    if (this.weaponElement !== 'none') dmg += rollDice(1, 8, "Element Bonus").total;
                    if (this.equippedShield?.effect?.parryDamage) {
                        const sDice = this.equippedShield.effect.parryDamage;
                        dmg += rollDice(sDice[0], sDice[1], "Shield Bonus").total;
                    }
                    if (this.statusEffects.buff_elemental_grease) {
                        const g = this.statusEffects.buff_elemental_grease;
                        dmg += rollDice(g.damage[0], g.damage[1], "Grease Bonus").total;
                    }

                    dmg = Math.floor(dmg * (1 + (this.physicalDamageBonus / 20))) + Math.floor(this.totalStrength / 5);

                    if (target.isMarked && target === gameState.markedTarget) {
                        dmg += rollDice(1, 8, "Mark Bonus").total;
                        allowCrit = true;
                    }

                    const critChance = this.critChance + 0.1 + (allowCrit ? 0.1 : 0);
                    if (this.rollForEffect(critChance, 'Parry Crit')) {
                        dmg = Math.floor(dmg * 1.5);
                        addToLog("CRITICAL COUNTER!", "text-red-400 font-bold");
                    }

                    const res = target.takeDamage(dmg, { element: this.weaponElement }, this);
                    addToLog(`Counter-attack hits for <span class="font-bold text-yellow-300">${res.damageDealt}</span>!`);

                    if (res.damageDealt > 0 && target.speciesData?.class !== 'Undead') {
                        let lifesteal = (weapon.class === 'Reaper' ? 0.1 : 0) + (weapon.effect?.lifesteal || 0);
                        const heal = Math.floor(res.damageDealt * lifesteal);
                        if (heal > 0) {
                            this.hp = Math.min(this.maxHp, this.hp + heal);
                            if (typeof updateStatsView === 'function') updateStatsView();
                            addToLog(`Drained ${heal} HP.`, "text-green-300");
                        }
                    }
                };
                break;
        }

        if (delay > 0) {
            if (message) setTimeout(() => addToLog(message, "text-yellow-300"), 50);
            setTimeout(() => {
                if (!gameState.battleEnded && target.isAlive()) {
                    action();
                    checkBattleStatus(true);
                }
            }, delay);
        } else {
            action();
            if (!gameState.battleEnded) checkBattleStatus(true);
        }
    }

    clone(snapshot = null) {
        const cloned = new Player(this.name, this.race, this._classKey);
        Object.assign(cloned, this);
        if (snapshot) {
            cloned.bonusVigor = snapshot.bonusVigor || 0;
            cloned.bonusFocus = snapshot.bonusFocus || 0;
            cloned.bonusStamina = snapshot.bonusStamina || 0;
            cloned.bonusStrength = snapshot.bonusStrength || 0;
            cloned.bonusIntelligence = snapshot.bonusIntelligence || 0;
            cloned.bonusLuck = snapshot.bonusLuck || 0;
            cloned.recalculateGrowthBonuses();
        }
        return cloned;
    }
}

// =============================================================================
// SECTION 3: ARTIFICER DRONE CLASS
// =============================================================================

class Drone extends Entity {
    constructor(playerRef) {
        super("Magic Drone");
        this.owner = playerRef;
        this.maxHp = Math.max(10, Math.floor(playerRef.maxHp * 0.5));
        this.hp = this.maxHp;
        this.intelligence = Math.floor(playerRef.intelligence * 0.5);
        this.focus = Math.floor(playerRef.focus * 0.5);
        this.defense = Math.floor((playerRef.physicalDefense || 0) * 0.5);
        this.movementSpeed = 2;
        this.x = -1;
        this.y = -1;
        this.damage = [1, 6];
    }

    get range() {
        const weaponRange = this.owner?.equippedWeapon?.range || 0;
        const catalystRange = this.owner?.equippedCatalyst?.range || 0;
        return Math.max(1, weaponRange, catalystRange);
    }

    attack(target) {
        if (!target || !target.isAlive()) return;

        const calcLog = { source: `${this.name} Attack`, targetName: target.name, steps: [] };
        const baseDamage = rollDice(this.damage[0], this.damage[1], `${this.name} Attack`).total;
        calcLog.baseDamage = baseDamage;
        calcLog.steps.push({ description: "Base Damage", value: baseDamage, result: baseDamage });

        const statMultiplier = 1 + (this.intelligence / 20);
        const damage = Math.floor(baseDamage * statMultiplier);
        calcLog.steps.push({ description: "Drone Int Multiplier", value: `x${statMultiplier.toFixed(2)}`, result: damage });

        addToLog(`${this.name} fires a beam at ${target.name}!`);
        if (typeof animateMagicAttack === 'function') {
            animateMagicAttack(this, target, { element: 'lightning' });
        }
        calcLog.steps.push({ description: "=== DEFENSE ===", value: "", result: "" });

        const damageResult = target.takeDamage(damage, { isMagic: true, element: 'none' });
        if (damageResult.defenseSteps) calcLog.steps = calcLog.steps.concat(damageResult.defenseSteps);

        calcLog.finalDamage = damageResult.damageDealt;
        logDamageCalculation(calcLog);
        addToLog(`The beam hits for <span class="font-bold text-cyan-400">${damageResult.damageDealt}</span> magical damage.`);
    }

    /**
     * Self-contained Drone damage handler (fixes crash from missing NpcAlly helper methods).
     */
    takeDamage(damage, options = {}) {
        const defenseSteps = [];
        let reduced = Number(damage) || 0;

        if (!options.ignore_defense && this.defense > 0) {
            reduced = Math.max(1, reduced - this.defense);
            defenseSteps.push({ description: "Drone Chassis", value: `-${this.defense}`, result: reduced });
        }

        const finalDamage = Math.max(0, Math.floor(reduced));
        this.hp = Math.max(0, this.hp - finalDamage);
        addToLog(`${this.name} takes <span class="font-bold text-red-400">${finalDamage}</span> damage.`);

        if (this.hp <= 0) {
            addToLog(`<span class="font-bold text-red-400">${this.name} shorts out and is destroyed!</span>`, "text-red-400");
            if (gameState.activeDrone === this) gameState.activeDrone = null;
            if (gameState.npcActiveDrone === this) gameState.npcActiveDrone = null;
        }

        if (gameState.currentView === 'battle' && typeof renderBattleGrid === 'function') {
            renderBattleGrid();
        }
        return { damageDealt: finalDamage, knockback: 0, defenseSteps };
    }
}

// =============================================================================
// SECTION 4: NPC ALLY CLASS & DIALOGUE HELPERS
// =============================================================================

function _determineDialogueType(name) {
    let baseGender = 'Neutral';
    if (NPC_RANDOM_NAMES.Male.includes(name)) baseGender = 'Male';
    else if (NPC_RANDOM_NAMES.Female.includes(name)) baseGender = 'Female';

    if (Math.random() < NPC_DIALOGUE.spiceChance) {
        const options = ['Male', 'Female', 'Neutral'].filter(g => g !== baseGender);
        return options[Math.floor(Math.random() * options.length)];
    }
    return baseGender;
}

function _getDialogue(ally, type, playerName = 'Adventurer') {
    const dialogueList = NPC_DIALOGUE[type] || [];
    const gendered = dialogueList.find(d => d.gender === ally.dialogueType) || dialogueList.find(d => d.gender === 'Neutral');
    const lines = gendered ? gendered.lines : ["I am currently unavailable."];
    const line = lines[Math.floor(Math.random() * lines.length)];
    return line.replace(/<AllyName>/g, ally.name).replace(/<PlayerName>/g, playerName);
}

function logAllyDialogueChance(ally, type) {
    if (!ally || !NPC_DIALOGUE.random_chance || typeof ally._getDialogue !== 'function') return false;
    const chance = NPC_DIALOGUE.random_chance[type] || 0;
    if (Math.random() < chance) {
        const dialogue = ally._getDialogue(type, player?.name);
        addToLog(`(${ally.name})<br>"${dialogue}"`, 'text-gray-400');
        return true;
    }
    return false;
}

class NpcAlly extends Entity {
    constructor(name, classKey, raceKey, playerLevel, backgroundKey, backgroundName) {
        super(name);
        this.x = -1;
        this.y = -1;
        this.isFled = false;
        this.isResting = false;
        this.isGhost = false;
        this.enchantments = {};

        this._classKey = classKey;
        const classData = CLASSES[classKey];
        this.raceKey = raceKey || 'Human';
        // Fixed: RACES keys are the race names themselves (no `.name` property on RACES entries)
        this.race = RACES[this.raceKey] ? this.raceKey : 'Human';
        this.backgroundKey = backgroundKey;
        this.background = backgroundName;
        this.class = classData ? classData.name : "Unknown Ally";

        this.level = Math.max(1, Math.floor((playerLevel || 1) * 0.95));
        if (playerLevel > 1 && this.level === playerLevel) this.level--;

        const raceStats = RACES[this.raceKey] || RACES['Human'];
        this.vigor = (raceStats.Vigor || 0) + (classData?.bonusStats?.Vigor || 0);
        this.focus = (raceStats.Focus || 0) + (classData?.bonusStats?.Focus || 0);
        this.stamina = (raceStats.Stamina || 0) + (classData?.bonusStats?.Stamina || 0);
        this.strength = (raceStats.Strength || 0) + (classData?.bonusStats?.Strength || 0);
        this.intelligence = (raceStats.Intelligence || 0) + (classData?.bonusStats?.Intelligence || 0);
        this.luck = (raceStats.Luck || 0) + (classData?.bonusStats?.Luck || 0);

        this.bonusVigor = 0;
        this.bonusFocus = 0;
        this.bonusStamina = 0;
        this.bonusStrength = 0;
        this.bonusIntelligence = 0;
        this.bonusLuck = 0;

        this.bonusHp = 0;
        this.bonusMp = 0;
        this.bonusPhysicalDefense = 0;
        this.bonusMagicalDefense = 0;
        this.bonusPhysicalDamage = 0;
        this.bonusMagicalDamage = 0;
        this.bonusEvasion = 0;
        this.bonusCritChance = 0;

        this._50PercentLogged = false;
        this._10PercentLogged = false;
        this.dialogueType = _determineDialogueType(name);

        this.racialPassive = (chance) => chance;
        this.signatureAbilityData = null;
        this.signatureAbilityUsed = false;
        this.signatureAbilityToggleActive = false;
        this.activeModeIndex = -1;
        this.npcAllyMarkedTarget = null;
        this.knownCookingRecipes = [];
        this.foodBuffs = {};
        this.spells = {};
        this.equipmentOrder = [];
        this.inventory = { items: {}, size: 10, stack: 10 };

        this.equippedWeapon = WEAPONS['fists'];
        this.equippedCatalyst = CATALYSTS['no_catalyst'];
        this.equippedArmor = ARMOR['travelers_garb'];
        this.equippedShield = SHIELDS['no_shield'];
        this.weaponElement = 'none';
        this.armorElement = 'none';
        this.shieldElement = 'none';

        this.calculateStats(playerLevel);

        if (classData?.startingEquipment) {
            Object.values(classData.startingEquipment).forEach(itemKey => {
                if (itemKey) this.equipItem(itemKey, true);
            });
        }
        if (classData?.startingSpells) {
            for (const spellKey in classData.startingSpells) {
                this.spells[spellKey] = { tier: classData.startingSpells[spellKey] };
            }
        }
        if (classData?.startingCookingRecipes) {
            this.knownCookingRecipes = [...classData.startingCookingRecipes];
        }

        this.updateAbilityReferences();
        this.seed = player ? player.seed : Math.floor(Math.random() * 1000000);
        this.recalculateGrowthBonuses();

        this.hp = this.maxHp;
        this.mp = this.maxMp;
        this.mpToggleThreshold = Math.floor(this.maxMp * 0.25);
    }

    hasSkill() { return false; }
    isSkillActive() { return false; }

    updateAbilityReferences() {
        this.racialPassive = RACES[this.raceKey]?.passive?.applyEffect || ((chance) => chance);
        const classData = this._classKey ? CLASSES[this._classKey] : null;
        this.signatureAbilityData = classData ? classData.signatureAbility : null;
    }

    get maxHp() {
        let finalHp = ((this.vigor + this.bonusVigor) * 5) + this.bonusHp;
        if (this.foodBuffs?.max_hp) finalHp *= this.foodBuffs.max_hp.value;
        return Math.floor(finalHp);
    }

    get maxMp() {
        let finalMp = ((this.focus + this.bonusFocus) * 5) + this.bonusMp;
        if (this.foodBuffs?.max_mp) finalMp *= this.foodBuffs.max_mp.value;
        return Math.floor(finalMp);
    }

    get physicalDefense() { return Math.floor(((this.stamina + this.bonusStamina) + (this.vigor + this.bonusVigor)) / 2) + this.bonusPhysicalDefense; }
    get magicalDefense() { return Math.floor(((this.stamina + this.bonusStamina) + (this.focus + this.bonusFocus)) / 2) + this.bonusMagicalDefense; }
    get physicalDamageBonus() { return (this.strength + this.bonusStrength) + this.bonusPhysicalDamage; }
    get magicalDamageBonus() { return (this.intelligence + this.bonusIntelligence) + this.bonusMagicalDamage; }
    get critChance() { return Math.min(0.3, (((this.luck + this.bonusLuck) * 0.5) / 100) + this.bonusCritChance); }
    get evasionChance() { return Math.min(0.2, (((this.luck + this.bonusLuck) * 0.5) / 100) + this.bonusEvasion); }
    get resistanceChance() {
        let baseResist = Math.min(0.5, (this.luck + this.bonusLuck) / 100);
        if (this.race === 'Clankers') {
            baseResist = Math.min(0.80, baseResist * (this.level >= 20 ? 2.0 : 1.5));
        }
        return baseResist;
    }

    rollForEffect(baseChance, debugPurpose = "Unknown Effect") {
        if (baseChance <= 0) return false;
        if (baseChance >= 1) return true;

        let mod = baseChance;
        if (this.race === 'Dragonborn') mod *= (this.level >= 20 ? 0.25 : 0.5);
        if (this.race === 'Human' && typeof this.racialPassive === 'function') mod = this.racialPassive(mod, this.level);

        if (Math.random() < mod) return true;

        if (this.race === 'Halfling') {
            const rerollChance = this.level >= 20 ? (1 / 6) : 0.10;
            if (Math.random() < rerollChance && Math.random() < mod) {
                addToLog(`${this.name}'s uncanny luck grants them a second chance... and it succeeds!`, "text-green-300");
                return true;
            }
        }
        return false;
    }

    recalculateGrowthBonuses() {
        Player.prototype.recalculateGrowthBonuses.call(this);
    }

    applyBonusForStat(stat, points, rng, isWretchProc = false) {
        Player.prototype.applyBonusForStat.call(this, stat, points, rng, isWretchProc);
    }

    calculateStats(playerLevel) {
        const oldLevel = this.level;
        this.level = Math.max(1, Math.floor((playerLevel || 1) * 0.95));
        if (playerLevel > 1 && this.level === playerLevel) this.level--;

        if (this.level > oldLevel && player) {
            const dialogue = this._getDialogue('LEVEL_UP', player.name);
            addToLog(`Your ally, ${this.name}, has grown stronger! They are now level ${this.level}.<br>"${dialogue}"`, 'text-blue-300');
        }

        const totalPoints = (this.level - 1) * 5;
        const allocation = NPC_STAT_ALLOCATIONS[this._classKey];
        if (!allocation || totalPoints <= 0) {
            this.bonusVigor = this.bonusFocus = this.bonusStamina = 0;
            this.bonusStrength = this.bonusIntelligence = this.bonusLuck = 0;
            this.mpToggleThreshold = Math.floor(this.maxMp * 0.25);
            return;
        }

        this.bonusVigor = Math.floor(totalPoints * allocation.Vigor);
        this.bonusFocus = Math.floor(totalPoints * allocation.Focus);
        this.bonusStamina = Math.floor(totalPoints * allocation.Stamina);
        this.bonusStrength = Math.floor(totalPoints * allocation.Strength);
        this.bonusIntelligence = Math.floor(totalPoints * allocation.Intelligence);
        this.bonusLuck = Math.floor(totalPoints * allocation.Luck);

        const remaining = totalPoints - (
            this.bonusVigor + this.bonusFocus + this.bonusStamina +
            this.bonusStrength + this.bonusIntelligence + this.bonusLuck
        );
        const sortedAlloc = Object.entries(allocation).sort((a, b) => b[1] - a[1]);

        for (let i = 0; i < remaining; i++) {
            const stat = sortedAlloc[i % sortedAlloc.length][0];
            this[`bonus${stat}`]++;
        }

        this.recalculateGrowthBonuses();
        this.mpToggleThreshold = Math.floor(this.maxMp * 0.25);
    }

    _getDialogue(type, playerName) {
        return _getDialogue(this, type, playerName);
    }

    _calculateClericHealAvg() {
        if (this._classKey !== 'cleric' || !this.signatureAbilityData) return 0;
        const catalyst = this.equippedCatalyst;
        if (!catalyst || catalyst.name === 'None') return 0;

        let diceCount = Math.min(7, 3 + Math.floor(this.level / 10) + (catalyst.effect?.spell_amp || 0));
        let avgHeal = Math.floor((diceCount * 4.5) * (1 + this.magicalDamageBonus / 20)) + Math.floor((this.intelligence + this.bonusIntelligence) / 5);
        if (this.race === 'Dragonborn') avgHeal = Math.floor(avgHeal * (this.level >= 20 ? 1.20 : 1.10));
        return Math.floor(avgHeal);
    }

    _calculateAvoidanceChances() {
        const shield = this.equippedShield;
        const armor = this.equippedArmor;
        const weapon = this.equippedWeapon;

        let dodge = this.evasionChance;
        let parry = (shield?.effect?.type === 'parry' ? shield.effect.chance : 0) + (weapon?.effect?.parry || 0);
        let block = (shield?.blockChance || shield?.effect?.blockChance || 0) + (armor?.blockChance || armor?.effect?.blockChance || 0);

        if (armor?.effect?.type === 'dodge') dodge += armor.effect.chance;
        else if (armor?.metallic) dodge *= 0.5;
        if (shield && ['Tower Greatshield', 'Heavy Slabshield'].includes(shield.name)) dodge *= 0.5;

        if (this.race === 'Elf' && (!armor || !armor.metallic)) dodge += Math.min(dodge * 0.5, 0.50);
        if (this.race === 'Beastkin') { dodge *= 1.25; parry *= 1.25; block *= 1.25; }

        if (this.statusEffects.buff_shroud || this.statusEffects.buff_voidwalker) dodge *= 1.5;
        if (this.statusEffects.buff_hermes) dodge *= 2;
        if (this.statusEffects.bonus_speed?.dodge) dodge += this.statusEffects.bonus_speed.dodge;
        if (this.statusEffects.slowed?.dodge) dodge = Math.max(0, dodge + this.statusEffects.slowed.dodge);
        if (this.statusEffects.clumsy?.dodge) dodge = Math.max(0, dodge + this.statusEffects.clumsy.dodge);

        return {
            dodge: Math.max(0, Math.min(0.95, dodge)),
            parry: Math.max(0, Math.min(0.95, parry)),
            block: Math.max(0, Math.min(0.95, block))
        };
    }

    _attemptAvoidance(chances, attacker) {
        if (attacker?.isAlive?.() && this.rollForEffect(chances.parry, 'Parry')) {
            attacker.attackParried = true;
            addToLog(`${this.name} parried ${attacker.name}'s attack!`, 'text-yellow-300 font-bold');
            this._handleParryCounterAttack(attacker);
            return true;
        }
        if (attacker && this.rollForEffect(chances.dodge, 'Dodge')) {
            attacker.attackParried = true;
            addToLog(`${this.name} dodged ${attacker.name}'s attack!`, 'text-teal-300 font-bold');
            return true;
        }
        if (this.rollForEffect(chances.block, 'Block')) {
            if (attacker) attacker.attackParried = true;
            addToLog(`${this.name} blocked the attack!`, 'text-cyan-400 font-bold');
            return true;
        }
        return false;
    }

    _handleParryCounterAttack(attacker) {
        setTimeout(() => {
            if (gameState.battleEnded || !attacker || !attacker.isAlive()) return;
            addToLog(`${this.name} launches a swift counter-attack!`, 'text-yellow-300');
            this._performAttack(attacker);
            if (!gameState.battleEnded) {
                checkBattleStatus(true);
                renderBattleGrid();
            }
        }, 300);
    }

    takeDamage(damage, options = {}) {
        const avoidance = this._calculateAvoidanceChances();
        const attacker = options.attacker || (options.element ? { element: options.element } : null);

        if (this._attemptAvoidance(avoidance, attacker)) {
            if (gameState.currentView === 'battle') renderBattleGrid();
            return { damageDealt: 0, knockback: 0, defenseSteps: [{ description: "Avoidance", value: "Negated", result: 0 }] };
        }

        const defenseSteps = [];
        const originalDamage = Number(damage) || 0;
        let currentDmg = originalDamage;

        // Barrier
        if (this.statusEffects.alchemical_barrier?.hp > 0) {
            const absorbed = Math.min(currentDmg, this.statusEffects.alchemical_barrier.hp);
            this.statusEffects.alchemical_barrier.hp -= absorbed;
            currentDmg -= absorbed;
            addToLog(`${this.name}'s alchemical barrier absorbs ${absorbed} damage!`, 'text-cyan-400');
            if (this.statusEffects.alchemical_barrier.hp <= 0) delete this.statusEffects.alchemical_barrier;
            if (currentDmg <= 0) return { damageDealt: 0, knockback: 0, defenseSteps };
        }

        const isMagic = Boolean((attacker?.element && attacker.element !== 'none') || options.isMagic || options.ignore_defense);

        // Vulnerabilities
        if (this.race === 'Orc') {
            if (!isMagic && !options.ignore_defense) currentDmg = Math.floor(currentDmg * 0.9);
            else if (isMagic && this.level < 20) currentDmg = Math.floor(currentDmg * 1.1);
        }
        if (this.statusEffects.buff_enrage && !isMagic && !options.ignore_defense) currentDmg = Math.floor(currentDmg * 1.5);
        if (this.statusEffects.elemental_vuln && attacker?.element === this.statusEffects.elemental_vuln.element) {
            currentDmg = Math.floor(currentDmg * 1.25);
        }

        // Defense & Mitigation
        if (!options.ignore_defense) {
            const flat = isMagic ? this.magicalDefense : this.physicalDefense;
            currentDmg = Math.max(0, currentDmg - flat);
            if (flat > 0) defenseSteps.push({ description: "Flat Defense", value: `-${flat}`, result: currentDmg });

            const shieldDef = isMagic ? (this.equippedShield?.magicDefense || 0) : (this.equippedShield?.defense || 0);
            const armorDef = isMagic ? (this.equippedArmor?.magicDefense || 0) : (this.equippedArmor?.defense || 0);
            let gearPct = Math.min(0.95, (shieldDef + armorDef) / 100);
            if (options.armorPierce) gearPct *= (1 - options.armorPierce);
            if (gearPct > 0) {
                currentDmg = Math.floor(currentDmg * (1 - gearPct));
                defenseSteps.push({ description: "Gear Mitigation", value: `-${(gearPct * 100).toFixed(0)}%`, result: currentDmg });
            }

            let buffMult = 1.0;
            if (attacker?.element && attacker.element !== 'none') {
                buffMult *= calculateElementalModifier(attacker.element, this.armorElement);
                buffMult *= calculateElementalModifier(attacker.element, this.shieldElement);
                if (attacker.element === 'void') buffMult *= 1.5;
            }
            if (this.statusEffects.stonehide) {
                const stoneMult = this.statusEffects.stonehide.multiplier;
                buffMult *= (typeof stoneMult === 'number' && stoneMult < 1) ? stoneMult : 0.80;
            }
            if (this.statusEffects.buff_defense) buffMult *= 0.70;
            if (this.statusEffects.buff_magic_defense && isMagic) buffMult *= 0.70;
            if (this.statusEffects.buff_titan) buffMult *= 0.70;
            if (this.statusEffects.buff_divine && isMagic) buffMult *= 0.40;
            if (this.statusEffects.tripped) buffMult *= 1.25;

            // Aegis of the Legion: allies within player's Lance range inherit Iron Bastion defense
            if (player?.isSkillActive('absolute_defense') && player.skillToggles?.['phalanx_formation'] && player.equippedWeapon?.class === 'Lance') {
                const lanceRange = typeof _getPlayerWeaponRange === 'function' ? _getPlayerWeaponRange() : (player.equippedWeapon.range || 1);
                const distToPlayer = Math.abs(this.x - player.x) + Math.abs(this.y - player.y);
                if (distToPlayer <= lanceRange) {
                    const legionMult = player.skillToggles?.['world_turtle_formation'] ? 0.50 : 0.70;
                    buffMult *= legionMult;
                    defenseSteps.push({ description: "Aegis of the Legion", value: `x${legionMult.toFixed(2)}`, result: "" });
                }
            }

            if (buffMult !== 1.0) {
                currentDmg = Math.floor(currentDmg * buffMult);
                defenseSteps.push({ description: "Defensive Buffs", value: `x${buffMult.toFixed(2)}`, result: currentDmg });
            }
        }

        const finalDamage = Math.max(0, Math.floor(currentDmg));
        this.hp = Math.max(0, this.hp - finalDamage);

        if (finalDamage > 0) {
            if (typeof animateTileHit === 'function') animateTileHit(this.x, this.y, { type: 'hit', element: attacker?.element || 'none' });
            if (typeof createFloatingText === 'function') createFloatingText(this.x, this.y, `-${finalDamage}`, "text-red-300");
        }

        const dmgType = (attacker?.element && attacker.element !== 'none')
            ? ` ${ELEMENTS[attacker.element]?.name || attacker.element}`
            : (isMagic ? ' magical' : '');
        addToLog(`${this.name} takes <span class="font-bold text-red-400">${finalDamage}</span>${dmgType} damage.`);

        // Reflect & Tiefling Rebuke
        if (attacker?.isAlive?.() && finalDamage > 0) {
            let refDmg = 0;
            let refEl = 'none';
            let refSource = '';

            if (this.equippedArmor?.effect?.type === 'reflect') {
                refDmg = Math.floor(originalDamage * (this.equippedArmor.effect.amount || 0));
                refSource = this.equippedArmor.name;
                refEl = this.armorElement;
            } else if (this.equippedShield?.effect?.type === 'reflect') {
                refDmg = Math.floor(originalDamage * (this.equippedShield.effect.amount || 0));
                refSource = this.equippedShield.name;
                refEl = this.shieldElement;
            }

            if (refDmg > 0) {
                const res = attacker.takeDamage(refDmg, { element: refEl });
                addToLog(`${this.name}'s ${refSource} reflects <span class="font-bold text-orange-400">${res.damageDealt}</span> damage!`, 'text-orange-300');
                if (!gameState.battleEnded) checkBattleStatus(true);
            }

            if (this.race === 'Tiefling' && attacker.isAlive()) {
                const cost = this.level >= 20 ? 0 : 5;
                if (this.mp >= cost) {
                    this.mp -= cost;
                    const rebate = Math.floor(finalDamage * 0.10);
                    if (rebate > 0) {
                        const res = attacker.takeDamage(rebate, { isMagic: true, element: 'fire', ignore_defense: 1.0 });
                        addToLog(`${this.name}'s infernal blood rebukes ${attacker.name} for <span class="font-bold text-red-500">${res.damageDealt}</span> fire damage!`, 'text-orange-400');
                        if (!gameState.battleEnded) checkBattleStatus(true);
                    }
                }
            }
        }

        // Flee & Health Warning Barks
        if (this.hp <= 0 && !this.isFled) {
            this.isFled = true;
            addToLog(`<span class="font-bold text-red-500">${this.name} has been defeated and fled!</span> "${this._getDialogue('FLEE', player?.name)}"`, "text-red-500");
        } else {
            const hpPercent = this.hp / Math.max(1, this.maxHp);
            if (hpPercent <= 0.10 && !this._10PercentLogged) {
                addToLog(`(${this.name}) CRITICAL HEALTH WARNING!<br>"${this._getDialogue('HP_10', player?.name)}"`, 'text-red-500');
                this._10PercentLogged = true;
                this._50PercentLogged = true;
            } else if (hpPercent <= 0.50 && !this._50PercentLogged) {
                addToLog(`(${this.name}) HEALTH ALERT!<br>"${this._getDialogue('HP_50', player?.name)}"`, 'text-yellow-400');
                this._50PercentLogged = true;
            } else if (hpPercent > 0.50) {
                this._10PercentLogged = false;
                this._50PercentLogged = false;
            }
        }

        if (gameState.currentView === 'battle') renderBattleGrid();
        return { damageDealt: finalDamage, knockback: 0, defenseSteps };
    }

    async attack(target) {
        if (!target || !target.isAlive()) return;

        const weaponRange = this.equippedWeapon?.range || 1;
        let distance = Math.abs(this.x - target.x) + Math.abs(this.y - target.y);

        if (distance > weaponRange) {
            await this.moveTowards(target);
            distance = Math.abs(this.x - target.x) + Math.abs(this.y - target.y);
        }

        if (distance <= weaponRange) await this._performAttack(target);
        else addToLog(`${this.name} cannot reach ${target.name}.`);
    }

    async _performAttack(target) {
        if (!target || !target.isAlive()) return;

        const weapon = this.equippedWeapon || WEAPONS['fists'];
        const messageLog = [];

        const attackDice = [...(weapon.damage || [1, 4])];
        if (this.race === 'Dwarf' && this.level >= 20) {
            if (attackDice[1] === 6) attackDice[1] = 8;
            else if (attackDice[1] === 8) attackDice[1] = 10;
        }

        let damage = rollDice(attackDice[0], attackDice[1], `${this.name} Attack`).total;
        const statBonus = this.physicalDamageBonus;
        damage = Math.floor(damage * (1 + statBonus / 20)) + Math.floor(statBonus / 5);

        const attackEffects = { element: this.weaponElement };
        if (this.race === 'Dragonborn') damage = Math.floor(damage * (this.level >= 20 ? 1.20 : 1.10));

        let critChance = this.critChance;
        const isMarked = target.isNpcMarked && target === this.npcAllyMarkedTarget;
        if (isMarked) {
            const markBonus = rollDice(1, 8, 'Ally Hunters Mark Bonus').total;
            damage += markBonus;
            messageLog.push(`Hunter's Mark adds ${markBonus} damage!`);
            critChance += 0.10;
        }

        const canCrit = weapon.class === 'Dagger' || Boolean(weapon.effect?.critChance) || isMarked;
        if (canCrit) {
            if (weapon.class === 'Dagger') critChance += 0.1;
            if (weapon.effect?.critChance) critChance += weapon.effect.critChance;
            if (this.rollForEffect(critChance, 'Ally Attack Crit')) {
                damage = Math.floor(damage * (weapon.effect?.critMultiplier || 1.5));
                messageLog.push("CRITICAL HIT!");
            }
        }

        if (target.x !== this.x) this.facing = target.x > this.x ? 1 : -1;
        const aDist = Math.abs(this.x - target.x) + Math.abs(this.y - target.y);
        const aEl = (this.weaponElement && this.weaponElement !== 'none') ? this.weaponElement : 'physical';
        const aStyle = typeof getWeaponAttackStyle === 'function'
            ? getWeaponAttackStyle(weapon, aDist)
            : (aDist > 1 ? 'projectile' : 'slash');

        if (aStyle === 'projectile' && typeof animateRangedProjectile === 'function') {
            await animateRangedProjectile(this, target, { element: aEl });
        } else if (typeof animateMeleeAttack === 'function') {
            await animateMeleeAttack(this, target, { style: aStyle, element: aEl });
        }

        const { damageDealt } = target.takeDamage(damage, attackEffects, this);
        addToLog(`${this.name} attacks ${target.name} with ${weapon.name} for <span class="font-bold text-yellow-300">${damageDealt}</span> damage. ${messageLog.join(' ')}`);

        if (damageDealt > 0 && target.speciesData?.class !== 'Undead') {
            const lifesteal = (weapon.class === 'Reaper' ? 0.1 : 0) + (weapon.effect?.lifesteal || 0);
            const heal = Math.floor(damageDealt * lifesteal);
            if (heal > 0) {
                this.hp = Math.min(this.maxHp, this.hp + heal);
                addToLog(`${this.name} drains <span class="font-bold text-green-400">${heal}</span> HP.`);
            }
        }

        // Paladin Divine Smite
        if (this._classKey === 'paladin' && this.signatureAbilityToggleActive && damageDealt > 0) {
            const catalyst = this.equippedCatalyst;
            if (catalyst && catalyst.name !== 'None' && this.mp >= 15) {
                this.mp -= 15;
                const smiteDice = Math.min(6, 2 + (catalyst.effect?.spell_amp || 0));
                const smiteDmg = rollDice(smiteDice, 8, `${this.name} Divine Smite`).total;
                const { damageDealt: finalSmite } = target.takeDamage(smiteDmg, { isMagic: true, element: 'light' });
                addToLog(`${this.name}'s Divine Smite erupts for <span class="font-bold text-yellow-200">${finalSmite}</span> Light damage!`, 'text-yellow-100');
                if (!target.isAlive()) checkBattleStatus(true);
            }
        }
    }

    async moveTowards(target) {
        if (this.statusEffects.rooted) {
            addToLog(`${this.name} is rooted and cannot move!`, "text-yellow-500");
            return;
        }

        let finalTarget = target;
        if (!finalTarget) {
            const enemies = currentEnemies.filter(e => e.isAlive());
            let minDst = Infinity;
            enemies.forEach(e => {
                const d = Math.abs(this.x - e.x) + Math.abs(this.y - e.y);
                if (d < minDst) { minDst = d; finalTarget = e; }
            });
        }
        if (!finalTarget) return;

        const isFlying = this.race === 'Pinionfolk';
        let moveDistance = 3;
        if (this.race === 'Elf' && (!this.equippedArmor || !this.equippedArmor.metallic)) {
            moveDistance += (this.level >= 20 ? 2 : 1);
        }
        if (this.statusEffects.drenched && player?.isSkillActive('crashing_wake')) {
            moveDistance = Math.ceil(moveDistance / 2);
        }

        const path = findPath({ x: this.x, y: this.y }, { x: finalTarget.x, y: finalTarget.y }, isFlying);
        if (!path || path.length <= 1) {
            addToLog(`${this.name} is blocked and cannot move!`);
            return;
        }

        const stepsToTake = Math.min(path.length - 1, moveDistance);
        const moveDelay = Math.max(50, 300 - (currentEnemies.length * 40));

        for (let i = 1; i <= stepsToTake; i++) {
            const nextStep = path[i];
            if (isCellBlocked(nextStep.x, nextStep.y, true, isFlying)) break;
            if (gameState.tempObstacles?.some(obs => obs.x === nextStep.x && obs.y === nextStep.y)) break;

            const trapIdx = gameState.gridObjects.findIndex(
                o => o.x === nextStep.x && o.y === nextStep.y && o.type === 'trap' && o.subtype === 'caltrops'
            );
            if (trapIdx !== -1 && !isFlying) {
                const trap = gameState.gridObjects[trapIdx];
                this.x = nextStep.x;
                this.y = nextStep.y;
                this.takeDamage(Math.max(1, Math.floor(this.maxHp * trap.damagePercent)), { ignore_defense: true });
                addToLog(`${this.name} steps on Caltrops!`, "text-red-400");
                gameState.gridObjects.splice(trapIdx, 1);
                if (gameState.currentView === 'battle') renderBattleGrid();
                if (typeof checkPortalEntry === 'function') checkPortalEntry(this);
                break;
            }

            this.x = nextStep.x;
            this.y = nextStep.y;
            if (gameState.currentView === 'battle') renderBattleGrid();
            if (typeof updateTotemAuras === 'function') updateTotemAuras(this);
            if (typeof checkPortalEntry === 'function' && checkPortalEntry(this)) break;

            await new Promise(resolve => setTimeout(resolve, moveDelay));

            const distAfter = Math.abs(this.x - finalTarget.x) + Math.abs(this.y - finalTarget.y);
            if (distAfter <= (this.equippedWeapon?.range || 1) || distAfter <= (this.equippedCatalyst?.range || 3)) break;
        }
    }

    clearBattleBuffs() {
        let cleared = false;
        this.statusEffects = this.statusEffects || {};
        for (const key in this.statusEffects) {
            if (this.statusEffects[key]?.source === 'equipment') continue;
            delete this.statusEffects[key];
            cleared = true;
        }
        this.npcAllyMarkedTarget = null;
        if (cleared && !this.isFled) addToLog(`Temporary effects on ${this.name} wear off.`, "text-gray-400");
    }

    clearFoodBuffs() {
        if (this.foodBuffs && Object.keys(this.foodBuffs).length > 0) {
            this.foodBuffs = {};
            addToLog(`The effects of ${this.name}'s last meal have worn off.`, "text-gray-400");
            this.hp = Math.min(this.hp, this.maxHp);
            this.mp = Math.min(this.mp, this.maxMp);
        }
    }

    clearEncounterBuffs() {
        if (!this.foodBuffs) return;
        let cleared = false;
        for (const key in this.foodBuffs) {
            this.foodBuffs[key].duration--;
            if (this.foodBuffs[key].duration <= 0) {
                delete this.foodBuffs[key];
                cleared = true;
            }
        }
        if (cleared) {
            addToLog(`The lingering effects of ${this.name}'s meal fade...`, "text-gray-400");
            this.hp = Math.min(this.hp, this.maxHp);
            this.mp = Math.min(this.mp, this.maxMp);
        }
    }

    equipItem(itemKey, silent = false) {
        const details = getItemDetails(itemKey);
        if (!details) return null;

        let itemType = null;
        if (WEAPONS[itemKey]) itemType = 'weapon';
        else if (CATALYSTS[itemKey]) itemType = 'catalyst';
        else if (SHIELDS[itemKey]) itemType = 'shield';
        else if (ARMOR[itemKey]) itemType = 'armor';

        if (itemType === 'armor') {
            if (this.equippedArmor?.name === details.name) return null;
            const oldKey = this.equippedArmor?.name !== ARMOR['travelers_garb'].name
                ? findKeyByInstance(ARMOR, this.equippedArmor)
                : null;
            this.equippedArmor = details;
            this.armorElement = this.enchantments[itemKey] || 'none';
            if (!silent) addToLog(`${this.name} equipped: ${details.name}.`, 'text-blue-300');
            return oldKey;
        }

        if (itemType === 'weapon' || itemType === 'catalyst' || itemType === 'shield') {
            let isTwoHanded = details.class === 'Hand-to-Hand' || Boolean(details.effect?.dualWield);
            if (isTwoHanded && details.class === 'Hand-to-Hand' && this.race === 'Beastkin') isTwoHanded = false;

            let unequippedKey = null;

            if (isTwoHanded) {
                if (this.equippedShield?.name !== SHIELDS['no_shield'].name) {
                    unequippedKey = this.unequipItem('shield', silent);
                }
                if (this.equippedCatalyst?.name !== CATALYSTS['no_catalyst'].name) {
                    const k2 = this.unequipItem('catalyst', silent);
                    if (!unequippedKey) unequippedKey = k2;
                }
            } else {
                let equipped2H = this.equippedWeapon?.class === 'Hand-to-Hand' || Boolean(this.equippedWeapon?.effect?.dualWield);
                if (equipped2H && this.equippedWeapon?.class === 'Hand-to-Hand' && this.race === 'Beastkin') equipped2H = false;
                if ((itemType === 'shield' || itemType === 'catalyst') && equipped2H) {
                    if (!silent) addToLog(`${this.name} cannot use a ${itemType} while wielding a 2H weapon.`, 'text-red-400');
                    return null;
                }

                // Enforce the 2-of-3 hand-slot rule (mirrors Player.equipItem)
                if (!Array.isArray(this.equipmentOrder)) this.equipmentOrder = [];
                const typeIdx = this.equipmentOrder.indexOf(itemType);
                if (typeIdx > -1) this.equipmentOrder.splice(typeIdx, 1);

                const isDefaultItem =
                    (itemType === 'catalyst' && itemKey === 'no_catalyst') ||
                    (itemType === 'shield' && itemKey === 'no_shield') ||
                    (itemType === 'weapon' && itemKey === 'fists');

                if (!isDefaultItem) {
                    if (this.equipmentOrder.length >= 2) {
                        const typeToUnequip = this.equipmentOrder.shift();
                        if (typeToUnequip && typeToUnequip !== itemType) {
                            unequippedKey = this.unequipItem(typeToUnequip, silent);
                        }
                    }
                    this.equipmentOrder.push(itemType);
                }
            }

            if (itemType === 'weapon') {
                if (this.equippedWeapon?.name !== WEAPONS['fists'].name && !unequippedKey) {
                    unequippedKey = findKeyByInstance(WEAPONS, this.equippedWeapon);
                }
                this.equippedWeapon = details;
                this.weaponElement = this.enchantments[itemKey] || 'none';
            } else if (itemType === 'catalyst') {
                if (this.equippedCatalyst?.name !== CATALYSTS['no_catalyst'].name && !unequippedKey) {
                    unequippedKey = findKeyByInstance(CATALYSTS, this.equippedCatalyst);
                }
                this.equippedCatalyst = details;
            } else if (itemType === 'shield') {
                if (this.equippedShield?.name !== SHIELDS['no_shield'].name) {
                    const prevShield = this.unequipItem('shield', true);
                    if (!unequippedKey) unequippedKey = prevShield;
                }
                this.equippedShield = details;
                this.shieldElement = this.enchantments[itemKey] || 'none';
                if (details.effect?.movement_speed) {
                    this.statusEffects = this.statusEffects || {};
                    this.statusEffects.bonus_speed = { move: details.effect.movement_speed, dodge: 0, duration: Infinity, source: 'equipment' };
                }
            }

            if (!silent) addToLog(`${this.name} equipped: ${details.name}.`, 'text-blue-300');
            return unequippedKey;
        }
        return null;
    }

    unequipItem(itemType, silent = false) {
        let oldKey = null;
        switch (itemType) {
            case 'weapon':
                if (!this.equippedWeapon || this.equippedWeapon.name === WEAPONS['fists'].name) return null;
                oldKey = findKeyByInstance(WEAPONS, this.equippedWeapon);
                this.equippedWeapon = WEAPONS['fists'];
                this.weaponElement = 'none';
                break;
            case 'catalyst':
                if (!this.equippedCatalyst || this.equippedCatalyst.name === CATALYSTS['no_catalyst'].name) return null;
                oldKey = findKeyByInstance(CATALYSTS, this.equippedCatalyst);
                this.equippedCatalyst = CATALYSTS['no_catalyst'];
                break;
            case 'armor':
                if (!this.equippedArmor || this.equippedArmor.name === ARMOR['travelers_garb'].name) return null;
                oldKey = findKeyByInstance(ARMOR, this.equippedArmor);
                this.equippedArmor = ARMOR['travelers_garb'];
                this.armorElement = 'none';
                break;
            case 'shield':
                if (!this.equippedShield || this.equippedShield.name === SHIELDS['no_shield'].name) return null;
                oldKey = findKeyByInstance(SHIELDS, this.equippedShield);
                if (this.equippedShield.effect?.movement_speed && this.statusEffects?.bonus_speed?.source === 'equipment') {
                    delete this.statusEffects.bonus_speed;
                }
                this.equippedShield = SHIELDS['no_shield'];
                this.shieldElement = 'none';
                break;
            default:
                return null;
        }

        if (Array.isArray(this.equipmentOrder)) {
            const typeIdx = this.equipmentOrder.indexOf(itemType);
            if (typeIdx > -1) this.equipmentOrder.splice(typeIdx, 1);
        }

        if (!silent && oldKey) addToLog(`${this.name} unequipped ${getItemDetails(oldKey)?.name || oldKey}.`, 'text-gray-400');
        return oldKey;
    }

    useItem(itemKey) {
        const details = getItemDetails(itemKey);
        if (!details || !this.inventory.items[itemKey] || this.inventory.items[itemKey] <= 0) {
            addToLog(`${this.name} tried to use ${itemKey}, but had none!`, 'text-red-400');
            return false;
        }

        this.inventory.items[itemKey]--;
        if (this.inventory.items[itemKey] <= 0) delete this.inventory.items[itemKey];
        addToLog(`${this.name} used a <span class="font-bold text-green-300">${details.name}</span>!`);

        let boostMult = 1.0;
        let durationMult = 1.0;
        if (player?.isSkillActive('iron_stomach')) { boostMult *= 1.25; durationMult *= 1.25; }
        if (player?.isSkillActive('apothecary_wisdom')) boostMult *= 1.25;

        if (details.type === 'healing') {
            const healAmount = Math.floor(details.amount * boostMult);
            this.hp = Math.min(this.maxHp, this.hp + healAmount);
            addToLog(`${this.name} recovers <span class="font-bold text-green-400">${healAmount}</span> HP.`, 'text-green-300');
            if (details.mp_restore) {
                const mpAmount = Math.floor(details.mp_restore * boostMult);
                this.mp = Math.min(this.maxMp, this.mp + mpAmount);
                addToLog(`${this.name} restores <span class="font-bold text-blue-400">${mpAmount}</span> MP.`, 'text-blue-300');
            }
        } else if (details.type === 'mana_restore') {
            const mpAmount = Math.floor(details.amount * boostMult);
            this.mp = Math.min(this.maxMp, this.mp + mpAmount);
            addToLog(`${this.name} restores <span class="font-bold text-blue-400">${mpAmount}</span> MP.`, 'text-blue-300');
        } else if (details.type === 'buff' && details.effect) {
            const buffData = { ...details.effect };
            if (buffData.duration && buffData.duration !== Infinity) {
                buffData.duration = Math.ceil(buffData.duration * durationMult);
            }
            this.statusEffects[details.effect.type] = buffData;
            addToLog(`${this.name} feels the effects of the ${details.name}!`, 'text-yellow-300');
        }

        renderBattleGrid();
        return true;
    }

    async castSpell(spellKey, target) {
        if (!target) return false;
        const spellData = SPELLS[spellKey];
        const allySpell = this.spells[spellKey];
        if (!spellData || !allySpell) return false;

        const tierIndex = allySpell.tier - 1;
        const spell = spellData.tiers[tierIndex];
        const catalyst = this.equippedCatalyst;
        if (!catalyst || catalyst.name === 'None') return false;

        let cost = spell.cost;
        if (catalyst.effect?.mana_discount) cost = Math.max(1, cost - catalyst.effect.mana_discount);
        if (this.equippedArmor?.effect?.mana_discount_flat) cost = Math.max(1, cost - this.equippedArmor.effect.mana_discount_flat);
        if (this.mp < cost) return false;

        this.mp -= cost;
        addToLog(`${this.name} casts <span class="font-bold text-purple-300">${spell.name}</span>!`);

        const diceCount = Math.min(
            spell.cap,
            spell.damage[0] + (catalyst.effect?.spell_amp || 0) + (this.equippedArmor?.effect?.spell_amp || 0)
        );
        const statBonus = this.magicalDamageBonus;

        // Healing Spell
        if (spellData.element === 'healing') {
            const baseHeal = rollDice(diceCount, spell.damage[1], `Ally Heal: ${spell.name}`).total;
            let heal = Math.floor(baseHeal * (1 + statBonus / 20)) + Math.floor(statBonus / 5);
            if (this.race === 'Dragonborn') heal = Math.floor(heal * (this.level >= 20 ? 1.20 : 1.10));

            target.hp = Math.min(target.maxHp, target.hp + heal);
            addToLog(`${this.name} heals ${target === player ? 'you' : target.name} for <span class="font-bold text-green-400">${heal}</span> HP.`, 'text-green-300');
            if (target === player) updateStatsView();
            else renderBattleGrid();
            return true;
        }

        // Offensive Spell
        if (!target.isAlive()) return false;
        const baseDmg = rollDice(diceCount, spell.damage[1], `${this.name} Spell`).total;
        let damage = Math.floor(baseDmg * (1 + statBonus / 20)) + Math.floor(statBonus / 5);
        if (this.race === 'Dragonborn') damage = Math.floor(damage * (this.level >= 20 ? 1.20 : 1.10));

        const spellCritChance = this.critChance + (catalyst.effect?.spell_crit_chance || 0);
        if (Math.random() < spellCritChance) {
            damage = Math.floor(damage * (catalyst.effect?.spell_crit_multiplier || 1.5));
            addToLog('A critical spell!', 'text-yellow-300');
        }

        const spellEffects = {
            isMagic: true,
            element: spellData.element,
            spell_penetration: catalyst.effect?.spell_penetration || 0
        };

        if (spellData.element === 'void' && this.rollForEffect(0.20 + (tierIndex * 0.05), 'Spell Void Bypass')) {
            spellEffects.ignore_defense = 0.20;
            addToLog(`${this.name}'s void spell distorts reality! (Ignores 20% Def)`, 'text-purple-500');
        }

        if (typeof animateMagicAttack === 'function') {
            await animateMagicAttack(this, target, { element: spellData.element, isAoE: spellData.type === 'aoe' });
        }

        const { damageDealt } = target.takeDamage(damage, spellEffects, this);
        addToLog(`It hits ${target.name} for <span class="font-bold text-purple-400">${damageDealt}</span> ${spellData.element} damage.`);

        if (damageDealt > 0 && target.isAlive()) {
            const rarityMap = { 'Broken': 0, 'Common': 1, 'Uncommon': 2, 'Rare': 3, 'Epic': 4, 'Legendary': 5 };
            const catTier = rarityMap[catalyst.rarity || 'Common'] || 1;

            switch (spellData.element) {
                case 'water':
                    applyStatusEffect(target, 'drenched', { duration: 3, move: -1, multiplier: 0.75 }, this.name);
                    break;
                case 'earth':
                    if (!target.statusEffects.paralyzed && this.rollForEffect(0.10 + (catTier * 0.05), 'Ally Earth Paralyze')) {
                        applyStatusEffect(target, 'paralyzed', { duration: 2 }, this.name);
                    }
                    break;
                case 'wind':
                    if (typeof applyKnockback === 'function') {
                        applyKnockback(target, this, 1);
                        addToLog(`${target.name} is blasted back by the gale!`, 'text-cyan-400');
                    }
                    break;
                case 'nature': {
                    const drain = Math.floor(damageDealt * (0.10 + (tierIndex * 0.05)));
                    if (drain > 0) {
                        this.hp = Math.min(this.maxHp, this.hp + drain);
                        addToLog(`${this.name} drains <span class="font-bold text-green-400">${drain}</span> HP.`, 'text-green-300');
                    }
                    break;
                }
                case 'light':
                    if (this.rollForEffect(0.20 + (catTier * 0.05), 'Ally Light Cleanse')) {
                        const debuffs = Object.keys(this.statusEffects).filter(k => ['poison', 'paralyzed', 'petrified', 'drenched', 'toxic'].includes(k));
                        if (debuffs.length > 0) {
                            delete this.statusEffects[debuffs[0]];
                            addToLog(`${this.name}'s light cleanses ${debuffs[0]}!`, 'text-yellow-200');
                        }
                    }
                    break;
            }
        }

        renderBattleGrid();
        return true;
    }
}