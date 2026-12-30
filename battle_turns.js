// battle_turns.js
// Part 4 of 4 of the split Battle System:
// Victory/defeat checks, loot generation, player/drone/NPC/enemy turn loops,
// revival & death sequence, respawn difficulty handling, and Graveyard logging.

// =============================================================================
// SECTION 1: VICTORY, DEFEAT CHECKS & LOOT
// =============================================================================

function checkVictory() {
    if (gameState.battleEnded) return true;
    if (!currentEnemies.every(e => !e.isAlive())) return false;

    gameState.battleEnded = true;
    restoreDefaultAffinities();
    gameState.activeDrone = null;
    gameState.npcActiveDrone = null;
    gameState.markedTarget = null;
    addToLog("All enemies defeated!", 'text-green-400 font-bold');

    if (gameState.currentBiome && preTrainingState === null && !gameState.isDungeon) {
        player.biomeClears = player.biomeClears || {};
        player.biomeClears[gameState.currentBiome] = (player.biomeClears[gameState.currentBiome] || 0) + 1;
    }

    const isTutorialBattle = tutorialState.isActive && tutorialState.sequence[tutorialState.currentIndex]?.trigger?.type === 'enemy_death';
    if (isTutorialBattle) {
        advanceTutorial();
        return true;
    }

    if (gameState.currentMap && gameState.currentEncounterType === 'boss') {
        addToLog("Boss defeated! The expedition is a success!", 'text-green-400 font-bold');
        setTimeout(() => endBiomeRun('victory'), 1500);
    } else {
        setTimeout(renderPostBattleMenu, 1000);
    }
    return true;
}

/**
 * Generates equipment, reagent, and essence drops from a slain enemy.
 * Single source of truth used by checkBattleStatus().
 */
function generateLoot(enemy) {
    if (!enemy?.lootTable) return;

    const weapon = player.equippedWeapon || WEAPONS['fists'];
    const masteryLootBonus = (enemy.speciesData?.key && typeof player.getBestiaryMasteryBonus === 'function')
        ? player.getBestiaryMasteryBonus(enemy.speciesData.key).loot
        : 0;

    for (const itemKey in enemy.lootTable) {
        const baseChance = enemy.lootTable[itemKey];
        const details = getItemDetails(itemKey);
        const luckBonus = Math.min(0.25, (player.totalLuck * 0.5) / 100);
        let finalChance = baseChance + luckBonus;

        if (player.foodBuffs?.loot_chance) finalChance *= player.foodBuffs.loot_chance.value;
        if (masteryLootBonus > 0) finalChance *= (1 + masteryLootBonus);

        const isGear = Boolean(WEAPONS[itemKey] || ARMOR[itemKey] || SHIELDS[itemKey] || CATALYSTS[itemKey]);
        if (weapon.effect?.lootBonus && isGear) finalChance *= 2.0;
        if (player.race === 'Dwarf' && isGear) finalChance *= 1.25;
        if (player.isSkillActive('dwarven_battle_arts') && weapon.class === 'Hammer' && isGear) {
            finalChance += player.isSkillActive('landslide_movement_arts') ? 0.15 : 0.10;
        }
        if (player.isSkillActive('scavengers_eye') && details && ['junk', 'food_ingredient', 'alchemy'].includes(details.type)) {
            finalChance += 0.10;
        }
        if (player.isSkillActive('essence_mastery') && details?.type === 'enchant') {
            finalChance *= 1.5;
        }

        if (player.rollForEffect(finalChance, 'Loot Drop')) {
            player.addToInventory(itemKey, 1, true);
        }
    }
}

