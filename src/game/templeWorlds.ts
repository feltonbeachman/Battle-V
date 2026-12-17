import * as THREE from 'three';
import { createRoughSurfaceMaterial } from './roughTextures';
import type { GodId, TavernLayout } from './types';

export type ActiveGodId = Exclude<GodId, 'none'>;

export type TempleArchitectureStyle =
  | 'cathedral'
  | 'classicalSanctum'
  | 'megalithGrove'
  | 'arcaneObservatory'
  | 'ossuaryCrypt';

/**
 * Assigns each deity a distinct temple architectural tradition so temples
 * feel like authentic shrines of their domain rather than uniform churches.
 */
export function getTempleArchitectureStyle(godId: ActiveGodId): TempleArchitectureStyle {
  if (godId === 'elyvilon' || godId === 'shiningOne' || godId === 'zin') {
    return 'cathedral';
  }
  if (godId === 'okawaru' || godId === 'gozag' || godId === 'wuJian' || godId === 'cheibriados') {
    return 'classicalSanctum';
  }
  if (
    godId === 'trog' ||
    godId === 'qazlal' ||
    godId === 'fedhas' ||
    godId === 'jiyva' ||
    godId === 'xom' ||
    godId === 'ru'
  ) {
    return 'megalithGrove';
  }
  if (godId === 'vehumet' || godId === 'sifMuna' || godId === 'ashenzari') {
    return 'arcaneObservatory';
  }
  return 'ossuaryCrypt';
}

export interface TempleWorldPalette {
  godId: ActiveGodId;
  bgHex: number;
  fogHex: number;
  fogDensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  keyLightHex: number;
  keyLightIntensity: number;
  primaryLightHex: number;
  accentLightHex: number;
  counterLightHex: number;
  primaryCss: string;
  secondaryCss: string;
  glowCss: string;
  darkCss: string;
  trimHex: number;
  counterHex: number;
  runnerHex: number;
  runnerTrimHex: number;
  stoneHex: number;
  accentHex: number;
}

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function quantizeRetro(ctx: CanvasRenderingContext2D, w: number, h: number, step = 14): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const b = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * (step * 1.25);
      d[idx] = Math.max(0, Math.min(255, Math.round((d[idx] + b) / step) * step));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round((d[idx + 1] + b) / step) * step));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round((d[idx + 2] + b) / step) * step));
    }
  }
  ctx.putImageData(img, 0, 0);
}

function finalizeCanvasTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

interface GodCathedralSpec {
  stoneHex: number;
  accentHex: number;
  runnerHex: number;
  flameHex: number;
  stoneCss: string;
  mortarCss: string;
  trimCss: string;
  fogHex: number;
}

const CATHEDRAL_SPECS: Record<string, GodCathedralSpec> = {
  okawaru: {
    stoneHex: 0x5c5b58,
    accentHex: 0x7c5a40,
    runnerHex: 0x5a2520,
    flameHex: 0xd98a42,
    stoneCss: '#565552',
    mortarCss: '#232220',
    trimCss: '#7d6346',
    fogHex: 0x1a1714,
  },
  trog: {
    stoneHex: 0x4b4542,
    accentHex: 0x7a3424,
    runnerHex: 0x5e1e18,
    flameHex: 0xd95f2e,
    stoneCss: '#48413e',
    mortarCss: '#1b1615',
    trimCss: '#7a3c28',
    fogHex: 0x1b1210,
  },
  wuJian: {
    stoneHex: 0x5d5b54,
    accentHex: 0x7a6946,
    runnerHex: 0x5e2824,
    flameHex: 0xdeb25c,
    stoneCss: '#5a5851',
    mortarCss: '#24221d',
    trimCss: '#87724a',
    fogHex: 0x1b1914,
  },
  vehumet: {
    stoneHex: 0x4f5562,
    accentHex: 0x5c6e8a,
    runnerHex: 0x26344d,
    flameHex: 0x8eb8d9,
    stoneCss: '#4b515e',
    mortarCss: '#1b1e26',
    trimCss: '#647691',
    fogHex: 0x13161e,
  },
  sifMuna: {
    stoneHex: 0x555663,
    accentHex: 0x6b6a82,
    runnerHex: 0x2d2e4c,
    flameHex: 0xa4b0d9,
    stoneCss: '#52525e',
    mortarCss: '#1e1e26',
    trimCss: '#72718a',
    fogHex: 0x15151e,
  },
  makhleb: {
    stoneHex: 0x464042,
    accentHex: 0x6e353c,
    runnerHex: 0x4f1c24,
    flameHex: 0xd4604a,
    stoneCss: '#423c3e',
    mortarCss: '#171315',
    trimCss: '#703a40',
    fogHex: 0x191214,
  },
  kikubaaqudgha: {
    stoneHex: 0x4d4e47,
    accentHex: 0x696c5a,
    runnerHex: 0x33382c,
    flameHex: 0xa8b578,
    stoneCss: '#4a4b44',
    mortarCss: '#1a1b17',
    trimCss: '#6c6e5c',
    fogHex: 0x151712,
  },
  hepliaklqana: {
    stoneHex: 0x606266,
    accentHex: 0x737d8a,
    runnerHex: 0x344152,
    flameHex: 0xbac7d4,
    stoneCss: '#5c5e63',
    mortarCss: '#232529',
    trimCss: '#7d8794',
    fogHex: 0x17191d,
  },
  dithmenos: {
    stoneHex: 0x404248,
    accentHex: 0x525663,
    runnerHex: 0x232430,
    flameHex: 0x8f96ab,
    stoneCss: '#3c3e44',
    mortarCss: '#15161a',
    trimCss: '#575b69',
    fogHex: 0x111216,
  },
  qazlal: {
    stoneHex: 0x535a5e,
    accentHex: 0x637882,
    runnerHex: 0x2a404a,
    flameHex: 0x9ec4d1,
    stoneCss: '#4f565a',
    mortarCss: '#1d2124',
    trimCss: '#687d87',
    fogHex: 0x14181b,
  },
  gozag: {
    stoneHex: 0x5e584d,
    accentHex: 0x8c7648,
    runnerHex: 0x5c4620,
    flameHex: 0xdfb868,
    stoneCss: '#595348',
    mortarCss: '#23201b',
    trimCss: '#917a4b',
    fogHex: 0x1c1812,
  },
  shiningOne: {
    stoneHex: 0x6e6a60,
    accentHex: 0x968152,
    runnerHex: 0x6e5324,
    flameHex: 0xebd08a,
    stoneCss: '#69655b',
    mortarCss: '#2b2823',
    trimCss: '#9c8656',
    fogHex: 0x1f1c16,
  },
  zin: {
    stoneHex: 0x66686c,
    accentHex: 0x80858c,
    runnerHex: 0x3b4048,
    flameHex: 0xd0d6de,
    stoneCss: '#616368',
    mortarCss: '#26282b',
    trimCss: '#838890',
    fogHex: 0x191a1e,
  },
  ru: {
    stoneHex: 0x575552,
    accentHex: 0x6e6a64,
    runnerHex: 0x3a3836,
    flameHex: 0xc2b8a8,
    stoneCss: '#52504d',
    mortarCss: '#201f1d',
    trimCss: '#706c66',
    fogHex: 0x171614,
  },
  ashenzari: {
    stoneHex: 0x4c515c,
    accentHex: 0x5f6b82,
    runnerHex: 0x263147,
    flameHex: 0x96accf,
    stoneCss: '#484d57',
    mortarCss: '#1a1c21',
    trimCss: '#647187',
    fogHex: 0x13151b,
  },
  xom: {
    stoneHex: 0x585057,
    accentHex: 0x735c6e,
    runnerHex: 0x472d40,
    flameHex: 0xc49eb8,
    stoneCss: '#544c53',
    mortarCss: '#1f1c1f',
    trimCss: '#786073',
    fogHex: 0x181418,
  },
  jiyva: {
    stoneHex: 0x4d544c,
    accentHex: 0x5d6e58,
    runnerHex: 0x2c3e2b,
    flameHex: 0x9ab58a,
    stoneCss: '#495048',
    mortarCss: '#1b1f1a',
    trimCss: '#61735c',
    fogHex: 0x141814,
  },
  cheibriados: {
    stoneHex: 0x595d60,
    accentHex: 0x6d7d82,
    runnerHex: 0x2c424a,
    flameHex: 0xb2c9cf,
    stoneCss: '#54585c',
    mortarCss: '#202224',
    trimCss: '#728287',
    fogHex: 0x16191b,
  },
  uskayaw: {
    stoneHex: 0x574b4c,
    accentHex: 0x7a5458,
    runnerHex: 0x54242b,
    flameHex: 0xd4968c,
    stoneCss: '#524748',
    mortarCss: '#1f1a1b',
    trimCss: '#7d575b',
    fogHex: 0x191314,
  },
  fedhas: {
    stoneHex: 0x52574c,
    accentHex: 0x657354,
    runnerHex: 0x324026,
    flameHex: 0xb5c48c,
    stoneCss: '#4d5248',
    mortarCss: '#1d201a',
    trimCss: '#6a7859',
    fogHex: 0x151812,
  },
  lugonu: {
    stoneHex: 0x46434f,
    accentHex: 0x605773,
    runnerHex: 0x312645,
    flameHex: 0xa698c7,
    stoneCss: '#423f4a',
    mortarCss: '#17151c',
    trimCss: '#645b78',
    fogHex: 0x131118,
  },
  elyvilon: {
    stoneHex: 0x64655e,
    accentHex: 0x78826e,
    runnerHex: 0x364d3e,
    flameHex: 0xd9cfa8,
    stoneCss: '#5f6059',
    mortarCss: '#252622',
    trimCss: '#7d8773',
    fogHex: 0x181916,
  },
};

