// recipe_data.js
// Master crafting, enchanting, transposition, alchemy, and cooking registries.
// Depends on: WEAPONS (player_data.js) for flexible Blacksmith ingredient checks.

// =============================================================================
// SECTION 0: LIBRARY HTML FORMATTERS
// Keeps lore strings clean and prevents malformed HTML attributes.
// =============================================================================

/**
 * Formats Kiky's structured scientific field notes for the Library's Alchemy books.
 */
function _formatAlchemyNotes({ objective, ingredients, methodology, outcome, addendum }) {
    const ingredientItems = ingredients.map(item => `<li>${item}</li>`).join('\n                ');
    return `
            <h4 class="font-bold text-lg text-yellow-300 mb-2">Objective</h4>
            <p class="mb-2">${objective}</p>
            <h4 class="font-bold text-lg text-yellow-300 mb-2">Ingredients</h4>
            <ul class="list-disc list-inside mb-2">
                ${ingredientItems}
            </ul>
            <h4 class="font-bold text-lg text-yellow-300 mb-2">Methodology</h4>
            <p class="mb-2">${methodology}</p>
            <h4 class="font-bold text-lg text-yellow-300 mb-2">Outcome</h4>
            <p class="mb-2">${outcome}</p>
            <h4 class="font-bold text-lg text-yellow-300 mb-2">Addendum</h4>
            <p class="italic text-gray-400">${addendum}</p>
        `;
}

/**
 * Formats Nathalie's handwritten grease notes for the Library.
 */
function _formatNathalieGreaseNotes(note) {
    return `
            <h4 class="font-bold text-lg text-yellow-300 mb-2">Nathalie's Notes</h4>
            <p class="italic text-gray-400">${note}</p>
        `;
}

/**
 * Formats Nathalie's structured cookbook chapters for the Library.
 */
function _formatCookbookEntry({ tierTitle, ingredients, method, note, result }) {
    return `
            <h4 class="font-bold text-lg text-yellow-300 mb-2">${tierTitle}</h4>
            <p class="mb-2"><strong>Ingredients:</strong> ${ingredients}</p>
            <p class="mb-2"><strong>Method:</strong> ${method}</p>
            <p class="mb-2 italic text-gray-400"><strong>Nathalie's Note:</strong> ${note}</p>
            <p class="mt-4"><strong>Result:</strong> ${result}</p>
        `;
}

// =============================================================================
// SECTION 1: BLACKSMITH & MAGIC SHOP CRAFTING
// =============================================================================

const BLACKSMITH_RECIPES = {
    // --- Blueprint-Gated Olympus Mons Schematics ---
    'craft_divine_copper_buckler': {
        output: 'divine_copper_buckler',
        cost: 4000,
        requiredRecipe: 'divine_copper_buckler_blueprint',
        ingredients: { 'iron_buckler': 1, 'divine_copper_shard': 5, 'copper_ingot': 10 }
    },
    'craft_golden_harp': {
        output: 'golden_harp',
        cost: 5000,
        requiredRecipe: 'golden_harp_blueprint',
        ingredients: { 'gold_ingot': 10, 'harpy_feather': 10, 'bird_beak': 10 }
    },
    'craft_lightning_gambeson': {
        output: 'lightning_gambeson',
        cost: 7500,
        requiredRecipe: 'lightning_gambeson_blueprint',
        ingredients: { 'gold_ring': 10, 'ram_wool': 5, 'fulgurbloom': 5, 'living_cloud': 1 }
    },
    'craft_lightning_stake': {
        output: 'item_lightning_stake',
        yield: 2,
        cost: 1200,
        requiredRecipe: 'lightning_stake_blueprint',
        ingredients: { 'lightning_horn': 3, 'thunderbird_feather': 1 }
    },
    'craft_minerva_aegis': {
        output: 'minerva_aegis',
        cost: 10000,
        requiredRecipe: 'minerva_aegis_blueprint',
        ingredients: { 'shard_of_aegis': 3, 'golem_core': 5, 'steel_ingot': 10 }
    },
    'craft_obsidian_golem_armor': {
        output: 'obsidian_golem_armor',
        cost: 15000,
        requiredRecipe: 'obsidian_golem_armor_blueprint',
        ingredients: { 'adamantine_armor': 1, 'golem_core': 1, 'shard_of_obsidian': 10 }
    },
    'craft_smithing_god_greatblade': {
        output: 'smithing_god_greatblade',
        cost: 20000,
        requiredRecipe: 'smithing_god_greatblade_blueprint',
        ingredients: { 'shackles_of_fire': 5, 'shard_of_obsidian': 5 },
        flexibleIngredient: {
            description: '1x Epic or Legendary Sword',
            amount: 1,
            check: (k) => {
                const item = typeof WEAPONS !== 'undefined' ? WEAPONS[k] : null;
                return Boolean(
                    item &&
                    ['Longsword', 'Thrusting Sword', 'Curved Sword'].includes(item.class) &&
                    ['Epic', 'Legendary'].includes(item.rarity)
                );
            }
        }
    },

    // --- Standard Forge Recipes ---
    'craft_blacksmiths_hammer': { output: 'blacksmiths_workhammer', cost: 3000, ingredients: { 'dwarven_warhammer': 1, 'soul_armor_shard': 2 } },
    'craft_claw_of_chimera': { output: 'claw_of_chimera', cost: 1000, ingredients: { 'chimera_claw': 2 } },
    'craft_earthshaker': { output: 'earthshaker_hammer', cost: 5000, ingredients: { 'mountain_rock': 2 } },
    'craft_exa_reflector': { output: 'exa_reflector', cost: 2500, ingredients: { 'soul_armor_shard': 1 } },
    // Fixed typo in key: craft_eye_of_medua -> craft_eye_of_medusa
    'craft_eye_of_medusa': { output: 'eye_of_medusa', cost: 1500, ingredients: { 'cockatrice_venom_gland': 3, 'spider_venom': 2 } },
    'craft_giant_hunter': { output: 'giant_hunter', cost: 15000, ingredients: { 'mountain_rock': 2, 'vacuum_lining': 2, 'dragon_scale': 2, 'void_heart': 2 } },
    'craft_grims_beloved': { output: 'grims_beloved', cost: 10000, ingredients: { 'void_heart': 2, 'soul_armor_shard': 4 } },
    'craft_holy_beast_halberd': { output: 'holy_beast_halberd', cost: 2500, ingredients: { 'unicorn_horn_fragment': 5 } },
    'craft_livyatans_scaleclaw': { output: 'livyatans_scaleclaw', cost: 8000, ingredients: { 'soul_armor_shard': 3, 'vacuum_lining': 2 } },
    'craft_purifying_shield': { output: 'purifying_crystal_shield', cost: 1500, ingredients: { 'unicorn_horn_fragment': 5 } },
    'craft_soul_steel': { output: 'soul_steel_armor', cost: 5000, ingredients: { 'soul_armor_shard': 5, 'adamantine_armor': 1 } },
    'craft_the_black_knife': { output: 'the_black_knife', cost: 9000, ingredients: { 'void_heart': 1, 'vacuum_lining': 4 } },
    'craft_vacuum_encaser': { output: 'vacuum_encaser', cost: 3000, ingredients: { 'vacuum_lining': 3 } }
};

const MAGIC_SHOP_RECIPES = {
    'craft_blackshadow_staff': { output: 'blackshadow_staff', cost: 9000, ingredients: { 'void_heart': 1 } },
    'craft_deep_sea_staff': { output: 'deep_sea_staff', cost: 6000, ingredients: { 'vacuum_lining': 1 } },
    'craft_dragons_heart': { output: 'dragons_heart', cost: 7500, ingredients: { 'dragon_heart_item': 1 } },
    'craft_mountain_carver': { output: 'mountain_carver', cost: 6000, ingredients: { 'mountain_rock': 1 } }
};

// =============================================================================
// SECTION 2: ENCHANTING & WITCH'S COVEN SERVICES
// =============================================================================

const ENCHANTING_COSTS = {
    'Broken': { essence: 1, gold: 50 },
    'Common': { essence: 5, gold: 250 },
    'Uncommon': { essence: 10, gold: 500 },
    'Rare': { essence: 15, gold: 1500 },
    'Epic': { essence: 20, gold: 5000 },
    'Legendary': { essence: 30, gold: 10000 }
};

const WITCH_COVEN_SERVICES = {
    resetStats: { gold: 5000, hearts: 5 },
    changeRace: { gold: 10000, hearts: 10 },
    changeClass: { gold: 10000, hearts: 10 },
    changeBackground: { gold: 10000, hearts: 10 },
    resetSkills: {
        base: { gold: 5000, hearts: 5 },
        perMastery: { gold: 2500, hearts: 3 }
    }
};