function checkBattleStatus(isReaction = false) {
    if (gameState.battleEnded) return;

    const defeated = [];
    for (let i = currentEnemies.length - 1; i >= 0; i--) {
        const enemy = currentEnemies[i];
        if (enemy.hp > 0) continue;

        let revived = false;
        const preventRevive = Boolean(player.hasSkill('divine_blessing') && enemy.killedByLight);

        if (!preventRevive) {
            if (enemy.speciesData?.class === 'Undead' && !enemy.revived && enemy.ability !== 'alive_again') {
                addToLog(`${enemy.name} reforms from shattered bones!`, 'text-gray-400 font-bold');
                enemy.hp = Math.floor(enemy.maxHp * 0.5);
                enemy.revived = true;
                revived = true;
            } else if (enemy.ability === 'alive_again' && Math.random() < (enemy.reviveChance || 0)) {
                addToLog(`${enemy.name} rises again!`, 'text-purple-600 font-bold');
                enemy.hp = Math.floor(enemy.maxHp * 0.5);
                enemy.reviveChance /= 2;
                revived = true;
            }
        } else if (enemy.speciesData?.class === 'Undead' || enemy.ability === 'alive_again') {
            addToLog("Divine Blessing prevents the undead from rising!", "text-yellow-300");
        }

        if (revived) {
            renderBattleGrid();
            continue;
        }

        if (player.statusEffects?.swallowed?.source === enemy) {
            delete player.statusEffects.swallowed;
            addToLog("Your captor has fallen! You crawl free.", "text-green-400");
        }
        if (gameState.markedTarget === enemy) gameState.markedTarget = null;
        if (player.npcAlly?.npcAllyMarkedTarget === enemy) player.npcAlly.npcAllyMarkedTarget = null;

        defeated.push(enemy);
        currentEnemies.splice(i, 1);
    }

    if (defeated.length > 0) {
        renderBattleGrid();
        defeated.forEach(enemy => {
            addToLog(`<span class="font-bold text-green-400">${enemy.name} has been defeated!</span>`);
            if (preTrainingState !== null) return;

            const speciesKey = enemy.speciesData?.key;
            if (speciesKey === 'obsidian_pillar' || speciesKey === 'aurum_aegis_copy') return;

            const mult = (enemy.isBoss && !gameState.isDungeon) ? 5 : 1;

            // Track slain monsters & Bestiary Research Points
            if (speciesKey) {
                player.slainMonsters = player.slainMonsters || {};
                player.slainMonsters[speciesKey] = (player.slainMonsters[speciesKey] || 0) + 1;

                if (typeof recordBestiaryKill === 'function') {
                    const bUpdate = recordBestiaryKill(enemy, player);
                    if (bUpdate) {
                        if (bUpdate.discoveredElement && !bUpdate.isBoss) {
                            addToLog(`📖 Bestiary Variant Logged: <span class="font-bold text-cyan-300">${capitalize(bUpdate.discoveredElement)} ${bUpdate.speciesName}</span> (+${BESTIARY_CONFIG.variantDiscoveryBonus} RP)!`, 'text-cyan-200 text-xs');
                        }
                        if (bUpdate.newTier > bUpdate.oldTier) {
                            addToLog(`📚 Bestiary Updated: <span class="font-bold text-yellow-300">${bUpdate.speciesName}</span> reached <span class="font-bold text-purple-300">Tier ${bUpdate.newTier} (${bUpdate.tierVoice})</span>!`, 'text-purple-200 font-bold');
                        }
                        if (bUpdate.justMastered) {
                            addToLog(`🏆 TIER 5 RESEARCH COMPLETE: <span class="font-bold text-amber-300">${bUpdate.speciesName}</span>! Return to Town Square and speak with Betty to claim your Mastery Keepsake!`, 'text-amber-300 font-bold title-glow');
                        }
                    }
                }
            }

            // Progression Keys (Blacksmith / Sage Tower)
            let droppedKey = null;
            if (player.level >= 4) {
                player.killsSinceLevel4++;
                if (player.killsSinceLevel4 >= 5) {
                    if (player._classKey === 'ranger' || player._classKey === 'cook') {
                        const first = Math.random() < 0.5 ? 'blacksmith_key' : 'tower_key';
                        const second = first === 'blacksmith_key' ? 'tower_key' : 'blacksmith_key';
                        if (first === 'blacksmith_key' && !player.unlocks.hasBlacksmithKey) droppedKey = 'blacksmith_key';
                        else if (first === 'tower_key' && !player.unlocks.hasTowerKey) droppedKey = 'tower_key';
                        else if (second === 'blacksmith_key' && !player.unlocks.hasBlacksmithKey) droppedKey = 'blacksmith_key';
                        else if (second === 'tower_key' && !player.unlocks.hasTowerKey) droppedKey = 'tower_key';
                    } else if (MARTIAL_CLASSES.includes(player._classKey) && !player.unlocks.hasBlacksmithKey) {
                        droppedKey = 'blacksmith_key';
                    } else if (MAGIC_CLASSES.includes(player._classKey) && !player.unlocks.hasTowerKey) {
                        droppedKey = 'tower_key';
                    }
                }
            }
            if (player.level >= 7 && !droppedKey) {
                player.killsSinceLevel7++;
                if (player.killsSinceLevel7 >= 5) {
                    if (!player.unlocks.hasBlacksmithKey) droppedKey = 'blacksmith_key';
                    else if (!player.unlocks.hasTowerKey) droppedKey = 'tower_key';
                }
            }
            if (droppedKey) {
                player.addToInventory(droppedKey, 1, false);
                addToLog(`The fallen ${enemy.name} dropped a ${getItemDetails(droppedKey)?.name || droppedKey}!`, 'text-yellow-400 font-bold');
            }

            // Gold & XP Multipliers (Mercantile, Craftsmanship, Core Root, Dagger Trickshot)
            let goldMult = 1.0;
            let xpMult = 1.0;
            if (player.hasSkill('the_root')) xpMult += 0.05;
            if (player.hasSkill('coin_counters_eye')) goldMult += 0.05;
            if (player.hasSkill('mercantile_intuition')) goldMult += 0.05;
            if (player.isSkillActive('head_hunters_discipline')) { goldMult += 0.10; xpMult += 0.10; }
            if (player.isSkillActive('dwarven_battle_arts') && player.equippedWeapon?.class === 'Hammer') {
                goldMult += player.isSkillActive('landslide_movement_arts') ? 0.15 : 0.10;
            }
            if (player.isSkillActive('trickshot_rune') && player.skillToggles?.['daggershot_rune']) {
                goldMult += 0.15;
                xpMult += 0.15;
            }
            if (speciesKey && typeof player.getBestiaryMasteryBonus === 'function') {
                const masteryGold = player.getBestiaryMasteryBonus(speciesKey).gold;
                if (masteryGold > 0) goldMult += masteryGold;
            }

            const goldDrop = Math.floor((enemy.goldReward || 0) * mult * goldMult);
            const xpDrop = Math.floor((enemy.xpReward || 0) * mult * xpMult);
            player.gold += goldDrop;
            addToLog(`You found <span class="font-bold">${goldDrop}</span> G.`, 'text-yellow-400');
            player.gainXp(xpDrop);

            // Legacy Quest Progress
            if (speciesKey && enemy.rarityData?.name === 'Legendary' && !player.legacyQuestProgress[speciesKey]) {
                player.legacyQuestProgress[speciesKey] = true;
                addToLog(`*** LEGACY QUEST UPDATE: Legendary ${enemy.speciesData.name} slain! ***`, 'text-purple-300 font-bold');
            }

            // Standard Loot Drops (unified helper)
            generateLoot(enemy);

            // Olympus Mons Blueprint Drops
            if (gameState.currentDungeon === 'olympus_mons' && enemy.rarityData?.key !== 'legendary' && !enemy.isBoss) {
                const luckBonus = Math.min(0.05, (player.totalLuck * 0.5) / 100);
                const blueprints = [
                    'golden_harp_blueprint', 'minerva_aegis_blueprint', 'lightning_gambeson_blueprint',
                    'smithing_god_greatblade_blueprint', 'obsidian_golem_armor_blueprint', 'divine_copper_buckler_blueprint'
                ];
                blueprints.forEach(bp => {
                    if (!player.inventory.items[bp] && player.rollForEffect(0.02 + luckBonus, `${bp} Drop`)) {
                        player.addToInventory(bp, 1, true);
                    }
                });
            }

            // Recipe Drops (clamped to Tier 3 max so Tier 4–6 foes still drop Tier 3 recipes)
            const enemyTier = enemy.speciesData?.tier || 1;
            const recipeTier = Math.min(3, Math.max(1, enemyTier));
            const recipeChance = 0.05 + ((enemy.rarityData?.rarityIndex || 1) * 0.005) + Math.min(0.10, (player.totalLuck * 0.5) / 100);
            if (player.rollForEffect(recipeChance, 'Recipe Drop')) {
                const recipeType = Math.random() < 0.5 ? 'cooking' : 'alchemy';
                const pool = (RECIPE_DROPS_BY_TIER[recipeType]?.[recipeTier] || []).filter(rKey => {
                    const actualKey = ITEMS[rKey]?.recipeKey;
                    if (!actualKey) return false;
                    return recipeType === 'cooking'
                        ? !player.knownCookingRecipes.includes(actualKey)
                        : !player.knownAlchemyRecipes.includes(actualKey);
                });
                if (pool.length > 0) player.addToInventory(pool[Math.floor(Math.random() * pool.length)], 1, true);
            }

            // Seed Drops
            const seedChance = 0.10 + Math.min(0.15, (player.totalLuck * 0.5) / 100);
            if (player.rollForEffect(seedChance, 'Seed Drop')) {
                const weights = enemyTier === 1 ? [100, 0, 0] : (enemyTier === 2 ? [70, 30, 0] : (enemyTier === 3 ? [20, 80, 0] : (enemyTier === 4 ? [0, 70, 30] : [0, 30, 70])));
                const chosenRarity = choices(['Common', 'Uncommon', 'Rare'], weights);
                const seeds = Object.keys(ITEMS).filter(k => (ITEMS[k]?.type === 'seed' || ITEMS[k]?.type === 'sapling') && ITEMS[k]?.rarity === chosenRarity);
                if (seeds.length > 0) player.addToInventory(seeds[Math.floor(Math.random() * seeds.length)], 1, true);
            }

            // Casino Clue Drops
            if (player.unlocks.arcaneCasino) {
                const missing = ['ripped_paper_1', 'ripped_paper_2', 'ripped_paper_3', 'ripped_paper_4', 'ripped_paper_5']
                    .filter(c => !player.inventory.items[c]);
                if (missing.length > 0 && player.rollForEffect(0.05, 'Casino Clue Drop')) {
                    player.addToInventory(missing[Math.floor(Math.random() * missing.length)], 1, true);
                }
            }

            // Extermination Quest Progress
            if (player.activeQuest?.category === 'extermination') {
                const quest = getQuestDetails(player.activeQuest);
                if (quest && quest.target === speciesKey) {
                    player.questProgress += mult;
                    addToLog(`Quest progress: ${player.questProgress}/${quest.required}`, 'text-amber-300');
                }
            }
        });
    }

    // Lore hint for Zeus's Soul of Eternal Storm
    player.flags = player.flags || {};
    if (player.inventory.items['soul_of_eternal_storm'] && !player.flags.seenTranspositionLore) {
        addToLog("A strange resonance echoes from the Soul of Eternal Storm... Perhaps the Crones at the Witch's Coven know how to extract its true power.", "text-purple-400 font-bold italic");
        player.flags.seenTranspositionLore = true;
    }

    if (checkVictory()) {
        isProcessingAction = false;
        return;
    }

    // Ally defeat handling
    if (player.npcAlly && player.npcAlly.hp <= 0) {
        const allyName = player.npcAlly.name;
        addToLog(`<span class="font-bold text-red-500">${allyName} has been defeated and fled the battle!</span>`, "text-red-500");
        addToLog(`<span class="font-bold text-red-700">${allyName} is gone for good, taking all their equipment...</span>`, "text-red-700");
        player.npcAlly = null;
        player.encountersSinceLastPay = 0;
        renderBattleGrid();
    }
}

// =============================================================================
// SECTION 2: PLAYER TURN FINALIZATION & END-OF-TURN EFFECTS
// =============================================================================

function finalizePlayerAction() {
    gameState.action = null;
    gameState.spellToCast = null;
    gameState.itemToUse = null;
    gameState.pendingTarget = null;
    processInsatiableVoidEnd();

    if (gameState.battleEnded) {
        isProcessingAction = false;
        return;
    }

    if (!player.isAlive()) {
        checkPlayerDeath();
        if (!player.isAlive()) { isProcessingAction = false; return; }
    }

    if ($('#inventory-btn')) $('#inventory-btn').disabled = true;
    if ($('#character-sheet-btn')) $('#character-sheet-btn').disabled = true;

    if (gameState.isMovementOnlyTurn) gameState.isMovementOnlyTurn = false;

    if (player.curvedSwordMomentum > 0 && !player.hasHitEnemyThisTurn) {
        player.curvedSwordMomentum = Math.max(0, player.curvedSwordMomentum - 5);
        addToLog("Momentum fades...", "text-gray-400 text-xs italic");
    }
    player.hasHitEnemyThisTurn = false;

    // Extra Action Checks: Haste / Hermes / Avatar of Tempest / Swiftness
    if (player.statusEffects.buff_haste || player.statusEffects.buff_hermes) {
        const used = player.statusEffects.buff_haste?.turnUsed || player.statusEffects.buff_hermes?.turnUsed;
        if (!used) {
            if (player.statusEffects.buff_haste) player.statusEffects.buff_haste.turnUsed = true;
            if (player.statusEffects.buff_hermes) player.statusEffects.buff_hermes.turnUsed = true;
            addToLog("Your haste grants you another action!", "text-cyan-300");
            beginPlayerTurn();
            return;
        }
    }
    if (player.skillToggles?.['avatar_of_tempest'] && !player.encounterFlags?.tempestActionUsed) {
        player.encounterFlags = player.encounterFlags || {};
        player.encounterFlags.tempestActionUsed = true;
        addToLog("The tempest within grants you another action!", "text-cyan-300 font-bold");
        beginPlayerTurn();
        return;
    }
    if (player.statusEffects.buff_swiftness && !player.statusEffects.buff_swiftness.turnUsed && !gameState.battleEnded) {
        player.statusEffects.buff_swiftness.turnUsed = true;
        addToLog("Swiftness grants you a burst of speed!", "text-cyan-300");
        gameState.isMovementOnlyTurn = true;
        beginPlayerTurn();
        return;
    }

    if (player.encounterFlags) player.encounterFlags.tempestActionUsed = false;
    handlePlayerEndOfTurnEffects();
}

