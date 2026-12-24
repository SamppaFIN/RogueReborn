/**
 * Rogue Reborn - Autoplay Interface
 * Built-in AI module for testing and user automated gameplay (idle gaming).
 * 
 * v2: Complete rewrite of processAutoPlay to bypass auto-explore system
 *     and use direct pathfinding, eliminating the stuck-loop bug.
 */

window.isAutoPlayActive = false;
window.autoPlayTurns = 0;
window._autoplayStuckCounter = 0;
window._autoplayLastPos = null;
window._autoplayCommittedTarget = null; // {x, y, type, ttl}
window._autoplayCommitTTL = 0;
window._autoplayCachedPath = null; // Cached path steps for committed target

function toggleAutoPlay(state) {
    if (typeof state !== 'undefined') {
        window.isAutoPlayActive = state;
    } else {
        window.isAutoPlayActive = !window.isAutoPlayActive;
    }
    
    // Clear keyboard overrides
    for (let k in keys) keys[k] = false;
    
    if (window.isAutoPlayActive) {
        logMessage("Autoplay Initiated.", "magic");
        window._autoplayStuckCounter = 0;
        window._autoplayLastPos = null;
    } else {
        logMessage("Autoplay Disabled.", "hint");
    }
    
    let btn = document.getElementById('btn-autoplay');
    if (btn) {
        btn.innerText = window.isAutoPlayActive ? 'AUTOPLAY: ON' : 'AUTOPLAY: OFF';
        btn.style.color = window.isAutoPlayActive ? '#2ecc71' : '#f1c40f';
        btn.style.borderColor = window.isAutoPlayActive ? '#2ecc71' : '#f1c40f';
    }
    
    if (typeof updateUI === 'function') updateUI();
}

/** What the bot remembers about the floor it is on. A new map starts a new memory. */
let floorMemory = { map: null };

function autoplayMemory() {
    if (floorMemory.map !== map) {
        floorMemory = {
            map,
            useless: new Set(),     // names of items that did nothing when tried
            explorePath: null,
            digPath: null,
            wander: 0,              // random steps left
            leaving: false,         // done here: straight to the stairs
            turns: 0, progress: '', idleChecks: 0
        };
    }
    return floorMemory;
}

/** Index of the first item in the backpack that fits and has not already proved useless here. */
function autoplayFindItem(fits) {
    const useless = autoplayMemory().useless;
    return player.inventory.findIndex(i => !useless.has(i.name) && fits(i));
}

/** Uses an item. Returns false, and leaves the item alone from now on, if nothing happened. */
function autoplayUse(index, why) {
    const item = player.inventory[index];
    const state = () => [player.inventory.length, item.charges, player.energy, player.hp, gameState, map === floorMemory.map].join();
    const memory = autoplayMemory();
    const before = state();
    console.log(`[Autoplay] ${why}`);
    window.useItem(index);
    if (state() !== before || !player.inventory.includes(item)) return true;
    memory.useless.add(item.name);
    return false;
}

/** Nearest monster in sight. Hunting unseen ones makes the bot turn back and forth between two of them. */
function autoplayNearestMonster() {
    const distance = e => Math.abs(e.x - player.x) + Math.abs(e.y - player.y);
    const near = new Set([...visibleMonstersInSight(), ...monstersWithin(1)]);
    return [...near].filter(e => e.blocksMovement).sort((a, b) => distance(a) - distance(b))[0] || null;
}

/** Menus and aiming that the bot handles by itself. */
const AUTOPLAY_STATES = new Set(['LEVEL_UP', 'SHOP', 'INNKEEPER', 'TARGETING', 'RANGED_TARGETING']);

/** Any other window that opened during the bot's turn would stop the game for good, as nobody is there to close it. */
function autoplayCloseOwnWindow() {
    if (!AUTOPLAY_STATES.has(gameState) && !['PLAYING', 'PLAYER_DEAD', 'VICTORY'].includes(gameState)) closeAllModals();
}

/** Walking the dungeon with nobody in sight goes fast. Fights and errands in town stay slow enough to follow. */
function autoplayIsTravelling() {
    return currentFloor > 0 && gameState === 'PLAYING' && !autoplayNearestMonster();
}

function autoplayStep(next) {
    window.attemptAction(player, { type: 'move', dx: next.x - player.x, dy: next.y - player.y });
}

/** Safest way there; through lava and gas only if there is no other. Null if there is none. */
function autoplayPath(x, y, ignoreVisibility = false) {
    const path = window.findPath(player.x, player.y, x, y, ignoreVisibility) ||
        window.findPath(player.x, player.y, x, y, ignoreVisibility, true);
    return path && path.length > 0 ? path : null;
}

/** Every 100 turns: has anything been explored, killed or learned? If not three times in a row, leave the floor, and any fight that cannot be won. */
function autoplayCheckProgress(memory) {
    if (++memory.turns % 100 !== 0) return;
    let explored = 0;
    for (const column of map) for (const tile of column) if (tile.explored) explored++;
    const progress = [explored, player.level, player.xp].join();
    memory.idleChecks = progress === memory.progress ? memory.idleChecks + 1 : 0;
    memory.progress = progress;
    if (memory.idleChecks >= 3 && !memory.leaving) {
        console.log('[Autoplay] Nothing new here for a long time. Heading for the stairs.');
        memory.leaving = true;
    }
}

