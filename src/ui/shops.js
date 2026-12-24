/**
 * Rogue Reborn - Shop, NPC & Modal Systems
 * Extracted from engine.js for modularity.
 * Dependencies: constants.js, items.js, enemies.js (loaded before this)
 */
function randomizeFlavors() {
    let pColors = [...POTION_COLORS].sort(() => Math.random() - 0.5);
    let sTitles = [...SCROLL_TITLES].sort(() => Math.random() - 0.5);
    let wWoods = [...WAND_WOODS].sort(() => Math.random() - 0.5);

    ITEM_DB.forEach(item => {
        if (item.type === 'potion') item.flavor = `${pColors.pop() || 'Strange'} Potion`;
        if (item.type === 'scroll') item.flavor = `Scroll labeled '${sTitles.pop() || 'UNKNOWN'}'`;
        if (item.type === 'wand') item.flavor = `${wWoods.pop() || 'Weird'} Wand`;
    });
}
randomizeFlavors();

function getItemName(item) {
    if (!item) return "Empty";
    let name = item.name;
    let isUnid = false;

    if (['potion', 'scroll', 'wand'].includes(item.type)) {
        if (identifiedTypes[item.name]) return item.name;
        name = item.flavor || item.name;
        isUnid = true;
    } else if (['weapon', 'armor', 'helm', 'ring', 'amulet', 'shield'].includes(item.type)) {
        if (item.identified) {
            name = item.name;
            if (item.blessed) name = `Blessed ${name}`;
            if (item.cursed) name = `Cursed ${name}`;
            
            // Add (+bonus) to the name - #Infinite: shows enchantment bonus
            if (item.type === 'weapon') {
                const b = item.plusAtk || 0;
                name += ` (+${b}, +${b})`;
            } else if (['armor', 'helm', 'shield', 'ring', 'amulet'].includes(item.type)) {
                const b = item.plusDef || 0;
                name += ` (+${b})`;
            }

            // #38 Sentient Weapon Level
            if (item.sentient && item.itemLvl) name += ` (Lvl ${item.itemLvl})`;
        } else {
            name = `Unidentified ${item.name.split(' (')[0]}`;
            isUnid = true;
        }
    }
    return name + (isUnid ? " (?)" : "");
}

window.startGame = function (className) {
    const nameInput = (document.getElementById('charName') && document.getElementById('charName').value) || 'Nameless';
    
    // Safety: If player doesn't exist yet, try to create it here
    if (!player) {
        console.warn("window.startGame called before player was initialized. Running emergency generateTown.");
        if (typeof generateTown === 'function') {
            generateTown();
        } else {
            console.error("Critical: generateTown not found. Cannot start game.");
            return;
        }
    }

    if (player) {
        player.name = nameInput;
        player.level = 1;
        player.xp = 0;
        player.nextXp = 50;

        player.class = className; // #VIII store class
        player.killCount = 0;     // track total kills for perks
        player.killsByType = {};  // Phase IV: track kills per species for AI reputation
        player.combatSurgeTimer = 0; // Warrior perk
        player.unlockedSkills = [];
        player.skillCooldowns = {};
        player.skillPoints = 0;
        player.inventory = [];    // FIX: Clear inventory on start to avoid duplication
        player.equipment = { weapon: null, ranged: null, armor: null, helm: null, ring: null, amulet: null, offhand: null };
        player.ammo = 0;
        currentFloor = 0;         // FIX: Ensure we start in town
    } else {
        console.error("Critical: Player object still null after emergency initialization.");
        return;
    }

    if (className === 'Warrior') {
        player.maxHp = 40; player.hp = 40; player.atk = 7; player.def = 4; player.speed = 18;
        
        // Warrior equipment
        const swordBase = ITEM_DB.find(i => i.name === 'Short Sword');
        const armorBase = ITEM_DB.find(i => i.name === 'Leather Armor');
        
        if (!swordBase || !armorBase) {
            console.error("Warrior starting items missing from ITEM_DB!", {swordBase, armorBase});
        }

        const sword = { ...swordBase, identified: true, plusAtk: 0, plusDef: 0 };
        const armor = { ...armorBase, identified: true, plusAtk: 0, plusDef: 0 };
        player.equipment.weapon = sword;
        player.equipment.armor = armor;

        logMessage("Warrior Perk: Combat Surge every 5 kills (+2 Atk, 20 turns)", 'magic');
    } else if (className === 'Mage') {
        player.maxHp = 25; player.hp = 25; player.atk = 4; player.def = 2; player.speed = 22;
        player.spellMastery = true; // Spells scale with level
        // Phase XII: Mana system
        player.maxMana = 30; player.mana = 30;
        
        // Mage equipment
        const wandBase = ITEM_DB.find(i => i.name === 'Wand of Magic Missile');
        const daggerBase = ITEM_DB.find(i => i.name === 'Dagger');
        const robesBase = ITEM_DB.find(i => i.name === 'Mage Robes');

        if (!wandBase || !daggerBase || !robesBase) {
            console.error("Mage starting items missing from ITEM_DB!", {wandBase, daggerBase, robesBase});
        }

        const wand = { ...wandBase, identified: true };
        const dagger = { ...daggerBase, identified: true, plusAtk: 0, plusDef: 0 };
        const robes = { ...robesBase, identified: true, plusAtk: 0, plusDef: 0 };
        
        player.inventory.push(wand); // Wand stays in inventory (usable consumable)
        player.equipment.weapon = dagger;
        player.equipment.armor = robes;
        
        identifiedTypes['Wand of Magic Missile'] = true;
        logMessage("Mage Perk: Spell Mastery — spell damage scales with level", 'magic');
    } else if (className === 'Rogue') {
        player.maxHp = 30; player.hp = 30; player.atk = 5; player.def = 3; player.speed = 28;
        player.backstab = true; // First hit from unseen = double damage
        
        // Rogue equipment
        const daggerBase = ITEM_DB.find(i => i.name === 'Dagger');
        const capBase = ITEM_DB.find(i => i.name === 'Leather Cap');

        if (!daggerBase || !capBase) {
            console.error("Rogue starting items missing from ITEM_DB!", {daggerBase, capBase});
        }

        const dagger = { ...daggerBase, identified: true, plusAtk: 0, plusDef: 0 };
        const cap = { ...capBase, identified: true, plusAtk: 0, plusDef: 0 };
        
        player.equipment.weapon = dagger;
        player.equipment.helm = cap;

        logMessage("Rogue Perk: Backstab — first hit from unseen = 2x damage", 'magic');
    }

    // Give every adventurer a Word of Recall scroll to return to town
    const recallScrollBase = ITEM_DB.find(i => i.name === 'Word of Recall');
    if (recallScrollBase) {
        identifiedTypes['Word of Recall'] = true;
        player.inventory.push({ ...recallScrollBase, identified: true });
    }

    // TomeNet: Start with food rations
    player.food = 3000; // Well-fed
    const foodBase = ITEM_DB.find(i => i.name === 'Ration of Food');
    if (foodBase) {
        player.inventory.push({ ...foodBase });
        player.inventory.push({ ...foodBase });
    }

    const modal = document.getElementById('charCreateModal');
    if (modal) modal.classList.remove('active');
    
    // Drop focus so Spacebar doesn't click the start button again!
    if (document.activeElement) document.activeElement.blur();

    gameState = 'PLAYING';
    generateTown();
    if (typeof initQuestSystem === 'function') initQuestSystem();
    computeFOV();
    updateUI();
    logMessage("Welcome to Autonomous Rogue. [J]ournal [K] Skill tree [I]nventory [Q] Class skill", "hint");
};

