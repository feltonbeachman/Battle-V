import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABYSS_ENEMY_ARCHETYPES,
  ABYSS_SKYBOX_THEMES,
  ABSURD_RELIC_POOL,
  ALL_SKILLS,
  ENEMY_SPECS,
  GODS,
  GOD_LIST,
  ITEMS,
  RARE_DRAGON_DEMONIC_POOL,
  SPELLS,
  computeRankProfile,
  getItemDef,
  isUltraLootItem,
  skillXpForNextLevel,
  xpRequiredForNextLevel,
} from './content';
import { MUSIC_TRACK_COUNT, selectTrackIndexForSetting } from './audio';
import { generateDungeon } from './dungeon';
import {
  GIGA_SPAWN_TIME,
  MAX_MEMORIZED_SPELLS,
  PLAYER_RUN_SPEED,
  SUMMONING_SCROLL_SPRITE_POOL,
  acceptCastleRulerQuest,
  acceptNpcQuest,
  addItemToInventory,
  addSpellbookToLibrary,
  advanceRank,
  allocateStatPoint,
  applyStatus,
  ascendToPreviousFloor,
  buyFromDungeonBazaar,
  castSpell,
  computeHexChance,
  computeHighGroundMult,
  computeMaxSpellSlots,
  computeRankFloor,
  continueEndlessMode,
  coolExcessRank,
  createEnemyFromSpec,
  createInitialWorld,
  createWorld,
  cycleSkillTrainingMode,
  descendToNextFloor,
  distributeSkillXp,
  enchantArmourSlot,
  enterAbyss,
  enterQuestDungeon,
  enterTavern,
  equipAttackSpell,
  equipItem,
  equipQuickItem,
  forgetSpell,
  getDeathLocationLabel,
  getHiddenQuestScale,
  getMaxSpellLevels,
  getPietyStars,
  getRankAdjustedShopPrice,
  getSkillTrainingShares,
  getSpellFailureRate,
  getSpellSchoolPower,
  getUsedSpellLevels,
  getWeaponSkillId,
  interactCultSanctum,
  isSpellUnlockedBySkills,
  joinGod,
  learnSpell,
  memorizeSpellFromLibrary,
  mrToResistPct,
  openVaultChest,
  recomputePlayerStats,
  replenishSpellSlots,
  restAtTavern,
  sellToDungeonBazaar,
  setSkillTrainingMode,
  stepSimulation,
  travelToSettlement,
  turnInCastleRulerQuest,
  useConsumableItem,
  useScrollOfAmnesiaOnSpell,
} from './simulation';
import { computeRunScore } from './persistence';
import { computeTravelOptions, generateQuestForNpc, getSettlementsInBounds } from './world';
import type { SimInput, SpellId } from './types';

function emptyInput(): SimInput {
  return {
    forward: 0,
    strafe: 0,
    turnYawDelta: 0,
    turnPitchDelta: 0,
    jumpPressed: false,
    jumpHeld: false,
    attackPressed: false,
    attackHeld: false,
    attackKind: null,
    castEquippedPressed: false,
    interactPressed: false,
  };
}

test('Plain Lv 1 Wanderer starts bare-bones with STR/INT/DEX 10, zero mana, and DCSS stat level-up allocation', () => {
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  assert.equal(world.player.stats.xl, 1);
  assert.equal(world.player.stats.baseStr, 10);
  assert.equal(world.player.stats.baseInt, 10);
  assert.equal(world.player.stats.baseDex, 10);
  assert.equal(world.player.equipment.bodyId, null, 'Should start bare-bones without body armour');
  assert.equal(world.player.equipment.headId, null, 'Should start bare-bones without headgear');
  assert.equal(world.player.equipment.bootsId, null, 'Should start bare-bones without boots');
  assert.equal(world.player.equipment.ringId, null, 'Should start bare-bones without rings');
  assert.equal('stamina' in world.player, false, 'Fatigue/stamina must remain removed');
  assert.equal('mp' in world.player, false, 'Mana (mp) must be removed entirely');
  assert.equal('maxMp' in world.player, false, 'Mana (maxMp) must be removed entirely');
  assert.deepEqual(world.player.knownSpells, ['magicDart']);
  assert.ok((world.player.spellCharges.magicDart ?? 0) > 0, 'Starts with finite consumable Magic Dart charges');

  // Grant a pending stat point and allocate +2 INT, +2 STR, +2 DEX
  world.player.stats.pendingStatPoints = 3;
  const intBefore = world.player.stats.int;
  const spBefore = world.player.stats.spellPower;
  assert.equal(allocateStatPoint(world, 'int'), true);
  assert.equal(world.player.stats.int, intBefore + 2);
  assert.ok(world.player.stats.spellPower > spBefore, 'Allocating INT must boost spellPower');
  assert.equal(allocateStatPoint(world, 'str'), true);
  assert.equal(allocateStatPoint(world, 'dex'), true);
  assert.equal(world.player.stats.pendingStatPoints, 0);
  assert.equal(allocateStatPoint(world, 'str'), false, 'Cannot allocate when 0 points remain');
});

test('Spells consume finite charges (zero mana), deplete to 0, replenish via Tomes, and damage scales with INT', () => {
  const lowIntWorld = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  lowIntWorld.enemies = [];
  learnSpell(lowIntWorld, 'blink', 1);
  assert.equal(equipAttackSpell(lowIntWorld, 'blink'), true, 'Blink must be equippable to [E]');

  const startX = lowIntWorld.player.x;
  const startZ = lowIntWorld.player.z;
  lowIntWorld.player.spellCharges.blink = 1;

  const evs = stepSimulation(lowIntWorld, { ...emptyInput(), castEquippedPressed: true }, 1 / 60);
  assert.equal(evs.some((e) => e.type === 'spellCast' && e.spellId === 'blink'), true);
  assert.equal(lowIntWorld.player.spellCharges.blink, 0, 'Casting Blink must consume 1 charge');
  assert.ok(lowIntWorld.player.dodgeFrameTimer > 0.25, 'Blink should grant brief dodge iframes');
  const movedDist = Math.hypot(lowIntWorld.player.x - startX, lowIntWorld.player.z - startZ);
  assert.ok(movedDist >= 1.5, `Expected Blink to dash forward, moved ${movedDist.toFixed(2)}m`);

  // Casting again at 0 charges must fail!
  lowIntWorld.player.cooldowns['spell:blink'] = 0;
  const emptyCastEvs: ReturnType<typeof stepSimulation> = [];
  assert.equal(castSpell(lowIntWorld, 'blink', emptyCastEvs), false, 'Cannot cast a spell with 0 charges');

  // Learning the spell tome replenishes charges
  learnSpell(lowIntWorld, 'blink', 3);
  assert.equal(lowIntWorld.player.spellCharges.blink, 3, 'Spell tome must restore consumable charges');

  // Verify INT directly scales spell damage (use high-HP target to prevent overkill clamping)
  const wLow = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  wLow.player.stats.baseInt = 8;
  wLow.player.skills.conjurations.level = 12;
  wLow.player.skills.spellcasting.level = 10;
  recomputePlayerStats(wLow.player);
  const foeLow = createEnemyFromSpec(801, 'ogre', wLow.player.x, wLow.player.y, wLow.player.z - 5, 0, 1);
  foeLow.maxHp = 2000;
  foeLow.hp = 2000;
  wLow.enemies = [foeLow];
  learnSpell(wLow, 'chainLightning', 2);
  castSpell(wLow, 'chainLightning', []);
  const dmgLow = foeLow.maxHp - foeLow.hp;

  const wHigh = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  wHigh.player.stats.baseInt = 24;
  wHigh.player.skills.conjurations.level = 12;
  wHigh.player.skills.spellcasting.level = 10;
  recomputePlayerStats(wHigh.player);
  const foeHigh = createEnemyFromSpec(802, 'ogre', wHigh.player.x, wHigh.player.y, wHigh.player.z - 5, 0, 1);
  foeHigh.maxHp = 2000;
  foeHigh.hp = 2000;
  wHigh.enemies = [foeHigh];
  learnSpell(wHigh, 'chainLightning', 2);
  castSpell(wHigh, 'chainLightning', []);
  const dmgHigh = foeHigh.maxHp - foeHigh.hp;

  assert.ok(
    dmgHigh > dmgLow * 1.4,
    `Higher INT must sharply scale spell damage (INT 24 dealt ${dmgHigh} vs INT 8 dealt ${dmgLow})`,
  );
});

test('Downstairs exit is ALWAYS unlocked from floor entry — zero Forces kill requirement', () => {
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true, 'fighter');
  assert.equal(world.stairsUnlocked, true, 'Downstairs must start unlocked immediately');
  assert.equal(world.forcesTarget, 0);

  world.player.x = world.dungeon.downstairs.x;
  world.player.y = world.dungeon.downstairs.y;
  world.player.z = world.dungeon.downstairs.z;
  const evs = stepSimulation(world, { ...emptyInput(), interactPressed: true }, 1 / 60);
  assert.equal(
    evs.some((e) => e.type === 'floorDescended' && e.depth === 2),
    true,
    'Standing on Downstairs and pressing [G] must immediately descend without killing enemies',
  );

  const floor2 = descendToNextFloor(world, 2025);
  assert.equal(floor2.dungeon.depth, 2);
  assert.equal(floor2.stairsUnlocked, true, 'New floor D:2 must also start unlocked');
});

test('movement speed is balanced and additive with Boots of Running', () => {
  const world = createInitialWorld(1996);
  world.enemies = [];

  for (let i = 0; i < 24; i++) {
    stepSimulation(world, { ...emptyInput(), forward: 1 }, 1 / 60);
  }
  const baseSpeed = Math.hypot(world.player.vx, world.player.vz);
  assert.ok(
    Math.abs(baseSpeed - PLAYER_RUN_SPEED) < 0.4,
    `Expected balanced base run speed near ${PLAYER_RUN_SPEED}, got ${baseSpeed.toFixed(2)}`,
  );

  addItemToInventory(world.player, 'bootsRunning', 1);
  equipItem(world, 'bootsRunning');
  for (let i = 0; i < 24; i++) {
    stepSimulation(world, { ...emptyInput(), forward: 1 }, 1 / 60);
  }
  const bootSpeed = Math.hypot(world.player.vx, world.player.vz);
  assert.ok(
    bootSpeed > baseSpeed + 1.0 && bootSpeed <= PLAYER_RUN_SPEED + 2.2,
    `Expected balanced Boots of Running speed (~11.0 m/s), got ${bootSpeed.toFixed(2)}`,
  );
});

test('8-slot segmented gear updates AC, EV, SH, MR and enforces 2H weapon / shield exclusivity', () => {
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true, 'fighter');
  const startAc = world.player.stats.ac;
  const startMr = world.player.stats.mr;

  addItemToInventory(world.player, 'ironHelm', 1);
  addItemToInventory(world.player, 'kiteShield', 1);
  addItemToInventory(world.player, 'cloakMr', 1);
  addItemToInventory(world.player, 'gauntletsStrength', 1);
  addItemToInventory(world.player, 'ringWillpower', 1);

  assert.equal(equipItem(world, 'ironHelm'), true);
  assert.equal(equipItem(world, 'kiteShield'), true);
  assert.equal(equipItem(world, 'cloakMr'), true);
  assert.equal(equipItem(world, 'gauntletsStrength'), true);
  assert.equal(equipItem(world, 'ringWillpower'), true);

  assert.ok(world.player.stats.ac > startAc, 'Segmented helm/cloak/gloves should increase AC');
  assert.ok(world.player.stats.sh > 0, 'Equipping Kite Shield should grant SH');
  assert.ok(world.player.stats.mr > startMr, 'MR Cloak + Ring of Willpower should raise MR');
  assert.ok(world.player.stats.mrPips >= 1, 'Mid-tier MR gear grants >= 1 pip under reworked 300-MR cap');
  assert.ok(world.player.stats.mrPips < 4, 'Reworked MR cannot be easily maxed with two mid-tier pieces');

  addItemToInventory(world.player, 'stormExecutioner', 1);
  assert.equal(equipItem(world, 'stormExecutioner'), true);
  assert.equal(world.player.equipment.shieldId, null, '2H weapon must unequip shield');
  assert.equal(world.player.stats.sh, 0);
});

