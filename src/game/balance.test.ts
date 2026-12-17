import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addItemToInventory,
  allocateStatPoint,
  createEnemyFromSpec,
  createInitialWorld,
  equipAttackSpell,
  equipItem,
  isSpellUnlockedBySkills,
  joinGod,
  learnSpell,
  recomputePlayerStats,
  replenishSpellSlots,
  setSkillTrainingMode,
  stepSimulation,
  useConsumableItem,
} from './simulation';
import { generateDungeon } from './dungeon';
import { ALL_SKILLS, ENEMY_SPECS, ITEMS } from './content';
import type { DungeonLayout, EnemyArchetype, SimInput, SimWorld, SpellId } from './types';

type BuildId =
  | 'shortBladeStabber'
  | 'longBladeDuelist'
  | 'axeCleaver'
  | 'maceCrusher'
  | 'polearmLancer'
  | 'rangedMarksman'
  | 'pyroConjurer'
  | 'cryoNecroWarlock';

interface RunResult {
  build: BuildId;
  seed: number;
  survivedAllFloors: boolean;
  floorsCleared: number;
  finalXl: number;
  hpPctEnd: number;
  enemiesSlain: number;
  bossSlain: boolean;
  bossArchetype: EnemyArchetype;
  simSeconds: number;
}

const ALL_BUILDS: BuildId[] = [
  'shortBladeStabber',
  'longBladeDuelist',
  'axeCleaver',
  'maceCrusher',
  'polearmLancer',
  'rangedMarksman',
  'pyroConjurer',
  'cryoNecroWarlock',
];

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

function resetTraining(world: SimWorld): void {
  for (const id of ALL_SKILLS) {
    setSkillTrainingMode(world, id, 'off');
  }
}

