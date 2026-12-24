/**
 * Rogue Reborn — Skill Tree Tests
 * Every skill that costs points must do what its description says.
 */

function openRoom(className, ...skills) {
    const game = loadGame();
    game.run(`startGame('${className}'); currentFloor = 3; entities = [player]; items = []; window.floorHazard = null;
        for (let x = 0; x < MAP_WIDTH; x++) for (let y = 0; y < MAP_HEIGHT; y++) {
            const open = x > 5 && x < 35 && y > 5 && y < 35;
            map[x][y] = { type: open ? 'floor' : 'wall', char: open ? CHARS.FLOOR : CHARS.WALL, visible: false, explored: open };
        }
        player.x = 20; player.y = 20; player.energy = ENERGY_THRESHOLD; player.level = 10; player.skillPoints = 20;
        for (const id of ${JSON.stringify(skills)}) unlockSkill(id);
        computeFOV(); updateUI();`);
    return game;
}

function putMonster(game, x, y, props = {}) {
    game.run(`{ const e = new Entity(${x}, ${y}, 'o', '#fff', 'Test Orc', 500, 10, 0, 10); e.maxHp = 500; e.sleeping = false;
        entities.push(Object.assign(e, ${JSON.stringify(props)})); computeFOV(); }`);
}

function pass(game, turns) {
    game.run(`for (let i = 0; i < ${turns} && gameState === 'PLAYING'; i++) {
        player.energy -= ENERGY_THRESHOLD;
        while (player.energy < ENERGY_THRESHOLD && gameState === 'PLAYING') { player.lastAttackedBy = null; runLogicalTick(); }
    }`);
}

describe('Skill points', () => {
    it('points from a level-up can be saved and spent on a skill later', () => {
        const game = loadGame();
        game.run("startGame('Warrior'); addXp(50);");
        assertEqual(game.get('gameState'), 'LEVEL_UP');
        game.run('closeLevelUpModal();');
        assertEqual(game.get('[gameState, player.level, player.skillPoints]').join(), 'PLAYING,2,1');
        game.run("openSkillMenu(); unlockSkill('toughness'); closeSkillMenu();");
        assertEqual(game.get('[gameState, player.skillPoints, player.maxHp, hasSkill("toughness")]').join(), 'PLAYING,0,60,true');
    });

    it('the skill tree opens from the level-up window and raises attributes too', () => {
        const game = loadGame();
        game.run("startGame('Mage'); addXp(50); openSkillMenu(); spendSkillPoint('int');");
        assertEqual(game.get('[gameState, player.stats.int, player.skillPoints]').join(), 'SKILL_MENU,11,0');
        assertEqual(game.get("document.getElementById('levelUpModal').classList.contains('active')"), false);
    });

    it('a skill needs its level and its points, and is learned once', () => {
        const game = loadGame();
        game.run("startGame('Warrior'); player.skillPoints = 5; unlockSkill('war_cry');");
        assertEqual(game.get('hasSkill("war_cry")'), false);
        game.run("player.level = 5; player.skillPoints = 1; unlockSkill('shield_wall');");
        assertEqual(game.get('hasSkill("shield_wall")'), false);
        game.run("player.skillPoints = 5; unlockSkill('shield_wall'); unlockSkill('shield_wall');");
        assertEqual(game.get('player.skillPoints'), 3);
    });

    it('levels from quest rewards give the same point and perk as levels from kills', () => {
        const game = loadGame();
        game.run("startGame('Rogue'); globalThis.speedBefore = player.speed; player.xp = 170; gainLevels();");
        assertEqual(game.get('[player.level, player.skillPoints, player.speed - speedBefore]').join(), '4,3,2');
    });

    it('autoplay learns passive skills', () => {
        const game = loadGame();
        game.run("startGame('Warrior'); player.level = 3; player.skillPoints = 1; toggleAutoPlay(true); openLevelUpModal(); window._levelUpOpenedTime = 1; processAutoPlay();");
        assertEqual(game.get('hasSkill("toughness")'), true);
    });
});

