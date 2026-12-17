import * as THREE from 'three';
import type { SkyboxTheme } from './types';

export const SKYBOX_TEXTURE_WIDTH = 1024;
export const SKYBOX_TEXTURE_HEIGHT = 512;

function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x * 374761393 + y * 668265263 + seed * 1442695041, 1274126177);
  h = (h ^ (h >>> 13)) >>> 0;
  return (h & 0xffff) / 0xffff;
}

function periodicNoise(
  x: number,
  y: number,
  periodX: number,
  freqX: number,
  freqY: number,
  seed: number,
  periodY = 256,
): number {
  const gx = (x / periodX) * freqX;
  const gy = (y / periodY) * freqY;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % freqX) + freqX) % freqX;
  const x1 = (x0 + 1) % freqX;
  const n00 = hash2(x0, iy, seed);
  const n10 = hash2(x1, iy, seed);
  const n01 = hash2(x0, iy + 1, seed);
  const n11 = hash2(x1, iy + 1, seed);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

interface KfSkyPalette {
  zenith: [number, number, number];
  mid: [number, number, number];
  cloudDark: [number, number, number];
  cloudLit: [number, number, number];
  horizonGlow: [number, number, number];
  voidBottom: [number, number, number];
  cloudFreq: number;
  cloudFloorY: number;
  seed: number;
  motif: SkyboxTheme;
}