window.showGameOverModal = function (killerName) {
    gameState = 'PLAYER_DEAD';

    // Calculate Score
    const score = Math.floor(player.xp + (player.gold * 2) + (currentFloor * 100));

    document.getElementById('go-killer').innerText = killerName;
    document.getElementById('go-floor').innerText = currentFloor === 0 ? "Town" : currentFloor;
    document.getElementById('go-level').innerText = player.level;
    document.getElementById('go-gold').innerText = player.gold + ` (+${parseInt(localStorage.getItem('vaultGold') || '0')} in vault)`;
    document.getElementById('go-score').innerText = score;

    // Record Score to Guildhall
    let scores = JSON.parse(localStorage.getItem('tomenet_highscores') || '[]');
    scores.push({
        score: score,
        name: player.name,
        class: player.class || 'Unknown',
        level: player.level,
        floor: currentFloor === 0 ? "Town" : currentFloor,
        killer: killerName
    });
    scores.sort((a,b) => b.score - a.score);
    scores = scores.slice(0, 10); // keep top 10
    localStorage.setItem('tomenet_highscores', JSON.stringify(scores));

    // Reveal all items
    const list = document.getElementById('go-items');
    list.innerHTML = '';

    // Combine equipment and backpack
    let allItems = [];
    Object.values(player.equipment).forEach(eq => { if (eq) allItems.push(eq); });
    player.inventory.forEach(item => {
        if (!Object.values(player.equipment).includes(item)) allItems.push(item);
    });

    if (allItems.length === 0) {
        list.innerHTML = '<li><span style="color:#666">No items carried.</span></li>';
    } else {
        allItems.forEach(item => {
            // Force identify
            if (['potion', 'scroll', 'wand'].includes(item.type)) {
                identifiedTypes[item.name] = true;
            } else {
                item.identified = true;
            }
            list.innerHTML += `<li><span style="color:${item.color}">${getItemName(item)}</span></li>`;
        });
    }

    document.getElementById('deathModal').classList.add('active');
    updateUI();
};

window.openShop = function () {
    gameState = 'SHOP';
    document.getElementById('shopModal').classList.add('active');
    document.getElementById('shopGold').innerText = player.gold;

    // Always include Word of Recall and Food in the shop
    const recallBase = ITEM_DB.find(i => i.name === 'Word of Recall');
    const foodBase = ITEM_DB.find(i => i.name === 'Ration of Food');
    let pool = ITEM_DB.filter(i => i.cost && i.name !== 'Word of Recall' && i.name !== 'Ration of Food').map(i => ({ ...i }));
    pool.sort(() => Math.random() - 0.5);
    
    currentShopItems = pool.slice(0, 5);
    if (recallBase) currentShopItems.push({ ...recallBase });
    if (foodBase) currentShopItems.push({ ...foodBase });
    
    // Mark all shop items as identified
    currentShopItems.forEach(i => {
        if (['potion', 'scroll', 'wand'].includes(i.type)) {
            identifiedTypes[i.name] = true;
        } else {
            i.identified = true;
        }
    });

    currentShopItems.sort(() => Math.random() - 0.5);

    renderShop();
};

window.closeAllModals = function () {
    const modals = [
        'shopModal', 'innkeeperModal', 'blacksmithModal', 'wizardModal',
        'bankModal', 'inventoryModal', 'alchemistModal', 'trainerModal',
        'cartographerModal', 'guildhallModal', 'stashModal', 'deathModal',
        'useModal', 'dropModal', 'historyModal', 'itemModal', 'levelUpModal', 'bestiaryModal',
        'loreModal', 'relicAltarModal', 'victoryModal', 'skillModal', 'questModal'
    ];
    modals.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('active');
    });
    gameState = 'PLAYING';
    updateUI();
};

window.closeShop = function () {
    closeAllModals();
};

window.buyItem = function buyItem(idx, isWizard = false) {
    const item = isWizard ? wizardInventory[idx] : currentShopItems[idx];
    if (player.gold >= item.cost) {
        if (player.inventory.length >= 30) {
            logMessage(`Inventory full!`, 'damage');
            return;
        }
        player.gold -= item.cost;
        let pItem = { ...item };

        // Items bought are identified
        if (['potion', 'scroll', 'wand'].includes(pItem.type)) {
            identifiedTypes[pItem.name] = true;
        } else {
            pItem.identified = true;
        }

        player.inventory.push(pItem);
        logMessage(`Bought ${getItemName(pItem)}.`, 'magic');
        if (isWizard) openWizard(); else openShop();
    } else {
        logMessage(`Not enough gold!`, 'damage');
    }
}

function sellItem(idx) {
    const item = player.inventory[idx];
    if (Object.values(player.equipment).includes(item)) {
        logMessage(`Cannot sell equipped item!`, 'damage');
        return;
    }
    const sellValue = Math.max(1, Math.floor((item.cost || 5) * 0.4));
    player.gold += sellValue;
    player.inventory.splice(idx, 1);
    logMessage(`Sold ${getItemName(item)} for ${sellValue}g.`);
    openShop();
}

// --- Innkeeper Modal ---
window.openInnkeeper = function () {
    gameState = 'INNKEEPER';
    document.getElementById('innkeeperModal').classList.add('active');
};

window.buyHeal = function () {
    if (player.hp === player.maxHp && (player.food === undefined || player.food >= 3000) && !hasAilment()) {
        logMessage("You are already at full health and full stomach.");
        return;
    }
    if (player.gold >= 20) {
        player.gold -= 20;
        player.hp = player.maxHp;
        cureAilments();
        if (typeof player.food !== 'undefined') player.food = 3000;
        player.energy = 0; // Resting passes a little time safely
        
        // Advance Time
        if (typeof window.gameDay !== 'undefined') {
            window.gameDay++;
            window.moonPhaseIndex = (window.moonPhaseIndex + 1) % window.moonPhases.length;
            window.isBloodMoon = false;
            
            // Check for Full Moon -> Blood Moon
            if (window.moonPhases[window.moonPhaseIndex] === 'Full Moon') {
                if (Math.random() < 0.25) { // 25% chance of blood moon
                    window.isBloodMoon = true;
                    logMessage(`The sky turns crimson... It is a Blood Moon!`, 'damage');
                }
            }
        }

        logMessage("You rest at the inn. You wake up the next day, fully healed!", 'magic');
        closeInnkeeper();
    } else {
        logMessage("Not enough gold!", 'damage');
    }
};

window.closeInnkeeper = function () {
    closeAllModals();
};

// --- Blacksmith Modal ---
function getUpgradeCost(item) {
    if (!item) return 0;
    const currentBonus = (item.atkBonus || 0) + (item.defBonus || 0);
    return 50 * Math.pow(2, Math.max(0, currentBonus));
}

