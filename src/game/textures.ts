import * as THREE from 'three';
import { createAllDrearyKfSkyboxes } from './skyboxes';
import type { SkyboxTheme } from './types';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export interface RoomTextureSet {
  // Outdoor Weeping Pine Woods biome
  forestFloorColor: THREE.CanvasTexture;
  forestWallColor: THREE.CanvasTexture;
  forestPillar: THREE.CanvasTexture;

  // Weird Veined Crimson-and-Ivory DOS Marble biome (Psycho Patrol R / Consumer Softproducts)
  marbleColor: THREE.CanvasTexture;
  marbleBump: THREE.CanvasTexture;
  marbleRoughness: THREE.CanvasTexture;
  flagstoneColor: THREE.CanvasTexture;
  flagstoneBump: THREE.CanvasTexture;
  wallColor: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  ceilingColor: THREE.CanvasTexture;
  pillarMarble: THREE.CanvasTexture;

  // Marbled Meat-Stone / Flesh-Concrete Abattoir biome (Psycho Patrol R meat absurdity!)
  meatFloorColor: THREE.CanvasTexture;
  meatWallColor: THREE.CanvasTexture;
  meatPillar: THREE.CanvasTexture;

  // Sunken Peat Bog biome
  mireFloorColor: THREE.CanvasTexture;
  mireFloorRoughness: THREE.CanvasTexture;
  mireWallColor: THREE.CanvasTexture;
  mirePillar: THREE.CanvasTexture;

  // Ancient HoMM Castle Keep biome
  boneFloorColor: THREE.CanvasTexture;
  boneWallColor: THREE.CanvasTexture;
  bonePillar: THREE.CanvasTexture;

  // Iron Catacomb biome
  rustFloorColor: THREE.CanvasTexture;
  rustFloorBump: THREE.CanvasTexture;
  rustWallColor: THREE.CanvasTexture;
  rustPillar: THREE.CanvasTexture;

  // Walkable 3D Tavern Interior textures
  tavernFloorColor: THREE.CanvasTexture;
  tavernWallColor: THREE.CanvasTexture;
  tavernCeilingColor: THREE.CanvasTexture;
  tavernHearthColor: THREE.CanvasTexture;

  // Rough 1995 DOS City Building Exterior textures (matching cobblestone grit)
  townPlasterWall: THREE.CanvasTexture;
  townStoneWall: THREE.CanvasTexture;
  townBrickWall: THREE.CanvasTexture;
  townRoofShingle: THREE.CanvasTexture;
  townTimberTrim: THREE.CanvasTexture;
  townDoorWood: THREE.CanvasTexture;
  townWindowPane: THREE.CanvasTexture;

  // Stair tread & jumping platform capstone
  stairTreadColor: THREE.CanvasTexture;
  platformTopColor: THREE.CanvasTexture;

  // 3D Tree bark, foliage, snow-pine, deadwood, rock & bush textures (rough 1995 DOS pixel-art)
  treeBarkColor: THREE.CanvasTexture;
  treeFoliageColor: THREE.CanvasTexture;
  snowTreeFoliage: THREE.CanvasTexture;
  deadTreeBark: THREE.CanvasTexture;
  roughRock: THREE.CanvasTexture;
  roughBush: THREE.CanvasTexture;

  // New DCSS / Red-Night Dungeon Biome rough DOS textures
  cavesFloorColor: THREE.CanvasTexture;
  cavesWallColor: THREE.CanvasTexture;
  cavesPillar: THREE.CanvasTexture;
  volcanoFloorColor: THREE.CanvasTexture;
  volcanoWallColor: THREE.CanvasTexture;
  volcanoPillar: THREE.CanvasTexture;
  lavaFloorColor: THREE.CanvasTexture;
  iceFloorColor: THREE.CanvasTexture;
  iceWallColor: THREE.CanvasTexture;
  icePillar: THREE.CanvasTexture;
  swampFloorColor: THREE.CanvasTexture;
  swampWallColor: THREE.CanvasTexture;
  swampPillar: THREE.CanvasTexture;
  boardwalkFloorColor: THREE.CanvasTexture;
  redNightFloorColor: THREE.CanvasTexture;
  redNightWallColor: THREE.CanvasTexture;
  redNightPillar: THREE.CanvasTexture;
  saltFlatsFloorColor: THREE.CanvasTexture;
  saltFlatsWallColor: THREE.CanvasTexture;
  saltFlatsPillar: THREE.CanvasTexture;
  fungalFloorColor: THREE.CanvasTexture;
  fungalWallColor: THREE.CanvasTexture;
  fungalPillar: THREE.CanvasTexture;
  obsidianFloorColor: THREE.CanvasTexture;
  obsidianWallColor: THREE.CanvasTexture;
  obsidianPillar: THREE.CanvasTexture;
  sunkenRuinsFloorColor: THREE.CanvasTexture;
  sunkenRuinsWallColor: THREE.CanvasTexture;
  sunkenRuinsPillar: THREE.CanvasTexture;
  amberDunesFloorColor: THREE.CanvasTexture;
  amberDunesWallColor: THREE.CanvasTexture;
  amberDunesPillar: THREE.CanvasTexture;
  basaltColumnsFloorColor: THREE.CanvasTexture;
  basaltColumnsWallColor: THREE.CanvasTexture;
  basaltColumnsPillar: THREE.CanvasTexture;
  petrifiedGroveFloorColor: THREE.CanvasTexture;
  petrifiedGroveWallColor: THREE.CanvasTexture;
  petrifiedGrovePillar: THREE.CanvasTexture;
  crimsonSanctuaryFloorColor: THREE.CanvasTexture;
  crimsonSanctuaryWallColor: THREE.CanvasTexture;
  crimsonSanctuaryPillar: THREE.CanvasTexture;
  crystalCavernsFloorColor: THREE.CanvasTexture;
  crystalCavernsWallColor: THREE.CanvasTexture;
  crystalCavernsPillar: THREE.CanvasTexture;
  abyssFloorColor: THREE.CanvasTexture;
  abyssWallColor: THREE.CanvasTexture;
  abyssPillar: THREE.CanvasTexture;

  // Cohesive rough 1995 DOS 3D prop & furniture textures
  roughIron: THREE.CanvasTexture;
  roughCloth: THREE.CanvasTexture;
  roughPlank: THREE.CanvasTexture;
  roughWater: THREE.CanvasTexture;
  vaultGoldTrim: THREE.CanvasTexture;
  roughCrateWood: THREE.CanvasTexture;
  mossyCobbleStone: THREE.CanvasTexture;
  roughBottle: THREE.CanvasTexture;

  // Dedicated Castle/Crypt Masonry, Biome Ceilings & Dungeon Architectural Textures
  castleFloorColor: THREE.CanvasTexture;
  castleWallColor: THREE.CanvasTexture;
  cryptFloorColor: THREE.CanvasTexture;
  cryptWallColor: THREE.CanvasTexture;
  dungeonVaultCeiling: THREE.CanvasTexture;
  dungeonCavernCeiling: THREE.CanvasTexture;
  dungeonFleshCeiling: THREE.CanvasTexture;
  dungeonBannerCloth: THREE.CanvasTexture;
  dungeonCarvedFrieze: THREE.CanvasTexture;
  dungeonRuneMosaic: THREE.CanvasTexture;

  // 28 Distinct Surreal DOS / Pulp Codex / HoMM 360° Skyboxes!
  skyboxes: Record<SkyboxTheme, THREE.CanvasTexture>;
  contactShadow: THREE.CanvasTexture;
  mistPuff: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2(x: number, y: number, seed: number): number {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise(x: number, y: number, scale: number, seed: number): number {
  const sx = x / scale;
  const sy = y / scale;
  const ix = Math.floor(sx);
  const iy = Math.floor(sy);
  const fx = sx - ix;
  const fy = sy - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function periodicNoise(
  x: number,
  y: number,
  w: number,
  periodX: number,
  scaleY: number,
  seed: number,
): number {
  const ux = (x / w) * periodX;
  const uy = y / scaleY;
  const ix = Math.floor(ux);
  const iy = Math.floor(uy);
  const fx = ux - ix;
  const fy = uy - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const ix0 = ((ix % periodX) + periodX) % periodX;
  const ix1 = (ix0 + 1) % periodX;
  const a = hash2(ix0, iy, seed);
  const b = hash2(ix1, iy, seed);
  const c = hash2(ix0, iy + 1, seed);
  const e = hash2(ix1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
}

function makeCanvas(size: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function finalizeLinearTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Authentic 1995 DOS VGA 256-color finish — Bayer 4x4 ordered dithering & crisp pixel crunch.
 */
function dosVgaFinish(
  ctx: CanvasRenderingContext2D,
  size: number,
  brightness: number,
  desat: number,
  grainStrength: number,
  seed: number,
  tint: [number, number, number] = [1.0, 1.0, 1.0],
  levels = 16,
): void {
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  const step = 255 / levels;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];

      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      const shade = 0.85 + valueNoise(x, y, 22, seed + 11) * 0.3;
      const grain = (hash2(x, y, seed + 37) - 0.5) * grainStrength;
      const bayer = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * step * 0.85;

      const nr = (r * (1 - desat) + lum * desat) * brightness * shade * tint[0] + grain + bayer;
      const ng = (g * (1 - desat) + lum * desat) * brightness * shade * tint[1] + grain + bayer;
      const nb = (b * (1 - desat) + lum * desat) * brightness * shade * tint[2] + grain + bayer;

      d[i] = Math.max(0, Math.min(255, Math.round(nr / step) * step));
      d[i + 1] = Math.max(0, Math.min(255, Math.round(ng / step) * step));
      d[i + 2] = Math.max(0, Math.min(255, Math.round(nb / step) * step));
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * BIOME 1 — WEIRD VEINED CRIMSON & IVORY MARBLE (Psycho Patrol R / Consumer Softproducts absurd luxury!)
 */
function createWeirdMarbleTextures(maxAnisotropy: number): {
  floorColor: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  wallColor: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  ceilingColor: THREE.CanvasTexture;
  pillar: THREE.CanvasTexture;
} {
  const size = 128;
  const { canvas: fCanvas, ctx: fCtx } = makeCanvas(size);
  const { canvas: fbCanvas, ctx: fbCtx } = makeCanvas(size);
  const { canvas: frCanvas, ctx: frCtx } = makeCanvas(size);

  // Polished cream-rose-crimson veined marble tiles with dark oxblood grout & brass corners
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const tileX = Math.floor(x / 64);
      const tileY = Math.floor(y / 64);
      const alt = (tileX + tileY) % 2 === 0;
      const warp = valueNoise(x, y, 14, 101) * 18 + valueNoise(x, y, 6, 137) * 8;
      const vein = Math.abs(Math.sin((x * 0.08 + y * 0.065 + warp * 0.22)));
      const fineVein = Math.abs(Math.sin((x * 0.14 - y * 0.11 + warp * 0.35)));
      const isCrimsonVein = vein < 0.15 || fineVein < 0.08;
      const isGoldFleck = fineVein < 0.035;

      let r: number;
      let g: number;
      let b: number;
      if (isGoldFleck) {
        r = 216; g = 178; b = 88;
      } else if (isCrimsonVein) {
        r = alt ? 156 : 122;
        g = alt ? 38 : 26;
        b = alt ? 36 : 28;
      } else if (alt) {
        // Warm ivory-cream marble with rose blush
        const v = 0.65 + vein * 0.35;
        r = Math.round(196 + v * 42);
        g = Math.round(168 + v * 36);
        b = Math.round(154 + v * 32);
      } else {
        // Oxblood porphyry marble
        const v = 0.5 + vein * 0.5;
        r = Math.round(126 + v * 44);
        g = Math.round(44 + v * 28);
        b = Math.round(40 + v * 24);
      }
      fCtx.fillStyle = `rgb(${r},${g},${b})`;
      fCtx.fillRect(x, y, 2, 2);

      const bv = isCrimsonVein ? 115 : 196;
      fbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      fbCtx.fillRect(x, y, 2, 2);
      const rv = isCrimsonVein ? 150 : 62;
      frCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      frCtx.fillRect(x, y, 2, 2);
    }
  }

  // Deep beveled marble slab seams + inlaid brass diamonds
  fCtx.fillStyle = '#2d1212';
  fCtx.fillRect(0, 0, size, 3);
  fCtx.fillRect(0, 63, size, 3);
  fCtx.fillRect(0, 0, 3, size);
  fCtx.fillRect(63, 0, 3, size);
  fCtx.fillStyle = '#d4af52';
  fCtx.fillRect(61, 61, 6, 6);
  fCtx.fillRect(0, 0, 4, 4);

  dosVgaFinish(fCtx, size, 1.02, 0.05, 14, 181, [1.04, 0.96, 0.94], 15);
  dosVgaFinish(fbCtx, size, 1.0, 1.0, 12, 191, [1, 1, 1], 16);

  // Veined Porphyry & Cream Marble Wainscot Wall with uncanny arterial veins & brass frieze
  const { canvas: wCanvas, ctx: wCtx } = makeCanvas(size);
  const { canvas: wbCanvas, ctx: wbCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const warp = valueNoise(x, y, 16, 223) * 20;
      const band = Math.abs(Math.sin(x * 0.07 + y * 0.05 + warp * 0.25));
      const dado = y > size * 0.68;
      let r: number;
      let g: number;
      let b: number;
      if (dado) {
        // Reddish butcher-porphyry lower wall dado
        r = band < 0.16 ? 218 : Math.round(124 + band * 48);
        g = band < 0.16 ? 196 : Math.round(38 + band * 26);
        b = band < 0.16 ? 178 : Math.round(36 + band * 22);
      } else {
        // Pale veined marble upper slab with crimson streaks
        r = band < 0.16 ? 158 : Math.round(188 + band * 38);
        g = band < 0.16 ? 34 : Math.round(166 + band * 32);
        b = band < 0.16 ? 32 : Math.round(150 + band * 26);
      }
      wCtx.fillStyle = `rgb(${r},${g},${b})`;
      wCtx.fillRect(x, y, 2, 2);
      const bv = dado ? 175 : 148;
      wbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      wbCtx.fillRect(x, y, 2, 2);
    }
  }
  // Architectural panel borders & tarnished brass molding
  wCtx.fillStyle = '#381515';
  wCtx.fillRect(0, 0, size, 8);
  wCtx.fillRect(0, Math.floor(size * 0.66), size, 5);
  wCtx.fillRect(0, size - 6, size, 6);
  wCtx.fillStyle = '#cca249';
  wCtx.fillRect(0, 8, size, 3);
  wCtx.fillRect(0, Math.floor(size * 0.65), size, 2);
  wCtx.strokeStyle = 'rgba(62, 18, 18, 0.72)';
  wCtx.lineWidth = 3;
  wCtx.strokeRect(8, 18, 48, 56);
  wCtx.strokeRect(72, 18, 48, 56);

  dosVgaFinish(wCtx, size, 0.98, 0.05, 16, 263, [1.04, 0.95, 0.93], 15);
  dosVgaFinish(wbCtx, size, 1.0, 1.0, 14, 269, [1, 1, 1], 16);

  // Coffered Dark Crimson & Brass Ceiling
  const { canvas: cCanvas, ctx: cCtx } = makeCanvas(size);
  cCtx.fillStyle = '#341c1a';
  cCtx.fillRect(0, 0, size, size);
  cCtx.strokeStyle = '#6e322b';
  cCtx.lineWidth = 8;
  cCtx.strokeRect(4, 4, size - 8, size - 8);
  cCtx.strokeStyle = '#b58d40';
  cCtx.lineWidth = 2;
  cCtx.strokeRect(14, 14, size - 28, size - 28);
  cCtx.fillStyle = '#472522';
  cCtx.fillRect(18, 18, size - 36, size - 36);
  dosVgaFinish(cCtx, size, 0.94, 0.08, 14, 317, [1.04, 0.95, 0.92], 14);

  const pillar = createPillarTexture(
    maxAnisotropy,
    ['#6e2323', '#d4b8ad', '#541b1b'],
    'rgba(255, 226, 210, 0.34)',
    [1.06, 0.94, 0.92],
    613,
    false,
  );

  return {
    floorColor: finalizeColorTexture(fCanvas, maxAnisotropy),
    floorBump: finalizeLinearTexture(fbCanvas, maxAnisotropy),
    floorRoughness: finalizeLinearTexture(frCanvas, maxAnisotropy),
    wallColor: finalizeColorTexture(wCanvas, maxAnisotropy),
    wallBump: finalizeLinearTexture(wbCanvas, maxAnisotropy),
    ceilingColor: finalizeColorTexture(cCanvas, maxAnisotropy),
    pillar,
  };
}

/**
 * BIOME 2 — MARBLED MEAT-STONE & FLESH-CONCRETE (Psycho Patrol R / Consumer Softproducts meat absurdity!)
 */
function createMeatTextures(maxAnisotropy: number): {
  floorColor: THREE.CanvasTexture;
  wallColor: THREE.CanvasTexture;
  pillar: THREE.CanvasTexture;
} {
  const size = 128;

  // Floor: Butcher-marbled crimson ribeye flagstones + cream fat marbling + drainage grates
  const { canvas: fCanvas, ctx: fCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const w1 = valueNoise(x, y, 12, 5003) * 24;
      const w2 = valueNoise(x, y, 6, 5021) * 10;
      const sinew = Math.abs(Math.sin(x * 0.09 + y * 0.04 + (w1 + w2) * 0.22));
      const fiber = Math.sin(y * 0.45 + w1 * 0.3) * 14;
      const isFat = sinew < 0.14;
      const isDeep = sinew > 0.82;
      let r: number;
      let g: number;
      let b: number;
      if (isFat) {
        // Creamy glistening intramuscular tallow marbling
        r = Math.round(234 + fiber * 0.4);
        g = Math.round(202 + fiber * 0.35);
        b = Math.round(176 + fiber * 0.3);
      } else if (isDeep) {
        // Dark clotted burgundy muscle
        r = Math.round(92 + fiber * 0.5);
        g = Math.round(20 + fiber * 0.2);
        b = Math.round(22 + fiber * 0.2);
      } else {
        // Rich raw butcher-red beef grain
        r = Math.round(156 + sinew * 48 + fiber);
        g = Math.round(42 + sinew * 20 + fiber * 0.35);
        b = Math.round(38 + sinew * 16 + fiber * 0.3);
      }
      fCtx.fillStyle = `rgb(${Math.max(0, Math.min(255, r))},${Math.max(0, Math.min(255, g))},${Math.max(0, Math.min(255, b))})`;
      fCtx.fillRect(x, y, 2, 2);
    }
  }
  // Brutalist concrete/meat slab seams + recessed brass rivets
  fCtx.fillStyle = '#330d0d';
  fCtx.fillRect(0, 62, size, 4);
  fCtx.fillRect(62, 0, 4, size);
  fCtx.fillStyle = '#b59454';
  for (const [rx, ry] of [[6, 6], [56, 6], [6, 56], [56, 56], [70, 70], [120, 70], [70, 120], [120, 120]]) {
    fCtx.fillRect(rx, ry, 4, 4);
  }
  dosVgaFinish(fCtx, size, 1.0, 0.04, 16, 5051, [1.06, 0.93, 0.92], 15);

  // Wall: Ribbed Terracotta-Meat Brutalist Panels with vertical sinew striations & bone-white mortar
  const { canvas: wCanvas, ctx: wCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const row = Math.floor(y / 32);
      const off = (row % 2) * 32;
      const bx = (x + off) % 64;
      const by = y % 32;
      const n = valueNoise(x, y, 10, 5113) * 18;
      const stria = Math.abs(Math.sin(y * 0.18 + x * 0.06 + n * 0.25));
      if (bx < 3 || by < 3) {
        // Creamy bone-fat mortar seams
        wCtx.fillStyle = '#d4bca4';
      } else if (stria < 0.16) {
        wCtx.fillStyle = '#e8cbb5';
      } else {
        const r = Math.round(138 + stria * 56);
        const g = Math.round(34 + stria * 22);
        const b = Math.round(32 + stria * 18);
        wCtx.fillStyle = `rgb(${r},${g},${b})`;
      }
      wCtx.fillRect(x, y, 2, 2);
    }
  }
  // Heavy rusted steel abattoir trim rail
  wCtx.fillStyle = '#2e1612';
  wCtx.fillRect(0, 0, size, 10);
  wCtx.fillStyle = '#a8693e';
  for (let rx = 8; rx < size; rx += 16) {
    wCtx.fillRect(rx, 3, 4, 4);
  }
  dosVgaFinish(wCtx, size, 0.98, 0.05, 18, 5171, [1.07, 0.92, 0.91], 15);

  const pillar = createPillarTexture(
    maxAnisotropy,
    ['#6e1616', '#c4453a', '#4a1010'],
    'rgba(248, 214, 192, 0.42)',
    [1.08, 0.92, 0.9],
    5231,
    true,
  );

  return {
    floorColor: finalizeColorTexture(fCanvas, maxAnisotropy),
    wallColor: finalizeColorTexture(wCanvas, maxAnisotropy),
    pillar,
  };
}

