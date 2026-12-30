// engine_actions.js
// Part 4 of 4 of the split Engine:
// Status effect pipeline, item/gear actions, town shops & services, Witch's Coven,
// Blacksmith & Magic crafting, Home Alchemy, Quests, Housing Storage, Garden & Kitchen.

// =============================================================================
// SECTION 1: STATUS EFFECTS
// =============================================================================

/**
 * Applies a status effect to a Player, NpcAlly, or Enemy, handling boss
 * immunities, resistance rolls, Virulent Evolution, Saponification, and logs.
 */
function applyStatusEffect(target, effectType, effectData, sourceName) {
    if (!target) return;

    // 1. Boss / Monster Status Immunities (e.g., Adamantis, Zeus, Aurum-Aegis)
    if (target.speciesData?.status_immunities?.includes(effectType)) {
        addToLog(`${target.name} is immune to ${effectType}!`, 'text-gray-400 text-xs');
        return;
    }

    // 2. Virulent Evolution (Nature Passive: upgrades player Poison -> Toxic)
    if (effectType === 'poison' && player?.isSkillActive('virulent_evolution') && isElementalStateActive('nature')) {
        const playerSources = [player.name, 'Thorny Vine', 'Accumulated Decay', 'Poison Grease', 'Weapon Effect'];
        if (playerSources.includes(sourceName)) {
            effectType = 'toxic';
            if (effectData.damage) effectData.damage = Math.floor(effectData.damage * 2);
        }
    }

    // 3. Player / Ally Debuff Resistance & CC Immunities
    const isFriendly = (target instanceof Player || target instanceof NpcAlly);
    const isBuff = effectType.startsWith('buff_') || effectData.type === 'buff';

    if (isFriendly && !isBuff) {
        const ccEffects = ['paralyzed', 'petrified', 'slowed', 'swallowed', 'knockback', 'rooted', 'stunned', 'frozen', 'tripped'];

        if (target.skillToggles?.['lockdown'] && ccEffects.includes(effectType)) {
            addToLog("Immovable Object ignores the crowd control!", "text-yellow-300 font-bold");
            return;
        }
        if (target instanceof Player && target.skillToggles?.['divine_unalloyed_soul']) {
            if (['poison', 'paralyzed', 'toxic', 'drenched', 'saponified'].includes(effectType)) {
                addToLog(`Divine Unalloyed Soul purges the ${effectType}!`, "text-yellow-300 font-bold");
                return;
            }
        }

        let resistChance = target.resistanceChance || 0;
        if (target.statusEffects.buff_lithic_aura && ccEffects.includes(effectType)) resistChance += 0.50;
        if (target.skillToggles?.['mana_steel_aura']) resistChance += (1 - resistChance) * 0.50;
        if (target instanceof Player && target.equippedShield?.effect?.type === 'debuff_resist') {
            resistChance += (1 - resistChance) * target.equippedShield.effect.chance;
        }

        const resistKey = `resist_${effectType}`;
        if (target.statusEffects[resistKey]) {
            resistChance += (1 - resistChance) * (1 - target.statusEffects[resistKey].multiplier);
        }

        if (target.rollForEffect(resistChance, 'Debuff Resist')) {
            const label = target instanceof Player ? "You resisted" : `${target.name} resisted`;
            addToLog(`${label} the ${effectType} effect from ${sourceName}!`, 'text-cyan-300 font-bold');
            return;
        }
    }

    // 4. Aasimar Duration Reduction (debuffs only)
    if (isFriendly && !isBuff && target.race === 'Aasimar' && effectData.duration && effectData.duration > 1 && effectData.duration !== Infinity) {
        effectData.duration = Math.max(1, effectData.duration - 1);
        const label = target instanceof Player ? "Your divine nature lessens" : `${target.name}'s divine nature lessens`;
        addToLog(`${label} the debuff's duration!`, "text-yellow-200");
    }

    // 5. Saponification Arts Transformation (Drenched -> Saponified)
    if (effectType === 'drenched' && player?.skillToggles?.['saponification_arts'] && !(target instanceof Player)) {
        effectType = 'saponified';
        addToLog("The water turns to slippery foam! (Saponified)", "text-cyan-300");
    }

    // 6. Viscous Liquid Interaction
    if (effectType === 'drenched' && target.statusEffects.debuff_viscous) {
        effectData.duration *= 2;
        effectData.multiplier = (effectData.multiplier || 0.9) - 0.1;
        addToLog("The viscous liquid enhances the drenching effect!", "text-blue-600 font-bold");
        delete target.statusEffects.debuff_viscous;
    }

    // 7. Apply & Log
    target.statusEffects[effectType] = effectData;

    const logMap = {
        poison:     { msg: `${target === player ? 'You have' : target.name + ' has'} been poisoned by ${sourceName}!`, color: 'text-green-600' },
        toxic:      { msg: `${sourceName} inflicts a deadly toxin!`, color: 'text-green-800 font-bold' },
        petrified:  { msg: `${sourceName} turns flesh to stone! ${target.name} is petrified.`, color: 'text-gray-400 font-bold' },
        paralyzed:  { msg: `${sourceName}'s blow stuns ${target === player ? 'you' : target.name}!`, color: 'text-orange-500 font-bold' },
        swallowed:  { msg: `${sourceName} opens its massive maw and swallows ${target === player ? 'you' : target.name} whole!`, color: 'text-red-700 font-bold' },
        drenched:   { msg: `${sourceName}'s attack leaves ${target === player ? 'you' : target.name} Drenched!`, color: 'text-blue-400' },
        saponified: { msg: `${target.name} is coated in slippery foam!`, color: 'text-cyan-300' },
        rooted:     { msg: `${target.name} is rooted to the spot!`, color: 'text-yellow-500 font-bold' }
    };

    if (logMap[effectType]) addToLog(logMap[effectType].msg, logMap[effectType].color);
    if (target instanceof Player) updateStatsView();
}

// =============================================================================
// SECTION 2: INVENTORY ITEM USAGE & EQUIPMENT WRAPPERS
// =============================================================================