/** Quickest way to the stairs down when walls are dug through, which takes ten turns each. */
function autoplayDigPath() {
    const cost = tile => ['wall', 'secret_wall'].includes(tile.type) ? 11 :
        SOLID_TILES.has(tile.type) || tile.type === 'locked_door' ? Infinity : ['lava', 'gas'].includes(tile.type) ? 20 : 1;
    const queues = [[{ x: player.x, y: player.y, prev: null }]]; // by number of turns
    const done = new Set();
    for (let turns = 0; turns < queues.length; turns++) {
        for (const node of queues[turns] || []) {
            const key = `${node.x},${node.y}`;
            if (done.has(key)) continue;
            done.add(key);
            if (map[node.x][node.y].type === 'stairs_down') {
                const path = [];
                for (let n = node; n.prev; n = n.prev) path.unshift({ x: n.x, y: n.y });
                return path;
            }
            for (const [dx, dy] of ALL_DIRECTIONS) {
                const x = node.x + dx, y = node.y + dy;
                if (x < 1 || y < 1 || x >= MAP_WIDTH - 1 || y >= MAP_HEIGHT - 1 || done.has(`${x},${y}`) || getMerchantAt(x, y)) continue;
                const arrival = turns + cost(map[x][y]);
                if (arrival < Infinity) (queues[arrival] = queues[arrival] || []).push({ x, y, prev: node });
            }
        }
    }
    return [];
}

/** Locked in, for example in a vault after a teleport: dig towards the stairs. */
function autoplayDigOut(memory) {
    const next = () => memory.digPath && memory.digPath[0];
    if (!next() || Math.max(Math.abs(next().x - player.x), Math.abs(next().y - player.y)) !== 1) memory.digPath = autoplayDigPath();
    if (!next()) return false;
    window._autoplayStuckCounter = 0;
    autoplayStep(next());
    if (player.x === next().x && player.y === next().y) memory.digPath.shift();
    return true;
}

/** One random step that is not into danger, if there is such a step. */
function autoplayWander() {
    const open = ALL_DIRECTIONS.map(([dx, dy]) => ({ x: player.x + dx, y: player.y + dy })).filter(p => {
        const tile = map[p.x] && map[p.x][p.y];
        return tile && !SOLID_TILES.has(tile.type) && tile.type !== 'locked_door' && !getEntityAt(p.x, p.y) && !getMerchantAt(p.x, p.y);
    });
    const safe = open.filter(p => !['lava', 'gas', 'trap', 'trapdoor'].includes(map[p.x][p.y].type));
    const choices = safe.length > 0 ? safe : open;
    if (choices.length > 0) autoplayStep(choices[Math.floor(Math.random() * choices.length)]);
}

function checkEquipment() {
    for (let i = 0; i < player.inventory.length; i++) {
        let item = player.inventory[i];
        if (!item || !item.equip) continue;

        if (autoplayMemory().useless.has(item.name)) continue;
        const slot = item.effect === 'esp' ? 'helm' : item.type === 'shield' ? 'offhand' :
            ['bow', 'crossbow'].includes(item.effect) ? 'ranged' : item.type;
        let currentEq = player.equipment[slot];
        
        let currentScore = 0;
        let newScore = 0;

        if (item.type === 'weapon') {
            currentScore = currentEq ? (currentEq.atkBonus || 0) + (currentEq.plusAtk || 0) : 0;
            newScore = (item.atkBonus || 0) + (item.plusAtk || 0);
        } else if (['armor', 'helm', 'shield'].includes(item.type)) {
            currentScore = currentEq ? (currentEq.defBonus || 0) + (currentEq.plusDef || 0) : 0;
            newScore = (item.defBonus || 0) + (item.plusDef || 0);
        }

        if (newScore > currentScore + 1 || (!currentEq && newScore > 0)) {
            if (autoplayUse(i, `Equipping Upgrade: ${item.name} (Score: ${newScore} vs ${currentScore})`)) return true;
        }
    }
    return false;
}

/** What an item is worth to the bot. The least worthy is dropped first. */
function junkScore(item) {
    // Phase XI: Materials and lore notes are ALWAYS junk
    if (item.type === 'material' || item.effect === 'lore_note') return 0;
    let score = 0;
    if (item.name === 'Dungeon Key') score += 5000;
    if (item.artifact) score += 2000;
    if (Object.values(player.equipment).includes(item)) score += 10000;
    if (item.effect === 'heal' || item.effect === 'full_heal') score += 500;
    if (item.effect === 'food' || item.effect === 'food_heal') score += 300;
    if (item.name === 'Word of Recall') score += 1000;
    if (item.type === 'scroll' || item.type === 'potion' || item.type === 'wand') score += 100;
    // Unidentified items might be good
    if (!item.identified && !identifiedTypes[item.name]) score += 40;
    if (['weapon', 'armor', 'helm', 'shield', 'ring', 'amulet'].includes(item.type)) {
        score += ((item.atkBonus || 0) + (item.defBonus || 0) + (item.plusAtk || 0) + (item.plusDef || 0)) * 10;
    }
    return score;
}

const JUNK_LIMIT = 28; // from this many items on, the worst one is dropped

/** With a nearly full backpack only something better than the worst item in it, or it would be dropped again at once. */
function autoplayWants(item) {
    if (item.type === 'gold') return true;
    if (item.type === 'material' || item.effect === 'lore_note') return false; // Phase XI: not worth a detour
    if (player.inventory.length >= 30) return false;
    return player.inventory.length < JUNK_LIMIT - 1 || junkScore(item) > Math.min(...player.inventory.map(junkScore));
}

function autoDropJunk(aggressive = false) {
    if (player.inventory.length < (aggressive ? JUNK_LIMIT - 1 : JUNK_LIMIT)) return false;

    let lowestScore = Infinity;
    let worstIndex = -1;
    player.inventory.forEach((item, i) => {
        const score = junkScore(item);
        if (score < lowestScore) {
            lowestScore = score;
            worstIndex = i;
        }
    });

    // If inventory is critical (30), drop the worst item regardless of score, 
    // but try to keep equipment and keys. Aggressive mode lowers threshold.
    const threshold = aggressive ? 800 : 500;
    const critical = player.inventory.length >= 30;
    if (worstIndex >= 0 && (lowestScore < threshold || critical)) {
        console.log(`[Autoplay] Dropping junk to free space: ${player.inventory[worstIndex].name} (Score: ${lowestScore})`);
        window.dropItem(worstIndex, null, true); // true for silent/simulated drop
        return true;
    }
    return false;
}

