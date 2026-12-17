import { ELEMENT_COLORS, GODS, ITEMS, SPELLS } from './content';
import { resolveShieldVisualProfile } from './firstPersonView';
import type { GodId, ItemDef, SpellId, WeaponElement } from './types';

const iconCache = new Map<string, string>();

const GRID = 24;
const OUT_SIZE = 48; // Exact 2x crisp nearest-neighbor pixel upscale

interface RGB {
  r: number;
  g: number;
  b: number;
}

function parseHex(hex: string): RGB {
  const clean = (hex || '#94a3b8').replace('#', '');
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, '0').slice(0, 6);
  const n = Number.parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function toHex(c: RGB): string {
  return (
    '#' +
    clampByte(c.r).toString(16).padStart(2, '0') +
    clampByte(c.g).toString(16).padStart(2, '0') +
    clampByte(c.b).toString(16).padStart(2, '0')
  );
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

/**
 * Generates a rich 5-stop PS1 pixel-art color ramp with subtle cool-shadow / warm-highlight hue shift:
 * [0]=deepest shadow, [1]=shadow, [2]=base midtone, [3]=lit surface, [4]=crisp specular glint
 */
function makeRamp(baseHex: string, desat = 0.16): [string, string, string, string, string] {
  const raw = parseHex(baseHex);
  const lum = raw.r * 0.299 + raw.g * 0.587 + raw.b * 0.114;
  // Slightly temper hyper-neon saturation toward gritty PS1 dark fantasy while preserving readable color
  const mid: RGB = {
    r: raw.r * (1 - desat) + lum * desat,
    g: raw.g * (1 - desat) + lum * desat,
    b: raw.b * (1 - desat) + lum * desat,
  };
  const coolDark: RGB = { r: 14, g: 16, b: 24 };
  const warmLight: RGB = { r: 246, g: 244, b: 236 };
  return [
    toHex(mixRgb(mid, coolDark, 0.68)),
    toHex(mixRgb(mid, coolDark, 0.36)),
    toHex(mid),
    toHex(mixRgb(mid, warmLight, 0.38)),
    toHex(mixRgb(mid, warmLight, 0.76)),
  ];
}

// Cohesive PS1 dark-fantasy shared material ramps
const STEEL = makeRamp('#98a6b8', 0.08);
const DARK_IRON = makeRamp('#5e6878', 0.1);
const GOLD = makeRamp('#d4a94e', 0.08);
const BRONZE = makeRamp('#a87a46', 0.08);
const WOOD = makeRamp('#7b5436', 0.06);
const LEATHER = makeRamp('#644332', 0.06);
const PARCHMENT = makeRamp('#d6c59e', 0.05);
const BONE = makeRamp('#cfc8b8', 0.06);
const GLASS = makeRamp('#b4cde0', 0.08);
const CRIMSON = makeRamp('#b8383c', 0.08);
const EMERALD = makeRamp('#3b9c5c', 0.1);
const COBALT = makeRamp('#3d7ec4', 0.08);
const VIOLET = makeRamp('#8b54b8', 0.1);
const AMBER = makeRamp('#d9822b', 0.08);
const CYAN = makeRamp('#4ab2c9', 0.1);

/**
 * 24x24 integer pixel canvas with automatic crisp 1px dark-ink silhouette outline & cast drop-shadow.
 */
class PixelGrid {
  private fg: (string | null)[];

  constructor() {
    this.fg = new Array<string | null>(GRID * GRID).fill(null);
  }

  public px(x: number, y: number, color: string): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 2 || ix >= GRID - 2 || iy < 2 || iy >= GRID - 2) return;
    this.fg[iy * GRID + ix] = color;
  }

  public get(x: number, y: number): string | null {
    if (x < 0 || x >= GRID || y < 0 || y >= GRID) return null;
    return this.fg[y * GRID + x];
  }

  public rect(x: number, y: number, w: number, h: number, color: string): void {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.px(x + dx, y + dy, color);
      }
    }
  }

  public line(x0: number, y0: number, x1: number, y1: number, color: string): void {
    if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) {
      return;
    }
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    let guard = 0;
    while (guard++ < 128) {
      this.px(ix0, iy0, color);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  /**
   * Stamps a hand-authored pixel-art sprite template centered on the 24x24 grid.
   * '.' and ' ' are transparent.
   */
  public stamp(rows: string[], palette: Record<string, string>, ox = 0, oy = 0): void {
    const h = rows.length;
    const w = rows.reduce((m, r) => Math.max(m, r.length), 0);
    const startX = Math.floor((GRID - w) / 2) + ox;
    const startY = Math.floor((GRID - h) / 2) + oy;
    for (let ry = 0; ry < h; ry++) {
      const row = rows[ry];
      for (let rx = 0; rx < row.length; rx++) {
        const ch = row[rx];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (col) this.px(startX + rx, startY + ry, col);
      }
    }
  }

  /**
   * Composites the 24x24 pixel art onto a beveled King's Field PS1 stone-iron slot at 48x48 (2x pixel scale).
   */
  public renderToCanvas(
    ctx: CanvasRenderingContext2D,
    accentHex: string,
    isRare: boolean,
  ): void {
    const small = document.createElement('canvas');
    small.width = GRID;
    small.height = GRID;
    const sctx = small.getContext('2d');
    if (!sctx) return;

    // 1. Sculpted dark slate-stone recessed slot backdrop
    const accent = parseHex(accentHex);
    const bgBase: RGB = { r: 22, g: 26, b: 33 };
    const bgTint = toHex(mixRgb(bgBase, accent, 0.11));
    const bgTop = toHex(mixRgb({ r: 16, g: 19, b: 25 }, accent, 0.08));
    const bgBot = toHex(mixRgb({ r: 29, g: 34, b: 43 }, accent, 0.12));

    sctx.fillStyle = bgTint;
    sctx.fillRect(0, 0, GRID, GRID);
    // Subtle vertical recessed gradient via 2x2 pixel dithering
    for (let y = 2; y < GRID - 2; y++) {
      for (let x = 2; x < GRID - 2; x++) {
        if (y < 6 && ((x + y) & 1) === 0) {
          sctx.fillStyle = bgTop;
          sctx.fillRect(x, y, 1, 1);
        } else if (y > GRID - 7 && ((x + y) & 1) === 0) {
          sctx.fillStyle = bgBot;
          sctx.fillRect(x, y, 1, 1);
        }
      }
    }

    // 2. Soft 1px cast shadow offset (+1, +1) beneath the sprite
    sctx.fillStyle = 'rgba(5, 6, 9, 0.58)';
    for (let y = 2; y < GRID - 2; y++) {
      for (let x = 2; x < GRID - 2; x++) {
        if (this.fg[y * GRID + x]) {
          if (x + 1 < GRID - 1 && y + 1 < GRID - 1) {
            sctx.fillRect(x + 1, y + 1, 1, 1);
          }
        }
      }
    }

    // 3. Crisp 1px PS1 dark-ink silhouette outline around painted pixels
    sctx.fillStyle = '#090b10';
    for (let y = 1; y < GRID - 1; y++) {
      for (let x = 1; x < GRID - 1; x++) {
        if (this.fg[y * GRID + x]) continue;
        if (
          this.get(x - 1, y) ||
          this.get(x + 1, y) ||
          this.get(x, y - 1) ||
          this.get(x, y + 1)
        ) {
          sctx.fillRect(x, y, 1, 1);
        }
      }
    }

    // 4. Painted foreground pixels
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const col = this.fg[y * GRID + x];
        if (!col) continue;
        sctx.fillStyle = col;
        sctx.fillRect(x, y, 1, 1);
      }
    }

    // 5. Crisp beveled PS1 stone-iron slot frame (1px dark rim + 1px bevel)
    sctx.fillStyle = '#080a0e';
    sctx.fillRect(0, 0, GRID, 1);
    sctx.fillRect(0, GRID - 1, GRID, 1);
    sctx.fillRect(0, 0, 1, GRID);
    sctx.fillRect(GRID - 1, 0, 1, GRID);

    // Inner recessed bevel (shadow top/left, faint slate rim bottom/right)
    sctx.fillStyle = isRare ? '#6e5c34' : '#2d3440';
    sctx.fillRect(1, 1, GRID - 2, 1);
    sctx.fillRect(1, 1, 1, GRID - 2);
    sctx.fillStyle = isRare ? '#b89a56' : '#535e70';
    sctx.fillRect(1, GRID - 2, GRID - 2, 1);
    sctx.fillRect(GRID - 2, 1, 1, GRID - 2);

    if (isRare) {
      // Tarnished gilded corner rivets for rare / artifact items
      sctx.fillStyle = '#ebd48e';
      sctx.fillRect(1, 1, 2, 2);
      sctx.fillRect(GRID - 3, 1, 2, 2);
      sctx.fillRect(1, GRID - 3, 2, 2);
      sctx.fillRect(GRID - 3, GRID - 3, 2, 2);
    }

    // Upscale 2x cleanly with zero blur
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, OUT_SIZE, OUT_SIZE);
    ctx.drawImage(small, 0, 0, OUT_SIZE, OUT_SIZE);
  }
}

