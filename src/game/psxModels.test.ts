import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import {
  ANIMAL_PRESETS,
  COURT_NPC_PRESETS,
  MONSTER_PRESETS,
  TOWN_NPC_PRESETS,
  buildPsxAnimalRig,
  buildPsxHumanoidRig,
  buildPsxMonsterRig,
  computeTightSpriteBounds,
  getCompassHeading,
  resolveAnimalPreset,
  resolveCitizenPreset,
  resolveCourtPreset,
  resolveMonsterPreset,
  resolveTownNpcPreset,
} from './psxModels';
import type { EnemyArchetype, TownNpcRole } from './types';

function countMeshes(obj: THREE.Object3D): number {
  let count = 0;
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) count++;
  });
  return count;
}

test('getCompassHeading maps camera yaw accurately to 8 cardinal bearings', () => {
  assert.equal(getCompassHeading(0).label, 'N');
  assert.equal(getCompassHeading(-Math.PI / 4).label, 'NE');
  assert.equal(getCompassHeading(-Math.PI / 2).label, 'E');
  assert.equal(getCompassHeading((-3 * Math.PI) / 4).label, 'SE');
  assert.equal(getCompassHeading(Math.PI).label, 'S');
  assert.equal(getCompassHeading((3 * Math.PI) / 4).label, 'SW');
  assert.equal(getCompassHeading(Math.PI / 2).label, 'W');
  assert.equal(getCompassHeading(Math.PI / 4).label, 'NW');
});

