import * as THREE from 'three';
import {
  buildFireplace3D,
  buildShelfCurio3D,
  mountFramedWallPainting,
  selectShelfCurioKind,
  selectWallPaintingThemes,
  type BuiltFireplace3D,
  type ShelfCurioMaterials,
} from './interiorDecor';
import {
  buildPsxHumanoidRig,
  resolveCitizenPreset,
  resolveCourtPreset,
  resolveTownNpcPreset,
  type PsxActorRig,
} from './psxModels';
import {
  buildGodTemplePocketWorld,
  createSurrealTempleTextures,
  getTempleWorldPalette,
  type ActiveGodId,
} from './templeWorlds';
import { createRoughSurfaceMaterial } from './roughTextures';
import type { RoomTextureSet } from './textures';
import type { GodId, TavernLayout, TavernObstacle, TownNpcRole } from './types';

export interface BuiltTavern {
  group: THREE.Group;
  hearthFlames: THREE.Sprite[];
  patronRigs: {
    id: string;
    rig: PsxActorRig;
    baseY: number;
    phase: number;
    x: number;
    z: number;
    defaultYaw: number;
  }[];
  update?: (timeSec: number) => void;
  dispose: () => void;
}

export interface ShelfPlacedItem {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  plankTopY: number;
  colorIndex: number;
  hasStopper: boolean;
}

export interface ShelfPlacementLayout {
  sw: number;
  sd: number;
  wideX: boolean;
  frontSign: 1 | -1;
  plankYs: number[];
  plankThickness: number;
  items: ShelfPlacedItem[];
}

/**
 * Pure geometry solver for open-front apothecary/arcane/pawn/house bookcases.
 * Guarantees every bottle, flask, and tome sits strictly inside the shelf bounds
 * and rests flush on top of its wooden shelf plank (bottomY === plankTopY).
 */
export function computeShelfItemPlacements(
  ob: Pick<TavernObstacle, 'x' | 'z' | 'halfW' | 'halfD'>,
): ShelfPlacementLayout {
  const sw = ob.halfW * 1.85;
  const sd = ob.halfD * 1.85;
  const wideX = ob.halfW > ob.halfD;
  const frontSign: 1 | -1 = wideX ? (ob.z <= 0 ? 1 : -1) : ob.x <= 0 ? 1 : -1;
  const plankYs = [0.72, 1.44, 2.16];
  const plankThickness = 0.09;
  const items: ShelfPlacedItem[] = [];

  const span = wideX ? sw : sd;
  const depth = wideX ? sd : sw;
  // Keep every item comfortably inside the wooden shelf plank & back panel
  const insetDepthOffset = frontSign * Math.min(0.14, depth * 0.1);
  const usableSpan = Math.max(0.6, span - 0.56);
  const countPerPlank = Math.max(3, Math.min(7, Math.floor(usableSpan / 0.62) + 1));

  for (let lvl = 0; lvl < plankYs.length; lvl++) {
    const plankTopY = plankYs[lvl] + plankThickness * 0.5;
    for (let s = 0; s < countPerPlank; s++) {
      const frac = countPerPlank <= 1 ? 0 : -0.5 + s / (countPerPlank - 1);
      const along = frac * usableSpan;
      const hash = (lvl * 13 + s * 7) % 6;
      const itemH = 0.28 + (hash % 3) * 0.06; // 0.28..0.40m tall
      const itemW = hash === 5 ? 0.14 : 0.19;
      const itemD = hash === 5 ? 0.22 : 0.19;
      const ix = wideX ? ob.x + along : ob.x + insetDepthOffset;
      const iz = wideX ? ob.z + insetDepthOffset : ob.z + along;
      items.push({
        x: ix,
        y: plankTopY + itemH * 0.5,
        z: iz,
        width: itemW,
        height: itemH,
        depth: itemD,
        plankTopY,
        colorIndex: lvl * 3 + s,
        hasStopper: hash !== 5,
      });
    }
  }

  return { sw, sd, wideX, frontSign, plankYs, plankThickness, items };
}

export interface RackOrientation {
  wideX: boolean;
  frontSign: 1 | -1;
  /** World-space unit normal pointing from the rack out into the room toward the shopper. */
  frontNormalX: number;
  frontNormalZ: number;
  /** Y-axis rotation (radians) so local +Z aligns with the room-facing front normal. */
  yaw: number;
  span: number;
  depth: number;
}

/**
 * Pure room-inward orientation solver for weapon & shield display racks.
 * Guarantees the backing board sits against the nearest wall and all mounted swords,
 * battleaxes, and shields face inward toward shoppers in the center of the room.
 */
export function computeRackOrientation(
  ob: Pick<TavernObstacle, 'x' | 'z' | 'halfW' | 'halfD'>,
): RackOrientation {
  const rw = ob.halfW * 1.85;
  const rd = ob.halfD * 1.85;
  const wideX = ob.halfW > ob.halfD;
  const frontSign: 1 | -1 = wideX ? (ob.z <= 0 ? 1 : -1) : ob.x <= 0 ? 1 : -1;
  const frontNormalX = wideX ? 0 : frontSign;
  const frontNormalZ = wideX ? frontSign : 0;
  const yaw = wideX
    ? frontSign > 0
      ? 0
      : Math.PI
    : frontSign > 0
      ? Math.PI * 0.5
      : -Math.PI * 0.5;
  return {
    wideX,
    frontSign,
    frontNormalX,
    frontNormalZ,
    yaw,
    span: wideX ? rw : rd,
    depth: wideX ? rd : rw,
  };
}

function addBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  disposables: THREE.BufferGeometry[],
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  disposables.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

