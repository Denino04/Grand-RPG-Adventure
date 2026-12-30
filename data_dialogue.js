// dialogue.js
// Dialogue trees, interactive tutorial sequences, NPC ally barks, and Library books.
// Referenced by: ui_helpers.js (tutorials), engine.js (ally dialogue), rendering.js (Betty & Library).

// =============================================================================
// SECTION 1: BETTY'S RESEARCH ENCOUNTER DIALOGUE
// =============================================================================

const BETTY_DIALOGUE = {
    first_encounter: {
        prompt: "Ah, h-hello... S-sorry to bother you. I, uhm... I heard you're a rather s-strong adventurer. Is that correct?",
        options: {
            A: { text: "Yes, I am.", response: "Oh, w-wonderful! That's perfect! Just what I was hoping to hear." },
            B: { text: "Where did you hear that?", response: "Eep! Oh, I-I'm so sorry, I... I just overheard some people talking in town. P-please don't be upset! It was good gossip!" },
            C: { text: "I wouldn't say I'm that strong.", response: "Oh... I see. W-well, from what I heard, you're more than capable. You'll still do just fine, I'm sure of it!" },
            D: { text: "...", response: "Uhm… not much of a t-talker, are you? That's... that's okay." }
        }
    },
    quest_proposal: {
        intro: [
            "W-where are my manners! My name is B-Betty. I'm a researcher from the 8 Towers. I've been sent here to... to c-catalogue the strange monsters that have appeared in this region.",
            "But... as you can probably tell, I'm... I'm not much of a fighter. That's why I need your h-help. I need someone to handle the more... aggressive specimens.",
            "So... w-what do you say? I-I can't offer a standard payment, but I can reward you for your efforts! Every time you reach a research m-milestone, I'll give you s-something useful. I promise!"
        ],
        options: {
            A: { text: "Sounds interesting. I'll help you.", response: "R-really? Oh, thank you, thank you! I knew I could count on you! H-here, take this." },
            B: { text: "Sorry, I'm not interested right now.", response: "Oh... I... I understand. It's a lot to ask. W-well, if you change your mind, you know where to find me. Please be safe out there." },
            C: { text: "...", response: "U-uhm... I'll... I'll take your silence as a yes? I hope that's okay! H-here, take this!" }
        },
        after_accept: "It's a Bestiary Notebook. J-just... jot down anything you observe about the monsters you defeat. Their strengths, weaknesses... anything at all! Good luck!",
        after_accept_silent: "J-just write down what you find. Thank you again!"
    },
    re_engage: {
        prompt: "Oh, h-hello again. I... I don't suppose you've reconsidered my offer? I s-still need help with my research…",
        options: {
            A: { text: "Alright, I'll help you.", response: "R-really? Oh, thank you! H-here, take this Bestiary Notebook." },
            B: { text: "Not right now.", response: "Oh... I understand. I'll be right here if you change your mind." }
        }
    },
    betty_idle: [
        "Oh, hello again! How is the research going?",
        "I was just organizing my notes... it's quite a task!",
        "Did you know some slimes are... sweet? It's in my preliminary findings!",
        "Please be careful out there. Some of these creatures are terribly dangerous.",
        "Every little bit of information helps complete the picture. Thank you again!",
        "I saw a... a very large rabbit earlier. I hope it wasn't one of the rabid ones."
    ],
    mastery_handins: {
        // Wilderness — Tier 1
        'goblin': {
            intro: [
                "O-oh! You brought back a complete Goblin dossier?! Let me look—goodness, you even mapped out the difference between Hobgoblin war-whistles and dinner calls!",
                "Most adventurers just dump a sack of ears on my desk and run off, which is... well, very sticky. Your notes on their tunnel acoustics are going straight into the Eight Towers quarterly!"
            ],
            giftNote: "H-here! Take my Notched Ear-Tally Ledger—I indexed every ambush tell you recorded so you’ll never be caught off guard by one again!"
        },
        'rabid_rabbit': {
            intro: [
                "Y-you actually finished the entire study on Rabid Rabbits?! Oh thank goodness—I still cross to the far side of the street whenever I see anything with long ears!",
                "Wait... you documented the adrenal surge of a ‘Worldeating’ specimen up close?! My hands are shaking just reading your margin sketches!"
            ],
            giftNote: "I wrapped this Lucky Bite-Scarred Foot in copper wire for you. Keep it close—if anything hops toward you with red eyes, you’ll drop it in a heartbeat!"
        },
        'slime': {
            intro: [
                "Oh! Oh, this Slime monograph is magnificent! Look at the refractive index you sketched for the Chromatic and Golden variants!",
                "U-uhm, please don’t tell the Eight Towers, but I once tasted a tiny drop of a non-acidic forest slime for science... it was weirdly citrusy! Ahem—anyway!"
            ],
            giftNote: "Here is a Crystallized Gel Sample from my best specimen jar. Studying its refraction will help you shatter any ooze you meet!"
        },
        'skeleton': {
            intro: [
                "Brr—skeletons always make my teeth chatter, but your diagrams of their spinal necrotic threads are astonishing!",
                "You even catalogued how they snap back together at half strength! Kiky from the alchemy guild is going to beg me for a copy of these pages."
            ],
            giftNote: "I tuned this Rib-Bone Resonance Fork using your notes. Carry it in your pack—their joints practically rattle apart when you swing near them!"
        },

        // Wilderness — Tier 2
        'bandit': {
            intro: [
                "W-whoa... you mapped out every bandit gang from the cave scouts all the way up to the Underground Lords?!",
                "Keep your voice down—the Town Guard tried to confiscate my draft twice because half these aliases belong to ‘respectable’ merchants’ cousins!"
            ],
            giftNote: "Here—take the Cocytus Convict List! Every habit, ambush trail, and stash-code is in there. Those highwaymen won’t stand a chance against you!"
        },
        'dire_wolf': {
            intro: [
                "Oh, you finished the Dire Wolf field study! Your sketches of the Alpha and Fenrir variants are breathtaking—even if they look terrifyingly huge!",
                "I used to hear them howling outside the town palisade at night and hide under my blankets. Knowing their pack patterns actually makes them feel... almost noble."
            ],
            giftNote: "I had the smith wrap this Silver-Bound Fang Pendant for you. Carry it and the pack will hesitate a split second before lunging!"
        },
        'giant_rat': {
            intro: [
                "Eek! Giant Rats... I had to hold my nose just transcribing the sewer sections, b-but what thorough work!",
                "It turns out Kiky actually buys those tails for Tier 1 healing potions! I’m never looking too closely at a red vial ever again..."
            ],
            giftNote: "Take this Granary Inspector’s Whistle! Even tucked in your pack, its tiny resonance rattles vermin nerves before they can bite!"
        },
        'armored_zombie': {
            intro: [
                "My goodness, you documented every layer of an Armored Zombie’s corroded plate! Even the necrotic gas discharges under the breastplate!",
                "It’s a little heartbreaking, isn’t it? They were probably frontier soldiers just trying to hold the line before the freeze hit..."
            ],
            giftNote: "I marked the weak plate seams onto this Rusted Gorget Rivet. Keep it on you—your strikes will slide right between their armor gaps!"
        },

        // Wilderness — Tier 3
        'orc_berserker': {
            intro: [
                "Y-you studied Orc Berserkers right in the middle of their blood-rage?! Captain Org would either applaud you or punch your shoulder off!",
                "Your timing chart on how their defense completely opens up during Enrage is pure gold—so many rookies panic right when they should be finishing the fight!"
            ],
            giftNote: "Take this Cracked War-Tusk Token! Seeing it lets you read an Orc’s rage rhythm a full beat before their axe drops!"
        },
        'cave_spider': {
            intro: [
                "O-oh no, spiders... I had to read half of this through my fingers, b-but your dissection of their Range 3 venom-spitting sacs is brilliant!",
                "I stayed up all night blending an anti-adhesive silk oil based on your field samples—it actually stops their webbing from sticking to leather!"
            ],
            giftNote: "Here—keep this Glass Spinneret Vial in your pack! Just having the scent-dampener on hand gives you the drop on every Cave Spider!"
        },
        'cockatrice': {
            intro: [
                "A-a Cockatrice dossier! Goodness, how many Anti-Paralytic Needles did you go through writing this?!",
                "Also, Nathalie confirmed your culinary footnote—she really does use Cockatrice meat in her Restorative Bird Soup! Science and cooking are weirdly close..."
            ],
            giftNote: "I ground a pair of quartz lenses into this Smoked-Glass Eyeshade for you. Their petrifying glare won’t faze you nearly as easily now!"
        },
        'necromancer': {
            intro: [
                "Oh... oh dear. Some of the names in this Necromancer dossier were actually senior students at the Eight Towers before my time...",
                "Your breakdown of their exact 50% and 10% summoning thresholds is going to save dozens of guild scouts from getting swarmed in the Necropolis!"
            ],
            giftNote: "Here—take this Severed Phylactery Link. It hums whenever dark threads gather, helping you cut Necromancers down before they finish chanting!"
        },

        // Wilderness — Tier 4
        'one_eyed_troll': {
            intro: [
                "Whoa! You finished the entire One-Eyed Troll study! Look at your optical refraction notes on their Ultra Focus glare!",
                "No wonder heavy knights kept coming back with dented breastplates—they were trying to tank True Damage head-on instead of stepping back one tile!"
            ],
            giftNote: "Here is my Tallow-Sealed Eye Sketch—every blind spot mapped to the inch. You’ll run circles around every troll and cyclops in Cocytus!"
        },
        'unicorn': {
            intro: [
                "Oh! A complete Unicorn compendium! Honestly, I used to dream of seeing one when I was little—until you wrote down how hard they kick!",
                "Your measurements of their two-tile healing aura radius explain why entire expeditions stalled in the Secret Garden."
            ],
            giftNote: "I braided this Woven Silver Mane Braid from strands you collected. Keep it with you—you’ll read their charges and break their radiance cleanly!"
        },
        'chimera': {
            intro: [
                "G-goodness... you survived enough Chimera encounters to diagram all three circulatory loops?!",
                "Wait—my mentors at the Eight Towers strictly redacted the chapter on ‘Alchemical Failures’! Are you telling me someone MADE the first ones?!"
            ],
            giftNote: "Take this Tri-Seal Alchemical Sketch—I’m keeping a locked copy in my desk too! Every head’s weak angle is marked right there for you!"
        },
        'living_armor': {
            intro: [
                "Oh! Living Armor! I’ve always wondered how an empty breastplate decides whether to hit your physical or magical guard—your Hybrid-sensing notes solve a decade-old debate!",
                "Fifty percent natural spell resistance, too... no wonder our Tower mages hate excavating the Tomb of the Dead!"
            ],
            giftNote: "Here is a Heraldic Gauntlet Pin tuned to their spectral frequency. Carry it and your strikes will ring right through their hollow guard!"
        },

        // Wilderness — Tier 5
        'mountain_goliath': {
            intro: [
                "W-wait a second—you finished Tier 5 research on MOUNTAIN GOLIATHS?! You literally measured the tremor frequency of a walking cliff?!",
                "My quill snapped twice trying to copy your tectonic diagrams! The dwarven smiths are going to treat these notes like sacred scripture!"
            ],
            giftNote: "I weighted this Seismic Plumb-Bob with basalt chips from your samples. It shivers right before an Earthshaker lands—keep it close!"
        },
        'livyatan': {
            intro: [
                "Y-you were SWALLOWED by a Livyatan and STILL took field notes on the interior Vacuum Lining?!",
                "Are you completely fearless or completely mad?! Actually, don’t answer—this dimensional pressure data is the single greatest paper the Eight Towers will publish this century!"
            ],
            giftNote: "Take this Abyssal Barometer Dial! It clicks whenever space thins around a Livyatan so you’ll strike true before those jaws ever open!"
        },
        'dragon': {
            intro: [
                "I—I can’t believe my eyes... a complete, five-tier anatomical treatise on TRUE DRAGONS!",
                "My handwriting is shaking so badly—not from fear, from pure academic euphoria! You mapped the exact seam-lines along their ventral scales!"
            ],
            giftNote: "Here—take this Charred Scale Rubbing! Every gap in a wyrm’s armor is etched onto that vellum. Go show Archdragon Peak who rules the sky!"
        },
        'dullahan': {
            intro: [
                "Shhh! Close the door behind you—the Eight Towers strictly forbid cataloging Dullahans, and you just handed me a complete Tier 5 chronicle!",
                "Their revival probability really halves on every collapse unless Light severs the anchor?! Oh... that’s both terrifying and mathematically gorgeous!"
            ],
            giftNote: "Take this Black-Wax Death Warrant. I sealed it in cold soot—carry it at the Gate of Hades and even the Headless Horseman will yield!"
        },

        // Olympus Mons — Regular Mobs
        'thunder_cultist': {
            intro: [
                "You actually transcribed the Thunder Cult’s litanies from inside Olympus Mons?! Goodness, the parchment still tingles with static!",
                "I knew they had high spell resistance, but thirty-five percent just from copper-threaded robes? No wonder pure mages struggle on the lower floors!"
            ],
            giftNote: "I insulated these beads into a Shattered Storm Rosary for you. Keep it close—you’ll break their chants before the thunder even rolls!"
        },
        'lightning_ram': {
            intro: [
                "Hehe—Wait, a giant electric sheep that charges like a cavalry knight?! My hair stood straight up just reading your speed measurements!",
                "Oh! And their wool is what goes into the Lightning Gambeson blueprint! Everything on Olympus Mons really is part of one huge storm ecosystem!"
            ],
            giftNote: "Here—take this Grounded Brass Shepherd Bell. Its dull clang ruins their stride so you’ll read every charge coming!"
        },
        'flying_harpy': {
            intro: [
                "Six tiles of flight per turn?! How did you even keep your notebook from blowing off the mountainside while sketching Flying Harpies?!",
                "Look at the aerodynamic curve on this feather diagram—no wonder arrows fired from a Golden Harp sing in midair!"
            ],
            giftNote: "I weighted this Gale-Plume with a tiny brass clasp for you. It twitches right before a Harpy dives—use it well!"
        },
        'copper_golem': {
            intro: [
                "Oh! A full schematic of the Olympus Mons Copper Golems! Look—when they trigger Fortify they literally root themselves in place!",
                "And Void magic deals 1.5x against their Construct chassis while bypassing their thick copper plating... that’s going in bold ink in the master edition!"
            ],
            giftNote: "Here is your Stamped Conduit Blueprint—every uninsulated gear joint circled in red. You’ll crack those automatons right open!"
        },
        'cloud_giant': {
            intro: [
                "You documented Cloud Giants?! Actual, living storm-striders from the upper altitudes of Olympus Mons?!",
                "Wait—you even captured a tiny swirl of their storm-vapor in a sample tube?! It’s glowing! Look, it’s making tiny little thunder pops!"
            ],
            giftNote: "I sealed that swirl into a Bottled Summit Cumulus for you. Whenever a Cloud Giant gathers power, the bottle will warn you first!"
        },
        'thunderbird': {
            intro: [
                "Oh! Oh, my goodness—the Thunderbird kinetic-charge equations! Ten percent extra bolt damage per tile flown, up to five stacks?!",
                "That explains why everyone who tried to kite them backwards got vaporized! You have to pin them down instead!"
            ],
            giftNote: "I waxed the shaft of this Static-Damped Quill from your samples. Keep it in your pack and you’ll ground their storms before they peak!"
        },
        'holy_chimera': {
            intro: [
                "A-a Holy Chimera study?! You actually collected uncontaminated samples of parasitic Divine Ichor without dissolving your gloves?!",
                "Fascinating—the exact same golden fluid that heals mortals when bottled acts as a life-siphon when the beast sprays it in battle!"
            ],
            giftNote: "Take this Gilded Ichor Filter! Carry it into Olympus Mons and their radiant bile won’t sustain them against your strikes!"
        },
        'thunderbolt_war_machine': {
            intro: [
                "Good heavens—these are authentic siege schematics from the Thunderbolt War Machines! Four to nine missiles in a single Wrath of God salvo?!",
                "The Eight Towers didn’t even know automatons of this scale existed above the clouds! Wait until the artificers see your wreckage-pattern diagrams!"
            ],
            giftNote: "Here—take this Decommissioned Firing Key I assembled from your notes. Their armor seams won’t hold up against you now!"
        },

        // Olympus Mons — Unique Bosses
        'andromatheus': {
            intro: [
                "T-twenty victories over Andromatheus, Shackles of Fire?! I—I have to sit down!",
                "You proved he’s completely fire-immune, mapped the exact 5x5 Primordial Fire thermal radius, AND documented the myth of his chains! History books only had three lines on him!"
            ],
            giftNote: "I quenched this Cooled Promethean Link in glacier water for you. Carry it back up Olympus Mons—+10% Damage, Gold, and Loot whenever you face his flames!"
        },
        'adamantis': {
            intro: [
                "Twenty defeats of Adamantis, The Obsidian Colossus?! You shattered a five-thousand-HP living caldera twenty times?!",
                "Your discovery that forcing it to move just ONE tile breaks its Immovable Wall double-defense is pure tactical genius! I underlined it three times!"
            ],
            giftNote: "I polished this Obsidian Core Chip along the exact fracture plane you charted. Take it—+10% Damage, Gold, and Loot every time the Colossus rises!"
        },
        'hercelaus': {
            intro: [
                "Oh! My! Goodness! All EIGHT Labors of Hercelaus, catalogued down to the last elemental shift—including the Light buff-strip and Void Invisibility?!",
                "Most people don’t survive ONE encounter with a ten-speed Immortal Beast, and you fought it TWENTY times to verify every single labor!"
            ],
            giftNote: "I braided this Eight-Labor Knotwork Cord—one colored strand for each trial. Keep it on you for +10% Damage, Gold, and Loot against Hercelaus!"
        },
        'aurum_aegis': {
            intro: [
                "Wait—you actually broke through Aurum-Aegis’s Chrono-Lock AND fractal invincibility barrier twenty separate times?!",
                "Your proof that its second fractal wave triggers precisely at 50% HP—and that it heals 10% per turn while shielded—is going to save every endgame climber!"
            ],
            giftNote: "I cut this Refracted Fractal Prism from your crystal fragments. Carry it for +10% Damage, Gold, and Loot whenever Aurum-Aegis multiplies!"
        },
        'talos': {
            intro: [
                "Twenty victories over Talos, Consort Guardian?! You stood under an ORBITAL METEOR DROP and measured the 3x3 blast crater for my notebook?!",
                "And you verified that Divine Plating specifically penalizes Rare gear and below by 40%! That single footnote is worth a mountain of gold!"
            ],
            giftNote: "I had this Engraved Bronze Heel-Pin cast from your measurements. Carry it for +10% Damage, Gold, and Loot every time Talos descends!"
        },
        'zeus': {
            intro: [
                "...",
                "I—I dropped my quill. Did you... did you just hand me a TWENTY-KILL, TIER-FIVE RESEARCH DOSSIER on ZEUS, THE ETERNAL STORM?!",
                "N-nobody at the Eight Towers is ever going to believe me... You didn’t just survive the summit of Olympus Mons—you documented a GOD into mortality!"
            ],
            giftNote: "My hands won’t stop shaking... Please, take this Vitrified Storm-Glass Vial—summit sand fused by Zeus’s own lightning. You’ve earned +10% Damage, Gold, and Loot against the Eternal Storm forever. Thank you... for letting me write your chronicle."
        }
    }
};