test('tide-turning DCSS scrolls (Fear, Torment, Immolation, Silence, Enchant) & Wands transform combat', () => {
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true, 'fighter');
  const px = world.player.x;
  const py = world.player.y;
  const pz = world.player.z;

  const caster = createEnemyFromSpec(601, 'orcWizard', px, py, pz - 4.0, 0, 1);
  caster.mr = 0;
  const brute = createEnemyFromSpec(602, 'ogre', px + 1.5, py, pz - 4.5, 0, 1);
  brute.mr = 0;
  world.enemies = [caster, brute];
  const evs: ReturnType<typeof stepSimulation> = [];

  addItemToInventory(world.player, 'scrollFear', 1);
  assert.equal(useConsumableItem(world, 'scrollFear', evs), true);
  assert.equal(brute.aiState, 'fleeing');
  assert.ok(brute.fearTimer > 0);

  // Strict 1-action-per-turn rate limit blocks immediate back-to-back item spam!
  addItemToInventory(world.player, 'scrollSilence', 1);
  assert.equal(useConsumableItem(world, 'scrollSilence', evs), false, 'Action lock must block immediate second consumable');
  world.player.actionLockTimer = 0;
  assert.equal(useConsumableItem(world, 'scrollSilence', evs), true);
  assert.ok(caster.silenceTimer > 0);

  const bruteHpBefore = brute.hp;
  world.player.actionLockTimer = 0;
  addItemToInventory(world.player, 'scrollTorment', 1);
  assert.equal(useConsumableItem(world, 'scrollTorment', evs), true);
  assert.ok(brute.hp <= Math.ceil(bruteHpBefore * 0.55));

  const titan = createEnemyFromSpec(603, 'ogre', px - 1.5, py, pz - 4.2, 0, 2);
  titan.hp = 240;
  titan.maxHp = 240;
  world.enemies.push(titan);
  world.player.actionLockTimer = 0;
  addItemToInventory(world.player, 'scrollImmolation', 1);
  assert.equal(useConsumableItem(world, 'scrollImmolation', evs), true);
  assert.ok(titan.volatileTimer > 0);

  // Multi-level enchanting (+1 per scroll up to +9!)
  world.player.actionLockTimer = 0;
  addItemToInventory(world.player, 'scrollEnchantWeapon', 2);
  assert.equal(useConsumableItem(world, 'scrollEnchantWeapon', evs), true);
  assert.equal(world.player.stats.weaponEnchant, 1);
  world.player.actionLockTimer = 0;
  world.player.cooldowns['item:scrollEnchantWeapon'] = 0;
  assert.equal(useConsumableItem(world, 'scrollEnchantWeapon', evs), true);
  assert.equal(world.player.stats.weaponEnchant, 2);

  const acBefore = world.player.stats.ac;
  world.player.actionLockTimer = 0;
  addItemToInventory(world.player, 'scrollEnchantArmour', 1);
  assert.equal(useConsumableItem(world, 'scrollEnchantArmour', evs), true);
  assert.equal(world.player.stats.armourEnchant, 1);
  assert.ok(world.player.stats.ac >= acBefore + 1);

  world.player.actionLockTimer = 0;
  addItemToInventory(world.player, 'wandAcid', 3);
  addItemToInventory(world.player, 'wandAcid', 2);
  const acidEntry = world.player.inventory.find((i) => i.itemId === 'wandAcid');
  assert.equal(acidEntry?.quantity, 5);
  assert.equal(useConsumableItem(world, 'wandAcid', evs), true);
  assert.equal(acidEntry?.quantity, 4);
  assert.ok(world.projectiles.some((p) => p.corrodeAc && p.fromPlayer));
});

test('Chain Lightning arcs across swarms using charges and Hunter ranged bow hits at distance', () => {
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true, 'conjurer');
  const px = world.player.x;
  const py = world.player.y;
  const pz = world.player.z;

  const swarm = [
    createEnemyFromSpec(701, 'killerBee', px - 1.2, py, pz - 4.0, 0, 1),
    createEnemyFromSpec(702, 'killerBee', px, py, pz - 4.5, 0, 1),
    createEnemyFromSpec(703, 'killerBee', px + 1.2, py, pz - 4.0, 0, 1),
  ];
  world.enemies = swarm;

  world.player.skills.conjurations.level = 12;
  world.player.skills.spellcasting.level = 10;
  recomputePlayerStats(world.player);
  learnSpell(world, 'chainLightning', 3);
  replenishSpellSlots(world.player);
  const chargesBefore = world.player.spellCharges.chainLightning ?? 0;
  const evs: ReturnType<typeof stepSimulation> = [];
  assert.equal(castSpell(world, 'chainLightning', evs), true);
  assert.equal(world.player.spellCharges.chainLightning, chargesBefore - 1);
  const hitCount = swarm.filter((e) => e.hp < e.maxHp).length;
  assert.equal(hitCount, 3, 'Chain Lightning should arc across the whole bee swarm');

  const hunter = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  addItemToInventory(hunter.player, 'shortbow', 1);
  equipItem(hunter, 'shortbow');
  const ogre = createEnemyFromSpec(401, 'ogre', hunter.player.x, hunter.player.y, hunter.player.z - 8.0, 0, 1);
  hunter.enemies = [ogre];
  for (let i = 0; i < 45; i++) {
    stepSimulation(hunter, i === 0 ? { ...emptyInput(), attackPressed: true } : emptyInput(), 1 / 60);
  }
  assert.ok(ogre.hp < ogre.maxHp, 'Equipped bow arrows should damage distant monsters');
});

test('Axe Cleave hits an entire swarm and Club stuns enemies; Dagger swings faster than Executioner Axe', () => {
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true, 'berserker');
  world.enemies = [];
  addItemToInventory(world.player, 'warAxe', 1);
  equipItem(world, 'warAxe');

  const px = world.player.x;
  const py = world.player.y;
  const pz = world.player.z;
  world.enemies.push(
    createEnemyFromSpec(101, 'killerBee', px - 1.0, py, pz - 2.0, 0, 1),
    createEnemyFromSpec(102, 'killerBee', px, py, pz - 2.2, 0, 1),
    createEnemyFromSpec(103, 'killerBee', px + 1.0, py, pz - 2.0, 0, 1),
  );

  stepSimulation(world, { ...emptyInput(), attackPressed: true, attackKind: 'slashRight' }, 1 / 60);
  for (let i = 0; i < 25; i++) {
    stepSimulation(world, emptyInput(), 1 / 60);
  }
  assert.equal(world.enemies.filter((e) => e.hp < e.maxHp).length, 3);

  const wClub = createInitialWorld(1996, undefined, 1, undefined, undefined, true, 'fighter');
  addItemToInventory(wClub.player, 'drainingEveningstar', 1);
  equipItem(wClub, 'drainingEveningstar');
  const ogre = createEnemyFromSpec(201, 'ogre', wClub.player.x, wClub.player.y, wClub.player.z - 2.4, 0, 1);
  wClub.enemies = [ogre];
  stepSimulation(wClub, { ...emptyInput(), attackPressed: true, attackKind: 'chop' }, 1 / 60);
  for (let i = 0; i < 30; i++) {
    stepSimulation(wClub, emptyInput(), 1 / 60);
  }
  assert.equal(ogre.aiState, 'staggered');

  const wFast = createInitialWorld(1996, undefined, 1, undefined, undefined, true, 'enchanter');
  wFast.enemies = [];
  stepSimulation(wFast, { ...emptyInput(), attackPressed: true, attackKind: 'slashRight' }, 1 / 60);
  const daggerDur = wFast.player.sword.stageDuration;

  const wSlow = createInitialWorld(1996, undefined, 1, undefined, undefined, true, 'fighter');
  wSlow.enemies = [];
  addItemToInventory(wSlow.player, 'stormExecutioner', 1);
  equipItem(wSlow, 'stormExecutioner');
  stepSimulation(wSlow, { ...emptyInput(), attackPressed: true, attackKind: 'slashRight' }, 1 / 60);
  const axeDur = wSlow.player.sword.stageDuration;

  assert.ok(daggerDur < axeDur);
});

test('Potions cure poison, Scroll of Mapping reveals floor, and lingering spawns Giga Ultra Unit', () => {
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true, 'enchanter');
  world.player.hp = 35;
  applyStatus(world.player, 'poison', 8);
  addItemToInventory(world.player, 'potionHealing', 1);
  addItemToInventory(world.player, 'potionHealWounds', 1);
  const evs: ReturnType<typeof stepSimulation> = [];
  // Potion of Curing (potionHealing) purges poison & ailments + modest heal; Potion of Heal Wounds gives a big HP burst
  assert.equal(useConsumableItem(world, 'potionHealing', evs), true);
  assert.equal(world.player.statuses.some((s) => s.id === 'poison'), false);
  assert.ok(world.player.hp >= 50);
  world.player.actionLockTimer = 0;
  world.player.hp = 30;
  assert.equal(useConsumableItem(world, 'potionHealWounds', evs), true);
  assert.ok(world.player.hp > 70);

  world.player.actionLockTimer = 0;
  addItemToInventory(world.player, 'scrollMapping', 1);
  assert.equal(useConsumableItem(world, 'scrollMapping', evs), true);
  const exploredWalkable = world.dungeon.tiles.filter((t, i) => !t.solid && world.explored[i] === 1).length;
  assert.equal(exploredWalkable, world.dungeon.walkableTileCount);

  const gigaWorld = createInitialWorld(1996, undefined, 1, undefined, undefined, true, 'fighter');
  gigaWorld.enemies = [];
  let gigaEvent = false;
  let guard = 0;
  while (gigaWorld.stats.floorTime < GIGA_SPAWN_TIME + 1 && guard < 4000) {
    gigaWorld.player.hp = gigaWorld.player.maxHp;
    const events = stepSimulation(gigaWorld, emptyInput(), 0.05);
    if (events.some((e) => e.type === 'gigaSpawned')) gigaEvent = true;
    guard++;
  }
  assert.equal(gigaEvent, true);
  const giga = gigaWorld.enemies.find((e) => e.isGiga);
  assert.ok(giga && giga.scale >= 2.2);
});

test('Tempered monster drop rates avoid 100% spam while Antaeus guarantees rare Dragon/Demonic gear', () => {
  const world = createInitialWorld(1996, undefined, 3, undefined, undefined, true);
  world.loots = [];
  const px = world.player.x;
  const py = world.player.y;
  const pz = world.player.z;

  // Spawn 20 low-HP killer bees and cleave them to verify tempered drop rate (< 100%!)
  addItemToInventory(world.player, 'warAxe', 1);
  equipItem(world, 'warAxe');
  world.enemies = [];
  for (let i = 0; i < 20; i++) {
    const bee = createEnemyFromSpec(900 + i, 'killerBee', px + (i % 5 - 2) * 0.25, py, pz - 1.8, 0, 1);
    bee.hp = 1;
    world.enemies.push(bee);
  }
  stepSimulation(world, { ...emptyInput(), attackPressed: true, attackKind: 'slashRight' }, 1 / 60);
  for (let i = 0; i < 24; i++) {
    stepSimulation(world, emptyInput(), 1 / 60);
  }
  const deadCount = world.enemies.filter((e) => e.aiState === 'dead').length;
  assert.ok(deadCount >= 10, `Expected cleave to slay swarm, killed ${deadCount}`);
  assert.ok(
    world.loots.length < deadCount,
    `Tempered drop rate must not drop on 100% of kills (${world.loots.length} drops from ${deadCount} kills)`,
  );

  // The Harvester (Antaeus) is 100% UNKILLABLE — attacking it deals 0 damage and forces players to flee!
  const antaeus = createEnemyFromSpec(999, 'gigaDread', px, py, pz - 1.9, 0, 3);
  antaeus.isGiga = true;
  const maxHpBefore = antaeus.maxHp;
  antaeus.hp = maxHpBefore;
  world.enemies = [antaeus];
  stepSimulation(world, { ...emptyInput(), attackPressed: true, attackKind: 'slashRight' }, 1 / 60);
  for (let i = 0; i < 28; i++) {
    stepSimulation(world, emptyInput(), 1 / 60);
  }
  assert.notEqual(antaeus.aiState, 'dead', 'Harvester (Antaeus) must be unkillable');
  assert.equal(antaeus.hp, maxHpBefore, 'Harvester must stay at full HP when attacked');

  // Auto-collect pickup on walk-over
  world.loots = [{ id: 777, itemId: 'potionHealing', quantity: 1, x: px + 2, y: py, z: pz, collected: false }];
  world.player.x = px + 2;
  world.player.z = pz;
  const pickEvs = stepSimulation(world, emptyInput(), 1 / 60);
  assert.equal(world.loots[0].collected, true);
  assert.equal(pickEvs.some((e) => e.type === 'lootPickedUp'), true);
});