function useItem(itemKey, inBattle = false, targetIndex = null) {
    const initialCount = Number(player.inventory.items?.[itemKey]) || 0;
    if (initialCount < 1) {
        addToLog("You don't have that item!", 'text-red-400');
        if (inBattle) {
            gameState.isPlayerTurn = true;
            isProcessingAction = false;
        }
        return false;
    }

    const details = ITEMS[itemKey];
    if (!details) return false;

    const consumeOne = () => {
        player.inventory.items[itemKey]--;
        if (player.inventory.items[itemKey] <= 0) delete player.inventory.items[itemKey];
    };

    // --- TYPE 1: BATTLE TRAPS (Caltrops) ---
    if (details.type === 'trap' && inBattle) {
        if (!targetIndex || typeof targetIndex.x === 'undefined') {
            addToLog("Error: No location selected for trap.", 'text-red-400');
            gameState.isPlayerTurn = true;
            isProcessingAction = false;
            return false;
        }

        const { x, y } = targetIndex;
        const existing = gameState.gridObjects.find(o => o.x === x && o.y === y);
        if (existing && existing.type !== 'magma') {
            addToLog("Cannot place trap there.", 'text-red-400');
            gameState.isPlayerTurn = true;
            isProcessingAction = false;
            return false;
        }

        consumeOne();
        addToLog(`You scatter ${details.name} on the ground!`, 'text-gray-300');
        gameState.gridObjects.push({
            type: 'trap', subtype: 'caltrops', x, y, emoji: '✴️', name: 'Caltrops',
            damagePercent: details.effect.damagePercent, duration: Infinity
        });

        gameState.isPlayerTurn = false;
        finalizePlayerAction();
        return true;
    }

    // --- TARGET RESOLUTION ---
    let target = player;
    if (inBattle && typeof targetIndex === 'number') {
        if (targetIndex === -1) {
            if (player.npcAlly && player.npcAlly.hp > 0) target = player.npcAlly;
            else { addToLog("Invalid ally target.", 'text-red-400'); isProcessingAction = false; return false; }
        } else {
            target = currentEnemies[targetIndex];
        }
    }

    const targetName = target === player ? "You" : target.name;
    addToLog(`${targetName} ${target === player ? 'use' : 'use on'} a <span class="font-bold text-green-300">${details.name}</span>.`);
    if (inBattle) gameState.isPlayerTurn = false;

    // --- TYPE 2: EXPERIMENTAL CONCOCTIONS ---
    if (details.type === 'experimental') {
        consumeOne();
        const numEffects = details.tier || 1;
        addToLog("The concoction bubbles violently as you drink it...", "text-purple-400");

        setTimeout(() => {
            for (let i = 0; i < numEffects; i++) {
                const isGood = Math.random() < 0.33;
                const pool = isGood ? MYSTERIOUS_CONCOCTION_EFFECTS.good : MYSTERIOUS_CONCOCTION_EFFECTS.bad;
                const effect = pool[Math.floor(Math.random() * pool.length)];
                addToLog(effect.message, isGood ? 'text-green-300' : 'text-red-400');
                effect.apply(player);
                updateStatsView();
            }
            if (inBattle) finalizePlayerAction();
            else renderInventory();
        }, 1000);
        return true;
    }

    // --- TYPE 3: OFFENSIVE / TARGETED THROWABLES & ESSENCES ---
    if ((details.type === 'debuff_apply' || details.type === 'debuff_special' || (details.type === 'enchant' && inBattle)) && inBattle) {
        const enemyTarget = currentEnemies[targetIndex];
        if (targetIndex === null || !enemyTarget || !enemyTarget.isAlive()) {
            addToLog("You must select a valid target.", 'text-red-400');
            renderBattle('item');
            gameState.isPlayerTurn = true;
            isProcessingAction = false;
            return false;
        }

        consumeOne();
        let actualDamageDealt = details.effect?.damage || 0;

        if ((details.type === 'debuff_apply' || details.type === 'debuff_special') && details.effect?.damage) {
            const dmgRes = enemyTarget.takeDamage(details.effect.damage, { element: details.effect.element || 'none' }, player);
            actualDamageDealt = dmgRes.damageDealt || 0;
            addToLog(`The ${details.name} hits ${enemyTarget.name} for ${actualDamageDealt} damage.`);
        }

        if (details.type === 'debuff_apply') {
            if (details.effect.type === 'debuff_jolted') {
                const snap = Math.max(1, Math.floor(actualDamageDealt * 0.25));
                applyStatusEffect(enemyTarget, 'jolted', { duration: details.effect.duration, damageSnapshot: snap }, details.name);
                addToLog(`${enemyTarget.name} is left violently Jolted!`, "text-yellow-300 font-bold");
            } else {
                applyStatusEffect(enemyTarget, details.effect.type, { ...details.effect }, details.name);
                addToLog(`${enemyTarget.name} is affected by the ${details.name}!`);
            }
        } else if (details.type === 'debuff_special') {
            player.statusEffects[details.effect.type] = { ...details.effect };
            addToLog(`You feel the power of the ${details.name} coursing through you!`);
        } else if (details.type === 'enchant') {
            const element = itemKey.replace('_essence', '');
            let damage = rollDice(1, 8, 'Essence Attack').total + player.magicalDamageBonus;

            if (player.race === 'Elementals' && element === player.elementalAffinity) {
                damage = Math.floor(damage * (player.level >= 20 ? 1.20 : 1.10));
                if (player.level >= 20) damage += rollDice(1, 8, 'Elemental Essence Evo').total;
            }
            if (player.race === 'Dragonborn') damage = Math.floor(damage * (player.level >= 20 ? 1.20 : 1.10));
            if (player.isSkillActive('essence_mastery')) {
                damage = Math.floor(damage * 2);
                addToLog("Essence Resonance doubles the power!", "text-cyan-300");
            }

            addToLog(`You channel the ${details.name}, unleashing a blast of ${element} energy!`, 'text-yellow-300');
            const finalDmg = enemyTarget.takeDamage(damage, { isMagic: true, element }, player);
            addToLog(`It hits ${enemyTarget.name} for <span class="font-bold text-purple-400">${finalDmg.damageDealt}</span> ${element} damage.`);
        }

        updateStatsView();
        if (!gameState.battleEnded) checkBattleStatus(true);
        finalizePlayerAction();
        return true;
    }

    // --- TYPE 4: BOSS SOULS / BOUNTY CONSUMABLES ---
    if (details.effect?.type === 'grant_bounty') {
        consumeOne();
        if (details.effect.gold) player.gold += details.effect.gold;
        if (details.effect.exp) player.gainXp(details.effect.exp);
        addToLog(`You crush the ${details.name}! Its ancient power surges into you.`, "text-yellow-400 font-bold italic");
        if (inBattle && typeof createFloatingText === 'function') {
            createFloatingText(player.x, player.y, `+${details.effect.exp} EXP`, "text-yellow-300");
        }
        updateStatsView();
        if (!inBattle) renderInventory();
        else finalizePlayerAction();
        return true;
    }

    // --- TYPE 5: STANDARD HEALING, MANA, BUFF & CLEANSE CONSUMABLES ---
    let boostMult = 1.0;
    let durationMult = 1.0;
    if (player.isSkillActive('iron_stomach')) {
        boostMult *= 1.25;
        durationMult *= 1.25;
        addToLog("Iron Stomach: Effects boosted by 25%!", "text-cyan-300 text-xs");
    }
    if (player.isSkillActive('apothecary_wisdom')) boostMult *= 1.25;

    consumeOne();

    if (details.type === 'healing') {
        const healAmount = Math.floor(details.amount * boostMult);
        target.hp = Math.min(target.maxHp, target.hp + healAmount);
        addToLog(`${targetName} recover${target === player ? '' : 's'} <span class="font-bold text-green-400">${healAmount}</span> HP.`, 'text-green-300');
        if (details.mp_restore) {
            const mpAmount = Math.floor(details.mp_restore * boostMult);
            target.mp = Math.min(target.maxMp, target.mp + mpAmount);
            addToLog(`${targetName} restore${target === player ? '' : 's'} <span class="font-bold text-blue-400">${mpAmount}</span> MP.`, 'text-blue-300');
        }
    } else if (details.type === 'mana_restore') {
        const mpAmount = Math.floor(details.amount * boostMult);
        target.mp = Math.min(target.maxMp, target.mp + mpAmount);
        addToLog(`${targetName} restore${target === player ? '' : 's'} <span class="font-bold text-blue-400">${mpAmount}</span> MP.`, 'text-blue-300');
    } else if (details.type === 'buff' && details.effect) {
        const buffData = { ...details.effect };
        if (buffData.duration && buffData.duration !== Infinity) {
            buffData.duration = Math.ceil(buffData.duration * durationMult);
        }
        target.statusEffects[details.effect.type] = buffData;
        addToLog(`${targetName} feel${target === player ? '' : 's'} the effects of the ${details.name}!`, 'text-yellow-300');
    } else if (details.type === 'cleanse' || details.type === 'cleanse_specific') {
        const targets = details.type === 'cleanse'
            ? ['poison', 'petrified', 'paralyzed', 'swallowed', 'toxic', 'drenched', 'saponified']
            : (details.effects_to_cleanse || []);
        let cleansed = false;
        targets.forEach(eff => {
            if (target.statusEffects[eff]) {
                delete target.statusEffects[eff];
                cleansed = true;
            }
        });
        addToLog(cleansed ? `${targetName} feel${target === player ? '' : 's'} purified.` : '...but nothing happened.', cleansed ? 'text-cyan-300' : 'text-gray-400');
    }

    updateStatsView();
    if (inBattle && target !== player) renderBattleGrid();
    if (!inBattle) renderInventory();
    else finalizePlayerAction();
    return true;
}

/**
 * Global UI wrapper for equipping gear (delegates to Player.equipItem so
 * toggles, enchantments, and passive equipment buffs stay in sync).
 */
function equipItem(itemKey, inBattle = false) {
    const details = getItemDetails(itemKey);
    if (!details || !player) return;

    if (LURES[itemKey] && inBattle) {
        addToLog("Cannot change lures during battle.", 'text-red-400');
        return;
    }

    if (inBattle) {
        if (!gameState.isPlayerTurn || isProcessingAction) {
            addToLog("Cannot change gear right now.", 'text-red-400');
            return;
        }
        isProcessingAction = true;
        gameState.isPlayerTurn = false;
    }

    const beforeGear = {
        w: player.equippedWeapon?.name,
        c: player.equippedCatalyst?.name,
        a: player.equippedArmor?.name,
        s: player.equippedShield?.name,
        l: player.equippedLure
    };

    player.equipItem(itemKey, false);

    const changed =
        beforeGear.w !== player.equippedWeapon?.name ||
        beforeGear.c !== player.equippedCatalyst?.name ||
        beforeGear.a !== player.equippedArmor?.name ||
        beforeGear.s !== player.equippedShield?.name ||
        beforeGear.l !== player.equippedLure;

    updateStatsView();

    if (inBattle) {
        if (changed) {
            addToLog(`You spend your turn equipping the ${details.name}.`, 'text-yellow-300');
            returnToBattleFromInventory();
        } else {
            isProcessingAction = false;
            gameState.isPlayerTurn = true;
        }
    } else {
        renderInventory();
    }
}

/**
 * Global UI wrapper for unequipping gear.
 * Fixed: no longer overwrites default fallback gear (`fists`, `travelers_garb`, etc.) with `null`.
 */
function unequipItem(itemType, shouldRender = true, inBattle = false) {
    if (!player) return;

    if (inBattle && (!gameState.isPlayerTurn || isProcessingAction)) {
        addToLog("Cannot change gear right now.", 'text-red-400');
        return;
    }

    const unequippedKey = player.unequipItem(itemType, false);
    if (unequippedKey) {
        if (inBattle) {
            addToLog("Turn consumed.", "text-yellow-300 text-xs");
            isProcessingAction = true;
            gameState.isPlayerTurn = false;
            updateStatsView();
            returnToBattleFromInventory();
        } else {
            updateStatsView();
            if (shouldRender && gameState.currentView === 'inventory') renderInventory();
            if (shouldRender && gameState.currentView === 'character_sheet') renderCharacterSheet();
        }
    } else if (inBattle) {
        isProcessingAction = false;
        gameState.isPlayerTurn = true;
    }
}

// =============================================================================
// SECTION 3: SHOPS, ENCHANTING, INN & SPELL TRAINING
// =============================================================================

/**
 * Calculates final purchase price applying Artisan's Eye, Guild Supply Lines,
 * Logistics of War, and Goblinoid Sticky Fingers.
 */
