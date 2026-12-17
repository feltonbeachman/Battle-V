import * as THREE from 'three';
import type { EnemyArchetype } from './types';

/**
 * 39 completely distinct, alien, hellish, and otherworldly 3D head/face sculptures
 * — one unique visage per Plan-J enemy archetype so NO two dungeon monsters ever
 * share the same face or generic beast snout.
 */
export type MonsterVisageId =
  | 'cinderMaskVeil'           // deepElfPyro
  | 'lampreyCyclopsImp'        // crimsonImp
  | 'tuskerIronJaw'            // orcWarrior
  | 'censerBellHead'           // orcPriest
  | 'triEyeConicalMask'        // orcWizard
  | 'needleNoseScuttler'       // goblin
  | 'ironCageSnout'            // hobgoblin
  | 'splitHyenaSkull'          // gnoll
  | 'crackedOssuarySkull'      // skeleton
  | 'elongatedMournerSkull'    // paleStrider
  | 'bloatMawCyclops'          // ogre
  | 'twinFusedMutant'          // twoHeadedOgre
  | 'mossStalkMandible'        // troll
  | 'basaltGeodeFace'          // deepTroll
  | 'blindfoldNailHood'        // cultAcolyte
  | 'manyEyedThroneMitre'      // cultHierophant
  | 'paleBatNosferatu'         // vampire
  | 'slitVisorCrownHelm'       // deathKnight
  | 'weepingIronMask'          // dreadCaptain
  | 'furnaceGrateHead'         // magmaWarden
  | 'chiseledCathedralGargoyle'// gargoyle
  | 'monolithRuneSlab'         // stoneGiant
  | 'volcanicCrownPyre'        // fireGiant
  | 'glacierCrystalPrism'      // frostGiant
  | 'gildedAstralAutomaton'    // vaultTitan
  | 'ophanimWheelHead'         // ashSeraph
  | 'shatteredPrismAngel'      // saltGlassSeraph
  | 'quadHornHellBaron'        // brimstoneFiend
  | 'frostMantisFiend'         // iceFiend
  | 'hoodedIronGuillotine'     // abyssalExecutioner
  | 'abyssalSplitMawLord'      // gigaDread
  | 'voidHollowShroud'         // wraith
  | 'splitPorcelainSaint'      // hollowSaint
  | 'plagueBeakOssuary'        // necromancer
  | 'pharaohReliquarySkull'    // ancientLich
  | 'obsidianObeliskSkull'     // obsidianLich
  | 'flayedTriMaskTotem'       // redTransmigrant
  | 'blackHoleEclipseCrown'    // voidSovereign
  | 'briarWitchLantern'        // swampHag
  | 'thornyStagBarkMask'       // spriggan
  | 'bileHivePustuleHead';     // plagueColossus

export type MonsterBackFeature =
  | 'none'
  | 'emberRings'
  | 'ironBraziers'
  | 'arcaneAstrolabe'
  | 'ophanimRings'
  | 'crystalSpires'
  | 'boneCage'
  | 'fungalPolyps'
  | 'ironBannerSpikes'
  | 'gildedSunRays'
  | 'dorsalSpines';

export type MonsterLegStyle = 'digitigrade' | 'armoredPillar' | 'spindlyStilt' | 'hoverTail';

export interface MonsterBodyTraits {
  visage: MonsterVisageId;
  hunchAngle: number;
  hasTail: boolean;
  tailSpade: boolean;
  backFeature: MonsterBackFeature;
  legStyle: MonsterLegStyle;
  shoulderScale: number;
  armScale: number;
  clawHands: boolean;
}

const ARCHETYPE_BODY_TRAITS: Partial<Record<EnemyArchetype, MonsterBodyTraits>> = {
  deepElfPyro: {
    visage: 'cinderMaskVeil',
    hunchAngle: 0.04,
    hasTail: false,
    tailSpade: false,
    backFeature: 'emberRings',
    legStyle: 'spindlyStilt',
    shoulderScale: 0.96,
    armScale: 1.06,
    clawHands: false,
  },
  crimsonImp: {
    visage: 'lampreyCyclopsImp',
    hunchAngle: 0.34,
    hasTail: true,
    tailSpade: true,
    backFeature: 'dorsalSpines',
    legStyle: 'digitigrade',
    shoulderScale: 0.88,
    armScale: 1.24,
    clawHands: true,
  },
  orcWarrior: {
    visage: 'tuskerIronJaw',
    hunchAngle: 0.16,
    hasTail: false,
    tailSpade: false,
    backFeature: 'ironBannerSpikes',
    legStyle: 'armoredPillar',
    shoulderScale: 1.38,
    armScale: 1.12,
    clawHands: false,
  },
  orcPriest: {
    visage: 'censerBellHead',
    hunchAngle: 0.14,
    hasTail: false,
    tailSpade: false,
    backFeature: 'ironBraziers',
    legStyle: 'armoredPillar',
    shoulderScale: 1.12,
    armScale: 1.06,
    clawHands: false,
  },
  orcWizard: {
    visage: 'triEyeConicalMask',
    hunchAngle: 0.24,
    hasTail: false,
    tailSpade: false,
    backFeature: 'arcaneAstrolabe',
    legStyle: 'spindlyStilt',
    shoulderScale: 0.98,
    armScale: 1.14,
    clawHands: true,
  },
  goblin: {
    visage: 'needleNoseScuttler',
    hunchAngle: 0.44,
    hasTail: false,
    tailSpade: false,
    backFeature: 'none',
    legStyle: 'spindlyStilt',
    shoulderScale: 0.84,
    armScale: 1.18,
    clawHands: true,
  },
  hobgoblin: {
    visage: 'ironCageSnout',
    hunchAngle: 0.22,
    hasTail: false,
    tailSpade: false,
    backFeature: 'ironBannerSpikes',
    legStyle: 'armoredPillar',
    shoulderScale: 1.26,
    armScale: 1.1,
    clawHands: false,
  },
  gnoll: {
    visage: 'splitHyenaSkull',
    hunchAngle: 0.38,
    hasTail: true,
    tailSpade: false,
    backFeature: 'dorsalSpines',
    legStyle: 'digitigrade',
    shoulderScale: 1.1,
    armScale: 1.16,
    clawHands: true,
  },
  skeleton: {
    visage: 'crackedOssuarySkull',
    hunchAngle: 0.12,
    hasTail: false,
    tailSpade: false,
    backFeature: 'boneCage',
    legStyle: 'spindlyStilt',
    shoulderScale: 0.92,
    armScale: 1.08,
    clawHands: false,
  },
  paleStrider: {
    visage: 'elongatedMournerSkull',
    hunchAngle: 0.08,
    hasTail: false,
    tailSpade: false,
    backFeature: 'boneCage',
    legStyle: 'spindlyStilt',
    shoulderScale: 0.86,
    armScale: 1.32,
    clawHands: true,
  },
  ogre: {
    visage: 'bloatMawCyclops',
    hunchAngle: 0.24,
    hasTail: false,
    tailSpade: false,
    backFeature: 'none',
    legStyle: 'armoredPillar',
    shoulderScale: 1.56,
    armScale: 1.28,
    clawHands: false,
  },
  twoHeadedOgre: {
    visage: 'twinFusedMutant',
    hunchAngle: 0.26,
    hasTail: false,
    tailSpade: false,
    backFeature: 'none',
    legStyle: 'armoredPillar',
    shoulderScale: 1.62,
    armScale: 1.28,
    clawHands: false,
  },
  troll: {
    visage: 'mossStalkMandible',
    hunchAngle: 0.36,
    hasTail: false,
    tailSpade: false,
    backFeature: 'fungalPolyps',
    legStyle: 'digitigrade',
    shoulderScale: 1.44,
    armScale: 1.34,
    clawHands: true,
  },
  deepTroll: {
    visage: 'basaltGeodeFace',
    hunchAngle: 0.28,
    hasTail: false,
    tailSpade: false,
    backFeature: 'crystalSpires',
    legStyle: 'armoredPillar',
    shoulderScale: 1.52,
    armScale: 1.26,
    clawHands: true,
  },
  cultAcolyte: {
    visage: 'blindfoldNailHood',
    hunchAngle: 0.14,
    hasTail: false,
    tailSpade: false,
    backFeature: 'none',
    legStyle: 'spindlyStilt',
    shoulderScale: 0.96,
    armScale: 1.06,
    clawHands: false,
  },
  cultHierophant: {
    visage: 'manyEyedThroneMitre',
    hunchAngle: 0.05,
    hasTail: false,
    tailSpade: false,
    backFeature: 'arcaneAstrolabe',
    legStyle: 'hoverTail',
    shoulderScale: 1.18,
    armScale: 1.15,
    clawHands: false,
  },
  vampire: {
    visage: 'paleBatNosferatu',
    hunchAngle: 0.06,
    hasTail: false,
    tailSpade: false,
    backFeature: 'boneCage',
    legStyle: 'spindlyStilt',
    shoulderScale: 1.02,
    armScale: 1.22,
    clawHands: true,
  },
  deathKnight: {
    visage: 'slitVisorCrownHelm',
    hunchAngle: 0.06,
    hasTail: false,
    tailSpade: false,
    backFeature: 'boneCage',
    legStyle: 'armoredPillar',
    shoulderScale: 1.34,
    armScale: 1.12,
    clawHands: false,
  },
  dreadCaptain: {
    visage: 'weepingIronMask',
    hunchAngle: 0.08,
    hasTail: false,
    tailSpade: false,
    backFeature: 'ironBannerSpikes',
    legStyle: 'armoredPillar',
    shoulderScale: 1.32,
    armScale: 1.1,
    clawHands: false,
  },
  magmaWarden: {
    visage: 'furnaceGrateHead',
    hunchAngle: 0.12,
    hasTail: false,
    tailSpade: false,
    backFeature: 'ironBraziers',
    legStyle: 'armoredPillar',
    shoulderScale: 1.42,
    armScale: 1.16,
    clawHands: false,
  },
  gargoyle: {
    visage: 'chiseledCathedralGargoyle',
    hunchAngle: 0.34,
    hasTail: true,
    tailSpade: true,
    backFeature: 'dorsalSpines',
    legStyle: 'digitigrade',
    shoulderScale: 1.18,
    armScale: 1.2,
    clawHands: true,
  },
  stoneGiant: {
    visage: 'monolithRuneSlab',
    hunchAngle: 0.06,
    hasTail: false,
    tailSpade: false,
    backFeature: 'none',
    legStyle: 'armoredPillar',
    shoulderScale: 1.62,
    armScale: 1.24,
    clawHands: false,
  },
  fireGiant: {
    visage: 'volcanicCrownPyre',
    hunchAngle: 0.12,
    hasTail: false,
    tailSpade: false,
    backFeature: 'emberRings',
    legStyle: 'armoredPillar',
    shoulderScale: 1.56,
    armScale: 1.22,
    clawHands: false,
  },
  frostGiant: {
    visage: 'glacierCrystalPrism',
    hunchAngle: 0.1,
    hasTail: false,
    tailSpade: false,
    backFeature: 'crystalSpires',
    legStyle: 'armoredPillar',
    shoulderScale: 1.54,
    armScale: 1.22,
    clawHands: true,
  },
  vaultTitan: {
    visage: 'gildedAstralAutomaton',
    hunchAngle: 0.04,
    hasTail: false,
    tailSpade: false,
    backFeature: 'gildedSunRays',
    legStyle: 'armoredPillar',
    shoulderScale: 1.58,
    armScale: 1.2,
    clawHands: false,
  },
  ashSeraph: {
    visage: 'ophanimWheelHead',
    hunchAngle: 0.0,
    hasTail: false,
    tailSpade: false,
    backFeature: 'ophanimRings',
    legStyle: 'hoverTail',
    shoulderScale: 1.06,
    armScale: 1.14,
    clawHands: false,
  },
  saltGlassSeraph: {
    visage: 'shatteredPrismAngel',
    hunchAngle: 0.0,
    hasTail: false,
    tailSpade: false,
    backFeature: 'crystalSpires',
    legStyle: 'hoverTail',
    shoulderScale: 1.04,
    armScale: 1.12,
    clawHands: false,
  },
  brimstoneFiend: {
    visage: 'quadHornHellBaron',
    hunchAngle: 0.26,
    hasTail: true,
    tailSpade: true,
    backFeature: 'dorsalSpines',
    legStyle: 'digitigrade',
    shoulderScale: 1.42,
    armScale: 1.24,
    clawHands: true,
  },
  iceFiend: {
    visage: 'frostMantisFiend',
    hunchAngle: 0.24,
    hasTail: true,
    tailSpade: false,
    backFeature: 'crystalSpires',
    legStyle: 'digitigrade',
    shoulderScale: 1.24,
    armScale: 1.28,
    clawHands: true,
  },
  abyssalExecutioner: {
    visage: 'hoodedIronGuillotine',
    hunchAngle: 0.08,
    hasTail: false,
    tailSpade: false,
    backFeature: 'ironBannerSpikes',
    legStyle: 'armoredPillar',
    shoulderScale: 1.44,
    armScale: 1.18,
    clawHands: false,
  },
  gigaDread: {
    visage: 'abyssalSplitMawLord',
    hunchAngle: 0.22,
    hasTail: true,
    tailSpade: true,
    backFeature: 'dorsalSpines',
    legStyle: 'digitigrade',
    shoulderScale: 1.58,
    armScale: 1.32,
    clawHands: true,
  },
  wraith: {
    visage: 'voidHollowShroud',
    hunchAngle: 0.14,
    hasTail: false,
    tailSpade: false,
    backFeature: 'none',
    legStyle: 'hoverTail',
    shoulderScale: 1.0,
    armScale: 1.24,
    clawHands: true,
  },
  hollowSaint: {
    visage: 'splitPorcelainSaint',
    hunchAngle: 0.04,
    hasTail: false,
    tailSpade: false,
    backFeature: 'ophanimRings',
    legStyle: 'hoverTail',
    shoulderScale: 1.0,
    armScale: 1.16,
    clawHands: false,
  },
  necromancer: {
    visage: 'plagueBeakOssuary',
    hunchAngle: 0.16,
    hasTail: false,
    tailSpade: false,
    backFeature: 'boneCage',
    legStyle: 'hoverTail',
    shoulderScale: 1.02,
    armScale: 1.18,
    clawHands: true,
  },
  ancientLich: {
    visage: 'pharaohReliquarySkull',
    hunchAngle: 0.06,
    hasTail: false,
    tailSpade: false,
    backFeature: 'gildedSunRays',
    legStyle: 'hoverTail',
    shoulderScale: 1.08,
    armScale: 1.2,
    clawHands: true,
  },
  obsidianLich: {
    visage: 'obsidianObeliskSkull',
    hunchAngle: 0.06,
    hasTail: false,
    tailSpade: false,
    backFeature: 'crystalSpires',
    legStyle: 'hoverTail',
    shoulderScale: 1.08,
    armScale: 1.2,
    clawHands: true,
  },
  redTransmigrant: {
    visage: 'flayedTriMaskTotem',
    hunchAngle: 0.08,
    hasTail: false,
    tailSpade: false,
    backFeature: 'ironBraziers',
    legStyle: 'hoverTail',
    shoulderScale: 1.12,
    armScale: 1.2,
    clawHands: true,
  },
  voidSovereign: {
    visage: 'blackHoleEclipseCrown',
    hunchAngle: 0.0,
    hasTail: false,
    tailSpade: false,
    backFeature: 'ophanimRings',
    legStyle: 'hoverTail',
    shoulderScale: 1.24,
    armScale: 1.28,
    clawHands: true,
  },
  swampHag: {
    visage: 'briarWitchLantern',
    hunchAngle: 0.22,
    hasTail: false,
    tailSpade: false,
    backFeature: 'fungalPolyps',
    legStyle: 'spindlyStilt',
    shoulderScale: 1.0,
    armScale: 1.22,
    clawHands: true,
  },
  spriggan: {
    visage: 'thornyStagBarkMask',
    hunchAngle: 0.12,
    hasTail: false,
    tailSpade: false,
    backFeature: 'none',
    legStyle: 'spindlyStilt',
    shoulderScale: 0.94,
    armScale: 1.16,
    clawHands: true,
  },
  plagueColossus: {
    visage: 'bileHivePustuleHead',
    hunchAngle: 0.24,
    hasTail: false,
    tailSpade: false,
    backFeature: 'fungalPolyps',
    legStyle: 'armoredPillar',
    shoulderScale: 1.54,
    armScale: 1.28,
    clawHands: true,
  },
};

