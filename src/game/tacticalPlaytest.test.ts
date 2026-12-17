import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DCSS_NAMED_UNIQUES,
  ENEMY_SPECS,
  ITEMS,
} from './content';
import {
  generateDungeon,
  getTile,
  gridToWorldCenter,
  hasDungeonLineOfSight,
  resolveDungeonCollisions,
  sampleFloorHeight,
  worldToGrid,
} from './dungeon';
import {
  AERIAL_CRIT_HEIGHT,
  PLAYER_RADIUS,
  PLAYER_RUN_SPEED,
  addItemToInventory,
  applyStatus,
  createEnemyFromSpec,
  createInitialWorld,
  equipItem,
  evaluateWeaponHit,
  stepSimulation,
  toggleStealthMode,
} from './simulation';
import type { DungeonLayout, PillarCollider, SimInput, SimWorld, SwingSpec } from './types';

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

function makeDungeonWorld(seed = 4242, depth = 2): SimWorld {
  const world = createInitialWorld(seed, undefined, depth, undefined, undefined, false);
  assert.equal(world.locationMode, 'dungeon', 'Must start directly inside generated dungeon');
  world.spawnGraceTimer = 0;
  return world;
}

/** Finds an open floor tile center inside a large room with a 3x3 walkable neighborhood. */
function findOpenRoomCenter(dungeon: DungeonLayout): { x: number; y: number; z: number } {
  let best = { x: dungeon.playerSpawn.x, y: dungeon.playerSpawn.y, z: dungeon.playerSpawn.z, area: 0 };
  for (const r of dungeon.rooms) {
    if (r.w < 4 || r.h < 4) continue;
    const gx = Math.floor(r.x + r.w / 2);
    const gz = Math.floor(r.z + r.h / 2);
    let clear = true;
    for (let dz = -1; dz <= 1 && clear; dz++) {
      for (let dx = -1; dx <= 1 && clear; dx++) {
        const t = getTile(dungeon, gx + dx, gz + dz);
        if (!t || t.solid || Math.abs(t.elevation - (getTile(dungeon, gx, gz)?.elevation ?? 0)) > 0.25) {
          clear = false;
        }
      }
    }
    if (clear && r.w * r.h > best.area) {
      const wx = gridToWorldCenter(gx, dungeon.gridSize, dungeon.tileSize);
      const wz = gridToWorldCenter(gz, dungeon.gridSize, dungeon.tileSize);
      best = { x: wx, y: sampleFloorHeight(dungeon, wx, wz), z: wz, area: r.w * r.h };
    }
  }
  return { x: best.x, y: best.y, z: best.z };
}

/** Finds a 1-to-3 tile-wide corridor segment flanked by solid walls on opposite sides. */
function findCorridorChokepoint(dungeon: DungeonLayout): {
  x: number;
  y: number;
  z: number;
  axis: 'NS' | 'EW';
} | null {
  for (let width = 1; width <= 3; width++) {
    for (let gz = 3; gz < dungeon.gridSize - 3; gz++) {
      for (let gx = 3; gx < dungeon.gridSize - 3; gx++) {
        const center = getTile(dungeon, gx, gz);
        if (!center || center.solid || center.roomId >= 0) continue;

        // NS corridor: walls at gx-1 and gx+width, open along gz-2..gz+2
        const wWall = getTile(dungeon, gx - 1, gz);
        const eWall = getTile(dungeon, gx + width, gz);
        if (wWall?.solid && eWall?.solid) {
          let openSpan = true;
          for (let dx = 0; dx < width && openSpan; dx++) {
            for (let dz = -2; dz <= 2 && openSpan; dz++) {
              const t = getTile(dungeon, gx + dx, gz + dz);
              if (!t || t.solid) openSpan = false;
            }
          }
          if (openSpan) {
            const wx = gridToWorldCenter(gx + Math.floor(width / 2), dungeon.gridSize, dungeon.tileSize);
            const wz = gridToWorldCenter(gz, dungeon.gridSize, dungeon.tileSize);
            return { x: wx, y: sampleFloorHeight(dungeon, wx, wz), z: wz, axis: 'NS' };
          }
        }

        // EW corridor: walls at gz-1 and gz+width, open along gx-2..gx+2
        const nWall = getTile(dungeon, gx, gz - 1);
        const sWall = getTile(dungeon, gx, gz + width);
        if (nWall?.solid && sWall?.solid) {
          let openSpan = true;
          for (let dz = 0; dz < width && openSpan; dz++) {
            for (let dx = -2; dx <= 2 && openSpan; dx++) {
              const t = getTile(dungeon, gx + dx, gz + dz);
              if (!t || t.solid) openSpan = false;
            }
          }
          if (openSpan) {
            const wx = gridToWorldCenter(gx, dungeon.gridSize, dungeon.tileSize);
            const wz = gridToWorldCenter(gz + Math.floor(width / 2), dungeon.gridSize, dungeon.tileSize);
            return { x: wx, y: sampleFloorHeight(dungeon, wx, wz), z: wz, axis: 'EW' };
          }
        }
      }
    }
  }
  return null;
}