test('DCSS God worship, piety stars, automatic combat procs, and God Abandonment Divine Wrath function cleanly', () => {
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  assert.equal(world.player.godId, 'none');
  assert.equal(getPietyStars(0), 0);
  assert.equal(getPietyStars(195), 6);

  const evs: ReturnType<typeof stepSimulation> = [];
  assert.equal(joinGod(world, 'okawaru', evs), true);
  assert.equal(world.player.godId, 'okawaru');
  assert.ok(world.player.piety >= 20 && getPietyStars(world.player.piety) >= 1);
  assert.ok(evs.some((e) => e.type === 'godJoined' && e.godId === 'okawaru'));

  // Automatic combat proc: put an enemy nearby and step simulation at high piety
  world.player.piety = 140;
  const okSpec = GODS.okawaru;
  assert.ok(okSpec.abilities.length >= 2);
  const foe = createEnemyFromSpec(880, 'ogre', world.player.x, world.player.y, world.player.z - 4.0, 0, 1);
  foe.aiState = 'pursue';
  foe.hp = 800;
  foe.maxHp = 800;
  world.enemies = [foe];
  let autoProcFired = false;
  for (let i = 0; i < 600; i++) {
    world.player.hp = world.player.maxHp;
    const stepEvs = stepSimulation(world, emptyInput(), 0.05);
    if (stepEvs.some((e) => e.type === 'godInvoked')) {
      autoProcFired = true;
      break;
    }
  }
  assert.equal(autoProcFired, true, 'Okawaru divine abilities must proc automatically in combat');

  // Switching to Vehumet triggers Okawaru's Divine Wrath Penance AND applies Vehumet's passive spellPower!
  const spBefore = world.player.stats.spellPower;
  joinGod(world, 'vehumet', evs);
  assert.equal(world.player.penanceGodId, 'okawaru', 'Abandoning Okawaru must trigger Okawaru Divine Wrath');
  assert.ok(world.player.penanceRemaining > 0, 'Abandonment must assign non-zero penance');
  assert.ok(evs.some((e) => e.type === 'godWrath'), 'Abandoning a sworn god must emit godWrath event');

  world.player.piety = 120;
  recomputePlayerStats(world.player);
  assert.ok(world.player.stats.spellPower > spBefore, 'Vehumet should passively amplify spellPower');
});

test('Hidden quest-clear difficulty scaling strengthens dungeon enemies silently across clears', () => {
  const s0 = getHiddenQuestScale(0);
  const s3 = getHiddenQuestScale(3);
  const s8 = getHiddenQuestScale(8);
  assert.equal(s0.hpMult, 1);
  assert.ok(s3.hpMult > s0.hpMult && s3.dmgMult > s0.dmgMult);
  assert.ok(s8.hpMult > s3.hpMult && s8.dmgMult > s3.dmgMult);

  // Combat-driven progression scales dungeon depth & enemy strength smoothly (without peaceful quests spiking depth)
  const w0 = createWorld(4040);
  const g0 = w0.town.npcs.find((n) => n.quest !== null && !n.quest.isNonCombat)!;
  const q0 = acceptNpcQuest(w0, g0.id)!;
  enterQuestDungeon(w0, q0.id);
  const avgHp0 = w0.enemies.reduce((acc, e) => acc + e.maxHp, 0) / Math.max(1, w0.enemies.length);

  const wHigh = createWorld(4040);
  wHigh.stats.questsCompleted = 4;
  wHigh.stats.enemiesSlain = 40;
  wHigh.player.stats.xl = 8;
  advanceRank(wHigh, 45);
  const g4 = wHigh.town.npcs.find((n) => n.quest !== null && !n.quest.isNonCombat)!;
  const q4 = acceptNpcQuest(wHigh, g4.id)!;
  q4.targetDepth = Math.max(q0.targetDepth + 2, 3);
  enterQuestDungeon(wHigh, q4.id);
  const avgHp4 = wHigh.enemies.reduce((acc, e) => acc + e.maxHp, 0) / Math.max(1, wHigh.enemies.length);

  assert.ok(
    avgHp4 > avgHp0 * 1.25,
    `Expected combat-driven progression to strengthen deeper dungeon enemies (${avgHp4.toFixed(1)} vs ${avgHp0.toFixed(1)})`,
  );
});

test('Kota Hoshino ACFA soundtrack selector switches across towns, taverns, dungeons, and biomes', () => {
  assert.ok(MUSIC_TRACK_COUNT >= 15);
  const townTrack = selectTrackIndexForSetting('town', 101, 'alabasterHazeHorizon', 'forest', 1);
  const tavernTrack = selectTrackIndexForSetting('tavern', 101, 'alabasterHazeHorizon', 'forest', 1);
  const meatTrack = selectTrackIndexForSetting('dungeon', 101, 'meatVeinedCumulus', 'meat', 1);
  const deepTrack = selectTrackIndexForSetting('dungeon', 101, 'bleedingCoronaEclipse', 'bone', 3);

  assert.ok(townTrack >= 0 && townTrack < MUSIC_TRACK_COUNT);
  assert.ok(tavernTrack >= 0 && tavernTrack < MUSIC_TRACK_COUNT);
  assert.ok(meatTrack >= 0 && meatTrack < MUSIC_TRACK_COUNT);
  assert.ok(deepTrack >= 0 && deepTrack < MUSIC_TRACK_COUNT);
  assert.notEqual(townTrack, meatTrack, 'Entering a meat dungeon must switch from town music');
  assert.notEqual(tavernTrack, deepTrack, 'Deep dungeon must use dungeon music, not tavern music');

  // Verify setting pools span our ACFA soundtrack tracks (0..13)
  const sampled = new Set<number>();
  for (let seed = 0; seed < 40; seed++) {
    sampled.add(selectTrackIndexForSetting('town', seed, 'alabasterHazeHorizon', 'forest', 1));
    sampled.add(selectTrackIndexForSetting('town', seed, 'invertedCathedralSpires', 'castle', 1));
    sampled.add(selectTrackIndexForSetting('tavern', seed, 'alabasterHazeHorizon', 'forest', 1));
    sampled.add(selectTrackIndexForSetting('dungeon', seed, 'skeletalReachMire', 'fungal_grotto', 2));
    sampled.add(selectTrackIndexForSetting('dungeon', seed, 'slitPupilEclipse', 'crypt', 3));
    sampled.add(selectTrackIndexForSetting('dungeon', seed, 'meatVeinedCumulus', 'abyss', 3));
  }
  assert.ok(sampled.size >= 10, `Expected ACFA pools to select broad track variety, got ${sampled.size}`);
});

test('Ranged balance test: bows/crossbows require mandatory ammo, dry-fire at 0, and melee steel beats bow close-quarters DPS', () => {
  // 1. Mandatory ammo consumption & dry-fire at 0
  const bowWorld = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  addItemToInventory(bowWorld.player, 'shortbow', 1);
  equipItem(bowWorld, 'shortbow');
  bowWorld.player.ammo = 2;
  const target = createEnemyFromSpec(910, 'ogre', bowWorld.player.x, bowWorld.player.y, bowWorld.player.z - 8.0, 0, 1);
  target.maxHp = 2000;
  target.hp = 2000;
  bowWorld.enemies = [target];

  // Fire shot 1 -> ammo drops from 2 to 1
  for (let i = 0; i < 45; i++) {
    stepSimulation(bowWorld, i === 0 ? { ...emptyInput(), attackPressed: true } : emptyInput(), 1 / 60);
  }
  assert.equal(bowWorld.player.ammo, 1, 'Firing shortbow must consume 1 arrow');

  // Empty quiver -> next shot must emit outOfAmmo and spawn zero projectiles
  bowWorld.player.ammo = 0;
  bowWorld.projectiles = [];
  const dryEvs: ReturnType<typeof stepSimulation> = [];
  for (let i = 0; i < 15; i++) {
    dryEvs.push(...stepSimulation(bowWorld, i === 0 ? { ...emptyInput(), attackPressed: true } : emptyInput(), 1 / 60));
  }
  assert.equal(dryEvs.some((e) => e.type === 'outOfAmmo'), true, 'Firing with 0 ammo must emit outOfAmmo');
  assert.equal(bowWorld.projectiles.filter((p) => p.fromPlayer).length, 0, '0 ammo must fire zero arrows');

  // 2. Balance benchmark: 6-second sustained close-quarters DPS (longsword vs longbow vs arbalest)
  const benchDps = (weaponId: string, range: number): number => {
    const w = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
    w.player.ammo = 40;
    addItemToInventory(w.player, weaponId, 1);
    equipItem(w, weaponId);
    const dummy = createEnemyFromSpec(920, 'ogre', w.player.x, w.player.y, w.player.z - range, 0, 1);
    dummy.maxHp = 5000;
    dummy.hp = 5000;
    dummy.ac = 4;
    dummy.aiState = 'petrified';
    dummy.petrifyTimer = 10;
    w.enemies = [dummy];
    for (let step = 0; step < 360; step++) {
      w.player.hp = w.player.maxHp;
      stepSimulation(w, { ...emptyInput(), attackPressed: step % 4 === 0, attackHeld: true }, 1 / 60);
    }
    return (dummy.maxHp - dummy.hp) / 6;
  };

  const swordDps = benchDps('longsword', 2.2);
  const bowDps = benchDps('longbow', 7.5);
  const xbowDps = benchDps('arbalest', 7.5);
  assert.ok(swordDps > 20 && bowDps > 8 && xbowDps > 8, `All weapons should deal meaningful DPS (${swordDps.toFixed(1)}, ${bowDps.toFixed(1)}, ${xbowDps.toFixed(1)})`);
  assert.ok(
    swordDps > bowDps,
    `Balanced melee longsword DPS (${swordDps.toFixed(1)}) must exceed longbow DPS (${bowDps.toFixed(1)}) so ranged isn't overpowered`,
  );
});

test('Refined MR (Willpower) & Hexes: Vulnerable/Silence spells scale vs MR and high MR resists enemy hexes', () => {
  // Pure MR math sanity checks
  assert.ok(computeHexChance(60, 20) > computeHexChance(60, 110), 'Higher MR must reduce hex hit chance');
  assert.ok(mrToResistPct(120) > mrToResistPct(30), 'mrToResistPct must scale monotonically with MR');

  // Vulnerable Hex increases damage taken; Silence Hex silences enemy casters
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  const px = world.player.x;
  const py = world.player.y;
  const pz = world.player.z;
  const wiz = createEnemyFromSpec(940, 'orcWizard', px, py, pz - 4.0, 0, 1);
  wiz.mr = 0;
  wiz.maxHp = 1000;
  wiz.hp = 1000;
  world.enemies = [wiz];

  world.player.skills.hexes.level = 10;
  world.player.skills.spellcasting.level = 8;
  world.player.stats.baseInt = 16;
  recomputePlayerStats(world.player);
  learnSpell(world, 'vulnerableHex', 3);
  learnSpell(world, 'silenceHex', 3);
  replenishSpellSlots(world.player);
  assert.equal(castSpell(world, 'vulnerableHex', []), true);
  assert.ok(wiz.vulnerableTimer > 0, 'Vulnerable Hex must apply vulnerableTimer to low-MR target');
  // Advance past the 0.85s 1-action-per-turn lock before casting the second hex
  world.player.actionLockTimer = 0;
  world.player.cooldowns['spell:silenceHex'] = 0;
  assert.equal(castSpell(world, 'silenceHex', []), true);
  assert.ok(wiz.silenceTimer > 0, 'Silence Hex must silence enemy caster');

  // Verify player MR resists incoming hex projectiles when MR is stacked high
  const resistWorld = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  addItemToInventory(resistWorld.player, 'ringWillpower', 1);
  addItemToInventory(resistWorld.player, 'cloakMr', 1);
  addItemToInventory(resistWorld.player, 'crownOfWill', 1);
  equipItem(resistWorld, 'ringWillpower');
  equipItem(resistWorld, 'cloakMr');
  equipItem(resistWorld, 'crownOfWill');
  assert.ok(resistWorld.player.stats.mrResistPct >= 75, `Stacked MR gear should yield >= 75% resist, got ${resistWorld.player.stats.mrResistPct}%`);
});

test('22 balanced DCSS-inspired gods each have 4 piety-tiered auto-proc abilities (88 total) across all 5 categories', () => {
  const expectedIds = [
    'okawaru',
    'trog',
    'wuJian',
    'vehumet',
    'sifMuna',
    'makhleb',
    'kikubaaqudgha',
    'hepliaklqana',
    'dithmenos',
    'qazlal',
    'elyvilon',
    'gozag',
    'shiningOne',
    'zin',
    'ru',
    'ashenzari',
    'xom',
    'jiyva',
    'cheibriados',
    'uskayaw',
    'fedhas',
    'lugonu',
  ];
  assert.equal(GOD_LIST.length, 22);
  let totalAbilities = 0;
  const categories = new Set<string>();
  for (const god of GOD_LIST) {
    assert.ok(expectedIds.includes(god.id), `Unexpected god id ${god.id}`);
    assert.equal(god.abilities.length, 4, `${god.name} must have 4 piety-tiered abilities`);
    categories.add(god.category);
    totalAbilities += god.abilities.length;
    assert.ok(
      god.abilities[0].minStars <= god.abilities[god.abilities.length - 1].minStars,
      `${god.name} abilities should scale upward in piety stars`,
    );
  }
  assert.equal(totalAbilities, 88);
  assert.equal(categories.size, 5, 'Pantheon must cover MELEE, CASTER, SUMMONER, HYBRID, and UNIQUE');
  assert.equal(GODS.trog.forbidsSpells, true, 'Khorgath (Trog) must forbid spellcasting');

  // Depth-gated Guarded Treasure Vaults: D:2 awards early/mid gear, while D:8+ awards ultra Dragon/Demonic/Relic gear
  const earlyVault = createInitialWorld(31337, undefined, 2, undefined, undefined, false);
  const earlyChest = earlyVault.dungeon.vaultChests[0];
  assert.ok(earlyChest, 'D:2 dungeon must contain a guarded vault chest');
  assert.equal(isUltraLootItem(earlyChest.itemId), false, 'D:2 vault must not drop endgame Legendary/Ultra gear');

  const deepVault = createInitialWorld(31337, undefined, 8, undefined, undefined, false);
  const chest = deepVault.dungeon.vaultChests[0];
  assert.ok(chest, 'D:8 dungeon must contain a guarded vault chest');
  const evs: ReturnType<typeof stepSimulation> = [];
  assert.equal(openVaultChest(deepVault, chest.id, evs), true);
  assert.equal(chest.opened, true);
  assert.equal(isUltraLootItem(chest.itemId), true, 'D:8 vault chest must award ultra gear');
  assert.ok(evs.some((e) => e.type === 'vaultOpened'));
  assert.ok(getItemDef(chest.itemId), 'Vault ultra item must exist in item catalog');
});

