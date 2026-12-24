/**
 * 🌸 Rogue Reborn — Input & Targeting
 * Mouse/keyboard handlers, getPendingAction, spell/ranged targeting, getLine.
 * Extracted from engine.js for modularity.
 */

// --- Line-of-Sight / Bresenham ---
function getLine(x0, y0, x1, y1) {
    let dx = Math.abs(x1 - x0);
    let dy = Math.abs(y1 - y0);
    let sx = (x0 < x1) ? 1 : -1;
    let sy = (y0 < y1) ? 1 : -1;
    let err = dx - dy;
    let line = [];

    while (true) {
        line.push({ x: x0, y: y0 });
        if (x0 === x1 && y0 === y1) break;
        let e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x0 += sx; }
        if (e2 < dx) { err += dx; y0 += sy; }
    }
    return line;
}

function findNearestVisibleItem() {
    let bestDist = 999;
    let bestItem = null;
    let keyItem = null;
    
    if (typeof items === 'undefined') return null;
    for (let item of items) {
        if (map[item.x] && map[item.x][item.y] && map[item.x][item.y].visible) {
            let d = Math.abs(item.x - player.x) + Math.abs(item.y - player.y);
            // Ignore if we are already standing on it
            if (d === 0) continue;
            
            if (item.name === 'Dungeon Key') {
                keyItem = item;
            }

            if (d < bestDist) {
                bestDist = d;
                bestItem = item;
            }
        }
    }
    
    // Always prioritize returning the key if it's visible, so the AI will fetch it immediately
    return keyItem || bestItem;
}

// --- Keys ---

/** Direction of every movement key, by keyId(). */
const MOVEMENT_KEYS = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    Numpad7: [-1, -1], Numpad8: [0, -1], Numpad9: [1, -1],
    Numpad4: [-1, 0], Numpad6: [1, 0],
    Numpad1: [-1, 1], Numpad2: [0, 1], Numpad3: [1, 1]
};

/**
 * One name per physical key: letters in lower case, and Numpad1-9 apart from the number row,
 * which uses items. The numpad works the same with and without NumLock.
 */
function keyId(e) {
    if (/^Numpad[1-9]$/.test(e.code || '')) return e.code;
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
}

// Keys that were pressed in a menu or while targeting: they do nothing in the game until released
const menuKeys = new Set();

