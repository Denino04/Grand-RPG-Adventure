// data_bestiary.js
// Complete 5-Tier Bestiary lore compendium (34 species x 5 chapters = 170 entries),
// 34 species Mastery Keepsake Key Items, and Research Point / Mastery progression helpers.
// Betty's Tier 5 Mastery hand-in dialogues live in BETTY_DIALOGUE.mastery_handins (data_dialogue.js).
// Load order: after data_items.js and data_dialogue.js.

// =============================================================================
// SECTION 1: BESTIARY CONFIGURATION & TIER METADATA
// =============================================================================

const BESTIARY_CONFIG = {
    rpByRarity: {
        common: 1,
        uncommon: 2,
        rare: 4,
        epic: 8,
        legendary: 15,
        boss: 25
    },
    variantDiscoveryBonus: 10,
    mobThresholds: [1, 50, 200, 500, 1000],
    bossThresholds: [1, 2, 5, 10, 20],
    bossSpecies: ['andromatheus', 'adamantis', 'hercelaus', 'aurum_aegis', 'talos', 'zeus'],
    excludedSpecies: ['obsidian_pillar', 'aurum_aegis_copy'],
    masteryBonus: {
        mob:  { damage: 0.05, gold: 0.05, loot: 0.05 },
        boss: { damage: 0.10, gold: 0.10, loot: 0.10 }
    },
    tierMeta: [
        { tier: 1, voice: 'Novice Scout',                 color: 'text-slate-300',   border: 'border-l-slate-400' },
        { tier: 2, voice: 'Seasoned Adventurer',          color: 'text-emerald-300', border: 'border-l-emerald-400' },
        { tier: 3, voice: 'Veteran Slayer',               color: 'text-sky-300',     border: 'border-l-sky-400' },
        { tier: 4, voice: 'Archivist of the Eight Towers', color: 'text-purple-300', border: 'border-l-purple-400' },
        { tier: 5, voice: 'Mythic Chronicle',             color: 'text-amber-300',   border: 'border-l-amber-400' }
    ]
};

// =============================================================================
// SECTION 2: 34 SPECIES MASTERY KEEPSAKE KEY ITEMS
// Automatically merged into KEY_ITEMS & ITEMS so tooltips and Inventory work seamlessly.
// =============================================================================

