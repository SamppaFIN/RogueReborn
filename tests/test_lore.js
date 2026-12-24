/**
 * Rogue Reborn — Lore Tests
 * Every monster, item and fragment has a story, and all of them can be found in the game.
 */

function loreGame(setup = '') {
    const game = loadGame();
    game.run(`startGame('Warrior'); var logged = []; const log = logMessage; logMessage = (m, c) => { logged.push(m); log(m, c); }; ${setup}`);
    return game;
}

describe('Lore — Content', () => {
    const game = loadGame();

    it('every monster has a story in the bestiary', () => {
        const missing = game.get('ENEMY_TYPES.map(e => e.name).concat("Mimic").filter(n => !MONSTER_LORE[n])');
        assertEqual(missing.length, 0, `No story: ${missing.join(', ')}`);
    });

    it('every item has a story, also with prefixes and suffixes in its name', () => {
        const missing = game.get('ITEM_DB.filter(i => !getItemLore(i)).map(i => i.name)');
        assertEqual(missing.length, 0, `No story: ${missing.join(', ')}`);
        assertEqual(game.get(`getItemLore({ name: 'Cursed Vampiric Longsword of the Bear (+3)' })`), game.get(`ITEM_LORE['Longsword']`));
        assertEqual(game.get(`getItemLore({ name: 'Wand of Fire Bolts' })`), game.get(`ITEM_LORE['Wand of Fire Bolts']`));
    });

    it('stories belong to things that exist and are told only once', () => {
        const extra = game.get(`[...Object.keys(ITEM_LORE).filter(n => !ITEM_DB.some(i => i.name.includes(n))),
            ...Object.keys(MONSTER_LORE).filter(n => n !== 'Mimic' && !getEnemyTemplate(n))]`);
        assertEqual(extra.length, 0, `Not in the game: ${extra.join(', ')}`);
        const texts = game.get('[...Object.values(ITEM_LORE), ...Object.values(MONSTER_LORE), ...Object.values(LORE_FRAGMENTS).map(f => f.text)]');
        assertEqual(new Set(texts).size, texts.length);
        assert(texts.every(t => t.length > 15));
    });

    it('every fragment is complete and has a source: altars and notes, a quest, or the last enemy', () => {
        const broken = game.get(`Object.entries(LORE_FRAGMENTS).filter(([id, f]) => !f.title || !f.text || !/^#[0-9a-f]{6}$/.test(f.color)).map(([id]) => id)`);
        assertEqual(broken.length, 0, `Broken: ${broken.join(', ')}`);
        const unreachable = game.get(`Object.keys(LORE_FRAGMENTS).filter(id => !RANDOM_LORE_POOL.includes(id) && id !== 'lore_epilogue' &&
            ![...MAIN_ARC, ...SIDE_QUESTS].some(q => q.loreUnlock === id))`);
        assertEqual(unreachable.length, 0, `Cannot be found: ${unreachable.join(', ')}`);
    });

    it('every quest tells an existing story as part of its reward', () => {
        const bad = game.get('[...MAIN_ARC, ...SIDE_QUESTS].filter(q => !LORE_FRAGMENTS[q.loreUnlock]).map(q => q.id)');
        assertEqual(bad.length, 0, `No story: ${bad.join(', ')}`);
    });
});

