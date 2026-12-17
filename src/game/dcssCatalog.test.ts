import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_SKILLS,
  ARMOUR_EGO_META,
  ENEMY_SPECS,
  GODS,
  GOD_LIST,
  ITEMS,
  MUTATIONS,
  SKILL_SPECS,
  SPELLS,
  TALISMAN_FORM_META,
  WEAPON_BRAND_META,
  getAptitudeXpMultiplier,
  getItemDef,
  getSkillAptitude,
} from './content';
import {
  DCSS_CONSUMABLES_AND_EVOCABLES,
  DCSS_FIXED_ARTIFACTS,
} from './dcssArtifactsAndItems';
import {
  DCSS_ARMOUR_CATALOG,
  DCSS_JEWELLERY_AND_TALISMANS,
  DCSS_MELEE_AND_RANGED_WEAPONS,
} from './dcssEquipment';
import {
  addMutation,
  getEvocableCharges,
  getTomeSpellIds,
  rechargeEvocablesOnKill,
  removeBadMutation,
  toggleStealthMode,
} from './dcssSimulationHelpers';
import { DCSS_EXTRA_SPELLS, DCSS_SPELLBOOKS } from './dcssSpellsAndBooks';
import {
  BAD_MUTATION_IDS,
  DCSS_EXTRA_GODS,
  DCSS_EXTRA_MONSTERS,
  DCSS_NAMED_UNIQUES,
} from './dcssWorldSystems';
import {
  castSpell,
  createEnemyFromSpec,
  createWorld,
  equipItem,
  joinGod,
  useConsumableItem,
} from './simulation';
import { deserializeSimWorld, serializeSimWorld } from './persistence';
import { generateTownLayout } from './town';
import type { EnemyArchetype, GodId, ItemDef } from './types';
import { getStartingSettlement } from './world';

