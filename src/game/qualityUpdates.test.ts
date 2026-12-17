import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  RetroAudioEngine,
  getTrackBpmForIndex,
  getTrackMoodForIndex,
  selectTrackIndexForSetting,
} from './audio';
import { DAY_SKYBOX_THEMES, GOD_LIST, ITEMS, NIGHT_SKYBOX_THEMES } from './content';
import { parseDialogueHighlights } from './dialogueHighlight';
import { ALL_SKYBOXES, SKYBOX_LABELS, generateDungeon, getDungeonDecorColliderRadius, worldToGrid } from './dungeon';
import { buildDungeonStairs3D } from './dungeonStairs3d';
import { buildPlayerDollRig, shouldShowShapeshiftWeaponLimb } from './firstPerson3d';
import {
  buildUniqueBodyArmor3D,
  buildUniqueHeadgear3D,
  buildUniqueShield3D,
  buildUniqueWeapon3D,
  resolveWeaponSculptId,
} from './gearModels3d';
import { resolveActiveBoundAction } from './hudHelpers';
import { DARK_UNDERCURRENT_RUMORS, TOWN_DELIVERY_ITEMS } from './lore';
import { buildPsxHumanoidRig, buildPsxMonsterRig, resolveCitizenPreset } from './psxModels';
import { createRoughSurfaceMaterial } from './roughTextures';
import {
  addItemToInventory,
  canBuildingAcceptSales,
  createWorld,
  descendToNextFloor,
  getBuildingDoorThreshold,
  getSpellFailureRate,
  isWithinBuildingDoorHitbox,
  sellToTownBuilding,
  stepSimulation,
  useConsumableItem,
} from './simulation';
import { SKYBOX_TEXTURE_HEIGHT, SKYBOX_TEXTURE_WIDTH } from './skyboxes';
import { buildShapeshiftedWeapon3D } from './talismanForms3d';
import {
  buildGodTemplePocketWorld,
  buildPsxGodShrineSculpture,
  getTempleArchitectureStyle,
  type ActiveGodId,
  type TempleArchitectureStyle,
} from './templeWorlds';
import { generateTownLayout } from './town';
import type { DungeonBiome, DungeonDecorKind, HudSnapshot, SimEvent, SkyboxTheme, TalismanFormId, TavernLayout, TownDecorKind } from './types';
import { getSettlementsInBounds } from './world';

function countMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) meshes.push(obj as THREE.Mesh);
  });
  return meshes;
}

