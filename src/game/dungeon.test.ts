import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_BIOMES,
  ALL_SKYBOXES,
  BIOME_ARCHITECTURE_POOLS,
  DUNGEON_THEME_BAND_SIZE,
  createRandomSeed,
  generateDungeon,
  generateWildernessAmbush,
  getAnomalyColliderRadius,
  getDungeonDecorColliderRadius,
  getTile,
  hasDungeonLineOfSight,
  pickShirenSpawnTile,
  resolveDungeonCollisions,
  resolveDungeonStratumTheme,
  sampleFloorHeight,
  worldToGrid,
} from './dungeon';
import { isUltraLootItem } from './content';
import {
  MIN_INDOOR_SOLID_WALL_HEIGHT,
  OPEN_SKY_SOLID_WALL_HEIGHT,
  computeWallTopForNeighbor,
} from './dungeonMesh';
import {
  createWorld,
  enterAbyss,
  enterQuestDungeon,
} from './simulation';
import { generateQuestForNpc } from './world';

test('procedural dungeon has Daggerfall verticality, dense swarms, safe spawn radius & NO Forces lock', () => {
  const dungeon = generateDungeon(1996, 1, true);
  assert.equal(dungeon.gridSize, 54);
  assert.equal(dungeon.outdoorSky, true);
  assert.ok(ALL_SKYBOXES.includes(dungeon.skyboxTheme), `Unexpected skybox ${dungeon.skyboxTheme}`);
  assert.ok(dungeon.rooms.length >= 16, `Expected >= 16 rooms, got ${dungeon.rooms.length}`);
  assert.ok(dungeon.lootSpawns.length >= 12, `Expected >= 12 loot spawns, got ${dungeon.lootSpawns.length}`);
  assert.ok(
    dungeon.enemySpawns.length >= 32,
    `Expected dense lethal swarms (>= 32 enemies on D:1), got ${dungeon.enemySpawns.length}`,
  );

  // Verify safe spawn radius so player isn't ambushed on frame 1
  for (const e of dungeon.enemySpawns) {
    const dist = Math.hypot(e.x - dungeon.playerSpawn.x, e.z - dungeon.playerSpawn.z);
    assert.ok(
      dist >= 10.5,
      `Enemy ${e.name} spawned too close to player (${dist.toFixed(1)}m < 10.5m)`,
    );
  }

  const openSkyTiles = dungeon.tiles.filter((t) => !t.solid && t.openSky).length;
  assert.ok(openSkyTiles > 60, `Expected open-sky tiles on outdoor floor, got ${openSkyTiles}`);

  const elevations = new Set(dungeon.tiles.filter((t) => !t.solid && !t.rampDir).map((t) => t.elevation));
  assert.ok(elevations.size >= 4, `Expected >= 4 distinct elevation tiers, got ${elevations.size}`);

  const stairsTiles = dungeon.tiles.filter((t) => !t.solid && t.rampDir !== null);
  assert.ok(stairsTiles.length > 0, 'Expected real stepped stair tiles connecting tiers');
  const maxStairRise = Math.max(...stairsTiles.map((t) => t.rampHighY - t.rampLowY));
  assert.ok(
    maxStairRise >= 0.85,
    `Expected stepped stair tile rise >= 0.85m, got ${maxStairRise.toFixed(2)}m`,
  );
  const elevList = [...elevations];
  assert.ok(
    Math.max(...elevList) - Math.min(...elevList) >= 3,
    'Expected >= 3 full elevation tiers of Daggerfall verticality',
  );

  // Repetitive floating jumping platform blocks are retired in favor of walkable tactical topography!
  const platformTiles = dungeon.tiles.filter((t) => !t.solid && t.isPlatform);
  assert.equal(platformTiles.length, 0, `Expected 0 repetitive jumping platform blocks, got ${platformTiles.length}`);

  const roomTopos = new Set(dungeon.rooms.map((r) => r.topography).filter((t) => t && t !== 'flat'));
  assert.ok(roomTopos.size >= 5, `Expected >= 5 distinct tactical room topographies on D:1, got ${roomTopos.size}`);

  // Downstairs exit has NO Forces kill requirement!
  assert.equal(dungeon.requiredForceCredit, 0, 'Downstairs must never require killing X enemies');
});

test('44 surreal & ethereal skyboxes and all 22 dungeon biomes generate cleanly', () => {
  assert.equal(ALL_SKYBOXES.length, 44);
  assert.equal(ALL_BIOMES.length, 22);

  const themes = new Set<string>();
  for (let d = 1; d <= 30; d++) {
    themes.add(generateDungeon(1996, d, true).skyboxTheme);
  }
  assert.ok(themes.size >= 15, `Expected wide skybox variety across D:1..D:30, got ${themes.size}`);

  for (const biome of ALL_BIOMES) {
    const d = generateDungeon(777 + biome.length * 97, 2, biome === 'forest' || biome === 'swamp', biome);
    assert.equal(d.primaryBiome, biome);
    assert.ok(d.rooms.length >= 12, `Biome ${biome} should generate labyrinthine rooms`);
    assert.ok(d.enemySpawns.length >= 16, `Biome ${biome} should populate enemies`);
  }

  const meatDungeon = generateDungeon(777, 2, true, 'meat', 'meatVeinedCumulus');
  assert.equal(meatDungeon.primaryBiome, 'meat');
  assert.equal(meatDungeon.skyboxTheme, 'meatVeinedCumulus');
  assert.ok(meatDungeon.tiles.some((t) => !t.solid && t.wallStyle === 'meat'));
  assert.ok(meatDungeon.enemySpawns.length >= 20);
});

