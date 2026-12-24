/**
 * Rogue Reborn — Crafting materials
 * They live in a pouch (player.materials: name → count) and take no room among the 30 items.
 * Scrap Metal pays the blacksmith; Magic Components pay the Relic Altar or infuse a weapon.
 */

function materialCount(name) {
    return (player.materials || {})[name] || 0;
}

/** A negative amount spends. */
function addMaterial(name, amount = 1) {
    player.materials = { ...player.materials, [name]: materialCount(name) + amount };
}

/** Moves materials out of the backpack (saves from before the pouch). */
function sortMaterialsIntoPouch() {
    player.inventory.filter(i => i.type === 'material').forEach(i => addMaterial(i.name));
    player.inventory = player.inventory.filter(i => i.type !== 'material');
}

/** Gives the wielded weapon a random element. */
function infuseWeapon() {
    const weapon = player.equipment.weapon;
    if (!weapon) { logMessage('You have no weapon to infuse.', 'hint'); return; }
    if (materialCount('Magic Component') === 0) return;
    addMaterial('Magic Component', -1);
    const elements = ['fire', 'ice', 'lightning', 'poison', 'holy'];
    weapon.element = elements[Math.floor(Math.random() * elements.length)];
    weapon.identified = true;
    logMessage(`The Magic Component glows and infuses your weapon with ${weapon.element}!`, 'magic');
    spawnParticle(player.x, player.y, `${weapon.element.toUpperCase()}!`, '#bd93f9');
    updateUI();
}