const DEFAULT_TRAITS: MonsterBodyTraits = {
  visage: 'quadHornHellBaron',
  hunchAngle: 0.22,
  hasTail: false,
  tailSpade: false,
  backFeature: 'dorsalSpines',
  legStyle: 'digitigrade',
  shoulderScale: 1.14,
  armScale: 1.14,
  clawHands: true,
};

export function getMonsterBodyTraits(archetype: EnemyArchetype): MonsterBodyTraits {
  return ARCHETYPE_BODY_TRAITS[archetype] ?? DEFAULT_TRAITS;
}

export function getMonsterVisageId(archetype: EnemyArchetype): MonsterVisageId {
  return getMonsterBodyTraits(archetype).visage;
}

export interface VisageGeoBank {
  box: THREE.BufferGeometry;
  cyl: THREE.BufferGeometry;
  taperCyl: THREE.BufferGeometry;
  cone: THREE.BufferGeometry;
  sphere: THREE.BufferGeometry;
  hiSphere: THREE.BufferGeometry;
  octa: THREE.BufferGeometry;
  torus: THREE.BufferGeometry;
  hoodCowl: THREE.BufferGeometry;
  mitre: THREE.BufferGeometry;
  facelessHead: THREE.BufferGeometry;
}

export interface VisageMatBank {
  primary: THREE.Material;
  secondary: THREE.Material;
  trim: THREE.Material;
  skin: THREE.Material;
  steel: THREE.Material;
  glow: THREE.Material;
  fang: THREE.Material;
  mawVoid: THREE.Material;
  horn: THREE.Material;
}

export type AddPartFn = (
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number],
  scale?: [number, number, number],
  rot?: [number, number, number],
) => THREE.Mesh;

export interface BuiltMonsterHead {
  head: THREE.Group;
  jaw: THREE.Group | null;
  animateExtra?: (nowSec: number, phase: number, windup: boolean) => void;
}

// ---------------------------------------------------------------------------
// Higher-Polygon Sculpted Organic Head, Muzzle, Ear, Brow, Jaw & Horn Geometries
// Cached once so every monster head has true sculpted contours (ZERO tube-on-a-cube!)
// ---------------------------------------------------------------------------