// --- Mouse Input ---
if (!window.inputHandlersInitialized) {
    canvas.addEventListener('mousemove', e => {
    if (gameState === 'TARGETING') {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        const cx = Math.floor(canvas.width / 2);
        const cy = Math.floor(canvas.height / 2);
        const offsetX = cx - cameraX;
        const offsetY = cy - cameraY;

        let tx = Math.floor((x - offsetX) / TILE_SIZE);
        let ty = Math.floor((y - offsetY) / TILE_SIZE);

        tx = Math.max(0, Math.min(MAP_WIDTH - 1, tx));
        ty = Math.max(0, Math.min(MAP_HEIGHT - 1, ty));

        targetX = tx; targetY = ty;
        render();
        return;
    }

    // Hover tracker for tooltips
    if (gameState !== 'PLAYING') {
        hoverX = -1; hoverY = -1;
        return;
    }
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const cx = Math.floor(canvas.width / 2);
    const cy = Math.floor(canvas.height / 2);
    const offsetX = Math.floor(cx - cameraX);
    const offsetY = Math.floor(cy - cameraY);

    const tx = Math.floor((x - offsetX) / TILE_SIZE);
    const ty = Math.floor((y - offsetY) / TILE_SIZE);

    if (tx >= 0 && tx < MAP_WIDTH && ty >= 0 && ty < MAP_HEIGHT) {
        hoverX = tx; hoverY = ty;
    } else {
        hoverX = -1; hoverY = -1;
    }
});

    canvas.addEventListener('mousedown', e => {
    if (stopResting('You stop resting.')) return;
    if (gameState === 'TARGETING') {
        executeTargetSpell();
        return;
    }
    if (gameState !== 'PLAYING') return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const cx = Math.floor(canvas.width / 2);
    const cy = Math.floor(canvas.height / 2);
    const offsetX = cx - cameraX;
    const offsetY = cy - cameraY;

    const tx = Math.floor((x - offsetX) / TILE_SIZE);
    const ty = Math.floor((y - offsetY) / TILE_SIZE);

    if (tx >= 0 && tx < MAP_WIDTH && ty >= 0 && ty < MAP_HEIGHT) {
        if (e.button === 2) { // Right click inspect
            const ent = getEntityAt(tx, ty);
            if (ent) logMessage(`Inspect: ${ent.name} (${ent.hp}/${ent.maxHp} HP)`, 'magic');
            const item = getItemAt(tx, ty);
            if (item) logMessage(`Inspect: ${item.name}`, 'magic');
            if (!ent && !item) logMessage(`Inspect: ${map[tx][ty].type.replace('_', ' ')}`);
        } else if (e.button === 0) { // Left click move
            if (!map[tx][ty].explored) {
                logMessage("You cannot path into the unknown.", 'damage');
                return;
            }
            if (map[tx][ty].type === 'wall') {
                logMessage("Cannot path into walls.", 'hint');
                return;
            }
            activePath = findPath(player.x, player.y, tx, ty);
            bufferedAction = null; // a step of the previous path would lead off the new one
            isAutoRunning = false;
            if (activePath && activePath.length > 0) {
                logMessage("Pathfinding...", "magic");
            }
        }
    }
});

    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('mouseleave', () => { hoverX = -1; hoverY = -1; });
    
    // --- Keyboard Input ---
    window.addEventListener('keydown', e => {
    if (/^(input|textarea|select)$/i.test(e.target?.tagName || '')) return; // typing, not playing
    const id = keyId(e);

    // Ctrl and Cmd shortcuts belong to the browser
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (e.ctrlKey && id === 'g') {
            e.preventDefault();
            toggleRenderMode();
        }
        return;
    }
    if (e.altKey) {
        handleDebugKey(e);
        return;
    }

    const targeting = gameState === 'TARGETING' || gameState === 'RANGED_TARGETING';
    if (e.repeat) {
        if (gameState === 'PLAYING' && menuKeys.has(id)) return;
    } else if (gameState === 'PLAYING') menuKeys.delete(id);
    else menuKeys.add(id);

    // No page scrolling, and no pressing of the sidebar button that was clicked last
    if ((gameState === 'PLAYING' || targeting) && (MOVEMENT_KEYS[id] || id === ' ' || id === 'Enter')) e.preventDefault();

    if (gameState === 'PLAYING') keys[id] = true;
    if (!e.repeat && stopResting('You stop resting.') && /^(r|Escape)$/.test(id)) return;

    // Close Modals
    if (id === 'Escape') {
        if (['START', 'INTRO', 'CHAR_CREATE', 'PLAYER_DEAD'].includes(gameState)) return;
        closeAllModals(); // also sets gameState to PLAYING
        if (targeting) {
            logMessage("Cancelled action.", "hint");
            render();
        }
        return;
    }

    // Item selection by letter comes before the hotkeys, which use the same letters
    if (gameState === 'USE_MENU') {
        if (window.useModalMapping[id] !== undefined) {
            useItem(window.useModalMapping[id]);
            closeUseModal();
        } else if (id === 'u') closeUseModal();
        return;
    }
    if (gameState === 'DROP_MENU') {
        if (window.dropModalMapping[id] !== undefined) {
            dropItem(window.dropModalMapping[id]);
            closeDropModal();
        } else if (id === 'x') closeDropModal();
        return;
    }

    if (targeting) {
        const step = MOVEMENT_KEYS[id];
        if (step) {
            targetX = Math.max(0, Math.min(MAP_WIDTH - 1, targetX + step[0]));
            targetY = Math.max(0, Math.min(MAP_HEIGHT - 1, targetY + step[1]));
            render();
        } else if (id === 'f' || id === 'Enter') {
            if (gameState === 'TARGETING') executeTargetSpell();
            else executeRangedAttack();
        }
        return;
    }

    // Zoom shortcuts (+ / -)
    if (e.key === '=' || e.key === '+') {
        if (typeof window.setZoom === 'function') {
            window.setZoom((window.zoomTarget || 1.0) + 0.2);
            e.preventDefault();
        }
        return;
    }
    if (e.key === '-') {
        if (typeof window.setZoom === 'function') {
            window.setZoom((window.zoomTarget || 1.0) - 0.2);
            e.preventDefault();
        }
        return;
    }
    if (e.key === '0') {
        if (typeof window.setZoom === 'function') {
            window.setZoom(1.0);
            e.preventDefault();
        }
        return;
    }

    if (e.key === 'i' || e.key === 'I') {
        if (gameState === 'PLAYING') openInventory();
        else if (gameState === 'INVENTORY') closeInventory();
        return;
    }

    if (id === 'u') {
        if (gameState === 'PLAYING') openUseModal();
        return;
    }

    if (id === 'x') {
        if (gameState === 'PLAYING') openDropModal();
        return;
    }

    if (e.key === 'p' || e.key === 'P') {
        if (gameState === 'PLAYING' || window.isAutoPlayActive) toggleAutoPlay();
        return;
    }

    // Phase V: Quest Journal (J)
    if (e.key === 'j' || e.key === 'J') {
        if (gameState === 'PLAYING') {
            if (typeof openQuestJournal === 'function') openQuestJournal();
        } else if (gameState === 'QUEST_JOURNAL') {
            document.getElementById('questModal').classList.remove('active');
            gameState = 'PLAYING';
        }
        return;
    }

    // Phase V: Skill Menu (K)
    if (e.key === 'k' || e.key === 'K') {
        if (gameState === 'SKILL_MENU') closeSkillMenu();
        else openSkillMenu();
        return;
    }

    // Phase XI: Bestiary (B)
    if (e.key === 'b' || e.key === 'B') {
        if (gameState === 'PLAYING') {
            if (typeof openBestiary === 'function') openBestiary();
        } else if (gameState === 'BESTIARY') {
            if (typeof closeBestiary === 'function') closeBestiary();
        }
        return;
    }

    // Paralyzed: only menus, saving and movement (which attemptAction refuses) get through
    if (gameState === 'PLAYING' && player.paralyzedTimer > 0 && /^([tqecfmzg,<>1-9]|Enter)$/.test(id)) {
        blockedByParalysis();
        return;
    }

    if (e.key === 'r' || e.key === 'R') {
        if (!e.repeat) startResting();
        return;
    }

    if (e.key === 't' || e.key === 'T') {
        // #12 Polearm reach attack
        if (gameState === 'PLAYING') {
            const wep = player.equipment.weapon;
            if (!wep || !wep.reach) {
                return;
            }
            const reachTargets = entities.filter(en => !en.isPlayer && en.hp > 0 &&
                Math.abs(en.x - player.x) <= wep.reach && Math.abs(en.y - player.y) <= wep.reach &&
                (Math.abs(en.x - player.x) + Math.abs(en.y - player.y)) > 1);
            if (reachTargets.length > 0) {
                const tgt = reachTargets[0];
                let atkPower = getEffectiveAtk();
                let defPower = tgt.def;
                let dmg = Math.max(1, atkPower - defPower + Math.floor(Math.random() * 3));
                tgt.hp -= dmg;
                spawnParticle(tgt.x, tgt.y, `-${dmg}`, '#95a5a6');
                logMessage(`You thrust your ${wep.name} at ${tgt.name} for ${dmg}!`, 'magic');
                if (tgt.hp <= 0) handleMonsterDeath(tgt);
                player.energy -= ENERGY_THRESHOLD;
                updateUI();
            } else {
                logMessage("No target in reach range (2 tiles). Move into range!", 'hint');
            }
        }
        return;
    }

    if (id === 'q' || id === 'e' || id === 'c') {
        if (gameState === 'PLAYING') useSkill(id.toUpperCase());
        return;
    }

    if (e.key === 'f' || e.key === 'F') {
        if (gameState === 'PLAYING') {
            const rangedWep = player.equipment.ranged;
            const wepEffect = rangedWep?.effect;
            if (!rangedWep || (wepEffect !== 'bow' && wepEffect !== 'crossbow')) {
                logMessage("You need a bow or crossbow in your RANGED slot!", "damage");
                return;
            }
            if (player.ammo <= 0) {
                logMessage(wepEffect === 'crossbow' ? "Out of bolts!" : "Out of arrows!", "damage");
                return;
            }
            const nearest = getNearestMonster(player.x, player.y);
            if (nearest && !e.shiftKey) {
                targetX = nearest.x;
                targetY = nearest.y;
                executeRangedAttack(); // Instant Auto-fire
            } else {
                gameState = 'RANGED_TARGETING';
                targetX = nearest ? nearest.x : player.x;
                targetY = nearest ? nearest.y : player.y;
                logMessage("Targeting... (f to fire)", "hint");
                render();
            }
        }
        return;
    }

    // Phase XII: Mage Magic Missile (M key)
    if (e.key === 'm' || e.key === 'M') {
        if (gameState === 'PLAYING' && player.class === 'Mage') {
            if (!player.mana || player.mana < 5) {
                logMessage("Not enough mana! (Need 5)", "damage");
                return;
            }
            const nearest = getNearestMonster(player.x, player.y);
            if (!nearest) { logMessage("No target in sight.", "hint"); return; }
            const dist = Math.abs(nearest.x - player.x) + Math.abs(nearest.y - player.y);
            if (dist > 6) { logMessage("Target out of range.", "hint"); return; }
            // Check LOS
            const line = getLine(player.x, player.y, nearest.x, nearest.y);
            for (let i = 1; i < line.length - 1; i++) {
                if (map[line[i].x][line[i].y].type === 'wall') { logMessage("No line of sight.", "hint"); return; }
            }
            player.mana -= 5;
            const dmg = spellDamage(4 + Math.floor(Math.random() * 5));
            nearest.hp -= dmg;
            spawnParticle(nearest.x, nearest.y, `-${dmg}`, '#3498db');
            logMessage(`Magic Missile hits ${nearest.name} for ${dmg}!`, 'magic');
            if (typeof monsterSpeak === 'function') monsterSpeak(nearest, 'pain');
            if (nearest.hp <= 0) handleMonsterDeath(nearest);
            player.energy -= ENERGY_THRESHOLD;
            updateUI();
            render();
        }
        return;
    }

    if (gameState !== 'PLAYING') return;

    // Number row: inventory selection (1-9) via Quickbar
    if (/^[1-9]$/.test(id)) {
        const entry = !e.repeat && window.quickbarMap && window.quickbarMap[id - 1];
        if (entry) useItem(entry.index);
        return;
    }

    // Stairs: '<' up, '>' down, Enter either way. Not on repeat, or a held key could take the next stairs too
    if (id === '<' || id === '>' || id === 'Enter') {
        if (e.repeat) return;
        const tile = map[player.x][player.y].type;
        const usable = { '<': ['stairs_up'], '>': ['stairs_down'], Enter: ['stairs_up', 'stairs_down'] }[id];
        if (usable.includes(tile)) checkStairs(player.x, player.y, true);
        else if (id !== 'Enter') logMessage(`There are no stairs ${id === '<' ? 'up' : 'down'} here.`, 'hint');
        return;
    }

    // Explicit Pickup
    if (id === 'g' || id === ',') collectItems(player.x, player.y);

    // #33 Search for secret rooms: takes a turn, so it waits until the player can act
    if (id === 'z' && !window.isAutoPlayActive) bufferedAction = { type: 'search' };

    // F5 — Save Game, F9 — Load Game
    if (id === 'F5') { e.preventDefault(); saveGame(); }
    if (id === 'F9') { e.preventDefault(); loadGame(); }
});

    window.addEventListener('keyup', e => {
        const id = keyId(e);
        keys[id] = false;
        menuKeys.delete(id);
    });
    window.addEventListener('blur', () => {
        for (let k in keys) keys[k] = false;
        menuKeys.clear();
    });
    window.addEventListener('resize', resizeCanvas);

    window.inputHandlersInitialized = true;
}

