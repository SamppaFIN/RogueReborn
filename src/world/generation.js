/**
 * Rogue Reborn - World Generation (Town + Dungeon)
 * Extracted from engine.js for modularity.
 * Dependencies: constants.js, items.js, enemies.js, Entity class
 */
function initMap() {
    map = []; items = []; entities = [];
    if (player) entities.push(player);

    for (let x = 0; x < MAP_WIDTH; x++) {
        map[x] = [];
        for (let y = 0; y < MAP_HEIGHT; y++) {
            // Give walls HP for tunneling
            map[x][y] = { type: 'wall', visible: false, explored: false, char: CHARS.WALL, hp: 30 };
        }
    }
}

function generateTown() {
    initMap();
    window.floorHazard = null; // the town is safe
    logMessage("You rise in the safety of the Town.", 'magic');
    const townRect = new Rect(4, 4, MAP_WIDTH - 8, MAP_HEIGHT - 8);

    for (let x = 0; x < MAP_WIDTH; x++) {
        for (let y = 0; y < MAP_HEIGHT; y++) {
            if (x >= townRect.x && x < townRect.x + townRect.w && y >= townRect.y && y < townRect.y + townRect.h) {
                map[x][y].type = 'floor';
                map[x][y].char = CHARS.FLOOR; // e.g. '.'
                map[x][y].isTown = true;
                map[x][y].color = timeOfDay === 'Day' ? COLORS.TOWN_FLOOR : '#2c1e14';
            } else {
                map[x][y].type = 'wall';
                map[x][y].isTown = true;
                map[x][y].color = timeOfDay === 'Day' ? COLORS.TOWN_WALL : '#4a321d';
            }
        }
    }

    const c = townRect.center();
    if (!player) {
        if (typeof Entity === 'undefined') {
            console.error("Critical: Entity class not found in generateTown.");
            return;
        }
        player = new Entity(c.x, c.y, CHARS.PLAYER, COLORS.PLAYER, 'Player', 30, 5, 2, 10);
        player.isPlayer = true;
        player.gold = 0;
        player.inventory = [];
        player.equipment = { weapon: null, ranged: null, armor: null, helm: null, ring: null, amulet: null, offhand: null }; // #13 added offhand
        player.hasESP = false;
        player.level = 1;
        player.xp = 0;
        player.nextXp = 50;
        player.ammo = 0;
        player.reloading = 0;
        entities.push(player);
    } else {
        player.x = c.x; player.y = c.y; // Spawn center
    }

    // Place stairs down
    map[c.x][c.y + 2].type = 'stairs_down';
    map[c.x][c.y + 2].char = CHARS.STAIRS_DOWN;

    // Helper function for houses
    const buildHouse = (hx, hy, w, h, type, char, color) => {
        for (let x = hx; x < hx + w; x++) {
            for (let y = hy; y < hy + h; y++) {
                if (map[x] && map[x][y]) {
                    map[x][y].type = 'wall';
                    // Solid block for house. TomeNET uses walls like '#'
                    map[x][y].char = '#'; 
                    map[x][y].color = timeOfDay === 'Day' ? '#8B4513' : '#4a250a'; 
                    map[x][y].isTown = true;
                    map[x][y].hp = 999; // Indestructible town walls
                }
            }
        }
        let dx = hx + Math.floor(w / 2);
        let dy = hy + h - 1; // bottom edge
        if (map[dx] && map[dx][dy]) {
            map[dx][dy].type = type;
            map[dx][dy].char = char;
            map[dx][dy].color = color;
            map[dx][dy].isTown = true;
        }
    };

    // Place houses!
    // Top Row
    buildHouse(c.x - 17, c.y - 12, 6, 5, 'shop', '1', COLORS.GOLD);
    buildHouse(c.x - 8,  c.y - 12, 6, 5, 'healer', '4', '#e74c3c');
    buildHouse(c.x + 2,  c.y - 12, 6, 5, 'wizard', '6', '#9b59b6');
    buildHouse(c.x + 11, c.y - 12, 6, 5, 'blacksmith', '3', '#7f8c8d');
    // #39 Relic Altar - Move closer to center (was +20)
    buildHouse(c.x - 26, c.y - 12, 6, 5, 'altar', 'A', '#9b59b6');

    // Middle Row
    buildHouse(c.x - 22, c.y - 3, 5, 5, 'alchemist', '5', '#2ecc71');
    buildHouse(c.x + 17, c.y - 3, 5, 5, 'bank', '8', '#2ecc71');

    // Bottom Row
    buildHouse(c.x - 17, c.y + 6, 6, 5, 'trainer', 'T', '#f39c12');
    buildHouse(c.x - 8,  c.y + 6, 6, 5, 'guildhall', '{', '#bdc3c7');
    buildHouse(c.x + 2,  c.y + 6, 6, 5, 'mayor', 'M', '#f1c40f');
    buildHouse(c.x + 11, c.y + 6, 6, 5, 'stash', '[', '#e67e22');

    // Extremes
    buildHouse(c.x - 26, c.y + 6, 5, 5, 'cartographer', 'C', '#3498db');
    if (timeOfDay === 'Night') {
        buildHouse(c.x + 21, c.y + 6, 5, 5, 'gambler', '7', '#95a5a6');
    }

    // Place Town Well
    map[c.x][c.y - 2].type = 'well';
    map[c.x][c.y - 2].char = 'O';
    map[c.x][c.y - 2].color = '#3498db';
    map[c.x][c.y - 2].isTown = true;

    // Place Beggars/Villagers (Dynamic entities)
    for (let i = 0; i < 6; i++) {
        let vx, vy, tries = 0;
        do {
            vx = c.x + Math.floor(Math.random() * 30) - 15;
            vy = c.y + Math.floor(Math.random() * 20) - 10;
            tries++;
        } while (tries < 100 && (vx < 0 || vx >= MAP_WIDTH || vy < 0 || vy >= MAP_HEIGHT || map[vx][vy].type !== 'floor' || getEntityAt(vx, vy)));
        if (tries < 100) {
            let type = Math.random() < 0.3 ? 'beggar' : 'villager';
            let charC = type === 'beggar' ? 'p' : 'v';
            let colorC = type === 'beggar' ? '#888' : '#ecf0f1';
            let nameC = type === 'beggar' ? 'Beggar' : 'Villager';
            let npc = new Entity(vx, vy, charC, colorC, nameC, 10, 0, 0, 5);
            npc.isTownNPC = true;
            npc.npcType = type;
            entities.push(npc);
        }
    }

    // --- Decorate Town: The Great River & Bridge ---
    const riverY = c.y + 13;
    const riverWidth = 3;
    for (let x = townRect.x; x < townRect.x + townRect.w; x++) {
        for (let ry = riverY; ry < riverY + riverWidth; ry++) {
            if (x >= c.x - 3 && x <= c.x + 3) {
                // The Bridge (wooden path across the river)
                map[x][ry].type = 'bridge';
                map[x][ry].char = '=';
                map[x][ry].color = '#d35400';
            } else {
                // The River
                map[x][ry].type = 'water';
                map[x][ry].char = '~';
                map[x][ry].color = '#3498db';
            }
        }
    }

    // Add some reeds/grass near the river edges
    for (let x = townRect.x; x < townRect.x + townRect.w; x++) {
        if (Math.random() < 0.3) {
            const ry = riverY + (Math.random() < 0.5 ? -1 : riverWidth);
            if (map[x] && map[x][ry] && map[x][ry].type === 'floor') {
                map[x][ry].type = 'reeds';
                map[x][ry].char = '║';
                map[x][ry].color = '#27ae60';
            }
        }
    }

    // 2. Add Trees and Flowers randomly
    for (let i = 0; i < 80; i++) {
        let tx = townRect.x + Math.floor(Math.random() * townRect.w);
        let ty = townRect.y + Math.floor(Math.random() * townRect.h);
        
        if (map[tx] && map[tx][ty] && map[tx][ty].type === 'floor') {
            const distToCenter = Math.abs(tx - c.x) + Math.abs(ty - c.y);
            if (distToCenter < 5) continue;

            const r = Math.random();
            if (r < 0.35) {
                map[tx][ty].type = 'tree';
                map[tx][ty].char = '♣';
                map[tx][ty].color = '#27ae60';
            } else if (r < 0.5) {
                map[tx][ty].type = 'flower';
                map[tx][ty].char = 'v';
                map[tx][ty].color = Math.random() < 0.5 ? '#e74c3c' : '#f1c40f';
            } else if (r < 0.65) {
                map[tx][ty].type = 'grass';
                map[tx][ty].char = '"';
                map[tx][ty].color = '#2ecc71';
            }
        }
    }

    // 3. Add some Benches or Lamps near the center
    const decorPositions = [
        {x: c.x - 3, y: c.y - 1}, {x: c.x + 3, y: c.y - 1},
        {x: c.x - 3, y: c.y + 1}, {x: c.x + 3, y: c.y + 1},
        {x: c.x - 5, y: riverY - 2}, {x: c.x + 5, y: riverY - 2}
    ];
    decorPositions.forEach(pos => {
        if (map[pos.x] && map[pos.x][pos.y] && map[pos.x][pos.y].type === 'floor') {
            map[pos.x][pos.y].type = 'decor';
            map[pos.x][pos.y].char = 'π'; // Bench
            map[pos.x][pos.y].color = '#7f8c8d';
        }
    });

    // Local flavor log
    logMessage("Town Services: 1:Shop, 3:Blacksmith, 4:Inn, 5:Alchemist, 6:Wizard, 8:Bank, T:Trainer, C:Cartographer, M:Mayor, {:Guildhall, [:Stash, A:Altar", "hint");

    // Pre-explore town
    for (let x = 0; x < MAP_WIDTH; x++) {
        for (let y = 0; y < MAP_HEIGHT; y++) {
            if (map[x][y].type !== 'wall') map[x][y].explored = true;
        }
    }
}