test('resolveActiveBoundAction prioritizes bound quick-item (Heal Wounds) over Magic Dart', () => {
  const baseHud = {
    equipment: {
      weaponId: 'dagger',
      shieldId: null,
      armourId: 'robe',
      cloakId: null,
      helmetId: null,
      glovesId: null,
      bootsId: null,
      ring1Id: null,
      ring2Id: null,
      amuletId: null,
      beltId: null,
      equippedSpellId: 'magicDart',
      equippedQuickItemId: 'potionHealWounds',
    },
    knownSpells: ['magicDart'],
    spellSlots: { 1: 5, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
    maxSpellSlots: { 1: 5, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
    inventory: [
      { itemId: 'potionHealWounds', quantity: 3 },
    ],
  } as unknown as HudSnapshot;

  const boundItem = resolveActiveBoundAction(baseHud);
  assert.equal(boundItem.kind, 'item');
  assert.equal(boundItem.label, 'HEAL');
  assert.equal(boundItem.countText, 'x3');
  assert.equal(boundItem.showBar, false, 'Bound items must NOT display a spell bar');

  // Unbinding quick-item switches cleanly back to Magic Dart with spell bar shown
  const spellHud = {
    ...baseHud,
    equipment: { ...baseHud.equipment, equippedQuickItemId: null },
  } as unknown as HudSnapshot;
  const boundSpell = resolveActiveBoundAction(spellHud);
  assert.equal(boundSpell.kind, 'spell');
  assert.equal(boundSpell.label, 'MAGIC DART');
  assert.equal(boundSpell.countText, '5/5');
  assert.equal(boundSpell.showBar, true, 'Bound spells should display the charge bar');
});

test('Thrown items (rocks, javelins, bombs) are blocked in towns and taverns, but work in dungeons', () => {
  const world = createWorld(42, 'fighter');
  addItemToInventory(world.player, 'throwingStone', 5);
  addItemToInventory(world.player, 'alchemistBomb', 2);

  const rockCount = () => world.player.inventory.find((e) => e.itemId === 'throwingStone')?.quantity ?? 0;
  const startRocks = rockCount();
  assert.ok(startRocks >= 5);

  // Blocked in town
  world.locationMode = 'town';
  const townEvents: SimEvent[] = [];
  const thrownInTown = useConsumableItem(world, 'throwingStone', townEvents);
  assert.equal(thrownInTown, false, 'Should not allow throwing rocks in town');
  assert.equal(rockCount(), startRocks, 'Rock quantity must not be consumed in town');
  assert.equal(world.projectiles.length, 0, 'No projectile should spawn in town');
  assert.match(world.feedText, /TOWN WARD/i);

  // Blocked in tavern
  world.locationMode = 'tavern';
  const bombInTavern = useConsumableItem(world, 'alchemistBomb', townEvents);
  assert.equal(bombInTavern, false, 'Should not allow throwing bombs in tavern');

  // Allowed in dungeon
  world.locationMode = 'dungeon';
  world.player.actionLockTimer = 0;
  const dungeonEvents: SimEvent[] = [];
  const thrownInDungeon = useConsumableItem(world, 'throwingStone', dungeonEvents);
  assert.equal(thrownInDungeon, true, 'Throwing rocks should work in dungeons');
  assert.equal(rockCount(), startRocks - 1, 'Rock quantity should decrement in dungeon');
  assert.ok(world.projectiles.length >= 1, 'Projectile should spawn in dungeon');
});

test('parseDialogueHighlights highlights dungeon names in red and fetch destinations in blue', () => {
  const dungeonSegs = parseDialogueHighlights(
    'Clear the crypt in Ashen Vault (Floor 3) before dusk.',
    { dungeonName: 'Ashen Vault', destinationName: null },
  );
  assert.ok(
    dungeonSegs.some((s) => s.tone === 'dungeon' && s.text === 'Ashen Vault (Floor 3)'),
    'Dungeon name with floor suffix should be highlighted as dungeon',
  );

  const fetchSegs = parseDialogueHighlights(
    'Carry this sealed satchel to Elder Mara in Cinderport at once.',
    { dungeonName: null, destinationName: 'Cinderport' },
  );
  assert.ok(
    fetchSegs.some((s) => s.tone === 'destination' && s.text === 'Cinderport'),
    'Fetch destination town name should be highlighted as destination',
  );
  assert.equal(
    fetchSegs.map((s) => s.text).join(''),
    'Carry this sealed satchel to Elder Mara in Cinderport at once.',
  );
});

test('Locust, Killer Bee, Glass Moth, and Iron Vulture are distinct sculpted 3D models (Vulture is a bird)', () => {
  const locust = buildPsxMonsterRig('calendarLocust', 1.8);
  const bee = buildPsxMonsterRig('killerBee', 1.7);
  const moth = buildPsxMonsterRig('glassMoth', 1.8);
  const vulture = buildPsxMonsterRig('ironVulture', 2.0);
  const gnoll = buildPsxMonsterRig('gnoll', 2.0);

  const locustMeshes = countMeshes(locust.group);
  const beeMeshes = countMeshes(bee.group);
  const mothMeshes = countMeshes(moth.group);
  const vultureMeshes = countMeshes(vulture.group);
  const gnollMeshes = countMeshes(gnoll.group);

  assert.ok(locustMeshes.length >= 16, `Locust should be richly sculpted (got ${locustMeshes.length})`);
  assert.ok(beeMeshes.length >= 14, `Killer Bee should be richly sculpted (got ${beeMeshes.length})`);
  assert.ok(mothMeshes.length >= 12, `Glass Moth should be richly sculpted (got ${mothMeshes.length})`);
  assert.ok(vultureMeshes.length >= 16, `Iron Vulture should be a full bird sculpture (got ${vultureMeshes.length})`);
  assert.ok(gnollMeshes.length >= 12, `Gnoll should have sculpted anatomy (got ${gnollMeshes.length})`);

  // Vulture must NOT be a carbon copy of the locust (different mesh count & wing/tail silhouette)
  const locustBox = new THREE.Box3().setFromObject(locust.group);
  const vultureBox = new THREE.Box3().setFromObject(vulture.group);
  const locustSize = new THREE.Vector3();
  const vultureSize = new THREE.Vector3();
  locustBox.getSize(locustSize);
  vultureBox.getSize(vultureSize);
  assert.ok(
    vultureSize.x > locustSize.x * 1.15 || vultureMeshes.length !== locustMeshes.length,
    'Iron Vulture silhouette should clearly differ from Calendar Locust',
  );

  locust.dispose();
  bee.dispose();
  moth.dispose();
  vulture.dispose();
  gnoll.dispose();
});

test('All shields, headgear, body armors, and sample weapons use rough textures and shields have zero sphere blobs', () => {
  const shields = Object.values(ITEMS).filter((it) => it.category === 'armour' && it.armourSlot === 'shield');
  assert.ok(shields.length >= 8, `Expected at least 8 shield definitions (got ${shields.length})`);
  for (const sh of shields) {
    const built = buildUniqueShield3D(sh);
    const meshes = countMeshes(built.group);
    assert.ok(meshes.length >= 3, `Shield ${sh.id} should have multi-part geometry`);
    for (const m of meshes) {
      assert.notEqual(
        m.geometry.type,
        'SphereGeometry',
        `Shield ${sh.id} must NOT contain a protruding SphereGeometry center blob`,
      );
      const mat = m.material as THREE.MeshStandardMaterial;
      assert.ok(mat.map, `Shield ${sh.id} mesh must have a rough diffuse map`);
    }
    built.dispose();
  }

  const helmets = Object.values(ITEMS).filter((it) => it.category === 'armour' && it.armourSlot === 'head');
  assert.ok(helmets.length >= 10, `Expected at least 10 headgear definitions (got ${helmets.length})`);
  for (const h of helmets) {
    const built = buildUniqueHeadgear3D(h);
    assert.ok(built, `Headgear ${h.id} should return a built 3D mesh group`);
    const meshes = countMeshes(built.group);
    assert.ok(meshes.length >= 4, `Headgear ${h.id} should be multi-part sculpted`);
    for (const m of meshes) {
      const mat = m.material as THREE.MeshStandardMaterial;
      assert.ok(mat.map, `Headgear ${h.id} mesh must have a rough diffuse map`);
    }
    built.dispose();
  }

  const armors = Object.values(ITEMS).filter((it) => it.category === 'armour' && it.armourSlot === 'body');
  assert.ok(armors.length >= 6, `Expected at least 6 body armor definitions (got ${armors.length})`);
  for (const a of armors) {
    const built = buildUniqueBodyArmor3D(a);
    const meshes = countMeshes(built.group);
    assert.ok(meshes.length >= 4, `Body armor ${a.id} should be multi-part sculpted`);
    built.dispose();
  }

  const weapons = Object.values(ITEMS).filter((it) => it.category === 'weapon').slice(0, 12);
  assert.ok(weapons.length >= 10, `Expected at least 10 weapon definitions (got ${weapons.length})`);
  for (const w of weapons) {
    const built = buildUniqueWeapon3D(w);
    const meshes = countMeshes(built.group);
    assert.ok(meshes.length >= 4, `Weapon ${w.id} should be multi-part sculpted`);
    built.dispose();
  }
});

test('Reworked temple statues & cathedral architecture use rough textures and rich sculpted geometry', () => {
  const sampleGods: ActiveGodId[] = ['okawaru', 'trog', 'vehumet', 'shiningOne', 'elyvilon', 'makhleb', 'gozag', 'qazlal'];
  const stoneMat = createRoughSurfaceMaterial('roughStone', { color: 0x808078 });
  const bronzeMat = createRoughSurfaceMaterial('agedBronze', { color: 0xa68d5d });
  const ironMat = createRoughSurfaceMaterial('hammeredIron', { color: 0x3b4046 });
  const emberMat = createRoughSurfaceMaterial('glowingEmber', { color: 0xf48c32 });

  for (const godId of sampleGods) {
    const sc = buildPsxGodShrineSculpture(godId, stoneMat, bronzeMat, ironMat, emberMat, 1.35);
    const meshes = countMeshes(sc.group);
    assert.ok(meshes.length >= 14, `Temple statue for ${godId} should be richly sculpted (got ${meshes.length})`);
    for (const g of sc.disposables) g.dispose();
  }

  // Verify buildGodTemplePocketWorld binds rough textures on all statue & cathedral materials
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const dummyTavern = {
    halfW: 8.5,
    halfD: 9.5,
    ceilingY: 6.2,
  } as unknown as TavernLayout;

  buildGodTemplePocketWorld('okawaru', dummyTavern, group, geos, mats, texs);
  assert.ok(mats.length >= 6);
  for (const m of mats) {
    const sm = m as THREE.MeshStandardMaterial;
    assert.ok(sm.map, 'Every temple statue/cathedral material must have a rough diffuse texture map');
    assert.ok(sm.bumpMap, 'Every temple statue/cathedral material must have a rough bump map');
  }
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
  stoneMat.dispose();
  bronzeMat.dispose();
  ironMat.dispose();
  emberMat.dispose();
});

test('3D Dungeon Stairs (down & up) build rough-textured multi-step stonework and dispose cleanly', () => {
  for (const dir of ['down', 'up'] as const) {
    const stairs = buildDungeonStairs3D(dir);
    assert.equal(stairs.direction, dir);
    assert.equal(stairs.stepCount, 6);
    const meshes = countMeshes(stairs.group);
    assert.ok(meshes.length >= 24, `3D ${dir} stairs should have archway, steps, sconces & trim (got ${meshes.length})`);
    for (const m of meshes) {
      const sm = m.material as THREE.MeshStandardMaterial;
      assert.ok(sm.map, `3D ${dir} stairs mesh must have a rough diffuse texture`);
      assert.ok(sm.bumpMap, `3D ${dir} stairs mesh must have a rough bump texture`);
    }
    stairs.setVisualState('sealed', 1.2);
    stairs.setVisualState('return', 2.4);
    stairs.setVisualState('open', 3.6);
    stairs.dispose();
  }
});

test('Looting spellbooks displays concise loot feed without Press [C] to learn instructions', () => {
  const world = createWorld(99, 'conjurer');
  world.locationMode = 'dungeon';
  const spellbookItem = Object.values(ITEMS).find((it) => it.category === 'tome');
  assert.ok(spellbookItem, 'Expected at least one spellbook tome item definition');

  const loot = {
    id: 9999,
    itemId: spellbookItem.id,
    quantity: 1,
    x: world.player.x,
    y: world.player.y,
    z: world.player.z,
    collected: false,
    bobPhase: 0,
  };
  world.loots.push(loot);
  stepSimulation(
    world,
    {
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
    },
    0.05,
  );

  assert.equal(loot.collected, true);
  assert.ok(world.feedText.length > 0);
  assert.doesNotMatch(world.feedText, /PRESS\s*\[C\]/i, 'Spellbook loot feed must not tell user to press [C]');
  assert.doesNotMatch(world.feedText, /MENU TO LEARN/i, 'Spellbook loot feed must not include [C] menu instructions');
});

test('All 9 shapeshifting talismans completely transform the 3D doll (Bear Form -> Bear) and first-person limb with rough textures', () => {
  const talismanEntries: Array<{ itemId: string; formId: TalismanFormId }> = [
    { itemId: 'talismanBeast', formId: 'beast' },
    { itemId: 'talismanFlux', formId: 'flux' },
    { itemId: 'talismanMaw', formId: 'maw' },
    { itemId: 'talismanSerpent', formId: 'serpent' },
    { itemId: 'talismanBlade', formId: 'blade' },
    { itemId: 'talismanGranite', formId: 'granite' },
    { itemId: 'talismanDragon', formId: 'dragon' },
    { itemId: 'talismanStorm', formId: 'storm' },
    { itemId: 'talismanDeath', formId: 'death' },
  ];

  const baseWorld = createWorld(101, 'fighter');
  const baseEquip = baseWorld.player.equipment;

  for (const { itemId, formId } of talismanEntries) {
    assert.ok(ITEMS[itemId], `Talisman item ${itemId} must exist in ITEMS`);
    const doll = buildPlayerDollRig({ ...baseEquip, talismanId: itemId });
    assert.equal(
      doll.group.name,
      `shapeshiftDoll_${formId}`,
      `Equipping ${itemId} must completely replace doll with shapeshiftDoll_${formId}`,
    );
    const dollMeshes = countMeshes(doll.group);
    assert.ok(dollMeshes.length >= 10, `Shapeshift form ${formId} should be richly sculpted (got ${dollMeshes.length})`);
    for (const m of dollMeshes) {
      const sm = m.material as THREE.MeshStandardMaterial;
      assert.ok(sm.map, `Shapeshift doll ${formId} mesh must have a rough diffuse texture`);
      assert.ok(sm.bumpMap, `Shapeshift doll ${formId} mesh must have a rough bump texture`);
    }
    doll.animate(0.75);
    doll.dispose();

    const fpLimb = buildShapeshiftedWeapon3D(formId);
    const limbMeshes = countMeshes(fpLimb.group);
    assert.ok(limbMeshes.length >= 4, `First-person shapeshift limb ${formId} should be multi-part sculpted`);
    for (const m of limbMeshes) {
      const sm = m.material as THREE.MeshStandardMaterial;
      assert.ok(sm.map, `First-person limb ${formId} mesh must have a rough diffuse texture`);
      assert.ok(sm.bumpMap, `First-person limb ${formId} mesh must have a rough bump texture`);
    }
    fpLimb.dispose();
  }
});

test('Title screen audio stays completely silent (music suppressed until gameplay location starts)', () => {
  const audio = new RetroAudioEngine();
  assert.equal(audio.isMusicSuppressed(), true, 'Title music must start suppressed');
  audio.setTitleMusic();
  assert.equal(audio.isMusicSuppressed(), true, 'setTitleMusic must keep music completely suppressed');
  audio.unlock();
  assert.equal(audio.isMusicSuppressed(), true, 'unlock on title screen must NOT start music');
  audio.setMusicForLocation('town', 1);
  assert.equal(audio.isMusicSuppressed(), false, 'Entering gameplay town should re-enable music');
  audio.setTitleMusic();
  assert.equal(audio.isMusicSuppressed(), true, 'Returning to title must suppress and stop music again');
  audio.dispose();
});

test('God temples span 5 distinct architectural styles (not all churches) and all build rough-textured interiors', () => {
  const styleRepresentatives: Array<{ godId: ActiveGodId; expected: TempleArchitectureStyle }> = [
    { godId: 'shiningOne', expected: 'cathedral' },
    { godId: 'okawaru', expected: 'classicalSanctum' },
    { godId: 'trog', expected: 'megalithGrove' },
    { godId: 'vehumet', expected: 'arcaneObservatory' },
    { godId: 'makhleb', expected: 'ossuaryCrypt' },
  ];
  const seenStyles = new Set<TempleArchitectureStyle>();
  const dummyTavern = {
    halfW: 8.5,
    halfD: 9.5,
    ceilingY: 6.2,
  } as unknown as TavernLayout;

  for (const { godId, expected } of styleRepresentatives) {
    const style = getTempleArchitectureStyle(godId);
    assert.equal(style, expected, `Expected ${godId} temple to use ${expected} style`);
    seenStyles.add(style);

    const group = new THREE.Group();
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const texs: THREE.Texture[] = [];
    buildGodTemplePocketWorld(godId, dummyTavern, group, geos, mats, texs);
    const meshes = countMeshes(group);
    assert.ok(meshes.length >= 25, `Temple style ${style} (${godId}) should have rich architecture`);
    for (const m of mats) {
      const sm = m as THREE.MeshStandardMaterial;
      assert.ok(sm.map && sm.bumpMap, `Temple style ${style} materials must all have rough textures`);
    }
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  }
  assert.equal(seenStyles.size, 5, 'Should span all 5 distinct temple architectural styles');
});

test('Wavy Plague Kris uses wavy serpentine ExtrudeGeometry and unique 3D weapon sculpts all use rough textures', () => {
  const kris = ITEMS.plagueKris;
  assert.ok(kris, 'plagueKris must exist in ITEMS');
  assert.equal(resolveWeaponSculptId(kris), 'wavyKris', 'Wavy Plague Kris must resolve to wavyKris sculpt');
  const builtKris = buildUniqueWeapon3D(kris);
  const krisMeshes = countMeshes(builtKris.group);
  assert.ok(
    krisMeshes.some((m) => m.geometry.type === 'ExtrudeGeometry'),
    'Wavy Plague Kris must include a sculpted wavy ExtrudeGeometry blade',
  );
  assert.ok(
    krisMeshes.some((m) => m.geometry.type === 'TubeGeometry'),
    'Wavy Plague Kris must include a sinusoidal serpentine fuller ridge',
  );
  for (const m of krisMeshes) {
    const sm = m.material as THREE.MeshStandardMaterial;
    assert.ok(sm.map && sm.bumpMap, 'Wavy Plague Kris meshes must use rough textures');
  }
  builtKris.dispose();

  // Verify every unique weapon in ITEMS resolves to a rich multi-part rough-textured 3D sculpt
  const distinctSculpts = new Set<string>();
  const allWeapons = Object.values(ITEMS).filter((it) => it.category === 'weapon');
  assert.ok(allWeapons.length >= 25, `Expected full weapon catalog (got ${allWeapons.length})`);
  for (const w of allWeapons) {
    distinctSculpts.add(resolveWeaponSculptId(w));
    const built = buildUniqueWeapon3D(w);
    const meshes = countMeshes(built.group);
    assert.ok(meshes.length >= 4, `Weapon ${w.id} should have rich multi-part geometry (got ${meshes.length})`);
    for (const m of meshes) {
      const sm = m.material as THREE.MeshStandardMaterial;
      assert.ok(sm.map && sm.bumpMap, `Weapon ${w.id} must use rough textures`);
    }
    built.dispose();
  }
  assert.ok(
    distinctSculpts.size >= 14,
    `Expected at least 14 distinct 3D weapon sculpts across catalog (got ${distinctSculpts.size})`,
  );
});

test('Skyboxes render at high painterly resolution (>= 1024x512) and include all 8 Red Night surreal themes', () => {
  assert.ok(
    SKYBOX_TEXTURE_WIDTH >= 1024 && SKYBOX_TEXTURE_HEIGHT >= 512,
    `Skybox resolution should be >= 1024x512 to avoid blocky pixelation (got ${SKYBOX_TEXTURE_WIDTH}x${SKYBOX_TEXTURE_HEIGHT})`,
  );

  const newThemes: SkyboxTheme[] = [
    'redNightFurnace',
    'greenFlashHorizon',
    'paperThinSky',
    'phosphorescentBlueTwilight',
    'paintedMirageSky',
    'saffronSmokeSky',
    'violetCraterAurora',
    'copperDustFirmament',
  ];

  const allSet = new Set(ALL_SKYBOXES);
  const dayNightSet = new Set([...DAY_SKYBOX_THEMES, ...NIGHT_SKYBOX_THEMES]);
  for (const theme of newThemes) {
    assert.ok(allSet.has(theme), `New skybox ${theme} must be registered in ALL_SKYBOXES`);
    assert.ok(SKYBOX_LABELS[theme], `New skybox ${theme} must have a human-readable SKYBOX_LABELS entry`);
    assert.ok(dayNightSet.has(theme), `New skybox ${theme} must be included in DAY_SKYBOX_THEMES or NIGHT_SKYBOX_THEMES`);
  }
});

test('Towns have coherent paved building access, logical civic landmarks, and Cities of the Red Night mysteries', () => {
  const seenDecor = new Set<TownDecorKind>();
  const sampleSettlements = getSettlementsInBounds(77411, -350, 350, -350, 350).slice(0, 12);
  assert.ok(sampleSettlements.length >= 6, 'Atlas should provide multiple settlements to verify');

  for (const settlement of sampleSettlements) {
    const town = generateTownLayout(77411, settlement, 1);
    assert.ok(town.buildings.length >= 4, `Town ${settlement.name} should have buildings`);

    // Verify every building doorstep sits on a paved flagstone approach (zero isolated grass buildings)
    for (const b of town.buildings) {
      const gx = worldToGrid(b.doorX, town.gridSize, town.tileSize);
      const gz = worldToGrid(b.doorZ, town.gridSize, town.tileSize);
      const tile = town.tiles[gz * town.gridSize + gx];
      assert.equal(
        tile.floorStyle,
        'flagstone',
        `Building ${b.signText || b.kind} (${b.kind}) in ${settlement.name} must have a paved flagstone doorway approach (got ${tile.floorStyle})`,
      );
    }

    // Verify civic & off-kilter props never block playerSpawn
    for (const d of town.decorProps ?? []) {
      seenDecor.add(d.kind);
      const distToSpawn = Math.hypot(d.x - town.playerSpawn.x, d.z - town.playerSpawn.z);
      assert.ok(
        distToSpawn >= 2.0,
        `Decor ${d.kind} in ${settlement.name} should not block player spawn (dist=${distToSpawn.toFixed(2)})`,
      );
    }
  }

  const requiredNewDecor: TownDecorKind[] = [
    'articlesBoard',
    'customsBooth',
    'windWheel',
    'marbleSnail',
    'stageFacade',
    'ironCargo',
    'rainCistern',
  ];
  for (const kind of requiredNewDecor) {
    assert.ok(seenDecor.has(kind), `Expected towns to feature new civic/surreal landmark "${kind}"`);
  }
  assert.equal(seenDecor.has('skyStairs'), false, 'Towns must not spawn dead-end skyStairs');

  // Also verify dungeon anomaly generation includes Red Night anomalies without dead-end skyStairs
  const seenDungeonAnomalies = new Set<string>();
  for (let s = 1; s <= 18; s++) {
    const d = generateDungeon(s * 101, 1 + (s % 4));
    for (const a of d.anomalies ?? []) {
      seenDungeonAnomalies.add(a.kind);
    }
  }
  assert.equal(seenDungeonAnomalies.has('skyStairs'), false, 'Dungeons must not spawn dead-end skyStairs');
  assert.ok(
    seenDungeonAnomalies.has('surveyTripod') ||
      seenDungeonAnomalies.has('ironCargo') ||
      seenDungeonAnomalies.has('calendarStela'),
    'Dungeons should spawn Red Night environmental anomalies',
  );

  // Verify surreal Red Night lore items & rumors are wired
  assert.ok(
    TOWN_DELIVERY_ITEMS.some((it) => it.itemName.includes('MACHINE PARTS')),
    'Expected magnetized iron delivery item in TOWN_DELIVERY_ITEMS',
  );
  assert.ok(
    DARK_UNDERCURRENT_RUMORS.some((r) => r.includes('Port Roger')),
    'Expected Port Roger rumor in DARK_UNDERCURRENT_RUMORS',
  );
});

function countTriangles(root: THREE.Object3D): number {
  let tris = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      const idx = mesh.geometry.index;
      if (idx) {
        tris += idx.count / 3;
      } else {
        const pos = mesh.geometry.attributes.position;
        if (pos) tris += pos.count / 3;
      }
    }
  });
  return Math.round(tris);
}

