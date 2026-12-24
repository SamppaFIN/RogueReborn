/**
 * Rogue Reborn — Tileset
 * Chooses the picture for each map tile, monster, item and hero, and keeps the finished
 * pictures so that each one is painted only once.
 */
const spriteCache = new Map();

function cachedSprite(key, make) {
    if (!spriteCache.has(key)) spriteCache.set(key, make().toCanvas());
    return spriteCache.get(key);
}

/** 0 or 1, changes twice a second: water, fire and breathing */
const animationFrame = (phase = 0) => Math.floor(Date.now() / 480 + phase) % 2;
const hexColor = (color, fallback) => (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color || '') ? color : fallback);

// --- Map ---
const WALL_TILES = new Set(['wall', 'secret_wall', 'locked_door']);
const TOWN_WALL = { floor: '#3a5c36', brick: '#7b776b', top: '#26291f' };
const FLOOR_MIX = [0, 0, 0, 0, 0, 1, 1, 2, 2, 4, 4, 4, 4, 6, 6, 6, 6, 7, 7, 5, 5, 3]; // which slabs: 3 is cracked, 5 has pebbles, 7 moss
const ANIMATED_TILES = new Set(['lava', 'gas', 'water']);

const isKnownTile = (x, y) => !!(map[x] && map[x][y] && (map[x][y].explored || player.hasESP || isHouseTile(x, y)));
/** Houses are the walls with 999 hp, the wall around the town has less */
const isHouseTile = (x, y) => !!(map[x] && map[x][y] && map[x][y].isTown && ((map[x][y].type === 'wall' && map[x][y].hp === 999) || TOWN_BUILDINGS[map[x][y].type]));

/** Which neighbours fit `test`; unknown ones never do, so that walls do not give away hidden rooms */
function openSides(x, y, test) {
    const side = (dx, dy) => isKnownTile(x + dx, y + dy) && test(x + dx, y + dy);
    return { n: side(0, -1), e: side(1, 0), s: side(0, 1), w: side(-1, 0) };
}
const sidesKey = o => (o.n ? 'n' : '') + (o.e ? 'e' : '') + (o.s ? 's' : '') + (o.w ? 'w' : '');

/** The house a tile belongs to: what it is, and all of its tiles */
const houses = new WeakMap(); // map tile -> { kind, tiles }
function houseAt(x, y) {
    if (!houses.has(map[x][y])) {
        const house = { kind: '', tiles: [] }, open = [[x, y]];
        houses.set(map[x][y], house);
        while (open.length) {
            const [i, j] = open.pop();
            house.tiles.push(map[i][j]);
            if (TOWN_BUILDINGS[map[i][j].type]) house.kind = map[i][j].type;
            for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (isHouseTile(a, b) && !houses.has(map[a][b])) { houses.set(map[a][b], house); open.push([a, b]); }
        }
    }
    return houses.get(map[x][y]);
}

/** Streets run past every door and through the square around the well */
const townCenters = new WeakMap(); // map -> place of the square, or null
function isStreet(x, y) {
    if (!townCenters.has(map)) {
        let center = null;
        for (let i = 0; i < MAP_WIDTH && !center; i++) for (let j = 0; j < MAP_HEIGHT; j++) if (map[i][j].type === 'well') { center = { x: i, y: j + 2 }; break; }
        townCenters.set(map, center);
    }
    const center = townCenters.get(map);
    if (!center) return false;
    const dx = x - center.x, dy = y - center.y;
    return dx * dx + dy * dy <= 20 || (Math.abs(dx) <= 1 && dy >= -7 && dy <= 12) || (dy === -7 && dx >= -23 && dx <= 15) || (dy === 2 && Math.abs(dx) <= 20) || (dy === 11 && dx >= -24 && dx <= 24);
}

