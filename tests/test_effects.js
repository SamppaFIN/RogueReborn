/**
 * Rogue Reborn — Hunger, Rest and Status Effect Tests
 */

// An open, monster-free 30x30 room on floor 3 with the player in the middle
function arena(className = 'Warrior') {
    const game = loadGame();
    game.run(`startGame('${className}'); currentFloor = 3; entities = [player]; items = []; window.floorHazard = null;
        for (let x = 0; x < MAP_WIDTH; x++) for (let y = 0; y < MAP_HEIGHT; y++) {
            const open = x > 5 && x < 35 && y > 5 && y < 35;
            map[x][y] = { type: open ? 'floor' : 'wall', char: open ? CHARS.FLOOR : CHARS.WALL, visible: false, explored: false };
        }
        player.x = 20; player.y = 20; player.energy = ENERGY_THRESHOLD; computeFOV();`);
    return game;
}

function addMonster(game, name, x, y, props = '{}') {
    game.run(`{ const t = getEnemyTemplate('${name}');
        const e = new Entity(${x}, ${y}, t.char, t.color, t.name, t.hp, t.atk, t.def, t.speed);
        entities.push(Object.assign(e, { ...t, color: t.color }, { x: ${x}, y: ${y}, maxHp: t.hp, energy: 0 }, ${props})); }`);
}

function useItemNamed(game, name) {
    game.run(`player.inventory.push({ ...ITEM_DB.find(i => i.name === ${JSON.stringify(name)}) }); useItem(player.inventory.length - 1);`);
}

function equip(game, name) {
    game.run(`{ const i = { ...ITEM_DB.find(i => i.name === ${JSON.stringify(name)}) }; player.inventory.push(i); useItem(player.inventory.length - 1); }`);
}

// Spend a turn in place, then let the monsters and timers run until the player can act again
function waitTurns(game, turns) {
    game.run(`for (let i = 0; i < ${turns} && gameState === 'PLAYING'; i++) {
        player.energy -= ENERGY_THRESHOLD;
        while (player.energy < ENERGY_THRESHOLD && gameState === 'PLAYING') {
            player.lastAttackedBy = null; // no automatic retaliation, which would spend the turn
            runLogicalTick();
        }
    }`);
}

describe('Hunger', () => {
    it('one turn uses one unit of food', () => {
        const game = arena();
        const before = game.get('player.food');
        waitTurns(game, 100);
        assertEqual(game.get('player.food'), before - 100);
    });

    it('starvation hurts but does not kill, and eating stops it', () => {
        const game = arena();
        game.run('player.food = 3;');
        waitTurns(game, 60);
        assertEqual(game.get('player.hp'), 1);
        useItemNamed(game, 'Ration of Food');
        waitTurns(game, 40);
        assertGreater(game.get('player.hp'), 1);
    });

    it('autoplay eats in town too', () => {
        const game = loadGame();
        game.run(`startGame('Rogue'); player.food = 100; toggleAutoPlay(true); runLogicalTick(); runLogicalTick(); runLogicalTick(); runLogicalTick();`);
        assertGreater(game.get('player.food'), 1500);
    });

    it('the dungeon contains food', () => {
        const game = arena();
        game.run('for (let i = 0; i < 2000; i++) spawnRandomItemAt(20, 20);');
        const share = game.get("items.filter(i => i.type === 'food').length / items.length");
        assert(share > 0.07 && share < 0.16, `Food share ${share}`);
    });
});

describe('Resting', () => {
    it('heals at the normal rate and costs food', () => {
        const game = arena();
        game.run('player.hp = 20; startResting(); for (let i = 0; i < 500 && isResting; i++) runLogicalTick();');
        assertEqual(game.get('[player.hp, isResting]').join(), '40,false');
        const eaten = 3000 - game.get('player.food');
        assert(eaten >= 285 && eaten <= 300, `20 HP should take about 300 turns, took ${eaten}`);
    });

    it('is refused or interrupted when a monster is in sight', () => {
        const game = arena();
        game.run('player.hp = 20;');
        addMonster(game, 'Rat', 25, 20, '{ sleeping: true }');
        game.run('startResting();');
        assertEqual(game.get('isResting'), false);

        game.run('entities = [player]; startResting(); runLogicalTick();');
        assertEqual(game.get('isResting'), true);
        addMonster(game, 'Rat', 25, 20);
        game.run('for (let i = 0; i < 3; i++) runLogicalTick();');
        assertEqual(game.get('isResting'), false);
    });

    it('stops before the player starves', () => {
        const game = arena();
        game.run('player.hp = 1; player.food = 520; startResting(); for (let i = 0; i < 500 && isResting; i++) runLogicalTick();');
        assertEqual(game.get('player.food'), 500);
    });
});