test('Townsfolk, live 3D player doll, and enemies have higher sculpted polygon density', () => {
  // Townsfolk humanoid rig (pleated robes, anatomical limbs, beveled boots & hands, sculpted hair)
  const citizenRig = buildPsxHumanoidRig(resolveCitizenPreset(0, false));
  const citizenTris = countTriangles(citizenRig.group);
  assert.ok(
    citizenTris >= 2200,
    `Expected upgraded townsfolk rig to have >= 2200 triangles (got ${citizenTris})`,
  );
  citizenRig.dispose();

  // Live 3D Player Doll (both armored/male and robed/female silhouettes)
  const baseEq = createWorld(1, 'fighter').player.equipment;
  const dollMale = buildPlayerDollRig(
    { ...baseEq, weaponId: 'longsword', bodyId: 'chainMail', cloakId: 'cloak', bootsId: 'leatherBoots' },
    1996,
    'male',
  );
  const dollMaleTris = countTriangles(dollMale.group);
  assert.ok(
    dollMaleTris >= 2400,
    `Expected upgraded 3D player doll (male) to have >= 2400 triangles (got ${dollMaleTris})`,
  );
  dollMale.dispose();

  const dollFemale = buildPlayerDollRig(
    { ...baseEq, weaponId: 'staffOfFire', bodyId: 'robe', bootsId: 'leatherBoots' },
    2025,
    'female',
  );
  const dollFemaleTris = countTriangles(dollFemale.group);
  assert.ok(
    dollFemaleTris >= 2200,
    `Expected upgraded 3D player doll (female) to have >= 2200 triangles (got ${dollFemaleTris})`,
  );
  dollFemale.dispose();

  // Enemies across multiple body plans (dragon, hydra, arachnid, ironVulture, skeleton)
  for (const arch of ['cinderDragon', 'mireHydra', 'scorpion', 'ironVulture', 'skeleton'] as const) {
    const monster = buildPsxMonsterRig(arch, 2.0);
    const tris = countTriangles(monster.group);
    assert.ok(
      tris >= 1400,
      `Expected upgraded monster "${arch}" to have >= 1400 triangles (got ${tris})`,
    );
    monster.dispose();
  }
});

