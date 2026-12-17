import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTINENT_NAME,
  PORT_COAST_MAX_DIST,
  WATER_ELEVATION_THRESHOLD,
  WORLD_SECTOR_SIZE,
  canEnterQuestDungeon,
  computeTravelDays,
  computeTravelOptions,
  getProvinceName,
  getSettlementsInBounds,
  getSettlementsInSector,
  getStartingSettlement,
  isLocationNearWater,
  sampleContinentBiome,
  sampleContinentElevation,
} from './world';
import {
  DAY_SKYBOX_THEMES,
  GOD_LIST,
  ITEMS,
  NIGHT_SKYBOX_THEMES,
  TAVERN_FOOD_MENU,
  getPairedNightSkybox,
  isUltraLootItem,
} from './content';
import { generateOpeningLetter } from './lore';
import { generateDungeon, resolveDungeonCollisions } from './dungeon';
import {
  MORNING_WAKE_HOUR,
  buildShopSignText,
  castleHasMoat,
  computeTownDaylightFactors,
  formatWorldClock,
  generateTownLayout,
  getBuildingClosedReason,
  isBuildingOpenAtHour,
  isCitizenOutAtHour,
  isNightHour,
  isNpcOutAtHour,
  resolveRulerSeatStyle,
  settlementHasCastle,
} from './town';
import { generateTavernLayout, resolveTavernCollisions } from './tavern';
import { computeRackOrientation, computeShelfItemPlacements } from './tavernMesh';
import {
  acceptCastleRulerQuest,
  acceptNpcQuest,
  buyFromTownBuilding,
  buyTavernFood,
  getTownDecorColliderRadius,
  townAsCollisionLayout,
  completeCourierQuestsInCurrentTown,
  completeNonCombatQuestsForNpc,
  continueFromEcumenicalCity,
  createWorld,
  descendToNextFloor,
  enterBuildingInterior,
  enterEcumenicalTempleCity,
  enterQuestDungeon,
  enterTavern,
  exitTavern,
  performRpAction,
  petTownAnimal,
  prayAtTemple,
  restAtTavern,
  sellToTownBuilding,
  stepSimulation,
  travelToSettlement,
  turnInCastleRulerQuest,
  turnInNpcQuest,
} from './simulation';
import type { SimInput } from './types';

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

test('Infinite Daggerfall overworld generates deterministic settlements & provinces at extreme coordinates', () => {
  const seed = 77421;
  const home = getStartingSettlement(seed);
  assert.equal(home.size, 'city');
  assert.ok(home.name.length >= 4);
  assert.ok(home.province.length >= 4);

  // Far-flung outer continents across infinite ocean remain 100% deterministic
  const farWestRegion = getSettlementsInBounds(seed, -5200, -4800, 3000, 3400);
  const farWestRepeat = getSettlementsInBounds(seed, -5200, -4800, 3000, 3400);
  const farEastRegion = getSettlementsInBounds(seed, 11800, 12200, -8600, -8200);

  assert.ok(farWestRegion.length >= 2, `Expected >= 2 settlements on far-west continent, got ${farWestRegion.length}`);
  assert.ok(farEastRegion.length >= 2, `Expected >= 2 settlements on far-east continent, got ${farEastRegion.length}`);
  assert.deepEqual(farWestRegion, farWestRepeat, 'Sector generation must be 100% deterministic');

  const provA = getProvinceName(seed, -50, 32);
  const provB = getProvinceName(seed, 120, -84);
  assert.ok(provA.length >= 4 && provB.length >= 4);

  // Bounds query across the home continent finds citadels/cities, towns, and hamlets
  const region = getSettlementsInBounds(
    seed,
    -WORLD_SECTOR_SIZE * 2,
    WORLD_SECTOR_SIZE * 2,
    -WORLD_SECTOR_SIZE * 2,
    WORLD_SECTOR_SIZE * 2,
  );
  assert.ok(region.length >= 12, `Expected populated continent (>= 12 settlements), got ${region.length}`);
  const sizes = new Set(region.map((s) => s.size));
  assert.ok(sizes.has('city') && sizes.has('town') && sizes.has('hamlet'));

  for (const testSeed of [1, 42, 1337, 77421, 9001, 202512]) {
    const sample = getSettlementsInBounds(testSeed, -1200, 1200, -1200, 1200);
    for (const s of sample) {
      assert.notEqual(
        s.name.toLowerCase(),
        'daggerfall',
        `Settlement must never be named Daggerfall (seed=${testSeed})`,
      );
    }
  }

  const days = computeTravelDays(home.wx, home.wz, farEastRegion[0].wx, farEastRegion[0].wz);
  assert.ok(days >= 1);
});

test('Procedural 3D Town generates walkable streets, buildings, Travel Gate, and >= 3 quest-giving townsfolk', () => {
  const seed = 1996;
  const town = generateTownLayout(seed, getStartingSettlement(seed), 1);

  assert.ok(town.buildings.length >= 4, `Expected >= 4 buildings, got ${town.buildings.length}`);
  assert.ok(town.npcs.length >= 6, `Expected >= 6 NPCs, got ${town.npcs.length}`);

  const questGivers = town.npcs.filter((n) => n.quest !== null);
  assert.ok(questGivers.length >= 3, `Expected >= 3 quest-giving townsfolk, got ${questGivers.length}`);

  for (const qNpc of questGivers) {
    assert.ok(qNpc.quest!.targetDungeonName.length >= 4);
    assert.ok(qNpc.quest!.relicName.length >= 4);
    assert.ok(qNpc.quest!.targetDepth >= 1);
    assert.ok(qNpc.quest!.rewardGold > 0);
  }

  // Player spawn must be on a walkable (non-solid) tile
  const N = town.gridSize;
  const gx = Math.floor(town.playerSpawn.x / town.tileSize + N * 0.5);
  const gz = Math.floor(town.playerSpawn.z / town.tileSize + N * 0.5);
  const spawnTile = town.tiles[gz * N + gx];
  assert.ok(spawnTile && !spawnTile.solid, 'Town player spawn must be walkable');
});

test('Towns vary dramatically across archetypes, centerpieces, NPC placements, and stocked enterable shops', () => {
  const seed = 424242;
  const settlements = getSettlementsInBounds(seed, -180, 180, -180, 180).slice(0, 16);
  assert.ok(settlements.length >= 12);

  const archetypes = new Set<string>();
  const centerpieces = new Set<string>();
  const npcSignatures = new Set<string>();

  for (const s of settlements) {
    const town = generateTownLayout(seed, s, 2);
    archetypes.add(town.archetype);
    centerpieces.add(town.centerpiece);

    const sig = town.npcs.map((n) => `${Math.round(n.x)},${Math.round(n.z)}`).join('|');
    npcSignatures.add(sig);

    // Must have functional enterable shops with walkable doorways and ZERO mana items
    const shops = town.buildings.filter((b) => b.shopKind !== null);
    assert.ok(shops.length >= 4, `Town ${s.name} should have >= 4 enterable shops, got ${shops.length}`);
    for (const shop of shops) {
      const gx = Math.floor(shop.doorX / town.tileSize + town.gridSize * 0.5);
      const gz = Math.floor(shop.doorZ / town.tileSize + town.gridSize * 0.5);
      const doorTile = town.tiles[gz * town.gridSize + gx];
      assert.ok(doorTile && !doorTile.solid, `Shop ${shop.label} doorway in ${s.name} must be walkable`);
      for (const item of shop.stock) {
        assert.notEqual(item.itemId, 'potionMagic', 'Shop stock must never contain mana potions');
        assert.ok(item.price > 0 && item.stock > 0);
      }
    }

    // Must spawn 10..30 ambient walking citizens (adults + town children)
    assert.ok(
      town.citizens.length >= 10 && town.citizens.length <= 30,
      `Expected 10..30 walking citizens in ${s.name}, got ${town.citizens.length}`,
    );
  }

  assert.ok(archetypes.size >= 4, `Expected >= 4 distinct town archetypes, got ${archetypes.size}`);
  assert.ok(centerpieces.size >= 3, `Expected >= 3 distinct plaza centerpieces, got ${centerpieces.size}`);
  assert.ok(npcSignatures.size >= 10, `Expected non-identical NPC layouts across towns, got ${npcSignatures.size}`);
});

test('Ambient walking townsfolk move cleanly along street waypoints and never clip into solid buildings', () => {
  const world = createWorld(2026, 'fighter');
  assert.ok(world.town.citizens.length >= 10);

  const initialPos = world.town.citizens.map((c) => ({ x: c.x, z: c.z }));

  for (let i = 0; i < 180; i++) {
    stepSimulation(world, emptyInput(), 1 / 30);
  }

  let movedCount = 0;
  const N = world.town.gridSize;
  for (let i = 0; i < world.town.citizens.length; i++) {
    const c = world.town.citizens[i];
    const distMoved = Math.hypot(c.x - initialPos[i].x, c.z - initialPos[i].z);
    if (distMoved > 0.5) movedCount++;

    const gx = Math.floor(c.x / world.town.tileSize + N * 0.5);
    const gz = Math.floor(c.z / world.town.tileSize + N * 0.5);
    const tile = world.town.tiles[gz * N + gx];
    assert.ok(tile && !tile.solid, `Citizen ${c.id} walked onto solid tile (${gx},${gz})`);
  }

  assert.ok(
    movedCount >= Math.floor(world.town.citizens.length * 0.6),
    `Expected most ambient citizens to walk around town, only ${movedCount}/${world.town.citizens.length} moved`,
  );
});

