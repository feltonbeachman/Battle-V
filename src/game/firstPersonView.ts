import { getItemDef } from './content';
import { getMeldedSlotsForForm } from './gearPenalties';
import type {
  ItemDef,
  PlayerState,
  SwingKind,
  TalismanFormId,
  WeaponClass,
  WeaponElement,
  WeaponModel,
} from './types';

export type ShieldShape =
  | 'buckler'
  | 'mirrorBuckler'
  | 'kite'
  | 'tower'
  | 'pavise'
  | 'dragon'
  | 'gong';

export type ShieldEmblem =
  | 'runes'
  | 'mirror'
  | 'steelRidge'
  | 'resistQuarter'
  | 'fortressBands'
  | 'holySunburst'
  | 'abbeyCross'
  | 'dragonScales'
  | 'gongRings';

export interface ShieldVisualProfile {
  shape: ShieldShape;
  emblem: ShieldEmblem;
  primaryColor: string;
  secondaryColor: string;
  trimColor: string;
  bossColor: string;
  glowColor?: string;
  isRound: boolean;
  isLarge: boolean;
}

export type FirstPersonWeaponArchetype =
  | 'dagger'
  | 'kris'
  | 'shortSword'
  | 'rapier'
  | 'scimitar'
  | 'longsword'
  | 'katana'
  | 'zweihander'
  | 'flamberge'
  | 'voidReaver'
  | 'handAxe'
  | 'warAxe'
  | 'battleaxe'
  | 'dragonboneCleaver'
  | 'club'
  | 'mace'
  | 'morningstar'
  | 'flail'
  | 'whip'
  | 'warhammer'
  | 'spear'
  | 'trident'
  | 'halberd'
  | 'bardiche'
  | 'glaive'
  | 'scythe'
  | 'staff'
  | 'lajatang'
  | 'astralScepter'
  | 'sling'
  | 'bow'
  | 'greatbow'
  | 'handCannon'
  | 'crossbow'
  | 'repeatingArbalest';

export interface WeaponVisualProfile {
  archetype: FirstPersonWeaponArchetype;
  /** Cutting/striking edge orientation: -1 = faces LEFT/inward toward crosshair, 0 = symmetric/forward */
  bladeFacing: -1 | 0;
  twoHanded: boolean;
  metalMain: string;
  metalEdge: string;
  metalDark: string;
  accentColor: string;
  haftColor: string;
  glowColor?: string;
  element: WeaponElement;
}

// Clean, bold retro-cartoon weapon palettes
const ELEMENT_PALETTES: Record<
  WeaponElement,
  { main: string; edge: string; dark: string; accent: string; glow?: string }
> = {
  iron: { main: '#b8c4d4', edge: '#eef4fc', dark: '#5e6b7a', accent: '#d9a441' },
  fire: { main: '#f97316', edge: '#fef08a', dark: '#9a3412', accent: '#fbbf24', glow: '#fb923c' },
  frost: { main: '#38bdf8', edge: '#e0f2fe', dark: '#0369a1', accent: '#bae6fd', glow: '#7dd3fc' },
  venom: { main: '#4ade80', edge: '#dcfce7', dark: '#166534', accent: '#a3e635', glow: '#4ade80' },
  shock: { main: '#60a5fa', edge: '#f0f9ff', dark: '#1d4ed8', accent: '#fde047', glow: '#7dd3fc' },
  shadow: { main: '#a855f7', edge: '#f3e8ff', dark: '#581c87', accent: '#c084fc', glow: '#a855f7' },
  arcane: { main: '#818cf8', edge: '#eef2ff', dark: '#3730a3', accent: '#facc15', glow: '#a5b4fc' },
};

const INK = '#0c090e';

const XEEN_BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

const XEEN_VIEW_W = 200;
const XEEN_VIEW_H = 112;
let xeenViewCanvas: HTMLCanvasElement | null = null;
let xeenViewCtx: CanvasRenderingContext2D | null = null;

function getXeenViewBuffer(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!xeenViewCanvas) {
    xeenViewCanvas = document.createElement('canvas');
    xeenViewCanvas.width = XEEN_VIEW_W;
    xeenViewCanvas.height = XEEN_VIEW_H;
    xeenViewCtx = xeenViewCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!xeenViewCtx) return null;
  return { canvas: xeenViewCanvas, ctx: xeenViewCtx };
}

/**
 * Authentic 1992 Might & Magic: World of Xeen MS-DOS 256-color VGA pixel-art pass
 * for first-person shields, hands, armored sleeves, and weapons:
 * - Hard pixel alpha cutout (zero vector anti-aliasing blur)
 * - Crisp 1px solid #0c090e black pixel silhouette outline
 * - Vibrant VGA saturation + ordered 4x4 Bayer pixel dithering quantized to 6-bit VGA steps
 */