/**
 * WALKABLE 3D TAVERN INTERIOR TEXTURES — Warm Medieval Oak Planks, Half-Timber Plaster, Hearth Brick!
 */
function createTavernTextures(maxAnisotropy: number): {
  floorColor: THREE.CanvasTexture;
  wallColor: THREE.CanvasTexture;
  ceilingColor: THREE.CanvasTexture;
  hearthColor: THREE.CanvasTexture;
} {
  const size = 128;

  // Oak plank floorboards with nail heads & wood grain
  const { canvas: fCanvas, ctx: fCtx } = makeCanvas(size);
  const plankH = 16;
  for (let row = 0; row < size / plankH; row++) {
    const y0 = row * plankH;
    const base = 78 + Math.floor(hash2(row, 1, 6101) * 28);
    for (let y = y0; y < y0 + plankH; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const grain = Math.sin(x * 0.06 + valueNoise(x, y, 10, 6113 + row) * 4) * 10;
        const r = Math.round(base + 24 + grain);
        const g = Math.round(base * 0.72 + 12 + grain * 0.7);
        const b = Math.round(base * 0.44 + 4 + grain * 0.4);
        fCtx.fillStyle = `rgb(${r},${g},${b})`;
        fCtx.fillRect(x, y, 2, 2);
      }
    }
    fCtx.fillStyle = '#24160b';
    fCtx.fillRect(0, y0, size, 2);
    const seamX = (row * 44 + 22) % size;
    fCtx.fillRect(seamX, y0, 2, plankH);
    fCtx.fillStyle = '#18100a';
    fCtx.fillRect(seamX + 4, y0 + 4, 2, 2);
    fCtx.fillRect(seamX + 4, y0 + plankH - 5, 2, 2);
  }
  dosVgaFinish(fCtx, size, 1.0, 0.06, 12, 6131, [1.04, 0.98, 0.9], 15);

  // Medieval Half-Timber Wainscot & Warm Cream Plaster Wall
  const { canvas: wCanvas, ctx: wCtx } = makeCanvas(size);
  wCtx.fillStyle = '#d4c29e';
  wCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 12, 6203);
      const tone = Math.round(186 + n * 34);
      wCtx.fillStyle = `rgb(${tone},${Math.round(tone * 0.91)},${Math.round(tone * 0.74)})`;
      wCtx.fillRect(x, y, 2, 2);
    }
  }
  // Lower oak wainscotting
  wCtx.fillStyle = '#52341b';
  wCtx.fillRect(0, Math.floor(size * 0.64), size, size);
  for (let x = 0; x < size; x += 16) {
    wCtx.fillStyle = '#382210';
    wCtx.fillRect(x, Math.floor(size * 0.64), 2, size);
    wCtx.fillStyle = '#6b4727';
    wCtx.fillRect(x + 3, Math.floor(size * 0.68), 10, size * 0.26);
  }
  // Heavy dark timber frame beams & diagonal cross-bracing
  wCtx.fillStyle = '#3b2412';
  wCtx.fillRect(0, 0, size, 10);
  wCtx.fillRect(0, Math.floor(size * 0.62), size, 8);
  wCtx.fillRect(0, 0, 10, size);
  wCtx.fillRect(size - 10, 0, 10, size);
  wCtx.fillRect(size / 2 - 4, 0, 8, Math.floor(size * 0.64));
  dosVgaFinish(wCtx, size, 1.0, 0.06, 12, 6229, [1.02, 0.99, 0.93], 15);

  // Dark Timber Ceiling with Rafters
  const { canvas: cCanvas, ctx: cCtx } = makeCanvas(size);
  cCtx.fillStyle = '#362314';
  cCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 32) {
    cCtx.fillStyle = '#4d321c';
    cCtx.fillRect(0, y + 6, size, 22);
    cCtx.fillStyle = '#24150a';
    cCtx.fillRect(0, y, size, 6);
  }
  dosVgaFinish(cCtx, size, 0.96, 0.06, 12, 6263, [1.02, 0.97, 0.9], 14);

  // Sooty Red-Stone Hearth Brick
  const { canvas: hCanvas, ctx: hCtx } = makeCanvas(size);
  hCtx.fillStyle = '#2a221d';
  hCtx.fillRect(0, 0, size, size);
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * 14;
    for (let c = -1; c < 6; c++) {
      const n = hash2(c, r, 6311);
      hCtx.fillStyle = `rgb(${Math.round(108 + n * 44)},${Math.round(52 + n * 24)},${Math.round(42 + n * 18)})`;
      hCtx.fillRect(c * 28 + off + 2, r * 16 + 2, 24, 12);
    }
  }
  dosVgaFinish(hCtx, size, 0.96, 0.08, 16, 6329, [1.04, 0.95, 0.9], 14);

  return {
    floorColor: finalizeColorTexture(fCanvas, maxAnisotropy),
    wallColor: finalizeColorTexture(wCanvas, maxAnisotropy),
    ceilingColor: finalizeColorTexture(cCanvas, maxAnisotropy),
    hearthColor: finalizeColorTexture(hCanvas, maxAnisotropy),
  };
}

function createCleanFlagstoneTextures(maxAnisotropy: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 128;
  const { canvas: cCanvas, ctx: cCtx } = makeCanvas(size);
  const { canvas: bCanvas, ctx: bCtx } = makeCanvas(size);

  cCtx.fillStyle = '#363632';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#303030';
  bCtx.fillRect(0, 0, size, size);

  const rows = 4;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    let x = -((r * 16) % 32);
    let col = 0;
    while (x < size) {
      const w = 28 + Math.floor(hash2(col, r, 701) * 18);
      const v = 98 + Math.floor(hash2(col, r, 709) * 34);
      cCtx.fillStyle = `rgb(${v}, ${v - 2}, ${v - 8})`;
      cCtx.fillRect(x + 2, r * rowH + 2, w - 4, rowH - 4);
      cCtx.fillStyle = 'rgba(240, 236, 224, 0.14)';
      cCtx.fillRect(x + 2, r * rowH + 2, w - 4, 2);

      const bv = 160 + Math.floor(hash2(col, r, 719) * 55);
      bCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      bCtx.fillRect(x + 2, r * rowH + 2, w - 4, rowH - 4);

      x += w;
      col++;
    }
  }

  dosVgaFinish(cCtx, size, 1.0, 0.1, 14, 911, [1.0, 0.99, 0.95], 15);
  dosVgaFinish(bCtx, size, 1.0, 1.0, 14, 919, [1, 1, 1], 16);

  return {
    color: finalizeColorTexture(cCanvas, maxAnisotropy),
    bump: finalizeLinearTexture(bCanvas, maxAnisotropy),
  };
}

function createStairAndPlatformTextures(maxAnisotropy: number): {
  stairTread: THREE.CanvasTexture;
  platformTop: THREE.CanvasTexture;
} {
  const size = 128;

  const { canvas: sCanvas, ctx: sCtx } = makeCanvas(size);
  // Rough chiselled stone step treads & risers for roleplaying staircases (castle dais, descent landings)
  const sImg = sCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const stepBand = y % 16;
    const isLip = stepBand < 2;
    const isRiserShadow = stepBand >= 12;
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const bayer = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * 24;
      const blockId = (x + (Math.floor(y / 16) % 2) * 18) >> 5;
      const seam = ((x + (Math.floor(y / 16) % 2) * 18) & 31) === 0;
      const grit = (hash2(x, y, 6109) - 0.5) * 32 + (valueNoise(x, y, 10, 6113) - 0.5) * 34;
      const blockTint = (hash2(blockId, Math.floor(y / 16), 6121) - 0.5) * 26;
      let r = 112 + grit + blockTint;
      let g = 104 + grit * 0.94 + blockTint;
      let b = 92 + grit * 0.86 + blockTint;
      if (isLip) {
        r += 34;
        g += 28;
        b += 16;
      } else if (isRiserShadow) {
        r *= 0.44;
        g *= 0.44;
        b *= 0.46;
      }
      if (seam) {
        r *= 0.48;
        g *= 0.48;
        b *= 0.5;
      }
      sImg.data[idx] = Math.max(0, Math.min(255, Math.round((r + bayer) / 11) * 11));
      sImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round((g + bayer) / 11) * 11));
      sImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round((b + bayer) / 11) * 11));
      sImg.data[idx + 3] = 255;
    }
  }
  sCtx.putImageData(sImg, 0, 0);

  const { canvas: pCanvas, ctx: pCtx } = makeCanvas(size);
  pCtx.fillStyle = '#384b59';
  pCtx.fillRect(0, 0, size, size);
  pCtx.strokeStyle = '#d9b45b';
  pCtx.lineWidth = 6;
  pCtx.strokeRect(4, 4, size - 8, size - 8);
  pCtx.strokeStyle = '#74c0fc';
  pCtx.lineWidth = 3;
  pCtx.strokeRect(11, 11, size - 22, size - 22);
  pCtx.strokeStyle = '#f2c14e';
  pCtx.lineWidth = 3;
  pCtx.beginPath();
  pCtx.moveTo(size / 2, 20);
  pCtx.lineTo(size - 20, size / 2);
  pCtx.lineTo(size / 2, size - 20);
  pCtx.lineTo(20, size / 2);
  pCtx.closePath();
  pCtx.stroke();
  dosVgaFinish(pCtx, size, 1.04, 0.06, 10, 6199, [1.0, 1.0, 1.0], 15);

  return {
    stairTread: finalizeColorTexture(sCanvas, maxAnisotropy),
    platformTop: finalizeColorTexture(pCanvas, maxAnisotropy),
  };
}

function createPillarTexture(
  maxAnisotropy: number,
  stops: [string, string, string],
  highlightRgba: string,
  tint: [number, number, number],
  seed: number,
  bands = false,
): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size);

  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, stops[0]);
  grad.addColorStop(0.5, stops[1]);
  grad.addColorStop(1, stops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const flutes = bands ? 6 : 8;
  const w = size / flutes;
  for (let i = 0; i < flutes; i++) {
    const x = i * w;
    const fGrad = ctx.createLinearGradient(x, 0, x + w, 0);
    fGrad.addColorStop(0, 'rgba(6, 8, 10, 0.45)');
    fGrad.addColorStop(0.35, highlightRgba);
    fGrad.addColorStop(0.75, 'rgba(12, 14, 16, 0.25)');
    fGrad.addColorStop(1, 'rgba(5, 6, 8, 0.5)');
    ctx.fillStyle = fGrad;
    ctx.fillRect(x, 0, w, size);
  }

  if (bands) {
    for (let y = 12; y < size; y += 32) {
      ctx.fillStyle = 'rgba(22, 14, 10, 0.6)';
      ctx.fillRect(0, y, size, 6);
      ctx.fillStyle = 'rgba(186, 128, 84, 0.45)';
      for (let rx = 6; rx < size; rx += 14) {
        ctx.fillRect(rx, y + 2, 3, 3);
      }
    }
  }

  dosVgaFinish(ctx, size, 0.98, 0.12, 14, seed, tint, 14);
  return finalizeColorTexture(canvas, maxAnisotropy);
}

/**
 * BIOME 0 — WEEPING PINE WOODS
 */
function createForestTextures(maxAnisotropy: number): {
  floorColor: THREE.CanvasTexture;
  wallColor: THREE.CanvasTexture;
  pillar: THREE.CanvasTexture;
} {
  const size = 128;
  const { canvas: fCanvas, ctx: fCtx } = makeCanvas(size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 14, 901);
      const patch = valueNoise(x, y, 30, 913);
      const isSoil = patch < 0.34;
      const r = isSoil ? Math.round(78 + n * 34) : Math.round(44 + n * 42);
      const g = isSoil ? Math.round(64 + n * 28) : Math.round(92 + n * 54);
      const b = isSoil ? Math.round(44 + n * 20) : Math.round(42 + n * 30);
      fCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      fCtx.fillRect(x, y, 2, 2);
    }
  }

  for (let i = 0; i < 24; i++) {
    const px = Math.floor(hash2(i, 1, 929) * size);
    const py = Math.floor(hash2(i, 2, 929) * size);
    const rw = 5 + Math.floor(hash2(i, 3, 929) * 10);
    const rh = 4 + Math.floor(hash2(i, 4, 929) * 8);
    const tone = Math.round(112 + hash2(i, 5, 929) * 32);
    fCtx.fillStyle = `rgb(${tone}, ${tone - 3}, ${tone - 10})`;
    fCtx.fillRect(px, py, rw, rh);
    fCtx.fillStyle = 'rgba(28, 46, 28, 0.65)';
    fCtx.fillRect(px, py + rh - 1, rw, 1);
  }
  for (let i = 0; i < 36; i++) {
    const px = Math.floor(hash2(i, 1, 947) * size);
    const py = Math.floor(hash2(i, 2, 947) * size);
    fCtx.fillStyle = i % 2 === 0 ? '#6e5232' : '#4a6b35';
    fCtx.fillRect(px, py, 3, 1);
  }
  dosVgaFinish(fCtx, size, 1.02, 0.06, 14, 953, [1.0, 1.02, 0.96], 15);

  const { canvas: wCanvas, ctx: wCtx } = makeCanvas(size);
  wCtx.fillStyle = '#33362e';
  wCtx.fillRect(0, 0, size, size);
  const rows = 6;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 16;
    for (let c = -1; c < 5; c++) {
      const n = hash2(c, r, 967);
      const rv = Math.round(98 + n * 34);
      const gv = Math.round(102 + n * 32);
      const bv = Math.round(90 + n * 28);
      wCtx.fillStyle = `rgb(${rv}, ${gv}, ${bv})`;
      wCtx.fillRect(c * 32 + off + 2, r * rowH + 2, 28, rowH - 4);
      wCtx.fillStyle = 'rgba(235, 232, 215, 0.14)';
      wCtx.fillRect(c * 32 + off + 2, r * rowH + 2, 28, 2);
    }
  }
  wCtx.fillStyle = '#2d5932';
  wCtx.fillRect(0, 0, size, 10);
  for (let x = 0; x < size; x += 6) {
    const vineLen = 10 + Math.floor(hash2(x, 1, 977) * 34);
    wCtx.fillStyle = x % 12 === 0 ? 'rgba(46, 102, 54, 0.9)' : 'rgba(66, 126, 68, 0.85)';
    wCtx.fillRect(x, 8, 4, vineLen);
  }
  dosVgaFinish(wCtx, size, 1.0, 0.06, 14, 983, [0.98, 1.02, 0.96], 15);

  const pillar = createPillarTexture(
    maxAnisotropy,
    ['#4f3a28', '#75573c', '#3d2c1e'],
    'rgba(182, 162, 128, 0.25)',
    [1.0, 0.98, 0.92],
    991,
    false,
  );

  return {
    floorColor: finalizeColorTexture(fCanvas, maxAnisotropy),
    wallColor: finalizeColorTexture(wCanvas, maxAnisotropy),
    pillar,
  };
}