test('all 16 DCSS gear and item categories are merged into ITEMS with valid metadata', () => {
  const allItems = Object.values(ITEMS);
  assert.ok(allItems.length >= 280, `Expected >=280 total items, got ${allItems.length}`);

  // 1. Melee weapons
  const meleeWeapons = allItems.filter((i) => i.category === 'weapon' && !i.ranged && i.weaponClass !== 'staff');
  assert.ok(meleeWeapons.length >= 40, `Expected >=40 melee weapons, got ${meleeWeapons.length}`);

  // 2. Ranged weapons
  const rangedWeapons = allItems.filter((i) => i.category === 'weapon' && i.ranged);
  assert.ok(rangedWeapons.length >= 12, `Expected >=12 ranged weapons, got ${rangedWeapons.length}`);

  // 3. Armor + all 10 Dragon Scales
  const armours = allItems.filter((i) => i.category === 'armour');
  const dragonScales = armours.filter((i) => i.name.toLowerCase().includes('dragon scales'));
  assert.ok(armours.length >= 55, `Expected >=55 armour items, got ${armours.length}`);
  assert.ok(dragonScales.length >= 10, `Expected >=10 dragon scales, got ${dragonScales.length}`);

  // 4 & 5. Melee & Ranged Weapon Brands (17 brands)
  assert.equal(Object.keys(WEAPON_BRAND_META).length, 17);
  const brandedWeapons = allItems.filter((i) => i.category === 'weapon' && Boolean(i.weaponBrand));
  assert.ok(brandedWeapons.length >= 20, `Expected >=20 branded weapons, got ${brandedWeapons.length}`);

  // 6. Armor Attributes / Egos (26 egos)
  assert.equal(Object.keys(ARMOUR_EGO_META).length, 26);
  const egoArmours = armours.filter((i) => Boolean(i.armourEgo));
  assert.ok(egoArmours.length >= 18, `Expected >=18 ego armours, got ${egoArmours.length}`);

  // 7. Fixed Artifacts (36 unrands)
  const artifactKeys = Object.keys(DCSS_FIXED_ARTIFACTS);
  assert.ok(artifactKeys.length >= 34, `Expected >=34 fixed artifacts, got ${artifactKeys.length}`);
  for (const id of artifactKeys) {
    assert.ok(ITEMS[id]?.isArtifact, `Artifact ${id} missing isArtifact flag in ITEMS`);
  }

  // 8. Magical Staves
  const staves = allItems.filter((i) => i.category === 'weapon' && i.weaponClass === 'staff');
  assert.ok(staves.length >= 10, `Expected >=10 staves, got ${staves.length}`);

  // 9. Necklaces / Amulets
  const amulets = allItems.filter((i) => i.category === 'amulet');
  assert.ok(amulets.length >= 10, `Expected >=10 amulets, got ${amulets.length}`);

  // 10. Rings
  const rings = allItems.filter((i) => i.category === 'ring');
  assert.ok(rings.length >= 18, `Expected >=18 rings, got ${rings.length}`);

  // 11. Talismans (9 forms)
  assert.equal(Object.keys(TALISMAN_FORM_META).length, 9);
  const talismans = allItems.filter((i) => i.category === 'talisman');
  assert.ok(talismans.length >= 9, `Expected >=9 talismans, got ${talismans.length}`);

  // 12. Potions
  const potions = allItems.filter((i) => i.category === 'potion');
  assert.ok(potions.length >= 15, `Expected >=15 potions, got ${potions.length}`);

  // 13. Scrolls
  const scrolls = allItems.filter((i) => i.category === 'scroll');
  assert.ok(scrolls.length >= 15, `Expected >=15 scrolls, got ${scrolls.length}`);

  // 14. Wands
  const wands = allItems.filter((i) => i.category === 'wand');
  assert.ok(wands.length >= 11, `Expected >=11 wands, got ${wands.length}`);

  // 15. Misc Evocables
  const evocables = allItems.filter((i) => i.category === 'evocable');
  assert.ok(evocables.length >= 10, `Expected >=10 misc evocables, got ${evocables.length}`);

  // 16. Multi-Spell Spellbooks (34 grimoires)
  const spellbookKeys = Object.keys(DCSS_SPELLBOOKS);
  assert.ok(spellbookKeys.length >= 30, `Expected >=30 DCSS spellbooks, got ${spellbookKeys.length}`);
  for (const id of spellbookKeys) {
    const def = ITEMS[id];
    assert.ok(def, `Spellbook ${id} missing from ITEMS`);
    const taught = getTomeSpellIds(def);
    assert.ok(taught.length >= 2, `Spellbook ${id} should teach multiple spells, got ${taught.length}`);
    for (const spId of taught) {
      assert.ok(SPELLS[spId], `Spellbook ${id} references unknown spell ${spId}`);
    }
  }

  for (const catalog of [
    DCSS_MELEE_AND_RANGED_WEAPONS,
    DCSS_ARMOUR_CATALOG,
    DCSS_JEWELLERY_AND_TALISMANS,
    DCSS_FIXED_ARTIFACTS,
    DCSS_CONSUMABLES_AND_EVOCABLES,
    DCSS_SPELLBOOKS,
  ] as Record<string, ItemDef>[]) {
    for (const id of Object.keys(catalog)) {
      assert.ok(getItemDef(id), `Item ${id} not found via getItemDef`);
    }
  }
});