function applyXeenViewmodelPixelPass(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    solid[i] = d[i * 4 + 3] > 76 ? 1 : 0;
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (!solid[idx]) {
        d[p + 3] = 0;
        continue;
      }

      const isEdge =
        x === 0 ||
        x === w - 1 ||
        y === 0 ||
        y === h - 1 ||
        !solid[idx - 1] ||
        !solid[idx + 1] ||
        !solid[idx - w] ||
        !solid[idx + w];

      if (isEdge) {
        d[p] = 12;
        d[p + 1] = 9;
        d[p + 2] = 14;
        d[p + 3] = 255;
        continue;
      }

      let r = d[p];
      let g = d[p + 1];
      let b = d[p + 2];

      // Vivid 1992 World-of-Xeen VGA fantasy palette boost + top-left key light
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      r = lum + (r - lum) * 1.18;
      g = lum + (g - lum) * 1.18;
      b = lum + (b - lum) * 1.18;

      const light = ((w * 0.38 - x) / w) * 12 + ((h * 0.32 - y) / h) * 14;
      r += light;
      g += light;
      b += light;

      const bayer = (XEEN_BAYER_4X4[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 20;
      const step = 22;
      const q = (v: number) => Math.max(10, Math.min(252, Math.round((v + bayer) / step) * step));
      d[p] = q(r);
      d[p + 1] = q(g);
      d[p + 2] = q(b);
      d[p + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return [160, 172, 188];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${cl(r * factor)}, ${cl(g * factor)}, ${cl(b * factor)})`;
}

export function resolveShieldVisualProfile(
  item: Pick<
    ItemDef,
    'id' | 'name' | 'color' | 'encumbrance' | 'armourEgo' | 'reflectChance' | 'fireRes' | 'coldRes' | 'negRes'
  > | null | undefined,
): ShieldVisualProfile {
  const id = item?.id ?? 'kiteShield';
  const name = (item?.name ?? '').toLowerCase();
  const baseColor = item?.color || '#8ea0b5';

  if (id === 'artWarlocksMirror' || (name.includes('mirror') && (item?.encumbrance ?? 6) <= 3)) {
    return {
      shape: 'mirrorBuckler',
      emblem: 'mirror',
      primaryColor: '#7dd3fc',
      secondaryColor: '#0284c7',
      trimColor: '#e5be5c',
      bossColor: '#f0f9ff',
      glowColor: '#67e8f9',
      isRound: true,
      isLarge: false,
    };
  }

  if (id === 'buckler' || name.includes('buckler') || (item?.encumbrance ?? 6) <= 3) {
    return {
      shape: 'buckler',
      emblem: 'runes',
      primaryColor: item?.color || '#7c9eb8',
      secondaryColor: '#3b5368',
      trimColor: '#c49a42',
      bossColor: '#e2e8f0',
      glowColor: '#7dd3fc',
      isRound: true,
      isLarge: false,
    };
  }

  if (id === 'artShieldOfGong' || name.includes('gong')) {
    return {
      shape: 'gong',
      emblem: 'gongRings',
      primaryColor: '#facc15',
      secondaryColor: '#b45309',
      trimColor: '#78350f',
      bossColor: '#fef08a',
      glowColor: '#fde047',
      isRound: true,
      isLarge: true,
    };
  }

  if (id === 'stormDragonShield' || name.includes('dragon')) {
    return {
      shape: 'dragon',
      emblem: 'dragonScales',
      primaryColor: '#3b82f6',
      secondaryColor: '#1e3a8a',
      trimColor: '#93c5fd',
      bossColor: '#dbeafe',
      glowColor: '#60a5fa',
      isRound: false,
      isLarge: true,
    };
  }

  if (id === 'ashenAegis' || name.includes('pavise')) {
    return {
      shape: 'pavise',
      emblem: 'abbeyCross',
      primaryColor: '#94a3b8',
      secondaryColor: '#475569',
      trimColor: '#cbd5e1',
      bossColor: '#f1f5f9',
      isRound: false,
      isLarge: true,
    };
  }

  if (id === 'towerShieldPosEnergy' || (name.includes('tower') && (item?.negRes ?? 0) > 0)) {
    return {
      shape: 'tower',
      emblem: 'holySunburst',
      primaryColor: '#fde68a',
      secondaryColor: '#b45309',
      trimColor: '#eab308',
      bossColor: '#fef9c3',
      glowColor: '#fde047',
      isRound: false,
      isLarge: true,
    };
  }

  if (id === 'towerShield' || name.includes('tower') || (item?.encumbrance ?? 6) >= 10) {
    return {
      shape: 'tower',
      emblem: 'fortressBands',
      primaryColor: item?.color || '#c7b28a',
      secondaryColor: '#6b5a3c',
      trimColor: '#94a3b8',
      bossColor: '#e2e8f0',
      isRound: false,
      isLarge: true,
    };
  }

  if (id === 'kiteShieldReflection' || item?.armourEgo === 'reflection' || (item?.reflectChance ?? 0) > 0) {
    return {
      shape: 'kite',
      emblem: 'mirror',
      primaryColor: '#67e8f9',
      secondaryColor: '#0e7490',
      trimColor: '#cbd5e1',
      bossColor: '#ecfeff',
      glowColor: '#67e8f9',
      isRound: false,
      isLarge: false,
    };
  }

  if (
    id === 'kiteShieldResistance' ||
    item?.armourEgo === 'resistance' ||
    ((item?.fireRes ?? 0) > 0 && (item?.coldRes ?? 0) > 0)
  ) {
    return {
      shape: 'kite',
      emblem: 'resistQuarter',
      primaryColor: '#dc2626',
      secondaryColor: '#2563eb',
      trimColor: '#eab308',
      bossColor: '#fef08a',
      isRound: false,
      isLarge: false,
    };
  }

  return {
    shape: 'kite',
    emblem: 'steelRidge',
    primaryColor: baseColor,
    secondaryColor: shadeHex(baseColor, 0.58),
    trimColor: '#d4a64a',
    bossColor: '#f1f5f9',
    isRound: false,
    isLarge: false,
  };
}

export function resolveWeaponVisualProfile(
  item: Pick<ItemDef, 'id' | 'name' | 'weaponClass' | 'weaponModel' | 'twoHanded' | 'element' | 'color'> | null | undefined,
  fallbackClass: WeaponClass = 'sword',
  fallbackElement: WeaponElement = 'iron',
  fallbackModel?: WeaponModel,
): WeaponVisualProfile {
  const id = (item?.id ?? '').toLowerCase();
  const name = (item?.name ?? '').toLowerCase();
  const wClass = item?.weaponClass ?? fallbackClass;
  const wModel = item?.weaponModel ?? fallbackModel;
  const element = item?.element ?? fallbackElement;
  const twoHanded = Boolean(item?.twoHanded);

  const pal = ELEMENT_PALETTES[element] ?? ELEMENT_PALETTES.iron;
  const itemTint = item?.color;
  const metalMain = element === 'iron' ? (itemTint || pal.main) : pal.main;
  const metalEdge = pal.edge;
  const metalDark = pal.dark;
  const glowColor = element !== 'iron' ? (itemTint ?? pal.glow) : undefined;

  let archetype: FirstPersonWeaponArchetype;

  if (wModel === 'dragonboneCleaver') {
    archetype = 'dragonboneCleaver';
  } else if (wModel === 'voidReaver') {
    archetype = 'voidReaver';
  } else if (wModel === 'astralScepter') {
    archetype = 'astralScepter';
  } else if (wModel === 'sunforgeGlaive') {
    archetype = 'glaive';
  } else if (wModel === 'hydraTrident' || name.includes('trident') || name.includes('trishula') || id === 'artrift') {
    archetype = 'trident';
  } else if (wModel === 'scythe' || name.includes('scythe')) {
    archetype = 'scythe';
  } else if (name.includes('bardiche')) {
    archetype = 'bardiche';
  } else if (wModel === 'halberd' || name.includes('halberd') || name.includes('poleaxe')) {
    archetype = 'halberd';
  } else if (wModel === 'spear' || name.includes('spear') || id === 'artwyrmbane') {
    archetype = 'spear';
  } else if (name.includes('whip') || name.includes('scourge')) {
    archetype = 'whip';
  } else if (wModel === 'flail' || name.includes('flail')) {
    archetype = 'flail';
  } else if (wModel === 'morningstar' || name.includes('morningstar') || name.includes('eveningstar')) {
    archetype = 'morningstar';
  } else if (wModel === 'warhammer' || name.includes('warhammer') || name.includes('maul')) {
    archetype = 'warhammer';
  } else if (name.includes('club')) {
    archetype = 'club';
  } else if (wModel === 'mace' || wClass === 'club') {
    archetype = name.includes('great mace') ? 'warhammer' : 'mace';
  } else if (name.includes('sling') || id === 'artpunk') {
    archetype = 'sling';
  } else if (name.includes('hand cannon') || id.includes('handcannon')) {
    archetype = 'handCannon';
  } else if (wModel === 'repeatingArbalest' || name.includes('repeating') || name.includes('triple crossbow') || id === 'artdamnation') {
    archetype = 'repeatingArbalest';
  } else if (wClass === 'crossbow' || wModel === 'crossbow') {
    archetype = 'crossbow';
  } else if (wModel === 'greatbow' || name.includes('greatbow') || name.includes('longbow') || id === 'artzephyr') {
    archetype = 'greatbow';
  } else if (wClass === 'bow' || wModel === 'bow') {
    archetype = 'bow';
  } else if (name.includes('lajatang')) {
    archetype = 'lajatang';
  } else if (wClass === 'staff' || wModel === 'staff') {
    archetype = 'staff';
  } else if (wClass === 'axe' || wModel === 'warAxe') {
    if (id === 'handaxe' || name.includes('hand axe')) {
      archetype = 'handAxe';
    } else if (
      twoHanded ||
      name.includes('battleaxe') ||
      name.includes('executioner') ||
      id === 'artwrathoftrog' ||
      id === 'artfrostbite'
    ) {
      archetype = 'battleaxe';
    } else {
      archetype = 'warAxe';
    }
  } else if (wModel === 'flamberge' || name.includes('flamberge') || id === 'artswordofcerebov') {
    archetype = 'flamberge';
  } else if (wModel === 'zweihander' || twoHanded || name.includes('claymore') || name.includes('triple sword') || name.includes('greatsword')) {
    archetype = 'zweihander';
  } else if (wModel === 'katana' || name.includes('katana') || name.includes('demon blade')) {
    archetype = 'katana';
  } else if (name.includes('scimitar') || name.includes('falchion')) {
    archetype = 'scimitar';
  } else if (name.includes('rapier')) {
    archetype = 'rapier';
  } else if (wModel === 'kris' || name.includes('kris') || name.includes('quick blade')) {
    archetype = 'kris';
  } else if (wModel === 'shortSword' || name.includes('short sword')) {
    archetype = 'shortSword';
  } else if (wClass === 'dagger' || wModel === 'dagger') {
    archetype = 'dagger';
  } else if (wClass === 'polearm') {
    archetype = 'spear';
  } else {
    archetype = 'longsword';
  }

  const inwardFacingSet = new Set<FirstPersonWeaponArchetype>([
    'handAxe',
    'warAxe',
    'halberd',
    'bardiche',
    'glaive',
    'scythe',
    'scimitar',
    'katana',
    'dragonboneCleaver',
  ]);

  return {
    archetype,
    bladeFacing: inwardFacingSet.has(archetype) ? -1 : 0,
    twoHanded,
    metalMain,
    metalEdge,
    metalDark,
    accentColor: pal.accent,
    haftColor: element === 'shadow' ? '#4b365f' : element === 'venom' ? '#4d6636' : '#7c4e2a',
    glowColor,
    element,
  };
}

// ---------- Bold Retro-Cartoon Canvas Helpers ----------

function fillAndInk(ctx: CanvasRenderingContext2D, fill: string, lw = 3): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawToonRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  lw = 2.6,
): void {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.strokeRect(x, y, w, h);
}

function drawToonCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  lw = 2.6,
): void {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  fillAndInk(ctx, fill, lw);
}

function drawCartoonHaft(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  drawToonRect(ctx, x, y, w, h, color, 2.8);
  // Crisp cel-shaded highlight strip on left
  ctx.fillStyle = shadeHex(color, 1.32);
  ctx.fillRect(x + 2, y + 2, Math.max(3, w * 0.28), Math.max(2, h - 4));
  // Crisp shadow strip on right
  ctx.fillStyle = shadeHex(color, 0.65);
  ctx.fillRect(x + w - Math.max(3, w * 0.25), y + 2, Math.max(2, w * 0.22), Math.max(2, h - 4));
}

function drawCartoonGrip(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color = '#5e3922'): void {
  drawToonRect(ctx, x, y, w, h, color, 2.6);
  ctx.strokeStyle = shadeHex(color, 0.45);
  ctx.lineWidth = 2;
  for (let wy = y + 8; wy < y + h - 4; wy += 9) {
    ctx.beginPath();
    ctx.moveTo(x + 1, wy);
    ctx.lineTo(x + w - 1, wy + 4);
    ctx.stroke();
  }
}

// ---------- Cartoon Shield Renderer (Matches Inventory Silhouettes 1-to-1) ----------

function renderFirstPersonShield(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bobX: number,
  bobY: number,
  blockBurst: number,
  shieldItem: ItemDef | null,
  time: number,
): void {
  const profile = resolveShieldVisualProfile(shieldItem);

  ctx.save();
  const blockLift = blockBurst > 0 ? Math.min(1, blockBurst * 2.5) : 0;
  const isCompact = profile.shape === 'buckler' || profile.shape === 'mirrorBuckler';
  const baseX = isCompact ? w * 0.31 : profile.isLarge ? w * 0.295 : w * 0.305;
  const baseY = isCompact ? h * 0.84 : profile.isLarge ? h * 0.78 : h * 0.81;

  ctx.translate(baseX + bobX * 0.42 + blockLift * 30, baseY + bobY * 0.52 - blockLift * 24);
  ctx.rotate(-0.08 + blockLift * 0.12);

  if (profile.shape === 'buckler' || profile.shape === 'mirrorBuckler') {
    const r = profile.shape === 'mirrorBuckler' ? 54 : 50;
    drawToonCircle(ctx, 0, 0, r, profile.trimColor, 3.5);
    drawToonCircle(ctx, 0, 0, r - 9, profile.primaryColor, 2.5);
    // Bold cel crescent shadow on right half
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 10, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = profile.secondaryColor;
    ctx.fillRect(4, -r, r, r * 2);
    if (profile.shape === 'mirrorBuckler') {
      const sh = Math.sin(time * 2.0) * 6;
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.beginPath();
      ctx.moveTo(-42 + sh, -32);
      ctx.lineTo(-16 + sh, -48);
      ctx.lineTo(38 + sh, 24);
      ctx.lineTo(14 + sh, 42);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      drawToonCircle(ctx, Math.cos(a) * (r - 4.5), Math.sin(a) * (r - 4.5), 3, '#f8fafc', 1.6);
    }
  } else if (profile.shape === 'gong') {
    const r = 74;
    drawToonCircle(ctx, 0, 0, r, profile.trimColor, 3.8);
    drawToonCircle(ctx, 0, 0, r - 10, profile.primaryColor, 2.8);
    ctx.strokeStyle = profile.secondaryColor;
    ctx.lineWidth = 4;
    for (const rr of [50, 34]) {
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (profile.shape === 'tower' || profile.shape === 'pavise') {
    const tw = profile.shape === 'pavise' ? 56 : 64;
    const thTop = -92;
    const thBot = 82;
    const drawBoxShield = (inset: number) => {
      const wi = tw - inset;
      const t = thTop + inset;
      const b = thBot - inset;
      ctx.beginPath();
      if (profile.shape === 'pavise') {
        ctx.moveTo(0, t - 12);
        ctx.lineTo(wi, t + 18);
        ctx.lineTo(wi - 10, b - 14);
        ctx.lineTo(0, b);
        ctx.lineTo(-(wi - 10), b - 14);
        ctx.lineTo(-wi, t + 18);
      } else {
        ctx.moveTo(-wi, t + 10);
        ctx.quadraticCurveTo(0, t - 8, wi, t + 10);
        ctx.lineTo(wi - 4, b - 8);
        ctx.quadraticCurveTo(0, b + 6, -(wi - 4), b - 8);
      }
      ctx.closePath();
    };
    drawBoxShield(0);
    fillAndInk(ctx, profile.trimColor, 3.6);
    drawBoxShield(9);
    fillAndInk(ctx, profile.primaryColor, 2.5);
    ctx.save();
    drawBoxShield(10);
    ctx.clip();
    ctx.fillStyle = profile.secondaryColor;
    ctx.fillRect(0, thTop - 20, tw + 10, thBot - thTop + 40);
    ctx.restore();
    // Cross / Bands
    drawToonRect(ctx, -7, thTop + 14, 14, thBot - thTop - 28, profile.trimColor, 2.2);
    drawToonRect(ctx, -tw + 14, -18, (tw - 14) * 2, 13, profile.trimColor, 2.2);
  } else if (profile.shape === 'dragon') {
    const drawWing = (s: number) => {
      ctx.beginPath();
      ctx.moveTo(0, -88 * s);
      ctx.lineTo(22 * s, -72 * s);
      ctx.lineTo(58 * s, -80 * s);
      ctx.lineTo(54 * s, 18 * s);
      ctx.lineTo(0, 86 * s);
      ctx.lineTo(-54 * s, 18 * s);
      ctx.lineTo(-58 * s, -80 * s);
      ctx.lineTo(-22 * s, -72 * s);
      ctx.closePath();
    };
    drawWing(1);
    fillAndInk(ctx, profile.trimColor, 3.6);
    drawWing(0.84);
    fillAndInk(ctx, profile.primaryColor, 2.4);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(-10, -24);
    ctx.lineTo(8, -4);
    ctx.lineTo(-8, 28);
    ctx.lineTo(0, 56);
    ctx.stroke();
  } else {
    // Classic Cartoon Pointed Kite Shield
    const drawKite = (inset: number) => {
      const hw = 54 - inset;
      const topY = -74 + inset;
      const botY = 80 - inset * 1.1;
      ctx.beginPath();
      ctx.moveTo(-hw, topY + 10);
      ctx.quadraticCurveTo(0, topY - 8, hw, topY + 10);
      ctx.quadraticCurveTo(hw + 2, 12, 0, botY);
      ctx.quadraticCurveTo(-(hw + 2), 12, -hw, topY + 10);
      ctx.closePath();
    };
    drawKite(0);
    fillAndInk(ctx, profile.trimColor, 4.2);
    drawKite(9);
    fillAndInk(ctx, profile.primaryColor, 2.8);
    ctx.save();
    drawKite(10);
    ctx.clip();
    if (profile.emblem === 'resistQuarter') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-56, -80, 56, 72);
      ctx.fillRect(0, -8, 56, 94);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(0, -80, 56, 72);
      ctx.fillRect(-56, -8, 56, 94);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-6, -80, 12, 168);
      ctx.fillRect(-56, -14, 112, 12);
    } else {
      ctx.fillStyle = profile.secondaryColor;
      ctx.fillRect(0, -82, 60, 170);
      // World-of-Xeen metallic top-left specular gleam band
      ctx.fillStyle = shadeHex(profile.primaryColor, 1.38);
      ctx.fillRect(-44, -64, 22, 112);
      if (profile.emblem === 'mirror') {
        const sh = Math.sin(time * 2.0) * 5;
        ctx.fillStyle = 'rgba(255,255,255,0.62)';
        ctx.beginPath();
        ctx.moveTo(-54 + sh, -18);
        ctx.lineTo(14 + sh, -78);
        ctx.lineTo(34 + sh, -78);
        ctx.lineTo(-34 + sh, 16);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
    // Chunky World-of-Xeen heraldic rivets along upper rim
    for (const rx of [-36, -18, 0, 18, 36]) {
      drawToonCircle(ctx, rx, -64 + Math.abs(rx) * 0.08, 3.2, '#fef3c7', 1.8);
    }
  }

  if (blockBurst > 0) {
    ctx.strokeStyle = `rgba(255, 240, 160, ${Math.min(0.85, blockBurst * 2.2)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -6, 36 + (1 - Math.min(1, blockBurst * 2)) * 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

// ---------- Cartoon Forearm Sleeve (Matched to Equipped Body Armor!) & Glove Hand ----------

function resolveArmorSleeveColors(
  player: PlayerState,
  activeForm: TalismanFormId | null,
  meldedSlots: Set<string>,
): { sleeve: string; cuff: string; isArmoredPlate: boolean } {
  if (activeForm) {
    const formArm: Record<string, { sleeve: string; cuff: string }> = {
      beast: { sleeve: '#a1622a', cuff: '#6e3f16' },
      flux: { sleeve: '#9333ea', cuff: '#581c87' },
      maw: { sleeve: '#be123c', cuff: '#881337' },
      serpent: { sleeve: '#22c55e', cuff: '#166534' },
      granite: { sleeve: '#9ca3af', cuff: '#4b5563' },
      death: { sleeve: '#4c1d95', cuff: '#2e1065' },
      blade: { sleeve: '#cbd5e1', cuff: '#64748b' },
      dragon: { sleeve: '#dc2626', cuff: '#991b1b' },
      storm: { sleeve: '#38bdf8', cuff: '#0369a1' },
    };
    const f = formArm[activeForm] ?? { sleeve: '#a1622a', cuff: '#6e3f16' };
    return { ...f, isArmoredPlate: false };
  }
  const bodyId = !meldedSlots.has('bodyId') ? player.equipment.bodyId : null;
  const bodyItem = bodyId ? getItemDef(bodyId) : undefined;
  if (!bodyItem) {
    return { sleeve: '#7a5c44', cuff: '#523b2a', isArmoredPlate: false };
  }
  const base = bodyItem.color || '#7c8ea3';
  return {
    sleeve: base,
    cuff: shadeHex(base, 0.72),
    isArmoredPlate: (bodyItem.acBonus ?? 0) >= 6,
  };
}

function renderCartoonHandAndSleeve(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  activeForm: TalismanFormId | null,
  meldedSlots: Set<string>,
  gripX: number,
  gripY: number,
  scale = 1.0,
): void {
  const gloveId = !meldedSlots.has('glovesId') ? player.equipment.glovesId : null;
  const gloveItem = gloveId ? getItemDef(gloveId) : undefined;
  const { sleeve, cuff, isArmoredPlate } = resolveArmorSleeveColors(player, activeForm, meldedSlots);

  const formHands: Record<string, { hand: string; claws?: string }> = {
    beast: { hand: '#b4692c', claws: '#fef3c7' },
    flux: { hand: '#a855f7' },
    maw: { hand: '#e11d48', claws: '#fecdd3' },
    serpent: { hand: '#4ade80', claws: '#d9f99d' },
    granite: { hand: '#a8a29e' },
    death: { hand: '#e2e8f0', claws: '#f8fafc' },
  };
  const handColor = activeForm
    ? (formHands[activeForm]?.hand ?? '#b4692c')
    : gloveItem
      ? (gloveItem.color || '#8c5a36')
      : '#f0be96';
  const gloveCuffColor = activeForm
    ? cuff
    : gloveItem
      ? shadeHex(handColor, 0.72)
      : cuff;
  const claws = activeForm ? formHands[activeForm]?.claws : undefined;

  ctx.save();
  ctx.translate(gripX, gripY);
  ctx.scale(scale, scale);

  // 1. Bold Cartoon Forearm Sleeve — matches equipped BODY ARMOR color!
  ctx.save();
  ctx.rotate(-0.2);
  ctx.beginPath();
  ctx.moveTo(-6, 20);
  ctx.lineTo(30, 18);
  ctx.lineTo(44, 118);
  ctx.lineTo(-4, 118);
  ctx.closePath();
  fillAndInk(ctx, sleeve, 3.0);

  // Cel highlight stripe along outer sleeve
  ctx.fillStyle = shadeHex(sleeve, 1.24);
  ctx.beginPath();
  ctx.moveTo(-2, 24);
  ctx.lineTo(8, 23);
  ctx.lineTo(14, 114);
  ctx.lineTo(0, 114);
  ctx.closePath();
  ctx.fill();

  // Plate banding if wearing heavy armor
  if (isArmoredPlate) {
    drawToonRect(ctx, -4, 48, 40, 8, cuff, 2.2);
    drawToonRect(ctx, -2, 76, 42, 8, cuff, 2.2);
  }

  // Wrist cuff (matches equipped Gloves or Armor trim)
  drawToonRect(ctx, -8, 17, 40, 13, gloveCuffColor, 2.8);
  ctx.restore();

  // 2. Clean Cartoon Mitten-Fist (readable, bold, never uncanny realistic!)
  ctx.beginPath();
  ctx.roundRect(-16, -15, 36, 36, 11);
  fillAndInk(ctx, handColor, 3.0);

  // Clean curled knuckles divider lines (cartoon comic style)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  for (const ky of [-4, 5, 13]) {
    ctx.beginPath();
    ctx.moveTo(-15, ky);
    ctx.lineTo(-2, ky);
    ctx.stroke();
  }

  // Bold cartoon thumb resting on top of grip
  ctx.beginPath();
  ctx.roundRect(-12, -20, 22, 12, 6);
  fillAndInk(ctx, shadeHex(handColor, 1.08), 2.8);

  // Knuckle plate trim if wearing armored gauntlets
  if (!activeForm && gloveItem && (gloveItem.acBonus ?? 0) >= 2) {
    drawToonRect(ctx, 2, -12, 11, 28, shadeHex(handColor, 1.25), 2.2);
  }

  // Shapeshift cartoon claws
  if (claws) {
    ctx.fillStyle = claws;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (const cy of [-9, 0, 9]) {
      ctx.beginPath();
      ctx.moveTo(-16, cy - 3);
      ctx.lineTo(-28, cy);
      ctx.lineTo(-16, cy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

// ---------- Cartoon Weapon Renderers (Correct Orientation & Distinct Silhouettes) ----------

function renderBladeWeapon(
  ctx: CanvasRenderingContext2D,
  profile: WeaponVisualProfile,
  len: number,
  halfW: number,
  guardW: number,
  opts: {
    wavy?: boolean;
    curved?: boolean;
    katana?: boolean;
    rapier?: boolean;
    parryLugs?: boolean;
  } = {},
): void {
  const { metalMain, metalEdge, metalDark, accentColor, glowColor } = profile;

  // Handle + pommel
  drawCartoonGrip(ctx, -8, -2, 16, 52, opts.katana ? '#2d2436' : '#6b3e24');
  drawToonCircle(ctx, 0, 54, 10, accentColor, 2.8);

  if (opts.curved || opts.katana) {
    // Single-edged curved blade: sharp edge faces LEFT (-X, inward toward crosshair!)
    const sweep = opts.katana ? -24 : -44;
    const tipY = -len - 16;
    ctx.beginPath();
    ctx.moveTo(sweep, tipY);
    ctx.quadraticCurveTo(sweep * 0.25 + halfW * 0.7, -len * 0.52, halfW * 0.6, -16);
    ctx.lineTo(-halfW * 0.55, -16);
    ctx.quadraticCurveTo(sweep * 0.45 - halfW * 0.85, -len * 0.56, sweep, tipY);
    ctx.closePath();
    fillAndInk(ctx, metalMain, 3.2);

    // Bright cartoon cutting edge bevel on LEFT (inward!)
    ctx.fillStyle = metalEdge;
    ctx.beginPath();
    ctx.moveTo(sweep, tipY + 2);
    ctx.quadraticCurveTo(sweep * 0.44 - halfW * 0.8, -len * 0.56, -halfW * 0.5, -18);
    ctx.lineTo(-halfW * 0.05, -18);
    ctx.quadraticCurveTo(sweep * 0.36 - halfW * 0.2, -len * 0.56, sweep + 4, tipY + 14);
    ctx.closePath();
    ctx.fill();
  } else if (opts.wavy) {
    const waves = len > 180 ? 6 : 4;
    const step = (len - 22) / waves;
    ctx.beginPath();
    ctx.moveTo(0, -len - 18);
    for (let i = 0; i < waves; i++) {
      const y = -len + 8 + i * step;
      ctx.lineTo(-(i % 2 === 0 ? halfW * 1.15 : halfW * 0.65), y);
    }
    ctx.lineTo(-halfW * 0.72, -16);
    ctx.lineTo(halfW * 0.72, -16);
    for (let i = waves - 1; i >= 0; i--) {
      const y = -len + 8 + i * step;
      ctx.lineTo(i % 2 === 0 ? halfW * 0.65 : halfW * 1.15, y);
    }
    ctx.closePath();
    fillAndInk(ctx, metalMain, 3.2);
    ctx.strokeStyle = glowColor ?? metalEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -len - 4);
    ctx.lineTo(0, -20);
    ctx.stroke();
  } else {
    const tipY = -len - 20;
    const baseW = halfW * 0.92;
    const shoulderW = opts.rapier ? halfW * 0.44 : halfW * 0.78;
    ctx.beginPath();
    ctx.moveTo(0, tipY);
    ctx.lineTo(-shoulderW, -len + 22);
    ctx.lineTo(-baseW, -16);
    ctx.lineTo(baseW, -16);
    ctx.lineTo(shoulderW, -len + 22);
    ctx.closePath();
    fillAndInk(ctx, metalMain, 3.2);

    // Bold 2-tone cel split: bright left bevel, shaded right bevel
    ctx.fillStyle = metalEdge;
    ctx.beginPath();
    ctx.moveTo(0, tipY + 4);
    ctx.lineTo(-shoulderW + 2, -len + 24);
    ctx.lineTo(-baseW + 2, -18);
    ctx.lineTo(0, -18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = metalDark;
    ctx.beginPath();
    ctx.moveTo(0, tipY + 4);
    ctx.lineTo(shoulderW - 2, -len + 24);
    ctx.lineTo(baseW - 2, -18);
    ctx.lineTo(0, -18);
    ctx.closePath();
    ctx.fill();
  }

  // Guard
  if (opts.katana) {
    drawToonRect(ctx, -20, -20, 40, 10, '#334155', 2.8);
    drawToonCircle(ctx, 0, -15, 5, accentColor, 2);
  } else if (opts.rapier) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, -10, 22, -Math.PI * 0.9, Math.PI * 0.25);
    ctx.stroke();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    drawToonRect(ctx, -guardW * 0.45, -20, guardW * 0.9, 10, accentColor, 2.6);
  } else {
    drawToonRect(ctx, -guardW * 0.5, -22, guardW, 13, accentColor, 3.0);
    drawToonCircle(ctx, 0, -15, 6, glowColor ?? '#fef08a', 2.2);
    if (opts.parryLugs) {
      drawToonRect(ctx, -28, -74, 56, 9, accentColor, 2.5);
    }
  }
}

function renderAxeWeapon(ctx: CanvasRenderingContext2D, profile: WeaponVisualProfile): void {
  const { archetype, metalMain, metalEdge, accentColor, haftColor } = profile;
  const isHand = archetype === 'handAxe';
  const isDouble = archetype === 'battleaxe';

  const haftTop = isHand ? -148 : isDouble ? -212 : -184;
  const haftW = isHand ? 15 : isDouble ? 19 : 17;
  drawCartoonHaft(ctx, -haftW * 0.5, haftTop, haftW, -haftTop + 58, haftColor);
  drawCartoonGrip(ctx, -haftW * 0.5 - 1, -10, haftW + 2, 52, '#5e3922');

  // Single-blade axe head faces LEFT (-X, INWARD toward crosshair!)
  const drawHeadSide = (dir: -1 | 1, reach: number, topY: number, botY: number) => {
    ctx.beginPath();
    ctx.moveTo(dir * (haftW * 0.4), topY + 14);
    ctx.quadraticCurveTo(dir * (reach * 0.65), topY + 6, dir * reach, topY - 12);
    ctx.quadraticCurveTo(dir * (reach + 16), (topY + botY) * 0.5, dir * (reach - 4), botY + 12);
    ctx.quadraticCurveTo(dir * (reach * 0.55), botY - 8, dir * (haftW * 0.4), botY - 14);
    ctx.closePath();
    fillAndInk(ctx, metalMain, 3.4);

    // Bright cartoon cutting edge highlight
    ctx.strokeStyle = metalEdge;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(dir * (reach - 2), topY - 6);
    ctx.quadraticCurveTo(dir * (reach + 11), (topY + botY) * 0.5, dir * (reach - 5), botY + 6);
    ctx.stroke();
  };

  if (isDouble) {
    drawHeadSide(-1, 76, -196, -110);
    drawHeadSide(1, 76, -196, -110);
  } else {
    const reach = isHand ? 66 : 80;
    const topY = isHand ? -136 : -170;
    const botY = isHand ? -68 : -92;
    drawHeadSide(-1, reach, topY, botY);
    // Compact hammer poll on the right back side
    drawToonRect(ctx, haftW * 0.4, (topY + botY) * 0.5 - 12, 16, 24, accentColor, 2.8);
  }
  // Collar band
  drawToonRect(ctx, -haftW * 0.62, haftTop + 14, haftW * 1.24, 18, accentColor, 2.6);
}

function renderBluntWeapon(ctx: CanvasRenderingContext2D, profile: WeaponVisualProfile, swingArc: number): void {
  const { archetype, metalMain, metalEdge, accentColor, haftColor } = profile;

  if (archetype === 'club') {
    ctx.beginPath();
    ctx.moveTo(-9, 54);
    ctx.lineTo(9, 54);
    ctx.lineTo(24, -138);
    ctx.quadraticCurveTo(0, -162, -24, -138);
    ctx.closePath();
    fillAndInk(ctx, haftColor, 3.2);
    drawToonRect(ctx, -20, -124, 40, 12, accentColor, 2.6);
    return;
  }

  if (archetype === 'whip') {
    drawCartoonGrip(ctx, -8, -8, 16, 56, '#5c331c');
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.bezierCurveTo(-55, -70, 48, -120, -34 - swingArc * 40, -195);
    ctx.stroke();
    ctx.strokeStyle = metalMain;
    ctx.lineWidth = 5.5;
    ctx.stroke();
    return;
  }

  const haftTop = archetype === 'warhammer' ? -192 : -156;
  drawCartoonHaft(ctx, -8, haftTop, 16, -haftTop + 56, haftColor);
  drawCartoonGrip(ctx, -9, -10, 18, 52, '#5e3922');

  if (archetype === 'warhammer') {
    drawToonRect(ctx, -56, -184, 112, 42, metalMain, 3.4);
    drawToonRect(ctx, -56, -184, 18, 42, metalEdge, 2.6);
    drawToonRect(ctx, 38, -184, 18, 42, metalEdge, 2.6);
    drawToonRect(ctx, -12, -190, 24, 54, accentColor, 2.6);
  } else if (archetype === 'flail') {
    const ballX = -32 - swingArc * 30;
    const ballY = -126 + swingArc * 18;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, haftTop + 4);
    ctx.lineTo(ballX, ballY);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    drawToonCircle(ctx, ballX, ballY, 24, metalMain, 3.2);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      drawToonCircle(ctx, ballX + Math.cos(a) * 26, ballY + Math.sin(a) * 26, 4.5, metalEdge, 2);
    }
  } else {
    // Mace / Morningstar
    drawToonCircle(ctx, 0, -142, 26, metalMain, 3.4);
    drawToonCircle(ctx, -7, -148, 8, metalEdge, 0);
    if (archetype === 'morningstar') {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 22, -142 + Math.sin(a) * 22);
        ctx.lineTo(Math.cos(a) * 38, -142 + Math.sin(a) * 38);
        ctx.lineTo(Math.cos(a + 0.22) * 22, -142 + Math.sin(a + 0.22) * 22);
        ctx.closePath();
        fillAndInk(ctx, metalEdge, 2.2);
      }
    } else {
      // Flanged mace ridges
      drawToonRect(ctx, -32, -148, 64, 12, accentColor, 2.6);
      drawToonRect(ctx, -6, -174, 12, 64, accentColor, 2.6);
    }
  }
}

function renderPolearmWeapon(ctx: CanvasRenderingContext2D, profile: WeaponVisualProfile): void {
  const { archetype, metalMain, metalEdge, accentColor, haftColor } = profile;

  drawCartoonHaft(ctx, -7, -214, 14, 272, haftColor);
  drawCartoonGrip(ctx, -8, -10, 16, 54, '#5e3922');

  if (archetype === 'trident') {
    drawToonRect(ctx, -34, -184, 68, 12, accentColor, 2.8);
    for (const [px, topY] of [[-28, -242], [0, -264], [28, -242]] as const) {
      ctx.beginPath();
      ctx.moveTo(px, topY);
      ctx.lineTo(px - 8, -184);
      ctx.lineTo(px + 8, -184);
      ctx.closePath();
      fillAndInk(ctx, metalMain, 2.8);
    }
  } else if (archetype === 'scythe') {
    // Sweeping inward LEFT crescent blade
    ctx.beginPath();
    ctx.moveTo(6, -214);
    ctx.quadraticCurveTo(-58, -230, -118, -174);
    ctx.quadraticCurveTo(-60, -192, 2, -184);
    ctx.closePath();
    fillAndInk(ctx, metalMain, 3.4);
    ctx.strokeStyle = metalEdge;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-112, -176);
    ctx.quadraticCurveTo(-58, -194, -4, -186);
    ctx.stroke();
  } else if (archetype === 'halberd' || archetype === 'bardiche' || archetype === 'glaive') {
    // Top spear point
    ctx.beginPath();
    ctx.moveTo(0, -266);
    ctx.lineTo(-10, -206);
    ctx.lineTo(10, -206);
    ctx.closePath();
    fillAndInk(ctx, metalMain, 3.0);
    // Inward LEFT cleaving blade
    ctx.beginPath();
    ctx.moveTo(-6, -206);
    ctx.quadraticCurveTo(-56, -200, -68, -162);
    ctx.quadraticCurveTo(-58, -116, -6, -124);
    ctx.closePath();
    fillAndInk(ctx, metalMain, 3.2);
    ctx.strokeStyle = metalEdge;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-64, -162);
    ctx.quadraticCurveTo(-56, -124, -12, -128);
    ctx.stroke();
    if (archetype === 'halberd') {
      // Rear hook spike on right
      ctx.beginPath();
      ctx.moveTo(6, -176);
      ctx.lineTo(36, -162);
      ctx.lineTo(6, -152);
      ctx.closePath();
      fillAndInk(ctx, accentColor, 2.6);
    }
  } else {
    // Classic Spear
    ctx.beginPath();
    ctx.moveTo(0, -264);
    ctx.lineTo(-15, -196);
    ctx.lineTo(0, -184);
    ctx.lineTo(15, -196);
    ctx.closePath();
    fillAndInk(ctx, metalMain, 3.2);
    ctx.fillStyle = metalEdge;
    ctx.beginPath();
    ctx.moveTo(0, -260);
    ctx.lineTo(-12, -196);
    ctx.lineTo(0, -188);
    ctx.closePath();
    ctx.fill();
    drawToonRect(ctx, -12, -190, 24, 10, accentColor, 2.5);
  }
}

