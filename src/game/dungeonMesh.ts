import * as THREE from 'three';
import { GODS } from './content';
import { ALL_BIOMES, getTile, gridToWorldCenter } from './dungeon';
import { buildDungeonStairs3D } from './dungeonStairs3d';
import { createRoughSurfaceMaterial } from './roughTextures';
import { buildPsxGodShrineSculpture } from './templeWorlds';
import { buildPsxHumanoidRig } from './psxModels';
import { getLootGlowSpriteTexture } from './psxLootModels';
import type { RoomTextureSet } from './textures';
import type { DungeonBiome, DungeonLayout, DungeonTile, FloorStyle } from './types';

interface QuadAccumulator {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

function createAccumulator(): QuadAccumulator {
  return { positions: [], normals: [], uvs: [], indices: [] };
}

function pushQuad(
  acc: QuadAccumulator,
  v0: [number, number, number],
  v1: [number, number, number],
  v2: [number, number, number],
  v3: [number, number, number],
  u0: number,
  vUv0: number,
  u1: number,
  vUv1: number,
): void {
  const base = acc.positions.length / 3;

  const e1x = v1[0] - v0[0];
  const e1y = v1[1] - v0[1];
  const e1z = v1[2] - v0[2];
  const e2x = v2[0] - v0[0];
  const e2y = v2[1] - v0[1];
  const e2z = v2[2] - v0[2];
  let nx = e1y * e2z - e1z * e2y;
  let ny = e1z * e2x - e1x * e2z;
  let nz = e1x * e2y - e1y * e2x;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;

  acc.positions.push(
    v0[0], v0[1], v0[2],
    v1[0], v1[1], v1[2],
    v2[0], v2[1], v2[2],
    v3[0], v3[1], v3[2],
  );
  acc.normals.push(
    nx, ny, nz,
    nx, ny, nz,
    nx, ny, nz,
    nx, ny, nz,
  );
  acc.uvs.push(
    u0, vUv0,
    u1, vUv0,
    u1, vUv1,
    u0, vUv1,
  );
  acc.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function finalizeGeometry(acc: QuadAccumulator): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(acc.positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(acc.normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uvs, 2));
  geo.setIndex(acc.indices);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function tileCornerHeights(tile: DungeonTile): {
  nw: number;
  ne: number;
  sw: number;
  se: number;
} {
  if (tile.cornerHeights) {
    return tile.cornerHeights;
  }
  if (!tile.rampDir) {
    return {
      nw: tile.elevation,
      ne: tile.elevation,
      sw: tile.elevation,
      se: tile.elevation,
    };
  }
  const lo = tile.rampLowY;
  const hi = tile.rampHighY;
  switch (tile.rampDir) {
    case 'N':
      return { nw: hi, ne: hi, sw: lo, se: lo };
    case 'S':
      return { nw: lo, ne: lo, sw: hi, se: hi };
    case 'E':
      return { nw: lo, ne: hi, sw: lo, se: hi };
    case 'W':
      return { nw: hi, ne: lo, sw: hi, se: lo };
  }
}

/**
 * Emits a continuous smooth sloped 3D ramp surface with a solid underside.
 * Edge risers / cheek walls are emitted cleanly by emitSide ONLY where a true
 * elevation step exists between neighboring tiles, so connected multi-tile ramps
 * fuse into one silky-smooth slope with zero jagged seams or internal walls.
 */
function emitSlopedRamp(
  rampAcc: QuadAccumulator,
  wallAcc: QuadAccumulator,
  tile: DungeonTile,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
): void {
  const h = tileCornerHeights(tile);
  const lo = Math.min(h.nw, h.ne, h.sw, h.se);
  const baseBot = lo - 0.45;

  // Smooth continuous sloped top surface matching tileCornerHeights(tile)
  pushQuad(
    rampAcc,
    [x0, h.nw, z0],
    [x0, h.sw, z1],
    [x1, h.se, z1],
    [x1, h.ne, z0],
    0,
    0,
    1,
    1,
  );

  // Solid underside beneath the ramp so looking up from a chasm never turns invisible
  pushQuad(
    wallAcc,
    [x0, baseBot, z0],
    [x1, baseBot, z0],
    [x1, baseBot, z1],
    [x0, baseBot, z1],
    0,
    0,
    1,
    1,
  );
}

export interface BuiltDungeonGroup {
  group: THREE.Group;
  brazierFlames: THREE.Mesh[];
  doorPivots: Map<string, THREE.Object3D>;
  vaultChestRefs: Map<string, { lid: THREE.Object3D; glowGroup?: THREE.Object3D }>;
  update?: (timeSec: number) => void;
  dispose: () => void;
}

const BIOME_TRIM_COLORS: Record<DungeonBiome, number> = {
  caves: 0x5c5347,
  forest: 0x304532,
  castle: 0x59564c,
  crypt: 0x45403b,
  volcano: 0x4a241b,
  ice: 0x5386a6,
  swamp: 0x384d32,
  red_night: 0x7a2c22,
  marble: 0x6b2f2c,
  meat: 0x5c1a1a,
  mire: 0x1d332c,
  bone: 0x473d30,
  rust: 0x3b211a,
  salt_flats: 0x8ea6b0,
  fungal_grotto: 0x5c4373,
  obsidian_citadel: 0x3d3145,
  sunken_ruins: 0x386666,
  amber_dunes: 0x9e7438,
  basalt_columns: 0x3c434d,
  petrified_grove: 0x736c62,
  crimson_sanctuary: 0x7d2622,
  crystal_caverns: 0x4b7496,
  abyss: 0x7e22ce,
};

export const OPEN_SKY_SOLID_WALL_HEIGHT = 7.6; // Two full 3.8m dungeon tiles high so unjumpable walls unmistakably tower above max jump height
export const MIN_INDOOR_SOLID_WALL_HEIGHT = 5.2;

export function computeWallTopForNeighbor(nb: DungeonTile): number {
  const nbHigh = nb.rampDir ? Math.max(nb.rampLowY, nb.rampHighY) : nb.elevation;
  if (nb.openSky) {
    return Math.max(nb.ceilingY, nbHigh + OPEN_SKY_SOLID_WALL_HEIGHT);
  }
  return Math.max(nb.ceilingY, nbHigh + MIN_INDOOR_SOLID_WALL_HEIGHT);
}

export function buildMergedDungeonGroup(
  dungeon: DungeonLayout,
  textures: RoomTextureSet,
  flameTexture: THREE.CanvasTexture,
  isSoftwareGl: boolean,
): BuiltDungeonGroup {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const doorPivots = new Map<string, THREE.Object3D>();
  const vaultChestRefs = new Map<string, { lid: THREE.Object3D; glowGroup?: THREE.Object3D }>();
  const swayTargets: Array<{ obj: THREE.Object3D; amp: number; speed: number; phase: number; axis: 'x' | 'z' }> = [];
  const pulseTargets: Array<{ obj: THREE.Object3D; baseScale: number; amp: number; speed: number; phase: number }> = [];
  const glowSpriteTex = getLootGlowSpriteTexture();
  const addInteractableHalo = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    colorHex: number | THREE.Color,
    size: number,
    opacity = 0.76,
    pulseSpeed = 2.8,
    pulseAmp = 0.14,
  ): THREE.Sprite | null => {
    if (!glowSpriteTex) return null;
    const mat = new THREE.SpriteMaterial({
      map: glowSpriteTex,
      color: colorHex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(mat);
    const spr = new THREE.Sprite(mat);
    spr.position.set(x, y, z);
    spr.scale.setScalar(size);
    spr.frustumCulled = false;
    parent.add(spr);
    pulseTargets.push({
      obj: spr,
      baseScale: size,
      amp: pulseAmp,
      speed: pulseSpeed,
      phase: x * 0.37 + z * 0.53,
    });
    return spr;
  };

  const floorAccs: Record<FloorStyle, QuadAccumulator> = {
    caves: createAccumulator(),
    forest: createAccumulator(),
    castle: createAccumulator(),
    crypt: createAccumulator(),
    volcano: createAccumulator(),
    ice: createAccumulator(),
    swamp: createAccumulator(),
    red_night: createAccumulator(),
    marble: createAccumulator(),
    meat: createAccumulator(),
    flagstone: createAccumulator(),
    mire: createAccumulator(),
    bone: createAccumulator(),
    rust: createAccumulator(),
    lava: createAccumulator(),
    boardwalk: createAccumulator(),
    salt_flats: createAccumulator(),
    fungal_grotto: createAccumulator(),
    obsidian_citadel: createAccumulator(),
    sunken_ruins: createAccumulator(),
    amber_dunes: createAccumulator(),
    basalt_columns: createAccumulator(),
    petrified_grove: createAccumulator(),
    crimson_sanctuary: createAccumulator(),
    crystal_caverns: createAccumulator(),
    abyss: createAccumulator(),
  };

  const wallAccs: Record<DungeonBiome, QuadAccumulator> = {
    caves: createAccumulator(),
    forest: createAccumulator(),
    castle: createAccumulator(),
    crypt: createAccumulator(),
    volcano: createAccumulator(),
    ice: createAccumulator(),
    swamp: createAccumulator(),
    red_night: createAccumulator(),
    marble: createAccumulator(),
    meat: createAccumulator(),
    mire: createAccumulator(),
    bone: createAccumulator(),
    rust: createAccumulator(),
    salt_flats: createAccumulator(),
    fungal_grotto: createAccumulator(),
    obsidian_citadel: createAccumulator(),
    sunken_ruins: createAccumulator(),
    amber_dunes: createAccumulator(),
    basalt_columns: createAccumulator(),
    petrified_grove: createAccumulator(),
    crimson_sanctuary: createAccumulator(),
    crystal_caverns: createAccumulator(),
    abyss: createAccumulator(),
  };

  const stairAcc = createAccumulator();
  const platformAcc = createAccumulator();
  const ceilAcc = createAccumulator();

  const ts = dungeon.tileSize;
  const half = ts * 0.5;
  const wallUvTileH = ts; // Match horizontal tile size (3.8m) so walls visibly stack 2 full tiles tall!

  // Precompute solid border parapet cap heights so solid walls are chunky thick stone blocks, never paper-thin planes!
  const gs = dungeon.gridSize;
  const solidCapY = new Float32Array(gs * gs);
  const solidCapBiome: (DungeonBiome | null)[] = new Array(gs * gs).fill(null);
  solidCapY.fill(-9999);

  for (let gz = 0; gz < gs; gz++) {
    for (let gx = 0; gx < gs; gx++) {
      const tile = getTile(dungeon, gx, gz);
      if (!tile || !tile.solid) continue;

      let maxTop = -9999;
      let biome: DungeonBiome | null = null;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dz === 0) continue;
          const nb = getTile(dungeon, gx + dx, gz + dz);
          if (!nb || nb.solid) continue;
          const wt = computeWallTopForNeighbor(nb);
          if (wt > maxTop) {
            maxTop = wt;
            biome = nb.wallStyle;
          }
        }
      }
      if (maxTop > -9000 && biome) {
        const idx = gz * gs + gx;
        solidCapY[idx] = maxTop;
        solidCapBiome[idx] = biome;
      }
    }
  }