window.calculateAdjustedPrice = function(itemKey, priceMultiplier = 1.0) {
    const details = getItemDetails(itemKey);
    if (!details) return 0;

    let price = (details.price || 0) * priceMultiplier;

    // 1. Artisan's Eye (-10% on Weapons, Armor, Shields, Catalysts, Lures)
    if (player.isSkillActive('appraisers_eye')) {
        if (WEAPONS[itemKey] || ARMOR[itemKey] || SHIELDS[itemKey] || CATALYSTS[itemKey] || LURES[itemKey]) {
            price *= 0.90;
        }
    }

    // 2. Guild Supply Lines (-25% on Light Armor & Parrying Shields)
    if (player.isSkillActive('guild_supply_lines')) {
        const isLightArmor = Boolean(ARMOR[itemKey] && ARMOR_TYPES[itemKey] === 'Light');
        const isParryShield = Boolean(SHIELDS[itemKey] && (details.effect?.type === 'parry' || details.effect?.parry));
        if (isLightArmor || isParryShield) price *= 0.75;
    }

    // 3. Logistics of War (-25% on Heavy Armor & Blocking Shields)
    if (player.isSkillActive('logistics_of_war')) {
        const isHeavyArmor = Boolean(ARMOR[itemKey] && details.metallic);
        const isBlockShield = Boolean(SHIELDS[itemKey] && (details.blockChance > 0 || details.effect?.blockChance));
        if (isHeavyArmor || isBlockShield) price *= 0.75;
    }

    // 4. Goblinoid Sticky Fingers
    if (player.race === 'Goblinoid') {
        let discount = 0.10;
        if (player.level >= 20 && player.rollForEffect(0.2, 'Goblinoid Buy Bonus')) {
            discount += 0.20;
            addToLog("Sticky Fingers! You haggle an extra discount!", "text-green-300");
        }
        price *= (1.0 - discount);
    }

    return Math.floor(price);
};

function buyItem(itemKey, shopType, priceOverride = null) {
    const details = getItemDetails(itemKey);
    if (!details) return;

    const finalPrice = priceOverride !== null ? priceOverride : window.calculateAdjustedPrice(itemKey, 1.0);
    if (player.gold < finalPrice) {
        addToLog("Not enough gold!", "text-red-500");
        playSound('error');
        return;
    }

    player.gold -= finalPrice;
    player.addToInventory(itemKey);
    playSound('buy');
    addToLog(`Bought ${details.name} for ${finalPrice} G.`, "text-yellow-400");
    updateStatsView();

    if (shopType === 'store') renderShop('store');
    else if (shopType === 'black_market') renderShop('black_market');
    else if (shopType === 'blacksmith') renderBlacksmithBuy();
    else if (shopType === 'sage_tower') renderSageTowerBuy();
    else if (shopType === 'event_shop' && typeof renderEventShop === 'function') renderEventShop();
}

function sellItem(category, itemKey, baseSellPrice, isCraftedSale = false) {
    if (!player) return;
    const details = getItemDetails(itemKey);
    if (!details) return;

    let itemRemoved = false;
    if (category === 'items' || category === 'lures') {
        if (player.inventory[category]?.[itemKey] > 0) {
            player.inventory[category][itemKey]--;
            if (isCraftedSale && player.inventory.craftedCounts?.[itemKey] > 0) {
                player.inventory.craftedCounts[itemKey]--;
                if (player.inventory.craftedCounts[itemKey] <= 0) {
                    delete player.inventory.craftedCounts[itemKey];
                    if (player.inventory.craftedAvgValues) delete player.inventory.craftedAvgValues[itemKey];
                }
            }
            if (player.inventory[category][itemKey] <= 0) {
                delete player.inventory[category][itemKey];
                if (player.inventory.craftedCounts) delete player.inventory.craftedCounts[itemKey];
                if (player.inventory.craftedAvgValues) delete player.inventory.craftedAvgValues[itemKey];
            }
            itemRemoved = true;
        }
    } else {
        const list = player.inventory[category];
        const idx = list ? list.indexOf(itemKey) : -1;
        if (idx > -1) {
            list.splice(idx, 1);
            itemRemoved = true;
        }
    }

    if (!itemRemoved) {
        addToLog("Could not find the item to sell.", 'text-red-400');
        return;
    }

    let finalSellPrice = baseSellPrice;
    if (isCraftedSale && player.inventory.craftedAvgValues?.[itemKey]) {
        finalSellPrice = Math.floor(player.inventory.craftedAvgValues[itemKey] * 1.5);
    }

    let bonusMult = 1.0;
    if (player.race === 'Goblinoid') {
        bonusMult += 0.10;
        if (player.level >= 20 && player.rollForEffect(0.2, 'Goblinoid Sell Bonus')) {
            bonusMult += 0.20;
            addToLog("Sticky Fingers! You swindle some extra coin!", "text-green-300");
        }
    }
    if (player.isSkillActive('mercantile_intuition')) bonusMult += 0.10;
    if (player.isSkillActive('magnates_ledger')) bonusMult += 0.15;
    if (player.isSkillActive('grandmasters_touch') && ['weapons', 'armor', 'shields', 'catalysts'].includes(category)) bonusMult += 0.10;
    if (player.isSkillActive('verdant_transmutation') && ['items', 'lures'].includes(category)) bonusMult += 0.20;

    finalSellPrice = Math.floor(finalSellPrice * bonusMult);
    player.gold += finalSellPrice;
    addToLog(`You sold ${details.name} for ${finalSellPrice} G.`, 'text-yellow-400');
    updateStatsView();
    renderSell();
}

function enchantItem(gearType, elementKey) {
    if (!player) return;

    const map = {
        weapon: { gear: player.equippedWeapon, prop: 'weaponElement', catalog: WEAPONS },
        armor:  { gear: player.equippedArmor,  prop: 'armorElement',  catalog: ARMOR },
        shield: { gear: player.equippedShield, prop: 'shieldElement', catalog: SHIELDS }
    };
    const slot = map[gearType];
    if (!slot) return;

    const { gear, prop, catalog } = slot;
    const itemKey = findKeyByInstance(catalog, gear);

    if (!gear || gear.rarity === 'Broken' || !gear.rarity) {
        addToLog("You cannot enchant this item.", 'text-red-400');
        return;
    }
    if (player[prop] === elementKey) {
        addToLog(`This item is already enchanted with ${elementKey}.`, 'text-yellow-400');
        return;
    }

    const costs = ENCHANTING_COSTS[gear.rarity];
    const essenceKey = `${elementKey}_essence`;
    const essenceDetails = getItemDetails(essenceKey);
    if (!costs || !essenceDetails) return;

    if ((player.inventory.items[essenceKey] || 0) < costs.essence) {
        addToLog(`You need ${costs.essence} ${essenceDetails.name} to enchant this.`, 'text-red-400');
        return;
    }
    if (player.gold < costs.gold) {
        addToLog(`You need ${costs.gold} G to enchant this.`, 'text-red-400');
        return;
    }

    player.inventory.items[essenceKey] -= costs.essence;
    if (player.inventory.items[essenceKey] <= 0) delete player.inventory.items[essenceKey];
    player.gold -= costs.gold;

    if (itemKey) player.enchantments[itemKey] = elementKey;
    player[prop] = elementKey;

    addToLog(`You successfully enchanted your ${gear.name} with the power of ${elementKey}!`, 'text-green-400 font-bold');
    updateStatsView();
    renderEnchanterEnchant(elementKey);
}

async function restAtInn(cost) {
    if (cost > 0 && player.gold < cost) {
        addToLog("You can't afford a room.", "text-red-400");
        return;
    }
    player.gold -= cost;
    if (cost > 0) addToLog(`You pay <span class="font-bold">${cost} G</span> for a room.`, 'text-yellow-400');

    if (player.rollForEffect(0.05, 'Inn Ambush') && cost > 0) {
        addToLog("You are ambushed in your sleep!", 'text-red-500 font-bold');
        const eligible = player.biomeOrder.filter(b => BIOMES[b]?.tier <= player.playerTier);
        const ambushBiome = eligible.length > 0 ? eligible[Math.floor(Math.random() * eligible.length)] : player.biomeOrder[0];
        setTimeout(() => startBattle(ambushBiome), 2000);
        return;
    }

    player.hp = player.maxHp;
    player.mp = player.maxMp;
    player.questsTakenToday = [];
    player.seed = Math.floor(Math.random() * 1000000);
    generateBlackMarketStock();
    await generateBarracksRoster();
    player.clearFoodBuffs();
    if (player.npcAlly) player.npcAlly.clearFoodBuffs();
    addToLog("You wake up feeling refreshed. The quest board and black market have new offerings.", 'text-green-400 font-bold');
    updateStatsView();
    setTimeout(() => (typeof renderTownSquare === 'function' ? renderTownSquare() : renderTown()), 1500);
}

function upgradeSpell(spellKey) {
    const spellData = SPELLS[spellKey];
    const playerSpell = player.spells[spellKey];
    if (!spellData) return;

    if (!playerSpell) {
        const learnCost = spellData.learnCost || 0;
        if (player.gold >= learnCost) {
            player.gold -= learnCost;
            player.spells[spellKey] = { tier: 1 };
            addToLog(`You have learned the basics of <span class="font-bold text-purple-300">${spellData.tiers[0].name}</span>!`, 'text-green-400');
        } else {
            addToLog(`You need ${learnCost} G to learn this spell.`, 'text-red-400');
        }
        updateStatsView();
        renderSageTowerTrain();
        return;
    }

    const currentTierIndex = playerSpell.tier - 1;
    if (currentTierIndex >= spellData.tiers.length - 1) {
        addToLog("This spell is already at its maximum tier.", 'text-yellow-400');
        return;
    }

    const tierData = spellData.tiers[currentTierIndex];
    const requiredEssences = tierData.upgradeEssences || {};
    if (player.gold < tierData.upgradeCost) {
        addToLog(`You need ${tierData.upgradeCost} G to upgrade this spell.`, 'text-red-400');
        return;
    }
    for (const eKey in requiredEssences) {
        if ((player.inventory.items[eKey] || 0) < requiredEssences[eKey]) {
            addToLog(`You need ${requiredEssences[eKey]}x ${getItemDetails(eKey)?.name || eKey}.`, 'text-red-400');
            return;
        }
    }

    player.gold -= tierData.upgradeCost;
    for (const eKey in requiredEssences) {
        player.inventory.items[eKey] -= requiredEssences[eKey];
        if (player.inventory.items[eKey] <= 0) delete player.inventory.items[eKey];
    }

    player.spells[spellKey].tier++;
    addToLog(`You have upgraded to <span class="font-bold text-purple-300">${spellData.tiers[currentTierIndex + 1].name}</span>!`, 'text-green-400');
    updateStatsView();
    renderSageTowerTrain();
}