test('all 108 townsfolk, animal, and monster sprite URLs exist on disk in public/sprites', () => {
  const publicDir = path.resolve(process.cwd(), 'public');
  const checkedUrls = new Set<string>();

  for (const role of Object.keys(TOWN_NPC_PRESETS) as TownNpcRole[]) {
    checkedUrls.add(TOWN_NPC_PRESETS[role].male.spriteUrl);
    checkedUrls.add(TOWN_NPC_PRESETS[role].female.spriteUrl);
  }
  for (const preset of Object.values(COURT_NPC_PRESETS)) {
    checkedUrls.add(preset.spriteUrl);
  }
  for (let v = 0; v < 22; v++) {
    checkedUrls.add(resolveCitizenPreset(v, false).spriteUrl);
  }
  for (const sp of ['cat', 'dog'] as const) {
    for (const preset of ANIMAL_PRESETS[sp]) {
      checkedUrls.add(preset.spriteUrl);
    }
  }
  for (const arch of Object.keys(MONSTER_PRESETS) as EnemyArchetype[]) {
    checkedUrls.add(MONSTER_PRESETS[arch].spriteUrl);
  }

  assert.equal(checkedUrls.size, 108, `Expected 108 unique sprite assets, got ${checkedUrls.size}`);
  for (const url of checkedUrls) {
    const abs = path.join(publicDir, url.replace(/^\//, ''));
    assert.ok(fs.existsSync(abs), `Missing sprite PNG on disk: ${url}`);
  }
});

test('computeTightSpriteBounds strips transparent margins and bottom drop-shadow rows', () => {
  const w = 48;
  const h = 64;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 6; y < 56; y++) {
    for (let x = 14; x <= 34; x++) {
      const idx = (y * w + x) * 4;
      rgba[idx] = 180;
      rgba[idx + 1] = 120;
      rgba[idx + 2] = 90;
      rgba[idx + 3] = 255;
    }
  }
  // Flat dark ground shadow line across rows 56..57
  for (let y = 56; y <= 57; y++) {
    for (let x = 10; x <= 38; x++) {
      const idx = (y * w + x) * 4;
      rgba[idx] = 10;
      rgba[idx + 1] = 12;
      rgba[idx + 2] = 14;
      rgba[idx + 3] = 255;
    }
  }

  const bounds = computeTightSpriteBounds(rgba, w, h);
  assert.equal(bounds.minY, 6);
  assert.equal(bounds.maxY, 55, `Expected bottom shadow rows trimmed to 55, got ${bounds.maxY}`);
  assert.ok(bounds.minX <= 14 && bounds.maxX >= 34);
});

test('all 66 EnemyArchetypes, 36 townsfolk, and 6 animals construct multi-part articulated 3D rigs and animate cleanly', () => {
  const archetypes = Object.keys(MONSTER_PRESETS) as EnemyArchetype[];
  assert.equal(archetypes.length, 66);
  for (const arch of archetypes) {
    const preset = resolveMonsterPreset(arch);
    assert.ok(preset.spriteUrl.endsWith(`${arch}.png`));
    const rig = buildPsxMonsterRig(arch, 2.2);
    const meshes = countMeshes(rig.group);
    const minMeshes = preset.bodyPlan === 'slime' ? 4 : 6;
    assert.ok(meshes >= minMeshes, `Expected articulated multi-part monster (${arch}) with >=${minMeshes} meshes, got ${meshes}`);
    rig.animate(0.5, { mode: 'idle', phase: 0.2 });
    rig.animate(1.25, { mode: 'move', phase: 0.5 });
    rig.animate(1.5, { mode: 'windup', phase: 0.5 });
    rig.animate(1.75, { mode: 'hurt', phase: 0.5 });
    rig.animate(2.0, { mode: 'dead', phase: 0.5, deathProgress: 1 });
    rig.setTint(0xffb8d0, 0.5);
    rig.setEmissiveBoost(0xff4422, 0.5);
    rig.dispose();
  }

  for (const role of Object.keys(TOWN_NPC_PRESETS) as TownNpcRole[]) {
    for (const gender of ['male', 'female'] as const) {
      const rig = buildPsxHumanoidRig(resolveTownNpcPreset(role, gender));
      const meshes = countMeshes(rig.group);
      assert.ok(meshes >= 12, `Expected articulated townsfolk (${role}/${gender}) with >=12 meshes, got ${meshes}`);
      rig.animate(1.0, { mode: 'idle', phase: 0 });
      rig.animate(1.4, { mode: 'move', phase: 0.7 });
      rig.dispose();
    }
  }

  for (let v = 0; v < 22; v++) {
    const rig = buildPsxHumanoidRig(resolveCitizenPreset(v, false));
    assert.ok(countMeshes(rig.group) >= 12);
    rig.animate(0.8, { mode: 'move', phase: v * 0.3 });
    rig.dispose();
  }

  for (const kind of ['ruler', 'jester'] as const) {
    const rig = buildPsxHumanoidRig(resolveCourtPreset(kind, 'female'));
    assert.ok(countMeshes(rig.group) >= 12);
    rig.dispose();
  }

  for (const sp of ['cat', 'dog'] as const) {
    for (let v = 0; v < 3; v++) {
      const rig = buildPsxAnimalRig(resolveAnimalPreset(sp, v));
      const meshes = countMeshes(rig.group);
      assert.ok(meshes >= 10, `Expected 4-legged articulated animal (${sp}#${v}) with >=10 meshes, got ${meshes}`);
      rig.animate(1.0, { mode: 'move', phase: v });
      rig.dispose();
    }
  }
});

test('all 3D weapons, 3D shields, FirstPerson3DRig, and 3D player equipment doll build and animate cleanly', async () => {
  const { ITEMS } = await import('./content');
  const {
    FirstPerson3DRig,
    buildPlayerDollRig,
    buildShieldMesh3D,
    buildWeaponMesh3D,
  } = await import('./firstPerson3d');
  const { createWorld } = await import('./simulation');

  // Every weapon & shield in the item catalog produces a valid 3D mesh group
  const weapons = Object.values(ITEMS).filter((it) => it.category === 'weapon');
  const shields = Object.values(ITEMS).filter((it) => it.armourSlot === 'shield');
  assert.ok(weapons.length >= 25, `Expected >=25 weapons, got ${weapons.length}`);
  assert.ok(shields.length >= 5, `Expected >=5 shields, got ${shields.length}`);

  for (const w of weapons) {
    const built = buildWeaponMesh3D(w);
    assert.ok(countMeshes(built.group) >= 3, `Expected >=3 meshes for 3D weapon ${w.id}`);
    built.dispose();
  }
  for (const s of shields) {
    const built = buildShieldMesh3D(s);
    assert.ok(countMeshes(built.group) >= 3, `Expected >=3 meshes for 3D shield ${s.id}`);
    built.dispose();
  }

  // FirstPerson3DRig animates across swing & block states without throwing
  const world = createWorld(1996, 'fighter');
  const fpRig = new FirstPerson3DRig(16 / 9);
  for (const kind of ['slashRight', 'slashLeft', 'chop', 'thrust'] as const) {
    world.player.sword.kind = kind;
    for (const stage of ['windup', 'active', 'recovery', 'idle'] as const) {
      world.player.sword.stage = stage;
      world.player.sword.stageDuration = 0.2;
      world.player.sword.timer = 0.1;
      fpRig.update(world.player, 1.0, 0.016, stage === 'active' ? 0.2 : 0, 0.05);
    }
  }
  fpRig.setAspect(4 / 3);
  fpRig.dispose();

  // PlayerDoll3D visually adds gear meshes when fully equipped vs bare
  const bareDoll = buildPlayerDollRig(
    {
      weaponId: '',
      shieldId: null,
      headId: null,
      bodyId: null,
      legsId: null,
      cloakId: null,
      glovesId: null,
      bootsId: null,
      amuletId: null,
      ringId: null,
      ring2Id: null,
      talismanId: null,
      equippedSpellId: null,
    },
    1996,
  );
  const fullDoll = buildPlayerDollRig(
    {
      weaponId: weapons[0].id,
      shieldId: shields[0].id,
      headId: Object.values(ITEMS).find((i) => i.armourSlot === 'head')?.id ?? null,
      bodyId: Object.values(ITEMS).find((i) => i.armourSlot === 'body')?.id ?? null,
      legsId: Object.values(ITEMS).find((i) => i.armourSlot === 'legs')?.id ?? null,
      cloakId: Object.values(ITEMS).find((i) => i.armourSlot === 'cloak')?.id ?? null,
      glovesId: Object.values(ITEMS).find((i) => i.armourSlot === 'gloves')?.id ?? null,
      bootsId: Object.values(ITEMS).find((i) => i.armourSlot === 'boots')?.id ?? null,
      amuletId: Object.values(ITEMS).find((i) => i.category === 'amulet')?.id ?? null,
      ringId: Object.values(ITEMS).find((i) => i.category === 'ring')?.id ?? null,
      ring2Id: null,
      talismanId: null,
      equippedSpellId: null,
    },
    1996,
  );
  const bareCount = countMeshes(bareDoll.group);
  const fullCount = countMeshes(fullDoll.group);
  assert.ok(bareCount >= 12, `Expected >=12 meshes on bare player doll, got ${bareCount}`);
  assert.ok(fullCount > bareCount + 6, `Expected equipped player doll (${fullCount}) to have significantly more meshes than bare (${bareCount})`);
  bareDoll.dispose();
  fullDoll.dispose();
});

test('STAT_HELP and RESIST_HELP cover all displayed character stats and resistances', async () => {
  const { STAT_HELP, RESIST_HELP } = await import('../components/StatTooltip');
  for (const key of ['str', 'dex', 'int', 'ac', 'ev', 'sh', 'mr', 'charges', 'hp', 'xp', 'ammo'] as const) {
    assert.ok(STAT_HELP[key].title.length > 0, `Missing STAT_HELP title for ${key}`);
    assert.ok(STAT_HELP[key].description.length > 10, `Missing STAT_HELP description for ${key}`);
  }
  for (const key of ['rF', 'rC', 'rN', 'rE', 'rP', 'rCorr'] as const) {
    assert.ok(RESIST_HELP[key].title.length > 0, `Missing RESIST_HELP title for ${key}`);
    assert.ok(RESIST_HELP[key].description.length > 10, `Missing RESIST_HELP description for ${key}`);
  }
});

test('glowing 3D pickup models build and dispose cleanly for every item category', async () => {
  const { ITEMS } = await import('./content');
  const { buildPsxLoot3DModel } = await import('./psxLootModels');

  const seenCats = new Set<string>();
  for (const item of Object.values(ITEMS)) {
    if (seenCats.has(item.category) && item.category !== 'weapon' && item.category !== 'armour') continue;
    seenCats.add(item.category);
    const built = buildPsxLoot3DModel(item.id);
    assert.ok(countMeshes(built.group) >= 3, `Expected >=3 meshes for glowing 3D pickup ${item.id} (${item.category})`);
    assert.ok(built.glowMesh.isMesh, `Expected glowMesh for ${item.id}`);
    built.dispose();
  }
  assert.ok(seenCats.has('potion') && seenCats.has('weapon') && seenCats.has('armour') && seenCats.has('scroll'));
});

test('3D god shrine sculptures build for every deity and conjuring stores have unobstructed center aisle', async () => {
  const { GODS } = await import('./content');
  const { buildPsxGodShrineSculpture } = await import('./templeWorlds');

  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x666666 });
  const bronzeMat = new THREE.MeshLambertMaterial({ color: 0x998055 });
  const ironMat = new THREE.MeshLambertMaterial({ color: 0x33363b });
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xd9964a });

  for (const godId of Object.keys(GODS)) {
    if (godId === 'none') continue;
    const built = buildPsxGodShrineSculpture(godId as Exclude<keyof typeof GODS, 'none'>, stoneMat, bronzeMat, ironMat, emberMat, 1);
    assert.ok(countMeshes(built.group) >= 6, `Expected >=6 3D meshes on shrine sculpture for ${godId}`);
    for (const g of built.disposables) g.dispose();
  }
  stoneMat.dispose();
  bronzeMat.dispose();
  ironMat.dispose();
  emberMat.dispose();

  const { createWorld } = await import('./simulation');
  const { generateTavernLayout } = await import('./tavern');

  // Verify arcane/conjuring interior layouts across multiple seeds have zero blocking obstacle in center aisle
  for (const seed of [1996, 2024, 31337, 42424]) {
    const world = createWorld(seed, 'fighter');
    const arcaneBld = world.town.buildings.find((b) => b.shopKind === 'arcane');
    if (!arcaneBld) continue;
    const layout = generateTavernLayout(arcaneBld, world.currentSettlement, seed, 1);
    const blockingCenter = layout.obstacles.filter(
      (ob) => ob.kind !== 'bar' && Math.abs(ob.x) < 1.5 && ob.z > -2.5 && ob.z < 4.5,
    );
    assert.equal(
      blockingCenter.length,
      0,
      `Expected no center-aisle blocking obstacle in arcane store (seed ${seed}), found: ${blockingCenter.map((o) => o.id).join(', ')}`,
    );
  }
});

