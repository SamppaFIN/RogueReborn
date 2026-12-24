/**
 * Tests: tile graphics. Every monster, item and map tile has a picture of its own.
 */

describe('Sprites', () => {
    it('every monster has its own drawing in the shape of the tiles it covers', () => {
        const game = loadGame();
        const report = game.run(`(() => {
            startGame('Warrior');
            const problems = [], seen = new Map();
            currentFloor = 12;
            for (const t of ENEMY_TYPES) {
                const art = MONSTER_ART[t.name];
                if (!art) { problems.push(t.name + ': no drawing'); continue; }
                const s = new Sprite(art.w, art.h);
                art.draw(s);
                const painted = s.pixels.filter(p => p).length / s.pixels.length, look = JSON.stringify(s.pixels);
                if (painted < 0.2) problems.push(t.name + ': almost empty');
                if (seen.has(look)) problems.push(t.name + ' looks like ' + seen.get(look));
                if (s.pixels.some(p => p && (p.length !== 4 || p.some(v => !Number.isFinite(v))))) problems.push(t.name + ': broken color');
                seen.set(look, t.name);
            }
            return problems;
        })()`);
        assertEqual([...report].join('; '), '');
    });

    it('spawned monsters fill their tiles', () => {
        const game = loadGame();
        const report = game.run(`(() => {
            startGame('Warrior');
            Math.random = () => 0.5; // no elites, no bosses in place of the monster
            const wrong = [], pool = getSpawnPool;
            currentFloor = 3;
            for (const t of ENEMY_TYPES) {
                getSpawnPool = () => [t];
                entities = [player];
                const e = spawnMonsterAt(30, 30, true);
                const art = MONSTER_ART[t.name];
                if (e && (art.w !== e.w * 24 || art.h !== e.h * 24)) wrong.push(t.name + ' ' + e.w + 'x' + e.h);
            }
            getSpawnPool = pool;
            return wrong;
        })()`);
        assertEqual([...report].join('; '), '');
    });

    it('prefixes do not change the picture, townsfolk have one too', () => {
        const game = loadGame();
        const names = game.run(`[['Elite Rat', 'Rat'], ['Bloodthirsty Elite Cave Troll', 'Cave Troll'], ['Insane The Butcher', 'The Butcher'], ['Mimic', 'Mimic'],
            ['Goblin Merchant', 'Goblin Merchant'], ['Dungeon Merchant', 'Dungeon Merchant'], ['Villager', 'Villager'], ['Beggar', 'Beggar'], ['Something Else', 'Unknown']]
            .filter(([name, art]) => monsterArtName({ name }) !== art).map(p => p[0])`);
        assertEqual([...names].join(), '');
        assertEqual(game.run(`monsterArtName({ name: 'Dread Gorgoth', baseName: 'Orc' })`), 'Orc');
    });

    it('every item has a picture', () => {
        const game = loadGame();
        const missing = game.run(`ITEM_DB.concat([{ type: 'gold', name: 'Gold Pile' }]).filter(i => itemArtKind(i) === 'bag' || !ITEM_ART[itemArtKind(i)]).map(i => i.name)`);
        assertEqual([...missing].join(), '');
        assertEqual(game.run(`[['Battle Axe', 'axe'], ['Heavy Crossbow', 'crossbow'], ['Long Bow', 'bow'], ['War Hammer', 'hammer'], ['Longsword', 'sword'], ['Paired Daggers', 'daggers']].filter(([n, k]) => itemArtKind(ITEM_DB.find(i => i.name === n)) !== k).length`), 0);
    });

    it('every tile of the town and of generated floors has a picture', () => {
        const game = loadGame();
        const unknown = game.run(`(() => {
            startGame('Mage');
            const drawn = new Set(['floor', 'wall', 'secret_wall', 'trap', 'shrine', ...Object.keys(MAP_ART.TILE_ART), ...Object.keys(MAP_ART.HOUSES)]), unknown = new Set(Object.keys(TOWN_BUILDINGS).filter(b => !MAP_ART.HOUSES[b]));
            for (const floor of [0, 0, 2, 3, 5, 5, 6, 8, 12, 14]) {
                currentFloor = floor;
                timeOfDay = floor === 0 && timeOfDay === 'Day' ? 'Night' : 'Day';
                if (floor) generateDungeon(); else generateTown();
                for (let x = 0; x < MAP_WIDTH; x++) for (let y = 0; y < MAP_HEIGHT; y++) {
                    if (!drawn.has(map[x][y].type)) unknown.add(map[x][y].type);
                    map[x][y].explored = map[x][y].visible = true;
                }
                for (let x = 0; x < MAP_WIDTH; x += 3) for (let y = 0; y < MAP_HEIGHT; y++) mapSprite(x, y);
            }
            return [...unknown];
        })()`);
        assertEqual([...unknown].join(), '');
    });

    it('walls do not show what is behind them', () => {
        const game = loadGame();
        const sides = game.run(`(() => {
            startGame('Rogue');
            currentFloor = 3; initMap(); player.hasESP = false;
            Object.assign(map[20][21], { type: 'floor', explored: true }); // seen, south of the wall
            Object.assign(map[20][19], { type: 'floor' });                 // a hidden room to the north
            return sidesKey(openSides(20, 20, (i, j) => !WALL_TILES.has(map[i][j].type)));
        })()`);
        assertEqual(sides, 's');
    });

    it('a click hits the tile under the pointer at every zoom', () => {
        const game = loadGame();
        const wrong = game.run(`(() => {
            startGame('Warrior');
            let wrong = 0;
            for (const zoom of [0.5, 1, 1.5, 2, 3]) {
                window.zoomScale = zoom; cameraX = 333.4; cameraY = 517.9;
                const v = getView();
                for (const [x, y] of [[13, 21], [10, 18], [16, 24]]) {
                    const at = tileAtCanvas(v.cx + (v.offsetX + (x + 0.5) * TILE_SIZE - v.cx) * v.zoom, v.cy + (v.offsetY + (y + 0.5) * TILE_SIZE - v.cy) * v.zoom);
                    if (at.x !== x || at.y !== y) wrong++;
                }
            }
            return wrong;
        })()`);
        assertEqual(wrong, 0);
    });

    it('drawing changes nothing in the game', () => {
        const game = loadGame();
        const same = game.run(`(() => {
            startGame('Warrior');
            currentFloor = 6; generateDungeon(); computeFOV(); render();
            let rolls = 0; const random = Math.random; Math.random = () => { rolls++; return random(); };
            const state = () => JSON.stringify([map, items, entities]);
            const before = state();
            for (const mode of ['tiles', 'ascii']) { window.renderMode = mode; render(); }
            Math.random = random;
            return before === state() && rolls === 0;
        })()`);
        assertEqual(same, true);
    });
});
