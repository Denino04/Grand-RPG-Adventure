// Items.js
// Master registry for all non-equipment items (recipes, potions, combat
// consumables, ingredients, essences, key items, seeds) and seed growth data.

// =============================================================================
// SECTION 1: RECIPES (Cooking & Alchemy Scrolls)
// =============================================================================

const RECIPES = {
    // --- Cooking Recipes (Alphabetical) ---
    'recipe_abyssal_ambrosia': { name: 'Recipe: Abyssal Ambrosia', type: 'recipe', price: 2000, rarity: 'Rare', description: 'A recipe that restores the deepest wells of magic.', recipeType: 'cooking', recipeKey: 'abyssal_ambrosia' },
    'recipe_alacrity_sorbet': { name: 'Recipe: Alacrity Sorbet', type: 'recipe', price: 1500, rarity: 'Rare', description: 'A recipe for a sorbet that infuses unnatural speed.', recipeType: 'cooking', recipeKey: 'alacrity_sorbet' },
    'recipe_arcane_fruit_tart': { name: 'Recipe: Arcane Fruit Tart', type: 'recipe', price: 300, rarity: 'Uncommon', description: 'A recipe for a tart that enhances magical properties.', recipeType: 'cooking', recipeKey: 'arcane_fruit_tart' },
    'recipe_calming_tea_ceremony': { name: 'Recipe: Calming Tea Ceremony', type: 'recipe', price: 350, rarity: 'Uncommon', description: 'A recipe for a tea that expands spiritual capacity.', recipeType: 'cooking', recipeKey: 'calming_tea_ceremony' },
    'recipe_clarifying_broth': { name: 'Recipe: Clarifying Broth', type: 'recipe', price: 200, rarity: 'Common', description: 'A recipe for a broth that refills arcane energy.', recipeType: 'cooking', recipeKey: 'clarifying_broth' },
    'recipe_crystalline_energy_tart': { name: 'Recipe: Crystalline Energy Tart', type: 'recipe', price: 1000, rarity: 'Rare', description: 'A recipe for a tart humming with raw power.', recipeType: 'cooking', recipeKey: 'crystalline_energy_tart' },
    'recipe_feast_of_fortune': { name: 'Recipe: Feast of Fortune', type: 'recipe', price: 1500, rarity: 'Rare', description: 'A recipe for a platter that attracts immense fortune.', recipeType: 'cooking', recipeKey: 'feast_of_fortune' },
    'recipe_fiery_meat_platter': { name: 'Recipe: Fiery Meat Platter', type: 'recipe', price: 400, rarity: 'Uncommon', description: 'A recipe for a platter that makes you want to run.', recipeType: 'cooking', recipeKey: 'fiery_meat_platter' },
    'recipe_focusing_stir_fry': { name: 'Recipe: Focusing Stir-fry', type: 'recipe', price: 500, rarity: 'Uncommon', description: 'A recipe for a stir-fry that sharpens the mind.', recipeType: 'cooking', recipeKey: 'focusing_stir_fry' },
    'recipe_fortifying_meat_pie': { name: 'Recipe: Fortifying Meat Pie', type: 'recipe', price: 120, rarity: 'Common', description: 'A recipe for a pie that makes you feel tougher.', recipeType: 'cooking', recipeKey: 'fortifying_meat_pie' },
    'recipe_hearty_grain_stew': { name: 'Recipe: Hearty Grain Stew', type: 'recipe', price: 200, rarity: 'Common', description: 'A recipe for a powerfully restorative stew.', recipeType: 'cooking', recipeKey: 'hearty_grain_stew' },
    'recipe_humming_medley': { name: 'Recipe: Humming Veggie Medley', type: 'recipe', price: 100, rarity: 'Common', description: 'A recipe for a strange, magically-inclined dish.', recipeType: 'cooking', recipeKey: 'humming_medley' },
    'recipe_hunters_lunch': { name: 'Recipe: Hunter\'s Lunch', type: 'recipe', price: 150, rarity: 'Common', description: 'A recipe for a meal that sharpens the eyes.', recipeType: 'cooking', recipeKey: 'hunters_lunch' },
    'recipe_livyatans_grand_steak': { name: 'Recipe: Livyatan\'s Grand Steak', type: 'recipe', price: 1200, rarity: 'Rare', description: 'A recipe for a meal granting colossal vitality.', recipeType: 'cooking', recipeKey: 'livyatans_grand_steak' },
    'recipe_loaded_tater': { name: 'Recipe: Loaded Tater', type: 'recipe', price: 350, rarity: 'Uncommon', description: 'A recipe for a massive, durable meal.', recipeType: 'cooking', recipeKey: 'loaded_tater' },
    'recipe_lucky_greens_salad': { name: 'Recipe: Lucky Greens Salad', type: 'recipe', price: 400, rarity: 'Uncommon', description: 'A recipe for a salad that just feels lucky.', recipeType: 'cooking', recipeKey: 'lucky_greens_salad' },
    'recipe_mindfire_curry': { name: 'Recipe: Mindfire Curry', type: 'recipe', price: 2000, rarity: 'Rare', description: 'A recipe for a curry that enhances learning.', recipeType: 'cooking', recipeKey: 'mindfire_curry' },
    'recipe_nectar_of_the_soul': { name: 'Recipe: Nectar of the Soul', type: 'recipe', price: 1200, rarity: 'Rare', description: 'A recipe that deepens the spiritual reservoir.', recipeType: 'cooking', recipeKey: 'nectar_of_the_soul' },
    'recipe_phoenix_down_roast': { name: 'Recipe: Phoenix Down Roast', type: 'recipe', price: 2000, rarity: 'Rare', description: 'A recipe for a meal that can bring one back from the brink.', recipeType: 'cooking', recipeKey: 'phoenix_down_roast' },
    'recipe_rabbit_roast': { name: 'Recipe: Rabbit Roast', type: 'recipe', price: 100, rarity: 'Common', description: 'A recipe for a simple but effective meal.', recipeType: 'cooking', recipeKey: 'rabbit_roast' },
    'recipe_restorative_bird_soup': { name: 'Recipe: Restorative Bird Soup', type: 'recipe', price: 500, rarity: 'Uncommon', description: 'A recipe for the ultimate comfort food.', recipeType: 'cooking', recipeKey: 'restorative_bird_soup' },
    'recipe_sages_loaf': { name: 'Recipe: Sage\'s Loaf', type: 'recipe', price: 200, rarity: 'Common', description: 'A recipe for bread that enhances learning.', recipeType: 'cooking', recipeKey: 'sages_loaf' },
    'recipe_salty_seafood_stew': { name: 'Recipe: Salty Seafood Stew', type: 'recipe', price: 500, rarity: 'Uncommon', description: 'A recipe for a stew that tastes of the sea.', recipeType: 'cooking', recipeKey: 'salty_seafood_stew' },
    'recipe_spiced_root_stew': { name: 'Recipe: Spiced Root Stew', type: 'recipe', price: 120, rarity: 'Common', description: 'A recipe for a stew that expands one\'s mana reserves.', recipeType: 'cooking', recipeKey: 'spiced_root_stew' },
    'recipe_spiced_wolf_steak': { name: 'Recipe: Spiced Wolf Steak', type: 'recipe', price: 300, rarity: 'Uncommon', description: 'A recipe for a steak that brings out primal power.', recipeType: 'cooking', recipeKey: 'spiced_wolf_steak' },
    'recipe_steak_of_divine_power': { name: 'Recipe: Steak of Divine Power', type: 'recipe', price: 1000, rarity: 'Rare', description: 'A recipe for a meal granting immense might.', recipeType: 'cooking', recipeKey: 'steak_of_divine_power' },
    'recipe_travelers_skewer': { name: 'Recipe: Traveler\'s Skewer', type: 'recipe', price: 150, rarity: 'Common', description: 'A recipe for a meal that quickens the step.', recipeType: 'cooking', recipeKey: 'travelers_skewer' },

    // --- Alchemy Recipes: Potions (Alphabetical) ---
    'recipe_brew_blazeback': { name: 'Alchemical Recipe: Blazeback Potion', type: 'recipe', price: 2000, rarity: 'Rare', description: 'A recipe for a masterwork fire resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_blazeback' },
    'recipe_brew_cinderstop': { name: 'Alchemical Recipe: Cinderstop Potion', type: 'recipe', price: 200, rarity: 'Common', description: 'A recipe for a fire resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_cinderstop' },
    'recipe_brew_condensed_health_potion_home': { name: 'Alchemical Recipe: Condensed Health Potion', type: 'recipe', price: 400, rarity: 'Uncommon', description: 'A recipe for a stronger healing draught.', recipeType: 'alchemy', recipeKey: 'brew_condensed_health_potion_home' },
    'recipe_brew_condensed_mana_potion_home': { name: 'Alchemical Recipe: Condensed Mana Potion', type: 'recipe', price: 400, rarity: 'Uncommon', description: 'A recipe for a stronger mana restorative.', recipeType: 'alchemy', recipeKey: 'brew_condensed_mana_potion_home' },
    'recipe_brew_dampclear': { name: 'Alchemical Recipe: Dampclear Potion', type: 'recipe', price: 200, rarity: 'Common', description: 'A recipe for a water resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_dampclear' },
    'recipe_brew_fissurewalker': { name: 'Alchemical Recipe: Fissurewalker Potion', type: 'recipe', price: 2000, rarity: 'Rare', description: 'A recipe for a masterwork earth resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_fissurewalker' },
    'recipe_brew_floodwall': { name: 'Alchemical Recipe: Floodwall Potion', type: 'recipe', price: 2000, rarity: 'Rare', description: 'A recipe for a masterwork water resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_floodwall' },
    'recipe_brew_growthstall': { name: 'Alchemical Recipe: Growthstall Potion', type: 'recipe', price: 600, rarity: 'Uncommon', description: 'A recipe for an improved nature resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_growthstall' },
    'recipe_brew_gustshield': { name: 'Alchemical Recipe: Gustshield Potion', type: 'recipe', price: 600, rarity: 'Uncommon', description: 'A recipe for an improved wind resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_gustshield' },
    'recipe_brew_health_potion_home': { name: 'Alchemical Recipe: Health Potion', type: 'recipe', price: 150, rarity: 'Common', description: 'A recipe for a basic healing draught.', recipeType: 'alchemy', recipeKey: 'brew_health_potion_home' },
    'recipe_brew_hearthstall': { name: 'Alchemical Recipe: Hearthstall Potion', type: 'recipe', price: 600, rarity: 'Uncommon', description: 'A recipe for an improved fire resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_hearthstall' },
    'recipe_brew_jungleward': { name: 'Alchemical Recipe: Jungleward Potion', type: 'recipe', price: 2000, rarity: 'Rare', description: 'A recipe for a masterwork nature resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_jungleward' },
    'recipe_brew_lampside': { name: 'Alchemical Recipe: Lampside Potion', type: 'recipe', price: 200, rarity: 'Common', description: 'A recipe for a void resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_lampside' },
    'recipe_brew_lightcloser': { name: 'Alchemical Recipe: Lightcloser Potion', type: 'recipe', price: 200, rarity: 'Common', description: 'A recipe for a light resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_lightcloser' },
    'recipe_brew_mana_potion_home': { name: 'Alchemical Recipe: Mana Potion', type: 'recipe', price: 150, rarity: 'Common', description: 'A recipe for a basic mana restorative.', recipeType: 'alchemy', recipeKey: 'brew_mana_potion_home' },
    'recipe_brew_quakestable': { name: 'Alchemical Recipe: Quakestable Potion', type: 'recipe', price: 600, rarity: 'Uncommon', description: 'A recipe for an improved earth resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_quakestable' },
    'recipe_brew_rockshut': { name: 'Alchemical Recipe: Rockshut Potion', type: 'recipe', price: 200, rarity: 'Common', description: 'A recipe for an earth resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_rockshut' },
    'recipe_brew_smitestopper': { name: 'Alchemical Recipe: Smitestopper Potion', type: 'recipe', price: 2000, rarity: 'Rare', description: 'A recipe for a masterwork light resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_smitestopper' },
    'recipe_brew_stormsapper': { name: 'Alchemical Recipe: Stormsapper Potion', type: 'recipe', price: 2000, rarity: 'Rare', description: 'A recipe for a masterwork wind resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_stormsapper' },
    'recipe_brew_strikestop': { name: 'Alchemical Recipe: Strikestop Potion', type: 'recipe', price: 600, rarity: 'Uncommon', description: 'A recipe for an improved lightning resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_strikestop' },
    'recipe_brew_sundown': { name: 'Alchemical Recipe: Sundown Potion', type: 'recipe', price: 600, rarity: 'Uncommon', description: 'A recipe for an improved light resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_sundown' },
    'recipe_brew_sunrise': { name: 'Alchemical Recipe: Sunrise Potion', type: 'recipe', price: 600, rarity: 'Uncommon', description: 'A recipe for an improved void resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_sunrise' },
    'recipe_brew_superior_health_potion_home': { name: 'Alchemical Recipe: Superior Health Potion', type: 'recipe', price: 1200, rarity: 'Rare', description: 'A recipe for a superior healing draught.', recipeType: 'alchemy', recipeKey: 'brew_superior_health_potion_home' },
    'recipe_brew_superior_mana_potion_home': { name: 'Alchemical Recipe: Superior Mana Potion', type: 'recipe', price: 1200, rarity: 'Rare', description: 'A recipe for a superior mana restorative.', recipeType: 'alchemy', recipeKey: 'brew_superior_mana_potion_home' },
    'recipe_brew_thunderground': { name: 'Alchemical Recipe: Thunderground Potion', type: 'recipe', price: 2000, rarity: 'Rare', description: 'A recipe for a masterwork lightning resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_thunderground' },
    'recipe_brew_vinekill': { name: 'Alchemical Recipe: Vinekill Potion', type: 'recipe', price: 200, rarity: 'Common', description: 'A recipe for a nature resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_vinekill' },
    'recipe_brew_voidshield': { name: 'Alchemical Recipe: Voidshield Potion', type: 'recipe', price: 2000, rarity: 'Rare', description: 'A recipe for a masterwork void resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_voidshield' },
    'recipe_brew_waterdam': { name: 'Alchemical Recipe: Waterdam Potion', type: 'recipe', price: 600, rarity: 'Uncommon', description: 'A recipe for an improved water resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_waterdam' },
    'recipe_brew_windwail': { name: 'Alchemical Recipe: Windwail Potion', type: 'recipe', price: 200, rarity: 'Common', description: 'A recipe for a wind resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_windwail' },
    'recipe_brew_zapsipper': { name: 'Alchemical Recipe: Zapsipper Potion', type: 'recipe', price: 200, rarity: 'Common', description: 'A recipe for a lightning resistance potion.', recipeType: 'alchemy', recipeKey: 'brew_zapsipper' },

    // --- Alchemy Recipes: Homemade Greases (Fixes missing drops from RECIPE_DROPS_BY_TIER) ---
    'recipe_brew_earth_grease_home': { name: 'Alchemical Recipe: Earth Grease', type: 'recipe', price: 200, rarity: 'Common', description: 'Nathalie\'s homemade recipe for Earth Grease.', recipeType: 'alchemy', recipeKey: 'brew_earth_grease_home' },
    'recipe_brew_fire_grease_home': { name: 'Alchemical Recipe: Fire Grease', type: 'recipe', price: 200, rarity: 'Common', description: 'Nathalie\'s homemade recipe for Fire Grease.', recipeType: 'alchemy', recipeKey: 'brew_fire_grease_home' },
    'recipe_brew_light_grease_home': { name: 'Alchemical Recipe: Light Grease', type: 'recipe', price: 200, rarity: 'Common', description: 'Nathalie\'s homemade recipe for Light Grease.', recipeType: 'alchemy', recipeKey: 'brew_light_grease_home' },
    'recipe_brew_lightning_grease_home': { name: 'Alchemical Recipe: Lightning Grease', type: 'recipe', price: 200, rarity: 'Common', description: 'Nathalie\'s homemade recipe for Lightning Grease.', recipeType: 'alchemy', recipeKey: 'brew_lightning_grease_home' },
    'recipe_brew_nature_grease_home': { name: 'Alchemical Recipe: Nature Grease', type: 'recipe', price: 200, rarity: 'Common', description: 'Nathalie\'s homemade recipe for Nature Grease.', recipeType: 'alchemy', recipeKey: 'brew_nature_grease_home' },
    'recipe_brew_void_grease_home': { name: 'Alchemical Recipe: Void Grease', type: 'recipe', price: 200, rarity: 'Common', description: 'Nathalie\'s homemade recipe for Void Grease.', recipeType: 'alchemy', recipeKey: 'brew_void_grease_home' },
    'recipe_brew_water_grease_home': { name: 'Alchemical Recipe: Water Grease', type: 'recipe', price: 200, rarity: 'Common', description: 'Nathalie\'s homemade recipe for Water Grease.', recipeType: 'alchemy', recipeKey: 'brew_water_grease_home' },
    'recipe_brew_wind_grease_home': { name: 'Alchemical Recipe: Wind Grease', type: 'recipe', price: 200, rarity: 'Common', description: 'Nathalie\'s homemade recipe for Wind Grease.', recipeType: 'alchemy', recipeKey: 'brew_wind_grease_home' }
};