test('all 9 core DCSS systems (gods, spells, mutations, skills/aptitudes, monsters, uniques) are complete', () => {
  // Gods: 22 total, all automatic-proc
  assert.ok(GOD_LIST.length >= 22, `Expected >=22 gods, got ${GOD_LIST.length}`);
  assert.equal(Object.keys(DCSS_EXTRA_GODS).length, 10);
  for (const g of GOD_LIST) {
    assert.ok(GODS[g.id], `God ${g.id} missing from GODS`);
    assert.ok(g.abilities.length >= 3, `God ${g.id} should have >=3 auto abilities`);
  }

  // Spells: 45 streamlined, zero-bloat castable spells (every one with a deliveryTag)
  const spellList = Object.values(SPELLS);
  assert.equal(spellList.length, 45, `Expected 45 distinct spells, got ${spellList.length}`);
  assert.equal(Object.keys(DCSS_EXTRA_SPELLS).length, 22);
  for (const sp of spellList) {
    assert.ok(sp.deliveryTag && sp.deliveryTag.length >= 6, `Spell ${sp.id} missing concise deliveryTag`);
  }
  // Every spellbook must have unique spell IDs with zero duplicates
  for (const book of Object.values(DCSS_SPELLBOOKS)) {
    const ids = getTomeSpellIds(book);
    assert.equal(new Set(ids).size, ids.length, `Spellbook ${book.id} has duplicate spell IDs`);
  }

  // Mutations: 23 mutations (including Claws, Horns, Hooves)
  assert.equal(Object.keys(MUTATIONS).length, 23);

  // Skills & Aptitudes: 21 skills including stealth, evocations, shapeshifting
  assert.equal(ALL_SKILLS.length, 21);
  assert.ok(SKILL_SPECS.stealth && SKILL_SPECS.evocations && SKILL_SPECS.shapeshifting);
  const fighterApt = getSkillAptitude('fighter', 'armour');
  const mageApt = getSkillAptitude('conjurer', 'spellcasting');
  assert.ok(fighterApt > 0);
  assert.ok(mageApt > 0);
  assert.ok(getAptitudeXpMultiplier(2) > 1.0);
  assert.ok(getAptitudeXpMultiplier(-2) < 1.0);

  // Monsters & Named Uniques
  assert.equal(Object.keys(DCSS_EXTRA_MONSTERS).length, 21);
  for (const arch of Object.keys(DCSS_EXTRA_MONSTERS) as EnemyArchetype[]) {
    assert.ok(ENEMY_SPECS[arch], `Monster ${arch} missing from ENEMY_SPECS`);
  }
  assert.ok(DCSS_NAMED_UNIQUES.length >= 22, `Expected >=22 named uniques, got ${DCSS_NAMED_UNIQUES.length}`);
  for (const u of DCSS_NAMED_UNIQUES) {
    assert.ok(ENEMY_SPECS[u.baseArchetype], `Named unique ${u.name} uses unknown archetype ${u.baseArchetype}`);
    if (u.guaranteedDropId) {
      assert.ok(getItemDef(u.guaranteedDropId), `Unique ${u.name} drop ${u.guaranteedDropId} missing`);
    }
  }
});

test('dual rings, amulet, talisman equipping, stealth toggle, mutations, Zin immunity, and evocables work cleanly', () => {
  const world = createWorld(4242, 'fighter');
  world.locationMode = 'dungeon';

  const rings = Object.values(ITEMS).filter((i) => i.category === 'ring');
  const amulet = Object.values(ITEMS).find((i) => i.category === 'amulet')!;
  const talisman = Object.values(ITEMS).find((i) => i.category === 'talisman')!;
  const evocable = Object.values(ITEMS).find((i) => i.category === 'evocable')!;

  world.player.inventory.push(
    { itemId: rings[0].id, quantity: 1 },
    { itemId: rings[1].id, quantity: 1 },
    { itemId: amulet.id, quantity: 1 },
    { itemId: talisman.id, quantity: 1 },
    { itemId: evocable.id, quantity: 1 },
  );

  equipItem(world, rings[0].id);
  equipItem(world, rings[1].id);
  assert.equal(world.player.equipment.ringId, rings[0].id);
  assert.equal(world.player.equipment.ring2Id, rings[1].id);

  equipItem(world, amulet.id);
  assert.equal(world.player.equipment.amuletId, amulet.id);

  world.player.skills.shapeshifting.level = 16;
  equipItem(world, talisman.id);
  assert.equal(world.player.equipment.talismanId, talisman.id);
  assert.equal(world.player.stats.activeForm, talisman.talismanForm);

  // Stealth toggle
  assert.equal(Boolean(world.player.stealthMode), false);
  toggleStealthMode(world);
  assert.equal(world.player.stealthMode, true);
  toggleStealthMode(world);
  assert.equal(world.player.stealthMode, false);

  // Mutations + Bad mutation removal + Zin immunity
  const badMut = BAD_MUTATION_IDS[0];
  assert.equal(addMutation(world.player, 'claws').gained, true);
  assert.equal(addMutation(world.player, badMut).gained, true);
  assert.ok((world.player.mutations ?? []).some((m) => m.id === 'claws'));
  assert.ok((world.player.mutations ?? []).some((m) => m.id === badMut));
  assert.equal(removeBadMutation(world.player), badMut);
  assert.equal((world.player.mutations ?? []).some((m) => m.id === badMut), false);

  joinGod(world, 'zin' as Exclude<GodId, 'none'>);
  const zinRes = addMutation(world.player, badMut);
  assert.equal(zinRes.gained, false, 'Zin must block incoming bad mutations');
  assert.equal(zinRes.blockedByZin, true);

  // Rechargeable Misc Evocable
  const maxChg = evocable.evocableMaxCharges ?? 3;
  assert.equal(getEvocableCharges(world.player, evocable.id).current, maxChg);
  useConsumableItem(world, evocable.id, []);
  assert.equal(getEvocableCharges(world.player, evocable.id).current, maxChg - 1);
  rechargeEvocablesOnKill(world.player, 250);
  assert.equal(getEvocableCharges(world.player, evocable.id).current, maxChg);
});