function makeExtrudedContour(
  pts: [number, number][],
  depth: number,
  bevelThickness: number,
  bevelSize: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function makeTaperedCurvedHornGeo(
  knots: Array<[number, number, number, number]>,
  tubularSegs = 12,
  radialSegs = 7,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(knots.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, p);
    const fIdx = t * (knots.length - 1);
    const k0 = Math.min(knots.length - 1, Math.floor(fIdx));
    const k1 = Math.min(knots.length - 1, k0 + 1);
    const frac = fIdx - k0;
    const radius = knots[k0][3] * (1 - frac) + knots[k1][3] * frac;
    n.copy(frames.normals[i]);
    b.copy(frames.binormals[i]);

    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const vx = p.x + radius * (ca * n.x + sa * b.x);
      const vy = p.y + radius * (ca * n.y + sa * b.y);
      const vz = p.z + radius * (ca * n.z + sa * b.z);
      positions.push(vx, vy, vz);
      uvs.push(j / radialSegs, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const bIdx = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, bIdx, d, bIdx, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const VISAGE_SCULPTS = {
  // Smooth organic tapered canine/predator cranium (12 radial segments, rounded dome -> sloped forehead -> zygomatic cheeks)
  predatorCranium: (() => {
    const pts = [
      new THREE.Vector2(0.001, -0.15),
      new THREE.Vector2(0.11, -0.13),
      new THREE.Vector2(0.165, -0.05),
      new THREE.Vector2(0.185, 0.03),
      new THREE.Vector2(0.168, 0.11),
      new THREE.Vector2(0.125, 0.17),
      new THREE.Vector2(0.055, 0.2),
      new THREE.Vector2(0.001, 0.21),
    ];
    const g = new THREE.LatheGeometry(pts, 12);
    g.computeVertexNormals();
    return g;
  })(),

  // Sculpted beveled predator snout bridge (profiled from side, rotated so it tapers forward along +Z!)
  // X = forward length (+Z after rotY -PI/2), Y = height (sloping brow down to tip)
  predatorSnout: (() => {
    const g = makeExtrudedContour(
      [
        [0.0, -0.045],
        [0.24, -0.038],
        [0.28, -0.005],
        [0.26, 0.042],
        [0.14, 0.068],
        [0.0, 0.095],
      ],
      0.13,
      0.028,
      0.024,
    );
    g.rotateY(-Math.PI / 2);
    g.computeVertexNormals();
    return g;
  })(),

  // Sculpted contoured lower jaw / mandible (slender tapered side-profile extruded with bevel)
  sculptedJaw: (() => {
    const g = makeExtrudedContour(
      [
        [0.0, 0.015],
        [0.22, 0.01],
        [0.25, -0.025],
        [0.16, -0.055],
        [0.02, -0.05],
      ],
      0.11,
      0.018,
      0.016,
    );
    g.rotateY(-Math.PI / 2);
    g.computeVertexNormals();
    return g;
  })(),

  // Furrowed scowling heavy brow ridge (arched V-crest)
  browRidge: makeExtrudedContour(
    [
      [-0.17, 0.01],
      [-0.08, 0.055],
      [0.0, 0.022],
      [0.08, 0.055],
      [0.17, 0.01],
      [0.13, -0.028],
      [0.0, -0.035],
      [-0.13, -0.028],
    ],
    0.075,
    0.018,
    0.015,
  ),

  // Contoured pointed beast/hyena/bat ear with swept outer curve & natural taper
  pointedEar: makeExtrudedContour(
    [
      [-0.065, 0.0],
      [0.065, 0.0],
      [0.082, 0.11],
      [0.048, 0.24],
      [0.004, 0.34],
      [-0.045, 0.22],
      [-0.072, 0.1],
    ],
    0.022,
    0.012,
    0.01,
  ),

  // Wide gremlin/bat wing-ear silhouette
  gremlinEar: makeExtrudedContour(
    [
      [0.0, -0.045],
      [0.14, -0.035],
      [0.34, 0.02],
      [0.42, 0.075],
      [0.28, 0.095],
      [0.11, 0.065],
      [0.0, 0.045],
    ],
    0.02,
    0.01,
    0.009,
  ),

  // Curved sweeping horn (curves out, back, and upward — mirror with scale.x = -1!)
  curvedDemonHorn: makeTaperedCurvedHornGeo(
    [
      [0.0, 0.0, 0.0, 0.055],
      [0.09, 0.08, -0.03, 0.044],
      [0.17, 0.19, -0.09, 0.032],
      [0.21, 0.32, -0.11, 0.019],
      [0.18, 0.43, -0.05, 0.005],
    ],
    12,
    7,
  ),

  // Forward-curling ram/imp/boar tusk horn (curves out then hooks upward-forward!)
  curvedTusk: makeTaperedCurvedHornGeo(
    [
      [0.0, 0.0, 0.0, 0.036],
      [0.04, 0.04, 0.05, 0.029],
      [0.06, 0.12, 0.08, 0.02],
      [0.04, 0.21, 0.05, 0.006],
    ],
    10,
    6,
  ),

  // Curved hooked goblin/vulture beak-nose
  hookedNose: makeTaperedCurvedHornGeo(
    [
      [0.0, 0.0, 0.0, 0.042],
      [0.0, 0.01, 0.09, 0.032],
      [0.0, -0.02, 0.18, 0.02],
      [0.0, -0.08, 0.24, 0.007],
    ],
    9,
    6,
  ),

  // Curved iron face-mask visor plate (arched shield profile for orcs/hobgoblins)
  ironVisorPlate: makeExtrudedContour(
    [
      [-0.18, -0.05],
      [-0.14, 0.09],
      [0.0, 0.125],
      [0.14, 0.09],
      [0.18, -0.05],
      [0.09, -0.09],
      [0.0, -0.06],
      [-0.09, -0.09],
    ],
    0.055,
    0.016,
    0.014,
  ),
};

/**
 * Sculpts a completely distinct alien, hellish, or otherworldly 3D head/face for the given visage ID.
 */
export function buildAlienMonsterHead(
  visage: MonsterVisageId,
  s: number,
  geos: VisageGeoBank,
  mats: VisageMatBank,
  addPart: AddPartFn,
  variantIndex = 0,
): BuiltMonsterHead {
  const hp = new THREE.Group();
  let jaw: THREE.Group | null = null;
  let animateExtra: ((nowSec: number, phase: number, windup: boolean) => void) | undefined;

  switch (visage) {
    // 1. DEEP ELF PYRO — Smooth porcelain-obsidian diamond ash-mask, vertical burning slit-visor, swept curved crystal horns, orbiting ember shards
    case 'cinderMaskVeil': {
      addPart(hp, geos.facelessHead, mats.primary, [0, 0.2 * s, 0], [1.05 * s, 1.38 * s, 0.96 * s]);
      // Sculpted angular obsidian-violet visor-mask blending seamlessly with body armor
      addPart(hp, VISAGE_SCULPTS.ironVisorPlate, mats.primary, [0, 0.22 * s, 0.1 * s], [0.85 * s, 1.45 * s, 0.9 * s]);
      // Vertical glowing molten slit-visor (NO eyes, NO mouth — pure alien mask!)
      addPart(hp, geos.box, mats.mawVoid, [0, 0.21 * s, 0.155 * s], [0.05 * s, 0.27 * s, 0.035 * s]);
      addPart(hp, geos.box, mats.glow, [0, 0.21 * s, 0.172 * s], [0.026 * s, 0.23 * s, 0.028 * s]);
      // Swept curved twin crystal antlers + contoured elfin ear-blades
      for (const side of [-1, 1] as const) {
        addPart(hp, VISAGE_SCULPTS.curvedDemonHorn, mats.trim, [side * 0.09 * s, 0.34 * s, -0.02 * s], [side * 0.9 * s, 1.15 * s, 0.95 * s], [-0.25, 0, 0]);
        addPart(hp, VISAGE_SCULPTS.pointedEar, mats.primary, [side * 0.13 * s, 0.22 * s, -0.02 * s], [0.68 * s, 0.95 * s, 0.85 * s], [-0.3, 0, -side * 1.18]);
      }
      // Orbiting volcanic ember-crown ring!
      const orbit = new THREE.Group();
      orbit.position.set(0, 0.42 * s, 0);
      hp.add(orbit);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        addPart(orbit, geos.octa, i % 2 === 0 ? mats.glow : mats.trim, [Math.cos(a) * 0.27 * s, 0, Math.sin(a) * 0.27 * s], [0.06 * s, 0.11 * s, 0.06 * s]);
      }
      animateExtra = (nowSec, phase, windup) => {
        orbit.rotation.y = nowSec * (windup ? 5.2 : 2.1) + phase;
        orbit.rotation.z = Math.sin(nowSec * 2.4 + phase) * 0.18;
      };
      break;
    }

    // 2. CRIMSON IMP — Body-matched scaled cranium, sculpted fleshy brow & giant bulging cyclops eye, circular lamprey needle-teeth maw, curved ram horns & sculpted bat ears
    case 'lampreyCyclopsImp': {
      addPart(hp, VISAGE_SCULPTS.predatorCranium, mats.primary, [0, 0.2 * s, 0.01 * s], [1.08 * s, 1.04 * s, 1.08 * s]);
      addPart(hp, VISAGE_SCULPTS.browRidge, mats.secondary, [0, 0.34 * s, 0.14 * s], [1.05 * s, 1.05 * s, 1.0 * s]);
      // Huge bulging cyclops eye right in the center of the forehead with fleshy socket rim!
      addPart(hp, geos.torus, mats.secondary, [0, 0.26 * s, 0.165 * s], [0.22 * s, 0.21 * s, 0.18 * s]);
      addPart(hp, geos.sphere, mats.mawVoid, [0, 0.26 * s, 0.16 * s], [0.18 * s, 0.17 * s, 0.1 * s]);
      addPart(hp, geos.sphere, mats.glow, [0, 0.26 * s, 0.195 * s], [0.13 * s, 0.13 * s, 0.08 * s]);
      addPart(hp, geos.box, mats.mawVoid, [0, 0.26 * s, 0.23 * s], [0.028 * s, 0.11 * s, 0.03 * s]);
      // Flared circular gaping lamprey mouth ring packed with inward-pointing needle teeth!
      addPart(hp, geos.torus, mats.primary, [0, 0.07 * s, 0.165 * s], [0.24 * s, 0.24 * s, 0.26 * s]);
      addPart(hp, geos.cyl, mats.mawVoid, [0, 0.07 * s, 0.16 * s], [0.21 * s, 0.12 * s, 0.21 * s], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addPart(hp, geos.cone, mats.fang, [Math.cos(a) * 0.085 * s, 0.07 * s + Math.sin(a) * 0.082 * s, 0.215 * s], [0.026 * s, 0.095 * s, 0.026 * s], [Math.PI / 2, 0, a + Math.PI / 2]);
      }
      // Sculpted crimson bat-ears & curved devil horns!
      for (const side of [-1, 1] as const) {
        addPart(hp, VISAGE_SCULPTS.gremlinEar, mats.primary, [side * 0.15 * s, 0.22 * s, -0.02 * s], [side * 0.85 * s, 1.05 * s, 0.9 * s], [0, -side * 0.25, side * 0.18]);
        addPart(hp, VISAGE_SCULPTS.curvedDemonHorn, mats.horn, [side * 0.08 * s, 0.34 * s, 0.03 * s], [side * 0.82 * s, 0.82 * s, 0.82 * s], [0.45, 0, 0]);
      }
      break;
    }

    // 3. ORC WARRIOR — Sculpted armored war-cranium, contoured riveted iron battle-mask, sculpted jaw with curved ivory boar tusks & iron crest
    case 'tuskerIronJaw': {
      addPart(hp, VISAGE_SCULPTS.predatorCranium, mats.skin, [0, 0.18 * s, 0.01 * s], [1.14 * s, 1.02 * s, 1.05 * s]);
      // Heavy domed iron helm-cap matching body armor + contoured riveted iron battle-mask!
      addPart(hp, geos.hiSphere, mats.primary, [0, 0.31 * s, -0.01 * s], [0.42 * s, 0.28 * s, 0.4 * s]);
      addPart(hp, VISAGE_SCULPTS.ironVisorPlate, mats.steel, [0, 0.24 * s, 0.165 * s], [1.12 * s, 0.95 * s, 1.0 * s]);
      // 3 Asymmetric blazing slit eyes peering through recessed visor slots
      addPart(hp, geos.box, mats.glow, [-0.095 * s, 0.255 * s, 0.215 * s], [0.078 * s, 0.028 * s, 0.02 * s], [0, 0, -0.18]);
      addPart(hp, geos.box, mats.glow, [0.095 * s, 0.255 * s, 0.215 * s], [0.078 * s, 0.028 * s, 0.02 * s], [0, 0, 0.18]);
      addPart(hp, geos.octa, mats.glow, [0, 0.305 * s, 0.215 * s], [0.048 * s, 0.048 * s, 0.025 * s]);
      // Spiked central iron war-crest mohawk
      for (let i = 0; i < 4; i++) {
        addPart(hp, geos.cone, mats.steel, [0, (0.4 + (i === 1 ? 0.05 : 0)) * s, (0.09 - i * 0.1) * s], [0.06 * s, 0.2 * s, 0.085 * s], [-0.2 * i, 0, 0]);
      }
      // Sculpted heavy underslung orc jaw with TWO MASSIVE curved ivory boar-tusks!
      jaw = new THREE.Group();
      jaw.position.set(0, 0.06 * s, 0.04 * s);
      hp.add(jaw);
      addPart(jaw, VISAGE_SCULPTS.sculptedJaw, mats.skin, [0, 0.0, 0.02 * s], [1.45 * s, 1.25 * s, 0.95 * s]);
      addPart(jaw, geos.box, mats.mawVoid, [0, 0.015 * s, 0.16 * s], [0.22 * s, 0.045 * s, 0.08 * s]);
      for (const side of [-1, 1] as const) {
        addPart(jaw, VISAGE_SCULPTS.curvedTusk, mats.fang, [side * 0.125 * s, 0.01 * s, 0.16 * s], [side * 1.15 * s, 1.25 * s, 1.15 * s]);
      }
      break;
    }

    // 4. ORC PRIEST — Swinging hollow iron blood-censer cage head glowing with crimson fire inside + dangling chains + split bishop spire
    case 'censerBellHead': {
      addPart(hp, geos.octa, mats.glow, [0, 0.22 * s, 0.02 * s], [0.22 * s, 0.26 * s, 0.22 * s]);
      addPart(hp, geos.cyl, mats.steel, [0, 0.37 * s, 0.02 * s], [0.34 * s, 0.07 * s, 0.34 * s]);
      addPart(hp, geos.cyl, mats.steel, [0, 0.06 * s, 0.02 * s], [0.32 * s, 0.07 * s, 0.32 * s]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(hp, geos.cyl, mats.primary, [Math.cos(a) * 0.15 * s, 0.22 * s, 0.02 * s + Math.sin(a) * 0.15 * s], [0.036 * s, 0.32 * s, 0.036 * s]);
      }
      addPart(hp, geos.cone, mats.primary, [-0.08 * s, 0.56 * s, 0], [0.16 * s, 0.42 * s, 0.18 * s], [0, 0, 0.14]);
      addPart(hp, geos.cone, mats.primary, [0.08 * s, 0.56 * s, 0], [0.16 * s, 0.42 * s, 0.18 * s], [0, 0, -0.14]);
      for (const cx of [-0.09, 0, 0.09]) {
        addPart(hp, geos.box, mats.trim, [cx * s, -0.08 * s, 0.12 * s], [0.03 * s, 0.24 * s, 0.03 * s]);
      }
      break;
    }

    // 5. ORC WIZARD — Tall crooked needle-hood shroud with 3 vertically stacked cyan alien eyes + spinning brass astrolabe halo
    case 'triEyeConicalMask': {
      addPart(hp, geos.cone, mats.primary, [0, 0.38 * s, -0.02 * s], [0.42 * s, 0.78 * s, 0.44 * s], [-0.18, 0, 0.14]);
      addPart(hp, geos.hiSphere, mats.mawVoid, [0, 0.18 * s, 0.11 * s], [0.22 * s, 0.28 * s, 0.16 * s]);
      for (let i = 0; i < 3; i++) {
        addPart(hp, geos.octa, mats.glow, [0, (0.09 + i * 0.09) * s, 0.205 * s], [0.068 * s, 0.042 * s, 0.03 * s]);
      }
      const astro = new THREE.Group();
      astro.position.set(0, 0.36 * s, 0);
      hp.add(astro);
      addPart(astro, geos.torus, mats.trim, [0, 0, 0], [0.48 * s, 0.48 * s, 0.1 * s], [Math.PI / 3, 0, 0]);
      animateExtra = (nowSec, phase) => {
        astro.rotation.y = nowSec * 1.9 + phase;
        astro.rotation.x = Math.sin(nowSec * 1.3 + phase) * 0.4;
      };
      break;
    }

    // 6. GOBLIN — Body-matched sculpted gaunt cranium, curved hooked gremlin nose, contoured flapping wing-ears, heavy scowl brow & crooked fang grin
    case 'needleNoseScuttler': {
      addPart(hp, VISAGE_SCULPTS.predatorCranium, mats.primary, [0, 0.17 * s, 0], [1.05 * s, 0.92 * s, 1.02 * s]);
      addPart(hp, VISAGE_SCULPTS.browRidge, mats.secondary, [0, 0.27 * s, 0.145 * s], [0.95 * s, 0.9 * s, 0.9 * s]);
      // Sculpted hooked curved goblin nose (NOT a plain cone!)
      addPart(hp, VISAGE_SCULPTS.hookedNose, mats.primary, [0, 0.18 * s, 0.14 * s], [1.05 * s, 1.05 * s, 1.15 * s]);
      // Bulging lopsided bug-eyes framed in recessed sockets
      addPart(hp, geos.sphere, mats.mawVoid, [-0.095 * s, 0.22 * s, 0.135 * s], [0.115 * s, 0.115 * s, 0.08 * s]);
      addPart(hp, geos.sphere, mats.mawVoid, [0.095 * s, 0.205 * s, 0.135 * s], [0.095 * s, 0.095 * s, 0.075 * s]);
      addPart(hp, geos.sphere, mats.glow, [-0.095 * s, 0.22 * s, 0.155 * s], [0.095 * s, 0.095 * s, 0.075 * s]);
      addPart(hp, geos.sphere, mats.glow, [0.095 * s, 0.205 * s, 0.155 * s], [0.078 * s, 0.078 * s, 0.07 * s]);
      addPart(hp, geos.sphere, mats.mawVoid, [-0.095 * s, 0.22 * s, 0.195 * s], [0.036 * s, 0.036 * s, 0.03 * s]);
      addPart(hp, geos.sphere, mats.mawVoid, [0.095 * s, 0.205 * s, 0.19 * s], [0.032 * s, 0.032 * s, 0.03 * s]);
      // Wide contoured flapping gremlin ears matching body color!
      for (const side of [-1, 1] as const) {
        addPart(hp, VISAGE_SCULPTS.gremlinEar, mats.primary, [side * 0.14 * s, 0.19 * s, -0.01 * s], [side * 1.1 * s, 1.15 * s, 1.0 * s], [0, -side * 0.16, 0]);
      }
      // Sculpted toothy chin & crooked grin
      addPart(hp, VISAGE_SCULPTS.sculptedJaw, mats.primary, [0, 0.05 * s, 0.02 * s], [1.15 * s, 0.8 * s, 0.72 * s]);
      addPart(hp, geos.box, mats.mawVoid, [0, 0.07 * s, 0.15 * s], [0.22 * s, 0.048 * s, 0.05 * s]);
      for (const tx of [-0.08, -0.03, 0.03, 0.08]) {
        addPart(hp, geos.cone, mats.fang, [tx * s, 0.072 * s, 0.18 * s], [0.024 * s, 0.062 * s, 0.024 * s]);
      }
      break;
    }

    // 7. HOBGOBLIN — Sculpted domed war-cranium, contoured riveted iron grill-muzzle wrapping lower jaw, scowling brow & furnace eyes
    case 'ironCageSnout': {
      addPart(hp, VISAGE_SCULPTS.predatorCranium, mats.skin, [0, 0.2 * s, 0], [1.16 * s, 1.06 * s, 1.1 * s]);
      // Contoured studded war-helm matching armor body
      addPart(hp, geos.hiSphere, mats.primary, [0, 0.31 * s, -0.01 * s], [0.43 * s, 0.27 * s, 0.4 * s]);
      addPart(hp, VISAGE_SCULPTS.browRidge, mats.steel, [0, 0.305 * s, 0.16 * s], [1.12 * s, 1.0 * s, 1.0 * s]);
      // Curved iron prison-muzzle grill strapped across sculpted lower face (NOT a flat cube!)
      addPart(hp, VISAGE_SCULPTS.sculptedJaw, mats.steel, [0, 0.11 * s, 0.05 * s], [1.45 * s, 1.8 * s, 0.96 * s]);
      for (const bx of [-0.085, -0.028, 0.028, 0.085]) {
        addPart(hp, geos.cyl, mats.mawVoid, [bx * s, 0.11 * s, 0.265 * s], [0.028 * s, 0.125 * s, 0.022 * s]);
      }
      // Furious glowing furnace eyes under brow ridge
      addPart(hp, geos.box, mats.glow, [-0.095 * s, 0.255 * s, 0.185 * s], [0.085 * s, 0.036 * s, 0.02 * s], [0, 0, -0.24]);
      addPart(hp, geos.box, mats.glow, [0.095 * s, 0.255 * s, 0.185 * s], [0.085 * s, 0.036 * s, 0.02 * s], [0, 0, 0.24]);
      // Rusted iron jaw-bolts & protruding cheek-spikes
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.cyl, mats.trim, [side * 0.21 * s, 0.15 * s, 0.06 * s], [0.048 * s, 0.16 * s, 0.048 * s], [0, 0, Math.PI / 2]);
        addPart(hp, VISAGE_SCULPTS.curvedTusk, mats.fang, [side * 0.13 * s, 0.05 * s, 0.16 * s], [side * 0.72 * s, 0.75 * s, 0.72 * s]);
      }
      break;
    }

    // 8. GNOLL — Full sculpted higher-poly hyena-jackal head matched 100% to fur body texture & color!
    // Sloped predator cranium + sculpted tapering muzzle + heavy furrowed brow + cheekbones + contoured hyena ears + shaggy fur mane ruff + fanged split jaw!
    case 'splitHyenaSkull': {
      // Shaggy hyena neck-ruff fur collar seamlessly blending head into torso!
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(
          hp,
          geos.cone,
          i % 2 === 0 ? mats.primary : mats.secondary,
          [Math.cos(a) * 0.14 * s, 0.04 * s, Math.sin(a) * 0.13 * s - 0.02 * s],
          [0.14 * s, 0.22 * s, 0.12 * s],
          [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45],
        );
      }
      // Sculpted organic predator cranium (matching body fur texture!)
      addPart(hp, VISAGE_SCULPTS.predatorCranium, mats.primary, [0, 0.2 * s, 0.02 * s], [1.02 * s, 0.96 * s, 1.18 * s]);
      // Sculpted dark dorsal hyena crest/mane tuft running back across crown
      for (let m = 0; m < 3; m++) {
        addPart(hp, VISAGE_SCULPTS.pointedEar, mats.secondary, [0, (0.35 - m * 0.03) * s, (-0.01 - m * 0.08) * s], [0.55 * s, (0.65 - m * 0.08) * s, 1.2 * s], [-0.65 - m * 0.15, 0, 0]);
      }
      // Prominent cheek-arches & scowling predator brow ridge
      addPart(hp, VISAGE_SCULPTS.browRidge, mats.secondary, [0, 0.285 * s, 0.155 * s], [1.02 * s, 0.95 * s, 1.05 * s]);
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.sphere, mats.primary, [side * 0.13 * s, 0.15 * s, 0.1 * s], [0.16 * s, 0.13 * s, 0.2 * s]);
      }
      // Contoured tapered hyena muzzle seamlessly extending from brow to nose (ZERO bare cylinder tube!)
      addPart(hp, VISAGE_SCULPTS.predatorSnout, mats.primary, [0, 0.175 * s, 0.125 * s], [1.08 * s, 1.04 * s, 1.15 * s]);
      // Darker fur muzzle bridge strip & sculpted wet black canine nose pad
      addPart(hp, VISAGE_SCULPTS.predatorSnout, mats.secondary, [0, 0.205 * s, 0.14 * s], [0.62 * s, 0.52 * s, 1.05 * s]);
      addPart(hp, geos.hiSphere, mats.mawVoid, [0, 0.168 * s, 0.435 * s], [0.095 * s, 0.072 * s, 0.075 * s]);
      // Upper predatory canine fangs peeking beneath upper lip!
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.cone, mats.fang, [side * 0.068 * s, 0.1 * s, 0.34 * s], [0.028 * s, 0.088 * s, 0.028 * s], [Math.PI + 0.12, 0, 0]);
        addPart(hp, geos.cone, mats.fang, [side * 0.042 * s, 0.11 * s, 0.39 * s], [0.02 * s, 0.055 * s, 0.02 * s], [Math.PI, 0, 0]);
      }
      // Deep shadowed sockets + 4 fierce amber predator eyes tucked under the scowling brow!
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.sphere, mats.mawVoid, [side * 0.092 * s, 0.235 * s, 0.185 * s], [0.078 * s, 0.062 * s, 0.05 * s]);
        addPart(hp, geos.sphere, mats.glow, [side * 0.092 * s, 0.235 * s, 0.205 * s], [0.052 * s, 0.042 * s, 0.036 * s]);
        addPart(hp, geos.sphere, mats.glow, [side * 0.055 * s, 0.29 * s, 0.175 * s], [0.032 * s, 0.032 * s, 0.028 * s]);
        // Sculpted curved tall hyena ears with recessed dark inner pinna!
        addPart(hp, VISAGE_SCULPTS.pointedEar, mats.primary, [side * 0.125 * s, 0.31 * s, -0.02 * s], [0.95 * s, 1.05 * s, 1.0 * s], [-0.12, side * 0.22, -side * 0.24]);
        addPart(hp, VISAGE_SCULPTS.pointedEar, mats.secondary, [side * 0.122 * s, 0.32 * s, 0.004 * s], [0.58 * s, 0.72 * s, 0.65 * s], [-0.12, side * 0.22, -side * 0.24]);
      }
      // Articulated sculpted lower jaw with twin fanged mandibles & dark interior maw!
      jaw = new THREE.Group();
      jaw.position.set(0, 0.095 * s, 0.1 * s);
      hp.add(jaw);
      addPart(jaw, VISAGE_SCULPTS.sculptedJaw, mats.secondary, [-0.032 * s, 0.0, 0.02 * s], [0.68 * s, 0.92 * s, 1.12 * s], [0, -0.07, 0]);
      addPart(jaw, VISAGE_SCULPTS.sculptedJaw, mats.secondary, [0.032 * s, 0.0, 0.02 * s], [0.68 * s, 0.92 * s, 1.12 * s], [0, 0.07, 0]);
      addPart(jaw, geos.box, mats.mawVoid, [0, 0.01 * s, 0.15 * s], [0.11 * s, 0.035 * s, 0.22 * s]);
      for (const side of [-1, 1] as const) {
        addPart(jaw, geos.cone, mats.fang, [side * 0.056 * s, 0.036 * s, 0.24 * s], [0.026 * s, 0.075 * s, 0.026 * s], [0.15, 0, 0]);
      }
      break;
    }

    // 9. SKELETON — True anatomical sculpted ossuary skull (domed cranium, brow ridge, zygomatic cheeks, hollow black sockets with red embers, impaled iron nail, U-jaw)
    case 'crackedOssuarySkull': {
      addPart(hp, VISAGE_SCULPTS.predatorCranium, mats.fang, [0, 0.24 * s, 0], [0.95 * s, 1.06 * s, 1.02 * s]);
      addPart(hp, VISAGE_SCULPTS.browRidge, mats.fang, [0, 0.275 * s, 0.125 * s], [0.88 * s, 0.78 * s, 0.85 * s]);
      // Cheekbone zygomatic arches & upper maxilla with teeth
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.sphere, mats.fang, [side * 0.1 * s, 0.165 * s, 0.1 * s], [0.11 * s, 0.08 * s, 0.12 * s]);
        addPart(hp, geos.sphere, mats.mawVoid, [side * 0.068 * s, 0.22 * s, 0.135 * s], [0.095 * s, 0.1 * s, 0.06 * s]);
        addPart(hp, geos.sphere, mats.glow, [side * 0.068 * s, 0.22 * s, 0.165 * s], [0.032 * s, 0.032 * s, 0.03 * s]);
      }
      addPart(hp, geos.box, mats.fang, [0, 0.115 * s, 0.11 * s], [0.16 * s, 0.08 * s, 0.12 * s]);
      addPart(hp, geos.cone, mats.mawVoid, [0, 0.155 * s, 0.162 * s], [0.052 * s, 0.075 * s, 0.04 * s]);
      for (const tx of [-0.052, -0.018, 0.018, 0.052]) {
        addPart(hp, geos.box, mats.fang, [tx * s, 0.075 * s, 0.162 * s], [0.022 * s, 0.032 * s, 0.022 * s]);
      }
      // Impaled rusted iron spike skewering the skull diagonally!
      addPart(hp, geos.cyl, mats.steel, [0.02 * s, 0.3 * s, 0], [0.032 * s, 0.56 * s, 0.032 * s], [0.18, 0, -0.92]);
      // Chattering detached sculpted mandible
      jaw = new THREE.Group();
      jaw.position.set(0, 0.055 * s, 0.03 * s);
      hp.add(jaw);
      addPart(jaw, VISAGE_SCULPTS.sculptedJaw, mats.fang, [0, 0, 0.02 * s], [1.05 * s, 0.85 * s, 0.65 * s]);
      break;
    }

    // 10. PALE STRIDER — Impossibly elongated vertical porcelain-bone horse/moth skull with 6 weeping black sockets & frozen crown-icicles
    case 'elongatedMournerSkull': {
      addPart(hp, geos.taperCyl, mats.fang, [0, 0.28 * s, 0.04 * s], [0.2 * s, 0.62 * s, 0.24 * s], [0.14, 0, 0]);
      for (let row = 0; row < 3; row++) {
        for (const side of [-1, 1] as const) {
          addPart(hp, geos.sphere, mats.mawVoid, [side * 0.055 * s, (0.18 + row * 0.1) * s, 0.14 * s], [0.045 * s, 0.065 * s, 0.04 * s]);
          if (row === 1) {
            addPart(hp, geos.sphere, mats.glow, [side * 0.055 * s, (0.18 + row * 0.1) * s, 0.16 * s], [0.024 * s, 0.024 * s, 0.02 * s]);
          }
        }
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        addPart(hp, geos.cone, mats.glow, [Math.cos(a) * 0.09 * s, 0.64 * s, Math.sin(a) * 0.09 * s], [0.034 * s, (0.28 + (i % 2) * 0.12) * s, 0.034 * s]);
      }
      break;
    }

    // 11. OGRE — Body-matched massive lumpy organic cranium with sculpted caveman brow, deep cyclops eye & crooked tusked mandible
    case 'bloatMawCyclops': {
      addPart(hp, VISAGE_SCULPTS.predatorCranium, mats.primary, [0, 0.22 * s, 0], [1.38 * s, 1.28 * s, 1.24 * s]);
      addPart(hp, geos.hiSphere, mats.primary, [-0.16 * s, 0.34 * s, -0.04 * s], [0.22 * s, 0.22 * s, 0.2 * s]);
      addPart(hp, geos.hiSphere, mats.secondary, [0.18 * s, 0.28 * s, 0.05 * s], [0.18 * s, 0.16 * s, 0.16 * s]);
      // Sculpted overhanging meaty brow ridge
      addPart(hp, VISAGE_SCULPTS.browRidge, mats.primary, [0, 0.335 * s, 0.195 * s], [1.35 * s, 1.3 * s, 1.2 * s], [0.1, 0, -0.06]);
      addPart(hp, geos.sphere, mats.mawVoid, [0, 0.24 * s, 0.2 * s], [0.16 * s, 0.14 * s, 0.08 * s]);
      addPart(hp, geos.sphere, mats.glow, [0, 0.24 * s, 0.225 * s], [0.1 * s, 0.09 * s, 0.06 * s]);
      // Crooked sculpted jowls & boulder-toothed grin
      addPart(hp, VISAGE_SCULPTS.sculptedJaw, mats.primary, [0.02 * s, 0.07 * s, 0.08 * s], [1.65 * s, 1.35 * s, 0.9 * s], [0, 0, 0.1]);
      addPart(hp, geos.box, mats.mawVoid, [0.03 * s, 0.09 * s, 0.22 * s], [0.28 * s, 0.1 * s, 0.09 * s], [0, 0, 0.12]);
      for (const tx of [-0.09, -0.02, 0.05, 0.12]) {
        addPart(hp, geos.box, mats.fang, [tx * s, 0.085 * s, 0.26 * s], [0.046 * s, 0.068 * s, 0.04 * s]);
      }
      break;
    }

    // 12. TWO-HEADED OGRE — Body-matched twin mutant heads (left: blind vertical-maw horror; right: 3-eyed curved-horn mutant!)
    case 'twinFusedMutant': {
      if (variantIndex === 0) {
        addPart(hp, VISAGE_SCULPTS.predatorCranium, mats.primary, [0, 0.2 * s, 0], [1.08 * s, 1.22 * s, 1.08 * s]);
        addPart(hp, geos.box, mats.mawVoid, [0, 0.18 * s, 0.17 * s], [0.12 * s, 0.32 * s, 0.12 * s]);
        for (let ty = -1; ty <= 1; ty++) {
          addPart(hp, geos.cone, mats.fang, [-0.05 * s, (0.18 + ty * 0.09) * s, 0.22 * s], [0.032 * s, 0.09 * s, 0.032 * s], [0, 0, -Math.PI / 2]);
          addPart(hp, geos.cone, mats.fang, [0.05 * s, (0.18 + ty * 0.09) * s, 0.22 * s], [0.032 * s, 0.09 * s, 0.032 * s], [0, 0, Math.PI / 2]);
        }
      } else {
        addPart(hp, VISAGE_SCULPTS.predatorCranium, mats.primary, [0, 0.24 * s, 0], [1.14 * s, 1.08 * s, 1.06 * s]);
        addPart(hp, VISAGE_SCULPTS.browRidge, mats.secondary, [0, 0.31 * s, 0.16 * s], [1.05 * s, 0.9 * s, 0.9 * s]);
        for (const [ex, ey] of [[-0.1, 0.26], [0.1, 0.26], [0, 0.34]] as const) {
          addPart(hp, geos.sphere, mats.glow, [ex * s, ey * s, 0.165 * s], [0.065 * s, 0.065 * s, 0.05 * s]);
        }
        addPart(hp, VISAGE_SCULPTS.curvedDemonHorn, mats.horn, [0.11 * s, 0.36 * s, 0], [0.85 * s, 0.85 * s, 0.85 * s], [0.15, 0, 0]);
        addPart(hp, geos.box, mats.mawVoid, [0, 0.1 * s, 0.165 * s], [0.22 * s, 0.09 * s, 0.08 * s]);
      }
      break;
    }

    // 13. TROLL — Body-matched bulbous fungoid-moss cranium with 4 splaying insectoid mandibles & glowing fungal cap polyps on scalp
    case 'mossStalkMandible': {
      addPart(hp, VISAGE_SCULPTS.predatorCranium, mats.primary, [0, 0.2 * s, 0], [1.2 * s, 1.04 * s, 1.24 * s]);
      addPart(hp, VISAGE_SCULPTS.browRidge, mats.secondary, [0, 0.29 * s, 0.18 * s], [1.15 * s, 1.0 * s, 1.0 * s]);
      for (const [mx, my, mz, ms] of [[-0.14, 0.38, -0.02, 0.16], [0.12, 0.4, 0.04, 0.19], [0, 0.43, -0.1, 0.14]] as const) {
        addPart(hp, geos.cyl, mats.secondary, [mx * s, (my - 0.06) * s, mz * s], [0.05 * s, 0.12 * s, 0.05 * s]);
        addPart(hp, geos.hiSphere, mats.glow, [mx * s, my * s, mz * s], [ms * s, ms * 0.55 * s, ms * s]);
      }
      const mandibles: THREE.Group[] = [];
      addPart(hp, geos.sphere, mats.mawVoid, [0, 0.1 * s, 0.19 * s], [0.18 * s, 0.16 * s, 0.1 * s]);
      for (const side of [-1, 1] as const) {
        for (const row of [-1, 1] as const) {
          const mg = new THREE.Group();
          mg.position.set(side * 0.11 * s, (0.1 + row * 0.06) * s, 0.18 * s);
          addPart(mg, VISAGE_SCULPTS.curvedTusk, mats.fang, [side * 0.02 * s, 0, 0.04 * s], [side * 0.85 * s, 0.9 * s, 1.05 * s], [Math.PI * 0.48, -side * 0.28, 0]);
          hp.add(mg);
          mandibles.push(mg);
        }
        addPart(hp, geos.box, mats.glow, [side * 0.12 * s, 0.25 * s, 0.19 * s], [0.07 * s, 0.028 * s, 0.02 * s]);
      }
      animateExtra = (nowSec, phase, windup) => {
        const ch = Math.sin(nowSec * (windup ? 14 : 5.2) + phase) * (windup ? 0.34 : 0.16);
        for (let i = 0; i < mandibles.length; i++) {
          mandibles[i].rotation.y = (i < 2 ? -1 : 1) * (0.12 + ch);
        }
      };
      break;
    }

    // 14. DEEP TROLL — Split volcanic basalt boulder-head cracked open vertically to expose a glowing cyan crystal geode core!
    case 'basaltGeodeFace': {
      addPart(hp, geos.octa, mats.primary, [-0.14 * s, 0.22 * s, 0], [0.28 * s, 0.42 * s, 0.36 * s], [0, 0, 0.16]);
      addPart(hp, geos.octa, mats.primary, [0.14 * s, 0.22 * s, 0], [0.28 * s, 0.42 * s, 0.36 * s], [0, 0, -0.16]);
      addPart(hp, geos.box, mats.mawVoid, [0, 0.22 * s, 0.08 * s], [0.12 * s, 0.34 * s, 0.22 * s]);
      for (let i = 0; i < 5; i++) {
        addPart(hp, geos.cone, mats.glow, [(i % 2 === 0 ? -0.02 : 0.02) * s, (0.1 + i * 0.065) * s, 0.18 * s], [0.045 * s, 0.14 * s, 0.045 * s], [Math.PI * 0.45, 0, (i - 2) * 0.2]);
      }
      break;
    }

    // 15. CULT ACOLYTE — Tall pointed executioner hood with rusted iron blindfold nailed across the eyes + single red third-eye on forehead
    case 'blindfoldNailHood': {
      addPart(hp, geos.cone, mats.primary, [0, 0.34 * s, 0], [0.4 * s, 0.72 * s, 0.4 * s]);
      addPart(hp, geos.facelessHead, mats.skin, [0, 0.16 * s, 0.05 * s], [0.95 * s, 1.0 * s, 0.9 * s]);
      addPart(hp, geos.box, mats.steel, [0, 0.18 * s, 0.14 * s], [0.28 * s, 0.075 * s, 0.1 * s]);
      for (const nx of [-0.1, -0.035, 0.035, 0.1]) {
        addPart(hp, geos.cone, mats.trim, [nx * s, 0.18 * s, 0.23 * s], [0.026 * s, 0.14 * s, 0.026 * s], [Math.PI / 2, 0, 0]);
      }
      addPart(hp, geos.octa, mats.glow, [0, 0.28 * s, 0.16 * s], [0.075 * s, 0.055 * s, 0.04 * s]);
      break;
    }

    // 16. CULT HIEROPHANT — Smooth riveted crimson-gold bishop mask studded with SEVEN glowing eyes in a sacred triangle + towering solar-spike mitre
    case 'manyEyedThroneMitre': {
      addPart(hp, geos.facelessHead, mats.skin, [0, 0.2 * s, 0.02 * s], [1.15 * s, 1.32 * s, 1.08 * s]);
      const eyePts: [number, number][] = [
        [0, 0.34],
        [-0.07, 0.26], [0.07, 0.26],
        [-0.11, 0.18], [0, 0.18], [0.11, 0.18],
        [0, 0.1],
      ];
      for (const [ex, ey] of eyePts) {
        addPart(hp, geos.sphere, mats.glow, [ex * s, ey * s, 0.14 * s], [0.042 * s, 0.032 * s, 0.03 * s]);
      }
      addPart(hp, geos.mitre, mats.trim, [0, 0.42 * s, -0.02 * s], [1.28 * s, 1.48 * s, 1.05 * s]);
      for (let i = -2; i <= 2; i++) {
        addPart(hp, geos.cone, mats.glow, [i * 0.11 * s, 0.56 * s, -0.06 * s], [0.035 * s, 0.28 * s, 0.035 * s], [0, 0, -i * 0.28]);
      }
      break;
    }

    // 17. VAMPIRE — Gaunt chalk-pale Nosferatu skull with contoured bat-ears, hollow cheeks, long dripping needle-fangs, high velvet collar
    case 'paleBatNosferatu': {
      addPart(hp, geos.facelessHead, mats.skin, [0, 0.22 * s, 0], [0.9 * s, 1.38 * s, 0.96 * s]);
      addPart(hp, VISAGE_SCULPTS.browRidge, mats.skin, [0, 0.29 * s, 0.1 * s], [0.8 * s, 0.72 * s, 0.8 * s]);
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.box, mats.mawVoid, [side * 0.08 * s, 0.14 * s, 0.09 * s], [0.055 * s, 0.09 * s, 0.06 * s]);
        addPart(hp, geos.octa, mats.glow, [side * 0.065 * s, 0.25 * s, 0.125 * s], [0.06 * s, 0.035 * s, 0.03 * s]);
        addPart(hp, VISAGE_SCULPTS.pointedEar, mats.skin, [side * 0.12 * s, 0.27 * s, -0.02 * s], [0.78 * s, 1.02 * s, 0.85 * s], [-0.22, side * 0.15, -side * 0.65]);
        addPart(hp, geos.cone, mats.fang, [side * 0.045 * s, 0.05 * s, 0.14 * s], [0.022 * s, 0.15 * s, 0.022 * s], [Math.PI, 0, 0]);
      }
      addPart(hp, geos.cone, mats.primary, [0, 0.26 * s, -0.14 * s], [0.46 * s, 0.44 * s, 0.14 * s], [Math.PI + 0.2, 0, 0]);
      break;
    }

    // 18. DEATH KNIGHT — Pitch-black cathedral-spire greathelm with blazing icy-cyan cross-slit visor & fluted crown-blades
    case 'slitVisorCrownHelm': {
      addPart(hp, geos.cyl, mats.primary, [0, 0.22 * s, 0], [0.34 * s, 0.42 * s, 0.36 * s]);
      addPart(hp, geos.cone, mats.primary, [0, 0.5 * s, 0], [0.34 * s, 0.24 * s, 0.34 * s]);
      addPart(hp, geos.box, mats.glow, [0, 0.24 * s, 0.175 * s], [0.22 * s, 0.036 * s, 0.03 * s]);
      addPart(hp, geos.box, mats.glow, [0, 0.2 * s, 0.175 * s], [0.036 * s, 0.22 * s, 0.03 * s]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(hp, geos.cone, mats.trim, [Math.cos(a) * 0.16 * s, 0.48 * s, Math.sin(a) * 0.16 * s], [0.048 * s, (i % 2 === 0 ? 0.34 : 0.2) * s, 0.048 * s]);
      }
      break;
    }

    // 19. DREAD CAPTAIN — Forged weeping silver-purple funerary face-mask with crying crimson tear-slits & tattered crest
    case 'weepingIronMask': {
      addPart(hp, geos.facelessHead, mats.steel, [0, 0.22 * s, 0.02 * s], [1.14 * s, 1.3 * s, 1.1 * s]);
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.box, mats.mawVoid, [side * 0.075 * s, 0.25 * s, 0.145 * s], [0.075 * s, 0.03 * s, 0.03 * s], [0, 0, side * 0.25]);
        addPart(hp, geos.box, mats.glow, [side * 0.075 * s, 0.16 * s, 0.148 * s], [0.024 * s, 0.15 * s, 0.02 * s]);
      }
      addPart(hp, geos.box, mats.trim, [0, 0.08 * s, 0.13 * s], [0.18 * s, 0.08 * s, 0.09 * s]);
      addPart(hp, geos.box, mats.secondary, [0, 0.44 * s, -0.06 * s], [0.05 * s, 0.28 * s, 0.42 * s], [-0.28, 0, 0]);
      break;
    }

    // 20. MAGMA WARDEN — Cast-iron smelter furnace head: vertical iron grate bars enclosing a roaring molten core + twin smokestack vents
    case 'furnaceGrateHead': {
      addPart(hp, geos.box, mats.glow, [0, 0.22 * s, 0], [0.28 * s, 0.34 * s, 0.28 * s]);
      addPart(hp, geos.box, mats.primary, [0, 0.4 * s, 0], [0.4 * s, 0.08 * s, 0.38 * s]);
      addPart(hp, geos.box, mats.primary, [0, 0.04 * s, 0], [0.4 * s, 0.08 * s, 0.38 * s]);
      addPart(hp, geos.box, mats.primary, [0, 0.22 * s, -0.15 * s], [0.4 * s, 0.36 * s, 0.1 * s]);
      for (const gx of [-0.14, -0.05, 0.05, 0.14]) {
        addPart(hp, geos.box, mats.steel, [gx * s, 0.22 * s, 0.16 * s], [0.042 * s, 0.36 * s, 0.05 * s]);
      }
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.cyl, mats.steel, [side * 0.18 * s, 0.54 * s, -0.04 * s], [0.09 * s, 0.34 * s, 0.09 * s], [-0.12, 0, -side * 0.2]);
        addPart(hp, geos.cone, mats.glow, [side * 0.2 * s, 0.72 * s, -0.06 * s], [0.08 * s, 0.16 * s, 0.08 * s]);
      }
      break;
    }

    // 21. GARGOYLE — Chiseled carved cathedral stone chimera with sloped stone snout, carved Gothic brow, contoured wing-ears & curved stone horns
    case 'chiseledCathedralGargoyle': {
      addPart(hp, VISAGE_SCULPTS.predatorCranium, mats.primary, [0, 0.21 * s, 0.01 * s], [1.08 * s, 1.02 * s, 1.08 * s]);
      addPart(hp, VISAGE_SCULPTS.browRidge, mats.trim, [0, 0.32 * s, 0.15 * s], [1.18 * s, 1.15 * s, 1.1 * s]);
      addPart(hp, VISAGE_SCULPTS.predatorSnout, mats.primary, [0, 0.16 * s, 0.12 * s], [1.1 * s, 0.95 * s, 0.85 * s]);
      addPart(hp, geos.cyl, mats.mawVoid, [0, 0.12 * s, 0.31 * s], [0.13 * s, 0.1 * s, 0.13 * s], [Math.PI / 2, 0, 0]);
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.box, mats.glow, [side * 0.095 * s, 0.26 * s, 0.18 * s], [0.075 * s, 0.036 * s, 0.03 * s], [0, 0, -side * 0.2]);
        addPart(hp, VISAGE_SCULPTS.gremlinEar, mats.trim, [side * 0.16 * s, 0.25 * s, -0.02 * s], [side * 0.9 * s, 1.3 * s, 0.9 * s], [0, -side * 0.35, side * 0.22]);
        addPart(hp, VISAGE_SCULPTS.curvedDemonHorn, mats.secondary, [side * 0.09 * s, 0.34 * s, -0.01 * s], [side * 0.72 * s, 0.72 * s, 0.72 * s], [-0.2, 0, 0]);
      }
      jaw = new THREE.Group();
      jaw.position.set(0, 0.08 * s, 0.08 * s);
      hp.add(jaw);
      addPart(jaw, VISAGE_SCULPTS.sculptedJaw, mats.secondary, [0, 0, 0.03 * s], [1.15 * s, 1.0 * s, 0.85 * s]);
      break;
    }

    // 22. STONE GIANT — Colossal featureless rectangular monolith slab head with a single glowing carved runic eye-glyph!
    case 'monolithRuneSlab': {
      addPart(hp, geos.box, mats.primary, [0, 0.26 * s, 0], [0.42 * s, 0.54 * s, 0.32 * s]);
      addPart(hp, geos.box, mats.secondary, [-0.06 * s, 0.54 * s, -0.02 * s], [0.3 * s, 0.12 * s, 0.26 * s], [0, 0, 0.14]);
      addPart(hp, geos.octa, mats.glow, [0, 0.28 * s, 0.165 * s], [0.16 * s, 0.1 * s, 0.04 * s]);
      addPart(hp, geos.box, mats.glow, [0, 0.14 * s, 0.165 * s], [0.036 * s, 0.14 * s, 0.02 * s]);
      addPart(hp, geos.box, mats.glow, [0, 0.42 * s, 0.165 * s], [0.18 * s, 0.03 * s, 0.02 * s]);
      break;
    }

    // 23. FIRE GIANT — Jagged obsidian caldera skull whose entire crown erupts into blazing flame cones + 3 horizontal magma face-slits
    case 'volcanicCrownPyre': {
      addPart(hp, geos.octa, mats.secondary, [0, 0.2 * s, 0], [0.42 * s, 0.4 * s, 0.38 * s]);
      for (let i = 0; i < 3; i++) {
        addPart(hp, geos.box, mats.glow, [0, (0.12 + i * 0.08) * s, 0.18 * s], [(0.26 - i * 0.03) * s, 0.036 * s, 0.04 * s]);
      }
      const pyre = new THREE.Group();
      pyre.position.set(0, 0.38 * s, 0);
      hp.add(pyre);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(pyre, geos.cone, i % 2 === 0 ? mats.glow : mats.trim, [Math.cos(a) * 0.12 * s, 0.12 * s, Math.sin(a) * 0.12 * s], [0.1 * s, (0.32 + (i % 2) * 0.14) * s, 0.1 * s]);
      }
      animateExtra = (nowSec, phase) => {
        pyre.scale.y = 0.9 + Math.sin(nowSec * 9.5 + phase) * 0.18;
      };
      break;
    }

    // 24. FROST GIANT — Faceted crystalline glacier prism head with jagged hanging icicle beard & blazing pale-cyan star-eyes
    case 'glacierCrystalPrism': {
      addPart(hp, geos.octa, mats.primary, [0, 0.26 * s, 0], [0.36 * s, 0.48 * s, 0.34 * s]);
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.cone, mats.trim, [side * 0.16 * s, 0.46 * s, -0.02 * s], [0.09 * s, 0.38 * s, 0.09 * s], [-0.15, 0, -side * 0.35]);
        addPart(hp, geos.octa, mats.glow, [side * 0.09 * s, 0.28 * s, 0.15 * s], [0.075 * s, 0.075 * s, 0.04 * s]);
      }
      for (let i = -2; i <= 2; i++) {
        addPart(hp, geos.cone, mats.trim, [i * 0.06 * s, -0.02 * s, 0.12 * s], [0.045 * s, (0.26 - Math.abs(i) * 0.045) * s, 0.045 * s], [Math.PI, 0, 0]);
      }
      break;
    }

    // 25. VAULT TITAN — Ornate flat circular Babylonian/Byzantine golden sun-disc god-automaton mask with 12 radiating spikes
    case 'gildedAstralAutomaton': {
      addPart(hp, geos.cyl, mats.trim, [0, 0.24 * s, 0.04 * s], [0.46 * s, 0.12 * s, 0.46 * s], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        addPart(hp, geos.cone, i % 2 === 0 ? mats.trim : mats.glow, [Math.cos(a) * 0.28 * s, 0.24 * s + Math.sin(a) * 0.28 * s, 0.02 * s], [0.055 * s, 0.2 * s, 0.045 * s], [0, 0, a - Math.PI / 2]);
      }
      addPart(hp, geos.sphere, mats.glow, [-0.09 * s, 0.28 * s, 0.11 * s], [0.075 * s, 0.045 * s, 0.03 * s]);
      addPart(hp, geos.sphere, mats.glow, [0.09 * s, 0.28 * s, 0.11 * s], [0.075 * s, 0.045 * s, 0.03 * s]);
      addPart(hp, geos.box, mats.mawVoid, [0, 0.15 * s, 0.11 * s], [0.05 * s, 0.12 * s, 0.03 * s]);
      break;
    }

    // 26. ASH SERAPH — Biblically accurate otherworldly Ophanim! Two intersecting spinning eye-studded rings framing a serene faceless oval core!
    case 'ophanimWheelHead': {
      addPart(hp, geos.hiSphere, mats.skin, [0, 0.24 * s, 0], [0.22 * s, 0.28 * s, 0.22 * s]);
      const ringA = new THREE.Group();
      const ringB = new THREE.Group();
      ringA.position.set(0, 0.24 * s, 0);
      ringB.position.set(0, 0.24 * s, 0);
      hp.add(ringA, ringB);
      addPart(ringA, geos.torus, mats.trim, [0, 0, 0], [0.62 * s, 0.62 * s, 0.14 * s]);
      addPart(ringB, geos.torus, mats.primary, [0, 0, 0], [0.5 * s, 0.5 * s, 0.12 * s], [Math.PI / 2, 0.4, 0]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(ringA, geos.sphere, mats.glow, [Math.cos(a) * 0.31 * s, Math.sin(a) * 0.31 * s, 0], [0.07 * s, 0.07 * s, 0.07 * s]);
      }
      animateExtra = (nowSec, phase, windup) => {
        const spd = windup ? 4.4 : 1.7;
        ringA.rotation.z = nowSec * spd + phase;
        ringA.rotation.y = Math.sin(nowSec * 1.1 + phase) * 0.4;
        ringB.rotation.x = nowSec * spd * 1.3 + phase;
      };
      break;
    }

    // 27. SALT GLASS SERAPH — Floating fractured diamond-glass crystal head suspended above neck with orbiting glass shards & blazing star-core!
    case 'shatteredPrismAngel': {
      const crystal = new THREE.Group();
      crystal.position.set(0, 0.28 * s, 0);
      hp.add(crystal);
      addPart(crystal, geos.octa, mats.trim, [0, 0, 0], [0.28 * s, 0.44 * s, 0.28 * s]);
      addPart(crystal, geos.octa, mats.glow, [0, 0, 0.14 * s], [0.11 * s, 0.11 * s, 0.06 * s]);
      const shards = new THREE.Group();
      shards.position.set(0, 0.28 * s, 0);
      hp.add(shards);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(shards, geos.cone, mats.primary, [Math.cos(a) * 0.32 * s, Math.sin(i * 1.7) * 0.08 * s, Math.sin(a) * 0.32 * s], [0.055 * s, 0.22 * s, 0.055 * s], [0.3, a, 0.4]);
      }
      animateExtra = (nowSec, phase, windup) => {
        crystal.position.y = (0.28 + Math.sin(nowSec * 3.2 + phase) * 0.05) * s;
        crystal.rotation.y = Math.sin(nowSec * 1.6 + phase) * 0.35;
        shards.rotation.y = -nowSec * (windup ? 4.8 : 2.2) + phase;
      };
      break;
    }

    // 28. BRIMSTONE FIEND — Body-matched four-horned infernal warlord skull with curved sweeping devil horns, furrowed brow & furnace jaws
    case 'quadHornHellBaron': {
      addPart(hp, VISAGE_SCULPTS.predatorCranium, mats.primary, [0, 0.22 * s, 0], [1.1 * s, 1.08 * s, 1.15 * s]);
      addPart(hp, VISAGE_SCULPTS.browRidge, mats.secondary, [0, 0.31 * s, 0.165 * s], [1.15 * s, 1.05 * s, 1.05 * s]);
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.box, mats.glow, [side * 0.098 * s, 0.255 * s, 0.18 * s], [0.08 * s, 0.036 * s, 0.03 * s], [0, 0, -side * 0.24]);
        addPart(hp, geos.box, mats.glow, [side * 0.075 * s, 0.33 * s, 0.155 * s], [0.06 * s, 0.03 * s, 0.03 * s], [0, 0, -side * 0.18]);
        // FOUR curved sweeping hell-horns!
        addPart(hp, VISAGE_SCULPTS.curvedDemonHorn, mats.horn, [side * 0.1 * s, 0.34 * s, -0.02 * s], [side * 1.2 * s, 1.25 * s, 1.2 * s], [-0.22, 0, 0]);
        addPart(hp, VISAGE_SCULPTS.curvedTusk, mats.trim, [side * 0.15 * s, 0.15 * s, 0.06 * s], [side * 1.05 * s, 1.05 * s, 1.05 * s], [0.4, 0, -side * 0.6]);
      }
      addPart(hp, geos.box, mats.glow, [0, 0.11 * s, 0.18 * s], [0.16 * s, 0.11 * s, 0.1 * s]);
      jaw = new THREE.Group();
      jaw.position.set(0, 0.06 * s, 0.06 * s);
      hp.add(jaw);
      addPart(jaw, VISAGE_SCULPTS.sculptedJaw, mats.secondary, [0, 0, 0.02 * s], [1.25 * s, 1.05 * s, 0.9 * s]);
      break;
    }

    // 29. ICE FIEND — Body-matched razor-sharp triangular frozen mantis-demon head with 6 crystalline antennae & chittering frost-mandibles
    case 'frostMantisFiend': {
      addPart(hp, geos.cone, mats.primary, [0, 0.22 * s, 0.04 * s], [0.38 * s, 0.42 * s, 0.28 * s], [Math.PI, 0, 0]);
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.octa, mats.glow, [side * 0.14 * s, 0.3 * s, 0.1 * s], [0.11 * s, 0.15 * s, 0.09 * s], [0, 0, -side * 0.35]);
        for (let a = 0; a < 3; a++) {
          addPart(hp, geos.cone, mats.trim, [side * (0.09 + a * 0.06) * s, (0.48 - a * 0.04) * s, -0.04 * s], [0.032 * s, (0.42 - a * 0.06) * s, 0.032 * s], [-0.4, 0, -side * (0.28 + a * 0.32)]);
        }
        addPart(hp, VISAGE_SCULPTS.curvedTusk, mats.trim, [side * 0.06 * s, 0.06 * s, 0.12 * s], [side * 0.72 * s, 0.85 * s, 0.8 * s], [Math.PI + 0.3, 0, 0]);
      }
      break;
    }

    // 30. ABYSSAL EXECUTIONER — Massive trapezoidal iron pyramid/guillotine hood, eyeless, bolted seams & chains
    case 'hoodedIronGuillotine': {
      addPart(hp, geos.cone, mats.primary, [0, 0.34 * s, 0.04 * s], [0.64 * s, 0.72 * s, 0.64 * s], [0.16, Math.PI / 4, 0]);
      addPart(hp, geos.box, mats.steel, [0, 0.32 * s, 0.26 * s], [0.05 * s, 0.62 * s, 0.08 * s], [0.32, 0, 0]);
      addPart(hp, geos.box, mats.glow, [0, 0.08 * s, 0.24 * s], [0.22 * s, 0.035 * s, 0.04 * s]);
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.box, mats.trim, [side * 0.22 * s, -0.04 * s, 0.1 * s], [0.035 * s, 0.26 * s, 0.035 * s]);
      }
      break;
    }

    // 31. GIGA DREAD — Body-matched colossal 4-way split-petal hell-lord head opening outward around a blazing abyssal eye-singularity + 6 curved crown horns!
    case 'abyssalSplitMawLord': {
      addPart(hp, geos.hiSphere, mats.mawVoid, [0, 0.24 * s, 0], [0.34 * s, 0.34 * s, 0.34 * s]);
      addPart(hp, geos.sphere, mats.glow, [0, 0.24 * s, 0.14 * s], [0.18 * s, 0.18 * s, 0.14 * s]);
      const petals: THREE.Group[] = [];
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const pg = new THREE.Group();
        pg.position.set(Math.cos(a) * 0.14 * s, 0.24 * s + Math.sin(a) * 0.14 * s, 0.08 * s);
        pg.rotation.z = a;
        addPart(pg, VISAGE_SCULPTS.pointedEar, mats.primary, [0.04 * s, 0, 0.12 * s], [1.15 * s, 1.05 * s, 1.3 * s], [Math.PI * 0.35, 0, -Math.PI / 2]);
        addPart(pg, geos.cone, mats.fang, [0.12 * s, 0, 0.18 * s], [0.04 * s, 0.14 * s, 0.04 * s], [Math.PI * 0.4, 0, -Math.PI / 2]);
        hp.add(pg);
        petals.push(pg);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(hp, VISAGE_SCULPTS.curvedDemonHorn, i % 2 === 0 ? mats.horn : mats.trim, [Math.cos(a) * 0.14 * s, 0.36 * s, -0.04 * s + Math.sin(a) * 0.08 * s], [(i < 3 ? 1 : -1) * 1.05 * s, 1.15 * s, 1.05 * s], [-0.35, a, 0]);
      }
      animateExtra = (nowSec, phase, windup) => {
        const flare = windup ? 0.52 : 0.18 + Math.sin(nowSec * 3.8 + phase) * 0.12;
        for (const p of petals) {
          p.rotation.y = -flare;
        }
      };
      break;
    }

    // 32. WRAITH — Empty floating tattered hood-shroud enclosing abyssal blackness + twin drifting pale cold wisps (NO teeth/jaw!)
    case 'voidHollowShroud': {
      addPart(hp, geos.hoodCowl, mats.primary, [0, 0.18 * s, -0.02 * s], [1.42 * s, 1.48 * s, 1.42 * s]);
      addPart(hp, geos.sphere, mats.mawVoid, [0, 0.2 * s, 0.04 * s], [0.24 * s, 0.28 * s, 0.22 * s]);
      const wisps = new THREE.Group();
      wisps.position.set(0, 0.22 * s, 0.16 * s);
      hp.add(wisps);
      addPart(wisps, geos.octa, mats.glow, [-0.065 * s, 0, 0], [0.045 * s, 0.09 * s, 0.04 * s]);
      addPart(wisps, geos.octa, mats.glow, [0.065 * s, 0, 0], [0.045 * s, 0.09 * s, 0.04 * s]);
      animateExtra = (nowSec, phase) => {
        wisps.position.y = (0.22 + Math.sin(nowSec * 4.2 + phase) * 0.03) * s;
      };
      break;
    }

    // 33. HOLLOW SAINT — Cracked alabaster porcelain weeping saint mask split down the center + tilted golden nail-spike halo
    case 'splitPorcelainSaint': {
      addPart(hp, geos.facelessHead, mats.skin, [-0.035 * s, 0.2 * s, 0.04 * s], [0.7 * s, 1.3 * s, 0.9 * s], [0, 0, 0.08]);
      addPart(hp, geos.facelessHead, mats.skin, [0.035 * s, 0.2 * s, 0.04 * s], [0.7 * s, 1.3 * s, 0.9 * s], [0, 0, -0.08]);
      // Glowing gold fracture crack running right between the two halves!
      addPart(hp, geos.box, mats.glow, [0, 0.2 * s, 0.145 * s], [0.035 * s, 0.34 * s, 0.04 * s]);
      // Tilted golden nail-spike saint halo
      const halo = new THREE.Group();
      halo.position.set(0, 0.34 * s, -0.1 * s);
      halo.rotation.z = 0.22;
      hp.add(halo);
      addPart(halo, geos.torus, mats.trim, [0, 0, 0], [0.56 * s, 0.56 * s, 0.1 * s]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addPart(halo, geos.cone, mats.glow, [Math.cos(a) * 0.32 * s, Math.sin(a) * 0.32 * s, 0], [0.03 * s, 0.16 * s, 0.03 * s], [0, 0, a - Math.PI / 2]);
      }
      animateExtra = (nowSec, phase) => {
        halo.rotation.z = 0.22 + Math.sin(nowSec * 1.4 + phase) * 0.15;
      };
      break;
    }

    // 34. NECROMANCER — Long curved bone plague-doctor beak mask with glowing violet lens-eyes & hooded shroud
    case 'plagueBeakOssuary': {
      addPart(hp, geos.hoodCowl, mats.primary, [0, 0.16 * s, -0.06 * s], [1.36 * s, 1.38 * s, 1.36 * s]);
      addPart(hp, geos.hiSphere, mats.fang, [0, 0.2 * s, 0.04 * s], [0.26 * s, 0.28 * s, 0.26 * s]);
      // Long ominous plague-doctor bone beak jutting downward-forward!
      addPart(hp, geos.cone, mats.fang, [0, 0.12 * s, 0.28 * s], [0.13 * s, 0.44 * s, 0.13 * s], [Math.PI * 0.62, 0, 0]);
      // Glowing violet glass goggle-lenses
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.cyl, mats.trim, [side * 0.08 * s, 0.24 * s, 0.15 * s], [0.09 * s, 0.06 * s, 0.09 * s], [Math.PI / 2, 0, 0]);
        addPart(hp, geos.sphere, mats.glow, [side * 0.08 * s, 0.24 * s, 0.18 * s], [0.06 * s, 0.06 * s, 0.04 * s]);
      }
      break;
    }

    // 35. ANCIENT LICH — Gilded mummified pharaoh-lich skull with tall split gold crown & floating purple soul-orb
    case 'pharaohReliquarySkull': {
      addPart(hp, geos.hiSphere, mats.fang, [0, 0.22 * s, 0], [0.28 * s, 0.34 * s, 0.3 * s]);
      // Tall pharaonic gold-striped nemes hood & towering crown
      addPart(hp, geos.box, mats.trim, [0, 0.22 * s, -0.08 * s], [0.5 * s, 0.44 * s, 0.14 * s]);
      addPart(hp, geos.cone, mats.trim, [0, 0.56 * s, -0.02 * s], [0.24 * s, 0.42 * s, 0.22 * s]);
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.sphere, mats.mawVoid, [side * 0.07 * s, 0.22 * s, 0.13 * s], [0.085 * s, 0.09 * s, 0.05 * s]);
        addPart(hp, geos.sphere, mats.glow, [side * 0.07 * s, 0.22 * s, 0.16 * s], [0.042 * s, 0.042 * s, 0.03 * s]);
      }
      // Floating soul-orb hovering above the brow!
      const orb = addPart(hp, geos.octa, mats.glow, [0, 0.46 * s, 0.18 * s], [0.1 * s, 0.14 * s, 0.1 * s]);
      animateExtra = (nowSec, phase) => {
        orb.rotation.y = nowSec * 3.6 + phase;
        orb.position.y = (0.46 + Math.sin(nowSec * 3.8 + phase) * 0.04) * s;
      };
      break;
    }

    // 36. OBSIDIAN LICH — Floating fractured black-obsidian geometric obelisk head with glowing cyan rune-slits & orbiting crown shards
    case 'obsidianObeliskSkull': {
      addPart(hp, geos.octa, mats.primary, [0, 0.28 * s, 0], [0.28 * s, 0.54 * s, 0.28 * s]);
      // Geometric cyan rune-slits across the obsidian prism
      addPart(hp, geos.box, mats.glow, [0, 0.3 * s, 0.145 * s], [0.18 * s, 0.03 * s, 0.03 * s]);
      addPart(hp, geos.box, mats.glow, [0, 0.22 * s, 0.145 * s], [0.12 * s, 0.028 * s, 0.03 * s]);
      addPart(hp, geos.box, mats.glow, [0, 0.38 * s, 0.145 * s], [0.03 * s, 0.16 * s, 0.03 * s]);
      const crown = new THREE.Group();
      crown.position.set(0, 0.5 * s, 0);
      hp.add(crown);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        addPart(crown, geos.cone, mats.trim, [Math.cos(a) * 0.22 * s, 0, Math.sin(a) * 0.22 * s], [0.055 * s, 0.24 * s, 0.055 * s]);
      }
      animateExtra = (nowSec, phase) => {
        crown.rotation.y = nowSec * 2.4 + phase;
      };
      break;
    }

    // 37. RED TRANSMIGRANT — Flayed crimson TRI-FACE totem head (three smooth screaming masks fused facing left, center, right!)
    case 'flayedTriMaskTotem': {
      for (const [ox, oz, ry] of [[0, 0.08, 0], [-0.14, -0.02, -0.75], [0.14, -0.02, 0.75]] as const) {
        const m = new THREE.Group();
        m.position.set(ox * s, 0.22 * s, oz * s);
        m.rotation.y = ry;
        addPart(m, geos.facelessHead, mats.primary, [0, 0, 0], [0.85 * s, 1.15 * s, 0.8 * s]);
        addPart(m, geos.sphere, mats.glow, [-0.045 * s, 0.04 * s, 0.095 * s], [0.034 * s, 0.034 * s, 0.02 * s]);
        addPart(m, geos.sphere, mats.glow, [0.045 * s, 0.04 * s, 0.095 * s], [0.034 * s, 0.034 * s, 0.02 * s]);
        addPart(m, geos.sphere, mats.mawVoid, [0, -0.06 * s, 0.095 * s], [0.055 * s, 0.09 * s, 0.04 * s]);
        hp.add(m);
      }
      addPart(hp, geos.torus, mats.trim, [0, 0.46 * s, 0], [0.42 * s, 0.42 * s, 0.1 * s], [Math.PI / 2, 0, 0]);
      break;
    }

    // 38. VOID SOVEREIGN — Colossal floating black-hole eclipse sphere ringed by two tilted violet accretion rings & 6 floating obsidian crown-pillars!
    case 'blackHoleEclipseCrown': {
      addPart(hp, geos.hiSphere, mats.mawVoid, [0, 0.28 * s, 0], [0.36 * s, 0.36 * s, 0.36 * s]);
      const accA = new THREE.Group();
      const accB = new THREE.Group();
      accA.position.set(0, 0.28 * s, 0);
      accB.position.set(0, 0.28 * s, 0);
      hp.add(accA, accB);
      addPart(accA, geos.torus, mats.glow, [0, 0, 0], [0.68 * s, 0.68 * s, 0.11 * s], [Math.PI * 0.38, 0.2, 0]);
      addPart(accB, geos.torus, mats.trim, [0, 0, 0], [0.54 * s, 0.54 * s, 0.09 * s], [-Math.PI * 0.34, 0, 0.3]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(accB, geos.octa, mats.primary, [Math.cos(a) * 0.34 * s, 0.24 * s, Math.sin(a) * 0.34 * s], [0.06 * s, 0.22 * s, 0.06 * s]);
      }
      animateExtra = (nowSec, phase, windup) => {
        const spd = windup ? 5.0 : 2.0;
        accA.rotation.y = nowSec * spd + phase;
        accB.rotation.y = -nowSec * spd * 1.2 + phase;
      };
      break;
    }

    // 39. SWAMP HAG — Crooked gnarled witch-bough head with hanging moss veil & 3 pale glowing bog-lantern eyes
    case 'briarWitchLantern': {
      addPart(hp, geos.taperCyl, mats.primary, [0, 0.22 * s, 0], [0.32 * s, 0.44 * s, 0.32 * s], [0.22, 0, 0.14]);
      for (const [ex, ey] of [[-0.08, 0.26], [0.08, 0.22], [-0.01, 0.15]] as const) {
        addPart(hp, geos.sphere, mats.glow, [ex * s, ey * s, 0.15 * s], [0.065 * s, 0.065 * s, 0.05 * s]);
      }
      for (let i = 0; i < 5; i++) {
        addPart(hp, geos.cone, mats.secondary, [((i - 2) * 0.08) * s, 0.44 * s, -0.04 * s], [0.055 * s, 0.32 * s, 0.055 * s], [-0.3, 0, (i - 2) * 0.24]);
      }
      break;
    }

    // 40. SPRIGGAN — Wild thorny stag-antler bark mask with emerald leaf-crest & amber slit-eyes
    case 'thornyStagBarkMask': {
      addPart(hp, geos.facelessHead, mats.skin, [0, 0.22 * s, 0.04 * s], [0.9 * s, 1.32 * s, 0.96 * s]);
      for (const side of [-1, 1] as const) {
        addPart(hp, geos.box, mats.glow, [side * 0.065 * s, 0.26 * s, 0.135 * s], [0.065 * s, 0.028 * s, 0.02 * s], [0, 0, -side * 0.28]);
        // Branching thorny stag antlers!
        addPart(hp, geos.cone, mats.secondary, [side * 0.14 * s, 0.46 * s, -0.02 * s], [0.055 * s, 0.46 * s, 0.055 * s], [-0.22, 0, -side * 0.45]);
        addPart(hp, geos.cone, mats.trim, [side * 0.26 * s, 0.54 * s, 0.04 * s], [0.04 * s, 0.26 * s, 0.04 * s], [0.2, 0, -side * 0.95]);
      }
      break;
    }

    // 41. PLAGUE COLOSSUS — Swollen pustule-covered bile-hive head oozing toxic green orbs & split insectoid siphon-mouth
    case 'bileHivePustuleHead': {
      addPart(hp, geos.hiSphere, mats.primary, [0, 0.24 * s, 0], [0.46 * s, 0.42 * s, 0.44 * s]);
      for (const [px, py, pz, pr] of [
        [-0.18, 0.34, 0.12, 0.14],
        [0.16, 0.38, 0.08, 0.16],
        [0.02, 0.42, -0.06, 0.15],
        [-0.14, 0.18, 0.18, 0.11],
        [0.18, 0.16, 0.14, 0.12],
      ] as const) {
        addPart(hp, geos.sphere, mats.glow, [px * s, py * s, pz * s], [pr * s, pr * s, pr * s]);
      }
      addPart(hp, geos.taperCyl, mats.mawVoid, [0, 0.1 * s, 0.24 * s], [0.16 * s, 0.22 * s, 0.16 * s], [Math.PI * 0.55, 0, 0]);
      break;
    }
  }

  return { head: hp, jaw, animateExtra };
}