/** A floor bought from the cartographer keeps the hazard the player was told about. */
function rollFloorHazard(floor) {
    if (player.scouted && player.scouted.floor === floor) return player.scouted.hazard;
    if (floor < 3 || Math.random() >= 0.25) return null;
    return ['fire', 'ice', 'poison'][Math.floor(Math.random() * 3)];
}

function generateDungeon() {
    window.floorHazard = rollFloorHazard(currentFloor);
    if (window.floorHazard) logMessage(`You feel a strong aura of ${window.floorHazard}...`, 'damage');

    let connected = false;
    let tries = 0;
    while (!connected && tries < 50) {
        tries++;
        initMap();
        if (currentFloor >= 3 && Math.random() < 0.35 && tries < 10) {
            generateCave(); // Cave has its own connectivity check
            clearStartTile();
            return;
        }

        // Vault generation - always try but limit to avoid infinite loops
        const allowVaults = true;

        const rooms = [];
        const MAX_ROOMS = 20;

        for (let i = 0; i < MAX_ROOMS; i++) {
            let w = Math.floor(Math.random() * 8) + 4;
            let h = Math.floor(Math.random() * 8) + 4;
            let x = Math.floor(Math.random() * (MAP_WIDTH - w - 2)) + 1;
            let y = Math.floor(Math.random() * (MAP_HEIGHT - h - 2)) + 1;
            let newRoom = new Rect(x, y, w, h);

            let failed = false;
            for (let r of rooms) {
                if (newRoom.x <= r.x + r.w && newRoom.x + newRoom.w >= r.x &&
                    newRoom.y <= r.y + r.h && newRoom.y + newRoom.h >= r.y) {
                    failed = true; break;
                }
            }

            if (!failed) {
                // 15% chance to be a vault instead of a normal room
                let isVault = false;
                if (allowVaults && currentFloor >= 2 && Math.random() < 0.15) {
                    isVault = placeVault(newRoom, map, entities, items);
                }

                if (!isVault) {
                    createRoom(newRoom);
                }
                
                const c = newRoom.center();

                if (rooms.length === 0) {
                    player.x = c.x; player.y = c.y;
                    map[c.x - 1][c.y].type = 'stairs_up';
                    map[c.x - 1][c.y].char = CHARS.STAIRS_UP;
                } else {
                    const prev = rooms[rooms.length - 1].center();
                    if (Math.random() > 0.5) {
                        createHTunnel(prev.x, c.x, prev.y); createVTunnel(prev.y, c.y, c.x);
                    } else {
                        createVTunnel(prev.y, c.y, prev.x); createHTunnel(prev.x, c.x, c.y);
                    }

                    // Spawn monsters & items
                    if (!newRoom.isVault) {
                        if (Math.random() < 0.8) spawnMonsters(newRoom);
                        if (Math.random() < 0.6) spawnRandomItem(newRoom);
                    }
                }
                rooms.push(newRoom);
            }
        }

        if (rooms.length > 0) {
            const last = rooms[rooms.length - 1].center();
            map[last.x][last.y].type = 'stairs_down';
            map[last.x][last.y].char = CHARS.STAIRS_DOWN;
        }

        // Vault Generation (Erikoiskaupat)
        if (allowVaults && currentFloor >= 3 && Math.random() < 0.35 && rooms.length > 3) {
            // Never the room holding the Balrog: building the vault clears its center and would delete him
            const balrog = entities.find(e => e.baseName === 'Balrog');
            const vaultRooms = rooms.slice(1, -1).filter(r => !balrog ||
                balrog.x < r.x || balrog.x > r.x + r.w || balrog.y < r.y || balrog.y > r.y + r.h);
            let vRoom = vaultRooms[Math.floor(Math.random() * vaultRooms.length)];
            
            // Turn it into a vault
            for (let x = vRoom.x; x < vRoom.x + vRoom.w; x++) {
                for (let y = vRoom.y; y < vRoom.y + vRoom.h; y++) {
                    map[x][y].type = 'wall';
                    map[x][y].char = '%'; // Vault wall
                    map[x][y].color = '#8e44ad'; // Purple wall indicating magic vault
                    map[x][y].hp = 100; // Hard to tunnel
                }
            }
            // Hollow out the center
            for (let x = vRoom.x + 1; x < vRoom.x + vRoom.w - 1; x++) {
                for (let y = vRoom.y + 1; y < vRoom.y + vRoom.h - 1; y++) {
                    map[x][y].type = 'floor';
                    map[x][y].char = CHARS.FLOOR;
                }
            }
            
            // Door at the center bottom edge
            let dx = vRoom.center().x;
            let dy = vRoom.y + vRoom.h - 1;
            map[dx][dy].type = 'locked_door';
            map[dx][dy].char = '+';
            map[dx][dy].color = '#d4ac0d';

            // Ensure cell below door is floor for connectivity
            if (map[dx][dy+1] && map[dx][dy+1].type === 'wall') {
                map[dx][dy+1].type = 'floor';
                map[dx][dy+1].char = CHARS.FLOOR;
            }

            // Spawn Merchant inside
            const vc = vRoom.center();
            entities = entities.filter(e => e.x !== vc.x || e.y !== vc.y);
            
            if (Math.random() < 0.5) {
                const merch = new Entity(vc.x, vc.y, 'g', '#f1c40f', 'Dungeon Merchant', 1, 0, 0, 0);
                merch.isMerchant = true; merch.isPlayer = false;
                merch.blocksMovement = false; merch.energy = 0;
                entities.push(merch);
            } else {
                map[vc.x][vc.y].type = 'gambler';
                map[vc.x][vc.y].char = '7';
                map[vc.x][vc.y].color = '#95a5a6';
            }

            // Spawn Vault Guards (elite enemies guarding the vault)
            if (typeof ENEMY_TYPES !== 'undefined') {
                let guardCount = 2 + Math.floor(Math.random() * 2); // 2 or 3 guards
                for (let i = 0; i < guardCount; i++) {
                    let gx = vRoom.x + 1 + Math.floor(Math.random() * (vRoom.w - 2));
                    let gy = vRoom.y + 1 + Math.floor(Math.random() * (vRoom.h - 2));
                    if ((gx !== vc.x || gy !== vc.y) && map[gx][gy].type === 'floor') {
                        let validEnemies = ENEMY_TYPES.filter(e => currentFloor + 5 >= e.minFloor);
                        if (validEnemies.length > 0) {
                            let eTemplate = validEnemies[Math.floor(Math.random() * validEnemies.length)];
                            let guard = new Entity(gx, gy, eTemplate.char, eTemplate.color, "Elite " + eTemplate.name, Math.floor(eTemplate.hp * 3), eTemplate.atk + 5, eTemplate.def + 3, eTemplate.speed + 1);
                            guard.isElite = true;
                            guard.baseXP = (eTemplate.baseXP || 5) * 4;
                            entities.push(guard);
                        }
                    }
                }
            }
            
            // Scatter a key in the dungeon to open the vault
            let kx, ky, tries = 0;
            do { kx = Math.floor(Math.random() * MAP_WIDTH); ky = Math.floor(Math.random() * MAP_HEIGHT); tries++; }
            while (tries < 60 && map[kx][ky].type !== 'floor');
            if (tries < 60) items.push({ x: kx, y: ky, ...ITEM_DB.find(i => i.name === 'Dungeon Key') });

            logMessage("You feel a strange magical presence...", "magic");
        }

        // Phase V — Lore Altars (environmental storytelling)
        if (Math.random() < 0.30 && rooms.length > 2 && typeof RANDOM_LORE_POOL !== 'undefined') {
            let loreRoom = rooms[1 + Math.floor(Math.random() * (rooms.length - 2))];
            let lc = loreRoom.center();
            if (map[lc.x] && map[lc.x][lc.y] && map[lc.x][lc.y].type === 'floor') {
                let loreKey = RANDOM_LORE_POOL[Math.floor(Math.random() * RANDOM_LORE_POOL.length)];
                map[lc.x][lc.y].type = 'lore_altar';
                map[lc.x][lc.y].char = '&';
                map[lc.x][lc.y].color = '#9b59b6';
                map[lc.x][lc.y].loreKey = loreKey;
            }
        }

        // Phase IV - Dungeon Hazards
        generateHazards(rooms);

        // Connectivity Check
        const sx = player.x, sy = player.y;
        let tx = -1, ty = -1;
        for(let x=0; x<MAP_WIDTH; x++) {
            for(let y=0; y<MAP_HEIGHT; y++) {
                if (map[x][y].type === 'stairs_down') { tx=x; ty=y; break; }
            }
            if (tx !== -1) break;
        }
        
        if (tx !== -1) {
            const path = findPath(sx, sy, tx, ty, true, true);
            if (path && path.length > 0) {
                connected = true;
            } else {
                console.log("(DEBUG) Disconnected dungeon detected, regenerating...");
            }
        } else {
            connected = true; // No stairs_down (shouldn't happen)
        }
    }

    clearStartTile();

    // Phase XI: Level Feeling — convey danger/specialness of this floor
    if (connected) emitLevelFeeling();
}