test('all 18 3D projectiles and 3D NPC quest exclamation/question badges build and dispose cleanly', async () => {
  const { buildPsxProjectile3DModel, buildPsxQuestBadge3D } = await import('./psxLootModels');
  const kinds = [
    'arrow',
    'heavyBolt',
    'magicDart',
    'fireball',
    'frostShard',
    'ironShot',
    'acidGlob',
    'smiteOrb',
    'painBolt',
    'gazeBolt',
    'venomBolt',
    'lightningBolt',
    'spiritBlade',
    'iceblast',
    'mindburst',
    'thrownRock',
    'thrownJavelin',
    'thrownBomb',
  ] as const;

  for (const kind of kinds) {
    const model = buildPsxProjectile3DModel(kind, kind === 'fireball' || kind === 'iceblast');
    assert.ok(countMeshes(model.group) >= 2, `Expected >=2 3D meshes for projectile ${kind}`);
    assert.ok(model.glowMesh.isMesh, `Expected glowMesh for projectile ${kind}`);
    model.dispose();
  }

  const badge = buildPsxQuestBadge3D();
  assert.ok(countMeshes(badge.group) >= 8, 'Expected multi-part 3D exclamation & question mark meshes');
  badge.setMode('available');
  badge.animate(1.0, 0.2);
  badge.setMode('active');
  badge.animate(2.0, 0.4);
  badge.setMode('turnIn');
  badge.animate(3.0, 0.6);
  badge.dispose();
});