// =============================================================================
// SECTION 2: INTERACTIVE TUTORIAL SEQUENCES
// =============================================================================

const TUTORIAL_SEQUENCES = {
    // --- Character Creation Flow ---
    character_creation_flow: [
        {
            id: 'welcome',
            type: 'modal',
            content: "Welcome to Cocytus. Let's create your adventurer. First, choose your difficulty."
        },
        {
            id: 'difficulty_guide',
            targetId: '#creation-step-0',
            position: 'bottom',
            content: "Choose your difficulty. 'Hardcore' is the intended experience, but 'Medium' is fine if you're... cautious.",
            trigger: { type: 'click', targetId: '.tutorial-difficulty-btn' }
        },
        {
            id: 'step1_guide',
            targetId: '#creation-step-1',
            position: 'bottom',
            content: "Enter your Name and select a Gender. When you're done, hit Next.",
            trigger: { type: 'click', targetId: '#to-step-2-btn' }
        },
        {
            id: 'step2_guide',
            targetId: '#race-selection-list',
            position: 'right',
            content: "Select your Race. Details appear on the right. If you pick 'Elementals', you must also choose an Affinity.",
            trigger: { type: 'click', targetId: '#to-step-3-btn' }
        },
        {
            id: 'step3_guide',
            targetId: '#class-selection-list',
            position: 'right',
            content: "Select your Class. This determines your starting stats, gear, and unique Signature Ability.",
            trigger: { type: 'click', targetId: '#to-step-4-btn' }
        },
        {
            id: 'step4_guide',
            targetId: '#background-selection-list',
            position: 'right',
            content: "Finally, select your Background. This gives small bonuses as you level up.",
            trigger: { type: 'click', targetId: '#finalize-creation-btn' }
        },
        {
            id: 'finalize',
            type: 'modal',
            content: "I see… so this is the face of our future hero. Very well. Welcome, <Charname>, to the Frigid Land of Cocytus, where your chronicles will be written in ice.",
            nextButtonAction: 'tutorial_callInitGame()'
        }
    ],

    // --- Main Town & HUD Walkthrough ---
    main_game_screen: [
        {
            id: 'start',
            type: 'modal',
            content: "Alright, chump! So you're the new adventurer, eh? Don't look like much. Listen up. I'm gonna hold your hand through the basics so you don't get yourself killed on day one. Pay attention."
        },
        {
            id: 'stats_screen',
            targetId: '#stats-screen-tutorial-target',
            position: 'right',
            content: "First things first, this is your Stat Screen. Everything you need to know about yourself is right here. That's your name, and below it, all your details—gender, race, class, background, the whole lot."
        },
        {
            id: 'vitals',
            targetId: '#vitals-tutorial-target',
            position: 'right',
            content: "These three bars are your lifeblood. HP is Health—when it hits zero, you're dead. MP is Mana—your fuel for spells. EXP is Experience. Fill it up to get stronger."
        },
        {
            id: 'equipment',
            targetId: '#equipment-tutorial-target',
            position: 'right',
            content: "Next is your gear. Weapons for hitting things, Catalysts for slinging magic, Armor for not getting holes poked in ya, a Shield for blocking, and Lures for picking a fight."
        },
        {
            id: 'quests',
            targetId: '#quests-tutorial-target',
            position: 'right',
            content: "This here's your Quest Book. It's empty now, ya lazy sod. Go get a job!"
        },
        {
            id: 'inv_char_buttons',
            targetId: '#inv-char-buttons-tutorial-target',
            position: 'right',
            content: "Down below are your Inventory and Character Sheet. One's for your loot, the other's for your guts. Go on, click the Inventory button.",
            trigger: { type: 'click', targetId: '#inventory-btn' }
        },
        {
            id: 'inventory',
            targetId: '#main-view',
            position: 'top',
            content: "This is your bag. You got tabs for spells, items, and all your equipment. Try not to make a mess of it. Now close it by clicking Back or the Inventory button again.",
            trigger: { type: 'click', targetId: 'button[onclick*="returnFromInventory"]' }
        },
        {
            id: 'character_sheet_prompt',
            targetId: '#inv-char-buttons-tutorial-target',
            position: 'right',
            content: "Good. Now open the Character Sheet.",
            trigger: { type: 'click', targetId: '#character-sheet-btn' }
        },
        {
            id: 'character_sheet_choice',
            targetId: '#main-view',
            position: 'top',
            type: 'choice',
            content: "And this is your Character Sheet. Shows your stats and this is where you'll spend points when you level up. Now, do I need to explain what these stats do, or are you actually smart?",
            choices: {
                'Yes': 'stat_explanation_flow',
                'No': 'no_stat_explanation_flow'
            }
        }
    ],

    stat_explanation_flow: [
        {
            id: 'stat_explain_modal',
            type: 'modal',
            content: "Hmph. Fine, put an old orc to work.<br><strong>Vigor</strong> is how tough you are; more Vigor, more HP.<br><strong>Focus</strong> is your brainpower; gives you more MP.<br><strong>Stamina</strong> is how long you can last; boosts your defenses.<br><strong>Strength</strong> is... well, it's strength. Makes your physical attacks hit harder.<br><strong>Intelligence</strong> is for you mages; makes your spells hurt more.<br><strong>And Luck?</strong> That's whether the gods are smiling on ya or not. Affects your loot, critical hits, all that random nonsense."
        }
    ],

    no_stat_explanation_flow: [
        {
            id: 'stat_explain_skip_modal',
            type: 'modal',
            content: "A smartypants, are we? Good. Let's move on then."
        }
    ],

    // --- Town Tour, Expedition Map & First Battle ---
    continue_main_tutorial: [
        {
            id: 'close_sheet_prompt',
            targetId: '#main-view',
            position: 'top',
            content: "Alright, that's enough reading. Close the sheet by clicking 'Done' so we can continue.",
            trigger: { type: 'click', targetId: 'button[onclick*="confirmStatAllocation"]' }
        },
        {
            id: 'town_nav_checkpoint',
            type: 'checkpoint',
            requiredFlags: ['commercial_visited', 'arcane_visited', 'residential_visited'],
            targetId: '#main-view',
            position: 'top'
        },
        {
            id: 'log',
            targetId: '#game-log-container',
            position: 'top',
            content: "This box here is your Log. It keeps track of everything you do. Check it if your memory's as bad as your face."
        },
        {
            id: 'settings',
            targetId: 'button[onclick*="renderSettingsMenu"]',
            position: 'left',
            content: "The gear icon opens the settings menu. In there, you can change the difficulty, save your game, or export the save file. Don't be an idiot, save often."
        },
        {
            id: 'to_wilderness',
            preAction: 'enableWilderness',
            targetId: 'button[onclick*="renderWildernessMenu"]',
            position: 'bottom',
            content: "Alright, lecture's over. Looks like you're ready for a real fight. Let's head to the Wilderness.",
            trigger: { type: 'click', targetId: 'button[onclick*="renderWildernessMenu"]' }
        },
        {
            // Updated trigger from startBattle -> enterBiomeMap to match the Expedition Map rework
            id: 'wilderness_select',
            targetId: '#main-view',
            position: 'top',
            content: "These are the surveyed areas. Most are too tough for a whelp like you. We'll start with the first unlocked one—click 'Explore'.",
            trigger: { type: 'click', targetId: 'button[onclick*="enterBiomeMap"], button[onclick*="startBattle"]' }
        },
        {
            // Bridges the expedition node map into the first tutorial fight
            id: 'map_node_select',
            targetId: '#main-view',
            position: 'top',
            content: "This is the expedition map. Pick one of the glowing starting nodes at the bottom to step into your first fight!",
            trigger: { type: 'click', targetId: '.map-node.next_available' }
        },
        {
            id: 'battle_buffer',
            type: 'modal',
            content: "Now let's see how you fight, chump!"
        },
        {
            id: 'battle_intro',
            targetId: '#battle-grid',
            position: 'top',
            content: "These are your actions: Move, Attack, Magic, Skills, Item, and Flee. The grid is the battlefield. You're blue, they're red. Simple. Now, go smash that enemy!"
        },
        {
            id: 'wait_for_goblin_death',
            type: 'trigger_only',
            trigger: { type: 'enemy_death' }
        },
        {
            id: 'outro',
            type: 'modal',
            content: "Heh, you won. Not bad... for a rookie. That's everything I can teach ya. If you need a refresher on any of this, go read a book at the library. Now get back to town. Good luck out there, and try not to die.",
            nextButtonAction: 'completeBattleTutorial()'
        }
    ],

    // --- District Tour Branches ---
    commercial_district_tour: [
        {
            id: 'commercial_explained',
            targetId: '#main-view',
            position: 'top',
            content: "Right, the market. That's the General Store, the Blacksmith's forge, and that shady alley... that's the Black Market. Go back to the Town Square when you're done looking.",
            trigger: { type: 'click', targetId: 'button[onclick*="renderTownSquare"]', setFlag: 'commercial_visited' }
        }
    ],
    arcane_district_tour: [
        {
            id: 'arcane_explained',
            targetId: '#main-view',
            position: 'top',
            content: "Curious, eh? That big spire is the Sage's Tower, the glowing shop is the Enchantress's, and that hut is the Witch's place. Head back to the Town Square.",
            trigger: { type: 'click', targetId: 'button[onclick*="renderTownSquare"]', setFlag: 'arcane_visited' }
        }
    ],
    residential_district_tour: [
        {
            id: 'residential_explained',
            targetId: '#main-view',
            position: 'top',
            content: "Need a place to rest your head? The Inn is for sleeping, the Quest Board is for work, and now there's a Library if you forget something. Head back to the Town Square when you're ready.",
            trigger: { type: 'click', targetId: 'button[onclick*="renderTownSquare"]', setFlag: 'residential_visited' }
        }
    ]
};

