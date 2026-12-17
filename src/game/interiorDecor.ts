import * as THREE from 'three';
import type { BuildingInteriorKind } from './types';

export type WallPaintingTheme =
  | 'knights'
  | 'crimsonEclipse'
  | 'galleonStorm'
  | 'ancestralPortrait'
  | 'moonlitKeep'
  | 'stillLifeChalice'
  | 'alchemicalChart'
  | 'autumnForest'
  | 'weepingSaint'
  | 'heraldicCrest'
  | 'volcanicPeaks'
  | 'harborLighthouse';

export const ALL_WALL_PAINTING_THEMES: WallPaintingTheme[] = [
  'knights',
  'crimsonEclipse',
  'galleonStorm',
  'ancestralPortrait',
  'moonlitKeep',
  'stillLifeChalice',
  'alchemicalChart',
  'autumnForest',
  'weepingSaint',
  'heraldicCrest',
  'volcanicPeaks',
  'harborLighthouse',
];

export type ShelfCurioKind =
  | 'apothecaryBottle'
  | 'roundAlchemicalFlask'
  | 'bookStack'
  | 'uprightBooks'
  | 'coiledScrolls'
  | 'brassHourglass'
  | 'goldChalice'
  | 'pewterTankard'
  | 'boneSkull'
  | 'clayAmphora'
  | 'brassAstrolabe'
  | 'candleCluster'
  | 'foldedLinen'
  | 'mortarPestle'
  | 'pottedHerb'
  | 'ironLantern'
  | 'crystalCluster'
  | 'spiceJar';

export const ALL_SHELF_CURIO_KINDS: ShelfCurioKind[] = [
  'apothecaryBottle',
  'roundAlchemicalFlask',
  'bookStack',
  'uprightBooks',
  'coiledScrolls',
  'brassHourglass',
  'goldChalice',
  'pewterTankard',
  'boneSkull',
  'clayAmphora',
  'brassAstrolabe',
  'candleCluster',
  'foldedLinen',
  'mortarPestle',
  'pottedHerb',
  'ironLantern',
  'crystalCluster',
  'spiceJar',
];