async function handlePlayerEndOfTurnEffects() {
    if (gameState.battleEnded && !gameState.playerIsDying) return;
    updateTotemAuras(player);

    const advanceTurn = () => {
        isProcessingAction = false;
        gameState.isPlayerTurn = false;
        if (gameState.activeDrone?.isAlive()) setTimeout(() => droneTurn(gameState.activeDrone, 'startNpcTurn'), 100);
        else if (player.npcAlly?.hp > 0 && !player.npcAlly.isFled && player.npcAlly.x !== -1) setTimeout(startNpcTurn, 100);
        else if (gameState.npcActiveDrone?.isAlive()) setTimeout(() => droneTurn(gameState.npcActiveDrone, 'enemyTurn'), 100);
        else setTimeout(enemyTurn, 100);
    };

    // 1. Spritefires (Valkyrie of Flame minions)
    const spritefires = gameState.gridObjects.filter(o => o.subtype === 'spritefire');
    if (spritefires.length > 0) {
        const attacked = new Set();
        spritefires.forEach(sprite => {
            const range = sprite.weaponSnapshot?.range || 1;
            const candidates = currentEnemies.filter(e => e.isAlive() && (Math.abs(e.x - sprite.x) + Math.abs(e.y - sprite.y)) <= range);
            const victim = candidates.find(e => !attacked.has(e)) || candidates[0];
            if (!victim) return;
            attacked.add(victim);

            const [dCount, dSides] = sprite.weaponSnapshot?.damage || [1, 5];
            const maxRoll = dCount * dSides;
            const statBonus = sprite.statBonusSnapshot || 0;
            const scaledMax = Math.floor(maxRoll * (1 + statBonus / 20)) + Math.floor(statBonus / 5);
            const dmg = Math.max(1, Math.floor(scaledMax * 0.5));
            victim.takeDamage(dmg, { element: 'fire' }, player);
            addToLog(`Spritefire burns ${victim.name} for ${dmg}!`, "text-orange-200");

            if (player.isSkillActive('corona_ballet') && !gameState.gridObjects.some(o => o.x === victim.x && o.y === victim.y)) {
                gameState.gridObjects.push({ type: 'trap', subtype: 'unstable_fire', x: victim.x, y: victim.y, duration: 2, damageSnapshot: dmg, emoji: '🔥', name: 'Unstable Fire' });
            }
            if (!victim.isAlive()) checkBattleStatus(true);
        });
        if (checkVictory()) return;
    }

    // 1B. Lithic Sovereign Totem Stela Earth Tremor Pulse (Radius 2)
    const totems = gameState.gridObjects.filter(o => o.type === 'totem' && o.subtype === 'lithic_sovereign');
    if (totems.length > 0) {
        totems.forEach(totem => {
            const nearby = currentEnemies.filter(e =>
                e.isAlive() && (Math.abs(e.x - totem.x) + Math.abs(e.y - totem.y)) <= (totem.radius || 2)
            );
            if (nearby.length === 0) return;
            const pulseDmg = rollDice(1, 8, 'Totem Tremor').total + Math.floor((player.magicalDamageBonus || 0) / 2);
            addToLog("The Totem Stela sends a shockwave through the earth!", "text-orange-400 font-bold");
            nearby.forEach(e => {
                e.takeDamage(pulseDmg, { element: 'earth', isMagic: true }, player);
                if (!e.isAlive()) checkBattleStatus(true);
            });
        });
        if (checkVictory()) return;
    }

    // 2. Sanctuary & Banquet Standing Effects
    if (gameState.gridObjects.some(o => o.x === player.x && o.y === player.y && o.subtype === 'sanctuary')) {
        player.hp = Math.min(player.maxHp, player.hp + Math.floor(player.maxHp * 0.05));
        CLEANSABLE_DEBUFFS.forEach(d => delete player.statusEffects[d]);
        addToLog("Sanctuary heals and purifies you.", "text-yellow-200");
    }
    if (gameState.gridObjects.some(o => o.x === player.x && o.y === player.y && o.subtype === 'banquet_table')) {
        const heal = Math.floor(player.maxHp * 0.20);
        player.hp = Math.min(player.maxHp, player.hp + heal);
        applyStatusEffect(player, 'buff_valhalla', { name: "Einherjar's Vigor", type: 'buff', duration: 4, icon: '🍺', atkMult: 1.20, defense_multiplier: 1.20, move: 1 }, player.name);
        addToLog(`You feast at the Banquet of Einherjar! (+${heal} HP)`, "text-yellow-200 font-bold");
    }

    if (gameState.tempObstacles?.length > 0) {
        gameState.tempObstacles.forEach(obs => obs.duration--);
        gameState.tempObstacles = gameState.tempObstacles.filter(obs => obs.duration > 0);
    }

    // 3. Toggle Upkeeps (fixed Crimson Feast single 10 MP deduction)
    if (player.skillToggles?.['nihility_form']) {
        if (player.hp > 25 && player.mp >= 25) { player.hp -= 25; player.mp -= 25; }
        else { player.skillToggles['nihility_form'] = false; addToLog("Nihility Form ends.", "text-purple-400"); }
    }

    const toggleCosts = [
        { key: 'assassins_gambit', cost: 10 }, { key: 'pure_elegance', cost: 15 },
        { key: 'mana_steel_aura', cost: 20 }, { key: 'force_switch_blade', cost: 10 },
        { key: 'titan_swing', cost: 10 }, { key: 'lockdown', cost: 15 },
        { key: 'iron_mountain', cost: 5 }, { key: 'tectonic_edge', cost: 15 },
        { key: 'crucible_of_the_beast', cost: 10 }, { key: 'entropy_edge', cost: 20 },
        { key: 'take_flight', cost: 10 }, { key: 'cyclone_mantle', cost: 20 },
        { key: 'zephyrs_edge', cost: 25 }, { key: 'avatar_of_tempest', cost: 20 }
    ];
    toggleCosts.forEach(t => {
        if (!player.skillToggles?.[t.key]) return;
        if (player.mp >= t.cost) player.mp -= t.cost;
        else { player.skillToggles[t.key] = false; addToLog(`${t.key} deactivated (Low MP).`, "text-red-400"); }
    });

    if (player.skillToggles?.['entropy_edge'] && player.weaponElement !== 'void') player.skillToggles['entropy_edge'] = false;

    let bloodSynergyActive = false;
    if (player.skillToggles?.['rite_old_gods']) {
        const hpCost = Math.floor(player.hp * 0.10);
        const mpGain = Math.floor(player.maxMp * 0.10);
        if (player.hp > hpCost) {
            player.hp -= hpCost;
            player.mp = Math.min(player.maxMp, player.mp + mpGain);
            addToLog(`Rite of the Old Gods: -${hpCost} HP, +${mpGain} MP`, "text-purple-300 text-xs");
            if (player.skillToggles?.['crimson_feast']) bloodSynergyActive = true;
        } else {
            player.skillToggles['rite_old_gods'] = false;
            addToLog("Rite deactivated (Health too critical).", "text-red-400");
        }
    }
    if (player.skillToggles?.['crimson_feast'] && !bloodSynergyActive) {
        if (player.mp >= 10) player.mp -= 10;
        else { player.skillToggles['crimson_feast'] = false; addToLog("Crimson Feast deactivated (Insufficient MP).", "text-red-400"); }
    }
    if (player.skillToggles?.['divine_unalloyed_soul']) {
        if (player.hp > 25 && player.mp >= 25) { player.hp -= 25; player.mp -= 25; }
        else player.skillToggles['divine_unalloyed_soul'] = false;
    }

    // 4. Passive Regeneration (Stances, Racial, Gear, Food, Ingrain)
    if (player.skillToggles?.['void_trance'] && player.mp < player.maxMp) {
        const gain = Math.min(Math.floor(player.maxMp * 0.20), player.maxMp - player.mp);
        player.mp += gain;
        addToLog(`Meditate restores <span class="font-bold text-blue-300">${gain}</span> MP.`, "text-blue-200");
    }
    if (player.skillToggles?.['vital_stasis'] && player.hp < player.maxHp) {
        const gain = Math.min(Math.floor(player.maxHp * 0.05), player.maxHp - player.hp);
        player.hp += gain;
        addToLog(`Catnap restores <span class="font-bold text-green-300">${gain}</span> HP.`, "text-green-200");
    }
    if (player.race === 'Aasimar' && player.hp < player.maxHp) {
        player.hp = Math.min(player.maxHp, player.hp + Math.floor(player.maxHp * (player.level >= 20 ? 0.05 : 0.02)));
    }

    const gearHpRegen = (player.equippedWeapon?.effect?.hp_regen_percent || 0) + (player.equippedShield?.effect?.hp_regen_percent || 0) + (player.equippedArmor?.effect?.hp_regen_percent || 0) + (player.equippedCatalyst?.effect?.hp_regen_percent || 0) + (player.foodBuffs?.hp_regen_percent?.value || 0);
    const gearMpRegen = (player.equippedWeapon?.effect?.mp_regen_percent || 0) + (player.equippedShield?.effect?.mp_regen_percent || 0) + (player.equippedArmor?.effect?.mp_regen_percent || 0) + (player.equippedCatalyst?.effect?.mp_regen_percent || 0) + (player.foodBuffs?.mp_regen_percent?.value || 0);
    if (gearHpRegen > 0 && player.hp < player.maxHp) player.hp = Math.min(player.maxHp, player.hp + Math.floor(player.maxHp * gearHpRegen));
    if (gearMpRegen > 0 && player.mp < player.maxMp) player.mp = Math.min(player.maxMp, player.mp + Math.floor(player.maxMp * gearMpRegen));

    if (player.statusEffects.buff_ingrain && player.hp < player.maxHp) {
        let amt = rollDice(1, 6, 'Ingrain').total;
        if (player.statusEffects?.buff_fertilized) amt = Math.floor(amt * (player.statusEffects.buff_fertilized.healMultiplier || 1.5));
        player.hp = Math.min(player.maxHp, player.hp + amt);
    }
    if (player.statusEffects.buff_mother_nature) {
        const amt = rollDice(1, 8, 'Mother Nature').total;
        const hpAmt = player.statusEffects?.buff_fertilized
            ? Math.floor(amt * (player.statusEffects.buff_fertilized.healMultiplier || 1.5))
            : amt;
        player.hp = Math.min(player.maxHp, player.hp + hpAmt);
        player.mp = Math.min(player.maxMp, player.mp + amt);
    }

    // 5. Status Durations & Standard DoTs
    const effects = player.statusEffects;
    for (const key in effects) {
        if (key === 'divine_ichor_poison') continue; // Ticked once outside loop below

        if (effects[key]?.duration && effects[key].duration !== Infinity) {
            effects[key].duration--;
            if (effects[key].duration <= 0) {
                if (key === 'preparing_feast') {
                    delete effects[key];
                    addToLog("The Banquet is served!", "text-yellow-300 font-bold");
                    gameState.gridObjects.push({ type: 'structure', subtype: 'banquet_table', name: "Banquet of Einherjar", x: player.x, y: player.y, emoji: '🍖', duration: 4 });
                    const heal = Math.floor(player.maxHp * 0.50);
                    player.hp = Math.min(player.maxHp, player.hp + heal);
                    applyStatusEffect(player, 'buff_valhalla', { name: "Einherjar's Vigor", type: 'buff', duration: 3, icon: '🍺', atkMult: 1.20, defense_multiplier: 1.20, move: 1 }, player.name);
                    continue;
                }
                if (key === 'void_feedback') restoreDefaultAffinities();
                else delete effects[key];
                continue;
            }
        }
        if (key === 'poison') player.hp = Math.max(0, player.hp - Math.floor(player.maxHp * 0.05));
        if (key === 'toxic') player.hp = Math.max(0, player.hp - Math.floor(player.maxHp * 0.10));
        if (key === 'swallowed') player.hp = Math.max(0, player.hp - Math.floor(player.maxHp * 0.10));
        if (key === 'bleeding') player.hp = Math.max(0, player.hp - (effects[key].damage || Math.ceil(player.level / 2)));
    }

    // Fixed: Divine Ichor poison ticks ONCE per turn instead of once per status effect
    if (effects.divine_ichor_poison) {
        const eff = effects.divine_ichor_poison;
        const dmg = eff.damagePerTurn || 1;
        player.hp = Math.max(0, player.hp - dmg);
        addToLog(`The Divine Ichor burns you for ${dmg} damage!`, 'text-red-500');

        if (eff.source && currentEnemies.includes(eff.source) && eff.source.hp > 0) {
            eff.source.hp = Math.min(eff.source.maxHp, eff.source.hp + dmg);
            addToLog(`${eff.source.name} absorbs the spilled Ichor (+${dmg} HP)!`, 'text-green-400');
        }
        eff.duration--;
        if (eff.duration <= 0) {
            delete effects.divine_ichor_poison;
            addToLog("The golden blood flakes off and fades away.", 'text-gray-400');
        }
    }

    updateStatsView();

    // 6. Death / Revival Gate
    if (player.hp <= 0) {
        await checkPlayerDeath();
        if (player.hp <= 0) { isProcessingAction = false; return; }
        gameState.battleEnded = false;
        gameState.playerIsDying = false;
        renderBattleGrid();
        updateStatsView();
    }

    if (checkVictory()) return;
    advanceTurn();
}