// =============================================================================
// SCENARIO 1: PILLAR DANCING, CLOSED DOORS, LOS BREAKS & CORNER STEERING
// =============================================================================
test('Scenario 1A: Stone pillars block enemy LOS and stop fast arrows even at coarse dt (0.05s)', () => {
  const world = makeDungeonWorld(1010, 2);
  const room = findOpenRoomCenter(world.dungeon);
  world.enemies = [];
  world.projectiles = [];

  // Place a solid stone pillar squarely between player and centaur
  const pillar: PillarCollider = {
    x: room.x,
    z: room.z,
    radius: 0.72,
    floorY: room.y,
    ceilingY: room.y + 4.5,
    biome: world.dungeon.primaryBiome,
    ruined: false,
  };
  world.dungeon.pillars.push(pillar);

  world.player.x = room.x - 3.6;
  world.player.z = room.z;
  world.player.y = sampleFloorHeight(world.dungeon, world.player.x, world.player.z);

  const centaur = createEnemyFromSpec(
    world.nextEnemyId++,
    'centaur',
    room.x + 3.6,
    sampleFloorHeight(world.dungeon, room.x + 3.6, room.z),
    room.z,
    -Math.PI / 2,
    world.dungeon.depth,
  );
  centaur.aiState = 'pursue';
  world.enemies.push(centaur);

  // 1) LOS must be blocked by the stone pillar
  const losBlocked = !hasDungeonLineOfSight(
    world.dungeon,
    centaur.x,
    centaur.z,
    world.player.x,
    world.player.z,
  );
  assert.equal(losBlocked, true, 'Stone pillar between enemy and player must block line of sight');

  // 2) Step a fast enemy arrow straight through the pillar at coarse dt=0.05s (no tunneling!)
  const hpBefore = world.player.hp;
  world.projectiles.push({
    id: world.nextProjectileId++,
    fromPlayer: false,
    kind: 'arrow',
    x: centaur.x - 0.8,
    y: room.y + 1.1,
    z: room.z,
    vx: -28,
    vy: 0,
    vz: 0,
    radius: 0.16,
    damage: 30,
    splashRadius: 0,
    life: 0,
    maxLife: 2.0,
    color: 0xffe0a3,
  });

  for (let i = 0; i < 12; i++) {
    stepSimulation(world, emptyInput(), 0.05);
  }
  assert.equal(
    world.player.hp,
    hpBefore,
    'Fast enemy arrow fired straight at a stone pillar must impact the pillar and NEVER tunnel through to hit player',
  );
});