  for (let gz = 0; gz < gs; gz++) {
    for (let gx = 0; gx < gs; gx++) {
      const tile = getTile(dungeon, gx, gz);
      if (!tile) continue;

      const cx = gridToWorldCenter(gx, gs, ts);
      const cz = gridToWorldCenter(gz, gs, ts);
      const x0 = cx - half;
      const x1 = cx + half;
      const z0 = cz - half;
      const z1 = cz + half;

      // 0. Solid border parapet top cap (SKIP COMPLETELY in open-field ambushes so there are ZERO walls!)
      if (tile.solid) {
        if (!dungeon.isOpenField) {
          const idx = gz * gs + gx;
          const capY = solidCapY[idx];
          const capBiome = solidCapBiome[idx];
          if (capY > -9000 && capBiome) {
            const capAcc = wallAccs[capBiome] ?? wallAccs.marble;
            pushQuad(capAcc, [x0, capY, z0], [x0, capY, z1], [x1, capY, z1], [x1, capY, z0], 0, 0, 1, 1);

            const emitCapEdge = (nbGx: number, nbGz: number, ax: number, az: number, bx: number, bz: number) => {
              const nb = getTile(dungeon, nbGx, nbGz);
              const outerDrop = OPEN_SKY_SOLID_WALL_HEIGHT + 1.2;
              if (!nb) {
                const dropBot = capY - outerDrop;
                pushQuad(capAcc, [ax, dropBot, az], [bx, dropBot, bz], [bx, capY, bz], [ax, capY, az], 0, 0, 1, outerDrop / wallUvTileH);
                return;
              }
              if (!nb.solid) return;
              const nbCap = solidCapY[nbGz * gs + nbGx];
              if (nbCap < -9000) {
                const dropBot = capY - outerDrop;
                pushQuad(capAcc, [ax, dropBot, az], [bx, dropBot, bz], [bx, capY, bz], [ax, capY, az], 0, 0, 1, outerDrop / wallUvTileH);
              } else if (capY > nbCap + 0.04) {
                const vSpan = (capY - nbCap) / wallUvTileH;
                pushQuad(capAcc, [ax, nbCap - 0.02, az], [bx, nbCap - 0.02, bz], [bx, capY, bz], [ax, capY, az], 0, 0, 1, vSpan);
              }
            };

            emitCapEdge(gx, gz - 1, x1, z0, x0, z0);
            emitCapEdge(gx, gz + 1, x0, z1, x1, z1);
            emitCapEdge(gx - 1, gz, x0, z0, x0, z1);
            emitCapEdge(gx + 1, gz, x1, z1, x1, z0);
          }
        }
        continue;
      }

      const h = tileCornerHeights(tile);
      const cy = tile.ceilingY;
      const wAcc = wallAccs[tile.wallStyle] ?? wallAccs.marble;

      // 1. Floor, Smooth Sloped Stone Ramp, or Elevated Jumping Platform Pedestal
      if (tile.rampDir) {
        const rampFloorAcc = floorAccs[tile.floorStyle] ?? floorAccs.flagstone;
        emitSlopedRamp(rampFloorAcc, wAcc, tile, x0, x1, z0, z1);
      } else if (tile.isPlatform) {
        const topY = tile.elevation;
        const botY = Math.min(tile.pitFloorY, topY - 0.55);
        // Sunken chasm floor underneath the platform
        pushQuad(
          floorAccs.flagstone,
          [x0, botY, z0],
          [x0, botY, z1],
          [x1, botY, z1],
          [x1, botY, z0],
          0, 0, 1, 1,
        );
        // Glowing rune-rimmed jumping stone slab slightly inset for crisp silhouette
        const inset = 0.2;
        const px0 = x0 + inset;
        const px1 = x1 - inset;
        const pz0 = z0 + inset;
        const pz1 = z1 - inset;
        const slabBot = topY - 0.48;

        // Top landing pad
        pushQuad(platformAcc, [px0, topY, pz0], [px0, topY, pz1], [px1, topY, pz1], [px1, topY, pz0], 0, 0, 1, 1);
        // Solid underside of landing pad so looking up from chasm never turns invisible
        pushQuad(wAcc, [px0, slabBot, pz0], [px1, slabBot, pz0], [px1, slabBot, pz1], [px0, slabBot, pz1], 0, 0, 1, 1);
        // Slab rim sides
        pushQuad(wAcc, [px0, slabBot, pz1], [px1, slabBot, pz1], [px1, topY, pz1], [px0, topY, pz1], 0, 0, 1, 0.25);
        pushQuad(wAcc, [px1, slabBot, pz0], [px0, slabBot, pz0], [px0, topY, pz0], [px1, topY, pz0], 0, 0, 1, 0.25);
        pushQuad(wAcc, [px0, slabBot, pz0], [px0, slabBot, pz1], [px0, topY, pz1], [px0, topY, pz0], 0, 0, 1, 0.25);
        pushQuad(wAcc, [px1, slabBot, pz1], [px1, slabBot, pz0], [px1, topY, pz0], [px1, topY, pz1], 0, 0, 1, 0.25);
        // Support stone column underneath platform down to chasm floor
        if (slabBot > botY + 0.04) {
          const pHalf = 0.56;
          const sx0 = cx - pHalf;
          const sx1 = cx + pHalf;
          const sz0 = cz - pHalf;
          const sz1 = cz + pHalf;
          const sv = (slabBot - botY) / wallUvTileH;
          pushQuad(wAcc, [sx0, botY - 0.05, sz1], [sx1, botY - 0.05, sz1], [sx1, slabBot + 0.02, sz1], [sx0, slabBot + 0.02, sz1], 0, 0, 0.5, sv);
          pushQuad(wAcc, [sx1, botY - 0.05, sz0], [sx0, botY - 0.05, sz0], [sx0, slabBot + 0.02, sz0], [sx1, slabBot + 0.02, sz0], 0, 0, 0.5, sv);
          pushQuad(wAcc, [sx0, botY - 0.05, sz0], [sx0, botY - 0.05, sz1], [sx0, slabBot + 0.02, sz1], [sx0, slabBot + 0.02, sz0], 0, 0, 0.5, sv);
          pushQuad(wAcc, [sx1, botY - 0.05, sz1], [sx1, botY - 0.05, sz0], [sx1, slabBot + 0.02, sz0], [sx1, slabBot + 0.02, sz1], 0, 0, 0.5, sv);
        }
      } else {
        const fAcc = floorAccs[tile.floorStyle] ?? floorAccs.flagstone;
        pushQuad(
          fAcc,
          [x0, h.nw, z0],
          [x0, h.sw, z1],
          [x1, h.se, z1],
          [x1, h.ne, z0],
          0, 0, 1, 1,
        );
      }

      // 2. Ceiling quad (skip for open-air sky tiles!)
      if (!tile.openSky) {
        pushQuad(
          ceilAcc,
          [x0, cy, z0],
          [x1, cy, z0],
          [x1, cy, z1],
          [x0, cy, z1],
          0, 0, 1, 1,
        );
      }

      // 3. Walls, parapets, ceiling lintels & elevation/chasm risers
      const minEdgeFloor = tile.isPlatform
        ? Math.min(tile.pitFloorY, tile.elevation - 0.55)
        : Math.min(h.nw, h.ne, h.sw, h.se);

      const emitSide = (
        nbGx: number,
        nbGz: number,
        ax: number,
        az: number,
        bx: number,
        bz: number,
        edgeY0: number,
        edgeY1: number,
        dir: 'N' | 'S' | 'W' | 'E',
      ) => {
        const nb = getTile(dungeon, nbGx, nbGz);
        if (!nb || nb.solid) {
          if (dungeon.isOpenField) return; // ZERO walls in open-field ambushes!
          const bot = Math.min(edgeY0, edgeY1, minEdgeFloor) - 0.35;
          const nbCap = nb ? solidCapY[nbGz * gs + nbGx] : -9999;
          const ownTop = computeWallTopForNeighbor(tile);
          const wallTop = nbCap > -9000 ? Math.max(ownTop, nbCap) : ownTop;
          const vSpan = (wallTop - bot) / wallUvTileH;
          pushQuad(wAcc, [ax, bot, az], [bx, bot, bz], [bx, wallTop + 0.01, bz], [ax, wallTop + 0.01, az], 0, 0, 1, vSpan);
          return;
        }

        if (!tile.openSky && !nb.openSky && cy > nb.ceilingY + 0.05) {
          const vSpan = (cy - nb.ceilingY) / wallUvTileH;
          pushQuad(wAcc, [ax, nb.ceilingY - 0.02, az], [bx, nb.ceilingY - 0.02, bz], [bx, cy + 0.02, bz], [ax, cy + 0.02, az], 0, 0, 1, vSpan);
        } else if (tile.openSky && !nb.openSky) {
          const facadeTop = Math.max(nb.ceilingY + 1.4, tile.elevation + OPEN_SKY_SOLID_WALL_HEIGHT);
          const vSpan = (facadeTop - nb.ceilingY) / wallUvTileH;
          pushQuad(wAcc, [ax, nb.ceilingY - 0.02, az], [bx, nb.ceilingY - 0.02, bz], [bx, facadeTop, bz], [ax, facadeTop, az], 0, 0, 1, vSpan);
        }

        // Compare EXACT shared edge corner heights between this tile and its neighbor!
        // Connected smooth ramps share identical endpoint heights so zero stray risers protrude.
        const nbCorners = tileCornerHeights(nb);
        const nbPitFloor = Math.min(nb.pitFloorY, nb.elevation - 0.55);
        let nbEdgeY0 = nbPitFloor;
        let nbEdgeY1 = nbPitFloor;
        if (!nb.isPlatform) {
          if (dir === 'N') {
            nbEdgeY0 = nbCorners.sw;
            nbEdgeY1 = nbCorners.se;
          } else if (dir === 'S') {
            nbEdgeY0 = nbCorners.ne;
            nbEdgeY1 = nbCorners.nw;
          } else if (dir === 'W') {
            nbEdgeY0 = nbCorners.se;
            nbEdgeY1 = nbCorners.ne;
          } else {
            nbEdgeY0 = nbCorners.nw;
            nbEdgeY1 = nbCorners.sw;
          }
        }
        const myY0 = tile.isPlatform ? minEdgeFloor : edgeY0;
        const myY1 = tile.isPlatform ? minEdgeFloor : edgeY1;

        if (nbEdgeY0 > myY0 + 0.035 || nbEdgeY1 > myY1 + 0.035) {
          const bot0 = Math.min(myY0, nbEdgeY0) - 0.06;
          const bot1 = Math.min(myY1, nbEdgeY1) - 0.06;
          const top0 = Math.max(myY0, nbEdgeY0) + 0.01;
          const top1 = Math.max(myY1, nbEdgeY1) + 0.01;
          const vSpan = Math.max(0.15, (Math.max(top0, top1) - Math.min(bot0, bot1)) / wallUvTileH);
          pushQuad(
            wAcc,
            [ax, bot0, az],
            [bx, bot1, bz],
            [bx, top1, bz],
            [ax, top0, az],
            0,
            0,
            1,
            vSpan,
          );
        }
      };

      emitSide(gx, gz - 1, x0, z0, x1, z0, h.nw, h.ne, 'N');
      emitSide(gx, gz + 1, x1, z1, x0, z1, h.se, h.sw, 'S');
      emitSide(gx - 1, gz, x0, z1, x0, z0, h.sw, h.nw, 'W');
      emitSide(gx + 1, gz, x1, z0, x1, z1, h.ne, h.se, 'E');

      // 3b. Crisp low stone/timber bridge curbs along choke-bridge edges overlooking recessed trenches!
      if (tile.topographyRole === 'bridge' && !tile.rampDir) {
        const curbH = 0.28;
        const curbW = 0.22;
        const topY = tile.elevation + curbH;
        const baseY = tile.elevation - 0.02;
        const emitCurbBox = (bx0: number, bx1: number, bz0: number, bz1: number) => {
          pushQuad(stairAcc, [bx0, topY, bz0], [bx0, topY, bz1], [bx1, topY, bz1], [bx1, topY, bz0], 0, 0, 1, 0.25);
          pushQuad(wAcc, [bx0, baseY, bz1], [bx1, baseY, bz1], [bx1, topY, bz1], [bx0, topY, bz1], 0, 0, 1, 0.2);
          pushQuad(wAcc, [bx1, baseY, bz0], [bx0, baseY, bz0], [bx0, topY, bz0], [bx1, topY, bz0], 0, 0, 1, 0.2);
          pushQuad(wAcc, [bx0, baseY, bz0], [bx0, baseY, bz1], [bx0, topY, bz1], [bx0, topY, bz0], 0, 0, 0.2, 0.2);
          pushQuad(wAcc, [bx1, baseY, bz1], [bx1, baseY, bz0], [bx1, topY, bz0], [bx1, topY, bz1], 0, 0, 0.2, 0.2);
        };
        const nbN = getTile(dungeon, gx, gz - 1);
        const nbS = getTile(dungeon, gx, gz + 1);
        const nbW = getTile(dungeon, gx - 1, gz);
        const nbE = getTile(dungeon, gx + 1, gz);
        if (nbN && !nbN.solid && nbN.elevation < tile.elevation - 0.35) {
          emitCurbBox(x0 + 0.05, x1 - 0.05, z0, z0 + curbW);
        }
        if (nbS && !nbS.solid && nbS.elevation < tile.elevation - 0.35) {
          emitCurbBox(x0 + 0.05, x1 - 0.05, z1 - curbW, z1);
        }
        if (nbW && !nbW.solid && nbW.elevation < tile.elevation - 0.35) {
          emitCurbBox(x0, x0 + curbW, z0 + 0.05, z1 - 0.05);
        }
        if (nbE && !nbE.solid && nbE.elevation < tile.elevation - 0.35) {
          emitCurbBox(x1 - curbW, x1, z0 + 0.05, z1 - 0.05);
        }
      }
    }
  }