// ============================================================================
// HAND-CRAFTED 24x24 PS1 PIXEL-ART SPRITES — ITEMS
// ============================================================================

function resolveWeaponBladeRamp(item: ItemDef): [string, string, string, string, string] {
  const elem: WeaponElement = item.element ?? 'iron';
  if (elem !== 'iron' && ELEMENT_COLORS[elem]) {
    return makeRamp(ELEMENT_COLORS[elem], 0.14);
  }
  if (item.weaponBrand === 'flaming') return makeRamp('#d96830', 0.12);
  if (item.weaponBrand === 'freezing') return makeRamp('#6ab8dc', 0.1);
  if (item.weaponBrand === 'electrocution') return makeRamp('#d4bc4c', 0.12);
  if (item.weaponBrand === 'venom') return makeRamp('#55a858', 0.12);
  if (item.weaponBrand === 'draining' || item.weaponBrand === 'vampirism') return makeRamp('#8f56a8', 0.12);
  if (item.weaponBrand === 'holyWrath') return makeRamp('#e2c872', 0.08);
  if (item.color && item.isArtifact) return makeRamp(item.color, 0.12);
  return STEEL;
}

function drawItemPixels(g: PixelGrid, item: ItemDef): void {
  const accent = makeRamp(item.color || '#98a6b8', 0.12);
  const basePal: Record<string, string> = {
    '0': accent[0],
    '1': accent[1],
    '2': accent[2],
    '3': accent[3],
    '4': accent[4],
    s: STEEL[1],
    S: STEEL[3],
    X: STEEL[4],
    d: DARK_IRON[0],
    D: DARK_IRON[2],
    g: GOLD[1],
    G: GOLD[3],
    Y: GOLD[4],
    b: BRONZE[1],
    B: BRONZE[3],
    w: WOOD[1],
    W: WOOD[3],
    l: LEATHER[1],
    L: LEATHER[3],
    p: PARCHMENT[1],
    P: PARCHMENT[3],
    Q: PARCHMENT[4],
    o: BONE[1],
    O: BONE[3],
    c: GLASS[2],
    C: GLASS[4],
  };

  if (item.category === 'weapon') {
    const blade = resolveWeaponBladeRamp(item);
    const wPal: Record<string, string> = {
      ...basePal,
      '0': blade[0],
      '1': blade[1],
      '2': blade[2],
      '3': blade[3],
      '4': blade[4],
    };
    const wm: string = item.weaponModel ?? '';
    const wc = item.weaponClass ?? 'sword';

    if (wc === 'dagger' || wm.includes('dagger') || wm === 'quickBlade' || item.id.toLowerCase().includes('quick')) {
      g.stamp(
        [
          '.............43.',
          '............432.',
          '...........4321.',
          '..........4321..',
          '.........4321...',
          '........4321....',
          '.......4321.....',
          '......4321......',
          '....gG321.......',
          '.....G21........',
          '....lGG.........',
          '...lL.gG........',
          '..lL............',
          '.Gg.............',
        ],
        wPal,
      );
      return;
    }

    if (wm === 'rapier') {
      g.stamp(
        [
          '...............4',
          '..............43',
          '.............42.',
          '............42..',
          '...........42...',
          '..........42....',
          '.........42.....',
          '........42......',
          '.......42.......',
          '......42........',
          '....gG2.........',
          '...G.G3g........',
          '..lLG..G........',
          '.lL..gG.........',
          'Gg..............',
        ],
        wPal,
      );
      return;
    }

    if (wm.includes('scimitar') || item.id.toLowerCase().includes('scimitar')) {
      g.stamp(
        [
          '...........443..',
          '..........44321.',
          '...........4321.',
          '..........4321..',
          '.........4321...',
          '........4321....',
          '.......4321.....',
          '......4321......',
          '.....4321.......',
          '....g321........',
          '...gG21.........',
          '...lGG..........',
          '..lL.g..........',
          '.GY.............',
        ],
        wPal,
      );
      return;
    }

    if (wc === 'sword' && (item.twoHanded || wm === 'claymore' || wm === 'voidReaver')) {
      // Massive diagonal King's Field Greatsword / Claymore
      g.stamp(
        [
          '...............4',
          '..............43',
          '.............432',
          '............4321',
          '...........43210',
          '..........43210.',
          '.........43210..',
          '........43210...',
          '.......43210....',
          '....Y.43210.....',
          '.....G3210......',
          '....lGG10.......',
          '...lL..G........',
          '..lL....G.......',
          '.lL......Y......',
          'GY..............',
        ],
        wPal,
      );
      return;
    }

    if (wc === 'sword') {
      // Classic Knightly Longsword / Arming Sword
      g.stamp(
        [
          '..............43',
          '.............432',
          '............4321',
          '...........4321.',
          '..........4321..',
          '.........4321...',
          '........4321....',
          '.......4321.....',
          '......4321......',
          '....gG321.......',
          '.....GG1........',
          '...lL.GG........',
          '..lL...gG.......',
          '.GY.............',
          '.g..............',
        ],
        wPal,
      );
      return;
    }

    if (wc === 'axe' || wm.includes('axe')) {
      const doubleBit = item.twoHanded || item.id.toLowerCase().includes('battle') || item.id.toLowerCase().includes('executioner');
      if (doubleBit) {
        g.stamp(
          [
            '.....43....43...',
            '....4321..4321..',
            '...43210W43210..',
            '...43210G3210...',
            '....321W3210....',
            '.....1wW.21.....',
            '.....wW.........',
            '....wW..........',
            '...wW...........',
            '..wW............',
            '.wW.............',
            '.G..............',
          ],
          wPal,
        );
      } else {
        g.stamp(
          [
            '........443.....',
            '.......43210....',
            '......43210W....',
            '.....43210wG....',
            '.....3210wW.....',
            '......10wW......',
            '.......wW.......',
            '......wW........',
            '.....wW.........',
            '....wW..........',
            '...wW...........',
            '..wW............',
            '.GY.............',
          ],
          wPal,
        );
      }
      return;
    }

    if (wc === 'club' || wm.includes('mace') || wm.includes('flail')) {
      const isFlail = item.id.toLowerCase().includes('flail') || wm.includes('flail');
      if (isFlail) {
        g.stamp(
          [
            '..........43....',
            '........4.321.4.',
            '.........3210...',
            '........421014..',
            '.........101....',
            '........s.1.....',
            '.......S........',
            '......s.........',
            '.....GW.........',
            '....wW..........',
            '...wW...........',
            '..lL............',
            '.GY.............',
          ],
          wPal,
        );
      } else {
        g.stamp(
          [
            '...........4....',
            '.........4.32.4.',
            '..........3210..',
            '........4321034.',
            '.........2101...',
            '........gG10.4..',
            '.......wW.......',
            '......wW........',
            '.....wW.........',
            '....wW..........',
            '...lL...........',
            '..lL............',
            '.GY.............',
          ],
          wPal,
        );
      }
      return;
    }

    if (wc === 'polearm' || wm.includes('trident') || wm.includes('glaive') || wm.includes('spear')) {
      const isTrident = item.id.toLowerCase().includes('trident');
      if (isTrident) {
        g.stamp(
          [
            '...........4..4.',
            '..........43.43.',
            '.........42.42.4',
            '..........2.2.43',
            '..........G32.2.',
            '.........wGG22..',
            '........wW.G....',
            '.......wW.......',
            '......wW........',
            '.....wW.........',
            '....wW..........',
            '...wW...........',
            '..wW............',
            '.gG.............',
          ],
          wPal,
        );
      } else {
        g.stamp(
          [
            '.............44.',
            '............432.',
            '...........4321.',
            '..........43210.',
            '.........43210..',
            '........gG210...',
            '.......wW.G.....',
            '......wW........',
            '.....wW.........',
            '....wW..........',
            '...wW...........',
            '..wW............',
            '.wW.............',
            'gG..............',
          ],
          wPal,
        );
      }
      return;
    }

    if (wc === 'staff') {
      const orb = makeRamp(item.color || '#63c5e8', 0.08);
      g.stamp(
        [
          '...........G4G..',
          '..........G432G.',
          '..........G321G.',
          '...........GGG..',
          '..........wW....',
          '.........wW.....',
          '........wW......',
          '.......wW.......',
          '......wW........',
          '.....wW.........',
          '....wW..........',
          '...wW...........',
          '..wW............',
          '.bB.............',
        ],
        { ...wPal, '1': orb[1], '2': orb[2], '3': orb[3], '4': orb[4] },
      );
      return;
    }

    if (wc === 'bow') {
      g.stamp(
        [
          '......wW........',
          '.......wW.......',
          '........wW.p....',
          '.........wWp..4.',
          '..........wW.43.',
          '..........wWp2..',
          '....WwwwwwwW....',
          '..........wWp...',
          '..........wW....',
          '.........wWp....',
          '........wW.p....',
          '.......wW.......',
          '......wW........',
        ],
        wPal,
      );
      return;
    }

    // Crossbow / Arbalest
    g.stamp(
      [
        '.....sS.........',
        '....sS.......43.',
        '....sS......432.',
        '.....sS....43...',
        '......sS..p2....',
        '.......GWp......',
        '......wWGWsS....',
        '.....wW..p.sS...',
        '....wW......sS..',
        '...wW........sS.',
        '..lL............',
        '.lL.............',
      ],
      wPal,
    );
    return;
  }

  if (item.category === 'armour') {
    const slot = item.armourSlot ?? 'body';

    if (slot === 'shield') {
      const sp = resolveShieldVisualProfile(item);
      const pri = makeRamp(sp.primaryColor, 0.1);
      const trim = makeRamp(sp.trimColor, 0.08);
      const boss = makeRamp(sp.bossColor, 0.06);
      const sPal: Record<string, string> = {
        ...basePal,
        '0': pri[0],
        '1': pri[1],
        '2': pri[2],
        '3': pri[3],
        '4': pri[4],
        t: trim[1],
        T: trim[3],
        r: trim[4],
        b: boss[1],
        B: boss[3],
        Y: boss[4],
      };

      if (sp.shape === 'buckler' || sp.shape === 'mirrorBuckler' || sp.shape === 'gong') {
        g.stamp(
          [
            '....tTTTrt....',
            '..tT333221Tt..',
            '.tT34322211Tt.',
            '.T3322BY1110T.',
            'tT322BYB1110Tt',
            'T3222bBb11000T',
            'T322211110000T',
            '.T2211110000T.',
            '.tT11100000Tt.',
            '..tT100000Tt..',
            '....tTTTTt....',
          ],
          sPal,
        );
      } else if (sp.shape === 'tower' || sp.shape === 'pavise') {
        g.stamp(
          [
            '.tTTTTTTTTTTt.',
            'tT3332TT2211Tt',
            'T34322TT22100T',
            'T33222TT11100T',
            'T3222BYB11000T',
            'T3222bBb11000T',
            'T22222TT10000T',
            'T22211TT10000T',
            'T21111TT00000T',
            'T11111TT00000T',
            'tT1110TT0000Tt',
            '.tTTTTTTTTTTt.',
            '...tTTTTTTt...',
          ],
          sPal,
        );
      } else if (sp.shape === 'dragon') {
        g.stamp(
          [
            'rT....TT....Tr',
            'tTT..T32T..TTt',
            '.T3TT3421TT1T.',
            '.T3333221110T.',
            '.T3322BY1100T.',
            '..T32BYB100T..',
            '..T22bBb100T..',
            '...T221100T...',
            '....T1100T....',
            '.....T10T.....',
            '......TT......',
          ],
          sPal,
        );
      } else {
        // Classic Norman / King's Field Kite Shield
        g.stamp(
          [
            '..tTTTTTTTTt..',
            '.tT33322211Tt.',
            '.T3432TT2110T.',
            '.T3322TT1100T.',
            '.T322BYB1100T.',
            '..T22bBb100T..',
            '..T221TT100T..',
            '...T21TT00T...',
            '...T11TT00T...',
            '....T1000T....',
            '.....T00T.....',
            '......TT......',
          ],
          sPal,
        );
      }
      return;
    }

    if (slot === 'head') {
      if (item.id === 'wizardHat') {
        g.stamp(
          [
            '.......32.....',
            '......321.....',
            '.....3210.....',
            '.....3210.....',
            '....33210.....',
            '....32110.....',
            '...3321100....',
            '...3211000....',
            '...gGGYGGg....',
            '.23322110001..',
            '3322111000000.',
            '.11100000000..',
          ],
          basePal,
        );
      } else if (item.id === 'crownOfWill') {
        g.stamp(
          [
            '.Y....Y....Y..',
            'GYG..GYG..GYG.',
            'gG3G.gG3GgG3g.',
            'gG2GGgG2GG2Gg.',
            'gG321G43212Gg.',
            'gGGGGGGGGGGGg.',
            '.ggggggggggg..',
          ],
          { ...basePal, '1': CYAN[1], '2': CYAN[2], '3': CYAN[3], '4': CYAN[4] },
        );
      } else if (item.id === 'hornedHelm' || item.id === 'wingedGreathelm') {
        g.stamp(
          [
            'O..........O..',
            'Oo..3432..oO..',
            '.oO333221Oo...',
            '..33222110....',
            '..32dd2dd0....',
            '..22d1d1d0....',
            '..2211d100....',
            '..2111d000....',
            '..1110d000....',
            '...110.00.....',
          ],
          basePal,
        );
      } else {
        // Gothic Knight Greathelm / Barbute
        g.stamp(
          [
            '....34432.....',
            '...3433221....',
            '..333222110...',
            '..332221110...',
            '..22ddddd00...',
            '..2211d1100...',
            '..2211d1000...',
            '..2110d0000...',
            '..1110d0000...',
            '..1100d0000...',
            '...10...00....',
          ],
          basePal,
        );
      }
      return;
    }

    if (slot === 'cloak') {
      g.stamp(
        [
          '....gGYGg.....',
          '...3322110....',
          '..343221100...',
          '..332211100...',
          '.33221110000..',
          '.32211100000..',
          '.22111000000..',
          '3221100000000.',
          '2211000100000.',
          '211000.100000.',
          '11000...00000.',
          '.00......000..',
        ],
        basePal,
      );
      return;
    }

    if (slot === 'gloves') {
      g.stamp(
        [
          '.32.32..23.23.',
          '332332..233233',
          '343221..122343',
          '332211..112233',
          '221110..011122',
          '221100..001122',
          '.gGGg....gGGg.',
          '.2110....0112.',
          '.1100....0011.',
          '.1000....0001.',
        ],
        basePal,
      );
      return;
    }

    if (slot === 'boots') {
      g.stamp(
        [
          '.gGGg....gGGg.',
          '.3321....3321.',
          '.3221....3221.',
          '.3210....3210.',
          '.2210....2210.',
          '.2110....2110.',
          '.21100...21100',
          '.221100..22110',
          '.3211000.32110',
          '.ddddddd.ddddd',
        ],
        basePal,
      );
      return;
    }

    if (slot === 'legs') {
      g.stamp(
        [
          '.llllGYGllll..',
          '.33221111000..',
          '.34321..2100..',
          '.33210..2100..',
          '.32210..1100..',
          '.g432g..g321g.',
          '.33210..2100..',
          '.32210..2100..',
          '.22100..1100..',
          '.21100..1000..',
          '.11000..1000..',
        ],
        basePal,
      );
      return;
    }

    // Body Cuirass / Armour / Robe
    const isRobe = item.id.toLowerCase().includes('robe');
    if (isRobe) {
      g.stamp(
        [
          '....23321.....',
          '..3332G2110...',
          '.34321G11000..',
          '332211G100000.',
          '221.21G10.000.',
          '11..21G10..00.',
          '....21G10.....',
          '...321G100....',
          '...221G100....',
          '..3211G0000...',
          '..2110G0000...',
          '..1100G0000...',
        ],
        basePal,
      );
    } else {
      g.stamp(
        [
          '.343.....321..',
          '34322...22110.',
          '3322343221100.',
          '221.34321.000.',
          '....33221.....',
          '....33210.....',
          '....22110.....',
          '....gGYGg.....',
          '...3322110....',
          '...2211000....',
          '...110.000....',
        ],
        basePal,
      );
    }
    return;
  }

  if (item.category === 'potion') {
    const liq = makeRamp(item.color || '#c84248', 0.06);
    g.stamp(
      [
        '.....wWWw.....',
        '.....wWWw.....',
        '....gGGGGg....',
        '.....cCCc.....',
        '.....cCCc.....',
        '....cC432c....',
        '...cC44321c...',
        '..cC4433210c..',
        '..cC3332210c..',
        '..cC3222110c..',
        '..c22211100c..',
        '...c111000c...',
        '....cc00cc....',
      ],
      {
        ...basePal,
        '0': liq[0],
        '1': liq[1],
        '2': liq[2],
        '3': liq[3],
        '4': liq[4],
      },
    );
    return;
  }

  if (item.category === 'scroll') {
    const seal = makeRamp(item.color || '#c84248', 0.08);
    g.stamp(
      [
        '..wWWWWWWWWw..',
        '.wQPQQPPPPPpw.',
        '..pQQPPPPPPp..',
        '..pQPP121PPp..',
        '..pQPP242PPp..',
        '..pQPP121PPp..',
        '..pPPddpddPp..',
        '..pPPpppppp...',
        '..pPPPpdpPPp..',
        '..pPPPPPPPPp..',
        '.wWppppppppWw.',
        '..wWWWWWWWWw..',
      ],
      { ...basePal, '1': seal[1], '2': seal[2], '4': seal[4] },
    );
    return;
  }

  if (item.category === 'wand') {
    const gem = makeRamp(item.color || '#8c62d9', 0.06);
    g.stamp(
      [
        '...........4..',
        '..........434.',
        '.........43234',
        '..........321.',
        '.........gG4..',
        '........wW....',
        '.......wW.....',
        '......gG......',
        '.....wW.......',
        '....wW........',
        '...wW.........',
        '..wW..........',
        '.gG...........',
      ],
      { ...basePal, '1': gem[1], '2': gem[2], '3': gem[3], '4': gem[4] },
    );
    return;
  }

  if (item.category === 'tome') {
    const isMultiBook = Boolean(item.teachesSpellIds && item.teachesSpellIds.length > 1);
    const cover = makeRamp(isMultiBook ? '#583470' : '#2d4e6e', 0.08);
    const sigil = makeRamp(item.color || '#e2be66', 0.06);
    g.stamp(
      [
        '..gGGGGGGGGg..',
        '.gG33222211Gg.',
        '.gG322432110g.',
        '.gG324323110P.',
        '.gG222342100Q.',
        '.gG222221100P.',
        '.gG221111000Q.',
        '.gG211100000P.',
        '.gG111000000Q.',
        '.gG110000000P.',
        '.gGGGGGGGGGGg.',
        '..gPPPPPPPPg..',
      ],
      {
        ...basePal,
        '0': cover[0],
        '1': cover[1],
        '2': cover[2],
        '3': cover[3],
        '4': sigil[4],
      },
    );
    return;
  }

  if (item.category === 'ring') {
    const gem = makeRamp(item.color || '#5ac4e8', 0.06);
    g.stamp(
      [
        '.....343......',
        '....34321.....',
        '....23210.....',
        '...gG121Gg....',
        '..gG.....Gg...',
        '.gY.......Gg..',
        '.GY.......Gg..',
        '.Gg.......Gg..',
        '.gG.......Gg..',
        '..gG.....gg...',
        '...gGGGGgg....',
        '....ggggg.....',
      ],
      { ...basePal, '0': gem[0], '1': gem[1], '2': gem[2], '3': gem[3], '4': gem[4] },
    );
    return;
  }

  if (item.category === 'amulet') {
    const gem = makeRamp(item.color || '#c84248', 0.06);
    g.stamp(
      [
        '..gG......Gg..',
        '.gG........Gg.',
        '.gG........Gg.',
        '..gG......Gg..',
        '...gG....Gg...',
        '....gG..Gg....',
        '.....gGGg.....',
        '....gG43Gg....',
        '...gG4321Gg...',
        '...gG3210Gg...',
        '....gG21Gg....',
        '.....gGGg.....',
      ],
      { ...basePal, '0': gem[0], '1': gem[1], '2': gem[2], '3': gem[3], '4': gem[4] },
    );
    return;
  }

  if (item.category === 'talisman') {
    g.stamp(
      [
        '....33221.....',
        '...3432210....',
        '..332221100...',
        '..32Y222Y00...',
        '..322211100...',
        '..221333100...',
        '..221111000...',
        '...2132300....',
        '...2111000....',
        '....11100.....',
        '.....100......',
      ],
      basePal,
    );
    return;
  }

  if (item.category === 'evocable') {
    const core = makeRamp(item.color || '#5ac4e8', 0.06);
    g.stamp(
      [
        '......GY......',
        '....gG..Gg....',
        '...gG.43.Gg...',
        '..gG.4321.Gg..',
        'gGG..3210..GGg',
        'YGG..2100..GGg',
        '..gG.1000.Gg..',
        '...gG.00.Gg...',
        '....gG..Gg....',
        '......Gg......',
      ],
      { ...basePal, '0': core[0], '1': core[1], '2': core[2], '3': core[3], '4': core[4] },
    );
    return;
  }

  if (item.category === 'ammo') {
    // Leather quiver stuffed with fletched arrows
    g.stamp(
      [
        '.......pP.pP..',
        '......pP.pP...',
        '.....wW.wW.pP.',
        '....wW.wW.pP..',
        '...gGGwW.wW...',
        '...lLLlGwW....',
        '..lLLLllG.....',
        '..lLLllL......',
        '.lLLllL.......',
        '.lLllL........',
        '.gGGg.........',
      ],
      basePal,
    );
    return;
  }

  if (item.category === 'throwable') {
    if (item.effectId === 'throwJavelin') {
      g.stamp(
        [
          '............X.',
          '...........XS.',
          '..........XSs.',
          '.........XS...',
          '........wW....',
          '.......wW.....',
          '......wW......',
          '.....wW.......',
          '....wW........',
          '...wW.........',
          '..pP..........',
          '.pP...........',
        ],
        basePal,
      );
    } else if (item.effectId === 'throwBomb') {
      g.stamp(
        [
          '...........Y4.',
          '..........pY..',
          '.........p....',
          '.....gGGp.....',
          '....DSsss.....',
          '...DSssssd....',
          '..DXSssssdd...',
          '..DSssssddd...',
          '..Dssssdddd...',
          '...Dssdddd....',
          '....ddddd.....',
        ],
        { ...basePal, '4': AMBER[3], Y: GOLD[4] },
      );
    } else {
      // Jagged dungeon throwing stones
      g.stamp(
        [
          '....XSss......',
          '...XSsSDd.....',
          '..XSsSDdd.....',
          '..SssDddd.XS..',
          '...SDddd.XSDd.',
          '....ddd..SDdd.',
          '..........dd..',
        ],
        basePal,
      );
    }
    return;
  }

  // Relic / Ancient Crown / Abyssal Heart
  g.stamp(
    [
      '..Y....Y....Y.',
      '.GYG..GYG..GYG',
      '.gG4G.gG4GgG4g',
      '.gG32GgG32G3Gg',
      '.gG212G43212Gg',
      '.gG101121011Gg',
      '.gGGGGGGGGGGGg',
      '..ggggggggggg.',
    ],
    basePal,
  );
}