function setupBuild(world: SimWorld, build: BuildId): void {
  const p = world.player;
  resetTraining(world);
  // Tight, realistic DCSS dungeon supplies for a 4-floor delve
  addItemToInventory(p, 'potionHealWounds', 2);
  addItemToInventory(p, 'potionCuring', 1);
  addItemToInventory(p, 'potionAntidote', 2);

  switch (build) {
    case 'shortBladeStabber': {
      addItemToInventory(p, 'rapier', 1);
      addItemToInventory(p, 'leatherArmour', 1);
      addItemToInventory(p, 'leatherLeggings', 1);
      addItemToInventory(p, 'buckler', 1);
      addItemToInventory(p, 'bootsRunning', 1);
      equipItem(world, 'rapier');
      equipItem(world, 'leatherArmour');
      equipItem(world, 'leatherLeggings');
      equipItem(world, 'buckler');
      equipItem(world, 'bootsRunning');
      joinGod(world, 'okawaru');
      p.piety = 45;
      p.stats.baseDex = 14;
      p.stats.baseInt = 12;
      p.skills.shortBlades.level = 4;
      p.skills.hexes.level = 4;
      p.skills.dodging.level = 3;
      p.skills.spellcasting.level = 2;
      learnSpell(world, 'confuse', 4);
      learnSpell(world, 'slow', 4);
      equipAttackSpell(world, 'confuse');
      setSkillTrainingMode(world, 'shortBlades', 'focus');
      setSkillTrainingMode(world, 'hexes', 'train');
      setSkillTrainingMode(world, 'dodging', 'train');
      break;
    }
    case 'longBladeDuelist': {
      addItemToInventory(p, 'ironBroadsword', 1);
      addItemToInventory(p, 'kiteShield', 1);
      addItemToInventory(p, 'chainMail', 1);
      addItemToInventory(p, 'chainLeggings', 1);
      addItemToInventory(p, 'ironHelm', 1);
      equipItem(world, 'ironBroadsword');
      equipItem(world, 'kiteShield');
      equipItem(world, 'chainMail');
      equipItem(world, 'chainLeggings');
      equipItem(world, 'ironHelm');
      joinGod(world, 'okawaru');
      p.piety = 45;
      p.skills.longBlades.level = 4;
      p.skills.shields.level = 4;
      p.skills.fighting.level = 2;
      setSkillTrainingMode(world, 'longBlades', 'focus');
      setSkillTrainingMode(world, 'shields', 'train');
      setSkillTrainingMode(world, 'fighting', 'train');
      break;
    }
    case 'axeCleaver': {
      addItemToInventory(p, 'broadAxe', 1);
      addItemToInventory(p, 'chainMail', 1);
      addItemToInventory(p, 'chainLeggings', 1);
      addItemToInventory(p, 'hornedHelm', 1);
      equipItem(world, 'broadAxe');
      equipItem(world, 'chainMail');
      equipItem(world, 'chainLeggings');
      equipItem(world, 'hornedHelm');
      joinGod(world, 'makhleb');
      p.piety = 45;
      p.stats.baseStr = 14;
      p.skills.axes.level = 4;
      p.skills.armour.level = 3;
      p.skills.fighting.level = 2;
      setSkillTrainingMode(world, 'axes', 'focus');
      setSkillTrainingMode(world, 'armour', 'train');
      setSkillTrainingMode(world, 'fighting', 'train');
      break;
    }
    case 'maceCrusher': {
      addItemToInventory(p, 'flangedMace', 1);
      addItemToInventory(p, 'kiteShield', 1);
      addItemToInventory(p, 'chainMail', 1);
      addItemToInventory(p, 'chainLeggings', 1);
      addItemToInventory(p, 'ironHelm', 1);
      equipItem(world, 'flangedMace');
      equipItem(world, 'kiteShield');
      equipItem(world, 'chainMail');
      equipItem(world, 'chainLeggings');
      equipItem(world, 'ironHelm');
      joinGod(world, 'elyvilon');
      p.piety = 45;
      p.stats.baseStr = 14;
      p.skills.macesFlails.level = 4;
      p.skills.armour.level = 3;
      p.skills.fighting.level = 2;
      setSkillTrainingMode(world, 'macesFlails', 'focus');
      setSkillTrainingMode(world, 'armour', 'train');
      setSkillTrainingMode(world, 'fighting', 'train');
      break;
    }
    case 'polearmLancer': {
      addItemToInventory(p, 'barbedTrident', 1);
      addItemToInventory(p, 'leatherArmour', 1);
      addItemToInventory(p, 'paddedChausses', 1);
      addItemToInventory(p, 'ironHelm', 1);
      addItemToInventory(p, 'bootsRunning', 1);
      equipItem(world, 'barbedTrident');
      equipItem(world, 'leatherArmour');
      equipItem(world, 'paddedChausses');
      equipItem(world, 'ironHelm');
      equipItem(world, 'bootsRunning');
      joinGod(world, 'okawaru');
      p.piety = 45;
      p.stats.baseStr = 13;
      p.stats.baseDex = 12;
      p.skills.polearms.level = 4;
      p.skills.fighting.level = 3;
      p.skills.dodging.level = 2;
      setSkillTrainingMode(world, 'polearms', 'focus');
      setSkillTrainingMode(world, 'fighting', 'train');
      setSkillTrainingMode(world, 'dodging', 'train');
      break;
    }
    case 'rangedMarksman': {
      addItemToInventory(p, 'longbow', 1);
      p.ammo = 64;
      addItemToInventory(p, 'leatherArmour', 1);
      addItemToInventory(p, 'leatherLeggings', 1);
      addItemToInventory(p, 'glovesArchery', 1);
      addItemToInventory(p, 'bootsRunning', 1);
      equipItem(world, 'longbow');
      equipItem(world, 'leatherArmour');
      equipItem(world, 'leatherLeggings');
      equipItem(world, 'glovesArchery');
      equipItem(world, 'bootsRunning');
      joinGod(world, 'okawaru');
      p.piety = 45;
      p.stats.baseDex = 14;
      p.skills.ranged.level = 4;
      p.skills.dodging.level = 3;
      setSkillTrainingMode(world, 'ranged', 'focus');
      setSkillTrainingMode(world, 'dodging', 'train');
      break;
    }
    case 'pyroConjurer': {
      addItemToInventory(p, 'staffOfFire', 1);
      addItemToInventory(p, 'archmageRobe', 1);
      addItemToInventory(p, 'clothTrousers', 1);
      addItemToInventory(p, 'wizardHat', 1);
      addItemToInventory(p, 'ringWizardry', 1);
      equipItem(world, 'staffOfFire');
      equipItem(world, 'archmageRobe');
      equipItem(world, 'clothTrousers');
      equipItem(world, 'wizardHat');
      equipItem(world, 'ringWizardry');
      joinGod(world, 'vehumet');
      p.piety = 45;
      p.stats.baseInt = 15;
      p.skills.fireMagic.level = 5;
      p.skills.conjurations.level = 4;
      p.skills.spellcasting.level = 4;
      learnSpell(world, 'foxfire', 4);
      learnSpell(world, 'fireball', 4);
      learnSpell(world, 'ironShot', 3);
      equipAttackSpell(world, 'fireball');
      setSkillTrainingMode(world, 'fireMagic', 'focus');
      setSkillTrainingMode(world, 'conjurations', 'train');
      setSkillTrainingMode(world, 'spellcasting', 'train');
      break;
    }
    case 'cryoNecroWarlock': {
      addItemToInventory(p, 'staffOfCold', 1);
      addItemToInventory(p, 'archmageRobe', 1);
      addItemToInventory(p, 'clothTrousers', 1);
      addItemToInventory(p, 'wizardHat', 1);
      addItemToInventory(p, 'ringWizardry', 1);
      equipItem(world, 'staffOfCold');
      equipItem(world, 'archmageRobe');
      equipItem(world, 'clothTrousers');
      equipItem(world, 'wizardHat');
      equipItem(world, 'ringWizardry');
      joinGod(world, 'makhleb');
      p.piety = 45;
      p.stats.baseInt = 15;
      p.skills.iceMagic.level = 5;
      p.skills.necromancy.level = 5;
      p.skills.spellcasting.level = 4;
      learnSpell(world, 'freeze', 4);
      learnSpell(world, 'pain', 4);
      learnSpell(world, 'boltOfCold', 4);
      learnSpell(world, 'vampiricDraining', 4);
      equipAttackSpell(world, 'boltOfCold');
      setSkillTrainingMode(world, 'iceMagic', 'focus');
      setSkillTrainingMode(world, 'necromancy', 'focus');
      setSkillTrainingMode(world, 'spellcasting', 'train');
      break;
    }
  }
  recomputePlayerStats(p);
  replenishSpellSlots(p);
  p.hp = p.maxHp;
}

