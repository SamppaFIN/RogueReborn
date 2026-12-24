/**
 * Rogue Reborn - Save / Load
 * Stores the whole run (player, floor, monsters, items) in localStorage.
 *
 * Two slots: F5/F9 use the manual save, autosave has its own so it never overwrites a manual one.
 * Autosave runs when the floor changes and when the page is hidden or closed.
 */
const SAVE_KEY = 'autonomous_rogue_save';
const AUTOSAVE_KEY = 'autonomous_rogue_autosave';
const SAVE_VERSION = 2;

// Player fields that must not be stored: a live reference to a monster and one-off UI state
const PLAYER_TRANSIENT_FIELDS = ['lastAttackedBy', '_merchantItems', '_merchantMode'];

let lastAutosavedFloor = null;

function canSave() {
    return !!player && !!player.class && !['START', 'INTRO', 'CHAR_CREATE', 'PLAYER_DEAD'].includes(gameState);
}

function buildSaveData() {
    const playerData = { ...player };
    PLAYER_TRANSIENT_FIELDS.forEach(f => delete playerData[f]);

    // Potion/scroll/wand appearances are shuffled on every page load
    const flavors = {};
    ITEM_DB.forEach(i => { if (i.flavor) flavors[i.name] = i.flavor; });

    return {
        version: SAVE_VERSION,
        savedAt: Date.now(),
        player: playerData,
        entities: entities.filter(e => !e.isPlayer),
        items, map, currentFloor,
        floorHazard: window.floorHazard || null,
        identifiedTypes, flavors,
        totalTurns, timeOfDay, bountyTarget, bountyClaimed,
        calendar: { gameDay: window.gameDay, moonPhaseIndex: window.moonPhaseIndex, isBloodMoon: window.isBloodMoon },
        levelUpPending: gameState === 'LEVEL_UP'
    };
}

function readSave(key) {
    try {
        const save = JSON.parse(localStorage.getItem(key));
        return save && save.player ? save : null;
    } catch (err) {
        console.warn(`[Save] Ignoring unreadable save in ${key}:`, err.message);
        return null;
    }
}

function getLatestSave() {
    return [readSave(SAVE_KEY), readSave(AUTOSAVE_KEY)]
        .filter(Boolean)
        .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))[0] || null;
}

function saveGame() {
    if (!canSave()) return;
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(buildSaveData()));
        logMessage('Game Saved! [F5]', 'magic');
        spawnParticle(player.x, player.y, 'SAVED!', '#66fcf1');
    } catch (err) {
        logMessage('Save failed: ' + err.message, 'damage');
    }
}

function autoSave() {
    if (!canSave()) return;
    lastAutosavedFloor = currentFloor;
    try {
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(buildSaveData()));
    } catch (err) {
        console.warn('[Save] Autosave failed:', err.message);
    }
}

// Called from the game loop, so every way of changing floors is covered
function autoSaveOnFloorChange() {
    if (gameState === 'PLAYING' && currentFloor !== lastAutosavedFloor) autoSave();
}

function toEntity(data) {
    return Object.assign(Object.create(Entity.prototype), data);
}

function restoreFullSave(save) {
    player = toEntity(save.player);
    entities = [player, ...save.entities.map(toEntity)];
    items = save.items;
    map = save.map;
    window.floorHazard = save.currentFloor > 0 ? save.floorHazard : null; // older saves could burn in town
    ITEM_DB.forEach(i => { if (save.flavors[i.name]) i.flavor = save.flavors[i.name]; });
    totalTurns = save.totalTurns;
    timeOfDay = save.timeOfDay;
    bountyTarget = save.bountyTarget;
    bountyClaimed = save.bountyClaimed;
    Object.assign(window, save.calendar);
}

// Saves written before version 2 have only some player fields and no floor.
// The floor is generated again, so the old coordinates mean nothing: keep the generated start position.
function restoreLegacySave(save) {
    const { x, y, ...fields } = save.player;
    Object.assign(player, fields);
    if (player.food === undefined) player.food = 3000;
    if (currentFloor === 0) generateTown();
    else generateDungeon();
    player.maxFloor = Math.max(player.maxFloor || 0, currentFloor);
    if (typeof initQuestSystem === 'function') initQuestSystem();
}

function applySave(save) {
    currentFloor = save.currentFloor || 0;
    identifiedTypes = save.identifiedTypes || {};
    if (save.version >= 2) restoreFullSave(save);
    else restoreLegacySave(save);
    syncGearMaxHp(); // saves from before gear changed max HP

    // Nothing from the previous session may keep steering the player
    activePath = null;
    isAutoRunning = false;
    isAutoExploring = false;
    isAutoExploring_Aggressive = false;
    bufferedAction = null;
    isResting = false;
    activeSpell = null;
    activeItemIndex = -1;
    visibleMonsters = new Set();
    window._autoplayCommittedTarget = null;
    window._autoplayCachedPath = null;
    window._autoplayLastPos = null;
    initNoiseMap();

    ['introModal', 'charCreateModal'].forEach(id => document.getElementById(id).classList.remove('active'));
    closeAllModals(); // also sets gameState to PLAYING
    lastAutosavedFloor = currentFloor;
    computeFOV();
    updateUI();
    if (save.levelUpPending && player.skillPoints > 0) openLevelUpModal();
}

function loadSave(save) {
    if (!save) { logMessage('No save found.', 'hint'); return false; }
    try {
        applySave(save);
        logMessage('Game Loaded! [F9]', 'magic');
        spawnParticle(player.x, player.y, 'LOADED!', '#66fcf1');
        return true;
    } catch (err) {
        console.error('[Save] Load failed:', err);
        logMessage('Load failed: ' + err.message, 'damage');
        return false;
    }
}

// F9: the manual save, or the autosave if there is no manual one
function loadGame() {
    return loadSave(readSave(SAVE_KEY) || readSave(AUTOSAVE_KEY));
}

// Intro screen: whichever save is newest
function continueGame() {
    return loadSave(getLatestSave());
}

function updateContinueButton() {
    const btn = document.getElementById('btn-continue');
    if (!btn) return;
    const save = getLatestSave();
    btn.style.display = save ? '' : 'none';
    if (!save) return;
    const where = save.currentFloor ? `Floor ${save.currentFloor}` : 'Town';
    btn.innerText = `Continue: ${save.player.name}, Lvl ${save.player.level} ${save.player.class} (${where})`;
}

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') autoSave(); });
window.addEventListener('pagehide', autoSave);
