import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from './content';
import {
  resolveShieldVisualProfile,
  resolveWeaponVisualProfile,
} from './firstPersonView';

test('Every shield in ITEMS resolves to its equipment-accurate silhouette and shape', () => {
  const shields = Object.values(ITEMS).filter((item) => item.armourSlot === 'shield');
  assert.ok(shields.length >= 10, `Expected at least 10 shields, got ${shields.length}`);

  // Round bucklers & gong
  const buckler = resolveShieldVisualProfile(ITEMS.buckler);
  assert.equal(buckler.shape, 'buckler');
  assert.equal(buckler.isRound, true);
  assert.equal(buckler.isLarge, false);

  const mirror = resolveShieldVisualProfile(ITEMS.artWarlocksMirror);
  assert.equal(mirror.shape, 'mirrorBuckler');
  assert.equal(mirror.isRound, true);
  assert.equal(mirror.isLarge, false);

  const gong = resolveShieldVisualProfile(ITEMS.artShieldOfGong);
  assert.equal(gong.shape, 'gong');
  assert.equal(gong.isRound, true);
  assert.equal(gong.isLarge, true);

  // Pointed kite shields with distinct emblems
  const steelKite = resolveShieldVisualProfile(ITEMS.kiteShield);
  assert.equal(steelKite.shape, 'kite');
  assert.equal(steelKite.emblem, 'steelRidge');
  assert.equal(steelKite.isRound, false);

  const reflKite = resolveShieldVisualProfile(ITEMS.kiteShieldReflection);
  assert.equal(reflKite.shape, 'kite');
  assert.equal(reflKite.emblem, 'mirror');

  const resKite = resolveShieldVisualProfile(ITEMS.kiteShieldResistance);
  assert.equal(resKite.shape, 'kite');
  assert.equal(resKite.emblem, 'resistQuarter');

  // Heavy tower shields, Gothic pavise, and dragon shield
  const tower = resolveShieldVisualProfile(ITEMS.towerShield);
  assert.equal(tower.shape, 'tower');
  assert.equal(tower.emblem, 'fortressBands');
  assert.equal(tower.isLarge, true);

  const holyTower = resolveShieldVisualProfile(ITEMS.towerShieldPosEnergy);
  assert.equal(holyTower.shape, 'tower');
  assert.equal(holyTower.emblem, 'holySunburst');
  assert.equal(holyTower.isLarge, true);

  const pavise = resolveShieldVisualProfile(ITEMS.ashenAegis);
  assert.equal(pavise.shape, 'pavise');
  assert.equal(pavise.emblem, 'abbeyCross');
  assert.equal(pavise.isLarge, true);

  const dragon = resolveShieldVisualProfile(ITEMS.stormDragonShield);
  assert.equal(dragon.shape, 'dragon');
  assert.equal(dragon.emblem, 'dragonScales');
  assert.equal(dragon.isLarge, true);
});

test('Single-edged axes, halberds, scimitars, glaives, and scythes face inward (-1) toward crosshair', () => {
  const inwardWeapons = [
    'handAxe',
    'warAxe',
    'broadAxeFreezing',
    'cathedralHalberd',
    'bardicheHeavy',
    'solarisCalendarGlaive',
    'ashReaperScythe',
    'flamingScimitar',
    'scimitarFreezing',
    'falchion',
    'artAutumnKatana',
    'cinderwyrmJawblade',
  ];

  for (const id of inwardWeapons) {
    const item = ITEMS[id];
    assert.ok(item, `Missing weapon item ${id}`);
    const profile = resolveWeaponVisualProfile(item);
    assert.equal(
      profile.bladeFacing,
      -1,
      `Expected right-handed single-edge weapon ${id} (${item.name}) to face inward (-1), got ${profile.bladeFacing}`,
    );
  }

  // Hand axe vs War axe vs 2H Battleaxe / Executioner's axe have distinct archetypes
  assert.equal(resolveWeaponVisualProfile(ITEMS.handAxe).archetype, 'handAxe');
  assert.equal(resolveWeaponVisualProfile(ITEMS.warAxe).archetype, 'warAxe');
  assert.equal(resolveWeaponVisualProfile(ITEMS.battleaxeVampiric).archetype, 'battleaxe');
  assert.equal(resolveWeaponVisualProfile(ITEMS.executionerAxeFlaming).archetype, 'battleaxe');

  // Distinct archetypes for whips, slings, hand cannons, rapiers, morningstars, and bows
  assert.equal(resolveWeaponVisualProfile(ITEMS.whipLeather).archetype, 'whip');
  assert.equal(resolveWeaponVisualProfile(ITEMS.sacredScourge).archetype, 'whip');
  assert.equal(resolveWeaponVisualProfile(ITEMS.huntingSling).archetype, 'sling');
  assert.equal(resolveWeaponVisualProfile(ITEMS.handCannonAcid).archetype, 'handCannon');
  assert.equal(resolveWeaponVisualProfile(ITEMS.rapierOfSpeed).archetype, 'rapier');
  assert.equal(resolveWeaponVisualProfile(ITEMS.eveningstarSpectral).archetype, 'morningstar');
  assert.equal(resolveWeaponVisualProfile(ITEMS.shortbow).archetype, 'bow');
  assert.equal(resolveWeaponVisualProfile(ITEMS.longbowPenetration).archetype, 'greatbow');
});