// ============================================================================
// HAND-CRAFTED 24x24 PS1 PIXEL-ART SPRITES — ALL 45 SPELLS
// ============================================================================

function drawSpellPixels(g: PixelGrid, spellId: SpellId): void {
  const sp = SPELLS[spellId];
  const r = makeRamp(sp.color || '#63c5e8', 0.08);
  const pal: Record<string, string> = {
    '0': r[0],
    '1': r[1],
    '2': r[2],
    '3': r[3],
    '4': r[4],
    f: AMBER[1],
    F: AMBER[3],
    Y: GOLD[4],
    g: GOLD[1],
    G: GOLD[3],
    s: STEEL[1],
    S: STEEL[3],
    X: STEEL[4],
    o: BONE[1],
    O: BONE[3],
    w: '#f8fafc',
  };

  if (spellId === 'magicDart' || spellId === 'forceLance' || spellId === 'crystalSpear') {
    g.stamp(
      [
        '...........44w',
        '..........4344',
        '.........43234',
        '........43213.',
        '.......32102..',
        '......3210....',
        '.....210......',
        '....210.......',
        '...10.........',
        '..10..........',
        '.0............',
      ],
      pal,
    );
    return;
  }

  if (spellId === 'battlesphere' || spellId === 'orbOfDestruction' || spellId === 'ironShot') {
    g.stamp(
      [
        '....123321....',
        '..1234w43210..',
        '.1234ww432100.',
        '.234433321000.',
        '12343322110000',
        '23332221100000',
        '23222111000000',
        '.222111000000.',
        '.121100000000.',
        '..1100000000..',
        '....000000....',
      ],
      pal,
    );
    return;
  }

  if (spellId === 'shatter') {
    g.stamp(
      [
        '....32...32...',
        '...321..321...',
        '..321..4..10..',
        '.321..4w4..10.',
        '....43www34...',
        '..3..4www4..2.',
        '.321..4w4..210',
        '..21...4...10.',
        '...10.210.00..',
        '......100.....',
      ],
      pal,
    );
    return;
  }

  if (
    spellId === 'fireball' ||
    spellId === 'fireStorm' ||
    spellId === 'scorch' ||
    spellId === 'foxfire' ||
    spellId === 'stickyFlame' ||
    spellId === 'innerFlame'
  ) {
    g.stamp(
      [
        '......1.......',
        '.....121......',
        '....12321.1...',
        '...123Y3212...',
        '..123YYw3210..',
        '..123YwwY210..',
        '.1233YwwY3210.',
        '.1233YYYY3210.',
        '..1233333210..',
        '...12222210...',
        '....111110....',
      ],
      pal,
    );
    return;
  }

  if (
    spellId === 'freeze' ||
    spellId === 'frostNova' ||
    spellId === 'boltOfCold' ||
    spellId === 'absoluteZero'
  ) {
    g.stamp(
      [
        '......4.......',
        '....3.4.3.....',
        '..3..343..3...',
        '...32.4.23....',
        '....23w32.....',
        '44323www32344.',
        '....23w32.....',
        '...32.4.23....',
        '..3..343..3...',
        '....3.4.3.....',
        '......4.......',
      ],
      pal,
    );
    return;
  }

  if (spellId === 'ozocubuArmour' || spellId === 'repelMissiles') {
    g.stamp(
      [
        '..344444443...',
        '.34w43332213..',
        '.34332221103..',
        '.33222431002..',
        '..3224w3102...',
        '..222332002...',
        '...2211001....',
        '....21001.....',
        '.....101......',
      ],
      pal,
    );
    return;
  }

  if (
    spellId === 'airstrike' ||
    spellId === 'lightningBolt' ||
    spellId === 'maxwellCoupling' ||
    spellId === 'chainLightning'
  ) {
    g.stamp(
      [
        '........4w....',
        '.......4w3....',
        '......4w3.....',
        '.....4w3......',
        '....4ww334....',
        '....33www4....',
        '.......4w3....',
        '......4w3.....',
        '.....4w3......',
        '....4w3.......',
        '...43.........',
      ],
      pal,
    );
    return;
  }

  if (spellId === 'mephiticCloud' || spellId === 'venomBolt' || spellId === 'toxicRadiance') {
    g.stamp(
      [
        '....2332......',
        '..234332123...',
        '.23432223432..',
        '.232211232210.',
        '..21101111000.',
        '...100000000..',
        '....32...32...',
        '...342...342..',
        '....2.....2...',
      ],
      pal,
    );
    return;
  }

  if (
    spellId === 'pain' ||
    spellId === 'vampiricDraining' ||
    spellId === 'vileClutch' ||
    spellId === 'agony' ||
    spellId === 'deathChannel'
  ) {
    // Necromantic skull & dark aura
    g.stamp(
      [
        '....23332.....',
        '...23OOOw2....',
        '..23OOOOOO2...',
        '..2O11OO112...',
        '..2O11OO112...',
        '..23OO11OO2...',
        '...23OOOO2....',
        '....2O1O12....',
        '....122221....',
        '.....1001.....',
      ],
      pal,
    );
    return;
  }

  if (
    spellId === 'slow' ||
    spellId === 'confuse' ||
    spellId === 'vulnerableHex' ||
    spellId === 'petrify' ||
    spellId === 'silenceHex'
  ) {
    // Mystic hex eye / sigil
    g.stamp(
      [
        '....23332.....',
        '..234333432...',
        '.23421112432..',
        '234214w412432.',
        '.23421112432..',
        '..234333432...',
        '....23332.....',
        '.....101......',
      ],
      pal,
    );
    return;
  }

  if (spellId === 'haste') {
    g.stamp(
      [
        '.34.....34....',
        '..34....343...',
        '...343...343..',
        '....343...343.',
        '.....34w...34w',
        '....343...343.',
        '...343...343..',
        '..34....343...',
        '.34.....34....',
      ],
      pal,
    );
    return;
  }

  if (
    spellId === 'blink' ||
    spellId === 'beckoning' ||
    spellId === 'dispersal' ||
    spellId === 'manifoldAssault'
  ) {
    // Spatial warp portal & transit spark
    g.stamp(
      [
        '....23432.....',
        '..231...132...',
        '.231..4..132..',
        '.31..4w4..13..',
        '.31.4www4.13..',
        '.31..4w4..13..',
        '.231..4..132..',
        '..231...132...',
        '....23432.....',
      ],
      pal,
    );
    return;
  }

  // Summoning spells (callImp, animateDead, summonLightningSpire, summonHydra)
  g.stamp(
    [
      '..3........3..',
      '.343......343.',
      '..2332222332..',
      '...23433432...',
      '...23w22w32...',
      '...23322332...',
      '....231132....',
      '...12322321...',
      '..12.2112.21..',
      '......11......',
    ],
    pal,
  );
}