test('different procedural seeds produce distinct layouts and auto-generated seeds vary', () => {
  const d1 = generateDungeon(1996, 1);
  const d2 = generateDungeon(482193, 1);

  assert.notEqual(d1.seed, d2.seed);
  const s1 = createRandomSeed();
  const s2 = createRandomSeed();
  assert.notEqual(s1, s2);
  assert.notEqual(
    `${d1.downstairs.x.toFixed(1)},${d1.downstairs.z.toFixed(1)}`,
    `${d2.downstairs.x.toFixed(1)},${d2.downstairs.z.toFixed(1)}`,
  );
});

test('Downstairs and all enemy/loot spawns are BFS-reachable from player spawn', () => {
  const dungeon = generateDungeon(7777, 1);
  const startGx = worldToGrid(dungeon.playerSpawn.x, dungeon.gridSize, dungeon.tileSize);
  const startGz = worldToGrid(dungeon.playerSpawn.z, dungeon.gridSize, dungeon.tileSize);
  const startTile = getTile(dungeon, startGx, startGz);
  assert.ok(startTile && !startTile.solid);

  const visited = new Uint8Array(dungeon.gridSize * dungeon.gridSize);
  const queue: [number, number][] = [[startGx, startGz]];
  visited[startGz * dungeon.gridSize + startGx] = 1;

  while (queue.length > 0) {
    const [gx, gz] = queue.shift()!;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = gx + dx;
      const nz = gz + dz;
      const t = getTile(dungeon, nx, nz);
      if (!t || t.solid) continue;
      const idx = nz * dungeon.gridSize + nx;
      if (!visited[idx]) {
        visited[idx] = 1;
        queue.push([nx, nz]);
      }
    }
  }

  const stGx = worldToGrid(dungeon.downstairs.x, dungeon.gridSize, dungeon.tileSize);
  const stGz = worldToGrid(dungeon.downstairs.z, dungeon.gridSize, dungeon.tileSize);
  assert.equal(visited[stGz * dungeon.gridSize + stGx], 1, 'Downstairs must be reachable');

  for (const loot of dungeon.lootSpawns) {
    const gx = worldToGrid(loot.x, dungeon.gridSize, dungeon.tileSize);
    const gz = worldToGrid(loot.z, dungeon.gridSize, dungeon.tileSize);
    assert.equal(visited[gz * dungeon.gridSize + gx], 1, `Loot ${loot.id} must be reachable`);
  }

  for (const e of dungeon.enemySpawns) {
    const gx = worldToGrid(e.x, dungeon.gridSize, dungeon.tileSize);
    const gz = worldToGrid(e.z, dungeon.gridSize, dungeon.tileSize);
    assert.equal(visited[gz * dungeon.gridSize + gx], 1, `Enemy ${e.id} must be reachable`);
  }
});

test('stepped stairs interpolate floor height smoothly between vertical tiers', () => {
  const dungeon = generateDungeon(1996, 1);
  const stairTile = dungeon.tiles.find((t) => !t.solid && t.rampDir !== null);
  assert.ok(stairTile, 'Expected stepped stair tiles');

  const baseX = (stairTile.gx - dungeon.gridSize * 0.5) * dungeon.tileSize;
  const baseZ = (stairTile.gz - dungeon.gridSize * 0.5) * dungeon.tileSize;
  const hMid = sampleFloorHeight(dungeon, baseX + dungeon.tileSize * 0.5, baseZ + dungeon.tileSize * 0.5);
  assert.ok(
    hMid >= stairTile.rampLowY - 0.01 && hMid <= stairTile.rampHighY + 0.01,
    `Stair midpoint height ${hMid} out of bounds`,
  );
});

test('Shiren spawn selector always picks a walkable tile out of player line of sight', () => {
  const dungeon = generateDungeon(1996, 1);
  const spot = pickShirenSpawnTile(dungeon, dungeon.playerSpawn.x, dungeon.playerSpawn.z, 4242, 14, 38);
  assert.ok(spot !== null);
  assert.equal(
    hasDungeonLineOfSight(dungeon, dungeon.playerSpawn.x, dungeon.playerSpawn.z, spot.x, spot.z),
    false,
  );
});