test('Scenario 1B: Closed dungeon doors block enemy LOS, block projectiles, and stay shut when player closes them', () => {
  const world = makeDungeonWorld(2020, 2);
  const room = findOpenRoomCenter(world.dungeon);
  world.enemies = [];
  world.projectiles = [];

  const doorId = 'tactical_test_door';
  world.dungeon.doors.push({
    id: doorId,
    gx: worldToGrid(room.x, world.dungeon.gridSize, world.dungeon.tileSize),
    gz: worldToGrid(room.z, world.dungeon.gridSize, world.dungeon.tileSize),
    x: room.x,
    y: room.y,
    z: room.z,
    axis: 'NS',
    open: false,
  });

  world.player.x = room.x - 2.0;
  world.player.z = room.z;
  world.player.y = room.y;

  // Closed door must block LOS
  assert.equal(
    hasDungeonLineOfSight(world.dungeon, room.x + 3.0, room.z, world.player.x, world.player.z),
    false,
    'Closed door must block enemy line of sight',
  );

  // Standing 2.0m away and backing away must NOT auto-open a door the player wants shut
  const door = world.dungeon.doors.find((d) => d.id === doorId)!;
  door.open = true;
  // Player presses [G] to slam door shut while standing 2.0m away
  const closeInput = emptyInput();
  closeInput.interactPressed = true;
  stepSimulation(world, closeInput, 1 / 60);
  assert.equal(door.open, false, 'Pressing interact near an open door must close it');

  // Next 10 frames standing still (not walking into door) must keep the door shut!
  for (let i = 0; i < 10; i++) {
    stepSimulation(world, emptyInput(), 1 / 60);
  }
  assert.equal(door.open, false, 'A door just closed by the player must NOT immediately auto-reopen on the next frame');

  // Projectile fired at closed door must stop at the door
  const hpBefore = world.player.hp;
  world.projectiles.push({
    id: world.nextProjectileId++,
    fromPlayer: false,
    kind: 'fireball',
    x: room.x + 2.6,
    y: room.y + 1.1,
    z: room.z,
    vx: -20,
    vy: 0,
    vz: 0,
    radius: 0.2,
    damage: 28,
    splashRadius: 0,
    life: 0,
    maxLife: 2.0,
    color: 0xff6633,
  });
  for (let i = 0; i < 20; i++) {
    stepSimulation(world, emptyInput(), 0.04);
  }
  assert.equal(world.player.hp, hpBefore, 'Closed door must block incoming enemy projectiles');
});

test('Scenario 1C: Pursuing enemy steers smoothly around a pillar instead of getting permanently wedged', () => {
  const world = makeDungeonWorld(3030, 2);
  const room = findOpenRoomCenter(world.dungeon);
  world.enemies = [];

  // Place a solid pillar dead-center between enemy and player
  world.dungeon.pillars.push({
    x: room.x,
    z: room.z,
    radius: 0.78,
    floorY: room.y,
    ceilingY: room.y + 4.5,
    biome: world.dungeon.primaryBiome,
    ruined: false,
  });

  world.player.x = room.x - 3.4;
  world.player.z = room.z;
  world.player.y = room.y;

  const orc = createEnemyFromSpec(
    world.nextEnemyId++,
    'ogre',
    room.x + 3.4,
    room.y,
    room.z,
    -Math.PI / 2,
    world.dungeon.depth,
  );
  orc.aiState = 'pursue';
  orc.lastKnownPlayerX = world.player.x;
  orc.lastKnownPlayerZ = world.player.z;
  world.enemies.push(orc);

  const startDist = Math.hypot(orc.x - world.player.x, orc.z - world.player.z);
  for (let i = 0; i < 160; i++) {
    stepSimulation(world, emptyInput(), 1 / 60);
  }
  const endDist = Math.hypot(orc.x - world.player.x, orc.z - world.player.z);

  assert.ok(
    endDist < startDist - 2.4,
    `Non-swarm enemy pursuing straight across a pillar must steer around it instead of wedging (startDist=${startDist.toFixed(2)}, endDist=${endDist.toFixed(2)})`,
  );
});