// =============================================================================
// SECTION 2: POTIONS & CONCOCTIONS
// =============================================================================

const POTIONS = {
    // --- Utility ---
    'cleansing_potion': { name: 'Cleansing Potion', type: 'cleanse', price: 250, rarity: 'Uncommon', description: 'Removes all negative status effects.' },

    // --- Tier 1 (Minor / Base Level) ---
    'health_potion': { name: 'Health Potion', type: 'healing', amount: 20, price: 30, rarity: 'Common', description: 'A simple vial that restores a small amount of health.', alchemyType: 'base_potion' },
    'mana_potion': { name: 'Mana Potion', type: 'mana_restore', amount: 50, price: 40, rarity: 'Common', description: 'A swirling blue liquid that restores magical energy.', alchemyType: 'base_potion' },

    // Tier 1 Elemental Resistances (15%)
    'cinderstop_potion': { name: 'Cinderstop Potion', type: 'buff', price: 100, rarity: 'Common', description: 'Grants 15% Fire resistance for 10 cumulative turns.', effect: { type: 'resist_fire', multiplier: 0.85, duration: 10 }, alchemyType: 'base_potion' },
    'dampclear_potion': { name: 'Dampclear Potion', type: 'buff', price: 100, rarity: 'Common', description: 'Grants 15% Water resistance for 10 cumulative turns.', effect: { type: 'resist_water', multiplier: 0.85, duration: 10 }, alchemyType: 'base_potion' },
    'lampside_potion': { name: 'Lampside Potion', type: 'buff', price: 100, rarity: 'Common', description: 'Grants 15% Void resistance for 10 cumulative turns.', effect: { type: 'resist_void', multiplier: 0.85, duration: 10 }, alchemyType: 'base_potion' },
    'lightcloser_potion': { name: 'Lightcloser Potion', type: 'buff', price: 100, rarity: 'Common', description: 'Grants 15% Light resistance for 10 cumulative turns.', effect: { type: 'resist_light', multiplier: 0.85, duration: 10 }, alchemyType: 'base_potion' },
    'rockshut_potion': { name: 'Rockshut Potion', type: 'buff', price: 100, rarity: 'Common', description: 'Grants 15% Earth resistance for 10 cumulative turns.', effect: { type: 'resist_earth', multiplier: 0.85, duration: 10 }, alchemyType: 'base_potion' },
    'vinekill_potion': { name: 'Vinekill Potion', type: 'buff', price: 100, rarity: 'Common', description: 'Grants 15% Nature resistance for 10 cumulative turns.', effect: { type: 'resist_nature', multiplier: 0.85, duration: 10 }, alchemyType: 'base_potion' },
    'windwail_potion': { name: 'Windwail Potion', type: 'buff', price: 100, rarity: 'Common', description: 'Grants 15% Wind resistance for 10 cumulative turns.', effect: { type: 'resist_wind', multiplier: 0.85, duration: 10 }, alchemyType: 'base_potion' },
    'zapsipper_potion': { name: 'Zapsipper Potion', type: 'buff', price: 100, rarity: 'Common', description: 'Grants 15% Lightning resistance for 10 cumulative turns.', effect: { type: 'resist_lightning', multiplier: 0.85, duration: 10 }, alchemyType: 'base_potion' },

    'mysterious_concoction_t1': { name: 'Mysterious Concoction (Tier 1)', type: 'experimental', tier: 1, price: 10, rarity: 'Common', description: 'An unpredictable brew. Who knows what it does? Drink up and find out.' },

    // --- Tier 2 (Condensed / Improved) ---
    'condensed_health_potion': { name: 'Condensed Health Potion', type: 'healing', amount: 50, price: 75, rarity: 'Uncommon', description: 'A heavy, concentrated mixture of refined herbs and purified mountain water. Designed to provide substantial, immediate relief.', alchemyType: 'base_potion' },
    'condensed_mana_potion': { name: 'Condensed Mana Potion', type: 'mana_restore', amount: 100, price: 100, rarity: 'Uncommon', description: 'An oxidized flask containing a potent brew of crushed celestial beetles and distilled shadow essence. Provides a sharp, invigorating shock to the mind.', alchemyType: 'base_potion' },

    // Tier 2 Elemental Resistances (25%)
    'growthstall_potion': { name: 'Growthstall Potion', type: 'buff', price: 300, rarity: 'Uncommon', description: 'Grants 25% Nature resistance for 10 cumulative turns.', effect: { type: 'resist_nature', multiplier: 0.75, duration: 10 }, alchemyType: 'base_potion' },
    'gustshield_potion': { name: 'Gustshield Potion', type: 'buff', price: 300, rarity: 'Uncommon', description: 'Grants 25% Wind resistance for 10 cumulative turns.', effect: { type: 'resist_wind', multiplier: 0.75, duration: 10 }, alchemyType: 'base_potion' },
    'hearthstall_potion': { name: 'Hearthstall Potion', type: 'buff', price: 300, rarity: 'Uncommon', description: 'Grants 25% Fire resistance for 10 cumulative turns.', effect: { type: 'resist_fire', multiplier: 0.75, duration: 10 }, alchemyType: 'base_potion' },
    'quakestable_potion': { name: 'Quakestable Potion', type: 'buff', price: 300, rarity: 'Uncommon', description: 'Grants 25% Earth resistance for 10 cumulative turns.', effect: { type: 'resist_earth', multiplier: 0.75, duration: 10 }, alchemyType: 'base_potion' },
    'strikestop_potion': { name: 'Strikestop Potion', type: 'buff', price: 300, rarity: 'Uncommon', description: 'Grants 25% Lightning resistance for 10 cumulative turns.', effect: { type: 'resist_lightning', multiplier: 0.75, duration: 10 }, alchemyType: 'base_potion' },
    'sundown_potion': { name: 'Sundown Potion', type: 'buff', price: 300, rarity: 'Uncommon', description: 'Grants 25% Light resistance for 10 cumulative turns.', effect: { type: 'resist_light', multiplier: 0.75, duration: 10 }, alchemyType: 'base_potion' },
    'sunrise_potion': { name: 'Sunrise Potion', type: 'buff', price: 300, rarity: 'Uncommon', description: 'Grants 25% Void resistance for 10 cumulative turns.', effect: { type: 'resist_void', multiplier: 0.75, duration: 10 }, alchemyType: 'base_potion' },
    'waterdam_potion': { name: 'Waterdam Potion', type: 'buff', price: 300, rarity: 'Uncommon', description: 'Grants 25% Water resistance for 10 cumulative turns.', effect: { type: 'resist_water', multiplier: 0.75, duration: 10 }, alchemyType: 'base_potion' },

    'mysterious_concoction_t2': { name: 'Mysterious Concoction (Tier 2)', type: 'experimental', tier: 2, price: 50, rarity: 'Uncommon', description: 'A complex and unstable mixture. Potentially powerful, potentially poisonous.' },

    // --- Tier 3 (Superior / Masterwork) ---
    'superior_health_potion': { name: 'Superior Health Potion', type: 'healing', amount: 100, price: 200, rarity: 'Rare', description: 'A potent draught that restores a substantial amount of health.' },
    'superior_mana_potion': { name: 'Superior Mana Potion', type: 'mana_restore', amount: 150, price: 250, rarity: 'Rare', description: 'A masterwork of alchemy. The shimmering liquid is pure, crystallized Arcane Energy, providing a momentary conduit to the raw source of magic itself.' },

    // Tier 3 Elemental Resistances (40%)
    'blazeback_potion': { name: 'Blazeback Potion', type: 'buff', price: 800, rarity: 'Rare', description: 'Grants 40% Fire resistance for 10 cumulative turns.', effect: { type: 'resist_fire', multiplier: 0.60, duration: 10 } },
    'fissurewalker_potion': { name: 'Fissurewalker Potion', type: 'buff', price: 800, rarity: 'Rare', description: 'Grants 40% Earth resistance for 10 cumulative turns.', effect: { type: 'resist_earth', multiplier: 0.60, duration: 10 } },
    'floodwall_potion': { name: 'Floodwall Potion', type: 'buff', price: 800, rarity: 'Rare', description: 'Grants 40% Water resistance for 10 cumulative turns.', effect: { type: 'resist_water', multiplier: 0.60, duration: 10 } },
    'jungleward_potion': { name: 'Jungleward Potion', type: 'buff', price: 800, rarity: 'Rare', description: 'Grants 40% Nature resistance for 10 cumulative turns.', effect: { type: 'resist_nature', multiplier: 0.60, duration: 10 } },
    'smitestopper_potion': { name: 'Smitestopper Potion', type: 'buff', price: 800, rarity: 'Rare', description: 'Grants 40% Light resistance for 10 cumulative turns.', effect: { type: 'resist_light', multiplier: 0.60, duration: 10 } },
    'stormsapper_potion': { name: 'Stormsapper Potion', type: 'buff', price: 800, rarity: 'Rare', description: 'Grants 40% Wind resistance for 10 cumulative turns.', effect: { type: 'resist_wind', multiplier: 0.60, duration: 10 } },
    'thunderground_potion': { name: 'Thunderground Potion', type: 'buff', price: 800, rarity: 'Rare', description: 'Grants 40% Lightning resistance for 10 cumulative turns.', effect: { type: 'resist_lightning', multiplier: 0.60, duration: 10 } },
    'voidshield_potion': { name: 'Voidshield Potion', type: 'buff', price: 800, rarity: 'Rare', description: 'Grants 40% Void resistance for 10 cumulative turns.', effect: { type: 'resist_void', multiplier: 0.60, duration: 10 } },

    'mysterious_concoction_t3': { name: 'Mysterious Concoction (Tier 3)', type: 'experimental', tier: 3, price: 150, rarity: 'Rare', description: 'This barely-contained liquid chaos could change your fate... or just give you a stomach ache.' },

    // --- Epic ---
    'divine_ichor': { name: 'Divine Ichor', type: 'healing', price: 800, rarity: 'Epic', description: 'The glowing, golden blood of a holy beast. It burns going down, but the restoration is miraculous.', amount: 200, mp_restore: 150 }
};