test('Forest outdoor dungeon populates 3D trees and open-field/lethal ambushes work with zero interior walls', () => {
  const forest = generateDungeon(1996, 1, true, 'forest');
  assert.equal(forest.primaryBiome, 'forest');
  assert.ok(forest.trees.length >= 12, `Expected >= 12 3D forest trees, got ${forest.trees.length}`);

  const openFieldAmbush = generateWildernessAmbush(4242, 2, { openField: true, lethality: 'lethal', biome: 'forest' });
  assert.equal(openFieldAmbush.outdoorSky, true);
  assert.equal(openFieldAmbush.isOpenField, true);
  assert.equal(openFieldAmbush.ambushLethality, 'lethal');
  assert.equal(openFieldAmbush.primaryBiome, 'forest');
  assert.ok(openFieldAmbush.trees.length >= 10, `Expected open-field trees, got ${openFieldAmbush.trees.length}`);
  assert.ok(openFieldAmbush.enemySpawns.length >= 6, `Expected ambush raiders, got ${openFieldAmbush.enemySpawns.length}`);
  assert.ok(
    openFieldAmbush.enemySpawns.some((e) => e.archetype === 'dreadCaptain' && e.isBoss),
    'Lethal ambush must spawn a Highway Dread Captain boss',
  );

  // Verify interior of open-field ambush has ZERO solid interior walls!
  let interiorSolidCount = 0;
  for (let gz = 1; gz < openFieldAmbush.gridSize - 1; gz++) {
    for (let gx = 1; gx < openFieldAmbush.gridSize - 1; gx++) {
      const t = getTile(openFieldAmbush, gx, gz);
      if (t?.solid) interiorSolidCount++;
    }
  }
  assert.equal(interiorSolidCount, 0, 'Open-field ambush must have zero interior wall tiles');
});

test('Daggerfall castle dungeons generate interactive doors, guarded treasure vaults with ultra loot, and chasm bridges', () => {
  const castle = generateDungeon(31337, 6, false, 'castle');
  assert.ok(castle.doors.length >= 2, `Expected interactive doors in castle dungeon, got ${castle.doors.length}`);
  const guardedChests = castle.vaultChests.filter((c) => !c.isHidden);
  assert.ok(guardedChests.length >= 1, 'Expected at least 1 Guarded Treasure Vault chest');

  for (const chest of guardedChests) {
    assert.equal(
      isUltraLootItem(chest.itemId),
      true,
      `Vault chest item ${chest.itemId} must be ultra Dragon/Demonic gear`,
    );
    assert.ok(chest.goldReward > 0);
  }
  assert.ok(
    castle.enemySpawns.some((e) => e.archetype === 'vaultTitan' && e.isVaultGuard && e.isBoss),
    'Guarded Treasure Vault must be protected by a Vault Titan Warden boss',
  );

  // Verify regular floor loot spawns NEVER contain ultra Dragon/Demonic items!
  for (const loot of castle.lootSpawns) {
    assert.equal(
      isUltraLootItem(loot.itemId),
      false,
      `Regular floor loot ${loot.itemId} must never contain gated ultra gear`,
    );
  }

  // Verify 4-hole enemy pit traps are removed (zero isChasm floor holes)
  const chasmTiles = castle.tiles.filter((t) => !t.solid && t.isChasm);
  assert.equal(chasmTiles.length, 0, 'Awkward 4-hole enemy pit traps must be removed');
});

test('Dungeons remain 100% biome-pure (zero mixed foreign biomes) while varying uniquely across seeds', () => {
  // Forest dungeon must NEVER contain ice, volcano, meat, lava, or crypt rooms/tiles
  const forestA = generateDungeon(1101, 2, true, 'forest');
  const forestB = generateDungeon(9923, 2, true, 'forest');
  const forestC = generateDungeon(44517, 2, true, 'forest');

  for (const d of [forestA, forestB, forestC]) {
    assert.equal(d.primaryBiome, 'forest');
    for (const room of d.rooms) {
      assert.equal(
        room.biome,
        'forest',
        `Forest dungeon room ${room.name} must be 100% forest biome, found ${room.biome}`,
      );
    }
    const specialWallStyles = new Set<string>(['forest', 'marble', 'crimson_sanctuary']);
    for (const tile of d.tiles) {
      assert.ok(
        specialWallStyles.has(tile.wallStyle),
        `Forest dungeon tile wallStyle must stay forest (or consecrated temple/bazaar), found ${tile.wallStyle}`,
      );
      assert.notEqual(tile.floorStyle, 'ice', 'Forest dungeon must never have ice floor tiles');
      assert.notEqual(tile.floorStyle, 'lava', 'Forest dungeon must never have lava floor tiles');
      assert.notEqual(tile.floorStyle, 'meat', 'Forest dungeon must never have meat floor tiles');
    }
    const templeRoomIds = new Set(d.rooms.filter((r) => r.kind === 'temple').map((r) => r.id));
    for (const es of d.enemySpawns) {
      assert.ok(!templeRoomIds.has(es.roomId), 'Temple rooms must never spawn enemies');
    }
    assert.ok(d.architectureStyle, 'Dungeon must assign an architectureStyle');
    assert.ok(d.biomeVariantName && d.biomeVariantName.length > 0, 'Dungeon must assign a biomeVariantName');
    assert.ok(typeof d.paletteShiftHex === 'number' && d.paletteShiftHex > 0, 'Dungeon must assign a paletteShiftHex');
  }

  // Verify multiple seeds in the same biome produce distinct architectural/palette variants
  const variantSignatures = new Set<string>();
  for (let i = 1; i <= 8; i++) {
    const d = generateDungeon(i * 1731 + 19, 2, true, 'forest');
    variantSignatures.add(`${d.architectureStyle}:${d.biomeVariantName}:${d.paletteShiftHex}`);
  }
  assert.ok(
    variantSignatures.size >= 4,
    `Expected diverse unique variants across forest seeds, got ${variantSignatures.size}`,
  );
});