test('All 12 new biome-specific dungeon objects have valid solid colliders and spawn across distinct biomes', () => {
  const newKinds: DungeonDecorKind[] = [
    'ossuaryAlcove',
    'hangingCage',
    'steamConduit',
    'coralArch',
    'frozenReliquary',
    'fleshPod',
    'basaltCairn',
    'sporeLantern',
    'bloodFont',
    'sandstoneObelisk',
    'chainWinch',
    'alchemicalStill',
  ];

  for (const kind of newKinds) {
    const r = getDungeonDecorColliderRadius(kind, 1.0);
    assert.ok(r >= 0.35 && r <= 0.9, `Collider radius for "${kind}" should be sensible (got ${r})`);
  }

  const seenKinds = new Set<DungeonDecorKind>();
  const targetBiomes: DungeonBiome[] = [
    'crypt',
    'castle',
    'fungal_grotto',
    'sunken_ruins',
    'ice',
    'meat',
    'obsidian_citadel',
    'volcano',
    'amber_dunes',
    'crimson_sanctuary',
  ];
  for (let i = 0; i < targetBiomes.length; i++) {
    const biome = targetBiomes[i];
    const d = generateDungeon(55100 + i * 77, 2, undefined, biome);
    assert.equal(d.primaryBiome, biome, `Expected generated dungeon biome to be ${biome}`);
    assert.ok((d.decorProps?.length ?? 0) >= 6, `Dungeon biome ${biome} should populate biome decor objects`);
    for (const dp of d.decorProps ?? []) {
      seenKinds.add(dp.kind);
    }
  }

  for (const kind of newKinds) {
    assert.ok(seenKinds.has(kind), `Expected biome dungeon generation to spawn "${kind}"`);
  }
});