// =============================================================================
// SECTION 3: NPC ALLY DIALOGUE & COMBAT BARKS
// =============================================================================

const NPC_DIALOGUE = {
    spiceChance: 0.10, // 10% chance to assign cross-gender dialogue personality on recruit

    // Fixed key names to match logAllyDialogueChance() calls ('ON_ATTACK', 'ON_CAST', 'ON_HEAL', 'ON_IDLE').
    // Lowercase aliases are kept for backwards compatibility.
    random_chance: {
        ON_ATTACK: 0.25,
        ON_CAST:   0.25,
        ON_HEAL:   0.50,
        ON_IDLE:   0.35,
        attack:    0.25,
        cast:      0.25,
        heal:      0.50,
        idle:      0.35
    },

    // --- Idle & Progression ---
    ON_IDLE: [
        {
            gender: 'Male',
            lines: [
                "Boss, are we waiting for the enemies to surrender? Let's move.",
                "Is something wrong, <PlayerName>? My orders are unclear.",
                "Hmph. My patience is not infinite, leader. Pick a direction."
            ]
        },
        {
            gender: 'Female',
            lines: [
                "Is this a strategic pause, darling? Or are you just enjoying my company?",
                "My dear <PlayerName>, I feel restless. Do you have a plan yet?",
                "Waiting is so tedious. Let's find some trouble, shall we?"
            ]
        },
        {
            gender: 'Neutral',
            lines: [
                "Input required, <PlayerName>. Inactivity decreases optimal resource gain.",
                "System idle. Awaiting command to proceed.",
                "I advise against prolonged stagnation. Choose a course of action."
            ]
        }
    ],

    LEVEL_UP: [
        {
            gender: 'Male',
            lines: [
                "I feel the steel sharpening in my bones! This challenge was worth it, <PlayerName>.",
                "Another level. Good. Now I can hit harder. Don't fall behind, Boss.",
                "Hah! Stronger than before. Let's find a fight worthy of this new power."
            ]
        },
        {
            gender: 'Female',
            lines: [
                "Oh, <PlayerName>, I feel so much more graceful now! Perhaps a reward is in order?",
                "My abilities flourish! Thank you for the shared experience, darling.",
                "Confidence level: Maximum. Now I can truly show off my potential!"
            ]
        },
        {
            gender: 'Neutral',
            lines: [
                "Parameter enhancement confirmed. Efficiency metrics have increased.",
                "Level up complete. Recalculating threat assessment. Optimal results achieved.",
                "Affirmative. Progression is satisfactory. My contribution will increase."
            ]
        }
    ],

    // --- Battle & Training Transitions ---
    START_BATTLE: [
        {
            gender: 'Male',
            lines: [
                "Time to break some heads, Boss. Stay focused on the big one.",
                "Don't worry about me, <PlayerName>. I'll clear the flanks.",
                "This is where the contract is honored. Engage!"
            ]
        },
        {
            gender: 'Female',
            lines: [
                "Such charming targets! Try not to scuff my armor, darling.",
                "Ready when you are, <PlayerName>. Let's make this quick and clean.",
                "Let the dance begin. Watch how I handle the ugly ones."
            ]
        },
        {
            gender: 'Neutral',
            lines: [
                "Threat detected. Deploying to coordinates. Prepare for combat.",
                "Begin engagement sequence. Calculating optimal target priority.",
                "The terms of the contract are now active. Proceed with extreme prejudice."
            ]
        }
    ],

    START_TRAIN: [
        {
            gender: 'Male',
            lines: [
                "A dummy fight? Fine. I need to stretch the muscles anyway.",
                "Let's see what this gear can really do. Don't expect me to hold back, <PlayerName>.",
                "Test my limits, Boss. I thrive on the pressure."
            ]
        },
        {
            gender: 'Female',
            lines: [
                "A little practice won't hurt! Show me your best moves, handsome.",
                "Ready for our private lesson, <PlayerName>? Let's have some fun.",
                "This will be a good warm-up. Don't worry, I promise to be gentle... mostly."
            ]
        },
        {
            gender: 'Neutral',
            lines: [
                "Training simulation initiated. Resource expenditure permitted.",
                "Commencing evaluation of combat effectiveness. Target acquired.",
                "This practice is logical. Begin drills now."
            ]
        }
    ],

    END_BATTLE: [
        {
            gender: 'Male',
            lines: [
                "Hah! They folded faster than cheap steel. Next target, Boss.",
                "A clean sweep. Told you I'd handle the flanks, <PlayerName>.",
                "Is that all? Time to collect the bounty."
            ]
        },
        {
            gender: 'Female',
            lines: [
                "A magnificent performance, <PlayerName>! I think we make a stunning pair.",
                "That was almost too easy. We should celebrate this victory!",
                "Grace and efficiency. I told you I wouldn't scuff my armor."
            ]
        },
        {
            gender: 'Neutral',
            lines: [
                "Combat termination confirmed. Analyzing loot yield probability.",
                "Mission parameters achieved. Preparing for post-engagement protocol.",
                "Conflict resolved. Threat neutralized. A profitable outcome."
            ]
        }
    ],

    END_TRAIN: [
        {
            gender: 'Male',
            lines: [
                "Session complete. That was a decent workout.",
                "Back to the real fight now. Training is over, <PlayerName>.",
                "I've learned what I needed to. Good to know my limits."
            ]
        },
        {
            gender: 'Female',
            lines: [
                "I feel wonderfully energized! Thank you for the spar, <PlayerName>.",
                "Time well spent! You have excellent reflexes, handsome.",
                "Practice finished. Let's see if the real enemies are this cooperative."
            ]
        },
        {
            gender: 'Neutral',
            lines: [
                "Training cycle finished. Simulation data recorded.",
                "Evaluation complete. You performed within optimal variance.",
                "End of session. Resetting all combat parameters."
            ]
        }
    ],

    // --- Health Threshold Warnings ---
    HP_50: [
        {
            gender: 'Male',
            lines: [
                "Damn. That hit stung! Be smarter, <AllyName>!",
                "I'm wounded, Boss! I can take it, but push harder!",
                "Half health. My rage is growing."
            ]
        },
        {
            gender: 'Female',
            lines: [
                "Oh dear, a scratch! We must finish this quickly, <PlayerName>!",
                "My turn to shine! I won't let my beauty fade, darling!",
                "Just a flesh wound. But I prefer perfection."
            ]
        },
        {
            gender: 'Neutral',
            lines: [
                "Warning: Vitality below 50%. Adjusting defensive posture.",
                "Damage sustained. System diverting power to core functions.",
                "Threat assessment upgraded. Be advised."
            ]
        }
    ],

    HP_10: [
        {
            gender: 'Male',
            lines: [
                "CRITICAL! Don't look at me, focus on the kill!",
                "My blood is boiling! Finish this NOW, <PlayerName>!",
                "If I go down, take everything I own! And avenge me, Boss!"
            ]
        },
        {
            gender: 'Female',
            lines: [
                "I'm fading, <PlayerName>! I need a moment! Help me!",
                "This is not how I wanted this story to end! Protect me, darling!",
                "I hate bleeding. Make them pay for this!"
            ]
        },
        {
            gender: 'Neutral',
            lines: [
                "Emergency warning: Vitality critical. Preparing emergency disengagement.",
                "Final stand sequence initiated. Probability of survival: low.",
                "Damage catastrophic. Recommend immediate withdrawal."
            ]
        }
    ],

    // --- Combat Actions ---
    ON_ATTACK: [
        { gender: 'Male',    lines: ["Have some steel!", "Smash!", "This is how real damage is done."] },
        { gender: 'Female',  lines: ["A touch of my power!", "Ha! Predictable!", "Just for you, darling."] },
        { gender: 'Neutral', lines: ["Executing physical contact protocol.", "Damage delivered.", "Impact successful."] }
    ],

    ON_CAST: [
        { gender: 'Male',    lines: ["Feel the arcane force!", "Witness true power!", "Burn them down!"] },
        { gender: 'Female',  lines: ["A little magic goes a long way.", "Such beautiful destruction!", "Sparkle, sparkle!"] },
        { gender: 'Neutral', lines: ["Commencing arcane discharge.", "Spell matrix stable. Fire!", "Target is now receiving magical energy."] }
    ],

    ON_HEAL: [
        { gender: 'Male',    lines: ["Back in the fight! I'm not done yet.", "A quick fix. Don't worry, Boss.", "A moment's respite is all I need."] },
        { gender: 'Female',  lines: ["Feeling much better now, thank you!", "A little potion to stay pretty!", "Don't worry, I'm recovering nicely."] },
        { gender: 'Neutral', lines: ["Healing protocol executed.", "Vitality replenished. Resuming combat status.", "Resource consumption successful."] }
    ],

    // --- Contract Lifecycle (Recruit, Dismiss, Fired, Flee) ---
    RECRUIT: [
        {
            gender: 'Male',
            lines: [
                "This hand is yours, <PlayerName>. Point me toward the threat; I'll handle the rest.",
                "I accept the contract, <PlayerName>. My strength is yours, Boss. Let's get to work.",
                "Hmph. Fine. You lead, I follow. Don't waste my time, leader.",
                "Your command is my destiny. Let's make some gold, <PlayerName>. I'm ready for the bloodshed.",
                "Another day, another life put on the line. I'm yours, Captain. Just don't get in my way."
            ]
        },
        {
            gender: 'Female',
            lines: [
                "I look forward to our partnership, <PlayerName>! I hope you can keep up with me.",
                "Finally, a chance for some excitement! Thank you for choosing me, darling.",
                "Consider it done, Captain. <AllyName> is ready to follow your orders, and look fabulous doing it.",
                "I sense great potential in our pairing, <PlayerName>. Let's explore together, shall we?",
                "My blade is yours, for now. Try not to miss the show when I fight."
            ]
        },
        {
            gender: 'Neutral',
            lines: [
                "My services are now bound to yours. I will endeavor to be useful to <PlayerName>.",
                "Recruitment complete. Where do we find the enemies with the shiniest loot, <PlayerName>?",
                "The terms are accepted. <AllyName> awaits your command.",
                "A partnership. Logical. I look forward to observing your methods, <PlayerName>.",
                "The price was fair. Show me the danger."
            ]
        }
    ],

    DISMISS: [
        {
            gender: 'Male',
            lines: [
                "Understood, <PlayerName>. May your path be clear, and your next weapon be sharp.",
                "It was... eventful. Farewell, and don't let your guard down without me.",
                "If you need my blade again, you know where to find <AllyName>. Until then, <PlayerName>.",
                "This has been a solid run. Take care, Boss. Don't lose the coin.",
                "My business here is finished. I'll be training. Goodbye."
            ]
        },
        {
            gender: 'Female',
            lines: [
                "A shame, but I respect the decision. Be safe out there, <PlayerName>, and try not to miss me too much.",
                "Thank you for the adventure. I always appreciate a talented partner.",
                "The alliance ends, but the memories remain. Goodbye, handsome.",
                "If destiny wills it, we will meet again, <PlayerName>. I'm sure you'll be looking for me.",
                "It was fun while it lasted! Perhaps we can share a drink next time."
            ]
        },
        {
            gender: 'Neutral',
            lines: [
                "Affiliation terminated. I shall return to my solitary pursuits. Farewell.",
                "The contract is fulfilled. I wish you luck, <PlayerName>.",
                "Very well. <AllyName> departs.",
                "Data logged. Disengaging. Goodbye.",
                "I require time for personal reflection. Until next time, Captain."
            ]
        }
    ],

    FIRED: [
        {
            gender: 'Male',
            lines: [
                "I knew it! Always the same! No pay, no play, <PlayerName>!",
                "Unacceptable! I will not serve a cheapskate! Good luck surviving alone.",
                "This is an insult! Keep your paltry gold. <AllyName> is gone. Don't call this number.",
                "You wasted my time and my fury. I'm leaving! I should just take your gear.",
                "Find someone else to bleed for you. I'm done. You're weaker than I thought."
            ]
        },
        {
            gender: 'Female',
            lines: [
                "I cannot work under these conditions. My trust is broken. You disappoint me, <PlayerName>.",
                "You have much to learn about loyalty. I hope this mistake costs you dearly, Captain. I deserved better.",
                "Fine! The risk wasn't worth the reward. I'm done serving you. Next time, bring actual wealth.",
                "My generosity has limits! I won't be treated this way!",
                "Don't bother calling me back. I'm finding a more honorable, and richer, employer."
            ]
        },
        {
            gender: 'Neutral',
            lines: [
                "Error: Service termination due to contract violation. I am taking my severance and leaving.",
                "Insufficient compensation. I am no longer available for field operations, <PlayerName>.",
                "Failure to meet obligations. Goodbye.",
                "Unreliable leadership detected. Protocol dictates abandonment.",
                "Wasting my potential for lack of funds? Illogical. Farewell."
            ]
        }
    ],

    FLEE: [
        {
            gender: 'Male',
            lines: [
                "I'm done! This is beyond my pay grade! Every man for himself!",
                "Retreat! Retreat! Tell <PlayerName> I need a new spine!",
                "Too much! <AllyName> is sorry, I'm out! I'll be back stronger, Boss!",
                "I'm better off alive than heroic! See you later!",
                "I cannot sustain this pace! Find cover, <PlayerName>! I'll buy you a beer if I live!",
                "This isn't a fair fight! I'm disengaging! Don't let them kill the Boss!"
            ]
        },
        {
            gender: 'Female',
            lines: [
                "This is tactical retreat! I'll see you in town, <PlayerName>... maybe after a long bath!",
                "I'm not dying here! Look after yourself, darling!",
                "No, no, no! I need to mend my wounds! I'm leaving! Don't worry about me!",
                "I'll draw their fire! Just kidding, I'm actually running away! Save yourself!",
                "My power is depleted! I have to go! Don't forget my beautiful face!",
                "I must recover! Cover me, I'm getting out of here! We'll laugh about this later!"
            ]
        },
        {
            gender: 'Neutral',
            lines: [
                "Immediate disengagement required. Prioritizing self-preservation!",
                "System failure imminent! Aborting mission! Good luck, <PlayerName>.",
                "Commencing evasive maneuvers! <AllyName> will not be destroyed here.",
                "HP threshold exceeded. Protocol 3-Delta: Flee!",
                "Unacceptable risk level. Retreat is the logical choice.",
                "Energy low. Recharging required. See you at the Barracks."
            ]
        }
    ]
};