test('Shop buying, selling, tavern resting/feasting, and temple blessings update world state accurately', () => {
  const world = createWorld(1996, 'conjurer');
  world.gold = 1200;

  // 1. Buy from a trading shop
  const shop = world.town.buildings.find(
    (b) => b.shopKind !== null && b.shopKind !== 'tavern' && b.shopKind !== 'temple' && b.stock.length > 0,
  );
  assert.ok(shop, 'Starting city must have at least one trading shop with stock');
  const stockItem = shop.stock[0];
  const initStock = stockItem.stock;
  const goldBeforeBuy = world.gold;
  const bought = buyFromTownBuilding(world, shop.id, stockItem.itemId);
  assert.equal(bought, true);
  assert.equal(world.gold, goldBeforeBuy - stockItem.price);
  assert.equal(stockItem.stock, initStock - 1);

  // 2. DCSS Anti-Grinding: town merchants are strictly buy-only and reject selling salvaged loot
  const onlyWeaponId = world.player.equipment.weaponId;
  assert.equal(sellToTownBuilding(world, shop.id, onlyWeaponId), false);

  world.player.inventory.push({ itemId: 'leatherArmour', quantity: 1 });
  const goldBeforeSell = world.gold;
  const sold = sellToTownBuilding(world, shop.id, 'leatherArmour');
  assert.equal(sold, false, 'Town merchants must refuse salvaged loot sales (DCSS anti-grinding)');
  assert.equal(world.gold, goldBeforeSell, 'Refused sale must not award gold');

  // 3. Tavern rest & hearty feast
  const tavern = world.town.buildings.find((b) => b.shopKind === 'tavern');
  assert.ok(tavern, 'Starting city must have a tavern');
  world.player.hp = 12;
  const dayBefore = world.worldDay;
  const feasted = restAtTavern(world, tavern.id, true);
  assert.equal(feasted, true);
  assert.equal(world.player.hp, world.player.maxHp);
  assert.equal(world.worldDay, dayBefore + 1);
  assert.ok(world.player.statuses.some((s) => s.id === 'might'));

  // 4. Temple blessing
  const temple = world.town.buildings.find((b) => b.shopKind === 'temple');
  assert.ok(temple, 'Starting city must have a temple');
  world.player.hp = 10;
  const blessed = prayAtTemple(world, temple.id);
  assert.equal(blessed, true);
  assert.equal(world.player.hp, world.player.maxHp);
  assert.ok(world.player.statuses.some((s) => s.id === 'resistance'));
});

test('Dungeons are strictly quest-gated and full Daggerfall quest retrieval loop completes cleanly', () => {
  const world = createWorld(1996, 'fighter');
  assert.equal(world.locationMode, 'town', 'New game must start inside a procedural Town/City');
  assert.equal(world.activeQuests.length, 0);

  // Attempting to enter an unaccepted quest dungeon must be blocked
  assert.equal(canEnterQuestDungeon(world.activeQuests, 'bogus-quest-id'), null);
  const rejected = enterQuestDungeon(world, 'bogus-quest-id');
  assert.equal(rejected, false, 'Unaccepted quest dungeon entry must be rejected');
  assert.equal(world.locationMode, 'town');

  // Talk to a combat dungeon quest-giving townsperson and accept their contract
  const giver = world.town.npcs.find((n) => n.quest !== null && !n.quest.isNonCombat);
  assert.ok(giver, 'Starting town must contain a combat quest-giving NPC');
  const accepted = acceptNpcQuest(world, giver.id);
  assert.ok(accepted, 'Accepting an available NPC quest must succeed');
  assert.equal(world.activeQuests.length, 1);
  assert.ok(canEnterQuestDungeon(world.activeQuests, accepted.id));

  // Enter the quest's random dungeon
  const entered = enterQuestDungeon(world, accepted.id);
  assert.equal(entered, true, 'Accepted quest must unlock dungeon entry');
  assert.equal(world.locationMode, 'dungeon');
  assert.equal(world.activeDungeonQuestId, accepted.id);
  assert.ok(world.enemies.length >= 20, 'Quest dungeon should be populated with enemies');

  // Place player onto the Quest Relic (spawn directly if targetDepth > 1)
  if (!world.questRelic) {
    accepted.targetDepth = world.dungeon.depth;
    world.questRelic = {
      name: accepted.relicName,
      x: world.player.x + 0.15,
      y: world.player.y,
      z: world.player.z,
      collected: false,
    };
  } else {
    world.player.x = world.questRelic.x;
    world.player.y = world.questRelic.y;
    world.player.z = world.questRelic.z;
  }

  const pickEvs = stepSimulation(world, emptyInput(), 1 / 60);
  assert.equal(
    pickEvs.some((e) => e.type === 'questRelicFound'),
    true,
    'Walking onto the Quest Relic must collect it and emit questRelicFound',
  );
  assert.equal(accepted.status, 'readyToTurnIn');

  // Fast-travel back to giver's settlement and turn in the quest
  const home = getStartingSettlement(1996);
  const goldBefore = world.gold;
  travelToSettlement(world, home, [], { skipAmbush: true });
  assert.equal(world.locationMode, 'town');

  const turnIn = turnInNpcQuest(world, giver.id);
  assert.equal(turnIn, true, 'Turning in retrieved relic to quest-giver must succeed');
  assert.ok(world.gold >= goldBefore + accepted.rewardGold, 'Quest turn-in must award gold');
  assert.equal(world.stats.questsCompleted, 1);
  assert.equal(world.activeQuests.length, 0);
});

test('Multi-day travel between distant towns can trigger a forested Wilderness Road Ambush that continues to destination', () => {
  const seed = 1996;
  const world = createWorld(seed);
  const distantSettlements = getSettlementsInBounds(seed, 120, 420, -200, 200);
  assert.ok(distantSettlements.length >= 4);

  let ambushed = false;
  for (let i = 0; i < distantSettlements.length; i++) {
    const dest = distantSettlements[i];
    const evs: ReturnType<typeof stepSimulation> = [];
    travelToSettlement(world, dest, evs);
    if (world.isAmbush) {
      ambushed = true;
      assert.equal(world.locationMode, 'dungeon');
      assert.equal(world.pendingDestination?.id, dest.id);
      assert.ok(world.dungeon.trees.length >= 10, 'Road ambush must have 3D forest trees');
      assert.ok(evs.some((e) => e.type === 'ambushStarted'));

      // Walk to the northern road signpost exit and press [G] to arrive at destination!
      world.player.x = world.dungeon.downstairs.x;
      world.player.y = world.dungeon.downstairs.y;
      world.player.z = world.dungeon.downstairs.z;
      const stepEvs = stepSimulation(world, { ...emptyInput(), interactPressed: true }, 1 / 60);
      assert.ok(stepEvs.some((e) => e.type === 'floorDescended'), 'Interacting with road signpost should trigger exit');
      const exitEvs: ReturnType<typeof stepSimulation> = [];
      descendToNextFloor(world, undefined, exitEvs);
      assert.equal(world.locationMode, 'town', 'Exiting road ambush must arrive at destination town');
      assert.equal(world.isAmbush, false);
      assert.equal(world.currentSettlement.id, dest.id);
      assert.ok(exitEvs.some((e) => e.type === 'ambushCleared'));
      break;
    }
  }
  assert.equal(ambushed, true, 'Expected at least one multi-day journey across distant towns to trigger a road ambush');
});

test('Continent generator produces oceans, coastlines, mountains, and dry-land settlements', () => {
  const seed = 77421;
  const home = getStartingSettlement(seed);
  const homeElev = sampleContinentElevation(seed, home.wx, home.wz);
  assert.ok(homeElev >= 0.0, `Starting city must sit on dry continent land, got elev ${homeElev}`);

  const biomes = new Set<string>();
  let oceanSamples = 0;
  let landSamples = 0;
  for (let wz = -340; wz <= 340; wz += 28) {
    for (let wx = -340; wx <= 340; wx += 28) {
      const e = sampleContinentElevation(seed, wx, wz);
      const b = sampleContinentBiome(seed, wx, wz);
      biomes.add(b);
      if (e < 0) oceanSamples++;
      else landSamples++;
    }
  }
  assert.ok(oceanSamples > 20 && landSamples > 40, `Expected real continent with ocean (${oceanSamples}) & land (${landSamples})`);
  assert.ok(biomes.size >= 5, `Expected >= 5 continent biomes, got ${[...biomes].join(', ')}`);
});

test('Towns feature multi-directional N/S/E/W gates and open-perimeter rural settlements', () => {
  const seed = 424242;
  const settlements = getSettlementsInBounds(seed, -220, 220, -220, 220).slice(0, 24);
  const seenDirs = new Set<string>();
  let openTownCount = 0;
  let walledTownCount = 0;

  for (const s of settlements) {
    const town = generateTownLayout(seed, s, 2);
    assert.ok(town.gates.length >= 2, `Town ${s.name} should have >= 2 cardinal exits, got ${town.gates.length}`);
    for (const g of town.gates) {
      seenDirs.add(g.dir);
    }
    if (town.isOpenTown) openTownCount++;
    else walledTownCount++;
  }

  assert.ok(seenDirs.has('N') && seenDirs.has('S') && seenDirs.has('E') && seenDirs.has('W'),
    `Expected N, S, E, and W town gates across realm, got ${[...seenDirs].join(', ')}`);
  assert.ok(openTownCount >= 2 && walledTownCount >= 2,
    `Expected mix of open (${openTownCount}) and walled (${walledTownCount}) towns`);
});

test('Walkable 3D Tavern allows entering, walking inside with table collision, and stepping back outside to town', () => {
  const world = createWorld(1996);
  const tavernBuilding = world.town.buildings.find((b) => b.shopKind === 'tavern');
  assert.ok(tavernBuilding, 'Starting town must have a tavern');

  const entered = enterTavern(world, tavernBuilding.id);
  assert.equal(entered, true, 'Entering tavern building must switch to walkable tavern interior');
  assert.equal(world.locationMode, 'tavern');
  assert.ok(world.tavern !== null);
  assert.ok(world.tavern!.patrons.some((p) => p.role === 'innkeeper'), 'Tavern must contain a walkable Innkeeper');

  // Step forward inside tavern
  const startZ = world.player.z;
  for (let i = 0; i < 20; i++) {
    stepSimulation(world, { ...emptyInput(), forward: 1 }, 1 / 60);
  }
  assert.ok(Math.abs(world.player.z - startZ) > 0.25, 'Player should walk freely inside the 3D tavern');

  // Verify tavern collision clamps out-of-bounds coordinates back inside walls
  const clamped = resolveTavernCollisions(world.tavern!, 999, 999, 0.45);
  assert.ok(Math.abs(clamped.x) < world.tavern!.halfW && Math.abs(clamped.z) < world.tavern!.halfD);

  // Step back outside to town street
  const exited = exitTavern(world);
  assert.equal(exited, true);
  assert.equal(world.locationMode, 'town');
  assert.equal(world.tavern, null);
});

