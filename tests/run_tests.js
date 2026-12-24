/**
 * 🌸 Rogue Reborn — Test Runner
 * Minimal Node.js test harness. No external dependencies.
 * Usage: node tests/run_tests.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { loadGame } = require('./game_sandbox');

// --- Minimal Test Framework ---
let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
let currentSuite = '';

function describe(name, fn) {
    currentSuite = name;
    console.log(`\n📦 ${name}`);
    fn();
}

function it(name, fn) {
    totalTests++;
    try {
        fn();
        passedTests++;
        console.log(`  ✅ ${name}`);
    } catch (e) {
        failedTests++;
        console.log(`  ❌ ${name}`);
        console.log(`     → ${e.message}`);
    }
}

function assert(condition, message) {
    if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(actual, expected, message) {
    if (actual !== expected) {
        throw new Error(message || `Expected ${expected}, got ${actual}`);
    }
}

function assertGreater(actual, expected, message) {
    if (!(actual > expected)) {
        throw new Error(message || `Expected ${actual} > ${expected}`);
    }
}

function assertIncludes(arr, item, message) {
    if (!arr.includes(item)) {
        throw new Error(message || `Expected array to include ${item}`);
    }
}

// --- Load Game Code in Sandbox ---
function loadGameContext() {
    // Create a mock DOM/browser environment
    const mockContext = {
        document: {
            getElementById: () => ({ 
                classList: { add: () => {}, remove: () => {} },
                innerHTML: '', innerText: '', style: {},
                clientWidth: 800, clientHeight: 600,
                querySelectorAll: () => [],
                appendChild: () => {},
                scrollTop: 0, scrollHeight: 0,
                children: { length: 0 },
                removeChild: () => {}
            }),
            createElement: () => ({ className: '', innerText: '', style: {} }),
            querySelectorAll: () => []
        },
        window: { addEventListener: () => {}, onload: null },
        localStorage: { getItem: () => null, setItem: () => {} },
        requestAnimationFrame: () => {},
        performance: { now: () => 0 },
        setTimeout: () => {},
        console: console,
        Math: Math,
        Set: Set,
        Infinity: Infinity,
        parseInt: parseInt,
        parseFloat: parseFloat,
        JSON: JSON,
        Object: Object,
        Array: Array,
        Map: Map
    };

    const context = vm.createContext(mockContext);

    // Load files in order
    const files = [
        'src/data/constants.js',
        'src/data/enemies.js',
        'src/data/items.js',
        'src/data/lore.js',
        'src/data/codex.js',
        'src/data/buildings.js',
        'src/data/skill_trees.js',
        'src/ui/renderer.js', // Particle, used by monster speech
        'src/systems/combat.js',
        'src/systems/materials.js',
        'src/systems/effects.js',
        'src/systems/skills.js',
        'src/systems/ai.js'
    ];

    const root = path.resolve(__dirname, '..');
    for (const file of files) {
        const code = fs.readFileSync(path.join(root, file), 'utf8');
        // Node VM doesn't expose top-level 'const' to the context object directly.
        // We evaluate and then explicitly extract known global variables.
        vm.runInContext(code, context, { filename: file });
        
        if (file.includes('constants.js')) {
            context.TILE_SIZE = vm.runInContext('TILE_SIZE', context);
            context.MAP_WIDTH = vm.runInContext('MAP_WIDTH', context);
            context.MAP_HEIGHT = vm.runInContext('MAP_HEIGHT', context);
            context.CHARS = vm.runInContext('CHARS', context);
            context.COLORS = vm.runInContext('COLORS', context);
            context.ENERGY_THRESHOLD = vm.runInContext('ENERGY_THRESHOLD', context);
            // Batch 9: Noise/Awareness constants
            context.NOISE_DECAY_RATE = vm.runInContext('NOISE_DECAY_RATE', context);
            context.BASE_SENSING_RADIUS = vm.runInContext('BASE_SENSING_RADIUS', context);
            context.WAKE_THRESHOLD = vm.runInContext('WAKE_THRESHOLD', context);
            context.NOISE_LEVELS = vm.runInContext('NOISE_LEVELS', context);
        }
        if (file.includes('enemies.js')) {
            context.ENEMY_TYPES = vm.runInContext('ENEMY_TYPES', context);
        }
        if (file.includes('items.js')) {
            context.ITEM_DB = vm.runInContext('ITEM_DB', context);
        }
        if (file.includes('combat.js')) {
            context.Entity = vm.runInContext('Entity', context);
            context.getEntityAt = vm.runInContext('getEntityAt', context);
            context.attemptAction = vm.runInContext('attemptAction', context);
        }
        if (file.includes('ai.js')) {
            context.processMonsterAI = vm.runInContext('processMonsterAI', context);
            context.handlePackAlert = vm.runInContext('handlePackAlert', context);
            context.handleRetreat = vm.runInContext('handleRetreat', context);
            context.handleAmbush = vm.runInContext('handleAmbush', context);
            context.handleSupportAI = vm.runInContext('handleSupportAI', context);
            context.handleBossPhase = vm.runInContext('handleBossPhase', context);
        }
    }

    // Initialize required global state
    context.entities = [];
    context.items = [];
    const W = context.MAP_WIDTH, H = context.MAP_HEIGHT;
    context.map = Array(W).fill(0).map(() => Array(H).fill(0).map(() => ({ type: 'floor', visible: true, explored: true })));
    context.noiseMap = Array(W).fill(0).map(() => Array(H).fill(0));
    context.player = {
        x: 10, y: 10, hp: 100, maxHp: 100, killsByType: {},
        isPlayer: true, blocksMovement: true, name: 'Hero', inventory: [], gold: 0,
        equipment: { weapon: null, armor: null, helm: null, ring: null, amulet: null, offhand: null },
        atk: 5, def: 2, speed: 10, energy: 0, level: 1, xp: 0, nextXp: 50,
        class: 'Warrior', combatSurgeTimer: 0, killCount: 0,
        poisonTimer: 0, confusedTimer: 0, blindTimer: 0, paralyzedTimer: 0,
        regenBoost: 0, regenTimer: 0, hasESP: false, ammo: 0, reloading: 0
    };
    context.currentFloor = 1;
    context.totalTurns = 0;
    context.timeOfDay = 'Day';
    context.gameState = 'PLAYING';
    context.bountyTarget = null;
    context.bountyClaimed = false;
    context.identifiedTypes = {};
    context.logMessage = () => {};
    context.spawnParticle = () => {};
    context.addNoise = (x, y, level) => {
        if (x >= 0 && x < W && y >= 0 && y < H) {
            context.noiseMap[x][y] = Math.max(context.noiseMap[x][y], level);
        }
    };
    // Mock UI/render functions that attemptAction calls
    context.updateUI = () => {};
    context.render = () => {};
    context.computeFOV = () => {};
    context.openShop = () => {};
    context.openInnkeeper = () => {};
    context.openBlacksmith = () => {};
    context.openWizard = () => {};
    context.openBank = () => {};
    context.openAlchemist = () => {};
    context.openTrainer = () => {};
    context.openCartographer = () => {};
    context.openGuildhall = () => {};
    context.openStash = () => {};
    context.closeInventory = () => {};
    context.closeAllModals = () => {};
    context.showGameOverModal = () => {};
    context.getItemName = (item) => item.name || 'item';
    context.discoverLore = () => {};
    context.handleDeath = () => {};
    context.findPath = vm.runInContext('findPath', context);
    context.visibleMonsters = new Set();
    context.isAutoRunning = false;
    context.activePath = null;
    context.isAutoExploring = false;

    return context;
}

// --- Run Test Suites ---
console.log('🌸 Rogue Reborn — Test Suite');
console.log('═'.repeat(50));

const ctx = loadGameContext();

// Load test files
const testFiles = [
    'tests/test_data.js',
    'tests/test_combat.js',
    'tests/test_world.js',
    'tests/test_ai.js',
    'tests/test_spawns.js',
    'tests/test_timers.js',
    'tests/test_effects.js',
    'tests/test_skills.js',
    'tests/test_input.js',
    'tests/test_town.js',
    'tests/test_lore.js',
    'tests/test_dungeon.js',
    'tests/test_autoplay.js',
    'tests/test_sprites.js',
    'tests/test_save.js'
];

const root = path.resolve(__dirname, '..');
for (const tf of testFiles) {
    const fullPath = path.join(root, tf);
    if (fs.existsSync(fullPath)) {
        // Execute test file with our framework functions available
        const testCode = fs.readFileSync(fullPath, 'utf8');
        const testFn = new Function('describe', 'it', 'assert', 'assertEqual', 'assertGreater', 'assertIncludes', 'ctx', 'loadGame', testCode);
        testFn(describe, it, assert, assertEqual, assertGreater, assertIncludes, ctx, loadGame);
    } else {
        console.log(`\n⚠️  Missing: ${tf}`);
    }
}

// --- Summary ---
console.log('\n' + '═'.repeat(50));
console.log(`📊 Results: ${passedTests}/${totalTests} passed, ${failedTests} failed`);
if (failedTests > 0) {
    console.log('💔 Some tests failed!');
    process.exit(1);
} else {
    console.log('🌸 All tests passed!');
    process.exit(0);
}