function upgradeForFloor(world: SimWorld, build: BuildId, depth: number): void {
  const p = world.player;
  if (depth === 3) {
    addItemToInventory(p, 'potionHealWounds', 1);
  }
  replenishSpellSlots(p);
  if (build === 'rangedMarksman') {
    p.ammo = Math.min(99, p.ammo + 34);
  }

  if (depth === 3) {
    switch (build) {
      case 'shortBladeStabber':
        addItemToInventory(p, 'quickBlade', 1);
        addItemToInventory(p, 'cloakEvasion', 1);
        equipItem(world, 'quickBlade');
        equipItem(world, 'cloakEvasion');
        learnSpell(world, 'vulnerableHex', 4);
        break;
      case 'longBladeDuelist':
        addItemToInventory(p, 'doubleSword', 1);
        addItemToInventory(p, 'plateOfMight', 1);
        equipItem(world, 'doubleSword');
        equipItem(world, 'plateOfMight');
        break;
      case 'axeCleaver':
        addItemToInventory(p, 'venomBattleaxe', 1);
        addItemToInventory(p, 'plateOfMight', 1);
        equipItem(world, 'venomBattleaxe');
        equipItem(world, 'plateOfMight');
        break;
      case 'maceCrusher':
        addItemToInventory(p, 'direFlail', 1);
        addItemToInventory(p, 'plateOfMight', 1);
        equipItem(world, 'direFlail');
        equipItem(world, 'plateOfMight');
        break;
      case 'polearmLancer':
        addItemToInventory(p, 'cathedralHalberd', 1);
        addItemToInventory(p, 'chainMail', 1);
        equipItem(world, 'cathedralHalberd');
        equipItem(world, 'chainMail');
        break;
      case 'rangedMarksman':
        addItemToInventory(p, 'arbalest', 1);
        addItemToInventory(p, 'cloakEvasion', 1);
        equipItem(world, 'arbalest');
        equipItem(world, 'cloakEvasion');
        break;
      case 'pyroConjurer':
        addItemToInventory(p, 'shroudOfAsh', 1);
        equipItem(world, 'shroudOfAsh');
        learnSpell(world, 'fireStorm', 2);
        learnSpell(world, 'chainLightning', 3);
        break;
      case 'cryoNecroWarlock':
        addItemToInventory(p, 'staffOfDeath', 1);
        addItemToInventory(p, 'shroudOfAsh', 1);
        equipItem(world, 'staffOfDeath');
        equipItem(world, 'shroudOfAsh');
        learnSpell(world, 'agony', 3);
        learnSpell(world, 'dispersal', 3);
        break;
    }
  } else if (depth === 4) {
    switch (build) {
      case 'shortBladeStabber':
        addItemToInventory(p, 'shroudOfAsh', 1);
        addItemToInventory(p, 'ringWillpower', 1);
        equipItem(world, 'shroudOfAsh');
        equipItem(world, 'ringWillpower');
        break;
      case 'longBladeDuelist':
        addItemToInventory(p, 'dragonfireBlade', 1);
        addItemToInventory(p, 'stormDragonShield', 1);
        equipItem(world, 'dragonfireBlade');
        equipItem(world, 'stormDragonShield');
        break;
      case 'axeCleaver':
        addItemToInventory(p, 'cinderwyrmJawblade', 1);
        addItemToInventory(p, 'elderWyrmscalePlate', 1);
        equipItem(world, 'cinderwyrmJawblade');
        equipItem(world, 'elderWyrmscalePlate');
        break;
      case 'maceCrusher':
        addItemToInventory(p, 'drainingEveningstar', 1);
        addItemToInventory(p, 'elderWyrmscalePlate', 1);
        equipItem(world, 'drainingEveningstar');
        equipItem(world, 'kiteShield');
        equipItem(world, 'elderWyrmscalePlate');
        break;
      case 'polearmLancer':
        addItemToInventory(p, 'glaiveOfReach', 1);
        addItemToInventory(p, 'elderWyrmscalePlate', 1);
        equipItem(world, 'glaiveOfReach');
        equipItem(world, 'elderWyrmscalePlate');
        break;
      case 'rangedMarksman':
        addItemToInventory(p, 'clockworkSiegeArbalest', 1);
        p.ammo = Math.min(99, p.ammo + 40);
        equipItem(world, 'clockworkSiegeArbalest');
        break;
      case 'pyroConjurer':
        addItemToInventory(p, 'astrolabeOfMinraud', 1);
        equipItem(world, 'astrolabeOfMinraud');
        break;
      case 'cryoNecroWarlock':
        addItemToInventory(p, 'astrolabeOfMinraud', 1);
        equipItem(world, 'astrolabeOfMinraud');
        break;
    }
  }
  recomputePlayerStats(p);
  replenishSpellSlots(p);
  p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.22));
}