function autoUseConsumables() {
    if (player.inventory.length < 25) return false;

    // 0. Emergency: use Word of Recall if HP critical (<25%) or inventory full (>=29)
    if (player.hp < player.maxHp * 0.25 || player.inventory.length >= 29) {
        const recallIdx = autoplayFindItem(i => i.name === 'Word of Recall');
        if (recallIdx >= 0) {
            if (autoplayUse(recallIdx, 'Emergency Recall! HP: ' + player.hp + '/' + player.maxHp + ', Inv: ' + player.inventory.length)) return true;
        }
    }

    // 1. Rune of Protection - use if many enemies visible nearby
    const nearbyEnemies = entities.filter(e => !e.isPlayer && e.hp > 0 && map[e.x] && map[e.x][e.y] && map[e.x][e.y].visible && Math.abs(e.x-player.x)+Math.abs(e.y-player.y) <= 5).length;
    if (nearbyEnemies >= 2 && !player.runeProtectTimer) {
        const runeIdx = autoplayFindItem(i => i.effect === 'rune_protect');
        if (runeIdx >= 0) {
            if (autoplayUse(runeIdx, 'Activating Rune of Protection against ' + nearbyEnemies + ' enemies.')) return true;
        }
    }

    // 2. Heroism / Bless - use before combat
    if (nearbyEnemies >= 1 && !player.heroismTimer) {
        const heroIdx = autoplayFindItem(i => i.effect === 'heroism' || i.effect === 'bless');
        if (heroIdx >= 0) {
            if (autoplayUse(heroIdx, 'Using combat buff (heroism/bless).')) return true;
        }
    }

    // 3. Speed boost - use if surrounded or need to escape
    if (nearbyEnemies >= 1 && !player.hasteTimer) {
        const speedIdx = autoplayFindItem(i => i.effect === 'speed_boost');
        if (speedIdx >= 0) {
            if (autoplayUse(speedIdx, 'Using Speed boost.')) return true;
        }
    }

    // 4. Identify scrolls if we have unidentified items (to free space and learn)
    const identifyIdx = autoplayFindItem(i => i.effect === 'identify' || i.effect === 'reveal');
    if (identifyIdx >= 0) {
        const unidIdx = autoplayFindItem(i => !i.identified && !identifiedTypes[i.name] && i.type !== 'gold');
        if (unidIdx >= 0 && unidIdx !== identifyIdx) {
            if (autoplayUse(identifyIdx, 'Using identify/reveal scroll to learn about items.')) return true;
        }
    }

    // 5. Fear - use if many enemies nearby
    if (nearbyEnemies >= 3) {
        const fearIdx = autoplayFindItem(i => i.effect === 'fear');
        if (fearIdx >= 0) {
            if (autoplayUse(fearIdx, 'Scaring ' + nearbyEnemies + ' enemies with Fear scroll.')) return true;
        }
    }

    // 6. Phase Door - use if surrounded and no other escape
    if (nearbyEnemies >= 2) {
        const phaseIdx = autoplayFindItem(i => i.effect === 'phase_door');
        if (phaseIdx >= 0) {
            if (autoplayUse(phaseIdx, 'Blinking away with Phase Door.')) return true;
        }
    }

    // 7. Darkness - use to blind enemies
    if (nearbyEnemies >= 2) {
        const darkIdx = autoplayFindItem(i => i.effect === 'darkness');
        if (darkIdx >= 0) {
            if (autoplayUse(darkIdx, 'Blinding enemies with Darkness scroll.')) return true;
        }
    }

    // 8. Cure Poison
    if (player.poisonTimer > 0) {
        const cureIdx = autoplayFindItem(i => i.effect === 'cure_poison');
        if (cureIdx >= 0) {
            if (autoplayUse(cureIdx, 'Curing poison.')) return true;
        }
    }

    // 9. Potions if HP < 90% (early use to free space)
    if (player.hp < player.maxHp * 0.9) {
        const healIdx = autoplayFindItem(i => i.effect === 'heal' || i.effect === 'full_heal');
        if (healIdx >= 0) {
            if (autoplayUse(healIdx, 'Using Potion early to free space.')) return true;
        }
    }

    // 10. Wand attacks on visible enemies (if we have spare wands)
    if (nearbyEnemies > 0) {
        const wandIdx = autoplayFindItem(i =>
            (i.effect === 'wand_fire' || i.effect === 'wand_frost' || i.effect === 'wand_lightning') && 
            (i.charges || 0) > 0);
        if (wandIdx >= 0) {
            if (autoplayUse(wandIdx, 'Wand attack!')) return true;
        }
    }

    // 11. Scroll of Light / Magic Lamp - use if running low on visible area
    if (player.lightTimer <= 0) {
        const lightIdx = autoplayFindItem(i => i.effect === 'magic_lamp');
        if (lightIdx >= 0) {
            if (autoplayUse(lightIdx, 'Illuminating with Light scroll.')) return true;
        }
    }

    // 12. Trap Detection - use when in dungeon
    if (currentFloor > 0) {
        const trapIdx = autoplayFindItem(i => i.effect === 'trap_detect');
        if (trapIdx >= 0) {
            if (autoplayUse(trapIdx, 'Detecting traps.')) return true;
        }
    }

    // 13. Scroll of Summon Monster - use only when needed to escape/kill
    if (nearbyEnemies >= 3) {
        const summonIdx = autoplayFindItem(i => i.effect === 'summon');
        if (summonIdx >= 0) {
            if (autoplayUse(summonIdx, 'Summoning monsters to create chaos.')) return true;
        }
    }

    // 14. Wand of Destruction - use nearby doors if stuck
    if (typeof map !== 'undefined') {
        const nearDoor = [-1,0,1].some(dx => [-1,0,1].some(dy => {
            const tile = map[player.x + dx] && map[player.x + dx][player.y + dy];
            return tile && (dx === 0) !== (dy === 0) && !tile.hidden && ['locked_door', 'trap', 'trapdoor', 'vines'].includes(tile.type);
        }));
        if (nearDoor) {
            const destIdx = autoplayFindItem(i => i.effect === 'wand_destruction' && (i.charges || 0) > 0);
            if (destIdx >= 0) {
                if (autoplayUse(destIdx, 'Destroying obstacles.')) return true;
            }
        }
    }

    return false;
}

