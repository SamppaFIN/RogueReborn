/**
 * Rogue Reborn — Status effects
 * Player status timers, protection from hits, equipment bonuses, resting, monster status
 * effects and the potion/scroll/wand effects that are not handled directly in useItem().
 */

// --- Status timers ---

/**
 * Every timed status of the player, in turns. Shown in the status HUD with `label` and the turns left
 * (or the value of the player field `shows`).
 * `manual` timers are counted down where their effect happens; the rest in tickStatusTimers().
 */
const STATUS_TIMERS = [
    { timer: 'poisonTimer', label: '☠ POISONED', color: '#27ae60', manual: true },
    { timer: 'regenBoost', label: '♥ REGEN', color: '#2ecc71', manual: true },
    { timer: 'paralyzedTimer', label: '🔒 PARALYZED', color: '#e0c080', manual: true },
    { timer: 'paralyzeImmuneTimer' },
    { timer: 'confusedTimer', label: '? CONFUSED', color: '#9b59b6', message: 'Your head clears.' },
    { timer: 'blindTimer', label: '👁 BLIND', color: '#888', message: 'Your vision returns.', onEnd: () => computeFOV() },
    { timer: 'slowedTimer', label: '🐌 SLOWED', color: '#3498db', message: 'You move at your normal pace again.' },
    { timer: 'combatSurgeTimer', label: '⚡ SURGE', color: '#f1c40f', message: 'Combat Surge fades.' },
    { timer: 'berserkTimer', label: '😡 BERSERK', color: '#e74c3c', message: 'Your berserk rage subsides.' },
    { timer: 'vanishTimer', label: '👤 HIDDEN', color: '#95a5a6', message: 'You emerge from the shadows.' },
    { timer: 'invisibleTimer', label: '👤 INVISIBLE', color: '#95a5a6', message: 'You become visible.' },
    { timer: 'hasteTimer', label: '💨 HASTE', color: '#66fcf1', message: 'Haste fades.', onEnd: () => { player.hasteBonus = 0; } },
    { timer: 'shieldWallTimer', label: '🛡 SHIELD WALL', color: '#85c1e9', message: 'You lower your shield.' },
    { timer: 'frostArmorTimer', label: '❄ FROST ARMOR', color: '#85c1e9', message: 'Your frost armor melts.' },
    { timer: 'poisonBladeTimer', label: '☠ VENOM', shows: 'poisonBladeHits', color: '#2ecc71', message: 'The venom on your blade dries up.', onEnd: () => { player.poisonBladeHits = 0; } },
    { timer: 'heroismTimer', label: '⚔ HEROISM', color: '#e67e22', message: 'Heroism fades.' },
    { timer: 'blessTimer', label: '✨ BLESSED', color: '#f39c12', message: 'Blessing fades.' },
    { timer: 'runeProtectTimer', label: '🛡 RUNE', color: '#66fcf1', message: 'Rune of Protection fades.', onEnd: () => { player.runeProtectAmount = 0; } },
    { timer: 'sanctuaryTimer', label: '✝ SANCTUARY', color: '#f1c40f', message: 'The holy light fades.' },
    { timer: 'iceResistTimer', label: '❄ ICE RESIST', color: '#85c1e9', message: 'You feel the cold again.' },
    { timer: 'fortitudeTimer', label: '💪 FORTITUDE', color: '#f39c12', message: 'Your extra vitality fades.', onEnd: endFortitude },
    { timer: 'lightTimer', label: '💡 LIGHT', color: '#f1c40f', message: 'Light fades.', onEnd: () => computeFOV() }
];

function tickStatusTimers() {
    for (const status of STATUS_TIMERS) {
        if (status.manual || !(player[status.timer] > 0)) continue;
        player[status.timer]--;
        if (player[status.timer] === 0) {
            if (status.onEnd) status.onEnd();
            if (status.message) logMessage(status.message, 'hint');
        }
    }
    // Slowed and weakened monsters recover on the player's clock, not at their own (slowed) pace
    for (const e of entities) {
        if (e.slowTimer > 0) e.slowTimer--;
        if (e.weakTimer > 0) e.weakTimer--;
    }
}

const AILMENT_TIMERS = ['poisonTimer', 'confusedTimer', 'blindTimer', 'paralyzedTimer', 'slowedTimer'];

function hasAilment() {
    return AILMENT_TIMERS.some(timer => player[timer] > 0);
}

function cureAilments() {
    AILMENT_TIMERS.forEach(timer => { player[timer] = 0; });
    computeFOV(); // sight may have returned
}