function createMireTextures(maxAnisotropy: number): {
  floorColor: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  wallColor: THREE.CanvasTexture;
  pillar: THREE.CanvasTexture;
} {
  const size = 128;
  const { canvas: fCanvas, ctx: fCtx } = makeCanvas(size);
  const { canvas: rCanvas, ctx: rCtx } = makeCanvas(size);

  fCtx.fillStyle = '#213329';
  fCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#383838';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 16, 1401);
      const isPool = n < 0.36;
      const r = isPool ? Math.round(32 + n * 40) : Math.round(52 + n * 38);
      const g = isPool ? Math.round(58 + n * 48) : Math.round(68 + n * 44);
      const b = isPool ? Math.round(56 + n * 44) : Math.round(48 + n * 30);
      fCtx.fillStyle = `rgb(${r},${g},${b})`;
      fCtx.fillRect(x, y, 2, 2);
      rCtx.fillStyle = isPool ? '#363636' : '#c8c8c8';
      rCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(fCtx, size, 1.0, 0.1, 14, 1471, [0.92, 1.04, 0.96], 15);
  dosVgaFinish(rCtx, size, 1.0, 1.0, 12, 1481, [1, 1, 1], 16);

  const { canvas: wCanvas, ctx: wCtx } = makeCanvas(size);
  wCtx.fillStyle = '#1b2620';
  wCtx.fillRect(0, 0, size, size);
  const rows = 6;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 16;
    for (let c = -1; c < 5; c++) {
      const n = hash2(c, r, 1493);
      wCtx.fillStyle = `rgb(${Math.round(54 + n * 28)}, ${Math.round(72 + n * 34)}, ${Math.round(62 + n * 24)})`;
      wCtx.fillRect(c * 32 + off + 2, r * rowH + 2, 28, rowH - 4);
    }
  }
  dosVgaFinish(wCtx, size, 0.98, 0.1, 16, 1523, [0.92, 1.05, 0.96], 15);

  const pillar = createPillarTexture(
    maxAnisotropy,
    ['#263b30', '#426352', '#1d2e26'],
    'rgba(144, 198, 164, 0.24)',
    [0.92, 1.06, 0.96],
    1543,
    false,
  );

  return {
    floorColor: finalizeColorTexture(fCanvas, maxAnisotropy),
    floorRoughness: finalizeLinearTexture(rCanvas, maxAnisotropy),
    wallColor: finalizeColorTexture(wCanvas, maxAnisotropy),
    pillar,
  };
}

/**
 * BIOME 4 — ANCIENT HOMM CASTLE KEEP
 */
function createBoneTextures(maxAnisotropy: number): {
  floorColor: THREE.CanvasTexture;
  wallColor: THREE.CanvasTexture;
  pillar: THREE.CanvasTexture;
} {
  const size = 128;
  const { canvas: fCanvas, ctx: fCtx } = makeCanvas(size);
  fCtx.fillStyle = '#3d3a33';
  fCtx.fillRect(0, 0, size, size);

  const cells = 4;
  const cell = size / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const n = hash2(x, y, 2111);
      fCtx.fillStyle = `rgb(${Math.round(118 + n * 32)}, ${Math.round(114 + n * 28)}, ${Math.round(100 + n * 24)})`;
      fCtx.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4);
      fCtx.fillStyle = 'rgba(245, 240, 224, 0.14)';
      fCtx.fillRect(x * cell + 2, y * cell + 2, cell - 4, 2);
      fCtx.fillStyle = 'rgba(30, 28, 22, 0.4)';
      fCtx.fillRect(x * cell + 2, (y + 1) * cell - 3, cell - 4, 2);
    }
  }
  dosVgaFinish(fCtx, size, 1.0, 0.08, 14, 2153, [1.02, 1.0, 0.94], 15);

  const { canvas: wCanvas, ctx: wCtx } = makeCanvas(size);
  wCtx.fillStyle = '#2d2c28';
  wCtx.fillRect(0, 0, size, size);
  const rows = 5;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 18;
    for (let c = -1; c < 5; c++) {
      const n = hash2(c, r, 2203);
      const tone = Math.round(108 + n * 38);
      wCtx.fillStyle = `rgb(${tone}, ${Math.round(tone * 0.97)}, ${Math.round(tone * 0.9)})`;
      wCtx.fillRect(c * 36 + off + 2, r * rowH + 2, 32, rowH - 4);
      wCtx.fillStyle = 'rgba(255, 250, 236, 0.16)';
      wCtx.fillRect(c * 36 + off + 2, r * rowH + 2, 32, 2);
      wCtx.fillStyle = 'rgba(22, 20, 18, 0.45)';
      wCtx.fillRect(c * 36 + off + 2, (r + 1) * rowH - 4, 32, 2);
    }
  }
  wCtx.fillStyle = '#52402d';
  wCtx.fillRect(0, 0, size, 10);
  wCtx.fillStyle = '#c49d4b';
  wCtx.fillRect(0, 10, size, 2);
  dosVgaFinish(wCtx, size, 0.98, 0.08, 14, 2237, [1.02, 1.0, 0.94], 15);

  const pillar = createPillarTexture(
    maxAnisotropy,
    ['#59564c', '#8f8b7d', '#47453d'],
    'rgba(235, 230, 212, 0.28)',
    [1.02, 1.0, 0.94],
    2267,
    false,
  );

  return {
    floorColor: finalizeColorTexture(fCanvas, maxAnisotropy),
    wallColor: finalizeColorTexture(wCanvas, maxAnisotropy),
    pillar,
  };
}

function createRustTextures(maxAnisotropy: number): {
  floorColor: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  wallColor: THREE.CanvasTexture;
  pillar: THREE.CanvasTexture;
} {
  const size = 128;
  const { canvas: fCanvas, ctx: fCtx } = makeCanvas(size);
  const { canvas: bCanvas, ctx: bCtx } = makeCanvas(size);

  fCtx.fillStyle = '#241b16';
  fCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, size, size);

  const drawBar = (x: number, y: number, w: number, h: number, seedVal: number) => {
    fCtx.fillStyle = `rgb(${Math.round(98 + seedVal * 38)}, ${Math.round(62 + seedVal * 24)}, ${Math.round(46 + seedVal * 18)})`;
    fCtx.fillRect(x, y, w, h);
    bCtx.fillStyle = '#d4d4d4';
    bCtx.fillRect(x, y, w, h);
  };

  for (let i = 0; i < size; i += 16) {
    drawBar(i, 0, 5, size, hash2(i, 1, 3109));
    drawBar(0, i, size, 5, hash2(i, 2, 3109));
  }
  drawBar(0, 0, size, 8, 0.6);
  drawBar(0, size - 8, size, 8, 0.4);
  drawBar(0, 0, 8, size, 0.5);
  drawBar(size - 8, 0, 8, size, 0.7);

  dosVgaFinish(fCtx, size, 0.98, 0.1, 14, 3137, [1.06, 0.94, 0.86], 15);
  dosVgaFinish(bCtx, size, 1.0, 1.0, 14, 3163, [1, 1, 1], 16);

  const { canvas: wCanvas, ctx: wCtx } = makeCanvas(size);
  wCtx.fillStyle = '#261a14';
  wCtx.fillRect(0, 0, size, size);
  const rows = 8;
  const rowH = size / rows;
  for (let py = 0; py < rows; py++) {
    const off = (py % 2) * 12;
    for (let px = -1; px < 6; px++) {
      const n = hash2(px, py, 3203);
      wCtx.fillStyle = `rgb(${Math.round(92 + n * 40)}, ${Math.round(54 + n * 24)}, ${Math.round(42 + n * 16)})`;
      wCtx.fillRect(px * 24 + off + 1, py * rowH + 1, 22, rowH - 2);
    }
  }
  dosVgaFinish(wCtx, size, 0.98, 0.1, 14, 3251, [1.06, 0.94, 0.86], 15);

  const pillar = createPillarTexture(
    maxAnisotropy,
    ['#45281e', '#7d4834', '#331d16'],
    'rgba(216, 142, 98, 0.28)',
    [1.06, 0.94, 0.86],
    3271,
    true,
  );

  return {
    floorColor: finalizeColorTexture(fCanvas, maxAnisotropy),
    floorBump: finalizeLinearTexture(bCanvas, maxAnisotropy),
    wallColor: finalizeColorTexture(wCanvas, maxAnisotropy),
    pillar,
  };
}

function createTreeTextures(maxAnisotropy: number): {
  bark: THREE.CanvasTexture;
  foliage: THREE.CanvasTexture;
} {
  // Crisp, rough 1995 DOS pixel-art bark with deep vertical furrows, knots & moss flecks
  const size = 128;
  const { canvas: bCanvas, ctx: bCtx } = makeCanvas(size);
  const bImg = bCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const bayer = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * 20;
      const furrow = Math.sin((x / size) * Math.PI * 16 + valueNoise(x, y, 12, 4101) * 3.8);
      const ridge = hash2(x >> 1, y >> 2, 4109);
      const fine = hash2(x, y, 4127);
      const crack = furrow < -0.58;
      const lichen = ridge > 0.84 && furrow > 0.25 && (y & 31) > 12;
      let r = 84 + furrow * 24 + (ridge - 0.5) * 28 + (fine - 0.5) * 20;
      let g = 60 + furrow * 17 + (ridge - 0.5) * 20 + (fine - 0.5) * 14;
      let b = 40 + furrow * 11 + (ridge - 0.5) * 14 + (fine - 0.5) * 10;
      if (crack) {
        r *= 0.45;
        g *= 0.45;
        b *= 0.48;
      } else if (lichen) {
        r = 76 + (fine - 0.5) * 16;
        g = 104 + (fine - 0.5) * 18;
        b = 62 + (fine - 0.5) * 14;
      }
      bImg.data[idx] = Math.max(0, Math.min(255, Math.round((r + bayer) / 11) * 11));
      bImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round((g + bayer) / 11) * 11));
      bImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round((b + bayer) / 11) * 11));
      bImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);

  // Rough layered pixel-art pine/oak needle clusters with deep canopy pockets & sun flecks
  const { canvas: fCanvas, ctx: fCtx } = makeCanvas(size);
  const fImg = fCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const bayer = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * 22;
      const cluster = valueNoise(x, y, 10, 4201);
      const leaf = hash2(x >> 1, y >> 1, 4211);
      const needle = hash2(x, y, 4231);
      const shadowPocket = cluster < 0.34;
      const sunTip = cluster > 0.72 && leaf > 0.55;
      let r = 42 + cluster * 38 + (leaf - 0.5) * 26 + (needle - 0.5) * 18;
      let g = 88 + cluster * 68 + (leaf - 0.5) * 34 + (needle - 0.5) * 22;
      let b = 46 + cluster * 34 + (leaf - 0.5) * 20 + (needle - 0.5) * 14;
      if (shadowPocket) {
        r *= 0.48;
        g *= 0.54;
        b *= 0.55;
      } else if (sunTip) {
        r += 26;
        g += 34;
        b += 12;
      }
      fImg.data[idx] = Math.max(0, Math.min(255, Math.round((r + bayer) / 11) * 11));
      fImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round((g + bayer) / 11) * 11));
      fImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round((b + bayer) / 11) * 11));
      fImg.data[idx + 3] = 255;
    }
  }
  fCtx.putImageData(fImg, 0, 0);

  return {
    bark: finalizeColorTexture(bCanvas, maxAnisotropy),
    foliage: finalizeColorTexture(fCanvas, maxAnisotropy),
  };
}

function createNaturePropTextures(maxAnisotropy: number): {
  snowTreeFoliage: THREE.CanvasTexture;
  deadTreeBark: THREE.CanvasTexture;
  roughRock: THREE.CanvasTexture;
  roughBush: THREE.CanvasTexture;
} {
  const size = 128;

  // 1. Snow-covered frosted evergreen boughs (heavy white-blue frost clumps over dark spruce)
  const { canvas: snowC, ctx: snowCtx } = makeCanvas(size);
  const snowImg = snowCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const bayer = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * 22;
      const drift = valueNoise(x, y, 12, 4301);
      const flake = hash2(x >> 1, y >> 1, 4311);
      const grain = (hash2(x, y, 4327) - 0.5) * 20;
      const topBias = 1 - (y / size) * 0.58;
      const isSnow = drift * 0.7 + topBias * 0.55 + flake * 0.22 > 0.72;
      let r: number;
      let g: number;
      let b: number;
      if (isSnow) {
        r = 212 + grain * 0.7 + flake * 28;
        g = 224 + grain * 0.7 + flake * 24;
        b = 238 + grain * 0.5 + flake * 18;
      } else {
        r = 34 + drift * 28 + grain;
        g = 62 + drift * 42 + grain;
        b = 64 + drift * 38 + grain;
      }
      snowImg.data[idx] = Math.max(0, Math.min(255, Math.round((r + bayer) / 11) * 11));
      snowImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round((g + bayer) / 11) * 11));
      snowImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round((b + bayer) / 11) * 11));
      snowImg.data[idx + 3] = 255;
    }
  }
  snowCtx.putImageData(snowImg, 0, 0);

  // 2. Bleached ash-grey gnarled deadwood bark
  const { canvas: deadC, ctx: deadCtx } = makeCanvas(size);
  const deadImg = deadCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const bayer = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * 22;
      const split = Math.sin((x / size) * Math.PI * 18 + valueNoise(x, y, 9, 4401) * 4.5);
      const knot = hash2(x >> 1, y >> 2, 4421);
      const grit = (hash2(x, y, 4441) - 0.5) * 24;
      let v = 86 + split * 26 + (knot - 0.5) * 34 + grit;
      if (split < -0.62) v *= 0.36;
      deadImg.data[idx] = Math.max(0, Math.min(255, Math.round((v + 6 + bayer) / 11) * 11));
      deadImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round((v + 2 + bayer) / 11) * 11));
      deadImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round((v - 2 + bayer) / 11) * 11));
      deadImg.data[idx + 3] = 255;
    }
  }
  deadCtx.putImageData(deadImg, 0, 0);

  // 3. Craggy rough DOS granite/basalt rock texture with strata fractures & pale lichen flecks
  const { canvas: rockC, ctx: rockCtx } = makeCanvas(size);
  const rockImg = rockCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const bayer = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * 24;
      const facet = valueNoise(x, y, 14, 4501);
      const crag = valueNoise(x, y, 6, 4519);
      const grit = (hash2(x, y, 4547) - 0.5) * 32;
      const fissure = Math.abs(Math.sin((x * 0.11 + y * 0.08) + facet * 5.2)) < 0.09;
      let r = 82 + facet * 48 + (crag - 0.5) * 36 + grit;
      let g = 80 + facet * 46 + (crag - 0.5) * 34 + grit;
      let b = 78 + facet * 44 + (crag - 0.5) * 32 + grit;
      if (fissure) {
        r *= 0.4;
        g *= 0.42;
        b *= 0.45;
      } else if (crag > 0.8 && facet > 0.58) {
        // Pale dry moss/lichen crust
        r -= 8;
        g += 14;
        b -= 10;
      }
      rockImg.data[idx] = Math.max(0, Math.min(255, Math.round((r + bayer) / 11) * 11));
      rockImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round((g + bayer) / 11) * 11));
      rockImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round((b + bayer) / 11) * 11));
      rockImg.data[idx + 3] = 255;
    }
  }
  rockCtx.putImageData(rockImg, 0, 0);

  // 4. Tangled rough thorny bramble / scrub bush texture
  const { canvas: bushC, ctx: bushCtx } = makeCanvas(size);
  const bushImg = bushCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const bayer = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * 24;
      const clump = valueNoise(x, y, 8, 4601);
      const twig = hash2(x >> 1, y >> 1, 4621);
      const speckle = (hash2(x, y, 4637) - 0.5) * 26;
      const isBerry = twig > 0.96 && clump > 0.55;
      let r = 46 + clump * 40 + (twig - 0.5) * 26 + speckle;
      let g = 74 + clump * 58 + (twig - 0.5) * 30 + speckle;
      let b = 36 + clump * 24 + (twig - 0.5) * 18 + speckle;
      if (clump < 0.34) {
        r *= 0.42;
        g *= 0.45;
        b *= 0.45;
      } else if (isBerry) {
        r = 165;
        g = 52;
        b = 46;
      }
      bushImg.data[idx] = Math.max(0, Math.min(255, Math.round((r + bayer) / 11) * 11));
      bushImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round((g + bayer) / 11) * 11));
      bushImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round((b + bayer) / 11) * 11));
      bushImg.data[idx + 3] = 255;
    }
  }
  bushCtx.putImageData(bushImg, 0, 0);

  return {
    snowTreeFoliage: finalizeColorTexture(snowC, maxAnisotropy),
    deadTreeBark: finalizeColorTexture(deadC, maxAnisotropy),
    roughRock: finalizeColorTexture(rockC, maxAnisotropy),
    roughBush: finalizeColorTexture(bushC, maxAnisotropy),
  };
}