function autoplayFindNearestItem() {
    if (typeof items === 'undefined') return null;
    let best = null;
    let bestDist = Infinity;
    for (let item of items) {
        if (!map[item.x] || !map[item.x][item.y] || !map[item.x][item.y].visible) continue;
        
        if (!autoplayWants(item) || getMerchantAt(item.x, item.y)) continue;

        let d = Math.abs(item.x - player.x) + Math.abs(item.y - player.y);
        if (item.name === 'Dungeon Key') d -= 100;
        if (d < bestDist) { bestDist = d; best = item; }
    }
    return best;
}

function processAutoPlay() {
    // Close any open modal/NPC dialog immediately — but NOT player inventory/use/drop modals!
    const playerModalStates = ['SHOP', 'INNKEEPER'];
    if (gameState !== 'PLAYING' && gameState !== 'PLAYER_DEAD' && gameState !== 'VICTORY' && gameState !== 'LEVEL_UP' && gameState !== 'TARGETING' && gameState !== 'RANGED_TARGETING' && gameState !== 'USE_MENU' && gameState !== 'DROP_MENU' && gameState !== 'INVENTORY' && gameState !== 'ITEM_MODAL' && gameState !== 'BESTIARY' && !playerModalStates.includes(gameState)) {
        if (window.closeAllModals) window.closeAllModals();
        gameState = 'PLAYING';
        return;
    }

    // If player is manually managing inventory, pause autoplay processing
    if (gameState === 'USE_MENU' || gameState === 'DROP_MENU' || gameState === 'INVENTORY' || gameState === 'ITEM_MODAL' || gameState === 'BESTIARY') {
        return; // Let the player manage their items
    }

    if (gameState === 'PLAYER_DEAD' || gameState === 'VICTORY') {
        window.isAutoPlayActive = false;
        return;
    }

    // --- MODAL INTERACTION ---
    if (gameState === 'SHOP') {
        // 1. Sell Junk first
        for (let i = 0; i < player.inventory.length; i++) {
            let item = player.inventory[i];
            if (!item) continue;
            // Scoring from autoDropJunk logic roughly
            // Use global identifiedTypes for consumables
            let isIdentified = item.identified || (identifiedTypes && identifiedTypes[item.name]);
            let isJunk = !isIdentified || (!item.artifact && (item.type === 'weapon' || item.type === 'armor' || item.type === 'helm' || item.type === 'shield'));
            
            // If it's not equipped and it's worse than current eq (or unidentified junk), it's junk
            // For now, we only sell non-consumable junk to avoid selling potions/scrolls
            if (isJunk && !Object.values(player.equipment).includes(item) && !['potion', 'scroll', 'wand'].includes(item.type)) {
                console.log(`[Autoplay] Selling junk: ${item.name}`);
                if (window.sellItem) window.sellItem(i);
                return; // Return to process next turn
            }
        }

        // 2. Buy Necessities
        const hasRecall = player.inventory.some(i => i.name === 'Word of Recall');
        const recallItem = currentShopItems.find(i => i.name === 'Word of Recall');
        const recallIdx = currentShopItems.indexOf(recallItem);
        
        if (!hasRecall && recallIdx >= 0 && player.gold >= recallItem.cost) {
            console.log(`[Autoplay] Buying Word of Recall (${recallItem.cost}g)`);
            window.buyItem(recallIdx);
            return;
        }

        const potionCount = player.inventory.filter(i => i.effect === 'heal' || i.effect === 'full_heal').length;
        const potionItem = currentShopItems.find(i => i.effect === 'heal' || i.effect === 'full_heal');
        const potionIdx = currentShopItems.indexOf(potionItem);
        
        if (potionCount < 2 && potionIdx >= 0 && player.gold >= potionItem.cost && player.inventory.length < 30) {
            console.log(`[Autoplay] Buying Potion (${potionItem.name})`);
            window.buyItem(potionIdx);
            return;
        }

        // Buy food if hungry
        const foodCount = player.inventory.filter(i => i.effect === 'food' || i.effect === 'food_heal').length;
        const foodItem = currentShopItems.find(i => i.effect === 'food');
        const foodIdx = currentShopItems.indexOf(foodItem);
        
        if (foodCount < 2 && foodIdx >= 0 && player.gold >= foodItem.cost && player.inventory.length < 30) {
            console.log(`[Autoplay] Buying Food (${foodItem.name})`);
            window.buyItem(foodIdx);
            return;
        }

        // 3. Nothing else to do, close
        console.log(`[Autoplay] Done shopping. Closing modal.`);
        window.closeAllModals();
        player._didShopThisVisit = true; 
        player._townActionCooldown = 5; 
        return;
    }

    if (gameState === 'INNKEEPER') {
        if (player.hp < player.maxHp && player.gold >= 20) {
            console.log(`[Autoplay] Healing at Inn`);
            window.buyHeal();
        } else {
            console.log(`[Autoplay] Done healing. Closing modal.`);
            window.closeAllModals();
            player._didHealThisVisit = true; 
            player._townActionCooldown = 5;
        }
        return;
    }

    window.autoPlayTurns++;

    // --- STATE MACHINE RESOLUTION ---
    if (gameState === 'TARGETING' || gameState === 'RANGED_TARGETING') {
        const target = autoplayNearestMonster() || getNearestMonster(player.x, player.y);
        if (target) {
            targetX = target.x;
            targetY = target.y;
            if (gameState === 'TARGETING') {
                window.executeTargetSpell();
            } else {
                window.executeRangedAttack();
            }
        } else {
            gameState = 'PLAYING';
        }
        return;
    }

    if (gameState === 'LEVEL_UP') {
        if (!window._levelUpOpenedTime) window._levelUpOpenedTime = Date.now();
        
        // Wait 300ms before AI takes over (just enough for render)
        if (Date.now() - window._levelUpOpenedTime < 300) return;

        // Class-aware stat allocation
        const passive = SKILL_TREES[player.class].skills.find(s => s.type === 'passive' && canLearnSkill(s));
        if (passive) {
            unlockSkill(passive.id);
            console.log(`[Autoplay] Level Up: learned ${passive.name}`);
        } else if (player.skillPoints > 0) {
            // Choose stat based on class for optimal builds
            let statChoice;
            if (player.class === 'Warrior') {
                // Warriors: prioritize STR for damage, then DEX for defense
                statChoice = player.stats.str <= player.stats.dex ? 'str' : (Math.random() < 0.7 ? 'str' : 'dex');
            } else if (player.class === 'Mage') {
                // Mages: prioritize INT for spell power, occasional DEX for survival
                statChoice = Math.random() < 0.8 ? 'int' : 'dex';
            } else {
                // Rogues: balanced DEX/STR with DEX slightly favored
                statChoice = Math.random() < 0.6 ? 'dex' : 'str';
            }
            
            if (typeof spendSkillPoint === 'function') {
                spendSkillPoint(statChoice);
                console.log(`[Autoplay] Level Up: +1 ${statChoice.toUpperCase()} (${player.class} build)`);
            }
        } else {
            closeLevelUpModal();
        }
        return;
    } else {
        window._levelUpOpenedTime = 0;
    }
    
    if (gameState !== 'PLAYING') return;

    // Eat food when hungry (TomeNet hunger system)
    if (typeof player.food !== 'undefined' && player.food < 500) {
        const foodIdx = player.inventory.findIndex(i => i.effect === 'food' || i.effect === 'food_heal');
        if (foodIdx >= 0) {
            console.log(`[Autoplay] Eating ${player.inventory[foodIdx].name} (hunger: ${player.food})`);
            window.useItem(foodIdx);
            return;
        }
    }

    // --- STUCK DETECTION (Enhanced: detects A↔B ping-pong) ---
    const posKey = `${player.x},${player.y}`;
    window._autoplayPosHistory = window._autoplayPosHistory || [];
    window._autoplayPosHistory.push(posKey);
    if (window._autoplayPosHistory.length > 24) window._autoplayPosHistory.shift();

    // Detect 2-tile ping-pong: if last 8 positions alternate between only 2 tiles
    const recent = window._autoplayPosHistory.slice(-8);
    const uniquePositions = new Set(recent);
    if (uniquePositions.size === 2 && recent.length >= 8) {
        // Check alternation pattern A→B→A→B...
        let pingPong = true;
        for (let i = 2; i < recent.length; i++) {
            if (recent[i] !== recent[i-2]) { pingPong = false; break; }
        }
        if (pingPong) {
            window._autoplayStuckCounter += 3; // Heavy penalty for ping-pong
            if (window._autoplayStuckCounter % 10 === 0) console.log(`[Autoplay] Ping-pong stuck! Breaking pattern.`);
            // Force-clear path and target to break the loop
            window._autoplayCommittedTarget = null;
            window._autoplayCachedPath = null;
            activePath = null;
            isAutoExploring = false;
            isAutoRunning = false;
        }
    }

    // Standard stuck: same position too many times
    const occurrences = window._autoplayPosHistory.filter(p => p === posKey).length;
    if (occurrences > 5) {
        window._autoplayStuckCounter++;
        if (window._autoplayStuckCounter % 10 === 0) console.log(`[Autoplay] Stuck detected! Counter: ${window._autoplayStuckCounter}`);
    } else {
        if (window._autoplayStuckCounter > 0) window._autoplayStuckCounter--;
    }
    window._autoplayLastPos = posKey;

    const monster = autoplayNearestMonster();
    const mDist = monster ? Math.abs(monster.x - player.x) + Math.abs(monster.y - player.y) : 99;
    const isAdjacent = monster && monstersWithin(1).some(e => e === monster);
    const memory = autoplayMemory();
    if (isAdjacent) window._autoplayStuckCounter = 0; // standing still in a fight is not a loop
    autoplayCheckProgress(memory);

    // Safety net for loops nobody has thought of: forget the plans and walk at random for a while
    if (window._autoplayStuckCounter >= 40) {
        console.log('[Autoplay] Stuck! Wandering for a while.');
        window._autoplayStuckCounter = 0;
        window._autoplayPosHistory = [];
        memory.wander = 12;
    }
    if (memory.wander > 0 && !isAdjacent) {
        memory.wander--;
        window._autoplayCommittedTarget = null;
        window._autoplayCachedPath = null;
        memory.explorePath = null;
        autoplayWander();
        return;
    }

    // Decay target commitment
    if (window._autoplayCommitTTL > 0) window._autoplayCommitTTL--;
    if (window._autoplayCommitTTL <= 0) window._autoplayCommittedTarget = null;

    // AI Maintenance & Inventory Management
    if (player.inventory.length >= 28) {
        if (autoUseConsumables()) return;
        autoDropJunk();
    }

    // Priority 0: Emergency Recall (Survival & Inventory)
    if (currentFloor > 0) {
        // Reset town flags ONLY when first entering dungeon (not every tick!)
        if (!player._inDungeon) {
            player._didShopThisVisit = false; 
            player._didHealThisVisit = false;
            player._didBankThisVisit = false;
            player._townActionCooldown = 0;
            player._inDungeon = true;
        }
        const needsRecall = (player.hp < player.maxHp * 0.25) || (player.inventory.length >= 29);
        if (needsRecall) {
            const recallIdx = player.inventory.findIndex(i => i.name === 'Word of Recall');
            if (recallIdx >= 0) {
                console.log(`[Autoplay] Emergency Recall! HP: ${player.hp}/${player.maxHp}, Inv: ${player.inventory.length}`);
                window._autoplayCommittedTarget = null;
                window.useItem(recallIdx);
                return;
            }
            // No Recall — aggressive inventory clearing to avoid stuck loop
            if (player.inventory.length >= 29) {
                // Force-use any consumable to free space
                for (let i = 0; i < player.inventory.length; i++) {
                    const itm = player.inventory[i];
                    if (itm.type === 'potion' || itm.type === 'scroll' || itm.type === 'food') {
                        if (!memory.useless.has(itm.name) && autoplayUse(i, `Force-using ${itm.name} to free inventory space`)) return;
                    }
                }
                // Force-drop lowest-value non-equipped, non-key item
                if (autoDropJunk(true)) return; // aggressive mode
                // Last resort: drop anything
                for (let i = 0; i < player.inventory.length; i++) {
                    const itm = player.inventory[i];
                    if (!Object.values(player.equipment).includes(itm) && itm.name !== 'Dungeon Key' && !itm.artifact) {
                        console.log(`[Autoplay] Desperate drop of ${itm.name}`);
                        window.dropItem(i, null, true);
                        return;
                    }
                }
            }
        }
    }

    // Priority 0.5: Town Logic (If in Town)
    if (currentFloor === 0) {
        player._inDungeon = false; // Mark that we left the dungeon
        player._townActionCooldown = Math.max(0, (player._townActionCooldown || 0) - 1); // a new hero has none yet

        // Deposit what is left of the gold if it is a lot
        const shouldDeposit = player.gold > 200 && !player._didBankThisVisit;
        
        // Heal if damaged
        const needsToHeal = player.hp < player.maxHp && player.gold >= 20 && !player._didHealThisVisit;
        
        // Shop if full inventory or low on supplies
        const hasRecall = player.inventory.some(i => i.name === 'Word of Recall');
        const potionCount = player.inventory.filter(i => i.effect === 'heal' || i.effect === 'full_heal').length;
        const needsToShop = ((player.inventory.length >= 28) || !hasRecall || (potionCount < 1)) && !player._didShopThisVisit;

        let townTarget = null;
        let targetType = '';

        // The bank comes last: healing and supplies cost money
        if (memory.leaving) {
            targetType = 'stairs_down';
        } else if (needsToHeal && player._townActionCooldown <= 0) {
            targetType = 'healer';
        } else if (needsToShop && player._townActionCooldown <= 0) {
            targetType = 'shop';
        } else if (shouldDeposit && player._townActionCooldown <= 0) {
            targetType = 'bank';
        } else {
            targetType = 'stairs_down';
        }

        for (let x=0; x<MAP_WIDTH; x++) {
            for (let y=0; y<MAP_HEIGHT; y++) {
                if (map[x][y].type === targetType) { townTarget = {x,y}; break; }
            }
            if (townTarget) break;
        }

        if (townTarget) {
            const dist = Math.max(Math.abs(player.x - townTarget.x), Math.abs(player.y - townTarget.y));
            if (dist <= 1 && targetType !== 'stairs_down') {
                console.log(`[Autoplay] Interacting with ${targetType} at ${townTarget.x},${townTarget.y}`);
                
                // Special: bank interaction (deposit all gold)
                if (targetType === 'bank') {
                    if (typeof openBank === 'function') {
                        // Direct deposit without opening modal
                        if (typeof depositGold === 'function') {
                            depositGold('all');
                            console.log(`[Autoplay] Deposited all gold in bank`);
                        }
                        player._didBankThisVisit = true;
                        player._townActionCooldown = 3;
                    }
                    return;
                }
                
                window.attemptAction(player, { type: 'move', dx: townTarget.x - player.x, dy: townTarget.y - player.y });
                return;
            }

            if (player.x === townTarget.x && player.y === townTarget.y) {
                if (targetType === 'stairs_down') {
                    console.log(`[Autoplay] Descending to dungeon...`);
                    window.checkStairs(player.x, player.y, true);
                    return;
                }
            } else {
                let path = window.findPath(player.x, player.y, townTarget.x, townTarget.y, true);
                if (path && path.length > 0) {
                    let next = path[0];
                    window.attemptAction(player, { type: 'move', dx: next.x - player.x, dy: next.y - player.y });
                    return;
                } else {
                    console.log(`[Autoplay] No path to ${targetType}!`);
                }
            }
        }
    }

    // Priority 1: Healing
    if (player.hp < player.maxHp * 0.55) {
        const healIdx = player.inventory.findIndex(i => i.effect === 'heal' || i.effect === 'full_heal');
        if (healIdx >= 0) {
            window.useItem(healIdx);
            return;
        }
    }

    // Priority 2: Equip better gear
    if (window.autoPlayTurns % 20 === 0) {
        if (checkEquipment()) return;
    }

    // Priority 3: Skill Usage
    if (player.skillCooldown <= 0 && player.energy >= 40) {
        if (player.class === 'Warrior' && monster && mDist <= 2) {
            if (typeof window.useClassSkill === 'function') {
                console.log("[Autoplay] Warrior casts Class Skill!");
                window.useClassSkill();
                return;
            }
        } else if (player.class === 'Mage' && monster && mDist <= 6) {
            if (typeof window.useClassSkill === 'function') {
                console.log("[Autoplay] Mage casts Class Skill!");
                window.useClassSkill();
                return;
            }
        } else if (player.class === 'Rogue' && monster && mDist <= 3) {
            if (typeof window.useClassSkill === 'function') {
                console.log("[Autoplay] Rogue casts Class Skill!");
                window.useClassSkill();
                return;
            }
        }
    }

    // Priority 3.5: Ranged Combat — use ranged weapon/spell/wand BEFORE closing to melee
    if (monster && mDist >= 2 && (player.class === 'Rogue' || player.class === 'Mage' || player.class === 'Warrior')) {
        // Evaluate: can we hurt the monster from range?
        const rangedWep = player.equipment.ranged;
        const hasBow = rangedWep && (rangedWep.effect === 'bow' || rangedWep.effect === 'crossbow') && player.ammo > 0;
        const hasWand = player.inventory.findIndex(i =>
            (i.effect === 'wand_fire' || i.effect === 'wand_frost' || i.effect === 'wand_lightning' || i.effect === 'target_spell') &&
            (i.charges || 0) > 0) >= 0;
        const hasOffensiveScroll = player.inventory.findIndex(i =>
            (i.effect === 'fireball_aoe' || i.effect === 'frost_nova' || i.effect === 'confuse_monster') &&
            i.type === 'scroll') >= 0;

        // Check line of sight
        let losClear = false;
        if (typeof window.getLine === 'function') {
            const line = window.getLine(player.x, player.y, monster.x, monster.y);
            losClear = true;
            for (let i = 1; i < line.length - 1; i++) {
                const t = map[line[i].x] && map[line[i].x][line[i].y];
                if (t && (t.type === 'wall' || t.type === 'locked_door')) { losClear = false; break; }
            }
        }

        if (losClear && mDist <= 8) {
            // 1. Bow/crossbow — always use if available (for all classes now)
            if (hasBow) {
                console.log(`[Autoplay] Ranged attack with bow at ${monster.name} (dist=${mDist})`);
                targetX = monster.x;
                targetY = monster.y;
                window.executeRangedAttack();
                return;
            }

            // 1b. Mage: use M-key Magic Missile (mana-based) instead of wand if possible
            if (player.class === 'Mage' && player.mana >= 5 && player.level >= 1 && losClear && mDist <= 6) {
                console.log(`[Autoplay] Mage casts Magic Missile at ${monster.name} (mana: ${player.mana})`);
                // Simulate M-key press: fire a bolt for ATK + INT*2 damage
                player.mana -= 5;
                const dmg = spellDamage(4 + Math.floor(Math.random() * 5));
                monster.hp -= dmg;
                spawnParticle(monster.x, monster.y, `-${dmg}`, '#3498db');
                logMessage(`Magic Missile hits ${monster.name} for ${dmg}!`, 'magic');
                if (typeof monsterSpeak === 'function') monsterSpeak(monster, 'pain');
                if (monster.hp <= 0) handleMonsterDeath(monster);
                player.energy -= ENERGY_THRESHOLD;
                updateUI();
                return;
            }

            // 2. Wand attacks — only vs dangerous (boss/large/ranged) or low HP emergencies
            const monsterIsRangedOrDangerous = monster && (monster.ranged || monster.miniBoss || monster.bossPhases || (monster.w||1)>1 || (monster.h||1)>1 || (monster.atk||0) > player.atk + 5);
            if (hasWand && (monsterIsRangedOrDangerous || player.hp < player.maxHp * 0.4)) {
                const wandIdx = player.inventory.findIndex(i =>
                    (i.effect === 'wand_fire' || i.effect === 'wand_frost' || i.effect === 'wand_lightning' || i.effect === 'target_spell') &&
                    (i.charges || 0) > 0);
                if (wandIdx >= 0) {
                    console.log(`[Autoplay] Wand attack on ${monster.name} (dist=${mDist})`);
                    targetX = monster.x;
                    targetY = monster.y;
                    window.useItem(wandIdx);
                    return;
                }
            }

            // 3. Offensive scrolls — Fireball/Frost Nova on groups
            if (hasOffensiveScroll && mDist >= 4) {
                const scrollIdx = player.inventory.findIndex(i =>
                    (i.effect === 'fireball_aoe' || i.effect === 'frost_nova' || i.effect === 'confuse_monster') &&
                    i.type === 'scroll');
                if (scrollIdx >= 0) {
                    console.log(`[Autoplay] Offensive scroll on ${monster.name}`);
                    window.useItem(scrollIdx);
                    return;
                }
            }
            // No ranged options? Close to melee — always engage, never flee.
        }
    }

    // Priority 4: Melee combat (adjacent), unless it has led nowhere for hundreds of turns
    if (isAdjacent && !memory.leaving) {
        isAutoExploring = false;
        window._autoplayCommittedTarget = null;
        window._autoplayCachedPath = null;
        // The nearest tile of a large monster
        const nearest = (from, size, at) => Math.max(from, Math.min(at, from + size - 1));
        autoplayStep({ x: nearest(monster.x, monster.w || 1, player.x), y: nearest(monster.y, monster.h || 1, player.y) });
        return;
    }

    // Too weak to go on and nobody around: rest, as auto-explore does
    if (currentFloor > 0 && player.hp <= player.maxHp * 0.3 && !restObstacle()) {
        window._autoplayStuckCounter = 0;
        memory.idleChecks = 0;
        window.attemptAction(player, { type: 'wait' });
        return;
    }

    // Priority 5: Chase visible monsters directly
    if (monster && !memory.leaving) {
        isAutoExploring = false;
        window._autoplayCachedPath = null; // Invalidate explore cache
        const path = autoplayPath(monster.x, monster.y);
        if (path) {
            window._autoplayCommittedTarget = { x: monster.x, y: monster.y, type: 'monster', ttl: 15 };
            window._autoplayCommitTTL = 15;
            let next = path[0];
            window.attemptAction(player, { type: 'move', dx: next.x - player.x, dy: next.y - player.y });
            return;
        }
    }

    // Priority 6: Step on stairs if standing on them
    if (map[player.x][player.y].type === 'stairs_down') {
        window._autoplayCommittedTarget = null;
        window.checkStairs(player.x, player.y, true);
        return;
    }

    // --- TARGET COMMITMENT SYSTEM (with cached path for speed) ---
    // If we have a committed target, use cached path steps instead of re-pathfinding
    if (window._autoplayCommittedTarget && window._autoplayCommitTTL > 0) {
        const ct = window._autoplayCommittedTarget;
        
        // Reached target? Clear.
        if (player.x === ct.x && player.y === ct.y) {
            window._autoplayCommittedTarget = null;
            window._autoplayCommitTTL = 0;
            window._autoplayCachedPath = null;
        } else if (window._autoplayCachedPath && window._autoplayCachedPath.length > 0) {
            // Use cached path (fast — no pathfinding!)
            let next = window._autoplayCachedPath.shift();
            // Verify step is still valid (tile not blocked by new entity)
            if (next && map[next.x] && map[next.x][next.y]) {
                const tile = map[next.x][next.y];
                const ent = getEntityAt(next.x, next.y);
                const blocked = tile.type === 'wall' || (ent && ent.hp > 0 && !ent.isPlayer && !ent.isTownNPC) || getMerchantAt(next.x, next.y);
                if (!blocked) {
                    window.attemptAction(player, { type: 'move', dx: next.x - player.x, dy: next.y - player.y });
                    return;
                }
            }
            // Step invalid — re-pathfind once
            window._autoplayCachedPath = null;
            const path = autoplayPath(ct.x, ct.y, true);
            if (path) {
                window._autoplayCachedPath = path.slice(1); // cache remaining
                let step = path[0];
                window.attemptAction(player, { type: 'move', dx: step.x - player.x, dy: step.y - player.y });
                return;
            } else {
                window._autoplayCommittedTarget = null;
                window._autoplayCommitTTL = 0;
            }
        } else {
            // No cached path — compute one
            const path = autoplayPath(ct.x, ct.y, true);
            if (path) {
                window._autoplayCachedPath = path.slice(1);
                let step = path[0];
                window.attemptAction(player, { type: 'move', dx: step.x - player.x, dy: step.y - player.y });
                return;
            } else {
                window._autoplayCommittedTarget = null;
                window._autoplayCommitTTL = 0;
                window._autoplayCachedPath = null;
            }
        }
    }

    // Priority 7: Pick up nearby items (Only if we have space)
    const nearestItem = memory.leaving ? null : autoplayFindNearestItem();
    if (nearestItem) {
        let path = window.findPath(player.x, player.y, nearestItem.x, nearestItem.y);
        if (!path && nearestItem.name === 'Dungeon Key') path = autoplayPath(nearestItem.x, nearestItem.y);
        if (path && path.length > 0) {
            window._autoplayCommittedTarget = { x: nearestItem.x, y: nearestItem.y, type: 'item', ttl: 20 };
            window._autoplayCommitTTL = 20;
            window._autoplayCachedPath = path.slice(1); // Cache path
            autoplayStep(path[0]);
            return;
        }
    }

    // Priority 8: Explore. Auto-explore itself would stop for every monster in sight, even one that cannot be reached
    isAutoExploring = false;
    if (!memory.leaving) {
        const isNext = p => Math.max(Math.abs(p.x - player.x), Math.abs(p.y - player.y)) === 1;
        if (!memory.explorePath || memory.explorePath.length === 0 || !isNext(memory.explorePath[0])) {
            memory.explorePath = window.findNearestUnexplored(player.x, player.y);
        }
        if (memory.explorePath && memory.explorePath.length > 0) {
            const from = [player.x, player.y].join();
            autoplayStep(memory.explorePath.shift());
            if (from === [player.x, player.y].join()) memory.explorePath = null; // a door, a fight or a stumble
            return;
        }
    }

    // Priority 9: Nothing to explore — find stairs and descend
    for (let x = 0; x < MAP_WIDTH; x++) {
        for (let y = 0; y < MAP_HEIGHT; y++) {
            if (map[x][y].type === 'stairs_down') {
                // Try with ignoreVisibility=true since we may know the stairs location
                const path = autoplayPath(x, y, true);
                if (path) {
                    window._autoplayCommittedTarget = { x: x, y: y, type: 'stairs', ttl: 50 };
                    window._autoplayCommitTTL = 50;
                    window._autoplayCachedPath = path.slice(1);
                    let next = path[0];
                    window.attemptAction(player, { type: 'move', dx: next.x - player.x, dy: next.y - player.y });
                    return;
                }
            }
        }
    }

    // Priority 10: Nothing to do and nowhere to go
    if (currentFloor > 0 && autoplayDigOut(memory)) return;
    autoplayWander();
}