test('Quick-item [E] binding supports throwing rocks, bombs, and potions, and endgame catalog is populated', () => {
  const world = createInitialWorld(2026, undefined, 1, undefined, undefined, true);
  // Wanderer starts with throwing stones
  const stonesBefore = world.player.inventory.find((i) => i.itemId === 'throwingStone')?.quantity ?? 0;
  assert.ok(stonesBefore >= 4, 'Wanderer should start with throwing stones');

  assert.equal(equipQuickItem(world, 'throwingStone'), true);
  assert.equal(world.player.equipment.equippedQuickItemId, 'throwingStone');

  // Pressing [E] (castEquippedPressed) throws a stone projectile and decrements stack
  world.projectiles = [];
  stepSimulation(world, { ...emptyInput(), castEquippedPressed: true }, 1 / 60);
  const stonesAfter = world.player.inventory.find((i) => i.itemId === 'throwingStone')?.quantity ?? 0;
  assert.equal(stonesAfter, stonesBefore - 1, 'Pressing [E] with bound throwingStone must consume 1 rock');
  assert.ok(
    world.projectiles.some((p) => p.fromPlayer && p.kind === 'thrownRock'),
    'Throwing a rock must spawn a thrownRock projectile',
  );

  // Binding a single healing potion and pressing [E] (after turn lock clears) drinks it and clears quick slot
  world.player.actionLockTimer = 0;
  world.player.inventory = world.player.inventory.filter((e) => e.itemId !== 'potionHealing');
  addItemToInventory(world.player, 'potionHealing', 1);
  world.player.hp = Math.max(10, world.player.maxHp - 40);
  const hpBefore = world.player.hp;
  assert.equal(equipQuickItem(world, 'potionHealing'), true);
  stepSimulation(world, { ...emptyInput(), castEquippedPressed: true }, 1 / 60);
  assert.ok(world.player.hp > hpBefore, 'Pressing [E] with bound potionHealing must heal player');
  assert.equal(
    world.player.equipment.equippedQuickItemId,
    null,
    'Consuming last bound item should clear equippedQuickItemId cleanly',
  );

  // Verify new endgame foes, weapon models, and helmet styles exist
  const endgameFoes = ['obsidianLich', 'ashSeraph', 'plagueColossus', 'abyssalExecutioner', 'hollowSaint'] as const;
  for (const arch of endgameFoes) {
    assert.ok(ENEMY_SPECS[arch], `Missing endgame enemy spec ${arch}`);
    assert.ok(ENEMY_SPECS[arch].maxHp >= 140, `Endgame foe ${arch} should have high HP`);
  }
  const helmetStyles = new Set(
    Object.values(ITEMS)
      .filter((i) => Boolean(i.helmetStyle))
      .map((i) => i.helmetStyle),
  );
  assert.ok(helmetStyles.size >= 10, `Expected >= 10 distinct helmet models, got ${helmetStyles.size}`);
  const weaponModels = new Set(
    Object.values(ITEMS)
      .filter((i) => i.category === 'weapon' && Boolean(i.weaponModel))
      .map((i) => i.weaponModel),
  );
  assert.ok(weaponModels.size >= 10, `Expected >= 10 distinct weapon models, got ${weaponModels.size}`);
});

test('Rebalanced leveling curve prevents instant multi-level jumps on opening encounters', () => {
  assert.ok(xpRequiredForNextLevel(1) >= 250, `XL 1->2 threshold must be >= 250 XP, got ${xpRequiredForNextLevel(1)}`);
  assert.ok(xpRequiredForNextLevel(2) > xpRequiredForNextLevel(1));

  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  addItemToInventory(world.player, 'warAxe', 1);
  equipItem(world, 'warAxe');
  const px = world.player.x;
  const py = world.player.y;
  const pz = world.player.z;

  // Slay an opening encounter of 3 early monsters: should stay XL 1 (not jump 3-4 levels!)
  world.enemies = [
    createEnemyFromSpec(950, 'killerBee', px - 0.6, py, pz - 1.8, 0, 1),
    createEnemyFromSpec(951, 'killerBee', px, py, pz - 1.9, 0, 1),
    createEnemyFromSpec(952, 'hobgoblin', px + 0.6, py, pz - 1.8, 0, 1),
  ];
  for (const e of world.enemies) e.hp = 1;
  stepSimulation(world, { ...emptyInput(), attackPressed: true, attackKind: 'slashRight' }, 1 / 60);
  for (let i = 0; i < 26; i++) {
    stepSimulation(world, emptyInput(), 1 / 60);
  }
  assert.ok(
    world.player.stats.xl <= 2,
    `Opening 3-foe encounter must not jump to XL ${world.player.stats.xl}`,
  );
});

test('Offensive and hex spells are warded inside towns, Rare Anomalies drop absurd relics, and Hidden Bazaar trades work', () => {
  // 1. Offensive & hex spells blocked in town
  const townWorld = createWorld(1996);
  learnSpell(townWorld, 'magicDart', 5);
  learnSpell(townWorld, 'vulnerableHex', 3);
  const dartBefore = townWorld.player.spellCharges.magicDart;
  assert.equal(castSpell(townWorld, 'magicDart', []), false, 'Offensive spell must be blocked in town');
  assert.equal(castSpell(townWorld, 'vulnerableHex', []), false, 'Hex spell must be blocked in town');
  assert.equal(townWorld.player.spellCharges.magicDart, dartBefore, 'Blocked town spell must not consume charges');

  // 2. Rare Gigantic Anomaly guarantees an absurd mythic relic on defeat
  const dungeonWorld = createInitialWorld(1996, undefined, 2, undefined, undefined, true);
  dungeonWorld.loots = [];
  addItemToInventory(dungeonWorld.player, 'warAxe', 1);
  equipItem(dungeonWorld, 'warAxe');
  const strider = createEnemyFromSpec(
    995,
    'paleStrider',
    dungeonWorld.player.x,
    dungeonWorld.player.y,
    dungeonWorld.player.z - 2.0,
    0,
    2,
  );
  assert.equal(strider.isAnomalyGiant, true);
  strider.hp = 1;
  dungeonWorld.enemies = [strider];
  stepSimulation(dungeonWorld, { ...emptyInput(), attackPressed: true, attackKind: 'slashRight' }, 1 / 60);
  for (let i = 0; i < 28; i++) {
    stepSimulation(dungeonWorld, emptyInput(), 1 / 60);
  }
  assert.equal(strider.aiState, 'dead');
  const relicDrop = dungeonWorld.loots.find((l) => ABSURD_RELIC_POOL.includes(l.itemId));
  assert.ok(relicDrop, 'Slaying a Rare Gigantic Anomaly must guarantee a top-tier drop');
  const dropRarity = getItemDef(relicDrop.itemId)?.rarity;
  assert.ok(dropRarity === 'relic' || dropRarity === 'legendary', `Expected relic or legendary rarity, got ${dropRarity}`);

  // 3. Hidden Subterranean Bazaar Vault (find a floor that rolled a Bazaar) trades at steep markup
  let bazaarWorld = dungeonWorld;
  for (let s = 2001; s < 2030 && !bazaarWorld.dungeon.bazaarVault; s++) {
    bazaarWorld = createInitialWorld(s, undefined, 2, undefined, undefined, true);
  }
  assert.ok(bazaarWorld.dungeon.bazaarVault, 'Should encounter a Hidden Bazaar Vault across floors');
  const stockEntry = bazaarWorld.dungeon.bazaarVault!.stock[0];
  bazaarWorld.gold = stockEntry.price + 500;
  assert.equal(buyFromDungeonBazaar(bazaarWorld, stockEntry.itemId, []), true);
  assert.equal(bazaarWorld.gold, 500);

  addItemToInventory(bazaarWorld.player, 'leatherArmour', 1);
  const goldBeforePawn = bazaarWorld.gold;
  assert.equal(sellToDungeonBazaar(bazaarWorld, 'leatherArmour', []), true);
  assert.ok(bazaarWorld.gold > goldBeforePawn, 'Pawning gear at the Hidden Bazaar must pay gold');
});

test('Wizardry-style Vancian Spell Circles share charges per circle and replenish on rest/dungeon entry', () => {
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true, 'conjurer');
  world.enemies = [];

  // Learn two Circle I spells and verify they share the exact same Circle I slot pool!
  learnSpell(world, 'magicDart');
  learnSpell(world, 'slow');
  assert.equal(SPELLS.magicDart.circle, 1);
  assert.equal(SPELLS.slow.circle, 1);

  replenishSpellSlots(world.player);
  const c1Start = world.player.spellSlots[1];
  assert.ok(c1Start >= 3, `Expected >= 3 Circle I charges at dungeon entry, got ${c1Start}`);
  assert.equal(world.player.spellCharges.magicDart, c1Start);
  assert.equal(world.player.spellCharges.slow, c1Start);

  // Cast magicDart once -> BOTH Circle I spells drop by 1 charge!
  assert.equal(castSpell(world, 'magicDart', []), true);
  assert.equal(world.player.spellSlots[1], c1Start - 1);
  assert.equal(world.player.spellCharges.magicDart, c1Start - 1);
  assert.equal(world.player.spellCharges.slow, c1Start - 1);

  // Training Spellcasting raises total Wizardry spell circle capacity across circles
  learnSpell(world, 'fireball');
  const sumSlots = (pool: Record<number, number>) => Object.values(pool).reduce((a, b) => a + b, 0);
  const maxBefore = sumSlots(computeMaxSpellSlots(world.player));
  world.player.skills.spellcasting.level = 12;
  const maxAfter = sumSlots(computeMaxSpellSlots(world.player));
  assert.ok(maxAfter > maxBefore, `Training Spellcasting must increase total spell circle slots (${maxAfter} vs ${maxBefore})`);

  // Resting at a tavern in town replenishes all Wizardry spell circles!
  const townWorld = createWorld(1996, 'conjurer');
  townWorld.gold = 300;
  townWorld.player.spellSlots[1] = 0;
  const tavern = townWorld.town.buildings.find((b) => b.shopKind === 'tavern')!;
  assert.equal(restAtTavern(townWorld, tavern.id, false), true);
  assert.equal(
    townWorld.player.spellSlots[1],
    townWorld.player.maxSpellSlots[1],
    'Resting at a tavern must replenish Wizardry spell circles',
  );
});

test('Scrolls can be bound to [E] just like spells and fired via castEquippedPressed', () => {
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  const ogre = createEnemyFromSpec(975, 'ogre', world.player.x, world.player.y, world.player.z - 4.0, 0, 1);
  ogre.mr = 0;
  world.enemies = [ogre];

  addItemToInventory(world.player, 'scrollFear', 2);
  assert.equal(equipQuickItem(world, 'scrollFear'), true, 'Scroll of Fear must be bindable to [E]');
  assert.equal(world.player.equipment.equippedQuickItemId, 'scrollFear');

  stepSimulation(world, { ...emptyInput(), castEquippedPressed: true }, 1 / 60);
  const remaining = world.player.inventory.find((i) => i.itemId === 'scrollFear')?.quantity ?? 0;
  assert.equal(remaining, 1, 'Triggering bound scroll with [E] must consume 1 scroll');
  assert.ok(ogre.fearTimer > 0, 'Bound Scroll of Fear triggered with [E] must terrify nearby enemies');
});