function allocatePendingLevels(world: SimWorld, build: BuildId): void {
  while (world.player.stats.pendingStatPoints > 0) {
    const stat =
      build === 'shortBladeStabber' || build === 'rangedMarksman'
        ? 'dex'
        : build === 'pyroConjurer' || build === 'cryoNecroWarlock'
          ? 'int'
          : 'str';
    allocateStatPoint(world, stat);
  }
}

function pickCasterSpell(world: SimWorld, build: BuildId, dist: number, target: { archetype: EnemyArchetype; hp: number; maxHp: number; confuseTimer: number; slowTimer: number }, elapsed: number): SpellId | null {
  const p = world.player;
  const usable = (id: SpellId): boolean => {
    if (!p.knownSpells.includes(id)) return false;
    if (!isSpellUnlockedBySkills(p, id)) return false;
    if ((p.cooldowns[`spell:${id}`] ?? 0) > 0.05) return false;
    const sp = p.spellCharges[id] ?? 0;
    return sp > 0;
  };

  if (build === 'shortBladeStabber') {
    if (target.confuseTimer <= 0.3 && usable('confuse') && dist <= 7.5) return 'confuse';
    if (target.slowTimer <= 0.3 && usable('slow') && dist <= 7.5) return 'slow';
    if (usable('vulnerableHex') && dist <= 7.5) return 'vulnerableHex';
    return null;
  }

  if (build === 'pyroConjurer') {
    if (ENEMY_SPECS[target.archetype].isHydra && usable('fireball')) return 'fireball';
    const order: SpellId[] = ['fireStorm', 'fireball', 'chainLightning', 'ironShot', 'foxfire', 'magicDart'];
    for (const id of order) {
      if (usable(id)) return id;
    }
    return null;
  }

  if (build === 'cryoNecroWarlock') {
    if (p.hp < p.maxHp * 0.72 && dist <= 4.0 && usable('vampiricDraining')) return 'vampiricDraining';
    if (dist <= 3.2 && usable('dispersal') && Math.sin(elapsed) > 0.65) return 'dispersal';
    if (target.hp > target.maxHp * 0.6 && target.maxHp >= 140 && usable('agony')) return 'agony';
    const order: SpellId[] = dist <= 4.5
      ? ['freeze', 'boltOfCold', 'pain', 'magicDart']
      : ['boltOfCold', 'pain', 'freeze', 'magicDart'];
    for (const id of order) {
      if (usable(id)) return id;
    }
    return null;
  }

  return null;
}

function makeRunRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function runEncounter(
  world: SimWorld,
  build: BuildId,
  archetypes: EnemyArchetype[],
  depth: number,
  rng: () => number,
  maxSimSeconds = 48,
): { won: boolean; timedOut: boolean; elapsed: number; slain: number } {
  const p = world.player;
  world.outcome = 'none';
  world.outcomeDelayTimer = 0;
  world.locationMode = 'dungeon';
  world.dungeon.depth = depth;
  world.stats.floorTime = 0;
  world.shirenSpawnTimer = 9999;
  world.gigaSpawned = true;
  world.enemies = [];
  world.projectiles = [];

  const biggestRoom = [...world.dungeon.rooms].sort((a, b) => b.w * b.h - a.w * a.h)[0];
  const halfSpanX = biggestRoom ? Math.max(2.0, biggestRoom.w * 1.4 - 2.2) : 6.0;
  const halfSpanZ = biggestRoom ? Math.max(2.0, biggestRoom.h * 1.4 - 2.2) : 6.0;
  const jitterAngle = (rng() - 0.5) * 1.0;
  if (biggestRoom) {
    const startDist = Math.min(halfSpanZ * 0.72, 4.2);
    p.x = biggestRoom.centerX + Math.sin(jitterAngle) * Math.min(halfSpanX * 0.45, 2.2);
    p.z = biggestRoom.centerZ + Math.cos(jitterAngle) * startDist;
    p.y = biggestRoom.elevation;
    p.vy = 0;
  }

  const isKiter = build === 'rangedMarksman' || build === 'pyroConjurer' || build === 'cryoNecroWarlock';
  const baseRange = isKiter ? 6.4 : build === 'polearmLancer' ? 5.0 : 4.2;
  for (let i = 0; i < archetypes.length; i++) {
    const spread = (i - (archetypes.length - 1) * 0.5) * (1.2 + rng() * 0.5);
    const radialJitter = (rng() - 0.5) * 1.2;
    const rawEx = (biggestRoom?.centerX ?? p.x) + spread + radialJitter * 0.35;
    const rawEz = (biggestRoom?.centerZ ?? p.z) - Math.min(halfSpanZ * 0.72, baseRange * 0.55) + radialJitter * 0.5;
    const ex = biggestRoom ? Math.max(biggestRoom.centerX - halfSpanX, Math.min(biggestRoom.centerX + halfSpanX, rawEx)) : rawEx;
    const ez = biggestRoom ? Math.max(biggestRoom.centerZ - halfSpanZ, Math.min(biggestRoom.centerZ + halfSpanZ, rawEz)) : rawEz;
    const e = createEnemyFromSpec(world.nextEnemyId++, archetypes[i], ex, p.y, ez, 0, depth);
    e.aiState = 'pursue';
    world.enemies.push(e);
  }

  const dt = 1 / 20;
  let elapsed = 0;
  let potionCooldown = 0;
  const startKills = world.stats.enemiesSlain;
  const strafePhase = rng() * Math.PI * 2;
  const strafeFreq = 1.6 + rng() * 1.1;

  while (elapsed < maxSimSeconds && world.outcome === 'none') {
    const living = world.enemies.filter((e) => e.aiState !== 'dead');
    if (living.length === 0) {
      allocatePendingLevels(world, build);
      return { won: true, timedOut: false, elapsed, slain: world.stats.enemiesSlain - startKills };
    }

    potionCooldown = Math.max(0, potionCooldown - dt);
    if (p.hp < p.maxHp * 0.44 && potionCooldown <= 0) {
      if (useConsumableItem(world, 'potionHealWounds', [])) {
        potionCooldown = 1.6;
      }
    }
    const hasDot = p.statuses.some(
      (s) =>
        (s.id === 'poison' || s.id === 'toxic' || s.id === 'bleed' || s.id === 'burn') &&
        s.timer > 1.8,
    );
    const hasBadStatus = p.statuses.some(
      (s) =>
        (s.id === 'confuse' && s.timer > 0.5) ||
        (s.id === 'silence' && s.timer > 0.5),
    );
    if (potionCooldown <= 0 && hasDot) {
      if (useConsumableItem(world, 'potionAntidote', []) || useConsumableItem(world, 'potionCuring', [])) {
        potionCooldown = 1.2;
      }
    } else if (potionCooldown <= 0 && hasBadStatus) {
      if (useConsumableItem(world, 'potionCuring', [])) {
        potionCooldown = 1.2;
      }
    }

    living.sort(
      (a, b) =>
        Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
    );
    const target = living[0];
    const dx = target.x - p.x;
    const dz = target.z - p.z;
    const dist = Math.hypot(dx, dz);

    p.yaw = Math.atan2(-dx, -dz);
    const targetMidY = target.y + target.height * 0.52;
    const eyeY = p.y + 1.68;
    p.pitch = Math.max(-0.6, Math.min(0.6, Math.atan2(targetMidY - eyeY, Math.max(0.5, dist))));

    const input = emptyInput();
    const strafeSign = Math.sin(elapsed * strafeFreq + strafePhase + target.id) >= 0 ? 1 : -1;
    const weapon = ITEMS[p.equipment.weaponId];
    const reach = weapon?.reach ?? 3.0;
    const roomDist = biggestRoom
      ? Math.hypot(p.x - biggestRoom.centerX, p.z - biggestRoom.centerZ)
      : 0;

    if (build === 'rangedMarksman') {
      input.strafe = strafeSign * 0.8;
      if (dist < 6.4 && roomDist < 5.2) input.forward = -0.68;
      else if (dist > 11.5) input.forward = 0.7;
      input.attackPressed = true;
      input.attackHeld = true;
      input.attackKind = 'slashRight';
    } else if (build === 'pyroConjurer' || build === 'cryoNecroWarlock') {
      const chosen = pickCasterSpell(world, build, dist, target, elapsed);
      if (chosen) {
        const idealMin = build === 'cryoNecroWarlock' ? 3.8 : 5.8;
        input.strafe = strafeSign * 0.72;
        if (dist < idealMin && roomDist < 5.2) input.forward = -0.6;
        else if (dist > 10.5) input.forward = 0.75;
        equipAttackSpell(world, chosen);
        input.castEquippedPressed = true;
      } else {
        // Out of Wizardry spell slots — close in with elemental enhancer staff!
        input.forward = dist > 2.1 ? 0.95 : 0.25;
        input.strafe = strafeSign * 0.5;
      }
      if (dist <= reach + target.radius + 0.15) {
        input.attackPressed = true;
        input.attackHeld = !chosen;
        input.attackKind = 'slashRight';
      }
    } else if (build === 'shortBladeStabber') {
      const chosen = pickCasterSpell(world, build, dist, target, elapsed);
      if (chosen) {
        equipAttackSpell(world, chosen);
        input.castEquippedPressed = true;
      }
      if (dist > 2.0) {
        input.forward = 1;
        input.strafe = strafeSign * 0.55;
      } else {
        input.forward = 0.2;
        input.strafe = strafeSign * 0.75;
      }
      if (dist <= reach + target.radius + 0.15) {
        input.attackPressed = true;
        input.attackHeld = true;
        input.attackKind = 'slashRight';
      }
    } else if (build === 'polearmLancer') {
      if (dist > reach * 0.88) {
        input.forward = 0.9;
        input.strafe = strafeSign * 0.4;
      } else if (dist < reach * 0.6 && roomDist < 5.0) {
        input.forward = -0.55;
        input.strafe = strafeSign * 0.65;
      } else {
        input.strafe = strafeSign * 0.65;
      }
      if (dist <= reach + target.radius + 0.12) {
        input.attackPressed = true;
        input.attackHeld = true;
        input.attackKind = 'slashRight';
      }
    } else {
      if (dist > 2.15) {
        input.forward = 1;
        input.strafe = strafeSign * 0.35;
      } else {
        input.forward = 0.25;
        input.strafe = strafeSign * 0.62;
      }
      if (dist <= reach + target.radius + 0.15) {
        input.attackPressed = true;
        input.attackHeld = true;
        input.attackKind = build === 'maceCrusher' ? 'chop' : 'slashRight';
      }
    }

    stepSimulation(world, input, dt);
    allocatePendingLevels(world, build);
    elapsed += dt;
  }

  const allDead = world.enemies.every((e) => e.aiState === 'dead');
  return {
    won: world.outcome === 'none' && allDead,
    timedOut: world.outcome === 'none' && !allDead,
    elapsed,
    slain: world.stats.enemiesSlain - startKills,
  };
}

