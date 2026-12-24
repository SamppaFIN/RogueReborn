/**
 * 🌸 Rogue Reborn — Lore Fragment Database
 * Phase V: Environmental storytelling through dungeon discoveries.
 * These fragments are found at Lore Altars (special dungeon tiles) and in scattered notes, or unlocked by quests.
 * Floors, bosses and mechanics named in them exist in the game: keep it that way.
 */

const LORE_FRAGMENTS = {
    // Main Arc lore unlocks
    lore_inscription_1: {
        title: "The First Inscription",
        text: "Carved deep into the stone: 'We delved too greedily. The fire below answered. — Last words of the Miners\' Guild'",
        color: '#f1c40f'
    },
    lore_earendil: {
        title: "The Legend of Eärendil",
        text: "King Eärendil wielded the Crown of Kings and the spear Aeglos. With them, he bound the Balrog in chains of light. But the chains are weakening...",
        color: '#3498db'
    },
    lore_binding: {
        title: "The Binding Scroll",
        text: "To weaken the ancient fire: 'Speak the name of the mountain. Strike with cold iron. The beast shall falter.' Before those who know the name, the wounds of the Balrog stay open.",
        color: '#9b59b6'
    },
    lore_dragon_guard: {
        title: "The Dragon Sentinels",
        text: "The Dragons do not serve willingly. They are bound by the same ancient magic that holds the Balrog. When the master falls, they too shall be freed.",
        color: '#e67e22'
    },
    lore_victory: {
        title: "The End of Darkness",
        text: "With the Balrog destroyed, light returns to the deep places of the world. The mines can be reclaimed. But somewhere, in the deepest dark, something else stirs...",
        color: '#2ecc71'
    },

    // Random dungeon lore (found at altars)
    lore_miners: {
        minFloor: 1,
        title: "Miner's Journal",
        text: "Day 47: We found something. A cavern of purple crystal. Beautiful. Day 48: The crystal hums at night. Day 49: Thorin didn't come back from the lower shaft.",
        color: '#bdc3c7'
    },
    lore_wizard_warning: {
        minFloor: 2,
        title: "A Wizard's Warning",
        text: "To whoever reads this: do NOT open the sealed vaults without preparation. The guardians inside are bound to protect their charge unto death.",
        color: '#9b59b6'
    },
    lore_old_hero: {
        minFloor: 4,
        title: "The Nameless Hero",
        text: "Before you, there was another. A warrior who descended alone into the dark. She reached Floor 12 before the dark took her. Her sword, Ringil, was never recovered.",
        color: '#3498db'
    },
    lore_orc_tribes: {
        minFloor: 3,
        title: "Orcish War-Chant",
        text: "'BLOOD FOR THE DEEP! BONES FOR THE FIRE! THE BIG ONE SLEEPS BUT WE KEEP WATCH!' Crude orcish glyphs surround these words.",
        color: '#27ae60'
    },
    lore_ancient_map: {
        minFloor: 5,
        title: "Fragment of an Ancient Map",
        text: "The faded parchment shows pathways deeper than any known dungeon level. A note in the margin reads: 'The Abyss has no bottom.'",
        color: '#e67e22'
    },
    lore_balrog_origin: {
        minFloor: 7,
        title: "On the Nature of Balrogs",
        text: "They were not always creatures of flame. Once, they were architects — builders of the great underground cities. Corruption twisted them into living fire.",
        color: '#c0392b'
    },
    lore_town_history: {
        minFloor: 1,
        title: "Town Charter",
        text: "This town was founded by the survivors of the Great Collapse, when the mines fell to darkness. The dungeon entrance was sealed for 300 years. Until now.",
        color: '#f39c12'
    },
    lore_alchemy_notes: {
        minFloor: 2,
        title: "Alchemist's Secret Notes",
        text: "BREAKTHROUGH: Mimic tissue, when dissolved in moonwater, produces a potent regeneration compound. If only I could harvest enough without being eaten...",
        color: '#2ecc71'
    },
    // Phase VI — Round 6: New Lore Fragments
    lore_frost_wolves: {
        minFloor: 6,
        title: "The Frost Wolf Pack",
        text: "They came from the frozen north when the mines opened. The cold air rising from the depths drew them in. Now they hunt in packs, their howls echoing through caverns of ice.",
        color: '#85c1e9'
    },
    lore_golem_makers: {
        minFloor: 6,
        title: "The Golem Forge",
        text: "The dwarves built Iron Golems to guard their deepest vaults. When the dwarves fell, the Golems kept patrolling. They will forever guard treasures whose owners turned to dust.",
        color: '#aab7b8'
    },
    lore_hydra_lair: {
        minFloor: 5,
        title: "Warning: Hydra Nesting Ground",
        text: "DANGER — Multiple heads, multiple deaths. The Hydra regenerates if you don't kill it fast. It dens in the caves of the sixth floor. DO NOT ENGAGE ALONE.",
        color: '#1abc9c'
    },
    lore_wyvern_riders: {
        minFloor: 6,
        title: "The Wyvern Riders",
        text: "Once, an order of knights rode Wyverns into battle against the Dragon hordes. The last rider fell here, his mount gone feral. Their poison is slow but certain.",
        color: '#16a085'
    },
    lore_demon_gate: {
        minFloor: 8,
        title: "The Demon Gate",
        text: "This inscription is burned into the stone: 'WHEN THE BALROG FALLS, THE GATE OPENS. WHAT COMES AFTER IS WORSE.' Someone has tried to scratch it out.",
        color: '#c0392b'
    },
    lore_wyrm_prophecy: {
        minFloor: 9,
        title: "The Wyrm Prophecy",
        text: "And in the deepest dark, the Ancient Wyrm sleeps. Older than the Balrog. Older than the mountains. When it wakes, fire and shadow will be as children before it.",
        color: '#f39c12'
    },

    // Phase XI — New lore fragments
    lore_mimic_warning: {
        minFloor: 3,
        title: "Hunter's Survival Guide",
        text: "RULE ONE: Not all that glitters is gold. If a pile of coins breathes, RUN. If a potion has teeth, it's already too late. Mimics learn. Mimics adapt. Mimics HUNT.",
        color: '#d35400'
    },
    lore_pack_tactics: {
        minFloor: 2,
        title: "Mercenary Field Report",
        text: "Wolves don't fight alone. If you see one, three more are circling behind you. Goblins signal with a specific shriek — kill the shaman first or face endless reinforcements. Orcs rage when their kin fall.",
        color: '#27ae60'
    },
    lore_ranger_journal: {
        minFloor: 2,
        title: "Ranger's Last Entry",
        text: "Day 12: Ran out of arrows. The crossbow string snapped. Now I'm down to my dagger and a half-empty wand. If you read this, take my bow. It's blessed. Just... bring more ammunition than you think you need.",
        color: '#2ecc71'
    },
    lore_abyss_watcher: {
        minFloor: 8,
        title: "The Watcher's Oath",
        text: "We are the ones who watch the dark. Not to fight it — no mortal can. But to WARN. When the ground shakes and the air smells of brimstone, when the shadows move against the light... descend no further.",
        color: '#4a0080'
    },
    lore_cursed_ring: {
        minFloor: 3,
        title: "Cursed Ring Inscription",
        text: "To whomever finds this ring: DO NOT PUT IT ON. I did. Now I see things — the true faces of my companions, the worms crawling beneath their skin. The ring shows truth. Truth is poison.",
        color: '#9b59b6'
    },
    lore_dwarf_brew: {
        minFloor: 1,
        title: "Dwarven Brew Recipe",
        text: "Mushroom cap (dried) ×3, Troll fat (rendered) ×1, Fire essence ×1 drop. Ferment 3 months in an oak cask. WARNING: Non-dwarves who drink this have been known to breathe fire for six hours. We are NOT liable.",
        color: '#e67e22'
    },
    lore_shadow_cult: {
        minFloor: 5,
        title: "Shadow Cult Ledger",
        text: "Monthly tithe: 50 gold to the Veiled One. Sacrifices this cycle: 12 goblins, 3 orcs, 1 adventurer (female, level 7, decent gear — resell value 800g). The Sleeper demands more. Always more.",
        color: '#2c3e50'
    },
    lore_treasure_map: {
        minFloor: 3,
        title: "Faded Treasure Map",
        text: "From the great staircase, go south until you find the lava. Cross it — there's a hidden passage in the eastern wall. My Ring of Fire Resistance is buried there. I never made it back to retrieve it.",
        color: '#f1c40f'
    },
    lore_archlich_diary: {
        minFloor: 7,
        title: "Arch-Lich's Research Notes",
        text: "Experiment #247: Soul transference successful. The subject retained 83% of their former intelligence. Unacceptable. I require a vessel of higher quality. Perhaps the next adventurer who reaches Floor 8...",
        color: '#ff00ff'
    },

    // The long story, from the first shaft to the last floor
    lore_first_shaft: {
        minFloor: 1,
        title: "The Three Shafts",
        text: "Shaft One was dug for silver. Shaft Two was dug for gold. The guild books do not say what Shaft Three was dug for, only that the men who dug it asked to be paid in advance.",
        color: '#bdc3c7'
    },
    lore_well: {
        minFloor: 1,
        title: "Scratched Inside the Well",
        text: "'Drink once and be thankful. Drink twice and be sorry.' Below, in another hand: 'It is dry the second time.' And below that: 'It knows.'",
        color: '#3498db'
    },
    lore_inn_rules: {
        minFloor: 1,
        title: "Rules of the Prancing Pony",
        text: "1. No fighting. 2. No summoning. 3. Pay before you sleep: some of you do not come back, and we have a roof to mend. 4. If you hear knocking from the cellar, it is the pipes. We have no pipes.",
        color: '#f39c12'
    },
    lore_rat_exodus: {
        minFloor: 2,
        title: "The Rats Went First",
        text: "Nine days before the Great Collapse the rats left the mine by the front gate, in broad daylight, in a line. The foreman laughed and docked nobody's pay for it. We counted eleven hundred. We should have followed them.",
        color: '#7f8c8d'
    },
    lore_lantern_song: {
        minFloor: 2,
        title: "Lantern Song",
        text: "'Down goes the lantern, down goes the rope, / Down goes the miner with a pocket of hope. / Up comes the silver, up comes the ore, / Up comes the lantern. There's nobody more.'",
        color: '#f1c40f'
    },
    lore_butcher: {
        minFloor: 3,
        title: "The Cook's Ledger",
        text: "Week 9: flour gone. Week 11: mules gone. Week 14: the men are quarrelling, and there are fewer of them to feed. Week 15: they say the stew is good. Week 20: nobody left to say it. The caves are quiet. I still sharpen the knives.",
        color: '#c0392b'
    },
    lore_collapse_bell: {
        minFloor: 3,
        title: "The Collapse Bell",
        text: "The bell was to be rung if the lower halls were lost. It was rung for three hours. Then it was rung for three more by something that had only just learned how.",
        color: '#e67e22'
    },
    lore_crystal_dust: {
        minFloor: 4,
        title: "The Purple Crystal",
        text: "It hums because it is listening. Ground to dust it will wake a sleeping blade. The old altar in the town drinks it, and whatever has its teeth in you lets go. We never asked where the curses go afterwards.",
        color: '#bd93f9'
    },
    lore_blood_moon: {
        minFloor: 5,
        title: "Almanac, Torn Page",
        text: "When the moon is full it is sometimes red. On those nights three kinds of guests walk the deep floors who are not there on any other: the one who changes, the one who drinks, and the one who paints. Sleep at the inn until it passes.",
        color: '#e74c3c'
    },
    lore_crown_of_kings: {
        minFloor: 5,
        title: "What Became of the Crown",
        text: "A chain needs something to be fastened to. Eärendil took the Crown of Kings from his own head and hammered it into the rock below the tenth floor. He had been a king for thirty years, and said that it was the first time the thing had been useful.",
        color: '#f1c40f'
    },
    lore_veiled_one: {
        minFloor: 5,
        title: "Creed of the Shadow Cult",
        text: "'We do not kneel to the fire. The fire is a lid. We kneel to what it was set upon, that sleeps and has no name. When the lid is lifted, may we be remembered kindly by the one who forgets everything.'",
        color: '#8e44ad'
    },
    lore_golem_orders: {
        minFloor: 6,
        title: "Standing Orders, Iron Watch",
        text: "1. Guard the vault. 2. Admit nobody without the word. 3. The word is known to the Captain. 4. (scratched by a heavy iron finger, over and over) WHERE IS CAPTAIN",
        color: '#aab7b8'
    },
    lore_restless_dead: {
        minFloor: 6,
        title: "Why the Dead Walk",
        text: "They are not evil. They were promised that somebody would come for them. Lay them down gently if you can, and tell them that the shift is over.",
        color: '#ecf0f1'
    },
    lore_shadow_queen: {
        minFloor: 7,
        title: "The Court of Nobody",
        text: "Her Majesty receives on the seventh floor, in the cave behind the still water. Visitors will not see the throne, the guards or Her Majesty. Visitors will be seen.",
        color: '#8e44ad'
    },
    lore_maelor: {
        minFloor: 7,
        title: "Letter to the Physician",
        text: "Maelor, the fever took both of my girls while you were down there looking for a cure. Come home. There is nobody left to save, and nobody blames you. — (The letter has been read so many times that the folds have worn through.)",
        color: '#9b59b6'
    },
    lore_dragon_pact: {
        minFloor: 8,
        title: "The Pact of the Ninth Floor",
        text: "The king of dragons came to King Eärendil by night and said: 'Bind my kin, and leave me free, and I will tell you how to hold the fire.' The king agreed. Neither of them ever spoke of it. This was carved by the servant who held the lamp.",
        color: '#e67e22'
    },
    lore_king_letter: {
        minFloor: 8,
        title: "Eärendil's Last Letter",
        text: "To whoever finds the way down: I did not defeat it. I want that written somewhere. I made it stay, that is all, and I had to stay as well. If you are stronger than I was, finish it. If you are not, please check the chains.",
        color: '#3498db'
    },
    lore_mountain_name: {
        minFloor: 9,
        title: "The Name of the Mountain",
        text: "The dwarves never told outsiders what the mountain was called, since a name is a handle. The Binding Scroll has it. Say it to the thing that was born under the mountain, and for as long as you stand before it, it cannot make itself whole.",
        color: '#9b59b6'
    },
    lore_broken_links: {
        minFloor: 9,
        title: "Tally of the Chains",
        text: "Links of light at the binding: 999. In my grandfather's time: 611. In my father's: 240. This morning I counted 3. I have asked my son to take up another trade.",
        color: '#f39c12'
    },
    lore_beyond_gate: {
        minFloor: 11,
        title: "Beyond the Gate",
        text: "So it was true. The Balrog was never the prisoner. It was the lock. The one who came through first calls himself a lord, and he has set up his table right inside the door.",
        color: '#c0392b'
    },
    lore_last_map: {
        minFloor: 11,
        title: "The Last Map",
        text: "Floor 11 measured. Floor 12 measured. Floor 13 measured, and it was larger in the evening. I went back to check floor 11 and it is not the one I drew. If you want your hundred gold back, I will understand.",
        color: '#1abc9c'
    },
    lore_ysolde: {
        minFloor: 12,
        title: "The Warrior's Farewell",
        text: "Her name was Ysolde. The songs say nameless because the singer was drunk. I carried her pack to the twelfth floor, and I ran, and she did not. The sword Ringil is still down here. It shines, if you are not a coward. I never saw it shine.",
        color: '#85c1e9'
    },
    lore_wyrm_bed: {
        minFloor: 13,
        title: "Warm Stone",
        text: "The floor is warm. We thought it was a mercy and lay down on it to sleep. Hadrin put his ear to the rock and went pale. He says that it is breathing, about once in an hour. We are leaving now. It has been fifty minutes.",
        color: '#f39c12'
    },
    lore_void_worms: {
        minFloor: 14,
        title: "On the Bottom of the Abyss",
        text: "There was a bottom once. Masons laid it, and good ones. The worms ate the mortar, and then the stones, and then the place where the stones had been.",
        color: '#9b59b6'
    },
    lore_iron_crown: {
        minFloor: 15,
        title: "Three Empty Sockets",
        text: "The crown was made to hold three lights. It burned the hands of its maker for as long as he wore it, and still he would not take it off. One splinter of that light fell further than the crown did. Some say it is still falling.",
        color: '#95a5a6'
    },
    lore_titan: {
        minFloor: 16,
        title: "The One Who Holds",
        text: "He does not hate you. He was told to hold up the roof, and you are walking on it. If you must fight him on the eighteenth floor, be quick about it, and then run, and do not look up.",
        color: '#8e44ad'
    },
    lore_sleeper_truth: {
        minFloor: 17,
        title: "The Sleeper",
        text: "The cult was wrong about one thing. It does not forget us. We are what it is dreaming. The mines, the town, the well, the bread at the inn. That is why the Watchers never tried to wake it, and why somebody finally has to.",
        color: '#e74c3c'
    },
    lore_nameless: {
        minFloor: 19,
        title: "The Page Without a Name",
        text: "I knew what it was called. I wrote it here. I am looking at the place where I wrote it, and the ink is dry, and there is nothing there. Go down and end it, and if you can, remember that I was",
        color: '#ff5555'
    },

    // Told by the last enemy
    lore_epilogue: {
        title: "The Waking",
        text: "It opened its eyes, and for a moment everything was very quiet. Then somewhere far above a rooster crowed, and the baker lit his oven, and the town was still there. Perhaps it was somebody else's dream all along. Perhaps it is yours now.",
        color: '#f1c40f'
    }
};

// Stories for altars and scattered notes, from their floor (minFloor) down. The rest come from quests.
const RANDOM_LORE_POOL = Object.keys(LORE_FRAGMENTS).filter(id => LORE_FRAGMENTS[id].minFloor);
