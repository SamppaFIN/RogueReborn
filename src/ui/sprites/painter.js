/**
 * Rogue Reborn — Sprite painter
 * All tile graphics are drawn by code, there are no image files. A drawing is a list of simple shapes.
 * The painter turns each shape into pixels, lights it from the top left, puts a soft shadow where it
 * covers an earlier shape, and finally draws a dark outline around the whole figure.
 * Units: a map tile is 24 x 24.
 */
const SPRITE_UNITS = 24;

/** 0..1, always the same for the same place */
function spriteNoise(x, y, seed = 0) {
    let h = Math.imul(x + 374761, 668265263) ^ Math.imul(y + 982451, 2147483629) ^ Math.imul(seed + 7, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** What the drawings share: colors, mixing them, and props. Filled below. */
const SPRITE_KIT = {};

SPRITE_KIT.parseColor = (() => {
    const known = new Map();
    return hex => {
        if (!known.has(hex)) {
            const full = hex.length === 4 ? '#' + [...hex.slice(1)].map(c => c + c).join('') : hex;
            known.set(hex, [1, 3, 5].map(i => parseInt(full.slice(i, i + 2), 16)));
        }
        return known.get(hex);
    };
})();
SPRITE_KIT.mixColor = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t)); // alpha is left out
SPRITE_KIT.LIGHT = [255, 240, 205];
SPRITE_KIT.SHADOW = [22, 12, 46];

class Sprite {
    /** `w` and `h` in units; `scale` is pixels per unit. */
    constructor(w = SPRITE_UNITS, h = SPRITE_UNITS, scale = 1) {
        this.w = w; this.h = h; this.scale = scale;
        this.pw = Math.round(w * scale); this.ph = Math.round(h * scale);
        this.pixels = new Array(this.pw * this.ph).fill(null); // [r, g, b, alpha]
        this.mirrored = false;
    }