const BESTIARY_RELICS = {
    // Wilderness — Tier 1
    'relic_goblin': {
        name: 'Notched Ear-Tally Ledger', type: 'key', price: 0, rarity: 'Uncommon', icon: '📓',
        isBestiaryRelic: true, speciesKey: 'goblin',
        description: 'Betty’s indexed ledger of goblin raid signals and tunnel whistles. Grants +5% Damage, Gold, and Loot Drop Chance vs. Goblins.'
    },
    'relic_rabid_rabbit': {
        name: 'Lucky Bite-Scarred Foot', type: 'key', price: 0, rarity: 'Uncommon', icon: '🐾',
        isBestiaryRelic: true, speciesKey: 'rabid_rabbit',
        description: 'A charm wrapped in copper wire that steadies your nerves against lunging lagomorphs. Grants +5% Damage, Gold, and Loot Drop Chance vs. Rabid Rabbits.'
    },
    'relic_slime': {
        name: 'Crystallized Gel Sample', type: 'key', price: 0, rarity: 'Uncommon', icon: '🧫',
        isBestiaryRelic: true, speciesKey: 'slime',
        description: 'A sealed prism jar holding iridescent, stabilized ooze. Grants +5% Damage, Gold, and Loot Drop Chance vs. Slimes.'
    },
    'relic_skeleton': {
        name: 'Rib-Bone Resonance Fork', type: 'key', price: 0, rarity: 'Uncommon', icon: '🦴',
        isBestiaryRelic: true, speciesKey: 'skeleton',
        description: 'Hummed against steel, it rattles necrotic bindings loose. Grants +5% Damage, Gold, and Loot Drop Chance vs. Skeletons.'
    },

    // Wilderness — Tier 2
    'relic_bandit': {
        name: 'Cocytus Convict List', type: 'key', price: 0, rarity: 'Rare', icon: '📜',
        isBestiaryRelic: true, speciesKey: 'bandit',
        description: 'A tattered bounty roll annotated with every highwayman gang’s habits and blind spots. Grants +5% Damage, Gold, and Loot Drop Chance vs. Bandits.'
    },
    'relic_dire_wolf': {
        name: 'Silver-Bound Fang Pendant', type: 'key', price: 0, rarity: 'Rare', icon: '🦷',
        isBestiaryRelic: true, speciesKey: 'dire_wolf',
        description: 'Carved from an alpha’s canine; wolves instinctively hesitate before your stride. Grants +5% Damage, Gold, and Loot Drop Chance vs. Dire Wolves.'
    },
    'relic_giant_rat': {
        name: 'Granary Inspector’s Whistle', type: 'key', price: 0, rarity: 'Rare', icon: '📯',
        isBestiaryRelic: true, speciesKey: 'giant_rat',
        description: 'Emits a piercing ultrasonic whine that rattles vermin nerves. Grants +5% Damage, Gold, and Loot Drop Chance vs. Giant Rats.'
    },
    'relic_armored_zombie': {
        name: 'Rusted Gorget Rivet', type: 'key', price: 0, rarity: 'Rare', icon: '🔩',
        isBestiaryRelic: true, speciesKey: 'armored_zombie',
        description: 'A marked plate-pin mapping the exact weak seams of ancient infantry mail. Grants +5% Damage, Gold, and Loot Drop Chance vs. Armored Zombies.'
    },

    // Wilderness — Tier 3
    'relic_orc_berserker': {
        name: 'Cracked War-Tusk Token', type: 'key', price: 0, rarity: 'Rare', icon: '🐗',
        isBestiaryRelic: true, speciesKey: 'orc_berserker',
        description: 'A blood-stained tusk notched with berserker breathing rhythms. Grants +5% Damage, Gold, and Loot Drop Chance vs. Orc Berserkers.'
    },
    'relic_cave_spider': {
        name: 'Glass Spinneret Vial', type: 'key', price: 0, rarity: 'Rare', icon: '🕸️',
        isBestiaryRelic: true, speciesKey: 'cave_spider',
        description: 'Filled with anti-adhesive silk oil formulated by Betty. Grants +5% Damage, Gold, and Loot Drop Chance vs. Cave Spiders.'
    },
    'relic_cockatrice': {
        name: 'Smoked-Glass Eyeshade', type: 'key', price: 0, rarity: 'Rare', icon: '🕶️',
        isBestiaryRelic: true, speciesKey: 'cockatrice',
        description: 'Tinted quartz lenses calibrated to refract petrifying glares. Grants +5% Damage, Gold, and Loot Drop Chance vs. Cockatrices.'
    },
    'relic_necromancer': {
        name: 'Severed Phylactery Link', type: 'key', price: 0, rarity: 'Epic', icon: '📿',
        isBestiaryRelic: true, speciesKey: 'necromancer',
        description: 'A snapped bronze chain that disrupts bone-weaving incantations. Grants +5% Damage, Gold, and Loot Drop Chance vs. Necromancers.'
    },

    // Wilderness — Tier 4
    'relic_one_eyed_troll': {
        name: 'Tallow-Sealed Eye Sketch', type: 'key', price: 0, rarity: 'Epic', icon: '👁️',
        isBestiaryRelic: true, speciesKey: 'one_eyed_troll',
        description: 'Annotated depth-perception charts revealing every blind angle of cyclopean brutes. Grants +5% Damage, Gold, and Loot Drop Chance vs. One-Eyed Trolls.'
    },
    'relic_unicorn': {
        name: 'Woven Silver Mane Braid', type: 'key', price: 0, rarity: 'Epic', icon: '🦄',
        isBestiaryRelic: true, speciesKey: 'unicorn',
        description: 'Hums softly with old forest vows, calming corrupted purity. Grants +5% Damage, Gold, and Loot Drop Chance vs. Unicorns.'
    },
    'relic_chimera': {
        name: 'Tri-Seal Alchemical Sketch', type: 'key', price: 0, rarity: 'Epic', icon: '⚗️',
        isBestiaryRelic: true, speciesKey: 'chimera',
        description: 'Betty’s diagram of the three-headed circulatory crossroads. Grants +5% Damage, Gold, and Loot Drop Chance vs. Chimeras.'
    },
    'relic_living_armor': {
        name: 'Heraldic Gauntlet Pin', type: 'key', price: 0, rarity: 'Epic', icon: '🛡️',
        isBestiaryRelic: true, speciesKey: 'living_armor',
        description: 'An enchanted fastening pin that resonates with hollow-plate spirits. Grants +5% Damage, Gold, and Loot Drop Chance vs. Living Armors.'
    },

    // Wilderness — Tier 5
    'relic_mountain_goliath': {
        name: 'Seismic Plumb-Bob', type: 'key', price: 0, rarity: 'Legendary', icon: '🪨',
        isBestiaryRelic: true, speciesKey: 'mountain_goliath',
        description: 'A basalt counterweight that trembles a heartbeat before a colossus swings. Grants +5% Damage, Gold, and Loot Drop Chance vs. Mountain Goliaths.'
    },
    'relic_livyatan': {
        name: 'Abyssal Barometer Dial', type: 'key', price: 0, rarity: 'Legendary', icon: '🧭',
        isBestiaryRelic: true, speciesKey: 'livyatan',
        description: 'Clicks furiously whenever space thins around a swimming leviathan. Grants +5% Damage, Gold, and Loot Drop Chance vs. Livyatans.'
    },
    'relic_dragon': {
        name: 'Charred Scale Rubbing', type: 'key', price: 0, rarity: 'Legendary', icon: '🐉',
        isBestiaryRelic: true, speciesKey: 'dragon',
        description: 'An ink-and-ash anatomical map of a true wyrm’s ventral scale seams. Grants +5% Damage, Gold, and Loot Drop Chance vs. Dragons.'
    },
    'relic_dullahan': {
        name: 'Black-Wax Death Warrant', type: 'key', price: 0, rarity: 'Legendary', icon: '🕯️',
        isBestiaryRelic: true, speciesKey: 'dullahan',
        description: 'An unsigned warrant sealed in cold soot; even the headless respect its ink. Grants +5% Damage, Gold, and Loot Drop Chance vs. Dullahans.'
    },

    // Olympus Mons — Regular Mobs
    'relic_thunder_cultist': {
        name: 'Shattered Storm Rosary', type: 'key', price: 0, rarity: 'Epic', icon: '⚡',
        isBestiaryRelic: true, speciesKey: 'thunder_cultist',
        description: 'Insulated copper prayer beads recording the cadence of summit litanies. Grants +5% Damage, Gold, and Loot Drop Chance vs. Thunder Cultists.'
    },
    'relic_lightning_ram': {
        name: 'Grounded Brass Shepherd Bell', type: 'key', price: 0, rarity: 'Epic', icon: '🔔',
        isBestiaryRelic: true, speciesKey: 'lightning_ram',
        description: 'Its dull clang breaks the charge-gathering gallop of storm rams. Grants +5% Damage, Gold, and Loot Drop Chance vs. Lightning Rams.'
    },
    'relic_flying_harpy': {
        name: 'Weighted Gale-Plume', type: 'key', price: 0, rarity: 'Epic', icon: '🪶',
        isBestiaryRelic: true, speciesKey: 'flying_harpy',
        description: 'A trimmed flight feather that reads summit downdrafts before a dive. Grants +5% Damage, Gold, and Loot Drop Chance vs. Flying Harpies.'
    },
    'relic_copper_golem': {
        name: 'Stamped Conduit Blueprint', type: 'key', price: 0, rarity: 'Epic', icon: '⚙️',
        isBestiaryRelic: true, speciesKey: 'copper_golem',
        description: 'A grease-stained schematic marking every uninsulated joint in bronze automatons. Grants +5% Damage, Gold, and Loot Drop Chance vs. Copper Golems.'
    },
    'relic_cloud_giant': {
        name: 'Bottled Summit Cumulus', type: 'key', price: 0, rarity: 'Legendary', icon: '☁️',
        isBestiaryRelic: true, speciesKey: 'cloud_giant',
        description: 'A tiny swirling thunderhead trapped in quartz that predicts giant strides. Grants +5% Damage, Gold, and Loot Drop Chance vs. Cloud Giants.'
    },
    'relic_thunderbird': {
        name: 'Static-Damped Quill', type: 'key', price: 0, rarity: 'Legendary', icon: '🌩️',
        isBestiaryRelic: true, speciesKey: 'thunderbird',
        description: 'Betty bound this glowing pinion in wax so it sparks whenever raptors circle overhead. Grants +5% Damage, Gold, and Loot Drop Chance vs. Thunderbirds.'
    },
    'relic_holy_chimera': {
        name: 'Gilded Ichor Filter', type: 'key', price: 0, rarity: 'Legendary', icon: '🏆',
        isBestiaryRelic: true, speciesKey: 'holy_chimera',
        description: 'A fine silver sieve capable of separating divine radiance from venomous bile. Grants +5% Damage, Gold, and Loot Drop Chance vs. Holy Chimeras.'
    },
    'relic_thunderbolt_war_machine': {
        name: 'Decommissioned Firing Key', type: 'key', price: 0, rarity: 'Legendary', icon: '🗝️',
        isBestiaryRelic: true, speciesKey: 'thunderbolt_war_machine',
        description: 'A heavy brass ordnance key etched with Olympus Mons siege-codes. Grants +5% Damage, Gold, and Loot Drop Chance vs. Thunderbolt War Machines.'
    },

    // Olympus Mons — Unique Bosses
    'relic_andromatheus': {
        name: 'Cooled Promethean Link', type: 'key', price: 0, rarity: 'Legendary', icon: '⛓️',
        isBestiaryRelic: true, speciesKey: 'andromatheus',
        description: 'A quenched iron chain-link that still smells of stolen fire. Grants +10% Damage, Gold, and Loot Drop Chance vs. Andromatheus.'
    },
    'relic_adamantis': {
        name: 'Polished Obsidian Core Chip', type: 'key', price: 0, rarity: 'Legendary', icon: '🗿',
        isBestiaryRelic: true, speciesKey: 'adamantis',
        description: 'A mirror-black mineral slice tuned to the fracture planes of living basalt. Grants +10% Damage, Gold, and Loot Drop Chance vs. Adamantis.'
    },
    'relic_hercelaus': {
        name: 'Eight-Labor Knotwork Cord', type: 'key', price: 0, rarity: 'Legendary', icon: '🦁',
        isBestiaryRelic: true, speciesKey: 'hercelaus',
        description: 'Eight braided threads charting every elemental shift of the Immortal Beast. Grants +10% Damage, Gold, and Loot Drop Chance vs. Hercelaus.'
    },
    'relic_aurum_aegis': {
        name: 'Refracted Fractal Prism', type: 'key', price: 0, rarity: 'Legendary', icon: '💠',
        isBestiaryRelic: true, speciesKey: 'aurum_aegis',
        description: 'Splits golden light into nine angles, exposing the real core behind every illusion. Grants +10% Damage, Gold, and Loot Drop Chance vs. Aurum-Aegis.'
    },
    'relic_talos': {
        name: 'Engraved Bronze Heel-Pin', type: 'key', price: 0, rarity: 'Legendary', icon: '🦾',
        isBestiaryRelic: true, speciesKey: 'talos',
        description: 'A replica of the single rivet sealing a titan’s molten ichor vein. Grants +10% Damage, Gold, and Loot Drop Chance vs. Talos.'
    },
    'relic_zeus': {
        name: 'Vitrified Storm-Glass Vial', type: 'key', price: 0, rarity: 'Legendary', icon: '⚡',
        isBestiaryRelic: true, speciesKey: 'zeus',
        description: 'Summit sand fused into crystal by the Eternal Storm’s dying bolt. Grants +10% Damage, Gold, and Loot Drop Chance vs. Zeus.'
    }
};

