// engine_enemies.js
// Part 3 of 4 of the split Engine:
// Enemy class, combat AI, elemental & defense mitigation, status triggers,
// and Olympus Mons miniboss / Apex boss encounters.

class Enemy extends Entity {
    constructor(speciesData, rarityData, playerLevel, elementData = { key: 'none', adjective: '' }) {
        const statMultiplier = rarityData.multiplier;
        const rewardMultiplier = rarityData.rewardMultiplier || rarityData.multiplier;

        const finalHp = Math.floor((speciesData.base_hp + (playerLevel * 1.5)) * statMultiplier);
        const finalStrength = Math.floor((speciesData.base_strength + Math.floor(playerLevel / 2)) * statMultiplier);
        const finalDefense = (speciesData.base_defense || 0) + playerLevel;

        let mitigationPercent = 0.10;
        switch (rarityData.key) {
            case 'uncommon':  mitigationPercent = 0.20; break;
            case 'rare':      mitigationPercent = 0.30; break;
            case 'epic':      mitigationPercent = 0.40; break;
            case 'legendary': mitigationPercent = 0.50; break;
            default:          mitigationPercent = 0.10; break;
        }

        const rarityName = speciesData.rarityNames?.[rarityData.key] || speciesData.name;
        const name = elementData.key !== 'none' ? `${elementData.adjective} ${rarityName}` : rarityName;

        super(name);
        this.x = 0;
        this.y = 0;
        this.hp = finalHp;
        this.maxHp = finalHp;
        this.strength = finalStrength;

        // Respect explicit species damage dice (e.g., Olympus Mons bosses & static pillars)
        if (Array.isArray(speciesData.damage)) {
            this.damage = [...speciesData.damage];
        } else {
            const classDamage = MONSTER_CLASS_DAMAGE[speciesData.class] || { baseDice: 1, dieSides: 6 };
            const diceCount = Math.floor(1 + speciesData.tier * 0.5 + rarityData.rarityIndex * 0.5 + classDamage.baseDice * 0.5);
            this.damage = [Math.max(1, diceCount), classDamage.dieSides];
        }

        this.defense = finalDefense;
        this.mitigation = mitigationPercent;
        this.ability = speciesData.ability;
        this.element = elementData.key;
        this.range = speciesData.range !== undefined ? speciesData.range : 1;
        this.movement = speciesData.movement ? { ...speciesData.movement } : { speed: 2, type: 'ground' };

        const monstrosityBonus = speciesData.class === 'Monstrosity' ? 1.2 : 1;
        this.xpReward = Math.floor(speciesData.base_xp * rewardMultiplier * monstrosityBonus);
        this.goldReward = Math.floor(speciesData.base_gold * rewardMultiplier * monstrosityBonus);
        this.lootTable = { ...speciesData.loot_table };

        // Class-based drop modifiers (Beasts drop more materials, Humanoids more potions)
        const lootChanceMod = speciesData.class === 'Beast' ? 1.5 : 1;
        const potionMod = speciesData.class === 'Humanoid' ? 1.5 : 1;
        const potionKeys = [
            'health_potion', 'mana_potion',
            'condensed_health_potion', 'condensed_mana_potion',
            'superior_health_potion', 'superior_mana_potion'
        ];

        for (const itemKey in this.lootTable) {
            if (getItemDetails(itemKey)) {
                this.lootTable[itemKey] *= potionKeys.includes(itemKey) ? potionMod : lootChanceMod;
            }
        }

        this.speciesData = speciesData;
        this.rarityData = rarityData;

        if (this.element !== 'none') {
            const essenceKey = `${this.element}_essence`;
            if (ITEMS[essenceKey]) {
                this.lootTable[essenceKey] = (this.lootTable[essenceKey] || 0) + 0.3 + (rarityData.rarityIndex * 0.05);
            }
        }

        this.hasDealtDamageThisEncounter = false;
        this.isNpcMarked = false;
        this.hasShatteredThisTurn = false;

        if (this.speciesData.class === 'Undead') this.revived = false;
        if (this.ability === 'enrage') this.enrageUsed = false;
        if (this.ability === 'necromancy') { this.summonedAt50 = false; this.summonedAt10 = false; }
        if (this.ability === 'ultra_focus') this.ultraFocusTurns = 0;
        if (this.ability === 'alive_again') this.reviveChance = 1.0;
    }

    rollForEffect(baseChance, debugPurpose = "Unknown Effect") {
        if (logChanceCalculations) {
            addToLog(`DEBUG (Chance) [ENEMY: ${this.name} - ${debugPurpose}]: Base = ${(baseChance * 100).toFixed(1)}%`, 'text-gray-500');
        }
        if (baseChance <= 0) return false;
        if (baseChance >= 1) return true;
        return Math.random() < baseChance;
    }

    // =========================================================================
    // SECTION 1: AI TARGETING & TURN ORCHESTRATION
    // =========================================================================

    async attack() {
        this.attackParried = false;
        this.hasDealtDamageThisEncounter = true;

        // Static summon tokens (e.g., Obsidian Pillar) do not act
        if (this.movement.type === 'static' && this.range === 0 && this.ability === 'none') {
            return;
        }

        const ally = player.npcAlly;
        const allyIsValid = Boolean(ally && ally.hp > 0 && !ally.isFled && ally.x !== -1);

        const weaponRange = this.range || 1;
        const playerDist = Math.abs(this.x - player.x) + Math.abs(this.y - player.y);
        const allyDist = allyIsValid ? (Math.abs(this.x - ally.x) + Math.abs(this.y - ally.y)) : Infinity;

        // Phantom Step stealth check (broken for the round if the player attacked)
        const playerIsHidden = Boolean(
            player.skillToggles?.['assassins_gambit'] && !player.stealthBrokenThisTurn && playerDist > 1 && player.mp >= 10
        );

        const playerInRange = !playerIsHidden && (playerDist <= weaponRange);
        const allyInRange = allyIsValid && (allyDist <= weaponRange);

        let target = null;
        let moveTarget = null;

        if (playerInRange && allyInRange) {
            const playerHpPct = player.hp / Math.max(1, player.maxHp);
            const allyHpPct = ally.hp / Math.max(1, ally.maxHp);

            if (playerHpPct < allyHpPct) {
                target = player;
            } else if (allyHpPct < playerHpPct) {
                target = ally;
            } else {
                const isMagic = this.speciesData.damage_type === 'magical' ||
                    (this.speciesData.damage_type === 'hybrid' && player.magicalDefense < player.physicalDefense);
                const playerDef = isMagic ? player.magicalDefense : player.physicalDefense;
                const allyDef = isMagic ? ally.magicalDefense : ally.physicalDefense;

                if (allyDef < playerDef) target = ally;
                else if (playerDef < allyDef) target = player;
                else target = allyDist < playerDist ? ally : player;
            }
        } else if (playerInRange) {
            target = player;
        } else if (allyInRange) {
            target = ally;
        } else {
            moveTarget = playerIsHidden ? (allyIsValid ? ally : null) : (allyDist < playerDist ? ally : player);
        }

        const abilityTarget = target || moveTarget;

        if (!target && !moveTarget && playerIsHidden && !allyIsValid) {
            // Enemies cannot target from range, but cautiously close in by 1 tile to search
            if (!this.statusEffects.rooted && this.movement.speed > 0) {
                const dx = Math.sign(player.x - this.x);
                const dy = Math.sign(player.y - this.y);
                const isFlying = this.movement.type === 'flying';
                if (dx !== 0 && !isCellBlocked(this.x + dx, this.y, false, isFlying)) this.x += dx;
                else if (dy !== 0 && !isCellBlocked(this.x, this.y + dy, false, isFlying)) this.y += dy;
                if (typeof renderBattleGrid === 'function') renderBattleGrid();
            }
            addToLog(`${this.name} senses movement and stalks closer through the shadows...`, "text-gray-400");
            return;
        }

        if (abilityTarget && await this._tryUseAbility(abilityTarget)) {
            return;
        }

        if (target) {
            addToLog(`${this.name} attacks ${target.name}!`);
            await this._performAttack(target);

            if (this.attackParried) return;

            if (this.ability === 'double_strike' && Math.random() < 0.33) {
                addToLog(`${this.name}'s fury lets it attack again!`, 'text-red-500 font-bold');
                await new Promise(resolve => setTimeout(resolve, 350));
                if (!gameState.battleEnded && target.isAlive() && this.isAlive()) {
                    await this._performAttack(target);
                    if (!gameState.battleEnded) checkBattleStatus(true);
                }
            }
        } else if (moveTarget) {
            await this.moveTowards(moveTarget);
        } else {
            addToLog(`${this.name} looks around confused.`);
        }
    }