    /**
     * Paints every pixel for which `light(x, y)` is a number: -1 is in shadow, 1 faces the light.
     * Options: flat (one color, no shadow around it), a (opacity).
     */
    paint(light, box, color, { flat = false, a = 1 } = {}) {
        const base = SPRITE_KIT.parseColor(color), s = this.scale;
        const tones = flat ? null : [SPRITE_KIT.mixColor(base, SPRITE_KIT.LIGHT, 0.55), SPRITE_KIT.mixColor(base, SPRITE_KIT.LIGHT, 0.26), base, SPRITE_KIT.mixColor(base, SPRITE_KIT.SHADOW, 0.36), SPRITE_KIT.mixColor(base, SPRITE_KIT.SHADOW, 0.6)];
        const x0 = Math.max(0, Math.floor(box[0] * s)), x1 = Math.min(this.pw - 1, Math.ceil(box[2] * s));
        const y0 = Math.max(0, Math.floor(box[1] * s)), y1 = Math.min(this.ph - 1, Math.ceil(box[3] * s));
        const hit = new Map();
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const v = light((x + 0.5) / s, (y + 0.5) / s);
                if (v !== null) hit.set(y * this.pw + x, v);
            }
        }
        if (!flat && a === 1) {
            const shaded = new Set();
            for (const i of hit.keys()) {
                const x = i % this.pw;
                for (const n of [x > 0 ? i - 1 : -1, x < this.pw - 1 ? i + 1 : -1, i - this.pw, i + this.pw]) {
                    if (this.pixels[n] && !hit.has(n)) shaded.add(n);
                }
            }
            for (const n of shaded) this.pixels[n] = [...SPRITE_KIT.mixColor(this.pixels[n], SPRITE_KIT.SHADOW, 0.42), this.pixels[n][3]];
        }
        for (const [i, v] of hit) {
            const c = flat ? base : tones[v > 0.82 ? 0 : v > 0.36 ? 1 : v > -0.42 ? 2 : v > -0.85 ? 3 : 4];
            this.put(i, c, a);
        }
        return this;
    }

    put(i, c, a) {
        const under = this.pixels[i];
        this.pixels[i] = a < 1 && under ? [...SPRITE_KIT.mixColor(under, c, a), Math.max(under[3], a)] : [c[0], c[1], c[2], a];
    }

    mx(x) { return this.mirrored ? this.w - x : x; }

    /** Ellipse */
    e(cx, cy, rx, ry, color, o) {
        cx = this.mx(cx);
        return this.paint((x, y) => {
            const nx = (x - cx) / rx, ny = (y - cy) / ry;
            return nx * nx + ny * ny <= 1 ? -(nx * 0.55 + ny * 0.8) : null;
        }, [cx - rx, cy - ry, cx + rx, cy + ry], color, o);
    }

    /** Polygon: [x, y, x, y, ...] */
    p(points, color, o) {
        const xs = [], ys = [];
        for (let i = 0; i < points.length; i += 2) { xs.push(this.mx(points[i])); ys.push(points[i + 1]); }
        const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
        const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2, rx = (box[2] - box[0]) / 2 || 1, ry = (box[3] - box[1]) / 2 || 1;
        return this.paint((x, y) => {
            let inside = false;
            for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
                if (ys[i] > y !== ys[j] > y && x < (xs[j] - xs[i]) * (y - ys[i]) / (ys[j] - ys[i]) + xs[i]) inside = !inside;
            }
            return inside ? -((x - cx) / rx * 0.62 + (y - cy) / ry * 0.5) : null;
        }, box, color, o);
    }

    /** Limb, tail or tentacle: a smooth line through the points, `r0` thick at the start and `r1` at the end */
    t(points, r0, r1, color, o) {
        const at = i => { const k = Math.max(0, Math.min(points.length / 2 - 1, i)); return [this.mx(points[k * 2]), points[k * 2 + 1]]; };
        const line = [], parts = points.length / 2 - 1;
        for (let i = 0; i < parts; i++) {
            const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
            for (let k = 0; k < (parts > 1 ? 7 : 1); k++) {
                const t = k / 7;
                line.push([0, 1].map(n => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)));
            }
        }
        line.push(at(parts));
        const r = Math.max(r0, r1), xs = line.map(p => p[0]), ys = line.map(p => p[1]);
        return this.paint((x, y) => {
            let best = Infinity, tone = null;
            for (let i = 0; i < line.length - 1; i++) {
                const [ax, ay] = line[i], dx = line[i + 1][0] - ax, dy = line[i + 1][1] - ay;
                const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
                const nx = x - ax - dx * t, ny = y - ay - dy * t, radius = r0 + (r1 - r0) * (i + t) / (line.length - 1);
                const d = Math.hypot(nx, ny) / radius;
                if (d < best) { best = d; tone = -(nx * 0.55 + ny * 0.8) / radius; }
            }
            return best <= 1 ? tone : null;
        }, [Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) + r, Math.max(...ys) + r], color, o);
    }

    /** Flat rectangle; eyes, teeth, buckles and lines */
    r(x, y, w, h, color, o) {
        if (this.mirrored) x = this.w - x - w;
        const min = 1 / this.scale; // never thinner than a pixel
        if (w < min) w = min;
        if (h < min) h = min;
        const c = SPRITE_KIT.parseColor(color), a = (o && o.a) || 1, k = this.scale;
        // A pixel belongs to the rectangle when its middle does
        for (let py = Math.max(0, Math.ceil(y * k - 0.5)); py < this.ph && (py + 0.5) / k < y + h; py++) {
            for (let px = Math.max(0, Math.ceil(x * k - 0.5)); px < this.pw && (px + 0.5) / k < x + w; px++) this.put(py * this.pw + px, c, a);
        }
        return this;
    }

    d(x, y, color, o) { return this.r(x, y, 1, 1, color, o); }

    /** Cuts an elliptic hole */
    erase(cx, cy, rx, ry) {
        for (let i = 0; i < this.pixels.length; i++) {
            const nx = ((i % this.pw + 0.5) / this.scale - this.mx(cx)) / rx, ny = ((Math.floor(i / this.pw) + 0.5) / this.scale - cy) / ry;
            if (nx * nx + ny * ny <= 1) this.pixels[i] = null;
        }
        return this;
    }

    /** Draws the same thing on the left and on the right */
    both(draw) {
        const before = this.mirrored;
        draw(); this.mirrored = !before; draw(); this.mirrored = before;
        return this;
    }

    /** Sprinkles darker and lighter pixels, always in the same places for the same seed */
    grain(seed, amount, strength = 0.12) {
        for (let i = 0; i < this.pixels.length; i++) {
            const n = spriteNoise(i % this.pw, Math.floor(i / this.pw), seed);
            if (this.pixels[i] && n < amount) this.pixels[i] = [...SPRITE_KIT.mixColor(this.pixels[i], n < amount / 2 ? SPRITE_KIT.SHADOW : SPRITE_KIT.LIGHT, strength), this.pixels[i][3]];
        }
        return this;
    }

    /** Dark line around the figure. `glow` gives it a color instead: elites, bosses and artifacts. */
    outline(glow) {
        const found = [];
        for (let y = 0; y < this.ph; y++) {
            for (let x = 0; x < this.pw; x++) {
                const i = y * this.pw + x;
                if (this.pixels[i]) continue;
                const near = [x > 0 && this.pixels[i - 1], x < this.pw - 1 && this.pixels[i + 1], this.pixels[i - this.pw], this.pixels[i + this.pw]].find(p => p);
                if (near) found.push([i, glow ? [...SPRITE_KIT.parseColor(glow), 1] : [...SPRITE_KIT.mixColor(near, [8, 6, 14], 0.82), near[3]]]);
            }
        }
        for (const [i, c] of found) this.pixels[i] = c;
        return this;
    }

    tint(color, amount) {
        this.pixels = this.pixels.map(p => p && [...SPRITE_KIT.mixColor(p, SPRITE_KIT.parseColor(color), amount), p[3]]);
        return this;
    }

    toCanvas() {
        const c = document.createElement('canvas');
        c.width = this.pw; c.height = this.ph;
        const g = c.getContext('2d');
        const same = (a, b) => a && a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
        for (let y = 0; y < this.ph; y++) {
            for (let x = 0; x < this.pw; x++) {
                const p = this.pixels[y * this.pw + x];
                if (!p) continue;
                let run = 1;
                while (x + run < this.pw && same(this.pixels[y * this.pw + x + run], p)) run++;
                g.fillStyle = `rgba(${p[0]},${p[1]},${p[2]},${p[3]})`;
                g.fillRect(x, y, run, 1);
                x += run - 1;
            }
        }
        return c;
    }
}