const WITCH_COVEN_RECIPES = {
    // --- Transmute: Elemental Essences (no `hearts` property -> Transmute tab) ---
    'transmute_earth_essence': { output: 'earth_essence', cost: 100, ingredients: { 'slime_glob': 5, 'rabbit_meat': 2 } },
    'transmute_fire_essence': { output: 'fire_essence', cost: 100, ingredients: { 'slime_glob': 5, 'goblin_ear': 2 } },
    'transmute_light_essence': { output: 'light_essence', cost: 100, ingredients: { 'slime_glob': 5, 'goblin_ear': 3 } },
    'transmute_lightning_essence': { output: 'lightning_essence', cost: 100, ingredients: { 'slime_glob': 5, 'rat_tail': 3 } },
    'transmute_nature_essence': { output: 'nature_essence', cost: 100, ingredients: { 'slime_glob': 5, 'wolf_pelt': 3 } },
    'transmute_void_essence': { output: 'void_essence', cost: 100, ingredients: { 'slime_glob': 5, 'spider_venom': 2 } },
    'transmute_water_essence': { output: 'water_essence', cost: 100, ingredients: { 'slime_glob': 5, 'rat_tail': 2 } },
    'transmute_wind_essence': { output: 'wind_essence', cost: 100, ingredients: { 'slime_glob': 5, 'wolf_pelt': 2 } },

    // --- Transmute: Elemental Weapon Greases ---
    'craft_earth_grease': { output: 'earth_grease', cost: 50, ingredients: { 'slime_glob': 1, 'earth_essence': 1 } },
    'craft_fire_grease': { output: 'fire_grease', cost: 50, ingredients: { 'slime_glob': 1, 'fire_essence': 1 } },
    'craft_light_grease': { output: 'light_grease', cost: 50, ingredients: { 'slime_glob': 1, 'light_essence': 1 } },
    'craft_lightning_grease': { output: 'lightning_grease', cost: 50, ingredients: { 'slime_glob': 1, 'lightning_essence': 1 } },
    'craft_nature_grease': { output: 'nature_grease', cost: 50, ingredients: { 'slime_glob': 1, 'nature_essence': 1 } },
    'craft_void_grease': { output: 'void_grease', cost: 50, ingredients: { 'slime_glob': 1, 'void_essence': 1 } },
    'craft_water_grease': { output: 'water_grease', cost: 50, ingredients: { 'slime_glob': 1, 'water_essence': 1 } },
    'craft_wind_grease': { output: 'wind_grease', cost: 50, ingredients: { 'slime_glob': 1, 'wind_essence': 1 } },

    // --- Brew: Restorative Potions (`hearts` property defined -> Brew tab) ---
    'brew_health': { output: 'health_potion', cost: 10, hearts: 0, ingredients: { 'slime_glob': 2 } },
    'brew_mana': { output: 'mana_potion', cost: 15, hearts: 0, ingredients: { 'slime_glob': 2 } },
    'brew_condensed_health': { output: 'condensed_health_potion', cost: 50, hearts: 0, ingredients: { 'slime_glob': 10 } },
    'brew_condensed_mana': { output: 'condensed_mana_potion', cost: 60, hearts: 0, ingredients: { 'slime_glob': 10 } },
    'brew_super_health': { output: 'superior_health_potion', cost: 100, hearts: 0, ingredients: { 'slime_glob': 20, 'orc_liver': 2 } },
    'brew_super_mana': { output: 'superior_mana_potion', cost: 120, hearts: 0, ingredients: { 'slime_glob': 20, 'cockatrice_venom_gland': 2 } }
};

const TRANSPOSITION_RECIPES = {
    'transpose_divine_thunderbolt': {
        output: 'divine_thunderbolt',
        cost: 0,
        ingredients: { 'soul_of_eternal_storm': 1 }
    },
    'transpose_lightning_stake': {
        output: 'tome_of_lightning_stake',
        cost: 0,
        ingredients: { 'soul_of_eternal_storm': 1 }
    }
};

// =============================================================================
// SECTION 3: HOME ALCHEMY LAB RECIPES (Tiers 1–3 & Homemade Greases)
// =============================================================================

