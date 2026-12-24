/**
 * Rogue Reborn — Autoplay Tests
 * The bot must never get stuck. The game's own loop runs here, so a window left open stops these games too.
 */

/** Autoplay in an open room; `setup` changes it first. `beat(n)` turns it on and runs the game loop for n heartbeats. */
function botRoom(floor, setup = '', heroClass = 'Warrior') {
    const game = loadGame();
    game.run(`var clock = 1e12; Date.now = () => clock; render = () => {}; /* drawing is slow */ startGame('${heroClass}'); currentFloor = ${floor}; initMap(); window.floorHazard = null;
        const room = (x0, y0, x1, y1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) Object.assign(map[x][y], { type: 'floor', char: CHARS.FLOOR }); };
        const item = name => { const found = ITEM_DB.find(i => i.name === name); if (!found) throw new Error('No item ' + name); return { ...found }; };
        const monster = (name, x, y, hp = 9999) => { const t = getEnemyTemplate(name); const e = new Entity(x, y, t.char, t.color, t.name, hp, 0, 0, 1); e.baseName = t.name; entities.push(e); return e; };
        var beat = n => { if (!said.includes('Autoplay Initiated.')) { computeFOV(); toggleAutoPlay(true); } for (let i = 0; i < n; i++) { clock += HEARTBEAT_INTERVAL; gameLoop(clock); } };
        var said = []; const say = logMessage; logMessage = (m, c) => { said.push(m); say(m, c); }; console.log = () => {};
        var times = text => said.filter(m => m.includes(text)).length;
        room(10, 10, 20, 20); player.x = 15; player.y = 15; player.hp = player.maxHp = 90; player.inventory = [];
        ${setup}`);
    return game;
}

describe('Autoplay — Known traps', () => {
    it('does not pick up again what it has just dropped', () => {
        const game = botRoom(3, `room(21, 15, 60, 15); for (let i = 0; i < 27; i++) player.inventory.push(item('Potion of Minor Healing')); items.push({ ...item('Dagger'), identified: true, x: 17, y: 15 }); beat(60);`);
        assert(game.get("times('You pick up Dagger')") <= 1, `Picked up ${game.get("times('You pick up Dagger')")} times`);
        assertGreater(game.get('player.x'), 25);
    });

    it('swaps junk for something better', () => {
        const game = botRoom(3, `room(21, 15, 60, 15); for (let i = 0; i < 27; i++) player.inventory.push({ ...item('Dagger'), identified: true }); items.push({ ...item('Potion of Minor Healing'), x: 17, y: 15 }); beat(60);`);
        assertEqual(game.get("player.inventory.filter(i => i.name === 'Potion of Minor Healing').length"), 1);
        assert(game.get("times('Dropped')") <= 3, `Dropped ${game.get("times('Dropped')")} times`);
    });

    it('does not walk back and forth between two monsters it cannot see', () => {
        // Both are known to be there but out of sight, and each is the nearest one from its own side
        const game = botRoom(3, `room(21, 15, 40, 15); room(40, 5, 40, 30); room(5, 15, 9, 15); room(5, 5, 5, 30); monster('Orc', 40, 5).speed = 0; monster('Orc', 5, 30).speed = 0;
            for (const c of map) for (const t of c) t.explored = t.type === 'wall' || t.type === 'floor'; map[40][30].explored = false; map[40][29].explored = false; beat(120);`);
        assert(game.get('map[40][30].explored'), 'Never got to the unexplored corner');
    });

    it('explores on when a monster in sight cannot be reached', () => {
        // Seen through the locked door of its cell
        const game = botRoom(3, `room(21, 15, 60, 15); room(15, 22, 15, 22); map[15][21].type = 'locked_door'; player.y = 19; monster('Orc', 15, 22).speed = 0;
            const fov = computeFOV; computeFOV = () => { fov(); map[15][22].visible = map[15][22].explored = true; }; beat(250);`);
        assertGreater(game.get('player.x'), 25);
    });

    it('does not read or zap the same thing in vain again and again', () => {
        const stuff = `for (let i = 0; i < 27; i++) player.inventory.push(item('Potion of Minor Healing'));`;
        const scroll = botRoom(3, `${stuff} player.inventory.push({ ...ITEM_DB.find(i => i.effect === 'reveal'), identified: true }); player.inventory[0].identified = false; delete identifiedTypes['Potion of Minor Healing']; beat(40);`);
        assert(scroll.get("times('Nothing to identify')") <= 1);
        const wand = botRoom(3, `${stuff} player.inventory.push({ ...ITEM_DB.find(i => i.effect === 'wand_destruction'), identified: true }); map[16][16].type = 'trap'; beat(40);`);
        assert(wand.get("times('Nothing to destroy')") <= 1);
    });

    it('does not keep shopping because something lies under a merchant', () => {
        const game = botRoom(3, `room(21, 15, 60, 15); const m = new Entity(17, 13, 'g', '#fff', 'Goblin Merchant', 1, 0, 0, 0); m.isMerchant = true; m.blocksMovement = false; entities.push(m); items.push({ ...item('Potion of Minor Healing'), x: 17, y: 13 }); beat(90);`);
        assertEqual(game.get("times('Best prices')"), 0);
        assertGreater(game.get('player.x'), 25);
    });

    it('does not swap two shields for ever', () => {
        const game = botRoom(3, `const shield = ITEM_DB.find(i => i.type === 'shield' && i.defBonus > 0 && !i.cursed); for (let i = 0; i < 2; i++) player.inventory.push({ ...shield, identified: true });
            for (let i = 0; i < 6; i++) checkEquipment();`);
        assertEqual(game.get("times('You equip')"), 1);
    });

    it('goes on after aiming a skill', () => {
        const game = botRoom(3, `var orc = monster('Orc', 15, 11); orc.speed = 1; player.skillCooldown = 0; beat(60);`, 'Mage');
        assert(!['TARGETING', 'RANGED_TARGETING'].includes(game.get('gameState')));
        assertGreater(9999, game.get('orc.hp'));
    });

    it('rests when it is too weak to go on', () => {
        const game = botRoom(3, `room(21, 15, 60, 15); player.hp = 20; beat(120);`);
        assertGreater(game.get('player.hp'), 26);
        beatUntil(game, 'player.x > 25', 20);
    });
});