function generateHazards(rooms) {    
    // Scatter some traps in older rooms
    for (let r of rooms) {
        if (!r.isVault && Math.random() < 0.25 && currentFloor >= 2) {
            const tx = r.x + Math.floor(Math.random() * r.w);
            const ty = r.y + Math.floor(Math.random() * r.h);
            if (tx >= 0 && tx < MAP_WIDTH && ty >= 0 && ty < MAP_HEIGHT && map[tx][ty].type === 'floor') {
                map[tx][ty].type = 'trap';
                map[tx][ty].char = '^';
                map[tx][ty].color = '#e74c3c';
            }
        }
    }
    for (const room of rooms) {
        // 20% chance of a hazard per room
        if (Math.random() > 0.2) continue;
        let hx = Math.floor(Math.random() * (room.w - 2)) + room.x + 1;
        let hy = Math.floor(Math.random() * (room.h - 2)) + room.y + 1;
        const center = room.center();
        if (hx === center.x && hy === center.y) continue;
        if (!map[hx] || map[hx][hy].type !== 'floor' || getEntityAt(hx, hy) || items.some(i => i.x === hx && i.y === hy)) continue;
        const roll = Math.random();
        if (roll < 0.15 && currentFloor >= 2) {
            // #32 Locked Door â€” place door, drop key nearby
            map[hx][hy].type = 'locked_door';
            map[hx][hy].char = '+';
            map[hx][hy].color = '#d4ac0d';
            // Scatter a key somewhere in the dungeon
            let kx, ky, tries = 0;
            do { kx = Math.floor(Math.random() * MAP_WIDTH); ky = Math.floor(Math.random() * MAP_HEIGHT); tries++; }
            while (tries < 60 && map[kx][ky].type !== 'floor');
            if (tries < 60) items.push({ x: kx, y: ky, ...ITEM_DB.find(i => i.name === 'Dungeon Key') });
        } else if (roll < 0.3) {
            // #33 Secret Wall hint â€” this wall can be "searched" to reveal a cache
            const adjWalls = [[hx+1,hy],[hx-1,hy],[hx,hy+1],[hx,hy-1]]
                .filter(([wx,wy]) => wx>=0 && wx<MAP_WIDTH && wy>=0 && wy<MAP_HEIGHT && map[wx][wy].type === 'wall');
            if (adjWalls.length > 0) {
                const [wx, wy] = adjWalls[0];
                map[wx][wy].type = 'secret_wall';
                map[wx][wy].char = '#';
                map[wx][wy].secretCache = true; // has loot behind it
            }
        } else if (roll < 0.55) {
            // #31 Trap tile
            const trapTypes = ['dart', 'poison', 'teleport'];
            map[hx][hy].type = 'trap';
            map[hx][hy].trapKind = trapTypes[Math.floor(Math.random() * trapTypes.length)];
            map[hx][hy].char = '^';
            map[hx][hy].color = '#e74c3c';
            map[hx][hy].hidden = true;
        } else if (roll < 0.75 && currentFloor >= 5) {
            // #38 Lava tile
            map[hx][hy].type = 'lava';
            map[hx][hy].char = '~';
            map[hx][hy].color = '#e67e22';
        } else {
            // #34 Shrine
            map[hx][hy].type = 'shrine';
            map[hx][hy].char = 'A';
            map[hx][hy].color = '#f1c40f';
        }
    }

    // #40 Goblin dungeon merchant â€” floor 5+, 30% chance
    if (currentFloor >= 5 && rooms.length > 3 && Math.random() < 0.3) {
        const mRoom = rooms[Math.floor(Math.random() * rooms.length)];
        const mc = mRoom.center();
        if (map[mc.x][mc.y].type === 'floor' && !getEntityAt(mc.x, mc.y)) {
            const merch = new Entity(mc.x, mc.y, 'g', '#f1c40f', 'Goblin Merchant', 1, 0, 0, 0);
            merch.isMerchant = true; merch.isPlayer = false;
            merch.blocksMovement = false;
            merch.energy = 0;
            entities.push(merch);
            logMessage('A Goblin Merchant lurks in the dungeon! (bump to trade)', 'magic');
        }
    }
}