test('Towns and Taverns populate both female and male NPCs, walking citizens, and patrons with matching variants', () => {
  const world = createWorld(1996);

  const femaleNpcs = world.town.npcs.filter((n) => n.gender === 'female');
  const maleNpcs = world.town.npcs.filter((n) => n.gender === 'male');
  assert.ok(femaleNpcs.length >= 2, `Expected >= 2 female town NPCs, got ${femaleNpcs.length}`);
  assert.ok(maleNpcs.length >= 2, `Expected >= 2 male town NPCs, got ${maleNpcs.length}`);

  const adultCitizens = world.town.citizens.filter((c) => !c.isChild);
  const childCitizens = world.town.citizens.filter((c) => c.isChild);
  const femaleCitizens = adultCitizens.filter((c) => c.gender === 'female');
  const maleCitizens = adultCitizens.filter((c) => c.gender === 'male');
  assert.ok(femaleCitizens.length >= 4, `Expected >= 4 female walking citizens, got ${femaleCitizens.length}`);
  assert.ok(maleCitizens.length >= 4, `Expected >= 4 male walking citizens, got ${maleCitizens.length}`);
  assert.ok(childCitizens.length >= 3, `Expected >= 3 town children roaming streets, got ${childCitizens.length}`);
  for (const fc of femaleCitizens) {
    assert.ok(fc.variant >= 6 && fc.variant <= 11, `Female citizen variant must be 6..11, got ${fc.variant}`);
  }
  for (const mc of maleCitizens) {
    assert.ok(
      (mc.variant >= 0 && mc.variant <= 5) || (mc.variant >= 16 && mc.variant <= 21),
      `Male citizen variant must be 0..5 or 16..21, got ${mc.variant}`,
    );
  }
  for (const cc of childCitizens) {
    assert.ok(cc.variant >= 12 && cc.variant <= 15, `Town child variant must be 12..15, got ${cc.variant}`);
  }

  const tavernBuilding = world.town.buildings.find((b) => b.shopKind === 'tavern');
  assert.ok(tavernBuilding);
  assert.equal(enterTavern(world, tavernBuilding.id), true);
  const patrons = world.tavern!.patrons.filter((p) => !p.isInnkeeper);
  const femalePatrons = patrons.filter((p) => p.gender === 'female');
  const malePatrons = patrons.filter((p) => p.gender === 'male');
  assert.ok(femalePatrons.length >= 2 && malePatrons.length >= 2,
    `Expected both female (${femalePatrons.length}) and male (${malePatrons.length}) tavern patrons`);
  for (const fp of femalePatrons) {
    assert.ok(fp.variant >= 6 && fp.variant <= 11, `Female tavern patron variant must be 6..11, got ${fp.variant}`);
  }
});

test('Quest-giver and townsfolk names draw from a large database with zero duplicate first names per town and variety across runs', () => {
  const firstGiverNames = new Set<string>();
  const allQuestGiverNames = new Set<string>();
  let isoldeCount = 0;

  for (let i = 0; i < 16; i++) {
    const seed = 10000 + i * 7919;
    const home = getStartingSettlement(seed);
    const town = generateTownLayout(seed, home, 1);

    // Every NPC in a single town must have a unique first name
    const townFirstNames = new Set<string>();
    for (const npc of town.npcs) {
      const firstName = npc.name.split(' ')[0];
      assert.equal(
        townFirstNames.has(firstName),
        false,
        `Duplicate first name "${firstName}" found within town ${home.name} (seed ${seed})`,
      );
      townFirstNames.add(firstName);
      if (npc.quest) {
        allQuestGiverNames.add(npc.name);
        if (firstName.toLowerCase() === 'isolde') isoldeCount++;
      }
    }
    const firstGiver = town.npcs.find((n) => n.quest !== null);
    assert.ok(firstGiver);
    firstGiverNames.add(firstGiver.name);
  }

  assert.ok(firstGiverNames.size >= 12, `Expected >= 12 distinct first quest-giver names across 16 runs, got ${firstGiverNames.size}`);
  assert.ok(allQuestGiverNames.size >= 36, `Expected >= 36 distinct quest-giver names across 16 runs, got ${allQuestGiverNames.size}`);
  assert.ok(isoldeCount <= 2, `Quest-giver names should not repeat Isolde (saw ${isoldeCount})`);
});

test('Shops, temples, guildhalls, and cottages are all walkable 3D interiors where trading and praying work inside', () => {
  const world = createWorld(88421);
  world.gold = 1500;

  // Enter a trading shop (armoury / arcane / apothecary / general)
  const shop = world.town.buildings.find(
    (b) => b.shopKind !== null && b.shopKind !== 'tavern' && b.shopKind !== 'temple' && b.stock.length > 0,
  );
  assert.ok(shop, 'Starting city must have a stocked trading shop');
  assert.equal(enterBuildingInterior(world, shop.id), true);
  assert.equal(world.locationMode, 'tavern');
  const expectedInterior = shop.shopKind === 'alchemist' ? 'apothecary' : shop.shopKind;
  assert.equal(world.tavern?.interiorKind, expectedInterior);
  assert.ok(world.tavern!.patrons.some((p) => p.isInnkeeper), 'Walkable shop must have its proprietor behind the counter');

  // Buy an item while standing inside the walkable 3D shop
  const item = shop.stock[0];
  const goldBefore = world.gold;
  assert.equal(buyFromTownBuilding(world, shop.id, item.itemId), true, 'Buying inside walkable 3D shop must succeed');
  assert.equal(world.gold, goldBefore - item.price);
  assert.equal(exitTavern(world), true);
  assert.equal(world.locationMode, 'town');

  // Enter a Temple and pray inside
  const temple = world.town.buildings.find((b) => b.shopKind === 'temple');
  if (temple) {
    assert.equal(enterBuildingInterior(world, temple.id), true);
    assert.equal(world.tavern?.interiorKind, 'temple');
    world.player.hp = 10;
    assert.equal(prayAtTemple(world, temple.id), true, 'Praying inside walkable 3D temple must succeed');
    assert.equal(world.player.hp, world.player.maxHp);
    assert.equal(exitTavern(world), true);
  }

  // Enter a residential cottage / house
  const house = world.town.buildings.find((b) => b.shopKind === null && b.kind !== 'castle');
  assert.ok(house, 'Starting city must have at least one walkable residential cottage');
  assert.equal(enterBuildingInterior(world, house.id), true);
  assert.equal(world.tavern?.interiorKind, 'house');
  assert.ok(world.tavern!.patrons.length >= 1, 'Walkable cottage must contain residents');
  assert.equal(exitTavern(world), true);
});

test('Rare roaming cats and dogs appear sparingly across towns, patrol streets cleanly, and can be petted for RP flavor', () => {
  const seed = 314159;
  const settlements = getSettlementsInBounds(seed, -260, 260, -260, 260).slice(0, 30);
  assert.ok(settlements.length >= 20);

  let zeroAnimalTowns = 0;
  let populatedAnimalTowns = 0;
  let foundCat = false;
  let foundDog = false;

  for (const s of settlements) {
    const town = generateTownLayout(seed, s, 1);
    assert.ok(town.animals.length <= 2, `Animals must be rare (<= 2 per town), got ${town.animals.length} in ${s.name}`);
    if (town.animals.length === 0) zeroAnimalTowns++;
    else populatedAnimalTowns++;

    for (const a of town.animals) {
      if (a.species === 'cat') foundCat = true;
      if (a.species === 'dog') foundDog = true;
      assert.ok(a.name.length >= 3);
      assert.ok(a.coatLabel.length >= 3);
      assert.ok(a.waypoints.length >= 2);
    }
  }

  assert.ok(zeroAnimalTowns >= 3, `Expected some towns to have 0 animals so sightings feel rare, got ${zeroAnimalTowns}`);
  assert.ok(populatedAnimalTowns >= 5, `Expected some towns to spawn 1-2 rare animals, got ${populatedAnimalTowns}`);
  assert.ok(foundCat && foundDog, `Expected both cats (${foundCat}) and dogs (${foundDog}) across realm`);

  // Verify petting heals HP, marks animal petted, and logs to Hero Chronicle
  const world = createWorld(seed);
  if (world.town.animals.length === 0) {
    // Guarantee an animal for the petting state check
    world.town.animals.push({
      id: 'animal-test-cat',
      species: 'cat',
      name: 'Bramble',
      coatLabel: 'Ginger Tabby',
      variant: 0,
      x: world.player.x + 1.2,
      y: world.player.y,
      z: world.player.z,
      vx: 0,
      vz: 0,
      facingYaw: 0,
      walkSpeed: 1.5,
      waypoints: [{ x: world.player.x + 1.2, z: world.player.z }, { x: world.player.x + 3.2, z: world.player.z }],
      waypointIdx: 0,
      waitTimer: 0,
      animPhase: 0,
      petted: false,
      reaction: 'Bramble arches its back and rumbles with a loud purr.',
    });
  }
  const animal = world.town.animals[0];
  world.player.hp = Math.max(1, world.player.maxHp - 10);
  const hpBefore = world.player.hp;
  const evs: ReturnType<typeof stepSimulation> = [];
  const res = petTownAnimal(world, animal.id, evs);
  assert.ok(typeof res === 'string' && res.includes(animal.name));
  assert.equal(animal.petted, true);
  assert.ok(world.player.hp > hpBefore, 'Petting a town animal should restore a small amount of HP');
  assert.equal(world.rp.petsBefriended, 1);
  assert.ok(evs.some((e) => e.type === 'animalPetted'));
  assert.ok(world.rp.chronicle.some((entry) => entry.includes(animal.name)));
});

test('Roleplay actions update Hero Renown, Epithet, Gold, and Hero Chronicle', () => {
  const world = createWorld(55123);
  world.gold = 200;
  assert.ok(world.town.lore.motto.length >= 6);
  assert.ok(world.town.lore.notices.length >= 2);
  assert.ok(world.rp.chronicle.length >= 1);

  const npc = world.town.npcs[0];
  const r1 = performRpAction(world, 'swearOath', npc.name);
  assert.ok(r1.length > 10);
  assert.equal(world.rp.oathsSworn, 1);

  const goldBeforeRound = world.gold;
  const r2 = performRpAction(world, 'buyRound', 'the tavern patrons');
  assert.ok(r2.length > 10);
  assert.equal(world.gold, goldBeforeRound - 10);
  assert.equal(world.rp.roundsBought, 1);

  const r3 = performRpAction(world, 'weepTogether', npc.name);
  assert.ok(r3.length > 10);
  assert.equal(world.rp.tearsShared, 1);

  const r4 = performRpAction(world, 'wellWish', world.currentSettlement.name);
  assert.ok(r4.length > 10);
  assert.ok(world.rp.renown >= 11);
  assert.notEqual(world.rp.epithet, 'Nameless Wayfarer', 'High renown should evolve the Hero RP epithet');
  assert.ok(world.rp.chronicle.length >= 5);
});