// =============================================================================
// SECTION 3: COMBAT CONSUMABLES (Greases, Tools, Traps & Throwables)
// =============================================================================

const COMBAT_CONSUMABLES = {
    // --- Common: Elemental Weapon Greases ---
    'earth_grease': { name: 'Earth Grease', type: 'buff', price: 150, rarity: 'Common', description: 'Coats your weapon in grinding stones, adding 1d8 Earth damage to your attacks for one encounter. Does not stack with permanent enchantments.', effect: { type: 'buff_elemental_grease', duration: Infinity, element: 'earth', damage: [1, 8] }, alchemyType: 'base_potion' },
    'fire_grease': { name: 'Fire Grease', type: 'buff', price: 150, rarity: 'Common', description: 'Coats your weapon in searing flames, adding 1d8 Fire damage to your attacks for one encounter. Does not stack with permanent enchantments.', effect: { type: 'buff_elemental_grease', duration: Infinity, element: 'fire', damage: [1, 8] }, alchemyType: 'base_potion' },
    'light_grease': { name: 'Light Grease', type: 'buff', price: 150, rarity: 'Common', description: 'Coats your weapon in holy light, adding 1d8 Light damage to your attacks for one encounter. Does not stack with permanent enchantments.', effect: { type: 'buff_elemental_grease', duration: Infinity, element: 'light', damage: [1, 8] }, alchemyType: 'base_potion' },
    'lightning_grease': { name: 'Lightning Grease', type: 'buff', price: 150, rarity: 'Common', description: 'Coats your weapon in crackling lightning, adding 1d8 Lightning damage to your attacks for one encounter. Does not stack with permanent enchantments.', effect: { type: 'buff_elemental_grease', duration: Infinity, element: 'lightning', damage: [1, 8] }, alchemyType: 'base_potion' },
    'nature_grease': { name: 'Nature Grease', type: 'buff', price: 150, rarity: 'Common', description: 'Coats your weapon in living thorns, adding 1d8 Nature damage to your attacks for one encounter. Does not stack with permanent enchantments.', effect: { type: 'buff_elemental_grease', duration: Infinity, element: 'nature', damage: [1, 8] }, alchemyType: 'base_potion' },
    'void_grease': { name: 'Void Grease', type: 'buff', price: 150, rarity: 'Common', description: 'Coats your weapon in hungry shadows, adding 1d8 Void damage to your attacks for one encounter. Does not stack with permanent enchantments.', effect: { type: 'buff_elemental_grease', duration: Infinity, element: 'void', damage: [1, 8] }, alchemyType: 'base_potion' },
    'water_grease': { name: 'Water Grease', type: 'buff', price: 150, rarity: 'Common', description: 'Coats your weapon in surging water, adding 1d8 Water damage to your attacks for one encounter. Does not stack with permanent enchantments.', effect: { type: 'buff_elemental_grease', duration: Infinity, element: 'water', damage: [1, 8] }, alchemyType: 'base_potion' },
    'wind_grease': { name: 'Wind Grease', type: 'buff', price: 150, rarity: 'Common', description: 'Coats your weapon in cutting gales, adding 1d8 Wind damage to your attacks for one encounter. Does not stack with permanent enchantments.', effect: { type: 'buff_elemental_grease', duration: Infinity, element: 'wind', damage: [1, 8] }, alchemyType: 'base_potion' },

    // --- Common: Tools, Traps & Remedies ---
    'caltrops': { name: 'Caltrops', type: 'trap', price: 50, rarity: 'Common', range: 3, description: 'Scatter sharp spikes on the ground. Deals 1% Max HP damage and stops movement when stepped on. Consumed on use.', effect: { type: 'trap_caltrops', damagePercent: 0.01 } },
    'natural_antidote': { name: 'Natural Antidote', type: 'cleanse_specific', effects_to_cleanse: ['poison', 'toxic'], price: 120, rarity: 'Common', description: 'A simple herbal remedy that removes all types of poison effects. Tastes like bitter leaves and righteous indignation, but it gets the job done.' },
    'oil_bomb': { name: 'Oil Bomb', type: 'debuff_apply', price: 75, rarity: 'Common', range: 3, description: 'Throws a bomb that deals 1 damage and covers the target in a flammable slick. The next Fire damage they receive is doubled. Range: 3 tiles.', effect: { type: 'debuff_oiled', duration: Infinity, damage: 1, element: 'none' } },
    'viscous_liquid': { name: 'Viscous Liquid', type: 'debuff_apply', price: 75, rarity: 'Common', range: 3, description: 'Throws a vial that deals 1 damage. The next effect that applies the \'drenched\' status to the target is doubled in both duration and magnitude. Range: 3 tiles.', effect: { type: 'debuff_viscous', duration: Infinity, damage: 1, element: 'none' } },
    'whetstone': { name: 'Whetstone', type: 'buff', price: 100, rarity: 'Common', description: 'For the next 3 turns, increases your weapon\'s damage die by one step (max d12) and enables critical hits.', effect: { type: 'buff_whetstone', duration: 4, critEnable: true, diceStepUp: true } },

    // --- Uncommon ---
    'anti_paralytic_needle': { name: 'Anti-Paralytic Needle', type: 'cleanse_specific', effects_to_cleanse: ['paralyzed', 'petrified'], price: 180, rarity: 'Uncommon', description: 'A sharp needle full of something stimulating. Immediately removes Paralysis and Petrify effects by giving your nervous system a very aggressive pep talk.' },
    'artificial_light_stone': { name: 'Artificial Light Stone', type: 'debuff_apply', price: 200, rarity: 'Uncommon', range: 3, description: 'Throws a stone that deals 1 damage and primes the target. Your next attack that deals Wind damage to them will deal 1.5x damage and knock them back 2 tiles. Range: 3 tiles.', effect: { type: 'debuff_lightstone_primed', duration: Infinity, damageMultiplier: 1.5, knockback: 2, damage: 1, element: 'none' } },
    'fertilized_seed': { name: 'Fertilized Seed', type: 'buff', price: 100, rarity: 'Uncommon', description: 'Consume this suspiciously energetic seed. For the next 3 turns, any healing you receive from Nature-based effects is increased by 50%.', effect: { type: 'buff_fertilized', duration: 4, healMultiplier: 1.5 } },
    'magic_rock_dust': { name: 'Magic Rock Dust', type: 'buff', price: 150, rarity: 'Uncommon', description: 'Consume this sparkly dust to briefly expand your consciousness. Your next spell will have its damage die increased by one step (max d12) and its range increased by 2.', effect: { type: 'buff_magic_dust', duration: 2, rangeIncrease: 2, diceStepUp: true } },
    'paralysis_grease': { name: 'Paralysis Grease', type: 'buff', price: 250, rarity: 'Uncommon', description: 'A sticky paste that makes your weapon shockingly effective. For 3 turns, your attacks have a chance to inflict paralysis for 1 turn. (Chance: 20% + Luck%/2.)', effect: { type: 'buff_paralysis_grease', duration: 4, paralyzeChance: 0.20 } },
    'pocket_cragblade': { name: 'Pocket Cragblade', type: 'buff', price: 200, rarity: 'Uncommon', description: 'Apply this chunky rock to a weapon. Your next attack that deals Earth damage will deal 1.5x damage and is guaranteed to paralyze the target.', effect: { type: 'buff_cragblade', duration: 2, damageMultiplier: 1.5, guaranteeParalyze: true } },
    'poisonous_grease': { name: 'Poisonous Grease', type: 'buff', price: 200, rarity: 'Uncommon', description: 'Smear this foul-smelling gunk on your weapon. For 3 turns, your attacks have a chance to inflict poison dealing 1/4 of your weapon\'s average damage for 3 turns. (Chance: 20% + Luck%/2.)', effect: { type: 'buff_poison_grease', duration: 4, poisonChance: 0.20 } },

    // --- Rare ---
    'item_lightning_stake': { name: 'Lightning Stake', type: 'debuff_apply', price: 400, rarity: 'Rare', range: 5, description: 'A jagged stake crackling with localized storm energy. Deals 15 Lightning damage and leaves the target Jolted for 3 turns. (Jolted targets take a burst of lightning damage the next time they attack.)', effect: { type: 'debuff_jolted', duration: 3, damage: 15, element: 'lightning' } },
    'lightning_rod': { name: 'Lightning Rod', type: 'buff', price: 250, rarity: 'Rare', description: 'Attach to a weapon. For the next 3 turns, your attacks are guaranteed to trigger a follow-up strike dealing an additional 25% of the initial damage as Lightning damage to a random enemy within range.', effect: { type: 'buff_lightning_rod', duration: 4, chainChance: 1.0, chainMultiplier: 0.25 } }
};