const ART_BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function artHash(x: number, y: number, seed: number): number {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

/**
 * Picks a deterministic, non-repeating list of wall painting themes suited to each interior kind.
 */
export function selectWallPaintingThemes(
  kind: BuildingInteriorKind,
  seed: number,
  count: number,
): WallPaintingTheme[] {
  const pools: Record<BuildingInteriorKind, WallPaintingTheme[]> = {
    tavern: ['galleonStorm', 'autumnForest', 'stillLifeChalice', 'harborLighthouse', 'knights', 'heraldicCrest', 'moonlitKeep'],
    armoury: ['knights', 'heraldicCrest', 'volcanicPeaks', 'crimsonEclipse', 'ancestralPortrait'],
    arcane: ['alchemicalChart', 'crimsonEclipse', 'moonlitKeep', 'weepingSaint', 'stillLifeChalice'],
    apothecary: ['autumnForest', 'stillLifeChalice', 'alchemicalChart', 'harborLighthouse', 'weepingSaint'],
    general: ['harborLighthouse', 'galleonStorm', 'autumnForest', 'stillLifeChalice', 'moonlitKeep'],
    pawn: ['stillLifeChalice', 'ancestralPortrait', 'galleonStorm', 'crimsonEclipse', 'heraldicCrest', 'alchemicalChart'],
    guildhall: ['heraldicCrest', 'knights', 'moonlitKeep', 'galleonStorm', 'volcanicPeaks', 'ancestralPortrait'],
    castle: ['ancestralPortrait', 'heraldicCrest', 'moonlitKeep', 'knights', 'crimsonEclipse', 'galleonStorm'],
    house: ['autumnForest', 'harborLighthouse', 'stillLifeChalice', 'ancestralPortrait', 'moonlitKeep', 'galleonStorm', 'weepingSaint', 'alchemicalChart'],
    temple: ['weepingSaint', 'crimsonEclipse', 'alchemicalChart'],
  };
  const pool = pools[kind] ?? ALL_WALL_PAINTING_THEMES;
  const out: WallPaintingTheme[] = [];
  const start = Math.abs(seed) % pool.length;
  for (let i = 0; i < count; i++) {
    out.push(pool[(start + i * 2 + (i >= pool.length ? 1 : 0)) % pool.length]);
  }
  return out;
}

/**
 * Procedural PS1 framed oil painting texture generator supporting 12 distinct artworks
 * with aged canvas texture and Bayer dithering.
 */
export function createWallPaintingTexture(
  theme: WallPaintingTheme,
  seed = 14,
): THREE.CanvasTexture {
  const w = 160;
  const h = 104;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  switch (theme) {
    case 'knights': {
      ctx.fillStyle = '#151e19';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1c2620';
      ctx.fillRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#2d343d';
      ctx.fillRect(22, 42, 26, 46);
      ctx.fillStyle = '#485260';
      ctx.fillRect(26, 22, 18, 20);
      ctx.fillRect(16, 42, 12, 18);
      ctx.fillRect(42, 44, 10, 14);
      ctx.fillStyle = '#111418';
      ctx.fillRect(30, 29, 10, 3);
      ctx.fillStyle = '#38414c';
      ctx.fillRect(112, 40, 28, 48);
      ctx.fillStyle = '#647080';
      ctx.fillRect(116, 18, 19, 22);
      ctx.fillRect(104, 42, 12, 18);
      ctx.fillRect(134, 42, 12, 18);
      ctx.fillStyle = '#111418';
      ctx.fillRect(120, 26, 10, 3);
      ctx.fillStyle = '#1d1e26';
      ctx.fillRect(54, 44, 24, 40);
      ctx.strokeStyle = '#8c7a4a';
      ctx.lineWidth = 2;
      ctx.strokeRect(55, 45, 22, 38);
      ctx.fillStyle = '#b49c58';
      ctx.beginPath();
      ctx.arc(66, 66, 7, 0.4, Math.PI * 1.85);
      ctx.fill();
      ctx.fillStyle = '#262d3d';
      ctx.fillRect(82, 44, 24, 40);
      ctx.strokeStyle = '#5c6678';
      ctx.strokeRect(83, 45, 22, 38);
      ctx.strokeStyle = '#98a6b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(42, 84);
      ctx.lineTo(100, 16);
      ctx.moveTo(120, 82);
      ctx.lineTo(66, 18);
      ctx.stroke();
      break;
    }
    case 'crimsonEclipse': {
      // Blood-orange sky bands fading into black obsidian sea & jagged spire
      const bands = ['#2a0b10', '#4a1216', '#741e1c', '#a13524', '#c95c2b'];
      for (let i = 0; i < bands.length; i++) {
        ctx.fillStyle = bands[i];
        ctx.fillRect(0, i * 14, w, 15);
      }
      // Dark eclipse sun with burning corona ring
      ctx.fillStyle = '#f2b85c';
      ctx.beginPath();
      ctx.arc(82, 34, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#12080a';
      ctx.beginPath();
      ctx.arc(82, 34, 15, 0, Math.PI * 2);
      ctx.fill();
      // Black water & reflected crimson column
      ctx.fillStyle = '#140c12';
      ctx.fillRect(0, 68, w, 36);
      ctx.fillStyle = '#a83c24';
      for (let y = 70; y < 100; y += 4) {
        const rw = 26 - (y - 70) * 0.4;
        ctx.fillRect(82 - rw * 0.5 + ((y % 8) - 4), y, rw, 2);
      }
      // Jagged ruined spire on left cliff
      ctx.fillStyle = '#0d090c';
      ctx.beginPath();
      ctx.moveTo(0, 104);
      ctx.lineTo(0, 56);
      ctx.lineTo(26, 48);
      ctx.lineTo(30, 18);
      ctx.lineTo(38, 12);
      ctx.lineTo(44, 24);
      ctx.lineTo(48, 58);
      ctx.lineTo(64, 72);
      ctx.lineTo(64, 104);
      ctx.fill();
      break;
    }
    case 'galleonStorm': {
      // Stormy slate-indigo sky & lightning fork
      ctx.fillStyle = '#182230';
      ctx.fillRect(0, 0, w, 64);
      ctx.fillStyle = '#253447';
      ctx.fillRect(0, 28, w, 36);
      ctx.strokeStyle = '#d8e4f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(126, 4);
      ctx.lineTo(118, 22);
      ctx.lineTo(125, 28);
      ctx.lineTo(114, 52);
      ctx.stroke();
      // Heaving teal-charcoal ocean waves
      ctx.fillStyle = '#10242c';
      ctx.fillRect(0, 60, w, 44);
      ctx.fillStyle = '#244652';
      for (let x = -10; x < w; x += 24) {
        ctx.beginPath();
        ctx.arc(x + 12, 74 + (x % 9), 16, Math.PI, 0);
        ctx.fill();
      }
      // Dark timber galleon hull & billowing cream sails
      ctx.fillStyle = '#2e1d14';
      ctx.beginPath();
      ctx.moveTo(38, 66);
      ctx.lineTo(106, 62);
      ctx.lineTo(96, 80);
      ctx.lineTo(48, 82);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#cbb998';
      ctx.fillRect(54, 30, 18, 26);
      ctx.fillRect(78, 20, 20, 34);
      ctx.fillStyle = '#a29274';
      ctx.fillRect(54, 44, 18, 12);
      ctx.fillRect(78, 38, 20, 16);
      ctx.fillStyle = '#442b1c';
      ctx.fillRect(62, 18, 3, 46);
      ctx.fillRect(86, 10, 3, 52);
      // Warm cabin lantern glow
      ctx.fillStyle = '#f2b84a';
      ctx.fillRect(44, 67, 5, 4);
      break;
    }
    case 'ancestralPortrait': {
      // Dark chiaroscuro umber background
      ctx.fillStyle = '#1b1410';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#2b1e16';
      ctx.beginPath();
      ctx.arc(80, 44, 42, 0, Math.PI * 2);
      ctx.fill();
      // Velvet burgundy cloak & shoulders
      ctx.fillStyle = '#5e1a20';
      ctx.beginPath();
      ctx.moveTo(28, 104);
      ctx.lineTo(46, 62);
      ctx.lineTo(114, 62);
      ctx.lineTo(132, 104);
      ctx.closePath();
      ctx.fill();
      // White ruffled collar & gold chain of office
      ctx.fillStyle = '#d4c8b0';
      ctx.fillRect(62, 56, 36, 10);
      ctx.strokeStyle = '#cfa242';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(80, 68, 22, 0.2, Math.PI - 0.2);
      ctx.stroke();
      // Pale Renaissance noble head (subtle eerie faceless portrait style)
      ctx.fillStyle = '#c8ae92';
      ctx.beginPath();
      ctx.ellipse(80, 40, 14, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      // Shadowed brow & velvet beret with gold brooch
      ctx.fillStyle = '#241814';
      ctx.fillRect(62, 18, 36, 12);
      ctx.fillStyle = '#4a161b';
      ctx.beginPath();
      ctx.ellipse(80, 20, 22, 9, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0b850';
      ctx.fillRect(92, 18, 6, 6);
      break;
    }
    case 'moonlitKeep': {
      // Deep Prussian night sky & giant pale moon
      ctx.fillStyle = '#101828';
      ctx.fillRect(0, 0, w, 104);
      ctx.fillStyle = '#1a2840';
      ctx.fillRect(0, 38, w, 34);
      ctx.fillStyle = '#e4e0c8';
      ctx.beginPath();
      ctx.arc(116, 26, 17, 0, Math.PI * 2);
      ctx.fill();
      // Distant foggy mountain ridge
      ctx.fillStyle = '#1e2c3c';
      ctx.beginPath();
      ctx.moveTo(0, 74);
      ctx.lineTo(36, 46);
      ctx.lineTo(74, 62);
      ctx.lineTo(120, 40);
      ctx.lineTo(160, 68);
      ctx.lineTo(160, 104);
      ctx.lineTo(0, 104);
      ctx.fill();
      // Crag & multi-spired gothic castle silhouette
      ctx.fillStyle = '#0d121a';
      ctx.fillRect(48, 42, 46, 40);
      ctx.fillRect(42, 28, 12, 54);
      ctx.fillRect(88, 30, 12, 52);
      ctx.fillRect(64, 18, 16, 64);
      ctx.beginPath();
      ctx.moveTo(40, 28);
      ctx.lineTo(48, 12);
      ctx.lineTo(56, 28);
      ctx.moveTo(62, 18);
      ctx.lineTo(72, 4);
      ctx.lineTo(82, 18);
      ctx.moveTo(86, 30);
      ctx.lineTo(94, 14);
      ctx.lineTo(102, 30);
      ctx.fill();
      // Tiny glowing amber keep windows
      ctx.fillStyle = '#f0b848';
      for (const [wx, wy] of [[70, 28], [70, 42], [58, 54], [80, 54], [46, 38], [92, 40]]) {
        ctx.fillRect(wx, wy, 4, 6);
      }
      // Misty foreground lake
      ctx.fillStyle = '#162434';
      ctx.fillRect(0, 82, w, 22);
      break;
    }
    case 'stillLifeChalice': {
      // Dutch Golden Age vanitas still life on dark walnut tabletop
      ctx.fillStyle = '#191311';
      ctx.fillRect(0, 0, w, 72);
      ctx.fillStyle = '#3b2618';
      ctx.fillRect(0, 70, w, 34);
      ctx.fillStyle = '#523622';
      ctx.fillRect(0, 70, w, 5);
      // Golden chalice on left
      ctx.fillStyle = '#c89b3c';
      ctx.fillRect(36, 74, 24, 5);
      ctx.fillRect(45, 56, 6, 18);
      ctx.beginPath();
      ctx.arc(48, 46, 13, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#f0cf74';
      ctx.fillRect(38, 42, 6, 10);
      // Ivory skull & crimson fruit cluster in center/right
      ctx.fillStyle = '#d4cbb4';
      ctx.beginPath();
      ctx.arc(88, 58, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(80, 66, 16, 10);
      ctx.fillStyle = '#1a1412';
      ctx.fillRect(81, 56, 5, 5);
      ctx.fillRect(90, 56, 5, 5);
      // Pomegranates / apples
      ctx.fillStyle = '#9e2624';
      ctx.beginPath();
      ctx.arc(116, 70, 9, 0, Math.PI * 2);
      ctx.arc(128, 74, 8, 0, Math.PI * 2);
      ctx.fill();
      // Lit taper candle
      ctx.fillStyle = '#dfd4be';
      ctx.fillRect(122, 32, 6, 32);
      ctx.fillStyle = '#ffcf54';
      ctx.beginPath();
      ctx.ellipse(125, 25, 4, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'alchemicalChart': {
      // Aged vellum celestial chart with nested geometric rings, sun, moon & glyphs
      ctx.fillStyle = '#b9a682';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#3b2b1d';
      ctx.lineWidth = 2;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      // Concentric celestial rings
      for (const r of [36, 26, 16]) {
        ctx.beginPath();
        ctx.arc(80, 52, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Inscribed hexagram
      ctx.strokeStyle = '#7c2a1e';
      ctx.beginPath();
      ctx.moveTo(80, 18);
      ctx.lineTo(110, 70);
      ctx.lineTo(50, 70);
      ctx.closePath();
      ctx.moveTo(80, 86);
      ctx.lineTo(110, 34);
      ctx.lineTo(50, 34);
      ctx.closePath();
      ctx.stroke();
      // Golden sun on left & silver crescent on right
      ctx.fillStyle = '#b88224';
      ctx.beginPath();
      ctx.arc(26, 28, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b4a5e';
      ctx.beginPath();
      ctx.arc(134, 28, 10, 0.5, Math.PI * 1.8);
      ctx.fill();
      // Ink runes in corners
      ctx.fillStyle = '#2c2016';
      ctx.fillRect(16, 76, 20, 3);
      ctx.fillRect(16, 82, 14, 3);
      ctx.fillRect(124, 76, 20, 3);
      ctx.fillRect(128, 82, 16, 3);
      break;
    }
    case 'autumnForest': {
      // Golden-ochre misty woodland with crimson trees & stone arch bridge
      ctx.fillStyle = '#6c7a78';
      ctx.fillRect(0, 0, w, 54);
      ctx.fillStyle = '#8b9484';
      ctx.fillRect(0, 34, w, 24);
      ctx.fillStyle = '#3c4a2c';
      ctx.fillRect(0, 54, w, 50);
      // Winding ochre dirt road
      ctx.fillStyle = '#8c7250';
      ctx.beginPath();
      ctx.moveTo(60, 104);
      ctx.lineTo(74, 56);
      ctx.lineTo(86, 56);
      ctx.lineTo(108, 104);
      ctx.fill();
      // Gnarled trunks & autumn foliage canopies
      const trees = [
        [24, 34, '#a64224'],
        [46, 38, '#c27a2c'],
        [114, 34, '#b85026'],
        [138, 30, '#963420'],
      ] as const;
      for (const [tx, ty, col] of trees) {
        ctx.fillStyle = '#382418';
        ctx.fillRect(tx - 4, ty + 14, 8, 42);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(tx, ty + 8, 18, 0, Math.PI * 2);
        ctx.fill();
      }
      // Ruined stone arch in clearing
      ctx.fillStyle = '#66645e';
      ctx.fillRect(68, 40, 24, 18);
      ctx.fillStyle = '#8b9484';
      ctx.fillRect(74, 46, 12, 12);
      break;
    }
    case 'weepingSaint': {
      // Gothic cathedral niche with shrouded alabaster figure & gilt halo
      ctx.fillStyle = '#1c1824';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#2d2638';
      ctx.beginPath();
      ctx.arc(80, 44, 44, Math.PI, 0);
      ctx.lineTo(124, 104);
      ctx.lineTo(36, 104);
      ctx.closePath();
      ctx.fill();
      // Radiant gilt halo
      ctx.strokeStyle = '#d4a644';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(80, 32, 18, 0, Math.PI * 2);
      ctx.stroke();
      // Shrouded pale saint silhouette
      ctx.fillStyle = '#b4b0a8';
      ctx.beginPath();
      ctx.moveTo(56, 104);
      ctx.lineTo(66, 36);
      ctx.lineTo(80, 20);
      ctx.lineTo(94, 36);
      ctx.lineTo(104, 104);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#18141e';
      ctx.beginPath();
      ctx.ellipse(80, 34, 7, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'heraldicCrest': {
      // Quartered crimson & Prussian blue royal coat of arms with golden crown
      ctx.fillStyle = '#261c18';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#7e1e20';
      ctx.fillRect(36, 16, 44, 36);
      ctx.fillRect(80, 52, 44, 36);
      ctx.fillStyle = '#20385e';
      ctx.fillRect(80, 16, 44, 36);
      ctx.fillRect(36, 52, 44, 36);
      ctx.strokeStyle = '#cfa242';
      ctx.lineWidth = 4;
      ctx.strokeRect(36, 16, 88, 72);
      ctx.fillStyle = '#e0b850';
      ctx.fillRect(77, 16, 6, 72);
      ctx.fillRect(36, 49, 88, 6);
      // Central diamond crest
      ctx.beginPath();
      ctx.moveTo(80, 34);
      ctx.lineTo(98, 52);
      ctx.lineTo(80, 70);
      ctx.lineTo(62, 52);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7e1e20';
      ctx.beginPath();
      ctx.arc(80, 52, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'volcanicPeaks': {
      // Ash-smoked horizon & glowing magma calderas
      ctx.fillStyle = '#24181a';
      ctx.fillRect(0, 0, w, 58);
      ctx.fillStyle = '#5c241c';
      ctx.fillRect(0, 32, w, 28);
      ctx.fillStyle = '#161114';
      ctx.beginPath();
      ctx.moveTo(0, 104);
      ctx.lineTo(0, 66);
      ctx.lineTo(38, 28);
      ctx.lineTo(62, 58);
      ctx.lineTo(98, 18);
      ctx.lineTo(132, 62);
      ctx.lineTo(160, 40);
      ctx.lineTo(160, 104);
      ctx.fill();
      // Glowing lava rivers snaking down the central peak
      ctx.strokeStyle = '#f06a24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(98, 22);
      ctx.lineTo(92, 46);
      ctx.lineTo(104, 68);
      ctx.lineTo(88, 98);
      ctx.stroke();
      ctx.strokeStyle = '#ffbe4a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }
    case 'harborLighthouse': {
      // Misty coastal dawn, stone lighthouse beacon & calm sea
      ctx.fillStyle = '#364a5c';
      ctx.fillRect(0, 0, w, 58);
      ctx.fillStyle = '#7e6c5c';
      ctx.fillRect(0, 40, w, 20);
      ctx.fillStyle = '#203848';
      ctx.fillRect(0, 60, w, 44);
      // Rocky headland
      ctx.fillStyle = '#2a2b2e';
      ctx.beginPath();
      ctx.moveTo(86, 104);
      ctx.lineTo(102, 62);
      ctx.lineTo(160, 56);
      ctx.lineTo(160, 104);
      ctx.fill();
      // Tall striped stone beacon tower
      ctx.fillStyle = '#cfc6b4';
      ctx.fillRect(114, 22, 14, 42);
      ctx.fillStyle = '#8c3028';
      ctx.fillRect(114, 34, 14, 8);
      ctx.fillRect(114, 50, 14, 8);
      // Warm amber lantern glow & sweeping beam
      ctx.fillStyle = 'rgba(255, 220, 120, 0.35)';
      ctx.beginPath();
      ctx.moveTo(118, 20);
      ctx.lineTo(16, 6);
      ctx.lineTo(16, 36);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe082';
      ctx.fillRect(117, 16, 8, 7);
      break;
    }
  }

  // Aged oil-painting Bayer dithering & subtle canvas weave
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const step = 255 / 14;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const bayer = (ART_BAYER[y & 3][x & 3] / 16 - 0.5) * step * 0.85;
      const grit = (artHash(x, y, seed) - 0.5) * 18;
      d[i] = Math.max(0, Math.min(255, Math.round((d[i] + grit + bayer) / step) * step));
      d[i + 1] = Math.max(0, Math.min(255, Math.round((d[i + 1] + grit + bayer) / step) * step));
      d[i + 2] = Math.max(0, Math.min(255, Math.round((d[i + 2] + grit + bayer) / step) * step));
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export interface FramedPaintingMaterials {
  oakDarkMat: THREE.Material;
  brassMat: THREE.Material;
}

/**
 * Mounts a 3D carved frame with recessed canvas oil painting flush against an interior wall.
 */
export function mountFramedWallPainting(
  parent: THREE.Group,
  theme: WallPaintingTheme,
  seed: number,
  w: number,
  h: number,
  pos: [number, number, number],
  rotY: number,
  mats: FramedPaintingMaterials,
  geos: THREE.BufferGeometry[],
  regMat: <T extends THREE.Material>(m: T) => T,
  ownedTextures: THREE.Texture[],
): THREE.Group {
  const frameGrp = new THREE.Group();
  frameGrp.position.set(pos[0], pos[1], pos[2]);
  frameGrp.rotation.y = rotY;

  const paintTex = createWallPaintingTexture(theme, seed);
  ownedTextures.push(paintTex);
  const paintMat = regMat(new THREE.MeshLambertMaterial({ map: paintTex }));

  const border = 0.14;
  const frameDepth = 0.12;
  const mkBox = (bw: number, bh: number, bd: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const g = new THREE.BoxGeometry(bw, bh, bd);
    geos.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.frustumCulled = false;
    frameGrp.add(m);
  };

  // Back backing plate + 4 raised 3D molded oak frame rails + thin inner gilt bevel
  mkBox(w + border * 1.4, h + border * 1.4, 0.04, 0, 0, 0.02, mats.oakDarkMat);
  mkBox(w + border * 2, border, frameDepth, 0, h * 0.5 + border * 0.5, 0.06, mats.oakDarkMat);
  mkBox(w + border * 2, border, frameDepth, 0, -h * 0.5 - border * 0.5, 0.06, mats.oakDarkMat);
  mkBox(border, h, frameDepth, -w * 0.5 - border * 0.5, 0, 0.06, mats.oakDarkMat);
  mkBox(border, h, frameDepth, w * 0.5 + border * 0.5, 0, 0.06, mats.oakDarkMat);
  // Inner gilded fillet trim
  mkBox(w + 0.06, 0.035, 0.06, 0, h * 0.5 + 0.015, 0.07, mats.brassMat);
  mkBox(w + 0.06, 0.035, 0.06, 0, -h * 0.5 - 0.015, 0.07, mats.brassMat);
  mkBox(0.035, h, 0.06, -w * 0.5 - 0.015, 0, 0.07, mats.brassMat);
  mkBox(0.035, h, 0.06, w * 0.5 + 0.015, 0, 0.07, mats.brassMat);

  const canvasGeo = new THREE.PlaneGeometry(w, h);
  geos.push(canvasGeo);
  const canvasMesh = new THREE.Mesh(canvasGeo, paintMat);
  canvasMesh.position.set(0, 0, 0.062);
  canvasMesh.frustumCulled = false;
  frameGrp.add(canvasMesh);

  parent.add(frameGrp);
  return frameGrp;
}

export interface Fireplace3DMaterials {
  stoneMat: THREE.Material;
  oakDarkMat: THREE.Material;
  oakMidMat: THREE.Material;
  ironMat: THREE.Material;
  brassMat: THREE.Material;
  emberMat: THREE.Material;
  candleGlowMat: THREE.Material;
  sootMat: THREE.Material;
  flameOuterMat: THREE.Material;
  flameInnerMat: THREE.Material;
}

export interface BuiltFireplace3D {
  group: THREE.Group;
  update: (timeSec: number) => void;
}

/**
 * Builds a genuine, multi-part 3D recessed fireplace (or blacksmith forge):
 * protruding flagstone hearth plinth, deep charred firebox alcove, left & right stone jambs,
 * bevel-corbeled mantel beam with 3D mantel ornaments, tapered stone chimney breast to ceiling,
 * wrought-iron andirons & fire grate, crossed 3D charred timber logs, glowing 3D ember bed,
 * and flickering multi-layered 3D flame tongues (ZERO flat 2D flame planes!).
 */
export function buildFireplace3D(
  x: number,
  z: number,
  spanWidth: number,
  depth: number,
  ceilingH: number,
  facing: 'N' | 'S' | 'E' | 'W',
  isForge: boolean,
  mats: Fireplace3DMaterials,
  geos: THREE.BufferGeometry[],
  seed = 0,
): BuiltFireplace3D {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  // Local +Z always faces INTO the room!
  if (facing === 'S') grp.rotation.y = 0;
  else if (facing === 'N') grp.rotation.y = Math.PI;
  else if (facing === 'E') grp.rotation.y = Math.PI * 0.5;
  else grp.rotation.y = -Math.PI * 0.5;

  const mkMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh => {
    geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.rotation.set(rx, ry, rz);
    m.frustumCulled = false;
    grp.add(m);
    return m;
  };

  const w = Math.max(2.1, spanWidth);
  const d = Math.max(1.05, Math.min(1.45, depth));
  const fireboxW = w * 0.54;
  const jambW = (w - fireboxW) * 0.5;
  const fireboxH = isForge ? 1.55 : 1.52;
  const hearthH = isForge ? 0.86 : 0.22;
  const mantelY = isForge ? 2.15 : 2.02;

  // 1. Protruding Flagstone Hearth Plinth / Forge Base Pedestal
  mkMesh(new THREE.BoxGeometry(w + 0.44, hearthH, d + 0.52), mats.stoneMat, 0, hearthH * 0.5, 0.14);
  if (!isForge) {
    // Raised bevel curb stone along front hearth lip
    mkMesh(new THREE.BoxGeometry(w + 0.52, 0.08, 0.24), mats.stoneMat, 0, hearthH + 0.04, d * 0.5 + 0.24);
  }

  // 2. Solid Back Wall of Firebox + Deep Soot-Blackened Fireback Panel
  mkMesh(new THREE.BoxGeometry(w, mantelY, d * 0.34), mats.stoneMat, 0, mantelY * 0.5, -d * 0.34);
  mkMesh(
    new THREE.BoxGeometry(fireboxW + 0.06, fireboxH, 0.12),
    mats.sootMat,
    0,
    hearthH + fireboxH * 0.5,
    -d * 0.14,
  );
  // Cast-iron decorative fireback plate recessed inside hearth
  mkMesh(
    new THREE.BoxGeometry(fireboxW * 0.72, fireboxH * 0.68, 0.06),
    mats.ironMat,
    0,
    hearthH + fireboxH * 0.4,
    -d * 0.08,
  );

  // 3. Left & Right 3D Protruding Stone Jamb Piers framing the recessed firebox cavity!
  for (const sx of [-1, 1]) {
    const jx = sx * (fireboxW * 0.5 + jambW * 0.5);
    mkMesh(new THREE.BoxGeometry(jambW, mantelY - hearthH, d * 0.88), mats.stoneMat, jx, hearthH + (mantelY - hearthH) * 0.5, 0.02);
    // Angled inner stone bevel cheek-wall reflecting firelight
    mkMesh(
      new THREE.BoxGeometry(0.12, fireboxH, d * 0.68),
      mats.sootMat,
      sx * (fireboxW * 0.5 + 0.02),
      hearthH + fireboxH * 0.5,
      0.04,
      0,
      -sx * 0.14,
      0,
    );
    // Stone corbel bracket supporting the mantel beam
    mkMesh(
      new THREE.BoxGeometry(jambW * 0.72, 0.32, 0.38),
      mats.stoneMat,
      jx,
      mantelY - 0.2,
      d * 0.44,
    );
  }

  // 4. Heavy Stone Lintel Arch + Protruding Timber/Iron Mantel Shelf
  const lintelH = Math.max(0.28, mantelY - (hearthH + fireboxH));
  mkMesh(
    new THREE.BoxGeometry(w + 0.06, lintelH + 0.12, d * 0.94),
    mats.stoneMat,
    0,
    hearthH + fireboxH + lintelH * 0.5,
    0.04,
  );
  // Keystone accent centered on stone lintel
  mkMesh(
    new THREE.BoxGeometry(0.32, lintelH + 0.2, 0.18),
    isForge ? mats.ironMat : mats.stoneMat,
    0,
    hearthH + fireboxH + lintelH * 0.5,
    d * 0.5 + 0.04,
  );
  // Wide 3D projecting Mantel Shelf
  mkMesh(
    new THREE.BoxGeometry(w + 0.46, 0.2, d + 0.44),
    isForge ? mats.ironMat : mats.oakDarkMat,
    0,
    mantelY + 0.1,
    0.18,
  );

  // 5. Tapered 3D Chimney Hood & Flue Breast climbing all the way to the ceiling
  const hoodH = Math.max(0.7, (ceilingH - (mantelY + 0.2)) * 0.42);
  const flueH = Math.max(0.5, ceilingH - (mantelY + 0.2) - hoodH);
  mkMesh(
    new THREE.BoxGeometry(w * 0.86, hoodH, d * 0.82),
    mats.stoneMat,
    0,
    mantelY + 0.2 + hoodH * 0.5,
    -0.06,
  );
  mkMesh(
    new THREE.BoxGeometry(w * 0.68, flueH + 0.15, d * 0.66),
    mats.stoneMat,
    0,
    mantelY + 0.2 + hoodH + flueH * 0.5,
    -0.14,
  );
  // Mantelpiece 3D ornaments (brass candlesticks / tankard / iron tongs)
  if (!isForge) {
    for (const sx of [-1, 1]) {
      const cx = sx * (w * 0.36);
      mkMesh(new THREE.CylinderGeometry(0.08, 0.1, 0.05, 8), mats.brassMat, cx, mantelY + 0.23, d * 0.34);
      mkMesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 7), mats.brassMat, cx, mantelY + 0.36, d * 0.34);
      mkMesh(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 7), mats.candleGlowMat, cx, mantelY + 0.53, d * 0.34);
    }
    // Iron poker & shovel resting beside right hearth jamb
    mkMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.95, 6), mats.ironMat, w * 0.48 + 0.1, 0.68, d * 0.52, 0, 0, 0.12);
    mkMesh(new THREE.BoxGeometry(0.14, 0.18, 0.03), mats.ironMat, w * 0.48 + 0.05, 0.26, d * 0.52);
  }

  // 6. 3D Wrought-Iron Fire Grate, Andirons, Glowing 3D Ember Bed & Stacked 3D Firewood Logs!
  const fireBaseY = hearthH + 0.04;
  // Twin iron andiron dogs
  for (const sx of [-1, 1]) {
    const ax = sx * (fireboxW * 0.33);
    mkMesh(new THREE.BoxGeometry(0.07, 0.07, 0.52), mats.ironMat, ax, fireBaseY + 0.08, 0.1);
    mkMesh(new THREE.CylinderGeometry(0.035, 0.045, 0.42, 6), mats.ironMat, ax, fireBaseY + 0.22, 0.32);
    mkMesh(new THREE.SphereGeometry(0.065, 7, 6), mats.brassMat, ax, fireBaseY + 0.44, 0.32);
  }
  // Iron grate crossbars
  for (let i = -2; i <= 2; i++) {
    mkMesh(new THREE.BoxGeometry(0.04, 0.04, 0.44), mats.ironMat, i * (fireboxW * 0.14), fireBaseY + 0.14, 0.1);
  }

  // Glowing 3D ember & coal mound inside recessed firebox
  const coalMound = mkMesh(
    new THREE.DodecahedronGeometry(fireboxW * 0.28, 0),
    mats.emberMat,
    0,
    fireBaseY + 0.12,
    0.08,
  );
  coalMound.scale.set(1.35, 0.42, 0.72);
  for (let c = -2; c <= 2; c++) {
    const coal = mkMesh(
      new THREE.OctahedronGeometry(0.09 + ((Math.abs(c) + seed) % 2) * 0.03, 0),
      c % 2 === 0 ? mats.emberMat : mats.flameOuterMat,
      c * (fireboxW * 0.14),
      fireBaseY + 0.16,
      0.12 + (c % 2) * 0.07,
      c * 0.5,
      c * 0.8,
      0,
    );
    coal.scale.set(1.2, 0.7, 1.1);
  }

  // Stacked 3D charred firewood logs resting across the iron grate
  if (!isForge) {
    mkMesh(
      new THREE.CylinderGeometry(0.09, 0.105, fireboxW * 0.68, 7),
      mats.oakDarkMat,
      0,
      fireBaseY + 0.24,
      0.06,
      0.08,
      0.14,
      Math.PI * 0.5,
    );
    mkMesh(
      new THREE.CylinderGeometry(0.08, 0.09, fireboxW * 0.62, 7),
      mats.oakMidMat,
      -0.06,
      fireBaseY + 0.32,
      0.16,
      -0.12,
      -0.32,
      Math.PI * 0.46,
    );
    mkMesh(
      new THREE.CylinderGeometry(0.075, 0.085, fireboxW * 0.58, 7),
      mats.oakDarkMat,
      0.08,
      fireBaseY + 0.36,
      0.04,
      0.18,
      0.38,
      Math.PI * 0.54,
    );
  }

  // 7. Animated Multi-Layered 3D Flame Tongues & Rising 3D Ember Sparks (100% 3D geometry!)
  const flames: {
    mesh: THREE.Mesh;
    baseY: number;
    baseScaleX: number;
    baseScaleY: number;
    phase: number;
    speed: number;
  }[] = [];

  const flameSpecs: [number, number, number, number, number, boolean][] = [
    // [lx, lz, radius, height, phase, isInnerCore]
    [0, 0.12, 0.24, 0.78, 0.0, false],
    [0, 0.14, 0.14, 0.52, 0.7, true],
    [-fireboxW * 0.22, 0.1, 0.19, 0.58, 1.8, false],
    [-fireboxW * 0.2, 0.13, 0.11, 0.38, 2.5, true],
    [fireboxW * 0.22, 0.11, 0.19, 0.62, 3.6, false],
    [fireboxW * 0.2, 0.14, 0.11, 0.4, 4.3, true],
    [-fireboxW * 0.1, 0.2, 0.15, 0.46, 5.1, false],
    [fireboxW * 0.11, 0.19, 0.14, 0.48, 2.9, false],
  ];

  for (const [fx, fz, fr, fh, ph, isInner] of flameSpecs) {
    const geo = new THREE.ConeGeometry(fr, fh, 5);
    geo.translate(0, fh * 0.5, 0);
    const mesh = mkMesh(
      geo,
      isInner ? mats.flameInnerMat : mats.flameOuterMat,
      fx,
      fireBaseY + 0.2,
      fz,
      0,
      ph,
      0,
    );
    flames.push({
      mesh,
      baseY: fireBaseY + 0.2,
      baseScaleX: 1,
      baseScaleY: 1,
      phase: ph + seed * 0.7,
      speed: isInner ? 10.5 : 7.8,
    });
  }

  // Rising 3D glowing ember sparks drifting up inside the firebox
  const sparks: { mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const sx = (-0.28 + i * 0.19) * fireboxW;
    const sz = 0.08 + (i % 2) * 0.1;
    const sp = mkMesh(
      new THREE.OctahedronGeometry(0.032, 0),
      mats.flameInnerMat,
      sx,
      fireBaseY + 0.55,
      sz,
    );
    sparks.push({ mesh: sp, baseX: sx, baseZ: sz, phase: i * 1.65 + seed });
  }

  const update = (timeSec: number) => {
    for (const f of flames) {
      const wave1 = Math.sin(timeSec * f.speed + f.phase);
      const wave2 = Math.cos(timeSec * (f.speed * 1.43) + f.phase * 1.7);
      const sy = 0.8 + (wave1 * 0.22 + wave2 * 0.14);
      const sx = 0.88 + wave2 * 0.16;
      f.mesh.scale.set(f.baseScaleX * sx, f.baseScaleY * Math.max(0.45, sy), f.baseScaleX * sx);
      f.mesh.rotation.z = wave1 * 0.16;
      f.mesh.rotation.x = wave2 * 0.12;
      f.mesh.rotation.y = f.phase + timeSec * 1.2;
    }
    for (const sp of sparks) {
      const cycle = (timeSec * 0.75 + sp.phase) % 1;
      sp.mesh.position.y = fireBaseY + 0.34 + cycle * (fireboxH * 0.72);
      sp.mesh.position.x = sp.baseX + Math.sin(timeSec * 4.5 + sp.phase) * 0.08;
      sp.mesh.position.z = sp.baseZ + Math.cos(timeSec * 3.8 + sp.phase) * 0.05;
      const sc = Math.sin(cycle * Math.PI);
      sp.mesh.scale.setScalar(Math.max(0.01, sc));
    }
  };

  return { group: grp, update };
}

export interface ShelfCurioMaterials {
  oakDarkMat: THREE.Material;
  oakMidMat: THREE.Material;
  oakLightMat: THREE.Material;
  stoneMat: THREE.Material;
  ironMat: THREE.Material;
  steelMat: THREE.Material;
  brassMat: THREE.Material;
  candleGlowMat: THREE.Material;
  parchmentMat: THREE.Material;
  rugMat: THREE.Material;
  crystalMat: THREE.Material;
  potionRedMat: THREE.Material;
  potionGreenMat: THREE.Material;
  potionBlueMat: THREE.Material;
  potionAmberMat: THREE.Material;
  pillowMat: THREE.Material;
  blanketMat: THREE.Material;
}

/**
 * Deterministically chooses a varied 3D shelf curio kind based on interior room theme and slot index.
 */
export function selectShelfCurioKind(
  interiorKind: BuildingInteriorKind,
  slotIndex: number,
  seed: number,
): ShelfCurioKind {
  const pools: Record<BuildingInteriorKind, ShelfCurioKind[]> = {
    apothecary: [
      'apothecaryBottle',
      'roundAlchemicalFlask',
      'mortarPestle',
      'pottedHerb',
      'spiceJar',
      'coiledScrolls',
      'brassHourglass',
      'candleCluster',
      'clayAmphora',
      'bookStack',
    ],
    arcane: [
      'brassAstrolabe',
      'crystalCluster',
      'uprightBooks',
      'bookStack',
      'coiledScrolls',
      'brassHourglass',
      'boneSkull',
      'roundAlchemicalFlask',
      'candleCluster',
      'apothecaryBottle',
    ],
    tavern: [
      'pewterTankard',
      'clayAmphora',
      'apothecaryBottle',
      'candleCluster',
      'spiceJar',
      'goldChalice',
      'ironLantern',
      'bookStack',
    ],
    pawn: [
      'goldChalice',
      'brassAstrolabe',
      'brassHourglass',
      'boneSkull',
      'clayAmphora',
      'ironLantern',
      'foldedLinen',
      'crystalCluster',
      'pewterTankard',
      'uprightBooks',
      'coiledScrolls',
    ],
    general: [
      'foldedLinen',
      'spiceJar',
      'ironLantern',
      'clayAmphora',
      'pewterTankard',
      'candleCluster',
      'pottedHerb',
      'mortarPestle',
      'coiledScrolls',
      'bookStack',
    ],
    armoury: [
      'ironLantern',
      'pewterTankard',
      'goldChalice',
      'foldedLinen',
      'candleCluster',
      'brassHourglass',
      'coiledScrolls',
      'spiceJar',
    ],
    guildhall: [
      'uprightBooks',
      'coiledScrolls',
      'brassHourglass',
      'brassAstrolabe',
      'goldChalice',
      'candleCluster',
      'bookStack',
      'ironLantern',
    ],
    castle: [
      'goldChalice',
      'brassAstrolabe',
      'uprightBooks',
      'candleCluster',
      'clayAmphora',
      'coiledScrolls',
      'brassHourglass',
      'crystalCluster',
    ],
    house: [
      'uprightBooks',
      'bookStack',
      'pottedHerb',
      'candleCluster',
      'clayAmphora',
      'pewterTankard',
      'foldedLinen',
      'spiceJar',
      'ironLantern',
      'mortarPestle',
      'coiledScrolls',
      'goldChalice',
      'brassHourglass',
    ],
    temple: [
      'goldChalice',
      'candleCluster',
      'coiledScrolls',
      'boneSkull',
      'brassHourglass',
      'crystalCluster',
    ],
  };
  const pool = pools[interiorKind] ?? ALL_SHELF_CURIO_KINDS;
  const idx = Math.abs(seed * 7 + slotIndex * 5 + ((slotIndex * 13) % 7)) % pool.length;
  return pool[idx];
}

/**
 * Builds a distinctive, multi-part 3D shelf curio seated strictly flush on top of plankTopY (y = 0 in local group).
 */
export function buildShelfCurio3D(
  curioKind: ShelfCurioKind,
  colorIndex: number,
  mats: ShelfCurioMaterials,
  geos: THREE.BufferGeometry[],
): THREE.Group {
  const g = new THREE.Group();
  const potionMats = [mats.potionRedMat, mats.potionBlueMat, mats.potionGreenMat, mats.potionAmberMat];
  const bookMats = [mats.rugMat, mats.potionBlueMat, mats.potionGreenMat, mats.oakDarkMat, mats.blanketMat];
  const accentMat = potionMats[Math.abs(colorIndex) % potionMats.length];
  const bookMatA = bookMats[Math.abs(colorIndex) % bookMats.length];
  const bookMatB = bookMats[Math.abs(colorIndex + 2) % bookMats.length];

  const put = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.rotation.set(rx, ry, rz);
    m.frustumCulled = false;
    g.add(m);
  };

  switch (curioKind) {
    case 'apothecaryBottle': {
      put(new THREE.CylinderGeometry(0.075, 0.085, 0.22, 8), accentMat, 0, 0.11, 0);
      put(new THREE.CylinderGeometry(0.035, 0.072, 0.09, 8), accentMat, 0, 0.265, 0);
      put(new THREE.CylinderGeometry(0.032, 0.028, 0.055, 7), mats.oakLightMat, 0, 0.335, 0);
      put(new THREE.BoxGeometry(0.11, 0.09, 0.02), mats.parchmentMat, 0, 0.12, 0.075);
      break;
    }
    case 'roundAlchemicalFlask': {
      put(new THREE.TorusGeometry(0.065, 0.014, 6, 10), mats.brassMat, 0, 0.015, 0, Math.PI * 0.5, 0, 0);
      put(new THREE.SphereGeometry(0.105, 9, 7), accentMat, 0, 0.12, 0);
      put(new THREE.CylinderGeometry(0.034, 0.048, 0.13, 8), accentMat, 0, 0.26, 0);
      put(new THREE.CylinderGeometry(0.044, 0.038, 0.03, 8), mats.brassMat, 0, 0.33, 0);
      break;
    }
    case 'bookStack': {
      put(new THREE.BoxGeometry(0.28, 0.065, 0.21), bookMatA, 0, 0.0325, 0, 0, 0.06, 0);
      put(new THREE.BoxGeometry(0.26, 0.05, 0.19), mats.parchmentMat, 0.005, 0.0325, 0.004, 0, 0.06, 0);
      put(new THREE.BoxGeometry(0.25, 0.06, 0.19), bookMatB, 0.01, 0.095, -0.005, 0, -0.14, 0);
      put(new THREE.BoxGeometry(0.21, 0.055, 0.16), mats.oakDarkMat, -0.01, 0.152, 0.005, 0, 0.22, 0);
      put(new THREE.BoxGeometry(0.04, 0.058, 0.165), mats.brassMat, -0.01, 0.152, 0.005, 0, 0.22, 0);
      break;
    }
    case 'uprightBooks': {
      const specs: [number, number, number, number][] = [
        [-0.1, 0.28, 0, 0],
        [-0.04, 0.33, 0, 1],
        [0.025, 0.26, 0, 2],
        [0.095, 0.3, -0.22, 3],
      ];
      for (const [bx, bh, tilt, bi] of specs) {
        const bm = bookMats[(Math.abs(colorIndex) + bi) % bookMats.length];
        put(new THREE.BoxGeometry(0.052, bh, 0.2), bm, bx, bh * 0.5, 0, 0, 0, tilt);
        put(new THREE.BoxGeometry(0.056, 0.03, 0.03), mats.brassMat, bx, bh * 0.74, 0.095, 0, 0, tilt);
      }
      break;
    }
    case 'coiledScrolls': {
      const coords: [number, number][] = [
        [-0.06, 0.042],
        [0.06, 0.042],
        [0, 0.11],
      ];
      for (const [cx, cy] of coords) {
        put(new THREE.CylinderGeometry(0.038, 0.038, 0.24, 8), mats.parchmentMat, cx, cy, 0, Math.PI * 0.5, 0.12, 0);
        put(new THREE.CylinderGeometry(0.042, 0.042, 0.035, 8), mats.rugMat, cx, cy, 0, Math.PI * 0.5, 0.12, 0);
      }
      break;
    }
    case 'brassHourglass': {
      put(new THREE.CylinderGeometry(0.09, 0.095, 0.028, 8), mats.brassMat, 0, 0.014, 0);
      put(new THREE.CylinderGeometry(0.095, 0.09, 0.028, 8), mats.brassMat, 0, 0.326, 0);
      put(new THREE.ConeGeometry(0.068, 0.145, 8), mats.potionAmberMat, 0, 0.1, 0);
      put(new THREE.ConeGeometry(0.068, 0.145, 8), mats.potionAmberMat, 0, 0.24, 0, Math.PI, 0, 0);
      for (const sx of [-0.072, 0.072]) {
        put(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 6), mats.brassMat, sx, 0.17, 0);
      }
      break;
    }
    case 'goldChalice': {
      put(new THREE.CylinderGeometry(0.045, 0.08, 0.04, 8), mats.brassMat, 0, 0.02, 0);
      put(new THREE.CylinderGeometry(0.022, 0.026, 0.14, 7), mats.brassMat, 0, 0.11, 0);
      put(new THREE.CylinderGeometry(0.09, 0.042, 0.15, 9), mats.brassMat, 0, 0.245, 0);
      put(new THREE.TorusGeometry(0.088, 0.012, 6, 10), mats.candleGlowMat, 0, 0.315, 0, Math.PI * 0.5, 0, 0);
      break;
    }
    case 'pewterTankard': {
      put(new THREE.CylinderGeometry(0.076, 0.09, 0.24, 9), mats.steelMat, 0, 0.12, 0);
      put(new THREE.TorusGeometry(0.082, 0.012, 6, 10), mats.brassMat, 0, 0.04, 0, Math.PI * 0.5, 0, 0);
      put(new THREE.TorusGeometry(0.076, 0.012, 6, 10), mats.brassMat, 0, 0.22, 0, Math.PI * 0.5, 0, 0);
      put(new THREE.TorusGeometry(0.06, 0.016, 6, 8, Math.PI), mats.steelMat, 0.082, 0.12, 0, 0, 0, -Math.PI * 0.5);
      break;
    }
    case 'boneSkull': {
      put(new THREE.SphereGeometry(0.105, 8, 7), mats.pillowMat, 0, 0.155, 0);
      put(new THREE.BoxGeometry(0.12, 0.085, 0.12), mats.pillowMat, 0, 0.055, 0.035);
      put(new THREE.BoxGeometry(0.038, 0.038, 0.03), mats.ironMat, -0.042, 0.155, 0.095);
      put(new THREE.BoxGeometry(0.038, 0.038, 0.03), mats.ironMat, 0.042, 0.155, 0.095);
      put(new THREE.BoxGeometry(0.022, 0.03, 0.025), mats.ironMat, 0, 0.115, 0.1);
      break;
    }
    case 'clayAmphora': {
      put(new THREE.CylinderGeometry(0.05, 0.06, 0.06, 8), mats.oakMidMat, 0, 0.03, 0);
      put(new THREE.SphereGeometry(0.11, 9, 7), mats.oakMidMat, 0, 0.16, 0);
      put(new THREE.CylinderGeometry(0.048, 0.042, 0.11, 8), mats.oakMidMat, 0, 0.285, 0);
      for (const sx of [-1, 1]) {
        put(new THREE.TorusGeometry(0.05, 0.014, 6, 8), mats.oakLightMat, sx * 0.085, 0.23, 0, 0, 0, sx * 0.2);
      }
      break;
    }
    case 'brassAstrolabe': {
      put(new THREE.CylinderGeometry(0.06, 0.085, 0.04, 8), mats.brassMat, 0, 0.02, 0);
      put(new THREE.CylinderGeometry(0.018, 0.02, 0.07, 6), mats.brassMat, 0, 0.075, 0);
      put(new THREE.TorusGeometry(0.115, 0.015, 6, 12), mats.brassMat, 0, 0.21, 0, 0.3, 0.5, 0);
      put(new THREE.TorusGeometry(0.085, 0.013, 6, 12), mats.ironMat, 0, 0.21, 0, -0.5, 0.2, 0.6);
      put(new THREE.OctahedronGeometry(0.038, 0), mats.crystalMat, 0, 0.21, 0);
      break;
    }
    case 'candleCluster': {
      put(new THREE.CylinderGeometry(0.105, 0.115, 0.025, 9), mats.brassMat, 0, 0.0125, 0);
      put(new THREE.CylinderGeometry(0.028, 0.03, 0.22, 7), mats.pillowMat, -0.035, 0.13, 0.01);
      put(new THREE.ConeGeometry(0.022, 0.055, 6), mats.candleGlowMat, -0.035, 0.265, 0.01);
      put(new THREE.CylinderGeometry(0.026, 0.028, 0.15, 7), mats.pillowMat, 0.04, 0.095, -0.02);
      put(new THREE.ConeGeometry(0.02, 0.05, 6), mats.candleGlowMat, 0.04, 0.195, -0.02);
      break;
    }
    case 'foldedLinen': {
      put(new THREE.BoxGeometry(0.28, 0.075, 0.21), mats.pillowMat, 0, 0.0375, 0, 0, 0.08, 0);
      put(new THREE.BoxGeometry(0.26, 0.072, 0.19), mats.blanketMat, 0, 0.11, 0, 0, -0.05, 0);
      put(new THREE.BoxGeometry(0.24, 0.068, 0.18), bookMatA, 0, 0.18, 0, 0, 0.1, 0);
      break;
    }
    case 'mortarPestle': {
      put(new THREE.CylinderGeometry(0.115, 0.08, 0.14, 9), mats.stoneMat, 0, 0.07, 0);
      put(new THREE.CylinderGeometry(0.09, 0.07, 0.03, 9), mats.potionGreenMat, 0, 0.13, 0);
      put(new THREE.CylinderGeometry(0.024, 0.032, 0.22, 7), mats.stoneMat, 0.03, 0.18, 0, 0.2, 0, -0.45);
      break;
    }
    case 'pottedHerb': {
      put(new THREE.CylinderGeometry(0.095, 0.068, 0.14, 8), mats.oakMidMat, 0, 0.07, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        put(
          new THREE.ConeGeometry(0.045, 0.19, 5),
          mats.potionGreenMat,
          Math.cos(a) * 0.038,
          0.2,
          Math.sin(a) * 0.038,
          Math.sin(a) * 0.45,
          a,
          -Math.cos(a) * 0.45,
        );
      }
      break;
    }
    case 'ironLantern': {
      put(new THREE.BoxGeometry(0.15, 0.03, 0.15), mats.ironMat, 0, 0.015, 0);
      put(new THREE.BoxGeometry(0.1, 0.19, 0.1), mats.candleGlowMat, 0, 0.125, 0);
      for (const sx of [-0.062, 0.062]) {
        for (const sz of [-0.062, 0.062]) {
          put(new THREE.BoxGeometry(0.02, 0.2, 0.02), mats.ironMat, sx, 0.13, sz);
        }
      }
      put(new THREE.ConeGeometry(0.105, 0.09, 4), mats.ironMat, 0, 0.265, 0, 0, Math.PI * 0.25, 0);
      break;
    }
    case 'crystalCluster': {
      put(new THREE.CylinderGeometry(0.095, 0.11, 0.05, 7), mats.stoneMat, 0, 0.025, 0);
      put(new THREE.ConeGeometry(0.052, 0.26, 5), mats.crystalMat, 0, 0.17, 0, 0.06, 0.2, -0.05);
      put(new THREE.ConeGeometry(0.04, 0.2, 5), accentMat, -0.055, 0.13, 0.02, 0.2, 0, 0.35);
      put(new THREE.ConeGeometry(0.038, 0.18, 5), mats.crystalMat, 0.055, 0.12, -0.02, -0.18, 0.5, -0.38);
      break;
    }
    case 'spiceJar': {
      put(new THREE.CylinderGeometry(0.085, 0.085, 0.18, 8), accentMat, 0, 0.09, 0);
      put(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 8), mats.oakDarkMat, 0, 0.195, 0);
      put(new THREE.SphereGeometry(0.028, 6, 5), mats.brassMat, 0, 0.225, 0);
      put(new THREE.BoxGeometry(0.11, 0.075, 0.02), mats.parchmentMat, 0, 0.095, 0.082);
      break;
    }
  }

  return g;
}