test('DCSS-style Skill Specialization distributes XP by OFF/train/focus weights with steep non-linear ramp', () => {
  // Verify steep non-linear XP ramp
  assert.ok(skillXpForNextLevel(5) > skillXpForNextLevel(1) * 2.5);
  assert.ok(skillXpForNextLevel(15) > skillXpForNextLevel(5) * 3.0);

  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  // Turn all skills OFF, then set dodging = train (weight 1) and spellcasting = focus (weight 2)
  for (const id of ALL_SKILLS) {
    setSkillTrainingMode(world, id, 'off');
    world.player.skills[id].level = 0;
  }
  setSkillTrainingMode(world, 'dodging', 'train');
  setSkillTrainingMode(world, 'spellcasting', 'focus');

  const shares = getSkillTrainingShares(world.player.skills);
  assert.equal(shares.fighting, 0);
  assert.equal(shares.dodging, 33);
  assert.equal(shares.spellcasting, 67);

  // Cycle mode off -> train -> focus -> off
  assert.equal(cycleSkillTrainingMode(world, 'fighting'), 'train');
  assert.equal(cycleSkillTrainingMode(world, 'fighting'), 'focus');
  assert.equal(cycleSkillTrainingMode(world, 'fighting'), 'off');

  recomputePlayerStats(world.player);
  const evBefore = world.player.stats.ev;
  const spBefore = world.player.stats.spellPower;
  distributeSkillXp(world, 900, []);

  assert.equal(world.player.skills.fighting.level, 0, 'OFF skill must gain 0 XP');
  assert.ok(
    world.player.skills.spellcasting.level > world.player.skills.dodging.level,
    `FOCUS skill (${world.player.skills.spellcasting.level.toFixed(1)}) must outpace TRAIN skill (${world.player.skills.dodging.level.toFixed(1)})`,
  );
  assert.ok(world.player.stats.ev > evBefore, 'Training Dodging must raise EV');
  assert.ok(world.player.stats.spellPower > spBefore, 'Training Spellcasting must raise Spell Power');
});

test('Hidden Cult Sanctum rituals support reading forbidden ledger, blood/gold offering, and desecration', () => {
  const cultDungeon = generateDungeon(1996, 2, false, 'caves', undefined, { forceCult: true });
  const world = createInitialWorld(1996, cultDungeon, 2, undefined, undefined, false, 'conjurer');
  assert.ok(world.dungeon.cultSanctum, 'Dungeon must contain a forced Cult Sanctum');
  world.gold = 200;

  // 1. Read forbidden ledger -> grants specialized skill XP
  const totalSkillBefore = ALL_SKILLS.reduce((acc, id) => acc + world.player.skills[id].level, 0);
  assert.equal(interactCultSanctum(world, 'read', []), true);
  assert.equal(world.dungeon.cultSanctum!.inspected, true);
  const totalSkillAfter = ALL_SKILLS.reduce((acc, id) => acc + world.player.skills[id].level, 0);
  assert.ok(totalSkillAfter > totalSkillBefore, 'Studying the cult ledger must advance specialized skills');
  assert.equal(interactCultSanctum(world, 'read', []), false, 'Cannot read same ledger twice');

  // 2. Make Blood & Gold offering -> refills all Wizardry Spell Circles mid-dungeon
  world.player.spellSlots[1] = 0;
  assert.equal(interactCultSanctum(world, 'offering', []), true);
  assert.equal(world.dungeon.cultSanctum!.offeringMade, true);
  assert.equal(
    world.player.spellSlots[1],
    world.player.maxSpellSlots[1],
    'Cult offering must replenish Wizardry spell circles mid-dungeon',
  );

  // 3. Desecrate effigy -> pays gold + relic + awakens cultists
  const goldBefore = world.gold;
  assert.equal(interactCultSanctum(world, 'desecrate', []), true);
  assert.equal(world.dungeon.cultSanctum!.desecrated, true);
  assert.ok(world.gold > goldBefore, 'Desecrating effigy must award gold');
});

test('DCSS Weapon Types: Short Blade Stabbing, Maces Armour-Crush, Polearm Reach, and Enhancer Staves are mechanically distinct', () => {
  assert.equal(getWeaponSkillId('dagger'), 'shortBlades');
  assert.equal(getWeaponSkillId('sword'), 'longBlades');
  assert.equal(getWeaponSkillId('axe'), 'axes');
  assert.equal(getWeaponSkillId('club'), 'macesFlails');
  assert.equal(getWeaponSkillId('polearm'), 'polearms');
  assert.equal(getWeaponSkillId('staff'), 'staves');
  assert.equal(getWeaponSkillId('bow'), 'ranged');
  assert.equal(getWeaponSkillId('crossbow'), 'ranged');

  // 1. Short Blade Stabbing: confused target takes massive bonus damage vs alert target
  const stabAlert = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  addItemToInventory(stabAlert.player, 'rapier', 1);
  equipItem(stabAlert, 'rapier');
  stabAlert.player.stats.baseDex = 18;
  recomputePlayerStats(stabAlert.player);
  const alertFoe = createEnemyFromSpec(980, 'ogre', stabAlert.player.x, stabAlert.player.y, stabAlert.player.z - 2.0, 0, 1);
  alertFoe.maxHp = 1000;
  alertFoe.hp = 1000;
  alertFoe.aiState = 'pursue';
  stabAlert.enemies = [alertFoe];
  stepSimulation(stabAlert, { ...emptyInput(), attackPressed: true, attackKind: 'slashRight' }, 1 / 60);
  for (let i = 0; i < 24; i++) stepSimulation(stabAlert, emptyInput(), 1 / 60);
  const dmgAlert = alertFoe.maxHp - alertFoe.hp;

  const stabHexed = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  addItemToInventory(stabHexed.player, 'rapier', 1);
  equipItem(stabHexed, 'rapier');
  stabHexed.player.stats.baseDex = 18;
  recomputePlayerStats(stabHexed.player);
  const hexedFoe = createEnemyFromSpec(981, 'ogre', stabHexed.player.x, stabHexed.player.y, stabHexed.player.z - 2.0, 0, 1);
  hexedFoe.maxHp = 1000;
  hexedFoe.hp = 1000;
  hexedFoe.confuseTimer = 6.0;
  stabHexed.enemies = [hexedFoe];
  stepSimulation(stabHexed, { ...emptyInput(), attackPressed: true, attackKind: 'slashRight' }, 1 / 60);
  for (let i = 0; i < 24; i++) stepSimulation(stabHexed, emptyInput(), 1 / 60);
  const dmgHexed = hexedFoe.maxHp - hexedFoe.hp;

  assert.ok(
    dmgHexed > dmgAlert * 2.0,
    `Short Blade Stabbing on confused foe (${dmgHexed}) must exceed alert hit (${dmgAlert}) by > 2x`,
  );

  // 2. Polearm Reach: strikes targets beyond normal sword reach (~4.1m away)
  const poleWorld = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  addItemToInventory(poleWorld.player, 'glaiveOfReach', 1);
  equipItem(poleWorld, 'glaiveOfReach');
  const farFoe = createEnemyFromSpec(982, 'ogre', poleWorld.player.x, poleWorld.player.y, poleWorld.player.z - 4.3, 0, 1);
  farFoe.maxHp = 500;
  farFoe.hp = 500;
  poleWorld.enemies = [farFoe];
  stepSimulation(poleWorld, { ...emptyInput(), attackPressed: true, attackKind: 'slashRight' }, 1 / 60);
  for (let i = 0; i < 30; i++) stepSimulation(poleWorld, emptyInput(), 1 / 60);
  assert.ok(farFoe.hp < farFoe.maxHp, 'Polearm must hit enemies at extended 4.3m reach');

  // 3. Enhancer Staff boosts matching DCSS Magic School spellpower by +25%
  const staffWorld = createInitialWorld(1996, undefined, 1, undefined, undefined, true, 'conjurer');
  const pwrBase = getSpellSchoolPower(staffWorld.player, 'foxfire');
  addItemToInventory(staffWorld.player, 'staffOfFire', 1);
  equipItem(staffWorld, 'staffOfFire');
  const pwrStaff = getSpellSchoolPower(staffWorld.player, 'foxfire');
  assert.ok(
    pwrStaff >= Math.round(pwrBase * 1.2),
    `Staff of Fire must amplify Fire Magic spellpower (${pwrStaff} vs ${pwrBase})`,
  );
});

test('DCSS Magic Schools lower Spell Failure %, gate high-circle spells, and all 6 new DCSS spells cast cleanly', () => {
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true, 'conjurer');
  world.player.skills.fireMagic.level = 0;
  world.player.skills.spellcasting.level = 0;
  world.player.stats.baseInt = 10;
  recomputePlayerStats(world.player);

  const failUntrained = getSpellFailureRate(world.player, 'fireStorm');
  assert.equal(isSpellUnlockedBySkills(world.player, 'fireStorm'), false, 'Circle VI Fire Storm must require Fire Magic training');

  // Heavy plate armour increases spell failure rate
  addItemToInventory(world.player, 'plateOfMight', 1);
  equipItem(world, 'plateOfMight');
  const failArmoured = getSpellFailureRate(world.player, 'fireball');
  world.player.equipment.bodyId = null;
  recomputePlayerStats(world.player);
  const failUnarmoured = getSpellFailureRate(world.player, 'fireball');
  assert.ok(failArmoured > failUnarmoured, `Heavy armour must raise spell failure (${failArmoured}% vs ${failUnarmoured}%)`);

  // Training Fire Magic + Spellcasting unlocks Fire Storm and sharply cuts Fail %
  world.player.skills.fireMagic.level = 16;
  world.player.skills.iceMagic.level = 12;
  world.player.skills.necromancy.level = 14;
  world.player.skills.translocations.level = 12;
  world.player.skills.spellcasting.level = 14;
  world.player.stats.xl = 8;
  world.player.stats.baseInt = 22;
  recomputePlayerStats(world.player);
  assert.equal(isSpellUnlockedBySkills(world.player, 'fireStorm'), true);
  assert.ok(getSpellFailureRate(world.player, 'fireStorm') < failUntrained - 40);

  // Cast all 6 new DCSS spells against a target
  const target = createEnemyFromSpec(985, 'ogre', world.player.x, world.player.y, world.player.z - 3.6, 0, 2);
  target.maxHp = 2000;
  target.hp = 2000;
  target.mr = 0;
  world.enemies = [target];
  world.player.hp = Math.max(10, world.player.maxHp - 40);

  const newSpells = ['foxfire', 'freeze', 'pain', 'vampiricDraining', 'agony', 'dispersal'] as const;
  for (const spId of newSpells) {
    learnSpell(world, spId, 4);
    replenishSpellSlots(world.player);
    world.player.actionLockTimer = 0;
    world.player.cooldowns[`spell:${spId}`] = 0;
    const hpBefore = target.hp;
    const playerHpBefore = world.player.hp;
    const ok = castSpell(world, spId, []);
    assert.equal(ok, true, `New DCSS spell ${spId} must cast cleanly`);
    // Step simulation briefly so projectile spells like flameTongue reach the target
    for (let f = 0; f < 18; f++) {
      stepSimulation(world, emptyInput(), 1 / 60);
    }
    if (spId === 'vampiricDraining') {
      assert.ok(world.player.hp > playerHpBefore, 'Vampiric Draining must heal caster');
    }
    if (spId !== 'dispersal') {
      assert.ok(target.hp < hpBefore, `Offensive spell ${spId} must damage target`);
    }
  }
});

test('DCSS Out-of-Depth (OOD) monsters spawn silently on D:1-D:2 with zero spoiler warning text', () => {
  const oodSet = new Set(['ogre', 'gargoyle', 'deathKnight', 'deepElfPyro', 'magmaWarden', 'iceFiend']);
  let oodFloors = 0;
  for (let i = 0; i < 60; i++) {
    const d = generateDungeon(50000 + i * 97, 1, false, 'crypt');
    assert.equal(
      Boolean(d.mysteryOmen && d.mysteryOmen.includes('OUT-OF-DEPTH')),
      false,
      'OOD spawns must NEVER show spoiler warning text',
    );
    if (d.enemySpawns.some((e) => oodSet.has(e.archetype))) {
      oodFloors++;
    }
  }
  assert.ok(
    oodFloors >= 3,
    `Expected occasional silent Out-of-Depth spawns on D:1, got ${oodFloors}/60`,
  );
});

