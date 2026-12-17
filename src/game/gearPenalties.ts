import { TALISMAN_FORM_META } from './dcssEquipment';
import type {
  EquipSlotKey,
  ItemDef,
  MutationEntry,
  PlayerEquipment,
  PlayerSkills,
  SkillId,
  TalismanFormId,
  WeaponClass,
} from './types';

export type ItemResolver = (id: string | null | undefined) => ItemDef | null | undefined;

export interface GearPenaltySubject {
  equipment: PlayerEquipment;
  skills: PlayerSkills;
  stats: {
    str: number;
    dex?: number;
    int?: number;
    activeForm?: TalismanFormId | null;
  };
  mutations?: MutationEntry[];
}

export type PenaltySeverity = 'none' | 'mild' | 'heavy' | 'severe';

export interface SlotRestriction {
  slot: EquipSlotKey;
  locked: boolean; // True = hard anatomical block (cannot equip)
  melded: boolean; // True = temporarily melded by active shapeshift form
  shortTag: string;
  reason: string;
}

export interface WeaponAttackProfile {
  skillId: SkillId;
  skillLabel: string;
  currentSkill: number;
  baseDelaySec: number;
  minDelaySec: number;
  minDelaySkill: number;
  skillDelaySec: number;
  armourDelaySec: number;
  shieldDelaySec: number;
  effectiveDelaySec: number;
  delayPenaltySec: number;
  atMinDelay: boolean;
  severity: PenaltySeverity;
}

export interface ArmourEncumbranceProfile {
  er: number;
  str: number;
  armourSkill: number;
  effectiveEr: number;
  evPenalty: number;
  spellFailPenalty: number;
  rangedDelayPenaltySec: number;
  stealthPenalty: number;
  recommendedStr: number;
  recommendedArmourSkill: number;
  severity: PenaltySeverity;
}

export interface ShieldPenaltyProfile {
  er: number;
  shieldsSkill: number;
  skillToOffset: number;
  effectiveEr: number;
  evPenalty: number;
  spellFailPenalty: number;
  attackDelayPenaltySec: number;
  severity: PenaltySeverity;
}

export interface ItemImpactWarning {
  tag: string;
  severity: PenaltySeverity | 'locked' | 'melded';
  color: string;
  detail: string;
}

const SKILL_DISPLAY_NAME: Record<SkillId, string> = {
  fighting: 'Fighting',
  shortBlades: 'Short Blades',
  longBlades: 'Long Blades',
  axes: 'Axes',
  macesFlails: 'Maces & Flails',
  polearms: 'Polearms',
  staves: 'Staves',
  ranged: 'Ranged',
  armour: 'Armor',
  dodging: 'Dodging',
  shields: 'Shields',
  stealth: 'Stealth',
  evocations: 'Evocations',
  shapeshifting: 'Shapeshifting',
  spellcasting: 'Spellcasting',
  conjurations: 'Conjurations',
  fireMagic: 'Fire Magic',
  iceMagic: 'Ice Magic',
  hexes: 'Hexes',
  necromancy: 'Necromancy',
  translocations: 'Translocations',
};

const SLOT_LABELS: Record<EquipSlotKey, string> = {
  headId: 'Helmets',
  amuletId: 'Amulets',
  cloakId: 'Cloaks',
  bodyId: 'Body Armor',
  weaponId: 'Weapons',
  shieldId: 'Shields',
  glovesId: 'Gloves',
  legsId: 'Leg Armor',
  ringId: 'Rings',
  ring2Id: 'Rings',
  talismanId: 'Talismans',
  bootsId: 'Boots',
};

/**
 * Slots temporarily melded (bonuses & encumbrance disabled) by each Shapeshifting form.
 * Jewellery (rings/amulet) always remains active.
 */