// =============================================================================
// SECTION 4: BLACKSMITH, MAGIC SHOP & WITCH'S COVEN
// =============================================================================

/**
 * Helper to count and consume any ingredient (consumable item OR unequipped gear).
 */
function _countIngredientOwned(ingKey) {
    if (ITEMS[ingKey]) return player.inventory.items?.[ingKey] || 0;
    if (WEAPONS[ingKey]) return (player.inventory.weapons || []).filter(k => k === ingKey).length;
    if (ARMOR[ingKey]) return (player.inventory.armor || []).filter(k => k === ingKey).length;
    if (SHIELDS[ingKey]) return (player.inventory.shields || []).filter(k => k === ingKey).length;
    if (CATALYSTS[ingKey]) return (player.inventory.catalysts || []).filter(k => k === ingKey).length;
    return 0;
}

function _consumeIngredient(ingKey, amount) {
    if (ITEMS[ingKey]) {
        player.inventory.items[ingKey] -= amount;
        if (player.inventory.items[ingKey] <= 0) delete player.inventory.items[ingKey];
        return;
    }
    const cat =
        WEAPONS[ingKey] ? 'weapons' :
        ARMOR[ingKey] ? 'armor' :
        SHIELDS[ingKey] ? 'shields' :
        CATALYSTS[ingKey] ? 'catalysts' : null;
    if (!cat || !player.inventory[cat]) return;

    for (let i = 0; i < amount; i++) {
        const idx = player.inventory[cat].indexOf(ingKey);
        if (idx > -1) player.inventory[cat].splice(idx, 1);
    }
}

/**
 * Forges a Blacksmith recipe (supports blueprints, equipment ingredients,
 * flexible base-weapon dropdowns, and Steel-Shaper's Thrift discount).
 */
function craftBlacksmithItem(recipeKey) {
    const recipe = BLACKSMITH_RECIPES[recipeKey];
    if (!recipe) return;

    if (recipe.requiredRecipe && !player.inventory.items?.[recipe.requiredRecipe]) {
        addToLog("You do not possess the blueprint to forge this.", "text-red-400");
        return;
    }

    const craftCost = player.isSkillActive('forge_economy') ? Math.floor(recipe.cost * 0.75) : recipe.cost;
    if (player.gold < craftCost) {
        addToLog("You cannot afford the Blacksmith's forging fee.", "text-red-400");
        return;
    }

    // Flexible base weapon verification
    let matchedWepKey = null;
    let wepIndexToRemove = -1;
    if (recipe.flexibleIngredient) {
        const dropdown = document.getElementById(`flex-select-${recipeKey}`);
        if (!dropdown || !dropdown.value) {
            addToLog("You must select a valid base weapon to forge this.", "text-red-400");
            return;
        }
        matchedWepKey = dropdown.value;
        const equippedKey = findKeyByInstance(WEAPONS, player.equippedWeapon);
        const ownedCount = (player.inventory.weapons || []).filter(k => k === matchedWepKey).length;
        if (equippedKey === matchedWepKey && ownedCount <= 1) {
            addToLog("You cannot forge a weapon that is currently equipped. Unequip it first.", "text-yellow-400");
            return;
        }
        wepIndexToRemove = (player.inventory.weapons || []).indexOf(matchedWepKey);
        if (wepIndexToRemove === -1) {
            addToLog("Could not locate the selected weapon in your inventory.", "text-red-400");
            return;
        }
    }

    // Standard & Equipment ingredient verification
    for (const ingKey in recipe.ingredients) {
        const required = recipe.ingredients[ingKey];
        if (_countIngredientOwned(ingKey) < required) {
            addToLog(`You lack the required materials: ${getItemDetails(ingKey)?.name || ingKey}.`, "text-red-400");
            return;
        }
    }

    // Consume resources
    if (recipe.flexibleIngredient && wepIndexToRemove !== -1) {
        const consumedName = WEAPONS[matchedWepKey]?.name || matchedWepKey;
        player.inventory.weapons.splice(wepIndexToRemove, 1);
        addToLog(`The Blacksmith throws your ${consumedName} into the roaring forge...`, "text-gray-400 italic");
    }

    player.gold -= craftCost;
    for (const ingKey in recipe.ingredients) {
        _consumeIngredient(ingKey, recipe.ingredients[ingKey]);
    }

    const yieldAmt = recipe.yield || 1;
    player.addToInventory(recipe.output, yieldAmt, true);

    if (player.activeQuest?.category === 'creation' && player.activeQuest.target === recipe.output) {
        player.questProgress += yieldAmt;
        addToLog(`Quest progress: ${player.questProgress}/${getQuestDetails(player.activeQuest).required}`, 'text-amber-300');
    }

    addToLog(`The Blacksmith strikes the anvil! Successfully forged: ${getItemDetails(recipe.output)?.name || recipe.output}!`, "text-orange-400 font-bold");
    playSound('click');
    updateStatsView();
    if (typeof renderBlacksmithCraft === 'function') renderBlacksmithCraft();
}

function craftGear(recipeKey, sourceShop) {
    if (sourceShop !== 'magic') {
        craftBlacksmithItem(recipeKey);
        return;
    }

    const recipe = MAGIC_SHOP_RECIPES[recipeKey];
    if (!recipe) return;

    const craftCost = player.isSkillActive('resonant_synthesis') ? Math.floor(recipe.cost * 0.75) : recipe.cost;
    if (player.gold < craftCost) {
        addToLog("You can't afford the fee.", 'text-red-400');
        return;
    }

    for (const ingKey in recipe.ingredients) {
        const required = recipe.ingredients[ingKey];
        if (_countIngredientOwned(ingKey) < required) {
            addToLog(`You need ${required}x ${getItemDetails(ingKey)?.name || ingKey}.`, 'text-red-400');
            return;
        }
    }

    // Fixed: deducts discounted `craftCost` instead of raw `recipe.cost`
    player.gold -= craftCost;
    for (const ingKey in recipe.ingredients) {
        _consumeIngredient(ingKey, recipe.ingredients[ingKey]);
    }

    player.addToInventory(recipe.output, 1, false);
    addToLog(`You successfully created a <span class="font-bold text-green-300">${getItemDetails(recipe.output)?.name || recipe.output}</span>!`);

    if (player.activeQuest?.category === 'creation' && player.activeQuest.target === recipe.output) {
        player.questProgress++;
        addToLog(`Quest progress: ${player.questProgress}/${getQuestDetails(player.activeQuest).required}`, 'text-amber-300');
    }

    updateStatsView();
    renderSageTowerCraft();
}

function brewWitchPotion(recipeKey) {
    const recipe = WITCH_COVEN_RECIPES[recipeKey];
    // Fixed: check `recipe.hearts === undefined` so `hearts: 0` potions are brewable
    if (!recipe || recipe.hearts === undefined) return;

    const brewCost = player.isSkillActive('apothecary_wisdom') ? Math.floor(recipe.cost * 0.75) : recipe.cost;
    if (player.gold < brewCost) {
        addToLog(`You need ${brewCost} Gold.`, 'text-red-400');
        return;
    }
    if ((player.inventory.items['undying_heart'] || 0) < recipe.hearts) {
        addToLog(`You need ${recipe.hearts} Undying Hearts.`, 'text-red-400');
        return;
    }
    for (const ingKey in recipe.ingredients) {
        if ((player.inventory.items[ingKey] || 0) < recipe.ingredients[ingKey]) {
            addToLog(`You lack the required ingredients. Need ${recipe.ingredients[ingKey]}x ${getItemDetails(ingKey)?.name || ingKey}.`, 'text-red-400');
            return;
        }
    }

    player.gold -= brewCost;
    if (recipe.hearts > 0) {
        player.inventory.items['undying_heart'] -= recipe.hearts;
        if (player.inventory.items['undying_heart'] <= 0) delete player.inventory.items['undying_heart'];
    }
    for (const ingKey in recipe.ingredients) {
        player.inventory.items[ingKey] -= recipe.ingredients[ingKey];
        if (player.inventory.items[ingKey] <= 0) delete player.inventory.items[ingKey];
    }

    player.addToInventory(recipe.output, 1, false);
    addToLog(`You successfully brewed a <span class="font-bold text-green-300">${getItemDetails(recipe.output)?.name || recipe.output}</span>!`);

    if (player.activeQuest?.category === 'creation' && player.activeQuest.target === recipe.output) {
        player.questProgress++;
        addToLog(`Quest progress: ${player.questProgress}/${getQuestDetails(player.activeQuest).required}`, 'text-amber-300');
    }

    updateStatsView();
    renderWitchsCoven('brew');
}