test('3D player doll randomizes across runs, supports women, and equipping boots never changes belt color', async () => {
  const { ITEMS } = await import('./content');
  const { buildPlayerDollRig } = await import('./firstPerson3d');

  const emptyEquip = {
    weaponId: '',
    shieldId: null,
    headId: null,
    bodyId: null,
    legsId: null,
    cloakId: null,
    glovesId: null,
    bootsId: null,
    amuletId: null,
    ringId: null,
    ring2Id: null,
    talismanId: null,
    equippedSpellId: null,
  };

  // Verify varied appearances and both female & male builds across seeds
  const signatures = new Set<string>();
  const genders = new Set<string>();
  for (const seed of [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010]) {
    const rig = buildPlayerDollRig(emptyEquip, seed);
    genders.add(String(rig.group.userData.gender));
    signatures.add(
      `${rig.group.userData.gender}|${rig.group.userData.skinColor}|${rig.group.userData.hairColor}|${rig.group.userData.hairStyle}|${rig.group.userData.baseTunicColor}`,
    );
    rig.dispose();
  }
  assert.ok(genders.has('female') && genders.has('male'), 'Expected both female and male dolls across seeds');
  assert.ok(signatures.size >= 6, `Expected randomized doll variety across runs, got ${signatures.size} unique looks`);

  // Verify equipping bright boots NEVER alters the waist belt color
  const bootItems = Object.values(ITEMS).filter((it) => it.armourSlot === 'boots');
  assert.ok(bootItems.length >= 2, 'Expected multiple boot items in catalog');

  const bareRig = buildPlayerDollRig(emptyEquip, 1996, 'female');
  const bareBelt = bareRig.group.getObjectByName('dollBelt') as THREE.Mesh | undefined;
  assert.ok(bareBelt, 'Expected dollBelt mesh on player doll');
  const bareBeltHex = (bareBelt.material as THREE.MeshStandardMaterial).color.getHex();
  bareRig.dispose();

  for (const boot of bootItems) {
    const bootedRig = buildPlayerDollRig({ ...emptyEquip, bootsId: boot.id }, 1996, 'female');
    const bootedBelt = bootedRig.group.getObjectByName('dollBelt') as THREE.Mesh | undefined;
    assert.ok(bootedBelt, `Expected dollBelt mesh with boots ${boot.id}`);
    const bootedBeltHex = (bootedBelt.material as THREE.MeshStandardMaterial).color.getHex();
    assert.equal(
      bootedBeltHex,
      bareBeltHex,
      `Equipping boots "${boot.name}" must NOT alter belt color (${bootedBeltHex.toString(16)} !== ${bareBeltHex.toString(16)})`,
    );
    bootedRig.dispose();
  }
});