// =============================================================================
// SCENARIO 2: CORRIDOR CHOKEPOINTS, ENEMY SEPARATION & MELEE WINDUP DODGE
// =============================================================================
test('Scenario 2A: Pack of 5 enemies in a corridor chokepoint stay physically separated and inside walkable space', () => {
  const world = makeDungeonWorld(4040, 2);
  let choke = findCorridorChokepoint(world.dungeon);
  if (!choke) {
    // Fallback to another seed if rare open floor has no 1-tile choke
    for (let s = 4041; s < 4060 && !choke; s++) {
      world.dungeon = generateDungeon(s, 2);
      choke = findCorridorChokepoint(world.dungeon);
    }
  }
  assert.ok(choke, 'Generated dungeon must have a corridor chokepoint');
  world.enemies = [];

  const dirX = choke.axis === 'EW' ? 1 : 0;
  const dirZ = choke.axis === 'NS' ? 1 : 0;

  world.player.x = choke.x - dirX * 3.0;
  world.player.z = choke.z - dirZ * 3.0;
  world.player.y = sampleFloorHeight(world.dungeon, world.player.x, world.player.z);
  // Give player high HP so they survive holding the choke for 2 seconds
  world.player.maxHp = 999;
  world.player.hp = 999;

  for (let i = 0; i < 5; i++) {
    const ex = choke.x + dirX * (1.2 + i * 0.9);
    const ez = choke.z + dirZ * (1.2 + i * 0.9);
    const e = createEnemyFromSpec(
      world.nextEnemyId++,
      'hobgoblin',
      ex,
      sampleFloorHeight(world.dungeon, ex, ez),
      ez,
      0,
      world.dungeon.depth,
    );
    e.aiState = 'pursue';
    e.lastKnownPlayerX = world.player.x;
    e.lastKnownPlayerZ = world.player.z;
    world.enemies.push(e);
  }

  for (let i = 0; i < 120; i++) {
    stepSimulation(world, emptyInput(), 1 / 60);
  }

  // Check pairwise enemy separation — enemies must NOT stack onto the exact same coordinate!
  let minPairRatio = Infinity;
  for (let i = 0; i < world.enemies.length; i++) {
    for (let j = i + 1; j < world.enemies.length; j++) {
      const a = world.enemies[i];
      const b = world.enemies[j];
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      const ratio = d / (a.radius + b.radius);
      if (ratio < minPairRatio) minPairRatio = ratio;
    }
  }
  assert.ok(
    minPairRatio >= 0.72,
    `Chokepoint enemies must not stack on top of each other (minPairRatio=${minPairRatio.toFixed(2)})`,
  );

  // Check none were pushed into a solid corridor wall tile
  for (const e of world.enemies) {
    const tile = getTile(
      world.dungeon,
      worldToGrid(e.x, world.dungeon.gridSize, world.dungeon.tileSize),
      worldToGrid(e.z, world.dungeon.gridSize, world.dungeon.tileSize),
    );
    assert.ok(tile && !tile.solid, `Enemy ${e.id} must remain on a walkable tile after chokepoint separation`);
  }
});

test('Scenario 2B: Enemy melee strike cannot hit through a solid pillar or after player backs cleanly out of reach', () => {
  const world = makeDungeonWorld(4545, 2);
  const room = findOpenRoomCenter(world.dungeon);
  world.enemies = [];

  world.player.x = room.x - 2.0;
  world.player.z = room.z;
  world.player.y = room.y;
  world.player.yaw = -Math.PI / 2; // fwdX = -sin(-PI/2) = +1 (facing +X toward enemy)

  const foe = createEnemyFromSpec(
    world.nextEnemyId++,
    'hobgoblin',
    room.x,
    room.y,
    room.z,
    -Math.PI / 2,
    world.dungeon.depth,
  );
  foe.aiState = 'windup';
  foe.stateTimer = 0.2;
  foe.hasDealtStrikeDamage = false;
  world.enemies.push(foe);

  const hpBefore = world.player.hp;
  // Player backs straight away from the windup!
  const backInput = emptyInput();
  backInput.forward = -1;
  for (let i = 0; i < 30; i++) {
    stepSimulation(world, backInput, 1 / 60);
  }
  assert.equal(
    world.player.hp,
    hpBefore,
    'Backing cleanly away during an enemy melee windup must dodge the melee strike',
  );

  // Also verify an enemy melee strike CANNOT connect straight through a solid stone pillar
  world.player.x = room.x - 1.5;
  world.player.z = room.z;
  world.player.vx = 0;
  world.player.vz = 0;
  foe.x = room.x + 1.5;
  foe.z = room.z;
  foe.aiState = 'strike';
  foe.stateTimer = 0.14;
  foe.hasDealtStrikeDamage = false;
  world.dungeon.pillars.push({
    x: room.x,
    z: room.z,
    radius: 0.72,
    floorY: room.y,
    ceilingY: room.y + 4.5,
    biome: world.dungeon.primaryBiome,
    ruined: false,
  });
  const hpBeforePillarStrike = world.player.hp;
  for (let i = 0; i < 12; i++) {
    stepSimulation(world, emptyInput(), 1 / 60);
  }
  assert.equal(
    world.player.hp,
    hpBeforePillarStrike,
    'Enemy melee strike must NEVER hit straight through a solid stone pillar',
  );
});

