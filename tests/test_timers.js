/**
 * Rogue Reborn — Status Timer Tests
 * Buffs last a number of player turns: they run out in play and stand still in menus.
 */

function startIn(className) {
    const game = loadGame();
    game.run(`startGame('${className}'); entities = [player]; player.energy = ENERGY_THRESHOLD;`);
    return game;
}

function use(game, effect) {
    game.run(`player.inventory.push({ ...ITEM_DB.find(i => i.effect === '${effect}' && !i.equip) });
        useItem(player.inventory.length - 1);`);
}

// Each turn: act (spend energy), then let heartbeats refill it
function playTurns(game, turns) {
    game.run(`for (let i = 0; i < ${turns}; i++) {
        player.energy -= ENERGY_THRESHOLD;
        while (player.energy < ENERGY_THRESHOLD) runLogicalTick();
    }`);
}

// Animation frames, 100 ms apart so that every one of them is also a heartbeat
function runFrames(game, frames) {
    game.run(`for (let i = 0; i < ${frames}; i++) gameLoop(lastTime + 100);`);
}

describe('Timers — Buffs', () => {
    it('every buff runs out in play', () => {
        const game = startIn('Warrior');
        const timers = game.get('STATUS_TIMERS.filter(s => s.message).map(s => s.timer)');
        ['speed_boost', 'invisibility', 'heroism', 'bless', 'rune_protect', 'magic_lamp', 'berserk', 'sanctuary', 'resist_ice',
            'temp_maxhp', 'confuse_self', 'blind_self', 'slow'].forEach(e => use(game, e));
        game.run('player.vanishTimer = 15; player.combatSurgeTimer = 20; player.shieldWallTimer = 20; player.frostArmorTimer = 25; player.poisonBladeTimer = 30;');
        timers.forEach(t => assertGreater(game.get(`player.${t}`), 0, `${t} did not start`));

        playTurns(game, 5);
        assertEqual(game.get('player.heroismTimer'), 10, 'Heroism should have 10 of 15 turns left after 5 turns');

        playTurns(game, 100);
        timers.forEach(t => assertEqual(game.get(`player.${t}`), 0, `${t} never ran out`));
        assertEqual(game.get('player.runeProtectAmount'), 0);
        assertEqual(game.get('player.maxHp'), 40, 'Fortitude should give back the extra max HP');
    });

    for (const [effect, bonus] of [['heroism', 5], ['bless', 2]]) {
        it(`${effect} gives +${bonus} ATK and DEF only while it lasts`, () => {
            const game = startIn('Warrior');
            const [atk, def] = game.get('[getEffectiveAtk(), getEffectiveDef()]');
            use(game, effect);
            assertEqual(String(game.get('[getEffectiveAtk(), getEffectiveDef()]')), String([atk + bonus, def + bonus]));
            playTurns(game, 21);
            assertEqual(String(game.get('[getEffectiveAtk(), getEffectiveDef()]')), String([atk, def]));
        });
    }

    it('nothing happens to a player who stands still', () => {
        const game = startIn('Warrior');
        runFrames(game, 20); // fill the energy bar
        use(game, 'heroism');
        game.run('player.poisonTimer = 60; player.hp = 20;');
        const state = '[player.heroismTimer, player.poisonTimer, player.hp, player.food]';
        const before = game.get(state);
        game.run('for (let i = 0; i < 3500; i++) runLogicalTick();'); // about 3 minutes
        assertEqual(String(game.get(state)), String(before));
    });

    it('nothing advances while a menu is open', () => {
        const game = startIn('Warrior');
        use(game, 'heroism');
        game.run('player.poisonTimer = 60; player.hp = 40; openInventory();');
        const before = game.get('[player.heroismTimer, player.poisonTimer, player.hp]');
        runFrames(game, 200);
        assertEqual(String(game.get('[player.heroismTimer, player.poisonTimer, player.hp]')), String(before));
    });
});

describe('Timers — Autoplay', () => {
    it('the world is paused while autoplay is in the level-up menu', () => {
        const game = startIn('Warrior');
        use(game, 'heroism');
        game.run(`Date.now = () => 1000; toggleAutoPlay(true); player.skillPoints = 1; openLevelUpModal();
            spawnMonsterAt(player.x + 1, player.y);`);
        const state = '[player.energy, player.hp, player.heroismTimer, entities[1].energy]';
        const before = game.get(state);
        runFrames(game, 50);
        assertEqual(String(game.get(state)), String(before));

        game.run('Date.now = () => 2000');
        runFrames(game, 1);
        assertEqual(game.get('gameState'), 'PLAYING', 'Autoplay should have spent the point and continued');
        assertEqual(game.get('player.stats.str + player.stats.dex'), 21);
    });
});

describe('Timers — Haste', () => {
    for (const className of ['Warrior', 'Mage', 'Rogue']) {
        it(`speeds up the ${className} and then returns to normal speed`, () => {
            const game = startIn(className);
            const before = game.get('getEffectiveSpeed()');
            use(game, 'speed_boost');
            assertEqual(game.get('getEffectiveSpeed()'), before + 6);
            use(game, 'speed_boost'); // a second potion extends the effect
            assertEqual(game.get('getEffectiveSpeed()'), before + 6);
            playTurns(game, 45);
            assertEqual(game.get('getEffectiveSpeed()'), before);
        });
    }
});
