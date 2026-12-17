import assert from 'node:assert/strict';
import test from 'node:test';
import { getItemDef } from './content';
import {
  addMutation,
  createWorld,
  equipItem,
  getArmourEncumbranceProfile,
  getMeldedSlotsForForm,
  getShieldPenaltyProfile,
  getSlotRestriction,
  getSpellFailureRate,
  getWeaponAttackProfile,
  recomputePlayerStats,
} from './simulation';

test('heavy endgame weapons can be equipped at level 1 but swing very slowly until weapon skill is trained', () => {
  const world = createWorld(101, 'fighter');
  const p = world.player;
  p.skills.axes.level = 0;

  // Give player an Executioner's Axe of Flaming at Level 1
  p.inventory.push({ itemId: 'executionerAxeFlaming', quantity: 1 });
  const equipped = equipItem(world, 'executionerAxeFlaming');
  assert.equal(equipped, true, 'Standard humanoid should be able to equip heavy weapon at XL 1');
  assert.match(world.feedText, /SLOW/i, 'Equipping untrained heavy weapon should emit a clear slow warning');

  const axeDef = getItemDef('executionerAxeFlaming')!;
  const untrained = getWeaponAttackProfile(p, axeDef, getItemDef);
  assert.ok(
    untrained.effectiveDelaySec >= 1.5,
    `Expected Executioner's Axe at Axes 0 to swing very slowly (>=1.5s), got ${untrained.effectiveDelaySec}s`,
  );
  assert.equal(untrained.severity, 'severe');
  assert.equal(untrained.atMinDelay, false);

  // Train Axes halfway -> faster
  p.skills.axes.level = 11;
  const mid = getWeaponAttackProfile(p, axeDef, getItemDef);
  assert.ok(mid.effectiveDelaySec < untrained.effectiveDelaySec, 'Training Axes should speed up swings');

  // Train Axes to mindelay -> hits minDelaySec cleanly
  p.skills.axes.level = untrained.minDelaySkill;
  const trained = getWeaponAttackProfile(p, axeDef, getItemDef);
  assert.equal(trained.atMinDelay, true);
  assert.equal(trained.effectiveDelaySec, trained.minDelaySec);
  assert.equal(trained.severity, 'none');
});

test('heavy armour encumbrance (ER) tanks EV, Stealth, Ranged speed, and Spell Failure until offset by STR and Armour skill', () => {
  const world = createWorld(202, 'conjurer');
  const p = world.player;
  p.stats.baseStr = 10;
  p.skills.armour.level = 0;
  p.skills.stealth.level = 8;
  recomputePlayerStats(p);

  const baseEv = p.stats.ev;
  const baseStealth = p.stats.stealthRating ?? 0;
  const baseFail = getSpellFailureRate(p, 'magicDart');
  const bowDef = getItemDef('longbowPenetration')!;
  const baseBowDelay = getWeaponAttackProfile(p, bowDef, getItemDef).effectiveDelaySec;

  // Equip heavy Crystal Plate at low STR & 0 Armour
  p.inventory.push({ itemId: 'crystalPlateWill', quantity: 1 });
  assert.equal(equipItem(world, 'crystalPlateWill'), true);
  assert.match(world.feedText, /HEAVY ER/i, 'Equipping heavy armour untrained should emit a clear ER warning');

  const plateProf = getArmourEncumbranceProfile(p, getItemDef);
  assert.equal(plateProf.severity, 'severe');
  assert.ok(plateProf.evPenalty >= 8, `Expected heavy EV penalty >= 8, got ${plateProf.evPenalty}`);
  assert.ok(plateProf.spellFailPenalty >= 40, `Expected heavy spell fail penalty >= 40%, got ${plateProf.spellFailPenalty}%`);
  assert.ok(p.stats.ev < baseEv, `EV should drop in heavy plate (${p.stats.ev} vs ${baseEv})`);
  assert.ok((p.stats.stealthRating ?? 0) < baseStealth, 'Stealth should tank in heavy plate');
  assert.ok(
    getSpellFailureRate(p, 'magicDart') > baseFail + 25,
    'Spell failure should spike sharply in heavy plate with low STR/Armour',
  );
  const encumberedBowDelay = getWeaponAttackProfile(p, bowDef, getItemDef).effectiveDelaySec;
  assert.ok(
    encumberedBowDelay > baseBowDelay + 0.3,
    `Heavy plate should slow ranged fire (${encumberedBowDelay}s vs ${baseBowDelay}s)`,
  );

  // Raise STR and Armour skill to offset ER
  p.stats.baseStr = 24;
  p.skills.armour.level = 16;
  recomputePlayerStats(p);

  const offsetProf = getArmourEncumbranceProfile(p, getItemDef);
  assert.equal(offsetProf.effectiveEr, 0);
  assert.equal(offsetProf.evPenalty, 0);
  assert.equal(offsetProf.spellFailPenalty, 0);
  assert.equal(offsetProf.severity, 'none');
});