  const floorMaterials: Record<FloorStyle, THREE.MeshLambertMaterial> = {
    caves: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.cavesFloorColor, side: THREE.DoubleSide }),
    forest: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.forestFloorColor, side: THREE.DoubleSide }),
    castle: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.castleFloorColor, side: THREE.DoubleSide }),
    crypt: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.cryptFloorColor, side: THREE.DoubleSide }),
    volcano: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.volcanoFloorColor, side: THREE.DoubleSide }),
    lava: new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: textures.lavaFloorColor,
      emissive: 0xd94b16,
      emissiveMap: textures.lavaFloorColor,
      emissiveIntensity: 0.72,
      side: THREE.DoubleSide,
    }),
    ice: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.iceFloorColor, side: THREE.DoubleSide }),
    swamp: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.swampFloorColor, side: THREE.DoubleSide }),
    boardwalk: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.boardwalkFloorColor, side: THREE.DoubleSide }),
    red_night: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.redNightFloorColor, side: THREE.DoubleSide }),
    marble: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.marbleColor, side: THREE.DoubleSide }),
    meat: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.meatFloorColor, side: THREE.DoubleSide }),
    flagstone: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.flagstoneColor, side: THREE.DoubleSide }),
    mire: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.mireFloorColor, side: THREE.DoubleSide }),
    bone: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.boneFloorColor, side: THREE.DoubleSide }),
    rust: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.rustFloorColor, side: THREE.DoubleSide }),
    salt_flats: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.saltFlatsFloorColor, side: THREE.DoubleSide }),
    fungal_grotto: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.fungalFloorColor, side: THREE.DoubleSide }),
    obsidian_citadel: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.obsidianFloorColor, side: THREE.DoubleSide }),
    sunken_ruins: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.sunkenRuinsFloorColor, side: THREE.DoubleSide }),
    amber_dunes: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.amberDunesFloorColor, side: THREE.DoubleSide }),
    basalt_columns: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.basaltColumnsFloorColor, side: THREE.DoubleSide }),
    petrified_grove: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.petrifiedGroveFloorColor, side: THREE.DoubleSide }),
    crimson_sanctuary: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.crimsonSanctuaryFloorColor, side: THREE.DoubleSide }),
    crystal_caverns: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.crystalCavernsFloorColor, side: THREE.DoubleSide }),
    abyss: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.abyssFloorColor, side: THREE.DoubleSide }),
  };

  const wallMaterials: Record<DungeonBiome, THREE.MeshLambertMaterial> = {
    caves: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.cavesWallColor, side: THREE.DoubleSide }),
    forest: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.forestWallColor, side: THREE.DoubleSide }),
    castle: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.castleWallColor, side: THREE.DoubleSide }),
    crypt: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.cryptWallColor, side: THREE.DoubleSide }),
    volcano: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.volcanoWallColor, side: THREE.DoubleSide }),
    ice: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.iceWallColor, side: THREE.DoubleSide }),
    swamp: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.swampWallColor, side: THREE.DoubleSide }),
    red_night: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.redNightWallColor, side: THREE.DoubleSide }),
    marble: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.wallColor, side: THREE.DoubleSide }),
    meat: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.meatWallColor, side: THREE.DoubleSide }),
    mire: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.mireWallColor, side: THREE.DoubleSide }),
    bone: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.boneWallColor, side: THREE.DoubleSide }),
    rust: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.rustWallColor, side: THREE.DoubleSide }),
    salt_flats: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.saltFlatsWallColor, side: THREE.DoubleSide }),
    fungal_grotto: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.fungalWallColor, side: THREE.DoubleSide }),
    obsidian_citadel: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.obsidianWallColor, side: THREE.DoubleSide }),
    sunken_ruins: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.sunkenRuinsWallColor, side: THREE.DoubleSide }),
    amber_dunes: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.amberDunesWallColor, side: THREE.DoubleSide }),
    basalt_columns: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.basaltColumnsWallColor, side: THREE.DoubleSide }),
    petrified_grove: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.petrifiedGroveWallColor, side: THREE.DoubleSide }),
    crimson_sanctuary: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.crimsonSanctuaryWallColor, side: THREE.DoubleSide }),
    crystal_caverns: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.crystalCavernsWallColor, side: THREE.DoubleSide }),
    abyss: new THREE.MeshLambertMaterial({ color: 0xffffff, map: textures.abyssWallColor, side: THREE.DoubleSide }),
  };

  if (dungeon.paletteShiftHex !== undefined) {
    const tintColor = new THREE.Color(dungeon.paletteShiftHex);
    const white = new THREE.Color(0xffffff);
    const floorTint = white.clone().lerp(tintColor, 0.42);
    const wallTint = white.clone().lerp(tintColor, 0.52);
    for (const key of Object.keys(floorMaterials) as FloorStyle[]) {
      if (key !== 'lava') {
        floorMaterials[key].color.copy(floorTint);
      }
    }
    for (const key of Object.keys(wallMaterials) as DungeonBiome[]) {
      wallMaterials[key].color.copy(wallTint);
    }
  }

  const stairMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: textures.stairTreadColor,
    side: THREE.DoubleSide,
  });

  const platformMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: textures.platformTopColor,
    emissive: 0x163d54,
    emissiveIntensity: 0.45,
    side: THREE.DoubleSide,
  });

  const ceilingMap =
    dungeon.primaryBiome === 'meat' || dungeon.primaryBiome === 'abyss'
      ? textures.dungeonFleshCeiling
      : dungeon.primaryBiome === 'caves' ||
          dungeon.primaryBiome === 'volcano' ||
          dungeon.primaryBiome === 'basalt_columns' ||
          dungeon.primaryBiome === 'crystal_caverns' ||
          dungeon.primaryBiome === 'fungal_grotto' ||
          dungeon.primaryBiome === 'salt_flats' ||
          dungeon.primaryBiome === 'amber_dunes'
        ? textures.dungeonCavernCeiling
        : dungeon.primaryBiome === 'ice'
          ? textures.iceWallColor
          : dungeon.primaryBiome === 'sunken_ruins'
            ? textures.sunkenRuinsWallColor
            : dungeon.primaryBiome === 'marble'
              ? textures.ceilingColor
              : textures.dungeonVaultCeiling;

  const ceilMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: ceilingMap,
    side: THREE.DoubleSide,
  });

  disposables.push(
    ...Object.values(floorMaterials),
    ...Object.values(wallMaterials),
    stairMat,
    platformMat,
    ceilMat,
  );

  const addMergedMesh = (acc: QuadAccumulator, mat: THREE.Material, receiveShadow: boolean) => {
    if (acc.indices.length === 0) return;
    const geo = finalizeGeometry(acc);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.receiveShadow = receiveShadow && !isSoftwareGl;
    group.add(mesh);
  };

  (Object.keys(floorAccs) as FloorStyle[]).forEach((style) => {
    addMergedMesh(floorAccs[style], floorMaterials[style], true);
  });
  ALL_BIOMES.forEach((biome) => {
    addMergedMesh(wallAccs[biome], wallMaterials[biome], true);
  });
  addMergedMesh(stairAcc, stairMat, true);
  addMergedMesh(platformAcc, platformMat, true);
  addMergedMesh(ceilAcc, ceilMat, false);

  // Open-field ambush endless horizon plane (ZERO walls — stretches cleanly toward skybox!)
  if (dungeon.isOpenField) {
    const baseTex =
      dungeon.primaryBiome === 'red_night'
        ? textures.redNightFloorColor
        : dungeon.primaryBiome === 'swamp'
          ? textures.swampFloorColor
          : dungeon.primaryBiome === 'basalt_columns'
            ? textures.basaltColumnsFloorColor
            : dungeon.primaryBiome === 'amber_dunes'
              ? textures.amberDunesFloorColor
              : textures.forestFloorColor;
    const horizonTex = baseTex.clone();
    horizonTex.repeat.set(46, 46);
    horizonTex.needsUpdate = true;
    const horizonGeo = new THREE.PlaneGeometry(320, 320);
    horizonGeo.rotateX(-Math.PI / 2);
    const horizonMat = new THREE.MeshLambertMaterial({ map: horizonTex, color: 0xe6e6e6 });
    const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
    horizonMesh.position.y = -0.05;
    horizonMesh.frustumCulled = false;
    group.add(horizonMesh);
    disposables.push(horizonTex, horizonGeo, horizonMat);
  }

  // 4. Instanced Monolithic Columns, Square Battlement Piers & Tapered Obelisks bucketed by biome!
  if (dungeon.pillars.length > 0) {
    const shaftGeo = new THREE.CylinderGeometry(0.56, 0.62, 1, 14);
    const pierGeo = new THREE.BoxGeometry(1.26, 1, 1.26);
    const obeliskGeo = new THREE.CylinderGeometry(0.28, 0.66, 1, 4);
    const plinthGeo = new THREE.BoxGeometry(1.56, 0.45, 1.56);
    const capGeo = new THREE.BoxGeometry(1.62, 0.45, 1.62);
    const trimMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: textures.townStoneWall,
    });
    disposables.push(shaftGeo, pierGeo, obeliskGeo, plinthGeo, capGeo, trimMat);

    const pillarTexByBiome: Record<DungeonBiome, THREE.CanvasTexture> = {
      caves: textures.cavesPillar,
      forest: textures.forestPillar,
      castle: textures.bonePillar,
      crypt: textures.bonePillar,
      volcano: textures.volcanoPillar,
      ice: textures.icePillar,
      swamp: textures.swampPillar,
      red_night: textures.redNightPillar,
      marble: textures.pillarMarble,
      meat: textures.meatPillar,
      mire: textures.mirePillar,
      bone: textures.bonePillar,
      rust: textures.rustPillar,
      salt_flats: textures.saltFlatsPillar,
      fungal_grotto: textures.fungalPillar,
      obsidian_citadel: textures.obsidianPillar,
      sunken_ruins: textures.sunkenRuinsPillar,
      amber_dunes: textures.amberDunesPillar,
      basalt_columns: textures.basaltColumnsPillar,
      petrified_grove: textures.petrifiedGrovePillar,
      crimson_sanctuary: textures.crimsonSanctuaryPillar,
      crystal_caverns: textures.crystalCavernsPillar,
      abyss: textures.abyssPillar,
    };

    const dummy = new THREE.Object3D();
    const colorScratch = new THREE.Color();

    const intactPillars = dungeon.pillars.filter((p) => !p.ruined && p.style !== 'obelisk');
    const plinths = new THREE.InstancedMesh(plinthGeo, trimMat, dungeon.pillars.length);
    plinths.frustumCulled = false;
    for (let i = 0; i < dungeon.pillars.length; i++) {
      const p = dungeon.pillars[i];
      colorScratch.setHex(BIOME_TRIM_COLORS[p.biome]);
      const pScale = p.style === 'parapet' ? 1.1 : p.style === 'obelisk' ? 0.92 : 1.0;
      dummy.position.set(p.x, p.floorY + 0.225, p.z);
      dummy.rotation.set(0, p.style === 'obelisk' ? Math.PI * 0.25 : 0, 0);
      dummy.scale.set(pScale, 1, pScale);
      dummy.updateMatrix();
      plinths.setMatrixAt(i, dummy.matrix);
      plinths.setColorAt(i, colorScratch);
    }
    plinths.instanceMatrix.needsUpdate = true;
    if (plinths.instanceColor) plinths.instanceColor.needsUpdate = true;
    group.add(plinths);

    if (intactPillars.length > 0) {
      const caps = new THREE.InstancedMesh(capGeo, trimMat, intactPillars.length);
      caps.frustumCulled = false;
      for (let i = 0; i < intactPillars.length; i++) {
        const p = intactPillars[i];
        colorScratch.setHex(BIOME_TRIM_COLORS[p.biome]);
        const cScale = p.style === 'parapet' ? 1.08 : 1.0;
        dummy.position.set(p.x, p.ceilingY - 0.225, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(cScale, 1, cScale);
        dummy.updateMatrix();
        caps.setMatrixAt(i, dummy.matrix);
        caps.setColorAt(i, colorScratch);
      }
      caps.instanceMatrix.needsUpdate = true;
      if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
      group.add(caps);
    }

    for (const biome of ALL_BIOMES) {
      const biomePillars = dungeon.pillars.filter((p) => p.biome === biome);
      if (biomePillars.length === 0) continue;

      const shaftMat = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: pillarTexByBiome[biome],
      });
      disposables.push(shaftMat);

      const emitStyleGroup = (
        list: typeof biomePillars,
        geo: THREE.BufferGeometry,
        rotY: number,
      ) => {
        if (list.length === 0) return;
        const inst = new THREE.InstancedMesh(geo, shaftMat, list.length);
        inst.frustumCulled = false;
        inst.castShadow = !isSoftwareGl;
        inst.receiveShadow = !isSoftwareGl;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          const h = Math.max(2.5, p.ceilingY - p.floorY);
          dummy.position.set(p.x, p.floorY + h * 0.5, p.z);
          dummy.rotation.set(0, rotY, 0);
          dummy.scale.set(1, h - 0.65, 1);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        group.add(inst);
      };

      emitStyleGroup(
        biomePillars.filter((p) => !p.style || p.style === 'column'),
        shaftGeo,
        0,
      );
      emitStyleGroup(
        biomePillars.filter((p) => p.style === 'parapet'),
        pierGeo,
        0,
      );
      emitStyleGroup(
        biomePillars.filter((p) => p.style === 'obelisk'),
        obeliskGeo,
        Math.PI * 0.25,
      );
    }
  }

  // 5. Sparse Wall Brazier Fixtures
  const brazierFlames: THREE.Mesh[] = [];
  if (dungeon.braziers.length > 0) {
    const bCount = dungeon.braziers.length;
    const cupGeo = new THREE.CylinderGeometry(0.16, 0.06, 0.28, 8);
    const cupMat = new THREE.MeshLambertMaterial({
      color: 0x9aa2aa,
      map: textures.roughIron,
    });
    const flameGeo = new THREE.PlaneGeometry(0.55, 0.78);
    const baseFlameMat = new THREE.MeshBasicMaterial({
      map: flameTexture,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(cupGeo, cupMat, flameGeo, baseFlameMat);

    const cups = new THREE.InstancedMesh(cupGeo, cupMat, bCount);
    cups.frustumCulled = false;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < bCount; i++) {
      const b = dungeon.braziers[i];
      dummy.position.set(b.x + b.normalX * 0.12, b.y - 0.16, b.z + b.normalZ * 0.12);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cups.setMatrixAt(i, dummy.matrix);

      const flame = new THREE.Mesh(flameGeo, baseFlameMat);
      flame.position.set(b.x + b.normalX * 0.12, b.y + 0.26, b.z + b.normalZ * 0.12);
      group.add(flame);
      brazierFlames.push(flame);
    }
    cups.instanceMatrix.needsUpdate = true;
    group.add(cups);
  }

  // 6. Real 3D Composite DOS Trees (Pine, Snow-Covered Pine, Gnarled Dead Trees, Weeping Willows)
  if (dungeon.trees && dungeon.trees.length > 0) {
    const trees = dungeon.trees;
    const resolveTreeKind = (t: (typeof trees)[number]) =>
      t.treeKind ?? (t.isWeeping ? 'willow' : 'pine');

    const livingTrees = trees.filter((t) => resolveTreeKind(t) !== 'dead');
    const pineTrees = trees.filter((t) => resolveTreeKind(t) === 'pine');
    const snowTrees = trees.filter((t) => resolveTreeKind(t) === 'snowPine');
    const weepingTrees = trees.filter((t) => resolveTreeKind(t) === 'willow');
    const deadTrees = trees.filter((t) => resolveTreeKind(t) === 'dead');

    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.44, 3.6, 7);
    const trunkMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: textures.treeBarkColor,
    });
    const deadBarkMat = new THREE.MeshLambertMaterial({
      color: 0xd0cbc4,
      map: textures.deadTreeBark,
    });

    const lowerPineGeo = new THREE.ConeGeometry(2.35, 3.6, 7);
    const upperPineGeo = new THREE.ConeGeometry(1.65, 3.2, 7);
    const pineMat = new THREE.MeshLambertMaterial({
      color: 0x9ed49a,
      map: textures.treeFoliageColor,
    });
    const snowPineMat = new THREE.MeshLambertMaterial({
      color: 0xe8f4ff,
      map: textures.snowTreeFoliage,
    });

    const willowCrownGeo = new THREE.DodecahedronGeometry(2.25, 0);
    const willowDrapeGeo = new THREE.CylinderGeometry(1.85, 2.35, 2.7, 7, 1, true);
    const willowMat = new THREE.MeshLambertMaterial({
      color: 0x84c4b8,
      map: textures.treeFoliageColor,
      side: THREE.DoubleSide,
    });

    const deadBranchGeo = new THREE.CylinderGeometry(0.06, 0.17, 2.15, 5);
    deadBranchGeo.translate(0, 1.0, 0);

    disposables.push(
      trunkGeo,
      trunkMat,
      deadBarkMat,
      lowerPineGeo,
      upperPineGeo,
      pineMat,
      snowPineMat,
      willowCrownGeo,
      willowDrapeGeo,
      willowMat,
      deadBranchGeo,
    );

    const dummy = new THREE.Object3D();
    const colorScratch = new THREE.Color();

    if (livingTrees.length > 0) {
      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, livingTrees.length);
      trunks.frustumCulled = false;
      for (let i = 0; i < livingTrees.length; i++) {
        const tr = livingTrees[i];
        dummy.position.set(tr.x, tr.y + 1.8 * tr.scale, tr.z);
        dummy.rotation.set(0, (i * 1.17) % (Math.PI * 2), 0);
        dummy.scale.set(tr.scale, tr.scale, tr.scale);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
      }
      trunks.instanceMatrix.needsUpdate = true;
      group.add(trunks);
    }

    const PINE_TINTS = [0x2d663a, 0x387846, 0x255633, 0x427c49];
    const SNOW_TINTS = [0xdaf0ff, 0xe8f6ff, 0xc8e4f8, 0xf2faff];
    const WILLOW_TINTS = [0x477a66, 0x558c76, 0x3b6d5b, 0x5d8f7e];

    if (pineTrees.length > 0) {
      const lowerInst = new THREE.InstancedMesh(lowerPineGeo, pineMat, pineTrees.length);
      const upperInst = new THREE.InstancedMesh(upperPineGeo, pineMat, pineTrees.length);
      lowerInst.frustumCulled = false;
      upperInst.frustumCulled = false;

      for (let i = 0; i < pineTrees.length; i++) {
        const tr = pineTrees[i];
        colorScratch.setHex(PINE_TINTS[Math.abs(tr.variant) % PINE_TINTS.length]);
        dummy.rotation.set(0, (i * 0.91) % (Math.PI * 2), 0);
        dummy.scale.set(tr.scale, tr.scale, tr.scale);

        dummy.position.set(tr.x, tr.y + 3.9 * tr.scale, tr.z);
        dummy.updateMatrix();
        lowerInst.setMatrixAt(i, dummy.matrix);
        lowerInst.setColorAt(i, colorScratch);

        dummy.position.set(tr.x, tr.y + 5.95 * tr.scale, tr.z);
        dummy.updateMatrix();
        upperInst.setMatrixAt(i, dummy.matrix);
        upperInst.setColorAt(i, colorScratch.clone().offsetHSL(0, 0.03, 0.06));
      }
      lowerInst.instanceMatrix.needsUpdate = true;
      upperInst.instanceMatrix.needsUpdate = true;
      if (lowerInst.instanceColor) lowerInst.instanceColor.needsUpdate = true;
      if (upperInst.instanceColor) upperInst.instanceColor.needsUpdate = true;
      group.add(lowerInst, upperInst);
    }

    // Snow-laden evergreen pines for snowy/glacial dungeons!
    if (snowTrees.length > 0) {
      const lowerInst = new THREE.InstancedMesh(lowerPineGeo, snowPineMat, snowTrees.length);
      const upperInst = new THREE.InstancedMesh(upperPineGeo, snowPineMat, snowTrees.length);
      lowerInst.frustumCulled = false;
      upperInst.frustumCulled = false;

      for (let i = 0; i < snowTrees.length; i++) {
        const tr = snowTrees[i];
        colorScratch.setHex(SNOW_TINTS[Math.abs(tr.variant) % SNOW_TINTS.length]);
        dummy.rotation.set(0, (i * 1.11) % (Math.PI * 2), 0);
        dummy.scale.set(tr.scale * 1.05, tr.scale, tr.scale * 1.05);

        dummy.position.set(tr.x, tr.y + 3.85 * tr.scale, tr.z);
        dummy.updateMatrix();
        lowerInst.setMatrixAt(i, dummy.matrix);
        lowerInst.setColorAt(i, colorScratch);

        dummy.position.set(tr.x, tr.y + 5.9 * tr.scale, tr.z);
        dummy.updateMatrix();
        upperInst.setMatrixAt(i, dummy.matrix);
        upperInst.setColorAt(i, colorScratch);
      }
      lowerInst.instanceMatrix.needsUpdate = true;
      upperInst.instanceMatrix.needsUpdate = true;
      if (lowerInst.instanceColor) lowerInst.instanceColor.needsUpdate = true;
      if (upperInst.instanceColor) upperInst.instanceColor.needsUpdate = true;
      group.add(lowerInst, upperInst);
    }

    // Drooping 3D Weeping Willow canopies with hanging melancholy drapes!
    if (weepingTrees.length > 0) {
      const crownInst = new THREE.InstancedMesh(willowCrownGeo, willowMat, weepingTrees.length);
      const drapeInst = new THREE.InstancedMesh(willowDrapeGeo, willowMat, weepingTrees.length);
      crownInst.frustumCulled = false;
      drapeInst.frustumCulled = false;

      for (let i = 0; i < weepingTrees.length; i++) {
        const tr = weepingTrees[i];
        colorScratch.setHex(WILLOW_TINTS[Math.abs(tr.variant) % WILLOW_TINTS.length]);
        dummy.rotation.set(0, (i * 1.33) % (Math.PI * 2), 0);
        dummy.scale.set(tr.scale, tr.scale * 0.85, tr.scale);
        dummy.position.set(tr.x, tr.y + 4.35 * tr.scale, tr.z);
        dummy.updateMatrix();
        crownInst.setMatrixAt(i, dummy.matrix);
        crownInst.setColorAt(i, colorScratch);

        dummy.scale.set(tr.scale, tr.scale, tr.scale);
        dummy.position.set(tr.x, tr.y + 3.05 * tr.scale, tr.z);
        dummy.updateMatrix();
        drapeInst.setMatrixAt(i, dummy.matrix);
        drapeInst.setColorAt(i, colorScratch.clone().offsetHSL(0.02, -0.04, 0.05));
      }
      crownInst.instanceMatrix.needsUpdate = true;
      drapeInst.instanceMatrix.needsUpdate = true;
      if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
      if (drapeInst.instanceColor) drapeInst.instanceColor.needsUpdate = true;
      group.add(crownInst, drapeInst);
    }

    // Bleached gnarled dead trees with crooked bare limbs (zero leaves!)
    if (deadTrees.length > 0) {
      const deadTrunks = new THREE.InstancedMesh(trunkGeo, deadBarkMat, deadTrees.length);
      const deadBranches = new THREE.InstancedMesh(deadBranchGeo, deadBarkMat, deadTrees.length * 3);
      deadTrunks.frustumCulled = false;
      deadBranches.frustumCulled = false;
      for (let i = 0; i < deadTrees.length; i++) {
        const tr = deadTrees[i];
        const lean = ((tr.variant % 3) - 1) * 0.14;
        dummy.position.set(tr.x, tr.y + 1.85 * tr.scale, tr.z);
        dummy.rotation.set(lean, (i * 1.47) % (Math.PI * 2), -lean * 0.8);
        dummy.scale.set(tr.scale * 0.92, tr.scale * 1.15, tr.scale * 0.92);
        dummy.updateMatrix();
        deadTrunks.setMatrixAt(i, dummy.matrix);

        for (let b = 0; b < 3; b++) {
          const az = (b / 3) * Math.PI * 2 + i * 0.9;
          dummy.position.set(tr.x, tr.y + (2.5 + b * 0.55) * tr.scale, tr.z);
          dummy.rotation.set(0.75 + b * 0.12, az, 0.48);
          dummy.scale.set(tr.scale, tr.scale * (0.85 + (b % 2) * 0.25), tr.scale);
          dummy.updateMatrix();
          deadBranches.setMatrixAt(i * 3 + b, dummy.matrix);
        }
      }
      deadTrunks.instanceMatrix.needsUpdate = true;
      deadBranches.instanceMatrix.needsUpdate = true;
      group.add(deadTrunks, deadBranches);
    }
  }

  // 6b. Rough DOS 3D Rocks & Boulders
  if (dungeon.rocks && dungeon.rocks.length > 0) {
    const rockGeo = new THREE.DodecahedronGeometry(0.72, 0);
    const rockMat = new THREE.MeshLambertMaterial({
      color: 0xc8c4bc,
      map: textures.roughRock,
    });
    disposables.push(rockGeo, rockMat);
    const inst = new THREE.InstancedMesh(rockGeo, rockMat, dungeon.rocks.length);
    inst.frustumCulled = false;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < dungeon.rocks.length; i++) {
      const rk = dungeon.rocks[i];
      dummy.position.set(rk.x, rk.y + 0.34 * rk.scale, rk.z);
      dummy.rotation.set(rk.variant * 0.4, rk.rotationY ?? 0, (rk.variant % 3) * 0.25);
      dummy.scale.set(rk.scale * 1.15, rk.scale * 0.78, rk.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  // 6c. Rough DOS 3D Scrub Bushes & Brambles
  if (dungeon.bushes && dungeon.bushes.length > 0) {
    const bushGeo = new THREE.IcosahedronGeometry(0.68, 0);
    const bushMat = new THREE.MeshLambertMaterial({
      color: 0x9ec08a,
      map: textures.roughBush,
    });
    disposables.push(bushGeo, bushMat);
    const inst = new THREE.InstancedMesh(bushGeo, bushMat, dungeon.bushes.length);
    inst.frustumCulled = false;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < dungeon.bushes.length; i++) {
      const bu = dungeon.bushes[i];
      dummy.position.set(bu.x, bu.y + 0.42 * bu.scale, bu.z);
      dummy.rotation.set(0, bu.rotationY ?? 0, 0);
      dummy.scale.set(bu.scale * 1.12, bu.scale * 0.85, bu.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  // 6d. Disturbing Surreal Mystery Props (Signal Pylons, Calendar Stelae, Glass Monoliths, Blue Obelisks)
  if (dungeon.anomalies && dungeon.anomalies.length > 0) {
    const obsMat = new THREE.MeshLambertMaterial({
      color: 0x424a54,
      map: textures.roughIron,
    });
    const brassMat = new THREE.MeshLambertMaterial({
      color: 0xd9a84e,
      map: textures.vaultGoldTrim,
    });
    const cyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x5eead4 });
    const glassMat = new THREE.MeshLambertMaterial({
      color: 0xa5f3fc,
      map: textures.iceWallColor,
      transparent: true,
      opacity: 0.86,
    });
    const stairsStoneMat = createRoughSurfaceMaterial('roughStone', {
      color: 0xa49e92,
      roughness: 0.94,
      bumpScale: 0.06,
    });
    const tripodWoodMat = createRoughSurfaceMaterial('roughWood', {
      color: 0x7c5a3c,
      roughness: 0.92,
      bumpScale: 0.05,
    });
    const redSealMat = createRoughSurfaceMaterial('roughCloth', {
      color: 0x9c2824,
      roughness: 0.9,
      bumpScale: 0.04,
    });
    const pylonGeo = new THREE.CylinderGeometry(0.08, 0.22, 4.6, 6);
    const crossGeo = new THREE.BoxGeometry(1.5, 0.12, 0.12);
    const stelaGeo = new THREE.BoxGeometry(0.95, 3.8, 0.48);
    const ringGeo = new THREE.TorusGeometry(0.92, 0.08, 6, 16);
    const shardGeo = new THREE.OctahedronGeometry(0.75, 0);
    const orbGeo = new THREE.OctahedronGeometry(0.24, 0);
    const stepGeo = new THREE.BoxGeometry(1.28, 0.26, 0.36);
    const tripodLegGeo = new THREE.CylinderGeometry(0.035, 0.05, 1.75, 5);
    const chestGeo = new THREE.BoxGeometry(0.92, 0.56, 0.58);
    disposables.push(
      obsMat,
      brassMat,
      cyanGlowMat,
      glassMat,
      stairsStoneMat,
      tripodWoodMat,
      redSealMat,
      pylonGeo,
      crossGeo,
      stelaGeo,
      ringGeo,
      shardGeo,
      orbGeo,
      stepGeo,
      tripodLegGeo,
      chestGeo,
    );

    for (const an of dungeon.anomalies) {
      const ag = new THREE.Group();
      ag.position.set(an.x, an.y, an.z);
      ag.rotation.y = an.rotationY ?? 0;
      ag.scale.setScalar(an.scale);

      if (an.kind === 'signalPylon') {
        const mast = new THREE.Mesh(pylonGeo, obsMat);
        mast.position.y = 2.3;
        mast.rotation.z = 0.09;
        const bar1 = new THREE.Mesh(crossGeo, obsMat);
        bar1.position.set(0.18, 3.85, 0);
        const bar2 = new THREE.Mesh(crossGeo, obsMat);
        bar2.position.set(0.12, 3.1, 0);
        bar2.rotation.y = Math.PI * 0.5;
        const bulb = new THREE.Mesh(orbGeo, cyanGlowMat);
        bulb.position.set(0.24, 4.65, 0);
        ag.add(mast, bar1, bar2, bulb);
      } else if (an.kind === 'calendarStela') {
        const slab = new THREE.Mesh(stelaGeo, obsMat);
        slab.position.y = 1.9;
        const wheel = new THREE.Mesh(ringGeo, brassMat);
        wheel.position.set(0, 2.7, 0.26);
        ag.add(slab, wheel);
      } else if (an.kind === 'glassMonolith') {
        const shard = new THREE.Mesh(shardGeo, glassMat);
        shard.scale.set(0.8, 2.6, 0.55);
        shard.position.y = 2.15;
        shard.rotation.z = -0.14;
        ag.add(shard);
      } else if (an.kind === 'skyStairs') {
        // Lonely limestone steps climbing abruptly into empty air
        for (let s = 0; s < 7; s++) {
          const st = new THREE.Mesh(stepGeo, stairsStoneMat);
          st.position.set(0, 0.13 + s * 0.28, -0.9 + s * 0.3);
          ag.add(st);
        }
        const postL = new THREE.Mesh(tripodLegGeo, obsMat);
        postL.position.set(-0.62, 2.65, 0.96);
        const postR = new THREE.Mesh(tripodLegGeo, obsMat);
        postR.position.set(0.62, 2.65, 0.96);
        const lintel = new THREE.Mesh(crossGeo, obsMat);
        lintel.position.set(0, 3.5, 0.96);
        ag.add(postL, postR, lintel);
      } else if (an.kind === 'surveyTripod') {
        // Anachronistic brass surveyor's theodolite aimed off-kilter at the ceiling/sky
        for (let l = 0; l < 3; l++) {
          const ang = (l / 3) * Math.PI * 2;
          const leg = new THREE.Mesh(tripodLegGeo, tripodWoodMat);
          leg.position.set(Math.cos(ang) * 0.34, 0.82, Math.sin(ang) * 0.34);
          leg.rotation.set(Math.sin(ang) * 0.36, 0, -Math.cos(ang) * 0.36);
          ag.add(leg);
        }
        const barrelGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.62, 7);
        barrelGeo.rotateX(Math.PI * 0.38);
        disposables.push(barrelGeo);
        const scope = new THREE.Mesh(barrelGeo, brassMat);
        scope.position.set(0, 1.78, 0);
        const lens = new THREE.Mesh(orbGeo, cyanGlowMat);
        lens.scale.setScalar(0.45);
        lens.position.set(0, 1.9, 0.24);
        ag.add(scope, lens);
      } else if (an.kind === 'ironCargo') {
        // Magnetized iron quarantine trunks stamped with red wax seals
        const c1 = new THREE.Mesh(chestGeo, obsMat);
        c1.position.set(0, 0.28, 0);
        const c2 = new THREE.Mesh(chestGeo, obsMat);
        c2.scale.set(0.84, 0.84, 0.84);
        c2.position.set(0.08, 0.78, -0.04);
        c2.rotation.y = 0.22;
        const strap = new THREE.Mesh(crossGeo, brassMat);
        strap.scale.set(0.65, 0.8, 0.9);
        strap.position.set(0, 0.56, 0);
        const seal = new THREE.Mesh(orbGeo, redSealMat);
        seal.scale.set(0.55, 0.55, 0.22);
        seal.position.set(0, 0.32, 0.31);
        ag.add(c1, c2, strap, seal);
      } else {
        // blueObelisk — Heavy Blue Silence monolith
        const ob = new THREE.Mesh(stelaGeo, obsMat);
        ob.scale.set(0.72, 1.18, 0.72);
        ob.position.y = 2.2;
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.4, 0.56), cyanGlowMat);
        strip.position.y = 2.25;
        disposables.push(strip.geometry);
        ag.add(ob, strip);
      }
      group.add(ag);
    }
  }

  // 6e. Natural Composite 3D Dungeon Props (Crates/Barrels, Tombstones, Giant Bioluminescent Mushrooms, Crystal Spires, Iron Braziers)
  if (dungeon.decorProps && dungeon.decorProps.length > 0) {
    const crateMat = new THREE.MeshLambertMaterial({
      color: 0xd9c2a0,
      map: textures.roughCrateWood,
    });
    const bandMat = new THREE.MeshLambertMaterial({
      color: 0x5c646e,
      map: textures.roughIron,
    });
    const tombMat = new THREE.MeshLambertMaterial({
      color: 0xb8bcb4,
      map: textures.mossyCobbleStone,
    });
    const stemMat = new THREE.MeshLambertMaterial({
      color: 0xd6caa8,
      map: textures.boneFloorColor,
    });
    const capAmberMat = new THREE.MeshLambertMaterial({
      color: 0xe8a838,
      emissive: 0x704208,
      emissiveIntensity: 0.55,
      map: textures.fungalWallColor,
    });
    const capVioletMat = new THREE.MeshLambertMaterial({
      color: 0x9b6ed9,
      emissive: 0x3b1c68,
      emissiveIntensity: 0.5,
      map: textures.fungalWallColor,
    });
    const crystalMat = new THREE.MeshLambertMaterial({
      color:
        dungeon.primaryBiome === 'obsidian_citadel' ||
        dungeon.primaryBiome === 'volcano' ||
        dungeon.primaryBiome === 'crimson_sanctuary'
          ? 0xe88a42
          : dungeon.primaryBiome === 'crystal_caverns'
            ? 0xb8a6ff
            : 0x9ae8f5,
      emissive:
        dungeon.primaryBiome === 'obsidian_citadel' ||
        dungeon.primaryBiome === 'volcano' ||
        dungeon.primaryBiome === 'crimson_sanctuary'
          ? 0x542208
          : dungeon.primaryBiome === 'crystal_caverns'
            ? 0x422a8a
            : 0x164a5e,
      emissiveIntensity: dungeon.primaryBiome === 'crystal_caverns' ? 0.62 : 0.45,
      map: textures.iceWallColor,
    });
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xffa838 });
    // Rough-textured materials for all 12 new biome-specific dungeon objects
    const roughIronMat = createRoughSurfaceMaterial('hammeredIron', { color: 0x4b5159, roughness: 0.85, bumpScale: 0.05 });
    const roughBronzeMat = createRoughSurfaceMaterial('agedBronze', { color: 0x9c7b46, roughness: 0.78, bumpScale: 0.045 });
    const roughBoneMat = createRoughSurfaceMaterial('weatheredBone', { color: 0xd8ccb4, roughness: 0.9, bumpScale: 0.05 });
    const roughStoneDarkMat = createRoughSurfaceMaterial('roughStone', { color: 0x5c5852, roughness: 0.94, bumpScale: 0.06 });
    const roughSandstoneMat = createRoughSurfaceMaterial('roughStone', { color: 0xc29e68, roughness: 0.92, bumpScale: 0.055 });
    const roughWoodMat = createRoughSurfaceMaterial('roughWood', { color: 0x6b4b30, roughness: 0.92, bumpScale: 0.05 });
    const roughCoralMat = createRoughSurfaceMaterial('weatheredBone', { color: 0xc46b68, roughness: 0.88, bumpScale: 0.06 });
    const roughCoralTealMat = createRoughSurfaceMaterial('roughStone', { color: 0x458b84, roughness: 0.86, bumpScale: 0.05 });
    const roughFleshMat = createRoughSurfaceMaterial('chitin', { color: 0x7c222e, roughness: 0.76, bumpScale: 0.06 });
    const roughBasaltMat = createRoughSurfaceMaterial('charredSoot', { color: 0x2e2f36, roughness: 0.94, bumpScale: 0.06 });
    const roughBloodMat = createRoughSurfaceMaterial('glowingEmber', {
      color: 0x8f141e,
      emissive: 0x4d0910,
      emissiveIntensity: 0.55,
      roughness: 0.55,
      bumpScale: 0.03,
    });
    const sporeGlowMat = createRoughSurfaceMaterial('glowingEmber', {
      color: 0x72f5c4,
      emissive: 0x28b888,
      emissiveIntensity: 0.82,
      roughness: 0.6,
      bumpScale: 0.03,
    });
    const alchemyGlowMat = createRoughSurfaceMaterial('glowingEmber', {
      color: 0x6ee7b7,
      emissive: 0x16a34a,
      emissiveIntensity: 0.75,
      roughness: 0.45,
      bumpScale: 0.03,
    });
    const fleshGlowMat = createRoughSurfaceMaterial('glowingEmber', {
      color: 0xf472b6,
      emissive: 0xbe185d,
      emissiveIntensity: 0.7,
      roughness: 0.55,
      bumpScale: 0.04,
    });
    const frozenGlassMat = new THREE.MeshLambertMaterial({
      color: 0xa5f3fc,
      emissive: 0x164e63,
      emissiveIntensity: 0.35,
      map: textures.iceWallColor,
      transparent: true,
      opacity: 0.84,
    });
    const nicheBackMat = createRoughSurfaceMaterial('charredSoot', { color: 0x181518, roughness: 0.96, bumpScale: 0.04 });

    const crateLgGeo = new THREE.BoxGeometry(0.88, 0.82, 0.88);
    const crateSmGeo = new THREE.BoxGeometry(0.56, 0.54, 0.56);
    const barrelGeo = new THREE.CylinderGeometry(0.32, 0.3, 0.78, 12);
    const hoopGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.08, 12);
    const tombBaseGeo = new THREE.BoxGeometry(0.92, 0.24, 0.52);
    const tombSlabGeo = new THREE.BoxGeometry(0.68, 1.38, 0.22);
    const tombArchGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.22, 12);
    tombArchGeo.rotateX(Math.PI / 2);
    const stemGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.5, 10);
    const capGeo = new THREE.ConeGeometry(0.88, 0.64, 12);
    const spireGeo = new THREE.ConeGeometry(0.38, 2.2, 6);
    const brazierLegGeo = new THREE.CylinderGeometry(0.06, 0.09, 1.05, 8);
    const brazierBowlGeo = new THREE.CylinderGeometry(0.52, 0.26, 0.34, 12);
    const coalGeo = new THREE.DodecahedronGeometry(0.3, 1);

    // Shared geometries for the 12 new biome-specific objects
    const ossuaryWallGeo = new THREE.BoxGeometry(1.18, 1.85, 0.44);
    const ossuaryRecessGeo = new THREE.BoxGeometry(0.82, 1.24, 0.14);
    const skullGeo = new THREE.IcosahedronGeometry(0.13, 1);
    const boneStickGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.42, 6);
    const gibbetPostGeo = new THREE.CylinderGeometry(0.08, 0.11, 2.55, 8);
    const gibbetArmGeo = new THREE.BoxGeometry(0.92, 0.11, 0.11);
    const cageRingGeo = new THREE.TorusGeometry(0.34, 0.035, 8, 16);
    const cageBarGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.94, 6);
    const pipeTankGeo = new THREE.CylinderGeometry(0.36, 0.4, 1.45, 12);
    const pipeStackGeo = new THREE.CylinderGeometry(0.11, 0.12, 1.15, 10);
    const valveWheelGeo = new THREE.TorusGeometry(0.22, 0.03, 8, 14);
    const coralBranchGeo = new THREE.CylinderGeometry(0.08, 0.2, 1.28, 8);
    const hexColGeo = new THREE.CylinderGeometry(0.24, 0.27, 1.0, 6);
    const obeliskShaftGeo = new THREE.CylinderGeometry(0.18, 0.36, 2.3, 4);
    const obeliskTipGeo = new THREE.ConeGeometry(0.25, 0.48, 4);
    const fontPedGeo = new THREE.CylinderGeometry(0.22, 0.38, 0.95, 10);
    const fontBasinGeo = new THREE.CylinderGeometry(0.62, 0.26, 0.36, 12);
    const fontPoolGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.06, 12);
    const fleshPodGeo = new THREE.IcosahedronGeometry(0.52, 2);
    const winchDrumGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.88, 10);
    winchDrumGeo.rotateZ(Math.PI / 2);
    const stillHearthGeo = new THREE.CylinderGeometry(0.44, 0.52, 0.72, 10);
    const alembicBulbGeo = new THREE.SphereGeometry(0.36, 12, 10);
    const coilTorusGeo = new THREE.TorusGeometry(0.18, 0.03, 8, 16);

    disposables.push(
      crateMat,
      bandMat,
      tombMat,
      stemMat,
      capAmberMat,
      capVioletMat,
      crystalMat,
      emberMat,
      roughIronMat,
      roughBronzeMat,
      roughBoneMat,
      roughStoneDarkMat,
      roughSandstoneMat,
      roughWoodMat,
      roughCoralMat,
      roughCoralTealMat,
      roughFleshMat,
      roughBasaltMat,
      roughBloodMat,
      sporeGlowMat,
      alchemyGlowMat,
      fleshGlowMat,
      frozenGlassMat,
      nicheBackMat,
      crateLgGeo,
      crateSmGeo,
      barrelGeo,
      hoopGeo,
      tombBaseGeo,
      tombSlabGeo,
      tombArchGeo,
      stemGeo,
      capGeo,
      spireGeo,
      brazierLegGeo,
      brazierBowlGeo,
      coalGeo,
      ossuaryWallGeo,
      ossuaryRecessGeo,
      skullGeo,
      boneStickGeo,
      gibbetPostGeo,
      gibbetArmGeo,
      cageRingGeo,
      cageBarGeo,
      pipeTankGeo,
      pipeStackGeo,
      valveWheelGeo,
      coralBranchGeo,
      hexColGeo,
      obeliskShaftGeo,
      obeliskTipGeo,
      fontPedGeo,
      fontBasinGeo,
      fontPoolGeo,
      fleshPodGeo,
      winchDrumGeo,
      stillHearthGeo,
      alembicBulbGeo,
      coilTorusGeo,
    );

    for (let dpi = 0; dpi < dungeon.decorProps.length; dpi++) {
      const dp = dungeon.decorProps[dpi];
      const pg = new THREE.Group();
      pg.position.set(dp.x, dp.y, dp.z);
      pg.rotation.y = dp.rotationY;
      pg.scale.setScalar(dp.scale);

      if (dp.kind === 'crateStack') {
        const c1 = new THREE.Mesh(crateLgGeo, crateMat);
        c1.position.set(-0.22, 0.41, 0);
        const c2 = new THREE.Mesh(crateSmGeo, crateMat);
        c2.position.set(-0.2, 1.09, 0.06);
        c2.rotation.y = 0.34;
        const bar = new THREE.Mesh(barrelGeo, crateMat);
        bar.position.set(0.52, 0.39, 0.14);
        const h1 = new THREE.Mesh(hoopGeo, bandMat);
        h1.position.set(0.52, 0.22, 0.14);
        const h2 = new THREE.Mesh(hoopGeo, bandMat);
        h2.position.set(0.52, 0.56, 0.14);
        pg.add(c1, c2, bar, h1, h2);
      } else if (dp.kind === 'tombstone') {
        const base = new THREE.Mesh(tombBaseGeo, tombMat);
        base.position.y = 0.12;
        const slab = new THREE.Mesh(tombSlabGeo, tombMat);
        slab.position.y = 0.88;
        slab.rotation.z = dp.variant === 0 ? 0.08 : dp.variant === 1 ? -0.07 : 0.03;
        const arch = new THREE.Mesh(tombArchGeo, tombMat);
        arch.position.y = 1.56;
        pg.add(base, slab, arch);
      } else if (dp.kind === 'giantMushroom') {
        const capM = dp.variant % 2 === 0 ? capAmberMat : capVioletMat;
        const s1 = new THREE.Mesh(stemGeo, stemMat);
        s1.position.set(0, 0.75, 0);
        s1.rotation.z = 0.08;
        const cap1 = new THREE.Mesh(capGeo, capM);
        cap1.position.set(0.08, 1.65, 0);
        const s2 = new THREE.Mesh(stemGeo, stemMat);
        s2.scale.set(0.62, 0.58, 0.62);
        s2.position.set(0.58, 0.43, 0.28);
        s2.rotation.z = -0.18;
        const cap2 = new THREE.Mesh(capGeo, capM);
        cap2.scale.set(0.65, 0.6, 0.65);
        cap2.position.set(0.68, 0.96, 0.28);
        pg.add(s1, cap1, s2, cap2);
      } else if (dp.kind === 'crystalSpire') {
        const main = new THREE.Mesh(spireGeo, crystalMat);
        main.position.set(0, 1.05, 0);
        main.rotation.z = 0.1;
        const sideA = new THREE.Mesh(spireGeo, crystalMat);
        sideA.scale.set(0.65, 0.68, 0.65);
        sideA.position.set(0.42, 0.66, 0.16);
        sideA.rotation.set(0.18, 0.4, -0.34);
        const sideB = new THREE.Mesh(spireGeo, crystalMat);
        sideB.scale.set(0.55, 0.54, 0.55);
        sideB.position.set(-0.36, 0.52, -0.2);
        sideB.rotation.set(-0.22, 1.1, 0.36);
        pg.add(main, sideA, sideB);
      } else if (dp.kind === 'ossuaryAlcove') {
        // Carved catacomb stone ossuary packed with stacked weathered skulls & femurs
        const plinth = new THREE.Mesh(tombBaseGeo, roughStoneDarkMat);
        plinth.scale.set(1.36, 1.1, 1.15);
        plinth.position.y = 0.13;
        const body = new THREE.Mesh(ossuaryWallGeo, tombMat);
        body.position.y = 1.05;
        const cap = new THREE.Mesh(tombBaseGeo, roughStoneDarkMat);
        cap.scale.set(1.42, 0.8, 1.2);
        cap.position.y = 2.02;
        const recess = new THREE.Mesh(ossuaryRecessGeo, nicheBackMat);
        recess.position.set(0, 1.04, 0.18);
        pg.add(plinth, body, cap, recess);
        for (let row = 0; row < 3; row++) {
          for (let col = -1; col <= 1; col++) {
            const sk = new THREE.Mesh(skullGeo, roughBoneMat);
            sk.position.set(col * 0.24 + (row % 2) * 0.04, 0.62 + row * 0.34, 0.24);
            sk.scale.set(0.95, 1.08, 0.92);
            pg.add(sk);
          }
          const bone = new THREE.Mesh(boneStickGeo, roughBoneMat);
          bone.rotation.z = Math.PI / 2;
          bone.position.set(0, 0.48 + row * 0.34, 0.25);
          pg.add(bone);
        }
      } else if (dp.kind === 'hangingCage') {
        // Forged-iron gibbet arm suspending a swaying prisoner cage with relic bones
        const base = new THREE.Mesh(tombBaseGeo, roughStoneDarkMat);
        base.scale.set(0.9, 1.0, 1.1);
        base.position.set(-0.34, 0.12, 0);
        const post = new THREE.Mesh(gibbetPostGeo, roughIronMat);
        post.position.set(-0.34, 1.38, 0);
        const arm = new THREE.Mesh(gibbetArmGeo, roughIronMat);
        arm.position.set(0.08, 2.58, 0);
        const cagePivot = new THREE.Group();
        cagePivot.position.set(0.38, 2.52, 0);
        const chain = new THREE.Mesh(cageBarGeo, roughIronMat);
        chain.scale.set(1.1, 0.52, 1.1);
        chain.position.y = -0.26;
        const topRing = new THREE.Mesh(cageRingGeo, roughIronMat);
        topRing.rotation.x = Math.PI / 2;
        topRing.position.y = -0.54;
        const botRing = new THREE.Mesh(cageRingGeo, roughIronMat);
        botRing.rotation.x = Math.PI / 2;
        botRing.position.y = -1.46;
        cagePivot.add(chain, topRing, botRing);
        for (let b = 0; b < 6; b++) {
          const ang = (b / 6) * Math.PI * 2;
          const bar = new THREE.Mesh(cageBarGeo, roughIronMat);
          bar.position.set(Math.cos(ang) * 0.33, -1.0, Math.sin(ang) * 0.33);
          cagePivot.add(bar);
        }
        const relicSkull = new THREE.Mesh(skullGeo, roughBoneMat);
        relicSkull.position.set(0, -1.32, 0);
        cagePivot.add(relicSkull);
        swayTargets.push({ obj: cagePivot, amp: 0.08, speed: 1.35 + (dpi % 3) * 0.22, phase: dpi * 1.17, axis: 'z' });
        pg.add(base, post, arm, cagePivot);
      } else if (dp.kind === 'steamConduit') {
        // Riveted iron & aged-bronze geothermal boiler manifold with twin exhaust stacks
        const plinth = new THREE.Mesh(tombBaseGeo, roughStoneDarkMat);
        plinth.scale.set(1.1, 0.85, 1.5);
        plinth.position.y = 0.1;
        const tank = new THREE.Mesh(pipeTankGeo, roughIronMat);
        tank.position.y = 0.92;
        const collar = new THREE.Mesh(cageRingGeo, roughBronzeMat);
        collar.rotation.x = Math.PI / 2;
        collar.scale.set(1.15, 1.15, 1.5);
        collar.position.y = 1.48;
        const stackA = new THREE.Mesh(pipeStackGeo, roughBronzeMat);
        stackA.position.set(-0.18, 2.02, 0);
        const stackB = new THREE.Mesh(pipeStackGeo, roughIronMat);
        stackB.scale.set(0.85, 0.82, 0.85);
        stackB.position.set(0.22, 1.88, 0.08);
        const wheel = new THREE.Mesh(valveWheelGeo, roughBronzeMat);
        wheel.position.set(0, 1.0, 0.42);
        const grate = new THREE.Mesh(coalGeo, emberMat);
        grate.scale.set(0.75, 0.45, 0.4);
        grate.position.set(0, 0.48, 0.36);
        pg.add(plinth, tank, collar, stackA, stackB, wheel, grate);
      } else if (dp.kind === 'coralArch') {
        // Organic branching reef coral arch on weathered sea-stone with cyan polyp nodes
        const base = new THREE.Mesh(tombBaseGeo, roughCoralTealMat);
        base.scale.set(1.25, 0.95, 1.2);
        base.position.y = 0.11;
        const leftL = new THREE.Mesh(coralBranchGeo, roughCoralMat);
        leftL.position.set(-0.36, 0.72, 0);
        leftL.rotation.z = -0.32;
        const rightL = new THREE.Mesh(coralBranchGeo, roughCoralMat);
        rightL.position.set(0.36, 0.72, 0);
        rightL.rotation.z = 0.32;
        const crown = new THREE.Mesh(coralBranchGeo, roughCoralMat);
        crown.scale.set(0.82, 0.76, 0.82);
        crown.position.set(0, 1.42, 0.05);
        crown.rotation.z = Math.PI / 2;
        const polypA = new THREE.Mesh(skullGeo, sporeGlowMat);
        polypA.position.set(-0.42, 1.24, 0.1);
        const polypB = new THREE.Mesh(skullGeo, sporeGlowMat);
        polypB.position.set(0.38, 1.18, -0.06);
        pulseTargets.push({ obj: polypA, baseScale: 1, amp: 0.18, speed: 2.2, phase: dpi * 0.9 });
        pg.add(base, leftL, rightL, crown, polypA, polypB);
      } else if (dp.kind === 'frozenReliquary') {
        // Obsidian plinth holding a crystalline ice casket around a glowing pale-bronze core
        const base = new THREE.Mesh(tombBaseGeo, roughBasaltMat);
        base.scale.set(1.05, 1.35, 1.4);
        base.position.y = 0.16;
        const core = new THREE.Mesh(obeliskShaftGeo, roughBronzeMat);
        core.scale.set(0.6, 0.55, 0.6);
        core.position.y = 0.96;
        const iceCase = new THREE.Mesh(spireGeo, frozenGlassMat);
        iceCase.scale.set(1.42, 0.96, 1.42);
        iceCase.position.y = 1.24;
        const shard = new THREE.Mesh(spireGeo, crystalMat);
        shard.scale.set(0.58, 0.62, 0.58);
        shard.position.set(0.34, 0.74, 0.18);
        shard.rotation.z = -0.35;
        pg.add(base, core, iceCase, shard);
      } else if (dp.kind === 'fleshPod') {
        // Organic pulsing crimson-chitin cocoon anchored by bruised sinew roots
        const pod = new THREE.Mesh(fleshPodGeo, roughFleshMat);
        pod.scale.set(1.0, 1.42, 0.96);
        pod.position.y = 0.78;
        const sac = new THREE.Mesh(skullGeo, fleshGlowMat);
        sac.scale.set(2.3, 2.8, 1.6);
        sac.position.set(0, 0.84, 0.34);
        pulseTargets.push({ obj: pod, baseScale: 1, amp: 0.065, speed: 2.4 + (dpi % 3) * 0.3, phase: dpi * 1.3 });
        pulseTargets.push({ obj: sac, baseScale: 2.3, amp: 0.16, speed: 2.4 + (dpi % 3) * 0.3, phase: dpi * 1.3 });
        pg.add(pod, sac);
        for (let t = 0; t < 4; t++) {
          const ang = (t / 4) * Math.PI * 2 + 0.3;
          const tendril = new THREE.Mesh(coralBranchGeo, roughFleshMat);
          tendril.scale.set(0.55, 0.62, 0.55);
          tendril.position.set(Math.cos(ang) * 0.42, 0.28, Math.sin(ang) * 0.42);
          tendril.rotation.set(Math.sin(ang) * 0.65, 0, -Math.cos(ang) * 0.65);
          pg.add(tendril);
        }
      } else if (dp.kind === 'basaltCairn') {
        // Staggered cluster of hexagonal volcanic basalt columns with glowing magma seam
        const cols: Array<[number, number, number, number]> = [
          [0, 0, 1.65, 1.08],
          [0.36, 0.16, 1.15, 0.86],
          [-0.34, 0.22, 0.92, 0.82],
          [0.12, -0.34, 1.32, 0.92],
          [-0.24, -0.26, 0.68, 0.76],
        ];
        for (const [cx, cz, ch, cr] of cols) {
          const col = new THREE.Mesh(hexColGeo, roughBasaltMat);
          col.scale.set(cr, ch, cr);
          col.position.set(cx, ch * 0.5, cz);
          pg.add(col);
        }
        const fissure = new THREE.Mesh(coalGeo, emberMat);
        fissure.scale.set(0.65, 0.45, 0.65);
        fissure.position.set(0.06, 1.68, 0.04);
        pg.add(fissure);
      } else if (dp.kind === 'sporeLantern') {
        // Curved root shepherd-crook suspending a glowing swaying bioluminescent spore bulb
        const base = new THREE.Mesh(hexColGeo, roughWoodMat);
        base.scale.set(1.2, 0.28, 1.2);
        base.position.y = 0.14;
        const stalk = new THREE.Mesh(gibbetPostGeo, roughWoodMat);
        stalk.scale.set(0.85, 0.88, 0.85);
        stalk.position.set(-0.18, 1.14, 0);
        stalk.rotation.z = -0.08;
        const crook = new THREE.Mesh(gibbetArmGeo, roughWoodMat);
        crook.scale.set(0.7, 0.85, 0.85);
        crook.position.set(0.1, 2.18, 0);
        const bulbPivot = new THREE.Group();
        bulbPivot.position.set(0.34, 2.14, 0);
        const stem = new THREE.Mesh(cageBarGeo, roughWoodMat);
        stem.scale.set(1.0, 0.34, 1.0);
        stem.position.y = -0.16;
        const bulb = new THREE.Mesh(alembicBulbGeo, sporeGlowMat);
        bulb.scale.set(0.68, 0.92, 0.68);
        bulb.position.y = -0.52;
        bulbPivot.add(stem, bulb);
        swayTargets.push({ obj: bulbPivot, amp: 0.11, speed: 1.65, phase: dpi * 1.4, axis: 'z' });
        pulseTargets.push({ obj: bulb, baseScale: 0.68, amp: 0.12, speed: 2.1, phase: dpi * 0.8 });
        pg.add(base, stalk, crook, bulbPivot);
      } else if (dp.kind === 'bloodFont') {
        // Fluted dark-stone sacrificial basin brimming with crimson ichor & tarnished bronze rim
        const base = new THREE.Mesh(hexColGeo, roughStoneDarkMat);
        base.scale.set(1.9, 0.24, 1.9);
        base.position.y = 0.12;
        const ped = new THREE.Mesh(fontPedGeo, roughStoneDarkMat);
        ped.position.y = 0.68;
        const basin = new THREE.Mesh(fontBasinGeo, roughStoneDarkMat);
        basin.position.y = 1.26;
        const rim = new THREE.Mesh(cageRingGeo, roughBronzeMat);
        rim.rotation.x = Math.PI / 2;
        rim.scale.set(1.85, 1.85, 1.2);
        rim.position.y = 1.44;
        const pool = new THREE.Mesh(fontPoolGeo, roughBloodMat);
        pool.position.y = 1.42;
        pg.add(base, ped, basin, rim, pool);
      } else if (dp.kind === 'sandstoneObelisk') {
        // Stepped desert sandstone plinth with tapered bronze-capped obelisk
        const step1 = new THREE.Mesh(tombBaseGeo, roughSandstoneMat);
        step1.scale.set(1.25, 1.1, 2.0);
        step1.position.y = 0.13;
        const step2 = new THREE.Mesh(tombBaseGeo, roughSandstoneMat);
        step2.scale.set(0.92, 0.9, 1.5);
        step2.position.y = 0.34;
        const shaft = new THREE.Mesh(obeliskShaftGeo, roughSandstoneMat);
        shaft.position.y = 1.52;
        const band = new THREE.Mesh(cageRingGeo, roughBronzeMat);
        band.rotation.x = Math.PI / 2;
        band.scale.set(0.75, 0.75, 1.4);
        band.position.y = 2.25;
        const tip = new THREE.Mesh(obeliskTipGeo, roughBronzeMat);
        tip.position.y = 2.9;
        pg.add(step1, step2, shaft, band, tip);
      } else if (dp.kind === 'chainWinch') {
        // Heavy timber dungeon windlass with hammered-iron spoked wheel & wound chain drum
        const leftPost = new THREE.Mesh(gibbetPostGeo, roughWoodMat);
        leftPost.scale.set(1.1, 0.56, 1.1);
        leftPost.position.set(-0.48, 0.72, 0);
        const rightPost = new THREE.Mesh(gibbetPostGeo, roughWoodMat);
        rightPost.scale.set(1.1, 0.56, 1.1);
        rightPost.position.set(0.48, 0.72, 0);
        const cross = new THREE.Mesh(gibbetArmGeo, roughWoodMat);
        cross.scale.set(1.25, 1.1, 1.1);
        cross.position.set(0, 1.38, 0);
        const drum = new THREE.Mesh(winchDrumGeo, roughIronMat);
        drum.position.set(0, 0.88, 0);
        const wheel = new THREE.Mesh(valveWheelGeo, roughIronMat);
        wheel.rotation.y = Math.PI / 2;
        wheel.scale.setScalar(1.45);
        wheel.position.set(0.56, 0.88, 0);
        const chainDrop = new THREE.Mesh(cageBarGeo, roughIronMat);
        chainDrop.scale.set(1.3, 0.9, 1.3);
        chainDrop.position.set(0, 0.44, 0.14);
        pg.add(leftPost, rightPost, cross, drum, wheel, chainDrop);
      } else if (dp.kind === 'alchemicalStill') {
        // Stone furnace hearth supporting aged-bronze alembic boiler, copper coil & glowing distillate
        const hearth = new THREE.Mesh(stillHearthGeo, roughStoneDarkMat);
        hearth.position.y = 0.36;
        const coal = new THREE.Mesh(coalGeo, emberMat);
        coal.scale.set(0.62, 0.45, 0.42);
        coal.position.set(0, 0.28, 0.42);
        const bulb = new THREE.Mesh(alembicBulbGeo, roughBronzeMat);
        bulb.position.y = 0.98;
        const neck = new THREE.Mesh(pipeStackGeo, roughBronzeMat);
        neck.scale.set(0.58, 0.58, 0.58);
        neck.position.set(0.18, 1.44, 0);
        neck.rotation.z = -0.58;
        const coil1 = new THREE.Mesh(coilTorusGeo, roughBronzeMat);
        coil1.rotation.x = Math.PI / 2;
        coil1.position.set(0.46, 1.04, 0);
        const coil2 = new THREE.Mesh(coilTorusGeo, roughBronzeMat);
        coil2.rotation.x = Math.PI / 2;
        coil2.position.set(0.46, 0.86, 0);
        const retort = new THREE.Mesh(alembicBulbGeo, alchemyGlowMat);
        retort.scale.set(0.56, 0.68, 0.56);
        retort.position.set(0.46, 0.46, 0);
        pulseTargets.push({ obj: retort, baseScale: 0.56, amp: 0.08, speed: 2.0, phase: dpi * 0.7 });
        pg.add(hearth, coal, bulb, neck, coil1, coil2, retort);
      } else {
        // ironBrazier — tripod forged iron fire-bowl with glowing coals
        for (let leg = 0; leg < 3; leg++) {
          const a = (leg / 3) * Math.PI * 2;
          const lm = new THREE.Mesh(brazierLegGeo, bandMat);
          lm.position.set(Math.cos(a) * 0.26, 0.52, Math.sin(a) * 0.26);
          lm.rotation.set(Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22);
          pg.add(lm);
        }
        const bowl = new THREE.Mesh(brazierBowlGeo, bandMat);
        bowl.position.y = 1.12;
        const coals = new THREE.Mesh(coalGeo, emberMat);
        coals.position.y = 1.3;
        pg.add(bowl, coals);
      }
      group.add(pg);
    }
  }

  // 6f. Living Dungeon Architecture & Atmospheric Life:
  //     1) Overhead Gothic Rib-Arches & Wall Pilasters spanning enclosed rooms
  //     2) Wall-Mounted Forged-Iron Torch Sconces & Swaying Tattered Heraldic Wall Banners
  //     3) Suspended Ceiling Chains & Hanging Iron Censers
  //     4) Inlaid Ancient Floor Rune Medallions in Focal Large Chambers
  //     5) Biome-Matched Drifting Ambient Motes (embers, spores, frost, crypt dust)
  {
    const friezeMat = new THREE.MeshLambertMaterial({
      color: 0xd8d2c6,
      map: textures.dungeonCarvedFrieze,
    });
    const bannerMat = new THREE.MeshLambertMaterial({
      color:
        dungeon.primaryBiome === 'fungal_grotto' || dungeon.primaryBiome === 'swamp'
          ? 0x76b88e
          : dungeon.primaryBiome === 'ice' || dungeon.primaryBiome === 'sunken_ruins'
            ? 0x78b8d6
            : 0xffffff,
      map: textures.dungeonBannerCloth,
      side: THREE.DoubleSide,
    });
    const medallionMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: textures.dungeonRuneMosaic,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const archIronMat = createRoughSurfaceMaterial('hammeredIron', { color: 0x3f444c, roughness: 0.85, bumpScale: 0.05 });
    const archBronzeMat = createRoughSurfaceMaterial('agedBronze', { color: 0xa4844e, roughness: 0.76, bumpScale: 0.04 });
    const censerEmberMat = new THREE.MeshBasicMaterial({
      color:
        dungeon.primaryBiome === 'fungal_grotto' || dungeon.primaryBiome === 'swamp'
          ? 0x6ee7b7
          : dungeon.primaryBiome === 'ice' || dungeon.primaryBiome === 'crystal_caverns'
            ? 0x7dd3fc
            : 0xff9b38,
    });
    const sconceFlameMat = new THREE.MeshBasicMaterial({
      map: flameTexture,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const pilasterGeo = new THREE.BoxGeometry(0.46, 1.0, 0.46);
    const beamGeo = new THREE.BoxGeometry(1.0, 0.44, 0.48);
    const bracketGeo = new THREE.BoxGeometry(0.26, 0.12, 0.44);
    const sconceCupGeo = new THREE.CylinderGeometry(0.14, 0.06, 0.26, 8);
    const sconceFlameGeo = new THREE.PlaneGeometry(0.46, 0.66);
    const bannerBarGeo = new THREE.CylinderGeometry(0.036, 0.036, 1.24, 8);
    bannerBarGeo.rotateZ(Math.PI / 2);
    const bannerClothGeo = new THREE.PlaneGeometry(1.08, 2.25, 4, 8);
    // Slight hanging curve & tapered heraldic swallowtail edge on wall banners
    {
      const bPos = bannerClothGeo.attributes.position as THREE.BufferAttribute;
      for (let bi = 0; bi < bPos.count; bi++) {
        const bx = bPos.getX(bi);
        const by = bPos.getY(bi);
        const down = (1.125 - by) / 2.25;
        bPos.setZ(bi, Math.sin(down * Math.PI) * 0.05 + Math.cos(bx * 5) * 0.025 * down);
        if (down > 0.78) {
          const notch = (1 - Math.abs(bx) / 0.54) * 0.28 * ((down - 0.78) / 0.22);
          bPos.setY(bi, by + notch);
        }
      }
      bPos.needsUpdate = true;
      bannerClothGeo.computeVertexNormals();
    }
    const chainDropGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6);
    const censerBodyGeo = new THREE.CylinderGeometry(0.24, 0.14, 0.34, 10);
    const censerCoreGeo = new THREE.IcosahedronGeometry(0.14, 1);
    const medallionGeo = new THREE.CircleGeometry(2.15, 24);
    medallionGeo.rotateX(-Math.PI / 2);

    disposables.push(
      friezeMat,
      bannerMat,
      medallionMat,
      archIronMat,
      archBronzeMat,
      censerEmberMat,
      sconceFlameMat,
      pilasterGeo,
      beamGeo,
      bracketGeo,
      sconceCupGeo,
      sconceFlameGeo,
      bannerBarGeo,
      bannerClothGeo,
      chainDropGeo,
      censerBodyGeo,
      censerCoreGeo,
      medallionGeo,
    );

    const isBannerBiome =
      dungeon.primaryBiome === 'castle' ||
      dungeon.primaryBiome === 'crypt' ||
      dungeon.primaryBiome === 'crimson_sanctuary' ||
      dungeon.primaryBiome === 'obsidian_citadel' ||
      dungeon.primaryBiome === 'red_night' ||
      dungeon.primaryBiome === 'marble' ||
      dungeon.primaryBiome === 'bone';

    let archBudget = 16;
    let bannerBudget = 22;
    let sconceBudget = 28;
    let censerBudget = 14;
    let medallionBudget = 8;

    for (let ri = 0; ri < dungeon.rooms.length; ri++) {
      const r = dungeon.rooms[ri];
      if (r.kind === 'pit' || r.kind === 'jumpVault' || r.kind === 'bazaarVault') continue;
      const cgx = Math.floor(r.x + r.w * 0.5);
      const cgz = Math.floor(r.z + r.h * 0.5);
      const centerTile = getTile(dungeon, cgx, cgz);
      if (!centerTile || centerTile.solid) continue;

      const floorY = centerTile.elevation;
      const ceilY = centerTile.ceilingY;
      const roomH = ceilY - floorY;
      const roomSpanX = r.w * ts;
      const roomSpanZ = r.h * ts;

      // 1) Overhead Carved Stone Rib-Arches & Flush Wall Pilasters in enclosed chambers
      if (!centerTile.openSky && archBudget > 0 && roomH >= 4.2 && r.w >= 4 && r.h >= 4 && ri % 2 === 0) {
        archBudget--;
        const spanAlongX = r.w <= r.h;
        const beamY = ceilY - 0.24;
        if (spanAlongX) {
          const xMin = gridToWorldCenter(r.x, gs, ts) - half + 0.22;
          const xMax = gridToWorldCenter(r.x + r.w - 1, gs, ts) + half - 0.22;
          const wz = gridToWorldCenter(cgz, gs, ts);
          const beam = new THREE.Mesh(beamGeo, friezeMat);
          beam.scale.set(roomSpanX - 0.1, 1, 1);
          beam.position.set((xMin + xMax) * 0.5, beamY, wz);
          const pL = new THREE.Mesh(pilasterGeo, friezeMat);
          pL.scale.set(1, roomH, 1);
          pL.position.set(xMin, floorY + roomH * 0.5, wz);
          const pR = new THREE.Mesh(pilasterGeo, friezeMat);
          pR.scale.set(1, roomH, 1);
          pR.position.set(xMax, floorY + roomH * 0.5, wz);
          group.add(beam, pL, pR);
        } else {
          const zMin = gridToWorldCenter(r.z, gs, ts) - half + 0.22;
          const zMax = gridToWorldCenter(r.z + r.h - 1, gs, ts) + half - 0.22;
          const wx = gridToWorldCenter(cgx, gs, ts);
          const beam = new THREE.Mesh(beamGeo, friezeMat);
          beam.rotation.y = Math.PI / 2;
          beam.scale.set(roomSpanZ - 0.1, 1, 1);
          beam.position.set(wx, beamY, (zMin + zMax) * 0.5);
          const pN = new THREE.Mesh(pilasterGeo, friezeMat);
          pN.scale.set(1, roomH, 1);
          pN.position.set(wx, floorY + roomH * 0.5, zMin);
          const pS = new THREE.Mesh(pilasterGeo, friezeMat);
          pS.scale.set(1, roomH, 1);
          pS.position.set(wx, floorY + roomH * 0.5, zMax);
          group.add(beam, pN, pS);
        }
      }

      // 2) Suspended Ceiling Chains & Swaying Iron Censers in enclosed chambers
      if (!centerTile.openSky && censerBudget > 0 && roomH >= 4.4 && r.w >= 4 && r.h >= 4) {
        censerBudget--;
        const dropLen = Math.min(2.2, Math.max(1.1, roomH - 3.0));
        const censerPivot = new THREE.Group();
        censerPivot.position.set(r.centerX, ceilY - 0.04, r.centerZ);
        const chain = new THREE.Mesh(chainDropGeo, archIronMat);
        chain.scale.set(1, dropLen, 1);
        chain.position.y = -dropLen * 0.5;
        const body = new THREE.Mesh(censerBodyGeo, archIronMat);
        body.position.y = -dropLen - 0.16;
        const core = new THREE.Mesh(censerCoreGeo, censerEmberMat);
        core.position.y = -dropLen - 0.04;
        censerPivot.add(chain, body, core);
        swayTargets.push({ obj: censerPivot, amp: 0.055, speed: 1.1 + (ri % 4) * 0.18, phase: ri * 1.7, axis: ri % 2 === 0 ? 'x' : 'z' });
        group.add(censerPivot);
      }

      // 3) Ancient Inlaid Floor Rune Medallions in large focal chambers
      if (
        medallionBudget > 0 &&
        r.w >= 5 &&
        r.h >= 5 &&
        !centerTile.isPlatform &&
        !centerTile.rampDir &&
        r.kind !== 'stairs' &&
        r.kind !== 'temple' &&
        Math.hypot(r.centerX - dungeon.downstairs.x, r.centerZ - dungeon.downstairs.z) > 3.2
      ) {
        medallionBudget--;
        const med = new THREE.Mesh(medallionGeo, medallionMat);
        med.position.set(r.centerX, floorY + 0.025, r.centerZ);
        med.frustumCulled = false;
        group.add(med);
      }

      // 4) Wall-Mounted Iron Torch Sconces & Tattered Hanging Wall Banners flush against solid walls
      const wallCandidates: Array<{ gx: number; gz: number; nx: number; nz: number; rotY: number }> = [
        { gx: cgx, gz: r.z, nx: 0, nz: 1, rotY: 0 },
        { gx: cgx, gz: r.z + r.h - 1, nx: 0, nz: -1, rotY: Math.PI },
        { gx: r.x, gz: cgz, nx: 1, nz: 0, rotY: Math.PI * 0.5 },
        { gx: r.x + r.w - 1, gz: cgz, nx: -1, nz: 0, rotY: -Math.PI * 0.5 },
      ];
      if (r.w >= 6) {
        wallCandidates.push(
          { gx: r.x + 1, gz: r.z, nx: 0, nz: 1, rotY: 0 },
          { gx: r.x + r.w - 2, gz: r.z, nx: 0, nz: 1, rotY: 0 },
          { gx: r.x + 1, gz: r.z + r.h - 1, nx: 0, nz: -1, rotY: Math.PI },
          { gx: r.x + r.w - 2, gz: r.z + r.h - 1, nx: 0, nz: -1, rotY: Math.PI },
        );
      }
      for (let wi = 0; wi < wallCandidates.length; wi++) {
        const wc = wallCandidates[wi];
        const innerT = getTile(dungeon, wc.gx, wc.gz);
        const wallT = getTile(dungeon, wc.gx - wc.nx, wc.gz - wc.nz);
        if (!innerT || innerT.solid || !wallT || !wallT.solid) continue;
        const wx = gridToWorldCenter(wc.gx, gs, ts) - wc.nx * (half - 0.08);
        const wz = gridToWorldCenter(wc.gz, gs, ts) - wc.nz * (half - 0.08);
        if (dungeon.doors.some((d) => Math.hypot(d.x - wx, d.z - wz) < 2.2)) continue;

        if (isBannerBiome && bannerBudget > 0 && (ri + wi) % 2 === 0 && roomH >= 3.8) {
          bannerBudget--;
          const bg = new THREE.Group();
          bg.position.set(wx + wc.nx * 0.08, innerT.elevation + Math.min(3.55, roomH - 0.65), wz + wc.nz * 0.08);
          bg.rotation.y = wc.rotY;
          const bar = new THREE.Mesh(bannerBarGeo, archBronzeMat);
          const clothPivot = new THREE.Group();
          const cloth = new THREE.Mesh(bannerClothGeo, bannerMat);
          cloth.position.y = -1.14;
          clothPivot.add(cloth);
          swayTargets.push({ obj: clothPivot, amp: 0.045, speed: 1.5 + (wi % 3) * 0.25, phase: ri * 2.1 + wi, axis: 'x' });
          bg.add(bar, clothPivot);
          group.add(bg);
        } else if (sconceBudget > 0 && (ri + wi) % 2 === 1) {
          sconceBudget--;
          const sg = new THREE.Group();
          const sconceY = innerT.elevation + 2.35;
          sg.position.set(wx + wc.nx * 0.06, sconceY, wz + wc.nz * 0.06);
          sg.rotation.y = wc.rotY;
          const bracket = new THREE.Mesh(bracketGeo, archIronMat);
          bracket.position.set(0, -0.1, 0.14);
          const cup = new THREE.Mesh(sconceCupGeo, archIronMat);
          cup.position.set(0, 0.05, 0.3);
          sg.add(bracket, cup);
          group.add(sg);

          const flame = new THREE.Mesh(sconceFlameGeo, sconceFlameMat);
          flame.position.set(wx + wc.nx * 0.36, sconceY + 0.38, wz + wc.nz * 0.36);
          group.add(flame);
          brazierFlames.push(flame);
        }
      }
    }
  }

  // 7. 3D In-World Consecrated Dungeon Temples & Solemn Carved 3D Stone/Bronze Shrine Effigies
  if (dungeon.altars && dungeon.altars.length > 0) {
    const baseGeo = new THREE.BoxGeometry(1.96, 0.28, 1.96);
    const pedestalGeo = new THREE.BoxGeometry(1.32, 0.88, 1.32);
    const slabGeo = new THREE.BoxGeometry(1.58, 0.16, 1.58);
    const ringGeo = new THREE.RingGeometry(1.04, 1.38, 16);
    ringGeo.rotateX(-Math.PI / 2);
    const colGeo = new THREE.CylinderGeometry(0.28, 0.34, 4.4, 8);
    const capGeo = new THREE.BoxGeometry(0.84, 0.24, 0.84);

    const altarStoneMat = new THREE.MeshLambertMaterial({
      map: textures.townStoneWall,
      color: 0x9b968c,
      flatShading: true,
    });
    const altarBronzeMat = new THREE.MeshLambertMaterial({
      map: textures.vaultGoldTrim,
      color: 0x9c8256,
      flatShading: true,
    });
    const altarIronMat = new THREE.MeshLambertMaterial({
      map: textures.roughIron,
      color: 0x45494f,
      flatShading: true,
    });
    disposables.push(baseGeo, pedestalGeo, slabGeo, ringGeo, colGeo, capGeo, altarStoneMat, altarBronzeMat, altarIronMat);

    // Frame every consecrated dungeon temple room with 4 weathered gothic stone corner columns
    const templeRoomIds = new Set(dungeon.altars.map((a) => a.roomId));
    for (const rid of templeRoomIds) {
      const tr = dungeon.rooms.find((r) => r.id === rid);
      if (!tr) continue;
      const cornerCoords: [number, number][] = [
        [tr.x + 0.55, tr.z + 0.55],
        [tr.x + tr.w - 1.55, tr.z + 0.55],
        [tr.x + 0.55, tr.z + tr.h - 1.55],
        [tr.x + tr.w - 1.55, tr.z + tr.h - 1.55],
      ];
      for (const [cgx, cgz] of cornerCoords) {
        const wx = gridToWorldCenter(Math.round(cgx), gs, ts);
        const wz = gridToWorldCenter(Math.round(cgz), gs, ts);
        if (dungeon.vaultChests?.some((vc) => Math.hypot(vc.x - wx, vc.z - wz) < 4.2)) {
          continue;
        }
        const col = new THREE.Mesh(colGeo, altarStoneMat);
        col.position.set(wx, tr.elevation + 2.2, wz);
        const capB = new THREE.Mesh(capGeo, altarBronzeMat);
        capB.position.set(wx, tr.elevation + 0.12, wz);
        const capT = new THREE.Mesh(capGeo, altarBronzeMat);
        capT.position.set(wx, tr.elevation + 4.35, wz);
        group.add(col, capB, capT);
      }
    }

    for (const altar of dungeon.altars) {
      const god = GODS[altar.godId];
      const glowColor = new THREE.Color(god.color);
      const hsl = { h: 0, s: 0, l: 0 };
      glowColor.getHSL(hsl);
      glowColor.setHSL(hsl.h, Math.max(hsl.s, 0.72), Math.max(hsl.l, 0.62));
      const coreGlowColor = glowColor.clone().lerp(new THREE.Color(0xffffff), 0.35);

      const auraMat = new THREE.MeshBasicMaterial({
        color: glowColor,
        transparent: true,
        opacity: 0.84,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const emberMat = new THREE.MeshBasicMaterial({
        color: coreGlowColor,
      });
      const altarGlowBronzeMat = altarBronzeMat.clone();
      altarGlowBronzeMat.emissive.copy(glowColor);
      altarGlowBronzeMat.emissiveIntensity = 0.68;
      const altarGlowStoneMat = altarStoneMat.clone();
      altarGlowStoneMat.emissive.copy(glowColor);
      altarGlowStoneMat.emissiveIntensity = 0.28;
      disposables.push(auraMat, emberMat, altarGlowBronzeMat, altarGlowStoneMat);

      const g = new THREE.Group();
      g.position.set(altar.x, altar.y, altar.z);

      const base = new THREE.Mesh(baseGeo, altarGlowStoneMat);
      base.position.y = 0.14;
      base.frustumCulled = false;

      const ped = new THREE.Mesh(pedestalGeo, altarGlowStoneMat);
      ped.position.y = 0.72;
      ped.frustumCulled = false;

      const slab = new THREE.Mesh(slabGeo, altarGlowBronzeMat);
      slab.position.y = 1.24;
      slab.frustumCulled = false;

      const sculpture = buildPsxGodShrineSculpture(
        altar.godId,
        altarGlowStoneMat,
        altarGlowBronzeMat,
        altarIronMat,
        emberMat,
        0.72,
      );
      sculpture.group.position.y = 1.32;
      for (const sg of sculpture.disposables) disposables.push(sg);

      const ring = new THREE.Mesh(ringGeo, auraMat);
      ring.position.y = 0.05;
      ring.frustumCulled = false;
      pulseTargets.push({
        obj: ring,
        baseScale: 1.0,
        amp: 0.08,
        speed: 2.6,
        phase: altar.x * 0.41 + altar.z * 0.29,
      });

      addInteractableHalo(g, 0, 2.05, 0, glowColor, 3.3, 0.74, 2.6, 0.14);
      addInteractableHalo(g, 0, 1.55, 0, coreGlowColor, 1.85, 0.62, 3.4, 0.12);

      const altarLight = new THREE.PointLight(glowColor.getHex(), 2.6, 11.5, 1.5);
      altarLight.position.set(0, 2.25, 0);

      g.add(base, ped, slab, sculpture.group, ring, altarLight);
      group.add(g);
    }
  }

  // 8. Interactive 3D Daggerfall Doors (rough iron-strapped oak leaves swinging cleanly on hinges!)
  if (dungeon.doors && dungeon.doors.length > 0) {
    const jambGeo = new THREE.BoxGeometry(0.32, 3.6, 0.44);
    const lintelGeo = new THREE.BoxGeometry(ts + 0.1, 0.46, 0.5);
    const leafGeo = new THREE.BoxGeometry(ts - 0.66, 3.35, 0.2);
    leafGeo.translate((ts - 0.66) * 0.5, 0, 0); // Pivot on left hinge!
    const handlePlateGeo = new THREE.BoxGeometry(0.28, 0.42, 0.3);
    const handleRingGeo = new THREE.TorusGeometry(0.13, 0.036, 6, 12);
    const thresholdGeo = new THREE.PlaneGeometry(ts - 0.82, 0.56);
    thresholdGeo.rotateX(-Math.PI / 2);

    const frameMat = new THREE.MeshLambertMaterial({ map: textures.townStoneWall, color: 0xb8b2a2 });
    const oakDoorMat = new THREE.MeshLambertMaterial({
      map: textures.townDoorWood,
      color: 0xf0e2c8,
      emissive: 0x6b4a1e,
      emissiveIntensity: 0.36,
    });
    const vaultDoorMat = new THREE.MeshLambertMaterial({
      map: textures.vaultGoldTrim,
      color: 0xffe69c,
      emissive: 0xd99b24,
      emissiveIntensity: 0.68,
    });
    const oakSigilMat = new THREE.MeshBasicMaterial({ color: 0xffd370 });
    const vaultSigilMat = new THREE.MeshBasicMaterial({ color: 0xfff08a });
    const oakThresholdMat = new THREE.MeshBasicMaterial({
      color: 0xffc857,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const vaultThresholdMat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(
      jambGeo,
      lintelGeo,
      leafGeo,
      handlePlateGeo,
      handleRingGeo,
      thresholdGeo,
      frameMat,
      oakDoorMat,
      vaultDoorMat,
      oakSigilMat,
      vaultSigilMat,
      oakThresholdMat,
      vaultThresholdMat,
    );

    const handleX = (ts - 0.66) * 0.78;
    for (const door of dungeon.doors) {
      const dg = new THREE.Group();
      dg.position.set(door.x, door.y, door.z);
      if (door.axis === 'NS') dg.rotation.y = Math.PI * 0.5;

      const leftJamb = new THREE.Mesh(jambGeo, frameMat);
      leftJamb.position.set(-(ts * 0.5 - 0.16), 1.8, 0);
      const rightJamb = new THREE.Mesh(jambGeo, frameMat);
      rightJamb.position.set(ts * 0.5 - 0.16, 1.8, 0);
      const lintel = new THREE.Mesh(lintelGeo, frameMat);
      lintel.position.set(0, 3.65, 0);

      const pivot = new THREE.Group();
      pivot.position.set(-(ts * 0.5 - 0.32), 1.68, 0);
      const leaf = new THREE.Mesh(leafGeo, door.isVaultDoor ? vaultDoorMat : oakDoorMat);
      leaf.frustumCulled = false;

      const sigilMat = door.isVaultDoor ? vaultSigilMat : oakSigilMat;
      const handlePlate = new THREE.Mesh(handlePlateGeo, sigilMat);
      handlePlate.position.set(handleX, -0.18, 0);
      handlePlate.frustumCulled = false;
      const frontRing = new THREE.Mesh(handleRingGeo, sigilMat);
      frontRing.position.set(handleX, -0.24, 0.17);
      frontRing.frustumCulled = false;
      const backRing = new THREE.Mesh(handleRingGeo, sigilMat);
      backRing.position.set(handleX, -0.24, -0.17);
      backRing.frustumCulled = false;

      pivot.add(leaf, handlePlate, frontRing, backRing);
      addInteractableHalo(
        pivot,
        handleX,
        -0.18,
        0,
        door.isVaultDoor ? 0xffe066 : 0xffca66,
        door.isVaultDoor ? 1.85 : 1.35,
        door.isVaultDoor ? 0.78 : 0.62,
        2.9,
        0.13,
      );
      if (door.open) pivot.rotation.y = Math.PI * 0.46;

      const threshold = new THREE.Mesh(
        thresholdGeo,
        door.isVaultDoor ? vaultThresholdMat : oakThresholdMat,
      );
      threshold.position.set(0, 0.04, 0);
      threshold.frustumCulled = false;

      dg.add(leftJamb, rightJamb, lintel, pivot, threshold);
      if (door.isVaultDoor) {
        const doorLight = new THREE.PointLight(0xffd566, 1.8, 8.0, 1.6);
        doorLight.position.set(0, 1.9, 0);
        dg.add(doorLight);
      }
      group.add(dg);
      doorPivots.set(door.id, pivot);
    }
  }

  // 9. Guarded & Hidden 3D Treasure Vault Chests (Dragon/Demonic/Absurd relic coffers!)
  if (dungeon.vaultChests && dungeon.vaultChests.length > 0) {
    const chestBaseGeo = new THREE.BoxGeometry(1.55, 0.72, 1.0);
    const chestLidGeo = new THREE.BoxGeometry(1.62, 0.34, 1.06);
    chestLidGeo.translate(0, 0.17, 0.53); // Hinge at back edge
    const bandGeo = new THREE.BoxGeometry(1.66, 0.16, 1.08);
    const lockPlateGeo = new THREE.BoxGeometry(0.28, 0.34, 0.12);
    const chestRingGeo = new THREE.RingGeometry(0.95, 1.38, 22);
    chestRingGeo.rotateX(-Math.PI / 2);

    const chestWoodMat = new THREE.MeshLambertMaterial({
      map: textures.townTimberTrim,
      color: 0xd4a46c,
      emissive: 0x4d3010,
      emissiveIntensity: 0.36,
    });
    const chestGoldMat = new THREE.MeshLambertMaterial({
      map: textures.vaultGoldTrim,
      color: 0xffe48a,
      emissive: 0xffc440,
      emissiveIntensity: 0.84,
    });
    const chestRingMat = new THREE.MeshBasicMaterial({
      color: 0xffd566,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(
      chestBaseGeo,
      chestLidGeo,
      bandGeo,
      lockPlateGeo,
      chestRingGeo,
      chestWoodMat,
      chestGoldMat,
      chestRingMat,
    );

    for (const vc of dungeon.vaultChests) {
      const cg = new THREE.Group();
      cg.position.set(vc.x, vc.y, vc.z);

      const base = new THREE.Mesh(chestBaseGeo, chestWoodMat);
      base.position.y = 0.36;
      const band = new THREE.Mesh(bandGeo, chestGoldMat);
      band.position.y = 0.42;
      const lockPlate = new THREE.Mesh(lockPlateGeo, chestGoldMat);
      lockPlate.position.set(0, 0.58, 0.52);

      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.72, -0.53);
      const lid = new THREE.Mesh(chestLidGeo, chestGoldMat);
      lidPivot.add(lid);
      if (vc.opened) lidPivot.rotation.x = -1.2;

      // Golden treasure glow aura (no overhead spotlight cone; dims automatically once opened)
      const glowGroup = new THREE.Group();
      const chestRing = new THREE.Mesh(chestRingGeo, chestRingMat);
      chestRing.position.set(0, 0.05, 0);
      chestRing.frustumCulled = false;
      glowGroup.add(chestRing);
      pulseTargets.push({
        obj: chestRing,
        baseScale: 1.0,
        amp: 0.09,
        speed: 3.1,
        phase: vc.x * 0.33 + vc.z * 0.47,
      });
      addInteractableHalo(glowGroup, 0, 0.9, 0.08, 0xffdc66, 2.45, 0.78, 3.2, 0.15);
      const chestLight = new THREE.PointLight(0xffcf55, 2.2, 9.0, 1.55);
      chestLight.position.set(0, 1.15, 0.25);
      glowGroup.add(chestLight);
      glowGroup.visible = !vc.opened;

      cg.add(base, band, lockPlate, lidPivot, glowGroup);
      group.add(cg);
      vaultChestRefs.set(vc.id, { lid: lidPivot, glowGroup });
    }
  }

  // 9b. Downstairs ('>') is now a full sculpted rough-textured 3D stone staircase managed in scene.ts!

  // 9c. Upstairs ('<') Rough-Textured 3D Ascending Stone Staircase (vital during 15-Floor Orb Run Ascent!)
  if (!dungeon.isOpenField && dungeon.upstairs) {
    const up = dungeon.upstairs;
    const upStairs = buildDungeonStairs3D('up');
    upStairs.group.position.set(up.x, up.y, up.z);
    upStairs.setVisualState('open', 0);
    const ringGeo = new THREE.RingGeometry(1.38, 1.72, 22);
    ringGeo.rotateX(-Math.PI / 2);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, glowMat);
    ring.position.set(0, 0.05, 0);
    pulseTargets.push({
      obj: ring,
      baseScale: 1.0,
      amp: 0.08,
      speed: 2.9,
      phase: up.x * 0.29 + up.z * 0.43,
    });
    upStairs.group.add(ring);
    addInteractableHalo(upStairs.group, 0, 1.35, 0, 0x4ade80, 2.9, 0.76, 2.8, 0.14);
    const upLight = new THREE.PointLight(0x4ade80, 2.3, 10.5, 1.55);
    upLight.position.set(0, 1.75, 0);
    upStairs.group.add(upLight);
    group.add(upStairs.group);
    disposables.push(ringGeo, glowMat, { dispose: () => upStairs.dispose() });
  }

  // 9d. D:10 Abyssal Rift Gate (Swirling Magenta-Violet Void Portal leading into THE ABYSS!)
  if (dungeon.abyssGate) {
    const ag = dungeon.abyssGate;
    const gateGroup = new THREE.Group();
    gateGroup.position.set(ag.x, ag.y, ag.z);
    const pillarGeo = new THREE.CylinderGeometry(0.28, 0.42, 4.2, 7);
    const outerRingGeo = new THREE.TorusGeometry(1.55, 0.16, 8, 22);
    const innerDiscGeo = new THREE.CircleGeometry(1.38, 20);
    const floorRingGeo = new THREE.RingGeometry(1.6, 2.25, 22);
    floorRingGeo.rotateX(-Math.PI / 2);
    const pillarMat = new THREE.MeshLambertMaterial({
      map: textures.abyssPillar,
      color: 0xd8b4fe,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.48,
    });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xe879f9 });
    const discMat = new THREE.MeshBasicMaterial({
      color: 0x4c1d95,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const floorMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(pillarGeo, outerRingGeo, innerDiscGeo, floorRingGeo, pillarMat, ringMat, discMat, floorMat);
    const pL = new THREE.Mesh(pillarGeo, pillarMat);
    pL.position.set(-1.65, 2.1, 0);
    const pR = new THREE.Mesh(pillarGeo, pillarMat);
    pR.position.set(1.65, 2.1, 0);
    const torus = new THREE.Mesh(outerRingGeo, ringMat);
    torus.position.set(0, 2.15, 0);
    const disc = new THREE.Mesh(innerDiscGeo, discMat);
    disc.position.set(0, 2.15, 0);
    const fRing = new THREE.Mesh(floorRingGeo, floorMat);
    fRing.position.set(0, 0.08, 0);
    pulseTargets.push({
      obj: fRing,
      baseScale: 1.0,
      amp: 0.08,
      speed: 3.2,
      phase: ag.x * 0.21 + ag.z * 0.37,
    });
    addInteractableHalo(gateGroup, 0, 2.15, 0, 0xe879f9, 4.3, 0.8, 3.4, 0.15);
    const gateLight = new THREE.PointLight(0xe879f9, 2.8, 13, 1.5);
    gateLight.position.set(0, 2.2, 0.3);
    gateGroup.add(pL, pR, torus, disc, fRing, gateLight);
    group.add(gateGroup);
  }

  // 10. Hidden Subterranean Bazaar Vault — Full Merchant Pavilion, Striped Canopy, Stocked Wares & Keeper Sprite!
  if (dungeon.bazaarVault) {
    const bv = dungeon.bazaarVault;
    const bg = new THREE.Group();
    bg.position.set(bv.x, bv.y, bv.z);

    const rugGeo = new THREE.BoxGeometry(5.2, 0.06, 4.2);
    const counterGeo = new THREE.BoxGeometry(3.2, 1.04, 1.05);
    const counterTopGeo = new THREE.BoxGeometry(3.38, 0.14, 1.2);
    const postGeo = new THREE.BoxGeometry(0.24, 3.25, 0.24);
    const stripeGeo = new THREE.BoxGeometry(0.76, 0.2, 2.55);
    const fringeGeo = new THREE.BoxGeometry(3.85, 0.18, 0.08);
    const crateGeo = new THREE.BoxGeometry(0.85, 0.85, 0.85);
    const bottleGeo = new THREE.CylinderGeometry(0.08, 0.11, 0.36, 7);
    const bladeGeo = new THREE.BoxGeometry(0.08, 0.78, 0.16);
    const lanternGeo = new THREE.BoxGeometry(0.24, 0.34, 0.24);
    const ringGeo = new THREE.RingGeometry(2.1, 2.55, 24);
    ringGeo.rotateX(-Math.PI / 2);

    const rugMat = new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: 0x7c1d32 });
    const oakMat = new THREE.MeshLambertMaterial({ map: textures.townTimberTrim, color: 0x8f5b32 });
    const awningPlumMat = new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: 0x6b21a8 });
    const awningGoldMat = new THREE.MeshLambertMaterial({ map: textures.vaultGoldTrim, color: 0xeab308 });
    const trimMat = new THREE.MeshLambertMaterial({
      map: textures.vaultGoldTrim,
      color: 0xffd978,
      emissive: 0xd99b26,
      emissiveIntensity: 0.58,
    });
    const rubyBottleMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const azureBottleMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const emeraldBottleMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    const steelMat = new THREE.MeshLambertMaterial({ map: textures.roughIron, color: 0xdbeafe });
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffe494 });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffc83d,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const keeperRig = buildPsxHumanoidRig({
      id: 'dungeon_bazaar_keeper',
      spriteUrl: '/sprites/townsfolk/role_m_merchant.png',
      garb: 'robe',
      headgear: 'hood',
      prop: 'ledger',
      cape: true,
      skin: '#b89476',
      primary: '#581c87',
      secondary: '#2d1244',
      trim: '#eab308',
      hair: '#3b155e',
      boots: '#24181e',
      height: 1.94,
      shoulderScale: 1.04,
    });
    keeperRig.group.position.set(0, 0.06, -0.68);
    keeperRig.group.rotation.y = 0;
    keeperRig.group.traverse((obj) => {
      obj.frustumCulled = false;
    });
    disposables.push(
      rugGeo,
      counterGeo,
      counterTopGeo,
      postGeo,
      stripeGeo,
      fringeGeo,
      crateGeo,
      bottleGeo,
      bladeGeo,
      lanternGeo,
      ringGeo,
      rugMat,
      oakMat,
      awningPlumMat,
      awningGoldMat,
      trimMat,
      rubyBottleMat,
      azureBottleMat,
      emeraldBottleMat,
      steelMat,
      lanternMat,
      ringMat,
      keeperRig,
    );

    const rug = new THREE.Mesh(rugGeo, rugMat);
    rug.position.set(0, 0.03, 0.25);
    const counter = new THREE.Mesh(counterGeo, oakMat);
    counter.position.set(0, 0.52, 0.15);
    const counterTop = new THREE.Mesh(counterTopGeo, trimMat);
    counterTop.position.set(0, 1.07, 0.15);

    // 4 gilded corner pavilion posts
    for (const [px, pz] of [[-1.65, -0.95], [1.65, -0.95], [-1.65, 0.85], [1.65, 0.85]]) {
      const post = new THREE.Mesh(postGeo, trimMat);
      post.position.set(px, 1.62, pz);
      bg.add(post);
    }

    // Striped Royal Plum & Gold Merchant Canopy
    for (let si = 0; si < 5; si++) {
      const stripe = new THREE.Mesh(stripeGeo, si % 2 === 0 ? awningPlumMat : awningGoldMat);
      stripe.position.set(-1.52 + si * 0.76, 3.24, -0.05);
      stripe.rotation.x = 0.12;
      bg.add(stripe);
    }
    const frontFringe = new THREE.Mesh(fringeGeo, trimMat);
    frontFringe.position.set(0, 3.04, 1.18);
    bg.add(frontFringe);

    // Hanging warm brass market lanterns at pavilion front corners with glowing halos
    for (const lx of [-1.52, 1.52]) {
      const lantern = new THREE.Mesh(lanternGeo, lanternMat);
      lantern.position.set(lx, 2.75, 0.92);
      bg.add(lantern);
      addInteractableHalo(bg, lx, 2.75, 0.92, 0xffdf78, 2.0, 0.78, 3.0, 0.14);
    }
    addInteractableHalo(bg, 0, 1.55, 0.25, 0xffd166, 2.7, 0.52, 2.5, 0.12);

    // Stocked merchandise atop the bazaar counter (glowing potions & gleaming blades)
    const bottleMats = [rubyBottleMat, azureBottleMat, emeraldBottleMat];
    for (let bi = 0; bi < 3; bi++) {
      const bottle = new THREE.Mesh(bottleGeo, bottleMats[bi]);
      bottle.position.set(-1.15 + bi * 0.28, 1.32, 0.2);
      bg.add(bottle);
    }
    for (let wi = 0; wi < 2; wi++) {
      const blade = new THREE.Mesh(bladeGeo, steelMat);
      blade.position.set(0.85 + wi * 0.28, 1.48, 0.18);
      blade.rotation.z = -0.18 + wi * 0.36;
      bg.add(blade);
    }

    // Stacked supply crates flanking the stall
    const leftCrate = new THREE.Mesh(crateGeo, oakMat);
    leftCrate.position.set(-2.15, 0.42, -0.35);
    const rightCrate = new THREE.Mesh(crateGeo, oakMat);
    rightCrate.position.set(2.15, 0.42, -0.35);
    const topCrate = new THREE.Mesh(crateGeo, oakMat);
    topCrate.scale.set(0.75, 0.75, 0.75);
    topCrate.position.set(2.1, 1.12, -0.4);
    bg.add(leftCrate, rightCrate, topCrate);

    const floorRing = new THREE.Mesh(ringGeo, ringMat);
    floorRing.position.set(0, 0.06, 0.15);
    pulseTargets.push({
      obj: floorRing,
      baseScale: 1.0,
      amp: 0.06,
      speed: 2.5,
      phase: bv.x * 0.31 + bv.z * 0.27,
    });
    const bazaarLight = new THREE.PointLight(0xffd166, 2.4, 12, 1.5);
    bazaarLight.position.set(0, 2.35, 0.55);

    bg.add(rug, counter, counterTop, keeperRig.group, floorRing, bazaarLight);
    group.add(bg);
  }

  // 11. Mysterious Hidden Cult Sanctum (obsidian ritual circle, 8 black-flame candles, veiled calendar idol & occult light)
  if (dungeon.cultSanctum) {
    const cs = dungeon.cultSanctum;
    const cg = new THREE.Group();
    cg.position.set(cs.x, cs.y, cs.z);

    // Outer & inner painted occult ritual rings on the cavern floor
    const outerCircleGeo = new THREE.RingGeometry(2.65, 3.05, 28);
    outerCircleGeo.rotateX(-Math.PI / 2);
    const innerCircleGeo = new THREE.RingGeometry(1.45, 1.65, 24);
    innerCircleGeo.rotateX(-Math.PI / 2);
    const slabGeo = new THREE.CylinderGeometry(1.38, 1.52, 0.24, 12);
    const plinthGeo = new THREE.BoxGeometry(1.15, 1.35, 1.15);
    const idolBodyGeo = new THREE.CylinderGeometry(0.28, 0.44, 1.65, 8);
    const idolHeadGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.52, 8);
    const idolHornGeo = new THREE.ConeGeometry(0.08, 0.44, 6);
    const haloGeo = new THREE.TorusGeometry(0.68, 0.06, 6, 18);
    const candleGeo = new THREE.CylinderGeometry(0.065, 0.08, 0.56, 6);
    const flameGeo = new THREE.ConeGeometry(0.08, 0.28, 5);
    const bannerPoleGeo = new THREE.CylinderGeometry(0.05, 0.05, 3.2, 5);
    const bannerClothGeo = new THREE.BoxGeometry(0.75, 1.65, 0.06);

    const obsidianMat = new THREE.MeshLambertMaterial({ map: textures.boneWallColor, color: 0x3a2842 });
    const brassMat = new THREE.MeshLambertMaterial({
      map: textures.vaultGoldTrim,
      color: 0xd9a848,
      emissive: 0xc44cd4,
      emissiveIntensity: 0.56,
    });
    const veilMat = new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: 0x5b1230 });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd946ef,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const waxMat = new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: 0x261d29 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xe879f9 });

    disposables.push(
      outerCircleGeo,
      innerCircleGeo,
      slabGeo,
      plinthGeo,
      idolBodyGeo,
      idolHeadGeo,
      idolHornGeo,
      haloGeo,
      candleGeo,
      flameGeo,
      bannerPoleGeo,
      bannerClothGeo,
      obsidianMat,
      brassMat,
      veilMat,
      ringMat,
      innerRingMat,
      waxMat,
      flameMat,
    );

    const outerRing = new THREE.Mesh(outerCircleGeo, ringMat);
    outerRing.position.set(0, 0.05, 0);
    pulseTargets.push({
      obj: outerRing,
      baseScale: 1.0,
      amp: 0.06,
      speed: 2.4,
      phase: cs.x * 0.25 + cs.z * 0.35,
    });
    const innerRing = new THREE.Mesh(innerCircleGeo, innerRingMat);
    innerRing.position.set(0, 0.06, 0);
    const slab = new THREE.Mesh(slabGeo, obsidianMat);
    slab.position.set(0, 0.12, 0);
    const plinth = new THREE.Mesh(plinthGeo, obsidianMat);
    plinth.position.set(0, 0.88, 0);
    const idolBody = new THREE.Mesh(idolBodyGeo, veilMat);
    idolBody.position.set(0, 2.35, 0);
    const idolHead = new THREE.Mesh(idolHeadGeo, brassMat);
    idolHead.position.set(0, 3.34, 0);
    const leftHorn = new THREE.Mesh(idolHornGeo, brassMat);
    leftHorn.position.set(-0.24, 3.62, 0);
    leftHorn.rotation.z = 0.42;
    const rightHorn = new THREE.Mesh(idolHornGeo, brassMat);
    rightHorn.position.set(0.24, 3.62, 0);
    rightHorn.rotation.z = -0.42;
    const halo = new THREE.Mesh(haloGeo, brassMat);
    halo.position.set(0, 3.25, -0.05);

    cg.add(outerRing, innerRing, slab, plinth, idolBody, idolHead, leftHorn, rightHorn, halo);
    addInteractableHalo(cg, 0, 3.25, 0.05, 0xe879f9, 3.2, 0.78, 3.0, 0.14);

    // 8 black-wax ritual candles around the circle with flickering violet flames
    for (let ci = 0; ci < 8; ci++) {
      const ang = (ci / 8) * Math.PI * 2;
      const cx = Math.cos(ang) * 2.85;
      const cz = Math.sin(ang) * 2.85;
      const candle = new THREE.Mesh(candleGeo, waxMat);
      candle.position.set(cx, 0.28, cz);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(cx, 0.68, cz);
      brazierFlames.push(flame);
      cg.add(candle, flame);
    }

    // 2 flanking cult banners behind the idol
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(bannerPoleGeo, brassMat);
      pole.position.set(side * 2.0, 1.6, -2.0);
      const cloth = new THREE.Mesh(bannerClothGeo, veilMat);
      cloth.position.set(side * 2.0, 2.25, -1.96);
      cg.add(pole, cloth);
    }

    // Eerie occult crimson-violet point light illuminating the sanctum
    const cultLight = new THREE.PointLight(0xd946ef, 2.6, 13.5, 1.55);
    cultLight.position.set(0, 2.8, 0.4);
    cg.add(cultLight);

    group.add(cg);
  }

  const update = (timeSec: number) => {
    for (let i = 0; i < swayTargets.length; i++) {
      const s = swayTargets[i];
      const angle = Math.sin(timeSec * s.speed + s.phase) * s.amp;
      if (s.axis === 'x') s.obj.rotation.x = angle;
      else s.obj.rotation.z = angle;
    }
    for (let i = 0; i < pulseTargets.length; i++) {
      const p = pulseTargets[i];
      const k = 1 + Math.sin(timeSec * p.speed + p.phase) * p.amp;
      p.obj.scale.setScalar(p.baseScale * k);
    }
  };

  return {
    group,
    brazierFlames,
    doorPivots,
    vaultChestRefs,
    update,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