/** Overlapping rooms and large monsters can put a monster on top of the player: move it away. */
function clearStartTile() {
    let monster;
    while ((monster = getEntityInWay(player, player.x, player.y))) {
        let x, y, tries = 0;
        do {
            x = Math.floor(Math.random() * MAP_WIDTH);
            y = Math.floor(Math.random() * MAP_HEIGHT);
        } while (++tries < 5000 && (map[x][y].type !== 'floor' || getEntityInWay(monster, x, y) ||
            Math.abs(player.x - x) + Math.abs(player.y - y) < 10));
        monster.x = x;
        monster.y = y;
        if (tries >= 5000) break;
    }
}

// Phase XI: Level Feeling — gives the player a sense of what awaits on this floor
function emitLevelFeeling() {
    if (currentFloor <= 0) return;

    // Calculate danger score based on monsters, traps, floor depth, vaults
    let score = 0;
    const monsterCount = entities.filter(e => !e.isPlayer && !e.isTownNPC && !e.isMerchant && e.hp > 0).length;
    const vaultCount = entities.filter(e => e.isElite || e.miniBoss).length;
    const trapCount = items.filter(i => i.isMimic).length;

    score += monsterCount * 3;
    score += vaultCount * 15;
    score += trapCount * 8;
    score += currentFloor * 2;
    if (window.floorHazard) score += 10;
    if (currentFloor >= 10) score += 20;

    let msg, className;
    if (score <= 15) {
        msg = "You feel safe on this level.";
        className = 'hint';
    } else if (score <= 30) {
        msg = "You sense a quiet danger nearby...";
        className = 'hint';
    } else if (score <= 50) {
        msg = "You feel nervous... there is something lurking.";
        className = 'hint';
    } else if (score <= 75) {
        msg = "A chill runs down your spine. This place is perilous!";
        className = 'damage';
    } else if (score <= 110) {
        msg = "You sense overwhelming evil! Steel yourself!";
        className = 'damage';
    } else {
        msg = "OMENS OF DEATH surround you. Tread carefully...";
        className = 'damage';
    }

    logMessage(msg, className);
}