test('New runs randomly generate distinct female and male hero names and genders', () => {
  const names = new Set<string>();
  const genders = new Set<'female' | 'male'>();
  for (let i = 1; i <= 24; i++) {
    const world = createWorld(10000 + i * 7919);
    assert.ok(world.rp.heroName.includes(' '), `Hero name "${world.rp.heroName}" should have first and surname`);
    names.add(world.rp.heroName);
    genders.add(world.rp.heroGender);
    assert.ok(
      world.rp.chronicle[0].includes(world.rp.heroName),
      'Opening chronicle line should include the generated hero name',
    );
  }
  assert.equal(genders.has('female'), true, 'Expected randomly generated female heroes across seeds');
  assert.equal(genders.has('male'), true, 'Expected randomly generated male heroes across seeds');
  assert.ok(names.size >= 18, `Expected highly varied hero names, got ${names.size}`);
});

test('Each regular town temple is dedicated to a single patron god varying across settlements', () => {
  const seed = 88213;
  const settlements = getSettlementsInBounds(seed, -220, 220, -220, 220).slice(0, 25);
  const seenGods = new Set<string>();
  for (const s of settlements) {
    const town = generateTownLayout(seed, s, 2);
    const temples = town.buildings.filter((b) => b.shopKind === 'temple');
    assert.equal(temples.length, 1, `Regular settlement ${s.name} should have 1 dedicated temple`);
    assert.ok(temples[0].templeGodId, `Temple in ${s.name} must be dedicated to a specific god`);
    seenGods.add(temples[0].templeGodId!);
  }
  assert.ok(
    seenGods.size >= 4,
    `Expected varied single-god temples across towns, got ${[...seenGods].join(', ')}`,
  );
});

test('Weird road-encounter Ecumenical Temple City spawns temples for all 5 gods and resumes to destination', () => {
  const world = createWorld(51729);
  const dest =
    getSettlementsInBounds(51729, -120, 120, -120, 120).find(
      (s) => s.id !== world.currentSettlement.id,
    ) ?? world.currentSettlement;

  const entered = enterEcumenicalTempleCity(world, dest, []);
  assert.equal(entered, true);
  assert.equal(world.isEcumenicalEncounter, true);
  assert.equal(world.town.isEcumenicalCity, true);
  assert.equal(world.pendingDestination?.id, dest.id);

  const temples = world.town.buildings.filter((b) => b.shopKind === 'temple');
  assert.ok(temples.length >= 4 && temples.length <= 5, `Expected capped 4-5 temples in Ecumenical City, got ${temples.length}`);
  const coveredGods = new Set(temples.map((t) => t.templeGodId).filter(Boolean));
  assert.equal(coveredGods.size, temples.length, 'Each Ecumenical City temple must serve a distinct god');

  const continued = continueFromEcumenicalCity(world, []);
  assert.equal(continued, true);
  assert.equal(world.isEcumenicalEncounter, false);
  assert.equal(world.currentSettlement.id, dest.id);
});

test('Procedural dungeons spawn single-god altars and occasional 5-altar Ecumenical Temple Vaults', () => {
  let singleShrineCount = 0;
  let multiVaultCount = 0;
  for (let i = 0; i < 40; i++) {
    const d = generateDungeon(70000 + i * 131, 1);
    if (d.altars.length === 1) singleShrineCount++;
    if (d.altars.length >= 5) {
      multiVaultCount++;
      const gods = new Set(d.altars.map((a) => a.godId));
      assert.equal(gods.size, d.altars.length, 'Ecumenical dungeon temple sanctuary should contain distinct god shrines');
    }
  }
  assert.ok(singleShrineCount >= 10, `Expected single-god shrines in dungeons, got ${singleShrineCount}`);
  assert.ok(multiVaultCount >= 2, `Expected occasional multi-altar Ecumenical Temple Sanctuaries, got ${multiVaultCount}`);
});

test('Paid travel options balance cost vs ambush risk, with free foot travel and safe coach/barge options', () => {
  const seed = 1996;
  const world = createWorld(seed);
  const home = world.currentSettlement;
  const dest = getSettlementsInBounds(seed, -240, 240, -240, 240).find(
    (s) => s.id !== home.id && Math.hypot(s.wx - home.wx, s.wz - home.wz) > 40,
  )!;
  assert.ok(dest);

  const opts = computeTravelOptions(home, dest);
  assert.equal(opts.length, 4);
  const foot = opts.find((o) => o.mode === 'foot')!;
  const caravan = opts.find((o) => o.mode === 'caravan')!;
  const coach = opts.find((o) => o.mode === 'coach')!;
  const barge = opts.find((o) => o.mode === 'barge')!;

  assert.equal(foot.cost, 0, 'Foot travel must always be 0G so broke players are never stranded');
  assert.ok(caravan.cost > 0 && coach.cost > caravan.cost && barge.cost > 0);
  assert.ok(coach.ambushChance < foot.ambushChance, 'Armed Stagecoach must be safer than walking');

  // Cannot take paid coach without sufficient gold
  world.gold = 0;
  assert.equal(travelToSettlement(world, dest, [], { mode: 'coach', skipAmbush: true }), false);

  // With enough gold, coach deducts fare and arrives cleanly
  world.gold = coach.cost + 50;
  const ok = travelToSettlement(world, dest, [], { mode: 'coach', skipAmbush: true });
  assert.equal(ok, true);
  assert.equal(world.gold, 50);
  assert.equal(world.currentSettlement.id, dest.id);
});

test('Non-combat town-to-town errands vary across themes, never say parcel, and turn in directly to the exact destination NPC', () => {
  const seed = 77421;
  const world = createWorld(seed);
  const errandNpc = world.town.npcs.find((n) => n.quest && n.quest.isNonCombat);
  assert.ok(errandNpc, 'Starting city must offer at least one non-combat town-to-town errand');

  const q = acceptNpcQuest(world, errandNpc.id)!;
  assert.equal(q.isNonCombat, true);
  assert.ok(q.targetSettlementId && q.targetSettlementName);
  assert.ok(q.recipientNpcId && q.recipientName, 'Errand must bind to a real destination NPC');
  assert.equal(/parcel/i.test(q.title), false, `Title must not say parcel: ${q.title}`);
  assert.equal(/parcel/i.test(q.summary), false, `Summary must not say parcel: ${q.summary}`);

  // Verify thematic variety across multiple seeds: both named item deliveries AND social/dialogue errands
  const themes = new Set<string>();
  for (let s = 1001; s <= 1040; s++) {
    const w = createWorld(s);
    for (const n of w.town.npcs) {
      if (n.quest?.isNonCombat) {
        assert.equal(/parcel/i.test(n.quest.title), false);
        assert.equal(/parcel/i.test(n.quest.summary), false);
        assert.equal(
          !n.quest.steps || n.quest.steps.length <= 1,
          true,
          `Town errand must be single-step (got ${n.quest.steps?.length} steps on "${n.quest.title}")`,
        );
        if (n.quest.nonCombatTheme) themes.add(n.quest.nonCombatTheme);
      }
    }
  }
  assert.ok(themes.has('deliverItem'), 'Must generate named item delivery errands');
  assert.ok(
    themes.has('deliverMessage') || themes.has('speakToContact') || themes.has('collectOath'),
    'Must generate non-delivery dialogue/warning/confession errands',
  );
  assert.ok(themes.size >= 3, `Expected >= 3 distinct non-combat errand themes, got ${themes.size}`);

  // Travel peacefully to target settlement and verify exact recipient NPC exists there
  const target = getSettlementsInBounds(seed, -360, 360, -360, 360).find((s) => s.id === q.targetSettlementId)!;
  assert.ok(target, `Expected target settlement ${q.targetSettlementName} to exist on continent`);

  world.gold = 500;
  const goldBefore = world.gold;
  const xpBefore = world.player.stats.xp;
  travelToSettlement(world, target, [], { mode: 'coach', skipAmbush: true });

  const exactRecipient = world.town.npcs.find((n) => n.id === q.recipientNpcId);
  assert.ok(exactRecipient, `Destination town must contain exact recipient NPC ${q.recipientNpcId}`);
  assert.equal(exactRecipient.name, q.recipientName, 'Recipient NPC name must match quest contract exactly');
  assert.ok(world.whisperText.includes(exactRecipient.name.toUpperCase()), 'Arrival whisper must name recipient to find');

  // Turning in to a DIFFERENT NPC does not complete this recipient's errand
  const wrongNpc = world.town.npcs.find((n) => n.id !== exactRecipient.id)!;
  assert.equal(completeNonCombatQuestsForNpc(world, wrongNpc.id, []).length, 0);

  // Turning in directly to the exact recipient completes it cleanly with zero combat!
  const evs: ReturnType<typeof stepSimulation> = [];
  const done = completeNonCombatQuestsForNpc(world, exactRecipient.id, evs);
  assert.equal(done.length, 1, 'Recipient NPC must complete the errand cleanly');
  assert.equal(world.stats.questsCompleted >= 1, true, 'Errand completion should increment completed quests');
  assert.equal(world.stats.enemiesSlain, 0, 'Pacifist errand completion must require zero kills');
  assert.ok(world.player.stats.xp > xpBefore || world.player.stats.xl > 1, 'Errand must award XP');
  assert.ok(world.gold > goldBefore - 200, 'Errand must pay gold reward');
  assert.equal(completeCourierQuestsInCurrentTown(world, []), 0, 'Already completed errand must not double-complete');
});

test('Tavern Food Menu heals, cleanses debuffs, applies wellFed/steadyNerves buffs, and town shops never sell ultra loot', () => {
  const world = createWorld(1996);
  world.gold = 300;
  const tavern = world.town.buildings.find((b) => b.shopKind === 'tavern')!;
  assert.ok(tavern && TAVERN_FOOD_MENU.length >= 5);

  world.player.hp = 20;
  const dish = TAVERN_FOOD_MENU.find((d) => d.buffId === 'wellFed') ?? TAVERN_FOOD_MENU[0];
  const evs: ReturnType<typeof stepSimulation> = [];
  const eaten = buyTavernFood(world, tavern.id, dish.id, evs);
  assert.equal(eaten, true);
  assert.ok(world.player.hp > 20);
  assert.ok(evs.some((e) => e.type === 'tavernFood'));
  if (dish.buffId) {
    assert.ok(world.player.statuses.some((s) => s.id === dish.buffId));
  }

  // Verify NO town shop sells gated ultra Dragon/Demonic gear
  for (const b of world.town.buildings) {
    for (const s of b.stock) {
      assert.equal(
        isUltraLootItem(s.itemId),
        false,
        `Town shop ${b.label} must never sell ultra gear (${s.itemId})`,
      );
    }
  }
});