function transmuteWitchItem(recipeKey) {
    const recipe = WITCH_COVEN_RECIPES[recipeKey];
    if (!recipe || recipe.hearts !== undefined) return;

    const cost = player.isSkillActive('resonant_synthesis') ? Math.floor(recipe.cost * 0.75) : recipe.cost;
    if (player.gold < cost) {
        addToLog(`You need ${cost} Gold.`, 'text-red-400');
        return;
    }
    for (const ingKey in recipe.ingredients) {
        if ((player.inventory.items[ingKey] || 0) < recipe.ingredients[ingKey]) {
            addToLog(`You lack the required ingredients. Need ${recipe.ingredients[ingKey]}x ${getItemDetails(ingKey)?.name || ingKey}.`, 'text-red-400');
            return;
        }
    }

    player.gold -= cost;
    for (const ingKey in recipe.ingredients) {
        player.inventory.items[ingKey] -= recipe.ingredients[ingKey];
        if (player.inventory.items[ingKey] <= 0) delete player.inventory.items[ingKey];
    }

    player.addToInventory(recipe.output, 1, true);
    updateStatsView();
    renderWitchsCoven('transmute');
}

function resetStatsCoven() {
    const cost = WITCH_COVEN_SERVICES.resetStats;
    const hearts = player.inventory.items['undying_heart'] || 0;
    if (player.gold < cost.gold || hearts < cost.hearts) {
        addToLog("You lack the required payment to reset your fate.", 'text-red-400');
        return;
    }

    const raceData = RACES[player.race];
    const classData = CLASSES[player._classKey];
    if (!raceData || !classData) {
        addToLog("Critical Error: Cannot find Race or Class data. Stat reset aborted.", "text-red-500");
        return;
    }

    player.gold -= cost.gold;
    player.inventory.items['undying_heart'] -= cost.hearts;
    if (player.inventory.items['undying_heart'] <= 0) delete player.inventory.items['undying_heart'];

    const pointsToRefund =
        (player.bonusVigor || 0) + (player.bonusFocus || 0) + (player.bonusStamina || 0) +
        (player.bonusStrength || 0) + (player.bonusIntelligence || 0) + (player.bonusLuck || 0);
    player.statPoints = (player.statPoints || 0) + pointsToRefund;

    player.vigor = (raceData.Vigor || 0) + (classData.bonusStats.Vigor || 0);
    player.focus = (raceData.Focus || 0) + (classData.bonusStats.Focus || 0);
    player.stamina = (raceData.Stamina || 0) + (classData.bonusStats.Stamina || 0);
    player.strength = (raceData.Strength || 0) + (classData.bonusStats.Strength || 0);
    player.intelligence = (raceData.Intelligence || 0) + (classData.bonusStats.Intelligence || 0);
    player.luck = (raceData.Luck || 0) + (classData.bonusStats.Luck || 0);

    player.bonusVigor = player.bonusFocus = player.bonusStamina = 0;
    player.bonusStrength = player.bonusIntelligence = player.bonusLuck = 0;

    player.recalculateGrowthBonuses();
    player.hp = player.maxHp;
    player.mp = player.maxMp;

    addToLog("The witch chants, and you feel your body's potential restored. Your stats have been reset.", 'text-purple-300');
    updateStatsView();
    saveGame(false, true);
    setTimeout(() => renderCharacterSheet(true), 1000);
}

function changeCharacterAspect(aspectType, newKey) {
    const costMap = {
        race: WITCH_COVEN_SERVICES.changeRace,
        class: WITCH_COVEN_SERVICES.changeClass,
        background: WITCH_COVEN_SERVICES.changeBackground
    };
    const cost = costMap[aspectType];
    if (!cost) return;

    const hearts = player.inventory.items['undying_heart'] || 0;
    if (player.gold < cost.gold || hearts < cost.hearts) {
        addToLog("You lack the required payment for such a powerful ritual.", 'text-red-400');
        return;
    }

    const newAffinity = (aspectType === 'race' && newKey === 'Elementals')
        ? (document.getElementById('race-change-select-affinity')?.value || 'fire')
        : null;

    player.gold -= cost.gold;
    player.inventory.items['undying_heart'] -= cost.hearts;
    if (player.inventory.items['undying_heart'] <= 0) delete player.inventory.items['undying_heart'];

    // Reverse old aspect bonuses
    if (aspectType === 'class' && player._classKey && CLASSES[player._classKey]) {
        const oldBonus = CLASSES[player._classKey].bonusStats;
        for (const stat in oldBonus) player[stat.toLowerCase()] -= (oldBonus[stat] || 0);
    } else if (aspectType === 'race' && RACES[player.race]) {
        const oldRace = RACES[player.race];
        ['Vigor', 'Focus', 'Stamina', 'Strength', 'Intelligence', 'Luck'].forEach(s => {
            player[s.toLowerCase()] -= (oldRace[s] || 0);
        });
    }

    // Apply new aspect
    if (aspectType === 'class' && CLASSES[newKey]) {
        const newClass = CLASSES[newKey];
        player.class = newClass.name;
        player._classKey = newKey;
        for (const stat in newClass.bonusStats) player[stat.toLowerCase()] += (newClass.bonusStats[stat] || 0);
        player.updateAbilityReferences();
    } else if (aspectType === 'race' && RACES[newKey]) {
        const newRace = RACES[newKey];
        player.race = newKey;
        player.elementalAffinity = newAffinity;
        ['Vigor', 'Focus', 'Stamina', 'Strength', 'Intelligence', 'Luck'].forEach(s => {
            player[s.toLowerCase()] += (newRace[s] || 0);
        });
        player.updateAbilityReferences();
    } else if (aspectType === 'background' && BACKGROUNDS[newKey]) {
        player.background = BACKGROUNDS[newKey].name;
        player.backgroundKey = newKey;
    }

    player.recalculateGrowthBonuses();
    player.hp = player.maxHp;
    player.mp = player.maxMp;

    addToLog("The world shifts around you. You are... different.", 'text-purple-300 font-bold');
    updateStatsView();
    saveGame(false, true);
    renderWitchsCoven('rebirth');
}

function resetSkillsCoven() {
    let spentMastery = 0;
    player.unlockedSkills.forEach(skillId => {
        if (SKILL_TREE[skillId]?.costType === 'mastery' && skillId !== 'the_root') spentMastery++;
    });

    const service = WITCH_COVEN_SERVICES.resetSkills;
    const totalGold = service.base.gold + (spentMastery * service.perMastery.gold);
    const totalHearts = service.base.hearts + (spentMastery * service.perMastery.hearts);

    if (player.gold < totalGold || (player.inventory.items['undying_heart'] || 0) < totalHearts) {
        addToLog(`You lack the required payment. Need: <span class="text-yellow-400">${totalGold} G</span>, <span class="text-purple-300">${totalHearts} Hearts</span>.`, 'text-red-400');
        return;
    }

    player.gold -= totalGold;
    player.inventory.items['undying_heart'] -= totalHearts;
    if (player.inventory.items['undying_heart'] <= 0) delete player.inventory.items['undying_heart'];

    player.unlockedSkills = ['the_root'];
    player.equippedSkills = [];
    player.skillToggles = {};
    player.recalculateSkillPoints();

    addToLog("The Witch unravels your fate. Your skills have been forgotten, allowing you to forge a new path.", 'text-purple-300 font-bold');
    updateStatsView();
    saveGame(false, true);
    renderWitchsCoven('reset_skills');
}

/**
 * Extracts a Legendary weapon or spell Tome from a Boss Soul at the Witch's Coven.
 */
function transposeSoul(recipeKey) {
    const recipe = TRANSPOSITION_RECIPES[recipeKey];
    if (!recipe) return;

    if (player.gold < (recipe.cost || 0)) {
        addToLog(`You need ${recipe.cost} Gold.`, 'text-red-400');
        return;
    }
    for (const ingKey in recipe.ingredients) {
        if ((player.inventory.items[ingKey] || 0) < recipe.ingredients[ingKey]) {
            addToLog(`You lack ${recipe.ingredients[ingKey]}x ${getItemDetails(ingKey)?.name || ingKey}.`, 'text-red-400');
            return;
        }
    }

    player.gold -= (recipe.cost || 0);
    for (const ingKey in recipe.ingredients) {
        player.inventory.items[ingKey] -= recipe.ingredients[ingKey];
        if (player.inventory.items[ingKey] <= 0) delete player.inventory.items[ingKey];
    }

    player.addToInventory(recipe.output, 1, true);
    addToLog(`Divine Transposition complete! You receive <span class="font-bold text-yellow-300">${getItemDetails(recipe.output)?.name || recipe.output}</span>!`, 'text-purple-300 font-bold');
    updateStatsView();
    saveGame(false, true);
    renderWitchsCoven('transpose');
}

// =============================================================================
// SECTION 5: HOME ALCHEMY LAB
// =============================================================================