const GLASS_BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function glassHash(x: number, y: number, seed: number): number {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function createStainedGlassTexture(
  theme: Exclude<GodId, 'none'> | 'castle' = 'castle',
): THREE.CanvasTexture {
  const w = 128;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#18141c';
  ctx.fillRect(0, 0, w, h);

  const palettes: Record<
    typeof theme,
    { p: [string, string, string, string, string]; emblem: string; ring: string; seed: number }
  > = {
    castle: {
      p: ['#3a6eb8', '#b83c3c', '#d8a63c', '#3a8c5c', '#5c4ca6'],
      emblem: '#f7e08a',
      ring: '#b83c3c',
      seed: 101,
    },
    okawaru: {
      p: ['#8c2222', '#525b66', '#b8422a', '#6e2e24', '#3c424d'],
      emblem: '#e6c26e',
      ring: '#a62626',
      seed: 202,
    },
    trog: {
      p: ['#991b1b', '#c2410c', '#7f1d1d', '#b91c1c', '#450a0a'],
      emblem: '#fdba74',
      ring: '#ef4444',
      seed: 244,
    },
    wuJian: {
      p: ['#ca8a04', '#d97706', '#facc15', '#854d0e', '#a16207'],
      emblem: '#fef9c3',
      ring: '#eab308',
      seed: 288,
    },
    vehumet: {
      p: ['#2a3d96', '#5f3aa8', '#3c7ec8', '#48287c', '#1e2c6b'],
      emblem: '#9ce6ff',
      ring: '#c084fc',
      seed: 303,
    },
    sifMuna: {
      p: ['#3730a3', '#4f46e5', '#6d28d9', '#312e81', '#1e1b4b'],
      emblem: '#e0e7ff',
      ring: '#a5b4fc',
      seed: 344,
    },
    makhleb: {
      p: ['#8f1818', '#361318', '#c83c1c', '#5e1418', '#260e12'],
      emblem: '#ff8a36',
      ring: '#dc2626',
      seed: 404,
    },
    kikubaaqudgha: {
      p: ['#365314', '#1f2937', '#4d7c0f', '#1a2e05', '#27272a'],
      emblem: '#d9f99d',
      ring: '#84cc16',
      seed: 444,
    },
    hepliaklqana: {
      p: ['#0284c7', '#38bdf8', '#0369a1', '#0c4a6e', '#075985'],
      emblem: '#e0f2fe',
      ring: '#7dd3fc',
      seed: 488,
    },
    dithmenos: {
      p: ['#581c87', '#3b0764', '#6b21a8', '#1e1b4b', '#2e1065'],
      emblem: '#e9d5ff',
      ring: '#a855f7',
      seed: 522,
    },
    qazlal: {
      p: ['#0f766e', '#0d9488', '#d97706', '#115e59', '#134e4a'],
      emblem: '#fde047',
      ring: '#2dd4bf',
      seed: 566,
    },
    elyvilon: {
      p: ['#d9e8f5', '#f2e0a8', '#8ec2e6', '#e6d8b8', '#78a6cc'],
      emblem: '#fff8d6',
      ring: '#e6c566',
      seed: 505,
    },
    gozag: {
      p: ['#22704c', '#c89e32', '#2d8c5c', '#9c7822', '#1a543a'],
      emblem: '#ffe26a',
      ring: '#f5b82e',
      seed: 606,
    },
    shiningOne: {
      p: ['#f59e0b', '#fef08a', '#d97706', '#fde047', '#b45309'],
      emblem: '#fffbeb',
      ring: '#facc15',
      seed: 640,
    },
    zin: {
      p: ['#cbd5e1', '#94a3b8', '#e2e8f0', '#64748b', '#475569'],
      emblem: '#ffffff',
      ring: '#f8fafc',
      seed: 680,
    },
    ru: {
      p: ['#6b7280', '#4b5563', '#9ca3af', '#374151', '#1f2937'],
      emblem: '#f3f4f6',
      ring: '#d1d5db',
      seed: 710,
    },
    ashenzari: {
      p: ['#1d4ed8', '#3b82f6', '#1e40af', '#2563eb', '#1e3a8a'],
      emblem: '#bfdbfe',
      ring: '#60a5fa',
      seed: 750,
    },
    xom: {
      p: ['#ec4899', '#a855f7', '#f59e0b', '#10b981', '#6366f1'],
      emblem: '#fdf2f8',
      ring: '#f472b6',
      seed: 790,
    },
    jiyva: {
      p: ['#22c55e', '#84cc16', '#15803d', '#4ade80', '#14532d'],
      emblem: '#dcfce7',
      ring: '#86efac',
      seed: 830,
    },
    cheibriados: {
      p: ['#0e7490', '#155e75', '#06b6d4', '#164e63', '#083344'],
      emblem: '#cffafe',
      ring: '#22d3ee',
      seed: 870,
    },
    uskayaw: {
      p: ['#e11d48', '#be123c', '#f43f5e', '#9f1239', '#881337'],
      emblem: '#ffe4e6',
      ring: '#fb7185',
      seed: 910,
    },
    fedhas: {
      p: ['#15803d', '#4d7c0f', '#16a34a', '#3f6212', '#14532d'],
      emblem: '#ecfccb',
      ring: '#84cc16',
      seed: 950,
    },
    lugonu: {
      p: ['#6d28d9', '#4c1d95', '#7c3aed', '#3b0764', '#1e1b4b'],
      emblem: '#f5d0fe',
      ring: '#c084fc',
      seed: 990,
    },
  };
  const pal = palettes[theme] ?? palettes.castle;

  // Arched leaded stained-glass panels
  const panels = [
    { x: 10, y: 16, w: 50, h: 52, c: pal.p[0] },
    { x: 68, y: 16, w: 50, h: 52, c: pal.p[1] },
    { x: 10, y: 74, w: 50, h: 48, c: pal.p[2] },
    { x: 68, y: 74, w: 50, h: 48, c: pal.p[3] },
    { x: 10, y: 128, w: 108, h: 50, c: pal.p[4] },
  ];
  for (const p of panels) {
    ctx.fillStyle = p.c;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    // Diamond lead latticework inside each panel
    ctx.strokeStyle = 'rgba(18,14,20,0.68)';
    ctx.lineWidth = 2;
    for (let d = -p.h; d < p.w + p.h; d += 16) {
      ctx.beginPath();
      ctx.moveTo(p.x + d, p.y);
      ctx.lineTo(p.x + d + p.h, p.y + p.h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x + d + p.h, p.y);
      ctx.lineTo(p.x + d, p.y + p.h);
      ctx.stroke();
    }
    ctx.strokeStyle = '#141016';
    ctx.lineWidth = 5;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
  }

  // Central sacred emblem medallion
  ctx.fillStyle = pal.ring;
  ctx.beginPath();
  ctx.arc(64, 74, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.emblem;
  ctx.beginPath();
  ctx.arc(64, 74, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#120e14';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Rough 1995 DOS pixel-art Bayer dithering, stone-glass grit & color quantization!
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const step = 255 / 13;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const bayer = (GLASS_BAYER[y & 3][x & 3] / 16 - 0.5) * step * 0.95;
      const grit = (glassHash(x, y, pal.seed) - 0.5) * 34;
      const ripple = (glassHash(x >> 2, y >> 2, pal.seed + 19) - 0.5) * 24;
      d[i] = Math.max(0, Math.min(255, Math.round((d[i] + grit + ripple + bayer) / step) * step));
      d[i + 1] = Math.max(0, Math.min(255, Math.round((d[i + 1] + grit + ripple + bayer) / step) * step));
      d[i + 2] = Math.max(0, Math.min(255, Math.round((d[i + 2] + grit + ripple + bayer) / step) * step));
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

/**
 * Builds rich, atmospheric, fully walkable 3D DOS interiors for ALL town buildings:
 * Taverns, Blacksmiths/Armouries, Arcane Emporiums, Apothecaries, General Stores,
 * Temples, Guildhalls, and Cozy Cottages!
 */
export function buildTavernMesh(
  tavern: TavernLayout,
  textures: RoomTextureSet,
  flameTexture: THREE.CanvasTexture,
  npcTextures: Record<TownNpcRole, THREE.CanvasTexture>,
  femaleNpcTextures: Record<TownNpcRole, THREE.CanvasTexture>,
  citizenTextures: THREE.CanvasTexture[],
  isSoftwareGl: boolean,
  courtTextures?: {
    rulerMale: THREE.CanvasTexture;
    rulerFemale: THREE.CanvasTexture;
    jester: THREE.CanvasTexture;
  },
): BuiltTavern {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const ownedTextures: THREE.Texture[] = [];
  const hearthFlames: THREE.Sprite[] = [];
  const fireplaces3D: BuiltFireplace3D[] = [];
  void flameTexture;

  const regMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Deterministic room seed derived from building name + variant so paintings & shelf curios vary across every room
  let roomSeed = (tavern.interiorVariant ?? 0) * 97 + 17;
  for (let i = 0; i < tavern.name.length; i++) {
    roomSeed = ((roomSeed * 31) ^ tavern.name.charCodeAt(i)) | 0;
  }
  roomSeed = Math.abs(roomSeed);

  const kind = tavern.interiorKind ?? 'tavern';
  const w = tavern.halfW * 2;
  const d = tavern.halfD * 2;
  const h = tavern.ceilingY;

  // Choose themed floor & wall textures per building type AND interior variant!
  const wallTheme = tavern.wallTheme;
  const godId = kind === 'temple' ? (tavern.templeGodId ?? 'elyvilon') : undefined;
  const templePal = godId ? getTempleWorldPalette(godId as ActiveGodId) : null;

  let floorTex: THREE.Texture;
  let wallTex: THREE.Texture;
  let ceilTex: THREE.Texture;

  if (templePal && godId) {
    const surrealTex = createSurrealTempleTextures(godId as ActiveGodId);
    floorTex = surrealTex.floorTex;
    wallTex = surrealTex.wallTex;
    ceilTex = surrealTex.ceilTex;
    ownedTextures.push(floorTex, wallTex, ceilTex);
  } else {
    const baseFloorSrc =
      wallTheme === 'marble' || kind === 'arcane'
        ? textures.marbleColor
        : wallTheme === 'stone' || wallTheme === 'obsidian' || kind === 'armoury' || kind === 'castle'
          ? textures.flagstoneColor
          : textures.tavernFloorColor;

    const baseWallSrc =
      wallTheme === 'marble'
        ? textures.marbleColor
        : wallTheme === 'plaster' && kind === 'house'
          ? textures.townPlasterWall
          : kind === 'armoury' || kind === 'guildhall'
            ? textures.tavernHearthColor
            : textures.townStoneWall;

    const clonedFloor = baseFloorSrc.clone();
    clonedFloor.repeat.set(kind === 'castle' ? 7 : 5, kind === 'castle' ? 7 : 4);
    clonedFloor.needsUpdate = true;
    floorTex = clonedFloor;
    ownedTextures.push(floorTex);

    const clonedWall = baseWallSrc.clone();
    clonedWall.repeat.set(kind === 'castle' ? 7 : 5, kind === 'castle' ? 2.2 : 1.75);
    clonedWall.needsUpdate = true;
    wallTex = clonedWall;
    ownedTextures.push(wallTex);

    const clonedCeil = textures.tavernCeilingColor.clone();
    clonedCeil.repeat.set(4, 3);
    clonedCeil.needsUpdate = true;
    ceilTex = clonedCeil;
    ownedTextures.push(ceilTex);
  }

  const floorTint = templePal
    ? 0xffffff
    : wallTheme === 'obsidian'
      ? 0x6c7078
      : wallTheme === 'marble'
        ? 0xc8c4ba
        : wallTheme === 'plaster'
          ? 0xb0a594
          : kind === 'arcane'
            ? 0xa4a2b8
            : kind === 'castle'
              ? 0x9e988e
              : kind === 'armoury'
                ? 0x8a857e
                : kind === 'pawn'
                  ? 0xa39784
                  : 0xb2a696;
  const wallTint = templePal
    ? 0xffffff
    : wallTheme === 'obsidian'
      ? 0x767a84
      : wallTheme === 'marble'
        ? 0xcfcac0
        : wallTheme === 'plaster'
          ? 0xb4ab9b
          : kind === 'castle'
            ? 0xa8a398
            : kind === 'arcane'
              ? 0xa9a6ba
              : kind === 'armoury'
                ? 0x9c958c
                : kind === 'pawn'
                  ? 0xa89f90
                  : 0x9e988c;

  const floorMat = regMat(
    templePal
      ? new THREE.MeshLambertMaterial({ map: floorTex, color: 0xdedad0 })
      : new THREE.MeshLambertMaterial({ map: floorTex, color: floorTint }),
  );
  const wallMat = regMat(
    templePal
      ? new THREE.MeshLambertMaterial({ map: wallTex, color: 0xd8d4ca })
      : new THREE.MeshLambertMaterial({ map: wallTex, color: wallTint }),
  );
  const ceilMat = regMat(
    templePal
      ? new THREE.MeshLambertMaterial({ map: ceilTex, color: 0xbcb8ae })
      : new THREE.MeshLambertMaterial({ map: ceilTex }),
  );
  const oakDarkMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.townTimberTrim, color: 0x927258 }),
  );
  const oakMidMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.roughPlank, color: 0xaa8058 }),
  );
  const oakLightMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.roughPlank, color: 0xc99c6e }),
  );
  const stoneMat = regMat(new THREE.MeshLambertMaterial({ map: textures.tavernHearthColor }));
  const marbleMat = regMat(
    templePal
      ? new THREE.MeshLambertMaterial({
          map: textures.townStoneWall,
          color: templePal.counterHex,
          flatShading: true,
        })
      : new THREE.MeshLambertMaterial({ map: textures.marbleColor, color: 0xeee6d6 }),
  );
  const templeTrimMat = regMat(
    new THREE.MeshLambertMaterial({
      map: textures.vaultGoldTrim,
      color: templePal ? templePal.trimHex : 0xe6c360,
      flatShading: true,
    }),
  );
  const ironMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.roughIron, color: 0x767f88 }),
  );
  const steelMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.roughIron, color: 0xd0dae4 }),
  );
  const brassMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.vaultGoldTrim, color: 0xe6c360 }),
  );
  const candleGlowMat = regMat(
    new THREE.MeshBasicMaterial({
      color: templePal ? new THREE.Color(templePal.glowCss) : 0xffe89e,
    }),
  );
  const rugColor =
    templePal?.runnerHex ??
    tavern.rugColorHex ??
    (kind === 'arcane'
      ? 0x524294
      : kind === 'apothecary'
        ? 0x3f7550
        : kind === 'guildhall'
          ? 0x35548c
          : kind === 'pawn'
            ? 0x7a4b24
            : kind === 'house'
              ? 0x87623e
              : 0x99322c);
  const rugMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: rugColor }),
  );
  const rugTrimMat = regMat(
    new THREE.MeshLambertMaterial({
      map: textures.vaultGoldTrim,
      color: templePal ? templePal.runnerTrimHex : 0xd9b04e,
    }),
  );
  const emberMat = regMat(
    createRoughSurfaceMaterial('glowingEmber', {
      color: 0xe6531c,
      emissive: 0xd9380c,
      emissiveIntensity: 0.88,
      bumpScale: 0.08,
    }),
  );
  const crystalMat = regMat(
    new THREE.MeshLambertMaterial({
      map: textures.iceWallColor,
      color: 0x8ce0ff,
      emissive: 0x2a668a,
      emissiveIntensity: 0.65,
    }),
  );
  // Rough 1995 DOS pixel-art glass bottles for Magic Shop, Apothecary & Pawn shelves!
  const potionRedMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.roughBottle, color: 0xe85a5a }),
  );
  const potionGreenMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.roughBottle, color: 0x5cd67c }),
  );
  const potionBlueMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.roughBottle, color: 0x5ca4f2 }),
  );
  const potionAmberMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.roughBottle, color: 0xf2be5c }),
  );
  const blanketMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: 0xa6443a }),
  );
  const pillowMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: 0xf2e8d4 }),
  );
  const parchmentMat = regMat(
    new THREE.MeshLambertMaterial({ map: textures.townPlasterWall, color: 0xeadcb8 }),
  );
  const sootMat = regMat(
    createRoughSurfaceMaterial('charredSoot', {
      color: 0x261f1c,
      repeat: [2, 2],
      bumpScale: 0.1,
    }),
  );
  const flameOuterMat = regMat(
    createRoughSurfaceMaterial('glowingEmber', {
      color: 0xf46e1c,
      emissive: 0xe85912,
      emissiveIntensity: 0.95,
      bumpScale: 0.05,
    }),
  );
  const flameInnerMat = regMat(
    createRoughSurfaceMaterial('glowingEmber', {
      color: 0xffe274,
      emissive: 0xffc838,
      emissiveIntensity: 1.0,
      bumpScale: 0.04,
    }),
  );
  // Dedicated high-relief rough materials for the sculpted 3D fireplace & hearth masonry
  const fireplaceStoneMat = regMat(
    createRoughSurfaceMaterial('cobbleHearth', {
      color: 0x867e74,
      repeat: [2, 2],
      bumpScale: 0.11,
    }),
  );
  const fireplaceOakDarkMat = regMat(
    createRoughSurfaceMaterial('roughWood', {
      color: 0x6b4f39,
      repeat: [2, 1],
      bumpScale: 0.085,
    }),
  );
  const fireplaceOakMidMat = regMat(
    createRoughSurfaceMaterial('roughWood', {
      color: 0x8c6340,
      repeat: [2, 1],
      bumpScale: 0.08,
    }),
  );
  const fireplaceIronMat = regMat(
    createRoughSurfaceMaterial('hammeredIron', {
      color: 0x454a52,
      repeat: [1, 2],
      bumpScale: 0.085,
    }),
  );
  const fireplaceBrassMat = regMat(
    createRoughSurfaceMaterial('agedBronze', {
      color: 0xcba64e,
      repeat: [1, 1],
      bumpScale: 0.065,
    }),
  );
  const shelfCurioMats: ShelfCurioMaterials = {
    oakDarkMat,
    oakMidMat,
    oakLightMat,
    stoneMat,
    ironMat,
    steelMat,
    brassMat,
    candleGlowMat,
    parchmentMat,
    rugMat,
    crystalMat,
    potionRedMat,
    potionGreenMat,
    potionBlueMat,
    potionAmberMat,
    pillowMat,
    blanketMat,
  };

  // 1. Floor & Ceiling
  const floorGeo = new THREE.PlaneGeometry(w, d);
  floorGeo.rotateX(-Math.PI / 2);
  geos.push(floorGeo);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.frustumCulled = false;
  group.add(floorMesh);

  const ceilGeo = new THREE.PlaneGeometry(w, d);
  ceilGeo.rotateX(Math.PI / 2);
  geos.push(ceilGeo);
  const ceilMesh = new THREE.Mesh(ceilGeo, ceilMat);
  ceilMesh.position.y = h;
  ceilMesh.frustumCulled = false;
  group.add(ceilMesh);

  // 2. Perimeter Walls + Exposed Ceiling Rafters + Baseboard Wainscoting
  addBox(group, w + 0.5, h, 0.4, 0, h * 0.5, -tavern.halfD - 0.15, wallMat, geos);
  addBox(group, w + 0.5, h, 0.4, 0, h * 0.5, tavern.halfD + 0.15, wallMat, geos);
  addBox(group, 0.4, h, d + 0.5, -tavern.halfW - 0.15, h * 0.5, 0, wallMat, geos);
  addBox(group, 0.4, h, d + 0.5, tavern.halfW + 0.15, h * 0.5, 0, wallMat, geos);

  if (kind !== 'temple') {
    for (let rz = -tavern.halfD + 2; rz <= tavern.halfD - 2; rz += 2.8) {
      addBox(group, w - 0.2, 0.34, 0.32, 0, h - 0.17, rz, oakDarkMat, geos);
      // Angled PS1 timber corbel knee-braces supporting ceiling beams at both side walls
      for (const sx of [-1, 1]) {
        const brace = addBox(group, 0.95, 0.2, 0.2, sx * (tavern.halfW - 0.42), h - 0.56, rz, oakDarkMat, geos);
        brace.rotation.z = sx * 0.72;
      }
    }
    // Rich collection of diverse framed oil paintings hung across north & side walls!
    const northHasHearth = tavern.obstacles.some(
      (ob) => (ob.kind === 'hearth' || ob.kind === 'forge') && Math.abs(ob.x) < 2.2 && ob.z < -tavern.halfD + 2.2,
    );
    const westHasHearth = tavern.obstacles.some(
      (ob) => (ob.kind === 'hearth' || ob.kind === 'forge') && ob.x < -tavern.halfW + 2.2 && Math.abs(ob.z) < 2.6,
    );
    const eastHasHearth = tavern.obstacles.some(
      (ob) => (ob.kind === 'hearth' || ob.kind === 'forge') && ob.x > tavern.halfW - 2.2 && Math.abs(ob.z) < 2.6,
    );
    const wallThemes = selectWallPaintingThemes(kind, roomSeed, 4);
    const frameMats = { oakDarkMat, brassMat };

    if (kind !== 'castle') {
      // North wall centerpiece framed painting (mounted higher if above a north wall fireplace!)
      const paintW = kind === 'house' ? 2.15 : 2.85;
      const paintH = kind === 'house' ? 1.4 : 1.85;
      const paintY = northHasHearth ? Math.min(h - 0.95, 3.08) : Math.min(h - 1.25, 2.82);
      const paintZ = northHasHearth ? -tavern.halfD + 0.56 : -tavern.halfD + 0.08;
      mountFramedWallPainting(
        group,
        wallThemes[0],
        roomSeed + 11,
        paintW,
        paintH,
        [0, paintY, paintZ],
        0,
        frameMats,
        geos,
        regMat,
        ownedTextures,
      );

      // Additional framed paintings on open West & East walls (avoiding hearth chimneys)
      const sidePaintY = Math.min(h - 1.35, 2.65);
      if (!westHasHearth && tavern.halfD >= 5.2) {
        mountFramedWallPainting(
          group,
          wallThemes[1],
          roomSeed + 37,
          1.9,
          1.28,
          [-tavern.halfW + 0.08, sidePaintY, 0.4],
          Math.PI * 0.5,
          frameMats,
          geos,
          regMat,
          ownedTextures,
        );
      }
      if (!eastHasHearth && tavern.halfD >= 5.2) {
        mountFramedWallPainting(
          group,
          wallThemes[2],
          roomSeed + 71,
          1.9,
          1.28,
          [tavern.halfW - 0.08, sidePaintY, -0.4],
          -Math.PI * 0.5,
          frameMats,
          geos,
          regMat,
          ownedTextures,
        );
      }
    } else {
      // Castle & Manor halls hang framed noble portraits, seascapes & heraldic paintings along the gallery walls!
      const galleryY = Math.min(h - 1.7, 3.35);
      mountFramedWallPainting(
        group,
        wallThemes[0],
        roomSeed + 19,
        2.5,
        1.65,
        [-tavern.halfW + 0.08, galleryY, -2.9],
        Math.PI * 0.5,
        frameMats,
        geos,
        regMat,
        ownedTextures,
      );
      mountFramedWallPainting(
        group,
        wallThemes[1],
        roomSeed + 43,
        2.5,
        1.65,
        [tavern.halfW - 0.08, galleryY, -2.9],
        -Math.PI * 0.5,
        frameMats,
        geos,
        regMat,
        ownedTextures,
      );
      mountFramedWallPainting(
        group,
        wallThemes[2],
        roomSeed + 89,
        2.3,
        1.55,
        [-tavern.halfW + 0.08, galleryY, 2.9],
        Math.PI * 0.5,
        frameMats,
        geos,
        regMat,
        ownedTextures,
      );
      mountFramedWallPainting(
        group,
        wallThemes[3],
        roomSeed + 127,
        2.3,
        1.55,
        [tavern.halfW - 0.08, galleryY, 2.9],
        -Math.PI * 0.5,
        frameMats,
        geos,
        regMat,
        ownedTextures,
      );
    }
  }
  const baseboardMat = kind === 'temple' ? templeTrimMat : oakDarkMat;
  addBox(group, w, 0.26, 0.18, 0, 0.13, -tavern.halfD + 0.08, baseboardMat, geos);
  addBox(group, w, 0.26, 0.18, 0, 0.13, tavern.halfD - 0.08, baseboardMat, geos);
  addBox(group, 0.18, 0.26, d, -tavern.halfW + 0.08, 0.13, 0, baseboardMat, geos);
  addBox(group, 0.18, 0.26, d, tavern.halfW - 0.08, 0.13, 0, baseboardMat, geos);

  let templePocketWorld: { update: (timeSec: number) => void } | null = null;

  // 3. Themed Center Rug / Temple Aisle Runner / Castle Royal Carpet
  if (kind === 'temple' || kind === 'castle') {
    const runnerW = kind === 'castle' ? 3.2 : 2.6;
    const runnerLen = kind === 'temple' ? d - 4.8 : d - 3.6;
    const runnerZ = kind === 'temple' ? 1.55 : 0.6;
    addBox(group, runnerW, 0.04, runnerLen, 0, 0.02, runnerZ, rugTrimMat, geos);
    addBox(group, runnerW - 0.45, 0.05, runnerLen - 0.4, 0, 0.025, runnerZ, rugMat, geos);
    if (kind === 'temple' && godId) {
      // Surreal per-god pocket dimension + colossal god statue BEHIND the priest!
      templePocketWorld = buildGodTemplePocketWorld(
        godId as ActiveGodId,
        tavern,
        group,
        geos,
        mats,
        ownedTextures,
      );
    } else {
      // Grand Castle Throne Room banners along north, west & east walls
      for (const bx of [-5.8, -2.6, 2.6, 5.8]) {
        if (Math.abs(bx) < tavern.halfW - 1.2) {
          addBox(group, 1.45, 3.8, 0.1, bx, 4.1, -tavern.halfD + 0.16, rugMat, geos);
          addBox(group, 1.65, 0.18, 0.16, bx, 6.05, -tavern.halfD + 0.18, brassMat, geos);
        }
      }
      for (const bz of [-6.0, 0, 6.0]) {
        if (Math.abs(bz) < tavern.halfD - 1.5) {
          addBox(group, 0.1, 3.4, 1.35, -tavern.halfW + 0.16, 4.1, bz, rugMat, geos);
          addBox(group, 0.1, 3.4, 1.35, tavern.halfW - 0.16, 4.1, bz, rugMat, geos);
        }
      }
      // Marble Audience Rotunda gets a towering rough-textured stained-glass lancet behind the Sovereign Throne
      if (tavern.interiorVariant === 1) {
        const glassTex = createStainedGlassTexture('castle');
        ownedTextures.push(glassTex);
        const glassMat = regMat(new THREE.MeshBasicMaterial({ map: glassTex }));
        const glassGeo = new THREE.PlaneGeometry(3.2, 4.2);
        geos.push(glassGeo);
        const glassMesh = new THREE.Mesh(glassGeo, glassMat);
        glassMesh.position.set(0, 4.7, -tavern.halfD + 0.16);
        glassMesh.frustumCulled = false;
        group.add(glassMesh);
      }
    }
  } else {
    const rw = kind === 'house' ? 3.8 : 5.0;
    const rd = kind === 'house' ? 2.8 : 3.8;
    addBox(group, rw, 0.04, rd, 0, 0.02, 1.0, rugTrimMat, geos);
    addBox(group, rw - 0.45, 0.05, rd - 0.45, 0, 0.025, 1.0, rugMat, geos);
    // Decorative wall tapestries for upscale homes & scholar studies
    if (kind === 'house' && (tavern.interiorVariant === 1 || tavern.interiorVariant === 3)) {
      for (const bx of [-2.4, 2.4]) {
        addBox(group, 1.15, 1.9, 0.08, bx, 2.45, -tavern.halfD + 0.14, rugMat, geos);
        addBox(group, 1.3, 0.12, 0.14, bx, 3.42, -tavern.halfD + 0.16, brassMat, geos);
      }
    }
  }

  // Guildhall heraldic banners on walls
  if (kind === 'guildhall') {
    for (const bx of [-5.2, 5.2]) {
      addBox(group, 1.35, 2.6, 0.08, bx, 2.9, -tavern.halfD + 0.12, rugMat, geos);
      addBox(group, 1.5, 0.16, 0.14, bx, 4.2, -tavern.halfD + 0.14, brassMat, geos);
    }
  }

  // 4. Heavy Iron-Strapped Medieval Oak Door on South Wall (NO immersion-breaking "EXIT TO STREET" plaque!)
  const ex = tavern.exitDoor.x;
  const ez = tavern.halfD - 0.08;
  const oakDoorTexMat = regMat(
    new THREE.MeshLambertMaterial({
      map: textures.townDoorWood,
      color: 0xffffff,
    }),
  );
  addBox(group, 2.45, 3.25, 0.28, ex, 1.62, ez, oakDarkMat, geos);
  addBox(group, 1.92, 2.85, 0.34, ex, 1.42, ez, oakDoorTexMat, geos);
  // Carved timber arch lintel & wrought-iron hanging lantern above doorway
  addBox(group, 2.75, 0.28, 0.42, ex, 3.3, ez - 0.06, oakDarkMat, geos);
  addBox(group, 0.34, 0.42, 0.34, ex, 3.68, ez - 0.26, ironMat, geos);
  addBox(group, 0.22, 0.28, 0.22, ex, 3.68, ez - 0.26, candleGlowMat, geos);
  // Warm woven doormat at threshold
  addBox(group, 1.8, 0.04, 0.95, ex, 0.02, ez - 0.72, oakLightMat, geos);

  // 5. Furnished Interior Obstacles & Props
  for (const ob of tavern.obstacles) {
    if (ob.kind === 'bar') {
      addBox(group, ob.halfW * 2, 1.12, ob.halfD * 1.5, ob.x, 0.56, ob.z, oakDarkMat, geos);
      addBox(group, ob.halfW * 2 + 0.3, 0.14, ob.halfD * 2, ob.x, 1.18, ob.z, oakLightMat, geos);
      addBox(group, ob.halfW * 1.9, 0.08, 0.08, ob.x, 0.24, ob.z + ob.halfD + 0.12, brassMat, geos);
      // Shop-themed wares lined along counter top reflecting the exact goods sold inside
      if (kind === 'apothecary') {
        const pMats = [potionRedMat, potionGreenMat, potionBlueMat, potionAmberMat];
        let pi = 0;
        for (let mx = ob.x - ob.halfW + 0.65; mx <= ob.x + ob.halfW - 0.65; mx += 0.72) {
          if (Math.abs(mx - ob.x) < 0.75) continue;
          addBox(group, 0.17, 0.36, 0.17, mx, 1.42, ob.z + 0.08, pMats[pi % pMats.length], geos);
          addBox(group, 0.07, 0.08, 0.07, mx, 1.64, ob.z + 0.08, oakLightMat, geos);
          pi++;
        }
        // Stone mortar & pestle at end of apothecary counter
        addBox(group, 0.34, 0.22, 0.34, ob.x + ob.halfW - 0.45, 1.35, ob.z + 0.1, stoneMat, geos);
      } else if (kind === 'arcane') {
        // Keep the entire center of the keeper's counter completely bare and unobstructed;
        // place only low flat spell grimoires neatly at the far left and right flanks.
        for (const side of [-1, 1]) {
          const mx = ob.x + side * (ob.halfW - 0.52);
          addBox(group, 0.52, 0.1, 0.38, mx, 1.3, ob.z + 0.08, potionBlueMat, geos);
          addBox(group, 0.44, 0.03, 0.32, mx, 1.36, ob.z + 0.08, parchmentMat, geos);
        }
      } else if (kind === 'armoury') {
        // Forged daggers, broadswords & iron helm kept clear of the center keeper sightline
        for (let mx = ob.x - ob.halfW + 0.85; mx <= ob.x + ob.halfW - 0.85; mx += 1.35) {
          addBox(group, 0.92, 0.06, 0.18, mx, 1.29, ob.z + 0.06, steelMat, geos);
          addBox(group, 0.12, 0.08, 0.36, mx - 0.34, 1.3, ob.z + 0.06, brassMat, geos);
        }
        addBox(group, 0.38, 0.4, 0.38, ob.x + ob.halfW - 0.52, 1.45, ob.z + 0.04, steelMat, geos);
      } else if (kind === 'pawn' || kind === 'general') {
        // Velvet curio tray with gleaming rings/gems + traveling packs & brass lanterns
        addBox(group, 1.25, 0.07, 0.56, ob.x - 0.7, 1.28, ob.z + 0.08, rugMat, geos);
        const curioMats = [brassMat, potionAmberMat, steelMat, potionBlueMat, potionRedMat];
        let ci = 0;
        for (let mx = ob.x - 1.15; mx <= ob.x - 0.25; mx += 0.28) {
          addBox(group, 0.14, 0.14, 0.14, mx, 1.38, ob.z + 0.08, curioMats[ci++ % curioMats.length], geos);
        }
        addBox(group, 0.52, 0.36, 0.44, ob.x + 0.85, 1.42, ob.z + 0.08, oakMidMat, geos);
        addBox(group, 0.24, 0.38, 0.24, ob.x + 1.55, 1.44, ob.z + 0.08, candleGlowMat, geos);
      } else {
        for (let mx = ob.x - ob.halfW + 0.8; mx <= ob.x + ob.halfW - 0.8; mx += 1.45) {
          addBox(group, 0.18, 0.28, 0.18, mx, 1.38, ob.z + 0.12, brassMat, geos);
        }
      }
      // Flanking low side stock shelves behind the counter (populated with varied 3D curios!)
      const backShelfZ = -tavern.halfD + 0.32;
      const sideShelfW = Math.max(1.2, ob.halfW * 0.62);
      let bItemIdx = 0;
      for (const side of [-1, 1]) {
        const sx = ob.x + side * Math.max(1.85, ob.halfW * 0.72);
        if (Math.abs(sx) + sideShelfW * 0.5 > tavern.halfW - 0.4) continue;
        addBox(group, sideShelfW, 1.85, 0.12, sx, 0.92, -tavern.halfD + 0.1, oakDarkMat, geos);
        addBox(group, 0.1, 1.85, 0.42, sx - sideShelfW * 0.5 + 0.05, 0.92, backShelfZ, oakDarkMat, geos);
        addBox(group, 0.1, 1.85, 0.42, sx + sideShelfW * 0.5 - 0.05, 0.92, backShelfZ, oakDarkMat, geos);
        for (const py of [0.95, 1.62]) {
          addBox(group, sideShelfW - 0.1, 0.09, 0.44, sx, py, backShelfZ, oakLightMat, geos);
          const plankTop = py + 0.045;
          for (let s = 0; s < 3; s++) {
            const frac = -0.34 + s * 0.34;
            const bx = sx + frac * (sideShelfW - 0.28);
            const curioKind = selectShelfCurioKind(kind, bItemIdx, roomSeed + 53);
            const curio = buildShelfCurio3D(curioKind, bItemIdx + roomSeed, shelfCurioMats, geos);
            curio.position.set(bx, plankTop, backShelfZ + 0.04);
            group.add(curio);
            bItemIdx++;
          }
        }
      }
    } else if (ob.kind === 'barrel') {
      const bGeo = new THREE.CylinderGeometry(0.48, 0.48, 1.12, 8);
      geos.push(bGeo);
      const offsets: [number, number, number][] =
        ob.halfW > 0.9
          ? [
              [ob.x - 0.35, 0.56, ob.z - 0.55],
              [ob.x + 0.42, 0.56, ob.z - 0.45],
              [ob.x - 0.1, 0.56, ob.z + 0.5],
              [ob.x + 0.05, 1.68, ob.z - 0.2],
            ]
          : [[ob.x, 0.56, ob.z]];
      for (const [bx, by, bz] of offsets) {
        const barrel = new THREE.Mesh(bGeo, oakMidMat);
        barrel.position.set(bx, by, bz);
        barrel.frustumCulled = false;
        group.add(barrel);
      }
    } else if (ob.kind === 'hearth' || ob.kind === 'forge') {
      const isForge = ob.kind === 'forge';
      const facing =
        ob.facing ??
        (ob.halfW > ob.halfD ? (ob.z <= 0 ? 'S' : 'N') : ob.x <= 0 ? 'E' : 'W');
      const isNS = facing === 'N' || facing === 'S';
      const spanW = isNS ? ob.halfW * 1.85 : ob.halfD * 1.85;
      const depth = Math.min(1.4, (isNS ? ob.halfD : ob.halfW) * 1.75);
      const fp = buildFireplace3D(
        ob.x,
        ob.z,
        spanW,
        depth,
        h,
        facing,
        isForge,
        {
          stoneMat: fireplaceStoneMat,
          oakDarkMat: fireplaceOakDarkMat,
          oakMidMat: fireplaceOakMidMat,
          ironMat: fireplaceIronMat,
          brassMat: fireplaceBrassMat,
          emberMat,
          candleGlowMat,
          sootMat,
          flameOuterMat,
          flameInnerMat,
        },
        geos,
        roomSeed + fireplaces3D.length * 13,
      );
      group.add(fp.group);
      fireplaces3D.push(fp);
    } else if (ob.kind === 'anvil') {
      // Heavy oak stump + cast-iron blacksmith anvil
      const stumpGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.62, 8);
      geos.push(stumpGeo);
      const stump = new THREE.Mesh(stumpGeo, oakDarkMat);
      stump.position.set(ob.x, 0.31, ob.z);
      stump.frustumCulled = false;
      group.add(stump);
      addBox(group, 0.54, 0.24, 0.88, ob.x, 0.72, ob.z, ironMat, geos);
      addBox(group, 0.4, 0.26, 1.15, ob.x, 0.94, ob.z, ironMat, geos);
    } else if (ob.kind === 'rack') {
      // Weapon & Shield Rack — oriented inward so all weapons & shields face the shopper (local +Z = room interior)
      const orient = computeRackOrientation(ob);
      const { span, depth, yaw } = orient;
      const rackGroup = new THREE.Group();
      rackGroup.position.set(ob.x, 0, ob.z);
      rackGroup.rotation.y = yaw;

      // Heavy timber base plinth
      addBox(rackGroup, span, 0.2, depth, 0, 0.1, 0, oakDarkMat, geos);
      // Backing board pushed cleanly to the wall-facing (-Z) side so the display faces inward (+Z)
      const backZ = -(depth * 0.5 - 0.11);
      addBox(rackGroup, span, 2.12, 0.14, 0, 1.16, backZ, oakMidMat, geos);
      // Flanking wooden side posts, top crown beam, and horizontal iron-pegged weapon rest rails
      addBox(rackGroup, 0.14, 2.24, depth * 0.52, -(span * 0.5 - 0.07), 1.12, backZ + depth * 0.18, oakDarkMat, geos);
      addBox(rackGroup, 0.14, 2.24, depth * 0.52, span * 0.5 - 0.07, 1.12, backZ + depth * 0.18, oakDarkMat, geos);
      addBox(rackGroup, span + 0.08, 0.14, depth * 0.44, 0, 2.24, backZ + depth * 0.14, oakDarkMat, geos);
      addBox(rackGroup, span - 0.14, 0.08, 0.12, 0, 0.72, backZ + 0.14, oakDarkMat, geos);
      addBox(rackGroup, span - 0.14, 0.08, 0.12, 0, 1.66, backZ + 0.14, oakDarkMat, geos);

      // Gleaming steel swords, battleaxes, spears & heraldic shields mounted strictly on the front (+Z) side
      const frontZ = backZ + 0.22;
      const slots = Math.max(3, Math.min(5, Math.round(span / 0.78)));
      for (let s = 0; s < slots; s++) {
        const t = slots <= 1 ? 0 : -0.38 + (s / (slots - 1)) * 0.76;
        const sx = t * span;
        // Iron mounting pegs protruding toward shopper
        addBox(rackGroup, 0.05, 0.05, 0.16, sx, 0.72, backZ + 0.14, ironMat, geos);
        addBox(rackGroup, 0.05, 0.05, 0.16, sx, 1.66, backZ + 0.14, ironMat, geos);

        const variant = s % 4;
        if (variant === 0) {
          // Broadsword facing shopper (wide blade & wide brass crossguard parallel to rack span)
          addBox(rackGroup, 0.11, 1.16, 0.04, sx, 1.44, frontZ, steelMat, geos);
          addBox(rackGroup, 0.04, 1.06, 0.06, sx, 1.42, frontZ + 0.015, brassMat, geos);
          addBox(rackGroup, 0.42, 0.08, 0.09, sx, 0.86, frontZ + 0.01, brassMat, geos);
          addBox(rackGroup, 0.07, 0.3, 0.07, sx, 0.68, frontZ, oakDarkMat, geos);
          addBox(rackGroup, 0.12, 0.1, 0.1, sx, 0.51, frontZ, brassMat, geos);
        } else if (variant === 1) {
          // Heraldic kite shield facing shopper (+Z) with brass cross-band and projecting boss
          addBox(rackGroup, 0.54, 0.78, 0.08, sx, 1.32, frontZ + 0.02, rugMat, geos);
          addBox(rackGroup, 0.58, 0.09, 0.1, sx, 1.32, frontZ + 0.04, brassMat, geos);
          addBox(rackGroup, 0.09, 0.82, 0.1, sx, 1.32, frontZ + 0.04, brassMat, geos);
          addBox(rackGroup, 0.18, 0.18, 0.1, sx, 1.32, frontZ + 0.07, steelMat, geos);
        } else if (variant === 2) {
          // Twin-bladed bearded battleaxe facing shopper (broad crescent blades flaring along X)
          addBox(rackGroup, 0.07, 1.56, 0.07, sx, 1.16, frontZ, oakDarkMat, geos);
          addBox(rackGroup, 0.48, 0.38, 0.05, sx, 1.68, frontZ + 0.02, steelMat, geos);
          addBox(rackGroup, 0.14, 0.16, 0.1, sx, 1.68, frontZ + 0.03, brassMat, geos);
          addBox(rackGroup, 0.1, 0.18, 0.06, sx, 1.96, frontZ + 0.01, steelMat, geos);
        } else {
          // Claymore greatsword with angled brass guard facing shopper
          addBox(rackGroup, 0.13, 1.36, 0.045, sx, 1.48, frontZ, steelMat, geos);
          addBox(rackGroup, 0.48, 0.08, 0.09, sx, 0.82, frontZ + 0.01, brassMat, geos);
          addBox(rackGroup, 0.075, 0.34, 0.075, sx, 0.62, frontZ, oakDarkMat, geos);
          addBox(rackGroup, 0.13, 0.11, 0.11, sx, 0.44, frontZ, brassMat, geos);
        }
      }
      group.add(rackGroup);
    } else if (ob.kind === 'shelf') {
      // Open-front wooden apothecary / grimoire bookcase with every bottle & tome seated flush on its plank
      const layout = computeShelfItemPlacements(ob);
      const { sw, sd, wideX, frontSign, plankYs, plankThickness, items } = layout;
      // Thin back panel flush against wall side
      if (wideX) {
        addBox(group, sw, 2.8, 0.12, ob.x, 1.4, ob.z - frontSign * (sd * 0.5 - 0.06), oakDarkMat, geos);
        // Left & right side uprights
        addBox(group, 0.12, 2.8, sd, ob.x - (sw * 0.5 - 0.06), 1.4, ob.z, oakDarkMat, geos);
        addBox(group, 0.12, 2.8, sd, ob.x + (sw * 0.5 - 0.06), 1.4, ob.z, oakDarkMat, geos);
      } else {
        addBox(group, 0.12, 2.8, sd, ob.x - frontSign * (sw * 0.5 - 0.06), 1.4, ob.z, oakDarkMat, geos);
        // North & south side uprights
        addBox(group, sw, 2.8, 0.12, ob.x, 1.4, ob.z - (sd * 0.5 - 0.06), oakDarkMat, geos);
        addBox(group, sw, 2.8, 0.12, ob.x, 1.4, ob.z + (sd * 0.5 - 0.06), oakDarkMat, geos);
      }
      // Top crown cap & bottom plinth
      addBox(group, sw + 0.06, 0.12, sd + 0.06, ob.x, 2.74, ob.z, oakDarkMat, geos);
      addBox(group, sw, 0.14, sd, ob.x, 0.07, ob.z, oakDarkMat, geos);

      // Horizontal wooden shelf planks
      for (const ly of plankYs) {
        addBox(
          group,
          wideX ? sw - 0.16 : sw - 0.08,
          plankThickness,
          wideX ? sd - 0.08 : sd - 0.16,
          ob.x,
          ly,
          ob.z,
          oakLightMat,
          geos,
        );
      }

      // Diverse multi-part 3D curios resting flush ON TOP of each shelf plank!
      // (hourglasses, books, scrolls, chalices, tankards, skulls, amphorae, astrolabes, herbs, lanterns, crystals, flasks)
      const curioYaw = wideX ? (frontSign > 0 ? 0 : Math.PI) : frontSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const curioKind = selectShelfCurioKind(kind, i, roomSeed + Math.round(ob.x * 11 + ob.z * 7));
        const curio = buildShelfCurio3D(curioKind, it.colorIndex + roomSeed, shelfCurioMats, geos);
        curio.position.set(it.x, it.plankTopY, it.z);
        curio.rotation.y = curioYaw;
        group.add(curio);
      }
    } else if (ob.kind === 'crystal') {
      // Arcane Glowing Crystal Pedestal
      addBox(group, 0.9, 1.15, 0.9, ob.x, 0.58, ob.z, marbleMat, geos);
      addBox(group, 1.05, 0.16, 1.05, ob.x, 1.18, ob.z, brassMat, geos);
      const cGeo = new THREE.OctahedronGeometry(0.42, 0);
      geos.push(cGeo);
      const crystal = new THREE.Mesh(cGeo, crystalMat);
      crystal.position.set(ob.x, 1.82, ob.z);
      crystal.frustumCulled = false;
      group.add(crystal);
    } else if (ob.kind === 'cauldron') {
      // Bubbling Alchemist Cauldron
      const cGeo = new THREE.CylinderGeometry(0.72, 0.56, 0.85, 10);
      geos.push(cGeo);
      const pot = new THREE.Mesh(cGeo, ironMat);
      pot.position.set(ob.x, 0.52, ob.z);
      pot.frustumCulled = false;
      group.add(pot);
      addBox(group, 1.0, 0.14, 1.0, ob.x, 0.96, ob.z, potionGreenMat, geos);
      addBox(group, 0.85, 0.12, 0.85, ob.x, 0.08, ob.z, emberMat, geos);
    } else if (ob.kind === 'crate') {
      // Stacked Merchant Supply Crates
      addBox(group, ob.halfW * 1.6, 1.05, ob.halfD * 1.5, ob.x, 0.52, ob.z, oakMidMat, geos);
      addBox(group, ob.halfW * 1.1, 0.78, ob.halfD * 1.05, ob.x + 0.12, 1.42, ob.z - 0.1, oakLightMat, geos);
    } else if (ob.kind === 'altar') {
      // Solemn low carved-stone sanctuary altar counter (height ~0.88m) — keeps the High Priest
      // standing behind it unobstructed with the 3D carved stone god effigy rising behind them
      addBox(group, ob.halfW * 2.06, 0.14, ob.halfD * 2.1, ob.x, 0.07, ob.z, stoneMat, geos);
      addBox(group, ob.halfW * 1.9, 0.62, ob.halfD * 1.7, ob.x, 0.45, ob.z, marbleMat, geos);
      addBox(group, ob.halfW * 2.04, 0.11, ob.halfD * 1.96, ob.x, 0.82, ob.z, stoneMat, geos);
      // Carved bronze relief trim along the front face of the stone altar
      addBox(group, ob.halfW * 1.65, 0.1, 0.06, ob.x, 0.46, ob.z + ob.halfD * 0.87, templeTrimMat, geos);
      // Woven sanctuary cloth runner in center of altar top
      addBox(group, 1.05, 0.03, ob.halfD * 1.98, ob.x, 0.89, ob.z, rugMat, geos);
      // Raised stone sanctuary step behind the altar where the High Priest stands
      addBox(group, 2.4, 0.22, 1.25, ob.x, 0.11, ob.z - 1.2, stoneMat, geos);
      // Low flanking brass candlesticks at far outer edges (never blocking center priest)
      for (const cx of [-ob.halfW + 0.34, ob.halfW - 0.34]) {
        addBox(group, 0.16, 0.18, 0.16, ob.x + cx, 0.96, ob.z, brassMat, geos);
        addBox(group, 0.09, 0.12, 0.09, ob.x + cx, 1.11, ob.z, candleGlowMat, geos);
      }
    } else if (ob.kind === 'pew') {
      // Carved Dark Oak Sanctuary Pew
      addBox(group, ob.halfW * 1.9, 0.14, ob.halfD * 1.5, ob.x, 0.52, ob.z, oakMidMat, geos);
      addBox(group, ob.halfW * 1.9, 0.58, 0.14, ob.x, 0.82, ob.z + ob.halfD * 0.65, oakDarkMat, geos);
      addBox(group, 0.16, 0.52, ob.halfD * 1.5, ob.x - ob.halfW * 0.85, 0.26, ob.z, oakDarkMat, geos);
      addBox(group, 0.16, 0.52, ob.halfD * 1.5, ob.x + ob.halfW * 0.85, 0.26, ob.z, oakDarkMat, geos);
    } else if (ob.kind === 'bed') {
      // Cozy Cottage Oak Bed oriented cleanly from its backing wall INTO the open room
      const facing =
        ob.facing ??
        (ob.halfD > ob.halfW ? (ob.z <= 0 ? 'S' : 'N') : ob.x <= 0 ? 'E' : 'W');
      // Base frame + wool blanket
      addBox(group, ob.halfW * 1.88, 0.52, ob.halfD * 1.88, ob.x, 0.26, ob.z, oakDarkMat, geos);
      addBox(group, ob.halfW * 1.74, 0.28, ob.halfD * 1.74, ob.x, 0.66, ob.z, blanketMat, geos);
      if (facing === 'S' || facing === 'N') {
        // Headboard sits on the backing Z wall; foot points toward open room (+Z for 'S', -Z for 'N')
        const headSign = facing === 'S' ? -1 : 1;
        addBox(group, ob.halfW * 1.38, 0.22, 0.62, ob.x, 0.86, ob.z + headSign * ob.halfD * 0.56, pillowMat, geos);
        addBox(group, ob.halfW * 1.9, 1.38, 0.18, ob.x, 0.69, ob.z + headSign * ob.halfD * 0.9, oakDarkMat, geos);
        // Low oak footboard on the room-facing end
        addBox(group, ob.halfW * 1.86, 0.72, 0.14, ob.x, 0.36, ob.z - headSign * ob.halfD * 0.9, oakMidMat, geos);
      } else {
        // Headboard sits on the backing X wall; foot points toward open room (+X for 'E', -X for 'W')
        const headSign = facing === 'E' ? -1 : 1;
        addBox(group, 0.62, 0.22, ob.halfD * 1.38, ob.x + headSign * ob.halfW * 0.56, 0.86, ob.z, pillowMat, geos);
        addBox(group, 0.18, 1.38, ob.halfD * 1.9, ob.x + headSign * ob.halfW * 0.9, 0.69, ob.z, oakDarkMat, geos);
        // Low oak footboard on the room-facing end
        addBox(group, 0.14, 0.72, ob.halfD * 1.86, ob.x - headSign * ob.halfW * 0.9, 0.36, ob.z, oakMidMat, geos);
      }
    } else if (ob.kind === 'wartable') {
      // Grand Guildhall War Table with Continent Map Parchment & Candles
      addBox(group, ob.halfW * 1.9, 0.16, ob.halfD * 1.8, ob.x, 0.96, ob.z, oakLightMat, geos);
      addBox(group, ob.halfW * 1.55, 0.9, ob.halfD * 1.3, ob.x, 0.45, ob.z, oakDarkMat, geos);
      addBox(group, ob.halfW * 1.45, 0.04, ob.halfD * 1.25, ob.x, 1.06, ob.z, parchmentMat, geos);
      addBox(group, 0.14, 0.28, 0.14, ob.x - 1.5, 1.18, ob.z - 0.6, candleGlowMat, geos);
      addBox(group, 0.14, 0.28, 0.14, ob.x + 1.5, 1.18, ob.z + 0.6, candleGlowMat, geos);
    } else if (ob.kind === 'table') {
      // Chunky King's Field III cross-braced trestle oak table (X-legs + heavy plank top + high-back chair!)
      const tw = ob.halfW * 1.78;
      const td = ob.halfD * 1.48;
      addBox(group, tw, 0.14, td, ob.x, 0.94, ob.z, oakLightMat, geos);
      addBox(group, tw * 0.9, 0.1, td * 0.84, ob.x, 0.84, ob.z, oakDarkMat, geos);
      for (const sx of [-1, 1]) {
        const lx = ob.x + sx * (tw * 0.34);
        const legA = addBox(group, 0.15, 1.04, 0.15, lx, 0.46, ob.z, oakDarkMat, geos);
        legA.rotation.x = 0.42;
        const legB = addBox(group, 0.15, 1.04, 0.15, lx, 0.46, ob.z, oakDarkMat, geos);
        legB.rotation.x = -0.42;
      }
      // Horizontal floor stretcher beam tying the two X-trestles together
      addBox(group, tw * 0.72, 0.12, 0.14, ob.x, 0.34, ob.z, oakMidMat, geos);
      // Carved high-back wooden chairs tucked beside table
      for (const sz of [-1, 1]) {
        if (kind !== 'tavern' && sz > 0) continue;
        const cz = ob.z + sz * (ob.halfD * 0.92);
        addBox(group, 0.56, 0.09, 0.52, ob.x, 0.5, cz, oakMidMat, geos);
        addBox(group, 0.52, 0.74, 0.1, ob.x, 0.88, cz + sz * 0.22, oakDarkMat, geos);
        for (const cx of [-0.22, 0.22]) {
          addBox(group, 0.09, 0.5, 0.09, ob.x + cx, 0.25, cz - sz * 0.18, oakDarkMat, geos);
          addBox(group, 0.09, 0.5, 0.09, ob.x + cx, 0.25, cz + sz * 0.18, oakDarkMat, geos);
        }
      }
      addBox(group, 0.12, 0.26, 0.12, ob.x, 1.14, ob.z, candleGlowMat, geos);
      addBox(group, 0.16, 0.22, 0.16, ob.x + 0.45, 1.12, ob.z - 0.2, brassMat, geos);
    } else if (ob.kind === 'dais') {
      // Raised Royal Stone Dais with Rough-Textured Roleplaying Stair Treads (textures.stairTreadColor)!
      const roughStairMat = regMat(
        new THREE.MeshLambertMaterial({ map: textures.stairTreadColor, color: 0xe6dcc8 }),
      );
      // Lower step apron with rough stair texture
      addBox(group, ob.halfW * 2.15, 0.24, ob.halfD * 2.15, ob.x, 0.12, ob.z + 0.35, roughStairMat, geos);
      // Upper dais stone deck
      addBox(group, ob.halfW * 1.9, 0.36, ob.halfD * 1.75, ob.x, 0.4, ob.z - 0.1, stoneMat, geos);
      // Front rough-textured roleplaying staircase leading up onto the dais
      addBox(group, 3.6, 0.18, 0.65, ob.x, 0.1, ob.z + ob.halfD + 0.52, roughStairMat, geos);
      addBox(group, 3.6, 0.32, 0.58, ob.x, 0.24, ob.z + ob.halfD + 0.02, roughStairMat, geos);
      addBox(group, 3.6, 0.48, 0.54, ob.x, 0.34, ob.z + ob.halfD - 0.42, roughStairMat, geos);
      // Crimson royal dais carpet
      addBox(group, ob.halfW * 1.35, 0.05, ob.halfD * 1.45, ob.x, 0.6, ob.z - 0.05, rugMat, geos);
    } else if (ob.kind === 'throne') {
      // Towering Gilded Crimson Royal Throne atop the dais
      const baseY = 0.58;
      addBox(group, 1.85, 0.72, 1.45, ob.x, baseY + 0.36, ob.z, oakDarkMat, geos);
      addBox(group, 1.45, 0.22, 1.18, ob.x, baseY + 0.78, ob.z + 0.06, rugMat, geos);
      addBox(group, 1.75, 2.75, 0.34, ob.x, baseY + 1.82, ob.z - 0.54, oakDarkMat, geos);
      addBox(group, 1.25, 2.2, 0.12, ob.x, baseY + 1.78, ob.z - 0.34, rugMat, geos);
      addBox(group, 1.92, 0.36, 0.42, ob.x, baseY + 3.22, ob.z - 0.54, brassMat, geos);
      // Armrests & brass finials
      addBox(group, 0.24, 0.52, 1.32, ob.x - 0.84, baseY + 0.96, ob.z, brassMat, geos);
      addBox(group, 0.24, 0.52, 1.32, ob.x + 0.84, baseY + 0.96, ob.z, brassMat, geos);
    } else if (ob.kind === 'pillar') {
      addBox(
        group,
        kind === 'castle' ? 0.82 : 0.56,
        h,
        kind === 'castle' ? 0.82 : 0.56,
        ob.x,
        h * 0.5,
        ob.z,
        kind === 'temple' ? marbleMat : kind === 'castle' ? stoneMat : oakDarkMat,
        geos,
      );
      addBox(group, kind === 'castle' ? 1.12 : 0.78, 0.42, kind === 'castle' ? 1.12 : 0.78, ob.x, 0.21, ob.z, stoneMat, geos);
    }
  }

  // 6. Hanging Wrought-Iron & Brass Candle Chandeliers + Wall Torch Sconces + Shop Overhead Dressing
  const interiorAnimItems: { obj: THREE.Object3D; spinY?: number; bobAmp?: number; baseY?: number; phase: number }[] = [];
  for (const ch of tavern.chandeliers) {
    const chainLen = kind === 'temple' ? 1.85 : 1.0;
    addBox(group, 0.1, chainLen, 0.1, ch.x, h - chainLen * 0.5, ch.z, kind === 'temple' ? ironMat : oakDarkMat, geos);
    const ringY = h - chainLen - 0.05;
    addBox(group, 1.65, 0.12, 0.16, ch.x, ringY, ch.z, kind === 'temple' ? ironMat : brassMat, geos);
    addBox(group, 0.16, 0.12, 1.65, ch.x, ringY, ch.z, kind === 'temple' ? ironMat : brassMat, geos);
    for (const [ox, oz] of [[-0.74, 0], [0.74, 0], [0, -0.74], [0, 0.74]]) {
      addBox(group, 0.12, 0.26, 0.12, ch.x + ox, ringY + 0.19, ch.z + oz, candleGlowMat, geos);
    }
  }

  // Wrought-iron wall torch sconces along east & west walls (warm King's Field III depth)
  const sconceYs = Math.min(h - 1.25, 2.65);
  const sconceZs = kind === 'house' ? [-1.8, 1.8] : [-tavern.halfD + 2.6, 0.4, tavern.halfD - 2.6];
  for (const sz of sconceZs) {
    if (Math.abs(sz) > tavern.halfD - 1.2) continue;
    for (const sx of [-1, 1]) {
      const wx = sx * (tavern.halfW - 0.16);
      addBox(group, 0.14, 0.38, 0.14, wx, sconceYs, sz, ironMat, geos);
      addBox(group, 0.32, 0.08, 0.1, wx - sx * 0.16, sconceYs + 0.06, sz, ironMat, geos);
      addBox(group, 0.1, 0.28, 0.1, wx - sx * 0.28, sconceYs + 0.2, sz, oakDarkMat, geos);
      const fl = addBox(group, 0.11, 0.18, 0.11, wx - sx * 0.28, sconceYs + 0.4, sz, candleGlowMat, geos);
      interiorAnimItems.push({ obj: fl, bobAmp: 0.015, baseY: sconceYs + 0.4, phase: sz + sx * 2 });
    }
  }

  // Shop-specific overhead & wall-mounted atmospheric props (zero floor obstruction!)
  if (kind === 'arcane') {
    // Overhead suspended brass astrolabe armillary gently turning above the open nave
    const astroGroup = new THREE.Group();
    astroGroup.position.set(0, h - 1.35, -0.4);
    const r1Geo = new THREE.TorusGeometry(1.1, 0.045, 6, 16);
    const r2Geo = new THREE.TorusGeometry(0.78, 0.04, 6, 14);
    const coreGeo = new THREE.OctahedronGeometry(0.24, 0);
    geos.push(r1Geo, r2Geo, coreGeo);
    const r1 = new THREE.Mesh(r1Geo, brassMat);
    r1.rotation.x = 0.55;
    const r2 = new THREE.Mesh(r2Geo, ironMat);
    r2.rotation.y = 0.8;
    r2.rotation.x = -0.45;
    const core = new THREE.Mesh(coreGeo, crystalMat);
    astroGroup.add(r1, r2, core);
    group.add(astroGroup);
    interiorAnimItems.push({ obj: astroGroup, spinY: 0.35, phase: 0 });
  } else if (kind === 'apothecary') {
    // Hanging bundles of dried herbs & suspended amber glass flasks along ceiling rafters
    for (let i = -2; i <= 2; i++) {
      const hx = i * 2.1;
      const hz = -1.1 + (i % 2) * 1.4;
      addBox(group, 0.04, 0.72, 0.04, hx, h - 0.52, hz, oakDarkMat, geos);
      const herb = addBox(group, 0.28, 0.42, 0.28, hx, h - 0.96, hz, i % 2 === 0 ? potionGreenMat : potionAmberMat, geos);
      herb.rotation.y = i * 0.6;
    }
  } else if (kind === 'armoury' || kind === 'guildhall') {
    // Wall-mounted heraldic iron shields & crossed broadswords flanking the north wall
    for (const sx of [-1, 1]) {
      const mx = sx * Math.min(tavern.halfW - 2.1, 4.2);
      const mz = -tavern.halfD + 0.16;
      addBox(group, 0.9, 1.15, 0.12, mx, 2.75, mz, rugMat, geos);
      addBox(group, 0.96, 0.12, 0.14, mx, 2.75, mz + 0.02, brassMat, geos);
      const sw1 = addBox(group, 0.1, 1.55, 0.06, mx, 2.75, mz - 0.02, steelMat, geos);
      sw1.rotation.z = 0.62;
      const sw2 = addBox(group, 0.1, 1.55, 0.06, mx, 2.75, mz - 0.02, steelMat, geos);
      sw2.rotation.z = -0.62;
    }
  } else if (kind === 'tavern' || kind === 'general' || kind === 'pawn') {
    // Wall-mounted tavern tapestry pennants & high wooden storage rafters with hanging brass lanterns
    for (const sx of [-1, 1]) {
      const mx = sx * Math.min(tavern.halfW - 2.2, 4.1);
      addBox(group, 1.05, 1.9, 0.08, mx, 2.85, -tavern.halfD + 0.14, rugMat, geos);
      addBox(group, 1.22, 0.12, 0.14, mx, 3.82, -tavern.halfD + 0.16, brassMat, geos);
    }
  }

  if (!isSoftwareGl) {
    const fireColor = templePal
      ? templePal.primaryLightHex
      : kind === 'arcane'
        ? 0x99b8ff
        : 0xff9c42;
    const fireLight = new THREE.PointLight(fireColor, templePal ? 4.2 : 2.4, templePal ? 24 : 16, 1.4);
    fireLight.position.set(
      templePal ? 0 : tavern.hearthPos.x + 1.2,
      templePal ? 3.2 : 1.8,
      templePal ? -tavern.halfD + 2.2 : tavern.hearthPos.z,
    );
    group.add(fireLight);

    const counterLight = new THREE.PointLight(
      templePal ? templePal.counterLightHex : 0xffd280,
      templePal ? 2.6 : 1.8,
      templePal ? 18 : 14,
      1.4,
    );
    counterLight.position.set(tavern.barPos.x, 3.2, tavern.barPos.z + 0.8);
    group.add(counterLight);
  }

  // 7. Keeper, Priest, Merchant, Sovereign Ruler, Court Jester & Patron/Resident PSX Low-Poly 3D Faceless Models
  const patronRigs: BuiltTavern['patronRigs'] = [];
  for (const p of tavern.patrons) {
    let preset;
    if (p.spriteRole === 'ruler') {
      preset = resolveCourtPreset('ruler', p.gender);
    } else if (p.spriteRole === 'jester') {
      preset = resolveCourtPreset('jester', p.gender);
    } else if (p.isInnkeeper || p.spriteRole === 'guard' || p.spriteRole === 'sage' || p.spriteRole === 'priest' || p.spriteRole === 'guildmaster' || p.spriteRole === 'merchant') {
      const roleKey: TownNpcRole = p.spriteRole ?? 'innkeeper';
      preset = resolveTownNpcPreset(roleKey, p.gender);
    } else {
      preset = resolveCitizenPreset(p.variant, false);
    }
    const rig = buildPsxHumanoidRig(preset);
    const standY = p.isInnkeeper ? p.y + 0.34 : p.y;
    rig.group.position.set(p.x, standY, p.z);
    rig.group.rotation.y = p.facingYaw;
    group.add(rig.group);
    patronRigs.push({
      id: p.id,
      rig,
      baseY: standY,
      phase: p.animPhase,
      x: p.x,
      z: p.z,
      defaultYaw: p.facingYaw,
    });
  }

  const combinedUpdate = (timeSec: number) => {
    templePocketWorld?.update(timeSec);
    for (const fp of fireplaces3D) {
      fp.update(timeSec);
    }
    for (const item of interiorAnimItems) {
      if (item.spinY) {
        item.obj.rotation.y = timeSec * item.spinY;
      }
      if (item.bobAmp && item.baseY !== undefined) {
        const flick = 0.86 + Math.sin(timeSec * 8.2 + item.phase) * 0.16;
        item.obj.scale.set(flick, flick * 1.15, flick);
        item.obj.position.y = item.baseY + Math.sin(timeSec * 6.0 + item.phase) * item.bobAmp;
      }
    }
  };

  return {
    group,
    hearthFlames,
    patronRigs,
    update: combinedUpdate,
    dispose: () => {
      for (const pr of patronRigs) pr.rig.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of ownedTextures) t.dispose();
    },
  };
}
