import {
  ABSURD_RELIC_POOL,
  ABYSS_ENEMY_ARCHETYPES,
  ALL_SKILLS,
  ALL_SPELL_CIRCLES,
  CIRCLE_ROMAN,
  CLASSES,
  DCSS_ARTIFACT_POOL,
  ENEMY_SPECS,
  GODS,
  ITEMS,
  MAX_SKILL_LEVEL,
  MUTATIONS,
  RARITY_META,
  RARE_DRAGON_DEMONIC_POOL,
  SKILL_SPECS,
  SPELLS,
  TAVERN_FOOD_MENU,
  WEAPON_BRAND_META,
  computeRankProfile,
  createEmptySpellSlots,
  createInitialSkills,
  getItemDef,
  getItemRarity,
  isUltraLootItem,
  skillXpForNextLevel,
  xpRequiredForNextLevel,
} from './content';
import {
  DCSS_EXTRA_ENEMY_GEAR_DROPS,
  addMutation,
  enforceMutationSlotLocks,
  getActiveTalismanForm,
  getActiveWeaponBrand,
  getEquippedItemDefs,
  getEvocableCharges,
  getMutationRank,
  getTomeSpellIds,
  grantRandomMutation,
  pickNamedUniqueForFloor,
  rechargeEvocablesOnKill,
  removeBadMutation,
  resPipToDamageMult,
  toggleStealthMode,
} from './dcssSimulationHelpers';
import {
  getArmourEncumbranceProfile,
  getItemEquipSlotKey,
  getItemImpactWarning,
  getMeldedSlotsForForm,
  getNaturalFormWeapon,
  getShieldPenaltyProfile,
  getSlotRestriction,
  getTalismanSkillProfile,
  getWeaponAttackProfile,
  getWeaponBaseTiming,
  isSlotMelded,
} from './gearPenalties';
export {
  addMutation,
  enforceMutationSlotLocks,
  getActiveTalismanForm,
  getActiveWeaponBrand,
  getArmourEncumbranceProfile,
  getEvocableCharges,
  getItemEquipSlotKey,
  getItemImpactWarning,
  getMeldedSlotsForForm,
  getNaturalFormWeapon,
  getShieldPenaltyProfile,
  getSlotRestriction,
  getTalismanSkillProfile,
  getTomeSpellIds,
  getWeaponAttackProfile,
  getWeaponBaseTiming,
  isSlotMelded,
  removeBadMutation,
  toggleStealthMode,
};
import {
  createRandomSeed,
  generateDungeon,
  generateWildernessAmbush,
  getTile,
  resolveDungeonStratumTheme,
  hasDungeonLineOfSight,
  pickShirenSpawnTile,
  resolveDungeonCollisions,
  revealExploredTiles,
  sampleCeilingHeight,
  sampleFloorHeight,
  worldToGrid,
} from './dungeon';
import { generateOpeningLetter } from './lore';
import { generateUniqueNpcName } from './names';
import { generateTavernLayout, resolveTavernCollisions } from './tavern';
import {
  DEFAULT_START_HOUR,
  MORNING_WAKE_HOUR,
  WORLD_HOURS_PER_REAL_SEC,
  generateEcumenicalTempleCity,
  generateTownLayout,
  getBuildingClosedReason,
  getItemSellPrice,
  isBuildingOpenAtHour,
  isCitizenOutAtHour,
  isNpcOutAtHour,
  normalizeWorldHour,
  resolveTownPropCollisions,
} from './town';
import {
  canEnterQuestDungeon,
  computeQuestDepthFromRank,
  computeTravelDays,
  computeTravelOptions,
  findSovereignRulerCapital,
  getSettlementsInBounds,
  getStartingSettlement,
} from './world';
import type {
  CharacterClassId,
  DaggerfallQuest,
  DungeonBiome,
  DungeonLayout,
  DungeonTree,
  EnchantableArmourSlot,
  EnemyArchetype,
  EnemyState,
  GodAbilityId,
  ItemDef,
  GodId,
  HeroRpState,
  LootState,
  PillarCollider,
  PlayerSkills,
  PlayerState,
  ProjectileKind,
  ProjectileState,
  QuestRelicState,
  RpActionKind,
  SimEvent,
  SimInput,
  SimWorld,
  SkillId,
  SkillTrainingMode,
  SkyboxTheme,
  SpellCircle,
  SpellId,
  SpellSlotPool,
  StatusEffectId,
  SummonAllyKind,
  SummonAllyState,
  SwingKind,
  SwingSpec,
  TownDecorKind,
  TownLayout,
  TownBuilding,
  TravelMode,
  WeaponClass,
  WeaponElement,
  WorldSettlement,
} from './types';

export const MAX_ENCHANT_LEVEL = 9;
export const MAX_MEMORIZED_SPELLS = 21;
export const ENCHANTABLE_ARMOUR_SLOTS: EnchantableArmourSlot[] = [
  'bodyId',
  'shieldId',
  'headId',
  'cloakId',
  'glovesId',
  'bootsId',
  'legsId',
];
export const ACTION_TURN_LOCK_DURATION = 0.85;

function heroPrng(seed: number): () => number {
  let a = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createInitialRpState(seed = 1): HeroRpState {
  const rng = heroPrng(seed);
  const heroGender: 'female' | 'male' = rng() < 0.5 ? 'female' : 'male';
  const heroName = generateUniqueNpcName(rng, heroGender);
  return {
    heroName,
    heroGender,
    epithet: 'Wandering Sell-Sword',
    renown: 0,
    oathsSworn: 0,
    roundsBought: 0,
    tearsShared: 0,
    petsBefriended: 0,
    almsGiven: 0,
    chronicle: [`${heroName} arrived at the borderlands with an iron blade and a dry canteen.`],
  };
}

function recomputeRpEpithet(rp: HeroRpState): void {
  if (rp.renown >= 45) {
    rp.epithet = 'Legend of the Weeping Marches';
  } else if (rp.oathsSworn >= 3 && rp.renown >= 18) {
    rp.epithet = 'Oath-Keeper of the Realm';
  } else if (rp.roundsBought >= 3) {
    rp.epithet = 'Patron of Every Hearth';
  } else if (rp.petsBefriended >= 3) {
    rp.epithet = 'Friend of Alley & Hound';
  } else if (rp.tearsShared >= 3) {
    rp.epithet = 'Confessor of Sad Skies';
  } else if (rp.almsGiven >= 3) {
    rp.epithet = 'Almoner of the Bells';
  } else if (rp.renown >= 20) {
    rp.epithet = 'Knight-Errant of Fortune';
  } else if (rp.renown >= 8) {
    rp.epithet = 'Seasoned Wayfarer';
  } else {
    rp.epithet = 'Wandering Sell-Sword';
  }
}

function appendChronicle(world: SimWorld, entry: string): void {
  world.rp.chronicle.unshift(`Day ${world.worldDay}: ${entry}`);
  if (world.rp.chronicle.length > 14) {
    world.rp.chronicle.length = 14;
  }
}

export const PLAYER_EYE_HEIGHT = 1.66;
export const PLAYER_RADIUS = 0.56;
export const PLAYER_RUN_SPEED = 12.6;
export const PLAYER_ACCEL_GROUND = 76.0;
export const PLAYER_ACCEL_AIR = 34.0;
export const PLAYER_FRICTION = 10.5;
export const PLAYER_JUMP_VELOCITY = 10.2;
export const PLAYER_GRAVITY = 24.5;
export const COYOTE_TIME = 0.14;
export const JUMP_BUFFER_TIME = 0.15;
export const AERIAL_CRIT_HEIGHT = 0.32;
export const AERIAL_CRIT_MULT = 1.45;

export const ENEMY_BASE_HEIGHT = 2.2;
export const ENEMY_DEATH_DURATION = 0.7;
export const DOWNSTAIRS_TRIGGER_RADIUS = 1.6;
export const DOWNSTAIRS_INTERACT_RADIUS = 3.4;
export const LOOT_PICKUP_RADIUS = 1.75;

// Creeping floor pressure -> escalates to UNKILLABLE HARVESTER after 3 minutes (180s)!
const SHIREN_TIER1_TIME = 55.0;
const SHIREN_TIER2_TIME = 105.0;
const SHIREN_TIER3_TIME = 150.0;
export const GIGA_SPAWN_TIME = 180.0;
const SHIREN_SPAWN_INTERVAL = 28.0;
const MAX_LIVING_ENEMIES = 58;

export const SWING_SPECS: Record<SwingKind, SwingSpec> = {
  slashRight: {
    kind: 'slashRight',
    label: 'Right Slash',
    windup: 0.085,
    active: 0.125,
    recovery: 0.175,
    damageMult: 1.0,
    reachBonus: 0,
    arcBonus: 0.15,
    knockbackMult: 1.0,
    staggerPower: 0.55,
  },
  slashLeft: {
    kind: 'slashLeft',
    label: 'Left Slash',
    windup: 0.085,
    active: 0.125,
    recovery: 0.175,
    damageMult: 1.0,
    reachBonus: 0,
    arcBonus: 0.15,
    knockbackMult: 1.0,
    staggerPower: 0.55,
  },
  chop: {
    kind: 'chop',
    label: 'Overhead Chop',
    windup: 0.135,
    active: 0.14,
    recovery: 0.24,
    damageMult: 1.32,
    reachBonus: 0.2,
    arcBonus: -0.25,
    knockbackMult: 1.35,
    staggerPower: 0.95,
  },
  thrust: {
    kind: 'thrust',
    label: 'Lunging Thrust',
    windup: 0.095,
    active: 0.12,
    recovery: 0.19,
    damageMult: 1.12,
    reachBonus: 0.55,
    arcBonus: -0.5,
    knockbackMult: 0.9,
    staggerPower: 0.72,
  },
};

const PROJECTILE_COLORS: Record<ProjectileKind, number> = {
  arrow: 0xfde68a,
  heavyBolt: 0xe2e8f0,
  magicDart: 0xf472b6,
  fireball: 0xff5a1f,
  frostShard: 0x38bdf8,
  ironShot: 0xcbd5e1,
  acidGlob: 0x4ade80,
  smiteOrb: 0xfacc15,
  painBolt: 0xe879f9,
  gazeBolt: 0xfde047,
  venomBolt: 0x22c55e,
  lightningBolt: 0x38bdf8,
  spiritBlade: 0xf472b6,
  iceblast: 0x7dd3fc,
  mindburst: 0xe879f9,
  thrownRock: 0x9aa2a8,
  thrownJavelin: 0xd0d8e0,
  thrownBomb: 0xff6e38,
};

const STATUS_META: Record<StatusEffectId, { label: string; positive: boolean }> = {
  poison: { label: 'POISON', positive: false },
  toxic: { label: 'TOXIC BLIGHT', positive: false },
  bleed: { label: 'BLEEDING', positive: false },
  burn: { label: 'BURNING', positive: false },
  slow: { label: 'SLOW', positive: false },
  corrode: { label: 'CORRODE', positive: false },
  confuse: { label: 'CONFUSE', positive: false },
  vulnerable: { label: 'VULNERABLE', positive: false },
  silence: { label: 'SILENCED', positive: false },
  petrify: { label: 'PETRIFIED', positive: false },
  drain: { label: 'DRAINED', positive: false },
  blind: { label: 'BLINDED', positive: false },
  mesmerised: { label: 'MESMERISED', positive: false },
  constricted: { label: 'CONSTRICTED', positive: false },
  marked: { label: 'MARKED', positive: false },
  berserkExhaust: { label: 'EXHAUSTED', positive: false },
  haste: { label: 'HASTE', positive: true },
  might: { label: 'MIGHT', positive: true },
  brilliance: { label: 'BRILLIANCE', positive: true },
  berserk: { label: 'BERSERK', positive: true },
  icyArmour: { label: 'FROST WARD', positive: true },
  repelMissiles: { label: 'REPEL MSL', positive: true },
  resistance: { label: 'RESISTANCE', positive: true },
  antidoteWard: { label: 'ANTIDOTE WARD', positive: true },
  wellFed: { label: 'WELL-FED', positive: true },
  steadyNerves: { label: 'STEADY NERVES', positive: true },
  invisibility: { label: 'INVISIBLE', positive: true },
  lignification: { label: 'TREE FORM', positive: true },
  enlightenment: { label: 'ENLIGHTENED', positive: true },
  ambrosia: { label: 'AMBROSIA', positive: true },
  fogCloud: { label: 'FOG VEIL', positive: true },
  mutated: { label: 'MUTAGENIC', positive: false },
  swiftness: { label: 'SWIFTNESS', positive: true },
  deathChannel: { label: 'DEATH CHANNEL', positive: true },
  battlesphere: { label: 'BATTLESPHERE', positive: true },
  stealthVeil: { label: 'STEALTH', positive: true },
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Reworked MR contested curve (steep logistic sigmoid).
 * Standard D:1-D:4 hexes sit around 55-100 hexPower; The Abyss & Void Sovereign
 * push 185-235 hexPower, making dedicated high-MR gear & wards genuinely essential!
 */
export function computeHexChance(hexPower: number, targetMr: number): number {
  const diff = hexPower - targetMr;
  return clamp(1 / (1 + Math.exp(-diff / 28)), 0.04, 0.96);
}

/**
 * Converts a target's Magic Resistance (MR) into a readable resist % against a reference hex.
 */
export function mrToResistPct(mr: number, refPower = 90): number {
  return Math.round((1 - computeHexChance(refPower, mr)) * 100);
}

/**
 * Baseline Rank floor driven purely by the passage of time and campaign progress.
 * Even pacifist / low-profile play cannot halt baseline escalation forever.
 */
export function computeRankFloor(world: Pick<SimWorld, 'worldDay' | 'stats'> & { player?: PlayerState }): number {
  const xl = world.player?.stats?.xl ?? 1;
  return clamp(Math.max(0, xl - 1) * 0.6 + (Math.max(1, world.worldDay) - 1) * 0.12, 0, 48);
}

/**
 * Escalates dynamic RANK (driven by dealing damage, slaying foes, bosses, leveling XL, and delving dungeons)
 * and immediately unlocks deeper dungeon delves up to D:10. Rank is strictly monotonic and never decreases.
 */
export function advanceRank(world: SimWorld, delta: number): number {
  const floor = computeRankFloor(world);
  const next = clamp(Math.max(world.rank, floor, world.rank + Math.max(0, delta)), 0, 120);
  world.rank = Math.round(next * 100) / 100;
  if (world.rank > world.maxRankReached) {
    world.maxRankReached = world.rank;
  }
  const unlockedFromRank = computeQuestDepthFromRank(world.rank, world.player?.stats?.xl ?? 1);
  world.maxDungeonDepthUnlocked = Math.min(
    10,
    Math.max(world.maxDungeonDepthUnlocked ?? 1, unlockedFromRank),
  );
  return world.rank;
}

/**
 * Legacy helper retained for API compatibility: Rank never decreases, so this simply enforces the baseline floor.
 */
export function coolExcessRank(world: SimWorld, _amount: number): number {
  return advanceRank(world, 0);
}

/**
 * Resource Starvation: scales merchant prices up as Garegga Rank rises.
 */
export function getRankAdjustedShopPrice(basePrice: number, rank: number): number {
  const mult = computeRankProfile(rank).priceMult;
  return Math.max(5, Math.round((basePrice * mult) / 5) * 5);
}

function normalizeAngle(rad: number): number {
  if (!Number.isFinite(rad)) return 0;
  const twoPi = Math.PI * 2;
  return (((rad + Math.PI) % twoPi) + twoPi) % twoPi - Math.PI;
}

export function chooseSwingFromMouseDelta(
  dx: number,
  dy: number,
  comboToggle: boolean,
): SwingKind {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absY > 7 && absY >= absX * 1.15) {
    return dy > 0 ? 'chop' : 'thrust';
  }
  if (absX > 7) {
    return dx > 0 ? 'slashRight' : 'slashLeft';
  }
  return comboToggle ? 'slashLeft' : 'slashRight';
}

export function hasStatus(player: PlayerState, id: StatusEffectId): boolean {
  return player.statuses.some((s) => s.id === id && s.timer > 0);
}

export function applyStatus(player: PlayerState, id: StatusEffectId, duration: number): void {
  const existing = player.statuses.find((s) => s.id === id);
  if (existing) {
    existing.timer = Math.max(existing.timer, duration);
    existing.maxTimer = Math.max(existing.maxTimer, duration);
  } else {
    const meta = STATUS_META[id];
    player.statuses.push({
      id,
      label: meta.label,
      timer: duration,
      maxTimer: duration,
      positive: meta.positive,
    });
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// WIZARDRY-STYLE VANCIAN SPELL CIRCLES (I–VII)
// Players begin every dungeon delve with full per-circle charges; casting any
// spell in Circle N consumes 1 charge from Circle N's shared pool.
// ═══════════════════════════════════════════════════════════════════════════════
const CIRCLE_REQ_SC: Record<SpellCircle, number> = {
  1: 0,
  2: 1,
  3: 3,
  4: 5,
  5: 7,
  6: 10,
  7: 13,
};
const CIRCLE_REQ_XL: Record<SpellCircle, number> = {
  1: 1,
  2: 2,
  3: 4,
  4: 6,
  5: 8,
  6: 10,
  7: 12,
};

export function getWeaponSkillId(weaponClass?: WeaponClass): SkillId {
  switch (weaponClass) {
    case 'dagger':
      return 'shortBlades';
    case 'sword':
      return 'longBlades';
    case 'axe':
      return 'axes';
    case 'club':
      return 'macesFlails';
    case 'polearm':
      return 'polearms';
    case 'staff':
      return 'staves';
    case 'bow':
    case 'crossbow':
      return 'ranged';
    default:
      return 'longBlades';
  }
}

type SpellCasterLike = Pick<
  PlayerState,
  'classId' | 'skills' | 'stats' | 'equipment' | 'statuses'
> & { godId?: GodId };

export function getSpellSchoolAverage(player: SpellCasterLike, spellId: SpellId): number {
  const spell = SPELLS[spellId];
  if (!spell || !spell.schools.length) return player.skills?.spellcasting?.level ?? 0;
  let sum = 0;
  for (const s of spell.schools) {
    sum += player.skills?.[s]?.level ?? 0;
  }
  return sum / spell.schools.length;
}

export function isSpellUnlockedBySkills(player: SpellCasterLike, spellId: SpellId): boolean {
  const spell = SPELLS[spellId];
  if (!spell) return false;
  if (player.godId && player.godId !== 'none' && GODS[player.godId]?.forbidsSpells) return false;
  if (spell.circle <= 1 || spell.minSchoolSkill <= 0) return true;
  const sc = player.skills?.spellcasting?.level ?? 0;
  const bestSchool = spell.schools.reduce(
    (best, id) => Math.max(best, player.skills?.[id]?.level ?? 0),
    0,
  );
  const effective = bestSchool + sc * 0.55 + Math.max(0, player.stats.xl - 1) * 0.5;
  return effective >= spell.minSchoolSkill;
}

/**
 * Authentic DCSS transparent Spell Failure % (0..95%).
 * Lowered by training the spell's Magic School(s), Spellcasting, and INT;
 * raised by heavy body/shield encumbrance (mitigated by STR & Armour skill).
 */
export function getSpellFailureRate(player: SpellCasterLike, spellId: SpellId): number {
  const spell = SPELLS[spellId];
  if (!spell) return 95;
  const cls = CLASSES[player.classId];
  if (cls?.forbidsSpells) return 100;
  if (player.godId && player.godId !== 'none' && GODS[player.godId]?.forbidsSpells) return 100;

  const sc = player.skills?.spellcasting?.level ?? 0;
  const schoolAvg = getSpellSchoolAverage(player, spellId);
  const intel = player.stats.int;

  const armourProf = getArmourEncumbranceProfile(player, getItemDef);
  const shieldProf = getShieldPenaltyProfile(player, getItemDef);
  const armourPenalty = armourProf.spellFailPenalty;
  const shieldPenalty = shieldProf.spellFailPenalty;

  const hasBrilliance = player.statuses.some((s) => s.id === 'brilliance' && s.timer > 0);
  const sifBonus = player.godId === 'sifMuna' ? 12 : player.godId === 'ashenzari' ? 10 : 0;
  const equipFailReduction = (
    [
      ['weaponId', player.equipment.weaponId],
      ['headId', player.equipment.headId],
      ['bodyId', player.equipment.bodyId],
      ['ringId', player.equipment.ringId],
      ['ring2Id', player.equipment.ring2Id ?? null],
      ['amuletId', player.equipment.amuletId ?? null],
    ] as const
  ).reduce((sum, [slot, id]) => {
    if (isSlotMelded(player, slot, getItemDef)) return sum;
    return sum + (getItemDef(id)?.spellFailReduction ?? 0);
  }, 0);
  const difficulty = (spell.circle - 1) * 16 + spell.minSchoolSkill * 3.8;
  const mastery =
    schoolAvg * 11.5 +
    sc * 4.5 +
    Math.max(0, intel - 8) * 3.2 +
    Math.max(0, player.stats.xl - 1) * 2.0 +
    (hasBrilliance ? 22 : 0) +
    sifBonus +
    equipFailReduction;

  const baseFail = Math.max(-8, difficulty - mastery);
  const rawFail = baseFail + armourPenalty + shieldPenalty;
  return clamp(Math.round(rawFail), 0, 95);
}

export function getSpellSchoolPower(player: SpellCasterLike, spellId: SpellId): number {
  const spell = SPELLS[spellId];
  if (!spell) return player.stats.spellPower;
  const schoolAvg = getSpellSchoolAverage(player, spellId);
  const weapon = getItemDef(player.equipment.weaponId);
  const enhancerBonus =
    weapon?.enhancesSchool && spell.schools.includes(weapon.enhancesSchool) ? 1.25 : 1.0;
  const kikuBonus =
    player.godId === 'kikubaaqudgha' && spell.schools.includes('necromancy') ? 1.2 : 1.0;
  const base = player.stats.spellPower * 0.78 + schoolAvg * 6.5;
  return Math.round(base * enhancerBonus * kikuBonus);
}

export function computeMaxSpellSlots(player: PlayerState): SpellSlotPool {
  const pool = createEmptySpellSlots();
  const cls = CLASSES[player.classId] ?? CLASSES.fighter;
  if (cls.forbidsSpells) return pool;

  const xl = player.stats.xl;
  const intel = player.stats.int;
  const sc = player.skills?.spellcasting?.level ?? 0;
  const magicSchools: SkillId[] = [
    'conjurations',
    'fireMagic',
    'iceMagic',
    'hexes',
    'necromancy',
    'translocations',
  ];
  const highestSchool = magicSchools.reduce(
    (best, id) => Math.max(best, player.skills?.[id]?.level ?? 0),
    0,
  );
  const effectiveCaster = sc + highestSchool * 0.55;
  const itemBonusSlots = getEquippedItemDefs(player).reduce((sum, it) => sum + (it.bonusSpellSlots ?? 0), 0);

  for (const c of ALL_SPELL_CIRCLES) {
    const knowsCircleSpell = player.knownSpells.some((id) => SPELLS[id]?.circle === c);
    const unlocked =
      knowsCircleSpell ||
      (effectiveCaster >= CIRCLE_REQ_SC[c] &&
        xl >= Math.max(1, CIRCLE_REQ_XL[c] - Math.floor(effectiveCaster * 0.4))) ||
      (c === 1 && (player.knownSpells.length > 0 || intel >= 10 || effectiveCaster >= 0.5));
    if (!unlocked) {
      pool[c] = 0;
      continue;
    }
    const raw =
      4.2 -
      (c - 1) * 0.56 +
      xl * 0.34 +
      Math.max(0, intel - 8) * 0.22 +
      sc * 0.42 +
      highestSchool * 0.26 -
      (c - 1) * 0.3 +
      itemBonusSlots * (c <= 4 ? 0.8 : 0.45);
    pool[c] = clamp(Math.floor(Math.max(1, raw)), 1, 9);
  }
  return pool;
}

export function syncDerivedSpellCharges(player: PlayerState): void {
  for (const sp of player.knownSpells) {
    const def = SPELLS[sp];
    if (!def) continue;
    player.spellCharges[sp] = player.spellSlots[def.circle] ?? 0;
  }
}

export function replenishSpellSlots(player: PlayerState): void {
  player.maxSpellSlots = computeMaxSpellSlots(player);
  for (const c of ALL_SPELL_CIRCLES) {
    player.spellSlots[c] = player.maxSpellSlots[c];
  }
  syncDerivedSpellCharges(player);
}

// ═══════════════════════════════════════════════════════════════════════════════
// DCSS-STYLE SKILL SPECIALIZATION (OFF / + TRAIN / * FOCUS)
// Immediate XP distribution across active skills with steep non-linear XP ramp!
// ═══════════════════════════════════════════════════════════════════════════════
export function getSkillTrainingShares(skills: PlayerSkills): Record<SkillId, number> {
  let totalWeight = 0;
  for (const id of ALL_SKILLS) {
    const st = skills[id];
    if (!st || st.level >= MAX_SKILL_LEVEL) continue;
    totalWeight += st.mode === 'focus' ? 2 : st.mode === 'train' ? 1 : 0;
  }
  const shares = {} as Record<SkillId, number>;
  for (const id of ALL_SKILLS) {
    const st = skills[id];
    if (!st || st.level >= MAX_SKILL_LEVEL || totalWeight <= 0) {
      shares[id] = 0;
    } else {
      const w = st.mode === 'focus' ? 2 : st.mode === 'train' ? 1 : 0;
      shares[id] = Math.round((w / totalWeight) * 100);
    }
  }
  return shares;
}

export function setSkillTrainingMode(
  world: SimWorld,
  skillId: SkillId,
  mode: SkillTrainingMode,
): void {
  const st = world.player.skills[skillId];
  if (!st) return;
  st.mode = mode;
}

export function cycleSkillTrainingMode(world: SimWorld, skillId: SkillId): SkillTrainingMode {
  const st = world.player.skills[skillId];
  if (!st) return 'off';
  const next: SkillTrainingMode =
    st.mode === 'off' ? 'train' : st.mode === 'train' ? 'focus' : 'off';
  st.mode = next;
  return next;
}

export function distributeSkillXp(
  world: SimWorld,
  xpAmount: number,
  events: SimEvent[] = [],
  specificSkillId?: SkillId,
): void {
  if (xpAmount <= 0) return;
  const p = world.player;
  const skills = p.skills;

  const targets: { id: SkillId; weight: number }[] = [];
  if (specificSkillId) {
    const st = skills[specificSkillId];
    if (st && st.level < MAX_SKILL_LEVEL) {
      targets.push({ id: specificSkillId, weight: 1 });
    }
  } else {
    for (const id of ALL_SKILLS) {
      const st = skills[id];
      if (!st || st.level >= MAX_SKILL_LEVEL) continue;
      const w = st.mode === 'focus' ? 2 : st.mode === 'train' ? 1 : 0;
      if (w > 0) targets.push({ id, weight: w });
    }
    if (targets.length === 0 && skills.fighting.level < MAX_SKILL_LEVEL) {
      targets.push({ id: 'fighting', weight: 1 });
    }
  }

  const totalWeight = targets.reduce((acc, t) => acc + t.weight, 0);
  if (totalWeight <= 0) return;

  const prevMaxSlots = { ...p.maxSpellSlots };
  let leveledAny = false;

  for (const t of targets) {
    const st = skills[t.id];
    const ashMult = p.godId === 'ashenzari' ? 1.18 : 1.0;
    let remaining = ((xpAmount * t.weight) / totalWeight) * ashMult;
    const prevInt = Math.floor(st.level);

    let skillLoopGuard = 0;
    while (Number.isFinite(remaining) && remaining > 0.001 && st.level < MAX_SKILL_LEVEL && skillLoopGuard++ < 64) {
      const curInt = Math.floor(st.level);
      const frac = st.level - curInt;
      const costForLevel = Math.max(1, skillXpForNextLevel(curInt));
      const neededToNext = Math.max(0.01, (1 - frac) * costForLevel);
      if (remaining >= neededToNext) {
        remaining -= neededToNext;
        st.xp += neededToNext;
        st.level = Math.min(MAX_SKILL_LEVEL, curInt + 1);
      } else {
        st.xp += remaining;
        st.level = Math.min(MAX_SKILL_LEVEL, st.level + remaining / costForLevel);
        remaining = 0;
      }
    }
    st.level = Math.round(st.level * 100) / 100;

    const newInt = Math.floor(st.level);
    if (newInt > prevInt) {
      leveledAny = true;
      const spec = SKILL_SPECS[t.id];
      events.push({ type: 'skillLevelUp', skillId: t.id, level: newInt });
      if (!world.feedText || world.feedTimer < 1.5) {
        world.feedText = `SKILL UP: ${spec.name.toUpperCase()} ${newInt}`;
        world.feedTimer = 2.8;
      }
    }
  }

  recomputePlayerStats(p);
  if (leveledAny) {
    // When Spellcasting rises, immediately grant any newly unlocked Wizardry Circle capacity!
    for (const c of ALL_SPELL_CIRCLES) {
      const delta = p.maxSpellSlots[c] - (prevMaxSlots[c] ?? 0);
      if (delta > 0) {
        p.spellSlots[c] = Math.min(p.maxSpellSlots[c], p.spellSlots[c] + delta);
      }
    }
    syncDerivedSpellCharges(p);
  }
}

export function recomputePlayerStats(player: PlayerState): void {
  enforceMutationSlotLocks(player);
  const cls = CLASSES[player.classId] ?? CLASSES.fighter;
  const eq = player.equipment;
  const sk = player.skills;
  const worn = getEquippedItemDefs(player);

  let str = player.stats.baseStr;
  let intel = player.stats.baseInt;
  let dex = player.stats.baseDex;
  let rangedBonus = 0;
  let acBonus = 0;
  let evBonus = 0;
  let shBonus = 0;
  let mrBonus = 0;
  let hpBonus = 0;
  let speedBonus = 0;
  let jumpBonus = 0;
  let spellPowerBonus = 0;
  let totalEncumbrance = 0;
  let slayBonus = 0;
  let fireRes = 0;
  let coldRes = 0;
  let negRes = 0;
  let elecRes = 0;
  let corrRes = 0;
  let poisonRes = 0;
  let reflectChance = 0;
  let regenPerSec = 0;
  let stealthItemBonus = 0;
  let clarity = false;
  let seeInvisible = false;

  for (const item of worn) {
    str += item.strBonus ?? 0;
    intel += item.intBonus ?? 0;
    dex += item.dexBonus ?? 0;
    rangedBonus += item.rangedBonus ?? 0;
    acBonus += item.acBonus ?? 0;
    evBonus += item.evBonus ?? 0;
    shBonus += item.shBonus ?? 0;
    mrBonus += item.mrBonus ?? 0;
    hpBonus += item.hpBonus ?? 0;
    speedBonus += item.speedBonus ?? 0;
    jumpBonus += item.jumpBonus ?? 0;
    spellPowerBonus += item.spellPowerBonus ?? 0;
    totalEncumbrance += item.encumbrance ?? 0;
    slayBonus += item.slayBonus ?? 0;
    fireRes += item.fireRes ?? 0;
    coldRes += item.coldRes ?? 0;
    negRes += item.negRes ?? 0;
    if (item.elecRes) elecRes += 1;
    if (item.corrRes) corrRes += 1;
    if (item.poisonResist) poisonRes += 1;
    reflectChance += item.reflectChance ?? 0;
    regenPerSec += item.regenBonus ?? 0;
    if (item.clarity) clarity = true;
    if (item.id === 'helmSeeInvisible' || item.id === 'ringSeeInvisible' || item.armourEgo === 'seeInvisible') {
      seeInvisible = true;
    }
    if (item.armourEgo === 'stealth' || item.armourEgo === 'shadows') stealthItemBonus += 4;
    if (item.id === 'ringStealth') stealthItemBonus += 5;
    if (item.id === 'artHoodOfAssassin') stealthItemBonus += 6;
    if (item.id === 'artRobeOfNight') stealthItemBonus += 6;
    if (item.armourEgo === 'ponderous') speedBonus -= 0.7;
  }

  let slotArmourEnchantTotal = 0;
  if (player.armourSlotEnchants) {
    for (const slot of ENCHANTABLE_ARMOUR_SLOTS) {
      if (eq[slot] && !isSlotMelded(player, slot, getItemDef)) {
        slotArmourEnchantTotal += player.armourSlotEnchants[slot] ?? 0;
      }
    }
  }

  // Active Shapeshifting Talisman Form bonuses: scaled by Shapeshifting skill up to cap,
  // with a steep Max HP penalty if equipped below the talisman's minimum Shapeshifting skill!
  const activeTalisman = getActiveTalismanForm(player);
  let talismanHpPenaltyPct = 0;
  if (activeTalisman) {
    const tProfile = getTalismanSkillProfile(player, activeTalisman.id);
    talismanHpPenaltyPct = tProfile.hpPenaltyPct;
    const scale = tProfile.scaleFactor;
    acBonus += Math.round(activeTalisman.acBonus * scale);
    evBonus += Math.round(activeTalisman.evBonus * (activeTalisman.evBonus >= 0 ? scale : 1));
    slayBonus += Math.round(activeTalisman.slayBonus * scale);
    hpBonus += Math.round(activeTalisman.hpBonus * scale);
    str += Math.round(activeTalisman.strBonus * scale);
    dex += Math.round(activeTalisman.dexBonus * (activeTalisman.dexBonus >= 0 ? scale : 1));
    intel += Math.round(activeTalisman.intBonus * scale);
    mrBonus += Math.round(activeTalisman.mrBonus * scale);
    speedBonus += activeTalisman.speedBonus;
    if (activeTalisman.fireRes) fireRes += activeTalisman.fireRes;
    if (activeTalisman.coldRes) coldRes += activeTalisman.coldRes;
    if (activeTalisman.negRes) negRes += activeTalisman.negRes;
    if (activeTalisman.elecRes) elecRes += 1;
    if (activeTalisman.poisonResist) poisonRes += 1;
  }

  // Active Weapon Brand passive bonuses (e.g. Protection +7 AC, Speed)
  const activeBrand = getActiveWeaponBrand(player);
  if (activeBrand === 'protection') acBonus += 7;

  // Authentic DCSS Mutations (beneficial & harmful)
  let hpMultFromMuts = 1.0;
  for (const mut of player.mutations ?? []) {
    const r = mut.rank;
    if (r <= 0) continue;
    switch (mut.id) {
      case 'robust': hpMultFromMuts += 0.1 * r; break;
      case 'frail': hpMultFromMuts -= 0.1 * r; break;
      case 'toughSkin': acBonus += 2 * r; break;
      case 'agile': dex += 2 * r; evBonus += r; break;
      case 'clever': intel += 2 * r; break;
      case 'strong': str += 2 * r; break;
      case 'fireResMut': fireRes += r; break;
      case 'coldResMut': coldRes += r; break;
      case 'poisonResMut': poisonRes += 1; break;
      case 'elecResMut': elecRes += 1; break;
      case 'clarityMut': clarity = true; mrBonus += 20; break;
      case 'regenerationMut': regenPerSec += 1.4 * r; break;
      case 'claws': slayBonus += 3 * r; break;
      case 'horns': slayBonus += 2 * r; str += r; break;
      case 'hooves': slayBonus += 2 * r; speedBonus += 0.25 * r; break;
      case 'icemail': acBonus += 4; break;
      case 'wildMagic': spellPowerBonus += 35 * r; break;
      case 'deterioration':
        str = Math.max(4, str - r);
        intel = Math.max(4, intel - r);
        dex = Math.max(4, dex - r);
        break;
      default: break;
    }
  }

  const pietyStars = getPietyStars(player.piety);
  if (player.godId === 'okawaru') str += pietyStars * 2;
  if (player.godId === 'wuJian') {
    dex += pietyStars * 2;
    evBonus += pietyStars * 2;
    speedBonus += pietyStars * 0.18;
  }
  if (player.godId === 'sifMuna') intel += pietyStars * 2;
  if (player.godId === 'dithmenos') {
    evBonus += pietyStars * 3;
    mrBonus += pietyStars * 10;
    stealthItemBonus += pietyStars * 2;
  }
  if (player.godId === 'qazlal') {
    acBonus += pietyStars * 2;
    shBonus += pietyStars * 2;
    mrBonus += pietyStars * 8;
  }
  if (player.godId === 'trog') {
    hpBonus += 12 + pietyStars * 6;
    mrBonus += 10 + pietyStars * 5;
  }
  if (player.godId === 'shiningOne') {
    negRes += Math.min(3, 1 + Math.floor(pietyStars / 2));
    slayBonus += pietyStars;
    acBonus += Math.floor(pietyStars * 1.2);
  }
  if (player.godId === 'zin') {
    clarity = true;
    mrBonus += 25 + pietyStars * 10;
    acBonus += pietyStars;
  }
  if (player.godId === 'ru') {
    acBonus += pietyStars * 2;
    evBonus += pietyStars * 2;
    slayBonus += pietyStars * 2;
  }
  if (player.godId === 'ashenzari') {
    clarity = true;
    str += 2 + Math.floor(pietyStars * 0.8);
    intel += 2 + Math.floor(pietyStars * 0.8);
    dex += 2 + Math.floor(pietyStars * 0.8);
    slayBonus += pietyStars * 2;
  }
  if (player.godId === 'jiyva') {
    corrRes += 1;
    poisonRes += 1;
    regenPerSec += 0.5 + pietyStars * 0.25;
  }
  if (player.godId === 'cheibriados') {
    str += pietyStars * 3;
    intel += pietyStars * 3;
    dex += pietyStars * 3;
    acBonus += pietyStars * 2;
    speedBonus -= 0.9;
  }
  if (player.godId === 'uskayaw') {
    evBonus += pietyStars * 2;
    slayBonus += pietyStars * 2;
    speedBonus += 0.25 + pietyStars * 0.1;
  }
  if (player.godId === 'fedhas') {
    poisonRes += 1;
    hpBonus += 14 + pietyStars * 5;
  }
  if (player.godId === 'lugonu') {
    mrBonus += 20 + pietyStars * 9;
    evBonus += pietyStars * 2;
    slayBonus += pietyStars;
  }

  if (hasStatus(player, 'might')) str += 7;
  if (hasStatus(player, 'berserk')) str += 7;
  if (hasStatus(player, 'brilliance')) intel += 8;
  if (hasStatus(player, 'slow')) dex = Math.max(4, dex - 4);
  if (hasStatus(player, 'berserkExhaust')) {
    evBonus -= 4;
    speedBonus -= 1.2;
  }
  if (hasStatus(player, 'invisibility')) {
    evBonus += 14;
    stealthItemBonus += 10;
  }
  if (hasStatus(player, 'lignification')) {
    acBonus += 20;
    hpBonus += 45;
    poisonRes += 1;
    negRes += 1;
  }
  if (hasStatus(player, 'enlightenment')) {
    intel += 6;
    evBonus += 6;
    jumpBonus += 2.2;
    mrBonus += 45;
  }
  if (hasStatus(player, 'fogCloud')) {
    evBonus += 10;
  }
  if (hasStatus(player, 'swiftness')) {
    speedBonus += 1.8;
    evBonus += 5;
  }
  if (hasStatus(player, 'ambrosia')) {
    regenPerSec += 11.25;
  }
  if (hasStatus(player, 'resistance')) {
    fireRes += 1;
    coldRes += 1;
    elecRes += 1;
    poisonRes += 1;
    corrRes += 1;
  }
  if (hasStatus(player, 'blind')) {
    evBonus -= 5;
  }

  const fightingLvl = sk?.fighting?.level ?? 0;
  const armourLvl = sk?.armour?.level ?? 0;
  const dodgingLvl = sk?.dodging?.level ?? 0;
  const shieldsLvl = sk?.shields?.level ?? 0;
  const rangedLvl = sk?.ranged?.level ?? 0;
  const spellcastingLvl = sk?.spellcasting?.level ?? 0;
  const conjLvl = sk?.conjurations?.level ?? 0;
  const hexesLvl = sk?.hexes?.level ?? 0;
  const stealthLvl = sk?.stealth?.level ?? 0;

  const bodyMelded = isSlotMelded(player, 'bodyId', getItemDef);
  const legsMelded = isSlotMelded(player, 'legsId', getItemDef);
  const body = bodyMelded ? undefined : getItemDef(eq.bodyId);
  const legs = legsMelded ? undefined : getItemDef(eq.legsId);
  const penaltySubject = {
    equipment: eq,
    skills: sk,
    stats: { str, dex, int: intel, activeForm: activeTalisman?.id ?? null },
    mutations: player.mutations,
  };
  const armourProf = getArmourEncumbranceProfile(penaltySubject, getItemDef);
  const shieldProf = getShieldPenaltyProfile(penaltySubject, getItemDef);
  const bodyEnc = armourProf.er;

  const corrodePenalty = hasStatus(player, 'corrode') ? 6 : 0;
  const icyArmourBonus = hasStatus(player, 'icyArmour') && bodyEnc <= 7 ? 7 : 0;
  const acrobatEv =
    worn.some((i) => Boolean(i.acrobatBonus)) && Math.hypot(player.vx, player.vz) > 1.2
      ? 10
      : 0;

  const weaponDef = isSlotMelded(player, 'weaponId', getItemDef) ? undefined : getItemDef(eq.weaponId);
  const twoHandedParryAc = weaponDef?.twoHanded && !weaponDef.ranged ? 1 : 0;
  const ac = Math.max(
    0,
    1 + acBonus + twoHandedParryAc + Math.floor(armourLvl * 0.7) + player.stats.armourEnchant + slotArmourEnchantTotal + icyArmourBonus - corrodePenalty,
  );
  const gdr = clamp((body?.gdr ?? 0) + (legs?.gdr ?? 0) + (icyArmourBonus > 0 ? 6 : 0), 0, 52);
  const ev = Math.max(
    1,
    Math.round(
      7 +
        (dex - 10) * 0.85 +
        evBonus +
        acrobatEv +
        dodgingLvl * 0.55 -
        armourProf.evPenalty -
        shieldProf.evPenalty,
    ),
  );
  const sh =
    shBonus > 0
      ? Math.max(1, Math.round(shBonus + shieldsLvl * 0.55 + (dex - 10) * 0.35 + (str - 10) * 0.2))
      : 0;

  const mr =
    player.stats.baseMr +
    (player.stats.xl - 1) * 3 +
    mrBonus +
    Math.floor(hexesLvl * 3.0) +
    (player.godId === 'elyvilon' ? 18 + pietyStars * 7 : 0) +
    (hasStatus(player, 'steadyNerves') ? 16 : 0) +
    (hasStatus(player, 'berserk') ? 35 : 0) +
    (hasStatus(player, 'resistance') ? 55 : 0);
  const mrPips = clamp(Math.floor(mr / 60), 0, 5);
  const mrResistPct = mrToResistPct(mr);

  const destroyerRank = Math.max(
    1,
    player.stats.xl + Math.floor((player.stats.weaponEnchant + player.stats.armourEnchant) / 2),
  );

  const rangedSkill = Math.round((player.stats.baseRanged + rangedBonus + rangedLvl) * 10) / 10;
  const rawSpellPower =
    40 +
    intel * 14 +
    (player.stats.xl - 1) * 8 +
    spellcastingLvl * 4 +
    conjLvl * 9 +
    (destroyerRank - 1) * 4 +
    spellPowerBonus +
    (hasStatus(player, 'brilliance') ? 75 : 0) -
    armourProf.effectiveEr * 1.8 -
    shieldProf.effectiveEr * 1.0;
  const vethRaMult = player.godId === 'vehumet' ? 1.12 + pietyStars * 0.1 : 1.0;
  const spellPower = Math.max(45, Math.round(rawSpellPower * vethRaMult));

  const stealthRating = Math.max(
    0,
    Math.round(
      stealthLvl * 1.4 +
        Math.max(0, dex - 8) * 0.5 +
        stealthItemBonus -
        armourProf.stealthPenalty +
        (player.stealthMode ? 6 : 0),
    ),
  );

  player.stats.str = str;
  player.stats.int = intel;
  player.stats.dex = dex;
  player.stats.rangedSkill = rangedSkill;
  player.stats.ac = ac;
  player.stats.gdr = gdr;
  player.stats.ev = ev;
  player.stats.sh = sh;
  player.stats.mr = mr;
  player.stats.mrPips = mrPips;
  player.stats.mrResistPct = mrResistPct;
  player.stats.spellPower = spellPower;
  player.stats.speedBonus = speedBonus;
  player.stats.jumpBonus = jumpBonus;
  player.stats.destroyerRank = destroyerRank;
  player.stats.fireRes = clamp(fireRes, 0, 3);
  player.stats.coldRes = clamp(coldRes, 0, 3);
  player.stats.negRes = clamp(negRes, 0, 3);
  player.stats.elecRes = elecRes > 0;
  player.stats.corrRes = corrRes > 0;
  player.stats.poisonRes = poisonRes > 0;
  player.stats.slayBonus = slayBonus;
  player.stats.reflectChance = clamp(reflectChance, 0, 0.55);
  player.stats.stealthRating = stealthRating;
  player.stats.regenPerSec = Math.round(regenPerSec * 10) / 10;
  player.stats.clarity = clarity;
  player.stats.seeInvisible = seeInvisible;
  player.stats.activeForm = activeTalisman?.id ?? null;

  const wellFedHp = hasStatus(player, 'wellFed') ? 12 : 0;
  const drainPenalty = hasStatus(player, 'drain') ? Math.max(10, (player.drainLevel ?? 1) * 10) : 0;
  const rawMaxHp = Math.round(
    (cls.baseHp +
      20 +
      (player.stats.xl - 1) * 14 +
      Math.floor(fightingLvl * 3.5) +
      (player.stats.armourEnchant + slotArmourEnchantTotal) * 4 +
      hpBonus +
      wellFedHp -
      drainPenalty) *
      clamp(hpMultFromMuts, 0.7, 1.45),
  );
  // Hepliaklqana (Solvane) -8% Max HP trade-off for permanent Ancestor Sentinel
  let newMaxHp = player.godId === 'hepliaklqana' ? Math.max(40, Math.round(rawMaxHp * 0.92)) : rawMaxHp;
  if (talismanHpPenaltyPct > 0) {
    newMaxHp = Math.max(24, Math.round(newMaxHp * (1 - talismanHpPenaltyPct)));
  }
  player.maxHp = Math.max(24, newMaxHp);
  player.hp = Math.min(player.hp, player.maxHp);

  // Keep Wizardry Spell Circle capacities synced & clamp active charges
  player.maxSpellSlots = computeMaxSpellSlots(player);
  for (const c of ALL_SPELL_CIRCLES) {
    player.spellSlots[c] = clamp(player.spellSlots[c] ?? 0, 0, player.maxSpellSlots[c]);
  }
  syncDerivedSpellCharges(player);
}

export interface HiddenQuestScale {
  hpMult: number;
  dmgMult: number;
  acBonus: number;
  mrBonus: number;
  cadenceMult: number;
  extraPackBonus: number;
}

/**
 * Silent quest-clear progression scaling — keeps combat lethal as the hero scales up
 * across completed contracts without exposing multipliers or difficulty labels in UI.
 */
export function getHiddenQuestScale(questsCompleted: number): HiddenQuestScale {
  const clears = Math.max(0, Math.floor(questsCompleted));
  return {
    hpMult: 1 + clears * 0.2 + Math.pow(clears, 1.38) * 0.045,
    dmgMult: 1 + clears * 0.14 + Math.pow(clears, 1.24) * 0.025,
    acBonus: Math.floor(clears * 1.35),
    mrBonus: clears * 7,
    cadenceMult: Math.max(0.58, 1 - clears * 0.05),
    extraPackBonus: Math.min(8, Math.floor(clears * 0.75)),
  };
}

export function createEnemyFromSpec(
  id: number,
  archetype: EnemyArchetype,
  x: number,
  y: number,
  z: number,
  facingYaw: number,
  depth: number,
  maxHpOverride?: number,
  difficultyTier = 1,
  questsCompleted = 0,
): EnemyState {
  const spec = ENEMY_SPECS[archetype];
  const hidden = getHiddenQuestScale(questsCompleted);
  const depthScale = (1 + (depth - 1) * 0.34 + (difficultyTier - 1) * 0.22) * hidden.hpMult;
  const maxHp = maxHpOverride
    ? Math.round(maxHpOverride * (1 + (difficultyTier - 1) * 0.2) * hidden.hpMult)
    : Math.round(spec.maxHp * depthScale);
  return {
    id,
    archetype,
    behavior: spec.behavior,
    name: spec.name,
    scale: spec.scale,
    radius: spec.radius,
    height: ENEMY_BASE_HEIGHT * spec.scale,
    xpValue: spec.xpValue,
    forceCredit: spec.forceCredit,
    homeX: x,
    homeZ: z,
    x,
    y,
    z,
    vx: 0,
    vz: 0,
    facingYaw,
    hp: maxHp,
    maxHp,
    ac: spec.ac + Math.floor((depth - 1) * 1.1) + hidden.acBonus,
    mr: spec.mr + (depth - 1) * 6 + hidden.mrBonus,
    aiState: spec.isGiga ? 'pursue' : 'patrol',
    stateTimer: 0,
    chargeTimer: 0,
    chargeCooldown: 0,
    castCooldown: 0.75 + (id % 3) * 0.35,
    summonCooldown: 5.5,
    hasDealtStrikeDamage: false,
    canSeePlayer: Boolean(spec.isGiga),
    seenByPlayer: Boolean(spec.isGiga),
    lastKnownPlayerX: x,
    lastKnownPlayerZ: z,
    patrolDir: id % 2 === 0 ? 1 : -1,
    strafeDir: id % 2 === 0 ? 1 : -1,
    animTime: id * 0.73,
    hurtFlash: 0,
    burnTimer: 0,
    poisonTimer: 0,
    slowTimer: 0,
    confuseTimer: 0,
    petrifyTimer: 0,
    fearTimer: 0,
    silenceTimer: 0,
    volatileTimer: 0,
    vulnerableTimer: 0,
    hydraHeads: spec.hydraHeads ?? (spec.isHydra ? 5 : undefined),
    hydraMaxHeads: spec.hydraHeads || spec.isHydra ? 12 : undefined,
    deathProgress: 0,
    stepAccumulator: 0,
    isGiga: Boolean(spec.isGiga),
    isBoss: Boolean(spec.isBoss || spec.isGiga),
    isVaultGuard: false,
    isAnomalyGiant: Boolean(spec.isAnomalyGiant),
    isFlying: Boolean(spec.isFlying),
    flyAltitude: spec.flyAltitude ?? (spec.isFlying ? 1.6 : 0),
    isInvisible:
      depth >= 3 &&
      (archetype === 'spriggan' ||
        archetype === 'hollowSaint' ||
        archetype === 'redTransmigrant' ||
        archetype === 'glassMoth' ||
        archetype === 'ashSeraph'),
  };
}

export function getTownDecorColliderRadius(kind: TownDecorKind, scale: number): number {
  switch (kind) {
    case 'well':
      return 1.04 * scale;
    case 'cart':
      return 0.94 * scale;
    case 'barrelStack':
      return 0.76 * scale;
    case 'bench':
      return 0.72 * scale;
    case 'signpost':
    default:
      return 0.34 * scale;
  }
}

export function townAsCollisionLayout(town: TownLayout): DungeonLayout {
  const pillars: PillarCollider[] = [];
  const spawnX = town.playerSpawn.x;
  const spawnZ = town.playerSpawn.z;
  const biome = town.settlement.biome;

  const addSolidPost = (x: number, z: number, radius: number, height = 3.2) => {
    if (Math.hypot(x - spawnX, z - spawnZ) < radius + 0.85) return;
    pillars.push({ x, z, radius, floorY: 0, ceilingY: height, biome, ruined: false });
  };

  // 1. Town Plaza Centerpiece Monument (Fountain, Obelisk, Sacred Tree, Bell Tower / Pavilion / Brazier Pillars)
  const px = town.plazaCenter.x;
  const pz = town.plazaCenter.z;
  if (town.isEcumenicalCity) {
    addSolidPost(px, pz, 2.05, 5.2);
    addSolidPost(px - 4.6, pz - 1.2, 0.46, 2.2);
    addSolidPost(px + 4.6, pz - 1.2, 0.46, 2.2);
  } else if (town.hasCastle) {
    addSolidPost(px - 7.4, pz + 1.5, 0.46, 2.2);
    addSolidPost(px + 7.4, pz + 1.5, 0.46, 2.2);
  } else if (town.centerpiece === 'fountain') {
    addSolidPost(px, pz, 2.35, 4.8);
  } else if (town.centerpiece === 'obelisk') {
    addSolidPost(px, pz, 2.05, 9.2);
  } else if (town.centerpiece === 'sakuraTree') {
    addSolidPost(px, pz, 1.45, 6.2);
  } else if (town.centerpiece === 'bellTower') {
    for (const [ox, oz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      addSolidPost(px + ox, pz + oz, 0.38, 5.6);
    }
  } else if (town.centerpiece === 'marketPavilion') {
    for (const [ox, oz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
      addSolidPost(px + ox, pz + oz, 0.30, 4.0);
    }
  } else {
    for (const [ox, oz] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]]) {
      addSolidPost(px + ox, pz + oz, 0.42, 3.6);
    }
  }

  // 2. Town Street Props (Stone Wells, Handcarts, Barrel/Crate Stacks, Benches, Signposts)
  if (town.decorProps) {
    for (const dp of town.decorProps) {
      addSolidPost(dp.x, dp.z, getTownDecorColliderRadius(dp.kind, dp.scale), dp.kind === 'well' ? 3.2 : 1.8);
    }
  }

  // 3. Tall Iron Street Lantern Posts
  for (const l of town.lanterns) {
    addSolidPost(l.x, l.z, 0.24, 3.6);
  }

  // 4. Town Trees (solid trunks)
  const trees: DungeonTree[] = town.trees
    .filter((t) => Math.hypot(t.x - spawnX, t.z - spawnZ) >= 0.42 * t.scale + 0.85)
    .map((t) => ({
      x: t.x,
      y: 0,
      z: t.z,
      scale: t.scale,
      variant: t.variant,
      treeKind: t.treeKind,
    }));

  // 5. Town Boulders & Surreal Monoliths
  const rocks = (town.rocks ?? []).filter((r) => Math.hypot(r.x - spawnX, r.z - spawnZ) >= 0.56 * r.scale + 0.85);
  const anomalies = (town.anomalies ?? []).filter((a) => Math.hypot(a.x - spawnX, a.z - spawnZ) >= 0.65 * a.scale + 0.85);

  // 6. Churchyard Graveyard Stone Perimeter Wall (keeping South entrance open) & Solid Headstones
  if (town.graveyardBounds) {
    const { minX, maxX, minZ, maxZ } = town.graveyardBounds;
    const wSpan = maxX - minX;
    const sideSeg = Math.max(0.8, wSpan * 0.32);
    const step = 0.65;
    for (let x = minX; x <= maxX + 0.01; x += step) {
      addSolidPost(Math.min(x, maxX), minZ, 0.36, 1.6);
    }
    for (let z = minZ; z <= maxZ + 0.01; z += step) {
      addSolidPost(minX, Math.min(z, maxZ), 0.36, 1.6);
      addSolidPost(maxX, Math.min(z, maxZ), 0.36, 1.6);
    }
    for (let x = minX; x <= minX + sideSeg + 0.01; x += step) {
      addSolidPost(Math.min(x, minX + sideSeg), maxZ, 0.36, 1.6);
    }
    for (let x = maxX - sideSeg; x <= maxX + 0.01; x += step) {
      addSolidPost(Math.min(x, maxX), maxZ, 0.36, 1.6);
    }
    addSolidPost(minX + sideSeg, maxZ, 0.42, 2.0);
    addSolidPost(maxX - sideSeg, maxZ, 0.42, 2.0);
  }
  if (town.graves) {
    for (const g of town.graves) {
      addSolidPost(g.x, g.z, 0.46, 1.8);
    }
  }

  return {
    seed: town.settlement.seed,
    depth: 0,
    primaryBiome: town.settlement.biome,
    outdoorSky: true,
    skyboxTheme: town.settlement.skyboxTheme,
    gridSize: town.gridSize,
    tileSize: town.tileSize,
    tiles: town.tiles,
    rooms: [],
    pillars,
    trees,
    rocks,
    anomalies,
    braziers: [],
    altars: [],
    doors: [],
    vaultChests: [],
    downstairs: {
      roomId: 0,
      roomName: 'NORTH GATE',
      biome: town.settlement.biome,
      x: town.gatePos.x,
      y: town.gatePos.y,
      z: town.gatePos.z,
    },
    lootSpawns: [],
    enemySpawns: [],
    totalForcePool: 0,
    requiredForceCredit: 0,
    playerSpawn: town.playerSpawn,
    walkableTileCount: town.tiles.reduce((acc, t) => acc + (t.solid ? 0 : 1), 0),
  };
}

function createFreshPlayer(
  spawn: { x: number; y: number; z: number; yaw: number },
  classId: CharacterClassId = 'fighter',
): PlayerState {
  const cls = CLASSES[classId] ?? CLASSES.fighter;
  const starterWep = getItemDef(cls.starterEquipment.weaponId);
  const player: PlayerState = {
    classId: cls.id,
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: spawn.yaw,
    pitch: 0,
    grounded: true,
    coyoteTimer: COYOTE_TIME,
    jumpBufferTimer: 0,
    bobPhase: 0,
    bobAmount: 0,
    landingDip: 0,
    hp: cls.baseHp,
    maxHp: cls.baseHp,
    ammo: starterWep?.ranged ? 24 : 12,
    hurtFlash: 0,
    dodgeFrameTimer: 0,
    stepAccumulator: 0,
    shieldBlockBurst: 0,
    shieldBurstResetTimer: 0,
    actionLockTimer: 0,
    totalXpEarned: 0,
    stats: {
      xl: 1,
      xp: 0,
      totalXpEarned: 0,
      nextXp: xpRequiredForNextLevel(1),
      baseStr: cls.baseStr,
      baseInt: cls.baseInt,
      baseDex: cls.baseDex,
      baseRanged: cls.baseRanged,
      baseMr: cls.baseMr,
      str: cls.baseStr,
      int: cls.baseInt,
      dex: cls.baseDex,
      rangedSkill: cls.baseRanged,
      ac: 1,
      gdr: 0,
      ev: 7,
      sh: 0,
      mr: cls.baseMr,
      mrPips: 1,
      mrResistPct: mrToResistPct(cls.baseMr),
      spellPower: 100,
      speedBonus: 0,
      jumpBonus: 0,
      weaponEnchant: 0,
      armourEnchant: 0,
      destroyerRank: 1,
      pendingStatPoints: 0,
      fireRes: 0,
      coldRes: 0,
      negRes: 0,
      elecRes: false,
      corrRes: false,
      poisonRes: false,
      slayBonus: 0,
      reflectChance: 0,
      stealthRating: 0,
      regenPerSec: 0,
      clarity: false,
      seeInvisible: false,
      activeForm: null,
      weaponBrandOverride: null,
    },
    armourSlotEnchants: {},
    equipment: {
      ...cls.starterEquipment,
      ring2Id: cls.starterEquipment.ring2Id ?? null,
      amuletId: cls.starterEquipment.amuletId ?? null,
      talismanId: cls.starterEquipment.talismanId ?? null,
    },
    inventory: cls.starterInventory.map((e) => ({ ...e })),
    knownSpells: [...cls.starterSpells],
    ownedSpellbooks: [],
    spellLibrary: [...cls.starterSpells],
    spellCharges: { ...cls.starterSpellCharges },
    spellSlots: createEmptySpellSlots(),
    maxSpellSlots: createEmptySpellSlots(),
    skills: createInitialSkills(cls.id),
    godId: 'none',
    piety: 0,
    godGiftThreshold: 120,
    penanceGodId: 'none',
    penanceRemaining: 0,
    godWrathTimer: 0,
    godProcTimers: {},
    cooldowns: {},
    cooldownTotals: {},
    statuses: [],
    mutations: [],
    stealthMode: false,
    evocableCharges: {},
    drainLevel: 0,
    sword: {
      stage: 'idle',
      kind: 'slashRight',
      timer: 0,
      stageDuration: 0,
      hasDealtDamage: false,
      comboToggle: false,
      bufferedKind: null,
      bufferTimer: 0,
      lastActionLabel: 'Ready',
    },
  };
  recomputePlayerStats(player);
  replenishSpellSlots(player);
  player.hp = player.maxHp;
  return player;
}

function buildQuestRelicForDungeon(
  dungeon: DungeonLayout,
  quest: DaggerfallQuest | null,
): QuestRelicState | null {
  if (!quest || quest.status === 'readyToTurnIn' || quest.status === 'completed') return null;
  if (dungeon.depth < quest.targetDepth) return null;
  // Place the glowing Quest Relic inside the deepest downstairs chamber, offset slightly from the Torii exit
  const rx = dungeon.downstairs.x + 2.4;
  const rz = dungeon.downstairs.z - 1.8;
  const resolved = resolveDungeonCollisions(dungeon, rx, rz, dungeon.downstairs.y + 0.4, 0.5);
  const ry = sampleFloorHeight(dungeon, resolved.x, resolved.z);
  return {
    x: resolved.x,
    y: ry,
    z: resolved.z,
    name: quest.relicName,
    collected: false,
  };
}

/**
 * Starts a fresh Daggerfall infinite-world run in a procedural City/Town!
 * Dungeons can ONLY be entered by accepting a quest from townsfolk.
 */
export function createWorld(
  worldSeed?: number,
  classId: CharacterClassId = 'fighter',
  options?: { forceCastle?: boolean; startInOpeningDungeon?: boolean },
): SimWorld {
  const resolvedWorldSeed = typeof worldSeed === 'number' ? worldSeed : createRandomSeed();
  const startingSettlement = getStartingSettlement(resolvedWorldSeed);
  const activeQuests: DaggerfallQuest[] = [];
  const completedQuestIds = new Set<string>();
  const town = generateTownLayout(
    resolvedWorldSeed,
    startingSettlement,
    1,
    activeQuests,
    completedQuestIds,
    0,
    options?.forceCastle ? { forceCastle: true, worldRank: 0 } : { worldRank: 0 },
  );
  const player = createFreshPlayer(town.playerSpawn, classId);
  // Placeholder dungeon layout until the player accepts a quest and enters its dungeon
  const placeholderDungeon = townAsCollisionLayout(town);

  const rp = createInitialRpState(resolvedWorldSeed);
  const openingLetter = generateOpeningLetter(resolvedWorldSeed, rp.heroName, startingSettlement.name);

  const world: SimWorld = {
    worldSeed: resolvedWorldSeed,
    locationMode: 'town',
    worldDay: 1,
    worldHour: DEFAULT_START_HOUR,
    gold: 65,
    currentSettlement: startingSettlement,
    visitedSettlementIds: new Set([startingSettlement.id]),
    town,
    tavern: null,
    activeTavernBuildingId: null,
    townReturnPos: null,
    dungeon: placeholderDungeon,
    activeQuests,
    completedQuestIds,
    activeDungeonQuestId: null,
    questRelic: null,
    isAmbush: false,
    ambushLethality: 'standard',
    isEcumenicalEncounter: false,
    pendingDestination: null,
    openingLetter,
    openingLetterDismissed: false,
    isOpeningDungeon: false,
    openingNarrationPlayed: false,
    nearbyNpcId: null,
    nearbyBuildingId: null,
    nearbyAnimalId: null,
    nearbyGraveId: null,
    nearbyDungeonAltarId: null,
    nearbyVaultChestId: null,
    nearbyDoorId: null,
    nearbyBazaarVault: false,
    nearbyCultSanctum: false,
    nearTownCenterpiece: false,
    nearbyTavernPatronId: null,
    nearTavernExit: false,
    nearTownGate: false,
    rp,
    player,
    enemies: [],
    allies: [],
    projectiles: [],
    loots: [],
    explored: new Uint8Array(town.gridSize * town.gridSize),
    discoveredRooms: new Set<number>(),
    currentRoomName: `${startingSettlement.name.toUpperCase()} (${startingSettlement.province})`,
    currentBiome: startingSettlement.biome,
    activeEnemyId: null,
    nearDownstairs: false,
    nearUpstairs: false,
    nearAbyssGate: false,
    forcesCurrent: 0,
    forcesTarget: 0,
    stairsUnlocked: true,
    shirenSpawnTimer: SHIREN_SPAWN_INTERVAL,
    shirenWaveCount: 0,
    shirenThreatTier: 0,
    gigaSpawned: false,
    nextEnemyId: 1,
    nextAllyId: 1,
    nextProjectileId: 1,
    nextLootId: 1,
    whisperText: '',
    whisperTimer: 0,
    feedText: `${startingSettlement.name.toUpperCase()}`,
    feedTimer: 2.5,
    hitstopTimer: 0,
    cameraTrauma: 0,
    spawnGraceTimer: 0.4,
    rank: 0,
    maxRankReached: 0,
    maxDungeonDepthUnlocked: 1,
    inAbyss: false,
    abyssCleared: false,
    hasAbyssalHeart: false,
    sovereignUnlockModalOpen: false,
    sovereignRulerSettlementId: null,
    sovereignRulerSettlementName: null,
    sovereignRulerWx: 0,
    sovereignRulerWz: 0,
    finalAscentQuestId: null,
    hasSarxolithCrown: false,
    ascentActive: false,
    ascentSpawnTimer: 4.8,
    ascentFloorMeta: {},
    endlessMode: false,
    victoryAchieved: false,
    victoryModalOpen: false,
    causeOfDeath: '',
    outcome: 'none',
    outcomeDelayTimer: 0,
    stats: {
      elapsedTime: 0,
      floorTime: 0,
      depth: 0,
      hitsLanded: 0,
      aerialCrits: 0,
      shieldBlocks: 0,
      damageTaken: 0,
      jumps: 0,
      enemiesSlain: 0,
      enemiesSpawned: 0,
      itemsLooted: 0,
      roomsDiscovered: 0,
      questsCompleted: 0,
      citiesVisited: 1,
    },
  };
  if (options?.startInOpeningDungeon) {
    enterOpeningNightmareDungeon(world);
  }
  return world;
}

/**
 * Places a freshly created run directly inside the haunting opening nightmare dungeon
 * (bleached PS2-era mist, open skybox, safe spawn pocket so the player hears the
 * first-dungeon Japanese monologue before fighting toward the exit into town reprieve).
 */
export function enterOpeningNightmareDungeon(world: SimWorld): void {
  const openingSeed = ((world.worldSeed ^ 0x51a7f3) >>> 0) + 109;
  const nightmareBiomes: DungeonBiome[] = ['castle', 'sunken_ruins', 'petrified_grove', 'basalt_columns'];
  const nightmareSkies: SkyboxTheme[] = [
    'alabasterHazeHorizon',
    'overexposedSilverDrift',
    'stratosphericVaporStreaks',
  ];
  const biome = nightmareBiomes[openingSeed % nightmareBiomes.length];
  const skybox = nightmareSkies[(openingSeed >>> 3) % nightmareSkies.length];
  const dungeon = generateDungeon(openingSeed, 1, true, biome, skybox, { rank: 0 });

  world.locationMode = 'dungeon';
  world.isOpeningDungeon = true;
  world.openingLetterDismissed = true;
  world.inAbyss = false;
  world.ascentActive = false;
  world.tavern = null;
  world.activeTavernBuildingId = null;
  world.isAmbush = false;
  world.activeDungeonQuestId = null;
  world.questRelic = null;
  world.dungeon = dungeon;
  world.dungeonRootSeed = openingSeed;
  world.dungeonBaseBiome = biome;
  world.dungeonBaseSkybox = skybox;
  world.nearbyNpcId = null;
  world.nearbyBuildingId = null;
  world.nearbyAnimalId = null;
  world.nearbyGraveId = null;
  world.nearbyDungeonAltarId = null;
  world.nearbyVaultChestId = null;
  world.nearbyDoorId = null;
  world.nearbyBazaarVault = false;
  world.nearbyCultSanctum = false;
  world.nearDownstairs = false;
  world.nearUpstairs = false;
  world.nearAbyssGate = false;
  world.stairsUnlocked = true;
  world.hitstopTimer = 0;

  const p = world.player;
  p.x = dungeon.playerSpawn.x;
  p.y = dungeon.playerSpawn.y;
  p.z = dungeon.playerSpawn.z;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  p.yaw = dungeon.playerSpawn.yaw;
  p.pitch = 0;
  p.grounded = true;
  p.sword.stage = 'idle';
  recomputePlayerStats(p);

  // Keep a 11m hush around the player's waking spot so the mist & monologue breathe before combat
  const enemies: EnemyState[] = [];
  for (const es of dungeon.enemySpawns) {
    const distFromSpawn = Math.hypot(es.x - p.x, es.z - p.z);
    if (distFromSpawn < 11.5) continue;
    const e = createEnemyFromSpec(
      es.id,
      es.archetype,
      es.x,
      es.y,
      es.z,
      es.facingYaw,
      1,
      Math.max(12, Math.round(es.maxHp * 0.86)),
      0,
      0,
    );
    e.name = es.name;
    if (es.isVaultGuard) e.isVaultGuard = true;
    if (es.isElite) e.isElite = true;
    enemies.push(e);
  }
  const loots: LootState[] = dungeon.lootSpawns.map((ls) => ({
    id: ls.id,
    itemId: ls.itemId,
    quantity: ls.quantity,
    x: ls.x,
    y: ls.y,
    z: ls.z,
    collected: false,
  }));

  world.enemies = enemies;
  world.allies = [];
  world.projectiles = [];
  world.loots = loots;
  world.nextEnemyId = enemies.reduce((m, e) => Math.max(m, e.id), 0) + 1;
  world.nextLootId = loots.reduce((m, l) => Math.max(m, l.id), 0) + 1;
  world.explored = new Uint8Array(dungeon.gridSize * dungeon.gridSize);
  world.discoveredRooms = new Set<number>();
  const revealed = revealExploredTiles(dungeon, world.explored, world.discoveredRooms, p.x, p.z, 5);
  world.currentRoomName = 'THRESHOLD OF ASH';
  world.currentBiome = revealed.biome;
  world.activeEnemyId = enemies.length > 0 ? enemies[0].id : null;
  world.shirenSpawnTimer = SHIREN_SPAWN_INTERVAL * 1.35;
  world.shirenWaveCount = 0;
  world.shirenThreatTier = 0;
  world.gigaSpawned = false;
  world.spawnGraceTimer = 1.2;
  world.stats.floorTime = 0;
  world.stats.depth = 1;
  world.stats.roomsDiscovered = Math.max(1, world.discoveredRooms.size);
  world.whisperText = '';
  world.whisperTimer = 0;
  world.feedText = 'FIND THE EXIT TO THE SURFACE';
  world.feedTimer = 4.2;
}

/**
 * Direct dungeon initializer (used by quest dungeon entry and unit tests).
 */
export function createInitialWorld(
  seed?: number,
  existingDungeon?: DungeonLayout,
  depth = 1,
  carryPlayer?: PlayerState,
  carryStats?: SimWorld['stats'],
  forceOutdoorSky?: boolean,
  classId: CharacterClassId = 'fighter',
  quest?: DaggerfallQuest | null,
  worldSeed?: number,
): SimWorld {
  const resolvedSeed = typeof seed === 'number' ? seed : createRandomSeed();
  const resolvedWorldSeed = typeof worldSeed === 'number' ? worldSeed : resolvedSeed;
  const rootSeed = quest ? quest.targetDungeonSeed : resolvedSeed;
  const stratum = !existingDungeon
    ? resolveDungeonStratumTheme(
        rootSeed,
        depth,
        quest?.targetDungeonBiome,
        quest?.targetDungeonSkybox,
      )
    : null;
  const dungeon =
    existingDungeon ??
    generateDungeon(
      resolvedSeed,
      depth,
      forceOutdoorSky,
      stratum?.biome,
      stratum?.skybox,
    );

  const startingSettlement = getStartingSettlement(resolvedWorldSeed);
  const activeQuests: DaggerfallQuest[] = quest ? [quest] : [];
  const completedQuestIds = new Set<string>();
  const priorClears = carryStats?.questsCompleted ?? 0;
  const town = generateTownLayout(
    resolvedWorldSeed,
    startingSettlement,
    carryPlayer?.stats.xl ?? 1,
    activeQuests,
    completedQuestIds,
    priorClears,
    { worldRank: 0 },
  );

  let player: PlayerState;
  if (carryPlayer) {
    player = carryPlayer;
    player.x = dungeon.playerSpawn.x;
    player.y = dungeon.playerSpawn.y;
    player.z = dungeon.playerSpawn.z;
    player.vx = 0;
    player.vy = 0;
    player.vz = 0;
    player.yaw = dungeon.playerSpawn.yaw;
    player.pitch = 0;
    player.grounded = true;
    player.coyoteTimer = COYOTE_TIME;
    player.jumpBufferTimer = 0;
    player.sword.stage = 'idle';
    recomputePlayerStats(player);
    player.hp = Math.min(player.maxHp, player.hp + 14);
  } else {
    player = createFreshPlayer(dungeon.playerSpawn, classId);
  }

  const diffTier = quest?.difficultyTier ?? 1;
  const enemies: EnemyState[] = dungeon.enemySpawns.map((es) => {
    const e = createEnemyFromSpec(
      es.id,
      es.archetype,
      es.x,
      es.y,
      es.z,
      es.facingYaw,
      dungeon.depth,
      es.maxHp,
      diffTier,
      priorClears,
    );
    if (es.isVaultGuard) e.isVaultGuard = true;
    if (es.isBoss) e.isBoss = true;
    if (es.isAnomalyGiant) e.isAnomalyGiant = true;
    return e;
  });

  // Spawn 1 iconic DCSS Named Unique Boss/Miniboss per dungeon floor!
  const floorUnique = pickNamedUniqueForFloor(dungeon.depth, dungeon.seed, false);
  if (floorUnique && dungeon.rooms.length > 2) {
    const uRoom = dungeon.rooms[Math.max(1, Math.min(dungeon.rooms.length - 1, Math.floor(dungeon.rooms.length * 0.65)))];
    if (uRoom && Math.hypot(uRoom.centerX - dungeon.playerSpawn.x, uRoom.centerZ - dungeon.playerSpawn.z) > 10) {
      const uFloorY = sampleFloorHeight(dungeon, uRoom.centerX, uRoom.centerZ);
      const uBase = createEnemyFromSpec(
        9000 + dungeon.depth * 17,
        floorUnique.baseArchetype,
        uRoom.centerX,
        uFloorY,
        uRoom.centerZ,
        0,
        dungeon.depth,
        undefined,
        diffTier,
        priorClears,
      );
      uBase.name = `${floorUnique.name}, ${floorUnique.title}`;
      uBase.isNamedUnique = true;
      uBase.isBoss = true;
      uBase.uniqueId = floorUnique.id;
      uBase.uniqueTitle = floorUnique.title;
      uBase.guaranteedDropId = floorUnique.guaranteedDropId;
      uBase.maxHp = Math.round(uBase.maxHp * floorUnique.hpMult);
      uBase.hp = uBase.maxHp;
      uBase.ac += floorUnique.acBonus;
      uBase.mr += floorUnique.mrBonus;
      uBase.scale *= floorUnique.scaleMult;
      uBase.xpValue = Math.round(uBase.xpValue * 1.65);
      enemies.push(uBase);
    }
  }

  const loots: LootState[] = dungeon.lootSpawns.map((ls) => ({
    id: ls.id,
    itemId: ls.itemId,
    quantity: ls.quantity,
    x: ls.x,
    y: ls.y,
    z: ls.z,
    collected: false,
  }));

  const explored = new Uint8Array(dungeon.gridSize * dungeon.gridSize);
  const discoveredRooms = new Set<number>();
  const revealed = revealExploredTiles(
    dungeon,
    explored,
    discoveredRooms,
    player.x,
    player.z,
    5,
  );

  const questRelic = buildQuestRelicForDungeon(dungeon, quest ?? null);
  const rp = createInitialRpState(resolvedWorldSeed);
  const openingLetter = generateOpeningLetter(resolvedWorldSeed, rp.heroName, startingSettlement.name);

  const skyLine = quest
    ? `${quest.targetDungeonName.toUpperCase()} (D:${dungeon.depth}/${quest.targetDepth})`
    : '';

  return {
    worldSeed: resolvedWorldSeed,
    locationMode: 'dungeon',
    worldDay: 1,
    worldHour: DEFAULT_START_HOUR,
    gold: 65,
    currentSettlement: startingSettlement,
    visitedSettlementIds: new Set([startingSettlement.id]),
    town,
    tavern: null,
    activeTavernBuildingId: null,
    townReturnPos: null,
    dungeon,
    dungeonRootSeed: rootSeed,
    dungeonBaseBiome: quest?.targetDungeonBiome ?? dungeon.primaryBiome,
    dungeonBaseSkybox: quest?.targetDungeonSkybox ?? dungeon.skyboxTheme,
    activeQuests,
    completedQuestIds,
    activeDungeonQuestId: quest?.id ?? null,
    questRelic,
    isAmbush: false,
    ambushLethality: 'standard',
    isEcumenicalEncounter: false,
    pendingDestination: null,
    openingLetter,
    openingLetterDismissed: true,
    nearbyNpcId: null,
    nearbyBuildingId: null,
    nearbyAnimalId: null,
    nearbyGraveId: null,
    nearbyDungeonAltarId: null,
    nearbyVaultChestId: null,
    nearbyDoorId: null,
    nearbyBazaarVault: false,
    nearbyCultSanctum: false,
    nearTownCenterpiece: false,
    nearbyTavernPatronId: null,
    nearTavernExit: false,
    nearTownGate: false,
    rp,
    player,
    enemies,
    allies: [],
    projectiles: [],
    loots,
    explored,
    discoveredRooms,
    currentRoomName: revealed.roomName,
    currentBiome: revealed.biome,
    activeEnemyId: enemies.length > 0 ? enemies[0].id : null,
    nearDownstairs: false,
    nearUpstairs: false,
    nearAbyssGate: false,
    forcesCurrent: 0,
    forcesTarget: 0,
    stairsUnlocked: true,
    shirenSpawnTimer: SHIREN_SPAWN_INTERVAL,
    shirenWaveCount: 0,
    shirenThreatTier: 0,
    gigaSpawned: false,
    nextEnemyId: enemies.length,
    nextAllyId: 1,
    nextProjectileId: 1,
    nextLootId: loots.reduce((m, l) => Math.max(m, l.id), 0) + 1,
    whisperText: skyLine,
    whisperTimer: 5.0,
    feedText: quest
      ? `ENTERED ${quest.targetDungeonName.toUpperCase()} · D:${dungeon.depth}`
      : depth > 1
        ? `DESCENDED TO D:${depth} — FIND DOWNSTAIRS >`
        : '',
    feedTimer: quest || depth > 1 ? 3.5 : 0,
    hitstopTimer: 0,
    cameraTrauma: 0,
    spawnGraceTimer: 0.5,
    rank: 0,
    maxRankReached: 0,
    maxDungeonDepthUnlocked: Math.max(1, dungeon.depth),
    inAbyss: Boolean(dungeon.isAbyss),
    abyssCleared: false,
    hasAbyssalHeart: false,
    sovereignUnlockModalOpen: false,
    sovereignRulerSettlementId: null,
    sovereignRulerSettlementName: null,
    sovereignRulerWx: 0,
    sovereignRulerWz: 0,
    finalAscentQuestId: null,
    hasSarxolithCrown: false,
    ascentActive: false,
    ascentSpawnTimer: 4.8,
    ascentFloorMeta: {},
    endlessMode: false,
    victoryAchieved: false,
    victoryModalOpen: false,
    causeOfDeath: '',
    outcome: 'none',
    outcomeDelayTimer: 0,
    stats: carryStats
      ? {
          ...carryStats,
          floorTime: 0,
          depth: dungeon.depth,
          roomsDiscovered: carryStats.roomsDiscovered + discoveredRooms.size,
        }
      : {
          elapsedTime: 0,
          floorTime: 0,
          depth: dungeon.depth,
          hitsLanded: 0,
          aerialCrits: 0,
          shieldBlocks: 0,
          damageTaken: 0,
          jumps: 0,
          enemiesSlain: 0,
          enemiesSpawned: 0,
          itemsLooted: 0,
          roomsDiscovered: discoveredRooms.size,
          questsCompleted: 0,
          citiesVisited: 1,
        },
  };
}

export function acceptNpcQuest(
  world: SimWorld,
  npcId: string,
  events: SimEvent[] = [],
): DaggerfallQuest | null {
  if (world.locationMode !== 'town') return null;
  const npc = world.town.npcs.find((n) => n.id === npcId);
  if (!npc || !npc.quest || npc.quest.status !== 'available') return null;

  const already = world.activeQuests.find((q) => q.id === npc.quest!.id);
  if (already) return already;

  const accepted: DaggerfallQuest = { ...npc.quest, status: 'active' };
  npc.quest = accepted;
  world.activeQuests.push(accepted);
  if (accepted.isNonCombat && accepted.targetSettlementName) {
    const who = (accepted.recipientName ?? 'your contact').toUpperCase();
    world.feedText = accepted.deliveryItemName
      ? `DELIVER ${accepted.deliveryItemName.toUpperCase()} TO ${who}`
      : `${accepted.title.toUpperCase()}`;
    world.whisperText = `TRAVEL TO ${accepted.targetSettlementName.toUpperCase()} VIA [V] MAP · FIND ${who}`;
  } else {
    world.feedText = `QUEST ACCEPTED: ${accepted.title.toUpperCase()} — DUNGEON UNLOCKED!`;
    world.whisperText = `${accepted.targetDungeonName.toUpperCase()} REVEALED ON WORLD MAP [V]`;
  }
  world.feedTimer = 3.8;
  world.whisperTimer = 4.6;
  events.push({
    type: 'questAccepted',
    questTitle: accepted.title,
    dungeonName: accepted.targetDungeonName,
  });
  return accepted;
}

function matchesErrandRecipient(
  q: DaggerfallQuest,
  npcId: string,
  npcName?: string,
): boolean {
  if (!q.recipientNpcId) return true;
  if (q.recipientNpcId === npcId) return true;
  // Defensive fallback for any legacy saved multi-step errand whose return step stored questSlot instead of roster NPC index
  if (npcName && q.recipientName && npcName === q.recipientName) return true;
  return false;
}

/**
 * Returns active non-combat town errands whose destination is the current town
 * and whose assigned recipient matches `npcId` (or recipient name fallback).
 */
export function getActiveNonCombatQuestsForNpc(
  world: SimWorld,
  npcId: string,
): DaggerfallQuest[] {
  if (world.locationMode !== 'town') return [];
  const npc = world.town.npcs.find((n) => n.id === npcId);
  return world.activeQuests.filter(
    (q) =>
      q.isNonCombat &&
      q.status === 'active' &&
      q.targetSettlementId === world.currentSettlement.id &&
      matchesErrandRecipient(q, npcId, npc?.name),
  );
}

function finalizeNonCombatQuest(
  world: SimWorld,
  questIndex: number,
  events: SimEvent[],
  npcDisplayName?: string,
): DaggerfallQuest {
  const q = world.activeQuests[questIndex];

  q.status = 'completed';
  world.activeQuests.splice(questIndex, 1);
  world.completedQuestIds.add(q.id);
  world.gold += q.rewardGold;
  world.stats.questsCompleted += 1;
  if (q.rewardItemId && !isUltraLootItem(q.rewardItemId)) {
    addItemToInventory(world.player, q.rewardItemId, 1);
  }
  grantXp(world, q.rewardXp, events);
  if (world.player.godId === 'elyvilon') {
    world.player.piety = Math.min(200, world.player.piety + 18);
  } else if (world.player.godId === 'gozag') {
    world.player.piety = Math.min(200, world.player.piety + 14);
  }
  recomputePlayerStats(world.player);
  world.rp.renown += 4;
  recomputeRpEpithet(world.rp);
  // Peaceful errands never reduce Rank; they only nudge it up very gradually compared to dungeon combat
  advanceRank(world, 0.25);

  const recipient = npcDisplayName ?? q.recipientName ?? 'a local contact';
  const chronicleLine = q.deliveryItemName
    ? `Delivered ${q.deliveryItemName} to ${recipient} in ${world.currentSettlement.name}.`
    : `Completed "${q.title}" with ${recipient} in ${world.currentSettlement.name}.`;
  appendChronicle(world, chronicleLine);

  const rewardDef = getItemDef(q.rewardItemId);
  world.feedText = q.deliveryItemName
    ? `${q.deliveryItemName.toUpperCase()} DELIVERED TO ${recipient.toUpperCase()}! +${q.rewardGold}G · +${q.rewardXp} XP`
    : `${q.title.toUpperCase()} COMPLETE! +${q.rewardGold}G · +${q.rewardXp} XP`;
  world.feedTimer = 4.4;
  events.push({
    type: 'questCompleted',
    questTitle: q.title,
    rewardGold: q.rewardGold,
    rewardItemName: rewardDef?.name ?? 'Road Stipend',
  });
  return q;
}

/**
 * Completes all active non-combat town errands assigned to a specific NPC in the current town.
 */
export function completeNonCombatQuestsForNpc(
  world: SimWorld,
  npcId: string,
  events: SimEvent[] = [],
): DaggerfallQuest[] {
  if (world.locationMode !== 'town') return [];
  const npc = world.town.npcs.find((n) => n.id === npcId);
  const completed: DaggerfallQuest[] = [];
  for (let i = world.activeQuests.length - 1; i >= 0; i--) {
    const q = world.activeQuests[i];
    if (
      q.isNonCombat &&
      q.status === 'active' &&
      q.targetSettlementId === world.currentSettlement.id &&
      matchesErrandRecipient(q, npcId, npc?.name)
    ) {
      completed.push(finalizeNonCombatQuest(world, i, events, npc?.name));
    }
  }
  return completed;
}

/**
 * Completes active town-to-town non-combat errands in the current town
 * (used for shop counter item drop-offs or full-town completion).
 */
export function completeCourierQuestsInCurrentTown(
  world: SimWorld,
  events: SimEvent[] = [],
  itemsOnly = false,
): number {
  if (world.locationMode !== 'town' && world.locationMode !== 'tavern') return 0;
  let completedCount = 0;
  for (let i = world.activeQuests.length - 1; i >= 0; i--) {
    const q = world.activeQuests[i];
    if (
      q.isNonCombat &&
      q.targetSettlementId &&
      q.targetSettlementId === world.currentSettlement.id &&
      q.status === 'active' &&
      (!itemsOnly || Boolean(q.deliveryItemName))
    ) {
      finalizeNonCombatQuest(world, i, events);
      completedCount += 1;
    }
  }
  return completedCount;
}

export function turnInNpcQuest(
  world: SimWorld,
  npcId: string,
  events: SimEvent[] = [],
): boolean {
  if (world.locationMode !== 'town') return false;
  const npc = world.town.npcs.find((n) => n.id === npcId);
  if (!npc || !npc.quest) return false;

  const activeIdx = world.activeQuests.findIndex(
    (q) => q.id === npc.quest!.id && q.status === 'readyToTurnIn',
  );
  if (activeIdx < 0) return false;

  const quest = world.activeQuests[activeIdx];
  quest.status = 'completed';
  world.activeQuests.splice(activeIdx, 1);
  world.completedQuestIds.add(quest.id);
  npc.quest = null;

  world.gold += quest.rewardGold;
  world.stats.questsCompleted += 1;
  world.maxDungeonDepthUnlocked = Math.min(10, Math.max(world.maxDungeonDepthUnlocked, computeQuestDepthFromRank(world.rank, world.player.stats.xl)));
  addItemToInventory(world.player, quest.rewardItemId, 1);
  const rewardDef = getItemDef(quest.rewardItemId);

  let spellNote = '';
  if (quest.rewardSpellId && !CLASSES[world.player.classId]?.forbidsSpells) {
    learnSpell(world, quest.rewardSpellId, 3);
    spellNote = ` · +3 ${SPELLS[quest.rewardSpellId].shortLabel}`;
  }

  grantXp(world, quest.rewardXp, events);
  world.player.hp = world.player.maxHp;
  world.rp.renown += 5;
  recomputeRpEpithet(world.rp);
  appendChronicle(
    world,
    `Returned ${quest.relicName} to ${quest.giverName} in ${world.currentSettlement.name}.`,
  );
  world.feedText = `QUEST COMPLETE! +${quest.rewardGold}G · ${rewardDef?.name.toUpperCase() ?? 'GEAR'}${spellNote}`;
  world.feedTimer = 4.5;
  world.whisperText = `${quest.giverName.toUpperCase()} REWARDS YOUR VALOR`;
  world.whisperTimer = 4.0;
  events.push({
    type: 'questCompleted',
    questTitle: quest.title,
    rewardGold: quest.rewardGold,
    rewardItemName: rewardDef?.name ?? quest.rewardItemId,
  });
  return true;
}

export function acceptCastleRulerQuest(
  world: SimWorld,
  patronId: string,
  events: SimEvent[] = [],
): DaggerfallQuest | null {
  if (world.locationMode !== 'tavern' || !world.tavern) return null;
  const patron = world.tavern.patrons.find((pt) => pt.id === patronId);
  if (!patron || !patron.quest) return null;
  if (world.activeQuests.some((q) => q.id === patron.quest!.id)) {
    return patron.quest;
  }
  const quest: DaggerfallQuest = { ...patron.quest, status: 'active' };
  patron.quest = quest;
  world.activeQuests.push(quest);
  if (quest.isFinalAscentQuest) {
    world.finalAscentQuestId = quest.id;
  }
  world.feedText = quest.isFinalAscentQuest
    ? `SOVEREIGN MANDATE ACCEPTED: DESCEND ALL 15 FLOORS & ASCEND ALIVE!`
    : `ROYAL DECREE ACCEPTED: ${quest.title.toUpperCase()}`;
  world.feedTimer = 4.6;
  world.whisperText = `ENTER ${quest.targetDungeonName.toUpperCase()} VIA [V] WORLD MAP`;
  world.whisperTimer = 4.6;
  events.push({
    type: 'questAccepted',
    questTitle: quest.title,
    dungeonName: quest.targetDungeonName,
  });
  return quest;
}

export function turnInCastleRulerQuest(
  world: SimWorld,
  patronId: string,
  events: SimEvent[] = [],
): boolean {
  if (world.locationMode !== 'tavern' || !world.tavern) return false;
  const patron = world.tavern.patrons.find((pt) => pt.id === patronId);
  if (!patron || !patron.quest) return false;
  const activeIdx = world.activeQuests.findIndex(
    (q) =>
      q.status === 'readyToTurnIn' &&
      (q.id === patron.quest!.id || (q.isFinalAscentQuest && world.hasSarxolithCrown)),
  );
  if (activeIdx < 0) return false;
  const quest = world.activeQuests[activeIdx];
  quest.status = 'completed';
  world.activeQuests.splice(activeIdx, 1);
  world.completedQuestIds.add(quest.id);
  patron.quest = null;

  world.gold += quest.rewardGold;
  world.stats.questsCompleted += 1;
  world.maxDungeonDepthUnlocked = Math.min(10, Math.max(world.maxDungeonDepthUnlocked, computeQuestDepthFromRank(world.rank, world.player.stats.xl)));
  addItemToInventory(world.player, quest.rewardItemId, 1);
  const rewardDef = getItemDef(quest.rewardItemId);
  if (quest.rewardSpellId && !CLASSES[world.player.classId]?.forbidsSpells) {
    learnSpell(world, quest.rewardSpellId, 3);
  }
  grantXp(world, quest.rewardXp, events);
  world.player.hp = world.player.maxHp;
  world.rp.renown += quest.isFinalAscentQuest ? 50 : 8;
  recomputeRpEpithet(world.rp);
  appendChronicle(
    world,
    quest.isFinalAscentQuest
      ? `Delivered The Sarxolith Prime to ${patron.name} in ${world.currentSettlement.name} after surviving the Fifteen-Fold Ascent!`
      : `Fulfilled the Royal Decree of ${patron.name} in ${world.currentSettlement.name}.`,
  );
  world.feedText = quest.isFinalAscentQuest
    ? `★ SOVEREIGN VICTORY! THE SARXOLITH PRIME DELIVERED TO ${patron.name.toUpperCase()}!`
    : `ROYAL DECREE COMPLETE! +${quest.rewardGold}G · ${rewardDef?.name.toUpperCase() ?? 'REWARD'}`;
  world.feedTimer = 5.4;
  events.push({
    type: 'questCompleted',
    questTitle: quest.title,
    rewardGold: quest.rewardGold,
    rewardItemName: rewardDef?.name ?? quest.rewardItemId,
  });
  // TRUE WINCON: Returning The Sarxolith Prime after the 15-Floor Sovereign Vault Ascent clears the game!
  if (quest.isFinalAscentQuest) {
    world.victoryAchieved = true;
    world.victoryModalOpen = true;
    world.ascentActive = false;
  }
  return true;
}

export function dismissSovereignUnlockModal(world: SimWorld): void {
  world.sovereignUnlockModalOpen = false;
}

export function continueEndlessMode(world: SimWorld): void {
  world.endlessMode = true;
  world.victoryModalOpen = false;
  world.outcome = 'none';
  world.feedText = 'ENDLESS MODE — CONTINUE DELVING AT MAXIMUM RANK!';
  world.feedTimer = 3.8;
}

export function buyFromDungeonBazaar(
  world: SimWorld,
  itemId: string,
  events: SimEvent[] = [],
): boolean {
  if (world.locationMode !== 'dungeon' || !world.dungeon.bazaarVault) return false;
  const bazaar = world.dungeon.bazaarVault;
  const entry = bazaar.stock.find((s) => s.itemId === itemId && s.stock > 0);
  if (!entry) return false;
  const def = getItemDef(itemId);
  if (!def) return false;
  if (world.gold < entry.price) {
    world.feedText = `NEED ${entry.price}G FOR ${def.shortLabel.toUpperCase()}!`;
    world.feedTimer = 2.6;
    return false;
  }
  world.gold -= entry.price;
  entry.stock -= 1;
  if (def.category === 'tome' && getTomeSpellIds(def).length > 0) {
    const lib = addSpellbookToLibrary(world, itemId);
    world.feedText =
      lib.newLibrarySpells.length > 0
        ? `BAZAAR GRIMOIRE: ${def.name.toUpperCase()}`
        : `STUDIED ${def.name.toUpperCase()}`;
  } else {
    addItemToInventory(world.player, itemId, 1);
    world.feedText = `BAZAAR RELIC CLAIMED: ${def.name.toUpperCase()} (-${entry.price}G)!!`;
  }
  recomputePlayerStats(world.player);
  appendChronicle(world, `Purchased ${def.name} from ${bazaar.keeperName} in a Hidden Bazaar Vault.`);
  world.feedTimer = 4.2;
  events.push({
    type: 'shopPurchase',
    buildingName: 'HIDDEN BAZAAR VAULT',
    itemName: def.name,
    price: entry.price,
  });
  return true;
}

export function sellToDungeonBazaar(
  world: SimWorld,
  itemId: string,
  events: SimEvent[] = [],
): boolean {
  if (world.locationMode !== 'dungeon' || !world.dungeon.bazaarVault) return false;
  const p = world.player;
  const entry = p.inventory.find((e) => e.itemId === itemId && e.quantity > 0);
  if (!entry) return false;
  const def = getItemDef(itemId);
  if (!def) return false;
  if (p.equipment.weaponId === itemId && entry.quantity <= 1) {
    world.feedText = 'CANNOT PAWN YOUR EQUIPPED WEAPON!';
    world.feedTimer = 2.4;
    return false;
  }
  entry.quantity -= 1;
  if (entry.quantity <= 0) {
    p.inventory = p.inventory.filter((e) => e.quantity > 0);
    const eq = p.equipment;
    if (eq.shieldId === itemId) eq.shieldId = null;
    if (eq.headId === itemId) eq.headId = null;
    if (eq.bodyId === itemId) eq.bodyId = null;
    if (eq.legsId === itemId) eq.legsId = null;
    if (eq.cloakId === itemId) eq.cloakId = null;
    if (eq.glovesId === itemId) eq.glovesId = null;
    if (eq.bootsId === itemId) eq.bootsId = null;
    if (eq.ringId === itemId) eq.ringId = null;
    if (eq.ring2Id === itemId) eq.ring2Id = null;
    if (eq.amuletId === itemId) eq.amuletId = null;
    if (eq.talismanId === itemId) eq.talismanId = null;
  }
  recomputePlayerStats(p);
  const saleGold = Math.round(getItemSellPrice(itemId) * 1.15);
  world.gold += saleGold;
  world.feedText = `PAWNED ${def.name.toUpperCase()} AT BAZAAR (+${saleGold}G)`;
  world.feedTimer = 3.0;
  events.push({
    type: 'shopSale',
    buildingName: 'HIDDEN BAZAAR VAULT',
    itemName: def.name,
    price: saleGold,
  });
  return true;
}

export function buyFromTownBuilding(
  world: SimWorld,
  buildingId: string,
  itemId: string,
  events: SimEvent[] = [],
): boolean {
  if (world.locationMode !== 'town' && world.locationMode !== 'tavern') return false;
  const building = world.town.buildings.find((b) => b.id === buildingId);
  if (!building || !building.shopKind) return false;

  const stockEntry = building.stock.find((s) => s.itemId === itemId && s.stock > 0);
  if (!stockEntry) return false;

  const def = getItemDef(itemId);
  if (!def || isUltraLootItem(itemId)) return false;

  const tomeSpells = getTomeSpellIds(def);
  if (
    def.category === 'tome' &&
    tomeSpells.length > 0 &&
    CLASSES[world.player.classId]?.forbidsSpells
  ) {
    world.feedText = 'SPELL TOMES FORBIDDEN!';
    world.feedTimer = 2.6;
    return false;
  }

  const finalPrice = getRankAdjustedShopPrice(stockEntry.price, world.rank);
  if (world.gold < finalPrice) {
    world.feedText = `NEED ${finalPrice}G TO BUY ${def.shortLabel.toUpperCase()}!`;
    world.feedTimer = 2.4;
    return false;
  }

  world.gold -= finalPrice;
  stockEntry.stock -= 1;

  let extraNote = '';
  if (def.category === 'ammo' && def.ammoGrant) {
    world.player.ammo += def.ammoGrant;
    extraNote = ` (+${def.ammoGrant} AMMO · TOTAL ${world.player.ammo})`;
  } else if (def.category === 'tome' && tomeSpells.length > 0) {
    const lib = addSpellbookToLibrary(world, itemId);
    extraNote = lib.newLibrarySpells.length > 0 ? '' : ' (STUDIED)';
  } else {
    addItemToInventory(world.player, itemId, 1);
    const eq = world.player.equipment;
    if (def.category === 'armour') {
      const slot = def.armourSlot ?? 'body';
      if (slot === 'shield') {
        const curWep = getItemDef(eq.weaponId);
        if (!eq.shieldId && !curWep?.twoHanded) {
          eq.shieldId = itemId;
          extraNote = ' · EQUIPPED!';
        }
      } else if (slot === 'head' && !eq.headId) {
        eq.headId = itemId;
        extraNote = ' · EQUIPPED!';
      } else if (slot === 'body' && !eq.bodyId) {
        eq.bodyId = itemId;
        extraNote = ' · EQUIPPED!';
      } else if (slot === 'legs' && !eq.legsId) {
        eq.legsId = itemId;
        extraNote = ' · EQUIPPED!';
      } else if (slot === 'cloak' && !eq.cloakId) {
        eq.cloakId = itemId;
        extraNote = ' · EQUIPPED!';
      } else if (slot === 'gloves' && !eq.glovesId) {
        eq.glovesId = itemId;
        extraNote = ' · EQUIPPED!';
      } else if (slot === 'boots' && !eq.bootsId) {
        eq.bootsId = itemId;
        extraNote = ' · EQUIPPED!';
      }
    } else if (def.category === 'ring') {
      if (!eq.ringId) {
        eq.ringId = itemId;
        extraNote = ' · EQUIPPED (L)!';
      } else if (!eq.ring2Id && eq.ringId !== itemId) {
        eq.ring2Id = itemId;
        extraNote = ' · EQUIPPED (R)!';
      }
    } else if (def.category === 'amulet' && !eq.amuletId) {
      eq.amuletId = itemId;
      extraNote = ' · EQUIPPED!';
    } else if (def.category === 'talisman' && !eq.talismanId) {
      eq.talismanId = itemId;
      extraNote = ' · SHAPESHIFTED!';
    } else if (def.category === 'evocable') {
      getEvocableCharges(world.player, itemId);
    }
    recomputePlayerStats(world.player);
  }

  world.feedText = `BOUGHT ${def.name.toUpperCase()} (-${stockEntry.price}G)${extraNote}`;
  world.feedTimer = 3.2;
  events.push({
    type: 'shopPurchase',
    buildingName: building.label,
    itemName: def.name,
    price: stockEntry.price,
  });
  return true;
}

export function isItemEquipped(player: PlayerState, itemId: string): boolean {
  const eq = player.equipment;
  return (
    eq.weaponId === itemId ||
    eq.shieldId === itemId ||
    eq.headId === itemId ||
    eq.bodyId === itemId ||
    eq.legsId === itemId ||
    eq.cloakId === itemId ||
    eq.glovesId === itemId ||
    eq.bootsId === itemId ||
    eq.ringId === itemId ||
    eq.ring2Id === itemId ||
    eq.amuletId === itemId ||
    eq.talismanId === itemId
  );
}

export function getBuildingDoorThreshold(
  building: Pick<TownBuilding, 'x' | 'z' | 'w' | 'd' | 'doorDir' | 'doorX' | 'doorZ'>,
): { x: number; z: number; nx: number; nz: number } {
  // Always anchor strictly on the building's physical wall center so the hitbox matches
  // the rendered 3D doorway 1:1 (including 2x2 Pawn Shops, 2x2 shops, and 4x3 Castles!).
  switch (building.doorDir) {
    case 'N':
      return { x: building.x, z: building.z - building.d * 0.5, nx: 0, nz: -1 };
    case 'E':
      return { x: building.x + building.w * 0.5, z: building.z, nx: 1, nz: 0 };
    case 'W':
      return { x: building.x - building.w * 0.5, z: building.z, nx: -1, nz: 0 };
    case 'S':
    default:
      return { x: building.x, z: building.z + building.d * 0.5, nx: 0, nz: 1 };
  }
}

export function getBuildingDoorDistance(
  building: Pick<TownBuilding, 'x' | 'z' | 'w' | 'd' | 'doorDir' | 'doorX' | 'doorZ'>,
  px: number,
  pz: number,
): number {
  const th = getBuildingDoorThreshold(building);
  return Math.hypot(px - th.x, pz - th.z);
}

/**
 * Precise doorway interaction hitbox measured from the actual physical door frame on the building wall.
 * Prevents entering buildings from 3m+ away across the street — player must walk close to the door!
 */
export function isWithinBuildingDoorHitbox(
  building: Pick<TownBuilding, 'x' | 'z' | 'w' | 'd' | 'doorDir' | 'doorX' | 'doorZ' | 'kind'>,
  px: number,
  pz: number,
): boolean {
  const th = getBuildingDoorThreshold(building);
  const dx = px - th.x;
  const dz = pz - th.z;
  const outward = dx * th.nx + dz * th.nz;
  const lateral = Math.abs(dx * -th.nz + dz * th.nx);
  const isCastle = building.kind === 'castle';
  const maxOutward = isCastle ? 2.65 : 2.25;
  const maxLateral = isCastle ? 1.9 : 1.35;
  return outward >= -0.45 && outward <= maxOutward && lateral <= maxLateral;
}

export function canBuildingAcceptSales(
  building: Pick<TownBuilding, 'shopKind' | 'kind'> | null | undefined,
): boolean {
  return Boolean(building && building.shopKind === 'pawn');
}

export function sellToTownBuilding(
  world: SimWorld,
  buildingId: string,
  itemId: string,
  events: SimEvent[] = [],
): boolean {
  if (world.locationMode !== 'town' && world.locationMode !== 'tavern') return false;
  const building = world.town.buildings.find((b) => b.id === buildingId);
  if (!building || !canBuildingAcceptSales(building)) {
    world.feedText = 'ONLY PAWN SHOPS BUY SALVAGED GEAR.';
    world.feedTimer = 2.6;
    return false;
  }
  const p = world.player;
  const entry = p.inventory.find((e) => e.itemId === itemId && e.quantity > 0);
  if (!entry) return false;
  const def = getItemDef(itemId);
  if (!def) return false;
  if (p.equipment.weaponId === itemId && entry.quantity <= 1) {
    world.feedText = 'CANNOT PAWN YOUR EQUIPPED WEAPON!';
    world.feedTimer = 2.4;
    return false;
  }

  entry.quantity -= 1;
  if (entry.quantity <= 0) {
    p.inventory = p.inventory.filter((e) => e.quantity > 0);
    const eq = p.equipment;
    if (eq.shieldId === itemId) eq.shieldId = null;
    if (eq.headId === itemId) eq.headId = null;
    if (eq.bodyId === itemId) eq.bodyId = null;
    if (eq.legsId === itemId) eq.legsId = null;
    if (eq.cloakId === itemId) eq.cloakId = null;
    if (eq.glovesId === itemId) eq.glovesId = null;
    if (eq.bootsId === itemId) eq.bootsId = null;
    if (eq.ringId === itemId) eq.ringId = null;
    if (eq.ring2Id === itemId) eq.ring2Id = null;
    if (eq.amuletId === itemId) eq.amuletId = null;
    if (eq.talismanId === itemId) eq.talismanId = null;
  }
  recomputePlayerStats(p);
  const saleGold = getItemSellPrice(itemId);
  world.gold += saleGold;
  world.feedText = `PAWNED ${def.name.toUpperCase()} (+${saleGold}G)`;
  world.feedTimer = 2.8;
  events.push({
    type: 'shopSale',
    buildingName: building.label,
    itemName: def.name,
    price: saleGold,
  });
  return true;
}

export function restAtTavern(
  world: SimWorld,
  buildingId: string,
  feast = false,
  events: SimEvent[] = [],
): boolean {
  if (world.locationMode !== 'town' && world.locationMode !== 'tavern') return false;
  const building = world.town.buildings.find((b) => b.id === buildingId);
  if (!building || building.shopKind !== 'tavern') return false;

  const cost = feast ? 30 : 15;
  if (world.gold < cost) {
    world.feedText = `NEED ${cost}G FOR ${feast ? 'THE FEAST' : 'A ROOM'}!`;
    world.feedTimer = 2.4;
    return false;
  }

  world.gold -= cost;
  const currentHour = normalizeWorldHour(world.worldHour);
  if (currentHour >= MORNING_WAKE_HOUR) {
    world.worldDay += 1;
  }
  world.worldHour = MORNING_WAKE_HOUR;
  const p = world.player;
  p.statuses = p.statuses.filter((s) => s.positive);
  if (feast) {
    applyStatus(p, 'might', 90.0);
    applyStatus(p, 'resistance', 90.0);
  }
  recomputePlayerStats(p);
  replenishSpellSlots(p);
  p.hp = p.maxHp;

  world.feedText = feast
    ? `FEASTED & RESTED UNTIL MORNING (DAY ${world.worldDay} · 07:00) · HP & SPELLS FULL!`
    : `RESTED UNTIL MORNING (DAY ${world.worldDay} · 07:00) · HP & SPELLS FULL!`;
  world.feedTimer = 3.8;
  world.whisperText = building.rumor.toUpperCase();
  world.whisperTimer = 4.6;
  events.push({
    type: 'tavernRest',
    buildingName: building.label,
    cost,
    healedFull: true,
  });
  return true;
}

export function buyTavernFood(
  world: SimWorld,
  buildingId: string,
  foodId: string,
  events: SimEvent[] = [],
): boolean {
  if (world.locationMode !== 'town' && world.locationMode !== 'tavern') return false;
  const building = world.town.buildings.find((b) => b.id === buildingId);
  if (!building || building.shopKind !== 'tavern') return false;
  const food = TAVERN_FOOD_MENU.find((f) => f.id === foodId);
  if (!food) return false;

  if (world.gold < food.price) {
    world.feedText = `NEED ${food.price}G FOR ${food.name.toUpperCase()}!`;
    world.feedTimer = 2.4;
    return false;
  }

  world.gold -= food.price;
  const p = world.player;
  if (food.cleanseDebuffs) {
    p.statuses = p.statuses.filter((s) => s.positive);
  }
  if (food.buffId && food.buffDuration) {
    applyStatus(p, food.buffId, food.buffDuration);
  }
  recomputePlayerStats(p);
  p.hp = Math.min(p.maxHp, p.hp + food.healHp);
  world.rp.renown += 1;
  recomputeRpEpithet(world.rp);
  appendChronicle(world, `Dined on ${food.name} at ${building.label} in ${world.currentSettlement.name}.`);

  world.feedText = `ATE ${food.name.toUpperCase()} (+${food.healHp} HP${food.buffId ? ' · BUFFED' : ''})`;
  world.feedTimer = 3.4;
  events.push({ type: 'tavernFood', itemName: food.name, price: food.price });
  return true;
}

/**
 * Opens a guarded Treasure Vault chest inside a dungeon, awarding guaranteed Dragon/Demonic ultra loot
 * and alerting any living vault guards!
 */
export function openVaultChest(
  world: SimWorld,
  chestId: string,
  events: SimEvent[] = [],
): boolean {
  if (world.locationMode !== 'dungeon') return false;
  const chest = world.dungeon.vaultChests.find((c) => c.id === chestId);
  if (!chest || chest.opened) return false;

  chest.opened = true;
  const LEGACY_VAULT_ID_FIXES: Record<string, string> = {
    morningstar: 'ironFlail',
    chainmail: 'chainMail',
    scaleMail: 'scaleMailFire',
    cloakOfShadows: 'cloakEvasion',
    glovesOfSlaying: 'glovesSlaying',
    ringFire: 'ringProtectionFire',
    ringCold: 'ringProtectionCold',
    ringPoison: 'ringPoisonResist',
    plateGreaves: 'plateCuisses',
    runedTassets: 'greavesOfAsh',
    ringRegen: 'amuletRegeneration',
  };
  const resolvedId = getItemDef(chest.itemId)
    ? chest.itemId
    : LEGACY_VAULT_ID_FIXES[chest.itemId] ?? 'scrollEnchantWeapon';
  const def = getItemDef(resolvedId);
  const itemName = def?.name ?? resolvedId;
  addItemToInventory(world.player, resolvedId, 1);
  world.gold += chest.goldReward;
  world.stats.itemsLooted += 1;
  world.rp.renown += 6;
  recomputeRpEpithet(world.rp);
  appendChronicle(world, `Plundered ${itemName} from a guarded vault chest.`);

  // Alert vault guards immediately!
  for (const e of world.enemies) {
    if (e.aiState === 'dead') continue;
    if (e.isVaultGuard || Math.hypot(e.x - chest.x, e.z - chest.z) <= 18) {
      e.aiState = 'pursue';
      e.lastKnownPlayerX = world.player.x;
      e.lastKnownPlayerZ = world.player.z;
    }
  }

  world.cameraTrauma = Math.max(world.cameraTrauma, 0.35);
  world.feedText = `VAULT PLUNDERED! ${itemName.toUpperCase()} · +${chest.goldReward}G!!`;
  world.feedTimer = 4.6;
  events.push({ type: 'vaultOpened', chestId: chest.id, itemName, gold: chest.goldReward });
  return true;
}

export function enterTavern(
  world: SimWorld,
  buildingId?: string,
  options?: { bypassCurfew?: boolean },
): boolean {
  if (world.locationMode !== 'town') return false;
  const building = buildingId
    ? world.town.buildings.find((b) => b.id === buildingId)
    : world.town.buildings.find((b) => b.shopKind === 'tavern');
  if (!building) return false;

  if (!options?.bypassCurfew && !isBuildingOpenAtHour(building, world.worldHour)) {
    const reason = getBuildingClosedReason(building, world.worldHour) ?? 'LOCKED AT NIGHT';
    world.feedText = `${reason} · REST AT AN INN`;
    world.feedTimer = 3.4;
    return false;
  }

  const p = world.player;
  world.townReturnPos = {
    x: building.doorX,
    y: sampleFloorHeight(townAsCollisionLayout(world.town), building.doorX, building.doorZ),
    z: building.doorZ,
    yaw: p.yaw,
  };
  // Once the hero clears The Shifting Abyss and holds the Heart of the Shifting Abyss,
  // ANY Castle Ruler recognizes the relic and unlocks the 15-Floor Sovereign Vault Mandate!
  const offerFinalAscent = Boolean(world.hasAbyssalHeart) && !world.victoryAchieved;
  const tavern = generateTavernLayout(
    building,
    world.currentSettlement,
    world.worldSeed,
    world.player.stats.xl,
    world.activeQuests,
    world.completedQuestIds,
    world.stats.questsCompleted,
    offerFinalAscent,
    world.rank,
  );
  world.tavern = tavern;
  world.activeTavernBuildingId = building.id;
  world.locationMode = 'tavern';
  world.nearbyNpcId = null;
  world.nearbyBuildingId = null;
  world.nearbyAnimalId = null;
  world.nearbyGraveId = null;
  world.nearTownCenterpiece = false;
  world.nearbyTavernPatronId = null;
  world.nearTavernExit = false;
  world.nearTownGate = false;
  world.currentRoomName = tavern.tavernName.toUpperCase();

  p.x = tavern.playerSpawn.x;
  p.y = tavern.playerSpawn.y;
  p.z = tavern.playerSpawn.z;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  p.yaw = tavern.playerSpawn.yaw;
  p.pitch = 0;
  p.grounded = true;
  p.sword.stage = 'idle';

  world.feedText = tavern.tavernName.toUpperCase();
  world.feedTimer = 2.8;
  return true;
}

export const enterBuildingInterior = enterTavern;

export function exitTavern(world: SimWorld): boolean {
  if (world.locationMode !== 'tavern') return false;
  const ret = world.townReturnPos ?? world.town.playerSpawn;
  world.locationMode = 'town';
  world.tavern = null;
  world.activeTavernBuildingId = null;
  world.nearbyTavernPatronId = null;
  world.nearTavernExit = false;
  world.currentRoomName = `${world.currentSettlement.name.toUpperCase()} (${world.currentSettlement.province})`;

  const p = world.player;
  p.x = ret.x;
  p.y = ret.y;
  p.z = ret.z;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  p.yaw = ret.yaw;
  p.pitch = 0;
  p.grounded = true;
  p.sword.stage = 'idle';

  world.feedText = world.currentSettlement.name.toUpperCase();
  world.feedTimer = 2.4;
  return true;
}

export function petTownAnimal(
  world: SimWorld,
  animalId: string,
  events: SimEvent[] = [],
): string | null {
  if (world.locationMode !== 'town') return null;
  const animal = world.town.animals.find((a) => a.id === animalId);
  if (!animal) return null;

  const firstTime = !animal.petted;
  animal.petted = true;
  animal.waitTimer = Math.max(animal.waitTimer, 2.4);
  world.player.hp = Math.min(world.player.maxHp, world.player.hp + 6);

  if (firstTime) {
    world.rp.petsBefriended += 1;
    world.rp.renown += 2;
    recomputeRpEpithet(world.rp);
    appendChronicle(
      world,
      `Befriended ${animal.name} (${animal.coatLabel}) in ${world.currentSettlement.name}.`,
    );
  }

  world.feedText = `${animal.name.toUpperCase()}: ${animal.reaction.toUpperCase()}`;
  world.feedTimer = 3.8;
  events.push({ type: 'animalPetted', species: animal.species, name: animal.name });
  return `${animal.name} (${animal.coatLabel}): ${animal.reaction}`;
}

export function performRpAction(
  world: SimWorld,
  action: RpActionKind,
  targetName: string,
  events: SimEvent[] = [],
): string {
  const settlementName = world.currentSettlement.name;
  const lore = world.town.lore;

  if (action === 'swearOath') {
    world.rp.oathsSworn += 1;
    world.rp.renown += 3;
    recomputeRpEpithet(world.rp);
    appendChronicle(world, `Swore an iron oath before ${targetName} in ${settlementName}.`);
    world.feedText = `OATH SWORN (+3 RENOWN · ${world.rp.epithet.toUpperCase()})`;
    world.feedTimer = 3.4;
    events.push({ type: 'rpAction', action, summary: 'Oath Sworn' });
    return `${targetName} clasps your gauntlet. "May the bells of ${settlementName} remember your word. ${lore.motto}."`;
  }

  if (action === 'weepTogether') {
    world.rp.tearsShared += 1;
    world.rp.renown += 2;
    world.player.hp = Math.min(world.player.maxHp, world.player.hp + 10);
    recomputeRpEpithet(world.rp);
    appendChronicle(world, `Shared quiet tears with ${targetName} under ${settlementName}'s sky.`);
    world.feedText = 'SHARED TEARS (+10 HP · +2 RENOWN)';
    world.feedTimer = 3.4;
    events.push({ type: 'rpAction', action, summary: 'Wept Together' });
    return `${targetName} wipes salt from their cheek. "Strange how lighter the armor feels after weeping. Have a bowl of ${lore.signatureDish} before you go."`;
  }

  if (action === 'buyRound') {
    if (world.gold < 10) {
      world.feedText = 'NEED 10G TO BUY A ROUND!';
      world.feedTimer = 2.4;
      return `${targetName} chuckles softly. "Keep your copper, friend — ten gold buys the whole bench a mug."`;
    }
    world.gold -= 10;
    world.rp.roundsBought += 1;
    world.rp.renown += 4;
    world.player.hp = Math.min(world.player.maxHp, world.player.hp + 14);
    recomputeRpEpithet(world.rp);
    appendChronicle(world, `Bought a round of ale for the hall in ${settlementName}.`);
    world.feedText = 'BOUGHT A ROUND (-10G · +4 RENOWN · +14 HP)';
    world.feedTimer = 3.6;
    events.push({ type: 'rpAction', action, summary: 'Bought a Round' });
    return `Tankards slam the oak! ${targetName} raises a mug: "To the ${world.rp.epithet}! May the hearth stay warm and the stairs stay short!"`;
  }

  if (action === 'offerAlms') {
    if (world.gold < 10) {
      world.feedText = 'NEED 10G TO OFFER ALMS!';
      world.feedTimer = 2.4;
      return `${targetName} bows their head. "Ten gold fills the poor-box, traveler — return when your purse allows."`;
    }
    world.gold -= 10;
    world.rp.almsGiven += 1;
    world.rp.renown += 3;
    if (world.player.godId !== 'none') {
      world.player.piety = Math.min(200, world.player.piety + 8);
    }
    world.player.hp = Math.min(world.player.maxHp, world.player.hp + 12);
    recomputeRpEpithet(world.rp);
    appendChronicle(world, `Gave alms to the poor of ${settlementName}.`);
    world.feedText = 'ALMS GIVEN (-10G · +3 RENOWN · +12 HP)';
    world.feedTimer = 3.4;
    events.push({ type: 'rpAction', action, summary: 'Offered Alms' });
    return `${targetName} presses wax to your brow. "Mercy is rarer than dragon-steel. Remember our omen: ${lore.omen}"`;
  }

  if (action === 'wellWish') {
    if (world.gold < 5) {
      world.feedText = 'NEED 5G TO TOSS A COIN!';
      world.feedTimer = 2.4;
      return 'Your purse is light — five gold is customary for the plaza offering.';
    }
    world.gold -= 5;
    world.rp.renown += 2;
    world.player.hp = Math.min(world.player.maxHp, world.player.hp + 12);
    recomputeRpEpithet(world.rp);
    appendChronicle(world, `Made an offering at the ${world.town.centerpiece} of ${settlementName}.`);
    world.feedText = `COIN OFFERED (-5G · +12 HP · +2 RENOWN)`;
    world.feedTimer = 3.4;
    events.push({ type: 'rpAction', action, summary: 'Plaza Offering' });
    return `Your gold clinks into the ancient stone of ${settlementName}. A cool hush settles over the square — you feel restored (+12 HP).`;
  }

  // gallowsHumor
  world.rp.renown += 1;
  recomputeRpEpithet(world.rp);
  world.feedText = `${targetName.toUpperCase()} LAUGHS DRYLY (+1 RENOWN)`;
  world.feedTimer = 2.8;
  events.push({ type: 'rpAction', action, summary: 'Dry Wit' });
  return `${targetName} barks a short, hollow laugh. "Hah! Around here folks eat ${lore.signatureDish} and pretend the sky isn't staring back."`;
}

export function prayAtTemple(
  world: SimWorld,
  buildingId: string,
  events: SimEvent[] = [],
): boolean {
  if (world.locationMode !== 'town' && world.locationMode !== 'tavern') return false;
  const building = world.town.buildings.find((b) => b.id === buildingId);
  if (!building || building.shopKind !== 'temple') return false;

  const cost = 25;
  if (world.gold < cost) {
    world.feedText = `NEED ${cost}G FOR TEMPLE ALMS!`;
    world.feedTimer = 2.4;
    return false;
  }

  world.gold -= cost;
  const p = world.player;
  p.statuses = p.statuses.filter((s) => s.positive);
  applyStatus(p, 'resistance', 120.0);
  applyStatus(p, 'brilliance', 90.0);
  recomputePlayerStats(p);
  replenishSpellSlots(p);
  p.hp = p.maxHp;

  world.feedText = `TEMPLE BLESSING RECEIVED! FULL HP · SPELLS RESTORED · +65 MR`;
  world.feedTimer = 3.6;
  world.whisperText = `THE SANCTUARY OF ${building.label.toUpperCase()} SHIELDS YOUR SPIRIT`;
  world.whisperTimer = 4.2;
  events.push({
    type: 'templeBlessing',
    buildingName: building.label,
    cost,
  });
  return true;
}

export function startWildernessAmbush(
  world: SimWorld,
  destination: WorldSettlement,
  events: SimEvent[] = [],
  opts?: { openField?: boolean; lethality?: 'standard' | 'brutal' | 'lethal' },
): boolean {
  const ambushSeed =
    ((world.worldSeed ^ (destination.seed >>> 1) ^ (world.worldDay * 9973)) >>> 0) % 899999 + 100000;
  const depth = Math.max(1, Math.min(5, Math.ceil(world.player.stats.xl * 0.5)));
  const openField = opts?.openField ?? (ambushSeed % 100) < 70;
  const lethality = opts?.lethality ?? 'brutal';
  const dungeon = generateWildernessAmbush(ambushSeed, depth, { openField, lethality });

  world.locationMode = 'dungeon';
  world.tavern = null;
  world.activeTavernBuildingId = null;
  world.nearbyTavernPatronId = null;
  world.nearTavernExit = false;
  world.isAmbush = true;
  world.ambushLethality = lethality;
  world.pendingDestination = destination;
  world.activeDungeonQuestId = null;
  world.questRelic = null;
  world.dungeon = dungeon;
  world.nearbyNpcId = null;
  world.nearbyBuildingId = null;
  world.nearbyAnimalId = null;
  world.nearbyGraveId = null;
  world.nearbyDungeonAltarId = null;
  world.nearbyVaultChestId = null;
  world.nearbyDoorId = null;
  world.nearbyBazaarVault = false;
  world.nearbyCultSanctum = false;
  world.nearTownCenterpiece = false;
  world.nearTownGate = false;

  const p = world.player;
  p.x = dungeon.playerSpawn.x;
  p.y = dungeon.playerSpawn.y;
  p.z = dungeon.playerSpawn.z;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  p.yaw = dungeon.playerSpawn.yaw;
  p.pitch = 0;
  p.grounded = true;
  p.sword.stage = 'idle';
  recomputePlayerStats(p);

  const enemies: EnemyState[] = dungeon.enemySpawns.map((es) => {
    const e = createEnemyFromSpec(
      es.id,
      es.archetype,
      es.x,
      es.y,
      es.z,
      es.facingYaw,
      depth,
      es.maxHp,
      lethality === 'lethal' ? depth + 1 : depth,
      world.stats.questsCompleted,
    );
    if (es.isBoss) e.isBoss = true;
    return e;
  });
  const loots: LootState[] = dungeon.lootSpawns.map((ls) => ({
    id: ls.id,
    itemId: ls.itemId,
    quantity: ls.quantity,
    x: ls.x,
    y: ls.y,
    z: ls.z,
    collected: false,
  }));

  world.enemies = enemies;
  world.allies = [];
  world.projectiles = [];
  world.loots = loots;
  world.nextEnemyId = enemies.length + 1;
  world.nextLootId = loots.reduce((m, l) => Math.max(m, l.id), 0) + 1;
  world.explored = new Uint8Array(dungeon.gridSize * dungeon.gridSize);
  for (let i = 0; i < dungeon.tiles.length; i++) {
    if (!dungeon.tiles[i].solid) world.explored[i] = 1;
  }
  world.discoveredRooms = new Set([0]);
  const fieldTag = openField ? 'OPEN FIELD' : 'ROAD';
  const lethalTag = lethality === 'lethal' ? 'LETHAL ' : '';
  world.currentRoomName = `${lethalTag}${fieldTag} AMBUSH TO ${destination.name.toUpperCase()}`;
  world.currentBiome = dungeon.primaryBiome;
  world.activeEnemyId = enemies.length > 0 ? enemies[0].id : null;
  world.nearDownstairs = false;
  world.shirenThreatTier = 0;
  world.gigaSpawned = false;
  world.spawnGraceTimer = 0.5;
  world.stats.floorTime = 0;
  world.stats.depth = depth;
  world.feedText = `${lethalTag}${fieldTag} AMBUSH ON THE WAY TO ${destination.name.toUpperCase()}!`;
  world.feedTimer = 4.4;
  world.whisperText = '';
  world.whisperTimer = 0;
  events.push({ type: 'ambushStarted', destinationName: destination.name });
  return true;
}

export function enterEcumenicalTempleCity(
  world: SimWorld,
  destination: WorldSettlement,
  events: SimEvent[] = [],
): boolean {
  const roadSeed =
    (((world.worldSeed ^ (destination.seed >>> 1) ^ (world.worldDay * 13109)) >>> 0) % 899999) + 100000;
  const { settlement, layout } = generateEcumenicalTempleCity(
    world.worldSeed,
    roadSeed,
    destination,
    world.player.stats.xl,
    world.activeQuests,
    world.completedQuestIds,
    world.stats.questsCompleted,
  );

  world.currentSettlement = settlement;
  world.town = layout;
  world.tavern = null;
  world.activeTavernBuildingId = null;
  world.townReturnPos = null;
  world.nearbyTavernPatronId = null;
  world.nearTavernExit = false;
  world.dungeon = townAsCollisionLayout(layout);
  world.locationMode = 'town';
  world.isAmbush = false;
  world.isEcumenicalEncounter = true;
  world.pendingDestination = destination;
  world.activeDungeonQuestId = null;
  world.questRelic = null;
  world.nearbyNpcId = null;
  world.nearbyBuildingId = null;
  world.nearbyAnimalId = null;
  world.nearbyGraveId = null;
  world.nearbyDungeonAltarId = null;
  world.nearbyBazaarVault = false;
  world.nearbyCultSanctum = false;
  world.nearTownCenterpiece = false;
  world.nearTownGate = false;
  world.enemies = [];
  world.allies = [];
  world.projectiles = [];
  world.loots = [];
  world.explored = new Uint8Array(layout.gridSize * layout.gridSize);
  world.discoveredRooms = new Set<number>();
  world.currentRoomName = `${settlement.name.toUpperCase()} (CITY OF TEMPLES)`;
  world.currentBiome = settlement.biome;
  world.activeEnemyId = null;
  world.nearDownstairs = false;
  world.shirenThreatTier = 0;
  world.gigaSpawned = false;
  world.stats.floorTime = 0;
  world.stats.depth = 0;

  const p = world.player;
  p.x = layout.playerSpawn.x;
  p.y = layout.playerSpawn.y;
  p.z = layout.playerSpawn.z;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  p.yaw = layout.playerSpawn.yaw;
  p.pitch = 0;
  p.grounded = true;
  p.sword.stage = 'idle';
  recomputePlayerStats(p);

  appendChronicle(
    world,
    `Stumbled upon ${settlement.name}, a strange city of countless temples on the road to ${destination.name}.`,
  );
  world.feedText = `STRANGE ROAD ENCOUNTER: ${settlement.name.toUpperCase()} (CITY OF TEMPLES)`;
  world.feedTimer = 4.6;
  world.whisperText = '';
  world.whisperTimer = 0;
  events.push({ type: 'traveled', destinationName: settlement.name, days: 1 });
  return true;
}

export function continueFromEcumenicalCity(
  world: SimWorld,
  events: SimEvent[] = [],
): boolean {
  if (!world.isEcumenicalEncounter || !world.pendingDestination) return false;
  const dest = world.pendingDestination;
  world.isEcumenicalEncounter = false;
  world.pendingDestination = null;
  return travelToSettlement(world, dest, events, { skipAmbush: true });
}

export function travelToSettlement(
  world: SimWorld,
  settlement: WorldSettlement,
  events: SimEvent[] = [],
  options?: { skipAmbush?: boolean; mode?: TravelMode },
): boolean {
  if (!options?.skipAmbush && world.locationMode === 'dungeon') {
    if (world.ascentActive) {
      world.feedText = 'CANNOT FAST-TRAVEL DURING THE ORB-RUN ASCENT — CLIMB UPSTAIRS (<) TO FLOOR 1!';
      world.feedTimer = 3.5;
      return false;
    }
    if (world.inAbyss && !world.abyssCleared) {
      world.feedText = 'THE ABYSS SEALS ALL WAYS OUT — SLAY THE VOID SOVEREIGN TO OPEN THE RETURN RIFT!';
      world.feedTimer = 3.5;
      return false;
    }
  }
  const isSameTown =
    settlement.id === world.currentSettlement.id && world.locationMode === 'town';
  const travelOptions = computeTravelOptions(world.currentSettlement, settlement, world.rank);
  const selectedMode: TravelMode = options?.mode ?? 'foot';
  const chosenOption =
    travelOptions.find((o) => o.mode === selectedMode) ?? travelOptions[0];

  const shouldChargeFare = !isSameTown && !world.isAmbush && !world.isEcumenicalEncounter;
  if (shouldChargeFare && chosenOption.cost > 0) {
    if (world.gold < chosenOption.cost) {
      world.feedText = `NEED ${chosenOption.cost}G FOR ${chosenOption.label.toUpperCase()} (OR TRAVEL ON FOOT FOR 0G)!`;
      world.feedTimer = 3.0;
      return false;
    }
    world.gold -= chosenOption.cost;
  }

  const days = isSameTown ? 0 : chosenOption.days;

  // Road encounters on journeys between towns: Open-Field / Lethal Ambush OR Weird City of Temples!
  const shouldRollEncounter = !options?.skipAmbush && shouldChargeFare;
  if (shouldRollEncounter && settlement.id !== world.currentSettlement.id) {
    const modeSalt = selectedMode === 'foot' ? 11 : selectedMode === 'caravan' ? 23 : selectedMode === 'coach' ? 37 : 53;
    const encounterRoll = dropHash(world.worldSeed, settlement.seed, world.worldDay + days, 77 + modeSalt);
    if (encounterRoll < chosenOption.ambushChance) {
      const lethalRoll = dropHash(world.worldSeed, settlement.seed, world.worldDay + days, 91 + modeSalt);
      const fieldRoll = dropHash(world.worldSeed, settlement.seed, world.worldDay + days, 107 + modeSalt);
      const lethality: 'standard' | 'brutal' | 'lethal' =
        lethalRoll < chosenOption.lethalAmbushChance
          ? 'lethal'
          : chosenOption.ambushChance >= 0.35
            ? 'brutal'
            : 'standard';
      world.worldDay += Math.max(1, Math.floor(days * 0.5));
      advanceRank(world, 0);
      return startWildernessAmbush(world, settlement, events, {
        openField: fieldRoll < 0.72,
        lethality,
      });
    }
    if (encounterRoll < chosenOption.ambushChance + chosenOption.ecumenicalChance) {
      world.worldDay += Math.max(1, Math.floor(days * 0.5));
      advanceRank(world, 0);
      return enterEcumenicalTempleCity(world, settlement, events);
    }
  }

  world.worldDay += days;
  // Time passage nudges baseline Rank floor gently; Rank never decreases on safe travel
  advanceRank(world, 0);
  world.worldHour =
    selectedMode === 'coach' || selectedMode === 'barge'
      ? 8.0
      : 8.5 + (Math.abs(settlement.seed + world.worldDay * 7) % 8);
  world.currentSettlement = settlement;
  world.visitedSettlementIds.add(settlement.id);
  world.stats.citiesVisited = world.visitedSettlementIds.size;

  const town = generateTownLayout(
    world.worldSeed,
    settlement,
    world.player.stats.xl,
    world.activeQuests,
    world.completedQuestIds,
    world.stats.questsCompleted,
    { worldRank: world.rank },
  );
  world.town = town;
  world.tavern = null;
  world.activeTavernBuildingId = null;
  world.townReturnPos = null;
  world.nearbyTavernPatronId = null;
  world.nearTavernExit = false;
  world.dungeon = townAsCollisionLayout(town);
  world.locationMode = 'town';
  world.inAbyss = false;
  world.ascentActive = false;
  world.isAmbush = false;
  world.ambushLethality = 'standard';
  world.isEcumenicalEncounter = false;
  world.pendingDestination = null;
  world.activeDungeonQuestId = null;
  world.questRelic = null;
  world.nearbyNpcId = null;
  world.nearbyBuildingId = null;
  world.nearbyAnimalId = null;
  world.nearbyGraveId = null;
  world.nearbyDungeonAltarId = null;
  world.nearbyVaultChestId = null;
  world.nearbyDoorId = null;
  world.nearbyBazaarVault = false;
  world.nearbyCultSanctum = false;
  world.nearTownCenterpiece = false;
  world.nearTownGate = false;
  world.enemies = [];
  world.allies = [];
  world.projectiles = [];
  world.loots = [];
  world.explored = new Uint8Array(town.gridSize * town.gridSize);
  world.discoveredRooms = new Set<number>();
  world.currentRoomName = `${settlement.name.toUpperCase()} (${settlement.province})`;
  world.currentBiome = settlement.biome;
  world.activeEnemyId = null;
  world.nearDownstairs = false;
  world.nearUpstairs = false;
  world.nearAbyssGate = false;
  world.shirenThreatTier = 0;
  world.gigaSpawned = false;
  world.stats.floorTime = 0;
  world.stats.depth = 0;

  // Travel rest restores health, Wizardry spell circles & clears negative afflictions
  const p = world.player;
  p.x = town.playerSpawn.x;
  p.y = town.playerSpawn.y;
  p.z = town.playerSpawn.z;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  p.yaw = town.playerSpawn.yaw;
  p.pitch = 0;
  p.grounded = true;
  p.statuses = p.statuses.filter((s) => s.positive);
  recomputePlayerStats(p);
  replenishSpellSlots(p);
  p.hp = p.maxHp;

  const costNote = shouldChargeFare && chosenOption.cost > 0 ? ` (-${chosenOption.cost}G)` : '';
  world.feedText =
    days > 0
      ? `${settlement.name.toUpperCase()} · DAY ${world.worldDay}${costNote}`
      : `${settlement.name.toUpperCase()}`;
  world.feedTimer = 3.2;

  const incomingErrand = world.activeQuests.find(
    (q) =>
      q.isNonCombat &&
      q.status === 'active' &&
      q.targetSettlementId === settlement.id,
  );
  if (incomingErrand) {
    const targetNpc =
      town.npcs.find((n) => n.id === incomingErrand.recipientNpcId) ?? town.npcs[0];
    const who = (targetNpc?.name ?? incomingErrand.recipientName ?? 'YOUR CONTACT').toUpperCase();
    world.whisperText = `FIND ${who} — CHECK [V] MAP`;
    world.whisperTimer = 6.5;
  } else {
    world.whisperText = '';
    world.whisperTimer = 0;
  }
  events.push({ type: 'traveled', destinationName: settlement.name, days });
  return true;
}

/**
 * STRICTLY QUEST-GATED DUNGEON ENTRY!
 * Players can only enter a procedural dungeon if they have accepted an active quest pointing to it.
 */
export function enterQuestDungeon(
  world: SimWorld,
  questId: string,
  events: SimEvent[] = [],
  depth = 1,
  options?: { forceAnomaly?: boolean; forceCult?: boolean; forceDragon?: boolean; forceHydra?: boolean },
): boolean {
  const quest = canEnterQuestDungeon(world.activeQuests, questId);
  if (!quest) {
    world.feedText = 'ACCEPT A QUEST FROM TOWNSFOLK FIRST TO UNLOCK A DUNGEON!';
    world.feedTimer = 3.2;
    return false;
  }

  if (depth === 1) {
    const days = computeTravelDays(
      world.currentSettlement.wx,
      world.currentSettlement.wz,
      quest.wx,
      quest.wz,
    );
    world.worldDay += days;
    events.push({ type: 'traveled', destinationName: quest.targetDungeonName, days });
  }

  const floorSeed = quest.targetDungeonSeed + (depth - 1) * 997;
  const cachedMeta = world.ascentFloorMeta[depth];
  const stratum = resolveDungeonStratumTheme(
    quest.targetDungeonSeed,
    depth,
    quest.targetDungeonBiome,
    quest.targetDungeonSkybox,
  );
  const dungeon = generateDungeon(
    cachedMeta?.seed ?? floorSeed,
    depth,
    undefined,
    cachedMeta?.biome ?? stratum.biome,
    cachedMeta?.skybox ?? stratum.skybox,
    {
      ...options,
      rank: world.rank,
      isFinalAscentFloor: Boolean(quest.isFinalAscentQuest),
      ascentReturning: Boolean(world.ascentActive && quest.isFinalAscentQuest),
    },
  );
  if (quest.isFinalAscentQuest && !cachedMeta) {
    world.ascentFloorMeta[depth] = {
      seed: floorSeed,
      biome: dungeon.primaryBiome,
      skybox: dungeon.skyboxTheme,
    };
  }
  world.maxDungeonDepthUnlocked = Math.max(world.maxDungeonDepthUnlocked, Math.min(10, depth));
  if (depth > 1) {
    advanceRank(world, 0.8);
  }

  world.locationMode = 'dungeon';
  world.inAbyss = false;
  world.tavern = null;
  world.activeTavernBuildingId = null;
  world.nearbyTavernPatronId = null;
  world.nearTavernExit = false;
  world.isAmbush = false;
  world.ambushLethality = 'standard';
  world.isEcumenicalEncounter = false;
  world.pendingDestination = null;
  world.activeDungeonQuestId = quest.id;
  world.dungeon = dungeon;
  world.dungeonRootSeed = quest.targetDungeonSeed;
  world.dungeonBaseBiome = quest.targetDungeonBiome;
  world.dungeonBaseSkybox = quest.targetDungeonSkybox;
  world.nearbyNpcId = null;
  world.nearbyBuildingId = null;
  world.nearbyDungeonAltarId = null;
  world.nearbyVaultChestId = null;
  world.nearbyDoorId = null;
  world.nearbyBazaarVault = false;
  world.nearbyCultSanctum = false;
  world.nearTownGate = false;
  world.hitstopTimer = 0;

  const p = world.player;
  p.x = dungeon.playerSpawn.x;
  p.y = dungeon.playerSpawn.y;
  p.z = dungeon.playerSpawn.z;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  p.yaw = dungeon.playerSpawn.yaw;
  p.pitch = 0;
  p.grounded = true;
  p.coyoteTimer = COYOTE_TIME;
  p.jumpBufferTimer = 0;
  p.sword.stage = 'idle';
  recomputePlayerStats(p);
  // Recharge all Spell Circle charges whenever transitioning onto a dungeon floor
  replenishSpellSlots(p);
  if (depth > 1 || world.ascentActive) {
    p.hp = Math.min(p.maxHp, p.hp + 12);
  }

  const enemies: EnemyState[] = dungeon.enemySpawns.map((es) => {
    const e = createEnemyFromSpec(
      es.id,
      es.archetype,
      es.x,
      es.y,
      es.z,
      es.facingYaw,
      dungeon.depth,
      es.maxHp,
      quest.difficultyTier,
      Math.floor(world.rank / 16),
    );
    e.name = es.name;
    if (es.isVaultGuard) e.isVaultGuard = true;
    if (es.isBoss) e.isBoss = true;
    if (es.isElite) e.isElite = true;
    if (es.isAnomalyGiant) e.isAnomalyGiant = true;
    return e;
  });
  const loots: LootState[] = dungeon.lootSpawns.map((ls) => ({
    id: ls.id,
    itemId: ls.itemId,
    quantity: ls.quantity,
    x: ls.x,
    y: ls.y,
    z: ls.z,
    collected: false,
  }));

  world.enemies = enemies;
  world.allies = [];
  world.projectiles = [];
  world.loots = loots;
  world.nextEnemyId = enemies.length + 1;
  world.nextLootId = loots.reduce((m, l) => Math.max(m, l.id), 0) + 1;
  world.explored = new Uint8Array(dungeon.gridSize * dungeon.gridSize);
  world.discoveredRooms = new Set<number>();
  const revealed = revealExploredTiles(
    dungeon,
    world.explored,
    world.discoveredRooms,
    p.x,
    p.z,
    5,
  );
  world.currentRoomName = revealed.roomName;
  world.currentBiome = revealed.biome;
  world.questRelic =
    world.ascentActive || quest.isAbyssQuest
      ? null
      : buildQuestRelicForDungeon(dungeon, quest);
  world.activeEnemyId = enemies.length > 0 ? enemies[0].id : null;
  world.nearDownstairs = false;
  world.nearUpstairs = false;
  world.nearAbyssGate = false;
  world.shirenSpawnTimer = SHIREN_SPAWN_INTERVAL;
  world.shirenWaveCount = 0;
  world.shirenThreatTier = 0;
  world.gigaSpawned = false;
  world.spawnGraceTimer = 0.5;
  world.stats.floorTime = 0;
  world.stats.depth = dungeon.depth;
  world.stats.roomsDiscovered += world.discoveredRooms.size;

  world.whisperText =
    dungeon.depth === 10 && dungeon.abyssGate
      ? 'AN ABYSSAL RIFT GATE PULSES ON FLOOR D:10 — STEP THROUGH TO BREACH THE SHIFTING ABYSS!'
      : (dungeon.mysteryOmen ?? '');
  world.whisperTimer = world.whisperText ? 6.5 : 0;
  world.feedText = `${quest.targetDungeonName.toUpperCase()} · D:${depth}/${quest.targetDepth}`;
  world.feedTimer = 3.2;
  return true;
}

/**
 * Enters THE SHIFTING ABYSS from a Floor D:10 Abyssal Rift Gate!
 * Vast single-floor 60x60 dimension with brand-new skyboxes, nerve-basalt textures,
 * disturbing high-MR threats, and the Void Sovereign guarding the Abyssal Heart.
 */
export function enterAbyss(world: SimWorld, events: SimEvent[] = []): boolean {
  const abyssSeed = (world.worldSeed ^ 0xab1550) + world.stats.questsCompleted * 131 + 777;
  const dungeon = generateDungeon(abyssSeed, 10, true, 'abyss', undefined, {
    isAbyss: true,
    rank: Math.max(world.rank, 50),
  });
  advanceRank(world, 4.0);

  world.locationMode = 'dungeon';
  world.inAbyss = true;
  world.ascentActive = false;
  world.tavern = null;
  world.activeTavernBuildingId = null;
  world.isAmbush = false;
  world.dungeon = dungeon;
  world.questRelic = null;
  world.nearbyNpcId = null;
  world.nearbyBuildingId = null;
  world.nearbyDungeonAltarId = null;
  world.nearbyVaultChestId = null;
  world.nearbyDoorId = null;
  world.nearbyBazaarVault = false;
  world.nearbyCultSanctum = false;
  world.nearDownstairs = false;
  world.nearUpstairs = false;
  world.nearAbyssGate = false;
  world.hitstopTimer = 0;

  const p = world.player;
  p.x = dungeon.playerSpawn.x;
  p.y = dungeon.playerSpawn.y;
  p.z = dungeon.playerSpawn.z;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  p.yaw = dungeon.playerSpawn.yaw;
  p.pitch = 0;
  p.grounded = true;
  p.sword.stage = 'idle';
  recomputePlayerStats(p);

  const enemies: EnemyState[] = dungeon.enemySpawns.map((es) => {
    const e = createEnemyFromSpec(
      es.id,
      es.archetype,
      es.x,
      es.y,
      es.z,
      es.facingYaw,
      10,
      es.maxHp,
      10,
      world.stats.questsCompleted,
    );
    e.name = es.name;
    if (es.isBoss) e.isBoss = true;
    if (es.isElite) e.isElite = true;
    return e;
  });
  const loots: LootState[] = dungeon.lootSpawns.map((ls) => ({
    id: ls.id,
    itemId: ls.itemId,
    quantity: ls.quantity,
    x: ls.x,
    y: ls.y,
    z: ls.z,
    collected: false,
  }));

  world.enemies = enemies;
  world.allies = [];
  world.projectiles = [];
  world.loots = loots;
  world.nextEnemyId = enemies.length + 1;
  world.nextLootId = loots.reduce((m, l) => Math.max(m, l.id), 0) + 1;
  world.explored = new Uint8Array(dungeon.gridSize * dungeon.gridSize);
  world.discoveredRooms = new Set<number>();
  const revealed = revealExploredTiles(dungeon, world.explored, world.discoveredRooms, p.x, p.z, 5);
  world.currentRoomName = revealed.roomName;
  world.currentBiome = 'abyss';
  world.activeEnemyId = enemies.length > 0 ? enemies[0].id : null;
  world.stats.floorTime = 0;
  world.stats.depth = 10;
  world.spawnGraceTimer = 0.6;
  world.feedText = 'ENTERED THE SHIFTING ABYSS — SLAY THE VOID SOVEREIGN!';
  world.feedTimer = 5.0;
  world.whisperText = 'HIGH MAGIC RESISTANCE REQUIRED — FIND THE SOVEREIGN IN THE DEEPEST SANCTUM';
  world.whisperTimer = 6.5;
  events.push({ type: 'abyssEntered' });
  return true;
}

/**
 * Spawns one or more fast, lethal pursuing adds during the 15-Floor Orb-Run Ascent.
 * Pursuers lock onto the hero immediately across the entire floor!
 */
export function spawnAscentPursuerWave(
  world: SimWorld,
  count: number,
  events: SimEvent[] = [],
): number {
  const dungeon = world.dungeon;
  const player = world.player;
  const pursuerPool: EnemyArchetype[] = [
    ...ABYSS_ENEMY_ARCHETYPES,
    'abyssalExecutioner',
    'obsidianLich',
    'ashSeraph',
    'hollowSaint',
  ];
  let spawned = 0;
  for (let i = 0; i < count; i++) {
    const livingCount = world.enemies.filter((e) => e.aiState !== 'dead').length;
    if (livingCount >= MAX_LIVING_ENEMIES + 24) break;
    const seed = Math.floor(
      dungeon.seed + world.stats.floorTime * 97 + world.nextEnemyId * 313 + i * 719,
    );
    const spawnTile = pickShirenSpawnTile(dungeon, player.x, player.z, seed, 8, 22);
    if (!spawnTile) continue;
    const arch = pursuerPool[Math.abs(seed) % pursuerPool.length];
    const pursuer = createEnemyFromSpec(
      world.nextEnemyId++,
      arch,
      spawnTile.x,
      spawnTile.y,
      spawnTile.z,
      Math.atan2(player.x - spawnTile.x, player.z - spawnTile.z),
      dungeon.depth,
      undefined,
      11,
      world.stats.questsCompleted,
    );
    pursuer.name = `PURSUING ${ENEMY_SPECS[arch].name}`;
    pursuer.isElite = true;
    pursuer.isPursuer = true;
    pursuer.aiState = 'pursue';
    pursuer.canSeePlayer = true;
    pursuer.seenByPlayer = true;
    pursuer.lastKnownPlayerX = player.x;
    pursuer.lastKnownPlayerZ = player.z;
    world.enemies.push(pursuer);
    world.stats.enemiesSpawned += 1;
    spawned += 1;
    events.push({ type: 'pursuerSpawned', enemyName: pursuer.name });
    events.push({ type: 'enemySpawned', enemy: pursuer });
  }
  if (spawned > 0) {
    world.feedText =
      spawned > 1
        ? `${spawned} LETHAL PURSUERS TELEPORTED IN — RUN FOR UPSTAIRS (<)!`
        : `PURSUER TELEPORTED IN — EVERYTHING IS CLOSING IN!`;
    world.feedTimer = 2.6;
  }
  return spawned;
}

/**
 * Ascends UPSTAIRS (`<`) to the previous floor (Floors 15 -> 14 -> ... -> 1)
 * during the 15-Floor Sovereign Vault Orb-Run Ascent, or exits back to town from Floor 1 / cleared Abyss!
 */
export function ascendToPreviousFloor(world: SimWorld, events: SimEvent[] = []): boolean {
  if (world.locationMode !== 'dungeon') return false;

  // Exiting The Shifting Abyss via Return Rift (`<`) once Void Sovereign is slain!
  if (world.inAbyss) {
    if (!world.abyssCleared) {
      world.feedText = 'SLAY THE VOID SOVEREIGN TO OPEN THE RETURN RIFT!';
      world.feedTimer = 3.2;
      return false;
    }
    world.inAbyss = false;
    const dest = world.currentSettlement;
    travelToSettlement(world, dest, events, { skipAmbush: true });
    const rulerCap = world.sovereignRulerSettlementName ?? 'THE CAPITAL';
    world.feedText = `RETURNED FROM THE ABYSS · SEEK THE SOVEREIGN IN ${rulerCap.toUpperCase()} ([V] MAP)!`;
    world.feedTimer = 5.5;
    world.whisperText = `HEART OF THE ABYSS HELD — SOVEREIGN CAPITAL MARKED ON WORLD MAP`;
    world.whisperTimer = 6.5;
    return true;
  }

  const activeQuest = world.activeDungeonQuestId
    ? world.activeQuests.find((q) => q.id === world.activeDungeonQuestId) ?? null
    : null;

  // Escaping from Floor 1 back to surface / town!
  if (world.dungeon.depth <= 1) {
    const wasAscent = world.ascentActive && world.hasSarxolithCrown;
    const home = activeQuest ? findQuestGiverSettlement(world, activeQuest) : world.currentSettlement;
    travelToSettlement(world, home, events, { skipAmbush: true });
    if (wasAscent && activeQuest) {
      activeQuest.status = 'readyToTurnIn';
      world.feedText = `★ ESCAPED THE FIFTEEN-FOLD VAULT! DELIVER THE SARXOLITH PRIME TO ${activeQuest.giverName.toUpperCase()}!`;
      world.feedTimer = 6.0;
      world.whisperText = `ENTER THE CASTLE THRONE ROOM IN ${home.name.toUpperCase()} TO CLAIM VICTORY!`;
      world.whisperTimer = 7.0;
    }
    return true;
  }

  // Ascend one floor UP (`depth - 1`), spawning near that floor's Downstairs facing back toward Upstairs (`<`)!
  const prevDepth = world.dungeon.depth - 1;
  if (activeQuest) {
    const cachedMeta = world.ascentFloorMeta[prevDepth];
    const floorSeed = cachedMeta?.seed ?? activeQuest.targetDungeonSeed + (prevDepth - 1) * 997;
    const stratum = resolveDungeonStratumTheme(
      activeQuest.targetDungeonSeed,
      prevDepth,
      activeQuest.targetDungeonBiome,
      activeQuest.targetDungeonSkybox,
    );
    const dungeon = generateDungeon(
      floorSeed,
      prevDepth,
      undefined,
      cachedMeta?.biome ?? stratum.biome,
      cachedMeta?.skybox ?? stratum.skybox,
      {
        rank: world.rank,
        isFinalAscentFloor: Boolean(activeQuest.isFinalAscentQuest),
        ascentReturning: world.ascentActive,
      },
    );
    world.dungeon = dungeon;
    const p = world.player;
    // Arrive right next to the floor's Downstairs (from below!) facing back toward Upstairs (`<`)
    const arriveX = dungeon.downstairs.x;
    const arriveZ = dungeon.downstairs.z;
    p.x = arriveX;
    p.y = sampleFloorHeight(dungeon, arriveX, arriveZ);
    p.z = arriveZ;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    const up = dungeon.upstairs ?? { x: dungeon.playerSpawn.x, z: dungeon.playerSpawn.z };
    p.yaw = Math.atan2(up.x - arriveX, up.z - arriveZ);
    p.pitch = 0;
    p.grounded = true;
    world.hitstopTimer = 0;
    recomputePlayerStats(p);
    replenishSpellSlots(p);

    const enemies: EnemyState[] = dungeon.enemySpawns.map((es) => {
      const e = createEnemyFromSpec(
        es.id,
        es.archetype,
        es.x,
        es.y,
        es.z,
        es.facingYaw,
        prevDepth,
        es.maxHp,
        activeQuest.difficultyTier,
        Math.floor(world.rank / 16),
      );
      e.name = es.name;
      if (es.isBoss) e.isBoss = true;
      if (es.isElite) e.isElite = true;
      if (world.ascentActive) {
        e.aiState = 'pursue';
        e.lastKnownPlayerX = p.x;
        e.lastKnownPlayerZ = p.z;
      }
      return e;
    });
    const loots: LootState[] = dungeon.lootSpawns.map((ls) => ({
      id: ls.id,
      itemId: ls.itemId,
      quantity: ls.quantity,
      x: ls.x,
      y: ls.y,
      z: ls.z,
      collected: false,
    }));

    world.enemies = enemies;
    world.allies = [];
    world.projectiles = [];
    world.loots = loots;
    world.nextEnemyId = enemies.length + 1;
    world.nextLootId = loots.reduce((m, l) => Math.max(m, l.id), 0) + 1;
    world.explored = new Uint8Array(dungeon.gridSize * dungeon.gridSize);
    world.discoveredRooms = new Set<number>();
    const revealed = revealExploredTiles(dungeon, world.explored, world.discoveredRooms, p.x, p.z, 5);
    world.currentRoomName = revealed.roomName;
    world.currentBiome = revealed.biome;
    world.questRelic = null;
    world.nearDownstairs = false;
    world.nearUpstairs = false;
    world.nearAbyssGate = false;
    world.spawnGraceTimer = 0.6;
    world.stats.floorTime = 0;
    world.stats.depth = prevDepth;
    world.ascentSpawnTimer = 4.4;
    if (world.ascentActive) {
      spawnAscentPursuerWave(world, 2, events);
    }
    world.feedText = world.ascentActive
      ? `ASCENT! FLOOR ${prevDepth}/15 — EXTRA MONSTERS & PURSUERS CLOSING IN! REACH UPSTAIRS (<)!`
      : `ASCENDED TO FLOOR D:${prevDepth}`;
    world.feedTimer = 4.2;
    return true;
  }
  return false;
}

export function findQuestGiverSettlement(world: SimWorld, quest: DaggerfallQuest): WorldSettlement {
  if (world.currentSettlement.id === quest.giverSettlementId) {
    return world.currentSettlement;
  }
  const nearby = getSettlementsInBounds(
    world.worldSeed,
    quest.giverWx - 10,
    quest.giverWx + 10,
    quest.giverWz - 10,
    quest.giverWz + 10,
  );
  return nearby.find((s) => s.id === quest.giverSettlementId) ?? world.currentSettlement;
}

export function descendToNextFloor(
  world: SimWorld,
  nextSeed?: number,
  events: SimEvent[] = [],
): SimWorld {
  if (world.isOpeningDungeon) {
    world.isOpeningDungeon = false;
    travelToSettlement(world, world.currentSettlement, events, { skipAmbush: true });
    world.player.hp = world.player.maxHp;
    replenishSpellSlots(world.player);
    world.feedText = `${world.currentSettlement.name.toUpperCase()} — REPRIEVE`;
    world.feedTimer = 4.2;
    return world;
  }
  if (world.isAmbush && world.pendingDestination) {
    const dest = world.pendingDestination;
    world.isAmbush = false;
    world.pendingDestination = null;
    travelToSettlement(world, dest, events, { skipAmbush: true });
    events.push({ type: 'ambushCleared', destinationName: dest.name });
    return world;
  }
  const activeQuest = world.activeDungeonQuestId
    ? world.activeQuests.find((q) => q.id === world.activeDungeonQuestId) ?? null
    : null;
  if (activeQuest) {
    // During the 15-Floor Sovereign Ascent, you MUST climb back UP via Upstairs (<) instead of descending!
    if (world.ascentActive && activeQuest.isFinalAscentQuest) {
      world.feedText = 'ASCENT ACTIVE! CLIMB UPSTAIRS (<) BACK TO FLOOR 1 TO ESCAPE!';
      world.feedTimer = 3.2;
      return world;
    }
    if (world.dungeon.depth < activeQuest.targetDepth) {
      enterQuestDungeon(world, activeQuest.id, [], world.dungeon.depth + 1);
      return world;
    }
    if (activeQuest.status === 'readyToTurnIn') {
      const home = findQuestGiverSettlement(world, activeQuest);
      travelToSettlement(world, home, [], { skipAmbush: true });
      return world;
    }
    world.feedText = `CLAIM ${activeQuest.relicName.toUpperCase()} FIRST`;
    world.feedTimer = 2.4;
    return world;
  }
  const nextDepth = world.dungeon.depth + 1;
  const rootSeed = world.dungeonRootSeed ?? world.dungeon.seed;
  const baseBiome = world.dungeonBaseBiome ?? world.dungeon.primaryBiome;
  const baseSkybox = world.dungeonBaseSkybox ?? world.dungeon.skyboxTheme;
  const seed = typeof nextSeed === 'number' ? nextSeed : rootSeed + (nextDepth - 1) * 997;
  const stratum = resolveDungeonStratumTheme(rootSeed, nextDepth, baseBiome, baseSkybox);
  const nextDungeon = generateDungeon(
    seed,
    nextDepth,
    undefined,
    stratum.biome,
    stratum.skybox,
  );
  const nextWorld = createInitialWorld(
    seed,
    nextDungeon,
    nextDepth,
    world.player,
    world.stats,
    undefined,
    world.player.classId,
    null,
    world.worldSeed,
  );
  nextWorld.dungeonRootSeed = rootSeed;
  nextWorld.dungeonBaseBiome = baseBiome;
  nextWorld.dungeonBaseSkybox = baseSkybox;
  replenishSpellSlots(nextWorld.player);
  return nextWorld;
}

export function addItemToInventory(player: PlayerState, itemId: string, quantity = 1): void {
  const def = getItemDef(itemId);
  if (!def) return;
  if (def.category === 'evocable') {
    getEvocableCharges(player, itemId);
  }
  const existing = player.inventory.find((entry) => entry.itemId === itemId);
  if (existing) {
    if (
      def.category === 'potion' ||
      def.category === 'scroll' ||
      def.category === 'wand' ||
      def.category === 'throwable'
    ) {
      existing.quantity += quantity;
    }
    return;
  }
  player.inventory.push({ itemId, quantity });
}

export function equipItem(world: SimWorld, itemId: string): boolean {
  const def = getItemDef(itemId);
  if (!def) return false;
  const hasIt = world.player.inventory.some((e) => e.itemId === itemId && e.quantity > 0);
  if (!hasIt) return false;

  const eq = world.player.equipment;

  // Hard anatomical restriction & active Talisman melded-slot checks
  const targetSlot = getItemEquipSlotKey(def);
  if (targetSlot) {
    const restriction = getSlotRestriction(world.player, targetSlot, getItemDef);
    if (restriction?.locked) {
      world.feedText = restriction.reason.toUpperCase();
      world.feedTimer = 3.2;
      return false;
    }
    if (def.category !== 'talisman') {
      const slotMelded =
        def.category === 'ring'
          ? isSlotMelded(world.player, 'ringId', getItemDef) && isSlotMelded(world.player, 'ring2Id', getItemDef)
          : isSlotMelded(world.player, targetSlot, getItemDef);
      if (slotMelded) {
        const activeForm = getActiveTalismanForm(world.player);
        world.feedText = `CANNOT EQUIP ${def.name.toUpperCase()} — SLOT MELDED BY ${(activeForm?.name ?? 'CURRENT FORM').toUpperCase()}!`;
        world.feedTimer = 3.2;
        return false;
      }
    }
  }

  let extraNote = '';

  if (def.category === 'weapon') {
    eq.weaponId = itemId;
    if (def.twoHanded && eq.shieldId) {
      eq.shieldId = null;
      extraNote = '2H — SHIELD STOWED';
    }
  } else if (def.category === 'armour') {
    const slot = def.armourSlot ?? 'body';
    if (slot === 'shield') {
      const currentWeapon = getItemDef(eq.weaponId);
      if (currentWeapon?.twoHanded && eq.shieldId !== itemId) {
        world.feedText = `CANNOT USE SHIELD WITH 2H ${currentWeapon.shortLabel.toUpperCase()}`;
        world.feedTimer = 2.6;
        return false;
      }
      if (eq.shieldId === itemId) {
        eq.shieldId = null;
        recomputePlayerStats(world.player);
        world.feedText = `STOWED ${def.name.toUpperCase()}`;
        world.feedTimer = 2.2;
        return true;
      }
      eq.shieldId = itemId;
    } else if (slot === 'head') {
      if (eq.headId === itemId) {
        eq.headId = null;
        recomputePlayerStats(world.player);
        world.feedText = `REMOVED ${def.name.toUpperCase()}`;
        world.feedTimer = 2.2;
        return true;
      }
      eq.headId = itemId;
    } else if (slot === 'body') {
      if (eq.bodyId === itemId) {
        eq.bodyId = null;
        recomputePlayerStats(world.player);
        world.feedText = `REMOVED ${def.name.toUpperCase()}`;
        world.feedTimer = 2.2;
        return true;
      }
      eq.bodyId = itemId;
    } else if (slot === 'legs') {
      if (eq.legsId === itemId) {
        eq.legsId = null;
        recomputePlayerStats(world.player);
        world.feedText = `REMOVED ${def.name.toUpperCase()}`;
        world.feedTimer = 2.2;
        return true;
      }
      eq.legsId = itemId;
    } else if (slot === 'cloak') {
      if (eq.cloakId === itemId) {
        eq.cloakId = null;
        recomputePlayerStats(world.player);
        world.feedText = `REMOVED ${def.name.toUpperCase()}`;
        world.feedTimer = 2.2;
        return true;
      }
      eq.cloakId = itemId;
    } else if (slot === 'gloves') {
      if (eq.glovesId === itemId) {
        eq.glovesId = null;
        recomputePlayerStats(world.player);
        world.feedText = `REMOVED ${def.name.toUpperCase()}`;
        world.feedTimer = 2.2;
        return true;
      }
      eq.glovesId = itemId;
    } else if (slot === 'boots') {
      if (eq.bootsId === itemId) {
        eq.bootsId = null;
        recomputePlayerStats(world.player);
        world.feedText = `REMOVED ${def.name.toUpperCase()}`;
        world.feedTimer = 2.2;
        return true;
      }
      eq.bootsId = itemId;
    }
  } else if (def.category === 'ring') {
    if (eq.ringId === itemId) {
      eq.ringId = null;
      recomputePlayerStats(world.player);
      world.feedText = `REMOVED ${def.name.toUpperCase()} (LEFT RING)`;
      world.feedTimer = 2.2;
      return true;
    }
    if (eq.ring2Id === itemId) {
      eq.ring2Id = null;
      recomputePlayerStats(world.player);
      world.feedText = `REMOVED ${def.name.toUpperCase()} (RIGHT RING)`;
      world.feedTimer = 2.2;
      return true;
    }
    if (!eq.ringId) {
      eq.ringId = itemId;
    } else if (!eq.ring2Id) {
      eq.ring2Id = itemId;
    } else {
      eq.ring2Id = eq.ringId;
      eq.ringId = itemId;
    }
  } else if (def.category === 'amulet') {
    if (eq.amuletId === itemId) {
      eq.amuletId = null;
      recomputePlayerStats(world.player);
      world.feedText = `REMOVED ${def.name.toUpperCase()}`;
      world.feedTimer = 2.2;
      return true;
    }
    eq.amuletId = itemId;
  } else if (def.category === 'talisman') {
    if (eq.talismanId === itemId) {
      eq.talismanId = null;
      recomputePlayerStats(world.player);
      if (world.locationMode === 'dungeon') {
        // Reverting out of a talisman form in combat briefly freezes your character as flesh & gear re-form
        applyStatus(world.player, 'petrify', 2.0);
        world.player.actionLockTimer = Math.max(world.player.actionLockTimer, 2.0);
        world.player.vx = 0;
        world.player.vz = 0;
        world.feedText = 'REVERTING TO MORTAL FORM — IMMOBILIZED (2.0s)!';
      } else {
        world.feedText = 'REVERTED TO MORTAL FORM';
      }
      world.feedTimer = 3.0;
      return true;
    }
    eq.talismanId = itemId;
    const meldedSlots = def.talismanForm ? getMeldedSlotsForForm(def.talismanForm) : [];
    let unequippedCount = 0;
    for (const mSlot of meldedSlots) {
      if (mSlot === 'weaponId') continue;
      if (eq[mSlot]) {
        eq[mSlot] = null;
        unequippedCount++;
      }
    }
    recomputePlayerStats(world.player);
    const meldedCount = meldedSlots.length;
    const tProf = def.talismanForm ? getTalismanSkillProfile(world.player, def.talismanForm) : null;
    const unequipSuffix = unequippedCount > 0 ? ` · ${unequippedCount} GEAR UNEQUIPPED` : '';
    if (tProf && tProf.hpPenaltyPct > 0) {
      const pct = Math.round(tProf.hpPenaltyPct * 100);
      world.feedText = `SHAPESHIFTED: ${def.name.toUpperCase()} — LOW SKILL (${tProf.shapeshiftSkill.toFixed(0)}/${tProf.minSkill}): -${pct}% MAX HP!${unequipSuffix}`;
    } else {
      world.feedText =
        meldedCount > 0
          ? `SHAPESHIFTED: ${def.name.toUpperCase()} (${meldedCount} SLOTS MELDED${unequipSuffix})`
          : `SHAPESHIFTED: ${def.name.toUpperCase()}!`;
    }
    world.feedTimer = 3.4;
    return true;
  } else {
    return false;
  }

  recomputePlayerStats(world.player);
  const warning = getItemImpactWarning(world.player, def, getItemDef);
  if (warning) {
    world.feedText = `EQUIPPED ${def.name.toUpperCase()} — ${warning.tag}: ${warning.detail.toUpperCase()}`;
    world.feedTimer = 3.6;
  } else if (extraNote) {
    world.feedText = `EQUIPPED ${def.name.toUpperCase()} (${extraNote})`;
    world.feedTimer = 2.8;
  } else {
    world.feedText = `EQUIPPED ${def.name.toUpperCase()}`;
    world.feedTimer = 2.5;
  }
  return true;
}

// Any known spell — including Blink, Hexes, Buffs, and Attack spells — can be equipped to [E]!
export function equipAttackSpell(world: SimWorld, spellId: SpellId): boolean {
  const sp = SPELLS[spellId];
  if (!sp) return false;
  if (!world.player.knownSpells.includes(spellId)) return false;
  world.player.equipment.equippedQuickItemId = null;
  world.player.equipment.equippedSpellId = spellId;
  world.feedText = `[E] BOUND ${sp.name.toUpperCase()} (CIRCLE ${CIRCLE_ROMAN[sp.circle]})`;
  world.feedTimer = 2.4;
  return true;
}

export function learnSpell(
  world: SimWorld,
  spellId: SpellId,
  chargesOverride?: number,
): { learned: boolean; autoEquipped: boolean; chargesAdded: number } {
  const p = world.player;
  const cls = CLASSES[p.classId];
  const sp = SPELLS[spellId];
  if (cls?.forbidsSpells || !sp) {
    world.feedText = 'SPELLCASTING FORBIDDEN — TOME BURNED!';
    world.feedTimer = 2.8;
    return { learned: false, autoEquipped: false, chargesAdded: 0 };
  }
  const alreadyKnown = p.knownSpells.includes(spellId);
  if (!alreadyKnown) {
    p.knownSpells.push(spellId);
  }
  if (!Array.isArray(p.spellLibrary)) p.spellLibrary = [];
  if (!p.spellLibrary.includes(spellId)) {
    p.spellLibrary.push(spellId);
  }

  // Recompute Wizardry circle capacities (newly learned spell always unlocks its Circle!)
  p.maxSpellSlots = computeMaxSpellSlots(p);
  const circle = sp.circle;
  const maxForCircle = p.maxSpellSlots[circle];
  const add = chargesOverride ?? (alreadyKnown ? 1 : maxForCircle);
  const prev = p.spellSlots[circle] ?? 0;
  p.spellSlots[circle] = clamp(prev + add, 0, maxForCircle);
  syncDerivedSpellCharges(p);

  if (alreadyKnown) {
    const school = sp.schools[0] ?? 'spellcasting';
    distributeSkillXp(world, 36, [], school);
    distributeSkillXp(world, 20, [], 'spellcasting');
  }

  let autoEquipped = false;
  if (!p.equipment.equippedSpellId && !p.equipment.equippedQuickItemId) {
    p.equipment.equippedSpellId = spellId;
    autoEquipped = true;
  }
  return {
    learned: !alreadyKnown,
    autoEquipped,
    chargesAdded: Math.max(0, p.spellSlots[circle] - prev),
  };
}

/**
 * Spell Levels capacity: (2 × Spellcasting skill) + Experience Level − 1.
 * Hard cap of 21 memorized spells total is enforced in memorizeSpellFromLibrary.
 */
export function getMaxSpellLevels(player: SpellCasterLike): number {
  const cls = CLASSES[player.classId];
  if (cls?.forbidsSpells) return 0;
  const xl = Math.max(1, Math.floor(player.stats.xl));
  const sc = Math.max(0, Math.floor(player.skills?.spellcasting?.level ?? 0));
  return Math.max(1, 2 * sc + xl - 1);
}

export function getUsedSpellLevels(player: { knownSpells: SpellId[] }): number {
  return player.knownSpells.reduce((sum, id) => sum + (SPELLS[id]?.circle ?? 1), 0);
}

/**
 * DCSS-style Spellbook pickup/purchase: adds the book & its spells to the player's Spell Library
 * WITHOUT flooding active knownSpells with spells the player can't cast yet.
 */
export function addSpellbookToLibrary(
  world: SimWorld,
  itemId: string,
): { addedBook: boolean; newLibrarySpells: SpellId[]; alreadyOwned: boolean } {
  const p = world.player;
  const def = getItemDef(itemId);
  if (!def || def.category !== 'tome') {
    return { addedBook: false, newLibrarySpells: [], alreadyOwned: false };
  }
  const cls = CLASSES[p.classId];
  if (cls?.forbidsSpells) {
    world.feedText = 'SPELLCASTING FORBIDDEN — GRIMOIRE IGNORED!';
    world.feedTimer = 2.6;
    return { addedBook: false, newLibrarySpells: [], alreadyOwned: false };
  }
  if (!Array.isArray(p.ownedSpellbooks)) p.ownedSpellbooks = [];
  if (!Array.isArray(p.spellLibrary)) p.spellLibrary = [...p.knownSpells];

  const tomeSpells = getTomeSpellIds(def);
  const alreadyOwned = p.ownedSpellbooks.includes(itemId);
  if (!alreadyOwned) {
    p.ownedSpellbooks.push(itemId);
  }

  const newLibrarySpells: SpellId[] = [];
  for (const spId of tomeSpells) {
    if (!p.spellLibrary.includes(spId)) {
      p.spellLibrary.push(spId);
      newLibrarySpells.push(spId);
    }
  }

  if (alreadyOwned || newLibrarySpells.length === 0) {
    const firstSpell = tomeSpells[0] ? SPELLS[tomeSpells[0]] : null;
    const school = firstSpell?.schools[0] ?? 'spellcasting';
    distributeSkillXp(world, 28, [], school);
    distributeSkillXp(world, 18, [], 'spellcasting');
  }

  return {
    addedBook: !alreadyOwned,
    newLibrarySpells,
    alreadyOwned,
  };
}

/**
 * Memorize a specific spell from the player's Spell Library (DCSS 'M' command).
 * Blocks memorizing spells the player lacks skill to cast or lacks Spell Levels for.
 */
export function memorizeSpellFromLibrary(
  world: SimWorld,
  spellId: SpellId,
): { ok: boolean; reason?: string } {
  const p = world.player;
  const sp = SPELLS[spellId];
  if (!sp) return { ok: false, reason: 'Unknown spell' };
  const cls = CLASSES[p.classId];
  if (cls?.forbidsSpells || (p.godId !== 'none' && GODS[p.godId]?.forbidsSpells)) {
    world.feedText = 'SPELLCASTING FORBIDDEN!';
    world.feedTimer = 2.5;
    return { ok: false, reason: 'Spellcasting forbidden' };
  }
  if (!Array.isArray(p.spellLibrary)) p.spellLibrary = [...p.knownSpells];
  const inOwnedBook = (p.ownedSpellbooks ?? []).some((bid) => {
    const bdef = getItemDef(bid);
    return bdef ? getTomeSpellIds(bdef).includes(spellId) : false;
  });
  if (!p.spellLibrary.includes(spellId) && !inOwnedBook) {
    world.feedText = `FIND A SPELLBOOK CONTAINING ${sp.name.toUpperCase()} FIRST!`;
    world.feedTimer = 2.6;
    return { ok: false, reason: 'Not in spell library' };
  }
  if (p.knownSpells.includes(spellId)) {
    return { ok: false, reason: 'Already memorized' };
  }
  if (p.knownSpells.length >= MAX_MEMORIZED_SPELLS) {
    world.feedText = `SPELL LIMIT REACHED (${MAX_MEMORIZED_SPELLS}/${MAX_MEMORIZED_SPELLS}) — USE SCROLL OF AMNESIA TO FORGET A SPELL!`;
    world.feedTimer = 3.2;
    return { ok: false, reason: `Max ${MAX_MEMORIZED_SPELLS} spells memorized` };
  }
  if (sp.circle > Math.floor(p.stats.xl)) {
    world.feedText = `NEED XL ${sp.circle} TO MEMORIZE LEVEL-${sp.circle} ${sp.name.toUpperCase()} (CURRENT XL ${Math.floor(p.stats.xl)})!`;
    world.feedTimer = 3.0;
    return { ok: false, reason: `Need XL ${sp.circle}` };
  }
  if (!isSpellUnlockedBySkills(p, spellId)) {
    const reqSchools = sp.schools.map((s) => SKILL_SPECS[s].shortLabel.toUpperCase()).join('/');
    world.feedText = `TRAIN ${reqSchools} (${sp.minSchoolSkill}) TO MEMORIZE ${sp.name.toUpperCase()}!`;
    world.feedTimer = 2.8;
    return { ok: false, reason: `Train ${reqSchools} (${sp.minSchoolSkill})` };
  }
  const usedLvls = getUsedSpellLevels(p);
  const maxLvls = getMaxSpellLevels(p);
  if (usedLvls + sp.circle > maxLvls) {
    world.feedText = `NEED ${sp.circle} SPELL LVLS (${usedLvls}/${maxLvls}) — USE AMNESIA OR TRAIN SPELLCASTING!`;
    world.feedTimer = 3.0;
    return { ok: false, reason: `Need ${sp.circle} Spell Lvls` };
  }

  const res = learnSpell(world, spellId);
  const nowUsed = getUsedSpellLevels(p);
  const cLabel = CIRCLE_ROMAN[sp.circle];
  world.feedText = res.autoEquipped
    ? `MEMORIZED ${sp.name.toUpperCase()} (C-${cLabel} · ${nowUsed}/${maxLvls} LVLS) — [E]`
    : `MEMORIZED ${sp.name.toUpperCase()} (C-${cLabel} · ${nowUsed}/${maxLvls} LVLS)`;
  world.feedTimer = 3.0;
  return { ok: true };
}

/**
 * Unmemorize a spell to free Spell Levels & declutter active spell selection.
 * The spell remains permanently in the player's Spell Library so it can be re-learned later.
 */
export function forgetSpell(world: SimWorld, spellId: SpellId): boolean {
  const p = world.player;
  const idx = p.knownSpells.indexOf(spellId);
  if (idx < 0) return false;
  const sp = SPELLS[spellId];
  p.knownSpells.splice(idx, 1);
  if (!Array.isArray(p.spellLibrary)) p.spellLibrary = [];
  if (!p.spellLibrary.includes(spellId)) {
    p.spellLibrary.push(spellId);
  }
  if (p.equipment.equippedSpellId === spellId) {
    p.equipment.equippedSpellId = p.knownSpells[0] ?? null;
  }
  p.maxSpellSlots = computeMaxSpellSlots(p);
  for (const c of ALL_SPELL_CIRCLES) {
    p.spellSlots[c] = clamp(p.spellSlots[c] ?? 0, 0, p.maxSpellSlots[c]);
  }
  syncDerivedSpellCharges(p);
  world.feedText = `FORGOT ${sp?.name.toUpperCase() ?? spellId} (FREED ${sp?.circle ?? 1} LVL · KEPT IN LIBRARY)`;
  world.feedTimer = 2.6;
  return true;
}

/**
 * Consumes a Scroll of Enchant Armour to reinforce one player-selected equipped armour piece (+1 AC, +4 Max HP, up to +9).
 */
export function enchantArmourSlot(
  world: SimWorld,
  slot: EnchantableArmourSlot,
  events: SimEvent[] = [],
): boolean {
  const p = world.player;
  const scrollEntry = p.inventory.find((e) => e.itemId === 'scrollEnchantArmour' && e.quantity > 0);
  if (!scrollEntry) {
    world.feedText = 'NO ENCHANT ARMOR SCROLL IN PACK!';
    world.feedTimer = 2.4;
    return false;
  }
  const equippedId = p.equipment[slot];
  const equippedDef = getItemDef(equippedId);
  if (!equippedId || !equippedDef) {
    world.feedText = 'NO ARMOR PIECE EQUIPPED IN THAT SLOT!';
    world.feedTimer = 2.4;
    return false;
  }
  if (isSlotMelded(p, slot, getItemDef)) {
    world.feedText = `CANNOT ENCHANT ${equippedDef.name.toUpperCase()} — SLOT IS MELDED!`;
    world.feedTimer = 2.6;
    return false;
  }
  if (!p.armourSlotEnchants) p.armourSlotEnchants = {};
  const cur = p.armourSlotEnchants[slot] ?? 0;
  if (cur >= MAX_ENCHANT_LEVEL) {
    world.feedText = `${equippedDef.name.toUpperCase()} IS ALREADY MAX ENCHANTED (+${MAX_ENCHANT_LEVEL})!`;
    world.feedTimer = 2.6;
    return false;
  }
  scrollEntry.quantity -= 1;
  if (scrollEntry.quantity <= 0) {
    p.inventory = p.inventory.filter((e) => e.quantity > 0);
  }
  p.armourSlotEnchants[slot] = cur + 1;
  recomputePlayerStats(p);
  p.hp = Math.min(p.maxHp, p.hp + 4);
  events.push({ type: 'itemUsed', itemId: 'scrollEnchantArmour' });
  world.feedText = `ENCHANTED ${equippedDef.name.toUpperCase()} TO +${cur + 1}! (+1 AC · +4 HP)`;
  world.feedTimer = 3.2;
  return true;
}

/**
 * Consumes a Scroll of Amnesia to forget one player-selected memorized spell (keeping it in the Spell Library).
 */
export function useScrollOfAmnesiaOnSpell(
  world: SimWorld,
  spellId: SpellId,
  events: SimEvent[] = [],
): boolean {
  const p = world.player;
  const scrollEntry = p.inventory.find((e) => e.itemId === 'scrollAmnesia' && e.quantity > 0);
  if (!scrollEntry) {
    world.feedText = 'NO SCROLL OF AMNESIA IN PACK!';
    world.feedTimer = 2.4;
    return false;
  }
  if (!p.knownSpells.includes(spellId)) {
    world.feedText = 'THAT SPELL IS NOT CURRENTLY MEMORIZED!';
    world.feedTimer = 2.4;
    return false;
  }
  scrollEntry.quantity -= 1;
  if (scrollEntry.quantity <= 0) {
    p.inventory = p.inventory.filter((e) => e.quantity > 0);
  }
  forgetSpell(world, spellId);
  events.push({ type: 'itemUsed', itemId: 'scrollAmnesia' });
  return true;
}

function getWeaponDef(player: PlayerState) {
  const activeForm = getActiveTalismanForm(player);
  if (activeForm && isSlotMelded(player, 'weaponId', getItemDef)) {
    return getNaturalFormWeapon(activeForm.id, player.skills?.shapeshifting?.level ?? 0);
  }
  return ITEMS[player.equipment.weaponId] ?? ITEMS.shortSword;
}

function getPlayerWeaponSpeedFactor(
  player: PlayerState,
  weapon: ItemDef,
  spec: SwingSpec,
): number {
  const wp = getWeaponAttackProfile(player, weapon, getItemDef);
  const hasteMult =
    (hasStatus(player, 'haste') ? 1.35 : 1.0) *
    (hasStatus(player, 'berserk') ? 1.22 : 1.0) *
    (hasStatus(player, 'slow') ? 0.72 : 1.0);
  const baseCycle = weapon.ranged ? 0.5 : spec.windup + spec.active + spec.recovery;
  const kindScale = spec.kind === 'chop' ? 1.15 : 1.0;
  const targetCycle = (wp.effectiveDelaySec * kindScale) / hasteMult;
  return baseCycle / Math.max(0.24, targetCycle);
}

export function getPietyStars(piety: number): number {
  if (piety >= 190) return 6;
  if (piety >= 155) return 5;
  if (piety >= 120) return 4;
  if (piety >= 85) return 3;
  if (piety >= 50) return 2;
  if (piety >= 20) return 1;
  return 0;
}

export function allocateStatPoint(
  world: SimWorld,
  stat: 'str' | 'int' | 'dex',
  events: SimEvent[] = [],
): boolean {
  const s = world.player.stats;
  if (s.pendingStatPoints <= 0) return false;
  s.pendingStatPoints -= 1;
  let newValue = 0;
  if (stat === 'str') {
    s.baseStr += 2;
    newValue = s.baseStr;
  } else if (stat === 'int') {
    s.baseInt += 2;
    newValue = s.baseInt;
  } else {
    s.baseDex += 2;
    s.baseRanged = Math.round((s.baseRanged + 0.6) * 10) / 10;
    newValue = s.baseDex;
  }
  recomputePlayerStats(world.player);
  world.feedText = `+2 ${stat.toUpperCase()} (${newValue})`;
  world.feedTimer = 2.6;
  events.push({ type: 'statAllocated', stat, newValue });
  return true;
}

export function joinGod(
  world: SimWorld,
  godId: GodId,
  events: SimEvent[] = [],
): boolean {
  const p = world.player;
  const prevGod = p.godId;
  if (godId === 'none') {
    if (prevGod !== 'none') {
      const prevSpec = GODS[prevGod];
      p.penanceGodId = prevGod;
      p.penanceRemaining = 140;
      p.godWrathTimer = 8.0;
      appendChronicle(world, `Abandoned ${prevSpec?.name ?? prevGod} and incurred divine wrath.`);
      world.whisperText = `WRATH OF ${prevSpec?.name ?? 'THE GODS'}! SURVIVE THEIR PENANCE!`;
      world.whisperTimer = 5.5;
      events.push({ type: 'godWrath', godId: prevGod, summary: `Abandoned ${prevSpec?.name ?? prevGod}` });
    }
    p.godId = 'none';
    p.piety = 0;
    recomputePlayerStats(p);
    world.feedText = prevGod !== 'none' ? `ABANDONED ${GODS[prevGod]?.name ?? 'GOD'} — WRATH TRIGGERED!` : 'UNSWORN';
    world.feedTimer = 3.2;
    return true;
  }
  const spec = GODS[godId];
  if (!spec) return false;
  if (p.godId === godId) return true;

  if (prevGod !== 'none' && prevGod !== godId) {
    const prevSpec = GODS[prevGod];
    p.penanceGodId = prevGod;
    p.penanceRemaining = 150;
    p.godWrathTimer = 8.5;
    appendChronicle(world, `Forsook ${prevSpec?.name ?? prevGod} for ${spec.name}, awakening divine wrath.`);
    world.whisperText = `${prevSpec?.name ?? 'YOUR FORMER GOD'} RAGES AT YOUR BETRAYAL!`;
    world.whisperTimer = 5.8;
    events.push({ type: 'godWrath', godId: prevGod, summary: `Betrayed ${prevSpec?.name ?? prevGod}` });
  } else if (p.penanceGodId === godId) {
    // Returning to a scorned god halves remaining penance
    p.penanceRemaining = Math.floor(p.penanceRemaining * 0.45);
  }

  p.godId = godId;
  // Starting piety of 25 (1 star ★) so automatic divine boons immediately activate!
  p.piety = 25;
  p.godGiftThreshold = 115;
  p.godProcTimers = {};
  recomputePlayerStats(p);
  world.rp.renown += 3;
  recomputeRpEpithet(world.rp);
  const where =
    world.locationMode === 'dungeon'
      ? world.currentRoomName || 'a hidden shrine'
      : world.currentSettlement.name;
  appendChronicle(world, `Swore fealty to ${spec.name} in ${where}.`);
  world.feedText =
    prevGod !== 'none' && prevGod !== godId
      ? `WORSHIPING ${spec.name} · BEWARE ${GODS[prevGod]?.name}'S WRATH!`
      : `WORSHIPING ${spec.name} (AUTO-PROCS ACTIVE)`;
  world.feedTimer = 3.4;
  events.push({ type: 'godJoined', godId, godName: spec.name });
  return true;
}

export const SUMMONING_SCROLL_SPRITE_POOL: readonly EnemyArchetype[] = [
  'centaur',
  'yaktaur',
  'ogre',
  'troll',
  'twoHeadedOgre',
  'deepTroll',
  'gargoyle',
  'deathKnight',
  'magmaWarden',
  'dreadCaptain',
  'obsidianLich',
  'ashSeraph',
  'crimsonImp',
  'iceFiend',
  'brimstoneFiend',
  'cacodemon',
  'spriggan',
  'killerBee',
  'scorpion',
  'skeleton',
  'wraith',
  'vampire',
  'orcWarrior',
  'gnoll',
  'stoneGiant',
  'fireGiant',
  'frostGiant',
  'cinderDragon',
  'frostWyrm',
  'stormDragon',
  'mireHydra',
  'paleStrider',
  'glassMoth',
  'ironVulture',
  'saltGlassSeraph',
  'vaultTitan',
];

export function pickRandomSummonSprites(count: number, rng: () => number = Math.random): EnemyArchetype[] {
  const pool = [...SUMMONING_SCROLL_SPRITE_POOL];
  const out: EnemyArchetype[] = [];
  const take = Math.min(count, pool.length);
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(rng() * (pool.length - i));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
    out.push(pool[i]);
  }
  return out;
}

export function spawnSummonedAlly(
  world: SimWorld,
  kind: SummonAllyKind,
  x: number,
  z: number,
  duration = 32,
  events: SimEvent[] = [],
  spriteArchetype?: EnemyArchetype,
): SummonAllyState {
  const p = world.player;
  const resolved = resolveDungeonCollisions(world.dungeon, x, z, p.y + 0.35, 0.55);
  const floorY = sampleFloorHeight(world.dungeon, resolved.x, resolved.z);
  const xl = p.stats.xl;
  const stars = getPietyStars(p.piety);
  const spec =
    kind === 'ironGolem'
      ? { name: 'Iron Construct', hp: 115 + xl * 14, dmg: 22 + xl * 3, speed: 5.6, color: 0x94a3b8 }
      : kind === 'lesserDemon'
        ? { name: 'Cinder Fiend', hp: 76 + xl * 10, dmg: 22 + xl * 2.5, speed: 6.9, color: 0xf97316 }
        : kind === 'berserkBear'
          ? { name: 'Berserk Bear', hp: 120 + xl * 15, dmg: 28 + xl * 3.2, speed: 7.4, color: 0xdc2626 }
          : kind === 'skeletalReaver'
            ? { name: 'Skeletal Reaver', hp: 66 + xl * 9, dmg: 18 + xl * 2.4, speed: 6.8, color: 0xa3e635 }
            : kind === 'ashWraith'
              ? { name: 'Ash Wraith', hp: 98 + xl * 12, dmg: 27 + xl * 3.1, speed: 7.5, color: 0x65a30d }
              : kind === 'ancestorKnight'
                ? {
                    name: 'Ancestor Sentinel',
                    hp: 110 + xl * 14 + stars * 14,
                    dmg: 22 + xl * 2.8 + stars * 3,
                    speed: 7.2,
                    color: 0x38bdf8,
                  }
                : kind === 'gildedMerc'
                  ? { name: 'Gilded Mercenary', hp: 115 + xl * 13, dmg: 25 + xl * 2.9, speed: 6.8, color: 0xf2c14e }
                  : kind === 'ashHound'
                    ? { name: 'Ash Hound', hp: 78 + xl * 10, dmg: 20 + xl * 2.5, speed: 8.2, color: 0x38bdf8 }
                    : { name: 'Spectral Warden', hp: 96 + xl * 12, dmg: 24 + xl * 3, speed: 6.8, color: 0xc084fc };

  const ally: SummonAllyState = {
    id: world.nextAllyId++,
    kind,
    name: spec.name,
    x: resolved.x,
    y: floorY,
    z: resolved.z,
    vx: 0,
    vz: 0,
    facingYaw: p.yaw,
    hp: Math.round(spec.hp),
    maxHp: Math.round(spec.hp),
    damage: Math.round(spec.dmg),
    moveSpeed: spec.speed,
    attackCooldown: 0.35,
    life: duration,
    lifeTimer: duration,
    maxLife: duration,
    animTime: world.nextAllyId * 0.7,
    hurtFlash: 0,
    color: spec.color,
    colorHex: spec.color,
    spriteArchetype,
  };
  world.allies.push(ally);
  events.push({ type: 'allySpawned', ally });
  return ally;
}

/**
 * Automatic Religion Procs: ALL 12 DCSS-inspired gods' abilities trigger organically in combat
 * based on piety stars and tactical triggers (zero manual god buttons!).
 */
function processAutomaticGodProcs(world: SimWorld, dt: number, events: SimEvent[]): void {
  const p = world.player;
  if (p.godId === 'none' || world.locationMode !== 'dungeon' || p.hp <= 0) return;

  const timers = p.godProcTimers;
  for (const k of Object.keys(timers)) {
    timers[k] = Math.max(0, timers[k] - dt);
  }

  const stars = getPietyStars(p.piety);
  const living = world.enemies.filter((e) => e.aiState !== 'dead' && e.hp > 0);
  if (living.length === 0) return;

  const nearby16 = living.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) <= 16.5);
  const nearby9 = nearby16.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) <= 9.5);
  const nearby7 = nearby9.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) <= 7.0);
  const hpRatio = p.hp / Math.max(1, p.maxHp);

  const trigger = (key: string, cooldown: number, abilityName: string, feed: string) => {
    timers[key] = cooldown;
    p.cooldowns[key] = cooldown;
    p.cooldownTotals[key] = cooldown;
    if (world.feedTimer < 1.5) {
      world.feedText = feed;
      world.feedTimer = 2.6;
    }
    events.push({ type: 'godInvoked', godId: p.godId, abilityName });
  };

  if (p.godId === 'okawaru') {
    if (stars >= 1 && nearby9.length >= 1 && (timers.okawaruHeroism ?? 0) <= 0 && !hasStatus(p, 'might')) {
      applyStatus(p, 'might', 8.5);
      applyStatus(p, 'resistance', 6.5);
      recomputePlayerStats(p);
      trigger('okawaruHeroism', 36, 'Iron Heroism', 'VARKHAL PROCS: IRON HEROISM (+7 STR · +MR)!');
    } else if (stars >= 2 && p.ammo <= 8 && (timers.okawaruAmmo ?? 0) <= 0) {
      p.ammo += 12;
      trigger('okawaruAmmo', 36, 'Quiver Tithe', 'VARKHAL PROCS: QUIVER TITHE (+12 AMMO)!');
    } else if (stars >= 3 && nearby9.length >= 2 && (timers.okawaruFinesse ?? 0) <= 0 && !hasStatus(p, 'haste')) {
      applyStatus(p, 'haste', 7.5);
      p.hp = Math.min(p.maxHp, p.hp + 12);
      recomputePlayerStats(p);
      trigger('okawaruFinesse', 44, 'Steel Finesse', 'VARKHAL PROCS: STEEL FINESSE (HASTE · +12 HP)!');
    } else if (stars >= 5 && hpRatio <= 0.45 && (timers.okawaruBulwark ?? 0) <= 0) {
      applyStatus(p, 'resistance', 11.0);
      applyStatus(p, 'icyArmour', 11.0);
      p.hp = Math.min(p.maxHp, p.hp + 28);
      recomputePlayerStats(p);
      trigger('okawaruBulwark', 56, 'Titan Bulwark', 'VARKHAL PROCS: TITAN BULWARK (+28 HP · WARD)!');
    }
  } else if (p.godId === 'trog') {
    const hasAffliction = p.statuses.some((s) => !s.positive && s.timer > 0);
    if (stars >= 1 && nearby7.length >= 1 && (timers.trogBerserk ?? 0) <= 0 && !hasStatus(p, 'berserk')) {
      applyStatus(p, 'berserk', 8.0);
      recomputePlayerStats(p);
      trigger('trogBerserk', 32, 'Kiln Berserk', 'KHORGATH PROCS: KILN BERSERK (+7 STR · +35 MR)!');
    } else if (stars >= 2 && (hpRatio <= 0.65 || hasAffliction) && (timers.trogHand ?? 0) <= 0) {
      applyStatus(p, 'resistance', 10.0);
      p.hp = Math.min(p.maxHp, p.hp + 22);
      recomputePlayerStats(p);
      trigger('trogHand', 36, 'Furnace Hand', 'KHORGATH PROCS: FURNACE HAND (+22 HP · +MR)!');
    } else if (stars >= 4 && nearby16.length >= 2 && world.allies.length < 2 && (timers.trogBrothers ?? 0) <= 0) {
      spawnSummonedAlly(world, 'berserkBear', p.x + 1.6, p.z - 1.5, 22, events);
      trigger('trogBrothers', 48, 'Brothers in Arms', 'KHORGATH PROCS: BERSERK BEAR SUMMONED!');
    } else if (stars >= 5 && nearby7.length >= 2 && (timers.trogCleave ?? 0) <= 0) {
      for (const e of nearby7) {
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        const d = Math.hypot(dx, dz) || 1;
        applyDamageToEnemy(world, e, 28 + stars * 5, 'fire', false, false, 0.85, (dx / d) * 6, (dz / d) * 6, events, 0.35);
      }
      trigger('trogCleave', 44, 'Wrathful Cleave', `KHORGATH PROCS: WRATHFUL CLEAVE (${nearby7.length} FOES SCORCHED)!`);
    }
  } else if (p.godId === 'wuJian') {
    const closeFoe = nearby7[0];
    if (stars >= 1 && closeFoe && (timers.wuJianLunge ?? 0) <= 0) {
      applyDamageToEnemy(world, closeFoe, 22 + stars * 5, 'iron', false, true, 0.45, 0, 0, events, 0.35);
      closeFoe.vulnerableTimer = Math.max(closeFoe.vulnerableTimer, 5.0);
      trigger('wuJianLunge', 20, 'Lunging Strike', 'SHEN-KAI PROCS: LUNGING STRIKE (VULNERABLE)!');
    } else if (stars >= 2 && nearby7.length >= 2 && (timers.wuJianWhirlwind ?? 0) <= 0) {
      for (const e of nearby7) {
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        const d = Math.hypot(dx, dz) || 1;
        applyDamageToEnemy(world, e, 20 + stars * 4, 'iron', false, false, 0.5, (dx / d) * 6.5, (dz / d) * 6.5, events, 0.25);
      }
      trigger('wuJianWhirlwind', 30, 'Whirlwind Flourish', `SHEN-KAI PROCS: WHIRLWIND (${nearby7.length} FOES SLASHED)!`);
    } else if (stars >= 4 && nearby9.length >= 1 && (timers.wuJianLash ?? 0) <= 0 && !hasStatus(p, 'haste')) {
      applyStatus(p, 'haste', 7.0);
      applyStatus(p, 'repelMissiles', 9.0);
      recomputePlayerStats(p);
      trigger('wuJianLash', 42, 'Serpent’s Lash', 'SHEN-KAI PROCS: SERPENT’S LASH (HASTE · REPEL)!');
    } else if (stars >= 5 && nearby9.length >= 3 && (timers.wuJianStorm ?? 0) <= 0) {
      for (const e of nearby9) {
        applyDamageToEnemy(world, e, 30 + stars * 6, 'shock', false, false, 0.6, 0, 0, events, 0.45);
        if (!e.isGiga && !e.isBoss) {
          e.confuseTimer = Math.max(e.confuseTimer, 4.5);
          e.aiState = 'confused';
        }
      }
      trigger('wuJianStorm', 52, 'Heavenly Storm', `SHEN-KAI PROCS: HEAVENLY STORM (${nearby9.length} FOES STRUCK)!`);
    }
  } else if (p.godId === 'vehumet') {
    if (stars >= 1 && nearby16.length >= 1 && (timers.vehumetSurge ?? 0) <= 0 && !hasStatus(p, 'brilliance')) {
      applyStatus(p, 'brilliance', 9.5);
      recomputePlayerStats(p);
      trigger('vehumetSurge', 36, 'Arcane Surge', 'VETH-RA PROCS: ARCANE SURGE (+8 INT)!');
    } else if (stars >= 2 && nearby16.length >= 2 && (timers.vehumetHexPierce ?? 0) <= 0) {
      let cursed = 0;
      for (const e of nearby16) {
        e.vulnerableTimer = Math.max(e.vulnerableTimer, 6.5);
        cursed++;
      }
      trigger('vehumetHexPierce', 40, 'Hex Breach', `VETH-RA PROCS: HEX BREACH (${cursed} FOES VULNERABLE)!`);
    } else if (stars >= 3 && (timers.vehumetRefill ?? 0) <= 0) {
      const depletedCircle = ALL_SPELL_CIRCLES.find((c) => p.maxSpellSlots[c] > 0 && p.spellSlots[c] === 0);
      if (depletedCircle) {
        p.spellSlots[depletedCircle] = Math.min(p.maxSpellSlots[depletedCircle], p.spellSlots[depletedCircle] + 1);
        syncDerivedSpellCharges(p);
        trigger('vehumetRefill', 44, 'Circle Renewal', `VETH-RA PROCS: CIRCLE ${CIRCLE_ROMAN[depletedCircle]} +1 CHARGE!`);
      }
    } else if (stars >= 5 && nearby9.length >= 3 && (timers.vehumetNova ?? 0) <= 0) {
      for (const e of nearby9) {
        applyDamageToEnemy(world, e, 36 + stars * 6, 'arcane', false, false, 0.7, 0, 0, events, 0.5);
      }
      trigger('vehumetNova', 52, 'Astral Nova', `VETH-RA PROCS: ASTRAL NOVA (${nearby9.length} FOES BLASTED)!`);
    }
  } else if (p.godId === 'sifMuna') {
    const depletedDesc = [...ALL_SPELL_CIRCLES]
      .reverse()
      .filter((c) => p.maxSpellSlots[c] > 0 && p.spellSlots[c] < p.maxSpellSlots[c]);
    if (stars >= 5 && depletedDesc.length >= 2 && (timers.sifConvergence ?? 0) <= 0) {
      let refilled = 0;
      for (const c of [1, 2, 3, 4, 5] as const) {
        if (p.maxSpellSlots[c] > 0 && p.spellSlots[c] < p.maxSpellSlots[c]) {
          p.spellSlots[c] = Math.min(p.maxSpellSlots[c], p.spellSlots[c] + 1);
          refilled++;
        }
      }
      if (refilled > 0) {
        applyStatus(p, 'brilliance', 8.5);
        recomputePlayerStats(p);
        syncDerivedSpellCharges(p);
        trigger('sifConvergence', 58, 'Library Convergence', `ORPHELA PROCS: CONVERGENCE (+1 TO ${refilled} CIRCLES)!`);
      }
    } else if (stars >= 1 && depletedDesc.length >= 1 && (timers.sifChannel ?? 0) <= 0) {
      const topC = depletedDesc[0];
      p.spellSlots[topC] = Math.min(p.maxSpellSlots[topC], p.spellSlots[topC] + 1);
      syncDerivedSpellCharges(p);
      trigger('sifChannel', 30, 'Channel Circle', `ORPHELA PROCS: CHANNELED CIRCLE ${CIRCLE_ROMAN[topC]} +1!`);
    } else if (stars >= 2 && hpRatio <= 0.65 && (timers.sifWard ?? 0) <= 0) {
      applyStatus(p, 'icyArmour', 9.0);
      applyStatus(p, 'resistance', 8.0);
      p.hp = Math.min(p.maxHp, p.hp + 16);
      recomputePlayerStats(p);
      trigger('sifWard', 36, 'Archivist Ward', 'ORPHELA PROCS: ARCHIVIST WARD (+16 HP · WARD)!');
    } else if (stars >= 4 && nearby16.length >= 1 && (timers.sifExegesis ?? 0) <= 0) {
      const toughest = [...nearby16].sort((a, b) => b.hp - a.hp)[0];
      applyDamageToEnemy(world, toughest, 30 + stars * 6, 'arcane', false, false, 0.6, 0, 0, events, 1.0);
      trigger('sifExegesis', 38, 'Divine Exegesis', `ORPHELA PROCS: DIVINE EXEGESIS ON ${toughest.name.toUpperCase()}!`);
    }
  } else if (p.godId === 'makhleb') {
    const target = nearby16[0];
    if (stars >= 1 && target && p.hp > 24 && (timers.makhlebBlast ?? 0) <= 0) {
      p.hp = Math.max(1, p.hp - 4);
      const dx = target.x - p.x;
      const dy = target.y + target.height * 0.5 - (p.y + PLAYER_EYE_HEIGHT);
      const dz = target.z - p.z;
      spawnProjectile(
        world, true, 'fireball', p.x, p.y + PLAYER_EYE_HEIGHT - 0.15, p.z,
        dx, dy, dz, 24, 18 + stars * 3, 2.2, undefined, undefined, events,
      );
      trigger('makhlebBlast', 34, 'Hellfire Bolt', 'HUMWAWA PROCS: HELLFIRE BOLT (-4 HP)!');
    } else if (stars >= 2 && nearby9.length >= 1 && p.hp > 26 && (timers.makhlebBloodTithe ?? 0) <= 0 && !hasStatus(p, 'might')) {
      p.hp = Math.max(1, p.hp - 4);
      applyStatus(p, 'might', 6.0);
      recomputePlayerStats(p);
      trigger('makhlebBloodTithe', 46, 'Fever Surge', 'HUMWAWA PROCS: FEVER SURGE (MIGHT · -4 HP)!');
    } else if (stars >= 4 && nearby16.length >= 2 && p.hp > 32 && world.allies.length < 2 && (timers.makhlebDestruction ?? 0) <= 0) {
      p.hp = Math.max(1, p.hp - 6);
      spawnSummonedAlly(world, 'lesserDemon', p.x + 1.8, p.z - 1.4, 18, events);
      trigger('makhlebDestruction', 52, 'Lesser Fiend', 'HUMWAWA PROCS: CINDER FIEND SUMMONED (-6 HP)!');
    } else if (stars >= 5 && hpRatio <= 0.42 && (timers.makhlebCataclysm ?? 0) <= 0) {
      let drained = 8 + stars * 2;
      for (const e of nearby9) {
        applyDamageToEnemy(world, e, 18 + stars * 3, 'fire', false, false, 0.45, 0, 0, events, 0.35);
        drained += 4;
      }
      p.hp = Math.min(p.maxHp, p.hp + Math.min(28, drained));
      trigger('makhlebCataclysm', 60, 'Blood Cataclysm', `HUMWAWA PROCS: BLOOD CATACLYSM (+${Math.min(28, drained)} HP)!`);
    }
  } else if (p.godId === 'kikubaaqudgha') {
    if (stars >= 1 && nearby16.length >= 1 && world.allies.length < 3 && (timers.kikuCorpses ?? 0) <= 0) {
      spawnSummonedAlly(world, 'skeletalReaver', p.x + 1.5, p.z + 1.4, 26, events);
      trigger('kikuCorpses', 32, 'Receive Corpses', 'MORVATH PROCS: SKELETAL REAVER RAISED!');
    } else if (stars >= 2 && nearby16.length >= 1 && (timers.kikuPain ?? 0) <= 0) {
      const targets = nearby16.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) <= 11.5).slice(0, 3);
      if (targets.length > 0) {
        for (const e of targets) {
          applyDamageToEnemy(world, e, 22 + stars * 5, 'shadow', false, false, 0.35, 0, 0, events, 0.6);
          e.slowTimer = Math.max(e.slowTimer, 5.0);
        }
        trigger('kikuPain', 30, 'Unearthly Pain', `MORVATH PROCS: UNEARTHLY PAIN (${targets.length} FOES WITHERED)!`);
      }
    } else if (stars >= 4 && hpRatio <= 0.55 && (timers.kikuWard ?? 0) <= 0) {
      p.hp = Math.min(p.maxHp, p.hp + 24);
      applyStatus(p, 'resistance', 9.0);
      recomputePlayerStats(p);
      trigger('kikuWard', 42, 'Grave Ward', 'MORVATH PROCS: GRAVE WARD (+24 HP · +MR)!');
    } else if (stars >= 5 && nearby16.length >= 2 && (timers.kikuTorment ?? 0) <= 0) {
      if (world.allies.length < 3) {
        spawnSummonedAlly(world, 'ashWraith', p.x - 1.5, p.z - 1.5, 24, events);
      }
      let hit = 0;
      for (const e of nearby16) {
        if (Math.hypot(e.x - p.x, e.z - p.z) <= 11.5 && !e.isBoss && !e.isGiga) {
          const cut = Math.max(8, Math.round(e.hp * 0.22));
          applyDamageToEnemy(world, e, cut, 'shadow', false, false, 0.4, 0, 0, events, 1.0);
          hit++;
        }
      }
      trigger('kikuTorment', 54, 'Torment Choir', `MORVATH PROCS: TORMENT CHOIR & ASH WRAITH (${hit} TORMENTED)!`);
    }
  } else if (p.godId === 'hepliaklqana') {
    const ancestor = world.allies.find((a) => a.kind === 'ancestorKnight');
    if (stars >= 1 && !ancestor && (timers.hepRecall ?? 0) <= 0) {
      spawnSummonedAlly(world, 'ancestorKnight', p.x + 1.4, p.z - 1.4, 90, events);
      trigger('hepRecall', 18, 'Recall Ancestor', 'SOLVANE PROCS: ANCESTOR SENTINEL MANIFESTED!');
    } else if (stars >= 2 && ancestor && nearby16.length >= 1 && (timers.hepIdealise ?? 0) <= 0) {
      ancestor.hp = Math.min(ancestor.maxHp, ancestor.hp + Math.round(ancestor.maxHp * 0.5));
      ancestor.life = Math.max(ancestor.life, 60);
      ancestor.lifeTimer = Math.max(ancestor.lifeTimer, 60);
      p.hp = Math.min(p.maxHp, p.hp + 14);
      applyStatus(p, 'steadyNerves', 9.0);
      recomputePlayerStats(p);
      trigger('hepIdealise', 32, 'Idealise', 'SOLVANE PROCS: IDEALISE (ANCESTOR EMPOWERED · +14 HP)!');
    } else if (stars >= 4 && hpRatio <= 0.55 && (timers.hepTransference ?? 0) <= 0) {
      for (const e of nearby9) {
        if (!e.isGiga) {
          e.confuseTimer = Math.max(e.confuseTimer, 6.0);
          e.aiState = 'confused';
        }
      }
      p.hp = Math.min(p.maxHp, p.hp + 20);
      trigger('hepTransference', 40, 'Transference', 'SOLVANE PROCS: TRANSFERENCE (+20 HP · FOES CONFUSED)!');
    } else if (stars >= 5 && nearby16.length >= 1 && (timers.hepSmite ?? 0) <= 0) {
      const target = nearby16[0];
      applyDamageToEnemy(world, target, 40 + stars * 7, 'arcane', false, false, 0.95, 0, 0, events, 0.7);
      trigger('hepSmite', 42, 'Ancestral Smite', `SOLVANE PROCS: ANCESTRAL SMITE ON ${target.name.toUpperCase()}!`);
    }
  } else if (p.godId === 'dithmenos') {
    if (stars >= 1 && nearby16.length >= 1 && (timers.dithMimic ?? 0) <= 0) {
      const target = nearby16[0];
      applyDamageToEnemy(world, target, 24 + stars * 5, 'shadow', false, false, 0.4, 0, 0, events, 0.5);
      trigger('dithMimic', 22, 'Shadow Echo', 'NYXALIS PROCS: SHADOW ECHO LASH!');
    } else if (stars >= 2 && nearby16.length >= 1 && (timers.dithVeil ?? 0) <= 0 && !hasStatus(p, 'repelMissiles')) {
      applyStatus(p, 'repelMissiles', 9.0);
      applyStatus(p, 'steadyNerves', 9.0);
      recomputePlayerStats(p);
      trigger('dithVeil', 34, 'Umbral Veil', 'NYXALIS PROCS: UMBRAL VEIL (REPEL · +MR)!');
    } else if (stars >= 4 && nearby9.length >= 2 && (timers.dithSlip ?? 0) <= 0) {
      let slipped = 0;
      for (const e of nearby9) {
        if (e.isGiga) continue;
        e.confuseTimer = Math.max(e.confuseTimer, 5.5);
        e.aiState = 'confused';
        slipped++;
      }
      if (slipped > 0) {
        trigger('dithSlip', 40, 'Shadow Slip', `NYXALIS PROCS: SHADOW SLIP (${slipped} FOES BLINDED)!`);
      }
    } else if (stars >= 5 && hpRatio <= 0.45 && (timers.dithEclipse ?? 0) <= 0) {
      p.hp = Math.min(p.maxHp, p.hp + 22);
      applyStatus(p, 'haste', 7.5);
      applyStatus(p, 'resistance', 8.5);
      recomputePlayerStats(p);
      for (const e of nearby9) {
        applyDamageToEnemy(world, e, 24 + stars * 4, 'shadow', false, false, 0.5, 0, 0, events, 0.5);
      }
      trigger('dithEclipse', 54, 'Eclipse Form', 'NYXALIS PROCS: ECLIPSE FORM (+22 HP · HASTE · SHADOW BLAST)!');
    }
  } else if (p.godId === 'qazlal') {
    // Passive swirling Storm Clouds zap nearby foes every 3.5s!
    if (nearby7.length >= 1 && (timers.qazStormCloud ?? 0) <= 0) {
      timers.qazStormCloud = 3.5;
      const target = nearby7[0];
      const elem: WeaponElement = Math.floor(world.stats.elapsedTime) % 2 === 0 ? 'shock' : 'fire';
      applyDamageToEnemy(world, target, 10 + stars * 3, elem, false, false, 0.18, 0, 0, events, 0.35);
    }
    if (stars >= 1 && nearby16.length >= 1 && (timers.qazUpheaval ?? 0) <= 0) {
      const target = nearby16[0];
      for (const e of nearby16) {
        if (Math.hypot(e.x - target.x, e.z - target.z) <= 3.8) {
          applyDamageToEnemy(world, e, 28 + stars * 5, 'shock', false, false, 0.55, 0, 0, events, 0.45);
        }
      }
      trigger('qazUpheaval', 22, 'Upheaval', `VORTHEX PROCS: UPHEAVAL ON ${target.name.toUpperCase()}!`);
    } else if (stars >= 2 && nearby9.length >= 1 && (timers.qazAegis ?? 0) <= 0 && !hasStatus(p, 'icyArmour')) {
      applyStatus(p, 'icyArmour', 9.0);
      applyStatus(p, 'repelMissiles', 9.0);
      recomputePlayerStats(p);
      trigger('qazAegis', 36, 'Elemental Aegis', 'VORTHEX PROCS: ELEMENTAL AEGIS (+AC · REPEL)!');
    } else if (stars >= 4 && nearby9.length >= 2 && (timers.qazGale ?? 0) <= 0) {
      for (const e of nearby9) {
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        const d = Math.hypot(dx, dz) || 1;
        applyDamageToEnemy(world, e, 20 + stars * 4, 'frost', false, false, 0.45, (dx / d) * 7, (dz / d) * 7, events, 0.3);
        e.slowTimer = Math.max(e.slowTimer, 6.0);
      }
      trigger('qazGale', 42, 'Gale Force', `VORTHEX PROCS: GALE FORCE (${nearby9.length} FOES FROZEN)!`);
    } else if (stars >= 5 && nearby16.length >= 3 && (timers.qazDisaster ?? 0) <= 0) {
      const targets = nearby16.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) <= 11.5);
      for (const e of targets) {
        applyDamageToEnemy(world, e, 34 + stars * 6, 'shock', false, false, 0.65, 0, 0, events, 0.5);
      }
      trigger('qazDisaster', 56, 'Disaster Area', `VORTHEX PROCS: DISASTER AREA (${targets.length} FOES SMITTEN)!`);
    }
  } else if (p.godId === 'elyvilon') {
    const hasAffliction = p.statuses.some((s) => !s.positive && s.timer > 0);
    if (stars >= 5 && hpRatio <= 0.28 && (timers.elyvilonSanctuary ?? 0) <= 0) {
      p.hp = Math.min(p.maxHp, p.hp + 34);
      applyStatus(p, 'resistance', 9.0);
      recomputePlayerStats(p);
      for (const e of nearby16) {
        if (!e.isBoss && !e.isGiga) e.slowTimer = Math.max(e.slowTimer, 5.0);
      }
      trigger('elyvilonSanctuary', 64, 'Divine Sanctuary', 'SAELIS PROCS: DIVINE SANCTUARY (+34 HP · WARD)!');
    } else if (stars >= 2 && hasAffliction && (timers.elyvilonPurify ?? 0) <= 0) {
      p.statuses = p.statuses.filter((s) => s.positive);
      applyStatus(p, 'antidoteWard', 10.0);
      recomputePlayerStats(p);
      trigger('elyvilonPurify', 34, 'Carbolic Purify', 'SAELIS PROCS: ALL AFFLICTIONS CLEANSED!');
    } else if (stars >= 1 && hpRatio <= 0.48 && (timers.elyvilonMercy ?? 0) <= 0) {
      const heal = 14 + stars * 4;
      p.hp = Math.min(p.maxHp, p.hp + heal);
      trigger('elyvilonMercy', 36, 'Lesser Mercy', `SAELIS PROCS: MERCY HEAL (+${heal} HP)!`);
    } else if (stars >= 4 && nearby9.length >= 2 && (timers.elyvilonPacify ?? 0) <= 0) {
      let calmed = 0;
      for (const e of nearby9) {
        if (e.isGiga || e.isBoss) continue;
        e.fearTimer = Math.max(e.fearTimer, 6.5);
        e.aiState = 'fleeing';
        calmed++;
      }
      if (calmed > 0) {
        trigger('elyvilonPacify', 42, 'Hush of Mercy', `SAELIS PROCS: ${calmed} FOES PACIFIED!`);
      }
    }
  } else if (p.godId === 'gozag') {
    if (stars >= 1 && nearby9.length >= 2 && world.gold >= 15 && (timers.gozagBribe ?? 0) <= 0) {
      world.gold -= 15;
      let dazzled = 0;
      for (const e of nearby9) {
        if (e.isGiga) continue;
        e.confuseTimer = Math.max(e.confuseTimer, 5.5);
        e.aiState = 'confused';
        dazzled++;
      }
      if (dazzled > 0) {
        trigger('gozagBribe', 34, 'Golden Dazzle', `KALLIX PROCS: GOLDEN DAZZLE (-15G · ${dazzled} CONFUSED)!`);
      }
    } else if (stars >= 2 && hpRatio <= 0.48 && world.gold >= 25 && (timers.gozagPotion ?? 0) <= 0) {
      world.gold -= 25;
      p.statuses = p.statuses.filter((s) => s.positive);
      p.hp = Math.min(p.maxHp, p.hp + 28);
      applyStatus(p, 'haste', 7.5);
      recomputePlayerStats(p);
      trigger('gozagPotion', 42, 'Potion Petition', 'KALLIX PROCS: POTION PETITION (-25G · +28 HP · HASTE)!');
    } else if (stars >= 4 && nearby16.length >= 2 && world.allies.length < 2 && world.gold >= 40 && (timers.gozagLedger ?? 0) <= 0) {
      world.gold -= 40;
      spawnSummonedAlly(world, 'gildedMerc', p.x + 1.6, p.z + 1.5, 24, events);
      trigger('gozagLedger', 50, 'Bribe Mercenary', 'KALLIX PROCS: GILDED MERCENARY HIRED (-40G)!');
    } else if (stars >= 5 && nearby16.length >= 3 && world.gold >= 55 && (timers.gozagBuyout ?? 0) <= 0) {
      world.gold -= 55;
      let hit = 0;
      for (const e of nearby16) {
        if (Math.hypot(e.x - p.x, e.z - p.z) <= 11.5) {
          e.vulnerableTimer = Math.max(e.vulnerableTimer, 7.0);
          e.confuseTimer = Math.max(e.confuseTimer, 4.0);
          hit++;
        }
      }
      applyStatus(p, 'might', 8.0);
      applyStatus(p, 'resistance', 8.0);
      recomputePlayerStats(p);
      trigger('gozagBuyout', 56, 'Hostile Buyout', `KALLIX PROCS: HOSTILE BUYOUT (-55G · ${hit} FOES WEAKENED)!`);
    }
  } else if (p.godId === 'shiningOne') {
    if (stars >= 1 && nearby16.length >= 1 && (timers.tsoHalo ?? 0) <= 0) {
      const target = nearby16[0];
      applyDamageToEnemy(world, target, 28 + stars * 6, 'fire', false, false, 0.55, 0, 0, events, 0.75);
      target.vulnerableTimer = Math.max(target.vulnerableTimer, 6.0);
      trigger('tsoHalo', 24, 'Divine Flame', `THE SHINING ONE PROCS: CLEANSING FLAME ON ${target.name.toUpperCase()}!`);
    } else if (stars >= 2 && hpRatio <= 0.6 && (timers.tsoShield ?? 0) <= 0) {
      applyStatus(p, 'resistance', 10.0);
      p.hp = Math.min(p.maxHp, p.hp + 20);
      recomputePlayerStats(p);
      trigger('tsoShield', 36, 'Divine Shield', 'THE SHINING ONE PROCS: DIVINE SHIELD (+20 HP · WARD)!');
    } else if (stars >= 4 && nearby16.length >= 2 && world.allies.length < 2 && (timers.tsoAngel ?? 0) <= 0) {
      spawnSummonedAlly(world, 'spectralKnight', p.x + 1.5, p.z - 1.5, 28, events);
      trigger('tsoAngel', 48, 'Summon Divine Warrior', 'THE SHINING ONE PROCS: DIVINE WARRIOR SUMMONED!');
    } else if (stars >= 5 && nearby9.length >= 2 && (timers.tsoNova ?? 0) <= 0) {
      for (const e of nearby9) {
        applyDamageToEnemy(world, e, 36 + stars * 7, 'fire', false, false, 0.6, 0, 0, events, 0.8);
      }
      trigger('tsoNova', 50, 'Solar Cleansing', `THE SHINING ONE PROCS: SOLAR CLEANSING (${nearby9.length} FOES PURGED)!`);
    }
  } else if (p.godId === 'zin') {
    const hasAffliction = p.statuses.some((s) => !s.positive && s.timer > 0);
    if (stars >= 1 && (hasAffliction || hpRatio <= 0.65) && (timers.zinRecite ?? 0) <= 0) {
      p.statuses = p.statuses.filter((s) => s.positive);
      removeBadMutation(p);
      for (const e of nearby9) {
        if (!e.isGiga) {
          e.confuseTimer = Math.max(e.confuseTimer, 4.5);
          e.silenceTimer = Math.max(e.silenceTimer, 6.0);
        }
      }
      recomputePlayerStats(p);
      trigger('zinRecite', 30, 'Recite Axiom', 'ZIN PROCS: RECITE AXIOM (CLEANSED · FOES CONFUSED/SILENCED)!');
    } else if (stars >= 2 && nearby9.length >= 1 && (timers.zinVitalise ?? 0) <= 0) {
      applyStatus(p, 'might', 8.0);
      applyStatus(p, 'brilliance', 8.0);
      applyStatus(p, 'resistance', 8.0);
      recomputePlayerStats(p);
      trigger('zinVitalise', 40, 'Vitalisation', 'ZIN PROCS: VITALISATION (+STR · +INT · +MR)!');
    } else if (stars >= 4 && nearby9.length >= 2 && (timers.zinImprison ?? 0) <= 0) {
      const target = nearby9[0];
      if (!target.isBoss && !target.isGiga) {
        target.petrifyTimer = Math.max(target.petrifyTimer, 6.0);
        target.aiState = 'petrified';
      }
      trigger('zinImprison', 44, 'Imprison', `ZIN PROCS: SILVER PRISON ON ${target.name.toUpperCase()}!`);
    } else if (stars >= 5 && hpRatio <= 0.35 && (timers.zinSanctuary ?? 0) <= 0) {
      p.hp = Math.min(p.maxHp, p.hp + 40);
      applyStatus(p, 'resistance', 12.0);
      recomputePlayerStats(p);
      for (const e of nearby16) {
        if (!e.isGiga) {
          e.fearTimer = Math.max(e.fearTimer, 7.0);
          e.aiState = 'fleeing';
        }
      }
      trigger('zinSanctuary', 62, 'Sanctuary of Law', 'ZIN PROCS: SANCTUARY OF LAW (+40 HP · FOES REPELLED)!');
    }
  } else if (p.godId === 'ru') {
    if (stars >= 1 && hpRatio <= 0.55 && (timers.ruDrawOut ?? 0) <= 0) {
      p.hp = Math.min(p.maxHp, p.hp + 26 + stars * 4);
      p.statuses = p.statuses.filter((s) => s.positive);
      recomputePlayerStats(p);
      trigger('ruDrawOut', 34, 'Draw Out Power', 'RU PROCS: DRAW OUT POWER (HEALED & PURIFIED)!');
    } else if (stars >= 3 && nearby9.length >= 2 && (timers.ruPowerLeap ?? 0) <= 0) {
      for (const e of nearby9) {
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        const d = Math.hypot(dx, dz) || 1;
        applyDamageToEnemy(world, e, 30 + stars * 5, 'iron', false, false, 0.85, (dx / d) * 8, (dz / d) * 8, events, 0.5);
      }
      trigger('ruPowerLeap', 40, 'Power Leap', `RU PROCS: POWER LEAP SHOCKWAVE (${nearby9.length} FOES CRUSHED)!`);
    } else if (stars >= 5 && nearby16.length >= 3 && (timers.ruApocalypse ?? 0) <= 0) {
      for (const e of nearby16) {
        applyDamageToEnemy(world, e, 48 + stars * 8, 'arcane', false, false, 0.9, 0, 0, events, 0.9);
        if (!e.isGiga) e.vulnerableTimer = Math.max(e.vulnerableTimer, 8.0);
      }
      world.cameraTrauma = 0.85;
      trigger('ruApocalypse', 60, 'Apocalypse', `RU PROCS: APOCALYPSE (${nearby16.length} FOES SHATTERED)!`);
    }
  } else if (p.godId === 'ashenzari') {
    if (stars >= 1 && nearby16.length >= 1 && (timers.ashForesight ?? 0) <= 0) {
      for (const e of nearby16) {
        e.seenByPlayer = true;
        e.vulnerableTimer = Math.max(e.vulnerableTimer, 5.5);
      }
      applyStatus(p, 'enlightenment', 9.0);
      recomputePlayerStats(p);
      trigger('ashForesight', 34, 'Astral Foresight', 'ASHENZARI PROCS: ASTRAL FORESIGHT (FOES EXPOSED · +ENLIGHTENMENT)!');
    } else if (stars >= 4 && nearby9.length >= 2 && (timers.ashChains ?? 0) <= 0) {
      for (const e of nearby9) {
        e.slowTimer = Math.max(e.slowTimer, 7.0);
        applyDamageToEnemy(world, e, 24 + stars * 5, 'arcane', false, false, 0.5, 0, 0, events, 0.65);
      }
      trigger('ashChains', 42, 'Curse-Bound Shackles', `ASHENZARI PROCS: CURSE SHACKLES (${nearby9.length} FOES BOUND)!`);
    }
  } else if (p.godId === 'xom') {
    if (nearby16.length >= 1 && (timers.xomWhim ?? 0) <= 0) {
      const roll = Math.floor(world.stats.elapsedTime * 13 + p.hp * 7) % 5;
      if (roll === 0) {
        applyStatus(p, 'haste', 9.0);
        applyStatus(p, 'might', 9.0);
        recomputePlayerStats(p);
        trigger('xomWhim', 28, 'Xom’s Delight', 'XOM LAUGHS: HASTE & MIGHT BESTOWED!');
      } else if (roll === 1) {
        for (const e of nearby9) {
          if (!e.isGiga) {
            e.confuseTimer = Math.max(e.confuseTimer, 7.0);
            e.aiState = 'confused';
          }
        }
        trigger('xomWhim', 28, 'Chaotic Jape', 'XOM CACKLES: NEARBY MONSTERS CONFUSED!');
      } else if (roll === 2) {
        const mutRes = grantRandomMutation(p, world.stats.elapsedTime * 101 + p.hp, true);
        if (mutRes && !mutRes.blockedByZin) recomputePlayerStats(p);
        trigger('xomWhim', 42, 'Whimsical Mutation', mutRes ? `JESTRAV MUTATES YOU: ${mutRes.name.toUpperCase()}!` : 'JESTRAV GIGGLES WITH CHAOS!');
      } else if (roll === 3 && world.allies.length < 3) {
        spawnSummonedAlly(world, 'lesserDemon', p.x + 1.5, p.z + 1.5, 22, events);
        trigger('xomWhim', 32, 'Chaos Toy', 'JESTRAV PROCS: SUMMONED CHAOS FIEND!');
      } else {
        for (const e of nearby16.slice(0, 3)) {
          applyDamageToEnemy(world, e, 34 + stars * 5, 'shock', false, false, 0.6, 0, 0, events, 0.6);
        }
        trigger('xomWhim', 30, 'Bazaar Lightning', 'JESTRAV PROCS: CHAOTIC LIGHTNING ARCS!');
      }
    }
  } else if (p.godId === 'jiyva') {
    if (stars >= 1 && nearby9.length >= 1 && (timers.jiyvaAcid ?? 0) <= 0) {
      for (const e of nearby9) {
        e.ac = Math.max(0, e.ac - 4);
        applyDamageToEnemy(world, e, 22 + stars * 4, 'venom', false, false, 0.35, 0, 0, events, 0.6);
      }
      trigger('jiyvaAcid', 26, 'Acidic Jelly', `GLORRATH PROCS: ACIDIC CORROSION (-4 AC ON ${nearby9.length} FOES)!`);
    } else if (stars >= 3 && hpRatio <= 0.52 && (timers.jiyvaSlimify ?? 0) <= 0) {
      p.hp = Math.min(p.maxHp, p.hp + 22);
      const mutRes = grantRandomMutation(p, world.stats.elapsedTime * 59 + p.hp, true);
      if (mutRes && !mutRes.blockedByZin) recomputePlayerStats(p);
      trigger('jiyvaSlimify', 44, 'Royal Jelly Boon', 'GLORRATH PROCS: ROYAL JELLY HEAL (+22 HP)!');
    }
  } else if (p.godId === 'cheibriados') {
    if (stars >= 1 && nearby9.length >= 2 && (timers.cheiBendTime ?? 0) <= 0) {
      for (const e of nearby9) {
        e.slowTimer = Math.max(e.slowTimer, 9.0);
      }
      trigger('cheiBendTime', 28, 'Bend Time', `MORDREN PROCS: BEND TIME (${nearby9.length} FOES SLOWED)!`);
    } else if (stars >= 3 && nearby9.length >= 2 && (timers.cheiSlouch ?? 0) <= 0) {
      for (const e of nearby9) {
        applyDamageToEnemy(world, e, 36 + stars * 7, 'arcane', false, false, 0.8, 0, 0, events, 0.85);
      }
      trigger('cheiSlouch', 38, 'Slouch', `MORDREN PROCS: SLOUCH (${nearby9.length} FAST FOES CRUSHED)!`);
    } else if (stars >= 5 && hpRatio <= 0.48 && (timers.cheiStepTime ?? 0) <= 0) {
      p.hp = Math.min(p.maxHp, p.hp + 34);
      applyStatus(p, 'resistance', 10.0);
      recomputePlayerStats(p);
      for (const e of nearby16) e.slowTimer = Math.max(e.slowTimer, 8.0);
      trigger('cheiStepTime', 54, 'Step From Time', 'MORDREN PROCS: STEP FROM TIME (+34 HP · ALL FOES SLOWED)!');
    }
  } else if (p.godId === 'uskayaw') {
    if (stars >= 1 && nearby9.length >= 2 && (timers.uskStomp ?? 0) <= 0) {
      for (const e of nearby9) {
        applyDamageToEnemy(world, e, 24 + stars * 5, 'iron', false, false, 0.75, 0, 0, events, 0.45);
        if (!e.isGiga) {
          e.confuseTimer = Math.max(e.confuseTimer, 4.0);
          e.aiState = 'confused';
        }
      }
      trigger('uskStomp', 26, 'Stomp', `KADENZA PROCS: STOMP (${nearby9.length} FOES DAZED)!`);
    } else if (stars >= 3 && nearby9.length >= 2 && (timers.uskPainBond ?? 0) <= 0) {
      for (const e of nearby9) {
        e.vulnerableTimer = Math.max(e.vulnerableTimer, 8.0);
      }
      applyStatus(p, 'haste', 7.0);
      recomputePlayerStats(p);
      trigger('uskPainBond', 38, 'Line Pass & Pain Bond', 'KADENZA PROCS: PAIN BOND (HASTE · FOES VULNERABLE)!');
    } else if (stars >= 5 && nearby9.length >= 1 && (timers.uskGrandFinale ?? 0) <= 0) {
      const target = nearby9[0];
      applyDamageToEnemy(world, target, 65 + stars * 10, 'arcane', false, true, 1.0, 0, 0, events, 0.95);
      trigger('uskGrandFinale', 48, 'Grand Finale', `KADENZA PROCS: GRAND FINALE ON ${target.name.toUpperCase()}!`);
    }
  } else if (p.godId === 'fedhas') {
    if (stars >= 1 && nearby16.length >= 1 && world.allies.length < 3 && (timers.fedhasBriar ?? 0) <= 0) {
      spawnSummonedAlly(world, 'ironGolem', p.x + 1.4, p.z + 1.4, 24, events);
      trigger('fedhasBriar', 30, 'Wall of Briars', 'MYCELOR PROCS: BRIAR GUARDIAN SPROUTED!');
    } else if (stars >= 3 && nearby9.length >= 2 && (timers.fedhasSpores ?? 0) <= 0) {
      for (const e of nearby9) {
        e.poisonTimer = Math.max(e.poisonTimer, 8.0);
        if (!e.isGiga) {
          e.confuseTimer = Math.max(e.confuseTimer, 4.5);
          e.aiState = 'confused';
        }
        applyDamageToEnemy(world, e, 24 + stars * 4, 'venom', false, false, 0.4, 0, 0, events, 0.5);
      }
      trigger('fedhasSpores', 36, 'Ballistomycete Spores', `MYCELOR PROCS: SPORE CLOUD (${nearby9.length} FOES POISONED)!`);
    } else if (stars >= 5 && nearby16.length >= 2 && (timers.fedhasOvergrow ?? 0) <= 0) {
      p.hp = Math.min(p.maxHp, p.hp + 26);
      for (const e of nearby16) e.slowTimer = Math.max(e.slowTimer, 7.0);
      trigger('fedhasOvergrow', 48, 'Overgrow', 'MYCELOR PROCS: OVERGROW (+26 HP · FOES ENTANGLED)!');
    }
  } else if (p.godId === 'lugonu') {
    if (stars >= 1 && nearby9.length >= 1 && (timers.lugonuBend ?? 0) <= 0) {
      for (const e of nearby9) {
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        const d = Math.hypot(dx, dz) || 1;
        applyDamageToEnemy(world, e, 26 + stars * 5, 'arcane', false, false, 0.65, (dx / d) * 9.5, (dz / d) * 9.5, events, 0.7);
      }
      trigger('lugonuBend', 26, 'Bend Space', `ULVARIS PROCS: BEND SPACE (${nearby9.length} FOES WARPED)!`);
    } else if (stars >= 3 && nearby9.length >= 1 && (timers.lugonuBanish ?? 0) <= 0) {
      const target = nearby9[0];
      applyDamageToEnemy(world, target, 46 + stars * 8, 'shadow', false, false, 0.9, 0, 0, events, 0.85);
      trigger('lugonuBanish', 38, 'Banish Rift', `ULVARIS PROCS: ABYSSAL RIFT TEARS ${target.name.toUpperCase()}!`);
    } else if (stars >= 5 && nearby16.length >= 2 && world.allies.length < 2 && (timers.lugonuCorrupt ?? 0) <= 0) {
      spawnSummonedAlly(world, 'ashWraith', p.x - 1.5, p.z + 1.5, 28, events);
      for (const e of nearby16) e.vulnerableTimer = Math.max(e.vulnerableTimer, 7.0);
      trigger('lugonuCorrupt', 50, 'Corrupt Reality', 'ULVARIS PROCS: CORRUPT REALITY (ABYSSAL ALLY · FOES VULNERABLE)!');
    }
  }
}

/**
 * Abandonment Wrath: forsaking any of the 12 gods triggers periodic divine retribution inside dungeons
 * until the player works off their penance by slaying enemies.
 */
function processGodWrath(world: SimWorld, dt: number, events: SimEvent[]): void {
  const p = world.player;
  if (p.penanceGodId === 'none' || p.penanceRemaining <= 0 || world.locationMode !== 'dungeon' || p.hp <= 0) {
    return;
  }
  p.godWrathTimer -= dt;
  if (p.godWrathTimer > 0) return;

  p.godWrathTimer = 14.5 + ((Math.floor(world.stats.elapsedTime * 13) % 7));
  const angryGod = p.penanceGodId;
  const spec = GODS[angryGod];
  const godName = spec?.name ?? 'AN ANGRY GOD';

  if (angryGod === 'okawaru' || angryGod === 'trog' || angryGod === 'wuJian') {
    const tile = pickShirenSpawnTile(world.dungeon, p.x, p.z, Math.floor(world.stats.elapsedTime * 100), 6, 15);
    if (tile) {
      const enforcer = createEnemyFromSpec(
        world.nextEnemyId++,
        angryGod === 'trog' ? 'ogre' : angryGod === 'wuJian' ? 'spriggan' : 'deathKnight',
        tile.x,
        tile.y,
        tile.z,
        Math.atan2(p.x - tile.x, p.z - tile.z),
        Math.max(1, world.dungeon.depth),
      );
      enforcer.aiState = 'pursue';
      enforcer.seenByPlayer = true;
      world.enemies.push(enforcer);
    }
    p.statuses = p.statuses.filter((s) => !s.positive);
    recomputePlayerStats(p);
    world.feedText = `${godName}'S WRATH: BUFF STRIPPED & HUNTER SENT!`;
  } else if (angryGod === 'vehumet' || angryGod === 'sifMuna') {
    applyStatus(p, 'silence', 8.0);
    hurtPlayer(world, 22 + world.dungeon.depth * 5, true, 'vulnerable', 8.0, 95, events);
    world.feedText = `${godName}'S WRATH: ARCANE SMITE & SILENCE!`;
  } else if (angryGod === 'makhleb' || angryGod === 'qazlal') {
    hurtPlayer(
      world,
      20 + world.dungeon.depth * 5,
      true,
      angryGod === 'qazlal' ? undefined : 'burn',
      angryGod === 'qazlal' ? undefined : 7.0,
      95,
      events,
      undefined,
      angryGod === 'qazlal' ? 'elec' : 'fire',
    );
    world.feedText = `${godName}'S WRATH: ${angryGod === 'qazlal' ? 'TEMPEST LIGHTNING STRIKES YOU!' : 'HELLFIRE SEARS YOUR FLESH!'}`;
  } else if (angryGod === 'kikubaaqudgha' || angryGod === 'dithmenos' || angryGod === 'hepliaklqana') {
    hurtPlayer(world, 18 + world.dungeon.depth * 4, true, 'slow', 8.0, 95, events);
    applyStatus(p, 'vulnerable', 7.5);
    recomputePlayerStats(p);
    world.feedText = `${godName}'S WRATH: PHANTOM CURSE WEAKENS & SLOWS YOU!`;
  } else if (angryGod === 'elyvilon') {
    applyStatus(p, 'slow', 9.0);
    applyStatus(p, 'vulnerable', 9.0);
    recomputePlayerStats(p);
    world.feedText = `${godName}'S WRATH: HEAVY GUILT SLOWS & WEAKENS YOU!`;
  } else if (angryGod === 'gozag') {
    const tax = Math.min(world.gold, 45);
    world.gold -= tax;
    applyStatus(p, 'confuse', 6.5);
    world.feedText = `${godName}'S WRATH: SEIZED ${tax}G & CURSED YOUR MIND!`;
  }
  world.feedTimer = 4.0;
  world.cameraTrauma = clamp(world.cameraTrauma + 0.55, 0, 1);
  p.penanceRemaining = Math.max(0, p.penanceRemaining - 18);
  events.push({ type: 'godWrath', godId: angryGod, summary: `${godName} struck in wrath` });
  if (p.penanceRemaining <= 0) {
    p.penanceGodId = 'none';
    world.whisperText = `${godName}'S WRATH HAS FINALLY SUBSIDED.`;
    world.whisperTimer = 4.5;
  }
}

export function invokeGodAbility(
  world: SimWorld,
  _abilityId: GodAbilityId,
  _events: SimEvent[] = [],
): boolean {
  world.feedText = 'GOD ABILITIES TRIGGER AUTOMATICALLY IN COMBAT!';
  world.feedTimer = 2.4;
  return false;
}

function grantXp(world: SimWorld, xp: number, events: SimEvent[]): void {
  const s = world.player.stats;
  const rankProf = computeRankProfile(world.rank);
  const scaledXp =
    world.locationMode === 'dungeon' ? Math.max(1, Math.round(xp * rankProf.xpMult)) : xp;
  s.xp += scaledXp;
  s.totalXpEarned = (s.totalXpEarned ?? 0) + scaledXp;
  // Working off divine penance as you fight & grow
  if (world.player.penanceGodId !== 'none' && world.player.penanceRemaining > 0) {
    world.player.penanceRemaining = Math.max(0, world.player.penanceRemaining - Math.round(scaledXp * 0.28));
    if (world.player.penanceRemaining <= 0) {
      const prev = GODS[world.player.penanceGodId]?.name ?? 'THE GODS';
      world.player.penanceGodId = 'none';
      world.whisperText = `${prev}'S WRATH HAS SUBSIDED.`;
      world.whisperTimer = 4.2;
    }
  }
  // DCSS Specialization: distribute XP immediately across trained / focused skills!
  distributeSkillXp(world, scaledXp, events);
  let levelGuard = 0;
  while (Number.isFinite(s.xp) && s.nextXp > 0 && s.xp >= s.nextXp && levelGuard++ < 30) {
    s.xp -= s.nextXp;
    s.xl += 1;
    s.nextXp = Math.max(1, xpRequiredForNextLevel(s.xl));
    // DCSS stat level-up choice: every level awards a stat pick (+2 STR, +2 DEX, or +2 INT)!
    s.pendingStatPoints += 1;
    advanceRank(world, 1.0);

    recomputePlayerStats(world.player);
    world.player.hp = Math.min(world.player.maxHp, world.player.hp + 16);
    world.feedText = `★ LEVEL ${s.xl}! ASSIGN +STR / +DEX / +INT`;
    world.feedTimer = 4.4;
    events.push({ type: 'levelUp', xl: s.xl });
  }
}

const ELITE_RARE_DROPPERS = new Set<EnemyArchetype>([
  'ogre',
  'deathKnight',
  'iceFiend',
  'gargoyle',
  'deepElfPyro',
  'necromancer',
  'yaktaur',
  'magmaWarden',
  'swampHag',
  'redTransmigrant',
  'vaultTitan',
  'dreadCaptain',
  'obsidianLich',
  'ashSeraph',
  'plagueColossus',
  'abyssalExecutioner',
  'hollowSaint',
  'cultHierophant',
  'cinderDragon',
  'frostWyrm',
  'mireHydra',
  'abyssalHydra',
  'neunoxEye',
  'wretchedStar',
  'abyssalAbomination',
  'voidSovereign',
]);

const ENEMY_GEAR_DROPS: Record<EnemyArchetype, string[]> = {
  killerBee: ['quickDagger', 'plagueKris', 'bootsRunning', 'cloakEvasion', 'ringEvasion', 'potionHaste', 'tomeVenomBolt'],
  crimsonImp: ['flamingScimitar', 'alchemistBomb', 'cloakMr', 'ringSlaying', 'scrollBlink', 'tomeFireball', 'tomeMagicDart'],
  hobgoblin: ['shortSword', 'ironBroadsword', 'ironSpear', 'warAxe', 'buckler', 'leatherArmour', 'ironHelm', 'kettleHelm', 'salletHelm', 'throwingStone', 'arrowBundle'],
  centaur: ['shortbow', 'longbow', 'glovesArchery', 'kettleHelm', 'bootsRunning', 'leatherArmour', 'ringSlaying', 'arrowBundle'],
  yaktaur: ['arbalest', 'longbow', 'blastedGreatbow', 'glovesArchery', 'chainMail', 'hornedHelm', 'barbuteHelm', 'ringSlaying', 'boltBundle'],
  orcWizard: ['wizardHat', 'plagueMask', 'archmageRobe', 'staffOfDestruction', 'ringWizardry', 'tomeFireball', 'tomeBlink', 'tomeMagicDart', 'potionBrilliance'],
  deepElfPyro: ['archmageRobe', 'shroudOfAsh', 'staffOfDestruction', 'flamingScimitar', 'ringWizardry', 'tomeFireStorm', 'tomeChainLightning', 'scrollImmolation'],
  iceFiend: ['freezingBlade', 'cathedralZweihander', 'longbow', 'bootsJumping', 'tomeBoltOfCold', 'tomeFrostNova', 'tomeOzocubuArmour', 'wandIceblast'],
  floatingEye: ['crownOfWill', 'ironCageHelm', 'ringWillpower', 'cloakMr', 'wandMindburst', 'tomeConfuse', 'scrollSilence'],
  acidBlob: ['wandAcid', 'alchemistBomb', 'plagueMask', 'cloakEvasion', 'potionResistance', 'scrollEnchantArmour', 'ringWillpower'],
  orcPriest: ['shockMorningstar', 'ironFlail', 'kiteShield', 'crownOfWill', 'cloakMr', 'potionHealWounds', 'scrollFear'],
  necromancer: ['drainingEveningstar', 'boneVisor', 'archmageRobe', 'staffOfDestruction', 'ringWillpower', 'tomePetrify', 'scrollTorment', 'tomeHaste', 'tomeVulnerableHex'],
  skeleton: ['shortSword', 'ironSpear', 'ironBroadsword', 'buckler', 'kiteShield', 'ironGreaves', 'barbuteHelm', 'boneVisor'],
  spriggan: ['quickDagger', 'plagueKris', 'ashenKatana', 'bootsRunning', 'bootsJumping', 'cloakEvasion', 'ringEvasion', 'tomeBlink', 'tomeHaste'],
  ogre: ['spikedClub', 'warhammerOfAsh', 'venomBattleaxe', 'animalHide', 'gauntletsStrength', 'hornedHelm', 'ironJavelin', 'potionMight', 'potionBerserk'],
  gargoyle: ['shockMorningstar', 'ironFlail', 'chainMail', 'kiteShield', 'barbuteHelm', 'ironGreaves', 'tomeIronShot', 'scrollEnchantArmour'],
  deathKnight: ['stormExecutioner', 'cathedralHalberd', 'cathedralZweihander', 'drainingEveningstar', 'plateOfMight', 'cathedralFullPlate', 'towerShield', 'wingedGreathelm', 'ringSlaying', 'scrollEnchantWeapon'],
  magmaWarden: ['flamingScimitar', 'warhammerOfAsh', 'plateOfMight', 'hornedHelm', 'alchemistBomb', 'potionResistance', 'tomeFireStorm', 'scrollImmolation'],
  swampHag: ['plagueMask', 'crownOfWill', 'ringWillpower', 'mantleOfSorrow', 'tomeVulnerableHex', 'tomeSilenceHex', 'potionHealWounds'],
  redTransmigrant: ['ashenKatana', 'ironCageHelm', 'staffOfDestruction', 'ringWillpower', 'tomeSilenceHex', 'tomeVulnerableHex', 'scrollTorment', 'wandMindburst'],
  vaultTitan: [...RARE_DRAGON_DEMONIC_POOL],
  dreadCaptain: [...RARE_DRAGON_DEMONIC_POOL],
  obsidianLich: ['shroudOfAsh', 'ironCageHelm', 'ringOfTheDrowned', 'ashReaperScythe', 'tomeChainLightning', 'tomeFireStorm', ...RARE_DRAGON_DEMONIC_POOL],
  ashSeraph: ['wingedGreathelm', 'mantleOfSorrow', 'ashenAegis', 'cathedralHalberd', 'flambergeOfCinders', ...RARE_DRAGON_DEMONIC_POOL],
  plagueColossus: ['cathedralFullPlate', 'warhammerOfAsh', 'plagueMask', 'gauntletsOfTheAbbey', 'greavesOfAsh', ...RARE_DRAGON_DEMONIC_POOL],
  abyssalExecutioner: ['cathedralZweihander', 'ashenKatana', 'cathedralHalberd', 'boneVisor', 'flambergeOfCinders', 'ashReaperScythe', ...RARE_DRAGON_DEMONIC_POOL],
  hollowSaint: ['wingedGreathelm', 'shroudOfAsh', 'mantleOfSorrow', 'ringOfTheDrowned', 'ashReaperScythe', 'flambergeOfCinders', ...RARE_DRAGON_DEMONIC_POOL],
  gigaDread: [...RARE_DRAGON_DEMONIC_POOL],
  paleStrider: [...ABSURD_RELIC_POOL],
  bellColossus: [...ABSURD_RELIC_POOL],
  velvetLeviathan: [...ABSURD_RELIC_POOL],
  saltGlassSeraph: [...ABSURD_RELIC_POOL],
  glassMoth: ['cloakMr', 'ringWizardry', 'tomeConfuse', 'tomeBoltOfCold', 'wandIceblast', 'potionBrilliance'],
  ironVulture: ['wingedGreathelm', 'ironSpear', 'ashenKatana', 'bootsJumping', 'glovesArchery', 'arrowBundle'],
  calendarLocust: ['quickDagger', 'plagueKris', 'bootsRunning', 'tomeSlow', 'tomeVenomBolt', 'potionHaste'],
  cultAcolyte: ['plagueMask', 'cloakMr', 'scrollFear', 'scrollSilence', 'scrollBlink', 'tomeConfuse', 'tomeVulnerableHex', 'potionBrilliance'],
  cultHierophant: ['boneVisor', 'shroudOfAsh', 'ringWillpower', 'ringWizardry', 'scrollTorment', 'scrollImmolation', 'tomeSilenceHex', 'tomePetrify', 'wandMindburst'],
  cinderDragon: ['cinderwyrmJawblade', 'elderWyrmscalePlate', 'solarisCalendarGlaive', 'dragonfireBlade', ...RARE_DRAGON_DEMONIC_POOL],
  frostWyrm: ['elderWyrmscalePlate', 'astrolabeOfMinraud', 'clockworkSiegeArbalest', 'stormDragonShield', ...RARE_DRAGON_DEMONIC_POOL],
  mireHydra: ['lernaeanTrident', 'hydraHeartMantle', ...RARE_DRAGON_DEMONIC_POOL],
  abyssalHydra: ['sarxolithVoidReaver', 'hydraHeartMantle', 'astrolabeOfMinraud', 'solarisCalendarGlaive', ...ABSURD_RELIC_POOL],
  neunoxEye: ['crownOfMinraud', 'ringWillpower', 'mantleOfTheQuietSignal', 'ringOfTheBoardLedger', ...RARE_DRAGON_DEMONIC_POOL],
  wretchedStar: ['mantleOfTheQuietSignal', 'crownOfMinraud', 'astrolabeOfMinraud', 'tomeFireStorm', ...RARE_DRAGON_DEMONIC_POOL],
  abyssalAbomination: ['slotlessAegisPlate', 'elderWyrmscalePlate', 'sarxolithVoidReaver', ...RARE_DRAGON_DEMONIC_POOL],
  voidSovereign: [...ABSURD_RELIC_POOL],
  ...(DCSS_EXTRA_ENEMY_GEAR_DROPS as Partial<Record<EnemyArchetype, string[]>>),
} as Record<EnemyArchetype, string[]>;

function dropHash(seed: number, enemyId: number, killCount: number, salt: number): number {
  let h = (seed ^ Math.imul(enemyId + 1, 2654435761) ^ Math.imul(killCount + 7, 2246822519) ^ Math.imul(salt + 13, 3266489917)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function spawnEnemyGearDrop(
  world: SimWorld,
  enemy: EnemyState,
  offsetX: number,
  offsetZ: number,
  itemId: string,
  events: SimEvent[],
): void {
  const def = ITEMS[itemId];
  if (!def) return;
  const dx = enemy.x + offsetX;
  const dz = enemy.z + offsetZ;
  const resolved = resolveDungeonCollisions(world.dungeon, dx, dz, enemy.y + 0.35, 0.35);
  const floorY = sampleFloorHeight(world.dungeon, resolved.x, resolved.z);
  const loot: LootState = {
    id: world.nextLootId++,
    itemId: def.id,
    quantity: def.category === 'wand' ? (def.charges ?? 4) : 1,
    x: resolved.x,
    y: floorY,
    z: resolved.z,
    collected: false,
  };
  world.loots.push(loot);
  events.push({ type: 'lootDropped', loot, itemName: def.name });
  const rarity = getItemRarity(def);
  const rarityMeta = RARITY_META[rarity];
  const isHighTier = rarity === 'epic' || rarity === 'legendary' || rarity === 'relic';
  if (isHighTier || world.feedTimer < 1.2) {
    world.feedText = isHighTier
      ? `${rarityMeta.label.toUpperCase()} DROP: ${def.name.toUpperCase()}!!`
      : `${enemy.name} DROPPED ${def.name.toUpperCase()}`;
    world.feedTimer = isHighTier ? 4.4 : 2.4;
  }
}

function rollEnemyGearDrops(world: SimWorld, enemy: EnemyState, events: SimEvent[]): void {
  const pool = ENEMY_GEAR_DROPS[enemy.archetype] ?? ENEMY_GEAR_DROPS.hobgoblin;
  const roll = dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 1);
  const rankProf = computeRankProfile(world.rank);

  // Rare Gigantic Fast Mystery Anomalies & Void Sovereign ALWAYS reward an ABSURD Mythic Relic + Enchant Scroll!
  if (enemy.isAnomalyGiant || enemy.archetype === 'voidSovereign') {
    const absIdx = Math.floor(
      dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 5) * ABSURD_RELIC_POOL.length,
    );
    const absPick = ABSURD_RELIC_POOL[absIdx] ?? 'bladeOfCutTime';
    spawnEnemyGearDrop(world, enemy, -0.55, 0.25, absPick, events);
    spawnEnemyGearDrop(world, enemy, 0.55, -0.25, 'scrollEnchantWeapon', events);
    return;
  }

  // Boss / Giant drops: High Rank upgrades Boss drops into the Absurd Relic table!
  const isGiantBoss =
    enemy.isGiga ||
    enemy.isBoss ||
    enemy.archetype === 'vaultTitan' ||
    enemy.archetype === 'dreadCaptain';

  const depth = world.dungeon.depth;
  if (isGiantBoss) {
    const earlyBossPool = ['flamingScimitar', 'freezingBlade', 'chainMail', 'kiteShield', 'ringSlaying', 'ringEvasion', 'bootsRunning', 'cloakMr'];
    const midBossPool = ['stormExecutioner', 'plateOfMight', 'towerShield', 'drainingEveningstar', 'warhammerOfAsh', 'cathedralHalberd', 'archmageRobe', 'wingedGreathelm'];
    const useRelicPool =
      depth >= 9 &&
      rankProf.lootTierBonus >= 0.72 &&
      dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 19) < rankProf.lootTierBonus * 0.55;
    const bossPool =
      depth <= 2
        ? earlyBossPool
        : depth <= 5
          ? midBossPool
          : useRelicPool
            ? ABSURD_RELIC_POOL
            : RARE_DRAGON_DEMONIC_POOL;
    const rareIdx = Math.floor(
      dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 2) * bossPool.length,
    );
    const rarePick = bossPool[rareIdx] ?? bossPool[0];
    const scrollPick =
      dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 3) < 0.5
        ? 'scrollEnchantWeapon'
        : 'scrollEnchantArmour';
    spawnEnemyGearDrop(world, enemy, -0.55, 0.25, rarePick, events);
    spawnEnemyGearDrop(world, enemy, 0.55, -0.25, scrollPick, events);
    return;
  }

  // High-Risk / High-Reward Veteran Elite loot unlock: only on deeper floors (D:6+)
  if (
    enemy.isElite &&
    depth >= 6 &&
    rankProf.lootTierBonus >= 0.45 &&
    dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 29) < rankProf.lootTierBonus * 0.34
  ) {
    const highPool = depth >= 9 && rankProf.lootTierBonus >= 0.85 ? ABSURD_RELIC_POOL : RARE_DRAGON_DEMONIC_POOL;
    const hiIdx = Math.floor(dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 31) * highPool.length);
    const hiPick = highPool[hiIdx] ?? highPool[0];
    spawnEnemyGearDrop(world, enemy, 0, 0, hiPick, events);
    return;
  }

  const isSwarm = enemy.behavior === 'swarm';
  const isElite = Boolean(enemy.isElite) || ELITE_RARE_DROPPERS.has(enemy.archetype);
  const dropChance = isElite ? 0.36 : isSwarm ? 0.15 : 0.22;
  if (roll > dropChance) return;

  const owned = new Set<string>([
    ...world.player.inventory.map((e) => e.itemId),
    world.player.equipment.weaponId,
    ...(world.player.equipment.shieldId ? [world.player.equipment.shieldId] : []),
    ...(world.player.equipment.headId ? [world.player.equipment.headId] : []),
    ...(world.player.equipment.bodyId ? [world.player.equipment.bodyId] : []),
    ...(world.player.equipment.legsId ? [world.player.equipment.legsId] : []),
    ...(world.player.equipment.cloakId ? [world.player.equipment.cloakId] : []),
    ...(world.player.equipment.glovesId ? [world.player.equipment.glovesId] : []),
    ...(world.player.equipment.bootsId ? [world.player.equipment.bootsId] : []),
    ...(world.player.equipment.ringId ? [world.player.equipment.ringId] : []),
  ]);
  const safePool = pool.filter((id) => {
    if (isUltraLootItem(id)) return false;
    const def = ITEMS[id];
    const rar = def?.rarity ?? 'common';
    if (!enemy.isBoss && depth <= 2 && (rar === 'rare' || rar === 'epic' || rar === 'legendary' || rar === 'relic')) {
      return false;
    }
    if (
      !enemy.isBoss &&
      depth <= 4 &&
      (rar === 'rare' || rar === 'epic' || rar === 'legendary' || rar === 'relic') &&
      dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 47) < 0.72
    ) {
      return false;
    }
    return true;
  });
  const ownedBooks = new Set<string>(world.player.ownedSpellbooks ?? []);
  const freshPool = safePool.filter((id) => {
    const def = ITEMS[id];
    if (!def) return false;
    if (def.category === 'ammo') return true;
    if (def.category === 'tome') return !ownedBooks.has(id);
    if (def.category === 'weapon' || def.category === 'armour' || def.category === 'ring') {
      return !owned.has(id);
    }
    return true;
  });
  const candidates = freshPool.length > 0 ? freshPool : safePool;
  if (candidates.length === 0) return;
  const pickIdx = Math.floor(dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 4) * candidates.length);
  const chosenId = candidates[pickIdx] ?? candidates[0];
  // Resource Starvation: at high Rank, healing potions are far less likely to drop from foes
  if (
    (chosenId === 'potionHeal' || chosenId === 'potionHealWounds' || chosenId === 'potionPanacea') &&
    dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 41) > rankProf.healDropMult
  ) {
    return;
  }
  spawnEnemyGearDrop(world, enemy, 0, 0, chosenId, events);
}

function registerEnemyKill(
  world: SimWorld,
  enemy: EnemyState,
  fromRanged: boolean,
  events: SimEvent[],
): void {
  const wasVolatile = enemy.volatileTimer > 0;
  enemy.volatileTimer = 0;
  enemy.aiState = 'dead';
  enemy.stateTimer = 0;
  enemy.deathProgress = 0;
  world.stats.enemiesSlain += 1;

  if (fromRanged) {
    world.player.stats.baseRanged = Math.round((world.player.stats.baseRanged + 0.5) * 10) / 10;
    recomputePlayerStats(world.player);
  }

  // Gold from kills (scales with Kallix piety stars!)
  const baseGold = Math.max(4, Math.round(enemy.xpValue * 0.25));
  const kallixStars = getPietyStars(world.player.piety);
  const goldGain =
    world.player.godId === 'gozag' ? Math.round(baseGold * (1.35 + kallixStars * 0.1)) : baseGold;
  world.gold += goldGain;

  // God Piety & Passive Boons on Kill
  const p = world.player;
  if (p.godId !== 'none') {
    const pietyAdd = enemy.isGiga || enemy.isBoss ? 32 : ELITE_RARE_DROPPERS.has(enemy.archetype) ? 14 : 7;
    p.piety = Math.min(200, p.piety + pietyAdd);
    const stars = getPietyStars(p.piety);

    if (p.godId === 'makhleb') {
      p.hp = Math.min(p.maxHp, p.hp + 3 + stars * 2);
    } else if (p.godId === 'vehumet' && p.equipment.equippedSpellId) {
      const refillRoll = dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 41);
      if (refillRoll < 0.28 + stars * 0.04) {
        const spId = p.equipment.equippedSpellId;
        const sp = SPELLS[spId];
        if (sp) {
          const maxC = p.maxSpellSlots[sp.circle] ?? 0;
          if (maxC > 0) {
            p.spellSlots[sp.circle] = Math.min(maxC, (p.spellSlots[sp.circle] ?? 0) + 1);
          }
        }
        p.spellCharges[spId] = (p.spellCharges[spId] ?? 0) + 1;
      }
    } else if (p.godId === 'kikubaaqudgha' && world.allies.length < 3) {
      const raiseRoll = dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 47);
      if (raiseRoll < 0.35 + stars * 0.07) {
        spawnSummonedAlly(world, 'skeletalReaver', enemy.x, enemy.z, 26, events);
      }
    } else if (p.godId === 'okawaru' && p.piety >= p.godGiftThreshold) {
      p.godGiftThreshold = Math.min(200, p.godGiftThreshold + 45);
      // Varkhal gifts fine steel & enchant scrolls (never ultra Dragon/Demonic gear!)
      const giftPool = [
        'flamingScimitar',
        'plateOfMight',
        'towerShield',
        'stormExecutioner',
        'scrollEnchantWeapon',
        'scrollEnchantArmour',
      ];
      const gIdx = Math.floor(dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 53) * giftPool.length);
      const giftId = giftPool[gIdx] ?? 'flamingScimitar';
      const giftDef = ITEMS[giftId];
      if (giftDef) {
        addItemToInventory(p, giftId, 1);
        world.feedText = `VARKHAL GIFTED ${giftDef.name.toUpperCase()}!`;
        world.feedTimer = 4.0;
        events.push({ type: 'godGift', godName: 'VARKHAL', itemName: giftDef.name });
      }
    } else if (p.godId === 'trog' && p.piety >= p.godGiftThreshold) {
      p.godGiftThreshold = Math.min(200, p.godGiftThreshold + 45);
      const giftPool = [
        'flamingScimitar',
        'stormExecutioner',
        'claymore',
        'drainingEveningstar',
        'scrollEnchantWeapon',
      ];
      const gIdx = Math.floor(dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 59) * giftPool.length);
      const giftId = giftPool[gIdx] ?? 'flamingScimitar';
      const giftDef = ITEMS[giftId];
      if (giftDef) {
        addItemToInventory(p, giftId, 1);
        world.feedText = `KHORGATH GIFTED ${giftDef.name.toUpperCase()}!`;
        world.feedTimer = 4.0;
        events.push({ type: 'godGift', godName: 'KHORGATH', itemName: giftDef.name });
      }
    } else if (p.godId === 'sifMuna' && p.piety >= p.godGiftThreshold) {
      p.godGiftThreshold = Math.min(200, p.godGiftThreshold + 45);
      const tomePool = [
        'tomeFireball',
        'tomeBoltOfCold',
        'tomeIronShot',
        'tomeFrostNova',
        'tomeChainLightning',
        'tomeHaste',
        'tomeVampiricDraining',
      ];
      const gIdx = Math.floor(dropHash(world.dungeon.seed, enemy.id, world.stats.enemiesSlain, 61) * tomePool.length);
      const giftId = tomePool[gIdx] ?? 'tomeFireball';
      const giftDef = ITEMS[giftId];
      if (giftDef) {
        addItemToInventory(p, giftId, 1);
        world.feedText = `ORPHELA GIFTED ${giftDef.name.toUpperCase()}!`;
        world.feedTimer = 4.0;
        events.push({ type: 'godGift', godName: 'ORPHELA', itemName: giftDef.name });
      }
    }
  }

  world.player.hp = Math.min(world.player.maxHp, world.player.hp + 5);
  world.hitstopTimer = Math.max(world.hitstopTimer, 0.05);
  world.cameraTrauma = clamp(world.cameraTrauma + 0.3, 0, 1);
  events.push({
    type: 'enemyKilled',
    enemyId: enemy.id,
    x: enemy.x,
    y: enemy.y + enemy.height * 0.5,
    z: enemy.z,
    xp: enemy.xpValue,
    forceCredit: enemy.forceCredit,
  });
  // Rank escalates gradually with combat kills & delves (paced for 1-1 -> 2-2-2 -> 3-3 progression)
  advanceRank(world, enemy.isBoss || enemy.isAnomalyGiant ? 1.2 : enemy.isElite ? 0.55 : 0.22);

  grantXp(world, enemy.xpValue, events);
  rechargeEvocablesOnKill(world.player, enemy.xpValue);

  // Faith Amulet (+35% piety gain on kills!)
  if (world.player.godId !== 'none' && getEquippedItemDefs(world.player).some((d) => Boolean(d.faithBonus))) {
    world.player.piety = Math.min(200, world.player.piety + 3);
  }
  // Powered by Death mutation: regenerate HP on slaying foes!
  const pbdRank = getMutationRank(world.player, 'poweredByDeath');
  if (pbdRank > 0) {
    world.player.hp = Math.min(world.player.maxHp, world.player.hp + 5 * pbdRank);
  }
  // Death Channel spell: slain monsters rise as spectral knights!
  if (hasStatus(world.player, 'deathChannel') && world.allies.length < 4) {
    spawnSummonedAlly(world, 'spectralKnight', enemy.x, enemy.z, 22, events);
  }
  // Clear Drain status progressively on earning XP!
  if (hasStatus(world.player, 'drain')) {
    world.player.drainLevel = Math.max(0, (world.player.drainLevel ?? 1) - 1);
    if (world.player.drainLevel <= 0) {
      world.player.statuses = world.player.statuses.filter((s) => s.id !== 'drain');
      recomputePlayerStats(world.player);
    }
  }
  // Named Unique Bosses ALWAYS drop their iconic signature artifact/Spellbook!
  if (enemy.guaranteedDropId && ITEMS[enemy.guaranteedDropId]) {
    spawnEnemyGearDrop(world, enemy, 0.5, 0.5, enemy.guaranteedDropId, events);
    world.feedText = `★ DEFEATED UNIQUE: ${enemy.name.toUpperCase()} — DROPPED ${ITEMS[enemy.guaranteedDropId].name.toUpperCase()}!`;
    world.feedTimer = 5.0;
  }
  rollEnemyGearDrops(world, enemy, events);

  // CLEARING THE ABYSS: Slaying the Void Sovereign awards the Heart of the Shifting Abyss,
  // completes any active Abyss Expedition quest, pins the Sovereign Capital, and notifies the player!
  if (enemy.archetype === 'voidSovereign' && !world.abyssCleared) {
    world.abyssCleared = true;
    world.hasAbyssalHeart = true;
    world.sovereignUnlockModalOpen = true;
    addItemToInventory(world.player, 'abyssalHeart', 1);
    for (const q of world.activeQuests) {
      if (q.isAbyssQuest && q.status === 'active') {
        q.status = 'readyToTurnIn';
      }
    }
    const cap = findSovereignRulerCapital(world.worldSeed, world.currentSettlement);
    world.sovereignRulerSettlementId = cap.id;
    world.sovereignRulerSettlementName = cap.name;
    world.sovereignRulerWx = cap.wx;
    world.sovereignRulerWz = cap.wz;
    world.rp.renown += 35;
    recomputeRpEpithet(world.rp);
    appendChronicle(
      world,
      `Cleared The Shifting Abyss and claimed the Heart of the Shifting Abyss — unlocking the Sovereign Ruler's 15-Floor Vault Mandate in ${cap.name}.`,
    );
    world.feedText = `★ ABYSS CLEARED! HEART OF THE SHIFTING ABYSS CLAIMED — SOVEREIGN RULER QUEST UNLOCKED IN ${cap.name.toUpperCase()}!`;
    world.feedTimer = 6.8;
    world.whisperText = `RETURN RIFT (<) OPEN AT ENTRY — VISIT A CASTLE RULER (${cap.name.toUpperCase()} MARKED ON [V] MAP)!`;
    world.whisperTimer = 8.0;
    events.push({ type: 'abyssCleared', rulerSettlementName: cap.name });
  }

  // DCSS Scroll of Immolation / Fire Storm volatile chain detonation!
  if (wasVolatile) {
    world.cameraTrauma = clamp(world.cameraTrauma + 0.45, 0, 1);
    events.push({
      type: 'projectileImpact',
      kind: 'fireball',
      x: enemy.x,
      y: enemy.y + enemy.height * 0.5,
      z: enemy.z,
      color: 0xff5a1f,
      splash: true,
    });
    for (const other of world.enemies) {
      if (other.id === enemy.id || other.aiState === 'dead' || other.hp <= 0) continue;
      const dist = Math.hypot(other.x - enemy.x, other.z - enemy.z);
      if (dist <= 5.4) {
        const dx = (other.x - enemy.x) / Math.max(0.1, dist);
        const dz = (other.z - enemy.z) / Math.max(0.1, dist);
        applyDamageToEnemy(world, other, 74, 'fire', false, false, 0.7, dx * 8.5, dz * 8.5, events);
      }
    }
  }
}

function applyDamageToEnemy(
  world: SimWorld,
  enemy: EnemyState,
  rawDamage: number,
  element: WeaponElement,
  aerialCrit: boolean,
  counterHit: boolean,
  stunDur: number,
  kbX: number,
  kbZ: number,
  events: SimEvent[],
  ignoreAcRatio = 0,
  fromRanged = false,
  isEdgedMelee = false,
): void {
  if (enemy.aiState === 'dead' || enemy.hp <= 0) return;

  // The Harvester (Antaeus) is 100% UNKILLABLE — players must flee to the stairs!
  if (enemy.isGiga || enemy.archetype === 'gigaDread') {
    enemy.hp = enemy.maxHp;
    enemy.hurtFlash = 0.25;
    world.activeEnemyId = enemy.id;
    world.feedText = `${enemy.name.toUpperCase()} IS UNKILLABLE — FLEE TO THE STAIRS!`;
    world.feedTimer = 2.4;
    events.push({
      type: 'enemyHit',
      enemyId: enemy.id,
      damage: 0,
      aerialCrit: false,
      counterHit: false,
      stunned: false,
      element: 'iron',
      x: enemy.x,
      y: enemy.y + enemy.height * 0.6,
      z: enemy.z,
    });
    return;
  }

  const effectiveAc = enemy.ac * (1 - ignoreAcRatio);
  const p = world.player;
  const slayAdd = p.stats.slayBonus ?? 0;
  const hasHarm = getEquippedItemDefs(p).some((d) => d.harm);
  let dmg = Math.max(2, Math.round(rawDamage + slayAdd - effectiveAc * 0.45));
  if (hasHarm) dmg = Math.round(dmg * 1.25);

  // Active DCSS Weapon Brand procs on melee/ranged strikes!
  const activeBrand = getActiveWeaponBrand(p);
  if (activeBrand) {
    switch (activeBrand) {
      case 'flaming': dmg = Math.round(dmg * 1.22); enemy.burnTimer = Math.max(enemy.burnTimer, 5.0); break;
      case 'freezing': dmg = Math.round(dmg * 1.22); enemy.slowTimer = Math.max(enemy.slowTimer, 5.5); break;
      case 'electrocution': dmg += 14; break;
      case 'venom': enemy.poisonTimer = Math.max(enemy.poisonTimer, 7.5); break;
      case 'draining': dmg = Math.round(dmg * 1.18); enemy.vulnerableTimer = Math.max(enemy.vulnerableTimer, 4.5); break;
      case 'heavy': dmg = Math.round(dmg * 1.38); break;
      case 'spectral': dmg = Math.round(dmg * 1.28); break;
      case 'vampirism': p.hp = Math.min(p.maxHp, p.hp + Math.max(3, Math.round(dmg * 0.16))); break;
      case 'pain': dmg += Math.round((p.skills?.necromancy?.level ?? 0) * 2.2); break;
      case 'antimagic': enemy.silenceTimer = Math.max(enemy.silenceTimer, 5.0); break;
      case 'distortion': dmg += 12; if (!enemy.isBoss && !enemy.isGiga) enemy.confuseTimer = Math.max(enemy.confuseTimer, 3.0); break;
      case 'holyWrath': dmg = Math.round(dmg * 1.26); break;
      case 'chaos':
        dmg = Math.round(dmg * 1.2);
        if (!enemy.isBoss && !enemy.isGiga) enemy.confuseTimer = Math.max(enemy.confuseTimer, 3.5);
        break;
      case 'penetration': dmg = Math.round(rawDamage + slayAdd); break;
      case 'acid': enemy.ac = Math.max(0, enemy.ac - 2); dmg = Math.round(dmg * 1.15); break;
      default: break;
    }
  }
  const activeForm = getActiveTalismanForm(p);
  if (activeForm?.lifesteal) {
    p.hp = Math.min(p.maxHp, p.hp + Math.max(2, Math.round(dmg * 0.12)));
  }

  if (element === 'shock') dmg = Math.round(dmg * 1.16);
  if (enemy.petrifyTimer > 0) dmg = Math.round(dmg * 1.3);
  if (enemy.vulnerableTimer > 0) dmg = Math.round(dmg * 1.4);

  const prevEnemyHp = enemy.hp;
  enemy.hp = Math.max(0, enemy.hp - dmg);
  const dealtDmg = Math.max(0, prevEnemyHp - enemy.hp);
  if (dealtDmg > 0) {
    // Combat engagement (dealing damage to enemies) steadily drives Rank alongside kills & delves
    advanceRank(world, clamp(dealtDmg / 900, 0.01, 0.08));
  }
  enemy.hurtFlash = 1.0;
  world.stats.hitsLanded += 1;
  world.activeEnemyId = enemy.id;

  if (element === 'fire') enemy.burnTimer = Math.max(enemy.burnTimer, 4.5);
  if (element === 'venom') enemy.poisonTimer = Math.max(enemy.poisonTimer, 6.0);
  if (element === 'frost') enemy.slowTimer = Math.max(enemy.slowTimer, 5.0);
  if (element === 'shadow') {
    world.player.hp = Math.min(world.player.maxHp, world.player.hp + 3);
  } else if (world.player.godId === 'dithmenos' && enemy.hp > 0) {
    // Dithmenos (Nyxalis) Passive Shadow Mimic: 25% + 5%×★ chance to echo 45% bonus shadow damage
    const dithStars = getPietyStars(world.player.piety);
    const mimicRoll = dropHash(world.dungeon.seed, enemy.id, world.stats.hitsLanded, 83);
    if (mimicRoll < 0.25 + dithStars * 0.05) {
      const shadowBonus = Math.max(3, Math.round(dmg * 0.45));
      enemy.hp = Math.max(0, enemy.hp - shadowBonus);
    }
  }

  // Authentic DCSS Hydra Head Mechanics:
  // - Fire cauterizes stumps (-1 head, min 1) and halts regen!
  // - Non-fire EDGED melee weapons (swords, axes, daggers, polearms) sever 1 head & regrow 2 (+1 net head, max 12)!
  // - Blunt clubs/maces, ranged bows/crossbows, and non-fire spells hit cleanly without regrowing heads.
  if (enemy.hydraHeads !== undefined && enemy.hp > 0) {
    const maxHeads = enemy.hydraMaxHeads ?? 12;
    if (element === 'fire') {
      enemy.burnTimer = Math.max(enemy.burnTimer, 6.0);
      if (enemy.hydraHeads > 1) {
        enemy.hydraHeads -= 1;
        world.feedText = `CAUTERIZED HYDRA NECK! (${enemy.hydraHeads} HEADS REMAIN)`;
        world.feedTimer = 2.6;
      }
    } else if (isEdgedMelee && !fromRanged) {
      if (enemy.hydraHeads < maxHeads) {
        enemy.hydraHeads = Math.min(maxHeads, enemy.hydraHeads + 1);
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + 12);
        world.feedText = `HYDRA HEAD SEVERED — TWO REGROW! (${enemy.hydraHeads} HEADS · USE FIRE OR BLUNT!)`;
        world.feedTimer = 3.0;
      }
    }
  }

  const kbScale = enemy.isGiga || enemy.isBoss || enemy.petrifyTimer > 0 ? 0.16 : 1.0;
  enemy.vx = kbX * kbScale;
  enemy.vz = kbZ * kbScale;

  let stunned = false;
  const alreadyStaggered = enemy.aiState === 'staggered';
  const bossImmuneToLightStun = enemy.isBoss && stunDur < 0.72;
  if (
    stunDur > 0 &&
    enemy.hp > 0 &&
    !enemy.isGiga &&
    enemy.petrifyTimer <= 0 &&
    !alreadyStaggered &&
    !bossImmuneToLightStun
  ) {
    const effectiveStun = enemy.isBoss ? Math.min(0.32, stunDur * 0.25) : Math.min(1.15, stunDur);
    enemy.aiState = 'staggered';
    enemy.stateTimer = Math.max(enemy.stateTimer, effectiveStun);
    stunned = true;
  } else if (enemy.aiState === 'patrol' && enemy.hp > 0) {
    enemy.aiState = 'alert';
    enemy.stateTimer = 0.16;
  }

  events.push({
    type: 'enemyHit',
    enemyId: enemy.id,
    damage: dmg,
    aerialCrit,
    counterHit,
    stunned,
    element,
    x: enemy.x,
    y: enemy.y + enemy.height * 0.62,
    z: enemy.z,
  });

  if (enemy.hp <= 0) {
    registerEnemyKill(world, enemy, fromRanged, events);
  }
}

export function computeHighGroundMult(attackerY: number, targetY: number, isRangedOrSpell = false): number {
  const deltaY = attackerY - targetY;
  if (isRangedOrSpell) {
    return deltaY >= 0.85 ? 1.18 : 1.0;
  }
  return deltaY >= 0.75 ? 1.15 : 1.0;
}

export function evaluateWeaponHit(
  player: PlayerState,
  enemy: EnemyState,
  spec: SwingSpec,
  floorY: number,
): { hit: boolean; aerialCrit: boolean; counterHit: boolean; damage: number; stunRoll: number } {
  if (enemy.aiState === 'dead' || enemy.hp <= 0) {
    return { hit: false, aerialCrit: false, counterHit: false, damage: 0, stunRoll: 0 };
  }

  const weapon = getWeaponDef(player);
  if (weapon.ranged) {
    return { hit: false, aerialCrit: false, counterHit: false, damage: 0, stunRoll: 0 };
  }
  const reach = (weapon.reach ?? 3.3) + spec.reachBonus + (weapon.cleave ? Math.min(0.65, (player.stats.destroyerRank - 1) * 0.08) : 0);
  const arc = (weapon.arcRad ?? 1.5) + spec.arcBonus + (weapon.cleave ? Math.min(0.7, (player.stats.destroyerRank - 1) * 0.09) : 0);

  const dx = enemy.x - player.x;
  const dz = enemy.z - player.z;
  const dist = Math.hypot(dx, dz);
  if (dist > reach + enemy.radius) {
    return { hit: false, aerialCrit: false, counterHit: false, damage: 0, stunRoll: 0 };
  }

  const verticalAllowance = enemy.height + (enemy.isFlying ? 1.85 : 0.9);
  if (Math.abs(player.y - enemy.y) > verticalAllowance) {
    return { hit: false, aerialCrit: false, counterHit: false, damage: 0, stunRoll: 0 };
  }

  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const toEnemyX = dist > 0.001 ? dx / dist : fwdX;
  const toEnemyZ = dist > 0.001 ? dz / dist : fwdZ;
  const dot = clamp(fwdX * toEnemyX + fwdZ * toEnemyZ, -1, 1);
  const angle = Math.acos(dot);

  if (angle > arc * 0.5 + 0.14 && dist > 1.35) {
    return { hit: false, aerialCrit: false, counterHit: false, damage: 0, stunRoll: 0 };
  }

  // Shimmering invisible enemies evade ~38% of melee swings unless player has See Invisible (sInv) or foe is incapacitated
  if (
    enemy.isInvisible &&
    !player.stats.seeInvisible &&
    enemy.confuseTimer <= 0 &&
    enemy.petrifyTimer <= 0
  ) {
    const evadeHash = Math.abs(Math.floor(enemy.animTime * 17 + enemy.id * 31 + player.yaw * 13)) % 100;
    if (evadeHash < 38) {
      return { hit: false, aerialCrit: false, counterHit: false, damage: 0, stunRoll: 0 };
    }
  }

  const heightAboveFloor = player.y - floorY;
  const aerialCrit = !player.grounded && heightAboveFloor >= AERIAL_CRIT_HEIGHT;
  // Authentic DCSS Stabbing: full stab applies to confused, petrified, fleeing, or unaware foes;
  // slowed or briefly staggered foes grant a partial stab multiplier instead of full helpless execution.
  const fullStabTarget =
    enemy.aiState === 'confused' ||
    enemy.aiState === 'petrified' ||
    enemy.aiState === 'fleeing' ||
    enemy.aiState === 'patrol' ||
    enemy.confuseTimer > 0 ||
    enemy.petrifyTimer > 0;
  const counterHit = fullStabTarget || enemy.slowTimer > 0 || enemy.aiState === 'staggered';

  const wClass = weapon.weaponClass ?? 'sword';
  // DCSS class-differentiated base scaling: single-target specialists (Long Blades, Maces, Polearms) hit harder per target
  // than AoE Axes or high-speed Stabbing Short Blades, eliminating "no-brainer" weapon picks.
  const classBaseCoeff =
    wClass === 'club'
      ? 1.24
      : wClass === 'polearm'
        ? 1.28
        : wClass === 'sword'
          ? 1.34
          : wClass === 'axe'
            ? 1.24
            : wClass === 'dagger'
              ? 0.88
              : 1.08;
  const baseDmg = ((weapon.damage ?? 22) * classBaseCoeff + player.stats.weaponEnchant * 4.5) * spec.damageMult;
  // DCSS stat scaling: Short Blades scale purely off DEX; Long Blades blend STR/DEX; Axes/Maces/Polearms scale off STR.
  const statMult =
    wClass === 'dagger'
      ? 1 + (player.stats.dex - 10) * 0.048
      : wClass === 'sword'
        ? 1 + ((player.stats.str * 0.55 + player.stats.dex * 0.45) - 10) * 0.054
        : wClass === 'staff'
          ? 1 + ((player.stats.str * 0.4 + player.stats.int * 0.35 + player.stats.dex * 0.25) - 10) * 0.048
          : 1 + (player.stats.str - 10) * 0.052;
  const destroyerMult = 1 + (player.stats.destroyerRank - 1) * 0.07;
  const fightingSkill = player.skills?.fighting?.level ?? 0;
  const weaponSkillId = getWeaponSkillId(wClass);
  const weaponSkill = player.skills?.[weaponSkillId]?.level ?? 0;
  const skillMult = (1 + fightingSkill * 0.026) * (1 + weaponSkill * 0.036);
  const twoHandedBonus = weapon.twoHanded ? 1.18 : 1.0;

  let dmg = baseDmg * twoHandedBonus * statMult * destroyerMult * skillMult;
  if (hasStatus(player, 'might')) dmg *= 1.34;
  if (hasStatus(player, 'berserk')) dmg *= 1.48;
  if (aerialCrit) dmg *= AERIAL_CRIT_MULT;
  dmg *= computeHighGroundMult(player.y, enemy.y, false);

  // Distinct DCSS Weapon Class Identity + Stealth Ambush Stabbing!
  const stealthSkill = player.skills?.stealth?.level ?? 0;
  const isUnawareTarget =
    !enemy.canSeePlayer || enemy.aiState === 'patrol' || enemy.aiState === 'alert';
  const ambushBonus =
    (player.stealthMode || hasStatus(player, 'invisibility')) && isUnawareTarget
      ? 0.55 + stealthSkill * 0.05
      : 0;
  if (counterHit || ambushBonus > 0) {
    if (wClass === 'dagger') {
      // Short Blades: iconic DCSS Stabbing multiplier scaling with Short Blades + Stealth!
      const stabBonus =
        fullStabTarget || ambushBonus > 0
          ? (weapon.stabMult ?? 2.65) + Math.min(0.8, weaponSkill * 0.045) + stealthSkill * 0.06 + ambushBonus
          : 1.45 + stealthSkill * 0.03;
      dmg *= stabBonus;
    } else if (wClass === 'sword') {
      dmg *= 1.3 + ambushBonus * 0.5;
    } else {
      dmg *= 1.15 + ambushBonus * 0.4;
    }
  }
  if (wClass === 'polearm' && dist >= 2.25 && (enemy.aiState === 'pursue' || enemy.aiState === 'windup')) {
    // Polearms: Anti-Charge bonus when skewering approaching monsters at extended reach!
    dmg *= 1.26;
  }
  if (
    wClass === 'club' &&
    (enemy.ac >= 10 ||
      enemy.archetype === 'skeleton' ||
      enemy.archetype === 'gargoyle' ||
      enemy.archetype === 'deathKnight' ||
      enemy.archetype === 'vaultTitan')
  ) {
    // Maces & Flails: Crushing bonus against armoured plating, stone gargoyles & bone!
    dmg *= 1.22;
  }
  if (wClass === 'staff' && weapon.enhancesSchool) {
    // Elemental Enhancer Staves: bonus elemental burst scaling with matching DCSS magic school!
    const schoolLvl = player.skills?.[weapon.enhancesSchool]?.level ?? 0;
    dmg += 5 + schoolLvl * 2.0 + Math.max(0, player.stats.int - 10) * 0.65;
  }

  const stunRoll = clamp(
    (weapon.stunChance ?? 0.08) * 0.84 + (spec.kind === 'chop' ? 0.14 : 0) + (weapon.twoHanded ? 0.05 : 0),
    0,
    0.56,
  );

  return {
    hit: true,
    aerialCrit,
    counterHit,
    damage: Math.round(dmg),
    stunRoll,
  };
}

function spawnProjectile(
  world: SimWorld,
  fromPlayer: boolean,
  kind: ProjectileKind,
  x: number,
  y: number,
  z: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  speed: number,
  damage: number,
  splashRadius: number,
  statusOnHit: StatusEffectId | undefined,
  statusDuration: number | undefined,
  events: SimEvent[],
  opts?: {
    piercing?: boolean;
    ignoreEv?: boolean;
    hexPower?: number;
    homing?: boolean;
    corrodeAc?: boolean;
    stunDuration?: number;
    volatileOnHit?: boolean;
    ignoreAcRatio?: number;
    knockbackMult?: number;
    confuseOnHit?: boolean;
  },
): ProjectileState {
  const len = Math.hypot(dirX, dirY, dirZ) || 1;
  const proj: ProjectileState = {
    id: world.nextProjectileId++,
    fromPlayer,
    kind,
    x,
    y,
    z,
    vx: (dirX / len) * speed,
    vy: (dirY / len) * speed,
    vz: (dirZ / len) * speed,
    radius:
      kind === 'fireball' || kind === 'acidGlob' || kind === 'ironShot' || kind === 'iceblast' || kind === 'mindburst'
        ? 0.46
        : 0.32,
    damage,
    splashRadius,
    piercing: opts?.piercing,
    ignoreEv: opts?.ignoreEv,
    ignoreAcRatio: opts?.ignoreAcRatio,
    homing: opts?.homing,
    corrodeAc: opts?.corrodeAc,
    stunDuration: opts?.stunDuration,
    knockbackMult: opts?.knockbackMult,
    confuseOnHit: opts?.confuseOnHit,
    volatileOnHit: opts?.volatileOnHit,
    statusOnHit,
    statusDuration,
    hexPower: opts?.hexPower,
    life: 0,
    maxLife: opts?.homing ? 4.4 : 3.6,
    color: PROJECTILE_COLORS[kind],
  };
  world.projectiles.push(proj);
  events.push({ type: 'projectileFired', projectile: proj });
  return proj;
}

function performBlink(world: SimWorld, distance: number): void {
  const p = world.player;
  const fwdX = -Math.sin(p.yaw);
  const fwdZ = -Math.cos(p.yaw);
  const steps = 16;
  let bestX = p.x;
  let bestZ = p.z;
  let bestY = p.y;
  for (let i = 1; i <= steps; i++) {
    const d = (distance * i) / steps;
    const tx = p.x + fwdX * d;
    const tz = p.z + fwdZ * d;
    const res = resolveDungeonCollisions(world.dungeon, tx, tz, bestY + 0.5, PLAYER_RADIUS);
    if (Math.hypot(res.x - tx, res.z - tz) > 0.35) break;
    bestX = res.x;
    bestZ = res.z;
    bestY = sampleFloorHeight(world.dungeon, bestX, bestZ);
  }
  p.x = bestX;
  p.z = bestZ;
  p.y = bestY;
  p.vy = 0;
  p.grounded = true;
  p.dodgeFrameTimer = Math.max(p.dodgeFrameTimer, 0.45);
}

function findCrosshairEnemy(world: SimWorld, maxDist = 26): EnemyState | null {
  const p = world.player;
  let best: EnemyState | null = null;
  let bestScore = Infinity;
  for (const e of world.enemies) {
    if (e.aiState === 'dead') continue;
    const dx = e.x - p.x;
    const dz = e.z - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist > maxDist) continue;
    const dot = clamp((-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / Math.max(0.1, dist), -1, 1);
    if (dot < 0.72) continue;
    const score = (1 - dot) * 40 + dist;
    if (score < bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return best;
}

export function castSpell(world: SimWorld, spellId: SpellId, events: SimEvent[]): boolean {
  const spell = SPELLS[spellId];
  const p = world.player;
  const cls = CLASSES[p.classId];
  if (cls?.forbidsSpells) {
    world.feedText = 'SPELLCASTING FORBIDDEN!';
    world.feedTimer = 2.0;
    return false;
  }
  if (p.godId !== 'none' && GODS[p.godId]?.forbidsSpells) {
    world.feedText = `${GODS[p.godId].name} FORBIDS SPELLCASTING!`;
    world.feedTimer = 2.4;
    return false;
  }
  if (hasStatus(p, 'silence')) {
    world.feedText = 'SILENCED — CANNOT CAST SPELLS!';
    world.feedTimer = 2.0;
    return false;
  }
  if (!spell) return false;
  // Town Sanctuary Ward: forbid offensive & hex spells inside towns and building interiors!
  if (
    (world.locationMode === 'town' || world.locationMode === 'tavern') &&
    (spell.role === 'attack' || spell.role === 'hex')
  ) {
    world.feedText = 'TOWN WARD FORBIDS OFFENSIVE SPELLS HERE';
    world.feedTimer = 2.6;
    return false;
  }
  if (!p.knownSpells.includes(spellId)) return false;
  if (p.actionLockTimer > 0) {
    world.feedText = 'WAIT FOR CURRENT TURN TO FINISH...';
    world.feedTimer = 1.1;
    return false;
  }
  if ((p.cooldowns[`spell:${spellId}`] ?? 0) > 0) return false;

  // Wizardry-style Vancian Spell Circles (I–VII): shared per-circle pool!
  const circle = spell.circle;
  const remaining = p.spellSlots[circle] ?? 0;
  if (remaining <= 0) {
    world.feedText = 'DEPLETED';
    world.feedTimer = 2.0;
    return false;
  }

  // Transparent DCSS Spell Failure check (miscast fizzles on cooldown without wasting the Wizardry charge!)
  const failPct = getSpellFailureRate(p, spellId);
  if (failPct > 0) {
    const miscastRoll = ((world.stats.elapsedTime * 733 + p.hp * 17 + circle * 29) % 100);
    if (miscastRoll < failPct) {
      p.actionLockTimer = hasStatus(p, 'haste') ? 0.55 : ACTION_TURN_LOCK_DURATION;
      p.cooldowns[`spell:${spellId}`] = Math.min(1.2, spell.cooldown);
      p.cooldownTotals[`spell:${spellId}`] = Math.min(1.2, spell.cooldown);
      const schoolName = SKILL_SPECS[spell.schools[0] ?? 'spellcasting']?.name ?? 'Spellcasting';
      world.feedText = `MISCAST (${failPct}% FAIL) — TRAIN ${schoolName.toUpperCase()} OR LIGHTEN ARMOR!`;
      world.feedTimer = 2.4;
      return false;
    }
  }

  p.spellSlots[circle] = remaining - 1;
  syncDerivedSpellCharges(p);
  const leftAfter = p.spellSlots[circle];
  const maxForCircle = p.maxSpellSlots[circle];
  const circleTag = `C-${CIRCLE_ROMAN[circle]} ${leftAfter}/${maxForCircle}`;
  p.cooldowns[`spell:${spellId}`] = spell.cooldown;
  p.cooldownTotals[`spell:${spellId}`] = spell.cooldown;
  // Strict 1-action-per-turn lock across spells & consumables
  const castCadence = hasStatus(p, 'haste') ? 0.58 : ACTION_TURN_LOCK_DURATION;
  p.actionLockTimer = castCadence;
  for (const otherId of p.knownSpells) {
    if (otherId === spellId) continue;
    if ((p.cooldowns[`spell:${otherId}`] ?? 0) < castCadence) {
      p.cooldowns[`spell:${otherId}`] = castCadence;
      p.cooldownTotals[`spell:${otherId}`] = Math.max(p.cooldownTotals[`spell:${otherId}`] ?? 0, castCadence);
    }
  }

  // School-specific spellpower: INT + Spellcasting + matching DCSS school skill + Enhancer Staff (+25%)
  const schoolPower = getSpellSchoolPower(p, spellId);
  const pwr = Math.max(0.38, 0.41 + (schoolPower - 100) / 430);
  const scBonusMult = 1 + (p.skills?.spellcasting?.level ?? 0) * 0.032 + getSpellSchoolAverage(p, spellId) * 0.022;
  const scaledDmg = Math.max(10, Math.round(spell.basePower * pwr));
  const fwdX = -Math.sin(p.yaw) * Math.cos(p.pitch);
  const fwdY = Math.sin(p.pitch);
  const fwdZ = -Math.cos(p.yaw) * Math.cos(p.pitch);
  const originX = p.x + fwdX * 0.9;
  const originY = p.y + PLAYER_EYE_HEIGHT - 0.1;
  const originZ = p.z + fwdZ * 0.9;

  events.push({ type: 'spellCast', spellId, x: originX, y: originY, z: originZ });

  // Distinct mechanics for every single one of our 45 zero-bloat spells!
  if (spellId === 'magicDart') {
    spawnProjectile(
      world, true, 'magicDart', originX, originY, originZ,
      fwdX, fwdY, fwdZ, 29, scaledDmg, 0, undefined, undefined, events,
      { ignoreEv: true },
    );
  } else if (spellId === 'foxfire') {
    // Twin homing fire wisps that curve around pillars & seek enemies!
    const wispDmg = Math.max(8, Math.round(scaledDmg * 0.92));
    for (const spread of [-0.16, 0.16]) {
      const sy = p.yaw + spread;
      const wx = -Math.sin(sy) * Math.cos(p.pitch);
      const wz = -Math.cos(sy) * Math.cos(p.pitch);
      spawnProjectile(
        world, true, 'fireball',
        p.x + wx * 0.95, originY, p.z + wz * 0.95,
        wx, fwdY, wz, 22, wispDmg, 0, undefined, undefined, events,
        { homing: true, ignoreEv: true },
      );
    }
    world.feedText = `FOXFIRE LAUNCHED ×2 HOMING WISPS! (${circleTag})`;
    world.feedTimer = 1.8;
  } else if (spellId === 'scorch') {
    // Instant frontal 55° flash-burn cone (12.5m) ignoring EV + applying Vulnerable (+40% dmg)!
    const fLen = Math.hypot(fwdX, fwdZ) || 1;
    const fx = fwdX / fLen;
    const fz = fwdZ / fLen;
    const coneHits: EnemyState[] = [];
    for (const e of world.enemies) {
      if (e.aiState === 'dead' || e.hp <= 0) continue;
      const dx = e.x - p.x;
      const dz = e.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 12.5) continue;
      const dot = dist < 0.8 ? 1 : (dx * fx + dz * fz) / dist;
      if (dot >= 0.56) coneHits.push(e);
    }
    if (coneHits.length === 0) {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = 'SCORCH: NO FOES IN 12m FRONTAL CONE';
      world.feedTimer = 1.6;
      return false;
    }
    const scorchDmg = Math.round(scaledDmg * scBonusMult);
    for (const e of coneHits) {
      e.vulnerableTimer = Math.max(e.vulnerableTimer, 6.0);
      applyDamageToEnemy(world, e, scorchDmg, 'fire', false, false, 0.35, 0, 0, events, 0.35);
      events.push({
        type: 'projectileImpact',
        kind: 'fireball',
        x: e.x,
        y: e.y + e.height * 0.6,
        z: e.z,
        color: 0xf97316,
        splash: false,
      });
    }
    world.feedText = `SCORCH SEARED ×${coneHits.length} FOES (VULNERABLE · ${circleTag})`;
    world.feedTimer = 2.1;
  } else if (spellId === 'stickyFlame') {
    // Close-range liquid napalm splash: heavy immediate sear + 10s lingering burn DoT + -4 AC!
    const target = findCrosshairEnemy(world, 8.5);
    if (!target) {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = 'STICKY FLAME: TARGET MUST BE WITHIN 8.5m';
      world.feedTimer = 1.6;
      return false;
    }
    const burnDmg = Math.round(scaledDmg * scBonusMult);
    target.burnTimer = Math.max(target.burnTimer, 10.0);
    target.ac = Math.max(0, target.ac - 4);
    applyDamageToEnemy(world, target, burnDmg, 'fire', false, false, 0.45, 0, 0, events, 0.45);
    events.push({
      type: 'projectileImpact',
      kind: 'fireball',
      x: target.x,
      y: target.y + target.height * 0.55,
      z: target.z,
      color: 0xea580c,
      splash: true,
    });
    world.feedText = `STICKY FLAME COATED ${target.name.toUpperCase()} (10s BURN, -4 AC · ${circleTag})`;
    world.feedTimer = 2.2;
  } else if (spellId === 'innerFlame') {
    // Pure tactical death-bomb hex: primes target + adjacent foes (3.5m) to detonate on death!
    const target = findCrosshairEnemy(world, 22);
    if (!target) {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = 'INNER FLAME: NO TARGET IN SIGHT';
      world.feedTimer = 1.6;
      return false;
    }
    let primed = 0;
    for (const e of world.enemies) {
      if (e.aiState === 'dead' || e.hp <= 0) continue;
      if (e.id === target.id || Math.hypot(e.x - target.x, e.z - target.z) <= 3.5) {
        e.volatileTimer = Math.max(e.volatileTimer, 16.0);
        events.push({
          type: 'projectileImpact',
          kind: 'fireball',
          x: e.x,
          y: e.y + e.height * 0.65,
          z: e.z,
          color: 0xff6a33,
          splash: false,
        });
        primed++;
      }
    }
    world.feedText = `INNER FLAME PRIMED ×${primed} LIVING BOMBS! (${circleTag})`;
    world.feedTimer = 2.4;
  } else if (spellId === 'freeze') {
    const target = findCrosshairEnemy(world, 7.8);
    if (target) {
      target.slowTimer = Math.max(target.slowTimer, 6.0);
      applyDamageToEnemy(world, target, scaledDmg, 'frost', false, false, 0.45, 0, 0, events, 1.0);
      events.push({
        type: 'projectileImpact',
        kind: 'frostShard',
        x: target.x,
        y: target.y + target.height * 0.6,
        z: target.z,
        color: 0x70e2ff,
        splash: false,
      });
      world.feedText = `FREEZE CHILLED ${target.name.toUpperCase()}! (${circleTag})`;
      world.feedTimer = 1.8;
    } else {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = 'FREEZE: ENEMY MUST BE WITHIN 7.8m';
      world.feedTimer = 1.6;
      return false;
    }
  } else if (spellId === 'absoluteZero') {
    // Instant cryonic execution on wounded non-bosses (<65% HP), or massive AC-ignoring freeze on bosses!
    const target = findCrosshairEnemy(world, 20);
    if (!target) {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = 'ABSOLUTE ZERO: NO TARGET IN SIGHT';
      world.feedTimer = 1.6;
      return false;
    }
    const canExecute = !target.isBoss && !target.isGiga && target.hp <= target.maxHp * 0.65;
    const dmg = canExecute
      ? target.hp + 999
      : Math.round(scaledDmg * scBonusMult * 1.35);
    if (!canExecute) {
      target.petrifyTimer = Math.max(target.petrifyTimer, 3.5);
      target.slowTimer = Math.max(target.slowTimer, 8.0);
      if (!target.isGiga) target.aiState = 'petrified';
    }
    applyDamageToEnemy(world, target, dmg, 'frost', false, false, 1.2, 0, 0, events, 0.95);
    events.push({
      type: 'projectileImpact',
      kind: 'iceblast',
      x: target.x,
      y: target.y + target.height * 0.6,
      z: target.z,
      color: 0xe0f2fe,
      splash: true,
    });
    world.cameraTrauma = clamp(world.cameraTrauma + 0.45, 0, 1);
    world.feedText = canExecute
      ? `ABSOLUTE ZERO SHATTERED ${target.name.toUpperCase()}! (${circleTag})`
      : `ABSOLUTE ZERO FROZE ${target.name.toUpperCase()} (${dmg} · ${circleTag})`;
    world.feedTimer = 2.5;
  } else if (spellId === 'pain') {
    const target = findCrosshairEnemy(world, 22);
    if (target) {
      const undead = target.archetype === 'skeleton' || target.archetype === 'obsidianLich' || target.archetype === 'deathKnight';
      const dmg = undead ? Math.round(scaledDmg * 0.45) : scaledDmg;
      applyDamageToEnemy(world, target, dmg, 'shadow', false, false, 0.3, 0, 0, events, 1.0);
      events.push({
        type: 'projectileImpact',
        kind: 'painBolt',
        x: target.x,
        y: target.y + target.height * 0.6,
        z: target.z,
        color: 0xb56bff,
        splash: false,
      });
    } else {
      spawnProjectile(
        world, true, 'painBolt', originX, originY, originZ,
        fwdX, fwdY, fwdZ, 27, scaledDmg, 0, undefined, undefined, events,
        { ignoreEv: true, ignoreAcRatio: 1.0 },
      );
    }
  } else if (spellId === 'vampiricDraining') {
    const target = findCrosshairEnemy(world, 9.5);
    if (target) {
      const before = target.hp;
      applyDamageToEnemy(world, target, scaledDmg, 'shadow', false, false, 0.4, 0, 0, events, 0.8);
      const dealt = Math.max(0, before - target.hp);
      const heal = Math.round(dealt * 0.45);
      p.hp = Math.min(p.maxHp, p.hp + heal);
      world.feedText = `VAMPIRIC DRAINING: +${heal} HP! (${circleTag})`;
      world.feedTimer = 2.0;
    } else {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = 'VAMPIRIC DRAINING: TARGET WITHIN 9.5m REQUIRED';
      world.feedTimer = 1.6;
      return false;
    }
  } else if (spellId === 'vileClutch') {
    // Skeletal hands erupt beneath crosshair target + enemies within 4.5m: Slow + Vulnerable!
    const target = findCrosshairEnemy(world, 22);
    if (!target) {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = 'VILE CLUTCH: NO TARGET IN SIGHT';
      world.feedTimer = 1.6;
      return false;
    }
    const clutchDmg = Math.round(scaledDmg * scBonusMult);
    let snared = 0;
    for (const e of world.enemies) {
      if (e.aiState === 'dead' || e.hp <= 0) continue;
      if (e.id === target.id || Math.hypot(e.x - target.x, e.z - target.z) <= 4.5) {
        e.slowTimer = Math.max(e.slowTimer, 8.5);
        e.vulnerableTimer = Math.max(e.vulnerableTimer, 7.0);
        applyDamageToEnemy(world, e, clutchDmg, 'shadow', false, false, 0.45, 0, 0, events, 0.45);
        events.push({
          type: 'projectileImpact',
          kind: 'painBolt',
          x: e.x,
          y: e.y + 0.4,
          z: e.z,
          color: 0xa855f7,
          splash: false,
        });
        snared++;
      }
    }
    world.feedText = `VILE CLUTCH SNARED ×${snared} FOES (SLOW + VULN · ${circleTag})`;
    world.feedTimer = 2.3;
  } else if (spellId === 'agony') {
    const target = findCrosshairEnemy(world, 22);
    if (target) {
      const undead = target.archetype === 'skeleton' || target.archetype === 'obsidianLich' || target.archetype === 'deathKnight';
      const agonyDmg = undead
        ? Math.round(scaledDmg * 0.4)
        : Math.max(24, Math.round(target.hp * (target.isGiga || target.isBoss ? 0.25 : 0.45)));
      applyDamageToEnemy(world, target, agonyDmg, 'shadow', false, false, 0.7, 0, 0, events, 1.0);
      events.push({
        type: 'projectileImpact',
        kind: 'painBolt',
        x: target.x,
        y: target.y + target.height * 0.6,
        z: target.z,
        color: 0xd92662,
        splash: true,
      });
      world.feedText = `AGONY RENDS ${target.name.toUpperCase()}! (${circleTag})`;
      world.feedTimer = 2.2;
    } else {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = 'AGONY: NO TARGET IN SIGHT';
      world.feedTimer = 1.6;
      return false;
    }
  } else if (spellId === 'dispersal') {
    let blinked = 0;
    for (const e of world.enemies) {
      if (e.aiState === 'dead') continue;
      const dist = Math.hypot(e.x - p.x, e.z - p.z);
      if (dist <= 7.8) {
        const dx = (e.x - p.x) / Math.max(0.1, dist);
        const dz = (e.z - p.z) / Math.max(0.1, dist);
        const targetX = e.x + dx * 10.5;
        const targetZ = e.z + dz * 10.5;
        const res = resolveDungeonCollisions(world.dungeon, targetX, targetZ, e.y + 0.5, e.radius);
        e.x = res.x;
        e.z = res.z;
        e.y = sampleFloorHeight(world.dungeon, e.x, e.z);
        e.aiState = 'staggered';
        e.stateTimer = Math.max(e.stateTimer, 1.1);
        blinked += 1;
      }
    }
    world.cameraTrauma = clamp(world.cameraTrauma + 0.32, 0, 1);
    world.feedText = blinked > 0 ? `DISPERSAL SCATTERED ×${blinked} FOES! (${circleTag})` : `DISPERSAL PULSE (${circleTag})`;
    world.feedTimer = 2.2;
  } else if (spellId === 'fireball') {
    spawnProjectile(
      world, true, 'fireball', originX, originY, originZ,
      fwdX, fwdY, fwdZ, 22, Math.round(scaledDmg * scBonusMult), 4.8, undefined, undefined, events,
    );
  } else if (spellId === 'boltOfCold') {
    spawnProjectile(
      world, true, 'frostShard', originX, originY, originZ,
      fwdX, fwdY, fwdZ, 29, Math.round(scaledDmg * scBonusMult), 0, undefined, undefined, events,
      { piercing: true, ignoreAcRatio: 0.35 },
    );
  } else if (spellId === 'venomBolt') {
    spawnProjectile(
      world, true, 'venomBolt', originX, originY, originZ,
      fwdX, fwdY, fwdZ, 27, Math.round(scaledDmg * scBonusMult), 0, 'poison', 9.0, events,
      { corrodeAc: true, ignoreAcRatio: 0.35 },
    );
  } else if (spellId === 'mephiticCloud') {
    // Ranged alchemical gas bomb: 4.5m splash that Poisons + Confuses groups!
    spawnProjectile(
      world, true, 'venomBolt', originX, originY, originZ,
      fwdX, fwdY, fwdZ, 23, Math.round(scaledDmg * scBonusMult), 4.5, 'poison', 7.0, events,
      { confuseOnHit: true },
    );
    world.feedText = `MEPHITIC CLOUD LOBBED! (${circleTag})`;
    world.feedTimer = 1.8;
  } else if (spellId === 'toxicRadiance') {
    // 14m room-wide unavoidable poison wave!
    const radDmg = Math.round(scaledDmg * scBonusMult);
    let poisoned = 0;
    for (const e of world.enemies) {
      if (e.aiState === 'dead' || e.hp <= 0) continue;
      if (Math.hypot(e.x - p.x, e.z - p.z) <= 14.0) {
        e.poisonTimer = Math.max(e.poisonTimer, 11.0);
        applyDamageToEnemy(world, e, radDmg, 'venom', false, false, 0.25, 0, 0, events, 0.5);
        poisoned++;
      }
    }
    world.feedText = `TOXIC RADIANCE BLIGHTED ×${poisoned} FOES (11s POISON · ${circleTag})`;
    world.feedTimer = 2.4;
  } else if (spellId === 'forceLance') {
    // Heavy knockback + 1.3s stagger kinetic lance!
    spawnProjectile(
      world, true, 'magicDart', originX, originY, originZ,
      fwdX, fwdY, fwdZ, 32, Math.round(scaledDmg * scBonusMult), 0, undefined, undefined, events,
      { knockbackMult: 3.4, stunDuration: 1.3, ignoreAcRatio: 0.35 },
    );
  } else if (spellId === 'ironShot') {
    spawnProjectile(
      world, true, 'ironShot', originX, originY, originZ,
      fwdX, fwdY, fwdZ, 25, Math.round(scaledDmg * scBonusMult), 0, undefined, undefined, events,
      { ignoreEv: true, corrodeAc: true, stunDuration: 1.2, ignoreAcRatio: 0.65 },
    );
  } else if (spellId === 'orbOfDestruction') {
    // Slow, aggressively homing plasma nuke with 3.8m blast!
    spawnProjectile(
      world, true, 'mindburst', originX, originY, originZ,
      fwdX, fwdY, fwdZ, 14, Math.round(scaledDmg * scBonusMult), 3.8, undefined, undefined, events,
      { homing: true, ignoreAcRatio: 0.75, stunDuration: 0.8 },
    );
    world.feedText = `ORB OF DESTRUCTION RELEASED! (${circleTag})`;
    world.feedTimer = 2.0;
  } else if (spellId === 'crystalSpear') {
    // Apex single-target crystal lance piercing 85% AC!
    spawnProjectile(
      world, true, 'ironShot', originX, originY, originZ,
      fwdX, fwdY, fwdZ, 35, Math.round(scaledDmg * scBonusMult), 0, undefined, undefined, events,
      { ignoreEv: true, ignoreAcRatio: 0.85, stunDuration: 1.5 },
    );
    world.feedText = `CRYSTAL SPEAR LAUNCHED! (${circleTag})`;
    world.feedTimer = 2.0;
  } else if (spellId === 'shatter') {
    // 16m seismic earthquake ignoring 85% AC + DOUBLE damage to Petrified foes!
    let hitCount = 0;
    let stoneCrits = 0;
    for (const e of world.enemies) {
      if (e.aiState === 'dead' || e.hp <= 0) continue;
      const dist = Math.hypot(e.x - p.x, e.z - p.z);
      if (dist <= 16.0) {
        const isStone = e.petrifyTimer > 0 || e.aiState === 'petrified';
        const dmg = Math.round(scaledDmg * scBonusMult * (isStone ? 2.0 : 1.0));
        const dx = (e.x - p.x) / Math.max(0.1, dist);
        const dz = (e.z - p.z) / Math.max(0.1, dist);
        applyDamageToEnemy(world, e, dmg, 'iron', false, false, 1.15, dx * 6.5, dz * 6.5, events, 0.85);
        hitCount++;
        if (isStone) stoneCrits++;
      }
    }
    world.cameraTrauma = clamp(world.cameraTrauma + 0.65, 0, 1);
    world.feedText =
      stoneCrits > 0
        ? `SHATTER CRUSHED ×${hitCount} FOES (×${stoneCrits} 2× STONE CRIT! · ${circleTag})`
        : `SHATTER QUAKED ×${hitCount} FOES! (${circleTag})`;
    world.feedTimer = 2.6;
  } else if (spellId === 'frostNova') {
    for (const e of world.enemies) {
      if (e.aiState === 'dead') continue;
      const dist = Math.hypot(e.x - p.x, e.z - p.z);
      if (dist <= 9.0) {
        const dx = (e.x - p.x) / Math.max(0.1, dist);
        const dz = (e.z - p.z) / Math.max(0.1, dist);
        e.slowTimer = Math.max(e.slowTimer, 7.5);
        applyDamageToEnemy(world, e, Math.round(scaledDmg * scBonusMult), 'frost', false, false, 1.2, dx * 7.5, dz * 7.5, events);
      }
    }
    world.cameraTrauma = clamp(world.cameraTrauma + 0.38, 0, 1);
    events.push({
      type: 'projectileImpact',
      kind: 'frostShard',
      x: p.x,
      y: p.y + 1.1,
      z: p.z,
      color: 0x38bdf8,
      splash: true,
    });
  } else if (spellId === 'airstrike') {
    const best = findCrosshairEnemy(world, 28);
    if (best) {
      const hasNeighbour = world.enemies.some(
        (o) => o.id !== best.id && o.aiState !== 'dead' && o.hp > 0 && Math.hypot(o.x - best.x, o.z - best.z) <= 4.5,
      );
      const airDmg = Math.round(scaledDmg * scBonusMult * (hasNeighbour ? 1.0 : 1.4));
      applyDamageToEnemy(world, best, airDmg, 'shock', false, false, 1.1, 0, 0, events, 0.5);
      events.push({
        type: 'projectileImpact',
        kind: 'smiteOrb',
        x: best.x,
        y: best.y + best.height * 0.6,
        z: best.z,
        color: 0xe0f2fe,
        splash: true,
      });
      world.feedText = hasNeighbour
        ? `AIRSTRIKE HIT ${best.name.toUpperCase()} (${airDmg} · ${circleTag})`
        : `AIRSTRIKE OPEN-SPACE CRIT! ${best.name.toUpperCase()} (${airDmg} · ${circleTag})`;
      world.feedTimer = 2.0;
    } else {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = 'AIRSTRIKE: NO TARGET IN SIGHT';
      world.feedTimer = 1.6;
      return false;
    }
  } else if (spellId === 'lightningBolt') {
    spawnProjectile(
      world, true, 'lightningBolt', originX, originY, originZ,
      fwdX, fwdY, fwdZ, 38, Math.round(scaledDmg * scBonusMult), 0, undefined, undefined, events,
      { piercing: true, stunDuration: 0.9, ignoreAcRatio: 0.45 },
    );
    world.feedText = `LIGHTNING BOLT PIERCED FORWARD! (${circleTag})`;
    world.feedTimer = 1.8;
  } else if (spellId === 'maxwellCoupling') {
    // Colossal single-target pinpoint shock discharge ignoring 90% AC + 1.8s Stun!
    const target = findCrosshairEnemy(world, 22);
    if (!target) {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = 'MAXWELL’S COUPLING: NO TARGET IN SIGHT';
      world.feedTimer = 1.6;
      return false;
    }
    const maxDmg = Math.round(scaledDmg * scBonusMult * 1.3);
    applyDamageToEnemy(world, target, maxDmg, 'shock', false, false, 1.8, 0, 0, events, 0.9);
    events.push({
      type: 'projectileImpact',
      kind: 'lightningBolt',
      x: target.x,
      y: target.y + target.height * 0.6,
      z: target.z,
      color: 0x60a5fa,
      splash: true,
    });
    world.cameraTrauma = clamp(world.cameraTrauma + 0.5, 0, 1);
    world.feedText = `MAXWELL’S COUPLING DISCHARGED ON ${target.name.toUpperCase()} (${maxDmg} · ${circleTag})`;
    world.feedTimer = 2.4;
  } else if (spellId === 'chainLightning') {
    const targets: EnemyState[] = [];
    const first =
      findCrosshairEnemy(world, 26) ??
      world.enemies
        .filter((e) => e.aiState !== 'dead' && Math.hypot(e.x - p.x, e.z - p.z) <= 22)
        .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] ??
      null;
    if (first) {
      let cur: EnemyState | null = first;
      const hitSet = new Set<number>();
      for (let hop = 0; hop < 6 && cur; hop++) {
        targets.push(cur);
        hitSet.add(cur.id);
        let bestNext: EnemyState | null = null;
        let bestD = 14.5;
        for (const cand of world.enemies) {
          if (cand.aiState === 'dead' || hitSet.has(cand.id)) continue;
          const d = Math.hypot(cand.x - cur.x, cand.z - cur.z);
          if (d < bestD) {
            bestD = d;
            bestNext = cand;
          }
        }
        cur = bestNext;
      }
      targets.forEach((t, idx) => {
        const dmg = Math.round(scaledDmg * scBonusMult * Math.pow(0.9, idx));
        applyDamageToEnemy(world, t, dmg, 'shock', false, false, 0.9, 0, 0, events, 0.5);
        events.push({
          type: 'projectileImpact',
          kind: 'lightningBolt',
          x: t.x,
          y: t.y + t.height * 0.65,
          z: t.z,
          color: 0x38bdf8,
          splash: true,
        });
      });
      world.cameraTrauma = clamp(world.cameraTrauma + 0.55, 0, 1);
      world.feedText = `CHAIN LIGHTNING ARCED ×${targets.length}! (${circleTag})`;
      world.feedTimer = 2.4;
    } else {
      spawnProjectile(
        world, true, 'lightningBolt', originX, originY, originZ,
        fwdX, fwdY, fwdZ, 36, Math.round(scaledDmg * scBonusMult), 3.6, undefined, undefined, events,
        { piercing: true },
      );
      world.feedText = `LIGHTNING LANCE UNLEASHED! (${circleTag})`;
      world.feedTimer = 1.8;
    }
  } else if (spellId === 'fireStorm') {
    spawnProjectile(
      world, true, 'fireball', originX, originY, originZ,
      fwdX, fwdY, fwdZ, 24, Math.round(scaledDmg * scBonusMult), 8.5, undefined, undefined, events,
      { volatileOnHit: true, ignoreAcRatio: 0.4 },
    );
    world.cameraTrauma = clamp(world.cameraTrauma + 0.65, 0, 1);
    world.feedText = `FIRE STORM UNLEASHED! (${circleTag})`;
    world.feedTimer = 2.4;
  } else if (spellId === 'blink') {
    performBlink(world, 11.5);
    world.feedText = `BLINKED! (${circleTag})`;
    world.feedTimer = 1.8;
  } else if (spellId === 'haste') {
    applyStatus(p, 'haste', Math.round((15.0 + p.stats.int * 0.45) * scBonusMult));
    world.feedText = `HASTE SURGES! (${circleTag})`;
    world.feedTimer = 2.4;
  } else if (spellId === 'ozocubuArmour') {
    const bodyEnc = getItemDef(p.equipment.bodyId)?.encumbrance ?? 0;
    if (bodyEnc > 6) {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = 'ARMOR TOO HEAVY FOR OZOCUBU ICE!';
      world.feedTimer = 2.2;
      return false;
    } else {
      applyStatus(p, 'icyArmour', Math.round((22.0 + p.stats.int * 0.8) * scBonusMult));
      recomputePlayerStats(p);
      world.feedText = `OZOCUBU ICE (+7 AC · ${circleTag})`;
      world.feedTimer = 2.4;
    }
  } else if (spellId === 'repelMissiles') {
    applyStatus(p, 'repelMissiles', Math.round((24.0 + p.stats.int * 0.8) * scBonusMult));
    world.feedText = `REPEL MISSILES ACTIVE (${circleTag})`;
    world.feedTimer = 2.4;
  } else if (spellId === 'deathChannel' || spellId === 'battlesphere') {
    const dur = Math.round((spellId === 'deathChannel' ? 28 : 22) + p.stats.int * 0.45);
    applyStatus(p, spellId, dur);
    recomputePlayerStats(p);
    world.feedText = `${spell.name.toUpperCase()} ACTIVE (${dur}s · ${circleTag})`;
    world.feedTimer = 2.4;
  } else if (
    spellId === 'confuse' ||
    spellId === 'slow' ||
    spellId === 'petrify' ||
    spellId === 'vulnerableHex' ||
    spellId === 'silenceHex'
  ) {
    const target = findCrosshairEnemy(world, 26);
    if (!target) {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = `${spell.name.toUpperCase()}: NO TARGET IN SIGHT`;
      world.feedTimer = 1.6;
      return false;
    }
    const hexAttack = 48 + p.stats.spellPower * 0.42 + (p.skills?.hexes?.level ?? 0) * 3.5;
    const successChance = computeHexChance(hexAttack, target.mr);
    const roll = ((world.stats.elapsedTime * 521 + target.id * 43) % 100) / 100;
    if (target.isGiga || roll > successChance) {
      world.feedText = `${target.name.toUpperCase()} RESISTS ${spell.name.toUpperCase()} (MR ${target.mr})`;
      world.feedTimer = 2.2;
      events.push({ type: 'hexResisted', target: 'enemy', status: spell.name });
    } else if (spellId === 'confuse') {
      target.confuseTimer = 7.5 + p.stats.int * 0.15;
      target.aiState = 'confused';
      world.feedText = `${target.name.toUpperCase()} CONFUSED! (${circleTag})`;
      world.feedTimer = 2.4;
    } else if (spellId === 'slow') {
      target.slowTimer = 10.0 + p.stats.int * 0.18;
      world.feedText = `${target.name.toUpperCase()} SLOWED! (${circleTag})`;
      world.feedTimer = 2.2;
    } else if (spellId === 'petrify') {
      target.petrifyTimer = 6.0 + p.stats.int * 0.12;
      target.aiState = 'petrified';
      world.feedText = `${target.name.toUpperCase()} TURNED TO STONE! (${circleTag})`;
      world.feedTimer = 2.4;
    } else if (spellId === 'vulnerableHex') {
      target.vulnerableTimer = 12.0 + p.stats.int * 0.2;
      world.feedText = `${target.name.toUpperCase()} VULNERABLE (+40% DMG · ${circleTag})`;
      world.feedTimer = 2.4;
    } else if (spellId === 'silenceHex') {
      target.silenceTimer = 12.0 + p.stats.int * 0.2;
      if (target.aiState === 'cast') target.aiState = 'pursue';
      world.feedText = `${target.name.toUpperCase()} SILENCED! (${circleTag})`;
      world.feedTimer = 2.4;
    }
  } else if (spellId === 'beckoning') {
    const target = findCrosshairEnemy(world, 22);
    if (!target) {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = 'LESSER BECKONING: NO TARGET IN SIGHT';
      world.feedTimer = 1.6;
      return false;
    }
    if (!target.isBoss && !target.isGiga) {
      const dest = resolveDungeonCollisions(
        world.dungeon,
        p.x + fwdX * 2.8,
        p.z + fwdZ * 2.8,
        target.y + 0.4,
        target.radius,
      );
      target.x = dest.x;
      target.z = dest.z;
      target.y = sampleFloorHeight(world.dungeon, target.x, target.z);
    }
    target.vulnerableTimer = Math.max(target.vulnerableTimer, 5.5);
    world.feedText = `BECKONED ${target.name.toUpperCase()}! (VULNERABLE · ${circleTag})`;
    world.feedTimer = 2.3;
  } else if (spellId === 'manifoldAssault') {
    // Instantly strike up to 4 foes within 18m with your equipped melee weapon!
    const targets = world.enemies
      .filter((e) => e.aiState !== 'dead' && e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) <= 18)
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))
      .slice(0, 4);
    if (targets.length === 0) {
      p.spellSlots[circle] = remaining;
      syncDerivedSpellCharges(p);
      world.feedText = 'MANIFOLD ASSAULT: NO FOES WITHIN 18m';
      world.feedTimer = 1.6;
      return false;
    }
    const wep = getWeaponDef(p);
    for (const t of targets) {
      applyDamageToEnemy(
        world,
        t,
        Math.round((wep.damage ?? 22) * 1.25 + scaledDmg * 0.45),
        wep.element ?? 'arcane',
        false,
        false,
        0.4,
        0,
        0,
        events,
        0.35,
      );
    }
    world.feedText = `MANIFOLD ASSAULT STRUCK ×${targets.length} FOES! (${circleTag})`;
    world.feedTimer = 2.5;
  } else if (spellId === 'callImp') {
    spawnSummonedAlly(world, 'lesserDemon', p.x + fwdX * 2.3, p.z + fwdZ * 2.3, 32, events);
    world.feedText = `CRIMSON IMP SUMMONED! (${circleTag})`;
    world.feedTimer = 2.2;
  } else if (spellId === 'animateDead') {
    for (const offset of [-1.0, 1.0]) {
      spawnSummonedAlly(world, 'skeletalReaver', p.x + fwdX * 2.4 + offset, p.z + fwdZ * 2.4, 36, events);
    }
    world.feedText = `ANIMATE DEAD RAISED ×2 REAVERS! (${circleTag})`;
    world.feedTimer = 2.3;
  } else if (spellId === 'summonLightningSpire') {
    const sx = p.x + fwdX * 2.4;
    const sz = p.z + fwdZ * 2.4;
    spawnSummonedAlly(world, 'ironGolem', sx, sz, 38, events);
    // Immediate 7m arrival shock burst around the manifested spire!
    const shockDmg = Math.round(scaledDmg * 0.72 * scBonusMult);
    let zapped = 0;
    for (const e of world.enemies) {
      if (e.aiState === 'dead' || e.hp <= 0) continue;
      if (Math.hypot(e.x - sx, e.z - sz) <= 7.0) {
        applyDamageToEnemy(world, e, shockDmg, 'shock', false, false, 0.75, 0, 0, events, 0.4);
        zapped++;
      }
    }
    world.feedText = `LIGHTNING SPIRE MANIFESTED (ZAPPED ×${zapped} · ${circleTag})`;
    world.feedTimer = 2.4;
  } else if (spellId === 'summonHydra') {
    spawnSummonedAlly(world, 'berserkBear', p.x + fwdX * 2.5, p.z + fwdZ * 2.5, 44, events);
    world.feedText = `SUMMON HYDRA UNLEASHED! (${circleTag})`;
    world.feedTimer = 2.5;
  }

  // Orbiting Battlesphere bonus follow-up bolt whenever casting an offensive spell!
  if (spell.role === 'attack' && hasStatus(p, 'battlesphere')) {
    const sphereDmg = Math.max(16, Math.round(22 + p.stats.int * 1.15));
    spawnProjectile(
      world, true, 'magicDart',
      originX, originY + 0.35, originZ,
      fwdX, fwdY, fwdZ, 30, sphereDmg, 0, undefined, undefined, events,
      { homing: true, ignoreEv: true, ignoreAcRatio: 0.4 },
    );
  }

  return true;
}

export function equipQuickItem(world: SimWorld, itemId: string | null): boolean {
  const p = world.player;
  if (!itemId) {
    p.equipment.equippedQuickItemId = null;
    return true;
  }
  const def = getItemDef(itemId);
  if (
    !def ||
    (def.category !== 'potion' &&
      def.category !== 'scroll' &&
      def.category !== 'wand' &&
      def.category !== 'throwable' &&
      def.category !== 'evocable')
  ) {
    return false;
  }
  const hasEntry = p.inventory.some((e) => e.itemId === itemId && e.quantity > 0);
  if (!hasEntry) return false;
  p.equipment.equippedQuickItemId = itemId;
  world.feedText = `[E] BOUND: ${def.name.toUpperCase()}`;
  world.feedTimer = 2.0;
  return true;
}

export function useConsumableItem(world: SimWorld, itemId: string, events: SimEvent[]): boolean {
  const def = getItemDef(itemId);
  const p = world.player;
  if (p.hp <= 0 || world.outcome !== 'none' || world.outcomeDelayTimer > 0) return false;
  if (
    !def ||
    (def.category !== 'potion' &&
      def.category !== 'scroll' &&
      def.category !== 'wand' &&
      def.category !== 'throwable' &&
      def.category !== 'evocable')
  ) {
    return false;
  }
  if (p.actionLockTimer > 0) {
    world.feedText = 'ONE ACTION PER TURN — WAIT A MOMENT!';
    world.feedTimer = 1.1;
    return false;
  }
  if ((p.cooldowns[`item:${itemId}`] ?? 0) > 0) return false;

  // Check +9 enchant cap BEFORE consuming the scroll!
  if (def.effectId === 'enchantWeapon' && p.stats.weaponEnchant >= MAX_ENCHANT_LEVEL) {
    world.feedText = `WEAPON ALREADY AT MAXIMUM +${MAX_ENCHANT_LEVEL} ENCHANT!`;
    world.feedTimer = 2.4;
    return false;
  }
  if (def.effectId === 'enchantArmour' && p.stats.armourEnchant >= MAX_ENCHANT_LEVEL) {
    world.feedText = `ARMOR ALREADY AT MAXIMUM +${MAX_ENCHANT_LEVEL} ENCHANT!`;
    world.feedTimer = 2.4;
    return false;
  }

  // Town Sanctuary Ward: protect peaceful towns from thrown items, offensive/hex scrolls, wands & evocables!
  const isThrownItem =
    def.category === 'throwable' ||
    def.effectId === 'throwRock' ||
    def.effectId === 'throwJavelin' ||
    def.effectId === 'throwBomb' ||
    def.effectId === 'throwNet';
  const isHostileScrollOrWand =
    isThrownItem ||
    def.category === 'wand' ||
    def.category === 'evocable' ||
    def.effectId === 'fear' ||
    def.effectId === 'torment' ||
    def.effectId === 'immolation' ||
    def.effectId === 'silence' ||
    def.effectId === 'summoning' ||
    def.effectId === 'poisonScroll' ||
    def.effectId === 'vulnerability';
  if (
    (world.locationMode === 'town' || world.locationMode === 'tavern') &&
    isHostileScrollOrWand
  ) {
    world.feedText = isThrownItem
      ? 'TOWN WARD FORBIDS THROWN ITEMS HERE'
      : 'TOWN WARD FORBIDS HOSTILE SCROLLS, WANDS & EVOCABLES HERE';
    world.feedTimer = 2.4;
    return false;
  }

  const entry = p.inventory.find((e) => e.itemId === itemId && e.quantity > 0);
  if (!entry) return false;

  if (def.category === 'evocable') {
    const ch = getEvocableCharges(p, itemId);
    if (ch.current <= 0) {
      world.feedText = 'DEPLETED';
      world.feedTimer = 2.0;
      return false;
    }
    p.evocableCharges![itemId] = ch.current - 1;
    distributeSkillXp(world, 22, events, 'evocations');
  } else {
    if (def.category === 'wand') {
      distributeSkillXp(world, 16, events, 'evocations');
    }
    entry.quantity -= 1;
    if (entry.quantity <= 0) {
      p.inventory = p.inventory.filter((e) => e.quantity > 0);
    }
  }

  const cd = def.cooldown ?? 1.5;
  p.cooldowns[`item:${itemId}`] = cd;
  p.cooldownTotals[`item:${itemId}`] = cd;
  p.actionLockTimer = hasStatus(p, 'haste') ? 0.58 : ACTION_TURN_LOCK_DURATION;
  events.push({ type: 'itemUsed', itemId });

  const fwdX = -Math.sin(p.yaw) * Math.cos(p.pitch);
  const fwdY = Math.sin(p.pitch);
  const fwdZ = -Math.cos(p.yaw) * Math.cos(p.pitch);
  const originX = p.x + fwdX * 0.9;
  const originY = p.y + PLAYER_EYE_HEIGHT - 0.1;
  const originZ = p.z + fwdZ * 0.9;

  switch (def.effectId) {
    case 'heal':
      p.hp = Math.min(p.maxHp, p.hp + 20);
      p.statuses = p.statuses.filter((s) => s.positive);
      applyStatus(p, 'antidoteWard', 20.0);
      recomputePlayerStats(p);
      world.feedText = 'QUAFFED CURING (ALL AILMENTS PURGED · +20s WARD · +20 HP)';
      break;
    case 'healWounds':
      p.hp = Math.min(p.maxHp, p.hp + 140);
      recomputePlayerStats(p);
      world.feedText = 'QUAFFED HEAL WOUNDS (+140 HP!!)';
      break;
    case 'antidote':
      p.statuses = p.statuses.filter((s) => s.id !== 'poison' && s.id !== 'toxic');
      applyStatus(p, 'antidoteWard', 25.0);
      p.hp = Math.min(p.maxHp, p.hp + 20);
      recomputePlayerStats(p);
      world.feedText = 'ANTIDOTE: VENOM & TOXIC BLIGHT PURGED (+25s WARD)!';
      break;
    case 'purifyTincture':
      p.statuses = p.statuses.filter((s) => s.positive);
      applyStatus(p, 'antidoteWard', 18.0);
      p.hp = Math.min(p.maxHp, p.hp + 38);
      recomputePlayerStats(p);
      world.feedText = 'PURIFYING TINCTURE: ALL AFFLICTIONS CLEANSED (+38 HP)!';
      break;
    case 'panacea':
      p.statuses = p.statuses.filter((s) => s.positive);
      applyStatus(p, 'antidoteWard', 35.0);
      applyStatus(p, 'resistance', 16.0);
      p.hp = Math.min(p.maxHp, p.hp + 100);
      recomputePlayerStats(p);
      world.feedText = 'ELIXIR OF PANACEA: FULL CLEANSE +100 HP + WARD!';
      break;
    case 'haste':
      applyStatus(p, 'haste', 16.0);
      world.feedText = 'HASTE SURGES THROUGH YOU!';
      break;
    case 'might':
      applyStatus(p, 'might', 18.0);
      recomputePlayerStats(p);
      world.feedText = 'MIGHTY STRENGTH (+7 STR)';
      break;
    case 'brilliance':
      applyStatus(p, 'brilliance', 18.0);
      recomputePlayerStats(p);
      world.feedText = 'ARCANE BRILLIANCE (+8 INT)';
      break;
    case 'berserk':
      p.hp = Math.min(p.maxHp, p.hp + 40);
      applyStatus(p, 'berserk', 14.0);
      recomputePlayerStats(p);
      world.feedText = 'BERSERK RAGE (+7 STR · +MR)!';
      break;
    case 'resistance':
      applyStatus(p, 'resistance', 22.0);
      recomputePlayerStats(p);
      world.feedText = 'RESISTANCE (+65 MR · -45% ALL DMG)!';
      break;
    case 'teleport': {
      const roomsSorted = [...world.dungeon.rooms].sort((a, b) => {
        const da = Math.hypot(a.centerX - p.x, a.centerZ - p.z);
        const db = Math.hypot(b.centerX - p.x, b.centerZ - p.z);
        return db - da;
      });
      const dest = roomsSorted[Math.min(2, roomsSorted.length - 1)] ?? roomsSorted[0];
      if (dest) {
        p.x = dest.centerX;
        p.z = dest.centerZ;
        p.y = sampleFloorHeight(world.dungeon, p.x, p.z);
        p.vy = 0;
        p.grounded = true;
        p.dodgeFrameTimer = 0.6;
      }
      world.feedText = 'TELEPORTED ACROSS THE FLOOR!';
      break;
    }
    case 'blink':
      performBlink(world, 12.5);
      world.feedText = 'SCROLL OF BLINKING — PHASE DASH!';
      break;
    case 'immolation': {
      let primed = 0;
      for (const e of world.enemies) {
        if (e.aiState === 'dead') continue;
        const dist = Math.hypot(e.x - p.x, e.z - p.z);
        if (dist <= 13.0) {
          e.volatileTimer = 14.0;
          primed++;
          const dx = (e.x - p.x) / Math.max(0.1, dist);
          const dz = (e.z - p.z) / Math.max(0.1, dist);
          applyDamageToEnemy(world, e, 64, 'fire', false, false, 0.85, dx * 8.5, dz * 8.5, events);
        }
      }
      world.cameraTrauma = 0.78;
      events.push({
        type: 'projectileImpact',
        kind: 'fireball',
        x: p.x,
        y: p.y + 1.2,
        z: p.z,
        color: 0xff5a1f,
        splash: true,
      });
      world.feedText = `IMMOLATION! ${primed} FOES PRIMED TO CHAIN-DETONATE!`;
      break;
    }
    case 'fear': {
      let scared = 0;
      for (const e of world.enemies) {
        if (e.aiState === 'dead') continue;
        const dist = Math.hypot(e.x - p.x, e.z - p.z);
        if (dist <= 16.0 && !e.isGiga) {
          e.fearTimer = 9.5;
          e.aiState = 'fleeing';
          scared++;
        }
      }
      world.feedText = `SCROLL OF FEAR — ${scared} FOES FLEE IN TERROR!`;
      break;
    }
    case 'torment': {
      let hitCount = 0;
      for (const e of world.enemies) {
        if (e.aiState === 'dead' || e.hp <= 1 || e.isGiga || e.archetype === 'gigaDread') continue;
        const dist = Math.hypot(e.x - p.x, e.z - p.z);
        if (dist <= 24.0) {
          const halfLoss = Math.max(1, Math.floor(e.hp * 0.5));
          e.hp = Math.max(1, e.hp - halfLoss);
          e.hurtFlash = 1.0;
          hitCount++;
          events.push({
            type: 'enemyHit',
            enemyId: e.id,
            damage: halfLoss,
            aerialCrit: false,
            counterHit: false,
            stunned: false,
            element: 'shadow',
            x: e.x,
            y: e.y + e.height * 0.6,
            z: e.z,
          });
        }
      }
      world.cameraTrauma = 0.82;
      world.feedText = `TORMENT HALVED HP OF ${hitCount} FOES!!`;
      break;
    }
    case 'silence': {
      let silenced = 0;
      for (const e of world.enemies) {
        if (e.aiState === 'dead') continue;
        const dist = Math.hypot(e.x - p.x, e.z - p.z);
        if (dist <= 18.0) {
          e.silenceTimer = 15.0;
          if (e.aiState === 'cast') e.aiState = 'pursue';
          silenced++;
        }
      }
      world.feedText = `SILENCE — ${silenced} FOES MUTED FOR 15s!`;
      break;
    }
    case 'summoning': {
      // Summons 3 real allied guardians with randomized monster sprites!
      const kinds: SummonAllyKind[] = ['spectralKnight', 'ironGolem', 'ashHound'];
      const randomSprites = pickRandomSummonSprites(3);
      const fwdFlatX = -Math.sin(p.yaw);
      const fwdFlatZ = -Math.cos(p.yaw);
      const rightFlatX = Math.cos(p.yaw);
      const rightFlatZ = -Math.sin(p.yaw);
      const offsets: [number, number][] = [
        [fwdFlatX * 2.2 - rightFlatX * 1.4, fwdFlatZ * 2.2 - rightFlatZ * 1.4],
        [fwdFlatX * 2.6, fwdFlatZ * 2.6],
        [fwdFlatX * 2.2 + rightFlatX * 1.4, fwdFlatZ * 2.2 + rightFlatZ * 1.4],
      ];
      for (let s = 0; s < 3; s++) {
        spawnSummonedAlly(
          world,
          kinds[s],
          p.x + offsets[s][0],
          p.z + offsets[s][1],
          36,
          events,
          randomSprites[s],
        );
      }
      world.feedText = 'SUMMONED 3 ALLIED MONSTERS TO FIGHT BY YOUR SIDE!';
      break;
    }
    case 'enchantWeapon': {
      p.stats.weaponEnchant = Math.min(MAX_ENCHANT_LEVEL, p.stats.weaponEnchant + 1);
      recomputePlayerStats(p);
      world.feedText = `WEAPON ENCHANTED TO +${p.stats.weaponEnchant} / +${MAX_ENCHANT_LEVEL}!`;
      break;
    }
    case 'enchantArmour': {
      p.stats.armourEnchant = Math.min(MAX_ENCHANT_LEVEL, p.stats.armourEnchant + 1);
      recomputePlayerStats(p);
      p.hp = Math.min(p.maxHp, p.hp + 8);
      world.feedText = `ARMOR ENCHANTED TO +${p.stats.armourEnchant} / +${MAX_ENCHANT_LEVEL}! (+AC · +HP)`;
      break;
    }
    case 'wandAcid': {
      spawnProjectile(
        world, true, 'acidGlob', originX, originY, originZ,
        fwdX, fwdY, fwdZ, 30, Math.round(52 + p.stats.spellPower * 0.24 + p.stats.destroyerRank * 6), 1.8, undefined, undefined, events,
        { corrodeAc: true },
      );
      world.feedText = 'WAND OF ACID!';
      break;
    }
    case 'wandIceblast': {
      spawnProjectile(
        world, true, 'iceblast', originX, originY, originZ,
        fwdX, fwdY, fwdZ, 26, Math.round(64 + p.stats.spellPower * 0.28 + p.stats.destroyerRank * 7), 5.5, undefined, undefined, events,
        { ignoreEv: true },
      );
      world.feedText = 'WAND OF ICEBLAST!';
      break;
    }
    case 'wandMindburst': {
      spawnProjectile(
        world, true, 'mindburst', originX, originY, originZ,
        fwdX, fwdY, fwdZ, 32, Math.round(58 + p.stats.spellPower * 0.25 + p.stats.destroyerRank * 6), 3.2, undefined, undefined, events,
        { stunDuration: 2.4 },
      );
      world.feedText = 'WAND OF MINDBURST!';
      break;
    }
    case 'throwRock': {
      const dmg = Math.round(18 + p.stats.str * 1.15 + p.stats.dex * 0.45);
      spawnProjectile(
        world, true, 'thrownRock', originX, originY, originZ,
        fwdX, fwdY + 0.04, fwdZ, 31, dmg, 0, undefined, undefined, events,
        { stunDuration: 0.45 },
      );
      world.feedText = `THREW ROCK (${dmg})`;
      break;
    }
    case 'throwJavelin': {
      const dmg = Math.round(34 + p.stats.str * 1.65 + p.stats.dex * 0.9);
      spawnProjectile(
        world, true, 'thrownJavelin', originX, originY, originZ,
        fwdX, fwdY + 0.02, fwdZ, 39, dmg, 0, undefined, undefined, events,
        { piercing: true, stunDuration: 0.6 },
      );
      world.feedText = `HURLED IRON JAVELIN (${dmg})`;
      break;
    }
    case 'throwBomb': {
      const dmg = Math.round(62 + p.stats.int * 1.4 + p.stats.dex * 0.8);
      spawnProjectile(
        world, true, 'thrownBomb', originX, originY, originZ,
        fwdX, fwdY + 0.08, fwdZ, 24, dmg, 4.5, undefined, undefined, events,
        { stunDuration: 1.15 },
      );
      world.feedText = 'THREW ASH-BOMB!';
      break;
    }
    case 'mapping': {
      for (let i = 0; i < world.explored.length; i++) {
        if (!world.dungeon.tiles[i].solid) {
          world.explored[i] = 1;
        }
      }
      for (const r of world.dungeon.rooms) {
        world.discoveredRooms.add(r.id);
      }
      world.feedText = 'MAGIC MAPPING: ENTIRE FLOOR REVEALED!';
      break;
    }
    case 'magicPotion': {
      for (const c of ALL_SPELL_CIRCLES) {
        if (p.maxSpellSlots[c] > 0) {
          p.spellSlots[c] = Math.min(p.maxSpellSlots[c], (p.spellSlots[c] ?? 0) + 2);
        }
      }
      syncDerivedSpellCharges(p);
      world.feedText = 'POTION OF MAGIC: RESTORED +2 SPELL SLOTS TO ALL CIRCLES!';
      break;
    }
    case 'invisibility': {
      applyStatus(p, 'invisibility', 20.0);
      recomputePlayerStats(p);
      world.feedText = 'QUAFFED INVISIBILITY (+14 EV · STEALTH AMBUSH READY)!';
      break;
    }
    case 'lignification': {
      applyStatus(p, 'lignification', 14.0);
      p.hp = Math.min(p.maxHp + 45, p.hp + 45);
      recomputePlayerStats(p);
      world.feedText = 'TREE FORM (+20 AC · +45 HP · ROOTED IN PLACE)!';
      break;
    }
    case 'cancellation': {
      p.statuses = [];
      const purged = removeBadMutation(p);
      recomputePlayerStats(p);
      world.feedText = purged ? 'CANCELLATION: ALL STATUSES & BAD MUTATION PURGED!' : 'CANCELLATION: ALL STATUS EFFECTS CLEARED!';
      break;
    }
    case 'attraction': {
      let pulled = 0;
      for (const e of world.enemies) {
        if (e.aiState === 'dead' || e.isBoss || e.isGiga) continue;
        const dist = Math.hypot(e.x - p.x, e.z - p.z);
        if (dist > 3.5 && dist <= 16) {
          e.x = p.x + ((e.x - p.x) / dist) * 3.0;
          e.z = p.z + ((e.z - p.z) / dist) * 3.0;
          e.vulnerableTimer = Math.max(e.vulnerableTimer, 4.0);
          pulled++;
        }
      }
      world.feedText = `ATTRACTION: PULLED ${pulled} FOES INTO MELEE RANGE!`;
      break;
    }
    case 'enlightenment': {
      applyStatus(p, 'enlightenment', 20.0);
      recomputePlayerStats(p);
      world.feedText = 'ENLIGHTENMENT (+6 INT · +6 EV · +45 MR · LEAP)!';
      break;
    }
    case 'ambrosia': {
      p.hp = Math.min(p.maxHp, p.hp + 25);
      applyStatus(p, 'ambrosia', 8.0);
      applyStatus(p, 'confuse', 4.0);
      for (const c of ALL_SPELL_CIRCLES) {
        if (p.maxSpellSlots[c] > 0) p.spellSlots[c] = Math.min(p.maxSpellSlots[c], (p.spellSlots[c] ?? 0) + 2);
      }
      syncDerivedSpellCharges(p);
      recomputePlayerStats(p);
      world.feedText = 'AMBROSIA: +25 HP, RAPID REGEN & +2 CHARGES PER SPELL CIRCLE (DIZZY HAZE)!';
      break;
    }
    case 'mutation': {
      const purged = removeBadMutation(p);
      const gained = grantRandomMutation(p, world.stats.elapsedTime * 131 + p.hp * 19, true);
      recomputePlayerStats(p);
      world.feedText = gained
        ? `MUTATED: GAINED ${gained.name.toUpperCase()}${purged ? ' (BAD MUTATION PURGED)' : ''}!`
        : 'QUAFFED MUTATION — GENOME STABILIZED!';
      break;
    }
    case 'experience': {
      grantXp(world, 380, events);
      distributeSkillXp(world, 420, events);
      world.feedText = 'POTION OF EXPERIENCE: MASSIVE XP & SKILL SURGE!';
      break;
    }
    case 'identify': {
      distributeSkillXp(world, 60, events, 'evocations');
      world.feedText = 'SCROLL OF IDENTIFY: ALL GEAR SECRETS REVEALED (+EVOCATIONS XP)!';
      break;
    }
    case 'noise': {
      for (const e of world.enemies) {
        if (e.aiState !== 'dead') {
          e.aiState = 'pursue';
          e.lastKnownPlayerX = p.x;
          e.lastKnownPlayerZ = p.z;
        }
      }
      world.feedText = 'SCROLL OF NOISE — ECHOES ROAR ACROSS THE FLOOR!';
      break;
    }
    case 'fog': {
      applyStatus(p, 'fogCloud', 14.0);
      applyStatus(p, 'repelMissiles', 14.0);
      recomputePlayerStats(p);
      world.feedText = 'SCROLL OF FOG: DENSE MIST (+10 EV · MISSILE COVER)!';
      break;
    }
    case 'vulnerability': {
      let count = 0;
      for (const e of world.enemies) {
        if (e.aiState !== 'dead' && Math.hypot(e.x - p.x, e.z - p.z) <= 18) {
          e.mr = Math.max(0, Math.round(e.mr * 0.5));
          e.vulnerableTimer = Math.max(e.vulnerableTimer, 12.0);
          count++;
        }
      }
      world.feedText = `VULNERABILITY: HALVED WILLPOWER OF ${count} FOES!`;
      break;
    }
    case 'brandWeapon': {
      const brands = ['flaming', 'freezing', 'electrocution', 'venom', 'draining', 'vampirism', 'heavy', 'spectral', 'holyWrath'] as const;
      const picked = brands[Math.floor(world.stats.elapsedTime * 7 + p.hp) % brands.length];
      p.stats.weaponBrandOverride = picked;
      recomputePlayerStats(p);
      world.feedText = `WEAPON BRANDED WITH ${WEAPON_BRAND_META[picked].label.toUpperCase()}!`;
      break;
    }
    case 'acquirement': {
      const depth = world.dungeon.depth;
      const tierPool =
        depth <= 2 && p.stats.xl < 5
          ? ['flamingScimitar', 'freezingBlade', 'chainMail', 'kiteShield', 'ringSlaying', 'ringEvasion', 'bootsRunning', 'cloakMr']
          : depth <= 5 && p.stats.xl < 8
            ? ['stormExecutioner', 'plateOfMight', 'towerShield', 'drainingEveningstar', 'cathedralHalberd', 'archmageRobe', 'wingedGreathelm', 'ringWillpower']
            : DCSS_ARTIFACT_POOL;
      const pool = tierPool.filter((id) => ITEMS[id]);
      const chosen = pool[Math.floor(world.stats.elapsedTime * 23 + p.stats.xl * 11) % pool.length] ?? 'flamingScimitar';
      addItemToInventory(p, chosen, 1);
      world.feedText = `★ ACQUIREMENT BESTOWED: ${ITEMS[chosen].name.toUpperCase()}!`;
      break;
    }
    case 'butterflies': {
      for (let i = 0; i < 3; i++) {
        spawnSummonedAlly(world, 'ashHound', p.x + (i - 1) * 1.4, p.z + 1.5, 16, events);
      }
      world.feedText = 'SCROLL OF BUTTERFLIES: 3 DECOY GUARDIANS BLOCK PURSUERS!';
      break;
    }
    case 'poisonScroll': {
      let hit = 0;
      for (const e of world.enemies) {
        if (e.aiState !== 'dead' && Math.hypot(e.x - p.x, e.z - p.z) <= 13) {
          e.poisonTimer = Math.max(e.poisonTimer, 10.0);
          applyDamageToEnemy(world, e, 24, 'venom', false, false, 0.25, 0, 0, events, 0.4);
          hit++;
        }
      }
      world.feedText = `SCROLL OF POISON: VENOM CLOUDS ENGULFED ${hit} FOES!`;
      break;
    }
    case 'amnesia': {
      if (p.knownSpells.length > 0) {
        const lastSpell = p.knownSpells[p.knownSpells.length - 1];
        forgetSpell(world, lastSpell);
      } else {
        replenishSpellSlots(p);
        world.feedText = 'SCROLL OF AMNESIA: NO MEMORIZED SPELLS TO FORGET.';
      }
      break;
    }
    case 'wandFlame': {
      const evo = p.skills?.evocations?.level ?? 0;
      spawnProjectile(world, true, 'fireball', originX, originY, originZ, fwdX, fwdY, fwdZ, 30, Math.round(36 + evo * 4), 1.8, undefined, undefined, events);
      world.feedText = 'WAND OF FLAME!';
      break;
    }
    case 'wandLight': {
      const evo = p.skills?.evocations?.level ?? 0;
      spawnProjectile(world, true, 'magicDart', originX, originY, originZ, fwdX, fwdY, fwdZ, 36, Math.round(44 + evo * 4.5), 1.5, undefined, undefined, events, { ignoreAcRatio: 0.65 });
      world.feedText = 'WAND OF LIGHT!';
      break;
    }
    case 'wandQuicksilver': {
      const evo = p.skills?.evocations?.level ?? 0;
      spawnProjectile(world, true, 'magicDart', originX, originY, originZ, fwdX, fwdY, fwdZ, 38, Math.round(52 + evo * 5), 0, undefined, undefined, events, { ignoreAcRatio: 0.75 });
      world.feedText = 'WAND OF QUICKSILVER — DISPELLED & BLASTED!';
      break;
    }
    case 'wandPolymorph':
    case 'wandCharming':
    case 'wandParalysis':
    case 'wandRoots':
    case 'wandWarping': {
      const target = findCrosshairEnemy(world, 22);
      if (target && !target.isGiga) {
        if (def.effectId === 'wandParalysis') {
          target.petrifyTimer = Math.max(target.petrifyTimer, 6.5);
          target.aiState = 'petrified';
        } else if (def.effectId === 'wandCharming' || def.effectId === 'wandPolymorph') {
          target.confuseTimer = Math.max(target.confuseTimer, 8.5);
          target.aiState = 'confused';
        } else if (def.effectId === 'wandRoots') {
          target.slowTimer = Math.max(target.slowTimer, 10.0);
          applyDamageToEnemy(world, target, 28, 'venom', false, false, 0.5, 0, 0, events, 0.4);
        } else {
          target.x += fwdX * 6;
          target.z += fwdZ * 6;
          target.vulnerableTimer = Math.max(target.vulnerableTimer, 6.0);
        }
        world.feedText = `${def.name.toUpperCase()} HIT ${target.name.toUpperCase()}!`;
      } else {
        world.feedText = `${def.name.toUpperCase()} — NO TARGET IN SIGHT`;
      }
      break;
    }
    case 'wandDigging': {
      performBlink(world, 9.0);
      world.feedText = 'WAND OF DIGGING — CARVED SHORTCUT FORWARD!';
      break;
    }
    case 'throwBoomerang': {
      const dmg = Math.round(28 + p.stats.dex * 1.45 + (p.skills?.ranged?.level ?? 0) * 2.2);
      spawnProjectile(world, true, 'thrownRock', originX, originY, originZ, fwdX, fwdY + 0.02, fwdZ, 34, dmg, 0, undefined, undefined, events, { piercing: true });
      addItemToInventory(p, itemId, 1); // Boomerang returns!
      world.feedText = `THREW BOOMERANG (${dmg} · RETURNED!)`;
      break;
    }
    case 'throwSilverJavelin': {
      const dmg = Math.round(48 + p.stats.str * 1.9 + p.stats.dex * 1.0);
      spawnProjectile(world, true, 'thrownJavelin', originX, originY, originZ, fwdX, fwdY + 0.02, fwdZ, 42, dmg, 0, undefined, undefined, events, { piercing: true, ignoreAcRatio: 0.45, stunDuration: 0.7 });
      world.feedText = `HURLED SILVER JAVELIN (${dmg})!`;
      break;
    }
    case 'throwLargeRock': {
      const dmg = Math.round(58 + p.stats.str * 2.4);
      spawnProjectile(world, true, 'thrownRock', originX, originY, originZ, fwdX, fwdY + 0.05, fwdZ, 26, dmg, 2.5, undefined, undefined, events, { stunDuration: 1.4 });
      world.feedText = `HEAVED LARGE ROCK (${dmg})!`;
      break;
    }
    case 'throwNet': {
      const target = findCrosshairEnemy(world, 16);
      if (target && !target.isGiga) {
        target.petrifyTimer = Math.max(target.petrifyTimer, 4.8);
        target.slowTimer = Math.max(target.slowTimer, 8.0);
        target.aiState = 'petrified';
        world.feedText = `TRAPPED ${target.name.toUpperCase()} IN THROWING NET (STAB READY)!`;
      } else {
        world.feedText = 'THROWING NET MISSED!';
      }
      break;
    }
    case 'evokePhial':
    case 'evokeLightningRod':
    case 'evokeTremorstones':
    case 'evokeCondenserVane':
    case 'evokeGravitas': {
      const evo = p.skills?.evocations?.level ?? 0;
      const dmg = Math.round(44 + evo * 5.2 + p.stats.int * 1.2);
      const elem: WeaponElement =
        def.effectId === 'evokeLightningRod'
          ? 'shock'
          : def.effectId === 'evokePhial'
            ? 'frost'
            : def.effectId === 'evokeCondenserVane'
              ? 'venom'
              : 'arcane';
      let hit = 0;
      for (const e of world.enemies) {
        if (e.aiState === 'dead' || e.hp <= 0) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) <= 13.5) {
          applyDamageToEnemy(world, e, dmg, elem, false, false, 0.75, 0, 0, events, 0.55);
          if (def.effectId === 'evokePhial') e.silenceTimer = Math.max(e.silenceTimer, 6.0);
          if (def.effectId === 'evokeCondenserVane') e.confuseTimer = Math.max(e.confuseTimer, 5.0);
          hit++;
        }
      }
      world.cameraTrauma = 0.55;
      world.feedText = `EVOKED ${def.name.toUpperCase()} — STRUCK ${hit} FOES (${dmg})!`;
      break;
    }
    case 'evokeBoxOfBeasts':
    case 'evokePhantomMirror':
    case 'evokeHornOfGeryon':
    case 'evokeSackOfSpiders': {
      const kind: SummonAllyKind =
        def.effectId === 'evokeHornOfGeryon'
          ? 'lesserDemon'
          : def.effectId === 'evokePhantomMirror'
            ? 'spectralKnight'
            : def.effectId === 'evokeBoxOfBeasts'
              ? 'berserkBear'
              : 'ashHound';
      const count = def.effectId === 'evokeSackOfSpiders' ? 3 : 1;
      for (let i = 0; i < count; i++) {
        spawnSummonedAlly(world, kind, p.x + fwdX * 2.2 + (i - 0.5) * 1.3, p.z + fwdZ * 2.2, 30, events);
      }
      world.feedText = `EVOKED ${def.name.toUpperCase()} — SUMMONED ${count} ALLY!`;
      break;
    }
    case 'evokeCrystalBall': {
      replenishSpellSlots(p);
      applyStatus(p, 'brilliance', 12.0);
      recomputePlayerStats(p);
      world.feedText = 'EVOKED CRYSTAL BALL OF ENERGY — SPELL CIRCLES RESTORED!';
      break;
    }
  }
  world.feedTimer = 2.8;
  return true;
}

function beginWeaponAction(
  world: SimWorld,
  kind: SwingKind,
  events: SimEvent[],
): void {
  const player = world.player;
  const spec = SWING_SPECS[kind];
  const weapon = getWeaponDef(player);

  // Mandatory ammo gate for ranged weapons!
  if (weapon.ranged) {
    const ammoNeeded = weapon.ammoCost ?? 1;
    if (player.ammo < ammoNeeded) {
      player.sword.lastActionLabel = 'OUT OF AMMO';
      world.feedText = 'OUT OF AMMO — BUY ARROWS/BOLTS AT ARMORY OR SWITCH WEAPON!';
      world.feedTimer = 2.2;
      events.push({ type: 'outOfAmmo' });
      return;
    }
  }

  const speed = getPlayerWeaponSpeedFactor(player, weapon, spec);

  player.sword.stage = 'windup';
  player.sword.kind = kind;
  player.sword.timer = 0;
  player.sword.stageDuration = (weapon.ranged ? 0.12 : spec.windup) / speed;
  player.sword.hasDealtDamage = false;
  player.sword.lastActionLabel = weapon.ranged
    ? `${weapon.shortLabel.toUpperCase()} (${player.ammo})`
    : weapon.cleave
      ? `${spec.label} · 360° CLEAVE`
      : weapon.weaponClass === 'dagger'
        ? `${spec.label} · STAB`
        : weapon.weaponClass === 'sword'
          ? `${spec.label} · RIPOSTE`
          : weapon.weaponClass === 'club'
            ? `${spec.label} · CRUSH`
            : weapon.weaponClass === 'polearm'
              ? `${spec.label} · REACH`
              : spec.label;

  if (kind === 'slashRight' || kind === 'slashLeft') {
    player.sword.comboToggle = kind === 'slashRight';
  }
  events.push({ type: 'swing', kind, weaponClass: weapon.weaponClass ?? 'sword' });
}

function fireRangedWeapon(world: SimWorld, events: SimEvent[]): void {
  const p = world.player;
  const weapon = getWeaponDef(p);
  const ammoCost = weapon.ammoCost ?? 1;
  if (p.ammo < ammoCost) {
    events.push({ type: 'outOfAmmo' });
    return;
  }
  p.ammo = Math.max(0, p.ammo - ammoCost);

  // Calibrated ranged scaling: crisp kiting & sniping power balanced beside melee steel & spells
  const dexMult = 1 + (p.stats.dex - 10) * 0.045;
  const rangedMult = 1 + p.stats.rangedSkill * 0.045;
  const destroyerMult = 1 + (p.stats.destroyerRank - 1) * 0.065;
  const dexCritChance = clamp((p.stats.dex - 10) * 0.024, 0, 0.34);
  const roll = ((world.stats.elapsedTime * 719 + world.nextProjectileId * 29) % 100) / 100;
  const isCrit = roll < dexCritChance;
  const baseDmg = (weapon.damage ?? 16) * 1.18 + p.stats.weaponEnchant * 4;
  const dmg = Math.round(
    baseDmg * dexMult * rangedMult * destroyerMult * (hasStatus(p, 'might') ? 1.18 : 1.0) * (isCrit ? 1.36 : 1.0),
  );

  const yaw = p.yaw;
  const fwdX = -Math.sin(yaw) * Math.cos(p.pitch);
  const fwdY = Math.sin(p.pitch);
  const fwdZ = -Math.cos(yaw) * Math.cos(p.pitch);
  const originX = p.x + fwdX * 0.85;
  const originY = p.y + PLAYER_EYE_HEIGHT - 0.1;
  const originZ = p.z + fwdZ * 0.85;
  spawnProjectile(
    world,
    true,
    weapon.projectileKind ?? 'arrow',
    originX,
    originY,
    originZ,
    fwdX,
    fwdY,
    fwdZ,
    weapon.projectileSpeed ?? 30,
    dmg,
    0,
    weapon.element === 'venom' ? 'poison' : undefined,
    weapon.element === 'venom' ? 5.0 : undefined,
    events,
    { piercing: weapon.weaponClass === 'crossbow' },
  );
  if (p.ammo === 0) {
    world.feedText = 'QUIVER EMPTY — SWITCH TO MELEE OR RESTOCK AMMO!';
    world.feedTimer = 2.6;
  }
}

function maybeTriggerLongBladeRiposte(
  world: SimWorld,
  attacker: EnemyState | undefined,
  events: SimEvent[],
): boolean {
  if (!attacker || attacker.aiState === 'dead' || attacker.hp <= 0) return false;
  const player = world.player;
  const weapon = getWeaponDef(player);
  if (weapon.weaponClass !== 'sword' || weapon.ranged) return false;
  const dist = Math.hypot(attacker.x - player.x, attacker.z - player.z);
  if (dist > (weapon.reach ?? 3.4) + attacker.radius + 0.55) return false;
  const longLvl = player.skills?.longBlades?.level ?? 0;
  const riposteChance = clamp(0.32 + longLvl * 0.025, 0.32, 0.68);
  const roll = ((world.stats.elapsedTime * 641 + attacker.id * 37) % 100) / 100;
  if (roll >= riposteChance) return false;

  const baseDmg = ((weapon.damage ?? 26) * 1.36 + player.stats.weaponEnchant * 5) * 0.78;
  const statMult = 1 + ((player.stats.str * 0.55 + player.stats.dex * 0.45) - 10) * 0.056;
  const skillMult = (1 + (player.skills?.fighting?.level ?? 0) * 0.03) * (1 + longLvl * 0.048);
  const riposteDmg = Math.max(10, Math.round(baseDmg * statMult * skillMult));
  const kdx = (attacker.x - player.x) / Math.max(0.1, dist);
  const kdz = (attacker.z - player.z) / Math.max(0.1, dist);
  applyDamageToEnemy(
    world,
    attacker,
    riposteDmg,
    weapon.element ?? 'iron',
    false,
    true,
    0.35,
    kdx * 4.5,
    kdz * 4.5,
    events,
  );
  world.feedText = `RIPOSTE COUNTER! (${riposteDmg} DMG)`;
  world.feedTimer = 1.6;
  return true;
}

type PlayerDamageElement = 'fire' | 'cold' | 'neg' | 'poison' | 'elec' | 'corr';

function inferProjectileDamageElement(kind: ProjectileState['kind']): PlayerDamageElement | undefined {
  switch (kind) {
    case 'fireball':
      return 'fire';
    case 'frostShard':
    case 'iceblast':
      return 'cold';
    case 'lightningBolt':
      return 'elec';
    case 'venomBolt':
    case 'acidGlob':
      return kind === 'acidGlob' ? 'corr' : 'poison';
    case 'painBolt':
      return 'neg';
    default:
      return undefined;
  }
}

function hurtPlayer(
  world: SimWorld,
  rawDamage: number,
  isRanged: boolean,
  statusOnHit: StatusEffectId | undefined,
  statusDuration: number | undefined,
  hexPower: number,
  events: SimEvent[],
  attacker?: EnemyState,
  damageElement?: PlayerDamageElement,
): void {
  const player = world.player;
  if (player.hp <= 0 || world.outcome !== 'none' || world.outcomeDelayTimer > 0) return;

  // 0. Blink Phase-Dash Invulnerability Frames!
  if (player.dodgeFrameTimer > 0) {
    world.feedText = 'PHASE DODGED!';
    world.feedTimer = 1.1;
    events.push({ type: 'playerHurt', damage: 0, blocked: false, evaded: true });
    return;
  }

  // 1. Reflection (Amulet/Shield of Reflection) & Repel Missiles!
  if (isRanged && (player.stats.reflectChance ?? 0) > 0) {
    const refRoll = ((world.stats.elapsedTime * 521 + rawDamage * 23) % 100) / 100;
    if (refRoll < (player.stats.reflectChance ?? 0)) {
      if (attacker && attacker.hp > 0 && attacker.aiState !== 'dead') {
        applyDamageToEnemy(world, attacker, Math.round(rawDamage * 0.9), 'arcane', false, false, 0.35, 0, 0, events, 0.4);
      }
      world.feedText = 'MISSILE REFLECTED BACK AT ATTACKER!';
      world.feedTimer = 1.4;
      events.push({ type: 'shieldBlock', x: player.x, y: player.y + 1.2, z: player.z });
      events.push({ type: 'playerHurt', damage: 0, blocked: true, evaded: false });
      return;
    }
  }
  if (isRanged && hasStatus(player, 'repelMissiles')) {
    const rmRoll = ((world.stats.elapsedTime * 613 + rawDamage * 19) % 100) / 100;
    if (rmRoll < 0.65) {
      world.feedText = 'MISSILE REPELLED!';
      world.feedTimer = 1.2;
      events.push({ type: 'playerHurt', damage: 0, blocked: true, evaded: false });
      return;
    }
  }

  // 2. Shield Block check (SH) with diminishing returns per rapid burst
  if (player.stats.sh > 0) {
    const effectiveSh = player.stats.sh / (1 + player.shieldBlockBurst * 0.65);
    const blockChance = clamp(effectiveSh * 0.025, 0.05, 0.44);
    const shRoll = ((world.stats.elapsedTime * 829 + rawDamage * 41) % 100) / 100;
    if (shRoll < blockChance) {
      player.shieldBlockBurst += 1;
      player.shieldBurstResetTimer = 1.25;
      world.stats.shieldBlocks += 1;
      const riposted = !isRanged && maybeTriggerLongBladeRiposte(world, attacker, events);
      if (!riposted) {
        world.feedText = `SHIELD BLOCKED! (SH ${player.stats.sh})`;
        world.feedTimer = 1.3;
      }
      events.push({ type: 'shieldBlock', x: player.x, y: player.y + 1.2, z: player.z });
      events.push({ type: 'playerHurt', damage: 0, blocked: true, evaded: false });
      return;
    }
  }

  // 3. EV Dodge check
  const dodgeChance = clamp(player.stats.ev * 0.015, 0.04, 0.45);
  const dodgeRoll = ((world.stats.elapsedTime * 971 + rawDamage * 31) % 100) / 100;
  if (dodgeRoll < dodgeChance) {
    const riposted = !isRanged && maybeTriggerLongBladeRiposte(world, attacker, events);
    if (!riposted) {
      world.feedText = 'EVADED!';
      world.feedTimer = 1.1;
    }
    events.push({ type: 'playerHurt', damage: 0, blocked: false, evaded: true });
    return;
  }

  // 4. Authentic DCSS variable AC roll + Elemental Resistances (rF/rC/rN/rElec/rCorr/rPois) + Spirit Shield + Harm
  const acRollFrac = 0.28 + (((world.stats.elapsedTime * 613 + rawDamage * 29 + player.hp * 7) % 100) / 100) * 0.64;
  const acMitigation = player.stats.ac * acRollFrac;
  const gdrFloor = isRanged ? 0 : rawDamage * (player.stats.gdr / 100);
  let dmg = Math.max(3, Math.round(rawDamage - Math.max(acMitigation, gdrFloor)));
  const attackerId = attacker?.archetype?.toLowerCase() ?? '';
  const isFireDmg =
    damageElement === 'fire' ||
    statusOnHit === 'burn' ||
    attackerId.includes('fire') ||
    attackerId.includes('pyro') ||
    attackerId.includes('magma');
  const isColdDmg =
    damageElement === 'cold' ||
    (statusOnHit === 'slow' && (attackerId.includes('frost') || attackerId.includes('ice'))) ||
    attackerId.includes('frost') ||
    attackerId.includes('ice');
  const isNegDmg = damageElement === 'neg' || statusOnHit === 'drain';
  const isElecDmg =
    damageElement === 'elec' ||
    attackerId.includes('storm') ||
    attackerId.includes('spark') ||
    attackerId.includes('electric');
  const isCorrDmg = damageElement === 'corr' || statusOnHit === 'corrode';
  const isPoisonDmg = damageElement === 'poison' || statusOnHit === 'poison' || statusOnHit === 'toxic';

  if (isFireDmg) dmg = Math.max(1, Math.round(dmg * resPipToDamageMult(player.stats.fireRes ?? 0)));
  if (isColdDmg) dmg = Math.max(1, Math.round(dmg * resPipToDamageMult(player.stats.coldRes ?? 0)));
  if (isNegDmg) dmg = Math.max(1, Math.round(dmg * resPipToDamageMult(player.stats.negRes ?? 0)));
  if (isElecDmg) dmg = Math.max(1, Math.round(dmg * resPipToDamageMult(player.stats.elecRes ? 1 : 0)));
  if (isCorrDmg) dmg = Math.max(1, Math.round(dmg * resPipToDamageMult(player.stats.corrRes ? 1 : 0)));
  if (isPoisonDmg) dmg = Math.max(1, Math.round(dmg * resPipToDamageMult(player.stats.poisonRes ? 1 : 0)));
  const wornItems = getEquippedItemDefs(player);
  if (wornItems.some((i) => i.spiritShield)) dmg = Math.max(1, Math.round(dmg * 0.82));
  if (wornItems.some((i) => i.harm)) dmg = Math.round(dmg * 1.15);
  if (hasStatus(player, 'vulnerable')) {
    dmg = Math.round(dmg * 1.35);
  }
  if (hasStatus(player, 'resistance')) {
    dmg = Math.max(1, Math.round(dmg * 0.55));
  }

  player.hp = Math.max(0, player.hp - dmg);
  player.hurtFlash = 0.92;
  world.stats.damageTaken += dmg;
  world.cameraTrauma = clamp(world.cameraTrauma + 0.5, 0, 1);

  // Spiny mutation retaliates in melee!
  const spinyRank = getMutationRank(player, 'spiny');
  if (spinyRank > 0 && !isRanged && attacker && attacker.hp > 0 && attacker.aiState !== 'dead') {
    applyDamageToEnemy(world, attacker, 5 * spinyRank, 'iron', false, false, 0, 0, 0, events, 0.3);
  }

  // 5. Refined Magic Resistance (MR), Clarity & Mutagenic check against hostile Hexes!
  let resisted = false;
  if (statusOnHit && statusDuration) {
    const isMental = statusOnHit === 'confuse' || statusOnHit === 'silence' || statusOnHit === 'mesmerised';
    if (isMental && player.stats.clarity) {
      resisted = true;
      world.feedText = `CLARITY BLOCKED ${STATUS_META[statusOnHit].label}!`;
      world.feedTimer = 1.8;
    }
    const isHex =
      statusOnHit === 'confuse' ||
      statusOnHit === 'slow' ||
      statusOnHit === 'corrode' ||
      statusOnHit === 'vulnerable' ||
      statusOnHit === 'silence' ||
      statusOnHit === 'petrify' ||
      statusOnHit === 'mesmerised' ||
      statusOnHit === 'blind' ||
      statusOnHit === 'mutated';
    if (!resisted && isHex) {
      const hexLandChance = computeHexChance(hexPower, player.stats.mr);
      const resistChance = 1 - hexLandChance;
      const mrRoll = ((world.stats.elapsedTime * 431 + rawDamage * 17) % 100) / 100;
      if (mrRoll < resistChance) {
        resisted = true;
        world.feedText = `RESISTED ${STATUS_META[statusOnHit].label} (MR ${player.stats.mrResistPct}%)`;
        world.feedTimer = 1.9;
        events.push({ type: 'hexResisted', target: 'player', status: STATUS_META[statusOnHit].label });
      }
    }
    const isVenom = statusOnHit === 'poison' || statusOnHit === 'toxic';
    if (!resisted && isVenom && (hasStatus(player, 'antidoteWard') || Boolean(player.stats.poisonRes))) {
      resisted = true;
      world.feedText = `POISON RESISTANCE BLOCKED ${STATUS_META[statusOnHit].label}!`;
      world.feedTimer = 1.8;
    }
    if (!resisted && statusOnHit === 'corrode' && Boolean(player.stats.corrRes)) {
      resisted = true;
      world.feedText = 'rCorr BLOCKED CORROSION!';
      world.feedTimer = 1.8;
    }
    if (!resisted) {
      if (statusOnHit === 'mutated') {
        const mutRes = grantRandomMutation(player, world.stats.elapsedTime * 97 + dmg * 13, false);
        if (mutRes?.blockedByZin) {
          world.feedText = 'ZIN SHIELDED YOUR BODY FROM MALMUTATION!';
          world.feedTimer = 2.4;
        } else if (mutRes) {
          world.feedText = `MALMUTATED: GAINED ${mutRes.name.toUpperCase()}!`;
          world.feedTimer = 2.8;
        }
      } else {
        if (statusOnHit === 'drain') {
          player.drainLevel = Math.min(5, (player.drainLevel ?? 0) + 1);
        }
        applyStatus(player, statusOnHit, statusDuration);
      }
      recomputePlayerStats(player);
    }
  }

  events.push({ type: 'playerHurt', damage: dmg, blocked: false, evaded: false, resisted });

  if (player.hp <= 0) {
    const locLabel = getDeathLocationLabel(world);
    world.causeOfDeath = attacker
      ? `Slain by ${attacker.name} on ${locLabel}`
      : isRanged
        ? `Struck down on ${locLabel}`
        : `Fell on ${world.isAmbush ? locLabel : world.currentRoomName || locLabel}`;
    world.outcomeDelayTimer = 0.55;
    events.push({ type: 'playerKilled' });
  }
}

export function getDeathLocationLabel(world: Pick<SimWorld, 'isAmbush' | 'pendingDestination' | 'dungeon'>): string {
  if (world.isAmbush) {
    return world.pendingDestination ? `the Road to ${world.pendingDestination.name}` : 'the Road';
  }
  return `D:${world.dungeon.depth}`;
}

function spawnGigaDread(world: SimWorld, events: SimEvent[]): void {
  const player = world.player;
  const seed = Math.floor(world.dungeon.seed + world.stats.elapsedTime * 100 + 666);
  const tile =
    pickShirenSpawnTile(world.dungeon, player.x, player.z, seed, 20, 42) ??
    pickShirenSpawnTile(world.dungeon, player.x, player.z, seed + 1, 12, 55);
  const sx = tile ? tile.x : world.dungeon.downstairs.x;
  const sy = tile ? tile.y : world.dungeon.downstairs.y;
  const sz = tile ? tile.z : world.dungeon.downstairs.z;
  const yaw = Math.atan2(player.x - sx, player.z - sz);

  const giga = createEnemyFromSpec(
    world.nextEnemyId++,
    'gigaDread',
    sx,
    sy,
    sz,
    yaw,
    world.dungeon.depth,
  );
  giga.lastKnownPlayerX = player.x;
  giga.lastKnownPlayerZ = player.z;
  world.enemies.push(giga);
  world.gigaSpawned = true;
  world.shirenThreatTier = 4;
  world.activeEnemyId = giga.id;
  world.whisperText = 'PALE RECKONER AWAKENS — RUSH TO DOWNSTAIRS!';
  world.whisperTimer = 7.5;
  world.cameraTrauma = 0.85;
  world.stats.enemiesSpawned += 1;

  events.push({ type: 'gigaSpawned', enemy: giga });
  events.push({ type: 'shirenWhisper', text: world.whisperText, tier: 4 });
}

export function stepSimulation(
  world: SimWorld,
  input: SimInput,
  rawDt: number,
): SimEvent[] {
  const dt = clamp(rawDt, 0, 0.05);
  const events: SimEvent[] = [];
  const dungeon = world.dungeon;
  const player = world.player;

  world.cameraTrauma = Math.max(0, world.cameraTrauma - dt * 1.9);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt * 2.8);
  player.dodgeFrameTimer = Math.max(0, player.dodgeFrameTimer - dt);
  player.actionLockTimer = Math.max(0, (player.actionLockTimer ?? 0) - dt);
  if (player.shieldBurstResetTimer > 0) {
    player.shieldBurstResetTimer = Math.max(0, player.shieldBurstResetTimer - dt);
    if (player.shieldBurstResetTimer === 0) player.shieldBlockBurst = 0;
  }

  if (world.feedTimer > 0) {
    world.feedTimer = Math.max(0, world.feedTimer - dt);
    if (world.feedTimer === 0) world.feedText = '';
  }

  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    e.hurtFlash = Math.max(0, e.hurtFlash - dt * 4.5);
    if (e.aiState === 'dead' && e.deathProgress < 1) {
      e.deathProgress = clamp(e.deathProgress + dt / ENEMY_DEATH_DURATION, 0, 1);
    }
  }

  if (world.outcome !== 'none') return events;

  if (world.outcomeDelayTimer > 0) {
    world.outcomeDelayTimer -= dt;
    if (world.outcomeDelayTimer <= 0) {
      world.outcome = 'defeat';
    }
    return events;
  }

  if (world.hitstopTimer > 0) {
    world.hitstopTimer = Math.max(0, world.hitstopTimer - dt);
    return events;
  }

  world.stats.elapsedTime += dt;
  if (world.locationMode === 'dungeon') {
    world.stats.floorTime += dt;
  }
  world.spawnGraceTimer = Math.max(0, world.spawnGraceTimer - dt);

  for (const key of Object.keys(player.cooldowns)) {
    player.cooldowns[key] = Math.max(0, player.cooldowns[key] - dt);
  }

  // Advance continuous world clock (Daggerfall-style day/night progression)
  world.worldHour += dt * WORLD_HOURS_PER_REAL_SEC;
  if (world.worldHour >= 24.0) {
    const extraDays = Math.floor(world.worldHour / 24.0);
    world.worldDay += extraDays;
    world.worldHour = normalizeWorldHour(world.worldHour);
  }

  const hasPurityBoots = Boolean(getItemDef(player.equipment.bootsId)?.poisonResist) || Boolean(player.stats.poisonRes);
  const venomMult = hasStatus(player, 'antidoteWard') ? 0 : hasPurityBoots ? 0.35 : 1.0;
  // Passive HP regeneration (Amulet of Regeneration, Jiyva, Regeneration mutation, Ambrosia)
  if ((player.stats.regenPerSec ?? 0) > 0 && player.hp > 0 && player.hp < player.maxHp) {
    player.hp = Math.min(player.maxHp, player.hp + (player.stats.regenPerSec ?? 0) * dt);
  }
  let statsDirty = false;
  let dotDeathCause = '';
  const locLabelDot = getDeathLocationLabel(world);
  for (let i = player.statuses.length - 1; i >= 0; i--) {
    const st = player.statuses[i];
    if (st.id === 'stealthVeil') continue;
    if (st.id === 'poison' && venomMult > 0) {
      player.hp = Math.max(0, player.hp - 5.2 * venomMult * dt);
      if (player.hp <= 0) dotDeathCause = `Succumbed to Poison on ${locLabelDot}`;
    } else if (st.id === 'toxic' && venomMult > 0) {
      player.hp = Math.max(0, player.hp - 8.6 * venomMult * dt);
      if (player.hp <= 0) dotDeathCause = `Consumed by Toxic Blight on ${locLabelDot}`;
    } else if (st.id === 'bleed') {
      player.hp = Math.max(0, player.hp - 6.8 * dt);
      if (player.hp <= 0) dotDeathCause = `Bled out on ${locLabelDot}`;
    } else if (st.id === 'burn') {
      const fireMult = (hasStatus(player, 'resistance') ? 0.55 : 1.0) * resPipToDamageMult(player.stats.fireRes ?? 0);
      player.hp = Math.max(0, player.hp - 7.5 * fireMult * dt);
      if (player.hp <= 0) dotDeathCause = `Incinerated by Flames on ${locLabelDot}`;
    }
    st.timer -= dt;
    if (st.timer <= 0) {
      const expiredId = st.id;
      player.statuses.splice(i, 1);
      if (expiredId === 'berserk') {
        applyStatus(player, 'berserkExhaust', 6.0);
      }
      statsDirty = true;
    }
  }
  if (statsDirty) recomputePlayerStats(player);
  if (player.hp <= 0 && world.outcomeDelayTimer <= 0 && world.outcome === 'none') {
    world.causeOfDeath = dotDeathCause || `Succumbed to Affliction on ${locLabelDot}`;
    world.outcomeDelayTimer = 0.55;
    events.push({ type: 'playerKilled' });
    return events;
  }

  // 1. Camera Look
  const confuseWobble = hasStatus(player, 'confuse')
    ? Math.sin(world.stats.elapsedTime * 7.5) * 0.45 * dt
    : 0;
  player.yaw = normalizeAngle(player.yaw + input.turnYawDelta + confuseWobble);
  player.pitch = clamp(player.pitch + input.turnPitchDelta, -1.1, 1.1);

  // 2. [E] Use Equipped Quick Item (Rock, Javelin, Bomb, Potion, Scroll, Wand) OR Cast Equipped Spell!
  if (input.castEquippedPressed) {
    const boundItemId = player.equipment.equippedQuickItemId ?? null;
    if (boundItemId) {
      const used = useConsumableItem(world, boundItemId, events);
      if (!used) {
        const hasMore = player.inventory.some((e) => e.itemId === boundItemId && e.quantity > 0);
        if (!hasMore) {
          player.equipment.equippedQuickItemId = null;
          world.feedText = 'DEPLETED';
          world.feedTimer = 2.0;
        }
      } else {
        const remaining = player.inventory.some((e) => e.itemId === boundItemId && e.quantity > 0);
        if (!remaining) {
          player.equipment.equippedQuickItemId = null;
        }
      }
    } else if (player.equipment.equippedSpellId) {
      castSpell(world, player.equipment.equippedSpellId, events);
    } else {
      world.feedText = 'NOTHING BOUND TO [E] — OPEN [C] MENU';
      world.feedTimer = 2.0;
    }
  }

  // 3. Left-Click Hold-to-Attack / Shoot Ranged Weapon (Right-Click disabled!)
  if (input.attackPressed || input.attackHeld) {
    const requestedKind: SwingKind =
      input.attackKind ?? (player.sword.comboToggle ? 'slashLeft' : 'slashRight');
    if (player.sword.stage === 'idle') {
      beginWeaponAction(world, requestedKind, events);
    } else if (player.sword.stage === 'recovery') {
      player.sword.bufferedKind = requestedKind;
      player.sword.bufferTimer = 0.22;
    }
  }

  if (player.sword.bufferTimer > 0) {
    player.sword.bufferTimer = Math.max(0, player.sword.bufferTimer - dt);
    if (player.sword.bufferTimer === 0) player.sword.bufferedKind = null;
  }

  // 4. Balanced Player Movement, Additive Speed Boots & Platforming Jump
  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const rightX = Math.cos(player.yaw);
  const rightZ = -Math.sin(player.yaw);

  const isRootedTree = hasStatus(player, 'lignification') || hasStatus(player, 'petrify');
  let wishX = isRootedTree ? 0 : fwdX * input.forward + rightX * input.strafe;
  let wishZ = isRootedTree ? 0 : fwdZ * input.forward + rightZ * input.strafe;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 0.001) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  const baseRunSpeed = PLAYER_RUN_SPEED + player.stats.speedBonus;
  let speedMult = 1.0;
  if (hasStatus(player, 'haste')) speedMult *= 1.32;
  if (hasStatus(player, 'berserk')) speedMult *= 1.24;
  if (hasStatus(player, 'slow')) speedMult *= 0.65;
  if (player.stealthMode) speedMult *= 0.64;
  if (isRootedTree) speedMult = 0;
  speedMult *= 1 + clamp((player.stats.dex - 12) * 0.008, -0.08, 0.14);
  if (world.locationMode === 'dungeon' && player.grounded) {
    const pTile = getTile(
      world.dungeon,
      worldToGrid(player.x, world.dungeon.gridSize, world.dungeon.tileSize),
      worldToGrid(player.z, world.dungeon.gridSize, world.dungeon.tileSize),
    );
    if (pTile && pTile.topographyRole === 'trench' && (pTile.floorStyle === 'mire' || pTile.floorStyle === 'swamp')) {
      // Sunken mire/bog trench slows wading movement — dry bridges and boardwalks keep full tactical speed!
      speedMult *= 0.78;
    }
  }

  const targetSpeed = baseRunSpeed * speedMult;

  if (isRootedTree) {
    player.vx = 0;
    player.vz = 0;
  } else if (player.grounded) {
    if (wishLen > 0.001) {
      const targetVx = wishX * targetSpeed;
      const targetVz = wishZ * targetSpeed;
      const dvx = targetVx - player.vx;
      const dvz = targetVz - player.vz;
      const dvLen = Math.hypot(dvx, dvz);
      const maxDelta = PLAYER_ACCEL_GROUND * dt;
      if (dvLen <= maxDelta) {
        player.vx = targetVx;
        player.vz = targetVz;
      } else {
        player.vx += (dvx / dvLen) * maxDelta;
        player.vz += (dvz / dvLen) * maxDelta;
      }
    } else {
      const drag = Math.exp(-PLAYER_FRICTION * dt);
      player.vx *= drag;
      player.vz *= drag;
      if (Math.hypot(player.vx, player.vz) < 0.05) {
        player.vx = 0;
        player.vz = 0;
      }
    }
  } else if (wishLen > 0.001) {
    player.vx += wishX * PLAYER_ACCEL_AIR * dt;
    player.vz += wishZ * PLAYER_ACCEL_AIR * dt;
  }

  const hSpd = Math.hypot(player.vx, player.vz);
  if (hSpd > targetSpeed) {
    const s = targetSpeed / hSpd;
    player.vx *= s;
    player.vz *= s;
  }

  if (input.jumpPressed && !isRootedTree) player.jumpBufferTimer = JUMP_BUFFER_TIME;
  else player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);

  if (player.grounded) player.coyoteTimer = COYOTE_TIME;
  else player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);

  if (!isRootedTree && player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vy = PLAYER_JUMP_VELOCITY + player.stats.jumpBonus;
    player.grounded = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    world.stats.jumps += 1;
    events.push({ type: 'jump' });
  }

  if (!input.jumpHeld && player.vy > 3.2) {
    player.vy *= Math.pow(0.45, dt * 18);
  }
  if (!player.grounded) {
    player.vy -= PLAYER_GRAVITY * dt;
  }

  const prevY = player.y;
  player.x += player.vx * dt;
  player.z += player.vz * dt;
  player.y += player.vy * dt;

  if (world.locationMode === 'tavern' && world.tavern) {
    const tav = world.tavern;
    const res = resolveTavernCollisions(tav, player.x, player.z, PLAYER_RADIUS);
    player.x = res.x;
    player.z = res.z;

    const floorY = 0;
    const ceilY = tav.ceilingH;
    if (player.y <= floorY) {
      if (!player.grounded && prevY - floorY > 0.04) {
        const impact = clamp(Math.abs(player.vy) / 11.0, 0.2, 1.0);
        player.landingDip = impact * 0.14;
        events.push({ type: 'land', impact });
      }
      player.y = floorY;
      player.vy = 0;
      player.grounded = true;
    } else {
      player.grounded = false;
    }
    if (player.y > ceilY - PLAYER_EYE_HEIGHT - 0.25) {
      player.y = ceilY - PLAYER_EYE_HEIGHT - 0.25;
      if (player.vy > 0) player.vy = 0;
    }

    if (world.whisperTimer > 0) {
      world.whisperTimer = Math.max(0, world.whisperTimer - dt);
      if (world.whisperTimer === 0) world.whisperText = '';
    }

    let nearestPatronId: string | null = null;
    let nearestPatronDist = 999;
    for (const pat of tav.patrons) {
      // Generous counter reach (4.8m) so players can speak to shopkeepers across counters from the front!
      const maxReach = pat.role === 'ruler' ? 5.6 : pat.isInnkeeper ? 4.8 : 3.8;
      const d = Math.hypot(pat.x - player.x, pat.z - player.z);
      if (d < maxReach && d < nearestPatronDist) {
        nearestPatronDist = d;
        nearestPatronId = pat.id;
      }
    }
    world.nearbyTavernPatronId = nearestPatronId;
    world.nearTavernExit =
      Math.hypot(tav.exitDoor.x - player.x, tav.exitDoor.z - player.z) <= 2.05;
    world.nearbyNpcId = null;
    world.nearbyBuildingId = null;
    world.nearTownGate = false;
    world.nearDownstairs = false;
    world.activeEnemyId = null;

    const tavHorizSpeed = Math.hypot(player.vx, player.vz);
    if (player.grounded && tavHorizSpeed > 0.6) {
      player.bobPhase += tavHorizSpeed * dt * 1.48;
      player.bobAmount = clamp(tavHorizSpeed / PLAYER_RUN_SPEED, 0, 1);
      player.stepAccumulator += tavHorizSpeed * dt;
      if (player.stepAccumulator >= 2.65) {
        player.stepAccumulator = 0;
        events.push({ type: 'footstep', source: 'player', x: player.x, z: player.z });
      }
    } else {
      player.bobAmount *= Math.exp(-10 * dt);
    }
    player.landingDip *= Math.exp(-14 * dt);
    return events;
  }

  const resolvedPlayer = resolveDungeonCollisions(dungeon, player.x, player.z, player.y, PLAYER_RADIUS);
  player.x = resolvedPlayer.x;
  player.z = resolvedPlayer.z;
  if (world.locationMode === 'town') {
    const propResolved = resolveTownPropCollisions(world.town, player.x, player.z, PLAYER_RADIUS);
    const clamped = resolveDungeonCollisions(dungeon, propResolved.x, propResolved.z, player.y, PLAYER_RADIUS);
    player.x = clamped.x;
    player.z = clamped.z;
  }

  // Separate player from living enemies
  for (let i = 0; i < world.enemies.length; i++) {
    const enemy = world.enemies[i];
    if (enemy.aiState === 'dead') continue;
    const sepX = player.x - enemy.x;
    const sepZ = player.z - enemy.z;
    const minSep = PLAYER_RADIUS + enemy.radius * 0.82;
    const sepDist = Math.hypot(sepX, sepZ);
    if (sepDist < minSep && Math.abs(player.y - enemy.y) < enemy.height) {
      if (sepDist > 0.001) {
        const push = minSep - sepDist;
        player.x += (sepX / sepDist) * push * 0.65;
        player.z += (sepZ / sepDist) * push * 0.65;
        if (!enemy.isGiga) {
          enemy.x -= (sepX / sepDist) * push * 0.35;
          enemy.z -= (sepZ / sepDist) * push * 0.35;
        }
      } else {
        player.z += minSep;
      }
      const p2 = resolveDungeonCollisions(dungeon, player.x, player.z, player.y, PLAYER_RADIUS);
      player.x = p2.x;
      player.z = p2.z;
    }
  }

  const floorY = sampleFloorHeight(dungeon, player.x, player.z);
  const ceilY = sampleCeilingHeight(dungeon, player.x, player.z);

  if (player.grounded && player.y > floorY && player.y - floorY <= 0.56) {
    player.y = floorY;
    player.vy = 0;
  } else if (player.y <= floorY) {
    if (!player.grounded && prevY - floorY > 0.04) {
      const impact = clamp(Math.abs(player.vy) / 11.0, 0.2, 1.0);
      player.landingDip = impact * 0.16;
      events.push({ type: 'land', impact });
    }
    player.y = floorY;
    player.vy = 0;
    player.grounded = true;
  } else {
    player.grounded = false;
  }

  if (player.y > ceilY - PLAYER_EYE_HEIGHT - 0.25) {
    player.y = ceilY - PLAYER_EYE_HEIGHT - 0.25;
    if (player.vy > 0) player.vy = 0;
  }

  // Tactical Dungeon Lava Trench Hazard (periodic fire burn when wading in molten trenches instead of holding bridges)
  const hazardTickNow =
    world.locationMode === 'dungeon' &&
    Math.floor(world.stats.elapsedTime * 2) !== Math.floor(Math.max(0, world.stats.elapsedTime - dt) * 2);
  if (hazardTickNow && player.grounded) {
    const underTile = getTile(
      dungeon,
      worldToGrid(player.x, dungeon.gridSize, dungeon.tileSize),
      worldToGrid(player.z, dungeon.gridSize, dungeon.tileSize),
    );
    if (underTile && underTile.floorStyle === 'lava') {
      const fireMit = hasStatus(player, 'resistance') ? 0.35 : 1.0;
      const lavaDmg = Math.max(1, Math.round(4 * fireMit));
      hurtPlayer(world, lavaDmg, false, undefined, 0, 0, events, undefined, 'fire');
    }
  }

  if (world.locationMode === 'town') {
    // Peaceful procedural Town exploration: animate ambient strolling townsfolk, track Quest NPCs, Shop Doorways & Travel Gate!
    if (world.whisperTimer > 0) {
      world.whisperTimer = Math.max(0, world.whisperTimer - dt);
      if (world.whisperTimer === 0) world.whisperText = '';
    }

    // Helper: advance a town walker smoothly toward its target waypoint while steering around
    // lamp posts, wells, carts, stalls, braziers & benches and resolving solid collisions!
    const stepTownWalker = (
      x: number,
      z: number,
      tx: number,
      tz: number,
      speed: number,
      actorRadius: number,
      preferSide: number,
    ): { x: number; z: number; vx: number; vz: number; yaw: number; moved: number } => {
      const dx = tx - x;
      const dz = tz - z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 1e-4) {
        return { x, z, vx: 0, vz: 0, yaw: 0, moved: 0 };
      }
      let dirX = dx / dist;
      let dirZ = dz / dist;

      // Look ahead for any prop collider (lamp posts, carts, wells, stalls, trees) lying on the path
      const cols = world.town.colliders ?? [];
      const lookAhead = Math.min(dist, 1.85);
      let steerX = 0;
      let steerZ = 0;
      for (let ci = 0; ci < cols.length; ci++) {
        const col = cols[ci];
        const colR =
          col.kind === 'circle'
            ? col.radius
            : Math.hypot(col.halfW, col.halfD) * 0.92;
        const ox = col.x - x;
        const oz = col.z - z;
        const forwardProj = ox * dirX + oz * dirZ;
        if (forwardProj < -0.15 || forwardProj > lookAhead + colR) continue;
        const latX = ox - dirX * forwardProj;
        const latZ = oz - dirZ * forwardProj;
        const latDist = Math.hypot(latX, latZ);
        const safeLat = colR + actorRadius + 0.36;
        if (latDist < safeLat) {
          const weight = (1 - latDist / safeLat) * (1.35 - Math.max(0, forwardProj) / (lookAhead + colR + 0.4));
          // Steer perpendicular away from the obstacle center (use consistent side tie-breaker when dead-on!)
          let perpX = -dirZ;
          let perpZ = dirX;
          const cross = dirX * oz - dirZ * ox;
          const sideSign = Math.abs(cross) > 0.04 ? (cross > 0 ? -1 : 1) : preferSide;
          perpX *= sideSign;
          perpZ *= sideSign;
          steerX += perpX * weight * 1.45;
          steerZ += perpZ * weight * 1.45;
        }
      }

      if (steerX !== 0 || steerZ !== 0) {
        const bx = dirX + steerX;
        const bz = dirZ + steerZ;
        const bLen = Math.hypot(bx, bz);
        if (bLen > 1e-4) {
          dirX = bx / bLen;
          dirZ = bz / bLen;
        }
      }

      const step = Math.min(dist, speed * dt);
      let nx = x + dirX * step;
      let nz = z + dirZ * step;
      const resolved = resolveTownPropCollisions(world.town, nx, nz, actorRadius);
      nx = resolved.x;
      nz = resolved.z;

      // Guard against building walls / water tiles
      const tgx = worldToGrid(nx, world.town.gridSize, world.town.tileSize);
      const tgz = worldToGrid(nz, world.town.gridSize, world.town.tileSize);
      const tTile = getTile(world.town, tgx, tgz);
      if (!tTile || tTile.solid) {
        const rx = resolveTownPropCollisions(world.town, x, nz, actorRadius);
        const rz = resolveTownPropCollisions(world.town, nx, z, actorRadius);
        const tileOnlyZ = getTile(
          world.town,
          worldToGrid(rx.x, world.town.gridSize, world.town.tileSize),
          worldToGrid(rx.z, world.town.gridSize, world.town.tileSize),
        );
        const tileOnlyX = getTile(
          world.town,
          worldToGrid(rz.x, world.town.gridSize, world.town.tileSize),
          worldToGrid(rz.z, world.town.gridSize, world.town.tileSize),
        );
        if (tileOnlyZ && !tileOnlyZ.solid) {
          nx = rx.x;
          nz = rx.z;
        } else if (tileOnlyX && !tileOnlyX.solid) {
          nx = rz.x;
          nz = rz.z;
        } else {
          nx = x;
          nz = z;
        }
      }

      const moveDx = nx - x;
      const moveDz = nz - z;
      const moved = Math.hypot(moveDx, moveDz);
      const yaw = moved > 1e-4 ? Math.atan2(moveDx, moveDz) : Math.atan2(dirX, dirZ);
      const effSpeed = dt > 1e-5 ? moved / dt : speed;
      return {
        x: nx,
        z: nz,
        vx: moved > 1e-4 ? (moveDx / moved) * effSpeed : 0,
        vz: moved > 1e-4 ? (moveDz / moved) * effSpeed : 0,
        yaw,
        moved,
      };
    };

    // Advance everyday ambient pedestrians strolling down avenues, plazas & canal bridges
    // At night, most villagers retire indoors leaving only quiet late-night watch/stragglers.
    for (let i = 0; i < world.town.citizens.length; i++) {
      const c = world.town.citizens[i];
      if (!isCitizenOutAtHour(i, world.worldHour)) {
        c.vx = 0;
        c.vz = 0;
        continue;
      }
      if (c.waypoints.length < 2) continue;
      if (c.waitTimer > 0) {
        c.waitTimer = Math.max(0, c.waitTimer - dt);
        c.vx = 0;
        c.vz = 0;
        continue;
      }
      const target = c.waypoints[c.waypointIdx % c.waypoints.length];
      const dx = target.x - c.x;
      const dz = target.z - c.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.42) {
        c.vx = 0;
        c.vz = 0;
        c.waypointIdx = (c.waypointIdx + 1) % c.waypoints.length;
        c.waitTimer = 0.8 + ((i * 29 + c.waypointIdx * 17) % 10) * 0.22;
      } else {
        const res = stepTownWalker(c.x, c.z, target.x, target.z, c.walkSpeed, 0.44, i % 2 === 0 ? 1 : -1);
        c.x = res.x;
        c.z = res.z;
        c.vx = res.vx;
        c.vz = res.vz;
        c.facingYaw = res.yaw;
        if (res.moved < 0.002 * Math.max(0.01, dt * 60)) {
          // If blocked by a tight corner, gracefully advance to the next waypoint instead of stalling
          c.waypointIdx = (c.waypointIdx + 1) % c.waypoints.length;
          c.waitTimer = 0.4;
        } else {
          c.animPhase += dt * (4.2 + c.walkSpeed * 1.15);
        }
      }
    }

    let nearestNpcId: string | null = null;
    let nearestNpcDist = 4.5;
    for (const npc of world.town.npcs) {
      if (!isNpcOutAtHour(npc, world.worldHour, world.activeQuests, world.currentSettlement.id)) {
        continue;
      }
      const d = Math.hypot(npc.x - player.x, npc.z - player.z);
      if (d < nearestNpcDist) {
        nearestNpcDist = d;
        nearestNpcId = npc.id;
      }
    }
    world.nearbyNpcId = nearestNpcId;

    let nearestBuildingId: string | null = null;
    let nearestBuildingDist = Infinity;
    for (const b of world.town.buildings) {
      if (!isWithinBuildingDoorHitbox(b, player.x, player.z)) continue;
      const d = getBuildingDoorDistance(b, player.x, player.z);
      if (d < nearestBuildingDist) {
        nearestBuildingDist = d;
        nearestBuildingId = b.id;
      }
    }
    world.nearbyBuildingId = nearestBuildingId;

    // Advance RARE roaming town cats & dogs along street waypoints (also avoiding lamp posts & props!)
    let nearestAnimalId: string | null = null;
    let nearestAnimalDist = 3.6;
    for (let i = 0; i < world.town.animals.length; i++) {
      const a = world.town.animals[i];
      if (a.waypoints.length >= 2) {
        if (a.waitTimer > 0) {
          a.waitTimer = Math.max(0, a.waitTimer - dt);
          a.vx = 0;
          a.vz = 0;
        } else {
          const target = a.waypoints[a.waypointIdx % a.waypoints.length];
          const dx = target.x - a.x;
          const dz = target.z - a.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= 0.36) {
            a.vx = 0;
            a.vz = 0;
            a.waypointIdx = (a.waypointIdx + 1) % a.waypoints.length;
            a.waitTimer = 1.4 + ((i * 19 + a.waypointIdx * 11) % 7) * 0.4;
          } else {
            const res = stepTownWalker(a.x, a.z, target.x, target.z, a.walkSpeed, 0.34, i % 2 === 0 ? 1 : -1);
            a.x = res.x;
            a.z = res.z;
            a.vx = res.vx;
            a.vz = res.vz;
            a.facingYaw = res.yaw;
            if (res.moved < 0.002 * Math.max(0.01, dt * 60)) {
              a.waypointIdx = (a.waypointIdx + 1) % a.waypoints.length;
              a.waitTimer = 0.5;
            } else {
              a.animPhase += dt * (a.species === 'cat' ? 5.6 : 6.4);
            }
          }
        }
      } else {
        a.vx = 0;
        a.vz = 0;
      }
      const dAnimal = Math.hypot(a.x - player.x, a.z - player.z);
      if (dAnimal < nearestAnimalDist) {
        nearestAnimalDist = dAnimal;
        nearestAnimalId = a.id;
      }
    }
    world.nearbyAnimalId = nearestAnimalId;

    // Check proximity to readable Town Graveyard headstones
    let nearestGraveId: string | null = null;
    let nearestGraveDist = 3.2;
    for (const g of world.town.graves ?? []) {
      const dg = Math.hypot(g.x - player.x, g.z - player.z);
      if (dg < nearestGraveDist) {
        nearestGraveDist = dg;
        nearestGraveId = g.id;
      }
    }
    world.nearbyGraveId = nearestGraveId;

    // Check proximity to Town Plaza Monument / Notice Board centerpiece
    const pc = world.town.plazaCenter;
    world.nearTownCenterpiece = Math.hypot(pc.x - player.x, pc.z - player.z) <= 4.8;

    let nearAnyGate = false;
    const townGates = world.town.gates.length > 0
      ? world.town.gates
      : [{ dir: 'N' as const, x: world.town.gatePos.x, y: world.town.gatePos.y, z: world.town.gatePos.z, openRoad: false }];
    for (const g of townGates) {
      if (Math.hypot(g.x - player.x, g.z - player.z) <= 3.4) {
        nearAnyGate = true;
        break;
      }
    }
    world.nearTownGate = nearAnyGate;
    world.nearDownstairs = false;
    world.activeEnemyId = null;

    // Viewbob & Footsteps in Town
    const townHorizSpeed = Math.hypot(player.vx, player.vz);
    if (player.grounded && townHorizSpeed > 0.6) {
      player.bobPhase += townHorizSpeed * dt * 1.48;
      player.bobAmount = clamp(townHorizSpeed / PLAYER_RUN_SPEED, 0, 1);
      player.stepAccumulator += townHorizSpeed * dt;
      if (player.stepAccumulator >= 2.65) {
        player.stepAccumulator = 0;
        events.push({ type: 'footstep', source: 'player', x: player.x, z: player.z });
      }
    } else {
      player.bobAmount *= Math.exp(-10 * dt);
    }
    player.landingDip *= Math.exp(-14 * dt);

    // Advance weapon visual animation if player tests their swing in town
    if (player.sword.stage !== 'idle') {
      player.sword.timer += dt;
      if (player.sword.timer >= player.sword.stageDuration) {
        if (player.sword.stage === 'windup') {
          player.sword.stage = 'active';
          player.sword.timer = 0;
          player.sword.stageDuration = 0.1;
        } else if (player.sword.stage === 'active') {
          player.sword.stage = 'recovery';
          player.sword.timer = 0;
          player.sword.stageDuration = 0.16;
        } else {
          player.sword.stage = 'idle';
          player.sword.timer = 0;
          player.sword.stageDuration = 0;
        }
      }
    }
    return events;
  }

  const revealed = revealExploredTiles(
    dungeon,
    world.explored,
    world.discoveredRooms,
    player.x,
    player.z,
    4,
  );
  world.currentRoomName = revealed.roomName;
  world.currentBiome = revealed.biome;
  world.stats.roomsDiscovered = world.discoveredRooms.size;

  // 5. Auto-pickup floor Loot (Spell Tomes restock consumable charges, segmented gear, consumables!)
  for (let i = 0; i < world.loots.length; i++) {
    const loot = world.loots[i];
    if (loot.collected) continue;
    const dist = Math.hypot(loot.x - player.x, loot.z - player.z);
    if (dist <= LOOT_PICKUP_RADIUS && Math.abs(loot.y - player.y) < 1.9) {
      loot.collected = true;
      const def = getItemDef(loot.itemId);
      const itemName = def?.name ?? loot.itemId;
      world.stats.itemsLooted += 1;
      // Looting treasure without fighting creeps hidden rank up very slowly
      advanceRank(world, 0.12);

      if (def?.category === 'ammo' && def.ammoGrant) {
        const added = def.ammoGrant * loot.quantity;
        player.ammo += added;
        world.feedText = `LOOTED +${added} ${def.shortLabel.toUpperCase()} (${player.ammo} TOTAL)`;
        world.feedTimer = 2.6;
      } else if (def?.category === 'tome' && getTomeSpellIds(def).length > 0) {
        const lib = addSpellbookToLibrary(world, loot.itemId);
        world.feedText =
          lib.newLibrarySpells.length > 0
            ? `LOOTED ${def.name.toUpperCase()}`
            : `STUDIED ${def.name.toUpperCase()}`;
        world.feedTimer = 2.6;
      } else {
        addItemToInventory(player, loot.itemId, loot.quantity);
        world.feedText = `LOOTED ${itemName.toUpperCase()}`;
        world.feedTimer = 2.6;
      }

      events.push({
        type: 'lootPickedUp',
        itemId: loot.itemId,
        name: itemName,
        quantity: loot.quantity,
      });
    }
  }

  // 5b. Auto-collect Daggerfall Quest Relic on target depth!
  if (world.questRelic && !world.questRelic.collected) {
    const dRelic = Math.hypot(world.questRelic.x - player.x, world.questRelic.z - player.z);
    if (dRelic <= 2.35 && Math.abs(world.questRelic.y - player.y) < 2.2) {
      world.questRelic.collected = true;
      const activeQuest = world.activeDungeonQuestId
        ? world.activeQuests.find((q) => q.id === world.activeDungeonQuestId) ?? null
        : null;
      if (activeQuest) {
        activeQuest.status = 'readyToTurnIn';
        if (activeQuest.isFinalAscentQuest) {
          // ORB-RUN ASCENT! Seizing The Sarxolith Prime on Floor 15 unleashes immediate & rapid pursuit all the way back to Floor 1!
          world.hasSarxolithCrown = true;
          world.ascentActive = true;
          world.ascentSpawnTimer = 4.6;
          addItemToInventory(player, 'sarxolithPrime', 1);
          advanceRank(world, 3.0);
          spawnAscentPursuerWave(world, 3, events);
          appendChronicle(
            world,
            'Seized The Sarxolith Prime on Floor 15 — the Sovereign Vault erupted in relentless, lethal pursuit!',
          );
          world.feedText = `★ THE SARXOLITH PRIME SEIZED! FIGHT BACK UP FLOORS 15 → 1 (< UPSTAIRS) — EVERYTHING IS FASTER & DEADLIER!`;
          world.feedTimer = 6.8;
          world.whisperText = `ASCENT ACTIVE: PURSUERS SPAWNING RAPIDLY — PREVIOUS FLOORS SWARMING WITH INTERCEPTORS!`;
          world.whisperTimer = 8.0;
          events.push({ type: 'ascentStarted', floor: dungeon.depth });
        } else {
          world.feedText = `RETRIEVED ${activeQuest.relicName.toUpperCase()}! EXIT [G] OR MAP [V] TO RETURN!`;
          world.feedTimer = 4.6;
          world.whisperText = `RETURN TO ${activeQuest.giverName.toUpperCase()} IN ${activeQuest.giverSettlementName.toUpperCase()}`;
          world.whisperTimer = 6.0;
        }
        events.push({ type: 'questRelicFound', relicName: activeQuest.relicName });
      }
    }
  }

  // 5c. Nearby in-world Dungeon God Altar, Interactive Door & Treasure Vault Chest detection
  let closestAltarId: string | null = null;
  let closestAltarDist = 3.3;
  for (const altar of dungeon.altars) {
    const dAltar = Math.hypot(altar.x - player.x, altar.z - player.z);
    if (dAltar < closestAltarDist && Math.abs(altar.y - player.y) < 2.2) {
      closestAltarDist = dAltar;
      closestAltarId = altar.id;
    }
  }
  world.nearbyDungeonAltarId = closestAltarId;

  // Interactive Daggerfall Castle/Dungeon Doors (auto-swing open when walking INTO a door, or toggle manually with [G])
  let closestDoorId: string | null = null;
  let closestDoorDist = 2.15;
  for (const door of dungeon.doors) {
    const dDoor = Math.hypot(door.x - player.x, door.z - player.z);
    if (dDoor < closestDoorDist && Math.abs(door.y - player.y) < 2.4) {
      closestDoorDist = dDoor;
      closestDoorId = door.id;
    }
    if (!door.open && !input.interactPressed && dDoor < 2.05 && Math.abs(door.y - player.y) < 2.2 && wishLen > 0.05) {
      const towardDoor =
        dDoor > 0.001 ? ((door.x - player.x) * wishX + (door.z - player.z) * wishZ) / dDoor : 1;
      if (towardDoor > 0.25) {
        door.open = true;
        events.push({ type: 'doorToggled', doorId: door.id, open: true });
      }
    }
  }
  world.nearbyDoorId = closestDoorId;
  if (input.interactPressed && closestDoorId) {
    const door = dungeon.doors.find((d) => d.id === closestDoorId);
    if (door) {
      door.open = !door.open;
      events.push({ type: 'doorToggled', doorId: door.id, open: door.open });
    }
  }

  // Guarded Treasure Vault Chests (contains guaranteed Dragon/Demonic Ultra Gear!)
  let closestChestId: string | null = null;
  let closestChestDist = 3.3;
  for (const chest of dungeon.vaultChests) {
    if (chest.opened) continue;
    const dChest = Math.hypot(chest.x - player.x, chest.z - player.z);
    if (dChest < closestChestDist && Math.abs(chest.y - player.y) < 2.2) {
      closestChestDist = dChest;
      closestChestId = chest.id;
    }
  }
  world.nearbyVaultChestId = closestChestId;
  if (input.interactPressed && closestChestId) {
    openVaultChest(world, closestChestId, events);
  }

  // Hidden Subterranean Bazaar Vault proximity & discovery
  if (dungeon.bazaarVault) {
    const bv = dungeon.bazaarVault;
    const dBazaar = Math.hypot(bv.x - player.x, bv.z - player.z);
    if (dBazaar < 11.5 && !bv.discovered) {
      bv.discovered = true;
      world.whisperText = `DISCOVERED HIDDEN BAZAAR VAULT · ${bv.keeperName.toUpperCase()}`;
      world.whisperTimer = 5.0;
    }
    world.nearbyBazaarVault = dBazaar <= 3.8 && Math.abs(bv.y - player.y) < 2.6;
  } else {
    world.nearbyBazaarVault = false;
  }

  // Mysterious Occult Cult Sanctum proximity & discovery
  if (dungeon.cultSanctum) {
    const cs = dungeon.cultSanctum;
    const dCult = Math.hypot(cs.x - player.x, cs.z - player.z);
    if (dCult < 18.0 && !cs.discovered) {
      cs.discovered = true;
      world.whisperText = cs.omenText.toUpperCase();
      world.whisperTimer = 5.6;
    }
    world.nearbyCultSanctum = dCult <= 4.4 && Math.abs(cs.y - player.y) < 2.6;
  } else {
    world.nearbyCultSanctum = false;
  }

  // 6. Downstairs (`>`), Upstairs (`<`) & D:10 Abyssal Rift Gate!
  const dStairs = Math.hypot(dungeon.downstairs.x - player.x, dungeon.downstairs.z - player.z);
  world.nearDownstairs =
    !world.inAbyss &&
    !world.ascentActive &&
    dStairs <= DOWNSTAIRS_INTERACT_RADIUS &&
    Math.abs(dungeon.downstairs.y - player.y) < 2.2;

  // D:10 Abyssal Rift Gate proximity & entry
  if (dungeon.abyssGate) {
    const dGate = Math.hypot(dungeon.abyssGate.x - player.x, dungeon.abyssGate.z - player.z);
    world.nearAbyssGate = dGate <= DOWNSTAIRS_INTERACT_RADIUS && Math.abs(dungeon.abyssGate.y - player.y) < 2.4;
    if (world.nearAbyssGate && input.interactPressed) {
      enterAbyss(world, events);
      events.push({ type: 'floorDescended', depth: 10, alreadyTransitioned: true });
      return events;
    }
  } else {
    world.nearAbyssGate = false;
  }

  // Upstairs Escape Archway (`<`) — climb Floors 15 -> 1 during Orb-Run Ascent, or exit cleared Abyss!
  if (dungeon.upstairs) {
    const dUp = Math.hypot(dungeon.upstairs.x - player.x, dungeon.upstairs.z - player.z);
    world.nearUpstairs = dUp <= DOWNSTAIRS_INTERACT_RADIUS && Math.abs(dungeon.upstairs.y - player.y) < 2.4;
    const tryingAscend =
      (world.nearUpstairs && input.interactPressed) ||
      (world.ascentActive && dUp <= DOWNSTAIRS_TRIGGER_RADIUS && Math.abs(dungeon.upstairs.y - player.y) < 2.0);
    if (tryingAscend) {
      if (ascendToPreviousFloor(world, events)) {
        events.push({ type: 'floorDescended', depth: world.dungeon.depth, alreadyTransitioned: true });
        return events;
      }
    }
  } else {
    world.nearUpstairs = false;
  }

  const tryingDescend =
    !world.inAbyss &&
    !world.ascentActive &&
    ((dStairs <= DOWNSTAIRS_TRIGGER_RADIUS && Math.abs(dungeon.downstairs.y - player.y) < 1.9) ||
      (world.nearDownstairs && input.interactPressed));

  if (tryingDescend) {
    const activeQuest = world.activeDungeonQuestId
      ? world.activeQuests.find((q) => q.id === world.activeDungeonQuestId) ?? null
      : null;
    if (activeQuest && dungeon.depth >= activeQuest.targetDepth && activeQuest.status !== 'readyToTurnIn') {
      world.feedText = `CLAIM ${activeQuest.relicName.toUpperCase()} ON THIS FLOOR FIRST!`;
      world.feedTimer = 2.4;
    } else {
      events.push({ type: 'floorDescended', depth: dungeon.depth + 1 });
      return events;
    }
  }

  // Very slow passive survival Rank creep (running away barely raises Rank compared to fighting!)
  advanceRank(world, dt * 0.002);

  // ORB-RUN ASCENT RAPID PURSUER SPAWNER (every 3.8-5.6s while fighting back up Floors 15 -> 1!)
  if (world.ascentActive) {
    world.ascentSpawnTimer -= dt;
    if (world.ascentSpawnTimer <= 0) {
      spawnAscentPursuerWave(world, 1, events);
      world.ascentSpawnTimer = Math.max(3.8, 5.6 - (15 - dungeon.depth) * 0.12);
    }
  }

  // 7. Shiren-style Creeping Time Pressure -> GIGA ULTRA UNIT (`ANTAEUS`)
  if (world.whisperTimer > 0) {
    world.whisperTimer = Math.max(0, world.whisperTimer - dt);
    if (world.whisperTimer === 0) world.whisperText = '';
  }

  // Automatic God Procs & Divine Abandonment Wrath!
  processAutomaticGodProcs(world, dt, events);
  processGodWrath(world, dt, events);

  const ft = world.stats.floorTime;
  if (!world.isAmbush) {
    if (world.shirenThreatTier === 0 && ft >= SHIREN_TIER1_TIME) {
      world.shirenThreatTier = 1;
      world.whisperText = '';
      world.whisperTimer = 0;
      events.push({ type: 'shirenWhisper', text: 'PALE RECKONER STIRS', tier: 1 });
    } else if (world.shirenThreatTier === 1 && ft >= SHIREN_TIER2_TIME) {
      world.shirenThreatTier = 2;
      events.push({ type: 'shirenWhisper', text: 'HEAVY FOOTSTEPS', tier: 2 });
    } else if (world.shirenThreatTier === 2 && ft >= SHIREN_TIER3_TIME) {
      world.shirenThreatTier = 3;
      events.push({ type: 'shirenWhisper', text: 'PALE RECKONER NEARS', tier: 3 });
    }

    if (!world.gigaSpawned && ft >= GIGA_SPAWN_TIME) {
      spawnGigaDread(world, events);
    }
  }

  world.shirenSpawnTimer -= dt;
  if (world.shirenSpawnTimer <= 0) {
    const livingCount = world.enemies.filter((e) => e.aiState !== 'dead').length;
    if (livingCount < MAX_LIVING_ENEMIES) {
      const seed = Math.floor(dungeon.seed + world.shirenWaveCount * 7919 + ft * 100);
      const spawnTile = pickShirenSpawnTile(dungeon, player.x, player.z, seed, 16, 36);
      if (spawnTile) {
        const roamers: EnemyArchetype[] = [
          'killerBee',
          'spriggan',
          'orcWizard',
          'centaur',
          'floatingEye',
          'acidBlob',
          'deathKnight',
        ];
        const arch = roamers[Math.abs(seed) % roamers.length];
        const spawned = createEnemyFromSpec(
          world.nextEnemyId++,
          arch,
          spawnTile.x,
          spawnTile.y,
          spawnTile.z,
          Math.atan2(player.x - spawnTile.x, player.z - spawnTile.z),
          dungeon.depth,
          undefined,
          1,
          world.stats.questsCompleted,
        );
        if (world.shirenThreatTier >= 2) {
          spawned.aiState = 'pursue';
          spawned.lastKnownPlayerX = player.x;
          spawned.lastKnownPlayerZ = player.z;
        }
        world.enemies.push(spawned);
        world.shirenWaveCount += 1;
        world.stats.enemiesSpawned += 1;
        events.push({ type: 'enemySpawned', enemy: spawned });
      }
    }
    world.shirenSpawnTimer = Math.max(13.0, SHIREN_SPAWN_INTERVAL - world.shirenThreatTier * 3.0);
  }

  // Viewbob & Footsteps
  const horizSpeed = Math.hypot(player.vx, player.vz);
  if (player.grounded && horizSpeed > 0.6) {
    player.bobPhase += horizSpeed * dt * 1.48;
    player.bobAmount = clamp(horizSpeed / PLAYER_RUN_SPEED, 0, 1);
    player.stepAccumulator += horizSpeed * dt;
    if (player.stepAccumulator >= 2.65) {
      player.stepAccumulator = 0;
      events.push({ type: 'footstep', source: 'player', x: player.x, z: player.z });
    }
  } else {
    player.bobAmount *= Math.exp(-10 * dt);
  }
  player.landingDip *= Math.exp(-14 * dt);

  // 8. Weapon State Machine (Melee Speeds + Cleave/Stab/Stun + Ranged Bow/Crossbow Fire!)
  if (player.sword.stage !== 'idle') {
    const spec = SWING_SPECS[player.sword.kind];
    const weapon = getWeaponDef(player);
    const speed = getPlayerWeaponSpeedFactor(player, weapon, spec);

    player.sword.timer += dt;

    if (player.sword.stage === 'windup' && player.sword.timer >= player.sword.stageDuration) {
      player.sword.stage = 'active';
      player.sword.timer = 0;
      player.sword.stageDuration = (weapon.ranged ? 0.1 : spec.active) / speed;
    }

    if (player.sword.stage === 'active') {
      if (!player.sword.hasDealtDamage) {
        if (weapon.ranged) {
          player.sword.hasDealtDamage = true;
          fireRangedWeapon(world, events);
          world.cameraTrauma = clamp(world.cameraTrauma + 0.12, 0, 1);
        } else {
          const candidates: { enemy: EnemyState; dist: number; res: ReturnType<typeof evaluateWeaponHit> }[] = [];
          for (let i = 0; i < world.enemies.length; i++) {
            const e = world.enemies[i];
            const res = evaluateWeaponHit(player, e, spec, floorY);
            if (res.hit) {
              candidates.push({ enemy: e, dist: Math.hypot(e.x - player.x, e.z - player.z), res });
            }
          }

          if (candidates.length > 0) {
            candidates.sort((a, b) => a.dist - b.dist);
            player.sword.hasDealtDamage = true;
            const targets = weapon.cleave ? candidates : [candidates[0]];
            let anyCrit = false;
            const acPierce = weapon.armourPierce ?? (weapon.weaponClass === 'club' ? 0.35 : 0);

            for (let tIdx = 0; tIdx < targets.length; tIdx++) {
              const { enemy, res } = targets[tIdx];
              const kdx = enemy.x - player.x;
              const kdz = enemy.z - player.z;
              const kdist = Math.hypot(kdx, kdz) || 1;
              const kb = (weapon.knockback ?? 4.5) * spec.knockbackMult * (res.aerialCrit ? 1.3 : 1.0);

              const roll = ((world.stats.hitsLanded * 37 + enemy.id * 17) % 100) / 100;
              const shouldStun =
                res.stunRoll >= 0.99 ||
                roll < res.stunRoll ||
                res.aerialCrit ||
                (!enemy.isBoss && spec.staggerPower >= 0.8 && enemy.aiState === 'windup' && roll < 0.72) ||
                (enemy.isBoss && spec.staggerPower >= 0.8 && enemy.aiState === 'windup' && roll < 0.22);
              const stunDur = shouldStun ? (weapon.stunDuration ?? 1.0) : 0;

              if (res.aerialCrit) anyCrit = true;
              // Axe 360° Cleave: primary target takes 100%, cleaved adjacent foes take 78%
              const finalDmg = tIdx === 0 ? res.damage : Math.max(5, Math.round(res.damage * 0.78));

              const isEdgedMelee =
                !weapon.ranged &&
                (weapon.weaponClass === 'sword' ||
                  weapon.weaponClass === 'axe' ||
                  weapon.weaponClass === 'dagger' ||
                  weapon.weaponClass === 'polearm');

              applyDamageToEnemy(
                world,
                enemy,
                finalDmg,
                weapon.element ?? 'iron',
                res.aerialCrit,
                res.counterHit,
                stunDur,
                (kdx / kdist) * kb,
                (kdz / kdist) * kb,
                events,
                acPierce,
                false,
                isEdgedMelee,
              );
            }

            if (weapon.cleave && targets.length > 1) {
              world.feedText = `360° AXE CLEAVE ×${targets.length}!`;
              world.feedTimer = 1.4;
            } else if (weapon.weaponClass === 'dagger' && targets[0]?.res.counterHit) {
              world.feedText = `SHORT BLADE STAB! (${targets[0].res.damage} DMG)`;
              world.feedTimer = 1.5;
            }

            world.hitstopTimer = Math.max(
              world.hitstopTimer,
              anyCrit || targets.length > 1 || spec.kind === 'chop' ? 0.055 : 0.032,
            );
            world.cameraTrauma = clamp(
              world.cameraTrauma + (anyCrit || targets.length > 1 ? 0.38 : 0.2),
              0,
              1,
            );
          }
        }
      }

      if (player.sword.timer >= player.sword.stageDuration) {
        player.sword.stage = 'recovery';
        player.sword.timer = 0;
        player.sword.stageDuration = (weapon.ranged ? 0.28 : spec.recovery) / speed;
      }
    }

    if (player.sword.stage === 'recovery' && player.sword.timer >= player.sword.stageDuration) {
      if (player.sword.bufferedKind) {
        const nextKind = player.sword.bufferedKind;
        player.sword.bufferedKind = null;
        player.sword.bufferTimer = 0;
        beginWeaponAction(world, nextKind, events);
      } else {
        player.sword.stage = 'idle';
        player.sword.timer = 0;
        player.sword.stageDuration = 0;
        player.sword.lastActionLabel = 'Ready';
      }
    }
  }

  // 9. Update Visible Dodgeable Projectiles (Player Arrows/Bolts/Spells & Enemy Shots)
  for (let i = world.projectiles.length - 1; i >= 0; i--) {
    const pr = world.projectiles[i];
    pr.life += dt;
    if (pr.life >= pr.maxLife) {
      world.projectiles.splice(i, 1);
      continue;
    }

    // Homing steering for Summoned Spirit Blades!
    if (pr.homing && pr.fromPlayer) {
      let nearest: EnemyState | null = null;
      let bestDist = 24;
      for (const e of world.enemies) {
        if (e.aiState === 'dead') continue;
        const d = Math.hypot(e.x - pr.x, e.z - pr.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = e;
        }
      }
      if (nearest) {
        const spd = Math.hypot(pr.vx, pr.vy, pr.vz) || 24;
        const tx = nearest.x - pr.x;
        const ty = nearest.y + nearest.height * 0.55 - pr.y;
        const tz = nearest.z - pr.z;
        const tLen = Math.hypot(tx, ty, tz) || 1;
        const turn = Math.min(1, dt * 8.5);
        pr.vx = pr.vx * (1 - turn) + (tx / tLen) * spd * turn;
        pr.vy = pr.vy * (1 - turn) + (ty / tLen) * spd * turn;
        pr.vz = pr.vz * (1 - turn) + (tz / tLen) * spd * turn;
      }
    }

    // Sub-step projectile integration (<= 0.35m per step) so fast arrows/bolts never tunnel through stone pillars or closed doors
    const totalStepDist = Math.hypot(pr.vx * dt, pr.vy * dt, pr.vz * dt);
    const subSteps = Math.max(1, Math.min(8, Math.ceil(totalStepDist / 0.35)));
    const subDt = dt / subSteps;
    let impacted = false;

    for (let ss = 0; ss < subSteps && !impacted; ss++) {
      pr.x += pr.vx * subDt;
      pr.y += pr.vy * subDt;
      pr.z += pr.vz * subDt;

      const pFloor = sampleFloorHeight(dungeon, pr.x, pr.z);
      const pCeil = sampleCeilingHeight(dungeon, pr.x, pr.z);
      const res = resolveDungeonCollisions(dungeon, pr.x, pr.z, pr.y, pr.radius);
      const hitEnv =
        Math.hypot(res.x - pr.x, res.z - pr.z) > 0.04 || pr.y < pFloor + 0.12 || pr.y > pCeil - 0.1;

      if (hitEnv) {
        impacted = true;
        break;
      }

      if (pr.fromPlayer) {
        for (const e of world.enemies) {
          if (e.aiState === 'dead') continue;
          const d = Math.hypot(e.x - pr.x, e.z - pr.z);
          if (d <= e.radius + pr.radius && pr.y >= e.y - 0.2 && pr.y <= e.y + e.height + 0.4) {
            const elem: WeaponElement =
              pr.kind === 'fireball'
                ? 'fire'
                : pr.kind === 'frostShard' || pr.kind === 'iceblast'
                  ? 'frost'
                  : pr.kind === 'lightningBolt'
                    ? 'shock'
                    : pr.kind === 'venomBolt' || pr.kind === 'acidGlob'
                      ? 'venom'
                      : pr.kind === 'arrow' || pr.kind === 'heavyBolt'
                        ? 'iron'
                        : 'arcane';
            const isRangedShot = pr.kind === 'arrow' || pr.kind === 'heavyBolt';
            const stun = pr.stunDuration ?? (pr.kind === 'ironShot' ? 1.15 : 0);
            const ignoreAc =
              pr.ignoreAcRatio ??
              (pr.ignoreEv || pr.kind === 'ironShot' || pr.kind === 'iceblast'
                ? 0.72
                : pr.kind === 'heavyBolt'
                  ? 0.45
                  : 0);
            const kbMult = pr.knockbackMult ?? 1.0;
            if (pr.corrodeAc) {
              e.ac = Math.max(0, e.ac - (pr.kind === 'venomBolt' ? 5 : 6));
            }
            if (pr.volatileOnHit) {
              e.volatileTimer = Math.max(e.volatileTimer, 14.0);
            }
            if (pr.kind === 'frostShard') {
              e.slowTimer = Math.max(e.slowTimer, 4.5);
            }
            if (pr.statusOnHit === 'poison' || pr.kind === 'venomBolt') {
              e.poisonTimer = Math.max(e.poisonTimer, pr.statusDuration ?? 7.5);
            }
            if (pr.confuseOnHit && !e.isGiga) {
              e.confuseTimer = Math.max(e.confuseTimer, 6.5);
              e.aiState = 'confused';
            }
            const highGroundMult = computeHighGroundMult(player.y, e.y, true);
            applyDamageToEnemy(
              world,
              e,
              Math.round(pr.damage * highGroundMult),
              elem,
              false,
              false,
              stun,
              pr.vx * 0.18 * kbMult,
              pr.vz * 0.18 * kbMult,
              events,
              ignoreAc,
              isRangedShot,
            );
            if (!pr.piercing) {
              impacted = true;
              break;
            }
            pr.damage = Math.max(8, Math.round(pr.damage * 0.8));
            pr.x += pr.vx * 0.04;
            pr.z += pr.vz * 0.04;
          }
        }
      } else {
        // Enemy projectiles collide with allied summons as well as the player!
        let hitAlly = false;
        for (const ally of world.allies) {
          if (ally.hp <= 0) continue;
          const dAlly = Math.hypot(ally.x - pr.x, ally.z - pr.z);
          if (
            dAlly <= 0.72 + pr.radius &&
            pr.y >= ally.y - 0.15 &&
            pr.y <= ally.y + 2.2
          ) {
            impacted = true;
            hitAlly = true;
            ally.hp = Math.max(0, ally.hp - Math.round(pr.damage));
            ally.hurtFlash = 1.0;
            if (ally.hp <= 0) {
              world.feedText = `${ally.name.toUpperCase()} WAS SLAIN!`;
              world.feedTimer = 2.2;
            }
            break;
          }
        }
        if (!hitAlly) {
          const dPlayer = Math.hypot(player.x - pr.x, player.z - pr.z);
          if (
            dPlayer <= PLAYER_RADIUS + pr.radius &&
            pr.y >= player.y - 0.1 &&
            pr.y <= player.y + PLAYER_EYE_HEIGHT + 0.45
          ) {
            impacted = true;
            const enemyHighMult = pr.y - (player.y + PLAYER_EYE_HEIGHT) >= 0.65 ? 1.12 : 1.0;
            hurtPlayer(
              world,
              Math.round(pr.damage * enemyHighMult),
              true,
              pr.statusOnHit,
              pr.statusDuration,
              pr.hexPower ?? 45 + dungeon.depth * 8,
              events,
              undefined,
              inferProjectileDamageElement(pr.kind),
            );
          }
        }
      }
    }

    if (impacted) {
      if (pr.splashRadius > 0) {
        if (pr.fromPlayer) {
          const splashElem: WeaponElement =
            pr.kind === 'iceblast' || pr.kind === 'frostShard'
              ? 'frost'
              : pr.kind === 'lightningBolt'
                ? 'shock'
                : pr.kind === 'venomBolt' || pr.kind === 'acidGlob'
                  ? 'venom'
                  : pr.kind === 'mindburst'
                    ? 'arcane'
                    : 'fire';
          for (const e of world.enemies) {
            if (e.aiState === 'dead') continue;
            const d = Math.hypot(e.x - pr.x, e.z - pr.z);
            if (d <= pr.splashRadius) {
              const falloff = 1 - (d / pr.splashRadius) * 0.35;
              if (pr.corrodeAc) e.ac = Math.max(0, e.ac - (pr.kind === 'venomBolt' ? 5 : 6));
              if (pr.volatileOnHit) e.volatileTimer = Math.max(e.volatileTimer, 14.0);
              if (pr.statusOnHit === 'poison' || pr.kind === 'venomBolt') {
                e.poisonTimer = Math.max(e.poisonTimer, pr.statusDuration ?? 7.0);
              }
              if (pr.confuseOnHit && !e.isGiga) {
                e.confuseTimer = Math.max(e.confuseTimer, 6.5);
                e.aiState = 'confused';
              }
              applyDamageToEnemy(
                world,
                e,
                Math.round(pr.damage * falloff),
                splashElem,
                false,
                false,
                pr.stunDuration ?? 0,
                ((e.x - pr.x) / Math.max(0.1, d)) * 5.2,
                ((e.z - pr.z) / Math.max(0.1, d)) * 5.2,
                events,
                pr.ignoreAcRatio ?? (pr.ignoreEv ? 0.7 : 0),
              );
            }
          }
        } else {
          const dP = Math.hypot(player.x - pr.x, player.z - pr.z);
          if (dP <= pr.splashRadius && dP > PLAYER_RADIUS + pr.radius) {
            hurtPlayer(
              world,
              Math.round(pr.damage * 0.65),
              true,
              pr.statusOnHit,
              pr.statusDuration,
              pr.hexPower ?? 45 + dungeon.depth * 8,
              events,
              undefined,
              inferProjectileDamageElement(pr.kind),
            );
          }
          for (const ally of world.allies) {
            if (ally.hp <= 0) continue;
            const dA = Math.hypot(ally.x - pr.x, ally.z - pr.z);
            if (dA <= pr.splashRadius && dA > 0.72 + pr.radius) {
              ally.hp = Math.max(0, ally.hp - Math.round(pr.damage * 0.65));
              ally.hurtFlash = 1.0;
            }
          }
        }
      }

      events.push({
        type: 'projectileImpact',
        kind: pr.kind,
        x: pr.x,
        y: pr.y,
        z: pr.z,
        color: pr.color,
        splash: pr.splashRadius > 0,
      });
      world.projectiles.splice(i, 1);
    }
  }

  // 10. Multi-Archetype DCSS Enemy AI (with Battle Garegga Rank AI Escalation, Combat Draughts & Orb-Run Overdrive!)
  let closestEngagedId: number | null = null;
  let closestEngagedDist = Infinity;
  const aiRankProf = computeRankProfile(world.rank);
  const ascentSpeedMult = world.ascentActive ? 1.44 : 1.0;
  const ascentDmgMult = world.ascentActive ? 1.38 : 1.0;
  const ascentCadenceMult = world.ascentActive ? 0.64 : 1.0;

  for (let i = 0; i < world.enemies.length; i++) {
    const enemy = world.enemies[i];
    if (enemy.aiState === 'dead') continue;
    const spec = ENEMY_SPECS[enemy.archetype];

    const isUnkillableHarvester = Boolean(enemy.isGiga || enemy.archetype === 'gigaDread');
    if (isUnkillableHarvester) {
      enemy.hp = enemy.maxHp;
      enemy.burnTimer = 0;
      enemy.poisonTimer = 0;
    } else {
      if (enemy.burnTimer > 0) {
        enemy.burnTimer = Math.max(0, enemy.burnTimer - dt);
        enemy.hp = Math.max(0, enemy.hp - 9.0 * dt);
      }
      if (enemy.poisonTimer > 0) {
        enemy.poisonTimer = Math.max(0, enemy.poisonTimer - dt);
        enemy.hp = Math.max(0, enemy.hp - 7.0 * dt);
      }
    }
    if (enemy.slowTimer > 0) enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
    if (enemy.silenceTimer > 0) enemy.silenceTimer = Math.max(0, enemy.silenceTimer - dt);
    if (enemy.volatileTimer > 0) enemy.volatileTimer = Math.max(0, enemy.volatileTimer - dt);
    if (enemy.vulnerableTimer > 0) enemy.vulnerableTimer = Math.max(0, enemy.vulnerableTimer - dt);
    if (enemy.fearTimer > 0) {
      enemy.fearTimer = Math.max(0, enemy.fearTimer - dt);
      if (enemy.fearTimer === 0 && enemy.aiState === 'fleeing') enemy.aiState = 'pursue';
    }
    if (enemy.confuseTimer > 0) {
      enemy.confuseTimer = Math.max(0, enemy.confuseTimer - dt);
      if (enemy.confuseTimer === 0 && enemy.aiState === 'confused') enemy.aiState = 'pursue';
    }
    if (enemy.petrifyTimer > 0) {
      enemy.petrifyTimer = Math.max(0, enemy.petrifyTimer - dt);
      if (enemy.petrifyTimer === 0 && enemy.aiState === 'petrified') enemy.aiState = 'pursue';
    }

    if (enemy.hp <= 0) {
      registerEnemyKill(world, enemy, false, events);
      continue;
    }

    // Garegga High-Rank Smart AI: Wounded elites & veterans quaff a Combat Draught once per fight!
    if (
      !enemy.usedDraught &&
      aiRankProf.draughtChance > 0 &&
      enemy.hp < enemy.maxHp * 0.42 &&
      (enemy.isElite || enemy.isBoss || world.rank >= 65) &&
      enemy.aiState !== 'petrified' &&
      dropHash(dungeon.seed, enemy.id, Math.floor(world.stats.floorTime), 73) < aiRankProf.draughtChance
    ) {
      enemy.usedDraught = true;
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + Math.round(enemy.maxHp * 0.28));
      enemy.slowTimer = 0;
      enemy.aiState = 'pursue';
      world.feedText = `${enemy.name} DRANK A COMBAT DRAUGHT!`;
      world.feedTimer = 2.0;
      events.push({ type: 'enemyDraught', enemyName: enemy.name });
    }

    const toPlayerX = player.x - enemy.x;
    const toPlayerZ = player.z - enemy.z;
    const distToPlayer = Math.hypot(toPlayerX, toPlayerZ);

    // Enemies can actively acquire and fight living allied summons when a summon is closer than the player!
    let targetAlly: SummonAllyState | null = null;
    let bestAllyDist = distToPlayer;
    if (!enemy.isGiga && world.allies.length > 0) {
      for (const ally of world.allies) {
        if (ally.hp <= 0) continue;
        const dAlly = Math.hypot(ally.x - enemy.x, ally.z - enemy.z);
        if (dAlly < Math.min(18, bestAllyDist) && hasDungeonLineOfSight(dungeon, enemy.x, enemy.z, ally.x, ally.z)) {
          bestAllyDist = dAlly;
          targetAlly = ally;
        }
      }
    }

    const toTargetX = targetAlly ? targetAlly.x - enemy.x : toPlayerX;
    const toTargetZ = targetAlly ? targetAlly.z - enemy.z : toPlayerZ;
    const targetY = targetAlly ? targetAlly.y : player.y;
    const distToTarget = targetAlly ? bestAllyDist : distToPlayer;

    const isStalker = Boolean(
      enemy.isGiga ||
        enemy.isPursuer ||
        world.ascentActive ||
        (aiRankProf.crossZoneTrack && (enemy.isElite || enemy.isBoss)),
    );
    if (!isStalker && !targetAlly && distToPlayer > 36 && enemy.aiState === 'patrol') {
      continue;
    }

    enemy.animTime += dt;
    enemy.chargeCooldown = Math.max(0, enemy.chargeCooldown - dt);
    enemy.castCooldown = Math.max(0, enemy.castCooldown - dt);
    enemy.summonCooldown = Math.max(0, enemy.summonCooldown - dt);

    // Multi-headed Hydra regeneration — seared & halted whenever the hydra is burning!
    if (
      spec.hydraRegenPerSec &&
      spec.hydraRegenPerSec > 0 &&
      enemy.hp > 0 &&
      enemy.hp < enemy.maxHp &&
      enemy.burnTimer <= 0
    ) {
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + spec.hydraRegenPerSec * dt);
    }

    const dirX = distToTarget > 0.001 ? toTargetX / distToTarget : 0;
    const dirZ = distToTarget > 0.001 ? toTargetZ / distToTarget : 1;

    // Authentic Stealth detection: directional enemy facing cone, rear blindspot, Stealth [Z], & Invisibility!
    const isInvisible = hasStatus(player, 'invisibility');
    const stealthShrink = isInvisible
      ? 0.22
      : player.stealthMode
        ? clamp(0.68 - (player.stats.stealthRating ?? 0) * 0.025, 0.22, 0.68)
        : clamp(1.0 - (player.stats.stealthRating ?? 0) * 0.012, 0.62, 1.0);
    const eFwdX = Math.sin(enemy.facingYaw);
    const eFwdZ = Math.cos(enemy.facingYaw);
    const pDirX = distToPlayer > 0.001 ? toPlayerX / distToPlayer : 0;
    const pDirZ = distToPlayer > 0.001 ? toPlayerZ / distToPlayer : 1;
    const facingDot = pDirX * eFwdX + pDirZ * eFwdZ;
    // Unaware patrolling foes have a real rear/flank blindspot so players can sneak into Short Blade backstab reach!
    const inRearBlindspot = enemy.aiState === 'patrol' && facingDot <= 0.25;
    const coneMult = inRearBlindspot ? (player.stealthMode || isInvisible ? 0.14 : 0.36) : 1.0;
    const minSightFloor = isInvisible
      ? 1.4
      : inRearBlindspot && player.stealthMode
        ? 1.55
        : player.stealthMode
          ? 2.25
          : inRearBlindspot
            ? 2.8
            : 4.5;
    const baseSightRange = enemy.isGiga || enemy.isPursuer || world.ascentActive ? 220 : isStalker ? 52 : 26;
    const sightRange =
      enemy.isGiga || enemy.isPursuer || world.ascentActive
        ? baseSightRange
        : Math.max(minSightFloor, baseSightRange * stealthShrink * coneMult);
    const seesPlayer =
      enemy.isGiga ||
      enemy.isPursuer ||
      world.ascentActive ||
      (distToPlayer < sightRange &&
        hasDungeonLineOfSight(dungeon, enemy.x, enemy.z, player.x, player.z));
    const seesTarget = Boolean(targetAlly) || seesPlayer;
    enemy.canSeePlayer = seesPlayer;
    if (seesPlayer) {
      enemy.seenByPlayer = true;
      enemy.lastKnownPlayerX = player.x;
      enemy.lastKnownPlayerZ = player.z;
    } else if (targetAlly) {
      enemy.lastKnownPlayerX = targetAlly.x;
      enemy.lastKnownPlayerZ = targetAlly.z;
    }

    if (enemy.isGiga || (enemy.aiState !== 'patrol' && distToPlayer < 24 && seesPlayer)) {
      const priorityDist = enemy.isGiga ? distToPlayer * 0.1 : distToPlayer;
      if (priorityDist < closestEngagedDist) {
        closestEngagedDist = priorityDist;
        closestEngagedId = enemy.id;
      }
    }

    const slowMult =
      (enemy.slowTimer > 0 ? 0.52 : 1.0) *
      aiRankProf.aiSpeedMult *
      ascentSpeedMult *
      (enemy.isElite ? 1.08 : 1.0);

    if (
      enemy.behavior === 'summoner' &&
      enemy.silenceTimer <= 0 &&
      enemy.aiState !== 'petrified' &&
      enemy.aiState !== 'confused' &&
      enemy.aiState !== 'fleeing' &&
      seesPlayer &&
      enemy.summonCooldown <= 0 &&
      world.enemies.filter((e) => e.aiState !== 'dead').length < MAX_LIVING_ENEMIES
    ) {
      enemy.summonCooldown = 9.0;
      const sx = enemy.x + dirX * 1.6 + enemy.strafeDir * 1.1;
      const sz = enemy.z + dirZ * 1.6;
      const sRes = resolveDungeonCollisions(dungeon, sx, sz, enemy.y, 0.7);
      const skel = createEnemyFromSpec(
        world.nextEnemyId++,
        'skeleton',
        sRes.x,
        sampleFloorHeight(dungeon, sRes.x, sRes.z),
        sRes.z,
        Math.atan2(toPlayerX, toPlayerZ),
        dungeon.depth,
      );
      skel.forceCredit = 0;
      skel.aiState = 'pursue';
      world.enemies.push(skel);
      world.stats.enemiesSpawned += 1;
      events.push({ type: 'enemySpawned', enemy: skel });
    }

    switch (enemy.aiState) {
      case 'petrified': {
        enemy.vx = 0;
        enemy.vz = 0;
        break;
      }

      case 'fleeing': {
        const spd = spec.moveSpeed * 1.15 * slowMult;
        enemy.vx = -dirX * spd;
        enemy.vz = -dirZ * spd;
        enemy.facingYaw = Math.atan2(enemy.vx, enemy.vz);
        break;
      }

      case 'confused': {
        const wanderAngle = Math.sin(enemy.animTime * 2.8 + enemy.id * 1.7) * Math.PI;
        enemy.vx = Math.cos(wanderAngle) * spec.moveSpeed * 0.55;
        enemy.vz = Math.sin(wanderAngle) * spec.moveSpeed * 0.55;
        enemy.facingYaw = Math.atan2(enemy.vx, enemy.vz);
        break;
      }

      case 'patrol': {
        enemy.vx *= Math.exp(-8 * dt);
        enemy.vz *= Math.exp(-8 * dt);
        const patrolTargetX = enemy.homeX + enemy.patrolDir * 2.2;
        const pdx = patrolTargetX - enemy.x;
        if (Math.abs(pdx) < 0.4) enemy.patrolDir *= -1;
        else enemy.vx = Math.sign(pdx) * 1.7;
        if (Math.hypot(enemy.vx, enemy.vz) > 0.25) {
          enemy.facingYaw = Math.atan2(enemy.vx, enemy.vz);
        }

        if (seesTarget && world.spawnGraceTimer <= 0 && distToTarget < 22) {
          enemy.aiState = 'alert';
          enemy.stateTimer = 0.18;
          enemy.facingYaw = Math.atan2(toTargetX, toTargetZ);
          events.push({ type: 'enemyAlert', enemyId: enemy.id, x: enemy.x, z: enemy.z });
        }
        break;
      }

      case 'alert': {
        enemy.vx *= Math.exp(-10 * dt);
        enemy.vz *= Math.exp(-10 * dt);
        enemy.facingYaw = Math.atan2(toTargetX, toTargetZ);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          if (enemy.behavior === 'charger' || enemy.behavior === 'assassin' || enemy.isGiga) {
            enemy.aiState = 'charge';
            enemy.chargeTimer = enemy.isGiga ? 1.4 : 1.0;
            enemy.chargeCooldown = enemy.isGiga ? 3.5 : 6.0;
            events.push({ type: 'enemyChargeStart', enemyId: enemy.id, x: enemy.x, z: enemy.z });
          } else if (
            enemy.behavior === 'kiter' ||
            enemy.behavior === 'caster' ||
            enemy.behavior === 'debuffer' ||
            enemy.behavior === 'summoner'
          ) {
            enemy.aiState = 'kite';
          } else {
            enemy.aiState = 'pursue';
          }
        }
        break;
      }

      case 'charge': {
        enemy.facingYaw = Math.atan2(toTargetX, toTargetZ);
        const weave = enemy.behavior === 'assassin' ? Math.sin(enemy.animTime * 11) * 0.42 : 0;
        const perpX = -dirZ;
        const perpZ = dirX;
        const spd = spec.chargeSpeed * slowMult;
        enemy.vx = (dirX + perpX * weave) * spd;
        enemy.vz = (dirZ + perpZ * weave) * spd;
        enemy.chargeTimer -= dt;

        if (distToTarget <= spec.attackReach && Math.abs(targetY - enemy.y) < enemy.height + 0.4) {
          enemy.aiState = 'windup';
          enemy.stateTimer = spec.windupTime;
          enemy.hasDealtStrikeDamage = false;
          events.push({ type: 'enemyWindup', enemyId: enemy.id });
        } else if (enemy.chargeTimer <= 0) {
          enemy.aiState = 'pursue';
        }
        break;
      }

      case 'kite': {
        enemy.facingYaw = Math.atan2(toTargetX, toTargetZ);
        if (!seesTarget) {
          enemy.aiState = 'pursue';
          break;
        }
        const perpX = -dirZ * enemy.strafeDir;
        const perpZ = dirX * enemy.strafeDir;
        enemy.strafeDir = Math.floor(enemy.animTime * 0.6) % 2 === 0 ? 1 : -1;

        const spd = spec.moveSpeed * slowMult;
        if (distToTarget < spec.preferredRange * 0.62) {
          enemy.vx = (-dirX * 0.78 + perpX * 0.62) * spd;
          enemy.vz = (-dirZ * 0.78 + perpZ * 0.62) * spd;
        } else if (distToTarget > spec.preferredRange * 1.25) {
          enemy.vx = (dirX * 0.8 + perpX * 0.35) * spd;
          enemy.vz = (dirZ * 0.8 + perpZ * 0.35) * spd;
        } else {
          enemy.vx = perpX * spd * 0.68;
          enemy.vz = perpZ * spd * 0.68;
        }

        const isCasterShot = enemy.behavior !== 'kiter';
        if (
          spec.projectileKind &&
          enemy.castCooldown <= 0 &&
          distToTarget < 25 &&
          !(isCasterShot && enemy.silenceTimer > 0)
        ) {
          enemy.aiState = 'cast';
          enemy.stateTimer = 0.26;
          events.push({ type: 'enemyWindup', enemyId: enemy.id });
        } else if (distToTarget <= spec.attackReach * 0.92) {
          enemy.aiState = 'windup';
          enemy.stateTimer = spec.windupTime;
          enemy.hasDealtStrikeDamage = false;
          events.push({ type: 'enemyWindup', enemyId: enemy.id });
        }
        break;
      }

      case 'cast': {
        enemy.vx *= Math.exp(-10 * dt);
        enemy.vz *= Math.exp(-10 * dt);
        enemy.facingYaw = Math.atan2(toTargetX, toTargetZ);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          if (spec.projectileKind) {
            const pX = enemy.x + dirX * (enemy.radius + 0.35);
            const pY = enemy.y + enemy.height * 0.64;
            const pZ = enemy.z + dirZ * (enemy.radius + 0.35);
            const aimY = targetY + PLAYER_EYE_HEIGHT * 0.68 - pY;
            const hiddenScale = getHiddenQuestScale(world.stats.questsCompleted);
            const shotCount = Math.max(1, spec.multiShotCount ?? 1);
            const baseYaw = Math.atan2(toTargetX, toTargetZ);
            const horizDist = Math.max(0.1, Math.hypot(toTargetX, toTargetZ));
            const spreadStep = shotCount >= 5 ? 0.14 : 0.18;
            const earlyRangedMult = dungeon.depth <= 1 ? 0.86 : dungeon.depth === 2 ? 1.0 : 1.12;
            const dmgBase = Math.round(
              (spec.projectileDamage ?? 15) *
                (1 + (Math.min(10, dungeon.depth) - 1) * 0.22) *
                earlyRangedMult *
                hiddenScale.dmgMult *
                aiRankProf.aiDamageMult *
                ascentDmgMult *
                (shotCount > 1 ? 0.8 : 1.0),
            );
            const castHexPower =
              (spec.hexPower ?? 42 + dungeon.depth * 10) + hiddenScale.mrBonus + aiRankProf.aiHexPowerBonus;
            for (let si = 0; si < shotCount; si++) {
              const offsetAngle = (si - (shotCount - 1) * 0.5) * spreadStep;
              const shotYaw = baseYaw + offsetAngle;
              const sx = Math.sin(shotYaw) * horizDist;
              const sz = Math.cos(shotYaw) * horizDist;
              spawnProjectile(
                world,
                false,
                spec.projectileKind,
                pX,
                pY,
                pZ,
                sx,
                aimY,
                sz,
                spec.projectileSpeed ?? 15,
                dmgBase,
                spec.projectileSplash ?? 0,
                spec.statusOnHit,
                spec.statusDuration,
                events,
                { hexPower: castHexPower },
              );
            }
          }
          enemy.castCooldown =
            (spec.castCooldown ?? 2.2) *
            getHiddenQuestScale(world.stats.questsCompleted).cadenceMult *
            aiRankProf.aiCadenceMult *
            ascentCadenceMult;
          enemy.aiState =
            enemy.behavior === 'kiter' ||
            enemy.behavior === 'caster' ||
            enemy.behavior === 'debuffer' ||
            enemy.behavior === 'summoner'
              ? 'kite'
              : 'pursue';
        }
        break;
      }

      case 'pursue': {
        const tgtX = targetAlly ? targetAlly.x : seesPlayer ? player.x : enemy.lastKnownPlayerX;
        const tgtZ = targetAlly ? targetAlly.z : seesPlayer ? player.z : enemy.lastKnownPlayerZ;
        const gdx = tgtX - enemy.x;
        const gdz = tgtZ - enemy.z;
        const gDist = Math.hypot(gdx, gdz);

        if (!seesTarget && !enemy.isGiga && gDist < 1.1) {
          enemy.aiState = 'patrol';
          break;
        }

        let steerX = gDist > 0.001 ? gdx / gDist : dirX;
        let steerZ = gDist > 0.001 ? gdz / gDist : dirZ;
        // Tactical Obstacle & Pillar Corner-Wrap Steering so pursuing enemies navigate around pillars/doorframes instead of wedging!
        if (!enemy.isGiga && !enemy.isFlying) {
          const probeDist = enemy.radius + 0.9;
          const probeX = enemy.x + steerX * probeDist;
          const probeZ = enemy.z + steerZ * probeDist;
          const probeRes = resolveDungeonCollisions(dungeon, probeX, probeZ, enemy.y, enemy.radius * 0.92);
          const straightBlocked = Math.hypot(probeRes.x - probeX, probeRes.z - probeZ) > 0.14;
          if (straightBlocked) {
            const prefSign = enemy.strafeDir >= 0 ? 1 : -1;
            const candidateAngles = [
              prefSign * 0.7,
              prefSign * 1.25,
              -prefSign * 0.7,
              -prefSign * 1.25,
              prefSign * 1.75,
              -prefSign * 1.75,
            ];
            let bestScore = -Infinity;
            let bestCx = steerX;
            let bestCz = steerZ;
            let bestAngleSign = prefSign;
            for (const ang of candidateAngles) {
              const ca = Math.cos(ang);
              const sa = Math.sin(ang);
              const cx = steerX * ca - steerZ * sa;
              const cz = steerX * sa + steerZ * ca;
              const tx = enemy.x + cx * probeDist;
              const tz = enemy.z + cz * probeDist;
              const r = resolveDungeonCollisions(dungeon, tx, tz, enemy.y, enemy.radius * 0.92);
              const blockPen = Math.hypot(r.x - tx, r.z - tz);
              const progress = (r.x - enemy.x) * steerX + (r.z - enemy.z) * steerZ;
              const score = progress - blockPen * 3.5 + (Math.sign(ang) === prefSign ? 0.18 : 0);
              if (score > bestScore) {
                bestScore = score;
                bestCx = cx;
                bestCz = cz;
                bestAngleSign = Math.sign(ang) || 1;
              }
            }
            steerX = bestCx;
            steerZ = bestCz;
            enemy.strafeDir = bestAngleSign;
          }
        }
        enemy.facingYaw = Math.atan2(steerX, steerZ);

        const zigzag =
          enemy.behavior === 'swarm' || enemy.behavior === 'assassin'
            ? Math.sin(enemy.animTime * 8.5 + enemy.id) * 0.45
            : 0;
        const spd = spec.moveSpeed * slowMult;
        enemy.vx = (steerX - steerZ * zigzag) * spd;
        enemy.vz = (steerZ + steerX * zigzag) * spd;

        if (seesTarget) {
          if (
            enemy.behavior === 'kiter' ||
            enemy.behavior === 'caster' ||
            enemy.behavior === 'debuffer' ||
            enemy.behavior === 'summoner'
          ) {
            enemy.aiState = 'kite';
            break;
          }
          if (
            spec.projectileKind &&
            enemy.castCooldown <= 0 &&
            enemy.silenceTimer <= 0 &&
            distToTarget > 6.5 &&
            distToTarget < 24
          ) {
            enemy.aiState = 'cast';
            enemy.stateTimer = 0.24;
            break;
          }
          if (
            (enemy.behavior === 'charger' || enemy.behavior === 'assassin' || enemy.isGiga) &&
            enemy.chargeCooldown <= 0 &&
            distToTarget > 4.2 &&
            distToTarget < 18
          ) {
            enemy.aiState = 'charge';
            enemy.chargeTimer = enemy.isGiga ? 1.4 : 1.05;
            enemy.chargeCooldown = enemy.isGiga ? 3.5 : 6.2;
            events.push({ type: 'enemyChargeStart', enemyId: enemy.id, x: enemy.x, z: enemy.z });
            break;
          }
          if (distToTarget <= spec.attackReach && Math.abs(targetY - enemy.y) < enemy.height + 0.5) {
            enemy.aiState = 'windup';
            enemy.stateTimer = spec.windupTime * aiRankProf.aiWindupMult;
            enemy.hasDealtStrikeDamage = false;
            events.push({ type: 'enemyWindup', enemyId: enemy.id });
          }
        }
        break;
      }

      case 'windup': {
        enemy.vx *= Math.exp(-12 * dt);
        enemy.vz *= Math.exp(-12 * dt);
        enemy.facingYaw = Math.atan2(toTargetX, toTargetZ);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.aiState = 'strike';
          enemy.stateTimer = 0.14;
          enemy.vx = dirX * 5.2;
          enemy.vz = dirZ * 5.2;
          events.push({ type: 'enemyStrike', enemyId: enemy.id });
        }
        break;
      }

      case 'strike': {
        enemy.vx *= Math.exp(-9 * dt);
        enemy.vz *= Math.exp(-9 * dt);
        enemy.stateTimer -= dt;

        const targetX = targetAlly ? targetAlly.x : player.x;
        const targetZ = targetAlly ? targetAlly.z : player.z;
        if (
          !enemy.hasDealtStrikeDamage &&
          distToTarget <= spec.attackReach + 0.35 &&
          Math.abs(targetY - enemy.y) < enemy.height + 0.65 &&
          hasDungeonLineOfSight(dungeon, enemy.x, enemy.z, targetX, targetZ)
        ) {
          enemy.hasDealtStrikeDamage = true;
          const hiddenScale = getHiddenQuestScale(world.stats.questsCompleted);
          const hydraMult =
            enemy.hydraHeads !== undefined ? 0.55 + (enemy.hydraHeads / 5) * 0.45 : 1.0;
          const earlyMeleeMult = dungeon.depth <= 1 ? 0.86 : dungeon.depth === 2 ? 1.02 : 1.16;
          const meleeDmg = Math.round(
            spec.attackDamage *
              (1 + (Math.min(10, dungeon.depth) - 1) * 0.22) *
              earlyMeleeMult *
              hiddenScale.dmgMult *
              aiRankProf.aiDamageMult *
              ascentDmgMult *
              hydraMult,
          );
          const strikeHexPower =
            (spec.hexPower ?? 40 + dungeon.depth * 9) + hiddenScale.mrBonus + aiRankProf.aiHexPowerBonus;
          const struckAlly =
            targetAlly && targetAlly.hp > 0
              ? targetAlly
              : world.allies.find(
                  (a) => a.hp > 0 && Math.hypot(a.x - enemy.x, a.z - enemy.z) <= spec.attackReach + 1.4,
                );
          if (struckAlly) {
            struckAlly.hp = Math.max(0, struckAlly.hp - meleeDmg);
            struckAlly.hurtFlash = 1.0;
            if (struckAlly.hp <= 0) {
              world.feedText = `${struckAlly.name.toUpperCase()} WAS SLAIN BY ${enemy.name.toUpperCase()}!`;
              world.feedTimer = 2.4;
            }
          } else {
            hurtPlayer(
              world,
              meleeDmg,
              false,
              spec.statusOnHit,
              spec.statusDuration,
              strikeHexPower,
              events,
              enemy,
            );
            player.vx += dirX * (enemy.behavior === 'brute' || enemy.isGiga ? 9.5 : 5.2);
            player.vz += dirZ * (enemy.behavior === 'brute' || enemy.isGiga ? 9.5 : 5.2);
          }
        }

        if (enemy.stateTimer <= 0) {
          enemy.aiState = 'recovery';
          enemy.stateTimer =
            spec.attackCooldown *
            getHiddenQuestScale(world.stats.questsCompleted).cadenceMult *
            aiRankProf.aiCadenceMult *
            ascentCadenceMult;
        }
        break;
      }

      case 'recovery': {
        enemy.vx *= Math.exp(-9 * dt);
        enemy.vz *= Math.exp(-9 * dt);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.aiState =
            enemy.behavior === 'kiter' ||
            enemy.behavior === 'caster' ||
            enemy.behavior === 'debuffer' ||
            enemy.behavior === 'summoner'
              ? 'kite'
              : 'pursue';
        }
        break;
      }

      case 'staggered': {
        enemy.vx *= Math.exp(-6.5 * dt);
        enemy.vz *= Math.exp(-6.5 * dt);
        enemy.stateTimer -= dt;
        if (enemy.stateTimer <= 0) {
          enemy.aiState = 'pursue';
        }
        break;
      }
    }

    let terrainSpeedMult = 1.0;
    if (!enemy.isFlying) {
      const eTile = getTile(
        dungeon,
        worldToGrid(enemy.x, dungeon.gridSize, dungeon.tileSize),
        worldToGrid(enemy.z, dungeon.gridSize, dungeon.tileSize),
      );
      if (eTile && eTile.topographyRole === 'trench' && (eTile.floorStyle === 'mire' || eTile.floorStyle === 'swamp')) {
        terrainSpeedMult = 0.78;
      }
      if (
        hazardTickNow &&
        eTile &&
        eTile.floorStyle === 'lava' &&
        enemy.archetype !== 'magmaWarden' &&
        enemy.archetype !== 'deepElfPyro' &&
        enemy.archetype !== 'cinderDragon' &&
        enemy.archetype !== 'crimsonImp'
      ) {
        applyDamageToEnemy(world, enemy, 5, 'fire', false, false, 0, 0, 0, events, 0.5, false);
      }
    }

    enemy.x += enemy.vx * dt * terrainSpeedMult;
    enemy.z += enemy.vz * dt * terrainSpeedMult;
    if (!enemy.isGiga) {
      const collideY = enemy.isFlying ? enemy.y + 1.8 : enemy.y;
      // Monsters can agilely climb/vault over trenches, basins, ledges, and drops (up to 2.4m) just like the player!
      const eRes = resolveDungeonCollisions(dungeon, enemy.x, enemy.z, collideY, enemy.radius, 2.4);
      enemy.x = eRes.x;
      enemy.z = eRes.z;
    } else {
      const maxExtent = dungeon.gridSize * dungeon.tileSize * 0.48;
      enemy.x = clamp(enemy.x, -maxExtent, maxExtent);
      enemy.z = clamp(enemy.z, -maxExtent, maxExtent);
    }
    const baseFloor = sampleFloorHeight(dungeon, enemy.x, enemy.z);
    if (enemy.isFlying) {
      enemy.y = baseFloor + (enemy.flyAltitude ?? 1.6);
    } else if (Math.abs(baseFloor - enemy.y) > 0.28) {
      // Smooth agile vault/scramble up or drop down across height changes
      const climbRate = baseFloor > enemy.y ? 11.5 : 14.0;
      const step = climbRate * dt;
      if (Math.abs(baseFloor - enemy.y) <= step) {
        enemy.y = baseFloor;
      } else {
        enemy.y += Math.sign(baseFloor - enemy.y) * step;
      }
    } else {
      enemy.y = baseFloor;
    }

    const eSpeed = Math.hypot(enemy.vx, enemy.vz);
    if (eSpeed > 2.2 && distToPlayer < 22) {
      enemy.stepAccumulator += eSpeed * dt;
      if (enemy.stepAccumulator >= 3.2) {
        enemy.stepAccumulator = 0;
        events.push({ type: 'footstep', source: 'enemy', x: enemy.x, z: enemy.z });
      }
    }
  }

  // 10b. Two-pass Chokepoint Enemy-to-Enemy Separation + Wall Re-Clamping (prevents enemy stacking & wall clipping in doorways)
  for (let sepPass = 0; sepPass < 2; sepPass++) {
    for (let i = 0; i < world.enemies.length; i++) {
      const a = world.enemies[i];
      if (a.aiState === 'dead' || a.isGiga) continue;
      for (let j = i + 1; j < world.enemies.length; j++) {
        const b = world.enemies[j];
        if (b.aiState === 'dead' || b.isGiga) continue;
        if (Math.abs(a.y - b.y) > Math.max(a.height, b.height)) continue;
        let sx = a.x - b.x;
        let sz = a.z - b.z;
        const minS = (a.radius + b.radius) * 0.94;
        const dSq = sx * sx + sz * sz;
        if (dSq < minS * minS) {
          let d = Math.sqrt(dSq);
          if (d < 0.001) {
            const angle = ((a.id * 7 + b.id * 13) % 12) * (Math.PI / 6);
            sx = Math.cos(angle);
            sz = Math.sin(angle);
            d = 1;
          }
          const push = (minS - d) * 0.5;
          a.x += (sx / d) * push;
          a.z += (sz / d) * push;
          b.x -= (sx / d) * push;
          b.z -= (sz / d) * push;
        }
      }
    }
    for (let i = 0; i < world.enemies.length; i++) {
      const e = world.enemies[i];
      if (e.aiState === 'dead' || e.isGiga) continue;
      const collideY = e.isFlying ? e.y + 1.8 : e.y;
      const res = resolveDungeonCollisions(dungeon, e.x, e.z, collideY, e.radius, 2.4);
      e.x = res.x;
      e.z = res.z;
    }
  }

  // 11. Step Allied Summons (pursue nearest enemy & attack, or escort player)
  for (let ai = world.allies.length - 1; ai >= 0; ai--) {
    const ally = world.allies[ai];
    ally.lifeTimer -= dt;
    ally.life = ally.lifeTimer;
    ally.animTime += dt;
    ally.hurtFlash = Math.max(0, ally.hurtFlash - dt * 4.0);
    ally.attackCooldown = Math.max(0, ally.attackCooldown - dt);
    if (ally.hp <= 0 || ally.lifeTimer <= 0) {
      world.allies.splice(ai, 1);
      continue;
    }

    let nearestEnemy: EnemyState | null = null;
    let bestD = 18.0;
    for (const e of world.enemies) {
      if (e.aiState === 'dead' || e.hp <= 0) continue;
      const d = Math.hypot(e.x - ally.x, e.z - ally.z);
      if (d < bestD) {
        bestD = d;
        nearestEnemy = e;
      }
    }

    if (nearestEnemy) {
      const dx = nearestEnemy.x - ally.x;
      const dz = nearestEnemy.z - ally.z;
      const d = Math.hypot(dx, dz) || 0.001;
      ally.facingYaw = Math.atan2(dx, dz);
      if (d <= nearestEnemy.radius + 1.45) {
        ally.vx *= Math.exp(-10 * dt);
        ally.vz *= Math.exp(-10 * dt);
        if (ally.attackCooldown <= 0) {
          ally.attackCooldown = 0.95;
          const elem: WeaponElement =
            ally.kind === 'lesserDemon'
              ? 'fire'
              : ally.kind === 'ashHound'
                ? 'frost'
                : ally.kind === 'skeletalReaver' || ally.kind === 'ashWraith'
                  ? 'shadow'
                  : ally.kind === 'berserkBear' || ally.kind === 'gildedMerc'
                    ? 'iron'
                    : 'arcane';
          applyDamageToEnemy(
            world,
            nearestEnemy,
            ally.damage,
            elem,
            false,
            false,
            0.25,
            (dx / d) * 3.5,
            (dz / d) * 3.5,
            events,
            0.2,
          );
        }
      } else {
        ally.vx = (dx / d) * ally.moveSpeed;
        ally.vz = (dz / d) * ally.moveSpeed;
      }
    } else {
      const px = player.x - ally.x;
      const pz = player.z - ally.z;
      const pd = Math.hypot(px, pz) || 0.001;
      if (pd > 3.2) {
        ally.facingYaw = Math.atan2(px, pz);
        ally.vx = (px / pd) * ally.moveSpeed;
        ally.vz = (pz / pd) * ally.moveSpeed;
      } else {
        ally.vx *= Math.exp(-8 * dt);
        ally.vz *= Math.exp(-8 * dt);
      }
    }

    ally.x += ally.vx * dt;
    ally.z += ally.vz * dt;
    const aRes = resolveDungeonCollisions(dungeon, ally.x, ally.z, ally.y, 0.5, 2.4);
    ally.x = aRes.x;
    ally.z = aRes.z;
    ally.y = sampleFloorHeight(dungeon, ally.x, ally.z);
  }

  world.activeEnemyId = closestEngagedId;
  return events;
}

/**
 * Interactive occult ritual at a hidden Dungeon Cult Sanctum:
 * - 'read': Study the forbidden ledger for focused DCSS Skill XP + Chronicle entry.
 * - 'offering': Pay 45G & 20% HP blood tithe to fully replenish all Wizardry Spell Circles mid-dungeon + learn a spell/scroll!
 * - 'desecrate': Shatter the veiled effigy for Gold + rare/demonic relic + piety, awakening nearby cultists!
 */
export function interactCultSanctum(
  world: SimWorld,
  action: 'read' | 'offering' | 'desecrate',
  events: SimEvent[] = [],
): boolean {
  const sanctum = world.dungeon.cultSanctum;
  if (!sanctum) return false;
  const p = world.player;
  sanctum.discovered = true;

  if (action === 'read') {
    if (sanctum.inspected) {
      world.feedText = 'ALREADY STUDIED THIS SANCTUM.';
      world.feedTimer = 2.2;
      return false;
    }
    sanctum.inspected = true;
    distributeSkillXp(world, 140, events);
    appendChronicle(world, `Studied the ${sanctum.cultName} ledger (+140 Skill XP).`);
    world.feedText = 'LEDGER STUDIED · +140 SKILL XP';
    world.feedTimer = 3.2;
    events.push({
      type: 'cultAction',
      kind: 'read',
      summary: `+140 Skill XP from ${sanctum.cultName}`,
    });
    return true;
  }

  if (action === 'offering') {
    if (sanctum.offeringMade) {
      world.feedText = 'OFFERING ALREADY MADE HERE.';
      world.feedTimer = 2.2;
      return false;
    }
    if (sanctum.desecrated) {
      world.feedText = 'THIS SANCTUM HAS ALREADY BEEN PLUNDERED.';
      world.feedTimer = 2.2;
      return false;
    }
    if (world.gold < 45) {
      world.feedText = 'NEED 45G FOR THIS OFFERING.';
      world.feedTimer = 2.2;
      return false;
    }
    world.gold -= 45;
    const bloodCost = Math.max(5, Math.round(p.maxHp * 0.2));
    p.hp = Math.max(1, p.hp - bloodCost);
    replenishSpellSlots(p);
    sanctum.offeringMade = true;

    const hexPool: SpellId[] = [
      'vulnerableHex',
      'silenceHex',
      'confuse',
      'petrify',
      'slow',
      'blink',
      'fireball',
    ];
    const unlearned = hexPool.find((id) => !p.knownSpells.includes(id));
    let giftLabel = 'SCROLL OF TORMENT';
    if (unlearned && !CLASSES[p.classId]?.forbidsSpells) {
      learnSpell(world, unlearned);
      giftLabel = `${SPELLS[unlearned].name.toUpperCase()} (C-${CIRCLE_ROMAN[SPELLS[unlearned].circle]})`;
    } else {
      addItemToInventory(p, 'scrollTorment', 1);
    }

    appendChronicle(world, `Paid 45G and blood at ${sanctum.cultName}; spell charges restored.`);
    world.feedText = `OFFERING ACCEPTED (-${bloodCost} HP) · SPELL CHARGES FULL · +${giftLabel}`;
    world.feedTimer = 4.0;
    events.push({
      type: 'cultAction',
      kind: 'offering',
      summary: `Spell charges refilled & gained ${giftLabel}`,
    });
    return true;
  }

  if (action === 'desecrate') {
    if (sanctum.desecrated) {
      world.feedText = 'THIS SANCTUM HAS ALREADY BEEN PLUNDERED.';
      world.feedTimer = 2.2;
      return false;
    }
    sanctum.desecrated = true;
    const goldGain = 120 + world.dungeon.depth * 45;
    world.gold += goldGain;
    const pickIdx = Math.abs((world.dungeon.seed + world.dungeon.depth * 31) | 0) % RARE_DRAGON_DEMONIC_POOL.length;
    const relicId = RARE_DRAGON_DEMONIC_POOL[pickIdx];
    const relicDef = getItemDef(relicId);
    addItemToInventory(p, relicId, 1);

    if (p.godId !== 'none') {
      p.piety = Math.min(200, p.piety + 22);
      recomputePlayerStats(p);
    }

    for (const e of world.enemies) {
      if (e.aiState === 'dead') continue;
      if (Math.hypot(e.x - sanctum.x, e.z - sanctum.z) <= 22) {
        e.aiState = 'pursue';
        e.canSeePlayer = true;
        e.lastKnownPlayerX = p.x;
        e.lastKnownPlayerZ = p.z;
      }
    }
    world.cameraTrauma = clamp(world.cameraTrauma + 0.55, 0, 1);
    appendChronicle(world, `Plundered ${sanctum.cultName} for +${goldGain}G and ${relicDef?.name ?? relicId}.`);
    world.feedText = `SANCTUM PLUNDERED! +${goldGain}G · +${(relicDef?.name ?? relicId).toUpperCase()} · GUARDS ALERTED!`;
    world.feedTimer = 4.2;
    events.push({
      type: 'cultAction',
      kind: 'desecrate',
      summary: `Plundered ${sanctum.cultName} for +${goldGain}G and ${relicDef?.name ?? relicId}`,
    });
    return true;
  }

  return false;
}