test('Randomized opening letters produce ominous dispatches across seeds and continent spans >= 8 biomes + >= 7 town archetypes', () => {
  const letterIds = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const letter = generateOpeningLetter(1000 + i * 7919, `Wanderer ${i}`, 'Port Ash');
    assert.ok(letter.paragraphs.length >= 2);
    assert.ok(letter.sender.length >= 4);
    letterIds.add(letter.id);
  }
  assert.ok(letterIds.size >= 6, `Expected rich opening letter variety, got ${letterIds.size}`);

  const seed = 424242;
  const settlements = getSettlementsInBounds(seed, -360, 360, -360, 360).slice(0, 40);
  const archetypes = new Set<string>();
  for (const s of settlements) {
    archetypes.add(generateTownLayout(seed, s, 2).archetype);
  }
  assert.ok(archetypes.size >= 7, `Expected >= 7 distinct town archetypes out of 9, got ${archetypes.size}`);

  const landBiomes = new Set<string>();
  for (let wz = -420; wz <= 420; wz += 24) {
    for (let wx = -420; wx <= 420; wx += 24) {
      landBiomes.add(sampleContinentBiome(seed, wx, wz));
    }
  }
  assert.ok(landBiomes.size >= 8, `Expected >= 8 continent biomes, got ${[...landBiomes].join(', ')}`);
});

test('When present, Castles sit front-and-center facing the plaza with Sovereign Rulers and Court Jesters', () => {
  const world = createWorld(1996, undefined, { forceCastle: true });
  assert.equal(world.town.hasCastle, true);

  const castle = world.town.buildings.find((b) => b.kind === 'castle');
  assert.ok(castle, 'Forced castle settlement must generate a Castle Keep building');

  // Castle must sit front-and-center crowning the north plaza facing South
  assert.equal(castle.doorDir, 'S', 'Grand Castle Entrance must face South onto the central plaza');
  assert.ok(
    Math.abs(castle.x - world.town.plazaCenter.x) <= world.town.tileSize * 1.5,
    `Castle must be centered horizontally near plaza (${castle.x.toFixed(1)} vs ${world.town.plazaCenter.x.toFixed(1)})`,
  );
  assert.ok(
    castle.z < world.town.plazaCenter.z,
    `Castle must crown the north side of the plaza (${castle.z.toFixed(1)} < ${world.town.plazaCenter.z.toFixed(1)})`,
  );
  assert.ok(
    world.town.playerSpawn.z > castle.doorZ,
    'Player spawn must stand south of the Castle Keep looking toward the grand entrance',
  );

  assert.equal(enterBuildingInterior(world, castle.id), true, 'Player must be able to enter the Castle Keep');
  assert.equal(world.locationMode, 'tavern');
  assert.equal(world.tavern?.interiorKind, 'castle');

  const ruler = world.tavern!.patrons.find((p) => p.role === 'ruler');
  const jester = world.tavern!.patrons.find((p) => p.role === 'jester');
  assert.ok(ruler, 'Castle Throne Room must contain a Sovereign Ruler');
  assert.ok(jester, 'Castle Court must contain a Court Jester');
  assert.ok(jester.chatter.length >= 6 && jester.line.length >= 6, 'Court Jester must have court jests');
  assert.ok(ruler.quest !== null, 'Sovereign Ruler must offer a Royal Decree quest');

  // Accept Royal Decree quest, mark readyToTurnIn, and turn it in to the Ruler
  const accepted = acceptCastleRulerQuest(world, ruler.id, []);
  assert.ok(accepted, 'Accepting Sovereign Ruler quest must succeed');
  assert.equal(world.activeQuests.some((q) => q.id === accepted.id), true);

  accepted.status = 'readyToTurnIn';
  const goldBefore = world.gold;
  const turnedIn = turnInCastleRulerQuest(world, ruler.id, []);
  assert.equal(turnedIn, true, 'Turning in Royal Decree to Sovereign Ruler must succeed');
  assert.ok(world.gold >= goldBefore + accepted.rewardGold, 'Royal Decree turn-in must award gold');
  assert.equal(world.stats.questsCompleted, 1);
});

test('Continent is named MINRAUDIA and castles are rare (never in hamlets, rare in towns, occasional in cities, always in capitals)', () => {
  assert.equal(CONTINENT_NAME, 'MINRAUDIA');

  const settlements = getSettlementsInBounds(424242, -520, 520, -520, 520);
  const hamlets = settlements.filter((s) => s.size === 'hamlet');
  const towns = settlements.filter((s) => s.size === 'town');
  const cities = settlements.filter((s) => s.size === 'city');

  assert.ok(hamlets.length >= 10 && towns.length >= 10 && cities.length >= 10);

  for (const h of hamlets) {
    assert.equal(settlementHasCastle(h), false, `Hamlet ${h.name} must never have a castle`);
  }

  const townCastles = towns.filter((t) => settlementHasCastle(t)).length;
  const cityCastles = cities.filter((c) => settlementHasCastle(c)).length;
  assert.ok(
    townCastles < towns.length * 0.4,
    `Small towns should rarely have castles (${townCastles}/${towns.length})`,
  );
  assert.ok(
    cityCastles > 0 && cityCastles < cities.length,
    `Cities should have a mix of castle and non-castle layouts (${cityCastles}/${cities.length})`,
  );

  // Capitals always have castles
  const mockCapital = { ...cities[0], size: 'capital' as const };
  assert.equal(settlementHasCastle(mockCapital), true, 'Capitals must always feature a Castle Keep');
});

test('Homes, castles, taverns, and shops generate varied interior layouts, wall themes, and collision bounds', () => {
  const seed = 1996;
  const home = getStartingSettlement(seed);
  const castleTown = generateTownLayout(seed, home, 1, [], new Set(), 0, { forceCastle: true });

  // 1. Multiple distinct Home interior variants across seeds/buildings
  const houseStyles = new Set<string>();
  const houseThemes = new Set<string>();
  const sampleHouse = castleTown.buildings.find((b) => b.shopKind === null && b.kind !== 'castle')!;
  assert.ok(sampleHouse);
  for (let i = 0; i < 20; i++) {
    const fakeHouse = { ...sampleHouse, id: `house-${i}`, label: `Cottage ${i}` };
    const layout = generateTavernLayout(fakeHouse, home, seed, 1);
    assert.equal(layout.interiorKind, 'house');
    houseStyles.add(layout.interiorStyleName ?? 'default');
    houseThemes.add(layout.wallTheme ?? 'wood');
    const clamped = resolveTavernCollisions(layout, 50, 50, 0.45);
    assert.ok(Math.abs(clamped.x) < layout.halfW && Math.abs(clamped.z) < layout.halfD);
  }
  assert.ok(houseStyles.size >= 3, `Expected >= 3 distinct house interior layouts, got ${[...houseStyles].join(', ')}`);

  // 2. Multiple distinct Castle Throne Hall variants across seeds
  const castleStyles = new Set<string>();
  const castleThemes = new Set<string>();
  const castleBld = castleTown.buildings.find((b) => b.kind === 'castle')!;
  assert.ok(castleBld);
  for (let i = 0; i < 16; i++) {
    const fakeCastle = { ...castleBld, id: `castle-${i}`, label: `Keep ${i}` };
    const layout = generateTavernLayout(fakeCastle, home, seed, 1);
    assert.equal(layout.interiorKind, 'castle');
    castleStyles.add(layout.interiorStyleName ?? 'default');
    castleThemes.add(layout.wallTheme ?? 'stone');
    assert.ok(layout.patrons.some((p) => p.role === 'ruler'), `Castle variant ${layout.interiorStyleName} needs a Ruler`);
    assert.ok(layout.patrons.some((p) => p.role === 'jester'), `Castle variant ${layout.interiorStyleName} needs a Jester`);
  }
  assert.ok(castleStyles.size >= 3, `Expected >= 3 distinct castle throne room variants, got ${[...castleStyles].join(', ')}`);
  assert.ok(castleThemes.size >= 2, `Expected >= 2 distinct castle wall themes, got ${[...castleThemes].join(', ')}`);

  // 3. Multiple distinct Tavern variants
  const tavernStyles = new Set<string>();
  const tavernBld = castleTown.buildings.find((b) => b.shopKind === 'tavern')!;
  for (let i = 0; i < 16; i++) {
    const fakeTavern = { ...tavernBld, id: `tavern-${i}`, label: `Inn ${i}` };
    const layout = generateTavernLayout(fakeTavern, home, seed, 1);
    tavernStyles.add(layout.interiorStyleName ?? 'default');
  }
  assert.ok(tavernStyles.size >= 3, `Expected >= 3 distinct tavern variants, got ${[...tavernStyles].join(', ')}`);
});

test('Daggerfall day/night curfews lock homes, shops, and castles at night while taverns and temples remain open 24h', () => {
  const world = createWorld(1996, 'fighter', { forceCastle: true });

  const tavern = world.town.buildings.find((b) => b.shopKind === 'tavern')!;
  const temple = world.town.buildings.find((b) => b.shopKind === 'temple');
  const shop = world.town.buildings.find(
    (b) => b.shopKind === 'armoury' || b.shopKind === 'alchemist' || b.shopKind === 'general' || b.shopKind === 'arcane',
  )!;
  const home = world.town.buildings.find((b) => b.shopKind === null && b.kind !== 'castle')!;
  const castle = world.town.buildings.find((b) => b.kind === 'castle')!;

  assert.ok(tavern && shop && home && castle);

  // Daytime (11:00): everything is open
  world.worldHour = 11.0;
  assert.equal(isNightHour(world.worldHour), false);
  assert.equal(isBuildingOpenAtHour(home, world.worldHour), true);
  assert.equal(isBuildingOpenAtHour(shop, world.worldHour), true);
  assert.equal(isBuildingOpenAtHour(castle, world.worldHour), true);
  assert.equal(isBuildingOpenAtHour(tavern, world.worldHour), true);
  assert.equal(getBuildingClosedReason(home, world.worldHour), null);

  // Nighttime (23:00): homes, shops, and castles are LOCKED; taverns & temples remain open 24h!
  world.worldHour = 23.0;
  assert.equal(isNightHour(world.worldHour), true);
  assert.equal(isBuildingOpenAtHour(home, 23.0), false);
  assert.equal(isBuildingOpenAtHour(shop, 23.0), false);
  assert.equal(isBuildingOpenAtHour(castle, 23.0), false);
  assert.equal(isBuildingOpenAtHour(tavern, 23.0), true);
  if (temple) assert.equal(isBuildingOpenAtHour(temple, 23.0), true);
  assert.ok(getBuildingClosedReason(home, 23.0)?.includes('LOCKED'));

  // Attempting to enter a home or shop at 23:00 is blocked and keeps player in town
  assert.equal(enterBuildingInterior(world, home.id), false);
  assert.equal(world.locationMode, 'town');
  assert.ok(world.feedText.includes('LOCKED'));

  assert.equal(enterBuildingInterior(world, shop.id), false);
  assert.equal(world.locationMode, 'town');

  // Entering the tavern at 23:00 SUCCEEDS so player can rest until morning!
  assert.equal(enterTavern(world, tavern.id), true);
  assert.equal(world.locationMode, 'tavern');
  assert.equal(exitTavern(world), true);
});