function endFortitude() {
    player.maxHp -= player.fortitudeHp || 0;
    player.fortitudeHp = 0;
    player.hp = Math.min(player.hp, player.maxHp);
}

// --- Equipment ---

function equippedItems() {
    return Object.values(player.equipment).filter(Boolean);
}

function hasEquipEffect(effect) {
    return equippedItems().some(i => i.effect === effect);
}

/** Sum of the given item properties over worn, unbroken gear. The ranged slot only counts when firing. */
function equipmentBonus(...properties) {
    let sum = 0;
    for (const [slot, item] of Object.entries(player.equipment)) {
        if (!item || slot === 'ranged' || item.durability <= 0) continue;
        for (const property of properties) sum += item[property] || 0;
    }
    return sum;
}

/** Keeps maxHp in step with worn gear. player.gearMaxHp is the share of maxHp that comes from gear. */
function syncGearMaxHp() {
    const base = player.maxHp - (player.gearMaxHp || 0);
    const gear = Math.max(10 - base, equipmentBonus('maxHpBonus') - equipmentBonus('maxHpPenalty'));
    if (gear === (player.gearMaxHp || 0)) return;
    player.maxHp = base + gear;
    player.gearMaxHp = gear;
    player.hp = Math.min(player.hp, player.maxHp);
}

function resistsElement(element) {
    return hasEquipEffect('resist_' + element) || (element === 'ice' && player.iceResistTimer > 0);
}

// --- Harmful effects on the player ---

function interruptAutoActions() {
    isAutoRunning = false;
    isAutoExploring = false;
    activePath = null;
    bufferedAction = null;
    window._autoplayCachedPath = null;
    stopResting();
}

/** Returns false if the player resists. Cannot be renewed until a few turns after it ends, so no stun-lock. */
function paralyzePlayer(turns) {
    if (player.paralyzedTimer > 0 || player.paralyzeImmuneTimer > 0 || hasEquipEffect('resist_para')) return false;
    player.paralyzedTimer = turns;
    interruptAutoActions();
    return true;
}

/** Called instead of an action when the player has the energy to act but is paralyzed. */
function loseParalyzedTurn() {
    player.energy -= ENERGY_THRESHOLD;
    player.paralyzedTimer--;
    if (player.paralyzedTimer === 0) {
        player.paralyzeImmuneTimer = 5;
        logMessage('You can move again!', 'magic');
    }
}

/** True (with a message) if the player tries to act while paralyzed. */
function blockedByParalysis() {
    if (!(player.paralyzedTimer > 0)) return false;
    logMessage("You are paralyzed and cannot act!", 'damage');
    return true;
}

/** Returns false if the player resists. Hits renew the confusion instead of piling it up. */
function confusePlayer(turns) {
    if (hasEquipEffect('resist_confuse')) return false;
    player.confusedTimer = Math.max(player.confusedTimer || 0, turns);
    return true;
}

function slowPlayer(turns) {
    player.slowedTimer = Math.max(player.slowedTimer || 0, turns);
}

function castEyeRay(caster) {
    const ray = ['slow', 'confuse', 'blind'][Math.floor(Math.random() * 3)];
    let hit = true;
    if (ray === 'slow') slowPlayer(8);
    if (ray === 'confuse') hit = confusePlayer(4);
    if (ray === 'blind') {
        player.blindTimer = Math.max(player.blindTimer || 0, 4);
        computeFOV();
    }
    const effects = { slow: 'slows you', confuse: 'clouds your mind', blind: 'burns your eyes' };
    logMessage(`${caster.name} stares at you. Its ray ${hit ? effects[ray] : 'finds no hold on your mind'}!`, hit ? 'damage' : 'magic');
    if (hit) spawnParticle(player.x, player.y, `${ray.toUpperCase()}!`, '#9b59b6');
}

function poisonPlayer(turns) {
    if (resistsElement('poison')) {
        logMessage('You resist the poison!', 'magic');
        return false;
    }
    player.poisonTimer = (player.poisonTimer || 0) + turns;
    return true;
}

const ALL_DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];

/** Half of a confused player's steps go in a random direction. */
function confusedMove(action) {
    if (!(player.confusedTimer > 0) || Math.random() >= 0.5) return action;
    const [dx, dy] = ALL_DIRECTIONS[Math.floor(Math.random() * ALL_DIRECTIONS.length)];
    // Planned paths start from where we meant to be
    activePath = null;
    isAutoRunning = false;
    window._autoplayCachedPath = null;
    return { ...action, dx, dy };
}