// ============================================================================
// HAND-CRAFTED 24x24 PS1 PIXEL-ART SPRITES — ALL 22 GODS
// ============================================================================

function drawGodPixels(g: PixelGrid, godId: GodId): void {
  const god = godId !== 'none' ? GODS[godId] : null;
  const r = makeRamp(god?.color || '#c8ba8c', 0.08);
  const pal: Record<string, string> = {
    '0': r[0],
    '1': r[1],
    '2': r[2],
    '3': r[3],
    '4': r[4],
    s: STEEL[1],
    S: STEEL[3],
    X: STEEL[4],
    g: GOLD[1],
    G: GOLD[3],
    Y: GOLD[4],
    c: CRIMSON[2],
    C: CRIMSON[4],
    e: EMERALD[2],
    E: EMERALD[4],
    o: BONE[1],
    O: BONE[3],
    w: '#f8fafc',
  };

  switch (godId) {
    case 'okawaru':
      // Crossed war-blades & iron crest
      g.stamp(
        [
          'X..........X..',
          'XS...34...SX..',
          '.XS.3432.SX...',
          '..XS3221SX....',
          '...XSsSX......',
          '....sGXs......',
          '...SGGgS......',
          '..SGs.sGS.....',
          '.Gg.....gG....',
          'g.........g...',
        ],
        pal,
      );
      break;
    case 'trog':
      // Horned wrathful crimson bull-skull
      g.stamp(
        [
          '4...........4.',
          '34.........43.',
          '.32.33333.23..',
          '..234333432...',
          '...34003003...',
          '...330w3w03...',
          '...23333332...',
          '....231012....',
          '.....2112.....',
        ],
        pal,
      );
      break;
    case 'wuJian':
      // Twin curved crescent martial blades
      g.stamp(
        [
          '....3443......',
          '..343..343....',
          '.342....243...',
          '.43......34...',
          '.42..4w..24...',
          '.32..w4..23...',
          '..21....12....',
          '...gG..Gg.....',
          '....g..g......',
        ],
        pal,
      );
      break;
    case 'vehumet':
      // Blazing 8-point arcane war star
      g.stamp(
        [
          '......4.......',
          '..3...4...3...',
          '...323w323....',
          '....24w42.....',
          '4434wwwww4344.',
          '....24w42.....',
          '...323w323....',
          '..3...4...3...',
          '......4.......',
        ],
        pal,
      );
      break;
    case 'sifMuna':
      // Open celestial grimoire with luminous eye
      g.stamp(
        [
          '.....343......',
          '....34w43.....',
          '.gGGg343gGGg..',
          'gO3OOgGgOO3Og.',
          'gOO2OgGgO2OOg.',
          'gOOOOgGgOOOOg.',
          'gOO2OgGgO2OOg.',
          'gGGGGGGGGGGGg.',
        ],
        pal,
      );
      break;
    case 'makhleb':
      // Horned demon sigil in hellfire
      g.stamp(
        [
          '3...........3.',
          '34...434...43.',
          '.32.43w34.23..',
          '..233www332...',
          '...23w1w32....',
          '..323111323...',
          '.32..212..23..',
          '......1.......',
        ],
        pal,
      );
      break;
    case 'kikubaaqudgha':
      // Crowned bone-choir skull
      g.stamp(
        [
          '..g.Y.g.Y.g...',
          '..gGGGGGGGg...',
          '..3OOOOOOO3...',
          '.3OOOOOOOOO3..',
          '.3O10OOO01O3..',
          '.3O00OOO00O3..',
          '..3OOO0OOO3...',
          '...3O0O0O3....',
          '....33333.....',
        ],
        pal,
      );
      break;
    case 'hepliaklqana':
      // Ancestral spectral lantern flame
      g.stamp(
        [
          '.....343......',
          '....34w43.....',
          '...34www43....',
          '...334w433....',
          '....23432.....',
          '...gGGGGgg....',
          '....g232g.....',
          '....g121g.....',
          '...gGGGGGg....',
        ],
        pal,
      );
      break;
    case 'dithmenos':
      // Eclipsed shadow crescent moon
      g.stamp(
        [
          '....2343......',
          '..234310......',
          '.2342100......',
          '.342100.......',
          '.342100.......',
          '.342100.......',
          '.2342100......',
          '..234310......',
          '....2343......',
        ],
        pal,
      );
      break;
    case 'qazlal':
      // Spiraling tempest vortex & bolt
      g.stamp(
        [
          '...344432.....',
          '..34211234....',
          '.341.4w..34...',
          '.43.4w43..32..',
          '..32.4w..21...',
          '...21.4w......',
          '.....343......',
          '....32........',
        ],
        pal,
      );
      break;
    case 'elyvilon':
      // Sacred silver healing chalice & halo
      g.stamp(
        [
          '...3444443....',
          '....g4w4g.....',
          '..gG34443Gg...',
          '..gG23332Gg...',
          '...gG222Gg....',
          '....gG2Gg.....',
          '.....gGg......',
          '....gGGGg.....',
          '...gGGGGGg....',
        ],
        pal,
      );
      break;
    case 'gozag':
      // Sovereign golden coin crown
      g.stamp(
        [
          '.Y....Y....Y..',
          'GYG..GYG..GYG.',
          'gGGg.gGGggGGg.',
          'gG4GGgG4GG4Gg.',
          'gG321G43212Gg.',
          'gGGGGGGGGGGGg.',
          '..gG3443Gg....',
          '..gG2332Gg....',
          '...gGGGGg.....',
        ],
        pal,
      );
      break;
    case 'shiningOne':
      // Radiant golden sun-blade
      g.stamp(
        [
          '......w.......',
          '..Y...4...Y...',
          '...Y.343.Y....',
          '....Y343Y.....',
          '.YYYY343YYYY..',
          '....Y343Y.....',
          '...gGGGGGg....',
          '.....gGg......',
          '.....gYg......',
        ],
        pal,
      );
      break;
    case 'zin':
      // Silver scales of solemn law
      g.stamp(
        [
          '......X.......',
          '..XXXXXXXXX...',
          '..S...X...S...',
          '.S.S..X..S.S..',
          'S343S.X.S343S.',
          '.SSS..X..SSS..',
          '......X.......',
          '.....XXX......',
          '....XXXXX.....',
        ],
        pal,
      );
      break;
    case 'ru':
      // Awakened third eye of sacrifice
      g.stamp(
        [
          '......4.......',
          '...2344432....',
          '.23421112432..',
          '234104w401432.',
          '.23421112432..',
          '...2344432....',
          '.....3.3......',
          '....3...3.....',
        ],
        pal,
      );
      break;
    case 'ashenzari':
      // Chained omniscient eye
      g.stamp(
        [
          'sS..23432..Ss.',
          '.sS2344432Ss..',
          '..234101432...',
          '.23410w01432..',
          '..234101432...',
          '.sS2344432Ss..',
          'sS..23432..Ss.',
        ],
        pal,
      );
      break;
    case 'xom':
      // Asymmetric grinning chaos jester mask
      g.stamp(
        [
          '4...........C.',
          '34..33222..cC.',
          '.3334321122c..',
          '..341022012...',
          '..330w22w02...',
          '..233222212...',
          '..231010102...',
          '...2211112....',
          '....22222.....',
        ],
        pal,
      );
      break;
    case 'jiyva':
      // Crowned royal emerald ooze
      g.stamp(
        [
          '....Y.Y.Y.....',
          '...gGGGGGg....',
          '...234432.....',
          '..23443321....',
          '.234w32w321...',
          '.2333222210...',
          '233222211100..',
          '222211110000..',
          '.1111000000...',
        ],
        pal,
      );
      break;
    case 'cheibriados':
      // Serene bronze hourglass of stillness
      g.stamp(
        [
          '.gGGGGGGGGGg..',
          '..g234432g....',
          '...g2342g.....',
          '....g34g......',
          '.....gg.......',
          '....g43g......',
          '...g3443g.....',
          '..g234432g....',
          '.gGGGGGGGGGg..',
        ],
        pal,
      );
      break;
    case 'uskayaw':
      // Crimson dancing crescent flame
      g.stamp(
        [
          '.....43.......',
          '....4321......',
          '...432210.....',
          '..4321.100....',
          '..432...100...',
          '..321..4.10...',
          '...21.43210...',
          '....134321....',
          '.....2321.....',
        ],
        pal,
      );
      break;
    case 'fedhas':
      // Sacred blooming cap-mushroom & sprout
      g.stamp(
        [
          '....23432.....',
          '..234w33432...',
          '.2343332w321..',
          '.23322222110..',
          '..111oOO110...',
          '.....oOO......',
          '...3.oOO.3....',
          '....3oOO3.....',
          '....oOOOO.....',
        ],
        pal,
      );
      break;
    default:
      // Lugonu abyssal dimensional rift
      g.stamp(
        [
          '......4.......',
          '.....434......',
          '....43134.....',
          '...4310134....',
          '..4310w0134...',
          '...4310134....',
          '....43134.....',
          '.....434......',
          '......4.......',
        ],
        pal,
      );
      break;
  }
}