export const FORM_MELDED_SLOTS: Record<TalismanFormId, EquipSlotKey[]> = {
  beast: ['headId', 'glovesId', 'bootsId'],
  flux: ['glovesId'],
  maw: ['bodyId'],
  serpent: ['bodyId', 'legsId', 'bootsId'],
  blade: ['weaponId', 'shieldId', 'glovesId'],
  granite: ['cloakId', 'bootsId'],
  dragon: ['weaponId', 'shieldId', 'headId', 'bodyId', 'legsId', 'cloakId', 'glovesId', 'bootsId'],
  storm: ['weaponId', 'shieldId', 'headId', 'bodyId', 'legsId', 'cloakId', 'glovesId', 'bootsId'],
  death: ['bodyId'],
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function getWeaponSkillForClass(weaponClass?: WeaponClass): SkillId {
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

export function getItemEquipSlotKey(def: ItemDef): EquipSlotKey | null {
  if (def.category === 'weapon') return 'weaponId';
  if (def.category === 'amulet') return 'amuletId';
  if (def.category === 'talisman') return 'talismanId';
  if (def.category === 'ring') return 'ringId';
  if (def.category === 'armour') {
    switch (def.armourSlot ?? 'body') {
      case 'head':
        return 'headId';
      case 'body':
        return 'bodyId';
      case 'legs':
        return 'legsId';
      case 'cloak':
        return 'cloakId';
      case 'gloves':
        return 'glovesId';
      case 'boots':
        return 'bootsId';
      case 'shield':
        return 'shieldId';
      default:
        return 'bodyId';
    }
  }
  return null;
}

export function getMeldedSlotsForForm(formId: TalismanFormId | null | undefined): EquipSlotKey[] {
  if (!formId) return [];
  return FORM_MELDED_SLOTS[formId] ?? [];
}

export function getActiveFormId(
  subject: Pick<GearPenaltySubject, 'equipment' | 'stats'>,
  resolveItem?: ItemResolver,
): TalismanFormId | null {
  if (subject.stats.activeForm) return subject.stats.activeForm;
  if (subject.equipment.talismanId && resolveItem) {
    const tal = resolveItem(subject.equipment.talismanId);
    if (tal?.category === 'talisman' && tal.talismanForm) {
      return tal.talismanForm;
    }
  }
  return null;
}

export function getMutationRankFromList(
  mutations: MutationEntry[] | undefined,
  id: 'claws' | 'horns' | 'hooves',
): number {
  return mutations?.find((m) => m.id === id)?.rank ?? 0;
}

/**
 * Checks whether an equipment slot is physically blocked by a Rank-3 mutation
 * or temporarily melded by an active Shapeshifting form.
 */
export function getSlotRestriction(
  subject: Pick<GearPenaltySubject, 'equipment' | 'stats' | 'mutations'>,
  slot: EquipSlotKey,
  resolveItem?: ItemResolver,
): SlotRestriction | null {
  // 1. Hard anatomical mutation locks (Rank 3)
  if (slot === 'headId' && getMutationRankFromList(subject.mutations, 'horns') >= 3) {
    return {
      slot,
      locked: true,
      melded: false,
      shortTag: 'HORNS III',
      reason: 'Large Horns (Rank 3) physically prevent wearing helmets.',
    };
  }
  if (slot === 'glovesId' && getMutationRankFromList(subject.mutations, 'claws') >= 3) {
    return {
      slot,
      locked: true,
      melded: false,
      shortTag: 'CLAWS III',
      reason: 'Long Claws (Rank 3) physically prevent wearing gloves.',
    };
  }
  if (slot === 'bootsId' && getMutationRankFromList(subject.mutations, 'hooves') >= 3) {
    return {
      slot,
      locked: true,
      melded: false,
      shortTag: 'HOOVES III',
      reason: 'Hooves (Rank 3) physically prevent wearing boots.',
    };
  }

  // 2. Shapeshifting form melding (items remain equipped in slot, but inactive until mortal form)
  const activeForm = getActiveFormId(subject, resolveItem);
  if (activeForm) {
    const meldedSlots = getMeldedSlotsForForm(activeForm);
    if (meldedSlots.includes(slot)) {
      const formName = TALISMAN_FORM_META[activeForm]?.name ?? activeForm;
      return {
        slot,
        locked: false,
        melded: true,
        shortTag: 'MELDED',
        reason: `Melded into ${formName} — ${SLOT_LABELS[slot].toLowerCase()} bonuses are inactive until you return to mortal form.`,
      };
    }
  }

  return null;
}

export function isSlotMelded(
  subject: Pick<GearPenaltySubject, 'equipment' | 'stats'>,
  slot: EquipSlotKey,
  resolveItem?: ItemResolver,
): boolean {
  const activeForm = getActiveFormId(subject, resolveItem);
  if (!activeForm) return false;
  return getMeldedSlotsForForm(activeForm).includes(slot);
}

export interface TalismanSkillProfile {
  formId: TalismanFormId;
  formName: string;
  shapeshiftSkill: number;
  minSkill: number;
  maxSkill: number;
  deficit: number;
  /** Fraction of Max HP lost when below minimum Shapeshifting skill (0..0.52). */
  hpPenaltyPct: number;
  /** Stat & power scaling multiplier from Shapeshifting skill (0.70 below min -> 1.00 at min -> 1.80 at cap). */
  scaleFactor: number;
  /** Progress percentage between minSkill and maxSkill (0..100). */
  capProgressPct: number;
  severity: PenaltySeverity;
}

/**
 * Evaluates a Shapeshifting talisman against the player's Shapeshifting skill:
 * - Below minimum skill: still equippable, but incurs a steep Max HP penalty proportional to the deficit.
 * - Between minimum and cap: scales form AC, EV, Slay, stats, and bonuses smoothly up to each talisman's cap.
 */
export function getTalismanSkillProfile(
  subject: Pick<GearPenaltySubject, 'skills'>,
  formId: TalismanFormId,
): TalismanSkillProfile {
  const spec = TALISMAN_FORM_META[formId];
  const shapeshiftSkill = subject.skills?.shapeshifting?.level ?? 0;
  const minSkill = spec?.minShapeshiftSkill ?? 0;
  const maxSkill = Math.max(minSkill + 4, spec?.maxShapeshiftSkill ?? 12);
  const deficit = Math.max(0, minSkill - shapeshiftSkill);

  // Steep Max HP reduction when equipping high-tier talismans below their minimum skill (up to -52%)
  const hpPenaltyPct =
    deficit > 0 ? Math.round(clamp(deficit * 0.048, 0.04, 0.52) * 100) / 100 : 0;

  let scaleFactor = 1.0;
  let capProgressPct = 0;
  if (deficit > 0) {
    scaleFactor = Math.round(clamp(1.0 - deficit * 0.03, 0.65, 0.98) * 100) / 100;
  } else {
    const span = Math.max(1, maxSkill - minSkill);
    const t = clamp((shapeshiftSkill - minSkill) / span, 0, 1);
    scaleFactor = Math.round((1.0 + t * 0.8) * 100) / 100;
    capProgressPct = Math.round(t * 100);
  }

  let severity: PenaltySeverity = 'none';
  if (hpPenaltyPct >= 0.25) severity = 'severe';
  else if (hpPenaltyPct >= 0.12) severity = 'heavy';
  else if (hpPenaltyPct > 0) severity = 'mild';

  return {
    formId,
    formName: spec?.name ?? formId,
    shapeshiftSkill,
    minSkill,
    maxSkill,
    deficit: Math.round(deficit * 10) / 10,
    hpPenaltyPct,
    scaleFactor,
    capProgressPct,
    severity,
  };
}

/**
 * Computes weapon base swing delay, minimum delay, and the skill level needed
 * to reach mindelay. Heavier and higher-tier weapons swing dramatically slower
 * at zero skill, while training the matching weapon skill speeds swings down to mindelay.
 */
export function getWeaponBaseTiming(weapon: ItemDef): {
  baseDelaySec: number;
  minDelaySec: number;
  minDelaySkill: number;
} {
  if (
    weapon.baseDelaySec !== undefined &&
    weapon.minDelaySec !== undefined &&
    weapon.minDelaySkill !== undefined
  ) {
    return {
      baseDelaySec: weapon.baseDelaySec,
      minDelaySec: weapon.minDelaySec,
      minDelaySkill: weapon.minDelaySkill,
    };
  }

  const dmg = weapon.damage ?? 18;
  const twoHanded = Boolean(weapon.twoHanded);
  const ranged = Boolean(weapon.ranged);
  const cls = weapon.weaponClass ?? 'sword';

  let baseDelaySec: number;
  let minDelaySec: number;
  let minDelaySkill: number;

  if (cls === 'dagger') {
    // Crisp, snappy Short Blades right out of the gate (e.g., Short Sword ~0.39s -> 0.24s mindelay)
    baseDelaySec = 0.36 + Math.max(0, dmg - 14) * 0.008;
    minDelaySec = 0.24;
    minDelaySkill = Math.round(clamp(8 + (dmg - 14) * 0.25, 8, 12));
  } else if (ranged) {
    if (cls === 'crossbow') {
      baseDelaySec = twoHanded
        ? 1.05 + Math.max(0, dmg - 26) * 0.026
        : 0.72 + Math.max(0, dmg - 22) * 0.018;
      minDelaySec = twoHanded ? 0.44 : 0.36;
      minDelaySkill = Math.round(clamp(twoHanded ? 14 + (dmg - 26) * 0.26 : 10 + (dmg - 22) * 0.2, 10, 22));
    } else {
      baseDelaySec = twoHanded
        ? 0.74 + Math.max(0, dmg - 20) * 0.022
        : 0.48 + Math.max(0, dmg - 16) * 0.014;
      minDelaySec = twoHanded ? 0.38 : 0.32;
      minDelaySkill = Math.round(clamp(twoHanded ? 12 + (dmg - 20) * 0.3 : 8 + (dmg - 16) * 0.2, 8, 20));
    }
  } else if (twoHanded) {
    // Mid-tier 2H weapons (Battleaxe, Halberd, Dire Flail) start slow (~0.85-1.15s) while
    // apex endgame 2H behemoths (Executioner's Axe, Triple Sword, Giant Spiked Club, dmg >= 50)
    // swing painfully slowly at 0 skill (>=1.5s) until trained down to mindelay.
    const apexExtra = Math.max(0, dmg - 46) * 0.048;
    baseDelaySec = 0.84 + Math.max(0, dmg - 32) * 0.02 + apexExtra;
    minDelaySec = 0.38 + Math.max(0, dmg - 46) * 0.004;
    minDelaySkill = Math.round(clamp(14 + Math.max(0, dmg - 34) * 0.32, 14, 24));
  } else if (cls === 'staff') {
    baseDelaySec = 0.46 + Math.max(0, dmg - 18) * 0.012;
    minDelaySec = 0.32;
    minDelaySkill = Math.round(clamp(10 + Math.max(0, dmg - 20) * 0.22, 10, 14));
  } else if (cls === 'axe' || cls === 'club') {
    baseDelaySec = 0.43 + Math.max(0, dmg - 22) * 0.011;
    minDelaySec = 0.31 + Math.max(0, dmg - 38) * 0.003;
    minDelaySkill = Math.round(clamp(10 + Math.max(0, dmg - 22) * 0.24, 10, 15));
  } else if (cls === 'polearm') {
    baseDelaySec = 0.44 + Math.max(0, dmg - 22) * 0.012;
    minDelaySec = 0.32;
    minDelaySkill = Math.round(clamp(10 + Math.max(0, dmg - 22) * 0.24, 10, 15));
  } else {
    // One-handed Long Blades
    baseDelaySec = 0.45 + Math.max(0, dmg - 18) * 0.015;
    minDelaySec = 0.32 + Math.max(0, dmg - 38) * 0.003;
    minDelaySkill = Math.round(clamp(10 + Math.max(0, dmg - 20) * 0.22, 10, 15));
  }

  // Fast/agile weapons with explicit speedMult > 1.0 (e.g., Quick Blades, fast relics) swing briskly
  if ((weapon.speedMult ?? 1) > 1.0) {
    const fastFactor = clamp(1 / Math.pow(weapon.speedMult!, 1.35), 0.62, 1.0);
    baseDelaySec *= fastFactor;
    minDelaySec *= Math.max(0.75, fastFactor);
  }

  // Brand adjustments (Speed speeds up cadence; Heavy slows cadence for massive hits)
  if (weapon.weaponBrand === 'speed') {
    baseDelaySec *= 0.8;
    minDelaySec *= 0.8;
  } else if (weapon.weaponBrand === 'heavy') {
    baseDelaySec += 0.22;
    minDelaySec += 0.1;
  }

  baseDelaySec = Math.round(clamp(baseDelaySec, 0.30, 2.05) * 100) / 100;
  minDelaySec = Math.round(clamp(minDelaySec, 0.22, Math.min(0.85, baseDelaySec - 0.08)) * 100) / 100;

  return { baseDelaySec, minDelaySec, minDelaySkill };
}

/**
 * Computes live Armour Encumbrance Rating (ER) penalties for the player's body + leg armour.
 * Heavy ER with low Strength and low Armour skill tanks Evasion, increases Spell Failure,
 * slows Ranged attacks, and penalizes Stealth.
 */
export function getArmourEncumbranceProfile(
  subject: GearPenaltySubject,
  resolveItem: ItemResolver,
  overrideBody?: ItemDef | null,
  overrideLegs?: ItemDef | null,
): ArmourEncumbranceProfile {
  const bodyMelded = overrideBody === undefined && isSlotMelded(subject, 'bodyId', resolveItem);
  const legsMelded = overrideLegs === undefined && isSlotMelded(subject, 'legsId', resolveItem);

  const body =
    overrideBody !== undefined
      ? overrideBody
      : bodyMelded
        ? undefined
        : resolveItem(subject.equipment.bodyId);
  const legs =
    overrideLegs !== undefined
      ? overrideLegs
      : legsMelded
        ? undefined
        : resolveItem(subject.equipment.legsId);

  const er = Math.round(((body?.encumbrance ?? 0) + (legs?.encumbrance ?? 0) * 0.4) * 10) / 10;
  const str = subject.stats.str;
  const armourSkill = subject.skills?.armour?.level ?? 0;

  // Light leather/ring armour feels natural for any adventurer; heavy plate/crystal plate
  // still imposes severe EV, Spell Failure, Ranged, and Stealth penalties until offset.
  const strMitigation = Math.max(0, str - 9) * 0.6;
  const skillMitigation = armourSkill * 0.68;
  const effectiveEr = Math.max(0, Math.round((er - strMitigation - skillMitigation) * 10) / 10);

  const evPenalty = effectiveEr > 2.5 ? Math.round((effectiveEr - 1.5) * 0.65) : 0;
  const spellFailPenalty = effectiveEr > 1.5 ? Math.round(effectiveEr * 3.3) : 0;
  const rangedDelayPenaltySec =
    effectiveEr > 2.5 ? Math.round((effectiveEr - 1.5) * 0.03 * 100) / 100 : 0;
  const stealthPenalty = effectiveEr > 1.5 ? Math.round(effectiveEr * 1.05) : 0;

  const recommendedStr = er > 0 ? Math.ceil(9 + er * 0.85) : 10;
  const recommendedArmourSkill = er > 0 ? Math.ceil(er * 0.8) : 0;

  const severity: PenaltySeverity =
    effectiveEr <= 2.5
      ? 'none'
      : effectiveEr <= 5.5
        ? 'mild'
        : effectiveEr <= 10.5
          ? 'heavy'
          : 'severe';

  return {
    er,
    str,
    armourSkill,
    effectiveEr,
    evPenalty,
    spellFailPenalty,
    rangedDelayPenaltySec,
    stealthPenalty,
    recommendedStr,
    recommendedArmourSkill,
    severity,
  };
}

/**
 * Computes live Shield Encumbrance penalties (EV loss, Spell Failure, and slight swing drag)
 * until the Shields skill is trained high enough to offset the shield's weight.
 */
export function getShieldPenaltyProfile(
  subject: GearPenaltySubject,
  resolveItem: ItemResolver,
  overrideShield?: ItemDef | null,
): ShieldPenaltyProfile {
  const shieldMelded =
    overrideShield === undefined && isSlotMelded(subject, 'shieldId', resolveItem);
  const shield =
    overrideShield !== undefined
      ? overrideShield
      : shieldMelded
        ? undefined
        : resolveItem(subject.equipment.shieldId);

  const er = shield?.encumbrance ?? 0;
  const shieldsSkill = subject.skills?.shields?.level ?? 0;
  const skillToOffset = er > 0 ? Math.max(3, Math.round(er * 1.8)) : 0;

  const unmitigatedRatio =
    er > 0 && skillToOffset > 0 ? clamp(1 - shieldsSkill / skillToOffset, 0, 1) : 0;
  const effectiveEr = Math.round(er * unmitigatedRatio * 10) / 10;

  // Bucklers (ER 2) are nimble; Kite Shields (ER 6) are moderate; Tower Shields (ER 12) punish untrained users heavily.
  const evPenalty = effectiveEr > 1.5 ? Math.round(effectiveEr * 0.5) : 0;
  const spellFailPenalty = effectiveEr > 1.0 ? Math.round(effectiveEr * 2.6) : 0;
  const attackDelayPenaltySec =
    effectiveEr > 3.0 ? Math.round((effectiveEr - 2.0) * 0.025 * 100) / 100 : 0;

  const severity: PenaltySeverity =
    effectiveEr <= 1.5
      ? 'none'
      : effectiveEr <= 4.2
        ? 'mild'
        : effectiveEr <= 7.5
          ? 'heavy'
          : 'severe';

  return {
    er,
    shieldsSkill,
    skillToOffset,
    effectiveEr,
    evPenalty,
    spellFailPenalty,
    attackDelayPenaltySec,
    severity,
  };
}

/**
 * Computes the complete live weapon swing/shot delay profile for a specific weapon
 * in this character's hands (combining weapon skill mindelay progression, heavy armour
 * ranged drag, and unmitigated shield drag for 1H weapons).
 */
export function getWeaponAttackProfile(
  subject: GearPenaltySubject,
  weapon: ItemDef,
  resolveItem: ItemResolver,
): WeaponAttackProfile {
  const skillId = getWeaponSkillForClass(weapon.weaponClass);
  const currentSkill = subject.skills?.[skillId]?.level ?? 0;
  const { baseDelaySec, minDelaySec, minDelaySkill } = getWeaponBaseTiming(weapon);

  const rawRatio = minDelaySkill > 0 ? clamp(currentSkill / minDelaySkill, 0, 1) : 1;
  // Concave curve: skill 0 suffers full brutal delay, while early training yields rewarding speedup.
  const progress = rawRatio <= 0 ? 0 : rawRatio >= 1 ? 1 : Math.pow(rawRatio, 0.72);
  const skillDelaySec =
    Math.round((baseDelaySec - (baseDelaySec - minDelaySec) * progress) * 100) / 100;

  const armourProf = weapon.ranged
    ? getArmourEncumbranceProfile(subject, resolveItem)
    : null;
  const armourDelaySec = armourProf ? armourProf.rangedDelayPenaltySec : 0;

  const shieldProf = !weapon.twoHanded
    ? getShieldPenaltyProfile(subject, resolveItem)
    : null;
  const shieldDelaySec = shieldProf ? shieldProf.attackDelayPenaltySec : 0;

  const effectiveDelaySec =
    Math.round((skillDelaySec + armourDelaySec + shieldDelaySec) * 100) / 100;
  const delayPenaltySec = Math.max(0, Math.round((effectiveDelaySec - minDelaySec) * 100) / 100);
  const atMinDelay = currentSkill >= minDelaySkill && armourDelaySec <= 0.01 && shieldDelaySec <= 0.01;

  const severity: PenaltySeverity =
    delayPenaltySec <= 0.08
      ? 'none'
      : delayPenaltySec <= 0.28
        ? 'mild'
        : delayPenaltySec <= 0.62
          ? 'heavy'
          : 'severe';

  return {
    skillId,
    skillLabel: SKILL_DISPLAY_NAME[skillId],
    currentSkill,
    baseDelaySec,
    minDelaySec,
    minDelaySkill,
    skillDelaySec,
    armourDelaySec,
    shieldDelaySec,
    effectiveDelaySec,
    delayPenaltySec,
    atMinDelay,
    severity,
  };
}

/**
 * Returns a natural melee weapon when an active Shapeshifting form melds the player's weapon slot
 * (Blade Form, Dragon Form, Storm Form).
 */
export function getNaturalFormWeapon(
  formId: TalismanFormId,
  shapeshiftingSkill: number,
): ItemDef {
  const scale = Math.round(shapeshiftingSkill * 1.4);
  if (formId === 'dragon') {
    return {
      id: '__form_dragon_claws',
      name: 'Draconic Claws',
      shortLabel: 'DrgClaws',
      category: 'weapon',
      weaponClass: 'axe',
      weaponModel: 'warAxe',
      cleave: true,
      element: 'fire',
      weaponBrand: 'flaming',
      damage: 36 + scale,
      reach: 3.9,
      arcRad: 1.65,
      baseDelaySec: 0.62,
      minDelaySec: 0.48,
      minDelaySkill: 10,
      stunChance: 0.28,
      knockback: 7.2,
      color: '#f97316',
      description: 'Colossal flaming draconic claws.',
    };
  }
  if (formId === 'storm') {
    return {
      id: '__form_storm_fists',
      name: 'Tempest Fists',
      shortLabel: 'StormFst',
      category: 'weapon',
      weaponClass: 'sword',
      weaponModel: 'longsword',
      cleave: true,
      element: 'shock',
      weaponBrand: 'electrocution',
      damage: 32 + scale,
      reach: 3.7,
      arcRad: 1.55,
      baseDelaySec: 0.54,
      minDelaySec: 0.4,
      minDelaySkill: 10,
      stunChance: 0.22,
      knockback: 6.0,
      color: '#38bdf8',
      description: 'Crackling arcs of living lightning.',
    };
  }
  // Blade Form
  return {
    id: '__form_blade_hands',
    name: 'Scythe-Blade Hands',
    shortLabel: 'BladeHnd',
    category: 'weapon',
    weaponClass: 'sword',
    weaponModel: 'katana',
    element: 'iron',
    damage: 30 + scale,
    reach: 3.45,
    arcRad: 1.45,
    baseDelaySec: 0.52,
    minDelaySec: 0.38,
    minDelaySkill: 10,
    stunChance: 0.16,
    knockback: 4.5,
    color: '#e2e8f0',
    description: 'Razor-sharp living blades extending from your forearms.',
  };
}

/**
 * Computes a concise warning badge & detail string for any equippable item in
 * inventory grids, tooltips, and shops so players immediately understand soft
 * penalties and hard locks before equipping or buying.
 */
export function getItemImpactWarning(
  subject: GearPenaltySubject,
  item: ItemDef,
  resolveItem: ItemResolver,
): ItemImpactWarning | null {
  const slotKey = getItemEquipSlotKey(item);
  if (slotKey) {
    const restriction = getSlotRestriction(subject, slotKey, resolveItem);
    if (restriction?.locked) {
      return {
        tag: 'LOCKED',
        severity: 'locked',
        color: '#f87171',
        detail: restriction.reason,
      };
    }
    if (restriction?.melded) {
      return {
        tag: 'MELDED',
        severity: 'melded',
        color: '#c084fc',
        detail: restriction.reason,
      };
    }
  }

  if (item.category === 'weapon') {
    const wp = getWeaponAttackProfile(subject, item, resolveItem);
    if (wp.severity === 'severe') {
      return {
        tag: 'VERY SLOW',
        severity: 'severe',
        color: '#f87171',
        detail: `${wp.effectiveDelaySec.toFixed(2)}s/swing (min ${wp.minDelaySec.toFixed(2)}s at ${wp.skillLabel} ${wp.minDelaySkill})`,
      };
    }
    if (wp.severity === 'heavy') {
      return {
        tag: 'SLOW',
        severity: 'heavy',
        color: '#fb923c',
        detail: `${wp.effectiveDelaySec.toFixed(2)}s/swing (train ${wp.skillLabel} to ${wp.minDelaySkill})`,
      };
    }
  }

  if (item.category === 'armour' && (item.armourSlot === 'body' || item.armourSlot === 'legs')) {
    const ap =
      item.armourSlot === 'body'
        ? getArmourEncumbranceProfile(subject, resolveItem, item, null)
        : getArmourEncumbranceProfile(subject, resolveItem, null, item);
    if (ap.severity === 'severe') {
      return {
        tag: 'HEAVY ER',
        severity: 'severe',
        color: '#f87171',
        detail: `ER ${ap.er}: -${ap.evPenalty} EV, +${ap.spellFailPenalty}% spell fail (needs STR ${ap.recommendedStr} / Armor ${ap.recommendedArmourSkill})`,
      };
    }
    if (ap.severity === 'heavy') {
      return {
        tag: 'BULKY',
        severity: 'heavy',
        color: '#fb923c',
        detail: `ER ${ap.er}: -${ap.evPenalty} EV, +${ap.spellFailPenalty}% spell fail`,
      };
    }
  }

  if (item.category === 'armour' && item.armourSlot === 'shield') {
    const sp = getShieldPenaltyProfile(subject, resolveItem, item);
    if (sp.severity === 'severe') {
      return {
        tag: 'HEAVY SH',
        severity: 'severe',
        color: '#f87171',
        detail: `Shield ER ${sp.er}: -${sp.evPenalty} EV, +${sp.spellFailPenalty}% spell fail (Shields ${sp.shieldsSkill.toFixed(0)}/${sp.skillToOffset})`,
      };
    }
    if (sp.severity === 'heavy') {
      return {
        tag: 'SH PEN',
        severity: 'heavy',
        color: '#fb923c',
        detail: `Shield ER ${sp.er}: -${sp.evPenalty} EV, +${sp.spellFailPenalty}% spell fail (Shields ${sp.shieldsSkill.toFixed(0)}/${sp.skillToOffset})`,
      };
    }
  }

  if (item.category === 'talisman' && item.talismanForm) {
    const tp = getTalismanSkillProfile(subject, item.talismanForm);
    if (tp.hpPenaltyPct > 0) {
      const pct = Math.round(tp.hpPenaltyPct * 100);
      return {
        tag: `HP -${pct}%`,
        severity: tp.severity,
        color: tp.severity === 'severe' ? '#f87171' : '#fb923c',
        detail: `Shapeshifting ${tp.shapeshiftSkill.toFixed(0)}/${tp.minSkill} min: -${pct}% Max HP while shifted (scales up to ${tp.maxSkill})`,
      };
    }
  }

  return null;
}