function beatUntil(game, condition, rounds) {
    for (let i = 0; i < rounds && !game.get(condition); i++) game.run('beat(30)');
    assert(game.get(condition), `Never came true: ${condition}`);
}

describe('Autoplay — Town', () => {
    it('heals, shops and visits the bank before it goes down, also with a new hero', () => {
        for (let i = 0; i < 3; i++) {
            const game = loadGame();
            // State at the first descent: a weak hero may be back in town within the same heartbeat
            game.run(`var clock = 1e12, first = null; Date.now = () => clock; render = () => {}; /* drawing is slow */
                console.log = text => { if (!first && text.includes('Descending')) first = { hp: player.hp, vault: +localStorage.getItem('vaultGold'), recall: player.inventory.some(i => i.name === 'Word of Recall') }; };
                startGame('Warrior'); player.inventory = []; player.gold = 3000; player.hp = 20; player.maxHp = 90; toggleAutoPlay(true);
                for (let i = 0; i < 1500 && !first; i++) { clock += HEARTBEAT_INTERVAL; gameLoop(clock); }`);
            assert(game.get('first'), 'Never went down');
            assertEqual(game.get('[first.hp, first.recall, first.vault > 200]').join(), '90,true,true');
        }
    });

    it('closes a window it opened by accident, but not one the player opened', () => {
        const game = botRoom(3, `const real = processAutoPlay; processAutoPlay = () => { real(); if (gameState === 'PLAYING') openBank(); }; beat(20);`);
        assertEqual(game.get('gameState'), 'PLAYING');
        game.run('openInventory(); beat(20);');
        assertEqual(game.get('gameState'), 'INVENTORY');
    });
});

describe('Autoplay — Safety net', () => {
    it('breaks out of a loop nobody has thought of', () => {
        // Something keeps sending the bot to the same tile
        const game = botRoom(3, `room(21, 15, 60, 15); findNearestUnexplored = window.findNearestUnexplored = () => player.x === 15 ? [{ x: 16, y: 15 }] : [{ x: 15, y: 15 }]; var tiles = new Set(); const step = attemptAction; attemptAction = window.attemptAction = (...a) => { step(...a); tiles.add(player.x + ',' + player.y); }; beat(200);`);
        assertGreater(game.get('tiles.size'), 8);
    });

    it('leaves a floor where nothing new happens', () => {
        const game = botRoom(3, `map[12][12].type = 'stairs_down'; findNearestUnexplored = window.findNearestUnexplored = () => [{ x: player.x + (player.x < 18 ? 1 : -1), y: player.y }];`);
        beatUntil(game, 'currentFloor === 4', 40);
    });

    it('digs its way out of a closed vault', () => {
        const game = botRoom(3, `room(40, 10, 45, 15); map[43][15].type = 'stairs_down'; map[15][9].type = 'locked_door';
            const m = new Entity(18, 15, 'g', '#fff', 'Dungeon Merchant', 1, 0, 0, 0); m.isMerchant = true; m.blocksMovement = false; entities.push(m); // in the way`);
        beatUntil(game, 'currentFloor === 4', 40);
    });

    it('walks away from a fight that cannot be won', () => {
        const game = botRoom(3, `map[12][12].type = 'stairs_down'; const wall = monster('Orc', 16, 15); wall.speed = 1; const tick = runLogicalTick; runLogicalTick = () => { wall.hp = 9999; player.hp = 90; tick(); };`);
        beatUntil(game, 'currentFloor === 4', 200);
    });

    it('gets on in whole games', () => {
        for (const heroClass of ['Warrior', 'Mage', 'Rogue']) {
            const game = loadGame();
            game.run(`var clock = 1e12; Date.now = () => clock; render = () => {}; /* drawing is slow */ console.log = () => {}; startGame('${heroClass}'); player.gold = 100; toggleAutoPlay(true); var last = '', idle = 0, longest = 0;
                for (let i = 0; i < 1800 && !['PLAYER_DEAD', 'VICTORY'].includes(gameState); i++) { clock += HEARTBEAT_INTERVAL; gameLoop(clock); let known = 0; if (i % 10 === 0) { for (const c of map) for (const t of c) if (t.explored) known++;
                    const now = [currentFloor, known, player.xp, player.hp, player.gold, gameState].join(); idle = now === last ? idle + 10 : 0; last = now; longest = Math.max(longest, idle); } }`);
            assertGreater(300, game.get('longest'), `${heroClass} stood idle`);
            assertGreater(game.get('currentFloor') + game.get('player.level'), 3);
        }
    });
});