describe('Player status effects', () => {
    it('paralysis costs exactly the given number of turns', () => {
        const game = arena();
        game.run('paralyzePlayer(4); globalThis.acted = false; player.energy = ENERGY_THRESHOLD;');
        game.run("attemptAction(player, { type: 'move', dx: 1, dy: 0 }); useItem(0); useClassSkill();");
        assertEqual(game.get('[player.x, player.energy, player.skillCooldown || 0]').join(), '20,100,0');
        const beats = game.get(`(() => { let n = 0; while (player.paralyzedTimer > 0) { runLogicalTick(); n++; } return n; })()`);
        const turn = 100 / game.get('getEffectiveSpeed()');
        assert(Math.abs(beats - 3 * turn) <= turn, `4 turns took ${beats} heartbeats, one turn is ${turn}`);
        game.run("player.energy = 100; attemptAction(player, { type: 'move', dx: 1, dy: 0 });");
        assertEqual(game.get('player.x'), 21);
    });

    it('paralysis cannot be chained and the ring prevents it', () => {
        const game = arena();
        assertEqual(game.get('[paralyzePlayer(2), paralyzePlayer(9), player.paralyzedTimer]').join(), 'true,false,2');
        game.run('while (player.paralyzedTimer > 0) runLogicalTick();');
        assertEqual(game.get('paralyzePlayer(2)'), false, 'No new paralysis right after the old one');
        waitTurns(game, 6);
        equip(game, 'Ring of Paralysis Resist');
        assertEqual(game.get('paralyzePlayer(2)'), false);
        game.run('player.equipment.ring = null;');
        assertEqual(game.get('paralyzePlayer(2)'), true);
    });

    it('confusion sends about half of the steps astray', () => {
        const game = arena();
        const straight = game.get(`(() => { let n = 0; for (let i = 0; i < 2000; i++) {
            player.x = 20; player.y = 20; player.confusedTimer = 8; attemptAction(player, { type: 'move', dx: 1, dy: 0 });
            if (player.x === 21 && player.y === 20) n++; } return n; })()`);
        assert(straight > 1000 && straight < 1250, `${straight} of 2000 steps went straight`);
        equip(game, 'Amulet of Clarity');
        game.run('player.confusedTimer = 0;');
        assertEqual(game.get('confusePlayer(8)'), false);
    });

    it('Rune of Protection absorbs 15 damage', () => {
        const game = arena();
        useItemNamed(game, 'Scroll of Rune of Protection');
        addMonster(game, 'Orc', 21, 20, '{ atk: 14 }');
        const result = game.get(`(() => { let absorbed = 0; const hp = player.hp;
            for (let i = 0; i < 40; i++) { const r = player.runeProtectAmount; combat(entities[1], player); absorbed += r - player.runeProtectAmount;
                if (player.hp < hp) break; } return [absorbed, player.runeProtectTimer]; })()`);
        assertEqual(result.join(), '15,0');
    });

    it('Warrior gets Combat Surge on every fifth kill', () => {
        const game = arena();
        const atk = game.get('getEffectiveAtk()');
        for (let i = 1; i <= 5; i++) {
            assertEqual(game.get('player.combatSurgeTimer'), 0);
            addMonster(game, 'Rat', 21, 20, '{ baseXP: 1 }');
            game.run('{ const e = entities[entities.length - 1]; e.hp = 0; handleMonsterDeath(e); }');
        }
        assertEqual(game.get('player.combatSurgeTimer'), 20);
        assertEqual(game.get('getEffectiveAtk()'), atk + 2);
    });

    it('Scroll of Light widens the view until it runs out', () => {
        const game = arena();
        const seen = () => game.get('(() => { computeFOV(); return map.flat().filter(t => t.visible).length; })()');
        const before = seen();
        useItemNamed(game, 'Scroll of Light');
        assertGreater(seen(), before * 1.5);
        waitTurns(game, 51);
        assertEqual(seen(), before);
    });
});