// --- DEBUG AUTOMATION SUITE (Alt + 1-8) ---
function handleDebugKey(e) {
    if (gameState !== 'PLAYING') return;
    if (e.key === '1') { // Skip Floor
        currentFloor++;
        logMessage(`DEBUG: Skipping to Dungeon Level ${currentFloor}`, 'magic');
        generateDungeon();
        computeFOV();
        updateUI();
    }
    if (e.key === '2') { // Add Gold
        player.gold += 1000;
        logMessage("DEBUG: Added 1000 Gold.", "pickup");
        updateUI();
    }
    if (e.ctrlKey && e.key === '3') { // Full Heal
        player.hp = player.maxHp;
        logMessage("DEBUG: Full Heal Applied.", "magic");
        updateUI();
    }
    if (e.ctrlKey && e.key === '4') { // Level Up
        player.xp += 1000;
        logMessage("DEBUG: Added 1000 XP.", "magic");
        updateUI();
    }
    if (e.ctrlKey && e.key === '5') { // Reveal Map
        for (let x = 0; x < MAP_WIDTH; x++) {
            for (let y = 0; y < MAP_HEIGHT; y++) map[x][y].explored = true;
        }
        logMessage("DEBUG: Map Revealed.", "hint");
        render();
    }
    if (e.ctrlKey && e.key === '6') { // Nuke Floor
        entities.forEach(ent => {
            if (!ent.isPlayer && ent.hp > 0) {
                ent.hp = 0;
                ent.char = '%'; ent.color = '#888'; ent.blocksMovement = false;
                ent.name = `${ent.name} remains`;
            }
        });
        logMessage("DEBUG: Floor Nuked!", "damage");
        render();
    }
    if (e.ctrlKey && e.key === '7') { // God Gear
        const gear = [
            ITEM_DB.find(i => i.name === 'Vorpal Sword'),
            ITEM_DB.find(i => i.name === 'Mithril Plate'),
            ITEM_DB.find(i => i.name === 'Helm of Telepathy')
        ];
        gear.forEach(i => {
            if (i) {
                const instance = { ...i, identified: true };
                player.inventory.push(instance);
                let slot = instance.effect === 'esp' ? 'helm' : instance.type;
                player.equipment[slot] = instance;
                if (instance.effect === 'esp') player.hasESP = true;
            }
        });
        logMessage("DEBUG: God Gear Equipped.", "magic");
        updateUI();
    }
    if (e.ctrlKey && e.key === '8') { // Recall to Town
        currentFloor = 0;
        generateTown();
        logMessage("DEBUG: Recalled to Town.", "magic");
        computeFOV();
        updateUI();
    }
    if (e.ctrlKey && e.key === 'g') { // Toggle Tile Graphics
        e.preventDefault();
        if (typeof window.toggleRenderMode === 'function') window.toggleRenderMode();
    }
}