// =============================================================================
// SCENARIO 3: SIDESTEP DODGING PROJECTILES & POLEARM KITING
// =============================================================================
test('Scenario 3A: Perpendicular strafing cleanly sidesteps incoming Centaur arrows and Pyro fireballs at mid-range', () => {
  const world = makeDungeonWorld(5050, 2);
  const room = findOpenRoomCenter(world.dungeon);
  world.enemies = [];
  world.projectiles = [];

  world.player.x = room.x;
  world.player.z = room.z + 5.0;
  world.player.y = room.y;
  world.player.yaw = 0; // facing -Z toward shooter

  const hpBefore = world.player.hp;
  // Spawn a Centaur arrow (23 m/s) 11m away aimed straight at the player
  world.projectiles.push({
    id: world.nextProjectileId++,
    fromPlayer: false,
    kind: 'arrow',
    x: room.x,
    y: room.y + 1.15,
    z: room.z - 6.0,
    vx: 0,
    vy: 0,
    vz: ENEMY_SPECS.centaur.projectileSpeed ?? 23,
    radius: 0.16,
    damage: 24,
    splashRadius: 0,
    life: 0,
    maxLife: 2.0,
    color: 0xffe0a3,
  });

  // Player strafes right immediately upon seeing the incoming arrow
  const strafeInput = emptyInput();
  strafeInput.strafe = 1;
  for (let i = 0; i < 50; i++) {
    stepSimulation(world, strafeInput, 1 / 60);
  }
  assert.equal(world.player.hp, hpBefore, 'Strafing perpendicular to an incoming Centaur arrow at 11m must dodge it cleanly');
});

test('Scenario 3B: Polearm extended reach skewers approaching foes outside short melee range with Anti-Charge bonus', () => {
  const world = makeDungeonWorld(5151, 2);
  const room = findOpenRoomCenter(world.dungeon);
  world.enemies = [];

  addItemToInventory(world.player, 'glaiveOfReach', 1);
  assert.equal(equipItem(world, 'glaiveOfReach'), true, 'Must equip glaiveOfReach polearm');

  world.player.x = room.x;
  world.player.z = room.z;
  world.player.y = room.y;
  world.player.yaw = 0; // facing -Z

  const chargingFoe = createEnemyFromSpec(
    world.nextEnemyId++,
    'hobgoblin',
    room.x,
    room.y,
    room.z - 3.1, // Outside hobgoblin reach (2.3m), inside glaive reach!
    0,
    world.dungeon.depth,
  );
  chargingFoe.aiState = 'pursue';

  const idleFoe = createEnemyFromSpec(
    world.nextEnemyId++,
    'hobgoblin',
    room.x,
    room.y,
    room.z - 3.1,
    0,
    world.dungeon.depth,
  );
  idleFoe.aiState = 'recovery';

  const spec: SwingSpec = {
    kind: 'thrust',
    label: 'Thrust',
    windup: 0.1,
    active: 0.1,
    recovery: 0.15,
    damageMult: 1.0,
    reachBonus: 0.2,
    arcBonus: 0,
    knockbackMult: 1.0,
    staggerPower: 0.5,
  };
  const antiChargeRes = evaluateWeaponHit(world.player, chargingFoe, spec, room.y);
  const normalRes = evaluateWeaponHit(world.player, idleFoe, spec, room.y);

  assert.equal(antiChargeRes.hit, true, 'Polearm must hit enemy at 3.1m spacing');
  assert.ok(
    antiChargeRes.damage > normalRes.damage,
    `Polearm anti-charge damage (${antiChargeRes.damage}) must exceed non-charging hit (${normalRes.damage})`,
  );
});