test('shield encumbrance lowers EV, hurts spellcasting, and slows swings until Shields skill offsets it', () => {
  const world = createWorld(303, 'conjurer');
  const p = world.player;
  p.skills.shields.level = 0;
  p.equipment.weaponId = 'shortSword';
  recomputePlayerStats(p);

  const baseEv = p.stats.ev;
  const baseFail = getSpellFailureRate(p, 'magicDart');
  const baseSwing = getWeaponAttackProfile(p, getItemDef('shortSword')!, getItemDef).effectiveDelaySec;

  p.inventory.push({ itemId: 'towerShieldPosEnergy', quantity: 1 });
  assert.equal(equipItem(world, 'towerShieldPosEnergy'), true);
  assert.match(world.feedText, /HEAVY SH/i);

  const shUntrained = getShieldPenaltyProfile(p, getItemDef);
  assert.equal(shUntrained.severity, 'severe');
  assert.ok(shUntrained.evPenalty >= 5);
  assert.ok(shUntrained.spellFailPenalty >= 25);
  assert.ok(p.stats.ev < baseEv);
  assert.ok(getSpellFailureRate(p, 'magicDart') > baseFail + 15);
  const slowedSwing = getWeaponAttackProfile(p, getItemDef('shortSword')!, getItemDef).effectiveDelaySec;
  assert.ok(slowedSwing > baseSwing + 0.2);

  // Train Shields to offset completely
  p.skills.shields.level = shUntrained.skillToOffset;
  recomputePlayerStats(p);

  const shTrained = getShieldPenaltyProfile(p, getItemDef);
  assert.equal(shTrained.effectiveEr, 0);
  assert.equal(shTrained.evPenalty, 0);
  assert.equal(shTrained.spellFailPenalty, 0);
  assert.equal(shTrained.attackDelayPenaltySec, 0);
  assert.equal(shTrained.severity, 'none');
});

test('Rank 3 Horns, Claws, and Hooves physically lock Head, Gloves, and Boots slots and auto-unequip worn pieces', () => {
  const world = createWorld(404, 'fighter');
  const p = world.player;

  p.inventory.push(
    { itemId: 'helmSeeInvisible', quantity: 1 },
    { itemId: 'glovesSlaying', quantity: 1 },
    { itemId: 'bootsRampage', quantity: 1 },
  );
  assert.equal(equipItem(world, 'helmSeeInvisible'), true);
  assert.equal(equipItem(world, 'glovesSlaying'), true);
  assert.equal(equipItem(world, 'bootsRampage'), true);

  // Rank 1 & 2 do NOT lock slots
  addMutation(p, 'horns');
  addMutation(p, 'horns');
  recomputePlayerStats(p);
  assert.equal(p.equipment.headId, 'helmSeeInvisible');

  // Rank 3 Horns forces off Helmet and locks Head slot
  const r3Horns = addMutation(p, 'horns');
  assert.equal(r3Horns.rank, 3);
  assert.equal(p.equipment.headId, null, 'Rank 3 Horns must auto-unequip worn helmet');
  assert.equal(getSlotRestriction(p, 'headId', getItemDef)?.locked, true);
  assert.equal(equipItem(world, 'helmSeeInvisible'), false, 'Cannot equip helmet with Rank 3 Horns');

  // Rank 3 Claws forces off Gloves and locks Gloves slot
  addMutation(p, 'claws');
  addMutation(p, 'claws');
  addMutation(p, 'claws');
  assert.equal(p.equipment.glovesId, null, 'Rank 3 Claws must auto-unequip worn gloves');
  assert.equal(equipItem(world, 'glovesSlaying'), false, 'Cannot equip gloves with Rank 3 Claws');

  // Rank 3 Hooves forces off Boots and locks Boots slot
  addMutation(p, 'hooves');
  addMutation(p, 'hooves');
  addMutation(p, 'hooves');
  assert.equal(p.equipment.bootsId, null, 'Rank 3 Hooves must auto-unequip worn boots');
  assert.equal(equipItem(world, 'bootsRampage'), false, 'Cannot equip boots with Rank 3 Hooves');
});

test('Shapeshifting Dragon Form melds incompatible armour and weapons while preserving rings, amulet, and restoring gear on revert', () => {
  const world = createWorld(505, 'fighter');
  const p = world.player;

  p.inventory.push(
    { itemId: 'crystalPlateWill', quantity: 1 },
    { itemId: 'talismanDragon', quantity: 1 },
  );
  assert.equal(equipItem(world, 'crystalPlateWill'), true);
  const plateErBefore = getArmourEncumbranceProfile(p, getItemDef).er;
  assert.equal(plateErBefore, 16);

  // Shift into Dragon Form -> body armour & weapon are melded!
  assert.equal(equipItem(world, 'talismanDragon'), true);
  assert.equal(p.stats.activeForm, 'dragon');
  const melded = getMeldedSlotsForForm('dragon');
  assert.ok(melded.includes('bodyId') && melded.includes('weaponId') && melded.includes('shieldId'));
  assert.equal(getSlotRestriction(p, 'bodyId', getItemDef)?.melded, true);
  // Item remains stored in slot, but its encumbrance & bonuses are disabled while melded
  assert.equal(p.equipment.bodyId, 'crystalPlateWill');
  assert.equal(getArmourEncumbranceProfile(p, getItemDef).er, 0, 'Melded plate should impart 0 ER in Dragon Form');

  // Toggle talisman off -> returns to mortal form and restores Crystal Plate seamlessly
  assert.equal(equipItem(world, 'talismanDragon'), true);
  assert.equal(p.stats.activeForm, null);
  assert.equal(p.equipment.bodyId, 'crystalPlateWill');
  assert.equal(getArmourEncumbranceProfile(p, getItemDef).er, 16, 'Crystal Plate ER should return in mortal form');
});
