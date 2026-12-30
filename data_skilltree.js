// skill_tree.js
// Master Constellation Skill Tree registry (241 nodes across Core, Physical,
// Magic, Elemental, and Utility hemispheres) and weapon dice progression.

const DICE_PROGRESSION = [1, 2, 4, 6, 8, 10, 12, 16, 20];


/**
 * Formats a skill description in the exact `"Flavor" <br>[Tag] <br>Rules`
 * format expected by showSkillNodeTooltip() in rendering.js.
 */
function _skillDesc(flavor, tagColorClass, tagLabel, rules) {
    return `"${flavor}" <br><span class='${tagColorClass}'>${tagLabel}</span> <br>${rules}`;
}

const SKILL_TREE = {
    // =========================================================================
    // SECTION 0: CORE ROOT
    // =========================================================================
    'the_root': {
        name: "The First Breath",
        type: 'mastery',
        costType: 'mastery',
        icon: '🔥',
        branch: 'Core',
        description: _skillDesc(
            "The Age of Ash ended in silence. In these frozen wastes, knowledge is the only heat that sustains us. This is the spark of potential that separates the hero from the corpse.",
            'text-fuchsia-400', '[Mastery: Core]',
            "Gain <b>+5% XP</b> from all sources."
        ),
        parents: [],
        effect: { type: 'xp_mult', value: 0.05 }
    },

    // =========================================================================
    // SECTION 1: PHYSICAL HEMISPHERE
    // =========================================================================
    'muscle_control': {
        name: "Kinetic Awakening",
        type: 'passive',
        branch: 'Physical',
        description: _skillDesc(
            "The body remembers what the mind forgets. You are no longer just flesh; you are a mechanism of force, calibrated to endure the long winter.",
            'text-red-300', '[Physical Passive]',
            "All Physical attacks deal <b>5% more damage</b>."
        ),
        parents: ['the_root'],
        effect: { type: 'phys_dmg_mult', value: 0.05 }
    },

    // -------------------------------------------------------------------------
    // 1A. DEXTERITY — CORE & PRECISION
    // -------------------------------------------------------------------------
    'dextrous_control': {
        name: "Flow State",
        type: 'passive',
        branch: 'Dexterity',
        description: _skillDesc(
            "A heavy blade is a burden to the soul. True power flows like water, striking through the cracks of the world rather than breaking them against the wall.",
            'text-cyan-300', '[Dexterity Passive]',
            "Deal <b>10% more damage</b> with Swift Weapons (Daggers, Bows, Rapiers, Reapers, Curved Swords)."
        ),
        parents: ['muscle_control'],
        effect: { type: 'weapon_class_boost', classes: ['Dagger', 'Thrusting Sword', 'Curved Sword', 'Reaper', 'Bow'], value: 0.10 }
    },
    'consecution_technique': {
        name: "Rhythm of Ruin",
        type: 'trigger',
        branch: 'Dexterity',
        description: _skillDesc(
            "Combat is a conversation. Strike. Recover. Strike again. Do not let them breathe. Do not let them speak.",
            'text-yellow-300', '[Trigger: Combo]',
            "Consecutive hits on the same target increase damage by <b>10%</b> (Max 30%). Resets on target switch."
        ),
        parents: ['dextrous_control'],
        effect: { type: 'consecution_stack' }
    },
    'defense_exploitation': {
        name: "Needle's Eye",
        type: 'passive',
        branch: 'Dexterity',
        description: _skillDesc(
            "There is no such thing as perfect armor. Even the gods bled when the Old World fell. There is always a gap, a loose ring, a rusted hinge.",
            'text-cyan-300', '[Dexterity Passive]',
            "Swift weapons ignore <b>5% of Enemy Defense</b>."
        ),
        parents: ['consecution_technique'],
        effect: { type: 'armor_pierce_flat', value: 0.05 }
    },
    'antspur_piercing': {
        name: "Antspur Injection",
        type: 'toggle',
        branch: 'Dexterity',
        description: _skillDesc(
            "The smallest cut kills if the blade is wicked enough. Let the rot spread from within.",
            'text-purple-300', '[Toggle: 5 MP/Hit]',
            "Swift Weapons have a <b>35% chance</b> to apply Poisoning (3 stacks inflict Poison). Stacks with other poison sources."
        ),
        parents: ['defense_exploitation'],
        effect: { toggle: 'antspur_piercing' }
    },
    'tailors_instinct': {
        name: "Thread Cutter",
        type: 'passive',
        branch: 'Dexterity',
        description: _skillDesc(
            "Fabric, flesh, armor. It is all just thread waiting to be cut. Find the seam and unravel them.",
            'text-cyan-300', '[Dexterity Passive]',
            "Swift weapons ignore an additional <b>5% Defense</b>."
        ),
        parents: ['defense_exploitation'],
        effect: { type: 'flat_pierce_buff', value: 0.05 }
    },
    'weak_point_targeting': {
        name: "Heartseeker",
        type: 'active',
        branch: 'Dexterity',
        description: _skillDesc(
            "See the pulse beneath the skin. That rhythm is a countdown. Sever it, and the clock stops.",
            'text-red-300', '[Active Art] [Cost: 15 MP]',
            "Strike a vital spot for <b>150% Damage</b> with <b>+25% Crit Chance</b> and <b>+0.5x Crit Multiplier</b>."
        ),
        parents: ['consecution_technique'],
        effect: { action: 'weak_point_attack', cost: 15 }
    },

    // --- Light Armor Defense ---
    'light_armor_proficiency': {
        name: "Silk-Dancer's Veil",
        type: 'passive',
        branch: 'Dexterity',
        armorReq: 'Light',
        description: _skillDesc(
            "You are not wearing armor; you are wearing possibilities. To be hit is a failure of the dance.",
            'text-cyan-300', '[Defense Passive]',
            "While wearing Light Armor, you gain <b>+5% Dodge Chance</b>."
        ),
        parents: ['dextrous_control'],
        effect: { type: 'light_armor_dodge', value: 0.05 }
    },
    'leather_padding': {
        name: "Leviathan-Boiled Leather",
        type: 'passive',
        branch: 'Dexterity',
        armorReq: 'Light',
        description: _skillDesc(
            "Treated with salts from the Dead Sea and boiled in leviathan oil. Tough as iron, yet flexible as silk.",
            'text-cyan-300', '[Defense Passive]',
            "Your Light Armor provides <b>50% more Defense</b> value."
        ),
        parents: ['light_armor_proficiency'],
        effect: { type: 'light_armor_def_mult', value: 1.5 }
    },
    'guild_supply_lines': {
        name: "Guild Supply Lines",
        type: 'passive',
        branch: 'Dexterity',
        armorReq: 'Light',
        description: _skillDesc(
            "You know a guy who knows a guy. High-quality leather and bucklers fall off the back of wagons with surprising frequency.",
            'text-cyan-300', '[Economy Passive]',
            "The cost of Light Armor and Parrying Shields is <b>decreased by 25%</b>."
        ),
        parents: ['leather_padding'],
        effect: { type: 'light_gear_discount', value: 0.25 }
    },
    'assassins_gambit': {
        name: "Phantom Step",
        type: 'toggle',
        branch: 'Dexterity',
        armorReq: 'Light',
        description: _skillDesc(
            "To exist is to be perceived. To kill is to be nothing. Fade from their sight until you are the knife at their throat.",
            'text-purple-300', '[Toggle: 10 MP/Turn]',
            "<b>+20% Dodge.</b> Enemies cannot target you from range (>1 tile) while veiled; attacking breaks stealth until your next turn."
        ),
        parents: ['guild_supply_lines'],
        effect: { toggle: 'assassins_gambit' }
    },
    'buckler_toss': {
        name: "Buckler Toss",
        type: 'active',
        branch: 'Dexterity',
        armorReq: 'Light',
        description: _skillDesc(
            "A parrying shield is balanced for speed. With the right flick of the wrist, it becomes a stunning projectile.",
            'text-red-300', '[Shield Art] [Cost: 10 MP]',
            "Hurl your shield. Deal <b>100% Shield Def + Physical Bonus</b> damage and <b>Root</b> target (No Move) for 1 turn."
        ),
        parents: ['guild_supply_lines'],
        effect: { action: 'buckler_toss', cost: 10 }
    },
    'ethereal_permeability': {
        name: "Ethereal Permeability",
        type: 'passive',
        branch: 'Dexterity',
        armorReq: 'Light',
        description: _skillDesc(
            "Matter is mostly empty space. If you convince yourself you are a ghost, walls become merely suggestions.",
            'text-cyan-300', '[Passive]',
            "While <b>Phantom Step</b> is active, you can walk through obstacles/terrain (but cannot stop inside them)."
        ),
        parents: ['assassins_gambit'],
        effect: { type: 'ghost_walk_noclip' }
    },
    'misty_step': {
        name: "Flicker",
        type: 'active',
        branch: 'Dexterity',
        armorReq: 'Light',
        description: _skillDesc(
            "One moment here, the next there. The space between is irrelevant.",
            'text-purple-300', '[Movement Art] [Cost: 20 MP]',
            "Teleport instantly to any tile within <b>5 Range</b>."
        ),
        parents: ['assassins_gambit'],
        effect: { action: 'misty_step', cost: 20 }
    },
    'chain_deflection': {
        name: "Chain Deflection",
        type: 'passive',
        branch: 'Dexterity',
        armorReq: 'Light',
        description: _skillDesc(
            "Calculated geometry. One throw, three headaches.",
            'text-cyan-300', '[Passive]',
            "<b>Buckler Toss</b> bounces to up to <b>3 adjacent targets</b>."
        ),
        parents: ['buckler_toss'],
        effect: { type: 'shield_ricochet' }
    },

    // --- Dexterity Weapon Mastery Hub ---
    'weapon_mastery_dex': {
        name: "Razor's Edge",
        type: 'passive',
        branch: 'Dexterity',
        description: _skillDesc(
            "A dull blade is a danger only to its wielder. Yours are honed to a molecular edge that sings a funeral dirge when swung.",
            'text-yellow-300', '[Mastery: Weapon Upgrade]',
            "Increases the <b>Base Damage Dice</b> of all swift weapons by one tier."
        ),
        parents: ['dextrous_control'],
        effect: { type: 'dice_upgrade', classes: ['Dagger', 'Thrusting Sword', 'Curved Sword', 'Reaper', 'Bow'] }
    },
    'focal_agility': {
        name: "Weapon Resonance",
        type: 'passive',
        branch: 'Dexterity',
        description: _skillDesc(
            "Listen to the steel. It hungers. Specialist weapons require a mind as sharp as their edge to unlock their true potential.",
            'text-cyan-300', '[Passive]',
            "Deal <b>5% more damage</b> with specialist weapons (Scythes, Rapiers, Curved Swords)."
        ),
        parents: ['weapon_mastery_dex'],
        effect: { type: 'dex_weapon_buff', value: 0.05 }
    },
    'precision_training': {
        name: "Predator's Eye",
        type: 'toggle',
        branch: 'Dexterity',
        description: _skillDesc(
            "Narrow your world until only the target remains. The wind, the breath, the beat—all align into a single moment of violence.",
            'text-purple-300', '[Stance: Toggle]',
            "<b>Bows:</b> +2 Range. <br><b>Daggers:</b> +10% Crit Chance."
        ),
        parents: ['weapon_mastery_dex'],
        effect: { toggle: 'precision_training' }
    },

    // -------------------------------------------------------------------------
    // 1B. REAPER (SCYTHE) ARTS
    // -------------------------------------------------------------------------
    'deathly_flourish': {
        name: "Reap and Sow",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Reaper',
        description: _skillDesc(
            "Never be where the corpse falls. Strike the neck and vanish before the head hits the ground.",
            'text-red-300', '[Scythe Art] [Cost: 20 MP]',
            "Sweeping strike for <b>150% Damage</b>. Grants <b>Swiftness</b> (Free Move Action)."
        ),
        parents: ['focal_agility'],
        effect: { action: 'deathly_flourish', cost: 20 }
    },
    'self_flagellation': {
        name: "Crimson Penance",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Reaper',
        description: _skillDesc(
            "Pain is clarity. Blood is power. Sacrifice the vessel to sharpen the soul.",
            'text-red-300', '[Blood Art] [Cost: 15 MP]',
            "Sacrifice <b>20% HP</b> to gain <b>+25% Damage</b> and <b>+15% Lifesteal</b> for 3 turns."
        ),
        parents: ['deathly_flourish'],
        effect: { action: 'self_flagellation', cost: 15 }
    },
    'force_switch_blade': {
        name: "Executioner's Stance",
        type: 'toggle',
        branch: 'Dexterity',
        weaponReq: 'Reaper',
        description: _skillDesc(
            "Extend the handle. Shift the weight. You are no longer reaping wheat; you are harvesting heads.",
            'text-purple-300', '[Scythe Stance] [10 MP/Turn]',
            "<b>+1 Range</b>, <b>+10% Damage</b>. Disables base Lifesteal."
        ),
        parents: ['deathly_flourish'],
        effect: { toggle: 'force_switch_blade' }
    },
    'deadly_dance': {
        name: "Requiem Waltz",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Reaper',
        description: _skillDesc(
            "A harvest dance for the departed. Spin until the world is red.",
            'text-red-300', '[Scythe Art] [Cost: 50 MP]',
            "Strike all <b>8 adjacent tiles</b> for <b>150% Damage</b>. Kills heal <b>5% HP</b> and grant <b>+5% Damage</b> (3 turns)."
        ),
        parents: ['deathly_flourish'],
        effect: { action: 'deadly_dance', cost: 50 }
    },
    'patience_devotion': {
        name: "Martyr's Fervor",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Reaper',
        description: _skillDesc(
            "The void listens to those who suffer. The light shines brightest on the broken.",
            'text-cyan-300', '[Passive]',
            "If <b>Crimson Penance</b> is active: Deal <b>+20% Damage</b> with Light or Void infusions."
        ),
        parents: ['self_flagellation'],
        effect: { type: 'martyr_buff' }
    },
    'seppuku': {
        name: "Sepulchral Rite",
        type: 'synergy',
        branch: 'Dexterity',
        weaponReq: 'Reaper',
        description: _skillDesc(
            "To kill death, one must first invite it in.",
            'text-yellow-300', '[Synergy: Penance + Stance]',
            "If <b>Executioner's Stance</b> is active, <b>Crimson Penance</b> grants <b>+25% Crit Chance</b>, <b>+1.0x Crit Mult</b>, and <b>+50% Grease Effect</b> instead of normal buffs."
        ),
        parents: ['self_flagellation', 'force_switch_blade'],
        effect: { type: 'seppuku_mod' }
    },
    'culling_hook': {
        name: "Grave Hook",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Reaper',
        description: _skillDesc(
            "The scythe is not just for cutting; it is for gathering. Those who try to flee the harvest only hasten their end.",
            'text-red-300', '[Scythe Art] [Cost: 20 MP]',
            "<b>+1 Range</b>. Deals <b>200% Damage</b> (Ignoring 50% Def) and <b>Pulls</b> target 2 tiles."
        ),
        parents: ['force_switch_blade'],
        effect: { action: 'culling_hook', cost: 20 }
    },
    'cyclone_trigger': {
        name: "Vortex Slash",
        type: 'synergy',
        branch: 'Dexterity',
        weaponReq: 'Reaper',
        description: _skillDesc(
            "Focus the storm. Direct the chaos.",
            'text-yellow-300', '[Synergy: Stance + Waltz]',
            "If <b>Executioner's Stance</b> is active, <b>Requiem Waltz</b> becomes a <b>3x3 AoE</b> in front of you."
        ),
        parents: ['force_switch_blade', 'deadly_dance'],
        effect: { type: 'cyclone_aoe' }
    },
    'harvest_festival': {
        name: "Season of Plenty",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Reaper',
        description: _skillDesc(
            "Blood makes the grass grow green.",
            'text-cyan-300', '[Passive]',
            "<b>Gardening:</b> 10% chance for -25% Growth Time, 1% Instant Grow. <b>Requiem Waltz</b> kills grant <b>+20% XP</b>."
        ),
        parents: ['deadly_dance'],
        effect: { type: 'harvest_buff' }
    },
    'blood_dance': {
        name: "Sanguine Waltz",
        type: 'synergy',
        branch: 'Dexterity',
        weaponReq: 'Reaper',
        description: _skillDesc(
            "The blood rains down, and the reaper dances in the crimson shower.",
            'text-yellow-300', '[Synergy: Waltz + Penance]',
            "If <b>Crimson Penance</b> is active, <b>Requiem Waltz</b> fires <b>Blood Slashes</b> (50% Dmg, 4 tiles). Heal triggers on Hit (2.5%)."
        ),
        parents: ['deadly_dance', 'self_flagellation'],
        effect: { type: 'sanguine_waltz' }
    },

    // -------------------------------------------------------------------------
    // 1C. THRUSTING SWORD (RAPIER) ARTS
    // -------------------------------------------------------------------------
    'piercing_fang': {
        name: "Needlepoint Stance",
        type: 'toggle',
        branch: 'Dexterity',
        weaponReq: 'Thrusting Sword',
        description: _skillDesc(
            "Flesh has pores. Armor has links. There is always a gap. Find it, and the mightiest fortress becomes a tomb.",
            'text-purple-300', '[Rapier Stance]',
            "Attacks cost <b>5 MP</b> but ignore <b>10% Defense</b>."
        ),
        parents: ['focal_agility'],
        effect: { toggle: 'piercing_fang' }
    },
    'rapid_strike': {
        name: "Million-Stabs",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Thrusting Sword',
        description: _skillDesc(
            "Death by a thousand cuts is inefficient. Death by five precise punctures is art.",
            'text-red-300', '[Rapier Art] [Cost: 30 MP]',
            "Strike 4 times (40% Dmg) then 1 Heavy Slash (60% Dmg)."
        ),
        parents: ['piercing_fang'],
        effect: { action: 'rapid_strike', cost: 30 }
    },
    'quicksilver_reaction': {
        name: "Quicksilver Reflex",
        type: 'toggle',
        branch: 'Dexterity',
        weaponReq: 'Thrusting Sword',
        description: _skillDesc(
            "Breathe in. Focus. Let their aggression become their undoing.",
            'text-purple-300', '[Toggle: 15 MP/Counter]',
            "<b>+10% Parry Chance</b>. Successful Parry triggers a <b>50% Dmg Counter-Attack</b>."
        ),
        parents: ['piercing_fang'],
        effect: { toggle: 'quicksilver_reaction' }
    },
    'standing_elegance': {
        name: "Stillness of Mind",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Thrusting Sword',
        description: _skillDesc(
            "Motion is necessary, but stillness is deadly. Strike from the void of movement.",
            'text-cyan-300', '[Passive]',
            "If you haven't moved this turn: <b>+10% Damage</b> and <b>+0.2x Crit Multiplier</b>."
        ),
        parents: ['piercing_fang'],
        effect: { type: 'standing_bonus' }
    },
    'blood_tax': {
        name: "Sanguine Tithe",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Thrusting Sword',
        description: _skillDesc(
            "Every drop they bleed fuels your next strike.",
            'text-cyan-300', '[Passive Upgrade]',
            "<b>Million-Stabs</b> dmg increased to <b>50% / 75%</b>. Each hit heals <b>1% Max HP</b>."
        ),
        parents: ['rapid_strike'],
        effect: { type: 'rapier_bleed_heal' }
    },
    'heightened_speed': {
        name: "Celerity",
        type: 'synergy',
        branch: 'Dexterity',
        weaponReq: 'Thrusting Sword',
        description: _skillDesc(
            "Faster than the eye can follow.",
            'text-yellow-300', '[Synergy: Stabs + Reflex]',
            "If <b>Quicksilver</b> is active: <b>Million-Stabs</b> hits <b>6 times</b> (30%) + <b>2 Heavy</b> (40%). (Scales with Tithe)."
        ),
        parents: ['rapid_strike', 'quicksilver_reaction'],
        effect: { type: 'rapier_speed_buff' }
    },
    'royal_third_eye': {
        name: "The Monarch's Sight",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Thrusting Sword',
        description: _skillDesc(
            "See the flow of battle before it happens.",
            'text-cyan-300', '[Passive]',
            "Armor/Shield Dodge & Block bonuses increased by <b>50%</b>. <b>Quicksilver</b> gains <b>+10% Parry</b> and Counter deals <b>75% Dmg</b>."
        ),
        parents: ['quicksilver_reaction'],
        effect: { type: 'royal_defense_buff' }
    },
    'tripping_blow': {
        name: "Viper's Bite",
        type: 'toggle',
        branch: 'Dexterity',
        weaponReq: 'Thrusting Sword',
        description: _skillDesc(
            "Sweep the leg. End the fight.",
            'text-purple-300', '[Toggle: 15 MP/Hit]',
            "Requires <b>Stillness of Mind</b>. Attacks have <b>20% Chance</b> to Trip (Stun 1 turn, -25% Def)."
        ),
        parents: ['quicksilver_reaction', 'standing_elegance'],
        effect: { toggle: 'tripping_blow' }
    },
    'needle_shot': {
        name: "Heart-Piercer",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Thrusting Sword',
        description: _skillDesc(
            "One thrust, one kill.",
            'text-red-300', '[Rapier Art] [Cost: 25 MP]',
            "Strike for <b>200% Damage</b>. <b>+10% Crit Chance</b>, <b>+0.5x Crit Mult</b>, ignores <b>10% Defense</b>."
        ),
        parents: ['standing_elegance'],
        effect: { action: 'needle_shot', cost: 25 }
    },
    'zone_of_death': {
        name: "Grand Duelist's Circle",
        type: 'toggle',
        branch: 'Dexterity',
        weaponReq: 'Thrusting Sword',
        description: _skillDesc(
            "This space belongs to you. Anyone who enters, dies.",
            'text-purple-300', '[Stance]',
            "<b>+1 Range</b>. <b>Million-Stabs</b> targets up to <b>3 Enemies</b>, distributing hits equally."
        ),
        parents: ['standing_elegance', 'rapid_strike'],
        effect: { toggle: 'zone_of_death' }
    },

    // -------------------------------------------------------------------------
    // 1D. CURVED SWORD ARTS
    // -------------------------------------------------------------------------
    'certificate_of_dance': {
        name: "Blade Waltz",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Curved Sword',
        description: _skillDesc(
            "To stop moving is to die. Combat is a dance, and you lead the tempo.",
            'text-cyan-300', '[Curved Sword Passive]',
            "Gain <b>+15% Dodge Chance</b> (1 turn) after attacking."
        ),
        parents: ['focal_agility'],
        effect: { type: 'curved_sword_move' }
    },
    'sword_dance': {
        name: "Twin-Moon Crescent",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Curved Sword',
        description: _skillDesc(
            "Two moons in the sky, two blades in the flesh. Why strike once when the rhythm demands twice?",
            'text-cyan-300', '[Passive Upgrade]',
            "Curved Sword attacks hit <b>Twice</b> for <b>60% Damage</b> each."
        ),
        parents: ['certificate_of_dance'],
        effect: { type: 'double_hit_curved' }
    },
    'flowing_curvature': {
        name: "Tidal Momentum",
        type: 'toggle',
        branch: 'Dexterity',
        weaponReq: 'Curved Sword',
        description: _skillDesc(
            "Be the wave that crashes, recedes, and crashes again.",
            'text-purple-300', '[Stance: Toggle]',
            "Moving adjacent to an enemy instantly deals <b>75% Damage</b>. Consumes <b>10 MP per hit</b>."
        ),
        parents: ['certificate_of_dance'],
        effect: { toggle: 'flowing_curvature' }
    },
    'flash_of_flurry': {
        name: "Cardinal Bloom",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Curved Sword',
        description: _skillDesc(
            "A flower of steel blooming in all directions.",
            'text-red-300', '[Curved Sword Art] [Cost: 25 MP]',
            "Deals <b>30% Damage</b> 4 times to all enemies in the <b>4 Cardinal Directions</b> (adjacent)."
        ),
        parents: ['certificate_of_dance'],
        effect: { action: 'flash_of_flurry', cost: 25 }
    },
    'pure_elegance': {
        name: "Dervish's Grace",
        type: 'toggle',
        branch: 'Dexterity',
        weaponReq: 'Curved Sword',
        description: _skillDesc(
            "Spin until the world blurs into red. The dance only ends when the music stops.",
            'text-purple-300', '[Stance: Toggle] [15 MP/Turn]',
            "<b>Twin-Moon Crescent</b> now hits <b>4 Times</b> at <b>40% Damage</b> each."
        ),
        parents: ['sword_dance'],
        effect: { toggle: 'pure_elegance' }
    },
    'eternal_dance': {
        name: "Unending Flow",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Curved Sword',
        description: _skillDesc(
            "The river does not stop for the stone; it wears it down.",
            'text-red-300', '[Curved Sword Art]',
            "<b>Inactive Tidal:</b> Pay 20 MP to buff Twin-Moon (+10%) & Dervish (+5%) dmg. <br><b>Active Tidal:</b> Channel up to <b>200 MP</b>. Deal 1 hit (40% Dmg) per 20 MP consumed."
        ),
        parents: ['sword_dance', 'flowing_curvature'],
        effect: { action: 'eternal_dance', cost: 0 }
    },
    'flash_point': {
        name: "Void-Step Strike",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Curved Sword',
        description: _skillDesc(
            "Step through the cracks in reality. Appear behind them before they know they are dead.",
            'text-red-300', '[Curved Sword Art] [Cost: 25 MP]',
            "Dash through enemies (Range +2). Deals <b>100% Damage</b> ignoring Defense to all in path."
        ),
        parents: ['flowing_curvature'],
        effect: { action: 'flash_point', cost: 25 }
    },
    'slipstream_cascade': {
        name: "Slipstream Cascade",
        type: 'synergy',
        branch: 'Dexterity',
        weaponReq: 'Curved Sword',
        description: _skillDesc(
            "To the master of the curve, the air itself is a blade. The momentum of the pass leaves a vacuum that collapses violently.",
            'text-yellow-300', '[Synergy: Tidal Momentum + Cardinal Bloom]',
            "The <b>Tidal Momentum</b> drive-by now creates a wind shear, dealing 50% damage to enemies horizontally or vertically adjacent to your primary target."
        ),
        parents: ['flowing_curvature', 'flash_of_flurry'],
        effect: { type: 'passive_mod' }
    },
    'void_flurry': {
        name: "Abyssal Bloom",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Curved Sword',
        description: _skillDesc(
            "The flower rots, the petals turn to void. Imbued with the power of Livyatan.",
            'text-cyan-300', '[Passive Upgrade]',
            "<b>Cardinal Bloom</b> ignores <b>50% Defense</b> and hits <b>8 Tiles</b> (Diagonals included)."
        ),
        parents: ['flash_of_flurry'],
        effect: { type: 'void_flurry' }
    },
    'waltz_of_void_and_light': {
        name: "Eclipse Dance",
        type: 'synergy',
        branch: 'Dexterity',
        weaponReq: 'Curved Sword',
        description: _skillDesc(
            "Light fades, void remains. The dance ends only when nothing is left.",
            'text-yellow-300', '[Synergy: Twin-Moon + Bloom]',
            "Requires <b>Twin-Moon Crescent</b>. <b>Cardinal Bloom</b> hits <b>+2 Times</b> (Total 6), dealing <b>40% Damage</b> each."
        ),
        parents: ['flash_of_flurry', 'sword_dance'],
        effect: { type: 'waltz_void_light' }
    },

    // -------------------------------------------------------------------------
    // 1E. BOW ARTS
    // -------------------------------------------------------------------------
    'mighty_shot': {
        name: "Sky-Piercer",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Bow',
        description: _skillDesc(
            "Draw the string until it creaks, then punch a hole in the sky. Let them hear the thunder of your release.",
            'text-red-300', '[Bow Art] [Cost: 25 MP]',
            "Devastating shot for <b>200% Damage</b> with high penetration."
        ),
        parents: ['precision_training'],
        effect: { action: 'mighty_shot', cost: 25 }
    },
    'barrage': {
        name: "Hailstorm",
        type: 'toggle',
        branch: 'Dexterity',
        weaponReq: 'Bow',
        description: _skillDesc(
            "Rain death until the sky turns black.",
            'text-purple-300', '[Bow Stance]',
            "Attacks 3 times per turn at <b>40% Damage</b>. Costs <b>5 MP</b> per attack (15 MP/turn)."
        ),
        parents: ['mighty_shot'],
        effect: { toggle: 'barrage' }
    },
    'spreadshot': {
        name: "Tri-Vector Shot",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Bow',
        description: _skillDesc(
            "One eye, three targets. Efficiency is the sharpest arrow in the quiver.",
            'text-red-300', '[Bow Art] [Cost: 20 MP]',
            "Selects up to 3 Targets in range. Deals <b>80%</b> of bow damage to each of them."
        ),
        parents: ['mighty_shot'],
        effect: { action: 'spreadshot', cost: 20 }
    },
    'hunters_mark_skill': {
        name: "Stalker's Gaze",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Bow',
        description: _skillDesc(
            "Paint the target. The universe will handle the rest.",
            'text-red-300', '[Bow Art] [Cost: 25 MP]',
            "Mark a target. They take <b>+20% Bow Damage</b> and <b>+0.5x Crit Multiplier</b>. Stacks with Ranger Mark."
        ),
        parents: ['mighty_shot'],
        effect: { action: 'hunters_mark_skill', cost: 25 }
    },
    'soul_barrage': {
        name: "Spectral Hail",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Bow',
        description: _skillDesc(
            "Wood and steel can miss. The spirit, however, always finds its home.",
            'text-cyan-300', '[Passive Upgrade]',
            "Replaces Hailstorm. Attacks 3 times per turn, dealing <b>55%</b> of normal damage. Consumes <b>7 MP</b> per attack (21 MP/turn)."
        ),
        parents: ['barrage'],
        effect: { type: 'barrage_upgrade' }
    },
    'pin_cushion': {
        name: "Cruel Opportunity",
        type: 'synergy',
        branch: 'Dexterity',
        weaponReq: 'Bow',
        description: _skillDesc(
            "A wounded beast is slow. A marked beast is already dead. Why stop shooting now?",
            'text-yellow-300', '[Synergy: Hailstorm + Gaze]',
            "When targeting an enemy marked with Stalker's Gaze, Hailstorm and Spectral Hail fire an additional attack without cost."
        ),
        parents: ['barrage', 'hunters_mark_skill'],
        effect: { type: 'pin_cushion' }
    },
    'shotgun_blast': {
        name: "Gale-Force Impact",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Bow',
        description: _skillDesc(
            "The arrow is merely the vessel. The wind is the hammer.",
            'text-cyan-300', '[Passive]',
            "Tri-Vector Shot now has a <b>20% Chance</b> to knock enemies back. Stacks with Wind Enchantment."
        ),
        parents: ['spreadshot'],
        effect: { type: 'shotgun_knockback' }
    },
    'longbowmans_volley': {
        name: "Eclipse of Steel",
        type: 'synergy',
        branch: 'Dexterity',
        weaponReq: 'Bow',
        description: _skillDesc(
            "Then we shall fight in the shade? No. They will die in the dark.",
            'text-yellow-300', '[Synergy: Hailstorm + Tri-Vector]',
            "When Hailstorm or Spectral Hail is active, Tri-Vector Shot becomes <b>3 waves of 3x3 Volley</b> (10 MP/wave)."
        ),
        parents: ['barrage', 'spreadshot'],
        effect: { type: 'volley_override' }
    },
    'colossus_slayer': {
        name: "Titanfall",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Bow',
        description: _skillDesc(
            "Gravity is a harsh mistress, but you are a harsher teacher. Bring them down.",
            'text-cyan-300', '[Passive]',
            "+1d8 Damage vs Marked targets. <b>+1d10</b> if the target is Legendary or Boss."
        ),
        parents: ['hunters_mark_skill'],
        effect: { type: 'colossus_slayer' }
    },
    'horde_breaker': {
        name: "Cascading Dread",
        type: 'synergy',
        branch: 'Dexterity',
        weaponReq: 'Bow',
        description: _skillDesc(
            "Panic is a wildfire. All it takes is one spark to burn the whole pack.",
            'text-yellow-300', '[Synergy: Tri-Vector + Gaze]',
            "When using Tri-Vector Shot, if one of the targets is marked, extends Stalker's Gaze and Titanfall's effect to all other targets."
        ),
        parents: ['spreadshot', 'hunters_mark_skill'],
        effect: { type: 'horde_breaker' }
    },

    // -------------------------------------------------------------------------
    // 1F. DAGGER ARTS
    // -------------------------------------------------------------------------
    'sneak_attack': {
        name: "First Blood",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Dagger',
        description: _skillDesc(
            "The first cut is the deepest. Make it count.",
            'text-cyan-300', '[Dagger Passive]',
            "First attack in an encounter costs <b>15 MP</b> to deal a <b>Guaranteed Critical Hit</b>."
        ),
        parents: ['precision_training'],
        effect: { type: 'assassins_whisper' }
    },
    'daggershot_rune': {
        name: "Phantom Throw",
        type: 'toggle',
        branch: 'Dexterity',
        weaponReq: 'Dagger',
        description: _skillDesc(
            "Your reach exceeds your grasp.",
            'text-purple-300', '[Dagger Stance] [5 MP/Shot]',
            "<b>+2 Range</b>. Throws dagger from a distance."
        ),
        parents: ['sneak_attack'],
        effect: { toggle: 'daggershot_rune' }
    },
    'covet': {
        name: "Mug",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Dagger',
        description: _skillDesc(
            "What is yours is mine.",
            'text-red-300', '[Dagger Art] [Cost: 15 MP]',
            "Deal <b>75% Damage</b>. Steal <b>Gold</b> (10% of drop) and roll for <b>Loot</b> (50% chance)."
        ),
        parents: ['sneak_attack'],
        effect: { action: 'covet', cost: 15 }
    },
    'sharpened_dagger': {
        name: "Honed Edge",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Dagger',
        description: _skillDesc(
            "Keener than a razor, colder than ice.",
            'text-cyan-300', '[Passive]',
            "Daggers gain <b>+10% Crit Chance</b> and <b>+0.5x Crit Multiplier</b>."
        ),
        parents: ['sneak_attack'],
        effect: { type: 'dagger_crit_buff' }
    },
    'scattershot_rune': {
        name: "Fan of Knives",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Dagger',
        description: _skillDesc(
            "One for you, one for you, and one for you.",
            'text-cyan-300', '[Passive Upgrade]',
            "<b>Phantom Throw</b> hits enemies <b>Left and Right</b> of target for 50% damage."
        ),
        parents: ['daggershot_rune'],
        effect: { type: 'scattershot' }
    },
    'trickshot_rune': {
        name: "Greed's Ricochet",
        type: 'synergy',
        branch: 'Dexterity',
        weaponReq: 'Dagger',
        description: _skillDesc(
            "Profit from every angle.",
            'text-yellow-300', '[Synergy: Throw + Mug]',
            "If <b>Phantom Throw</b> is active, <b>Mug</b> grants <b>+15% Gold/XP</b>."
        ),
        parents: ['daggershot_rune', 'covet'],
        effect: { type: 'trickshot_bonus' }
    },
    'thiefs_gambit': {
        name: "Flicker Strike",
        type: 'active',
        branch: 'Dexterity',
        weaponReq: 'Dagger',
        description: _skillDesc(
            "Now you see me... now you bleed.",
            'text-red-300', '[Dagger Art] [Cost: 30 MP]',
            "Teleport. If near an enemy, <b>Backstab</b> for <b>150% Damage</b> with <b>+10% Crit</b>."
        ),
        parents: ['covet'],
        effect: { action: 'thiefs_gambit', cost: 30 }
    },
    'sneak_attack_passive': {
        name: "Vital Precision",
        type: 'synergy',
        branch: 'Dexterity',
        weaponReq: 'Dagger',
        description: _skillDesc(
            "Twist the blade.",
            'text-yellow-300', '[Synergy: Mug + Edge]',
            "On <b>Critical Hit</b>, Dagger Base Dice are <b>Doubled</b> (e.g., 1d4 -> 2d4)."
        ),
        parents: ['covet', 'sharpened_dagger'],
        effect: { type: 'sneak_attack_dice' }
    },
    'bloodcarver_dagger': {
        name: "Serrated Mastery",
        type: 'passive',
        branch: 'Dexterity',
        weaponReq: 'Dagger',
        description: _skillDesc(
            "Let it flow.",
            'text-cyan-300', '[Passive]',
            "<b>+50% Debuff Chance</b> (relative). <b>+50% Lifesteal</b> Amount."
        ),
        parents: ['sharpened_dagger'],
        effect: { type: 'bloodcarver_buff' }
    },
    'slipshot_rune': {
        name: "Shadow Piercing",
        type: 'synergy',
        branch: 'Dexterity',
        weaponReq: 'Dagger',
        description: _skillDesc(
            "Through one, into another.",
            'text-yellow-300', '[Synergy: Edge + Throw]',
            "<b>Phantom Throw</b> hits <b>Behind</b> target (50% Dmg). Throws ignore <b>50% Defense</b>."
        ),
        parents: ['sharpened_dagger', 'daggershot_rune'],
        effect: { type: 'slipshot_pierce' }
    },

    // -------------------------------------------------------------------------
    // 1G. STRENGTH — CORE, HEAVY ARMOR & GENERAL ARTS
    // -------------------------------------------------------------------------
    'power_strengthening': {
        name: "Titanic Grip",
        type: 'passive',
        branch: 'Strength',
        description: _skillDesc(
            "The giants of the Old World wielded mountains. We merely imitate them with steel, but the impact is no less devastating.",
            'text-red-300', '[Strength Passive]',
            "Deal <b>10% more damage</b> with Heavy Weapons."
        ),
        parents: ['muscle_control'],
        effect: { type: 'weapon_class_boost', classes: ['Hand-to-Hand', 'Longsword', 'Axe', 'Hammer', 'Lance'], value: 0.10 }
    },
    'weapon_mastery_str': {
        name: "Crushing Weight",
        type: 'passive',
        branch: 'Strength',
        description: _skillDesc(
            "Force equals mass times acceleration. You simply added more mass.",
            'text-yellow-300', '[Mastery: Weapon Upgrade]',
            "Increases the <b>Base Damage Dice</b> of all heavy weapons by one tier."
        ),
        parents: ['power_strengthening'],
        effect: { type: 'dice_upgrade', classes: ['Hand-to-Hand', 'Longsword', 'Axe', 'Hammer', 'Lance'] }
    },
    'honor_bound_teaching': {
        name: "The Knight's Code",
        type: 'passive',
        branch: 'Strength',
        description: _skillDesc(
            "Stand firm against the tide. Honor is the weight of your boots on the ground.",
            'text-cyan-300', '[Passive]',
            "<b>Longsword/Lance:</b> Gain Defense vs 1 enemy, or Damage vs 3+ enemies."
        ),
        parents: ['weapon_mastery_str'],
        effect: { type: 'honor_bound_buff' }
    },
    'barbaric_strength': {
        name: "Reckless Abandon",
        type: 'toggle',
        branch: 'Strength',
        description: _skillDesc(
            "Defense is for those who plan to live forever. You plan to live loudly.",
            'text-purple-300', '[Stance: Toggle]',
            "While active, deal <b>25% more damage</b>, but take <b>15% more damage</b>."
        ),
        parents: ['weapon_mastery_str'],
        effect: { toggle: 'barbaric_strength' }
    },

    // --- General Heavy Weapon Arts ---
    'power_swing': {
        name: "Sunder",
        type: 'active',
        branch: 'Strength',
        description: _skillDesc(
            "The hardest steel shatters like glass if struck with sufficient conviction. Break their guard, then break their bones.",
            'text-red-300', '[Active Art] [Cost: 15 MP]',
            "Deliver a crushing blow dealing <b>150% Damage</b>. Ignores 20% of the target's Defense."
        ),
        parents: ['power_strengthening'],
        effect: { action: 'power_swing', cost: 15 }
    },
    'heavier_swing': {
        name: "Impact",
        type: 'passive',
        branch: 'Strength',
        description: _skillDesc(
            "Nothing stops the mountain. Not stone, not steel, not bone. Your strikes echo like a war drum.",
            'text-cyan-300', '[Passive Upgrade]',
            "Your 'Sunder' ability now deals <b>170% Damage</b>."
        ),
        parents: ['power_swing'],
        effect: { type: 'power_swing_buff', value: 0.2 }
    },
    'barbaric_swing': {
        name: "Red Mist",
        type: 'active',
        branch: 'Strength',
        description: _skillDesc(
            "Abandon reason. Embrace the carnage. Let the rage take the wheel and drive you into the abyss.",
            'text-red-300', '[Active Art] [Cost: 20 MP]',
            "Enter a frenzy, striking <b>3 times</b> in rapid succession for 60% damage each hit."
        ),
        parents: ['power_swing'],
        effect: { action: 'barbaric_swing', cost: 20 }
    },
    'bone_shatter': {
        name: "Cataclysmic Slam",
        type: 'active',
        branch: 'Strength',
        description: _skillDesc(
            "Why cut when you can pulverize? Leave them nothing but dust and regret.",
            'text-red-300', '[Active Art] [Cost: 30 MP]',
            "Deal <b>200% Damage</b>. Has a <b>25% chance</b> to Paralyze the target."
        ),
        parents: ['heavier_swing'],
        effect: { action: 'bone_shatter', cost: 30 }
    },
    'blessing_of_giants': {
        name: "Titanic Legacy",
        type: 'passive',
        branch: 'Strength',
        description: _skillDesc(
            "The old blood sings. Strike with the weight of mountains, and the earth itself will bow.",
            'text-cyan-300', '[Strength Passive]',
            "Active Arts deal <b>20% more damage</b> when using Heavy Weapons."
        ),
        parents: ['heavier_swing'],
        effect: { type: 'heavy_art_buff', value: 0.20 }
    },

    // --- Heavy Armor Defense ---
    'heavy_armor_proficiency': {
        name: "Iron Clad",
        type: 'passive',
        branch: 'Strength',
        armorReq: 'Heavy',
        description: _skillDesc(
            "The weight of steel is a comfort, a wall between you and the void. Let them break their weapons on your skin.",
            'text-cyan-300', '[Defense Passive]',
            "While wearing Heavy Armor, you gain <b>+5% Block Chance</b>."
        ),
        parents: ['power_strengthening'],
        effect: { type: 'heavy_armor_block', value: 0.05 }
    },
    'high_quality_alloy': {
        name: "Metallurgy",
        type: 'passive',
        branch: 'Strength',
        armorReq: 'Heavy',
        description: _skillDesc(
            "Secrets of folding steel, learned from the deep dwarves. It does not bend; it breaks others.",
            'text-cyan-300', '[Defense Passive]',
            "Your Heavy Armor provides <b>20% more Defense</b> value."
        ),
        parents: ['heavy_armor_proficiency'],
        effect: { type: 'heavy_armor_def_mult', value: 1.2 }
    },
    'logistics_of_war': {
        name: "Logistics of War",
        type: 'passive',
        branch: 'Strength',
        armorReq: 'Heavy',
        description: _skillDesc(
            "Quantity has a quality all its own. Standardized parts mean standardized prices.",
            'text-cyan-300', '[Economy Passive]',
            "The cost of Heavy Armors and Shields with block properties is <b>decreased by 25%</b>."
        ),
        parents: ['high_quality_alloy'],
        effect: { type: 'heavy_gear_discount', value: 0.25 }
    },
    'impenetrable_alloy': {
        name: "Adamantine Skin",
        type: 'passive',
        branch: 'Strength',
        armorReq: 'Heavy',
        description: _skillDesc(
            "You are the fortress. Let them break their hands against your walls.",
            'text-cyan-300', '[Defense Passive]',
            "While wearing Heavy Armor, you represent a solid wall of iron. You <b>cannot take Critical Damage</b>."
        ),
        parents: ['logistics_of_war'],
        effect: { type: 'crit_immunity' }
    },
    'the_iron_kiss': {
        name: "The Iron Kiss",
        type: 'active',
        branch: 'Strength',
        armorReq: 'Heavy',
        description: _skillDesc(
            "A shield is just a hammer with a wider surface area. Introduce it to their face.",
            'text-red-300', '[Shield Art] [Cost: 10 MP]',
            "Deal <b>100% Shield Def + Physical Bonus</b> damage. <b>Knocks back</b> enemy 1 tile."
        ),
        parents: ['logistics_of_war'],
        effect: { action: 'shield_bash', cost: 10 }
    },
    'null_steel_plating': {
        name: "Null-Steel Plating",
        type: 'passive',
        branch: 'Strength',
        armorReq: 'Heavy',
        description: _skillDesc(
            "Steel usually conducts magic. Yours grounds it. Weave lead and quicksilver into the lattice.",
            'text-cyan-300', '[Defense Passive]',
            "Heavy Armor grants bonus <b>Magical Defense</b> equal to 20% of its physical Defense."
        ),
        parents: ['impenetrable_alloy'],
        effect: { type: 'heavy_armor_mag_def', value: 0.2 }
    },
    'aegis_of_the_soul': {
        name: "Aegis of the Soul",
        type: 'toggle',
        branch: 'Strength',
        armorReq: 'Heavy',
        description: _skillDesc(
            "Project your spirit outwards. Make the air around you as hard as the steel you wear.",
            'text-purple-300', '[Toggle: 20 MP/Turn]',
            "<b>+20% Phys Def</b>, <b>+10% Mag Def</b>, and <b>+50% Debuff Resist</b>."
        ),
        parents: ['impenetrable_alloy'],
        effect: { toggle: 'mana_steel_aura' }
    },
    'immovable_object': {
        name: "Immovable Object",
        type: 'toggle',
        branch: 'Strength',
        armorReq: 'Heavy',
        description: _skillDesc(
            "Let them come. You are the mountain. Hunker down behind your greatshield and refuse to budge.",
            'text-purple-300', '[Greatshield Toggle: 15 MP/Turn]',
            "<b>+25% Defense</b> and <b>Immunity to Crowd Control</b>."
        ),
        parents: ['the_iron_kiss'],
        effect: { toggle: 'lockdown' }
    },

    // -------------------------------------------------------------------------
    // 1H. LONGSWORD ARTS
    // -------------------------------------------------------------------------
    'riposte': {
        name: "Vengeful Guard",
        type: 'toggle',
        branch: 'Strength',
        weaponReq: 'Longsword',
        description: _skillDesc(
            "Pain sharpens your strike. Let them hit you. It will be the last thing they do.",
            'text-purple-300', '[Longsword Stance]',
            "While active, automatically <b>Counter-Attack</b> when hit in melee (Cost: 10 MP)."
        ),
        parents: ['honor_bound_teaching'],
        effect: { toggle: 'riposte' }
    },
    'armor_cleave': {
        name: "Sundering Hew",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Longsword',
        description: _skillDesc(
            "Steel folds like paper if you strike the stress point with enough hatred.",
            'text-red-300', '[Longsword Art] [Cost: 20 MP]',
            "Deals <b>150% Damage</b>. Reduces target's <b>Defense by 50%</b> for 3 turns."
        ),
        parents: ['riposte'],
        effect: { action: 'armor_cleave', cost: 20 }
    },
    'fools_guard': {
        name: "Gallows' Invitation",
        type: 'toggle',
        branch: 'Strength',
        weaponReq: 'Longsword',
        description: _skillDesc(
            "Lower your guard. Look weak. Invite them in, then snap the trap.",
            'text-purple-300', '[Longsword Stance]',
            "<b>-15% Defense</b>. Increases <b>Block, Dodge, and Parry</b> chance by <b>30% (Multiplicative)</b>."
        ),
        parents: ['riposte'],
        effect: { toggle: 'fools_guard' }
    },
    'quality_whetstone': {
        name: "Razor Discipline",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Longsword',
        description: _skillDesc(
            "A dull blade is a courtesy. You are not courteous.",
            'text-cyan-300', '[Passive]',
            "All Longsword attacks increase their <b>Damage Dice</b> by 1 step (e.g., d8 -> d10)."
        ),
        parents: ['riposte'],
        effect: { type: 'dice_upgrade', classes: ['Longsword'] }
    },
    'cleave_aura': {
        name: "Resonant Fracture",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Longsword',
        description: _skillDesc(
            "The air itself should bleed when you swing.",
            'text-cyan-300', '[Passive Upgrade]',
            "<b>Sundering Hew</b> deals <b>200% Damage</b>. It also launches a shockwave hitting enemies up to <b>3 tiles away</b> for 50% damage."
        ),
        parents: ['armor_cleave'],
        effect: { type: 'cleave_upgrade' }
    },
    'mordhau': {
        name: "The Murder-Stroke",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Longsword',
        description: _skillDesc(
            "Grip the blade. Smash with the hilt. It’s not elegant, but neither is a concussion.",
            'text-red-300', '[Longsword Art] [Cost: 10 MP]',
            "Requires <b>Gallows' Invitation</b>. Deals <b>75% Damage</b> and guarantees <b>Paralysis</b> (1 Turn)."
        ),
        parents: ['armor_cleave', 'fools_guard'],
        effect: { action: 'mordhau', cost: 10 }
    },
    'jokers_jest': {
        name: "Scornful Slash",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Longsword',
        description: _skillDesc(
            "A slap with the flat of the blade hurts the pride more than the flesh.",
            'text-red-300', '[Longsword Art] [Cost: 10 MP]',
            "Deals <b>125% Damage</b>, lowers enemy <b>Attack and Defense by 20%</b> (3 turns), and has a <b>25% chance</b> to inflict Inaccurate."
        ),
        parents: ['fools_guard'],
        effect: { action: 'jokers_jest', cost: 10 }
    },
    'connivers_backslash': {
        name: "Traitor's Riposte",
        type: 'synergy',
        branch: 'Strength',
        weaponReq: 'Longsword',
        description: _skillDesc(
            "They think they missed you. They don't realize they just missed their chance to live.",
            'text-yellow-300', '[Synergy: Invitation + Razor]',
            "Requires <b>Razor Discipline</b>. While in <b>Gallows' Invitation</b>, Block/Dodge triggers a <b>50% Damage</b> counter-attack."
        ),
        parents: ['fools_guard', 'quality_whetstone'],
        effect: { type: 'connivers_backslash' }
    },
    'serrated_blade': {
        name: "Cruel Serration",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Longsword',
        description: _skillDesc(
            "Cruel notches designed not just to cut, but to tear.",
            'text-cyan-300', '[Passive]',
            "Longswords have a <b>10% chance</b> to inflict Bleed (3 turns). Weapon Arts have a <b>20% chance</b>."
        ),
        parents: ['quality_whetstone'],
        effect: { type: 'longsword_bleed' }
    },
    'heavy_guillotine': {
        name: "Final Verdict",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Longsword',
        description: _skillDesc(
            "A king without armor is just a man waiting to die.",
            'text-red-300', '[Longsword Art] [Cost: 30 MP]',
            "Deals <b>200% Damage</b>. If target's Defense is lowered (e.g., by Sundering Hew), this attack is a <b>Guaranteed Crit</b> dealing <b>3x Damage</b>."
        ),
        parents: ['quality_whetstone', 'armor_cleave'],
        effect: { action: 'heavy_guillotine', cost: 30 }
    },

    // -------------------------------------------------------------------------
    // 1I. LANCE ARTS
    // -------------------------------------------------------------------------
    'charge': {
        name: "Momentum",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Lance',
        description: _skillDesc(
            "A lance in motion is a siege engine. Become the battering ram. Newton's laws apply to goblins just as well as apples.",
            'text-cyan-300', '[Lance Passive]',
            "Move at least <b>2 tiles</b> before attacking to deal <b>50% more damage</b>."
        ),
        parents: ['honor_bound_teaching'],
        effect: { type: 'charge_buff' }
    },
    'tempest_lance': {
        name: "Tempest Lance",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Lance',
        description: _skillDesc(
            "Hurl the spear with the force of a gale. Let it fly true.",
            'text-red-300', '[Lance Art] [Cost: 25 MP]',
            "Hurls the Lance dealing <b>200% Damage</b>. Range increased by <b>+2</b>."
        ),
        parents: ['charge'],
        effect: { action: 'tempest_lance', cost: 25 }
    },
    'giant_hunt': {
        name: "Behemoth Stalker",
        type: 'toggle',
        branch: 'Strength',
        weaponReq: 'Lance',
        description: _skillDesc(
            "They call them monsters. You call them 'large targets.' There is a specific art to bleeding something that is larger than a house.",
            'text-purple-300', '[Lance Stance] [15 MP/Attack]',
            "<b>+10% Damage</b> per Rarity level above Common. <b>+10% vs Bosses</b>."
        ),
        parents: ['charge'],
        effect: { toggle: 'giant_hunt' }
    },
    'phalanx_formation': {
        name: "Iron Bastion",
        type: 'toggle',
        branch: 'Strength',
        weaponReq: 'Lance',
        description: _skillDesc(
            "One man is a warrior. One man who refuses to move is a wall. Plant your feet and become the boundary line.",
            'text-purple-300', '[Lance Stance]',
            "<b>+30% Defense</b> but <b>Immobile</b>. Enemies entering Lance range take <b>50% Damage</b> immediately."
        ),
        parents: ['charge'],
        effect: { toggle: 'phalanx_formation' }
    },
    'thunderous_tempest': {
        name: "Forked Lightning",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Lance',
        description: _skillDesc(
            "Lightning follows the path of least resistance. So does death.",
            'text-cyan-300', '[Passive Upgrade]',
            "<b>Tempest Lance</b> arcs to 2 enemies within 1 tile of the target for <b>50% Damage</b>."
        ),
        parents: ['tempest_lance'],
        effect: { type: 'tempest_arc' }
    },
    'mortal_smite': {
        name: "Titan-Bane Penetration",
        type: 'synergy',
        branch: 'Strength',
        weaponReq: 'Lance',
        description: _skillDesc(
            "Armor is just a suggestion. Scales are just texture. When you aim for the heart of a god, physics is merely an obstacle to be ignored.",
            'text-yellow-300', '[Synergy: Stalker + Tempest]',
            "If <b>Behemoth Stalker</b> is active: <b>Tempest Lance</b> pierces Defense (scales with Rarity). Vs Legend/Boss: <b>+1 Range, +50% Base Dmg</b>."
        ),
        parents: ['tempest_lance', 'giant_hunt'],
        effect: { type: 'mortal_smite' }
    },
    'divine_slayer': {
        name: "God-Eater",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Lance',
        description: _skillDesc(
            "If it bleeds, we can kill it. If it doesn't bleed, we will carve until we find something that does.",
            'text-cyan-300', '[Passive]',
            "Against Legendary/Boss enemies, increase <b>Dice Progression by 2 steps</b> (e.g., d8 becomes d12)."
        ),
        parents: ['giant_hunt'],
        effect: { type: 'divine_slayer' }
    },
    'world_turtle_formation': {
        name: "Aspidochelone Stance",
        type: 'toggle',
        branch: 'Strength',
        weaponReq: 'Lance',
        description: _skillDesc(
            "The Island Turtle. The world rests on your back. You are not just a soldier; you are the terrain. Let them break their waves against your shore.",
            'text-purple-300', '[Synergy Toggle] [15 MP/Turn]',
            "Requires <b>Stalker & Bastion</b> active. Defense bonus becomes <b>50%</b>. Opportunity attack triggers on <b>ANY enemy move</b> in range."
        ),
        parents: ['giant_hunt', 'phalanx_formation'],
        effect: { toggle: 'world_turtle_formation' }
    },
    'absolute_defense': {
        name: "Aegis of the Legion",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Lance',
        description: _skillDesc(
            "A shield held only for oneself is vanity. A shield extended to a brother is victory.",
            'text-cyan-300', '[Passive]',
            "<b>+10% Block</b>. Allies within Lance range gain your <b>Iron Bastion</b> Defense bonus."
        ),
        parents: ['phalanx_formation'],
        effect: { type: 'absolute_defense' }
    },
    'last_stand': {
        name: "The Final Horizon",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Lance',
        description: _skillDesc(
            "The sun is setting. Make sure it sets on them, not us. Scream defiance until the void blinks.",
            'text-red-300', '[Lance Art] [Cost: 50 MP]',
            "<b>+25% Atk/Def</b>. Cannot Flee. Next <b>Tempest Lance</b> becomes a Charge (automatically triggers Momentum)."
        ),
        parents: ['phalanx_formation', 'tempest_lance'],
        effect: { action: 'last_stand', cost: 50 }
    },

    // -------------------------------------------------------------------------
    // 1J. HAND-TO-HAND (FIST) ARTS
    // -------------------------------------------------------------------------
    'savage_beast_claw': {
        name: "Bone-Breaker Flurry",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Hand-to-Hand',
        description: _skillDesc(
            "Violence in its purest form. No steel, only bone, blood, and the sound of snapping cartilage.",
            'text-red-300', '[Fist Art] [Cost: 25 MP]',
            "Unleash a barrage of 5 rapid punches, dealing <b>35% damage</b> each."
        ),
        parents: ['barbaric_strength'],
        effect: { action: 'savage_beast_claw', cost: 25 }
    },
    'iron_mountain_stance': {
        name: "Iron-Root Stance",
        type: 'toggle',
        branch: 'Strength',
        weaponReq: 'Hand-to-Hand',
        description: _skillDesc(
            "Become the mountain. Immovable. Unbreakable. The storm breaks against you, not the other way around.",
            'text-purple-300', '[Fist Stance] [5 MP/Turn]',
            "<b>+50% Defense</b>. Fists deal <b>+1d4 Damage</b>. Movement Speed reduced to <b>1 tile</b>."
        ),
        parents: ['savage_beast_claw'],
        effect: { toggle: 'iron_mountain' }
    },
    'glacial_palm': {
        name: "Resonant Palm",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Hand-to-Hand',
        description: _skillDesc(
            "Condense your ki into a singularity. Strike not the flesh, but the vibrations that hold it together.",
            'text-red-300', '[Fist Art] [Cost: 30 MP]',
            "Prepares an attack for 1 turn. On the next turn, deals <b>250% Damage</b> that ignores <b>50% Defense</b>."
        ),
        parents: ['savage_beast_claw'],
        effect: { action: 'glacial_palm', cost: 30 }
    },
    'way_of_empty_hand': {
        name: "Naked Tranquility",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Hand-to-Hand',
        description: _skillDesc(
            "Steel is a crutch. Armor is a cage. To be truly lethal, one must be unburdened.",
            'text-cyan-300', '[Unarmored Passive]',
            "If wearing No Armor with Fists: <b>Double Base Defense</b>, enable <b>10% Dodge</b> and <b>10% Block</b>."
        ),
        parents: ['savage_beast_claw'],
        effect: { type: 'empty_hand' }
    },
    'avalanche_drop': {
        name: "Meteor Drop",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Hand-to-Hand',
        description: _skillDesc(
            "Gravity is the ultimate weapon. Fall upon them like a star dying in the cold sky.",
            'text-red-300', '[Fist Art] [Cost: 25 MP]',
            "<b>150% Damage</b>. <b>25% Paralyze</b> chance. Adds <b>50% Damage</b> scaling based on your <b>Physical Defense</b>."
        ),
        parents: ['iron_mountain_stance'],
        effect: { action: 'avalanche_drop', cost: 25 }
    },
    'tectonic_shift': {
        name: "Tectonic Shift",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Hand-to-Hand',
        description: _skillDesc(
            "When the earth moves, it does not strike once. It grinds until nothing is left.",
            'text-cyan-300', '[Fist Passive]',
            "If <b>Iron-Root Stance</b> is active, <b>Resonant Palm</b> becomes a 3-hit chain dealing <b>100% Damage</b> each."
        ),
        parents: ['iron_mountain_stance', 'glacial_palm'],
        effect: { type: 'tectonic_shift' }
    },
    'shatterpoint_impact': {
        name: "Concussive Blast",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Hand-to-Hand',
        description: _skillDesc(
            "Flesh ripples. Bone resonates. Strike the frequency, and the structure fails.",
            'text-cyan-300', '[Fist Passive]',
            "Fist Arts gain a <b>15% Chance</b> (normal hits 5%) to Paralyze (1 turn). Stacks with other sources."
        ),
        parents: ['glacial_palm'],
        effect: { type: 'shatterpoint' }
    },
    'vacuum_fist': {
        name: "Aero-Vajra",
        type: 'toggle',
        branch: 'Strength',
        weaponReq: 'Hand-to-Hand',
        description: _skillDesc(
            "Strike with such velocity that the air itself becomes a spear.",
            'text-purple-300', '[Fist Stance]',
            "Requires <b>Naked Tranquility</b>. Fist Arts gain <b>+2 Range</b> and <b>Pierce</b> (50% dmg to collaterals). <b>+10 MP Cost</b>."
        ),
        parents: ['glacial_palm', 'way_of_empty_hand'],
        effect: { toggle: 'vacuum_fist' }
    },
    'flowing_water': {
        name: "Swift Agility",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Hand-to-Hand',
        description: _skillDesc(
            "Be like water. Crash like a wave, retreat like the tide.",
            'text-cyan-300', '[Unarmored Passive]',
            "Improves <b>Naked Tranquility</b>: <b>+2 Move Speed</b> and gain a 3rd follow-up attack (50% Damage)."
        ),
        parents: ['way_of_empty_hand'],
        effect: { type: 'flowing_water' }
    },
    'titans_grip': {
        name: "Unarmed Mastery",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Hand-to-Hand',
        description: _skillDesc(
            "Your grip is so absolute you can wield a bulwark without losing the lethality of your fist.",
            'text-cyan-300', '[Passive]',
            "While <b>Iron-Root Stance</b> is active, you may equip a <b>Shield</b> or <b>Catalyst</b> alongside Fists."
        ),
        parents: ['way_of_empty_hand', 'iron_mountain_stance'],
        effect: { type: 'titans_grip' }
    },

    // -------------------------------------------------------------------------
    // 1K. HAMMER ARTS
    // -------------------------------------------------------------------------
    'swinging_momentum': {
        name: "Swinging Momentum",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Hammer',
        description: _skillDesc(
            "Rhythm is power. Once the pendulum starts, nothing stops it.",
            'text-cyan-300', '[Hammer Passive]',
            "Consecutive hits on same target add <b>+10% Damage</b> (Max 50%). Resets on move/switch."
        ),
        parents: ['barbaric_strength'],
        effect: { type: 'hammer_momentum' }
    },
    'impact_tremor': {
        name: "Impact Tremor",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Hammer',
        description: _skillDesc(
            "Shatter their footing and the earth will swallow them whole.",
            'text-red-300', '[Hammer Art] [Cost: 25 MP]',
            "Slam ground for <b>150% Dmg</b> + Splash (Neighbors take 75%)."
        ),
        parents: ['swinging_momentum'],
        effect: { action: 'impact_tremor', cost: 25 }
    },
    'dwarven_battle_arts': {
        name: "Dwarven Battle Arts",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Hammer',
        description: _skillDesc(
            "Ancient techniques of stone and steel.",
            'text-cyan-300', '[Passive]',
            "<b>+10% Atk/Def</b> with Hammers. <b>+10% Drop Rate</b> for Equipment & Gold."
        ),
        parents: ['swinging_momentum'],
        effect: { type: 'dwarf_arts_buff' }
    },
    'titan_swing': {
        name: "Titan's Swing",
        type: 'toggle',
        branch: 'Strength',
        weaponReq: 'Hammer',
        description: _skillDesc(
            "Strike with the strength of giants.",
            'text-purple-300', '[Toggle: 10 MP/Turn]',
            "<b>+10% Dmg</b>. <b>50% Knockback Chance</b>. <b>-1 Move Speed</b>."
        ),
        parents: ['swinging_momentum'],
        effect: { toggle: 'titan_swing' }
    },
    'heavy_meteoric_charge': {
        name: "Meteoric Impact",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Hammer',
        description: _skillDesc(
            "Become the comet.",
            'text-red-300', '[Hammer Art] [Cost: 50 MP]',
            "Charge 2 tiles. Slam for <b>150% Dmg</b> (Target) / <b>100% Dmg</b> (8 Neighbors). <b>50% Paralyze Chance</b>."
        ),
        parents: ['impact_tremor'],
        effect: { action: 'heavy_meteoric_charge', cost: 50 }
    },
    'high_quality_hammer': {
        name: "Masterwork Haft",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Hammer',
        description: _skillDesc(
            "Balance is key. A better tool makes for a better strike.",
            'text-cyan-300', '[Synergy: Tremor + Dwarf]',
            "Hammers gain +1 Dice Tier. <b>Impact Tremor</b> & <b>Meteoric Impact</b> deal <b>+50% Damage</b>."
        ),
        parents: ['impact_tremor', 'dwarven_battle_arts'],
        effect: { type: 'hq_hammer' }
    },
    'mountain_magic_arts': {
        name: "Rune of the Mountain",
        type: 'toggle',
        branch: 'Strength',
        weaponReq: 'Hammer',
        description: _skillDesc(
            "The earth lends its weight. The stone lends its certainty.",
            'text-purple-300', '[Toggle]',
            "Secondary Effects trigger <b>2x more often</b>. Hammers gain <b>5% Crit</b> / <b>2.0x Crit Dmg</b>."
        ),
        parents: ['dwarven_battle_arts'],
        effect: { toggle: 'mountain_magic_arts' }
    },
    'landslide_movement_arts': {
        name: "Landslide Stance",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Hammer',
        description: _skillDesc(
            "Unstoppable force meets movable object.",
            'text-cyan-300', '[Synergy: Dwarf + Titan]',
            "Buffs <b>Dwarven Battle Arts</b> to <b>15%</b>. If <b>Titan's Swing</b> knocks back, <b>Chase & Hit</b> (25% Dmg)."
        ),
        parents: ['dwarven_battle_arts', 'titan_swing'],
        effect: { type: 'landslide_arts' }
    },
    'titans_range': {
        name: "Reach of the Colossus",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Hammer',
        description: _skillDesc(
            "Nowhere to hide.",
            'text-cyan-300', '[Passive]',
            "<b>+1 Hammer Range</b>. <b>+1 Meteoric Impact Range</b>. <b>Titan's Swing</b> Knockback becomes <b>100%</b>."
        ),
        parents: ['titan_swing'],
        effect: { type: 'titans_range' }
    },
    'divine_mining_arts': {
        name: "Seismic Reshaping",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Hammer',
        description: _skillDesc(
            "The world is your anvil.",
            'text-cyan-300', '[Synergy: Titan + Tremor]',
            "If <b>Titan's Swing</b> active: <b>Impact Tremor</b> deals <b>200% Dmg</b> + Extended Splash (Cross). <b>Meteoric Impact</b> gains Extended Splash (75%)."
        ),
        parents: ['titan_swing', 'impact_tremor'],
        effect: { type: 'divine_mining' }
    },

    // -------------------------------------------------------------------------
    // 1L. AXE ARTS
    // -------------------------------------------------------------------------
    'woodcutter': {
        name: "Hewing Strikes",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Axe',
        description: _skillDesc(
            "A tree falls one chop at a time. A giant falls the same way.",
            'text-cyan-300', '[Axe Passive]',
            "Consecutive hits on the same target reduce their <b>Defense by 5%</b> (Stacks up to 5 times)."
        ),
        parents: ['barbaric_strength'],
        effect: { type: 'hewing_strikes' }
    },
    'tomahawk_hurl': {
        name: "Tomahawk Hurl",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Axe',
        description: _skillDesc(
            "If you can't reach them, bring the edge to them.",
            'text-red-300', '[Axe Art] [Cost: 25 MP]',
            "Throw axe at <b>Range +2</b> for <b>150% Damage</b>. <b>+10% Crit Chance</b> & <b>1.5x Crit Dmg</b>."
        ),
        parents: ['woodcutter'],
        effect: { action: 'tomahawk_hurl', cost: 25 }
    },
    'crimson_feast': {
        name: "Crimson Feast",
        type: 'toggle',
        branch: 'Strength',
        weaponReq: 'Axe',
        description: _skillDesc(
            "The beast feeds to live. You live to feed.",
            'text-purple-300', '[Toggle: 10 MP/Turn]',
            "Axe hits recover <b>5% Max HP</b> + <b>5% Lifesteal</b>."
        ),
        parents: ['woodcutter'],
        effect: { toggle: 'crimson_feast' }
    },
    'scavengers_eye': {
        name: "Scavenger's Eye",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Axe',
        description: _skillDesc(
            "In the harsh north, nothing is wasted. Bones, meat, scrap... it all has value.",
            'text-cyan-300', '[Passive]',
            "<b>+10% Drop Rate</b> for Ingredients and Junk items."
        ),
        parents: ['woodcutter'],
        effect: { type: 'scavenger_loot' }
    },
    'earth_splitter': {
        name: "Earth-Splitter",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Axe',
        description: _skillDesc(
            "Sunder the ground they stand on.",
            'text-red-300', '[Axe Art] [Cost: 50 MP]',
            "Slam ground for <b>200% Damage</b> in a <b>3-tile Cone</b>. Applies <b>2 Stacks</b> of Hewing Strikes."
        ),
        parents: ['tomahawk_hurl'],
        effect: { action: 'earth_splitter', cost: 50 }
    },
    'predators_wisdom': {
        name: "Predator's Wisdom",
        type: 'synergy',
        branch: 'Strength',
        weaponReq: 'Axe',
        description: _skillDesc(
            "Know where the blood flows deepest.",
            'text-yellow-300', '[Synergy: Feast + Hurl]',
            "If <b>Crimson Feast</b> active: Normal Attacks gain <b>+5% Crit</b>. <b>Tomahawk Hurl</b> gains <b>+15% Crit / 2.0x Mult</b>. <b>Earth-Splitter</b> adds 3 stacks."
        ),
        parents: ['tomahawk_hurl', 'crimson_feast'],
        effect: { type: 'predators_wisdom' }
    },
    'rite_old_gods': {
        name: "Rite of the Old Gods",
        type: 'toggle',
        branch: 'Strength',
        weaponReq: 'Axe',
        description: _skillDesc(
            "Blood for power. A fair trade in the frozen wastes.",
            'text-purple-300', '[Toggle]',
            "Lose <b>10% Current HP/Turn</b> to gain <b>10% Max MP/Turn</b>. While active, <b>Crimson Feast</b> costs <b>0 MP</b> and grants +10% Atk/Def/Crit."
        ),
        parents: ['crimson_feast'],
        effect: { toggle: 'rite_old_gods' }
    },
    'gore_crazed_howl': {
        name: "Gore-Crazed Howl",
        type: 'active',
        branch: 'Strength',
        weaponReq: 'Axe',
        description: _skillDesc(
            "Let the red mist descend.",
            'text-red-300', '[Buff Art] [Cost: 25 MP]',
            "<b>+50% Dmg</b>, <b>-50% Def</b> (3 Turns). Stacks with Enrage. If <b>Scavenger's Eye</b> unlocked: Normal Attacks become a <b>3-Hit Chain</b> (50% Dmg each)."
        ),
        parents: ['crimson_feast', 'scavengers_eye'],
        effect: { action: 'gore_crazed_howl', cost: 25 }
    },
    'iron_stomach': {
        name: "Iron Stomach",
        type: 'passive',
        branch: 'Strength',
        weaponReq: 'Axe',
        description: _skillDesc(
            "If it doesn't kill you, it feeds you.",
            'text-cyan-300', '[Passive]',
            "HP/MP Potions restore <b>25% more</b>. Buff potions last <b>25% longer</b>."
        ),
        parents: ['scavengers_eye'],
        effect: { type: 'potion_boost' }
    },
    'head_hunters_discipline': {
        name: "Head-Hunter's Discipline",
        type: 'synergy',
        branch: 'Strength',
        weaponReq: 'Axe',
        description: _skillDesc(
            "Chaos is useful. Controlled chaos is deadly.",
            'text-yellow-300', '[Synergy: Scavenger + Hurl]',
            "<b>Tomahawk Hurl</b>: +1 Range, +50% Dmg. <b>Scavenger's Eye</b>: Now grants <b>+10% XP & Gold</b>."
        ),
        parents: ['scavengers_eye', 'tomahawk_hurl'],
        effect: { type: 'precision_training' }
    },

    // =========================================================================
    // SECTION 2: MAGICAL HEMISPHERE
    // =========================================================================
    'focus_point': {
        name: "Third Eye Open",
        type: 'passive',
        branch: 'Magic',
        description: _skillDesc(
            "You can see the invisible energy of the world, humming like a plucked string. You do not just see the world; you see its source code.",
            'text-cyan-300', '[Magic Passive]',
            "All Spells deal <b>5% more damage</b>."
        ),
        parents: ['the_root'],
        effect: { type: 'mag_dmg_mult', value: 0.05 }
    },

    // -------------------------------------------------------------------------
    // 2A. MAGIC — UTILITY (MANA CONTROL)
    // -------------------------------------------------------------------------
    'mana_control': {
        name: "Mental Discipline",
        type: 'passive',
        branch: 'Magic - Utility',
        description: _skillDesc(
            "Do not force the spell. Guide it. The Aether is a torrent; to drink from it without drowning requires an iron will.",
            'text-cyan-300', '[Utility Passive]',
            "All spells cost <b>5% less Mana</b>."
        ),
        parents: ['focus_point'],
        effect: { type: 'mana_reduction_pct', value: 0.05 }
    },
    'higher_mana_control': {
        name: "Arcane Weaving",
        type: 'passive',
        branch: 'Magic - Utility',
        description: _skillDesc(
            "Stitch the threads of the aether with efficiency. Waste nothing, for the void watches every drop spent.",
            'text-cyan-300', '[Utility Passive]',
            "All spells cost an additional <b>10% less Mana</b> (Cumulative)."
        ),
        parents: ['mana_control'],
        effect: { type: 'mana_reduction_pct', value: 0.10 }
    },
    'innate_manipulation': {
        name: "Living Conduit",
        type: 'passive',
        branch: 'Magic - Utility',
        description: _skillDesc(
            "Magic flows from you as easily as breath. You are the vessel, the gate, and the key.",
            'text-cyan-300', '[Utility Passive]',
            "All spells cost an additional <b>15% less Mana</b> (Cumulative, 30% total)."
        ),
        parents: ['higher_mana_control'],
        effect: { type: 'mana_reduction_pct', value: 0.15 }
    },
    'harmonic_attunement': {
        name: "Magical Resonance",
        type: 'passive',
        branch: 'Magic - Utility',
        description: _skillDesc(
            "Chaos is a ladder, but reliability is the ground beneath it. Tune your soul to the frequency of certainty.",
            'text-cyan-300', '[Passive]',
            "When rolling spell damage, a <b>1</b> is converted to a <b>2</b>."
        ),
        parents: ['innate_manipulation'],
        effect: { type: 'min_roll_2' }
    },
    'mana_overloading': {
        name: "Soul Burn",
        type: 'toggle',
        branch: 'Magic - Utility',
        description: _skillDesc(
            "Let it tear through your veins. Power demands a price, paid in exhaustion and blood.",
            'text-purple-300', '[Stance: Toggle]',
            "Spells deal <b>1.5x Damage</b> but cost <b>Double Mana</b>."
        ),
        parents: ['higher_mana_control'],
        effect: { toggle: 'mana_overload' }
    },
    'void_trance': {
        name: "Meditate",
        type: 'toggle',
        branch: 'Magic - Utility',
        description: _skillDesc(
            "To fill the vessel, one must first empty the mind. Silence the world, and the mana will return.",
            'text-purple-300', '[Stance: Toggle]',
            "Regen <b>20% MP/turn</b> but cannot cast spells."
        ),
        parents: ['mana_overloading'],
        effect: { toggle: 'void_trance' }
    },
    'vital_stasis': {
        name: "Catnap",
        type: 'toggle',
        branch: 'Magic - Utility',
        description: _skillDesc(
            "The body heals when the spirit is still. Become stone, and let the earth knit your flesh.",
            'text-purple-300', '[Stance: Toggle]',
            "Regen <b>5% HP/turn</b> but cannot move."
        ),
        parents: ['mana_overloading'],
        effect: { toggle: 'vital_stasis' }
    },

    // -------------------------------------------------------------------------
    // 2B. MAGIC — AREA OF EFFECT (FLUX CONTROL)
    // -------------------------------------------------------------------------
    'flux_control': {
        name: "Unstable Geometry",
        type: 'passive',
        branch: 'Magic - AoE',
        description: _skillDesc(
            "Let it bleed. A spell shouldn't just hit a target; it should consume the space around them.",
            'text-cyan-300', '[AoE Passive]',
            "Area-of-Effect spells deal <b>10% more damage</b>."
        ),
        parents: ['focus_point'],
        effect: { type: 'aoe_dmg_mult', value: 0.10 }
    },
    'concentrated_spread': {
        name: "Shockwaves",
        type: 'passive',
        branch: 'Magic - AoE',
        description: _skillDesc(
            "The explosion is not the end; it is only the beginning. The air itself should shatter.",
            'text-cyan-300', '[AoE Passive]',
            "Splash damage from area spells is <b>10% stronger</b>."
        ),
        parents: ['flux_control'],
        effect: { type: 'splash_boost', value: 0.10 }
    },
    'lobbed_fire': {
        name: "Artillery",
        type: 'passive',
        branch: 'Magic - AoE',
        description: _skillDesc(
            "Distance is safety. Rain destruction from beyond their reach, like a god passing judgment.",
            'text-cyan-300', '[AoE Passive]',
            "Cast AoE spells from <b>1 tile further away</b>."
        ),
        parents: ['concentrated_spread'],
        effect: { type: 'aoe_range', value: 1 }
    },
    'siege_protocol': {
        name: "Heavy Artillery",
        type: 'passive',
        branch: 'Magic - AoE',
        description: _skillDesc(
            "Why shatter a shield when you can level the fortress?",
            'text-cyan-300', '[AoE Passive]',
            "AoE spells deal <b>15% more damage</b>, but cost <b>10% more Mana</b>."
        ),
        parents: ['lobbed_fire'],
        effect: { type: 'siege_protocol' }
    },
    'rain_of_ruin': {
        name: "Bombardment",
        type: 'toggle',
        branch: 'Magic - AoE',
        description: _skillDesc(
            "It is not about accuracy; it is about volume. Let the sky fall.",
            'text-purple-300', '[Stance: Toggle]',
            "AoE spells cost <b>50% more Mana</b> but fire <b>3 times</b> at 60% damage. <i>(Mutually exclusive with Unstable Concentration)</i>"
        ),
        parents: ['lobbed_fire'],
        effect: { toggle: 'rain_of_ruin' }
    },
    'ground_zero': {
        name: "Eye of the Storm",
        type: 'toggle',
        branch: 'Magic - AoE',
        description: _skillDesc(
            "Focus the singularity. Forget the edges. Make the center absolute.",
            'text-purple-300', '[Stance: Toggle]',
            "AoE spells deal <b>+30% Damage</b> to the main target, but <b>-50% Splash Damage</b>."
        ),
        parents: ['concentrated_spread'],
        effect: { toggle: 'ground_zero' }
    },
    'singularity': {
        name: "Unstable Concentration",
        type: 'toggle',
        branch: 'Magic - AoE',
        description: _skillDesc(
            "Force the storm into a bottle. Compress the chaos into a single point of annihilation.",
            'text-purple-300', '[Stance: Toggle]',
            "AoE spells become <b>Single Target</b> dealing <b>200% Damage</b> (Cost: <b>Double MP</b>). <i>(Mutually exclusive with Bombardment)</i>"
        ),
        parents: ['ground_zero'],
        effect: { toggle: 'singularity' }
    },
    'aftershock': {
        name: "Long Lasting Storm",
        type: 'passive',
        branch: 'Magic - AoE',
        description: _skillDesc(
            "The echoes kill just as surely as the shout. The storm lingers.",
            'text-cyan-300', '[AoE Passive]',
            "Removes the splash damage penalty from 'Eye of the Storm'."
        ),
        parents: ['ground_zero'],
        effect: { type: 'aftershock' }
    },

    // -------------------------------------------------------------------------
    // 2C. MAGIC — SINGLE TARGET (CONCENTRATION)
    // -------------------------------------------------------------------------
    'concentration_training': {
        name: "Tunnel Vision",
        type: 'passive',
        branch: 'Magic - ST',
        description: _skillDesc(
            "There is only you and the target. The rest of the world fades to gray. Silence the noise.",
            'text-cyan-300', '[ST Passive]',
            "Single-Target spells deal <b>10% more damage</b>."
        ),
        parents: ['focus_point'],
        effect: { type: 'st_dmg_mult', value: 0.10 }
    },
    'spell_sniper': {
        name: "Far-Sight",
        type: 'passive',
        branch: 'Magic - ST',
        description: _skillDesc(
            "Magic flies true if the mind is clear. You can hit a fly from across the hall.",
            'text-cyan-300', '[ST Passive]',
            "Cast Single-Target spells from <b>1 tile further away</b>."
        ),
        parents: ['concentration_training'],
        effect: { type: 'st_range', value: 1 }
    },
    'focused_fire': {
        name: "Ray Focusing",
        type: 'passive',
        branch: 'Magic - ST',
        description: _skillDesc(
            "Pierce the dark. A beam of light never deviates, and neither should you.",
            'text-cyan-300', '[ST Passive]',
            "Cast Single-Target spells from an additional <b>1 tile further away</b>."
        ),
        parents: ['spell_sniper'],
        effect: { type: 'st_range', value: 1 }
    },
    'aetheric_lance': {
        name: "Ethereal Lance",
        type: 'toggle',
        branch: 'Magic - ST',
        description: _skillDesc(
            "Physical laws are suggestions. Ignore the shield; strike the soul.",
            'text-purple-300', '[Stance: Toggle]',
            "<b>Passive:</b> Ignore 10% Mag Def. <br><b>Active:</b> Pay +10 MP to pierce target and hit enemy behind for 50%."
        ),
        parents: ['focused_fire'],
        effect: { toggle: 'aetheric_lance' }
    },
    'arcane_sigil': {
        name: "Sigil of Inevitability",
        type: 'active',
        branch: 'Magic - ST',
        description: _skillDesc(
            "Paint them in aether. Mark them for deletion. The Weave rejects their existence.",
            'text-red-300', '[Active Art] [Cost: 20 MP]',
            "Mark a target. They take <b>20% increased Magic Damage</b> until they die or you switch targets."
        ),
        parents: ['focused_fire'],
        effect: { action: 'arcane_sigil', cost: 20 }
    },
    'power_blast': {
        name: "Overcharge",
        type: 'toggle',
        branch: 'Magic - ST',
        description: _skillDesc(
            "Pour everything into one shot. Risk the burnout for the kill.",
            'text-purple-300', '[Stance: Toggle]',
            "ST spells deal <b>25% more damage</b> and knockback, but cost <b>50% more Mana</b>."
        ),
        parents: ['spell_sniper'],
        effect: { toggle: 'power_blast' }
    },
    'harmonic_escalation': {
        name: "Resonant Cascade",
        type: 'passive',
        branch: 'Magic - ST',
        description: _skillDesc(
            "Heat builds pressure. The resonance grows louder with every strike until the target shatters.",
            'text-cyan-300', '[Passive]',
            "Consecutive hits on same target increase damage by <b>10%</b> (Max 50%)."
        ),
        parents: ['power_blast'],
        effect: { type: 'harmonic_escalation' }
    },
    'mana_barrage': {
        name: "Aetheric Torrent",
        type: 'toggle',
        branch: 'Magic - ST',
        description: _skillDesc(
            "Quantity is a quality all its own. Drown them in bolts of pure light.",
            'text-purple-300', '[Stance: Toggle]',
            "ST spells cost <b>50% more MP</b> but fire a <b>3-round burst</b> (60% dmg each)."
        ),
        parents: ['power_blast'],
        effect: { toggle: 'mana_barrage' }
    },

    // =========================================================================
    // SECTION 3: ELEMENTAL MASTERY (HYBRID)
    // =========================================================================
    'elemental_ignition': {
        name: "Prismatic Convergence",
        // Fixed capitalization ('Trigger' -> 'trigger') so UI filters & colors match
        type: 'trigger',
        branch: 'Magic - Elemental',
        elementReq: 'elemental',
        description: _skillDesc(
            "Weave the elements into a chain reaction. Start the fire, fan the flames, ride the storm.",
            'text-yellow-300', '[Trigger: Elemental]',
            "The first time you use a specific element in battle, it deals <b>10% extra damage</b>."
        ),
        parents: ['focus_point'],
        effect: { type: 'elemental_ignition' }
    },
    'greater_infusion': {
        name: "Aetheric Saturation",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'elemental',
        description: _skillDesc(
            "The blade is not merely coated; it drinks the element. Fire does not just burn; it consumes.",
            'text-cyan-300', '[Elemental Passive]',
            "Weapons infused with Elemental Essence deal <b>1d10</b> bonus damage (up from 1d8)."
        ),
        parents: ['elemental_ignition'],
        effect: { type: 'infusion_buff', dice: 10 }
    },
    'elemental_absorption': {
        name: "Harmonic Damping",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'elemental',
        description: _skillDesc(
            "To understand the storm is to walk through it unscathed. You vibrate at the frequency of the magic striking you.",
            'text-cyan-300', '[Elemental Passive]',
            "Take <b>10% Less Damage</b> from elemental enemies. Elemental Weakness damage on Armor/Shield reduced to <b>175%</b> (from 200%)."
        ),
        parents: ['greater_infusion'],
        effect: { type: 'elemental_resist_buff' }
    },
    'essence_mastery': {
        name: "Essence Resonance",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'elemental',
        description: _skillDesc(
            "You hear the song trapped within the crystallized magic. When you release it, it screams.",
            'text-cyan-300', '[Elemental Passive]',
            "Using Elemental Essence items deals <b>Double Damage</b>. Essence drop rate increased by <b>50%</b>."
        ),
        parents: ['elemental_absorption'],
        effect: { type: 'essence_buff' }
    },
    'classical_understanding': {
        name: "Primal Elements",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'elemental',
        description: _skillDesc(
            "Heat, Flow, Stability, Breath. The foundations of reality.",
            'text-cyan-300', '[Elemental Passive]',
            "Gain <b>+10% Damage</b> with Fire, Water, Earth, and Wind."
        ),
        parents: ['elemental_ignition'],
        effect: { type: 'elemental_boost', elements: ['fire', 'water', 'earth', 'wind'], value: 0.10 }
    },
    'natural_study': {
        name: "Storm and Root",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'elemental',
        description: _skillDesc(
            "The chaotic vitality of the wild. Life grows, lightning strikes. Both are uncontrolled.",
            'text-cyan-300', '[Elemental Passive]',
            "Gain <b>+10% Damage</b> with Lightning and Nature."
        ),
        parents: ['elemental_ignition'],
        effect: { type: 'elemental_boost', elements: ['lightning', 'nature'], value: 0.10 }
    },
    'paradox_research': {
        name: "Cosmic Duality",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'elemental',
        description: _skillDesc(
            "Existence and Oblivion, dancing in the dark. To understand one is to fear the other.",
            'text-cyan-300', '[Elemental Passive]',
            "Gain <b>+10% Damage</b> with Light and Void."
        ),
        parents: ['elemental_ignition'],
        effect: { type: 'elemental_boost', elements: ['light', 'void'], value: 0.10 }
    },

    // -------------------------------------------------------------------------
    // 3A. FIRE MAGIC
    // -------------------------------------------------------------------------
    'rage_of_the_sun': {
        name: "Rage of the Sun",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'fire',
        description: _skillDesc(
            "The sun does not warm; it burns. Let your fire be unpredictable and hungry.",
            'text-cyan-300', '[Fire Passive]',
            "Fire damage becomes volatile (wider range), but hits significantly harder on average."
        ),
        parents: ['classical_understanding'],
        effect: { type: 'fire_fluctuation_buff' }
    },
    'volcanic_aftermath': {
        name: "Volcanic Aftermath",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'fire',
        description: _skillDesc(
            "The earth remembers the heat long after the flame is gone. Leave a scar upon the world.",
            'text-purple-300', '[Fire Toggle]',
            "Active Fire spells leave a <b>Magma Pool</b> (2 turns). Enemies ending their turn in it take damage (Half Spell Dice)."
        ),
        parents: ['rage_of_the_sun'],
        effect: { toggle: 'magma_pool' }
    },
    'solar_prominence': {
        name: "Solar Prominence",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'fire',
        description: _skillDesc(
            "The sun does not ask for permission to burn. It simply is. Ignite the air and let them breathe ash.",
            'text-red-300', '[Fire Art] [Cost: 30 MP]',
            "<b>Requires Fire Weapon.</b> Swing the Blade of Fire, dealing <b>200% - 250% Fire Damage</b> to the target and 2 enemies beside it. Coats blade in fire for 3 turns (+1d8 Fire Dmg)."
        ),
        parents: ['rage_of_the_sun'],
        effect: { action: 'solar_prominence', cost: 30 }
    },
    'greater_magma_pool': {
        name: "Pyroclastic Flow",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'fire',
        description: _skillDesc(
            "The earth does not merely crack; it shatters. Let the wound you inflict upon the world bleed fire.",
            'text-cyan-300', '[Passive Upgrade]',
            "<b>Volcanic Aftermath</b> pools now expand to cover the target and the <b>4 adjacent tiles</b> (Cross shape)."
        ),
        parents: ['volcanic_aftermath'],
        effect: { type: 'greater_magma_pool' }
    },
    'pyroclastic_geode': {
        name: "Pyroclastic Geode",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'fire',
        description: _skillDesc(
            "You do not throw a stone; you plant a catastrophe.",
            'text-orange-400', '[Fire Art] [Cost: 30 MP]',
            "<b>Requires Catalyst.</b> Lob a geode dealing <b>(2+Amp)d6 Fire Dmg</b>. Leaves a <b>Volatile Geode</b> that explodes next turn for <b>(1+Amp/2)d8 Fire Dmg</b> in a 3x3 area."
        ),
        parents: ['volcanic_aftermath', 'solar_prominence'],
        effect: { action: 'pyroclastic_geode', cost: 30 }
    },
    'continuous_magma': {
        name: "Continuous Magma",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'fire',
        description: _skillDesc(
            "The earth bleeds, and the wound refuses to close. Fire is not a moment; it is a memory that burns.",
            'text-orange-300', '[Fire Passive]',
            "All Magma-based skills have <b>+1 Lifespan</b>. <b>Volcanic Aftermath</b> and <b>Pyroclastic Flow</b> persist longer. <b>Pyroclastic Geode</b> explodes twice."
        ),
        parents: ['greater_magma_pool', 'pyroclastic_geode'],
        effect: { type: 'magma_mastery' }
    },
    'valkyrie_of_flame': {
        name: "Valkyrie of Flame",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'fire',
        description: _skillDesc(
            "Fire has a will. It is not a tool to be used, but a choir waiting to sing. Raise your hand, and let the daughters of ash take the stage.",
            'text-red-300', '[Fire Art] [Cost: 50 MP]',
            "Summons 3 <b>Spritefires</b> (3 Turns). They wield a copy of your weapon (No Secondary Effects) and attack distinct enemies in range dealing <b>50% Max Damage</b>."
        ),
        parents: ['solar_prominence'],
        effect: { action: 'valkyrie_of_flame', cost: 50 }
    },
    'pillar_of_fire': {
        name: "Echoes of Cinder",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'fire',
        description: _skillDesc(
            "Fire has a memory. Where it burns once, it yearns to burn again.",
            'text-cyan-300', '[Passive]',
            "Fire spells leave an <b>Unstable Fire</b> tile. It erupts at the end of the next turn, dealing the spell's damage again."
        ),
        parents: ['solar_prominence', 'volcanic_aftermath'],
        effect: { type: 'pillar_of_fire' }
    },
    'corona_ballet': {
        name: "Corona Ballet",
        type: 'synergy',
        branch: 'Magic - Elemental',
        elementReq: 'fire',
        description: _skillDesc(
            "Fire is not static. It breathes, it moves, it dances. Connect the flames, and the air itself ignites in a lingering ovation.",
            'text-yellow-300', '[Synergy: Valkyrie + Echoes]',
            "<b>Solar Prominence</b> and <b>Valkyrie of Flame</b> Spritefires leave <b>Unstable Fire</b> on affected tiles."
        ),
        parents: ['valkyrie_of_flame', 'pillar_of_fire'],
        effect: { type: 'scorched_earth' }
    },

    // -------------------------------------------------------------------------
    // 3B. WATER MAGIC
    // -------------------------------------------------------------------------
    'crashing_wake': {
        name: "Crashing Wake",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'water',
        description: _skillDesc(
            "Heavy, clinging tide. Drag them down to the depths where the light dies.",
            'text-cyan-300', '[Water Passive]',
            "Drenched application from Weapon and Spell is now <b>100%</b>."
        ),
        parents: ['classical_understanding'],
        effect: { type: 'drenched_boost' }
    },
    'glacial_embrace': {
        name: "Glacial Embrace",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'water',
        description: _skillDesc(
            "Water remembers the bite of winter.",
            'text-blue-300', '[Water Passive]',
            "Water damage against <b>Drenched</b> enemies applies <b>Frostbite</b> (+5% Dmg Taken). At 5 stacks, target becomes <b>Frozen</b> (Stunned) for 3 turns."
        ),
        parents: ['crashing_wake'],
        effect: { type: 'glacial_embrace_proc' }
    },
    'aqueous_aegis': {
        name: "Aqueous Aegis",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'water',
        description: _skillDesc(
            "A sanctuary of surface tension.",
            'text-blue-300', '[Water Art] [Cost: 35 MP]',
            "<b>Requires Water Weapon.</b> Shield yourself with a bubble that <b>negates 65%</b> of the next hit. Lasts 3 turns or until hit (2-turn cooldown after breaking)."
        ),
        parents: ['crashing_wake'],
        effect: { action: 'aqueous_aegis', cost: 35 }
    },
    'crystalline_fracture': {
        name: "Crystalline Fracture",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'water',
        description: _skillDesc(
            "Fragility is a property of the frozen.",
            'text-blue-300', '[Water Passive]',
            "Enemies with <b>Frostbite</b> shatter when hit, dealing <b>25% damage</b> to 8 neighbors. Can chain react."
        ),
        parents: ['glacial_embrace'],
        effect: { type: 'crystalline_fracture_proc' }
    },
    'glacial_ordnance': {
        name: "Glacial Ordnance",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'water',
        description: _skillDesc(
            "The impact of a collapsing iceberg.",
            'text-blue-300', '[Water Art] [Cost: 25 MP]',
            "<b>Requires Water Weapon.</b> Fire a projectile (Range 3, 3x3 AoE). Deals Weapon Dmg and applies <b>Frostbite</b>."
        ),
        parents: ['glacial_embrace', 'aqueous_aegis'],
        effect: { action: 'glacial_ordnance', cost: 25 }
    },
    'hoarfrost_haze': {
        name: "Frozen Armament",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'water',
        description: _skillDesc(
            "The air snaps frozen. You do not wield ice; you wield the absence of life.",
            'text-blue-300', '[Water Art] [Cost: 30 MP]',
            "Coats weapon in ice (<b>+1d8 Water Dmg</b>, <b>+1 Frostbite/hit</b>). Creates a <b>3x2 Frozen Mist</b> (3 turns) that applies Frostbite to enemies inside."
        ),
        parents: ['crystalline_fracture', 'glacial_ordnance'],
        effect: { action: 'hoarfrost_haze', cost: 30 }
    },
    'sudsy_minefield': {
        name: "Hydrostatic Minefield",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'water',
        description: _skillDesc(
            "A pressurized prison of water.",
            'text-blue-300', '[Water Art] [Cost: 20 MP]',
            "Place a trap (Range 3). Enemies stepping on it take <b>1d6 + Phys Water Dmg</b> and are <b>Stopped</b>. Allies ignore it."
        ),
        parents: ['aqueous_aegis'],
        effect: { action: 'bubble_trap', cost: 20 }
    },
    'saponification_arts': {
        name: "Saponification Arts",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'water',
        description: _skillDesc(
            "Friction is a luxury they cannot afford.",
            'text-purple-300', '[Water Stance]',
            "<b>Drenched</b> becomes <b>Saponified</b> (Miss Chance, Slide Move, Vuln). <br><b>Frostbite</b> trigger causes <b>Explosion</b> instead of Freeze."
        ),
        parents: ['aqueous_aegis', 'glacial_embrace'],
        effect: { toggle: 'saponification_arts' }
    },
    'saponification_cascade': {
        name: "Explosive Bubble Bomb",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'water',
        description: _skillDesc(
            "The tension breaks. The bubble bursts. Chaos ensues.",
            'text-cyan-300', '[Trigger Passive]',
            "When a <b>Hydrostatic Minefield</b> bursts (Trigger/Expire), it explodes in a <b>Cross (5 tiles)</b>. <br>Deals <b>50% Weapon Water Dmg</b> and applies <b>Saponified</b>. <br>Leaves <b>Slippery Ground</b> (3 turns) that <b>Trips</b> and <b>Stops</b> enemies."
        ),
        parents: ['sudsy_minefield', 'saponification_arts'],
        effect: { type: 'trigger_saponification' }
    },

    // -------------------------------------------------------------------------
    // 3C. EARTH MAGIC
    // -------------------------------------------------------------------------
    'monolith_of_earth': {
        name: "Monolith of Earth",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'earth',
        description: _skillDesc(
            "To shape stone is to become stone. Let their blades break against your skin.",
            'text-cyan-300', '[Earth Passive]',
            "Casting Earth spells grants <b>Increased Defense</b>."
        ),
        parents: ['classical_understanding'],
        effect: { type: 'earth_def_buff' }
    },
    'gravitational_anchor': {
        name: "Gravitational Anchor",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'earth',
        description: _skillDesc(
            "The earth does not ask you to kneel; it demands it.",
            'text-orange-400', '[Earth Art] [Cost: 20 MP]',
            "Shoots a gravity well. Deals <b>150% Physical Earth Dmg</b> and <b>Pulls</b> the target 2 tiles closer."
        ),
        parents: ['monolith_of_earth'],
        effect: { action: 'gravitational_anchor', cost: 20 }
    },
    'tectonic_edge': {
        name: "Tectonic Edge",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'earth',
        description: _skillDesc(
            "Burden your blade with the weight of the mountain.",
            'text-orange-400', '[Earth Toggle] [15 MP/Turn]',
            "Coats weapon in stone. Adds <b>1d8 Earth Dmg</b> and <b>10% Paralyze Chance</b> on hit."
        ),
        parents: ['monolith_of_earth'],
        effect: { toggle: 'tectonic_edge' }
    },
    'terrestrial_rejection': {
        name: "Terrestrial Rejection",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'earth',
        description: _skillDesc(
            "You reverse the polarity of the ley lines beneath your feet. For a brief moment, the world itself refuses to tolerate the presence of your enemies.",
            'text-orange-400', '[Earth Art] [Cost: 35 MP]',
            "Slam the ground. Deal <b>100% Earth Dmg</b> to all adjacent enemies and <b>Push 2 Tiles</b>. Creates <b>Jagged Earth</b> around you."
        ),
        parents: ['gravitational_anchor'],
        effect: { action: 'terrestrial_rejection', cost: 35 }
    },
    'gravimetric_ascension': {
        name: "Gravimetric Ascension",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'earth',
        description: _skillDesc(
            "You sever the ley lines that bind you to the soil. You become a satellite of your own will, untethered by the rough earth below.",
            'text-orange-400', '[Earth Toggle] [20 MP/Turn]',
            "Gain <b>Flight</b> (Bypass Terrain/Traps) but suffer <b>-1 Movement Speed</b> due to lack of traction."
        ),
        parents: ['gravitational_anchor', 'tectonic_edge'],
        effect: { toggle: 'gravimetric_ascension' }
    },
    'geomantic_polarity': {
        name: "Geomantic Polarity",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'earth',
        description: _skillDesc(
            "You invert the laws of attraction and repulsion. What once pulled now pushes; what once floated now roots itself with the weight of a mountain.",
            'text-orange-400', '[Earth Toggle]',
            "Inverts Earth Skills. <br><b>Anchor:</b> Pushes. <b>Rejection:</b> Pulls (Radius 2). <br><b>Ascension:</b> Lose Flight, gain <b>+2 Speed</b> & <b>Knockback Immunity</b>."
        ),
        parents: ['terrestrial_rejection', 'gravimetric_ascension'],
        effect: { toggle: 'geomantic_polarity' }
    },
    'magmatic_stress': {
        name: "Magmatic Stress",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'earth',
        description: _skillDesc(
            "Pressure makes diamonds, but it also makes volcanoes. When the weight of the world bears down upon you, become the eruption.",
            'text-orange-400', '[Earth Trigger]',
            "Taking <b>5 Hits</b> or <b>1000 Dmg</b> activates <b>Heating Rock</b> (1 Turn). <br><b>Heating Rock:</b> +25% Dmg Dealt, -25% Dmg Taken. Physical attacks cause <b>Knockback</b>."
        ),
        parents: ['tectonic_edge'],
        effect: { type: 'earth_trigger_buff' }
    },
    'geodesic_fracture': {
        name: "Geodesic Fracture",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'earth',
        description: _skillDesc(
            "Gravity doesn't just pull; it tears. By focusing your will, you force the land to buckle and spike, turning the battlefield into a maw that chews on the unworthy.",
            'text-orange-400', '[Earth Passive]',
            "Earth Skills/Spells create <b>Jagged Earth</b> (3 Turns) on target tiles. <br><b>Jagged Earth:</b> Deals <b>5% Max HP</b> dmg. Difficult terrain (Costs <b>3 Move</b>)."
        ),
        parents: ['tectonic_edge', 'gravitational_anchor'],
        effect: { type: 'jagged_earth_spawn' }
    },
    'lithic_sovereign': {
        name: "Lithic Sovereign",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'earth',
        description: _skillDesc(
            "You compress the stress of the earth and the fractures of the ley lines into a single singularity point.",
            'text-orange-400', '[Earth Art] [Cost: 50 MP]',
            "Summon a <b>Totem Stela</b> (5 Turns). Acts as a wall, pulses an Earth tremor each turn, and grants allies within 2 tiles <b>+25% Atk/Def</b> and <b>+50% CC Resist</b>."
        ),
        parents: ['magmatic_stress', 'geodesic_fracture'],
        effect: { action: 'spawn_totem', cost: 50 }
    },

    // -------------------------------------------------------------------------
    // 3D. WIND MAGIC
    // -------------------------------------------------------------------------
    'unending_winds': {
        name: "Unending Winds",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'wind',
        description: _skillDesc(
            "Momentum is a resource. Do not let the gale die out.",
            'text-cyan-300', '[Wind Passive]',
            "Wind-based Haste buffs last <b>1 turn longer</b>."
        ),
        parents: ['classical_understanding'],
        effect: { type: 'wind_duration_buff' }
    },
    'take_flight': {
        name: "Zephyr's Ascension",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'wind',
        description: _skillDesc(
            "To walk the earth is to be bound by it. Cast off the shackles of gravity and dance upon the currents.",
            'text-purple-300', '[Wind Toggle] [10 MP/Turn]',
            "Gain <b>Flight</b> (Bypass Terrain/Traps) and <b>+10% Dodge</b> while airborne."
        ),
        parents: ['unending_winds'],
        effect: { toggle: 'take_flight' }
    },
    'gale_cannon': {
        name: "Tempest Piercer",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'wind',
        description: _skillDesc(
            "Concentrate the atmosphere into a singular point of devastation. A spear of air that punches through steel and stone alike.",
            'text-cyan-300', '[Wind Art] [Cost: 30 MP]',
            "Fire a beam (Range 6). Deal <b>200% Damage</b>. Pierces enemies (Dmg halves each hit). Destroys Obstacles."
        ),
        parents: ['unending_winds'],
        effect: { action: 'gale_cannon', cost: 30 }
    },
    'slipstream_velocity': {
        name: "Slipstream Velocity",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'wind',
        description: _skillDesc(
            "You do not merely step; you erupt from one point and crash into another.",
            'text-cyan-300', '[Wind Passive]',
            "<b>+1 Movement Speed.</b> <br>If <b>Zephyr's Ascension</b> is active, moving <b>Knocks Back</b> adjacent enemies at both your starting and landing points."
        ),
        parents: ['take_flight'],
        effect: { type: 'slipstream_velocity', value: 1 }
    },
    'condensed_gale': {
        name: "Condensed Gale",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'wind',
        description: _skillDesc(
            "By compressing the air into a dense sphere, you create a localized storm that detonates on impact. The wind does not just blow; it shatters.",
            'text-cyan-300', '[Wind Art] [Cost: 25 MP]',
            "<b>Requires Catalyst.</b> Throw a pressurized ball of air dealing <b>2d6 + Amp Wind Dmg</b>. Knockback 2 tiles. <b>20% Stun</b> chance."
        ),
        parents: ['take_flight', 'gale_cannon'],
        effect: { action: 'condensed_gale', cost: 25 }
    },
    'maelstrom_imperative': {
        name: "Maelstrom Imperative",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'wind',
        description: _skillDesc(
            "You do not call the wind; you break the sky. This is the breath of the world in its most violent form, a wandering god of ruin that knows neither friend nor foe.",
            'text-cyan-300', '[Wind Art] [Cost: 100 MP]',
            "Summon a <b>Tornado</b> (5 Turns). It moves randomly, deals <b>2d10 + Amp Wind Dmg</b> (Range 2), and <b>Pulls</b> enemies (Range 5)."
        ),
        parents: ['slipstream_velocity', 'condensed_gale'],
        effect: { action: 'maelstrom_imperative', cost: 100 }
    },
    'cyclone_mantle': {
        name: "Cyclone Mantle",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'wind',
        description: _skillDesc(
            "The air around you is no longer empty space; it is a roaring current that swats arrows from the sky and dulls the edge of any blade.",
            'text-purple-300', '[Wind Toggle] [20 MP/Turn]',
            "<b>-15% Damage Taken</b>. <b>+10% Block Chance</b> (Even without a shield)."
        ),
        parents: ['gale_cannon'],
        effect: { toggle: 'cyclone_mantle' }
    },
    'zephyrs_edge': {
        name: "Zephyr's Edge",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'wind',
        description: _skillDesc(
            "The gale does not stop at the skin; it passes through.",
            'text-purple-300', '[Wind Toggle] [25 MP/Turn]',
            "Attacks deal <b>+1d8 Wind Damage</b> and <b>Pierce</b> through the target, hitting the enemy behind them for <b>50% Damage</b>."
        ),
        parents: ['gale_cannon', 'take_flight'],
        effect: { toggle: 'zephyrs_edge' }
    },
    'avatar_of_tempest': {
        name: "Avatar of the Storm",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'wind',
        description: _skillDesc(
            "The storm does not guide you; it wears your face.",
            'text-purple-300', '[Wind Toggle] [20 MP/Turn]',
            "<b>+30% Attack</b>, <b>+1 Speed</b>, <b>Haste (2 Actions)</b>. <br><span class='text-red-400'>-25% Defense, +50% Wind/Lightning Dmg Taken.</span>"
        ),
        parents: ['cyclone_mantle', 'zephyrs_edge'],
        effect: { toggle: 'avatar_of_tempest' }
    },

    // -------------------------------------------------------------------------
    // 3E. LIGHTNING MAGIC
    // -------------------------------------------------------------------------
    'might_of_olympus': {
        name: "Might of the Heaven",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'lightning',
        description: _skillDesc(
            "A chaotic aftershock. Lightning never strikes just once; it seeks the path of least resistance.",
            'text-cyan-300', '[Lightning Passive]',
            "Lightning attacks have a <b>25% chance</b> to trigger a second, smaller strike instantly."
        ),
        parents: ['natural_study'],
        effect: { type: 'lightning_double_strike' }
    },
    'wrath_of_keraunos': {
        name: "Wrath of Keraunos",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'lightning',
        description: _skillDesc(
            "The sky does not ask for permission to strike. Channel the storm father's judgement and turn your blade into a lightning rod of devastation.",
            'text-blue-300', '[Lightning Art] [Cost: 35 MP]',
            "Slam your blade for <b>150% Lightning Damage</b>. Imbues weapon with <b>+1d8 Lightning Damage</b> for 3 turns."
        ),
        parents: ['might_of_olympus'],
        effect: { action: 'wrath_of_keraunos', cost: 35 }
    },
    'aspect_of_tempest': {
        name: "Aspect of Thunder",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'lightning',
        description: _skillDesc(
            "Become the storm that swallows the world.",
            'text-blue-300', '[Lightning Art] [Cost: 35 MP]',
            "Gain <b>+30% Damage</b> and <b>+1 Movement</b> for 3 turns. <br><span class='text-red-400'>Warning: You become weak to Earth and Lightning damage.</span>"
        ),
        parents: ['might_of_olympus'],
        effect: { action: 'aspect_of_tempest', cost: 35 }
    },
    'jolting_pressure': {
        name: "Jolting Pressure",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'lightning',
        description: _skillDesc(
            "The air hums with lethal potential. Leave them charged, and let their own movement be the trigger for the discharge.",
            'text-cyan-300', '[Lightning Passive]',
            "Lightning damage applies <b>Jolted</b> (3 Turns). <br><b>Jolted:</b> Enemy takes <b>50% of the initial damage</b> when they attack, <b>consuming the effect</b>."
        ),
        parents: ['wrath_of_keraunos'],
        effect: { type: 'jolted_debuff' }
    },
    'blink_bolt': {
        name: "Thunderclap Flash",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'lightning',
        description: _skillDesc(
            "Arrive before the sound. Strike before the fear.",
            'text-yellow-300', '[Lightning Art] [Cost: 30 MP + 10/Tile]',
            "Dash in a straight line to a target (Range 6). Deals <b>150% Lightning Dmg</b> + <b>30% per tile traveled</b>."
        ),
        parents: ['wrath_of_keraunos', 'aspect_of_tempest'],
        range: 6,
        cost: 30,
        // Fixed missing effect.cost so base 30 MP is properly checked and deducted (prevents free-MP refund exploit)
        effect: { action: 'blink_bolt', cost: 30 }
    },
    'flowering_thunderbolt': {
        name: "Fulgurous Bloom",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'lightning',
        description: _skillDesc(
            "The storm is not merely destruction; it is a garden of high-voltage life. You plant the seed of thunder in their chest, and the lightning will bloom from their charred remains.",
            'text-blue-300', '[Lightning Art] [Cost: 50 MP]',
            "<b>Requires Catalyst.</b> Call down a bolt dealing <b>2d8 + INT Lightning Damage</b>. Inflicts <b>Conductive Pollen</b> (4 Turns): Target takes <b>+25% Lightning Damage</b>."
        ),
        parents: ['jolting_pressure', 'blink_bolt'],
        effect: { action: 'flowering_thunderbolt', cost: 50 }
    },
    'conduit_of_storm': {
        name: "Conduit of the Storm",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'lightning',
        description: _skillDesc(
            "I am the anchor. You are the sparks.",
            'text-yellow-300', '[Lightning Stance] [30 MP/Turn]',
            "While active, <b>4 bolts</b> strike your area each turn (1 on you, 3 adjacent). Deals <b>1d8 + Amp Lightning Dmg</b>."
        ),
        parents: ['aspect_of_tempest'],
        effect: { toggle: 'conduit_of_storm' }
    },
    'voltaic_momentum': {
        name: "Voltaic Momentum",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'lightning',
        description: _skillDesc(
            "The storm does not sit idle. Every step generates potential; every stride builds the charge.",
            'text-yellow-300', '[Lightning Passive]',
            "Gain <b>Static Charge</b> when moving. Next <b>Electric Attack</b> deals <b>+10% Damage</b> per stack (Max 5)."
        ),
        parents: ['aspect_of_tempest', 'wrath_of_keraunos'],
        effect: { type: 'static_charge_accumulator' }
    },
    'galvanic_reconstitution': {
        name: "Galvanic Reconstitution",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'lightning',
        description: _skillDesc(
            "The storm is not a force to be weathered, but a current to be welcomed. You have rewritten the ley-lines of your nervous system, turning destructive voltage into revitalizing energy.",
            'text-cyan-300', '[Lightning Passive]',
            "<b>50% Lightning Resistance.</b> Additionally, heal for <b>10%</b> of raw incoming Lightning damage."
        ),
        parents: ['conduit_of_storm', 'voltaic_momentum'],
        effect: { type: 'lightning_absorb', ratio: 0.10 }
    },

    // -------------------------------------------------------------------------
    // 3F. NATURE MAGIC
    // -------------------------------------------------------------------------
    'gaias_love': {
        name: "Gaia's Love",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'nature',
        description: _skillDesc(
            "Life feeds on life. The cycle must be maintained, and you are the harvester.",
            'text-cyan-300', '[Nature Passive]',
            "Nature Lifesteal heals for <b>25% more</b>."
        ),
        parents: ['natural_study'],
        effect: { type: 'nature_heal_buff', value: 1.25 }
    },
    'miasma_of_decay': {
        name: "Miasma of Decay",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'nature',
        description: _skillDesc(
            "Nature is not just flowers and sunlight; it is the slow digestion of the dead. Breathe out the rot that feeds the roots.",
            'text-green-400', '[Nature Art] [Cost: 25 MP]',
            "<b>Requires Nature Weapon.</b> Create a <b>3x2 Poison Mist</b> (3 turns) applying <b>Decaying Poison</b> (5% HP/stack, Max 3). Coats weapon: <b>+1d8 Nature Dmg</b>."
        ),
        parents: ['gaias_love'],
        effect: { action: 'miasma_of_decay', cost: 25 }
    },
    'crucible_of_bloom': {
        name: "Crucible of Bloom",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'nature',
        description: _skillDesc(
            "Life is a relentless conquest. Turn the earth into a bed of ravenous petals.",
            'text-green-400', '[Nature Art] [Cost: 20 MP]',
            "<b>Requires Catalyst.</b> Target 3x3 area. Spawns <b>Blooming Powder</b> (3 turns). Deals <b>1d8 Magical Nature Dmg</b> to enemies inside."
        ),
        parents: ['gaias_love'],
        effect: { action: 'crucible_of_bloom', cost: 20 }
    },
    'symbiosis_of_decay': {
        name: "Symbiosis of Decay",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'nature',
        description: _skillDesc(
            "Nature wastes nothing. The rot that claims them fuels you.",
            'text-green-400', '[Nature Passive]',
            "Whenever an enemy takes <b>Poison</b>, <b>Toxic</b>, or <b>Decay</b> damage, you heal for <b>50%</b> of the amount."
        ),
        parents: ['miasma_of_decay'],
        effect: { type: 'passive_buff' }
    },
    'carrion_bloom': {
        name: "Carrion Bloom",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'nature',
        description: _skillDesc(
            "The flower that blooms in darkness is the most beautiful, and the most deadly. Force the cycle of decay to completion in a single instant.",
            'text-green-400', '[Nature Art] [Cost: 30 MP]',
            "Deal <b>50% Weapon Damage</b>. Instantly <b>Detonates</b> remaining Poison, Toxic, and Decay turns, dealing their total future damage immediately."
        ),
        parents: ['miasma_of_decay', 'crucible_of_bloom'],
        effect: { action: 'carrion_bloom', cost: 30 }
    },
    'virulent_evolution': {
        name: "Virulent Evolution",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'nature',
        description: _skillDesc(
            "The simplest venom curdles into a necrotic sludge.",
            'text-green-400', '[Nature Passive]',
            "All <b>Poison</b> you inflict is automatically upgraded to <b>Toxic</b> (Double Damage)."
        ),
        parents: ['symbiosis_of_decay', 'carrion_bloom'],
        effect: { type: 'passive_poison_upgrade' }
    },
    'crucible_of_the_beast': {
        name: "Crucible of the Beast",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'nature',
        description: _skillDesc(
            "Nature is a hierarchy. Be the apex.",
            'text-green-400', '[Nature Toggle]',
            "<b>Passive:</b> +1 Move, +10% Defense. <br><b>Attack:</b> Consumes <b>20 MP</b> to deal <b>2d6 Physical Nature</b> follow-up. <br><b>Upkeep:</b> 10 MP/turn."
        ),
        parents: ['crucible_of_bloom'],
        effect: { toggle: 'crucible_of_the_beast', cost: 0 }
    },
    'dryads_embrace': {
        name: "Crucible of the Dryad",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'nature',
        description: _skillDesc(
            "The earth cannot contain the life bursting from your presence.",
            'text-green-400', '[Nature Passive]',
            "<b>Thorny Vines</b> grow on the 8 adjacent tiles at turn start and on your path as you move. <br><b>Vines:</b> Cost 2 Move. Enemy takes <b>5% Max HP</b> dmg + <b>20% Poison</b> chance."
        ),
        parents: ['crucible_of_bloom', 'miasma_of_decay'],
        effect: { type: 'passive_vine_spawn' }
    },
    'gaias_dominion': {
        name: "Gaia's Dominion",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'nature',
        description: _skillDesc(
            "The wild does not just aid you; it obeys you.",
            'text-green-400', '[Nature Passive]',
            "Increases the <b>Dice Size</b> of all Nature damage by 1 step (e.g., d6 -> d8, d8 -> d10). Affects Spells, Blooms, Beast attacks, and Infusions."
        ),
        parents: ['crucible_of_the_beast', 'dryads_embrace'],
        effect: { type: 'nature_dice_upgrade' }
    },

    // -------------------------------------------------------------------------
    // 3G. LIGHT MAGIC
    // -------------------------------------------------------------------------
    'divine_blessing': {
        name: "Divine Blessing",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'light',
        description: _skillDesc(
            "A true death. No necromancy can withstand the absolute authority of the dawn.",
            'text-cyan-300', '[Light Passive]',
            "Undead killed by Light <b>cannot be revived</b>."
        ),
        parents: ['paradox_research'],
        effect: { type: 'light_permadeath' }
    },
    'wrathful_smite': {
        name: "Benediction of Fire",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'light',
        description: _skillDesc(
            "The Light does not merely reveal the truth; it burns away the lie.",
            'text-yellow-200', '[Light Toggle] [30 MP/Hit]',
            "Your attacks trigger a follow-up burst of <b>2d8 Light Damage</b>."
        ),
        parents: ['divine_blessing'],
        effect: { toggle: 'wrathful_smite' }
    },
    'hallowed_ground': {
        name: "Hallowed Ground",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'light',
        description: _skillDesc(
            "Sanctify the earth beneath your feet.",
            'text-yellow-200', '[Light Art] [Cost: 30 MP]',
            "Purifies the area around you (Radius 5). <b>Cleanses</b> all debuffs from you and allies."
        ),
        parents: ['divine_blessing'],
        effect: { action: 'hallowed_ground', cost: 30 }
    },
    'hallowed_barrage': {
        name: "Hallowed Barrage",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'light',
        description: _skillDesc(
            "Faith is not a trickle; it is a flood. Open the gates and let the light drown the wicked.",
            'text-yellow-200', '[Light Art] [Variable Cost]',
            "<b>Requires Catalyst.</b> Channel up to <b>200 MP</b>. Fire 1 bolt (40% Dmg + Light) per <b>20 MP</b>."
        ),
        parents: ['wrathful_smite'],
        effect: { action: 'hallowed_barrage', cost: 0 }
    },
    'michaellas_verdict': {
        name: "Michaella's Verdict",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'light',
        description: _skillDesc(
            "Saint Michaella did not distinguish between the battlefield and the altar. To her, purification was absolute.",
            'text-yellow-200', '[Light Art] [Cost: 125 MP]',
            "<b>Range +3.</b> Strikes a massive area. Deals <b>Weapon Dmg + 2d8 Light</b>. <br><b>Allies:</b> Cleansed. <b>Enemies:</b> Buffs Stripped."
        ),
        parents: ['wrathful_smite', 'hallowed_ground'],
        effect: { action: 'michaellas_verdict', cost: 125 }
    },
    'luminas_grace': {
        name: "Lumina's Grace",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'light',
        description: _skillDesc(
            "The light does not merely reveal; it empowers. Those who have walked the path of the saint find their very soul resonant with the divine frequency.",
            'text-yellow-200', '[Light Passive]',
            "Increase the <b>Die Size</b> of all Light damage by 1 step (e.g., d8 -> d10)."
        ),
        parents: ['hallowed_barrage', 'michaellas_verdict'],
        effect: { type: 'light_dice_upgrade' }
    },
    'sanctuary_of_zenith': {
        name: "Sanctuary of Zenith",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'light',
        description: _skillDesc(
            "The darkness cannot abide the dawn. Establish a domain of absolute purity where the dead cannot tread and the living are made whole.",
            'text-yellow-200', '[Light Art] [Cost: 30 MP]',
            "Creates a <b>3x3 Sanctuary</b> (3 Turns). <br><b>Allies inside:</b> Heal 5%/turn & Auto-Cleanse. <br><b>Undead:</b> Take 10% Max HP Light dmg/turn."
        ),
        parents: ['hallowed_ground'],
        effect: { action: 'sanctuary_of_zenith', cost: 30 }
    },
    'banquet_of_einherjar': {
        name: "Banquet of the Einherjar",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'light',
        description: _skillDesc(
            "The war is eternal, but the spirit must be fed. Break bread with the gods and rise with the strength of legends.",
            'text-yellow-200', '[Light Art] [Cost: 60 MP]',
            "<b>Prepare Phase:</b> Root self and gain <b>50% Damage Reduction</b>. <br><b>Next Turn:</b> Heal 50% HP & gain <b>+20% Stats / +1 Move</b> (3 Turns) for you and allies."
        ),
        parents: ['hallowed_ground', 'wrathful_smite'],
        effect: { action: 'banquet_of_einherjar', cost: 60 }
    },
    'seal_of_divine_architect': {
        name: "Seal of the Divine Architect",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'light',
        description: _skillDesc(
            "To build a world free of suffering, one must first lay the foundation that denies death itself.",
            'text-yellow-200', '[Light Passive]',
            "Using <b>Hallowed Ground</b>, <b>Sanctuary</b>, or <b>Banquet</b> leaves a <b>Divine Seal</b> (3 Turns) at your feet. <br><b>Effect:</b> Prevents death for <b>ANYONE</b> standing on it, then breaks."
        ),
        parents: ['sanctuary_of_zenith', 'banquet_of_einherjar'],
        effect: { type: 'passive_seal_spawn' }
    },

    // -------------------------------------------------------------------------
    // 3H. VOID MAGIC (Consolidated from bottom of file)
    // -------------------------------------------------------------------------
    'darkness_contract': {
        name: "Darkness' Contract",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'void',
        description: _skillDesc(
            "The void recognizes its own. You stare back, and it blinks first.",
            'text-cyan-300', '[Void Passive]',
            "Resistant to Void defense penetration."
        ),
        parents: ['paradox_research'],
        effect: { type: 'void_resist_buff', value: 0.2 }
    },
    'oblivions_hunger': {
        name: "Oblivion's Hunger",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'void',
        description: _skillDesc(
            "The Void devours not just flesh, but the very concept of power.",
            'text-purple-400', '[Void Toggle]',
            "<b>Void Spells</b> cost <b>25% more MP</b>. <br><b>Effect:</b> Inflicts <b>Essence Devoured</b> (3 Turns). Affected enemies deal <b>Neutral Damage</b> and lose all <b>Elemental Resistances</b>."
        ),
        parents: ['darkness_contract'],
        effect: { toggle: 'oblivions_hunger' }
    },
    'entropy_edge': {
        name: "Entropy Edge",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'void',
        description: _skillDesc(
            "Armor does not break; it simply ceases to be.",
            'text-purple-400', '[Void Toggle] [20 MP/Turn]',
            "Attacks deal <b>+1d10 Void Dmg</b> and inflict <b>Void Erosion</b> (-5% Def, Max 5 Stacks)."
        ),
        parents: ['darkness_contract'],
        effect: { toggle: 'entropy_edge' }
    },
    'nullity_sphere': {
        name: "Nullity Sphere",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'void',
        description: _skillDesc(
            "The Void is not merely an absence; it is a hunger.",
            'text-purple-400', '[Void Art] [Cost: 20% Max HP]',
            "Sacrifice life to deal <b>2d8 + HP Cost</b> Void Damage. <br><b>Effect:</b> Ignores <b>20% Defense</b>. Inherits Range and 50% of Spell Amp."
        ),
        parents: ['oblivions_hunger'],
        effect: { action: 'nullity_sphere', cost: 0 }
    },
    'nihility_form': {
        name: "Nihility Form",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'void',
        description: _skillDesc(
            "To embrace the nothingness is to reject the limitations of matter. You are no longer flesh, but a silhouette of reality—burning your own life force to remain anchored while the world passes through you.",
            'text-purple-400', '[Void Toggle] [Upkeep: 25 HP & 25 MP]',
            "<b>Effect:</b> Become Semi-Incorporeal. <br>• Phase through Enemies and Obstacles. <br>• <b>+25%</b> Attack & Defense. <br>• <b>+10%</b> Defense Ignore."
        ),
        parents: ['oblivions_hunger', 'entropy_edge'],
        effect: { toggle: 'nihility_form' }
    },
    'necrotic_ascension': {
        name: "Necrotic Ascension",
        type: 'passive',
        branch: 'Magic - Elemental',
        elementReq: 'void',
        description: _skillDesc(
            "The heart stops, but the will remains. Shed your mortality and embrace the cold efficiency of the grave.",
            'text-purple-400', '[Dark Passive]',
            "<b>Undead State:</b> Immunity to Enemy Lifesteal. <br><b>Sustain:</b> +20% Lifesteal on all attacks. <br><b>Revive:</b> Survive fatal damage once per expedition (50% HP). <br><span class='text-red-400'>[Weakness]</span> Take <b>+50% Light Damage</b>."
        ),
        parents: ['nihility_form', 'nullity_sphere'],
        effect: { passive: 'necrotic_ascension' }
    },
    'space_rift': {
        name: "Dimensional Tear",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'void',
        description: _skillDesc(
            "The distance between two points is only a suggestion. Disregard it. But do not linger in the fold, for when reality snaps back, it bites.",
            'text-purple-400', '[Void Art] [Cost: 40 MP]',
            "Tear open two connected <b>Void Rifts</b> (5 Turns): select entrance and exit (Range 4). <br><b>Effect:</b> Walking into one teleports you to the other. <br><b>Closure:</b> Anyone standing on a closing rift takes <b>25% Max HP</b> Void Damage."
        ),
        parents: ['entropy_edge'],
        effect: { action: 'space_rift', cost: 40 }
    },
    'event_horizon': {
        name: "Event Horizon",
        type: 'active',
        branch: 'Magic - Elemental',
        elementReq: 'void',
        description: _skillDesc(
            "To drink the world, one must first become a hollow vessel.",
            'text-purple-400', '[Void Art] [Cost: 60 MP]',
            "<b>Self-Target (Radius 2).</b> Deals <b>150% Void Dmg</b> to surrounding enemies. <br><b>Gluttony:</b> Damage increases by <b>+30%</b> for every enemy suffering from <b>Essence Devoured</b> (Max 5). <br><span class='text-red-400'>[Drawback]</span> Nullifies your Elemental Affinities for 3 turns."
        ),
        parents: ['entropy_edge', 'oblivions_hunger'],
        effect: { action: 'event_horizon', cost: 60 }
    },
    'insatiable_void': {
        name: "Insatiable Void",
        type: 'toggle',
        branch: 'Magic - Elemental',
        elementReq: 'void',
        // Fixed description: synergy checks Entropy Edge (entropy_edge), not Vacuum Fist
        description: _skillDesc(
            "The hunger of the void is not a malice, but a law. Gravity bows, light fractures, and matter obeys. You become the event horizon—a walking apocalypse that draws all things to their end.",
            'text-purple-400', '[Dark Toggle: 30 MP/Turn]',
            "<b>Pull 1</b> enemies within 2 tiles. Gain <b>+30% Lifesteal</b>. <br><b>Synergy:</b> If <b>Entropy Edge</b> is active, attacks inflict <b>10% Void Shred</b> (Def Down). <br><span class='text-red-500'>[Warning]</span> Consumes <b>10% HP</b> if you do not attack."
        ),
        parents: ['event_horizon', 'space_rift'],
        effect: { toggle: 'insatiable_void' }
    },

    // =========================================================================
    // SECTION 4: UTILITY HEMISPHERE (Mercantile, Craftsmanship & Gardener)
    // =========================================================================
    'coin_counters_eye': {
        name: "Coin-Counter's Eye",
        type: 'passive',
        branch: 'Core',
        description: _skillDesc(
            "Gold has a scent, if you know how to sniff it out.",
            'text-cyan-300', '[Utility Passive]',
            "Gain <b>+5% Gold</b> dropped from enemies."
        ),
        parents: ['the_root'],
        effect: { type: 'gold_drop', value: 0.05 }
    },

    // --- Mercantile ---
    'mercantile_intuition': {
        name: "Silver-Tongued Negotiator",
        type: 'passive',
        branch: 'Mercantile',
        description: _skillDesc(
            "Words are currency. Spend them wisely, and you'll never pay full price.",
            'text-cyan-300', '[Utility Passive]',
            "Gain an additional <b>+5% Gold</b> from enemies. Selling items yields <b>10% more Gold</b>."
        ),
        parents: ['coin_counters_eye'],
        effect: { type: 'mercantile_buff', gold_drop: 0.05, sell_bonus: 0.10 }
    },
    'underground_connections': {
        name: "Syndicate Membership",
        type: 'passive',
        branch: 'Mercantile',
        description: _skillDesc(
            "They keep the good stuff in the back for friends. And you are a very good friend.",
            'text-cyan-300', '[Utility Passive]',
            "Black Market stocks <b>+1 Item</b>. Seasonal item costs reduced by <b>20%</b>."
        ),
        parents: ['mercantile_intuition'],
        effect: { type: 'black_market_buff', stock: 1, discount: 0.20 }
    },
    'magnates_ledger': {
        name: "Magnate's Ledger",
        type: 'passive',
        branch: 'Mercantile',
        description: _skillDesc(
            "A coin in the hand is worth two in the bush, but a coin invested correctly is worth an empire.",
            'text-cyan-300', '[Utility Passive]',
            "Selling items yields an additional <b>15% Gold</b>. Increases <b>Skill Capacity by 2</b>."
        ),
        parents: ['mercantile_intuition'],
        effect: { type: 'mercantile_mastery_cap', sell_bonus: 0.15, capacity: 2 }
    },

    // --- Craftsmanship ---
    'appraisers_eye': {
        name: "Artisan's Eye",
        type: 'passive',
        branch: 'Craftsmanship',
        description: _skillDesc(
            "You can spot a flaw in the steel or a crack in the wood from across the room.",
            'text-cyan-300', '[Utility Passive]',
            "Decrease the cost of buying Weapons, Armor, Shields, Catalysts, and Lures by <b>10%</b>."
        ),
        parents: ['coin_counters_eye'],
        effect: { type: 'buy_discount_gear', value: 0.10 }
    },
    'forge_economy': {
        name: "Steel-Shaper's Thrift",
        type: 'passive',
        branch: 'Craftsmanship',
        description: _skillDesc(
            "Heat and hammer, wasted on nothing. Every scrap of metal finds a purpose.",
            'text-cyan-300', '[Utility Passive]',
            "Decrease the cost of crafting <b>Blacksmith Items</b> by <b>25%</b>."
        ),
        parents: ['appraisers_eye'],
        effect: { type: 'blacksmith_discount', value: 0.25 }
    },
    'resonant_synthesis': {
        name: "Resonant Synthesis",
        type: 'passive',
        branch: 'Craftsmanship',
        description: _skillDesc(
            "Magic binds easier when you hum the right tune. The materials want to cooperate.",
            'text-cyan-300', '[Utility Passive]',
            "Decrease the cost of crafting <b>Magic Items</b> (Catalysts, Essences) by <b>25%</b>."
        ),
        parents: ['appraisers_eye'],
        effect: { type: 'magic_craft_discount', value: 0.25 }
    },
    'grandmasters_touch': {
        name: "Grandmaster's Touch",
        type: 'passive',
        branch: 'Craftsmanship',
        description: _skillDesc(
            "The difference between a tool and a masterpiece is the soul poured into the iron. And the price tag.",
            'text-cyan-300', '[Utility Passive]',
            "Equipment (Weapons, Armor, Shields) sell for <b>10% more</b>. Increases <b>Skill Capacity by 2</b>."
        ),
        parents: ['appraisers_eye'],
        effect: { type: 'crafting_mastery_cap', sell_bonus: 0.10, capacity: 2 }
    },

    // --- Gardener & Alchemy ---
    'verdant_touch': {
        name: "Green-Thumb",
        type: 'passive',
        branch: 'Gardener',
        description: _skillDesc(
            "Growth is a conversation. You just need to know how to listen.",
            'text-cyan-300', '[Utility Passive]',
            "Decrease the wait time for Gardening by <b>10%</b>."
        ),
        parents: ['coin_counters_eye'],
        effect: { type: 'garden_speed', value: 0.10 }
    },
    'apothecary_wisdom': {
        name: "Apothecary's Compendium",
        type: 'passive',
        branch: 'Gardener',
        description: _skillDesc(
            "The soil provides the cure, if you know how to brew it. Extract every drop of potency.",
            'text-cyan-300', '[Utility Passive]',
            "<b>+25% Potency</b> for HP/MP Potions. <b>-25% Gold Cost</b> for brewing."
        ),
        parents: ['verdant_touch'],
        effect: { type: 'potion_buff_economy', potency: 0.25, cost_discount: 0.25 }
    },
    'verdant_transmutation': {
        name: "Verdant Transmutation",
        type: 'passive',
        branch: 'Gardener',
        description: _skillDesc(
            "To distill the essence of nature is to bottle life itself. To sell it is to bottle fortune.",
            'text-cyan-300', '[Utility Passive]',
            "Potions and Consumables sell for <b>20% more</b>. Increases <b>Skill Capacity by 2</b>."
        ),
        parents: ['verdant_touch'],
        effect: { type: 'alchemy_mastery_cap', sell_bonus: 0.20, capacity: 2 }
    }
};

// Attach `.id` to every node for direct lookups without reverse-searching SKILL_TREE
for (const skillId in SKILL_TREE) {
    SKILL_TREE[skillId].id = skillId;
}