describe('Invisibility and Backstab', () => {
    it('monsters lose an invisible player', () => {
        const game = arena();
        addMonster(game, 'Goblin Archer', 25, 20, '{ sleeping: false }');
        addMonster(game, 'Orc', 26, 21, '{ sleeping: false }');
        useItemNamed(game, 'Potion of Invisibility');
        const hp = game.get('player.hp');
        waitTurns(game, 18);
        assertEqual(game.get('player.hp'), hp);
        assertEqual(game.get('entities[2].x'), 26, 'The orc should not approach');
        game.run('player.invisibleTimer = 0; player.hp = player.maxHp = 500;');
        waitTurns(game, 18);
        assert(game.get('entities[2].x') < 26, 'The orc should approach a visible player');
    });

    it('a melee hit reveals the player, and Rogues do double damage from hiding', () => {
        const damage = hidden => {
            const game = arena('Rogue');
            addMonster(game, 'Orc', 21, 20, '{ hp: 100000, def: 0, sleeping: false }');
            return game.get(`(() => { for (let i = 0; i < 3000; i++) { player.vanishTimer = ${hidden ? 15 : 0}; combat(player, entities[1]);
                if (player.vanishTimer > 0) throw new Error('Still hidden after a hit'); } return 100000 - entities[1].hp; })()`);
        };
        // Paired daggers: only the first of the two strikes is a backstab
        const ratio = damage(true) / damage(false);
        assert(ratio > 1.4 && ratio < 2.1, `Damage ratio ${ratio}`);
    });
});

describe('Monster status effects', () => {
    const distance = 'Math.max(Math.abs(entities[1].x - player.x), Math.abs(entities[1].y - player.y))';

    it('Scroll of Fear makes monsters run', () => {
        const game = arena();
        addMonster(game, 'Orc', 22, 20, '{ sleeping: false }');
        useItemNamed(game, 'Scroll of Fear');
        waitTurns(game, 10);
        assertGreater(game.get(distance), 3);
        assertEqual(game.get('player.hp'), 40);
    });

    it('Holy Sanctuary keeps monsters away from the player', () => {
        const game = arena();
        addMonster(game, 'Orc', 21, 20, '{ sleeping: false }');
        useItemNamed(game, 'Scroll of Holy Sanctuary');
        waitTurns(game, 9);
        assertEqual(game.get('player.hp'), 40);
        assertGreater(game.get(distance), 1);
    });

    it('frozen, blinded and confused monsters do not get to a distant player', () => {
        for (const timer of ['paralyzedTimer', 'blindTimer', 'confusedTimer']) {
            const game = arena();
            game.run('player.hp = player.maxHp = 5000;');
            for (let y = 10; y < 30; y++) addMonster(game, 'Orc', 26, y, `{ sleeping: false, ${timer}: 99 }`);
            waitTurns(game, 25);
            const adjacent = game.get(`entities.filter(e => !e.isPlayer && Math.abs(e.x - player.x) <= 1 && Math.abs(e.y - player.y) <= 1).length`);
            assert(adjacent <= 2, `${timer}: ${adjacent} of 20 orcs reached the player`);
        }
    });

    it('bosses are immune', () => {
        const game = arena();
        addMonster(game, 'Balrog', 21, 20);
        for (const s of ['Scroll of Fear', 'Scroll of Darkness', 'Scroll of Confusion', 'Scroll of Mass Confusion']) useItemNamed(game, s);
        assertEqual(game.get("['fearTimer', 'blindTimer', 'confusedTimer'].filter(t => entities[1][t] > 0).length"), 0);
    });

    it('poison wears a monster down', () => {
        const game = arena();
        addMonster(game, 'Orc', 30, 30, '{ sleeping: true, hp: 5, poisonTimer: 20 }');
        waitTurns(game, 30);
        assert(game.get('entities[1].hp') <= 0);
    });
});

