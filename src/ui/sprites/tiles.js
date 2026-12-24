/**
 * Rogue Reborn — Map art
 * Ground, walls, water, stairs, houses and everything else that is part of the map.
 * Every drawing fills its whole tile. See painter.js for the shapes.
 */
const MAP_ART = (() => {
    const { parseColor, mixColor, LIGHT, SHADOW, BONE, STEEL, IRON, WOOD, GOLD, LEATHER, INK, flame, skull } = SPRITE_KIT;

    /** The dungeon changes its colors on the way down */
    const DUNGEON_THEMES = [
        { maxFloor: 3, name: 'stone', floor: '#30343d', brick: '#66727f', top: '#1c1f26', moss: null },
        { maxFloor: 6, name: 'crypt', floor: '#2c352f', brick: '#5f7463', top: '#18201b', moss: '#4f8a45' },
        { maxFloor: 10, name: 'deep', floor: '#38292a', brick: '#8a5348', top: '#211617', moss: null },
        { maxFloor: Infinity, name: 'abyss', floor: '#2a2440', brick: '#5d4a94', top: '#161026', moss: '#a64dff' }
    ];
    const themeOf = floor => DUNGEON_THEMES.find(t => floor <= t.maxFloor);

    function drawFloor(s, theme, look) {
        const slabs = [
            [[0, 0, 24, 24]], [[0, 0, 24, 12], [0, 12, 24, 12]], [[0, 0, 12, 24], [12, 0, 12, 24]], [[0, 0, 24, 24]],
            [[0, 0, 14, 12], [14, 0, 10, 12], [0, 12, 8, 12], [8, 12, 16, 12]], [[0, 0, 24, 24]], [[0, 0, 24, 14], [0, 14, 12, 10], [12, 14, 12, 10]], [[0, 0, 24, 24]]
        ][look];
        const base = parseColor(theme.floor);
        s.r(0, 0, 24, 24, theme.floor);
        slabs.forEach(([x, y, w, h], i) => {
            const tone = '#' + mixColor(base, i % 2 ? SHADOW : LIGHT, 0.035).map(v => v.toString(16).padStart(2, '0')).join('');
            s.r(x, y, w, h, tone); s.r(x, y, w, 1, '#ffffff', { a: 0.05 }); s.r(x, y, 1, h, '#ffffff', { a: 0.035 }); s.r(x, y + h - 1, w, 1, '#000000', { a: 0.3 }); s.r(x + w - 1, y, 1, h, '#000000', { a: 0.25 });
        });
        s.grain(look + 11, 0.16, 0.07);
        if (look === 3) s.t([4, 7, 9, 10, 11, 15, 17, 18], 0.5, 0.5, '#000000', { flat: true, a: 0.35 });
        if (look === 5) for (const [x, y] of [[6, 16], [8, 18], [15, 6]]) s.e(x, y, 1.5, 1.1, theme.brick, { a: 0.55 });
        if (look === 7 && theme.moss) for (const [x, y, r] of [[5, 5, 3], [8, 7, 2], [18, 17, 3]]) s.e(x, y, r, r * 0.7, theme.moss, { flat: true, a: 0.22 });
    }

    /** `open`: which neighbours are not wall. A wall with open ground to the south shows its face. */
    function drawWall(s, brick, top, open, look, extra) {
        s.r(0, 0, 24, 24, top); s.grain(look + 31, 0.2, 0.05);
        if (open.s) {
            s.r(0, 7, 24, 17, brick);
            for (const [row, y] of [[0, 7], [1, 12.7], [2, 18.4]]) {
                const shift = (row + look) % 2 ? 6 : 0;
                for (let x = -12 + shift; x < 24; x += 12) {
                    const n = spriteNoise(x + 12, row, look + 5);
                    s.r(x, y, 12, 5.7, n < 0.33 ? '#000000' : '#ffffff', { a: n < 0.33 ? 0.12 : n * 0.09 });
                    s.r(x, y, 12, 1, '#ffffff', { a: 0.16 }); s.r(x, y + 4.7, 12, 1, '#000000', { a: 0.42 }); s.r(x + 11, y, 1, 5.7, '#000000', { a: 0.36 });
                }
            }
            s.grain(look + 3, 0.12, 0.12);
            s.r(0, 6, 24, 1.2, '#ffffff', { a: 0.3 }); s.r(0, 22, 24, 2, '#000000', { a: 0.35 });
            if (extra) extra();
        }
        const lip = (x, y, w, h) => { s.r(x, y, w, h, brick, { a: 0.75 }); };
        if (open.n) { lip(0, 0, 24, 2); s.r(0, 0, 24, 1, '#ffffff', { a: 0.14 }); }
        if (open.w) lip(0, 0, 2, open.s ? 7 : 24);
        if (open.e) lip(22, 0, 2, open.s ? 7 : 24);
    }

    const wallDecor = {
        crack: s => { s.t([9, 8, 12, 12, 10, 16, 14, 22], 0.6, 0.5, '#0a0810', { flat: true, a: 0.75 }); s.t([12, 12, 16, 14], 0.5, 0.4, '#0a0810', { flat: true, a: 0.6 }); },
        torch: s => { s.r(11, 14, 2, 6, WOOD); s.r(10, 13, 4, 1.4, IRON); s.e(12, 10, 5, 4.6, '#ffb52e', { flat: true, a: 0.22 }); flame(s, 12, 13.6, 7); },
        moss: (s, c) => { for (const [x, l] of [[3, 6], [6, 9], [10, 4], [17, 8], [20, 5]]) s.t([x, 7, x + 0.6, 7 + l], 1.1, 0.4, c, { a: 0.8 }); },
        rune: s => { s.p([12, 9, 16, 14, 12, 19.6, 8, 14], '#e6a6ff', { flat: true, a: 0.3 }); s.p([12, 11, 14.4, 14, 12, 17.6, 9.6, 14], '#f3d2ff', { flat: true, a: 0.75 }); }
    };


    const TILE_ART = {
        // --- Dungeon ---
        stairs_down: s => { s.r(2, 2, 20, 20, '#07070b'); for (let i = 0; i < 4; i++) { s.r(3 + i * 1.4, 4 + i * 4.4, 18 - i * 2.8, 3, ['#a49a86', '#7d7566', '#564f45', '#332e29'][i]); s.r(3 + i * 1.4, 4 + i * 4.4, 18 - i * 2.8, 1, '#ffffff', { a: 0.28 - i * 0.06 }); } s.r(1, 1, 22, 2, '#8b8372'); s.r(1, 1, 2, 22, '#7a7263'); s.r(21, 1, 2, 22, '#5d574b'); s.p([9, 9.4, 15, 9.4, 12, 13.4], '#f2c14e', { flat: true }); },
        stairs_up: s => { for (let i = 0; i < 4; i++) { s.r(3, 17.4 - i * 4.6, 18, 4.6, ['#6b6557', '#857e6d', '#a39a86', '#c4baa2'][i]); s.r(3, 17.4 - i * 4.6, 18, 1.4, '#ffffff', { a: 0.3 }); s.r(3, 21 - i * 4.6, 18, 1, '#000000', { a: 0.4 }); } s.both(() => { s.r(1, 2, 2.4, 20, '#4c463c'); s.r(1, 1.4, 2.4, 2, '#8b8372'); }); s.p([9, 13.6, 15, 13.6, 12, 9.4], '#6fd0ff', { flat: true }); },
        locked_door: s => { s.r(1, 1, 22, 23, '#474038'); s.p([3, 24, 3, 8, 6, 3.4, 12, 1.6, 18, 3.4, 21, 8, 21, 24], '#8f5a2a'); for (const x of [7.4, 11.6, 16]) s.r(x, 3, 0.9, 21, '#000000', { a: 0.4 }); for (const y of [8, 18]) s.r(3, y, 18, 2, IRON); s.p([8.6, 11.4, 15.4, 11.4, 15.4, 17.6, 8.6, 17.6], GOLD); s.t([10, 11.4, 10.2, 8.6, 13.8, 8.6, 14, 11.4], 0.8, 0.8, STEEL); s.r(11.4, 13, 1.4, 2.8, INK); },
        lava: (s, look, frame) => { s.r(0, 0, 24, 24, '#d8481a'); for (let i = 0; i < 5; i++) { const x = spriteNoise(i, look, 3) * 24, y = (spriteNoise(i, look, 4) * 24 + frame * 1.5) % 24; s.e(x, y, 5, 2.6, '#ff8a1e', { flat: true, a: 0.8 }); s.e(x + 1, y, 2.6, 1.2, '#ffe06a', { flat: true }); } for (let i = 0; i < 3; i++) { const x = 3 + spriteNoise(i, look, 6) * 17, y = 3 + spriteNoise(i, look, 7) * 17; s.p([x - 3, y, x, y - 2, x + 3.4, y - 0.6, x + 2, y + 2, x - 2, y + 1.6], '#4a1710', { flat: true, a: 0.85 }); } },
        ice: (s, look) => { s.r(0, 0, 24, 24, '#5fa3cc'); s.r(0, 0, 24, 1, '#ffffff', { a: 0.35 }); s.grain(look + 2, 0.12, 0.2); for (let i = 0; i < 3; i++) { const x = spriteNoise(i, look, 8) * 18, y = 3 + spriteNoise(i, look, 9) * 17; s.t([x, y + 3, x + 6, y - 2], 0.6, 0.4, '#e8f8ff', { flat: true, a: 0.8 }); } s.t([4, 20, 10, 15, 13, 17, 20, 9], 0.5, 0.4, '#2f6d99', { flat: true, a: 0.7 }); },
        gas: (s, look, frame) => { for (let i = 0; i < 6; i++) { const x = 3 + spriteNoise(i, look, 1) * 18, y = 4 + spriteNoise(i, look, 2) * 16 + (frame ? -1.4 : 0) * (i % 2 ? 1 : -1); s.e(x, y, 4.4, 3, i % 2 ? '#8fe04a' : '#5cb82e', { flat: true, a: 0.38 }); } s.d(6, 8 + frame, '#d6ff9a'); s.d(16, 15 - frame, '#d6ff9a'); },
        water: (s, look, frame, open) => { s.r(0, 0, 24, 24, '#2a6fb0'); for (let i = 0; i < 4; i++) { const x = (spriteNoise(i, look, 5) * 24 + frame * 3) % 22, y = 2 + i * 6; s.r(x, y, 6, 1, '#7cc4ee', { a: 0.75 }); s.r(x + 2, y + 1, 5, 1, '#1b4f86', { a: 0.6 }); } if (open.n) { s.r(0, 0, 24, 3, '#6b4a2c'); s.r(0, 3, 24, 1, '#d5efff', { a: 0.8 }); } if (open.s) { s.r(0, 21, 24, 1, '#d5efff', { a: 0.7 }); s.r(0, 22, 24, 2, '#6b4a2c'); } },
        trap_hidden: s => { s.r(5, 5, 14, 14, '#000000', { a: 0.16 }); s.r(5, 5, 14, 1, '#ffffff', { a: 0.1 }); s.d(7, 7, '#e04f4f', { a: 0.6 }); s.d(16, 16, '#e04f4f', { a: 0.6 }); },
        trap: s => { s.r(3, 3, 18, 18, '#14121a'); for (const y of [11, 19.6]) for (const x of [6.5, 12, 17.5]) { s.p([x - 2.4, y, x, y - 7, x + 2.4, y], STEEL); s.r(x - 0.5, y - 6, 1, 2, '#ffffff'); } s.r(3, 3, 18, 1, '#b3263a'); s.r(3, 20.4, 18, 1, '#b3263a'); },
        trap_dart: s => { s.r(3, 3, 18, 18, '#2a2630'); s.r(4, 4, 16, 16, '#4a4553'); for (const [x, y] of [[8, 8], [16, 8], [8, 16], [16, 16]]) s.e(x, y, 1.8, 1.8, INK, { flat: true }); s.t([9, 15.6, 15, 9], 0.6, 0.6, WOOD); s.p([13.6, 9, 17, 6.8, 15.6, 11], STEEL); s.t([8, 15, 10, 17], 0.8, 0.6, '#e04f4f'); },
        trap_poison: s => { s.r(3, 3, 18, 18, '#22301f'); for (let i = 0; i < 4; i++) s.r(5, 5 + i * 4, 14, 2, '#10170f'); s.e(12, 11.4, 6.6, 5.4, '#7ddc3c', { flat: true, a: 0.45 }); skull(s, 12, 11, 3.6, '#17301a', '#d9f7a8'); },
        trap_teleport: s => { s.e(12, 12, 9.4, 9.4, '#5a2f9c'); s.e(12, 12, 7.6, 7.6, '#1d0f38'); s.t([12, 12, 14.6, 10, 12, 7.4, 7.8, 10, 8.6, 15.6, 14.4, 17, 18, 12.6], 0.5, 1, '#c98cff', { flat: true }); s.e(12, 12, 1.4, 1.4, '#ffffff', { flat: true }); },
        trapdoor: s => { s.r(3, 3, 18, 18, '#4a3320'); for (let i = 0; i < 4; i++) { s.r(4, 4 + i * 4, 16, 3.4, '#8a5f36'); s.r(4, 4 + i * 4, 16, 0.9, '#b98a54'); } s.both(() => s.r(5.6, 3.6, 1.8, 17, IRON)); s.e(12, 15.4, 2.2, 2.2, STEEL); s.erase(12, 15.4, 1, 1); s.e(12, 15.4, 1, 1, '#3a2614', { flat: true }); },
        vines: s => { for (const [x, c] of [[4, '#3f8a45'], [9, '#58a94e'], [14, '#3f8a45'], [19, '#58a94e']]) { s.t([x, 0, x + 2, 8, x - 1.6, 16, x + 1, 24], 1.1, 0.9, c); s.p([x, 9, x + 3.4, 7, x + 3, 10.6], '#7fcf62'); s.p([x - 1, 17, x - 4, 15, x - 3.6, 19], '#7fcf62'); } },
        shrine: (s, used) => { const stone = used ? '#6d7078' : '#c9c2ae'; if (!used) s.e(12, 9, 9.4, 8.4, '#ffd95e', { flat: true, a: 0.2 }); s.p([4, 23, 5.4, 19, 18.6, 19, 20, 23], stone); s.p([8, 19, 9, 12.6, 15, 12.6, 16, 19], stone); s.p([5.6, 12.8, 5, 10.4, 19, 10.4, 18.4, 12.8], stone); if (used) s.t([8, 10, 12, 8.6, 15, 10], 0.8, 0.5, '#3b3d44'); else { flame(s, 12, 10.6, 9.4, '#ffb52e', '#fff3b8'); s.r(11.4, 14, 1.2, 4, GOLD); s.r(10.2, 15, 3.6, 1.1, GOLD); } },
        lore_altar: s => { s.e(12, 9, 10, 8.4, '#a64dff', { flat: true, a: 0.2 }); s.p([4, 23, 5, 13, 19, 13, 20, 23], '#5a4a78'); s.r(3, 11.6, 18, 2.6, '#8873ab'); s.p([4.4, 10.6, 11.6, 9.4, 11.6, 4.6, 4.8, 5.4], '#f3ead0'); s.p([19.6, 10.6, 12.4, 9.4, 12.4, 4.6, 19.2, 5.4], '#e2d5b4'); for (const y of [6.4, 8]) { s.r(6, y, 4, 0.8, '#7a5ba0'); s.r(14, y, 4, 0.8, '#7a5ba0'); } s.e(12, 18, 2.4, 2.6, '#c98cff'); s.d(11, 17, '#ffffff'); },
        // --- Town ---
        well: s => { s.both(() => s.r(4, 4, 1.8, 13, WOOD)); s.e(12, 17, 8.6, 5.4, '#8d929b'); s.e(12, 15.6, 6.4, 3.4, '#1d3f66', { flat: true }); s.e(10.4, 15, 2.6, 0.9, '#7cc4ee', { flat: true }); for (const x of [6, 10, 14, 17.4]) s.r(x, 18.6, 0.8, 3, '#000000', { a: 0.4 }); s.r(11.6, 6, 0.8, 7, '#d8c9a0'); s.r(10.4, 11.4, 3.4, 3, WOOD); s.p([1.4, 6.6, 12, 0.6, 22.6, 6.6], '#b5403a'); s.r(2, 5.8, 20, 1, '#7c2826'); },
        tree: (s, look) => { const c = ['#3f8a45', '#4f9a3f', '#2f7a50'][look % 3]; s.e(12, 21.4, 7, 2, '#000000', { flat: true, a: 0.3 }); s.t([12, 21.4, 12, 14], 2, 1.6, '#6e4a2c'); if (look === 2) { s.p([12, 0.6, 20, 18, 4, 18], c); s.p([12, 0.6, 17.6, 11, 6.4, 11], c); s.p([12, 0.6, 15.4, 6, 8.6, 6], c); } else { s.both(() => s.e(7.4, 11.6, 5.4, 4.8, c)); s.e(12, 7, 6.4, 5.6, c); s.e(12, 12.4, 5.4, 4.4, c); for (const [x, y] of [[8, 6], [13, 4], [6, 11], [15, 10], [11, 9]]) s.r(x, y, 2, 1, '#ffffff', { a: 0.25 }); if (look === 1) for (const [x, y] of [[7, 9], [15, 7], [12, 13], [18, 12]]) s.r(x, y, 1.6, 1.6, '#e0503f'); } },
        flower: (s, look, frame, open, c) => { for (const [x, y] of [[7, 9], [15, 7], [11, 16], [18, 16]]) { s.r(x - 0.5, y, 1, 4.4, '#3f8a45'); s.r(x - 2, y - 1, 4, 1.4, c); s.r(x - 0.8, y - 2.2, 1.6, 4, c); s.r(x - 0.5, y - 0.8, 1, 1, '#fff7d0'); } },
        grass: s => { for (const [x, y] of [[5, 10], [12, 7], [18, 11], [8, 19], [15, 20]]) for (const d of [-2, 0, 2]) s.t([x, y, x + d * 0.9, y - 4.4 + Math.abs(d) * 0.6], 0.6, 0.4, d ? '#58a94e' : '#8ad46a', { flat: true }); },
        reeds: s => { for (const [x, h] of [[4, 13], [8, 17], [12, 14], [16, 18], [20, 13]]) { s.t([x, 23, x + 1, 23 - h], 0.7, 0.4, '#6aa84e'); s.t([x + 0.9, 24 - h, x + 1, 19.4 - h + 1], 1.1, 0.9, '#7a4a2a'); } },
        decor: s => { s.e(12, 20.6, 9.6, 1.8, '#000000', { flat: true, a: 0.28 }); s.both(() => { s.r(4, 13, 1.8, 7.6, IRON); }); s.r(2, 8, 20, 2.2, '#a8713e'); s.r(2, 10.8, 20, 1.6, '#8f5c30'); s.p([2, 13, 22, 13, 23, 16.4, 1, 16.4], '#b98049'); s.r(1, 16.2, 22, 1, '#6e4522'); },
        bridge: s => { s.r(0, 0, 24, 24, '#6e4522'); for (let i = 0; i < 4; i++) { s.r(0, i * 6, 24, 5, i % 2 ? '#a8713e' : '#b57d46'); s.r(0, i * 6, 24, 1, '#ffffff', { a: 0.2 }); s.d(2, i * 6 + 2, INK); s.d(21, i * 6 + 2, INK); } s.grain(4, 0.16, 0.12); }
    };

    /** Town ground: meadow, and cobbled streets where people walk */
    function drawMeadow(s, look) {
        s.r(0, 0, 24, 24, '#3a5c36'); s.grain(look + 51, 0.4, 0.07);
        for (let i = 0; i < 3; i++) { const x = 2 + spriteNoise(i, look, 21) * 19, y = 4 + spriteNoise(i, look, 22) * 17; s.t([x, y, x - 0.6, y - 2.6], 0.5, 0.4, '#5f8f4c', { flat: true }); s.t([x + 1.4, y, x + 2.2, y - 2.4], 0.5, 0.4, '#4e7c42', { flat: true }); }
    }
    function drawStreet(s, look) {
        s.r(0, 0, 24, 24, '#4e483f');
        for (let row = 0; row < 4; row++) for (let i = -1; i < 3; i++) { const n = spriteNoise(i + 1, row, look + 61), x = i * 9 + (row % 2 ? 4.5 : 0), y = row * 6; s.p([x + 1, y + 1.6, x + 2, y + 0.6, x + 7.4, y + 0.6, x + 8.4, y + 1.8, x + 8.2, y + 5, x + 1.4, y + 5.4], n < 0.33 ? '#7d7466' : n < 0.66 ? '#8b8171' : '#746b5e'); }
    }

    // --- Houses: roof colors and the picture on the sign ---
    const HOUSES = {
        shop: { roof: '#c98a2b', sign: s => { s.e(12, 7, 3.4, 3, '#b5793f'); s.r(10.6, 2.6, 2.8, 1.6, '#b5793f'); s.r(10.4, 4, 3.2, 0.9, GOLD); s.d(11, 7, GOLD); s.d(12, 7, GOLD); } },
        healer: { roof: '#b5403a', sign: s => { s.r(10.6, 2.4, 2.8, 7.4, '#e0344a'); s.r(8.3, 4.7, 7.4, 2.8, '#e0344a'); } },
        wizard: { roof: '#6b45b0', sign: s => { s.p([12, 2, 13.4, 5, 16.6, 5.2, 14, 7, 15, 10, 12, 8.2, 9, 10, 10, 7, 7.4, 5.2, 10.6, 5], '#8a5ae0', { flat: true }); } },
        blacksmith: { roof: '#56616e', sign: s => { s.p([7, 3.6, 17, 3.6, 15, 6, 13.4, 6.4, 13.6, 8, 15.6, 9.6, 8.4, 9.6, 10.4, 8, 10.4, 6.4, 7.4, 5.6], '#3a424d', { flat: true }); } },
        altar: { roof: '#4f3580', sign: s => { s.p([12, 2, 15.6, 6, 12, 10.2, 8.4, 6], '#c03aff'); s.d(11, 4, '#ffffff'); } },
        alchemist: { roof: '#3f8a52', sign: s => { s.e(12, 7, 3, 2.8, '#37c26a'); s.r(11, 2.4, 2, 3, '#7aa7b8'); s.d(11, 6, '#ffffff'); } },
        bank: { roof: '#2f7f74', sign: s => { s.e(12, 6, 3.7, 3.7, '#f2b632'); s.r(11.4, 3.6, 1.2, 4.8, '#8a5a12'); } },
        trainer: { roof: '#c8622a', sign: s => { s.both(() => { s.t([8.4, 9.4, 15.4, 2.8], 0.7, 0.5, '#5b6b7c', { flat: true }); s.t([8.6, 7, 10.8, 9.4], 0.6, 0.6, '#8a5a12', { flat: true }); }); } },
        guildhall: { roof: '#4a6f9c', sign: s => { s.p([8.4, 2.4, 15.6, 2.4, 15.2, 6.6, 12, 10.2, 8.8, 6.6], '#3a6fc0'); s.r(11.5, 3, 1, 5.6, GOLD); } },
        mayor: { roof: '#b8902c', sign: s => { s.p([8, 9.6, 7.4, 3.4, 10, 6, 12, 2.4, 14, 6, 16.6, 3.4, 16, 9.6], '#e0a020'); s.d(12, 8, '#e0344a'); } },
        stash: { roof: '#80542f', sign: s => { s.r(7.6, 3, 8.8, 6.8, '#96602c'); s.r(7.6, 5.6, 8.8, 1, GOLD); s.r(11, 5, 2, 2.4, GOLD); } },
        cartographer: { roof: '#2f78b8', sign: s => { s.p([7.6, 3.2, 10.4, 2.4, 13.4, 3.4, 16.4, 2.6, 16.4, 9.4, 13.4, 10, 10.4, 9, 7.6, 9.8], '#e8d9a8'); s.t([8.8, 8, 11, 5.6, 13, 7], 0.5, 0.4, '#3a78b8', { flat: true }); s.d(14, 5, '#e0344a'); s.d(15, 4, '#e0344a'); s.d(14, 4, '#e0344a'); } },
        gambler: { roof: '#6b5a80', sign: s => { s.r(8.4, 2.4, 7.2, 7.4, '#fbf7ec'); for (const [x, y] of [[9.4, 3.4], [13.6, 3.4], [11.5, 5.6], [9.4, 7.8], [13.6, 7.8]]) s.r(x, y, 1.1, 1.1, '#c02038'); } }
    };
    const PLAIN_HOUSE = { roof: '#7a4a34', sign: () => {} };

    /** `open`: which neighbours are outside the house */
    function drawRoof(s, kind, open, look) {
        const c = (HOUSES[kind] || PLAIN_HOUSE).roof;
        s.r(0, 0, 24, 24, c);
        for (let row = 0; row < 4; row++) {
            const y = row * 6; s.r(0, y, 24, 1, '#ffffff', { a: 0.13 }); s.r(0, y + 4.6, 24, 1.4, '#000000', { a: 0.3 });
            for (let x = (row % 2 ? 3 : 0); x < 24; x += 6) { s.r(x, y, 1, 5, '#000000', { a: 0.2 }); if (spriteNoise(x, row, look) < 0.25) s.r(x + 1, y + 1, 5, 3.6, '#000000', { a: 0.1 }); }
        }
        if (open.n) { s.r(0, 0, 24, 4, c); s.r(0, 0, 24, 1.4, '#ffffff', { a: 0.4 }); s.r(0, 3.4, 24, 1.2, '#000000', { a: 0.4 }); }
        if (open.w) { s.r(0, 0, 2, 24, '#ffffff', { a: 0.24 }); s.r(2, 0, 1, 24, '#000000', { a: 0.25 }); }
        if (open.e) { s.r(22, 0, 2, 24, '#000000', { a: 0.32 }); }
    }
    function drawFacade(s, open, look, night) {
        s.r(0, 0, 24, 24, '#cbb692'); s.grain(look + 71, 0.2, 0.06); s.r(0, 0, 24, 4, '#000000', { a: 0.38 }); s.r(0, 4, 24, 1.6, '#6e4a2c'); s.r(0, 20, 24, 4, '#77706a'); s.r(0, 20, 24, 1, '#a39c94');
        if (open.w) s.r(0, 4, 2.4, 16, '#6e4a2c'); if (open.e) s.r(21.6, 4, 2.4, 16, '#543620');
        s.r(6, 8, 12, 9, '#5a3a20'); s.r(7, 9, 10, 7, night ? '#ffd35e' : '#6fa9c9'); if (night) s.r(8, 12, 8, 4, '#fff0ad', { a: 0.6 }); else s.t([8, 14.6, 11.4, 9.6], 0.7, 0.7, '#d9f0fb', { flat: true, a: 0.8 }); s.r(11.5, 9, 1, 7, '#5a3a20'); s.r(7, 12, 10, 0.9, '#5a3a20'); s.r(5, 17, 14, 1.4, '#8a6238');
    }
    function drawDoor(s, kind, night) {
        const house = HOUSES[kind] || PLAIN_HOUSE;
        s.r(0, 0, 24, 24, '#cbb692'); s.r(0, 20, 24, 4, '#77706a'); s.r(5, 11, 14, 13, '#543620'); s.r(6.6, 12, 10.8, 12, night ? '#7a4a1c' : '#93602f'); for (const x of [9.6, 13.4]) s.r(x, 12, 0.9, 12, '#000000', { a: 0.3 }); s.d(15, 18, GOLD); s.r(5, 23, 14, 1, '#b8b0a4');
        if (night) s.both(() => { s.e(3, 13, 2.4, 2.6, '#ffd35e', { flat: true, a: 0.5 }); s.r(2.4, 12, 1.2, 2, '#fff0ad'); });
        s.p([5, 0.6, 19, 0.6, 19, 11.4, 5, 11.4], '#f1e4c3'); s.r(5, 0.6, 14, 1, house.roof); s.r(5, 10.6, 14, 1, house.roof); s.r(5, 0.6, 1, 11, house.roof); s.r(18, 0.6, 1, 11, house.roof);
        house.sign(s);
    }
    /** A building without a house, such as a gambler's table in a dungeon vault */
    function drawBooth(s, kind) {
        const house = HOUSES[kind] || PLAIN_HOUSE;
        s.both(() => s.r(3, 10, 1.6, 11, WOOD)); s.p([2.6, 15, 21.4, 15, 21.4, 21.6, 2.6, 21.6], '#8a5a32'); s.r(2.6, 15, 18.8, 1.4, '#c08a52'); s.p([1.4, 12.4, 3, 1.4, 21, 1.4, 22.6, 12.4], '#f1e4c3'); s.both(() => s.p([1.4, 12.4, 3, 1.4, 6, 1.4, 5.4, 12.4], house.roof)); house.sign(s);
    }

    return { themeOf, TILE_ART, wallDecor, HOUSES, drawFloor, drawWall, drawMeadow, drawStreet, drawRoof, drawFacade, drawDoor, drawBooth };
})();
