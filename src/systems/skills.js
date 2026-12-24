/**
 * 🌸 Rogue Reborn — Phase V Class Skills & Magic
 * Contains logic for Q-skills, AoE calculations, and Line of Sight.
 * Q is the class skill; E and C and the passive skills are learned in the skill tree
 * (src/data/skill_trees.js).
 */

// --- Skill tree lookups ---

function findSkill(id) {
    for (const tree of Object.values(SKILL_TREES)) {
        const skill = tree.skills.find(s => s.id === id);
        if (skill) return skill;
    }
}

function skillEffect(id) {
    return findSkill(id).effect;
}

function hasSkill(id) {
    return (player.unlockedSkills || []).includes(id);
}

function learnedActiveSkills() {
    const tree = SKILL_TREES[player.class];
    return tree ? tree.skills.filter(s => s.type === 'active' && (s.unlocked || hasSkill(s.id))) : [];
}

/** The class skill on Q changes at level 5. */
function skillName(skill) {
    return skill.upgrade && player.level >= skill.upgrade.level ? skill.upgrade.name : skill.name;
}

function skillCooldownLeft(skill) {
    return (skill.key === 'Q' ? player.skillCooldown : (player.skillCooldowns || {})[skill.id]) || 0;
}

/** Cooldown in turns after passive skills. */
function cooldownTurns(turns) {
    return Math.ceil(hasSkill('quick_cast') ? turns * (1 - skillEffect('quick_cast').amount) : turns);
}

// --- Passive skills ---

/** Damage of a spell, wand, scroll or magic skill, raised by INT and Mana Well. */
function spellDamage(base) {
    const damage = base + Math.floor((player.stats.int - 10) / 2);
    return Math.max(1, Math.floor(hasSkill('mana_well') ? damage * (1 + skillEffect('mana_well').multiplier) : damage));
}

function goldFound(amount) {
    return hasSkill('treasure_sense') ? amount * skillEffect('treasure_sense').multiplier : amount;
}

function isBerserkerRaging() {
    return hasSkill('berserker') && player.hp < player.maxHp * skillEffect('berserker').threshold;
}

// --- Active skills E and C ---

/** Living foes whose body reaches within `range` tiles of (x, y). A large monster is there only once. */
function monstersNear(x, y, range) {
    const gap = (start, size, at) => Math.max(start - at, at - (start + size - 1), 0);
    return entities.filter(e => !e.isPlayer && e.hp > 0 && !e.isTownNPC && !e.isMerchant &&
        Math.max(gap(e.x, e.w || 1, x), gap(e.y, e.h || 1, y)) <= range);
}

function monstersWithin(range) {
    return monstersNear(player.x, player.y, range);
}

/** By skill id. A handler returns false if no turn was spent (yet). */
const ACTIVE_SKILLS = {
    war_cry(effect) {
        const foes = monstersWithin(effect.range);
        if (foes.length === 0) {
            logMessage('There is nobody near enough to hear your war cry.', 'hint');
            return false;
        }
        const scared = foes.filter(e => afflictMonster(e, 'slowTimer', effect.duration) && afflictMonster(e, 'weakTimer', effect.duration));
        scared.forEach(e => spawnParticle(e.x, e.y, 'SHAKEN!', '#f1c40f'));
        addNoise(player.x, player.y, NOISE_LEVELS.SHOUT);
        logMessage(`Your war cry shakes ${scared.length} of ${foes.length} enemies! (-3 Speed, -2 ATK)`, 'kill');
    },

    shield_wall(effect) {
        player.shieldWallTimer = effect.duration;
        interruptAutoActions();
        logMessage(`You raise a shield wall! (+${effect.defBonus} DEF, no walking. C lowers it.)`, 'magic');
    },

    frost_armor(effect) {
        player.frostArmorTimer = effect.duration;
        logMessage(`Ice encases you! (+${effect.defBonus} DEF, attackers are slowed)`, 'magic');
    },

    arcane_blast(effect) {
        aimSkill('arcane_blast_skill', `Aim the beam (${effect.range} tiles) - F or Enter to fire`);
        return false;
    },

    poison_blade(effect) {
        player.poisonBladeTimer = effect.duration;
        player.poisonBladeHits = effect.poisonAttacks;
        logMessage(`You coat your weapon in venom. (${effect.poisonAttacks} hits)`, 'magic');
    },

    smoke_bomb(effect) {
        player.vanishTimer = Math.max(player.vanishTimer || 0, effect.duration);
        const blinded = monstersWithin(effect.radius).filter(e => afflictMonster(e, 'blindTimer', effect.blindDuration));
        blinded.forEach(e => spawnParticle(e.x, e.y, 'BLIND!', '#888'));
        logMessage(`Smoke hides you! ${blinded.length} enemies are blinded.`, 'magic');
    }
};