test('dungeon vault chests never spawn at or within 4.0m of any pillar across seeds and depths', async () => {
  const { generateDungeon, getTile, worldToGrid } = await import('./dungeon');

  for (const [seed, depth] of [
    [1996, 1],
    [1996, 4],
    [2025, 2],
    [4242, 3],
    [7777, 5],
    [9991, 6],
    [12345, 2],
    [31337, 6],
    [54321, 3],
    [88888, 4],
    [91001, 5],
    [65432, 7],
  ]) {
    const d = generateDungeon(seed, depth, false);
    for (const vc of d.vaultChests) {
      const gx = worldToGrid(vc.x, d.gridSize, d.tileSize);
      const gz = worldToGrid(vc.z, d.gridSize, d.tileSize);
      const tile = getTile(d, gx, gz);
      assert.ok(tile && !tile.solid, `Chest ${vc.id} (seed ${seed} D:${depth}) must not be on a solid tile`);
      for (const p of d.pillars) {
        const dist = Math.hypot(p.x - vc.x, p.z - vc.z);
        assert.ok(
          dist >= 4.0,
          `Chest ${vc.id} (seed ${seed} D:${depth}) spawned too close to a pillar (${dist.toFixed(2)}m < 4.0m)`,
        );
      }
    }
  }
});