function determineBrewingOutcome(ingredients) {
    const alchemyTier = player.house.alchemyTier || 1;
    const isSpecificItem = (key) => Boolean(getItemDetails(key));

    for (const recipeKey in ALCHEMY_RECIPES) {
        const recipe = ALCHEMY_RECIPES[recipeKey];
        if (recipe.tier > alchemyTier) continue;

        let isMatch = true;
        const available = [...ingredients];
        const reqKeys = Object.keys(recipe.ingredients).sort((a, b) => Number(isSpecificItem(b)) - Number(isSpecificItem(a)));
        const ingredientsToConsume = {};

        for (const reqKey of reqKeys) {
            const count = recipe.ingredients[reqKey];
            const isReqSpecific = isSpecificItem(reqKey);

            for (let i = 0; i < count; i++) {
                const foundIdx = isReqSpecific
                    ? available.indexOf(reqKey)
                    : available.findIndex(k => {
                        const d = getItemDetails(k);
                        return d && (d.cookingType === reqKey || d.alchemyType === reqKey);
                    });

                if (foundIdx !== -1) {
                    const [usedItem] = available.splice(foundIdx, 1);
                    ingredientsToConsume[usedItem] = (ingredientsToConsume[usedItem] || 0) + 1;
                } else {
                    isMatch = false;
                    break;
                }
            }
            if (!isMatch) break;
        }

        if (isMatch && available.length === 0) {
            return {
                success: true,
                potion: recipe.output,
                message: `You successfully brewed a ${getItemDetails(recipe.output)?.name || recipe.output}!`,
                ingredientsToConsume
            };
        }
    }

    const consumeAll = ingredients.reduce((acc, key) => {
        acc[key] = (acc[key] || 0) + 1;
        return acc;
    }, {});

    return {
        success: false,
        potion: `mysterious_concoction_t${alchemyTier}`,
        message: "The mixture bubbles violently and settles into a strange, unpredictable brew...",
        ingredientsToConsume: consumeAll
    };
}

function brewHomePotion(outcome) {
    let batchCost = 0;
    for (const key in outcome.ingredientsToConsume) {
        const qty = outcome.ingredientsToConsume[key];
        if (player.inventory.items[key]) {
            const details = getItemDetails(key);
            if (details?.price) batchCost += details.price * qty;
            player.inventory.items[key] -= qty;
            if (player.inventory.items[key] <= 0) delete player.inventory.items[key];
        }
    }

    addToLog(outcome.message, outcome.success ? 'text-green-400' : 'text-purple-400');
    player.addToInventory(outcome.potion, 1, false, true, batchCost);

    if (player.activeQuest?.category === 'creation' && player.activeQuest.target === outcome.potion) {
        player.questProgress++;
        addToLog(`Quest progress: ${player.questProgress}/${getQuestDetails(player.activeQuest).required}`, 'text-amber-300');
    }

    updateStatsView();
    return true;
}

// =============================================================================
// SECTION 6: QUEST BOARD LOGIC
// =============================================================================

function getQuestDetails(questIdentifier) {
    if (!questIdentifier?.category || !questIdentifier?.key) return null;
    const quest = QUESTS[questIdentifier.key] || null;
    if (!quest) return null;

    if (player.activeQuest?.key === questIdentifier.key && (quest.type === 'collection' || quest.type === 'creation')) {
        player.questProgress = _countIngredientOwned(quest.target);
    }
    return quest;
}

function acceptQuest(category, questKey) {
    if (player.activeQuest) {
        addToLog("You already have an active quest!");
        return;
    }
    player.activeQuest = { category, key: questKey };
    player.questProgress = 0;
    player.questsTakenToday.push(questKey);
    const quest = getQuestDetails(player.activeQuest);
    addToLog(`New quest accepted: <span class="font-bold" style="color: var(--text-accent);">${quest.title}</span>!`);
    updateStatsView();
    renderQuestBoard();
}

function completeQuest() {
    if (!player.activeQuest) return;
    const quest = getQuestDetails(player.activeQuest);
    if (!quest) return;

    const currentProgress = (quest.type === 'collection' || quest.type === 'creation')
        ? _countIngredientOwned(quest.target)
        : player.questProgress;

    if (currentProgress < quest.required) {
        addToLog(`You haven't met the requirements for "${quest.title}" yet.`, 'text-red-400');
        return;
    }

    if (quest.type === 'collection' || quest.type === 'creation') {
        _consumeIngredient(quest.target, quest.required);
    }

    addToLog(`Quest Complete: <span class="font-bold text-green-400">${quest.title}</span>!`);
    player.gainXp(quest.reward.xp);
    player.gold += quest.reward.gold;
    addToLog(`You received ${quest.reward.gold} G.`, 'text-yellow-400');
    if (quest.reward.item) player.addToInventory(quest.reward.item, 1, true);

    player.activeQuest = null;
    player.questProgress = 0;
    updateStatsView();
    renderQuestBoard();
}

function cancelQuest() {
    if (!player.activeQuest) return;
    const quest = getQuestDetails(player.activeQuest);
    if (!quest) return;

    const penalty = Math.max(50, (quest.tier || 1) * 25);
    if (player.gold < penalty) {
        addToLog(`You cannot afford the ${penalty} G fee to cancel the quest.`, 'text-red-400');
        return;
    }

    player.gold -= penalty;
    addToLog(`You paid a ${penalty} G fee and abandoned the quest: <span class="font-bold text-yellow-300">${quest.title}</span>.`, 'text-red-400');

    const idx = player.questsTakenToday.indexOf(player.activeQuest.key);
    if (idx > -1) player.questsTakenToday.splice(idx, 1);

    player.activeQuest = null;
    player.questProgress = 0;
    updateStatsView();
    renderQuestBoard();
}

// =============================================================================
// SECTION 7: HOUSING, STORAGE, GARDEN & KITCHEN
// =============================================================================

function buildHouse() {
    if (player.level < 5) {
        addToLog("You must be at least level 5 to build a house.", "text-red-400");
        return;
    }
    if (player.gold < 1000) {
        addToLog("You need 1000 Gold to build your house.", "text-red-400");
        return;
    }
    player.gold -= 1000;
    player.house.owned = true;
    player.house.storage = player.house.storage || { items: {}, weapons: [], armor: [], shields: [], catalysts: [], lures: {} };
    ['storageTier', 'gardenTier', 'kitchenTier', 'alchemyTier', 'trainingTier'].forEach(t => {
        if (player.house[t] === undefined) player.house[t] = 0;
    });
    if (!Array.isArray(player.house.garden)) player.house.garden = [];
    if (!Array.isArray(player.house.treePlots)) player.house.treePlots = [];

    addToLog("You hand over the gold and the deed is yours! Your new house is ready.", "text-green-400 font-bold");
    saveGame(false, true);
    updateStatsView();
    renderHouse();
}

async function restAtHouse() {
    player.hp = player.maxHp;
    player.mp = player.maxMp;
    player.questsTakenToday = [];
    player.seed = Math.floor(Math.random() * 1000000);
    generateBlackMarketStock();
    await generateBarracksRoster();
    player.clearFoodBuffs();
    if (player.npcAlly) player.npcAlly.clearFoodBuffs();
    addToLog("You rest in the comfort of your own bed and feel fully restored. Shops and quests have refreshed.", "text-green-400");
    updateStatsView();
    saveGame(false, true);
    renderHouse();
}

function _getStorageLimits() {
    const tier = player.house.storageTier || 0;
    const base = { unique: 10, stack: 10 };
    return tier > 0 ? (HOME_IMPROVEMENTS.storage.upgrades[tier - 1]?.limits || base) : base;
}

function _getStorageUniqueSet() {
    const s = player.house.storage;
    return new Set([
        ...Object.keys(s.items || {}),
        ...Object.keys(s.lures || {}),
        ...(s.weapons || []),
        ...(s.armor || []),
        ...(s.shields || []),
        ...(s.catalysts || [])
    ]);
}

function placeAllInStorage() {
    const storage = player.house.storage;
    const inventory = player.inventory;
    const limits = _getStorageLimits();
    const uniqueSet = _getStorageUniqueSet();
    let uniqueCount = uniqueSet.size;
    let movedCount = 0;
    let limitMsg = '';

    const categories = ['items', 'lures', 'weapons', 'armor', 'shields', 'catalysts'];
    for (const cat of categories) {
        if (!inventory[cat]) continue;
        if (!storage[cat]) storage[cat] = (cat === 'items' || cat === 'lures') ? {} : [];

        if (cat === 'items' || cat === 'lures') {
            for (const itemKey of Object.keys(inventory[cat])) {
                const details = getItemDetails(itemKey);
                if (!details || details.type === 'key' || details.rarity === 'Broken') continue;

                const space = limits.stack - (storage[cat][itemKey] || 0);
                if (space <= 0) { limitMsg = 'Stack limit reached for some items.'; continue; }

                const isNew = !uniqueSet.has(itemKey);
                if (isNew && uniqueCount >= limits.unique) { limitMsg = 'Unique item limit reached.'; continue; }

                const amt = Math.min(inventory[cat][itemKey], space);
                if (amt > 0) {
                    if (isNew) { uniqueSet.add(itemKey); uniqueCount++; }
                    storage[cat][itemKey] = (storage[cat][itemKey] || 0) + amt;
                    inventory[cat][itemKey] -= amt;
                    if (inventory[cat][itemKey] <= 0) delete inventory[cat][itemKey];
                    movedCount += amt;
                }
            }
        } else {
            for (let i = inventory[cat].length - 1; i >= 0; i--) {
                const itemKey = inventory[cat][i];
                const details = getItemDetails(itemKey);
                if (!details || details.rarity === 'Broken') continue;

                const isEquipped =
                    (cat === 'weapons' && player.equippedWeapon?.name === details.name) ||
                    (cat === 'armor' && player.equippedArmor?.name === details.name) ||
                    (cat === 'shields' && player.equippedShield?.name === details.name) ||
                    (cat === 'catalysts' && player.equippedCatalyst?.name === details.name);
                if (isEquipped) continue;

                const isNew = !uniqueSet.has(itemKey);
                if (isNew && uniqueCount >= limits.unique) { limitMsg = 'Unique item limit reached.'; continue; }

                if (isNew) { uniqueSet.add(itemKey); uniqueCount++; }
                storage[cat].push(itemKey);
                inventory[cat].splice(i, 1);
                movedCount++;
            }
        }
    }

    addToLog(movedCount > 0 ? `Moved ${movedCount} item(s) to storage.` : 'No unequipped items to move, or storage is full.');
    if (limitMsg) addToLog(`Could not move all items: ${limitMsg}`, 'text-yellow-400');
    renderHouseStorage();
}