function getScrapNeeded(item) {
    return 1 + Math.floor(Math.max(0, (item.atkBonus || 0) + (item.defBonus || 0)) / 2);
}

window.openBlacksmith = function () {
    gameState = 'BLACKSMITH';
    const modal = document.getElementById('blacksmithModal');

    // Weapon
    const w = player.equipment.weapon;
    const wName = document.getElementById('bs-weapon-name');
    const wBtn = document.getElementById('bs-btn-weapon');
    if (w) {
        let dText = w.durability !== undefined ? ` (${w.durability}/${w.maxDurability})` : "";
        wName.innerText = getItemName(w) + dText;
        wName.style.color = w.color;
        const cost = getUpgradeCost(w);
        const scrapNeeded = getScrapNeeded(w);
        const hasScrap = player.inventory.filter(i => i.name === 'Scrap Metal').length >= scrapNeeded;
        document.getElementById('bs-cost-weapon').innerText = `${cost}g + ${scrapNeeded} Scrap`;
        wBtn.style.display = 'block';
        wBtn.disabled = (player.gold < cost || !hasScrap);
    } else {
        wName.innerText = "Empty"; wName.style.color = '#888'; wBtn.style.display = 'none';
    }

    // Armor
    const a = player.equipment.armor;
    const aName = document.getElementById('bs-armor-name');
    const aBtn = document.getElementById('bs-btn-armor');
    if (a) {
        let dText = a.durability !== undefined ? ` (${a.durability}/${a.maxDurability})` : "";
        aName.innerText = getItemName(a) + dText;
        aName.style.color = a.color;
        const cost = getUpgradeCost(a);
        const scrapNeeded = getScrapNeeded(a);
        const hasScrap = player.inventory.filter(i => i.name === 'Scrap Metal').length >= scrapNeeded;
        document.getElementById('bs-cost-armor').innerText = `${cost}g + ${scrapNeeded} Scrap`;
        aBtn.style.display = 'block';
        aBtn.disabled = (player.gold < cost || !hasScrap);
    } else {
        aName.innerText = "Empty"; aName.style.color = '#888'; aBtn.style.display = 'none';
    }

    // Repair All Section
    let repairCost = 0;
    const toRepair = Object.values(player.equipment).filter(i => i && i.durability !== undefined && i.durability < i.maxDurability);
    toRepair.forEach(i => { repairCost += (i.maxDurability - i.durability); });
    
    const repairBtn = document.querySelector('#blacksmithModal button[onclick="repairAllEquipped()"]');
    if (repairBtn) {
        repairBtn.innerText = `Repair All (${repairCost}g)`;
        repairBtn.disabled = (repairCost === 0 || player.gold < repairCost);
        repairBtn.className = (repairCost === 0 || player.gold < repairCost) ? 'btn shop-btn-disabled' : 'btn shop-btn';
    }

    modal.classList.add('active');
};

window.upgradeEquipped = function (slot) {
    const item = player.equipment[slot];
    if (!item) return;
    const cost = getUpgradeCost(item);
    const scrapNeeded = getScrapNeeded(item);
    
    const scrapIndices = [];
    player.inventory.forEach((itm, idx) => {
        if (itm.name === 'Scrap Metal') scrapIndices.push(idx);
    });

    if (player.gold >= cost && scrapIndices.length >= scrapNeeded) {
        player.gold -= cost;
        // Remove scrap
        for (let i = 0; i < scrapNeeded; i++) {
            const sIdx = player.inventory.findIndex(itm => itm.name === 'Scrap Metal');
            player.inventory.splice(sIdx, 1);
        }

        if (slot === 'weapon') {
            item.atkBonus = (item.atkBonus || 0) + 1;
        } else if (slot === 'armor') {
            item.defBonus = (item.defBonus || 0) + 1;
        }
        item.identified = true;
        logMessage(`Blacksmith reforges your ${getItemName(item)}! (+1 bonus)`, 'magic');
        openBlacksmith();
        updateUI();
    } else {
        logMessage("You lack the materials or gold for reforging.", "damage");
    }
};

window.repairAllEquipped = function() {
    let repairCost = 0;
    const toRepair = Object.values(player.equipment).filter(i => i && i.durability !== undefined && i.durability < i.maxDurability);
    
    toRepair.forEach(i => {
        repairCost += (i.maxDurability - i.durability);
    });

    if (repairCost === 0) {
        logMessage("Your gear is already in perfect condition.");
        return;
    }

    if (player.gold >= repairCost) {
        player.gold -= repairCost;
        toRepair.forEach(i => i.durability = i.maxDurability);
        logMessage(`Blacksmith repairs all your equipment for ${repairCost}g.`, 'magic');
        spawnParticle(player.x, player.y, 'REPAIRED!', '#3498db');
        openBlacksmith();
        updateUI();
    } else {
        logMessage("Not enough gold to repair everything!", 'damage');
    }
};

window.closeBlacksmith = function () {
    gameState = 'PLAYING';
    document.getElementById('blacksmithModal').classList.remove('active');
    updateUI();
};

// --- Wizard Modal ---
let wizardInventory = [];
function generateWizardInventory() {
    wizardInventory = [];
    const magicItems = ITEM_DB.filter(i => ['potion', 'scroll', 'wand'].includes(i.type));
    for (let i = 0; i < 6; i++) {
        const t = magicItems[Math.floor(Math.random() * magicItems.length)];
        wizardInventory.push({ ...t });
    }
}

window.openWizard = function () {
    gameState = 'WIZARD';
    if (wizardInventory.length === 0) generateWizardInventory();

    document.getElementById('wizGold').innerText = player.gold;
    const list = document.getElementById('wizItems');
    list.innerHTML = '';

    wizardInventory.forEach((item, idx) => {
        const canAfford = player.gold >= item.cost;
        const btnClass = canAfford ? 'shop-btn' : 'shop-btn-disabled';
        const typePrefix = `[${item.type.toUpperCase()}] `;

        let visualName = item.name;
        if (!identifiedTypes[item.name]) {
            if (item.type === 'potion') visualName = item.flavor;
            if (item.type === 'scroll') visualName = item.flavor;
            if (item.type === 'wand') visualName = item.flavor;
        }

        list.innerHTML += `
            <li>
                <span>${typePrefix}<span style="color:${item.color}">${visualName}</span> - ${item.cost}g</span>
                <button class="${btnClass}" onclick="buyItem(${idx}, true)" ${!canAfford ? 'disabled' : ''}>Buy</button>
            </li>
        `;
    });

    document.getElementById('wizardModal').classList.add('active');
};

window.closeWizard = function () {
    gameState = 'PLAYING';
    document.getElementById('wizardModal').classList.remove('active');
    updateUI();
};