// Pre-generate 16 real dungeon templates and clear interior obstacles inside their main arena chamber so bot combat never stalls on pillar snags
const ARENA_TEMPLATES: DungeonLayout[] = (() => {
  const list: DungeonLayout[] = [];
  for (let idx = 0; list.length < 16 && idx < 64; idx++) {
    const d = generateDungeon(7100 + idx * 137, 1, false, 'crypt');
    const biggest = [...d.rooms].sort((a, b) => b.w * b.h - a.w * a.h)[0];
    if (biggest && biggest.w >= 6 && biggest.h >= 6) {
      // Ensure every tile inside the main arena room is unobstructed flat floor and seal its outer border so fights resolve cleanly
      for (let gz = biggest.z - 1; gz <= biggest.z + biggest.h; gz++) {
        for (let gx = biggest.x - 1; gx <= biggest.x + biggest.w; gx++) {
          const idxTile = gz * d.gridSize + gx;
          const tile = d.tiles[idxTile];
          if (!tile) continue;
          const isBorder =
            gz < biggest.z ||
            gz >= biggest.z + biggest.h ||
            gx < biggest.x ||
            gx >= biggest.x + biggest.w;
          if (isBorder) {
            tile.solid = true;
          } else {
            tile.solid = false;
            tile.isPlatform = false;
            tile.rampDir = null;
            tile.elevation = biggest.elevation;
          }
        }
      }
      const halfW = biggest.w * d.tileSize * 0.55;
      const halfH = biggest.h * d.tileSize * 0.55;
      d.pillars = d.pillars.filter(
        (pr) =>
          Math.abs(pr.x - biggest.centerX) > halfW ||
          Math.abs(pr.z - biggest.centerZ) > halfH,
      );
      list.push(d);
    }
  }
  return list;
})();

function drawPack(pool: EnemyArchetype[], count: number, rng: () => number): EnemyArchetype[] {
  const out: EnemyArchetype[] = [];
  for (let i = 0; i < count; i++) {
    out.push(pool[Math.floor(rng() * pool.length)]);
  }
  return out;
}