{
    const BONE = '#e9e2cc', STEEL = '#b4c0cc', IRON = '#76828f', WOOD = '#8a5a32', GOLD = '#f2c14e', LEATHER = '#7a4a2a', INK = '#17121f';

    // Weapons and other things in hand: x, y is the hand
    const sword = (s, x, y, len, c = STEEL) => { s.p([x - 0.2, y, x + 1.8, y, x + 1.8, y - len + 1.5, x + 0.8, y - len, x - 0.2, y - len + 1.5], c); s.r(x - 1, y, 4, 1, GOLD); s.r(x + 0.3, y + 1, 1, 2, LEATHER); };
    const dagger = (s, x, y, c = STEEL) => { s.r(x, y - 5, 1, 5, c); s.r(x + 1, y - 4, 1, 4, IRON); s.r(x - 1, y, 4, 1, WOOD); };
    const staff = (s, x, y0, y1, c = WOOD) => s.t([x, y0, x, y1], 0.8, 0.8, c);
    const axe = (s, x, y0, y1, c = STEEL) => { staff(s, x, y0, y1); s.p([x, y0, x + 4, y0 - 1.5, x + 4.6, y0 + 2.5, x + 3.6, y0 + 5.5, x, y0 + 4], c); };
    const bow = (s, x, y, len, c = WOOD) => { s.r(x - 1.5, y - len / 2 + 0.5, 0.6, len - 1, '#d8d2c0'); s.t([x - 1, y - len / 2, x + 2, y, x - 1, y + len / 2], 0.8, 0.8, c); };
    const flame = (s, x, y, h, c = '#ff8a1e', core = '#ffd95e') => {
        s.p([x - h * 0.34, y, x - h * 0.3, y - h * 0.45, x - h * 0.02, y - h, x + h * 0.1, y - h * 0.55, x + h * 0.32, y - h * 0.6, x + h * 0.34, y], c, { flat: true });
        if (h > 4) s.p([x - h * 0.17, y, x - h * 0.12, y - h * 0.3, x + h * 0.02, y - h * 0.6, x + h * 0.17, y - h * 0.2, x + h * 0.17, y], core, { flat: true });
    };
    const skull = (s, x, y, r, eye = '#17121f', c = BONE) => {
        s.e(x, y, r, r * 0.92, c); s.r(x - r * 0.55, y + r * 0.6, r * 1.1, r * 0.75, c);
        s.r(x - r * 0.62, y - r * 0.2, r * 0.45, r * 0.5, eye); s.r(x + r * 0.17, y - r * 0.2, r * 0.45, r * 0.5, eye); s.r(x - r * 0.12, y + r * 0.45, r * 0.25, r * 0.3, INK);
    };

    Object.assign(SPRITE_KIT, { BONE, STEEL, IRON, WOOD, GOLD, LEATHER, INK, sword, dagger, staff, axe, bow, flame, skull });
}
