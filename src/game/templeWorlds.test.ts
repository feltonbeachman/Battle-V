import assert from 'node:assert/strict';
import test from 'node:test';
import { GOD_LIST } from './content';
import { createWorld } from './simulation';
import { generateTavernLayout } from './tavern';
import { getTempleWorldPalette, type ActiveGodId } from './templeWorlds';
import type { TownBuilding } from './types';

test('every active god has a distinct solemn stone & accent temple palette', () => {
  const accentHexes = new Set<number>();
  const runnerHexes = new Set<number>();

  for (const god of GOD_LIST) {
    const pal = getTempleWorldPalette(god.id as ActiveGodId);
    assert.equal(pal.godId, god.id, `palette godId matches ${god.id}`);
    accentHexes.add(pal.accentHex);
    runnerHexes.add(pal.runnerHex);
    assert.ok(pal.fogDensity > 0 && pal.fogDensity < 0.06);
  }

  assert.ok(accentHexes.size >= 8, `at least 8 distinct deity accent hues (got ${accentHexes.size})`);
  assert.ok(runnerHexes.size >= 6, `at least 6 distinct sanctuary runner tones (got ${runnerHexes.size})`);
});

test('all 12 god temple interiors place priest unobstructed behind low counter with rear apse clearance for statue', () => {
  const world = createWorld(4242, 'fighter');
  const settlement = world.currentSettlement;
  const baseBuilding: TownBuilding =
    world.town.buildings.find((b) => b.kind === 'temple') ?? world.town.buildings[0];

  for (const god of GOD_LIST) {
    const templeBuilding: TownBuilding = {
      ...baseBuilding,
      id: `test_temple_${god.id}`,
      kind: 'temple',
      shopKind: 'temple',
      templeGodId: god.id as ActiveGodId,
      label: `Sanctuary of ${god.name}`,
    };

    const layout = generateTavernLayout(templeBuilding, settlement);
    const altar = layout.obstacles.find((o) => o.kind === 'altar');
    const priest = layout.patrons.find((p) => p.isInnkeeper);

    assert.ok(altar, `temple ${god.id} has a front service counter`);
    assert.ok(priest, `temple ${god.id} has a High Priest`);

    // Counter must be low enough never to block the High Priest's face/torso
    assert.ok(altar.height <= 0.95, `${god.id} altar height ${altar.height} must be <= 0.95m`);
    // Priest must stand BEHIND the counter (more negative Z)
    assert.ok(priest.z < altar.z - altar.halfD, `${god.id} priest stands behind counter`);
    // Rear apse statue at (-halfD + 1.18) must stand well BEHIND the priest
    const statueZ = -layout.halfD + 1.18;
    assert.ok(
      statueZ < priest.z - 1.5,
      `${god.id} rear statue z (${statueZ}) stands clearly behind priest z (${priest.z})`,
    );
    // Center sightline between player spawn and front counter must be completely open
    const blockingCenter = layout.obstacles.filter(
      (o) =>
        o.id !== altar.id &&
        Math.abs(o.x) < 2.2 &&
        o.z > altar.z &&
        o.z < layout.playerSpawn.z,
    );
    assert.equal(blockingCenter.length, 0, `${god.id} center aisle to priest counter is unobstructed`);
  }
});
