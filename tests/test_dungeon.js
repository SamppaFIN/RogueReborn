/**
 * Rogue Reborn — Dungeon Tests
 * Bosses and rare monsters, materials, merchants, trapdoors, secret walls and running.
 */

// An open, monster-free room on the floor, with the player at (20, 20)
function roomOn(floor, setup = '') {
    const game = loadGame();
    game.run(`startGame('Warrior'); currentFloor = ${floor}; entities = [player]; items = []; window.floorHazard = null;
        for (let x = 0; x < MAP_WIDTH; x++) for (let y = 0; y < MAP_HEIGHT; y++) {
            const open = x > 5 && x < 35 && y > 5 && y < 35;
            map[x][y] = { type: open ? 'floor' : 'wall', char: open ? CHARS.FLOOR : CHARS.WALL, visible: false, explored: true };
        }
        player.x = 20; player.y = 20; player.energy = ENERGY_THRESHOLD; computeFOV();
        var logged = []; const log = logMessage; logMessage = (m, c) => { logged.push(m); log(m, c); };
        var step = (dx, dy) => { player.energy = ENERGY_THRESHOLD; attemptAction(player, { type: 'move', dx, dy }); };
        ${setup}`);
    return game;
}

describe('Dungeon — Monsters', () => {
    const game = loadGame();
    game.run(`startGame('Warrior'); var seen = { calm: {}, moon: {} };
        for (const night of ['calm', 'moon']) for (let floor = 1; floor <= 20; floor++) for (let i = 0; i < 6; i++) {
            window.isBloodMoon = night === 'moon'; currentFloor = floor;
            if (i % 3 === 0 && floor > 2) { initMap(); generateCave(); } else generateDungeon();
            for (const e of entities) if (e.baseName) (seen[night][e.baseName] = seen[night][e.baseName] || new Set()).add(floor);
        }`);

    it('every monster can be met', () => {
        const missing = game.get(`ENEMY_TYPES.filter(t => !t.vaultSentry && !seen.calm[t.name] && !seen.moon[t.name]).map(t => t.name)`);
        assertEqual(missing.length, 0, `Never appear: ${missing.join(', ')}`);
    });

    it('every monster of a quest or bounty can be met', () => {
        const targets = game.get(`[...MAIN_ARC, ...SIDE_QUESTS].filter(q => q.type.startsWith('kill')).flatMap(q => (q.targets || [{ name: q.target }]).map(t => t.name)).concat(BOUNTY_TARGETS)`);
        targets.forEach(name => assert(game.get(`!!seen.calm[${JSON.stringify(name)}]`), `${name} never appears`));
    });

    it('Blood Moon monsters come only with the Blood Moon, from floor 5 down', () => {
        const names = game.get('ENEMY_TYPES.filter(t => t.bloodMoonOnly).map(t => t.name)');
        for (const name of names) {
            assert(!game.get(`!!seen.calm['${name}']`), `${name} without a Blood Moon`);
            assert(game.get(`Math.min(...seen.moon['${name}'])`) >= 5, `${name} too early`);
        }
    });

    it('every boss waits on its floor, exactly once, and stays dead', () => {
        for (const [floor, boss] of Object.entries(game.get('FLOOR_BOSSES'))) {
            game.run(`window.isBloodMoon = false; currentFloor = ${floor}; generateDungeon();`);
            const count = `entities.filter(e => e.baseName === '${boss}').length`;
            assertEqual(game.get(count), 1, `${boss} on floor ${floor}`);
            game.run(`entities.find(e => e.baseName === '${boss}').hp = 0; for (let x = 1; x < MAP_WIDTH - 1; x++) if (map[x][20].type === 'floor') spawnMonsterAt(x, 20);`);
            assertEqual(game.get(count), 1, `${boss} came back`);
        }
    });

    it('large monsters strike back on every side, also where there is no room to move', () => {
        for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [2, -1], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [-1, 2], [-1, 1], [-1, 0]]) {
            const fight = roomOn(3, `for (const column of map) for (const t of column) t.type = 'wall'; for (const [x, y] of [[20, 20], [21, 20], [20, 21], [21, 21]]) map[x][y].type = 'floor';
                const e = new Entity(20, 20, 'B', '#f00', 'Big Brute', 5000, 20, 0, 10); e.w = e.h = 2; entities.push(e); player.x = 20 + ${dx}; player.y = 20 + ${dy}; map[player.x][player.y].type = 'floor';
                player.hp = player.maxHp = 9999; player.def = 0; computeFOV(); for (let i = 0; i < 30; i++) processMonsterAI(e);`);
            assertGreater(9999, fight.get('player.hp'), `Never hit a player at ${dx},${dy}`);
        }
    });

    it('a key is always just a Dungeon Key', () => {
        const names = game.get(`(() => { const names = new Set(); for (let i = 0; i < 300; i++) names.add(applyEgo({ ...ITEM_DB.find(i => i.type === 'key') }).name); return [...names].join(); })()`);
        assertEqual(names, 'Dungeon Key');
    });

    it('nothing lies under a merchant, and the dead do not win', () => {
        game.run(`window.isBloodMoon = false; currentFloor = 6; var merchants = 0, under = 0;
            for (let i = 0; i < 300; i++) { generateDungeon(); for (const m of entities.filter(e => e.isMerchant)) { merchants++; if (items.some(i => i.x === m.x && i.y === m.y)) under++; } }`);
        assertGreater(game.get('merchants'), 30);
        assertEqual(game.get('under'), 0);
        // Its breath kills the player first and then the Balrog itself
        const last = roomOn(10, `const b = new Entity(21, 20, 'B', '#f00', 'The Balrog', 1, 500, 0, 10); b.baseName = 'Balrog'; b.element = 'fire'; entities.push(b); executeBreathAttack(b);`);
        assertEqual(last.get('gameState'), 'PLAYER_DEAD');
    });

    it('a vault is never built over the boss', () => {
        game.run(`window.isBloodMoon = false; currentFloor = 9; var gone = 0, vaults = 0;
            for (let i = 0; i < 250; i++) { generateDungeon();
                if (map.flat().some(t => t.type === 'locked_door')) vaults++;
                if (!entities.some(e => e.baseName === 'Dragon King' && e.hp > 0)) gone++; }`);
        assertGreater(game.get('vaults'), 20);
        assertEqual(game.get('gone'), 0);
    });

    it('the Dragon King keeps its strength of 25 ATK', () => {
        game.run('player.insaneMode = false; currentFloor = 9; generateDungeon();');
        assertEqual(game.get(`entities.find(e => e.baseName === 'Dragon King').atk`), 25);
    });

    it('vaults have guards from their own depth', () => {
        const [guards, vaults] = game.get(`(() => { let guards = [], vaults = 0; for (let i = 0; i < 80; i++) { currentFloor = 4; generateDungeon();
            const found = entities.filter(e => e.isElite && e.name.startsWith('Elite ') && e.hp === getEnemyTemplate(e.baseName).hp * 3); if (found.length) vaults++; guards.push(...found.map(e => e.baseName)); } return [guards, vaults]; })()`);
        assertGreater(vaults, 0);
        const pool = game.get('getSpawnPool(4).map(t => t.name)');
        guards.forEach(name => assertIncludes(pool, name));
    });
});