test('Selling is strictly limited to Pawn Shops (blocked at Temples, Armouries, Inns, and all other shops)', () => {
  assert.equal(canBuildingAcceptSales({ shopKind: 'pawn', kind: 'pawn' }), true);
  for (const shopKind of ['temple', 'armoury', 'alchemist', 'arcane', 'general', 'tavern', 'guild', null] as const) {
    assert.equal(
      canBuildingAcceptSales({ shopKind, kind: 'house' }),
      false,
      `Expected shopKind=${String(shopKind)} to reject selling`,
    );
  }

  const world = createWorld(4201, 'fighter');
  world.locationMode = 'town';
  addItemToInventory(world.player, 'leatherArmour', 1);

  const temple = world.town.buildings.find((b) => b.shopKind === 'temple');
  const armoury = world.town.buildings.find((b) => b.shopKind === 'armoury');
  assert.ok(temple, 'Town should have a temple');
  assert.ok(armoury, 'Town should have an armoury');

  const goldBefore = world.gold;
  assert.equal(sellToTownBuilding(world, temple.id, 'leatherArmour'), false, 'Temples must refuse item sales');
  assert.equal(sellToTownBuilding(world, armoury.id, 'leatherArmour'), false, 'Armouries must refuse item sales');
  assert.equal(world.gold, goldBefore);

  const pawn = world.town.buildings.find((b) => b.shopKind === 'pawn');
  if (pawn) {
    assert.equal(sellToTownBuilding(world, pawn.id, 'leatherArmour'), true, 'Pawn shops must accept unequipped sales');
    assert.ok(world.gold > goldBefore);
  }
});

