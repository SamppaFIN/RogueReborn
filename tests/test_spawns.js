/**
 * Rogue Reborn — Monster Spawn Tests
 * Runs the real dungeon generator and checks what ends up on each floor.
 */

// Generate a floor `runs` times and list the monsters (without prefixes) from each run
function spawnedOn(game, floor, runs) {
    return game.get(`(() => {
        const result = [];
        for (let i = 0; i < ${runs}; i++) {
            currentFloor = ${floor};
            generateDungeon();
            result.push(entities.filter(e => e.baseName).map(e => e.baseName));
        }
        return result;
    })()`);
}

describe('Spawns — Spawn Table', () => {
    const game = loadGame();

    it('every name in SPAWN_TABLE exists in ENEMY_TYPES', () => {
        const missing = game.get(`SPAWN_TABLE.flatMap(t => t.names).filter(n => !getEnemyTemplate(n))`);
        assertEqual(missing.length, 0, `Unknown monsters: ${missing.join(', ')}`);
    });

    it('every floor has a pool', () => {
        for (const floor of [1, 2, 3, 5, 8, 9, 10, 11, 50]) {
            assertGreater(game.get(`getSpawnPool(${floor}).length`), 3, `Floor ${floor} pool is too small`);
        }
    });

    it('no monster on floors 1-2 has more than 14 HP or 5 ATK', () => {
        for (const m of game.get('getSpawnPool(1)')) {
            assert(m.hp <= 14 && m.atk <= 5, `${m.name} (HP ${m.hp}, ATK ${m.atk}) is too strong for floor 1`);
        }
    });
});

describe('Spawns — Generated Floors', () => {
    const game = loadGame();
    game.run("startGame('Warrior')");

    it('floors only contain monsters from their pool', () => {
        for (const floor of [1, 4, 7, 12]) {
            const pool = game.get(`getSpawnPool(${floor}).concat(ENEMY_TYPES.filter(t => t.floorGuardian === ${floor})).map(t => t.name)`);
            spawnedOn(game, floor, 10).flat().forEach(name => assertIncludes(pool, name, `${name} should not spawn on floor ${floor}`));
        }
    });

    it('floor 10 always has exactly one Balrog', () => {
        for (const floor of spawnedOn(game, 10, 60)) {
            assertEqual(floor.filter(n => n === 'Balrog').length, 1);
        }
    });

    it('floor 10 has exactly one Balrog in Insane Mode too', () => {
        game.run('player.insaneMode = true');
        for (const floor of spawnedOn(game, 10, 60)) {
            assertEqual(floor.filter(n => n === 'Balrog').length, 1);
        }
        game.run('player.insaneMode = false');
    });

    it('killing the Balrog wins the game and unlocks Insane Mode at the Mayor', () => {
        game.run(`currentFloor = 10; generateDungeon();
            var balrog = entities.find(e => e.baseName === 'Balrog');
            balrog.hp = 1; balrog.def = 0; player.x = balrog.x - 1; player.y = balrog.y;
            combat(player, balrog);`);
        assertEqual(game.get('gameState'), 'VICTORY');
        assertEqual(game.get('player.balrogSlain'), true);

        game.run(`closeAllModals(); currentFloor = 0; generateTown();
            map[player.x + 1][player.y].type = 'mayor'; entities = [player];
            attemptAction(player, { type: 'move', dx: 1, dy: 0 });`);
        assertEqual(game.get('player.insaneMode'), true);
    });
});