describe('Dungeon — Balrog and the Nameless One', () => {
    const wounded = lore => {
        const game = roomOn(10, `player.discoveredLore = ${JSON.stringify(lore)}; map[30][30].type = 'floor';
            spawnMonsterAt(30, 30); var balrog = entities.find(e => e.baseName === 'Balrog'); balrog.hp = 50; balrog.sleeping = true;
            for (let i = 0; i < 10; i++) { player.energy = 0; runLogicalTick(); }`);
        return game;
    };

    it('its wounds close, unless the player knows the word from the Binding Scroll', () => {
        assertGreater(wounded([]).get('balrog.hp'), 50);
        assertEqual(wounded(['lore_binding']).get('balrog.hp'), 50);
    });

    it('the epilogue is told in Insane Mode too', () => {
        const game = roomOn(20, `player.insaneMode = true; spawnMonsterAt(24, 20); var last = entities.find(e => e.baseName === 'The Nameless One'); last.hp = 0; handleMonsterDeath(last);`);
        assert(game.get('last.name').startsWith('Insane'));
        assertEqual(game.get('player.abyssConquered'), true);
    });
});

describe('Dungeon — Eye-ray', () => {
    it('a Beholder slows, confuses and blinds from a distance, and it passes', () => {
        const game = roomOn(11, `var eye = { name: 'Beholder' }; var hit = new Set();
            for (let i = 0; i < 60; i++) { castEyeRay(eye); ['slowedTimer', 'confusedTimer', 'blindTimer'].forEach(t => { if (player[t] > 0) hit.add(t); }); }`);
        assertEqual(game.get('hit.size'), 3);
        const slowed = game.get('getEffectiveSpeed()');
        game.run('for (let i = 0; i < 30; i++) tickStatusTimers()');
        assertEqual(game.get('getEffectiveSpeed()'), slowed + 3);
        assertEqual(game.get('hasAilment()'), false);
    });

    it('the monster uses it in play', () => {
        const game = roomOn(11, `const t = getEnemyTemplate('Beholder'); const e = new Entity(24, 20, t.char, t.color, t.name, 500, 1, 0, 5); Object.assign(e, { rangedDebuff: true, sleeping: false, _firstSightFired: true, element: 'magic' });
            entities.push(e); player.maxHp = player.hp = 9999;
            for (let i = 0; i < 300; i++) { e.x = 24; e.y = 20; computeFOV(); processMonsterAI(e); }`);
        assert(game.get('logged').some(m => m.includes('stares at you')));
    });
});