const handlePlayerEndOfTurn = handlePlayerEndOfTurnEffects;

// =============================================================================
// SECTION 3: DRONE, NPC ALLY & ENEMY TURN LOOPS
// =============================================================================

async function droneTurn(droneInstance, nextTurnKey) {
    const callNext = () => {
        if (!gameState.battleEnded && typeof window[nextTurnKey] === 'function') {
            setTimeout(window[nextTurnKey], 150);
        }
    };

    if (gameState.battleEnded || !droneInstance || !droneInstance.isAlive()) {
        callNext();
        return;
    }

    addToLog(`${droneInstance.name}'s turn! (Range: ${droneInstance.range})`, 'text-cyan-300');

    let nearest = null;
    let minDist = Infinity;
    let bestPath = null;

    currentEnemies.forEach(enemy => {
        if (!enemy.isAlive()) return;
        const dist = Math.abs(droneInstance.x - enemy.x) + Math.abs(droneInstance.y - enemy.y);
        const path = findPath({ x: droneInstance.x, y: droneInstance.y }, { x: enemy.x, y: enemy.y });
        if (path && dist < minDist) { minDist = dist; nearest = enemy; bestPath = path; }
    });

    if (nearest) {
        let currentDist = Math.abs(droneInstance.x - nearest.x) + Math.abs(droneInstance.y - nearest.y);
        if (currentDist > droneInstance.range && bestPath?.length > 1) {
            const steps = Math.min(bestPath.length - 1, droneInstance.movementSpeed);
            for (let i = 1; i <= steps; i++) {
                const next = bestPath[i];
                if (isCellBlocked(next.x, next.y, false, false)) break;
                droneInstance.x = next.x;
                droneInstance.y = next.y;
                renderBattleGrid();
                await new Promise(r => setTimeout(r, 220));
                currentDist = Math.abs(droneInstance.x - nearest.x) + Math.abs(droneInstance.y - nearest.y);
                if (currentDist <= droneInstance.range) break;
            }
        }
        if (currentDist <= droneInstance.range) {
            droneInstance.attack(nearest);
            if (!gameState.battleEnded) checkBattleStatus(true);
        }
    }

    callNext();
}