/**
 * NEW DCSS / RED-NIGHT BIOME & ROUGH 3D PROP TEXTURES (1995 DOS Bayer-dithered pixel art)
 */
function createExtraBiomeAndPropTextures(maxAnisotropy: number): {
  cavesFloor: THREE.CanvasTexture;
  cavesWall: THREE.CanvasTexture;
  cavesPillar: THREE.CanvasTexture;
  volcanoFloor: THREE.CanvasTexture;
  volcanoWall: THREE.CanvasTexture;
  volcanoPillar: THREE.CanvasTexture;
  lavaFloor: THREE.CanvasTexture;
  iceFloor: THREE.CanvasTexture;
  iceWall: THREE.CanvasTexture;
  icePillar: THREE.CanvasTexture;
  swampFloor: THREE.CanvasTexture;
  swampWall: THREE.CanvasTexture;
  swampPillar: THREE.CanvasTexture;
  boardwalkFloor: THREE.CanvasTexture;
  redNightFloor: THREE.CanvasTexture;
  redNightWall: THREE.CanvasTexture;
  redNightPillar: THREE.CanvasTexture;
  saltFlatsFloor: THREE.CanvasTexture;
  saltFlatsWall: THREE.CanvasTexture;
  saltFlatsPillar: THREE.CanvasTexture;
  fungalFloor: THREE.CanvasTexture;
  fungalWall: THREE.CanvasTexture;
  fungalPillar: THREE.CanvasTexture;
  obsidianFloor: THREE.CanvasTexture;
  obsidianWall: THREE.CanvasTexture;
  obsidianPillar: THREE.CanvasTexture;
  sunkenRuinsFloor: THREE.CanvasTexture;
  sunkenRuinsWall: THREE.CanvasTexture;
  sunkenRuinsPillar: THREE.CanvasTexture;
  amberDunesFloor: THREE.CanvasTexture;
  amberDunesWall: THREE.CanvasTexture;
  amberDunesPillar: THREE.CanvasTexture;
  basaltColumnsFloor: THREE.CanvasTexture;
  basaltColumnsWall: THREE.CanvasTexture;
  basaltColumnsPillar: THREE.CanvasTexture;
  petrifiedGroveFloor: THREE.CanvasTexture;
  petrifiedGroveWall: THREE.CanvasTexture;
  petrifiedGrovePillar: THREE.CanvasTexture;
  crimsonSanctuaryFloor: THREE.CanvasTexture;
  crimsonSanctuaryWall: THREE.CanvasTexture;
  crimsonSanctuaryPillar: THREE.CanvasTexture;
  crystalCavernsFloor: THREE.CanvasTexture;
  crystalCavernsWall: THREE.CanvasTexture;
  crystalCavernsPillar: THREE.CanvasTexture;
  abyssFloor: THREE.CanvasTexture;
  abyssWall: THREE.CanvasTexture;
  abyssPillar: THREE.CanvasTexture;
  roughIron: THREE.CanvasTexture;
  roughCloth: THREE.CanvasTexture;
  roughPlank: THREE.CanvasTexture;
  roughWater: THREE.CanvasTexture;
  vaultGoldTrim: THREE.CanvasTexture;
  roughCrateWood: THREE.CanvasTexture;
  mossyCobbleStone: THREE.CanvasTexture;
} {
  const size = 128;

  // 1. CAVES — Rough limestone gravel, damp fissures & stalagmite striations
  const { canvas: cfC, ctx: cfCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 12, 9101);
      const grit = hash2(x, y, 9109);
      const puddle = n < 0.25;
      const r = puddle ? Math.round(52 + grit * 20) : Math.round(86 + n * 44 + grit * 18);
      const g = puddle ? Math.round(56 + grit * 20) : Math.round(80 + n * 40 + grit * 16);
      const b = puddle ? Math.round(58 + grit * 22) : Math.round(68 + n * 34 + grit * 14);
      cfCtx.fillStyle = `rgb(${r},${g},${b})`;
      cfCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(cfCtx, size, 0.98, 0.08, 18, 9127, [1.0, 0.98, 0.93], 14);

  const { canvas: cwC, ctx: cwCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const strata = Math.sin(y * 0.16 + valueNoise(x, y, 16, 9133) * 4.2);
      const n = valueNoise(x, y, 8, 9151);
      const v = 76 + strata * 24 + n * 38;
      cwCtx.fillStyle = `rgb(${Math.round(v * 1.04)},${Math.round(v * 0.96)},${Math.round(v * 0.86)})`;
      cwCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(cwCtx, size, 0.96, 0.09, 20, 9161, [1.0, 0.97, 0.92], 14);
  const cavesPillar = createPillarTexture(maxAnisotropy, ['#4f483e', '#857a69', '#38332b'], 'rgba(220,210,192,0.22)', [1.0, 0.98, 0.92], 9173, false);

  // 2. VOLCANO — Cracked obsidian basalt, sulfur fissures & glowing molten lava
  const { canvas: vfC, ctx: vfCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 10, 9203);
      const crack = Math.abs(Math.sin(x * 0.11 + y * 0.09 + n * 5)) < 0.08;
      if (crack) {
        vfCtx.fillStyle = '#e86820';
      } else {
        const v = Math.round(38 + n * 34 + hash2(x, y, 9209) * 16);
        vfCtx.fillStyle = `rgb(${v + 8},${v},${v - 2})`;
      }
      vfCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(vfCtx, size, 0.98, 0.05, 16, 9221, [1.05, 0.95, 0.9], 14);

  const { canvas: vwC, ctx: vwCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const col = Math.sin(x * 0.22 + valueNoise(x, y, 12, 9227) * 2.5);
      const n = valueNoise(x, y, 8, 9239);
      const ember = y > 96 && n > 0.72;
      if (ember) {
        vwCtx.fillStyle = '#ff6d29';
      } else {
        const v = Math.round(44 + col * 14 + n * 32);
        vwCtx.fillStyle = `rgb(${v + 12},${v + 2},${v})`;
      }
      vwCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(vwCtx, size, 0.96, 0.06, 18, 9241, [1.06, 0.93, 0.88], 14);
  const volcanoPillar = createPillarTexture(maxAnisotropy, ['#2b1e1b', '#693425', '#1d1412'], 'rgba(255,144,72,0.34)', [1.08, 0.92, 0.86], 9257, true);

  const { canvas: lavaC, ctx: lavaCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 14, 9277) * 0.6 + valueNoise(x, y, 6, 9281) * 0.4;
      const hot = n > 0.62;
      const crust = n < 0.28;
      if (hot) {
        lavaCtx.fillStyle = `rgb(255,${Math.round(170 + (n - 0.62) * 210)},54)`;
      } else if (crust) {
        lavaCtx.fillStyle = `rgb(${Math.round(62 + n * 70)},20,14)`;
      } else {
        lavaCtx.fillStyle = `rgb(${Math.round(190 + n * 65)},${Math.round(52 + n * 75)},18)`;
      }
      lavaCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(lavaCtx, size, 1.06, 0.02, 12, 9293, [1.08, 0.96, 0.86], 15);

  // 3. ICE — Cracked glacier crystal floor & striated permafrost walls
  const { canvas: ifC, ctx: ifCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 14, 9311);
      const crack = Math.abs(Math.sin(x * 0.1 - y * 0.08 + n * 4.4)) < 0.06;
      if (crack) {
        ifCtx.fillStyle = '#e8fbff';
      } else {
        ifCtx.fillStyle = `rgb(${Math.round(118 + n * 58)},${Math.round(166 + n * 56)},${Math.round(196 + n * 48)})`;
      }
      ifCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(ifCtx, size, 1.02, 0.04, 14, 9319, [0.95, 1.02, 1.06], 15);

  const { canvas: iwC, ctx: iwCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const band = Math.sin(y * 0.14 + valueNoise(x, y, 16, 9323) * 3.5);
      const n = valueNoise(x, y, 8, 9337);
      iwCtx.fillStyle = `rgb(${Math.round(96 + band * 24 + n * 48)},${Math.round(142 + band * 26 + n * 52)},${Math.round(178 + band * 22 + n * 48)})`;
      iwCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(iwCtx, size, 1.0, 0.05, 16, 9341, [0.94, 1.01, 1.06], 15);
  const icePillar = createPillarTexture(maxAnisotropy, ['#487796', '#b8e8fa', '#355c78'], 'rgba(240,252,255,0.45)', [0.94, 1.02, 1.08], 9349, false);

  // 4. SWAMP — Murky peat bog & weathered marsh boardwalk planks
  const { canvas: sfC, ctx: sfCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 14, 9403);
      const duckweed = n > 0.68;
      const r = duckweed ? Math.round(64 + n * 34) : Math.round(38 + n * 32);
      const g = duckweed ? Math.round(104 + n * 42) : Math.round(62 + n * 38);
      const b = duckweed ? Math.round(46 + n * 24) : Math.round(48 + n * 30);
      sfCtx.fillStyle = `rgb(${r},${g},${b})`;
      sfCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(sfCtx, size, 0.98, 0.08, 16, 9413, [0.94, 1.04, 0.92], 14);

  const { canvas: swC, ctx: swCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const root = Math.sin(x * 0.18 + valueNoise(x, y, 10, 9419) * 3.5);
      const n = valueNoise(x, y, 8, 9421);
      swCtx.fillStyle = `rgb(${Math.round(52 + root * 18 + n * 28)},${Math.round(70 + root * 18 + n * 32)},${Math.round(46 + n * 20)})`;
      swCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(swCtx, size, 0.96, 0.08, 18, 9431, [0.94, 1.04, 0.92], 14);
  const swampPillar = createPillarTexture(maxAnisotropy, ['#363e28', '#5e6b44', '#262b1c'], 'rgba(176,204,132,0.22)', [0.95, 1.04, 0.92], 9433, false);

  const { canvas: bwC, ctx: bwCtx } = makeCanvas(size);
  for (let row = 0; row < 8; row++) {
    const y0 = row * 16;
    const tone = 74 + Math.floor(hash2(row, 3, 9437) * 28);
    for (let y = y0; y < y0 + 16; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const g = Math.sin(x * 0.08 + valueNoise(x, y, 8, 9439 + row) * 3) * 10;
        const moss = hash2(x >> 2, y >> 2, 9461) > 0.84;
        bwCtx.fillStyle = moss
          ? `rgb(56,82,48)`
          : `rgb(${Math.round(tone + 18 + g)},${Math.round(tone * 0.78 + 10 + g * 0.7)},${Math.round(tone * 0.56 + g * 0.5)})`;
        bwCtx.fillRect(x, y, 2, 2);
      }
    }
    bwCtx.fillStyle = '#1e1912';
    bwCtx.fillRect(0, y0, size, 2);
  }
  dosVgaFinish(bwCtx, size, 0.98, 0.08, 16, 9463, [1.0, 1.0, 0.92], 14);

  // 5. RED_NIGHT — Sun-baked crimson adobe ruins of Tamaghis & Yass-Waddah
  const { canvas: rnfC, ctx: rnfCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 14, 9511);
      const tileEdge = (x % 32) < 2 || (y % 32) < 2;
      if (tileEdge) {
        rnfCtx.fillStyle = '#3b1915';
      } else {
        rnfCtx.fillStyle = `rgb(${Math.round(142 + n * 48)},${Math.round(68 + n * 32)},${Math.round(52 + n * 24)})`;
      }
      rnfCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(rnfCtx, size, 0.98, 0.06, 16, 9521, [1.06, 0.94, 0.9], 14);

  const { canvas: rnwC, ctx: rnwCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const row = Math.floor(y / 16);
      const off = (row & 1) * 16;
      const bx = (x + off) & 127;
      const mortar = y % 16 < 2 || bx % 32 < 2;
      const n = valueNoise(x, y, 10, 9533);
      if (mortar) {
        rnwCtx.fillStyle = '#381512';
      } else {
        const bTone = hash2(Math.floor(bx / 32), row, 9539) * 32;
        rnwCtx.fillStyle = `rgb(${Math.round(136 + bTone + n * 30)},${Math.round(58 + bTone * 0.5 + n * 20)},${Math.round(44 + bTone * 0.4 + n * 16)})`;
      }
      rnwCtx.fillRect(x, y, 2, 2);
    }
  }
  rnwCtx.fillStyle = '#c49642';
  rnwCtx.fillRect(0, 12, size, 3);
  dosVgaFinish(rnwCtx, size, 0.98, 0.06, 16, 9547, [1.06, 0.93, 0.89], 14);
  const redNightPillar = createPillarTexture(maxAnisotropy, ['#5c1e18', '#b8543d', '#3b120e'], 'rgba(240,186,120,0.3)', [1.08, 0.93, 0.88], 9551, true);

  // 6. UNIVERSAL ROUGH 3D PROP TEXTURES (iron, cloth, plank, water, vaultGoldTrim)
  const { canvas: ironC, ctx: ironCtx } = makeCanvas(64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const n = valueNoise(x, y, 6, 9601);
      const fine = hash2(x, y, 9613);
      const rust = n > 0.72;
      const v = Math.round(74 + n * 44 + (fine - 0.5) * 24);
      ironCtx.fillStyle = rust ? `rgb(${v + 24},${Math.round(v * 0.72)},${Math.round(v * 0.52)})` : `rgb(${v},${v + 3},${v + 8})`;
      ironCtx.fillRect(x, y, 1, 1);
    }
  }
  dosVgaFinish(ironCtx, 64, 0.98, 0.08, 16, 9619, [1, 1, 1.02], 14);

  const { canvas: clothC, ctx: clothCtx } = makeCanvas(64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const weave = ((x & 3) === 0 || (y & 3) === 0) ? -18 : 10;
      const n = valueNoise(x, y, 8, 9623) * 28;
      const v = Math.max(40, Math.min(240, Math.round(182 + weave + n)));
      clothCtx.fillStyle = `rgb(${v},${Math.round(v * 0.96)},${Math.round(v * 0.9)})`;
      clothCtx.fillRect(x, y, 1, 1);
    }
  }
  dosVgaFinish(clothCtx, 64, 1.0, 0.08, 14, 9629, [1, 1, 1], 14);

  const { canvas: plankC, ctx: plankCtx } = makeCanvas(64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const seam = y % 16 === 0 || (x % 32 === 0 && ((y >> 4) & 1) === 0);
      const g = Math.sin(x * 0.14 + valueNoise(x, y, 6, 9643) * 3) * 14 + (hash2(x, y, 9649) - 0.5) * 18;
      const v = seam ? 42 : Math.round(138 + g);
      plankCtx.fillStyle = `rgb(${v},${Math.round(v * 0.78)},${Math.round(v * 0.55)})`;
      plankCtx.fillRect(x, y, 1, 1);
    }
  }
  dosVgaFinish(plankCtx, 64, 1.0, 0.06, 14, 9661, [1.02, 0.98, 0.92], 14);

  const { canvas: waterC, ctx: waterCtx } = makeCanvas(64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const rip = Math.sin(x * 0.25 + valueNoise(x, y, 8, 9677) * 4) * 16 + Math.cos(y * 0.2) * 10;
      const foam = rip > 18;
      waterCtx.fillStyle = foam
        ? '#b8dce6'
        : `rgb(${Math.round(42 + rip * 0.6)},${Math.round(92 + rip * 0.9)},${Math.round(112 + rip)})`;
      waterCtx.fillRect(x, y, 1, 1);
    }
  }
  dosVgaFinish(waterCtx, 64, 1.0, 0.05, 14, 9679, [0.96, 1.02, 1.05], 14);

  const { canvas: goldC, ctx: goldCtx } = makeCanvas(64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const rivet = (x % 16 === 8 && (y === 8 || y === 56)) || (y % 16 === 8 && (x === 8 || x === 56));
      const border = x < 5 || x > 58 || y < 5 || y > 58;
      const n = valueNoise(x, y, 6, 9701) * 28 + (hash2(x, y, 9719) - 0.5) * 16;
      let r = 196 + n;
      let g = 148 + n * 0.8;
      let b = 56 + n * 0.4;
      if (border) { r *= 0.68; g *= 0.68; b *= 0.68; }
      if (rivet) { r = 250; g = 232; b = 152; }
      goldCtx.fillStyle = `rgb(${Math.max(0, Math.min(255, Math.round(r)))},${Math.max(0, Math.min(255, Math.round(g)))},${Math.max(0, Math.min(255, Math.round(b)))})`;
      goldCtx.fillRect(x, y, 1, 1);
    }
  }
  dosVgaFinish(goldCtx, 64, 1.02, 0.04, 12, 9721, [1.04, 0.98, 0.88], 15);

  // 11. SALT FLATS — Cracked bleached alkali crust & shimmering brine-veined limestone walls
  const { canvas: sffC, ctx: sffCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 14, 9803);
      const hex = Math.abs(Math.sin(x * 0.14 + n * 3.2) + Math.cos(y * 0.14 - n * 2.8));
      const seam = hex < 0.14;
      const r = seam ? Math.round(138 + n * 24) : Math.round(202 + n * 42);
      const g = seam ? Math.round(156 + n * 24) : Math.round(212 + n * 36);
      const b = seam ? Math.round(170 + n * 26) : Math.round(218 + n * 32);
      sffCtx.fillStyle = `rgb(${r},${g},${b})`;
      sffCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(sffCtx, size, 1.0, 0.05, 14, 9811, [0.96, 1.01, 1.04], 15);

  const { canvas: sfwC, ctx: sfwCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const band = Math.sin(y * 0.18 + valueNoise(x, y, 12, 9817) * 3.0);
      const n = valueNoise(x, y, 8, 9829);
      const v = 162 + band * 26 + n * 42;
      sfwCtx.fillStyle = `rgb(${Math.min(255, Math.round(v * 0.96))},${Math.min(255, Math.round(v * 1.02))},${Math.min(255, Math.round(v * 1.08))})`;
      sfwCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(sfwCtx, size, 0.98, 0.05, 16, 9833, [0.96, 1.01, 1.06], 15);
  const saltFlatsPillar = createPillarTexture(maxAnisotropy, ['#9eb4be', '#e2f2f5', '#6e838c'], 'rgba(240,255,255,0.42)', [0.95, 1.01, 1.06], 9839, false);

  // 12. FUNGAL GROTTO — Damp violet-slate stone veined with luminous amber mycelium & spores
  const { canvas: fgfC, ctx: fgfCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 12, 9851);
      const vein = Math.abs(Math.sin(x * 0.13 + y * 0.11 + n * 5.2)) < 0.09;
      if (vein) {
        fgfCtx.fillStyle = `rgb(${Math.round(218 + n * 34)},${Math.round(162 + n * 44)},${Math.round(52 + n * 28)})`;
      } else {
        fgfCtx.fillStyle = `rgb(${Math.round(54 + n * 38)},${Math.round(46 + n * 34)},${Math.round(68 + n * 44)})`;
      }
      fgfCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(fgfCtx, size, 0.98, 0.06, 16, 9857, [1.0, 0.96, 1.06], 15);

  const { canvas: fgwC, ctx: fgwCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 10, 9859);
      const spore = n > 0.78 && hash2(x, y, 9871) > 0.55;
      if (spore) {
        fgwCtx.fillStyle = '#e8b648';
      } else {
        const s = Math.sin(y * 0.15 + n * 3.4);
        fgwCtx.fillStyle = `rgb(${Math.round(62 + s * 16 + n * 32)},${Math.round(50 + s * 14 + n * 28)},${Math.round(78 + s * 18 + n * 38)})`;
      }
      fgwCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(fgwCtx, size, 0.98, 0.07, 18, 9883, [1.0, 0.95, 1.06], 14);
  const fungalPillar = createPillarTexture(maxAnisotropy, ['#3b2f4d', '#b88838', '#241b30'], 'rgba(245,204,96,0.36)', [1.0, 0.96, 1.06], 9887, false);

  // 13. OBSIDIAN CITADEL — Riveted volcanic obsidian flagstones inlaid with burnished bronze gears
  const { canvas: ocfC, ctx: ocfCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 8, 9901);
      const gridSeam = x % 32 < 2 || y % 32 < 2;
      const brassInlay = (x % 32 === 16 && y % 32 >= 6 && y % 32 <= 26) || (y % 32 === 16 && x % 32 >= 6 && x % 32 <= 26);
      if (brassInlay) {
        ocfCtx.fillStyle = `rgb(${Math.round(168 + n * 36)},${Math.round(126 + n * 28)},${Math.round(58 + n * 18)})`;
      } else if (gridSeam) {
        ocfCtx.fillStyle = '#18141c';
      } else {
        const v = Math.round(36 + n * 32 + hash2(x, y, 9907) * 14);
        ocfCtx.fillStyle = `rgb(${v + 4},${v},${v + 12})`;
      }
      ocfCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(ocfCtx, size, 0.98, 0.05, 15, 9923, [1.02, 0.96, 1.04], 15);

  const { canvas: ocwC, ctx: ocwCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 10, 9929);
      const band = y % 32 < 3;
      const rivet = y % 32 === 16 && x % 16 === 8;
      if (band || rivet) {
        ocwCtx.fillStyle = rivet ? '#d9a44c' : '#8a622e';
      } else {
        const v = Math.round(34 + n * 28 + Math.sin(x * 0.2) * 8);
        ocwCtx.fillStyle = `rgb(${v + 6},${v + 2},${v + 12})`;
      }
      ocwCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(ocwCtx, size, 0.96, 0.06, 16, 9931, [1.02, 0.96, 1.04], 15);
  const obsidianPillar = createPillarTexture(maxAnisotropy, ['#211c28', '#a87c3c', '#14101a'], 'rgba(235,185,92,0.34)', [1.02, 0.96, 1.04], 9941, false);

  // 14. ROUGH CRATE WOOD & MOSSY COBBLE PROP TEXTURES
  const { canvas: crateC, ctx: crateCtx } = makeCanvas(64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const border = x < 5 || x >= 59 || y < 5 || y >= 59;
      const diag = Math.abs(x - y) < 4;
      const slat = y % 12 === 0;
      const grain = (hash2(x >> 2, y, 9949) - 0.5) * 28 + (hash2(x, y, 9967) - 0.5) * 14;
      let r = 136 + grain;
      let g = 96 + grain * 0.75;
      let b = 58 + grain * 0.5;
      if (border || diag) {
        r *= 0.82;
        g *= 0.82;
        b *= 0.82;
      } else if (slat) {
        r *= 0.45;
        g *= 0.45;
        b *= 0.45;
      }
      crateCtx.fillStyle = `rgb(${Math.max(0, Math.min(255, Math.round(r)))},${Math.max(0, Math.min(255, Math.round(g)))},${Math.max(0, Math.min(255, Math.round(b)))})`;
      crateCtx.fillRect(x, y, 1, 1);
    }
  }
  dosVgaFinish(crateCtx, 64, 0.98, 0.07, 14, 9973, [1.02, 0.97, 0.9], 14);

  const { canvas: mossStoneC, ctx: mossStoneCtx } = makeCanvas(64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const row = Math.floor(y / 12);
      const rx = (x + (row & 1) * 9) & 63;
      const mortar = y % 12 === 0 || rx % 18 === 0;
      const n = valueNoise(x, y, 7, 10007);
      const moss = n > 0.68 || (mortar && n > 0.46);
      let r = mortar ? 46 : 114 + n * 42;
      let g = mortar ? 48 : 112 + n * 40;
      let b = mortar ? 44 : 104 + n * 34;
      if (moss) {
        r = r * 0.62;
        g = Math.min(255, g * 1.05 + 16);
        b = b * 0.58;
      }
      mossStoneCtx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
      mossStoneCtx.fillRect(x, y, 1, 1);
    }
  }
  dosVgaFinish(mossStoneCtx, 64, 0.96, 0.08, 16, 10009, [0.98, 1.02, 0.95], 14);

  // ABYSSAL SHIFTING VOID FLOOR (warped violet-basalt flagstones with glowing magenta/cyan nerve veins)
  const { canvas: abfC, ctx: abfCtx } = makeCanvas(64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const warp = Math.sin(x * 0.22 + Math.cos(y * 0.18) * 2.1) * 0.5 + 0.5;
      const vein = Math.abs(Math.sin(x * 0.19 - y * 0.25 + warp * 2.4));
      const crack = vein < 0.095;
      const tileSeam = ((x + Math.round(warp * 3)) % 16 === 0) || ((y + Math.round(warp * 2)) % 16 === 0);
      const grit = (hash2(x, y, 13001) - 0.5) * 24;
      let r = 34 + warp * 26 + grit;
      let g = 18 + warp * 14 + grit * 0.6;
      let b = 52 + warp * 44 + grit;
      if (tileSeam) {
        r *= 0.42;
        g *= 0.42;
        b *= 0.52;
      } else if (crack) {
        const cyanShift = hash2(x >> 2, y >> 2, 13007) > 0.55;
        r = cyanShift ? 78 : 196;
        g = cyanShift ? 210 : 54;
        b = cyanShift ? 228 : 178;
      }
      abfCtx.fillStyle = `rgb(${Math.max(0, Math.min(255, Math.round(r)))},${Math.max(0, Math.min(255, Math.round(g)))},${Math.max(0, Math.min(255, Math.round(b)))})`;
      abfCtx.fillRect(x, y, 1, 1);
    }
  }
  dosVgaFinish(abfCtx, 64, 0.94, 0.12, 18, 13019, [1.04, 0.92, 1.08], 13);

  // ABYSSAL WALLS (carved fleshy-obsidian slabs with staring violet rune slits & bone ribs)
  const { canvas: abwC, ctx: abwCtx } = makeCanvas(64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const rib = Math.sin(x * 0.32 + Math.sin(y * 0.14) * 1.4);
      const eyeDx = ((x + 16) % 32) - 16;
      const eyeDy = ((y + 16) % 32) - 16;
      const eyeDist = Math.hypot(eyeDx * 0.75, eyeDy * 1.45);
      const isEye = eyeDist < 4.2 && y > 10 && y < 54;
      const isPupil = Math.abs(eyeDx) < 1.2 && Math.abs(eyeDy) < 2.6 && isEye;
      const grit = (hash2(x, y, 13043) - 0.5) * 26;
      let r = 42 + rib * 18 + grit;
      let g = 18 + rib * 10 + grit * 0.5;
      let b = 58 + rib * 24 + grit;
      if (isEye) {
        r = isPupil ? 18 : 220;
        g = isPupil ? 6 : 68;
        b = isPupil ? 32 : 168;
      } else if (y % 16 === 0) {
        r *= 0.45;
        g *= 0.45;
        b *= 0.5;
      }
      abwCtx.fillStyle = `rgb(${Math.max(0, Math.min(255, Math.round(r)))},${Math.max(0, Math.min(255, Math.round(g)))},${Math.max(0, Math.min(255, Math.round(b)))})`;
      abwCtx.fillRect(x, y, 1, 1);
    }
  }
  dosVgaFinish(abwCtx, 64, 0.94, 0.12, 18, 13063, [1.06, 0.9, 1.08], 13);
  const abyssPillar = createPillarTexture(
    maxAnisotropy,
    ['#2e163d', '#4c1d6e', '#14091e'],
    'rgba(217, 70, 239, 0.34)',
    [1.06, 0.88, 1.12],
    13099,
    true,
  );

  // 14. SUNKEN RUINS — Submerged jade-turquoise coral flagstones & barnacle-crusted aqueduct masonry
  const { canvas: srfC, ctx: srfCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 10, 14101);
      const caustic = Math.sin(x * 0.16 + n * 4.2) * Math.cos(y * 0.16 - n * 3.8);
      const seam = x % 32 < 2 || y % 32 < 2;
      const coral = n > 0.78 && hash2(x, y, 14107) > 0.62;
      if (coral) {
        srfCtx.fillStyle = `rgb(${Math.round(188 + n * 34)},${Math.round(108 + n * 32)},${Math.round(112 + n * 24)})`;
      } else if (seam) {
        srfCtx.fillStyle = '#18383d';
      } else {
        const glow = caustic > 0.45 ? 28 : 0;
        srfCtx.fillStyle = `rgb(${Math.round(48 + n * 28 + glow)},${Math.round(108 + n * 42 + glow)},${Math.round(112 + n * 46 + glow)})`;
      }
      srfCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(srfCtx, size, 0.98, 0.06, 15, 14119, [0.92, 1.04, 1.06], 14);

  const { canvas: srwC, ctx: srwCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const row = Math.floor(y / 16);
      const bx = (x + (row & 1) * 16) % 32;
      const mortar = y % 16 < 2 || bx < 2;
      const n = valueNoise(x, y, 9, 14143);
      const kelp = y > 68 && n > 0.56;
      let r = mortar ? 22 : 66 + n * 42;
      let g = mortar ? 46 : 112 + n * 44;
      let b = mortar ? 52 : 110 + n * 42;
      if (kelp) {
        r *= 0.62;
        g = Math.min(255, g * 1.08 + 14);
        b *= 0.82;
      }
      srwCtx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
      srwCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(srwCtx, size, 0.97, 0.07, 16, 14153, [0.92, 1.03, 1.05], 14);
  const sunkenRuinsPillar = createPillarTexture(maxAnisotropy, ['#2c6066', '#6eb8b4', '#18373c'], 'rgba(134,239,228,0.34)', [0.92, 1.04, 1.05], 14159, false);

  // 15. AMBER DUNES — Wind-rippled ochre desert sand & sun-baked carved red sandstone blocks
  const { canvas: adfC, ctx: adfCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 12, 14207);
      const ripple = Math.sin(y * 0.24 + Math.sin(x * 0.08) * 2.2 + n * 2.0) * 0.5 + 0.5;
      const grit = (hash2(x, y, 14221) - 0.5) * 18;
      const r = Math.min(255, Math.max(0, Math.round(176 + ripple * 46 + n * 18 + grit)));
      const g = Math.min(255, Math.max(0, Math.round(126 + ripple * 38 + n * 16 + grit * 0.8)));
      const b = Math.min(255, Math.max(0, Math.round(64 + ripple * 22 + n * 12 + grit * 0.5)));
      adfCtx.fillStyle = `rgb(${r},${g},${b})`;
      adfCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(adfCtx, size, 1.02, 0.05, 14, 14243, [1.05, 0.99, 0.88], 15);

  const { canvas: adwC, ctx: adwCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const row = Math.floor(y / 16);
      const bx = (x + (row & 1) * 14) % 28;
      const seam = y % 16 < 2 || bx < 2;
      const frieze = y >= 24 && y <= 34 && ((x + y) % 8 < 3);
      const n = valueNoise(x, y, 8, 14249);
      let r = seam ? 92 : 168 + n * 44;
      let g = seam ? 60 : 108 + n * 34;
      let b = seam ? 36 : 58 + n * 22;
      if (frieze) {
        r *= 0.72;
        g *= 0.68;
        b *= 0.64;
      }
      adwCtx.fillStyle = `rgb(${Math.min(255, Math.round(r))},${Math.min(255, Math.round(g))},${Math.min(255, Math.round(b))})`;
      adwCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(adwCtx, size, 1.0, 0.06, 15, 14251, [1.06, 0.98, 0.88], 14);
  const amberDunesPillar = createPillarTexture(maxAnisotropy, ['#9c6334', '#d8a45c', '#5e391b'], 'rgba(251,191,36,0.28)', [1.06, 0.98, 0.88], 14281, false);

  // 16. BASALT COLUMNS — Interlocking charcoal-slate hexagonal volcanic basalt & sea-foam fissures
  const { canvas: bcfC, ctx: bcfCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const hx = x / 18;
      const hy = y / 16;
      const cellRow = Math.floor(hy);
      const lx = (hx + (cellRow & 1) * 0.5) % 1;
      const ly = hy % 1;
      const edge = lx < 0.1 || lx > 0.9 || ly < 0.1 || ly > 0.9 || Math.abs(lx - 0.5) + Math.abs(ly - 0.5) > 0.82;
      const cellHash = hash2(Math.floor(hx + (cellRow & 1) * 0.5), cellRow, 14303);
      const n = valueNoise(x, y, 7, 14321);
      const v = edge ? 26 + n * 14 : 52 + cellHash * 34 + n * 20;
      bcfCtx.fillStyle = `rgb(${Math.round(v * 0.92)},${Math.round(v * 0.98)},${Math.round(v * 1.12)})`;
      bcfCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(bcfCtx, size, 0.97, 0.06, 15, 14327, [0.94, 0.98, 1.06], 14);

  const { canvas: bcwC, ctx: bcwCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const col = Math.floor(x / 16);
      const colEdge = x % 16 < 2;
      const stepBreak = (y + col * 11) % 28 < 2;
      const shade = 0.72 + Math.sin(((x % 16) / 16) * Math.PI) * 0.42;
      const n = valueNoise(x, y, 8, 14341);
      const v = (colEdge || stepBreak ? 24 : 58 + n * 34) * shade;
      bcwCtx.fillStyle = `rgb(${Math.round(v * 0.9)},${Math.round(v * 0.98)},${Math.round(v * 1.12)})`;
      bcwCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(bcwCtx, size, 0.96, 0.07, 16, 14347, [0.93, 0.98, 1.07], 14);
  const basaltColumnsPillar = createPillarTexture(maxAnisotropy, ['#2c3442', '#64748b', '#161b24'], 'rgba(186,214,235,0.24)', [0.94, 0.98, 1.06], 14369, false);

  // 17. PETRIFIED GROVE — Pale ash-silver soil with fossilized wood rings & mineralized ivory bark cliffs
  const { canvas: pgfC, ctx: pgfCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 11, 14401);
      const ring = Math.sin(Math.hypot(x - 64, y - 64) * 0.24 + n * 4.5);
      const rootVein = Math.abs(ring) < 0.14;
      const base = rootVein ? 168 + n * 36 : 112 + n * 42;
      pgfCtx.fillStyle = `rgb(${Math.round(base * 1.01)},${Math.round(base * 0.99)},${Math.round(base * 0.95)})`;
      pgfCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(pgfCtx, size, 0.98, 0.06, 15, 14411, [1.01, 1.0, 0.96], 14);

  const { canvas: pgwC, ctx: pgwCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 8, 14419);
      const grain = Math.sin(x * 0.34 + n * 3.8);
      const v = 124 + grain * 32 + n * 36;
      pgwCtx.fillStyle = `rgb(${Math.min(255, Math.round(v * 1.02))},${Math.min(255, Math.round(v * 0.99))},${Math.min(255, Math.round(v * 0.94))})`;
      pgwCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(pgwCtx, size, 0.98, 0.06, 15, 14423, [1.01, 0.99, 0.95], 14);
  const petrifiedGrovePillar = createPillarTexture(maxAnisotropy, ['#8c8982', '#d8d2c5', '#524e48'], 'rgba(244,240,230,0.32)', [1.01, 0.99, 0.95], 14431, false);

  // 18. CRIMSON SANCTUARY — Charcoal temple slate with moss seams & vermilion lacquered cloister walls
  const { canvas: csfC, ctx: csfCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const seam = x % 32 < 2 || y % 32 < 2;
      const n = valueNoise(x, y, 9, 14503);
      if (seam && n > 0.42) {
        csfCtx.fillStyle = `rgb(${Math.round(52 + n * 24)},${Math.round(88 + n * 34)},${Math.round(48 + n * 20)})`;
      } else if (seam) {
        csfCtx.fillStyle = '#1b1c20';
      } else {
        const v = Math.round(58 + n * 34 + (hash2(x, y, 14519) - 0.5) * 14);
        csfCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      }
      csfCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(csfCtx, size, 0.98, 0.05, 14, 14533, [0.98, 1.0, 1.02], 14);

  const { canvas: cswC, ctx: cswCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 8, 14537);
      const beam = y < 14 || y > 114 || (y >= 58 && y <= 66) || x % 32 < 6;
      const lowerWall = y > 66 && !beam;
      if (beam) {
        const r = Math.min(255, Math.round(166 + n * 36));
        const g = Math.round(42 + n * 18);
        const b = Math.round(32 + n * 14);
        cswCtx.fillStyle = `rgb(${r},${g},${b})`;
      } else if (lowerWall) {
        const v = Math.round(62 + n * 26);
        cswCtx.fillStyle = `rgb(${v + 4},${v},${v - 2})`;
      } else {
        const v = Math.round(198 + n * 28);
        cswCtx.fillStyle = `rgb(${v},${Math.round(v * 0.95)},${Math.round(v * 0.86)})`;
      }
      cswCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(cswCtx, size, 1.0, 0.06, 15, 14543, [1.05, 0.96, 0.92], 14);
  const crimsonSanctuaryPillar = createPillarTexture(maxAnisotropy, ['#991b1b', '#dc2626', '#450a0a'], 'rgba(251,191,36,0.34)', [1.06, 0.94, 0.9], 14549, false);

  // 19. CRYSTAL CAVERNS — Deep indigo stone laced with faceted amethyst & cyan quartz crystal veins
  const { canvas: ccfC, ctx: ccfCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 10, 14621);
      const shard = Math.abs(Math.sin((x * 0.17 - y * 0.14) + n * 4.4));
      const isCyan = shard < 0.08 && n > 0.55;
      const isViolet = shard < 0.13 && !isCyan;
      if (isCyan) {
        ccfCtx.fillStyle = `rgb(${Math.round(92 + n * 48)},${Math.round(212 + n * 36)},${Math.round(238 + n * 16)})`;
      } else if (isViolet) {
        ccfCtx.fillStyle = `rgb(${Math.round(146 + n * 48)},${Math.round(78 + n * 36)},${Math.round(218 + n * 34)})`;
      } else {
        const v = Math.round(34 + n * 34);
        ccfCtx.fillStyle = `rgb(${v},${v + 2},${v + 24})`;
      }
      ccfCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(ccfCtx, size, 0.98, 0.06, 15, 14627, [0.98, 0.96, 1.08], 14);

  const { canvas: ccwC, ctx: ccwCtx } = makeCanvas(size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = valueNoise(x, y, 9, 14629);
      const facet = Math.sin(x * 0.22 + y * 0.12 + n * 3.2);
      const geode = n > 0.64 && facet > 0.35;
      if (geode) {
        const cyan = hash2(x >> 2, y >> 2, 14633) > 0.65;
        ccwCtx.fillStyle = cyan
          ? `rgb(${Math.round(88 + n * 40)},${Math.round(204 + n * 42)},${Math.round(240)})`
          : `rgb(${Math.round(156 + n * 52)},${Math.round(86 + n * 40)},${Math.round(224 + n * 28)})`;
      } else {
        const v = Math.round(38 + facet * 14 + n * 30);
        ccwCtx.fillStyle = `rgb(${v + 2},${v},${v + 26})`;
      }
      ccwCtx.fillRect(x, y, 2, 2);
    }
  }
  dosVgaFinish(ccwCtx, size, 0.98, 0.07, 16, 14639, [0.98, 0.96, 1.08], 14);
  const crystalCavernsPillar = createPillarTexture(maxAnisotropy, ['#4c1d95', '#38bdf8', '#1e1b4b'], 'rgba(192,132,252,0.44)', [0.98, 0.98, 1.1], 14653, false);

  return {
    cavesFloor: finalizeColorTexture(cfC, maxAnisotropy),
    cavesWall: finalizeColorTexture(cwC, maxAnisotropy),
    cavesPillar,
    volcanoFloor: finalizeColorTexture(vfC, maxAnisotropy),
    volcanoWall: finalizeColorTexture(vwC, maxAnisotropy),
    volcanoPillar,
    lavaFloor: finalizeColorTexture(lavaC, maxAnisotropy),
    iceFloor: finalizeColorTexture(ifC, maxAnisotropy),
    iceWall: finalizeColorTexture(iwC, maxAnisotropy),
    icePillar,
    swampFloor: finalizeColorTexture(sfC, maxAnisotropy),
    swampWall: finalizeColorTexture(swC, maxAnisotropy),
    swampPillar,
    boardwalkFloor: finalizeColorTexture(bwC, maxAnisotropy),
    redNightFloor: finalizeColorTexture(rnfC, maxAnisotropy),
    redNightWall: finalizeColorTexture(rnwC, maxAnisotropy),
    redNightPillar,
    saltFlatsFloor: finalizeColorTexture(sffC, maxAnisotropy),
    saltFlatsWall: finalizeColorTexture(sfwC, maxAnisotropy),
    saltFlatsPillar,
    fungalFloor: finalizeColorTexture(fgfC, maxAnisotropy),
    fungalWall: finalizeColorTexture(fgwC, maxAnisotropy),
    fungalPillar,
    obsidianFloor: finalizeColorTexture(ocfC, maxAnisotropy),
    obsidianWall: finalizeColorTexture(ocwC, maxAnisotropy),
    obsidianPillar,
    sunkenRuinsFloor: finalizeColorTexture(srfC, maxAnisotropy),
    sunkenRuinsWall: finalizeColorTexture(srwC, maxAnisotropy),
    sunkenRuinsPillar,
    amberDunesFloor: finalizeColorTexture(adfC, maxAnisotropy),
    amberDunesWall: finalizeColorTexture(adwC, maxAnisotropy),
    amberDunesPillar,
    basaltColumnsFloor: finalizeColorTexture(bcfC, maxAnisotropy),
    basaltColumnsWall: finalizeColorTexture(bcwC, maxAnisotropy),
    basaltColumnsPillar,
    petrifiedGroveFloor: finalizeColorTexture(pgfC, maxAnisotropy),
    petrifiedGroveWall: finalizeColorTexture(pgwC, maxAnisotropy),
    petrifiedGrovePillar,
    crimsonSanctuaryFloor: finalizeColorTexture(csfC, maxAnisotropy),
    crimsonSanctuaryWall: finalizeColorTexture(cswC, maxAnisotropy),
    crimsonSanctuaryPillar,
    crystalCavernsFloor: finalizeColorTexture(ccfC, maxAnisotropy),
    crystalCavernsWall: finalizeColorTexture(ccwC, maxAnisotropy),
    crystalCavernsPillar,
    abyssFloor: finalizeColorTexture(abfC, maxAnisotropy),
    abyssWall: finalizeColorTexture(abwC, maxAnisotropy),
    abyssPillar,
    roughIron: finalizeColorTexture(ironC, maxAnisotropy),
    roughCloth: finalizeColorTexture(clothC, maxAnisotropy),
    roughPlank: finalizeColorTexture(plankC, maxAnisotropy),
    roughWater: finalizeColorTexture(waterC, maxAnisotropy),
    vaultGoldTrim: finalizeColorTexture(goldC, maxAnisotropy),
    roughCrateWood: finalizeColorTexture(crateC, maxAnisotropy),
    mossyCobbleStone: finalizeColorTexture(mossStoneC, maxAnisotropy),
  };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const { canvas, ctx } = makeCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.84)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createMistPuffTexture(): THREE.CanvasTexture {
  const size = 64;
  const { canvas, ctx } = makeCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(182, 208, 228, 0.42)');
  grad.addColorStop(0.45, 'rgba(128, 162, 188, 0.18)');
  grad.addColorStop(1, 'rgba(72, 98, 124, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTownBuildingTextures(): {
  plasterWall: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  brickWall: THREE.CanvasTexture;
  roofShingle: THREE.CanvasTexture;
  timberTrim: THREE.CanvasTexture;
  doorWood: THREE.CanvasTexture;
  windowPane: THREE.CanvasTexture;
  roughBottle: THREE.CanvasTexture;
} {
  const mkNearest = (c: HTMLCanvasElement, rx = 1, ry = 1): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  };

  const hash2 = (x: number, y: number, seed: number): number => {
    let h = Math.imul(x * 374761393 + y * 668265263 + seed * 1442695041, 1274126177);
    h = (h ^ (h >>> 13)) >>> 0;
    return (h & 0xffff) / 0xffff;
  };

  const bayer = (x: number, y: number) => (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * 20;
  const quant = (v: number, b: number, step = 11) =>
    Math.max(0, Math.min(255, Math.round((v + b) / step) * step));

  // 1. Rough Medieval Wattle-and-Daub Plaster with Cracks, Water Stains & Dark Oak Half-Timbering
  const plasterC = document.createElement('canvas');
  plasterC.width = 128;
  plasterC.height = 128;
  const pCtx = plasterC.getContext('2d')!;
  const pImg = pCtx.createImageData(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const idx = (y * 128 + x) * 4;
      const b = bayer(x, y);
      const n1 = hash2(x >> 2, y >> 2, 11);
      const n2 = hash2(x >> 1, y >> 1, 29);
      const fine = hash2(x, y, 47);

      const isBorderBeam = x < 9 || x >= 119 || y < 8 || y >= 120;
      const isMidBeam = Math.abs(y - 64) < 5;
      const isCenterPost = Math.abs(x - 64) < 4;
      const isDiag =
        y > 68 &&
        y < 118 &&
        (Math.abs((x - 10) - (y - 68) * 1.08) < 4 || Math.abs((118 - x) - (y - 68) * 1.08) < 4);

      let r = 210;
      let g = 200;
      let bl = 180;

      if (isBorderBeam || isMidBeam || isCenterPost || isDiag) {
        const grain = hash2(x >> 2, y, 91) * 26 - 13 + (fine - 0.5) * 18;
        r = 78 + grain;
        g = 56 + grain * 0.8;
        bl = 38 + grain * 0.65;
        if (x === 8 || x === 119 || y === 7 || y === 120 || y === 60 || y === 68) {
          r *= 0.58;
          g *= 0.58;
          bl *= 0.58;
        }
      } else {
        const stain = Math.sin(x * 0.14 + n1 * 3.1) * 12 + (y > 96 ? -20 : 0);
        const grit = (n1 - 0.5) * 30 + (n2 - 0.5) * 22 + (fine - 0.5) * 18 + stain;
        const crack = Math.abs(Math.sin(x * 0.21 + y * 0.08) + (n2 - 0.5) * 0.35) < 0.045;
        const dampMoss = y > 104 && n1 > 0.62;
        r = 208 + grit;
        g = 198 + grit * 0.96;
        bl = 176 + grit * 0.9;
        if (crack) {
          r -= 58;
          g -= 55;
          bl -= 50;
        }
        if (dampMoss) {
          r -= 38;
          g -= 10;
          bl -= 40;
        }
      }
      pImg.data[idx] = quant(r, b, 11);
      pImg.data[idx + 1] = quant(g, b, 11);
      pImg.data[idx + 2] = quant(bl, b, 11);
      pImg.data[idx + 3] = 255;
    }
  }
  pCtx.putImageData(pImg, 0, 0);

  // 2. Rough Coursed Medieval Ashlar Stone Wall (matching city cobblestone grit!)
  const stoneC = document.createElement('canvas');
  stoneC.width = 128;
  stoneC.height = 128;
  const sCtx = stoneC.getContext('2d')!;
  const sImg = sCtx.createImageData(128, 128);
  const rowH = 16;
  for (let y = 0; y < 128; y++) {
    const row = Math.floor(y / rowH);
    const localY = y % rowH;
    const offset = (row & 1) * 16;
    for (let x = 0; x < 128; x++) {
      const idx = (y * 128 + x) * 4;
      const b = bayer(x, y);
      const sx = (x + offset) & 127;
      const colW = row % 3 === 0 ? 32 : 24;
      const col = Math.floor(sx / colW);
      const localX = sx % colW;
      const blockTone = (hash2(col, row, 103) - 0.5) * 46;
      const grain = (hash2(x >> 1, y >> 1, 131) - 0.5) * 28 + (hash2(x, y, 157) - 0.5) * 22;
      const isMortar = localY <= 1 || localX <= 1;
      const isTopEdge = localY === 2 || localX === 2;
      const isBotEdge = localY === rowH - 1 || localX === colW - 1;
      const moss = (isMortar || localY <= 3) && hash2(x >> 2, y >> 2, 179) > 0.7;

      let r = 162 + blockTone + grain;
      let g = 156 + blockTone + grain;
      let bl = 144 + blockTone + grain;
      if (isMortar) {
        r = 54 + grain * 0.4;
        g = 50 + grain * 0.4;
        bl = 44 + grain * 0.4;
      } else if (isTopEdge) {
        r += 26;
        g += 24;
        bl += 20;
      } else if (isBotEdge) {
        r -= 30;
        g -= 28;
        bl -= 26;
      }
      if (moss) {
        r = 68 + grain * 0.4;
        g = 96 + grain * 0.4;
        bl = 54 + grain * 0.4;
      }
      sImg.data[idx] = quant(r, b, 11);
      sImg.data[idx + 1] = quant(g, b, 11);
      sImg.data[idx + 2] = quant(bl, b, 11);
      sImg.data[idx + 3] = 255;
    }
  }
  sCtx.putImageData(sImg, 0, 0);

  // 3. Soot-Stained Medieval Rough Brickwork
  const brickC = document.createElement('canvas');
  brickC.width = 128;
  brickC.height = 128;
  const bCtx = brickC.getContext('2d')!;
  const bImg = bCtx.createImageData(128, 128);
  for (let y = 0; y < 128; y++) {
    const row = Math.floor(y / 10);
    const ly = y % 10;
    const shift = (row & 1) * 11;
    for (let x = 0; x < 128; x++) {
      const idx = (y * 128 + x) * 4;
      const b = bayer(x, y);
      const bx = (x + shift) & 127;
      const col = Math.floor(bx / 22);
      const lx = bx % 22;
      const tone = (hash2(col, row, 211) - 0.5) * 48;
      const grain = (hash2(x, y, 223) - 0.5) * 24;
      const mortar = ly === 0 || lx === 0;
      const soot = hash2(x >> 3, y >> 3, 251) > 0.7 ? -26 : 0;

      let r = 166 + tone + grain + soot;
      let g = 108 + tone * 0.65 + grain * 0.7 + soot;
      let bl = 86 + tone * 0.5 + grain * 0.6 + soot;
      if (mortar) {
        r = 62 + grain * 0.4;
        g = 56 + grain * 0.4;
        bl = 48 + grain * 0.4;
      } else if (ly === 1) {
        r += 20;
        g += 14;
        bl += 12;
      }
      bImg.data[idx] = quant(r, b, 11);
      bImg.data[idx + 1] = quant(g, b, 11);
      bImg.data[idx + 2] = quant(bl, b, 11);
      bImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);

  // 4. Overlapping Scalloped Medieval Slate / Terracotta Roof Shingles
  const roofC = document.createElement('canvas');
  roofC.width = 128;
  roofC.height = 128;
  const rCtx = roofC.getContext('2d')!;
  const rImg = rCtx.createImageData(128, 128);
  for (let y = 0; y < 128; y++) {
    const row = Math.floor(y / 12);
    const ly = y % 12;
    const off = (row & 1) * 8;
    for (let x = 0; x < 128; x++) {
      const idx = (y * 128 + x) * 4;
      const b = bayer(x, y);
      const rx = (x + off) & 127;
      const col = Math.floor(rx / 16);
      const lx = rx % 16;
      const tileTone = (hash2(col, row, 307) - 0.5) * 44;
      const grain = (hash2(x, y, 313) - 0.5) * 22;
      const overlapShadow = ly >= 10 || lx === 0;
      const ridgeHighlight = ly === 1 || ly === 2;
      const lichen = hash2(x >> 2, y >> 2, 331) > 0.83;

      let r = 154 + tileTone + grain;
      let g = 150 + tileTone + grain;
      let bl = 146 + tileTone + grain;
      if (overlapShadow) {
        r *= 0.42;
        g *= 0.42;
        bl *= 0.45;
      } else if (ridgeHighlight) {
        r += 26;
        g += 26;
        bl += 26;
      }
      if (lichen) {
        r -= 22;
        g += 16;
        bl -= 26;
      }
      rImg.data[idx] = quant(r, b, 11);
      rImg.data[idx + 1] = quant(g, b, 11);
      rImg.data[idx + 2] = quant(bl, b, 11);
      rImg.data[idx + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  // 5. Rough-Hewn Dark Oak Timber Beams
  const timberC = document.createElement('canvas');
  timberC.width = 64;
  timberC.height = 64;
  const tCtx = timberC.getContext('2d')!;
  const tImg = tCtx.createImageData(64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const idx = (y * 64 + x) * 4;
      const b = bayer(x, y);
      const streak = hash2(x >> 3, y, 401) * 36 - 18;
      const fine = (hash2(x, y, 409) - 0.5) * 20;
      const plankSplit = y % 16 === 0 ? -38 : 0;
      const r = 122 + streak + fine + plankSplit;
      const g = 94 + streak * 0.8 + fine * 0.8 + plankSplit * 0.8;
      const bl = 68 + streak * 0.65 + fine * 0.65 + plankSplit * 0.65;
      tImg.data[idx] = quant(r, b, 10);
      tImg.data[idx + 1] = quant(g, b, 10);
      tImg.data[idx + 2] = quant(bl, b, 10);
      tImg.data[idx + 3] = 255;
    }
  }
  tCtx.putImageData(tImg, 0, 0);

  // 6. Heavy Iron-Strapped Medieval Oak Door (clean weathered planks + dark wrought-iron straps, zero yellow ring)
  const doorC = document.createElement('canvas');
  doorC.width = 64;
  doorC.height = 96;
  const dCtx = doorC.getContext('2d')!;
  const dImg = dCtx.createImageData(64, 96);
  for (let y = 0; y < 96; y++) {
    for (let x = 0; x < 64; x++) {
      const idx = (y * 64 + x) * 4;
      const b = bayer(x, y);
      const frame = x < 4 || x >= 60 || y < 4 || y >= 92;
      const centerSplit = x === 31 || x === 32;
      const plankGap = x === 11 || x === 21 || x === 42 || x === 52;
      const strap = (y >= 18 && y <= 25) || (y >= 70 && y <= 77);
      const ironPlate =
        ((x >= 24 && x <= 29) || (x >= 34 && x <= 39)) &&
        y >= 44 &&
        y <= 56;
      const grain =
        hash2(x, y >> 2, 503) * 28 - 14 +
        (hash2(x, y, 521) - 0.5) * 14 +
        Math.sin(x * 0.45 + hash2(x >> 2, y >> 3, 557) * 3.0) * 6;
      let r = 104 + grain;
      let g = 67 + grain * 0.72;
      let bl = 40 + grain * 0.55;
      if (frame) {
        r *= 0.58;
        g *= 0.58;
        bl *= 0.58;
      } else if (centerSplit) {
        r *= 0.34;
        g *= 0.34;
        bl *= 0.34;
      } else if (strap || ironPlate) {
        r = 50 + (hash2(x, y, 541) - 0.5) * 16;
        g = 54 + (hash2(x, y, 541) - 0.5) * 16;
        bl = 60 + (hash2(x, y, 541) - 0.5) * 16;
        if (
          strap &&
          (y === 21 || y === 73) &&
          (x === 9 || x === 18 || x === 27 || x === 36 || x === 45 || x === 54)
        ) {
          r += 48;
          g += 48;
          bl += 48;
        }
        if (ironPlate && (y === 46 || y === 54) && (x === 26 || x === 36)) {
          r += 42;
          g += 42;
          bl += 42;
        }
      } else if (plankGap) {
        r *= 0.48;
        g *= 0.48;
        bl *= 0.48;
      }
      dImg.data[idx] = quant(r, b, 10);
      dImg.data[idx + 1] = quant(g, b, 10);
      dImg.data[idx + 2] = quant(bl, b, 10);
      dImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);

  // 7. Leaded Diamond-Pane Warm Candlelit Medieval Window
  const winC = document.createElement('canvas');
  winC.width = 64;
  winC.height = 64;
  const wCtx = winC.getContext('2d')!;
  const wImg = wCtx.createImageData(64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const idx = (y * 64 + x) * 4;
      const b = bayer(x, y);
      const border = x < 6 || x >= 58 || y < 6 || y >= 58;
      const mullion = Math.abs(x - 32) <= 2 || Math.abs(y - 32) <= 2;
      const diamond = (x + y) % 14 === 0 || (x - y + 128) % 14 === 0;
      const glow = 1 - Math.hypot((x - 32) / 36, (y - 36) / 36) * 0.55;
      const grain = (hash2(x, y, 601) - 0.5) * 20;
      let r = 236 * glow + grain;
      let g = 186 * glow + grain * 0.8;
      let bl = 96 * glow + grain * 0.5;
      if (border) {
        r = 68 + grain * 0.5;
        g = 48 + grain * 0.5;
        bl = 32 + grain * 0.5;
      } else if (mullion) {
        r = 52;
        g = 38;
        bl = 26;
      } else if (diamond) {
        r *= 0.42;
        g *= 0.42;
        bl *= 0.45;
      }
      wImg.data[idx] = quant(r, b, 12);
      wImg.data[idx + 1] = quant(g, b, 12);
      wImg.data[idx + 2] = quant(bl, b, 12);
      wImg.data[idx + 3] = 255;
    }
  }
  wCtx.putImageData(wImg, 0, 0);

  // 8. Rough 1995 DOS Apothecary / Magic Shop Glass Bottle Texture (cork, dithered liquid, parchment label)
  const botC = document.createElement('canvas');
  botC.width = 48;
  botC.height = 64;
  const botCtx = botC.getContext('2d')!;
  const botImg = botCtx.createImageData(48, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 48; x++) {
      const idx = (y * 48 + x) * 4;
      const b = bayer(x, y);
      const grain = (hash2(x, y, 733) - 0.5) * 26;
      const cylShade = 0.68 + Math.sin((x / 48) * Math.PI) * 0.44;
      const isCork = y < 10;
      const isNeck = y >= 10 && y < 18;
      const isLabel = y >= 28 && y <= 46 && x >= 8 && x <= 39;
      const isHighlight = x >= 11 && x <= 15 && y >= 14 && y <= 56 && !isLabel;
      const isRim = y === 18 || y === 61 || x < 2 || x > 45;
      let r = 192 * cylShade + grain;
      let g = 196 * cylShade + grain;
      let bl = 202 * cylShade + grain;
      if (isCork) {
        r = 152 * cylShade + grain;
        g = 104 * cylShade + grain * 0.8;
        bl = 64 * cylShade + grain * 0.6;
      } else if (isLabel) {
        const line = y === 34 || y === 39 || y === 43;
        r = (line ? 105 : 226) + grain * 0.6;
        g = (line ? 84 : 206) + grain * 0.6;
        bl = (line ? 64 : 164) + grain * 0.5;
      } else if (isNeck) {
        r = 148 * cylShade + grain;
        g = 156 * cylShade + grain;
        bl = 166 * cylShade + grain;
      } else if (isHighlight) {
        r = Math.min(255, r + 62);
        g = Math.min(255, g + 62);
        bl = Math.min(255, bl + 56);
      }
      if (isRim) {
        r *= 0.56;
        g *= 0.56;
        bl *= 0.58;
      }
      botImg.data[idx] = quant(r, b, 12);
      botImg.data[idx + 1] = quant(g, b, 12);
      botImg.data[idx + 2] = quant(bl, b, 12);
      botImg.data[idx + 3] = 255;
    }
  }
  botCtx.putImageData(botImg, 0, 0);

  return {
    plasterWall: mkNearest(plasterC, 2, 2),
    stoneWall: mkNearest(stoneC, 2, 2),
    brickWall: mkNearest(brickC, 2, 2),
    roofShingle: mkNearest(roofC, 3, 2),
    timberTrim: mkNearest(timberC, 2, 2),
    doorWood: mkNearest(doorC, 1, 1),
    windowPane: mkNearest(winC, 1, 1),
    roughBottle: mkNearest(botC, 1, 1),
  };
}

function createDungeonArchitecturalTextures(maxAnisotropy: number) {
  const S = 128;
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const buildTex = (
    painter: (x: number, y: number, dither: number) => [number, number, number],
  ): THREE.CanvasTexture => {
    const { canvas, ctx } = makeCanvas(S);
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dither = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * 14;
        const [r, g, b] = painter(x, y, dither);
        const i = (y * S + x) * 4;
        img.data[i] = clampByte(r);
        img.data[i + 1] = clampByte(g);
        img.data[i + 2] = clampByte(b);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return finalizeColorTexture(canvas, maxAnisotropy);
  };

  // 1. Castle Slate Flagstone Floor (dressed dark slate tiles + damp recessed mortar + iron drain rivet joints)
  const castleFloorColor = buildTex((x, y, d) => {
    const row = Math.floor(y / 32);
    const ox = (x + (row % 2) * 16) % 32;
    const oy = y % 32;
    const mortar = ox < 2 || oy < 2;
    const bevelHi = !mortar && (ox === 2 || oy === 2);
    const bevelLo = !mortar && (ox === 31 || oy === 31);
    const tileHash = hash2(Math.floor((x + (row % 2) * 16) / 32), row, 901);
    const grain = (valueNoise(x, y, 6, 902) - 0.5) * 24 + (hash2(x, y, 903) - 0.5) * 14;
    if (mortar) return [24 + d * 0.4, 26 + d * 0.4, 30 + d * 0.4];
    const base = 58 + (tileHash - 0.5) * 18 + (bevelHi ? 12 : 0) - (bevelLo ? 10 : 0) + grain + d;
    return [base * 0.94, base * 0.97, base * 1.05];
  });

  // 2. Castle Gothic Ashlar Wall (heavy dressed stone courses + damp moss seams + chisel pits)
  const castleWallColor = buildTex((x, y, d) => {
    const row = Math.floor(y / 16);
    const blockW = row % 2 === 0 ? 32 : 24;
    const bx = (x + row * 11) % blockW;
    const by = y % 16;
    const seam = bx < 2 || by < 2;
    const blockSeed = hash2(Math.floor((x + row * 11) / blockW), row, 911);
    const n = (valueNoise(x, y, 7, 912) - 0.5) * 26 + (hash2(x, y, 913) - 0.5) * 16;
    const damp = valueNoise(x, y, 22, 914);
    const moss = seam && damp > 0.54;
    if (moss) return [32 + d * 0.5, 48 + d * 0.5, 30 + d * 0.5];
    if (seam) return [20 + d * 0.4, 21 + d * 0.4, 24 + d * 0.4];
    const hi = by === 2 ? 12 : by === 15 ? -11 : 0;
    const v = 68 + (blockSeed - 0.5) * 20 + hi + n + d;
    return [v * 0.96, v * 0.95, v * 0.99];
  });

  // 3. Crypt Funerary Tomb Slab Floor (weathered bone-grey carved slabs + drainage grooves + soot)
  const cryptFloorColor = buildTex((x, y, d) => {
    const tx = x % 64;
    const ty = y % 64;
    const outerMortar = tx < 3 || ty < 3;
    const innerGroove =
      !outerMortar &&
      ((tx === 9 || tx === 56) && ty >= 9 && ty <= 56 ||
        (ty === 9 || ty === 56) && tx >= 9 && tx <= 56);
    const slabH = hash2(Math.floor(x / 64), Math.floor(y / 64), 921);
    const n = (valueNoise(x, y, 5, 922) - 0.5) * 26 + (hash2(x, y, 923) - 0.5) * 14;
    const crack = Math.abs(valueNoise(x, y, 14, 924) - 0.5) < 0.025;
    if (outerMortar || crack) return [22 + d * 0.4, 20 + d * 0.4, 19 + d * 0.4];
    const v = (innerGroove ? 42 : 66 + (slabH - 0.5) * 16) + n + d;
    return [v * 1.02, v * 0.98, v * 0.91];
  });

  // 4. Crypt Catacomb Ossuary Wall (monumental limestone ashlar with carved upper cornice & single recessed ossuary arch)
  const cryptWallColor = buildTex((x, y, d) => {
    const grit = (valueNoise(x, y, 5, 931) - 0.5) * 22 + (hash2(x, y, 932) - 0.5) * 14;
    // Upper carved stone cornice & frieze band
    if (y < 14) {
      const dentil = y >= 8 && y < 12 && (x % 16) < 9;
      const base = y < 4 ? 82 : dentil ? 74 : 46;
      const v = base + grit * 0.75 + d;
      return [v * 1.0, v * 0.96, v * 0.89];
    }
    // Lower heavy plinth course
    if (y >= 112) {
      const seam = x % 64 < 2 || y === 112;
      if (seam) return [24 + d * 0.4, 22 + d * 0.4, 20 + d * 0.4];
      const v = 54 + grit * 0.8 + d;
      return [v * 0.98, v * 0.94, v * 0.88];
    }
    // Single centered wide arched catacomb niche (occupying center of wall slab, framed by heavy masonry)
    const dx = x - 64;
    const archCenterY = 58;
    const inArchTop = y >= 32 && y <= archCenterY && dx * dx + (y - archCenterY) * (y - archCenterY) < 24 * 24;
    const inNicheBody = y > archCenterY && y <= 104 && Math.abs(dx) < 24;
    const inNiche = inArchTop || inNicheBody;
    const inArchFrame =
      !inNiche &&
      ((y >= 26 && y <= archCenterY && dx * dx + (y - archCenterY) * (y - archCenterY) < 30 * 30) ||
        (y > archCenterY && y <= 108 && Math.abs(dx) < 30));

    if (inNiche) {
      // Deep recessed tomb niche with stone shelf & weathered bone/urn silhouettes in shadow
      const isShelf = y === 76 || y === 77 || y === 103 || y === 104;
      if (isShelf) {
        const sv = 58 + grit * 0.6 + d;
        return [sv * 1.0, sv * 0.95, sv * 0.87];
      }
      const inRow1 = y >= 62 && y <= 75;
      const inRow2 = y >= 86 && y <= 102;
      if (inRow1 || inRow2) {
        const localX = ((x - 42) % 14) - 7;
        const localY = (inRow1 ? y - 69 : y - 94);
        const boneMask = localX * localX * 1.15 + localY * localY < 22;
        if (boneMask) {
          // Subtle shaded skull dome with faint eye-socket shadows
          const socket =
            localY > 0 &&
            localY < 3 &&
            (Math.abs(localX - 2) < 1.6 || Math.abs(localX + 2) < 1.6);
          const bv = (socket ? 24 : 78 - Math.abs(localX) * 3) + grit * 0.5 + d;
          return [bv * 1.04, bv * 0.97, bv * 0.84];
        }
      }
      const shadowV = 15 + (y > 80 ? 4 : 0) + d * 0.3;
      return [shadowV, shadowV * 0.92, shadowV * 0.95];
    }

    if (inArchFrame) {
      // Radial voussoir joints around the arch ring
      const angle = Math.atan2(y - archCenterY, dx);
      const vJoint = y <= archCenterY ? Math.abs(((angle + Math.PI) % 0.38) - 0.19) < 0.025 : y % 14 < 2;
      if (vJoint) return [24 + d * 0.4, 22 + d * 0.4, 20 + d * 0.4];
      const fv = 76 + grit * 0.85 + d;
      return [fv * 1.02, fv * 0.97, fv * 0.89];
    }

    // Surrounding coursed ashlar limestone masonry with varied block tones
    const row = Math.floor((y - 14) / 20);
    const col = Math.floor((x + (row % 2) * 20) / 40);
    const blockTone = (hash2(col, row, 933) - 0.5) * 18;
    const seam = (x + (row % 2) * 20) % 40 < 2 || (y - 14) % 20 < 2;
    if (seam) return [24 + d * 0.4, 22 + d * 0.4, 20 + d * 0.4];
    const base = 60 + blockTone + grit + d;
    return [base * 1.0, base * 0.96, base * 0.88];
  });

  // 5. Vaulted Ribbed Stone Dungeon Ceiling (coffered diagonal gothic vault ribs + keystone boss)
  const dungeonVaultCeiling = buildTex((x, y, d) => {
    const cx = x % 64;
    const cy = y % 64;
    const borderRib = cx < 6 || cx > 57 || cy < 6 || cy > 57;
    const diagRib = Math.abs(cx - cy) < 4 || Math.abs(cx + cy - 63) < 4;
    const boss = (cx - 32) * (cx - 32) + (cy - 32) * (cy - 32) < 42;
    const n = (valueNoise(x, y, 6, 941) - 0.5) * 20 + (hash2(x, y, 942) - 0.5) * 14;
    const base = boss ? 74 : borderRib || diagRib ? 58 : 34;
    const v = base + n + d;
    return [v * 0.95, v * 0.94, v * 1.0];
  });

  // 6. Damp Cavern Bedrock Ceiling (pitted stratified rock + quartz flecks + wet fissures)
  const dungeonCavernCeiling = buildTex((x, y, d) => {
    const n1 = valueNoise(x, y, 16, 951);
    const n2 = valueNoise(x, y, 6, 952);
    const fissure = Math.abs(n1 - 0.5) < 0.045;
    const fleck = hash2(x, y, 953) > 0.975;
    if (fleck) return [98 + d, 102 + d, 110 + d];
    if (fissure) return [18 + d * 0.3, 17 + d * 0.3, 20 + d * 0.3];
    const v = 36 + n1 * 28 + (n2 - 0.5) * 22 + d;
    return [v * 0.98, v * 0.95, v * 0.92];
  });

  // 7. Organic Flesh-Sinew Ceiling (bruised crimson-maroon ridges & webbed cartilage veins)
  const dungeonFleshCeiling = buildTex((x, y, d) => {
    const n1 = valueNoise(x, y, 14, 961);
    const n2 = valueNoise(x, y, 5, 962);
    const vein = Math.abs(Math.sin(x * 0.14 + n1 * 4.5) + Math.cos(y * 0.14 - n1 * 3.8)) < 0.18;
    const grit = (hash2(x, y, 963) - 0.5) * 16 + d;
    if (vein) return [96 + grit, 44 + grit * 0.6, 52 + grit * 0.6];
    const r = 64 + n1 * 34 + (n2 - 0.5) * 20 + grit;
    const g = 24 + n1 * 16 + grit * 0.6;
    const b = 30 + n1 * 18 + grit * 0.6;
    return [r, g, b];
  });

  // 8. Tattered Rough-Woven Dungeon Banner Cloth (deep crimson/ochre heraldry + coarse linen weave)
  const dungeonBannerCloth = buildTex((x, y, d) => {
    const warp = ((x & 1) === 0 ? 6 : -6) + ((y & 1) === 0 ? 4 : -4);
    const grime = (valueNoise(x, y, 10, 971) - 0.5) * 24;
    const border = x < 10 || x > S - 11 || y < 8 || y > S - 9;
    const chevron = Math.abs(Math.abs(x - S * 0.5) - ((y * 0.7) % 44)) < 5 && !border;
    if (border || chevron) {
      return [138 + warp + grime + d, 104 + warp + grime + d, 46 + warp * 0.6 + d];
    }
    return [96 + warp + grime + d, 26 + warp * 0.5 + grime * 0.4 + d, 28 + warp * 0.5 + grime * 0.4 + d];
  });

  // 9. Chiseled Carved Stone Frieze (bas-relief crenellated arch lintels & pilasters)
  const dungeonCarvedFrieze = buildTex((x, y, d) => {
    const band = y % 32;
    const tooth = (x % 16) < 8;
    const relief = band >= 6 && band <= 24 && (band < 12 || band > 18 || tooth);
    const groove = band === 5 || band === 25 || (band >= 12 && band <= 18 && !tooth);
    const n = (valueNoise(x, y, 5, 981) - 0.5) * 20 + (hash2(x, y, 982) - 0.5) * 14;
    const v = (groove ? 30 : relief ? 84 : 58) + n + d;
    return [v * 1.0, v * 0.96, v * 0.9];
  });

  // 10. Ancient Inlaid Floor Rune Mosaic (tarnished bronze & dark slate circular chamber medallion)
  const dungeonRuneMosaic = buildTex((x, y, d) => {
    const dx = x - S * 0.5;
    const dy = y - S * 0.5;
    const r = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const ring1 = Math.abs(r - 56) < 3.5;
    const ring2 = Math.abs(r - 40) < 3.0;
    const ring3 = Math.abs(r - 18) < 2.6;
    const spoke = r > 18 && r < 56 && Math.abs(((ang + Math.PI) % (Math.PI / 4)) - Math.PI / 8) < 0.08;
    const runeTick = r > 42 && r < 53 && Math.sin(ang * 16) > 0.45 && Math.cos(r * 0.8) > 0.1;
    const grit = (valueNoise(x, y, 5, 991) - 0.5) * 20 + (hash2(x, y, 992) - 0.5) * 14;
    if (ring1 || ring2 || ring3 || spoke || runeTick) {
      return [142 + grit + d, 114 + grit + d, 62 + grit * 0.8 + d];
    }
    const base = (r < 56 ? 34 : 46) + grit + d;
    return [base * 0.96, base * 0.95, base * 1.04];
  });

  return {
    castleFloorColor,
    castleWallColor,
    cryptFloorColor,
    cryptWallColor,
    dungeonVaultCeiling,
    dungeonCavernCeiling,
    dungeonFleshCeiling,
    dungeonBannerCloth,
    dungeonCarvedFrieze,
    dungeonRuneMosaic,
  };
}

export function createRoomTextures(
  maxAnisotropy: number,
  _onTextureUpdated?: () => void,
): RoomTextureSet {
  const forest = createForestTextures(maxAnisotropy);
  const marble = createWeirdMarbleTextures(maxAnisotropy);
  const meat = createMeatTextures(maxAnisotropy);
  const { color: flagstoneColor, bump: flagstoneBump } = createCleanFlagstoneTextures(maxAnisotropy);
  const mire = createMireTextures(maxAnisotropy);
  const bone = createBoneTextures(maxAnisotropy);
  const rust = createRustTextures(maxAnisotropy);
  const tavern = createTavernTextures(maxAnisotropy);
  const townBldg = createTownBuildingTextures();
  const { stairTread, platformTop } = createStairAndPlatformTextures(maxAnisotropy);
  const treeTex = createTreeTextures(maxAnisotropy);
  const natureProps = createNaturePropTextures(maxAnisotropy);
  const extra = createExtraBiomeAndPropTextures(maxAnisotropy);
  const dungeonArch = createDungeonArchitecturalTextures(maxAnisotropy);

  const skyboxes: Record<SkyboxTheme, THREE.CanvasTexture> = createAllDrearyKfSkyboxes(maxAnisotropy);

  const contactShadow = createContactShadowTexture();
  const mistPuff = createMistPuffTexture();

  return {
    forestFloorColor: forest.floorColor,
    forestWallColor: forest.wallColor,
    forestPillar: forest.pillar,
    marbleColor: marble.floorColor,
    marbleBump: marble.floorBump,
    marbleRoughness: marble.floorRoughness,
    flagstoneColor,
    flagstoneBump,
    wallColor: marble.wallColor,
    wallBump: marble.wallBump,
    ceilingColor: marble.ceilingColor,
    pillarMarble: marble.pillar,
    meatFloorColor: meat.floorColor,
    meatWallColor: meat.wallColor,
    meatPillar: meat.pillar,
    mireFloorColor: mire.floorColor,
    mireFloorRoughness: mire.floorRoughness,
    mireWallColor: mire.wallColor,
    mirePillar: mire.pillar,
    boneFloorColor: bone.floorColor,
    boneWallColor: bone.wallColor,
    bonePillar: bone.pillar,
    rustFloorColor: rust.floorColor,
    rustFloorBump: rust.floorBump,
    rustWallColor: rust.wallColor,
    rustPillar: rust.pillar,
    tavernFloorColor: tavern.floorColor,
    tavernWallColor: tavern.wallColor,
    tavernCeilingColor: tavern.ceilingColor,
    tavernHearthColor: tavern.hearthColor,
    townPlasterWall: townBldg.plasterWall,
    townStoneWall: townBldg.stoneWall,
    townBrickWall: townBldg.brickWall,
    townRoofShingle: townBldg.roofShingle,
    townTimberTrim: townBldg.timberTrim,
    townDoorWood: townBldg.doorWood,
    townWindowPane: townBldg.windowPane,
    stairTreadColor: stairTread,
    platformTopColor: platformTop,
    treeBarkColor: treeTex.bark,
    treeFoliageColor: treeTex.foliage,
    snowTreeFoliage: natureProps.snowTreeFoliage,
    deadTreeBark: natureProps.deadTreeBark,
    roughRock: natureProps.roughRock,
    roughBush: natureProps.roughBush,
    cavesFloorColor: extra.cavesFloor,
    cavesWallColor: extra.cavesWall,
    cavesPillar: extra.cavesPillar,
    volcanoFloorColor: extra.volcanoFloor,
    volcanoWallColor: extra.volcanoWall,
    volcanoPillar: extra.volcanoPillar,
    lavaFloorColor: extra.lavaFloor,
    iceFloorColor: extra.iceFloor,
    iceWallColor: extra.iceWall,
    icePillar: extra.icePillar,
    swampFloorColor: extra.swampFloor,
    swampWallColor: extra.swampWall,
    swampPillar: extra.swampPillar,
    boardwalkFloorColor: extra.boardwalkFloor,
    redNightFloorColor: extra.redNightFloor,
    redNightWallColor: extra.redNightWall,
    redNightPillar: extra.redNightPillar,
    saltFlatsFloorColor: extra.saltFlatsFloor,
    saltFlatsWallColor: extra.saltFlatsWall,
    saltFlatsPillar: extra.saltFlatsPillar,
    fungalFloorColor: extra.fungalFloor,
    fungalWallColor: extra.fungalWall,
    fungalPillar: extra.fungalPillar,
    obsidianFloorColor: extra.obsidianFloor,
    obsidianWallColor: extra.obsidianWall,
    obsidianPillar: extra.obsidianPillar,
    sunkenRuinsFloorColor: extra.sunkenRuinsFloor,
    sunkenRuinsWallColor: extra.sunkenRuinsWall,
    sunkenRuinsPillar: extra.sunkenRuinsPillar,
    amberDunesFloorColor: extra.amberDunesFloor,
    amberDunesWallColor: extra.amberDunesWall,
    amberDunesPillar: extra.amberDunesPillar,
    basaltColumnsFloorColor: extra.basaltColumnsFloor,
    basaltColumnsWallColor: extra.basaltColumnsWall,
    basaltColumnsPillar: extra.basaltColumnsPillar,
    petrifiedGroveFloorColor: extra.petrifiedGroveFloor,
    petrifiedGroveWallColor: extra.petrifiedGroveWall,
    petrifiedGrovePillar: extra.petrifiedGrovePillar,
    crimsonSanctuaryFloorColor: extra.crimsonSanctuaryFloor,
    crimsonSanctuaryWallColor: extra.crimsonSanctuaryWall,
    crimsonSanctuaryPillar: extra.crimsonSanctuaryPillar,
    crystalCavernsFloorColor: extra.crystalCavernsFloor,
    crystalCavernsWallColor: extra.crystalCavernsWall,
    crystalCavernsPillar: extra.crystalCavernsPillar,
    abyssFloorColor: extra.abyssFloor,
    abyssWallColor: extra.abyssWall,
    abyssPillar: extra.abyssPillar,
    roughIron: extra.roughIron,
    roughCloth: extra.roughCloth,
    roughPlank: extra.roughPlank,
    roughWater: extra.roughWater,
    vaultGoldTrim: extra.vaultGoldTrim,
    roughCrateWood: extra.roughCrateWood,
    mossyCobbleStone: extra.mossyCobbleStone,
    roughBottle: townBldg.roughBottle,
    castleFloorColor: dungeonArch.castleFloorColor,
    castleWallColor: dungeonArch.castleWallColor,
    cryptFloorColor: dungeonArch.cryptFloorColor,
    cryptWallColor: dungeonArch.cryptWallColor,
    dungeonVaultCeiling: dungeonArch.dungeonVaultCeiling,
    dungeonCavernCeiling: dungeonArch.dungeonCavernCeiling,
    dungeonFleshCeiling: dungeonArch.dungeonFleshCeiling,
    dungeonBannerCloth: dungeonArch.dungeonBannerCloth,
    dungeonCarvedFrieze: dungeonArch.dungeonCarvedFrieze,
    dungeonRuneMosaic: dungeonArch.dungeonRuneMosaic,
    skyboxes,
    contactShadow,
    mistPuff,
    dispose: () => {
      forest.floorColor.dispose();
      forest.wallColor.dispose();
      forest.pillar.dispose();
      marble.floorColor.dispose();
      marble.floorBump.dispose();
      marble.floorRoughness.dispose();
      flagstoneColor.dispose();
      flagstoneBump.dispose();
      marble.wallColor.dispose();
      marble.wallBump.dispose();
      marble.ceilingColor.dispose();
      marble.pillar.dispose();
      meat.floorColor.dispose();
      meat.wallColor.dispose();
      meat.pillar.dispose();
      mire.floorColor.dispose();
      mire.floorRoughness.dispose();
      mire.wallColor.dispose();
      mire.pillar.dispose();
      bone.floorColor.dispose();
      bone.wallColor.dispose();
      bone.pillar.dispose();
      rust.floorColor.dispose();
      rust.floorBump.dispose();
      rust.wallColor.dispose();
      rust.pillar.dispose();
      tavern.floorColor.dispose();
      tavern.wallColor.dispose();
      tavern.ceilingColor.dispose();
      tavern.hearthColor.dispose();
      townBldg.plasterWall.dispose();
      townBldg.stoneWall.dispose();
      townBldg.brickWall.dispose();
      townBldg.roofShingle.dispose();
      townBldg.timberTrim.dispose();
      townBldg.doorWood.dispose();
      townBldg.windowPane.dispose();
      stairTread.dispose();
      platformTop.dispose();
      treeTex.bark.dispose();
      treeTex.foliage.dispose();
      natureProps.snowTreeFoliage.dispose();
      natureProps.deadTreeBark.dispose();
      natureProps.roughRock.dispose();
      natureProps.roughBush.dispose();
      extra.cavesFloor.dispose();
      extra.cavesWall.dispose();
      extra.cavesPillar.dispose();
      extra.volcanoFloor.dispose();
      extra.volcanoWall.dispose();
      extra.volcanoPillar.dispose();
      extra.lavaFloor.dispose();
      extra.iceFloor.dispose();
      extra.iceWall.dispose();
      extra.icePillar.dispose();
      extra.swampFloor.dispose();
      extra.swampWall.dispose();
      extra.swampPillar.dispose();
      extra.boardwalkFloor.dispose();
      extra.redNightFloor.dispose();
      extra.redNightWall.dispose();
      extra.redNightPillar.dispose();
      extra.saltFlatsFloor.dispose();
      extra.saltFlatsWall.dispose();
      extra.saltFlatsPillar.dispose();
      extra.fungalFloor.dispose();
      extra.fungalWall.dispose();
      extra.fungalPillar.dispose();
      extra.obsidianFloor.dispose();
      extra.obsidianWall.dispose();
      extra.obsidianPillar.dispose();
      extra.sunkenRuinsFloor.dispose();
      extra.sunkenRuinsWall.dispose();
      extra.sunkenRuinsPillar.dispose();
      extra.amberDunesFloor.dispose();
      extra.amberDunesWall.dispose();
      extra.amberDunesPillar.dispose();
      extra.basaltColumnsFloor.dispose();
      extra.basaltColumnsWall.dispose();
      extra.basaltColumnsPillar.dispose();
      extra.petrifiedGroveFloor.dispose();
      extra.petrifiedGroveWall.dispose();
      extra.petrifiedGrovePillar.dispose();
      extra.crimsonSanctuaryFloor.dispose();
      extra.crimsonSanctuaryWall.dispose();
      extra.crimsonSanctuaryPillar.dispose();
      extra.crystalCavernsFloor.dispose();
      extra.crystalCavernsWall.dispose();
      extra.crystalCavernsPillar.dispose();
      extra.abyssFloor.dispose();
      extra.abyssWall.dispose();
      extra.abyssPillar.dispose();
      extra.roughIron.dispose();
      extra.roughCloth.dispose();
      extra.roughPlank.dispose();
      extra.roughWater.dispose();
      extra.vaultGoldTrim.dispose();
      extra.roughCrateWood.dispose();
      extra.mossyCobbleStone.dispose();
      townBldg.roughBottle.dispose();
      dungeonArch.castleFloorColor.dispose();
      dungeonArch.castleWallColor.dispose();
      dungeonArch.cryptFloorColor.dispose();
      dungeonArch.cryptWallColor.dispose();
      dungeonArch.dungeonVaultCeiling.dispose();
      dungeonArch.dungeonCavernCeiling.dispose();
      dungeonArch.dungeonFleshCeiling.dispose();
      dungeonArch.dungeonBannerCloth.dispose();
      dungeonArch.dungeonCarvedFrieze.dispose();
      dungeonArch.dungeonRuneMosaic.dispose();
      Object.values(skyboxes).forEach((t) => t.dispose());
      contactShadow.dispose();
      mistPuff.dispose();
    },
  };
}