describe('Active skills', () => {
    for (const className of ['Warrior', 'Mage', 'Rogue']) {
        it(`${className}: E and C work only when learned, then need their cooldown`, () => {
            for (const key of ['E', 'C']) {
                const skill = loadGame().get(`SKILL_TREES.${className}.skills.find(s => s.key === '${key}')`);
                const use = `useSkill('${key}'); if (gameState === 'TARGETING') executeTargetSpell();`;
                const novice = openRoom(className);
                putMonster(novice, 21, 20);
                novice.run(use);
                assertEqual(novice.get('[player.energy, JSON.stringify(player.skillCooldowns)]').join(), '100,{}', `${skill.id} worked without learning`);

                const game = openRoom(className, skill.id);
                putMonster(game, 21, 20, { atk: 0 });
                game.run(use);
                assertEqual(game.get(`[player.energy, player.skillCooldowns.${skill.id}]`).join(), `0,${skill.cooldown}`);
                pass(game, 3);
                // Using the skill took a turn as well
                assertEqual(game.get(`player.skillCooldowns.${skill.id}`), skill.cooldown - 4);
                if (skill.id === 'shield_wall') continue; // using it again lowers it
                const before = game.get(`player.skillCooldowns.${skill.id}`);
                game.run(use);
                assertEqual(game.get(`player.skillCooldowns.${skill.id}`), before, `${skill.id} ignored its cooldown`);
            }
        });
    }

    it('War Cry slows and weakens near enemies for 15 turns, but not bosses', () => {
        const game = openRoom('Warrior', 'war_cry');
        putMonster(game, 23, 20);
        putMonster(game, 24, 20);
        putMonster(game, 20, 18, { miniBoss: true });
        game.run("useSkill('E');");
        assertEqual(game.get('entities.slice(1).map(e => [monsterSpeed(e), monsterAtk(e)].join("/"))').join(), '7/8,10/10,10/10');
        pass(game, 15);
        assertEqual(game.get('[monsterSpeed(entities[1]), monsterAtk(entities[1])]').join(), '10,10');
    });

    it('War Cry without anyone to hear it costs nothing', () => {
        const game = openRoom('Warrior', 'war_cry');
        game.run("useSkill('E');");
        assertEqual(game.get('[player.energy, player.skillCooldowns.war_cry || 0]').join(), '100,0');
    });

    it('Shield Wall gives +6 DEF, stops walking but not fighting, and can be lowered', () => {
        const game = openRoom('Warrior', 'shield_wall');
        const def = game.get('getEffectiveDef()');
        putMonster(game, 21, 20, { atk: 0 });
        game.run("useSkill('C'); player.energy = 100;");
        assertEqual(game.get('getEffectiveDef()'), def + 6);
        game.run("attemptAction(player, { type: 'move', dx: -1, dy: 0 });");
        assertEqual(game.get('[player.x, player.energy]').join(), '20,100');
        game.run("attemptAction(player, { type: 'move', dx: 1, dy: 0 });");
        assertGreater(500, game.get('entities[1].hp'));
        game.run("useSkill('C'); attemptAction(player, { type: 'move', dx: -1, dy: 0 });");
        assertEqual(game.get('[player.x, getEffectiveDef()]').join(), `19,${def}`);
    });

    it('Frost Armor gives +4 DEF and slows whoever hits', () => {
        const game = openRoom('Mage', 'frost_armor');
        const def = game.get('getEffectiveDef()');
        putMonster(game, 21, 20);
        game.run("useSkill('E'); combat(entities[1], player);");
        assertEqual(game.get('[getEffectiveDef(), monsterSpeed(entities[1])]').join(), `${def + 4},7`);
        pass(game, 25);
        assertEqual(game.get('getEffectiveDef()'), def);
    });

    it('Arcane Blast pierces three tiles in the aimed direction and stops at walls', () => {
        const game = openRoom('Mage', 'arcane_blast');
        [21, 22, 23, 24].forEach(x => putMonster(game, x, 20));
        putMonster(game, 20, 21);
        const dmg = game.get('getEffectiveAtk() * 2 + player.level * 2');
        game.run("useSkill('C'); targetX = 21; targetY = 20; executeTargetSpell();");
        assertEqual(game.get('entities.slice(1).map(e => 500 - e.hp)').join(), [dmg, dmg, dmg, 0, 0].join());

        const walled = openRoom('Mage', 'arcane_blast');
        putMonster(walled, 22, 20);
        walled.run("map[21][20].type = 'wall'; useSkill('C'); targetX = 22; targetY = 20; executeTargetSpell();");
        assertEqual(walled.get('entities[1].hp'), 500);
    });

    it('Poison Blade poisons with the next 5 hits: 3 damage on 5 monster turns, bosses too', () => {
        const game = openRoom('Rogue', 'poison_blade');
        putMonster(game, 21, 20, { atk: 0, miniBoss: true });
        game.run("useSkill('E'); combat(player, entities[1]);");
        assertEqual(game.get('player.poisonBladeHits'), 4);
        const before = game.get('entities[1].hp');
        game.run('for (let i = 0; i < 9; i++) processMonsterStatus(entities[1]);');
        assertEqual(game.get('entities[1].hp'), before - 15);
        game.run('for (let i = 0; i < 4; i++) combat(player, entities[1]); entities[1].venomTimer = 0; combat(player, entities[1]);');
        assertEqual(game.get('[player.poisonBladeTimer, entities[1].venomTimer]').join(), '0,0');
    });

    it('Smoke Bomb hides the Rogue and blinds near enemies', () => {
        const game = openRoom('Rogue', 'smoke_bomb');
        putMonster(game, 22, 20);
        putMonster(game, 23, 20);
        game.run("useSkill('C');");
        assertEqual(game.get('[isPlayerHidden(), entities[1].blindTimer, entities[2].blindTimer || 0]').join(), 'true,3,0');
        pass(game, 10);
        assertEqual(game.get('isPlayerHidden()'), false);
    });

    it('a level-up or death caused by a skill is not overwritten', () => {
        const mage = openRoom('Mage');
        putMonster(mage, 25, 20, { hp: 1, baseXP: 9999 });
        mage.run('player.nextXp = 100; useClassSkill(); executeTargetSpell();');
        assertEqual(mage.get('gameState'), 'LEVEL_UP');
        const careless = openRoom('Mage');
        careless.run('player.hp = 1; useClassSkill(); executeTargetSpell();');
        assertEqual(careless.get('gameState'), 'PLAYER_DEAD');
    });

    it('autoplay aims Fireball at the monster', () => {
        const game = openRoom('Mage');
        putMonster(game, 24, 20);
        game.run('window.isAutoPlayActive = true; globalThis.hp0 = player.hp; useClassSkill(); targetX = player.x; targetY = player.y; processAutoPlay();');
        assertEqual(game.get('player.hp'), game.get('hp0'));
        assertGreater(500, game.get('entities[1].hp'));
    });
});