/**
 * Attaches an archetype-distinct 3D alien/hellish dorsal feature to the torso so silhouettes
 * read completely differently even from across a dungeon hall.
 */
export function attachMonsterBackFeature(
  torsoPivot: THREE.Group,
  feature: MonsterBackFeature,
  s: number,
  sw: number,
  geos: VisageGeoBank,
  mats: VisageMatBank,
  addPart: AddPartFn,
): ((nowSec: number, phase: number, windup: boolean) => void) | undefined {
  switch (feature) {
    case 'none':
      return undefined;
    case 'dorsalSpines': {
      for (let sp = 0; sp < 4; sp++) {
        addPart(
          torsoPivot,
          geos.cone,
          mats.horn,
          [0, (0.2 + sp * 0.15) * s, (-0.22 - sp * 0.03) * s],
          [0.09 * s, (0.26 + (sp === 2 ? 0.1 : 0)) * s, 0.11 * s],
          [-0.95, 0, 0],
        );
      }
      return undefined;
    }
    case 'emberRings': {
      const grp = new THREE.Group();
      grp.position.set(0, 0.56 * s, -0.22 * s);
      torsoPivot.add(grp);
      addPart(grp, geos.torus, mats.trim, [0, 0, 0], [0.76 * s, 0.76 * s, 0.1 * s]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(grp, geos.octa, mats.glow, [Math.cos(a) * 0.42 * s, Math.sin(a) * 0.42 * s, 0], [0.09 * s, 0.14 * s, 0.08 * s]);
      }
      return (nowSec, phase, windup) => {
        grp.rotation.z = nowSec * (windup ? 3.8 : 1.4) + phase;
      };
    }
    case 'ironBraziers': {
      for (const side of [-1, 1] as const) {
        addPart(torsoPivot, geos.cyl, mats.steel, [side * 0.34 * sw * s, 0.78 * s, -0.18 * s], [0.14 * s, 0.24 * s, 0.14 * s]);
        addPart(torsoPivot, geos.cone, mats.glow, [side * 0.34 * sw * s, 0.96 * s, -0.18 * s], [0.13 * s, 0.26 * s, 0.13 * s]);
      }
      return undefined;
    }
    case 'arcaneAstrolabe': {
      const grp = new THREE.Group();
      grp.position.set(0, 0.56 * s, -0.22 * s);
      torsoPivot.add(grp);
      addPart(grp, geos.torus, mats.trim, [0, 0, 0], [0.84 * s, 0.84 * s, 0.08 * s]);
      addPart(grp, geos.torus, mats.glow, [0, 0, 0], [0.58 * s, 0.58 * s, 0.07 * s], [0.5, 0.4, 0]);
      return (nowSec, phase) => {
        grp.rotation.z = -nowSec * 1.6 + phase;
        grp.rotation.y = Math.sin(nowSec * 1.1 + phase) * 0.3;
      };
    }
    case 'ophanimRings': {
      const grp = new THREE.Group();
      grp.position.set(0, 0.58 * s, -0.2 * s);
      torsoPivot.add(grp);
      addPart(grp, geos.torus, mats.trim, [0, 0, 0], [1.15 * s, 1.15 * s, 0.11 * s]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addPart(grp, geos.sphere, mats.glow, [Math.cos(a) * 0.58 * s, Math.sin(a) * 0.58 * s, 0], [0.08 * s, 0.08 * s, 0.08 * s]);
      }
      return (nowSec, phase, windup) => {
        grp.rotation.z = nowSec * (windup ? 3.2 : 1.1) + phase;
      };
    }
    case 'crystalSpires': {
      for (let i = -2; i <= 2; i++) {
        addPart(
          torsoPivot,
          geos.cone,
          i % 2 === 0 ? mats.glow : mats.trim,
          [i * 0.14 * s, (0.64 - Math.abs(i) * 0.06) * s, -0.22 * s],
          [0.09 * s, (0.48 - Math.abs(i) * 0.07) * s, 0.09 * s],
          [-0.45, 0, -i * 0.32],
        );
      }
      return undefined;
    }
    case 'boneCage': {
      for (const side of [-1, 1] as const) {
        for (let i = 0; i < 3; i++) {
          addPart(
            torsoPivot,
            geos.cone,
            mats.fang,
            [side * (0.28 + i * 0.06) * s, (0.68 - i * 0.14) * s, -0.18 * s],
            [0.055 * s, (0.42 - i * 0.06) * s, 0.055 * s],
            [-0.4, 0, -side * (0.65 + i * 0.25)],
          );
        }
      }
      return undefined;
    }
    case 'fungalPolyps': {
      for (const [fx, fy, fz, fr] of [
        [-0.24, 0.62, -0.2, 0.22],
        [0.2, 0.54, -0.22, 0.2],
        [0, 0.72, -0.18, 0.24],
      ] as const) {
        addPart(torsoPivot, geos.sphere, mats.glow, [fx * s, fy * s, fz * s], [fr * s, fr * 0.65 * s, fr * s]);
      }
      return undefined;
    }
    case 'ironBannerSpikes': {
      for (const side of [-1, 1] as const) {
        addPart(torsoPivot, geos.cyl, mats.steel, [side * 0.3 * sw * s, 0.76 * s, -0.18 * s], [0.045 * s, 0.68 * s, 0.045 * s], [-0.18, 0, -side * 0.26]);
        addPart(torsoPivot, geos.cone, mats.trim, [side * 0.4 * sw * s, 1.06 * s, -0.22 * s], [0.09 * s, 0.22 * s, 0.09 * s], [-0.18, 0, -side * 0.26]);
      }
      return undefined;
    }
    case 'gildedSunRays': {
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.38;
        addPart(
          torsoPivot,
          geos.cone,
          i % 2 === 0 ? mats.trim : mats.glow,
          [Math.sin(a) * 0.54 * s, (0.58 + Math.cos(a) * 0.42) * s, -0.22 * s],
          [0.065 * s, 0.44 * s, 0.045 * s],
          [0, 0, -a],
        );
      }
      return undefined;
    }
  }
}
