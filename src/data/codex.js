/**
 * Rogue Reborn — Codex
 * A short story for every monster (Bestiary) and every item (Lore button). Artifacts carry their
 * own `lore` in ITEM_DB. Hints in these texts are true: change them when the rules change.
 */

const MONSTER_LORE = {
    // The upper halls
    'Rat': "They were the first to leave the mines before the Great Collapse. They were also the first to come back.",
    'Goblin': "Squatters in the old miners' quarters. Brave in the dark, brave in a crowd, and gone at the first drop of their own blood.",
    'Kobold': "They sweep the tunnels, trim the lamps and set the traps, for a master none of them has ever seen.",
    'Fire Hound': "Bred to light the forges of the deep cities. No one is left to call them off, and they have never hunted alone.",
    'Giant Spider': "The silk is worth a month's wages. The web is there to give you time to think about that.",
    'Giant Rat': "What becomes of a rat that drinks from the wrong spring for three hundred years. The rest of the nest is close behind.",
    'Skeleton': "Still wearing the brass tag of the Miners' Guild. The shift never ended.",
    'Zombie': "It does not hurry. Leave it half dead and it will be whole again when it catches up.",
    'Goblin Shaman': "He knows one real spell, and it closes wounds. The others follow him for that alone. Silence him first.",
    'Goblin Archer': "Paid by the arrow, not by the hit.",
    'Skeleton Bowman': "The last watch of the lower gate. Its orders were to let nobody pass, in either direction.",
    'Mimic': "It learned what we want by watching us reach for it. It is always a little too shiny.",
    'Rust Monster': "Harmless to flesh, ruin to armor. Old miners hung a horseshoe on a string and led them away.",
    'Blink Dog': "Hurt it, and it is somewhere else. The pups are born in one room and weaned in another.",

    // The middle depths
    'Orc': "Every orc knows the names of its dead. Kill enough of them and they will know yours.",
    'Orc Warpriest': "He paints the names of the fallen on his shield, and calls the living back from joining them.",
    'Gelatinous Cube': "The cleanest corridor in the dungeon is the one to avoid. You see it when you can touch it, and by then it can touch you.",
    'Shadow Assassin': "A blade of the Shadow Cult. It has been standing there since before you came in.",
    'Phase Spider': "It spins its web between this moment and the next, and steps out where you are not looking.",
    'Lurker': "Miners tapped the ceiling with a pole before they entered a room. This is why.",
    'Dark Channeler': "Weak hands, a weak voice, and a door in his mind that he leaves open for others to draw strength from.",
    'Dark Mage': "Expelled from the Tower for asking what lies under the Balrog. He found somebody who would answer.",
    'Dark Elf': "They stayed below when their kin went up to the light, and learned to wait very still.",
    'Frost Wolf': "They followed the cold air down when the mines opened. When one is wounded it howls, and the howl is always answered.",
    'Iron Golem': "Its last order was 'guard this until we return'. It is slow, it is patient, and nobody has returned.",
    'Wraith': "A name with nothing left inside it. It takes a little of your strength each time, hoping to remember what that was like.",
    'Vampire': "It does not want your blood. It wants the years you had left.",
    'Wyvern': "The knights are three centuries gone. The saddle marks are still on its back, and it remembers who put them there.",
    'Gargoyle': "Carved to frighten thieves from the king's treasury. The king is dead, the treasury is empty, and it is still working.",
    'Skeletal Knight': "He swore to follow Eärendil into the dark. Nobody told him the king had stopped walking.",
    'Phantom': "You will feel the draft first.",
    'Fire Elemental': "A spark that fell from the Balrog's chains and found something to burn.",
    'Ice Elemental': "Where the chains of light run through the rock, the rock grows cold enough to stand up.",

    // The dark below
    'Cave Troll': "Cut it, and count to ten, and look again. Do not stop to rest while it still stands.",
    'Necromancer': "A gravedigger's son who missed his friends. He is never without company now.",
    'Beholder': "Eleven eyes, and no two agree on what you are. Each one tries to settle the matter in its own way.",
    'Mind Flayer': "It leaves the body and takes the lessons. Veterans have walked home from one unable to hold a sword.",
    'Dragon': "A sentinel, not a king. The chain on the Balrog is fastened to its heart as well.",
    'Frost Dragon': "It was asked to keep the chains cold. It has never been thanked.",

    // Those with a name
    'The Butcher': "The mining camp starved in its third winter under the rock. He was the cook. He has kept the caves of the third floor ever since.",
    'Hydra': "The guild lost forty men before somebody noticed that the heads grow back while you count them.",
    'Shadow Queen': "She gave up her shadow for a throne on the seventh floor, then her face, then her name. The throne is a stone in a cave.",
    'Arch-Lich': "Maelor was the town's physician, and swore that nobody would die on his watch. On the eighth floor he is keeping that oath.",
    'Dragon King': "He sold his kin into the chains to be spared them himself. He is the only free dragon left, and he never leaves the ninth floor for shame.",
    'Balrog': "It built the deep cities before it burned them. Its wounds close as fast as they are made, unless you know the word that holds them open.",
    'Demon Lord': "He waited at the Gate for a thousand years with his hand on the latch. You opened it for him.",
    'Vault Guardian': "It was poured, not born. The vault door was hung after it was put inside.",
    'Vault Overseer': "It counts the treasure every hour. The count has not been wrong yet. It would like to keep it that way.",
    'Champion Orc': "He carries forty names on his shield, and has space for one more.",
    'Cave Champion': "The trolls settle their disputes in a pit. This one settled all of them.",

    // Under the red moon
    'Blood-Crazed Lycanthrope': "Every other night of the year he bakes the bread at the inn.",
    'Lunar Vampire': "When the moon turns red it owes nothing to the sun, the grave or the law of invitation.",
    'Blood Cultist': "They paint the moon before it rises. So far they have always been right about the color.",

    // The Abyss
    'Void Stalker': "It is not hidden in the dark. It is a place where the dark is missing.",
    'Chaos Spawn': "Something down here is still trying to remember what living things looked like.",
    'Void Worm': "They eat the space between the stones. That is why the Abyss has no bottom.",
    'Soul Devourer': "The voices you hear inside it are not echoes.",
    'Dread Lich': "Maelor's teachers. He never learned where they had gone.",
    'Ancient Wyrm': "Older than the Balrog, older than the mountain. The rock of the thirteenth floor is warm because she sleeps on it.",
    'Elder Dragon': "It remembers the sky, and holds it against you.",
    'Abyssal Titan': "He was set under the world to hold it up. He is tired.",
    'The Nameless One': "Whoever named it was forgotten, and so was the name. It sleeps on the twentieth floor, and everything above it is what it dreams."
};