function isMonsterClose() {
    const nearest = getNearestMonster(player.x, player.y);
    return !!nearest && Math.abs(nearest.x - player.x) + Math.abs(nearest.y - player.y) <= 5 && map[nearest.x][nearest.y].visible;
}

/** Runs end before anything the player should decide on. */
function canRunTo(x, y) {
    const tile = map[x] && map[x][y];
    return !!tile && !SOLID_TILES.has(tile.type) && !['locked_door', 'lava', 'ice', 'gas', 'trapdoor'].includes(tile.type) &&
        !(tile.type === 'trap' && !tile.hidden) && !getEntityAt(x, y) && !getMerchantAt(x, y) && !isMonsterClose() && !(player.confusedTimer > 0);
}

// --- Player Action Detection ---
function getPendingAction() {
    let dx = 0; let dy = 0;

    const held = Object.keys(MOVEMENT_KEYS).filter(id => keys[id]);
    const cancelKeysPressed = held.length > 0 || keys['Escape'];

    // Cancel pathing/running/exploring on any directional keypress
    if (cancelKeysPressed) {
        activePath = null;
        isAutoRunning = false;
        isAutoExploring = false;
    }

    // Process active path if no cancel keys pressed
    if (activePath && activePath.length > 0) {
        const nextNode = activePath.shift();
        const step = { type: 'move', dx: nextNode.x - player.x, dy: nextNode.y - player.y };
        const onPath = Math.max(Math.abs(step.dx), Math.abs(step.dy)) === 1;
        // One step per click near monsters, and no walking on after a trap or ice moved the player
        if (!onPath || activePath.length === 0 || isMonsterClose()) activePath = null;
        return onPath ? step : null;
    }

    if (isAutoRunning && held.length === 0) {
        if (canRunTo(player.x + runDirX, player.y + runDirY)) return { type: 'move', dx: runDirX, dy: runDirY };
        isAutoRunning = false;
    }

    // Simultaneous keys make diagonals
    for (const id of held) {
        dx += MOVEMENT_KEYS[id][0];
        dy += MOVEMENT_KEYS[id][1];
    }

    dx = Math.sign(dx);
    dy = Math.sign(dy);

    if (dx !== 0 || dy !== 0) {
        if (keys['Shift']) {
            isAutoRunning = true;
            runDirX = dx;
            runDirY = dy;
        }
        // Consume directional keys after processing to prevent sticky movement
        held.forEach(id => keys[id] = false);
        return { type: 'move', dx, dy };
    }

    const waiting = keys['.'] || keys['Numpad5'];
    if (keys[' '] || waiting) {
        // Space during Autoexplore: Become aggressive/hunt monsters
        if (keys[' '] && isAutoExploring) {
            if (typeof getNearestMonster === 'function') {
                const nearest = getNearestMonster(player.x, player.y);
                if (nearest && map[nearest.x] && map[nearest.x][nearest.y].visible) {
                    isAutoExploring_Aggressive = true;
                    logMessage(`Hunting mode: Active!`, 'damage');
                    keys[' '] = false; // Consume key
                }
            }
        }

        // Auto-attack adjacent
        for (let e of entities) {
            if (!e.isPlayer && e.hp > 0 && Math.abs(e.x - player.x) <= 1 && Math.abs(e.y - player.y) <= 1) {
                isAutoExploring_Aggressive = false; // Stop hunting if we are already in melee
                return { type: 'move', dx: e.x - player.x, dy: e.y - player.y };
            }
        }
        if (waiting) return { type: 'wait' };
        if (keys[' '] && !isAutoExploring) {
            isAutoExploring = true;
            isAutoExploring_Aggressive = false;
            activePath = null;
            keys[' '] = false;
        }
    }
    if (keys['o'] && !isAutoExploring) {
        isAutoExploring = true;
        activePath = null;
    }

    // Persistent auto-explore
    if (isAutoExploring) {
        // Safety: halt on low HP
        if (player.hp <= Math.floor(player.maxHp * 0.3)) {
            isAutoExploring = false;
            activePath = null;
            logMessage("Auto-explore halted — low HP!", "damage");
            return null;
        }

        // Safety: halt if a monster is nearby (unless we have an aggressive path)
        if (typeof getNearestMonster === 'function') {
            const nearest = getNearestMonster(player.x, player.y);
            if (nearest) {
                const dist = Math.abs(nearest.x - player.x) + Math.abs(nearest.y - player.y);
                const isVisible = map[nearest.x] && map[nearest.x][nearest.y] && map[nearest.x][nearest.y].visible;
                if (dist <= 5 && isVisible) {
                    // Check if our current path already leads to this monster
                    const targetOnPath = activePath && activePath.length > 0 && activePath[activePath.length-1].x === nearest.x && activePath[activePath.length-1].y === nearest.y;
                    if (!targetOnPath) {
                        isAutoExploring = false;
                        activePath = null;
                        logMessage("A monster comes into view!", "damage");
                        return null;
                    }
                }
            }
        }

        // Priority 1: Aggressive hunting
        if (isAutoExploring_Aggressive) {
            const nearest = getNearestMonster(player.x, player.y);
            if (nearest && map[nearest.x] && map[nearest.x][nearest.y].visible) {
                const path = findPath(player.x, player.y, nearest.x, nearest.y);
                if (path && path.length > 0) {
                    activePath = path;
                }
            } else {
                isAutoExploring_Aggressive = false;
                logMessage("Hunting target lost.", "hint");
            }
        }

        // Priority 2: Pick up visible items
        const nearestItem = findNearestVisibleItem();
        if (nearestItem) {
            const tx = activePath && activePath.length > 0 ? activePath[activePath.length - 1].x : -1;
            const ty = activePath && activePath.length > 0 ? activePath[activePath.length - 1].y : -1;
            if (nearestItem.x !== tx || nearestItem.y !== ty) {
                let path = findPath(player.x, player.y, nearestItem.x, nearestItem.y);
                if ((!path || path.length === 0) && nearestItem.name === 'Dungeon Key') {
                    path = findPath(player.x, player.y, nearestItem.x, nearestItem.y, false, true);
                }
                if (path && path.length > 0) {
                    activePath = path;
                }
            }
        }

        // Follow existing path
        if (activePath && activePath.length > 0) {
            const nextNode = activePath.shift();
            return { type: 'move', dx: nextNode.x - player.x, dy: nextNode.y - player.y };
        }

        // Priority 3: Fog-of-war exploration
        let path = findNearestUnexplored(player.x, player.y);

        // Priority 4: Level completion (Stairs Down)
        if (!path) {
            let stairsFound = false;
            for (let x = 0; x < MAP_WIDTH; x++) {
                for (let y = 0; y < MAP_HEIGHT; y++) {
                    if (map[x][y].type === 'stairs_down') {
                        stairsFound = true;
                        path = findPath(player.x, player.y, x, y);
                        if (!path || path.length === 0) {
                            path = findPath(player.x, player.y, x, y, false, true);
                        }
                        break;
                    }
                }
                if (stairsFound) break;
            }
        }

        if (path && path.length > 0) {
            activePath = path;
            const nextNode = activePath.shift();
            return { type: 'move', dx: nextNode.x - player.x, dy: nextNode.y - player.y };
        } else {
            isAutoExploring = false;
            logMessage("Nothing left to explore!", "hint");
            return null;
        }
    }

    // Auto-retaliate
    if (player.lastAttackedBy && player.lastAttackedBy.hp > 0 && Math.abs(player.lastAttackedBy.x - player.x) <= 1 && Math.abs(player.lastAttackedBy.y - player.y) <= 1) {
        return { type: 'move', dx: player.lastAttackedBy.x - player.x, dy: player.lastAttackedBy.y - player.y };
    }

    return null;
}

