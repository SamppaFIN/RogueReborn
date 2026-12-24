/**
 * Rogue Reborn — Town Tests
 * Walks to the buildings of a generated town and uses their services.
 */

const WINDOWS = {
    shop: 'shopModal', healer: 'innkeeperModal', blacksmith: 'blacksmithModal', wizard: 'wizardModal',
    alchemist: 'alchemistModal', bank: 'bankModal', stash: 'stashModal', altar: 'relicAltarModal',
    trainer: 'trainerModal', guildhall: 'guildhallModal', cartographer: 'cartographerModal'
};

function townGame(setup = '') {
    const game = loadGame();
    game.run(`startGame('Warrior'); var logged = []; const log = logMessage; logMessage = (m, c) => { logged.push(m); log(m, c); };
        // Stand next to the first tile of the type, bump into it and return the direction
        var bump = type => {
            for (let x = 0; x < MAP_WIDTH; x++) for (let y = 0; y < MAP_HEIGHT; y++) {
                if (map[x][y].type !== type) continue;
                entities = [player];
                const from = ALL_DIRECTIONS.map(([dx, dy]) => [x + dx, y + dy]).find(([a, b]) => map[a] && map[a][b] && !SOLID_TILES.has(map[a][b].type));
                [player.x, player.y] = from; player.energy = 100;
                attemptAction(player, { type: 'move', dx: x - player.x, dy: y - player.y });
                return player.x !== x || player.y !== y; // false: walked onto it
            }
            throw new Error('no ' + type + ' in town');
        };
        ${setup}`);
    return game;
}

describe('Town — Buildings', () => {
    it('every building opens its window when the player bumps into the door', () => {
        for (const [type, modal] of Object.entries(WINDOWS)) {
            const game = townGame();
            assert(game.get(`bump('${type}')`), `The player walked onto the ${type}`);
            assert(game.get(`document.getElementById('${modal}').classList.contains('active')`), `${type} did not open`);
            assert(game.get('gameState') !== 'PLAYING', `${type}: the game runs behind the window`);
            game.fire('keydown', { key: 'Escape' });
            assert(!game.get(`document.getElementById('${modal}').classList.contains('active')`), `${type}: Escape did not close it`);
            assertEqual(game.get('gameState'), 'PLAYING', `${type}: Escape`);
        }
    });

    it('the generator builds every known building, and only known ones', () => {
        const game = townGame(`timeOfDay = 'Night'; generateTown();`);
        const types = game.get(`[...new Set(map.flat().map(t => t.type))]`);
        const buildings = game.get('Object.keys(TOWN_BUILDINGS)');
        for (const b of buildings) assertIncludes(types, b, `No ${b} in town`);
        const plain = ['wall', 'floor', 'tree', 'water', 'bridge', 'reeds', 'grass', 'flower', 'decor', 'well', 'stairs_down'];
        for (const t of types) assert(buildings.includes(t) || plain.includes(t), `Unknown town tile ${t}`);
    });

    it('a clicked building is reached around trees, water and other buildings', () => {
        const game = townGame();
        const failed = game.get(`(() => { const failed = [];
            for (let round = 0; round < 4; round++) {
                generateTown(); entities = [player];
                for (const type of Object.keys(TOWN_BUILDINGS).filter(t => t !== 'gambler')) {
                    const i = map.flat().findIndex(t => t.type === type), x = Math.floor(i / MAP_HEIGHT), y = i % MAP_HEIGHT;
                    activePath = findPath(player.x, player.y, x, y); timeOfDay = 'Day'; totalTurns = 0;
                    for (let n = 0; n < 400 && gameState === 'PLAYING' && activePath && activePath.length; n++) { player.energy = 100; runLogicalTick(); }
                    if (Math.max(Math.abs(player.x - x), Math.abs(player.y - y)) !== 1) failed.push(type);
                    closeAllModals();
                }
            } return failed; })()`);
        assertEqual(failed.join(), '');
    });

    it('trees and water stop the player', () => {
        const game = townGame();
        for (const type of ['tree', 'water']) assert(game.get(`bump('${type}')`), `The player walked onto ${type}`);
    });

    it('villagers do not walk into buildings', () => {
        const game = townGame();
        assert(game.get(`Object.keys(TOWN_BUILDINGS).every(type => { map[5][5] = { type, char: '?' }; const v = new Entity(6, 5, 'v', '#fff', 'Villager', 10, 0, 0, 5); attemptAction(v, { type: 'move', dx: -1, dy: 0 }); return v.x === 6; })`));
    });
});