// =============================================================================
// SECTION 4: INGREDIENTS, REAGENTS & MATERIALS
// Note: Every item used in ALCHEMY_RECIPES carries `alchemyType` so it appears
// in the Home Alchemy Lab's ingredient picker.
// =============================================================================

const INGREDIENTS = {
    // --- Common ---
    'beetsnip_carrot': { name: 'Beetsnip Carrot', type: 'food_ingredient', price: 45, sellPrice: 45, rarity: 'Common', description: 'A sweet and earthy root vegetable.', alchemyType: 'secondary_reagent', cookingType: 'veggie' },
    'blackwheat': { name: 'Blackwheat', type: 'food_ingredient', price: 45, sellPrice: 45, rarity: 'Common', description: 'A dark, hardy grain.', alchemyType: 'secondary_reagent', cookingType: 'veggie' },
    'cinnamonwood_log': { name: 'Cinnamonwood Log', type: 'food_ingredient', price: 45, sellPrice: 45, rarity: 'Common', description: 'A fragrant log.', alchemyType: 'secondary_reagent', cookingType: 'veggie' },
    'copper': { name: 'Copper', type: 'alchemy', price: 40, rarity: 'Common', description: 'A chunk of refined copper. Quite conductive.', alchemyType: 'secondary_reagent' },
    'copper_ingot': { name: 'Copper Ingot', type: 'alchemy', price: 50, rarity: 'Common', description: 'A basic conductive metal. Good for wires and rudimentary machinery.' },
    'goblin_ear': { name: 'Goblin Ear', type: 'junk', price: 5, rarity: 'Common', description: 'A grotesque trophy.', alchemyType: 'primary_reagent' },
    'mutton_meat': { name: 'Mutton Meat', type: 'food_ingredient', price: 15, rarity: 'Common', description: 'A tough cut of meat from a sheep. Tastes like ozone.', cookingType: 'meat' },
    'rabbit_meat': { name: 'Rabbit Meat', type: 'food_ingredient', price: 4, rarity: 'Common', description: 'Could make a good stew.', alchemyType: 'primary_reagent', cookingType: 'meat' },
    'ram_wool': { name: 'Ram Wool', type: 'junk', price: 25, rarity: 'Common', description: 'Incredibly soft wool that gives you a mild shock when you touch it.' },
    'rat_tail': { name: 'Rat Tail', type: 'junk', price: 2, rarity: 'Common', description: 'It\'s... a rat tail.', alchemyType: 'secondary_reagent' },
    'rock': { name: 'Useless Rock', type: 'junk', price: 0, rarity: 'Common', description: 'It... was probably something more interesting a moment ago.' },
    'screaming_lotus': { name: 'Screaming Lotus', type: 'alchemy', price: 45, sellPrice: 45, rarity: 'Common', description: 'A flower that emits a low hum.', alchemyType: 'secondary_reagent', cookingType: 'veggie' },
    'slime_glob': { name: 'Slime Glob', type: 'alchemy', price: 8, rarity: 'Common', description: 'A versatile, gelatinous substance.', alchemyType: 'catalyst' },
    'spider_venom': { name: 'Spider Venom', type: 'junk', price: 10, rarity: 'Common', description: 'A vial of potent venom.', alchemyType: 'secondary_reagent' },
    'wolf_meat': { name: 'Wolf Meat', type: 'food_ingredient', price: 20, rarity: 'Common', description: 'Tough and gamy, but filling.', alchemyType: 'primary_reagent', cookingType: 'meat' },
    'wolf_pelt': { name: 'Wolf Pelt', type: 'junk', price: 12, rarity: 'Common', description: 'A thick and coarse pelt.' },

    // --- Uncommon ---
    'bird_beak': { name: 'Bird Beak', type: 'alchemy', price: 40, rarity: 'Uncommon', description: 'A sharp, curved beak torn from a winged monstrosity.' },
    'blackleaf': { name: 'Blackleaf', type: 'alchemy', price: 150, sellPrice: 150, rarity: 'Uncommon', description: 'A leaf used in shadowy concoctions.', alchemyType: 'primary_reagent', cookingType: 'seasoning' },
    'brineflower_leaf': { name: 'Brineflower Leaf', type: 'food_ingredient', price: 300, sellPrice: 300, rarity: 'Uncommon', description: 'A salty leaf.', alchemyType: 'secondary_reagent', cookingType: 'seasoning' },
    'chicken_meat': { name: 'Chicken Meat', type: 'food_ingredient', price: 15, rarity: 'Uncommon', description: 'Surprisingly normal-tasting meat from a cockatrice.', cookingType: 'meat' },
    'cockatrice_venom_gland': { name: 'Cockatrice Venom Gland', type: 'alchemy', price: 40, rarity: 'Uncommon', description: 'Can be used to create potions that harden the skin.', alchemyType: 'secondary_reagent' },
    'dragon_chili': { name: 'Dragon Chili', type: 'food_ingredient', price: 150, sellPrice: 150, rarity: 'Uncommon', description: 'An excruciatingly hot chili.', alchemyType: 'secondary_reagent', cookingType: 'seasoning' },
    'fulgurbloom': { name: 'Fulgurbloom', type: 'alchemy', price: 150, sellPrice: 150, rarity: 'Uncommon', description: 'A flower that crackles with electrical energy.', alchemyType: 'primary_reagent', cookingType: 'seasoning' },
    'gold_ring': { name: 'Gold Ring', type: 'junk', price: 300, sellPrice: 300, rarity: 'Uncommon', icon: '💍', description: 'A simple band of gold. Useless in battle, but merchants love it.' },
    'ground_tater': { name: 'Ground Tater', type: 'food_ingredient', price: 150, sellPrice: 150, rarity: 'Uncommon', description: 'A large, starchy potato.', alchemyType: 'primary_reagent', cookingType: 'veggie' },
    'horse_meat': { name: 'Horse Meat', type: 'food_ingredient', price: 30, rarity: 'Uncommon', description: 'Meat from a unicorn. Tastes magical and a little sad.', alchemyType: 'primary_reagent', cookingType: 'meat' },
    'jet_pepper': { name: 'Jet Pepper', type: 'food_ingredient', price: 150, sellPrice: 150, rarity: 'Uncommon', description: 'A very spicy pepper.', alchemyType: 'secondary_reagent', cookingType: 'seasoning' },
    'koriandre_sprig': { name: 'Koriandre Sprig', type: 'food_ingredient', price: 150, sellPrice: 150, rarity: 'Uncommon', description: 'A sprig of a strong, pungent herb.', alchemyType: 'secondary_reagent', cookingType: 'seasoning' },
    'lantern_rose': { name: 'Lantern Rose', type: 'alchemy', price: 150, sellPrice: 150, rarity: 'Uncommon', description: 'A rose that gives off a soft, steady light.', alchemyType: 'primary_reagent', cookingType: 'seasoning' },
    // Fixed effect.type from 'debuff_rooted' -> 'rooted' to match engine.js movement checks
    'lightning_horn': { name: 'Lightning Horn', type: 'debuff_apply', price: 150, rarity: 'Uncommon', range: 3, description: 'Throw a spiraling horn that crackles with static electricity. Deals Lightning damage and roots the target in place for 1 turn.', effect: { type: 'rooted', duration: 1, damage: 5, element: 'lightning' } },
    'orc_liver': { name: 'Orc Liver', type: 'alchemy', price: 25, rarity: 'Uncommon', description: 'A key ingredient for strength and arcane potions.', alchemyType: 'primary_reagent' },
    'orchidvine_fruit': { name: 'Orchidvine Fruit', type: 'food_ingredient', price: 150, sellPrice: 150, rarity: 'Uncommon', description: 'An exotic and flavorful fruit.', alchemyType: 'primary_reagent', cookingType: 'veggie' },
    'sealotus_pad': { name: 'Sealotus Pad', type: 'alchemy', price: 150, sellPrice: 150, rarity: 'Uncommon', description: 'A lily pad with calming properties.', alchemyType: 'primary_reagent', cookingType: 'veggie' },
    'steel_ingot': { name: 'Steel Ingot', type: 'alchemy', price: 150, rarity: 'Uncommon', description: 'A sturdy block of refined steel.' },
    'sunshine_flower': { name: 'Sunshine Flower', type: 'alchemy', price: 150, sellPrice: 150, rarity: 'Uncommon', description: 'A flower that radiates warmth.', alchemyType: 'primary_reagent', cookingType: 'seasoning' },
    'sweet_dandelion': { name: 'Sweet Dandelion', type: 'food_ingredient', price: 150, sellPrice: 150, rarity: 'Uncommon', description: 'A tasty, edible flower.', alchemyType: 'primary_reagent', cookingType: 'veggie' },
    'wild_wine': { name: 'Wild Wine', type: 'food_ingredient', price: 25, rarity: 'Uncommon', description: 'A rough, potent wine favored by bandits and outlaws.', alchemyType: 'catalyst', cookingType: 'seasoning' },

    // --- Rare ---
    'blood_peach': { name: 'Blood Peach', type: 'food_ingredient', price: 750, sellPrice: 750, rarity: 'Rare', description: 'A juicy peach with deep red flesh that invigorates the body.', alchemyType: 'secondary_reagent' },
    'crystal_apple': { name: 'Crystal Apple', type: 'food_ingredient', price: 750, sellPrice: 750, rarity: 'Rare', description: 'A crisp apple with translucent, crystalline flesh.', alchemyType: 'secondary_reagent' },
    'dragon_scale': { name: 'Dragon Scale', type: 'junk', price: 50, rarity: 'Rare', description: 'A shimmering, nigh-indestructible scale.' },
    'exploding_citrus': { name: 'Exploding Citrus', type: 'alchemy', price: 750, sellPrice: 750, rarity: 'Rare', description: 'A citrus fruit that fizzes and pops. Handle with care.', alchemyType: 'secondary_reagent' },
    'gold_ingot': { name: 'Gold Ingot', type: 'alchemy', price: 500, rarity: 'Rare', description: 'Highly conductive and highly valuable.' },
    'harpy_feather': { name: 'Harpy Feather', type: 'alchemy', price: 60, rarity: 'Rare', description: 'A large, sturdy feather from a Flying Harpy, humming with residual wind magic.' },
    'ice_cherry': { name: 'Ice Cherry', type: 'food_ingredient', price: 750, sellPrice: 750, rarity: 'Rare', description: 'A cherry that is perpetually cold to the touch.', alchemyType: 'secondary_reagent' },
    'maizemother_cob': { name: 'Maizemother Cob', type: 'food_ingredient', price: 450, sellPrice: 450, rarity: 'Rare', description: 'A massive cob of corn with kernels like jewels.', alchemyType: 'secondary_reagent', cookingType: 'veggie' },
    'thunderbird_feather': { name: 'Thunderbird Feather', type: 'alchemy', price: 250, rarity: 'Rare', description: 'A large feather constantly sparking with static. Holding it makes your hair stand on end.' },
    'troll_blood': { name: 'Troll Blood', type: 'alchemy', price: 50, rarity: 'Rare', description: 'Viscous, green blood that slowly regenerates. A powerful alchemical ingredient.', alchemyType: 'catalyst' },
    'unicorn_horn_fragment': { name: 'Unicorn Horn Fragment', type: 'alchemy', price: 100, rarity: 'Rare', description: 'A shard of a unicorn horn, brimming with purifying magic.' },
    'whale_meat': { name: 'Whale Meat', type: 'food_ingredient', price: 100, rarity: 'Rare', description: 'A massive cut of blubbery meat from a Livyatan.', cookingType: 'meat' },

    // --- Epic ---
    'chimera_claw': { name: 'Chimera Claw', type: 'alchemy', price: 200, rarity: 'Epic', description: 'A razor-sharp claw from a Chimera, still dripping with poison.', alchemyType: 'primary_reagent' },
    'divine_copper_shard': { name: 'Divine Copper Shard', type: 'alchemy', price: 600, rarity: 'Epic', description: 'A shard of pure, blessed copper that hums with latent lightning. Extremely conductive and highly sought after by master smiths.' },
    'golem_core': { name: 'Golem Core', type: 'alchemy', price: 800, rarity: 'Epic', description: 'The heavy, sparking power source of a construct.', alchemyType: 'catalyst' },
    'living_cloud': { name: 'Living Cloud', type: 'buff', price: 600, rarity: 'Epic', description: 'A wispy, floating fragment of a conscious storm. Hard to hold, harder to bottle. Consume it to gain Flight for 3 turns.', alchemyType: 'catalyst', effect: { type: 'buff_flight', duration: 3 } },
    'shard_of_obsidian': { name: 'Shard of Obsidian', type: 'alchemy', price: 1000, rarity: 'Epic', description: 'A jagged, uncomfortably hot shard of dark glass. It pulses with terrestrial fury.' },
    'soul_armor_shard': { name: 'Soul Armor Shard', type: 'alchemy', price: 500, rarity: 'Epic', description: 'A fragment of a Living Armor, humming with contained spiritual energy.' },

    // --- Legendary ---
    'divine_meat': { name: 'Divine Meat', type: 'buff', cookingType: 'meat', price: 2000, rarity: 'Legendary', description: 'Glistening, immortal flesh. Can be cooked, or eaten raw to grant +50% Attack but suffer +50% Damage Taken for 3 turns.', effect: { type: 'buff_enrage', duration: 3 } },
    'dragon_heart_item': { name: 'Dragon Heart', type: 'alchemy', price: 2000, rarity: 'Legendary', description: 'The still-warm heart of a slain dragon.' },
    'mountain_rock': { name: 'Mountain Rock', type: 'alchemy', price: 1000, rarity: 'Legendary', description: 'A chunk of rock humming with the power of a mountain.' },
    'primordial_thunderbird_feather': { name: 'Primordial Thunderbird Feather', type: 'alchemy', price: 1500, rarity: 'Legendary', description: 'An ancient feather pulsing with the raw, untamed fury of the first storms. It never stops crackling.' },
    'shackles_of_fire': { name: 'Shackles of Fire', type: 'alchemy', price: 5000, rarity: 'Legendary', description: 'A pair of broken, agonizingly hot chains. A prime material for forging something far deadlier.' },
    'shard_of_aegis': { name: 'Shard of Aegis', type: 'buff', price: 2500, rarity: 'Legendary', description: 'A glowing fragment of an impenetrable defense. Consume to gain the Living Armor buff for 3 turns.', effect: { type: 'buff_living_armor', duration: 3 } },
    'vacuum_lining': { name: 'Vacuum Lining', type: 'alchemy', price: 1500, rarity: 'Legendary', description: 'A strange, reality-warping membrane from inside a Livyatan.' },
    'void_heart': { name: 'Void Heart', type: 'alchemy', price: 2000, rarity: 'Legendary', description: 'A pulsating shard of darkness from a Dullahan.' }
};