// =============================================================================
// SCENARIO 4: STEALTH [Z], REAR BLINDSPOT, AMBUSH STAB & LIGNIFICATION ROOT
// =============================================================================
test('Scenario 4A: Stealth [Z] lowers sneak speed, grants rear blindspot into dagger range, and triggers massive Ambush Stab', () => {
  const world = makeDungeonWorld(6060, 2);
  const room = findOpenRoomCenter(world.dungeon);
  world.enemies = [];

  addItemToInventory(world.player, 'shortSword', 1);
  assert.equal(equipItem(world, 'shortSword'), true, 'Must equip Short Blade shortSword');

  // Verify Stealth [Z] toggle reduces movement speed compared to normal run
  assert.equal(world.player.stealthMode, false);
  toggleStealthMode(world);
  assert.equal(world.player.stealthMode, true, 'toggleStealthMode must engage stealthMode');

  world.player.x = room.x;
  world.player.z = room.z;
  world.player.y = room.y;
  world.player.yaw = 0; // facing -Z

  const walkInput = emptyInput();
  walkInput.forward = 1;
  for (let i = 0; i < 20; i++) {
    stepSimulation(world, walkInput, 1 / 60);
  }
  const sneakSpeed = Math.hypot(world.player.vx, world.player.vz);
  assert.ok(
    sneakSpeed < PLAYER_RUN_SPEED * 0.82 && sneakSpeed > PLAYER_RUN_SPEED * 0.45,
    `Stealth [Z] should slow player to a deliberate sneak pace (got ${sneakSpeed.toFixed(2)} vs run ${PLAYER_RUN_SPEED})`,
  );

  // Place a patrolling enemy patrolling East (+X) and sneak up behind its back from the West (-X) at 2.4m (dagger reach!)
  world.player.x = room.x - 2.4;
  world.player.z = room.z;
  world.player.vx = 0;
  world.player.vz = 0;
  world.player.yaw = -Math.PI / 2; // facing +X toward enemy's back

  const target = createEnemyFromSpec(
    world.nextEnemyId++,
    'hobgoblin',
    room.x,
    room.y,
    room.z,
    Math.PI / 2, // facing +X (patrolling East, away from player at -X)
    world.dungeon.depth,
  );
  target.aiState = 'patrol';
  target.patrolDir = 1; // walks +X (East), keeping player squarely in rear blindspot!
  target.homeX = target.x;
  target.homeZ = target.z;
  world.enemies.push(target);

  // Step a few ticks — sneaking behind a patrolling enemy's back at 2.4m (dagger range!) must stay UNDETECTED
  for (let i = 0; i < 6; i++) {
    stepSimulation(world, emptyInput(), 1 / 60);
  }
  assert.equal(
    target.canSeePlayer,
    false,
    'Sneaking [Z] behind a patrolling enemy at 2.4m (dagger reach) must NOT be auto-spotted by 360-degree vision or 4.5m floor!',
  );
  assert.equal(target.aiState, 'patrol', 'Unaware patrolling foe must remain in patrol state before ambush strike');

  // Compare Dagger ambush stab vs. normal face-to-face hit
  const stabSpec: SwingSpec = {
    kind: 'slashLeft',
    label: 'Stab',
    windup: 0.08,
    active: 0.09,
    recovery: 0.12,
    damageMult: 1.0,
    reachBonus: 0,
    arcBonus: 0,
    knockbackMult: 0.8,
    staggerPower: 0.4,
  };
  const ambushHit = evaluateWeaponHit(world.player, target, stabSpec, room.y);

  // Now alert the enemy and drop stealth for baseline comparison
  world.player.stealthMode = false;
  target.aiState = 'pursue';
  target.canSeePlayer = true;
  const openHit = evaluateWeaponHit(world.player, target, stabSpec, room.y);

  assert.equal(ambushHit.hit, true, 'Dagger ambush strike must connect at 2.4m');
  assert.ok(
    ambushHit.damage >= openHit.damage * 2.2,
    `Short Blade stealth ambush stab (${ambushHit.damage}) must deal >= 2.2x normal open-combat hit (${openHit.damage})`,
  );
});

test('Scenario 4B: Lignification (Tree Form) physically roots the player in place', () => {
  const world = makeDungeonWorld(6161, 2);
  const room = findOpenRoomCenter(world.dungeon);
  world.enemies = [];

  world.player.x = room.x;
  world.player.z = room.z;
  world.player.y = room.y;
  applyStatus(world.player, 'lignification', 12.0);

  const moveInput = emptyInput();
  moveInput.forward = 1;
  moveInput.jumpPressed = true;
  for (let i = 0; i < 30; i++) {
    stepSimulation(world, moveInput, 1 / 60);
  }
  const movedDist = Math.hypot(world.player.x - room.x, world.player.z - room.z);
  assert.ok(
    movedDist < 0.05,
    `Lignification (Tree Form) must root player in place (moved ${movedDist.toFixed(3)}m)`,
  );
});