const ITEM_LORE = {
    // Potions
    'Potion of Minor Healing': "Willow bark, honey and good intentions. The alchemist sells more of these than of everything else together.",
    'Potion of Curing': "The recipe was found in a plague house, next to the only empty bed.",
    'Potion of Greater Healing': "Two small mercies boiled down into one large one.",
    'Potion of Full Healing': "It mends everything. You will taste copper until the next full moon.",
    'Potion of Restore Life': "Three have ever been brewed. Two were drunk by kings, and one was hidden by somebody who knew them.",
    'Potion of Poison': "Labeled 'vintage' by somebody with a sense of humor.",
    'Potion of Slowness': "Snail, resin, and a clock that was stopped on purpose.",
    'Potion of Experience': "The memories of an adventurer who did not need them any more. You will remember a scar you do not have.",
    'Potion of Confusion': "Left, right, up and down in equal parts. Shaken.",
    'Potion of Blindness': "Brewed for a queen who was tired of what she saw.",
    'Potion of Regeneration': "Troll blood, strained twice. Strain it only once and you may grow a tail.",
    'Potion of Paralysis': "Surgeons swear by it. Their patients cannot.",
    'Potion of Berserk Fury': "Orcs drink it before a battle. Their enemies drink something stronger afterwards.",
    'Potion of Shadow': "Pressed from the shade of a gallows tree at noon, when there is very little of it.",
    'Potion of Antidote': "Chalk, charcoal and a spider's regret.",
    'Potion of Mana': "Bottled in the hour before a thunderstorm. It hums if you hold it to your ear.",
    'Potion of Fortitude': "Dwarves give it to their children. That explains the dwarves.",
    'Potion of Frost Resistance': "Tastes of a hearth with the door shut and snow outside.",
    'Potion of Strength': "There is an ox in this bottle, in every way that matters.",
    'Potion of Dexterity': "Cat, quicksilver, and a tightrope cut into very small pieces.",
    'Potion of Intellect': "You will suddenly understand what the label was trying to tell you.",
    'Potion of Speed': "Do not drink it sitting down.",
    'Potion of Invisibility': "The bottle is easy to find. The potion inside it took the alchemist a week.",
    'Potion of Heroism': "Strong ale and an old song. Nobody has found any other ingredient, but it works.",
    'Potion of Cure Poison': "The town healer's own mixture. She keeps one in her apron and has never said why.",

    // Tools and materials
    'Standard Repair Kit': "Wire, leather, grease and a hammer. Half of all heroes owe their lives to a rivet.",
    'Artisan Repair Kit': "The dwarf who packed it left a note: 'If you can read this, stop hitting golems with the edge.'",
    'Scrap Metal': "A buckle, half a blade, the rim of a shield. The blacksmith can make it into something again.",
    'Magic Component': "Dust of the purple crystal the miners found. The blade that drinks it wakes, and the altar in town takes it in payment for a curse.",
    'Fire Orb': "A coal from the first forge. It has been waiting to be put into something.",
    'Ice Orb': "A drop of the lake under the mountain. It never melted, it only became polite.",
    'Dungeon Key': "Cut for a door that somebody very much wanted to keep shut.",
    'Scattered Note': "Damp paper, a hurried hand, no signature. There is always one more of them.",

    // Scrolls
    'Scroll of Confusion': "The sentences end where they began.",
    'Word of Recall': "One word, and it is the name of the place you miss most. That is why it always leads to town.",
    'Scroll of Identify': "It asks the thing what it is. Things are not used to being asked, and answer truthfully.",
    'Scroll of Remove Curse': "It breaks the lock, but does not mend what the curse has bent. The altar in town does both.",
    'Scroll of Summon Monster': "An invitation. Nobody has thought of writing the one that sends them home.",
    'Scroll of Fireball': "The ink is still warm. Read it at arm's length.",
    'Scroll of Frost Nova': "Written in winter, with a finger, on a window.",
    'Scroll of Enchant Weapon': "It flatters the blade until the blade believes it.",
    'Scroll of Enchant Armor': "A lullaby for steel: nothing will hurt you, nothing will hurt you.",
    'Scroll of Teleportation': "The destination was left blank. The scroll considers this a feature.",
    'Scroll of Mass Confusion': "Read aloud once at a council of kings. The war lasted nine years.",
    'Scroll of Holy Sanctuary': "Copied from the lintel of a chapel that was still standing when the city was not.",
    'Scroll of Earthquake': "It tells the stone what the miners did to it.",
    'Scroll of Magic Mapping': "The Cartographer sells the ink. The dungeon does the drawing.",
    'Scroll of Acquirement': "Make a wish, but let the scroll choose. It has better taste.",
    'Scroll of Phase Door': "A door with nothing on either side of it.",
    'Scroll of Trap Detection': "Dictated by a man with one foot, who had learned a great deal from the other.",
    'Scroll of Light': "A page torn from a summer morning.",
    'Scroll of Darkness': "It was a perfectly good scroll of light until somebody read it backwards.",
    'Scroll of Reveal': "What hides does so by not being looked at. This looks.",
    'Scroll of Rune of Protection': "Draw the circle, step inside, breathe out.",
    'Scroll of Fear': "Everybody sees something different written on it. Monsters can read it too.",
    'Scroll of Bless': "A small prayer in a very large hand.",

    // Food
    'Ration of Food': "Hard bread, harder cheese. More expeditions were ended by its absence than by dragons.",
    'Elven Waybread': "One bite fills a grown man. Two bites fill a grown man with regret.",
    'Elvish Berries': "They grow only where somebody has been happy. There are fewer every year.",

    // Wands
    'Wand of Magic Missile': "The first wand every apprentice is given, and the last one most of them ever need.",
    'Wand of Frost Bolts': "Hold it by the wooden end. There is a reason that there is a wooden end.",
    'Wand of Lightning Bolts': "Cut from an oak that was struck twice and stayed standing.",
    'Wand of Slow': "It does not slow you. It only makes time wade through mud on its way to you.",
    'Wand of Haste': "Hummingbird bone. It trembles even when it is empty.",
    'Wand of Teleportation': "Its maker is believed to be alive, somewhere.",
    'Wand of Drain Life': "A leech with manners.",
    'Wand of Fire Bolts': "Confiscated from three schools.",
    'Staff of Wizardry': "The Tower gives one to each master. The masters have been going missing for a while.",
    'Wand of Polymorph': "It used to be a flute.",
    'Wand of Disintegrate': "There was a matching box for it.",
    'Wand of Chain Lightning': "It cannot stand to see a friend left out.",
    'Wand of Stone to Mud': "The guild banned it after somebody used it on a supporting wall. It was a good wall.",
    'Wand of Fire': "Charred at one end by use and at the other by a mistake.",
    'Wand of Frost': "Snow falls inside the handle, if you look closely.",
    'Wand of Lightning': "Your hair knows before you do.",
    'Wand of Destruction': "The instructions are one word long.",

    // Headgear
    'Leather Cap': "It has stopped one arrow. You can see where.",
    'Iron Helm': "Guild issue. The name scratched inside has been crossed out four times.",
    'Mithril Crown': "Made for a prince who never came back to be measured for it.",
    'Helm of Telepathy': "You hear every mind on the floor. None of them is thinking about anything but you.",
    'Helm of Brilliance': "It thinks half a second ahead of you, and tries not to sound smug.",
    'Sun-Crested Helm': "Worn by the last order to carry daylight into the mines. The crest still turns toward dawn.",

    // Rings and amulets
    'Ring of Fire Resist': "It was buried beyond a river of lava by somebody who did not make it back across.",
    'Ring of Protection': "Plain, heavy and dependable. Mothers buy them.",
    'Ring of Burden': "Every wearer has added a sorrow to it. Nobody has ever managed to take one out.",
    'Ring of Speed': "It ticks a little faster than your heart, until your heart gives in and follows.",
    'Ring of Power': "It has never belonged to anyone who was satisfied with it.",
    'Ring of Evasion': "It slipped off the finger of the hangman's last customer. So did he.",
    'Ring of Poison Resist': "The king's taster wore it for thirty years and died of a cold.",
    'Ring of Ice Resist': "Warm as a hand held on the way home.",
    'Ring of Earth Resist': "A miner's ring. Darts from the walls and holes in the floor do its wearer no harm.",
    'Ring of Wind Resist': "Forged for a sailor who took a job underground to be safe. Arrows still drift off course around it.",
    'Ring of Drain Resist': "The dead reach for you and find that the door is shut.",
    'Ring of Paralysis Resist': "It pinches. That is how it works.",
    'Amulet of Regeneration': "A troll's tooth in a silver setting. The tooth is still growing.",
    'Amulet of Strength': "The chain is far thicker than it needs to be. It has a point to make.",
    'Amulet of Thorns': "A wild rose, cast in iron by somebody who had been hurt.",
    'Amulet of Clarity': "Hold it, and the room holds still.",
    'Amulet of the Ancients': "The builders of the deep cities forgot nothing. The amulet passes the habit on.",
    'Amulet of Warding': "A tiny door on a chain. Knock twice before a fight.",

    // Weapons
    'Dagger': "It has cut more bread than throats, and is good at both.",
    'Short Sword': "Issued to town guards, who are issued very little else.",
    'Longsword': "Someone sharpened it every evening for forty years. The last edge is still on it.",
    'Battle Axe': "An honest tool with a dishonest history.",
    'Frost Blade': "Quenched in the lake under the mountain. The lake kept the smith.",
    'Vorpal Sword': "It goes snicker-snack. Nobody who has heard it from the other side has been able to confirm this.",
    'Spear': "The oldest argument in the world, with a point.",
    'Halberd': "An axe, a spear and a hook. The gatekeepers could not agree, so they made all three.",
    'Paired Daggers': "Twins. They do not like to be parted, and neither will your enemy.",
    'Leather Whip': "Left behind by an archaeologist in a hurry.",
    'War Hammer': "Good against armor. Better against the man who trusted his armor.",
    'Scimitar': "It came north with a spice caravan. The caravan did not.",
    'Trident': "A fisherman's tool, brought down here by a man who had heard about the lake.",
    'Flamberge': "The blade ripples like a flame, so that the wound will not close like a cut.",
    'Frostmourne': "Whomsoever takes up this blade shall find that it was always waiting for them.",

    // Bows and ammunition
    'Short Bow': "Made for hunting rabbits, by somebody who had met very large rabbits.",
    'Long Bow': "Yew, waxed string, and a shoulder that will ache tomorrow.",
    'Heavy Crossbow': "It takes a while to load. It takes no time at all to regret standing in front of it.",
    'Composite Bow': "Horn, wood and sinew, glued together by a people who lived on horseback.",
    'Throwing Knives': "The knife thrower retired rich. His assistant retired first.",
    'Bundle of Arrows': "The ranger wrote it on the wall: bring more than you think you need.",
    'Crossbow Bolts': "Short, blunt and to the point, like the people who use them.",
    'Silver Arrows': "The silver of Shaft One, before the guild dug for other things.",
    'Explosive Bolts': "The fletcher works alone now, in a hut far outside the town.",

    // Armor and shields
    'Leather Armor': "It smells of the last owner. He is said to have been a careful man.",
    'Chain Mail': "Eleven thousand rings. One of them is the wrong one, but nobody has found it yet.",
    'Plate Mail': "Whoever wore it fell into a river. The armor is fine.",
    'Mithril Plate': "As light as a promise, and a good deal more reliable.",
    'Mage Robes': "The Tower's own cut, with twelve pockets. The thirteenth is there if you do not look for it.",
    'Dragonscale Mail': "The dragon shed it. Nobody has ever admitted to asking how the edges were burned.",
    'Adamantine Plate': "They could not cut it, so they built the suit around the metal as it was found.",
    'Elven Cloak': "It is not green, or gray, or brown. It is whatever is behind you.",
    'Sun-Mail': "Links of pale gold. In the deepest dark they remember noon.",
    'Sun-Shield': "The order carried it face down until the moment it was needed.",
    'Wooden Shield': "Half of it is a barrel lid. The other half is hope.",
    'Iron Shield': "Every dent has been hammered out, and every one is still remembered.",
    'Mithril Shield': "It rings like a bell when struck, and the whole mountain listens.",
    'Tower Shield': "Less a shield than a door you carry with you."
};

/** The value whose key is the longest one contained in the name: prefixes and suffixes only add to names. */
function findByName(table, name) {
    const key = Object.keys(table).filter(k => name.includes(k)).sort((a, b) => b.length - a.length)[0];
    return key ? table[key] : null;
}

function getItemLore(item) {
    return item.lore || findByName(ITEM_LORE, item.name);
}