// =============================================================================
// SECTION 5: SPECIAL ITEMS, ESSENCES & BOSS SOULS
// =============================================================================

const SPECIAL_ITEMS = {
    // --- Uncommon: Elemental Essences ---
    'earth_essence': { name: 'Earth Essence', type: 'enchant', range: 4, price: 500, rarity: 'Uncommon', description: 'The pure, stoic essence of earth.', alchemyType: 'secondary_reagent' },
    'fire_essence': { name: 'Fire Essence', type: 'enchant', range: 4, price: 500, rarity: 'Uncommon', description: 'The pure, searing essence of fire.', alchemyType: 'secondary_reagent' },
    'light_essence': { name: 'Light Essence', type: 'enchant', range: 4, price: 500, rarity: 'Uncommon', description: 'The pure, radiant essence of light.', alchemyType: 'secondary_reagent' },
    'lightning_essence': { name: 'Lightning Essence', type: 'enchant', range: 4, price: 500, rarity: 'Uncommon', description: 'The pure, crackling essence of lightning.', alchemyType: 'secondary_reagent' },
    'nature_essence': { name: 'Nature Essence', type: 'enchant', range: 4, price: 500, rarity: 'Uncommon', description: 'The pure, vibrant essence of nature.', alchemyType: 'secondary_reagent' },
    'void_essence': { name: 'Void Essence', type: 'enchant', range: 4, price: 500, rarity: 'Uncommon', description: 'The pure, silent essence of the void.', alchemyType: 'secondary_reagent' },
    'water_essence': { name: 'Water Essence', type: 'enchant', range: 4, price: 500, rarity: 'Uncommon', description: 'The pure, flowing essence of water.', alchemyType: 'secondary_reagent' },
    'wind_essence': { name: 'Wind Essence', type: 'enchant', range: 4, price: 500, rarity: 'Uncommon', description: 'The pure, rushing essence of wind.', alchemyType: 'secondary_reagent' },

    // --- Rare ---
    'undying_heart': { name: 'Undying Heart', type: 'special', price: 1000, sellPrice: 100, rarity: 'Rare', description: 'A pulsating heart that refuses to stop beating. Used in powerful rituals.' },

    // --- Legendary: Boss Souls ---
    'soul_of_eternal_storm': {
        name: 'Soul of Eternal Storm',
        type: 'buff',
        price: 50000,
        rarity: 'Legendary',
        description: 'A crackling remnant of Zeus, the Eternal Storm. Legends say the Primordial Thunderbird perched upon Olympus Mons, bringing a century of unrelenting typhoons. Once worshipped as a merciless deity of the sky, even the eternal must one day shatter.<br><br>The power of its owner can be realized with the help of Divine Transposition. Alternatively, it can be used to gain a great bounty of EXP and Riches (Equal to the amount given by the boss itself).',
        effect: { type: 'grant_bounty', exp: 25000, gold: 15000 }
    }
};