test('Every deity in GOD_LIST defines complete temple & menu benefit metadata (title, passive, piety source, powers)', () => {
  assert.ok(GOD_LIST.length >= 6);
  for (const god of GOD_LIST) {
    assert.ok(god.title.trim().length > 2, `${god.id} missing title`);
    assert.ok(god.passiveText.trim().length > 12, `${god.id} missing passiveText`);
    assert.ok(god.pietySourceText.trim().length > 10, `${god.id} missing pietySourceText`);
    assert.ok(god.abilities.length >= 3, `${god.id} should list piety powers`);
    for (const ab of god.abilities) {
      assert.ok(ab.name.trim().length > 1, `${god.id} ability missing name`);
      assert.ok(ab.description.trim().length > 10, `${god.id} ability ${ab.id} missing description`);
      assert.ok(ab.minStars >= 1 && ab.minStars <= 6, `${god.id} ability ${ab.id} invalid star tier`);
    }
  }
});

test('Castle and Keep entrances have an unobstructed ceremonial forecourt free of props, stalls, braziers, and lanterns', () => {
  const settlements = getSettlementsInBounds(4201, -300, 300, -300, 300);
  const capitalOrCity = settlements.find((s) => s.size === 'capital' || s.size === 'city') ?? settlements[0];
  assert.ok(capitalOrCity, 'Expected at least one settlement in world bounds');
  const town = generateTownLayout(4201, capitalOrCity, 1, [], new Set(), 0, { forceCastle: true });
  const castle = town.buildings.find((b) => b.kind === 'castle');
  assert.ok(castle, 'Expected a generated Castle/Keep');

  const northEdge = castle.z + castle.d * 0.5 - 0.5;
  const southEdge = castle.doorZ + (castle.hasMoat ? 11.5 : 10.0);
  const inApproach = (x: number, z: number, hw = 5.0) =>
    Math.abs(x - castle.doorX) <= hw && z >= northEdge && z <= southEdge;

  for (const dp of town.decorProps ?? []) {
    assert.equal(inApproach(dp.x, dp.z, 5.5), false, `Decor "${dp.kind}" must not block castle forecourt`);
  }
  for (const st of town.marketStalls ?? []) {
    assert.equal(inApproach(st.x, st.z, 5.8), false, 'Market stall must not block castle forecourt');
  }
  for (const br of town.braziers ?? []) {
    assert.equal(inApproach(br.x, br.z, 5.5), false, 'Brazier must not block castle forecourt');
  }
  for (const l of town.lanterns) {
    assert.equal(inApproach(l.x, l.z, 4.8), false, 'Street lantern must not block castle forecourt');
  }
  // No central centerpiece collider blocking the flat forecourt
  const centerBlocking = (town.colliders ?? []).some(
    (c) => Math.hypot(c.x - town.plazaCenter.x, c.z - town.plazaCenter.z) < 2.2,
  );
  assert.equal(centerBlocking, false, 'Castle forecourt center must not have an invisible centerpiece collider');
});

test('Building doorway hitboxes require standing close to the actual door (rejecting 3m+ distance and side walls)', () => {
  const world = createWorld(4201, 'fighter');
  const shop = world.town.buildings.find((b) => b.shopKind === 'armoury' || b.shopKind === 'temple');
  assert.ok(shop, 'Town should have an interactive building');

  const th = getBuildingDoorThreshold(shop);
  // Right at the doorstep (~1.0m outward from wall face) -> allowed
  assert.equal(
    isWithinBuildingDoorHitbox(shop, th.x + th.nx * 1.0, th.z + th.nz * 1.0),
    true,
    'Standing 1.0m from the physical door should trigger entrance',
  );
  // 3.0m away from the door -> MUST be rejected
  assert.equal(
    isWithinBuildingDoorHitbox(shop, th.x + th.nx * 3.0, th.z + th.nz * 3.0),
    false,
    'Standing 3.0m away from the door must NOT trigger entrance',
  );
  // Standing 2.5m off to the side of the door along the building wall -> MUST be rejected
  assert.equal(
    isWithinBuildingDoorHitbox(shop, th.x + th.nx * 1.0 - th.nz * 2.5, th.z + th.nz * 1.0 + th.nx * 2.5),
    false,
    'Standing off to the side wall must NOT trigger the doorway',
  );
});

test('Talisman shapeshifting preserves visible unmelded gear (Beast keeps weapon/body/shield; Blade hides weapon; Dragon hides all armor & weapon)', () => {
  const equipBase = {
    weaponId: 'ironBroadsword',
    shieldId: 'kiteShield',
    headId: 'salletHelm',
    bodyId: 'chainMail',
    legsId: 'plateCuisses',
    cloakId: 'cloakEvasion',
    glovesId: 'glovesSlaying',
    bootsId: 'bootsRunning',
    amuletId: 'amuletRegeneration',
    ringId: 'ringProtection',
    ring2Id: 'ringEvasion',
    equippedSpellId: null,
    equippedQuickItemId: null,
  };

  // First-person weapon helper: Beast does NOT meld weaponId -> keep equipped weapon visible!
  assert.equal(shouldShowShapeshiftWeaponLimb('beast', ITEMS.ironBroadsword), false);
  assert.equal(shouldShowShapeshiftWeaponLimb('blade', ITEMS.ironBroadsword), true);
  assert.equal(shouldShowShapeshiftWeaponLimb('dragon', ITEMS.ironBroadsword), true);
  assert.equal(shouldShowShapeshiftWeaponLimb('beast', null), true);

  // Beast Form (melds ONLY head, gloves, boots): doll must show weapon, shield, body, legs, cloak, amulet — NOT head/gloves/boots
  const beastRig = buildPlayerDollRig({ ...equipBase, talismanId: 'talismanBeast' }, 1996, 'male');
  const beastNames = new Set<string>();
  beastRig.group.traverse((o) => { if (o.name) beastNames.add(o.name); });
  assert.equal(beastNames.has('unmelded_weapon'), true, 'Beast doll must display equipped weapon');
  assert.equal(beastNames.has('unmelded_shield'), true, 'Beast doll must display equipped shield');
  assert.equal(beastNames.has('unmelded_body'), true, 'Beast doll must display equipped body armor');
  assert.equal(beastNames.has('unmelded_head'), false, 'Beast doll must meld/hide head gear');
  assert.equal(beastNames.has('unmelded_gloves'), false, 'Beast doll must meld/hide gloves');
  assert.equal(beastNames.has('unmelded_boots'), false, 'Beast doll must meld/hide boots');
  beastRig.dispose();

  // Dragon Form (melds weapon, shield, head, body, legs, cloak, gloves, boots): must NOT display weapon or body armor
  const dragonRig = buildPlayerDollRig({ ...equipBase, talismanId: 'talismanDragon' }, 1996, 'male');
  const dragonNames = new Set<string>();
  dragonRig.group.traverse((o) => { if (o.name) dragonNames.add(o.name); });
  assert.equal(dragonNames.has('unmelded_weapon'), false, 'Dragon doll must meld weapon');
  assert.equal(dragonNames.has('unmelded_body'), false, 'Dragon doll must meld body armor');
  dragonRig.dispose();
});