export function simulateFullRun(build: BuildId, seed: number): RunResult & { endReason: string; hadOod: boolean } {
  const rng = makeRunRng(seed);
  const template = ARENA_TEMPLATES[Math.floor(rng() * ARENA_TEMPLATES.length)];
  const world = createInitialWorld(seed, template, 1, undefined, undefined, true);
  world.outcome = 'none';
  world.locationMode = 'dungeon';
  setupBuild(world, build);

  const f1Pool: EnemyArchetype[] = ['hobgoblin', 'killerBee', 'crimsonImp', 'orcWizard', 'centaur', 'skeleton', 'glassMoth'];
  const f2Pool: EnemyArchetype[] = ['ogre', 'orcPriest', 'spriggan', 'yaktaur', 'necromancer', 'gargoyle', 'acidBlob', 'glassMoth'];
  const f3Pool: EnemyArchetype[] = ['deathKnight', 'deepElfPyro', 'magmaWarden', 'ironVulture', 'cultAcolyte', 'iceFiend', 'redTransmigrant', 'vaultTitan'];
  const oodPool: EnemyArchetype[] = ['ogre', 'gargoyle', 'deathKnight', 'deepElfPyro'];
  const bosses: EnemyArchetype[] = ['mireHydra', 'cinderDragon', 'frostWyrm', 'abyssalHydra'];

  const f1a = drawPack(f1Pool, 3, rng);
  const f1b = drawPack(f1Pool, 3, rng);
  const f2a = drawPack(f2Pool, 3, rng);
  const f2b = drawPack(f2Pool, 3, rng);
  let hadOod = false;
  if (rng() < 0.14) {
    hadOod = true;
    f2b[0] = oodPool[Math.floor(rng() * oodPool.length)];
  }
  const f3a = drawPack(f3Pool, 2 + (rng() < 0.45 ? 1 : 0), rng);
  const f3b = drawPack(f3Pool, 2 + (rng() < 0.45 ? 1 : 0), rng);
  const boss = bosses[Math.floor(rng() * bosses.length)];

  let totalSec = 0;
  let totalSlain = 0;
  let floorsCleared = 0;
  let bossSlain = false;
  let endReason = 'WIN';

  const floors: { depth: number; rooms: EnemyArchetype[][]; isBoss?: boolean }[] = [
    { depth: 1, rooms: [f1a, f1b] },
    { depth: 2, rooms: [f2a, f2b] },
    { depth: 3, rooms: [f3a, f3b] },
    { depth: 4, rooms: [[boss]], isBoss: true },
  ];

  for (const floor of floors) {
    if (floor.depth > 1) {
      upgradeForFloor(world, build, floor.depth);
    }
    let floorAlive = true;
    for (let rIdx = 0; rIdx < floor.rooms.length; rIdx++) {
      const pack = floor.rooms[rIdx];
      const res = runEncounter(world, build, pack, floor.depth, rng, floor.isBoss ? 78 : 48);
      totalSec += res.elapsed;
      totalSlain += res.slain;
      if (!res.won || world.outcome !== 'none') {
        floorAlive = false;
        const tag = floor.isBoss ? `D${floor.depth}B` : `D${floor.depth}R${rIdx + 1}`;
        endReason = res.timedOut ? `TIME:${tag}` : `DEAD:${tag}`;
        break;
      }
      world.player.hp = Math.min(world.player.maxHp, world.player.hp + 8);
    }
    if (!floorAlive) break;
    floorsCleared += 1;
    if (floor.isBoss) bossSlain = true;
  }

  return {
    build,
    seed,
    survivedAllFloors: floorsCleared === 4 && world.outcome === 'none',
    floorsCleared,
    finalXl: world.player.stats.xl,
    hpPctEnd: Math.round((Math.max(0, world.player.hp) / Math.max(1, world.player.maxHp)) * 100),
    enemiesSlain: totalSlain,
    bossSlain,
    bossArchetype: boss,
    simSeconds: Math.round(totalSec * 10) / 10,
    endReason,
    hadOod,
  };
}