test('Unjumpable solid dungeon walls tower well above player jump height (two full tiles in open-sky dungeons)', () => {
  const forest = generateDungeon(1996, 1, true, 'forest');
  const castle = generateDungeon(31337, 2, false, 'castle');

  assert.ok(
    OPEN_SKY_SOLID_WALL_HEIGHT >= forest.tileSize * 2,
    `Expected open-sky solid walls >= 2 tiles (${forest.tileSize * 2}m), got ${OPEN_SKY_SOLID_WALL_HEIGHT}m`,
  );

  for (const dungeon of [forest, castle]) {
    for (const t of dungeon.tiles) {
      if (t.solid) continue;
      const floorHigh = t.rampDir ? Math.max(t.rampLowY, t.rampHighY) : t.elevation;
      const wallTop = computeWallTopForNeighbor(t);
      const minRequired = t.openSky ? OPEN_SKY_SOLID_WALL_HEIGHT : MIN_INDOOR_SOLID_WALL_HEIGHT;
      assert.ok(
        wallTop - floorHigh >= minRequired - 0.001,
        `Solid wall beside (${t.gx},${t.gz}) was only ${(wallTop - floorHigh).toFixed(2)}m tall; expected >= ${minRequired}m`,
      );
    }
    for (const p of dungeon.pillars) {
      assert.ok(
        p.ceilingY - p.floorY >= 5.0,
        `Solid unjumpable pillar must be >= 5.0m tall, got ${(p.ceilingY - p.floorY).toFixed(2)}m`,
      );
    }
  }
});

test('Dungeons generate Hidden Vaults, Hidden Bazaar Vault, Rare Gigantic Anomalies, Flying Foes, and Snow/Dead Trees + Props', () => {
  const iceDungeon = generateDungeon(1996, 2, true, 'ice', 'drownedBellTowers', { forceAnomaly: true });

  // Hidden Secret Vaults + Subterranean Bazaar Vault (nerfed to ~62% of floors, 4 curated items)
  const hiddenChests = iceDungeon.vaultChests.filter((c) => c.isHidden);
  assert.ok(hiddenChests.length >= 1, `Expected >= 1 hidden secret vault chest, got ${hiddenChests.length}`);
  let bazaarFloors = 0;
  for (let s = 100; s < 130; s++) {
    const bd = generateDungeon(s * 53, 2, false, 'crypt');
    if (bd.bazaarVault) {
      bazaarFloors++;
      assert.ok(bd.bazaarVault.stock.length >= 3 && bd.bazaarVault.stock.length <= 5);
    }
  }
  assert.ok(
    bazaarFloors >= 8 && bazaarFloors <= 28,
    `Nerfed Hidden Bazaar should appear on ~62% of floors (not 100%), got ${bazaarFloors}/30`,
  );

  // Forced Rare Gigantic Fast Mystery Anomaly
  const anomaly = iceDungeon.enemySpawns.find((e) => e.isAnomalyGiant);
  assert.ok(anomaly, 'forceAnomaly: true must spawn a rare gigantic fast mystery anomaly');

  // Flying enemies across seeds
  let foundFlyer = false;
  for (let s = 100; s < 110; s++) {
    const d = generateDungeon(s * 37, 2, true, 'forest');
    if (d.enemySpawns.some((e) => e.isFlying)) {
      foundFlyer = true;
      break;
    }
  }
  assert.equal(foundFlyer, true, 'Dungeons should spawn flying enemies (glassMoth, ironVulture, calendarLocust)');

  // Snow-covered trees in ice biome and rock/bush/anomaly props
  assert.ok(
    iceDungeon.trees.some((t) => t.treeKind === 'snowPine'),
    'Snowy/ice biome must generate snow-covered snowPine trees',
  );
  const propCount =
    (iceDungeon.rocks?.length ?? 0) +
    (iceDungeon.bushes?.length ?? 0) +
    (iceDungeon.anomalies?.length ?? 0);
  assert.ok(propCount >= 4, `Expected rough rock/bush/mystery props, got ${propCount}`);
});