/** Evasion, warding, shields and runes against a monster's attack. Returns the damage that gets through. */
function reduceIncomingDamage(dmg, attacker) {
    if (hasSkill('arcane_shield') && Math.random() < skillEffect('arcane_shield').chance) {
        logMessage(`Your arcane shield stops ${attacker.name}'s attack!`, 'magic');
        spawnParticle(player.x, player.y, 'SHIELDED!', '#9b59b6');
        return 0;
    }
    if (hasEquipEffect('evasion') && Math.random() < 0.15) {
        logMessage(`You dodge ${attacker.name}'s attack!`, 'magic');
        spawnParticle(player.x, player.y, 'DODGE!', '#85c1e9');
        return 0;
    }
    if (hasEquipEffect('damage_reduction')) dmg = Math.max(1, Math.floor(dmg * 0.75));
    if (player.runeProtectTimer > 0 && player.runeProtectAmount > 0) {
        const absorbed = Math.min(dmg, player.runeProtectAmount);
        dmg -= absorbed;
        player.runeProtectAmount -= absorbed;
        spawnParticle(player.x, player.y, `RUNE ${absorbed}`, '#66fcf1');
        if (player.runeProtectAmount === 0) {
            player.runeProtectTimer = 0;
            logMessage('Your protective runes shatter!', 'damage');
        }
    }
    return dmg;
}

// --- Invisibility ---

function isPlayerHidden() {
    return player.invisibleTimer > 0 || player.vanishTimer > 0;
}

/** Hurting a monster gives the player away. */
function revealPlayer() {
    if (!isPlayerHidden()) return;
    player.invisibleTimer = 0;
    player.vanishTimer = 0;
    logMessage('Your attack gives you away!', 'hint');
}

// --- Monster status effects ---

/** Bosses shrug off status effects, except venom. Returns whether the monster was affected. */
function afflictMonster(e, timer, turns) {
    if (e.isTownNPC || e.isMerchant) return false;
    if ((e.miniBoss || e.bossPhases) && timer !== 'venomTimer') return false;
    e[timer] = Math.max(e[timer] || 0, turns);
    return true;
}

function monsterSpeed(e) {
    const speed = e.speed || 10;
    return e.slowTimer > 0 ? Math.max(2, speed - 3) : speed;
}

function monsterAtk(e) {
    return e.weakTimer > 0 ? Math.max(1, e.atk - 2) : e.atk;
}

function visibleMonstersInSight() {
    return entities.filter(e => !e.isPlayer && e.hp > 0 && !e.isTownNPC && !e.isMerchant && map[e.x][e.y].visible);
}

function openTilesAround(x, y) {
    return ALL_DIRECTIONS
        .map(([dx, dy]) => ({ dx, dy, x: x + dx, y: y + dy }))
        .filter(t => map[t.x] && map[t.x][t.y] && map[t.x][t.y].type === 'floor' && !getEntityAt(t.x, t.y));
}

function monsterStep(e, step) {
    attemptAction(e, step ? { type: 'move', dx: step.dx, dy: step.dy } : { type: 'wait' });
}

/** Runs before the normal monster AI. Returns true if a status effect decided this action. */
function processMonsterStatus(e) {
    const poison = (e.poisonTimer > 0 ? 1 : 0) + (e.venomTimer > 0 ? skillEffect('poison_blade').poisonDamage : 0);
    if (poison > 0) {
        if (e.poisonTimer > 0) e.poisonTimer--;
        if (e.venomTimer > 0) e.venomTimer--;
        e.hp -= poison;
        spawnParticle(e.x, e.y, `-${poison} POISON`, '#27ae60');
        if (e.hp <= 0) {
            handleMonsterDeath(e);
            return true;
        }
    }
    const active = {};
    for (const timer of ['paralyzedTimer', 'confusedTimer', 'fearTimer', 'blindTimer']) {
        active[timer] = e[timer] > 0;
        if (active[timer]) e[timer]--;
    }

    if (active.paralyzedTimer) {
        monsterStep(e, null);
        return true;
    }
    if (e.sleeping) return false;

    const distanceTo = t => Math.max(Math.abs(t.x - player.x), Math.abs(t.y - player.y));
    const dist = distanceTo(e);

    // Confused monsters stagger about; blinded ones only find a player next to them
    if (active.confusedTimer || (active.blindTimer && dist > 1)) {
        const steps = openTilesAround(e.x, e.y);
        if (dist <= 1) steps.push({ dx: player.x - e.x, dy: player.y - e.y });
        monsterStep(e, steps[Math.floor(Math.random() * steps.length)]);
        return true;
    }

    const repelled = player.sanctuaryTimer > 0 && dist <= 2 && !e.miniBoss && !e.bossPhases;
    if (active.fearTimer || repelled) {
        const away = openTilesAround(e.x, e.y).filter(t => distanceTo(t) > dist)[0];
        if (!away && !repelled) return false; // cornered: fights back
        monsterStep(e, away);
        return true;
    }
    return false;
}