test('town stalls and props have solid colliders that push the player out and never trap playerSpawn', async () => {
  const { createWorld } = await import('./simulation');
  const { resolveTownPropCollisions } = await import('./town');

  const world = createWorld(1996, 'fighter');
  const town = world.town;
  assert.ok(Array.isArray(town.colliders) && town.colliders.length > 0, 'Expected town colliders to be populated');

  // Verify playerSpawn is never inside a prop collider
  const spawnCheck = resolveTownPropCollisions(town, town.playerSpawn.x, town.playerSpawn.z, 0.42);
  assert.ok(
    Math.hypot(spawnCheck.x - town.playerSpawn.x, spawnCheck.z - town.playerSpawn.z) < 0.01,
    'playerSpawn must not be overlapped by any town prop collider',
  );

  // Verify every OBB (market stalls, carts, benches, graves) pushes out a player placed at its center
  const obbs = town.colliders.filter((c) => c.kind === 'obb');
  assert.ok(obbs.length > 0, 'Expected OBB colliders for stalls/carts/benches');
  for (const obb of obbs) {
    const out = resolveTownPropCollisions(town, obb.x, obb.z, 0.42);
    const moved = Math.hypot(out.x - obb.x, out.z - obb.z);
    assert.ok(moved >= Math.min(obb.halfW, obb.halfD) + 0.35, `OBB collider at (${obb.x},${obb.z}) did not push player out (moved=${moved.toFixed(2)})`);
  }

  // Verify circle colliders (braziers, wells, barrels, lanterns, trees) push out a player placed at center
  const circles = town.colliders.filter((c) => c.kind === 'circle');
  assert.ok(circles.length > 0, 'Expected circle colliders for braziers/wells/trees');
  for (const cir of circles.slice(0, 8)) {
    const out = resolveTownPropCollisions(town, cir.x + 0.05, cir.z, 0.42);
    const dist = Math.hypot(out.x - cir.x, out.z - cir.z);
    assert.ok(dist >= cir.radius + 0.41, `Circle collider did not push player outside radius+playerRadius (${dist.toFixed(2)})`);
  }
});

test('monsters, townsfolk, animals, and dungeon item pickups are self-lit so they never black out in dark areas', async () => {
  const { buildPsxLoot3DModel } = await import('./psxLootModels');

  const checkSelfLit = (group: THREE.Object3D, label: string) => {
    let lambertCount = 0;
    let litCount = 0;
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mat = (obj as THREE.Mesh).material;
        if (mat instanceof THREE.MeshLambertMaterial) {
          lambertCount++;
          if (mat.emissiveIntensity >= 0.75) litCount++;
        }
      }
    });
    assert.ok(lambertCount > 0, `${label}: expected MeshLambertMaterial meshes`);
    assert.equal(litCount, lambertCount, `${label}: expected all ${lambertCount} MeshLambertMaterials to be self-lit (>=0.75), got ${litCount}`);
  };

  const monster = buildPsxMonsterRig('goblin', 2.0);
  checkSelfLit(monster.group, 'Monster rig');
  monster.setEmissiveBoost(0, 0);
  checkSelfLit(monster.group, 'Monster rig after setEmissiveBoost(0,0)');
  monster.dispose();

  const npc = buildPsxHumanoidRig(resolveTownNpcPreset('merchant', 'female'));
  checkSelfLit(npc.group, 'Townsfolk NPC rig');
  npc.dispose();

  const animal = buildPsxAnimalRig(resolveAnimalPreset('cat', 0));
  checkSelfLit(animal.group, 'Town animal rig');
  animal.dispose();

  const pickup = buildPsxLoot3DModel('long_sword');
  checkSelfLit(pickup.group, 'Dungeon loot 3D pickup');
  pickup.dispose();
});