// ============================================================================
// PUBLIC CACHED ICON DATA-URL API
// ============================================================================

function renderPixelIconToDataUrl(
  cacheKey: string,
  accentHex: string,
  drawFn: (g: PixelGrid) => void,
  isRare = false,
): string {
  const cached = iconCache.get(cacheKey);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';

  const canvas = document.createElement('canvas');
  canvas.width = OUT_SIZE;
  canvas.height = OUT_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const grid = new PixelGrid();
  drawFn(grid);
  grid.renderToCanvas(ctx, accentHex, isRare);

  const url = canvas.toDataURL('image/png');
  iconCache.set(cacheKey, url);
  return url;
}

export function getSpellIconUrl(spellId: SpellId): string {
  const sp = SPELLS[spellId];
  return renderPixelIconToDataUrl(
    `psx-spell:${spellId}`,
    sp?.color ?? '#63c5e8',
    (g) => drawSpellPixels(g, spellId),
    false,
  );
}

export function getItemIconUrl(itemId: string): string {
  const item = ITEMS[itemId];
  if (!item) return '';
  return renderPixelIconToDataUrl(
    `psx-item:${itemId}`,
    item.color ?? '#98a6b8',
    (g) => drawItemPixels(g, item),
    item.rarity === 'rare' ||
      item.rarity === 'epic' ||
      item.rarity === 'legendary' ||
      Boolean(item.isArtifact),
  );
}

export function getGodIconUrl(godId: GodId): string {
  const god = godId !== 'none' ? GODS[godId] : null;
  return renderPixelIconToDataUrl(
    `psx-god:${godId}`,
    god?.color ?? '#d4a94e',
    (g) => drawGodPixels(g, godId),
    true,
  );
}