function renderStaffWeapon(ctx: CanvasRenderingContext2D, profile: WeaponVisualProfile, time: number): void {
  const { archetype, metalMain, accentColor, haftColor, glowColor } = profile;
  drawCartoonHaft(ctx, -8, -192, 16, 250, haftColor);
  drawCartoonGrip(ctx, -9, -10, 18, 52, '#4a2e20');

  if (archetype === 'lajatang') {
    for (const [cy, dir] of [[-196, -1], [54, 1]] as const) {
      ctx.beginPath();
      ctx.arc(0, cy, 28, dir < 0 ? Math.PI : 0, dir < 0 ? 0 : Math.PI);
      ctx.closePath();
      fillAndInk(ctx, metalMain, 3.0);
    }
    return;
  }

  // Bold glowing cartoon crystal orb cradled by golden prongs
  const pulse = 20 + Math.sin(time * 4.0) * 2.5;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, -206, 24, 0.25 * Math.PI, 0.75 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 4;
  ctx.stroke();

  drawToonCircle(ctx, 0, -208, pulse, glowColor ?? '#60a5fa', 3.0);
  drawToonCircle(ctx, -6, -214, 6, '#ffffff', 0);
}

function renderRangedWeapon(ctx: CanvasRenderingContext2D, profile: WeaponVisualProfile, swingArc: number): void {
  const { archetype, metalMain, metalEdge, accentColor, haftColor } = profile;

  if (archetype === 'bow' || archetype === 'greatbow') {
    const span = archetype === 'greatbow' ? 148 : 124;
    const pull = swingArc * 26;
    // Bowstring
    ctx.strokeStyle = '#f5e8c8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(14, -span);
    ctx.lineTo(28 + pull, 0);
    ctx.lineTo(14, span);
    ctx.stroke();

    // Curved cartoon wooden bow stave
    ctx.strokeStyle = INK;
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(14, -span);
    ctx.quadraticCurveTo(-48, 0, 14, span);
    ctx.stroke();
    ctx.strokeStyle = haftColor;
    ctx.lineWidth = 11;
    ctx.stroke();

    // Nocked arrow pointing forward/up-left toward crosshair!
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(26 + pull, 0);
    ctx.lineTo(-108, -20);
    ctx.stroke();
    ctx.strokeStyle = '#d6b485';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-124, -23);
    ctx.lineTo(-102, -29);
    ctx.lineTo(-104, -12);
    ctx.closePath();
    fillAndInk(ctx, metalEdge, 2.2);
    return;
  }

  if (archetype === 'sling') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-8, 12);
    ctx.quadraticCurveTo(-36, -64, 0, -112);
    ctx.quadraticCurveTo(36, -64, 8, 12);
    ctx.stroke();
    ctx.strokeStyle = '#b07b4b';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    drawToonCircle(ctx, 0, -112, 13, '#94a3b8', 2.8);
    return;
  }

  if (archetype === 'handCannon') {
    drawCartoonHaft(ctx, -14, -12, 28, 72, haftColor);
    drawToonRect(ctx, -18, -146, 36, 136, metalMain, 3.4);
    drawToonRect(ctx, -22, -156, 44, 18, accentColor, 3.0);
    drawToonCircle(ctx, 0, -147, 10, '#1e293b', 2.2);
    return;
  }

  // Forward-aimed Crossbow / Repeating Arbalest
  const prodSpan = archetype === 'repeatingArbalest' ? 96 : 82;
  drawCartoonHaft(ctx, -12, -124, 24, 184, haftColor);
  // Prod arms
  ctx.strokeStyle = INK;
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-prodSpan, -88);
  ctx.quadraticCurveTo(0, -138, prodSpan, -88);
  ctx.stroke();
  ctx.strokeStyle = metalMain;
  ctx.lineWidth = 9;
  ctx.stroke();
  // String
  ctx.strokeStyle = '#f5e8c8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-prodSpan, -88);
  ctx.lineTo(0, -34 + swingArc * 16);
  ctx.lineTo(prodSpan, -88);
  ctx.stroke();
  // Loaded bolt pointing straight ahead
  drawToonRect(ctx, -3, -152, 6, 118, '#e2e8f0', 2);
  ctx.beginPath();
  ctx.moveTo(0, -170);
  ctx.lineTo(-9, -146);
  ctx.lineTo(9, -146);
  ctx.closePath();
  fillAndInk(ctx, metalEdge, 2.2);
}