// --- Resting ---

var isResting = false;
let restHp = 0; // HP on the previous resting turn

function restingWouldHelp() {
    return player.hp < player.maxHp || learnedActiveSkills().some(s => skillCooldownLeft(s) > 0) ||
        (player.mana !== undefined && player.mana < (player.maxMana || 0)) ||
        ['poisonTimer', 'confusedTimer', 'blindTimer'].some(t => player[t] > 0);
}

/** Reason why the player cannot rest now, or null. */
function restObstacle() {
    if (visibleMonstersInSight().some(e => !e.ambushHidden && !e.invisible)) return 'You cannot rest with a monster in sight!';
    if (player.food <= 500) return 'You are too hungry to rest.';
    if (map[player.x][player.y].type === 'gas') return 'You cannot rest in poison gas!';
    return null;
}

/** Wait turn after turn until recovered or disturbed. Any key or touch also stops it. */
function startResting() {
    if (gameState !== 'PLAYING' || window.isAutoPlayActive || blockedByParalysis()) return false;
    const obstacle = restObstacle() || (restingWouldHelp() ? null : 'You do not need rest.');
    if (obstacle) {
        logMessage(obstacle, 'hint');
        return false;
    }
    interruptAutoActions();
    isResting = true;
    restHp = player.hp;
    logMessage('You rest...', 'hint');
    return true;
}

function stopResting(message) {
    const wasResting = isResting;
    isResting = false;
    if (wasResting && message) logMessage(message, 'hint');
    return wasResting;
}

function restOneTurn() {
    let ending = restObstacle();
    if (player.hp < restHp) ending = 'Pain disturbs your rest!';
    if (!ending && !restingWouldHelp()) ending = 'You feel rested.';
    if (ending) {
        stopResting(ending);
        return;
    }
    restHp = player.hp;
    attemptAction(player, { type: 'wait' }, ACTION_COSTS.WAIT);
}

// --- Item effects ---

function raiseStat(item, stat, feeling) {
    player.stats[stat]++;
    spawnParticle(player.x, player.y, `${stat.toUpperCase()} +1!`, '#f1c40f');
    logMessage(`You drink ${getItemName(item)}. ${feeling}`, 'magic');
}

