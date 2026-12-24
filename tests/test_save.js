/**
 * Rogue Reborn — Save / Load Tests
 * "Reloading the page" = loading a new game on top of the same storage.
 */

const SNAPSHOT = `({
    player: buildSaveData().player, entities: entities.filter(e => !e.isPlayer), items, map, currentFloor,
    identifiedTypes, totalTurns, timeOfDay, bountyTarget, gameDay: window.gameDay, floorHazard: window.floorHazard || null
})`;

function playedGame() {
    const game = loadGame();
    game.run(`startGame('Mage'); currentFloor = 5; player.maxFloor = 6; generateDungeon();
        player.stats.int = 20; player.skillPoints = 3; player.food = 777; player.gold = 123;
        player.balrogSlain = true; player.insaneMode = true; player.killsByType = { Rat: 4 };
        acceptQuest('arc_1_whispers');
        timeOfDay = 'Night'; totalTurns = 612; bountyTarget = 'Orc'; window.gameDay = 4;
        entities[1].hp = 1; computeFOV();`);
    return game;
}

describe('Save — Manual Save', () => {
    it('restores player, floor, monsters, items and world state exactly', () => {
        const before = playedGame();
        const expected = before.get(SNAPSHOT);
        before.run('saveGame()');

        const after = loadGame(before.storage);
        after.run('loadGame()');
        const actual = after.get(SNAPSHOT);
        for (const key of Object.keys(expected)) {
            assertEqual(JSON.stringify(actual[key]), JSON.stringify(expected[key]), `"${key}" changed in save/load`);
        }
        assertEqual(after.get('gameState'), 'PLAYING');
        assertEqual(after.get("document.getElementById('introModal').classList.contains('active')"), false);
        assertEqual(after.get('entities[0] === player && entities.filter(e => e.isPlayer).length === 1'), true);
    });

    it('the game keeps running after loading', () => {
        const before = playedGame();
        before.run('saveGame()');
        const after = loadGame(before.storage);
        // Food counts every turn; totalTurns only counts steps, and autoplay may stop to fight
        after.run('loadGame(); player.hp = player.maxHp = 9999; player.nextXp = Infinity; player.food = 5000; toggleAutoPlay(true); for (let i = 0; i < 300; i++) runLogicalTick();');
        assert(after.get('player.food') < 4990, 'Turns should pass');
        assertEqual(after.get('gameState'), 'PLAYING');
    });

    it('does not store the monster that last attacked the player', () => {
        const game = playedGame();
        game.run('player.lastAttackedBy = entities[1]; saveGame()');
        assert(!('lastAttackedBy' in JSON.parse(game.storage.get('autonomous_rogue_save')).player));
    });

    it('unidentified items keep their appearance', () => {
        const before = playedGame();
        const flavors = "ITEM_DB.filter(i => i.flavor).map(i => i.flavor).join()";
        const expected = before.get(flavors);
        before.run('saveGame()');
        const after = loadGame(before.storage);
        after.run('loadGame()');
        assertEqual(after.get(flavors), expected);
    });

    it('loads saves from before version 2 onto a walkable tile', () => {
        const old = { currentFloor: 3, identifiedTypes: {}, player: {
            name: 'Vanha', class: 'Rogue', hp: 12, maxHp: 35, atk: 6, def: 3, speed: 28, level: 2, xp: 5, nextXp: 90,
            gold: 50, x: 0, y: 0, inventory: [], equipment: { weapon: null }, ammo: 3 } };
        for (let i = 0; i < 20; i++) {
            const game = loadGame(new Map([['autonomous_rogue_save', JSON.stringify(old)]]));
            game.run('loadGame()');
            assertEqual(game.get('player.name'), 'Vanha');
            assertEqual(game.get('currentFloor'), 3);
            assert(game.get('map[player.x][player.y].type') !== 'wall', 'Player was loaded into a wall');
        }
    });

    it('a corrupt save is ignored', () => {
        const game = loadGame(new Map([['autonomous_rogue_save', '{oops']]));
        assertEqual(game.get('loadGame()'), false);
        assertEqual(game.get('gameState'), 'INTRO');
    });
});

describe('Save — Autosave', () => {
    const autosaved = game => JSON.parse(game.storage.get('autonomous_rogue_autosave') || 'null');

    it('saves when the floor changes, without touching the manual save', () => {
        const game = playedGame();
        game.run('saveGame()');
        const manual = game.storage.get('autonomous_rogue_save');
        game.run('currentFloor = 6; generateDungeon(); gameLoop(lastTime + 100);');
        assertEqual(autosaved(game).currentFloor, 6);
        assertEqual(game.storage.get('autonomous_rogue_save'), manual);
    });

    it('saves when the page is closed, also from a menu', () => {
        const game = playedGame();
        game.run('player.gold = 456; openInventory();');
        game.fire('pagehide');
        assertEqual(autosaved(game).player.gold, 456);
    });

    it('does not save on the title screen or after death', () => {
        const fresh = loadGame();
        fresh.fire('pagehide');
        assertEqual(autosaved(fresh), null);

        const game = playedGame();
        game.run("showGameOverModal('Rat')");
        game.fire('pagehide');
        assertEqual(autosaved(game), null);
    });

    it('Continue is offered only when there is a save, and resumes the newest one', () => {
        assertEqual(loadGame().elements['btn-continue'].style.display, 'none');

        const game = playedGame();
        game.run('Date.now = () => 1000; saveGame(); Date.now = () => 2000; player.gold = 999; autoSave();');
        const after = loadGame(game.storage);
        assertEqual(after.elements['btn-continue'].style.display, '');
        after.run('continueGame()');
        assertEqual(after.get('player.gold'), 999);
    });

    it('returns to the level-up choice if the page was closed during it', () => {
        const game = playedGame();
        game.run('openLevelUpModal()');
        game.fire('pagehide');
        const after = loadGame(game.storage);
        after.run('continueGame()');
        assertEqual(after.get('gameState'), 'LEVEL_UP');
    });
});