// --- Bank Modal ---
window.openBank = function () {
    gameState = 'BANK';
    let vaultGold = parseInt(localStorage.getItem('vaultGold') || '0');
    document.getElementById('bank-hand-gold').innerText = player.gold + "g";
    document.getElementById('bank-vault-gold').innerText = vaultGold + "g";
    document.getElementById('bankModal').classList.add('active');
};
// --- Alchemist Modal ---
let alchemistInventory = [];
function generateAlchemistInventory() {
    alchemistInventory = [];
    const potionItems = ITEM_DB.filter(i => i.type === 'potion');
    for (let i = 0; i < 4; i++) {
        const t = potionItems[Math.floor(Math.random() * potionItems.length)];
        alchemistInventory.push({ ...t });
    }
}

window.openAlchemist = function () {
    gameState = 'ALCHEMIST';
    if (alchemistInventory.length === 0) generateAlchemistInventory();

    document.getElementById('alchemistGold').innerText = player.gold;
    const list = document.getElementById('alchemistItems');
    list.innerHTML = '';

    alchemistInventory.forEach((item, idx) => {
        const canAfford = player.gold >= item.cost;
        const btnClass = canAfford ? 'shop-btn' : 'shop-btn-disabled';
        
        // Alchemist always sells identified potions
        identifiedTypes[item.name] = true;

        list.innerHTML += `
            <li>
                <span><span style="color:${item.color}">${item.name}</span> - ${item.cost}g</span>
                <button class="${btnClass}" onclick="buyAlchemistItem(${idx})" ${!canAfford ? 'disabled' : ''}>Buy</button>
            </li>
        `;
    });

    // Check for 2 minor healing potions for transmute
    const minorHeals = player.inventory.filter(i => i.name === 'Potion of Minor Healing');
    const transmuteBtn = document.getElementById('btn-transmute-heal');
    if (minorHeals.length >= 2 && player.gold >= 50) {
        transmuteBtn.disabled = false;
        transmuteBtn.className = 'btn shop-btn';
    } else {
        transmuteBtn.disabled = true;
        transmuteBtn.className = 'btn shop-btn-disabled';
    }

    document.getElementById('alchemistModal').classList.add('active');
};

window.buyAlchemistItem = function(idx) {
    const item = alchemistInventory[idx];
    if (player.gold >= item.cost) {
        if (player.inventory.length >= 30) {
            logMessage(`Inventory full!`, 'damage');
            return;
        }
        player.gold -= item.cost;
        let pItem = { ...item, identified: true };
        player.inventory.push(pItem);
        logMessage(`Bought ${pItem.name}.`, 'magic');
        openAlchemist();
    }
}

window.transmutePotions = function() {
    const minorHeals = player.inventory.filter(i => i.name === 'Potion of Minor Healing');
    if (minorHeals.length >= 2 && player.gold >= 50) {
        player.gold -= 50;
        // Remove two minor heals
        let removed = 0;
        for (let i = player.inventory.length - 1; i >= 0; i--) {
            if (player.inventory[i].name === 'Potion of Minor Healing' && removed < 2) {
                player.inventory.splice(i, 1);
                removed++;
            }
        }
        // Add greater healing
        const greaterHeal = { ...ITEM_DB.find(i => i.name === 'Potion of Greater Healing'), identified: true };
        identifiedTypes['Potion of Greater Healing'] = true;
        player.inventory.push(greaterHeal);
        
        logMessage("The Alchemist brews your potions together. Transmutation successful!", "magic");
        openAlchemist();
    }
};

window.closeAlchemist = function () {
    gameState = 'PLAYING';
    document.getElementById('alchemistModal').classList.remove('active');
    updateUI();
};

// --- Trainer Modal ---
window.openTrainer = function () {
    gameState = 'TRAINER';
    document.getElementById('trainerGold').innerText = player.gold;
    document.getElementById('trainerModal').classList.add('active');
};

window.buyStatTraining = function(stat, cost) {
    if (player.gold >= cost) {
        player.gold -= cost;
        if (stat === 'hp') {
            player.maxHp += 10;
            player.hp += 10;
            logMessage("You feel hardier! (+10 Max HP)", "magic");
        } else if (stat === 'atk') {
            player.atk += 1;
            logMessage("Your strikes are more precise! (+1 ATK)", "magic");
        } else if (stat === 'def') {
            player.def += 1;
            logMessage("Your footwork improves! (+1 DEF)", "magic");
        }
        openTrainer();
    } else {
        logMessage("Trainer: 'Come back when you have the coin.'", "damage");
    }
};

window.closeTrainer = function () {
    gameState = 'PLAYING';
    document.getElementById('trainerModal').classList.remove('active');
    updateUI();
};

// --- Cartographer Modal ---
function nextUnseenFloor() {
    return (player.maxFloor || 0) + 1;
}

/** Everything here is true: it comes from the same tables that fill the floor. */
function describeFloor(floor, hazard) {
    const stats = t => `${t.name} (${t.hp} HP, ${t.atk} ATK)`;
    const worst = getSpawnPool(floor).sort((a, b) => b.atk - a.atk).slice(0, 3).map(stats);
    const boss = getEnemyTemplate(FLOOR_BOSSES[floor]);
    const caveGuardian = ENEMY_TYPES.find(t => t.floorGuardian === floor);
    return [
        `Floor ${floor}`,
        `Most dangerous: ${worst.join(', ')}.`,
        boss && `Boss: ${stats(boss)}.`,
        caveGuardian && `If you land in a cave: ${stats(caveGuardian)}.`,
        hazard ? `The whole floor is touched by ${hazard}. Bring ${hazard} resistance.` : 'No ill aura on the floor.'
    ].filter(Boolean).join('\n');
}

window.openCartographer = function () {
    gameState = 'CARTOGRAPHER';
    const floor = nextUnseenFloor();
    const known = player.scouted && player.scouted.floor === floor;
    document.getElementById('cartGold').innerText = player.gold;
    document.getElementById('cart-intel-text').innerText = known
        ? describeFloor(floor, player.scouted.hazard)
        : `"Pay me, and I'll tell you what waits on Floor ${floor}..."`;

    const btn = document.getElementById('btn-buy-intel');
    btn.innerText = known ? 'Come back when you have been there' : 'Buy Intel';
    btn.disabled = known || player.gold < 100;
    btn.className = btn.disabled ? 'btn shop-btn-disabled' : 'btn shop-btn';
    document.getElementById('cartographerModal').classList.add('active');
};

window.buyIntel = function() {
    const floor = nextUnseenFloor();
    if (player.scouted && player.scouted.floor === floor) return;
    if (player.gold < 100) {
        logMessage("Cartographer: 'No gold, no secrets.'", "damage");
        return;
    }
    player.gold -= 100;
    player.scouted = { floor, hazard: rollFloorHazard(floor) };
    logMessage(`The Cartographer sells you a report on Floor ${floor}.`, "magic");
    openCartographer();
    updateUI();
};

window.closeCartographer = function () {
    closeAllModals();
};

window.depositGold = function (amount) {
    let vaultGold = parseInt(localStorage.getItem('vaultGold') || '0');
    let toDeposit = amount === 'all' ? player.gold : Math.min(player.gold, amount);
    if (toDeposit > 0) {
        player.gold -= toDeposit;
        vaultGold += toDeposit;
        localStorage.setItem('vaultGold', vaultGold);
        logMessage(`Deposited ${toDeposit}g.`, 'magic');
        openBank(); // Refresh
        updateUI();
    }
};