describe('Large monsters and shared tiles', () => {
    it('the 2x2 Balrog reaches and hits the player from every side', () => {
        for (const [x, y] of [[28, 20], [12, 20], [20, 28], [20, 12], [25, 25], [15, 15], [25, 15], [15, 25]]) {
            const game = arena();
            game.run(`player.x = ${x}; player.y = ${y}; player.hp = player.maxHp = 9999; computeFOV();`);
            addMonster(game, 'Balrog', 20, 20, '{ w: 2, h: 2, sleeping: false }');
            waitTurns(game, 50);
            assertEqual(game.get('entities[1].hp'), 150, 'Balrog must not hurt itself');
            assert(game.get('player.hp') < 9970, `Balrog did not reach the player at ${x},${y}`);
        }
    });

    it('no monster starts on top of the player', () => {
        const game = loadGame();
        game.run("startGame('Mage');");
        assertEqual(game.get(`(() => { let n = 0; for (let i = 0; i < 150; i++) { currentFloor = 1 + i % 10; generateDungeon();
            if (getEntityInWay(player, player.x, player.y)) n++; } return n; })()`), 0);
        game.run("startGame('Mage'); generateDungeon(); entities = [player]; map[player.x][player.y].type = 'floor'; currentFloor = 9;");
        addMonster(game, 'Rat', 0, 0, '{ x: player.x, y: player.y }');
        game.run('clearStartTile();');
        assertEqual(game.get('getEntityInWay(player, player.x, player.y) || null'), null);
    });

    it('summoned monsters appear around the player', () => {
        const game = arena();
        useItemNamed(game, 'Scroll of Summon Monster');
        assertEqual(game.get('entities.length'), 4);
        assertEqual(game.get('getEntityInWay(player, player.x, player.y) || null'), null);
    });

    it('Dash hurts the monsters in its path and never ends on one', () => {
        const game = arena('Rogue');
        addMonster(game, 'Orc', 21, 20, '{ hp: 500 }');
        addMonster(game, 'Orc', 23, 20, '{ hp: 500 }');
        game.run('executeDash(24, 20);');
        assert(game.get('entities[1].hp') < 500 && game.get('entities[2].hp') < 500);
        assertEqual(game.get('player.x'), 22);
    });
});