test('patrolling dungeon monsters animate walking whenever moving and travel options use concise labels', async () => {
  const { pickSentinelPose } = await import('./sprites');
  const { computeTravelOptions, getStartingSettlement } = await import('./world');

  const patrollingEnemy = {
    aiState: 'patrol',
    hurtFlash: 0,
    vx: 1.7,
    vz: 0,
  } as unknown as Parameters<typeof pickSentinelPose>[0];
  assert.equal(pickSentinelPose(patrollingEnemy), 'move', 'Patrolling enemy with vx=1.7 must use move walk pose');

  const stillEnemy = {
    aiState: 'patrol',
    hurtFlash: 0,
    vx: 0,
    vz: 0,
  } as unknown as Parameters<typeof pickSentinelPose>[0];
  assert.equal(pickSentinelPose(stillEnemy), 'idle', 'Stationary patrolling enemy must use idle pose');

  const home = getStartingSettlement(1996);
  const dest = { ...home, id: 'dest', wx: home.wx + 120, wz: home.wz + 40 };
  const opts = computeTravelOptions(home, dest, 0);
  assert.deepEqual(
    opts.map((o) => o.label),
    ['On Foot', 'Caravan', 'Coach', 'Barge'],
  );
});

test('every Plan-J monster archetype has a strictly unique alien/hellish 3D visage and self-lit distinct silhouette', async () => {
  const { getMonsterBodyTraits, getMonsterVisageId } = await import('./monsterVisages');
  const planJArchetypes: EnemyArchetype[] = [
    'deepElfPyro',
    'crimsonImp',
    'orcWarrior',
    'orcPriest',
    'orcWizard',
    'goblin',
    'hobgoblin',
    'gnoll',
    'skeleton',
    'paleStrider',
    'ogre',
    'twoHeadedOgre',
    'troll',
    'deepTroll',
    'cultAcolyte',
    'cultHierophant',
    'vampire',
    'deathKnight',
    'dreadCaptain',
    'magmaWarden',
    'gargoyle',
    'stoneGiant',
    'fireGiant',
    'frostGiant',
    'vaultTitan',
    'ashSeraph',
    'saltGlassSeraph',
    'brimstoneFiend',
    'iceFiend',
    'abyssalExecutioner',
    'gigaDread',
    'wraith',
    'hollowSaint',
    'necromancer',
    'ancientLich',
    'obsidianLich',
    'redTransmigrant',
    'voidSovereign',
    'swampHag',
    'spriggan',
    'plagueColossus',
  ];

  const seenVisages = new Set<string>();
  for (const arch of planJArchetypes) {
    const visage = getMonsterVisageId(arch);
    assert.ok(!seenVisages.has(visage), `Duplicate monster visage "${visage}" reused by ${arch}`);
    seenVisages.add(visage);

    const rig = buildPsxMonsterRig(arch, 2.2);
    assert.ok(countMeshes(rig.group) >= 12, `Expected rich 3D rig for ${arch}`);
    rig.animate(0.6, { mode: 'idle', phase: 0.1 });
    rig.animate(1.1, { mode: 'move', phase: 0.2 });
    rig.animate(1.6, { mode: 'windup', phase: 0.3 });
    rig.animate(2.1, { mode: 'cast', phase: 0.4 });
    rig.dispose();
  }

  // Deep Elf Pyro, Orc Warrior, and Crimson Imp must have completely distinct visages & body silhouettes
  const pyro = getMonsterBodyTraits('deepElfPyro');
  const orc = getMonsterBodyTraits('orcWarrior');
  const imp = getMonsterBodyTraits('crimsonImp');
  assert.notEqual(pyro.visage, orc.visage);
  assert.notEqual(pyro.visage, imp.visage);
  assert.notEqual(orc.visage, imp.visage);
  assert.notEqual(pyro.legStyle, imp.legStyle);
  assert.notEqual(pyro.backFeature, orc.backFeature);
});