/** key is Q, E or C. */
window.useSkill = function(key) {
    if (key === 'Q') return useClassSkill();
    const skill = SKILL_TREES[player.class].skills.find(s => s.key === key);
    if (blockedByParalysis()) return;
    if (!hasSkill(skill.id)) {
        logMessage(`You have not learned ${skill.name} yet. [K] opens the skill tree.`, 'hint');
        return;
    }
    if (skill.id === 'shield_wall' && player.shieldWallTimer > 0) {
        player.shieldWallTimer = 0;
        logMessage('You lower your shield.', 'hint');
        updateUI();
        return;
    }
    const wait = skillCooldownLeft(skill);
    if (wait > 0) {
        logMessage(`${skill.name} is on cooldown! (${wait} turns left)`, 'damage');
        return;
    }
    if (ACTIVE_SKILLS[skill.id](skill.effect) !== false) finishSkill(skill);
};

function finishSkill(skill) {
    spawnParticle(player.x, player.y, skill.name.toUpperCase() + '!', SKILL_TREES[player.class].color);
    player.skillCooldowns = player.skillCooldowns || {};
    player.skillCooldowns[skill.id] = cooldownTurns(skill.cooldown);
    player.energy -= ENERGY_THRESHOLD;
    updateUI();
}

/** Starts targeting, aimed at the nearest visible monster. */
function aimSkill(spell, hint) {
    const distance = e => Math.max(Math.abs(e.x - player.x), Math.abs(e.y - player.y));
    const nearest = visibleMonstersInSight().sort((a, b) => distance(a) - distance(b))[0] || player;
    targetX = nearest.x;
    targetY = nearest.y;
    activeSpell = spell;
    activeItemIndex = -1;
    gameState = 'TARGETING';
    logMessage(hint, 'hint');
    render();
}

window.executeArcaneBlast = function(tx, ty) {
    const skill = findSkill('arcane_blast');
    const { range, damageMult } = skill.effect;
    if (tx === player.x && ty === player.y) {
        logMessage('Aim the beam away from yourself.', 'hint');
        return;
    }
    const dmg = spellDamage(getEffectiveAtk() * damageMult + player.level * 2);
    const hit = new Set();
    // Aim past the target so that the beam always has its full length
    const beam = getLineOfSight(player.x, player.y, player.x + (tx - player.x) * range, player.y + (ty - player.y) * range);
    for (const { x, y } of beam.slice(1, range + 1)) {
        if (!map[x] || !map[x][y] || ['wall', 'secret_wall', 'locked_door'].includes(map[x][y].type)) break;
        spawnParticle(x, y, '*', '#9b59b6');
        const e = getEntityAt(x, y);
        if (e && !e.isPlayer && !e.isTownNPC) hit.add(e);
    }
    logMessage(`A beam of pure energy pierces ${hit.size} enemies!`, 'magic');
    finishSkill(skill);
    for (const e of hit) {
        e.hp -= dmg;
        spawnParticle(e.x, e.y, `-${dmg}`, '#9b59b6');
        if (e.hp <= 0) handleMonsterDeath(e);
    }
};

/** While the shield wall is up the player can attack but not walk. */
function heldByShieldWall(x, y) {
    if (!(player.shieldWallTimer > 0) || getEntityInWay(player, x, y)) return false;
    interruptAutoActions();
    logMessage('You hold your ground behind the shield wall. [C] lowers it.', 'hint');
    return true;
}