// Merge Bestiary Mastery Keepsakes directly into global KEY_ITEMS and ITEMS registries
if (typeof KEY_ITEMS !== 'undefined') Object.assign(KEY_ITEMS, BESTIARY_RELICS);
if (typeof ITEMS !== 'undefined') Object.assign(ITEMS, BESTIARY_RELICS);

// =============================================================================
// SECTION 3: 34 SPECIES x 5 TIERS LORE COMPENDIUM
// =============================================================================

const BESTIARY_DATA = {
    // -------------------------------------------------------------------------
    // WILDERNESS — TIER 1
    // -------------------------------------------------------------------------
    'goblin': {
        relicKey: 'relic_goblin',
        entries: [
            "Short, green, loud, and carrying knives rustier than my grandfather’s shovel. One jumped out of a bush screaming about my boots. Hit them first before three more crawl out of the ferns.",
            "Goblins nest in shallow root-warrens beneath the Whispering Forest. They scavenge iron scrap, brew sour wild wine from frostberries, and trade shiny trinkets with Bandit fences. Their ears fetch coin at the General Store because local apothecaries distill them for mana-tonic stimulants.",
            "Watch their shoulders, not their blades—goblins telegraph every slash with a wild hop. Individually brittle, their real threat is pack crowding and chipped-shield parries. Higher-caste Hobgoblins keep their guard up; break their footing early and never let a Chieftain rally stragglers.",
            "Tower archives classify Cocytan goblins as hyper-adaptive subterranean humanoids whose rapid breeding cycles spike whenever ley-line frost recedes. Their cartilaginous ears act as low-frequency resonance cones, explaining both their uncanny tunnel acoustics and their efficacy in Kiky’s mana formulations.",
            "Empires freeze and shatter, yet the goblin endures in the cracks between stones. Call them vermin if you wish—generations of kings have fallen to a rusty blade held by small, desperate hands that refused to let winter claim them."
        ]
    },
    'rabid_rabbit': {
        relicKey: 'relic_rabid_rabbit',
        entries: [
            "Do NOT try to pet the fluffy snow-white bunnies! One bit straight through my leather boot-toe and hopped three tiles across the clearing before I could even draw my weapon!",
            "What townsfolk call ‘rabid’ rabbits are actually frost-frenzied lagomorphs driven mad by nutrient scarcity during the long thaw. They burrow near root vegetables and carrion alike; despite their terrifying teeth, their meat makes an unexpectedly tender, protein-rich stew.",
            "Speed is their entire arsenal. At three tiles per bound, they close distance faster than most heavy-armored fighters expect. Stand behind obstacles or use reach weapons so they run into your swing instead of tearing at your ankles.",
            "Eight Towers dissections reveal hypertrophied adrenal glands saturated with trace ambient mana. In rare ‘Death’ and ‘Worldeating’ specimens, metabolic overheating grants explosive muscle twitch at the cost of a shortened, perpetually famished lifespan.",
            "In the quiet white of Cocytus, innocence is the cruelest disguise. Even the smallest heartbeat in the snow can carry the hunger of a wolf when the cold refuses to loosen its grip."
        ]
    },
    'slime': {
        relicKey: 'relic_slime',
        entries: [
            "It looks like a puddle of blue jelly until it melts the sole of your boot. Swords feel weird swinging through it—like punching cold pudding that spits magic back at you.",
            "Slimes ooze slowly across damp cellar floors and mossy glades, dissolving fallen leaves, rusted iron, and careless rodents. Alchemists pay steadily for Slime Globs because their elastic membrane binds volatile reagents into stable potions.",
            "Don’t let their glacial one-tile crawl fool you: slimes strike with magical force, bypassing thin physical leather. Keep your Magic Defense up or burst them with elemental spells before they surround you in tight corridors.",
            "Strictly speaking, Cocytan slimes are single-nucleus arcane colloids—living pockets of condensed aether held in semi-permeable mucilage. Chromatic and Golden mutations occur when a colony digests enchanted ore veins, refracting ambient spells through their jelly core.",
            "Before bone, before breath, there was only hunger suspended in water. The slime asks no throne and fears no winter; it simply waits for all solid things to soften and return to the soup."
        ]
    },
    'skeleton': {
        relicKey: 'relic_skeleton',
        entries: [
            "Walking bones! Walking, rattling bones with swords! Worse, I smashed one into a pile of ribs and the awful thing just clicked itself back together and swung at me again!",
            "Animated skeletons haunt the Sunken Catacombs and forgotten skirmish fields. They wear whatever rusted steel they died holding, and occasionally clutch pulsing Undying Hearts or chipped arcane orbs prized by town mages.",
            "Always count on a second wind: every skeleton reforms once at half health unless finished by Light magic with Divine Blessing. Save a light poke for their final sliver of health, or bring Light infusions to hit their 1.5x Undead weakness cleanly.",
            "Without marrow or sinew, skeletal locomotion relies entirely on taut necrotic filament anchored along the spine. When shattered, residual kinetic memory snaps the major joints back into alignment exactly once before the binding thread burns out.",
            "Even stripped of flesh, name, and warmth, the old soldiers of Cocytus still remember the drill. Break their bones gently—they are only echoing the last order anyone ever gave them."
        ]
    },

    // -------------------------------------------------------------------------
    // WILDERNESS — TIER 2
    // -------------------------------------------------------------------------
    'bandit': {
        relicKey: 'relic_bandit',
        entries: [
            "Not monsters—just desperate thugs with crossbows and daggers hiding in the caves! They shoot from four tiles away and drink health potions right out of their own belts.",
            "Cocytan bandits are mostly deserters, debt-runners, and ex-miners who camp along the cave trade routes. They hoard Wild Wine, stolen militia steel, and leather armor, trading silently with the Black Market after dark.",
            "Never trade arrows in the open against a Bandit firing from Range 4. Use cave rock formations to break their line of sight, close the gap in one sprint, and punish their thin defense before a Bandit Captain flanks you.",
            "Sociological surveys from the Eight Towers show bandit hierarchies mirror frontier guild ranks, rising from coerced ‘slaves’ to ruthless Underground Lords. Their survival in sub-zero caves depends on stolen alchemical warmers and disciplined watch rotations.",
            "Hunger wears a human face more often than fangs. Every outlaw in those caves was once a citizen who decided the frost outside was kinder than the coin-counters inside the walls."
        ]
    },
    'dire_wolf': {
        relicKey: 'relic_dire_wolf',
        entries: [
            "Huge grey wolves the size of ponies! They cross half the battlefield in one lunge and their teeth go straight through traveler’s cloth.",
            "Dire wolves stalk the Deserted Warzone in tight family packs, scavenging fallen beasts and raiders. Their coarse pelts line half the winter cloaks in town, while cooks tenderize their gamy steaks with heavy spices for primal strength buffs.",
            "Like rabid rabbits, dire wolves boast three-tile speed, but pack double the vitality. Deny them flanking lanes using terrain, or slow them with Water and Caltrops—once pinned in melee, their low flat defense folds quickly.",
            "Biological comparisons place the Cocytan Dire Wolf closer to pre-thaw tundra apex predators than ordinary hounds. Alpha and Crimson Moon specimens display heightened mana-iron density in their claws, explaining their uncanny endurance in blizzards.",
            "When the wind howls across an empty battlefield, the wolves answer first. They do not hate the traveler; they simply enforce the oldest law of the north: keep pace with the pack, or feed it."
        ]
    },
    'giant_rat': {
        relicKey: 'relic_giant_rat',
        entries: [
            "Rats the size of hounds! They scurry everywhere at three tiles a turn and swarm before you can swing twice. Smells awful, too.",
            "Thriving in bandit middens and damp warzone trenches, giant rats breed explosively around discarded rations. Though most townsfolk consider rat tails worthless junk, frugal alchemists actually rely on them as secondary stabilizers for home-brewed healing draughts.",
            "Low defense and modest health make giant rats prime targets for AoE sweeps and cleaves. Never waste expensive single-target bursts on a common pack—bait them into a tight cluster and wipe them in one stroke.",
            "Mutation records from the Eight Towers trace ‘Radioactive’ and ‘Monstrous’ giant rats directly to alchemical runoff dumped beneath old frontier ruins. Their rapid cellular turnover absorbs mutagenic essence without killing the host.",
            "Civilization builds granite walls and gilded granaries, yet beneath every cornerstone, bright little eyes wait in the dark for the mortar to crack."
        ]
    },
    'armored_zombie': {
        relicKey: 'relic_armored_zombie',
        entries: [
            "Slow as molasses, wearing rusted chainmail, and somehow hits with creepy purple magic! Worse, it got back up after I knocked it down!",
            "Armored zombies are the preserved corpses of frontier infantry who perished in the Deserted Warzone. Still buckled into padded leather and mail, they shamble endlessly toward living warmth, guarding corroded blades and occasional Undying Hearts.",
            "They crawl at only one tile per turn, making them helpless against kiting, bows, and spells—just respect their magical damage type and heavy early armor. Bring Light damage to exploit their 1.5x Undead weakness and stop their 50% revival.",
            "Unlike dry skeletons, armored zombies retain bloated, mana-fermented musculature. The necrotic gas trapped beneath their breastplates discharges upon impact, explaining why their clumsy fists bruise the spirit as harshly as the bone.",
            "Rust fused the visor shut decades ago, yet the oath inside the iron refuses to expire. They march one slow step at a time toward a war whose banners rotted before you were born."
        ]
    },

    // -------------------------------------------------------------------------
    // WILDERNESS — TIER 3
    // -------------------------------------------------------------------------
    'orc_berserker': {
        relicKey: 'relic_orc_berserker',
        entries: [
            "Massive, furious, and swinging slabs of obsidian and bone! Halfway through the fight its eyes turned blood-red and it started swinging WAY harder!",
            "Orc warbands roam the Necropolis outskirts and Hidden Oasis, valuing personal scars over coin. Their dense livers are prized across Cocytus as potent alchemical catalysts for condensed mana draughts, and their smiths hammer brutal bone clubs and volcanic axes.",
            "Watch their health bar closely: once an Orc Berserker drops below 50% HP, it triggers Enrage (+1 attack die), BUT also takes DOUBLE (2x) damage from every source! Save your heaviest burst art for the moment it enrages and delete it before it swings.",
            "Eight Towers physiology reports link Orcish Enrage to a controlled vascular flood—sacrificing pain receptors and defensive tension to double kinetic output. Warriors who master this state without dying ascend into Bloodlust Warlords and Overlords.",
            "To an Orc Berserker, caution is merely an insult to the opponent. They meet death with an open chest and a roaring laugh, asking only that you swing hard enough to make the scar worth telling."
        ]
    },
    'cave_spider': {
        relicKey: 'relic_cave_spider',
        entries: [
            "Huge hairy legs and spitting green webs from three tiles away! Got poisoned twice before I even reached it—never leave town without a Natural Antidote!",
            "Giant cave spiders drape luminous silk across the Hidden Oasis palms and deep mine shafts. Harvesters risk paralysis and venom burns to collect their glands, which fetch high prices from poison-makers and potion brewers alike.",
            "They love shooting Poison Webs from Range 3, inflicting a nasty 5-turn HP-percent toxin scaled down by your Stamina. Stack Debuff Resistance, bring Natural Antidotes or Cleansing spells, and rush them down before multiple webs overlap.",
            "Arachnid venom glands in Cocytus synthesize a dual-stage neuro-hemotoxin stabilized by trace void mana. Silksinger and Queen Guardian broods weave webs strong enough to suspend armored adventurers twenty feet above rocky ledges.",
            "Eight patient eyes watch from the canopy, measuring every hurried footstep. In the quiet places of the world, the web is already spun long before the traveler realizes they are tangled."
        ]
    },
    'cockatrice': {
        relicKey: 'relic_cockatrice',
        entries: [
            "It’s a flying angry chicken with reptile scales—and it turned me into a literal STATUE! I couldn’t move for two turns while it pecked my helmet!",
            "Cockatrices roost on sunlit cliffs near the Hidden Oasis and Typhon’s Jaw. Strangely enough, once properly butchered, their meat tastes completely identical to ordinary farm chicken—while their venom glands are coveted for stone-hardening alchemy and crafting the Eye of Medusa.",
            "They fly three tiles per turn over obstacles, deal Magical damage, and carry a scaling Petrification glare. Pack Anti-Paralytic Needles, raise your Magic Defense and Debuff Resistance, and avoid letting flying flocks corner you.",
            "Arcane taxonomists classify the Cockatrice as an arrested draconic offshoot—evidenced by legendary ‘Failed Drake Quetzalcoatlus’ elders. Their optic nerves project a short-range telluric pulse that calcifies living tissue on contact.",
            "Never laugh at a creature for wearing feathers instead of scales. The oldest pride of dragonkind still smolders behind those yellow eyes, turning mockery straight to limestone."
        ]
    },
    'necromancer': {
        relicKey: 'relic_necromancer',
        entries: [
            "Cowled mage standing five tiles back flinging spells—and the moment I got them down to half health, they raised a Skeleton right in my face!",
            "Necromancers congregate in the Silent City and ancient mausoleums, hoarding grimoires, mana draughts, and Undying Hearts. Many are banished apprentices from the Eight Towers who traded their warmth for dominion over bone.",
            "Expect summons at 50% HP (1 Skeleton) and 10% HP (2 Skeletons), matching the Necromancer’s own rarity! Their 30% Spell Resistance shrugs off casual magic, so burst them past 50% straight to zero with physical gap-closers or Light strikes (1.5x vs. Undead).",
            "High-tier Necromancers—such as the Hands of Hades—partially sever their own vital anchors, earning an Undead classification and a single 50% self-revival. Only Light magic paired with Divine Blessing permanently snaps their tether.",
            "Every scholar asks what lies beyond the final breath. The Necromancer simply grew tired of waiting for an answer and dragged the silent witnesses back to the lectern."
        ]
    },

    // -------------------------------------------------------------------------
    // WILDERNESS — TIER 4
    // -------------------------------------------------------------------------
    'one_eyed_troll': {
        relicKey: 'relic_one_eyed_troll',
        entries: [
            "Huge one-eyed brute in the Ringed City. Slow as a boulder, until its single eye started glowing bright gold and its club ignored ALL of my armor!",
            "One-Eyed Trolls claim fortified ruins and mountain passes, hammering giants’ bones into clubs. Alchemists prize their thick green Troll Blood as the supreme Tier 3 regenerative catalyst capable of mending near-fatal wounds.",
            "They only walk one tile per turn—so kite them ruthlessly! The moment their eye flares with Ultra Focus, their next three attacks deal True Damage ignoring flat defense and gear mitigation. Dodge, Parry, or stay out of melee range until those three swings expire.",
            "Tower anatomists observe that cyclopean optical chambers focus ambient kinetic mana like a burning lens. While depth perception suffers at range, an Ultra-Focused strike channels sheer structural precision directly through plate steel.",
            "One eye sees less of the world, yet sees that single point with terrible clarity. Step lightly around the cyclops—when its gaze narrows onto you, even adamantine forgets it is solid."
        ]
    },
    'unicorn': {
        relicKey: 'relic_unicorn',
        entries: [
            "Wait—aren’t unicorns supposed to be peaceful?! This one galloped three tiles across the Secret Garden, blasted me with magic, and healed itself and its friends!",
            "Corrupted by Cocytus’s harsh ambient mana, territorial unicorns patrol the Secret Garden and Typhon’s Jaw. Their shattered horn fragments power purifying shields and holy halberds, while master chefs sear their fillet into the legendary Steak of Divine Power.",
            "Never leave a wounded Unicorn alive alongside allies: below 50% HP, it radiates a 20–40% Max HP AoE heal to itself and nearby monsters within 2 tiles! Focus-fire Unicorns first or burst them from above half health in a single turn.",
            "A Unicorn’s spiral horn functions as a living photonic tuning fork, drawing raw light from the atmosphere to knit damaged cells across short distances. Alicorn and Prismatic Progenitor lineages exhibit 25% innate spell resistance.",
            "Purity does not mean gentleness. In a frozen land that breaks everything soft, the last holy beasts learned to wear their radiance like a spear."
        ]
    },
    'chimera': {
        relicKey: 'relic_chimera',
        entries: [
            "Lion body, wings, three angry heads, shoots magic from three tiles away, AND its poison drained a fifth of my health every turn! I barely made it out!",
            "Territorial apex monstrosities nesting in Typhon’s Jaw, Chimeras soar three tiles at a bound over jagged ridges. Their razor claws still drip venom days after harvesting, making them sought-after for both high-tier mana alchemy and the Claw of Chimera.",
            "Chimeras combine flying mobility, Range 3 magical blasts, and True Poison (Toxic—up to 20% Max HP/turn before Stamina reduction). Bring Cleansing Potions or Light cleanses, keep Magic Defense high, and strike them with hard CC before Toxic stacks drain you dry.",
            "Eight Towers forbidden registries hint that the earliest Chimeras were not born in nature—notice how lower-rarity specimens are still called ‘Alchemical Failures.’ Only Pure and Ultima Chimeras achieve stable triple-organ resonance.",
            "Three hearts beating out of time, bound inside one impossible frame. The Chimera is proof that whatever gods shaped this frozen realm sometimes forged nightmares just to see if they would fly."
        ]
    },
    'living_armor': {
        relicKey: 'relic_living_armor',
        entries: [
            "An empty suit of knight’s armor that just stood up and swung at me! My fireballs barely scratched it, and then it braced its shield and doubled its defense!",
            "Haunted plate garrisons the Tomb of the Dead and Ringed City vaults, fiercely guarding Soul Armor Shards, adamantine mail, and ancient blades. Smiths melt their shards into Exa Reflectors and Soul Steel Armor.",
            "Living Armor has a brutal 50% Spell Resistance and a Hybrid attack that automatically targets whichever of your defenses (Physical or Magical) is weaker! Wait out or Purge its 3-turn Living Shield (2x flat Def), bring Armor Pierce, and remember its Undead 1.5x Light weakness and single 50% revival.",
            "Unlike crude zombies, a Living Armor houses a disciplined martial echo anchored inside gilded alloy. The metal chassis acts as a Faraday shell against spells, which is why half of all incoming arcane force simply grounds harmlessly off the breastplate.",
            "Inside the helm there is no face—only the stubborn silhouette of a vow that outlived its flesh. Salute the empty steel before you shatter it."
        ]
    },

    // -------------------------------------------------------------------------
    // WILDERNESS — TIER 5
    // -------------------------------------------------------------------------
    'mountain_goliath': {
        relicKey: 'relic_mountain_goliath',
        entries: [
            "I thought that was a cliffside until the cliff stood up and punched the ground! Everything shook, my knees buckled, and I got stunned solid!",
            "Towering over El Dorado and Archdragon Peak, Mountain Goliaths slumber for winters at a time until gold-hunters disturb their ridges. Shards of living Mountain Rock broken from their shoulders are forged into the legendary Earthshaker Hammer and Mountain Carver.",
            "They crawl at one tile per turn, so never stand toe-to-toe without a plan: their Earthshaker slam deals 1.5x Earth damage with a 25% Paralysis chance. Kite them with ranged attacks or shred their heavy flat defense with Void and Armor Pierce.",
            "Mineralogical assays confirm that a Mountain Goliath’s skeleton is metamorphic granite veined with telluric ley-crystals. As centuries pass, they absorb surrounding bedrock, ascending from Giants into Colossi and Living Mountain Titans.",
            "Mortals measure lifetimes in years; the Goliath measures them in erosion. To fell one is not merely to win a fight—it is to argue with the geography of the world and win."
        ]
    },
    'livyatan': {
        relicKey: 'relic_livyatan',
        entries: [
            "A giant flying whale in the sky temple—AND IT SWALLOWED ME WHOLE! I had to stab my way out of its stomach while it digested 10% of my health every turn!",
            "Dwelling above the Hanging Sacred Temple, Livyatans swim effortlessly through thin mountain air. Hunters covet their reality-warping Vacuum Lining for legendary bows, claws, and stealth encasers, while master cooks spend three days roasting their Whale Meat.",
            "Livyatans boast enormous HP pools, magical damage, and Swallow (2x incoming damage + 10% Max HP/turn until you escape via 5% + Int% Struggle or kill it). Keep your Intelligence or Debuff Resistance high, bring Void/Pierce burst, and never get caught without healing when swallowed.",
            "Eight Towers spatial theorists marvel at the Livyatan’s internal Vacuum Lining—a folded pocket of low-pressure ether that lets a forty-ton leviathan buoy itself on air currents and swallow prey larger than its own jaw.",
            "Between the sea and the stars lies a silent ocean only the Leviathan knows how to swim. Look up when the clouds part without wind, lest you find yourself inside the horizon."
        ]
    },
    'dragon': {
        relicKey: 'relic_dragon',
        entries: [
            "A real Dragon! Huge wings, blazing breath from five tiles away, scales thicker than castle walls—and it somehow knew to hit whichever defense I was weakest in!",
            "True Dragons claim the frost-ringed spires of Archdragon Peak, hoarding treasure and scorching intruders. Shed Dragon Scales are prized across every kingdom, while a still-warm Dragon Heart powers one of the finest arcane catalysts ever crafted.",
            "Dragons pair three-tile flight, Range 5 attacks, Hybrid targeting (hits your weaker Phys/Mag defense), and Scorch Earth fire blasts that pierce 25% of your defense. Bring Fire Resistance potions, pack Dragon-slaying weapons (Dragonscale Cragblade or Divine Thunderbolt for 1.5x damage), and spread out.",
            "Draconic hearts function as dual-chamber elemental furnaces, circulating superheated mana through overlapping scale plates. From lesser Wyverns up to Archdragon Typhon, their bloodline resonance defines the apex of natural monstrosity in Cocytus.",
            "Ages pass like sparks rising from a campfire, yet the Dragon remembers the first flame before the ice. When you stand beneath its shadow and refuse to kneel, history itself holds its breath."
        ]
    },
    'dullahan': {
        relicKey: 'relic_dullahan',
        entries: [
            "A headless rider at the Gate of Hades! I killed it—it got back up! I killed it AGAIN—it got back up AGAIN! How many times can one ghost refuse to die?!",
            "Dullahans patrol the brimstone roads around the Gate of Hades, wielding soul-draining blades and guarding Void Hearts and Undying Hearts. Their weapons—Void Greatswords and Headless Executioners—rank among the deadliest relics in Cocytus.",
            "Dullahans move three tiles per turn, use Hybrid damage targeting your weaker defense, and trigger Alive Again—a 100% initial revive that halves each time (100% -> 50% -> 25%...). Bring Light magic paired with Divine Blessing to extinguish them on the VERY FIRST kill!",
            "The Eight Towers officially forbid studying Dullahans after three senior necromancers vanished trying to locate where the rider’s severed head is kept. Its Void Heart pulses outside normal causality, re-anchoring the corpse whenever mortal steel strikes it down.",
            "When the headless rider calls your name at the Gate of Hades, iron locks spring open on their own. Only a warrior who has stared past mortality can put the Undying finally to sleep."
        ]
    },

    // -------------------------------------------------------------------------
    // OLYMPUS MONS — REGULAR MOBS (TIERS 4–5)
    // -------------------------------------------------------------------------
    'thunder_cultist': {
        relicKey: 'relic_thunder_cultist',
        entries: [
            "Robed zealots climbing Olympus Mons who throw lightning and light spells from three tiles away—and whenever they start praying, their next blasts hit half again as hard!",
            "Devotees of the Eternal Storm gather on the lower ridges of Olympus Mons, wearing gilded rings and scholar’s hoods. They carry condensed potions and storm-attuned staves, singing litanies that echo through the mountain’s thunderheads.",
            "Respect their 35% Spell Resistance and watch for Thunderous Prayers (+50% Attack for 3 turns). Since they only cast Light or Lightning, stack Earth/Void offense or Purge their prayer buff before closing in with physical burst.",
            "Tower intelligence reports that the Thunder Cult predates Cocytus’s founding. Through rhythmic hyperventilation and copper-threaded vestments, priestesses like High Priestess Volthara turn their own nervous systems into living capacitors.",
            "They kneel to a tempest that never once looked down to learn their names. Faith that survives a century of lightning is a sharper weapon than most blades."
        ]
    },
    'lightning_ram': {
        relicKey: 'relic_lightning_ram',
        entries: [
            "A giant storm-sheep that sprints FOUR tiles across the rocks—and if it runs more than two tiles before reaching you, it smashes straight into you with a bonus headbutt!",
            "Herds of Lightning Rams bound effortlessly up Olympus Mons’s sheer cliffs. Their static-soft wool and spiraling Lightning Horns are harvested by daring smiths to forge Lightning Stakes and storm-insulated gambesons.",
            "Never stand three or four tiles away in an open lane: moving >2 tiles triggers their Lightning Ram charge for an immediate free strike! Root them, drop Caltrops or Thorny Vines, or step right into melee so they can’t build momentum.",
            "Static friction generated between a Lightning Ram’s insulating fleece and Olympus Mons’s ionized air stores a kinetic charge in its keratin horns. Every stride builds voltage until impact grounds the current straight into the target.",
            "Up where the snow turns to hail and the air tastes of copper, even the grazing herds carry thunder on their brows."
        ]
    },
    'flying_harpy': {
        relicKey: 'relic_flying_harpy',
        entries: [
            "Six tiles of flying movement! They swoop over every boulder, screech a Gale Storm that knocks you back two tiles, and hit with magic from two tiles away!",
            "Flocks of Flying Harpies wheel through the upper updrafts of Olympus Mons, nesting on gilded crags. Smiths weave their sturdy Harpy Feathers and sharp beaks with gold ingots to forge the magnificent Golden Harp bow.",
            "At 6-tile flight speed, you cannot outrun a Flying Harpy—anchor yourself against knockback or use long-range bows and spells to swat them out of the sky. Watch their Gale Storm (2x Wind damage + 2-tile push) near hazards or walls.",
            "Harpies of the summit possess hollow, wind-aspected bones and secondary air sacs that pressurize gale bursts from their vocal syrinx. Always attuned to Light or Wind, they serve as the mountain’s tireless scouts.",
            "Born where no tree takes root, the Harpy loves only two things: the shriek of a falling gust and the glint of gold carried by climbers who looked down too soon."
        ]
    },
    'copper_golem': {
        relicKey: 'relic_copper_golem',
        entries: [
            "Clanking bronze-and-copper statue that barely moves one tile a turn—then locks its joints into place and suddenly hits TWICE as hard with TWICE the armor!",
            "Copper Golems patrol the ancient foundry ledges of Olympus Mons, sorting ore and guarding Golem Cores. Even shattered scraps yield pure copper, whetstones, and Soul Armor Shards.",
            "Their physical defense is colossal (30+ base, doubled to 60+ during 3-turn Fortify), yet their Spell Resistance is a measly 10%! Hit them with Void spells (1.5x Construct bonus), Armor Pierce, or simply walk out of their 1-tile reach while Fortify roots them in place.",
            "Archivists believe Olympus Mons’s Copper Golems are surviving maintenance automatons left behind by the mountain’s ancient smith-gods. Their oxidized shells conduct lightning effortlessly while locking their gears into rigid hydraulic braces under threat.",
            "Century after century, the gears turn without hunger, fear, or rest. The hands that wound the spring are gone, yet the sentinel still guards the empty corridor."
        ]
    },
    'cloud_giant': {
        relicKey: 'relic_cloud_giant',
        entries: [
            "A towering giant floating right on top of a storm cloud! One second it’s fine, the next it turns into a living thunderstorm moving five tiles and hitting for DOUBLE damage!",
            "Cloud Giants stride through the high barometric layers of Olympus Mons, harvesting Living Clouds and mountain stone. Their rare weapons and storm-resistance potions make them dangerous but lucrative prey for summit climbers.",
            "Never underestimate their 2-tile melee reach and Hybrid damage (targets your weaker defense!). The moment Incarnation of Thunderstorm activates (2x Attack, +2 Move for 3 turns), either Purge the buff with Light, stun/slow them, or burn defensive cooldowns until the storm passes.",
            "Eight Towers atmospheric texts describe Cloud Giants as vapor-bound titans whose lungs hold pressurized cumulonimbus. Always aspected to Wind, Lightning, or Light, they condense solid muscle out of fog at will.",
            "To those who live above the snowline, mortal kingdoms look like ants trading pebbles. Only a warrior who climbs into the clouds can teach a giant to look eye to eye."
        ]
    },
    'thunderbird': {
        relicKey: 'relic_thunderbird',
        entries: [
            "Massive crackling raptor flying five tiles a turn and shooting lightning from five tiles away—and the farther it flies before attacking, the harder its bolt hits!",
            "Thunderbirds circle Olympus Mons’s highest crags, shedding static-charged feathers essential for forging Lightning Stakes. Their nests are littered with lightning rods, needles, and storm-forged weaponry.",
            "Every tile a Thunderbird moves adds +10% Nimbus Electricity (up to +50%) to its next magical bolt! Root it, corner it so it can’t build flight stacks, or exploit its low base defense (7) with Earth attacks (2x vs. Lightning) and high-velocity physical crits.",
            "Kin to the Apex Storm itself, Thunderbirds generate electrostatic potential across their wingtips with every flap through dry alpine air. Zenith and Primeval Storm elders can ignite dry timber from a quarter-mile overhead.",
            "Before thunder had a voice, the Thunderbird lent it wings. Watch the horizon when the sky turns violet—by the time you hear the shriek, the bolt has already chosen you."
        ]
    },
    'holy_chimera': {
        relicKey: 'relic_holy_chimera',
        entries: [
            "A golden Chimera on Olympus Mons! It shoots from four tiles away and spat glowing golden blood on me that burned me every turn AND healed the beast at the same time!",
            "Sanctified by summit radiance, Holy Chimeras prowl the upper temples of Olympus Mons. Their glowing Divine Ichor is the finest restorative draught known to mortals—when bottled carefully instead of spat onto your face.",
            "Holy Chimeras wield Range 4 Hybrid attacks, 30% Spell Resistance, and Divine Ichor Poison (drains your HP every turn while healing the Chimera for the exact same amount!). Cleanse immediately with potions or Light skills, and burst through their surprisingly low base defense (5).",
            "Archivists debate whether Holy Chimeras represent purified monstrosities or a divine experiment gone feral. Their golden blood acts as a parasitic conduit, siphoning vitality directly back across the air toward the host.",
            "Gold and venom share the same gleam under mountain sunlight. Even holiness turns predatory when left alone on a peak where only the strongest survive."
        ]
    },
    'thunderbolt_war_machine': {
        relicKey: 'relic_thunderbolt_war_machine',
        entries: [
            "A giant walking siege engine with 1,000 base HP! It barely moves, then opens its hatches and rains FIRE AND LIGHTNING MISSILES that leave blazing wreckage blocking the tiles!",
            "Leftovers of an ancient heavenly war, Thunderbolt War Machines lumber across Olympus Mons’s upper plateaus. Salvaging their wreckage yields steel, gold, Golem Cores, Oil Bombs, and rare siege weaponry.",
            "Wrath of God peppers the battlefield with 4–9 Fire or Lightning missiles and creates 3-turn blazing wreckage obstacles that block ground movement. Exploit their low 10% Spell Resistance and Construct weakness (1.5x Void!), and pack Flight or teleportation if the grid gets boxed in.",
            "Recovered ordnance stamps reveal that Thunderbolt War Machines were mass-produced to hold the summit against titan uprisings. Powered by hybrid elemental cores, they accept almost any elemental charge except pure Wind.",
            "Iron remembers war far longer than kings do. Even rusted and half-buried in summit snow, the engine still waits for one last target to enter its sights."
        ]
    },

    // -------------------------------------------------------------------------
    // OLYMPUS MONS — UNIQUE BOSSES (1 / 2 / 5 / 10 / 20 KILLS)
    // -------------------------------------------------------------------------
    'andromatheus': {
        relicKey: 'relic_andromatheus',
        entries: [
            "He can’t even walk, chained right to the mountain—and he STILL yanked me across eight tiles with a flaming chain, rooted me, and charged up a massive 5x5 explosion!",
            "Andromatheus, Shackles of Fire, waits bound upon Olympus Mons’s boss plateaus. Though immobile, his prison chains extend across the arena, and his forge-hot Shackles of Fire are the rarest material needed to craft the Smithing God Greatblade.",
            "He is 100% IMMUNE to Fire—never bring Fire weapons or spells! Stay within Range 3 if you want to avoid constant Chain Shackle pulls, or keep a Cleanse/Freedom tool ready when rooted. The moment the 5x5 Primordial Fire warning lights up, sprint or teleport outside the zone before detonation.",
            "Mythic records from the Eight Towers link Andromatheus to the titan who stole divine flame for mortals and was fettered to the summit in eternal penance. Centuried exposure to celestial embers fused his skin with living fire, turning his chains into weapons of bitter vengeance.",
            "Bound to stone for giving warmth to the freezing, Andromatheus burns not out of hatred, but because fire is the only language left in his chains. Break his fetters cleanly—it is the only mercy a titan will ever accept."
        ]
    },
    'adamantis': {
        relicKey: 'relic_adamantis',
        entries: [
            "A walking mountain of volcanic glass! Every step it takes leaves burning Molten Obsidian behind, it summons Obsidian Pillars everywhere, and then SHATTERS them in your face!",
            "Adamantis, The Obsidian Colossus, commands 5,000 base HP and brutal physical armor. Breaking it yields pure Shards of Obsidian, Golem Cores, and—for the luckiest warriors—the mythic 4d12 Greatsword.",
            "Immune to almost every Crowd Control and DoT! Never stand in its 3-turn Molten Obsidian trail (burns + Roots you), and smash or step away from Obsidian Pillars before Guardian’s Gambit shatters them in a 3x3 blast. Note its Immovable Wall passive: if Adamantis doesn’t move, its flat defense DOUBLES—so kite it 1 step to keep its armor cracked, and exploit its 1.5x Void Construct weakness!",
            "Archivists classify Adamantis as a self-forging geological golem birthed from Olympus Mons’s dormant caldera. Its crystalline lattice absorbs kinetic shocks seamlessly unless struck by Void penetration or shattered along its internal thermal stress lines.",
            "Obsidian is stone born too fast to know softness. Adamantis walks as a monument to the mountain’s fury—yet even volcanic glass yields to the hand that knows exactly where to tap."
        ]
    },
    'hercelaus': {
        relicKey: 'relic_hercelaus',
        entries: [
            "Ten tiles of speed! It crossed the ENTIRE battlefield in one lunge, flexed its muscles for double attack, and kept switching between EIGHT different elemental powers—including turning INVISIBLE!",
            "Hercelaus, The Immortal Beast, is the apex hunter of Olympus Mons, prized for its golden Pelt of Hercelaus and immortal Divine Meat. Unlike the Constructs, Hercelaus is living flesh—and brutally relentless.",
            "Prepare for two phases: Flex (2x Attack, 2.5x Defense for 3 turns—Purge it with Light!) and the 8 Labors (Fire eruption, Water slow/drench, Wind flight, Earth root, Lightning claw bonus, Nature Toxic, Light full-cleanse & player buff strip, and Void Invisibility). Because Hercelaus is NOT immune to Poison, Frostbite, or Bleed, DoTs and Void shred melt its 3,000 HP fastest!",
            "Eight Towers bestiaries trace Hercelaus to a mythic lion-beast that survived eight divine trials and absorbed a sliver of each ordeal into its golden pelt. Every Flex re-aligns its muscle fibers to withstand blows that would cleave steel.",
            "Eight trials forged a beast that refused to die, and twenty battles forged a warrior who learned every step of its dance. When the golden lion roars across the summit, it roars for a worthy rival."
        ]
    },
    'aurum_aegis': {
        relicKey: 'relic_aurum_aegis',
        entries: [
            "A floating golden shield that split into a whole swarm of tiny glowing copies—and I dealt ZERO damage to the main boss until every single copy was destroyed! Oh, and it STOPPED TIME!",
            "Aurum-Aegis, the Nigh-Multiplying Shield, drifts through Olympus Mons’s highest halls, shedding Shards of Aegis used to forge the Minerva Aegis and guarding rare Void relics.",
            "The golden rule: Aurum-Aegis is 100% INVINCIBLE whenever any Aegis Fractal is alive (summoned on Turn 1 and again at 50% HP!). Bring AoE sweeps to clear Fractals fast before its 10% Max HP turn-regeneration undoes your progress. Watch for Chrono-Lock (1-turn Time Stop Stun) and remember its Light-aligned Fractals take 2x damage from Void!",
            "Geometric diviners at the Eight Towers suspect Aurum-Aegis is not a creature at all, but a self-replicating divine ward left without a bearer. Its recursive light projections anchor it outside ordinary damage states until every prism node is broken.",
            "A perfect shield dreams of being everywhere at once. Yet perfection has a fatal flaw: break the reflections one by one, and the lonely core behind the gold has nowhere left to hide."
        ]
    },
    'talos': {
        relicKey: 'relic_talos',
        entries: [
            "A giant bronze guardian that shrugged off my rare sword, shot incendiary rockets everywhere, and then BLASTED INTO ORBIT completely invincible before crashing down like a meteor!",
            "Talos, Consort Guardian, defends Olympus Mons’s upper gates with 40 base armor and Divine Copper Shards coveted for crafting the Divine Copper Buckler. Its chassis is forged of blessed bronze that mocks ordinary steel.",
            "Two critical rules: (1) Talos’s Divine Plating cuts damage from Broken/Common/Uncommon/Rare weapons and catalysts by 40%—always bring Epic or Legendary gear! (2) When it launches into orbit for Sfyrí (invincible), sprint outside the 3x3 warning crater or eat a 3x Earth slam, and note its armor doubles for 1 turn after landing. Void hits its Construct core for 1.5x!",
            "Ancient chronicles call Talos the tireless bronze consort forged to circle the summit thrice daily. A single molten ichor conduit runs down to its ankle rivet; its orbital dive superheats its alloy into temporary double-plated armor upon impact.",
            "Forge a guardian out of bronze and fire, and it will never tire, never doubt, and never surrender. Only an adventurer forged harder than divine metal can cool its molten stride."
        ]
    },
    'zeus': {
        relicKey: 'relic_zeus',
        entries: [
            "The sky itself came alive at Floor 100! Electrified lightning stakes everywhere, bolts getting stronger every step it flies, and a 9x9 TITANOMACHIA warning that covered almost the entire summit!",
            "Zeus, the Eternal Storm, perches at the apex of Olympus Mons—the Primordial Thunderbird worshipped as a merciless sky deity. Vanquishing it yields Primordial Feathers, Thunderous Cloaks, and the crackling Soul of Eternal Storm.",
            "Master all four storm mechanics: (1) Every tile Zeus flies adds +10% Eternal Lightning (up to +100%) until it attacks. (2) Lightning Stakes leave 3-turn Electrified Ground—never stand on them. (3) Divine Piercer ignores 50% Defense. (4) When Zeus rises to charge TITANOMACHIA (9x9 radius 4, 5x Strength, 50% Pierce!), sprint to the outer corners immediately! Stack Earth offense (2x vs. Lightning), Lightning Resistance (Thunderground Potion / Galvanic Reconstitution), and high burst.",
            "Even the Grand Archivists of the Eight Towers spoke of the Apex of Olympus Mons only in whispers. A century of unbroken typhoons condensed into one hybrid, immortal sovereign of voltage and wind—immune to all mortal bindings, answering only to sheer, unyielding willpower.",
            "Gods are supposed to be weather: distant, merciless, and beyond tallying. Yet here, ink-stained and measured to the last spark, lies the proof that even the Eternal Storm can bleed—and that a mortal climbed a hundred floors to look lightning in the eye."
        ]
    }
};