function generateCave() {
    let connected = false;
    let tries = 0;
    while (!connected && tries < 100) {
        tries++;
        initMap();
        let floorCount = 0;
        const targetFloors = Math.floor(MAP_WIDTH * MAP_HEIGHT * 0.45);
        let cx = Math.floor(MAP_WIDTH / 2);
        let cy = Math.floor(MAP_HEIGHT / 2);

        while (floorCount < targetFloors) {
            if (map[cx][cy].type === 'wall') {
                map[cx][cy].type = 'floor';
                map[cx][cy].char = CHARS.FLOOR;
                floorCount++;
            }
            let dir = Math.floor(Math.random() * 4);
            if (dir === 0) cx++; else if (dir === 1) cx--; else if (dir === 2) cy++; else cy--;

            if (cx <= 1 || cx >= MAP_WIDTH - 2 || cy <= 1 || cy >= MAP_HEIGHT - 2) {
                cx = Math.floor(MAP_WIDTH / 2);
                cy = Math.floor(MAP_HEIGHT / 2);
            }
        }

        // Place Stairs Up & Down
        let sx, sy, ex, ey;
        do { sx = Math.floor(Math.random() * MAP_WIDTH); sy = Math.floor(Math.random() * MAP_HEIGHT); } while (map[sx][sy].type !== 'floor');
        map[sx][sy].type = 'stairs_up'; map[sx][sy].char = CHARS.STAIRS_UP;
        player.x = sx; player.y = sy;

        do { ex = Math.floor(Math.random() * MAP_WIDTH); ey = Math.floor(Math.random() * MAP_HEIGHT); } while (map[ex][ey].type !== 'floor' || (Math.abs(sx - ex) + Math.abs(sy - ey) < 20));
        map[ex][ey].type = 'stairs_down'; map[ex][ey].char = CHARS.STAIRS_DOWN;

        for (let i = 0; i < 30 + (currentFloor * 2); i++) {
            let mx, my; do { mx = Math.floor(Math.random() * MAP_WIDTH); my = Math.floor(Math.random() * MAP_HEIGHT); } while (map[mx][my].type !== 'floor' || getEntityAt(mx, my) || (mx === sx && my === sy));
            spawnMonsterAt(mx, my);
        }

        // #24 Floor Guardians (One per unique floor)
        const guardianTemp = ENEMY_TYPES.find(t => t.floorGuardian === currentFloor);
        if (guardianTemp) {
            let gx, gy; 
            do { gx = Math.floor(Math.random() * MAP_WIDTH); gy = Math.floor(Math.random() * MAP_HEIGHT); } 
            while (map[gx][gy].type !== 'floor' || getEntityAt(gx, gy) || (Math.abs(player.x - gx) + Math.abs(player.y - gy) < 10));
            
            const g = new Entity(gx, gy, guardianTemp.char, guardianTemp.color, guardianTemp.name, guardianTemp.hp, guardianTemp.atk, guardianTemp.def, guardianTemp.speed);
            g.element = guardianTemp.element; g.baseXP = guardianTemp.baseXP; g.miniBoss = true;
            if (guardianTemp.invisible) g.invisible = true;
            entities.push(g);
            logMessage(`You feel a dark presence on this floor... ${guardianTemp.name} is near.`, 'damage');
        }

        // #26-30 Environmental Hazards
        placeEnvironmentalHazards();

        // Connectivity Check
        const path = findPath(sx, sy, ex, ey, true, true);
        if (path && path.length > 0) {
            connected = true;
        } else {
            console.log("(DEBUG) Disconnected cave detected, regenerating...");
        }
    }
}

