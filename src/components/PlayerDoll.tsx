import React, { useEffect, useRef } from 'react';
import { getItemDef } from '../game/content';
import { resolveShieldVisualProfile } from '../game/firstPersonView';
import { getMeldedSlotsForForm } from '../game/gearPenalties';
import type { PlayerEquipment, TalismanFormId } from '../game/types';

interface PlayerDollProps {
  equipment: PlayerEquipment;
  weaponEnchant?: number;
  gender?: 'female' | 'male';
  appearanceSeed?: number;
  activeForm?: TalismanFormId | null;
  className?: string;
}

const SKIN_TONES = [
  '#ebd0b7',
  '#e2bea0',
  '#d6b08c',
  '#c79772',
  '#a87654',
  '#7f553b',
  '#d9c5b4',
  '#c48a6a',
];
const HAIR_COLORS = [
  '#2b1e16',
  '#593322',
  '#8c4b27',
  '#c7a45a',
  '#6d737a',
  '#191b22',
  '#9e3b2f',
  '#dfd2bd',
  '#4f2738',
  '#a66a38',
];
const EYE_COLORS = ['#1b1612', '#2f5d7a', '#3d6942', '#70442a', '#663f78', '#467d8a', '#8c6428'];
const BASE_TUNICS = ['#574636', '#614348', '#3c4c57', '#48543d', '#5c4134', '#4a3d52', '#52343c', '#35494a'];
const ARCH_SKIES: [string, string][] = [
  ['#1e2c3a', '#2b3944'],
  ['#2a1e2e', '#3c2b3a'],
  ['#242c24', '#333d31'],
  ['#2e221b', '#403025'],
  ['#1b2733', '#273847'],
  ['#2b1e24', '#3d2a30'],
];
const LIP_TINTS = ['#b55d55', '#a34a4d', '#c4746a', '#964c4a'];

function seedPick<T>(arr: readonly T[], seed: number, salt: number): T {
  const h = Math.imul((seed ^ salt) >>> 0, 2654435761) >>> 0;
  return arr[h % arr.length];
}

function seedInt(seed: number, salt: number, mod: number): number {
  const h = Math.imul((seed ^ salt) >>> 0, 2246822519) >>> 0;
  return h % mod;
}

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