describe('Town — Quests', () => {
    it('every quest giver is a building that hands out quests', () => {
        const game = townGame();
        assertEqual(game.get(`[...MAIN_ARC, ...SIDE_QUESTS].filter(q => !TOWN_BUILDINGS[q.giver]?.quests).map(q => q.id)`).join(), '');
    });

    it('the main quest can be played from the Mayor to the end', () => {
        const game = townGame('player.level = 50; player.nextXp = 1e9;');
        for (const id of game.get('MAIN_ARC.map(q => q.id)')) {
            const giver = game.get(`getQuestById('${id}').giver`);
            game.run(`bump('${giver}'); closeAllModals();`);
            assertEqual(game.get(`player.quests['${id}']`), 'ACTIVE', `${giver} did not give ${id}`);
            game.run(`completeQuest('${id}'); bump('${giver}'); closeAllModals();`);
            assertEqual(game.get(`player.quests['${id}']`), 'REWARDED', `${giver} did not reward ${id}`);
        }
    });

    it('a quest reward can pay for the service', () => {
        const game = townGame(`player.gold = 0; player.quests.arc_4_dragon = 'COMPLETE'; bump('trainer');`);
        assertEqual(game.elements.trainerGold.innerText, 1000);
    });

    it('the Mayor posts a new bounty after the next sunrise', () => {
        const game = townGame(`bump('mayor');`);
        assertIncludes(game.get('BOUNTY_TARGETS'), game.get('bountyTarget'));
        assertEqual(game.get(`BOUNTY_TARGETS.filter(n => !SPAWN_TABLE.some(t => t.names.includes(n)))`).join(), '', 'Bounties on monsters that never appear');
        game.run(`bountyClaimed = true; bump('mayor'); timeOfDay = 'Night'; totalTurns = 999; map[5][5] = map[6][5] = { type: 'floor' }; entities = [player]; player.x = 5; player.y = 5; attemptAction(player, { type: 'move', dx: 1, dy: 0 });`);
        assertEqual(game.get('[timeOfDay, bountyTarget, bountyClaimed]').join(), 'Day,,false');
        game.run(`bump('mayor')`);
        assert(game.get('bountyTarget'));
    });
});

describe('Town — Relic Altar', () => {
    const COMPONENT = `{ ...ITEM_DB.find(i => i.name === 'Magic Component') }`;

    it('purifies worn cursed gear: bonuses are restored and it comes off', () => {
        const game = townGame(`const sword = { ...ITEM_DB.find(i => i.name === 'Longsword') }; var base = sword.atkBonus;
            Object.assign(sword, { cursed: true, atkBonus: -base + 1, name: 'Flaming Longsword of Speed' }); // reforged once while cursed
            player.equipment.weapon = sword; player.inventory = [${COMPONENT}, ${COMPONENT}]; bump('altar');`);
        assert(game.elements.altarItems.innerHTML.includes('Cursed Flaming Longsword of Speed'));
        game.run('purifyItem(0)');
        assertEqual(game.get('player.equipment.weapon.atkBonus'), game.get('base + 1'));
        assertEqual(game.get('player.inventory.length'), 1, 'One component is used');
        assert(game.elements.altarItems.innerHTML.includes('Nothing you carry is cursed'));
        game.run(`closeAllModals(); unequipSlot('weapon')`);
        assertEqual(game.get('player.equipment.weapon'), null);
    });

    it('artifacts cost three components and keep their powers', () => {
        const game = townGame(`var ring = { ...ITEM_DB.find(i => i.name === 'Eye of Chaos') }; player.inventory = [ring, ${COMPONENT}, ${COMPONENT}]; bump('altar'); purifyItem(0);`);
        assertEqual(game.get('[ring.cursed, player.inventory.length]').join(), 'true,3', 'Two components are not enough');
        game.run(`player.inventory.push(${COMPONENT}); purifyItem(0);`);
        assertEqual(game.get('[ring.cursed, ring.atkBonus, player.inventory.length]').join(), 'false,25,1');
    });

    it('restores exactly what the generator cursed', () => {
        const game = townGame(`currentFloor = 6; var wrong = [], n = 0;
            for (let i = 0; i < 20000 && n < 60; i++) {
                items = []; spawnRandomItemAt(1, 1); const it = items[0];
                if (!it || !it.cursed || it.artifact) continue;
                const t = ITEM_DB.filter(t => t.type === it.type && it.name.includes(t.name)).sort((a, b) => b.name.length - a.name.length)[0];
                if (t.cursed) continue;
                n++; player.inventory = [it, ${COMPONENT}]; purifyItem(0);
                if (it.atkBonus !== t.atkBonus || it.defBonus !== t.defBonus) wrong.push([it.name, it.atkBonus, t.atkBonus]);
            }`);
        assertGreater(game.get('n'), 30);
        assertEqual(JSON.stringify(game.get('wrong')), '[]');
    });
});

