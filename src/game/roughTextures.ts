import * as THREE from 'three';

export type RoughSurfaceKind =
  | 'roughStone'
  | 'cobbleHearth'
  | 'charredSoot'
  | 'agedBronze'
  | 'hammeredIron'
  | 'roughSteel'
  | 'roughWood'
  | 'roughCloth'
  | 'roughLeather'
  | 'weatheredBone'
  | 'glowingEmber'
  | 'chitin';

interface CachedRoughPair {
  map: THREE.Texture;
  bumpMap: THREE.Texture;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function createDataPair(kind: RoughSurfaceKind, size = 64): CachedRoughPair {
  const seed = Array.from(kind).reduce((acc, ch) => acc * 131 + ch.charCodeAt(0), 7919);
  const rng = makeRng(seed);
  const colorData = new Uint8Array(size * size * 4);
  const bumpData = new Uint8Array(size * size * 4);

  // Precompute rough cell grid for stone/cobble mortar seams or wood/metal streaks
  const cellNoise = new Float32Array(16 * 16);
  for (let i = 0; i < cellNoise.length; i++) cellNoise[i] = rng();

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const bayer = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * 0.14;
      const fine = (rng() - 0.5) * 0.24;

      let lum = 0.78;
      let bump = 0.55;

      if (kind === 'roughStone' || kind === 'cobbleHearth' || kind === 'charredSoot') {
        const rows = kind === 'cobbleHearth' ? 4 : 6;
        const cols = kind === 'cobbleHearth' ? 3 : 4;
        const rowH = size / rows;
        const colW = size / cols;
        const r = Math.floor(y / rowH);
        const sx = (x + (r % 2) * (colW * 0.5)) % size;
        const c = Math.floor(sx / colW);
        const lx = (sx % colW) / colW;
        const ly = (y % rowH) / rowH;
        const mortar =
          lx < 0.08 || lx > 0.92 || ly < 0.1 || ly > 0.9;
        const blockShade = cellNoise[((r * 7 + c * 3) & 255)] * 0.28;
        const pit = rng() < 0.12 ? -0.26 : rng() < 0.06 ? 0.14 : 0;
        const crack =
          Math.abs(Math.sin(x * 0.27 + r * 2.1) * Math.cos(y * 0.21 - c * 1.7)) > 0.93
            ? -0.22
            : 0;
        if (mortar) {
          lum = kind === 'charredSoot' ? 0.22 : 0.36;
          bump = 0.12;
        } else {
          const base = kind === 'charredSoot' ? 0.42 : kind === 'cobbleHearth' ? 0.72 : 0.76;
          lum = base + blockShade - 0.12 + pit + crack + fine * 0.85;
          bump = 0.62 + blockShade * 0.6 + pit * 1.1 + crack * 1.1 + fine * 0.6;
        }
      } else if (kind === 'agedBronze' || kind === 'hammeredIron' || kind === 'roughSteel') {
        // Hammered dimples + directional brushed/scratched patina
        const dx = Math.sin(x * 0.48 + y * 0.14) * Math.cos(y * 0.44 - x * 0.11);
        const streak = (Math.sin(y * 0.65 + cellNoise[x & 15] * 3) * 0.08);
        const dimple = dx * 0.14;
        const pit = rng() < 0.1 ? -0.22 : rng() < 0.07 ? 0.16 : 0;
        const base = kind === 'hammeredIron' ? 0.68 : kind === 'agedBronze' ? 0.74 : 0.82;
        lum = base + dimple + streak + pit + fine * 0.75;
        bump = 0.56 + dimple * 1.4 + pit * 1.3 + fine * 0.65;
      } else if (kind === 'roughWood') {
        const grain = Math.sin((x + Math.sin(y * 0.18) * 3.5) * 0.55) * 0.14;
        const plankSeam = x % 16 === 0 || x % 16 === 15 ? -0.28 : 0;
        lum = 0.74 + grain + plankSeam + fine * 0.7;
        bump = 0.58 + grain * 1.2 + plankSeam * 1.4 + fine * 0.55;
      } else if (kind === 'roughCloth' || kind === 'roughLeather') {
        const weave =
          kind === 'roughCloth'
            ? (((x + y) & 1) === 0 ? 0.09 : -0.09) + ((x & 3) === 0 || (y & 3) === 0 ? -0.08 : 0.04)
            : Math.sin(x * 0.55) * Math.sin(y * 0.55) * 0.12;
        lum = 0.76 + weave + fine * 0.75;
        bump = 0.55 + weave * 1.4 + fine * 0.7;
      } else if (kind === 'weatheredBone') {
        const pore = rng() < 0.11 ? -0.24 : 0;
        const striation = Math.sin(y * 0.35 + Math.sin(x * 0.2)) * 0.08;
        lum = 0.82 + striation + pore + fine * 0.65;
        bump = 0.6 + striation + pore * 1.4 + fine * 0.6;
      } else if (kind === 'chitin') {
        const ridge = Math.sin(y * 0.5 + Math.cos(x * 0.25) * 1.2) * 0.15;
        const spec = rng() < 0.08 ? 0.18 : rng() < 0.1 ? -0.2 : 0;
        lum = 0.76 + ridge + spec + fine * 0.7;
        bump = 0.58 + ridge * 1.4 + spec + fine * 0.6;
      } else {
        // glowingEmber: cracked charcoal crust over molten veins
        const vein = Math.abs(Math.sin(x * 0.34 + y * 0.22) + Math.cos(y * 0.38 - x * 0.18)) < 0.38;
        lum = vein ? 1.0 : 0.36 + fine * 0.6;
        bump = vein ? 0.2 : 0.78 + fine * 0.5;
      }

      // Quantize to authentic PSX rough tactile stepping
      const qLum = Math.max(0.14, Math.min(1.0, Math.round((lum + bayer) * 10) / 10));
      const qBump = Math.max(0.05, Math.min(1.0, Math.round((bump + bayer * 0.5) * 12) / 12));

      // Subtle patina/warmth tint baked into diffuse map for rich character
      let rMul = 1.0;
      let gMul = 1.0;
      let bMul = 1.0;
      if (kind === 'agedBronze' && rng() < 0.09) {
        // Occasional verdigris fleck on rough bronze
        rMul = 0.72;
        gMul = 1.05;
        bMul = 0.88;
      } else if (kind === 'cobbleHearth' && y > size * 0.55 && rng() < 0.18) {
        // Soot darkening on lower hearth masonry
        rMul = 0.82;
        gMul = 0.78;
        bMul = 0.74;
      } else if (kind === 'glowingEmber') {
        if (qLum > 0.85) {
          rMul = 1.0;
          gMul = 0.86;
          bMul = 0.48;
        } else {
          rMul = 0.78;
          gMul = 0.36;
          bMul = 0.22;
        }
      }

      colorData[idx] = Math.min(255, Math.max(0, Math.round(qLum * 255 * rMul)));
      colorData[idx + 1] = Math.min(255, Math.max(0, Math.round(qLum * 255 * gMul)));
      colorData[idx + 2] = Math.min(255, Math.max(0, Math.round(qLum * 255 * bMul)));
      colorData[idx + 3] = 255;

      const bVal = Math.min(255, Math.max(0, Math.round(qBump * 255)));
      bumpData[idx] = bVal;
      bumpData[idx + 1] = bVal;
      bumpData[idx + 2] = bVal;
      bumpData[idx + 3] = 255;
    }
  }

  const map = new THREE.DataTexture(colorData, size, size, THREE.RGBAFormat);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.NearestFilter;
  map.generateMipmaps = false;
  map.needsUpdate = true;

  const bumpMap = new THREE.DataTexture(bumpData, size, size, THREE.RGBAFormat);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.magFilter = THREE.NearestFilter;
  bumpMap.minFilter = THREE.NearestFilter;
  bumpMap.generateMipmaps = false;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

