/**
 * Rogue Reborn — Buildings
 * The one list of buildings. Bumping, pathfinding, map colors and tooltips all read it.
 */

/**
 * By tile type. `open` runs when the player bumps into the door, `quests` marks a quest giver
 * (`giver` in quest_db.js), `closedAtNight` is the message shown instead at night.
 */
const TOWN_BUILDINGS = {
    shop: { name: 'Shop', open: () => openShop() },
    healer: { name: 'Inn', quests: true, open: () => openInnkeeper() },
    blacksmith: { name: 'Blacksmith', closedAtNight: 'The forge is quiet tonight.', open: () => openBlacksmith() },
    wizard: { name: "Wizard's Tower", quests: true, open: () => openWizard() },
    alchemist: { name: 'Alchemist', quests: true, open: () => openAlchemist() },
    bank: { name: 'Bank', open: () => openBank() },
    stash: { name: 'Stash', open: () => openStash() },
    altar: { name: 'Relic Altar', open: () => openRelicAltar() },
    trainer: { name: 'Class Trainer', quests: true, open: () => openTrainer() },
    guildhall: { name: 'Guildhall', quests: true, open: () => openGuildhall() },
    cartographer: { name: 'Cartographer', quests: true, open: () => openCartographer() },
    mayor: { name: "Mayor's Office", quests: true, open: () => visitMayor() },
    gambler: { name: "Gambler's Den", open: () => visitGambler() }
};

/** Tiles nobody can stand on. Bumping into most of them does something. */
const SOLID_TILES = new Set(['wall', 'secret_wall', 'water', 'tree', 'well', 'shrine', 'lore_altar', ...Object.keys(TOWN_BUILDINGS)]);

function enterBuilding(type) {
    const building = TOWN_BUILDINGS[type];
    if (building.closedAtNight && timeOfDay === 'Night') {
        logMessage(building.closedAtNight, 'hint');
        return;
    }
    // Quests first: the reward may pay for the service
    if (building.quests) handleQuestNPC(type);
    building.open();
}