// --- Spell Targeting ---
function executeTargetSpell() {
    gameState = 'PLAYING';
    
    // Phase V: Class Skills routing
    if (activeSpell === 'dash_skill') {
        if (typeof executeDash === 'function') executeDash(targetX, targetY);
        return;
    }
    if (activeSpell === 'arcane_blast_skill') {
        executeArcaneBlast(targetX, targetY);
        return;
    }
    if (activeSpell === 'fireball_skill') {
        if (typeof executeFireball === 'function') executeFireball(targetX, targetY);
        return;
    }

    const item = player.inventory[activeItemIndex];
    if (!item || item.charges <= 0) return;

    item.charges--;
    logMessage(`You fire a ${(activeSpell || '').replace(/_/g, ' ')}!`, 'magic');

    const line = getLine(player.x, player.y, targetX, targetY);
    let hitEntity = null;
    let hx = player.x, hy = player.y;

    for (let i = 1; i < line.length; i++) {
        const pt = line[i];
        if (map[pt.x][pt.y].type === 'wall') {
            hx = pt.x; hy = pt.y;
            break;
        }
        const e = getEntityAt(pt.x, pt.y);
        if (e) {
            hitEntity = e;
            hx = pt.x; hy = pt.y;
            break;
        }
        hx = pt.x; hy = pt.y;
        spawnParticle(pt.x, pt.y, "*", "#9b59b6");
    }

    if (hitEntity) {
        const boost = equipmentBonus('spellBoost') + (player.spellMastery ? player.level * 2 : 0);
        let spellDmg = 0;
        let spellColor = '#bd93f9';
        const sp = activeSpell;
        if (sp === 'magic_missile') { spellDmg = spellDamage(10 + Math.floor(Math.random() * 5) + boost); }
        else if (sp === 'frost') {
            logMessage(`Frost Nova erupts!`, 'magic');
            for (let x = hx - 1; x <= hx + 1; x++) {
                for (let y = hy - 1; y <= hy + 1; y++) {
                    if (x >= 0 && x < MAP_WIDTH && y >= 0 && y < MAP_HEIGHT) {
                        spawnParticle(x, y, '*', '#3498db');
                        let ent = getEntityAt(x, y);
                        if (ent && !ent.isPlayer && ent.hp > 0) {
                            ent.speed = Math.max(2, ent.speed - 5);
                            if (afflictMonster(ent, 'paralyzedTimer', 5)) logMessage(`${ent.name} is frozen!`, 'magic');
                            ent.hp -= spellDamage(5 + boost);
                            spawnParticle(ent.x, ent.y, `-Frozen`, '#3498db');
                            if (ent.hp <= 0) handleMonsterDeath(ent);
                        }
                    }
                }
            }
            // Frost handles its own damage — skip single-target damage below
            player.energy -= ENERGY_THRESHOLD;
            updateUI();
            return;
        }
        else if (sp === 'lightning') {
            spellDmg = spellDamage(15 + Math.floor(Math.random() * 6) + boost);
            spellColor = '#f1c40f';
            const adjChain = entities.find(e => !e.isPlayer && e.hp > 0 && e !== hitEntity &&
                Math.abs(e.x - hitEntity.x) <= 2 && Math.abs(e.y - hitEntity.y) <= 2);
            if (adjChain) {
                const chainDmg = Math.floor(spellDmg * 0.6);
                adjChain.hp -= chainDmg;
                spawnParticle(adjChain.x, adjChain.y, `-${chainDmg} CHAIN`, '#f1c40f');
                logMessage(`Lightning chains to ${adjChain.name}!`, 'magic');
                if (adjChain.hp <= 0) handleMonsterDeath(adjChain);
            }
        }
        else if (sp === 'slow_bolt')  { spellDmg = spellDamage(5); hitEntity.speed = Math.max(2, hitEntity.speed - 4); logMessage(`${hitEntity.name} is slowed!`, 'magic'); spellColor = '#2ecc71'; }
        else if (sp === 'drain_life') {
            spellDmg = spellDamage(12 + Math.floor(Math.random() * 5) + boost);
            player.hp = Math.min(player.maxHp, player.hp + Math.floor(spellDmg / 2));
            spawnParticle(player.x, player.y, `+${Math.floor(spellDmg/2)} HP`, '#2ecc71');
            spellColor = '#e74c3c';
        }
        else if (sp === 'fire_bolt')  { spellDmg = spellDamage(14 + Math.floor(Math.random() * 6) + boost); spellColor = '#e67e22'; }
        else if (sp === 'arcane_blast') { spellDmg = spellDamage(20 + Math.floor(Math.random() * 10) + boost); spellColor = '#9b59b6'; }
        else { spellDmg = spellDamage(10 + Math.floor(Math.random() * 5) + boost); }

        if (hitEntity) {
            hitEntity.hp -= spellDmg;
            spawnParticle(hitEntity.x, hitEntity.y, `-${spellDmg}`, spellColor);
            logMessage(`The ${sp.replace('_',' ')} hits ${hitEntity.name}!`, 'magic');
            if (hitEntity.hp <= 0) {
                handleMonsterDeath(hitEntity);
            }
        }
    } else {
        logMessage(`The missile hits the wall.`, 'hint');
    }

    if (item.charges <= 0) {
        logMessage(`${item.name} crumbles to dust.`, 'damage');
        player.inventory.splice(activeItemIndex, 1);
    }

    player.energy -= ENERGY_THRESHOLD;
    updateUI();
    render();
}