// =============================================================================
// SECTION 4: BESTIARY PROGRESSION & RESEARCH POINT HELPERS
// =============================================================================

function isBestiaryBossSpecies(speciesKey) {
    return BESTIARY_CONFIG.bossSpecies.includes(speciesKey);
}

function getBestiaryThresholds(speciesKey) {
    return isBestiaryBossSpecies(speciesKey)
        ? BESTIARY_CONFIG.bossThresholds
        : BESTIARY_CONFIG.mobThresholds;
}

function getBestiarySpeciesList() {
    if (typeof MONSTER_SPECIES === 'undefined') return Object.keys(BESTIARY_DATA);
    return Object.keys(MONSTER_SPECIES).filter(k =>
        !BESTIARY_CONFIG.excludedSpecies.includes(k) && Boolean(BESTIARY_DATA[k])
    );
}

function getBestiaryRelicForSpecies(speciesKey) {
    const relicKey = BESTIARY_DATA[speciesKey]?.relicKey;
    return relicKey ? BESTIARY_RELICS[relicKey] : null;
}

/**
 * Retrieves Betty's species-specific Tier 5 Mastery hand-in dialogue from data_dialogue.js.
 */
function getBettyMasteryDialogue(speciesKey) {
    if (typeof BETTY_DIALOGUE !== 'undefined' && BETTY_DIALOGUE.mastery_handins?.[speciesKey]) {
        return BETTY_DIALOGUE.mastery_handins[speciesKey];
    }
    return BESTIARY_DATA[speciesKey]?.bettyDialogue || null;
}