test('3D fireplaces use pure 3D meshes (no 2D sprites), wall paintings have >=12 themes, and shelf curios have >=16 multi-part 3D props', async () => {
  const {
    ALL_SHELF_CURIO_KINDS,
    ALL_WALL_PAINTING_THEMES,
    buildFireplace3D,
    buildShelfCurio3D,
    selectWallPaintingThemes,
  } = await import('./interiorDecor');

  assert.ok(ALL_WALL_PAINTING_THEMES.length >= 12, `Expected >= 12 painting themes, got ${ALL_WALL_PAINTING_THEMES.length}`);
  assert.ok(ALL_SHELF_CURIO_KINDS.length >= 16, `Expected >= 16 shelf curio kinds, got ${ALL_SHELF_CURIO_KINDS.length}`);

  const chosen = selectWallPaintingThemes('tavern', 1996, 4);
  assert.equal(chosen.length, 4);
  assert.equal(new Set(chosen).size, 4, 'Selected paintings in a room should be distinct');

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const makeMat = (hex: number) => {
    const m = new THREE.MeshLambertMaterial({ color: hex });
    mats.push(m);
    return m;
  };
  const fpMats = {
    stoneMat: makeMat(0x5a5852),
    oakDarkMat: makeMat(0x4a3423),
    oakMidMat: makeMat(0x6b4b32),
    ironMat: makeMat(0x3a3e44),
    brassMat: makeMat(0xb89648),
    emberMat: makeMat(0xff6b2b),
    candleGlowMat: makeMat(0xffd27a),
    sootMat: makeMat(0x1b1918),
    flameOuterMat: makeMat(0xff7722),
    flameInnerMat: makeMat(0xffe066),
  };

  for (const isForge of [false, true]) {
    const fp = buildFireplace3D(-6.5, 0, 2.4, 1.2, 4.2, 'E', isForge, fpMats, geos, 42);
    let spriteCount = 0;
    fp.group.traverse((child) => {
      if (child instanceof THREE.Sprite) spriteCount++;
    });
    assert.equal(spriteCount, 0, `3D fireplace (forge=${isForge}) must not use 2D THREE.Sprite`);
    assert.ok(countMeshes(fp.group) >= 18, `Expected rich multi-part 3D fireplace (forge=${isForge})`);
    fp.update(1.25);
  }

  const curioMats = {
    oakDarkMat: fpMats.oakDarkMat,
    oakMidMat: fpMats.oakMidMat,
    oakLightMat: makeMat(0x8c6848),
    stoneMat: fpMats.stoneMat,
    ironMat: fpMats.ironMat,
    steelMat: makeMat(0xa8b0ba),
    brassMat: fpMats.brassMat,
    candleGlowMat: fpMats.candleGlowMat,
    parchmentMat: makeMat(0xd6caa8),
    rugMat: makeMat(0x7c2a24),
    crystalMat: makeMat(0x60a5fa),
    potionRedMat: makeMat(0xef4444),
    potionGreenMat: makeMat(0x22c55e),
    potionBlueMat: makeMat(0x3b82f6),
    potionAmberMat: makeMat(0xf59e0b),
    pillowMat: makeMat(0xded5c5),
    blanketMat: makeMat(0x784438),
  };

  for (let i = 0; i < ALL_SHELF_CURIO_KINDS.length; i++) {
    const kind = ALL_SHELF_CURIO_KINDS[i];
    const prop = buildShelfCurio3D(kind, i + 7, curioMats, geos);
    assert.ok(countMeshes(prop) >= 2, `Expected multi-part 3D curio for ${kind}`);
  }

  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
});