window.withdrawGold = function (amount) {
    let vaultGold = parseInt(localStorage.getItem('vaultGold') || '0');
    let toWithdraw = amount === 'all' ? vaultGold : Math.min(vaultGold, amount);
    if (toWithdraw > 0) {
        vaultGold -= toWithdraw;
        player.gold += toWithdraw;
        localStorage.setItem('vaultGold', vaultGold);
        logMessage(`Withdrew ${toWithdraw}g.`, 'pickup');
        openBank(); // Refresh
        updateUI();
    }
};


// --- Lore Modal ---
window.showLore = function(idx) {
    const item = typeof idx === 'number' ? player.inventory[idx] : null;
    if (!item) {
        logMessage("This item has no hidden history.", "hint");
        return;
    }

    // Generate mysterious lore text even for non-lore items
    let loreText = item.lore;
    if (!loreText) {
        const mystics = [
            "Forged in the fires of Mount Doom... perhaps.",
            "Whispers say this belonged to a forgotten hero.",
            "The runes on this item shift when you blink.",
            "An ancient smith poured their soul into this.",
            "This item hums with an otherworldly resonance.",
            "Legends speak of its power, but few have wielded it.",
            "The scars of battle mark its surface.",
            "It feels warm to the touch, even in the cold.",
            "You sense a faint connection to the Abyss.",
            "The previous owner met a grim fate."
        ];
        loreText = mystics[Math.floor(Math.random() * mystics.length)];
    }

    document.getElementById('loreTitle').innerText = getItemName(item);
    document.getElementById('loreText').innerText = loreText;

    // Show identify button if not yet identified
    const identifyBtn = document.getElementById('btnLoreIdentify');
    if (identifyBtn) {
        const isIdentified = item.identified || identifiedTypes[item.name];
        identifyBtn.style.display = isIdentified ? 'none' : 'inline-block';
        identifyBtn.dataset.index = idx;
    }

    document.getElementById('loreModal').classList.add('active');
};

window.closeLore = function() {
    document.getElementById('loreModal').classList.remove('active');
};

window.loreIdentifyItem = function() {
    const btn = document.getElementById('btnLoreIdentify');
    const idx = parseInt(btn.dataset.index);
    if (isNaN(idx)) return;
    const item = player.inventory[idx];
    if (!item) return;

    if (['potion', 'scroll', 'wand'].includes(item.type)) {
        identifiedTypes[item.name] = true;
        logMessage("You identify the " + item.name + "!", "magic");
    } else if (typeof attemptIdentify === 'function') {
        attemptIdentify(idx);
    } else {
        item.identified = true;
        logMessage("You identify " + getItemName(item) + "!", "magic");
    }

    showLore(idx);
    updateUI();
};
window.closeBank = function () {
    gameState = 'PLAYING';
    document.getElementById('bankModal').classList.remove('active');
    updateUI();
};

window.openStash = function () {
    gameState = 'STASH';
    document.getElementById('stashModal').classList.add('active');
    renderStashModal();
};

// #40 Artifact Lore Modal
window.renderStashModal = function() {
    let stashItems = JSON.parse(localStorage.getItem('tomenet_stash') || '[]');
    
    document.getElementById('stash-count').innerText = stashItems.length;
    
    const sList = document.getElementById('stash-list');
    sList.innerHTML = '';
    stashItems.forEach((item, idx) => {
        sList.innerHTML += `
            <li style="display:flex; justify-content:space-between; margin-bottom: 5px;">
                <span style="color:${item.color}">${getItemName(item)}</span>
                <button class="btn" style="padding:2px 5px; font-size:0.7em;" onclick="takeFromStash(${idx})">Take</button>
            </li>
        `;
    });

    const bList = document.getElementById('stash-inv-list');
    bList.innerHTML = '';
    player.inventory.forEach((item, idx) => {
        // Can't stash equipped items directly
        if (Object.values(player.equipment).includes(item)) return;
        bList.innerHTML += `
            <li style="display:flex; justify-content:space-between; margin-bottom: 5px;">
                <span style="color:${item.color}">${getItemName(item)}</span>
                <button class="btn" style="padding:2px 5px; font-size:0.7em;" onclick="putInStash(${idx})">Store</button>
            </li>
        `;
    });
};

window.putInStash = function(invIdx) {
    let stashItems = JSON.parse(localStorage.getItem('tomenet_stash') || '[]');
    if (stashItems.length >= 5) {
        logMessage("Stash is full (Max 5 items).", "damage");
        return;
    }
    const item = player.inventory[invIdx];
    stashItems.push(item);
    localStorage.setItem('tomenet_stash', JSON.stringify(stashItems));
    player.inventory.splice(invIdx, 1);
    logMessage(`Stored ${getItemName(item)} in Stash.`, "magic");
    renderStashModal();
};

window.takeFromStash = function(stashIdx) {
    let stashItems = JSON.parse(localStorage.getItem('tomenet_stash') || '[]');
    if (player.inventory.length >= 30) {
        logMessage("Inventory full!", "damage");
        return;
    }
    const item = stashItems[stashIdx];
    player.inventory.push(item);
    stashItems.splice(stashIdx, 1);
    localStorage.setItem('tomenet_stash', JSON.stringify(stashItems));
    logMessage(`Took ${getItemName(item)} from Stash.`, "pickup");
    renderStashModal();
};

window.closeStash = function () {
    gameState = 'PLAYING';
    document.getElementById('stashModal').classList.remove('active');
    updateUI();
};

// --- Gambler ---
function visitGambler() {
    logMessage("Gambler: '50g for a mystery box?'", 'hint');
    if (player.gold < 50) {
        logMessage("Gambler sneers: 'Come back when you're rich.'");
    } else if (player.inventory.length >= 30) {
        logMessage('Inventory full!', 'damage');
    } else {
        player.gold -= 50;
        const randomItem = { ...ITEM_DB[Math.floor(Math.random() * ITEM_DB.length)] };
        player.inventory.push(randomItem);
        logMessage(`Gambler hands you a ${getItemName(randomItem)}!`, 'pickup');
    }
}

// --- Relic Altar Modal ---
function cursedItems() {
    return [...Object.values(player.equipment), ...player.inventory].filter(i => i && i.cursed);
}

/** In Magic Components */
function getPurifyCost(item) {
    return item.artifact ? 3 : 1;
}

function countComponents() {
    return player.inventory.filter(i => i.name === 'Magic Component').length;
}

window.openRelicAltar = function () {
    gameState = 'ALTAR';
    const components = countComponents();
    document.getElementById('altarComponents').innerText = components;

    const rows = cursedItems().map((item, idx) => {
        const cost = getPurifyCost(item);
        const canAfford = components >= cost;
        const worn = Object.values(player.equipment).includes(item) ? ' (worn)' : '';
        return `
            <li>
                <span style="color:${item.color}">${getItemName({ ...item, identified: true })}${worn}</span>
                <button class="${canAfford ? 'shop-btn' : 'shop-btn-disabled'}" onclick="purifyItem(${idx})" ${canAfford ? '' : 'disabled'}>Purify (${cost})</button>
            </li>
        `;
    });
    document.getElementById('altarItems').innerHTML = rows.join('') || '<li>Nothing you carry is cursed.</li>';
    document.getElementById('relicAltarModal').classList.add('active');
};