// =============================================================================
// SCENARIO 5: SOLID OBSTACLES, AERIAL CRIT VERTICALITY & NAMED UNIQUE FIGHT
// =============================================================================
test('Scenario 5A: Solid dungeon obstacles block movement and aerial jump attacks trigger Aerial Crit', () => {
  const world = makeDungeonWorld(7070, 2);
  const room = findOpenRoomCenter(world.dungeon);
  world.enemies = [];

  // Place a solid altar and verify resolveDungeonCollisions blocks walking into its center
  world.dungeon.altars.push({
    id: 'test_altar',
    godId: 'okawaru',
    x: room.x,
    y: room.y,
    z: room.z,
    roomId: 0,
  });
  const res = resolveDungeonCollisions(world.dungeon, room.x + 0.1, room.z, room.y, PLAYER_RADIUS);
  const distFromAltar = Math.hypot(res.x - room.x, res.z - room.z);
  assert.ok(
    distFromAltar >= PLAYER_RADIUS + 0.8,
    `Solid dungeon altar must push player outside collider (got dist=${distFromAltar.toFixed(2)})`,
  );

  // Aerial crit check: jumping above AERIAL_CRIT_HEIGHT triggers aerialCrit = true
  world.player.x = room.x - 2.0;
  world.player.z = room.z;
  world.player.y = room.y + AERIAL_CRIT_HEIGHT + 0.35;
  world.player.grounded = false;
  world.player.yaw = -Math.PI / 2; // facing +X

  const dummy = createEnemyFromSpec(
    world.nextEnemyId++,
    'hobgoblin',
    room.x,
    room.y,
    room.z,
    0,
    world.dungeon.depth,
  );
  const spec: SwingSpec = {
    kind: 'slashLeft',
    label: 'Air Slash',
    windup: 0.1,
    active: 0.1,
    recovery: 0.12,
    damageMult: 1.0,
    reachBonus: 0.2,
    arcBonus: 0.2,
    knockbackMult: 1.0,
    staggerPower: 0.5,
  };
  const airHit = evaluateWeaponHit(world.player, dummy, spec, room.y);
  assert.equal(airHit.hit, true, 'Aerial strike should connect');
  assert.equal(airHit.aerialCrit, true, 'Airborne strike above AERIAL_CRIT_HEIGHT must trigger aerialCrit');
});

test('Scenario 5B: Named Unique boss fights cleanly and drops guaranteed signature loot on defeat', () => {
  const world = makeDungeonWorld(8080, 3);
  const room = findOpenRoomCenter(world.dungeon);
  world.enemies = [];
  world.loots = [];

  const sigmund = DCSS_NAMED_UNIQUES.find((u) => u.id === 'sigmund') ?? DCSS_NAMED_UNIQUES[0];
  assert.ok(sigmund, 'DCSS Named Uniques catalog must be populated');

  const boss = createEnemyFromSpec(
    world.nextEnemyId++,
    sigmund.baseArchetype,
    room.x + 1.8,
    room.y,
    room.z,
    -Math.PI / 2,
    world.dungeon.depth,
  );
  boss.name = `${sigmund.name.toUpperCase()} — ${sigmund.title.toUpperCase()}`;
  boss.isBoss = true;
  boss.isNamedUnique = true;
  boss.uniqueId = sigmund.id;
  boss.guaranteedDropId = sigmund.guaranteedDropId;
  boss.hp = 12; // low HP so a single tactical strike finishes the duel
  world.enemies.push(boss);

  world.player.x = room.x;
  world.player.z = room.z;
  world.player.y = room.y;
  world.player.yaw = -Math.PI / 2; // facing +X toward boss

  const atkInput = emptyInput();
  atkInput.attackPressed = true;
  atkInput.attackHeld = true;
  for (let i = 0; i < 35; i++) {
    stepSimulation(world, i === 0 ? atkInput : emptyInput(), 1 / 60);
  }

  assert.equal(boss.aiState, 'dead', 'Named Unique boss should die cleanly when HP reaches 0');
  if (sigmund.guaranteedDropId && ITEMS[sigmund.guaranteedDropId]) {
    const droppedOrLooted =
      world.loots.some((l) => l.itemId === sigmund.guaranteedDropId) ||
      world.player.inventory.some((inv) => inv.itemId === sigmund.guaranteedDropId);
    assert.equal(
      droppedOrLooted,
      true,
      `Defeating Named Unique ${sigmund.name} must drop guaranteed item ${sigmund.guaranteedDropId}`,
    );
  }
});