function renderSpecialArtifactWeapon(ctx: CanvasRenderingContext2D, profile: WeaponVisualProfile): void {
  if (profile.archetype === 'dragonboneCleaver') {
    drawCartoonGrip(ctx, -9, -4, 18, 56, '#5c261c');
    ctx.beginPath();
    ctx.moveTo(-48, -208);
    ctx.lineTo(24, -184);
    ctx.lineTo(18, -16);
    ctx.lineTo(-22, -16);
    ctx.quadraticCurveTo(-56, -112, -48, -208);
    ctx.closePath();
    fillAndInk(ctx, '#f5e6c8', 3.4);
    drawToonRect(ctx, -36, -24, 72, 14, '#c2410c', 3.0);
  } else {
    renderBladeWeapon(ctx, profile, 224, 22, 108, { wavy: true, parryLugs: true });
  }
}

export function renderFirstPersonViewmodel(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  swingKind: SwingKind,
  weaponClass: WeaponClass,
  element: WeaponElement,
  time: number,
  hitFlash: number,
  weaponModel?: WeaponModel,
): void {
  const outW = ctx.canvas.width;
  const outH = ctx.canvas.height;
  ctx.clearRect(0, 0, outW, outH);

  const xeenBuf = getXeenViewBuffer();
  const drawCtx = xeenBuf ? xeenBuf.ctx : ctx;
  const w = outW;
  const h = outH;
  if (xeenBuf) {
    xeenBuf.ctx.clearRect(0, 0, XEEN_VIEW_W, XEEN_VIEW_H);
    xeenBuf.ctx.save();
    xeenBuf.ctx.scale(XEEN_VIEW_W / outW, XEEN_VIEW_H / outH);
  }

  renderFirstPersonViewmodelInternal(
    drawCtx,
    w,
    h,
    player,
    swingKind,
    weaponClass,
    element,
    time,
    hitFlash,
    weaponModel,
  );

  if (xeenBuf) {
    xeenBuf.ctx.restore();
    applyXeenViewmodelPixelPass(xeenBuf.ctx, XEEN_VIEW_W, XEEN_VIEW_H);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(xeenBuf.canvas, 0, 0, outW, outH);
    ctx.restore();
  }
}