function takeAllFromStorage() {
    player.house.storage = player.house.storage || { items: {}, weapons: [], armor: [], shields: [], catalysts: [], lures: {} };
    const categories = ['items', 'weapons', 'armor', 'shields', 'catalysts', 'lures'];
    let movedCount = 0;

    categories.forEach(cat => {
        if (!player.house.storage[cat]) return;
        if (!player.inventory[cat]) player.inventory[cat] = (cat === 'items' || cat === 'lures') ? {} : [];

        if (cat === 'items' || cat === 'lures') {
            for (const key in player.house.storage[cat]) {
                const count = player.house.storage[cat][key];
                if (count > 0) {
                    player.inventory[cat][key] = (player.inventory[cat][key] || 0) + count;
                    movedCount += count;
                }
            }
            player.house.storage[cat] = {};
        } else if (player.house.storage[cat].length > 0) {
            movedCount += player.house.storage[cat].length;
            player.inventory[cat].push(...player.house.storage[cat]);
            player.house.storage[cat] = [];
        }
    });

    addToLog(movedCount > 0 ? "Moved all items from storage to your inventory." : "Storage is already empty.");
    renderHouseStorage();
}

function moveToStorage(category, itemKey) {
    player.house.storage = player.house.storage || { items: {}, weapons: [], armor: [], shields: [], catalysts: [], lures: {} };
    const details = getItemDetails(itemKey);
    if (!details) return;

    const limits = _getStorageLimits();
    const uniqueSet = _getStorageUniqueSet();
    if (!uniqueSet.has(itemKey) && uniqueSet.size >= limits.unique) {
        addToLog('Your storage chest is full! You cannot add any more types of items.', 'text-red-400');
        return;
    }

    if (category === 'items' || category === 'lures') {
        if (!player.house.storage[category]) player.house.storage[category] = {};
        if ((player.house.storage[category][itemKey] || 0) >= limits.stack) {
            addToLog(`You cannot store any more ${details.name}. Stack limit (${limits.stack}) reached.`, 'text-red-400');
            return;
        }
        if (player.inventory[category]?.[itemKey] > 0) {
            player.inventory[category][itemKey]--;
            if (player.inventory[category][itemKey] <= 0) delete player.inventory[category][itemKey];
            player.house.storage[category][itemKey] = (player.house.storage[category][itemKey] || 0) + 1;
        }
    } else {
        if (!player.house.storage[category]) player.house.storage[category] = [];
        const idx = player.inventory[category]?.indexOf(itemKey) ?? -1;
        if (idx > -1) {
            player.inventory[category].splice(idx, 1);
            player.house.storage[category].push(itemKey);
        }
    }
    renderHouseStorage();
}

function moveFromStorage(category, itemKey) {
    if (!player.house.storage || !getItemDetails(itemKey)) return;

    if (category === 'items' || category === 'lures') {
        if (player.house.storage[category]?.[itemKey] > 0) {
            player.house.storage[category][itemKey]--;
            if (player.house.storage[category][itemKey] <= 0) delete player.house.storage[category][itemKey];
            player.inventory[category][itemKey] = (player.inventory[category][itemKey] || 0) + 1;
        }
    } else {
        const idx = player.house.storage[category]?.indexOf(itemKey) ?? -1;
        if (idx > -1) {
            player.house.storage[category].splice(idx, 1);
            player.inventory[category].push(itemKey);
        }
    }
    renderHouseStorage();
}

function purchaseHouseUpgrade(categoryKey) {
    const category = HOME_IMPROVEMENTS[categoryKey];
    if (!category) return;

    const currentTier = player.house[`${categoryKey}Tier`] || 0;
    if (currentTier >= category.upgrades.length) {
        addToLog("You've already fully upgraded this feature.", 'text-yellow-400');
        return;
    }

    const upgrade = category.upgrades[currentTier];
    if (player.gold < upgrade.cost) {
        addToLog(`You need ${upgrade.cost} G for the ${upgrade.name}.`, 'text-red-400');
        return;
    }

    player.gold -= upgrade.cost;
    player.house[`${categoryKey}Tier`]++;
    addToLog(`Upgrade purchased: ${upgrade.name}!`, 'text-green-400 font-bold');

    if (categoryKey === 'garden') {
        const newSize = upgrade.size.width * upgrade.size.height;
        const existing = player.house.garden || [];
        if (existing.length < newSize) {
            player.house.garden = Array.from({ length: newSize }, (_, i) =>
                existing[i] || { seed: null, plantedAt: 0, growthStage: 0 }
            );
        }
        if (upgrade.treeSize) {
            const treeSize = upgrade.treeSize.width * upgrade.treeSize.height;
            const existingTrees = player.house.treePlots || [];
            if (existingTrees.length < treeSize) {
                player.house.treePlots = Array.from({ length: treeSize }, (_, i) =>
                    existingTrees[i] || { seed: null, plantedAt: 0, growthStage: 0 }
                );
            }
        }
    }

    saveGame(false, true);
    updateStatsView();
    renderHomeImprovements(categoryKey);
}

// --- Garden ---
function updateGarden() {
    if (!player || !player.house?.owned || player.house.gardenTier === 0) return;
    if (!Array.isArray(player.house.garden)) player.house.garden = [];
    if (!Array.isArray(player.house.treePlots)) player.house.treePlots = [];

    const now = Date.now();
    let needsRender = false;

    const checkPlots = (plots) => {
        plots.forEach(plot => {
            if (!plot || !plot.seed || plot.plantedAt <= 0 || plot.growthStage >= 3) return;
            const seedInfo = SEEDS[plot.seed];
            if (!seedInfo) return;

            let totalGrowthTime = seedInfo.growthTime;
            if (player.isSkillActive('verdant_touch')) totalGrowthTime = Math.floor(totalGrowthTime * 0.90);
            if (plot.isAccelerated) totalGrowthTime = Math.floor(totalGrowthTime * 0.75);

            const elapsed = now - plot.plantedAt;
            let newStage = 0;
            if (elapsed >= totalGrowthTime) newStage = 3;
            else if (elapsed >= totalGrowthTime * 0.66) newStage = 2;
            else if (elapsed >= totalGrowthTime * 0.33) newStage = 1;

            if (newStage > plot.growthStage) {
                plot.growthStage = newStage;
                needsRender = true;
            }
        });
    };

    checkPlots(player.house.garden);
    checkPlots(player.house.treePlots);

    if (needsRender && gameState.currentView === 'garden') {
        renderGarden();
    }
}

function plantSeed(plotIndex, seedKey, isTreePlot) {
    const targetArray = isTreePlot ? player.house.treePlots : player.house.garden;
    if (!targetArray || plotIndex < 0 || plotIndex >= targetArray.length) {
        addToLog("Invalid plot selected.", "text-red-400");
        return;
    }
    if (targetArray[plotIndex]?.seed) {
        addToLog("This plot is already occupied.", "text-yellow-400");
        return;
    }
    if ((player.inventory.items[seedKey] || 0) < 1) {
        addToLog(`You don't have any ${getItemDetails(seedKey)?.name || seedKey}.`, 'text-red-400');
        hideSeedSelection();
        renderGarden();
        return;
    }

    player.inventory.items[seedKey]--;
    if (player.inventory.items[seedKey] <= 0) delete player.inventory.items[seedKey];

    const newPlot = {
        seed: seedKey,
        plantedAt: Date.now(),
        growthStage: 0,
        isAccelerated: false
    };

    // Fixed: applies Season of Plenty (harvest_festival) onto `newPlot` instead of undefined `plot`
    if (player.isSkillActive('harvest_festival')) {
        const roll = Math.random();
        if (roll < 0.01) {
            newPlot.growthStage = 3;
            addToLog("Season of Plenty: Instant Growth!", "text-green-300 font-bold");
        } else if (roll < 0.11) {
            newPlot.isAccelerated = true;
            addToLog("Season of Plenty: Rapid Growth (-25% time)!", "text-green-300");
        }
    }

    targetArray[plotIndex] = newPlot;
    addToLog(`You planted a ${getItemDetails(seedKey)?.name || seedKey}.`, 'text-green-400');
    hideSeedSelection();
    renderGarden();
    saveGame(false, true);
}

function harvestPlant(plotIndex, isTreePlot) {
    const targetArray = isTreePlot ? player.house.treePlots : player.house.garden;
    const plot = targetArray?.[plotIndex];
    if (!plot || plot.growthStage < 3) return;

    const seedInfo = SEEDS[plot.seed];
    if (!seedInfo) return;

    player.addToInventory(seedInfo.growsInto, 1, true);
    targetArray[plotIndex] = { seed: null, plantedAt: 0, growthStage: 0 };
    renderGarden();
    saveGame(false, true);
}

function processPlantInSeedmaker(plantKey) {
    if (!player.inventory.items?.[plantKey] || player.inventory.items[plantKey] < 1) {
        addToLog("You don't have any of that plant to process.", "text-red-400");
        return;
    }

    const seedKey = Object.keys(SEEDS).find(k => SEEDS[k].growsInto === plantKey);
    const plantDetails = getItemDetails(plantKey);
    const seedDetails = getItemDetails(seedKey);
    if (!seedKey || !plantDetails || !seedDetails) {
        addToLog("An error occurred. Could not find the seed for that plant.", "text-red-500");
        return;
    }

    player.inventory.items[plantKey]--;
    if (player.inventory.items[plantKey] <= 0) delete player.inventory.items[plantKey];

    let seedAmount = 2;
    if (player.rollForEffect(0.1, 'Seedmaker Bonus')) {
        seedAmount = 3;
        addToLog("Bonus! The seedmaker was extra efficient!", "text-green-300");
    }

    player.addToInventory(seedKey, seedAmount, true);
    addToLog(`You processed 1 ${plantDetails.name} into ${seedAmount} ${seedDetails.name}s.`);
    updateStatsView();
    saveGame(false, true);
}