    async _performAttack(target) {
        this.attackParried = false;

        // Jolted static discharge on attack attempt
        if (this.statusEffects.jolted) {
            const joltDmg = this.statusEffects.jolted.damageSnapshot || 0;
            if (joltDmg > 0) {
                const res = this.takeDamage(joltDmg, { element: 'lightning', ignore_defense: true });
                addToLog(`${this.name} discharges static electricity! (${res.damageDealt || 0} dmg)`, 'text-yellow-300 font-bold');
                delete this.statusEffects.jolted;
                if (!this.isAlive()) return;
            }
        }

        const calcLog = { source: `${this.name} Attack`, targetName: target.name, steps: [] };

        // Ranged Advantage check
        const catalyst = player.equippedCatalyst;
        if (catalyst?.effect?.ranged_chance && player.rollForEffect(catalyst.effect.ranged_chance, 'Ranged Advantage') && this.range <= 1) {
            addToLog(`The ${this.name} misses due to your ranged advantage!`, 'text-blue-300');
            this.attackParried = true;
            return;
        }

        // Base Damage Roll
        const [rawDice, rawSides] = this.damage || [1, 4];
        let diceCount = rawDice || 1;
        const diceSides = rawSides || 4;
        if (this.statusEffects.enrage) {
            diceCount++;
            calcLog.steps.push({ description: "Enrage", value: "+1 Dice", result: "" });
        }

        const rollResult = rollDice(diceCount, diceSides, `${this.name} Attack`);
        let totalDamage = rollResult.total || 0;
        calcLog.baseDamage = totalDamage;
        calcLog.steps.push({ description: "Base Roll", value: rollResult.rolls.join('+'), result: totalDamage });

        // Stat Scaling
        const statBonus = typeof getCharacterStat === 'function' ? getCharacterStat(this, 'strength') : (this.strength || 0);
        totalDamage = Math.floor(totalDamage * (1 + statBonus / 20)) + Math.floor(statBonus / 5);
        calcLog.steps.push({ description: "Stat Scaling", value: `Str ${statBonus}`, result: totalDamage });

        // Ability Buffs & Debuffs
        if (this.ability === 'nimbus_electricity' && this.nimbusStacks > 0) {
            const nimbusMult = 1 + (this.nimbusStacks * 0.10);
            totalDamage = Math.floor(totalDamage * nimbusMult);
            calcLog.steps.push({ description: `Nimbus Static (x${this.nimbusStacks})`, value: `x${nimbusMult.toFixed(2)}`, result: totalDamage });
            addToLog(`${this.name} discharges built-up static! (+${this.nimbusStacks * 10}% Dmg)`, 'text-yellow-300');
            this.nimbusStacks = 0;
        }

        if (this.statusEffects.buff_thunderous_prayers) {
            totalDamage = Math.floor(totalDamage * 1.5);
            calcLog.steps.push({ description: "Thunderous Prayers", value: "x1.5", result: totalDamage });
        }

        if (this.statusEffects.debuff_strength) {
            const mult = this.statusEffects.debuff_strength.multiplier || 0.75;
            totalDamage = Math.floor(totalDamage * mult);
            calcLog.steps.push({ description: "Weakened", value: `x${mult}`, result: totalDamage });
        }

        for (const key in this.statusEffects) {
            if (key !== 'buff_thunderous_prayers' && this.statusEffects[key]?.atkMult) {
                const m = this.statusEffects[key].atkMult;
                totalDamage = Math.floor(totalDamage * m);
                calcLog.steps.push({ description: capitalize(key.replace('buff_', '')), value: `x${m}`, result: totalDamage });
            }
        }

        // Critical Hit (respecting Adamantine Skin)
        const targetCritImmune = Boolean(
            target === player && player.isSkillActive('impenetrable_alloy') && player.equippedArmor?.metallic
        );
        const rarityData = this.rarityData || { critChance: 0, rarityIndex: 0 };
        const critChance = rarityData.critChance || 0;

        if (!targetCritImmune && this.rollForEffect(critChance, 'Enemy Crit')) {
            totalDamage = Math.floor(totalDamage * 2);
            addToLog(`${this.name} lands a <span class="text-red-500 font-bold text-lg">CRITICAL HIT!</span>`, 'text-red-500');
            calcLog.steps.push({ description: "CRITICAL HIT", value: "x2", result: totalDamage });
        } else if (targetCritImmune && this.rollForEffect(critChance, 'Enemy Crit Check')) {
            addToLog("The enemy strikes a critical spot, but your armor holds!", "text-gray-400");
            calcLog.steps.push({ description: "Crit Negated", value: "Immune", result: totalDamage });
        }

        // Status Modifiers
        if (this.statusEffects.drenched) {
            const mult = this.statusEffects.drenched.multiplier || 0.75;
            totalDamage = Math.floor(totalDamage * mult);
            calcLog.steps.push({ description: "Drenched", value: `x${mult}`, result: totalDamage });
        }
        if (target.statusEffects.swallowed && target.statusEffects.swallowed.source === this) {
            totalDamage *= 2;
            calcLog.steps.push({ description: "Swallow Amp", value: "x2", result: totalDamage });
        }

        // Physical / Magical / Hybrid Selection
        const attackOptions = { isMagic: false };
        const speciesData = this.speciesData || {};
        if (speciesData.damage_type === 'magical') {
            attackOptions.isMagic = true;
        } else if (speciesData.damage_type === 'hybrid') {
            const pDef = target.physicalDefense || target.defense || 0;
            const mDef = target.magicalDefense || target.defense || 0;
            attackOptions.isMagic = mDef < pDef;
            addToLog(`${this.name} targets your weaker ${attackOptions.isMagic ? 'magical' : 'physical'} defense!`, 'text-yellow-300');
        }

        // Inaccurate / Saponified Miss Check
        if (this.statusEffects.saponified && Math.random() < 0.25) {
            addToLog(`${this.name} slips on the foam and misses!`, 'text-cyan-300');
            this.attackParried = true;
            return;
        }
        if (this.statusEffects.inaccurate) {
            const missChance = Math.abs(this.statusEffects.inaccurate.accuracy || 0.20);
            if (this.rollForEffect(missChance, 'Enemy Inaccurate Debuff')) {
                addToLog(`${this.name}'s attack misses!`, 'text-gray-400');
                this.attackParried = true;
                return;
            }
        }

        // Void Penetration
        const rarityIndex = rarityData.rarityIndex || 0;
        let voidBypassChance = 0.20 + (Math.max(0, rarityIndex - 1) * 0.05);
        if (player.hasSkill('darkness_contract') && isElementalStateActive('void')) voidBypassChance *= 0.8;

        if (this.element === 'void' && this.rollForEffect(voidBypassChance, 'Enemy Void Bypass')) {
            attackOptions.ignore_defense = 0.20;
            calcLog.steps.push({ description: "Void Distortion", value: "Ignore 20% Def", result: "" });
        }

        // Ultra Focus True Damage
        let ignoreDefense = attackOptions.ignore_defense || false;
        if (this.statusEffects.ultra_focus || this.ultraFocusTurns > 0) {
            ignoreDefense = true;
            this.ultraFocusTurns = Math.max(0, (this.ultraFocusTurns || 1) - 1);
            if (this.ultraFocusTurns <= 0) delete this.statusEffects.ultra_focus;
            calcLog.steps.push({ description: "Ultra Focus", value: "True Damage", result: "" });
        }

        const finalElement = this.statusEffects.essence_devoured ? 'none' : (this.element || 'none');
        const damageOptions = {
            ignore_defense: ignoreDefense,
            attacker: this,
            isMagic: attackOptions.isMagic,
            element: finalElement,
            armorPierce: attackOptions.armorPierce
        };

        // Execute Hit
        calcLog.steps.push({ description: "=== DEFENSE ===", value: "", result: "" });
        if (target.x !== this.x) this.facing = target.x > this.x ? 1 : -1;
        const eDist = Math.abs(this.x - target.x) + Math.abs(this.y - target.y);
        const eEl = finalElement !== 'none' ? finalElement : 'physical';
        const eStyle = typeof getEnemyAttackStyle === 'function'
            ? getEnemyAttackStyle(this, attackOptions.isMagic, eDist)
            : (attackOptions.isMagic ? 'magic' : (eDist > 1 ? 'projectile' : 'slash'));

        if (eStyle === 'magic' && typeof animateMagicAttack === 'function') {
            await animateMagicAttack(this, target, { element: eEl });
        } else if (eStyle === 'projectile' && typeof animateRangedProjectile === 'function') {
            await animateRangedProjectile(this, target, { element: eEl });
        } else if (typeof animateMeleeAttack === 'function') {
            await animateMeleeAttack(this, target, { style: eStyle, element: eEl });
        }

        const damageResult = target.takeDamage(totalDamage, damageOptions, this);
        const damageDealt = (typeof damageResult?.damageDealt === 'number' && !isNaN(damageResult.damageDealt))
            ? damageResult.damageDealt
            : 0;

        if (damageResult?.defenseSteps) calcLog.steps = calcLog.steps.concat(damageResult.defenseSteps);
        calcLog.finalDamage = damageDealt;
        logDamageCalculation(calcLog);

        if (this.attackParried) return;

        // Post-Hit Elemental & Ability Effects
        if (damageDealt > 0 && !attackOptions.ignore_defense) {
            if (finalElement === 'water') {
                applyStatusEffect(target, 'drenched', { duration: 3, move: -1, multiplier: 0.75 }, this.name);
            }
            if (finalElement === 'nature') {
                const naturePct = 0.10 + (Math.max(0, rarityIndex - 1) * 0.02);
                let lifesteal = Math.floor(damageDealt * naturePct);
                if (target === player && player.hasSkill('necrotic_ascension')) lifesteal = 0;
                if (lifesteal > 0) {
                    this.hp = Math.min(this.maxHp, this.hp + lifesteal);
                    addToLog(`${this.name} drains <span class="font-bold text-green-400">${lifesteal}</span> HP.`, 'text-green-300');
                    if (gameState.currentView === 'battle') renderBattleGrid();
                }
            }
        }

        if (this.ability === 'life_drain' && damageDealt > 0) {
            let drain = Math.floor(damageDealt / 2);
            if (target === player && player.hasSkill('necrotic_ascension')) drain = 0;
            if (drain > 0) {
                this.hp = Math.min(this.maxHp, this.hp + drain);
                addToLog(`${this.name} drains <span class="font-bold text-green-400">${drain}</span> HP!`);
            }
        }
    }

    // =========================================================================
    // SECTION 2: DAMAGE MITIGATION & ON-HIT STATUS TRIGGERS
    // =========================================================================

    _applyAndLogDamage(finalDamage, unusedDefense, attacker, isMagicAttack, suppressLog = false) {
        this.hp = Math.max(0, this.hp - finalDamage);
        if (!suppressLog) {
            let damageType = '';
            if (attacker?.element && attacker.element !== 'none') {
                damageType = ` ${ELEMENTS[attacker.element]?.name || attacker.element}`;
            } else if (isMagicAttack) {
                damageType = ' magical';
            }
            addToLog(`${this.name} takes <span class="font-bold text-red-400">${finalDamage}</span>${damageType} damage.`);
        }
        return finalDamage;
    }