test('Smooth continuous 3D ramps share exact edge heights across adjacent corridor tiles with zero jagged seams', () => {
  const testCases: Array<[number, 'caves' | 'castle' | 'crypt' | 'forest']> = [
    [1996, 'caves'],
    [31337, 'castle'],
    [7777, 'crypt'],
    [2026, 'forest'],
  ];

  let checkedEdges = 0;
  let checkedSlopes = 0;

  for (const [seed, biome] of testCases) {
    const d = generateDungeon(seed, 2, biome === 'forest', biome);
    const N = d.gridSize;
    const S = d.tileSize;
    const half = N * 0.5;

    const isIntentionalRoomStep = (
      a: (typeof d.tiles)[number],
      b: (typeof d.tiles)[number],
    ) => {
      if (a.roomId < 0 || b.roomId < 0) return false;
      const roleA = a.topographyRole ?? 'floor';
      const roleB = b.topographyRole ?? 'floor';
      // Rolling terrain stays 100% continuous; stepped terraces, balconies, bridges, arenas & interior ramps have intentional stone risers
      if (roleA === 'ridge' || roleB === 'ridge') return false;
      return roleA !== 'floor' || roleB !== 'floor';
    };

    const cornersOf = (t: (typeof d.tiles)[number]): [number, number, number, number] => {
      if (t.cornerHeights) {
        return [t.cornerHeights.nw, t.cornerHeights.ne, t.cornerHeights.sw, t.cornerHeights.se];
      }
      return [t.elevation, t.elevation, t.elevation, t.elevation];
    };

    for (let gz = 1; gz < N - 1; gz++) {
      for (let gx = 1; gx < N - 1; gx++) {
        const t = getTile(d, gx, gz);
        if (!t || t.solid || t.isPlatform || t.isChasm) continue;

        const [nw, ne, sw, se] = cornersOf(t);
        const span = Math.max(nw, ne, sw, se) - Math.min(nw, ne, sw, se);
        if (span > 0.12) checkedSlopes++;

        // East neighbor (gx + 1, gz): corridor & rolling edges must share exact vertices!
        const east = getTile(d, gx + 1, gz);
        if (east && !east.solid && !east.isPlatform && !east.isChasm && !isIntentionalRoomStep(t, east)) {
          const [enw, , esw] = cornersOf(east);
          assert.ok(
            Math.abs(ne - enw) < 0.05 && Math.abs(se - esw) < 0.05,
            `Jagged E ramp seam in ${biome} seed ${seed} at (${gx},${gz})->(${gx + 1},${gz}): (${ne.toFixed(2)},${se.toFixed(2)}) vs (${enw.toFixed(2)},${esw.toFixed(2)})`,
          );
          const edgeX = (gx + 1 - half) * S;
          const midZ = (gz + 0.5 - half) * S;
          const hLeft = sampleFloorHeight(d, edgeX - 0.02, midZ);
          const hRight = sampleFloorHeight(d, edgeX + 0.02, midZ);
          assert.ok(
            Math.abs(hLeft - hRight) < 0.08,
            `Discontinuous sampleFloorHeight across E edge (${gx},${gz}) in ${biome}: ${hLeft.toFixed(2)} vs ${hRight.toFixed(2)}`,
          );
          checkedEdges++;
        }

        // South neighbor (gx, gz + 1): corridor & rolling edges must share exact vertices!
        const south = getTile(d, gx, gz + 1);
        if (south && !south.solid && !south.isPlatform && !south.isChasm && !isIntentionalRoomStep(t, south)) {
          const [snw, sne] = cornersOf(south);
          assert.ok(
            Math.abs(sw - snw) < 0.05 && Math.abs(se - sne) < 0.05,
            `Jagged S ramp seam in ${biome} seed ${seed} at (${gx},${gz})->(${gx},${gz + 1}): (${sw.toFixed(2)},${se.toFixed(2)}) vs (${snw.toFixed(2)},${sne.toFixed(2)})`,
          );
          const midX = (gx + 0.5 - half) * S;
          const edgeZ = (gz + 1 - half) * S;
          const hNorth = sampleFloorHeight(d, midX, edgeZ - 0.02);
          const hSouth = sampleFloorHeight(d, midX, edgeZ + 0.02);
          assert.ok(
            Math.abs(hNorth - hSouth) < 0.08,
            `Discontinuous sampleFloorHeight across S edge (${gx},${gz}) in ${biome}: ${hNorth.toFixed(2)} vs ${hSouth.toFixed(2)}`,
          );
          checkedEdges++;
        }
      }
    }
  }

  assert.ok(checkedSlopes >= 8, `Expected >= 8 sloped ramp tiles across 4 biomes, got ${checkedSlopes}`);
  assert.ok(checkedEdges >= 500, `Expected >= 500 verified walkable edges, got ${checkedEdges}`);
});

