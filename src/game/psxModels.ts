import * as THREE from 'three';
import {
  attachMonsterBackFeature,
  buildAlienMonsterHead,
  getMonsterBodyTraits,
  getMonsterVisageId,
  type BuiltMonsterHead,
  type VisageGeoBank,
  type VisageMatBank,
} from './monsterVisages';
import type { EnemyArchetype, SummonAllyKind, TownAnimalSpecies, TownNpcRole } from './types';

export { getMonsterBodyTraits, getMonsterVisageId };

export type PsxTexturePattern =
  | 'cloth'
  | 'robe'
  | 'armor'
  | 'skin'
  | 'fur'
  | 'chitin'
  | 'scales'
  | 'stone'
  | 'bone'
  | 'slime'
  | 'wood'
  | 'gold'
  | 'flame';

export type HumanoidGarbStyle =
  | 'robe'
  | 'tunic'
  | 'coat'
  | 'apron'
  | 'armor'
  | 'dress'
  | 'shawlDress'
  | 'royalRobe'
  | 'motley';

export type HumanoidHeadgear =
  | 'none'
  | 'hood'
  | 'mitre'
  | 'helm'
  | 'cap'
  | 'beret'
  | 'featherCap'
  | 'bonnet'
  | 'hat'
  | 'crown'
  | 'jester'
  | 'hairShort'
  | 'hairLong'
  | 'hairBun';

export type HumanoidProp =
  | 'none'
  | 'cane'
  | 'staff'
  | 'halberd'
  | 'shield'
  | 'scepter'
  | 'lute'
  | 'tray'
  | 'ledger'
  | 'satchel'
  | 'tankard';

export interface HumanoidVisualPreset {
  id: string;
  spriteUrl: string;
  garb: HumanoidGarbStyle;
  headgear: HumanoidHeadgear;
  prop: HumanoidProp;
  beard?: boolean;
  bareArms?: boolean;
  cape?: boolean;
  elfEars?: boolean;
  skin: string;
  primary: string;
  secondary: string;
  trim: string;
  hair: string;
  boots: string;
  height: number;
  shoulderScale: number;
}

export interface AnimalVisualPreset {
  id: string;
  species: TownAnimalSpecies;
  spriteUrl: string;
  coat: string;
  belly: string;
  earInner: string;
  accent: string;
  length: number;
  height: number;
}

export type MonsterBodyPlan =
  | 'arachnid'
  | 'insectWinged'
  | 'serpent'
  | 'hydra'
  | 'floatingEye'
  | 'floatingOrb'
  | 'centaur'
  | 'slime'
  | 'dragon'
  | 'wingedDemon'
  | 'humanoidArmored'
  | 'humanoidRobed'
  | 'humanoidSkulled'
  | 'brute'
  | 'twoHeadedBrute'
  | 'colossusBell'
  | 'abomination'
  | 'beast';

export interface MonsterVisualPreset {
  bodyPlan: MonsterBodyPlan;
  spriteUrl: string;
  primary: string;
  secondary: string;
  trim: string;
  skin: string;
  glow: string;
  pattern: PsxTexturePattern;
  weapon?: 'none' | 'blade' | 'axe' | 'club' | 'staff' | 'bow' | 'scythe' | 'spear' | 'shieldBlade' | 'flameOrb';
  headgear?: 'none' | 'hood' | 'helm' | 'crown' | 'mitre' | 'hornedMitre' | 'horns' | 'elfHair' | 'halo';
  wings?: 'none' | 'bat' | 'feather' | 'insect';
  glowEyes?: boolean;
  hovering?: boolean;
  spikedPauldrons?: boolean;
  cape?: boolean;
  headCount?: number;
}

export interface PsxActorAnimState {
  mode: 'idle' | 'move' | 'windup' | 'cast' | 'hurt' | 'dead';
  phase: number;
  speed?: number;
  deathProgress?: number;
  flying?: boolean;
}

export interface PsxActorRig {
  group: THREE.Group;
  animate: (nowSec: number, state: PsxActorAnimState) => void;
  setTint: (hex: number, opacity?: number) => void;
  setEmissiveBoost: (hex: number, intensity?: number) => void;
  dispose: () => void;
}

export type CompassBearingLabel = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

/**
 * Pure compass direction helper matching the engine's camera convention:
 * fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw)
 * yaw = 0 -> North (-Z), yaw = -PI/2 -> East (+X), yaw = PI -> South (+Z), yaw = +PI/2 -> West (-X).
 */
export function getCompassHeading(yawRad: number): {
  label: CompassBearingLabel;
  degrees: number;
  normalizedRad: number;
} {
  const rawDeg = ((-yawRad * 180) / Math.PI) % 360;
  const degrees = ((rawDeg % 360) + 360) % 360;
  const labels: CompassBearingLabel[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(degrees / 45) % 8;
  return {
    label: labels[idx],
    degrees,
    normalizedRad: (degrees * Math.PI) / 180,
  };
}

// ---------------------------------------------------------------------------
// 36 Exact Sprite-Matched Townsfolk, NPC & Court Blueprints
// Every anatomy, headgear, prop & fallback palette matches its exact 2D PNG,
// and in the browser the PNG's real pixel art wraps onto the 3D polygons!
// ---------------------------------------------------------------------------

export const TOWN_NPC_PRESETS: Record<TownNpcRole, { male: HumanoidVisualPreset; female: HumanoidVisualPreset }> = {
  guildmaster: {
    male: {
      id: 'role_m_guildmaster',
      spriteUrl: '/sprites/townsfolk/role_m_guildmaster.png',
      garb: 'coat',
      headgear: 'hairShort',
      prop: 'none',
      skin: '#b89474',
      primary: '#9c221a',
      secondary: '#1c2430',
      trim: '#c99c42',
      hair: '#2a2224',
      boots: '#181e24',
      height: 1.96,
      shoulderScale: 1.08,
    },
    female: {
      id: 'role_f_guildmaster',
      spriteUrl: '/sprites/townsfolk/role_f_guildmaster.png',
      garb: 'coat',
      headgear: 'hairBun',
      prop: 'ledger',
      cape: true,
      skin: '#c49f80',
      primary: '#7c2430',
      secondary: '#222a38',
      trim: '#d2ae58',
      hair: '#3a241e',
      boots: '#1d1c22',
      height: 1.88,
      shoulderScale: 0.94,
    },
  },
  innkeeper: {
    male: {
      id: 'role_m_innkeeper',
      spriteUrl: '/sprites/townsfolk/role_m_innkeeper.png',
      garb: 'apron',
      headgear: 'cap',
      prop: 'tankard',
      skin: '#b88e6c',
      primary: '#9e3e12',
      secondary: '#d6ccb6',
      trim: '#3a2c24',
      hair: '#2a2d32',
      boots: '#241e1a',
      height: 1.9,
      shoulderScale: 1.12,
    },
    female: {
      id: 'role_f_innkeeper',
      spriteUrl: '/sprites/townsfolk/role_f_innkeeper.png',
      garb: 'dress',
      headgear: 'hairBun',
      prop: 'tray',
      skin: '#c8a080',
      primary: '#823f26',
      secondary: '#dfd4be',
      trim: '#4a3524',
      hair: '#583422',
      boots: '#261e18',
      height: 1.84,
      shoulderScale: 0.92,
    },
  },
  priest: {
    male: {
      id: 'role_m_priest',
      spriteUrl: '/sprites/townsfolk/role_m_priest.png',
      garb: 'robe',
      headgear: 'mitre',
      prop: 'none',
      skin: '#b89678',
      primary: '#d8dee6',
      secondary: '#1d4694',
      trim: '#b89b3c',
      hair: '#7a7e84',
      boots: '#1c2028',
      height: 1.98,
      shoulderScale: 1.0,
    },
    female: {
      id: 'role_f_priest',
      spriteUrl: '/sprites/townsfolk/role_f_priest.png',
      garb: 'robe',
      headgear: 'hood',
      prop: 'none',
      skin: '#bd9b7e',
      primary: '#d8e0ea',
      secondary: '#18499c',
      trim: '#c4a238',
      hair: '#18499c',
      boots: '#1b202a',
      height: 1.88,
      shoulderScale: 0.92,
    },
  },
  sage: {
    male: {
      id: 'role_m_sage',
      spriteUrl: '/sprites/townsfolk/role_m_sage.png',
      garb: 'robe',
      headgear: 'hood',
      prop: 'staff',
      beard: true,
      skin: '#b59272',
      primary: '#16247c',
      secondary: '#0d154c',
      trim: '#d4dce6',
      hair: '#d4dce6',
      boots: '#14182a',
      height: 1.94,
      shoulderScale: 1.02,
    },
    female: {
      id: 'role_f_sage',
      spriteUrl: '/sprites/townsfolk/role_f_sage.png',
      garb: 'robe',
      headgear: 'hood',
      prop: 'staff',
      skin: '#c4a286',
      primary: '#263878',
      secondary: '#16224e',
      trim: '#c2a656',
      hair: '#3a3442',
      boots: '#1a1e2e',
      height: 1.86,
      shoulderScale: 0.92,
    },
  },
  guard: {
    male: {
      id: 'role_m_guard',
      spriteUrl: '/sprites/townsfolk/role_m_guard.png',
      garb: 'armor',
      headgear: 'helm',
      prop: 'shield',
      skin: '#b58d6c',
      primary: '#d8e0e8',
      secondary: '#1c448e',
      trim: '#6e7e94',
      hair: '#5a6678',
      boots: '#242934',
      height: 1.96,
      shoulderScale: 1.14,
    },
    female: {
      id: 'role_f_guard',
      spriteUrl: '/sprites/townsfolk/role_f_guard.png',
      garb: 'armor',
      headgear: 'hairShort',
      prop: 'halberd',
      cape: true,
      skin: '#ba9272',
      primary: '#8e98a6',
      secondary: '#183e88',
      trim: '#c0cad8',
      hair: '#222630',
      boots: '#48505e',
      height: 1.9,
      shoulderScale: 1.0,
    },
  },
  merchant: {
    male: {
      id: 'role_m_merchant',
      spriteUrl: '/sprites/townsfolk/role_m_merchant.png',
      garb: 'coat',
      headgear: 'cap',
      prop: 'none',
      skin: '#b58e6c',
      primary: '#b58014',
      secondary: '#cfd8e2',
      trim: '#754e0e',
      hair: '#2a2824',
      boots: '#161a20',
      height: 1.92,
      shoulderScale: 1.06,
    },
    female: {
      id: 'role_f_merchant',
      spriteUrl: '/sprites/townsfolk/role_f_merchant.png',
      garb: 'coat',
      headgear: 'beret',
      prop: 'ledger',
      skin: '#bc9574',
      primary: '#1d322a',
      secondary: '#2c4238',
      trim: '#9e3e12',
      hair: '#9e3e12',
      boots: '#181c20',
      height: 1.86,
      shoulderScale: 0.94,
    },
  },
};

export const COURT_NPC_PRESETS: Record<'rulerMale' | 'rulerFemale' | 'jester', HumanoidVisualPreset> = {
  rulerMale: {
    id: 'court_king',
    spriteUrl: '/sprites/townsfolk/court_king.png',
    garb: 'royalRobe',
    headgear: 'crown',
    prop: 'scepter',
    beard: true,
    cape: true,
    skin: '#bc9678',
    primary: '#8c161e',
    secondary: '#181c28',
    trim: '#e2e6ee',
    hair: '#a6aeb8',
    boots: '#1a1a22',
    height: 2.04,
    shoulderScale: 1.14,
  },
  rulerFemale: {
    id: 'court_queen',
    spriteUrl: '/sprites/townsfolk/court_queen.png',
    garb: 'royalRobe',
    headgear: 'crown',
    prop: 'scepter',
    cape: true,
    skin: '#cba688',
    primary: '#781830',
    secondary: '#e2e6ee',
    trim: '#d6b248',
    hair: '#4a3228',
    boots: '#241a22',
    height: 1.96,
    shoulderScale: 0.96,
  },
  jester: {
    id: 'court_jester',
    spriteUrl: '/sprites/townsfolk/court_jester.png',
    garb: 'motley',
    headgear: 'jester',
    prop: 'none',
    skin: '#be9878',
    primary: '#9e1c1c',
    secondary: '#c48d18',
    trim: '#d8b23a',
    hair: '#9e1c1c',
    boots: '#1c2228',
    height: 1.86,
    shoulderScale: 0.98,
  },
};

export const CITIZEN_PRESETS: HumanoidVisualPreset[] = [
  // 0..5: Primary Male Townsfolk
  {
    id: 'cit_m_woodsman',
    spriteUrl: '/sprites/townsfolk/cit_m_woodsman.png',
    garb: 'tunic',
    headgear: 'cap',
    prop: 'cane',
    skin: '#b88e6c',
    primary: '#4b5e3c',
    secondary: '#3c3024',
    trim: '#7d603c',
    hair: '#423022',
    boots: '#261e18',
    height: 1.9,
    shoulderScale: 1.06,
  },
  {
    id: 'cit_m_courier',
    spriteUrl: '/sprites/townsfolk/cit_m_courier.png',
    garb: 'tunic',
    headgear: 'cap',
    prop: 'satchel',
    skin: '#bc9472',
    primary: '#354c6e',
    secondary: '#4c3e32',
    trim: '#b89452',
    hair: '#3e2d20',
    boots: '#241e18',
    height: 1.88,
    shoulderScale: 1.0,
  },
  {
    id: 'cit_m_burgher1',
    spriteUrl: '/sprites/townsfolk/cit_m_burgher1.png',
    garb: 'coat',
    headgear: 'hat',
    prop: 'cane',
    skin: '#be9878',
    primary: '#5d4736',
    secondary: '#363230',
    trim: '#9e8254',
    hair: '#4c4640',
    boots: '#201c1a',
    height: 1.9,
    shoulderScale: 1.06,
  },
  {
    id: 'cit_m_elder1',
    spriteUrl: '/sprites/townsfolk/cit_m_elder1.png',
    garb: 'robe',
    headgear: 'hood',
    prop: 'cane',
    beard: true,
    skin: '#b89476',
    primary: '#c8d2de',
    secondary: '#7a8696',
    trim: '#2c303a',
    hair: '#dce2ea',
    boots: '#24262c',
    height: 1.88,
    shoulderScale: 1.0,
  },
  {
    id: 'cit_m_tavern',
    spriteUrl: '/sprites/townsfolk/cit_m_tavern.png',
    garb: 'tunic',
    headgear: 'hairShort',
    prop: 'tankard',
    skin: '#ba906e',
    primary: '#643d2c',
    secondary: '#483b32',
    trim: '#9c7c4a',
    hair: '#3b281c',
    boots: '#221b16',
    height: 1.88,
    shoulderScale: 1.05,
  },
  {
    id: 'cit_m_ranger',
    spriteUrl: '/sprites/townsfolk/cit_m_ranger.png',
    garb: 'coat',
    headgear: 'hood',
    prop: 'staff',
    cape: true,
    skin: '#b68e6c',
    primary: '#354c38',
    secondary: '#3a3026',
    trim: '#7c6a42',
    hair: '#354c38',
    boots: '#241e18',
    height: 1.92,
    shoulderScale: 1.04,
  },
  // 6..11: Female Townsfolk
  {
    id: 'cit_f_maiden',
    spriteUrl: '/sprites/townsfolk/cit_f_maiden.png',
    garb: 'dress',
    headgear: 'hairLong',
    prop: 'none',
    skin: '#c8a284',
    primary: '#7e3c36',
    secondary: '#ddd4c4',
    trim: '#9e7c4c',
    hair: '#6e4628',
    boots: '#28201b',
    height: 1.82,
    shoulderScale: 0.88,
  },
  {
    id: 'cit_f_noble',
    spriteUrl: '/sprites/townsfolk/cit_f_noble.png',
    garb: 'dress',
    headgear: 'hairBun',
    prop: 'none',
    skin: '#c49c7c',
    primary: '#dce4ee',
    secondary: '#963232',
    trim: '#963232',
    hair: '#1e222c',
    boots: '#24262e',
    height: 1.86,
    shoulderScale: 0.88,
  },
  {
    id: 'cit_f_wench',
    spriteUrl: '/sprites/townsfolk/cit_f_wench.png',
    garb: 'dress',
    headgear: 'hairLong',
    prop: 'tray',
    skin: '#be9676',
    primary: '#1e5c2c',
    secondary: '#8a4c16',
    trim: '#dfd2b4',
    hair: '#2b201a',
    boots: '#1e1c20',
    height: 1.82,
    shoulderScale: 0.9,
  },
  {
    id: 'cit_f_matron',
    spriteUrl: '/sprites/townsfolk/cit_f_matron.png',
    garb: 'shawlDress',
    headgear: 'bonnet',
    prop: 'none',
    skin: '#bc9676',
    primary: '#162a4e',
    secondary: '#dde4ee',
    trim: '#dde4ee',
    hair: '#2a2626',
    boots: '#181e2a',
    height: 1.84,
    shoulderScale: 0.92,
  },
  {
    id: 'cit_f_scholar',
    spriteUrl: '/sprites/townsfolk/cit_f_scholar.png',
    garb: 'robe',
    headgear: 'hairBun',
    prop: 'ledger',
    skin: '#c6a284',
    primary: '#324868',
    secondary: '#242e44',
    trim: '#b89c54',
    hair: '#3a2c24',
    boots: '#201e24',
    height: 1.84,
    shoulderScale: 0.9,
  },
  {
    id: 'cit_f_herbalist',
    spriteUrl: '/sprites/townsfolk/cit_f_herbalist.png',
    garb: 'dress',
    headgear: 'hood',
    prop: 'satchel',
    skin: '#c49e80',
    primary: '#3c5c42',
    secondary: '#6a543c',
    trim: '#9a8452',
    hair: '#4c3824',
    boots: '#28201a',
    height: 1.82,
    shoulderScale: 0.9,
  },
  // 12..15: Town Children & Youths
  {
    id: 'cit_c_boy',
    spriteUrl: '/sprites/townsfolk/cit_c_boy.png',
    garb: 'tunic',
    headgear: 'hairShort',
    prop: 'none',
    skin: '#c49e80',
    primary: '#52664e',
    secondary: '#42382c',
    trim: '#8a7248',
    hair: '#4e3824',
    boots: '#28201a',
    height: 1.38,
    shoulderScale: 0.86,
  },
  {
    id: 'cit_c_girl',
    spriteUrl: '/sprites/townsfolk/cit_c_girl.png',
    garb: 'dress',
    headgear: 'hairLong',
    prop: 'none',
    skin: '#caa486',
    primary: '#724652',
    secondary: '#d6ccb8',
    trim: '#a48658',
    hair: '#5c3c24',
    boots: '#28201b',
    height: 1.34,
    shoulderScale: 0.84,
  },
  {
    id: 'cit_c_apprentice',
    spriteUrl: '/sprites/townsfolk/cit_c_apprentice.png',
    garb: 'robe',
    headgear: 'cap',
    prop: 'ledger',
    skin: '#c29c7e',
    primary: '#42526e',
    secondary: '#303848',
    trim: '#a48c52',
    hair: '#443222',
    boots: '#242226',
    height: 1.44,
    shoulderScale: 0.86,
  },
  {
    id: 'cit_c_girl',
    spriteUrl: '/sprites/townsfolk/cit_c_girl.png',
    garb: 'dress',
    headgear: 'hairLong',
    prop: 'none',
    skin: '#caa486',
    primary: '#644862',
    secondary: '#d6ccb8',
    trim: '#a48658',
    hair: '#4e3220',
    boots: '#28201b',
    height: 1.34,
    shoulderScale: 0.84,
  },
  // 16..21: Additional Male Townsfolk Variety
  {
    id: 'cit_m_smith',
    spriteUrl: '/sprites/townsfolk/cit_m_smith.png',
    garb: 'apron',
    headgear: 'hairShort',
    prop: 'none',
    bareArms: true,
    skin: '#b88e6a',
    primary: '#983a0e',
    secondary: '#262e34',
    trim: '#46382e',
    hair: '#2a2220',
    boots: '#241e1a',
    height: 1.94,
    shoulderScale: 1.16,
  },
  {
    id: 'cit_m_bard',
    spriteUrl: '/sprites/townsfolk/cit_m_bard.png',
    garb: 'tunic',
    headgear: 'featherCap',
    prop: 'lute',
    skin: '#bc9676',
    primary: '#166626',
    secondary: '#dce4ee',
    trim: '#c48622',
    hair: '#5c3c22',
    boots: '#181e24',
    height: 1.88,
    shoulderScale: 0.98,
  },
  {
    id: 'cit_m_burgher2',
    spriteUrl: '/sprites/townsfolk/cit_m_burgher2.png',
    garb: 'coat',
    headgear: 'hat',
    prop: 'satchel',
    skin: '#bc9474',
    primary: '#56483c',
    secondary: '#342e2a',
    trim: '#a4844e',
    hair: '#443a32',
    boots: '#221c18',
    height: 1.9,
    shoulderScale: 1.06,
  },
  {
    id: 'cit_m_elder2',
    spriteUrl: '/sprites/townsfolk/cit_m_elder2.png',
    garb: 'robe',
    headgear: 'cap',
    prop: 'cane',
    beard: true,
    skin: '#be9a7c',
    primary: '#5a6270',
    secondary: '#423830',
    trim: '#a49060',
    hair: '#a8aeb6',
    boots: '#242220',
    height: 1.86,
    shoulderScale: 1.0,
  },
  {
    id: 'cit_m_hunter',
    spriteUrl: '/sprites/townsfolk/cit_m_hunter.png',
    garb: 'tunic',
    headgear: 'hood',
    prop: 'staff',
    skin: '#b68c6a',
    primary: '#42523a',
    secondary: '#52402e',
    trim: '#8a7244',
    hair: '#443222',
    boots: '#261e16',
    height: 1.9,
    shoulderScale: 1.06,
  },
  {
    id: 'cit_m_villager',
    spriteUrl: '/sprites/townsfolk/cit_m_villager.png',
    garb: 'tunic',
    headgear: 'hairShort',
    prop: 'none',
    skin: '#be9676',
    primary: '#5c5446',
    secondary: '#423c34',
    trim: '#8a7a5c',
    hair: '#4a3828',
    boots: '#26201a',
    height: 1.88,
    shoulderScale: 1.02,
  },
];

export const ANIMAL_PRESETS: Record<TownAnimalSpecies, AnimalVisualPreset[]> = {
  cat: [
    {
      id: 'cat_tabby',
      species: 'cat',
      spriteUrl: '/sprites/animals/cat_tabby.png',
      coat: '#bd8440',
      belly: '#e2c28c',
      earInner: '#d49a7e',
      accent: '#754c1e',
      length: 0.62,
      height: 0.44,
    },
    {
      id: 'cat_midnight',
      species: 'cat',
      spriteUrl: '/sprites/animals/cat_midnight.png',
      coat: '#262934',
      belly: '#343946',
      earInner: '#6e525c',
      accent: '#14161e',
      length: 0.6,
      height: 0.42,
    },
    {
      id: 'cat_tuxedo',
      species: 'cat',
      spriteUrl: '/sprites/animals/cat_tuxedo.png',
      coat: '#282c36',
      belly: '#dcdce2',
      earInner: '#c48d88',
      accent: '#e2e4ea',
      length: 0.62,
      height: 0.44,
    },
  ],
  dog: [
    {
      id: 'dog_hound',
      species: 'dog',
      spriteUrl: '/sprites/animals/dog_hound.png',
      coat: '#867864',
      belly: '#b5a68e',
      earInner: '#6e5848',
      accent: '#4a3f34',
      length: 0.92,
      height: 0.66,
    },
    {
      id: 'dog_sheepdog',
      species: 'dog',
      spriteUrl: '/sprites/animals/dog_sheepdog.png',
      coat: '#aba79c',
      belly: '#d8d4ca',
      earInner: '#786e66',
      accent: '#54504a',
      length: 0.94,
      height: 0.68,
    },
    {
      id: 'dog_terrier',
      species: 'dog',
      spriteUrl: '/sprites/animals/dog_terrier.png',
      coat: '#946642',
      belly: '#c9a680',
      earInner: '#7a523a',
      accent: '#4e3422',
      length: 0.76,
      height: 0.54,
    },
  ],
};

function makeMonsterPreset(
  archetype: EnemyArchetype,
  spec: Omit<MonsterVisualPreset, 'spriteUrl'>,
): MonsterVisualPreset {
  return {
    ...spec,
    spriteUrl: `/sprites/monsters/${archetype}.png`,
  };
}

export const MONSTER_PRESETS: Record<EnemyArchetype, MonsterVisualPreset> = {
  // Tier 1-2 Early Dungeon
  goblin: makeMonsterPreset('goblin', {
    bodyPlan: 'humanoidArmored',
    primary: '#5a6e3e',
    secondary: '#524030',
    trim: '#8a7652',
    skin: '#638042',
    glow: '#e8c448',
    pattern: 'cloth',
    weapon: 'blade',
    headgear: 'none',
    glowEyes: true,
  }),
  hobgoblin: makeMonsterPreset('hobgoblin', {
    bodyPlan: 'humanoidArmored',
    primary: '#7e4e2e',
    secondary: '#4c3a2c',
    trim: '#9e8452',
    skin: '#945d36',
    glow: '#f0943a',
    pattern: 'armor',
    weapon: 'club',
    headgear: 'helm',
    glowEyes: true,
  }),
  adder: makeMonsterPreset('adder', {
    bodyPlan: 'serpent',
    primary: '#4c6e38',
    secondary: '#b8b272',
    trim: '#2c4220',
    skin: '#4c6e38',
    glow: '#e8d03a',
    pattern: 'scales',
    glowEyes: true,
  }),
  gnoll: makeMonsterPreset('gnoll', {
    bodyPlan: 'humanoidArmored',
    primary: '#7c6244',
    secondary: '#4c3828',
    trim: '#9e8254',
    skin: '#866948',
    glow: '#e0a238',
    pattern: 'fur',
    weapon: 'spear',
    headgear: 'none',
    glowEyes: true,
  }),
  scorpion: makeMonsterPreset('scorpion', {
    bodyPlan: 'arachnid',
    primary: '#663c24',
    secondary: '#8f5d38',
    trim: '#b88248',
    skin: '#663c24',
    glow: '#d64830',
    pattern: 'chitin',
    glowEyes: true,
  }),
  killerBee: makeMonsterPreset('killerBee', {
    bodyPlan: 'insectWinged',
    primary: '#d4a01e',
    secondary: '#26221c',
    trim: '#d8e4ee',
    skin: '#d4a01e',
    glow: '#ff5228',
    pattern: 'chitin',
    wings: 'insect',
    hovering: true,
    glowEyes: true,
  }),
  crimsonImp: makeMonsterPreset('crimsonImp', {
    bodyPlan: 'wingedDemon',
    primary: '#a42424',
    secondary: '#4e161a',
    trim: '#d47e3c',
    skin: '#a42424',
    glow: '#ffbe3a',
    pattern: 'scales',
    headgear: 'horns',
    wings: 'bat',
    hovering: true,
    glowEyes: true,
  }),
  skeleton: makeMonsterPreset('skeleton', {
    bodyPlan: 'humanoidSkulled',
    primary: '#d2ccbe',
    secondary: '#524b44',
    trim: '#8c867a',
    skin: '#d2ccbe',
    glow: '#c84238',
    pattern: 'bone',
    weapon: 'shieldBlade',
    headgear: 'none',
    glowEyes: true,
  }),

  // Tier 2-3 Mid Dungeon & Orcs
  orcWarrior: makeMonsterPreset('orcWarrior', {
    bodyPlan: 'humanoidArmored',
    primary: '#5e666e',
    secondary: '#4c6638',
    trim: '#a48e58',
    skin: '#526e3c',
    glow: '#e65a34',
    pattern: 'armor',
    weapon: 'axe',
    headgear: 'helm',
    spikedPauldrons: true,
    glowEyes: true,
  }),
  orcPriest: makeMonsterPreset('orcPriest', {
    bodyPlan: 'humanoidRobed',
    primary: '#6e263c',
    secondary: '#3e1a26',
    trim: '#c9a248',
    skin: '#566e3e',
    glow: '#ff6470',
    pattern: 'robe',
    weapon: 'staff',
    headgear: 'hood',
    glowEyes: true,
  }),
  orcWizard: makeMonsterPreset('orcWizard', {
    bodyPlan: 'humanoidRobed',
    primary: '#323a78',
    secondary: '#20244e',
    trim: '#74a2e6',
    skin: '#526c3c',
    glow: '#78c4ff',
    pattern: 'robe',
    weapon: 'staff',
    headgear: 'hood',
    glowEyes: true,
  }),
  centaur: makeMonsterPreset('centaur', {
    bodyPlan: 'centaur',
    primary: '#7e5436',
    secondary: '#543824',
    trim: '#a88c58',
    skin: '#bd9272',
    glow: '#e0c070',
    pattern: 'fur',
    weapon: 'bow',
  }),
  yaktaur: makeMonsterPreset('yaktaur', {
    bodyPlan: 'centaur',
    primary: '#5e4c42',
    secondary: '#3c302a',
    trim: '#b8aa98',
    skin: '#7c6658',
    glow: '#e0a248',
    pattern: 'fur',
    weapon: 'bow',
    headgear: 'horns',
  }),
  ogre: makeMonsterPreset('ogre', {
    bodyPlan: 'brute',
    primary: '#7e5e46',
    secondary: '#4e3c2e',
    trim: '#9c7e5a',
    skin: '#86664c',
    glow: '#e0a23c',
    pattern: 'skin',
    weapon: 'club',
    glowEyes: true,
  }),
  twoHeadedOgre: makeMonsterPreset('twoHeadedOgre', {
    bodyPlan: 'twoHeadedBrute',
    primary: '#765640',
    secondary: '#4a3628',
    trim: '#9a7a56',
    skin: '#826048',
    glow: '#e8963a',
    pattern: 'skin',
    weapon: 'club',
    glowEyes: true,
  }),
  troll: makeMonsterPreset('troll', {
    bodyPlan: 'brute',
    primary: '#4c6e4e',
    secondary: '#344c36',
    trim: '#7a946a',
    skin: '#527654',
    glow: '#d4e244',
    pattern: 'skin',
    weapon: 'none',
    glowEyes: true,
  }),
  deepTroll: makeMonsterPreset('deepTroll', {
    bodyPlan: 'brute',
    primary: '#485662',
    secondary: '#303842',
    trim: '#7e90a0',
    skin: '#505e6a',
    glow: '#88d4f0',
    pattern: 'stone',
    weapon: 'club',
    glowEyes: true,
  }),
  spriggan: makeMonsterPreset('spriggan', {
    bodyPlan: 'humanoidRobed',
    primary: '#3d6e42',
    secondary: '#6a4e32',
    trim: '#9cc468',
    skin: '#9ab47e',
    glow: '#a8f06a',
    pattern: 'cloth',
    weapon: 'blade',
    headgear: 'elfHair',
    glowEyes: true,
  }),
  acidBlob: makeMonsterPreset('acidBlob', {
    bodyPlan: 'slime',
    primary: '#62b232',
    secondary: '#3a7a1a',
    trim: '#a6f058',
    skin: '#62b232',
    glow: '#b4ff5c',
    pattern: 'slime',
  }),
  floatingEye: makeMonsterPreset('floatingEye', {
    bodyPlan: 'floatingEye',
    primary: '#5a78b4',
    secondary: '#d4dce6',
    trim: '#2c4272',
    skin: '#5a78b4',
    glow: '#78b4ff',
    pattern: 'skin',
    hovering: true,
  }),
  shiningEye: makeMonsterPreset('shiningEye', {
    bodyPlan: 'floatingEye',
    primary: '#d8b648',
    secondary: '#f6ecc4',
    trim: '#9a781c',
    skin: '#d8b648',
    glow: '#ffe478',
    pattern: 'gold',
    hovering: true,
  }),
  neunoxEye: makeMonsterPreset('neunoxEye', {
    bodyPlan: 'floatingEye',
    primary: '#7e48a8',
    secondary: '#d4bce8',
    trim: '#4a2468',
    skin: '#7e48a8',
    glow: '#d47eff',
    pattern: 'skin',
    hovering: true,
  }),

  // Cultists, Undead & Casters
  cultAcolyte: makeMonsterPreset('cultAcolyte', {
    bodyPlan: 'humanoidRobed',
    primary: '#562436',
    secondary: '#2c121c',
    trim: '#c29444',
    skin: '#a48c7c',
    glow: '#ff5268',
    pattern: 'robe',
    weapon: 'staff',
    headgear: 'hood',
    glowEyes: true,
  }),
  cultHierophant: makeMonsterPreset('cultHierophant', {
    bodyPlan: 'humanoidRobed',
    primary: '#462614',
    secondary: '#961e26',
    trim: '#d8a836',
    skin: '#b83c26',
    glow: '#ff5c38',
    pattern: 'robe',
    weapon: 'none',
    headgear: 'hornedMitre',
    cape: true,
    glowEyes: true,
  }),
  deepElfPyro: makeMonsterPreset('deepElfPyro', {
    bodyPlan: 'humanoidArmored',
    primary: '#1c1824',
    secondary: '#2e2638',
    trim: '#c9a23c',
    skin: '#b6aec8',
    glow: '#ffae42',
    pattern: 'armor',
    weapon: 'flameOrb',
    headgear: 'elfHair',
    spikedPauldrons: true,
    glowEyes: true,
  }),
  necromancer: makeMonsterPreset('necromancer', {
    bodyPlan: 'humanoidRobed',
    primary: '#322646',
    secondary: '#1c162a',
    trim: '#8c68b8',
    skin: '#a4a6b0',
    glow: '#b478ff',
    pattern: 'robe',
    weapon: 'staff',
    headgear: 'hood',
    glowEyes: true,
  }),
  swampHag: makeMonsterPreset('swampHag', {
    bodyPlan: 'humanoidRobed',
    primary: '#465e3e',
    secondary: '#304028',
    trim: '#7e8e5c',
    skin: '#728662',
    glow: '#a8e64a',
    pattern: 'robe',
    weapon: 'staff',
    headgear: 'hood',
    glowEyes: true,
  }),
  vampire: makeMonsterPreset('vampire', {
    bodyPlan: 'wingedDemon',
    primary: '#4e1c28',
    secondary: '#1e1822',
    trim: '#b82c38',
    skin: '#c4bcc2',
    glow: '#ff3444',
    pattern: 'cloth',
    headgear: 'none',
    wings: 'bat',
    cape: true,
    glowEyes: true,
  }),
  wraith: makeMonsterPreset('wraith', {
    bodyPlan: 'humanoidRobed',
    primary: '#56728c',
    secondary: '#2c4054',
    trim: '#9cc4e2',
    skin: '#b8d4ea',
    glow: '#88d4ff',
    pattern: 'robe',
    weapon: 'scythe',
    headgear: 'hood',
    hovering: true,
    glowEyes: true,
  }),
  hollowSaint: makeMonsterPreset('hollowSaint', {
    bodyPlan: 'humanoidRobed',
    primary: '#c2beb0',
    secondary: '#7a7468',
    trim: '#d8b658',
    skin: '#c8c4b8',
    glow: '#ffe290',
    pattern: 'robe',
    weapon: 'staff',
    headgear: 'halo',
    glowEyes: true,
  }),
  redTransmigrant: makeMonsterPreset('redTransmigrant', {
    bodyPlan: 'humanoidRobed',
    primary: '#922424',
    secondary: '#4e1214',
    trim: '#d89a44',
    skin: '#b88c7a',
    glow: '#ff7048',
    pattern: 'robe',
    weapon: 'staff',
    headgear: 'crown',
    glowEyes: true,
  }),
  paleStrider: makeMonsterPreset('paleStrider', {
    bodyPlan: 'humanoidSkulled',
    primary: '#c4c8d0',
    secondary: '#525864',
    trim: '#8c94a4',
    skin: '#d4d8e0',
    glow: '#9ed0ff',
    pattern: 'bone',
    weapon: 'scythe',
    headgear: 'none',
    glowEyes: true,
  }),

  // Knights, Giants & Heavy Constructs
  deathKnight: makeMonsterPreset('deathKnight', {
    bodyPlan: 'humanoidArmored',
    primary: '#4c5660',
    secondary: '#8e1c24',
    trim: '#96a4b0',
    skin: '#20242a',
    glow: '#c8eef6',
    pattern: 'armor',
    weapon: 'blade',
    headgear: 'horns',
    spikedPauldrons: true,
    glowEyes: true,
  }),
  dreadCaptain: makeMonsterPreset('dreadCaptain', {
    bodyPlan: 'humanoidArmored',
    primary: '#483a4c',
    secondary: '#261e2a',
    trim: '#b89448',
    skin: '#302834',
    glow: '#ff5268',
    pattern: 'armor',
    weapon: 'shieldBlade',
    headgear: 'helm',
    spikedPauldrons: true,
    cape: true,
    glowEyes: true,
  }),
  magmaWarden: makeMonsterPreset('magmaWarden', {
    bodyPlan: 'humanoidArmored',
    primary: '#583428',
    secondary: '#b83c18',
    trim: '#ff7a28',
    skin: '#42241c',
    glow: '#ff9634',
    pattern: 'stone',
    weapon: 'axe',
    headgear: 'horns',
    spikedPauldrons: true,
    glowEyes: true,
  }),
  gargoyle: makeMonsterPreset('gargoyle', {
    bodyPlan: 'wingedDemon',
    primary: '#72767e',
    secondary: '#4c5058',
    trim: '#9ca2aa',
    skin: '#72767e',
    glow: '#ff6438',
    pattern: 'stone',
    headgear: 'horns',
    wings: 'bat',
    glowEyes: true,
  }),
  stoneGiant: makeMonsterPreset('stoneGiant', {
    bodyPlan: 'brute',
    primary: '#767a82',
    secondary: '#52565e',
    trim: '#a4a8b0',
    skin: '#7e828a',
    glow: '#e0d28a',
    pattern: 'stone',
    weapon: 'club',
    glowEyes: true,
  }),
  fireGiant: makeMonsterPreset('fireGiant', {
    bodyPlan: 'brute',
    primary: '#9e341e',
    secondary: '#4c1810',
    trim: '#f08c32',
    skin: '#a83c24',
    glow: '#ffae38',
    pattern: 'stone',
    weapon: 'blade',
    headgear: 'horns',
    glowEyes: true,
  }),
  frostGiant: makeMonsterPreset('frostGiant', {
    bodyPlan: 'brute',
    primary: '#5a8ab5',
    secondary: '#325274',
    trim: '#b8e0f6',
    skin: '#70a0ca',
    glow: '#a8e8ff',
    pattern: 'stone',
    weapon: 'axe',
    headgear: 'horns',
    glowEyes: true,
  }),
  vaultTitan: makeMonsterPreset('vaultTitan', {
    bodyPlan: 'brute',
    primary: '#867856',
    secondary: '#4e4430',
    trim: '#d2b45e',
    skin: '#92825e',
    glow: '#ffe07a',
    pattern: 'armor',
    weapon: 'axe',
    headgear: 'crown',
    spikedPauldrons: true,
    glowEyes: true,
  }),
  bellColossus: makeMonsterPreset('bellColossus', {
    bodyPlan: 'colossusBell',
    primary: '#927e4c',
    secondary: '#56482c',
    trim: '#d4b868',
    skin: '#665a44',
    glow: '#ffd86a',
    pattern: 'gold',
    glowEyes: true,
  }),
  plagueColossus: makeMonsterPreset('plagueColossus', {
    bodyPlan: 'brute',
    primary: '#5c7040',
    secondary: '#3c4a28',
    trim: '#96b458',
    skin: '#667c46',
    glow: '#b4f04a',
    pattern: 'slime',
    weapon: 'club',
    glowEyes: true,
  }),

  // Exotic Flyers, Insects & Birds
  glassMoth: makeMonsterPreset('glassMoth', {
    bodyPlan: 'insectWinged',
    primary: '#8ab4c4',
    secondary: '#4e6c7c',
    trim: '#d4eef6',
    skin: '#8ab4c4',
    glow: '#a8ecff',
    pattern: 'chitin',
    wings: 'insect',
    hovering: true,
    glowEyes: true,
  }),
  calendarLocust: makeMonsterPreset('calendarLocust', {
    bodyPlan: 'insectWinged',
    primary: '#967c46',
    secondary: '#5a4826',
    trim: '#d6bc74',
    skin: '#967c46',
    glow: '#ffbe48',
    pattern: 'chitin',
    wings: 'insect',
    hovering: true,
    glowEyes: true,
  }),
  ironVulture: makeMonsterPreset('ironVulture', {
    bodyPlan: 'insectWinged',
    primary: '#5c626c',
    secondary: '#363a42',
    trim: '#a4aeb8',
    skin: '#5c626c',
    glow: '#ff7048',
    pattern: 'armor',
    wings: 'feather',
    hovering: true,
    glowEyes: true,
  }),
  ashSeraph: makeMonsterPreset('ashSeraph', {
    bodyPlan: 'wingedDemon',
    primary: '#9e978c',
    secondary: '#5e5850',
    trim: '#dcd4c4',
    skin: '#b8b0a4',
    glow: '#fff0be',
    pattern: 'robe',
    weapon: 'spear',
    headgear: 'halo',
    wings: 'feather',
    hovering: true,
    glowEyes: true,
  }),
  saltGlassSeraph: makeMonsterPreset('saltGlassSeraph', {
    bodyPlan: 'wingedDemon',
    primary: '#b4ced9',
    secondary: '#6e8c9e',
    trim: '#e4f6ff',
    skin: '#cae2ec',
    glow: '#a4ecff',
    pattern: 'armor',
    weapon: 'blade',
    headgear: 'halo',
    wings: 'feather',
    hovering: true,
    glowEyes: true,
  }),

  // Hydras & Serpents
  mireHydra: makeMonsterPreset('mireHydra', {
    bodyPlan: 'hydra',
    primary: '#3c6e46',
    secondary: '#829a54',
    trim: '#24442a',
    skin: '#3c6e46',
    glow: '#e4ee48',
    pattern: 'scales',
    headCount: 5,
    glowEyes: true,
  }),
  abyssalHydra: makeMonsterPreset('abyssalHydra', {
    bodyPlan: 'hydra',
    primary: '#261830',
    secondary: '#9c2030',
    trim: '#8a68b8',
    skin: '#261830',
    glow: '#c88cff',
    pattern: 'scales',
    headCount: 5,
    glowEyes: true,
  }),
  velvetLeviathan: makeMonsterPreset('velvetLeviathan', {
    bodyPlan: 'serpent',
    primary: '#5c2852',
    secondary: '#a46496',
    trim: '#361430',
    skin: '#5c2852',
    glow: '#ea78d4',
    pattern: 'scales',
    glowEyes: true,
  }),

  // Coiled Winged Dragons & Wyrms (matching cinderDragon.png silhouette!)
  cinderDragon: makeMonsterPreset('cinderDragon', {
    bodyPlan: 'dragon',
    primary: '#9e221a',
    secondary: '#d8be8e',
    trim: '#2a0c0e',
    skin: '#9e221a',
    glow: '#ffae34',
    pattern: 'scales',
    wings: 'bat',
    glowEyes: true,
  }),
  frostWyrm: makeMonsterPreset('frostWyrm', {
    bodyPlan: 'dragon',
    primary: '#4e84b4',
    secondary: '#cce6f6',
    trim: '#224468',
    skin: '#4e84b4',
    glow: '#9ce8ff',
    pattern: 'scales',
    wings: 'bat',
    glowEyes: true,
  }),
  goldenDragon: makeMonsterPreset('goldenDragon', {
    bodyPlan: 'dragon',
    primary: '#c4962c',
    secondary: '#f0dca0',
    trim: '#6e4e12',
    skin: '#c4962c',
    glow: '#fff080',
    pattern: 'gold',
    wings: 'bat',
    glowEyes: true,
  }),
  shadowDragon: makeMonsterPreset('shadowDragon', {
    bodyPlan: 'dragon',
    primary: '#302840',
    secondary: '#62527a',
    trim: '#181224',
    skin: '#302840',
    glow: '#c070ff',
    pattern: 'scales',
    wings: 'bat',
    glowEyes: true,
  }),
  stormDragon: makeMonsterPreset('stormDragon', {
    bodyPlan: 'dragon',
    primary: '#466c9e',
    secondary: '#a6c4e2',
    trim: '#243a5c',
    skin: '#466c9e',
    glow: '#8cd4ff',
    pattern: 'scales',
    wings: 'bat',
    glowEyes: true,
  }),

  // Fiends, Liches, Abyssal Horrors & Endgame Bosses
  brimstoneFiend: makeMonsterPreset('brimstoneFiend', {
    bodyPlan: 'wingedDemon',
    primary: '#a4261a',
    secondary: '#3c100e',
    trim: '#ff7a2c',
    skin: '#a4261a',
    glow: '#ffb838',
    pattern: 'scales',
    weapon: 'blade',
    headgear: 'horns',
    wings: 'bat',
    glowEyes: true,
  }),
  iceFiend: makeMonsterPreset('iceFiend', {
    bodyPlan: 'wingedDemon',
    primary: '#4c7ea8',
    secondary: '#24405c',
    trim: '#b8e8ff',
    skin: '#5a8eb8',
    glow: '#a0ecff',
    pattern: 'scales',
    weapon: 'spear',
    headgear: 'horns',
    wings: 'bat',
    glowEyes: true,
  }),
  cacodemon: makeMonsterPreset('cacodemon', {
    bodyPlan: 'floatingOrb',
    primary: '#9c2638',
    secondary: '#4c1420',
    trim: '#d6a458',
    skin: '#9c2638',
    glow: '#62ff6c',
    pattern: 'scales',
    hovering: true,
  }),
  orbOfFire: makeMonsterPreset('orbOfFire', {
    bodyPlan: 'floatingOrb',
    primary: '#e25c1c',
    secondary: '#ffaa2c',
    trim: '#ffe878',
    skin: '#e25c1c',
    glow: '#fff288',
    pattern: 'flame',
    hovering: true,
  }),
  wretchedStar: makeMonsterPreset('wretchedStar', {
    bodyPlan: 'floatingOrb',
    primary: '#8a4eb4',
    secondary: '#442062',
    trim: '#d498ff',
    skin: '#8a4eb4',
    glow: '#e4a8ff',
    pattern: 'flame',
    hovering: true,
  }),
  ancientLich: makeMonsterPreset('ancientLich', {
    bodyPlan: 'humanoidSkulled',
    primary: '#4c3868',
    secondary: '#281c3a',
    trim: '#d2b254',
    skin: '#cfc9bc',
    glow: '#b478ff',
    pattern: 'robe',
    weapon: 'staff',
    headgear: 'crown',
    cape: true,
    glowEyes: true,
  }),
  obsidianLich: makeMonsterPreset('obsidianLich', {
    bodyPlan: 'humanoidSkulled',
    primary: '#2c2e3a',
    secondary: '#181a24',
    trim: '#8c94b0',
    skin: '#b8bec8',
    glow: '#78d4ff',
    pattern: 'armor',
    weapon: 'staff',
    headgear: 'crown',
    cape: true,
    glowEyes: true,
  }),
  abyssalAbomination: makeMonsterPreset('abyssalAbomination', {
    bodyPlan: 'abomination',
    primary: '#6a2c4a',
    secondary: '#3c182c',
    trim: '#b86888',
    skin: '#6a2c4a',
    glow: '#ff6ca8',
    pattern: 'slime',
    glowEyes: true,
  }),
  abyssalExecutioner: makeMonsterPreset('abyssalExecutioner', {
    bodyPlan: 'humanoidArmored',
    primary: '#462030',
    secondary: '#24101a',
    trim: '#b48a54',
    skin: '#361c26',
    glow: '#ff4258',
    pattern: 'armor',
    weapon: 'axe',
    headgear: 'hood',
    spikedPauldrons: true,
    glowEyes: true,
  }),
  gigaDread: makeMonsterPreset('gigaDread', {
    bodyPlan: 'wingedDemon',
    primary: '#781826',
    secondary: '#280a10',
    trim: '#d68c42',
    skin: '#781826',
    glow: '#ff2848',
    pattern: 'armor',
    weapon: 'scythe',
    headgear: 'horns',
    wings: 'bat',
    spikedPauldrons: true,
    glowEyes: true,
  }),
  voidSovereign: makeMonsterPreset('voidSovereign', {
    bodyPlan: 'wingedDemon',
    primary: '#462266',
    secondary: '#1e0e32',
    trim: '#d4a6ff',
    skin: '#341a4c',
    glow: '#d888ff',
    pattern: 'robe',
    weapon: 'staff',
    headgear: 'crown',
    wings: 'bat',
    cape: true,
    hovering: true,
    glowEyes: true,
  }),
};

export function resolveTownNpcPreset(role: TownNpcRole, gender?: 'male' | 'female'): HumanoidVisualPreset {
  const pair = TOWN_NPC_PRESETS[role] ?? TOWN_NPC_PRESETS.merchant;
  return gender === 'female' ? pair.female : pair.male;
}

export function resolveCourtPreset(kind: 'ruler' | 'jester', gender?: 'male' | 'female'): HumanoidVisualPreset {
  if (kind === 'jester') return COURT_NPC_PRESETS.jester;
  return gender === 'female' ? COURT_NPC_PRESETS.rulerFemale : COURT_NPC_PRESETS.rulerMale;
}

export function resolveCitizenPreset(variant: number, isChild = false): HumanoidVisualPreset {
  if (isChild) {
    const childIndices = [12, 13, 14, 15];
    return CITIZEN_PRESETS[childIndices[Math.abs(variant) % childIndices.length]];
  }
  const idx = ((variant % CITIZEN_PRESETS.length) + CITIZEN_PRESETS.length) % CITIZEN_PRESETS.length;
  return CITIZEN_PRESETS[idx];
}

export function resolveAnimalPreset(species: TownAnimalSpecies, variant: number): AnimalVisualPreset {
  const list = ANIMAL_PRESETS[species] ?? ANIMAL_PRESETS.dog;
  return list[((variant % list.length) + list.length) % list.length];
}

export function resolveMonsterPreset(archetype: EnemyArchetype): MonsterVisualPreset {
  return MONSTER_PRESETS[archetype] ?? MONSTER_PRESETS.goblin;
}

export function resolveSummonArchetype(
  kind: SummonAllyKind,
  spriteArchetype?: EnemyArchetype,
): EnemyArchetype {
  if (spriteArchetype && MONSTER_PRESETS[spriteArchetype]) {
    return spriteArchetype;
  }
  switch (kind) {
    case 'skeletalReaver':
      return 'skeleton';
    case 'ashWraith':
      return 'wraith';
    case 'ironGolem':
      return 'vaultTitan';
    case 'ashHound':
      return 'gnoll';
    case 'lesserDemon':
      return 'crimsonImp';
    case 'berserkBear':
      return 'troll';
    case 'ancestorKnight':
      return 'hollowSaint';
    case 'gildedMerc':
      return 'dreadCaptain';
    case 'spectralKnight':
    default:
      return 'deathKnight';
  }
}

// ---------------------------------------------------------------------------
// Grainy PSX Procedural Fallback Textures + Live 2D-Sprite Part Texture Extractor
// Extracts REAL pixel-art chest/skirt/limb/hood/fur/scale swatches directly
// from each entity's 2D PNG sprite so our articulated 3D polygon parts wear
// the EXACT colors, crosses, lapels, aprons, and scales of our 2D sprites!
// ---------------------------------------------------------------------------

const fallbackTexCache = new Map<string, THREE.CanvasTexture>();

function hash32(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function getPsxTexture(pattern: PsxTexturePattern, hex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const key = `${pattern}:${hex}`;
  const cached = fallbackTexCache.get(key);
  if (cached) return cached;

  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const [br, bg, bb] = hexToRgb(hex);
  const seed = br * 13 + bg * 29 + bb * 53 + pattern.length * 97;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = hash32(x, y, seed) - 0.5;
      let mod = 1 + n * 0.22;

      if (pattern === 'cloth' || pattern === 'robe') {
        const weave = ((x + y) & 1) === 0 ? 0.05 : -0.05;
        const fold = Math.sin((x / size) * Math.PI * 4) * 0.07;
        mod += weave + fold;
      } else if (pattern === 'armor' || pattern === 'gold') {
        const rivet = x % 8 === 0 && y % 8 === 0 ? -0.22 : 0;
        const sheen = Math.sin((y / size) * Math.PI * 2) * 0.12;
        mod += rivet + sheen;
      } else if (pattern === 'scales' || pattern === 'chitin') {
        const rowOff = (y >> 2) & 1 ? 2 : 0;
        const edge = (x + rowOff) % 4 === 0 || y % 4 === 0 ? -0.18 : 0.06;
        mod += edge;
      } else if (pattern === 'fur') {
        const streak = (hash32(x, y >> 1, seed + 7) - 0.5) * 0.3;
        mod += streak;
      } else if (pattern === 'stone' || pattern === 'bone') {
        const crack = hash32(x >> 1, y >> 1, seed + 11) > 0.86 ? -0.2 : 0;
        mod += crack;
      } else if (pattern === 'skin') {
        // Subtle matte PSX skin grain (King's Field III faceless style)
        mod = 1 + n * 0.1;
      } else if (pattern === 'wood') {
        const grain = Math.sin((x * 0.8 + Math.sin(y * 0.25)) * 1.4) * 0.12;
        mod += grain;
      } else if (pattern === 'flame' || pattern === 'slime') {
        const swirl = Math.sin(x * 0.45 + y * 0.35) * 0.18;
        mod += swirl;
      }

      // PSX RGB555 5-bit color quantization for authentic 1996 dithering!
      const r = clampByte(br * mod) & 0xf8;
      const g = clampByte(bg * mod) & 0xf8;
      const b = clampByte(bb * mod) & 0xf8;
      const idx = (y * size + x) * 4;
      img.data[idx] = r;
      img.data[idx + 1] = g;
      img.data[idx + 2] = b;
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  fallbackTexCache.set(key, tex);
  return tex;
}

export interface ExtractedSpriteSwatches {
  /** Cylindrical torso wrap texture (front of sprite mapped to front of 3D torso, shaded edges on back!) */
  torsoWrap: THREE.CanvasTexture;
  /** Cylindrical lower-garment/skirt wrap texture */
  lowerWrap: THREE.CanvasTexture;
  /** Tiled pixel swatch from sprite's primary armor/cloth/fur/scales */
  primarySwatch: THREE.CanvasTexture;
  /** Tiled pixel swatch from sprite's secondary/limbs/sleeves */
  secondarySwatch: THREE.CanvasTexture;
  /** Tiled pixel swatch from sprite's crown/hood/helm/hair */
  headCoverSwatch: THREE.CanvasTexture;
  /** Extracted skin color hex (for faceless PSX head!) */
  skinHex: number | null;
}

const spriteSwatchCache = new Map<
  string,
  { swatches: ExtractedSpriteSwatches | null; waiters: Array<(s: ExtractedSpriteSwatches) => void> }
>();

/**
 * Pure helper: computes tight opaque bounding box of an RGBA sprite (ignoring bottom dark drop-shadow bar).
 */
export function computeTightSpriteBounds(
  rgba: Uint8ClampedArray | Uint8Array,
  w: number,
  h: number,
): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4 + 3] >= 120) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) {
    return { minX: 0, maxX: Math.max(0, w - 1), minY: 0, maxY: Math.max(0, h - 1) };
  }
  // Ignore bottom 1-2px flat dark ground shadow stroke
  for (let trim = 0; trim < 3 && maxY > minY + 10; trim++) {
    let dark = 0;
    let total = 0;
    for (let x = minX; x <= maxX; x++) {
      const idx = (maxY * w + x) * 4;
      if (rgba[idx + 3] < 120) continue;
      total++;
      if (Math.max(rgba[idx], rgba[idx + 1], rgba[idx + 2]) < 36) dark++;
    }
    if (total > 0 && dark / total >= 0.78) maxY--;
    else break;
  }
  return { minX, maxX, minY, maxY };
}