    takeDamage(damage, options = {}, source = null) {
        const defenseSteps = [];

        // 0A. Invincibility check (e.g., Talos airborne during Sfyrí)
        if (this.statusEffects.invincible) {
            addToLog(`${this.name} is untouchable! (0 Damage)`, 'text-yellow-300 font-bold');
            return { damageDealt: 0, knockback: 0, defenseSteps: [{ description: "Invincible", value: "Immune", result: 0 }] };
        }

        // 0B. Fire Immunity (e.g., Andromatheus) — fixed to return a valid result object
        if (this.speciesData?.fire_immunity && options.element === 'fire') {
            addToLog(`${this.name} absorbs the flames, completely unharmed!`, 'text-orange-500 font-bold');
            return { damageDealt: 0, knockback: 0, defenseSteps: [{ description: "Fire Immunity", value: "Immune", result: 0 }] };
        }

        // 0C. Unified Armor Penetration
        let penetration = options.ignore_defense === true ? 1.0 : (typeof options.ignore_defense === 'number' ? options.ignore_defense : 0);
        if (options.armorPierce) penetration += options.armorPierce;
        penetration = Math.min(1.0, Math.max(0, penetration));

        // 0D. Talos Divine Plating (Fixed: reads `.rarity` directly off equipped gear)
        if (this.speciesData?.key === 'talos' && (source === player || options.attacker === player)) {
            const activeGear = options.isMagic ? player.equippedCatalyst : player.equippedWeapon;
            const itemRarity = (activeGear?.rarity || 'common').toLowerCase();
            if (['broken', 'common', 'uncommon', 'rare'].includes(itemRarity)) {
                damage = Math.floor(damage * 0.60);
                defenseSteps.push({ description: "Divine Plating", value: "-40% Dmg", result: damage });
                addToLog("Talos's Divine Plating deflects the weak attack!", 'text-gray-400 text-xs');
            }
        }

        // 1. Frozen Thaw Check
        if (this.statusEffects.frozen) {
            if (options.element === 'fire') {
                delete this.statusEffects.frozen;
                addToLog(`${this.name}'s frozen prison melts instantly!`, "text-orange-400");
            } else if (Math.random() < 0.20) {
                delete this.statusEffects.frozen;
                addToLog(`The ice shattering around ${this.name} breaks!`, "text-cyan-300");
            }
        }

        // 2. Vulnerabilities
        if (this.statusEffects.saponified && (options.element === 'water' || options.element === 'lightning')) {
            damage = Math.floor(damage * 1.25);
            defenseSteps.push({ description: "Saponified Vuln", value: "x1.25", result: damage });
        }
        if (this.statusEffects.conductive_pollen && options.element === 'lightning') {
            const amount = this.statusEffects.conductive_pollen.elemental_vuln?.amount || 0.25;
            damage = Math.floor(damage * (1 + amount));
            defenseSteps.push({ description: "Conductive Pollen", value: `x${(1 + amount).toFixed(2)}`, result: damage });
        }
        if (this.statusEffects.enrage) {
            damage = Math.floor(damage * 2.0);
            addToLog(`${this.name} takes extra damage (Enraged)!`, 'text-red-500');
            defenseSteps.push({ description: "Enraged", value: "x2.0", result: damage });
        }
        if (this.statusEffects.arcane_sigil && (options.isMagic || (options.element && options.element !== 'none'))) {
            damage = Math.floor(damage * this.statusEffects.arcane_sigil.multiplier);
            defenseSteps.push({ description: "Arcane Sigil", value: `x${this.statusEffects.arcane_sigil.multiplier}`, result: damage });
        }
        if (this.statusEffects.frostbite) {
            const stacks = this.statusEffects.frostbite.stacks || 1;
            const multiplier = 1 + (stacks * 0.05);
            damage = Math.floor(damage * multiplier);
            defenseSteps.push({ description: `Frostbite (x${stacks})`, value: `x${multiplier.toFixed(2)}`, result: damage });
        }

        // 3. Elemental & Monster-Class Modifiers (Light vs Undead, Void vs Construct, Light <-> Void 2x)
        if (options.element && options.element !== 'none') {
            let modifier = calculateElementalModifier(options.element, this.element, this.speciesData?.class);

            if (this.statusEffects.essence_devoured && modifier < 1.0) {
                modifier = 1.0;
                addToLog("Essence Devoured negates the resistance!", "text-purple-400 text-xs");
            }

            if (modifier !== 1.0) {
                damage = Math.floor(damage * modifier);
                const msg = modifier > 1 ? "Super effective!" : "Not very effective...";
                addToLog(msg, modifier > 1 ? 'text-green-400' : 'text-red-500');
                defenseSteps.push({ description: "Element Match", value: `x${modifier}`, result: damage });
            }
        }

        // 4. Flat Defense & Status Modifiers
        let currentFlatDefense = this.defense;
        let currentMitigation = this.isBoss ? 0.60 : this.mitigation;

        if (this.statusEffects.living_shield)       { currentFlatDefense *= 2.0; defenseSteps.push({ description: "Living Shield", value: "2x Armor", result: "" }); }
        if (this.statusEffects.fortify)             { currentFlatDefense *= 2.0; defenseSteps.push({ description: "Fortify", value: "2x Armor", result: "" }); }
        if (this.statusEffects.buff_talos_plating)  { currentFlatDefense *= 2.0; defenseSteps.push({ description: "Sfyrí Plating", value: "2x Armor", result: "" }); }
        if (this.statusEffects.buff_immovable_wall) { currentFlatDefense *= 2.0; defenseSteps.push({ description: "Immovable Wall", value: "2x Armor", result: "" }); }

        if (this.statusEffects.sundered) {
            currentFlatDefense = Math.floor(currentFlatDefense * this.statusEffects.sundered.multiplier);
            defenseSteps.push({ description: "Sundered", value: `x${this.statusEffects.sundered.multiplier}`, result: "" });
        }
        if (this.statusEffects.shredded) {
            const mult = this.statusEffects.shredded.defenseMult || 1.0;
            currentFlatDefense = Math.floor(currentFlatDefense * mult);
            defenseSteps.push({ description: "Shredded", value: `x${mult.toFixed(2)}`, result: "" });
        }
        if (this.statusEffects.scorned) {
            const mult = this.statusEffects.scorned.defMult || 0.8;
            currentFlatDefense = Math.floor(currentFlatDefense * mult);
            defenseSteps.push({ description: "Scorned", value: `x${mult}`, result: "" });
        }
        if (this.statusEffects.void_erosion) {
            const stacks = this.statusEffects.void_erosion.stacks || 1;
            currentFlatDefense = Math.floor(currentFlatDefense * (1.0 - (stacks * 0.05)));
            defenseSteps.push({ description: `Void Erosion (x${stacks})`, value: `-${stacks * 5}% Armor`, result: "" });
        }

        if (penetration > 0 && currentFlatDefense > 0) {
            const ignoredVal = Math.floor(currentFlatDefense * penetration);
            currentFlatDefense -= ignoredVal;
            defenseSteps.push({
                description: penetration >= 1.0 ? "True Damage" : "Pierce",
                value: penetration >= 1.0 ? "Ignore Armor" : `-${ignoredVal} Def`,
                result: ""
            });
        }

        if (options.isMagic && options.spell_penetration) {
            currentMitigation = Math.max(0, currentMitigation - options.spell_penetration);
            defenseSteps.push({ description: "Spell Pen", value: `-${(options.spell_penetration * 100).toFixed(0)}% Mit`, result: "" });
        }

        let reducedDamage = Math.max(1, damage - Math.floor(currentFlatDefense));
        if (currentFlatDefense > 0) {
            defenseSteps.push({ description: "Armor", value: `-${Math.floor(currentFlatDefense)}`, result: reducedDamage });
        }

        if (penetration > 0 && currentMitigation > 0) {
            currentMitigation *= (1.0 - penetration);
        }
        if (currentMitigation !== 0) {
            currentMitigation = Math.max(-1.0, Math.min(0.95, currentMitigation));
            reducedDamage = Math.floor(reducedDamage * (1 - currentMitigation));
            defenseSteps.push({ description: "Mitigation", value: `-${(currentMitigation * 100).toFixed(0)}%`, result: reducedDamage });
        }

        const finalDamageDealt = this._applyAndLogDamage(
            Math.max(0, Math.floor(reducedDamage)),
            0,
            options.attacker,
            options.isMagic,
            options.silent
        );

        // Combat Impact FX & Floating Damage Number
        if (finalDamageDealt > 0 && gameState.currentView === 'battle') {
            const isCritFx = Boolean(options.isCritVisual);
            const fxEl = options.element || 'none';
            const elemColors = {
                fire: 'text-orange-400', water: 'text-sky-300', earth: 'text-amber-400',
                wind: 'text-teal-300', lightning: 'text-yellow-300', nature: 'text-green-400',
                light: 'text-yellow-100', void: 'text-purple-300'
            };
            const textColor = isCritFx ? 'text-yellow-300' : (elemColors[fxEl] || 'text-white');

            if (typeof animateTileHit === 'function') {
                animateTileHit(this.x, this.y, {
                    type: this.hp <= 0 ? 'death' : (isCritFx ? 'crit' : 'hit'),
                    element: fxEl
                });
            }
            if (this.hp <= 0 && typeof animateEntityDeath === 'function') {
                animateEntityDeath(this.x, this.y, this.speciesData?.emoji || '👾', fxEl);
            }
            if (typeof createFloatingText === 'function') {
                createFloatingText(
                    this.x,
                    this.y,
                    isCritFx ? `💥 ${finalDamageDealt}!` : `-${finalDamageDealt}`,
                    textColor,
                    { isCrit: isCritFx }
                );
            }
        }

        // 5. Skill-Driven Elemental Procs (Glacial Embrace & Jolting Pressure)
        if (source?.isSkillActive && options) {
            if (
                source.isSkillActive('glacial_embrace') &&
                options.element === 'water' &&
                (this.statusEffects['drenched'] || this.statusEffects['saponified'])
            ) {
                if ((this._frostbiteGainedThisTurn || 0) < 2) {
                    this._frostbiteGainedThisTurn = (this._frostbiteGainedThisTurn || 0) + 1;
                    if (!this.statusEffects['frostbite']) {
                        this.statusEffects['frostbite'] = { name: "Frostbite", duration: 3, stacks: 0, multiplier: 1.05 };
                    }
                    this.statusEffects['frostbite'].stacks += 1;
                    this.statusEffects['frostbite'].duration = 3;

                    if (this.statusEffects['frostbite'].stacks >= 5) {
                        delete this.statusEffects['frostbite'];
                        if (source.skillToggles?.['saponification_arts'] || this.statusEffects['saponified']) {
                            const boomDmg = Math.floor(finalDamageDealt * 1.5) + (source.level * 5);
                            addToLog(`${this.name} erupts in a Saponified Explosion!`, "text-purple-300 font-bold");
                            this._applyAndLogDamage(boomDmg, 0, source, true);
                            if (typeof createFloatingText === 'function') createFloatingText(this.x, this.y, "💥 POP!", "text-purple-300");
                        } else if (!this.speciesData?.status_immunities?.includes('frozen')) {
                            this.statusEffects['frozen'] = { name: "Frozen", duration: 3, icon: '❄️', description: "Stunned. Unable to act." };
                            addToLog(`${this.name} freezes solid!`, "text-cyan-300 font-bold");
                            if (typeof createFloatingText === 'function') createFloatingText(this.x, this.y, "❄️ FROZEN", "text-cyan-400");
                        }
                    } else {
                        addToLog(`${this.name} suffers Frostbite!`, "text-blue-200");
                    }
                }
            }

            if (source.isSkillActive('jolting_pressure') && options.element === 'lightning') {
                const storedDmg = Math.floor(finalDamageDealt * 0.50);
                this.statusEffects['jolted'] = {
                    name: "Jolted",
                    duration: 3,
                    icon: "⚡",
                    damageSnapshot: Math.max(10, storedDmg),
                    description: "Static charge building. Discharges upon attacking."
                };
                addToLog(`${this.name} builds up static pressure!`, "text-yellow-300");
                if (typeof createFloatingText === 'function') createFloatingText(this.x, this.y, "⚡ JOLTED", "text-yellow-300");
            }
        }

        // 5B. Crystalline Fracture (Frostbitten foes shatter on hit for 25% Water splash to 8 neighbors)
        if (
            finalDamageDealt > 0 &&
            this.statusEffects.frostbite &&
            !this.hasShatteredThisTurn &&
            source?.isSkillActive?.('crystalline_fracture')
        ) {
            this.hasShatteredThisTurn = true;
            const shatterDmg = Math.max(1, Math.floor(finalDamageDealt * 0.25));
            const neighbors = currentEnemies.filter(e =>
                e !== this && e.isAlive() && Math.abs(e.x - this.x) <= 1 && Math.abs(e.y - this.y) <= 1
            );
            if (neighbors.length > 0) {
                addToLog(`${this.name}'s frost shatters outward! (${shatterDmg} Water splash)`, "text-cyan-300 font-bold");
                neighbors.forEach(n => {
                    n.takeDamage(shatterDmg, { element: 'water', isMagic: true, attacker: source }, source);
                });
            }
        }

        return { damageDealt: finalDamageDealt, knockback: 0, defenseSteps };
    }

    // =========================================================================
    // SECTION 3: SUMMONING, ABILITIES & OLYMPUS MONS BOSS AI
    // =========================================================================