describe('Items', () => {
    it('every usable item does something', () => {
        const names = loadGame().get(`ITEM_DB.filter(i => !i.equip && !['lore_note', 'material'].includes(i.type) && i.effect !== 'key').map(i => i.name)`);
        const state = `JSON.stringify([player, entities, map, items, currentFloor, gameState, activeSpell],
            (k, v) => ['inventory', 'lastAttackedBy', 'energy'].includes(k) ? undefined : v)`;
        const idle = names.filter(name => {
            const game = arena();
            game.run(`player.hp = 5; player.food = 1000; player.poisonTimer = 5; player.skillCooldown = 9;
                player.equipment.weapon.durability = 1; player.equipment.weapon.maxDurability = 50;
                player.equipment.armor = { ...ITEM_DB.find(i => i.type === 'armor'), cursed: true };
                map[21][21] = { type: 'trap', hidden: true, char: '^' }; map[21][20] = { type: 'trap', hidden: true, char: '^' };
                player.inventory.push({ ...ITEM_DB.find(i => i.name === 'Dagger') });
                map[19][19] = { type: 'wall', char: '#' }; computeFOV();`);
            addMonster(game, 'Orc', 22, 20);
            const before = game.get(state);
            for (let tries = 0; tries < 30; tries++) { // some effects are a matter of luck
                useItemNamed(game, name);
                if (game.get(state) !== before) return false;
            }
            return true;
        });
        // Identify only changes identifiedTypes; Reveal only the backpack. Both are tested below.
        assertEqual(idle.filter(name => !['Scroll of Identify', 'Scroll of Reveal'].includes(name)).join(', '), '');
    });

    it('detected traps stay on the map and are safe', () => {
        const game = arena();
        game.run("map[10][10] = { type: 'trap', trapKind: 'dart', hidden: true, char: '^' }; map[21][20] = { ...map[10][10] };");
        useItemNamed(game, 'Scroll of Trap Detection');
        game.run("attemptAction(player, { type: 'move', dx: 1, dy: 0 }); computeFOV();");
        assertEqual(game.get('[map[10][10].explored, map[10][10].hidden, player.hp]').join(), 'true,false,40');
    });

    it('identify scrolls identify the backpack', () => {
        for (const [scroll, target] of [['Scroll of Identify', 'Wand of Fire'], ['Scroll of Reveal', 'Mithril Shield']]) {
            const game = arena();
            game.run(`player.inventory = [{ ...ITEM_DB.find(i => i.name === '${target}') }];`);
            useItemNamed(game, scroll);
            assertEqual(game.get(`!!identifiedTypes['${target}'] || !!player.inventory[0].identified`), true, scroll);
        }
    });

    it('rings and amulets give the bonuses they promise', () => {
        const stats = '[getEffectiveAtk(), getEffectiveDef(), getEffectiveSpeed()]';
        for (const [name, atk, def, speed] of [['Ring of Power', 3, 0, 0], ['Ring of Speed', 0, 0, 3], ['Ring of Protection (+2)', 0, 2, 0],
            ['Ring of Burden', 0, 0, -3], ['Amulet of Strength', 2, 0, 0], ["Balrog's Heart", 5, 5, 0], ['Eye of Chaos', 25, 0, 0], ['The One Ring', 50, 0, 10]]) {
            const game = arena();
            const before = game.get(stats);
            equip(game, name);
            const gained = game.get(stats).map((v, i) => v - before[i]);
            assertEqual(gained.join(), [atk, def, speed].join(), `${name} gave ${gained}`);
        }
    });

    it('a second ring counts too, broken gear and the bow do not', () => {
        const game = arena();
        const before = game.get('getEffectiveAtk()');
        equip(game, 'Ring of Power');
        equip(game, 'Ring of Power');
        assertEqual(game.get('getEffectiveAtk()'), before + 6);
        game.run('player.equipment.ranged = { atkBonus: 9 }; player.equipment.ring.durability = 0;');
        assertEqual(game.get('getEffectiveAtk()'), before + 3);
    });

    it('max HP gear works both ways and cannot be used to heal', () => {
        const game = arena();
        game.run("player.hp = 30; player.inventory.push({ type: 'ring', name: 'Ring of Life', equip: true, maxHpBonus: 15 }); useItem(player.inventory.length - 1);");
        assertEqual(game.get('[player.hp, player.maxHp]').join(), '30,55');
        game.run("player.hp = 55; unequipSlot('ring');");
        assertEqual(game.get('[player.hp, player.maxHp]').join(), '40,40');
        game.run("player.inventory.push({ type: 'helm', name: 'Crown', equip: true, maxHpPenalty: 50 }); useItem(player.inventory.length - 1);");
        assertEqual(game.get('player.maxHp'), 10);
    });

    it('defensive gear works', () => {
        const taken = name => {
            const game = arena();
            game.run('player.hp = player.maxHp = 1e6;');
            if (name) equip(game, name);
            addMonster(game, 'Orc', 21, 20, '{ atk: 30, hp: 1e6 }');
            return game.get('(() => { for (let i = 0; i < 2000; i++) combat(entities[1], player); return [1e6 - player.hp, 1e6 - entities[1].hp]; })()');
        };
        const [plain] = taken();
        assert(taken('Ring of Evasion')[0] < plain * 0.9, 'Evasion');
        assert(taken('Amulet of Warding')[0] < plain * 0.8, 'Warding');
        assert(taken('Amulet of Thorns')[1] > plain * 0.2, 'Thorns');
    });

    it('elemental weapons hit harder, except against their own element', () => {
        const dealt = (weaponElement, monsterElement) => {
            const game = arena();
            game.run(`player.equipment.weapon.element = ${JSON.stringify(weaponElement)};`);
            addMonster(game, 'Orc', 21, 20, `{ hp: 1e6, def: 0, element: '${monsterElement}' }`);
            return game.get('(() => { for (let i = 0; i < 3000; i++) combat(player, entities[1]); return 1e6 - entities[1].hp; })()');
        };
        const plain = dealt(null, 'none');
        assertGreater(dealt('fire', 'none'), plain * 1.1);
        assert(dealt('fire', 'fire') < plain * 1.1);
    });
});