export function getTempleWorldPalette(godId: ActiveGodId): TempleWorldPalette {
  const s = CATHEDRAL_SPECS[godId] ?? CATHEDRAL_SPECS.elyvilon;
  const flameCss = '#' + s.flameHex.toString(16).padStart(6, '0');
  const accentCss = '#' + s.accentHex.toString(16).padStart(6, '0');
  return {
    godId,
    bgHex: s.fogHex,
    fogHex: s.fogHex,
    fogDensity: 0.024,
    hemiSkyHex: 0xbcb6aa,
    hemiGroundHex: 0x262320,
    hemiIntensity: 0.96,
    keyLightHex: 0xd9cbb4,
    keyLightIntensity: 0.84,
    primaryLightHex: s.flameHex,
    accentLightHex: s.accentHex,
    counterLightHex: 0xe6cda0,
    primaryCss: s.stoneCss,
    secondaryCss: accentCss,
    glowCss: flameCss,
    darkCss: s.mortarCss,
    trimHex: s.accentHex,
    counterHex: s.stoneHex,
    runnerHex: s.runnerHex,
    runnerTrimHex: s.accentHex,
    stoneHex: s.stoneHex,
    accentHex: s.accentHex,
  };
}

/**
 * Generates weathered King's Field III PS1 cathedral stone masonry, worn flagstone floors,
 * and coffered stone/timber ceilings — solemn medieval stonework instead of psychedelic art.
 */
export function createSurrealTempleTextures(godId: ActiveGodId): {
  floorTex: THREE.CanvasTexture;
  wallTex: THREE.CanvasTexture;
  ceilTex: THREE.CanvasTexture;
} {
  const spec = CATHEDRAL_SPECS[godId] ?? CATHEDRAL_SPECS.elyvilon;
  const seed = Array.from(godId).reduce((a, c) => a * 131 + c.charCodeAt(0), 1996);
  const rng = makeRng(seed);
  const s = 128;

  // 1. WORN CATHEDRAL FLAGSTONE FLOOR
  const fCanvas = document.createElement('canvas');
  fCanvas.width = s;
  fCanvas.height = s;
  const fctx = fCanvas.getContext('2d')!;
  fctx.fillStyle = spec.mortarCss;
  fctx.fillRect(0, 0, s, s);

  const baseStone = new THREE.Color(spec.stoneHex);
  const rows = 4;
  const rowH = s / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = s / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 0.84 + rng() * 0.24;
      const col = baseStone.clone().multiplyScalar(shade);
      fctx.fillStyle = '#' + col.getHexString();
      const bx = Math.floor(c * colW + offset) + 2;
      const by = Math.floor(r * rowH) + 2;
      fctx.fillRect(bx, by, Math.ceil(colW) - 3, Math.ceil(rowH) - 3);
      // Chiseled top highlight & bottom shadow bevel
      fctx.fillStyle = 'rgba(255,250,240,0.08)';
      fctx.fillRect(bx, by, Math.ceil(colW) - 3, 2);
      fctx.fillStyle = 'rgba(0,0,0,0.18)';
      fctx.fillRect(bx, by + Math.ceil(rowH) - 5, Math.ceil(colW) - 3, 2);
    }
  }
  // Subtle damp stone speckles
  for (let i = 0; i < 220; i++) {
    fctx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,245,230,0.06)';
    fctx.fillRect(Math.floor(rng() * s), Math.floor(rng() * s), 2, 2);
  }
  quantizeRetro(fctx, s, s, 14);

  // 2. WEATHERED ASHLAR CATHEDRAL STONE WALLS
  const wCanvas = document.createElement('canvas');
  wCanvas.width = s;
  wCanvas.height = s;
  const wctx = wCanvas.getContext('2d')!;
  wctx.fillStyle = spec.mortarCss;
  wctx.fillRect(0, 0, s, s);

  const wRows = 8;
  const wRowH = s / wRows;
  for (let r = 0; r < wRows; r++) {
    const wCols = 4;
    const wColW = s / wCols;
    const offset = (r % 2) * (wColW * 0.5);
    // Slight damp darkening near base & soot near top
    const verticalTone = r === 0 || r === wRows - 1 ? 0.78 : 0.96;
    for (let c = -1; c <= wCols; c++) {
      const shade = verticalTone * (0.82 + rng() * 0.26);
      const col = baseStone.clone().multiplyScalar(shade);
      wctx.fillStyle = '#' + col.getHexString();
      const bx = Math.floor(c * wColW + offset) + 1;
      const by = Math.floor(r * wRowH) + 1;
      wctx.fillRect(bx, by, Math.ceil(wColW) - 2, Math.ceil(wRowH) - 2);
      wctx.fillStyle = 'rgba(255,250,235,0.07)';
      wctx.fillRect(bx, by, Math.ceil(wColW) - 2, 1);
      wctx.fillStyle = 'rgba(0,0,0,0.22)';
      wctx.fillRect(bx, by + Math.ceil(wRowH) - 3, Math.ceil(wColW) - 2, 1);
    }
  }
  // Carved horizontal stone dado frieze band
  wctx.fillStyle = spec.trimCss;
  wctx.fillRect(0, Math.floor(s * 0.72), s, 5);
  wctx.fillStyle = 'rgba(0,0,0,0.35)';
  wctx.fillRect(0, Math.floor(s * 0.72) + 5, s, 2);
  for (let i = 0; i < 240; i++) {
    wctx.fillStyle = rng() < 0.55 ? 'rgba(0,0,0,0.18)' : 'rgba(255,250,235,0.05)';
    wctx.fillRect(Math.floor(rng() * s), Math.floor(rng() * s), 2, 2);
  }
  quantizeRetro(wctx, s, s, 14);

  // 3. DARK COFFERED CATHEDRAL VAULT CEILING
  const cCanvas = document.createElement('canvas');
  cCanvas.width = s;
  cCanvas.height = s;
  const cctx = cCanvas.getContext('2d')!;
  const darkVault = baseStone.clone().multiplyScalar(0.5);
  cctx.fillStyle = '#' + darkVault.getHexString();
  cctx.fillRect(0, 0, s, s);
  // Coffered stone ribs
  cctx.strokeStyle = spec.mortarCss;
  cctx.lineWidth = 6;
  cctx.strokeRect(4, 4, s - 8, s - 8);
  cctx.beginPath();
  cctx.moveTo(s * 0.5, 0);
  cctx.lineTo(s * 0.5, s);
  cctx.moveTo(0, s * 0.5);
  cctx.lineTo(s, s * 0.5);
  cctx.stroke();
  cctx.strokeStyle = 'rgba(255,245,220,0.08)';
  cctx.lineWidth = 2;
  cctx.strokeRect(10, 10, s * 0.5 - 16, s * 0.5 - 16);
  cctx.strokeRect(s * 0.5 + 6, 10, s * 0.5 - 16, s * 0.5 - 16);
  cctx.strokeRect(10, s * 0.5 + 6, s * 0.5 - 16, s * 0.5 - 16);
  cctx.strokeRect(s * 0.5 + 6, s * 0.5 + 6, s * 0.5 - 16, s * 0.5 - 16);
  quantizeRetro(cctx, s, s, 14);

  return {
    floorTex: finalizeCanvasTex(fCanvas, 5, 5),
    wallTex: finalizeCanvasTex(wCanvas, 6, 2),
    ceilTex: finalizeCanvasTex(cCanvas, 4, 4),
  };
}