describe('Town — Services', () => {
    it('the inn cures poison, confusion and blindness, also at full health', () => {
        const game = townGame(`player.gold = 40; player.hp = 5; Object.assign(player, { poisonTimer: 30, confusedTimer: 9, blindTimer: 9 }); bump('healer'); buyHeal();`);
        assertEqual(game.get('[player.hp === player.maxHp, player.poisonTimer, player.confusedTimer, player.blindTimer, player.gold]').join(), 'true,0,0,0,20');
        game.run('player.poisonTimer = 30; openInnkeeper(); buyHeal();');
        assertEqual(game.get('[player.poisonTimer, player.gold]').join(), '0,0');
    });

    it('reforging a cursed weapon costs scrap', () => {
        const game = townGame(`player.gold = 1000; player.equipment.weapon.atkBonus = -4; openBlacksmith();`);
        assertEqual(game.elements['bs-cost-weapon'].innerText, '50g + 1 Scrap');
        assert(game.elements['bs-btn-weapon'].disabled);
    });

    it('the gambler does not take money for an item that does not fit', () => {
        const game = townGame(`timeOfDay = 'Night'; generateTown(); player.gold = 60; while (player.inventory.length < 30) player.inventory.push({ ...ITEM_DB[0] }); bump('gambler');`);
        assertEqual(game.get('[player.gold, player.inventory.length]').join(), '60,30');
    });

    it('the alchemist and the trainer sell what they promise', () => {
        const game = townGame(`player.gold = 2550; const minor = ITEM_DB.find(i => i.name === 'Potion of Minor Healing'); player.inventory = [{ ...minor }, { ...minor }];
            bump('alchemist'); transmutePotions(); closeAllModals(); bump('trainer'); buyStatTraining('hp', 500); buyStatTraining('atk', 1000); buyStatTraining('def', 1000);`);
        assertEqual(game.get('player.inventory.map(i => i.name)').join(), 'Potion of Greater Healing');
        assertEqual(game.get('[player.maxHp, player.atk, player.def, player.gold]').join(), '50,8,5,0');
    });

    it('no floor hazard follows the player to town', () => {
        const game = townGame(`currentFloor = 1; window.floorHazard = 'fire'; map[player.x][player.y].type = 'stairs_up'; checkStairs(player.x, player.y, true);`);
        assertEqual(game.get('[currentFloor, window.floorHazard]').join(), '0,');
    });
});

describe('Town — Cartographer', () => {
    const descendTo = floor => `currentFloor = ${floor - 1}; map[player.x][player.y].type = 'stairs_down'; checkStairs(player.x, player.y, true);`;

    it('sells one report per unseen floor and remembers it', () => {
        const game = townGame(`player.maxFloor = 4; player.gold = 350; bump('cartographer'); buyIntel(); buyIntel();`);
        assertEqual(game.get('[player.gold, player.scouted.floor]').join(), '250,5');
        const report = game.elements['cart-intel-text'].innerText;
        assert(report.startsWith('Floor 5\n'), report);
        game.run('closeAllModals(); openCartographer();');
        assertEqual(game.elements['cart-intel-text'].innerText, report);
        game.run(`closeAllModals(); ${descendTo(5)} currentFloor = 0; generateTown(); openCartographer(); buyIntel();`);
        assertEqual(game.get('[player.gold, player.scouted.floor]').join(), '150,6');
    });

    it('the reported hazard is the one on the floor, in rooms and caves', () => {
        const game = townGame();
        for (const hazard of ['fire', 'ice', 'poison', null]) {
            for (let i = 0; i < 5; i++) {
                game.run(`player.scouted = { floor: 5, hazard: ${JSON.stringify(hazard)} }; ${descendTo(5)}`);
                assertEqual(game.get('window.floorHazard'), hazard);
            }
        }
        game.run(`player.scouted = null; ${descendTo(2)}`);
        assertEqual(game.get('window.floorHazard'), null, 'No hazards above floor 3');
    });

    it('the reported boss is always on its floor', () => {
        const game = townGame();
        for (const [floor, boss] of Object.entries(game.get('FLOOR_BOSSES'))) {
            assert(game.get(`describeFloor(${floor}, null)`).includes(`Boss: ${boss}`));
            for (let i = 0; i < 6; i++) {
                game.run(descendTo(Number(floor)));
                assert(game.get(`entities.some(e => (e.baseName || e.name).includes('${boss}'))`), `No ${boss} on floor ${floor}`);
            }
        }
    });
});

describe('Dungeon — Lore altars', () => {
    it('an altar tells its story, gives XP and crumbles', () => {
        const game = townGame(`currentFloor = 2; const key = RANDOM_LORE_POOL[0]; map[5][5] = { type: 'lore_altar', char: '&', loreKey: key }; map[6][5] = { type: 'floor' };
            entities = [player]; player.x = 6; player.y = 5; player.energy = 100; attemptAction(player, { type: 'move', dx: -1, dy: 0 });`);
        assertEqual(game.get('[player.x, player.xp, player.discoveredLore.length, map[5][5].type]').join(), '6,15,1,floor');
        assert(game.get('logged').some(m => m.includes(game.get('LORE_FRAGMENTS[RANDOM_LORE_POOL[0]].title'))));
    });

    it('auto-explore walks around it', () => {
        const game = townGame(`currentFloor = 2; for (let x = 0; x < MAP_WIDTH; x++) for (let y = 0; y < MAP_HEIGHT; y++) map[x][y] = { type: x > 4 && x < 9 && y > 4 && y < 8 ? 'floor' : 'wall', explored: x < 8 };
            map[6][6].type = 'lore_altar'; entities = [player]; player.x = 5; player.y = 6;`);
        const path = game.get('findNearestUnexplored(5, 6)');
        assert(path.length > 0 && !path.some(p => p.x === 6 && p.y === 6));
    });
});
