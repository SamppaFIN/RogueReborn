# 🏘️ Town Mechanics

Floor 0 is your safe haven, the Town. In Rogue Reborn, the town is built in the **TomeNET style**, featuring distinct, solid buildings for each shop.

## 🏘️ Town Structure
Unlike the open-air stalls of most roguelikes, each shop in this town is a solid structure built of brick (`#`).
- **Doors**: Bump into the door to enter, or click it with the mouse to walk there. Hover over a door to see its name.

| Door | Building | Door | Building |
|---|---|---|---|
| `1` | Shop | `T` | Class Trainer * |
| `3` | Blacksmith (day only) | `C` | Cartographer * |
| `4` | Inn * | `M` | Mayor * |
| `5` | Alchemist * | `{` | Guildhall * |
| `6` | Wizard's Tower * | `[` | Persistent Stash |
| `7` | Gambler's Den (night only) | `A` | Relic Altar |
| `8` | Bank | `O` | Town Well |

\* gives quests. The main quest goes through the Mayor, the Wizard and the Class Trainer.

## 🏪 Core Services

### The Shop (`1`)
General-purpose item shop. Stock rotates based on floor progression. Sells weapons, armor, potions, scrolls, and wands. Prices are fixed from `ITEM_DB.cost`.

### The Innkeeper (`4`) — *The Prancing Pony*
Full heal and rest for **20g**. Fills your stomach and cures poison, confusion, blindness and slowness.

### The Blacksmith (`3`) — *The Forge*
Upgrade your equipped weapon or armor for gold and Scrap Metal, or repair all gear. Scrap Metal and Magic Components go into a pouch when you walk over them and take no room in the backpack.
- **Weapon upgrade**: Permanent +1 ATK (cost scales per upgrade level)
- **Armor upgrade**: Permanent +1 DEF (cost scales per upgrade level)
- ⚠️ **Closed at Night** — "The forge is quiet tonight."

### The Wizard's Tower (`6`)
Sells potions, scrolls and wands.

### The Bank (`8`) — *The Vault*
Deposit gold safely — it persists across deaths! 
- **Deposit 50g / Deposit All**
- **Withdraw 50g / Withdraw All**

---

## 🧪 Expansion Services

### The Alchemist (`5`)
Potions and transmutation:
- **Brew Shop**: Sells an assortment of potions (Minor Healing, Curing, Regeneration, etc.)
- **Transmute**: Combine **2 Minor Healing Potions** → **1 Greater Healing Potion** for 50g

### The Class Trainer (`T`)
Permanent stat increases for gold:
| Training | Effect | Cost |
|----------|--------|------|
| Vitality Training | +10 Max HP | 500g |
| Strength Training | +1 ATK | 1000g |
| Defense Training | +1 DEF | 1000g |

### The Cartographer (`C`)
A report on the next floor you have not seen, for **100g**: its three most dangerous monsters, its boss, and whether the floor is touched by fire, ice or poison. The report is always right, and you can read it again until you have been there.

### The Relic Altar (`A`)
Burns away curses with Magic Components (floor 4+ loot, sometimes in the Shop): **1** for ordinary gear, **3** for an artifact. Works on worn and carried items.
- Purified gear can be taken off again
- Ordinary gear also gets back the bonuses the curse had reversed. A Scroll of Remove Curse only lets you take it off

---

## 🏛️ Meta-Progression

### The Guildhall (`{`)
Records the **Top 10 run scores** across all lifetimes. Scores are calculated from floor reached, level, and gold collected. Data persists in `localStorage`.

### The Persistent Stash (`[`)
Store up to **5 items** safely across deaths:
- Items in the stash survive reincarnation
- Useful for banking powerful gear for future runs
- Data persists via `localStorage`

---

## 🎭 Dynamic NPCs

### Villagers
Wander the town randomly. Share rumors and gossip when bumped:
- *"Have you checked the well today?"*
- *"The Mayor is looking for someone brave."*
- *"Don't drink glowing potions."*

NPC Barks also trigger passively (0.5% per tick) when within 8 tiles of the player.

### Beggars (`p`)
Interact by bumping. Costs **5g**:
- **10% chance**: The beggar identifies a random unidentified item in your backpack for free!
- **90% chance**: Generic grateful response + dungeon lore tip

---

## 🎲 Dynamic Events

### The Town Well (`O`)
Drink once per visit (resets on town regeneration):
- **40% chance**: Heal +5 HP
- **40% chance**: +50 Energy
- **20% chance**: Poisoned! (+10 poison timer)

### The Gambler's Den (`7`)
Pay **50g** for a mystery box — a completely random item from the entire ITEM_DB.

### The Mayor's Bounty (`M`)
The Mayor posts a bounty for a specific monster type (Rat, Goblin, Kobold, Fire Hound, or Orc). You are paid **150g** at the kill, and a new bounty is posted after the next sunrise.

---

## 🌙 Day/Night Cycle
The town cycles between **Day** and **Night** every **500 turns**:
- **At Night**: Shop signs glow yellow (#f1c40f). The Blacksmith is closed and the Gambler's Den is open.
- **At Day**: All services available. Normal lighting.
- The cycle announcement: *"The sun rises/sets. It is now Day/Night."*
- Town regenerates (new NPC positions, well refills) on each cycle change.

## 🚪 Access
Return to Town from the dungeon via:
- **Scroll of Word of Recall** (1-second delay teleport)
- **Stairs Up** from Floor 1
- Word of Recall resets your depth to Floor 0