/**
 * Builds a solemn, austere King's Field III low-poly 3D stone & bronze religious effigy/sculpture
 * for any deity — used both in Town Temples (behind the High Priest) and atop Dungeon Altars!
 * Completely replaces the old 2D billboard god sprites.
 */
export function buildPsxGodShrineSculpture(
  godId: ActiveGodId,
  stoneMat: THREE.Material,
  bronzeMat: THREE.Material,
  darkIronMat: THREE.Material,
  emberMat: THREE.Material,
  scale = 1,
): { group: THREE.Group; disposables: THREE.BufferGeometry[]; slowSpinner?: THREE.Object3D } {
  const root = new THREE.Group();
  const disposables: THREE.BufferGeometry[] = [];
  let slowSpinner: THREE.Object3D | undefined;

  const reg = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    parent: THREE.Object3D = root,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };

  // Shared multi-tiered weathered gothic stone pedestal with corner ribs
  add(reg(new THREE.BoxGeometry(1.24, 0.22, 0.96)), stoneMat, 0, 0.11, 0);
  add(reg(new THREE.BoxGeometry(1.04, 0.16, 0.8)), darkIronMat, 0, 0.3, 0);
  add(reg(new THREE.BoxGeometry(0.92, 0.12, 0.7)), bronzeMat, 0, 0.44, 0);
  for (const sx of [-0.52, 0.52]) {
    add(reg(new THREE.BoxGeometry(0.12, 0.38, 0.88)), stoneMat, sx, 0.24, 0);
  }

  // Helper to build a sculpted draped statue body (greaves/robe, torso, shoulders, arms)
  const addDrapedTorso = (robeH: number, shoulderW: number) => {
    // Tapered carved stone lower drapery with vertical fluted folds
    add(reg(new THREE.CylinderGeometry(0.32, 0.46, robeH, 8)), stoneMat, 0, 0.5 + robeH * 0.5, 0);
    for (const fx of [-0.26, -0.09, 0.09, 0.26]) {
      add(reg(new THREE.CylinderGeometry(0.065, 0.085, robeH * 0.96, 5)), stoneMat, fx, 0.5 + robeH * 0.48, 0.24);
    }
    // Sash / waist girdle
    add(reg(new THREE.CylinderGeometry(0.35, 0.35, 0.14, 8)), bronzeMat, 0, 0.5 + robeH * 0.88, 0);
    // Sculpted chest cuirass / mantle
    add(reg(new THREE.CylinderGeometry(shoulderW * 0.44, 0.31, 0.56, 7)), stoneMat, 0, 0.5 + robeH + 0.22, 0);
    // Broad sculpted shoulder pauldrons / cloak mantle
    add(reg(new THREE.SphereGeometry(0.2, 7, 5)), stoneMat, -shoulderW * 0.44, 0.5 + robeH + 0.42, 0);
    add(reg(new THREE.SphereGeometry(0.2, 7, 5)), stoneMat, shoulderW * 0.44, 0.5 + robeH + 0.42, 0);
  };

  if (godId === 'okawaru') {
    // OKAWARU: Armored Stone War-Champion Statue gripping a towering bronze-hilted greatsword & crested helm
    addDrapedTorso(0.96, 0.94);
    // Sculpted armor breastplate chevron & layered pauldrons
    add(reg(new THREE.BoxGeometry(0.56, 0.48, 0.34)), bronzeMat, 0, 1.72, 0.08);
    add(reg(new THREE.BoxGeometry(0.26, 0.24, 0.32)), bronzeMat, -0.46, 1.9, 0, 0, 0, 0.28);
    add(reg(new THREE.BoxGeometry(0.26, 0.24, 0.32)), bronzeMat, 0.46, 1.9, 0, 0, 0, -0.28);
    // Armored gauntleted arms folded forward to clasp greatsword hilt
    add(reg(new THREE.CylinderGeometry(0.11, 0.095, 0.54, 6)), stoneMat, -0.36, 1.62, 0.14, 0.65, 0, -0.45);
    add(reg(new THREE.CylinderGeometry(0.11, 0.095, 0.54, 6)), stoneMat, 0.36, 1.62, 0.14, 0.65, 0, 0.45);
    // Greathelm head with T-visor & swept iron crest plume
    add(reg(new THREE.CylinderGeometry(0.19, 0.21, 0.34, 8)), stoneMat, 0, 2.24, 0.02);
    add(reg(new THREE.SphereGeometry(0.2, 8, 6)), stoneMat, 0, 2.4, 0.02);
    add(reg(new THREE.BoxGeometry(0.24, 0.045, 0.08)), darkIronMat, 0, 2.26, 0.19);
    add(reg(new THREE.BoxGeometry(0.045, 0.18, 0.08)), darkIronMat, 0, 2.19, 0.19);
    add(reg(new THREE.BoxGeometry(0.07, 0.28, 0.44)), bronzeMat, 0, 2.62, -0.02);
    // Tall greatsword planted point-down before the statue
    add(reg(new THREE.BoxGeometry(0.12, 1.38, 0.06)), darkIronMat, 0, 1.04, 0.36);
    add(reg(new THREE.BoxGeometry(0.56, 0.09, 0.1)), bronzeMat, 0, 1.66, 0.36);
    add(reg(new THREE.CylinderGeometry(0.045, 0.045, 0.26, 6)), bronzeMat, 0, 1.82, 0.36);
    add(reg(new THREE.OctahedronGeometry(0.08, 0)), bronzeMat, 0, 1.98, 0.36);
    // Shield resting against left flank
    add(reg(new THREE.BoxGeometry(0.46, 0.68, 0.08)), bronzeMat, -0.44, 0.94, 0.24, 0, 0.4, 0);
  } else if (godId === 'trog') {
    // TROG: Horned Slag-Iron Berserker Colossus hoisting a double-bladed battleaxe above a roaring brazier
    addDrapedTorso(0.88, 1.06);
    // Muscular jagged iron shoulder spikes & horned bull-skull helm
    add(reg(new THREE.ConeGeometry(0.12, 0.36, 5)), darkIronMat, -0.52, 1.98, 0, 0, 0, 0.65);
    add(reg(new THREE.ConeGeometry(0.12, 0.36, 5)), darkIronMat, 0.52, 1.98, 0, 0, 0, -0.65);
    add(reg(new THREE.BoxGeometry(0.36, 0.36, 0.34)), stoneMat, 0, 2.18, 0.04);
    // Sweeping curved bull horns
    add(reg(new THREE.ConeGeometry(0.09, 0.54, 6)), bronzeMat, -0.34, 2.44, 0.04, 0.15, 0, 0.72);
    add(reg(new THREE.ConeGeometry(0.09, 0.54, 6)), bronzeMat, 0.34, 2.44, 0.04, 0.15, 0, -0.72);
    // Glowing forge eyes
    add(reg(new THREE.BoxGeometry(0.07, 0.04, 0.04)), emberMat, -0.09, 2.22, 0.21);
    add(reg(new THREE.BoxGeometry(0.07, 0.04, 0.04)), emberMat, 0.09, 2.22, 0.21);
    // Raised arms gripping a colossal double-headed battleaxe overhead
    add(reg(new THREE.CylinderGeometry(0.12, 0.1, 0.62, 6)), stoneMat, -0.48, 2.02, 0.12, -0.4, 0, 0.32);
    add(reg(new THREE.CylinderGeometry(0.12, 0.1, 0.62, 6)), stoneMat, 0.48, 2.02, 0.12, -0.4, 0, -0.32);
    add(reg(new THREE.CylinderGeometry(0.045, 0.05, 1.56, 6)), darkIronMat, 0, 2.38, 0.22, 0, 0, Math.PI * 0.5);
    add(reg(new THREE.BoxGeometry(0.32, 0.52, 0.08)), darkIronMat, 0.64, 2.38, 0.22, 0, 0, 0.18);
    add(reg(new THREE.BoxGeometry(0.32, 0.52, 0.08)), darkIronMat, -0.64, 2.38, 0.22, 0, 0, -0.18);
    // Smoldering hearth brazier bowl mounted before his chest
    add(reg(new THREE.CylinderGeometry(0.34, 0.2, 0.24, 7)), darkIronMat, 0, 1.38, 0.34);
    add(reg(new THREE.DodecahedronGeometry(0.19, 0)), emberMat, 0, 1.56, 0.34);
  } else if (godId === 'vehumet' || godId === 'sifMuna' || godId === 'ashenzari' || godId === 'cheibriados') {
    // ARCANE / LORE / FATE / TIME: Sculpted Hooded Stone Sage cradling a rotating bronze armillary sphere
    addDrapedTorso(1.06, 0.86);
    // Outstretched sleeved arms cradling the floating astrolabe
    add(reg(new THREE.CylinderGeometry(0.12, 0.09, 0.58, 6)), stoneMat, -0.36, 1.72, 0.22, 1.05, 0, -0.35);
    add(reg(new THREE.CylinderGeometry(0.12, 0.09, 0.58, 6)), stoneMat, 0.36, 1.72, 0.22, 1.05, 0, 0.35);
    // Deep-hooded faceless stone cowl & veiled face recess
    add(reg(new THREE.CylinderGeometry(0.18, 0.24, 0.36, 7)), stoneMat, 0, 2.26, 0);
    add(reg(new THREE.ConeGeometry(0.24, 0.34, 6)), stoneMat, 0, 2.58, -0.02);
    add(reg(new THREE.BoxGeometry(0.18, 0.22, 0.08)), darkIronMat, 0, 2.24, 0.16);
    // Sculpted rotating bronze armillary astrolabe floating above the sage's hands
    const armillary = new THREE.Group();
    armillary.position.set(0, 1.98, 0.46);
    add(reg(new THREE.TorusGeometry(0.38, 0.036, 6, 16)), bronzeMat, 0, 0, 0, 0.4, 0, 0, armillary);
    add(reg(new THREE.TorusGeometry(0.29, 0.03, 6, 14)), darkIronMat, 0, 0, 0, -0.65, 0.5, 0.2, armillary);
    add(reg(new THREE.TorusGeometry(0.21, 0.024, 5, 12)), bronzeMat, 0, 0, 0, 0.9, -0.4, 0.5, armillary);
    add(reg(new THREE.OctahedronGeometry(0.12, 0)), emberMat, 0, 0, 0, 0, 0, 0, armillary);
    root.add(armillary);
    slowSpinner = armillary;
    // Tall stone rune-etched stelae flanking the sage
    for (const sx of [-0.56, 0.56]) {
      add(reg(new THREE.BoxGeometry(0.14, 1.9, 0.16)), darkIronMat, sx, 1.45, -0.22);
      add(reg(new THREE.ConeGeometry(0.11, 0.22, 4)), bronzeMat, sx, 2.5, -0.22, 0, Math.PI * 0.25, 0);
    }
  } else if (godId === 'hepliaklqana' || godId === 'shiningOne' || godId === 'zin' || godId === 'elyvilon') {
    // CATHEDRAL SAINTS & RADIANCE: Winged Stone Seraph / Monastic Knight Statue with halo & clasped relic
    addDrapedTorso(1.08, 0.9);
    // Sculpted layered stone angel wings arching behind shoulders
    for (const sx of [-1, 1]) {
      add(reg(new THREE.BoxGeometry(0.56, 0.92, 0.1)), stoneMat, sx * 0.58, 1.96, -0.24, 0.08, -sx * 0.26, -sx * 0.28);
      add(reg(new THREE.BoxGeometry(0.42, 0.72, 0.09)), stoneMat, sx * 0.84, 1.62, -0.28, 0.1, -sx * 0.34, -sx * 0.42);
      add(reg(new THREE.BoxGeometry(0.1, 0.96, 0.12)), bronzeMat, sx * 0.42, 2.02, -0.2, 0.08, -sx * 0.24, -sx * 0.22);
    }
    // Folded stone arms holding an upright relic sword (or chalice for Elyvilon)
    add(reg(new THREE.CylinderGeometry(0.105, 0.09, 0.52, 6)), stoneMat, -0.34, 1.68, 0.16, 0.7, 0, -0.45);
    add(reg(new THREE.CylinderGeometry(0.105, 0.09, 0.52, 6)), stoneMat, 0.34, 1.68, 0.16, 0.7, 0, 0.45);
    // Serene sculpted cowl & hood
    add(reg(new THREE.SphereGeometry(0.21, 8, 6)), stoneMat, 0, 2.34, 0.02);
    add(reg(new THREE.ConeGeometry(0.24, 0.26, 6)), stoneMat, 0, 2.56, 0);
    if (godId === 'elyvilon') {
      // Sculpted bronze healing chalice with gentle ember light
      add(reg(new THREE.CylinderGeometry(0.22, 0.09, 0.3, 8)), bronzeMat, 0, 1.72, 0.34);
      add(reg(new THREE.CylinderGeometry(0.06, 0.16, 0.24, 8)), bronzeMat, 0, 1.48, 0.34);
      add(reg(new THREE.OctahedronGeometry(0.11, 0)), emberMat, 0, 1.92, 0.34);
    } else {
      // Downward stone-and-bronze cathedral greatsword
      add(reg(new THREE.BoxGeometry(0.095, 1.36, 0.065)), bronzeMat, 0, 1.24, 0.32);
      add(reg(new THREE.BoxGeometry(0.46, 0.085, 0.1)), bronzeMat, 0, 1.72, 0.32);
    }
    // Ornate sunburst gothic halo arch behind head
    add(reg(new THREE.TorusGeometry(0.48, 0.055, 6, 16)), bronzeMat, 0, 2.36, -0.14);
    for (let r = 0; r < 7; r++) {
      const a = -Math.PI * 0.42 + (r / 6) * Math.PI * 0.84;
      add(
        reg(new THREE.ConeGeometry(0.04, 0.26, 4)),
        bronzeMat,
        Math.sin(a) * 0.58,
        2.36 + Math.cos(a) * 0.58,
        -0.14,
        0,
        0,
        -a,
      );
    }
  } else if (godId === 'makhleb' || godId === 'kikubaaqudgha' || godId === 'lugonu' || godId === 'dithmenos') {
    // DARK CATHEDRAL / OSSUARY / ABYSS: Horned Obsidian Demon / Ossuary Skull Idol & Hanging Censer
    // Cracked twin monolith backdrop framing the idol
    add(reg(new THREE.BoxGeometry(0.26, 2.3, 0.3)), darkIronMat, -0.56, 1.62, -0.22, 0, 0, 0.09);
    add(reg(new THREE.BoxGeometry(0.26, 2.3, 0.3)), darkIronMat, 0.56, 1.62, -0.22, 0, 0, -0.09);
    add(reg(new THREE.BoxGeometry(1.32, 0.22, 0.34)), darkIronMat, 0, 2.74, -0.22);
    // Seated skeletal/ribbed stone torso
    add(reg(new THREE.CylinderGeometry(0.24, 0.38, 0.92, 7)), stoneMat, 0, 0.96, 0);
    for (let rib = 0; rib < 3; rib++) {
      add(reg(new THREE.TorusGeometry(0.26 - rib * 0.02, 0.036, 5, 10, Math.PI)), stoneMat, 0, 1.54 - rib * 0.14, 0.06, 0.25, 0, 0);
    }
    // Monumental carved horned skull/demon visage
    add(reg(new THREE.SphereGeometry(0.27, 8, 6)), stoneMat, 0, 1.98, 0.04);
    add(reg(new THREE.BoxGeometry(0.26, 0.2, 0.22)), stoneMat, 0, 1.78, 0.12);
    // Deep recessed eye sockets with burning embers
    add(reg(new THREE.BoxGeometry(0.08, 0.065, 0.06)), emberMat, -0.095, 1.98, 0.26);
    add(reg(new THREE.BoxGeometry(0.08, 0.065, 0.06)), emberMat, 0.095, 1.98, 0.26);
    // Swept jagged demon horns
    add(reg(new THREE.ConeGeometry(0.085, 0.56, 5)), bronzeMat, -0.28, 2.34, 0.02, -0.15, 0, 0.45);
    add(reg(new THREE.ConeGeometry(0.085, 0.56, 5)), bronzeMat, 0.28, 2.34, 0.02, -0.15, 0, -0.45);
    // Hanging iron censer suspended before the idol
    add(reg(new THREE.CylinderGeometry(0.022, 0.022, 0.58, 5)), darkIronMat, 0, 2.4, 0.34);
    add(reg(new THREE.OctahedronGeometry(0.18, 0)), bronzeMat, 0, 1.32, 0.34);
    add(reg(new THREE.OctahedronGeometry(0.09, 0)), emberMat, 0, 1.32, 0.46);
  } else if (godId === 'gozag') {
    // GOZAG: Crowned Merchant-King Bust Statue atop a Coin Pillar holding Balanced Bronze Scales
    addDrapedTorso(0.95, 0.92);
    // Sculpted bust head with jagged golden merchant crown
    add(reg(new THREE.CylinderGeometry(0.19, 0.2, 0.34, 8)), stoneMat, 0, 2.18, 0.02);
    add(reg(new THREE.CylinderGeometry(0.23, 0.21, 0.16, 8)), bronzeMat, 0, 2.42, 0.02);
    for (let sp = 0; sp < 6; sp++) {
      const a = (sp / 6) * Math.PI * 2;
      add(reg(new THREE.ConeGeometry(0.045, 0.16, 4)), bronzeMat, Math.cos(a) * 0.2, 2.56, 0.02 + Math.sin(a) * 0.2);
    }
    // Wide outstretched bronze balance beam & hanging weighing pans
    add(reg(new THREE.BoxGeometry(1.36, 0.085, 0.09)), bronzeMat, 0, 1.88, 0.32);
    for (const sx of [-0.58, 0.58]) {
      add(reg(new THREE.CylinderGeometry(0.018, 0.018, 0.58, 5)), darkIronMat, sx, 1.56, 0.32);
      add(reg(new THREE.CylinderGeometry(0.24, 0.14, 0.12, 8)), bronzeMat, sx, 1.24, 0.32);
      add(reg(new THREE.DodecahedronGeometry(0.09, 0)), emberMat, sx, 1.34, 0.32);
    }
  } else {
    // NATURE / STORM / MARTIAL / REVELRY (Wu Jian, Qazlal, Ru, Xom, Jiyva, Uskayaw, Fedhas):
    // Sculpted Cloaked Reliquary Statue with Raised Arms & Floating Elemental Crown
    addDrapedTorso(1.02, 0.88);
    // Raised ritual arms framing a sculpted crest above the statue's head
    add(reg(new THREE.CylinderGeometry(0.1, 0.09, 0.62, 6)), stoneMat, -0.44, 1.98, 0.08, 0.2, 0, 0.38);
    add(reg(new THREE.CylinderGeometry(0.1, 0.09, 0.62, 6)), stoneMat, 0.44, 1.98, 0.08, 0.2, 0, -0.38);
    // Carved stone head with ritual mask/brow crest
    add(reg(new THREE.SphereGeometry(0.21, 8, 6)), stoneMat, 0, 2.26, 0.02);
    add(reg(new THREE.TorusGeometry(0.23, 0.04, 5, 10)), bronzeMat, 0, 2.34, 0.02, Math.PI * 0.5, 0, 0);
    // Orbiting elemental bronze ring & glowing hearth-stone crest
    const crown = new THREE.Group();
    crown.position.set(0, 2.74, 0.04);
    add(reg(new THREE.TorusGeometry(0.36, 0.04, 6, 14)), bronzeMat, 0, 0, 0, 0.35, 0, 0, crown);
    add(reg(new THREE.OctahedronGeometry(0.16, 0)), emberMat, 0, 0, 0, 0, 0, 0, crown);
    root.add(crown);
    slowSpinner = crown;
  }

  root.scale.setScalar(scale);
  return { group: root, disposables, slowSpinner };
}