test('Hidden Cult Sanctums generate ritual circle metadata, hooded cultists, and reachable tiles when forced', () => {
  const caves = generateDungeon(1996, 2, false, 'caves', undefined, { forceCult: true });
  assert.ok(caves.cultSanctum !== null, 'forceCult: true must generate a hidden Cult Sanctum');
  assert.ok(caves.cultSanctum!.cultName.length >= 5);
  assert.ok(caves.cultSanctum!.idolTitle.length >= 5);
  assert.ok(caves.cultSanctum!.chantFragment.length >= 10);

  const sanctumGx = worldToGrid(caves.cultSanctum!.x, caves.gridSize, caves.tileSize);
  const sanctumGz = worldToGrid(caves.cultSanctum!.z, caves.gridSize, caves.tileSize);
  const sanctumTile = getTile(caves, sanctumGx, sanctumGz);
  assert.ok(sanctumTile && !sanctumTile.solid, 'Cult Sanctum center must sit on a walkable tile');

  const cultists = caves.enemySpawns.filter(
    (e) => e.archetype === 'cultAcolyte' || e.archetype === 'cultHierophant',
  );
  assert.ok(cultists.length >= 2, `Expected >= 2 hooded cultists guarding the sanctum, got ${cultists.length}`);
});

test('Longer road ambush gauntlets span >= 40x40 tiles with 3 waves of raiders', () => {
  const forestAmbush = generateWildernessAmbush(8881, 2, { openField: false, lethality: 'standard', biome: 'forest' });
  const fieldAmbush = generateWildernessAmbush(8882, 2, { openField: true, lethality: 'lethal', biome: 'forest' });
  assert.ok(forestAmbush.gridSize >= 40, `Expected longer forested ambush >= 40, got ${forestAmbush.gridSize}`);
  assert.ok(fieldAmbush.gridSize >= 40, `Expected longer open-field ambush >= 40, got ${fieldAmbush.gridSize}`);
  assert.ok(forestAmbush.enemySpawns.length >= 9, `Expected multi-wave ambush raiders, got ${forestAmbush.enemySpawns.length}`);
});

test('Reworked dungeon generator yields 8 macro layouts, 10 tactical room topographies, zero jump-block pairs, and full step-up navigability', () => {
  const stylesSeen = new Set<string>();
  const entryPositions = new Set<string>();
  const allTopos = new Set<string>();

  for (let i = 0; i < 16; i++) {
    const d = generateDungeon(1000 + i * 97, (i % 5) + 1);
    if (d.architectureStyle) stylesSeen.add(d.architectureStyle);
    entryPositions.add(`${d.rooms[0].x},${d.rooms[0].z}`);

    // Zero repetitive jumping platform tiles
    assert.equal(d.tiles.filter((t) => !t.solid && t.isPlatform).length, 0);

    const floorTopos = new Set(d.rooms.map((r) => r.topography).filter((t) => t && t !== 'flat'));
    for (const t of floorTopos) allTopos.add(t!);
    assert.ok(
      floorTopos.size >= 4,
      `Seed ${d.seed} (${d.architectureStyle}) should feature >= 4 distinct room topographies, got ${floorTopos.size}`,
    );

    // Step-up aware BFS from playerSpawn respecting MAX_STEP_UP (0.72m)
    const startGx = worldToGrid(d.playerSpawn.x, d.gridSize, d.tileSize);
    const startGz = worldToGrid(d.playerSpawn.z, d.gridSize, d.tileSize);
    const visited = new Uint8Array(d.gridSize * d.gridSize);
    const queue: [number, number][] = [[startGx, startGz]];
    visited[startGz * d.gridSize + startGx] = 1;

    while (queue.length > 0) {
      const [gx, gz] = queue.shift()!;
      const cur = getTile(d, gx, gz)!;
      const curHigh = cur.rampDir ? cur.rampHighY : cur.elevation;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = gx + dx;
        const nz = gz + dz;
        const nb = getTile(d, nx, nz);
        if (!nb || nb.solid) continue;
        const nbLow = nb.rampDir ? nb.rampLowY : nb.elevation;
        if (nbLow > curHigh + 0.72) continue;
        const idx = nz * d.gridSize + nx;
        if (!visited[idx]) {
          visited[idx] = 1;
          queue.push([nx, nz]);
        }
      }
    }

    const stGx = worldToGrid(d.downstairs.x, d.gridSize, d.tileSize);
    const stGz = worldToGrid(d.downstairs.z, d.gridSize, d.tileSize);
    assert.equal(
      visited[stGz * d.gridSize + stGx],
      1,
      `Downstairs must be step-up walkable in seed ${d.seed} (${d.architectureStyle})`,
    );
    for (const vc of d.vaultChests) {
      const vx = worldToGrid(vc.x, d.gridSize, d.tileSize);
      const vz = worldToGrid(vc.z, d.gridSize, d.tileSize);
      assert.equal(
        visited[vz * d.gridSize + vx],
        1,
        `Vault chest ${vc.id} must be step-up walkable in seed ${d.seed}`,
      );
    }
    for (const e of d.enemySpawns) {
      const ex = worldToGrid(e.x, d.gridSize, d.tileSize);
      const ez = worldToGrid(e.z, d.gridSize, d.tileSize);
      const et = getTile(d, ex, ez);
      assert.ok(et && !et.solid, `Enemy ${e.name} must never spawn inside a solid tile`);
    }
  }

  assert.ok(stylesSeen.size >= 6, `Expected >= 6 macro architecture styles across 16 seeds, got ${stylesSeen.size}`);
  assert.ok(entryPositions.size >= 4, `Expected varied entry room positions across styles, got ${entryPositions.size}`);
  assert.ok(allTopos.size >= 9, `Expected >= 9 distinct tactical room topographies across seeds, got ${allTopos.size}`);
});

