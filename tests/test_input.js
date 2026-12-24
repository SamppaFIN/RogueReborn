/**
 * Rogue Reborn — Keyboard Tests
 * One key press must do one thing.
 */

function playground(className = 'Warrior') {
    const game = loadGame();
    game.run(`startGame('${className}'); currentFloor = 3; entities = [player]; items = []; window.floorHazard = null;
        for (let x = 0; x < MAP_WIDTH; x++) for (let y = 0; y < MAP_HEIGHT; y++) {
            const open = x > 5 && x < 35 && y > 5 && y < 35;
            map[x][y] = { type: open ? 'floor' : 'wall', char: open ? CHARS.FLOOR : CHARS.WALL, visible: false, explored: open };
        }
        player.x = 20; player.y = 20; player.energy = ENERGY_THRESHOLD; player.inventory = [];
        globalThis.messages = []; { const log = logMessage; logMessage = (m, c) => { messages.push(m); log(m, c); }; }
        computeFOV(); updateUI();`);
    return game;
}

const NUMBER_ROW = digit => ({ key: digit, code: 'Digit' + digit });
const NUMPAD = digit => ({ key: digit, code: 'Numpad' + digit });

function down(game, event) {
    game.fire('keydown', typeof event === 'string' ? { key: event } : event);
}
function up(game, event) {
    game.fire('keyup', typeof event === 'string' ? { key: event } : event);
}
// Press, let the game run a moment, release
function press(game, event, ticks = 1) {
    down(game, event);
    game.run(`for (let i = 0; i < ${ticks}; i++) runLogicalTick();`);
    up(game, event);
}
const position = game => game.get('[player.x, player.y]').join();

function givePotions(game, count) {
    game.run(`player.hp = 1; for (let i = 0; i < ${count}; i++) player.inventory.push({ ...ITEM_DB.find(i => i.name === 'Potion of Minor Healing'), tag: i }); updateUI();`);
}

describe('Keys — Movement, items and searching', () => {
    it('S only walks and Z only searches', () => {
        const game = playground();
        press(game, 's');
        assertEqual(position(game), '20,21');
        assertEqual(game.get('player.energy'), 0 + game.get('getEffectiveSpeed()'), 'One step costs one turn');
        assertEqual(game.get("messages.some(m => m.includes('search'))"), false);

        game.run("player.energy = 100; map[21][21].type = 'secret_wall';");
        press(game, 'z');
        assertEqual(position(game), '20,21');
        assertEqual(game.get('map[21][21].type'), 'floor');
        assertGreater(100, game.get('player.energy'), 'Searching takes a turn');
    });

    it('the number row uses items and never moves', () => {
        for (let digit = 1; digit <= 9; digit++) {
            const game = playground();
            givePotions(game, 9);
            press(game, NUMBER_ROW(String(digit)));
            assertEqual(position(game), '20,20', `${digit} moved the player`);
            assertEqual(game.get('player.inventory.map(i => i.tag)').includes(digit - 1), false, `${digit} did not use its item`);
            assertEqual(game.get('player.inventory.length'), 8);
        }
    });

    it('the numpad moves in 8 directions, with and without NumLock, and never uses items', () => {
        const moves = { 7: '19,19', 8: '20,19', 9: '21,19', 4: '19,20', 6: '21,20', 1: '19,21', 2: '20,21', 3: '21,21' };
        const noNumLock = { 7: 'Home', 8: 'ArrowUp', 9: 'PageUp', 4: 'ArrowLeft', 6: 'ArrowRight', 1: 'End', 2: 'ArrowDown', 3: 'PageDown' };
        for (const [digit, target] of Object.entries(moves)) {
            for (const event of [NUMPAD(digit), { key: noNumLock[digit], code: 'Numpad' + digit }]) {
                const game = playground();
                givePotions(game, 9);
                press(game, event);
                assertEqual(position(game), target, `Numpad ${digit} (${event.key}) went to ${position(game)}`);
                assertEqual(game.get('player.inventory.length'), 9);
            }
        }
    });

    it('numpad 5 and . wait one turn without using item 5', () => {
        for (const event of [NUMPAD('5'), { key: 'Clear', code: 'Numpad5' }, '.']) {
            const game = playground();
            givePotions(game, 9);
            press(game, event);
            assertEqual(position(game), '20,20');
            assertGreater(100, game.get('player.energy'));
            assertEqual(game.get('player.inventory.length'), 9);
        }
    });

    it('a held item key uses one item', () => {
        const game = playground();
        givePotions(game, 5);
        down(game, NUMBER_ROW('1'));
        for (let i = 0; i < 5; i++) down(game, { ...NUMBER_ROW('1'), repeat: true });
        assertEqual(game.get('player.inventory.length'), 4);
    });

    it('a letter released after Shift does not leave the player walking', () => {
        const game = playground();
        down(game, 'd');
        down(game, 'Shift');
        up(game, 'D');
        game.run('runLogicalTick();');
        assertEqual(position(game), '20,20');
    });

    it('browser shortcuts do nothing in the game', () => {
        const game = playground();
        givePotions(game, 3);
        for (const key of ['s', 'd', 'r', 'f', 'q', 'u', '1', 'p']) press(game, { key, ctrlKey: true });
        press(game, { key: 'd', altKey: true });
        press(game, { key: 'a', metaKey: true });
        assertEqual(game.get('[player.x, player.y, player.inventory.length, isAutoPlayActive, isResting, gameState]').join(), '20,20,3,false,false,PLAYING');
    });

    it('typing a name does not press hotkeys', () => {
        const game = loadGame();
        game.run('showCharacterCreation();');
        for (const key of 'Pippa Skip') down(game, { key, target: { tagName: 'INPUT' } });
        game.run("startGame('Warrior'); runLogicalTick();");
        assertEqual(game.get('isAutoPlayActive'), false);
        const intro = loadGame();
        press(intro, 'p');
        assertEqual(intro.get('isAutoPlayActive'), false);
    });
});