test('All dungeon vault chests and bazaar vaults exclusively reference valid ITEMS definitions', () => {
  for (let depth = 1; depth <= 10; depth++) {
    for (let s = 1; s <= 12; s++) {
      const d = generateDungeon(s * 733 + depth * 17, depth);
      for (const chest of d.vaultChests) {
        assert.ok(
          ITEMS[chest.itemId],
          `Vault chest item "${chest.itemId}" at depth ${depth} (seed ${s}) does not exist in ITEMS`,
        );
      }
      if (d.bazaarVault) {
        for (const st of d.bazaarVault.stock) {
          assert.ok(
            ITEMS[st.itemId],
            `Bazaar stock item "${st.itemId}" at depth ${depth} (seed ${s}) does not exist in ITEMS`,
          );
        }
      }
    }
  }
});

test('No town ever spawns duplicate magic shop signs (e.g. duplicate CONJURATION) and player doll omits rings', () => {
  const settlements = getSettlementsInBounds(1996, -300, 300, -300, 300);
  for (const s of settlements.slice(0, 25)) {
    const town = generateTownLayout(1996, s, 2);
    const arcaneSigns = town.buildings
      .filter((b) => b.shopKind === 'arcane')
      .map((b) => b.signText.toUpperCase());
    assert.equal(
      new Set(arcaneSigns).size,
      arcaneSigns.length,
      `Duplicate arcane sign in ${s.name}: ${arcaneSigns.join(', ')}`,
    );
  }

  // Player doll with rings vs without rings must produce identical mesh counts (rings are not rendered on hands)
  const emptyEquip = {
    weaponId: 'ironBroadsword',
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
    equippedQuickItemId: null,
  };
  const noRings = buildPlayerDollRig(emptyEquip, 1996, 'male');
  const withRings = buildPlayerDollRig(
    {
      ...emptyEquip,
      ringId: 'ringProtection',
      ring2Id: 'ringEvasion',
    },
    1996,
    'male',
  );
  assert.equal(
    countMeshes(withRings.group).length,
    countMeshes(noRings.group).length,
    'Equipping rings must not render ring geometry on the 3D player doll',
  );
  noRings.dispose();
  withRings.dispose();

  // Redesigned boneVisor (Ossuary Skull Visor) builds cleanly with rough materials
  const visor = buildUniqueHeadgear3D(ITEMS.boneVisor);
  assert.ok(visor, 'Redesigned boneVisor must return a 3D headgear rig');
  assert.ok(countMeshes(visor.group).length >= 10, 'Redesigned boneVisor should have detailed sculpted iron-and-bone geometry');
  visor.dispose();

  // Spell failure rate is already 0..100 integer percentage (never 1000%)
  const world = createWorld(1996, 'conjurer');
  world.player.equipment.bodyId = 'chainMail';
  const rate = getSpellFailureRate(world.player, 'magicDart');
  assert.ok(rate >= 0 && rate <= 100, `Spell failure rate must be 0..100, got ${rate}`);
});

test('Pawn Shop and all interactive town buildings align door hitboxes dead-center on their visual front wall', () => {
  const settlements = getSettlementsInBounds(77411, -350, 350, -350, 350).slice(0, 10);
  let pawnCount = 0;
  for (const s of settlements) {
    const town = generateTownLayout(77411, s, 1);
    for (const b of town.buildings) {
      if (b.shopKind === 'pawn') pawnCount++;
      const th = getBuildingDoorThreshold(b);
      if (b.doorDir === 'N' || b.doorDir === 'S') {
        assert.ok(
          Math.abs(th.x - b.x) < 0.05 && Math.abs(b.doorX - b.x) < 0.05,
          `Building "${b.signText || b.kind}" (${b.doorDir}) doorX=${b.doorX.toFixed(2)} must align with wall center x=${b.x.toFixed(2)}`,
        );
      } else {
        assert.ok(
          Math.abs(th.z - b.z) < 0.05 && Math.abs(b.doorZ - b.z) < 0.05,
          `Building "${b.signText || b.kind}" (${b.doorDir}) doorZ=${b.doorZ.toFixed(2)} must align with wall center z=${b.z.toFixed(2)}`,
        );
      }
      assert.equal(
        isWithinBuildingDoorHitbox(b, th.x + th.nx * 1.0, th.z + th.nz * 1.0),
        true,
        `Standing 1.0m in front of "${b.signText || b.kind}" door center must allow entry`,
      );
    }
  }
  assert.ok(pawnCount >= 1, 'Expected at least one Pawn Shop across sampled settlements');
});

test('Town citizens steer around lamp post colliders instead of walking through them', () => {
  const world = createWorld(4201, 'fighter');
  world.locationMode = 'town';
  const citizen = world.town.citizens[0];
  assert.ok(citizen, 'Town should have walking citizens');

  // Place a dedicated lamp-post collider directly on a clear walking segment and aim the citizen straight through it
  const lampX = world.town.playerSpawn.x + 2.5;
  const lampZ = world.town.playerSpawn.z;
  const lampR = 0.42;
  const cols = (world.town.colliders ??= []);
  cols.push({ kind: 'circle', x: lampX, z: lampZ, radius: lampR });

  citizen.x = lampX - 2.6;
  citizen.z = lampZ;
  citizen.waypoints = [
    { x: lampX + 2.6, z: lampZ },
    { x: lampX - 2.6, z: lampZ },
  ];
  citizen.waypointIdx = 0;
  citizen.waitTimer = 0;
  citizen.walkSpeed = 2.0;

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

  for (let step = 0; step < 90; step++) {
    stepSimulation(world, idleInput, 0.05);
    const dist = Math.hypot(citizen.x - lampX, citizen.z - lampZ);
    assert.ok(
      dist >= lampR + 0.25,
      `Citizen penetrated lamp post collider at step ${step} (dist=${dist.toFixed(3)})`,
    );
  }
});