    _findEmptyAdjacentCell() {
        const neighbors = [
            { x: this.x, y: this.y - 1 }, { x: this.x, y: this.y + 1 },
            { x: this.x - 1, y: this.y }, { x: this.x + 1, y: this.y }
        ];
        shuffleArray(neighbors);
        for (const cell of neighbors) {
            if (!isCellBlocked(cell.x, cell.y, false, false)) return cell;
        }
        return null;
    }

    _summonSkeleton(rarityKey) {
        const cell = this._findEmptyAdjacentCell();
        if (!cell) {
            addToLog(`${this.name} fails to summon (no space)!`, 'text-gray-400');
            return;
        }
        const species = MONSTER_SPECIES['skeleton'];
        const rarity = MONSTER_RARITY[rarityKey] || MONSTER_RARITY['common'];
        if (!species || !rarity) return;

        const skeleton = new Enemy(species, rarity, player.level);
        skeleton.x = cell.x;
        skeleton.y = cell.y;
        currentEnemies.push(skeleton);
        addToLog(`${this.name} raises a Skeleton!`, 'text-purple-400');
        renderBattleGrid();
    }

    async _tryUseAbility(target) {
        if (!this.ability || !target || !target.isAlive()) return false;

        // --- Standard Monster Abilities ---
        if (this.ability === 'enrage' && !this.enrageUsed && this.hp < this.maxHp * 0.5) {
            this.enrageUsed = true;
            this.statusEffects.enrage = { duration: 4 };
            addToLog(`${this.name} flies into a primal RAGE!`, 'text-red-600 font-bold');
            return false;
        }

        if (this.ability === 'thunderous_prayers' && !this.statusEffects.buff_thunderous_prayers && Math.random() < 0.25) {
            this.statusEffects.buff_thunderous_prayers = { duration: 3, atkMult: 1.5, name: 'Thunderous Prayers', icon: '⚡' };
            addToLog(`${this.name} chants Thunderous Prayers! (+50% Damage)`, 'text-yellow-300 font-bold');
            return true;
        }

        if (this.ability === 'incarnation_of_thunderstorm' && !this.statusEffects.incarnation_of_thunderstorm && Math.random() < 0.25) {
            addToLog(`${this.name} becomes the Incarnation of the Thunderstorm! (2x Dmg, +2 Speed)`, 'text-yellow-300 font-bold title-glow');
            this.statusEffects.incarnation_of_thunderstorm = { duration: 3, atkMult: 2.0, moveBonus: 2 };
            return true;
        }

        if (this.ability === 'gale_storm' && Math.random() < 0.25) {
            addToLog(`${this.name} unleashes a violent Gale Storm!`, 'text-cyan-300 font-bold title-glow');
            const [dCount, dSides] = this.damage || [1, 4];
            const baseDmg = rollDice(dCount, dSides, 'Gale Storm').total;
            const finalDmg = Math.floor((baseDmg * (1 + (this.strength || 0) / 20) + Math.floor((this.strength || 0) / 5)) * 2.0);
            target.takeDamage(finalDmg, { isMagic: true, element: 'wind', attacker: this }, this);
            if (typeof applyKnockback === 'function') applyKnockback(target, this, 2);
            return true;
        }

        if (this.ability === 'earthshaker' && Math.random() < 0.25) {
            addToLog(`${this.name} slams the ground with EARTHSHAKER!`, 'text-orange-500 font-bold');
            const [dCount, dSides] = this.damage || [2, 8];
            const baseDmg = rollDice(dCount, dSides, 'Earthshaker').total;
            const finalDmg = Math.floor((baseDmg * (1 + (this.strength || 0) / 20) + Math.floor((this.strength || 0) / 5)) * 1.5);
            target.takeDamage(finalDmg, { isMagic: false, element: 'earth', attacker: this }, this);
            if (Math.random() < 0.25) applyStatusEffect(target, 'paralyzed', { duration: 2 }, this.name);
            return true;
        }

        if (this.ability === 'fortify' && !this.statusEffects.fortify && Math.random() < 0.25) {
            addToLog(`${this.name} locks its joints and fortifies its chassis! (0 Move, 2x Dmg, 2x Def)`, 'text-orange-400 font-bold');
            this.statusEffects.fortify = { duration: 3, atkMult: 2.0 };
            this.statusEffects.rooted = { duration: 3, description: "Locked in place by Fortify." };
            return true;
        }

        if (this.ability === 'swallow' && !target.statusEffects.swallowed && Math.random() < 0.25) {
            applyStatusEffect(target, 'swallowed', { duration: Infinity, source: this }, this.name);
            return true;
        }

        if (this.ability === 'necromancy') {
            const hpPct = this.hp / Math.max(1, this.maxHp);
            const rarityKey = this.rarityData.key;
            if (hpPct <= 0.1 && !this.summonedAt10) {
                this.summonedAt10 = true;
                this.summonedAt50 = true;
                addToLog(`${this.name} desperately calls for aid!`, 'text-purple-500');
                this._summonSkeleton(rarityKey);
                await new Promise(r => setTimeout(r, 250));
                if (!gameState.battleEnded) this._summonSkeleton(rarityKey);
                return true;
            }
            if (hpPct <= 0.5 && !this.summonedAt50) {
                this.summonedAt50 = true;
                addToLog(`${this.name} calls a minion!`, 'text-purple-400');
                this._summonSkeleton(rarityKey);
                return true;
            }
        }

        if (this.ability === 'poison_web' && Math.random() < 0.3) {
            addToLog(`${this.name} spits a poison web!`, 'text-green-700');
            const targetStamina = (target.stamina || 0) + (target.bonusStamina || 0);
            const pct = Math.max(0.05, 0.10 - (targetStamina * 0.01));
            applyStatusEffect(target, 'poison', { duration: 6, damage: Math.floor(target.maxHp * pct), source: this.name }, this.name);
            return true;
        }

        const petrifyChance = 0.10 + (Math.max(0, this.rarityData.rarityIndex - 1) * 0.05);
        if (this.ability === 'petrification' && Math.random() < petrifyChance) {
            if (!target.statusEffects.petrified) {
                addToLog(`${this.name} unleashes a terrifying gaze!`, 'text-gray-400');
                applyStatusEffect(target, 'petrified', { duration: 2 }, this.name);
            }
            return false;
        }

        if (this.ability === 'healing' && this.hp < this.maxHp * 0.5 && Math.random() < 0.3) {
            const healPct = 0.20 + (Math.max(0, this.rarityData.rarityIndex - 1) * 0.05);
            const healAmount = Math.floor(this.maxHp * healPct);
            this.hp = Math.min(this.maxHp, this.hp + healAmount);
            addToLog(`${this.name} radiates holy light! (+${healAmount} HP)`, 'text-green-400');

            currentEnemies
                .filter(e => e.isAlive() && e !== this && (Math.abs(this.x - e.x) + Math.abs(this.y - e.y) <= 2))
                .forEach(ally => {
                    ally.hp = Math.min(ally.maxHp, ally.hp + Math.floor(ally.maxHp * healPct));
                    addToLog(`${this.name} heals ${ally.name}!`, 'text-green-300');
                });
            renderBattleGrid();
            return true;
        }

        if (this.ability === 'ultra_focus' && this.ultraFocusTurns <= 0 && Math.random() < 0.25) {
            addToLog(`${this.name}'s eye glows! (Next attacks pierce)`, 'text-yellow-500');
            this.ultraFocusTurns = 3;
            this.statusEffects.ultra_focus = { duration: 3, name: 'Ultra Focus', icon: '🎯' };
            return true;
        }

        if (this.ability === 'scorch_earth' && Math.random() < 0.2) {
            const scorchDamage = rollDice(this.rarityData.rarityIndex, 6, 'Scorch Earth').total + this.strength;
            addToLog(`${this.name} breathes fire!`, 'text-orange-500');
            target.takeDamage(scorchDamage, { isMagic: true, element: 'fire', ignore_defense: 0.25, attacker: this }, this);
            return false;
        }

        if (this.ability === 'living_shield' && !this.statusEffects.living_shield && Math.random() < 0.3) {
            addToLog(`${this.name} braces itself!`, 'text-gray-300');
            this.statusEffects.living_shield = { duration: 4 };
            return true;
        }

        if (this.ability === 'true_poison' && Math.random() < 0.3) {
            addToLog(`${this.name} inflicts True Poison!`, 'text-green-800');
            const targetStamina = (target.stamina || 0) + (target.bonusStamina || 0);
            const pct = Math.max(0.10, 0.20 - (targetStamina * 0.01));
            applyStatusEffect(target, 'toxic', { duration: 6, damage: Math.floor(target.maxHp * pct), source: this.name }, this.name);
            return true;
        }

        if (this.ability === 'divine_ichor' && Math.random() < 0.25) {
            addToLog(`${this.name} spews a torrent of searing Divine Ichor!`, 'text-yellow-400 font-bold title-glow');
            target.takeDamage(Math.floor(this.strength * 1.5), { isMagic: true, element: 'light', attacker: this }, this);
            applyStatusEffect(target, 'divine_ichor_poison', { duration: 3, damagePerTurn: Math.floor(this.strength * 0.5), source: this }, this.name);
            addToLog("You are coated in parasitic golden blood!", 'text-red-400');
            return true;
        }

        if (this.ability === 'wrath_of_god' && Math.random() < 0.20) {
            const element = Math.random() < 0.5 ? 'fire' : 'lightning';
            const missileCount = 4 + (this.rarityData.rarityIndex || 0);
            addToLog(`${this.name} initiates WRATH OF GOD! Firing ${missileCount} ${element} missiles!`, 'text-red-500 font-bold title-glow');

            const [dCount, dSides] = this.damage || [1, 8];
            const baseRoll = rollDice(dCount, dSides, 'Missile Payload').total;
            const finalDmg = Math.floor(baseRoll * (1 + (this.strength || 0) / 20) + Math.floor((this.strength || 0) / 5));

            if (!gameState.tempObstacles) gameState.tempObstacles = [];
            const targetTiles = [{ x: target.x, y: target.y }];
            for (let i = 1; i < missileCount; i++) {
                targetTiles.push({
                    x: Math.floor(Math.random() * gameState.gridWidth),
                    y: Math.floor(Math.random() * gameState.gridHeight)
                });
            }

            targetTiles.forEach(tile => {
                if (target.x === tile.x && target.y === tile.y) {
                    target.takeDamage(finalDmg, { isMagic: true, element, attacker: this }, this);
                }
                gameState.tempObstacles.push({ x: tile.x, y: tile.y, duration: 3 });
            });
            addToLog("The battlefield is scorched and littered with wreckage!", 'text-orange-400');
            return true;
        }

        // --- Olympus Mons Boss Encounters ---
        switch (this.speciesData.key) {
            case 'andromatheus': return this._runAndromatheusAI(target);
            case 'talos':        return this._runTalosAI(target);
            case 'adamantis':    return await this._runAdamantisAI(target);
            case 'hercelaus':    return await this._runHercelausAI(target);
            case 'aurum_aegis':  return await this._runAurumAegisAI(target);
            case 'zeus':         return await this._runZeusAI(target);
            default:             return false;
        }
    }