const ROUGH_CACHE = new Map<string, CachedRoughPair>();

function getSharedRoughTexturesKeyed(
  kind: RoughSurfaceKind,
  repeat?: [number, number],
): CachedRoughPair {
  const rx = repeat?.[0] ?? 1;
  const ry = repeat?.[1] ?? 1;
  const key = `${kind}:${rx}x${ry}`;
  let pair = ROUGH_CACHE.get(key);
  if (!pair) {
    pair = createDataPair(kind, 64);
    if (rx !== 1 || ry !== 1) {
      pair.map.repeat.set(rx, ry);
      pair.bumpMap.repeat.set(rx, ry);
    }
    ROUGH_CACHE.set(key, pair);
  }
  return pair;
}

export function getSharedRoughTextures(kind: RoughSurfaceKind): CachedRoughPair {
  return getSharedRoughTexturesKeyed(kind);
}

export interface RoughMaterialOptions {
  color: THREE.ColorRepresentation;
  roughness?: number;
  metalness?: number;
  bumpScale?: number;
  repeat?: [number, number];
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  doubleSide?: boolean;
  transparent?: boolean;
  opacity?: number;
}

/**
 * Creates a rough-textured PSX MeshStandardMaterial backed by cached procedural
 * diffuse grain + linear bump relief so every newly authored 3D model has tactile rough surfaces.
 */
export function createRoughSurfaceMaterial(
  kind: RoughSurfaceKind,
  opts: RoughMaterialOptions,
): THREE.MeshStandardMaterial {
  const pair = getSharedRoughTexturesKeyed(kind, opts.repeat);
  const defaultRoughness =
    kind === 'roughSteel'
      ? 0.56
      : kind === 'agedBronze' || kind === 'hammeredIron'
        ? 0.64
        : kind === 'chitin'
          ? 0.62
          : 0.92;
  const defaultMetalness =
    kind === 'roughSteel'
      ? 0.62
      : kind === 'agedBronze'
        ? 0.58
        : kind === 'hammeredIron'
          ? 0.52
          : 0.06;

  return new THREE.MeshStandardMaterial({
    color: opts.color,
    map: pair.map,
    bumpMap: pair.bumpMap,
    bumpScale: opts.bumpScale ?? 0.045,
    roughness: opts.roughness ?? defaultRoughness,
    metalness: opts.metalness ?? defaultMetalness,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    flatShading: true,
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}