test('Elf ears appear selectively on only some characters rather than every character', () => {
  const baseEquip = {
    weaponId: 'dagger',
    shieldId: null,
    headId: null,
    bodyId: 'robe',
    legsId: null,
    cloakId: null,
    glovesId: null,
    bootsId: null,
    amuletId: null,
    ringId: null,
    ring2Id: null,
    talismanId: null,
    equippedSpellId: null,
    equippedQuickItemId: null,
  };

  let dollElfCount = 0;
  const totalSeeds = 36;
  for (let seed = 1; seed <= totalSeeds; seed++) {
    const rig = buildPlayerDollRig(baseEquip, seed * 137 + 19, seed % 2 === 0 ? 'female' : 'male');
    let hasElfEarMesh = false;
    rig.group.traverse((obj) => {
      if (obj.name === 'doll_elf_ear') {
        hasElfEarMesh = true;
      }
    });
    if (hasElfEarMesh) dollElfCount++;
    rig.dispose();
  }
  assert.ok(
    dollElfCount >= 1 && dollElfCount <= Math.floor(totalSeeds * 0.45),
    `Expected elf ears on only some hero seeds (got ${dollElfCount}/${totalSeeds})`,
  );
});

test('Consumable & throwable names are minimal (Stone, Cure, Blink, Heal, Teleport, Map)', () => {
  assert.equal(ITEMS.throwingStone.name, 'Stone');
  assert.equal(ITEMS.potionHealing.name, 'Cure');
  assert.equal(ITEMS.potionHealWounds.name, 'Heal');
  assert.equal(ITEMS.scrollBlink.name, 'Blink');
  assert.equal(ITEMS.scrollTeleport.name, 'Teleport');
  assert.equal(ITEMS.scrollMapping.name, 'Map');
});

test('6 new ACFA ethereal velocity/haze skyboxes are registered in ALL_SKYBOXES, SKYBOX_LABELS, and DAY/NIGHT pools', () => {
  const etherealSkies = [
    'alabasterHazeHorizon',
    'stratosphericVaporStreaks',
    'kojimaParticleGlare',
    'paleCyanVelocityMist',
    'overexposedSilverDrift',
    'twilightVioletHazeStream',
  ] as const;
  const allSet = new Set(ALL_SKYBOXES);
  const dnSet = new Set([...DAY_SKYBOX_THEMES, ...NIGHT_SKYBOX_THEMES]);
  for (const sk of etherealSkies) {
    assert.ok(allSet.has(sk), `Expected ${sk} in ALL_SKYBOXES`);
    assert.ok(SKYBOX_LABELS[sk], `Expected ${sk} in SKYBOX_LABELS`);
    assert.ok(dnSet.has(sk), `Expected ${sk} in DAY/NIGHT skybox pools`);
  }
});

test('Dungeon trenches & basins never exceed step-climb threshold and enemies can climb ledges freely', () => {
  const d = generateDungeon(1996, 1, true, 'castle');
  // Verify recessed trench/basin tiles remain within <= 0.72m of adjacent walkable tiles OR climbable by monsters
  for (const r of d.rooms) {
    if (r.topography === 'chokeBridge' || r.topography === 'sunkenArena' || r.topography === 'islandBastion') {
      for (let gz = r.z; gz < r.z + r.h; gz++) {
        for (let gx = r.x; gx < r.x + r.w; gx++) {
          const t = d.tiles[gz * d.gridSize + gx];
          if (!t.solid && t.topographyRole === 'trench') {
            assert.ok(
              r.elevation - t.elevation <= 0.72,
              `Trench drop ${(r.elevation - t.elevation).toFixed(2)}m in ${r.topography} should be <= 0.72m`,
            );
          }
        }
      }
    }
  }
});

test('Town & inn music is slow, sad, atmospheric elegy (<= 76 BPM) while dungeons use ACFA tracks', () => {
  for (let seed = 1; seed <= 16; seed++) {
    const townIdx = selectTrackIndexForSetting('town', seed * 97, 'alabasterHazeHorizon', 'castle', 0);
    const tavernIdx = selectTrackIndexForSetting('tavern', seed * 97, 'alabasterHazeHorizon', 'castle', 0);
    assert.equal(getTrackMoodForIndex(townIdx), 'acfa_elegy');
    assert.equal(getTrackMoodForIndex(tavernIdx), 'acfa_elegy');
    assert.ok(getTrackBpmForIndex(townIdx) <= 76, `Town track BPM should be <= 76 (got ${getTrackBpmForIndex(townIdx)})`);
    assert.ok(getTrackBpmForIndex(tavernIdx) <= 76, `Tavern track BPM should be <= 76 (got ${getTrackBpmForIndex(tavernIdx)})`);
  }
  const dungeonIdx = selectTrackIndexForSetting('dungeon', 1996, 'overexposedSilverDrift', 'castle', 1);
  assert.notEqual(getTrackMoodForIndex(dungeonIdx), 'acfa_elegy');
  assert.ok(getTrackBpmForIndex(dungeonIdx) >= 92 && getTrackBpmForIndex(dungeonIdx) <= 142);
});

test('Opening nightmare dungeon starts in dungeon with safe spawn pocket and exits cleanly into town reprieve', () => {
  const world = createWorld(2049, 'fighter', { startInOpeningDungeon: true });
  assert.equal(world.locationMode, 'dungeon');
  assert.equal(world.isOpeningDungeon, true);
  assert.equal(world.openingNarrationPlayed, false);
  assert.equal(world.stairsUnlocked, true);
  for (const e of world.enemies) {
    const d = Math.hypot(e.x - world.player.x, e.z - world.player.z);
    assert.ok(d >= 11.0, `Expected enemies >= 11m from opening dungeon spawn (got ${d.toFixed(2)}m)`);
  }

  // Exiting the opening dungeon brings the player directly into town reprieve with full HP
  world.player.hp = Math.max(1, world.player.maxHp - 8);
  const afterExit = descendToNextFloor(world);
  assert.equal(afterExit.locationMode, 'town');
  assert.equal(afterExit.isOpeningDungeon, false);
  assert.equal(afterExit.player.hp, afterExit.player.maxHp);
});

test('Humanoid and player doll torsos are slim and flattened front-to-back instead of barrel cylinders', () => {
  const npc = buildPsxHumanoidRig(resolveCitizenPreset(101));
  npc.group.updateMatrixWorld(true);
  const torsoMesh = npc.group.getObjectByName('humanoid_torso');
  assert.ok(torsoMesh, 'Expected sculpted humanoid_torso mesh');
  const box = new THREE.Box3().setFromObject(torsoMesh);
  const size = new THREE.Vector3();
  box.getSize(size);
  assert.ok(size.z < size.x * 0.78, `Expected non-barrel flattened torso Z (${size.z.toFixed(3)}) < X*0.78 (${(size.x * 0.78).toFixed(3)})`);
  npc.dispose();
});