describe('Keys — Menus and targeting', () => {
    it('every letter selects its item in the use and drop menus and nothing else', () => {
        for (const [open, letters] of [['u', 'abcdefghijklmnopqrstuvwxyz'], ['x', 'abcdefghijklmnopqrstuvwxyz']]) {
            for (let i = 0; i < letters.length; i++) {
                const game = playground();
                givePotions(game, 28);
                press(game, open);
                down(game, letters[i]);
                down(game, { key: letters[i], repeat: true }); // held a little too long
                game.run('runLogicalTick();');
                up(game, letters[i]);
                assertEqual(game.get('gameState'), 'PLAYING', `${open} ${letters[i]}`);
                assertEqual(game.get('player.inventory.length'), 27, `${open} ${letters[i]}`);
                assertEqual(game.get('player.inventory.map(i => i.tag)').includes(i), false, `${letters[i]} took another item`);
                assertEqual(game.get('[player.x, player.y, isAutoExploring, isAutoPlayActive]').join(), '20,20,false,false', `${letters[i]} also did something else`);
            }
        }
    });

    it('U and X still close their menus', () => {
        for (const key of ['u', 'x']) {
            const game = playground();
            givePotions(game, 2);
            press(game, key);
            assert(game.get('gameState').endsWith('_MENU'));
            press(game, key);
            assertEqual(game.get('[gameState, player.inventory.length]').join(), 'PLAYING,2');
        }
    });

    it('F fires a spell, and the aiming keys do not walk', () => {
        const game = playground('Mage');
        press(game, 'q');
        assertEqual(game.get('gameState'), 'TARGETING');
        press(game, 'd'); press(game, 'd'); press(game, NUMPAD('9')); press(game, 'ArrowRight');
        assertEqual(game.get('[targetX, targetY]').join(), '24,19');
        press(game, 'f');
        assertEqual(game.get('[gameState, player.x, player.y, player.skillCooldown > 0]').join(), 'PLAYING,20,20,true');
    });

    it('Escape cancels aiming and closes every window', () => {
        const game = playground('Mage');
        press(game, 'q');
        press(game, 'Escape');
        assertEqual(game.get('[gameState, player.skillCooldown || 0]').join(), 'PLAYING,0');
        for (const [open, modal] of [['openSkillMenu()', 'skillModal'], ['player.skillPoints = 1; openLevelUpModal()', 'levelUpModal'], ['openBestiary()', 'bestiaryModal'],
            ['openInventory()', 'inventoryModal'], ['openQuestJournal()', 'questModal'], ['openShop()', 'shopModal']]) {
            game.run(open);
            assertEqual(game.get(`document.getElementById('${modal}').classList.contains('active')`), true, `${modal} did not open`);
            press(game, 'Escape');
            assertEqual(game.get(`document.getElementById('${modal}').classList.contains('active')`), false, `${modal} stayed open`);
            assertEqual(game.get('gameState'), 'PLAYING');
        }
        assertEqual(game.get('player.skillPoints'), 1, 'Escape keeps the skill points');
    });

    it('Escape does not raise the dead or skip the character creation', () => {
        const dead = playground();
        dead.run("player.hp = 0; showGameOverModal('Test');");
        press(dead, 'Escape');
        assertEqual(dead.get('gameState'), 'PLAYER_DEAD');
        const intro = loadGame();
        press(intro, 'Escape');
        assertEqual(intro.get('gameState'), 'INTRO');
    });

    it('E, C and Z are blocked while paralyzed, like the other actions', () => {
        const game = playground();
        game.run("player.level = 5; player.skillPoints = 3; unlockSkill('war_cry'); unlockSkill('shield_wall'); player.paralyzedTimer = 3;");
        for (const key of ['e', 'c', 'z']) down(game, key);
        assertEqual(game.get('[player.shieldWallTimer || 0, bufferedAction, messages.filter(m => m.includes("paralyzed")).length]').join(), '0,,3');
    });
});