describe('Passive skills', () => {
    it('Toughness, Iron Skin and Nimble raise the stats', () => {
        const warrior = openRoom('Warrior');
        const [hp, def] = warrior.get('[player.maxHp, getEffectiveDef()]');
        warrior.run("unlockSkill('toughness'); unlockSkill('iron_skin');");
        assertEqual(warrior.get('[player.maxHp, getEffectiveDef()]').join(), [hp + 15, def + 2].join());
        const rogue = openRoom('Rogue');
        const speed = rogue.get('getEffectiveSpeed()');
        rogue.run("unlockSkill('nimble');");
        assertEqual(rogue.get('getEffectiveSpeed()'), speed + 3);
    });

    it('Berserker Rage gives +5 ATK only below 25% HP', () => {
        const game = openRoom('Warrior', 'berserker');
        const atk = game.get('getEffectiveAtk()');
        game.run('player.maxHp = 100; player.hp = 25;');
        assertEqual(game.get('getEffectiveAtk()'), atk);
        game.run('player.hp = 24;');
        assertEqual(game.get('getEffectiveAtk()'), atk + 5);
    });

    it('Mana Well adds 20% and INT adds to all spell damage', () => {
        const game = openRoom('Mage');
        assertEqual(game.get('spellDamage(50)'), 50);
        game.run("unlockSkill('mana_well');");
        assertEqual(game.get('spellDamage(50)'), 60);
        game.run('player.stats.int = 20;');
        assertEqual(game.get('spellDamage(50)'), 66);
    });

    it('Quick Cast shortens every skill cooldown by 30%', () => {
        const game = openRoom('Mage', 'quick_cast', 'frost_armor');
        game.run("useSkill('E'); executeFireball(25, 25);");
        assertEqual(game.get('[player.skillCooldowns.frost_armor, player.skillCooldown]').join(), '35,42');
    });

    it('Arcane Shield negates about 15% of monster attacks', () => {
        const game = openRoom('Mage', 'arcane_shield');
        const blocked = game.get("(() => { let n = 0; for (let i = 0; i < 4000; i++) if (reduceIncomingDamage(10, { name: 'x' }) === 0) n++; return n; })()") / 4000;
        assert(blocked > 0.12 && blocked < 0.18, `Blocked ${blocked}`);
    });

    it('Treasure Sense doubles gold from the floor', () => {
        const game = openRoom('Rogue', 'treasure_sense');
        game.run("player.gold = 0; items.push({ x: 20, y: 20, type: 'gold', amount: 30 }); collectItems(20, 20);");
        assertEqual(game.get('player.gold'), 60);
    });

    it('Assassinate raises Backstab from 2x to 3x', () => {
        const hit = skills => {
            const game = openRoom('Rogue', ...skills);
            putMonster(game, 21, 20, { hp: 5000, sleeping: true });
            // No crits, no spread
            game.run('Math.random = () => 0.5; combat(player, entities[1]);');
            return 5000 - game.get('entities[1].hp');
        };
        assertEqual(hit(['assassinate']) / hit([]), 1.5);
    });
});

describe('Skill tree and saving', () => {
    it('skills, cooldowns and spare points survive save and load', () => {
        const before = openRoom('Warrior', 'war_cry', 'shield_wall');
        before.run("useSkill('C'); player.skillPoints = 4; saveGame();");
        const after = loadGame(before.storage);
        after.run('loadGame();');
        assertEqual(after.get('[hasSkill("war_cry"), player.skillCooldowns.shield_wall, player.shieldWallTimer, player.skillPoints]').join(), 'true,60,20,4');
    });

    it('every skill has a description, and the ones to learn have a price', () => {
        const skills = loadGame().get('Object.values(SKILL_TREES).flatMap(t => t.skills)');
        assertEqual(skills.length, 18);
        skills.forEach(s => assert(s.description && s.effect && (s.unlocked || s.cost > 0), s.id));
        const known = loadGame().get('Object.keys(ACTIVE_SKILLS)');
        skills.filter(s => s.type === 'active' && !s.unlocked).forEach(s => assert(known.includes(s.id) && s.cooldown > 0, `${s.id} has no code`));
    });
});
