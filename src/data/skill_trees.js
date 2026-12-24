/**
 * 🌸 Rogue Reborn — Skill Tree Definitions
 * Phase V: Per-class skill trees with 3 active + 3 passive skills each.
 * Player earns skill points from quests and leveling; the same points can raise STR, INT or DEX.
 * The numbers in `effect` are the ones the game uses (src/systems/skills.js, combat.js, effects.js).
 * `key` is the hotkey. Durations and cooldowns are in turns. Q cooldowns are in SKILL_COOLDOWNS.
 */

const SKILL_TREES = {
    Warrior: {
        name: 'Path of the Warrior',
        color: '#e74c3c',
        skills: [
            // Active Skills
            { id: 'cleave', name: 'Cleave', type: 'active', description: 'Hit all adjacent enemies for 80% ATK. From level 5 Q is Berserk instead: +10 ATK, +5 Speed, -5 DEF for 20 turns.', key: 'Q', level: 1, cost: 0, unlocked: true, upgrade: { level: 5, name: 'Berserk' },
              effect: { type: 'aoe_melee', range: 1, damageMult: 0.8 } },
            { id: 'war_cry', name: 'War Cry', type: 'active', description: 'Terrify enemies within 3 tiles: -3 Speed and -2 ATK for 15 turns. Bosses are immune, and the shout can wake sleepers.', key: 'E', icon: '📢', level: 3, cost: 1, cooldown: 40,
              effect: { type: 'debuff_aoe', range: 3, duration: 15 } },
            { id: 'shield_wall', name: 'Shield Wall', type: 'active', description: '+6 DEF for 20 turns, but you can only fight, not walk. Use again to lower the shield early.', key: 'C', icon: '🛡', level: 5, cost: 2, cooldown: 60,
              effect: { type: 'self_buff', defBonus: 6, duration: 20 } },

            // Passive Skills
            { id: 'toughness', name: 'Toughness', type: 'passive', description: '+15 Max HP permanently.', level: 2, cost: 1,
              effect: { type: 'stat_bonus', maxHp: 15 } },
            { id: 'iron_skin', name: 'Iron Skin', type: 'passive', description: '+2 DEF permanently.', level: 4, cost: 1,
              effect: { type: 'stat_bonus', def: 2 } },
            { id: 'berserker', name: 'Berserker Rage', type: 'passive', description: 'When below 25% HP, gain +5 ATK.', level: 6, cost: 2,
              effect: { type: 'conditional', condition: 'low_hp', threshold: 0.25, atkBonus: 5 } }
        ]
    },
    Mage: {
        name: 'Path of the Arcane',
        color: '#9b59b6',
        skills: [
            // Active Skills
            { id: 'fireball_skill', name: 'Fireball', type: 'active', description: 'Hurl a fireball: AoE 3×3 at target, ATK + Level×2 + 15 damage. Also burns you if you stand in it.', key: 'Q', level: 1, cost: 0, unlocked: true,
              effect: { type: 'projectile_aoe', range: 8, radius: 1 } },
            { id: 'frost_armor', name: 'Frost Armor', type: 'active', description: '+4 DEF for 25 turns. Enemies that hit you in melee get -3 Speed for 10 turns.', key: 'E', icon: '❄', level: 3, cost: 1, cooldown: 50,
              effect: { type: 'self_buff', defBonus: 4, duration: 25, slowDuration: 10 } },
            { id: 'arcane_blast', name: 'Arcane Blast', type: 'active', description: 'A beam 3 tiles long that pierces every enemy in it: ATK×2 + Level×2 damage.', key: 'C', icon: '✴', level: 5, cost: 2, cooldown: 50,
              effect: { type: 'line_aoe', range: 3, damageMult: 2.0 } },

            // Passive Skills
            { id: 'mana_well', name: 'Mana Well', type: 'passive', description: '+20% damage from all skills, spells, wands and scrolls.', level: 2, cost: 1,
              effect: { type: 'spell_boost', multiplier: 0.2 } },
            { id: 'quick_cast', name: 'Quick Cast', type: 'passive', description: 'Skill cooldowns are 30% shorter.', level: 4, cost: 1,
              effect: { type: 'cooldown_reduction', amount: 0.3 } },
            { id: 'arcane_shield', name: 'Arcane Shield', type: 'passive', description: '15% chance to negate a monster attack completely.', level: 6, cost: 2,
              effect: { type: 'damage_negation', chance: 0.15 } }
        ]
    },
    Rogue: {
        name: 'Path of Shadows',
        color: '#2ecc71',
        skills: [
            // Active Skills
            { id: 'dash_skill', name: 'Shadow Dash', type: 'active', description: 'Dash 3 tiles in a direction, piercing enemies for 150% ATK. From level 5 Q is Vanish instead: hidden for 15 turns.', key: 'Q', level: 1, cost: 0, unlocked: true, upgrade: { level: 5, name: 'Vanish' },
              effect: { type: 'dash', range: 3, damageMult: 1.5 } },
            { id: 'poison_blade', name: 'Poison Blade', type: 'active', description: 'Coat your weapon in venom: your next 5 melee hits within 30 turns poison the enemy for 3 damage on each of its next 5 turns.', key: 'E', icon: '☠', level: 3, cost: 1, cooldown: 45,
              effect: { type: 'self_buff', poisonAttacks: 5, poisonDamage: 3, poisonTurns: 5, duration: 30 } },
            { id: 'smoke_bomb', name: 'Smoke Bomb', type: 'active', description: 'Hide in smoke for 10 turns, or until your attack gives you away. Enemies within 2 tiles are blinded.', key: 'C', icon: '💨', level: 5, cost: 2, cooldown: 50,
              effect: { type: 'stealth', duration: 10, radius: 2, blindDuration: 3 } },

            // Passive Skills
            { id: 'nimble', name: 'Nimble', type: 'passive', description: '+3 Speed permanently.', level: 2, cost: 1,
              effect: { type: 'stat_bonus', speed: 3 } },
            { id: 'treasure_sense', name: 'Treasure Sense', type: 'passive', description: 'Gold found in the dungeon is doubled.', level: 4, cost: 1,
              effect: { type: 'gold_mult', multiplier: 2.0 } },
            { id: 'assassinate', name: 'Assassinate', type: 'passive', description: 'Backstab damage increased to 3× (from 2×).', level: 6, cost: 2,
              effect: { type: 'backstab_mult', multiplier: 3.0 } }
        ]
    }
};