    _runAndromatheusAI(target) {
        const dist = Math.abs(this.x - target.x) + Math.abs(this.y - target.y);

        if (this.chargingPrimordialFire) {
            addToLog(`${this.name} unleashes PRIMORDIAL FIRE!`, 'text-red-500 font-bold title-glow text-xl');
            const { x: cx, y: cy } = this.chargingPrimordialFire;
            gameState.tempHazards = [];
            this.chargingPrimordialFire = false;

            if (Math.abs(target.x - cx) <= 2 && Math.abs(target.y - cy) <= 2) {
                const baseRoll = rollDice(this.damage[0], this.damage[1], "Primordial Fire").total;
                const finalDmg = Math.floor((baseRoll + (this.strength || 0)) * 2.0);
                target.takeDamage(finalDmg, { element: 'fire', attacker: this, isMagic: true }, this);
                addToLog("You are incinerated by the massive blast!", 'text-red-400 font-bold');
            } else {
                addToLog("You narrowly escaped the blast zone!", 'text-green-400 font-bold');
            }
            if (typeof renderBattleGrid === 'function') renderBattleGrid();
            return true;
        }

        let useShackle = false;
        let usePrimordial = false;
        if (dist > this.range && dist <= 8) {
            useShackle = true;
        } else if (dist <= this.range) {
            const aiRoll = rollDice(1, 6, "Andromatheus AI").total;
            if (aiRoll === 4 || aiRoll === 5) usePrimordial = true;
            else if (aiRoll === 6) useShackle = true;
        }

        if (useShackle) {
            addToLog(`${this.name} hurls the CHAIN SHACKLE!`, 'text-orange-500 font-bold');
            const baseRoll = rollDice(this.damage[0], this.damage[1], "Chain Shackle").total;
            const finalDmg = Math.floor((baseRoll + (this.strength || 0)) * 1.25);
            target.takeDamage(finalDmg, { element: 'fire', attacker: this }, this);

            const neighbors = [
                { x: this.x + 1, y: this.y }, { x: this.x - 1, y: this.y },
                { x: this.x, y: this.y + 1 }, { x: this.x, y: this.y - 1 }
            ];
            let pulled = false;
            for (const n of neighbors) {
                if (typeof isCellBlocked === 'function' && !isCellBlocked(n.x, n.y, false, false)) {
                    target.x = n.x;
                    target.y = n.y;
                    pulled = true;
                    break;
                }
            }
            if (!pulled) {
                target.x = this.x;
                target.y = Math.min(gameState.gridHeight - 1, this.y + 1);
            }

            applyStatusEffect(target, 'rooted', { duration: 1, stacks: 1 }, this.name);
            addToLog("You are dragged into the flames and bound in place!", 'text-red-500');
            if (typeof renderBattleGrid === 'function') renderBattleGrid();
            return true;
        }

        if (usePrimordial) {
            addToLog(`${this.name} begins drawing in all surrounding heat... Run!`, 'text-yellow-400 font-bold italic');
            this.chargingPrimordialFire = { x: target.x, y: target.y };
            gameState.tempHazards = [];
            for (let y = target.y - 2; y <= target.y + 2; y++) {
                for (let x = target.x - 2; x <= target.x + 2; x++) {
                    if (x >= 0 && x < gameState.gridWidth && y >= 0 && y < gameState.gridHeight) {
                        gameState.tempHazards.push({ x, y });
                    }
                }
            }
            if (typeof renderBattleGrid === 'function') renderBattleGrid();
            return true;
        }

        return false;
    }