describe('Keys — Stairs', () => {
    const onStairs = type => {
        const game = playground();
        game.run(`map[20][20].type = '${type}';`);
        return game;
    };

    it('> goes down one floor, without a complaint', () => {
        const game = onStairs('stairs_down');
        press(game, '>', 0);
        assertEqual(game.get('currentFloor'), 4);
        assertEqual(game.get("messages.some(m => m.includes('no stairs'))"), false);
    });

    it('< goes up one floor, even if the next one starts on stairs', () => {
        for (let i = 0; i < 20; i++) {
            const game = onStairs('stairs_up');
            down(game, '<');
            down(game, { key: '<', repeat: true });
            assertEqual(game.get('currentFloor'), 2);
        }
    });

    it('< and > work only on their own stairs, Enter on both', () => {
        for (const [key, type, floor] of [['>', 'stairs_up', 3], ['<', 'stairs_down', 3], ['Enter', 'stairs_up', 2], ['Enter', 'stairs_down', 4]]) {
            const game = onStairs(type);
            press(game, key, 0);
            assertEqual(game.get('currentFloor'), floor, `${key} on ${type}`);
        }
    });
});

describe('Input — Clicked paths', () => {
    // An open field; the player walks east from (10, 10) to (30, 10)
    const walk = setup => {
        const game = loadGame();
        game.run(`startGame('Warrior'); currentFloor = 2; entities = [player]; items = [];
            for (let x = 0; x < MAP_WIDTH; x++) for (let y = 0; y < MAP_HEIGHT; y++) map[x][y] = { type: x > 1 && x < 60 && y > 1 && y < 40 ? 'floor' : 'wall', char: '.', explored: true };
            player.x = 10; player.y = 10; computeFOV(); ${setup} activePath = findPath(10, 10, 30, 10);
            for (let i = 0; i < 60 && activePath; i++) { player.energy = 100; runLogicalTick(); }`);
        return game;
    };

    it('the player walks the whole way', () => {
        assertEqual(walk('').get('[player.x, player.y, activePath]').join(), '30,10,');
    });

    it('a monster stops the walk before it can attack', () => {
        const game = walk(`const orc = new Entity(24, 10, 'o', '#fff', 'Orc', 20, 1, 0, 1); orc.sleeping = false; entities.push(orc); computeFOV();`);
        const distance = 24 - game.get('player.x');
        assert(distance >= 2 && distance < 14, `Stopped ${distance} tiles away`);
    });

    it('a new click in the middle of a walk is followed from where the player is', () => {
        const game = loadGame();
        game.run(`startGame('Warrior'); currentFloor = 2; entities = [player]; items = [];
            for (let x = 0; x < MAP_WIDTH; x++) for (let y = 0; y < MAP_HEIGHT; y++) map[x][y] = { type: x > 1 && x < 60 && y > 1 && y < 40 ? 'floor' : 'wall', char: '.', explored: true };
            player.x = 10; player.y = 10; computeFOV(); bufferedAction = { type: 'move', dx: 1, dy: 0 };
            const click = (x, y) => ({ button: 0, clientX: 400 - cameraX + (x + 0.5) * TILE_SIZE, clientY: 300 - cameraY + (y + 0.5) * TILE_SIZE });
            var at = click(4, 10);`);
        game.canvas.fire('mousedown', game.get('at'));
        game.run('for (let i = 0; i < 60 && activePath; i++) { player.energy = 100; runLogicalTick(); }');
        assertEqual(game.get('[player.x, player.y]').join(), '4,10');
    });

    it('a teleport trap ends the walk where the player lands', () => {
        const game = walk(`map[15][10] = { type: 'trap', hidden: true, trapKind: 'teleport', char: '.', explored: true };
            var landed = null; const log = logMessage; logMessage = (m, c) => { if (m === 'You are teleported!') landed = [player.x, player.y].join(); log(m, c); };`);
        const [x, y] = game.get('landed').split(',').map(Number);
        assert(Math.abs(game.get('player.x') - x) <= 1 && Math.abs(game.get('player.y') - y) <= 1, 'Jumped back to the path');
        assertEqual(game.get('activePath'), null);
    });
});