function handleEnemyEndOfTurn(enemy) {
    if (gameState.battleEnded || !enemy || !enemy.isAlive()) return;

    // 1. Frozen Mist
    if (gameState.gridObjects.some(o => o.subtype === 'frozen_mist' && o.x === enemy.x && o.y === enemy.y)) {
        if (!enemy.statusEffects.frostbite) enemy.statusEffects.frostbite = { name: "Frostbite", duration: 3, stacks: 0, multiplier: 1.05 };
        enemy.statusEffects.frostbite.stacks += 1;
        enemy.statusEffects.frostbite.duration = 3;
        addToLog(`${enemy.name} shivers in the Frozen Mist. (Frostbite x${enemy.statusEffects.frostbite.stacks})`, 'text-cyan-300');
        if (enemy.statusEffects.frostbite.stacks >= 5 && !enemy.speciesData?.status_immunities?.includes('frozen')) {
            delete enemy.statusEffects.frostbite;
            enemy.statusEffects.frozen = { name: "Frozen", duration: 3, icon: '❄️', description: "Stunned. Unable to act." };
            addToLog(`${enemy.name} freezes solid!`, 'text-cyan-400 font-bold');
        }
    }

    // 2. Miasma of Decay
    if (gameState.gridObjects.some(o => o.subtype === 'poison_mist' && o.x === enemy.x && o.y === enemy.y)) {
        if (!enemy.statusEffects.decaying_poison) enemy.statusEffects.decaying_poison = { stacks: 0, duration: 5 };
        enemy.statusEffects.decaying_poison.stacks = Math.min(3, enemy.statusEffects.decaying_poison.stacks + 1);
        enemy.statusEffects.decaying_poison.duration = 5;
        addToLog(`${enemy.name} inhales the miasma. (Decay x${enemy.statusEffects.decaying_poison.stacks})`, 'text-green-300');
    }

    // 3. Blooming Powder
    if (gameState.gridObjects.some(o => o.subtype === 'blooming_powder' && o.x === enemy.x && o.y === enemy.y)) {
        const amp = (player.equippedCatalyst?.effect?.spell_amp || 0) + (player.equippedArmor?.effect?.spell_amp || 0);
        const roll = rollDice(1 + Math.floor(amp / 2), getNatureDiceSize(8), 'Bloom Damage');
        const bloomDmg = Math.floor(roll.total * (1 + player.magicalDamageBonus / 20));
        const res = enemy.takeDamage(bloomDmg, { element: 'nature', isMagic: true }, player);
        addToLog(`${enemy.name} is choked by the pollen! <span class="font-bold text-pink-300">-${res.damageDealt}</span>`, "text-pink-400");
    }

    // 4. Tile Traps / Hazards
    const trap = gameState.gridObjects.find(o => (o.type === 'trap' || o.type === 'hazard') && o.x === enemy.x && o.y === enemy.y);
    if (trap) {
        if (trap.subtype === 'magma') {
            const roll = rollDice(trap.diceCount || 1, trap.diceSides || 6, 'Magma Burn');
            enemy.takeDamage(roll.total + (trap.flatDamageBonus || 0), { element: 'fire', ignore_defense: true });
            addToLog(`${enemy.name} burns in the magma!`, "text-orange-500");
        } else if (trap.subtype === 'sanctuary' && enemy.speciesData?.class === 'Undead') {
            enemy.takeDamage(Math.max(1, Math.floor(enemy.maxHp * 0.10)), { element: 'light', ignore_defense: true });
            enemy.killedByLight = enemy.hp <= 0;
            addToLog(`${enemy.name} burns in the Holy Light!`, "text-yellow-300 font-bold");
        } else if (trap.subtype === 'thorny_vine') {
            enemy.takeDamage(Math.max(1, Math.floor(enemy.maxHp * 0.05)), { ignore_defense: true });
            if (Math.random() < 0.20) {
                applyStatusEffect(enemy, 'poison', { duration: 4, damage: Math.max(1, Math.floor(enemy.maxHp * (enemy.isBoss ? 0.01 : 0.05))), source: 'Thorny Vine' }, "Thorny Vine");
            }
        }
    }

    // 5. Lingering Magma & Symbiosis Helper
    if (enemy.statusEffects.lingering_magma) {
        const magDmg = Math.floor(rollDice(2, 4, 'Lingering Magma').total * (1 + (enemy.statusEffects.lingering_magma.sourceMagicDamage || player.magicalDamageBonus) / 20));
        enemy.takeDamage(magDmg, { element: 'fire', isMagic: true });
    }

    const triggerSymbiosis = (dmg) => {
        if (!player.isSkillActive('symbiosis_of_decay') || !isElementalStateActive('nature')) return '';
        let heal = Math.floor(dmg * 0.5);
        if (player.statusEffects?.buff_fertilized) {
            heal = Math.floor(heal * (player.statusEffects.buff_fertilized.healMultiplier || 1.5));
        }
        if (heal <= 0) return '';
        player.hp = Math.min(player.maxHp, player.hp + heal);
        updateStatsView();
        return ` <span class="text-green-300 text-xs">(+${heal} HP)</span>`;
    };

    if (enemy.statusEffects.decaying_poison) {
        const pct = (enemy.isBoss ? 0.01 : 0.05) * enemy.statusEffects.decaying_poison.stacks;
        const dmg = Math.max(1, Math.floor(enemy.maxHp * pct));
        enemy.hp = Math.max(0, enemy.hp - dmg);
        addToLog(`${enemy.name} rots from within! -${dmg}${triggerSymbiosis(dmg)}`, 'text-green-600');
    }

    // 6. Standard Status Durations & DoTs
    for (const key in enemy.statusEffects) {
        const eff = enemy.statusEffects[key];
        if (eff?.duration && eff.duration !== Infinity) {
            eff.duration--;
            if (eff.duration <= 0) { delete enemy.statusEffects[key]; continue; }
        }
        if (key === 'poison') {
            const dmg = eff.damage || Math.max(1, Math.floor(enemy.maxHp * (enemy.isBoss ? 0.01 : 0.05)));
            enemy.hp = Math.max(0, enemy.hp - dmg);
            addToLog(`${enemy.name} takes <span class="font-bold text-green-600">${dmg}</span> poison damage.${triggerSymbiosis(dmg)}`, 'text-green-600');
        } else if (key === 'toxic') {
            const dmg = eff.damage || Math.max(1, Math.floor(enemy.maxHp * (enemy.isBoss ? 0.02 : 0.10)));
            enemy.hp = Math.max(0, enemy.hp - dmg);
            addToLog(`${enemy.name} takes <span class="font-bold text-green-800">${dmg}</span> toxin damage!${triggerSymbiosis(dmg)}`, 'text-green-800');
        } else if (key === 'bleeding') {
            const dmg = eff.damage || Math.ceil(player.level / 2);
            enemy.hp = Math.max(0, enemy.hp - dmg);
            addToLog(`${enemy.name} bleeds for ${dmg} damage.`, 'text-red-400 text-xs');
        }
    }

    if (enemy.hp <= 0) checkBattleStatus(true);
}

async function enemyTurn() {
    if (gameState.battleEnded) return;

    if ($('#inventory-btn')) $('#inventory-btn').disabled = true;
    if ($('#character-sheet-btn')) $('#character-sheet-btn').disabled = true;

    const enemiesToAct = [...currentEnemies];
    for (const enemy of enemiesToAct) {
        if (!currentEnemies.includes(enemy) || !enemy.isAlive() || gameState.battleEnded) continue;

        let canAct = true;
        if (enemy.statusEffects.frozen) {
            addToLog(`${enemy.name} is frozen solid and cannot move!`, 'text-cyan-400');
            canAct = false;
        } else if (enemy.statusEffects.paralyzed || enemy.statusEffects.petrified || enemy.statusEffects.tripped || enemy.statusEffects.stunned) {
            addToLog(`${enemy.name} cannot act!`, 'text-yellow-500');
            canAct = false;
        }

        if (canAct) {
            if (player.statusEffects.swallowed && player.statusEffects.swallowed.source === enemy) {
                addToLog(`${enemy.name} is busy... digesting.`, 'text-red-600');
                await enemy._performAttack(player);
            } else {
                await enemy.attack(player);
            }
        }

        if (!player.isAlive()) {
            await checkPlayerDeath();
            if (!player.isAlive()) return;
        }

        if (!gameState.battleEnded) {
            checkBattleStatus(true);
            if (gameState.battleEnded) return;
            handleEnemyEndOfTurn(enemy);
        }

        if (!player.isAlive()) {
            await checkPlayerDeath();
            if (!player.isAlive()) return;
        }

        if (!gameState.battleEnded) {
            await new Promise(r => setTimeout(r, Math.max(140, 260 - (currentEnemies.length * 25))));
        }
    }

    if (!gameState.battleEnded) {
        player.tilesMovedLastTurn = player.tilesMovedThisTurn;
        player.tilesMovedThisTurn = 0;
        gameState.bladeWaltzTriggered = false;

        ['buff_swiftness', 'buff_haste', 'buff_hermes'].forEach(k => {
            if (player.statusEffects[k]?.turnUsed) player.statusEffects[k].turnUsed = false;
            if (player.npcAlly?.statusEffects?.[k]?.turnUsed) player.npcAlly.statusEffects[k].turnUsed = false;
        });

        beginPlayerTurn();
    }
}

// --- NPC Ally Turn AI ---

/**
 * Implemented missing helper called by startNpcTurn() so Cleric, Ranger, and
 * Cook allies no longer throw ReferenceError on their first turn.
 */
async function _tryNpcSignatureAbility(ally) {
    const ability = ally.signatureAbilityData;
    if (!ability || ally.signatureAbilityUsed) return false;
    const cost = ability.cost || 0;

    if (ally._classKey === 'cleric') {
        const needsHeal = (ally.hp < ally.maxHp * 0.6) || (player.hp < player.maxHp * 0.6);
        if (needsHeal && ally.mp >= cost && ally.equippedCatalyst?.name !== 'None') {
            await _npcUseClericAbility(ally, ability);
            return true;
        }
    } else if (ally._classKey === 'ranger') {
        const target = currentEnemies.find(e => e.isAlive());
        if (target && ally.mp >= cost) {
            ally.mp -= cost;
            ally.signatureAbilityUsed = true;
            ally.npcAllyMarkedTarget = target;
            target.isNpcMarked = true;
            addToLog(`${ally.name} marks ${target.name} as prey!`, 'text-yellow-300');
            return true;
        }
    } else if (ally._classKey === 'cook' && ally.knownCookingRecipes?.length > 0) {
        const rKey = ally.knownCookingRecipes[0];
        const recipe = COOKING_RECIPES[rKey];
        if (!recipe) return false;
        const check = _npcCanCook(ally, recipe);
        if (check.canCook && ally.mp >= check.mpCost && Object.keys(player.foodBuffs || {}).length === 0) {
            ally.signatureAbilityUsed = true;
            await _npcUseCookAbility(ally, rKey, check.mpCost, check.ingredientsToConsume);
            return true;
        }
    }
    return false;
}