test('Resting at a tavern at night advances time cleanly to morning (07:00), restores HP and Wizardry spell circles', () => {
  const world = createWorld(1996);
  world.gold = 200;
  const tavern = world.town.buildings.find((b) => b.shopKind === 'tavern')!;
  assert.ok(tavern);

  // Case 1: Resting late at night (23:15 on Day 1) wakes up on Day 2 at 07:00
  world.worldDay = 1;
  world.worldHour = 23.25;
  world.player.hp = 12;
  world.player.spellSlots[1] = 0;
  assert.equal(enterTavern(world, tavern.id), true);
  assert.equal(restAtTavern(world, tavern.id, false), true);
  assert.equal(world.worldDay, 2);
  assert.equal(world.worldHour, MORNING_WAKE_HOUR);
  assert.equal(formatWorldClock(world.worldHour), '07:00');
  assert.equal(world.player.hp, world.player.maxHp);
  assert.equal(world.player.spellSlots[1], world.player.maxSpellSlots[1]);

  // Case 2: Resting after midnight (02:30 on Day 2) wakes up at 07:00 same morning (Day 2)
  world.worldHour = 2.5;
  assert.equal(restAtTavern(world, tavern.id, false), true);
  assert.equal(world.worldDay, 2);
  assert.equal(world.worldHour, MORNING_WAKE_HOUR);
});