/** The picture of the map tile at x, y */
function mapSprite(x, y) {
    const tile = map[x][y], type = tile.type, town = currentFloor === 0;
    const theme = town ? TOWN_WALL : MAP_ART.themeOf(currentFloor);
    const night = town && timeOfDay === 'Night';
    // Daylight shows the whole town. A house is seen as a whole, though only its outer walls are in view.
    const lit = tile.visible || (town && !night && !(player.blindTimer > 0)) || (isHouseTile(x, y) && houseAt(x, y).tiles.some(t => t.visible));
    const roll = spriteNoise(x, y, currentFloor);
    const frame = lit ? animationFrame() : 0;
    const finish = s => {
        if (town && window.isBloodMoon) s.tint('#4a0a18', 0.34);
        else if (night) s.tint('#0c1240', 0.42);
        return s;
    };
    const paint = (key, draw, after) => cachedSprite(`${key}|${theme.name || 'town'}|${lit}|${night}|${window.isBloodMoon && town}`, () => {
        const s = new Sprite();
        draw(s); finish(s);
        if (after) after(s);
        return lit ? s : s.tint('#06070c', 0.62);
    });
    const floorLook = FLOOR_MIX[Math.floor(roll * FLOOR_MIX.length)];
    const ground = s => {
        if (!town) MAP_ART.drawFloor(s, theme, floorLook);
        else if (isStreet(x, y)) MAP_ART.drawStreet(s, Math.floor(roll * 4));
        else MAP_ART.drawMeadow(s, Math.floor(roll * 6));
    };
    const groundKey = town ? (isStreet(x, y) ? `street${Math.floor(roll * 4)}` : `meadow${Math.floor(roll * 6)}`) : `floor${floorLook}`;

    if (isHouseTile(x, y)) {
        const { kind } = houseAt(x, y), open = openSides(x, y, (i, j) => !isHouseTile(i, j)), look = Math.floor(roll * 4);
        if (TOWN_BUILDINGS[type]) return paint(`door|${kind}`, s => MAP_ART.drawDoor(s, kind, night));
        if (!isHouseTile(x, y + 1)) return paint(`front|${sidesKey(open)}|${look}`, s => MAP_ART.drawFacade(s, open, look, night), night && (s => { s.r(7, 9, 4.5, 3, '#ffd35e'); s.r(12.5, 9, 4.5, 3, '#ffd35e'); s.r(7, 12.9, 4.5, 3, '#ffe79a'); s.r(12.5, 12.9, 4.5, 3, '#ffe79a'); }));
        return paint(`roof|${kind}|${sidesKey(open)}|${look}`, s => MAP_ART.drawRoof(s, kind, open, look));
    }
    if (type === 'wall' || type === 'secret_wall') {
        const open = openSides(x, y, (i, j) => !WALL_TILES.has(map[i][j].type));
        const magic = tile.char === '%', vault = !magic && tile.color === '#7f8c8d';
        const brick = magic ? '#8a45b8' : vault ? '#94a0ab' : theme.brick;
        const extra = type === 'secret_wall' ? 'crack' : magic ? (roll < 0.4 ? 'rune' : '') : town ? '' : roll < 0.05 ? 'torch' : roll < 0.3 && theme.moss ? 'moss' : '';
        const look = Math.floor(roll * 4);
        return paint(`wall|${brick}|${sidesKey(open)}|${look}|${extra}|${extra === 'torch' ? frame : 0}`, s => {
            MAP_ART.drawWall(s, brick, theme.top, open, look, extra && (() => MAP_ART.wallDecor[extra](s, extra === 'moss' ? theme.moss : frame)));
            if (extra === 'crack' && !open.s) s.t([4, 1, 9, 8, 7, 14, 14, 23], 0.5, 0.5, brick, { flat: true, a: 0.6 });
        });
    }
    if (TOWN_BUILDINGS[type]) return paint(`booth|${type}|${groundKey}`, s => { ground(s); MAP_ART.drawBooth(s, type); });
    if (type === 'trap') {
        const art = tile.hidden ? 'trap_hidden' : MAP_ART.TILE_ART[`trap_${tile.trapKind}`] ? `trap_${tile.trapKind}` : 'trap';
        return paint(`${art}|${groundKey}`, s => { ground(s); MAP_ART.TILE_ART[art](s); });
    }
    if (type === 'shrine') return paint(`shrine|${!!tile.used}|${groundKey}`, s => { ground(s); MAP_ART.TILE_ART.shrine(s, tile.used); });
    if (MAP_ART.TILE_ART[type]) {
        const look = Math.floor(roll * 3), color = hexColor(tile.color, '#e74c3c');
        const banks = type === 'water' ? openSides(x, y, (i, j) => !['water', 'bridge'].includes(map[i][j].type)) : {};
        return paint(`${type}|${groundKey}|${look}|${ANIMATED_TILES.has(type) ? frame : 0}|${sidesKey(banks)}|${type === 'flower' ? color : ''}`, s => { ground(s); MAP_ART.TILE_ART[type](s, look, frame, banks, color); });
    }
    return paint(groundKey, ground);
}

// --- Monsters, townsfolk and the hero ---
/** Prefixes such as "Elite" or "Bloodthirsty" are dropped from the front of the name */
function monsterArtName(e) {
    if (MONSTER_ART[e.baseName]) return e.baseName;
    for (let name = e.name || ''; name; name = name.includes(' ') ? name.slice(name.indexOf(' ') + 1) : '') if (MONSTER_ART[name]) return name;
    return 'Unknown';
}

/** Colored outline for monsters that are more than their name says */
function monsterGlow(e) {
    if (e.isElite || /^Elite /.test(e.name)) return '#f1c40f';
    if (e._isNamed) return '#ff7a1a';
    return /^Insane /.test(e.name) ? '#ff0040' : null;
}