async function startNpcTurn() {
    // Fixed: advances to npcActiveDrone or enemyTurn (never double-runs player's activeDrone)
    if (gameState.battleEnded || !player.npcAlly || player.npcAlly.hp <= 0 || player.npcAlly.isFled) {
        if (gameState.npcActiveDrone?.isAlive()) setTimeout(() => droneTurn(gameState.npcActiveDrone, 'enemyTurn'), 100);
        else setTimeout(enemyTurn, 100);
        return;
    }

    const ally = player.npcAlly;
    let actionTaken = false;
    addToLog(`Your ally ${ally.name}'s turn!`, 'text-blue-300');

    if (ally.statusEffects.paralyzed || ally.statusEffects.petrified || ally.statusEffects.stunned || ally.statusEffects.frozen) {
        addToLog(`${ally.name} cannot act!`, 'text-yellow-500');
        actionTaken = true;
    }

    if (!actionTaken && ally.signatureAbilityToggleActive && ally.signatureAbilityData?.type === 'toggle' && ally.mp < ally.mpToggleThreshold) {
        ally.signatureAbilityToggleActive = false;
        ally.activeModeIndex = -1;
        addToLog(`${ally.name} is low on MP and deactivates ${ally.signatureAbilityData.name}.`, 'text-blue-400');
    }

    if (!actionTaken && ally.signatureAbilityData?.type === 'signature' && !ally.signatureAbilityUsed) {
        if (await _tryNpcSignatureAbility(ally)) actionTaken = true;
    }

    // Survival: HP Potions or Healing Spells
    if (!actionTaken && (ally.maxHp - ally.hp) > ally.maxHp * 0.25) {
        const lostHp = ally.maxHp - ally.hp;
        const pot = (lostHp >= 100 && ally.inventory.items['superior_health_potion']) ? 'superior_health_potion'
            : ((lostHp >= 50 && ally.inventory.items['condensed_health_potion']) ? 'condensed_health_potion'
            : (ally.inventory.items['health_potion'] ? 'health_potion' : null));

        if (pot) {
            ally.useItem(pot);
            actionTaken = true;
        } else {
            const healSpell = findBestHealingSpell(ally);
            if (healSpell && ally.mp >= SPELLS[healSpell].tiers[ally.spells[healSpell].tier - 1].cost) {
                const target = (player.maxHp - player.hp) > lostHp ? player : ally;
                await ally.castSpell(healSpell, target);
                logAllyDialogueChance(ally, 'ON_HEAL');
                actionTaken = true;
            }
        }
    }

    // Survival: MP Potions
    if (!actionTaken && (ally.mp < ally.mpToggleThreshold || (ally.maxMp - ally.mp) >= 50)) {
        const mPot = ally.inventory.items['superior_mana_potion'] ? 'superior_mana_potion'
            : (ally.inventory.items['condensed_mana_potion'] ? 'condensed_mana_potion'
            : (ally.inventory.items['mana_potion'] ? 'mana_potion' : null));
        if (mPot) {
            ally.useItem(mPot);
            logAllyDialogueChance(ally, 'ON_HEAL');
            actionTaken = true;
        }
    }

    // Offense
    if (!actionTaken) {
        let target = ally.npcAllyMarkedTarget?.isAlive?.() ? ally.npcAllyMarkedTarget : null;
        if (!target) {
            let minDist = Infinity;
            currentEnemies.forEach(e => {
                if (!e.isAlive()) return;
                const d = Math.abs(ally.x - e.x) + Math.abs(ally.y - e.y);
                if (d < minDist) { minDist = d; target = e; }
            });
        }

        if (target) {
            const dist = Math.abs(ally.x - target.x) + Math.abs(ally.y - target.y);
            const hasCat = ally.equippedCatalyst?.name !== CATALYSTS['no_catalyst'].name;
            const bestSpell = hasCat ? findBestSpell(ally, target) : null;
            const canCast = Boolean(bestSpell && dist <= (ally.equippedCatalyst.range || 3));
            const canMelee = dist <= (ally.equippedWeapon?.range || 1);
            const isMartial = MARTIAL_CLASSES.includes(ally._classKey);

            if ((isMartial && canMelee) || (!isMartial && !canCast && canMelee)) {
                await ally.attack(target);
                logAllyDialogueChance(ally, 'ON_ATTACK');
            } else if (canCast) {
                await ally.castSpell(bestSpell, target);
                logAllyDialogueChance(ally, 'ON_CAST');
            } else {
                await ally.moveTowards(target);
            }
        }
    }

    if (!gameState.battleEnded) {
        checkBattleStatus(true);
        if (!gameState.battleEnded) setTimeout(finalizeNpcTurn, 200);
    }
}

function findBestSpell(ally, target) {
    let bestSpell = null;
    let maxScore = 0;

    for (const key in ally.spells) {
        const data = SPELLS[key];
        if (!data || data.element === 'healing' || data.type === 'support') continue;
        const tier = ally.spells[key].tier;
        if (ally.mp < data.tiers[tier - 1].cost) continue;

        let score = data.type === 'st' ? 2 : 1;
        if (data.element !== 'none' && target.element !== 'none') {
            const mod = calculateElementalModifier(data.element, target.element, target.speciesData?.class);
            if (mod > 1) score = 3;
            else if (mod < 1) score = 0;
        }
        if (score > maxScore) { maxScore = score; bestSpell = key; }
    }
    return bestSpell;
}

function findBestHealingSpell(ally) {
    let best = null;
    let maxTier = 0;
    for (const key in ally.spells) {
        const data = SPELLS[key];
        if (data?.element === 'healing' && ally.spells[key].tier > maxTier) {
            maxTier = ally.spells[key].tier;
            best = key;
        }
    }
    return best;
}

async function _npcUseClericAbility(ally, ability) {
    ally.mp -= ability.cost;
    ally.signatureAbilityUsed = true;
    const healAmt = ally._calculateClericHealAvg();

    [ally, player].forEach(u => {
        u.hp = Math.min(u.maxHp, u.hp + healAmt);
        CLEANSABLE_DEBUFFS.forEach(d => delete u.statusEffects[d]);
    });
    addToLog(`${ally.name} invokes ${ability.name}, restoring <span class="font-bold text-green-400">${healAmt}</span> HP to the party!`, 'text-yellow-300 font-bold');
    updateStatsView();
    renderBattleGrid();
}

function _npcCanCook(ally, recipe) {
    const mpCosts = { 'Broken': 0, 'Common': 5, 'Uncommon': 10, 'Rare': 15, 'Epic': 20, 'Legendary': 25 };
    const inv = { ...ally.inventory.items };
    const available = { meat: [], veggie: [], seasoning: [] };

    Object.keys(inv).forEach(k => {
        const d = getItemDetails(k);
        if (d?.cookingType && inv[k] > 0 && available[d.cookingType]) {
            for (let i = 0; i < inv[k]; i++) available[d.cookingType].push({ key: k, price: d.price || 0 });
        }
    });
    for (const t in available) available[t].sort((a, b) => a.price - b.price);

    const toConsume = {};
    let mpCost = 0;
    for (const reqKey in recipe.ingredients) {
        const reqAmt = recipe.ingredients[reqKey];
        if (['meat', 'veggie', 'seasoning'].includes(reqKey)) {
            const used = Math.min(available[reqKey].length, reqAmt);
            for (let i = 0; i < used; i++) {
                const k = available[reqKey][i].key;
                toConsume[k] = (toConsume[k] || 0) + 1;
            }
            mpCost += (reqAmt - used) * mpCosts.Common;
        } else {
            const used = Math.min(inv[reqKey] || 0, reqAmt);
            if (used > 0) toConsume[reqKey] = (toConsume[reqKey] || 0) + used;
            if (reqAmt > used) mpCost += (reqAmt - used) * (mpCosts[getItemDetails(reqKey)?.rarity || 'Common'] || 5);
        }
    }
    return { canCook: true, mpCost, ingredientsToConsume: toConsume };
}

async function _npcUseCookAbility(ally, recipeKey, mpCost, toConsume) {
    const recipe = COOKING_RECIPES[recipeKey];
    if (!recipe) return;

    ally.mp -= mpCost;
    for (const k in toConsume) {
        if (ally.inventory.items[k]) {
            ally.inventory.items[k] -= toConsume[k];
            if (ally.inventory.items[k] <= 0) delete ally.inventory.items[k];
        }
    }

    const eff = recipe.effect;
    [ally, player].forEach(u => {
        u.clearFoodBuffs();
        if (eff.heal) u.hp = Math.min(u.maxHp, u.hp + eff.heal);
        if (eff.type === 'full_restore') { u.hp = u.maxHp; u.mp = u.maxMp; }
        else if (eff.type === 'buff' && Array.isArray(eff.buffs)) {
            eff.buffs.forEach(b => { u.foodBuffs[b.stat] = { value: b.value, duration: 4 }; });
        }
    });
    addToLog(`${ally.name} quickly cooks ${recipe.name} for the party!`, "text-green-400 font-bold");
    updateStatsView();
    renderBattleGrid();
}