describe('Lore — Discovery', () => {
    it('unread stories come first and none is from a deeper floor', () => {
        const game = loreGame('for (var i = 0; i < 200; i++) { var id = pickLore(3); if (!player.discoveredLore.includes(id)) player.discoveredLore.push(id); }');
        const [found, available] = game.get('[player.discoveredLore, RANDOM_LORE_POOL.filter(id => LORE_FRAGMENTS[id].minFloor <= 3)]');
        assertEqual(found.length, available.length);
        assert(found.every(id => available.includes(id)));
        for (const floor of [1, 3, 8, 20]) {
            const fresh = loreGame(`for (const id of RANDOM_LORE_POOL.filter(id => LORE_FRAGMENTS[id].minFloor <= ${floor})) discoverLore(pickLore(${floor}));`);
            assertEqual(fresh.get('new Set(player.discoveredLore).size'), fresh.get(`RANDOM_LORE_POOL.filter(id => LORE_FRAGMENTS[id].minFloor <= ${floor}).length`));
        }
    });

    it('a scattered note gives a new story to the journal without stopping the game', () => {
        const game = loreGame(`currentFloor = 4; entities = [player]; items = [{ ...ITEM_DB.find(i => i.effect === 'lore_note'), x: player.x, y: player.y }]; collectItems(player.x, player.y);`);
        assertEqual(game.get('[player.discoveredLore.length, items.length, player.inventory.some(i => i.effect === "lore_note"), gameState]').join(), '1,0,false,PLAYING');
    });

    it('the journal shows the found stories in order and how many there are', () => {
        const game = loreGame(`discoverLore('lore_nameless'); discoverLore('lore_miners'); openQuestJournal();`);
        const html = game.elements['lore-list'].innerHTML;
        assert(html.indexOf('The Page Without a Name') > html.indexOf('Miner') && html.includes('Miner'));
        assertEqual(game.elements['lore-count'].innerText, `(2/${game.get('Object.keys(LORE_FRAGMENTS).length')})`);
        game.fire('keydown', { key: 'Escape' });
        assertEqual(game.get('gameState'), 'PLAYING');
    });

    it('caves have altars too, and the stairs stay reachable', () => {
        const game = loreGame('currentFloor = 3; var altars = 0, blocked = 0;');
        game.run(`for (let i = 0; i < 40; i++) { player.floorSeed = i; generateCave(); let end;
            for (let x = 0; x < MAP_WIDTH; x++) for (let y = 0; y < MAP_HEIGHT; y++) { if (map[x][y].type === 'lore_altar') altars++; if (map[x][y].type === 'stairs_down') end = [x, y]; }
            if (!findPath(player.x, player.y, end[0], end[1], true, true).length) blocked++; }`);
        assertGreater(game.get('altars'), 2);
        assertEqual(game.get('blocked'), 0);
    });

    it('a level-up during the altar is not lost behind the story', () => {
        const game = loreGame(`currentFloor = 2; player.xp = player.nextXp - 1; map[5][5] = { type: 'lore_altar', char: '&' }; map[6][5] = { type: 'floor' };
            entities = [player]; player.x = 6; player.y = 5; player.energy = 100; attemptAction(player, { type: 'move', dx: -1, dy: 0 });`);
        assertEqual(game.get('gameState'), 'LORE');
        game.run('closeLore()');
        assertEqual(game.get('gameState'), 'LEVEL_UP');
    });

    it('the last enemy tells the epilogue', () => {
        const game = loreGame(`currentFloor = 20; const t = getEnemyTemplate('The Nameless One'); const e = new Entity(player.x + 1, player.y, t.char, t.color, t.name, 1, 1, 0, 1); entities = [player, e];
            handleMonsterDeath(e);`);
        assert(game.get('player.discoveredLore.includes("lore_epilogue")'));
        assertEqual(game.elements.loreTitle.innerText, game.get('LORE_FRAGMENTS.lore_epilogue.title'));
    });
});

describe('Lore — Item window', () => {
    it('shows the same story every time, for equipped items too', () => {
        const game = loreGame(`player.inventory = [{ ...ITEM_DB.find(i => i.name === 'Dagger'), identified: true }]; showLore(0);`);
        assertEqual(game.elements.loreText.innerText, game.get('ITEM_LORE.Dagger'));
        game.run(`player.equipment.weapon = player.inventory.pop(); openItemModal('weapon'); showLore('weapon');`);
        assertEqual(game.elements.loreText.innerText, game.get('ITEM_LORE.Dagger'));
        assertEqual(game.elements.btnItemLore.style.display, 'inline-block');
    });

    it('does not reveal an unidentified potion', () => {
        const game = loreGame(`player.inventory = [{ ...ITEM_DB.find(i => i.name === 'Potion of Poison') }]; delete identifiedTypes['Potion of Poison']; showLore(0);`);
        assert(!game.elements.loreText.innerText.includes('vintage'));
        game.run(`identifiedTypes['Potion of Poison'] = true; showLore(0);`);
        assertEqual(game.elements.loreText.innerText, game.get(`ITEM_LORE['Potion of Poison']`));
    });

    it('the bestiary counts Elite and prefixed monsters as their own kind, with a story', () => {
        const game = loreGame(`const e = new Entity(player.x + 1, player.y, 'o', '#fff', 'Blood Elite Orc', 1, 1, 0, 1); e.baseName = 'Orc'; e.baseXP = 1; entities = [player, e]; currentFloor = 2; handleMonsterDeath(e); openBestiary();`);
        assertEqual(game.get('Object.keys(player.killsByType).join()'), 'Orc');
        assert(game.elements.bestiaryList.innerHTML.includes(game.get('MONSTER_LORE.Orc')));
    });
});