function buildCylindricalWrapFromBand(
  srcData: Uint8ClampedArray,
  srcW: number,
  bounds: { minX: number; maxX: number; minY: number; maxY: number },
  yFracStart: number,
  yFracEnd: number,
  xFracStart: number,
  xFracEnd: number,
): THREE.CanvasTexture {
  const cropW = bounds.maxX - bounds.minX + 1;
  const cropH = bounds.maxY - bounds.minY + 1;
  const sx0 = Math.max(0, bounds.minX + Math.floor(cropW * xFracStart));
  const sx1 = Math.min(srcW - 1, bounds.minX + Math.ceil(cropW * xFracEnd));
  const sy0 = bounds.minY + Math.floor(cropH * yFracStart);
  const sy1 = Math.max(sy0 + 1, bounds.minY + Math.ceil(cropH * yFracEnd));

  // Build 64x32 cylindrical UV wrap:
  // LatheGeometry / CylinderGeometry has seam at -Z / +Z depending on angle;
  // placing front detail across center u=[0.25..0.75] and blended garment cloth on sides/back u=[0..0.25] & [0.75..1]
  // with rotation.y aligned puts the exact sprite chest/robe motif right on the front (+Z)!
  const outW = 64;
  const outH = 32;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d')!;
  const out = ctx.createImageData(outW, outH);

  // Find average opaque color of this band as clean fill for any transparent margins
  let avgR = 80;
  let avgG = 80;
  let avgB = 85;
  let count = 0;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  for (let y = sy0; y <= sy1; y++) {
    for (let x = sx0; x <= sx1; x++) {
      const idx = (y * srcW + x) * 4;
      if (srcData[idx + 3] < 140) continue;
      // Ignore near-black 1px outline pixels so they don't pollute solid garment fill
      if (Math.max(srcData[idx], srcData[idx + 1], srcData[idx + 2]) < 24) continue;
      rSum += srcData[idx];
      gSum += srcData[idx + 1];
      bSum += srcData[idx + 2];
      count++;
    }
  }
  if (count > 0) {
    avgR = Math.round(rSum / count);
    avgG = Math.round(gSum / count);
    avgB = Math.round(bSum / count);
  }

  for (let oy = 0; oy < outH; oy++) {
    const sy = Math.min(sy1, sy0 + Math.floor((oy / outH) * (sy1 - sy0 + 1)));
    // Find opaque horizontal span on this scanline so arms/empty margins never turn black
    let rowLeft = sx0;
    let rowRight = sx1;
    while (rowLeft < sx1 && srcData[(sy * srcW + rowLeft) * 4 + 3] < 140) rowLeft++;
    while (rowRight > rowLeft && srcData[(sy * srcW + rowRight) * 4 + 3] < 140) rowRight--;
    const span = Math.max(1, rowRight - rowLeft + 1);

    for (let ox = 0; ox < outW; ox++) {
      const u = ox / outW;
      let r = avgR;
      let g = avgG;
      let b = avgB;

      if (u >= 0.22 && u <= 0.78) {
        // Front 200 degrees: exact sprite pixels across the opaque interior span, skipping dark 1px outline noise!
        const fu = (u - 0.22) / 0.56;
        const sx = Math.min(rowRight, rowLeft + Math.floor(fu * span));
        const idx = (sy * srcW + sx) * 4;
        const pr = srcData[idx];
        const pg = srcData[idx + 1];
        const pb = srcData[idx + 2];
        const lum = Math.max(pr, pg, pb);
        const avgLum = Math.max(avgR, avgG, avgB);
        if (srcData[idx + 3] >= 140 && (lum >= 38 || avgLum < 60)) {
          r = pr;
          g = pg;
          b = pb;
        }
      } else {
        // Back & flanks: softly shaded wrap of the sprite's outer garment tone with subtle PSX weave
        const sideNoise = (hash32(ox, oy, 31) - 0.5) * 16;
        const sx = u < 0.22 ? rowLeft + Math.min(2, span - 1) : Math.max(rowLeft, rowRight - 2);
        const idx = (sy * srcW + sx) * 4;
        if (srcData[idx + 3] >= 140 && Math.max(srcData[idx], srcData[idx + 1], srcData[idx + 2]) >= 42) {
          r = clampByte(srcData[idx] * 0.65 + avgR * 0.35 + sideNoise);
          g = clampByte(srcData[idx + 1] * 0.65 + avgG * 0.35 + sideNoise);
          b = clampByte(srcData[idx + 2] * 0.65 + avgB * 0.35 + sideNoise);
        } else {
          r = clampByte(avgR * 0.88 + sideNoise);
          g = clampByte(avgG * 0.88 + sideNoise);
          b = clampByte(avgB * 0.88 + sideNoise);
        }
      }

      const dIdx = (oy * outW + ox) * 4;
      out.data[dIdx] = r & 0xf8;
      out.data[dIdx + 1] = g & 0xf8;
      out.data[dIdx + 2] = b & 0xf8;
      out.data[dIdx + 3] = 255;
    }
  }

  ctx.putImageData(out, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildPixelSwatchFromRegion(
  srcData: Uint8ClampedArray,
  srcW: number,
  bounds: { minX: number; maxX: number; minY: number; maxY: number },
  yFracStart: number,
  yFracEnd: number,
  xFracStart: number,
  xFracEnd: number,
  seed: number,
): THREE.CanvasTexture {
  const cropW = bounds.maxX - bounds.minX + 1;
  const cropH = bounds.maxY - bounds.minY + 1;
  const sx0 = Math.max(0, bounds.minX + Math.floor(cropW * xFracStart));
  const sx1 = Math.min(srcW - 1, bounds.minX + Math.ceil(cropW * xFracEnd));
  const sy0 = bounds.minY + Math.floor(cropH * yFracStart);
  const sy1 = Math.max(sy0 + 1, bounds.minY + Math.ceil(cropH * yFracEnd));

  // Collect real non-outline opaque palette pixels from this exact sprite region
  const samples: Array<[number, number, number]> = [];
  for (let y = sy0; y <= sy1; y++) {
    for (let x = sx0; x <= sx1; x++) {
      const idx = (y * srcW + x) * 4;
      if (srcData[idx + 3] < 160) continue;
      const r = srcData[idx];
      const g = srcData[idx + 1];
      const b = srcData[idx + 2];
      if (Math.max(r, g, b) < 34) continue;
      samples.push([r, g, b]);
    }
  }

  const size = 24;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const out = ctx.createImageData(size, size);

  if (samples.length === 0) {
    samples.push([110, 108, 104]);
  }
  // Sort by luminance and use trimmed interquartile core [25%..75%] to avoid jarring high-contrast
  // salt-and-pepper noise from stray belts/outlines/highlights while preserving true sprite colors!
  samples.sort((a, b) => a[0] * 3 + a[1] * 6 + a[2] - (b[0] * 3 + b[1] * 6 + b[2]));
  const qLo = Math.floor(samples.length * 0.24);
  const qHi = Math.max(qLo + 1, Math.ceil(samples.length * 0.76));
  const core = samples.slice(qLo, qHi);
  let medR = 0;
  let medG = 0;
  let medB = 0;
  for (const p of core) {
    medR += p[0];
    medG += p[1];
    medB += p[2];
  }
  medR /= core.length;
  medG /= core.length;
  medB /= core.length;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = ((x + y) & 1) ? 0.04 : -0.04;
      const noise = (hash32(x, y, seed) - 0.5) * 0.14;
      const fold = Math.sin((x / size) * Math.PI * 4) * 0.07;
      const mod = 1 + weave + noise + fold;
      const samplePick = core[Math.min(core.length - 1, Math.floor(hash32(x >> 1, y >> 1, seed + 5) * core.length))];
      const r = clampByte((medR * 0.65 + samplePick[0] * 0.35) * mod);
      const g = clampByte((medG * 0.65 + samplePick[1] * 0.35) * mod);
      const b = clampByte((medB * 0.65 + samplePick[2] * 0.35) * mod);
      const idx = (y * size + x) * 4;
      out.data[idx] = r & 0xf8;
      out.data[idx + 1] = g & 0xf8;
      out.data[idx + 2] = b & 0xf8;
      out.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(out, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function requestSpriteSwatches(
  spriteUrl: string,
  onReady: (swatches: ExtractedSpriteSwatches) => void,
): void {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return;
  const cached = spriteSwatchCache.get(spriteUrl);
  if (cached) {
    if (cached.swatches) onReady(cached.swatches);
    else cached.waiters.push(onReady);
    return;
  }

  const entry = { swatches: null as ExtractedSpriteSwatches | null, waiters: [onReady] };
  spriteSwatchCache.set(spriteUrl, entry);

  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (w <= 0 || h <= 0) return;

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    const bounds = computeTightSpriteBounds(data, w, h);

    // Extract skin tone from upper face zone (8%..20% height, middle 35% width) if warm/skin-like
    const cropW = bounds.maxX - bounds.minX + 1;
    const cropH = bounds.maxY - bounds.minY + 1;
    let skinR = 0;
    let skinG = 0;
    let skinB = 0;
    let skinN = 0;
    for (let y = bounds.minY + Math.floor(cropH * 0.08); y <= bounds.minY + Math.floor(cropH * 0.21); y++) {
      for (let x = bounds.minX + Math.floor(cropW * 0.34); x <= bounds.minX + Math.floor(cropW * 0.66); x++) {
        const idx = (y * w + x) * 4;
        if (data[idx + 3] < 160) continue;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        if (r > 95 && r >= g && g >= b * 0.85 && r - b < 110) {
          skinR += r;
          skinG += g;
          skinB += b;
          skinN++;
        }
      }
    }
    const skinHex =
      skinN >= 3
        ? ((clampByte(skinR / skinN) << 16) | (clampByte(skinG / skinN) << 8) | clampByte(skinB / skinN))
        : null;

    const swatches: ExtractedSpriteSwatches = {
      torsoWrap: buildCylindricalWrapFromBand(data, w, bounds, 0.24, 0.55, 0.28, 0.72),
      lowerWrap: buildCylindricalWrapFromBand(data, w, bounds, 0.56, 0.9, 0.24, 0.76),
      primarySwatch: buildPixelSwatchFromRegion(data, w, bounds, 0.26, 0.66, 0.24, 0.76, 11),
      secondarySwatch: buildPixelSwatchFromRegion(data, w, bounds, 0.32, 0.62, 0.22, 0.78, 29),
      headCoverSwatch: buildPixelSwatchFromRegion(data, w, bounds, 0.02, 0.14, 0.28, 0.72, 47),
      skinHex,
    };

    entry.swatches = swatches;
    const waiters = entry.waiters.splice(0);
    for (const cb of waiters) cb(swatches);
  };
  img.src = spriteUrl;
}

// ---------------------------------------------------------------------------
// Shared Sculpted PSX High-Craft Multi-Ring Geometries
// ---------------------------------------------------------------------------

function makeLathe(
  points: Array<[number, number]>,
  segments = 10,
  phiStart = 0,
  phiLength = Math.PI * 2,
): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segments, phiStart, phiLength);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a continuous smooth tapered 3D tube along an array of [x, y, z, radius] spine knots!
 * Used for sleek coiled dragon bodies, hydra bases/necks, and rearing serpents (zero polka-dot balls!).
 */
function makeTaperedCurveTube(
  knots: Array<[number, number, number, number]>,
  tubularSegs = 26,
  radialSegs = 9,
  xScale = 1,
  zScale = 1,
): THREE.BufferGeometry {
  const pts = knots.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(pts);
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    const p = curve.getPointAt(u);
    const f = u * (knots.length - 1);
    const k0 = Math.min(knots.length - 1, Math.floor(f));
    const k1 = Math.min(knots.length - 1, k0 + 1);
    const frac = f - k0;
    const r = knots[k0][3] * (1 - frac) + knots[k1][3] * frac;

    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const theta = v * Math.PI * 2;
      const cos = Math.cos(theta) * r * xScale;
      const sin = Math.sin(theta) * r * zScale;
      positions.push(
        p.x + cos * N.x + sin * B.x,
        p.y + cos * N.y + sin * B.y,
        p.z + cos * N.z + sin * B.z,
      );
      uvs.push(v * 2, u * 6);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * True sculpted scalloped triangular bat-wing membrane (with 3 concave trailing arches between bone spars!).
 */
function makeBatWingMembraneGeo(side: -1 | 1): THREE.BufferGeometry {
  const verts: Array<[number, number, number]> = [
    [0, 0.04, 0],                        // 0: shoulder root
    [side * 0.28, 0.26, -0.05],          // 1: wing elbow
    [side * 0.56, 0.58, -0.10],          // 2: wing wrist
    [side * 1.24, 0.86, -0.22],          // 3: finger 1 tip (upper wingtip)
    [side * 1.02, 0.54, -0.16],          // 4: scallop 1-2
    [side * 1.12, 0.30, -0.18],          // 5: finger 2 tip
    [side * 0.82, 0.14, -0.12],          // 6: scallop 2-3
    [side * 0.80, -0.10, -0.11],         // 7: finger 3 tip
    [side * 0.48, -0.06, -0.06],         // 8: scallop 3-4
    [side * 0.40, -0.24, -0.04],         // 9: finger 4 tip
    [side * 0.16, -0.14, 0.0],           // 10: inner trailing scallop
    [0, -0.28, 0.02],                    // 11: body flank anchor
  ];
  const tris: number[] = [
    // Outer finger web 1-2
    2, 3, 4,
    2, 4, 5,
    // Mid finger web 2-3
    2, 5, 6,
    2, 6, 7,
    // Inner finger web 3-4
    2, 7, 8,
    2, 8, 9,
    // Inner forearm web
    1, 2, 9,
    1, 9, 10,
    0, 1, 10,
    0, 10, 11,
  ];
  const positions: number[] = [];
  const uvs: number[] = [];
  for (const [x, y, z] of verts) {
    positions.push(x, y, z);
    uvs.push(Math.abs(x), (y + 0.35) * 0.85);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(side === 1 ? tris : tris.map((_, idx) => {
    const triBase = Math.floor(idx / 3) * 3;
    const k = idx % 3;
    return tris[triBase + (k === 1 ? 2 : k === 2 ? 1 : 0)];
  }));
  geo.computeVertexNormals();
  return geo;
}

function makeContouredExtrudedWing(
  side: -1 | 1,
  pts: Array<[number, number]>,
  depth = 0.016,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const mapped = pts.map(([x, y]) => [x * side, y] as [number, number]);
  if (side < 0) mapped.reverse();
  shape.moveTo(mapped[0][0], mapped[0][1]);
  for (let i = 1; i < mapped.length; i++) {
    shape.lineTo(mapped[i][0], mapped[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.3,
    bevelSize: 0.008,
    bevelSegments: 1,
    curveSegments: 4,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

// Long narrow swept locust tegmina (forewing) & pleated fan hindwing — zero rectangular boxes!
const LOCUST_FOREWING_PTS: Array<[number, number]> = [
  [0.0, 0.02],
  [0.18, 0.14],
  [0.52, 0.22],
  [0.86, 0.2],
  [1.06, 0.11],
  [0.98, 0.01],
  [0.64, -0.04],
  [0.24, -0.05],
];
const LOCUST_HINDWING_PTS: Array<[number, number]> = [
  [0.0, 0.0],
  [0.22, 0.05],
  [0.62, 0.06],
  [0.82, -0.05],
  [0.68, -0.22],
  [0.42, -0.3],
  [0.16, -0.22],
];
// Scalloped swallowtail moth wings
const MOTH_FOREWING_PTS: Array<[number, number]> = [
  [0.0, 0.02],
  [0.22, 0.28],
  [0.6, 0.42],
  [0.92, 0.36],
  [0.98, 0.14],
  [0.78, -0.04],
  [0.44, -0.1],
  [0.14, -0.08],
];
const MOTH_HINDWING_PTS: Array<[number, number]> = [
  [0.0, -0.02],
  [0.34, 0.02],
  [0.68, -0.14],
  [0.54, -0.38],
  [0.36, -0.56],
  [0.24, -0.4],
  [0.08, -0.28],
];
// Swept notched feathered raptor wing
const FEATHER_WING_PTS: Array<[number, number]> = [
  [0.0, 0.06],
  [0.24, 0.26],
  [0.58, 0.34],
  [0.96, 0.24],
  [0.82, 0.12],
  [0.9, 0.02],
  [0.7, -0.06],
  [0.74, -0.16],
  [0.48, -0.2],
  [0.18, -0.14],
];

function makeLocustHeadGeo(): THREE.BufferGeometry {
  // Angular hypognathous grasshopper/locust head profile (extruded across X width)
  const s = new THREE.Shape();
  s.moveTo(-0.1, 0.14);
  s.lineTo(0.08, 0.18);
  s.lineTo(0.18, 0.06);
  s.lineTo(0.15, -0.14);
  s.lineTo(0.05, -0.22);
  s.lineTo(-0.08, -0.16);
  s.lineTo(-0.14, 0.0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.032,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.08);
  // Rotate so profile is in YZ (facing +Z) and extrusion spans X width
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function makePronotumShieldGeo(): THREE.BufferGeometry {
  // Arched saddle-like armored locust pronotum carapace
  const s = new THREE.Shape();
  s.moveTo(-0.22, -0.12);
  s.lineTo(-0.2, 0.12);
  s.lineTo(-0.08, 0.2);
  s.lineTo(0.08, 0.2);
  s.lineTo(0.2, 0.12);
  s.lineTo(0.22, -0.12);
  s.lineTo(0.14, -0.06);
  s.lineTo(0.0, 0.08);
  s.lineTo(-0.14, -0.06);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.18);
  geo.computeVertexNormals();
  return geo;
}

const DRAGON_SPINE_KNOTS: Array<[number, number, number, number]> = [
  [-0.56, 0.10, -0.08, 0.06],
  [-0.36, 0.13, -0.34, 0.14],
  [0.24, 0.16, -0.26, 0.19],
  [0.44, 0.21, 0.12, 0.22],
  [0.10, 0.30, 0.34, 0.25],
  [-0.24, 0.48, 0.16, 0.27],
  [-0.10, 0.78, 0.04, 0.29],
  [0.02, 1.08, 0.02, 0.28],
  [0.0, 1.38, 0.08, 0.20],
  [0.0, 1.66, 0.24, 0.15],
];

const DRAGON_BELLY_KNOTS: Array<[number, number, number, number]> = [
  [0.20, 0.20, 0.22, 0.11],
  [0.08, 0.30, 0.42, 0.14],
  [-0.18, 0.50, 0.27, 0.16],
  [-0.08, 0.78, 0.20, 0.18],
  [0.02, 1.08, 0.18, 0.17],
  [0.0, 1.38, 0.20, 0.12],
  [0.0, 1.62, 0.31, 0.08],
];

const HYDRA_COIL_KNOTS: Array<[number, number, number, number]> = [
  [-0.64, 0.14, 0.16, 0.14],
  [-0.44, 0.20, 0.38, 0.20],
  [0.04, 0.24, 0.42, 0.23],
  [0.46, 0.22, 0.28, 0.21],
  [0.62, 0.18, -0.14, 0.19],
  [0.26, 0.20, -0.40, 0.18],
  [-0.36, 0.18, -0.34, 0.15],
];

const SERPENT_COIL_KNOTS: Array<[number, number, number, number]> = [
  [0.42, 0.10, -0.18, 0.08],
  [0.36, 0.16, 0.24, 0.16],
  [-0.24, 0.24, 0.34, 0.20],
  [-0.34, 0.40, -0.16, 0.21],
  [0.22, 0.62, -0.22, 0.20],
  [0.22, 0.88, 0.16, 0.18],
  [-0.08, 1.18, 0.14, 0.16],
  [0.0, 1.48, 0.12, 0.14],
  [0.0, 1.68, 0.16, 0.12],
];

function makePleatedLathe(
  pts: Array<[number, number]>,
  radialSegs: number,
  pleats: number,
  amp: number,
): THREE.BufferGeometry {
  const geo = makeLathe(pts, radialSegs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanY = Math.max(0.001, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.01) {
      const t = 1 - (y - minY) / spanY; // deeper folds near hem (bottom)
      const angle = Math.atan2(z, x);
      const fold = 1 + Math.sin(angle * pleats) * amp * (0.25 + 0.75 * t);
      pos.setX(i, x * fold);
      pos.setZ(i, z * fold);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeSculptedBootGeo(): THREE.BufferGeometry {
  // Sleek, slender fantasy boot/slipper profile (contoured arch, slim instep, tapered pointed toe)
  const s = new THREE.Shape();
  s.moveTo(-0.078, -0.048); // slim heel back
  s.lineTo(-0.024, -0.048); // heel breast
  s.lineTo(-0.008, -0.032); // graceful arch rise
  s.lineTo(0.036, -0.044);  // forefoot sole
  s.lineTo(0.098, -0.040);  // slender toe tip sole
  s.quadraticCurveTo(0.116, -0.028, 0.106, -0.006); // sleek tapered toe
  s.quadraticCurveTo(0.082, 0.018, 0.036, 0.028);   // narrow arched instep
  s.lineTo(0.012, 0.056);   // slim ankle front
  s.lineTo(-0.058, 0.056);  // slim ankle back
  s.quadraticCurveTo(-0.08, 0.012, -0.078, -0.048); // heel counter
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.026);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function makeSculptedHandGeo(): THREE.BufferGeometry {
  // Slender refined anime/PS1 palm (paired with separate articulated finger blade & opposable thumb!)
  const s = new THREE.Shape();
  s.moveTo(-0.017, 0.028);
  s.lineTo(0.017, 0.028);
  s.quadraticCurveTo(0.023, 0.006, 0.020, -0.022);
  s.quadraticCurveTo(0.0, -0.028, -0.020, -0.022);
  s.quadraticCurveTo(-0.023, 0.006, -0.017, 0.028);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -0.007);
  geo.computeVertexNormals();
  return geo;
}

function makeHandFingersGeo(): THREE.BufferGeometry {
  // Graceful slightly curled tapered fingers extending from the palm
  const s = new THREE.Shape();
  s.moveTo(-0.018, 0.024);
  s.lineTo(0.018, 0.024);
  s.quadraticCurveTo(0.016, -0.008, 0.009, -0.036);
  s.quadraticCurveTo(0.0, -0.044, -0.010, -0.034);
  s.quadraticCurveTo(-0.017, -0.006, -0.018, 0.024);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.009,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -0.0045);
  // Subtle natural finger curl
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const down = Math.max(0, 0.024 - y);
    pos.setZ(i, z + down * down * 2.2);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeHandThumbGeo(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.0065, 0.0045, 0.036, 8, 2);
  geo.computeVertexNormals();
  return geo;
}

function makeAnimeFacelessHeadGeo(): THREE.BufferGeometry {
  // Graceful King's Field III / PS1 anime-inspired faceless head:
  // Smooth rounded cranium & temples tapering cleanly into a delicate V-shaped anime jaw and pointed chin!
  // Zero eyes, brows, nose dots, or mouth.
  const geo = makeLathe(
    [
      [0.001, -0.148],
      [0.026, -0.138],
      [0.056, -0.112],
      [0.084, -0.068],
      [0.104, -0.016],
      [0.114, 0.038],
      [0.114, 0.092],
      [0.102, 0.140],
      [0.076, 0.176],
      [0.036, 0.194],
      [0.001, 0.200],
    ],
    22,
  );
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    // Subtle anime silhouette: slightly slimmer cheeks, gently pointed forward V-chin, fuller back cranium
    x *= 0.92;
    if (y < 0.01) {
      const chinT = Math.min(1, (0.01 - y) / 0.158);
      x *= 1 - chinT * 0.28;
      if (z > 0) {
        // Gentle forward anime chin taper (clean smooth plane, no mouth/nose bumps)
        z *= 1 + chinT * 0.12;
      } else {
        // Clean jawline tucked neatly into the slender neck
        z *= 1 - chinT * 0.22;
      }
    } else if (z < 0 && y > 0.02) {
      z *= 1.07;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makePointedElfEarGeo(): THREE.BufferGeometry {
  // Iconic King's Field III swept-back pointed elf ear (base at origin, sweeping outward +X and upward +Y)
  const s = new THREE.Shape();
  s.moveTo(-0.012, -0.022);
  s.quadraticCurveTo(0.032, -0.018, 0.088, 0.012);
  s.quadraticCurveTo(0.128, 0.042, 0.142, 0.064); // sharp graceful elf ear tip!
  s.quadraticCurveTo(0.096, 0.056, 0.048, 0.036);
  s.quadraticCurveTo(0.012, 0.028, -0.012, 0.022);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.006);
  // Subtle backward sweep along -Z toward the ear tip
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setZ(i, z - Math.max(0, x) * 0.42);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeDrapedCapeGeo(): THREE.BufferGeometry {
  // Curved flared mantle / cloak spanning width ~1, height ~1 with realistic cloth sway and folds
  const segX = 12;
  const segY = 10;
  const geo = new THREE.PlaneGeometry(1.0, 1.0, segX, segY);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // -0.5..0.5
    const y = pos.getY(i); // -0.5..0.5
    const down = 0.5 - y; // 0 at shoulders, 1 at hem
    const flare = 0.72 + down * 0.52;
    const nx = x * flare;
    const archZ = -Math.pow(Math.abs(x * 2), 1.7) * (0.14 - down * 0.04) - down * 0.14;
    const foldZ = Math.cos(x * Math.PI * 5) * 0.032 * down;
    pos.setXYZ(i, nx, y, archZ + foldZ);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeFrontTabardGeo(): THREE.BufferGeometry {
  // Sleek hanging front drapery panel (like the long slender white cloth strip on the KF3 elf girl!)
  const geo = new THREE.PlaneGeometry(0.15, 0.72, 6, 8);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const down = (0.36 - y) / 0.72;
    const flare = 0.88 + down * 0.24;
    const curveZ = (1 - Math.pow(x / 0.075, 2)) * 0.02 + down * 0.018;
    pos.setXYZ(i, x * flare, y, curveZ);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeHairBangsGeo(): THREE.BufferGeometry {
  // Layered parted anime fringe wrapping the brow with crisp pointed V-strands & subtle forehead parting!
  const geo = new THREE.CylinderGeometry(0.112, 0.126, 0.11, 20, 5, false, -Math.PI * 0.46, Math.PI * 0.92);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(x, z); // -1.4..1.4
    const lowerT = Math.max(0, (0.055 - y) / 0.11); // 0 at crown, 1 at tips
    // Sharp parted anime hair spikes: central parting notch + pointed framing locks at brow & temples
    const partNotch = Math.exp(-Math.pow((angle - 0.08) * 5.2, 2)) * 0.048;
    const spikeWave = Math.abs(Math.sin(angle * 3.8 + 0.35)) * 0.036;
    const templeDrop = Math.pow(Math.abs(angle) / 1.45, 1.8) * 0.038;
    const ny = y + lowerT * (partNotch - spikeWave - templeDrop);
    // Taper tips slightly outward and forward like sweeping anime hair
    const flare = 1 + lowerT * 0.05;
    pos.setXYZ(i, x * flare * 0.96, ny, z * flare);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeHairWaveLockGeo(): THREE.BufferGeometry {
  // Sleek, sharply tapered anime hair lock for framing side-locks, ponytails & flowing back tresses
  const geo = new THREE.CylinderGeometry(0.036, 0.008, 0.38, 10, 7);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const wave = Math.sin(y * 12) * 0.011;
    const tipSweep = Math.max(0, -y) * 0.06;
    pos.setXYZ(i, x + wave * 0.45, y, z * 0.62 + wave + tipSweep);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeDragonSkullGeo(): THREE.BufferGeometry {
  // Tapered armored reptilian skull with brow ridge and stepped snout (extruded along X)
  const s = new THREE.Shape();
  s.moveTo(-0.18, -0.06); // occiput base
  s.lineTo(-0.16, 0.10);  // rear crest
  s.lineTo(-0.02, 0.13);  // brow ridge peak
  s.lineTo(0.10, 0.075);  // nasal bridge
  s.lineTo(0.24, 0.045);  // nostril ridge
  s.lineTo(0.26, -0.025); // snout tip
  s.lineTo(0.12, -0.055); // upper gum line
  s.lineTo(-0.12, -0.08); // jaw hinge
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.042,
    bevelSize: 0.032,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.08);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function makeDragonJawGeo(): THREE.BufferGeometry {
  // Tapered reptilian mandible matching makeDragonSkullGeo
  const s = new THREE.Shape();
  s.moveTo(-0.06, 0.015);
  s.lineTo(0.22, 0.01);
  s.lineTo(0.24, -0.022);
  s.lineTo(0.10, -0.048);
  s.lineTo(-0.08, -0.042);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.06);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

const SHARED_GEOS = {
  // High-detail sculpted faceless anime-inspired head (delicate V-chin -> smooth cheekbones -> rounded cranium)
  facelessHead: makeAnimeFacelessHeadGeo(),
  // Pointed King's Field III elf ear
  elfEar: makePointedElfEarGeo(),
  // Full rear-hemisphere + crown skull/nape hair or bonnet cover (wraps completely over crown & behind ears!)
  headBackCap: makeLathe(
    [
      [0.082, -0.104],
      [0.106, -0.058],
      [0.122, -0.004],
      [0.132, 0.056],
      [0.135, 0.118],
      [0.124, 0.172],
      [0.090, 0.214],
      [0.042, 0.228],
      [0.006, 0.232],
    ],
    18,
    Math.PI * 0.44,
    Math.PI * 1.12,
  ),
  // Subtle, slender PSX/PS2 male torso (flattened front-to-back oval ribcage, never a round barrel!)
  sculptedTorso: (() => {
    const geo = makeLathe(
      [
        [0.098, -0.260],
        [0.110, -0.212],
        [0.104, -0.152],
        [0.094, -0.080],
        [0.106, -0.004],
        [0.126, 0.082],
        [0.142, 0.160],
        [0.144, 0.208],
        [0.124, 0.244],
        [0.084, 0.268],
        [0.046, 0.282],
      ],
      20,
    );
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      // Flatten front-to-back Z axis so the ribcage is sleek & planar rather than barrel-shaped
      pos.setZ(i, pos.getZ(i) * 0.62);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  })(),
  // Subtle, delicate PSX/PS2 female torso (slim planar waist & collarbone, understated contour, zero barrel bulk)
  sculptedTorsoFemale: (() => {
    const geo = makeLathe(
      [
        [0.102, -0.260],
        [0.112, -0.212],
        [0.096, -0.152],
        [0.078, -0.082],
        [0.086, -0.010],
        [0.110, 0.072],
        [0.120, 0.136],
        [0.114, 0.194],
        [0.098, 0.238],
        [0.068, 0.266],
        [0.040, 0.282],
      ],
      22,
    );
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      let z = pos.getZ(i) * 0.58;
      if (z < 0 && y > 0.035 && y < 0.175) {
        // Subtle understated bodice line (torso is rotated PI so -Z faces forward +Z)
        const bustBell = Math.sin(((y - 0.035) / 0.14) * Math.PI);
        z -= bustBell * 0.012;
      }
      pos.setZ(i, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  })(),
  // Slim flattened pelvis transition (zero protruding barrel hips)
  pelvisGirdle: (() => {
    const geo = makeLathe(
      [
        [0.100, -0.10],
        [0.112, -0.04],
        [0.106, 0.03],
        [0.088, 0.09],
      ],
      18,
    );
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setZ(i, pos.getZ(i) * 0.64);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  })(),
  frontTabard: makeFrontTabardGeo(),
  // Flared pleated floor-length robe / gown skirt with vertical drapery folds
  flaredRobe: makePleatedLathe(
    [
      [0.325, 0.0],
      [0.302, 0.16],
      [0.276, 0.34],
      [0.246, 0.54],
      [0.214, 0.74],
      [0.188, 0.88],
      [0.175, 0.98],
    ],
    24,
    7,
    0.062,
  ),
  // Mid-length coat / flared skirt / apron hem with cloth folds
  midSkirt: makePleatedLathe(
    [
      [0.282, 0.0],
      [0.256, 0.16],
      [0.224, 0.34],
      [0.192, 0.52],
      [0.172, 0.66],
    ],
    22,
    6,
    0.052,
  ),
  // OPEN-FRONT pointed draped hood (wraps around left, back, crown, and right while exposing the faceless head!)
  hoodCowl: makeLathe(
    [
      [0.232, -0.145],
      [0.205, -0.085],
      [0.184, -0.02],
      [0.174, 0.06],
      [0.162, 0.14],
      [0.136, 0.21],
      [0.084, 0.265],
      [0.032, 0.294],
      [0.012, 0.304],
    ],
    18,
    Math.PI * 0.34,
    Math.PI * 1.32,
  ),
  // Tall sculpted bishop/hierophant mitre
  mitre: makeLathe(
    [
      [0.122, 0.0],
      [0.142, 0.08],
      [0.146, 0.16],
      [0.128, 0.24],
      [0.092, 0.32],
      [0.042, 0.382],
      [0.001, 0.415],
    ],
    16,
  ),
  // Pleated shoulder shawl / ermine capelet
  shawl: makePleatedLathe(
    [
      [0.278, -0.145],
      [0.268, -0.075],
      [0.246, -0.01],
      [0.205, 0.052],
      [0.145, 0.088],
      [0.095, 0.102],
    ],
    20,
    8,
    0.038,
  ),
  // Cast bronze cathedral bell body for Bell Colossus (fluted high-segment profile)
  bellBody: makeLathe(
    [
      [0.545, 0.0],
      [0.495, 0.08],
      [0.432, 0.20],
      [0.386, 0.38],
      [0.355, 0.62],
      [0.33, 0.88],
      [0.285, 1.12],
      [0.155, 1.24],
      [0.001, 1.285],
    ],
    24,
  ),
  // Continuous smooth serpentine tubes & true scalloped bat wings!
  dragonCoilTube: makeTaperedCurveTube(DRAGON_SPINE_KNOTS, 40, 14),
  dragonBellyTube: makeTaperedCurveTube(DRAGON_BELLY_KNOTS, 28, 10, 1.12, 0.62),
  hydraCoilTube: makeTaperedCurveTube(HYDRA_COIL_KNOTS, 34, 12),
  serpentCoilTube: makeTaperedCurveTube(SERPENT_COIL_KNOTS, 36, 12),
  batWingLeft: makeBatWingMembraneGeo(-1),
  batWingRight: makeBatWingMembraneGeo(1),
  locustForeWingL: makeContouredExtrudedWing(-1, LOCUST_FOREWING_PTS, 0.014),
  locustForeWingR: makeContouredExtrudedWing(1, LOCUST_FOREWING_PTS, 0.014),
  locustHindWingL: makeContouredExtrudedWing(-1, LOCUST_HINDWING_PTS, 0.01),
  locustHindWingR: makeContouredExtrudedWing(1, LOCUST_HINDWING_PTS, 0.01),
  mothForeWingL: makeContouredExtrudedWing(-1, MOTH_FOREWING_PTS, 0.012),
  mothForeWingR: makeContouredExtrudedWing(1, MOTH_FOREWING_PTS, 0.012),
  mothHindWingL: makeContouredExtrudedWing(-1, MOTH_HINDWING_PTS, 0.01),
  mothHindWingR: makeContouredExtrudedWing(1, MOTH_HINDWING_PTS, 0.01),
  featherWingL: makeContouredExtrudedWing(-1, FEATHER_WING_PTS, 0.024),
  featherWingR: makeContouredExtrudedWing(1, FEATHER_WING_PTS, 0.024),
  locustHead: makeLocustHeadGeo(),
  pronotumShield: makePronotumShieldGeo(),
  // Long slender Sailor Moon / PSX anatomical Lathe limbs!
  upperArm: makeLathe(
    [
      [0.034, -0.150],
      [0.038, -0.072],
      [0.044, 0.015],
      [0.046, 0.092],
      [0.041, 0.150],
    ],
    14,
  ),
  upperForearm: makeLathe(
    [
      [0.029, -0.078],
      [0.035, -0.01],
      [0.038, 0.052],
      [0.034, 0.078],
    ],
    14,
  ),
  lowerForearm: makeLathe(
    [
      [0.022, -0.074],
      [0.025, -0.02],
      [0.029, 0.042],
      [0.030, 0.074],
    ],
    14,
  ),
  forearm: makeLathe(
    [
      [0.023, -0.142],
      [0.029, -0.06],
      [0.037, 0.045],
      [0.035, 0.142],
    ],
    14,
  ),
  thighUpper: makeLathe(
    [
      [0.052, -0.132],
      [0.062, -0.025],
      [0.066, 0.065],
      [0.060, 0.132],
    ],
    16,
  ),
  thighLower: makeLathe(
    [
      [0.041, -0.128],
      [0.046, -0.03],
      [0.052, 0.058],
      [0.054, 0.128],
    ],
    16,
  ),
  thigh: makeLathe(
    [
      [0.042, -0.23],
      [0.052, -0.11],
      [0.064, 0.04],
      [0.066, 0.15],
      [0.060, 0.23],
    ],
    16,
  ),
  calfUpper: makeLathe(
    [
      [0.039, -0.126],
      [0.050, -0.015],
      [0.051, 0.06],
      [0.043, 0.126],
    ],
    16,
  ),
  shinLower: makeLathe(
    [
      [0.027, -0.122],
      [0.031, -0.03],
      [0.037, 0.052],
      [0.040, 0.122],
    ],
    16,
  ),
  shin: makeLathe(
    [
      [0.029, -0.225],
      [0.035, -0.105],
      [0.049, 0.06],
      [0.048, 0.155],
      [0.043, 0.225],
    ],
    16,
  ),
  jointBall: new THREE.IcosahedronGeometry(0.046, 2),
  elbowBall: new THREE.IcosahedronGeometry(0.037, 2),
  wristBall: new THREE.IcosahedronGeometry(0.025, 2),
  kneeBall: new THREE.IcosahedronGeometry(0.045, 2),
  ankleBall: new THREE.IcosahedronGeometry(0.032, 2),
  hand: makeSculptedHandGeo(),
  handFingers: makeHandFingersGeo(),
  handThumb: makeHandThumbGeo(),
  boot: makeSculptedBootGeo(),
  drapedCape: makeDrapedCapeGeo(),
  hairBangs: makeHairBangsGeo(),
  hairLock: makeHairWaveLockGeo(),
  dragonSkull: makeDragonSkullGeo(),
  dragonJaw: makeDragonJawGeo(),
  neck: makeLathe(
    [
      [0.052, -0.065],
      [0.043, -0.012],
      [0.039, 0.036],
      [0.042, 0.068],
    ],
    14,
  ),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
  taperCyl: new THREE.CylinderGeometry(0.32, 0.55, 1, 16),
  cone: new THREE.ConeGeometry(0.5, 1, 16),
  sphere: new THREE.IcosahedronGeometry(0.5, 2),
  hiSphere: new THREE.IcosahedronGeometry(0.5, 3),
  octa: new THREE.OctahedronGeometry(0.5, 0),
  torus: new THREE.TorusGeometry(0.5, 0.1, 12, 24),
};

interface RigMaterialSet {
  all: THREE.MeshLambertMaterial[];
  baseColors: number[];
  baseEmissive: number[];
  baseEmissiveInt: number[];
}

function createRigMaterials(selfLit = false) {
  const set: RigMaterialSet = {
    all: [],
    baseColors: [],
    baseEmissive: [],
    baseEmissiveInt: [],
  };

  const make = (
    pattern: PsxTexturePattern,
    hex: string,
    opts?: {
      emissive?: string;
      emissiveIntensity?: number;
      flat?: boolean;
      doubleSide?: boolean;
    },
  ): THREE.MeshLambertMaterial => {
    const tex = getPsxTexture(pattern, hex);
    const mat = new THREE.MeshLambertMaterial({
      color: tex ? 0xffffff : new THREE.Color(hex),
      ...(tex ? { map: tex } : {}),
      flatShading: opts?.flat ?? false,
      side: opts?.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
    let emHex = opts?.emissive ? new THREE.Color(opts.emissive).getHex() : 0x000000;
    let emInt = opts?.emissiveIntensity ?? 0;
    if (selfLit) {
      // Keep monsters brightly visible in their full colors even in pitch-dark dungeon rooms
      if (!opts?.emissive) {
        emHex = tex ? 0xffffff : new THREE.Color(hex).getHex();
        if (tex) mat.emissiveMap = tex;
      }
      emInt = Math.max(emInt, 0.84);
    }
    if (emInt > 0) {
      mat.emissive.setHex(emHex);
      mat.emissiveIntensity = emInt;
    }
    set.all.push(mat);
    set.baseColors.push(mat.color.getHex());
    set.baseEmissive.push(emHex);
    set.baseEmissiveInt.push(emInt);
    return mat;
  };

  const bindSpriteTexture = (mat: THREE.MeshLambertMaterial, tex: THREE.CanvasTexture) => {
    mat.map = tex;
    mat.color.setHex(0xffffff);
    const idx = set.all.indexOf(mat);
    if (idx >= 0) set.baseColors[idx] = 0xffffff;
    if (selfLit) {
      mat.emissiveMap = tex;
      mat.emissive.setHex(0xffffff);
      if (idx >= 0) set.baseEmissive[idx] = 0xffffff;
    }
    mat.needsUpdate = true;
  };

  const setTint = (hex: number, opacity = 1) => {
    const tint = new THREE.Color(hex);
    for (let i = 0; i < set.all.length; i++) {
      const m = set.all[i];
      m.color.setHex(set.baseColors[i]).multiply(tint);
      if (selfLit) {
        m.emissive.setHex(set.baseEmissive[i]).multiply(tint);
      }
      m.transparent = opacity < 0.99;
      m.opacity = opacity;
    }
  };

  const setEmissiveBoost = (hex: number, intensity = 0.45) => {
    const boostColor = new THREE.Color(hex);
    for (let i = 0; i < set.all.length; i++) {
      const m = set.all[i];
      if (intensity > 0.001) {
        if (selfLit) {
          m.emissive.setHex(set.baseEmissive[i]).lerp(boostColor, 0.55);
          m.emissiveIntensity = Math.max(set.baseEmissiveInt[i], Math.min(1.25, set.baseEmissiveInt[i] + intensity * 0.45));
        } else {
          m.emissive.setHex(hex);
          m.emissiveIntensity = Math.max(set.baseEmissiveInt[i], intensity);
        }
      } else {
        m.emissive.setHex(set.baseEmissive[i]);
        m.emissiveIntensity = set.baseEmissiveInt[i];
      }
    }
  };

  const dispose = () => {
    for (const m of set.all) m.dispose();
  };

  return { make, bindSpriteTexture, setTint, setEmissiveBoost, dispose };
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number],
  scale: [number, number, number] = [1, 1, 1],
  rot: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

/**
 * Multi-part limber articulated 3D arm (clavicle/shoulder -> slim upper arm -> elbow pivot ->
 * upper forearm -> tapered wrist -> wrist pivot & ornamental cuff -> palm + separate curled fingers & thumb!).
 */
function buildArticulatedArm(
  side: -1 | 1,
  shoulderPos: [number, number, number],
  upperMat: THREE.Material,
  forearmMat: THREE.Material,
  handMat: THREE.Material,
  scale = 1,
  bulk = 1,
  cuffMat?: THREE.Material,
): {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
  hand: THREE.Group;
} {
  const shoulder = new THREE.Group();
  shoulder.position.set(shoulderPos[0], shoulderPos[1], shoulderPos[2]);

  // Slender clavicle/deltoid shoulder cap nestled seamlessly into the collarbone
  addPart(shoulder, SHARED_GEOS.jointBall, upperMat, [-side * 0.01 * scale, 0.005 * scale, 0], [0.96 * bulk * scale, 0.94 * scale, 0.92 * bulk * scale]);
  // Slim tapered upper arm (humerus)
  addPart(shoulder, SHARED_GEOS.upperArm, upperMat, [side * 0.006 * scale, -0.155 * scale, 0], [bulk * scale, scale, bulk * scale]);

  // Articulated Elbow Pivot
  const elbow = new THREE.Group();
  elbow.position.set(side * 0.012 * scale, -0.308 * scale, 0);
  shoulder.add(elbow);
  addPart(elbow, SHARED_GEOS.elbowBall, forearmMat, [0, 0, 0], [0.98 * bulk * scale, 0.98 * scale, 0.98 * bulk * scale]);
  // 2-segment slender forearm (upper forearm muscle -> slim tapered lower forearm/wrist)
  addPart(elbow, SHARED_GEOS.upperForearm, forearmMat, [0, -0.08 * scale, 0], [bulk * scale, scale, bulk * scale]);
  addPart(elbow, SHARED_GEOS.lowerForearm, forearmMat, [0, -0.215 * scale, 0], [bulk * scale, scale, bulk * scale]);

  // Articulated Wrist Pivot + ornamental wrist cuff/bangle
  const wrist = new THREE.Group();
  wrist.position.set(0, -0.292 * scale, 0.004 * scale);
  elbow.add(wrist);
  addPart(wrist, SHARED_GEOS.wristBall, handMat, [0, 0, 0], [bulk * scale, scale, bulk * scale]);
  const wristTrimMat = cuffMat ?? forearmMat;
  addPart(wrist, SHARED_GEOS.torus, wristTrimMat, [0, 0.022 * scale, 0], [0.068 * bulk * scale, 0.068 * bulk * scale, 0.11 * scale], [Math.PI / 2, 0, 0]);
  if (cuffMat) {
    addPart(wrist, SHARED_GEOS.torus, cuffMat, [0, 0.048 * scale, 0], [0.072 * bulk * scale, 0.072 * bulk * scale, 0.095 * scale], [Math.PI / 2, 0, 0]);
  }

  // Sculpted Multi-Part Hand (palm + separate gracefully curled tapered fingers + opposable thumb!)
  const hand = new THREE.Group();
  hand.position.set(0, -0.026 * scale, 0.006 * scale);
  wrist.add(hand);
  addPart(hand, SHARED_GEOS.hand, handMat, [0, -0.012 * scale, 0], [-side * bulk * scale, scale, bulk * scale]);
  addPart(hand, SHARED_GEOS.handFingers, handMat, [0, -0.052 * scale, 0.004 * scale], [-side * bulk * scale, scale, bulk * scale], [-0.14, 0, 0]);
  addPart(hand, SHARED_GEOS.handThumb, handMat, [-side * 0.02 * bulk * scale, -0.026 * scale, 0.014 * scale], [bulk * scale, scale, bulk * scale], [-0.28, 0, -side * 0.45]);

  return { shoulder, elbow, wrist, hand };
}

/**
 * Multi-part limber articulated 3D leg with true hierarchical hip, knee, and ankle pivots!
 * (hip socket -> upper thigh -> lower thigh -> articulated knee pivot -> upper calf ->
 * slender tapered shin -> articulated ankle pivot -> boot cuff -> sleek fantasy boot).
 */
function buildArticulatedLeg(
  hipPos: [number, number, number],
  thighMat: THREE.Material,
  shinMat: THREE.Material,
  bootMat: THREE.Material,
  scale = 1,
  bulk = 1,
): {
  hip: THREE.Group;
  knee: THREE.Group;
  ankle: THREE.Group;
} {
  const hip = new THREE.Group();
  hip.position.set(hipPos[0], hipPos[1], hipPos[2]);

  // Hip socket + 2-segment long slender Sailor Moon / PSX thigh
  addPart(hip, SHARED_GEOS.jointBall, thighMat, [0, -0.015 * scale, 0], [1.16 * bulk * scale, 1.0 * scale, 1.14 * bulk * scale]);
  addPart(hip, SHARED_GEOS.thighUpper, thighMat, [0, -0.132 * scale, 0], [bulk * scale, scale, bulk * scale]);
  addPart(hip, SHARED_GEOS.thighLower, thighMat, [0, -0.365 * scale, 0], [bulk * scale, scale, bulk * scale]);

  // True Articulated Knee Pivot (bends naturally while striding and idling!)
  const knee = new THREE.Group();
  knee.position.set(0, -0.485 * scale, 0.008 * scale);
  hip.add(knee);
  addPart(knee, SHARED_GEOS.kneeBall, shinMat, [0, 0, 0.007 * scale], [0.94 * bulk * scale, 0.94 * scale, 1.0 * bulk * scale]);
  // 2-segment long slender calf & delicate tapered lower shin
  addPart(knee, SHARED_GEOS.calfUpper, shinMat, [0, -0.125 * scale, -0.006 * scale], [bulk * scale, scale, bulk * scale]);
  addPart(knee, SHARED_GEOS.shinLower, shinMat, [0, -0.348 * scale, -0.004 * scale], [bulk * scale, scale, bulk * scale]);

  // True Articulated Ankle Pivot + boot cuff + sleek tapered fantasy boot
  const ankle = new THREE.Group();
  ankle.position.set(0, -0.460 * scale, 0);
  knee.add(ankle);
  addPart(ankle, SHARED_GEOS.ankleBall, bootMat, [0, 0.006 * scale, 0], [0.94 * bulk * scale, scale, 0.94 * bulk * scale]);
  addPart(ankle, SHARED_GEOS.torus, bootMat, [0, 0.062 * scale, 0.004 * scale], [0.098 * bulk * scale, 0.098 * bulk * scale, 0.15 * scale], [Math.PI / 2, 0, 0]);
  addPart(ankle, SHARED_GEOS.boot, bootMat, [0, -0.012 * scale, 0.026 * scale], [0.94 * bulk * scale, 0.94 * scale, 0.95 * scale]);

  return { hip, knee, ankle };
}

/**
 * Helper to build a sculpted 3D medieval weapon or held prop.
 */
function attachWeaponOrProp(
  hand: THREE.Group,
  kind:
    | HumanoidProp
    | NonNullable<MonsterVisualPreset['weapon']>,
  woodMat: THREE.Material,
  metalMat: THREE.Material,
  trimMat: THREE.Material,
  glowMat?: THREE.Material,
  scale = 1,
): void {
  if (kind === 'none') return;
  const s = scale;

  if (kind === 'cane' || kind === 'staff') {
    const len = kind === 'staff' ? 1.72 * s : 1.06 * s;
    const yCenter = kind === 'staff' ? 0.08 * s : -0.46 * s;
    addPart(hand, SHARED_GEOS.cyl, woodMat, [0, yCenter, 0.05 * s], [0.044 * s, len, 0.044 * s]);
    if (kind === 'cane') {
      addPart(hand, SHARED_GEOS.box, woodMat, [0, 0.06 * s, 0.07 * s], [0.052 * s, 0.055 * s, 0.16 * s]);
    } else {
      addPart(hand, SHARED_GEOS.octa, glowMat ?? trimMat, [0, yCenter + len * 0.52, 0.05 * s], [0.13 * s, 0.18 * s, 0.13 * s]);
    }
  } else if (kind === 'scepter') {
    addPart(hand, SHARED_GEOS.cyl, trimMat, [0, 0.12 * s, 0.05 * s], [0.042 * s, 1.7 * s, 0.042 * s]);
    addPart(hand, SHARED_GEOS.box, trimMat, [0, 0.94 * s, 0.05 * s], [0.18 * s, 0.045 * s, 0.045 * s]);
    addPart(hand, SHARED_GEOS.octa, trimMat, [0, 1.04 * s, 0.05 * s], [0.11 * s, 0.14 * s, 0.11 * s]);
  } else if (kind === 'halberd' || kind === 'spear') {
    addPart(hand, SHARED_GEOS.cyl, woodMat, [0, 0.2 * s, 0.05 * s], [0.044 * s, 2.05 * s, 0.044 * s]);
    addPart(hand, SHARED_GEOS.cone, metalMat, [0, 1.32 * s, 0.05 * s], [0.095 * s, 0.34 * s, 0.045 * s]);
    if (kind === 'halberd') {
      addPart(hand, SHARED_GEOS.box, metalMat, [-0.1 * s, 1.08 * s, 0.05 * s], [0.22 * s, 0.24 * s, 0.03 * s], [0, 0, 0.18]);
      addPart(hand, SHARED_GEOS.cone, metalMat, [0.09 * s, 1.1 * s, 0.05 * s], [0.05 * s, 0.18 * s, 0.035 * s], [0, 0, -Math.PI / 2]);
    }
  } else if (kind === 'blade' || kind === 'shieldBlade') {
    addPart(hand, SHARED_GEOS.cyl, woodMat, [0, -0.02 * s, 0.06 * s], [0.04 * s, 0.22 * s, 0.04 * s], [Math.PI * 0.38, 0, 0]);
    addPart(hand, SHARED_GEOS.box, trimMat, [0, 0.06 * s, 0.16 * s], [0.24 * s, 0.045 * s, 0.05 * s], [Math.PI * 0.38, 0, 0]);
    addPart(hand, SHARED_GEOS.box, glowMat ?? metalMat, [0, 0.34 * s, 0.56 * s], [0.085 * s, 0.92 * s, 0.026 * s], [Math.PI * 0.38, 0, 0]);
    addPart(hand, SHARED_GEOS.cone, glowMat ?? metalMat, [0, 0.56 * s, 0.89 * s], [0.095 * s, 0.22 * s, 0.03 * s], [Math.PI * 0.38, 0, 0]);
  } else if (kind === 'axe') {
    addPart(hand, SHARED_GEOS.cyl, woodMat, [0, 0.22 * s, 0.34 * s], [0.048 * s, 1.05 * s, 0.048 * s], [Math.PI * 0.32, 0, 0]);
    addPart(hand, SHARED_GEOS.box, metalMat, [0.13 * s, 0.5 * s, 0.66 * s], [0.3 * s, 0.32 * s, 0.036 * s], [Math.PI * 0.32, 0, 0.14]);
    addPart(hand, SHARED_GEOS.box, metalMat, [-0.11 * s, 0.5 * s, 0.66 * s], [0.22 * s, 0.24 * s, 0.036 * s], [Math.PI * 0.32, 0, -0.14]);
  } else if (kind === 'club') {
    addPart(hand, SHARED_GEOS.taperCyl, woodMat, [0, 0.28 * s, 0.38 * s], [0.18 * s, 0.96 * s, 0.18 * s], [Math.PI * 0.34, 0, 0]);
    addPart(hand, SHARED_GEOS.cone, metalMat, [0.1 * s, 0.45 * s, 0.58 * s], [0.06 * s, 0.14 * s, 0.06 * s], [0, 0, -1.2]);
    addPart(hand, SHARED_GEOS.cone, metalMat, [-0.1 * s, 0.48 * s, 0.62 * s], [0.06 * s, 0.14 * s, 0.06 * s], [0, 0, 1.2]);
  } else if (kind === 'scythe') {
    addPart(hand, SHARED_GEOS.cyl, woodMat, [0, 0.22 * s, 0.12 * s], [0.045 * s, 1.85 * s, 0.045 * s], [0.22, 0, 0]);
    addPart(hand, SHARED_GEOS.box, metalMat, [-0.26 * s, 1.04 * s, 0.34 * s], [0.58 * s, 0.11 * s, 0.03 * s], [0.22, 0.1, -0.35]);
  } else if (kind === 'bow') {
    addPart(hand, SHARED_GEOS.torus, woodMat, [0, 0.04 * s, 0.22 * s], [0.52 * s, 0.62 * s, 0.14 * s], [0, Math.PI / 2, 0]);
    addPart(hand, SHARED_GEOS.cyl, metalMat, [0, 0.04 * s, 0.36 * s], [0.025 * s, 0.72 * s, 0.025 * s], [Math.PI / 2, 0, 0]);
  } else if (kind === 'flameOrb') {
    addPart(hand, SHARED_GEOS.octa, glowMat ?? trimMat, [0, 0.18 * s, 0.08 * s], [0.2 * s, 0.32 * s, 0.2 * s]);
    addPart(hand, SHARED_GEOS.cone, glowMat ?? trimMat, [0.04 * s, 0.34 * s, 0.08 * s], [0.12 * s, 0.22 * s, 0.12 * s], [0.1, 0, -0.15]);
  } else if (kind === 'tankard') {
    addPart(hand, SHARED_GEOS.cyl, woodMat, [0, -0.02 * s, 0.08 * s], [0.1 * s, 0.15 * s, 0.1 * s]);
    addPart(hand, SHARED_GEOS.torus, trimMat, [0.06 * s, -0.02 * s, 0.08 * s], [0.06 * s, 0.06 * s, 0.04 * s]);
  } else if (kind === 'tray') {
    addPart(hand, SHARED_GEOS.cyl, woodMat, [0, 0.04 * s, 0.14 * s], [0.32 * s, 0.03 * s, 0.32 * s]);
    addPart(hand, SHARED_GEOS.cyl, trimMat, [0.05 * s, 0.12 * s, 0.14 * s], [0.08 * s, 0.14 * s, 0.08 * s]);
  } else if (kind === 'ledger') {
    addPart(hand, SHARED_GEOS.box, woodMat, [0, 0.02 * s, 0.09 * s], [0.18 * s, 0.24 * s, 0.055 * s], [0.25, 0.2, 0]);
  } else if (kind === 'satchel') {
    addPart(hand, SHARED_GEOS.box, woodMat, [0, -0.08 * s, 0.02 * s], [0.14 * s, 0.2 * s, 0.22 * s]);
  } else if (kind === 'lute') {
    addPart(hand, SHARED_GEOS.sphere, woodMat, [-0.12 * s, 0.06 * s, 0.18 * s], [0.28 * s, 0.32 * s, 0.14 * s], [0, 0, -0.55]);
    addPart(hand, SHARED_GEOS.box, trimMat, [0.1 * s, 0.26 * s, 0.18 * s], [0.055 * s, 0.44 * s, 0.035 * s], [0, 0, -0.82]);
  }
}

// ---------------------------------------------------------------------------
// 1. TRUE ARTICULATED FACELESS PSX HUMANOID RIG (Townsfolk, NPCs, Court)
// Distinct polygons, seamless joints, separate swinging arms & legs,
// and real pixel-art textures extracted directly from each 2D PNG sprite!
// ---------------------------------------------------------------------------

export function buildPsxHumanoidRig(preset: HumanoidVisualPreset): PsxActorRig {
  const group = new THREE.Group();
  const root = new THREE.Group();
  group.add(root);

  const s = preset.height / 1.9;
  const sw = preset.shoulderScale;
  const mats = createRigMaterials(true);

  const skinMat = mats.make('skin', preset.skin);
  const primaryMat = mats.make(preset.garb === 'armor' ? 'armor' : 'cloth', preset.primary);
  const torsoFrontMat = mats.make(preset.garb === 'armor' ? 'armor' : 'cloth', preset.primary);
  const secondaryMat = mats.make('cloth', preset.secondary);
  const lowerSkirtMat = mats.make(preset.garb === 'armor' ? 'armor' : 'robe', preset.garb === 'dress' || preset.garb === 'royalRobe' ? preset.primary : preset.secondary);
  const trimMat = mats.make(preset.garb === 'armor' || preset.garb === 'royalRobe' ? 'gold' : 'cloth', preset.trim, {
    doubleSide: preset.headgear === 'bonnet',
  });
  const bootMat = mats.make('wood', preset.boots);
  const woodMat = mats.make('wood', '#5c3c22');
  const steelMat = mats.make('armor', '#98a4b2', { doubleSide: preset.headgear === 'helm' });
  const hairMat = mats.make(
    preset.headgear === 'helm' ? 'armor' : preset.headgear === 'crown' || preset.headgear === 'mitre' ? 'gold' : 'cloth',
    preset.hair,
    { doubleSide: preset.headgear === 'hood' || preset.headgear === 'hairLong' || preset.headgear === 'hairShort' || preset.headgear === 'hairBun' || preset.headgear === 'crown' },
  );
  // Dedicated rear-head hair/bonnet/coif material so hats/caps/mitres never expose bare skin on the back of the head!
  const isNaturalHairMat =
    preset.headgear === 'hairLong' ||
    preset.headgear === 'hairShort' ||
    preset.headgear === 'hairBun' ||
    preset.headgear === 'crown';
  const backHeadMat =
    preset.headgear === 'bonnet'
      ? trimMat
      : preset.headgear === 'helm'
        ? steelMat
        : isNaturalHairMat
          ? hairMat
          : mats.make('cloth', preset.beard ? preset.hair : '#3c2b20', { doubleSide: true });

  let disposed = false;

  // Bind REAL pixel-art textures directly from this exact 2D PNG sprite!
  requestSpriteSwatches(preset.spriteUrl, (swatches) => {
    if (disposed) return;
    mats.bindSpriteTexture(torsoFrontMat, swatches.torsoWrap);
    mats.bindSpriteTexture(lowerSkirtMat, swatches.lowerWrap);
    mats.bindSpriteTexture(primaryMat, swatches.primarySwatch);
    if (preset.garb !== 'shawlDress' && preset.garb !== 'apron') {
      mats.bindSpriteTexture(secondaryMat, swatches.secondarySwatch);
    }
    if (preset.headgear === 'hood' || preset.headgear === 'hat' || preset.headgear === 'cap' || preset.headgear === 'beret' || preset.headgear === 'bonnet' || preset.headgear === 'featherCap') {
      mats.bindSpriteTexture(hairMat, swatches.headCoverSwatch);
    }
    if (swatches.skinHex !== null) {
      skinMat.color.setHex(swatches.skinHex);
      skinMat.map = null;
      skinMat.needsUpdate = true;
    }
  });

  // Determine gender & fey/elf-ear silhouette cleanly from preset
  const isFemale =
    preset.id.includes('_f_') ||
    preset.id.includes('Female') ||
    preset.garb === 'dress' ||
    preset.garb === 'shawlDress';
  const idHash = (() => {
    let h = 0;
    for (let i = 0; i < preset.id.length; i++) {
      h = (Math.imul(h, 31) + preset.id.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  })();
  // Rare selective elf ears (~15–18% of townsfolk: explicit elf presets, arcane/elf sages, or rare 1-in-7 citizens)
  const hasElfEars =
    preset.elfEars ??
    (preset.headgear !== 'helm' &&
      preset.headgear !== 'hood' &&
      (/elf|oracle|mystic|arcane/i.test(preset.id) ||
        (preset.id.startsWith('cit_') && idHash % 7 === 0)));

  // --- LOWER BODY (Sailor Moon / PSX Long Slender Multi-Part Articulated Legs ≈ 54% of height!) ---
  const hipY = 1.01 * s;
  const legSpread = (isFemale ? 0.080 : 0.092) * s;
  const isFullRobe =
    preset.garb === 'robe' ||
    preset.garb === 'dress' ||
    preset.garb === 'shawlDress' ||
    preset.garb === 'royalRobe';
  const legBulk = isFullRobe ? 0.76 : isFemale ? 0.82 : 0.92;

  const leftLeg = buildArticulatedLeg(
    [-legSpread, hipY, 0],
    secondaryMat,
    secondaryMat,
    bootMat,
    s,
    legBulk,
  );
  const rightLeg = buildArticulatedLeg(
    [legSpread, hipY, 0],
    secondaryMat,
    secondaryMat,
    bootMat,
    s,
    legBulk,
  );
  root.add(leftLeg.hip, rightLeg.hip);

  let skirtMesh: THREE.Mesh | null = null;
  let frontTabardMesh: THREE.Mesh | null = null;
  if (isFullRobe) {
    // Sleek pleated PSX robe/gown hugging the high cinched Sailor Moon waist
    skirtMesh = addPart(
      root,
      SHARED_GEOS.flaredRobe,
      lowerSkirtMat,
      [0, 0.08 * s, 0],
      [sw * (isFemale ? 0.78 : 0.85) * s, 1.02 * s, 0.76 * s],
      [0, Math.PI, 0],
    );
    if (isFemale || preset.garb === 'royalRobe') {
      const tabardMat = mats.make('cloth', preset.garb === 'royalRobe' ? preset.trim : '#d8d4cc', { doubleSide: true });
      frontTabardMesh = addPart(
        root,
        SHARED_GEOS.frontTabard,
        tabardMat,
        [0, 0.56 * s, 0.138 * s],
        [0.95 * s, 1.04 * s, 1.0 * s],
      );
    }
  } else if (preset.garb === 'coat' || preset.garb === 'apron' || preset.garb === 'motley') {
    skirtMesh = addPart(
      root,
      SHARED_GEOS.midSkirt,
      preset.garb === 'apron' ? primaryMat : lowerSkirtMat,
      [0, 0.54 * s, 0],
      [sw * (isFemale ? 0.78 : 0.84) * s, 0.78 * s, 0.76 * s],
      [0, Math.PI, 0],
    );
  } else if (preset.garb === 'armor') {
    addPart(root, SHARED_GEOS.frontTabard, primaryMat, [0, 0.68 * s, 0.114 * s], [0.90 * s, 0.68 * s, 1.0 * s]);
    addPart(root, SHARED_GEOS.frontTabard, secondaryMat, [0, 0.68 * s, -0.108 * s], [0.90 * s, 0.66 * s, 1.0 * s], [0, Math.PI, 0]);
  } else if (isFemale) {
    // Graceful flared anime mini/mid skirt showcasing long slender legs!
    skirtMesh = addPart(
      root,
      SHARED_GEOS.midSkirt,
      lowerSkirtMat,
      [0, 0.64 * s, 0],
      [sw * 0.76 * s, 0.62 * s, 0.74 * s],
      [0, Math.PI, 0],
    );
  }

  // --- UPPER BODY PIVOT (Slim Pelvis + Cinched High Waist + Sailor Moon / PSX Torso + Collar) ---
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, hipY, 0);
  root.add(torsoPivot);

  addPart(
    torsoPivot,
    SHARED_GEOS.pelvisGirdle,
    isFullRobe ? lowerSkirtMat : secondaryMat,
    [0, 0.02 * s, 0],
    [sw * (isFemale ? 0.88 : 0.92) * s, 0.88 * s, 0.88 * s],
  );

  // Subtle slender flattened torso (rotated PI so cylindrical front u=0.5 faces +Z straight forward!)
  const torsoMesh = addPart(
    torsoPivot,
    isFemale ? SHARED_GEOS.sculptedTorsoFemale : SHARED_GEOS.sculptedTorso,
    torsoFrontMat,
    [0, 0.258 * s, 0],
    [sw * (isFemale ? 0.90 : 0.94) * s, 0.98 * s, (isFemale ? 0.88 : 0.86) * s],
    [0, Math.PI, 0],
  );
  torsoMesh.name = 'humanoid_torso';

  // Subtle slim waist belt / sash hugging the flattened torso profile
  const beltW = (isFemale ? 0.182 : 0.214) * sw * s;
  addPart(torsoPivot, SHARED_GEOS.cyl, trimMat, [0, 0.13 * s, 0], [beltW, 0.042 * s, beltW * 0.56]);
  addPart(torsoPivot, SHARED_GEOS.box, trimMat, [0, 0.13 * s, beltW * 0.29], [0.046 * s, 0.044 * s, 0.022 * s]);

  // Subtle golden shoulder strap trim on female dresses/bare-arm tunics
  if (isFemale && (preset.garb === 'dress' || preset.garb === 'tunic' || preset.bareArms)) {
    for (const side of [-1, 1] as const) {
      addPart(
        torsoPivot,
        SHARED_GEOS.box,
        trimMat,
        [side * 0.092 * sw * s, 0.442 * s, 0.004 * s],
        [0.018 * s, 0.102 * s, 0.088 * s],
        [0, 0, -side * 0.14],
      );
    }
  }

  // Distinct shoulder shawl / ermine capelet / sleek armored pauldrons
  if (preset.garb === 'shawlDress' || preset.garb === 'royalRobe') {
    addPart(
      torsoPivot,
      SHARED_GEOS.shawl,
      preset.garb === 'royalRobe' ? trimMat : secondaryMat,
      [0, 0.47 * s, 0],
      [sw * 0.86 * s, 0.92 * s, 0.76 * s],
    );
  }
  if (preset.garb === 'armor') {
    addPart(torsoPivot, SHARED_GEOS.sphere, steelMat, [-0.180 * sw * s, 0.46 * s, 0], [0.142 * s, 0.13 * s, 0.142 * s]);
    addPart(torsoPivot, SHARED_GEOS.sphere, steelMat, [0.180 * sw * s, 0.46 * s, 0], [0.142 * s, 0.13 * s, 0.142 * s]);
  }
  if (preset.cape) {
    const capeMat = mats.make('cloth', preset.garb === 'royalRobe' ? preset.primary : preset.secondary, { doubleSide: true });
    addPart(
      torsoPivot,
      SHARED_GEOS.drapedCape,
      capeMat,
      [0, 0.02 * s, -0.128 * s],
      [0.39 * sw * s, 1.08 * s, 0.38 * s],
      [0.06, 0, 0],
    );
  }
  // Delicate collar / gold choker at base of slender neck
  addPart(torsoPivot, SHARED_GEOS.torus, trimMat, [0, 0.532 * s, 0.004 * s], [0.124 * s, 0.12 * s, 0.13 * s], [Math.PI / 2, 0, 0]);

  // --- SEPARATE LIMBER MULTI-PART ARTICULATED ARMS ---
  const armUpperMat = preset.bareArms
    ? skinMat
    : preset.garb === 'apron'
      ? secondaryMat
      : primaryMat;
  const armForearmMat = preset.bareArms ? skinMat : armUpperMat;
  const shoulderX = (isFemale ? 0.146 : 0.174) * sw * s;
  const shoulderY = 0.452 * s;
  const armBulk = isFemale ? 0.78 : 0.88;
  const armCuffMat = preset.bareArms || isFemale || preset.garb === 'royalRobe' ? trimMat : undefined;

  const leftArm = buildArticulatedArm(-1, [-shoulderX, shoulderY, 0], armUpperMat, armForearmMat, skinMat, s * 0.96, armBulk, armCuffMat);
  const rightArm = buildArticulatedArm(1, [shoulderX, shoulderY, 0], armUpperMat, armForearmMat, skinMat, s * 0.96, armBulk, armCuffMat);
  torsoPivot.add(leftArm.shoulder, rightArm.shoulder);

  // Attach iconic 3D props & limber expressive anime poses!
  let rightArmBasePitch = -0.05;
  let rightElbowBasePitch = -0.24;
  let leftArmBasePitch = -0.05;
  let leftElbowBasePitch = -0.24;
  let leftShoulderRoll = 0.06;
  let rightShoulderRoll = -0.06;
  let leftWristBasePitch = -0.08;
  let rightWristBasePitch = -0.08;

  if (preset.prop === 'cane') {
    rightArmBasePitch = -0.44;
    rightElbowBasePitch = -0.28;
    attachWeaponOrProp(rightArm.hand, 'cane', woodMat, steelMat, trimMat, undefined, s);
  } else if (preset.prop === 'staff' || preset.prop === 'scepter' || preset.prop === 'halberd') {
    rightArmBasePitch = -0.32;
    rightElbowBasePitch = -0.48;
    attachWeaponOrProp(rightArm.hand, preset.prop, woodMat, steelMat, trimMat, undefined, s);
  } else if (preset.prop === 'shield') {
    leftArmBasePitch = -0.35;
    leftElbowBasePitch = -0.58;
    addPart(leftArm.elbow, SHARED_GEOS.box, secondaryMat, [-0.07 * s, -0.14 * s, 0.14 * s], [0.34 * s, 0.54 * s, 0.05 * s]);
    addPart(leftArm.elbow, SHARED_GEOS.box, primaryMat, [-0.07 * s, -0.14 * s, 0.172 * s], [0.065 * s, 0.40 * s, 0.02 * s]);
    addPart(leftArm.elbow, SHARED_GEOS.box, primaryMat, [-0.07 * s, -0.08 * s, 0.172 * s], [0.22 * s, 0.065 * s, 0.02 * s]);
    rightArmBasePitch = -0.22;
    rightElbowBasePitch = -0.42;
    attachWeaponOrProp(rightArm.hand, 'spear', woodMat, steelMat, trimMat, undefined, s * 0.92);
  } else if (preset.prop === 'tray' || preset.prop === 'tankard' || preset.prop === 'ledger') {
    leftArmBasePitch = -0.28;
    leftElbowBasePitch = -0.95;
    attachWeaponOrProp(leftArm.hand, preset.prop, woodMat, steelMat, trimMat, undefined, s);
  } else if (preset.prop === 'lute') {
    rightArmBasePitch = -0.38;
    rightElbowBasePitch = -0.92;
    leftArmBasePitch = -0.48;
    leftElbowBasePitch = -0.82;
    attachWeaponOrProp(rightArm.hand, 'lute', woodMat, steelMat, trimMat, undefined, s);
  } else if (preset.prop === 'satchel') {
    attachWeaponOrProp(leftArm.hand, 'satchel', woodMat, steelMat, trimMat, undefined, s);
  } else if (preset.garb === 'shawlDress' || (isFemale && preset.prop === 'none')) {
    // Graceful poised hands near front waist
    leftArmBasePitch = -0.22;
    leftElbowBasePitch = -0.52;
    leftShoulderRoll = 0.15;
    rightArmBasePitch = -0.22;
    rightElbowBasePitch = -0.52;
    rightShoulderRoll = -0.15;
    leftWristBasePitch = -0.16;
    rightWristBasePitch = -0.16;
  }

  rightArm.shoulder.rotation.set(rightArmBasePitch, 0, rightShoulderRoll);
  rightArm.elbow.rotation.x = rightElbowBasePitch;
  rightArm.wrist.rotation.x = rightWristBasePitch;
  leftArm.shoulder.rotation.set(leftArmBasePitch, 0, leftShoulderRoll);
  leftArm.elbow.rotation.x = leftElbowBasePitch;
  leftArm.wrist.rotation.x = leftWristBasePitch;

  // --- SLENDER NECK & PETITE SAILOR MOON / PSX FACELESS ANIME HEAD (~1:7.3 RATIO — ZERO eyes/mouth!) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.546 * s, 0.008 * s);
  torsoPivot.add(headPivot);

  const hs = (isFemale ? 0.92 : 0.95) * s;

  // Graceful slender neck + delicate throat choker
  addPart(headPivot, SHARED_GEOS.neck, skinMat, [0, 0.045 * s, 0], [isFemale ? 0.84 * s : 0.92 * s, 1.12 * s, isFemale ? 0.84 * s : 0.92 * s]);
  if (isFemale || hasElfEars) {
    addPart(headPivot, SHARED_GEOS.torus, trimMat, [0, 0.024 * s, 0], [0.095 * s, 0.095 * s, 0.10 * s], [Math.PI / 2, 0, 0]);
  }

  // Smooth sculpted anime V-chin faceless head (ZERO eyes, brows, nose dots, or mouth!)
  const headScaleX = isFemale ? 0.98 : 1.02;
  const headScaleY = isFemale ? 1.03 : 1.01;
  addPart(headPivot, SHARED_GEOS.facelessHead, skinMat, [0, 0.205 * s, 0.01 * s], [hs * headScaleX, hs * headScaleY, hs * 1.03]);

  // Selective rare Pointed Elf Ears OR clean subtle human ears
  if (hasElfEars) {
    const earScale = (isFemale ? 0.98 : 0.92) * hs;
    addPart(headPivot, SHARED_GEOS.elfEar, skinMat, [-0.092 * hs, 0.202 * s, 0.002 * s], [-earScale, earScale, earScale], [0.05, 0.18, -0.06]);
    addPart(headPivot, SHARED_GEOS.elfEar, skinMat, [0.092 * hs, 0.202 * s, 0.002 * s], [earScale, earScale, earScale], [0.05, -0.18, 0.06]);
    if (isFemale) {
      const jewelMat = mats.make('gold', '#4ea8de', { emissive: '#2d7fb8', emissiveIntensity: 0.25 });
      addPart(headPivot, SHARED_GEOS.octa, jewelMat, [-0.106 * hs, 0.160 * s, 0.008 * s], [0.016 * s, 0.034 * s, 0.016 * s]);
      addPart(headPivot, SHARED_GEOS.octa, jewelMat, [0.106 * hs, 0.160 * s, 0.008 * s], [0.016 * s, 0.034 * s, 0.016 * s]);
    }
  } else {
    addPart(headPivot, SHARED_GEOS.sphere, skinMat, [-0.098 * hs, 0.202 * s, 0.004 * s], [0.021 * s, 0.046 * s, 0.030 * s]);
    addPart(headPivot, SHARED_GEOS.sphere, skinMat, [0.098 * hs, 0.202 * s, 0.004 * s], [0.021 * s, 0.046 * s, 0.030 * s]);
  }

  if (preset.beard) {
    addPart(headPivot, SHARED_GEOS.cone, hairMat, [0, 0.055 * s, 0.082 * s], [0.12 * s, 0.20 * s, 0.075 * s], [Math.PI, 0, 0]);
  }

  // Full back-of-head hair / bonnet / helmet coif coverage for all non-hood townsfolk
  if (preset.headgear !== 'hood') {
    addPart(headPivot, SHARED_GEOS.headBackCap, backHeadMat, [0, 0.205 * s, 0.006 * s], [hs * 1.01, hs * 1.03, hs * 1.06]);
  }

  // Subtle gold brow circlet on elf-eared / noble bare-headed NPCs
  if (hasElfEars && (preset.headgear === 'hairShort' || preset.headgear === 'hairLong' || preset.headgear === 'hairBun')) {
    addPart(headPivot, SHARED_GEOS.torus, trimMat, [0, 0.205 * s + 0.078 * hs, 0.013 * s], [0.215 * hs, 0.22 * hs, 0.095 * s], [Math.PI / 2 + 0.08, 0, 0]);
  }

  // Distinct 3D Headgear & Layered Anime Hairstyles (ZERO crown bald spots!)
  if (preset.headgear === 'hood') {
    addPart(headPivot, SHARED_GEOS.hoodCowl, hairMat, [0, 0.215 * s, -0.015 * s], [hs * 1.06, hs * 1.06, hs * 1.08]);
    addPart(headPivot, SHARED_GEOS.cone, hairMat, [0, 0.365 * s, -0.105 * s], [0.15 * s, 0.23 * s, 0.17 * s], [-0.55, 0, 0]);
  } else if (preset.headgear === 'mitre') {
    addPart(headPivot, SHARED_GEOS.sphere, backHeadMat, [0, 0.32 * s, -0.01 * s], [0.255 * s, 0.22 * s, 0.265 * s]);
    addPart(headPivot, SHARED_GEOS.mitre, trimMat, [0, 0.328 * s, 0], [hs * 1.05, hs * 1.05, hs * 0.94]);
    addPart(headPivot, SHARED_GEOS.box, primaryMat, [0, 0.48 * s, 0.09 * s], [0.034 * s, 0.19 * s, 0.02 * s]);
    addPart(headPivot, SHARED_GEOS.box, primaryMat, [0, 0.51 * s, 0.09 * s], [0.115 * s, 0.032 * s, 0.02 * s]);
  } else if (preset.headgear === 'helm') {
    addPart(headPivot, SHARED_GEOS.sphere, steelMat, [0, 0.30 * s, 0], [0.275 * s, 0.255 * s, 0.285 * s]);
    addPart(headPivot, SHARED_GEOS.box, steelMat, [0, 0.235 * s, 0.124 * s], [0.030 * s, 0.12 * s, 0.028 * s]);
    addPart(headPivot, SHARED_GEOS.box, steelMat, [-0.106 * s, 0.188 * s, 0.02 * s], [0.028 * s, 0.138 * s, 0.132 * s]);
    addPart(headPivot, SHARED_GEOS.box, steelMat, [0.106 * s, 0.188 * s, 0.02 * s], [0.028 * s, 0.138 * s, 0.132 * s]);
  } else if (preset.headgear === 'crown') {
    addPart(headPivot, SHARED_GEOS.sphere, hairMat, [0, 0.32 * s, -0.012 * s], [0.265 * s, 0.225 * s, 0.275 * s]);
    addPart(headPivot, SHARED_GEOS.hairBangs, hairMat, [0, 0.205 * s + 0.10 * hs, 0.013 * s], [0.98 * hs, 0.96 * hs, 0.98 * hs], [-0.10, 0, 0]);
    addPart(headPivot, SHARED_GEOS.cyl, trimMat, [0, 0.375 * s, 0.01 * s], [0.225 * s, 0.085 * s, 0.225 * s]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      addPart(headPivot, SHARED_GEOS.cone, trimMat, [Math.cos(a) * 0.095 * s, 0.455 * s, Math.sin(a) * 0.095 * s + 0.01 * s], [0.042 * s, 0.10 * s, 0.042 * s]);
    }
  } else if (preset.headgear === 'jester') {
    addPart(headPivot, SHARED_GEOS.sphere, primaryMat, [0, 0.32 * s, 0], [0.265 * s, 0.22 * s, 0.265 * s]);
    addPart(headPivot, SHARED_GEOS.cone, primaryMat, [-0.145 * s, 0.395 * s, 0], [0.10 * s, 0.28 * s, 0.10 * s], [0, 0, 0.92]);
    addPart(headPivot, SHARED_GEOS.cone, secondaryMat, [0.145 * s, 0.395 * s, 0], [0.10 * s, 0.28 * s, 0.10 * s], [0, 0, -0.92]);
    addPart(headPivot, SHARED_GEOS.sphere, trimMat, [-0.26 * s, 0.325 * s, 0], [0.054 * s, 0.054 * s, 0.054 * s]);
    addPart(headPivot, SHARED_GEOS.sphere, trimMat, [0.26 * s, 0.325 * s, 0], [0.054 * s, 0.054 * s, 0.054 * s]);
  } else if (preset.headgear === 'cap' || preset.headgear === 'beret' || preset.headgear === 'featherCap') {
    const tilt = preset.headgear === 'beret' ? 0.18 : 0;
    addPart(headPivot, SHARED_GEOS.sphere, backHeadMat, [0, 0.315 * s, -0.01 * s], [0.26 * s, 0.21 * s, 0.265 * s]);
    addPart(headPivot, SHARED_GEOS.sphere, hairMat, [0, 0.352 * s, 0.005 * s], [0.275 * s, 0.165 * s, 0.28 * s], [0, 0, tilt]);
    if (preset.headgear === 'featherCap') {
      addPart(headPivot, SHARED_GEOS.cone, secondaryMat, [-0.09 * s, 0.455 * s, 0], [0.04 * s, 0.22 * s, 0.022 * s], [0, 0, 0.38]);
    }
  } else if (preset.headgear === 'bonnet') {
    addPart(headPivot, SHARED_GEOS.sphere, trimMat, [0, 0.322 * s, -0.012 * s], [0.295 * s, 0.255 * s, 0.30 * s]);
    addPart(headPivot, SHARED_GEOS.hairBangs, trimMat, [0, 0.205 * s + 0.115 * hs, 0.013 * s], [1.04 * hs, 0.92 * hs, 1.04 * hs], [-0.16, 0, 0]);
  } else if (preset.headgear === 'hat') {
    addPart(headPivot, SHARED_GEOS.sphere, backHeadMat, [0, 0.315 * s, -0.01 * s], [0.26 * s, 0.21 * s, 0.265 * s]);
    addPart(headPivot, SHARED_GEOS.cyl, hairMat, [0, 0.358 * s, 0.01 * s], [0.40 * s, 0.032 * s, 0.40 * s]);
    addPart(headPivot, SHARED_GEOS.cyl, hairMat, [0, 0.43 * s, 0.01 * s], [0.22 * s, 0.14 * s, 0.22 * s]);
  } else if (preset.headgear === 'hairLong') {
    // Layered Sailor Moon anime crown + sharply parted brow bangs + cheek-framing locks + flowing tapered back tresses!
    addPart(headPivot, SHARED_GEOS.sphere, hairMat, [0, 0.205 * s + 0.116 * hs, -0.01 * s], [0.285 * hs, 0.24 * hs, 0.295 * hs]);
    addPart(headPivot, SHARED_GEOS.hairBangs, hairMat, [0, 0.205 * s + 0.102 * hs, 0.013 * s], [1.0 * hs, 1.02 * hs, 1.02 * hs], [-0.10, 0, 0]);
    for (let k = -2; k <= 2; k++) {
      addPart(headPivot, SHARED_GEOS.hairLock, hairMat, [k * 0.041 * hs, 0.075 * s, (-0.106 + Math.abs(k) * 0.013) * hs], [1.02 * hs, 1.24 * hs, 1.02 * hs], [0.07, 0, k * 0.045]);
    }
    addPart(headPivot, SHARED_GEOS.hairLock, hairMat, [-0.100 * hs, 0.142 * s, 0.034 * s], [0.80 * hs, 0.86 * hs, 0.92 * hs], [-0.06, 0, 0.10]);
    addPart(headPivot, SHARED_GEOS.hairLock, hairMat, [0.100 * hs, 0.142 * s, 0.034 * s], [0.80 * hs, 0.86 * hs, 0.92 * hs], [-0.06, 0, -0.10]);
  } else if (preset.headgear === 'hairBun') {
    addPart(headPivot, SHARED_GEOS.sphere, hairMat, [0, 0.205 * s + 0.116 * hs, -0.01 * s], [0.28 * hs, 0.235 * hs, 0.285 * hs]);
    addPart(headPivot, SHARED_GEOS.hairBangs, hairMat, [0, 0.205 * s + 0.104 * hs, 0.013 * s], [0.98 * hs, 0.98 * hs, 1.0 * hs], [-0.10, 0, 0]);
    addPart(headPivot, SHARED_GEOS.hairLock, hairMat, [-0.098 * hs, 0.188 * s, 0.032 * s], [0.74 * hs, 0.58 * hs, 0.86 * hs], [-0.05, 0, 0.08]);
    addPart(headPivot, SHARED_GEOS.hairLock, hairMat, [0.098 * hs, 0.188 * s, 0.032 * s], [0.74 * hs, 0.58 * hs, 0.86 * hs], [-0.05, 0, -0.08]);
    if (isFemale && idHash % 2 === 0) {
      // Charming Sailor Moon twin buns + sweeping twin-tails on half of female bun hairstyles!
      for (const side of [-1, 1] as const) {
        addPart(headPivot, SHARED_GEOS.sphere, hairMat, [side * 0.115 * hs, 0.205 * s + 0.155 * hs, -0.052 * hs], [0.12 * hs, 0.115 * hs, 0.12 * hs]);
        addPart(headPivot, SHARED_GEOS.torus, trimMat, [side * 0.110 * hs, 0.205 * s + 0.135 * hs, -0.052 * hs], [0.09 * hs, 0.09 * hs, 0.09 * hs], [0.35, 0, side * 0.4]);
        addPart(headPivot, SHARED_GEOS.hairLock, hairMat, [side * 0.132 * hs, 0.06 * s, -0.092 * hs], [0.95 * hs, 1.32 * hs, 0.95 * hs], [0.14, 0, side * 0.16]);
      }
    } else {
      addPart(headPivot, SHARED_GEOS.sphere, hairMat, [0, 0.375 * s, -0.098 * s], [0.148 * s, 0.138 * s, 0.148 * s]);
      addPart(headPivot, SHARED_GEOS.torus, trimMat, [0, 0.365 * s, -0.086 * s], [0.118 * s, 0.118 * s, 0.118 * s], [0.4, 0, 0]);
    }
  } else if (preset.headgear === 'hairShort') {
    // Sleek anime parted bob framing the jawline
    addPart(headPivot, SHARED_GEOS.sphere, hairMat, [0, 0.205 * s + 0.116 * hs, -0.01 * s], [0.282 * hs, 0.235 * hs, 0.29 * hs]);
    addPart(headPivot, SHARED_GEOS.hairBangs, hairMat, [0, 0.205 * s + 0.102 * hs, 0.013 * s], [0.99 * hs, 1.02 * hs, 1.01 * hs], [-0.10, 0, 0]);
    addPart(headPivot, SHARED_GEOS.hairLock, hairMat, [-0.098 * hs, 0.202 * s, 0.028 * s], [0.72 * hs, 0.48 * hs, 0.88 * hs], [-0.04, 0, 0.09]);
    addPart(headPivot, SHARED_GEOS.hairLock, hairMat, [0.098 * hs, 0.202 * s, 0.028 * s], [0.72 * hs, 0.48 * hs, 0.88 * hs], [-0.04, 0, -0.09]);
  }

  const animate = (nowSec: number, state: PsxActorAnimState) => {
    const t = nowSec * 5.6 + state.phase;
    const moving = state.mode === 'move';
    const swing = moving ? Math.sin(t) : 0;
    const breath = Math.sin(nowSec * 2.1 + state.phase);

    // True limber multi-joint leg stride: hip swings, knee bends naturally on lift, ankle flexes!
    leftLeg.hip.rotation.x = swing * 0.46;
    rightLeg.hip.rotation.x = -swing * 0.46;
    leftLeg.knee.rotation.x = moving ? Math.max(0, -swing) * 0.56 + 0.08 : 0.05;
    rightLeg.knee.rotation.x = moving ? Math.max(0, swing) * 0.56 + 0.08 : 0.05;
    leftLeg.ankle.rotation.x = -leftLeg.knee.rotation.x * 0.35;
    rightLeg.ankle.rotation.x = -rightLeg.knee.rotation.x * 0.35;

    if (skirtMesh) {
      skirtMesh.rotation.x = moving ? Math.sin(t * 2) * 0.035 : 0;
    }
    if (frontTabardMesh) {
      frontTabardMesh.rotation.x = moving ? -Math.abs(swing) * 0.14 - 0.04 : Math.sin(nowSec * 1.7 + state.phase) * 0.025;
    }

    // Limber counter-swinging shoulders, bending elbows & graceful wrist sway!
    const leftSwingScale = preset.prop === 'tray' || preset.prop === 'shield' || preset.prop === 'lute' ? 0.08 : 0.36;
    const rightSwingScale = preset.prop === 'cane' || preset.prop === 'staff' || preset.prop === 'halberd' || preset.prop === 'lute' ? 0.1 : 0.36;
    leftArm.shoulder.rotation.x = leftArmBasePitch - swing * leftSwingScale;
    rightArm.shoulder.rotation.x = rightArmBasePitch + swing * rightSwingScale;
    leftArm.elbow.rotation.x = leftElbowBasePitch - (moving ? Math.max(0, swing) * 0.28 : breath * 0.03);
    rightArm.elbow.rotation.x = rightElbowBasePitch - (moving ? Math.max(0, -swing) * 0.28 : -breath * 0.03);
    leftArm.wrist.rotation.x = leftWristBasePitch + (moving ? -swing * 0.14 : breath * 0.04);
    rightArm.wrist.rotation.x = rightWristBasePitch + (moving ? swing * 0.14 : -breath * 0.04);

    // Graceful waist/torso bob, subtle hip counter-twist & lively head poise
    torsoPivot.position.y = hipY + (moving ? Math.abs(Math.sin(t)) * 0.036 * s : breath * 0.011 * s);
    torsoPivot.rotation.y = moving ? Math.sin(t) * 0.068 : Math.sin(nowSec * 0.7 + state.phase) * 0.025;
    torsoPivot.rotation.z = moving ? Math.sin(t) * 0.025 : breath * 0.012;
    headPivot.rotation.y = Math.sin(nowSec * 0.9 + state.phase * 1.7) * 0.10;
    headPivot.rotation.x = Math.sin(nowSec * 1.4 + state.phase) * 0.035;
  };

  return {
    group,
    animate,
    setTint: mats.setTint,
    setEmissiveBoost: mats.setEmissiveBoost,
    dispose: () => {
      disposed = true;
      mats.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 2. TRUE ARTICULATED PSX QUADRUPED RIG (ALL 6 Cats & Dogs)
// Multi-ring sculpted torso, separate neck/head/muzzle/pointed ears,
// 4 separate trotting legs, multi-segment curved tail + sprite-extracted fur!
// ---------------------------------------------------------------------------

export function buildPsxAnimalRig(preset: AnimalVisualPreset): PsxActorRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const isCat = preset.species === 'cat';
  const L = preset.length;
  const H = preset.height;
  const mats = createRigMaterials(true);

  const coatMat = mats.make('fur', preset.coat);
  const bellyMat = mats.make('fur', preset.belly);
  const accentMat = mats.make('fur', preset.accent);
  const earMat = mats.make('skin', preset.earInner);
  let disposed = false;

  requestSpriteSwatches(preset.spriteUrl, (swatches) => {
    if (disposed) return;
    mats.bindSpriteTexture(coatMat, swatches.primarySwatch);
    mats.bindSpriteTexture(accentMat, swatches.secondarySwatch);
  });

  const torsoY = H * 0.62;
  body.position.y = torsoY;

  // Sculpted barrel ribcage + tucked waist + haunch
  addPart(body, SHARED_GEOS.sphere, coatMat, [0, 0.02 * H, L * 0.2], [L * 0.34, H * 0.44, L * 0.48]);
  addPart(body, SHARED_GEOS.cyl, coatMat, [0, 0.01 * H, 0], [L * 0.28, L * 0.46, H * 0.38], [Math.PI / 2, 0, 0]);
  addPart(body, SHARED_GEOS.sphere, coatMat, [0, 0.04 * H, -L * 0.24], [L * 0.32, H * 0.42, L * 0.44]);
  addPart(body, SHARED_GEOS.sphere, bellyMat, [0, -0.06 * H, L * 0.14], [L * 0.24, H * 0.26, L * 0.42]);

  // Separate neck + angular head + snout + twin pointed triangular ears
  const headPivot = new THREE.Group();
  headPivot.position.set(0, H * 0.16, L * 0.4);
  body.add(headPivot);

  addPart(headPivot, SHARED_GEOS.cyl, coatMat, [0, 0.05 * H, 0.04 * L], [L * 0.16, H * 0.34, L * 0.16], [0.48, 0, 0]);
  addPart(headPivot, SHARED_GEOS.sphere, coatMat, [0, 0.18 * H, 0.12 * L], [L * 0.26, H * 0.34, L * 0.28]);
  // Snout (shorter for cats, elongated muzzle for dogs)
  addPart(
    headPivot,
    SHARED_GEOS.taperCyl,
    isCat ? bellyMat : coatMat,
    [0, 0.13 * H, (isCat ? 0.22 : 0.27) * L],
    [L * 0.12, (isCat ? 0.1 : 0.2) * L, H * 0.16],
    [Math.PI / 2, 0, 0],
  );
  addPart(headPivot, SHARED_GEOS.sphere, accentMat, [0, 0.14 * H, (isCat ? 0.27 : 0.36) * L], [0.05 * L, 0.045 * H, 0.045 * L]);

  // Pointed triangular 3D ears
  const earX = 0.095 * L;
  const earY = 0.34 * H;
  addPart(headPivot, SHARED_GEOS.cone, coatMat, [-earX, earY, 0.09 * L], [0.09 * L, 0.2 * H, 0.07 * L], [0, 0, 0.16]);
  addPart(headPivot, SHARED_GEOS.cone, coatMat, [earX, earY, 0.09 * L], [0.09 * L, 0.2 * H, 0.07 * L], [0, 0, -0.16]);
  addPart(headPivot, SHARED_GEOS.cone, earMat, [-earX, earY - 0.01 * H, 0.11 * L], [0.05 * L, 0.12 * H, 0.03 * L], [0, 0, 0.16]);
  addPart(headPivot, SHARED_GEOS.cone, earMat, [earX, earY - 0.01 * H, 0.11 * L], [0.05 * L, 0.12 * H, 0.03 * L], [0, 0, -0.16]);

  // 4 Separate Articulated Legs (upper + shin + paw)
  const legLen = torsoY;
  const makeQuadLeg = (x: number, z: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(x, -0.02 * H, z);
    addPart(leg, SHARED_GEOS.cyl, coatMat, [0, -legLen * 0.28, 0], [L * 0.11, legLen * 0.56, L * 0.11]);
    addPart(leg, SHARED_GEOS.cyl, coatMat, [0, -legLen * 0.72, 0], [L * 0.085, legLen * 0.48, L * 0.085]);
    addPart(leg, SHARED_GEOS.box, bellyMat, [0, -legLen * 0.94, 0.03 * L], [L * 0.095, legLen * 0.12, L * 0.14]);
    body.add(leg);
    return leg;
  };

  const legX = L * 0.13;
  const fl = makeQuadLeg(-legX, L * 0.27);
  const fr = makeQuadLeg(legX, L * 0.27);
  const bl = makeQuadLeg(-legX, -L * 0.26);
  const br = makeQuadLeg(legX, -L * 0.26);

  // Multi-segment curved 3D tail (high curled S-hook for cats matching cat_tabby.png!)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.08 * H, -L * 0.42);
  body.add(tailPivot);
  if (isCat) {
    addPart(tailPivot, SHARED_GEOS.cyl, coatMat, [0, 0.18 * H, -0.08 * L], [0.055 * L, 0.44 * H, 0.055 * L], [-0.32, 0, 0]);
    addPart(tailPivot, SHARED_GEOS.cyl, coatMat, [0, 0.44 * H, -0.11 * L], [0.048 * L, 0.34 * H, 0.048 * L], [0.22, 0, 0]);
    addPart(tailPivot, SHARED_GEOS.sphere, accentMat, [0, 0.58 * H, -0.04 * L], [0.055 * L, 0.055 * L, 0.08 * L]);
  } else {
    addPart(tailPivot, SHARED_GEOS.cone, coatMat, [0, 0.18 * H, -0.11 * L], [0.085 * L, 0.42 * H, 0.085 * L], [-0.52, 0, 0]);
  }

  const animate = (nowSec: number, state: PsxActorAnimState) => {
    const moving = state.mode === 'move';
    const trot = moving ? Math.sin(nowSec * 10.5 + state.phase) : 0;
    fl.rotation.x = trot * 0.54;
    br.rotation.x = trot * 0.54;
    fr.rotation.x = -trot * 0.54;
    bl.rotation.x = -trot * 0.54;
    body.position.y = torsoY + (moving ? Math.abs(trot) * 0.045 * H : Math.sin(nowSec * 2.4 + state.phase) * 0.01 * H);
    tailPivot.rotation.z = Math.sin(nowSec * (moving ? 8.2 : 3.6) + state.phase) * (isCat ? 0.28 : 0.42);
    headPivot.rotation.y = Math.sin(nowSec * 1.6 + state.phase) * 0.16;
  };

  return {
    group,
    animate,
    setTint: mats.setTint,
    setEmissiveBoost: mats.setEmissiveBoost,
    dispose: () => {
      disposed = true;
      mats.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 3. TRUE ARTICULATED HIGHER-POLYGON PSX MONSTER RIGS (ALL 66 Archetypes!)
// Dedicated multi-part anatomical builders for Dragons, Hydras, Armored
// Knights, Robed Casters, Skeletons/Liches, Winged Demons/Seraphs, Giants,
// Bell Colossus, Centaurs, Serpents, Arachnids, Winged Insects, Floating Eyes,
// Orbs, Slimes, and Abominations — all wearing sprite-extracted PSX textures!
// ---------------------------------------------------------------------------

function buildBatOrFeatherWing(
  side: -1 | 1,
  wingType: 'bat' | 'feather' | 'insect',
  boneMat: THREE.Material,
  memMat: THREE.Material,
  s: number,
): THREE.Group {
  const wing = new THREE.Group();
  if (wingType === 'bat') {
    // True sculpted scalloped triangular bat-wing membrane + arched wing arm + 4 radiating bone spars!
    addPart(wing, side === -1 ? SHARED_GEOS.batWingLeft : SHARED_GEOS.batWingRight, memMat, [0, 0, 0], [s, s, s]);
    // Leading bone arm (shoulder -> elbow -> wrist + thumb claw)
    addPart(wing, SHARED_GEOS.cyl, boneMat, [side * 0.14 * s, 0.15 * s, -0.025 * s], [0.05 * s, 0.38 * s, 0.05 * s], [0.12, 0, -side * 0.86]);
    addPart(wing, SHARED_GEOS.cyl, boneMat, [side * 0.42 * s, 0.42 * s, -0.075 * s], [0.044 * s, 0.46 * s, 0.044 * s], [0.1, 0, -side * 0.72]);
    addPart(wing, SHARED_GEOS.cone, boneMat, [side * 0.56 * s, 0.67 * s, -0.09 * s], [0.045 * s, 0.16 * s, 0.045 * s], [0, 0, -side * 0.15]);
    // 3 radiating finger spars across the scalloped membrane
    addPart(wing, SHARED_GEOS.cyl, boneMat, [side * 0.90 * s, 0.72 * s, -0.16 * s], [0.032 * s, 0.74 * s, 0.032 * s], [0.16, 0, -side * 1.18]);
    addPart(wing, SHARED_GEOS.cyl, boneMat, [side * 0.84 * s, 0.44 * s, -0.14 * s], [0.028 * s, 0.64 * s, 0.028 * s], [0.14, 0, -side * 2.02]);
    addPart(wing, SHARED_GEOS.cyl, boneMat, [side * 0.68 * s, 0.24 * s, -0.105 * s], [0.026 * s, 0.72 * s, 0.026 * s], [0.08, 0, -side * 2.78]);
  } else if (wingType === 'feather') {
    const fGeo = side < 0 ? SHARED_GEOS.featherWingL : SHARED_GEOS.featherWingR;
    addPart(wing, fGeo, memMat, [0, 0.02 * s, -0.04 * s], [s * 0.96, s * 0.96, s], [0.14, side * 0.18, -side * 0.08]);
    // Leading bone spar along wing shoulder
    addPart(wing, SHARED_GEOS.cyl, boneMat, [side * 0.28 * s, 0.2 * s, -0.03 * s], [0.046 * s, 0.56 * s, 0.046 * s], [0.1, 0, -side * 1.05]);
  } else {
    // Contoured tapered insect wings (forewing + pleated hindwing + chitin leading vein)
    const foreGeo = side < 0 ? SHARED_GEOS.locustForeWingL : SHARED_GEOS.locustForeWingR;
    const hindGeo = side < 0 ? SHARED_GEOS.locustHindWingL : SHARED_GEOS.locustHindWingR;
    addPart(wing, foreGeo, memMat, [0, 0.05 * s, 0.02 * s], [s * 0.92, s * 0.92, s], [0.16, side * 0.22, -side * 0.06]);
    addPart(wing, hindGeo, memMat, [0, -0.02 * s, -0.06 * s], [s * 0.84, s * 0.84, s], [0.24, side * 0.12, side * 0.08]);
    addPart(wing, SHARED_GEOS.cyl, boneMat, [side * 0.34 * s, 0.16 * s, 0.03 * s], [0.024 * s, 0.68 * s, 0.024 * s], [0.14, 0, -side * 1.24]);
  }
  return wing;
}

const FULL_HIDE_MONSTERS = new Set<string>([
  'gnoll',
  'crimsonImp',
  'goblin',
  'hobgoblin',
  'kobold',
  'orc',
  'orcWarrior',
  'orcPriest',
  'orcWarlord',
  'ogre',
  'twoHeadedOgre',
  'troll',
  'deepTroll',
  'brimstoneFiend',
  'iceFiend',
  'gigaDread',
  'gargoyle',
  'spriggan',
  'swampHag',
  'plagueColossus',
  'stoneGiant',
  'fireGiant',
  'frostGiant',
  'centaur',
  'minotaur',
  'naga',
  'rat',
  'hound',
  'yak',
  'deathYak',
]);

export function buildPsxMonsterRig(archetype: EnemyArchetype, targetHeight = 2.0): PsxActorRig {
  const preset = resolveMonsterPreset(archetype);
  const group = new THREE.Group();
  const root = new THREE.Group();
  group.add(root);

  const H = Math.max(1.05, Math.min(3.55, targetHeight));
  const s = H / 2.0;
  const mats = createRigMaterials(true);

  const primaryMat = mats.make(preset.pattern, preset.primary, { doubleSide: preset.headgear === 'hood' });
  const torsoWrapMat = mats.make(preset.pattern, preset.primary);
  const secondaryMat = mats.make(preset.pattern === 'scales' ? 'scales' : 'cloth', preset.secondary);
  const trimMat = mats.make(preset.pattern === 'armor' || preset.pattern === 'gold' ? 'gold' : 'armor', preset.trim);
  // Match monster face skin texture pattern to organic hide/fur/scales/bone/stone so faces never clash with bodies!
  const skinPattern: PsxTexturePattern =
    preset.pattern === 'bone'
      ? 'bone'
      : preset.pattern === 'fur' || preset.pattern === 'scales' || preset.pattern === 'stone'
        ? preset.pattern
        : 'skin';
  const skinMat = mats.make(skinPattern, preset.skin);
  const woodMat = mats.make('wood', '#4c3220');
  const steelMat = mats.make('armor', '#9aa6b4');
  const glowMat = mats.make('flame', preset.glow, {
    emissive: preset.glow,
    emissiveIntensity: 0.9,
  });
  // Warm shaded leather tone for bat wings (never pitch-black silhouettes!)
  const batMemHex = (() => {
    const [r, g, b] = hexToRgb(preset.primary);
    const nr = clampByte(r * 0.56 + 24);
    const ng = clampByte(g * 0.48 + 16);
    const nb = clampByte(b * 0.52 + 18);
    return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
  })();
  const wingMemMat = mats.make(preset.wings === 'feather' ? 'cloth' : 'scales', preset.wings === 'bat' ? batMemHex : preset.secondary, {
    doubleSide: true,
  });

  let disposed = false;
  requestSpriteSwatches(preset.spriteUrl, (swatches) => {
    if (disposed) return;
    mats.bindSpriteTexture(torsoWrapMat, swatches.torsoWrap);
    mats.bindSpriteTexture(primaryMat, swatches.primarySwatch);
    if (preset.bodyPlan !== 'floatingEye' && preset.bodyPlan !== 'dragon' && preset.bodyPlan !== 'hydra') {
      mats.bindSpriteTexture(secondaryMat, swatches.secondarySwatch);
    }
    if (FULL_HIDE_MONSTERS.has(archetype)) {
      mats.bindSpriteTexture(skinMat, swatches.primarySwatch);
    }
  });

  // Animated part handles collected per creature plan
  let animHook: (nowSec: number, state: PsxActorAnimState) => void = () => {};

  // === PLAN A: COILED WINGED DRAGON (Continuous smooth S-coil TubeGeometry + sleek ventral belly scutes + scalloped bat wings!) ===
  if (preset.bodyPlan === 'dragon') {
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // Continuous smooth serpentine coiled body + sleek ventral belly strip (ZERO polka-dot balls!)
    addPart(bodyPivot, SHARED_GEOS.dragonCoilTube, primaryMat, [0, 0, 0], [s, s, s]);
    addPart(bodyPivot, SHARED_GEOS.dragonBellyTube, secondaryMat, [0, 0, 0], [s, s, s]);
    // Tail barb tip & dorsal spine ridge along the arched back
    addPart(bodyPivot, SHARED_GEOS.cone, trimMat, [-0.66 * s, 0.1 * s, -0.02 * s], [0.12 * s, 0.28 * s, 0.12 * s], [0, 0, 1.48]);
    for (let i = 3; i < DRAGON_SPINE_KNOTS.length; i++) {
      const [kx, ky, kz, kr] = DRAGON_SPINE_KNOTS[i];
      addPart(bodyPivot, SHARED_GEOS.cone, trimMat, [kx * s, (ky + kr * 0.65) * s, (kz - kr * 0.85) * s], [0.075 * s, 0.22 * s, 0.075 * s], [-0.85, 0, 0]);
    }

    // 2 Clawed Articulated Forelimbs tucked aggressively at chest
    const leftClaw = buildArticulatedArm(-1, [-0.26 * s, 1.06 * s, 0.16 * s], primaryMat, primaryMat, secondaryMat, s * 0.86, 1.08);
    const rightClaw = buildArticulatedArm(1, [0.26 * s, 1.06 * s, 0.16 * s], primaryMat, primaryMat, secondaryMat, s * 0.86, 1.08);
    leftClaw.shoulder.rotation.x = -0.66;
    leftClaw.shoulder.rotation.z = 0.2;
    leftClaw.elbow.rotation.x = -0.82;
    rightClaw.shoulder.rotation.x = -0.66;
    rightClaw.shoulder.rotation.z = -0.2;
    rightClaw.elbow.rotation.x = -0.82;
    bodyPivot.add(leftClaw.shoulder, rightClaw.shoulder);

    // Sculpted Horned Roaring Dragon Head + Cheek Frills + Hinged Lower Jaw
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.66 * s, 0.26 * s);
    bodyPivot.add(headPivot);
    addPart(headPivot, SHARED_GEOS.dragonSkull, primaryMat, [0, 0.07 * s, 0.16 * s], [1.26 * s, 1.24 * s, 1.48 * s]);
    // Brow crest ridges & nasal spine
    addPart(headPivot, SHARED_GEOS.cone, secondaryMat, [0, 0.14 * s, 0.32 * s], [0.045 * s, 0.14 * s, 0.08 * s], [-0.95, 0, 0]);
    // Cheek crest frills
    addPart(headPivot, SHARED_GEOS.cone, secondaryMat, [-0.17 * s, 0.04 * s, -0.04 * s], [0.08 * s, 0.24 * s, 0.06 * s], [-0.4, 0, 1.15]);
    addPart(headPivot, SHARED_GEOS.cone, secondaryMat, [0.17 * s, 0.04 * s, -0.04 * s], [0.08 * s, 0.24 * s, 0.06 * s], [-0.4, 0, -1.15]);
    // Hinged sculpted lower jaw + fangs
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.04 * s, 0.14 * s);
    headPivot.add(jaw);
    addPart(jaw, SHARED_GEOS.dragonJaw, secondaryMat, [0, -0.02 * s, 0.04 * s], [1.18 * s, 1.15 * s, 1.38 * s]);
    addPart(jaw, SHARED_GEOS.cone, secondaryMat, [-0.07 * s, 0.02 * s, 0.34 * s], [0.03 * s, 0.08 * s, 0.03 * s]);
    addPart(jaw, SHARED_GEOS.cone, secondaryMat, [0.07 * s, 0.02 * s, 0.34 * s], [0.03 * s, 0.08 * s, 0.03 * s]);
    // Twin long swept-back curved ivory horns (eyeless faceless dragon skull matching KF3 style!)
    addPart(headPivot, SHARED_GEOS.cone, secondaryMat, [-0.14 * s, 0.26 * s, -0.1 * s], [0.085 * s, 0.48 * s, 0.085 * s], [-0.78, 0, 0.28]);
    addPart(headPivot, SHARED_GEOS.cone, secondaryMat, [0.14 * s, 0.26 * s, -0.1 * s], [0.085 * s, 0.48 * s, 0.085 * s], [-0.78, 0, -0.28]);

    // 2 HUGE Articulated Scalloped 3D Bat Wings
    const leftWing = buildBatOrFeatherWing(-1, 'bat', primaryMat, wingMemMat, s * 1.18);
    const rightWing = buildBatOrFeatherWing(1, 'bat', primaryMat, wingMemMat, s * 1.18);
    leftWing.position.set(-0.2 * s, 1.16 * s, -0.08 * s);
    rightWing.position.set(0.2 * s, 1.16 * s, -0.08 * s);
    bodyPivot.add(leftWing, rightWing);

    animHook = (nowSec, state) => {
      const flapSpeed = state.mode === 'windup' || state.mode === 'move' ? 6.8 : 3.8;
      const flap = Math.sin(nowSec * flapSpeed + state.phase);
      leftWing.rotation.y = 0.28 + flap * 0.44;
      rightWing.rotation.y = -0.28 - flap * 0.44;
      leftWing.rotation.z = flap * 0.16;
      rightWing.rotation.z = -flap * 0.16;
      jaw.rotation.x = state.mode === 'windup' ? 0.55 : 0.18 + Math.abs(Math.sin(nowSec * 2.5 + state.phase)) * 0.16;
      headPivot.rotation.y = Math.sin(nowSec * 1.8 + state.phase) * 0.18;
      bodyPivot.position.y = Math.sin(nowSec * 2.6 + state.phase) * 0.08 * s;
    };
  }

  // === PLAN B: FIVE-HEADED HYDRA (Continuous coiled serpent TubeGeometry + ribbed chest + 5 separate necks/heads!) ===
  else if (preset.bodyPlan === 'hydra') {
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // Smooth coiled serpent base
    addPart(bodyPivot, SHARED_GEOS.hydraCoilTube, primaryMat, [0, 0, 0], [s, s, s]);
    // Broad crimson/green ribbed central chest
    addPart(bodyPivot, SHARED_GEOS.sculptedTorso, primaryMat, [0, 0.62 * s, 0], [2.4 * s, 1.85 * s, 1.9 * s], [0, Math.PI, 0]);
    addPart(bodyPivot, SHARED_GEOS.sculptedTorso, secondaryMat, [0, 0.62 * s, 0.16 * s], [1.75 * s, 1.7 * s, 1.05 * s], [0, Math.PI, 0]);

    // 5 Separate Articulated Multi-Segment Necks + Horned Fanged Dragon Heads!
    const headSpecs: Array<{ x: number; y: number; z: number; yaw: number; pitch: number; len: number }> = [
      { x: 0, y: 1.05, z: 0.08, yaw: 0, pitch: 0.08, len: 0.85 },
      { x: -0.32, y: 0.98, z: 0.12, yaw: 0.38, pitch: 0.16, len: 0.78 },
      { x: 0.32, y: 0.98, z: 0.12, yaw: -0.38, pitch: 0.16, len: 0.78 },
      { x: -0.52, y: 0.78, z: 0.2, yaw: 0.68, pitch: 0.28, len: 0.72 },
      { x: 0.52, y: 0.78, z: 0.2, yaw: -0.68, pitch: 0.28, len: 0.72 },
    ];
    const necks: THREE.Group[] = [];
    for (const hs of headSpecs) {
      const neck = new THREE.Group();
      neck.position.set(hs.x * s, hs.y * s, hs.z * s);
      neck.rotation.set(hs.pitch, hs.yaw, 0);
      bodyPivot.add(neck);
      // 3-segment ribbed neck
      addPart(neck, SHARED_GEOS.cyl, secondaryMat, [0, hs.len * 0.25 * s, 0.04 * s], [0.18 * s, hs.len * 0.52 * s, 0.18 * s], [0.18, 0, 0]);
      addPart(neck, SHARED_GEOS.cyl, primaryMat, [0, hs.len * 0.68 * s, 0.14 * s], [0.15 * s, hs.len * 0.48 * s, 0.15 * s], [0.32, 0, 0]);
      // Sculpted fanged horned dragon head at top of neck
      const hy = hs.len * 0.94 * s;
      const hz = 0.28 * s;
      addPart(neck, SHARED_GEOS.dragonSkull, primaryMat, [0, hy, hz], [1.05 * s, 1.05 * s, 1.08 * s]);
      addPart(neck, SHARED_GEOS.dragonJaw, trimMat, [0, hy - 0.07 * s, hz - 0.02 * s], [1.0 * s, 1.0 * s, 1.04 * s], [0.32, 0, 0]);
      // Twin horns (eyeless faceless hydra heads)
      addPart(neck, SHARED_GEOS.cone, trimMat, [-0.1 * s, hy + 0.15 * s, hz - 0.08 * s], [0.06 * s, 0.22 * s, 0.06 * s], [-0.5, 0, 0.25]);
      addPart(neck, SHARED_GEOS.cone, trimMat, [0.1 * s, hy + 0.15 * s, hz - 0.08 * s], [0.06 * s, 0.22 * s, 0.06 * s], [-0.5, 0, -0.25]);
      necks.push(neck);
    }

    animHook = (nowSec, state) => {
      const lunge = state.mode === 'windup' ? 0.42 : 0;
      for (let i = 0; i < necks.length; i++) {
        const hs = headSpecs[i];
        const w = nowSec * (3.1 + i * 0.35) + state.phase + i * 1.3;
        necks[i].rotation.x = hs.pitch + Math.sin(w) * 0.16 + lunge;
        necks[i].rotation.y = hs.yaw + Math.cos(w * 0.8) * 0.18;
      }
    };
  }

  // === PLAN C: CAST-BRONZE CATHEDRAL BELL COLOSSUS ===
  else if (preset.bodyPlan === 'colossusBell') {
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const leftLeg = buildArticulatedLeg([-0.26 * s, 0.72 * s, 0], skinMat, primaryMat, trimMat, s * 0.85, 1.5);
    const rightLeg = buildArticulatedLeg([0.26 * s, 0.72 * s, 0], skinMat, primaryMat, trimMat, s * 0.85, 1.5);
    bodyPivot.add(leftLeg.hip, rightLeg.hip);

    // Massive hollow fluted cast-bronze bell torso + swinging iron clapper!
    addPart(bodyPivot, SHARED_GEOS.bellBody, primaryMat, [0, 0.62 * s, 0], [1.15 * s, 1.05 * s, 1.15 * s]);
    addPart(bodyPivot, SHARED_GEOS.torus, trimMat, [0, 0.68 * s, 0], [0.92 * s, 0.92 * s, 0.4 * s], [Math.PI / 2, 0, 0]);
    const clapper = new THREE.Group();
    clapper.position.set(0, 1.25 * s, 0);
    bodyPivot.add(clapper);
    addPart(clapper, SHARED_GEOS.cyl, trimMat, [0, -0.35 * s, 0], [0.08 * s, 0.7 * s, 0.08 * s]);
    addPart(clapper, SHARED_GEOS.sphere, glowMat, [0, -0.68 * s, 0], [0.24 * s, 0.24 * s, 0.24 * s]);

    // Huge stone/bronze arms
    const leftArm = buildArticulatedArm(-1, [-0.46 * s, 1.48 * s, 0], secondaryMat, primaryMat, trimMat, s * 1.12, 1.45);
    const rightArm = buildArticulatedArm(1, [0.46 * s, 1.48 * s, 0], secondaryMat, primaryMat, trimMat, s * 1.12, 1.45);
    bodyPivot.add(leftArm.shoulder, rightArm.shoulder);

    animHook = (nowSec, state) => {
      const t = nowSec * 3.8 + state.phase;
      const move = state.mode === 'move' ? Math.sin(t) : 0;
      leftLeg.hip.rotation.x = move * 0.35;
      rightLeg.hip.rotation.x = -move * 0.35;
      leftLeg.knee.rotation.x = Math.max(0, -move) * 0.36;
      rightLeg.knee.rotation.x = Math.max(0, move) * 0.36;
      leftArm.shoulder.rotation.x = -move * 0.3 - (state.mode === 'windup' ? 0.9 : 0);
      rightArm.shoulder.rotation.x = move * 0.3 - (state.mode === 'windup' ? 0.9 : 0);
      clapper.rotation.z = Math.sin(nowSec * 4.5 + state.phase) * 0.35;
    };
  }

  // === PLAN D: CENTAUR & YAKTAUR (4-Legged Equine/Bovine Lower Body + Humanoid Archer Upper Body!) ===
  else if (preset.bodyPlan === 'centaur') {
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // Equine barrel torso + 4 separate articulated legs + tail
    const horseY = 0.88 * s;
    addPart(bodyPivot, SHARED_GEOS.cyl, primaryMat, [0, horseY, -0.18 * s], [0.5 * s, 1.12 * s, 0.56 * s], [Math.PI / 2, 0, 0]);
    addPart(bodyPivot, SHARED_GEOS.sphere, primaryMat, [0, horseY + 0.04 * s, -0.72 * s], [0.54 * s, 0.56 * s, 0.52 * s]);
    addPart(bodyPivot, SHARED_GEOS.sphere, primaryMat, [0, horseY + 0.06 * s, 0.34 * s], [0.54 * s, 0.56 * s, 0.52 * s]);

    const makeHorseLeg = (x: number, z: number) => {
      const leg = new THREE.Group();
      leg.position.set(x * s, horseY - 0.1 * s, z * s);
      addPart(leg, SHARED_GEOS.cyl, primaryMat, [0, -0.22 * s, 0], [0.13 * s, 0.44 * s, 0.13 * s]);
      addPart(leg, SHARED_GEOS.cyl, secondaryMat, [0, -0.56 * s, 0], [0.095 * s, 0.42 * s, 0.095 * s]);
      addPart(leg, SHARED_GEOS.box, trimMat, [0, -0.76 * s, 0.02 * s], [0.12 * s, 0.1 * s, 0.16 * s]);
      bodyPivot.add(leg);
      return leg;
    };
    const fl = makeHorseLeg(-0.2, 0.32);
    const fr = makeHorseLeg(0.2, 0.32);
    const bl = makeHorseLeg(-0.2, -0.66);
    const br = makeHorseLeg(0.2, -0.66);
    const tail = addPart(bodyPivot, SHARED_GEOS.cone, secondaryMat, [0, horseY - 0.12 * s, -0.96 * s], [0.16 * s, 0.58 * s, 0.16 * s], [0.4, 0, 0]);

    // Humanoid upper torso + head + separate arms drawing a 3D bow
    const upper = new THREE.Group();
    upper.position.set(0, horseY + 0.22 * s, 0.36 * s);
    bodyPivot.add(upper);
    addPart(upper, SHARED_GEOS.sculptedTorso, skinMat, [0, 0.26 * s, 0], [1.05 * s, 0.96 * s, 0.85 * s]);
    addPart(upper, SHARED_GEOS.facelessHead, skinMat, [0, 0.72 * s, 0.02 * s], [1.05 * s, 1.05 * s, 1.05 * s]);
    if (preset.headgear === 'horns') {
      addPart(upper, SHARED_GEOS.cone, trimMat, [-0.14 * s, 0.86 * s, 0], [0.08 * s, 0.28 * s, 0.08 * s], [0.2, 0, 0.75]);
      addPart(upper, SHARED_GEOS.cone, trimMat, [0.14 * s, 0.86 * s, 0], [0.08 * s, 0.28 * s, 0.08 * s], [0.2, 0, -0.75]);
    }
    const leftArm = buildArticulatedArm(-1, [-0.24 * s, 0.44 * s, 0], skinMat, skinMat, skinMat, s * 0.92, 1.05);
    const rightArm = buildArticulatedArm(1, [0.24 * s, 0.44 * s, 0], skinMat, skinMat, skinMat, s * 0.92, 1.05);
    leftArm.shoulder.rotation.x = -1.15;
    rightArm.shoulder.rotation.x = -0.85;
    rightArm.elbow.rotation.x = -0.7;
    attachWeaponOrProp(leftArm.hand, 'bow', woodMat, steelMat, trimMat, undefined, s);
    upper.add(leftArm.shoulder, rightArm.shoulder);

    animHook = (nowSec, state) => {
      const gallop = state.mode === 'move' ? Math.sin(nowSec * 9.0 + state.phase) : 0;
      fl.rotation.x = gallop * 0.55;
      fr.rotation.x = gallop * 0.45 + 0.15;
      bl.rotation.x = -gallop * 0.55;
      br.rotation.x = -gallop * 0.45;
      tail.rotation.z = Math.sin(nowSec * 4.5 + state.phase) * 0.22;
      upper.rotation.x = state.mode === 'windup' ? 0.18 : 0;
    };
  }

  // === PLAN E: COILING REARING SERPENTS (Continuous TubeGeometry coil + flared cobra/leviathan hood!) ===
  else if (preset.bodyPlan === 'serpent') {
    const body = new THREE.Group();
    root.add(body);
    addPart(body, SHARED_GEOS.serpentCoilTube, primaryMat, [0, 0, 0], [s, s, s]);
    const head = new THREE.Group();
    head.position.set(0, 1.7 * s, 0.16 * s);
    body.add(head);
    // Flared cobra/leviathan hood + sculpted eyeless fanged serpent head + dorsal crest
    addPart(head, SHARED_GEOS.sphere, secondaryMat, [0, -0.14 * s, -0.06 * s], [0.64 * s, 0.54 * s, 0.16 * s]);
    addPart(head, SHARED_GEOS.dragonSkull, primaryMat, [0, 0.04 * s, 0.14 * s], [1.14 * s, 0.96 * s, 1.24 * s]);
    addPart(head, SHARED_GEOS.dragonJaw, secondaryMat, [0, -0.05 * s, 0.06 * s], [1.02 * s, 0.92 * s, 1.15 * s], [0.22, 0, 0]);
    addPart(head, SHARED_GEOS.cone, secondaryMat, [-0.07 * s, -0.06 * s, 0.28 * s], [0.03 * s, 0.1 * s, 0.03 * s], [Math.PI, 0, 0]);
    addPart(head, SHARED_GEOS.cone, secondaryMat, [0.07 * s, -0.06 * s, 0.28 * s], [0.03 * s, 0.1 * s, 0.03 * s], [Math.PI, 0, 0]);
    addPart(head, SHARED_GEOS.cone, trimMat, [0, 0.16 * s, -0.04 * s], [0.07 * s, 0.22 * s, 0.12 * s], [-0.6, 0, 0]);

    animHook = (nowSec, state) => {
      const moving = state.mode === 'move';
      const sway = Math.sin(nowSec * (moving ? 7.6 : 4.2) + state.phase);
      body.rotation.y = sway * (moving ? 0.28 : 0.12);
      body.rotation.z = moving ? Math.cos(nowSec * 7.6 + state.phase) * 0.08 : 0;
      head.position.x = sway * (moving ? 0.24 : 0.16) * s;
      head.position.z = (0.16 + (state.mode === 'windup' ? 0.32 : 0)) * s;
    };
  }

  // === PLAN F: KING'S FIELD III GIANT ARACHNID / SCORPION (High Splayed Jagged Legs + Venomous Mandibles + Overhead Stinger!) ===
  else if (preset.bodyPlan === 'arachnid') {
    const body = new THREE.Group();
    body.position.y = 0.54 * s;
    root.add(body);
    // Ridged armored cephalothorax + swollen segmented abdomen
    addPart(body, SHARED_GEOS.sphere, primaryMat, [0, 0.06 * s, 0.22 * s], [0.54 * s, 0.38 * s, 0.68 * s]);
    addPart(body, SHARED_GEOS.sphere, secondaryMat, [0, 0.14 * s, -0.34 * s], [0.64 * s, 0.48 * s, 0.78 * s]);
    // Jagged chitin dorsal ridge spines
    for (let k = 0; k < 4; k++) {
      addPart(body, SHARED_GEOS.cone, trimMat, [0, (0.28 + (k % 2) * 0.04) * s, (0.26 - k * 0.24) * s], [0.09 * s, 0.22 * s, 0.09 * s], [-0.35, 0, 0]);
    }
    // Venomous vertical fangs / mandibles under face
    const fangMat = mats.make('bone', '#e4dcc8');
    addPart(body, SHARED_GEOS.cone, fangMat, [-0.1 * s, -0.1 * s, 0.56 * s], [0.065 * s, 0.28 * s, 0.065 * s], [Math.PI - 0.18, 0, 0.15]);
    addPart(body, SHARED_GEOS.cone, fangMat, [0.1 * s, -0.1 * s, 0.56 * s], [0.065 * s, 0.28 * s, 0.065 * s], [Math.PI - 0.18, 0, -0.15]);

    // 8 HUGE towering King's Field III angular spiked arachnid legs!
    const legs: THREE.Group[] = [];
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 4; i++) {
        const leg = new THREE.Group();
        leg.position.set(side * 0.24 * s, 0.04 * s, (0.3 - i * 0.2) * s);
        // Steep rising femur peaking high above the spider's back!
        addPart(leg, SHARED_GEOS.taperCyl, primaryMat, [side * 0.26 * s, 0.34 * s, (0.14 - i * 0.09) * s], [0.1 * s, 0.78 * s, 0.1 * s], [0.18 - i * 0.12, 0, -side * 0.68]);
        // Spiked knee barb
        addPart(leg, SHARED_GEOS.cone, trimMat, [side * 0.48 * s, 0.7 * s, (0.2 - i * 0.13) * s], [0.08 * s, 0.22 * s, 0.08 * s], [0, 0, -side * 0.4]);
        // Long stabbing tibia plunging straight down to ground!
        addPart(leg, SHARED_GEOS.cone, secondaryMat, [side * 0.64 * s, 0.08 * s, (0.24 - i * 0.16) * s], [0.11 * s, 1.24 * s, 0.11 * s], [Math.PI, 0, side * 0.22]);
        body.add(leg);
        legs.push(leg);
      }
    }
    // Twin articulated forward serrated pincers
    const lPin = new THREE.Group();
    lPin.position.set(-0.26 * s, 0.04 * s, 0.48 * s);
    addPart(lPin, SHARED_GEOS.cyl, secondaryMat, [-0.14 * s, 0, 0.24 * s], [0.11 * s, 0.54 * s, 0.11 * s], [Math.PI / 2, 0.42, 0]);
    addPart(lPin, SHARED_GEOS.cone, trimMat, [-0.26 * s, 0.02 * s, 0.62 * s], [0.16 * s, 0.38 * s, 0.12 * s], [Math.PI / 2, 0.28, 0]);
    const rPin = new THREE.Group();
    rPin.position.set(0.26 * s, 0.04 * s, 0.48 * s);
    addPart(rPin, SHARED_GEOS.cyl, secondaryMat, [0.14 * s, 0, 0.24 * s], [0.11 * s, 0.54 * s, 0.11 * s], [Math.PI / 2, -0.42, 0]);
    addPart(rPin, SHARED_GEOS.cone, trimMat, [0.26 * s, 0.02 * s, 0.62 * s], [0.16 * s, 0.38 * s, 0.12 * s], [Math.PI / 2, -0.28, 0]);
    body.add(lPin, rPin);

    // Curved overhead venomous stinger tail
    const tail = new THREE.Group();
    tail.position.set(0, 0.2 * s, -0.66 * s);
    body.add(tail);
    addPart(tail, SHARED_GEOS.sphere, primaryMat, [0, 0.26 * s, -0.14 * s], [0.24 * s, 0.3 * s, 0.24 * s]);
    addPart(tail, SHARED_GEOS.sphere, primaryMat, [0, 0.6 * s, -0.06 * s], [0.22 * s, 0.3 * s, 0.22 * s]);
    addPart(tail, SHARED_GEOS.sphere, secondaryMat, [0, 0.88 * s, 0.18 * s], [0.2 * s, 0.24 * s, 0.24 * s]);
    addPart(tail, SHARED_GEOS.cone, glowMat, [0, 0.82 * s, 0.5 * s], [0.12 * s, 0.38 * s, 0.12 * s], [Math.PI * 0.62, 0, 0]);

    animHook = (nowSec, state) => {
      const sc = state.mode === 'move' ? Math.sin(nowSec * 12 + state.phase) : 0;
      for (let i = 0; i < legs.length; i++) {
        legs[i].rotation.y = (i % 2 === 0 ? 1 : -1) * sc * 0.26;
        legs[i].rotation.z = (i % 2 === 0 ? 1 : -1) * Math.abs(sc) * 0.14;
      }
      tail.rotation.x = state.mode === 'windup' ? 0.55 : Math.sin(nowSec * 3.2 + state.phase) * 0.14;
      lPin.rotation.y = Math.sin(nowSec * 4 + state.phase) * 0.18;
      rPin.rotation.y = -Math.sin(nowSec * 4 + state.phase) * 0.18;
    };
  }

  // === PLAN G: SCULPTED WINGED INSECTS & BIRDS (Calendar Locust, Killer Bee, Glass Moth, Iron Vulture) ===
  else if (preset.bodyPlan === 'insectWinged') {
    const body = new THREE.Group();
    body.position.y = 1.06 * s;
    root.add(body);

    const wingLeft = new THREE.Group();
    const wingRight = new THREE.Group();
    const antennae: THREE.Object3D[] = [];
    const hindLegs: THREE.Object3D[] = [];

    if (archetype === 'calendarLocust') {
      // CALENDAR LOCUST: Angular sculpted grasshopper head + huge faceted compound eyes + mandibles +
      // curved twin antennae + armored saddle pronotum w/ brass calendar dial + 5-ring tapered abdomen +
      // powerful Z-shaped jumping hind legs + 4 swept contoured locust wings!
      const headGrp = new THREE.Group();
      headGrp.position.set(0, 0.08 * s, 0.44 * s);
      body.add(headGrp);
      addPart(headGrp, SHARED_GEOS.locustHead, primaryMat, [0, 0, 0], [1.15 * s, 1.15 * s, 1.15 * s]);
      // Large bulging faceted compound eyes
      for (const side of [-1, 1] as const) {
        addPart(headGrp, SHARED_GEOS.sphere, glowMat, [side * 0.13 * s, 0.06 * s, 0.06 * s], [0.13 * s, 0.17 * s, 0.15 * s]);
        // Chittering bronze-chitin mandibles & palps
        addPart(headGrp, SHARED_GEOS.cone, trimMat, [side * 0.07 * s, -0.18 * s, 0.12 * s], [0.055 * s, 0.16 * s, 0.065 * s], [2.55, 0, side * 0.34]);
        // Curved multi-segment forward antennae
        const ant = new THREE.Group();
        ant.position.set(side * 0.06 * s, 0.14 * s, 0.11 * s);
        addPart(ant, SHARED_GEOS.taperCyl, trimMat, [side * 0.07 * s, 0.12 * s, 0.14 * s], [0.028 * s, 0.32 * s, 0.028 * s], [0.78, 0, -side * 0.32]);
        addPart(ant, SHARED_GEOS.taperCyl, secondaryMat, [side * 0.16 * s, 0.19 * s, 0.34 * s], [0.02 * s, 0.34 * s, 0.02 * s], [1.22, 0, -side * 0.42]);
        headGrp.add(ant);
        antennae.push(ant);
      }

      // Armored saddle-shaped pronotum & mesothorax with brass calendar-wheel dorsal crest
      addPart(body, SHARED_GEOS.pronotumShield, primaryMat, [0, 0.06 * s, 0.14 * s], [1.18 * s, 1.18 * s, 1.18 * s]);
      addPart(body, SHARED_GEOS.cyl, secondaryMat, [0, -0.02 * s, 0.04 * s], [0.36 * s, 0.48 * s, 0.38 * s], [Math.PI / 2, 0, 0]);
      addPart(body, SHARED_GEOS.torus, trimMat, [0, 0.27 * s, 0.1 * s], [0.22 * s, 0.22 * s, 0.07 * s], [Math.PI / 2, 0, 0]);
      addPart(body, SHARED_GEOS.octa, glowMat, [0, 0.29 * s, 0.1 * s], [0.09 * s, 0.09 * s, 0.09 * s]);

      // 5-ring arched tapered segmented abdomen with overlapping chitin tergite plates
      for (let seg = 0; seg < 5; seg++) {
        const t = seg / 4;
        const rad = (0.34 - t * 0.16) * s;
        const sz = (-0.18 - seg * 0.18) * s;
        const sy = (-0.04 - seg * 0.045 - t * t * 0.08) * s;
        addPart(
          body,
          SHARED_GEOS.cyl,
          seg % 2 === 0 ? primaryMat : secondaryMat,
          [0, sy, sz],
          [rad, 0.21 * s, rad * 0.92],
          [Math.PI / 2 + 0.24 + t * 0.2, 0, 0],
        );
        // Bronze dorsal ridge notch on each tergite
        addPart(body, SHARED_GEOS.cone, trimMat, [0, sy + rad * 0.48, sz], [0.045 * s, 0.1 * s, 0.07 * s], [-0.4, 0, 0]);
      }
      // Twin tail cerci spikes
      for (const side of [-1, 1] as const) {
        addPart(body, SHARED_GEOS.cone, trimMat, [side * 0.05 * s, -0.34 * s, -1.04 * s], [0.036 * s, 0.18 * s, 0.036 * s], [-1.85, 0, side * 0.18]);
      }

      // 4 Jointed Fore & Mid Insect Legs (femur + tibia + tarsus)
      for (const side of [-1, 1] as const) {
        for (let i = 0; i < 2; i++) {
          const lz = (0.22 - i * 0.22) * s;
          addPart(body, SHARED_GEOS.cyl, secondaryMat, [side * 0.24 * s, -0.14 * s, lz], [0.045 * s, 0.28 * s, 0.045 * s], [0.22, 0, -side * 0.65]);
          addPart(body, SHARED_GEOS.taperCyl, trimMat, [side * 0.34 * s, -0.36 * s, lz + 0.06 * s], [0.036 * s, 0.34 * s, 0.036 * s], [-0.15, 0, -side * 0.12]);
        }

        // ICONIC HUGE Z-SHAPED JUMPING HIND LEGS (muscular upward femur + knee spike + long serrated tibia!)
        const hLeg = new THREE.Group();
        hLeg.position.set(side * 0.22 * s, -0.02 * s, -0.22 * s);
        // Thick upward-and-backward chevron femur
        addPart(hLeg, SHARED_GEOS.taperCyl, primaryMat, [side * 0.16 * s, 0.18 * s, -0.22 * s], [0.14 * s, 0.62 * s, 0.11 * s], [-0.88, 0, -side * 0.34]);
        // Spiked bronze knee joint
        addPart(hLeg, SHARED_GEOS.octa, trimMat, [side * 0.26 * s, 0.38 * s, -0.44 * s], [0.11 * s, 0.11 * s, 0.11 * s]);
        // Long thin downward-and-back serrated tibia
        addPart(hLeg, SHARED_GEOS.taperCyl, secondaryMat, [side * 0.28 * s, -0.02 * s, -0.58 * s], [0.048 * s, 0.84 * s, 0.048 * s], [0.34, 0, -side * 0.06]);
        // Tibial spines
        for (let sp = 0; sp < 3; sp++) {
          addPart(hLeg, SHARED_GEOS.cone, trimMat, [side * 0.28 * s, (0.14 - sp * 0.18) * s, (-0.54 - sp * 0.06) * s], [0.026 * s, 0.08 * s, 0.026 * s], [-1.2, 0, 0]);
        }
        // Hooked tarsal claw foot
        addPart(hLeg, SHARED_GEOS.cone, trimMat, [side * 0.29 * s, -0.42 * s, -0.7 * s], [0.04 * s, 0.16 * s, 0.04 * s], [1.9, 0, 0]);
        body.add(hLeg);
        hindLegs.push(hLeg);
      }

      // Swept contoured forewings & translucent fan hindwings
      const lw = buildBatOrFeatherWing(-1, 'insect', trimMat, wingMemMat, s * 1.18);
      const rw = buildBatOrFeatherWing(1, 'insect', trimMat, wingMemMat, s * 1.18);
      wingLeft.add(lw);
      wingRight.add(rw);
      wingLeft.position.set(-0.18 * s, 0.18 * s, 0.02 * s);
      wingRight.position.set(0.18 * s, 0.18 * s, 0.02 * s);
      body.add(wingLeft, wingRight);
    } else if (archetype === 'killerBee') {
      // KILLER BEE: Angular wasp head, big compound eyes, mandibles, fuzzy thorax, alternating black/gold banded abdomen + glowing venom stinger
      const headGrp = new THREE.Group();
      headGrp.position.set(0, 0.08 * s, 0.4 * s);
      body.add(headGrp);
      addPart(headGrp, SHARED_GEOS.locustHead, secondaryMat, [0, 0, 0], [0.95 * s, 0.92 * s, 0.95 * s]);
      for (const side of [-1, 1] as const) {
        addPart(headGrp, SHARED_GEOS.sphere, glowMat, [side * 0.11 * s, 0.05 * s, 0.05 * s], [0.12 * s, 0.16 * s, 0.13 * s]);
        addPart(headGrp, SHARED_GEOS.cone, trimMat, [side * 0.06 * s, -0.15 * s, 0.08 * s], [0.045 * s, 0.13 * s, 0.045 * s], [2.6, 0, side * 0.3]);
        const ant = new THREE.Group();
        ant.position.set(side * 0.05 * s, 0.11 * s, 0.09 * s);
        addPart(ant, SHARED_GEOS.taperCyl, secondaryMat, [side * 0.05 * s, 0.09 * s, 0.1 * s], [0.024 * s, 0.24 * s, 0.024 * s], [0.85, 0, -side * 0.28]);
        headGrp.add(ant);
        antennae.push(ant);
      }
      // Broad fuzzy thorax
      addPart(body, SHARED_GEOS.hiSphere, secondaryMat, [0, 0.06 * s, 0.08 * s], [0.44 * s, 0.4 * s, 0.46 * s]);
      addPart(body, SHARED_GEOS.torus, primaryMat, [0, 0.06 * s, 0.1 * s], [0.42 * s, 0.38 * s, 0.14 * s], [0, Math.PI / 2, 0]);
      // 5 Alternating Gold & Black Banded Wasp Abdomen Rings + Sharp Stinger
      for (let b = 0; b < 5; b++) {
        const t = b / 4;
        const r = (0.36 - Math.abs(t - 0.35) * 0.24) * s;
        const bz = (-0.2 - b * 0.15) * s;
        const by = (-0.06 - b * 0.05) * s;
        addPart(body, SHARED_GEOS.cyl, b % 2 === 0 ? primaryMat : secondaryMat, [0, by, bz], [r, 0.16 * s, r], [Math.PI / 2 + 0.3, 0, 0]);
      }
      addPart(body, SHARED_GEOS.cone, glowMat, [0, -0.34 * s, -0.96 * s], [0.075 * s, 0.34 * s, 0.075 * s], [-1.95, 0, 0]);
      for (const side of [-1, 1] as const) {
        for (let i = 0; i < 3; i++) {
          addPart(body, SHARED_GEOS.taperCyl, secondaryMat, [side * 0.2 * s, -0.22 * s, (0.14 - i * 0.16) * s], [0.04 * s, 0.34 * s, 0.04 * s], [0.24, 0, -side * 0.42]);
        }
      }
      wingLeft.add(buildBatOrFeatherWing(-1, 'insect', trimMat, wingMemMat, s * 1.1));
      wingRight.add(buildBatOrFeatherWing(1, 'insect', trimMat, wingMemMat, s * 1.1));
      wingLeft.position.set(-0.18 * s, 0.2 * s, 0.04 * s);
      wingRight.position.set(0.18 * s, 0.2 * s, 0.04 * s);
      body.add(wingLeft, wingRight);
    } else if (archetype === 'glassMoth') {
      // GLASS MOTH: Fuzzy moth body + feathery plumed antennae + 4 grand scalloped swallowtail stained-glass wings with glowing eyespots
      addPart(body, SHARED_GEOS.sphere, secondaryMat, [0, 0.1 * s, 0.34 * s], [0.24 * s, 0.22 * s, 0.24 * s]);
      addPart(body, SHARED_GEOS.hiSphere, primaryMat, [0, 0.04 * s, 0.04 * s], [0.34 * s, 0.32 * s, 0.44 * s]);
      addPart(body, SHARED_GEOS.taperCyl, secondaryMat, [0, -0.1 * s, -0.38 * s], [0.28 * s, 0.56 * s, 0.26 * s], [-1.25, 0, 0]);
      for (const side of [-1, 1] as const) {
        addPart(body, SHARED_GEOS.sphere, glowMat, [side * 0.1 * s, 0.12 * s, 0.41 * s], [0.08 * s, 0.08 * s, 0.08 * s]);
        // Plumed feathery moth antennae
        const ant = new THREE.Group();
        ant.position.set(side * 0.06 * s, 0.18 * s, 0.38 * s);
        addPart(ant, SHARED_GEOS.cone, trimMat, [side * 0.11 * s, 0.12 * s, 0.14 * s], [0.08 * s, 0.32 * s, 0.03 * s], [0.7, 0, -side * 0.45]);
        body.add(ant);
        antennae.push(ant);
      }
      // Scalloped Swallowtail Stained-Glass Forewings & Hindwings
      for (const side of [-1, 1] as const) {
        const wGrp = side < 0 ? wingLeft : wingRight;
        addPart(wGrp, side < 0 ? SHARED_GEOS.mothForeWingL : SHARED_GEOS.mothForeWingR, wingMemMat, [0, 0.08 * s, 0.04 * s], [s * 1.15, s * 1.15, s], [0.12, side * 0.12, 0]);
        addPart(wGrp, side < 0 ? SHARED_GEOS.mothHindWingL : SHARED_GEOS.mothHindWingR, primaryMat, [0, -0.02 * s, -0.08 * s], [s * 1.05, s * 1.05, s], [0.16, side * 0.08, 0]);
        // Glowing crystalline eyespot on each forewing
        addPart(wGrp, SHARED_GEOS.octa, glowMat, [side * 0.56 * s, 0.22 * s, 0.05 * s], [0.16 * s, 0.16 * s, 0.06 * s]);
        addPart(wGrp, SHARED_GEOS.torus, trimMat, [side * 0.56 * s, 0.22 * s, 0.05 * s], [0.22 * s, 0.22 * s, 0.05 * s]);
      }
      wingLeft.position.set(-0.14 * s, 0.12 * s, 0.02 * s);
      wingRight.position.set(0.14 * s, 0.12 * s, 0.02 * s);
      body.add(wingLeft, wingRight);
    } else {
      // IRON VULTURE & AVIAN RAPTORS: Sculpted hooked iron beak, ruffled collar, armored avian breast, fanned tail feathers, curved talons, sweeping feathered wings
      const headGrp = new THREE.Group();
      headGrp.position.set(0, 0.26 * s, 0.44 * s);
      body.add(headGrp);
      addPart(headGrp, SHARED_GEOS.sphere, secondaryMat, [0, 0, 0], [0.26 * s, 0.24 * s, 0.3 * s]);
      // Curved hooked raptor beak (upper + lower)
      addPart(headGrp, SHARED_GEOS.cone, steelMat, [0, -0.02 * s, 0.22 * s], [0.11 * s, 0.28 * s, 0.13 * s], [Math.PI * 0.58, 0, 0]);
      addPart(headGrp, SHARED_GEOS.cone, trimMat, [0, -0.1 * s, 0.31 * s], [0.06 * s, 0.14 * s, 0.06 * s], [Math.PI * 0.88, 0, 0]);
      for (const side of [-1, 1] as const) {
        addPart(headGrp, SHARED_GEOS.octa, glowMat, [side * 0.1 * s, 0.04 * s, 0.08 * s], [0.065 * s, 0.055 * s, 0.065 * s]);
      }
      // Ruffled collar & muscular curved avian chest
      addPart(body, SHARED_GEOS.taperCyl, trimMat, [0, 0.16 * s, 0.28 * s], [0.28 * s, 0.22 * s, 0.28 * s], [0.65, 0, 0]);
      addPart(body, SHARED_GEOS.sculptedTorso, primaryMat, [0, 0.02 * s, 0.02 * s], [1.18 * s, 1.05 * s, 1.25 * s], [0.82, 0, 0]);
      // Fanned tail feathers
      for (let tf = -1; tf <= 1; tf++) {
        addPart(body, SHARED_GEOS.cone, secondaryMat, [tf * 0.13 * s, -0.14 * s, -0.56 * s], [0.14 * s, 0.58 * s, 0.04 * s], [-1.35, tf * 0.22, 0]);
      }
      // Pair of Iron Talons
      for (const side of [-1, 1] as const) {
        addPart(body, SHARED_GEOS.taperCyl, trimMat, [side * 0.16 * s, -0.28 * s, -0.04 * s], [0.08 * s, 0.36 * s, 0.08 * s], [0.3, 0, 0]);
        for (let tc = -1; tc <= 1; tc++) {
          addPart(body, SHARED_GEOS.cone, steelMat, [side * (0.16 + tc * 0.045) * s, -0.46 * s, 0.06 * s], [0.03 * s, 0.14 * s, 0.03 * s], [1.9, 0, tc * 0.25]);
        }
      }
      wingLeft.add(buildBatOrFeatherWing(-1, 'feather', trimMat, wingMemMat, s * 1.26));
      wingRight.add(buildBatOrFeatherWing(1, 'feather', trimMat, wingMemMat, s * 1.26));
      wingLeft.position.set(-0.22 * s, 0.14 * s, 0.02 * s);
      wingRight.position.set(0.22 * s, 0.14 * s, 0.02 * s);
      body.add(wingLeft, wingRight);
    }

    animHook = (nowSec, state) => {
      const wingHz = archetype === 'ironVulture' ? 7.5 : archetype === 'glassMoth' ? 10 : 18;
      const f = Math.sin(nowSec * wingHz + state.phase);
      wingLeft.rotation.z = f * (archetype === 'ironVulture' ? 0.58 : 0.48);
      wingRight.rotation.z = -f * (archetype === 'ironVulture' ? 0.58 : 0.48);
      body.position.y = (1.06 + Math.sin(nowSec * 4.2 + state.phase) * 0.13) * s;
      body.rotation.x = state.mode === 'windup' ? 0.28 : Math.sin(nowSec * 3 + state.phase) * 0.06;
      for (let i = 0; i < antennae.length; i++) {
        antennae[i].rotation.x = Math.sin(nowSec * 9 + state.phase + i) * 0.14;
      }
      for (let i = 0; i < hindLegs.length; i++) {
        hindLegs[i].rotation.x = Math.sin(nowSec * 4.5 + state.phase + i * 0.6) * 0.12;
      }
    };
  }

  // === PLAN H: FLOATING EYES, ORBS OF FIRE, CACODEMONS & SLIMES ===
  else if (preset.bodyPlan === 'floatingEye' || preset.bodyPlan === 'floatingOrb' || preset.bodyPlan === 'slime') {
    const core = new THREE.Group();
    const baseY = preset.bodyPlan === 'slime' ? 0.58 * s : 1.15 * s;
    core.position.y = baseY;
    root.add(core);

    if (preset.bodyPlan === 'floatingEye') {
      addPart(core, SHARED_GEOS.hiSphere, secondaryMat, [0, 0, 0], [1.12 * s, 1.12 * s, 1.12 * s]);
      // Protruding 3D colored iris + dark pupil + optic tendrils
      addPart(core, SHARED_GEOS.sphere, primaryMat, [0, 0, 0.42 * s], [0.58 * s, 0.58 * s, 0.34 * s]);
      addPart(core, SHARED_GEOS.sphere, glowMat, [0, 0, 0.54 * s], [0.26 * s, 0.26 * s, 0.2 * s]);
      const tendrils: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        tendrils.push(
          addPart(core, SHARED_GEOS.cone, primaryMat, [Math.cos(a) * 0.28 * s, Math.sin(a) * 0.28 * s, -0.58 * s], [0.12 * s, 0.55 * s, 0.12 * s], [-Math.PI / 2, 0, a]),
        );
      }
      animHook = (nowSec, state) => {
        core.position.y = baseY + Math.sin(nowSec * 3.4 + state.phase) * 0.14 * s;
        core.rotation.y = Math.sin(nowSec * 1.9 + state.phase) * 0.22;
        for (let i = 0; i < tendrils.length; i++) {
          tendrils[i].rotation.x = -Math.PI / 2 + Math.sin(nowSec * 5 + i) * 0.28;
        }
      };
    } else if (preset.bodyPlan === 'floatingOrb') {
      addPart(core, SHARED_GEOS.hiSphere, primaryMat, [0, 0, 0], [1.18 * s, 1.18 * s, 1.18 * s]);
      // Orbiting jagged 3D horns / flame-shards (eyeless eerie floating orb!)
      const ring = new THREE.Group();
      core.add(ring);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addPart(ring, SHARED_GEOS.cone, i % 2 === 0 ? trimMat : glowMat, [Math.cos(a) * 0.68 * s, Math.sin(a) * 0.68 * s, 0], [0.18 * s, 0.44 * s, 0.18 * s], [0, 0, a - Math.PI / 2]);
      }
      animHook = (nowSec, state) => {
        core.position.y = baseY + Math.sin(nowSec * 3.6 + state.phase) * 0.15 * s;
        ring.rotation.z = nowSec * 1.4 + state.phase;
      };
    } else {
      // Bubbling multi-lobe 3D gelatinous slime
      addPart(core, SHARED_GEOS.hiSphere, primaryMat, [0, -0.08 * s, 0], [1.28 * s, 0.96 * s, 1.24 * s]);
      addPart(core, SHARED_GEOS.sphere, secondaryMat, [-0.36 * s, -0.22 * s, 0.24 * s], [0.64 * s, 0.56 * s, 0.64 * s]);
      addPart(core, SHARED_GEOS.sphere, glowMat, [0.32 * s, 0.14 * s, 0.22 * s], [0.46 * s, 0.46 * s, 0.46 * s]);
      addPart(core, SHARED_GEOS.sphere, primaryMat, [0.08 * s, 0.34 * s, -0.14 * s], [0.54 * s, 0.52 * s, 0.54 * s]);
      animHook = (nowSec, state) => {
        const moving = state.mode === 'move';
        const sq = 1 + Math.sin(nowSec * (moving ? 8.2 : 4.4) + state.phase) * (moving ? 0.19 : 0.1);
        core.scale.set(sq, 2 - sq, sq);
        core.position.y = baseY + (moving ? Math.abs(Math.sin(nowSec * 8.2 + state.phase)) * 0.16 * s : 0);
      };
    }
  }

  // === PLAN I: ABYSSAL ABOMINATION (Asymmetric Eyeless Flesh Mass + 4 Flailing Limbs + Bone Spires!) ===
  else if (preset.bodyPlan === 'abomination') {
    const core = new THREE.Group();
    core.position.y = 0.92 * s;
    root.add(core);
    addPart(core, SHARED_GEOS.hiSphere, primaryMat, [0, 0, 0], [1.18 * s, 1.32 * s, 1.08 * s]);
    addPart(core, SHARED_GEOS.sphere, secondaryMat, [-0.38 * s, 0.24 * s, 0.22 * s], [0.62 * s, 0.68 * s, 0.58 * s]);
    addPart(core, SHARED_GEOS.sphere, secondaryMat, [0.36 * s, -0.22 * s, 0.26 * s], [0.58 * s, 0.62 * s, 0.56 * s]);
    addPart(core, SHARED_GEOS.cone, trimMat, [-0.22 * s, 0.52 * s, 0.1 * s], [0.14 * s, 0.38 * s, 0.14 * s], [0.2, 0, 0.4]);
    addPart(core, SHARED_GEOS.cone, trimMat, [0.24 * s, 0.46 * s, -0.06 * s], [0.14 * s, 0.36 * s, 0.14 * s], [-0.15, 0, -0.42]);

    const tentacles: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const arm = buildArticulatedArm(
        side,
        [side * 0.48 * s, (0.34 - Math.floor(i / 2) * 0.42) * s, 0.1 * s],
        primaryMat,
        secondaryMat,
        trimMat,
        s * 1.05,
        1.15,
      );
      core.add(arm.shoulder);
      tentacles.push(arm.shoulder);
    }

    animHook = (nowSec, state) => {
      for (let i = 0; i < tentacles.length; i++) {
        tentacles[i].rotation.x = -0.5 + Math.sin(nowSec * (4.2 + i * 0.7) + state.phase + i) * 0.55;
        tentacles[i].rotation.z = (i % 2 === 0 ? 1 : -1) * (0.3 + Math.cos(nowSec * 3.4 + i) * 0.25);
      }
      core.position.y = (0.92 + Math.sin(nowSec * 3.1 + state.phase) * 0.08) * s;
    };
  }

  // === PLAN J: UNIQUE ALIEN, HELLISH & OTHERWORLDLY PS1 MONSTERS ===
  // Every single archetype receives its own bespoke alien/hellish 3D head sculpture,
  // dorsal silhouette, posture hunch, leg style, and limb accents — ZERO shared cookie-cutter faces!
  else {
    const isTreeHorror =
      archetype === 'swampHag' || archetype === 'spriggan' || archetype === 'plagueColossus';
    const isSpectralEldritch =
      archetype === 'wraith' ||
      archetype === 'hollowSaint' ||
      archetype === 'necromancer' ||
      archetype === 'ancientLich' ||
      archetype === 'obsidianLich' ||
      archetype === 'redTransmigrant' ||
      archetype === 'voidSovereign';
    const isBrute = preset.bodyPlan === 'brute' || preset.bodyPlan === 'twoHeadedBrute';
    const isSkulled = preset.bodyPlan === 'humanoidSkulled';
    const isRobed = preset.bodyPlan === 'humanoidRobed' || (isSkulled && preset.headgear === 'crown');
    const isWinged = Boolean(preset.wings && preset.wings !== 'none');

    const fangMat = mats.make('bone', '#e8e0cc', { flat: true });
    const mawVoidMat = mats.make('stone', '#090608', { flat: true });
    const hornMat = mats.make('bone', preset.trim || '#b8a88a', { flat: true });

    const traits = getMonsterBodyTraits(archetype);
    const visageGeos: VisageGeoBank = {
      box: SHARED_GEOS.box,
      cyl: SHARED_GEOS.cyl,
      taperCyl: SHARED_GEOS.taperCyl,
      cone: SHARED_GEOS.cone,
      sphere: SHARED_GEOS.sphere,
      hiSphere: SHARED_GEOS.hiSphere,
      octa: SHARED_GEOS.octa,
      torus: SHARED_GEOS.torus,
      hoodCowl: SHARED_GEOS.hoodCowl,
      mitre: SHARED_GEOS.mitre,
      facelessHead: SHARED_GEOS.facelessHead,
    };
    const visageMats: VisageMatBank = {
      primary: primaryMat,
      secondary: secondaryMat,
      trim: trimMat,
      skin: skinMat,
      steel: steelMat,
      glow: glowMat,
      fang: fangMat,
      mawVoid: mawVoidMat,
      horn: hornMat,
    };

    // --- SUB-PLAN J1: DISTINCT BOTANICAL / BRIAR / BILE HORRORS (swampHag, spriggan, plagueColossus) ---
    if (isTreeHorror) {
      const trunkPivot = new THREE.Group();
      root.add(trunkPivot);

      const isColossus = archetype === 'plagueColossus';
      const isSpriggan = archetype === 'spriggan';
      const trunkW = isColossus ? 1.12 : isSpriggan ? 0.56 : 0.78;
      const trunkH = isColossus ? 1.48 : isSpriggan ? 1.56 : 1.32;

      addPart(trunkPivot, SHARED_GEOS.flaredRobe, primaryMat, [0, 0.02 * s, 0], [(isColossus ? 1.72 : isSpriggan ? 1.1 : 1.4) * s, 1.02 * s, (isColossus ? 1.58 : 1.24) * s]);
      addPart(trunkPivot, SHARED_GEOS.taperCyl, primaryMat, [0, (0.52 + trunkH * 0.44) * s, 0], [trunkW * s, trunkH * s, trunkW * 0.9 * s], [traits.hunchAngle, 0, 0]);

      if (isColossus) {
        // Swollen asymmetric bile-sacs & gaping rib-belly pustules across the torso
        for (const [px, py, pz, pr] of [
          [-0.36, 1.18, 0.28, 0.28],
          [0.34, 0.92, 0.3, 0.25],
          [0, 1.32, -0.34, 0.34],
          [-0.22, 0.74, 0.36, 0.2],
          [0.24, 1.36, 0.24, 0.22],
        ] as const) {
          addPart(trunkPivot, SHARED_GEOS.sphere, glowMat, [px * s, py * s, pz * s], [pr * s, pr * 0.85 * s, pr * s]);
        }
      } else if (isSpriggan) {
        // Slender twisted heartwood lattice ribs with glowing sap-core in chest
        addPart(trunkPivot, SHARED_GEOS.octa, glowMat, [0, 1.18 * s, 0.22 * s], [0.16 * s, 0.32 * s, 0.14 * s]);
        for (let r = 0; r < 3; r++) {
          addPart(trunkPivot, SHARED_GEOS.torus, secondaryMat, [0, (0.96 + r * 0.2) * s, 0.08 * s], [0.34 * s, 0.24 * s, 0.14 * s], [Math.PI / 2, 0, 0]);
        }
      } else {
        // Swamp Hag: hunched briar-maw torso with hanging swamp-moss tattered shawl
        addPart(trunkPivot, SHARED_GEOS.box, mawVoidMat, [0, 1.04 * s, 0.31 * s], [0.3 * s, 0.48 * s, 0.16 * s]);
        for (let t = -2; t <= 2; t++) {
          addPart(trunkPivot, SHARED_GEOS.cone, fangMat, [t * 0.062 * s, 1.24 * s, 0.38 * s], [0.038 * s, 0.14 * s, 0.038 * s], [Math.PI, 0, 0]);
          addPart(trunkPivot, SHARED_GEOS.cone, fangMat, [t * 0.062 * s, 0.84 * s, 0.38 * s], [0.038 * s, 0.13 * s, 0.038 * s]);
        }
      }

      // Unique alien head sculpture mounted at crown of trunk
      const headBuilt = buildAlienMonsterHead(traits.visage, s, visageGeos, visageMats, addPart);
      headBuilt.head.position.set(0, (trunkH + 0.42) * s, 0.14 * s);
      trunkPivot.add(headBuilt.head);

      const backAnim = attachMonsterBackFeature(trunkPivot, traits.backFeature, s, traits.shoulderScale, visageGeos, visageMats, addPart);

      // Multi-jointed splintered branch-arms (varied count & reach per archetype)
      const branches: THREE.Group[] = [];
      const armCount = isColossus ? 2 : isSpriggan ? 2 : 3;
      for (const side of [-1, 1] as const) {
        for (let b = 0; b < armCount; b++) {
          const br = new THREE.Group();
          br.position.set(side * (trunkW * 0.48) * s, (1.46 - b * 0.32) * s, (0.08 - b * 0.05) * s);
          const armThick = isColossus ? 0.18 : isSpriggan ? 0.08 : 0.11;
          addPart(br, SHARED_GEOS.taperCyl, secondaryMat, [side * 0.36 * s, 0.04 * s, 0.12 * s], [armThick * s, 0.82 * s, armThick * s], [0.22, 0, -side * (1.28 + b * 0.16)]);
          addPart(br, SHARED_GEOS.cone, isColossus ? glowMat : primaryMat, [side * 0.84 * s, -0.14 * s, 0.34 * s], [armThick * 0.9 * s, 0.72 * s, armThick * 0.85 * s], [0.55, 0, -side * 1.9]);
          trunkPivot.add(br);
          branches.push(br);
        }
      }
      // Splayed creeping roots at base
      for (let r = 0; r < 4; r++) {
        const a = (r / 4) * Math.PI * 2 + 0.4;
        addPart(trunkPivot, SHARED_GEOS.cone, secondaryMat, [Math.cos(a) * 0.52 * s, 0.12 * s, Math.sin(a) * 0.52 * s], [0.18 * s, 0.76 * s, 0.18 * s], [Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15]);
      }

      animHook = (nowSec, state) => {
        const moving = state.mode === 'move';
        const windup = state.mode === 'windup' || state.mode === 'cast';
        const w = windup ? 0.35 : 0;
        const step = Math.sin(nowSec * (moving ? 6.4 : 2.4) + state.phase);
        trunkPivot.rotation.z = step * (moving ? 0.14 : 0.06);
        trunkPivot.rotation.x = w + (moving ? Math.abs(step) * 0.12 : 0);
        trunkPivot.position.y = moving ? Math.abs(step) * 0.09 * s : 0;
        for (let i = 0; i < branches.length; i++) {
          branches[i].rotation.z = Math.sin(nowSec * (moving ? 6.4 : 3.8) + state.phase + i * 1.1) * (moving ? 0.34 : 0.24);
          branches[i].rotation.y = Math.cos(nowSec * (moving ? 5.0 : 2.9) + i) * 0.24;
        }
        headBuilt.head.rotation.y = Math.sin(nowSec * 1.9 + state.phase) * 0.22;
        if (headBuilt.jaw) {
          headBuilt.jaw.rotation.x = windup ? 0.5 : 0.14 + Math.abs(Math.sin(nowSec * 3.1 + state.phase)) * 0.18;
        }
        headBuilt.animateExtra?.(nowSec, state.phase, windup);
        backAnim?.(nowSec, state.phase, windup);
      };
    }

    // --- SUB-PLAN J2: DISTINCT ELDRITCH HOVERING HORRORS (wraith, hollowSaint, necromancer, ancientLich, obsidianLich, redTransmigrant, voidSovereign) ---
    else if (isSpectralEldritch) {
      const bodyPivot = new THREE.Group();
      bodyPivot.position.y = 0.96 * s;
      root.add(bodyPivot);

      // Elongated gaunt torso with archetype-specific chest motif
      addPart(bodyPivot, SHARED_GEOS.taperCyl, primaryMat, [0, 0.24 * s, 0], [0.56 * traits.shoulderScale * s, 0.88 * s, 0.44 * s], [traits.hunchAngle, 0, 0]);
      if (archetype === 'voidSovereign') {
        // Orbiting dark-star chest core
        addPart(bodyPivot, SHARED_GEOS.octa, mawVoidMat, [0, 0.36 * s, 0.22 * s], [0.22 * s, 0.34 * s, 0.18 * s]);
        addPart(bodyPivot, SHARED_GEOS.torus, glowMat, [0, 0.36 * s, 0.24 * s], [0.38 * s, 0.38 * s, 0.08 * s]);
      } else if (archetype === 'hollowSaint' || archetype === 'redTransmigrant') {
        // Vertical gilded reliquary sternum & liturgical stole
        addPart(bodyPivot, SHARED_GEOS.box, trimMat, [0, 0.24 * s, 0.22 * s], [0.16 * s, 0.72 * s, 0.08 * s]);
        addPart(bodyPivot, SHARED_GEOS.box, glowMat, [0, 0.42 * s, 0.26 * s], [0.28 * s, 0.08 * s, 0.06 * s]);
      } else {
        // Exposed bone ribcage
        for (let r = 0; r < 4; r++) {
          addPart(bodyPivot, SHARED_GEOS.torus, fangMat, [0, (0.04 + r * 0.13) * s, 0.12 * s], [0.34 * s, 0.22 * s, 0.16 * s], [Math.PI / 2 + 0.18, 0, 0]);
        }
      }

      // 6 Writhing lower eldritch shadow/flesh tendrils
      const tendrils: THREE.Group[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const td = new THREE.Group();
        td.position.set(Math.cos(a) * 0.22 * s, -0.18 * s, Math.sin(a) * 0.18 * s);
        addPart(td, SHARED_GEOS.cone, i % 2 === 0 ? primaryMat : secondaryMat, [0, -0.38 * s, 0], [0.16 * s, 0.86 * s, 0.16 * s], [Math.PI, 0, 0]);
        addPart(td, SHARED_GEOS.cone, trimMat, [Math.cos(a) * 0.08 * s, -0.78 * s, Math.sin(a) * 0.08 * s], [0.08 * s, 0.44 * s, 0.08 * s], [Math.PI + 0.28, 0, 0]);
        bodyPivot.add(td);
        tendrils.push(td);
      }

      // Per-archetype dorsal silhouette (astrolabe, gilded sun rays, crystal spires, bone cage, ophanim rings, etc.)
      const backAnim = attachMonsterBackFeature(bodyPivot, traits.backFeature, s, traits.shoulderScale, visageGeos, visageMats, addPart);

      // Elongated spindly eldritch arms
      const leftArm = buildArticulatedArm(-1, [-0.32 * traits.shoulderScale * s, 0.56 * s, 0.08 * s], primaryMat, secondaryMat, fangMat, s * traits.armScale, 0.72);
      const rightArm = buildArticulatedArm(1, [0.32 * traits.shoulderScale * s, 0.56 * s, 0.08 * s], primaryMat, secondaryMat, fangMat, s * traits.armScale, 0.72);
      if (traits.clawHands) {
        for (const hand of [leftArm.hand, rightArm.hand]) {
          for (const cx of [-0.05, 0, 0.05]) {
            addPart(hand, SHARED_GEOS.cone, fangMat, [cx * s, -0.18 * s, 0.04 * s], [0.032 * s, 0.26 * s, 0.032 * s], [Math.PI + 0.25, 0, 0]);
          }
        }
      }
      bodyPivot.add(leftArm.shoulder, rightArm.shoulder);
      if (preset.weapon && preset.weapon !== 'none') {
        rightArm.shoulder.rotation.x = -0.5;
        attachWeaponOrProp(rightArm.hand, preset.weapon, woodMat, steelMat, trimMat, glowMat, s * 1.15);
      }

      // Completely unique per-archetype alien/eldritch head sculpture!
      const headBuilt = buildAlienMonsterHead(traits.visage, s, visageGeos, visageMats, addPart);
      headBuilt.head.position.set(0, 0.72 * s, 0.1 * s);
      bodyPivot.add(headBuilt.head);

      let leftWing: THREE.Group | null = null;
      let rightWing: THREE.Group | null = null;
      if (isWinged && preset.wings && preset.wings !== 'none') {
        leftWing = buildBatOrFeatherWing(-1, preset.wings, primaryMat, wingMemMat, s * 1.25);
        rightWing = buildBatOrFeatherWing(1, preset.wings, primaryMat, wingMemMat, s * 1.25);
        leftWing.position.set(-0.22 * s, 0.52 * s, -0.18 * s);
        rightWing.position.set(0.22 * s, 0.52 * s, -0.18 * s);
        bodyPivot.add(leftWing, rightWing);
      }

      animHook = (nowSec, state) => {
        const windup = state.mode === 'windup' || state.mode === 'cast';
        bodyPivot.position.y = (0.96 + Math.sin(nowSec * 3.1 + state.phase) * 0.12) * s;
        bodyPivot.rotation.x = windup ? 0.32 : traits.hunchAngle;
        leftArm.shoulder.rotation.x = -0.55 - (windup ? 0.75 : Math.sin(nowSec * 3.6 + state.phase) * 0.25);
        rightArm.shoulder.rotation.x = -0.55 - (windup ? 0.95 : Math.cos(nowSec * 3.6 + state.phase) * 0.25);
        for (let i = 0; i < tendrils.length; i++) {
          tendrils[i].rotation.x = Math.sin(nowSec * 4.5 + state.phase + i * 1.2) * 0.32;
          tendrils[i].rotation.z = Math.cos(nowSec * 3.8 + i) * 0.22;
        }
        if (leftWing && rightWing) {
          const fl = Math.sin(nowSec * 5.2 + state.phase);
          leftWing.rotation.y = 0.24 + fl * 0.44;
          rightWing.rotation.y = -0.24 - fl * 0.44;
        }
        headBuilt.head.rotation.y = Math.sin(nowSec * 2.0 + state.phase) * 0.2;
        if (headBuilt.jaw) {
          headBuilt.jaw.rotation.x = windup ? 0.52 : 0.14 + Math.abs(Math.sin(nowSec * 3.2 + state.phase)) * 0.18;
        }
        headBuilt.animateExtra?.(nowSec, state.phase, windup);
        backAnim?.(nowSec, state.phase, windup);
      };
    }

    // --- SUB-PLAN J3: 31 DISTINCT ALIEN, HELLISH, DEMONIC, ARMORED & BRUTE ARCHETYPES ---
    else {
      const bulk = isBrute ? 1.52 : preset.bodyPlan === 'humanoidArmored' ? 1.18 : isSkulled ? 0.74 : 1.02;
      const sw = traits.shoulderScale;
      const hipY =
        traits.legStyle === 'hoverTail'
          ? 0.96 * s
          : traits.legStyle === 'spindlyStilt'
            ? 0.98 * s
            : traits.legStyle === 'armoredPillar'
              ? 0.94 * s
              : 0.88 * s;
      const legX = (traits.legStyle === 'spindlyStilt' ? 0.14 : 0.17) * sw * s;

      // Archetype-specific lower body / multi-part articulated leg architecture (real hip -> knee -> ankle chains!)
      let leftLeg: { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group } | null = null;
      let rightLeg: { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group } | null = null;
      const hoverTendrils: THREE.Group[] = [];

      if (traits.legStyle === 'hoverTail') {
        // Floating seraphic / hierophant lower shroud & orbiting ribbons (NO beast legs!)
        addPart(root, SHARED_GEOS.flaredRobe, primaryMat, [0, 0.12 * s, 0], [sw * 0.88 * s, 1.0 * s, 0.82 * s], [0, Math.PI, 0]);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.4;
          const td = new THREE.Group();
          td.position.set(Math.cos(a) * 0.22 * s, 0.42 * s, Math.sin(a) * 0.2 * s);
          addPart(td, SHARED_GEOS.cone, i % 2 === 0 ? trimMat : secondaryMat, [0, -0.26 * s, 0], [0.11 * s, 0.56 * s, 0.11 * s], [Math.PI, 0, 0]);
          root.add(td);
          hoverTendrils.push(td);
        }
      } else {
        const makeMonsterLeg = (x: number): { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group } => {
          const hip = new THREE.Group();
          hip.position.set(x, hipY, -0.04 * s);
          const legMat = isSkulled ? fangMat : primaryMat;
          const knee = new THREE.Group();
          const ankle = new THREE.Group();

          if (traits.legStyle === 'armoredPillar') {
            // Multi-part articulated armored greaves with bending knee poleyn & hinged sabaton (tall heroic PSX leg ratio!)
            addPart(hip, SHARED_GEOS.jointBall, legMat, [0, -0.02 * s, 0], [1.14 * bulk * s, 1.0 * s, 1.14 * bulk * s]);
            addPart(hip, SHARED_GEOS.thighUpper, legMat, [0, -0.13 * s, 0], [1.12 * bulk * s, s, 1.12 * bulk * s]);
            addPart(hip, SHARED_GEOS.thighLower, legMat, [0, -0.35 * s, 0], [1.08 * bulk * s, s, 1.08 * bulk * s]);
            knee.position.set(0, -0.47 * s, 0.02 * s);
            hip.add(knee);
            addPart(knee, SHARED_GEOS.box, secondaryMat, [0, 0, 0.032 * s], [0.16 * bulk * s, 0.13 * s, 0.18 * bulk * s]);
            addPart(knee, SHARED_GEOS.calfUpper, steelMat, [0, -0.125 * s, -0.01 * s], [1.12 * bulk * s, s, 1.12 * bulk * s]);
            addPart(knee, SHARED_GEOS.shinLower, steelMat, [0, -0.33 * s, -0.01 * s], [1.08 * bulk * s, s, 1.08 * bulk * s]);
            ankle.position.set(0, -0.43 * s, 0);
            knee.add(ankle);
            addPart(ankle, SHARED_GEOS.ankleBall, trimMat, [0, 0.01 * s, 0], [1.12 * bulk * s, s, 1.12 * bulk * s]);
            addPart(ankle, SHARED_GEOS.boot, trimMat, [0, -0.01 * s, 0.035 * s], [1.24 * bulk * s, 1.0 * s, 1.10 * s]);
          } else if (traits.legStyle === 'spindlyStilt') {
            // Long sleek limber Sailor Moon / PSX slender legs (deep elves, vampires, skeletons, striders!)
            addPart(hip, SHARED_GEOS.jointBall, legMat, [0, -0.01 * s, 0], [0.86 * s, 0.86 * s, 0.86 * s]);
            addPart(hip, SHARED_GEOS.thighUpper, legMat, [0, -0.132 * s, 0.01 * s], [0.78 * s, s, 0.78 * s], [-0.08, 0, 0]);
            addPart(hip, SHARED_GEOS.thighLower, legMat, [0, -0.36 * s, 0.022 * s], [0.74 * s, s, 0.74 * s], [-0.08, 0, 0]);
            knee.position.set(0, -0.485 * s, 0.030 * s);
            hip.add(knee);
            addPart(knee, SHARED_GEOS.kneeBall, secondaryMat, [0, 0, 0.008 * s], [0.80 * s, 0.80 * s, 0.86 * s]);
            addPart(knee, SHARED_GEOS.calfUpper, secondaryMat, [0, -0.125 * s, -0.012 * s], [0.76 * s, s, 0.76 * s], [0.09, 0, 0]);
            addPart(knee, SHARED_GEOS.shinLower, secondaryMat, [0, -0.345 * s, -0.028 * s], [0.72 * s, s, 0.72 * s], [0.09, 0, 0]);
            ankle.position.set(0, -0.455 * s, -0.032 * s);
            knee.add(ankle);
            addPart(ankle, SHARED_GEOS.ankleBall, trimMat, [0, 0.01 * s, 0], [0.80 * s, 0.80 * s, 0.80 * s]);
            addPart(ankle, SHARED_GEOS.boot, trimMat, [0, -0.01 * s, 0.032 * s], [0.84 * s, 0.92 * s, 1.02 * s]);
          } else {
            // Digitigrade articulated beast talon legs (thigh -> knee -> hock/shin -> ankle -> 3 splayed talons!)
            addPart(hip, SHARED_GEOS.jointBall, legMat, [0, -0.02 * s, 0], [1.08 * bulk * s, 1.0 * s, 1.08 * bulk * s]);
            addPart(hip, SHARED_GEOS.thighUpper, legMat, [0, -0.12 * s, 0.04 * s], [1.02 * bulk * s, s, 1.08 * bulk * s], [-0.40, 0, 0]);
            addPart(hip, SHARED_GEOS.thighLower, legMat, [0, -0.31 * s, 0.11 * s], [0.94 * bulk * s, s, 1.00 * bulk * s], [-0.40, 0, 0]);
            knee.position.set(0, -0.41 * s, 0.15 * s);
            hip.add(knee);
            addPart(knee, SHARED_GEOS.kneeBall, secondaryMat, [0, 0, 0], [1.02 * bulk * s, 1.0 * s, 1.02 * bulk * s]);
            addPart(knee, SHARED_GEOS.calfUpper, secondaryMat, [0, -0.125 * s, -0.05 * s], [0.90 * bulk * s, s, 0.96 * bulk * s], [0.40, 0, 0]);
            addPart(knee, SHARED_GEOS.shinLower, secondaryMat, [0, -0.32 * s, -0.12 * s], [0.82 * bulk * s, s, 0.88 * bulk * s], [0.30, 0, 0]);
            ankle.position.set(0, -0.43 * s, -0.14 * s);
            knee.add(ankle);
            addPart(ankle, SHARED_GEOS.ankleBall, secondaryMat, [0, 0, 0], [0.94 * bulk * s, 0.9 * s, 0.94 * bulk * s]);
            for (const tx of [-0.06, 0, 0.06]) {
              addPart(ankle, SHARED_GEOS.cone, fangMat, [tx * s, -0.02 * s, 0.11 * s], [0.045 * s, 0.21 * s, 0.045 * s], [Math.PI * 0.54, 0, 0]);
            }
          }
          root.add(hip);
          return { hip, knee, ankle };
        };
        leftLeg = makeMonsterLeg(-legX);
        rightLeg = makeMonsterLeg(legX);

        if (isRobed) {
          addPart(root, SHARED_GEOS.flaredRobe, primaryMat, [0, 0.05 * s, -0.04 * s], [sw * 0.90 * s, 0.98 * s, 0.82 * s], [0, Math.PI, 0]);
        }
      }

      // Upper body torso with per-archetype hunch angle (upright & limber for elves/seraphs/knights, hunched for goblins/trolls/imps!)
      const torsoPivot = new THREE.Group();
      torsoPivot.position.set(0, hipY, -0.04 * s);
      torsoPivot.rotation.x = traits.hunchAngle;
      root.add(torsoPivot);

      if (isSkulled) {
        addPart(torsoPivot, SHARED_GEOS.cyl, fangMat, [0, 0.30 * s, -0.04 * s], [0.075 * s, 0.60 * s, 0.075 * s]);
        for (let r = 0; r < 5; r++) {
          addPart(torsoPivot, SHARED_GEOS.torus, fangMat, [0, (0.13 + r * 0.095) * s, 0.02 * s], [0.30 * sw * s, 0.22 * s, 0.13 * s], [Math.PI / 2, 0, 0]);
        }
      } else {
        const isLitheEnemy =
          archetype === 'deepElfPyro' ||
          archetype === 'vampire' ||
          archetype === 'ashSeraph' ||
          archetype === 'saltGlassSeraph' ||
          archetype === 'cultAcolyte' ||
          archetype === 'paleStrider';
        addPart(
          torsoPivot,
          isLitheEnemy ? SHARED_GEOS.sculptedTorsoFemale : SHARED_GEOS.sculptedTorso,
          isBrute ? primaryMat : torsoWrapMat,
          [0, 0.29 * s, 0.04 * s],
          [sw * (isLitheEnemy ? 0.88 : isBrute ? 1.04 : 0.96) * s, 1.02 * s, (isLitheEnemy ? 0.82 : isBrute ? 0.92 * bulk : 0.84 * bulk) * s],
          [0, Math.PI, 0],
        );
        // Only hunched beast/brute archetypes get a dorsal hunchback hump
        if (traits.hunchAngle >= 0.22) {
          addPart(torsoPivot, SHARED_GEOS.sphere, secondaryMat, [0, 0.54 * s, -0.14 * s], [0.44 * sw * s, 0.36 * s, 0.40 * s]);
        } else if (archetype === 'deepElfPyro') {
          addPart(torsoPivot, SHARED_GEOS.cone, secondaryMat, [0, 0.54 * s, -0.04 * s], [0.38 * s, 0.36 * s, 0.30 * s], [Math.PI, 0, 0]);
          addPart(torsoPivot, SHARED_GEOS.octa, glowMat, [0, 0.38 * s, 0.19 * s], [0.095 * s, 0.24 * s, 0.075 * s]);
        } else if (archetype === 'magmaWarden') {
          addPart(torsoPivot, SHARED_GEOS.box, glowMat, [0, 0.34 * s, 0.22 * s], [0.30 * s, 0.34 * s, 0.08 * s]);
          for (let gx = -0.1; gx <= 0.11; gx += 0.1) {
            addPart(torsoPivot, SHARED_GEOS.box, steelMat, [gx * s, 0.34 * s, 0.27 * s], [0.03 * s, 0.36 * s, 0.04 * s]);
          }
        }
      }

      // Per-archetype dorsal silhouette (emberRings, ironBraziers, arcaneAstrolabe, ophanimRings, crystalSpires, boneCage, fungalPolyps, ironBannerSpikes, gildedSunRays, dorsalSpines, or none!)
      const backAnim = attachMonsterBackFeature(torsoPivot, traits.backFeature, s, sw, visageGeos, visageMats, addPart);

      // Shoulders tailored to silhouette
      for (const side of [-1, 1] as const) {
        if (archetype === 'deepElfPyro' || archetype === 'ashSeraph' || archetype === 'saltGlassSeraph') {
          addPart(torsoPivot, SHARED_GEOS.cone, trimMat, [side * 0.28 * sw * s, 0.56 * s, 0], [0.11 * s, 0.32 * s, 0.15 * s], [0, 0, -side * 1.1]);
        } else {
          addPart(torsoPivot, SHARED_GEOS.sphere, secondaryMat, [side * 0.28 * sw * s, 0.55 * s, 0.02 * s], [0.22 * bulk * s, 0.21 * s, 0.22 * bulk * s]);
          if (preset.spikedPauldrons || isBrute) {
            addPart(torsoPivot, SHARED_GEOS.cone, hornMat, [side * 0.40 * sw * s, 0.70 * s, -0.02 * s], [0.09 * s, 0.30 * s, 0.09 * s], [-0.2, 0, -side * 0.65]);
            addPart(torsoPivot, SHARED_GEOS.cone, trimMat, [side * 0.42 * sw * s, 0.55 * s, 0.1 * s], [0.075 * s, 0.22 * s, 0.075 * s], [0.4, 0, -side * 1.1]);
          }
        }
      }

      // Optional tail ONLY for tailed archetypes (imps, gnolls, gargoyles, fiends, gigaDread)
      let tailPivot: THREE.Group | null = null;
      if (traits.hasTail) {
        tailPivot = new THREE.Group();
        tailPivot.position.set(0, 0.08 * s, -0.20 * s);
        torsoPivot.add(tailPivot);
        addPart(tailPivot, SHARED_GEOS.taperCyl, primaryMat, [0, -0.08 * s, -0.28 * s], [0.10 * s, 0.62 * s, 0.10 * s], [-1.25, 0, 0]);
        if (traits.tailSpade) {
          addPart(tailPivot, SHARED_GEOS.octa, trimMat, [0, -0.18 * s, -0.66 * s], [0.16 * s, 0.075 * s, 0.24 * s]);
        } else {
          addPart(tailPivot, SHARED_GEOS.cone, hornMat, [0, -0.18 * s, -0.66 * s], [0.10 * s, 0.28 * s, 0.09 * s], [-1.5, 0, 0]);
        }
      }

      // Limber multi-part articulated arms scaled to archetype traits
      const shoulderX = 0.24 * sw * s;
      const armMat = isSkulled ? fangMat : primaryMat;
      const leftArm = buildArticulatedArm(-1, [-shoulderX, 0.52 * s, 0.06 * s], armMat, secondaryMat, skinMat, s * traits.armScale, bulk * 0.96, trimMat);
      const rightArm = buildArticulatedArm(1, [shoulderX, 0.52 * s, 0.06 * s], armMat, secondaryMat, skinMat, s * traits.armScale, bulk * 0.96, trimMat);
      leftArm.shoulder.rotation.z = 0.14;
      rightArm.shoulder.rotation.z = -0.14;
      if (traits.clawHands) {
        for (const hand of [leftArm.hand, rightArm.hand]) {
          for (const cx of [-0.048, 0, 0.048]) {
            addPart(hand, SHARED_GEOS.cone, fangMat, [cx * s, -0.14 * s, 0.04 * s], [0.03 * s, 0.20 * s, 0.03 * s], [Math.PI + 0.3, 0, 0]);
          }
        }
      } else if (archetype === 'deepElfPyro') {
        for (const hand of [leftArm.hand, rightArm.hand]) {
          addPart(hand, SHARED_GEOS.octa, glowMat, [0, -0.12 * s, 0.06 * s], [0.095 * s, 0.16 * s, 0.095 * s]);
        }
      }
      torsoPivot.add(leftArm.shoulder, rightArm.shoulder);

      if (preset.weapon && preset.weapon !== 'none') {
        rightArm.shoulder.rotation.x = -0.5;
        rightArm.elbow.rotation.x = -0.45;
        attachWeaponOrProp(
          rightArm.hand,
          preset.weapon,
          woodMat,
          steelMat,
          trimMat,
          preset.weapon === 'flameOrb' || archetype === 'deathKnight' || archetype === 'deepElfPyro' ? glowMat : undefined,
          s * (isBrute ? 1.28 : 1.08),
        );
        if (preset.weapon === 'shieldBlade') {
          leftArm.shoulder.rotation.x = -0.35;
          leftArm.elbow.rotation.x = -0.6;
          addPart(leftArm.elbow, SHARED_GEOS.box, trimMat, [-0.08 * s, -0.14 * s, 0.14 * s], [0.4 * s, 0.58 * s, 0.06 * s]);
          addPart(leftArm.elbow, SHARED_GEOS.cone, hornMat, [-0.08 * s, -0.14 * s, 0.24 * s], [0.12 * s, 0.24 * s, 0.12 * s], [Math.PI / 2, 0, 0]);
        }
      }

      // COMPLETELY UNIQUE PER-ARCHETYPE ALIEN / HELLISH / OTHERWORLDLY 3D HEAD SCULPTURE(S)!
      const heads: BuiltMonsterHead[] = [];
      const mountHead = (hx: number, hy: number, variantIdx: number) => {
        const built = buildAlienMonsterHead(traits.visage, s, visageGeos, visageMats, addPart, variantIdx);
        built.head.position.set(hx, hy, 0.12 * s);
        built.head.rotation.x = -traits.hunchAngle * 0.85;
        torsoPivot.add(built.head);
        heads.push(built);
      };
      if (preset.bodyPlan === 'twoHeadedBrute') {
        mountHead(-0.26 * s, 0.62 * s, 0);
        mountHead(0.26 * s, 0.62 * s, 1);
      } else {
        mountHead(0, 0.62 * s, 0);
      }

      // Articulated 3D Bat / Feather Wings ONLY for truly winged archetypes
      let leftWing: THREE.Group | null = null;
      let rightWing: THREE.Group | null = null;
      if (isWinged && preset.wings && preset.wings !== 'none') {
        leftWing = buildBatOrFeatherWing(-1, preset.wings, primaryMat, wingMemMat, s * 1.15);
        rightWing = buildBatOrFeatherWing(1, preset.wings, primaryMat, wingMemMat, s * 1.15);
        leftWing.position.set(-0.2 * s, 0.5 * s, -0.18 * s);
        rightWing.position.set(0.2 * s, 0.5 * s, -0.18 * s);
        torsoPivot.add(leftWing, rightWing);
      }

      animHook = (nowSec, state) => {
        const t = nowSec * 6.2 + state.phase;
        const moving = state.mode === 'move';
        const windup = state.mode === 'windup' || state.mode === 'cast';
        const swing = moving ? Math.sin(t) : 0;

        if (leftLeg && rightLeg) {
          leftLeg.hip.rotation.x = swing * 0.52;
          rightLeg.hip.rotation.x = -swing * 0.52;
          leftLeg.knee.rotation.x = moving ? Math.max(0, -swing) * 0.62 + 0.08 : 0.06;
          rightLeg.knee.rotation.x = moving ? Math.max(0, swing) * 0.62 + 0.08 : 0.06;
          leftLeg.ankle.rotation.x = -leftLeg.knee.rotation.x * 0.35;
          rightLeg.ankle.rotation.x = -rightLeg.knee.rotation.x * 0.35;
        }
        for (let i = 0; i < hoverTendrils.length; i++) {
          hoverTendrils[i].rotation.x = Math.sin(nowSec * 3.8 + state.phase + i * 1.4) * 0.28;
        }
        leftArm.shoulder.rotation.x = -0.32 - swing * 0.48 - (windup ? 0.85 : 0);
        rightArm.shoulder.rotation.x = -0.45 + swing * 0.48 - (windup ? 1.25 : 0);
        leftArm.elbow.rotation.x = -0.35 - (moving ? Math.max(0, swing) * 0.32 : 0) - (windup ? 0.35 : 0);
        rightArm.elbow.rotation.x = -0.45 - (moving ? Math.max(0, -swing) * 0.32 : 0) - (windup ? 0.45 : 0);
        leftArm.wrist.rotation.x = windup ? -0.35 : -swing * 0.16;
        rightArm.wrist.rotation.x = windup ? -0.42 : swing * 0.16;
        torsoPivot.position.y = hipY + (moving ? Math.abs(swing) * 0.06 * s : Math.sin(nowSec * 2.8 + state.phase) * 0.025 * s);
        torsoPivot.rotation.x = traits.hunchAngle + (windup ? 0.22 : 0);
        if (tailPivot) {
          tailPivot.rotation.y = Math.sin(nowSec * 4.2 + state.phase) * 0.42;
        }

        if (leftWing && rightWing) {
          const fl = Math.sin(nowSec * (moving || windup ? 7.6 : 4.2) + state.phase);
          leftWing.rotation.y = 0.25 + fl * 0.46;
          rightWing.rotation.y = -0.25 - fl * 0.46;
        }
        for (let i = 0; i < heads.length; i++) {
          heads[i].head.rotation.y = Math.sin(nowSec * 2.1 + state.phase + i * 2) * 0.2;
          if (heads[i].jaw) {
            heads[i].jaw!.rotation.x = windup ? 0.55 : 0.16 + Math.abs(Math.sin(nowSec * 3.4 + state.phase + i)) * 0.22;
          }
          heads[i].animateExtra?.(nowSec, state.phase + i * 1.7, windup);
        }
        backAnim?.(nowSec, state.phase, windup);
      };
    }
  }

  const animate = (nowSec: number, state: PsxActorAnimState) => {
    if (state.mode === 'dead') {
      const p = Math.max(0, Math.min(1, state.deathProgress ?? 1));
      root.rotation.x = -p * (Math.PI * 0.48);
      root.rotation.z = p * 0.14;
      root.position.y = 0.1 * p;
      return;
    }
    root.rotation.x = state.mode === 'hurt' ? -0.24 : 0;
    root.rotation.z = state.mode === 'hurt' ? 0.14 : 0;
    root.position.y = preset.hovering || state.flying ? 0.2 * s : 0;
    animHook(nowSec, state);
  };

  return {
    group,
    animate,
    setTint: mats.setTint,
    setEmissiveBoost: mats.setEmissiveBoost,
    dispose: () => {
      disposed = true;
      mats.dispose();
    },
  };
}