const SKY_SPECS: Record<SkyboxTheme, KfSkyPalette> = {
  // 1-15: Dreary King's Field dusk / overcast / cursed day skyboxes
  bloodCloudHorizon: {
    zenith: [18, 4, 5],
    mid: [62, 12, 10],
    cloudDark: [32, 6, 7],
    cloudLit: [132, 26, 16],
    horizonGlow: [92, 16, 12],
    voidBottom: [5, 2, 3],
    cloudFreq: 7,
    cloudFloorY: 0.57,
    seed: 101,
    motif: 'bloodCloudHorizon',
  },
  weepingUnblinkingEye: {
    zenith: [12, 13, 18],
    mid: [42, 40, 48],
    cloudDark: [20, 20, 26],
    cloudLit: [88, 82, 92],
    horizonGlow: [64, 54, 62],
    voidBottom: [6, 6, 9],
    cloudFreq: 8,
    cloudFloorY: 0.58,
    seed: 203,
    motif: 'weepingUnblinkingEye',
  },
  invertedCathedralSpires: {
    zenith: [22, 19, 15],
    mid: [66, 56, 44],
    cloudDark: [34, 28, 22],
    cloudLit: [108, 92, 72],
    horizonGlow: [74, 60, 46],
    voidBottom: [8, 7, 6],
    cloudFreq: 6,
    cloudFloorY: 0.56,
    seed: 307,
    motif: 'invertedCathedralSpires',
  },
  colossalRibcageHorizon: {
    zenith: [22, 10, 10],
    mid: [72, 28, 22],
    cloudDark: [38, 14, 12],
    cloudLit: [122, 54, 40],
    horizonGlow: [86, 36, 26],
    voidBottom: [7, 4, 4],
    cloudFreq: 7,
    cloudFloorY: 0.58,
    seed: 409,
    motif: 'colossalRibcageHorizon',
  },
  danglingIronChains: {
    zenith: [14, 16, 19],
    mid: [46, 50, 54],
    cloudDark: [22, 25, 29],
    cloudLit: [86, 90, 94],
    horizonGlow: [58, 60, 62],
    voidBottom: [6, 7, 9],
    cloudFreq: 9,
    cloudFloorY: 0.59,
    seed: 511,
    motif: 'danglingIronChains',
  },
  bleedingSkyWound: {
    zenith: [16, 14, 17],
    mid: [50, 42, 46],
    cloudDark: [26, 20, 24],
    cloudLit: [94, 72, 76],
    horizonGlow: [110, 32, 34],
    voidBottom: [7, 5, 6],
    cloudFreq: 8,
    cloudFloorY: 0.56,
    seed: 613,
    motif: 'bleedingSkyWound',
  },
  hollowTwinMoons: {
    zenith: [20, 18, 10],
    mid: [64, 58, 30],
    cloudDark: [34, 30, 16],
    cloudLit: [114, 104, 58],
    horizonGlow: [84, 74, 38],
    voidBottom: [8, 7, 5],
    cloudFreq: 7,
    cloudFloorY: 0.57,
    seed: 719,
    motif: 'hollowTwinMoons',
  },
  skeletalReachMire: {
    zenith: [10, 18, 14],
    mid: [34, 54, 42],
    cloudDark: [18, 30, 23],
    cloudLit: [74, 96, 72],
    horizonGlow: [52, 74, 50],
    voidBottom: [5, 9, 7],
    cloudFreq: 8,
    cloudFloorY: 0.58,
    seed: 823,
    motif: 'skeletalReachMire',
  },
  floatingFacelessMonoliths: {
    zenith: [18, 14, 24],
    mid: [54, 44, 68],
    cloudDark: [28, 22, 38],
    cloudLit: [96, 82, 112],
    horizonGlow: [66, 54, 80],
    voidBottom: [7, 6, 11],
    cloudFreq: 6,
    cloudFloorY: 0.57,
    seed: 929,
    motif: 'floatingFacelessMonoliths',
  },
  silentHoodedWatchers: {
    zenith: [20, 8, 10],
    mid: [66, 24, 24],
    cloudDark: [32, 12, 14],
    cloudLit: [118, 46, 42],
    horizonGlow: [88, 32, 28],
    voidBottom: [6, 3, 4],
    cloudFreq: 7,
    cloudFloorY: 0.58,
    seed: 1031,
    motif: 'silentHoodedWatchers',
  },
  crackedSkullMoon: {
    zenith: [16, 18, 12],
    mid: [52, 54, 34],
    cloudDark: [26, 28, 18],
    cloudLit: [96, 98, 66],
    horizonGlow: [70, 72, 46],
    voidBottom: [6, 7, 5],
    cloudFreq: 8,
    cloudFloorY: 0.57,
    seed: 1151,
    motif: 'crackedSkullMoon',
  },
  gallowsTreeHorizon: {
    zenith: [22, 10, 8],
    mid: [76, 30, 20],
    cloudDark: [40, 14, 11],
    cloudLit: [130, 52, 32],
    horizonGlow: [98, 36, 22],
    voidBottom: [6, 3, 3],
    cloudFreq: 7,
    cloudFloorY: 0.58,
    seed: 1259,
    motif: 'gallowsTreeHorizon',
  },
  petrifiedMothFirmament: {
    zenith: [18, 17, 16],
    mid: [56, 53, 48],
    cloudDark: [30, 28, 25],
    cloudLit: [104, 98, 88],
    horizonGlow: [72, 68, 60],
    voidBottom: [8, 7, 7],
    cloudFreq: 9,
    cloudFloorY: 0.56,
    seed: 1367,
    motif: 'petrifiedMothFirmament',
  },
  meatVeinedCumulus: {
    zenith: [26, 8, 11],
    mid: [82, 28, 34],
    cloudDark: [44, 12, 16],
    cloudLit: [142, 62, 64],
    horizonGlow: [102, 36, 40],
    voidBottom: [8, 3, 4],
    cloudFreq: 8,
    cloudFloorY: 0.57,
    seed: 1471,
    motif: 'meatVeinedCumulus',
  },
  brokenAstrolabeHaze: {
    zenith: [24, 16, 10],
    mid: [74, 50, 28],
    cloudDark: [38, 25, 14],
    cloudLit: [128, 88, 48],
    horizonGlow: [94, 62, 32],
    voidBottom: [8, 6, 4],
    cloudFreq: 7,
    cloudFloorY: 0.57,
    seed: 1579,
    motif: 'brokenAstrolabeHaze',
  },

  // 16-27: Dreary King's Field night / eclipse / void skyboxes
  bleedingCoronaEclipse: {
    zenith: [8, 2, 3],
    mid: [38, 7, 8],
    cloudDark: [18, 3, 4],
    cloudLit: [112, 18, 16],
    horizonGlow: [76, 12, 12],
    voidBottom: [3, 1, 2],
    cloudFreq: 8,
    cloudFloorY: 0.58,
    seed: 1693,
    motif: 'bleedingCoronaEclipse',
  },
  voidWhirlpoolSky: {
    zenith: [6, 5, 11],
    mid: [28, 22, 40],
    cloudDark: [14, 10, 22],
    cloudLit: [74, 58, 90],
    horizonGlow: [50, 38, 64],
    voidBottom: [3, 2, 6],
    cloudFreq: 9,
    cloudFloorY: 0.57,
    seed: 1789,
    motif: 'voidWhirlpoolSky',
  },
  slitPupilEclipse: {
    zenith: [6, 10, 16],
    mid: [22, 34, 50],
    cloudDark: [10, 17, 26],
    cloudLit: [62, 86, 112],
    horizonGlow: [40, 58, 82],
    voidBottom: [3, 5, 8],
    cloudFreq: 8,
    cloudFloorY: 0.58,
    seed: 1889,
    motif: 'slitPupilEclipse',
  },
  weepingMarbleBusts: {
    zenith: [10, 11, 14],
    mid: [32, 35, 42],
    cloudDark: [16, 18, 23],
    cloudLit: [74, 78, 88],
    horizonGlow: [50, 54, 62],
    voidBottom: [4, 5, 7],
    cloudFreq: 7,
    cloudFloorY: 0.58,
    seed: 1997,
    motif: 'weepingMarbleBusts',
  },
  invertedSeaCliffs: {
    zenith: [8, 14, 18],
    mid: [28, 42, 48],
    cloudDark: [14, 22, 26],
    cloudLit: [68, 86, 92],
    horizonGlow: [48, 62, 68],
    voidBottom: [4, 6, 8],
    cloudFreq: 7,
    cloudFloorY: 0.58,
    seed: 2099,
    motif: 'invertedSeaCliffs',
  },
  driftingVoidOctahedrons: {
    zenith: [12, 8, 7],
    mid: [42, 26, 20],
    cloudDark: [20, 12, 10],
    cloudLit: [92, 58, 42],
    horizonGlow: [64, 38, 26],
    voidBottom: [4, 3, 3],
    cloudFreq: 8,
    cloudFloorY: 0.57,
    seed: 2207,
    motif: 'driftingVoidOctahedrons',
  },
  peelingParchmentVoid: {
    zenith: [5, 5, 5],
    mid: [38, 34, 26],
    cloudDark: [18, 16, 12],
    cloudLit: [98, 88, 68],
    horizonGlow: [68, 60, 44],
    voidBottom: [3, 3, 3],
    cloudFreq: 6,
    cloudFloorY: 0.58,
    seed: 2311,
    motif: 'peelingParchmentVoid',
  },
  hollowBoneCrown: {
    zenith: [14, 6, 5],
    mid: [56, 20, 14],
    cloudDark: [28, 9, 7],
    cloudLit: [122, 46, 28],
    horizonGlow: [86, 30, 18],
    voidBottom: [4, 2, 2],
    cloudFreq: 7,
    cloudFloorY: 0.57,
    seed: 2417,
    motif: 'hollowBoneCrown',
  },
  threeEclipsingRings: {
    zenith: [7, 13, 9],
    mid: [24, 42, 28],
    cloudDark: [12, 22, 15],
    cloudLit: [64, 92, 62],
    horizonGlow: [44, 66, 42],
    voidBottom: [3, 6, 4],
    cloudFreq: 8,
    cloudFloorY: 0.58,
    seed: 2521,
    motif: 'threeEclipsingRings',
  },
  crookedIronSpires: {
    zenith: [10, 7, 16],
    mid: [36, 24, 52],
    cloudDark: [18, 12, 28],
    cloudLit: [82, 58, 108],
    horizonGlow: [58, 38, 78],
    voidBottom: [4, 3, 7],
    cloudFreq: 9,
    cloudFloorY: 0.58,
    seed: 2633,
    motif: 'crookedIronSpires',
  },
  coiledCloudSerpent: {
    zenith: [14, 4, 7],
    mid: [52, 14, 20],
    cloudDark: [26, 6, 10],
    cloudLit: [108, 32, 38],
    horizonGlow: [74, 20, 26],
    voidBottom: [4, 2, 3],
    cloudFreq: 7,
    cloudFloorY: 0.57,
    seed: 2741,
    motif: 'coiledCloudSerpent',
  },
  drownedBellTowers: {
    zenith: [5, 13, 14],
    mid: [18, 40, 42],
    cloudDark: [9, 20, 22],
    cloudLit: [52, 82, 84],
    horizonGlow: [34, 58, 60],
    voidBottom: [3, 6, 7],
    cloudFreq: 8,
    cloudFloorY: 0.58,
    seed: 2851,
    motif: 'drownedBellTowers',
  },

  // 28-30: Abyssal surreal King's Field skyboxes
  abyssalMaelstrom: {
    zenith: [8, 3, 12],
    mid: [38, 12, 52],
    cloudDark: [18, 5, 26],
    cloudLit: [102, 38, 124],
    horizonGlow: [68, 22, 84],
    voidBottom: [3, 1, 5],
    cloudFreq: 9,
    cloudFloorY: 0.57,
    seed: 2963,
    motif: 'abyssalMaelstrom',
  },
  sunkenNerveVoid: {
    zenith: [4, 10, 11],
    mid: [14, 36, 38],
    cloudDark: [7, 18, 20],
    cloudLit: [54, 106, 98],
    horizonGlow: [36, 76, 72],
    voidBottom: [2, 5, 6],
    cloudFreq: 8,
    cloudFloorY: 0.58,
    seed: 3079,
    motif: 'sunkenNerveVoid',
  },
  fracturedEternity: {
    zenith: [10, 4, 8],
    mid: [44, 14, 26],
    cloudDark: [22, 7, 14],
    cloudLit: [116, 42, 62],
    horizonGlow: [84, 28, 42],
    voidBottom: [3, 1, 3],
    cloudFreq: 8,
    cloudFloorY: 0.57,
    seed: 3187,
    motif: 'fracturedEternity',
  },
  // 31-38: Cities of the Red Night surreal / off-kilter desert, mirage & phosphorescent skies
  redNightFurnace: {
    zenith: [32, 14, 34],
    mid: [118, 34, 48],
    cloudDark: [48, 12, 26],
    cloudLit: [212, 114, 96],
    horizonGlow: [188, 62, 52],
    voidBottom: [10, 4, 9],
    cloudFreq: 7,
    cloudFloorY: 0.58,
    seed: 3301,
    motif: 'redNightFurnace',
  },
  greenFlashHorizon: {
    zenith: [14, 24, 38],
    mid: [34, 72, 74],
    cloudDark: [18, 36, 44],
    cloudLit: [92, 184, 142],
    horizonGlow: [84, 214, 146],
    voidBottom: [5, 11, 14],
    cloudFreq: 6,
    cloudFloorY: 0.57,
    seed: 3413,
    motif: 'greenFlashHorizon',
  },
  paperThinSky: {
    zenith: [66, 62, 74],
    mid: [122, 112, 98],
    cloudDark: [72, 66, 62],
    cloudLit: [176, 166, 146],
    horizonGlow: [134, 118, 96],
    voidBottom: [12, 11, 14],
    cloudFreq: 5,
    cloudFloorY: 0.56,
    seed: 3527,
    motif: 'paperThinSky',
  },
  phosphorescentBlueTwilight: {
    zenith: [10, 22, 46],
    mid: [28, 66, 108],
    cloudDark: [14, 32, 60],
    cloudLit: [98, 174, 206],
    horizonGlow: [68, 148, 182],
    voidBottom: [5, 10, 20],
    cloudFreq: 8,
    cloudFloorY: 0.58,
    seed: 3631,
    motif: 'phosphorescentBlueTwilight',
  },
  paintedMirageSky: {
    zenith: [46, 68, 72],
    mid: [112, 118, 92],
    cloudDark: [56, 70, 62],
    cloudLit: [184, 172, 134],
    horizonGlow: [152, 128, 86],
    voidBottom: [14, 16, 13],
    cloudFreq: 6,
    cloudFloorY: 0.57,
    seed: 3739,
    motif: 'paintedMirageSky',
  },
  saffronSmokeSky: {
    zenith: [12, 16, 36],
    mid: [48, 36, 64],
    cloudDark: [22, 16, 34],
    cloudLit: [194, 138, 62],
    horizonGlow: [156, 98, 48],
    voidBottom: [6, 6, 14],
    cloudFreq: 7,
    cloudFloorY: 0.58,
    seed: 3847,
    motif: 'saffronSmokeSky',
  },
  violetCraterAurora: {
    zenith: [10, 8, 24],
    mid: [44, 20, 68],
    cloudDark: [18, 10, 32],
    cloudLit: [154, 72, 166],
    horizonGlow: [176, 64, 112],
    voidBottom: [6, 4, 12],
    cloudFreq: 7,
    cloudFloorY: 0.57,
    seed: 3967,
    motif: 'violetCraterAurora',
  },
  copperDustFirmament: {
    zenith: [24, 16, 14],
    mid: [82, 46, 32],
    cloudDark: [36, 22, 18],
    cloudLit: [164, 104, 68],
    horizonGlow: [128, 78, 52],
    voidBottom: [8, 6, 5],
    cloudFreq: 8,
    cloudFloorY: 0.58,
    seed: 4073,
    motif: 'copperDustFirmament',
  },
  // 39-44: Armored Core: For Answer inspired high-speed ethereal haze & stratospheric velocity skyboxes
  alabasterHazeHorizon: {
    zenith: [118, 128, 138],
    mid: [188, 192, 190],
    cloudDark: [148, 154, 160],
    cloudLit: [244, 242, 232],
    horizonGlow: [250, 246, 230],
    voidBottom: [118, 122, 124],
    cloudFreq: 5,
    cloudFloorY: 0.57,
    seed: 4177,
    motif: 'alabasterHazeHorizon',
  },
  stratosphericVaporStreaks: {
    zenith: [66, 98, 134],
    mid: [148, 178, 206],
    cloudDark: [104, 136, 168],
    cloudLit: [232, 242, 250],
    horizonGlow: [238, 244, 248],
    voidBottom: [82, 104, 124],
    cloudFreq: 6,
    cloudFloorY: 0.57,
    seed: 4283,
    motif: 'stratosphericVaporStreaks',
  },
  kojimaParticleGlare: {
    zenith: [62, 108, 106],
    mid: [144, 196, 184],
    cloudDark: [96, 148, 142],
    cloudLit: [222, 252, 240],
    horizonGlow: [236, 255, 246],
    voidBottom: [68, 104, 102],
    cloudFreq: 5,
    cloudFloorY: 0.58,
    seed: 4391,
    motif: 'kojimaParticleGlare',
  },
  paleCyanVelocityMist: {
    zenith: [82, 124, 146],
    mid: [164, 204, 218],
    cloudDark: [118, 158, 178],
    cloudLit: [238, 250, 254],
    horizonGlow: [244, 252, 255],
    voidBottom: [88, 118, 132],
    cloudFreq: 5,
    cloudFloorY: 0.57,
    seed: 4493,
    motif: 'paleCyanVelocityMist',
  },
  overexposedSilverDrift: {
    zenith: [128, 126, 124],
    mid: [194, 190, 182],
    cloudDark: [156, 152, 146],
    cloudLit: [248, 244, 236],
    horizonGlow: [254, 250, 240],
    voidBottom: [112, 110, 108],
    cloudFreq: 4,
    cloudFloorY: 0.58,
    seed: 4603,
    motif: 'overexposedSilverDrift',
  },
  twilightVioletHazeStream: {
    zenith: [46, 38, 84],
    mid: [122, 92, 156],
    cloudDark: [72, 54, 112],
    cloudLit: [226, 184, 224],
    horizonGlow: [242, 192, 186],
    voidBottom: [42, 34, 62],
    cloudFreq: 6,
    cloudFloorY: 0.57,
    seed: 4721,
    motif: 'twilightVioletHazeStream',
  },
};

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function drawWrapped(w: number, fn: (offsetX: number) => void): void {
  fn(-w);
  fn(0);
  fn(w);
}

/**
 * Paint a rich, smooth painterly swirling cloud firmament + dark horizon abyss.
 * Uses 4 seamless noise octaves at full 1024x512 resolution for organic rough brushwork
 * without harsh pixelated blocks.
 */
function paintDrearyCloudBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: KfSkyPalette,
): void {
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const horizonY = h * spec.cloudFloorY;
  const scaleX = w / 512;
  const scaleY = h / 256;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      let col: [number, number, number];
      if (y > horizonY + 12 * scaleY) {
        const t = Math.min(1, (y - horizonY - 12 * scaleY) / (h * 0.14));
        col = lerp3(spec.cloudDark, spec.voidBottom, t);
      } else {
        const n1 = periodicNoise(x, y * 1.1, w, spec.cloudFreq, 7, spec.seed, h);
        const n2 = periodicNoise(
          x + n1 * 28 * scaleX,
          y * 1.7,
          w,
          spec.cloudFreq * 2,
          13,
          spec.seed + 37,
          h,
        );
        const n3 = periodicNoise(
          x - n2 * 14 * scaleX,
          y * 2.6,
          w,
          spec.cloudFreq * 4,
          23,
          spec.seed + 91,
          h,
        );
        const n4 = periodicNoise(
          x + n3 * 8 * scaleX,
          y * 4.2,
          w,
          spec.cloudFreq * 8,
          41,
          spec.seed + 173,
          h,
        );
        const billow = n1 * 0.48 + n2 * 0.28 + n3 * 0.15 + n4 * 0.09;

        const skyT = Math.min(1, v / Math.max(0.01, spec.cloudFloorY));
        const baseSky =
          skyT < 0.55
            ? lerp3(spec.zenith, spec.mid, skyT / 0.55)
            : lerp3(spec.mid, spec.horizonGlow, (skyT - 0.55) / 0.45);

        const cloudMask = Math.sin(Math.min(1, skyT) * Math.PI) * 0.92 + 0.08;
        const cWeight = Math.max(0, Math.min(1, (billow - 0.26) * 1.78)) * cloudMask;
        const cloudCol = lerp3(spec.cloudDark, spec.cloudLit, Math.pow(cWeight, 1.12));
        col = lerp3(baseSky, cloudCol, 0.72);

        const distToHorizon = horizonY + 12 * scaleY - y;
        const bandH = 26 * scaleY;
        if (distToHorizon < bandH) {
          const edgeNoise = (n2 - 0.5) * 16 * scaleY;
          const darkT = 1 - Math.max(0, Math.min(1, (distToHorizon + edgeNoise) / bandH));
          col = lerp3(col, spec.voidBottom, darkT * 0.92);
        }
      }

      const idx = (y * w + x) * 4;
      d[idx] = col[0];
      d[idx + 1] = col[1];
      d[idx + 2] = col[2];
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Draw jagged dark King's Field distant ridge silhouettes along the horizon so the sky sits behind eerie terrain.
 */
function drawDarkHorizonSilhouettes(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseY: number,
  amp: number,
  freq: number,
  seed: number,
  fill: string,
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 2) {
    const n1 = periodicNoise(x, 12, w, freq, 8, seed);
    const n2 = periodicNoise(x, 42, w, freq * 2, 16, seed + 19);
    const ridge = Math.pow(1 - Math.abs((n1 * 0.65 + n2 * 0.35) * 2 - 1), 1.4);
    ctx.lineTo(x, baseY - ridge * amp);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

/**
 * Paint each skybox's distinct disturbing, weird, outlandish centerpiece motif!
 */
function paintSurrealMotif(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: KfSkyPalette,
): void {
  const hy = h * spec.cloudFloorY;

  switch (spec.motif) {
    case 'bloodCloudHorizon': {
      // Classic KF3 churning red-black sky + distant ruined needle-spires & falling soot embers
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 6, 26, 9, 107, '#060203');
      ctx.fillStyle = '#0c0304';
      for (let i = 0; i < 12; i++) {
        const sx = (hash2(i, 1, 109) * w) | 0;
        const sh = 18 + hash2(i, 2, 109) * 34;
        ctx.beginPath();
        ctx.moveTo(sx - 5, hy + 8);
        ctx.lineTo(sx, hy - sh);
        ctx.lineTo(sx + 5, hy + 8);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(210, 68, 36, 0.55)';
      for (let i = 0; i < 48; i++) {
        const ex = hash2(i, 3, 111) * w;
        const ey = h * (0.14 + hash2(i, 4, 111) * 0.42);
        ctx.fillRect(ex, ey, 2, 2);
      }
      break;
    }

    case 'weepingUnblinkingEye': {
      // Giant pallid unblinking eye peering through torn cloud curtains, weeping black-red ichor
      const ex = w * 0.36;
      const ey = h * 0.28;
      drawWrapped(w, (off) => {
        const cx = ex + off;
        // Sunken shadow socket
        const sock = ctx.createRadialGradient(cx, ey, 8, cx, ey, 92);
        sock.addColorStop(0, 'rgba(8, 5, 10, 0.92)');
        sock.addColorStop(0.65, 'rgba(18, 12, 20, 0.55)');
        sock.addColorStop(1, 'rgba(10, 8, 14, 0)');
        ctx.fillStyle = sock;
        ctx.beginPath();
        ctx.ellipse(cx, ey, 96, 54, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pale bruised sclera
        ctx.fillStyle = '#b4aba4';
        ctx.beginPath();
        ctx.moveTo(cx - 72, ey);
        ctx.quadraticCurveTo(cx, ey - 46, cx + 72, ey);
        ctx.quadraticCurveTo(cx, ey + 42, cx - 72, ey);
        ctx.fill();

        // Bloodshot veins
        ctx.strokeStyle = 'rgba(116, 26, 28, 0.65)';
        ctx.lineWidth = 1.5;
        for (let v = -3; v <= 3; v++) {
          ctx.beginPath();
          ctx.moveTo(cx + (v < 0 ? -62 : 62), ey + v * 4);
          ctx.lineTo(cx + v * 12, ey + (v % 2 === 0 ? -6 : 6));
          ctx.stroke();
        }

        // Pale dead iris & void slit pupil
        ctx.fillStyle = '#4c3e4c';
        ctx.beginPath();
        ctx.arc(cx, ey, 23, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#070509';
        ctx.beginPath();
        ctx.ellipse(cx, ey, 7, 19, 0, 0, Math.PI * 2);
        ctx.fill();

        // Weeping dark ichor trails falling to horizon
        ctx.fillStyle = 'rgba(20, 8, 14, 0.72)';
        for (let t = -2; t <= 2; t++) {
          const tx = cx + t * 18;
          ctx.fillRect(tx - 2, ey + 24, 3, hy - ey);
        }
      });
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 20, 7, 211, '#050507');
      break;
    }

    case 'invertedCathedralSpires': {
      // Upside-down gothic cathedral spires hanging down from the suffocating ochre clouds
      ctx.fillStyle = '#120e0b';
      for (let i = 0; i < 14; i++) {
        const sx = (i / 14) * w + hash2(i, 1, 313) * 26;
        const spireH = 44 + hash2(i, 2, 313) * 72;
        const spireW = 10 + hash2(i, 3, 313) * 14;
        drawWrapped(w, (off) => {
          const x = sx + off;
          ctx.fillStyle = '#120e0b';
          ctx.fillRect(x - spireW * 0.5, 0, spireW, spireH * 0.55);
          ctx.beginPath();
          ctx.moveTo(x - spireW * 0.65, spireH * 0.55);
          ctx.lineTo(x, spireH);
          ctx.lineTo(x + spireW * 0.65, spireH * 0.55);
          ctx.closePath();
          ctx.fill();
          // Faint dead amber slit window
          ctx.fillStyle = 'rgba(190, 142, 72, 0.45)';
          ctx.fillRect(x - 1.5, spireH * 0.22, 3, 12);
        });
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 22, 8, 317, '#080605');
      break;
    }

    case 'colossalRibcageHorizon': {
      // Colossal calcified bone ribs arching up from bruised rust fog
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 20, 7, 419, '#080404');
      for (let i = 0; i < 10; i++) {
        const bx = (i / 10) * w + 18;
        const dir = i % 2 === 0 ? 1 : -1;
        const ribH = 68 + hash2(i, 2, 421) * 44;
        drawWrapped(w, (off) => {
          const x = bx + off;
          ctx.strokeStyle = '#9c8a78';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(x, hy + 14);
          ctx.quadraticCurveTo(x + dir * 32, hy - ribH * 0.65, x + dir * 10, hy - ribH);
          ctx.stroke();
          ctx.strokeStyle = '#2a1816';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x + 3, hy + 14);
          ctx.quadraticCurveTo(x + dir * 35, hy - ribH * 0.65, x + dir * 12, hy - ribH);
          ctx.stroke();
        });
      }
      break;
    }

    case 'danglingIronChains': {
      // Endless rusted iron chains & meat-hooks hanging down from pitch-black zenith
      for (let i = 0; i < 18; i++) {
        const cx = (i / 18) * w + hash2(i, 1, 521) * 20;
        const len = 62 + hash2(i, 2, 521) * (hy - 58);
        const thick = 2.5 + hash2(i, 3, 521) * 2.5;
        drawWrapped(w, (off) => {
          const x = cx + off;
          ctx.strokeStyle = i % 3 === 0 ? '#181a1f' : '#2e2a29';
          ctx.lineWidth = thick;
          for (let y = 2; y < len; y += 11) {
            ctx.beginPath();
            ctx.ellipse(x, y, thick * 1.4, 5, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          // Heavy hook/shackle at tip
          ctx.beginPath();
          ctx.arc(x, len + 5, 5, 0, Math.PI * 1.45);
          ctx.stroke();
        });
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 18, 9, 523, '#050608');
      break;
    }

    case 'bleedingSkyWound': {
      // Jagged vertical crimson rift torn open across dead grey storm clouds
      const wx = w * 0.48;
      drawWrapped(w, (off) => {
        const x = wx + off;
        const glow = ctx.createRadialGradient(x, h * 0.3, 6, x, h * 0.3, 110);
        glow.addColorStop(0, 'rgba(196, 34, 38, 0.85)');
        glow.addColorStop(0.5, 'rgba(116, 18, 24, 0.38)');
        glow.addColorStop(1, 'rgba(40, 10, 14, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - 115, 0, 230, hy + 10);

        ctx.fillStyle = '#090204';
        ctx.beginPath();
        ctx.moveTo(x - 2, 10);
        ctx.lineTo(x + 14, h * 0.22);
        ctx.lineTo(x + 7, h * 0.34);
        ctx.lineTo(x + 18, h * 0.46);
        ctx.lineTo(x + 2, hy + 6);
        ctx.lineTo(x - 14, h * 0.44);
        ctx.lineTo(x - 5, h * 0.31);
        ctx.lineTo(x - 15, h * 0.19);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#df3c3a';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      });
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 22, 8, 619, '#060405');
      break;
    }

    case 'hollowTwinMoons': {
      // Two cracked hollow moons hovering in sickly sulphur-ochre storm bands
      const moons = [
        { x: w * 0.3, y: h * 0.26, r: 30 },
        { x: w * 0.43, y: h * 0.32, r: 21 },
      ];
      for (const m of moons) {
        drawWrapped(w, (off) => {
          const x = m.x + off;
          const halo = ctx.createRadialGradient(x, m.y, m.r * 0.6, x, m.y, m.r * 2.4);
          halo.addColorStop(0, 'rgba(182, 168, 96, 0.48)');
          halo.addColorStop(1, 'rgba(60, 54, 24, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(x, m.y, m.r * 2.4, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#b9ae78';
          ctx.beginPath();
          ctx.arc(x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();

          // Hollow blackened center cavity
          ctx.fillStyle = '#18160c';
          ctx.beginPath();
          ctx.arc(x + m.r * 0.14, m.y + m.r * 0.06, m.r * 0.56, 0, Math.PI * 2);
          ctx.fill();

          // Jagged cracks
          ctx.strokeStyle = '#221f12';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x - m.r * 0.9, m.y - 4);
          ctx.lineTo(x - m.r * 0.25, m.y + 3);
          ctx.moveTo(x + m.r * 0.1, m.y - m.r * 0.95);
          ctx.lineTo(x + m.r * 0.25, m.y - m.r * 0.3);
          ctx.stroke();
        });
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 20, 8, 727, '#070604');
      break;
    }

    case 'skeletalReachMire': {
      // Colossal fossilized skeletal hands reaching up out of sickly mire mist
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 18, 7, 829, '#050907');
      const hands = [w * 0.22, w * 0.62, w * 0.86];
      for (let hIdx = 0; hIdx < hands.length; hIdx++) {
        const hx = hands[hIdx];
        const scale = hIdx === 0 ? 1.05 : hIdx === 1 ? 0.85 : 0.72;
        drawWrapped(w, (off) => {
          const x = hx + off;
          ctx.fillStyle = '#6c7662';
          ctx.strokeStyle = '#141c16';
          ctx.lineWidth = 2;
          // Palm
          ctx.fillRect(x - 16 * scale, hy - 22 * scale, 32 * scale, 32 * scale);
          // 5 gnarled elongated bone fingers clawing the clouds
          const angles = [-0.52, -0.25, 0.0, 0.24, 0.48];
          const lens = [48, 66, 76, 64, 46];
          for (let f = 0; f < 5; f++) {
            const fx0 = x + (f - 2) * 7 * scale;
            const fy0 = hy - 20 * scale;
            const fx1 = fx0 + Math.sin(angles[f]) * lens[f] * 0.55 * scale;
            const fy1 = fy0 - Math.cos(angles[f]) * lens[f] * 0.55 * scale;
            const fx2 = fx1 + Math.sin(angles[f] * 0.5) * lens[f] * 0.45 * scale;
            const fy2 = fy1 - lens[f] * 0.45 * scale;
            ctx.strokeStyle = '#8b967c';
            ctx.lineWidth = 5 * scale;
            ctx.beginPath();
            ctx.moveTo(fx0, fy0);
            ctx.lineTo(fx1, fy1);
            ctx.lineTo(fx2, fy2);
            ctx.stroke();
          }
        });
      }
      break;
    }

    case 'floatingFacelessMonoliths': {
      // Tilted obsidian slabs & broken arches floating horizontally across bruised plum overcast
      for (let i = 0; i < 12; i++) {
        const mx = (i / 12) * w + hash2(i, 1, 937) * 24;
        const my = h * (0.12 + hash2(i, 2, 937) * 0.34);
        const mw = 14 + hash2(i, 3, 937) * 22;
        const mh = 32 + hash2(i, 4, 937) * 44;
        const rot = (hash2(i, 5, 937) - 0.5) * 0.65;
        drawWrapped(w, (off) => {
          ctx.save();
          ctx.translate(mx + off, my);
          ctx.rotate(rot);
          ctx.fillStyle = '#15101d';
          ctx.fillRect(-mw * 0.5, -mh * 0.5, mw, mh);
          ctx.strokeStyle = 'rgba(138, 118, 166, 0.5)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(-mw * 0.5, -mh * 0.5, mw, mh);
          ctx.restore();
        });
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 22, 8, 941, '#07050a');
      break;
    }

    case 'silentHoodedWatchers': {
      // Ring of towering faceless hooded silhouettes watching along the crimson-black horizon
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 16, 7, 1039, '#070304');
      for (let i = 0; i < 9; i++) {
        const gx = (i / 9) * w + 28;
        const gh = 54 + (i % 3) * 18;
        drawWrapped(w, (off) => {
          const x = gx + off;
          ctx.fillStyle = '#090305';
          ctx.beginPath();
          ctx.moveTo(x - 24, hy + 12);
          ctx.lineTo(x - 16, hy - gh * 0.68);
          ctx.lineTo(x, hy - gh);
          ctx.lineTo(x + 16, hy - gh * 0.68);
          ctx.lineTo(x + 24, hy + 12);
          ctx.closePath();
          ctx.fill();
          // Pale rim light along hood edge
          ctx.strokeStyle = 'rgba(168, 62, 54, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });
      }
      break;
    }

    case 'crackedSkullMoon': {
      // Massive fractured ivory skull-moon grinning faintly through sickly swamp-ochre clouds
      const sx = w * 0.52;
      const sy = h * 0.27;
      drawWrapped(w, (off) => {
        const x = sx + off;
        ctx.fillStyle = '#a4a07a';
        ctx.beginPath();
        ctx.arc(x, sy, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x - 22, sy + 20, 44, 22);

        // Hollow black sockets & nasal cavity
        ctx.fillStyle = '#12140c';
        ctx.beginPath();
        ctx.ellipse(x - 13, sy + 2, 9, 11, 0, 0, Math.PI * 2);
        ctx.ellipse(x + 13, sy + 2, 9, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x, sy + 12);
        ctx.lineTo(x - 5, sy + 22);
        ctx.lineTo(x + 5, sy + 22);
        ctx.closePath();
        ctx.fill();

        // Teeth slots
        for (let t = -3; t <= 3; t++) {
          ctx.fillRect(x + t * 6 - 1, sy + 30, 2, 12);
        }
        // Forehead fracture
        ctx.strokeStyle = '#12140c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 6, sy - 38);
        ctx.lineTo(x + 4, sy - 20);
        ctx.lineTo(x - 3, sy - 8);
        ctx.stroke();
      });
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 22, 8, 1153, '#060705');
      break;
    }

    case 'gallowsTreeHorizon': {
      // Endless crooked gallows trees & hanging iron cages against dried-blood twilight
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 18, 8, 1277, '#060203');
      for (let i = 0; i < 11; i++) {
        const tx = (i / 11) * w + 16;
        const th = 42 + hash2(i, 2, 1279) * 34;
        drawWrapped(w, (off) => {
          const x = tx + off;
          ctx.strokeStyle = '#090303';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(x, hy + 10);
          ctx.lineTo(x + 4, hy - th);
          ctx.lineTo(x + 26, hy - th + 4);
          ctx.stroke();
          // Hanging iron gibbet cage
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x + 22, hy - th + 4);
          ctx.lineTo(x + 22, hy - th + 18);
          ctx.stroke();
          ctx.strokeRect(x + 17, hy - th + 18, 10, 14);
        });
      }
      break;
    }

    case 'petrifiedMothFirmament': {
      // Colossal dusty bone-grey moth wings with hollow eyespots spanning the ash sky
      const mx = w * 0.5;
      const my = h * 0.3;
      drawWrapped(w, (off) => {
        const x = mx + off;
        for (const side of [-1, 1]) {
          ctx.fillStyle = 'rgba(124, 116, 104, 0.58)';
          ctx.beginPath();
          ctx.moveTo(x, my);
          ctx.quadraticCurveTo(x + side * 95, my - 64, x + side * 155, my - 18);
          ctx.quadraticCurveTo(x + side * 124, my + 38, x, my + 24);
          ctx.closePath();
          ctx.fill();
          // Hollow dark eyespot
          ctx.fillStyle = '#171514';
          ctx.beginPath();
          ctx.arc(x + side * 84, my - 12, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#c4bab0';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.fillStyle = '#1a1816';
        ctx.fillRect(x - 7, my - 26, 14, 58);
      });
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 22, 8, 1373, '#070606');
      break;
    }

    case 'meatVeinedCumulus': {
      // Pulsing arterial dark veins branching across bruised flesh clouds
      ctx.strokeStyle = 'rgba(54, 8, 14, 0.72)';
      for (let i = 0; i < 16; i++) {
        let vx = hash2(i, 1, 1481) * w;
        let vy = h * (0.08 + hash2(i, 2, 1481) * 0.36);
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        for (let s = 0; s < 6; s++) {
          vx += (hash2(i * 7 + s, 3, 1483) - 0.5) * 44;
          vy += (hash2(i * 7 + s, 4, 1483) - 0.35) * 26;
          ctx.lineTo(vx, vy);
        }
        ctx.stroke();
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 24, 9, 1487, '#080304');
      break;
    }

    case 'brokenAstrolabeHaze': {
      // Shattered rusted brass astrolabe rings suspended in dead amber-rust smog
      const ax = w * 0.44;
      const ay = h * 0.3;
      drawWrapped(w, (off) => {
        const x = ax + off;
        ctx.strokeStyle = '#8e6638';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(x, ay, 82, 34, -0.25, 0.1, Math.PI * 1.75);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x, ay, 58, 56, 0.4, 0.5, Math.PI * 1.9);
        ctx.stroke();
        ctx.strokeStyle = '#24180c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 90, ay - 22);
        ctx.lineTo(x + 88, ay + 24);
        ctx.moveTo(x - 16, ay - 68);
        ctx.lineTo(x + 18, ay + 66);
        ctx.stroke();
      });
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 20, 8, 1583, '#080503');
      break;
    }

    case 'bleedingCoronaEclipse': {
      // Black void sun ringed by jagged blood corona pouring downward ash streaks
      const ex = w * 0.5;
      const ey = h * 0.28;
      drawWrapped(w, (off) => {
        const x = ex + off;
        const corona = ctx.createRadialGradient(x, ey, 22, x, ey, 96);
        corona.addColorStop(0, 'rgba(218, 34, 24, 0.92)');
        corona.addColorStop(0.45, 'rgba(128, 14, 14, 0.48)');
        corona.addColorStop(1, 'rgba(20, 3, 4, 0)');
        ctx.fillStyle = corona;
        ctx.beginPath();
        ctx.arc(x, ey, 96, 0, Math.PI * 2);
        ctx.fill();

        // Downward blood-soot drips
        ctx.fillStyle = 'rgba(120, 14, 14, 0.55)';
        for (let k = -4; k <= 4; k++) {
          ctx.fillRect(x + k * 7, ey + 20, 2, hy - ey);
        }

        // Pitch-black sun disk
        ctx.fillStyle = '#040102';
        ctx.beginPath();
        ctx.arc(x, ey, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d42c24';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      });
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 24, 9, 1709, '#030102');
      break;
    }

    case 'voidWhirlpoolSky': {
      // Swirling black vortex pulling bruised clouds inward
      const vx = w * 0.5;
      const vy = h * 0.25;
      drawWrapped(w, (off) => {
        const x = vx + off;
        for (let ring = 0; ring < 6; ring++) {
          ctx.strokeStyle = ring % 2 === 0 ? 'rgba(110, 88, 134, 0.52)' : 'rgba(18, 12, 26, 0.85)';
          ctx.lineWidth = 4 - ring * 0.3;
          ctx.beginPath();
          for (let a = 0; a < Math.PI * 3.2; a += 0.22) {
            const rad = 10 + a * (11 + ring * 1.4);
            const px = x + Math.cos(a + ring * 0.9) * rad;
            const py = vy + Math.sin(a + ring * 0.9) * rad * 0.54;
            if (a === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.fillStyle = '#030205';
        ctx.beginPath();
        ctx.ellipse(x, vy, 20, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 20, 8, 1787, '#030206');
      break;
    }

    case 'slitPupilEclipse': {
      // Cold vertical slit-pupil eclipse radiating pale dead-blue arcs
      const ex = w * 0.42;
      const ey = h * 0.27;
      drawWrapped(w, (off) => {
        const x = ex + off;
        const glow = ctx.createRadialGradient(x, ey, 8, x, ey, 84);
        glow.addColorStop(0, 'rgba(154, 198, 224, 0.78)');
        glow.addColorStop(0.5, 'rgba(54, 88, 118, 0.35)');
        glow.addColorStop(1, 'rgba(10, 18, 28, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, ey, 84, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#9ec4d8';
        ctx.beginPath();
        ctx.arc(x, ey, 28, 0, Math.PI * 2);
        ctx.fill();

        // Sharp vertical reptilian slit
        ctx.fillStyle = '#04070c';
        ctx.beginPath();
        ctx.ellipse(x, ey, 5, 25, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 24, 9, 1901, '#030508');
      break;
    }

    case 'weepingMarbleBusts': {
      // Faceless pale cracked marble busts looming out of pitch-black slate fog
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 18, 7, 2003, '#050608');
      const busts = [w * 0.2, w * 0.54, w * 0.84];
      for (let i = 0; i < busts.length; i++) {
        const bx = busts[i];
        const sc = i === 1 ? 1.15 : 0.85;
        drawWrapped(w, (off) => {
          const x = bx + off;
          ctx.fillStyle = '#7e838c';
          // Shoulders & neck
          ctx.beginPath();
          ctx.ellipse(x, hy + 6, 36 * sc, 24 * sc, 0, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(x - 10 * sc, hy - 28 * sc, 20 * sc, 26 * sc);
          // Faceless head oval
          ctx.beginPath();
          ctx.ellipse(x, hy - 48 * sc, 20 * sc, 26 * sc, 0, 0, Math.PI * 2);
          ctx.fill();
          // Dark tar tears running from brow down blank face
          ctx.fillStyle = '#111318';
          ctx.fillRect(x - 8 * sc, hy - 50 * sc, 3 * sc, 34 * sc);
          ctx.fillRect(x + 5 * sc, hy - 50 * sc, 3 * sc, 34 * sc);
        });
      }
      break;
    }

    case 'invertedSeaCliffs': {
      // Upside-down frozen basalt cliffs hanging from the zenith with pale icicle curtains
      ctx.fillStyle = '#0d1519';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let x = 0; x <= w; x += 4) {
        const n = periodicNoise(x, 20, w, 10, 6, 2111);
        const drop = 24 + Math.pow(n, 1.5) * 76;
        ctx.lineTo(x, drop);
      }
      ctx.lineTo(w, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(138, 174, 184, 0.45)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 24; i++) {
        const ix = hash2(i, 1, 2113) * w;
        const iy = 38 + hash2(i, 2, 2113) * 34;
        ctx.beginPath();
        ctx.moveTo(ix, iy);
        ctx.lineTo(ix, iy + 26 + hash2(i, 3, 2113) * 24);
        ctx.stroke();
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 22, 8, 2129, '#040709');
      break;
    }

    case 'driftingVoidOctahedrons': {
      // Silent swarm of dark floating iron octahedrons and needles
      for (let i = 0; i < 16; i++) {
        const ox = (i / 16) * w + hash2(i, 1, 2213) * 24;
        const oy = h * (0.12 + hash2(i, 2, 2213) * 0.36);
        const r = 8 + hash2(i, 3, 2213) * 16;
        drawWrapped(w, (off) => {
          const x = ox + off;
          ctx.fillStyle = '#120b09';
          ctx.beginPath();
          ctx.moveTo(x, oy - r * 1.4);
          ctx.lineTo(x + r, oy);
          ctx.lineTo(x, oy + r * 1.4);
          ctx.lineTo(x - r, oy);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(176, 114, 78, 0.65)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        });
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 20, 8, 2221, '#050303');
      break;
    }

    case 'peelingParchmentVoid': {
      // Torn jagged seams peeling back to show pitch-black starless void behind the sky
      for (let i = 0; i < 5; i++) {
        const px = (i / 5) * w + 38;
        const py = h * (0.16 + (i % 2) * 0.14);
        drawWrapped(w, (off) => {
          const x = px + off;
          ctx.fillStyle = '#020202';
          ctx.beginPath();
          ctx.moveTo(x - 38, py - 14);
          ctx.lineTo(x + 28, py - 24);
          ctx.lineTo(x + 44, py + 18);
          ctx.lineTo(x - 24, py + 26);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#c4b48a';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        });
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 20, 7, 2333, '#040403');
      break;
    }

    case 'hollowBoneCrown': {
      // Colossal horizontal ring of jagged calcified bone spikes over cinder clouds
      const cx = w * 0.5;
      const cy = h * 0.28;
      drawWrapped(w, (off) => {
        const x = cx + off;
        ctx.strokeStyle = '#b49e84';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(x, cy, 98, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#b49e84';
        for (let s = 0; s < 14; s++) {
          const a = (s / 14) * Math.PI * 2;
          const sx = x + Math.cos(a) * 96;
          const sy = cy + Math.sin(a) * 20;
          const sh = 18 + (s % 2) * 14;
          ctx.beginPath();
          ctx.moveTo(sx - 5, sy);
          ctx.lineTo(sx, sy - sh);
          ctx.lineTo(sx + 5, sy);
          ctx.closePath();
          ctx.fill();
        }
      });
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 22, 8, 2423, '#040202');
      break;
    }

    case 'threeEclipsingRings': {
      // Three ghostly pale overlapping eclipse rings over rotting marsh mist
      const cx = w * 0.5;
      const cy = h * 0.28;
      const offsets = [-34, 0, 34];
      for (const dx of offsets) {
        drawWrapped(w, (off) => {
          const x = cx + dx + off;
          ctx.fillStyle = '#070c08';
          ctx.beginPath();
          ctx.arc(x, cy, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#9ac088';
          ctx.lineWidth = 3;
          ctx.stroke();
        });
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 20, 8, 2531, '#030604');
      break;
    }

    case 'crookedIronSpires': {
      // Bent iron lightning spires & pale dead forks inside purple-black gloom
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 18, 9, 2647, '#040307');
      for (let i = 0; i < 12; i++) {
        const sx = (i / 12) * w + 18;
        const sh = 38 + hash2(i, 1, 2657) * 42;
        drawWrapped(w, (off) => {
          const x = sx + off;
          ctx.strokeStyle = '#0d0916';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(x, hy + 10);
          ctx.lineTo(x + (i % 2 === 0 ? 7 : -7), hy - sh);
          ctx.stroke();
          if (i % 3 === 0) {
            ctx.strokeStyle = 'rgba(186, 158, 228, 0.72)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x + (i % 2 === 0 ? 7 : -7), hy - sh);
            ctx.lineTo(x - 10, hy - sh - 22);
            ctx.lineTo(x + 8, hy - sh - 44);
            ctx.stroke();
          }
        });
      }
      break;
    }

    case 'coiledCloudSerpent': {
      // Colossal shadowy segmented worm curling inside bruised crimson clouds
      ctx.strokeStyle = '#120408';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const y = h * 0.28 + Math.sin((x / w) * Math.PI * 4) * 34;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // Segment ribs along the worm body
      ctx.strokeStyle = 'rgba(148, 52, 58, 0.55)';
      ctx.lineWidth = 2;
      for (let x = 8; x < w; x += 14) {
        const y = h * 0.28 + Math.sin((x / w) * Math.PI * 4) * 34;
        ctx.beginPath();
        ctx.moveTo(x, y - 10);
        ctx.lineTo(x, y + 10);
        ctx.stroke();
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 22, 8, 2749, '#040203');
      break;
    }

    case 'drownedBellTowers': {
      // Sunken crooked bell towers & drifting dark kelp wisps behind teal-black fog
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 16, 7, 2857, '#030607');
      for (let i = 0; i < 8; i++) {
        const tx = (i / 8) * w + 24;
        const th = 48 + (i % 3) * 18;
        const lean = (i % 2 === 0 ? 1 : -1) * 8;
        drawWrapped(w, (off) => {
          const x = tx + off;
          ctx.fillStyle = '#0a1618';
          ctx.beginPath();
          ctx.moveTo(x - 12, hy + 10);
          ctx.lineTo(x - 9 + lean, hy - th);
          ctx.lineTo(x + 9 + lean, hy - th);
          ctx.lineTo(x + 12, hy + 10);
          ctx.closePath();
          ctx.fill();
          // Bell arch cutout
          ctx.fillStyle = '#2d4d50';
          ctx.fillRect(x - 4 + lean, hy - th + 6, 8, 12);
        });
      }
      break;
    }

    case 'abyssalMaelstrom': {
      // Churning black-violet vortex with broken reality shards
      const mx = w * 0.5;
      const my = h * 0.27;
      drawWrapped(w, (off) => {
        const x = mx + off;
        for (let i = 0; i < 7; i++) {
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(156, 78, 192, 0.65)' : 'rgba(14, 4, 22, 0.88)';
          ctx.lineWidth = 5 - i * 0.4;
          ctx.beginPath();
          ctx.ellipse(x, my, 24 + i * 16, 12 + i * 7, i * 0.22, 0, Math.PI * 1.85);
          ctx.stroke();
        }
        ctx.fillStyle = '#030106';
        ctx.beginPath();
        ctx.ellipse(x, my, 18, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 24, 9, 2971, '#030105');
      break;
    }

    case 'sunkenNerveVoid': {
      // Pale branching neural tendrils sprawling across pitch black
      ctx.strokeStyle = 'rgba(104, 178, 162, 0.55)';
      for (let i = 0; i < 14; i++) {
        let nx = (i / 14) * w;
        let ny = 6;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        for (let s = 0; s < 7; s++) {
          nx += (hash2(i * 11 + s, 1, 3083) - 0.5) * 34;
          ny += 16 + hash2(i * 11 + s, 2, 3083) * 14;
          ctx.lineTo(nx, ny);
        }
        ctx.stroke();
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 20, 8, 3089, '#020506');
      break;
    }

    case 'fracturedEternity': {
      // Shattered obsidian sky-glass panes leaking cold crimson-ash light
      ctx.strokeStyle = 'rgba(206, 86, 104, 0.72)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const fx = (i / 12) * w + 16;
        const fy = h * (0.12 + hash2(i, 1, 3191) * 0.34);
        drawWrapped(w, (off) => {
          const x = fx + off;
          ctx.fillStyle = 'rgba(10, 4, 8, 0.82)';
          ctx.beginPath();
          ctx.moveTo(x - 22, fy - 12);
          ctx.lineTo(x + 18, fy - 24);
          ctx.lineTo(x + 28, fy + 14);
          ctx.lineTo(x - 14, fy + 22);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 22, 9, 3203, '#030103');
      break;
    }

    case 'redNightFurnace': {
      // Cities of the Red Night: baleful crimson-violet furnace glow over northern desert mesas + falling meteors
      const fx = w * 0.28;
      const fy = hy - 8;
      drawWrapped(w, (off) => {
        const cx = fx + off;
        const furn = ctx.createRadialGradient(cx, fy, 6, cx, fy, 138);
        furn.addColorStop(0, 'rgba(255, 198, 152, 0.88)');
        furn.addColorStop(0.28, 'rgba(228, 76, 62, 0.68)');
        furn.addColorStop(0.62, 'rgba(132, 32, 74, 0.36)');
        furn.addColorStop(1, 'rgba(28, 10, 30, 0)');
        ctx.fillStyle = furn;
        ctx.beginPath();
        ctx.arc(cx, fy, 138, Math.PI, Math.PI * 2);
        ctx.fill();
      });
      // Seashell-pink to violet aurora ribbons high overhead
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle =
          i % 2 === 0 ? 'rgba(246, 178, 168, 0.34)' : 'rgba(176, 86, 148, 0.32)';
        ctx.lineWidth = 7 - i * 1.2;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const y = h * (0.13 + i * 0.055) + Math.sin((x / w) * Math.PI * 4 + i * 1.4) * 11;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // Diagonal blazing meteor streaks
      for (let m = 0; m < 10; m++) {
        const mx = hash2(m, 1, 3319) * w;
        const my = h * (0.07 + hash2(m, 2, 3319) * 0.32);
        const len = 18 + hash2(m, 3, 3319) * 28;
        const grad = ctx.createLinearGradient(mx, my, mx - len, my - len * 0.55);
        grad.addColorStop(0, 'rgba(255, 224, 178, 0.92)');
        grad.addColorStop(1, 'rgba(232, 78, 62, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx - len, my - len * 0.55);
        ctx.stroke();
      }
      // Flat-topped red desert mesas along horizon
      ctx.fillStyle = '#0c0409';
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i < 16; i++) {
        const x0 = (i / 16) * w;
        const x1 = ((i + 1) / 16) * w;
        const mesaH = i % 3 === 0 ? 22 + (i % 5) * 4 : 9 + (i % 4) * 3;
        ctx.lineTo(x0 + 4, hy + 4 - mesaH);
        ctx.lineTo(x1 - 4, hy + 4 - mesaH);
        ctx.lineTo(x1, hy + 6);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'greenFlashHorizon': {
      // Luminous emerald green flash exploding over a glassy becalmed dusk sea + phantom white rigging
      const gx = w * 0.62;
      const gy = hy - 4;
      drawWrapped(w, (off) => {
        const cx = gx + off;
        const flash = ctx.createRadialGradient(cx, gy, 3, cx, gy, 118);
        flash.addColorStop(0, 'rgba(218, 255, 224, 0.96)');
        flash.addColorStop(0.24, 'rgba(84, 236, 152, 0.72)');
        flash.addColorStop(0.6, 'rgba(34, 148, 112, 0.34)');
        flash.addColorStop(1, 'rgba(14, 34, 46, 0)');
        ctx.fillStyle = flash;
        ctx.beginPath();
        ctx.ellipse(cx, gy, 128, 72, 0, Math.PI, Math.PI * 2);
        ctx.fill();

        // Emerald rays fanning skyward
        ctx.strokeStyle = 'rgba(138, 255, 192, 0.28)';
        ctx.lineWidth = 2.2;
        for (let r = -4; r <= 4; r++) {
          const ang = -Math.PI * 0.5 + r * 0.24;
          ctx.beginPath();
          ctx.moveTo(cx, gy);
          ctx.lineTo(cx + Math.cos(ang) * 110, gy + Math.sin(ang) * 86);
          ctx.stroke();
        }
      });
      // Distant phantom tall-ship masts & rigging silhouettes on the sea line
      ctx.strokeStyle = 'rgba(224, 248, 236, 0.45)';
      ctx.lineWidth = 1.1;
      for (const sx of [w * 0.24, w * 0.66]) {
        drawWrapped(w, (off) => {
          const x = sx + off;
          for (const mo of [-10, 0, 10]) {
            const mh = mo === 0 ? 32 : 24;
            ctx.beginPath();
            ctx.moveTo(x + mo, hy + 4);
            ctx.lineTo(x + mo, hy - mh);
            ctx.moveTo(x + mo - 7, hy - mh * 0.68);
            ctx.lineTo(x + mo + 7, hy - mh * 0.68);
            ctx.moveTo(x + mo - 5, hy - mh * 0.42);
            ctx.lineTo(x + mo + 5, hy - mh * 0.42);
            ctx.stroke();
          }
        });
      }
      // Smooth glassy sea band below horizon
      const seaGrad = ctx.createLinearGradient(0, hy + 2, 0, h);
      seaGrad.addColorStop(0, '#0c2426');
      seaGrad.addColorStop(0.25, '#071418');
      seaGrad.addColorStop(1, '#03080b');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, hy + 2, w, h - hy);
      break;
    }

    case 'paperThinSky': {
      // Torn paper-thin painted sky dome revealing dark clockwork stars behind jagged diagonal rips
      for (let t = 0; t < 3; t++) {
        const tx = w * (0.2 + t * 0.31);
        const ty = h * (0.14 + (t % 2) * 0.12);
        drawWrapped(w, (off) => {
          const cx = tx + off;
          // Dark starlit void revealed behind the paper rip
          ctx.fillStyle = '#090b16';
          ctx.beginPath();
          ctx.moveTo(cx - 38, ty - 14);
          ctx.lineTo(cx - 6, ty - 24);
          ctx.lineTo(cx + 42, ty - 6);
          ctx.lineTo(cx + 16, ty + 18);
          ctx.lineTo(cx - 26, ty + 10);
          ctx.closePath();
          ctx.fill();

          // Faint brass clockwork ring & pinprick stars inside the tear
          ctx.strokeStyle = 'rgba(202, 174, 114, 0.58)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(cx + 4, ty - 3, 12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#e8e4d4';
          for (let s = 0; s < 9; s++) {
            const sx = cx - 22 + hash2(s, t, 3539) * 48;
            const sy = ty - 12 + hash2(s, t + 9, 3539) * 22;
            ctx.fillRect(sx, sy, 1.4, 1.4);
          }

          // Curled pale paper-edge rim around tear
          ctx.strokeStyle = 'rgba(232, 224, 204, 0.85)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(cx - 38, ty - 14);
          ctx.lineTo(cx - 6, ty - 24);
          ctx.lineTo(cx + 42, ty - 6);
          ctx.lineTo(cx + 16, ty + 18);
          ctx.lineTo(cx - 26, ty + 10);
          ctx.closePath();
          ctx.stroke();
        });
      }
      // Tattered translucent banners of rain hanging below the seams
      ctx.strokeStyle = 'rgba(184, 180, 174, 0.25)';
      ctx.lineWidth = 1;
      for (let r = 0; r < 34; r++) {
        const rx = hash2(r, 1, 3557) * w;
        const ry = h * (0.28 + hash2(r, 2, 3557) * 0.14);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, hy + 8);
        ctx.stroke();
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 7, 18, 8, 3571, '#0e0d10');
      break;
    }

    case 'phosphorescentBlueTwilight': {
      // Eerie noon blue twilight with sputtered arc-light halos & drifting luminescent spore-motes
      for (let i = 0; i < 4; i++) {
        const ax = w * (0.14 + i * 0.24);
        const ay = h * (0.24 + (i % 2) * 0.1);
        drawWrapped(w, (off) => {
          const cx = ax + off;
          const halo = ctx.createRadialGradient(cx, ay, 2, cx, ay, 48);
          halo.addColorStop(0, 'rgba(208, 248, 255, 0.82)');
          halo.addColorStop(0.35, 'rgba(92, 196, 232, 0.42)');
          halo.addColorStop(1, 'rgba(20, 62, 108, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(cx, ay, 48, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      // Drifting phosphorescent motes across the twilight vault
      for (let p = 0; p < 70; p++) {
        const px = hash2(p, 1, 3643) * w;
        const py = h * (0.08 + hash2(p, 2, 3643) * 0.46);
        const rad = 0.8 + hash2(p, 3, 3643) * 1.6;
        ctx.fillStyle = p % 3 === 0 ? 'rgba(182, 244, 255, 0.72)' : 'rgba(124, 214, 232, 0.48)';
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      // Distant canal towers & arches rising from mist
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 6, 16, 7, 3659, '#060f1c');
      ctx.fillStyle = '#081526';
      for (let t = 0; t < 7; t++) {
        const tx = (t / 7) * w + 22;
        const th = 22 + (t % 3) * 14;
        ctx.fillRect(tx - 5, hy - th, 10, th + 8);
        ctx.fillStyle = 'rgba(168, 238, 255, 0.65)';
        ctx.fillRect(tx - 1.5, hy - th + 5, 3, 5);
        ctx.fillStyle = '#081526';
      }
      break;
    }

    case 'paintedMirageSky': {
      // Surreal Port Roger trompe-l'oeil painted canvas sky with impossible suspended stone arches & faint seams
      // Subtle vertical canvas-panel seams hinting the sky itself is a painted stage cyclorama
      ctx.strokeStyle = 'rgba(34, 40, 32, 0.22)';
      ctx.lineWidth = 1;
      for (let s = 1; s < 8; s++) {
        const sx = (s / 8) * w;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, hy + 8);
        ctx.stroke();
      }
      // Impossible mirage canyon arches floating above hazy desert horizon
      for (let a = 0; a < 3; a++) {
        const ax = w * (0.18 + a * 0.32);
        const ay = hy - 20 - (a % 2) * 14;
        drawWrapped(w, (off) => {
          const cx = ax + off;
          ctx.strokeStyle = 'rgba(64, 58, 46, 0.58)';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.arc(cx, ay + 24, 34, Math.PI, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(210, 194, 148, 0.42)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, ay + 24, 38, Math.PI * 1.05, Math.PI * 1.95);
          ctx.stroke();
        });
      }
      // Pale painted clouds with crisp theatrical outlines
      for (let c = 0; c < 6; c++) {
        const cx0 = (c / 6) * w + 28;
        const cy0 = h * (0.16 + (c % 3) * 0.08);
        drawWrapped(w, (off) => {
          const cx = cx0 + off;
          ctx.fillStyle = 'rgba(224, 212, 174, 0.36)';
          ctx.beginPath();
          ctx.ellipse(cx, cy0, 36, 11, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 22, cy0 - 6, 22, 9, 0, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 6, 20, 6, 3761, '#121611');
      break;
    }

    case 'saffronSmokeSky': {
      // Curling saffron & violet smoke bands over a star-dusted cobalt firmament + luminous floating blossoms
      // Starfield in upper zenith
      for (let s = 0; s < 95; s++) {
        const sx = hash2(s, 1, 3853) * w;
        const sy = h * (0.04 + hash2(s, 2, 3853) * 0.38);
        ctx.fillStyle = s % 5 === 0 ? 'rgba(255, 226, 162, 0.82)' : 'rgba(226, 232, 255, 0.55)';
        ctx.fillRect(sx, sy, 1.3, 1.3);
      }
      // Curling saffron incense ribbons
      for (let b = 0; b < 5; b++) {
        ctx.strokeStyle =
          b % 2 === 0 ? 'rgba(224, 164, 72, 0.38)' : 'rgba(154, 92, 168, 0.28)';
        ctx.lineWidth = 9 - b;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 6) {
          const y = h * (0.24 + b * 0.055) + Math.sin((x / w) * Math.PI * 4 + b * 1.1) * 14;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // Pale luminous gardenia blossoms drifting like dying stars
      for (let g = 0; g < 6; g++) {
        const gx = w * (0.1 + g * 0.16);
        const gy = h * (0.16 + (g % 3) * 0.1);
        drawWrapped(w, (off) => {
          const cx = gx + off;
          const glow = ctx.createRadialGradient(cx, gy, 1, cx, gy, 18);
          glow.addColorStop(0, 'rgba(255, 246, 218, 0.85)');
          glow.addColorStop(0.5, 'rgba(232, 198, 134, 0.32)');
          glow.addColorStop(1, 'rgba(232, 198, 134, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, gy, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(252, 248, 236, 0.88)';
          for (let p = 0; p < 5; p++) {
            const ang = (p / 5) * Math.PI * 2 + g;
            ctx.beginPath();
            ctx.ellipse(cx + Math.cos(ang) * 4.5, gy + Math.sin(ang) * 4.5, 4.2, 2.2, ang, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 7, 18, 8, 3877, '#06060e');
      break;
    }

    case 'violetCraterAurora': {
      // Pitch indigo night split by violet-rose aurora curtains rising from a glowing desert crater + twin pale moons
      for (let s = 0; s < 80; s++) {
        const sx = hash2(s, 1, 3989) * w;
        const sy = h * (0.04 + hash2(s, 2, 3989) * 0.34);
        ctx.fillStyle = 'rgba(236, 224, 255, 0.62)';
        ctx.fillRect(sx, sy, 1.2, 1.2);
      }
      // Vertical shimmering violet-rose aurora curtains
      for (let c = 0; c < 18; c++) {
        const cx = (c / 18) * w + 12;
        const topY = h * (0.08 + hash2(c, 3, 3989) * 0.16);
        const grad = ctx.createLinearGradient(cx, topY, cx, hy);
        grad.addColorStop(0, 'rgba(182, 86, 214, 0)');
        grad.addColorStop(0.45, c % 2 === 0 ? 'rgba(196, 86, 192, 0.42)' : 'rgba(232, 96, 134, 0.36)');
        grad.addColorStop(1, 'rgba(124, 34, 98, 0.08)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - 10, topY, 20, hy - topY);
      }
      // Twin pale asymmetric moons
      drawWrapped(w, (off) => {
        ctx.fillStyle = '#e8dff2';
        ctx.beginPath();
        ctx.arc(w * 0.34 + off, h * 0.22, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#cbb8dc';
        ctx.beginPath();
        ctx.arc(w * 0.42 + off, h * 0.28, 7.5, 0, Math.PI * 2);
        ctx.fill();
      });
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 22, 7, 4001, '#06030c');
      break;
    }

    case 'copperDustFirmament': {
      // Tarnished copper clouds dripping verdigris streaks over stepped oasis ziggurats & telegraph silhouettes
      ctx.strokeStyle = 'rgba(84, 164, 146, 0.34)';
      ctx.lineWidth = 1.6;
      for (let v = 0; v < 28; v++) {
        const vx = hash2(v, 1, 4091) * w;
        const vy = h * (0.14 + hash2(v, 2, 4091) * 0.22);
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx, vy + 28 + hash2(v, 3, 4091) * 32);
        ctx.stroke();
      }
      // Stepped ziggurat silhouettes along the horizon
      ctx.fillStyle = '#0d0807';
      for (let z = 0; z < 5; z++) {
        const zx = (z / 5) * w + 48;
        drawWrapped(w, (off) => {
          const x = zx + off;
          ctx.fillRect(x - 28, hy - 8, 56, 18);
          ctx.fillRect(x - 20, hy - 18, 40, 12);
          ctx.fillRect(x - 12, hy - 27, 24, 10);
          // Tiny amber beacon atop ziggurat
          ctx.fillStyle = 'rgba(246, 174, 84, 0.78)';
          ctx.fillRect(x - 2, hy - 31, 4, 4);
          ctx.fillStyle = '#0d0807';
        });
      }
      drawDarkHorizonSilhouettes(ctx, w, h, hy + 8, 14, 9, 4099, '#080504');
      break;
    }

    case 'alabasterHazeHorizon':
    case 'overexposedSilverDrift': {
      const isSilver = spec.motif === 'overexposedSilverDrift';
      // Blinding overexposed sun-halo bloom melting into white-gold horizon haze
      drawWrapped(w, (off) => {
        const sx = w * (isSilver ? 0.62 : 0.38) + off;
        const sy = hy - 14;
        const sunBloom = ctx.createRadialGradient(sx, sy, 4, sx, sy, 120);
        sunBloom.addColorStop(0, 'rgba(255, 254, 246, 0.96)');
        sunBloom.addColorStop(0.28, 'rgba(252, 246, 228, 0.62)');
        sunBloom.addColorStop(0.65, 'rgba(232, 232, 226, 0.22)');
        sunBloom.addColorStop(1, 'rgba(232, 232, 226, 0)');
        ctx.fillStyle = sunBloom;
        ctx.beginPath();
        ctx.arc(sx, sy, 120, 0, Math.PI * 2);
        ctx.fill();
      });
      // High-altitude wind-sheared cirrus velocity streaks sweeping horizontally across the sky
      for (let i = 0; i < 36; i++) {
        const y0 = h * (0.07 + hash2(i, 1, spec.seed) * 0.45);
        const x0 = hash2(i, 2, spec.seed) * w;
        const len = 75 + hash2(i, 3, spec.seed) * 145;
        const tilt = (hash2(i, 4, spec.seed) - 0.5) * 10;
        const alpha = 0.14 + hash2(i, 5, spec.seed) * 0.26;
        drawWrapped(w, (off) => {
          const g = ctx.createLinearGradient(x0 + off, y0, x0 + off + len, y0 + tilt);
          g.addColorStop(0, 'rgba(255, 252, 244, 0)');
          g.addColorStop(0.35, `rgba(255, 253, 246, ${alpha.toFixed(2)})`);
          g.addColorStop(0.75, `rgba(238, 242, 246, ${(alpha * 0.7).toFixed(2)})`);
          g.addColorStop(1, 'rgba(255, 252, 244, 0)');
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.4 + hash2(i, 6, spec.seed) * 3.8;
          ctx.beginPath();
          ctx.moveTo(x0 + off, y0);
          ctx.lineTo(x0 + off + len, y0 + tilt);
          ctx.stroke();
        });
      }
      // Luminous milky horizon veil + ghostly distant megastructure spires fading in haze
      const veil = ctx.createLinearGradient(0, hy - 34, 0, hy + 26);
      veil.addColorStop(0, 'rgba(246, 244, 236, 0)');
      veil.addColorStop(0.52, 'rgba(250, 248, 240, 0.78)');
      veil.addColorStop(1, 'rgba(218, 220, 218, 0.22)');
      ctx.fillStyle = veil;
      ctx.fillRect(0, hy - 34, w, 60);
      for (let m = 0; m < 10; m++) {
        const mx = (m / 10) * w + hash2(m, 9, spec.seed) * 28;
        const mh = 18 + hash2(m, 10, spec.seed) * 36;
        const mw = 5 + hash2(m, 11, spec.seed) * 9;
        drawWrapped(w, (off) => {
          ctx.fillStyle = isSilver ? 'rgba(132, 134, 138, 0.22)' : 'rgba(148, 152, 158, 0.2)';
          ctx.fillRect(mx + off, hy - mh + 6, mw, mh);
        });
      }
      break;
    }

    case 'stratosphericVaporStreaks':
    case 'paleCyanVelocityMist': {
      const isCyan = spec.motif === 'paleCyanVelocityMist';
      // Sweeping diagonal contrail / jetstream streaks giving constant high-speed altitude sensation
      for (let i = 0; i < 44; i++) {
        const x0 = hash2(i, 1, spec.seed) * w;
        const y0 = h * (0.05 + hash2(i, 2, spec.seed) * 0.46);
        const len = 90 + hash2(i, 3, spec.seed) * 180;
        const dy = -12 - hash2(i, 4, spec.seed) * 18;
        const a = 0.16 + hash2(i, 5, spec.seed) * 0.34;
        drawWrapped(w, (off) => {
          const g = ctx.createLinearGradient(x0 + off, y0, x0 + off + len, y0 + dy);
          g.addColorStop(0, 'rgba(240, 250, 255, 0)');
          g.addColorStop(0.3, `rgba(246, 252, 255, ${a.toFixed(2)})`);
          g.addColorStop(0.8, `rgba(204, 236, 250, ${(a * 0.6).toFixed(2)})`);
          g.addColorStop(1, 'rgba(240, 250, 255, 0)');
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.1 + hash2(i, 6, spec.seed) * 2.8;
          ctx.beginPath();
          ctx.moveTo(x0 + off, y0);
          ctx.lineTo(x0 + off + len, y0 + dy);
          ctx.stroke();
        });
      }
      // Radiant atmospheric horizon glare band
      const band = ctx.createLinearGradient(0, hy - 38, 0, hy + 24);
      band.addColorStop(0, 'rgba(232, 248, 255, 0)');
      band.addColorStop(0.5, isCyan ? 'rgba(238, 254, 255, 0.84)' : 'rgba(236, 246, 255, 0.78)');
      band.addColorStop(1, 'rgba(170, 206, 224, 0.18)');
      ctx.fillStyle = band;
      ctx.fillRect(0, hy - 38, w, 62);
      // Faint soaring silhouette rings / Cradle-style orbital arc in the upper stratosphere
      drawWrapped(w, (off) => {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(w * 0.5 + off, hy + 18, 210, 82, -0.06, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      });
      break;
    }

    case 'kojimaParticleGlare': {
      // Luminous ACFA ionized turquoise-emerald haze curtains & glowing solar wash
      drawWrapped(w, (off) => {
        const sx = w * 0.48 + off;
        const sy = hy - 22;
        const glare = ctx.createRadialGradient(sx, sy, 6, sx, sy, 130);
        glare.addColorStop(0, 'rgba(244, 255, 250, 0.96)');
        glare.addColorStop(0.32, 'rgba(174, 248, 226, 0.56)');
        glare.addColorStop(0.68, 'rgba(126, 214, 198, 0.2)');
        glare.addColorStop(1, 'rgba(126, 214, 198, 0)');
        ctx.fillStyle = glare;
        ctx.beginPath();
        ctx.arc(sx, sy, 130, 0, Math.PI * 2);
        ctx.fill();
      });
      // Sweeping diagonal shimmering Kojima mist ribbons
      for (let i = 0; i < 32; i++) {
        const x0 = hash2(i, 1, spec.seed) * w;
        const y0 = h * (0.08 + hash2(i, 2, spec.seed) * 0.46);
        const len = 80 + hash2(i, 3, spec.seed) * 140;
        const a = 0.14 + hash2(i, 4, spec.seed) * 0.24;
        drawWrapped(w, (off) => {
          const g = ctx.createLinearGradient(x0 + off, y0, x0 + off + len, y0 - 16);
          g.addColorStop(0, 'rgba(196, 255, 238, 0)');
          g.addColorStop(0.45, `rgba(218, 255, 244, ${a.toFixed(2)})`);
          g.addColorStop(1, 'rgba(196, 255, 238, 0)');
          ctx.strokeStyle = g;
          ctx.lineWidth = 2.0 + hash2(i, 5, spec.seed) * 4.2;
          ctx.beginPath();
          ctx.moveTo(x0 + off, y0);
          ctx.lineTo(x0 + off + len, y0 - 16);
          ctx.stroke();
        });
      }
      const mist = ctx.createLinearGradient(0, hy - 34, 0, hy + 26);
      mist.addColorStop(0, 'rgba(214, 255, 242, 0)');
      mist.addColorStop(0.5, 'rgba(232, 255, 246, 0.78)');
      mist.addColorStop(1, 'rgba(148, 204, 192, 0.2)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, hy - 34, w, 60);
      break;
    }

    case 'twilightVioletHazeStream': {
      // Dreamlike ACFA dusk: rose-gold horizon bloom + high-speed violet-silver sky ribbons
      drawWrapped(w, (off) => {
        const sx = w * 0.32 + off;
        const sy = hy - 10;
        const bloom = ctx.createRadialGradient(sx, sy, 4, sx, sy, 118);
        bloom.addColorStop(0, 'rgba(255, 232, 214, 0.92)');
        bloom.addColorStop(0.35, 'rgba(240, 174, 198, 0.48)');
        bloom.addColorStop(0.72, 'rgba(146, 108, 186, 0.18)');
        bloom.addColorStop(1, 'rgba(146, 108, 186, 0)');
        ctx.fillStyle = bloom;
        ctx.beginPath();
        ctx.arc(sx, sy, 118, 0, Math.PI * 2);
        ctx.fill();
      });
      for (let i = 0; i < 38; i++) {
        const x0 = hash2(i, 1, spec.seed) * w;
        const y0 = h * (0.06 + hash2(i, 2, spec.seed) * 0.46);
        const len = 85 + hash2(i, 3, spec.seed) * 165;
        const dy = -10 - hash2(i, 4, spec.seed) * 14;
        const a = 0.14 + hash2(i, 5, spec.seed) * 0.28;
        drawWrapped(w, (off) => {
          const g = ctx.createLinearGradient(x0 + off, y0, x0 + off + len, y0 + dy);
          g.addColorStop(0, 'rgba(255, 214, 234, 0)');
          g.addColorStop(0.4, i % 3 === 0 ? `rgba(255, 224, 196, ${a.toFixed(2)})` : `rgba(226, 194, 248, ${a.toFixed(2)})`);
          g.addColorStop(1, 'rgba(255, 214, 234, 0)');
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.2 + hash2(i, 6, spec.seed) * 3.0;
          ctx.beginPath();
          ctx.moveTo(x0 + off, y0);
          ctx.lineTo(x0 + off + len, y0 + dy);
          ctx.stroke();
        });
      }
      const duskVeil = ctx.createLinearGradient(0, hy - 32, 0, hy + 24);
      duskVeil.addColorStop(0, 'rgba(244, 194, 192, 0)');
      duskVeil.addColorStop(0.5, 'rgba(246, 202, 196, 0.72)');
      duskVeil.addColorStop(1, 'rgba(104, 78, 134, 0.18)');
      ctx.fillStyle = duskVeil;
      ctx.fillRect(0, hy - 32, w, 56);
      break;
    }
  }
}

/**
 * Adds a delicate painterly canvas-tooth grain without coarse color banding or blocky pixelation,
 * giving every skybox a rich tactile hand-painted matte atmosphere.
 */
function applyPainterlyCanvasTooth(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const weaveY = (y & 3) === 0 ? 1.5 : -0.5;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const n = (hash2(x, y, seed + 701) - 0.5) * 9.5;
      const weaveX = (x & 3) === 0 ? 1.0 : -0.35;
      const delta = n + weaveX + weaveY;
      d[i] = Math.max(0, Math.min(255, d[i] + delta));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + delta * 0.96));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + delta * 0.92));
    }
  }
  ctx.putImageData(img, 0, 0);
}

function createDrearyKfSkybox(theme: SkyboxTheme, maxAnisotropy: number): THREE.CanvasTexture {
  const w = SKYBOX_TEXTURE_WIDTH;
  const h = SKYBOX_TEXTURE_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;

  const spec = SKY_SPECS[theme];
  paintDrearyCloudBase(ctx, w, h, spec);

  ctx.save();
  ctx.scale(w / 512, h / 256);
  paintSurrealMotif(ctx, 512, 256, spec);
  ctx.restore();

  applyPainterlyCanvasTooth(ctx, w, h, spec.seed);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createAllDrearyKfSkyboxes(
  maxAnisotropy: number,
): Record<SkyboxTheme, THREE.CanvasTexture> {
  const out = {} as Record<SkyboxTheme, THREE.CanvasTexture>;
  const themes = Object.keys(SKY_SPECS) as SkyboxTheme[];
  for (const theme of themes) {
    out[theme] = createDrearyKfSkybox(theme, maxAnisotropy);
  }
  return out;
}