/**
 * Builds an austere, solemn King's Field III PS1 medieval stone cathedral interior:
 * fluted gothic columns, vaulted overhead ribs, tall wrought-iron candelabras,
 * carved oak sanctuary pews along the flanks, and a monumental 3D carved rough-textured stone
 * god effigy behind the High Priest (NO wacky pocket dimensions, NO 2D god sprites!).
 */
export function buildGodTemplePocketWorld(
  godId: ActiveGodId,
  tavern: TavernLayout,
  group: THREE.Group,
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  _ownedTextures: THREE.Texture[],
): { update: (timeSec: number) => void } {
  const pal = getTempleWorldPalette(godId);
  const hw = tavern.halfW;
  const hd = tavern.halfD;
  const h = tavern.ceilingY;

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // All temple statue & cathedral materials use procedural rough diffuse + bump relief!
  const carvedStoneMat = regMat(
    createRoughSurfaceMaterial('roughStone', {
      color: new THREE.Color(pal.stoneHex).lerp(new THREE.Color(0x949086), 0.32).getHex(),
      repeat: [2, 2],
      bumpScale: 0.095,
    }),
  );
  const darkStoneMat = regMat(
    createRoughSurfaceMaterial('cobbleHearth', {
      color: new THREE.Color(pal.stoneHex).multiplyScalar(0.65).getHex(),
      repeat: [2, 2],
      bumpScale: 0.1,
    }),
  );
  const agedBronzeMat = regMat(
    createRoughSurfaceMaterial('agedBronze', {
      color: new THREE.Color(pal.accentHex).lerp(new THREE.Color(0xa68d5d), 0.38).getHex(),
      repeat: [1, 1],
      bumpScale: 0.07,
    }),
  );
  const wroughtIronMat = regMat(
    createRoughSurfaceMaterial('hammeredIron', {
      color: 0x3b4046,
      repeat: [1, 2],
      bumpScale: 0.07,
    }),
  );
  const oakPewMat = regMat(
    createRoughSurfaceMaterial('roughWood', {
      color: 0x57412e,
      repeat: [2, 1],
      bumpScale: 0.075,
    }),
  );
  const candleWaxMat = regMat(
    createRoughSurfaceMaterial('weatheredBone', {
      color: 0xd8cdb2,
      repeat: [1, 1],
      bumpScale: 0.045,
    }),
  );
  const flameMat = regMat(
    createRoughSurfaceMaterial('glowingEmber', {
      color: pal.primaryLightHex,
      emissive: pal.primaryLightHex,
      emissiveIntensity: 0.9,
      bumpScale: 0.04,
    }),
  );
  const bannerMat = regMat(
    createRoughSurfaceMaterial('roughCloth', {
      color: pal.runnerHex,
      repeat: [1, 2],
      bumpScale: 0.07,
    }),
  );

  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.frustumCulled = false;
    group.add(m);
    return m;
  };

  const candleFlames: { mesh: THREE.Mesh; baseScale: number; phase: number }[] = [];
  const slowSpinners: THREE.Object3D[] = [];

  // =========================================================================
  // 1. MONUMENTAL 3D STONE & BRONZE GOD EFFIGY AT THE NORTH APSE (NO 2D SPRITE!)
  // =========================================================================
  const archStyle = getTempleArchitectureStyle(godId);
  const apseZ = -hd + 1.35;

  // Style-matched sanctuary dais under the god statue
  if (archStyle === 'classicalSanctum' || archStyle === 'arcaneObservatory') {
    // Circular stepped marble/stone rotunda dais
    addMesh(regGeo(new THREE.CylinderGeometry(2.35, 2.55, 0.24, 12)), darkStoneMat, 0, 0.12, apseZ);
    addMesh(regGeo(new THREE.CylinderGeometry(1.75, 1.92, 0.32, 12)), carvedStoneMat, 0, 0.4, apseZ);
    addMesh(regGeo(new THREE.CylinderGeometry(1.25, 1.35, 0.22, 10)), agedBronzeMat, 0, 0.67, apseZ);
  } else if (archStyle === 'megalithGrove') {
    // Rough-hewn jagged standing rock cairn & trilithon dolmen arch behind the idol!
    addMesh(regGeo(new THREE.CylinderGeometry(2.4, 2.7, 0.32, 7)), darkStoneMat, 0, 0.16, apseZ);
    addMesh(regGeo(new THREE.CylinderGeometry(1.65, 1.95, 0.44, 6)), carvedStoneMat, 0, 0.54, apseZ);
    // Leaning rough megalith trilithon frame behind statue
    addMesh(regGeo(new THREE.BoxGeometry(0.76, 4.9, 0.72)), darkStoneMat, -2.15, 2.45, -hd + 0.55, 0.04, 0.12, -0.08);
    addMesh(regGeo(new THREE.BoxGeometry(0.76, 4.9, 0.72)), darkStoneMat, 2.15, 2.45, -hd + 0.55, -0.04, -0.1, 0.08);
    addMesh(regGeo(new THREE.BoxGeometry(5.2, 0.68, 0.88)), carvedStoneMat, 0, 5.05, -hd + 0.55, 0.03, 0, -0.02);
  } else if (archStyle === 'ossuaryCrypt') {
    // Stepped obsidian/crypt altar tomb slab with flanking iron obelisks
    addMesh(regGeo(new THREE.BoxGeometry(4.6, 0.26, 2.3)), darkStoneMat, 0, 0.13, apseZ);
    addMesh(regGeo(new THREE.BoxGeometry(3.1, 0.34, 1.6)), carvedStoneMat, 0, 0.43, apseZ);
    addMesh(regGeo(new THREE.BoxGeometry(2.0, 0.22, 1.2)), wroughtIronMat, 0, 0.69, apseZ);
    for (const sx of [-2.2, 2.2]) {
      addMesh(regGeo(new THREE.CylinderGeometry(0.18, 0.34, 4.6, 5)), darkStoneMat, sx, 2.3, -hd + 0.5);
      addMesh(regGeo(new THREE.ConeGeometry(0.24, 0.6, 5)), wroughtIronMat, sx, 4.9, -hd + 0.5);
    }
  } else {
    // Cathedral apse plinth & framed reredos tapestry
    addMesh(regGeo(new THREE.BoxGeometry(4.4, 0.24, 2.2)), darkStoneMat, 0, 0.12, apseZ);
    addMesh(regGeo(new THREE.BoxGeometry(3.2, 0.32, 1.65)), carvedStoneMat, 0, 0.4, apseZ);
    addMesh(regGeo(new THREE.BoxGeometry(2.1, 0.22, 1.25)), darkStoneMat, 0, 0.67, apseZ);
    addMesh(regGeo(new THREE.BoxGeometry(0.46, 4.9, 0.42)), carvedStoneMat, -2.05, 2.65, -hd + 0.35);
    addMesh(regGeo(new THREE.BoxGeometry(0.46, 4.9, 0.42)), carvedStoneMat, 2.05, 2.65, -hd + 0.35);
    addMesh(regGeo(new THREE.BoxGeometry(4.56, 0.42, 0.48)), carvedStoneMat, 0, 5.1, -hd + 0.35);
    addMesh(regGeo(new THREE.BoxGeometry(3.55, 4.4, 0.08)), bannerMat, 0, 2.7, -hd + 0.18);
  }

  // Bespoke 3D carved stone & bronze god statue standing prominently above the plinth
  const sculpture = buildPsxGodShrineSculpture(
    godId,
    carvedStoneMat,
    agedBronzeMat,
    wroughtIronMat,
    flameMat,
    1.35,
  );
  sculpture.group.position.set(0, 0.78, apseZ + 0.04);
  group.add(sculpture.group);
  for (const g of sculpture.disposables) geos.push(g);
  if (sculpture.slowSpinner) slowSpinners.push(sculpture.slowSpinner);

  const colZList = [-hd + 3.2, -1.6, 2.4, hd - 2.6];
  const colX = hw - 1.55;

  // =========================================================================
  // 2. DISTINCT ARCHITECTURAL INTERIOR PER TEMPLE TRADITION (NOT ALL CHURCHES!)
  // =========================================================================
  if (archStyle === 'classicalSanctum') {
    // CLASSICAL COLONNADED SANCTUM: Fluted Doric pillars, continuous stone architrave frieze,
    // tripod bronze fire braziers, and flanking marble display plinths / weapon-or-treasure racks!
    const doricGeo = regGeo(new THREE.CylinderGeometry(0.34, 0.42, h - 0.9, 10));
    const baseRingGeo = regGeo(new THREE.CylinderGeometry(0.56, 0.62, 0.32, 10));
    const abacusGeo = regGeo(new THREE.BoxGeometry(1.06, 0.28, 1.06));
    for (const cz of colZList) {
      for (const sx of [-1, 1]) {
        const px = sx * colX;
        addMesh(baseRingGeo, darkStoneMat, px, 0.16, cz);
        addMesh(doricGeo, carvedStoneMat, px, h * 0.5, cz);
        addMesh(abacusGeo, carvedStoneMat, px, h - 0.38, cz);
      }
    }
    // Longitudinal classical entablature beams running along East & West colonnades
    const friezeGeo = regGeo(new THREE.BoxGeometry(0.86, 0.56, hd * 1.85));
    for (const sx of [-1, 1]) {
      addMesh(friezeGeo, carvedStoneMat, sx * colX, h - 0.14, 0);
      addMesh(regGeo(new THREE.BoxGeometry(0.94, 0.14, hd * 1.85)), agedBronzeMat, sx * colX, h - 0.44, 0);
    }
    // Overhead coffered ceiling ring
    addMesh(regGeo(new THREE.TorusGeometry(2.6, 0.24, 6, 16)), agedBronzeMat, 0, h - 0.16, 0.4, Math.PI / 2, 0, 0);

    // Bronze Tripod Fire Braziers flanking the wide hall
    const bowlGeo = regGeo(new THREE.CylinderGeometry(0.44, 0.2, 0.34, 8));
    const legGeo = regGeo(new THREE.CylinderGeometry(0.045, 0.055, 1.25, 5));
    const emberGeo = regGeo(new THREE.DodecahedronGeometry(0.28, 0));
    const brazierSpots: [number, number][] = [
      [-2.85, apseZ + 0.7],
      [2.85, apseZ + 0.7],
      [-colX + 0.95, 0.4],
      [colX - 0.95, 0.4],
      [-colX + 0.95, 3.8],
      [colX - 0.95, 3.8],
    ];
    brazierSpots.forEach(([bx, bz], idx) => {
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        addMesh(legGeo, agedBronzeMat, bx + Math.cos(a) * 0.22, 0.62, bz + Math.sin(a) * 0.22, Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18);
      }
      addMesh(bowlGeo, wroughtIronMat, bx, 1.22, bz);
      const fl = addMesh(emberGeo, flameMat, bx, 1.48, bz);
      candleFlames.push({ mesh: fl, baseScale: 1.0, phase: idx * 1.4 });
    });

    // Flanking stone trophy/offering pedestals along outer walls (NO pews!)
    for (const pz of [-0.6, 2.2]) {
      for (const sx of [-1, 1]) {
        const px = sx * (hw - 0.85);
        addMesh(regGeo(new THREE.BoxGeometry(0.95, 1.1, 1.2)), darkStoneMat, px, 0.55, pz);
        addMesh(regGeo(new THREE.CylinderGeometry(0.28, 0.22, 0.45, 8)), agedBronzeMat, px, 1.32, pz);
      }
    }
  } else if (archStyle === 'megalithGrove') {
    // PRIMAL MEGALITHIC SHRINE: Leaning standing basalt dolmen stones, jagged boulders,
    // roaring low stone fire pits & bone/iron totems (ZERO church pews or gothic arches!)
    const standingGeo = regGeo(new THREE.CylinderGeometry(0.38, 0.58, h - 0.5, 5));
    const lintelGeo = regGeo(new THREE.BoxGeometry(1.15, 0.62, 4.4));
    for (let i = 0; i < colZList.length; i++) {
      const cz = colZList[i];
      for (const sx of [-1, 1]) {
        const px = sx * (colX + 0.1);
        const tilt = ((i % 2 === 0 ? 1 : -1) * 0.08) * sx;
        addMesh(standingGeo, i % 2 === 0 ? darkStoneMat : carvedStoneMat, px, (h - 0.5) * 0.5, cz, 0.04, i * 0.7, tilt);
      }
    }
    // Heavy rough stone trilithon lintels connecting pairs of megaliths along flanks
    for (const sx of [-1, 1]) {
      addMesh(lintelGeo, carvedStoneMat, sx * (colX + 0.05), h - 0.45, -hd + 5.2, 0, 0, sx * 0.04);
      addMesh(lintelGeo, darkStoneMat, sx * (colX + 0.05), h - 0.45, 3.2, 0, 0, -sx * 0.03);
    }

    // Perimeter jagged boulders & primal fire-pit braziers
    const boulderGeo = regGeo(new THREE.DodecahedronGeometry(0.68, 0));
    const pitRingGeo = regGeo(new THREE.TorusGeometry(0.56, 0.16, 5, 8));
    const bigFlameGeo = regGeo(new THREE.ConeGeometry(0.36, 0.78, 5));
    const pitSpots: [number, number][] = [
      [-2.9, apseZ + 0.9],
      [2.9, apseZ + 0.9],
      [-colX + 1.05, 0.4],
      [colX - 1.05, 0.4],
      [-colX + 1.05, 3.6],
      [colX - 1.05, 3.6],
    ];
    pitSpots.forEach(([fx, fz], idx) => {
      addMesh(pitRingGeo, darkStoneMat, fx, 0.16, fz, Math.PI / 2, 0, idx * 0.5);
      const fl = addMesh(bigFlameGeo, flameMat, fx, 0.52, fz);
      candleFlames.push({ mesh: fl, baseScale: 1.0, phase: idx * 1.1 });
    });
    for (const bz of [-3.0, 1.8, 4.6]) {
      for (const sx of [-1, 1]) {
        addMesh(boulderGeo, darkStoneMat, sx * (hw - 0.75), 0.42, bz, bz * 0.3, sx * 0.8, 0.2);
      }
    }
  } else if (archStyle === 'arcaneObservatory') {
    // ARCANE OBSERVATORY & ORRERY ROTUNDA: Concentric inlaid brass astrolabe floor rings,
    // tall arched grimoire bookshelves, levitating crystal pillars, and overhead rotating brass orrery!
    addMesh(regGeo(new THREE.TorusGeometry(3.4, 0.07, 5, 24)), agedBronzeMat, 0, 0.04, 0.8, Math.PI / 2, 0, 0);
    addMesh(regGeo(new THREE.TorusGeometry(2.1, 0.055, 5, 20)), agedBronzeMat, 0, 0.04, 0.8, Math.PI / 2, 0, 0);

    // Overhead rotating celestial brass orrery suspended from the ceiling
    const ceilingOrrery = new THREE.Group();
    ceilingOrrery.position.set(0, h - 1.25, 0.8);
    const orrRing1 = new THREE.Mesh(regGeo(new THREE.TorusGeometry(2.1, 0.06, 6, 20)), agedBronzeMat);
    orrRing1.rotation.set(0.45, 0.2, 0);
    const orrRing2 = new THREE.Mesh(regGeo(new THREE.TorusGeometry(1.5, 0.05, 6, 18)), wroughtIronMat);
    orrRing2.rotation.set(-0.6, 0.5, 0.3);
    const orrCore = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.32, 0)), flameMat);
    ceilingOrrery.add(orrRing1, orrRing2, orrCore);
    group.add(ceilingOrrery);
    slowSpinners.push(ceilingOrrery);

    // Tall crystalline-topped observatory pillars & flanking oak grimoire bookcases
    const obsColGeo = regGeo(new THREE.CylinderGeometry(0.24, 0.32, h - 1.2, 6));
    const crystalCapGeo = regGeo(new THREE.OctahedronGeometry(0.28, 0));
    colZList.forEach((cz, idx) => {
      for (const sx of [-1, 1]) {
        const px = sx * colX;
        addMesh(regGeo(new THREE.BoxGeometry(0.84, 0.36, 0.84)), darkStoneMat, px, 0.18, cz);
        addMesh(obsColGeo, carvedStoneMat, px, (h - 0.8) * 0.5, cz);
        const cr = addMesh(crystalCapGeo, flameMat, px, h - 0.72, cz);
        candleFlames.push({ mesh: cr, baseScale: 1.0, phase: idx * 1.6 + sx });
      }
    });
    // Tall scroll-library shelves tucked cleanly along outer walls (wide open center aisle)
    const shelfCaseGeo = regGeo(new THREE.BoxGeometry(0.65, 3.8, 2.2));
    const scrollRowGeo = regGeo(new THREE.BoxGeometry(0.72, 0.26, 1.9));
    for (const sz of [-2.4, 1.4, 4.4]) {
      if (Math.abs(sz) > hd - 1.5) continue;
      for (const sx of [-1, 1]) {
        const px = sx * (hw - 0.52);
        addMesh(shelfCaseGeo, oakPewMat, px, 1.9, sz);
        for (const sy of [1.0, 1.85, 2.7, 3.35]) {
          addMesh(scrollRowGeo, sy === 1.85 ? bannerMat : candleWaxMat, px - sx * 0.06, sy, sz);
        }
      }
    }
  } else if (archStyle === 'ossuaryCrypt') {
    // SUBTERRANEAN OSSUARY CRYPT & SHADOW VAULT: Heavy squat octagonal piers, flanking stone
    // sarcophagi, hanging wrought-iron chain cages, and burning blood/soul braziers!
    const pierGeo = regGeo(new THREE.CylinderGeometry(0.46, 0.54, h - 0.6, 6));
    const ribGeo = regGeo(new THREE.BoxGeometry(hw * 2 - 0.4, 0.44, 0.52));
    for (const cz of colZList) {
      for (const sx of [-1, 1]) {
        const px = sx * colX;
        addMesh(regGeo(new THREE.BoxGeometry(1.16, 0.44, 1.16)), darkStoneMat, px, 0.22, cz);
        addMesh(pierGeo, darkStoneMat, px, h * 0.5, cz);
        addMesh(regGeo(new THREE.BoxGeometry(1.14, 0.36, 1.14)), wroughtIronMat, px, h - 0.32, cz);
      }
      addMesh(ribGeo, darkStoneMat, 0, h - 0.22, cz);
    }

    // Flanking carved stone crypt sarcophagi along outer alcoves (NO church pews!)
    const tombBaseGeo = regGeo(new THREE.BoxGeometry(1.1, 0.72, 2.15));
    const tombLidGeo = regGeo(new THREE.BoxGeometry(1.22, 0.22, 2.28));
    for (const tz of [-0.2, 3.0]) {
      for (const sx of [-1, 1]) {
        const px = sx * (hw - 0.9);
        addMesh(tombBaseGeo, carvedStoneMat, px, 0.36, tz);
        addMesh(tombLidGeo, darkStoneMat, px, 0.82, tz);
        addMesh(regGeo(new THREE.OctahedronGeometry(0.16, 0)), candleWaxMat, px, 1.04, tz);
      }
    }

    // Hanging iron chain cages & glowing soul/blood braziers
    const chainGeo = regGeo(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 5));
    const cageGeo = regGeo(new THREE.CylinderGeometry(0.32, 0.26, 0.56, 6, 1, true));
    const soulFlameGeo = regGeo(new THREE.OctahedronGeometry(0.2, 0));
    const cageSpots: [number, number][] = [
      [-2.75, apseZ + 0.65],
      [2.75, apseZ + 0.65],
      [-colX + 1.0, 0.5],
      [colX - 1.0, 0.5],
      [-colX + 1.0, 3.6],
      [colX - 1.0, 3.6],
    ];
    cageSpots.forEach(([cx, cz], idx) => {
      addMesh(chainGeo, wroughtIronMat, cx, h - 1.15, cz);
      addMesh(cageGeo, wroughtIronMat, cx, h - 2.35, cz);
      const fl = addMesh(soulFlameGeo, flameMat, cx, h - 2.35, cz);
      candleFlames.push({ mesh: fl, baseScale: 1.0, phase: idx * 1.5 });
    });
  } else {
    // CATHEDRAL / ABBEY (Elyvilon, Shining One, Zin): Vaulted stone nave, candelabras & oak pews
    const colGeo = regGeo(new THREE.CylinderGeometry(0.32, 0.38, h - 0.85, 8));
    const plinthGeo = regGeo(new THREE.BoxGeometry(0.96, 0.48, 0.96));
    const capGeo = regGeo(new THREE.BoxGeometry(0.92, 0.36, 0.92));
    const ribGeo = regGeo(new THREE.BoxGeometry(hw * 2 - 0.5, 0.38, 0.44));
    const braceGeo = regGeo(new THREE.BoxGeometry(1.45, 0.28, 0.34));

    for (const cz of colZList) {
      for (const sx of [-1, 1]) {
        const px = sx * colX;
        addMesh(plinthGeo, darkStoneMat, px, 0.24, cz);
        addMesh(colGeo, carvedStoneMat, px, h * 0.5, cz);
        addMesh(capGeo, agedBronzeMat, px, h - 0.34, cz);
        addMesh(braceGeo, darkStoneMat, px - sx * 0.58, h - 0.78, cz, 0, 0, sx * 0.65);
      }
      addMesh(ribGeo, darkStoneMat, 0, h - 0.22, cz);
    }

    const sideBannerGeo = regGeo(new THREE.BoxGeometry(0.08, 3.2, 1.18));
    const bannerRodGeo = regGeo(new THREE.BoxGeometry(0.14, 0.1, 1.38));
    for (const bz of [-3.4, 0.4, 4.2]) {
      if (Math.abs(bz) > hd - 1.6) continue;
      for (const sx of [-1, 1]) {
        addMesh(sideBannerGeo, bannerMat, sx * (hw - 0.16), 3.45, bz);
        addMesh(bannerRodGeo, agedBronzeMat, sx * (hw - 0.18), 5.08, bz);
      }
    }

    const standBaseGeo = regGeo(new THREE.CylinderGeometry(0.28, 0.38, 0.14, 6));
    const standPoleGeo = regGeo(new THREE.CylinderGeometry(0.05, 0.07, 1.72, 6));
    const standBarGeo = regGeo(new THREE.BoxGeometry(0.68, 0.06, 0.08));
    const candleGeo = regGeo(new THREE.CylinderGeometry(0.045, 0.05, 0.28, 6));
    const flameGeo = regGeo(new THREE.OctahedronGeometry(0.065, 0));

    const candelabraSpots: [number, number][] = [
      [-2.75, apseZ + 0.55],
      [2.75, apseZ + 0.55],
      [-colX + 0.95, -1.6],
      [colX - 0.95, -1.6],
      [-colX + 0.95, 2.4],
      [colX - 0.95, 2.4],
    ];
    candelabraSpots.forEach(([cx, cz], idx) => {
      addMesh(standBaseGeo, wroughtIronMat, cx, 0.07, cz);
      addMesh(standPoleGeo, wroughtIronMat, cx, 0.94, cz);
      addMesh(standBarGeo, wroughtIronMat, cx, 1.78, cz);
      for (const ox of [-0.26, 0, 0.26]) {
        addMesh(candleGeo, candleWaxMat, cx + ox, 1.94, cz);
        const fl = addMesh(flameGeo, flameMat, cx + ox, 2.13, cz);
        candleFlames.push({ mesh: fl, baseScale: 1, phase: idx * 1.3 + ox * 4 });
      }
    });

    const pewSeatGeo = regGeo(new THREE.BoxGeometry(2.35, 0.1, 0.52));
    const pewBackGeo = regGeo(new THREE.BoxGeometry(2.35, 0.56, 0.1));
    const pewLegGeo = regGeo(new THREE.BoxGeometry(0.14, 0.5, 0.48));
    const pewX = hw - 3.05;
    for (const pz of [0.2, 2.0, 3.8]) {
      for (const sx of [-1, 1]) {
        const px = sx * pewX;
        addMesh(pewSeatGeo, oakPewMat, px, 0.5, pz);
        addMesh(pewBackGeo, oakPewMat, px, 0.8, pz + 0.22);
        addMesh(pewLegGeo, darkStoneMat, px - 1.02, 0.25, pz);
        addMesh(pewLegGeo, darkStoneMat, px + 1.02, 0.25, pz);
      }
    }
  }

  return {
    update: (timeSec: number) => {
      for (const s of slowSpinners) {
        s.rotation.y = timeSec * 0.28;
      }
      for (const cf of candleFlames) {
        const flick = 0.88 + Math.sin(timeSec * 7.5 + cf.phase) * 0.14 + Math.cos(timeSec * 13.1 + cf.phase) * 0.08;
        cf.mesh.scale.set(flick * 0.9, flick * 1.25, flick * 0.9);
      }
    },
  };
}