// =============================================================================
// SECTION 6: KEY ITEMS, CLUES, BLUEPRINTS & TOMES
// =============================================================================

const KEY_ITEMS = {
    // --- Progression & Quest Keys ---
    'bestiary_notebook': { name: 'Bestiary Notebook', type: 'key', price: 0, rarity: 'Common', description: 'A leather-bound book from a nervous researcher named Betty. Used to catalogue monster observations.' },
    'blacksmith_key': { name: 'Blacksmith\'s Key', type: 'key', price: 0, rarity: 'Common', description: 'A sturdy iron key, smelling faintly of soot and metal. Looks like it unlocks something important in the Commercial District.' },
    'tower_key': { name: 'Tower Key', type: 'key', price: 0, rarity: 'Common', description: 'An ornate key humming with faint magical energy. Seems attuned to the Arcane Quarter.' },

    // --- Casino Clues ---
    'ripped_paper_1': { name: 'Ripped Paper ("Click")', type: 'special', price: 0, sellPrice: 1, rarity: 'Common', description: 'A scrap of paper with the word "Click" on it. Seems important?' },
    'ripped_paper_2': { name: 'Ripped Paper ("Bal")', type: 'special', price: 0, sellPrice: 1, rarity: 'Common', description: 'A scrap of paper with the letters "Bal" on it.' },
    'ripped_paper_3': { name: 'Ripped Paper ("At")', type: 'special', price: 0, sellPrice: 1, rarity: 'Common', description: 'A scrap of paper with the letters "At" on it.' },
    'ripped_paper_4': { name: 'Ripped Paper ("Ro")', type: 'special', price: 0, sellPrice: 1, rarity: 'Common', description: 'A scrap of paper with the letters "Ro" on it.' },
    'ripped_paper_5': { name: 'Ripped Paper ("Casino")', type: 'special', price: 0, sellPrice: 1, rarity: 'Common', description: 'A scrap of paper with the word "Casino" on it.' },

    // --- Smithing Blueprints (Olympus Mons) ---
    'divine_copper_buckler_blueprint': { name: 'Smithing Blueprint: Divine Copper Buckler', type: 'key', price: 0, rarity: 'Rare', description: 'A schematic for forging the Divine Copper Buckler. Requires a skilled blacksmith, 1 Iron Buckler, 5 Divine Copper Shards, and 10 Copper Ingots.' },
    'golden_harp_blueprint': { name: 'Smithing Blueprint: Golden Harp', type: 'key', price: 0, rarity: 'Epic', description: 'A detailed schematic for forging a Golden Harp bow. Requires a skilled blacksmith, 10 Gold Ingots, 10 Harpy Feathers, and 10 Bird Beaks.' },
    'lightning_gambeson_blueprint': { name: 'Smithing Blueprint: Lightning Gambeson', type: 'key', price: 0, rarity: 'Rare', description: 'A schematic for weaving the Lightning Gambeson. Requires a skilled blacksmith, 10 Gold Rings, 5 Ram Wool, 5 Fulgurblooms, and 1 Living Cloud.' },
    'lightning_stake_blueprint': { name: 'Smithing Blueprint: Lightning Stakes', type: 'key', price: 0, rarity: 'Rare', description: 'A schematic for forging Lightning Stakes. Requires a skilled blacksmith, 3 Lightning Horns, and 1 Thunderbird Feather to yield a batch of 2 stakes.' },
    'minerva_aegis_blueprint': { name: 'Smithing Blueprint: Minerva Aegis', type: 'key', price: 0, rarity: 'Legendary', description: 'A detailed schematic for forging the Minerva Aegis. Requires a skilled blacksmith, 3 Shards of Aegis, 5 Golem Cores, and 10 Steel Ingots.' },
    'obsidian_golem_armor_blueprint': { name: 'Smithing Blueprint: Obsidian Golem Armor', type: 'key', price: 0, rarity: 'Legendary', description: 'A schematic for forging Obsidian Golem Armor. Requires 1 Adamantine Armor, 1 Golem Core, and 10 Shards of Obsidian.' },
    'smithing_god_greatblade_blueprint': { name: 'Smithing Blueprint: Smithing God Greatblade', type: 'key', price: 0, rarity: 'Legendary', description: 'A schematic for forging the Smithing God Greatblade. Requires a skilled blacksmith, an Epic or Legendary sword as a base, 5 Shackles of Fire, and 5 Shards of Obsidian.' },

    // --- Legendary Tomes ---
    'tome_of_lightning_stake': { name: 'Tome of the Lightning Stake', type: 'key', price: 75000, rarity: 'Legendary', description: 'A jagged, static-charged grimoire transcribed from the Eternal Storm. Keeping this ancient text in your possession permanently grants you the ability to cast Lightning Stake.' }
};