describe('Dungeon — Materials', () => {
    it('go into the pouch, not into the backpack', () => {
        const game = roomOn(4, `var before = player.inventory.length; for (const name of ['Scrap Metal', 'Scrap Metal', 'Magic Component']) {
            items.push({ ...ITEM_DB.find(i => i.name === name), x: 20, y: 20 }); collectItems(20, 20); }`);
        assertEqual(game.get(`[materialCount('Scrap Metal'), materialCount('Magic Component'), player.inventory.length - before, items.length]`).join(), '2,1,0,0');
        game.run('openInventory()');
        assert(game.elements['inv-modal-list'].innerHTML.includes('Scrap Metal ×2'));
    });

    it('a component infuses the weapon, and is kept when there is none', () => {
        const game = roomOn(4, `addMaterial('Magic Component', 2); infuseWeapon();`);
        assert(game.get('player.equipment.weapon.element'));
        game.run('player.equipment.weapon = null; infuseWeapon();');
        assertEqual(game.get(`materialCount('Magic Component')`), 1);
    });

    it('a bought material goes into the pouch, and materials of old saves are moved there', () => {
        const game = roomOn(4, `player.gold = 100; openShop([{ ...ITEM_DB.find(i => i.name === 'Magic Component') }]); buyItem(0); closeAllModals();`);
        assertEqual(game.get(`[player.gold, materialCount('Magic Component')]`).join(), '75,1');
        const old = roomOn(4, `player.inventory.push({ ...ITEM_DB.find(i => i.name === 'Scrap Metal') }, { ...ITEM_DB.find(i => i.name === 'Scrap Metal') });
            var size = player.inventory.length; saveGame(); player.inventory = []; loadGame();`);
        assertEqual(old.get(`[materialCount('Scrap Metal'), size - player.inventory.length]`).join(), '2,2');
    });
});