window.purifyItem = function (idx) {
    const item = cursedItems()[idx];
    if (!item) return;
    const cost = getPurifyCost(item);
    if (countComponents() < cost) {
        logMessage(`The altar demands ${cost} Magic Component(s).`, 'damage');
        return;
    }
    for (let i = 0; i < cost; i++) {
        player.inventory.splice(player.inventory.findIndex(it => it.name === 'Magic Component'), 1);
    }

    item.cursed = false;
    item.identified = true;
    // A curse on ordinary gear turned its bonuses negative (spawnRandomItemAt). Prefixes only add to the name.
    const original = ITEM_DB.filter(t => t.type === item.type && item.name.includes(t.name))
        .sort((a, b) => b.name.length - a.name.length)[0];
    if (original && !original.cursed) {
        for (const bonus of ['atkBonus', 'defBonus']) {
            if (original[bonus]) item[bonus] += 2 * original[bonus];
        }
    }
    logMessage(`The altar burns the curse away from the ${getItemName(item)}!`, 'magic');
    spawnParticle(player.x, player.y, 'PURIFIED!', '#9b59b6');
    openRelicAltar();
    updateUI();
};

window.closeRelicAltar = function () {
    closeAllModals();
};

// --- Guildhall Modal ---
window.openGuildhall = function () {
    gameState = 'GUILDHALL';
    const list = document.getElementById('guildhall-scores');
    list.innerHTML = '';
    if (typeof renderHighscores === 'function') {
        renderHighscores('guildhall-scores');
    } else if (window.renderHighscores) {
        window.renderHighscores('guildhall-scores');
    }
    document.getElementById('guildhallModal').classList.add('active');
};

window.closeGuildhall = function () {
    gameState = 'PLAYING';
    document.getElementById('guildhallModal').classList.remove('active');
    updateUI();
};

function renderShop() {
    const ul = document.getElementById('shopItems');
    ul.innerHTML = '<li><strong style="color:#45a29e">FOR SALE:</strong></li>';
    currentShopItems.forEach((item, i) => {
        const canAfford = player.gold >= item.cost;
        const btnClass = canAfford ? 'shop-btn' : 'shop-btn-disabled';
        ul.innerHTML += `
            <li style="margin-left: 10px;">
                <span style="color:${item.color}">[${item.type.toUpperCase()}] ${getItemName(item)}</span>
                <span>
                    <span style="color:#f1c40f">${item.cost}g</span>
                    <button class="${btnClass}" onclick="buyItem(${i})" ${!canAfford ? 'disabled' : ''}>Buy</button>
                </span>
            </li>
        `;
    });

    ul.innerHTML += '<li style="margin-top:15px"><strong style="color:#45a29e">SELL ITEMS:</strong></li>';
    let hasSellables = false;
    player.inventory.forEach((item, i) => {
        if (!Object.values(player.equipment).includes(item)) {
            hasSellables = true;
            const sellPrice = Math.floor((item.cost || 10) * 0.5);
            ul.innerHTML += `
                <li style="margin-left: 10px;">
                    <span style="color:${item.color}">${getItemName(item)}</span>
                    <span>
                        <span style="color:#f1c40f">+${sellPrice}g</span>
                        <button class="btn shop-btn" onclick="sellItem(${i})">Sell</button>
                    </span>
                </li>
            `;
        }
    });
    if (!hasSellables) {
        ul.innerHTML += '<li style="margin-left: 10px; opacity:0.5;">No unequipped items to sell.</li>';
    }
}

window.useModalMapping = [];

window.openUseModal = function () {
    if (gameState !== 'PLAYING') return;
    
    // Usable items: not equipped and not equipment
    const usables = player.inventory.map((item, index) => ({item, index}))
        .filter(entry => !entry.item.equip && !Object.values(player.equipment).includes(entry.item));
        
    if (usables.length === 0) {
        logMessage("You have no usable items.", "hint");
        return;
    }

    gameState = 'USE_MENU';
    document.getElementById('useModal').classList.add('active');
    
    const list = document.getElementById('use-modal-list');
    list.innerHTML = '';
    window.useModalMapping = [];
    
    const chars = 'abcdefghijklmnopqrstuvwxyz1234567890';
    usables.forEach((entry, i) => {
        const char = i < chars.length ? chars[i] : '?';
        window.useModalMapping[char] = entry.index;
        
        list.innerHTML += `<li style="display:flex; justify-content:space-between; margin-bottom: 5px; align-items: center; padding: 5px; border-bottom: 1px solid #1f2833;">
            <span><span style="color:#f1c40f; margin-right: 10px; font-weight: bold;">[${char}]</span> <span style="color:${entry.item.color}; cursor:pointer;" onclick="useItem(${entry.index}); closeUseModal();">${getItemName(entry.item)}</span></span>
            <button class="btn" style="padding:2px 5px; font-size:0.7em;" onclick="useItem(${entry.index}); closeUseModal();">Use</button>
        </li>`;
    });
};

window.closeUseModal = function () {
    document.getElementById('useModal').classList.remove('active');
    if (gameState === 'USE_MENU') {
        gameState = 'PLAYING';
        updateUI();
    }
};

window.dropModalMapping = [];

window.openDropModal = function () {
    if (gameState !== 'PLAYING') return;
    
    // Droppable items: unequipped
    const droppables = player.inventory.map((item, index) => ({item, index}))
        .filter(entry => !Object.values(player.equipment).includes(entry.item));
        
    if (droppables.length === 0) {
        logMessage("You have nothing to drop.", "hint");
        return;
    }

    gameState = 'DROP_MENU';
    document.getElementById('dropModal').classList.add('active');
    
    const list = document.getElementById('drop-modal-list');
    list.innerHTML = '';
    window.dropModalMapping = [];
    
    const chars = 'abcdefghijklmnopqrstuvwxyz1234567890';
    droppables.forEach((entry, i) => {
        const char = i < chars.length ? chars[i] : '?';
        window.dropModalMapping[char] = entry.index;
        
        list.innerHTML += `<li style="display:flex; justify-content:space-between; margin-bottom: 5px; align-items: center; padding: 5px; border-bottom: 1px solid #1f2833;">
            <span><span style="color:#e74c3c; margin-right: 10px; font-weight: bold;">[${char}]</span> <span style="color:${entry.item.color}; cursor:pointer;" onclick="dropItem(${entry.index}); closeDropModal();">${getItemName(entry.item)}</span></span>
            <button class="btn" style="padding:2px 5px; font-size:0.7em; background:#552222; border-color:#e74c3c;" onclick="dropItem(${entry.index}); closeDropModal();">Drop</button>
        </li>`;
    });
};

window.closeDropModal = function () {
    document.getElementById('dropModal').classList.remove('active');
    if (gameState === 'DROP_MENU') {
        gameState = 'PLAYING';
        updateUI();
    }
}
window.openInventory = function () {
    if (gameState !== 'PLAYING') return;
    gameState = 'INVENTORY';
    document.getElementById('inventoryModal').classList.add('active');
    renderInventoryModal();
};