test('DCSS Hydra mechanic: non-fire edged melee regrows heads (+1 net), fire cauterizes (-1), blunt hits cleanly', () => {
  const world = createInitialWorld(1996, undefined, 2, undefined, undefined, true);
  const hydra = createEnemyFromSpec(991, 'mireHydra', world.player.x, world.player.y, world.player.z - 2.3, 0, 2);
  hydra.maxHp = 2000;
  hydra.hp = 2000;
  hydra.hydraHeads = 5;
  hydra.aiState = 'petrified';
  hydra.petrifyTimer = 10;
  world.enemies = [hydra];

  // 1. Non-fire edged longsword severs 1 head and regrows 2 (+1 net -> 6 heads)
  addItemToInventory(world.player, 'longsword', 1);
  equipItem(world, 'longsword');
  stepSimulation(world, { ...emptyInput(), attackPressed: true, attackKind: 'slashRight' }, 1 / 60);
  for (let i = 0; i < 32; i++) stepSimulation(world, emptyInput(), 1 / 60);
  assert.ok(hydra.hydraHeads >= 6, `Non-fire edged blade must regrow Hydra heads (expected >= 6, got ${hydra.hydraHeads})`);

  // 2. Blunt mace hits cleanly without growing heads
  const headsBeforeBlunt = hydra.hydraHeads;
  addItemToInventory(world.player, 'flangedMace', 1);
  equipItem(world, 'flangedMace');
  world.player.sword.stage = 'idle';
  stepSimulation(world, { ...emptyInput(), attackPressed: true, attackKind: 'chop' }, 1 / 60);
  for (let i = 0; i < 32; i++) stepSimulation(world, emptyInput(), 1 / 60);
  assert.equal(hydra.hydraHeads, headsBeforeBlunt, 'Blunt mace must not regrow Hydra heads');

  // 3. Fire weapon cauterizes a severed head (-1 head!)
  addItemToInventory(world.player, 'dragonfireBlade', 1);
  equipItem(world, 'dragonfireBlade');
  world.player.sword.stage = 'idle';
  stepSimulation(world, { ...emptyInput(), attackPressed: true, attackKind: 'slashRight' }, 1 / 60);
  for (let i = 0; i < 32; i++) stepSimulation(world, emptyInput(), 1 / 60);
  assert.equal(hydra.hydraHeads, headsBeforeBlunt - 1, 'Fire weapon must cauterize Hydra head (-1)');
});

test('Scroll of Summoning spawns 3 real allied guardians that hunt & damage enemies', () => {
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  const foe = createEnemyFromSpec(992, 'ogre', world.player.x, world.player.y, world.player.z - 4.0, 0, 1);
  foe.maxHp = 800;
  foe.hp = 800;
  world.enemies = [foe];

  addItemToInventory(world.player, 'scrollSummoning', 1);
  assert.equal(useConsumableItem(world, 'scrollSummoning', []), true);
  assert.equal(world.allies.length, 3, 'Scroll of Summoning must spawn 3 real allied guardians');
  const sprites = world.allies.map((a) => a.spriteArchetype);
  assert.equal(new Set(sprites).size, 3, 'Scroll of Summoning must assign 3 distinct randomized monster sprites');
  for (const sp of sprites) {
    assert.ok(
      sp !== undefined && SUMMONING_SCROLL_SPRITE_POOL.includes(sp),
      `Summoned sprite ${sp} must come from SUMMONING_SCROLL_SPRITE_POOL`,
    );
  }

  // Step simulation so allies close in and attack the ogre
  for (let i = 0; i < 180; i++) {
    world.player.hp = world.player.maxHp;
    stepSimulation(world, emptyInput(), 1 / 30);
  }
  assert.ok(foe.hp < foe.maxHp, 'Summoned allied guardians must actively engage and damage enemies');
});

test('Split Chest + Legs armour, Antidote DoT cleansing, +9 Enchant cap, and Endless Mode toggle', () => {
  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  // 1. Equip both Chest (bodyId) and Legs (legsId) simultaneously
  addItemToInventory(world.player, 'chainMail', 1);
  addItemToInventory(world.player, 'chainLeggings', 1);
  const ac0 = world.player.stats.ac;
  assert.equal(equipItem(world, 'chainMail'), true);
  const acChest = world.player.stats.ac;
  assert.equal(equipItem(world, 'chainLeggings'), true);
  assert.equal(world.player.equipment.bodyId, 'chainMail');
  assert.equal(world.player.equipment.legsId, 'chainLeggings');
  assert.ok(world.player.stats.ac > acChest && acChest > ac0, 'Chest and Legs armour must stack AC independently');

  // 2. Lethal DoTs cleansed by Antidote / Panacea
  applyStatus(world.player, 'poison', 10);
  applyStatus(world.player, 'toxic', 10);
  applyStatus(world.player, 'bleed', 10);
  addItemToInventory(world.player, 'potionPanacea', 1);
  assert.equal(useConsumableItem(world, 'potionPanacea', []), true);
  assert.equal(world.player.statuses.some((s) => s.id === 'poison' || s.id === 'toxic' || s.id === 'bleed'), false);

  // 3. Multi-level enchanting caps cleanly at +9
  world.player.stats.weaponEnchant = 8;
  world.player.actionLockTimer = 0;
  addItemToInventory(world.player, 'scrollEnchantWeapon', 2);
  assert.equal(useConsumableItem(world, 'scrollEnchantWeapon', []), true);
  assert.equal(world.player.stats.weaponEnchant, 9);
  world.player.actionLockTimer = 0;
  assert.equal(useConsumableItem(world, 'scrollEnchantWeapon', []), false, 'Cannot enchant past +9');

  // 4. Endless mode toggle works cleanly once 15F Victory is achieved
  world.victoryAchieved = true;
  world.victoryModalOpen = true;
  continueEndlessMode(world);
  assert.equal(world.endlessMode, true);
  assert.equal(world.victoryModalOpen, false);
});

test('Garegga Dynamic RANK climbs over time & combat, cools with low-profile travel, scales AI/shops/XP/score', () => {
  const world = createWorld(2026);
  assert.equal(world.rank, 0);

  // Passive time passage raises baseline Rank floor gently (combat & XL are the main drivers!)
  world.worldDay = 12;
  world.stats.elapsedTime = 1800;
  const floor12 = computeRankFloor(world);
  assert.ok(floor12 >= 1 && floor12 < 8, `Expected gentle passive Rank floor by day 12, got ${floor12}`);

  // Active combat climbs Rank above the floor
  advanceRank(world, 65);
  assert.ok(world.rank >= 65);
  const profHigh = computeRankProfile(world.rank);
  const profLow = computeRankProfile(0);
  assert.ok(profHigh.aiSpeedMult > profLow.aiSpeedMult);
  assert.ok(profHigh.aiWindupMult < profLow.aiWindupMult, 'High Rank must speed up enemy windups');
  assert.ok(profHigh.healDropMult < 0.6, 'High Rank must enforce healing drop starvation');
  assert.ok(profHigh.priceMult > 1.5, 'High Rank must increase merchant prices');
  assert.ok(profHigh.xpMult > 1.8, 'High Rank must grant massive XP multiplier');
  assert.ok(profHigh.scoreMult > 1.8, 'High Rank must grant Garegga score multiplier');
  assert.ok(getRankAdjustedShopPrice(100, world.rank) > 150);

  // Rank must NEVER go down (monotonic even under travel, errands, or cooling calls)
  const beforeCool = world.rank;
  coolExcessRank(world, 200);
  assert.equal(world.rank, beforeCool, 'Rank must never decrease');
  assert.ok(world.rank >= floor12 - 0.01, 'Rank must stay at or above baseline floor');

  // Travel options scale ambush chance & cost with Rank
  const nearby = getSettlementsInBounds(world.worldSeed, -250, 250, -250, 250).filter(
    (s) => s.id !== world.currentSettlement.id,
  );
  assert.ok(nearby.length > 0);
  const optsLow = computeTravelOptions(world.currentSettlement, nearby[0], 0);
  const optsHigh = computeTravelOptions(world.currentSettlement, nearby[0], 85);
  assert.ok(optsHigh[0].ambushChance > optsLow[0].ambushChance, 'High Rank must escalate road ambush chance');
  assert.ok(optsHigh[2].cost > optsLow[2].cost, 'High Rank must escalate travel fares');

  // Safe coach travel must NEVER lower Rank
  advanceRank(world, 60);
  const rankPreCoach = world.rank;
  world.gold = 9999;
  travelToSettlement(world, nearby[0], [], { mode: 'coach' });
  assert.ok(world.rank >= rankPreCoach, 'Safe coach travel must never reduce Rank');

  // Dealing damage to enemies actively raises Rank (combat is the primary Rank engine)
  const combatWorld = createInitialWorld(4044, undefined, 1, undefined, undefined, true);
  const rankBeforeHit = combatWorld.rank;
  const foe = createEnemyFromSpec(991, 'ogre', combatWorld.player.x, combatWorld.player.y, combatWorld.player.z - 2.2, 0, 1);
  foe.hp = 300;
  foe.maxHp = 300;
  combatWorld.enemies = [foe];
  stepSimulation(combatWorld, { ...emptyInput(), attackPressed: true, attackKind: 'slashRight' }, 1 / 60);
  for (let i = 0; i < 20; i++) stepSimulation(combatWorld, emptyInput(), 1 / 60);
  assert.ok(foe.hp < foe.maxHp, 'Expected melee hit to damage ogre');
  assert.ok(combatWorld.rank > rankBeforeHit + 0.05, 'Dealing combat damage to enemies must raise Rank');
});

test('Reworked MR makes 5/5 pips require 300+ MR and punishes low-MR builds against Abyssal hexes', () => {
  const lowMrChance = computeHexChance(215, 30);
  const midMrChance = computeHexChance(215, 200);
  const maxMrChance = computeHexChance(215, 310);

  assert.ok(lowMrChance >= 0.85, `Low MR (30) should be hammered by Abyssal hex (215), got ${lowMrChance}`);
  assert.ok(midMrChance > 0.45 && midMrChance < 0.80, `200 MR should still face real danger in Abyss, got ${midMrChance}`);
  assert.ok(maxMrChance <= 0.16, `300+ MR should strongly resist Abyssal hex, got ${maxMrChance}`);
  assert.ok(mrToResistPct(300) > mrToResistPct(120) && mrToResistPct(120) > mrToResistPct(30));

  const world = createInitialWorld(1996, undefined, 1, undefined, undefined, true);
  world.player.stats.baseMr = 300;
  recomputePlayerStats(world.player);
  assert.equal(world.player.stats.mrPips, 5, '300+ MR reaches 5/5 MR pips');
});

test('Rank-driven D:1 -> D:10 quests (not fetch-quest count), Floor D:10 Abyssal Rift Gate, 60x60 Shifting Abyss, and Void Sovereign unlock Sovereign Capital', () => {
  const world = createWorld(4044);
  // Doing 10 peaceful fetch quests at Rank 0 / XL 1 MUST stay D:1
  const qPacifist = generateQuestForNpc(world.worldSeed, world.currentSettlement, 0, 'Test Fetch', 'guard', 1, 10, undefined, 0);
  assert.equal(qPacifist.targetDepth, 1, 'Peaceful fetch quest count alone must not push into deeper dungeons');

  // Combat Rank + XL smoothly unlock deeper dungeon delves all the way to D:10
  const qEarly = generateQuestForNpc(world.worldSeed, world.currentSettlement, 0, 'Test A', 'guard', 1, 0, undefined, 0);
  const qMid = generateQuestForNpc(world.worldSeed, world.currentSettlement, 0, 'Test B', 'guard', 6, 0, undefined, 45);
  const qDeep = generateQuestForNpc(world.worldSeed, world.currentSettlement, 0, 'Test C', 'guard', 12, 0, undefined, 98);
  assert.ok(qDeep.targetDepth > qMid.targetDepth && qMid.targetDepth > qEarly.targetDepth);
  assert.equal(qDeep.targetDepth, 10, 'High combat Rank + XL must unlock D:10 delves');
  assert.equal(qDeep.isAbyssQuest, true, 'D:10 quest givers must explicitly send the hero into The Shifting Abyss');
  assert.equal(qDeep.relicName, 'Heart of the Shifting Abyss');

  // Advancing combat Rank immediately updates maxDungeonDepthUnlocked without needing quest turn-ins
  advanceRank(world, 45);
  assert.ok(world.maxDungeonDepthUnlocked >= 4, `Expected maxDungeonDepthUnlocked >= 4 at Rank 45, got ${world.maxDungeonDepthUnlocked}`);

  // Floor D:10 spawns the 3D Abyssal Rift Gate
  const d10 = generateDungeon(88123, 10, undefined, undefined, undefined, { rank: 60 });
  assert.ok(d10.abyssGate, 'Floor D:10 must spawn an Abyssal Rift Gate');

  // Entering the Abyss builds the vast 60x60 Shifting Abyss with Abyssal skybox, threats, and Void Sovereign
  const abyssEvents: ReturnType<typeof stepSimulation> = [];
  enterAbyss(world, abyssEvents);
  assert.equal(world.inAbyss, true);
  assert.equal(world.dungeon.isAbyss, true);
  assert.equal(world.dungeon.gridSize, 60, 'The Shifting Abyss must be a vast 60x60 single-floor dimension');
  assert.equal(world.dungeon.primaryBiome, 'abyss');
  assert.ok(ABYSS_SKYBOX_THEMES.includes(world.dungeon.skyboxTheme), 'Abyss must use one of the 3 new Abyssal skyboxes');
  assert.ok(world.dungeon.upstairs, 'Abyss must contain a Return Rift (<)');
  assert.ok(abyssEvents.some((e) => e.type === 'abyssEntered'));

  const sovereign = world.enemies.find((e) => e.archetype === 'voidSovereign');
  assert.ok(sovereign, 'The Shifting Abyss must house the Void Sovereign');
  const abyssalFoes = world.enemies.filter((e) => ABYSS_ENEMY_ARCHETYPES.includes(e.archetype));
  assert.ok(abyssalFoes.length >= 10, 'The Shifting Abyss must be populated with disturbing Abyssal threats');

  // Return Rift and fast-travel are locked until Void Sovereign falls
  assert.equal(ascendToPreviousFloor(world, []), false, 'Cannot exit Abyss until Void Sovereign is slain');
  assert.equal(travelToSettlement(world, world.currentSettlement, []), false, 'Cannot fast-travel out of uncleared Abyss');

  // Slaying Void Sovereign awards abyssalHeart relic, opens Sovereign Unlock Notification Modal & marks Capital
  sovereign!.hp = 1;
  world.player.x = sovereign!.x;
  world.player.z = sovereign!.z + 1.4;
  world.player.y = sovereign!.y;
  world.player.yaw = 0;
  world.player.stats.str = 60;
  const slayEvents: ReturnType<typeof stepSimulation> = [];
  for (let i = 0; i < 40 && !world.abyssCleared; i++) {
    slayEvents.push(
      ...stepSimulation(
        world,
        { ...emptyInput(), attackPressed: i % 8 === 0, attackHeld: true },
        1 / 20,
      ),
    );
  }
  assert.equal(world.abyssCleared, true, 'Slaying Void Sovereign must clear the Abyss');
  assert.equal(world.hasAbyssalHeart, true, 'Slaying Void Sovereign must award Heart of the Shifting Abyss');
  assert.equal(world.sovereignUnlockModalOpen, true, 'Clearing Abyss must notify player that Sovereign Ruler quest unlocked');
  assert.ok(
    world.player.inventory.some((e) => e.itemId === 'abyssalHeart' && e.quantity >= 1),
    'Heart of the Shifting Abyss must be added as a real special relic item in inventory',
  );
  assert.ok(world.sovereignRulerSettlementId, 'Clearing the Abyss must mark the Sovereign Ruler Capital on the World Map');
  assert.ok(slayEvents.some((e) => e.type === 'abyssCleared'));

  // Now Return Rift (<) exits back to town cleanly
  assert.equal(ascendToPreviousFloor(world, []), true);
  assert.equal(world.inAbyss, false);
  assert.equal(world.locationMode, 'town');
});