const ALCHEMY_RECIPES = {
    // -------------------------------------------------------------------------
    // TIER 1 (Catalyst: Slime Glob — 15% Elemental Resistance)
    // -------------------------------------------------------------------------
    'brew_health_potion_home': {
        tier: 1,
        output: 'health_potion',
        cost: 5,
        ingredients: { 'rabbit_meat': 2, 'rat_tail': 1, 'slime_glob': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To synthesize a compound capable of stimulating minor cellular regeneration.',
            ingredients: [
                'Reagent A: 2 units, Leporine Muscle Tissue (rabbit_meat)',
                'Reagent B: 1 unit, Rodent Caudal Appendage (rat_tail)',
                'Catalyst: 1 unit, Protoplasmic Catalyst (slime_glob)'
            ],
            methodology: 'Combine reagents in a standard cauldron. Agitate at a low temperature until a homogenous, viscous solution is achieved. Decant and store.',
            outcome: 'The resultant compound stimulates minor mitotic activity upon ingestion, colloquially known as \'healing.\'',
            addendum: 'My spouse, Nathalie, has demonstrated that a similar, albeit less stable, restorative effect can be achieved through the slow-braising of specific monster meats. Her methods are effective, if lacking in quantitative precision.'
        })
    },
    'brew_mana_potion_home': {
        tier: 1,
        output: 'mana_potion',
        cost: 10,
        ingredients: { 'goblin_ear': 2, 'spider_venom': 1, 'slime_glob': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To create a brew that replenishes a subject\'s metaphysical energy reserves (mana).',
            ingredients: [
                'Reagent A: 2 units, Goblin Auditory Organs (goblin_ear)',
                'Reagent B: 1 unit, Arachnid Neurotoxin (spider_venom)',
                'Catalyst: 1 unit, Protoplasmic Catalyst (slime_glob)'
            ],
            methodology: 'Macerate the goblin organs and combine with the neurotoxin. Introduce the catalyst and heat gently until the solution fluoresces with a vibrant blue hue.',
            outcome: 'Provides a quantifiable replenishment of the subject\'s mana reserves. The tingling sensation upon consumption is a normal side effect.',
            addendum: 'Contrary to the methods occasionally employed in my spouse\'s kitchen, one cannot simply \'eyeball\' the quantity of goblin auditory organs. Precision is paramount to avoid... unexpected auditory hallucinations.'
        })
    },
    'brew_cinderstop': {
        tier: 1,
        output: 'cinderstop_potion',
        cost: 50,
        ingredients: { 'sunshine_flower': 1, 'water_essence': 2, 'slime_glob': 2 },
        library_description: _formatAlchemyNotes({
            objective: 'To formulate a consumable agent that mitigates incoming thermal energy.',
            ingredients: [
                'Reagent A: 1 unit, Helianthus Radiatus (sunshine_flower)',
                'Reagent B: 2 units, Hydronic Essence (water_essence)',
                'Catalyst: 2 units, Protoplasmic Catalyst (slime_glob)'
            ],
            methodology: 'Suspend the floral reagent in the opposing elemental essence solution. Introduce the catalyst to create a stable, insulated emulsion.',
            outcome: 'Grants a 15% resistance to Fire-aspected energy for a duration of 10 turns.',
            addendum: 'Nathalie has noted this flower imparts a "pleasant warmth" to certain salads. Its primary alchemical function, however, remains thermal regulation.'
        })
    },
    'brew_dampclear': {
        tier: 1,
        output: 'dampclear_potion',
        cost: 50,
        ingredients: { 'sealotus_pad': 1, 'nature_essence': 2, 'slime_glob': 2 },
        library_description: _formatAlchemyNotes({
            objective: 'To synthesize a suspension that provides resistance to aquatic and pressure-based energies.',
            ingredients: [
                'Reagent A: 1 unit, Nymphaea Serena Folium (sealotus_pad)',
                'Reagent B: 2 units, Phytic Essence (nature_essence)',
                'Catalyst: 2 units, Protoplasmic Catalyst (slime_glob)'
            ],
            methodology: 'Infuse the properties of the Nymphaea Serena Folium into the Phytic Essence. The catalyst serves to bind the hydrophobic properties to the solution.',
            outcome: 'Grants a 15% resistance to Water-aspected energy for a duration of 10 turns.',
            addendum: 'This reagent is the basis for Nathalie\'s \'Calming Tea.\' Its sedative properties are mild, but statistically present and should be noted when calculating dosages.'
        })
    },
    'brew_windwail': {
        tier: 1,
        output: 'windwail_potion',
        cost: 50,
        ingredients: { 'sweet_dandelion': 1, 'lightning_essence': 2, 'slime_glob': 2 },
        library_description: _formatAlchemyNotes({
            objective: 'To formulate a potion that lessens the impact of kinetic force delivered via gaseous mediums.',
            ingredients: [
                'Reagent A: 1 unit, Taraxacum Dulcis (sweet_dandelion)',
                'Reagent B: 2 units, Fulminic Essence (lightning_essence)',
                'Catalyst: 2 units, Protoplasmic Catalyst (slime_glob)'
            ],
            methodology: 'The Taraxacum Dulcis\'s unique aerodynamic seed structure is broken down and stabilized within the Fulminic Essence to create an anti-kinetic field.',
            outcome: 'Grants a 15% resistance to Wind-aspected energy for a duration of 10 turns.',
            addendum: 'My spouse considers this flower a \'lucky green.\' While superstition has no place in alchemy, the flower\'s inherent properties related to air dispersal are undeniable.'
        })
    },
    'brew_rockshut': {
        tier: 1,
        output: 'rockshut_potion',
        cost: 50,
        ingredients: { 'ground_tater': 1, 'wind_essence': 2, 'slime_glob': 2 },
        library_description: _formatAlchemyNotes({
            objective: 'To concoct a draught that temporarily increases the user\'s molecular density to resist seismic forces.',
            ingredients: [
                'Reagent A: 1 unit, Solanum Tuberosum Variant (ground_tater)',
                'Reagent B: 2 units, Aeris Essence (wind_essence)',
                'Catalyst: 2 units, Protoplasmic Catalyst (slime_glob)'
            ],
            methodology: 'The starchy composition of the Solanum Tuberosum is used as a base to absorb and stabilize the opposing Aeris Essence.',
            outcome: 'Grants a 15% resistance to Earth-aspected energy for a duration of 10 turns.',
            addendum: 'Nathalie\'s process of \'baking and loading\' this reagent significantly alters its chemical composition for culinary purposes. For alchemy, the tuber must be used in its raw, unprocessed state.'
        })
    },
    'brew_zapsipper': {
        tier: 1,
        output: 'zapsipper_potion',
        cost: 50,
        ingredients: { 'fulgurbloom': 1, 'earth_essence': 2, 'slime_glob': 2 },
        library_description: _formatAlchemyNotes({
            objective: 'To create a solution that safely grounds and disperses high-voltage electrical energy.',
            ingredients: [
                'Reagent A: 1 unit, Fulgurbloom (fulgurbloom)',
                'Reagent B: 2 units, Telluric Essence (earth_essence)',
                'Catalyst: 2 units, Protoplasmic Catalyst (slime_glob)'
            ],
            methodology: 'The Fulgurbloom\'s innate electrical charge is neutralized and inverted by the grounding properties of the Telluric Essence.',
            outcome: 'Grants a 15% resistance to Lightning-aspected energy for a duration of 10 turns.',
            addendum: 'The reagent crackles with faint energy. While visually appealing, it is not recommended as a garnish, despite my spouse\'s documented curiosity on the matter.'
        })
    },
    'brew_vinekill': {
        tier: 1,
        output: 'vinekill_potion',
        cost: 50,
        ingredients: { 'orchidvine_fruit': 1, 'fire_essence': 2, 'slime_glob': 2 },
        library_description: _formatAlchemyNotes({
            objective: 'To brew a potion that provides resistance to aggressive, magically-infused flora.',
            ingredients: [
                'Reagent A: 1 unit, Orchidaceae Fructus (orchidvine_fruit)',
                'Reagent B: 2 units, Pyric Essence (fire_essence)',
                'Catalyst: 2 units, Protoplasmic Catalyst (slime_glob)'
            ],
            methodology: 'The complex alkaloids within the Orchidaceae Fructus, which counteract chlorophyll-based toxins, are extracted using the thermal energy of the Pyric Essence.',
            outcome: 'Grants a 15% resistance to Nature-aspected energy for a duration of 10 turns.',
            addendum: 'The fruit itself is quite delicious, according to Nathalie\'s extensive culinary trials. Its true value, however, remains in its potent chemical defenses.'
        })
    },
    'brew_lightcloser': {
        tier: 1,
        output: 'lightcloser_potion',
        cost: 50,
        ingredients: { 'lantern_rose': 1, 'void_essence': 2, 'slime_glob': 2 },
        library_description: _formatAlchemyNotes({
            objective: 'To formulate a draught that refracts and absorbs concentrated photonic energy.',
            ingredients: [
                'Reagent A: 1 unit, Rosa Laterna (lantern_rose)',
                'Reagent B: 2 units, Entropic Essence (void_essence)',
                'Catalyst: 2 units, Protoplasmic Catalyst (slime_glob)'
            ],
            methodology: 'The Rosa Laterna\'s unique bioluminescent proteins are repurposed to polarize and absorb light when stabilized by the Entropic Essence.',
            outcome: 'Grants a 15% resistance to Light-aspected energy for a duration of 10 turns.',
            addendum: 'The gentle glow of the Rosa Laterna is aesthetically pleasing. Its ability to manipulate light, however, is its key alchemical property, not merely a decorative one.'
        })
    },
    'brew_lampside': {
        tier: 1,
        output: 'lampside_potion',
        cost: 50,
        ingredients: { 'blackleaf': 1, 'light_essence': 2, 'slime_glob': 2 },
        library_description: _formatAlchemyNotes({
            objective: 'To create a suspension that reinforces the user\'s metaphysical state against entropic energies.',
            ingredients: [
                'Reagent A: 1 unit, Folium Tenebris (blackleaf)',
                'Reagent B: 2 units, Photonic Essence (light_essence)',
                'Catalyst: 2 units, Protoplasmic Catalyst (slime_glob)'
            ],
            methodology: 'The complex, light-absorbing pigments of the Folium Tenebris are infused with opposing Photonic Essence to create a stable anti-entropic field.',
            outcome: 'Grants a 15% resistance to Void-aspected energy for a duration of 10 turns.',
            addendum: 'Nathalie utilizes the Folium Tenebris pigments to create a dark food coloring, which, while visually striking in her dishes, is a trivial application of its potent properties.'
        })
    },

    // -------------------------------------------------------------------------
    // TIER 2 (Catalyst: Wild Wine — 25% Elemental Resistance)
    // -------------------------------------------------------------------------
    'brew_condensed_health_potion_home': {
        tier: 2,
        output: 'condensed_health_potion',
        cost: 25,
        ingredients: { 'wolf_meat': 2, 'beetsnip_carrot': 1, 'wild_wine': 1, 'health_potion': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To increase the potency of the basic restorative agent by approximately 150% through secondary catalysis.',
            ingredients: [
                'Reagent A: 2 units, Lupine Protein (wolf_meat)',
                'Reagent B: 1 unit, Daucus Carota Extract (beetsnip_carrot)',
                'Reagent C: 1 unit, Basic Restorative Agent (health_potion)',
                'Catalyst: 1 unit, Fermented Vitis Vinifera Catalyst (wild_wine)'
            ],
            methodology: 'Utilize the fermented catalyst to re-process the base potion, introducing the new organic compounds to increase restorative efficacy.',
            outcome: 'Restores a moderate amount of health (50 HP), a significant improvement over the base formula.',
            addendum: 'The use of Fermented Vitis Vinifera as a catalyst is surprisingly effective. Nathalie\'s pantry continues to be an unexpected source of viable, if unrefined, reagents for intermediate-level work.'
        })
    },
    'brew_condensed_mana_potion_home': {
        tier: 2,
        output: 'condensed_mana_potion',
        cost: 30,
        ingredients: { 'orc_liver': 2, 'fulgurbloom': 1, 'wild_wine': 1, 'mana_potion': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To refine the standard arcane restorative for greater efficiency and potency.',
            ingredients: [
                'Reagent A: 2 units, Orcish Hepatic Tissue (orc_liver)',
                'Reagent B: 1 unit, Fulgurbloom (fulgurbloom)',
                'Reagent C: 1 unit, Basic Arcane Restorative (mana_potion)',
                'Catalyst: 1 unit, Fermented Vitis Vinifera Catalyst (wild_wine)'
            ],
            methodology: 'The Orcish tissue and Fulgurbloom infusion create a synergistic effect that supercharges the base potion\'s arcane matrix.',
            outcome: 'Provides a sharp, invigorating restoration of a large amount of magical energy (100 MP).',
            addendum: 'This interaction is a perfect example of synergistic alchemy, where the result is far greater than the sum of its parts. A truly elegant formulation.'
        })
    },
    'brew_hearthstall': {
        tier: 2,
        output: 'hearthstall_potion',
        cost: 150,
        ingredients: { 'cinderstop_potion': 1, 'sunshine_flower': 3, 'screaming_lotus': 2, 'wild_wine': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To create an enhanced thermal insulator via sequential synthesis.',
            ingredients: [
                'Reagent A: 1 unit, Base Thermal Insulator (Tier 1) (cinderstop_potion)',
                'Reagent B: 3 units, Helianthus Radiatus (sunshine_flower)',
                'Reagent C: 2 units, Lotus Vociferari (screaming_lotus)',
                'Catalyst: 1 unit, Fermented Vitis Vinifera Catalyst (wild_wine)'
            ],
            methodology: 'Reprocess the base Tier 1 potion with an increased concentration of the primary floral reagent, using the Lotus Vociferari to stabilize the now more volatile energy field.',
            outcome: 'Grants a 25% resistance to Fire-aspected energy for a duration of 10 turns.',
            addendum: 'Sequential synthesis, building upon a previous formulation, is a far more elegant and effective method than simply increasing the quantity of raw reagents. True alchemy is about refinement.'
        })
    },
    'brew_waterdam': {
        tier: 2,
        output: 'waterdam_potion',
        cost: 150,
        ingredients: { 'dampclear_potion': 1, 'sealotus_pad': 3, 'cinnamonwood_log': 2, 'wild_wine': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To enhance the hydrophobic and pressure-resistant properties of the base formula.',
            ingredients: [
                'Reagent A: 1 unit, Base Aquatic Insulator (Tier 1) (dampclear_potion)',
                'Reagent B: 3 units, Nymphaea Serena Folium (sealotus_pad)',
                'Reagent C: 2 units, Cinnamomum Lignum (cinnamonwood_log)',
                'Catalyst: 1 unit, Fermented Vitis Vinifera Catalyst (wild_wine)'
            ],
            methodology: 'The lignin composites from the Cinnamomum Lignum unexpectedly reinforce the hydrophobic matrix of the base potion when introduced during secondary catalysis.',
            outcome: 'Grants a 25% resistance to Water-aspected energy for a duration of 10 turns.',
            addendum: 'An interesting case of cross-property reinforcement. Nathalie\'s use of this reagent in savory dishes is, by her own admission, \'unconventional.\' I am beginning to see the logic.'
        })
    },
    'brew_gustshield': {
        tier: 2,
        output: 'gustshield_potion',
        cost: 150,
        ingredients: { 'windwail_potion': 1, 'sweet_dandelion': 3, 'koriandre_sprig': 2, 'wild_wine': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To create a more robust anti-kinetic field for wind resistance.',
            ingredients: [
                'Reagent A: 1 unit, Base Kinetic Insulator (Tier 1) (windwail_potion)',
                'Reagent B: 3 units, Taraxacum Dulcis (sweet_dandelion)',
                'Reagent C: 2 units, Coriandrum Herba (koriandre_sprig)',
                'Catalyst: 1 unit, Fermented Vitis Vinifera Catalyst (wild_wine)'
            ],
            methodology: 'The pungent oils of the Coriandrum Herba act as a surprisingly effective binding agent for the dispersed Taraxacum Dulcis particles.',
            outcome: 'Grants a 25% resistance to Wind-aspected energy for a duration of 10 turns.',
            addendum: 'Nathalie claims the aroma of Coriandrum Herba "sharpens the mind." My research indicates it primarily functions as an aromatic binding agent. I concede that her stir-fry is, nonetheless, quite effective.'
        })
    },
    'brew_quakestable': {
        tier: 2,
        output: 'quakestable_potion',
        cost: 150,
        ingredients: { 'rockshut_potion': 1, 'ground_tater': 3, 'jet_pepper': 2, 'wild_wine': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To increase the efficacy of the molecular densification agent.',
            ingredients: [
                'Reagent A: 1 unit, Base Seismic Insulator (Tier 1) (rockshut_potion)',
                'Reagent B: 3 units, Solanum Tuberosum Variant (ground_tater)',
                'Reagent C: 2 units, Capsicum Infernus (jet_pepper)',
                'Catalyst: 1 unit, Fermented Vitis Vinifera Catalyst (wild_wine)'
            ],
            methodology: 'The capsaicin from the Capsicum Infernus acts as a thermal catalyst, allowing for a denser compression of the tuber starch matrix.',
            outcome: 'Grants a 25% resistance to Earth-aspected energy for a duration of 10 turns.',
            addendum: 'A volatile procedure. Ensure adequate ventilation. The resulting aerosol is, in Nathalie\'s words, "a bit spicy." This is an understatement.'
        })
    },
    'brew_strikestop': {
        tier: 2,
        output: 'strikestop_potion',
        cost: 150,
        ingredients: { 'zapsipper_potion': 1, 'fulgurbloom': 3, 'brineflower_leaf': 2, 'wild_wine': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To improve the electrical grounding properties of the base formula.',
            ingredients: [
                'Reagent A: 1 unit, Base Electrical Insulator (Tier 1) (zapsipper_potion)',
                'Reagent B: 3 units, Fulgurbloom (fulgurbloom)',
                'Reagent C: 2 units, Folium Salis (brineflower_leaf)',
                'Catalyst: 1 unit, Fermented Vitis Vinifera Catalyst (wild_wine)'
            ],
            methodology: 'The high salinity of the Folium Salis increases the solution\'s conductivity, allowing for a more rapid and efficient dispersal of electrical energy.',
            outcome: 'Grants a 25% resistance to Lightning-aspected energy for a duration of 10 turns.',
            addendum: 'An elegant solution. Nathalie uses these same leaves for her \'Salty Seafood Stew.\' The principles of creating a balanced saline solution, it seems, are universal.'
        })
    },
    'brew_growthstall': {
        tier: 2,
        output: 'growthstall_potion',
        cost: 150,
        ingredients: { 'vinekill_potion': 1, 'orchidvine_fruit': 3, 'dragon_chili': 2, 'wild_wine': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To create a more potent counter-agent to aggressive flora.',
            ingredients: [
                'Reagent A: 1 unit, Base Phytic Insulator (Tier 1) (vinekill_potion)',
                'Reagent B: 3 units, Orchidaceae Fructus (orchidvine_fruit)',
                'Reagent C: 2 units, Capsicum Draconis (dragon_chili)',
                'Catalyst: 1 unit, Fermented Vitis Vinifera Catalyst (wild_wine)'
            ],
            methodology: 'The intense thermal energy of the Capsicum Draconis is used to break down the Orchidaceae Fructus into its most potent anti-chlorophyll alkaloids.',
            outcome: 'Grants a 25% resistance to Nature-aspected energy for a duration of 10 turns.',
            addendum: 'The resulting potion is intensely acrid. I have a profound respect for Nathalie\'s ability to render this same chili into something not only edible but, by her account, \'delightful.\''
        })
    },
    'brew_sundown': {
        tier: 2,
        output: 'sundown_potion',
        cost: 150,
        ingredients: { 'lightcloser_potion': 1, 'lantern_rose': 3, 'blackwheat': 2, 'wild_wine': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To enhance the photonic absorption capabilities of the base formula.',
            ingredients: [
                'Reagent A: 1 unit, Base Photonic Insulator (Tier 1) (lightcloser_potion)',
                'Reagent B: 3 units, Rosa Laterna (lantern_rose)',
                'Reagent C: 2 units, Triticum Ater (blackwheat)',
                'Catalyst: 1 unit, Fermented Vitis Vinifera Catalyst (wild_wine)'
            ],
            methodology: 'The carbon-rich composition of the Triticum Ater flour creates a superior light-absorbing medium for the polarized proteins of the Rosa Laterna.',
            outcome: 'Grants a 25% resistance to Light-aspected energy for a duration of 10 turns.',
            addendum: 'This formulation effectively weaponizes the properties Nathalie uses to bake a simple, if unusually dense, \'Fortifying Meat Pie.\' Fascinating.'
        })
    },
    'brew_sunrise': {
        tier: 2,
        output: 'sunrise_potion',
        cost: 150,
        ingredients: { 'lampside_potion': 1, 'blackleaf': 3, 'beetsnip_carrot': 2, 'wild_wine': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To improve the anti-entropic field of the base formula.',
            ingredients: [
                'Reagent A: 1 unit, Base Entropic Insulator (Tier 1) (lampside_potion)',
                'Reagent B: 3 units, Folium Tenebris (blackleaf)',
                'Reagent C: 2 units, Daucus Carota Extract (beetsnip_carrot)',
                'Catalyst: 1 unit, Fermented Vitis Vinifera Catalyst (wild_wine)'
            ],
            methodology: 'The beta-carotene in the Daucus Carota Extract acts as a stabilizing agent for the volatile light-absorbing pigments of the Folium Tenebris, creating a more durable effect.',
            outcome: 'Grants a 25% resistance to Void-aspected energy for a duration of 10 turns.',
            addendum: 'The simplicity of the carrot as a solution is remarkable. It appears Nathalie\'s \'Hunter\'s Lunch\' has applications beyond simple \'luck.\''
        })
    },

    // -------------------------------------------------------------------------
    // TIER 3 (Catalyst: Troll Blood — 40% Elemental Resistance)
    // -------------------------------------------------------------------------
    'brew_superior_health_potion_home': {
        tier: 3,
        output: 'superior_health_potion',
        cost: 100,
        ingredients: { 'horse_meat': 1, 'blood_peach': 1, 'troll_blood': 1, 'condensed_health_potion': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To create a regenerative elixir capable of mending wounds previously considered fatal.',
            ingredients: [
                'Reagent A: 1 unit, Equine Myocardium (Unicorn) (horse_meat)',
                'Reagent B: 1 unit, Sanguine Prunus Persica (blood_peach)',
                'Reagent C: 1 unit, Condensed Restorative Agent (condensed_health_potion)',
                'Catalyst: 1 unit, Troll-Sourced Coagulant Catalyst (troll_blood)'
            ],
            methodology: 'A complex process involving the infusion of the Troll-Sourced Catalyst\'s unique regenerative properties into the base organic materials. Requires precise temperature control.',
            outcome: 'Restores a substantial amount of health (100 HP), capable of stabilizing critical injuries.',
            addendum: 'The regenerative principles at work here are fascinating. Nathalie\'s culinary application, the \'Phoenix Down Roast,\' achieves a similar, though less concentrated, effect. Our collaborative potential in the field of bio-restorative consumables warrants further investigation.'
        })
    },
    'brew_superior_mana_potion_home': {
        tier: 3,
        output: 'superior_mana_potion',
        cost: 120,
        ingredients: { 'chimera_claw': 1, 'crystal_apple': 1, 'troll_blood': 1, 'condensed_mana_potion': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To synthesize a draught providing near-total restoration of a subject\'s arcane reserves.',
            ingredients: [
                'Reagent A: 1 unit, Chimera Unguis (chimera_claw)',
                'Reagent B: 1 unit, Crystalline Malus Domestica (crystal_apple)',
                'Reagent C: 1 unit, Condensed Arcane Restorative (condensed_mana_potion)',
                'Catalyst: 1 unit, Troll-Sourced Coagulant Catalyst (troll_blood)'
            ],
            methodology: 'The reality-warping properties of the Chimera Unguis are stabilized by the Crystalline Malus Domestica\'s ordered arcane matrix, creating a remarkably potent energy source.',
            outcome: 'Restores a vast amount of magical energy (150 MP).',
            addendum: 'The fact that most of these high-tier reagents are also key ingredients in Nathalie\'s desserts is a testament to the fine line between gastronomy and high alchemy.'
        })
    },
    'brew_blazeback': {
        tier: 3,
        output: 'blazeback_potion',
        cost: 400,
        ingredients: { 'hearthstall_potion': 1, 'sunshine_flower': 5, 'ice_cherry': 2, 'troll_blood': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To create the pinnacle of consumable thermal shielding through multi-stage infusion.',
            ingredients: [
                'Reagent A: 1 unit, Fortified Thermal Insulator (Tier 2) (hearthstall_potion)',
                'Reagent B: 5 units, Helianthus Radiatus (sunshine_flower)',
                'Reagent C: 2 units, Cryo-Prunus (ice_cherry)',
                'Catalyst: 1 unit, Troll-Sourced Coagulant Catalyst (troll_blood)'
            ],
            methodology: 'The final-stage refinement uses the Troll-Sourced Catalyst to fuse the endothermic properties of the Cryo-Prunus with the fortified thermal field of the base potion.',
            outcome: 'Grants a 40% resistance to Fire-aspected energy for 10 turns.',
            addendum: 'The paradoxical combination of extreme heat-absorbing and cold-emitting reagents creates a near-perfect thermal barrier. A triumph of alchemical engineering.'
        })
    },
    'brew_floodwall': {
        tier: 3,
        output: 'floodwall_potion',
        cost: 400,
        ingredients: { 'waterdam_potion': 1, 'sealotus_pad': 5, 'blood_peach': 2, 'troll_blood': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To create a potion that generates a microscopic, self-repairing pressure shield.',
            ingredients: [
                'Reagent A: 1 unit, Fortified Aquatic Insulator (Tier 2) (waterdam_potion)',
                'Reagent B: 5 units, Nymphaea Serena Folium (sealotus_pad)',
                'Reagent C: 2 units, Sanguine Prunus Persica (blood_peach)',
                'Catalyst: 1 unit, Troll-Sourced Coagulant Catalyst (troll_blood)'
            ],
            methodology: 'The life-giving properties of the Sanguine Prunus Persica, when catalyzed, grant the hydrophobic matrix a limited regenerative capacity.',
            outcome: 'Grants a 40% resistance to Water-aspected energy for 10 turns.',
            addendum: 'Nathalie\'s \'Nectar of the Soul\' utilizes this same peach for spiritual restoration. It appears its \'life-giving\' properties are quite literal and versatile.'
        })
    },
    'brew_stormsapper': {
        tier: 3,
        output: 'stormsapper_potion',
        cost: 400,
        ingredients: { 'gustshield_potion': 1, 'sweet_dandelion': 5, 'exploding_citrus': 2, 'troll_blood': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To create a solution that generates a personal field of high-density air, nullifying kinetic wind forces.',
            ingredients: [
                'Reagent A: 1 unit, Fortified Kinetic Insulator (Tier 2) (gustshield_potion)',
                'Reagent B: 5 units, Taraxacum Dulcis (sweet_dandelion)',
                'Reagent C: 2 units, Volatile Citrus (exploding_citrus)',
                'Catalyst: 1 unit, Troll-Sourced Coagulant Catalyst (troll_blood)'
            ],
            methodology: 'The volatile, expansive energy of the Volatile Citrus is harnessed to create a pressurized, stable field around the user.',
            outcome: 'Grants a 40% resistance to Wind-aspected energy for 10 turns.',
            addendum: 'Handling the primary reagent is, of course, hazardous. It is the same ingredient Nathalie once used in a celebratory tart, which resulted in a minor, but memorable, kitchen detonation.'
        })
    },
    'brew_fissurewalker': {
        tier: 3,
        output: 'fissurewalker_potion',
        cost: 400,
        ingredients: { 'quakestable_potion': 1, 'ground_tater': 5, 'ice_cherry': 2, 'troll_blood': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To formulate a draught that allows the user\'s body to temporarily absorb and disperse seismic shockwaves.',
            ingredients: [
                'Reagent A: 1 unit, Fortified Seismic Insulator (Tier 2) (quakestable_potion)',
                'Reagent B: 5 units, Solanum Tuberosum Variant (ground_tater)',
                'Reagent C: 2 units, Cryo-Prunus (ice_cherry)',
                'Catalyst: 1 unit, Troll-Sourced Coagulant Catalyst (troll_blood)'
            ],
            methodology: 'The endothermic properties of the Cryo-Prunus create a flexible, shock-absorbent molecular structure within the densified starch base.',
            outcome: 'Grants a 40% resistance to Earth-aspected energy for 10 turns.',
            addendum: 'The concept of using cold to resist tectonic force is counterintuitive but effective. Nathalie\'s \'Alacrity Sorbet\' uses the same cherry to \'accelerate.\' The applications of endothermic reagents are proving to be remarkably diverse.'
        })
    },
    'brew_thunderground': {
        tier: 3,
        output: 'thunderground_potion',
        cost: 400,
        ingredients: { 'strikestop_potion': 1, 'fulgurbloom': 5, 'crystal_apple': 2, 'troll_blood': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To create a perfect grounding agent that harmlessly channels extreme electrical voltages.',
            ingredients: [
                'Reagent A: 1 unit, Fortified Electrical Insulator (Tier 2) (strikestop_potion)',
                'Reagent B: 5 units, Fulgurbloom (fulgurbloom)',
                'Reagent C: 2 units, Crystalline Malus Domestica (crystal_apple)',
                'Catalyst: 1 unit, Troll-Sourced Coagulant Catalyst (troll_blood)'
            ],
            methodology: 'The ordered, non-conductive matrix of the Crystalline Malus Domestica creates perfect channels for the Fulgurbloom\'s grounding properties to operate within.',
            outcome: 'Grants a 40% resistance to Lightning-aspected energy for 10 turns.',
            addendum: 'A flawless synthesis. It is immensely satisfying to create a perfect system. Nathalie finds the resulting potion \'pretty,\' which I suppose is also a valid observation.'
        })
    },
    'brew_jungleward': {
        tier: 3,
        output: 'jungleward_potion',
        cost: 400,
        ingredients: { 'growthstall_potion': 1, 'orchidvine_fruit': 5, 'exploding_citrus': 2, 'troll_blood': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To create a broad-spectrum antitoxin effective against nearly all forms of magical flora.',
            ingredients: [
                'Reagent A: 1 unit, Fortified Phytic Insulator (Tier 2) (growthstall_potion)',
                'Reagent B: 5 units, Orchidaceae Fructus (orchidvine_fruit)',
                'Reagent C: 2 units, Volatile Citrus (exploding_citrus)',
                'Catalyst: 1 unit, Troll-Sourced Coagulant Catalyst (troll_blood)'
            ],
            methodology: 'The volatile energy of the citrus is used to forcibly break down the fruit\'s complex alkaloids into their base, universally effective components.',
            outcome: 'Grants a 40% resistance to Nature-aspected energy for 10 turns.',
            addendum: 'A rather brutish but effective method. Not my most elegant work, but the results are undeniable. A case of favoring force over finesse.'
        })
    },
    'brew_smitestopper': {
        tier: 3,
        output: 'smitestopper_potion',
        cost: 400,
        ingredients: { 'sundown_potion': 1, 'lantern_rose': 5, 'blood_peach': 2, 'troll_blood': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To synthesize a potion that creates a field of \'metaphysical darkness,\' causing photonic energy to decay on contact.',
            ingredients: [
                'Reagent A: 1 unit, Fortified Photonic Insulator (Tier 2) (sundown_potion)',
                'Reagent B: 5 units, Rosa Laterna (lantern_rose)',
                'Reagent C: 2 units, Sanguine Prunus Persica (blood_peach)',
                'Catalyst: 1 unit, Troll-Sourced Coagulant Catalyst (troll_blood)'
            ],
            methodology: 'The life-giving properties of the Sanguine Prunus Persica are inverted through catalysis, creating an energy-devouring field instead of an energy-emitting one.',
            outcome: 'Grants a 40% resistance to Light-aspected energy for 10 turns.',
            addendum: 'One of my more ethically ambiguous creations. To turn a life-giving agent into its opposite feels... philosophically questionable. It is, however, remarkably effective.'
        })
    },
    'brew_voidshield': {
        tier: 3,
        output: 'voidshield_potion',
        cost: 400,
        ingredients: { 'sunrise_potion': 1, 'blackleaf': 5, 'crystal_apple': 2, 'troll_blood': 1 },
        library_description: _formatAlchemyNotes({
            objective: 'To create the ultimate anti-entropic shield, reinforcing the user\'s existence against necrotic and void energies.',
            ingredients: [
                'Reagent A: 1 unit, Fortified Entropic Insulator (Tier 2) (sunrise_potion)',
                'Reagent B: 5 units, Folium Tenebris (blackleaf)',
                'Reagent C: 2 units, Crystalline Malus Domestica (crystal_apple)',
                'Catalyst: 1 unit, Troll-Sourced Coagulant Catalyst (troll_blood)'
            ],
            methodology: 'The Troll-Sourced Catalyst is used to imprint the stable, ordered lattice of the Crystalline Malus Domestica onto the potion\'s chaotic anti-entropic field, giving it a rigid and highly durable metaphysical structure.',
            outcome: 'Grants a 40% resistance to Void-aspected energy for 10 turns.',
            addendum: 'A far more elegant solution. The ordered matrix of the Crystalline Apple provides a perfect structural framework against entropic decay. It seems Nathalie\'s penchant for making tarts with these apples has inspired a breakthrough in metaphysical defense. Remarkable.'
        })
    },

    // -------------------------------------------------------------------------
    // TIER 1: NATHALIE'S HOMEMADE GREASE RECIPES
    // -------------------------------------------------------------------------
    'brew_fire_grease_home': {
        tier: 1,
        output: 'fire_grease',
        cost: 0,
        author: 'Nathalie',
        ingredients: { 'fire_essence': 1, 'slime_glob': 1, 'veggie': 1 },
        library_description: _formatNathalieGreaseNotes(
            'Kiky goes on about \'thermal insulation\' and \'pyric catalysts.\' Dreadfully complicated! I just find that mixing this lovely warm essence with a bit of slime and a simple herb makes a paste that\'s like a tiny, cozy campfire for your sword. It smells wonderful, and it makes things burn!'
        )
    },
    'brew_water_grease_home': {
        tier: 1,
        output: 'water_grease',
        cost: 0,
        author: 'Nathalie',
        ingredients: { 'water_essence': 1, 'slime_glob': 1, 'veggie': 1 },
        library_description: _formatNathalieGreaseNotes(
            'Kiky\'s water potions are always so complex, for \'hydrophobic properties.\' I just think this essence has a lovely, calming flow. It makes your weapon glide like a fish, and it\'s perfect for dousing those fiery tempers you run into!'
        )
    },
    'brew_earth_grease_home': {
        tier: 1,
        output: 'earth_grease',
        cost: 0,
        author: 'Nathalie',
        ingredients: { 'earth_essence': 1, 'slime_glob': 1, 'veggie': 1 },
        library_description: _formatNathalieGreaseNotes(
            'Kiky has all these theories about \'molecular densification.\' I just know that mashing in a bit of root vegetable or tater starch makes the essence stick, and it gives your weapon the satisfying *thud* of a heavy stone. Sturdy and reliable, just like a good stew.'
        )
    },
    'brew_wind_grease_home': {
        tier: 1,
        output: 'wind_grease',
        cost: 0,
        author: 'Nathalie',
        ingredients: { 'wind_essence': 1, 'slime_glob': 1, 'veggie': 1 },
        library_description: _formatNathalieGreaseNotes(
            'Kiky is always trying to \'stabilize the anti-kinetic field\' of these. Honestly! I just think a bit of fluffy dandelion or sweet grass helps the wind essence create a sharp little blade of air around your weapon. It feels light as a feather and cuts wonderfully!'
        )
    },
    'brew_lightning_grease_home': {
        tier: 1,
        output: 'lightning_grease',
        cost: 0,
        author: 'Nathalie',
        ingredients: { 'lightning_essence': 1, 'slime_glob': 1, 'veggie': 1 },
        library_description: _formatNathalieGreaseNotes(
            'Kiky is so worried about \'grounding\' these essences. I say, let them be wild! This grease crackles and pops right on the blade, and it gives your enemies a lovely, surprising *zap*. It always makes my hair stand on end a bit!'
        )
    },
    'brew_nature_grease_home': {
        tier: 1,
        output: 'nature_grease',
        cost: 0,
        author: 'Nathalie',
        ingredients: { 'nature_essence': 1, 'slime_glob': 1, 'veggie': 1 },
        library_description: _formatNathalieGreaseNotes(
            'Kiky uses this essence and all sorts of fruits to make antitoxins. I find it\'s just as easy to go the other way! This paste is like coating your blade in a thousand tiny, angry thorns. Very \'back to nature\'!'
        )
    },
    'brew_light_grease_home': {
        tier: 1,
        output: 'light_grease',
        cost: 0,
        author: 'Nathalie',
        ingredients: { 'light_essence': 1, 'slime_glob': 1, 'veggie': 1 },
        library_description: _formatNathalieGreaseNotes(
            'Kiky\'s potions refract the light, which is clever, but I think that\'s a waste of its beauty. This simple grease makes your weapon *shine*! It\'s lovely, and it seems to make the darkness recoil. Sometimes a little light is all you need.'
        )
    },
    'brew_void_grease_home': {
        tier: 1,
        output: 'void_grease',
        cost: 0,
        author: 'Nathalie',
        ingredients: { 'void_essence': 1, 'slime_glob': 1, 'veggie': 1 },
        library_description: _formatNathalieGreaseNotes(
            'Kiky\'s notes on this one are just a bunch of complicated diagrams about \'anti-entropic fields.\' It\'s a bit gloomy for my taste, but grinding it into this paste makes your weapon feel... hungry. It’s very strange, but Kiky assures me it\'s \'metaphysically sound.\' I\'ll take their word for it!'
        )
    }
};