    _runTalosAI(target) {
        if (this.chargingSfyri) {
            addToLog(`${this.name} plummets from the stratosphere like a meteor!`, 'text-yellow-500 font-bold title-glow text-2xl');
            if (typeof createFloatingText === 'function') createFloatingText(this.sfyriTarget.x, this.sfyriTarget.y, "CRASH!", "orange");

            if (gameState.gridObjects) gameState.gridObjects = gameState.gridObjects.filter(o => o.subtype !== 'sfyri_warning');
            if (gameState.tempHazards) gameState.tempHazards = gameState.tempHazards.filter(h => !h.isSfyri);

            if (Math.abs(target.x - this.sfyriTarget.x) <= 1 && Math.abs(target.y - this.sfyriTarget.y) <= 1) {
                const baseRoll = rollDice(this.damage[0], this.damage[1], "Sfyrí Drop").total;
                const finalDmg = Math.floor((baseRoll + (this.strength || 40)) * 3.0);
                addToLog("You are crushed by the colossal impact!", 'text-red-500 font-bold');
                target.takeDamage(finalDmg, { element: 'earth', attacker: this, ignore_defense: 0.20 }, this);
            } else {
                addToLog("You evacuate the crater zone just in time!", 'text-green-300');
            }

            this.chargingSfyri = false;
            delete this.statusEffects.invincible;
            this.statusEffects.buff_talos_plating = { duration: 1 };
            addToLog(`${this.name}'s armor hardens from the heat of impact! (Defense Doubled)`, 'text-gray-400 font-bold');

            // Land on the crater center if unoccupied; otherwise pick the nearest free tile
            let landX = this.sfyriTarget.x;
            let landY = this.sfyriTarget.y;
            const tileOccupiedByOther = (tx, ty) =>
                (player.x === tx && player.y === ty) ||
                (player.npcAlly?.isAlive?.() && !player.npcAlly.isFled && player.npcAlly.x === tx && player.npcAlly.y === ty) ||
                (gameState.activeDrone?.isAlive?.() && gameState.activeDrone.x === tx && gameState.activeDrone.y === ty) ||
                (gameState.npcActiveDrone?.isAlive?.() && gameState.npcActiveDrone.x === tx && gameState.npcActiveDrone.y === ty) ||
                currentEnemies.some(e => e !== this && e.isAlive() && e.x === tx && e.y === ty);

            if (tileOccupiedByOther(landX, landY)) {
                let foundSpot = false;
                for (let radius = 1; radius <= 2 && !foundSpot; radius++) {
                    for (let dy = -radius; dy <= radius && !foundSpot; dy++) {
                        for (let dx = -radius; dx <= radius && !foundSpot; dx++) {
                            const cx = landX + dx;
                            const cy = landY + dy;
                            if (
                                cx >= 0 && cx < gameState.gridWidth &&
                                cy >= 0 && cy < gameState.gridHeight &&
                                gameState.gridLayout?.[cy * gameState.gridWidth + cx] === 1 &&
                                !tileOccupiedByOther(cx, cy)
                            ) {
                                landX = cx;
                                landY = cy;
                                foundSpot = true;
                            }
                        }
                    }
                }
            }
            this.x = landX;
            this.y = landY;
            if (typeof renderBattleGrid === 'function') renderBattleGrid();
            return true;
        }

        if (this.sfyriCooldown > 0) this.sfyriCooldown--;
        let aiRoll = rollDice(1, 8, "Talos AI").total;
        if (aiRoll === 8 && this.sfyriCooldown > 0) aiRoll = rollDice(1, 7, "Talos AI Reroll").total;

        if (aiRoll === 8) {
            addToLog(`${this.name} fires its thrusters and launches into orbit!`, 'text-orange-400 font-bold title-glow');
            this.chargingSfyri = true;
            this.statusEffects.invincible = { duration: 2, icon: '🛡️' };
            this.sfyriCooldown = 3;
            this.sfyriTarget = { x: target.x, y: target.y };

            gameState.gridObjects = gameState.gridObjects || [];
            gameState.tempHazards = gameState.tempHazards || [];
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const wx = this.sfyriTarget.x + dx;
                    const wy = this.sfyriTarget.y + dy;
                    if (wx >= 0 && wx < gameState.gridWidth && wy >= 0 && wy < gameState.gridHeight) {
                        gameState.gridObjects.push({ type: 'hazard', subtype: 'sfyri_warning', x: wx, y: wy, emoji: '⚠️', name: 'Impact Zone' });
                        gameState.tempHazards.push({ x: wx, y: wy, isSfyri: true });
                    }
                }
            }
            if (typeof renderBattleGrid === 'function') renderBattleGrid();
            return true;
        }

        if (aiRoll === 6 || aiRoll === 7) {
            const rocketCount = rollDice(1, 4, "Rocket Count").total + 1;
            addToLog(`${this.name} opens its chassis and fires ${rocketCount} Incendiary Rockets!`, 'text-orange-500 font-bold');

            const targets = [{ x: target.x, y: target.y }];
            for (let i = 1; i < rocketCount; i++) {
                targets.push({
                    x: Math.floor(Math.random() * gameState.gridWidth),
                    y: Math.floor(Math.random() * gameState.gridHeight)
                });
            }

            gameState.gridObjects = gameState.gridObjects || [];
            targets.forEach(t => {
                const baseRoll = rollDice(this.damage[0], this.damage[1], "Rocket").total;
                const finalDmg = Math.floor((baseRoll + (this.strength || 40)) * 1.5);
                if (t.x === target.x && t.y === target.y) {
                    target.takeDamage(finalDmg, { element: 'fire', attacker: this }, this);
                }
                gameState.gridObjects.push({
                    type: 'trap', subtype: 'magma', x: t.x, y: t.y, duration: 3,
                    diceCount: 1, diceSides: 6, flatDamageBonus: 0, emoji: '🔥', name: 'Burning Ground'
                });
            });
            if (typeof renderBattleGrid === 'function') renderBattleGrid();
            return true;
        }

        return false;
    }

    async _runAdamantisAI(target) {
        const syncSlagVisuals = () => {
            gameState.tempHazards = gameState.slagRemnants.map(s => ({ x: s.x, y: s.y }));
            gameState.gridObjects = (gameState.gridObjects || []).filter(o => o.subtype !== 'molten_slag');
            gameState.slagRemnants.forEach(s => {
                gameState.gridObjects.push({ type: 'hazard', subtype: 'molten_slag', x: s.x, y: s.y, emoji: '🌋', name: 'Molten Obsidian' });
            });
        };

        // 1. Tick Slag Remnants
        gameState.slagRemnants = gameState.slagRemnants || [];
        for (let i = gameState.slagRemnants.length - 1; i >= 0; i--) {
            const slag = gameState.slagRemnants[i];
            if (target.x === slag.x && target.y === slag.y) {
                addToLog("You are burning in Molten Obsidian!", 'text-red-500 font-bold');
                target.takeDamage(Math.floor((this.strength || 30) * 1.5), { element: 'fire', isMagic: true, attacker: this }, this);
                applyStatusEffect(target, 'rooted', { duration: 1, stacks: 1 }, this.name);
            }
            slag.turns--;
            if (slag.turns <= 0) gameState.slagRemnants.splice(i, 1);
        }
        syncSlagVisuals();

        // 2. Guardian's Gambit (Summon / Detonate Obsidian Pillars)
        if (this.gambitTimer === undefined) this.gambitTimer = 0;
        if (this.gambitTimer > 0) this.gambitTimer--;

        const pillars = currentEnemies.filter(e => e.speciesData.key === 'obsidian_pillar' && e.isAlive());
        if (this.gambitTimer === 0) {
            if (pillars.length > 0) {
                addToLog(`${this.name} shatters the Obsidian Pillars!`, 'text-orange-500 font-bold title-glow text-xl');
                pillars.forEach(p => {
                    if (Math.abs(target.x - p.x) <= 1 && Math.abs(target.y - p.y) <= 1) {
                        const baseRoll = rollDice(this.damage[0], this.damage[1], "Shatter").total;
                        target.takeDamage(Math.floor((baseRoll + (this.strength || 0)) * 1.5), { element: 'earth', attacker: this }, this);
                        addToLog("You are shredded by flying obsidian!", 'text-red-500 font-bold');
                    }
                    p.hp = 0;
                });
                this.gambitTimer = 3;
                if (typeof renderBattleGrid === 'function') renderBattleGrid();
                return true;
            }

            addToLog(`${this.name} executes GUARDIAN'S GAMBIT!`, 'text-orange-400 font-bold text-lg');
            const pillarCount = rollDice(1, 4, "Pillar Count").total + 2;
            const pillarHp = Math.max(10, Math.floor(this.hp / 10));

            const emptyTiles = [];
            for (let y = 0; y < gameState.gridHeight; y++) {
                for (let x = 0; x < gameState.gridWidth; x++) {
                    if (!isCellBlocked(x, y, false, false)) {
                        emptyTiles.push({ x, y });
                    }
                }
            }
            shuffleArray(emptyTiles);

            const pillarSpecies = MONSTER_SPECIES['obsidian_pillar'];
            const commonRarity = MONSTER_RARITY['common'];
            for (let i = 0; i < Math.min(pillarCount, emptyTiles.length); i++) {
                const pillar = new Enemy(pillarSpecies, commonRarity, this.level || 1);
                pillar.x = emptyTiles[i].x;
                pillar.y = emptyTiles[i].y;
                pillar.maxHp = pillarHp;
                pillar.hp = pillarHp;
                pillar.statusEffects = {};
                currentEnemies.push(pillar);
            }
            this.gambitTimer = 3;
            if (typeof renderBattleGrid === 'function') renderBattleGrid();
            return true;
        }

        // 3. Movement & Molten Trail
        let movedThisTurn = false;
        let dist = Math.abs(this.x - target.x) + Math.abs(this.y - target.y);
        if (dist > this.range) {
            const steps = this.movement.speed || 3;
            for (let i = 0; i < steps; i++) {
                if (Math.abs(this.x - target.x) + Math.abs(this.y - target.y) <= this.range) break;

                const oldX = this.x;
                const oldY = this.y;
                const dx = Math.sign(target.x - this.x);
                const dy = Math.sign(target.y - this.y);

                if (dx !== 0 && !isCellBlocked(this.x + dx, this.y, true, false)) this.x += dx;
                else if (dy !== 0 && !isCellBlocked(this.x, this.y + dy, true, false)) this.y += dy;
                else if (dx !== 0 && !isCellBlocked(this.x, this.y + Math.sign(target.y - this.y || 1), true, false)) {
                    this.y += Math.sign(target.y - this.y || 1);
                }

                if (this.x !== oldX || this.y !== oldY) {
                    movedThisTurn = true;
                    gameState.slagRemnants.push({ x: oldX, y: oldY, turns: 3 });
                    syncSlagVisuals();
                    if (typeof renderBattleGrid === 'function') renderBattleGrid();
                    await new Promise(r => setTimeout(r, 250));
                } else {
                    break;
                }
            }
        }

        // 4. Immovable Wall Passive
        if (!movedThisTurn) {
            this.statusEffects.buff_immovable_wall = { duration: 1, name: "Immovable Wall", defMult: 2.0, icon: '🛡️' };
            addToLog(`${this.name} anchors into the earth! Defense doubled!`, 'text-gray-400 font-bold');
        } else {
            delete this.statusEffects.buff_immovable_wall;
        }

        // 5. Melee Strike
        dist = Math.abs(this.x - target.x) + Math.abs(this.y - target.y);
        if (dist <= this.range) {
            const baseRoll = rollDice(this.damage[0], this.damage[1], "Colossus Strike").total;
            addToLog(`${this.name} crushes you with a heavy blow!`, 'text-red-400');
            target.takeDamage(Math.floor(baseRoll + (this.strength || 0)), { element: 'physical', attacker: this }, this);
        }

        if (typeof renderBattleGrid === 'function') renderBattleGrid();
        return true;
    }

    async _runHercelausAI(target) {
        this.hercTurns = (this.hercTurns || 0) + 1;
        const baseDef = (this.speciesData.base_defense || 10) + player.level;
        this.defense = this.statusEffects.buff_flex ? Math.floor(baseDef * 2.5) : baseDef;

        let action = 'attack';
        if (this.hercTurns === 1) {
            action = 'flex';
        } else {
            const aiRoll = Math.floor(Math.random() * 6) + 1;
            if (aiRoll >= 4 && aiRoll <= 5) action = 'labor';
            else if (aiRoll === 6) action = 'flex';
        }

        if (action === 'flex') {
            addToLog(`${this.name} flexes its immortal muscles! (Atk x2, Def x2.5)`, 'text-yellow-400 font-bold title-glow');
            this.statusEffects.buff_flex = { duration: 3 };
            this.defense = Math.floor(baseDef * 2.5);
            if (typeof renderBattleGrid === 'function') renderBattleGrid();
            return true;
        }

        if (action === 'labor') {
            const laborRoll = Math.floor(Math.random() * 8) + 1;
            addToLog(`${this.name} channels the Labor of the Beast!`, 'text-purple-400 font-bold text-lg');

            const laborData = {
                1: { name: 'Labor of Fire',      icon: '🔥' },
                2: { name: 'Labor of Water',     icon: '🌊' },
                3: { name: 'Labor of Wind',      icon: '💨' },
                4: { name: 'Labor of Earth',     icon: '🪨' },
                5: { name: 'Labor of Lightning', icon: '⚡' },
                6: { name: 'Labor of Nature',    icon: '🌿' },
                7: { name: 'Labor of Light',     icon: '✨' },
                8: { name: 'Labor of Void',      icon: '🌌' }
            };
            this.statusEffects.buff_current_labor = {
                name: laborData[laborRoll].name,
                type: 'buff',
                duration: Infinity,
                icon: laborData[laborRoll].icon
            };

            switch (laborRoll) {
                case 1: {
                    addToLog("Labor of Fire: Eruption!", 'text-orange-500 font-bold');
                    const fireDmg = Math.floor((this.strength || 40) * 1.5) * (this.statusEffects.buff_flex ? 2 : 1);
                    if (Math.abs(this.x - player.x) <= 1 && Math.abs(this.y - player.y) <= 1) {
                        player.takeDamage(fireDmg, { element: 'fire', isMagic: true, attacker: this }, this);
                    }
                    if (player.npcAlly?.isAlive?.() && Math.abs(this.x - player.npcAlly.x) <= 1 && Math.abs(this.y - player.npcAlly.y) <= 1) {
                        player.npcAlly.takeDamage(fireDmg, { element: 'fire', isMagic: true, attacker: this });
                    }
                    break;
                }
                case 2:
                    addToLog("Labor of Water: Torrential Flood!", 'text-blue-400 font-bold');
                    applyStatusEffect(player, 'slowed', { duration: 3, move: -Math.ceil(player.getMovementSpeed() / 2) }, this.name);
                    applyStatusEffect(player, 'drenched', { duration: 3, multiplier: 0.75, move: 0 }, this.name);
                    if (player.npcAlly?.isAlive?.()) applyStatusEffect(player.npcAlly, 'slowed', { duration: 3, move: -2 }, this.name);
                    break;
                case 3:
                    addToLog("Labor of Wind: It takes to the skies!", 'text-cyan-300 font-bold');
                    this.movement.type = 'flying';
                    break;
                case 4:
                    addToLog("Labor of Earth: Gravitas!", 'text-yellow-600 font-bold');
                    applyStatusEffect(player, 'rooted', { duration: 1 }, this.name);
                    if (player.npcAlly?.isAlive?.()) applyStatusEffect(player.npcAlly, 'rooted', { duration: 1 }, this.name);
                    break;
                case 5:
                    addToLog("Labor of Lightning: Divine Enchantment!", 'text-yellow-300 font-bold');
                    this.statusEffects.labor_lightning = { duration: Infinity };
                    break;
                case 6:
                    addToLog("Labor of Nature: Divine Ichor!", 'text-green-500 font-bold');
                    applyStatusEffect(player, 'toxic', { duration: 3, damage: Math.floor(player.maxHp * 0.10), source: this.name }, this.name);
                    break;
                case 7:
                    addToLog("Labor of Light: Absolute Cleanse!", 'text-yellow-100 font-bold');
                    ['poison', 'toxic', 'bleeding', 'frozen', 'stunned', 'paralyzed', 'slowed', 'rooted', 'shredded', 'sundered', 'drenched']
                        .forEach(e => delete this.statusEffects[e]);
                    ['buff_strength', 'buff_defense', 'stonehide', 'buff_shroud', 'buff_haste', 'buff_divine', 'buff_enrage', 'buff_aqueous_aegis']
                        .forEach(e => delete player.statusEffects[e]);
                    break;
                case 8:
                    addToLog("Labor of Void: Invisibility!", 'text-purple-500 font-bold');
                    this.statusEffects.invisible = { duration: 2, icon: '👻' };
                    break;
            }
            if (typeof renderBattleGrid === 'function') renderBattleGrid();
            return true;
        }

        // Beast Claw Feral Dash & Double-Strike
        addToLog(`${this.name} locks eyes with you and charges!`, 'text-red-400');
        let dist = Math.abs(this.x - target.x) + Math.abs(this.y - target.y);
        if (dist > this.range) {
            let steps = this.movement.speed || 10;
            if (this.statusEffects.drenched) steps = Math.ceil(steps / 2);
            const isFlying = this.movement.type === 'flying';

            for (let i = 0; i < steps; i++) {
                if (Math.abs(this.x - target.x) + Math.abs(this.y - target.y) <= this.range) break;
                const dx = Math.sign(target.x - this.x);
                const dy = Math.sign(target.y - this.y);
                let moved = false;

                if (Math.abs(target.x - this.x) > Math.abs(target.y - this.y)) {
                    if (dx !== 0 && !isCellBlocked(this.x + dx, this.y, true, isFlying)) { this.x += dx; moved = true; }
                    else if (dy !== 0 && !isCellBlocked(this.x, this.y + dy, true, isFlying)) { this.y += dy; moved = true; }
                } else {
                    if (dy !== 0 && !isCellBlocked(this.x, this.y + dy, true, isFlying)) { this.y += dy; moved = true; }
                    else if (dx !== 0 && !isCellBlocked(this.x + dx, this.y, true, isFlying)) { this.x += dx; moved = true; }
                }

                if (moved) {
                    if (typeof renderBattleGrid === 'function') renderBattleGrid();
                    await new Promise(r => setTimeout(r, 75));
                } else {
                    break;
                }
            }
        }

        dist = Math.abs(this.x - target.x) + Math.abs(this.y - target.y);
        if (dist <= this.range) {
            addToLog(`${this.name} unleashes a brutal double-strike!`, 'text-red-500 font-bold');
            const effStr = (this.strength || 40) * (this.statusEffects.buff_flex ? 2 : 1);

            for (let i = 0; i < 2; i++) {
                if (!target.isAlive() || gameState.battleEnded) break;
                const baseRoll = rollDice(this.damage[0], this.damage[1], "Beast Claw").total;
                const hitDmg = Math.floor((baseRoll + effStr) * 0.80);

                if (this.statusEffects.labor_lightning) {
                    const bonusLightning = rollDice(2, 8, "Divine Enchantment").total;
                    addToLog(`Divine Lightning strikes alongside the claw for ${bonusLightning}!`, 'text-yellow-300');
                    target.takeDamage(bonusLightning, { element: 'lightning', attacker: this, isMagic: true }, this);
                }
                target.takeDamage(hitDmg, { element: this.element, attacker: this, ignore_defense: 0.20 }, this);
                await new Promise(r => setTimeout(r, 250));
            }
            delete this.statusEffects.labor_lightning;
        } else {
            addToLog(`${this.name} paces just out of reach.`, 'text-gray-400');
        }
        return true;
    }

    async _runAurumAegisAI(target) {
        if (!this.hasPatchedInvincibility) {
            const originalTakeDamage = this.takeDamage;
            this.takeDamage = function(damageAmount, options, attacker) {
                const liveCopies = currentEnemies.filter(e => e.speciesData.key === 'aurum_aegis_copy' && e.isAlive());
                if (liveCopies.length > 0) {
                    addToLog("The Aegis Fractals project an absolute barrier! 0 Damage!", 'text-yellow-300 font-bold');
                    if (typeof createFloatingText === 'function') createFloatingText(this.x, this.y, "INVINCIBLE", "yellow");
                    return { damageDealt: 0, knockback: 0, defenseSteps: [{ description: "Aegis Fractals", value: "Invincible", result: 0 }] };
                }
                return originalTakeDamage.call(this, damageAmount, options, attacker);
            };
            this.hasPatchedInvincibility = true;
        }

        const spawnCopies = (count) => {
            const emptyTiles = [];
            for (let y = 0; y < gameState.gridHeight; y++) {
                for (let x = 0; x < gameState.gridWidth; x++) {
                    if (!isCellBlocked(x, y, false, true)) {
                        emptyTiles.push({ x, y });
                    }
                }
            }
            shuffleArray(emptyTiles);

            const copySpecies = MONSTER_SPECIES['aurum_aegis_copy'];
            const commonRarity = MONSTER_RARITY['common'];
            let spawned = 0;
            for (let i = 0; i < Math.min(count, emptyTiles.length); i++) {
                const copy = new Enemy(copySpecies, commonRarity, this.level || 1);
                copy.x = emptyTiles[i].x;
                copy.y = emptyTiles[i].y;
                copy.maxHp = Math.max(1, Math.floor(this.maxHp / 10));
                copy.hp = copy.maxHp;
                copy.strength = Math.max(1, Math.floor((this.strength || 30) / 4));
                copy.element = this.element;
                copy.statusEffects = {};
                currentEnemies.push(copy);
                spawned++;
            }
            if (spawned > 0) addToLog(`Aurum-Aegis fractured! ${spawned} Fractals materialized!`, 'text-yellow-400 font-bold');
        };

        if (!this.hasSpawnedInitialCopies) {
            spawnCopies(rollDice(1, 4, "Initial Fractal Count").total + 2);
            this.hasSpawnedInitialCopies = true;
            if (typeof renderBattleGrid === 'function') renderBattleGrid();
            return true;
        }

        if (this.hp <= (this.maxHp / 2) && !this.hasSpawnedHalfHpCopies) {
            addToLog("CRITICAL DAMAGE DETECTED. REPLICATING.", 'text-red-400 font-bold title-glow text-lg');
            spawnCopies(rollDice(1, 4, "Second Fractal Count").total + 2);
            this.hasSpawnedHalfHpCopies = true;
        }

        if (this.hp < this.maxHp) {
            const regen = Math.floor(this.maxHp * 0.10);
            this.hp = Math.min(this.maxHp, this.hp + regen);
            addToLog(`${this.name} reconstructs its geometry! (+${regen} HP)`, 'text-green-300');
            if (typeof createFloatingText === 'function') createFloatingText(this.x, this.y, `+${regen}`, "lime");
        }

        const aiRoll = Math.floor(Math.random() * 6) + 1;
        if (aiRoll === 6) {
            addToLog("CHRONO-LOCK INITIATED.", 'text-purple-400 font-bold title-glow text-xl');
            addToLog("Aurum-Aegis shatters the flow of time!", 'text-purple-300');
            applyStatusEffect(target, 'stunned', { duration: 1, name: "Time Stopped", icon: '⏳' }, this.name);
            if (player.npcAlly?.isAlive?.()) {
                applyStatusEffect(player.npcAlly, 'stunned', { duration: 1, name: "Time Stopped", icon: '⏳' }, this.name);
            }
        } else {
            await this.moveTowards(target);
            const dist = Math.abs(this.x - target.x) + Math.abs(this.y - target.y);
            if (dist <= this.range) {
                const baseRoll = rollDice(this.damage[0], this.damage[1], "Aegis Blast").total;
                addToLog(`${this.name} fires a geometric beam of energy!`, 'text-yellow-200');
                target.takeDamage(Math.floor(baseRoll + (this.strength || 30)), { element: this.element, attacker: this, isMagic: true }, this);
            } else {
                addToLog(`${this.name} rotates menacingly from afar.`, 'text-gray-400');
            }
        }

        if (typeof renderBattleGrid === 'function') renderBattleGrid();
        return true;
    }

    async _runZeusAI(target) {
        // 1. Process Electrified Ground Stakes
        if (gameState.zeusStakes) {
            for (let i = gameState.zeusStakes.length - 1; i >= 0; i--) {
                const stake = gameState.zeusStakes[i];
                if (target.x === stake.x && target.y === stake.y) {
                    addToLog("You are violently shocked by the Electrified Ground!", 'text-yellow-300 font-bold');
                    target.takeDamage(stake.damage, { element: 'lightning', isMagic: true, attacker: this, ignore_defense: 0.20 }, this);
                }
                stake.turns--;
                if (stake.turns <= 0) gameState.zeusStakes.splice(i, 1);
            }
        }

        gameState.gridObjects = (gameState.gridObjects || []).filter(o => o.subtype !== 'lightning_stake');
        (gameState.zeusStakes || []).forEach(s => {
            gameState.gridObjects.push({ type: 'hazard', subtype: 'lightning_stake', x: s.x, y: s.y, emoji: '⚡', name: 'Electrified Ground' });
        });

        // 2. Titanomachia Detonation
        if (this.chargingTitanomachia) {
            addToLog(`${this.name} unleashes TITANOMACHIA!`, 'text-yellow-300 font-bold title-glow text-2xl');
            if (typeof createFloatingText === 'function') createFloatingText(this.x, this.y, "BOOM", "yellow");

            gameState.gridObjects = gameState.gridObjects.filter(o => o.subtype !== 'titanomachia_warning');
            if (gameState.tempHazards) gameState.tempHazards = gameState.tempHazards.filter(h => !h.isTitanomachia);

            const distToTarget = Math.max(Math.abs(this.titanX - target.x), Math.abs(this.titanY - target.y));
            if (distToTarget <= 4) {
                addToLog("You are caught in the apocalyptic plunge!", 'text-red-500 font-bold');
                target.takeDamage(Math.floor((this.strength || 50) * 5.0), { element: 'lightning', attacker: this, isMagic: true, ignore_defense: 0.50 }, this);
            } else {
                addToLog("You narrowly escaped the plunge zone!", 'text-green-300');
            }

            this.chargingTitanomachia = false;
            this.lastAction = 'titanomachia';
            if (typeof renderBattleGrid === 'function') renderBattleGrid();
            return true;
        }

        // 3. Flying Movement & Eternal Lightning Charge
        let stepsTaken = 0;
        if (Math.abs(this.x - target.x) + Math.abs(this.y - target.y) > this.range) {
            const steps = this.movement.speed || 5;
            for (let i = 0; i < steps; i++) {
                if (Math.abs(this.x - target.x) + Math.abs(this.y - target.y) <= this.range) break;
                const oldX = this.x;
                const oldY = this.y;
                const dx = Math.sign(target.x - this.x);
                const dy = Math.sign(target.y - this.y);

                if (dx !== 0 && !isCellBlocked(this.x + dx, this.y, true, true)) this.x += dx;
                else if (dy !== 0 && !isCellBlocked(this.x, this.y + dy, true, true)) this.y += dy;
                else if (dx !== 0 && !isCellBlocked(this.x, this.y + Math.sign(target.y - this.y || 1), true, true)) {
                    this.y += Math.sign(target.y - this.y || 1);
                }

                if (this.x !== oldX || this.y !== oldY) {
                    stepsTaken++;
                    if (typeof renderBattleGrid === 'function') renderBattleGrid();
                    await new Promise(r => setTimeout(r, 100));
                } else {
                    break;
                }
            }
        }

        if (stepsTaken > 0) {
            this.eternalStacks = Math.min(10, (this.eternalStacks || 0) + stepsTaken);
            addToLog(`Zeus gathers static charge! (+${this.eternalStacks * 10}% Lightning Damage)`, 'text-cyan-300 text-xs');
        }
        const dmgMult = 1 + ((this.eternalStacks || 0) * 0.10);

        // 4. Action Selection (1d8)
        let aiRoll = rollDice(1, 8, "Zeus AI").total;
        if (aiRoll === 8 && this.lastAction === 'titanomachia') aiRoll = rollDice(1, 7, "Zeus AI Reroll").total;

        if (aiRoll === 8) {
            addToLog(`${this.name} rises into the stratosphere, gathering an apocalyptic storm...`, 'text-yellow-400 font-bold title-glow');
            if (typeof createFloatingText === 'function') createFloatingText(this.x, this.y, "CHARGING", "yellow");
            this.chargingTitanomachia = true;
            this.lastAction = 'charge';
            this.titanX = this.x;
            this.titanY = this.y;

            gameState.tempHazards = gameState.tempHazards || [];
            for (let dy = -4; dy <= 4; dy++) {
                for (let dx = -4; dx <= 4; dx++) {
                    const wx = this.titanX + dx;
                    const wy = this.titanY + dy;
                    if (wx >= 0 && wx < gameState.gridWidth && wy >= 0 && wy < gameState.gridHeight) {
                        gameState.gridObjects.push({ type: 'hazard', subtype: 'titanomachia_warning', x: wx, y: wy, emoji: '⚠️', name: 'Titanomachia Ground Zero' });
                        gameState.tempHazards.push({ x: wx, y: wy, isTitanomachia: true });
                    }
                }
            }
        } else if (aiRoll >= 6 && aiRoll <= 7) {
            addToLog(`${this.name} hurls the Divine Piercer!`, 'text-yellow-200 font-bold text-lg');
            const baseRoll = rollDice(this.damage[0], this.damage[1], "Divine Piercer").total;
            const passiveLightning = rollDice(2, 8, "Storm Incarnate").total;
            const hitDmg = Math.floor((baseRoll + (this.strength || 50)) * 2.0 * dmgMult) + Math.floor(passiveLightning * dmgMult);
            target.takeDamage(hitDmg, { element: 'lightning', attacker: this, isMagic: true, ignore_defense: 0.50 }, this);
            this.eternalStacks = 0;
            this.lastAction = 'piercer';
        } else if (aiRoll >= 4 && aiRoll <= 5) {
            addToLog(`${this.name} screams to the heavens! LIGHTNING STAKE!`, 'text-yellow-300 font-bold text-xl');
            const numStrikes = rollDice(1, 4, "Stake Count").total + 1;
            const strikeTiles = [{ x: target.x, y: target.y }];
            const emptyTiles = [];
            for (let y = 0; y < gameState.gridHeight; y++) {
                for (let x = 0; x < gameState.gridWidth; x++) {
                    if (!(x === target.x && y === target.y)) emptyTiles.push({ x, y });
                }
            }
            shuffleArray(emptyTiles);
            for (let i = 0; i < numStrikes - 1 && i < emptyTiles.length; i++) strikeTiles.push(emptyTiles[i]);

            const passiveLightning = rollDice(2, 8, "Storm Incarnate").total;
            const stakeDamage = Math.floor((this.strength || 50) * 1.5 * dmgMult) + Math.floor(passiveLightning * dmgMult);
            gameState.zeusStakes = gameState.zeusStakes || [];

            for (const tile of strikeTiles) {
                if (tile.x === target.x && tile.y === target.y) {
                    target.takeDamage(stakeDamage, { element: 'lightning', attacker: this, isMagic: true }, this);
                }
                if (typeof createFloatingText === 'function') createFloatingText(tile.x, tile.y, "⚡", "yellow");
                gameState.zeusStakes.push({ x: tile.x, y: tile.y, turns: 3, damage: stakeDamage });
                gameState.gridObjects.push({ type: 'hazard', subtype: 'lightning_stake', x: tile.x, y: tile.y, emoji: '⚡', name: 'Electrified Ground' });
                if (typeof renderBattleGrid === 'function') renderBattleGrid();
                await new Promise(r => setTimeout(r, 400));
            }
            this.eternalStacks = 0;
            this.lastAction = 'stake';
        } else {
            const dist = Math.abs(this.x - target.x) + Math.abs(this.y - target.y);
            if (dist <= this.range) {
                addToLog(`${this.name} hurls a crackling thunderbolt!`, 'text-gray-300');
                const baseRoll = rollDice(this.damage[0], this.damage[1], "Thunderbolt").total;
                const passiveLightning = rollDice(2, 8, "Storm Incarnate").total;
                const hitDmg = Math.floor((baseRoll + (this.strength || 50)) * dmgMult) + Math.floor(passiveLightning * dmgMult);
                target.takeDamage(hitDmg, { element: 'lightning', attacker: this, isMagic: true, ignore_defense: 0.20 }, this);
                this.eternalStacks = 0;
            } else {
                addToLog(`${this.name} observes you from the sky.`, 'text-gray-500');
            }
            this.lastAction = 'attack';
        }

        if (typeof renderBattleGrid === 'function') renderBattleGrid();
        return true;
    }

    // =========================================================================
    // SECTION 4: ENEMY MOVEMENT & TRAP RESOLUTION
    // =========================================================================

    async moveTowards(target) {
        let stepsTakenThisTurn = 0;
        if (this.statusEffects.rooted) {
            addToLog(`${this.name} is rooted!`, "text-yellow-500");
            return;
        }

        let finalTarget = target;
        if (!finalTarget) {
            const ally = player.npcAlly;
            const allyIsValid = ally && ally.hp > 0 && !ally.isFled && ally.x !== -1;
            const playerDist = Math.abs(this.x - player.x) + Math.abs(this.y - player.y);
            const allyDist = allyIsValid ? (Math.abs(this.x - ally.x) + Math.abs(this.y - ally.y)) : Infinity;
            finalTarget = allyDist < playerDist ? ally : player;
        }
        if (!finalTarget) return;

        const isFlying = this.movement.type === 'flying';
        const path = findPath({ x: this.x, y: this.y }, { x: finalTarget.x, y: finalTarget.y }, isFlying);

        if (path && path.length > 1) {
            addToLog(`${this.name} moves towards ${finalTarget.name}!`);
            let speed = this.movement.speed;
            if (this.statusEffects.drenched && player.isSkillActive('crashing_wake')) speed = Math.ceil(speed / 2);
            if (this.statusEffects.incarnation_of_thunderstorm) speed += this.statusEffects.incarnation_of_thunderstorm.moveBonus;

            const stepsToTake = Math.min(path.length - 1, speed);
            const moveDelay = Math.max(50, 300 - (currentEnemies.length * 40));

            let lastSafeX = this.x;
            let lastSafeY = this.y;

            for (let i = 1; i <= stepsToTake; i++) {
                const nextStep = path[i];
                if (isCellBlocked(nextStep.x, nextStep.y, true, isFlying)) {
                    addToLog(`${this.name} encounters an obstacle and stops.`);
                    break;
                }
                if (!isFlying && gameState.tempObstacles?.some(obs => obs.x === nextStep.x && obs.y === nextStep.y)) {
                    addToLog(`${this.name} avoids the scorched wreckage and stops.`);
                    break;
                }

                // Trap & Ground Hazard Checks (flying enemies soar over ground traps)
                const trapIdx = gameState.gridObjects.findIndex(
                    o => o.x === nextStep.x && o.y === nextStep.y && (o.type === 'trap' || o.type === 'hazard')
                );

                if (trapIdx !== -1 && !isFlying) {
                    const trap = gameState.gridObjects[trapIdx];
                    this.x = nextStep.x;
                    this.y = nextStep.y;
                    lastSafeX = this.x;
                    lastSafeY = this.y;
                    if (gameState.currentView === 'battle') renderBattleGrid();

                    if (trap.subtype === 'slippery_ground') {
                        addToLog(`${this.name} slips!`, "text-cyan-300");
                        applyStatusEffect(this, 'tripped', { duration: 2 }, "Slippery Ground");
                        applyStatusEffect(this, 'rooted', { duration: 1 }, "Slippery Ground");
                        break;
                    }
                    if (trap.subtype === 'caltrops') {
                        this.takeDamage(Math.max(1, Math.floor(this.maxHp * trap.damagePercent)), { ignore_defense: true });
                        addToLog(`${this.name} hits Caltrops!`, "text-orange-400");
                        gameState.gridObjects.splice(trapIdx, 1);
                        break;
                    }
                    if (trap.subtype === 'sudsy_minefield') {
                        if (typeof triggerSudsyBurst === 'function') triggerSudsyBurst(trap.x, trap.y, player);
                        addToLog(`${this.name} bursts the bubble!`, "text-cyan-300 font-bold");
                        this.takeDamage(trap.damageSnapshot || 10, { element: 'water', ignore_defense: true }, trap.source || player);
                        gameState.gridObjects.splice(trapIdx, 1);
                        break;
                    }
                    if (trap.subtype === 'thorny_vine') {
                        this.takeDamage(Math.max(1, Math.floor(this.maxHp * 0.05)), { ignore_defense: true });
                        addToLog(`${this.name} tears through Thorny Vines!`, "text-green-400");
                        if (Math.random() < 0.20) {
                            const poisonDmg = Math.max(1, Math.floor(this.maxHp * (this.isBoss ? 0.01 : 0.05)));
                            applyStatusEffect(this, 'poison', { duration: 4, damage: poisonDmg, source: 'Thorny Vine' }, "Thorny Vine");
                        }
                        break;
                    }
                }

                // Lance Opportunity Attacks
                if (typeof checkLanceOpportunityAttack === 'function' && await checkLanceOpportunityAttack(this, this.x, this.y, nextStep.x, nextStep.y)) {
                    break;
                }

                if (nextStep.x !== this.x) this.facing = nextStep.x > this.x ? 1 : -1;
                this.x = nextStep.x;
                this.y = nextStep.y;
                stepsTakenThisTurn++;

                if (this.ability === 'nimbus_electricity') {
                    this.nimbusStacks = Math.min(5, (this.nimbusStacks || 0) + 1);
                }

                const isOccupied =
                    currentEnemies.some(e => e !== this && e.isAlive() && e.x === this.x && e.y === this.y) ||
                    (player.x === this.x && player.y === this.y) ||
                    (player.npcAlly && player.npcAlly.hp > 0 && !player.npcAlly.isFled && player.npcAlly.x === this.x && player.npcAlly.y === this.y);
                const gridObj = gameState.gridObjects.find(o => o.x === this.x && o.y === this.y && (o.type === 'obstacle' || o.type === 'terrain'));

                if (!isOccupied && !gridObj) {
                    lastSafeX = this.x;
                    lastSafeY = this.y;
                }

                if (gameState.currentView === 'battle') renderBattleGrid();
                if (typeof updateTotemAuras === 'function') updateTotemAuras(this);
                if (typeof checkPortalEntry === 'function' && checkPortalEntry(this)) break;

                await new Promise(resolve => setTimeout(resolve, moveDelay));

                const dist = Math.abs(this.x - finalTarget.x) + Math.abs(this.y - finalTarget.y);
                if (dist <= this.range && !isOccupied && !gridObj) break;
            }

            this.x = lastSafeX;
            this.y = lastSafeY;
            if (gameState.currentView === 'battle') renderBattleGrid();
        } else {
            addToLog(`${this.name} is blocked!`);
        }

        // Lightning Ram Charge Bonus Attack (uses finalTarget to avoid null crashes)
        if (this.ability === 'lightning_ram' && stepsTakenThisTurn > 2 && finalTarget.isAlive()) {
            const dist = Math.abs(this.x - finalTarget.x) + Math.abs(this.y - finalTarget.y);
            if (dist <= (this.range || 1)) {
                addToLog(`${this.name} builds up crackling momentum and RAMS into you!`, 'text-yellow-400 font-bold italic');
                await this._performAttack(finalTarget);
            }
        }
    }

    isValidMove(x, y) {
        if (x < 0 || x >= gameState.gridWidth || y < 0 || y >= gameState.gridHeight) return false;
        if (gameState.gridLayout[y * gameState.gridWidth + x] !== 1) return false;
        if (player.x === x && player.y === y) return false;
        if (currentEnemies.some(e => e !== this && e.isAlive() && e.x === x && e.y === y)) return false;
        if (gameState.gridObjects.some(o => o.x === x && o.y === y && o.type === 'obstacle')) return false;
        if (this.movement.type !== 'flying' && gameState.gridObjects.some(o => o.x === x && o.y === y && o.type === 'terrain')) return false;
        if (gameState.tempObstacles?.some(obs => obs.x === x && obs.y === y)) return false;
        return true;
    }
}