test('15-Floor Sovereign Vault & Deadly Orb-Run Ascent: grab Floor 15 Sarxolith Prime, fight back up 15 -> 1, turn in for Victory', () => {
  const world = createWorld(5511);
  // Simulate Abyss cleared & arrival at the marked Sovereign Ruler Capital
  enterAbyss(world, []);
  const sov = world.enemies.find((e) => e.archetype === 'voidSovereign')!;
  sov.hp = 1;
  world.player.x = sov.x;
  world.player.z = sov.z + 1.4;
  world.player.y = sov.y;
  world.player.yaw = 0;
  world.player.stats.str = 65;
  for (let i = 0; i < 40 && !world.abyssCleared; i++) {
    stepSimulation(world, { ...emptyInput(), attackPressed: i % 8 === 0, attackHeld: true }, 1 / 20);
  }
  assert.equal(world.hasAbyssalHeart, true);
  assert.ok(world.sovereignRulerSettlementId);
  ascendToPreviousFloor(world, []);

  // Travel to the marked Sovereign Capital and enter its Castle Throne Room
  const capCandidates = getSettlementsInBounds(
    world.worldSeed,
    world.sovereignRulerWx - 80,
    world.sovereignRulerWx + 80,
    world.sovereignRulerWz - 80,
    world.sovereignRulerWz + 80,
  );
  const capital = capCandidates.find((s) => s.id === world.sovereignRulerSettlementId);
  assert.ok(capital, 'Marked Sovereign Capital must exist in world coordinates');
  world.gold = 5000;
  assert.equal(travelToSettlement(world, capital!, [], { skipAmbush: true, mode: 'barge' }), true);
  world.worldHour = 12; // Daytime so Castle is open

  const castle = world.town.buildings.find((b) => b.kind === 'castle');
  assert.ok(castle, 'Sovereign Capital must have a grand Castle');
  assert.equal(enterTavern(world, castle!.id), true);

  const ruler = world.tavern!.patrons.find((p) => p.role === 'ruler');
  assert.ok(ruler && ruler.quest, 'Sovereign Ruler must offer the Final Ascent Quest');
  assert.equal(ruler!.quest!.isFinalAscentQuest, true);
  assert.equal(ruler!.quest!.targetDepth, 15);

  // Accept Sovereign Mandate and descend to Floor 15
  const accepted = acceptCastleRulerQuest(world, ruler!.id, []);
  assert.ok(accepted && accepted.isFinalAscentQuest, 'Must accept the 15-floor Sovereign Mandate');
  assert.equal(enterQuestDungeon(world, accepted!.id, [], 15), true);
  assert.equal(world.dungeon.depth, 15);
  assert.equal(world.dungeon.isFinalAscentFloor, true);
  assert.ok(world.questRelic && !world.questRelic.collected);
  assert.ok(world.dungeon.upstairs, 'Floor 15 of Sovereign Vault must have Upstairs (<) for Orb-Run Ascent');

  // Grab The Sarxolith Prime on Floor 15 -> triggers ascentActive, adds sarxolithPrime relic, spawns immediate chasing Pursuers & blocks fast-travel!
  world.player.x = world.questRelic!.x;
  world.player.z = world.questRelic!.z;
  world.player.y = world.questRelic!.y;
  const grabEvents = stepSimulation(world, emptyInput(), 1 / 20);
  assert.equal(world.hasSarxolithCrown, true);
  assert.equal(world.ascentActive, true, 'Grabbing Sarxolith Prime on F15 must start the Deadly Orb-Run Ascent');
  assert.equal(world.locationMode, 'dungeon', 'Must NOT auto-teleport out on F15 grab');
  assert.ok(
    world.player.inventory.some((e) => e.itemId === 'sarxolithPrime' && e.quantity >= 1),
    'The Sarxolith Prime must be added to inventory on Floor 15 pickup',
  );
  assert.ok(grabEvents.some((e) => e.type === 'ascentStarted'));
  assert.ok(
    world.enemies.some((e) => e.isPursuer),
    'Grabbing Sarxolith Prime on F15 must IMMEDIATELY spawn chasing Pursuers',
  );
  assert.equal(
    travelToSettlement(world, capital!, []),
    false,
    'Fast-travel to town must be blocked during the deadly Orb-Run Ascent',
  );

  // Fight back UP Floors 15 -> 14 -> ... -> 1 via ascendToPreviousFloor
  assert.equal(ascendToPreviousFloor(world, []), true);
  assert.equal(world.dungeon.depth, 14, 'Upstairs (<) must ascend from Floor 15 to Floor 14');
  assert.ok(world.enemies.length >= 20, 'Ascending floors must repopulate with extra interception squads & pursuers');
  assert.ok(world.enemies.some((e) => e.isPursuer), 'Each ascending floor must spawn immediate chasing Pursuers');

  // Climb all remaining floors to Floor 1 and escape the Vault!
  while (world.locationMode === 'dungeon') {
    assert.equal(ascendToPreviousFloor(world, []), true);
  }
  assert.equal(world.locationMode, 'town', 'Escaping Floor 1 Upstairs (<) must return hero to the surface');
  assert.equal(world.ascentActive, false);

  // Re-enter the Castle Throne Room and turn in The Sarxolith Prime -> SOVEREIGN VICTORY!
  world.worldHour = 12;
  assert.equal(enterTavern(world, castle!.id), true);
  const rulerTurnIn = world.tavern!.patrons.find((p) => p.role === 'ruler')!;
  const turnInEvents: ReturnType<typeof stepSimulation> = [];
  assert.equal(turnInCastleRulerQuest(world, rulerTurnIn.id, turnInEvents), true);
  assert.equal(world.victoryAchieved, true, 'Delivering The Sarxolith Prime must trigger SOVEREIGN VICTORY');
  assert.equal(world.victoryModalOpen, true);
});

test('Expanded DCSS-inspired god mechanics: Trog anti-magic, Sif Muna fail reduction, Hepliaklqana Ancestor & -8% HP, Qazlal AC/SH/MR, Wu Jian speed, Dithmenos EV', () => {
  // 1. Trog (Khorgath): forbids all spells (100% failure, castSpell blocked), grants big Max HP + MR
  const trogW = createInitialWorld(4411, undefined, 1, undefined, undefined, true);
  learnSpell(trogW, 'magicDart', 4);
  replenishSpellSlots(trogW.player);
  const hpBeforeTrog = trogW.player.maxHp;
  const mrBeforeTrog = trogW.player.stats.mr;
  joinGod(trogW, 'trog');
  trogW.player.piety = 120;
  recomputePlayerStats(trogW.player);
  assert.ok(trogW.player.maxHp > hpBeforeTrog + 10, 'Khorgath must boost Max HP');
  assert.ok(trogW.player.stats.mr > mrBeforeTrog + 15, 'Khorgath must boost Magic Resistance');
  assert.equal(getSpellFailureRate(trogW.player, 'magicDart'), 100, 'Khorgath must set spell failure to 100%');
  assert.equal(castSpell(trogW, 'magicDart', []), false, 'Khorgath must refuse all spellcasting');

  // 2. Sif Muna (Orphela): lowers spell failure rate and boosts INT
  const sifW = createInitialWorld(4412, undefined, 1, undefined, undefined, true);
  sifW.player.stats.baseInt = 10;
  sifW.player.skills.fireMagic.level = 3;
  learnSpell(sifW, 'fireball', 3);
  recomputePlayerStats(sifW.player);
  const failBeforeSif = getSpellFailureRate(sifW.player, 'fireball');
  joinGod(sifW, 'sifMuna');
  sifW.player.piety = 120;
  recomputePlayerStats(sifW.player);
  const failAfterSif = getSpellFailureRate(sifW.player, 'fireball');
  assert.ok(failAfterSif < failBeforeSif, `Orphela must reduce spell failure (${failBeforeSif}% -> ${failAfterSif}%)`);

  // 3. Hepliaklqana (Solvane): trades -8% Max HP for a permanent Ancestor Sentinel auto-manifested in dungeons
  const hepW = createInitialWorld(4413, undefined, 1, undefined, undefined, true);
  const hpBeforeHep = hepW.player.maxHp;
  joinGod(hepW, 'hepliaklqana');
  hepW.player.piety = 60;
  recomputePlayerStats(hepW.player);
  assert.ok(hepW.player.maxHp < hpBeforeHep, 'Solvane must apply the -8% Max HP Ancestor pact trade-off');
  stepSimulation(hepW, emptyInput(), 0.2);
  assert.ok(
    hepW.allies.some((a) => a.kind === 'ancestorKnight'),
    'Solvane must automatically manifest a permanent Ancestor Sentinel in the dungeon',
  );

  // 4. Qazlal (Vorthex), Wu Jian (Shen-Kai), Dithmenos (Nyxalis) passives
  const qazW = createInitialWorld(4414, undefined, 1, undefined, undefined, true);
  const acBeforeQaz = qazW.player.stats.ac;
  const shBeforeQaz = qazW.player.stats.sh;
  joinGod(qazW, 'qazlal');
  qazW.player.piety = 120;
  recomputePlayerStats(qazW.player);
  assert.ok(qazW.player.stats.ac > acBeforeQaz && qazW.player.stats.sh > shBeforeQaz, 'Vorthex must boost AC and SH');

  const wjW = createInitialWorld(4415, undefined, 1, undefined, undefined, true);
  const evBeforeWj = wjW.player.stats.ev;
  const spdBeforeWj = wjW.player.stats.speedBonus;
  joinGod(wjW, 'wuJian');
  wjW.player.piety = 120;
  recomputePlayerStats(wjW.player);
  assert.ok(wjW.player.stats.ev > evBeforeWj && wjW.player.stats.speedBonus > spdBeforeWj, 'Shen-Kai must boost EV and move speed');

  const dithW = createInitialWorld(4416, undefined, 1, undefined, undefined, true);
  const evBeforeDith = dithW.player.stats.ev;
  joinGod(dithW, 'dithmenos');
  dithW.player.piety = 120;
  recomputePlayerStats(dithW.player);
  assert.ok(dithW.player.stats.ev > evBeforeDith, 'Nyxalis must boost EV');
});

test('Tactical high-ground grants melee (+15%) and ranged/spell (+18%) elevation damage bonus', () => {
  assert.equal(computeHighGroundMult(0, 0, false), 1.0);
  assert.equal(computeHighGroundMult(1.2, 0, false), 1.15);
  assert.equal(computeHighGroundMult(0, 0, true), 1.0);
  assert.equal(computeHighGroundMult(1.2, 0, true), 1.18);
  assert.equal(computeHighGroundMult(0, 1.5, true), 1.0);
});