function createRoom(rect) {
    for (let x = rect.x + 1; x < rect.x + rect.w; x++) {
        for (let y = rect.y + 1; y < rect.y + rect.h; y++) {
            map[x][y].type = 'floor'; map[x][y].char = CHARS.FLOOR;
        }
    }
}
function createHTunnel(x1, x2, y) {
    for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) { map[x][y].type = 'floor'; map[x][y].char = CHARS.FLOOR; }
}
function createVTunnel(y1, y2, x) {
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) { map[x][y].type = 'floor'; map[x][y].char = CHARS.FLOOR; }
}
function spawnRandomItem(room) {
    let x = Math.floor(Math.random() * (room.w - 2)) + room.x + 1;
    let y = Math.floor(Math.random() * (room.h - 2)) + room.y + 1;
    if (map[x] && map[x][y].type === 'floor' && !getEntityAt(x, y)) {
        spawnRandomItemAt(x, y);
    }
}

function spawnRandomItemAt(x, y) {
    let validItems = ITEM_DB.filter(i => currentFloor >= (i.minFloor || 1));
    if (validItems.length > 0) {
        let it;
        
        // 15% chance to force a food drop to prevent starvation
        if (Math.random() < 0.15) {
            let foodItems = validItems.filter(i => i.type === 'food');
            if (foodItems.length > 0) {
                it = { ...foodItems[Math.floor(Math.random() * foodItems.length)] };
            }
        }
        
        if (!it) {
            it = { ...validItems[Math.floor(Math.random() * validItems.length)] };
        }
        
        // #12 Apply Ego if applicable
        if (typeof applyEgo !== 'undefined' && (it.type === 'weapon' || it.type === 'armor' || it.type === 'shield' || it.type === 'helm')) {
            it = applyEgo(it);
        }
        
        items.push({ x, y, ...it });
    }
}