/** Effects by item.effect. A handler returns false if the item was not used up. */
const ITEM_EFFECTS = {
    berserk(item) {
        player.berserkTimer = (player.berserkTimer || 0) + 20;
        spawnParticle(player.x, player.y, 'BERSERK!', '#e74c3c');
        logMessage(`You drink ${getItemName(item)}. Rage fills you! (+10 ATK, +5 Speed, -5 DEF)`, 'magic');
    },

    restore_skill(item) {
        player.skillCooldown = 0;
        player.skillCooldowns = {};
        if (player.mana !== undefined) player.mana = player.maxMana || 30;
        spawnParticle(player.x, player.y, 'MANA!', '#3498db');
        logMessage(`You drink ${getItemName(item)}. Your power returns!`, 'magic');
    },

    temp_maxhp(item) {
        if (!player.fortitudeHp) {
            player.fortitudeHp = item.value;
            player.maxHp += item.value;
        }
        player.hp = Math.min(player.maxHp, player.hp + item.value);
        player.fortitudeTimer = (player.fortitudeTimer || 0) + 100;
        spawnParticle(player.x, player.y, `+${item.value} MaxHP`, '#f39c12');
        logMessage(`You drink ${getItemName(item)}. You feel sturdy as an oak!`, 'magic');
    },

    resist_ice(item) {
        player.iceResistTimer = (player.iceResistTimer || 0) + 100;
        spawnParticle(player.x, player.y, 'ICE RESIST!', '#85c1e9');
        logMessage(`You drink ${getItemName(item)}. The cold cannot touch you.`, 'magic');
    },

    perm_str(item) { raiseStat(item, 'str', 'You feel incredibly strong!'); },
    perm_int(item) { raiseStat(item, 'int', 'Your mind expands!'); },
    perm_dex(item) { raiseStat(item, 'dex', 'Your reflexes quicken!'); },

    mass_confuse(item) {
        const confused = visibleMonstersInSight().filter(e => afflictMonster(e, 'confusedTimer', 12));
        confused.forEach(e => spawnParticle(e.x, e.y, 'CONFUSED!', '#9b59b6'));
        logMessage(`You read ${getItemName(item)}! ${confused.length} enemies are confused.`, 'magic');
    },

    sanctuary(item) {
        player.sanctuaryTimer = (player.sanctuaryTimer || 0) + 10;
        spawnParticle(player.x, player.y, 'SANCTUARY!', '#f1c40f');
        logMessage(`You read ${getItemName(item)}. Holy light drives your enemies back!`, 'magic');
    },

    earthquake(item) {
        logMessage(`You read ${getItemName(item)}! The ground heaves!`, 'damage');
        spawnParticle(player.x, player.y, 'QUAKE!', '#d35400');
        for (const e of [...entities]) {
            if (e.isPlayer || e.hp <= 0 || e.isTownNPC || e.isMerchant) continue;
            if (Math.max(Math.abs(e.x - player.x), Math.abs(e.y - player.y)) > 5) continue;
            const dmg = spellDamage(15 + currentFloor + Math.floor(Math.random() * 11));
            e.hp -= dmg;
            spawnParticle(e.x, e.y, `-${dmg}`, '#d35400');
            if (e.hp <= 0) handleMonsterDeath(e);
            else afflictMonster(e, 'paralyzedTimer', 2);
        }
    },

    magic_map(item) {
        const solid = t => t.type === 'wall' || t.type === 'secret_wall';
        for (let x = 0; x < MAP_WIDTH; x++) {
            for (let y = 0; y < MAP_HEIGHT; y++) {
                if (solid(map[x][y])) continue;
                for (let nx = Math.max(0, x - 1); nx <= Math.min(MAP_WIDTH - 1, x + 1); nx++) {
                    for (let ny = Math.max(0, y - 1); ny <= Math.min(MAP_HEIGHT - 1, y + 1); ny++) map[nx][ny].explored = true;
                }
            }
        }
        spawnParticle(player.x, player.y, 'MAP!', '#2ecc71');
        logMessage(`You read ${getItemName(item)}. The layout of the level appears in your mind.`, 'magic');
    },

    acquirement(item) {
        const worthy = i => i.equip && !i.cursed && (i.minFloor || 1) <= Math.max(1, currentFloor);
        let pool = ITEM_DB.filter(i => worthy(i) && i.artifact);
        if (pool.length === 0) pool = ITEM_DB.filter(worthy).sort((a, b) => b.cost - a.cost).slice(0, 5);
        const gift = { ...pool[Math.floor(Math.random() * pool.length)], identified: true };
        items.push({ ...gift, x: player.x, y: player.y });
        spawnParticle(player.x, player.y, 'A GIFT!', '#1abc9c');
        logMessage(`You read ${getItemName(item)}. ${gift.name} appears at your feet!`, 'kill');
    },

    stone_to_mud(item) {
        const walls = currentFloor === 0 ? [] : ALL_DIRECTIONS
            .map(([dx, dy]) => ({ x: player.x + dx, y: player.y + dy }))
            .filter(t => t.x > 0 && t.x < MAP_WIDTH - 1 && t.y > 0 && t.y < MAP_HEIGHT - 1)
            .filter(t => ['wall', 'secret_wall'].includes(map[t.x][t.y].type));
        if (walls.length === 0) {
            logMessage('There is no rock here to turn to mud.', 'hint');
            return false;
        }
        for (const t of walls) Object.assign(map[t.x][t.y], { type: 'floor', char: CHARS.FLOOR, color: undefined });
        computeFOV();
        spawnParticle(player.x, player.y, 'MUD!', '#8d6e63');
        logMessage(`You zap ${getItemName(item)}. The rock around you melts into mud!`, 'magic');
    }
};

/** Returns true if the effect was handled here. */
function useItemEffect(index) {
    const item = player.inventory[index];
    const effect = ITEM_EFFECTS[item.effect];
    if (!effect) return false;

    identifiedTypes[item.name] = true;
    if (effect(item) !== false) {
        if (item.charges !== undefined) item.charges--;
        if (!(item.charges > 0)) {
            if (item.charges !== undefined) logMessage(`${item.name} crumbles.`, 'damage');
            player.inventory.splice(index, 1);
        }
    }
    updateUI();
    return true;
}