// =============================================================================
// SECTION 4: LIBRARY BOOKS
// =============================================================================

const LIBRARY_BOOKS = {
    'cocytus_guidebook': {
        title: "A New Adventurer's Guide to Cocytus",
        author: "Captain Org",
        isDynamic: false,
        chapters: [
            {
                title: "On Your Stats",
                content: `
                    <p class="mb-2"><strong>Your Stat Screen:</strong> Everything you need to know about yourself is right here. That's your name, and below it, all your details—gender, race, class, background, the whole lot.</p>
                    <p class="mb-2"><strong>The Three Bars:</strong><br>
                    - <strong>HP (Health):</strong> When it hits zero, you're dead. Simple.<br>
                    - <strong>MP (Mana):</strong> Your fuel for spells and combat arts. Run out, and you're just waving your hands around.<br>
                    - <strong>EXP (Experience):</strong> Fill it up by fighting and finishing quests to get stronger. Got it?</p>
                    <p class="mb-2"><strong>Your Gear:</strong><br>
                    - <strong>Weapons:</strong> For hitting things. Swords, axes, your bare fists, whatever.<br>
                    - <strong>Catalysts:</strong> For slinging magic. No catalyst, no flashy spells.<br>
                    - <strong>Armor:</strong> What you're wearing; keeps you from gettin' holes poked in ya.<br>
                    - <strong>A Shield:</strong> For blocking or parrying, if you're feeling fancy.<br>
                    - <strong>Lures:</strong> They lure out monsters when you're lookin' for a bigger fight.</p>
                    <p><strong>Quest Book:</strong> It's where you track your jobs. Don't let it stay empty.</p>
                `
            },
            {
                title: "On Attributes",
                content: `
                    <p>Listen up, this is what your guts are made of:</p>
                    <ul class="list-disc list-inside ml-4">
                        <li><strong>Vigor:</strong> How tough you are; more Vigor, more HP.</li>
                        <li><strong>Focus:</strong> Your brainpower; gives you more MP.</li>
                        <li><strong>Stamina:</strong> How long you can last; boosts your defenses.</li>
                        <li><strong>Strength:</strong> ...well, it's strength. Makes your physical attacks hit harder.</li>
                        <li><strong>Intelligence:</strong> For you mages; makes your spells hurt more.</li>
                        <li><strong>Luck:</strong> Whether the gods are smiling on ya or not. Affects your loot, critical hits, all that random nonsense.</li>
                    </ul>
                `
            },
            {
                title: "On The Town",
                content: `
                    <p class="mb-2">The town's got three main districts:</p>
                    <ul class="list-disc list-inside ml-4">
                        <li><strong>Commercial District:</strong> Where the money is. The General Store, the Blacksmith, and the shady Black Market are there.</li>
                        <li><strong>Arcane Quarter:</strong> For you magic nerds. You'll find the Sage's Tower, the Enchantress, and the Witch's hut.</li>
                        <li><strong>Residential Area:</strong> Has the Inn for sleeping, the Quest Board for work, the Barracks for hiring muscle, and the Library for when you forget this stuff.</li>
                    </ul>
                `
            },
            {
                title: "On Combat",
                content: `
                    <p>When a fight starts, you've got your actions:</p>
                    <ul class="list-disc list-inside ml-4">
                        <li><strong>Move:</strong> To walk around the grid.</li>
                        <li><strong>Attack:</strong> To hit whatever's in your weapon's range.</li>
                        <li><strong>Magic:</strong> To cast a spell, if you have one.</li>
                        <li><strong>Skills:</strong> To use your class Signature Ability or equipped Skill Tree arts and stances.</li>
                        <li><strong>Item:</strong> To use something from your bag.</li>
                        <li><strong>Flee:</strong> To run away like a coward.</li>
                    </ul>
                `
            }
        ]
    },
    'nathalies_cookbook': {
        isDynamic: true,
        recipeType: 'cooking',
        title: "Nathalie's Home Cook Guide",
        author: "Nathalie Mahesvara",
        chapters: [
            {
                title: "Introduction",
                content: `<p>A collection of recipes gathered from across the land. The pages are filled with notes and stains, a testament to many meals cooked and enjoyed.</p>`
            }
        ]
    },
    'alchemy_beginner': {
        isDynamic: true,
        recipeType: 'alchemy',
        tier: 1,
        title: "Foundational Formulations, Vol. I",
        author: "Kiky Dionysson",
        chapters: [
            {
                title: "Foreword",
                content: `<p>A comprehensive treatise on the fundamental principles of alchemical synthesis for novice practitioners. Authored by Kiky Dionysson, this volume details precise methodologies for the creation of various Tier 1 concoctions. Adherence to procedure is paramount for reproducible results.</p>`
            }
        ]
    },
    'alchemy_intermediate': {
        isDynamic: true,
        recipeType: 'alchemy',
        tier: 2,
        title: "Foundational Formulations, Vol. II",
        author: "Kiky Dionysson",
        chapters: [
            {
                title: "Foreword",
                content: `<p>More complex concoctions for the aspiring alchemist. These require rarer reagents and a steady hand.</p>`
            }
        ]
    },
    'alchemy_advanced': {
        isDynamic: true,
        recipeType: 'alchemy',
        tier: 3,
        title: "Foundational Formulations, Vol. III",
        author: "Kiky Dionysson",
        chapters: [
            {
                title: "Foreword",
                content: `<p>Masterwork formulas for powerful and volatile potions. Do not attempt without significant experience.</p>`
            }
        ]
    },
    'home_grease_recipes': {
        isDynamic: true,
        recipeType: 'alchemy',
        tier: 1,
        title: "Home Recipe for Homemade Grease",
        author: "Nathalie Mahesvara",
        chapters: [
            {
                title: "Introduction",
                content: `<p class="italic">"Kiky keeps all their notes in those dreadfully dry 'Formulations' books, talking about 'thermal insulators' and 'anti-entropic fields.' It all sounds so complicated! I find it's much simpler. A bit of this, a bit of that, and you have a lovely paste to help you in a fight. Here are a few of my own recipes. They're much easier to follow, and they smell better, too!"</p>`
            }
        ]
    },
    'casino_clues': {
        isDynamic: true,
        recipeType: 'clues',
        title: "A Scrambled Note",
        author: "???",
        chapters: [
            {
                title: "Fragments",
                content: `<p>You smooth out the scraps of paper you've found. It seems to be a code, but the order is jumbled...</p>`
            }
        ]
    }
};