// --- Home Kitchen ---
function cookRecipe(recipeKey) {
    const recipeData = COOKING_RECIPES[recipeKey];
    if (!recipeData) {
        addToLog("Invalid recipe.", "text-red-400");
        return;
    }

    const availableGeneric = { meat: [], veggie: [], seasoning: [] };
    Object.keys(player.inventory.items).forEach(itemKey => {
        const details = getItemDetails(itemKey);
        const count = player.inventory.items[itemKey];
        if (details?.cookingType && count > 0 && availableGeneric[details.cookingType]) {
            for (let i = 0; i < count; i++) {
                availableGeneric[details.cookingType].push({ key: itemKey, price: details.price || 0 });
            }
        }
    });
    for (const type in availableGeneric) {
        availableGeneric[type].sort((a, b) => a.price - b.price);
    }

    const ingredientsToConsume = {};
    for (const reqKey in recipeData.ingredients) {
        const requiredAmt = recipeData.ingredients[reqKey];
        if (['meat', 'veggie', 'seasoning'].includes(reqKey)) {
            if (availableGeneric[reqKey].length < requiredAmt) {
                addToLog("You don't have the required ingredients.", "text-red-400");
                return;
            }
            for (let i = 0; i < requiredAmt; i++) {
                const chosen = availableGeneric[reqKey][i].key;
                ingredientsToConsume[chosen] = (ingredientsToConsume[chosen] || 0) + 1;
            }
        } else {
            if ((player.inventory.items[reqKey] || 0) < requiredAmt) {
                addToLog("You don't have the required ingredients.", "text-red-400");
                return;
            }
            ingredientsToConsume[reqKey] = (ingredientsToConsume[reqKey] || 0) + requiredAmt;
        }
    }

    for (const itemKey in ingredientsToConsume) {
        player.inventory.items[itemKey] -= ingredientsToConsume[itemKey];
        if (player.inventory.items[itemKey] <= 0) delete player.inventory.items[itemKey];
    }

    const recipients = player.npcAlly ? [player, player.npcAlly] : [player];
    const effect = recipeData.effect;

    recipients.forEach(entity => {
        entity.clearFoodBuffs();
        if (effect.heal) entity.hp = Math.min(entity.maxHp, entity.hp + effect.heal);

        if (effect.type === 'full_restore') {
            entity.hp = entity.maxHp;
            entity.mp = entity.maxMp;
        } else if (effect.type === 'buff' && Array.isArray(effect.buffs)) {
            effect.buffs.forEach(buff => {
                entity.foodBuffs[buff.stat] = { value: buff.value, duration: buff.duration };
            });
            entity.hp = Math.min(entity.maxHp, entity.hp);
            entity.mp = Math.min(entity.maxMp, entity.mp);
        }
    });

    addToLog(`You cooked and ate ${recipeData.name}. You feel its effects!`, "text-green-400 font-bold");
    if (player.npcAlly) addToLog(`${player.npcAlly.name} shares in the meal!`, "text-blue-300");

    updateStatsView();
    renderKitchen();
    saveGame(false, true);
}

// =============================================================================
// SECTION 8: TOWN BARRACKS & NPC ALLY MANAGEMENT
// =============================================================================

function recruitAlly(rosterIndex) {
    const recruit = player.barracksRoster?.[rosterIndex];
    if (!recruit) return;

    const hireCost = Math.max(250, player.level * 100);
    if (player.gold < hireCost) {
        addToLog(`You need ${hireCost} G to hire ${recruit.name}.`, 'text-red-400');
        return;
    }

    player.gold -= hireCost;
    const ally = new NpcAlly(recruit.name, recruit.classKey, recruit.raceKey, player.level, recruit.backgroundKey, recruit.backgroundName);

    if (recruit.isGhost) {
        ally.isGhost = true;
        if (recruit.equippedWeaponKey && WEAPONS[recruit.equippedWeaponKey]) ally.equipItem(recruit.equippedWeaponKey, true);
        if (recruit.equippedCatalystKey && CATALYSTS[recruit.equippedCatalystKey]) ally.equipItem(recruit.equippedCatalystKey, true);
        if (recruit.equippedArmorKey && ARMOR[recruit.equippedArmorKey]) ally.equipItem(recruit.equippedArmorKey, true);
        if (recruit.equippedShieldKey && SHIELDS[recruit.equippedShieldKey]) ally.equipItem(recruit.equippedShieldKey, true);
        if (recruit.spells) ally.spells = JSON.parse(JSON.stringify(recruit.spells));
    }

    player.npcAlly = ally;
    player.encountersSinceLastPay = 0;
    addToLog(`Recruited ${ally.name}! "${ally._getDialogue('RECRUIT', player.name)}"`, 'text-blue-300 font-bold');
    updateStatsView();
    saveGame(false, true);
    renderBarracks();
}

function payAllySalary() {
    if (!player.npcAlly) return;
    const salary = Math.max(100, player.npcAlly.level * 50);
    if (player.gold < salary) {
        addToLog(`You cannot afford ${player.npcAlly.name}'s salary (${salary} G).`, 'text-red-400');
        return;
    }

    player.gold -= salary;
    player.encountersSinceLastPay = 0;
    addToLog(`You paid ${player.npcAlly.name} ${salary} G for their continued service.`, 'text-green-400');
    updateStatsView();
    saveGame(false, true);
    renderBarracks();
}

function toggleAllyRest() {
    if (!player.npcAlly) return;
    player.npcAlly.isResting = !player.npcAlly.isResting;
    addToLog(`${player.npcAlly.name} is now ${player.npcAlly.isResting ? 'resting at the Barracks' : 'ready for active duty'}.`, 'text-blue-300');
    saveGame(false, true);
    renderBarracks();
}

function dismissAlly() {
    if (!player.npcAlly) return;
    const ally = player.npcAlly;
    addToLog(`Dismissed ${ally.name}. "${ally._getDialogue('DISMISS', player.name)}"`, 'text-yellow-300');
    player.npcAlly = null;
    player.encountersSinceLastPay = 0;
    saveGame(false, true);
    renderBarracks();
}

function equipAllyGearFromPlayer(category, itemKey) {
    if (!player.npcAlly || !Array.isArray(player.inventory[category])) return;
    const idx = player.inventory[category].indexOf(itemKey);
    if (idx === -1) return;

    const slotType = category === 'armor' ? 'armor' : category.slice(0, -1);
    const oldKey = player.npcAlly.unequipItem(slotType, true);
    if (oldKey && getItemDetails(oldKey)?.price > 0) {
        player.inventory[category].push(oldKey);
    }

    player.inventory[category].splice(idx, 1);
    player.npcAlly.equipItem(itemKey, false);
    saveGame(false, true);
    renderNpcInventory();
}

function unequipAllyGearToPlayer(slotType) {
    if (!player.npcAlly) return;
    const oldKey = player.npcAlly.unequipItem(slotType, false);
    if (oldKey && getItemDetails(oldKey)?.price > 0) {
        player.addToInventory(oldKey, 1, false);
    }
    saveGame(false, true);
    renderNpcInventory();
}

function giveConsumableToAlly(itemKey) {
    if (!player.npcAlly || (player.inventory.items[itemKey] || 0) <= 0) return;
    const ally = player.npcAlly;
    const current = ally.inventory.items[itemKey] || 0;
    if (current >= (ally.inventory.stack || 10)) {
        addToLog(`${ally.name} cannot carry any more ${ITEMS[itemKey]?.name || itemKey}.`, 'text-red-400');
        return;
    }

    player.inventory.items[itemKey]--;
    if (player.inventory.items[itemKey] <= 0) delete player.inventory.items[itemKey];
    ally.inventory.items[itemKey] = current + 1;
    saveGame(false, true);
    renderNpcInventory();
}

function takeConsumableFromAlly(itemKey) {
    if (!player.npcAlly || (player.npcAlly.inventory.items[itemKey] || 0) <= 0) return;
    player.npcAlly.inventory.items[itemKey]--;
    if (player.npcAlly.inventory.items[itemKey] <= 0) delete player.npcAlly.inventory.items[itemKey];
    player.addToInventory(itemKey, 1, false);
    saveGame(false, true);
    renderNpcInventory();
}

function teachAllySpell(spellKey) {
    if (!player.npcAlly || !SPELLS[spellKey]) return;
    const ally = player.npcAlly;
    const tree = SPELLS[spellKey];
    const tier = ally.spells[spellKey]?.tier || 0;
    if (tier >= tree.tiers.length) return;

    const cost = tier === 0 ? (tree.learnCost || 250) : (tree.tiers[tier - 1]?.upgradeCost || 750);
    if (player.gold < cost) {
        addToLog(`Not enough gold (${cost} G needed).`, 'text-red-400');
        return;
    }

    player.gold -= cost;
    ally.spells[spellKey] = { tier: tier + 1 };
    addToLog(`${ally.name} learned ${tree.tiers[tier].name}!`, 'text-purple-300');
    updateStatsView();
    saveGame(false, true);
    renderNpcSpellTraining();
}