test('DCSS Spellbook Library & Memorization: picking up tomes adds to Library without cluttering knownSpells, gates by skill & Spell Levels, and supports Forget', () => {
  const world = createInitialWorld(3030, undefined, 1, undefined, undefined, true, 'fighter');
  const initialKnown = [...world.player.knownSpells];

  // Picking up Everburning Encyclopedia adds it to ownedSpellbooks & spellLibrary, NOT knownSpells
  const added = addSpellbookToLibrary(world, 'bookEverburning');
  assert.ok(added.addedBook, 'First pickup of bookEverburning must register in ownedSpellbooks');
  assert.ok(world.player.ownedSpellbooks.includes('bookEverburning'));
  assert.ok(world.player.spellLibrary.includes('fireball'));
  assert.ok(world.player.spellLibrary.includes('fireStorm'));
  assert.deepEqual(
    world.player.knownSpells,
    initialKnown,
    'Picking up a spellbook must NOT dump uncastable spells into knownSpells',
  );

  // Untrained Fighter cannot memorize Circle VI Fire Storm
  world.player.skills.fireMagic.level = 0;
  world.player.skills.spellcasting.level = 0;
  recomputePlayerStats(world.player);
  assert.equal(isSpellUnlockedBySkills(world.player, 'fireStorm'), false);
  const blocked = memorizeSpellFromLibrary(world, 'fireStorm');
  assert.equal(blocked.ok, false, 'Must block memorizing spells whose skill requirements are not met');
  assert.equal(world.player.knownSpells.includes('fireStorm'), false);

  // Train Fire Magic + Spellcasting to unlock Fireball; XL < circle must block, XL >= circle must succeed
  world.player.skills.fireMagic.level = 8;
  world.player.skills.spellcasting.level = 6;
  world.player.stats.xl = 4;
  recomputePlayerStats(world.player);
  const blockedByXl = memorizeSpellFromLibrary(world, 'fireball');
  assert.equal(blockedByXl.ok, false, 'Circle 5 Fireball must require XL 5');

  world.player.stats.xl = 5;
  recomputePlayerStats(world.player);
  const maxLvls = getMaxSpellLevels(world.player);
  assert.equal(maxLvls, 2 * 6 + 5 - 1, 'Spell level pool must equal (2 * Spellcasting) + XL - 1');
  const usedBefore = getUsedSpellLevels(world.player);
  const memOk = memorizeSpellFromLibrary(world, 'fireball');
  assert.equal(memOk.ok, true, `Memorizing Fireball should succeed once trained at XL 5: ${memOk.reason}`);
  assert.ok(world.player.knownSpells.includes('fireball'));
  assert.equal(getUsedSpellLevels(world.player), usedBefore + SPELLS.fireball.circle);

  // Forgetting removes from knownSpells & refunds Spell Levels, while preserving in spellLibrary
  assert.equal(forgetSpell(world, 'fireball'), true);
  assert.equal(world.player.knownSpells.includes('fireball'), false);
  assert.equal(getUsedSpellLevels(world.player), usedBefore);
  assert.ok(
    world.player.spellLibrary.includes('fireball'),
    'Forgetting a spell must keep it permanently available in spellLibrary',
  );
});

test('Balanced dungeon floor drops keep spellbooks scarce (~1/floor) while stocking survival potions & scrolls', () => {
  const floors = 20;
  const counts: Record<string, number> = {};
  let total = 0;
  for (let i = 0; i < floors; i++) {
    const depth = (i % 5) + 1;
    const d = generateDungeon(7700 + i * 131, depth);
    for (const l of d.lootSpawns) {
      const cat = getItemDef(l.itemId)?.category ?? 'unknown';
      counts[cat] = (counts[cat] ?? 0) + 1;
      total++;
    }
  }
  const avgBooks = (counts.tome ?? 0) / floors;
  const avgPotions = (counts.potion ?? 0) / floors;
  const avgScrolls = (counts.scroll ?? 0) / floors;
  assert.ok(
    avgBooks <= 2.2,
    `Spellbooks should average <= 2.2/floor (got ${avgBooks.toFixed(2)}/floor, ${(((counts.tome ?? 0) / total) * 100).toFixed(1)}%)`,
  );
  assert.ok(
    avgPotions >= 2.5,
    `Potions should average >= 2.5/floor for reliable dungeon survival (got ${avgPotions.toFixed(2)}/floor)`,
  );
  assert.ok(
    avgScrolls >= 2.2,
    `Scrolls should average >= 2.2/floor for tactical escapes/utility (got ${avgScrolls.toFixed(2)}/floor)`,
  );
});

test('Gameplay fixes: 21-spell cap + Scroll of Amnesia, Armour Enchant picker, Melded slot lock, Invisible foes, Destructible summons, Road death label, and Original Lore names', () => {
  // 1. Spell rules: MAX_MEMORIZED_SPELLS = 21, (2*SC)+XL-1 pool, XL >= circle, Scroll of Amnesia
  assert.equal(MAX_MEMORIZED_SPELLS, 21);
  const spellW = createInitialWorld(9101, undefined, 1, undefined, undefined, true, 'fighter');
  spellW.player.stats.xl = 27;
  for (const sk of ALL_SKILLS) spellW.player.skills[sk].level = 27;
  recomputePlayerStats(spellW.player);
  assert.equal(getMaxSpellLevels(spellW.player), 2 * 27 + 27 - 1);

  const allSpellIds = (Object.keys(SPELLS) as SpellId[]).sort(
    (a, b) => SPELLS[a].circle - SPELLS[b].circle,
  );
  for (const sid of allSpellIds) {
    if (!spellW.player.spellLibrary.includes(sid)) spellW.player.spellLibrary.push(sid);
    memorizeSpellFromLibrary(spellW, sid);
  }
  assert.equal(spellW.player.knownSpells.length, 21, 'Must cap memorized spells at exactly 21');
  const firstKnown = spellW.player.knownSpells[0];
  addItemToInventory(spellW.player, 'scrollAmnesia', 1);
  assert.equal(useScrollOfAmnesiaOnSpell(spellW, firstKnown, []), true, 'Scroll of Amnesia must forget chosen spell');
  assert.equal(spellW.player.knownSpells.includes(firstKnown), false);
  assert.equal(spellW.player.spellLibrary.includes(firstKnown), true, 'Forgotten spell must stay in library');

  // 2. Scroll of Enchant Armour targets a chosen equipped armour piece
  const encW = createInitialWorld(9102, undefined, 1, undefined, undefined, true, 'fighter');
  addItemToInventory(encW.player, 'leatherArmour', 1);
  equipItem(encW, 'leatherArmour');
  addItemToInventory(encW.player, 'scrollEnchantArmour', 1);
  const acBefore = encW.player.stats.ac;
  assert.equal(enchantArmourSlot(encW, 'bodyId', []), true, 'Must enchant chosen body armour slot');
  assert.equal(encW.player.armourSlotEnchants?.bodyId, 1);
  assert.ok(encW.player.stats.ac > acBefore, 'Enchanting armour must increase AC');

  // 3. Melded slots: equipping a Talisman auto-unequips melded gear & blocks re-equipping
  const formW = createInitialWorld(9103, undefined, 1, undefined, undefined, true, 'fighter');
  addItemToInventory(formW.player, 'leatherArmour', 1);
  addItemToInventory(formW.player, 'buckler', 1);
  addItemToInventory(formW.player, 'talismanDragon', 1);
  equipItem(formW, 'leatherArmour');
  equipItem(formW, 'buckler');
  assert.equal(formW.player.equipment.bodyId, 'leatherArmour');
  equipItem(formW, 'talismanDragon');
  assert.equal(formW.player.equipment.bodyId, null, 'Dragon Talisman must auto-unequip melded body armour');
  assert.equal(formW.player.equipment.shieldId, null, 'Dragon Talisman must auto-unequip melded shield');
  assert.equal(equipItem(formW, 'leatherArmour'), false, 'Must block equipping into a melded slot');

  // 4. Invisible enemies on D:3+ spectral archetypes
  const invEnemy = createEnemyFromSpec(701, 'spriggan', 0, 0, 0, 0, 4);
  assert.equal(invEnemy.isInvisible, true, 'D:4 spriggan should spawn cloaked/invisible');

  // 5. Summons can take damage and die from hostile enemies
  const sumW = createInitialWorld(9104, undefined, 1, undefined, undefined, true, 'fighter');
  sumW.enemies = [];
  sumW.allies = [
    {
      id: 88,
      kind: 'ashHound',
      name: 'Ash Hound',
      x: sumW.player.x,
      y: sumW.player.y,
      z: sumW.player.z - 3,
      vx: 0,
      vz: 0,
      facingYaw: 0,
      hp: 8,
      maxHp: 20,
      damage: 4,
      moveSpeed: 2,
      attackCooldown: 1,
      life: 20,
      lifeTimer: 20,
      maxLife: 20,
      hurtFlash: 0,
      animTime: 0,
      color: 0xcc8844,
    },
  ];
  const ogre = createEnemyFromSpec(89, 'ogre', sumW.player.x, sumW.player.y, sumW.player.z - 3.6, 0, 2);
  ogre.aiState = 'pursue';
  sumW.enemies = [ogre];
  for (let i = 0; i < 160 && sumW.allies.length > 0; i++) {
    sumW.player.hp = sumW.player.maxHp;
    stepSimulation(sumW, emptyInput(), 0.05);
  }
  assert.equal(sumW.allies.length, 0, 'Hostile enemies must be able to damage and kill player summons');

  // 6. Road Ambush death label reports "the Road" instead of a dungeon floor
  const roadW = createInitialWorld(9105, undefined, 3, undefined, undefined, true);
  roadW.isAmbush = true;
  assert.equal(getDeathLocationLabel(roadW), 'the Road');

  // 7. Original lore names: PALE RECKONER & zero raw DCSS god names
  assert.equal(ENEMY_SPECS.gigaDread.name, 'PALE RECKONER');
  const forbiddenGodNames = ['Jiyva', 'Xom', 'Zin', 'Okawaru', 'Vehumet', 'Makhleb', 'Cheibriados', 'Uskayaw', 'Fedhas', 'Lugonu'];
  for (const god of GOD_LIST) {
    assert.equal(
      forbiddenGodNames.includes(god.name),
      false,
      `God display name "${god.name}" must be original Minraudia lore`,
    );
  }
});

test('Roaming town cats and dogs update vx/vz and always face forward along their travel direction', () => {
  const w = createInitialWorld(4242);
  w.locationMode = 'town';
  w.town.animals = [
    {
      id: 'test_cat',
      species: 'cat',
      name: 'Miso',
      coatLabel: 'Ginger Tabby',
      variant: 0,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vz: 0,
      facingYaw: 0,
      waypoints: [
        { x: 0, z: 0 },
        { x: 0, z: -4 },
        { x: 4, z: -4 },
      ],
      waypointIdx: 1,
      waitTimer: 0,
      walkSpeed: 2.0,
      animPhase: 0,
      petted: false,
      reaction: 'purrs softly.',
    },
    {
      id: 'test_dog',
      species: 'dog',
      name: 'Bramble',
      coatLabel: 'Brindle Hound',
      variant: 0,
      x: 10,
      y: 0,
      z: 10,
      vx: 0,
      vz: 0,
      facingYaw: 0,
      waypoints: [
        { x: 10, z: 10 },
        { x: 6, z: 10 },
        { x: 6, z: 14 },
      ],
      waypointIdx: 1,
      waitTimer: 0,
      walkSpeed: 2.4,
      animPhase: 0,
      petted: false,
      reaction: 'wags its tail.',
    },
  ];

  // Step through multiple legs including turns so both animals must rotate and never walk backwards
  const movedTicks = [0, 0];
  for (let tick = 0; tick < 80; tick++) {
    const prev = w.town.animals.map((a) => ({ x: a.x, z: a.z }));
    stepSimulation(w, emptyInput(), 0.1);
    for (let i = 0; i < w.town.animals.length; i++) {
      const a = w.town.animals[i];
      const dx = a.x - prev[i].x;
      const dz = a.z - prev[i].z;
      const moved = Math.hypot(dx, dz);
      if (moved > 0.01 && a.waitTimer === 0) {
        movedTicks[i]++;
        const speed = Math.hypot(a.vx, a.vz);
        assert.ok(speed > 0.5, `${a.species} must have non-zero velocity while walking`);
        const fwdX = Math.sin(a.facingYaw);
        const fwdZ = Math.cos(a.facingYaw);
        const dot = (fwdX * dx + fwdZ * dz) / moved;
        assert.ok(dot > 0.99, `${a.species} head (+Z) must face travel direction, got dot=${dot.toFixed(3)}`);
      }
    }
  }
  assert.ok(movedTicks[0] > 15 && movedTicks[1] > 15, `Expected both cat and dog to walk across multiple legs, got ${movedTicks}`);
});