function heroLook() {
    const worn = player.equipment || {}, weapon = worn.weapon || worn.ranged;
    const color = item => (item ? hexColor(item.color, '#9aa3ad') : null);
    const kinds = { daggers: 'dagger', knives: 'dagger', trident: 'spear', crossbow: 'bow' };
    const kind = weapon ? weaponKind(weapon) : '';
    return { class: player.class, armor: color(worn.armor), helm: color(worn.helm), shield: color(worn.offhand), weapon: color(weapon), kind: kinds[kind] || kind };
}

/** Picture and its size on the map. Bosses that cover one tile only are drawn larger than the tile. */
function entitySprite(e, dead = false) {
    const width = (e.w || 1) * SPRITE_UNITS, height = (e.h || 1) * SPRITE_UNITS;
    if (e.isPlayer) {
        const look = heroLook();
        return { image: cachedSprite(`hero|${JSON.stringify(look)}`, () => { const s = new Sprite(); drawHero(s, look); return s.outline(); }), w: 24, h: 24 };
    }
    const name = monsterArtName(e), art = MONSTER_ART[name], glow = dead ? null : monsterGlow(e);
    const fit = Math.min(width / art.w, height / art.h), scale = fit < 1 ? Math.min(1, fit * 1.5) : fit;
    const variant = name === 'Villager' ? entities.indexOf(e) % 3 : 0;
    const image = cachedSprite(`${name}|${scale}|${glow}|${variant}|${dead}`, () => {
        const s = new Sprite(art.w, art.h, scale);
        art.draw(s, variant);
        s.outline(glow || art.rim);
        return dead ? s.tint('#241a22', 0.5) : s;
    });
    return { image, w: art.w * scale, h: art.h * scale, onBack: art.onBack || art.w !== art.h };
}

const calmMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let heroFacing = { x: null, left: false };

function drawEntity(e, ox, oy) {
    const fullW = (e.w || 1) * TILE_SIZE, fullH = (e.h || 1) * TILE_SIZE, unit = TILE_SIZE / SPRITE_UNITS;
    const { image, w, h } = entitySprite(e);
    const cx = ox + fullW / 2, floor = oy + fullH;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, floor - 2 * unit, Math.min(fullW, w * unit) * 0.38, 2.6 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
    let mirrored;
    if (e.isPlayer) {
        if (heroFacing.x !== null && heroFacing.x !== e.x) heroFacing.left = e.x < heroFacing.x;
        heroFacing.x = e.x;
        mirrored = heroFacing.left;
    } else mirrored = !e.isTownNPC && !e.isMerchant && player.x > e.x + (e.w || 1) - 1; // the drawings look left
    const breath = !calmMotion && !(e.sleeping && !e.isPlayer) && animationFrame(entities.indexOf(e) * 0.37) ? unit : 0;
    ctx.save();
    ctx.translate(cx, floor - h * unit - breath);
    if (mirrored) ctx.scale(-1, 1);
    ctx.drawImage(image, -w * unit / 2, 0, w * unit, h * unit);
    ctx.restore();
    return h * unit - fullH; // how far it rises above its tiles
}

function drawCorpse(e, ox, oy) {
    const { image, w, h, onBack } = entitySprite(e, true), unit = TILE_SIZE / SPRITE_UNITS;
    const fullW = (e.w || 1) * TILE_SIZE, fullH = (e.h || 1) * TILE_SIZE;
    ctx.fillStyle = 'rgba(92, 16, 24, 0.55)';
    ctx.beginPath();
    ctx.ellipse(ox + fullW / 2, oy + fullH - 5 * unit, fullW * 0.42, 4 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.globalAlpha *= 0.85;
    ctx.translate(ox + fullW / 2, oy + fullH - (onBack ? h * 0.5 : w * 0.4) * unit);
    if (onBack) ctx.scale(1, -1); else ctx.rotate(Math.PI / 2);
    ctx.drawImage(image, -w * unit * 0.45, -h * unit * 0.45, w * unit * 0.9, h * unit * 0.9);
    ctx.restore();
}

// --- Items ---
function drawItem(item, ox, oy) {
    const kind = itemArtKind(item), color = hexColor(item.color, '#8d99a6'), glow = item.artifact ? '#f2c14e' : null;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(ox + TILE_SIZE / 2, oy + TILE_SIZE * 0.88, TILE_SIZE * 0.3, TILE_SIZE * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(cachedSprite(`item|${kind}|${color}|${glow}`, () => { const s = new Sprite(); ITEM_ART[kind](s, color); return s.outline(glow); }), ox, oy, TILE_SIZE, TILE_SIZE);
}