// =============================================================================
// SECTION 7: GARDENING ITEMS (Seeds & Saplings)
// =============================================================================

const GARDEN_ITEMS = {
    // --- Common ---
    'beetsnip_seed': { name: 'Beetsnip Carrot Seed', type: 'seed', price: 15, rarity: 'Common', description: 'A common seed for a sweet root vegetable.' },
    'blackwheat_seed': { name: 'Blackwheat Seed', type: 'seed', price: 15, rarity: 'Common', description: 'A common seed for a hardy grain.' },
    'cinnamonwood_seed': { name: 'Cinnamonwood Seed', type: 'seed', price: 15, rarity: 'Common', description: 'A common seed for a fragrant tree.' },
    'screaming_lotus_seed': { name: 'Screaming Lotus Seed', type: 'seed', price: 15, rarity: 'Common', description: 'A common seed that seems to vibrate.' },

    // --- Uncommon ---
    'blackleaf_seed': { name: 'Blackleaf Seed', type: 'seed', price: 50, rarity: 'Uncommon', description: 'An uncommon seed for a plant with dark, mysterious leaves.' },
    'brineflower_seed': { name: 'Brineflower Seed', type: 'seed', price: 100, rarity: 'Uncommon', description: 'An uncommon seed for a salt-tolerant flower.' },
    'dragon_chili_seed': { name: 'Dragon Chili Seed', type: 'seed', price: 50, rarity: 'Uncommon', description: 'An uncommon seed for an intensely hot chili.' },
    'fulgurbloom_seed': { name: 'Fulgurbloom Seed', type: 'seed', price: 50, rarity: 'Uncommon', description: 'An uncommon seed that crackles with faint energy.' },
    'ground_tater_seed': { name: 'Ground Tater Seed', type: 'seed', price: 50, rarity: 'Uncommon', description: 'An uncommon seed for a starchy tuber.' },
    'jet_pepper_seed': { name: 'Jet Pepper Seed', type: 'seed', price: 50, rarity: 'Uncommon', description: 'An uncommon seed for a spicy pepper.' },
    'koriandre_seed': { name: 'Koriandre Seed', type: 'seed', price: 50, rarity: 'Uncommon', description: 'An uncommon seed for a pungent herb.' },
    'lantern_rose_seed': { name: 'Lantern Rose Seed', type: 'seed', price: 50, rarity: 'Uncommon', description: 'An uncommon seed for a flower that glows faintly.' },
    'orchidvine_seed': { name: 'Orchidvine Seed', type: 'seed', price: 50, rarity: 'Uncommon', description: 'An uncommon seed for a climbing vine with exotic fruit.' },
    'sealotus_lily_seed': { name: 'Sealotus Lily Seed', type: 'seed', price: 50, rarity: 'Uncommon', description: 'An uncommon seed for a beautiful water lily.' },
    'sunshine_flower_seed': { name: 'Sunshine Flower Seed', type: 'seed', price: 50, rarity: 'Uncommon', description: 'An uncommon seed for a bright, cheerful flower.' },
    'sweet_dandelion_seed': { name: 'Sweet Dandelion Seed', type: 'seed', price: 50, rarity: 'Uncommon', description: 'An uncommon seed for a surprisingly tasty weed.' },

    // --- Rare ---
    'blood_peach_sapling': { name: 'Blood Peach Sapling', type: 'sapling', price: 250, rarity: 'Rare', description: 'A rare sapling for a tree that produces deep red, life-giving peaches.' },
    'crystal_apple_sapling': { name: 'Crystal Apple Sapling', type: 'sapling', price: 250, rarity: 'Rare', description: 'A rare sapling that will grow into a tree bearing crystalline apples.' },
    'exploding_citrus_sapling': { name: 'Exploding Citrus Sapling', type: 'sapling', price: 250, rarity: 'Rare', description: 'A rare sapling for a tree with... volatile fruit.' },
    'ice_cherry_sapling': { name: 'Ice Cherry Sapling', type: 'sapling', price: 250, rarity: 'Rare', description: 'A rare sapling that grows cherries with a chilling effect.' },
    'maizemother_seed': { name: 'Maizemother Seed', type: 'seed', price: 150, rarity: 'Rare', description: 'A rare seed for a massive, multi-colored corn.' }
};