function spawnMonsterAt(x, y, isElite = false) {
    if (typeof ENEMY_TYPES === 'undefined') return;
    
    // Default pool
    let validEnemies = ENEMY_TYPES.filter(e => currentFloor >= (e.minFloor || 1) && !e.bloodMoonOnly);
    
    // Blood Moon Injection (25% chance to replace spawn with a Blood Moon exclusive)
    if (typeof window.isBloodMoon !== 'undefined' && window.isBloodMoon && Math.random() < 0.25) {
        let bloodEnemies = ENEMY_TYPES.filter(e => e.bloodMoonOnly);
        if (bloodEnemies.length > 0) {
            validEnemies = bloodEnemies;
        }
    }
    
    if (validEnemies.length === 0) validEnemies = [ENEMY_TYPES[0]];
    
    let template = validEnemies[Math.floor(Math.random() * validEnemies.length)];
    let e = new Entity(x, y, template.char, template.color, template.name, template.hp, template.atk, template.def, template.speed);
    
    // Copy special properties
    if (template.blinker) e.blinker = true;
    if (template.invisible) e.invisible = true;
    if (template.personality) e.personality = template.personality;
    e.baseXP = template.baseXP || 10;
    
    if (isElite) {
        e.name = "Elite " + e.name;
        e.maxHp *= 2; e.hp = e.maxHp;
        e.atk += 3; e.def += 2;
        e.baseXP *= 3;
        e.isElite = true;
    }
    
    entities.push(e);
    return e;
}