function finalizeNpcTurn() {
    const next = () => {
        if (gameState.battleEnded) return;
        if (gameState.npcActiveDrone?.isAlive()) setTimeout(() => droneTurn(gameState.npcActiveDrone, 'enemyTurn'), 100);
        else setTimeout(enemyTurn, 100);
    };

    if (gameState.battleEnded || !player.npcAlly || player.npcAlly.hp <= 0 || player.npcAlly.isFled) {
        next();
        return;
    }

    const ally = player.npcAlly;
    updateTotemAuras(ally);

    if (gameState.gridObjects.some(o => o.x === ally.x && o.y === ally.y && o.subtype === 'sanctuary')) {
        ally.hp = Math.min(ally.maxHp, ally.hp + Math.floor(ally.maxHp * 0.05));
        CLEANSABLE_DEBUFFS.forEach(d => delete ally.statusEffects[d]);
    }

    if (ally.race === 'Aasimar' && ally.hp < ally.maxHp) {
        ally.hp = Math.min(ally.maxHp, ally.hp + Math.floor(ally.maxHp * (ally.level >= 20 ? 0.05 : 0.02)));
    }

    const hpRegen = (ally.equippedWeapon?.effect?.hp_regen_percent || 0) + (ally.equippedShield?.effect?.hp_regen_percent || 0) + (ally.equippedArmor?.effect?.hp_regen_percent || 0) + (ally.equippedCatalyst?.effect?.hp_regen_percent || 0);
    const mpRegen = (ally.equippedWeapon?.effect?.mp_regen_percent || 0) + (ally.equippedShield?.effect?.mp_regen_percent || 0) + (ally.equippedArmor?.effect?.mp_regen_percent || 0) + (ally.equippedCatalyst?.effect?.mp_regen_percent || 0);
    if (hpRegen > 0 && ally.hp < ally.maxHp) ally.hp = Math.min(ally.maxHp, ally.hp + Math.floor(ally.maxHp * hpRegen));
    if (mpRegen > 0 && ally.mp < ally.maxMp) ally.mp = Math.min(ally.maxMp, ally.mp + Math.floor(ally.maxMp * mpRegen));

    for (const key in ally.statusEffects) {
        const eff = ally.statusEffects[key];
        if (eff?.duration && eff.duration !== Infinity) {
            eff.duration--;
            if (eff.duration <= 0) { delete ally.statusEffects[key]; continue; }
        }
        if (key === 'poison') ally.hp = Math.max(0, ally.hp - Math.floor(ally.maxHp * 0.05));
        else if (key === 'toxic') ally.hp = Math.max(0, ally.hp - Math.floor(ally.maxHp * 0.10));
    }

    if (ally.hp <= 0 && !ally.isFled) {
        const sealIdx = gameState.gridObjects.findIndex(o => o.x === ally.x && o.y === ally.y && o.subtype === 'god_seal');
        if (sealIdx > -1) {
            ally.hp = 1;
            gameState.gridObjects.splice(sealIdx, 1);
            addToLog(`The Divine Seal shatters, saving ${ally.name}!`, "text-cyan-300 font-bold");
        } else {
            ally.isFled = true;
            addToLog(`<span class="font-bold text-red-500">${ally.name} has succumbed to their wounds and fled!</span>`, "text-red-500");
        }
    }

    renderBattleGrid();
    if (!gameState.battleEnded) checkBattleStatus(true);
    next();
}

// =============================================================================
// SECTION 4: START OF PLAYER TURN & GRID OBJECT EXPIRATION
// =============================================================================

async function beginPlayerTurn() {
    // 1. Resonant Palm Delayed Release (fixed nonexistent `getPhysicalAttack()`)
    if (player.statusEffects.charging_resonant_palm) {
        const target = player.statusEffects.charging_resonant_palm.target;
        delete player.statusEffects.charging_resonant_palm;
        updateStatsView();

        if (target && target.isAlive()) {
            addToLog("Resonant Palm unleashed!", "text-cyan-300 font-bold text-lg");
            const isUnarmored = !player.equippedArmor || ["Traveler's Garb", "Traveler's Armor", "Traveler’s Armor", "naked"].includes(player.equippedArmor.name);
            if (player.skillToggles?.['vacuum_fist'] && player.isSkillActive('way_of_empty_hand') && isUnarmored) {
                const dx = Math.sign(target.x - player.x);
                const dy = Math.sign(target.y - player.y);
                let cx = player.x + dx;
                let cy = player.y + dy;
                while (cx !== target.x || cy !== target.y) {
                    const col = currentEnemies.find(e => e.x === cx && e.y === cy && e.isAlive());
                    if (col) col.takeDamage(Math.floor((player.physicalDamageBonus + 10) * 1.25), { element: 'wind', isMagic: true }, player);
                    cx += dx;
                    cy += dy;
                    if (Math.abs(cx - player.x) > 10) break;
                }
            }
            player.tempAttackMods = { multiplier: 2.5, ignore_defense: 0.50 };
            await performPlayerAttack(target, { preventFollowUp: true });
            delete player.tempAttackMods;
            if (player.isSkillActive('shatterpoint_impact') && player.rollForEffect(0.15, "Shatterpoint")) {
                applyStatusEffect(target, 'paralyzed', { duration: 1 }, player.name);
            }
        } else {
            addToLog("Your built-up ki dissipates... (Target lost)", "text-gray-400");
        }
        gameState.isPlayerTurn = false;
        finalizePlayerAction();
        return;
    }

    // 2. Thunderous Cloak Static Aura
    if (player.equippedArmor?.effect?.type === 'thunderous_aura') {
        const adj = currentEnemies.filter(e => e.isAlive() && Math.abs(e.x - player.x) <= 1 && Math.abs(e.y - player.y) <= 1);
        if (adj.length > 0) {
            addToLog("The Thunderous Cloak discharges static energy!", "text-yellow-300 font-bold");
            adj.forEach(enemy => {
                const dmg = (Math.floor(Math.random() * 8) + 1) + (player.magicalDamageBonus || 0);
                const res = enemy.takeDamage(dmg, { element: 'lightning', isMagic: true }, player);
                createFloatingText(enemy.x, enemy.y, `⚡${res.damageDealt}`, "text-yellow-300");
            });
        }
    }

    player.tilesMovedLastTurn = player.tilesMovedThisTurn || 0;
    player.tilesMovedThisTurn = 0;
    player.hasMovedThisTurn = false;
    player.hasAttackedThisTurn = false;
    player.stealthBrokenThisTurn = false;
    player._curvedMomentumGainedThisTurn = 0;

    await processTornadoActions();
    await processInsatiableVoidStart();

    gameState.action = null;
    gameState.spellToCast = null;
    gameState.itemToUse = null;
    gameState.comboTarget = null;
    gameState.comboCount = 0;
    gameState.pendingTarget = null;
    currentEnemies.forEach(e => {
        e.hasShatteredThisTurn = false;
        e._frostbiteGainedThisTurn = 0;
        e._voidErosionGainedThisTurn = 0;
    });

    if (gameState.battleEnded) return;

    if (player.statusEffects.preparing_feast) {
        addToLog("You are preparing the feast...", "text-yellow-300");
        gameState.isPlayerTurn = false;
        setTimeout(finalizePlayerAction, 400);
        return;
    }

    // Dryad's Embrace turn-start ring
    if (player.isSkillActive('dryads_embrace') && isElementalStateActive('nature')) {
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                if (dx === 0 && dy === 0) continue;
                spawnThornyVine(player.x + dx, player.y + dy, 2);
            }
        }
    }

    await processConduitOfStorm();

    // 3. Decrement & Detonate Expiring Grid Objects (now includes minions, portals & structures)
    const pendingSpawns = [];
    if (Array.isArray(gameState.gridObjects)) {
        for (let i = gameState.gridObjects.length - 1; i >= 0; i--) {
            const obj = gameState.gridObjects[i];
            if (!['trap', 'totem', 'hazard', 'minion', 'portal', 'structure'].includes(obj.type)) continue;
            if (!obj.duration || obj.duration === Infinity) continue;

            obj.duration--;
            if (obj.duration > 0) continue;

            if (obj.subtype === 'sudsy_minefield') {
                triggerSudsyBurst(obj.x, obj.y, obj.source || player);
            } else if (obj.type === 'minion') {
                addToLog(`The ${obj.name} fades into ash.`, "text-gray-400");
            } else if (obj.type === 'portal') {
                addToLog("The Rift collapses violently!", "text-purple-500 font-bold");
                const victims = [player, player.npcAlly, ...currentEnemies]
                    .filter(entity => entity && entity.isAlive() && entity.x === obj.x && entity.y === obj.y);
                victims.forEach(v => {
                    const dmg = Math.floor(v.maxHp * 0.25);
                    v.takeDamage(dmg, { element: 'void', ignore_defense: true });
                    addToLog(`${v.name} is crushed by the closing rift! (-${dmg})`, "text-red-400");
                    if (typeof createFloatingText === 'function') createFloatingText(v.x, v.y, `-${dmg}`, "text-red-500");
                });
            } else if (obj.subtype === 'unstable_fire') {
                addToLog("The Unstable Fire erupts into a Pillar of Flame!", "text-red-500 font-bold");
                const enemy = currentEnemies.find(e => e.x === obj.x && e.y === obj.y && e.isAlive());
                if (enemy) enemy.takeDamage(obj.damageSnapshot || 10, { element: 'fire', isMagic: true }, player);
            } else if (obj.subtype === 'pyroclastic_geode') {
                addToLog("The Volatile Geode erupts!", "text-red-500 font-bold text-lg");
                if (obj.shouldRespawn) {
                    pendingSpawns.push({
                        type: 'trap', subtype: 'pyroclastic_geode', x: obj.x, y: obj.y,
                        emoji: '💥', name: 'Volatile Geode (Echo)', duration: 1,
                        source: obj.source, storedDice: obj.storedDice, shouldRespawn: false
                    });
                }
                const roll = rollDice(obj.storedDice || 1, 8, "Geode Eruption");
                const statBonus = player.magicalDamageBonus;
                const expDmg = Math.floor(roll.total * (1 + statBonus / 20)) + Math.floor(statBonus / 5);
                currentEnemies
                    .filter(e => e.isAlive() && Math.abs(e.x - obj.x) <= 1 && Math.abs(e.y - obj.y) <= 1)
                    .forEach(t => {
                        const res = t.takeDamage(expDmg, { element: 'fire', isMagic: true }, player);
                        addToLog(`${t.name} is incinerated for <span class="font-bold text-orange-300">${res.damageDealt}</span> damage!`, "text-orange-200");
                    });
            } else if (obj.type === 'totem') {
                addToLog(`The ${obj.name} crumbles back into the earth.`, "text-orange-300");
            }

            gameState.gridObjects.splice(i, 1);
        }
        if (pendingSpawns.length > 0) gameState.gridObjects.push(...pendingSpawns);
        checkBattleStatus(true);
        if (gameState.battleEnded) return;
        renderBattleGrid();
    }

    gameState.isPlayerTurn = true;
    isProcessingAction = false;
    if ($('#inventory-btn')) $('#inventory-btn').disabled = false;
    if ($('#character-sheet-btn')) $('#character-sheet-btn').disabled = false;

    if (player.statusEffects.paralyzed || player.statusEffects.petrified || player.statusEffects.stunned || player.statusEffects.frozen) {
        addToLog("You are incapacitated and cannot act!", 'text-red-500 font-bold');
        gameState.isPlayerTurn = false;
        finalizePlayerAction();
    } else if (player.statusEffects.swallowed) {
        addToLog("You are trapped inside the beast! You can only struggle!", "text-red-600 font-bold");
        renderBattleGrid();
    } else {
        addToLog("Your turn!", 'text-blue-300 font-bold');
        renderBattleGrid();
    }
}