/** Called for every melee hit of the player. */
function strikeWithVenom(defender) {
    if (!(player.poisonBladeTimer > 0) || defender.hp <= 0) return;
    if (defender.element === 'poison' || !afflictMonster(defender, 'venomTimer', skillEffect('poison_blade').poisonTurns)) return;
    logMessage(`Venom burns in ${defender.name}'s veins!`, 'magic');
    player.poisonBladeHits--;
    if (player.poisonBladeHits <= 0) {
        player.poisonBladeTimer = 0;
        logMessage('The venom on your blade is used up.', 'hint');
    }
}

/** Called for every melee hit the player takes. */
function chillAttacker(attacker) {
    if (!(player.frostArmorTimer > 0)) return;
    if (afflictMonster(attacker, 'slowTimer', skillEffect('frost_armor').slowDuration)) spawnParticle(attacker.x, attacker.y, 'CHILLED!', '#85c1e9');
}

// --- Class skill Q ---

window.SKILL_COOLDOWNS = {
    'Warrior': 40,
    'Rogue': 30,
    'Mage': 60
};

window.getLineOfSight = function(x0, y0, x1, y1) {
    let pts = [];
    let dx = Math.abs(x1 - x0);
    let dy = Math.abs(y1 - y0);
    let sx = (x0 < x1) ? 1 : -1;
    let sy = (y0 < y1) ? 1 : -1;
    let err = dx - dy;

    while (true) {
        pts.push({ x: x0, y: y0 });
        if (x0 === x1 && y0 === y1) break;
        let e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x0 += sx; }
        if (e2 < dx) { err += dx; y0 += sy; }
    }
    return pts;
};

window.useClassSkill = function() {
    if (blockedByParalysis()) return;
    if (player.skillCooldown > 0) {
        logMessage(`Skill is on cooldown! (${player.skillCooldown} turns left)`, 'damage');
        return;
    }
    
    if (player.class === 'Warrior') {
        if (player.level >= 5) castBerserk();
        else castCleave();
    } else if (player.class === 'Rogue') {
        if (player.level >= 5) castVanish();
        else castDash();
    } else if (player.class === 'Mage') {
        aimSkill('fireball_skill', "Select target for Fireball (AoE) - F or Enter to fire");
    }
};

window.castCleave = function() {
    logMessage("You swing your weapon in a massive arc! CLEAVE!", 'magic');
    spawnParticle(player.x, player.y, "CLEAVE!", '#f1c40f');
    
    const dmg = Math.max(1, Math.floor(getEffectiveAtk() * 0.8)); // 80% damage
    let hits = 0;
    
    for (let e of entities) {
        if (!e.isPlayer && e.hp > 0) {
            // Hit all adjacent
            if (Math.abs(e.x - player.x) <= 1 && Math.abs(e.y - player.y) <= 1) {
                e.hp -= dmg;
                spawnParticle(e.x, e.y, `-${dmg}`, '#f1c40f');
                hits++;
                if (e.hp <= 0) handleMonsterDeath(e);
            }
        }
    }
    
    if (hits > 0) logMessage(`Cleave strikes ${hits} enemies!`, 'kill');
    player.skillCooldown = SKILL_COOLDOWNS['Warrior'];
    player.energy -= ENERGY_THRESHOLD;
    updateUI();
};

window.castDash = function() {
    targetX = player.x; targetY = player.y;
    activeSpell = 'dash_skill';
    activeItemIndex = -1;
    gameState = 'TARGETING';
    logMessage("Select direction to Dash - F or Enter to execute", "hint");
    render();
};