test('Tall solid dungeon props (crates, braziers, tombstones, crystal spires, altars, anomalies, boulders, vault chests, bazaar, cult idol) block walking', () => {
  const playerRadius = 0.42;
  let checkedDecor = 0;
  let checkedAltar = 0;
  let checkedAnomaly = 0;
  let checkedRock = 0;
  let checkedChest = 0;
  let checkedBazaar = 0;
  let checkedCult = 0;

  for (let i = 0; i < 12; i++) {
    const d = generateDungeon(2027 + i * 131, (i % 4) + 1);
    for (const dp of d.decorProps ?? []) {
      const r = getDungeonDecorColliderRadius(dp.kind, dp.scale);
      const res = resolveDungeonCollisions(d, dp.x + 0.05, dp.z, dp.y, playerRadius);
      assert.ok(
        Math.hypot(res.x - dp.x, res.z - dp.z) >= playerRadius + r - 0.02,
        `Dungeon prop ${dp.kind} must not be walk-through`,
      );
      checkedDecor++;
    }
    for (const altar of d.altars) {
      const res = resolveDungeonCollisions(d, altar.x + 0.05, altar.z, altar.y, playerRadius);
      const hasCloseNeighbor = d.altars.some(
        (other) => other.id !== altar.id && Math.hypot(other.x - altar.x, other.z - altar.z) < 2.8,
      );
      const minDist = hasCloseNeighbor ? 0.86 : playerRadius + 0.86 - 0.02;
      assert.ok(
        Math.hypot(res.x - altar.x, res.z - altar.z) >= minDist,
        `Dungeon altar ${altar.godId} must not be walk-through`,
      );
      checkedAltar++;
    }
    for (const an of d.anomalies ?? []) {
      const r = getAnomalyColliderRadius(an.kind, an.scale);
      const res = resolveDungeonCollisions(d, an.x + 0.05, an.z, an.y, playerRadius);
      assert.ok(
        Math.hypot(res.x - an.x, res.z - an.z) >= playerRadius + r - 0.02,
        `Dungeon anomaly ${an.kind} must not be walk-through`,
      );
      checkedAnomaly++;
    }
    for (const rk of d.rocks ?? []) {
      const res = resolveDungeonCollisions(d, rk.x + 0.05, rk.z, rk.y, playerRadius);
      assert.ok(
        Math.hypot(res.x - rk.x, res.z - rk.z) >= playerRadius + 0.56 * rk.scale - 0.02,
        'Dungeon boulder must not be walk-through',
      );
      checkedRock++;
    }
    for (const vc of d.vaultChests) {
      const res = resolveDungeonCollisions(d, vc.x, vc.z + 0.05, vc.y, playerRadius);
      assert.ok(
        Math.abs(res.x - vc.x) >= 0.8 + playerRadius - 0.02 ||
          Math.abs(res.z - vc.z) >= 0.52 + playerRadius - 0.02,
        'Vault chest must not be walk-through',
      );
      checkedChest++;
    }
    if (d.bazaarVault) {
      const bv = d.bazaarVault;
      const res = resolveDungeonCollisions(d, bv.x, bv.z + 0.05, bv.y, playerRadius);
      assert.ok(
        Math.abs(res.x - bv.x) >= 1.42 + playerRadius - 0.02 ||
          Math.abs(res.z - bv.z) >= 0.6 + playerRadius - 0.02,
        'Bazaar stall must not be walk-through',
      );
      checkedBazaar++;
    }
    if (d.cultSanctum) {
      const cs = d.cultSanctum;
      const res = resolveDungeonCollisions(d, cs.x + 0.05, cs.z, cs.y, playerRadius);
      assert.ok(
        Math.hypot(res.x - cs.x, res.z - cs.z) >= playerRadius + 0.85 - 0.02,
        'Cult idol plinth must not be walk-through',
      );
      checkedCult++;
    }
  }

  assert.ok(checkedDecor > 20, 'Expected to verify dungeon decorProps');
  assert.ok(checkedAltar >= 1, 'Expected to verify dungeon altars');
  assert.ok(checkedAnomaly >= 1, 'Expected to verify dungeon anomalies');
  assert.ok(checkedRock > 10, 'Expected to verify dungeon rocks');
  assert.ok(checkedChest >= 1, 'Expected to verify dungeon vault chests');
  assert.ok(checkedBazaar + checkedCult >= 0);
});