// =============================================================================
// SECTION 8: CONSOLIDATED ITEMS DICTIONARY
// =============================================================================

const ITEMS = {
    ...RECIPES,
    ...POTIONS,
    ...COMBAT_CONSUMABLES,
    ...INGREDIENTS,
    ...SPECIAL_ITEMS,
    ...KEY_ITEMS,
    ...GARDEN_ITEMS
};

// =============================================================================
// SECTION 9: GARDENING GROWTH TABLE
// =============================================================================

const GROWTH_TIME_COMMON   = 15 * 60 * 1000;      // 15 minutes
const GROWTH_TIME_UNCOMMON = 60 * 60 * 1000;      // 1 hour
const GROWTH_TIME_RARE     = 3 * 60 * 60 * 1000;  // 3 hours

const SEEDS = {
    // --- Common (15 minutes) ---
    'beetsnip_seed': { growsInto: 'beetsnip_carrot', growthTime: GROWTH_TIME_COMMON, harvestEmoji: '🥕' },
    'blackwheat_seed': { growsInto: 'blackwheat', growthTime: GROWTH_TIME_COMMON, harvestEmoji: '🌾' },
    'cinnamonwood_seed': { growsInto: 'cinnamonwood_log', growthTime: GROWTH_TIME_COMMON, harvestEmoji: '🍂' },
    'screaming_lotus_seed': { growsInto: 'screaming_lotus', growthTime: GROWTH_TIME_COMMON, harvestEmoji: '🌸' },

    // --- Uncommon (1 hour) ---
    'blackleaf_seed': { growsInto: 'blackleaf', growthTime: GROWTH_TIME_UNCOMMON, harvestEmoji: '🍃' },
    'brineflower_seed': { growsInto: 'brineflower_leaf', growthTime: GROWTH_TIME_UNCOMMON, harvestEmoji: '🧂' },
    'dragon_chili_seed': { growsInto: 'dragon_chili', growthTime: GROWTH_TIME_UNCOMMON, harvestEmoji: '🔥' },
    'fulgurbloom_seed': { growsInto: 'fulgurbloom', growthTime: GROWTH_TIME_UNCOMMON, harvestEmoji: '⚡' },
    'ground_tater_seed': { growsInto: 'ground_tater', growthTime: GROWTH_TIME_UNCOMMON, harvestEmoji: '🥔' },
    'jet_pepper_seed': { growsInto: 'jet_pepper', growthTime: GROWTH_TIME_UNCOMMON, harvestEmoji: '🌶️' },
    'koriandre_seed': { growsInto: 'koriandre_sprig', growthTime: GROWTH_TIME_UNCOMMON, harvestEmoji: '🌿' },
    'lantern_rose_seed': { growsInto: 'lantern_rose', growthTime: GROWTH_TIME_UNCOMMON, harvestEmoji: '🌹' },
    'orchidvine_seed': { growsInto: 'orchidvine_fruit', growthTime: GROWTH_TIME_UNCOMMON, harvestEmoji: '🍇' },
    'sealotus_lily_seed': { growsInto: 'sealotus_pad', growthTime: GROWTH_TIME_UNCOMMON, harvestEmoji: '💮' },
    'sunshine_flower_seed': { growsInto: 'sunshine_flower', growthTime: GROWTH_TIME_UNCOMMON, harvestEmoji: '🌻' },
    'sweet_dandelion_seed': { growsInto: 'sweet_dandelion', growthTime: GROWTH_TIME_UNCOMMON, harvestEmoji: '🌼' },

    // --- Rare (3 hours) ---
    'blood_peach_sapling': { growsInto: 'blood_peach', growthTime: GROWTH_TIME_RARE, harvestEmoji: '🍑' },
    'crystal_apple_sapling': { growsInto: 'crystal_apple', growthTime: GROWTH_TIME_RARE, harvestEmoji: '🍏' },
    'exploding_citrus_sapling': { growsInto: 'exploding_citrus', growthTime: GROWTH_TIME_RARE, harvestEmoji: '🍋' },
    'ice_cherry_sapling': { growsInto: 'ice_cherry', growthTime: GROWTH_TIME_RARE, harvestEmoji: '🍒' },
    'maizemother_seed': { growsInto: 'maizemother_cob', growthTime: GROWTH_TIME_RARE, harvestEmoji: '🌽' }
};