test('Fewer villagers roam town streets at night and world clock ticks smoothly across midnight', () => {
  const world = createWorld(1996);
  const totalCitizens = world.town.citizens.length;
  assert.ok(totalCitizens >= 8);

  const dayOut = world.town.citizens.filter((_c, idx) => isCitizenOutAtHour(idx, 12.0)).length;
  const nightOut = world.town.citizens.filter((_c, idx) => isCitizenOutAtHour(idx, 23.0)).length;
  assert.equal(dayOut, totalCitizens, 'All citizens should be out during daytime');
  assert.ok(
    nightOut < totalCitizens * 0.4,
    `Expected strictly fewer citizens at night (< 40%), got ${nightOut}/${totalCitizens}`,
  );

  const dayNpcs = world.town.npcs.filter((n) =>
    isNpcOutAtHour(n, 12.0, world.activeQuests, world.currentSettlement.id),
  ).length;
  const nightNpcs = world.town.npcs.filter((n) =>
    isNpcOutAtHour(n, 23.0, world.activeQuests, world.currentSettlement.id),
  ).length;
  assert.equal(dayNpcs, world.town.npcs.length);
  assert.ok(nightNpcs < dayNpcs, `Expected fewer town NPCs out at night (${nightNpcs}) than day (${dayNpcs})`);

  // Daylight curve reflects bright day vs dark night
  const noon = computeTownDaylightFactors(12.0);
  const midnight = computeTownDaylightFactors(23.5);
  assert.equal(noon.daylight, 1);
  assert.equal(midnight.nightFactor, 1);

  // World clock advances in stepSimulation and rolls over midnight -> next day
  world.worldDay = 1;
  world.worldHour = 23.99;
  const idleInput = {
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
  for (let i = 0; i < 20; i++) {
    stepSimulation(world, idleInput, 0.05);
  }
  assert.equal(world.worldDay, 2, 'Crossing 24:00 must increment worldDay');
  assert.ok(world.worldHour >= 0 && world.worldHour < 1.0, `Expected wrapped early morning hour, got ${world.worldHour}`);
});

test('Specialized Magic Shops vary across Pyromancy, Cryomancy, Hex & Necro, and Conjuration with school-specific tomes', () => {
  const seed = 91919;
  const settlements = getSettlementsInBounds(seed, -260, 260, -260, 260).slice(0, 24);
  const specialties = new Set<string>();
  let citiesChecked = 0;

  for (const s of settlements) {
    const town = generateTownLayout(seed, s, 2);
    const magicShops = town.buildings.filter((b) => b.shopKind === 'arcane');
    assert.ok(magicShops.length >= 1, `Settlement ${s.name} must have at least 1 specialized magic shop`);
    if (s.size === 'city' || s.size === 'capital') {
      citiesChecked++;
      assert.ok(
        magicShops.length >= 2,
        `City ${s.name} should host 2 distinct specialized magic shops, got ${magicShops.length}`,
      );
      const specsInCity = new Set(magicShops.map((b) => b.magicSpecialty).filter(Boolean));
      assert.ok(specsInCity.size >= 2, `City ${s.name} magic shops must have distinct specialties`);
    }
    for (const ms of magicShops) {
      assert.ok(ms.magicSpecialty, `Magic shop ${ms.label} must declare magicSpecialty`);
      specialties.add(ms.magicSpecialty!);
      assert.ok(ms.stock.length >= 4, `Magic shop ${ms.label} must stock curated tomes/staves`);
    }
  }

  assert.ok(citiesChecked >= 2);
  assert.equal(
    specialties.size,
    4,
    `Expected all 4 magic shop specialties across Minraudia, got ${[...specialties].join(', ')}`,
  );
});

test('Cities & capitals spawn Pawn Shops that buy unequipped loot (blocking equipped slots), while town sizes vary widely and settlements always use daytime skyboxes', () => {
  const world = createWorld(1996, 'fighter');
  // Starting settlement is a city, so it must host a Pawn Shop!
  const pawn = world.town.buildings.find((b) => b.shopKind === 'pawn');
  assert.ok(pawn, 'Starting city must host a Pawn Shop');

  // Cannot pawn equipped weapon (last copy), while pawning worn armour cleanly unequips it
  assert.equal(
    sellToTownBuilding(world, pawn.id, world.player.equipment.weaponId),
    false,
    'Pawn shop must refuse currently equipped last weapon',
  );
  world.player.inventory.push({ itemId: 'chainMail', quantity: 1 });
  world.player.equipment.bodyId = 'chainMail';
  assert.equal(sellToTownBuilding(world, pawn.id, 'chainMail'), true);
  assert.equal(world.player.equipment.bodyId, null, 'Pawning worn armour must cleanly unequip its slot');

  // Unequipped item CAN be pawned at Pawn Shop for gold!
  world.player.inventory.push({ itemId: 'leatherArmour', quantity: 1 });
  const goldBefore = world.gold;
  assert.equal(sellToTownBuilding(world, pawn.id, 'leatherArmour'), true, 'Pawn shop must buy unequipped salvage');
  assert.ok(world.gold > goldBefore, 'Pawning unequipped loot must pay gold');

  // Check settlement sizes vary strongly (22 vs 28 vs 36 vs 44) and EVERY settlement uses a daytime skybox
  const settlements = getSettlementsInBounds(424242, -360, 360, -360, 360).slice(0, 40);
  const gridSizes = new Set<number>();
  for (const s of settlements) {
    assert.ok(
      DAY_SKYBOX_THEMES.includes(s.skyboxTheme),
      `Settlement ${s.name} must use a daytime skybox, got ${s.skyboxTheme}`,
    );
    const nightSky = getPairedNightSkybox(s.skyboxTheme);
    assert.ok(
      NIGHT_SKYBOX_THEMES.includes(nightSky),
      `Paired night skybox for ${s.skyboxTheme} must be a true night skybox, got ${nightSky}`,
    );
    const town = generateTownLayout(424242, s, 1);
    gridSizes.add(town.gridSize);
  }
  assert.ok(gridSizes.size >= 3, `Expected strongly varied town grid sizes (22/28/36/44), got ${[...gridSizes].join(', ')}`);
});

test('Homes lock strictly at night curfew (19:00–08:00), inns are named Inn (not Tavern), and shelf items sit flush on wooden planks with zero floating', () => {
  const world = createWorld(1996, 'fighter');
  // 1. Homes lock strictly at 19:00 through 07:59 just like shops
  const home = world.town.buildings.find((b) => b.kind === 'house');
  assert.ok(home, 'Starting town must have private homes');
  assert.equal(isBuildingOpenAtHour(home!, 10.5), true, 'Home must be open at 10:30');
  assert.equal(isBuildingOpenAtHour(home!, 19.2), false, 'Home must lock at 19:12 evening curfew');
  assert.equal(isBuildingOpenAtHour(home!, 22.5), false, 'Home must stay locked at 22:30 night');
  assert.equal(isBuildingOpenAtHour(home!, 3.0), false, 'Home must stay locked at 03:00 night');
  assert.ok(
    (getBuildingClosedReason(home!, 22.0) ?? '').includes('LOCKED AT NIGHT'),
    'Locked home must report night lock reason',
  );

  // 2. Inns are named "Inn" rather than "Tavern"
  const inn = world.town.buildings.find((b) => b.shopKind === 'tavern');
  assert.ok(inn, 'Town must have an Inn');
  assert.equal(buildShopSignText(inn!.shopKind), 'INN', 'Inn signboard must read INN, never TAVERN');
  assert.ok(
    world.currentSettlement.tavernName.endsWith('Inn'),
    `Settlement inn name must end with "Inn", got "${world.currentSettlement.tavernName}"`,
  );

  // 3. Alchemist & Arcane shop shelves place every bottle/curio strictly inside shelf footprint & flush on wooden planks
  const alchemyShop =
    world.town.buildings.find((b) => b.shopKind === 'alchemist') ??
    world.town.buildings.find((b) => b.shopKind === 'arcane')!;
  assert.ok(alchemyShop, 'Town must have an Alchemist or Magic shop');
  const layout = generateTavernLayout(alchemyShop, world.currentSettlement, 1996);
  const shelves = layout.obstacles.filter((ob) => ob.kind === 'shelf');
  assert.ok(shelves.length >= 2, 'Alchemist/Magic shop must have shelves');
  for (const shelf of shelves) {
    const placed = computeShelfItemPlacements(shelf);
    assert.ok(placed.items.length >= 9, `Shelf ${shelf.id} should display items across all 3 planks`);
    for (const p of placed.items) {
      assert.ok(
        Math.abs(p.x - shelf.x) <= placed.sw * 0.5 + 1e-6,
        `Shelf item X=${p.x.toFixed(2)} escaped shelf ${shelf.id} width`,
      );
      assert.ok(
        Math.abs(p.z - shelf.z) <= placed.sd * 0.5 + 1e-6,
        `Shelf item Z=${p.z.toFixed(2)} escaped shelf ${shelf.id} depth`,
      );
      const bottomY = p.y - p.height * 0.5;
      assert.ok(
        Math.abs(bottomY - p.plankTopY) < 1e-6,
        `Shelf item bottomY=${bottomY} must rest flush on plankTopY=${p.plankTopY}`,
      );
    }
  }
});

test('Town wells, carts, barrels, benches, signposts, centerpieces, streetlamps, and trees are solid and cannot be walked through', () => {
  const playerRadius = 0.42;
  let checkedWell = 0;
  let checkedOtherDecor = 0;
  let checkedLanterns = 0;
  let checkedTrees = 0;

  const settlements = getSettlementsInBounds(1996, -300, 300, -300, 300).slice(0, 12);
  for (const s of settlements) {
    const town = generateTownLayout(1996, s, 1);
    const proxy = townAsCollisionLayout(town);

    for (const dp of town.decorProps ?? []) {
      const r = getTownDecorColliderRadius(dp.kind, dp.scale);
      if (Math.hypot(dp.x - town.playerSpawn.x, dp.z - town.playerSpawn.z) < r + 0.85) continue;
      const res = resolveDungeonCollisions(proxy, dp.x + 0.05, dp.z, 0, playerRadius);
      assert.ok(
        Math.hypot(res.x - dp.x, res.z - dp.z) >= playerRadius + r - 0.02,
        `Town ${dp.kind} in ${s.name} must not be walk-through`,
      );
      if (dp.kind === 'well') checkedWell++;
      else checkedOtherDecor++;
    }

    for (const l of town.lanterns.slice(0, 6)) {
      if (Math.hypot(l.x - town.playerSpawn.x, l.z - town.playerSpawn.z) < 0.24 + 0.85) continue;
      const res = resolveDungeonCollisions(proxy, l.x + 0.03, l.z, 0, playerRadius);
      assert.ok(
        Math.hypot(res.x - l.x, res.z - l.z) >= playerRadius + 0.24 - 0.02,
        'Town streetlamp post must not be walk-through',
      );
      checkedLanterns++;
    }

    for (const t of town.trees.slice(0, 6)) {
      const r = 0.42 * t.scale;
      if (Math.hypot(t.x - town.playerSpawn.x, t.z - town.playerSpawn.z) < r + 0.85) continue;
      const res = resolveDungeonCollisions(proxy, t.x + 0.04, t.z, 0, playerRadius);
      assert.ok(
        Math.hypot(res.x - t.x, res.z - t.z) >= playerRadius + r - 0.02,
        'Town tree trunk must not be walk-through',
      );
      checkedTrees++;
    }

    const hasCastle = town.buildings.some((b) => b.kind === 'castle');
    if (
      !hasCastle &&
      (town.centerpiece === 'fountain' || town.centerpiece === 'obelisk' || town.centerpiece === 'sakuraTree')
    ) {
      const pc = town.plazaCenter;
      const res = resolveDungeonCollisions(proxy, pc.x + 0.05, pc.z, 0, playerRadius);
      assert.ok(
        Math.hypot(res.x - pc.x, res.z - pc.z) >= 1.4,
        `Town centerpiece ${town.centerpiece} must not be walk-through`,
      );
    }
  }

  assert.ok(checkedWell >= 1, 'Expected at least 1 town well checked for solid collision');
  assert.ok(checkedOtherDecor >= 10, 'Expected town carts/barrels/benches/signposts checked');
  assert.ok(checkedLanterns >= 5, 'Expected town streetlamps checked');
  assert.ok(checkedTrees >= 5, 'Expected town trees checked');
});

test('All 4 village home layouts orient beds from backing wall INTO open room (never facing a wall), orient hearths inward, and have zero overlapping furniture', () => {
  const settlement = getStartingSettlement(1996);
  const sampleTown = generateTownLayout(1996, settlement, 1);
  const baseHouse = sampleTown.buildings.find((b) => b.kind === 'house')!;
  assert.ok(baseHouse, 'Starting town must contain a residential house');
  const variantsSeen = new Set<number>();

  for (let i = 0; i < 40 && variantsSeen.size < 4; i++) {
    const fakeHouse = {
      ...baseHouse,
      id: `house_test_${i}`,
      label: `Cottage ${i}`,
    };
    const layout = generateTavernLayout(fakeHouse, settlement, 1996 + i);
    const variant = layout.interiorVariant ?? 0;
    if (variantsSeen.has(variant)) continue;
    variantsSeen.add(variant);

    // Verify player spawn is completely unobstructed
    const spawnRes = resolveTavernCollisions(layout, layout.playerSpawn.x, layout.playerSpawn.z, 0.42);
    assert.ok(
      Math.hypot(spawnRes.x - layout.playerSpawn.x, spawnRes.z - layout.playerSpawn.z) < 0.02,
      `Variant ${variant} (${layout.interiorStyleName}) spawn must not overlap furniture`,
    );

    // Verify zero obstacles overlap each other
    for (let a = 0; a < layout.obstacles.length; a++) {
      for (let b = a + 1; b < layout.obstacles.length; b++) {
        const oa = layout.obstacles[a];
        const ob = layout.obstacles[b];
        const overlapX = oa.minX < ob.maxX - 0.05 && oa.maxX > ob.minX + 0.05;
        const overlapZ = oa.minZ < ob.maxZ - 0.05 && oa.maxZ > ob.minZ + 0.05;
        assert.equal(
          overlapX && overlapZ,
          false,
          `Variant ${variant} obstacles ${oa.id} and ${ob.id} must not overlap`,
        );
      }
    }

    // Verify bed headboard is flush with a wall and foot faces INTO generous open floor (>= 2.0m clearance)
    const bed = layout.obstacles.find((o) => o.kind === 'bed');
    assert.ok(bed, `Variant ${variant} (${layout.interiorStyleName}) must include a bed`);
    assert.ok(bed.facing, `Variant ${variant} bed must declare explicit facing direction`);

    if (bed.facing === 'S') {
      assert.ok(Math.abs(bed.minZ - -layout.halfD) <= 0.15, `Bed ${bed.id} headboard must sit flush against North wall`);
      assert.ok(layout.halfD - bed.maxZ >= 2.0, `Bed ${bed.id} foot must face generous open room to the South`);
    } else if (bed.facing === 'N') {
      assert.ok(Math.abs(bed.maxZ - layout.halfD) <= 0.15, `Bed ${bed.id} headboard must sit flush against South wall`);
      assert.ok(bed.minZ - -layout.halfD >= 2.0, `Bed ${bed.id} foot must face generous open room to the North`);
    } else if (bed.facing === 'E') {
      assert.ok(Math.abs(bed.minX - -layout.halfW) <= 0.15, `Bed ${bed.id} headboard must sit flush against West wall`);
      assert.ok(layout.halfW - bed.maxX >= 2.0, `Bed ${bed.id} foot must face generous open room to the East`);
    } else if (bed.facing === 'W') {
      assert.ok(Math.abs(bed.maxX - layout.halfW) <= 0.15, `Bed ${bed.id} headboard must sit flush against East wall`);
      assert.ok(bed.minX - -layout.halfW >= 2.0, `Bed ${bed.id} foot must face generous open room to the West`);
    }

    // Verify no pillar or furniture sits directly at the foot of the bed blocking access
    const footProbeX = bed.x + (bed.facing === 'E' ? bed.halfW + 0.65 : bed.facing === 'W' ? -(bed.halfW + 0.65) : 0);
    const footProbeZ = bed.z + (bed.facing === 'S' ? bed.halfD + 0.65 : bed.facing === 'N' ? -(bed.halfD + 0.65) : 0);
    const footRes = resolveTavernCollisions(layout, footProbeX, footProbeZ, 0.35);
    assert.ok(
      Math.hypot(footRes.x - footProbeX, footRes.z - footProbeZ) < 0.05,
      `Variant ${variant} bed ${bed.id} foot access must be completely clear`,
    );

    // Verify hearth sits flush against its backing wall and opens into room
    const hearth = layout.obstacles.find((o) => o.kind === 'hearth');
    assert.ok(hearth && hearth.facing, `Variant ${variant} must include an inward-facing hearth`);
    if (hearth.facing === 'E') assert.ok(hearth.x < 0);
    if (hearth.facing === 'W') assert.ok(hearth.x > 0);
    if (hearth.facing === 'S') assert.ok(hearth.z < 0);
    if (hearth.facing === 'N') assert.ok(hearth.z > 0);
  }

  assert.equal(variantsSeen.size, 4, 'Expected all 4 residential home variants verified');
});

test('Port towns (seasidePort, isPort, and port names/labels) only ever generate near water on the world map and never inland', () => {
  const seeds = [1996, 424242, 91919, 77777, 1337, 2026];
  let totalChecked = 0;
  let totalCoastalPorts = 0;
  let totalInland = 0;

  // Starting settlement sits in the center of the home landmass — must NEVER be a port across 30 seeds
  for (let i = 0; i < 30; i++) {
    const seed = 1000 + i * 7919;
    const start = getStartingSettlement(seed);
    assert.equal(isLocationNearWater(seed, start.wx, start.wz), false, 'Starting town should be inland');
    assert.equal(Boolean(start.isPort), false, `Inland starting town ${start.name} must never be marked isPort`);
    const town = generateTownLayout(seed, start, 1);
    assert.notEqual(town.archetype, 'seasidePort', `Inland starting town ${start.name} must never be seasidePort`);
    assert.equal(
      town.archetypeLabel.toLowerCase().includes('port'),
      false,
      `Inland starting town label "${town.archetypeLabel}" must not claim to be a port`,
    );
  }

  for (const seed of seeds) {
    const settlements = getSettlementsInBounds(seed, -360, 360, -360, 360);
    for (const s of settlements) {
      totalChecked++;
      const elev = sampleContinentElevation(seed, s.wx, s.wz);
      assert.ok(elev >= WATER_ELEVATION_THRESHOLD, `Settlement ${s.name} must sit on dry land (elev=${elev})`);

      const nearWater = isLocationNearWater(seed, s.wx, s.wz, PORT_COAST_MAX_DIST);
      const town = generateTownLayout(seed, s, 2);

      if (s.isPort || town.archetype === 'seasidePort' || town.archetypeLabel.toLowerCase().includes('port')) {
        assert.equal(
          nearWater,
          true,
          `Port town ${s.name} (${town.archetypeLabel}) at (${s.wx}, ${s.wz}) on seed ${seed} MUST border water within ${PORT_COAST_MAX_DIST} units`,
        );
        assert.equal(
          town.archetype,
          'seasidePort',
          `Coastal port ${s.name} must generate seasidePort layout consistently with world map`,
        );
        totalCoastalPorts++;
      } else {
        assert.equal(
          s.name.toLowerCase().includes('port') || s.name.startsWith('Tide'),
          false,
          `Non-port settlement ${s.name} at (${s.wx}, ${s.wz}) must not carry a maritime port name`,
        );
      }

      if (!nearWater) {
        totalInland++;
        assert.equal(Boolean(s.isPort), false, `Inland settlement ${s.name} must not have isPort=true`);
        assert.notEqual(town.archetype, 'seasidePort', `Inland settlement ${s.name} must not be seasidePort`);
        assert.equal(
          town.archetypeLabel.toLowerCase().includes('port'),
          false,
          `Inland settlement ${s.name} archetypeLabel "${town.archetypeLabel}" must not say Port`,
        );
      }
    }
  }

  // Even if a landlocked settlement object manually sets isPort: true (e.g. legacy save), generateTownLayout must refuse seasidePort
  const inlandHome = { ...getStartingSettlement(1996), isPort: true };
  const forcedLayout = generateTownLayout(1996, inlandHome, 1);
  assert.notEqual(
    forcedLayout.archetype,
    'seasidePort',
    'Landlocked settlement must never generate seasidePort even if isPort flag is forced',
  );

  assert.ok(totalChecked >= 150, `Expected >= 150 settlements checked, got ${totalChecked}`);
  assert.ok(totalInland >= 50, `Expected >= 50 inland settlements checked, got ${totalInland}`);
  assert.ok(
    totalCoastalPorts >= 8,
    `Expected >= 8 authentic coastal port towns across 6 seeds, got ${totalCoastalPorts}`,
  );
});

test('Travel fares and ambush risk scale steeply with distance: nearby trips are cheap and low-risk, far journeys are costly and perilous', () => {
  const origin = getStartingSettlement(1996);
  const makeTarget = (dx: number, dz: number) => ({
    ...origin,
    id: `target_${dx}_${dz}`,
    name: `Target_${dx}`,
    wx: origin.wx + dx,
    wz: origin.wz + dz,
  });

  const nearOpts = computeTravelOptions(origin, makeTarget(22, 0), 0);
  const regionalOpts = computeTravelOptions(origin, makeTarget(95, 0), 0);
  const distantOpts = computeTravelOptions(origin, makeTarget(195, 0), 0);
  const farOpts = computeTravelOptions(origin, makeTarget(320, 0), 0);

  const byMode = (list: typeof nearOpts, mode: 'foot' | 'caravan' | 'coach' | 'barge') =>
    list.find((o) => o.mode === mode)!;

  for (const mode of ['foot', 'caravan', 'coach', 'barge'] as const) {
    const n = byMode(nearOpts, mode);
    const r = byMode(regionalOpts, mode);
    const d = byMode(distantOpts, mode);
    const f = byMode(farOpts, mode);

    // Risk & lethality must climb strictly across every distance band
    assert.ok(
      n.ambushChance < r.ambushChance &&
        r.ambushChance < d.ambushChance &&
        d.ambushChance < f.ambushChance,
      `${mode}: ambushChance must increase strictly with distance (${n.ambushChance} -> ${r.ambushChance} -> ${d.ambushChance} -> ${f.ambushChance})`,
    );
    assert.ok(
      n.lethalAmbushChance < r.lethalAmbushChance &&
        r.lethalAmbushChance < d.lethalAmbushChance &&
        d.lethalAmbushChance < f.lethalAmbushChance,
      `${mode}: lethalAmbushChance must increase strictly with distance`,
    );

    if (mode === 'foot') {
      assert.equal(n.cost, 0);
      assert.equal(f.cost, 0);
    } else {
      // Paid fares must increase strictly with distance while staying reasonable (not extreme)
      assert.ok(
        n.cost < r.cost && r.cost < d.cost && d.cost < f.cost,
        `${mode}: cost must increase strictly with distance (${n.cost}G -> ${r.cost}G -> ${d.cost}G -> ${f.cost}G)`,
      );
      assert.ok(
        f.cost >= n.cost * 8 && f.cost <= 550,
        `${mode}: far cross-continent fare (${f.cost}G) must scale meaningfully above nearby (${n.cost}G) without becoming extreme`,
      );
    }
  }

  // Nearby travel is genuinely LOW risk while far frontier travel escalates to HIGH / DEADLY
  assert.equal(byMode(nearOpts, 'coach').riskLabel, 'LOW');
  assert.equal(byMode(nearOpts, 'caravan').riskLabel, 'LOW');
  assert.equal(byMode(nearOpts, 'foot').riskLabel, 'LOW');
  assert.equal(byMode(farOpts, 'foot').riskLabel, 'DEADLY');
  assert.equal(byMode(farOpts, 'barge').riskLabel, 'DEADLY');
  assert.equal(byMode(farOpts, 'caravan').riskLabel, 'DEADLY');
  assert.ok(
    byMode(farOpts, 'coach').riskLabel === 'HIGH' || byMode(farOpts, 'coach').riskLabel === 'DEADLY',
    `Far coach journey should be HIGH or DEADLY risk, got ${byMode(farOpts, 'coach').riskLabel}`,
  );
});

test('Every generated town spawns the player at the town entrance facing inward on walkable ground', () => {
  const seed = 1996;
  const settlements = getSettlementsInBounds(seed, -220, 220, -220, 220).slice(0, 12);
  assert.ok(settlements.length >= 8);

  for (const s of settlements) {
    const town = generateTownLayout(seed, s, 1);
    const N = town.gridSize;
    const gx = Math.floor(town.playerSpawn.x / town.tileSize + N * 0.5);
    const gz = Math.floor(town.playerSpawn.z / town.tileSize + N * 0.5);
    const spawnTile = town.tiles[gz * N + gx];
    assert.ok(spawnTile && !spawnTile.solid, `Spawn tile in ${s.name} must be walkable`);
    assert.ok(
      gz >= N - 6,
      `Player spawn in ${s.name} should be near the South Gate entrance (gz=${gz}, gridSize=${N})`,
    );
    assert.ok(
      town.playerSpawn.z > town.plazaCenter.z,
      `Player spawn in ${s.name} should sit south of plaza looking inward`,
    );
  }
});

test('Ruler residences vary across castles, manors, and estates; castles have blank signText and moated castles build a water moat + south drawbridge', () => {
  const seed = 7711;
  const settlements = getSettlementsInBounds(seed, -360, 360, -360, 360);
  const styles = new Set<string>();
  let moatedCount = 0;

  for (const s of settlements) {
    if (!settlementHasCastle(s)) continue;
    const style = resolveRulerSeatStyle(s);
    styles.add(style);
    if (castleHasMoat(s, style)) {
      moatedCount++;
    }
  }

  assert.ok(styles.has('castle'), 'Realm must include classic castles');
  assert.ok(styles.has('manor'), 'Realm must include noble manors for rulers');
  assert.ok(styles.has('estate'), 'Realm must include governor estates for rulers');
  assert.ok(moatedCount > 0, 'Some castles must be surrounded by a water moat');

  // Verify forced moated castle layout builds water moat tiles + walkable south drawbridge + empty signText
  const cap = settlements.find((s) => s.size === 'capital') ?? settlements[0];
  const town = generateTownLayout(seed, cap, 1, [], new Set(), 0, { forceCastle: true });
  const castle = town.buildings.find((b) => b.kind === 'castle');
  assert.ok(castle, 'Forced castle must exist');
  assert.equal(castle.signText, '', 'Castle must not display a ROYAL CASTLE sign label');
  assert.equal(castle.hasMoat, true, 'Forced castle should have a water moat');
  assert.ok(town.waterTiles.length >= 16, `Moated castle must carve moat water tiles, got ${town.waterTiles.length}`);
  const doorGx = Math.floor(castle.doorX / town.tileSize + town.gridSize * 0.5);
  const doorGz = Math.floor(castle.doorZ / town.tileSize + town.gridSize * 0.5);
  assert.ok(
    town.bridges.some((br) => br.gx === doorGx && br.gz === doorGz),
    'Moated castle must include a walkable south drawbridge aligned with the front gate',
  );
  assert.equal(town.tiles[doorGz * town.gridSize + doorGx].solid, false, 'Castle drawbridge tile must be walkable');
});

test('Potion and scroll items omit redundant Potion of / Scroll of prefixes and armoury weapon racks always face inward toward shoppers', () => {
  for (const item of Object.values(ITEMS)) {
    assert.ok(
      !/^Potion of /i.test(item.name),
      `Item ${item.id} should not start with "Potion of ": got "${item.name}"`,
    );
    assert.ok(
      !/^Scroll of /i.test(item.name),
      `Item ${item.id} should not start with "Scroll of ": got "${item.name}"`,
    );
  }

  // Verify every rack in both armoury variants, guildhalls, and castles faces inward toward room center (0, 0)
  for (const seed of [1001, 1009, 2048, 3333]) {
    const world = createWorld(seed);
    for (const b of world.town.buildings) {
      if (b.shopKind !== 'armoury' && b.shopKind !== 'guild' && b.kind !== 'castle') continue;
      const layout = generateTavernLayout(b, world.currentSettlement, seed, 1);
      const racks = layout.obstacles.filter((o) => o.kind === 'rack');
      for (const rack of racks) {
        const orient = computeRackOrientation(rack);
        const dotToCenter = orient.frontNormalX * -rack.x + orient.frontNormalZ * -rack.z;
        assert.ok(
          dotToCenter > 0,
          `Rack ${rack.id} in ${layout.interiorKind} at (${rack.x}, ${rack.z}) faces away from room interior (normal ${orient.frontNormalX}, ${orient.frontNormalZ})`,
        );
        const rotX = Math.sin(orient.yaw);
        const rotZ = Math.cos(orient.yaw);
        assert.ok(Math.abs(rotX - orient.frontNormalX) < 1e-6);
        assert.ok(Math.abs(rotZ - orient.frontNormalZ) < 1e-6);
      }
    }
  }
});