test('town shops emit only valid item IDs across generated settlements', () => {
  const settlement = getStartingSettlement(9001);
  const town = generateTownLayout(9001, settlement, 4);
  const shops = town.buildings.filter((b) => b.shopKind !== null && b.stock.length > 0);
  assert.ok(shops.length >= 3, `Expected >=3 stocked shops, got ${shops.length}`);
  for (const shop of shops) {
    for (const entry of shop.stock) {
      assert.ok(getItemDef(entry.itemId), `Shop ${shop.label} generated invalid item ID ${entry.itemId}`);
      assert.ok(entry.price > 0);
      assert.ok(entry.stock > 0);
    }
  }
});

test('Book of Flames spells execute four genuinely distinct mechanics in castSpell', () => {
  const flamesIds = getTomeSpellIds(ITEMS.bookFlames);
  assert.deepEqual(flamesIds, ['foxfire', 'scorch', 'stickyFlame', 'innerFlame']);

  const setupWorld = () => {
    const w = createWorld(1337, 'conjurer');
    w.locationMode = 'dungeon';
    w.player.knownSpells = ['foxfire', 'scorch', 'stickyFlame', 'innerFlame', 'battlesphere', 'magicDart', 'shatter', 'absoluteZero'];
    w.player.spellSlots = { 1: 6, 2: 6, 3: 6, 4: 6, 5: 6, 6: 6, 7: 6 };
    w.player.maxSpellSlots = { 1: 6, 2: 6, 3: 6, 4: 6, 5: 6, 6: 6, 7: 6 };
    w.player.skills.fireMagic.level = 16;
    w.player.skills.hexes.level = 16;
    w.player.skills.conjurations.level = 16;
    w.player.skills.iceMagic.level = 16;
    w.player.skills.spellcasting.level = 16;
    w.player.yaw = 0;
    w.player.pitch = 0;
    w.player.actionLockTimer = 0;
    w.projectiles = [];
    // Place a real enemy directly ahead of the player (forward is -Z when yaw=0)
    const baseEnemy = createEnemyFromSpec(901, 'ogre', w.player.x, w.player.y, w.player.z - 5.0, 0, 2);
    baseEnemy.aiState = 'pursue';
    baseEnemy.hp = 200;
    baseEnemy.maxHp = 200;
    baseEnemy.ac = 10;
    baseEnemy.isBoss = false;
    baseEnemy.isGiga = false;
    baseEnemy.burnTimer = 0;
    baseEnemy.vulnerableTimer = 0;
    baseEnemy.volatileTimer = 0;
    w.enemies = [baseEnemy];
    return { w, enemy: baseEnemy };
  };

  // 1. Foxfire spawns TWO homing fire wisps
  {
    const { w } = setupWorld();
    assert.equal(castSpell(w, 'foxfire', []), true);
    assert.equal(w.projectiles.length, 2, 'Foxfire should spawn 2 wisps');
    assert.ok(w.projectiles.every((p) => p.homing === true), 'Foxfire wisps must home');
  }

  // 2. Scorch hits frontal cone instantly and applies Vulnerable (+40% dmg)
  {
    const { w, enemy } = setupWorld();
    assert.equal(castSpell(w, 'scorch', []), true);
    assert.equal(w.projectiles.length, 0, 'Scorch is an instant cone, not a projectile');
    assert.ok(enemy.hp < 200, 'Scorch must deal instant cone damage');
    assert.ok(enemy.vulnerableTimer >= 5.5, 'Scorch must apply Vulnerable');
  }

  // 3. Sticky Flame applies heavy 10s burn DoT + strips AC
  {
    const { w, enemy } = setupWorld();
    assert.equal(castSpell(w, 'stickyFlame', []), true);
    assert.ok(enemy.burnTimer >= 9.5, 'Sticky Flame must inflict 10s burn DoT');
    assert.equal(enemy.ac, 6, 'Sticky Flame should sear -4 AC');
  }

  // 4. Inner Flame primes volatile corpse-bomb without dealing direct damage
  {
    const { w, enemy } = setupWorld();
    assert.equal(castSpell(w, 'innerFlame', []), true);
    assert.equal(enemy.hp, 200, 'Inner Flame is a pure volatile bomb hex');
    assert.ok(enemy.volatileTimer >= 15.0, 'Inner Flame must set volatileTimer');
  }

  // 5. Battlesphere actually fires a bonus homing bolt when casting offensive spells
  {
    const { w } = setupWorld();
    assert.equal(castSpell(w, 'battlesphere', []), true);
    w.player.actionLockTimer = 0;
    w.player.cooldowns = {};
    assert.equal(castSpell(w, 'magicDart', []), true);
    assert.equal(w.projectiles.length, 2, 'Battlesphere must fire a bonus homing bolt alongside Magic Dart');
    assert.equal(w.projectiles[1].homing, true);
  }

  // 6. Shatter deals 2x damage to Petrified targets; Absolute Zero executes wounded non-bosses
  {
    const { w, enemy } = setupWorld();
    enemy.hp = 500;
    enemy.maxHp = 500;
    enemy.petrifyTimer = 0;
    assert.equal(castSpell(w, 'shatter', []), true);
    const normalDmg = 500 - enemy.hp;

    const { w: w2, enemy: e2 } = setupWorld();
    e2.hp = 500;
    e2.maxHp = 500;
    e2.petrifyTimer = 5;
    e2.aiState = 'petrified';
    assert.equal(castSpell(w2, 'shatter', []), true);
    const stoneDmg = 500 - e2.hp;
    assert.ok(stoneDmg > normalDmg * 1.6, `Expected Shatter to crush petrified foes (stone=${stoneDmg}, normal=${normalDmg})`);

    const { w: w3, enemy: e3 } = setupWorld();
    e3.hp = 100;
    e3.maxHp = 200; // 50% HP (< 65% execute threshold)
    assert.equal(castSpell(w3, 'absoluteZero', []), true);
    assert.equal(e3.aiState, 'dead', 'Absolute Zero must execute wounded non-boss foes');
  }
});

test('persistence deserialization safely strips legacy pruned spell IDs', () => {
  const world = createWorld(2025, 'conjurer');
  const raw = serializeSimWorld(world);
  const parsed = JSON.parse(raw);
  parsed.world.player.knownSpells = ['magicDart', 'flameTongue', 'starburst'];
  parsed.world.player.spellLibrary = ['magicDart', 'conjureFlame', 'foxfire'];
  parsed.world.player.equipment.equippedSpellId = 'flameTongue';
  const restored = deserializeSimWorld(JSON.stringify(parsed));
  assert.ok(restored);
  assert.deepEqual(restored.player.knownSpells, ['magicDart']);
  assert.deepEqual(restored.player.spellLibrary, ['magicDart', 'foxfire']);
  assert.equal(restored.player.equipment.equippedSpellId, 'magicDart');
});
