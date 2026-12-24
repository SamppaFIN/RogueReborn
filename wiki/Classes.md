# 🗡️ Classes & Progression

Rogue Reborn offers three distinct classes with unique perk trees that scale automatically as you gain levels.

## ⚔️ The Warrior
An indomitable force in melee combat.
- **Starting Gear**: Sword, Shield, Potions of Minor Healing.
- **Core Perk (Lvl 1)**: **Combat Surge**
  - Trigger: *Every 5 monster kills*
  - Effect: Triggers a massive adrenaline rush granting **+2 ATK** for 20 turns (`⚡ SURGE` status in HUD).
- **Level 3 Perk**: **Toughened Armor**
  - Effect: Permanent **+1 DEF** increase.
- **Level 5 Perk**: **Weapon Mastery**
  - Effect: Permanent **+2 ATK** increase.

## 🔮 The Mage
A fragile but devastating force, wielding powerful offensive and utility magic.
- **Starting Gear**: Dagger, Mage Robes (grants base SpellBoost), Staff of Wizardry (15 charges), Scrolls.
- **Core Perk (Lvl 1)**: **Spell Mastery**
  - Trigger: *Passive*
  - Effect: All spell damage dealt via Wands and Scrolls scales up drastically. Spells gain `Floor × 2` extra damage.
- **Level 3 Perk**: **Arcane Vitality**
  - Effect: Permanent **+5 Max HP**, drastically aiding survivability.
- **Level 5 Perk**: **Archmage Focus**
  - Effect: Permanent **+3 SpellBoost** (Stacks with Mage Robes for massive magic damage).

## 🗡️ The Rogue
A swift, cunning combatant who strikes from the shadows.
- **Starting Gear**: Paired Daggers (double strike), Bow, Lockpicks (Dungeon Keys).
- **Core Perk (Lvl 1)**: **Backstab**
  - Trigger: *When attacking a sleeping monster, or while hidden (Vanish, Potion of Invisibility). A hit that does not kill gives you away.*
  - Effect: The first hit deals **2× Damage**. Stacks devastatingly well with Gelatinous Cubes or tight corners.
- **Level 3 Perk**: **Fleet Footed**
  - Effect: Permanent **+2 Speed** increase (allows outrunning most mid-game monsters).
- **Level 5 Perk**: **Shadow Assassin**
  - Effect: Permanent **+1 ATK** and **+1 DEF**.

---

## 🌳 Skill Tree
Open it with `K`, the sidebar button or the level-up window. Every level gives **1 skill point**, and quests give more. A point raises STR, INT or DEX, or buys a skill. Unspent points are kept.

| Class | Skill | Key | Level | Cost | Cooldown | Effect |
|---|---|---|---|---|---|---|
| Warrior | War Cry | `E` | 3 | 1 | 40 | Enemies within 3 tiles: -3 Speed, -2 ATK for 15 turns. The shout can wake sleepers |
| Warrior | Shield Wall | `C` | 5 | 2 | 60 | +6 DEF for 20 turns, but no walking. Use again to lower it |
| Warrior | Toughness | — | 2 | 1 | — | +15 Max HP |
| Warrior | Iron Skin | — | 4 | 1 | — | +2 DEF |
| Warrior | Berserker Rage | — | 6 | 2 | — | +5 ATK below 25% HP |
| Mage | Frost Armor | `E` | 3 | 1 | 50 | +4 DEF for 25 turns; melee attackers get -3 Speed for 10 turns |
| Mage | Arcane Blast | `C` | 5 | 2 | 50 | 3-tile piercing beam: ATK×2 + Level×2 |
| Mage | Mana Well | — | 2 | 1 | — | +20% damage from skills, spells, wands and scrolls |
| Mage | Quick Cast | — | 4 | 1 | — | Skill cooldowns 30% shorter |
| Mage | Arcane Shield | — | 6 | 2 | — | 15% chance to negate a monster attack |
| Rogue | Poison Blade | `E` | 3 | 1 | 45 | The next 5 melee hits poison: 3 damage on each of the enemy's next 5 turns |
| Rogue | Smoke Bomb | `C` | 5 | 2 | 50 | Hidden for 10 turns; enemies within 2 tiles are blinded |
| Rogue | Nimble | — | 2 | 1 | — | +3 Speed |
| Rogue | Treasure Sense | — | 4 | 1 | — | Gold found in the dungeon is doubled |
| Rogue | Assassinate | — | 6 | 2 | — | Backstab does 3× damage instead of 2× |

- Bosses are immune to being slowed, weakened and blinded, but not to Poison Blade.
- `Q` is the class skill: Cleave / Fireball / Shadow Dash. At level 5 the Warrior's becomes Berserk and the Rogue's Vanish.
- INT adds `(INT - 10) / 2` to the damage of all spells.

---

## 📈 Leveling & XP
- Experience is gained by killing monsters. XP scales with floor depth: `baseXP × (1 + floor × 0.2)`.
- Every level grants **+5 Max HP**, **+1 ATK**, fully heals the player, and increases XP threshold by 1.8×.
- Non-levelup kills heal **+2 HP** as a combat reward.
- Higher-tier monsters (Mind Flayers, Dragons, Beholders) yield exponentially more XP.
- *Beware*: **Mind Flayers** can permanently drain your accumulated XP with each strike!

## ⚡ Passive HP Regeneration
- While not poisoned, the player regenerates **1 HP every 15 turns**. Press `R` to rest until recovered.
- Healing, hunger, cooldowns and status effects only advance with turns: standing still costs nothing.
- The **Potion of Regeneration** grants a temporary boost: **+1 HP per tick for 30 ticks**.
- The **Amulet of Regeneration** triples passive healing (1 HP every 5 turns).
