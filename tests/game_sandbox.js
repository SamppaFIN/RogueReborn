/**
 * Loads the complete game into a Node VM, in the same script order as index.html,
 * on top of a minimal fake DOM. Use this to test real behaviour across modules.
 *
 *   const game = loadGame();           // fresh game on the intro screen
 *   game.run("startGame('Warrior')");  // evaluate code in the game's global scope
 *   const next = loadGame(game.storage); // "reload the page", keeping localStorage
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

class FakeElement {
    constructor() {
        this.style = {};
        this.children = [];
        this.innerText = '';
        this.innerHTML = '';
        this.value = '';
        this.clientWidth = 800;
        this.clientHeight = 600;
        this.listeners = {};
        const classes = new Set();
        this.classList = {
            add: c => classes.add(c),
            remove: c => classes.delete(c),
            contains: c => classes.has(c),
            toggle: (c, on = !classes.has(c)) => { on ? classes.add(c) : classes.delete(c); return on; }
        };
    }
    get textContent() { return String(this.innerText); }
    set textContent(text) { this.innerText = text; }
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
    fire(type, event = {}) { (this.listeners[type] || []).forEach(fn => fn({ type, preventDefault() {}, ...event })); }
    appendChild(child) { this.children.push(child); }
    removeChild(child) { this.children = this.children.filter(c => c !== child); }
    querySelectorAll() { return []; }
    getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600 }; }
    // Any canvas call is a no-op; gradients need addColorStop
    getContext() {
        return new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {}, width: 0 })) });
    }
    blur() {}
}

function gameScripts() {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    return [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
}

function loadGame(storage = new Map(), innerWidth = 1280) {
    const elements = {};
    const listeners = {};
    const listen = (type, fn) => (listeners[type] = listeners[type] || []).push(fn);

    const sandbox = {
        console: { log() {}, warn() {}, error: console.error },
        document: {
            visibilityState: 'visible',
            body: new FakeElement(),
            getElementById: id => (elements[id] = elements[id] || new FakeElement()),
            createElement: () => new FakeElement(),
            querySelector: () => null,
            querySelectorAll: () => [],
            addEventListener: listen
        },
        localStorage: {
            getItem: k => (storage.has(k) ? storage.get(k) : null),
            setItem: (k, v) => storage.set(k, String(v)),
            removeItem: k => storage.delete(k)
        },
        addEventListener: listen,
        requestAnimationFrame() {},
        setTimeout() {},
        clearTimeout() {},
        performance: { now: () => 0 },
        navigator: { userAgent: 'test' },
        location: { href: 'test', reload() {} },
        screen: { width: 800, height: 600 },
        innerWidth,
        innerHeight: 800
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);

    for (const file of gameScripts()) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), sandbox, { filename: file });
    }
    sandbox.onload();

    return {
        run: code => vm.runInContext(code, sandbox),
        // Values cross the VM boundary as plain data
        get: code => JSON.parse(vm.runInContext(`JSON.stringify(${code}) ?? 'null'`, sandbox)),
        fire: (type, event = {}) => (listeners[type] || []).forEach(fn => fn({ type, preventDefault() {}, ...event })),
        canvas: elements.gameCanvas, elements, storage
    };
}

module.exports = { loadGame };
