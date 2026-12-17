import * as THREE from 'three';
import { renderFirstPersonViewmodel } from './firstPersonView';
import type {
  EnemyArchetype,
  EnemyState,
  GodId,
  ItemCategory,
  PlayerState,
  ProjectileKind,
  SummonAllyKind,
  SwingKind,
  TownNpcRole,
  WeaponClass,
  WeaponElement,
  WeaponModel,
} from './types';

export type MobPose = 'idle' | 'move' | 'windup' | 'hurt' | 'dead';

export interface EnemyArchetypeAtlas {
  getTexture: (archetype: EnemyArchetype, pose: MobPose) => THREE.CanvasTexture;
  dispose: () => void;
}

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(r * factor)}, ${clamp(g * factor)}, ${clamp(b * factor)})`;
}

function makeNearestTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Authentic 1992 Might & Magic: World of Xeen 256-color MS-DOS VGA sprite post-process:
 * - Crisp hard alpha cutout (zero soft anti-aliased fringes)
 * - Bold 1px solid #0c090e black pixel silhouette outline
 * - Vibrant 1992 VGA fantasy chroma/contrast pop + top-left directional key light
 * - Ordered 4x4 Bayer checkerboard pixel dithering quantized to chunky VGA color ramps
 */
function applyDosSpriteDither(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  options?: { hurt?: boolean; dead?: boolean; rimDarkness?: number },
): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const alphaCopy = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    alphaCopy[i] = d[i * 4 + 3] > 88 ? 255 : 0;
  }

  const hurt = options?.hurt ?? false;
  const dead = options?.dead ?? false;
  const satBoost = dead ? 0.42 : 1.26;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (alphaCopy[idx] === 0) {
        d[p + 3] = 0;
        continue;
      }

      // Bold 1px World-of-Xeen black pixel outline around every opaque silhouette edge
      const isEdge =
        x === 0 ||
        x === w - 1 ||
        y === 0 ||
        y === h - 1 ||
        alphaCopy[idx - 1] === 0 ||
        alphaCopy[idx + 1] === 0 ||
        alphaCopy[idx - w] === 0 ||
        alphaCopy[idx + w] === 0;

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

      // Vivid 1992 VGA fantasy saturation & contrast pop
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      r = lum + (r - lum) * satBoost;
      g = lum + (g - lum) * satBoost;
      b = lum + (b - lum) * satBoost;

      // Top-left World of Xeen storybook directional key light + crisp deep shadow falloff
      const shadeBias = ((w * 0.44 - x) / w) * 20 + ((h * 0.36 - y) / h) * 16;
      r = (r - 122) * 1.1 + 124 + shadeBias;
      g = (g - 122) * 1.1 + 124 + shadeBias;
      b = (b - 122) * 1.1 + 124 + shadeBias;

      if (hurt) {
        r = r * 0.45 + 168;
        g = g * 0.32 + 22;
        b = b * 0.32 + 20;
      } else if (dead) {
        const dlum = r * 0.3 + g * 0.59 + b * 0.11;
        r = dlum * 0.72 + 20;
        g = dlum * 0.64 + 12;
        b = dlum * 0.58 + 10;
      }

      // Ordered 4x4 Bayer pixel dithering quantized to chunky 1992 MS-DOS VGA color steps
      const bayer = (BAYER_4X4[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 24;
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

/**
 * Paints a bold World-of-Xeen VGA shaded volume with crisp 1px dark interior ink rim.
 */
function drawShadedVolume(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  baseHex: string,
  rot = 0,
): void {
  const grad = ctx.createRadialGradient(
    x - rx * 0.36,
    y - ry * 0.36,
    Math.max(1, Math.min(rx, ry) * 0.1),
    x,
    y,
    Math.max(rx, ry) * 1.15,
  );
  grad.addColorStop(0, shadeHex(baseHex, 1.4));
  grad.addColorStop(0.5, baseHex);
  grad.addColorStop(1, shadeHex(baseHex, 0.42));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(1, rx), Math.max(1, ry), rot, 0, Math.PI * 2);
  ctx.fill();
  if (rx >= 3.5 && ry >= 3.5) {
    ctx.strokeStyle = 'rgba(14, 10, 18, 0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/**
 * Paints a shaded cylindrical limb segment with crisp dark pixel outline separation.
 */
function drawShadedLimb(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  baseHex: string,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  if (width >= 3.2) {
    ctx.strokeStyle = '#120d16';
    ctx.lineWidth = width + 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  const grad = ctx.createLinearGradient(
    x0 - nx * width * 0.6,
    y0 - ny * width * 0.6,
    x0 + nx * width * 0.6,
    y0 + ny * width * 0.6,
  );
  grad.addColorStop(0, shadeHex(baseHex, 1.34));
  grad.addColorStop(0.48, baseHex);
  grad.addColorStop(1, shadeHex(baseHex, 0.42));

  ctx.strokeStyle = grad;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

/**
 * Paints a shaded medieval tunic, cuirass, or cloak torso with crisp Xeen pixel ink borders.
 */
function drawShadedTorso(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  botY: number,
  topHalfW: number,
  botHalfW: number,
  baseHex: string,
): void {
  const grad = ctx.createLinearGradient(cx - topHalfW, topY, cx + topHalfW, topY);
  grad.addColorStop(0, shadeHex(baseHex, 1.32));
  grad.addColorStop(0.45, baseHex);
  grad.addColorStop(0.82, shadeHex(baseHex, 0.62));
  grad.addColorStop(1, shadeHex(baseHex, 0.38));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - topHalfW, topY);
  ctx.lineTo(cx + topHalfW, topY);
  ctx.lineTo(cx + botHalfW, botY);
  ctx.lineTo(cx - botHalfW, botY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(14, 10, 18, 0.72)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/**
 * Realistic DOS humanoid head with shadowed eye sockets, nose bridge, brow ridge, and jaw.
 * Optional subtle 1px melancholic tear glints for select weeping townsfolk.
 */
function drawRealisticHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  skinHex: string,
  eyeColor = '#1b1714',
  options?: {
    hairHex?: string;
    beardHex?: string;
    weeping?: boolean;
    helmetHex?: string;
    hoodHex?: string;
    horns?: boolean;
    glowEyes?: string;
    tusks?: boolean;
  },
): void {
  // Cranium & jaw
  drawShadedVolume(ctx, cx, cy, rx, ry, skinHex);

  // Brow shadow & eye sockets (realistic 1995 Daggerfall facial shading)
  ctx.fillStyle = shadeHex(skinHex, 0.56);
  ctx.fillRect(Math.round(cx - rx * 0.65), Math.round(cy - ry * 0.18), Math.round(rx * 1.3), Math.max(2, Math.round(ry * 0.28)));

  // Nose bridge highlight + shadow beneath nose
  ctx.fillStyle = shadeHex(skinHex, 1.22);
  ctx.fillRect(Math.round(cx - 1), Math.round(cy - ry * 0.1), 2, Math.max(2, Math.round(ry * 0.42)));
  ctx.fillStyle = shadeHex(skinHex, 0.62);
  ctx.fillRect(Math.round(cx - 1.5), Math.round(cy + ry * 0.3), 3, 1);

  // Expressive World-of-Xeen chunky pixel eyes with crisp 1px sclera/glint
  if (options?.glowEyes) {
    ctx.fillStyle = '#0e0a12';
    ctx.fillRect(Math.round(cx - rx * 0.5), Math.round(cy - ry * 0.14), 3, 3);
    ctx.fillRect(Math.round(cx + rx * 0.16), Math.round(cy - ry * 0.14), 3, 3);
    ctx.fillStyle = options.glowEyes;
    ctx.fillRect(Math.round(cx - rx * 0.45), Math.round(cy - ry * 0.08), 2, 2);
    ctx.fillRect(Math.round(cx + rx * 0.2), Math.round(cy - ry * 0.08), 2, 2);
  } else {
    ctx.fillStyle = '#f8f2e6';
    ctx.fillRect(Math.round(cx - rx * 0.5), Math.round(cy - ry * 0.08), 3, 2);
    ctx.fillRect(Math.round(cx + rx * 0.16), Math.round(cy - ry * 0.08), 3, 2);
    ctx.fillStyle = eyeColor;
    ctx.fillRect(Math.round(cx - rx * 0.4), Math.round(cy - ry * 0.08), 2, 2);
    ctx.fillRect(Math.round(cx + rx * 0.22), Math.round(cy - ry * 0.08), 2, 2);
  }

  // Expressive mouth & chin shadow
  ctx.fillStyle = shadeHex(skinHex, 0.44);
  ctx.fillRect(Math.round(cx - rx * 0.28), Math.round(cy + ry * 0.52), Math.max(3, Math.round(rx * 0.56)), 1);

  // Orcish lower tusks if applicable
  if (options?.tusks) {
    ctx.fillStyle = '#e8dec4';
    ctx.fillRect(Math.round(cx - rx * 0.38), Math.round(cy + ry * 0.34), 2, 3);
    ctx.fillRect(Math.round(cx + rx * 0.24), Math.round(cy + ry * 0.34), 2, 3);
  }

  // Subtle glistening tear lines (realistic 1px pale cerulean glint)
  if (options?.weeping) {
    ctx.fillStyle = '#a9daf2';
    ctx.fillRect(Math.round(cx - rx * 0.36), Math.round(cy + ry * 0.1), 1, Math.round(ry * 0.62));
    ctx.fillRect(Math.round(cx + rx * 0.28), Math.round(cy + ry * 0.1), 1, Math.round(ry * 0.58));
  }

  // Beard
  if (options?.beardHex) {
    drawShadedVolume(ctx, cx, cy + ry * 0.68, rx * 0.82, ry * 0.54, options.beardHex);
    ctx.fillStyle = shadeHex(options.beardHex, 0.65);
    ctx.fillRect(Math.round(cx - rx * 0.25), Math.round(cy + ry * 0.48), Math.round(rx * 0.5), 1);
  }

  // Hair cap
  if (options?.hairHex && !options.helmetHex && !options.hoodHex) {
    ctx.fillStyle = options.hairHex;
    ctx.beginPath();
    ctx.ellipse(cx, cy - ry * 0.38, rx * 1.06, ry * 0.68, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    // Side locks
    ctx.fillStyle = shadeHex(options.hairHex, 0.72);
    ctx.fillRect(Math.round(cx - rx * 1.02), Math.round(cy - ry * 0.42), 2, Math.round(ry * 0.95));
    ctx.fillRect(Math.round(cx + rx * 0.85), Math.round(cy - ry * 0.42), 2, Math.round(ry * 0.95));
  }

  // Medieval steel helmet
  if (options?.helmetHex) {
    drawShadedVolume(ctx, cx, cy - ry * 0.32, rx * 1.12, ry * 0.78, options.helmetHex);
    // Nasal bar & cheek guards
    ctx.fillStyle = shadeHex(options.helmetHex, 0.85);
    ctx.fillRect(Math.round(cx - 1), Math.round(cy - ry * 0.35), 2, Math.round(ry * 0.85));
    ctx.fillRect(Math.round(cx - rx * 1.05), Math.round(cy - ry * 0.2), 2, Math.round(ry * 0.8));
    ctx.fillRect(Math.round(cx + rx * 0.88), Math.round(cy - ry * 0.2), 2, Math.round(ry * 0.8));
    // Specular steel glint
    ctx.fillStyle = shadeHex(options.helmetHex, 1.48);
    ctx.fillRect(Math.round(cx - rx * 0.55), Math.round(cy - ry * 0.72), Math.round(rx * 0.42), 2);
  }

  // Hooded cowl
  if (options?.hoodHex) {
    drawShadedVolume(ctx, cx, cy - ry * 0.15, rx * 1.24, ry * 1.16, options.hoodHex);
    // Dark recessed interior
    ctx.fillStyle = '#120f12';
    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 0.05, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    if (options.glowEyes) {
      ctx.fillStyle = options.glowEyes;
      ctx.fillRect(Math.round(cx - rx * 0.36), Math.round(cy - ry * 0.04), 2, 2);
      ctx.fillRect(Math.round(cx + rx * 0.18), Math.round(cy - ry * 0.04), 2, 2);
    }
  }

  // Curved horns
  if (options?.horns) {
    ctx.strokeStyle = '#d4c39c';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.75, cy - ry * 0.52);
    ctx.quadraticCurveTo(cx - rx * 1.75, cy - ry * 1.1, cx - rx * 1.2, cy - ry * 1.72);
    ctx.moveTo(cx + rx * 0.75, cy - ry * 0.52);
    ctx.quadraticCurveTo(cx + rx * 1.75, cy - ry * 1.1, cx + rx * 1.2, cy - ry * 1.72);
    ctx.stroke();
  }
}

function drawGroundShadow(ctx: CanvasRenderingContext2D, cx: number, y: number, rx: number, ry: number): void {
  ctx.fillStyle = 'rgba(12, 10, 8, 0.42)';
  ctx.beginPath();
  ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSteelBlade(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  bladeHex = '#b8c4ce',
  hiltHex = '#9e7c3e',
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  // Blade bevels (light side & shadow side)
  ctx.fillStyle = shadeHex(bladeHex, 1.3);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0 + nx * width * 0.5, y0 + ny * width * 0.5);
  ctx.lineTo(x1, y1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shadeHex(bladeHex, 0.65);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0 - nx * width * 0.5, y0 - ny * width * 0.5);
  ctx.lineTo(x1, y1);
  ctx.closePath();
  ctx.fill();

  // Crossguard
  ctx.strokeStyle = hiltHex;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x0 - nx * width * 1.25, y0 - ny * width * 1.25);
  ctx.lineTo(x0 + nx * width * 1.25, y0 + ny * width * 1.25);
  ctx.stroke();

  // Grip
  ctx.strokeStyle = '#4e3522';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0 - ux * 6, y0 - uy * 6);
  ctx.stroke();
}

function drawWoodenShield(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  faceHex: string,
  rimHex = '#8d98a2',
): void {
  drawShadedVolume(ctx, x, y, rx, ry, rimHex);
  drawShadedVolume(ctx, x, y, rx * 0.78, ry * 0.78, faceHex);
  // Iron boss
  drawShadedVolume(ctx, x, y, Math.max(2, rx * 0.28), Math.max(2, ry * 0.28), '#c8d2dc');
}

function drawEnemySprite(archetype: EnemyArchetype, pose: MobPose): THREE.CanvasTexture {
  const isColossal =
    archetype === 'cinderDragon' ||
    archetype === 'frostWyrm' ||
    archetype === 'mireHydra' ||
    archetype === 'abyssalHydra' ||
    archetype === 'voidSovereign';
  const isWide =
    archetype === 'centaur' ||
    archetype === 'yaktaur' ||
    archetype === 'ogre' ||
    archetype === 'iceFiend' ||
    archetype === 'gigaDread' ||
    archetype === 'magmaWarden' ||
    archetype === 'vaultTitan' ||
    archetype === 'paleStrider' ||
    archetype === 'bellColossus' ||
    archetype === 'velvetLeviathan' ||
    archetype === 'saltGlassSeraph' ||
    archetype === 'abyssalAbomination';
  const w = isColossal ? 112 : isWide ? 80 : 64;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const cx = w * 0.5;
  const stride = pose === 'move' ? 4 : 0;
  const lift = pose === 'windup' ? -5 : pose === 'hurt' ? 2 : 0;

  if (pose === 'dead') {
    // Fallen corpse mound on dungeon floor
    drawGroundShadow(ctx, cx, h - 10, w * 0.36, 7);
    const corpseColors: Record<EnemyArchetype, [string, string]> = {
      killerBee: ['#c99c28', '#221e19'],
      crimsonImp: ['#8f2922', '#4a1814'],
      hobgoblin: ['#647347', '#5a432d'],
      centaur: ['#7d4a2b', '#8e735b'],
      yaktaur: ['#5c4230', '#707880'],
      orcWizard: ['#4f6b40', '#2d3b54'],
      deepElfPyro: ['#8b8591', '#8c2822'],
      iceFiend: ['#6fa5c2', '#355c78'],
      floatingEye: ['#9e5b5b', '#4d1b1e'],
      acidBlob: ['#4da63f', '#276322'],
      orcPriest: ['#536d45', '#876335'],
      necromancer: ['#2e2d34', '#9e9784'],
      skeleton: ['#cfc4a6', '#7a705b'],
      spriggan: ['#4e703f', '#6b4d2e'],
      ogre: ['#7a6852', '#523b26'],
      gargoyle: ['#686e73', '#3f4448'],
      deathKnight: ['#2c3038', '#7d2020'],
      gigaDread: ['#8c2320', '#484a50'],
      magmaWarden: ['#3b2420', '#d95d22'],
      swampHag: ['#3d5436', '#6b8c4e'],
      redTransmigrant: ['#8c2a24', '#c9a452'],
      vaultTitan: ['#454a54', '#c99e3e'],
      dreadCaptain: ['#4a1b1b', '#707a85'],
      obsidianLich: ['#1d212b', '#78c0e8'],
      ashSeraph: ['#8e969e', '#d6c89a'],
      plagueColossus: ['#46523e', '#94c45c'],
      abyssalExecutioner: ['#2a2328', '#b83c48'],
      hollowSaint: ['#b8b0a4', '#7a222b'],
      glassMoth: ['#9ec8dc', '#4b6b88'],
      ironVulture: ['#4f565e', '#262b30'],
      calendarLocust: ['#a8893c', '#54401d'],
      paleStrider: ['#cfd8e2', '#7090ad'],
      bellColossus: ['#9a7e4a', '#4c3b20'],
      velvetLeviathan: ['#5a284e', '#261028'],
      saltGlassSeraph: ['#d9e6ee', '#78acc8'],
      cultAcolyte: ['#2b1426', '#7c2d4a'],
      cultHierophant: ['#1d0c1f', '#d4a33a'],
      cinderDragon: ['#7a1d17', '#d97626'],
      frostWyrm: ['#356a8c', '#8fd6eb'],
      mireHydra: ['#295938', '#76bd42'],
      abyssalHydra: ['#38164a', '#cfa438'],
      neunoxEye: ['#6e1d5e', '#d948a0'],
      wretchedStar: ['#3b2a66', '#66f2ff'],
      abyssalAbomination: ['#541c38', '#9e3b5c'],
      voidSovereign: ['#260d3d', '#e84aff'],
      goblin: ['#5b7344', '#473626'],
      gnoll: ['#8a6a42', '#4c3824'],
      adder: ['#487a38', '#a3c94b'],
      orcWarrior: ['#4c693d', '#6e7680'],
      scorpion: ['#703d22', '#261710'],
      troll: ['#5d7850', '#3d4d35'],
      wraith: ['#587494', '#b8d8f0'],
      vampire: ['#381c28', '#c43b4b'],
      twoHeadedOgre: ['#8a6b4d', '#543b24'],
      deepTroll: ['#4a5259', '#6e7b85'],
      stoneGiant: ['#757a80', '#484c52'],
      fireGiant: ['#9e301c', '#f59e0b'],
      frostGiant: ['#4e7ea3', '#bce3fa'],
      stormDragon: ['#2b5485', '#7dd3fc'],
      shadowDragon: ['#241b2e', '#6d4b8c'],
      goldenDragon: ['#b88a1e', '#fde047'],
      shiningEye: ['#d9c94a', '#a855f7'],
      cacodemon: ['#9e2a38', '#e879f9'],
      orbOfFire: ['#dc2626', '#fef08a'],
      brimstoneFiend: ['#7f1d1d', '#fb923c'],
      ancientLich: ['#1e1b2e', '#c084fc'],
    };
    const [c1, c2] = corpseColors[archetype] ?? ['#6e6a64', '#383430'];
    drawShadedVolume(ctx, cx - 8, h - 14, w * 0.24, 9, c1, -0.15);
    drawShadedVolume(ctx, cx + 10, h - 13, w * 0.18, 7, c2, 0.2);
    // Dark crimson blood puddle (except skeleton/gargoyle/acidBlob)
    if (archetype !== 'skeleton' && archetype !== 'gargoyle') {
      ctx.fillStyle = archetype === 'acidBlob' ? '#4fb839' : '#631414';
      ctx.beginPath();
      ctx.ellipse(cx + 2, h - 8, w * 0.28, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (archetype === 'skeleton') {
      drawShadedVolume(ctx, cx + 14, h - 16, 5, 5, '#dfd4b8');
      ctx.fillStyle = '#191614';
      ctx.fillRect(cx + 12, h - 17, 2, 2);
      ctx.fillRect(cx + 16, h - 17, 2, 2);
    }
    applyDosSpriteDither(ctx, w, h, { dead: true, rimDarkness: 0.36 });
    return makeNearestTexture(canvas);
  }

  switch (archetype) {
    case 'killerBee': {
      const hoverY = 44 + (pose === 'move' ? -4 : 0) + lift;
      // Airborne enemy: no drawn-on 2D sprite shadow (3D scene casts ground shadow below)
      // Translucent veined insect wings
      ctx.fillStyle = 'rgba(218, 232, 240, 0.72)';
      const wingSpread = pose === 'windup' ? 0.55 : pose === 'move' ? 0.2 : 0.38;
      ctx.beginPath();
      ctx.ellipse(cx - 14, hoverY - 12, 14, 6, -wingSpread, 0, Math.PI * 2);
      ctx.ellipse(cx + 14, hoverY - 12, 14, 6, wingSpread, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#697882';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 4, hoverY - 10);
      ctx.lineTo(cx - 22, hoverY - 15);
      ctx.moveTo(cx + 4, hoverY - 10);
      ctx.lineTo(cx + 22, hoverY - 15);
      ctx.stroke();

      // Segmented chitin abdomen with ochre & charcoal bands
      drawShadedVolume(ctx, cx, hoverY + 14, 10, 14, '#c79726');
      ctx.fillStyle = '#241e18';
      ctx.fillRect(cx - 9, hoverY + 8, 18, 3);
      ctx.fillRect(cx - 8, hoverY + 15, 16, 3);
      ctx.fillRect(cx - 6, hoverY + 21, 12, 3);
      // Stinger
      ctx.fillStyle = '#1a1512';
      ctx.beginPath();
      ctx.moveTo(cx - 2, hoverY + 27);
      ctx.lineTo(cx + 2, hoverY + 27);
      ctx.lineTo(cx, hoverY + 35);
      ctx.closePath();
      ctx.fill();

      // Fuzzy thorax
      drawShadedVolume(ctx, cx, hoverY - 2, 11, 9, '#3d3326');
      // 6 jointed legs
      for (const side of [-1, 1]) {
        drawShadedLimb(ctx, cx + side * 8, hoverY, cx + side * 16, hoverY + 9, 2, '#2b231b');
        drawShadedLimb(ctx, cx + side * 7, hoverY + 4, cx + side * 14, hoverY + 16, 2, '#2b231b');
      }
      // Head + compound eyes + mandibles
      drawShadedVolume(ctx, cx, hoverY - 11, 7, 6, '#2b241c');
      drawShadedVolume(ctx, cx - 5, hoverY - 12, 3, 4, '#7a251c');
      drawShadedVolume(ctx, cx + 5, hoverY - 12, 3, 4, '#7a251c');
      ctx.strokeStyle = '#1c1712';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 3, hoverY - 16);
      ctx.lineTo(cx - 9, hoverY - 24);
      ctx.moveTo(cx + 3, hoverY - 16);
      ctx.lineTo(cx + 9, hoverY - 24);
      ctx.stroke();
      break;
    }

    case 'crimsonImp': {
      const yOff = 12 + lift;
      drawGroundShadow(ctx, cx, h - 8, 15, 4);
      // Bat wings
      ctx.fillStyle = '#5c1816';
      ctx.beginPath();
      ctx.moveTo(cx - 4, 34 + yOff);
      ctx.lineTo(cx - 26, 20 + yOff);
      ctx.lineTo(cx - 22, 42 + yOff);
      ctx.lineTo(cx - 12, 38 + yOff);
      ctx.closePath();
      ctx.moveTo(cx + 4, 34 + yOff);
      ctx.lineTo(cx + 26, 20 + yOff);
      ctx.lineTo(cx + 22, 42 + yOff);
      ctx.lineTo(cx + 12, 38 + yOff);
      ctx.closePath();
      ctx.fill();
      // Barbed tail
      ctx.strokeStyle = '#8c221c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + 4, 56 + yOff);
      ctx.quadraticCurveTo(cx + 22, 60 + yOff, cx + 18, 44 + yOff);
      ctx.stroke();
      // Legs (digitigrade)
      drawShadedLimb(ctx, cx - 6, 56 + yOff, cx - 9 - stride, 72 + yOff, 4.5, '#99261f');
      drawShadedLimb(ctx, cx + 6, 56 + yOff, cx + 9 + stride, 72 + yOff, 4.5, '#99261f');
      // Wiry crimson torso with rib shading
      drawShadedTorso(ctx, cx, 34 + yOff, 58 + yOff, 9, 7, '#b53226');
      ctx.fillStyle = '#751c16';
      ctx.fillRect(cx - 5, 42 + yOff, 10, 1);
      ctx.fillRect(cx - 4, 46 + yOff, 8, 1);
      // Arms + claws/trident
      drawShadedLimb(ctx, cx - 9, 38 + yOff, cx - 17, pose === 'windup' ? 24 + yOff : 48 + yOff, 3.8, '#a62a20');
      drawShadedLimb(ctx, cx + 9, 38 + yOff, cx + 18, pose === 'windup' ? 20 + yOff : 44 + yOff, 3.8, '#a62a20');
      // Iron trident
      ctx.strokeStyle = '#5e656d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + 18, 12 + yOff);
      ctx.lineTo(cx + 18, 66 + yOff);
      ctx.moveTo(cx + 14, 19 + yOff);
      ctx.lineTo(cx + 22, 19 + yOff);
      ctx.moveTo(cx + 14, 19 + yOff);
      ctx.lineTo(cx + 14, 11 + yOff);
      ctx.moveTo(cx + 22, 19 + yOff);
      ctx.lineTo(cx + 22, 11 + yOff);
      ctx.stroke();
      // Horned devil head
      drawRealisticHead(ctx, cx, 26 + yOff, 6.5, 7, '#ba3428', '#ffe36e', { horns: true, glowEyes: '#ffe066' });
      break;
    }

    case 'hobgoblin': {
      const yOff = 6 + lift;
      drawGroundShadow(ctx, cx, h - 8, 17, 5);
      // Boots & legs
      drawShadedLimb(ctx, cx - 7, 60 + yOff, cx - 9 - stride, 80 + yOff, 5.5, '#59422e');
      drawShadedLimb(ctx, cx + 7, 60 + yOff, cx + 9 + stride, 80 + yOff, 5.5, '#59422e');
      // Patched leather jerkin over hunched torso
      drawShadedTorso(ctx, cx, 34 + yOff, 62 + yOff, 12, 10, '#6e5237');
      // Belt
      ctx.fillStyle = '#36271a';
      ctx.fillRect(cx - 10, 52 + yOff, 20, 4);
      ctx.fillStyle = '#b8964c';
      ctx.fillRect(cx - 2, 52 + yOff, 4, 4);
      // Arms
      drawShadedLimb(ctx, cx - 12, 38 + yOff, cx - 19, 53 + yOff, 4.8, '#6f7e4b');
      drawShadedLimb(ctx, cx + 12, 38 + yOff, cx + 19, pose === 'windup' ? 24 + yOff : 49 + yOff, 4.8, '#6f7e4b');
      // Wooden buckler on left
      drawWoodenShield(ctx, cx - 19, 52 + yOff, 8, 10, '#784e2c', '#7a8086');
      // Iron-studded club on right
      const clubTopY = pose === 'windup' ? 8 + yOff : 26 + yOff;
      drawShadedLimb(ctx, cx + 19, pose === 'windup' ? 25 + yOff : 50 + yOff, cx + 22, clubTopY, 5, '#6b4728');
      ctx.fillStyle = '#b8c0c8';
      ctx.fillRect(cx + 20, clubTopY + 3, 2, 2);
      ctx.fillRect(cx + 23, clubTopY + 8, 2, 2);
      // Hobgoblin head
      drawRealisticHead(ctx, cx, 25 + yOff, 7, 7.5, '#71804d', '#d9a432', { tusks: true, helmetHex: '#5e646b' });
      break;
    }

    case 'centaur': {
      const yOff = 2 + lift;
      drawGroundShadow(ctx, cx, h - 8, 30, 6);
      // Equine hindquarters & chestnut body
      drawShadedLimb(ctx, cx - 22, 58 + yOff, cx - 26 - stride, 84 + yOff, 5.5, '#7c4829');
      drawShadedLimb(ctx, cx - 14, 60 + yOff, cx - 15 + stride, 84 + yOff, 5.5, '#6b3c20');
      drawShadedLimb(ctx, cx + 8, 60 + yOff, cx + 11 - stride, 84 + yOff, 5.5, '#7c4829');
      drawShadedLimb(ctx, cx + 16, 58 + yOff, cx + 20 + stride, 84 + yOff, 5.5, '#6b3c20');
      // Hooves
      ctx.fillStyle = '#261e18';
      for (const hx of [cx - 26 - stride, cx - 15 + stride, cx + 11 - stride, cx + 20 + stride]) {
        ctx.fillRect(Math.round(hx - 3), 82 + yOff, 6, 4);
      }
      // Flowing tail
      drawShadedLimb(ctx, cx - 25, 48 + yOff, cx - 34, 66 + yOff, 4, '#2f1e14');
      // Horse barrel torso
      drawShadedVolume(ctx, cx - 4, 52 + yOff, 24, 11, '#8c522f');
      // Human torso rising from front horse shoulders
      drawShadedTorso(ctx, cx + 10, 26 + yOff, 48 + yOff, 10, 9, '#9e7454');
      // Leather cuirass & quiver
      drawShadedTorso(ctx, cx + 10, 29 + yOff, 45 + yOff, 9, 8, '#5b402a');
      // Head
      drawRealisticHead(ctx, cx + 10, 18 + yOff, 6.2, 6.8, '#c79772', '#1d1610', { hairHex: '#3b2416', beardHex: '#3b2416' });
      // Archer arms drawing longbow
      drawShadedLimb(ctx, cx + 17, 30 + yOff, cx + 28, 33 + yOff, 4, '#c2926d');
      drawShadedLimb(ctx, cx + 2, 31 + yOff, cx + 14, 34 + yOff, 4, '#c2926d');
      // Recurve bow & nocked arrow
      ctx.strokeStyle = '#996432';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx + 22, 33 + yOff, 14, -Math.PI * 0.44, Math.PI * 0.44);
      ctx.stroke();
      ctx.strokeStyle = '#e4dcc8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + 24, 19 + yOff);
      ctx.lineTo(cx + (pose === 'windup' ? 14 : 20), 33 + yOff);
      ctx.lineTo(cx + 24, 47 + yOff);
      ctx.stroke();
      ctx.strokeStyle = '#c8c4b8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + 14, 33 + yOff);
      ctx.lineTo(cx + 36, 33 + yOff);
      ctx.stroke();
      break;
    }

    case 'yaktaur': {
      const yOff = 2 + lift;
      drawGroundShadow(ctx, cx, h - 8, 31, 6);
      // Heavy shaggy yak legs
      drawShadedLimb(ctx, cx - 22, 56 + yOff, cx - 25 - stride, 84 + yOff, 7, '#4d3728');
      drawShadedLimb(ctx, cx - 12, 58 + yOff, cx - 13 + stride, 84 + yOff, 7, '#3f2c1f');
      drawShadedLimb(ctx, cx + 8, 58 + yOff, cx + 11 - stride, 84 + yOff, 7, '#4d3728');
      drawShadedLimb(ctx, cx + 18, 56 + yOff, cx + 21 + stride, 84 + yOff, 7, '#3f2c1f');
      // Shaggy yak barrel body
      drawShadedVolume(ctx, cx - 4, 52 + yOff, 26, 13, '#5c412e');
      // Broad horned torso & iron breastplate
      drawShadedTorso(ctx, cx + 8, 24 + yOff, 48 + yOff, 13, 11, '#636c75');
      // Fur collar
      drawShadedVolume(ctx, cx + 8, 26 + yOff, 14, 5, '#473123');
      // Yak head with wide curving horns
      drawRealisticHead(ctx, cx + 8, 17 + yOff, 7.5, 7.5, '#6b4d38', '#f2be42', { horns: true });
      // Heavy siege crossbow
      drawShadedLimb(ctx, cx + 16, 31 + yOff, cx + 27, 36 + yOff, 5, '#5e4331');
      ctx.fillStyle = '#5c3c22';
      ctx.fillRect(cx + 14, 33 + yOff, 22, 4);
      ctx.fillStyle = '#8b96a2';
      ctx.fillRect(cx + 26, 24 + yOff, 4, 22);
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(cx + 32, 34 + yOff, 5, 2);
      break;
    }

    case 'orcWizard': {
      const yOff = 4 + lift;
      drawGroundShadow(ctx, cx, h - 8, 18, 5);
      // Tattered indigo/slate wizard robes to ground
      drawShadedTorso(ctx, cx, 32 + yOff, 82 + yOff, 12, 16, '#2b3d54');
      // Gold embroidered stole
      ctx.fillStyle = '#b89442';
      ctx.fillRect(cx - 2, 32 + yOff, 4, 44);
      // Sleeves & orc hands
      drawShadedLimb(ctx, cx - 11, 36 + yOff, cx - 19, pose === 'windup' ? 24 + yOff : 48 + yOff, 5.5, '#2b3d54');
      drawShadedLimb(ctx, cx + 11, 36 + yOff, cx + 19, 46 + yOff, 5.5, '#2b3d54');
      drawShadedVolume(ctx, cx - 19, pose === 'windup' ? 23 + yOff : 49 + yOff, 3.5, 3.5, '#597547');
      drawShadedVolume(ctx, cx + 19, 47 + yOff, 3.5, 3.5, '#597547');
      // Knotted ironwood staff with blazing ember top
      drawShadedLimb(ctx, cx + 20, 14 + yOff, cx + 20, 82 + yOff, 3.2, '#5e4026');
      drawShadedVolume(ctx, cx + 20, 13 + yOff, pose === 'windup' ? 6.5 : 4.5, pose === 'windup' ? 6.5 : 4.5, '#e86a2a');
      drawShadedVolume(ctx, cx + 20, 12 + yOff, 2.5, 2.5, '#fff09c');
      // Orc head + weathered pointed hat
      drawRealisticHead(ctx, cx, 23 + yOff, 6.8, 7.2, '#5a7848', '#e6a832', { tusks: true });
      ctx.fillStyle = '#223145';
      ctx.beginPath();
      ctx.moveTo(cx - 12, 18 + yOff);
      ctx.lineTo(cx + 12, 18 + yOff);
      ctx.lineTo(cx + 2, 3 + yOff);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'deepElfPyro': {
      const yOff = 2 + lift;
      drawGroundShadow(ctx, cx, h - 8, 16, 4);
      // Tall slender crimson-and-obsidian mage coat
      drawShadedLimb(ctx, cx - 5, 62 + yOff, cx - 6 - stride, 84 + yOff, 4.2, '#2a2224');
      drawShadedLimb(ctx, cx + 5, 62 + yOff, cx + 6 + stride, 84 + yOff, 4.2, '#2a2224');
      drawShadedTorso(ctx, cx, 30 + yOff, 74 + yOff, 10, 13, '#8f2420');
      // Gold trim & sash
      ctx.fillStyle = '#d4a644';
      ctx.fillRect(cx - 9, 48 + yOff, 18, 3);
      ctx.fillRect(cx - 2, 30 + yOff, 4, 42);
      // Slender arms conjuring fire orb
      drawShadedLimb(ctx, cx - 10, 33 + yOff, cx - 16, pose === 'windup' ? 22 + yOff : 42 + yOff, 3.8, '#7a1f1c');
      drawShadedLimb(ctx, cx + 10, 33 + yOff, cx + 16, pose === 'windup' ? 22 + yOff : 42 + yOff, 3.8, '#7a1f1c');
      // Flame orb
      const orbY = pose === 'windup' ? 18 + yOff : 38 + yOff;
      drawShadedVolume(ctx, cx + 17, orbY, pose === 'windup' ? 7 : 4.5, pose === 'windup' ? 7 : 4.5, '#f06424');
      drawShadedVolume(ctx, cx + 17, orbY, 3, 3, '#fff09c');
      // Ash-skinned elf head + silver hair & pointed ears
      drawRealisticHead(ctx, cx, 21 + yOff, 5.5, 6.8, '#9e97a3', '#e85b35', { hairHex: '#d8d4dc' });
      // Pointed ears
      ctx.fillStyle = '#9e97a3';
      ctx.fillRect(cx - 9, 20 + yOff, 4, 2);
      ctx.fillRect(cx + 5, 20 + yOff, 4, 2);
      break;
    }

    case 'iceFiend': {
      const yOff = lift;
      drawGroundShadow(ctx, cx, h - 8, 28, 6);
      // Jagged crystalline wings
      ctx.fillStyle = '#5389ab';
      ctx.beginPath();
      ctx.moveTo(cx - 6, 32 + yOff);
      ctx.lineTo(cx - 34, 12 + yOff);
      ctx.lineTo(cx - 28, 44 + yOff);
      ctx.lineTo(cx - 12, 42 + yOff);
      ctx.closePath();
      ctx.moveTo(cx + 6, 32 + yOff);
      ctx.lineTo(cx + 34, 12 + yOff);
      ctx.lineTo(cx + 28, 44 + yOff);
      ctx.lineTo(cx + 12, 42 + yOff);
      ctx.closePath();
      ctx.fill();
      // Towering muscular frost-fiend legs
      drawShadedLimb(ctx, cx - 9, 54 + yOff, cx - 12 - stride, 84 + yOff, 6.5, '#669db8');
      drawShadedLimb(ctx, cx + 9, 54 + yOff, cx + 12 + stride, 84 + yOff, 6.5, '#669db8');
      // Broad frost-ribbed chest
      drawShadedTorso(ctx, cx, 26 + yOff, 56 + yOff, 15, 11, '#84b9d4');
      ctx.fillStyle = '#c9ebfc';
      ctx.fillRect(cx - 9, 34 + yOff, 18, 2);
      ctx.fillRect(cx - 7, 40 + yOff, 14, 2);
      ctx.fillRect(cx - 5, 46 + yOff, 10, 2);
      // Arms + frost halberd
      drawShadedLimb(ctx, cx - 15, 30 + yOff, cx - 23, 49 + yOff, 5.5, '#6fa5c2');
      drawShadedLimb(ctx, cx + 15, 30 + yOff, cx + 24, pose === 'windup' ? 18 + yOff : 46 + yOff, 5.5, '#6fa5c2');
      drawShadedLimb(ctx, cx + 25, 10 + yOff, cx + 25, 84 + yOff, 3, '#3b586e');
      drawSteelBlade(ctx, cx + 25, 22 + yOff, cx + 34, 10 + yOff, 8, '#bfe8ff', '#5389ab');
      // Horned skull-like demon head
      drawRealisticHead(ctx, cx, 18 + yOff, 7, 7.5, '#9ed0e8', '#14304a', { horns: true, glowEyes: '#e8ffff' });
      break;
    }

    case 'floatingEye': {
      const hoverY = 42 + (pose === 'move' ? -4 : 0) + lift;
      // Airborne enemy: no drawn-on 2D sprite shadow
      // Trailing fleshy optic-nerve tendrils (Psycho Patrol R / Doom aesthetic)
      for (let i = -2; i <= 2; i++) {
        ctx.strokeStyle = i % 2 === 0 ? '#8c3b3b' : '#b56c64';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx + i * 5, hoverY + 14);
        ctx.quadraticCurveTo(cx + i * 8 + stride, hoverY + 26, cx + i * 6, hoverY + 36);
        ctx.stroke();
      }
      // Veined fleshy sclera orb
      drawShadedVolume(ctx, cx, hoverY, 19, 19, '#d9c6be');
      // Crimson bloodshot veins
      ctx.strokeStyle = '#9c2626';
      ctx.lineWidth = 1;
      for (const a of [0.3, 1.1, 2.2, 3.5, 4.4, 5.5]) {
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 18, hoverY + Math.sin(a) * 18);
        ctx.lineTo(cx + Math.cos(a + 0.14) * 11, hoverY + Math.sin(a + 0.14) * 11);
        ctx.stroke();
      }
      // Deep emerald-amber realistic iris + dilated pupil
      drawShadedVolume(ctx, cx, hoverY, 9.5, 9.5, pose === 'windup' ? '#d9483b' : '#437a64');
      drawShadedVolume(ctx, cx, hoverY, 4.5, 4.5, '#0c0c0e');
      // Wet specular highlight
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 5, hoverY - 6, 3, 3);
      ctx.fillRect(cx - 2, hoverY - 3, 1, 1);
      break;
    }

    case 'acidBlob': {
      const squish = pose === 'windup' ? 4 : pose === 'move' ? -2 : 0;
      drawGroundShadow(ctx, cx, h - 8, 22, 5);
      // Glistening protoplasm dome
      drawShadedVolume(ctx, cx, 64 - squish * 0.5, 22 - squish * 0.4, 20 + squish, '#4da83b');
      drawShadedVolume(ctx, cx - 5, 58 - squish, 11, 9, '#7bd44c');
      // Suspended bleached skull & rib bone inside translucent acid slime!
      drawShadedVolume(ctx, cx + 4, 62, 5, 5.5, '#d9d0b2');
      ctx.fillStyle = '#294d21';
      ctx.fillRect(cx + 2, 61, 2, 2);
      ctx.fillRect(cx + 5, 61, 2, 2);
      // Caustic bubbles
      drawShadedVolume(ctx, cx - 10, 50 - squish, 3.2, 3.2, '#b6f279');
      drawShadedVolume(ctx, cx + 11, 56, 2.5, 2.5, '#b6f279');
      drawShadedVolume(ctx, cx - 2, 70, 2.8, 2.8, '#8be05a');
      break;
    }

    case 'orcPriest': {
      const yOff = 4 + lift;
      drawGroundShadow(ctx, cx, h - 8, 18, 5);
      // Greaves & scarlet cassock
      drawShadedLimb(ctx, cx - 6, 62 + yOff, cx - 7 - stride, 82 + yOff, 5.5, '#59422b');
      drawShadedLimb(ctx, cx + 6, 62 + yOff, cx + 7 + stride, 82 + yOff, 5.5, '#59422b');
      drawShadedTorso(ctx, cx, 31 + yOff, 76 + yOff, 13, 14, '#7d2620');
      // Hammered bronze cuirass over robes
      drawShadedTorso(ctx, cx, 32 + yOff, 52 + yOff, 12, 10, '#9e7a3c');
      // Arms + flanged war mace
      drawShadedLimb(ctx, cx - 12, 35 + yOff, cx - 18, 52 + yOff, 5, '#5b7546');
      drawShadedLimb(ctx, cx + 12, 35 + yOff, cx + 19, pose === 'windup' ? 20 + yOff : 46 + yOff, 5, '#5b7546');
      const maceY = pose === 'windup' ? 10 + yOff : 26 + yOff;
      drawShadedLimb(ctx, cx + 19, pose === 'windup' ? 22 + yOff : 47 + yOff, cx + 19, maceY, 2.6, '#593b22');
      drawShadedVolume(ctx, cx + 19, maceY, 5.5, 5.5, '#c29c4a');
      // Orc priest head + bronze mitre/circlet
      drawRealisticHead(ctx, cx, 23 + yOff, 7, 7.2, '#5c7847', '#f2b830', { tusks: true, helmetHex: '#9e7a3c' });
      break;
    }

    case 'necromancer': {
      const yOff = 3 + lift;
      drawGroundShadow(ctx, cx, h - 8, 17, 5);
      // Weathered charcoal funerary mantle
      drawShadedTorso(ctx, cx, 29 + yOff, 84 + yOff, 12, 16, '#2b2c33');
      // Bone rib-clasp embroidery down the front
      ctx.fillStyle = '#c4baa0';
      for (let ry = 38; ry <= 54; ry += 5) {
        ctx.fillRect(cx - 5, ry + yOff, 10, 2);
      }
      // Arms
      drawShadedLimb(ctx, cx - 11, 34 + yOff, cx - 18, pose === 'windup' ? 22 + yOff : 48 + yOff, 4.8, '#26272e');
      drawShadedLimb(ctx, cx + 11, 34 + yOff, cx + 19, 46 + yOff, 4.8, '#26272e');
      // Scythe-staff
      drawShadedLimb(ctx, cx + 20, 12 + yOff, cx + 20, 84 + yOff, 2.8, '#4a3a2a');
      drawSteelBlade(ctx, cx + 20, 14 + yOff, cx + 4, 20 + yOff, 5.5, '#a8b5bd', '#7a705b');
      // Pale necrotic orb in left hand
      if (pose === 'windup') {
        drawShadedVolume(ctx, cx - 18, 19 + yOff, 5.5, 5.5, '#7de68a');
      }
      // Deep hooded cowl with glowing cold eyes
      drawRealisticHead(ctx, cx, 21 + yOff, 6.5, 7, '#a8a296', '#7de68a', { hoodHex: '#25262e', glowEyes: '#8ff09c' });
      break;
    }

    case 'skeleton': {
      const yOff = 4 + lift;
      drawGroundShadow(ctx, cx, h - 8, 16, 4);
      // Articulated femurs & tibiae
      drawShadedLimb(ctx, cx - 5, 56 + yOff, cx - 7 - stride, 70 + yOff, 3.2, '#d1c5a7');
      drawShadedLimb(ctx, cx - 7 - stride, 70 + yOff, cx - 6 - stride, 83 + yOff, 3, '#c4b898');
      drawShadedLimb(ctx, cx + 5, 56 + yOff, cx + 7 + stride, 70 + yOff, 3.2, '#d1c5a7');
      drawShadedLimb(ctx, cx + 7 + stride, 70 + yOff, cx + 6 + stride, 83 + yOff, 3, '#c4b898');
      // Pelvis & spine
      drawShadedVolume(ctx, cx, 55 + yOff, 8, 4, '#c7ba9c');
      drawShadedLimb(ctx, cx, 31 + yOff, cx, 54 + yOff, 3, '#d4c8aa');
      // Ribcage
      ctx.strokeStyle = '#d9ceb0';
      ctx.lineWidth = 2;
      for (let ry = 35; ry <= 47; ry += 4) {
        ctx.beginPath();
        ctx.ellipse(cx, ry + yOff, 8.5 - (ry - 35) * 0.18, 2.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Skeletal arms
      drawShadedLimb(ctx, cx - 9, 34 + yOff, cx - 16, 49 + yOff, 2.8, '#cfc3a5');
      drawShadedLimb(ctx, cx + 9, 34 + yOff, cx + 17, pose === 'windup' ? 24 + yOff : 48 + yOff, 2.8, '#cfc3a5');
      // Pitted iron buckler & notched sword
      drawWoodenShield(ctx, cx - 16, 49 + yOff, 7.5, 9, '#5e554a', '#7c848c');
      drawSteelBlade(
        ctx,
        cx + 17,
        pose === 'windup' ? 24 + yOff : 48 + yOff,
        cx + 25,
        pose === 'windup' ? 6 + yOff : 24 + yOff,
        4.2,
        '#aeb8c2',
      );
      // Human skull
      drawShadedVolume(ctx, cx, 21 + yOff, 6.2, 6.8, '#dfd4b6');
      ctx.fillStyle = '#181412';
      ctx.fillRect(cx - 4, 19 + yOff, 3, 3);
      ctx.fillRect(cx + 1, 19 + yOff, 3, 3);
      ctx.fillRect(cx - 1, 23 + yOff, 2, 2);
      ctx.fillRect(cx - 3, 26 + yOff, 6, 1);
      break;
    }

    case 'spriggan': {
      const yOff = 12 + lift;
      drawGroundShadow(ctx, cx, h - 8, 13, 4);
      // Nimble legs in forest-green hose
      drawShadedLimb(ctx, cx - 5, 56 + yOff, cx - 8 - stride * 1.3, 74 + yOff, 3.8, '#3f5c35');
      drawShadedLimb(ctx, cx + 5, 56 + yOff, cx + 8 + stride * 1.3, 74 + yOff, 3.8, '#3f5c35');
      // Autumn leaf mantle & leather jerkin
      drawShadedTorso(ctx, cx, 34 + yOff, 58 + yOff, 9, 8, '#5b7a3f');
      drawShadedTorso(ctx, cx, 33 + yOff, 44 + yOff, 11, 12, '#8c5328');
      // Arms + curved hunting dagger
      drawShadedLimb(ctx, cx - 9, 38 + yOff, cx - 15, 50 + yOff, 3.4, '#5b7a3f');
      drawShadedLimb(ctx, cx + 9, 38 + yOff, cx + 16, pose === 'windup' ? 26 + yOff : 47 + yOff, 3.4, '#5b7a3f');
      drawSteelBlade(ctx, cx + 16, pose === 'windup' ? 26 + yOff : 47 + yOff, cx + 25, pose === 'windup' ? 16 + yOff : 36 + yOff, 3.5);
      // Pointed-ear woodland head
      drawRealisticHead(ctx, cx, 26 + yOff, 5.5, 6, '#cfb08c', '#234020', { hairHex: '#4f351e' });
      ctx.fillStyle = '#cfb08c';
      ctx.fillRect(cx - 9, 25 + yOff, 4, 2);
      ctx.fillRect(cx + 5, 25 + yOff, 4, 2);
      break;
    }

    case 'ogre': {
      const yOff = lift;
      drawGroundShadow(ctx, cx, h - 8, 28, 6);
      // Thick tree-trunk legs
      drawShadedLimb(ctx, cx - 11, 58 + yOff, cx - 13 - stride, 84 + yOff, 9, '#7d6b56');
      drawShadedLimb(ctx, cx + 11, 58 + yOff, cx + 13 + stride, 84 + yOff, 9, '#7d6b56');
      // Heavy hide loincloth
      drawShadedTorso(ctx, cx, 50 + yOff, 66 + yOff, 16, 15, '#593e28');
      // Barrel-chested scarred ogre torso
      drawShadedVolume(ctx, cx, 40 + yOff, 19, 17, '#8c7860');
      // Leather baldric strap
      drawShadedLimb(ctx, cx - 14, 26 + yOff, cx + 14, 54 + yOff, 4.5, '#47301e');
      // Huge arms
      drawShadedLimb(ctx, cx - 18, 32 + yOff, cx - 26, 55 + yOff, 7.5, '#857159');
      drawShadedLimb(ctx, cx + 18, 32 + yOff, cx + 27, pose === 'windup' ? 18 + yOff : 48 + yOff, 7.5, '#857159');
      // Enormous oak club
      const cTop = pose === 'windup' ? 6 + yOff : 16 + yOff;
      drawShadedLimb(ctx, cx + 27, pose === 'windup' ? 20 + yOff : 52 + yOff, cx + 32, cTop, 8.5, '#664324');
      // Brute ogre head
      drawRealisticHead(ctx, cx, 19 + yOff, 8, 8.5, '#8f7a62', '#261a12', { tusks: true, hairHex: '#3b2e24' });
      break;
    }

    case 'gargoyle': {
      const yOff = 2 + lift;
      drawGroundShadow(ctx, cx, h - 8, 20, 5);
      // Carved gothic stone wings
      ctx.fillStyle = '#5e646b';
      ctx.beginPath();
      ctx.moveTo(cx - 5, 34 + yOff);
      ctx.lineTo(cx - 28, 16 + yOff);
      ctx.lineTo(cx - 24, 48 + yOff);
      ctx.lineTo(cx - 10, 44 + yOff);
      ctx.closePath();
      ctx.moveTo(cx + 5, 34 + yOff);
      ctx.lineTo(cx + 28, 16 + yOff);
      ctx.lineTo(cx + 24, 48 + yOff);
      ctx.lineTo(cx + 10, 44 + yOff);
      ctx.closePath();
      ctx.fill();
      // Granite legs & muscular basalt torso
      drawShadedLimb(ctx, cx - 7, 56 + yOff, cx - 10 - stride, 82 + yOff, 6, '#6e757c');
      drawShadedLimb(ctx, cx + 7, 56 + yOff, cx + 10 + stride, 82 + yOff, 6, '#6e757c');
      drawShadedTorso(ctx, cx, 30 + yOff, 58 + yOff, 13, 9, '#7a828a');
      // Clawed stone arms with iron shackles
      drawShadedLimb(ctx, cx - 13, 34 + yOff, cx - 21, pose === 'windup' ? 22 + yOff : 50 + yOff, 5.2, '#70777e');
      drawShadedLimb(ctx, cx + 13, 34 + yOff, cx + 21, pose === 'windup' ? 22 + yOff : 50 + yOff, 5.2, '#70777e');
      // Chiseled horned stone head
      drawRealisticHead(ctx, cx, 22 + yOff, 6.8, 7.2, '#828a92', '#f2b842', { horns: true, glowEyes: '#f2c14e' });
      break;
    }

    case 'deathKnight': {
      const yOff = 1 + lift;
      drawGroundShadow(ctx, cx, h - 8, 20, 5);
      // Tattered crimson cape behind HoMM Dread Knight
      drawShadedTorso(ctx, cx, 28 + yOff, 78 + yOff, 15, 19, '#691818');
      // Blackened fluted plate greaves
      drawShadedLimb(ctx, cx - 7, 56 + yOff, cx - 8 - stride, 84 + yOff, 6, '#393f48');
      drawShadedLimb(ctx, cx + 7, 56 + yOff, cx + 8 + stride, 84 + yOff, 6, '#393f48');
      // Fluted steel cuirass & horned pauldrons
      drawShadedTorso(ctx, cx, 28 + yOff, 58 + yOff, 13, 10, '#454c57');
      drawShadedVolume(ctx, cx - 13, 31 + yOff, 6.5, 5.5, '#525a66');
      drawShadedVolume(ctx, cx + 13, 31 + yOff, 6.5, 5.5, '#525a66');
      // Crimson surcoat stripe
      ctx.fillStyle = '#8c2222';
      ctx.fillRect(cx - 4, 30 + yOff, 8, 32);
      // Armored gauntlets
      drawShadedLimb(ctx, cx - 13, 34 + yOff, cx - 20, 51 + yOff, 5, '#3d434d');
      drawShadedLimb(ctx, cx + 13, 34 + yOff, cx + 20, pose === 'windup' ? 20 + yOff : 46 + yOff, 5, '#3d434d');
      // Heater shield on left
      drawWoodenShield(ctx, cx - 20, 50 + yOff, 8, 12, '#751c1c', '#6e7782');
      // Runed greatsword
      drawSteelBlade(
        ctx,
        cx + 20,
        pose === 'windup' ? 22 + yOff : 48 + yOff,
        cx + 26,
        pose === 'windup' ? 2 + yOff : 14 + yOff,
        5.5,
        '#c2cedb',
        '#c49a3c',
      );
      // Horned iron greathelm with crimson glowing visor slit
      drawRealisticHead(ctx, cx, 19 + yOff, 6.5, 7.2, '#22252b', '#ff3d2e', {
        helmetHex: '#4b535e',
        horns: true,
        glowEyes: '#ff4232',
      });
      break;
    }

    case 'gigaDread': {
      // Colossal Psycho-DOS Meat-and-Iron Executioner Colossus!
      const yOff = lift;
      drawGroundShadow(ctx, cx, h - 7, 34, 7);
      // Massive iron-bolted sinew legs
      drawShadedLimb(ctx, cx - 14, 54 + yOff, cx - 17 - stride, 85 + yOff, 10, '#782220');
      drawShadedLimb(ctx, cx + 14, 54 + yOff, cx + 17 + stride, 85 + yOff, 10, '#782220');
      // Iron kneeplates
      drawShadedVolume(ctx, cx - 16 - stride * 0.5, 70 + yOff, 6, 5, '#596069');
      drawShadedVolume(ctx, cx + 16 + stride * 0.5, 70 + yOff, 6, 5, '#596069');
      // Hulking butcher-marbled flesh torso strapped with rusted steel plates
      drawShadedTorso(ctx, cx, 22 + yOff, 58 + yOff, 22, 16, '#942824');
      // Marbled pale sinew striations
      ctx.strokeStyle = '#d9b5aa';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 14, 30 + yOff);
      ctx.lineTo(cx - 4, 44 + yOff);
      ctx.moveTo(cx + 12, 28 + yOff);
      ctx.lineTo(cx + 3, 48 + yOff);
      ctx.stroke();
      // Rusted shoulder pauldrons with spikes
      drawShadedVolume(ctx, cx - 21, 27 + yOff, 9, 8, '#5c534c');
      drawShadedVolume(ctx, cx + 21, 27 + yOff, 9, 8, '#5c534c');
      // Enormous arms + gigantic iron meat-cleaver
      drawShadedLimb(ctx, cx - 22, 32 + yOff, cx - 30, 56 + yOff, 8, '#8a2521');
      drawShadedLimb(ctx, cx + 22, 32 + yOff, cx + 30, pose === 'windup' ? 16 + yOff : 48 + yOff, 8, '#8a2521');
      // Colossal cleaver blade
      const clY = pose === 'windup' ? 14 + yOff : 46 + yOff;
      ctx.fillStyle = '#adb7c2';
      ctx.beginPath();
      ctx.moveTo(cx + 28, clY);
      ctx.lineTo(cx + 38, clY - 30);
      ctx.lineTo(cx + 24, clY - 32);
      ctx.lineTo(cx + 23, clY - 4);
      ctx.closePath();
      ctx.fill();
      // Crimson edge stain
      ctx.fillStyle = '#9e1c1c';
      ctx.fillRect(cx + 33, clY - 26, 3, 18);
      // Horned iron executioner helm with blazing eyes
      drawRealisticHead(ctx, cx, 16 + yOff, 8, 8.5, '#5e1a18', '#ffeb6b', {
        helmetHex: '#4f555e',
        horns: true,
        glowEyes: '#ffea66',
      });
      break;
    }

    case 'magmaWarden': {
      const yOff = lift;
      drawGroundShadow(ctx, cx, h - 8, 30, 6);
      // Obsidian legs with glowing magma fissures
      drawShadedLimb(ctx, cx - 11, 56 + yOff, cx - 14 - stride, 85 + yOff, 9, '#332421');
      drawShadedLimb(ctx, cx + 11, 56 + yOff, cx + 14 + stride, 85 + yOff, 9, '#332421');
      // Basalt furnace torso
      drawShadedTorso(ctx, cx, 24 + yOff, 58 + yOff, 20, 14, '#3a2723');
      // Glowing molten core ribs
      ctx.fillStyle = '#ff7b24';
      ctx.fillRect(cx - 10, 34 + yOff, 20, 4);
      ctx.fillRect(cx - 8, 42 + yOff, 16, 3);
      ctx.fillStyle = '#ffea80';
      ctx.fillRect(cx - 5, 35 + yOff, 10, 2);
      // Huge lava-cracked arms & obsidian warhammer
      drawShadedLimb(ctx, cx - 20, 30 + yOff, cx - 28, 54 + yOff, 7.5, '#422923');
      drawShadedLimb(ctx, cx + 20, 30 + yOff, cx + 28, pose === 'windup' ? 16 + yOff : 46 + yOff, 7.5, '#422923');
      const hmY = pose === 'windup' ? 10 + yOff : 24 + yOff;
      drawShadedLimb(ctx, cx + 28, pose === 'windup' ? 18 + yOff : 50 + yOff, cx + 28, hmY, 3.6, '#5c3c24');
      drawShadedVolume(ctx, cx + 28, hmY, 10, 6, '#2b201e');
      ctx.fillStyle = '#ff6d24';
      ctx.fillRect(cx + 21, hmY - 1, 14, 2);
      // Horned volcanic crown head
      drawRealisticHead(ctx, cx, 17 + yOff, 7.5, 8, '#2e1d1a', '#ffda59', { horns: true, glowEyes: '#ffe066' });
      break;
    }

    case 'swampHag': {
      const yOff = 4 + lift;
      drawGroundShadow(ctx, cx, h - 8, 17, 5);
      // Moss-draped tattered marsh robes
      drawShadedTorso(ctx, cx, 32 + yOff, 84 + yOff, 12, 16, '#2f452d');
      ctx.fillStyle = '#5c8044';
      ctx.fillRect(cx - 11, 56 + yOff, 4, 24);
      ctx.fillRect(cx + 7, 52 + yOff, 4, 26);
      // Gnarled limbs + bone hex-branch
      drawShadedLimb(ctx, cx - 11, 36 + yOff, cx - 18, pose === 'windup' ? 22 + yOff : 48 + yOff, 4.2, '#698055');
      drawShadedLimb(ctx, cx + 11, 36 + yOff, cx + 18, 46 + yOff, 4.2, '#698055');
      drawShadedLimb(ctx, cx + 19, 14 + yOff, cx + 19, 84 + yOff, 2.8, '#4a3a22');
      drawShadedVolume(ctx, cx + 19, 14 + yOff, pose === 'windup' ? 6.5 : 4.5, pose === 'windup' ? 6.5 : 4.5, '#8ee85a');
      // Hooded witch crone head with glowing bile eyes
      drawRealisticHead(ctx, cx, 23 + yOff, 6.2, 6.8, '#7a9165', '#c8ff66', { hoodHex: '#243622', glowEyes: '#c8ff66' });
      break;
    }

    case 'redTransmigrant': {
      // Surreal Cities of the Red Night masked occult emissary in crimson robe & brass plague-mask
      const yOff = 2 + lift;
      drawGroundShadow(ctx, cx, h - 8, 17, 5);
      drawShadedTorso(ctx, cx, 29 + yOff, 84 + yOff, 12, 16, '#871f1c');
      // Tarnished brass ritual stole
      ctx.fillStyle = '#cfa246';
      ctx.fillRect(cx - 3, 29 + yOff, 6, 48);
      ctx.fillRect(cx - 11, 44 + yOff, 22, 3);
      // Long crimson sleeves & glowing hex censer
      drawShadedLimb(ctx, cx - 11, 34 + yOff, cx - 18, pose === 'windup' ? 20 + yOff : 46 + yOff, 4.6, '#701916');
      drawShadedLimb(ctx, cx + 11, 34 + yOff, cx + 18, pose === 'windup' ? 20 + yOff : 46 + yOff, 4.6, '#701916');
      drawShadedVolume(ctx, cx - 18, pose === 'windup' ? 18 + yOff : 48 + yOff, 5.5, 5.5, '#ff4d6d');
      // Brass avian/ceremonial mask & red hood
      drawRealisticHead(ctx, cx, 20 + yOff, 6.5, 7.2, '#c9a04a', '#ff5268', { hoodHex: '#5c1414', glowEyes: '#ff667d' });
      ctx.fillStyle = '#e0bb62';
      ctx.fillRect(cx - 2, 21 + yOff, 4, 6);
      break;
    }

    case 'vaultTitan': {
      // Colossal gilded bronze & iron guardian of the Dragon/Demonic Treasure Vault!
      const yOff = lift;
      drawGroundShadow(ctx, cx, h - 7, 34, 7);
      drawShadedLimb(ctx, cx - 14, 54 + yOff, cx - 16 - stride, 85 + yOff, 10, '#4f5763');
      drawShadedLimb(ctx, cx + 14, 54 + yOff, cx + 16 + stride, 85 + yOff, 10, '#4f5763');
      drawShadedTorso(ctx, cx, 22 + yOff, 58 + yOff, 22, 16, '#586270');
      // Gilded chestplate relief
      drawShadedTorso(ctx, cx, 26 + yOff, 48 + yOff, 16, 11, '#c99c3c');
      drawShadedVolume(ctx, cx - 22, 27 + yOff, 9, 8, '#d4a644');
      drawShadedVolume(ctx, cx + 22, 27 + yOff, 9, 8, '#d4a644');
      // Arms + colossal vault halberd + tower buckler
      drawShadedLimb(ctx, cx - 22, 32 + yOff, cx - 29, 54 + yOff, 8, '#4e5662');
      drawShadedLimb(ctx, cx + 22, 32 + yOff, cx + 29, pose === 'windup' ? 16 + yOff : 48 + yOff, 8, '#4e5662');
      drawWoodenShield(ctx, cx - 29, 52 + yOff, 10, 14, '#8c2220', '#d9af48');
      drawShadedLimb(ctx, cx + 29, 8 + yOff, cx + 29, 86 + yOff, 3.6, '#3a3026');
      drawSteelBlade(ctx, cx + 29, 20 + yOff, cx + 38, 6 + yOff, 10, '#e6eef5', '#d9af48');
      drawRealisticHead(ctx, cx, 16 + yOff, 8, 8.5, '#343a42', '#ffd166', {
        helmetHex: '#d4a644',
        horns: true,
        glowEyes: '#ffe880',
      });
      break;
    }

    case 'dreadCaptain': {
      // Lethal Highway Marauder Captain in scarlet greatcoat, iron morion & sabre + pistol/crossbow
      const yOff = 2 + lift;
      drawGroundShadow(ctx, cx, h - 8, 20, 5);
      drawShadedTorso(ctx, cx, 29 + yOff, 78 + yOff, 14, 18, '#5e1717');
      drawShadedLimb(ctx, cx - 7, 56 + yOff, cx - 8 - stride, 84 + yOff, 5.5, '#2b2826');
      drawShadedLimb(ctx, cx + 7, 56 + yOff, cx + 8 + stride, 84 + yOff, 5.5, '#2b2826');
      drawShadedTorso(ctx, cx, 29 + yOff, 56 + yOff, 12, 10, '#4a535e');
      ctx.fillStyle = '#c99e42';
      ctx.fillRect(cx - 11, 46 + yOff, 22, 4);
      drawShadedLimb(ctx, cx - 12, 34 + yOff, cx - 19, 48 + yOff, 4.8, '#5e1717');
      drawShadedLimb(ctx, cx + 12, 34 + yOff, cx + 20, pose === 'windup' ? 20 + yOff : 46 + yOff, 4.8, '#5e1717');
      // Heavy iron sabre
      drawSteelBlade(ctx, cx + 20, pose === 'windup' ? 22 + yOff : 47 + yOff, cx + 27, pose === 'windup' ? 4 + yOff : 18 + yOff, 5.2, '#ced8e2', '#c99c3c');
      // Handheld arbalest in left hand
      ctx.fillStyle = '#6e4a28';
      ctx.fillRect(cx - 26, 44 + yOff, 14, 4);
      ctx.fillStyle = '#9aa6b2';
      ctx.fillRect(cx - 24, 38 + yOff, 3, 16);
      drawRealisticHead(ctx, cx, 20 + yOff, 6.5, 7, '#cfa482', '#ff543d', {
        helmetHex: '#3c434d',
        beardHex: '#2e221b',
        glowEyes: '#ff5c47',
      });
      break;
    }
    case 'obsidianLich': {
      const yOff = 1 + lift;
      drawGroundShadow(ctx, cx, h - 8, 17, 5);
      // Tattered obsidian vestments hovering above floor
      drawShadedTorso(ctx, cx, 26 + yOff, 82 + yOff, 11, 18, '#1f2530');
      ctx.fillStyle = '#485468';
      ctx.fillRect(cx - 3, 30 + yOff, 6, 48);
      drawShadedLimb(ctx, cx - 10, 32 + yOff, cx - 19, pose === 'windup' ? 18 + yOff : 44 + yOff, 4, '#252c38');
      drawShadedLimb(ctx, cx + 10, 32 + yOff, cx + 19, pose === 'windup' ? 16 + yOff : 42 + yOff, 4, '#252c38');
      // Pale glacial staff
      ctx.fillStyle = '#57606e';
      ctx.fillRect(cx + 18, 14 + yOff, 3, 66);
      drawShadedVolume(ctx, cx + 19.5, 13 + yOff, 6, 6, '#8ee0ff');
      // Crowned obsidian skull
      drawShadedVolume(ctx, cx, 19 + yOff, 7.5, 8.5, '#d4ccb8');
      ctx.fillStyle = '#4f5a6b';
      ctx.fillRect(cx - 8, 9 + yOff, 16, 4);
      ctx.fillRect(cx - 7, 4 + yOff, 3, 6);
      ctx.fillRect(cx - 1.5, 2 + yOff, 3, 8);
      ctx.fillRect(cx + 4, 4 + yOff, 3, 6);
      ctx.fillStyle = '#73e2ff';
      ctx.fillRect(cx - 4, 18 + yOff, 3, 2);
      ctx.fillRect(cx + 1, 18 + yOff, 3, 2);
      break;
    }
    case 'ashSeraph': {
      const hover = (pose === 'move' ? -3 : 0) + lift;
      // Airborne enemy: no drawn-on 2D sprite shadow
      // Four tattered ash-grey seraph wings
      ctx.fillStyle = '#7b838c';
      ctx.beginPath();
      ctx.moveTo(cx - 6, 30 + hover);
      ctx.lineTo(cx - 30, 12 + hover);
      ctx.lineTo(cx - 26, 44 + hover);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 6, 30 + hover);
      ctx.lineTo(cx + 30, 12 + hover);
      ctx.lineTo(cx + 26, 44 + hover);
      ctx.closePath();
      ctx.fill();
      drawShadedTorso(ctx, cx, 26 + hover, 76 + hover, 10, 14, '#a6adb4');
      // Bladed halo & blindfolded iron helm
      ctx.strokeStyle = '#dfd09c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, 17 + hover, 11, 0, Math.PI * 2);
      ctx.stroke();
      drawShadedVolume(ctx, cx, 18 + hover, 6.5, 7.5, '#c7ccd1');
      ctx.fillStyle = '#2d1c1e';
      ctx.fillRect(cx - 6, 17 + hover, 12, 3);
      // Long cathedral spear
      drawSteelBlade(ctx, cx + 17, 74 + hover, cx + 22, 6 + hover, 4.5, '#e2e8ed', '#cbb674');
      break;
    }
    case 'plagueColossus': {
      const yOff = 4 + lift;
      drawGroundShadow(ctx, cx, h - 7, 25, 6);
      // Massive hunched carbolic-armoured hulk
      drawShadedLimb(ctx, cx - 10, 56 + yOff, cx - 12 - stride, 86 + yOff, 8, '#363d33');
      drawShadedLimb(ctx, cx + 10, 56 + yOff, cx + 12 + stride, 86 + yOff, 8, '#363d33');
      drawShadedTorso(ctx, cx, 24 + yOff, 60 + yOff, 20, 17, '#4c5744');
      // Blighted censer bell & rusted maul
      drawShadedLimb(ctx, cx - 18, 30 + yOff, cx - 24, 52 + yOff, 7, '#5a6652');
      drawShadedLimb(ctx, cx + 18, 30 + yOff, cx + 23, pose === 'windup' ? 16 + yOff : 50 + yOff, 7, '#5a6652');
      drawShadedVolume(ctx, cx + 24, pose === 'windup' ? 12 + yOff : 56 + yOff, 8, 8, '#8ac750');
      // Beaked iron plague visor
      drawShadedVolume(ctx, cx, 19 + yOff, 8, 8.5, '#9ea392');
      ctx.fillStyle = '#c4c8b4';
      ctx.beginPath();
      ctx.moveTo(cx - 2, 18 + yOff);
      ctx.lineTo(cx + 12, 23 + yOff);
      ctx.lineTo(cx - 2, 24 + yOff);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b4f266';
      ctx.fillRect(cx - 4, 17 + yOff, 3, 2);
      ctx.fillRect(cx + 1, 17 + yOff, 3, 2);
      break;
    }
    case 'abyssalExecutioner': {
      const yOff = 2 + lift;
      drawGroundShadow(ctx, cx, h - 8, 22, 5);
      drawShadedLimb(ctx, cx - 8, 56 + yOff, cx - 10 - stride, 85 + yOff, 6, '#231f24');
      drawShadedLimb(ctx, cx + 8, 56 + yOff, cx + 10 + stride, 85 + yOff, 6, '#231f24');
      drawShadedTorso(ctx, cx, 27 + yOff, 58 + yOff, 15, 13, '#332b30');
      // Crimson hood & iron mask
      drawShadedVolume(ctx, cx, 18 + yOff, 7.5, 8.5, '#6e1c24');
      ctx.fillStyle = '#aeb6bf';
      ctx.fillRect(cx - 5, 16 + yOff, 10, 7);
      ctx.fillStyle = '#ff4252';
      ctx.fillRect(cx - 3, 18 + yOff, 2, 2);
      ctx.fillRect(cx + 1, 18 + yOff, 2, 2);
      // Giant hooded executioner's scythe / cleaver
      drawShadedLimb(ctx, cx + 14, 34 + yOff, cx + 22, pose === 'windup' ? 16 + yOff : 48 + yOff, 5.5, '#3b3238');
      ctx.fillStyle = '#52443c';
      ctx.fillRect(cx + 19, 8 + yOff, 3.5, 72);
      ctx.fillStyle = '#c8d2dc';
      ctx.beginPath();
      ctx.moveTo(cx + 21, 10 + yOff);
      ctx.quadraticCurveTo(cx - 6, 6 + yOff, cx - 14, 24 + yOff);
      ctx.quadraticCurveTo(cx + 2, 18 + yOff, cx + 21, 20 + yOff);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'hollowSaint': {
      const yOff = 1 + lift;
      drawGroundShadow(ctx, cx, h - 8, 20, 5);
      // Tall pale cathedral vestments drenched in weeping crimson tears
      drawShadedTorso(ctx, cx, 24 + yOff, 84 + yOff, 12, 19, '#b8b1a6');
      ctx.fillStyle = '#7c1c24';
      ctx.fillRect(cx - 4, 28 + yOff, 8, 52);
      drawShadedLimb(ctx, cx - 12, 32 + yOff, cx - 22, pose === 'windup' ? 18 + yOff : 46 + yOff, 4.8, '#9e978d');
      drawShadedLimb(ctx, cx + 12, 32 + yOff, cx + 22, pose === 'windup' ? 18 + yOff : 46 + yOff, 4.8, '#9e978d');
      // Tall iron penitent cage crown over weeping stone visage
      drawShadedVolume(ctx, cx, 17 + yOff, 7.5, 9, '#cfc8bc');
      ctx.strokeStyle = '#474c52';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 8, 5 + yOff, 16, 17);
      ctx.beginPath();
      ctx.moveTo(cx - 3, 5 + yOff);
      ctx.lineTo(cx - 3, 22 + yOff);
      ctx.moveTo(cx + 3, 5 + yOff);
      ctx.lineTo(cx + 3, 22 + yOff);
      ctx.stroke();
      ctx.fillStyle = '#9e1c28';
      ctx.fillRect(cx - 4, 16 + yOff, 2, 7);
      ctx.fillRect(cx + 2, 16 + yOff, 2, 7);
      break;
    }
    case 'paleStrider': {
      // Towering impossibly gaunt pale silhouette with long stilt limbs & cyan slit eye
      const yOff = lift;
      drawGroundShadow(ctx, cx, h - 6, 20, 5);
      drawShadedLimb(ctx, cx - 6, 46 + yOff, cx - 10 - stride * 1.4, 88 + yOff, 4.2, '#b7c2c7');
      drawShadedLimb(ctx, cx + 6, 46 + yOff, cx + 10 + stride * 1.4, 88 + yOff, 4.2, '#b7c2c7');
      drawShadedTorso(ctx, cx, 16 + yOff, 50 + yOff, 8, 6.5, '#d5dfe2');
      drawShadedLimb(ctx, cx - 8, 22 + yOff, cx - 22, pose === 'windup' ? 8 + yOff : 54 + yOff, 3.6, '#b7c2c7');
      drawShadedLimb(ctx, cx + 8, 22 + yOff, cx + 22, pose === 'windup' ? 8 + yOff : 54 + yOff, 3.6, '#b7c2c7');
      // Elongated smooth pale mask head + glowing Heavy Blue Silence slit
      drawShadedVolume(ctx, cx, 11 + yOff, 6.5, 9.5, '#e8f1f2');
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(cx - 5, 9 + yOff, 10, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 2, 10 + yOff, 4, 1.5);
      break;
    }
    case 'bellColossus': {
      // Enormous walking cracked bronze cathedral bell on armored iron legs
      const yOff = 2 + lift;
      drawGroundShadow(ctx, cx, h - 6, 26, 6);
      drawShadedLimb(ctx, cx - 10, 62 + yOff, cx - 13 - stride, 88 + yOff, 7.5, '#3b3c40');
      drawShadedLimb(ctx, cx + 10, 62 + yOff, cx + 13 + stride, 88 + yOff, 7.5, '#3b3c40');
      // Bell hull
      drawShadedTorso(ctx, cx, 14 + yOff, 64 + yOff, 13, 25, '#8c7244');
      ctx.fillStyle = '#d4aa4c';
      ctx.fillRect(cx - 24, 58 + yOff, 48, 5);
      // Glowing jagged crack down front + swinging clapper
      ctx.strokeStyle = '#ff6b4a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + 2, 22 + yOff);
      ctx.lineTo(cx - 4, 38 + yOff);
      ctx.lineTo(cx + 3, 52 + yOff);
      ctx.stroke();
      drawShadedVolume(ctx, cx + (pose === 'move' ? 4 : -4), 68 + yOff, 5.5, 6.5, '#e6b85c');
      // Top yoke ring
      ctx.strokeStyle = '#524b42';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, 12 + yOff, 7, Math.PI, 0);
      ctx.stroke();
      break;
    }
    case 'velvetLeviathan': {
      // Surreal floating deep-crimson velvet entity crowned with rotating brass calendar rings
      const hover = (pose === 'move' ? -3 : 0) + lift;
      // Airborne entity: no drawn-on 2D sprite shadow
      // Trailing velvet tendrils
      drawShadedTorso(ctx, cx, 22 + hover, 82 + hover, 16, 22, '#5e1432');
      ctx.fillStyle = '#8f1e4c';
      ctx.fillRect(cx - 10, 30 + hover, 20, 42);
      // Orbiting golden calendar wheel halo
      ctx.strokeStyle = '#e5b84c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, 26 + hover, 24, 8, -0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, 26 + hover, 13, 0, Math.PI * 2);
      ctx.stroke();
      // Three luminous pale eyes
      for (const ex of [-6, 0, 6]) {
        ctx.fillStyle = '#7ceeff';
        ctx.fillRect(cx + ex - 1.5, 24 + hover, 3, 4);
      }
      break;
    }
    case 'saltGlassSeraph': {
      // Crystalline translucent salt-glass titan with six razor-shard wings
      const hover = (pose === 'move' ? -4 : 0) + lift;
      // Airborne entity: no drawn-on 2D sprite shadow
      ctx.fillStyle = '#8ae3ee';
      for (const wy of [18, 32, 46]) {
        ctx.beginPath();
        ctx.moveTo(cx - 5, wy + hover);
        ctx.lineTo(cx - 30, wy - 10 + hover);
        ctx.lineTo(cx - 22, wy + 8 + hover);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + 5, wy + hover);
        ctx.lineTo(cx + 30, wy - 10 + hover);
        ctx.lineTo(cx + 22, wy + 8 + hover);
        ctx.closePath();
        ctx.fill();
      }
      drawShadedTorso(ctx, cx, 16 + hover, 76 + hover, 10, 12, '#c8f5fa');
      drawShadedVolume(ctx, cx, 13 + hover, 6.5, 8.5, '#e8feff');
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(cx - 4, 11 + hover, 8, 3);
      break;
    }
    case 'glassMoth': {
      // Airborne stained-glass lunar moth hovering aloft (no drawn-on 2D shadow)
      const flap = pose === 'move' || pose === 'windup' ? -9 : 5;
      // Translucent iridescent crystalline wings
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(cx - 3, 36 + lift);
      ctx.lineTo(cx - 28, 16 + flap + lift);
      ctx.lineTo(cx - 24, 48 + lift);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 3, 36 + lift);
      ctx.lineTo(cx + 28, 16 + flap + lift);
      ctx.lineTo(cx + 24, 48 + lift);
      ctx.closePath();
      ctx.fill();
      // Wing eyespots
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(cx - 18, 28 + flap * 0.4 + lift, 5, 5);
      ctx.fillRect(cx + 13, 28 + flap * 0.4 + lift, 5, 5);
      // Slender dark thorax & glowing antennae
      drawShadedTorso(ctx, cx, 24 + lift, 56 + lift, 4.5, 3.5, '#334155');
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(cx - 3, 24 + lift, 2, 2);
      ctx.fillRect(cx + 1, 24 + lift, 2, 2);
      break;
    }
    case 'ironVulture': {
      // Airborne riveted scrap-iron vulture with wide jagged wings & hooked beak (no drawn-on 2D shadow)
      const flap = pose === 'windup' ? -12 : pose === 'move' ? 6 : -3;
      // Wide jagged iron wings
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(cx - 4, 34 + lift);
      ctx.lineTo(cx - 30, 20 + flap + lift);
      ctx.lineTo(cx - 24, 42 + flap * 0.5 + lift);
      ctx.lineTo(cx - 10, 44 + lift);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 4, 34 + lift);
      ctx.lineTo(cx + 30, 20 + flap + lift);
      ctx.lineTo(cx + 24, 42 + flap * 0.5 + lift);
      ctx.lineTo(cx + 10, 44 + lift);
      ctx.closePath();
      ctx.fill();
      drawShadedTorso(ctx, cx, 26 + lift, 54 + lift, 8, 6.5, '#64748b');
      // Pale skull head & hooked brass beak
      drawShadedVolume(ctx, cx, 22 + lift, 5.5, 5.5, '#cbd5e1');
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(cx - 2, 23 + lift);
      ctx.lineTo(cx + 9, 27 + lift);
      ctx.lineTo(cx - 2, 28 + lift);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx - 3, 20 + lift, 2, 2);
      ctx.fillRect(cx + 1, 20 + lift, 2, 2);
      break;
    }
    case 'calendarLocust': {
      // Airborne brass-shelled clockwork locust with buzzing parchment wings (no drawn-on 2D shadow)
      const flap = pose === 'move' || pose === 'windup' ? -8 : 4;
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.ellipse(cx - 15, 28 + flap + lift, 13, 5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + 15, 28 + flap + lift, 13, 5, 0.35, 0, Math.PI * 2);
      ctx.fill();
      // Segmented brass carapace & notched calendar dial back
      drawShadedTorso(ctx, cx, 22 + lift, 58 + lift, 6.5, 5.5, '#b47c2e');
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, 38 + lift, 6, 0, Math.PI * 2);
      ctx.stroke();
      // Folded barbed legs & glowing eyes
      drawShadedLimb(ctx, cx - 5, 44 + lift, cx - 14, 60 + lift, 2.4, '#78501c');
      drawShadedLimb(ctx, cx + 5, 44 + lift, cx + 14, 60 + lift, 2.4, '#78501c');
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(cx - 4, 24 + lift, 2.5, 3);
      ctx.fillRect(cx + 1.5, 24 + lift, 2.5, 3);
      break;
    }
    case 'cultAcolyte': {
      // Hooded obsidian-plum cultist holding a smoking brass censer & red-wax ledger
      drawGroundShadow(ctx, cx, h - 7, 15, 4);
      // Tapered ritual robe
      drawShadedTorso(ctx, cx, 30 + lift, h - 10 + lift, 9, 15, '#2b1228');
      // Crimson calendar stole down front of robe
      ctx.fillStyle = '#881337';
      ctx.fillRect(cx - 2.5, 32 + lift, 5, h - 46);
      ctx.fillStyle = '#e2b857';
      ctx.fillRect(cx - 1, 36 + lift, 2, h - 54);
      // Pointed cowl hood + shadowy face + twin violet candle-lit eyes
      ctx.fillStyle = '#1f0d1e';
      ctx.beginPath();
      ctx.moveTo(cx, 10 + lift);
      ctx.lineTo(cx - 10, 31 + lift);
      ctx.lineTo(cx + 10, 31 + lift);
      ctx.closePath();
      ctx.fill();
      drawShadedVolume(ctx, cx, 23 + lift, 5.5, 6.2, '#0c060d');
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(cx - 3.5, 22 + lift, 2, 2);
      ctx.fillRect(cx + 1.5, 22 + lift, 2, 2);
      // Raised arm swinging brass censer (lifted higher in windup)
      const armY = pose === 'windup' ? 28 + lift : 44 + lift;
      drawShadedLimb(ctx, cx + 8, 36 + lift, cx + 16, armY, 3.2, '#3b1936');
      ctx.strokeStyle = '#d4a33a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + 16, armY);
      ctx.lineTo(cx + 17, armY + 11);
      ctx.stroke();
      drawShadedVolume(ctx, cx + 17, armY + 13, 3.8, 3.5, '#c29234');
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(cx + 15.5, armY + 11.5, 3, 2);
      break;
    }
    case 'cultHierophant': {
      // Towering veiled Hierophant with horned brass calendar-mask, twin staffs & dark violet aura
      drawGroundShadow(ctx, cx, h - 7, 19, 5);
      // Glowing occult sigil halo behind hood
      ctx.strokeStyle = 'rgba(217, 70, 239, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, 24 + lift, 13, 0, Math.PI * 2);
      ctx.stroke();
      // Broad layered velvet-black & crimson ceremonial mantle
      drawShadedTorso(ctx, cx, 28 + lift, h - 9 + lift, 13, 18, '#1b0b1d');
      ctx.fillStyle = '#6b1230';
      ctx.beginPath();
      ctx.moveTo(cx - 14, 30 + lift);
      ctx.lineTo(cx + 14, 30 + lift);
      ctx.lineTo(cx + 10, 48 + lift);
      ctx.lineTo(cx - 10, 48 + lift);
      ctx.closePath();
      ctx.fill();
      // Brass filigree stripes
      ctx.fillStyle = '#e5b94c';
      ctx.fillRect(cx - 3, 32 + lift, 6, h - 44);
      ctx.fillStyle = '#2b0d24';
      ctx.fillRect(cx - 1.5, 35 + lift, 3, h - 50);
      // Tall ceremonial miter + brass ritual mask
      ctx.fillStyle = '#140818';
      ctx.beginPath();
      ctx.moveTo(cx, 5 + lift);
      ctx.lineTo(cx - 11, 29 + lift);
      ctx.lineTo(cx + 11, 29 + lift);
      ctx.closePath();
      ctx.fill();
      drawShadedVolume(ctx, cx, 21 + lift, 6.2, 7.5, '#c89e44');
      ctx.fillStyle = '#120810';
      ctx.fillRect(cx - 4, 19 + lift, 2.5, 2.5);
      ctx.fillRect(cx + 1.5, 19 + lift, 2.5, 2.5);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(cx - 3.5, 19.5 + lift, 1.5, 1.5);
      ctx.fillRect(cx + 2, 19.5 + lift, 1.5, 1.5);
      // Crozier staff tipped with crimson orb
      const staffTop = pose === 'windup' ? 8 + lift : 15 + lift;
      drawShadedLimb(ctx, cx - 15, h - 10, cx - 15, staffTop, 2.6, '#7a5a26');
      drawShadedVolume(ctx, cx - 15, staffTop, 4.5, 4.5, '#f43f5e');
      drawShadedLimb(ctx, cx + 10, 35 + lift, cx + 18, 28 + lift, 3.4, '#4a142c');
      break;
    }
    case 'cinderDragon':
    case 'frostWyrm': {
      // Airborne colossal dragon — NO drawn-on 2D ground shadow!
      const isFrost = archetype === 'frostWyrm';
      const scaleMain = isFrost ? '#3a7ca5' : '#9c2219';
      const scaleDark = isFrost ? '#1e425c' : '#57110d';
      const wingMembrane = isFrost ? '#6eb4d1' : '#c94322';
      const bellyHex = isFrost ? '#bfe8f5' : '#e0a958';
      const breathGlow = isFrost ? '#9cf2ff' : '#ffae2b';
      const eyeGlow = isFrost ? '#e0fbff' : '#ffee55';
      const wingLift = pose === 'windup' ? -9 : pose === 'move' ? -4 : 0;

      // Sweeping massive bat-wings spanning nearly full 112px width
      for (const side of [-1, 1]) {
        ctx.fillStyle = wingMembrane;
        ctx.beginPath();
        ctx.moveTo(cx + side * 12, 34 + lift);
        ctx.lineTo(cx + side * 49, 10 + wingLift + lift);
        ctx.lineTo(cx + side * 53, 44 + wingLift * 0.5 + lift);
        ctx.lineTo(cx + side * 40, 56 + lift);
        ctx.lineTo(cx + side * 27, 49 + lift);
        ctx.lineTo(cx + side * 14, 58 + lift);
        ctx.closePath();
        ctx.fill();

        // Bone wing spars & claw thumb
        ctx.strokeStyle = scaleDark;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + side * 12, 34 + lift);
        ctx.lineTo(cx + side * 49, 10 + wingLift + lift);
        ctx.lineTo(cx + side * 53, 44 + wingLift * 0.5 + lift);
        ctx.moveTo(cx + side * 34, 21 + wingLift * 0.6 + lift);
        ctx.lineTo(cx + side * 40, 56 + lift);
        ctx.moveTo(cx + side * 26, 26 + wingLift * 0.4 + lift);
        ctx.lineTo(cx + side * 27, 49 + lift);
        ctx.stroke();
      }

      // Coiled spiked tail sweeping beneath
      ctx.strokeStyle = scaleMain;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, 66 + lift);
      ctx.quadraticCurveTo(cx + 22, 74 + lift, cx + 16, 86 + lift);
      ctx.quadraticCurveTo(cx + 6, 91 + lift, cx - 18, 84 + lift);
      ctx.stroke();
      // Tail spade blade
      ctx.fillStyle = bellyHex;
      ctx.beginPath();
      ctx.moveTo(cx - 26, 82 + lift);
      ctx.lineTo(cx - 14, 78 + lift);
      ctx.lineTo(cx - 14, 88 + lift);
      ctx.closePath();
      ctx.fill();

      // Massive armoured torso + segmented belly plates
      drawShadedVolume(ctx, cx, 52 + lift, 18, 22, scaleMain);
      drawShadedVolume(ctx, cx, 54 + lift, 11, 17, bellyHex);
      ctx.strokeStyle = scaleDark;
      ctx.lineWidth = 1.6;
      for (let r = 0; r < 5; r++) {
        ctx.beginPath();
        ctx.moveTo(cx - 9, 44 + r * 5 + lift);
        ctx.lineTo(cx + 9, 44 + r * 5 + lift);
        ctx.stroke();
      }

      // Forelegs & razor talons
      drawShadedLimb(ctx, cx - 14, 52 + lift, cx - 24, 68 + lift, 4.5, scaleMain);
      drawShadedLimb(ctx, cx + 14, 52 + lift, cx + 24, 68 + lift, 4.5, scaleMain);
      ctx.fillStyle = '#f2ead8';
      for (const sx of [-26, -22, 22, 26]) {
        ctx.fillRect(cx + sx - 1, 67 + lift, 2, 5);
      }

      // Thick muscular arched neck
      drawShadedLimb(ctx, cx, 38 + lift, cx, 22 + lift, 8.5, scaleMain);

      // Swept-back curved elder horns
      ctx.strokeStyle = isFrost ? '#d8f4ff' : '#d6c198';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - 7, 16 + lift);
      ctx.quadraticCurveTo(cx - 20, 6 + lift, cx - 25, 13 + lift);
      ctx.moveTo(cx + 7, 16 + lift);
      ctx.quadraticCurveTo(cx + 20, 6 + lift, cx + 25, 13 + lift);
      ctx.stroke();

      // Draconic horned skull + gaping fiery/icy maw
      drawShadedVolume(ctx, cx, 19 + lift, 11, 8.5, scaleMain);
      ctx.fillStyle = pose === 'windup' ? breathGlow : '#1c0808';
      ctx.beginPath();
      ctx.ellipse(cx, 25 + lift, 7.5, pose === 'windup' ? 5.5 : 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // White fangs
      ctx.fillStyle = '#fff5e0';
      for (const fx of [-5, -2, 2, 5]) {
        ctx.fillRect(cx + fx - 0.8, 22 + lift, 1.6, 3);
      }
      // Blazing draconic eyes
      ctx.fillStyle = eyeGlow;
      ctx.fillRect(cx - 6, 16 + lift, 3.2, 2.5);
      ctx.fillRect(cx + 2.8, 16 + lift, 3.2, 2.5);

      if (pose === 'windup') {
        // Charging breath aura around jaws
        ctx.fillStyle = isFrost ? 'rgba(150, 240, 255, 0.55)' : 'rgba(255, 165, 45, 0.6)';
        ctx.beginPath();
        ctx.arc(cx, 26 + lift, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'mireHydra':
    case 'abyssalHydra': {
      const isAbyssal = archetype === 'abyssalHydra';
      const headCount = isAbyssal ? 7 : 5;
      const bodyHex = isAbyssal ? '#3b154d' : '#2a633b';
      const neckHex = isAbyssal ? '#582270' : '#3a854f';
      const bellyHex = isAbyssal ? '#a87b32' : '#7cb85a';
      const eyeHex = isAbyssal ? '#ffdd47' : '#d6ff4d';
      const jawGlow = isAbyssal ? '#e879f9' : '#65f55b';

      drawGroundShadow(ctx, cx, h - 6, 44, 8);

      // Calendar halo behind Abyssal 7-Headed Hydra
      if (isAbyssal) {
        ctx.strokeStyle = 'rgba(245, 197, 66, 0.78)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(cx, 38 + lift, 36, Math.PI * 0.92, Math.PI * 2.08);
        ctx.stroke();
      }

      // Massive planted clawed legs & heavy reptilian tail
      drawShadedLimb(ctx, cx - 18, 66, cx - 28, h - 9 + stride * 0.3, 6.5, bodyHex);
      drawShadedLimb(ctx, cx + 18, 66, cx + 28, h - 9 - stride * 0.3, 6.5, bodyHex);
      drawShadedLimb(ctx, cx - 10, 70, cx - 16, h - 7 - stride * 0.3, 5.5, bodyHex);
      drawShadedLimb(ctx, cx + 10, 70, cx + 16, h - 7 + stride * 0.3, 5.5, bodyHex);

      // Wide hulking hydra torso & armored chest plates
      drawShadedVolume(ctx, cx, 66 + lift * 0.4, 27, 17, bodyHex);
      drawShadedVolume(ctx, cx, 68 + lift * 0.4, 17, 11, bellyHex);

      // Multi-headed serpentine fan (5 heads for Mire Hydra, 7 heads for Abyssal Calendar Hydra!)
      for (let hi = 0; hi < headCount; hi++) {
        const t = (hi / (headCount - 1)) * 2 - 1; // -1 .. +1
        const sway = Math.sin((pose === 'move' ? 1.8 : 0.4) + hi * 1.35) * 3.5;
        const baseX = cx + t * 18;
        const baseY = 56 + lift * 0.4;
        const headX = cx + t * (isAbyssal ? 44 : 38) + sway;
        const archDrop = Math.abs(t) * (isAbyssal ? 18 : 14);
        const headY = (isAbyssal ? 13 : 16) + archDrop + lift + (pose === 'windup' ? -4 : 0);
        const ctrlX = (baseX + headX) * 0.5 + t * 9;
        const ctrlY = (baseY + headY) * 0.5 - 6;

        // Sinuous serpentine neck
        ctx.strokeStyle = neckHex;
        ctx.lineWidth = isAbyssal ? 5.6 : 6.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, headX, headY);
        ctx.stroke();

        // Dorsal spines along neck
        ctx.strokeStyle = bellyHex;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY - 2);
        ctx.quadraticCurveTo(ctrlX, ctrlY - 2, headX, headY - 1);
        ctx.stroke();

        // Snapping fanged serpent head
        drawShadedVolume(ctx, headX, headY, 6.8, 5.2, neckHex);
        // Crest horns
        ctx.fillStyle = isAbyssal ? '#f0c446' : '#85db5e';
        ctx.fillRect(headX - 4.5, headY - 6.5, 2, 3.5);
        ctx.fillRect(headX + 2.5, headY - 6.5, 2, 3.5);
        // Open mouth + fangs
        ctx.fillStyle = pose === 'windup' ? jawGlow : '#1c0a12';
        ctx.fillRect(headX - 4, headY + 1.5, 8, pose === 'windup' ? 4 : 2.8);
        ctx.fillStyle = '#fff9e6';
        ctx.fillRect(headX - 3.5, headY + 1.5, 1.5, 2.2);
        ctx.fillRect(headX + 2, headY + 1.5, 1.5, 2.2);
        // Glowing eyes
        ctx.fillStyle = eyeHex;
        ctx.fillRect(headX - 3.5, headY - 2, 2, 2);
        ctx.fillRect(headX + 1.5, headY - 2, 2, 2);
      }
      break;
    }
    case 'neunoxEye': {
      // Airborne Abyssal horror: no drawn-on ground shadow
      const hoverY = 40 + (pose === 'move' ? -4 : 0) + lift;
      // Shifting magenta-violet nerve halo
      ctx.strokeStyle = pose === 'windup' ? '#ff44cc' : '#8e2ea8';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + (pose === 'move' ? 0.25 : 0);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 14, hoverY + Math.sin(a) * 14);
        ctx.quadraticCurveTo(
          cx + Math.cos(a + 0.3) * 25,
          hoverY + Math.sin(a + 0.3) * 25,
          cx + Math.cos(a) * 29,
          hoverY + Math.sin(a) * 28 + 4,
        );
        ctx.stroke();
      }
      // Central diseased fleshy ocular mass
      drawShadedVolume(ctx, cx, hoverY, 18, 17, '#c7a4be');
      // Blood-violet capillaries
      ctx.strokeStyle = '#7c1a54';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 17, hoverY + Math.sin(a) * 16);
        ctx.lineTo(cx + Math.cos(a + 0.2) * 9, hoverY + Math.sin(a + 0.2) * 9);
        ctx.stroke();
      }
      // Triple vertical slit pupils (alien hex gaze)
      drawShadedVolume(ctx, cx, hoverY, 9.5, 9.5, pose === 'windup' ? '#ff2988' : '#58f0e8');
      ctx.fillStyle = '#09030f';
      ctx.fillRect(cx - 2, hoverY - 7, 4, 14);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 5, hoverY - 5, 2.5, 2.5);
      // Orbiting satellite mini-eyes
      const satAngles = [-2.2, -0.9, 0.7, 2.3];
      for (const sa of satAngles) {
        const sx = cx + Math.cos(sa) * 20;
        const sy = hoverY + Math.sin(sa) * 18;
        drawShadedVolume(ctx, sx, sy, 5, 5, '#dec8d6');
        drawShadedVolume(ctx, sx, sy, 2.4, 2.4, pose === 'windup' ? '#ff3399' : '#801c6e');
        ctx.fillStyle = '#07030a';
        ctx.fillRect(sx - 1, sy - 1, 2, 2);
      }
      break;
    }
    case 'wretchedStar': {
      // Airborne eldritch star polyhedron — no drawn-on ground shadow
      const hoverY = 44 + (pose === 'move' ? -4 : 0) + lift;
      const spikes = 7;
      ctx.fillStyle = pose === 'windup' ? '#4a1c78' : '#2a1647';
      ctx.strokeStyle = pose === 'windup' ? '#6ef8ff' : '#d46bff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2 + (pose === 'move' ? 0.22 : 0);
        const r = i % 2 === 0 ? 27 + (i % 4 === 0 ? 4 : -2) : 11;
        const px = cx + Math.cos(a) * r;
        const py = hoverY + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Jagged bone-white star core & weeping cyan void fissure
      drawShadedVolume(ctx, cx, hoverY, 12, 12, '#cbbdd8');
      ctx.fillStyle = pose === 'windup' ? '#ff3898' : '#3bf2ff';
      ctx.beginPath();
      ctx.ellipse(cx, hoverY, 5.5, 9, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0d0418';
      ctx.fillRect(cx - 2, hoverY - 6, 4, 12);
      // Floating glitch sparks
      ctx.fillStyle = '#a8f8ff';
      ctx.fillRect(cx - 21, hoverY - 16, 3, 3);
      ctx.fillRect(cx + 18, hoverY + 12, 3, 3);
      ctx.fillRect(cx + 14, hoverY - 20, 2, 2);
      break;
    }
    case 'abyssalAbomination': {
      const yOff = 2 + lift;
      drawGroundShadow(ctx, cx, h - 7, 32, 7);
      // Asymmetric mismatched legs (one thick bone-stump, two twisted fleshy stalks)
      drawShadedLimb(ctx, cx - 14, 58 + yOff, cx - 20 - stride * 0.4, 86, 7.5, '#6e2444');
      drawShadedLimb(ctx, cx + 4, 60 + yOff, cx + 2 + stride * 0.4, 87, 6.2, '#4d1a38');
      drawShadedLimb(ctx, cx + 17, 56 + yOff, cx + 25 - stride * 0.3, 85, 5.8, '#873658');
      // Bloated pulsing torso with protruding ivory ribs and obsidian spines
      drawShadedVolume(ctx, cx - 2, 46 + yOff, 24, 22, '#69203d');
      drawShadedVolume(ctx, cx + 10, 38 + yOff, 14, 14, '#8a2d4e');
      // Gaping vertical rib-maw across the chest
      ctx.fillStyle = '#14050e';
      ctx.beginPath();
      ctx.ellipse(cx - 3, 47 + yOff, 8, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8dfc5';
      for (let ty = 37; ty <= 56; ty += 5) {
        ctx.fillRect(cx - 10, ty + yOff, 4, 2.2);
        ctx.fillRect(cx + 1, ty + yOff, 4, 2.2);
      }
      // Flailing mismatched arms & scythe-bone claw
      drawShadedLimb(ctx, cx - 22, 40 + yOff, cx - 34, pose === 'windup' ? 18 + yOff : 58 + yOff, 5.5, '#7c2b4a');
      drawShadedLimb(ctx, cx + 21, 36 + yOff, cx + 34, pose === 'windup' ? 16 + yOff : 50 + yOff, 6, '#581e3a');
      drawSteelBlade(ctx, cx + 32, pose === 'windup' ? 16 + yOff : 50 + yOff, cx + 37, pose === 'windup' ? 4 + yOff : 66 + yOff, 5, '#dfd4b8', '#7a6c5a');
      // Cluster of asymmetrical heads with glowing magenta eyes
      drawShadedVolume(ctx, cx - 10, 24 + yOff, 7.5, 7, '#873352');
      drawShadedVolume(ctx, cx + 8, 20 + yOff, 9, 8.5, '#591c38');
      ctx.fillStyle = '#ff54c8';
      ctx.fillRect(cx - 13, 22 + yOff, 2.5, 2.5);
      ctx.fillRect(cx - 7, 23 + yOff, 2.5, 2.5);
      ctx.fillRect(cx + 4, 18 + yOff, 3, 3);
      ctx.fillRect(cx + 10, 17 + yOff, 3, 3);
      ctx.fillRect(cx + 7, 23 + yOff, 2.5, 2.5);
      break;
    }
    case 'voidSovereign': {
      // Colossal Abyssal Boss (112x96)
      const yOff = lift;
      drawGroundShadow(ctx, cx, h - 6, 44, 8);
      // Fractured double obsidian-magenta Sovereign Halo
      ctx.strokeStyle = pose === 'windup' ? '#ff38c8' : '#a83eff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, 32 + yOff, 38, Math.PI * 0.85, Math.PI * 2.15);
      ctx.stroke();
      ctx.strokeStyle = '#5cf2ff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, 32 + yOff, 31, Math.PI * 0.95, Math.PI * 2.05);
      ctx.stroke();
      // Floating fractured robes & abyssal shadow tendrils at base
      for (let i = -3; i <= 3; i++) {
        ctx.strokeStyle = i % 2 === 0 ? '#2b0d47' : '#521b7a';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cx + i * 8, 62 + yOff);
        ctx.quadraticCurveTo(cx + i * 11 + stride * 0.5, 76, cx + i * 9, h - 7);
        ctx.stroke();
      }
      // Towering royal void-plate cloak & glowing rib-core
      drawShadedTorso(ctx, cx, 24 + yOff, 70 + yOff, 24, 18, '#230d38');
      drawShadedTorso(ctx, cx, 28 + yOff, 64 + yOff, 14, 10, '#4c1670');
      // Abyssal Heart blazing in the Sovereign's chest
      drawShadedVolume(ctx, cx, 42 + yOff, 9, 11, pose === 'windup' ? '#ff299c' : '#6cf2ff');
      drawShadedVolume(ctx, cx, 42 + yOff, 4.5, 5.5, '#ffffff');
      // Sweeping regal shoulder-pauldron spikes
      drawSteelBlade(ctx, cx - 20, 30 + yOff, cx - 38, 16 + yOff, 8, '#3d225c', '#180a26');
      drawSteelBlade(ctx, cx + 20, 30 + yOff, cx + 38, 16 + yOff, 8, '#3d225c', '#180a26');
      // Floating detached skeletal hands channeling twin void orbs
      const handY = pose === 'windup' ? 24 + yOff : 46 + yOff;
      drawShadedVolume(ctx, cx - 36, handY, 7, 7, '#d8cee8');
      drawShadedVolume(ctx, cx + 36, handY, 7, 7, '#d8cee8');
      drawShadedVolume(ctx, cx - 36, handY - 12, 6, 6, '#ff38c8');
      drawShadedVolume(ctx, cx + 36, handY - 12, 6, 6, '#5cf2ff');
      // Triple-crowned Void Monarch skull-mask
      drawShadedVolume(ctx, cx, 18 + yOff, 11, 12, '#e4dced');
      ctx.fillStyle = '#0e0418';
      ctx.fillRect(cx - 7, 14 + yOff, 14, 9);
      // Six radiant violet-cyan eyes + towering shard crown
      ctx.fillStyle = pose === 'windup' ? '#ff2988' : '#6cf2ff';
      ctx.fillRect(cx - 6, 15 + yOff, 3, 2.5);
      ctx.fillRect(cx + 3, 15 + yOff, 3, 2.5);
      ctx.fillRect(cx - 5, 19 + yOff, 2.5, 2.5);
      ctx.fillRect(cx + 2.5, 19 + yOff, 2.5, 2.5);
      ctx.fillStyle = '#ff6be6';
      ctx.fillRect(cx - 1.5, 13 + yOff, 3, 3);
      // Shard crown spires
      ctx.fillStyle = '#f0c446';
      ctx.fillRect(cx - 9, 4 + yOff, 3, 9);
      ctx.fillRect(cx - 2, 1 + yOff, 4, 11);
      ctx.fillRect(cx + 6, 4 + yOff, 3, 9);
      break;
    }
    case 'orbOfFire':
    case 'shiningEye':
    case 'cacodemon': {
      // Floating glowing sphere / mutagenic orb monster
      const hoverY = 46 + (pose === 'move' ? -4 : 0) + lift;
      const mainCol =
        archetype === 'orbOfFire'
          ? '#ef4444'
          : archetype === 'shiningEye'
            ? '#eab308'
            : '#be185d';
      const coreCol =
        archetype === 'orbOfFire'
          ? '#fef08a'
          : archetype === 'shiningEye'
            ? '#f0abfc'
            : '#a855f7';
      drawShadedVolume(ctx, cx, hoverY, 20, 20, mainCol);
      drawShadedVolume(ctx, cx, hoverY, 12, 12, coreCol);
      // Central blazing eye or horns
      if (archetype === 'cacodemon') {
        drawShadedLimb(ctx, cx - 14, hoverY - 12, cx - 22, hoverY - 24, 4, '#27272a');
        drawShadedLimb(ctx, cx + 14, hoverY - 12, cx + 22, hoverY - 24, 4, '#27272a');
      }
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.ellipse(cx, hoverY, 6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pose === 'windup' ? '#ffffff' : coreCol;
      ctx.fillRect(cx - 2, hoverY - 4, 4, 8);
      break;
    }
    case 'adder':
    case 'scorpion': {
      // Low coiled serpent / arachnid crawler
      drawGroundShadow(ctx, cx, h - 8, 22, 6);
      const bodyCol = archetype === 'adder' ? '#4d8a3c' : '#783f22';
      const accentCol = archetype === 'adder' ? '#bef264' : '#f59e0b';
      drawShadedVolume(ctx, cx - 8 + stride, h - 18, 12, 7, bodyCol);
      drawShadedVolume(ctx, cx + 8 - stride, h - 22, 11, 7, bodyCol);
      drawShadedVolume(ctx, cx + 12, h - 32 + lift, 8, 7, bodyCol);
      ctx.fillStyle = accentCol;
      ctx.fillRect(cx + 10, h - 35 + lift, 3, 3);
      ctx.fillRect(cx + 15, h - 35 + lift, 3, 3);
      if (archetype === 'scorpion') {
        drawShadedLimb(ctx, cx - 12, h - 22, cx - 16, h - 46 + lift, 4, '#542a15');
        drawShadedVolume(ctx, cx - 12, h - 48 + lift, 5, 4, '#ef4444');
      }
      break;
    }
    case 'stormDragon':
    case 'shadowDragon':
    case 'goldenDragon': {
      // Towering elemental dragon with spread wings & glowing maw
      drawGroundShadow(ctx, cx, h - 7, 28, 7);
      const scaleCol =
        archetype === 'stormDragon'
          ? '#2563eb'
          : archetype === 'shadowDragon'
            ? '#3b2452'
            : '#d99b1e';
      const bellyCol =
        archetype === 'stormDragon'
          ? '#7dd3fc'
          : archetype === 'shadowDragon'
            ? '#7c3aed'
            : '#fef08a';
      // Spread dragon wings
      ctx.fillStyle = scaleCol;
      ctx.beginPath();
      ctx.moveTo(cx, 38 + lift);
      ctx.lineTo(cx - 28, 14 + lift);
      ctx.lineTo(cx - 24, 48 + lift);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, 38 + lift);
      ctx.lineTo(cx + 28, 14 + lift);
      ctx.lineTo(cx + 24, 48 + lift);
      ctx.closePath();
      ctx.fill();
      drawShadedTorso(ctx, cx, 32 + lift, 68, 16, 12, scaleCol);
      drawShadedVolume(ctx, cx, 50 + lift, 9, 13, bellyCol);
      drawShadedVolume(ctx, cx, 20 + lift, 11, 9, scaleCol);
      ctx.fillStyle = pose === 'windup' ? '#ffffff' : bellyCol;
      ctx.fillRect(cx - 5, 18 + lift, 3, 3);
      ctx.fillRect(cx + 2, 18 + lift, 3, 3);
      drawShadedLimb(ctx, cx - 9, 64, cx - 13, 86 - stride, 5, scaleCol);
      drawShadedLimb(ctx, cx + 9, 64, cx + 13, 86 + stride, 5, scaleCol);
      break;
    }
    default: {
      // Humanoid / Giant / Undead / Fiend DCSS monsters (goblin, gnoll, orcWarrior, troll, wraith, vampire, twoHeadedOgre, deepTroll, stoneGiant, fireGiant, frostGiant, brimstoneFiend, ancientLich)
      drawGroundShadow(ctx, cx, h - 8, 22, 6);
      const paletteMap: Record<string, { skin: string; armor: string; eye: string; big?: boolean; float?: boolean; twoHead?: boolean; horns?: boolean }> = {
        goblin: { skin: '#5f7d42', armor: '#5c422c', eye: '#facc15' },
        gnoll: { skin: '#997349', armor: '#4a3525', eye: '#fde047' },
        orcWarrior: { skin: '#4f733d', armor: '#64748b', eye: '#ef4444' },
        troll: { skin: '#58784c', armor: '#4a3a2a', eye: '#f97316', big: true },
        wraith: { skin: '#7da2c4', armor: '#334e68', eye: '#e0f2fe', float: true },
        vampire: { skin: '#d8cfd8', armor: '#4c1424', eye: '#ef4444' },
        twoHeadedOgre: { skin: '#8f6c4a', armor: '#523b24', eye: '#facc15', big: true, twoHead: true },
        deepTroll: { skin: '#4f5a63', armor: '#2e363d', eye: '#38bdf8', big: true },
        stoneGiant: { skin: '#7d838a', armor: '#4c5157', eye: '#e2e8f0', big: true },
        fireGiant: { skin: '#b8321c', armor: '#451a03', eye: '#fef08a', big: true },
        frostGiant: { skin: '#5890b8', armor: '#1e3a5f', eye: '#e0f2fe', big: true },
        brimstoneFiend: { skin: '#8c1d18', armor: '#260a0a', eye: '#facc15', big: true, horns: true },
        ancientLich: { skin: '#d6d3c9', armor: '#241438', eye: '#c084fc', float: true },
      };
      const pal = paletteMap[archetype] ?? { skin: '#8a8278', armor: '#4a4642', eye: '#facc15' };
      const topY = pal.big ? 16 : 24;
      const bodyW = pal.big ? 18 : 13;
      const yOff = (pal.float ? -6 : 0) + lift;
      if (!pal.float) {
        drawShadedLimb(ctx, cx - 7, 62 + yOff, cx - 9, 86 - stride, pal.big ? 6 : 4, pal.armor);
        drawShadedLimb(ctx, cx + 7, 62 + yOff, cx + 9, 86 + stride, pal.big ? 6 : 4, pal.armor);
      }
      drawShadedTorso(ctx, cx, topY + 14 + yOff, 64 + yOff, bodyW, bodyW - 3, pal.armor);
      drawShadedLimb(ctx, cx - bodyW, topY + 18 + yOff, cx - bodyW - 8, 52 + yOff, pal.big ? 5 : 4, pal.skin);
      drawShadedLimb(ctx, cx + bodyW, topY + 18 + yOff, cx + bodyW + 8, pose === 'windup' ? 24 + yOff : 50 + yOff, pal.big ? 5 : 4, pal.skin);
      if (pal.twoHead) {
        drawShadedVolume(ctx, cx - 8, topY + 4 + yOff, 8, 8, pal.skin);
        drawShadedVolume(ctx, cx + 8, topY + 4 + yOff, 8, 8, pal.skin);
        ctx.fillStyle = pal.eye;
        ctx.fillRect(cx - 10, topY + 2 + yOff, 2, 2);
        ctx.fillRect(cx + 8, topY + 2 + yOff, 2, 2);
      } else {
        drawShadedVolume(ctx, cx, topY + 4 + yOff, pal.big ? 10 : 8, pal.big ? 10 : 8, pal.skin);
        ctx.fillStyle = pose === 'windup' ? '#ffffff' : pal.eye;
        ctx.fillRect(cx - 4, topY + 2 + yOff, 2.5, 2.5);
        ctx.fillRect(cx + 1.5, topY + 2 + yOff, 2.5, 2.5);
      }
      if (pal.horns) {
        drawShadedLimb(ctx, cx - 7, topY - 2 + yOff, cx - 15, topY - 12 + yOff, 3, '#18181b');
        drawShadedLimb(ctx, cx + 7, topY - 2 + yOff, cx + 15, topY - 12 + yOff, 3, '#18181b');
      }
      // Weapon in right hand
      drawSteelBlade(ctx, cx + bodyW + 6, 48 + yOff, cx + bodyW + 14, 14 + yOff, 5, '#cbd5e1', '#d97706');
      break;
    }
  }

  applyDosSpriteDither(ctx, w, h, { hurt: pose === 'hurt' });
  return makeNearestTexture(canvas);
}

const ALL_ARCHETYPES: EnemyArchetype[] = [
  'killerBee',
  'crimsonImp',
  'hobgoblin',
  'centaur',
  'yaktaur',
  'orcWizard',
  'deepElfPyro',
  'iceFiend',
  'floatingEye',
  'acidBlob',
  'orcPriest',
  'necromancer',
  'skeleton',
  'spriggan',
  'ogre',
  'gargoyle',
  'deathKnight',
  'gigaDread',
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
  'paleStrider',
  'bellColossus',
  'velvetLeviathan',
  'saltGlassSeraph',
  'glassMoth',
  'ironVulture',
  'calendarLocust',
  'cultAcolyte',
  'cultHierophant',
  'cinderDragon',
  'frostWyrm',
  'mireHydra',
  'abyssalHydra',
  'neunoxEye',
  'wretchedStar',
  'abyssalAbomination',
  'voidSovereign',
  'goblin',
  'gnoll',
  'adder',
  'orcWarrior',
  'scorpion',
  'troll',
  'wraith',
  'vampire',
  'twoHeadedOgre',
  'deepTroll',
  'stoneGiant',
  'fireGiant',
  'frostGiant',
  'stormDragon',
  'shadowDragon',
  'goldenDragon',
  'shiningEye',
  'cacodemon',
  'orbOfFire',
  'brimstoneFiend',
  'ancientLich',
];

const ALL_POSES: MobPose[] = ['idle', 'move', 'windup', 'hurt', 'dead'];

const xeenMonsterImageCache = new Map<string, HTMLImageElement>();

function renderXeenMonsterPose(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  pose: MobPose,
  size: number,
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);

  if (pose === 'idle') {
    ctx.drawImage(img, 0, 0, size, size);
    return;
  }

  if (pose === 'move') {
    ctx.save();
    ctx.translate(size * 0.5, size);
    ctx.transform(1, 0, -0.055, 1, 0, 0);
    ctx.drawImage(img, -size * 0.5, -size - 3, size, size);
    ctx.restore();
    return;
  }

  if (pose === 'windup') {
    ctx.save();
    ctx.translate(size * 0.5, size);
    ctx.scale(1.06, 1.06);
    ctx.drawImage(img, -size * 0.5, -size - 2, size, size);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 185, 45, 0.24)';
    ctx.fillRect(-size * 0.5, -size - 2, size, size);
    ctx.restore();
    return;
  }

  if (pose === 'hurt') {
    ctx.save();
    ctx.drawImage(img, 3, -2, size, size);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 225, 225, 0.62)';
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
    return;
  }

  // 'dead': fallen flattened corpse on the dungeon floor
  ctx.save();
  ctx.fillStyle = 'rgba(90, 14, 18, 0.72)';
  ctx.beginPath();
  ctx.ellipse(size * 0.5, size - 10, size * 0.36, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(size * 0.5, size - 4);
  ctx.scale(1.04, 0.28);
  ctx.drawImage(img, -size * 0.5, -size, size, size);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(18, 10, 14, 0.45)';
  ctx.fillRect(-size * 0.5, -size, size, size);
  ctx.restore();
}

export function createEnemyAtlases(): EnemyArchetypeAtlas {
  const map = new Map<string, THREE.CanvasTexture>();
  const loadedArchetypes = new Set<EnemyArchetype>();
  const getKey = (a: EnemyArchetype, p: MobPose) => `${a}_${p}`;
  const size = 80;

  const ensureArchetype = (archetype: EnemyArchetype): void => {
    if (loadedArchetypes.has(archetype)) return;
    loadedArchetypes.add(archetype);

    const canvases: Record<MobPose, HTMLCanvasElement> = {} as Record<MobPose, HTMLCanvasElement>;
    const textures: Record<MobPose, THREE.CanvasTexture> = {} as Record<MobPose, THREE.CanvasTexture>;

    for (const p of ALL_POSES) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      const tex = makeNearestTexture(c);
      canvases[p] = c;
      textures[p] = tex;
      map.set(getKey(archetype, p), tex);
    }

    const paintAllPoses = (img: HTMLImageElement) => {
      for (const p of ALL_POSES) {
        const ctx = canvases[p].getContext('2d')!;
        renderXeenMonsterPose(ctx, img, p, size);
        textures[p].needsUpdate = true;
      }
    };

    if (typeof Image !== 'undefined') {
      const url = `/sprites/monsters/${archetype}.png`;
      const cached = xeenMonsterImageCache.get(url);
      if (cached && cached.complete && cached.naturalWidth > 0) {
        paintAllPoses(cached);
      } else {
        const img = cached ?? new Image();
        img.decoding = 'async';
        const prevOnLoad = img.onload;
        img.onload = (ev) => {
          if (typeof prevOnLoad === 'function') prevOnLoad.call(img, ev);
          paintAllPoses(img);
        };
        if (!cached) {
          xeenMonsterImageCache.set(url, img);
          img.src = url;
        }
      }
    }
  };

  return {
    getTexture: (archetype, pose) => {
      ensureArchetype(archetype);
      return map.get(getKey(archetype, pose))!;
    },
    dispose: () => {
      for (const tex of map.values()) tex.dispose();
      map.clear();
      loadedArchetypes.clear();
    },
  };
}

export function pickSentinelPose(enemy: EnemyState): MobPose {
  if (enemy.aiState === 'dead') return 'dead';
  if (enemy.hurtFlash > 0) return 'hurt';
  if (enemy.aiState === 'windup' || enemy.aiState === 'cast' || enemy.aiState === 'strike') {
    return 'windup';
  }
  if (
    enemy.aiState === 'pursue' ||
    enemy.aiState === 'charge' ||
    enemy.aiState === 'kite' ||
    enemy.aiState === 'fleeing' ||
    enemy.aiState === 'confused' ||
    Math.hypot(enemy.vx, enemy.vz) > 0.12
  ) {
    return 'move';
  }
  return 'idle';
}

function createMedievalNpcTexture(config: {
  skin: string;
  hair?: string;
  hairStyle?: 'short' | 'long' | 'braids' | 'bun' | 'wimple';
  beard?: string;
  helmet?: string;
  hood?: string;
  circlet?: string;
  cloak?: string;
  shawl?: string;
  tunic: string;
  skirt?: string;
  apron?: string;
  trim: string;
  pants: string;
  boots: string;
  female?: boolean;
  weeping?: boolean;
  prop: 'sword' | 'mug' | 'staff' | 'tome' | 'halberd' | 'pack' | 'basket' | 'lantern' | 'none';
}): THREE.CanvasTexture {
  const w = 64;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const cx = w * 0.5;
  const isFemale = Boolean(config.female);
  const hairStyle = config.hairStyle ?? (isFemale ? 'long' : 'short');
  drawGroundShadow(ctx, cx, h - 8, isFemale ? 16 : 15, 4.5);

  // Flowing cloak behind shoulders
  if (config.cloak) {
    drawShadedTorso(ctx, cx, 29, 79, isFemale ? 12 : 13, isFemale ? 18 : 17, config.cloak);
  }

  // Flowing back hair behind shoulders for women with long hair / braids
  if (isFemale && config.hair && !config.hood && !config.helmet && (hairStyle === 'long' || hairStyle === 'braids')) {
    drawShadedTorso(
      ctx,
      cx,
      19,
      hairStyle === 'long' ? 46 : 38,
      7.4,
      hairStyle === 'long' ? 10.5 : 8.5,
      shadeHex(config.hair, 0.84),
    );
  }

  if (isFemale && config.skirt) {
    // Peeking leather slippers/boots under long medieval gown
    drawShadedLimb(ctx, cx - 5, 77, cx - 5, 86, 4.5, config.boots);
    drawShadedLimb(ctx, cx + 5, 77, cx + 5, 86, 4.5, config.boots);

    // Full flared pleated medieval skirt / gown (1995 Daggerfall / HoMM III style)
    drawShadedTorso(ctx, cx, 50, 82, 7.6, 14.8, config.skirt);

    // Vertical fabric pleat shadows & subtle hem embroidery
    ctx.fillStyle = shadeHex(config.skirt, 0.56);
    ctx.fillRect(cx - 5, 53, 1.5, 28);
    ctx.fillRect(cx + 1, 53, 1.5, 28);
    ctx.fillRect(cx + 7, 56, 1.5, 25);
    ctx.fillStyle = shadeHex(config.skirt, 1.24);
    ctx.fillRect(cx - 8, 55, 1.5, 25);
    ctx.fillRect(cx - 2, 54, 1.5, 26);

    // Embroidered hem band
    ctx.fillStyle = config.trim;
    ctx.fillRect(cx - 14, 79, 28, 2);

    // Optional cream linen apron over skirt
    if (config.apron) {
      drawShadedTorso(ctx, cx, 51, 77, 6.2, 8.8, config.apron);
      ctx.fillStyle = shadeHex(config.apron, 0.72);
      ctx.fillRect(cx - 6, 51, 12, 1.5);
    }

    // Slender fitted bodice & cinched waist
    drawShadedTorso(ctx, cx, 29, 52, 8.8, 7.2, config.tunic);

    // Laced bodice front panel / trim
    ctx.fillStyle = shadeHex(config.tunic, 0.65);
    ctx.fillRect(cx - 3, 33, 6, 18);
    ctx.fillStyle = config.trim;
    for (let ly = 35; ly <= 47; ly += 4) {
      ctx.fillRect(cx - 2.5, ly, 5, 1.5);
    }

    // Optional draped wool shoulder shawl
    if (config.shawl) {
      drawShadedTorso(ctx, cx, 28, 39, 10.6, 8.4, config.shawl);
      ctx.fillStyle = config.trim;
      ctx.fillRect(cx - 9, 37, 18, 1.5);
    }

    // Belt / girdle at waist with brass clasp
    ctx.fillStyle = '#382518';
    ctx.fillRect(cx - 7.5, 50, 15, 2.5);
    ctx.fillStyle = '#cfa446';
    ctx.fillRect(cx - 1.5, 50, 3, 2.5);
  } else {
    // Male / armored legs & boots (7-head realistic Daggerfall/HoMM human proportions)
    drawShadedLimb(ctx, cx - 5, 58, cx - 6, 74, 5, config.pants);
    drawShadedLimb(ctx, cx + 5, 58, cx + 6, 74, 5, config.pants);
    drawShadedLimb(ctx, cx - 6, 74, cx - 6, 85, 5.5, config.boots);
    drawShadedLimb(ctx, cx + 6, 74, cx + 6, 85, 5.5, config.boots);

    // Tunic / armor / robe torso
    drawShadedTorso(ctx, cx, 29, 63, isFemale ? 9.4 : 11, isFemale ? 8.2 : 10, config.tunic);

    // Trim & leather belt with brass buckle
    ctx.fillStyle = config.trim;
    ctx.fillRect(cx - 2, 30, 4, 32);
    ctx.fillStyle = '#332418';
    ctx.fillRect(cx - (isFemale ? 8.5 : 10), 51, isFemale ? 17 : 20, 3);
    ctx.fillStyle = '#cca046';
    ctx.fillRect(cx - 2, 51, 4, 3);
  }

  // Arms & hands (slenderer sleeves for women)
  const shoulderX = isFemale ? 9 : 11;
  const handX = isFemale ? 14 : 16;
  const armW = isFemale ? 3.8 : 4.5;
  drawShadedLimb(ctx, cx - shoulderX, 33, cx - handX, 51, armW, config.shawl ?? config.tunic);
  drawShadedLimb(ctx, cx + shoulderX, 33, cx + handX, 50, armW, config.shawl ?? config.tunic);
  // Subtle linen cuff on female sleeves
  if (isFemale) {
    ctx.fillStyle = config.apron ?? '#e4dac4';
    ctx.fillRect(cx - handX - 2, 48, 4, 2);
    ctx.fillRect(cx + handX - 2, 47, 4, 2);
  }
  drawShadedVolume(ctx, cx - handX, 52, 2.5, 2.5, config.skin);
  drawShadedVolume(ctx, cx + handX, 51, 2.5, 2.5, config.skin);

  // Front hair braids / cascading locks draped over chest for women
  if (isFemale && config.hair && !config.hood && !config.helmet) {
    if (hairStyle === 'braids') {
      drawShadedLimb(ctx, cx - 5.5, 24, cx - 6.8, 43, 2.8, config.hair);
      drawShadedLimb(ctx, cx + 5.5, 24, cx + 6.8, 43, 2.8, config.hair);
      ctx.fillStyle = config.trim;
      ctx.fillRect(cx - 8, 41, 3, 2);
      ctx.fillRect(cx + 5, 41, 3, 2);
    } else if (hairStyle === 'long') {
      drawShadedLimb(ctx, cx - 5.8, 23, cx - 7.4, 39, 2.6, config.hair);
      drawShadedLimb(ctx, cx + 5.8, 23, cx + 7.4, 39, 2.6, config.hair);
    }
  }

  // Role-specific realistic medieval prop
  if (config.prop === 'sword') {
    drawSteelBlade(ctx, cx + handX, 51, cx + handX + 6, 22, 4.2, '#c0ccd6', '#c9a144');
  } else if (config.prop === 'mug') {
    drawShadedVolume(ctx, cx + handX + 1, 48, 4.2, 5, '#7a4b26');
    ctx.fillStyle = '#efe5c8';
    ctx.fillRect(cx + handX - 2, 42, 6, 3);
  } else if (config.prop === 'staff') {
    drawShadedLimb(ctx, cx + handX + 2, 16, cx + handX + 2, 84, 2.6, '#6e4c2a');
    drawShadedVolume(ctx, cx + handX + 2, 16, 4.2, 4.2, '#e0ba56');
  } else if (config.prop === 'tome') {
    ctx.fillStyle = '#6e2824';
    ctx.fillRect(cx - handX - 5, 45, 9, 11);
    ctx.fillStyle = '#d9cca8';
    ctx.fillRect(cx - handX - 3, 47, 5, 7);
    ctx.fillStyle = '#cca244';
    ctx.fillRect(cx - handX - 5, 45, 9, 2);
  } else if (config.prop === 'halberd') {
    drawShadedLimb(ctx, cx + handX + 2, 10, cx + handX + 2, 85, 2.6, '#5c3c22');
    drawSteelBlade(ctx, cx + handX + 2, 20, cx + handX + 10, 8, 6.5, '#b8c4ce', '#6e7680');
  } else if (config.prop === 'pack') {
    drawShadedVolume(ctx, cx - handX + 1, 49, 6, 7.5, '#7c5330');
    ctx.fillStyle = '#c49b44';
    ctx.fillRect(cx - handX - 1, 47, 4, 2);
  } else if (config.prop === 'basket') {
    // Woven wicker market basket
    drawShadedVolume(ctx, cx - handX - 1, 55, 6.2, 5.2, '#9e7540');
    ctx.fillStyle = '#6e4d26';
    ctx.fillRect(cx - handX - 6, 54, 10, 1.5);
    ctx.fillRect(cx - handX - 6, 57, 10, 1.5);
    ctx.strokeStyle = '#7c572b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx - handX - 1, 51, 4.6, Math.PI, Math.PI * 2);
    ctx.stroke();
  } else if (config.prop === 'lantern') {
    // Hanging brass street lantern
    ctx.fillStyle = '#5e4624';
    ctx.fillRect(cx + handX - 1, 50, 2, 4);
    ctx.fillStyle = '#cfa144';
    ctx.fillRect(cx + handX - 3.5, 54, 7, 9);
    ctx.fillStyle = '#ffe594';
    ctx.fillRect(cx + handX - 2, 56, 4, 5);
  }

  // Head
  const headRx = isFemale ? 5.2 : 5.8;
  const headRy = isFemale ? 6.2 : 6.6;
  drawRealisticHead(ctx, cx, 20, headRx, headRy, config.skin, '#1c1814', {
    hairHex: config.hair,
    beardHex: config.beard,
    helmetHex: config.helmet,
    hoodHex: config.hood,
    weeping: config.weeping,
  });

  // Female hairstyle crowns, medieval linen wimple, noble circlet, & subtle lip shading
  if (isFemale) {
    ctx.fillStyle = shadeHex(config.skin, 0.72);
    ctx.fillRect(Math.round(cx - 1.5), Math.round(20 + headRy * 0.5), 3, 1);

    if (hairStyle === 'bun' && config.hair && !config.hood && !config.helmet) {
      drawShadedVolume(ctx, cx, 11.5, 3.6, 3.0, config.hair);
    } else if (hairStyle === 'wimple' && !config.helmet) {
      // Classic medieval cream linen wimple & veil framing the face
      drawShadedVolume(ctx, cx, 15.5, 6.8, 5.2, '#e2d7be');
      ctx.fillStyle = '#cfc3a6';
      ctx.fillRect(cx - 6.8, 17, 2.2, 11);
      ctx.fillRect(cx + 4.6, 17, 2.2, 11);
      ctx.fillRect(cx - 5.5, 26, 11, 3.5);
    }

    if (config.circlet && !config.helmet) {
      ctx.fillStyle = config.circlet;
      ctx.fillRect(Math.round(cx - 5), 15, 10, 1.8);
      ctx.fillStyle = '#fff5cc';
      ctx.fillRect(Math.round(cx - 1), 14.5, 2, 2);
    }
  }

  applyDosSpriteDither(ctx, w, h);
  return makeNearestTexture(canvas);
}

const xeenTownsfolkImageCache = new Map<string, HTMLImageElement>();

function loadXeenTownsfolkTexture(spriteName: string): THREE.CanvasTexture {
  const w = 96;
  const h = 120;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const tex = makeNearestTexture(canvas);

  const drawSprite = (img: HTMLImageElement) => {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    tex.needsUpdate = true;
  };

  if (typeof Image !== 'undefined') {
    const url = `/sprites/townsfolk/${spriteName}.png`;
    const cached = xeenTownsfolkImageCache.get(url);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      drawSprite(cached);
    } else {
      const img = cached ?? new Image();
      img.decoding = 'async';
      const prevOnLoad = img.onload;
      img.onload = (ev) => {
        if (typeof prevOnLoad === 'function') prevOnLoad.call(img, ev);
        drawSprite(img);
      };
      if (!cached) {
        xeenTownsfolkImageCache.set(url, img);
        img.src = url;
      }
    }
  }

  return tex;
}

export function createTownCitizenTextures(): THREE.CanvasTexture[] {
  return [
    // 0..5: Primary Male Townsfolk (World of Xeen VGA pixel art)
    loadXeenTownsfolkTexture('cit_m_woodsman'),
    loadXeenTownsfolkTexture('cit_m_courier'),
    loadXeenTownsfolkTexture('cit_m_burgher1'),
    loadXeenTownsfolkTexture('cit_m_elder1'),
    loadXeenTownsfolkTexture('cit_m_tavern'),
    loadXeenTownsfolkTexture('cit_m_ranger'),

    // 6..11: Female Townsfolk (World of Xeen VGA pixel art)
    loadXeenTownsfolkTexture('cit_f_maiden'),
    loadXeenTownsfolkTexture('cit_f_noble'),
    loadXeenTownsfolkTexture('cit_f_wench'),
    loadXeenTownsfolkTexture('cit_f_matron'),
    loadXeenTownsfolkTexture('cit_f_scholar'),
    loadXeenTownsfolkTexture('cit_f_herbalist'),

    // 12..15: Town Children & Youths
    loadXeenTownsfolkTexture('cit_c_boy'),
    loadXeenTownsfolkTexture('cit_c_girl'),
    loadXeenTownsfolkTexture('cit_c_apprentice'),
    loadXeenTownsfolkTexture('cit_c_girl'),

    // 16..21: Additional Male Townsfolk Variety (blacksmith, bard, hunter, burgher, elder, villager)
    loadXeenTownsfolkTexture('cit_m_smith'),
    loadXeenTownsfolkTexture('cit_m_bard'),
    loadXeenTownsfolkTexture('cit_m_burgher2'),
    loadXeenTownsfolkTexture('cit_m_elder2'),
    loadXeenTownsfolkTexture('cit_m_hunter'),
    loadXeenTownsfolkTexture('cit_m_villager'),
  ];
}

export const createCitizenTextures = createTownCitizenTextures;

export function createNpcTextures(): Record<TownNpcRole, THREE.CanvasTexture> {
  return {
    guildmaster: loadXeenTownsfolkTexture('role_m_guildmaster'),
    innkeeper: loadXeenTownsfolkTexture('role_m_innkeeper'),
    priest: loadXeenTownsfolkTexture('role_m_priest'),
    sage: loadXeenTownsfolkTexture('role_m_sage'),
    guard: loadXeenTownsfolkTexture('role_m_guard'),
    merchant: loadXeenTownsfolkTexture('role_m_merchant'),
  };
}

export function createFemaleNpcTextures(): Record<TownNpcRole, THREE.CanvasTexture> {
  return {
    guildmaster: loadXeenTownsfolkTexture('role_f_guildmaster'),
    innkeeper: loadXeenTownsfolkTexture('role_f_innkeeper'),
    priest: loadXeenTownsfolkTexture('role_f_priest'),
    sage: loadXeenTownsfolkTexture('role_f_sage'),
    guard: loadXeenTownsfolkTexture('role_f_guard'),
    merchant: loadXeenTownsfolkTexture('role_f_merchant'),
  };
}

/**
 * Might & Magic: World of Xeen MS-DOS pixel-art sprites for Castle Throne Room Sovereign Rulers
 * (male & female) and the Court Jester.
 */
export function createCourtNpcTextures(): {
  rulerMale: THREE.CanvasTexture;
  rulerFemale: THREE.CanvasTexture;
  jester: THREE.CanvasTexture;
} {
  return {
    rulerMale: loadXeenTownsfolkTexture('court_king'),
    rulerFemale: loadXeenTownsfolkTexture('court_queen'),
    jester: loadXeenTownsfolkTexture('court_jester'),
  };
}

const smtAnimalImageCache = new Map<string, HTMLImageElement>();

function loadSmtAnimalTexture(spriteName: string, w: number, h: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const tex = makeNearestTexture(canvas);

  const drawSprite = (img: HTMLImageElement) => {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    tex.needsUpdate = true;
  };

  if (typeof Image !== 'undefined') {
    const url = `/sprites/animals/${spriteName}.png`;
    const cached = smtAnimalImageCache.get(url);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      drawSprite(cached);
    } else {
      const img = cached ?? new Image();
      img.decoding = 'async';
      const prevOnLoad = img.onload;
      img.onload = (ev) => {
        if (typeof prevOnLoad === 'function') prevOnLoad.call(img, ev);
        drawSprite(img);
      };
      if (!cached) {
        smtAnimalImageCache.set(url, img);
        img.src = url;
      }
    }
  }

  return tex;
}

/**
 * SMT-style pixel-art sprites for roaming town cats (3 variants) and dogs (3 variants).
 */
export function createTownAnimalTextures(): {
  cats: THREE.CanvasTexture[];
  dogs: THREE.CanvasTexture[];
} {
  return {
    cats: [
      loadSmtAnimalTexture('cat_tabby', 64, 56),
      loadSmtAnimalTexture('cat_midnight', 64, 56),
      loadSmtAnimalTexture('cat_tuxedo', 64, 56),
    ],
    dogs: [
      loadSmtAnimalTexture('dog_hound', 72, 60),
      loadSmtAnimalTexture('dog_sheepdog', 72, 60),
      loadSmtAnimalTexture('dog_terrier', 72, 60),
    ],
  };
}

export function createQuestBadgeTextures(): {
  available: THREE.CanvasTexture;
  turnIn: THREE.CanvasTexture;
  active: THREE.CanvasTexture;
} {
  const makeBadge = (glyph: string, bg: string, border: string, fg: string) => {
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 48;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // HoMM heraldic diamond shield badge
    ctx.fillStyle = border;
    ctx.beginPath();
    ctx.moveTo(24, 3);
    ctx.lineTo(45, 24);
    ctx.lineTo(24, 45);
    ctx.lineTo(3, 24);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(24, 7);
    ctx.lineTo(41, 24);
    ctx.lineTo(24, 41);
    ctx.lineTo(7, 24);
    ctx.closePath();
    ctx.fill();

    ctx.font = 'bold 26px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#120d08';
    ctx.fillText(glyph, 25, 26);
    ctx.fillStyle = fg;
    ctx.fillText(glyph, 24, 25);

    applyDosSpriteDither(ctx, 48, 48, { rimDarkness: 0.45 });
    return makeNearestTexture(canvas);
  };

  return {
    available: makeBadge('!', '#9e2620', '#d9b14c', '#fff3c4'),
    turnIn: makeBadge('?', '#276e40', '#d9b14c', '#fff3c4'),
    active: makeBadge('*', '#2c5378', '#b89648', '#e6f0fa'),
  };
}

export function createQuestRelicTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Radiant golden medieval chalice / reliquary
  drawShadedVolume(ctx, 24, 24, 20, 20, '#9c7426');
  drawShadedVolume(ctx, 24, 39, 10, 3.5, '#d9b14a');
  ctx.fillStyle = '#c49736';
  ctx.fillRect(21, 26, 6, 13);
  drawShadedVolume(ctx, 24, 19, 12, 10, '#e8c45c');
  drawShadedVolume(ctx, 24, 18, 4.5, 4.5, '#b82424');
  ctx.fillStyle = '#fff5c4';
  ctx.fillRect(22, 15, 2, 2);

  applyDosSpriteDither(ctx, 48, 48, { rimDarkness: 0.45 });
  return makeNearestTexture(canvas);
}

export function createTorchFlameTextures(): THREE.CanvasTexture[] {
  const frames: THREE.CanvasTexture[] = [];
  for (let f = 0; f < 3; f++) {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 48;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const sway = (f - 1) * 2.5;
    // Outer crimson-orange flame tongue
    ctx.fillStyle = '#c94318';
    ctx.beginPath();
    ctx.moveTo(16, 44);
    ctx.quadraticCurveTo(5, 32, 16 + sway, 6 + (f === 1 ? -3 : 1));
    ctx.quadraticCurveTo(27, 32, 16, 44);
    ctx.fill();

    // Inner amber tongue
    ctx.fillStyle = '#f09c2b';
    ctx.beginPath();
    ctx.moveTo(16, 42);
    ctx.quadraticCurveTo(9, 32, 16 + sway * 0.6, 14);
    ctx.quadraticCurveTo(23, 32, 16, 42);
    ctx.fill();

    // Bright core
    ctx.fillStyle = '#fff1a8';
    ctx.beginPath();
    ctx.ellipse(16, 33, 4, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    applyDosSpriteDither(ctx, 32, 48, { rimDarkness: 0.72 });
    frames.push(makeNearestTexture(canvas));
  }
  return frames;
}

export function createProjectileTextures(): Record<ProjectileKind, THREE.CanvasTexture> {
  const makeOrb = (outer: string, mid: string, core: string) => {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    drawShadedVolume(ctx, 16, 16, 13, 13, outer);
    drawShadedVolume(ctx, 16, 16, 9, 9, mid);
    drawShadedVolume(ctx, 15, 15, 4.5, 4.5, core);
    applyDosSpriteDither(ctx, 32, 32, { rimDarkness: 0.55 });
    return makeNearestTexture(canvas);
  };

  return {
    arrow: makeOrb('#5c3c22', '#b8c4ce', '#f2eedc'),
    heavyBolt: makeOrb('#3c444d', '#9aa6b2', '#eef4fa'),
    magicDart: makeOrb('#285478', '#5fa6db', '#e6f5ff'),
    fireball: makeOrb('#a82612', '#e86820', '#fff099'),
    frostShard: makeOrb('#2a638c', '#69b8e8', '#e6faff'),
    ironShot: makeOrb('#3a4048', '#8c96a2', '#e6edf2'),
    acidGlob: makeOrb('#346e18', '#7cd636', '#e2ff99'),
    smiteOrb: makeOrb('#8c6b1c', '#e8c448', '#fff8d1'),
    painBolt: makeOrb('#631c28', '#b83844', '#ffd2c4'),
    gazeBolt: makeOrb('#7d6118', '#d9b53b', '#fff5b8'),
    venomBolt: makeOrb('#245920', '#58b842', '#d2ff99'),
    lightningBolt: makeOrb('#386996', '#84d2ff', '#ffffff'),
    spiritBlade: makeOrb('#56738c', '#b4d6f0', '#f4fbff'),
    iceblast: makeOrb('#245c82', '#70c8f0', '#ebfbff'),
    mindburst: makeOrb('#6e262e', '#cc4954', '#ffd9cc'),
    thrownRock: makeOrb('#3a3e42', '#868d94', '#c9cfd4'),
    thrownJavelin: makeOrb('#5c636b', '#b8c3ce', '#eef4fa'),
    thrownBomb: makeOrb('#7a2414', '#e8682c', '#ffd478'),
  };
}

export function createLootTextures(): Record<ItemCategory, THREE.CanvasTexture> {
  const makeLoot = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 48;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    draw(ctx);
    applyDosSpriteDither(ctx, 48, 48, { rimDarkness: 0.48 });
    return makeNearestTexture(canvas);
  };

  return {
    weapon: makeLoot((ctx) => {
      // Stark forged-iron broadsword silhouette
      ctx.strokeStyle = '#12151a';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(11, 37);
      ctx.lineTo(37, 11);
      ctx.stroke();
      ctx.strokeStyle = '#8b96a3';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(15, 33);
      ctx.lineTo(37, 11);
      ctx.stroke();
      ctx.strokeStyle = '#c2ccd6';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(18, 30);
      ctx.lineTo(36, 12);
      ctx.stroke();
      // Iron crossguard & pommel
      ctx.strokeStyle = '#4e5661';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(13, 25);
      ctx.lineTo(23, 35);
      ctx.stroke();
      ctx.fillStyle = '#5c5346';
      ctx.fillRect(9, 35, 5, 5);
    }),
    armour: makeLoot((ctx) => {
      // Minimal dark-iron breastplate cuirass
      ctx.fillStyle = '#12151a';
      ctx.fillRect(10, 10, 28, 28);
      ctx.fillStyle = '#525b66';
      ctx.fillRect(13, 12, 22, 24);
      ctx.fillStyle = '#7b8694';
      ctx.fillRect(15, 14, 8, 19);
      ctx.fillStyle = '#363d47';
      ctx.fillRect(25, 14, 8, 19);
      // Shoulder pauldrons & central iron ridge
      ctx.fillStyle = '#687382';
      ctx.fillRect(8, 13, 5, 10);
      ctx.fillRect(35, 13, 5, 10);
      ctx.fillStyle = '#9aa6b5';
      ctx.fillRect(23, 12, 2, 23);
    }),
    potion: makeLoot((ctx) => {
      // Serious dark-glass apothecary phial with muted blood-crimson draught
      ctx.fillStyle = '#12151a';
      ctx.fillRect(19, 8, 10, 11);
      ctx.beginPath();
      ctx.arc(24, 29, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6c7682';
      ctx.fillRect(21, 10, 6, 9);
      ctx.fillStyle = '#474f59';
      ctx.fillRect(20, 6, 8, 4);
      ctx.fillStyle = '#343b45';
      ctx.beginPath();
      ctx.arc(24, 29, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7f2424';
      ctx.beginPath();
      ctx.arc(24, 31, 8, 0, Math.PI);
      ctx.fill();
      ctx.fillRect(16, 26, 16, 6);
      ctx.fillStyle = '#b4c0cc';
      ctx.fillRect(18, 23, 2, 5);
    }),
    scroll: makeLoot((ctx) => {
      // Aged bone-parchment scroll bound with iron wax seal
      ctx.fillStyle = '#14161a';
      ctx.fillRect(11, 12, 26, 24);
      ctx.fillStyle = '#9e9784';
      ctx.fillRect(13, 14, 22, 20);
      ctx.fillStyle = '#756f60';
      ctx.fillRect(11, 11, 26, 4);
      ctx.fillRect(11, 33, 26, 4);
      ctx.fillStyle = '#3d3a34';
      ctx.fillRect(16, 19, 16, 2);
      ctx.fillRect(16, 24, 12, 2);
      ctx.fillStyle = '#7a2622';
      ctx.fillRect(21, 26, 6, 6);
    }),
    tome: makeLoot((ctx) => {
      // Heavy iron-clasped grimoire
      ctx.fillStyle = '#101216';
      ctx.fillRect(11, 8, 26, 32);
      ctx.fillStyle = '#3d3436';
      ctx.fillRect(13, 10, 22, 28);
      ctx.fillStyle = '#a39c8c';
      ctx.fillRect(33, 12, 3, 24);
      ctx.fillStyle = '#6d7582';
      ctx.fillRect(13, 10, 22, 2);
      ctx.fillRect(13, 36, 22, 2);
      ctx.fillRect(22, 16, 4, 14);
      ctx.fillRect(18, 21, 12, 4);
    }),
    wand: makeLoot((ctx) => {
      // Carved charred-ash & slate focus rod
      ctx.strokeStyle = '#12151a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(10, 38);
      ctx.lineTo(36, 12);
      ctx.stroke();
      ctx.strokeStyle = '#5c554c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(11, 37);
      ctx.lineTo(34, 14);
      ctx.stroke();
      ctx.fillStyle = '#8fa4b8';
      ctx.fillRect(33, 9, 6, 6);
      ctx.fillStyle = '#d4e2ee';
      ctx.fillRect(35, 11, 2, 2);
    }),
    ring: makeLoot((ctx) => {
      // Minimalist forged signet band
      ctx.strokeStyle = '#12151a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(24, 26, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#8e846a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(24, 26, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#7a2626';
      ctx.fillRect(21, 13, 6, 6);
      ctx.fillStyle = '#b45353';
      ctx.fillRect(22, 14, 2, 2);
    }),
    amulet: makeLoot((ctx) => {
      // Tarnished iron chain & relic pendant
      ctx.strokeStyle = '#737c88';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(24, 16, 9, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.fillStyle = '#12151a';
      ctx.fillRect(17, 22, 14, 17);
      ctx.fillStyle = '#636c78';
      ctx.fillRect(19, 24, 10, 13);
      ctx.fillStyle = '#4e6f84';
      ctx.fillRect(21, 27, 6, 7);
    }),
    talisman: makeLoot((ctx) => {
      // Carved bone & iron effigy idol
      ctx.fillStyle = '#12151a';
      ctx.fillRect(15, 10, 18, 28);
      ctx.fillStyle = '#8e8a7e';
      ctx.fillRect(17, 12, 14, 24);
      ctx.fillStyle = '#23272e';
      ctx.fillRect(20, 17, 3, 4);
      ctx.fillRect(25, 17, 3, 4);
      ctx.fillRect(19, 27, 10, 3);
    }),
    evocable: makeLoot((ctx) => {
      // Engraved slate relic cube / astrolabe
      ctx.fillStyle = '#12151a';
      ctx.fillRect(12, 12, 24, 24);
      ctx.fillStyle = '#5e6773';
      ctx.fillRect(14, 14, 20, 20);
      ctx.strokeStyle = '#9aa6b4';
      ctx.lineWidth = 2;
      ctx.strokeRect(18, 18, 12, 12);
      ctx.fillStyle = '#5c7c94';
      ctx.fillRect(22, 22, 4, 4);
    }),
    ammo: makeLoot((ctx) => {
      // Bundle of 3 iron-tipped quarrels / arrows
      for (const ox of [-7, 0, 7]) {
        ctx.strokeStyle = '#12151a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(24 + ox, 38);
        ctx.lineTo(24 + ox, 11);
        ctx.stroke();
        ctx.strokeStyle = '#7c7466';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(24 + ox, 37);
        ctx.lineTo(24 + ox, 13);
        ctx.stroke();
        ctx.fillStyle = '#a4b0be';
        ctx.fillRect(22 + ox, 9, 4, 5);
      }
      ctx.fillStyle = '#4e5560';
      ctx.fillRect(14, 25, 20, 4);
    }),
    throwable: makeLoot((ctx) => {
      // Faceted iron-shale sling stones
      ctx.fillStyle = '#12151a';
      ctx.fillRect(11, 20, 14, 14);
      ctx.fillRect(23, 18, 14, 14);
      ctx.fillRect(17, 12, 13, 12);
      ctx.fillStyle = '#626a75';
      ctx.fillRect(13, 22, 10, 10);
      ctx.fillStyle = '#7d8694';
      ctx.fillRect(25, 20, 10, 10);
      ctx.fillStyle = '#525a64';
      ctx.fillRect(19, 14, 9, 8);
    }),
    relic: makeLoot((ctx) => {
      // Faceted dark-obsidian & tarnished-silver rune stone
      ctx.fillStyle = '#101216';
      ctx.beginPath();
      ctx.moveTo(24, 6);
      ctx.lineTo(38, 24);
      ctx.lineTo(24, 42);
      ctx.lineTo(10, 24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4f5766';
      ctx.beginPath();
      ctx.moveTo(24, 10);
      ctx.lineTo(34, 24);
      ctx.lineTo(24, 38);
      ctx.lineTo(14, 24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b4c0ce';
      ctx.fillRect(22, 16, 4, 16);
      ctx.fillRect(18, 22, 12, 4);
    }),
  };
}

export function createDownstairsTextures(): THREE.CanvasTexture[] {
  const frames: THREE.CanvasTexture[] = [];
  for (let f = 0; f < 2; f++) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Medieval stone spiral stair archway descending into darkness
    drawShadedVolume(ctx, 32, 34, 26, 28, '#5d6369');
    ctx.fillStyle = '#121010';
    ctx.beginPath();
    ctx.ellipse(32, 36, 19, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone steps descending
    for (let s = 0; s < 5; s++) {
      const y = 26 + s * 6;
      const w = 32 - s * 4;
      ctx.fillStyle = shadeHex('#8a8376', 1 - s * 0.14);
      ctx.fillRect(32 - w * 0.5, y, w, 4);
    }

    // Subtle brass lantern glow at arch keystone
    drawShadedVolume(ctx, 32, 12, f === 0 ? 5 : 6, f === 0 ? 5 : 6, '#e8be56');

    applyDosSpriteDither(ctx, 64, 64, { rimDarkness: 0.45 });
    frames.push(makeNearestTexture(canvas));
  }
  return frames;
}


/**
 * First-person weapon & off-hand shield overlay (delegated to firstPersonView.ts).
 */
export function renderFirstPersonSword(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  swingKind: SwingKind,
  weaponClass: WeaponClass,
  element: WeaponElement,
  time: number,
  hitFlash: number,
  weaponModel?: WeaponModel,
): void {
  renderFirstPersonViewmodel(ctx, player, swingKind, weaponClass, element, time, hitFlash, weaponModel);
}

const godShrineTextureCache = new Map<string, THREE.CanvasTexture>();

/**
 * Generates a unique, unmistakable 96x128 pixel-art shrine idol/altar billboard
 * reflecting the domain and iconography of EVERY deity in the pantheon.
 * Used both on Dungeon Temple altars and atop City Temple sanctuary altars!
 */
export function getGodShrineTexture(godId: Exclude<GodId, 'none'>): THREE.CanvasTexture {
  const existing = godShrineTextureCache.get(godId);
  if (existing) return existing;

  const w = 96;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const cx = 48;
  // Shared carved stone shrine plinth base
  const plinthColor =
    godId === 'makhleb' || godId === 'trog' || godId === 'lugonu' || godId === 'dithmenos'
      ? '#302833'
      : godId === 'elyvilon' || godId === 'shiningOne' || godId === 'zin'
        ? '#d8d5cc'
        : godId === 'gozag' || godId === 'wuJian'
          ? '#a88c48'
          : godId === 'fedhas' || godId === 'jiyva'
            ? '#3d523a'
            : '#6f6b64';

  const drawPlinth = (trimHex: string) => {
    ctx.fillStyle = shadeHex(plinthColor, 0.7);
    ctx.fillRect(16, 112, 64, 14);
    ctx.fillStyle = plinthColor;
    ctx.fillRect(22, 92, 52, 22);
    ctx.fillStyle = trimHex;
    ctx.fillRect(18, 88, 60, 6);
    ctx.fillRect(20, 110, 56, 3);
  };

  switch (godId) {
    case 'okawaru': {
      // Iron anvil + crossed steel greatswords + crimson war banner
      drawPlinth('#c8a248');
      ctx.fillStyle = '#8f1d1d';
      ctx.fillRect(36, 94, 24, 26);
      // Crossed swords
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(22, 82); ctx.lineTo(74, 22);
      ctx.moveTo(74, 82); ctx.lineTo(22, 22);
      ctx.stroke();
      // Iron war-helm centerpiece
      drawShadedVolume(ctx, cx, 50, 18, 20, '#64748b');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 10, 46, 20, 5);
      ctx.fillRect(cx - 2, 46, 4, 14);
      // Crimson plume
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(cx, 25, 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'trog': {
      // Burning horned blood-kiln brazier & jagged crimson greataxe
      drawPlinth('#b91c1c');
      // Blazing crimson flame halo
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(cx, 10); ctx.lineTo(74, 52); ctx.lineTo(66, 86); ctx.lineTo(30, 86); ctx.lineTo(22, 52);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(cx, 22); ctx.lineTo(64, 56); ctx.lineTo(58, 84); ctx.lineTo(38, 84); ctx.lineTo(32, 56);
      ctx.closePath();
      ctx.fill();
      // Massive double-headed iron axe planted in flame
      ctx.fillStyle = '#3f2218';
      ctx.fillRect(cx - 4, 24, 8, 66);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(cx - 4, 34); ctx.quadraticCurveTo(16, 42, 18, 66); ctx.lineTo(cx - 4, 58); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 4, 34); ctx.quadraticCurveTo(80, 42, 78, 66); ctx.lineTo(cx + 4, 58); ctx.fill();
      // Skull boss
      drawShadedVolume(ctx, cx, 48, 10, 11, '#f5e8cc');
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(cx - 5, 46, 3, 3);
      ctx.fillRect(cx + 2, 46, 3, 3);
      break;
    }
    case 'wuJian': {
      // Golden martial dragon-pillar with twin jade silk ribbons
      drawPlinth('#eab308');
      drawShadedVolume(ctx, cx, 54, 12, 34, '#d97706');
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(24, 78); ctx.bezierCurveTo(14, 56, 82, 52, 72, 24);
      ctx.stroke();
      // Sun-disc crest & twin crossed jian blades
      drawShadedVolume(ctx, cx, 26, 16, 16, '#facc15');
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(cx - 2, 14, 4, 24);
      ctx.fillRect(cx - 12, 24, 24, 4);
      break;
    }
    case 'vehumet': {
      // Floating sapphire & violet astral starburst above brass astrolabe
      drawPlinth('#60a5fa');
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(cx, 50, 28, 12, 0.45, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, 50, 28, 12, -0.45, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, 50);
        ctx.lineTo(cx + Math.cos(a - 0.18) * 10, 50 + Math.sin(a - 0.18) * 10);
        ctx.lineTo(cx + Math.cos(a) * 32, 50 + Math.sin(a) * 32);
        ctx.lineTo(cx + Math.cos(a + 0.18) * 10, 50 + Math.sin(a + 0.18) * 10);
        ctx.closePath();
        ctx.fill();
      }
      drawShadedVolume(ctx, cx, 50, 12, 12, '#e0f2fe');
      break;
    }
    case 'sifMuna': {
      // Levitating open indigo grimoire radiating arcane runes
      drawPlinth('#818cf8');
      ctx.fillStyle = 'rgba(99, 102, 241, 0.35)';
      ctx.beginPath(); ctx.arc(cx, 48, 30, 0, Math.PI * 2); ctx.fill();
      // Open book wings
      ctx.fillStyle = '#312e81';
      ctx.beginPath();
      ctx.moveTo(cx, 66); ctx.lineTo(16, 56); ctx.lineTo(20, 30); ctx.lineTo(cx, 38); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, 66); ctx.lineTo(80, 56); ctx.lineTo(76, 30); ctx.lineTo(cx, 38); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f5eed6';
      ctx.beginPath();
      ctx.moveTo(cx, 62); ctx.lineTo(21, 54); ctx.lineTo(24, 34); ctx.lineTo(cx, 40); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, 62); ctx.lineTo(75, 54); ctx.lineTo(72, 34); ctx.lineTo(cx, 40); ctx.closePath(); ctx.fill();
      // Floating sapphire glyph above pages
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(cx - 4, 16, 8, 16);
      ctx.fillRect(cx - 10, 22, 20, 4);
      break;
    }
    case 'makhleb': {
      // Horned crimson demon-idol cradling molten hellfire bowl
      drawPlinth('#dc2626');
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.moveTo(22, 88); ctx.lineTo(30, 44); ctx.lineTo(66, 44); ctx.lineTo(74, 88); ctx.closePath(); ctx.fill();
      // Curved obsidian devil horns
      ctx.fillStyle = '#1f161b';
      ctx.beginPath(); ctx.moveTo(32, 46); ctx.quadraticCurveTo(10, 30, 22, 10); ctx.lineTo(38, 34); ctx.fill();
      ctx.beginPath(); ctx.moveTo(64, 46); ctx.quadraticCurveTo(86, 30, 74, 10); ctx.lineTo(58, 34); ctx.fill();
      // Molten fire core & 3 glowing eyes
      drawShadedVolume(ctx, cx, 50, 16, 16, '#991b1b');
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 8, 46, 5, 4);
      ctx.fillRect(cx + 3, 46, 5, 4);
      ctx.fillRect(cx - 2, 38, 4, 5);
      drawShadedVolume(ctx, cx, 72, 14, 10, '#f97316');
      break;
    }
    case 'kikubaaqudgha': {
      // Crowned bone ossuary skull spire with sickly green necromantic wisps
      drawPlinth('#84cc16');
      ctx.fillStyle = 'rgba(132, 204, 22, 0.25)';
      ctx.beginPath(); ctx.arc(cx, 50, 28, 0, Math.PI * 2); ctx.fill();
      // Ribbed bone column
      drawShadedVolume(ctx, cx, 72, 13, 18, '#d6cfc2');
      // Large pale skull
      drawShadedVolume(ctx, cx, 46, 20, 20, '#ebe5d8');
      ctx.fillStyle = '#18181b';
      ctx.fillRect(cx - 11, 42, 7, 7);
      ctx.fillRect(cx + 4, 42, 7, 7);
      ctx.fillRect(cx - 2, 52, 4, 6);
      // Glowing necrotic eyes + jagged iron crown
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(cx - 9, 44, 3, 3);
      ctx.fillRect(cx + 6, 44, 3, 3);
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(28, 30); ctx.lineTo(32, 16); ctx.lineTo(40, 26); ctx.lineTo(48, 12);
      ctx.lineTo(56, 26); ctx.lineTo(64, 16); ctx.lineTo(68, 30); ctx.closePath(); ctx.fill();
      break;
    }
    case 'hepliaklqana': {
      // Spectral cyan-white hooded ancestor statue holding glowing lantern
      drawPlinth('#38bdf8');
      ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.beginPath(); ctx.ellipse(cx, 54, 26, 36, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.moveTo(cx, 16); ctx.lineTo(70, 44); ctx.lineTo(64, 88); ctx.lineTo(32, 88); ctx.lineTo(26, 44); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0284c7';
      ctx.beginPath(); ctx.arc(cx, 36, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 5, 34, 3, 3);
      ctx.fillRect(cx + 2, 34, 3, 3);
      // Glowing ancestor memory core
      drawShadedVolume(ctx, cx, 62, 10, 12, '#fef08a');
      break;
    }
    case 'dithmenos': {
      // Obsidian shadowed eclipse crescent with violet dusk halo
      drawPlinth('#a855f7');
      ctx.fillStyle = 'rgba(168, 85, 247, 0.32)';
      ctx.beginPath(); ctx.arc(cx, 48, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e1b2e';
      ctx.beginPath(); ctx.arc(cx, 48, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, 48, 22, 0, Math.PI * 2); ctx.stroke();
      // Silver-violet crescent inside eclipse
      ctx.fillStyle = '#e9d5ff';
      ctx.beginPath(); ctx.arc(cx - 4, 48, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e1b2e';
      ctx.beginPath(); ctx.arc(cx + 2, 46, 11, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'qazlal': {
      // Swirling tempest obelisk wreathed in teal stormclouds & golden lightning
      drawPlinth('#2dd4bf');
      ctx.fillStyle = '#0f766e';
      ctx.beginPath();
      ctx.moveTo(cx, 12); ctx.lineTo(64, 88); ctx.lineTo(32, 88); ctx.closePath(); ctx.fill();
      // Crackling lightning bolts spiraling around obelisk
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(22, 76); ctx.lineTo(42, 60); ctx.lineTo(30, 44); ctx.lineTo(66, 26);
      ctx.moveTo(74, 72); ctx.lineTo(54, 52); ctx.lineTo(62, 36); ctx.lineTo(34, 20);
      ctx.stroke();
      drawShadedVolume(ctx, cx, 32, 8, 8, '#ffffff');
      break;
    }
    case 'elyvilon': {
      // Radiant white-gold healing chalice & emerald olive bough
      drawPlinth('#facc15');
      // Chalice stem & bowl
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(cx - 5, 58, 10, 30);
      ctx.fillRect(cx - 16, 82, 32, 7);
      ctx.beginPath();
      ctx.arc(cx, 44, 20, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.ellipse(cx, 44, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
      // Rising radiant dove/halo & healing light
      drawShadedVolume(ctx, cx, 24, 12, 12, '#fffbeb');
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, 44, 26, 0.3, Math.PI - 0.3); ctx.stroke();
      break;
    }
    case 'gozag': {
      // Towering golden coin-idol & overflowing treasure bowl
      drawPlinth('#f59e0b');
      // Stacked gold coin pillar
      for (let gy = 80; gy >= 56; gy -= 7) {
        drawShadedVolume(ctx, cx, gy, 22, 5, '#eab308');
      }
      // Giant gleaming stamped sovereign medallion
      drawShadedVolume(ctx, cx, 36, 22, 22, '#facc15');
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, 36, 17, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(cx - 3, 24, 6, 24);
      ctx.fillRect(cx - 10, 31, 20, 4);
      ctx.fillRect(cx - 10, 39, 20, 4);
      break;
    }
    case 'shiningOne': {
      // Blazing golden solar halo & upright radiant greatsword
      drawPlinth('#fde047');
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.beginPath(); ctx.arc(cx, 42, 32, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, 42, 22, 0, Math.PI * 2); ctx.stroke();
      // Upright paladin sword
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 4, 12, 8, 64);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(cx - 18, 64, 36, 6);
      ctx.fillRect(cx - 4, 70, 8, 16);
      break;
    }
    case 'zin': {
      // Silver Scales of Law on marble pillar
      drawPlinth('#e2e8f0');
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(cx - 4, 20, 8, 68);
      ctx.fillRect(20, 28, 56, 6);
      // Hanging silver scale pans
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      for (const sx of [24, 72]) {
        ctx.beginPath();
        ctx.moveTo(sx, 34); ctx.lineTo(sx - 10, 56);
        ctx.moveTo(sx, 34); ctx.lineTo(sx + 10, 56);
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.arc(sx, 56, 11, 0, Math.PI); ctx.fill();
      }
      drawShadedVolume(ctx, cx, 18, 8, 8, '#ffffff');
      break;
    }
    case 'ru': {
      // Pale ascetic stone monolith with weeping eye & severed open palm
      drawPlinth('#9ca3af');
      drawShadedVolume(ctx, cx, 52, 20, 36, '#6b7280');
      ctx.fillStyle = '#e5e7eb';
      ctx.beginPath(); ctx.ellipse(cx, 38, 14, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1f2937';
      ctx.beginPath(); ctx.arc(cx, 38, 5, 0, Math.PI * 2); ctx.fill();
      // Tear drop & ascetic palm
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(cx - 1, 48, 3, 10);
      ctx.fillStyle = '#d1d5db';
      ctx.fillRect(cx - 8, 62, 16, 14);
      break;
    }
    case 'ashenzari': {
      // All-seeing glowing sapphire crystal eye wrapped in heavy iron chains
      drawPlinth('#3b82f6');
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(16, 22); ctx.lineTo(80, 82);
      ctx.moveTo(80, 22); ctx.lineTo(16, 82);
      ctx.stroke();
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath(); ctx.ellipse(cx, 50, 24, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#93c5fd';
      ctx.beginPath(); ctx.ellipse(cx, 50, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(cx, 50, 6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'xom': {
      // Crooked multicolored grinning jester-totem & dice
      drawPlinth('#f472b6');
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.moveTo(cx, 16); ctx.lineTo(74, 34); ctx.lineTo(54, 48); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.moveTo(cx, 16); ctx.lineTo(22, 34); ctx.lineTo(42, 48); ctx.closePath(); ctx.fill();
      drawShadedVolume(ctx, cx, 56, 18, 20, '#fde047');
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(cx - 9, 48, 5, 5);
      ctx.fillRect(cx + 4, 48, 5, 5);
      // Huge manic zigzag grin
      ctx.strokeStyle = '#be123c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 12, 62); ctx.lineTo(cx - 5, 67); ctx.lineTo(cx, 61); ctx.lineTo(cx + 5, 67); ctx.lineTo(cx + 12, 62);
      ctx.stroke();
      break;
    }
    case 'jiyva': {
      // Bubbling luminous emerald gelatinous slime-font with floating eyes
      drawPlinth('#4ade80');
      drawShadedVolume(ctx, cx, 64, 26, 22, '#22c55e');
      drawShadedVolume(ctx, cx - 10, 44, 14, 14, '#4ade80');
      drawShadedVolume(ctx, cx + 12, 48, 12, 12, '#84cc16');
      drawShadedVolume(ctx, cx, 32, 10, 10, '#bbf7d0');
      ctx.fillStyle = '#14532d';
      ctx.fillRect(cx - 12, 54, 5, 5);
      ctx.fillRect(cx + 6, 56, 5, 5);
      ctx.fillRect(cx - 2, 40, 4, 4);
      break;
    }
    case 'cheibriados': {
      // Ornate brass & cyan hourglass pendulum shrine
      drawPlinth('#22d3ee');
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(24, 18, 48, 7);
      ctx.fillRect(24, 80, 48, 7);
      ctx.fillRect(28, 25, 4, 55);
      ctx.fillRect(64, 25, 4, 55);
      // Glass bulbs + glowing cyan sand
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.moveTo(32, 26); ctx.lineTo(64, 26); ctx.lineTo(cx, 52); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, 52); ctx.lineTo(64, 79); ctx.lineTo(32, 79); ctx.closePath(); ctx.fill();
      break;
    }
    case 'uskayaw': {
      // Crimson dancing-mask ceremonial drum & golden bells
      drawPlinth('#fb7185');
      drawShadedVolume(ctx, cx, 66, 22, 18, '#9f1239');
      ctx.fillStyle = '#facc15';
      ctx.fillRect(26, 54, 44, 5);
      ctx.fillRect(26, 74, 44, 5);
      // Crimson carnival mask above drum
      drawShadedVolume(ctx, cx, 34, 18, 16, '#f43f5e');
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 10, 30, 7, 4);
      ctx.fillRect(cx + 3, 30, 7, 4);
      break;
    }
    case 'fedhas': {
      // Overgrown emerald mushroom-tree & golden sunlit spore canopy
      drawPlinth('#84cc16');
      drawShadedVolume(ctx, cx, 66, 11, 22, '#e7e5e4');
      // Lush mushroom cap
      ctx.fillStyle = '#16a34a';
      ctx.beginPath(); ctx.ellipse(cx, 44, 30, 18, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(24, 42, 48, 6);
      // Glowing cap spots
      for (const [sx, sy] of [[34, 34], [48, 28], [62, 35], [42, 38]]) {
        drawShadedVolume(ctx, sx, sy, 4, 4, '#fef08a');
      }
      break;
    }
    case 'lugonu': {
      // Jagged violet-black Abyssal rift-gate tearing open reality
      drawPlinth('#c084fc');
      ctx.fillStyle = '#6d28d9';
      ctx.beginPath();
      ctx.moveTo(cx, 8); ctx.lineTo(72, 38); ctx.lineTo(64, 86); ctx.lineTo(32, 86); ctx.lineTo(24, 38); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#090512';
      ctx.beginPath();
      ctx.moveTo(cx, 18); ctx.lineTo(60, 42); ctx.lineTo(54, 82); ctx.lineTo(42, 82); ctx.lineTo(36, 42); ctx.closePath(); ctx.fill();
      // Jagged magenta rift lightning & abyssal eye
      ctx.strokeStyle = '#f0abfc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, 18); ctx.lineTo(42, 44); ctx.lineTo(54, 58); ctx.lineTo(cx, 82);
      ctx.stroke();
      drawShadedVolume(ctx, cx, 48, 6, 9, '#f0abfc');
      break;
    }
  }

  applyDosSpriteDither(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  godShrineTextureCache.set(godId, tex);
  return tex;
}

const summonedAllyTextureCache = new Map<string, THREE.CanvasTexture>();

/**
 * Generates bespoke, unmistakable pixel-art sprites for every god-ability and spell-summoned ally
 * (Khorgath's Berserk Bear, Gozag's Gilded Mercenary, Solvane's Ancestor Sentinel, Makhleb's Cinder Fiend,
 * Kikubaaqudgha's Skeletal Reaver & Ash Wraith, Iron Construct, Ash Hound, and Spectral Warden).
 */
export function getSummonedAllyTexture(
  kind: SummonAllyKind,
  pose: 'idle' | 'move' | 'windup' | 'hurt',
): THREE.CanvasTexture {
  const key = `${kind}:${pose}`;
  const cached = summonedAllyTextureCache.get(key);
  if (cached) return cached;

  const w = 96;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const cx = 48;
  const stride = pose === 'move' ? 4 : 0;
  const strike = pose === 'windup' ? -9 : 0;
  const hurt = pose === 'hurt';

  const drawGlowEye = (x: number, y: number, color: string) => {
    ctx.fillStyle = hurt ? '#ffffff' : color;
    ctx.fillRect(Math.round(x), Math.round(y), 3, 3);
  };

  switch (kind) {
    case 'berserkBear': {
      // Khorgath's massive hunched Crimson-Scarred War Bear with iron collar & bloody claws!
      // Muscular hind legs
      drawShadedLimb(ctx, cx - 18, 62, cx - 22 - stride, 88, 10, '#4a2b1c');
      drawShadedLimb(ctx, cx + 18, 62, cx + 22 + stride, 88, 10, '#4a2b1c');
      // Heavy barrel bear torso & hunched shoulder hump
      drawShadedVolume(ctx, cx, 50, 26, 22, hurt ? '#7f1d1d' : '#5c3420');
      drawShadedVolume(ctx, cx, 34, 22, 14, hurt ? '#991b1b' : '#4a2818');
      // Crimson war-paint / rage scars across chest & shoulders
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(cx - 14, 42, 4, 18);
      ctx.fillRect(cx - 6, 44, 4, 20);
      ctx.fillRect(cx + 8, 42, 4, 16);
      // Spiked iron berserker collar
      ctx.fillStyle = '#475569';
      ctx.fillRect(cx - 16, 33, 32, 5);
      ctx.fillStyle = '#cbd5e1';
      for (const sx of [-12, -4, 4, 12]) {
        ctx.fillRect(cx + sx - 1, 30, 3, 4);
      }
      // Broad ursine head, rounded bear ears & roaring snout
      drawShadedVolume(ctx, cx - 12, 16, 6, 6, '#3e2114');
      drawShadedVolume(ctx, cx + 12, 16, 6, 6, '#3e2114');
      drawShadedVolume(ctx, cx, 23, 15, 13, '#5c3420');
      drawShadedVolume(ctx, cx, 28, 9, 6, '#87573c');
      // Open roaring jaws & white fangs
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(cx - 7, 29, 14, 6);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx - 6, 29, 3, 3);
      ctx.fillRect(cx + 3, 29, 3, 3);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(cx - 3, 25, 6, 3);
      drawGlowEye(cx - 8, 20, '#ff3b30');
      drawGlowEye(cx + 5, 20, '#ff3b30');
      // Massive sweeping forepaws with bone-white & blood-tipped claws
      drawShadedLimb(ctx, cx - 22, 40, cx - 32, 62 + strike, 10, '#4a2818');
      drawShadedLimb(ctx, cx + 22, 40, cx + 32, 58 + strike, 10, '#4a2818');
      ctx.fillStyle = '#fef2f2';
      for (let ci = 0; ci < 3; ci++) {
        ctx.fillRect(cx - 36 + ci * 4, 64 + strike, 2, 7);
        ctx.fillRect(cx + 28 + ci * 4, 60 + strike, 2, 7);
      }
      break;
    }

    case 'ironGolem': {
      // Riveted Forge-Iron Construct with glowing amber furnace chest & sledgehammer fists
      drawShadedLimb(ctx, cx - 12, 62, cx - 14 - stride, 90, 9, '#475569');
      drawShadedLimb(ctx, cx + 12, 62, cx + 14 + stride, 90, 9, '#475569');
      // Broad armored iron torso & riveted pauldrons
      drawShadedTorso(ctx, cx, 26, 66, 20, 16, hurt ? '#94a3b8' : '#64748b');
      drawShadedVolume(ctx, cx - 22, 32, 9, 8, '#475569');
      drawShadedVolume(ctx, cx + 22, 32, 9, 8, '#475569');
      // Glowing furnace grate core
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx - 9, 36, 18, 16);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(cx - 7, 38, 14, 12);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 4, 41, 8, 6);
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - 9, 43, 18, 2);
      ctx.fillRect(cx - 1, 36, 2, 16);
      // Heavy iron arms & piston fists
      drawShadedLimb(ctx, cx - 22, 36, cx - 29, 64 + strike, 9, '#64748b');
      drawShadedLimb(ctx, cx + 22, 36, cx + 29, 60 + strike, 9, '#64748b');
      drawShadedVolume(ctx, cx - 29, 68 + strike, 8, 8, '#334155');
      drawShadedVolume(ctx, cx + 29, 64 + strike, 8, 8, '#334155');
      // Cylindrical riveted helm with glowing visor slit
      drawShadedVolume(ctx, cx, 18, 11, 10, '#64748b');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 8, 16, 16, 4);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(cx - 6, 17, 12, 2);
      break;
    }

    case 'lesserDemon': {
      // Makhleb's Horned Crimson Cinder Fiend with leathery bat wings & flame claws
      // Bat wings spread behind torso
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.moveTo(cx - 10, 34); ctx.lineTo(10, 14 + strike * 0.4); ctx.lineTo(14, 52); ctx.lineTo(cx - 12, 48); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 10, 34); ctx.lineTo(86, 14 + strike * 0.4); ctx.lineTo(82, 52); ctx.lineTo(cx + 12, 48); ctx.closePath(); ctx.fill();
      // Digitigrade hoofed legs
      drawShadedLimb(ctx, cx - 9, 60, cx - 12 - stride, 88, 6, '#991b1b');
      drawShadedLimb(ctx, cx + 9, 60, cx + 12 + stride, 88, 6, '#991b1b');
      // Muscular crimson demon torso with molten chest veins
      drawShadedTorso(ctx, cx, 28, 62, 13, 10, hurt ? '#fca5a5' : '#b91c1c');
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(cx - 2, 34, 4, 18);
      ctx.fillRect(cx - 7, 40, 14, 3);
      // Curved obsidian ram-horns & fanged demon visage
      drawShadedLimb(ctx, cx - 6, 16, cx - 16, 7, 4, '#1c1917');
      drawShadedLimb(ctx, cx + 6, 16, cx + 16, 7, 4, '#1c1917');
      drawShadedVolume(ctx, cx, 20, 9, 9, '#dc2626');
      drawGlowEye(cx - 5, 18, '#fef08a');
      drawGlowEye(cx + 2, 18, '#fef08a');
      // Flaming clawed arms
      drawShadedLimb(ctx, cx - 13, 34, cx - 24, 54 + strike, 5, '#b91c1c');
      drawShadedLimb(ctx, cx + 13, 34, cx + 24, 52 + strike, 5, '#b91c1c');
      drawShadedVolume(ctx, cx - 25, 56 + strike, 5, 6, '#f97316');
      drawShadedVolume(ctx, cx + 25, 54 + strike, 5, 6, '#f97316');
      break;
    }

    case 'skeletalReaver': {
      // Kikubaaqudgha's Bone Reaver clutching a glowing emerald necrotic war-scythe
      // Bony legs & tattered shroud
      drawShadedLimb(ctx, cx - 8, 58, cx - 10 - stride, 88, 4.5, '#d6d3d1');
      drawShadedLimb(ctx, cx + 8, 58, cx + 10 + stride, 88, 4.5, '#d6d3d1');
      drawShadedTorso(ctx, cx, 32, 64, 12, 14, '#1c2419');
      // Exposed white ribcage
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(cx - 2, 32, 4, 24);
      for (let ry = 35; ry <= 49; ry += 5) {
        ctx.fillRect(cx - 9, ry, 18, 2.5);
      }
      // Skull with emerald soul-fire sockets
      drawShadedVolume(ctx, cx, 20, 9, 10, '#e7e5e4');
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(cx - 6, 17, 4, 4);
      ctx.fillRect(cx + 2, 17, 4, 4);
      drawGlowEye(cx - 5, 18, '#a3e635');
      drawGlowEye(cx + 3, 18, '#a3e635');
      ctx.fillStyle = '#292524';
      ctx.fillRect(cx - 5, 25, 10, 3);
      // Bony arms & massive necrotic scythe
      drawShadedLimb(ctx, cx - 11, 34, cx - 18, 52, 4, '#d6d3d1');
      drawShadedLimb(ctx, cx + 11, 34, cx + 18, 50 + strike, 4, '#d6d3d1');
      drawShadedLimb(ctx, cx + 18, 12 + strike, cx + 16, 86, 3, '#57534e');
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.moveTo(cx + 18, 12 + strike);
      ctx.lineTo(cx - 10, 18 + strike);
      ctx.lineTo(cx + 4, 26 + strike);
      ctx.lineTo(cx + 18, 20 + strike);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'ashWraith': {
      // Hovering Hooded Soul-Reaper trailing spectral green-ash wisps
      // Floating wispy shroud tail
      ctx.fillStyle = '#1f2920';
      ctx.beginPath();
      ctx.moveTo(cx - 18, 42);
      ctx.lineTo(cx + 18, 42);
      ctx.lineTo(cx + 24, 84);
      ctx.lineTo(cx + 10, 72);
      ctx.lineTo(cx, 88);
      ctx.lineTo(cx - 10, 74);
      ctx.lineTo(cx - 24, 84);
      ctx.closePath();
      ctx.fill();
      // Inner necrotic mist core
      drawShadedTorso(ctx, cx, 26, 68, 14, 10, '#365314');
      // Deep hooded cowl & glowing wraith eyes
      drawShadedVolume(ctx, cx, 22, 13, 14, '#142016');
      ctx.fillStyle = '#050805';
      ctx.fillRect(cx - 7, 17, 14, 11);
      drawGlowEye(cx - 5, 20, '#84cc16');
      drawGlowEye(cx + 2, 20, '#84cc16');
      // Spectral reaching talons
      drawShadedLimb(ctx, cx - 14, 38, cx - 28, 48 + strike, 5, '#4d7c0f');
      drawShadedLimb(ctx, cx + 14, 38, cx + 28, 46 + strike, 5, '#4d7c0f');
      ctx.fillStyle = '#bef264';
      ctx.fillRect(cx - 32, 46 + strike, 6, 4);
      ctx.fillRect(cx + 26, 44 + strike, 6, 4);
      break;
    }

    case 'ancestorKnight': {
      // Solvane's luminous cyan-silver Spectral Paladin with plumed helm, heater shield & radiant spear!
      // Spectral billowing cloak
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.moveTo(cx - 16, 30); ctx.lineTo(cx + 16, 30); ctx.lineTo(cx + 22, 86); ctx.lineTo(cx - 22, 86); ctx.closePath(); ctx.fill();
      // Armored spectral greaves
      drawShadedLimb(ctx, cx - 8, 58, cx - 10 - stride, 88, 6.5, '#7dd3fc');
      drawShadedLimb(ctx, cx + 8, 58, cx + 10 + stride, 88, 6.5, '#7dd3fc');
      // Silver-cyan plate cuirass
      drawShadedTorso(ctx, cx, 28, 60, 14, 12, '#bae6fd');
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(cx - 3, 32, 6, 22);
      ctx.fillRect(cx - 10, 38, 20, 4);
      // Plumed knight helm
      drawShadedVolume(ctx, cx, 18, 9, 10, '#e0f2fe');
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - 3, 5, 6, 9);
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(cx - 6, 17, 12, 3);
      drawGlowEye(cx - 4, 17, '#ffffff');
      drawGlowEye(cx + 2, 17, '#ffffff');
      // Left-hand radiant kite shield
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - 26, 36, 15, 22);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(cx - 23, 39, 9, 16);
      // Right-hand glowing ancestral spear
      drawShadedLimb(ctx, cx + 14, 34, cx + 22, 48 + strike, 5, '#7dd3fc');
      drawShadedLimb(ctx, cx + 22, 10 + strike, cx + 22, 84, 3, '#e0f2fe');
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx + 22, 4 + strike); ctx.lineTo(cx + 17, 15 + strike); ctx.lineTo(cx + 27, 15 + strike); ctx.closePath(); ctx.fill();
      break;
    }

    case 'gildedMerc': {
      // Gozag's Gleaming Gold-Plated Sellsword Champion with crimson cape & gilded halberd!
      // Crimson mercenary cape
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(cx - 18, 30, 36, 52);
      // Golden greaves
      drawShadedLimb(ctx, cx - 8, 58, cx - 10 - stride, 88, 6.5, '#b45309');
      drawShadedLimb(ctx, cx + 8, 58, cx + 10 + stride, 88, 6.5, '#b45309');
      // Burnished gold cuirass & pauldrons
      drawShadedTorso(ctx, cx, 28, 60, 15, 12, '#eab308');
      drawShadedVolume(ctx, cx - 16, 32, 7, 6, '#facc15');
      drawShadedVolume(ctx, cx + 16, 32, 7, 6, '#facc15');
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 10, 38, 20, 4);
      // Crowned golden sallet helm
      drawShadedVolume(ctx, cx, 18, 9.5, 10, '#facc15');
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(cx - 4, 6, 8, 7);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(cx - 7, 17, 14, 3);
      drawGlowEye(cx - 4, 17, '#fef08a');
      drawGlowEye(cx + 2, 17, '#fef08a');
      // Gilded halberd
      drawShadedLimb(ctx, cx - 14, 36, cx - 18, 52, 5, '#ca8a04');
      drawShadedLimb(ctx, cx + 14, 36, cx + 22, 50 + strike, 5, '#ca8a04');
      drawShadedLimb(ctx, cx + 22, 10 + strike, cx + 20, 86, 3.2, '#78350f');
      drawSteelBlade(ctx, cx + 22, 24 + strike, cx + 34, 10 + strike, 8, '#fde047', '#ca8a04');
      break;
    }

    case 'ashHound': {
      // Sleek prowling Ember-Ash War Hound with jagged mane, snarling fangs & glowing cyan-amber eyes!
      // Four agile hound legs
      drawShadedLimb(ctx, cx - 16, 62, cx - 22 - stride, 88, 5.5, '#475569');
      drawShadedLimb(ctx, cx - 6, 62, cx - 8 + stride, 88, 5.5, '#334155');
      drawShadedLimb(ctx, cx + 10, 62, cx + 14 - stride, 88, 5.5, '#475569');
      drawShadedLimb(ctx, cx + 18, 62, cx + 24 + stride, 88, 5.5, '#334155');
      // Lean muscular wolf-hound body & glowing ember mane
      drawShadedVolume(ctx, cx + 2, 54, 24, 12, '#475569');
      drawShadedVolume(ctx, cx - 10, 44, 15, 13, '#64748b');
      // Jagged cyan-ember dorsal ridge
      ctx.fillStyle = '#38bdf8';
      for (const [rx, ry] of [[-12, 31], [-2, 34], [8, 38], [18, 42]]) {
        ctx.fillRect(cx + rx, ry, 5, 6);
      }
      // Pointed hound ears, fierce snout & glowing eyes
      drawShadedVolume(ctx, cx - 18, 34 + strike * 0.4, 12, 10, '#64748b');
      drawShadedVolume(ctx, cx - 28, 38 + strike * 0.4, 8, 5, '#94a3b8');
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(cx - 22, 26 + strike * 0.4); ctx.lineTo(cx - 26, 16 + strike * 0.4); ctx.lineTo(cx - 15, 24 + strike * 0.4); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 12, 26 + strike * 0.4); ctx.lineTo(cx - 10, 16 + strike * 0.4); ctx.lineTo(cx - 6, 26 + strike * 0.4); ctx.closePath(); ctx.fill();
      drawGlowEye(cx - 24, 32 + strike * 0.4, '#38bdf8');
      drawGlowEye(cx - 16, 32 + strike * 0.4, '#38bdf8');
      // Whipping tail
      drawShadedLimb(ctx, cx + 24, 52, cx + 36, 38, 4, '#64748b');
      break;
    }

    case 'spectralKnight':
    default: {
      // Winged Radiant / Astral Spectral Warden with feathered wings & blazing greatsword!
      // Luminous feathered angelic/astral wings
      ctx.fillStyle = '#ddd6fe';
      ctx.beginPath();
      ctx.moveTo(cx - 10, 34); ctx.lineTo(8, 12 + strike * 0.3); ctx.lineTo(14, 54); ctx.lineTo(cx - 10, 48); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 10, 34); ctx.lineTo(88, 12 + strike * 0.3); ctx.lineTo(82, 54); ctx.lineTo(cx + 10, 48); ctx.closePath(); ctx.fill();
      // Armored radiant legs & breastplate
      drawShadedLimb(ctx, cx - 8, 58, cx - 10 - stride, 88, 6, '#a78bfa');
      drawShadedLimb(ctx, cx + 8, 58, cx + 10 + stride, 88, 6, '#a78bfa');
      drawShadedTorso(ctx, cx, 28, 60, 14, 11, '#c4b5fd');
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - 2, 32, 4, 24);
      ctx.fillRect(cx - 10, 38, 20, 4);
      // Haloed armored helm
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, 13, 11, 0, Math.PI * 2);
      ctx.stroke();
      drawShadedVolume(ctx, cx, 19, 8.5, 9.5, '#ede9fe');
      drawGlowEye(cx - 4, 18, '#fef08a');
      drawGlowEye(cx + 2, 18, '#fef08a');
      // Blazing greatsword
      drawShadedLimb(ctx, cx + 13, 36, cx + 22, 52 + strike, 5, '#a78bfa');
      drawSteelBlade(ctx, cx + 22, 52 + strike, cx + 30, 12 + strike, 6.5, '#fef08a', '#f59e0b');
      break;
    }
  }

  applyDosSpriteDither(ctx, w, h);
  const tex = makeNearestTexture(canvas);
  summonedAllyTextureCache.set(key, tex);
  return tex;
}

let bazaarKeeperTextureCache: THREE.CanvasTexture | null = null;

export function getBazaarKeeperTexture(): THREE.CanvasTexture {
  if (bazaarKeeperTextureCache) return bazaarKeeperTextureCache;
  bazaarKeeperTextureCache = createMedievalNpcTexture({
    skin: '#d2aa86',
    hood: '#581c87',
    beard: '#e2d7be',
    tunic: '#7e22ce',
    trim: '#facc15',
    pants: '#2e1065',
    boots: '#1e1b4b',
    prop: 'lantern',
  });
  return bazaarKeeperTextureCache;
}