window.executeDash = function(tx, ty) {
    if (tx === player.x && ty === player.y) return;
    
    let dx = Math.sign(tx - player.x);
    let dy = Math.sign(ty - player.y);
    
    let hitCount = 0;
    let dist = 0;
    let landing = { x: player.x, y: player.y };
    let dmg = Math.floor(getEffectiveAtk() * 1.5); // 150% damage pierce
    
    for (let i = 1; i <= 3; i++) {
        let nx = player.x + dx;
        let ny = player.y + dy;
        
        if (nx < 0 || nx >= MAP_WIDTH || ny < 0 || ny >= MAP_HEIGHT || map[nx][ny].type === 'wall' || map[nx][ny].type === 'locked_door') {
            break;
        }
        
        player.x = nx;
        player.y = ny;
        dist++;
        spawnParticle(player.x, player.y, '-', '#bd93f9');
        
        let ent = getEntityInWay(player, player.x, player.y);
        if (ent && !ent.isPlayer && ent.hp > 0) {
            ent.hp -= dmg;
            spawnParticle(ent.x, ent.y, `-${dmg} PIERCE`, '#bd93f9');
            hitCount++;
            if (ent.hp <= 0) handleMonsterDeath(ent);
        }
        if (!getEntityInWay(player, player.x, player.y)) landing = { x: player.x, y: player.y };
    }
    player.x = landing.x; // not on top of a monster that survived
    player.y = landing.y;
    
    if (dist > 0) {
        logMessage(`You dashed ${dist} tiles and pierced ${hitCount} enemies.`, 'magic');
        player.skillCooldown = SKILL_COOLDOWNS['Rogue'];
        player.energy -= ENERGY_THRESHOLD;
    } else {
        logMessage("Path blocked!", 'damage');
    }
    
    computeFOV();
    updateUI();
};

window.executeFireball = function(tx, ty) {
    let los = getLineOfSight(player.x, player.y, tx, ty);
    let hitX = tx; let hitY = ty;
    
    for (let pt of los) {
        if (map[pt.x] && map[pt.x][pt.y] && (map[pt.x][pt.y].type === 'wall' || map[pt.x][pt.y].type === 'locked_door')) {
            hitX = pt.x; hitY = pt.y; // detonate on wall
            break;
        }
    }
    
    logMessage(`A massive fireball erupts!`, 'magic');
    spawnParticle(hitX, hitY, 'BOOM!', '#e74c3c');
    
    let dmg = spellDamage(getEffectiveAtk() + player.level * 2 + 15);
    for (const e of monstersNear(hitX, hitY, 1)) {
        e.hp -= dmg;
        spawnParticle(e.x, e.y, `-${dmg}`, '#e74c3c');
        if (e.hp <= 0) handleMonsterDeath(e);
    }
    
    for (let x = hitX - 1; x <= hitX + 1; x++) {
        for (let y = hitY - 1; y <= hitY + 1; y++) {
            if (x >= 0 && x < MAP_WIDTH && y >= 0 && y < MAP_HEIGHT) {
                if (map[x][y].type !== 'wall' && map[x][y].type !== 'locked_door') {
                    spawnParticle(x, y, '*', '#e67e22');
                    // Self-damage if caught in blast
                    if (x === player.x && y === player.y) {
                        let sdmg = Math.floor(dmg / 2);
                        player.hp -= sdmg;
                        logMessage("You are burned by your own spell!", 'damage');
                        spawnParticle(player.x, player.y, `-${sdmg}`, '#e74c3c');
                        if (player.hp <= 0) showGameOverModal('Own Fireball');
                    }
                }
            }
        }
    }
    
    player.skillCooldown = cooldownTurns(SKILL_COOLDOWNS['Mage']);
    player.energy -= ENERGY_THRESHOLD;
    updateUI();
};
window.castBerserk = function() {
    logMessage("RAAAAAGH! You enter a primal BERSERK rage!", 'kill');
    spawnParticle(player.x, player.y, "BERSERK!", '#e74c3c');
    
    player.berserkTimer = 20;
    player.skillCooldown = SKILL_COOLDOWNS['Warrior'] * 1.5;
    player.energy -= ENERGY_THRESHOLD;
    updateUI();
};

window.castVanish = function() {
    logMessage("You vanish into the shadows...", 'magic');
    spawnParticle(player.x, player.y, "VANISH", '#333');
    
    player.vanishTimer = 15;
    player.skillCooldown = SKILL_COOLDOWNS['Rogue'] * 1.2;
    player.energy -= ENERGY_THRESHOLD;
    updateUI();
};