function renderFirstPersonViewmodelInternal(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  player: PlayerState,
  swingKind: SwingKind,
  weaponClass: WeaponClass,
  element: WeaponElement,
  time: number,
  hitFlash: number,
  weaponModel?: WeaponModel,
): void {
  const bobX = Math.sin(player.bobPhase) * 14 * player.bobAmount;
  const bobY = Math.abs(Math.cos(player.bobPhase)) * 12 * player.bobAmount + player.landingDip * 82;

  const sword = player.sword;
  const stageFrac =
    sword.stageDuration > 0 ? Math.min(1, sword.timer / sword.stageDuration) : 0;

  let swingArc = 0;
  if (sword.stage === 'windup') {
    swingArc = -0.35 * stageFrac;
  } else if (sword.stage === 'active') {
    swingArc = Math.sin(stageFrac * Math.PI);
  } else if (sword.stage === 'recovery') {
    swingArc = (1 - stageFrac) * 0.25;
  }

  const isHeavy = weaponClass === 'axe' || weaponClass === 'club' || weaponClass === 'polearm';
  const heavyScale = isHeavy ? 1.12 : 1.0;

  const activeTalisman = player.equipment.talismanId
    ? getItemDef(player.equipment.talismanId)
    : undefined;
  const activeForm: TalismanFormId | null = activeTalisman?.talismanForm ?? null;
  const meldedSlots = new Set<string>(activeForm ? getMeldedSlotsForForm(activeForm) : []);
  const shieldMelded = meldedSlots.has('shieldId');
  const weaponMelded = meldedSlots.has('weaponId');

  // 1. OFF-HAND SHIELD (or cartoon shifted claw)
  if (player.equipment.shieldId && !shieldMelded) {
    const shieldItem = getItemDef(player.equipment.shieldId);
    renderFirstPersonShield(ctx, w, h, bobX, bobY, player.shieldBlockBurst, shieldItem, time);
  } else if (activeForm) {
    ctx.save();
    ctx.translate(w * 0.19 + bobX * 0.5, h * 0.86 + bobY * 0.6);
    ctx.rotate(0.22);
    const formColors: Record<string, string> = {
      dragon: '#dc2626',
      storm: '#38bdf8',
      blade: '#cbd5e1',
      beast: '#b4692c',
      serpent: '#22c55e',
      granite: '#9ca3af',
      death: '#e2e8f0',
      maw: '#e11d48',
      flux: '#a855f7',
    };
    const offCol = formColors[activeForm] ?? '#b4692c';
    ctx.beginPath();
    ctx.ellipse(-6, 24, 30, 52, 0, 0, Math.PI * 2);
    fillAndInk(ctx, offCol, 3.2);
    if (activeForm === 'blade') {
      ctx.beginPath();
      ctx.moveTo(0, -138);
      ctx.lineTo(-22, -12);
      ctx.lineTo(20, -12);
      ctx.closePath();
      fillAndInk(ctx, '#e2e8f0', 3.2);
    } else if (activeForm === 'storm') {
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-14, -4);
      ctx.lineTo(-26, -54);
      ctx.lineTo(4, -90);
      ctx.lineTo(-10, -134);
      ctx.stroke();
    } else if (activeForm === 'dragon' || activeForm === 'beast' || activeForm === 'serpent') {
      for (const cxOff of [-20, -4, 12]) {
        ctx.beginPath();
        ctx.moveTo(cxOff, -14);
        ctx.lineTo(cxOff - 5, -58);
        ctx.lineTo(cxOff + 8, -14);
        ctx.closePath();
        fillAndInk(ctx, '#fef3c7', 2.4);
      }
    }
    ctx.restore();
  }

  // 2. MAIN-HAND WEAPON (or melded cartoon natural form claw/blade)
  const equippedWeaponItem = getItemDef(player.equipment.weaponId);
  const weaponProfile = resolveWeaponVisualProfile(
    equippedWeaponItem,
    weaponClass,
    element,
    weaponModel,
  );

  ctx.save();
  const isForwardAimedRanged =
    weaponProfile.archetype === 'crossbow' ||
    weaponProfile.archetype === 'repeatingArbalest' ||
    weaponProfile.archetype === 'handCannon';
  const isBow = weaponProfile.archetype === 'bow' || weaponProfile.archetype === 'greatbow';

  const swingDir = swingKind === 'slashLeft' ? -1 : 1;
  const restX = isForwardAimedRanged ? w * 0.72 : isBow ? w * 0.78 : w * 0.76;
  const restY = isForwardAimedRanged ? h * 0.86 : isBow ? h * 0.77 : h * 0.82;
  const baseX =
    restX +
    bobX -
    (isForwardAimedRanged || isBow ? swingArc * 18 : swingArc * (isHeavy ? 152 : 120) * swingDir);
  const baseY =
    restY +
    bobY -
    (isForwardAimedRanged ? -swingArc * 16 : swingArc * (swingKind === 'chop' ? 70 : 38)) +
    (sword.stage === 'recovery' ? (1 - stageFrac) * 24 : 0);

  ctx.translate(baseX, baseY);
  const restRot = isForwardAimedRanged ? -0.06 : isBow ? 0.04 : -0.2;
  const swingRot =
    isForwardAimedRanged || isBow ? swingArc * 0.08 : -swingArc * 0.86 * heavyScale * swingDir;
  ctx.rotate(restRot + swingRot);

  let handX = 4;
  let handY = 20;
  let handScale = 1.0;

  if (weaponMelded && activeForm) {
    if (activeForm === 'blade') {
      ctx.beginPath();
      ctx.moveTo(-8, -228);
      ctx.quadraticCurveTo(42, -130, 24, 24);
      ctx.lineTo(-20, 24);
      ctx.quadraticCurveTo(-22, -120, -8, -228);
      ctx.closePath();
      fillAndInk(ctx, '#e2e8f0', 3.4);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(2, -184, 12, 198);
    } else if (activeForm === 'dragon') {
      ctx.beginPath();
      ctx.ellipse(8, 52, 42, 72, 0, 0, Math.PI * 2);
      fillAndInk(ctx, '#dc2626', 3.4);
      for (const cxOff of [-30, -8, 14, 34]) {
        ctx.beginPath();
        ctx.moveTo(cxOff - 8, -8);
        ctx.quadraticCurveTo(cxOff - 14, -88, cxOff + 4, -134);
        ctx.quadraticCurveTo(cxOff + 12, -72, cxOff + 10, -8);
        ctx.closePath();
        fillAndInk(ctx, '#fef3c7', 2.6);
      }
    } else if (activeForm === 'storm') {
      drawToonCircle(ctx, 6, 36, 42, '#0284c7', 3.2);
      drawToonCircle(ctx, 4, -8, 32, '#7dd3fc', 3.0);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-16, -12);
      ctx.lineTo(-38, -76);
      ctx.lineTo(-8, -118);
      ctx.lineTo(-24, -188);
      ctx.moveTo(14, -14);
      ctx.lineTo(40, -78);
      ctx.lineTo(12, -126);
      ctx.lineTo(30, -194);
      ctx.stroke();
    }
  } else {
    switch (weaponProfile.archetype) {
      case 'dagger':
        renderBladeWeapon(ctx, weaponProfile, 114, 12, 50);
        break;
      case 'kris':
        renderBladeWeapon(ctx, weaponProfile, 128, 13, 54, { wavy: true });
        break;
      case 'shortSword':
        renderBladeWeapon(ctx, weaponProfile, 154, 16, 70);
        break;
      case 'rapier':
        renderBladeWeapon(ctx, weaponProfile, 206, 9, 64, { rapier: true });
        break;
      case 'scimitar':
        renderBladeWeapon(ctx, weaponProfile, 194, 19, 72, { curved: true });
        break;
      case 'katana':
        renderBladeWeapon(ctx, weaponProfile, 220, 14, 46, { katana: true });
        break;
      case 'longsword':
        renderBladeWeapon(ctx, weaponProfile, 200, 18, 92);
        break;
      case 'zweihander':
        renderBladeWeapon(ctx, weaponProfile, 236, 21, 118, { parryLugs: true });
        break;
      case 'flamberge':
        renderBladeWeapon(ctx, weaponProfile, 234, 21, 118, { wavy: true, parryLugs: true });
        break;
      case 'dragonboneCleaver':
      case 'voidReaver':
        renderSpecialArtifactWeapon(ctx, weaponProfile);
        break;
      case 'handAxe':
      case 'warAxe':
      case 'battleaxe':
        renderAxeWeapon(ctx, weaponProfile);
        break;
      case 'club':
      case 'mace':
      case 'morningstar':
      case 'flail':
      case 'whip':
      case 'warhammer':
        renderBluntWeapon(ctx, weaponProfile, swingArc);
        break;
      case 'spear':
      case 'trident':
      case 'halberd':
      case 'bardiche':
      case 'glaive':
      case 'scythe':
        renderPolearmWeapon(ctx, weaponProfile);
        break;
      case 'staff':
      case 'lajatang':
      case 'astralScepter':
        renderStaffWeapon(ctx, weaponProfile, time);
        break;
      case 'sling':
        renderRangedWeapon(ctx, weaponProfile, swingArc);
        handX = 0;
        handY = 22;
        break;
      case 'bow':
      case 'greatbow':
        renderRangedWeapon(ctx, weaponProfile, swingArc);
        handX = -8;
        handY = 4;
        handScale = 0.92;
        break;
      case 'handCannon':
      case 'crossbow':
      case 'repeatingArbalest':
        renderRangedWeapon(ctx, weaponProfile, swingArc);
        handX = 8;
        handY = 26;
        handScale = 0.95;
        break;
    }

    renderCartoonHandAndSleeve(ctx, player, activeForm, meldedSlots, handX, handY, handScale);
  }

  if (hitFlash > 0) {
    const alpha = Math.min(0.88, hitFlash * 0.95);
    ctx.strokeStyle = `rgba(255, 244, 178, ${alpha})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-42, -168);
    ctx.lineTo(24, -92);
    ctx.moveTo(-16, -180);
    ctx.lineTo(-52, -120);
    ctx.stroke();
  }

  ctx.restore();
}