function spawnMonsters(room) {
    // 8% chance to spawn a Treasure Boss Pack (starts from floor 2)
    if (Math.random() < 0.08 && (typeof currentFloor === 'undefined' || currentFloor >= 2)) {
        let bossSpawned = false;
        let count = Math.floor(Math.random() * 3) + 3; // 3-5 elite monsters
        for (let i = 0; i < count; i++) {
            let x = Math.floor(Math.random() * (room.w - 2)) + room.x + 1;
            let y = Math.floor(Math.random() * (room.h - 2)) + room.y + 1;
            if (map[x] && map[x][y].type === 'floor' && !getEntityAt(x, y)) {
                let e = spawnMonsterAt(x, y, true); // all elites
                if (e && !bossSpawned) {
                    e.isTreasureBoss = true;
                    e.name = "Hoarder " + e.name;
                    e.color = "#f1c40f"; // Gold color
                    e.maxHp = Math.floor(e.maxHp * 1.5);
                    e.hp = e.maxHp;
                    e.baseXP = Math.floor(e.baseXP * 2);
                    bossSpawned = true;
                }
            }
        }
        return;
    }

    let count = Math.floor(Math.random() * 4) + 2; // 2-5 monsters per room
    for (let i = 0; i < count; i++) {
        let x = Math.floor(Math.random() * (room.w - 2)) + room.x + 1;
        let y = Math.floor(Math.random() * (room.h - 2)) + room.y + 1;
        if (map[x] && map[x][y].type === 'floor' && !getEntityAt(x, y)) {
            spawnMonsterAt(x, y, Math.random() < 0.1); // 10% elite chance
        }
    }
}
function placeEnvironmentalHazards() {
    for (let x = 0; x < MAP_WIDTH; x++) {
        for (let y = 0; y < MAP_HEIGHT; y++) {
            if (map[x][y].type === 'floor') {
                const r = Math.random();
                // 1. Secret Doors (1.5% chance to turn adjacent floor/wall into secret)
                if (r < 0.015 && currentFloor >= 1) {
                    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
                    const d = dirs[Math.floor(Math.random()*4)];
                    const wx = x+d[0], wy = y+d[1];
                    if (wx >= 0 && wx < MAP_WIDTH && wy >= 0 && wy < MAP_HEIGHT && map[wx][wy].type === 'wall') {
                        map[wx][wy].secret = true;
                    }
                }
                // 2. Hazards (Lava, Ice, Gas) - Clusters
                if (r < 0.005) {
                    let hType = null;
                    if (currentFloor >= 5 && Math.random() < 0.3) hType = 'lava';
                    else if (currentFloor >= 3 && Math.random() < 0.4) hType = 'ice';
                    else if (currentFloor >= 2) hType = 'gas';

                    if (hType) {
                        const radius = 1 + Math.floor(Math.random() * 2);
                        for (let ix = x-radius; ix <= x+radius; ix++) {
                            for (let iy = y-radius; iy <= y+radius; iy++) {
                                if (ix >= 0 && ix < MAP_WIDTH && iy >= 0 && iy < MAP_HEIGHT && map[ix][iy].type === 'floor') {
                                    map[ix][iy].type = hType;
                                    map[ix][iy].char = hType === 'lava' ? CHARS.LAVA : (hType === 'ice' ? CHARS.ICE : CHARS.GAS);
                                    map[ix][iy].color = hType === 'lava' ? COLORS.LAVA : (hType === 'ice' ? COLORS.ICE : COLORS.GAS);
                                }
                            }
                        }
                    }
                }
                // 3. Trapdoors
                if (r < 0.002 && currentFloor >= 2) {
                    map[x][y].type = 'trapdoor';
                    map[x][y].char = CHARS.TRAPDOOR;
                    map[x][y].color = COLORS.TRAPDOOR;
                }
            }
        }
    }
}