// --- Ranged Attack ---
function executeRangedAttack() {
    gameState = 'PLAYING';
    if (player.ammo <= 0) return;

    // #17 Heavy Crossbow reload mechanic
    const wep = player.equipment.ranged;
    if (!wep) {
        logMessage("You need a ranged weapon equipped!", "damage");
        return;
    }
    if (wep && wep.effect === 'crossbow') {
        if (player.reloading > 0) {
            logMessage(`Reloading... (${player.reloading} turns left)`, 'hint');
            player.reloading--;
            player.energy -= ENERGY_THRESHOLD;
            return;
        }
        player.reloading = 2;
    }

    player.ammo--;
    logMessage(wep && wep.effect === 'crossbow' ? "You fire a bolt!" : "You loose an arrow!", 'pickup');

    const line = getLine(player.x, player.y, targetX, targetY);
    let hitEntity = null;
    let hx = player.x, hy = player.y;

    for (let i = 1; i < line.length; i++) {
        const pt = line[i];
        if (map[pt.x][pt.y].type === 'wall') {
            hx = pt.x; hy = pt.y;
            break;
        }
        const e = getEntityAt(pt.x, pt.y);
        if (e) {
            hitEntity = e;
            hx = pt.x; hy = pt.y;
            break;
        }
        hx = pt.x; hy = pt.y;
    }

    if (hitEntity) {
        let baseAtk = player.atk + (wep ? (wep.atkBonus || 0) + (wep.plusAtk || 0) : 0);
        // Phase XII: Rogue gets +50% bow damage, Dex scaling
        if (player.class === 'Rogue') baseAtk = Math.floor(baseAtk * 1.5);
        baseAtk += Math.floor((player.stats.dex - 10) / 2);
        let dist = Math.sqrt(Math.pow(hitEntity.x - player.x, 2) + Math.pow(hitEntity.y - player.y, 2));
        let falloff = Math.max(0.5, 1.0 - (dist * 0.05));
        let dmg = Math.max(1, Math.floor(baseAtk * falloff) - hitEntity.def + (Math.floor(Math.random() * 3) - 1));

        hitEntity.hp -= dmg;
        spawnParticle(hitEntity.x, hitEntity.y, `-${dmg}`, '#ecf0f1');
        logMessage(`Arrow hits ${hitEntity.name} for ${dmg}!`, 'magic');
        if (hitEntity.hp <= 0) {
            handleMonsterDeath(hitEntity);
        }
    }

    player.energy -= ENERGY_THRESHOLD;
    updateUI();
    render();
}