describe('Dungeon — Merchants', () => {
    const merchant = `const m = new Entity(21, 20, 'g', '#f1c40f', 'Goblin Merchant', 1, 0, 0, 0); m.isMerchant = true; m.blocksMovement = false; entities.push(m);`;

    it('bumping opens a shop with the same goods every time', () => {
        const game = roomOn(6, `${merchant} step(1, 0); var goods = currentShopItems.map(i => i.name).join();`);
        assertEqual(game.get('[player.x, gameState, currentShopItems.length]').join(), '20,SHOP,4');
        assertEqual(game.elements.shopTitle.innerText, 'Goblin Merchant');
        assert(!game.elements.shopItems.innerHTML.split('SELL ITEMS')[0].includes('(?)'), 'Goods must be identified');
        game.run('player.gold = 99999; buyItem(1);');
        assertEqual(game.get('currentShopItems.map(i => i.name).join()'), game.get('goods'), 'Buying must not change the stock');
        game.run('closeAllModals(); step(1, 0);');
        assertEqual(game.get('currentShopItems.map(i => i.name).join()'), game.get('goods'));
    });

    it('paths go around them', () => {
        const game = roomOn(6, merchant);
        assert(!game.get('findPath(20, 20, 24, 20)').some(p => p.x === 21 && p.y === 20));
        assertEqual(game.get('findPath(20, 20, 21, 20).length'), 1);
    });

    it('the shop pays what it promises', () => {
        const game = roomOn(6, `player.gold = 0; player.inventory = [{ ...ITEM_DB.find(i => i.name === 'Longsword'), identified: true }]; openShop();`);
        const promised = Number(game.elements.shopItems.innerHTML.match(/\+(\d+)g/)[1]);
        game.run('sellItem(0)');
        assertEqual(game.get('player.gold'), promised);
    });
});

describe('Dungeon — Traps and walls', () => {
    it('a trapdoor drops the player to the next floor', () => {
        const game = roomOn(2, `map[21][20].type = 'trapdoor'; player.hp = 30; step(1, 0);`);
        assertEqual(game.get('[currentFloor, player.maxFloor, gameState]').join(), '3,3,PLAYING');
        assert(!game.get('logged').some(m => m.includes('no stairs')));
        assertEqual(roomOn(2, `map[21][20].type = 'trapdoor'; player.hp = 3; step(1, 0);`).get('[currentFloor, gameState]').join(), '2,PLAYER_DEAD');
    });

    it('a secret wall stops the player until it is found', () => {
        const game = roomOn(2, `map[21][20] = { type: 'secret_wall', char: '#', secretCache: true }; var tries = 0;
            while (map[21][20].type !== 'floor' && tries < 100) { tries++; step(1, 0); }`);
        assertEqual(game.get('[player.x, map[21][20].type, items.length]').join(), '20,floor,1');
        assert(game.get('tries') <= 10, 'Digging opens it at the latest');
    });
});

describe('Dungeon — Running', () => {
    // Shift + right, then the game runs on
    const run = setup => {
        const game = roomOn(2, `for (let x = 0; x < MAP_WIDTH; x++) for (let y = 0; y < MAP_HEIGHT; y++) map[x][y].type = y === 20 && x > 5 && x < 40 ? 'floor' : 'wall'; ${setup}; computeFOV();`);
        game.fire('keydown', { key: 'Shift' });
        game.fire('keydown', { key: 'ArrowRight', shiftKey: true });
        game.run('for (let i = 0; i < 80; i++) runLogicalTick();');
        return game;
    };

    it('goes on to the end of the corridor without digging into the wall', () => {
        const game = run('');
        assertEqual(game.get('[player.x, player.y, isAutoRunning]').join(), '39,20,false');
        assertEqual(game.get('map[40][20].digCount || 0'), 0);
    });

    it('stops at a side passage, an item, stairs, a trapdoor and a monster', () => {
        assertEqual(run(`map[28][19].type = 'floor'`).get('player.x'), 28);
        assertEqual(run(`items.push({ x: 27, y: 20, type: 'gold', amount: 5 })`).get('player.x'), 27);
        assertEqual(run(`map[30][20].type = 'stairs_down'`).get('player.x'), 30);
        assertEqual(run(`map[30][20].type = 'trapdoor'`).get('player.x'), 29);
        assert(run(`const o = new Entity(35, 20, 'o', '#fff', 'Orc', 20, 1, 0, 1); entities.push(o)`).get('player.x') < 34);
    });
});