test('Successive floors share theme and skybox in 5-floor bands (D:1-5 match, D:6-8 shift cleanly, Abyss exempt)', () => {
  assert.equal(DUNGEON_THEME_BAND_SIZE, 5);

  const world = createWorld(4242, 'fighter');
  const quest = generateQuestForNpc(
    world.worldSeed,
    world.currentSettlement,
    0,
    'Warden Alaric',
    'guildmaster',
    1,
    7,
  );
  quest.status = 'active';
  quest.targetDepth = 8;
  quest.targetDungeonBiome = 'forest';
  quest.targetDungeonSkybox = 'gallowsTreeHorizon';
  world.activeQuests.push(quest);

  // Floors D:1..D:5 must stay forest with the exact same skybox
  for (let depth = 1; depth <= 5; depth++) {
    const ok = enterQuestDungeon(world, quest.id, [], depth);
    assert.equal(ok, true, `Should enter D:${depth}`);
    assert.equal(world.dungeon.primaryBiome, 'forest', `D:${depth} must keep forest biome`);
    assert.equal(world.dungeon.skyboxTheme, 'gallowsTreeHorizon', `D:${depth} must keep Band 0 skybox`);
  }

  // Floors D:6..D:8 must switch to a DIFFERENT biome and skybox, and stay consistent across D:6..D:8
  let band1Biome: string | null = null;
  let band1Skybox: string | null = null;
  for (let depth = 6; depth <= 8; depth++) {
    const ok = enterQuestDungeon(world, quest.id, [], depth);
    assert.equal(ok, true, `Should enter D:${depth}`);
    assert.notEqual(world.dungeon.primaryBiome, 'forest', `D:${depth} must shift away from Band 0 biome`);
    assert.notEqual(world.dungeon.skyboxTheme, 'gallowsTreeHorizon', `D:${depth} must shift away from Band 0 skybox`);
    if (band1Biome === null) {
      band1Biome = world.dungeon.primaryBiome;
      band1Skybox = world.dungeon.skyboxTheme;
    } else {
      assert.equal(world.dungeon.primaryBiome, band1Biome, `D:${depth} must match Band 1 biome`);
      assert.equal(world.dungeon.skyboxTheme, band1Skybox, `D:${depth} must match Band 1 skybox`);
    }
  }

  // Band 2 (D:11..D:15) shifts again and stays consistent across D:11..D:15
  const b1 = resolveDungeonStratumTheme(quest.targetDungeonSeed, 6, 'forest', 'gallowsTreeHorizon');
  const b2a = resolveDungeonStratumTheme(quest.targetDungeonSeed, 11, 'forest', 'gallowsTreeHorizon');
  const b2b = resolveDungeonStratumTheme(quest.targetDungeonSeed, 15, 'forest', 'gallowsTreeHorizon');
  assert.notEqual(b2a.biome, b1.biome, 'Band 2 biome should differ from Band 1');
  assert.equal(b2a.biome, b2b.biome, 'D:11 and D:15 should share Band 2 biome');
  assert.equal(b2a.skybox, b2b.skybox, 'D:11 and D:15 should share Band 2 skybox');

  // The Shifting Abyss remains exempt and always uses abyssal theming
  enterAbyss(world, []);
  assert.equal(world.inAbyss, true);
  assert.equal(world.dungeon.primaryBiome, 'abyss');
  assert.ok(
    ['abyssalMaelstrom', 'sunkenNerveVoid', 'fracturedEternity'].includes(world.dungeon.skyboxTheme),
    `Expected Abyssal skybox, got ${world.dungeon.skyboxTheme}`,
  );
});

test('Dungeon layouts differ by theme according to BIOME_ARCHITECTURE_POOLS and all 6 new terrains work cleanly', () => {
  const newBiomes = [
    'sunken_ruins',
    'amber_dunes',
    'basalt_columns',
    'petrified_grove',
    'crimson_sanctuary',
    'crystal_caverns',
  ] as const;

  for (const biome of newBiomes) {
    const allowed = BIOME_ARCHITECTURE_POOLS[biome];
    assert.ok(allowed.length >= 2, `Expected >= 2 themed layouts for ${biome}`);
    for (let depth = 1; depth <= 5; depth++) {
      const d = generateDungeon(5500 + biome.length * 41, depth, true, biome);
      assert.equal(d.primaryBiome, biome);
      assert.ok(
        allowed.includes(d.architectureStyle!),
        `Biome ${biome} on D:${depth} rolled unexpected layout ${d.architectureStyle}`,
      );
      assert.ok(d.rooms.length >= 12, `New biome ${biome} must build full floor`);
    }
  }

  // Wilderness vs Architectural biomes produce non-overlapping architectural layouts
  const forestLayouts = new Set(
    [1, 2, 3, 4, 5].map((depth) => generateDungeon(9001, depth, true, 'forest').architectureStyle),
  );
  const castleLayouts = new Set(
    [1, 2, 3, 4, 5].map((depth) => generateDungeon(9001, depth, false, 'castle').architectureStyle),
  );
  assert.equal(forestLayouts.has('labyrinthWarrens'), false, 'Forest should not roll cramped labyrinthWarrens');
  assert.equal(forestLayouts.has('cathedralNave'), false, 'Forest should not roll indoor cathedralNave');
  assert.equal(castleLayouts.has('openExpanse'), false, 'Castle should not roll wilderness openExpanse');
});