window.closeInventory = function () {
    document.getElementById('inventoryModal').classList.remove('active');
    gameState = 'PLAYING';
    updateUI();
};

window.renderInventoryModal = function () {
    const elist = document.getElementById('equip-modal-list');
    elist.innerHTML = '';
    const slots = ['weapon', 'ranged', 'offhand', 'armor', 'helm', 'ring', 'ring2', 'amulet', 'amulet2'];
    const slotLabels = { weapon: 'WEAPON', ranged: 'RANGED (Bow)', offhand: 'OFFHAND', armor: 'ARMOR', helm: 'HELM', ring: 'RING', ring2: 'RING 2', amulet: 'AMULET', amulet2: 'AMULET 2' };
    slots.forEach(slot => {
        const item = player.equipment[slot];
        let h = `<li style="display:flex; justify-content:space-between; margin-bottom: 5px; align-items: center;"><strong>${slotLabels[slot] || slot.toUpperCase()}:</strong> `;
        if (item) {
            h += `<span>
                <span style="color:${item.color}; margin-right: 10px;">${getItemName(item)}</span> 
                <button class="btn" style="padding:2px 5px; font-size:0.7em; color:#bd93f9; margin-right: 5px;" onclick="openItemModal('${slot}'); closeInventory();">Info</button>
                <button class="btn" style="padding:2px 5px; font-size:0.7em" onclick="unequipSlot('${slot}')">Unequip</button>
            </span>`;
        } else {
            h += `<span style="color:#666">Empty</span>`;
        }
        h += `</li>`;
        elist.innerHTML += h;
    });

    const blist = document.getElementById('inv-modal-list');
    blist.innerHTML = '';

    document.getElementById('inv-count').innerText = player.inventory.length;

    player.inventory.forEach((item, i) => {
        let h = `<li style="display:flex; justify-content:space-between; margin-bottom: 5px; align-items: center;">
            <span style="color:${item.color}; cursor:pointer;" title="Click for Info" onclick="openItemModal(${i}); closeInventory();">${getItemName(item)}</span>
            <span>`;
        h += `<button class="btn" style="padding:2px 5px; font-size:0.7em; margin-right:5px; color:#bd93f9;" onclick="openItemModal(${i}); closeInventory();">Info</button>`;
        if (item.lore) h += `<button class="btn" style="padding:2px 5px; font-size:0.7em; margin-right:5px; color:#f1c40f;" onclick="showLore(${i})">Lore</button>`;
        if (item.equip) h += `<button class="btn" style="padding:2px 5px; font-size:0.7em; margin-right:5px;" onclick="useItem(${i}); renderInventoryModal();">Equip</button>`;
        else h += `<button class="btn" style="padding:2px 5px; font-size:0.7em; margin-right:5px;" onclick="useItem(${i}); renderInventoryModal();">Use</button>`;

        h += `<button class="btn" style="padding:2px 5px; font-size:0.7em; background:#552222;" onclick="dropItem(${i}); renderInventoryModal();">Drop</button>
            </span></li>`;
        blist.innerHTML += h;
    });
};

window.unequipSlot = function (slot) {
    const item = player.equipment[slot];
    if (item) {
        if (item.cursed) {
            logMessage(`You cannot unequip the ${getItemName(item)}! It is cursed!`, 'damage');
            return;
        }
        if (player.inventory.length >= 30) {
            logMessage(`Inventory full! Cannot unequip ${getItemName(item)}.`, 'damage');
            return;
        }
        player.equipment[slot] = null;
        syncGearMaxHp();
        if (item.effect === 'esp') player.hasESP = false;
        player.inventory.push(item);
        logMessage(`You unequip ${getItemName(item)}.`, 'magic');
        renderInventoryModal();
    }
};

// --- Item Info Modal ---
let currentItemModalIndex = -1;

window.openItemModal = function (indexOrSlot) {
    let item;
    if (typeof indexOrSlot === 'string') {
        item = player.equipment[indexOrSlot];
    } else {
        if (indexOrSlot < 0 || indexOrSlot >= player.inventory.length) return;
        item = player.inventory[indexOrSlot];
    }
    if (!item) return;

    currentItemModalIndex = indexOrSlot;
    gameState = 'ITEM_MODAL';

    document.getElementById('itemModalName').innerText = getItemName(item);
    document.getElementById('itemModalName').style.color = item.color;

    // Flavor text & Stats
    let flavor = "A mundane object.";
    let stats = "";
    let makerText = "";
    let materialText = "";
    let historyText = "";

    if (item.identified || identifiedTypes[item.name]) {
        if (item.type === 'weapon') {
            flavor = `A finely crafted ${item.material || 'weapon'} made by ${item.maker || 'unknown hands'}.`;
            if (item.purpose) flavor += ` Designed for ${item.purpose}.`;
        }
        if (item.type === 'armor' || item.type === 'helm' || item.type === 'shield') {
            flavor = `${item.material ? item.material.charAt(0).toUpperCase() + item.material.slice(1) : 'Armor'} forged by ${item.maker || 'unknown smiths'}.`;
            if (item.purpose) flavor += ` Built for ${item.purpose}.`;
        }
        if (item.type === 'potion') flavor = `A magical concoction brewed by ${item.maker || 'an alchemist'}. Effect: ${(item.effect || '').replace(/_/g, ' ')}.`;
        if (item.type === 'scroll') flavor = `Inscribed parchment by ${item.maker || 'a wizard'}. Incantation: ${(item.effect || '').replace(/_/g, ' ')}.`;
        if (item.type === 'wand') flavor = `A ${item.material || 'wooden'} wand crafted by ${item.maker || 'an enchanter'}.`;
        if (item.type === 'ring' || item.type === 'amulet') flavor = `${item.material ? item.material.charAt(0).toUpperCase() + item.material.slice(1) : 'Jewelry'} crafted by ${item.maker || 'a jeweler'}. ${item.purpose ? 'Worn for ' + item.purpose + '.' : ''}`;

        // Maker & Material
        if (item.maker && (item.type === 'weapon' || item.type === 'armor' || item.type === 'helm' || item.type === 'shield')) {
            makerText = `🏭 Maker: ${item.maker}`;
            materialText = `🔧 Material: ${item.material || 'unknown'}`;
        }
        
        if (item.atkBonus) stats += `⚔️ ATK ${item.atkBonus > 0 ? '+' : ''}${item.atkBonus} `;
        if (item.plusAtk) stats += `(+${item.plusAtk} ench.) `;
        if (item.defBonus) stats += `🛡️ DEF ${item.defBonus > 0 ? '+' : ''}${item.defBonus} `;
        if (item.plusDef) stats += `(+${item.plusDef} ench.) `;
        if (item.speedBonus) stats += `💨 SPD ${item.speedBonus > 0 ? '+' : ''}${item.speedBonus} `;
        if (item.speedPenalty) stats += `💨 SPD -${item.speedPenalty} `;
        if (item.charges !== undefined) stats += `⚡ Charges: ${item.charges} `;
        if (item.maxHpBonus) stats += `❤️ Max HP +${item.maxHpBonus} `;
        if (item.maxHpPenalty) stats += `❤️ Max HP -${item.maxHpPenalty} `;
        if (item.spellBoost) stats += `✨ SpellBoost +${item.spellBoost} `;
        if (item.element) stats += `🔥 ${item.element} `;
        if (item.reach) stats += `📏 Reach: ${item.reach} `;

        // Damage/block history
        if ((item.totalDamageDealt || 0) > 0) {
            historyText += `⚔️ Damage dealt: ${item.totalDamageDealt} | `;
        }
        if ((item.totalDamageBlocked || 0) > 0) {
            historyText += `🛡️ Damage blocked: ${item.totalDamageBlocked} | `;
        }
        if (item.durability !== undefined) {
            historyText += `🔨 Durability: ${item.durability}/${item.maxDurability}`;
        }
    } else {
        if (['weapon', 'armor', 'helm', 'ring', 'amulet', 'shield'].includes(item.type)) {
            flavor = `An unidentified piece of equipment. You must equip it or use a Scroll of Identify to reveal its properties.`;
        } else {
            flavor = `An unknown ${item.type}. Quaffing or reading it might be dangerous.`;
        }
        stats = "Stats: ???";
    }

    document.getElementById('itemModalFlavor').innerText = flavor;
    document.getElementById('itemModalStats').innerText = stats || "No additional stats.";
    
    const makerEl = document.getElementById('itemModalMaker');
    makerEl.innerText = makerText;
    makerEl.style.display = makerText ? 'block' : 'none';
    
    const matEl = document.getElementById('itemModalMaterial');
    matEl.innerText = materialText;
    matEl.style.display = materialText ? 'block' : 'none';

    const histEl = document.getElementById('itemModalHistory');
    histEl.innerText = historyText;
    histEl.style.display = historyText ? 'block' : 'none';

    // Gut feeling
    const feelingEl = document.getElementById('itemModalFeeling');
    if (!item.identified && item.gutFeeling) {
        feelingEl.style.display = 'block';
        feelingEl.innerText = item.gutFeeling;
    } else {
        feelingEl.style.display = 'none';
        feelingEl.innerText = "";
    }

    // Buttons
    const btnID = document.getElementById('btnItemIdentify');
    if (item.identified || identifiedTypes[item.name]) {
        btnID.style.display = 'none';
    } else {
        btnID.style.display = 'inline-block';
        if (item.idAttemptedAtLevel && item.idAttemptedAtLevel >= player.level) {
            btnID.disabled = true;
            btnID.innerText = "Too complex (Level up to retry)";
            btnID.style.opacity = '0.5';
        } else {
            btnID.disabled = false;
            btnID.innerText = "Try to Identify";
            btnID.style.opacity = '1';
        }
    }

    let isEquip = typeof indexOrSlot === 'string';
    document.getElementById('btnItemUse').innerText = isEquip ? 'Unequip' : (item.equip ? 'Equip' : 'Use');

    const btnLore = document.getElementById('btnItemLore');
    if (btnLore) {
        if (item.lore) {
            btnLore.style.display = 'inline-block';
        } else {
            btnLore.style.display = 'none';
        }
    }

    document.getElementById('itemModal').classList.add('active');
};