test('1,000-Run DCSS Balance Simulation (125 runs × 8 builds across D:1-D:4 + Elder Dragons & Hydras)', () => {
  const runsPerBuild = 125;
  const seedOffset = Number(process.env.SIM_SEED_OFFSET || '0');
  const allResults: (RunResult & { endReason: string; hadOod: boolean })[] = [];

  for (let bIdx = 0; bIdx < ALL_BUILDS.length; bIdx++) {
    const build = ALL_BUILDS[bIdx];
    for (let i = 0; i < runsPerBuild; i++) {
      const seed = seedOffset + 4100 + i * 29 + bIdx * 1013;
      allResults.push(simulateFullRun(build, seed));
    }
  }

  assert.equal(allResults.length, 1000, 'Must execute exactly 1,000 full simulated combat runs');

  const dumpPath = process.env.SIM_DUMP_PATH;
  if (dumpPath) {
    const buildCode: Record<BuildId, string> = {
      shortBladeStabber: 'SB',
      longBladeDuelist: 'LB',
      axeCleaver: 'AX',
      maceCrusher: 'MC',
      polearmLancer: 'PL',
      rangedMarksman: 'RG',
      pyroConjurer: 'PY',
      cryoNecroWarlock: 'CN',
    };
    const bossCode: Record<string, string> = {
      mireHydra: 'MHyd',
      cinderDragon: 'CDrg',
      frostWyrm: 'FWrm',
      abyssalHydra: 'AHyd',
    };
    const rows = allResults.map((r, idx) =>
      `${String(idx + 1).padStart(4, '0')} ${buildCode[r.build]} s${r.seed} ${r.endReason.padEnd(9)} F${r.floorsCleared} XL${r.finalXl} ${String(r.enemiesSlain).padStart(2)}k ${String(r.hpPctEnd).padStart(3)}% ${r.simSeconds.toFixed(1).padStart(5)}s ${bossCode[r.bossArchetype] ?? r.bossArchetype}${r.hadOod ? ' OOD' : ''}`,
    );
    fs.writeFileSync(dumpPath, rows.join('\n'), 'utf8');
  }

  console.log('\n=== SARXOLITH 1,000-RUN DCSS COMBAT BALANCE REPORT ===');
  let globalMaxXl = 1;
  for (const build of ALL_BUILDS) {
    const group = allResults.filter((r) => r.build === build);
    const wins = group.filter((r) => r.survivedAllFloors).length;
    const bossKills = group.filter((r) => r.bossSlain).length;
    const avgFloors = group.reduce((s, r) => s + r.floorsCleared, 0) / group.length;
    const avgXl = group.reduce((s, r) => s + r.finalXl, 0) / group.length;
    const maxXl = group.reduce((m, r) => Math.max(m, r.finalXl), 1);
    if (maxXl > globalMaxXl) globalMaxXl = maxXl;
    const avgHp = group.reduce((s, r) => s + r.hpPctEnd, 0) / group.length;
    const avgSec = group.reduce((s, r) => s + r.simSeconds, 0) / group.length;
    console.log(
      `[${build.padEnd(17)}] Clear: ${String(wins).padStart(3)}/${group.length} (${String(Math.round((wins / group.length) * 100)).padStart(3)}%) | Bosses: ${String(bossKills).padStart(3)} | Floors: ${avgFloors.toFixed(2)} | XL: ${avgXl.toFixed(2)} (max ${maxXl}) | EndHP: ${String(Math.round(avgHp)).padStart(2)}% | Time: ${avgSec.toFixed(1)}s`,
    );
  }

  const byBoss = new Map<EnemyArchetype, { fights: number; kills: number }>();
  for (const r of allResults) {
    if (r.floorsCleared >= 3) {
      const entry = byBoss.get(r.bossArchetype) ?? { fights: 0, kills: 0 };
      entry.fights += 1;
      if (r.bossSlain) entry.kills += 1;
      byBoss.set(r.bossArchetype, entry);
    }
  }
  console.log('--- Colossal Boss Lethality (D:4 encounters across 1,000 runs) ---');
  for (const [boss, stats] of byBoss.entries()) {
    console.log(
      `  ${boss.padEnd(14)}: ${stats.kills}/${stats.fights} slain (${Math.round((stats.kills / Math.max(1, stats.fights)) * 100)}% player win rate)`,
    );
  }

  const totalWins = allResults.filter((r) => r.survivedAllFloors).length;
  const overallClearPct = (totalWins / allResults.length) * 100;
  console.log(`Overall 1,000-run clear rate: ${totalWins}/1000 (${overallClearPct.toFixed(1)}%) | Highest XL reached: XL ${globalMaxXl}/27`);

  // DCSS Philosophy: challenging yet rewarding across every build (no unwinnable trap, no trivial 100% auto-win!)
  for (const build of ALL_BUILDS) {
    const group = allResults.filter((r) => r.build === build);
    const clearRate = group.filter((r) => r.survivedAllFloors).length / group.length;
    const avgXl = group.reduce((s, r) => s + r.finalXl, 0) / group.length;
    assert.ok(
      clearRate >= 0.30,
      `${build} clear rate ${(clearRate * 100).toFixed(1)}% is too punishing (<30%) — recalibrate!`,
    );
    assert.ok(
      clearRate <= 0.90,
      `${build} clear rate ${(clearRate * 100).toFixed(1)}% is too trivial (>90%) — recalibrate!`,
    );
    assert.ok(
      avgXl >= 2.0 && avgXl <= 8.5,
      `${build} average XL ${avgXl.toFixed(2)} is outside healthy D:1-D:4 progression (2.0..8.5)`,
    );
  }
});