// =============================================================================
// SECTION 5: REVIVAL, DEATH, RESPAWN & GRAVEYARD
// =============================================================================

function tryRevivePlayer() {
    let revived = false;
    let message = "";
    let color = "text-cyan-300";

    player.specialWeaponStates = player.specialWeaponStates || {};

    // Priority 1: Divine Seal
    const sealIdx = gameState.gridObjects.findIndex(o => o.x === player.x && o.y === player.y && o.subtype === 'god_seal');
    if (sealIdx > -1) {
        player.hp = Math.floor(player.maxHp * 0.50);
        gameState.gridObjects.splice(sealIdx, 1);
        message = "The Divine Seal shatters, refusing your death!";
        revived = true;
    }

    // Priority 2: Void Greatsword
    const wep = player.equippedWeapon;
    const wepHasRevive = Boolean(wep?.effect?.revive || (wep?.key && WEAPONS[wep.key]?.effect?.revive));
    if (!revived && wepHasRevive && !player.specialWeaponStates.void_greatsword_revive_used) {
        player.hp = Math.floor(player.maxHp * 0.50);
        player.specialWeaponStates.void_greatsword_revive_used = true;
        message = "The Void Greatsword flashes with dark energy!";
        color = "text-purple-400";
        revived = true;
    }

    // Priority 3: Necrotic Ascension
    if (!revived && player.hasSkill('necrotic_ascension') && !player.necroticReviveUsed) {
        player.hp = Math.floor(player.maxHp * 0.50);
        player.necroticReviveUsed = true;
        message = "Death rejects you! Your necrotic form reassembles.";
        color = "text-green-400";
        revived = true;
    }

    if (revived) {
        addToLog(message, `${color} font-bold text-xl title-glow`);
        playSound('magic_buff');
        gameState.playerIsDying = false;
        gameState.battleEnded = false;
        isProcessingAction = false;
        updateStatsView();
        renderBattleGrid();
        return true;
    }
    return false;
}

function checkPlayerDeath() {
    if (gameState.playerIsDying || player.hp > 0) return;
    if (tryRevivePlayer()) return;
    triggerDeathSequence();
}

function triggerDeathSequence() {
    gameState.playerIsDying = true;
    gameState.battleEnded = true;
    isProcessingAction = true;

    const container = document.getElementById('main-view');
    const template = document.getElementById('template-death');
    if (template && container) {
        container.innerHTML = '';
        container.appendChild(template.content.cloneNode(true));
    } else if (container) {
        container.innerHTML = `<div class="flex flex-col items-center justify-center h-full bg-black text-center">
            <h1 class="text-6xl text-red-700 font-medieval mb-4">YOU DIED</h1>
            <p class="text-gray-400 animate-pulse">Tap anywhere to continue...</p>
        </div>`;
    }

    playSound('game_over');

    setTimeout(() => {
        const handleInput = (e) => {
            document.removeEventListener('click', handleInput);
            document.removeEventListener('touchstart', handleInput);
            document.removeEventListener('keydown', handleInput);
            respawnPlayer(e);
        };
        document.addEventListener('click', handleInput, { once: true });
        document.addEventListener('touchstart', handleInput, { once: true });
        document.addEventListener('keydown', handleInput, { once: true });
    }, 1000);
}

/**
 * Handles post-death consequences matching the 3 difficulty levels defined
 * in index.html ('easy', 'medium', 'hardcore').
 */
async function respawnPlayer(e) {
    if (e?.preventDefault) e.preventDefault();
    if (e?.stopImmediatePropagation) e.stopImmediatePropagation();

    const killer = currentEnemies[0]?.name || 'the perils of Cocytus';

    // Hardcore Savages: permanent death, log to Graveyard & erase save
    if (player.difficulty === 'hardcore') {
        const saveId = player.firestoreId || 'local';
        await addToGraveyard(player, killer);
        if (typeof deleteSave === 'function') {
            try {
                if (saveId === 'local') localStorage.removeItem('rpgSaveData_local');
                else if (db && userId) await db.collection(`artifacts/${appId}/users/${userId}/characters`).doc(saveId).delete();
            } catch (err) {
                console.error("Hardcore delete error:", err);
            }
        }
        gameState.playerIsDying = false;
        gameState.battleEnded = false;
        isProcessingAction = false;
        sessionStorage.removeItem('activeSaveKey');
        if (typeof showModal === 'function') {
            showModal("Hardcore Death", `${player.name} has fallen to ${killer}. Their chronicle has been etched into the Graveyard.`, "Return to Menu", () => {
                window.location.hash = 'menu';
                if (typeof showStartScreen === 'function') showStartScreen();
            });
        } else {
            window.location.hash = 'menu';
            if (typeof showStartScreen === 'function') showStartScreen();
        }
        return;
    }

    // Easy ('easy') or Medium ('medium') respawn in Town
    gameState.playerIsDying = false;
    gameState.battleEnded = false;
    isProcessingAction = false;

    const penaltyRate = player.difficulty === 'medium' ? 0.50 : 0.0;
    const goldLoss = Math.floor(player.gold * penaltyRate);
    player.gold = Math.max(0, player.gold - goldLoss);

    player.hp = player.maxHp;
    player.mp = player.maxMp;
    player.clearBattleBuffs();
    player.necroticReviveUsed = false;
    player.specialWeaponStates = {};

    if (player.npcAlly) {
        player.npcAlly.hp = player.npcAlly.maxHp;
        player.npcAlly.mp = player.npcAlly.maxMp;
        player.npcAlly.isFled = false;
        player.npcAlly.clearBattleBuffs();
    }

    gameState.currentMap = null;
    gameState.currentNodeId = null;
    gameState.isDungeon = false;
    gameState.currentDungeon = null;
    gameState.dungeonFloor = 0;
    gameState.currentBossDeck = null;
    gameState.gridObjects = [];
    currentEnemies = [];
    gameState.activeDrone = null;
    gameState.npcActiveDrone = null;

    const logEl = document.getElementById('game-log');
    if (logEl) logEl.innerHTML = '';
    addToLog(goldLoss > 0
        ? `Fate is rewoven. You wake up at the inn. (Lost ${goldLoss} Gold)`
        : "Fate is rewoven. You wake up at the inn, fully restored.",
        "text-red-300 font-bold"
    );

    if (typeof saveGame === 'function') await saveGame(false, true);
    if (typeof renderTownSquare === 'function') renderTownSquare();
}

async function addToGraveyard(deadPlayer, killer) {
    if (!db || !deadPlayer) return;
    try {
        await db.collection(`artifacts/${appId}/public/data/graveyard`).add({
            name: deadPlayer.name,
            level: deadPlayer.level,
            cause: `Slain by ${killer}`,
            date: new Date().toLocaleString(),
            lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
        });
    } catch (error) {
        console.error("Could not add to graveyard:", error);
    }
}