window.closeItemModal = function () {
    gameState = 'PLAYING';
    document.getElementById('itemModal').classList.remove('active');
    currentItemModalIndex = -1;
    updateUI();
};

window.modalUseItem = function () {
    if (currentItemModalIndex !== -1) {
        let idx = currentItemModalIndex;
        closeItemModal(); // Need to close first so gameState allows useItem
        if (typeof idx === 'string') {
            unequipSlot(idx);
        } else {
            useItem(idx);
        }
    }
};

window.modalDropItem = function () {
    if (currentItemModalIndex !== -1) {
        let idx = currentItemModalIndex;
        if (typeof idx === 'string') {
            logMessage("Unequip first.", "damage");
            return;
        }
        closeItemModal();
        dropItem(idx);
    }
};

window.modalIdentifyItem = function () {
    if (currentItemModalIndex !== -1) {
        if (typeof currentItemModalIndex === 'string') {
            logMessage("You must unequip it to identify.", "damage");
            return;
        }
        if (typeof attemptIdentify === 'function') {
            attemptIdentify(currentItemModalIndex);
            // Refresh modal directly
            openItemModal(currentItemModalIndex);
        } else {
            logMessage("Identify mechanic missing!", "damage");
        }
    }
};

// --- Level Up Modal ---
window.openLevelUpModal = function() {
    gameState = 'LEVEL_UP';
    document.getElementById('levelUpModal').classList.add('active');
    document.getElementById('ui-skill-points').innerText = player.skillPoints;
};

/** Raises an attribute, from the level-up window or the skill tree. */
window.spendSkillPoint = function(stat) {
    if (!(player.skillPoints > 0)) return;
    player.skillPoints--;
    player.stats[stat]++;
    logMessage(`Increased ${stat.toUpperCase()} to ${player.stats[stat]}!`, 'magic');
    updateUI();

    if (gameState === 'SKILL_MENU') openSkillMenu();
    else if (player.skillPoints === 0) closeLevelUpModal();
    else document.getElementById('ui-skill-points').innerText = player.skillPoints;
};

/** Unspent points stay with the player for the skill tree. */
window.closeLevelUpModal = function() {
    document.getElementById('levelUpModal').classList.remove('active');
    gameState = 'PLAYING';
    updateUI();
};

// --- Bestiary Modal ---
window.openBestiary = function() {
    const modal = document.getElementById('bestiaryModal');
    if (!modal) return;
    
    gameState = 'BESTIARY';
    modal.classList.add('active');
    
    document.getElementById('bestiaryTotal').innerText = player.killCount || 0;
    
    const list = document.getElementById('bestiaryList');
    list.innerHTML = '';
    
    const kills = player.killsByType || {};
    const entries = Object.entries(kills).sort((a, b) => b[1] - a[1]);
    
    if (entries.length === 0) {
        list.innerHTML = '<li style="color:#888; font-style:italic;">No monsters slain yet. Venture into the dungeon!</li>';
    } else {
        entries.forEach(([name, count]) => {
            // Find template for color/char
            const tmpl = typeof ENEMY_TYPES !== 'undefined' ? ENEMY_TYPES.find(t => t.name === name) : null;
            const color = tmpl ? tmpl.color : '#c5c6c7';
            const icon = tmpl ? tmpl.char : '?';
            const barW = Math.min(100, count * 3);
            list.innerHTML += `<li style="display:flex; align-items:center; margin-bottom:3px; gap:8px;">
                <span style="color:${color}; font-weight:bold; min-width:18px;">${icon}</span>
                <span style="min-width:130px;">${name}</span>
                <span style="color:#f1c40f; min-width:30px;">×${count}</span>
                <span style="flex-grow:1; height:6px; background:#1f2833; border-radius:3px; overflow:hidden;">
                    <span style="display:block; height:100%; background:${color}; width:${barW}%; border-radius:3px;"></span>
                </span>
            </li>`;
        });
    }
};

window.closeBestiary = function() {
    document.getElementById('bestiaryModal').classList.remove('active');
    gameState = 'PLAYING';
};