const ELEM_METAL: Record<string, string> = {
  iron: '#b8c4ce',
  fire: '#e87842',
  frost: '#7ec8f0',
  venom: '#78c958',
  shock: '#e8c448',
  shadow: '#7e8fa3',
  arcane: '#7ec0e8',
};

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  const n = parseInt(c, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shade(hex: string, f: number): string {
  const [r, g, b] = hexToRgb(hex);
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${cl(r * f)}, ${cl(g * f)}, ${cl(b * f)})`;
}

function shadedEllipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  hex: string,
): void {
  const g = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.35, 1, x, y, Math.max(rx, ry) * 1.15);
  g.addColorStop(0, shade(hex, 1.32));
  g.addColorStop(0.55, hex);
  g.addColorStop(1, shade(hex, 0.45));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function shadedLimb(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w: number,
  hex: string,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const g = ctx.createLinearGradient(x0 - nx * w * 0.6, y0 - ny * w * 0.6, x0 + nx * w * 0.6, y0 + ny * w * 0.6);
  g.addColorStop(0, shade(hex, 1.28));
  g.addColorStop(0.5, hex);
  g.addColorStop(1, shade(hex, 0.46));
  ctx.strokeStyle = g;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function shadedTrapezoid(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  botY: number,
  tw: number,
  bw: number,
  hex: string,
): void {
  const g = ctx.createLinearGradient(cx - tw, topY, cx + tw, topY);
  g.addColorStop(0, shade(hex, 1.26));
  g.addColorStop(0.45, hex);
  g.addColorStop(1, shade(hex, 0.46));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - tw, topY);
  ctx.lineTo(cx + tw, topY);
  ctx.lineTo(cx + bw, botY);
  ctx.lineTo(cx - bw, botY);
  ctx.closePath();
  ctx.fill();
}

function applyDosDither(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (d[p + 3] < 128) continue;
      const bayer = (BAYER_4X4[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 16;
      const q = (v: number) => Math.max(0, Math.min(255, Math.round((v + bayer) / 14) * 14));
      d[p] = q(d[p]);
      d[p + 1] = q(d[p + 1]);
      d[p + 2] = q(d[p + 2]);
      d[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Gritty 1995 DOS / Heroes of Might and Magic III medieval hero paper-doll (96x112 pixel buffer)
 * depicting all 9 anatomical equipment slots with rich randomly varied feminine & masculine silhouettes.
 */
export const PlayerDoll: React.FC<PlayerDollProps> = ({
  equipment,
  weaponEnchant = 0,
  gender = 'male',
  appearanceSeed = 1,
  activeForm = null,
  className,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);

    const resolvedForm: TalismanFormId | null =
      activeForm ??
      (equipment.talismanId ? getItemDef(equipment.talismanId)?.talismanForm ?? null : null);
    const melded = new Set(getMeldedSlotsForForm(resolvedForm));

    const weapon = melded.has('weaponId') ? null : getItemDef(equipment.weaponId);
    const shield = !melded.has('shieldId') && equipment.shieldId ? getItemDef(equipment.shieldId) : null;
    const head = !melded.has('headId') && equipment.headId ? getItemDef(equipment.headId) : null;
    const body = !melded.has('bodyId') && equipment.bodyId ? getItemDef(equipment.bodyId) : null;
    const legs = !melded.has('legsId') && equipment.legsId ? getItemDef(equipment.legsId) : null;
    const cloak = !melded.has('cloakId') && equipment.cloakId ? getItemDef(equipment.cloakId) : null;
    const gloves = !melded.has('glovesId') && equipment.glovesId ? getItemDef(equipment.glovesId) : null;
    const boots = !melded.has('bootsId') && equipment.bootsId ? getItemDef(equipment.bootsId) : null;
    const ring = equipment.ringId ? getItemDef(equipment.ringId) : null;

    const seed = appearanceSeed || 1;
    const isFemale = gender === 'female';
    const skinTone = seedPick(SKIN_TONES, seed, 0x9e3779b9);
    const hairColor = seedPick(HAIR_COLORS, seed, 0x85ebca6b);
    const eyeColor = seedPick(EYE_COLORS, seed, 0xc2b2ae35);
    const baseTunic = seedPick(BASE_TUNICS, seed, 0x27d4eb2f);
    const archSky = seedPick(ARCH_SKIES, seed, 0x165667b1);
    const lipTint = seedPick(LIP_TINTS, seed, 0x45d9f3b);

    // 8 distinct feminine hairstyles & 8 distinct masculine styles driven by appearanceSeed
    const hairStyle = seedInt(seed, 0x7f4a7c15, 8);
    // Male facial hair variants: 0=none, 1=full beard, 2=goatee, 3=stubble/mustache
    const beardStyle = !isFemale ? seedInt(seed, 0x517cc1b7, 4) : 0;
    const hasScar = seedInt(seed, 0x3c6ef372, 4) === 1;
    const hasWarPaint = seedInt(seed, 0xbb67ae85, 5) === 2;
    const hasEarrings = isFemale && seedInt(seed, 0x243f6a88, 2) === 0;
    const hasHairBand = isFemale && !head && seedInt(seed, 0x13198a2e, 3) === 0;
    const trimGold = seedInt(seed, 0x6a09e667, 2) === 0 ? '#d4aa46' : '#c0c8d0';

    const cx = w * 0.5;
    const metalColor = ELEM_METAL[weapon?.element ?? 'iron'] ?? '#b8c4ce';

    // 0. Moody HoMM III Stone Castle Archway Backdrop
    const skyBg = ctx.createLinearGradient(0, 0, 0, h);
    skyBg.addColorStop(0, archSky[0]);
    skyBg.addColorStop(0.6, archSky[1]);
    skyBg.addColorStop(1, '#1a1714');
    ctx.fillStyle = skyBg;
    ctx.fillRect(0, 0, w, h);

    // Stone masonry arch frame
    ctx.fillStyle = '#4a4640';
    ctx.fillRect(0, 0, 9, h);
    ctx.fillRect(w - 9, 0, 9, h);
    ctx.fillRect(0, 0, w, 10);
    ctx.fillStyle = '#332f2a';
    for (let sy = 12; sy < h; sy += 12) {
      ctx.fillRect(0, sy, 9, 1);
      ctx.fillRect(w - 9, sy, 9, 1);
    }
    // Cobblestone floor base
    ctx.fillStyle = '#3d3934';
    ctx.fillRect(0, h - 18, w, 18);
    ctx.fillStyle = '#26231f';
    ctx.fillRect(0, h - 18, w, 2);

    // Cast ground shadow
    ctx.fillStyle = 'rgba(10, 9, 8, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, h - 11, isFemale ? 19 : 22, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 0b. FULL-BODY SHAPESHIFTED FORM SILHOUETTES (when a Talisman is active)
    if (resolvedForm === 'dragon' || resolvedForm === 'storm' || resolvedForm === 'serpent' || resolvedForm === 'beast') {
      if (resolvedForm === 'dragon') {
        // Colossal crimson draconic form (all gear melded)
        // Bat wings behind torso
        ctx.fillStyle = '#7a1a12';
        ctx.beginPath();
        ctx.moveTo(cx - 10, 38);
        ctx.lineTo(cx - 38, 18);
        ctx.lineTo(cx - 36, 56);
        ctx.lineTo(cx - 14, 58);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + 10, 38);
        ctx.lineTo(cx + 38, 18);
        ctx.lineTo(cx + 36, 56);
        ctx.lineTo(cx + 14, 58);
        ctx.closePath();
        ctx.fill();
        // Sweeping tail
        shadedLimb(ctx, cx + 8, 76, cx + 32, 94, 7, '#b5281c');
        // Heavy scaled legs & claws
        shadedLimb(ctx, cx - 10, 68, cx - 13, 98, 9, '#b5281c');
        shadedLimb(ctx, cx + 10, 68, cx + 13, 98, 9, '#b5281c');
        // Muscular crimson torso & golden belly plates
        shadedTrapezoid(ctx, cx, 32, 74, 17, 13, '#c72f1e');
        shadedTrapezoid(ctx, cx, 40, 70, 8, 6, '#e5a93c');
        // Arms & glowing ember talons
        shadedLimb(ctx, cx - 15, 38, cx - 25, 62, 7.5, '#b5281c');
        shadedLimb(ctx, cx + 15, 38, cx + 25, 62, 7.5, '#b5281c');
        ctx.fillStyle = '#f5e4b8';
        for (const s of [-1, 1]) {
          ctx.fillRect(cx + s * 24 - 2, 62, 2, 7);
          ctx.fillRect(cx + s * 27 - 1, 61, 2, 7);
          ctx.fillRect(cx + s * 21 - 1, 61, 2, 6);
        }
        // Horned dragon snout & blazing amber eyes
        shadedEllipse(ctx, cx, 23, 11, 9, '#c72f1e');
        shadedEllipse(ctx, cx, 28, 7, 5, '#d94524');
        ctx.fillStyle = '#e8d8b0';
        ctx.beginPath();
        ctx.moveTo(cx - 7, 17); ctx.lineTo(cx - 17, 6); ctx.lineTo(cx - 3, 14); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + 7, 17); ctx.lineTo(cx + 17, 6); ctx.lineTo(cx + 3, 14); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(cx - 6, 21, 3, 2);
        ctx.fillRect(cx + 3, 21, 3, 2);
        applyDosDither(ctx, w, h);
        return;
      }
      if (resolvedForm === 'storm') {
        // Living tempest of crackling lightning (all gear melded)
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.beginPath();
        ctx.ellipse(cx, 54, 28, 42, 0, 0, Math.PI * 2);
        ctx.fill();
        // Swirling vortex lower body
        shadedTrapezoid(ctx, cx, 60, 99, 13, 3, '#0ea5e9');
        // Ethereal crackling torso & broad storm shoulders
        shadedTrapezoid(ctx, cx, 30, 66, 16, 11, '#38bdf8');
        shadedEllipse(ctx, cx, 46, 8, 9, '#e0f2fe');
        // Storm arms & jagged lightning arcs
        shadedLimb(ctx, cx - 15, 36, cx - 26, 58, 6.5, '#7dd3fc');
        shadedLimb(ctx, cx + 15, 36, cx + 26, 58, 6.5, '#7dd3fc');
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 26, 58); ctx.lineTo(cx - 34, 46); ctx.lineTo(cx - 28, 36);
        ctx.moveTo(cx + 26, 58); ctx.lineTo(cx + 34, 46); ctx.lineTo(cx + 28, 36);
        ctx.stroke();
        // Radiant tempest head & white-hot eyes
        shadedEllipse(ctx, cx, 21, 8.5, 9, '#7dd3fc');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 5, 20, 3, 2);
        ctx.fillRect(cx + 2, 20, 3, 2);
        applyDosDither(ctx, w, h);
        return;
      }
    }

    // 1. CLOAK (behind body)
    if (cloak) {
      shadedTrapezoid(ctx, cx, 33, 93, isFemale ? 14 : 16, isFemale ? 21 : 23, cloak.color);
      ctx.fillStyle = '#c9a244';
      ctx.fillRect(cx - (isFemale ? 20 : 22), 91, isFemale ? 40 : 44, 2);
    }

    // 1b. LONG HAIR BACK-LAYER (drawn behind shoulders/neck for feminine & long-haired heroes)
    if (isFemale) {
      if (hairStyle === 0 || hairStyle === 6) {
        // Long flowing wavy mane down past shoulders
        shadedTrapezoid(ctx, cx, 18, 49, 9.5, 13.5, hairColor);
        ctx.fillStyle = shade(hairColor, 0.68);
        ctx.fillRect(cx - 10, 24, 2, 23);
        ctx.fillRect(cx + 8, 24, 2, 23);
      } else if (hairStyle === 1) {
        // Twin long braids framing shoulders
        shadedLimb(ctx, cx - 8, 24, cx - 10, 48, 3.8, hairColor);
        shadedLimb(ctx, cx + 8, 24, cx + 10, 48, 3.8, hairColor);
        ctx.fillStyle = trimGold;
        ctx.fillRect(cx - 11, 45, 3, 2);
        ctx.fillRect(cx + 8, 45, 3, 2);
      } else if (hairStyle === 2) {
        // High sweeping ponytail billowing to the side
        shadedEllipse(ctx, cx + 7, 15, 5, 4, shade(hairColor, 0.9));
        shadedLimb(ctx, cx + 9, 17, cx + 13, 39, 4.5, hairColor);
        ctx.fillStyle = trimGold;
        ctx.fillRect(cx + 5, 14, 4, 2);
      } else if (hairStyle === 3) {
        // Chin-to-shoulder wavy bob
        shadedTrapezoid(ctx, cx, 18, 35, 9.5, 11.5, hairColor);
      } else if (hairStyle === 4) {
        // Noble braided chignon bun at crown
        shadedEllipse(ctx, cx, 12, 6, 4.5, hairColor);
        ctx.fillStyle = trimGold;
        ctx.fillRect(cx - 5, 14, 10, 1.5);
      } else if (hairStyle === 5) {
        // Half-up cascading side curls
        shadedTrapezoid(ctx, cx, 20, 44, 9, 12, shade(hairColor, 0.92));
      } else if (hairStyle === 7) {
        // Single thick braid draped over left shoulder
        shadedLimb(ctx, cx - 7, 22, cx - 10, 47, 4.5, hairColor);
        ctx.fillStyle = trimGold;
        ctx.fillRect(cx - 11, 44, 3, 2);
      }
    } else if (hairStyle === 2 || hairStyle === 5) {
      // Male shoulder-length ranger/noble locks
      shadedTrapezoid(ctx, cx, 19, 38, 9.5, 11, hairColor);
    }

    // 2. LEGS & BOOTS (with feminine tapered stance vs sturdy warrior stance)
    const legsColor = legs ? legs.color : isFemale ? '#47434d' : '#4e555d';
    const legSpreadTop = isFemale ? 5.5 : 7;
    const legSpreadBot = isFemale ? 6.5 : 8;
    const legWidth = legs ? (isFemale ? 6.8 : 8) : isFemale ? 5.8 : 7;
    shadedLimb(ctx, cx - legSpreadTop, 65, cx - legSpreadBot, 84, legWidth, legsColor);
    shadedLimb(ctx, cx + legSpreadTop, 65, cx + legSpreadBot, 84, legWidth, legsColor);
    if (legs) {
      ctx.fillStyle = shade(legsColor, 1.32);
      ctx.fillRect(cx - (legSpreadBot + 2), 73, 4.5, 3);
      ctx.fillRect(cx + (legSpreadBot - 2.5), 73, 4.5, 3);
    }
    const bootColor = boots ? boots.color : '#473424';
    shadedLimb(ctx, cx - legSpreadBot, 83, cx - (legSpreadBot + 1), 98, isFemale ? 6.2 : 7.5, bootColor);
    shadedLimb(ctx, cx + legSpreadBot, 83, cx + (legSpreadBot + 1), 98, isFemale ? 6.2 : 7.5, bootColor);
    if (boots) {
      ctx.fillStyle = '#cfa646';
      ctx.fillRect(cx - (legSpreadBot + 3.5), 82, 6, 2);
      ctx.fillRect(cx + (legSpreadBot - 2.5), 82, 6, 2);
    }

    // 3. TORSO / BODY ARMOUR (distinctly feminine hourglass cuirass/tunic vs broad masculine chest)
    const bodyColor = body ? body.color : baseTunic;
    const isPlate =
      body?.id === 'plateOfMight' ||
      body?.id === 'chainMail' ||
      body?.id === 'abyssalPlate' ||
      body?.id === 'cathedralFullPlate';
    const isRobe = body?.id === 'archmageRobe' || body?.id === 'shroudOfAsh';
    const isDragon =
      body?.id === 'shadowDragonScales' || body?.id === 'goldDragonScales';

    const shoulderHalf = isFemale ? 10.5 : 14.5;
    const waistHalf = isRobe ? (isFemale ? 15 : 17) : isFemale ? 7.8 : 12;

    if (isFemale && !isRobe) {
      // Sculpted feminine bodice: shoulders -> narrow waist
      shadedTrapezoid(ctx, cx, 34, 57, shoulderHalf, waistHalf, bodyColor);
      // Graceful flared armoured tasset / tunic skirt from waist to mid-thigh
      shadedTrapezoid(ctx, cx, 56, 75, waistHalf + 0.5, 13.5, shade(bodyColor, 0.92));
      // Decorative hem trim
      ctx.fillStyle = trimGold;
      ctx.fillRect(cx - 13, 73, 26, 1.5);
    } else {
      shadedTrapezoid(ctx, cx, 33, isRobe ? 88 : 68, shoulderHalf, waistHalf, bodyColor);
    }

    // Neck & collar
    ctx.fillStyle = shade(skinTone, 0.88);
    ctx.fillRect(cx - (isFemale ? 2.5 : 3.5), 29, isFemale ? 5 : 7, 5);

    if (isPlate) {
      // Fluted breastplate highlight & shoulder pauldrons
      shadedEllipse(ctx, cx, 45, isFemale ? 8 : 10.5, isFemale ? 7.5 : 9, shade(bodyColor, 1.25));
      shadedEllipse(ctx, cx - (shoulderHalf + 1), 36, isFemale ? 4.5 : 5.5, isFemale ? 4 : 5, bodyColor);
      shadedEllipse(ctx, cx + (shoulderHalf + 1), 36, isFemale ? 4.5 : 5.5, isFemale ? 4 : 5, bodyColor);
      if (body?.id === 'cathedralFullPlate' || body?.id === 'abyssalPlate') {
        ctx.fillStyle = body.id === 'abyssalPlate' ? '#c93444' : '#c9b478';
        ctx.fillRect(cx - 1, 37, 2, 18);
        ctx.fillRect(cx - 5, 43, 10, 2);
      }
    } else if (isDragon) {
      ctx.fillStyle = '#cfa244';
      for (let ry = 38; ry <= 53; ry += 5) {
        ctx.fillRect(cx - (isFemale ? 7.5 : 9), ry, isFemale ? 15 : 18, 1);
      }
    } else {
      // Surcoat leather straps / laced bodice / cathedral stole
      ctx.fillStyle = isRobe && body?.id === 'shroudOfAsh' ? '#525960' : '#3b2b1e';
      ctx.fillRect(cx - 1.5, 35, 3, isRobe ? 46 : 24);
      if (isFemale && !isRobe) {
        // Subtle corset lacing / gold neckline clasp
        ctx.fillStyle = trimGold;
        ctx.fillRect(cx - 4, 35, 8, 1.5);
        ctx.fillRect(cx - 2, 42, 4, 1);
        ctx.fillRect(cx - 2, 47, 4, 1);
      }
    }

    // Leather belt + buckle
    ctx.fillStyle = '#2d2016';
    ctx.fillRect(cx - (waistHalf + 1), 55, (waistHalf + 1) * 2, isFemale ? 3 : 4);
    ctx.fillStyle = '#d4aa46';
    ctx.fillRect(cx - 2.5, 55, 5, isFemale ? 3 : 4);

    // 4. ARMS & GLOVES
    const armOut = isFemale ? 18.5 : 21;
    shadedLimb(ctx, cx - shoulderHalf, 37, cx - armOut, 57, isFemale ? 4.2 : 6, bodyColor);
    shadedLimb(ctx, cx + shoulderHalf, 37, cx + armOut, 57, isFemale ? 4.2 : 6, bodyColor);
    const gloveColor = gloves ? gloves.color : skinTone;
    shadedEllipse(ctx, cx - armOut, 59, isFemale ? 3.5 : 4, isFemale ? 3.5 : 4, gloveColor);
    shadedEllipse(ctx, cx + armOut, 59, isFemale ? 3.5 : 4, isFemale ? 3.5 : 4, gloveColor);

    // 5. RING
    if (ring) {
      ctx.fillStyle = '#e0b84c';
      ctx.fillRect(cx + armOut + 1, 58, 4, 4);
      ctx.fillStyle = ring.color;
      ctx.fillRect(cx + armOut + 2, 59, 2, 2);
    }

    // 6. FACE & HAIR CROWN (Unmistakably feminine vs masculine DOS portraits)
    if (isFemale) {
      // Softer oval face with tapered chin
      shadedEllipse(ctx, cx, 22.5, 6.4, 7.6, skinTone);
      shadedEllipse(ctx, cx, 26, 4.6, 4.5, skinTone);
      // Warm subtle cheek blush
      ctx.fillStyle = 'rgba(196, 102, 96, 0.25)';
      ctx.fillRect(cx - 5, 24, 2, 2);
      ctx.fillRect(cx + 3, 24, 2, 2);
    } else {
      // Stronger masculine jawline
      shadedEllipse(ctx, cx, 23, 7.6, 8.3, skinTone);
      ctx.fillStyle = shade(skinTone, 0.92);
      ctx.fillRect(cx - 5.5, 26, 11, 4);
    }

    // Hair crown & bangs
    if (isFemale) {
      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.ellipse(cx, 17.5, 7.8, 5.2, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      // Framing side locks
      ctx.fillRect(cx - 7.5, 17, 2.5, hairStyle === 4 ? 7 : 12);
      ctx.fillRect(cx + 5, 17, 2.5, hairStyle === 4 ? 7 : 12);
      // Varied bangs/partings
      if (hairStyle % 3 === 0) {
        // Side-swept bangs
        ctx.fillRect(cx - 6, 16, 9, 3);
        ctx.fillRect(cx - 6, 18, 5, 2);
      } else if (hairStyle % 3 === 1) {
        // Center-parted curtain bangs
        ctx.fillRect(cx - 6, 16, 4.5, 3);
        ctx.fillRect(cx + 1.5, 16, 4.5, 3);
      } else {
        // Soft full fringe
        ctx.fillRect(cx - 5.5, 16, 11, 2.5);
      }
      // Optional feminine circlet / hairband when helmetless
      if (hasHairBand) {
        ctx.fillStyle = trimGold;
        ctx.fillRect(cx - 6.5, 15, 13, 1.5);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(cx - 1, 14.5, 2, 2);
      }
      // Subtle earrings
      if (hasEarrings) {
        ctx.fillStyle = trimGold;
        ctx.fillRect(cx - 7.5, 25, 1.5, 2.5);
        ctx.fillRect(cx + 6, 25, 1.5, 2.5);
      }
    } else {
      // 8 masculine hair silhouettes (including bald/shaved monk = 7, mohawk = 6)
      if (hairStyle !== 7) {
        ctx.fillStyle = hairColor;
        if (hairStyle === 6) {
          // Warrior crest / mohawk
          ctx.fillRect(cx - 2, 11, 4, 8);
        } else {
          ctx.beginPath();
          ctx.ellipse(cx, 18, 8.2, hairStyle === 1 || hairStyle === 4 ? 5.8 : 4.8, 0, Math.PI, Math.PI * 2);
          ctx.fill();
          if (hairStyle === 1 || hairStyle === 2 || hairStyle === 5) {
            ctx.fillRect(cx - 8, 17, 2.8, 8);
            ctx.fillRect(cx + 5.2, 17, 2.8, 8);
          }
          if (hairStyle === 1 || hairStyle === 3) {
            ctx.fillRect(cx - 6, 17, 9, 2.5);
          }
        }
      }
    }

    // Eyes, lashes/brows, nose, lips
    if (isFemale) {
      // Arched delicate brows
      ctx.fillStyle = shade(hairColor, 0.72);
      ctx.fillRect(cx - 4.5, 20.5, 3.5, 1);
      ctx.fillRect(cx + 1, 20.5, 3.5, 1);
      // Expressive eyes with subtle upper lash line
      ctx.fillStyle = '#141110';
      ctx.fillRect(cx - 4.5, 21.8, 3, 1);
      ctx.fillRect(cx + 1.5, 21.8, 3, 1);
      ctx.fillStyle = eyeColor;
      ctx.fillRect(cx - 4, 22.3, 2, 2);
      ctx.fillRect(cx + 2, 22.3, 2, 2);
      // Delicate nose highlight
      ctx.fillStyle = shade(skinTone, 1.14);
      ctx.fillRect(cx - 0.5, 23, 1.2, 3);
      // Defined feminine lips
      ctx.fillStyle = lipTint;
      ctx.fillRect(cx - 2, 27.2, 4, 1.6);
    } else {
      // Heavy warrior brow shadow
      ctx.fillStyle = shade(skinTone, 0.62);
      ctx.fillRect(cx - 5.5, 20.8, 11, 1.8);
      ctx.fillStyle = eyeColor;
      ctx.fillRect(cx - 4, 22.2, 2, 2);
      ctx.fillRect(cx + 2, 22.2, 2, 2);
      ctx.fillStyle = shade(skinTone, 1.12);
      ctx.fillRect(cx - 1, 22, 2, 4);
      ctx.fillStyle = shade(skinTone, 0.64);
      ctx.fillRect(cx - 2, 28, 4, 1);
    }

    // Masculine facial hair variations
    if (!isFemale) {
      if (beardStyle === 1) {
        // Full rugged beard
        ctx.fillStyle = shade(hairColor, 0.85);
        ctx.fillRect(cx - 5.5, 27, 11, 4.5);
        ctx.fillRect(cx - 3.5, 30.5, 7, 2.5);
      } else if (beardStyle === 2) {
        // Pointed goatee + mustache
        ctx.fillStyle = shade(hairColor, 0.85);
        ctx.fillRect(cx - 3.5, 26.8, 7, 1.2);
        ctx.fillRect(cx - 2.5, 29, 5, 3.2);
      } else if (beardStyle === 3) {
        // Short stubble shadow
        ctx.fillStyle = 'rgba(30, 22, 18, 0.35)';
        ctx.fillRect(cx - 5, 27, 10, 3.5);
      }
    }

    if (hasScar) {
      ctx.fillStyle = '#8f3f3a';
      ctx.fillRect(cx + 2.5, 19.5, 1, 7.5);
    }
    if (hasWarPaint) {
      ctx.fillStyle = isFemale ? '#8b3e62' : '#4e7ca8';
      ctx.fillRect(cx - 5.5, 25, 3.5, 1);
      ctx.fillRect(cx + 2, 25, 3.5, 1);
    }

    // 7. HEADGEAR (Rich distinct silhouettes for every HelmetStyle!)
    if (head) {
      const hStyle = head.helmetStyle;
      if (hStyle === 'wizardHat' || head.id === 'wizardHat') {
        ctx.fillStyle = head.color;
        ctx.fillRect(cx - 14, 15, 28, 3);
        ctx.beginPath();
        ctx.moveTo(cx - 9, 16);
        ctx.lineTo(cx + 9, 16);
        ctx.lineTo(cx + 3, 3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d4aa46';
        ctx.fillRect(cx - 9, 13, 18, 2);
      } else if (hStyle === 'crown' || hStyle === 'demonCrown' || head.id === 'crownOfWill' || head.id === 'hellfireCrown') {
        const isDemon = hStyle === 'demonCrown' || head.id === 'hellfireCrown';
        ctx.fillStyle = isDemon ? '#522228' : '#d9b148';
        ctx.fillRect(cx - 9, 12, 18, 5);
        ctx.fillRect(cx - 9, 7, 3, 5);
        ctx.fillRect(cx - 1, 5, 3, 7);
        ctx.fillRect(cx + 6, 7, 3, 5);
        ctx.fillStyle = isDemon ? '#ff4a3d' : '#5eb8f0';
        ctx.fillRect(cx - 1, 13, 3, 2);
      } else if (hStyle === 'kettle') {
        shadedEllipse(ctx, cx, 17, 9, 6, head.color);
        ctx.fillStyle = shade(head.color, 0.85);
        ctx.fillRect(cx - 15, 19, 30, 3);
        ctx.fillStyle = shade(head.color, 1.25);
        ctx.fillRect(cx - 14, 18, 28, 1);
      } else if (hStyle === 'sallet') {
        shadedEllipse(ctx, cx, 19, 9.5, 7, head.color);
        ctx.fillStyle = shade(head.color, 0.72);
        ctx.fillRect(cx - 12, 22, 24, 4);
        ctx.fillStyle = '#15181c';
        ctx.fillRect(cx - 7, 21, 14, 2);
      } else if (hStyle === 'barbute') {
        shadedEllipse(ctx, cx, 21, 9, 9.5, head.color);
        ctx.fillStyle = '#15171a';
        ctx.fillRect(cx - 6, 21, 12, 2);
        ctx.fillRect(cx - 1.5, 22, 3, 8);
      } else if (hStyle === 'plagueMask') {
        shadedEllipse(ctx, cx, 19, 10, 8, '#2d2b2a');
        ctx.fillStyle = '#242220';
        ctx.fillRect(cx - 13, 15, 26, 3);
        ctx.fillStyle = head.color;
        ctx.beginPath();
        ctx.moveTo(cx - 6, 19);
        ctx.lineTo(cx + 6, 19);
        ctx.lineTo(cx + 3, 33);
        ctx.lineTo(cx - 3, 33);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#15181b';
        ctx.fillRect(cx - 5, 21, 3, 3);
        ctx.fillRect(cx + 2, 21, 3, 3);
      } else if (hStyle === 'ironCage') {
        ctx.strokeStyle = head.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - 10, 8, 20, 22);
        ctx.fillStyle = shade(head.color, 0.8);
        ctx.fillRect(cx - 5, 8, 2, 22);
        ctx.fillRect(cx + 3, 8, 2, 22);
        ctx.fillRect(cx - 10, 18, 20, 2);
      } else if (hStyle === 'boneMask') {
        shadedEllipse(ctx, cx, 22, 8.5, 9.5, head.color);
        ctx.fillStyle = '#141210';
        ctx.fillRect(cx - 5, 21, 3, 3);
        ctx.fillRect(cx + 2, 21, 3, 3);
        ctx.fillRect(cx - 1, 25, 2, 2);
        ctx.fillRect(cx - 4, 29, 8, 2);
      } else if (hStyle === 'wingedHelm') {
        ctx.fillStyle = '#dfe3e6';
        ctx.beginPath();
        ctx.moveTo(cx - 8, 17);
        ctx.lineTo(cx - 19, 5);
        ctx.lineTo(cx - 14, 18);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + 8, 17);
        ctx.lineTo(cx + 19, 5);
        ctx.lineTo(cx + 14, 18);
        ctx.closePath();
        ctx.fill();
        shadedTrapezoid(ctx, cx, 12, 31, 9, 9.5, head.color);
        ctx.fillStyle = '#121518';
        ctx.fillRect(cx - 7, 20, 14, 2);
        ctx.fillStyle = '#d4b464';
        ctx.fillRect(cx - 1, 13, 2, 17);
      } else {
        shadedTrapezoid(ctx, cx, 13, 30, 8.5, 9, head.color);
        ctx.fillStyle = '#15181c';
        ctx.fillRect(cx - 6, 20, 12, 2);
        ctx.fillStyle = shade(head.color, 0.72);
        ctx.fillRect(cx - 1, 14, 2, 15);
        if (hStyle === 'horned' || head.id === 'hornedHelm') {
          ctx.strokeStyle = '#dfd2b2';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(cx - 7, 16);
          ctx.quadraticCurveTo(cx - 16, 10, cx - 12, 4);
          ctx.moveTo(cx + 7, 16);
          ctx.quadraticCurveTo(cx + 16, 10, cx + 12, 4);
          ctx.stroke();
        }
      }
    }

    // 8. OFF-HAND SHIELD (matches exact silhouette of equipped shield)
    if (shield) {
      const sp = resolveShieldVisualProfile(shield);
      const sx = cx - (isFemale ? 23 : 25);
      const sy = 59;
      if (sp.isRound) {
        const r = sp.shape === 'gong' ? 12 : 8;
        shadedEllipse(ctx, sx, sy, r + 1.5, r + 1.5, sp.trimColor);
        shadedEllipse(ctx, sx, sy, r - 1, r - 1, sp.primaryColor);
        shadedEllipse(ctx, sx, sy, sp.shape === 'gong' ? 4 : 2.8, sp.shape === 'gong' ? 4 : 2.8, sp.bossColor);
      } else if (sp.shape === 'tower' || sp.shape === 'pavise') {
        ctx.fillStyle = sp.trimColor;
        ctx.fillRect(sx - 11, sy - 20, 22, 40);
        ctx.fillStyle = sp.primaryColor;
        ctx.fillRect(sx - 9, sy - 18, 18, 36);
        shadedEllipse(ctx, sx, sy, 3.5, 3.5, sp.bossColor);
      } else {
        const sw = sp.shape === 'dragon' ? 11 : 10;
        const sh = sp.shape === 'dragon' ? 17 : 14;
        shadedEllipse(ctx, sx, sy, sw + 1, sh + 1, sp.trimColor);
        shadedEllipse(ctx, sx, sy, sw - 1, sh - 1, sp.primaryColor);
        shadedEllipse(ctx, sx, sy, 3, 3, sp.bossColor);
      }
    }

    // 8b. PARTIAL SHAPESHIFT FORM OVERLAYS (Beast, Flux, Maw, Serpent, Blade, Granite, Death)
    if (resolvedForm === 'beast') {
      // Feral beast snout, wolf ears, shaggy ochre mane, and clawed paws
      shadedEllipse(ctx, cx, 21, 9.5, 9, '#9c5a24');
      shadedEllipse(ctx, cx, 26, 6, 4.5, '#b87236');
      ctx.fillStyle = '#754016';
      ctx.beginPath(); ctx.moveTo(cx - 8, 16); ctx.lineTo(cx - 12, 6); ctx.lineTo(cx - 3, 13); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + 8, 16); ctx.lineTo(cx + 12, 6); ctx.lineTo(cx + 3, 13); ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 5, 20, 2.5, 2);
      ctx.fillRect(cx + 2.5, 20, 2.5, 2);
      ctx.fillStyle = '#1f1612';
      ctx.fillRect(cx - 2, 25, 4, 2);
      // Beast claws on both hands & paws on feet
      shadedEllipse(ctx, cx - armOut, 59, 5, 5, '#8c4e1c');
      shadedEllipse(ctx, cx + armOut, 59, 5, 5, '#8c4e1c');
      ctx.fillStyle = '#f5eedc';
      for (const s of [-1, 1]) {
        ctx.fillRect(cx + s * armOut - 3, 62, 1.8, 5);
        ctx.fillRect(cx + s * armOut, 63, 1.8, 5);
        ctx.fillRect(cx + s * armOut + 2.5, 62, 1.8, 5);
      }
      shadedEllipse(ctx, cx - (legSpreadBot + 1), 97, 6, 4, '#7d4418');
      shadedEllipse(ctx, cx + (legSpreadBot + 1), 97, 6, 4, '#7d4418');
    } else if (resolvedForm === 'serpent') {
      // Coiled emerald serpent lower tail & scaled viper hood
      shadedTrapezoid(ctx, cx, 60, 99, 13, 18, '#1b6e35');
      shadedEllipse(ctx, cx, 94, 18, 6, '#228c44');
      ctx.fillStyle = '#86efac';
      for (let ry = 66; ry <= 94; ry += 6) ctx.fillRect(cx - 6, ry, 12, 2);
      shadedEllipse(ctx, cx, 23, 12, 9, '#1f7a3c');
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 5, 21, 2.5, 2);
      ctx.fillRect(cx + 2.5, 21, 2.5, 2);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx - 1, 30, 2, 5);
    } else if (resolvedForm === 'blade') {
      // Gleaming metallic scythe forearms replacing weapon & hands
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(cx + s * armOut, 55);
        ctx.lineTo(cx + s * (armOut + 12), 26);
        ctx.lineTo(cx + s * (armOut + 5), 62);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(cx + s * armOut - 2, 54, 4, 8);
      }
    } else if (resolvedForm === 'granite') {
      // Living carved granite colossus overlay
      ctx.fillStyle = 'rgba(156, 163, 175, 0.58)';
      ctx.fillRect(cx - 18, 12, 36, 88);
      ctx.fillStyle = '#4b5563';
      ctx.fillRect(cx - 8, 40, 14, 1.5);
      ctx.fillRect(cx - 3, 52, 12, 1.5);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 5, 21, 3, 2);
      ctx.fillRect(cx + 2, 21, 3, 2);
    } else if (resolvedForm === 'maw') {
      // Fanged crimson torso maw
      shadedEllipse(ctx, cx, 47, 10, 7, '#7f1d1d');
      ctx.fillStyle = '#2b060c';
      ctx.beginPath();
      ctx.ellipse(cx, 47, 8, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      for (let tx = -6; tx <= 5; tx += 3) {
        ctx.fillRect(cx + tx, 43, 2, 3);
        ctx.fillRect(cx + tx, 49, 2, 3);
      }
    } else if (resolvedForm === 'death') {
      // Undying Lich skull & violet necrotic aura
      ctx.fillStyle = 'rgba(147, 51, 234, 0.24)';
      ctx.beginPath(); ctx.ellipse(cx, 54, 24, 40, 0, 0, Math.PI * 2); ctx.fill();
      shadedEllipse(ctx, cx, 22, 8, 8.5, '#e2e8f0');
      ctx.fillStyle = '#1e1b2e';
      ctx.fillRect(cx - 5, 20, 3, 3);
      ctx.fillRect(cx + 2, 20, 3, 3);
      ctx.fillRect(cx - 1, 24, 2, 2);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(cx - 4, 21, 1.5, 1.5);
      ctx.fillRect(cx + 2.5, 21, 1.5, 1.5);
    } else if (resolvedForm === 'flux') {
      // Shimmering violet-cyan arcane flux aura & glowing clawed hands
      ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
      ctx.beginPath(); ctx.ellipse(cx, 52, 24, 38, 0, 0, Math.PI * 2); ctx.fill();
      shadedEllipse(ctx, cx - armOut, 59, 5, 5, '#c084fc');
      shadedEllipse(ctx, cx + armOut, 59, 5, 5, '#67e8f9');
    }

    // 9. MAIN-HAND WEAPON (Hidden when weaponId is melded by Blade / Dragon / Storm Form!)
    const wx = cx + (isFemale ? 23 : 25);
    const wy = 59;
    const wClass = weapon?.weaponClass ?? 'sword';
    const wModel = weapon?.weaponModel;

    if (!weapon) {
      // Weapon slot is melded or empty — natural form weapons drawn above
    } else if (wModel === 'scythe') {
      shadedLimb(ctx, wx, wy + 24, wx, wy - 40, 3, '#543924');
      ctx.fillStyle = metalColor;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 39);
      ctx.quadraticCurveTo(wx - 18, wy - 42, wx - 22, wy - 22);
      ctx.quadraticCurveTo(wx - 10, wy - 31, wx, wy - 32);
      ctx.closePath();
      ctx.fill();
    } else if (wModel === 'halberd') {
      shadedLimb(ctx, wx, wy + 24, wx, wy - 36, 3, '#5c3c22');
      ctx.fillStyle = shade(metalColor, 1.2);
      ctx.beginPath();
      ctx.moveTo(wx, wy - 48);
      ctx.lineTo(wx - 3, wy - 35);
      ctx.lineTo(wx + 3, wy - 35);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = metalColor;
      ctx.beginPath();
      ctx.moveTo(wx + 1, wy - 34);
      ctx.quadraticCurveTo(wx + 14, wy - 28, wx + 11, wy - 16);
      ctx.lineTo(wx + 1, wy - 21);
      ctx.closePath();
      ctx.fill();
    } else if (wModel === 'spear') {
      shadedLimb(ctx, wx, wy + 24, wx, wy - 32, 2.5, '#634124');
      ctx.fillStyle = metalColor;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 48);
      ctx.lineTo(wx - 4, wy - 30);
      ctx.lineTo(wx + 4, wy - 30);
      ctx.closePath();
      ctx.fill();
    } else if (wModel === 'flail') {
      shadedLimb(ctx, wx, wy + 12, wx, wy - 14, 3, '#5c3c22');
      ctx.strokeStyle = '#9aa4b0';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 14);
      ctx.lineTo(wx - 7, wy - 28);
      ctx.stroke();
      shadedEllipse(ctx, wx - 7, wy - 30, 5.5, 5.5, metalColor);
    } else if (wModel === 'warhammer') {
      shadedLimb(ctx, wx, wy + 16, wx, wy - 32, 3.5, '#593a22');
      ctx.fillStyle = metalColor;
      ctx.fillRect(wx - 11, wy - 37, 22, 10);
      ctx.fillStyle = shade(metalColor, 1.25);
      ctx.fillRect(wx - 11, wy - 37, 22, 3);
    } else if (wModel === 'katana') {
      ctx.strokeStyle = metalColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 2);
      ctx.quadraticCurveTo(wx + 4, wy - 22, wx - 2, wy - 44);
      ctx.stroke();
      ctx.fillStyle = '#383d45';
      ctx.fillRect(wx - 5, wy - 4, 10, 2);
      ctx.fillStyle = '#292224';
      ctx.fillRect(wx - 1.5, wy - 2, 3, 12);
    } else if (wModel === 'flamberge' || wModel === 'zweihander') {
      ctx.fillStyle = shade(metalColor, 1.25);
      ctx.fillRect(wx - 3, wy - 46, 3, 44);
      ctx.fillStyle = shade(metalColor, 0.72);
      ctx.fillRect(wx, wy - 46, 3, 44);
      ctx.fillStyle = '#cfa442';
      ctx.fillRect(wx - 10, wy - 4, 20, 3);
      ctx.fillRect(wx - 5, wy - 14, 10, 2);
      ctx.fillStyle = '#4a2f1c';
      ctx.fillRect(wx - 2, wy - 1, 4, 13);
    } else if (wModel === 'kris') {
      ctx.strokeStyle = metalColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 2);
      ctx.lineTo(wx - 3, wy - 9);
      ctx.lineTo(wx + 3, wy - 16);
      ctx.lineTo(wx - 2, wy - 24);
      ctx.stroke();
      ctx.fillStyle = '#cfa442';
      ctx.fillRect(wx - 5, wy - 3, 10, 2);
    } else if (wClass === 'bow' || wModel === 'greatbow') {
      const isGreat = wModel === 'greatbow';
      ctx.strokeStyle = isGreat ? '#4f3a28' : '#7c4c24';
      ctx.lineWidth = isGreat ? 4 : 3;
      ctx.beginPath();
      ctx.arc(wx - 2, wy - 4, isGreat ? 23 : 18, -Math.PI * 0.44, Math.PI * 0.44);
      ctx.stroke();
      ctx.strokeStyle = '#dfd4b8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(wx, isGreat ? wy - 26 : wy - 21);
      ctx.lineTo(wx, isGreat ? wy + 18 : wy + 13);
      ctx.stroke();
    } else if (wClass === 'crossbow') {
      ctx.fillStyle = '#633c1e';
      ctx.fillRect(wx - 3, wy - 16, 6, 24);
      ctx.fillStyle = '#9aa4ae';
      ctx.fillRect(wx - 11, wy - 12, 22, 4);
    } else if (wClass === 'axe') {
      shadedLimb(ctx, wx, wy + 16, wx, wy - 32, 3, '#633f22');
      ctx.fillStyle = metalColor;
      ctx.beginPath();
      ctx.moveTo(wx + 1, wy - 30);
      ctx.quadraticCurveTo(wx + 14, wy - 24, wx + 12, wy - 12);
      ctx.lineTo(wx + 1, wy - 16);
      ctx.closePath();
      ctx.fill();
    } else if (wClass === 'club') {
      shadedLimb(ctx, wx, wy + 12, wx, wy - 26, 3.5, '#664324');
      shadedEllipse(ctx, wx, wy - 27, 6, 6, metalColor);
    } else if (wClass === 'staff') {
      shadedLimb(ctx, wx, wy + 22, wx, wy - 34, 3, '#5c3c22');
      shadedEllipse(ctx, wx, wy - 36, 5.5, 5.5, metalColor);
    } else {
      const len = wClass === 'dagger' ? 22 : 38;
      ctx.fillStyle = shade(metalColor, 1.25);
      ctx.fillRect(wx - 2, wy - len, 2, len - 2);
      ctx.fillStyle = shade(metalColor, 0.7);
      ctx.fillRect(wx, wy - len, 2, len - 2);
      ctx.fillStyle = '#cfa442';
      ctx.fillRect(wx - 7, wy - 4, 14, 3);
      ctx.fillStyle = '#4a2f1c';
      ctx.fillRect(wx - 2, wy - 1, 4, 10);
    }

    if (weapon && weaponEnchant > 0) {
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(wx + 4, wy - 28, 2, 2);
      ctx.fillStyle = '#7ec8f0';
      ctx.fillRect(wx - 6, wy - 18, 2, 2);
    }

    applyDosDither(ctx, w, h);
  }, [equipment, weaponEnchant, gender, appearanceSeed, activeForm]);

  return (
    <canvas
      ref={canvasRef}
      width={96}
      height={112}
      data-testid="player-doll-canvas"
      data-gender={gender}
      data-appearance-seed={appearanceSeed}
      className={className}
      style={{ imageRendering: 'pixelated' }}
    />
  );
};