describe('Dungeon — Area damage and rings', () => {
    // A 2x2 boss-sized monster with its corner at (22, 20)
    const big = `const t = getEnemyTemplate('Hydra'); var hydra = new Entity(22, 20, t.char, t.color, t.name, 5000, 1, 0, 1); hydra.w = hydra.h = 2; hydra.sleeping = true; entities.push(hydra);`;

    it('a fireball burns a large monster once, wherever it is hit', () => {
        for (const [x, y] of [[22, 20], [23, 21], [24, 22]]) {
            const game = roomOn(6, `${big} var dmg = null; const s = spellDamage; spellDamage = d => (dmg = s(d)); executeFireball(${x}, ${y});`);
            assertEqual(game.get('5000 - hydra.hp'), game.get('dmg'), `Aimed at ${x},${y}`);
        }
    });

    it('spells spare merchants and townspeople', () => {
        const game = roomOn(6, `const m = new Entity(21, 20, 'g', '#fff', 'Goblin Merchant', 1, 0, 0, 0); m.isMerchant = true; m.blocksMovement = false; entities.push(m);
            const v = new Entity(20, 21, 'p', '#fff', 'Villager', 5, 0, 0, 5); v.isTownNPC = true; entities.push(v);
            for (const name of ['Scroll of Fireball', 'Scroll of Frost Nova', 'Scroll of Earthquake']) { player.inventory.push({ ...ITEM_DB.find(i => i.name === name) }); useItem(player.inventory.length - 1); }`);
        assertEqual(game.get('entities.filter(e => !e.isPlayer).map(e => e.hp).join()'), '1,5');
    });

    it('scrolls reach the near ones and not the far ones', () => {
        const game = roomOn(6, `var orc = x => { const e = new Entity(x, 20, 'o', '#fff', 'Orc', 500, 1, 0, 1); entities.push(e); return e; }; var near = orc(22), far = orc(25);
            player.inventory.push({ ...ITEM_DB.find(i => i.name === 'Scroll of Fireball') }); useItem(player.inventory.length - 1);`);
        assert(game.get('near.hp < 500 && far.hp === 500'));
    });

    it('Earth Resist stops darts and falls, Wind Resist halves arrows', () => {
        const wear = effect => `player.equipment.ring = { ...ITEM_DB.find(i => i.effect === '${effect}') }; player.hp = player.maxHp = 90;`;
        const dart = `map[21][20] = { type: 'trap', hidden: true, trapKind: 'dart' }; step(1, 0);`;
        assertEqual(roomOn(2, wear('resist_earth') + dart).get('player.hp'), 90);
        assertEqual(roomOn(2, wear('resist_fire') + dart).get('player.hp'), 85);
        assertEqual(roomOn(2, wear('resist_earth') + `map[21][20].type = 'trapdoor'; step(1, 0);`).get('[player.hp, currentFloor]').join(), '90,3');
        const shot = effect => roomOn(5, wear(effect) + `setTimeout = f => f(); Math.random = () => 0.5; const a = new Entity(24, 20, 'g', '#fff', 'Goblin Archer', 9, 45, 0, 5); a.rangedType = 'arrow'; executeMonsterRangedAttack(a);`).get('90 - player.hp');
        assertEqual(shot('resist_wind'), Math.floor(shot('resist_fire') / 2));
    });
});

describe('Phone', () => {
    it('the sidebar starts hidden on narrow screens only, and the button opens it', () => {
        const hidden = game => game.get(`document.getElementById('sidebar').classList.contains('mobile-sidebar-hidden')`);
        assertEqual(hidden(loadGame()), false);
        const phone = loadGame(undefined, 390);
        assertEqual(hidden(phone), true);
        phone.run('toggleSidebar()');
        assertEqual(hidden(phone), false);
    });
});