/**
 * Returns full Bestiary progress metrics for a given `speciesKey`.
 */
function getBestiaryProgress(speciesKey, p = (typeof player !== 'undefined' ? player : null)) {
    const isBoss = isBestiaryBossSpecies(speciesKey);
    const thresholds = getBestiaryThresholds(speciesKey);
    const rawKills = p?.slainMonsters?.[speciesKey] || 0;
    const storedRP = p?.bestiaryResearch?.[speciesKey] || 0;
    const value = isBoss ? Math.max(rawKills, storedRP) : storedRP;
    const variants = Array.isArray(p?.bestiaryVariants?.[speciesKey]) ? p.bestiaryVariants[speciesKey] : [];

    let tier = 0;
    for (let i = 0; i < thresholds.length; i++) {
        if (value >= thresholds[i]) tier = i + 1;
    }

    const maxThreshold = thresholds[thresholds.length - 1];
    const prevThreshold = tier > 0 ? thresholds[tier - 1] : 0;
    const nextThreshold = tier < thresholds.length ? thresholds[tier] : maxThreshold;
    const isMaxed = tier >= 5;
    const isClaimed = Boolean(p?.bestiaryMasteryClaimed?.[speciesKey]);
    const isPendingClaim = isMaxed && !isClaimed;

    const progressPct = isMaxed
        ? 100
        : Math.min(100, Math.max(0, Math.round(((value - prevThreshold) / Math.max(1, nextThreshold - prevThreshold)) * 100)));

    return {
        speciesKey,
        isBoss,
        value,
        unitLabel: isBoss ? 'Kills' : 'RP',
        rawKills,
        variants,
        tier,
        prevThreshold,
        nextThreshold,
        maxThreshold,
        progressPct,
        isMaxed,
        isClaimed,
        isPendingClaim
    };
}