// =============================================================================
// SECTION 4: HOME KITCHEN COOKING RECIPES (Tiers 1–3)
// =============================================================================

const COOKING_RECIPES = {
    // -------------------------------------------------------------------------
    // TIER 1: APPRENTICE'S PLATES (+10% Buffs / +1 Move / 10% Regen)
    // -------------------------------------------------------------------------
    'rabbit_roast': {
        name: 'Rabbit Roast',
        tier: 1,
        description: 'A whole roasted rabbit with root vegetables. A proper meal that strengthens your sword arm.',
        ingredients: { 'rabbit_meat': 1, 'veggie': 2 },
        effect: { type: 'buff', heal: 60, buffs: [{ stat: 'physical_damage', value: 1.10, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 1: Apprentice\'s Plates',
            ingredients: '1 portion of Rabbit Meat, 2 Vegetables of your choice.',
            method: 'A simple roast is best. Braise the rabbit low and slow with the vegetables until the meat is tender enough to pull apart with a fork.',
            note: '“My dear Kiky once tried to explain the \'Maillard reaction\' to me, going on about amino acids and reducing sugars. I told them it’s simpler than that: brown food tastes better. This is the first meal I ever made for them, and it’s still a favorite. It’s simple, honest, and puts some real fight back in your arms.”',
            result: 'A hearty meal that restores 60 HP and increases your physical damage by 10% for your next 3 encounters.'
        })
    },
    'humming_medley': {
        name: 'Humming Veggie Medley',
        tier: 1,
        description: 'A mix of strange, vibrating flora. The low hum seems to focus your thoughts on the arcane.',
        ingredients: { 'screaming_lotus': 1, 'veggie': 2 },
        effect: { type: 'buff', heal: 60, buffs: [{ stat: 'magical_damage', value: 1.10, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 1: Apprentice\'s Plates',
            ingredients: '1 Screaming Lotus, 2 Vegetables of your choice.',
            method: 'A quick chop and sauté in a hot pan with a bit of oil or butter is all this needs. The lotus will soften, and its hum will become a gentle background note.',
            note: '“Don\'t be put off by the humming; it\'s a sign that the lotus is fresh. Kiky says it’s a \'low-frequency resonance that aids synaptic focus.\' I just find it helps clear my head when I’m trying to remember a complex spell rotation. A perfect side dish for any aspiring mage.”',
            result: 'Restores 60 HP and boosts your magical damage by 10% for 3 encounters.'
        })
    },
    'fortifying_meat_pie': {
        name: 'Fortifying Meat Pie',
        tier: 1,
        description: 'A simple pie with a dark wheat crust. Hearty, filling, and makes you feel tougher than you are.',
        ingredients: { 'blackwheat': 1, 'meat': 1, 'veggie': 1 },
        effect: { type: 'buff', heal: 50, buffs: [{ stat: 'max_hp', value: 1.10, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 1: Apprentice\'s Plates',
            ingredients: '1 portion of Blackwheat, 1 portion of Meat, 1 Vegetable.',
            method: 'Create a simple, firm dough with the blackwheat flour. Fill with your pre-cooked meat and vegetables, seal it up, and bake until the crust is a deep, golden brown.',
            note: '“There’s nothing more comforting than a warm meat pie after a long journey. The blackwheat crust is wonderfully dense—Kiky calls it a \'high-density carbohydrate matrix.\' I call it sturdy. It makes you feel tougher just by looking at it.”',
            result: 'A filling pie that restores 50 HP and increases your Max HP by 10% for 3 encounters.'
        })
    },
    'spiced_root_stew': {
        name: 'Spiced Root Stew',
        tier: 1,
        description: 'A stew thickened with fragrant bark, giving it a peculiar energy that expands the mind.',
        ingredients: { 'cinnamonwood_log': 1, 'veggie': 2 },
        effect: { type: 'buff', heal: 50, buffs: [{ stat: 'max_mp', value: 1.10, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 1: Apprentice\'s Plates',
            ingredients: '1 Cinnamonwood Log, 2 Vegetables of your choice.',
            method: 'Let the cinnamonwood log simmer in your stew broth for at least an hour to infuse it with its warm, fragrant energy before adding the vegetables.',
            note: '“Kiky uses cinnamonwood for their more… volatile alchemical formulas. I prefer to use it for this. The aroma fills the whole house and the stew itself seems to expand your spirit, making you feel full of magical potential.”',
            result: 'A fragrant stew that restores 50 HP and increases your Max MP by 10% for 3 encounters.'
        })
    },
    'hunters_lunch': {
        name: 'Hunter\'s Lunch',
        tier: 1,
        description: 'A packed lunch favored by those with sharp eyes. They swear it helps them spot treasure.',
        ingredients: { 'beetsnip_carrot': 1, 'meat': 1, 'veggie': 1 },
        effect: { type: 'buff', heal: 40, buffs: [{ stat: 'loot_chance', value: 1.10, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 1: Apprentice\'s Plates',
            ingredients: '1 Beetsnip Carrot, 1 portion of Meat, 1 Vegetable.',
            method: 'This is best served as a cold packed lunch. Simply cook the components ahead of time and wrap them for the road. No fuss, no muss.',
            note: '“An old tracker’s secret. There’s something about the beetsnip carrot that sharpens the eyes. Kiky says it’s rich in a compound that enhances retinal perception. I just know it helps you spot things others miss—like that glint of gold in the mud.”',
            result: 'A practical meal that restores 40 HP and increases your chance of finding loot by 10% for 3 encounters.'
        })
    },
    'travelers_skewer': {
        name: 'Traveler\'s Skewer',
        tier: 1,
        description: 'The perfect combination of lean meat and sweet veg for a long journey. Puts a spring in your step.',
        ingredients: { 'rabbit_meat': 1, 'beetsnip_carrot': 1, 'veggie': 1 },
        effect: { type: 'buff', heal: 40, buffs: [{ stat: 'movement_speed', value: 1, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 1: Apprentice\'s Plates',
            ingredients: '1 portion of Rabbit Meat, 1 Beetsnip Carrot, 1 Vegetable of your choice.',
            method: 'Cube the meat and vegetables, skewer them, and grill over an open flame until you get a nice char. Simple, fast, and perfect for a campfire.',
            note: '“The perfect meal for a long march. Kiky would call it \'efficient nutrient delivery for sustained locomotion.\' I call it meat-and-veg-on-a-stick. It’s light, easy to eat, and really puts a spring in your step.”',
            result: 'A convenient meal that restores 40 HP and increases your movement speed by 1 tile for 3 encounters.'
        })
    },
    'sages_loaf': {
        name: 'Sage\'s Loaf',
        tier: 1,
        description: 'A dense, spiced bread that provides mental clarity, helping you learn from your mistakes.',
        ingredients: { 'blackwheat': 1, 'cinnamonwood_log': 1, 'meat': 1 },
        effect: { type: 'buff', heal: 30, buffs: [{ stat: 'xp_gain', value: 1.10, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 1: Apprentice\'s Plates',
            ingredients: '1 portion of Blackwheat, 1 Cinnamonwood Log, 1 portion of Meat.',
            method: 'This is a heavy, dense bread that requires a good bit of kneading. Grate the cinnamonwood into the flour before you add the cooked meat. Bake in a camp oven for that perfect rustic crust.',
            note: '“This bread is dense enough to be a blunt weapon, but it\'s packed with things that are good for the mind. Kiky brings me the ingredients and says it \'enhances neural plasticity.\' It\'s my go-to meal when I\'m trying to master a new skill.”',
            result: 'A hearty bread that restores 30 HP and increases all your XP gains by 10% for 3 encounters.'
        })
    },
    'hearty_grain_stew': {
        name: 'Hearty Grain Stew',
        tier: 1,
        description: 'The ultimate restorative meal for a weary adventurer, combining meat and grain for maximum effect.',
        ingredients: { 'rabbit_meat': 1, 'blackwheat': 1, 'veggie': 1 },
        effect: { type: 'buff', heal: 80, buffs: [{ stat: 'hp_regen_percent', value: 0.10, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 1: Apprentice\'s Plates',
            ingredients: '1 portion of Rabbit Meat, 1 portion of Blackwheat, 1 Vegetable of your choice.',
            method: 'Simmer all ingredients together in a pot for a long time. The longer it cooks, the thicker and more savory it gets.',
            note: '“There\'s nothing like it after a long day of getting knocked around. A proper, thick stew that warms you from the inside out and knits you back together. It\'s like a hug in a bowl, if a hug could also heal gaping axe wounds.”',
            result: 'A profoundly restorative meal. Heals for 80 HP and regenerates 10% of your Max HP for 3 encounters.'
        })
    },
    'clarifying_broth': {
        name: 'Clarifying Broth',
        tier: 1,
        description: 'A peculiar broth that hums softly. It clears the mind and refills your arcane wellspring.',
        ingredients: { 'beetsnip_carrot': 1, 'screaming_lotus': 1, 'veggie': 1 },
        effect: { type: 'buff', heal: 70, buffs: [{ stat: 'mp_regen_percent', value: 0.10, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 1: Apprentice\'s Plates',
            ingredients: '1 Beetsnip Carrot, 1 Screaming Lotus, 1 Vegetable of your choice.',
            method: 'A gentle simmer is all that\'s needed to draw out the properties of the lotus. Strain the broth before serving it warm.',
            note: '“A light, simple broth for when your head is fuzzy from one too many void spells. Kiky says it\'s because the active compounds \'neutralize residual chaotic energies.\' I just know it works when you need to focus.”',
            result: 'A clear broth that restores 70 HP and regenerates 10% of your Max MP for 3 encounters.'
        })
    },

    // -------------------------------------------------------------------------
    // TIER 2: JOURNEYMAN'S BISTRO (+20% Buffs / +2 Move / 15–20% Regen)
    // -------------------------------------------------------------------------
    'spiced_wolf_steak': {
        name: 'Spiced Wolf Steak',
        tier: 2,
        description: 'Tough meat from a dire wolf, tenderized and seasoned to bring out its primal power.',
        ingredients: { 'wolf_meat': 1, 'veggie': 1, 'seasoning': 1 },
        effect: { type: 'buff', heal: 50, buffs: [{ stat: 'physical_damage', value: 1.20, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 2: Journeyman\'s Bistro',
            ingredients: '1 portion of Wolf Meat, 1 Vegetable of your choice, 1 Seasoning of your choice.',
            method: 'Dire wolf meat is tough, so you have to pound it with a mallet for a good while. Once tenderized, sear it hot and fast with your favorite spices.',
            note: '“Kiky once developed a fantastic \'enzymatic hydrolysis solution\' to tenderize this meat. I told them a hammer works just fine. When you season it right, this steak brings out a primal strength you didn’t know you had.”',
            result: 'A tough but rewarding meal. Restores 50 HP and increases physical damage by 20% for 3 encounters.'
        })
    },
    'arcane_fruit_tart': {
        name: 'Arcane Fruit Tart',
        tier: 2,
        description: 'A sweet tart made from exotic orchidvine fruit, baked to enhance its innate magical properties.',
        ingredients: { 'orchidvine_fruit': 1, 'veggie': 1, 'seasoning': 1 },
        effect: { type: 'buff', heal: 50, buffs: [{ stat: 'magical_damage', value: 1.20, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 2: Journeyman\'s Bistro',
            ingredients: '1 Orchidvine Fruit, 1 Vegetable of your choice, 1 Seasoning of your choice.',
            method: 'Create a simple pastry shell and fill it with the chopped orchidvine fruit. A little sugar or honey helps. Bake until the crust is golden.',
            note: '“Kiky gets so excited when I bring home an Orchidvine Fruit, going on about its \'complex mana-rich molecular structure.\' I just think it makes a lovely, sweet tart that helps a mage feel their best after a long day of study.”',
            result: 'A magical dessert that restores 50 HP and boosts magical damage by 20% for 3 encounters.'
        })
    },
    'loaded_tater': {
        name: 'Loaded Tater',
        tier: 2,
        description: 'A massive ground tater, baked and loaded with meat and spices. You feel twice as durable after eating it.',
        ingredients: { 'ground_tater': 1, 'meat': 1, 'seasoning': 1 },
        effect: { type: 'buff', heal: 40, buffs: [{ stat: 'max_hp', value: 1.20, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 2: Journeyman\'s Bistro',
            ingredients: '1 Ground Tater, 1 portion of Meat, 1 Seasoning of your choice.',
            method: 'Bake the ground tater until it\'s fluffy inside. Split it open and stuff it with as much cooked meat and spices as it can hold.',
            note: '“Find the biggest tater you can for this one. It\'ll sit in your stomach like a rock—a very comforting, life-extending rock that makes you feel twice as durable as you really are.”',
            result: 'The ultimate comfort food. Restores 40 HP and increases your Max HP by 20% for 3 encounters.'
        })
    },
    'calming_tea_ceremony': {
        name: 'Calming Tea Ceremony',
        tier: 2,
        description: 'A carefully prepared tea using serene lily pads. Drinking it expands your spiritual capacity.',
        ingredients: { 'sealotus_pad': 1, 'veggie': 1, 'seasoning': 1 },
        effect: { type: 'buff', heal: 40, buffs: [{ stat: 'max_mp', value: 1.20, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 2: Journeyman\'s Bistro',
            ingredients: '1 Sealotus Pad, 1 Vegetable of your choice, 1 Seasoning of your choice.',
            method: 'This is more about the ritual than the recipe. Gently steep the lily pad in hot, but not boiling, water. Serve in a small cup and drink slowly.',
            note: '“Sometimes, the quiet moments are the most important. This tea is a ritual Kiky and I share to clear our heads. It expands your spiritual capacity, making you feel more connected to the world\'s magic.”',
            result: 'A meditative brew that restores 40 HP and increases your Max MP by 20% for 3 encounters.'
        })
    },
    'lucky_greens_salad': {
        name: 'Lucky Greens Salad',
        tier: 2,
        description: 'A salad made from dandelions—a symbol of luck—and other savory bits. You just feel luckier.',
        ingredients: { 'sweet_dandelion': 1, 'meat': 1, 'seasoning': 1 },
        effect: { type: 'buff', heal: 30, buffs: [{ stat: 'loot_chance', value: 1.20, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 2: Journeyman\'s Bistro',
            ingredients: '1 Sweet Dandelion, 1 portion of Meat, 1 Seasoning of your choice.',
            method: 'A simple salad. Toss the fresh dandelion greens with some cooked, chilled meat and a sharp vinaigrette.',
            note: '“Dandelions are a symbol of luck, you know. Kiky scoffs at superstition, but even they can\'t deny that things just seem to go better after I serve this salad. Coincidence? I think not.”',
            result: 'A fortunate dish. Restores 30 HP and increases your chance of finding loot by 20% for 3 encounters.'
        })
    },
    'fiery_meat_platter': {
        name: 'Fiery Meat Platter',
        tier: 2,
        description: 'An assortment of meats, all coated in a searing jet pepper sauce. It\'ll make you run for your life.',
        ingredients: { 'jet_pepper': 1, 'meat': 2, 'veggie': 1 },
        effect: { type: 'buff', heal: 30, buffs: [{ stat: 'movement_speed', value: 2, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 2: Journeyman\'s Bistro',
            ingredients: '1 Jet Pepper, 2 portions of Meat, 1 Vegetable of your choice.',
            method: 'Create a searing sauce with the jet pepper and coat your cooked meats in it. Serve with a side of cooling vegetables.',
            note: '“The heat from a jet pepper is no joke. Kiky says it triggers a \'fight-or-flight response.\' I say it makes you want to run for your life, in a good way! Puts some serious speed in your boots.”',
            result: 'A spicy challenge. Restores 30 HP and increases your movement speed by 2 tiles for 3 encounters.'
        })
    },
    'focusing_stir_fry': {
        name: 'Focusing Stir-fry',
        tier: 2,
        description: 'A pungent, aromatic stir-fry that sharpens the mind to a razor\'s edge, making every action a lesson.',
        ingredients: { 'koriandre_sprig': 1, 'meat': 1, 'veggie': 2 },
        effect: { type: 'buff', heal: 20, buffs: [{ stat: 'xp_gain', value: 1.20, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 2: Journeyman\'s Bistro',
            ingredients: '1 Koriandre Sprig, 1 portion of Meat, 2 Vegetables of your choice.',
            method: 'A very hot pan and a quick toss is all you need. Add the fragrant koriandre at the very end to preserve its aroma.',
            note: '“The pungent aroma of koriandre clears the sinuses and the mind. Kiky says it \'stimulates the prefrontal cortex.\' I find it just makes it easier to pay attention, which is invaluable when you\'re trying to learn from your mistakes in a fight.”',
            result: 'A sharp and aromatic meal. Restores 20 HP and increases your XP gains by 20% for 3 encounters.'
        })
    },
    'restorative_bird_soup': {
        name: 'Restorative Bird Soup',
        tier: 2,
        description: 'The ultimate comfort food. This chicken soup is renowned for its ability to mend wounds and lift the spirits.',
        ingredients: { 'chicken_meat': 1, 'veggie': 2, 'seasoning': 1 },
        effect: { type: 'buff', heal: 70, buffs: [{ stat: 'hp_regen_percent', value: 0.15, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 2: Journeyman\'s Bistro',
            ingredients: '1 portion of Chicken Meat, 2 Vegetables of your choice, 1 Seasoning of your choice.',
            method: 'Simmer the cockatrice meat for a very long time to create a rich, golden broth. Add finely chopped vegetables.',
            note: '“This is my masterpiece for when Kiky\'s been cooped up in the lab for too long and forgets to eat. It\'s comfort in a bowl that can mend wounds and lift even the most scientifically-minded spirits.”',
            result: 'A true cure-all. Heals for 70 HP and regenerates 15% of your Max HP for 3 encounters.'
        })
    },
    'salty_seafood_stew': {
        name: 'Salty Seafood Stew',
        tier: 2,
        description: 'A stew made with brineflower leaves that tastes of the sea, restoring the flow of your inner energies.',
        ingredients: { 'brineflower_leaf': 1, 'meat': 1, 'veggie': 2 },
        effect: { type: 'buff', heal: 60, buffs: [{ stat: 'mp_regen_percent', value: 0.20, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 2: Journeyman\'s Bistro',
            ingredients: '1 Brineflower Leaf, 1 portion of Meat, 2 Vegetables of your choice.',
            method: 'The brineflower leaf is salty enough on its own, so be careful with other seasonings. Simmer it with the meat and vegetables for a taste of the sea.',
            note: '“This stew restores your inner flow, washing away fatigue and refilling your arcane wellspring. It\'s a favorite of Kiky\'s after they\'ve spent all their magic on a particularly complex experiment.”',
            result: 'A taste of the ocean. Restores 60 HP and regenerates 20% of your Max MP for 3 encounters.'
        })
    },

    // -------------------------------------------------------------------------
    // TIER 3: MASTER CHEF'S CREATIONS (+30% Buffs / +3 Move / 20–30% Regen)
    // -------------------------------------------------------------------------
    'steak_of_divine_power': {
        name: 'Steak of Divine Power',
        tier: 3,
        description: 'A fillet of unicorn meat, its natural magic channeled into a meal that grants immense physical might.',
        ingredients: { 'horse_meat': 1, 'veggie': 2, 'seasoning': 1 },
        effect: { type: 'buff', heal: 40, buffs: [{ stat: 'physical_damage', value: 1.30, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 3: Master Chef\'s Creations',
            ingredients: '1 portion of Horse Meat, 2 Vegetables of your choice, 1 Seasoning of your choice.',
            method: 'You must cook unicorn meat with respect. A simple, perfect sear in a hot pan is all it needs. Do not overcook it.',
            note: '“Kiky has a twenty-page paper on the \'bio-celestial energy\' inherent in unicorn tissue. I have a simpler take: eating this steak makes you strong enough to punch a mountain in half. It is a meal for heroes.”',
            result: 'A truly magical meal. Restores 40 HP and increases physical damage by 30% for 3 encounters.'
        })
    },
    'crystalline_energy_tart': {
        name: 'Crystalline Energy Tart',
        tier: 3,
        description: 'A beautiful tart whose crystalline apple filling hums with raw magical power.',
        ingredients: { 'crystal_apple': 1, 'veggie': 2, 'seasoning': 1 },
        effect: { type: 'buff', heal: 40, buffs: [{ stat: 'magical_damage', value: 1.30, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 3: Master Chef\'s Creations',
            ingredients: '1 Crystal Apple, 2 Vegetables of your choice, 1 Seasoning of your choice.',
            method: 'The challenge is to bake the tart without dissolving the apple\'s delicate crystalline structure. A low, gentle heat is key.',
            note: '“This tart is almost too beautiful to eat. Kiky helped me perfect the baking process to preserve what they call the apple\'s \'arcane matrix.\' The result is a dessert that makes any spellcaster feel like an archmage.”',
            result: 'A work of art. Restores 40 HP and boosts magical damage by 30% for 3 encounters.'
        })
    },
    'livyatans_grand_steak': {
        name: 'Livyatan\'s Grand Steak',
        tier: 3,
        description: 'A steak from a beast that exists between dimensions. Eating it grants you a sliver of its colossal vitality.',
        ingredients: { 'whale_meat': 1, 'veggie': 1, 'seasoning': 2 },
        effect: { type: 'buff', heal: 30, buffs: [{ stat: 'max_hp', value: 1.30, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 3: Master Chef\'s Creations',
            ingredients: '1 portion of Whale Meat, 1 Vegetable of your choice, 2 Seasonings of your choice.',
            method: 'It takes three days to cook a steak this big, and you\'ll need a crane to flip it. It\'s a project, but the result is a meal infused with the vitality of a beast that exists between dimensions.',
            note: '“Kiky spent a month just analyzing the properties of this meat. My discovery was simpler: it tastes incredible, and it makes you feel as vast and immortal as the beast it came from.”',
            result: 'A colossal meal for a colossal hero. Restores 30 HP and increases your Max HP by 30% for 3 encounters.'
        })
    },
    'nectar_of_the_soul': {
        name: 'Nectar of the Soul',
        tier: 3,
        description: 'A dessert made from a blood peach, which vastly deepens the user\'s spiritual reservoir.',
        ingredients: { 'blood_peach': 1, 'veggie': 1, 'seasoning': 2 },
        effect: { type: 'buff', heal: 30, buffs: [{ stat: 'max_mp', value: 1.30, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 3: Master Chef\'s Creations',
            ingredients: '1 Blood Peach, 1 Vegetable of your choice, 2 Seasonings of your choice.',
            method: 'Best served fresh, with a light dusting of spice to complement its deep, rich flavor. To cook it is to waste its perfection.',
            note: '“This dessert, made from a single, perfect blood peach, deepens your spiritual reservoir in a way that\'s hard to describe. It\'s the kind of clarity that mages spend their whole lives seeking, found in one perfect piece of fruit.”',
            result: 'The food of the gods. Restores 30 HP and increases your Max MP by 30% for 3 encounters.'
        })
    },
    'feast_of_fortune': {
        name: 'Feast of Fortune',
        tier: 3,
        description: 'A grand platter centered around the jewel-like corn of the Maizemother, said to attract immense fortune.',
        ingredients: { 'maizemother_cob': 1, 'meat': 1, 'veggie': 1, 'seasoning': 1 },
        effect: { type: 'buff', heal: 20, buffs: [{ stat: 'loot_chance', value: 1.30, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 3: Master Chef\'s Creations',
            ingredients: '1 Maizemother Cob, 1 portion of Meat, 1 Vegetable of your choice, 1 Seasoning of your choice.',
            method: 'This is a grand platter. The Maizemother cob, with its jewel-like kernels, should be the centerpiece, surrounded by the finest roasted meats and vegetables.',
            note: '“They say the Maizemother only grows where fortune has pooled. Kiky calls this \'statistically improbable,\' but I say eating this meal is like inviting that good luck into your own life. You\'ll be amazed what treasures you find.”',
            result: 'A bountiful feast. Restores 20 HP and increases your chance of finding loot by 30% for 3 encounters.'
        })
    },
    'alacrity_sorbet': {
        name: 'Alacrity Sorbet',
        tier: 3,
        description: 'A perpetually cold sorbet that infuses your muscles with an unnatural, chilling speed.',
        ingredients: { 'ice_cherry': 1, 'veggie': 1, 'meat': 1, 'seasoning': 1 },
        effect: { type: 'buff', heal: 20, buffs: [{ stat: 'movement_speed', value: 3, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 3: Master Chef\'s Creations',
            ingredients: '1 Ice Cherry, 1 Vegetable of your choice, 1 portion of Meat, 1 Seasoning of your choice.',
            method: 'The cherries must be crushed and churned quickly before their innate coldness is lost. It\'s a race against time.',
            note: '“A perpetually cold sorbet that infuses your muscles with an unnatural, chilling speed. Kiky calls it a \'temporary nervous system accelerant.\' I say it makes you fast enough to dodge raindrops, or at least a very slow sword.”',
            result: 'A chillingly effective dessert. Restores 20 HP and increases your movement speed by 3 tiles for 3 encounters.'
        })
    },
    'mindfire_curry': {
        name: 'Mindfire Curry',
        tier: 3,
        description: 'A curry so impossibly hot it burns away all unnecessary thoughts, leaving only pure, instinctual learning.',
        ingredients: { 'dragon_chili': 1, 'meat': 2, 'veggie': 2 },
        effect: { type: 'buff', heal: 10, buffs: [{ stat: 'xp_gain', value: 1.30, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 3: Master Chef\'s Creations',
            ingredients: '1 Dragon Chili, 2 portions of Meat, 2 Vegetables of your choice.',
            method: 'This curry should be simmered until the pot itself seems to glow with heat. Not for the faint of heart.',
            note: '“This isn\'t food; it\'s a crucible. The dragon chili will burn away everything—your regrets, your fears, your ability to feel your own tongue. All that\'s left is a state of pure, instinctual learning.”',
            result: 'A trial by fire. Restores 10 HP and increases your XP gains by 30% for 3 encounters.'
        })
    },
    'phoenix_down_roast': {
        name: 'Phoenix Down Roast',
        tier: 3,
        description: 'A legendary combination of magical meat and life-giving fruit, this meal can bring one back from the brink.',
        ingredients: { 'horse_meat': 1, 'blood_peach': 1, 'veggie': 2, 'seasoning': 1 },
        effect: { type: 'buff', heal: 50, buffs: [{ stat: 'hp_regen_percent', value: 0.20, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 3: Master Chef\'s Creations',
            ingredients: '1 portion of Horse Meat, 1 Blood Peach, 2 Vegetables of your choice, 1 Seasoning of your choice.',
            method: 'A slow roast, with the meat constantly basted in the juices of the blood peach. A legendary combination of magical meat and life-giving fruit.',
            note: '“Kiky and I worked on this one together—my cooking, their alchemical knowledge of how these ingredients interact. The result is a meal that can truly bring an adventurer back from the brink of death. I’m very proud of this one.”',
            result: 'The ultimate revival meal. Heals for 50 HP and regenerates a massive 20% of your Max HP for 3 encounters.'
        })
    },
    'abyssal_ambrosia': {
        name: 'Abyssal Ambrosia',
        tier: 3,
        description: 'The essence of a dimensional beast and a crystal apple, blended into a food that restores the deepest wells of magic.',
        ingredients: { 'whale_meat': 1, 'crystal_apple': 1, 'veggie': 2, 'seasoning': 1 },
        effect: { type: 'buff', heal: 40, buffs: [{ stat: 'mp_regen_percent', value: 0.30, duration: 3 }] },
        library_description: _formatCookbookEntry({
            tierTitle: 'Tier 3: Master Chef\'s Creations',
            ingredients: '1 portion of Whale Meat, 1 Crystal Apple, 2 Vegetables of your choice, 1 Seasoning of your choice.',
            method: 'The dimensional meat must be rendered down into a broth, in which the crystal apple is gently poached. This blends the essence of a dimensional beast and a crystal apple into a food that restores the deepest wells of magic.',
            note: '“This was another collaboration. Kiky was fascinated by the idea of combining two such potent magical ingredients. The result is a dish that tastes like the cosmos itself, granting a momentary connection to the raw source of all arcane power.”',
            result: 'Food for an archmage. Restores 40 HP and regenerates an incredible 30% of your Max MP for 3 encounters.'
        })
    }
};

// Preserve canonical display order for Library & Kitchen menus
const COOKING_RECIPES_ORDER = Object.keys(COOKING_RECIPES);
const ALCHEMY_RECIPES_ORDER = Object.keys(ALCHEMY_RECIPES);