/**
 * Returns an array of speciesKeys that reached Tier 5 and are awaiting Betty's hand-in.
 */
function getPendingBestiaryMasteries(p = (typeof player !== 'undefined' ? player : null)) {
    if (!p) return [];
    return getBestiarySpeciesList().filter(k => getBestiaryProgress(k, p).isPendingClaim);
}

/**
 * Records a monster defeat into Bestiary Research Points & Elemental Variants.
 * Returns a summary object for combat log notifications.
 */
function recordBestiaryKill(enemy, p = (typeof player !== 'undefined' ? player : null)) {
    const speciesKey = enemy?.speciesData?.key;
    if (!p || !speciesKey || !BESTIARY_DATA[speciesKey]) return null;

    p.bestiaryResearch = p.bestiaryResearch || {};
    p.bestiaryVariants = p.bestiaryVariants || {};
    p.bestiaryMasteryClaimed = p.bestiaryMasteryClaimed || {};

    const before = getBestiaryProgress(speciesKey, p);
    const isBoss = before.isBoss;

    let rpGained = 0;
    let discoveredElement = null;

    // Catalog Elemental Variant (fire, water, earth, wind, lightning, nature, light, void)
    const elem = enemy.element;
    const validElements = ['fire', 'water', 'earth', 'wind', 'lightning', 'nature', 'light', 'void'];
    if (elem && validElements.includes(elem)) {
        if (!Array.isArray(p.bestiaryVariants[speciesKey])) p.bestiaryVariants[speciesKey] = [];
        if (!p.bestiaryVariants[speciesKey].includes(elem)) {
            p.bestiaryVariants[speciesKey].push(elem);
            discoveredElement = elem;
        }
    }

    if (isBoss) {
        // Olympus Mons Unique Bosses track direct kills (1 / 2 / 5 / 10 / 20)
        p.bestiaryResearch[speciesKey] = p.slainMonsters?.[speciesKey] || ((p.bestiaryResearch[speciesKey] || 0) + 1);
        rpGained = 1;
    } else {
        const rarityKey = enemy.rarityData?.key || 'common';
        const isExpeditionBoss = Boolean(enemy.isBoss && typeof gameState !== 'undefined' && !gameState.isDungeon);
        rpGained = isExpeditionBoss
            ? BESTIARY_CONFIG.rpByRarity.boss
            : (BESTIARY_CONFIG.rpByRarity[rarityKey] || 1);

        if (discoveredElement) {
            rpGained += BESTIARY_CONFIG.variantDiscoveryBonus;
        }
        p.bestiaryResearch[speciesKey] = (p.bestiaryResearch[speciesKey] || 0) + rpGained;
    }

    const after = getBestiaryProgress(speciesKey, p);
    return {
        speciesKey,
        speciesName: enemy.speciesData?.name || speciesKey,
        isBoss,
        rpGained,
        discoveredElement,
        oldTier: before.tier,
        newTier: after.tier,
        tierVoice: after.tier > 0 ? BESTIARY_CONFIG.tierMeta[after.tier - 1].voice : '',
        justMastered: after.tier >= 5 && before.tier < 5
    };
}