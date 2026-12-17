import * as THREE from 'three';
import { gridToWorldCenter } from './dungeon';
import { createRoughSurfaceMaterial } from './roughTextures';
import {
  getTempleArchitectureStyle,
  type ActiveGodId,
  type TempleArchitectureStyle,
} from './templeWorlds';
import type { RoomTextureSet } from './textures';
import type { TownBuilding, TownGate, TownLayout, TownShopKind } from './types';

export interface BuiltTown {
  group: THREE.Group;
  update?: (timeSec: number) => void;
  dispose: () => void;
}

function addBoxMesh(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  disposables?: THREE.BufferGeometry[],
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (disposables) disposables.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

function createShopSignTexture(
  signText: string,
  shopKind: TownShopKind | 'castle' | null,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Weathered PS1 dark charcoal-oak hanging signboard with horizontal plank seams
  ctx.fillStyle = '#1d2026';
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 22) {
    ctx.fillStyle = y % 44 === 0 ? '#23272f' : '#1a1e24';
    ctx.fillRect(0, y, 256, 20);
    ctx.fillStyle = '#0e1014';
    ctx.fillRect(0, y + 20, 256, 2);
  }
  // Subtle wood grain & PS1 pixel dither grit
  for (let i = 0; i < 420; i++) {
    const gx = (i * 73 + 17) % 248;
    const gy = (i * 41 + 9) % 120;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(180,192,208,0.06)' : 'rgba(6,8,10,0.18)';
    ctx.fillRect(gx, gy, (i % 5) + 2, 2);
  }

  // Forged iron strap border + corner rivets
  ctx.strokeStyle = '#4e5663';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.strokeStyle = '#0f1217';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 236, 108);
  ctx.fillStyle = '#7e8896';
  for (const [rx, ry] of [
    [14, 14],
    [236, 14],
    [14, 108],
    [236, 108],
  ]) {
    ctx.fillRect(rx, ry, 6, 6);
  }

  // Minimal carved trade emblem centered above text
  ctx.fillStyle = '#9aa6b5';
  const cx = 128;
  const cy = 38;
  if (shopKind === 'armoury') {
    // Crossed blade silhouette
    ctx.fillRect(cx - 2, cy - 18, 4, 30);
    ctx.fillRect(cx - 10, cy + 4, 20, 4);
    ctx.fillRect(cx - 4, cy + 12, 8, 5);
  } else if (shopKind === 'alchemist') {
    // Minimalist potion flask
    ctx.fillRect(cx - 4, cy - 16, 8, 8);
    ctx.fillRect(cx - 10, cy - 8, 20, 18);
    ctx.fillStyle = '#5a8f72';
    ctx.fillRect(cx - 8, cy - 1, 16, 9);
  } else if (shopKind === 'arcane') {
    // Eight-point arcane star
    ctx.fillRect(cx - 2, cy - 16, 4, 32);
    ctx.fillRect(cx - 16, cy - 2, 32, 4);
    ctx.fillRect(cx - 8, cy - 8, 16, 16);
  } else if (shopKind === 'tavern') {
    // Tankard mug
    ctx.fillRect(cx - 10, cy - 12, 18, 24);
    ctx.fillRect(cx + 8, cy - 8, 6, 14);
    ctx.fillStyle = '#1d2026';
    ctx.fillRect(cx + 8, cy - 5, 3, 8);
  } else if (shopKind === 'temple') {
    // Universal temple portico & sacred sunburst (not a church cross)
    ctx.fillStyle = '#c8b47e';
    ctx.fillRect(cx - 16, cy - 4, 32, 4);
    ctx.fillRect(cx - 12, cy - 8, 24, 4);
    ctx.fillRect(cx - 6, cy - 12, 12, 4);
    ctx.fillStyle = '#9aa6b5';
    ctx.fillRect(cx - 13, cy, 4, 14);
    ctx.fillRect(cx - 2, cy, 4, 14);
    ctx.fillRect(cx + 9, cy, 4, 14);
    ctx.fillRect(cx - 16, cy + 14, 32, 3);
  } else if (shopKind === 'guild') {
    // Kite shield
    ctx.fillRect(cx - 12, cy - 14, 24, 16);
    ctx.fillRect(cx - 8, cy + 2, 16, 8);
    ctx.fillRect(cx - 4, cy + 10, 8, 6);
  } else if (shopKind === 'castle') {
    // Iron crown
    ctx.fillRect(cx - 14, cy + 2, 28, 10);
    ctx.fillRect(cx - 14, cy - 10, 5, 12);
    ctx.fillRect(cx - 3, cy - 14, 6, 16);
    ctx.fillRect(cx + 9, cy - 10, 5, 12);
  } else {
    // Scales / trade diamond
    ctx.fillRect(cx - 14, cy - 6, 28, 3);
    ctx.fillRect(cx - 2, cy - 14, 4, 26);
    ctx.fillRect(cx - 14, cy - 3, 6, 8);
    ctx.fillRect(cx + 8, cy - 3, 6, 8);
  }

  // Crisp PS1 pixel-line uppercase shop label (short, stark, readable)
  const label = signText.toUpperCase().slice(0, 14);
  const fontSize = label.length > 10 ? 22 : 26;
  ctx.font = `bold ${fontSize}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#090b0e';
  ctx.fillText(label, 130, 88);
  ctx.fillStyle = '#d4dce6';
  ctx.fillText(label, 128, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function getShopGlowColor(kind: TownShopKind | null): number {
  switch (kind) {
    case 'armoury':
      return 0xe68a3e;
    case 'alchemist':
      return 0x3ec97a;
    case 'arcane':
      return 0x4ea8de;
    case 'tavern':
      return 0xf2c14e;
    case 'temple':
      return 0x6ec6ff;
    case 'guild':
      return 0xd9483b;
    case 'general':
      return 0xead16a;
    case 'pawn':
      return 0xd97706;
    default:
      return 0xf2d974;
  }
}

/**
 * Builds a proper sculpted PS1/PS2 gothic wrought-iron brazier crowning a stone or timber pillar:
 * stepped stone collar, flared octagonal iron dish, 4 forged iron cage prongs, glowing coal bed,
 * and layered pointed tapered flame tongues — ZERO unfinished flat orange blocks!
 */
function addSculptedBrazierTop(
  parent: THREE.Group,
  x: number,
  baseY: number,
  z: number,
  scale: number,
  stoneMat: THREE.Material,
  ironMat: THREE.Material,
  flameMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  const s = scale;
  // 1. Flared octagonal stone capital molding
  const capGeo = new THREE.CylinderGeometry(0.46 * s, 0.34 * s, 0.18 * s, 8);
  geos.push(capGeo);
  const cap = new THREE.Mesh(capGeo, stoneMat);
  cap.position.set(x, baseY + 0.09 * s, z);
  cap.frustumCulled = false;
  parent.add(cap);

  // 2. Forged iron brazier goblet stem & flared octagonal fire-bowl
  const stemGeo = new THREE.CylinderGeometry(0.16 * s, 0.24 * s, 0.16 * s, 8);
  geos.push(stemGeo);
  const stem = new THREE.Mesh(stemGeo, ironMat);
  stem.position.set(x, baseY + 0.24 * s, z);
  stem.frustumCulled = false;
  parent.add(stem);

  const bowlGeo = new THREE.CylinderGeometry(0.5 * s, 0.24 * s, 0.3 * s, 8);
  geos.push(bowlGeo);
  const bowl = new THREE.Mesh(bowlGeo, ironMat);
  bowl.position.set(x, baseY + 0.44 * s, z);
  bowl.frustumCulled = false;
  parent.add(bowl);

  // 3. Rim collar + 4 wrought-iron brazier cage prongs
  const rimGeo = new THREE.CylinderGeometry(0.54 * s, 0.52 * s, 0.07 * s, 8);
  geos.push(rimGeo);
  const rim = new THREE.Mesh(rimGeo, ironMat);
  rim.position.set(x, baseY + 0.59 * s, z);
  rim.frustumCulled = false;
  parent.add(rim);

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const px = x + Math.cos(a) * 0.43 * s;
    const pz = z + Math.sin(a) * 0.43 * s;
    const prong = addBoxMesh(parent, 0.065 * s, 0.34 * s, 0.065 * s, px, baseY + 0.72 * s, pz, ironMat, geos);
    prong.rotation.y = -a;
    prong.rotation.z = -0.18;
  }

  // 4. Layered tapered pointed flames rising from the iron bowl (no flat box!)
  const coalGeo = new THREE.CylinderGeometry(0.36 * s, 0.28 * s, 0.1 * s, 7);
  geos.push(coalGeo);
  const coal = new THREE.Mesh(coalGeo, flameMat);
  coal.position.set(x, baseY + 0.61 * s, z);
  coal.frustumCulled = false;
  parent.add(coal);

  const mainFlameGeo = new THREE.ConeGeometry(0.28 * s, 0.66 * s, 6);
  geos.push(mainFlameGeo);
  const mainFlame = new THREE.Mesh(mainFlameGeo, flameMat);
  mainFlame.position.set(x, baseY + 0.94 * s, z);
  mainFlame.frustumCulled = false;
  parent.add(mainFlame);

  // Two smaller licking side flame tongues for an authentic organic fire silhouette
  for (const [ox, oz, hMul, tilt] of [
    [-0.14 * s, 0.09 * s, 0.42 * s, 0.22],
    [0.13 * s, -0.1 * s, 0.36 * s, -0.2],
  ] as const) {
    const tongueGeo = new THREE.ConeGeometry(0.13 * s, hMul, 5);
    geos.push(tongueGeo);
    const tongue = new THREE.Mesh(tongueGeo, flameMat);
    tongue.position.set(x + ox, baseY + 0.78 * s, z + oz);
    tongue.rotation.z = tilt;
    tongue.frustumCulled = false;
    parent.add(tongue);
  }
}

/**
 * Builds an authentic Heroes of Might & Magic / Daggerfall Medieval Castle Gatehouse
 * (twin crenellated stone bastion towers, keystone masonry arch, raised iron portcullis,
 * crimson-and-gold heraldic banners, and battlement braziers — ZERO Japanese torii beams!).
 * For open rural towns, builds a rustic Stone Milepost & Timber Road Arch instead.
 */
function buildMedievalGatehouse(
  parent: THREE.Group,
  gate: TownGate,
  halfExtent: number,
  isOpenTown: boolean,
  wallMat: THREE.Material,
  trimMat: THREE.Material,
  ironMat: THREE.Material,
  bannerMat: THREE.Material,
  goldMat: THREE.Material,
  flameMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  const g = new THREE.Group();
  let gx = gate.x;
  let gz = gate.z;
  let rotY = 0;

  if (gate.dir === 'N') {
    gz = -halfExtent + 0.9;
    rotY = 0;
  } else if (gate.dir === 'S') {
    gz = halfExtent - 0.9;
    rotY = Math.PI;
  } else if (gate.dir === 'W') {
    gx = -halfExtent + 0.9;
    rotY = Math.PI * 0.5;
  } else {
    gx = halfExtent - 0.9;
    rotY = -Math.PI * 0.5;
  }

  g.position.set(gx, 0, gz);
  g.rotation.y = rotY;

  if (isOpenTown) {
    // Open rural frontier town: Twin carved stone milepost pillars + timber wayfarer arch + heraldic pennant!
    for (const side of [-1, 1]) {
      const px = side * 4.2;
      addBoxMesh(g, 1.5, 4.4, 1.5, px, 2.2, 0, wallMat, geos);
      addBoxMesh(g, 1.85, 0.45, 1.85, px, 4.5, 0, trimMat, geos);
      addBoxMesh(g, 0.75, 0.75, 0.75, px, 5.1, 0, flameMat, geos);
      // Hanging heraldic shield banner
      addBoxMesh(g, 0.95, 1.8, 0.14, px, 2.7, 0.82, bannerMat, geos);
      addBoxMesh(g, 0.45, 0.45, 0.18, px, 2.8, 0.86, goldMat, geos);
    }
    // Weathered timber highway sign lintel overhead
    addBoxMesh(g, 9.6, 0.65, 0.7, 0, 4.2, 0, trimMat, geos);
    addBoxMesh(g, 1.6, 1.1, 0.22, 0, 4.2, 0.42, goldMat, geos);
  } else {
    // Walled HoMM III Medieval Stone Castle Gatehouse!
    // 1. Twin square crenellated stone bastion towers
    for (const side of [-1, 1]) {
      const tx = side * 5.2;
      addBoxMesh(g, 3.4, 8.6, 3.6, tx, 4.3, 0, wallMat, geos);
      addBoxMesh(g, 3.85, 0.55, 4.05, tx, 8.75, 0, trimMat, geos);

      // Stone merlons (crenellations) around tower parapet
      for (const mx of [-1.35, 0, 1.35]) {
        for (const mz of [-1.45, 1.45]) {
          addBoxMesh(g, 0.82, 1.05, 0.7, tx + mx, 9.5, mz, wallMat, geos);
        }
      }
      // Steep slate turret cap behind merlons
      const capGeo = new THREE.ConeGeometry(2.1, 2.6, 4);
      capGeo.rotateY(Math.PI / 4);
      geos.push(capGeo);
      const cap = new THREE.Mesh(capGeo, trimMat);
      cap.position.set(tx, 10.6, 0);
      cap.frustumCulled = false;
      g.add(cap);
      addBoxMesh(g, 0.35, 0.9, 0.35, tx, 12.1, 0, goldMat, geos);

      // Dark narrow arrow-slit windows
      addBoxMesh(g, 0.38, 1.7, 0.18, tx, 5.8, 1.84, ironMat, geos);
      addBoxMesh(g, 0.38, 1.7, 0.18, tx, 5.8, -1.84, ironMat, geos);

      // Crimson-and-gold HoMM heraldic banners draped on inner & outer faces
      addBoxMesh(g, 1.3, 3.2, 0.12, tx, 3.2, 1.86, bannerMat, geos);
      addBoxMesh(g, 0.55, 0.55, 0.16, tx, 3.6, 1.9, goldMat, geos);
      addBoxMesh(g, 1.3, 3.2, 0.12, tx, 3.2, -1.86, bannerMat, geos);

      // Sculpted iron wall brazier crowning a carved stone corbel beside roadway
      addBoxMesh(g, 0.56, 0.42, 0.56, side * 3.3, 3.02, 1.6, wallMat, geos);
      addSculptedBrazierTop(g, side * 3.3, 3.22, 1.6, 0.95, trimMat, ironMat, flameMat, geos);
    }

    // 2. Heavy stone gatehouse bridge & crenellated battlements spanning above the roadway
    addBoxMesh(g, 7.6, 2.5, 3.0, 0, 6.95, 0, wallMat, geos);
    addBoxMesh(g, 7.9, 0.4, 3.3, 0, 8.35, 0, trimMat, geos);
    for (let mx = -2.8; mx <= 2.81; mx += 1.4) {
      addBoxMesh(g, 0.78, 0.95, 0.65, mx, 8.95, 1.25, wallMat, geos);
      addBoxMesh(g, 0.78, 0.95, 0.65, mx, 8.95, -1.25, wallMat, geos);
    }

    // 3. Stepped medieval keystone arch corbels
    addBoxMesh(g, 1.3, 1.1, 3.1, -3.0, 5.2, 0, trimMat, geos);
    addBoxMesh(g, 1.3, 1.1, 3.1, 3.0, 5.2, 0, trimMat, geos);
    addBoxMesh(g, 1.6, 1.4, 0.45, 0, 6.7, 1.56, goldMat, geos);

    // 4. Raised Iron Portcullis Grate hanging at top of archway (clearly open to walk under!)
    addBoxMesh(g, 6.6, 0.25, 0.25, 0, 5.45, 0, ironMat, geos);
    addBoxMesh(g, 6.6, 0.22, 0.22, 0, 4.75, 0, ironMat, geos);
    for (let bx = -2.8; bx <= 2.81; bx += 0.7) {
      addBoxMesh(g, 0.16, 1.65, 0.18, bx, 5.1, 0, ironMat, geos);
    }
  }

  parent.add(g);
}

/**
 * Builds a rich, atmospheric 3D Heroes of Might & Magic / Daggerfall Town/City with:
 * - Multi-directional Medieval Stone Castle Gatehouses (N/S/E/W) — NO Japanese torii gates!
 * - Open rural frontier towns (no enclosing fortress walls) vs fortified walled cities
 * - Regional palettes, canals & bridges, 6 plaza monuments, medieval roofs & riveted shop signboards
 */
export function buildTownMesh(town: TownLayout, textures: RoomTextureSet): BuiltTown {
  const group = new THREE.Group();
  const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];
  const geos: THREE.BufferGeometry[] = [];

  const registerMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const registerGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  const biome = town.settlement.biome;
  const tint = town.paletteTint;
  const extent = town.gridSize * town.tileSize;
  const half = extent * 0.5;

  // 1. Extended seamless outer wilderness horizon ground plane (rough DOS textured!)
  const meadowColor =
    biome === 'forest'
      ? 0x5c805d
      : biome === 'meat'
        ? 0x8a4840
        : biome === 'mire' || biome === 'swamp'
          ? 0x4b7060
          : biome === 'volcano'
            ? 0x5c3c34
            : biome === 'ice'
              ? 0x9ab8c8
                : biome === 'red_night'
                  ? 0x7c3834
                  : biome === 'salt_flats'
                    ? 0xb8cdd6
                    : biome === 'fungal_grotto'
                      ? 0x5c4c70
                      : biome === 'obsidian_citadel'
                        ? 0x3b3546
                        : biome === 'sunken_ruins'
                          ? 0x456e70
                          : biome === 'amber_dunes'
                            ? 0xb88f56
                            : biome === 'basalt_columns'
                              ? 0x47505c
                              : biome === 'petrified_grove'
                                ? 0x7d776b
                                : biome === 'crimson_sanctuary'
                                  ? 0x7d3430
                                  : biome === 'crystal_caverns'
                                    ? 0x5c668c
                                    : biome === 'caves' || biome === 'castle' || biome === 'crypt'
                                      ? 0x626b5c
                                      : biome === 'bone'
                                        ? 0x707a68
                                        : biome === 'rust'
                                          ? 0x7a6448
                                          : 0x608262;

  const grassSource =
    biome === 'forest'
      ? textures.forestFloorColor
      : biome === 'meat'
        ? textures.meatFloorColor
        : biome === 'swamp'
          ? textures.swampFloorColor
          : biome === 'ice'
            ? textures.iceFloorColor
            : biome === 'volcano'
              ? textures.volcanoFloorColor
              : biome === 'red_night'
                ? textures.redNightFloorColor
                : biome === 'salt_flats'
                  ? textures.saltFlatsFloorColor
                  : biome === 'fungal_grotto'
                    ? textures.fungalFloorColor
                    : biome === 'obsidian_citadel'
                      ? textures.obsidianFloorColor
                      : biome === 'sunken_ruins'
                        ? textures.sunkenRuinsFloorColor
                        : biome === 'amber_dunes'
                          ? textures.amberDunesFloorColor
                          : biome === 'basalt_columns'
                            ? textures.basaltColumnsFloorColor
                            : biome === 'petrified_grove'
                              ? textures.petrifiedGroveFloorColor
                              : biome === 'crimson_sanctuary'
                                ? textures.crimsonSanctuaryFloorColor
                                : biome === 'crystal_caverns'
                                  ? textures.crystalCavernsFloorColor
                                  : biome === 'caves'
                                    ? textures.cavesFloorColor
                                    : textures.marbleColor;

  const horizonTex = grassSource.clone();
  horizonTex.wrapS = THREE.RepeatWrapping;
  horizonTex.wrapT = THREE.RepeatWrapping;
  horizonTex.repeat.set(36, 36);
  horizonTex.needsUpdate = true;
  disposables.push(horizonTex);

  const horizonGeo = registerGeo(new THREE.PlaneGeometry(440, 440));
  horizonGeo.rotateX(-Math.PI / 2);
  const horizonMat = registerMat(
    new THREE.MeshLambertMaterial({
      map: horizonTex,
      color: meadowColor,
      side: THREE.DoubleSide,
    }),
  );
  const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
  horizonMesh.position.y = -0.06;
  horizonMesh.frustumCulled = false;
  group.add(horizonMesh);

  // 2. Town Ground Courtyard Base + Cobblestone Street Grid
  const grassTex = grassSource.clone();
  grassTex.wrapS = THREE.RepeatWrapping;
  grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(town.gridSize * 0.45, town.gridSize * 0.45);
  grassTex.needsUpdate = true;
  disposables.push(grassTex);

  const townGroundGeo = registerGeo(new THREE.PlaneGeometry(extent, extent));
  townGroundGeo.rotateX(-Math.PI / 2);
  const townGroundMat = registerMat(
    new THREE.MeshLambertMaterial({
      map: grassTex,
      color: biome === 'meat' ? 0xd9a89e : tint.ground,
      side: THREE.DoubleSide,
    }),
  );
  const townGround = new THREE.Mesh(townGroundGeo, townGroundMat);
  townGround.position.y = 0.0;
  townGround.frustumCulled = false;
  group.add(townGround);

  // Instanced cobblestone street & plaza pavers
  const cobbleTiles = town.tiles.filter((t) => !t.solid && t.floorStyle === 'flagstone');
  if (cobbleTiles.length > 0) {
    const paverGeo = registerGeo(new THREE.BoxGeometry(town.tileSize, 0.1, town.tileSize));
    const paverMat = registerMat(
      new THREE.MeshLambertMaterial({
        map: textures.flagstoneColor,
        color: tint.paver,
      }),
    );
    const inst = new THREE.InstancedMesh(paverGeo, paverMat, cobbleTiles.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < cobbleTiles.length; i++) {
      const t = cobbleTiles[i];
      dummy.position.set(
        gridToWorldCenter(t.gx, town.gridSize, town.tileSize),
        0.02,
        gridToWorldCenter(t.gz, town.gridSize, town.tileSize),
      );
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    group.add(inst);
  }

  // 2b. Canal Water Channels & Arched Wooden Footbridges (rough DOS textured!)
  if (town.waterTiles.length > 0) {
    const waterGeo = registerGeo(new THREE.BoxGeometry(town.tileSize + 0.05, 0.14, town.tileSize + 0.05));
    const waterMat = registerMat(
      new THREE.MeshBasicMaterial({
        map: textures.roughWater,
        color: 0x9cd2e8,
        transparent: true,
        opacity: 0.92,
      }),
    );
    const curbGeo = registerGeo(new THREE.BoxGeometry(town.tileSize + 0.06, 0.24, 0.32));
    const curbMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.townStoneWall, color: tint.wall }),
    );
    const waterInst = new THREE.InstancedMesh(waterGeo, waterMat, town.waterTiles.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < town.waterTiles.length; i++) {
      const wt = town.waterTiles[i];
      const wx = gridToWorldCenter(wt.gx, town.gridSize, town.tileSize);
      const wz = gridToWorldCenter(wt.gz, town.gridSize, town.tileSize);
      dummy.position.set(wx, 0.04, wz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      waterInst.setMatrixAt(i, dummy.matrix);
    }
    waterInst.instanceMatrix.needsUpdate = true;
    waterInst.frustumCulled = false;
    group.add(waterInst);
    const waterSet = new Set(town.waterTiles.map((w) => `${w.gx},${w.gz}`));
    const bridgeSet = new Set(town.bridges.map((br) => `${br.gx},${br.gz}`));
    const curbPlacements: { x: number; z: number; rotY: number }[] = [];
    const halfTile = town.tileSize * 0.5;
    for (const wt of town.waterTiles) {
      const wx = gridToWorldCenter(wt.gx, town.gridSize, town.tileSize);
      const wz = gridToWorldCenter(wt.gz, town.gridSize, town.tileSize);
      const isWetOrBridge = (gx: number, gz: number) =>
        waterSet.has(`${gx},${gz}`) || bridgeSet.has(`${gx},${gz}`);
      if (!isWetOrBridge(wt.gx, wt.gz - 1)) curbPlacements.push({ x: wx, z: wz - halfTile, rotY: 0 });
      if (!isWetOrBridge(wt.gx, wt.gz + 1)) curbPlacements.push({ x: wx, z: wz + halfTile, rotY: 0 });
      if (!isWetOrBridge(wt.gx - 1, wt.gz)) curbPlacements.push({ x: wx - halfTile, z: wz, rotY: Math.PI * 0.5 });
      if (!isWetOrBridge(wt.gx + 1, wt.gz)) curbPlacements.push({ x: wx + halfTile, z: wz, rotY: Math.PI * 0.5 });
    }
    if (curbPlacements.length > 0) {
      const curbInst = new THREE.InstancedMesh(curbGeo, curbMat, curbPlacements.length);
      for (let i = 0; i < curbPlacements.length; i++) {
        const cp = curbPlacements[i];
        dummy.position.set(cp.x, 0.14, cp.z);
        dummy.rotation.set(0, cp.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        curbInst.setMatrixAt(i, dummy.matrix);
      }
      dummy.rotation.set(0, 0, 0);
      curbInst.instanceMatrix.needsUpdate = true;
      curbInst.frustumCulled = false;
      group.add(curbInst);
    }
  }

  if (town.bridges.length > 0) {
    const deckGeo = registerGeo(new THREE.BoxGeometry(town.tileSize + 0.05, 0.24, town.tileSize + 0.05));
    const deckMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.roughPlank, color: 0xb88b62 }),
    );
    const railMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.townTimberTrim, color: 0x8d694a }),
    );
    const deckInst = new THREE.InstancedMesh(deckGeo, deckMat, town.bridges.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < town.bridges.length; i++) {
      const br = town.bridges[i];
      const bx = gridToWorldCenter(br.gx, town.gridSize, town.tileSize);
      const bz = gridToWorldCenter(br.gz, town.gridSize, town.tileSize);
      dummy.position.set(bx, 0.14, bz);
      dummy.updateMatrix();
      deckInst.setMatrixAt(i, dummy.matrix);
    }
    deckInst.instanceMatrix.needsUpdate = true;
    deckInst.frustumCulled = false;
    group.add(deckInst);

    // No side walls on bridges — keep every bridge and harbor pier completely open on all walkable edges!
    void railMat;
  }

  // 2c. Seaside Port Town: Open ocean expanse to the East + moored wooden sailboats beside piers!
  if (town.archetype === 'seasidePort') {
    const seaTex = textures.roughWater.clone();
    seaTex.wrapS = THREE.RepeatWrapping;
    seaTex.wrapT = THREE.RepeatWrapping;
    seaTex.repeat.set(22, 26);
    seaTex.needsUpdate = true;
    disposables.push(seaTex);
    const seaGeo = registerGeo(new THREE.PlaneGeometry(210, 320));
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = registerMat(
      new THREE.MeshBasicMaterial({
        map: seaTex,
        color: 0x3b84b0,
      }),
    );
    const seaMesh = new THREE.Mesh(seaGeo, seaMat);
    seaMesh.position.set(half + 96, 0.08, 0);
    seaMesh.frustumCulled = false;
    group.add(seaMesh);

    const hullMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.roughPlank, color: 0x6b4428 }),
    );
    const deckWoodMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.roughPlank, color: 0xa67c52 }),
    );
    const mastMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.townTimberTrim, color: 0x543822 }),
    );

    for (const boat of town.portBoats ?? []) {
      const bg = new THREE.Group();
      bg.position.set(boat.x, 0.1, boat.z);
      bg.rotation.y = boat.yaw;
      bg.scale.setScalar(boat.scale);
      // Wooden hull, bowsprit & deck
      addBoxMesh(bg, 2.2, 0.9, 5.2, 0, 0.35, 0, hullMat, geos);
      addBoxMesh(bg, 1.5, 0.8, 1.4, 0, 0.4, 3.0, hullMat, geos);
      addBoxMesh(bg, 1.9, 0.14, 4.6, 0, 0.84, 0, deckWoodMat, geos);
      // Tall wooden mast, yardarm & billowing colored sail
      addBoxMesh(bg, 0.22, 6.2, 0.22, 0, 3.8, 0.2, mastMat, geos);
      addBoxMesh(bg, 3.2, 0.16, 0.16, 0, 5.3, 0.45, mastMat, geos);
      const sailMat = registerMat(
        new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: boat.sailColor }),
      );
      addBoxMesh(bg, 2.9, 3.4, 0.14, 0, 3.6, 0.52, sailMat, geos);
      group.add(bg);
    }
  }

  // 3. Perimeter Stone Walls (for walled towns) OR Low Open Country Fieldstone Fences
  const biomeWallTex =
    biome === 'forest'
      ? textures.forestWallColor
      : biome === 'meat'
        ? textures.meatWallColor
        : biome === 'mire'
          ? textures.mireWallColor
          : biome === 'bone'
            ? textures.boneWallColor
            : biome === 'rust'
              ? textures.rustWallColor
              : biome === 'caves'
                ? textures.cavesWallColor
                : biome === 'volcano'
                  ? textures.volcanoWallColor
                  : biome === 'ice'
                    ? textures.iceWallColor
                    : biome === 'swamp'
                      ? textures.swampWallColor
                      : biome === 'red_night'
                        ? textures.redNightWallColor
                        : biome === 'salt_flats'
                          ? textures.saltFlatsWallColor
                          : biome === 'fungal_grotto'
                            ? textures.fungalWallColor
                            : biome === 'obsidian_citadel'
                              ? textures.obsidianWallColor
                              : biome === 'sunken_ruins'
                                ? textures.sunkenRuinsWallColor
                                : biome === 'amber_dunes'
                                  ? textures.amberDunesWallColor
                                  : biome === 'basalt_columns'
                                    ? textures.basaltColumnsWallColor
                                    : biome === 'petrified_grove'
                                      ? textures.petrifiedGroveWallColor
                                      : biome === 'crimson_sanctuary'
                                        ? textures.crimsonSanctuaryWallColor
                                        : biome === 'crystal_caverns'
                                          ? textures.crystalCavernsWallColor
                                          : textures.townStoneWall;
  const wallMat = registerMat(
    new THREE.MeshLambertMaterial({
      map: biomeWallTex,
      color: tint.wall,
    }),
  );
  const wallCapMat = registerMat(
    new THREE.MeshLambertMaterial({
      map: textures.townRoofShingle,
      color: new THREE.Color(tint.trim).lerp(new THREE.Color(0x9a8c7c), 0.3),
    }),
  );
  const ironMat = registerMat(
    new THREE.MeshLambertMaterial({ map: textures.roughIron, color: 0x808890 }),
  );
  const bannerMat = registerMat(
    new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: 0xa62c26 }),
  );
  const gateGoldMat = registerMat(
    new THREE.MeshBasicMaterial({ map: textures.vaultGoldTrim, color: 0xf2d16b }),
  );
  const flameGlowMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xffb347 }));

  const gateN = town.gates.find((g) => g.dir === 'N');
  const gateS = town.gates.find((g) => g.dir === 'S');
  const gateW = town.gates.find((g) => g.dir === 'W');
  const gateE = town.gates.find((g) => g.dir === 'E');

  const buildSegmentedWallX = (zPos: number, gapCenter: number | null, height: number, thick: number) => {
    if (gapCenter === null) {
      addBoxMesh(group, extent, height, thick, 0, height * 0.5, zPos, wallMat, geos);
      return;
    }
    const gapHalf = 6.2;
    const leftEnd = Math.max(-half + 2, gapCenter - gapHalf);
    const rightStart = Math.min(half - 2, gapCenter + gapHalf);
    const leftLen = Math.max(0, leftEnd - -half);
    const rightLen = Math.max(0, half - rightStart);
    if (leftLen > 1) addBoxMesh(group, leftLen, height, thick, -half + leftLen * 0.5, height * 0.5, zPos, wallMat, geos);
    if (rightLen > 1) addBoxMesh(group, rightLen, height, thick, rightStart + rightLen * 0.5, height * 0.5, zPos, wallMat, geos);
  };

  const buildSegmentedWallZ = (xPos: number, gapCenter: number | null, height: number, thick: number) => {
    if (gapCenter === null) {
      addBoxMesh(group, thick, height, extent, xPos, height * 0.5, 0, wallMat, geos);
      return;
    }
    const gapHalf = 6.2;
    const topEnd = Math.max(-half + 2, gapCenter - gapHalf);
    const botStart = Math.min(half - 2, gapCenter + gapHalf);
    const topLen = Math.max(0, topEnd - -half);
    const botLen = Math.max(0, half - botStart);
    if (topLen > 1) addBoxMesh(group, thick, height, topLen, xPos, height * 0.5, -half + topLen * 0.5, wallMat, geos);
    if (botLen > 1) addBoxMesh(group, thick, height, botLen, xPos, height * 0.5, botStart + botLen * 0.5, wallMat, geos);
  };

  const isSeasidePort = town.archetype === 'seasidePort';
  if (town.isOpenTown) {
    // Open rural town: low knee-high rustic stone field fences (1.05m) so you see mountains & rolling hills freely!
    buildSegmentedWallX(-half + 0.8, gateN ? gateN.x : 0, 1.05, 0.7);
    buildSegmentedWallX(half - 0.8, gateS ? gateS.x : 0, 1.05, 0.7);
    buildSegmentedWallZ(-half + 0.8, gateW ? gateW.z : 0, 1.05, 0.7);
    if (!isSeasidePort) {
      buildSegmentedWallZ(half - 0.8, gateE ? gateE.z : 0, 1.05, 0.7);
    }

    // Low corner stone cairns
    const cairnCorners: [number, number][] = isSeasidePort
      ? [
          [-half + 1.1, -half + 1.1],
          [-half + 1.1, half - 1.1],
        ]
      : [
          [-half + 1.1, -half + 1.1],
          [half - 1.1, -half + 1.1],
          [-half + 1.1, half - 1.1],
          [half - 1.1, half - 1.1],
        ];
    for (const [cx, cz] of cairnCorners) {
      addBoxMesh(group, 1.8, 2.2, 1.8, cx, 1.1, cz, wallMat, geos);
      addBoxMesh(group, 2.1, 0.35, 2.1, cx, 2.35, cz, wallCapMat, geos);
    }
  } else {
    // Fortified HoMM III stone castle curtain walls with corner watch-bastions!
    const wallH = 4.0;
    const wallThick = 1.8;
    buildSegmentedWallX(-half + 0.9, gateN ? gateN.x : null, wallH, wallThick);
    buildSegmentedWallX(half - 0.9, gateS ? gateS.x : null, wallH, wallThick);
    buildSegmentedWallZ(-half + 0.9, gateW ? gateW.z : null, wallH, wallThick);
    if (!isSeasidePort) {
      buildSegmentedWallZ(half - 0.9, gateE ? gateE.z : null, wallH, wallThick);
    }

    const towerCorners: [number, number][] = isSeasidePort
      ? [
          [-half + 1.6, -half + 1.6],
          [-half + 1.6, half - 1.6],
        ]
      : [
          [-half + 1.6, -half + 1.6],
          [half - 1.6, -half + 1.6],
          [-half + 1.6, half - 1.6],
          [half - 1.6, half - 1.6],
        ];
    for (const [cx, cz] of towerCorners) {
      addBoxMesh(group, 4.8, 7.6, 4.8, cx, 3.8, cz, wallMat, geos);
      addBoxMesh(group, 5.4, 0.65, 5.4, cx, 7.85, cz, wallCapMat, geos);
      const roofGeo = registerGeo(new THREE.ConeGeometry(3.5, 3.4, 4));
      roofGeo.rotateY(Math.PI / 4);
      const roof = new THREE.Mesh(roofGeo, wallCapMat);
      roof.position.set(cx, 9.85, cz);
      roof.frustumCulled = false;
      group.add(roof);
    }
  }

  // 4. Multi-Directional Medieval Gatehouses / Roadway Arches at EVERY Gate (N, S, E, W)!
  for (const gate of town.gates) {
    buildMedievalGatehouse(
      group,
      gate,
      half,
      town.isOpenTown,
      wallMat,
      wallCapMat,
      ironMat,
      bannerMat,
      gateGoldMat,
      flameGlowMat,
      geos,
    );
  }

  // 5. Varied Central Plaza Monument (6 Distinct HoMM Medieval Centerpieces — ALL rough DOS textured!)
  const shrineStoneMat = registerMat(
    new THREE.MeshLambertMaterial({ map: textures.townStoneWall, color: 0xdcd4c4 }),
  );
  const shrineWaterMat = registerMat(
    new THREE.MeshBasicMaterial({ map: textures.roughWater, color: 0x86c8e4 }),
  );
  const px = town.plazaCenter.x;
  const pz = town.plazaCenter.z;

  if (town.hasCastle) {
    // Flush, completely walkable stone forecourt medallion with wide-set flanking royal braziers
    // so the grand Castle Keep entrance & approach stay 100% open and unobstructed!
    addBoxMesh(group, 5.4, 0.04, 5.4, px, 0.02, pz + 1.5, shrineStoneMat, geos);
    addBoxMesh(group, 3.8, 0.05, 3.8, px, 0.025, pz + 1.5, wallCapMat, geos);
    for (const sx of [-1, 1]) {
      const bx = px + sx * 7.4;
      const bz = pz + 1.5;
      addBoxMesh(group, 0.96, 0.24, 0.96, bx, 0.12, bz, wallCapMat, geos);
      addBoxMesh(group, 0.68, 1.24, 0.68, bx, 0.86, bz, shrineStoneMat, geos);
      addSculptedBrazierTop(group, bx, 1.48, bz, 1.02, wallCapMat, ironMat, flameGlowMat, geos);
    }
  } else if (town.centerpiece === 'fountain') {
    // King's Field III tiered weathered blue-grey stone courtyard fountain (octagonal basin + twin water spouts!)
    const fStoneMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.mossyCobbleStone, color: 0x8f9aa4 }),
    );
    const fWaterMat = registerMat(
      new THREE.MeshBasicMaterial({ map: textures.roughWater, color: 0x5c8fa8, transparent: true, opacity: 0.9 }),
    );
    const fJetMat = registerMat(
      new THREE.MeshBasicMaterial({ color: 0x9ecce0, transparent: true, opacity: 0.72 }),
    );
    // Stepped octagonal base + basin walls
    const baseStepGeo = registerGeo(new THREE.CylinderGeometry(3.2, 3.45, 0.34, 8));
    const baseStep = new THREE.Mesh(baseStepGeo, fStoneMat);
    baseStep.position.set(px, 0.17, pz);
    baseStep.frustumCulled = false;
    group.add(baseStep);

    const basinWallGeo = registerGeo(new THREE.CylinderGeometry(2.65, 2.75, 0.78, 8));
    const basinWall = new THREE.Mesh(basinWallGeo, fStoneMat);
    basinWall.position.set(px, 0.72, pz);
    basinWall.frustumCulled = false;
    group.add(basinWall);

    const waterPoolGeo = registerGeo(new THREE.CylinderGeometry(2.3, 2.3, 0.12, 8));
    const waterPool = new THREE.Mesh(waterPoolGeo, fWaterMat);
    waterPool.position.set(px, 1.09, pz);
    waterPool.frustumCulled = false;
    group.add(waterPool);

    // Sculpted central column, mid catch-basin & upper finial
    const colGeo = registerGeo(new THREE.CylinderGeometry(0.55, 0.78, 2.8, 8));
    const col = new THREE.Mesh(colGeo, fStoneMat);
    col.position.set(px, 2.25, pz);
    col.frustumCulled = false;
    group.add(col);

    const midDishGeo = registerGeo(new THREE.CylinderGeometry(1.45, 0.72, 0.56, 8));
    const midDish = new THREE.Mesh(midDishGeo, fStoneMat);
    midDish.position.set(px, 2.68, pz);
    midDish.frustumCulled = false;
    group.add(midDish);

    const topCapGeo = registerGeo(new THREE.CylinderGeometry(0.76, 0.48, 0.45, 8));
    const topCap = new THREE.Mesh(topCapGeo, fStoneMat);
    topCap.position.set(px, 3.75, pz);
    topCap.frustumCulled = false;
    group.add(topCap);

    const finialGeo = registerGeo(new THREE.OctahedronGeometry(0.42, 0));
    const finial = new THREE.Mesh(finialGeo, fStoneMat);
    finial.position.set(px, 4.35, pz);
    finial.frustumCulled = false;
    group.add(finial);

    // Four carved spouts + falling water streams into lower basin
    for (let si = 0; si < 4; si++) {
      const ang = (si * Math.PI) / 2;
      const sx = Math.cos(ang);
      const sz = Math.sin(ang);
      addBoxMesh(group, 0.24, 0.22, 0.24, px + sx * 1.48, 2.74, pz + sz * 1.48, fStoneMat, geos);
      const jetGeo = registerGeo(new THREE.CylinderGeometry(0.06, 0.12, 1.68, 5));
      const jet = new THREE.Mesh(jetGeo, fJetMat);
      jet.position.set(px + sx * 1.62, 1.92, pz + sz * 1.62);
      jet.frustumCulled = false;
      group.add(jet);
    }
  } else if (town.centerpiece === 'obelisk') {
    addBoxMesh(group, 4.4, 0.65, 4.4, px, 0.32, pz, shrineStoneMat, geos);
    addBoxMesh(group, 3.0, 0.6, 3.0, px, 0.95, pz, wallCapMat, geos);
    const spireGeo = registerGeo(new THREE.ConeGeometry(1.15, 7.6, 4));
    spireGeo.rotateY(Math.PI / 4);
    const spire = new THREE.Mesh(spireGeo, shrineStoneMat);
    spire.position.set(px, 4.9, pz);
    spire.frustumCulled = false;
    group.add(spire);
    addBoxMesh(group, 0.95, 0.95, 0.95, px, 9.2, pz, gateGoldMat, geos);
  } else if (town.centerpiece === 'sakuraTree') {
    const trunkMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.treeBarkColor, color: 0xb59578 }),
    );
    const canopyMat = registerMat(
      new THREE.MeshLambertMaterial({
        map: textures.treeFoliageColor,
        color: new THREE.Color(tint.foliage).lerp(new THREE.Color(0xc4d4b0), 0.3),
      }),
    );
    addBoxMesh(group, 4.8, 0.55, 4.8, px, 0.28, pz, shrineStoneMat, geos);
    const tGeo = registerGeo(new THREE.CylinderGeometry(0.55, 0.85, 4.6, 7));
    const tMesh = new THREE.Mesh(tGeo, trunkMat);
    tMesh.position.set(px, 2.5, pz);
    tMesh.frustumCulled = false;
    group.add(tMesh);
    const cGeo = registerGeo(new THREE.DodecahedronGeometry(3.2, 0));
    const cMesh = new THREE.Mesh(cGeo, canopyMat);
    cMesh.position.set(px, 6.2, pz);
    cMesh.frustumCulled = false;
    group.add(cMesh);
  } else if (town.centerpiece === 'bellTower') {
    addBoxMesh(group, 4.8, 0.6, 4.8, px, 0.3, pz, shrineStoneMat, geos);
    for (const [ox, oz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      addBoxMesh(group, 0.48, 5.4, 0.48, px + ox, 3.2, pz + oz, shrineStoneMat, geos);
    }
    addBoxMesh(group, 4.6, 0.5, 4.6, px, 5.9, pz, wallCapMat, geos);
    const roofGeo = registerGeo(new THREE.ConeGeometry(3.6, 2.8, 4));
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, wallCapMat);
    roof.position.set(px, 7.5, pz);
    roof.frustumCulled = false;
    group.add(roof);
    const bellGeo = registerGeo(new THREE.CylinderGeometry(0.45, 0.85, 1.35, 8));
    const bell = new THREE.Mesh(bellGeo, gateGoldMat);
    bell.position.set(px, 4.1, pz);
    bell.frustumCulled = false;
    group.add(bell);
  } else if (town.centerpiece === 'marketPavilion') {
    const canopyMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: 0xb03c2e }),
    );
    addBoxMesh(group, 5.6, 0.38, 5.6, px, 0.19, pz, shrineStoneMat, geos);
    for (const [ox, oz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
      addBoxMesh(group, 0.32, 3.8, 0.32, px + ox, 2.1, pz + oz, wallCapMat, geos);
    }
    addBoxMesh(group, 6.2, 0.45, 6.2, px, 4.1, pz, canopyMat, geos);
    addBoxMesh(group, 3.8, 0.65, 3.8, px, 4.65, pz, gateGoldMat, geos);
  } else {
    // Sculpted Gothic Stone Brazier Court (stepped octagonal plinths + carved columns + iron flame bowls)
    addBoxMesh(group, 5.4, 0.35, 5.4, px, 0.175, pz, shrineStoneMat, geos);
    addBoxMesh(group, 3.6, 0.28, 3.6, px, 0.38, pz, shrineWaterMat, geos);
    for (const [ox, oz] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]]) {
      const cx = px + ox;
      const cz = pz + oz;
      addBoxMesh(group, 0.82, 0.36, 0.82, cx, 0.36, cz, wallCapMat, geos);
      const colGeo = registerGeo(new THREE.CylinderGeometry(0.24, 0.3, 2.55, 8));
      const col = new THREE.Mesh(colGeo, shrineStoneMat);
      col.position.set(cx, 1.8, cz);
      col.frustumCulled = false;
      group.add(col);
      addSculptedBrazierTop(group, cx, 3.08, cz, 1.05, wallCapMat, ironMat, flameGlowMat, geos);
    }
  }

  // 6. Composite Multi-Part Procedural Medieval Buildings with Rough 1995 DOS Textures!
  const plinthMat = registerMat(
    new THREE.MeshLambertMaterial({
      map: textures.townStoneWall,
      color: 0x8b867e,
    }),
  );
  const doorMat = registerMat(
    new THREE.MeshLambertMaterial({
      map: textures.townDoorWood,
      color: 0xffffff,
    }),
  );
  const windowGlowMat = registerMat(
    new THREE.MeshBasicMaterial({
      map: textures.townWindowPane,
      color: 0xffffff,
    }),
  );

  const wallMatCache = new Map<string, THREE.MeshLambertMaterial>();
  const getBuildingWallMat = (b: TownBuilding): THREE.MeshLambertMaterial => {
    const texKind =
      b.kind === 'castle'
        ? b.rulerSeatStyle === 'manor'
          ? 'plaster'
          : b.rulerSeatStyle === 'estate'
            ? 'marble'
            : 'stone'
        : b.kind === 'temple' || b.kind === 'guild' || b.kind === 'tower'
          ? 'stone'
          : b.kind === 'armoury' || b.kind === 'tavern'
            ? 'brick'
            : b.kind === 'arcane'
              ? 'marble'
              : 'plaster';
    const key = `${texKind}|${b.wallColor}`;
    const existing = wallMatCache.get(key);
    if (existing) return existing;
    const map =
      texKind === 'stone'
        ? textures.townStoneWall
        : texKind === 'brick'
          ? textures.townBrickWall
          : texKind === 'marble'
            ? textures.marbleColor
            : textures.townPlasterWall;
    // Weathered PS1 desaturated stone & timber wall mood (grittier, closer to King's Field III)
    const tintCol = new THREE.Color(b.wallColor).lerp(new THREE.Color(0x9a988f), 0.48);
    const m = registerMat(new THREE.MeshLambertMaterial({ map, color: tintCol }));
    wallMatCache.set(key, m);
    return m;
  };

  const roofMatCache = new Map<string, THREE.MeshLambertMaterial>();
  const getRoofMat = (hex: string): THREE.MeshLambertMaterial => {
    const existing = roofMatCache.get(hex);
    if (existing) return existing;
    const tintCol = new THREE.Color(hex).lerp(new THREE.Color(0x6c6e62), 0.42);
    const m = registerMat(
      new THREE.MeshLambertMaterial({
        map: textures.townRoofShingle,
        color: tintCol,
      }),
    );
    roofMatCache.set(hex, m);
    return m;
  };

  const trimMatCache = new Map<string, THREE.MeshLambertMaterial>();
  const getTrimMat = (hex: string): THREE.MeshLambertMaterial => {
    const existing = trimMatCache.get(hex);
    if (existing) return existing;
    const tintCol = new THREE.Color(hex).lerp(new THREE.Color(0x5b5246), 0.46);
    const m = registerMat(
      new THREE.MeshLambertMaterial({
        map: textures.townTimberTrim,
        color: tintCol,
      }),
    );
    trimMatCache.set(hex, m);
    return m;
  };

  const awningMatCache = new Map<string, THREE.MeshLambertMaterial>();
  const getAwningMat = (hex: string): THREE.MeshLambertMaterial => {
    const existing = awningMatCache.get(hex);
    if (existing) return existing;
    const tintCol = new THREE.Color(hex).lerp(new THREE.Color(0x4c525c), 0.45);
    const m = registerMat(
      new THREE.MeshLambertMaterial({
        map: textures.roughCloth,
        color: tintCol,
      }),
    );
    awningMatCache.set(hex, m);
    return m;
  };

  const signMatCache = new Map<string, THREE.MeshBasicMaterial>();
  const getSignMat = (b: TownBuilding): THREE.MeshBasicMaterial => {
    const key = `${b.signText}|${b.shopKind ?? b.kind}`;
    const existing = signMatCache.get(key);
    if (existing) return existing;
    const tex = createShopSignTexture(b.signText, b.kind === 'castle' ? 'castle' : b.shopKind);
    disposables.push(tex);
    const mat = registerMat(new THREE.MeshBasicMaterial({ map: tex }));
    signMatCache.set(key, mat);
    return mat;
  };
  const darkRecessMat = registerMat(
    new THREE.MeshLambertMaterial({ map: textures.townTimberTrim, color: 0x262422 }),
  );
  const templeDarkIronMat = registerMat(
    createRoughSurfaceMaterial('hammeredIron', {
      color: 0x2d3036,
      roughness: 0.86,
      metalness: 0.42,
      bumpScale: 0.05,
    }),
  );
  const templeEmberMat = registerMat(
    createRoughSurfaceMaterial('glowingEmber', {
      color: 0xff7830,
      roughness: 0.72,
      emissive: 0xd84c14,
      emissiveIntensity: 0.75,
      bumpScale: 0.04,
    }),
  );

  for (const b of town.buildings) {
    const bGroup = new THREE.Group();
    bGroup.position.set(b.x, 0, b.z);

    const bWallMat = getBuildingWallMat(b);
    const bRoofMat = getRoofMat(b.roofColor);
    const bTrimMat = getTrimMat(b.trimColor);
    const bAwningMat = getAwningMat(b.awningColor);

    // Seat every building flush on the street (ZERO protruding stone foundation plinth!)
    addBoxMesh(bGroup, b.w, b.h, b.d, 0, b.h * 0.5, 0, bWallMat, geos);

    // Medieval half-timber corner posts & mid-story framing
    const beamT = 0.28;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBoxMesh(
          bGroup,
          beamT,
          b.h + 0.08,
          beamT,
          sx * (b.w * 0.5 - 0.04),
          b.h * 0.5,
          sz * (b.d * 0.5 - 0.04),
          bTrimMat,
          geos,
        );
      }
    }
    addBoxMesh(bGroup, b.w + 0.24, 0.28, b.d + 0.24, 0, b.h * 0.52, 0, bTrimMat, geos);
    addBoxMesh(bGroup, b.w + 0.36, 0.34, b.d + 0.36, 0, b.h, 0, bTrimMat, geos);

    // Authentic Medieval Roof Silhouettes (Castles, Stately Manors, Classical Estates, & Town Roofs!)
    const roofBaseY = b.h + 0.14;
    if (b.kind === 'castle' && b.rulerSeatStyle === 'manor') {
      // Stately Half-Timber & Stone Noble Manor House: steep hipped/gabled slate roof, flanking cross-gable wings,
      // 3 attic dormers, and twin tall brick-and-stone chimneys!
      const gableH = 3.4;
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-b.d * 0.5, 0);
      gableShape.lineTo(b.d * 0.5, 0);
      gableShape.lineTo(0, gableH);
      gableShape.closePath();
      const mainRoofGeo = registerGeo(
        new THREE.ExtrudeGeometry(gableShape, { depth: b.w + 0.9, bevelEnabled: false }),
      );
      mainRoofGeo.rotateY(Math.PI * 0.5);
      mainRoofGeo.translate(-(b.w + 0.9) * 0.5, roofBaseY - 0.12, 0);
      const mainRoof = new THREE.Mesh(mainRoofGeo, bRoofMat);
      mainRoof.frustumCulled = false;
      bGroup.add(mainRoof);
      addBoxMesh(bGroup, b.w + 1.15, 0.34, 0.34, 0, roofBaseY + gableH, 0, bTrimMat, geos);

      // Twin projecting front-gable wings at left & right flanks of the manor
      for (const sx of [-1, 1]) {
        const wx = sx * (b.w * 0.34);
        const wingW = b.w * 0.3;
        const wingGableH = 2.65;
        const wShape = new THREE.Shape();
        wShape.moveTo(-wingW * 0.5, 0);
        wShape.lineTo(wingW * 0.5, 0);
        wShape.lineTo(0, wingGableH);
        wShape.closePath();
        const wGeo = registerGeo(
          new THREE.ExtrudeGeometry(wShape, { depth: b.d + 1.35, bevelEnabled: false }),
        );
        wGeo.translate(wx, roofBaseY - 0.1, -(b.d + 1.35) * 0.5);
        const wMesh = new THREE.Mesh(wGeo, bRoofMat);
        wMesh.frustumCulled = false;
        bGroup.add(wMesh);
        // Attic dormer leaded window on each wing gable
        addBoxMesh(bGroup, 1.1, 1.25, 0.16, wx, roofBaseY + 1.15, b.d * 0.5 + 0.68, bTrimMat, geos);
        addBoxMesh(bGroup, 0.85, 0.96, 0.2, wx, roofBaseY + 1.15, b.d * 0.5 + 0.72, windowGlowMat, geos);
        // Tall twin noble stone chimneys rising high above the roof
        addBoxMesh(bGroup, 1.05, gableH + 2.4, 1.05, wx * 0.9, roofBaseY + (gableH + 2.2) * 0.5, -b.d * 0.24, plinthMat, geos);
        addBoxMesh(bGroup, 1.3, 0.26, 1.3, wx * 0.9, roofBaseY + gableH + 2.35, -b.d * 0.24, bTrimMat, geos);
      }
      // Central dormer window crowning the south roofline
      addBoxMesh(bGroup, 1.6, 1.5, 1.4, 0, roofBaseY + 1.35, b.d * 0.26, bWallMat, geos);
      addBoxMesh(bGroup, 1.9, 0.24, 1.65, 0, roofBaseY + 2.15, b.d * 0.26, bRoofMat, geos);
      addBoxMesh(bGroup, 1.15, 1.05, 0.14, 0, roofBaseY + 1.35, b.d * 0.26 + 0.72, windowGlowMat, geos);
    } else if (b.kind === 'castle' && b.rulerSeatStyle === 'estate') {
      // Classical Governor's Villa / Estate Hall: stone balustrade parapet, stepped hipped roof,
      // central octagonal cupola dome with gilded finial & classical pilasters!
      addBoxMesh(bGroup, b.w + 0.75, 0.45, b.d + 0.75, 0, roofBaseY + 0.18, 0, plinthMat, geos);
      addBoxMesh(bGroup, b.w * 0.9, 1.0, b.d * 0.9, 0, roofBaseY + 0.85, 0, bRoofMat, geos);
      addBoxMesh(bGroup, b.w * 0.68, 0.95, b.d * 0.68, 0, roofBaseY + 1.75, 0, bRoofMat, geos);
      // Central octagonal cupola drum + dome + gilt spire
      const drumGeo = registerGeo(new THREE.CylinderGeometry(2.1, 2.25, 1.85, 8));
      const drum = new THREE.Mesh(drumGeo, bWallMat);
      drum.position.set(0, roofBaseY + 3.0, 0);
      drum.frustumCulled = false;
      bGroup.add(drum);
      const cupDomeGeo = registerGeo(
        new THREE.SphereGeometry(2.15, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.5),
      );
      const cupDome = new THREE.Mesh(cupDomeGeo, bRoofMat);
      cupDome.position.set(0, roofBaseY + 3.85, 0);
      cupDome.frustumCulled = false;
      bGroup.add(cupDome);
      addBoxMesh(bGroup, 0.34, 1.15, 0.34, 0, roofBaseY + 6.35, 0, gateGoldMat, geos);
      // Stone corner urn finials along the roof balustrade
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBoxMesh(bGroup, 0.65, 1.15, 0.65, sx * (b.w * 0.5 + 0.1), roofBaseY + 0.85, sz * (b.d * 0.5 + 0.1), plinthMat, geos);
        }
      }
    } else if (b.kind === 'castle') {
      // Crenellated parapet battlements + 4 tall corner stone turrets with slate spires & royal banners
      addBoxMesh(bGroup, b.w + 0.55, 0.55, b.d + 0.55, 0, roofBaseY + 0.15, 0, plinthMat, geos);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const tx = sx * (b.w * 0.5 - 0.15);
          const tz = sz * (b.d * 0.5 - 0.15);
          addBoxMesh(bGroup, 2.25, b.h + 3.2, 2.25, tx, (b.h + 3.2) * 0.5, tz, bWallMat, geos);
          addBoxMesh(bGroup, 2.55, 0.4, 2.55, tx, b.h + 3.3, tz, bTrimMat, geos);
          const turretCapGeo = registerGeo(new THREE.ConeGeometry(1.75, 2.9, 4));
          turretCapGeo.rotateY(Math.PI / 4);
          const tCap = new THREE.Mesh(turretCapGeo, bRoofMat);
          tCap.position.set(tx, b.h + 4.9, tz);
          tCap.frustumCulled = false;
          bGroup.add(tCap);
          addBoxMesh(bGroup, 0.3, 0.9, 0.3, tx, b.h + 6.5, tz, gateGoldMat, geos);
        }
      }
      // Central royal keep donjon tower + banners
      addBoxMesh(bGroup, b.w * 0.45, 3.2, b.d * 0.45, 0, roofBaseY + 1.8, 0, bWallMat, geos);
      const keepSpireGeo = registerGeo(new THREE.ConeGeometry(Math.min(b.w, b.d) * 0.38, 3.6, 4));
      keepSpireGeo.rotateY(Math.PI / 4);
      const keepSpire = new THREE.Mesh(keepSpireGeo, bRoofMat);
      keepSpire.position.set(0, roofBaseY + 5.1, 0);
      keepSpire.frustumCulled = false;
      bGroup.add(keepSpire);
      addBoxMesh(bGroup, 0.45, 1.2, 0.45, 0, roofBaseY + 7.2, 0, gateGoldMat, geos);
      // Draped royal banners on north & south faces
      addBoxMesh(bGroup, 1.4, 4.2, 0.14, -b.w * 0.25, b.h * 0.55, b.d * 0.5 + 0.14, bannerMat, geos);
      addBoxMesh(bGroup, 1.4, 4.2, 0.14, b.w * 0.25, b.h * 0.55, b.d * 0.5 + 0.14, bannerMat, geos);
      addBoxMesh(bGroup, 1.4, 4.2, 0.14, -b.w * 0.25, b.h * 0.55, -b.d * 0.5 - 0.14, bannerMat, geos);
      addBoxMesh(bGroup, 1.4, 4.2, 0.14, b.w * 0.25, b.h * 0.55, -b.d * 0.5 - 0.14, bannerMat, geos);
    } else if (b.kind === 'temple') {
      // Varied architectural silhouettes per god so not all town temples look like churches!
      const fallbackStyles: TempleArchitectureStyle[] = [
        'classicalSanctum',
        'megalithGrove',
        'arcaneObservatory',
        'ossuaryCrypt',
      ];
      const templeStyle: TempleArchitectureStyle = b.templeGodId
        ? getTempleArchitectureStyle(b.templeGodId as ActiveGodId)
        : fallbackStyles[Math.abs(b.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)) % fallbackStyles.length];

      const darkIronMat = templeDarkIronMat;
      const emberMat = templeEmberMat;

      if (templeStyle === 'classicalSanctum') {
        // Greco-Roman classical colonnaded temple with low triangular pediment & fluted portico pillars
        addBoxMesh(bGroup, b.w + 0.9, 0.46, b.d + 0.9, 0, roofBaseY + 0.22, 0, plinthMat, geos);
        const ridgeAlongZ = b.doorDir === 'N' || b.doorDir === 'S';
        const spanW = (ridgeAlongZ ? b.w : b.d) + 0.75;
        const runLen = (ridgeAlongZ ? b.d : b.w) + 0.75;
        const pedH = Math.max(1.8, spanW * 0.24);
        const pedShape = new THREE.Shape();
        pedShape.moveTo(-spanW * 0.5, 0);
        pedShape.lineTo(spanW * 0.5, 0);
        pedShape.lineTo(0, pedH);
        pedShape.closePath();
        const pedGeo = registerGeo(
          new THREE.ExtrudeGeometry(pedShape, { depth: runLen, bevelEnabled: false }),
        );
        pedGeo.translate(0, 0, -runLen * 0.5);
        const pedMesh = new THREE.Mesh(pedGeo, bRoofMat);
        pedMesh.position.y = roofBaseY + 0.42;
        if (!ridgeAlongZ) pedMesh.rotation.y = Math.PI * 0.5;
        pedMesh.frustumCulled = false;
        bGroup.add(pedMesh);

        // Bronze akroterion finial on ridge apex
        addBoxMesh(bGroup, 0.55, 0.85, 0.55, 0, roofBaseY + pedH + 0.75, 0, gateGoldMat, geos);

        // Classical colonnade pillars standing slightly proud of the entrance facade
        const colGeo = registerGeo(new THREE.CylinderGeometry(0.28, 0.34, b.h - 0.3, 8));
        const faceSign = b.doorDir === 'S' || b.doorDir === 'E' ? 1 : -1;
        for (const t of [-0.36, -0.14, 0.14, 0.36]) {
          const col = new THREE.Mesh(colGeo, plinthMat);
          if (b.doorDir === 'N' || b.doorDir === 'S') {
            col.position.set(t * b.w, (b.h - 0.3) * 0.5, faceSign * (b.d * 0.5 + 0.38));
          } else {
            col.position.set(faceSign * (b.w * 0.5 + 0.38), (b.h - 0.3) * 0.5, t * b.d);
          }
          col.frustumCulled = false;
          bGroup.add(col);
        }
      } else if (templeStyle === 'megalithGrove') {
        // Primal stepped stone ziggurat & standing menhir sanctuary with open rooftop fire pit
        addBoxMesh(bGroup, b.w + 0.55, 0.5, b.d + 0.55, 0, roofBaseY + 0.25, 0, plinthMat, geos);
        addBoxMesh(bGroup, b.w * 0.78, 1.15, b.d * 0.78, 0, roofBaseY + 1.05, 0, bWallMat, geos);
        addBoxMesh(bGroup, b.w * 0.52, 0.95, b.d * 0.52, 0, roofBaseY + 2.05, 0, plinthMat, geos);
        // Four rough tilted corner megalith monoliths framing the summit
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const mono = addBoxMesh(
              bGroup,
              0.92,
              2.65,
              0.74,
              sx * (b.w * 0.38),
              roofBaseY + 1.75,
              sz * (b.d * 0.38),
              plinthMat,
              geos,
            );
            mono.rotation.z = -sx * 0.12;
            mono.rotation.x = sz * 0.09;
          }
        }
        // Central ritual hearth ring & glowing fire embers
        addBoxMesh(bGroup, 1.55, 0.55, 1.55, 0, roofBaseY + 2.75, 0, darkIronMat, geos);
        const fireConeGeo = registerGeo(new THREE.ConeGeometry(0.58, 1.35, 6));
        const fireCone = new THREE.Mesh(fireConeGeo, emberMat);
        fireCone.position.set(0, roofBaseY + 3.45, 0);
        fireCone.frustumCulled = false;
        bGroup.add(fireCone);
      } else if (templeStyle === 'arcaneObservatory') {
        // Octagonal drum + ribbed observatory dome + angled bronze astrolabe armillary rings
        addBoxMesh(bGroup, b.w + 0.55, 0.45, b.d + 0.55, 0, roofBaseY + 0.22, 0, bTrimMat, geos);
        const r = Math.min(b.w, b.d) * 0.44;
        const drumGeo = registerGeo(new THREE.CylinderGeometry(r * 0.95, r * 1.02, 1.55, 8));
        const drum = new THREE.Mesh(drumGeo, bWallMat);
        drum.position.y = roofBaseY + 1.15;
        drum.frustumCulled = false;
        bGroup.add(drum);
        const domeGeo = registerGeo(
          new THREE.SphereGeometry(r * 0.96, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
        );
        const dome = new THREE.Mesh(domeGeo, bRoofMat);
        dome.position.y = roofBaseY + 1.88;
        dome.frustumCulled = false;
        bGroup.add(dome);
        // Brass armillary rings crowning the observatory dome
        const armY = roofBaseY + 1.9 + r * 0.96 + 0.85;
        const ringGeo = registerGeo(new THREE.TorusGeometry(0.95, 0.09, 6, 16));
        const ringA = new THREE.Mesh(ringGeo, gateGoldMat);
        ringA.position.y = armY;
        ringA.rotation.x = Math.PI * 0.32;
        ringA.frustumCulled = false;
        bGroup.add(ringA);
        const ringB = new THREE.Mesh(ringGeo, gateGoldMat);
        ringB.position.y = armY;
        ringB.rotation.y = Math.PI * 0.42;
        ringB.rotation.x = -Math.PI * 0.22;
        ringB.frustumCulled = false;
        bGroup.add(ringB);
        addBoxMesh(bGroup, 0.24, 2.1, 0.24, 0, armY, 0, gateGoldMat, geos);
      } else if (templeStyle === 'ossuaryCrypt') {
        // Low stepped stone mausoleum parapet with central obelisk stele & 4 iron brazier urns
        addBoxMesh(bGroup, b.w + 0.6, 0.65, b.d + 0.6, 0, roofBaseY + 0.32, 0, darkIronMat, geos);
        addBoxMesh(bGroup, b.w * 0.82, 0.85, b.d * 0.82, 0, roofBaseY + 1.02, 0, plinthMat, geos);
        // Central obelisk crypt spire (squat dark monolith, NOT a church steeple)
        addBoxMesh(bGroup, 1.45, 2.35, 1.45, 0, roofBaseY + 2.45, 0, plinthMat, geos);
        const capGeo = registerGeo(new THREE.ConeGeometry(1.05, 0.95, 4));
        capGeo.rotateY(Math.PI / 4);
        const cap = new THREE.Mesh(capGeo, darkIronMat);
        cap.position.y = roofBaseY + 4.05;
        cap.frustumCulled = false;
        bGroup.add(cap);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const ux = sx * (b.w * 0.44);
            const uz = sz * (b.d * 0.44);
            addBoxMesh(bGroup, 0.72, 0.92, 0.72, ux, roofBaseY + 0.96, uz, plinthMat, geos);
            addSculptedBrazierTop(bGroup, ux, roofBaseY + 1.42, uz, 0.85, plinthMat, darkIronMat, emberMat, geos);
          }
        }
      } else {
        // Cathedral chapel style (reserved only for Elyvilon, The Shining One, and Zin)
        const coneGeo = registerGeo(new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.76, 4.9, 4));
        coneGeo.rotateY(Math.PI / 4);
        const cone = new THREE.Mesh(coneGeo, bRoofMat);
        cone.position.y = roofBaseY + 2.45;
        cone.frustumCulled = false;
        bGroup.add(cone);
        addBoxMesh(bGroup, 0.45, 1.0, 0.45, 0, roofBaseY + 5.1, 0, gateGoldMat, geos);
      }
    } else if (b.roofStyle === 'spire') {
      const coneGeo = registerGeo(new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.8, 4.8, 4));
      coneGeo.rotateY(Math.PI / 4);
      const cone = new THREE.Mesh(coneGeo, bRoofMat);
      cone.position.y = roofBaseY + 2.4;
      cone.frustumCulled = false;
      bGroup.add(cone);
      addBoxMesh(bGroup, 0.45, 1.0, 0.45, 0, roofBaseY + 5.0, 0, gateGoldMat, geos);
    } else if (b.roofStyle === 'dome') {
      addBoxMesh(bGroup, b.w + 0.6, 0.5, b.d + 0.6, 0, roofBaseY + 0.25, 0, bTrimMat, geos);
      const domeGeo = registerGeo(
        new THREE.SphereGeometry(Math.min(b.w, b.d) * 0.48, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.5),
      );
      const dome = new THREE.Mesh(domeGeo, bRoofMat);
      dome.position.y = roofBaseY + 0.45;
      dome.frustumCulled = false;
      bGroup.add(dome);
      addBoxMesh(bGroup, 0.55, 0.9, 0.55, 0, roofBaseY + Math.min(b.w, b.d) * 0.48 + 0.75, 0, gateGoldMat, geos);
    } else if (b.roofStyle === 'awning' || b.roofStyle === 'gable') {
      // Authentic King's Field III Steep Pitched Triangular Gabled Roof + Recessed Attic Window + Overhanging Eaves!
      const ridgeAlongZ = b.doorDir === 'N' || b.doorDir === 'S';
      const spanW = ridgeAlongZ ? b.w : b.d;
      const runLen = ridgeAlongZ ? b.d : b.w;
      const gableH = Math.max(2.6, spanW * 0.44);
      const overhang = 0.65;

      const roofGrp = new THREE.Group();
      roofGrp.position.y = roofBaseY - 0.14;
      if (!ridgeAlongZ) roofGrp.rotation.y = Math.PI * 0.5;

      // Triangular gable prism core matching the building wall material
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-spanW * 0.5, 0);
      gableShape.lineTo(spanW * 0.5, 0);
      gableShape.lineTo(0, gableH);
      gableShape.closePath();
      const gableGeo = registerGeo(
        new THREE.ExtrudeGeometry(gableShape, { depth: runLen, bevelEnabled: false }),
      );
      gableGeo.translate(0, 0, -runLen * 0.5);
      const gableMesh = new THREE.Mesh(gableGeo, bWallMat);
      gableMesh.frustumCulled = false;
      roofGrp.add(gableMesh);

      // Sloped overhanging roof decks on both sides of the triangular gable
      const halfSpan = spanW * 0.5 + overhang;
      const rise = gableH + overhang * (gableH / (spanW * 0.5));
      const slopeLen = Math.hypot(halfSpan, rise);
      const slopeAngle = Math.atan2(gableH, spanW * 0.5);
      const deckMidY = gableH - (rise * 0.5) + 0.12;
      const deckMidX = halfSpan * 0.5;

      for (const side of [-1, 1]) {
        const deck = addBoxMesh(
          roofGrp,
          slopeLen,
          0.26,
          runLen + overhang * 2,
          side * deckMidX,
          deckMidY,
          0,
          bRoofMat,
          geos,
        );
        deck.rotation.z = -side * slopeAngle;
        // Exposed eave fascia timber beam along bottom edge
        addBoxMesh(
          roofGrp,
          0.22,
          0.28,
          runLen + overhang * 2.04,
          side * (spanW * 0.5 + overhang * 0.85),
          -overhang * 0.32,
          0,
          bTrimMat,
          geos,
        );
      }
      // Heavy timber ridge beam along roof apex + gable bargeboards
      addBoxMesh(roofGrp, 0.34, 0.34, runLen + overhang * 2.15, 0, gableH + 0.14, 0, bTrimMat, geos);

      // Recessed dark attic gable window on front & back gable triangles (signature King's Field III cottage detail!)
      for (const gzSign of [-1, 1]) {
        const gz = gzSign * (runLen * 0.5 + 0.04);
        addBoxMesh(roofGrp, 0.92, 1.05, 0.16, 0, gableH * 0.44, gz, bTrimMat, geos);
        addBoxMesh(roofGrp, 0.68, 0.82, 0.2, 0, gableH * 0.44, gz + gzSign * 0.03, darkRecessMat, geos);
      }

      // Rough stone chimney rising through the roof slope
      addBoxMesh(roofGrp, 0.92, gableH + 1.35, 0.92, spanW * 0.26, gableH * 0.55 + 0.3, -runLen * 0.22, plinthMat, geos);
      addBoxMesh(roofGrp, 1.12, 0.22, 1.12, spanW * 0.26, gableH + 1.25, -runLen * 0.22, bTrimMat, geos);

      bGroup.add(roofGrp);
    } else {
      addBoxMesh(bGroup, b.w + 1.05, 0.95, b.d + 1.05, 0, roofBaseY + 0.48, 0, bRoofMat, geos);
      addBoxMesh(bGroup, b.w * 0.76 + 0.4, 0.95, b.d * 0.76 + 0.4, 0, roofBaseY + 1.42, 0, bRoofMat, geos);
      addBoxMesh(bGroup, b.w * 0.42, 0.8, b.d * 0.42, 0, roofBaseY + 2.3, 0, bTrimMat, geos);
      addBoxMesh(bGroup, 0.85, 1.8, 0.85, b.w * 0.28, roofBaseY + 2.2, -b.d * 0.22, plinthMat, geos);
    }

    // Warm leaded diamond-pane medieval windows (keep front facade clear of door lintels & shop canopies!)
    const isInteractiveShop = b.shopKind !== null || b.kind === 'castle';
    const winY = b.h * 0.7;
    const frontWinSafeY = isInteractiveShop ? 4.35 : 3.75;
    const canPlaceFrontWin = b.kind === 'castle' || winY >= frontWinSafeY;
    if (b.doorDir !== 'S' || canPlaceFrontWin) {
      addBoxMesh(bGroup, 1.35, 1.15, 0.12, -b.w * 0.24, winY, b.d * 0.5 + 0.04, windowGlowMat, geos);
      addBoxMesh(bGroup, 1.35, 1.15, 0.12, b.w * 0.24, winY, b.d * 0.5 + 0.04, windowGlowMat, geos);
    }
    if (b.doorDir !== 'N' || canPlaceFrontWin) {
      addBoxMesh(bGroup, 1.35, 1.15, 0.12, -b.w * 0.24, winY, -b.d * 0.5 - 0.04, windowGlowMat, geos);
      addBoxMesh(bGroup, 1.35, 1.15, 0.12, b.w * 0.24, winY, -b.d * 0.5 - 0.04, windowGlowMat, geos);
    }
    if (b.doorDir !== 'E' || canPlaceFrontWin) {
      addBoxMesh(bGroup, 0.12, 1.15, 1.35, b.w * 0.5 + 0.04, winY, 0, windowGlowMat, geos);
    }
    if (b.doorDir !== 'W' || canPlaceFrontWin) {
      addBoxMesh(bGroup, 0.12, 1.15, 1.35, -b.w * 0.5 - 0.04, winY, 0, windowGlowMat, geos);
    }

    const placeFrontFeatures = () => {
      if (b.kind === 'castle') {
        const portico = new THREE.Group();
        let faceDist = b.d * 0.5;
        if (b.doorDir === 'S') {
          portico.rotation.y = 0;
          faceDist = b.d * 0.5;
        } else if (b.doorDir === 'N') {
          portico.rotation.y = Math.PI;
          faceDist = b.d * 0.5;
        } else if (b.doorDir === 'E') {
          portico.rotation.y = Math.PI * 0.5;
          faceDist = b.w * 0.5;
        } else {
          portico.rotation.y = -Math.PI * 0.5;
          faceDist = b.w * 0.5;
        }
        portico.position.set(0, 0, 0);
        const zFace = faceDist;

        if (b.rulerSeatStyle === 'manor') {
          // Stately Manor Portico: stone terrace steps, 4 timber-and-stone columns, upper iron balcony,
          // warm carriage lanterns & trimmed courtyard hedges (NO battlements or sign label!)
          addBoxMesh(portico, 5.4, 0.22, 2.4, 0, 0.11, zFace + 1.15, plinthMat, geos);
          addBoxMesh(portico, 4.6, 0.22, 1.6, 0, 0.33, zFace + 0.78, plinthMat, geos);
          for (const cx of [-2.1, -1.25, 1.25, 2.1]) {
            addBoxMesh(portico, 0.36, 3.6, 0.36, cx, 2.1, zFace + 1.45, plinthMat, geos);
          }
          // Balcony deck & wrought-iron balustrade above porch
          addBoxMesh(portico, 5.2, 0.28, 1.9, 0, 3.95, zFace + 0.92, bTrimMat, geos);
          addBoxMesh(portico, 5.2, 0.1, 0.1, 0, 4.78, zFace + 1.82, ironMat, geos);
          for (let bx = -2.35; bx <= 2.36; bx += 0.47) {
            addBoxMesh(portico, 0.07, 0.75, 0.07, bx, 4.42, zFace + 1.82, ironMat, geos);
          }
          // Tall double carved oak manor doors + arched transom fanlight
          addBoxMesh(portico, 2.55, 3.35, 0.22, 0, 2.08, zFace + 0.12, doorMat, geos);
          addBoxMesh(portico, 0.12, 3.35, 0.26, 0, 2.08, zFace + 0.15, ironMat, geos);
          addBoxMesh(portico, 2.85, 0.26, 0.3, 0, 3.82, zFace + 0.18, bTrimMat, geos);
          // Warm flanking porch lanterns + trimmed dark boxwood garden hedges
          const hedgeMat = registerMat(
            new THREE.MeshLambertMaterial({ map: textures.treeFoliageColor, color: 0x3f6340 }),
          );
          for (const sx of [-1, 1]) {
            addBoxMesh(portico, 0.24, 0.38, 0.24, sx * 1.75, 2.85, zFace + 1.65, ironMat, geos);
            addBoxMesh(portico, 0.16, 0.24, 0.16, sx * 1.75, 2.85, zFace + 1.65, flameGlowMat, geos);
            addBoxMesh(portico, 2.6, 0.92, 0.85, sx * 4.15, 0.46, zFace + 1.25, hedgeMat, geos);
          }
          bGroup.add(portico);
          return;
        }

        if (b.rulerSeatStyle === 'estate') {
          // Classical Governor's Villa / Estate Colonnade: 6 tall stone columns, wide pediment, stepped terrace & urns
          addBoxMesh(portico, 7.6, 0.24, 2.9, 0, 0.12, zFace + 1.4, plinthMat, geos);
          addBoxMesh(portico, 6.8, 0.24, 2.0, 0, 0.36, zFace + 0.95, plinthMat, geos);
          for (const cx of [-3.1, -2.0, -1.05, 1.05, 2.0, 3.1]) {
            const colGeo = registerGeo(new THREE.CylinderGeometry(0.24, 0.28, 4.4, 8));
            const col = new THREE.Mesh(colGeo, plinthMat);
            col.position.set(cx, 2.6, zFace + 1.65);
            col.frustumCulled = false;
            portico.add(col);
          }
          // Classical architrave & pediment slab
          addBoxMesh(portico, 7.2, 0.42, 2.15, 0, 4.95, zFace + 1.05, plinthMat, geos);
          addBoxMesh(portico, 5.4, 0.65, 1.85, 0, 5.48, zFace + 1.05, bTrimMat, geos);
          // Grand carved double estate doors + flanking stone lantern piers
          addBoxMesh(portico, 2.8, 3.65, 0.22, 0, 2.28, zFace + 0.12, doorMat, geos);
          addBoxMesh(portico, 0.14, 3.65, 0.28, 0, 2.28, zFace + 0.16, ironMat, geos);
          for (const sx of [-1, 1]) {
            addBoxMesh(portico, 0.86, 0.22, 0.86, sx * 3.85, 0.11, zFace + 2.4, bTrimMat, geos);
            addBoxMesh(portico, 0.64, 1.04, 0.64, sx * 3.85, 0.74, zFace + 2.4, plinthMat, geos);
            addSculptedBrazierTop(portico, sx * 3.85, 1.26, zFace + 2.4, 0.86, bTrimMat, ironMat, flameGlowMat, geos);
          }
          bGroup.add(portico);
          return;
        }

        // Monumental Front-and-Center Grand Castle Entrance / Barbican Portico (NO "ROYAL CASTLE" plaque!)
        // 1. Wide 3-tier ceremonial stone entrance staircase & approach carpet (compact if moated so drawbridge meets flush)
        if (!b.hasMoat) {
          addBoxMesh(portico, 6.4, 0.24, 3.2, 0, 0.12, zFace + 1.55, plinthMat, geos);
          addBoxMesh(portico, 5.4, 0.24, 2.2, 0, 0.36, zFace + 1.05, plinthMat, geos);
          addBoxMesh(portico, 4.4, 0.24, 1.35, 0, 0.6, zFace + 0.65, plinthMat, geos);
          addBoxMesh(portico, 3.1, 0.05, 4.4, 0, 0.04, zFace + 2.55, gateGoldMat, geos);
          addBoxMesh(portico, 2.55, 0.06, 4.2, 0, 0.05, zFace + 2.55, bannerMat, geos);
        } else {
          // Moated Castle: stone bridge abutment & heavy diagonal iron drawbridge chains spanning across the moat!
          addBoxMesh(portico, 4.2, 0.34, 1.4, 0, 0.17, zFace + 0.65, plinthMat, geos);
          for (const sx of [-1, 1]) {
            const chain = addBoxMesh(portico, 0.11, 4.8, 0.11, sx * 1.95, 2.65, zFace + 2.65, ironMat, geos);
            chain.rotation.x = -0.68;
            // Heavy timber drawbridge winch posts crowned with forged iron braziers at the far moat edge
            addBoxMesh(portico, 0.42, 1.48, 0.42, sx * 2.15, 0.74, zFace + 4.3, bTrimMat, geos);
            addSculptedBrazierTop(portico, sx * 2.15, 1.48, zFace + 4.3, 0.78, bTrimMat, ironMat, flameGlowMat, geos);
          }
        }

        // 2. Twin projecting crenellated barbican entrance gate-towers flanking the portal
        const towerH = b.h + 1.65;
        for (const sx of [-1, 1]) {
          const tx = sx * 2.55;
          addBoxMesh(portico, 1.65, towerH, 1.85, tx, towerH * 0.5, zFace + 0.85, bWallMat, geos);
          addBoxMesh(portico, 1.9, 0.36, 2.1, tx, towerH + 0.15, zFace + 0.85, bTrimMat, geos);
          for (const mx of [-0.62, 0.62]) {
            addBoxMesh(portico, 0.48, 0.58, 0.48, tx + mx, towerH + 0.55, zFace + 1.55, plinthMat, geos);
          }
          if (!b.hasMoat) {
            addBoxMesh(portico, 1.02, 0.24, 1.02, sx * 3.1, 0.12, zFace + 2.35, bTrimMat, geos);
            addBoxMesh(portico, 0.78, 1.28, 0.78, sx * 3.1, 0.88, zFace + 2.35, plinthMat, geos);
            addSculptedBrazierTop(portico, sx * 3.1, 1.52, zFace + 2.35, 1.1, bTrimMat, ironMat, flameGlowMat, geos);
          }
          addBoxMesh(portico, 0.86, 3.6, 0.12, sx * 2.75, towerH * 0.54, zFace + 1.82, bannerMat, geos);
          addBoxMesh(portico, 1.02, 0.16, 0.18, sx * 2.75, towerH * 0.54 + 1.85, zFace + 1.84, gateGoldMat, geos);
        }

        // 3. Monumental stone bridge arch, keystone, gilded crest & raised iron portcullis grate
        addBoxMesh(portico, 3.6, 1.85, 1.65, 0, 5.25, zFace + 0.78, bWallMat, geos);
        addBoxMesh(portico, 3.85, 0.34, 1.85, 0, 6.22, zFace + 0.78, bTrimMat, geos);
        addBoxMesh(portico, 0.95, 1.15, 0.26, 0, 5.0, zFace + 1.66, gateGoldMat, geos);
        addBoxMesh(portico, 3.3, 0.22, 0.22, 0, 4.35, zFace + 1.25, ironMat, geos);
        for (let gxBar = -1.3; gxBar <= 1.31; gxBar += 0.52) {
          addBoxMesh(portico, 0.11, 0.95, 0.11, gxBar, 3.92, zFace + 1.25, ironMat, geos);
        }

        // 4. Grand Double Iron-Bound Oak Palace Doors recessed cleanly within the barbican arch
        addBoxMesh(portico, 3.35, 3.85, 0.26, 0, 2.55, zFace + 0.16, doorMat, geos);
        addBoxMesh(portico, 0.16, 3.85, 0.32, 0, 2.55, zFace + 0.18, ironMat, geos);
        addBoxMesh(portico, 3.55, 0.26, 0.36, 0, 4.45, zFace + 0.24, bTrimMat, geos);

        bGroup.add(portico);
        return;
      }

      const doorW = 1.82;
      const doorH = 2.68;
      const doorMidY = doorH * 0.5;
      const lintelY = doorH + 0.16;

      // Build unified doorway assembly oriented to b.doorDir (recessed timber doorframe, stone threshold step,
      // side wooden porch brackets, and diegetic 3D hanging wrought-iron wooden signboard!)
      const frontGrp = new THREE.Group();
      let faceDist = b.d * 0.5;
      if (b.doorDir === 'S') {
        frontGrp.rotation.y = 0;
        faceDist = b.d * 0.5;
      } else if (b.doorDir === 'N') {
        frontGrp.rotation.y = Math.PI;
        faceDist = b.d * 0.5;
      } else if (b.doorDir === 'E') {
        frontGrp.rotation.y = Math.PI * 0.5;
        faceDist = b.w * 0.5;
      } else {
        frontGrp.rotation.y = -Math.PI * 0.5;
        faceDist = b.w * 0.5;
      }

      // Recessed double-plank medieval door + heavy jambs, stone sill & timber hood
      addBoxMesh(frontGrp, doorW + 0.46, 0.16, 0.58, 0, 0.08, faceDist + 0.2, plinthMat, geos);
      addBoxMesh(frontGrp, 0.22, doorH + 0.15, 0.34, -doorW * 0.5 - 0.1, doorMidY + 0.05, faceDist + 0.12, bTrimMat, geos);
      addBoxMesh(frontGrp, 0.22, doorH + 0.15, 0.34, doorW * 0.5 + 0.1, doorMidY + 0.05, faceDist + 0.12, bTrimMat, geos);
      addBoxMesh(frontGrp, doorW + 0.58, 0.3, 0.42, 0, lintelY, faceDist + 0.16, bTrimMat, geos);
      addBoxMesh(frontGrp, doorW, doorH, 0.16, 0, doorMidY, faceDist + 0.04, doorMat, geos);
      // Center vertical door seam & crisp forged-iron pull bars
      addBoxMesh(frontGrp, 0.06, doorH - 0.1, 0.18, 0, doorMidY, faceDist + 0.08, ironMat, geos);
      for (const hx of [-0.18, 0.18]) {
        addBoxMesh(frontGrp, 0.06, 0.34, 0.04, hx, 1.30, faceDist + 0.13, ironMat, geos);
        addBoxMesh(frontGrp, 0.04, 0.22, 0.09, hx, 1.30, faceDist + 0.16, ironMat, geos);
      }

      if (isInteractiveShop) {
        // Sloped timber porch canopy over shop entrance (supported by angled brackets)
        const canopy = addBoxMesh(frontGrp, doorW + 1.44, 0.18, 1.12, 0, lintelY + 0.32, faceDist + 0.54, bRoofMat, geos);
        canopy.rotation.x = 0.24;
        for (const sx of [-1, 1]) {
          const strut = addBoxMesh(frontGrp, 0.14, 0.92, 0.14, sx * (doorW * 0.5 + 0.5), lintelY - 0.16, faceDist + 0.42, bTrimMat, geos);
          strut.rotation.x = -0.66;
        }

        // Diegetic 3D Hanging Wrought-Iron Signboard mounted to the right of the doorway!
        // Projects out on an iron arm with chains and displays weathered slate-wood sign on BOTH sides!
        const signX = doorW * 0.5 + 0.92;
        const barY = lintelY + 0.65;
        const bracketGrp = new THREE.Group();
        bracketGrp.position.set(signX, barY, faceDist + 0.06);
        // Iron wall plate + horizontal projecting arm + diagonal brace
        addBoxMesh(bracketGrp, 0.16, 0.92, 0.08, 0, -0.18, 0.02, ironMat, geos);
        addBoxMesh(bracketGrp, 0.09, 0.09, 1.72, 0, 0.12, 0.86, ironMat, geos);
        const ironBrace = addBoxMesh(bracketGrp, 0.07, 0.07, 1.05, 0, -0.2, 0.42, ironMat, geos);
        ironBrace.rotation.x = 0.66;
        // Twin short iron hanging chains
        addBoxMesh(bracketGrp, 0.05, 0.34, 0.05, 0, -0.06, 0.46, ironMat, geos);
        addBoxMesh(bracketGrp, 0.05, 0.34, 0.05, 0, -0.06, 1.48, ironMat, geos);
        // Thick weathered wooden signboard slab hanging from the chains (angled slightly toward the street!)
        const boardPivot = new THREE.Group();
        boardPivot.position.set(0, -0.58, 0.97);
        boardPivot.rotation.y = 0.32;
        const boardW = 1.48;
        const boardH = 0.74;
        addBoxMesh(boardPivot, 0.11, boardH + 0.08, boardW + 0.08, 0, 0, 0, ironMat, geos);
        const sMat = getSignMat(b);
        const faceR = new THREE.Mesh(registerGeo(new THREE.PlaneGeometry(boardW, boardH)), sMat);
        faceR.position.set(0.062, 0, 0);
        faceR.rotation.y = Math.PI * 0.5;
        faceR.frustumCulled = false;
        const faceL = new THREE.Mesh(registerGeo(new THREE.PlaneGeometry(boardW, boardH)), sMat);
        faceL.position.set(-0.062, 0, 0);
        faceL.rotation.y = -Math.PI * 0.5;
        faceL.frustumCulled = false;
        boardPivot.add(faceR, faceL);
        bracketGrp.add(boardPivot);
        frontGrp.add(bracketGrp);

        // Warm wrought-iron wall lantern opposite the hanging sign
        const lanternX = -doorW * 0.5 - 0.58;
        addBoxMesh(frontGrp, 0.08, 0.08, 0.42, lanternX, lintelY - 0.1, faceDist + 0.2, ironMat, geos);
        addBoxMesh(frontGrp, 0.24, 0.34, 0.24, lanternX, lintelY - 0.32, faceDist + 0.38, ironMat, geos);
        addBoxMesh(frontGrp, 0.16, 0.22, 0.16, lanternX, lintelY - 0.32, faceDist + 0.38, flameGlowMat, geos);

        if (b.shopKind === 'pawn') {
          // Traditional three small weathered brass pawnbroker spheres hanging neatly under the signboard
          const orbGeo = registerGeo(new THREE.IcosahedronGeometry(0.11, 1));
          for (const [ox, oy] of [[-0.22, -0.02], [0.22, -0.02], [0, -0.24]]) {
            const orb = new THREE.Mesh(orbGeo, gateGoldMat);
            orb.position.set(signX + ox, barY - 1.18 + oy, faceDist + 0.98);
            orb.frustumCulled = false;
            frontGrp.add(orb);
          }
        }
      }

      bGroup.add(frontGrp);
    };

    placeFrontFeatures();
    group.add(bGroup);
  }

  // 7. Instanced Biome-Varied 3D Trees (Pine, Snow-Covered Pine, Gnarled Deadwood, Weeping Willows)
  if (town.trees.length > 0) {
    const getKind = (t: (typeof town.trees)[number]) => t.treeKind ?? 'pine';
    const livingTrees = town.trees.filter((t) => getKind(t) !== 'dead');
    const pineTrees = town.trees.filter((t) => getKind(t) === 'pine');
    const snowTrees = town.trees.filter((t) => getKind(t) === 'snowPine');
    const willowTrees = town.trees.filter((t) => getKind(t) === 'willow');
    const deadTrees = town.trees.filter((t) => getKind(t) === 'dead');

    const trunkGeo = registerGeo(new THREE.CylinderGeometry(0.24, 0.42, 3.0, 6));
    const trunkMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.treeBarkColor, color: 0xc2a88c }),
    );
    const deadBarkMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.deadTreeBark, color: 0xd0cbc4 }),
    );
    const lowerCanopyGeo = registerGeo(new THREE.ConeGeometry(2.35, 3.4, 7));
    const upperCanopyGeo = registerGeo(new THREE.ConeGeometry(1.65, 3.2, 7));
    const baseFoliageCol = new THREE.Color(tint.foliage).lerp(new THREE.Color(0xc8d8b8), 0.35);
    const canopyMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.treeFoliageColor, color: baseFoliageCol }),
    );
    const upperMat = registerMat(
      new THREE.MeshLambertMaterial({
        map: textures.treeFoliageColor,
        color: baseFoliageCol.clone().offsetHSL(0.01, 0.03, 0.07),
      }),
    );
    const snowMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.snowTreeFoliage, color: 0xeaf6ff }),
    );
    const willowCrownGeo = registerGeo(new THREE.DodecahedronGeometry(2.15, 0));
    const willowDrapeGeo = registerGeo(new THREE.CylinderGeometry(1.75, 2.25, 2.5, 7, 1, true));
    const willowMat = registerMat(
      new THREE.MeshLambertMaterial({
        map: textures.treeFoliageColor,
        color: 0x7eb8a8,
        side: THREE.DoubleSide,
      }),
    );
    const deadBranchGeo = registerGeo(new THREE.CylinderGeometry(0.06, 0.16, 2.0, 5));
    deadBranchGeo.translate(0, 0.95, 0);

    const dummy = new THREE.Object3D();

    if (livingTrees.length > 0) {
      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, livingTrees.length);
      for (let i = 0; i < livingTrees.length; i++) {
        const tr = livingTrees[i];
        dummy.position.set(tr.x, 1.5 * tr.scale, tr.z);
        dummy.rotation.set(0, (i * 0.93) % (Math.PI * 2), 0);
        dummy.scale.set(tr.scale, tr.scale, tr.scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      trunkInst.frustumCulled = false;
      group.add(trunkInst);
    }

    if (pineTrees.length > 0) {
      const lowerInst = new THREE.InstancedMesh(lowerCanopyGeo, canopyMat, pineTrees.length);
      const upperInst = new THREE.InstancedMesh(upperCanopyGeo, upperMat, pineTrees.length);
      for (let i = 0; i < pineTrees.length; i++) {
        const tr = pineTrees[i];
        dummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0);
        dummy.scale.set(tr.scale, tr.scale, tr.scale);
        dummy.position.set(tr.x, 3.55 * tr.scale, tr.z);
        dummy.updateMatrix();
        lowerInst.setMatrixAt(i, dummy.matrix);
        dummy.position.set(tr.x, 5.45 * tr.scale, tr.z);
        dummy.updateMatrix();
        upperInst.setMatrixAt(i, dummy.matrix);
      }
      lowerInst.instanceMatrix.needsUpdate = true;
      upperInst.instanceMatrix.needsUpdate = true;
      lowerInst.frustumCulled = false;
      upperInst.frustumCulled = false;
      group.add(lowerInst, upperInst);
    }

    if (snowTrees.length > 0) {
      const lowerInst = new THREE.InstancedMesh(lowerCanopyGeo, snowMat, snowTrees.length);
      const upperInst = new THREE.InstancedMesh(upperCanopyGeo, snowMat, snowTrees.length);
      for (let i = 0; i < snowTrees.length; i++) {
        const tr = snowTrees[i];
        dummy.rotation.set(0, (i * 1.17) % (Math.PI * 2), 0);
        dummy.scale.set(tr.scale * 1.04, tr.scale, tr.scale * 1.04);
        dummy.position.set(tr.x, 3.55 * tr.scale, tr.z);
        dummy.updateMatrix();
        lowerInst.setMatrixAt(i, dummy.matrix);
        dummy.position.set(tr.x, 5.45 * tr.scale, tr.z);
        dummy.updateMatrix();
        upperInst.setMatrixAt(i, dummy.matrix);
      }
      lowerInst.instanceMatrix.needsUpdate = true;
      upperInst.instanceMatrix.needsUpdate = true;
      lowerInst.frustumCulled = false;
      upperInst.frustumCulled = false;
      group.add(lowerInst, upperInst);
    }

    if (willowTrees.length > 0) {
      const crownInst = new THREE.InstancedMesh(willowCrownGeo, willowMat, willowTrees.length);
      const drapeInst = new THREE.InstancedMesh(willowDrapeGeo, willowMat, willowTrees.length);
      for (let i = 0; i < willowTrees.length; i++) {
        const tr = willowTrees[i];
        dummy.rotation.set(0, (i * 1.31) % (Math.PI * 2), 0);
        dummy.scale.set(tr.scale, tr.scale * 0.85, tr.scale);
        dummy.position.set(tr.x, 4.15 * tr.scale, tr.z);
        dummy.updateMatrix();
        crownInst.setMatrixAt(i, dummy.matrix);
        dummy.scale.set(tr.scale, tr.scale, tr.scale);
        dummy.position.set(tr.x, 2.9 * tr.scale, tr.z);
        dummy.updateMatrix();
        drapeInst.setMatrixAt(i, dummy.matrix);
      }
      crownInst.instanceMatrix.needsUpdate = true;
      drapeInst.instanceMatrix.needsUpdate = true;
      crownInst.frustumCulled = false;
      drapeInst.frustumCulled = false;
      group.add(crownInst, drapeInst);
    }

    if (deadTrees.length > 0) {
      const deadTrunks = new THREE.InstancedMesh(trunkGeo, deadBarkMat, deadTrees.length);
      const deadBranches = new THREE.InstancedMesh(deadBranchGeo, deadBarkMat, deadTrees.length * 3);
      for (let i = 0; i < deadTrees.length; i++) {
        const tr = deadTrees[i];
        const lean = ((tr.variant % 3) - 1) * 0.14;
        dummy.position.set(tr.x, 1.65 * tr.scale, tr.z);
        dummy.rotation.set(lean, (i * 1.43) % (Math.PI * 2), -lean * 0.7);
        dummy.scale.set(tr.scale * 0.9, tr.scale * 1.15, tr.scale * 0.9);
        dummy.updateMatrix();
        deadTrunks.setMatrixAt(i, dummy.matrix);
        for (let b = 0; b < 3; b++) {
          dummy.position.set(tr.x, (2.2 + b * 0.45) * tr.scale, tr.z);
          dummy.rotation.set(0.75 + b * 0.1, (b / 3) * Math.PI * 2 + i, 0.45);
          dummy.scale.set(tr.scale, tr.scale * 0.9, tr.scale);
          dummy.updateMatrix();
          deadBranches.setMatrixAt(i * 3 + b, dummy.matrix);
        }
      }
      deadTrunks.instanceMatrix.needsUpdate = true;
      deadBranches.instanceMatrix.needsUpdate = true;
      deadTrunks.frustumCulled = false;
      deadBranches.frustumCulled = false;
      group.add(deadTrunks, deadBranches);
    }
  }

  // 7b. Rough DOS 3D Rocks & Boulders
  if (town.rocks && town.rocks.length > 0) {
    const rockGeo = registerGeo(new THREE.DodecahedronGeometry(0.72, 0));
    const rockMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.roughRock, color: 0xc8c4bc }),
    );
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, town.rocks.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < town.rocks.length; i++) {
      const rk = town.rocks[i];
      dummy.position.set(rk.x, 0.34 * rk.scale, rk.z);
      dummy.rotation.set(rk.variant * 0.35, rk.rotationY ?? 0, 0.15);
      dummy.scale.set(rk.scale * 1.15, rk.scale * 0.75, rk.scale);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.frustumCulled = false;
    group.add(rockInst);

    // King's Field III giant dark-fantasy forest mushrooms nestled beside select rocks
    const mushCapGeo = registerGeo(new THREE.ConeGeometry(0.62, 0.44, 7));
    const mushStemGeo = registerGeo(new THREE.CylinderGeometry(0.18, 0.26, 0.62, 6));
    const mushCapMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: 0x6b2c26 }),
    );
    const mushStemMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.townPlasterWall, color: 0x9b9688 }),
    );
    for (let i = 0; i < town.rocks.length; i += 4) {
      const rk = town.rocks[i];
      const mg = new THREE.Group();
      const s = 0.75 + (rk.variant % 3) * 0.22;
      mg.position.set(rk.x + 0.85, 0, rk.z + 0.65);
      mg.scale.setScalar(s);
      const stem = new THREE.Mesh(mushStemGeo, mushStemMat);
      stem.position.y = 0.31;
      const cap = new THREE.Mesh(mushCapGeo, mushCapMat);
      cap.position.y = 0.72;
      mg.add(stem, cap);
      group.add(mg);
    }
  }

  // 7c. Rough DOS 3D Scrub Bushes & Brambles
  if (town.bushes && town.bushes.length > 0) {
    const bushGeo = registerGeo(new THREE.IcosahedronGeometry(0.68, 0));
    const bushMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.roughBush, color: 0x9ac088 }),
    );
    const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, town.bushes.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < town.bushes.length; i++) {
      const bu = town.bushes[i];
      dummy.position.set(bu.x, 0.42 * bu.scale, bu.z);
      dummy.rotation.set(0, bu.rotationY ?? 0, 0);
      dummy.scale.set(bu.scale * 1.12, bu.scale * 0.85, bu.scale);
      dummy.updateMatrix();
      bushInst.setMatrixAt(i, dummy.matrix);
    }
    bushInst.instanceMatrix.needsUpdate = true;
    bushInst.frustumCulled = false;
    group.add(bushInst);
  }

  // 7d. Unsettling Soft-Machine Fringe Anomalies (Silent Signal Pylons, Calendar Stelae, Blue Obelisks, Sky Stairs, Survey Tripods)
  const roughLimestoneMat = registerMat(
    createRoughSurfaceMaterial('roughStone', {
      color: 0xb4ada0,
      roughness: 0.94,
      bumpScale: 0.06,
    }),
  );
  const roughTimberMat = registerMat(
    createRoughSurfaceMaterial('roughWood', {
      color: 0x7a593c,
      roughness: 0.93,
      bumpScale: 0.055,
    }),
  );
  const roughBrassMat = registerMat(
    createRoughSurfaceMaterial('agedBronze', {
      color: 0xb88f46,
      roughness: 0.78,
      metalness: 0.45,
      bumpScale: 0.045,
    }),
  );
  const roughVerdigrisMat = registerMat(
    createRoughSurfaceMaterial('agedBronze', {
      color: 0x5d8d7c,
      roughness: 0.88,
      metalness: 0.28,
      bumpScale: 0.055,
    }),
  );
  const roughParchmentMat = registerMat(
    createRoughSurfaceMaterial('roughCloth', {
      color: 0xd8cba8,
      roughness: 0.95,
      bumpScale: 0.04,
    }),
  );
  const roughCrimsonMat = registerMat(
    createRoughSurfaceMaterial('roughCloth', {
      color: 0x942c28,
      roughness: 0.92,
      bumpScale: 0.045,
    }),
  );
  const roughMiragePlasterMat = registerMat(
    createRoughSurfaceMaterial('cobbleHearth', {
      color: 0xc2bea4,
      roughness: 0.94,
      bumpScale: 0.055,
    }),
  );
  const roughBambooPaintMat = registerMat(
    createRoughSurfaceMaterial('roughWood', {
      color: 0x567d5c,
      roughness: 0.92,
      bumpScale: 0.05,
    }),
  );
  const roughRustedIronMat = registerMat(
    createRoughSurfaceMaterial('hammeredIron', {
      color: 0x45494f,
      roughness: 0.88,
      metalness: 0.42,
      bumpScale: 0.06,
    }),
  );

  const windWheels: { obj: THREE.Object3D; phase: number; speed: number }[] = [];

  if (town.anomalies && town.anomalies.length > 0) {
    const cyanGlowMat = registerMat(new THREE.MeshBasicMaterial({ color: 0x5eead4 }));
    const pylonGeo = registerGeo(new THREE.CylinderGeometry(0.09, 0.24, 5.4, 6));
    const crossGeo = registerGeo(new THREE.BoxGeometry(1.8, 0.14, 0.14));
    const slabGeo = registerGeo(new THREE.BoxGeometry(1.1, 4.4, 0.52));
    const ringGeo = registerGeo(new THREE.TorusGeometry(1.05, 0.09, 6, 16));
    const orbGeo = registerGeo(new THREE.OctahedronGeometry(0.28, 0));
    const stepGeo = registerGeo(new THREE.BoxGeometry(1.36, 0.26, 0.36));
    const tripodLegGeo = registerGeo(new THREE.CylinderGeometry(0.04, 0.055, 1.85, 5));

    for (const an of town.anomalies) {
      const ag = new THREE.Group();
      ag.position.set(an.x, 0, an.z);
      ag.rotation.y = an.rotationY ?? 0;
      ag.scale.setScalar(an.scale);
      if (an.kind === 'signalPylon') {
        const mast = new THREE.Mesh(pylonGeo, roughRustedIronMat);
        mast.position.y = 2.7;
        mast.rotation.z = 0.08;
        const bar = new THREE.Mesh(crossGeo, roughRustedIronMat);
        bar.position.set(0.2, 4.4, 0);
        const bulb = new THREE.Mesh(orbGeo, cyanGlowMat);
        bulb.position.set(0.24, 5.45, 0);
        ag.add(mast, bar, bulb);
      } else if (an.kind === 'calendarStela') {
        const slab = new THREE.Mesh(slabGeo, roughRustedIronMat);
        slab.position.y = 2.2;
        const wheel = new THREE.Mesh(ringGeo, roughBrassMat);
        wheel.position.set(0, 3.1, 0.3);
        ag.add(slab, wheel);
      } else if (an.kind === 'skyStairs') {
        for (let s = 0; s < 8; s++) {
          const st = new THREE.Mesh(stepGeo, roughLimestoneMat);
          st.position.set(0, 0.13 + s * 0.29, -1.05 + s * 0.31);
          ag.add(st);
        }
        addBoxMesh(ag, 0.14, 1.7, 0.14, -0.68, 3.15, 1.16, roughRustedIronMat, geos);
        addBoxMesh(ag, 0.14, 1.7, 0.14, 0.68, 3.15, 1.16, roughRustedIronMat, geos);
        addBoxMesh(ag, 1.5, 0.16, 0.16, 0, 4.02, 1.16, roughRustedIronMat, geos);
      } else if (an.kind === 'surveyTripod') {
        for (let l = 0; l < 3; l++) {
          const ang = (l / 3) * Math.PI * 2;
          const leg = new THREE.Mesh(tripodLegGeo, roughTimberMat);
          leg.position.set(Math.cos(ang) * 0.36, 0.86, Math.sin(ang) * 0.36);
          leg.rotation.set(Math.sin(ang) * 0.36, 0, -Math.cos(ang) * 0.36);
          ag.add(leg);
        }
        const scopeGeo = registerGeo(new THREE.CylinderGeometry(0.1, 0.13, 0.68, 7));
        scopeGeo.rotateX(Math.PI * 0.36);
        const scope = new THREE.Mesh(scopeGeo, roughBrassMat);
        scope.position.set(0, 1.86, 0);
        const lens = new THREE.Mesh(orbGeo, cyanGlowMat);
        lens.scale.setScalar(0.45);
        lens.position.set(0, 1.98, 0.26);
        ag.add(scope, lens);
      } else {
        const ob = new THREE.Mesh(slabGeo, roughRustedIronMat);
        ob.scale.set(0.76, 1.15, 0.76);
        ob.position.y = 2.5;
        const slit = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(0.18, 3.8, 0.6)), cyanGlowMat);
        slit.position.y = 2.55;
        ag.add(ob, slit);
      }
      group.add(ag);
    }
  }

  // 7e. Coherent Civic Infrastructure & Off-Kilter Red Night Landmarks (100% Rough Textured!)
  if (town.decorProps && town.decorProps.length > 0) {
    const crateWoodMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.roughCrateWood, color: 0xe6d4b8 }),
    );
    const plankMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.roughPlank, color: 0xd0b492 }),
    );
    const wellStoneMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.mossyCobbleStone, color: 0xd0d4cc }),
    );
    const wellRoofMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.townRoofShingle, color: 0x9e684e }),
    );
    const sackClothMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: 0xcbb68a }),
    );
    const waterWellMat = registerMat(
      new THREE.MeshBasicMaterial({ map: textures.roughWater, color: 0x3a6e80 }),
    );
    const customsLampGlowMat = registerMat(new THREE.MeshBasicMaterial({ color: 0x8ef5c8 }));
    const cyanPrismGlowMat = registerMat(new THREE.MeshBasicMaterial({ color: 0x72f2eb }));

    const wheelGeo = registerGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 10));
    wheelGeo.rotateZ(Math.PI / 2);
    const barrelGeo = registerGeo(new THREE.CylinderGeometry(0.32, 0.3, 0.82, 8));
    const hoopGeo = registerGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 8));
    const crateGeo = registerGeo(new THREE.BoxGeometry(0.76, 0.72, 0.76));
    const sackGeo = registerGeo(new THREE.DodecahedronGeometry(0.34, 0));
    const wellRingGeo = registerGeo(new THREE.CylinderGeometry(0.95, 1.02, 0.92, 10));
    const wellWaterGeo = registerGeo(new THREE.CylinderGeometry(0.74, 0.74, 0.08, 10));
    const wellPostGeo = registerGeo(new THREE.BoxGeometry(0.16, 1.85, 0.16));
    const wellRoofGeo = registerGeo(new THREE.ConeGeometry(1.38, 1.05, 4));
    wellRoofGeo.rotateY(Math.PI / 4);
    const cisternBodyGeo = registerGeo(new THREE.CylinderGeometry(1.06, 1.12, 1.18, 10));
    const cisternDomeGeo = registerGeo(new THREE.CylinderGeometry(0.42, 1.1, 0.48, 10));
    const cisternHoopGeo = registerGeo(new THREE.TorusGeometry(1.09, 0.045, 5, 16));
    cisternHoopGeo.rotateX(Math.PI * 0.5);
    const snailShellOuterGeo = registerGeo(new THREE.TorusGeometry(0.46, 0.24, 7, 12));
    const snailShellInnerGeo = registerGeo(new THREE.TorusGeometry(0.24, 0.14, 6, 10));
    const stalkGeo = registerGeo(new THREE.CylinderGeometry(0.035, 0.05, 0.44, 5));
    const tripodLegGeo = registerGeo(new THREE.CylinderGeometry(0.035, 0.05, 1.65, 5));

    for (let dpi = 0; dpi < town.decorProps.length; dpi++) {
      const dp = town.decorProps[dpi];
      const pg = new THREE.Group();
      pg.position.set(dp.x, dp.y, dp.z);
      pg.rotation.y = dp.rotationY;
      pg.scale.setScalar(dp.scale);

      if (dp.kind === 'cart') {
        for (const sx of [-0.68, 0.68]) {
          const w = new THREE.Mesh(wheelGeo, plankMat);
          w.position.set(sx, 0.46, 0);
          pg.add(w);
        }
        addBoxMesh(pg, 1.46, 0.12, 0.12, 0, 0.46, 0, ironMat, geos);
        addBoxMesh(pg, 1.24, 0.14, 1.86, 0, 0.62, 0, plankMat, geos);
        addBoxMesh(pg, 0.1, 0.46, 1.86, -0.58, 0.88, 0, crateWoodMat, geos);
        addBoxMesh(pg, 0.1, 0.46, 1.86, 0.58, 0.88, 0, crateWoodMat, geos);
        addBoxMesh(pg, 1.24, 0.46, 0.1, 0, 0.88, -0.88, crateWoodMat, geos);
        addBoxMesh(pg, 0.09, 0.09, 1.1, -0.34, 0.58, 1.42, plankMat, geos);
        addBoxMesh(pg, 0.09, 0.09, 1.1, 0.34, 0.58, 1.42, plankMat, geos);
        const c = new THREE.Mesh(crateGeo, crateWoodMat);
        c.scale.set(0.75, 0.72, 0.75);
        c.position.set(-0.18, 0.96, -0.32);
        const s1 = new THREE.Mesh(sackGeo, sackClothMat);
        s1.scale.set(1.0, 0.82, 1.15);
        s1.position.set(0.24, 0.94, 0.22);
        const s2 = new THREE.Mesh(sackGeo, sackClothMat);
        s2.scale.set(0.92, 0.76, 1.0);
        s2.position.set(-0.2, 0.92, 0.38);
        pg.add(c, s1, s2);
      } else if (dp.kind === 'barrelStack') {
        for (const [bx, bz] of [
          [-0.36, 0.06],
          [0.34, -0.14],
        ]) {
          const b = new THREE.Mesh(barrelGeo, crateWoodMat);
          b.position.set(bx, 0.41, bz);
          const h1 = new THREE.Mesh(hoopGeo, ironMat);
          h1.position.set(bx, 0.22, bz);
          const h2 = new THREE.Mesh(hoopGeo, ironMat);
          h2.position.set(bx, 0.6, bz);
          pg.add(b, h1, h2);
        }
        const cr = new THREE.Mesh(crateGeo, crateWoodMat);
        cr.position.set(0.06, 0.36, 0.54);
        cr.rotation.y = 0.28;
        const sk = new THREE.Mesh(sackGeo, sackClothMat);
        sk.position.set(0.04, 0.92, 0.52);
        pg.add(cr, sk);
      } else if (dp.kind === 'bench') {
        addBoxMesh(pg, 0.2, 0.48, 0.54, -0.78, 0.24, 0, wellStoneMat, geos);
        addBoxMesh(pg, 0.2, 0.48, 0.54, 0.78, 0.24, 0, wellStoneMat, geos);
        addBoxMesh(pg, 1.92, 0.12, 0.56, 0, 0.52, 0, plankMat, geos);
        addBoxMesh(pg, 0.1, 0.64, 0.1, -0.74, 0.84, -0.24, ironMat, geos);
        addBoxMesh(pg, 0.1, 0.64, 0.1, 0.74, 0.84, -0.24, ironMat, geos);
        addBoxMesh(pg, 1.88, 0.24, 0.09, 0, 0.98, -0.24, plankMat, geos);
      } else if (dp.kind === 'well') {
        const ring = new THREE.Mesh(wellRingGeo, wellStoneMat);
        ring.position.y = 0.46;
        const water = new THREE.Mesh(wellWaterGeo, waterWellMat);
        water.position.y = 0.82;
        const pL = new THREE.Mesh(wellPostGeo, plankMat);
        pL.position.set(-0.78, 1.72, 0);
        const pR = new THREE.Mesh(wellPostGeo, plankMat);
        pR.position.set(0.78, 1.72, 0);
        const roof = new THREE.Mesh(wellRoofGeo, wellRoofMat);
        roof.position.y = 3.05;
        addBoxMesh(pg, 1.72, 0.12, 0.12, 0, 1.85, 0, ironMat, geos);
        const bucket = new THREE.Mesh(barrelGeo, crateWoodMat);
        bucket.scale.set(0.55, 0.42, 0.55);
        bucket.position.set(0, 1.28, 0);
        pg.add(ring, water, pL, pR, roof, bucket);
      } else if (dp.kind === 'articlesBoard') {
        // Civic Charter & "Articles of the Free Commune" Covered Noticeboard (rough timber + stone footings + parchment broadsides)
        addBoxMesh(pg, 2.08, 0.24, 0.62, 0, 0.12, 0, roughLimestoneMat, geos);
        addBoxMesh(pg, 0.16, 2.55, 0.16, -0.88, 1.38, 0, roughTimberMat, geos);
        addBoxMesh(pg, 0.16, 2.55, 0.16, 0.88, 1.38, 0, roughTimberMat, geos);
        addBoxMesh(pg, 1.74, 1.18, 0.12, 0, 1.64, 0, plankMat, geos);
        // Pitched shingle awning roof
        const rFront = addBoxMesh(pg, 2.24, 0.1, 0.68, 0, 2.66, 0.18, wellRoofMat, geos);
        rFront.rotation.x = 0.34;
        const rBack = addBoxMesh(pg, 2.24, 0.1, 0.68, 0, 2.66, -0.18, wellRoofMat, geos);
        rBack.rotation.x = -0.34;
        // Three pinned parchment edicts with crimson wax seals on both faces
        for (const side of [-1, 1]) {
          addBoxMesh(pg, 0.42, 0.56, 0.03, -0.48, 1.7, side * 0.075, roughParchmentMat, geos);
          addBoxMesh(pg, 0.46, 0.64, 0.03, 0.04, 1.66, side * 0.075, roughParchmentMat, geos);
          addBoxMesh(pg, 0.38, 0.48, 0.03, 0.54, 1.72, side * 0.075, roughParchmentMat, geos);
          addBoxMesh(pg, 0.1, 0.1, 0.04, 0.04, 1.44, side * 0.088, roughCrimsonMat, geos);
        }
        // Hanging inspection lantern off right post
        addBoxMesh(pg, 0.45, 0.08, 0.08, 1.1, 2.38, 0, roughRustedIronMat, geos);
        addBoxMesh(pg, 0.22, 0.3, 0.22, 1.26, 2.15, 0, flameGlowMat, geos);
      } else if (dp.kind === 'customsBooth') {
        // Gatehouse Quarantine & Customs Inspection Booth (weathered slatted cabin, hatch shelf, green-amber lantern & iron trunk)
        addBoxMesh(pg, 2.2, 0.22, 1.78, 0, 0.11, 0, roughLimestoneMat, geos);
        // Lower counter body & corner posts
        addBoxMesh(pg, 2.02, 1.12, 1.62, 0, 0.78, 0, roughTimberMat, geos);
        for (const sx of [-0.94, 0.94]) {
          for (const sz of [-0.74, 0.74]) {
            addBoxMesh(pg, 0.14, 1.6, 0.14, sx, 2.08, sz, roughTimberMat, geos);
          }
        }
        // Back & side upper walls leaving front inspection hatch open
        addBoxMesh(pg, 2.02, 1.38, 0.14, 0, 2.0, -0.74, roughTimberMat, geos);
        addBoxMesh(pg, 0.14, 1.38, 1.5, -0.94, 2.0, 0, roughTimberMat, geos);
        addBoxMesh(pg, 0.14, 1.38, 1.5, 0.94, 2.0, 0, roughTimberMat, geos);
        // Inspection counter ledge + open brass ledger + red quarantine placard
        addBoxMesh(pg, 2.14, 0.12, 0.42, 0, 1.38, 0.82, plankMat, geos);
        addBoxMesh(pg, 0.48, 0.08, 0.34, -0.34, 1.48, 0.82, roughParchmentMat, geos);
        addBoxMesh(pg, 0.56, 0.34, 0.05, 0.42, 0.92, 0.84, roughCrimsonMat, geos);
        // Slanted rusted-iron roof + eaves overhang
        const cRoof = addBoxMesh(pg, 2.48, 0.14, 2.26, 0, 2.94, 0.08, roughRustedIronMat, geos);
        cRoof.rotation.x = 0.16;
        // Customs inspection lamp hanging above counter
        addBoxMesh(pg, 0.08, 0.36, 0.08, 0.68, 2.66, 0.86, roughRustedIronMat, geos);
        addBoxMesh(pg, 0.24, 0.32, 0.24, 0.68, 2.38, 0.86, customsLampGlowMat, geos);
      } else if (dp.kind === 'skyStairs') {
        // Cities of the Red Night: "Only the stairs remain going up into the blue sky."
        addBoxMesh(pg, 1.72, 0.18, 2.95, 0, 0.09, 0, roughLimestoneMat, geos);
        for (let s = 0; s < 9; s++) {
          const stepH = 0.28 * (s + 1);
          const sz = -1.2 + s * 0.3;
          addBoxMesh(pg, 1.44, stepH, 0.32, 0, stepH * 0.5 + 0.16, sz, roughLimestoneMat, geos);
        }
        // Broken limestone cheek-walls flanking the lower half
        addBoxMesh(pg, 0.18, 1.15, 1.4, -0.78, 0.72, -0.45, wellStoneMat, geos);
        addBoxMesh(pg, 0.18, 1.45, 1.1, 0.78, 0.88, -0.25, wellStoneMat, geos);
        // Stark rusted iron threshold doorway standing at the top step framing empty sky!
        addBoxMesh(pg, 0.14, 1.85, 0.14, -0.68, 3.52, 1.24, roughRustedIronMat, geos);
        addBoxMesh(pg, 0.14, 1.85, 0.14, 0.68, 3.52, 1.24, roughRustedIronMat, geos);
        addBoxMesh(pg, 1.54, 0.16, 0.18, 0, 4.46, 1.24, roughRustedIronMat, geos);
      } else if (dp.kind === 'windWheel') {
        // Off-kilter Timber Tripod & Painted Canvas Signal Wind-Wheel (rotates unevenly in updateTown!)
        addBoxMesh(pg, 0.84, 0.2, 0.84, 0, 0.1, 0, roughLimestoneMat, geos);
        for (let l = 0; l < 3; l++) {
          const ang = (l / 3) * Math.PI * 2;
          const leg = new THREE.Mesh(tripodLegGeo, roughTimberMat);
          leg.position.set(Math.cos(ang) * 0.34, 0.82, Math.sin(ang) * 0.34);
          leg.rotation.set(Math.sin(ang) * 0.34, 0, -Math.cos(ang) * 0.34);
          pg.add(leg);
        }
        addBoxMesh(pg, 0.16, 3.65, 0.16, 0, 2.02, 0, roughTimberMat, geos);
        addBoxMesh(pg, 0.28, 0.24, 0.28, 0, 3.72, 0, roughBrassMat, geos);
        const rotor = new THREE.Group();
        rotor.position.set(0, 3.72, 0.24);
        const hubGeo = registerGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8));
        hubGeo.rotateX(Math.PI * 0.5);
        rotor.add(new THREE.Mesh(hubGeo, roughBrassMat));
        for (let v = 0; v < 6; v++) {
          const armGroup = new THREE.Group();
          armGroup.rotation.z = (v / 6) * Math.PI * 2;
          addBoxMesh(armGroup, 0.06, 1.05, 0.06, 0, 0.52, 0, roughTimberMat, geos);
          const vane = addBoxMesh(
            armGroup,
            0.34,
            0.66,
            0.04,
            0.16,
            0.74,
            0.03,
            v % 2 === 0 ? roughParchmentMat : roughCrimsonMat,
            geos,
          );
          vane.rotation.y = 0.26;
          rotor.add(armGroup);
        }
        pg.add(rotor);
        windWheels.push({ obj: rotor, phase: dpi * 1.37, speed: 0.55 + (dp.variant % 3) * 0.22 });
      } else if (dp.kind === 'marbleSnail') {
        // Surreal Courtyard Plinth: Giant Carved Limestone Snail OR Archaic Verdigris Eye-Idol
        addBoxMesh(pg, 1.86, 0.32, 1.86, 0, 0.16, 0, wellStoneMat, geos);
        addBoxMesh(pg, 1.42, 0.62, 1.42, 0, 0.62, 0, roughLimestoneMat, geos);
        if (dp.variant % 2 === 0) {
          // Sculpted giant limestone snail coiled atop the plinth
          addBoxMesh(pg, 0.56, 0.24, 1.18, 0, 1.04, 0.04, roughLimestoneMat, geos);
          const outerShell = new THREE.Mesh(snailShellOuterGeo, roughLimestoneMat);
          outerShell.position.set(0, 1.46, -0.1);
          outerShell.rotation.y = Math.PI * 0.5;
          const innerShell = new THREE.Mesh(snailShellInnerGeo, wellStoneMat);
          innerShell.position.set(0, 1.46, -0.1);
          innerShell.rotation.y = Math.PI * 0.5;
          const stalkL = new THREE.Mesh(stalkGeo, roughLimestoneMat);
          stalkL.position.set(-0.14, 1.34, 0.56);
          stalkL.rotation.set(0.32, 0, 0.16);
          const stalkR = new THREE.Mesh(stalkGeo, roughLimestoneMat);
          stalkR.position.set(0.14, 1.34, 0.56);
          stalkR.rotation.set(0.32, 0, -0.16);
          pg.add(outerShell, innerShell, stalkL, stalkR);
        } else {
          // Archaic verdigris bronze hollow mask / eye-idol plinth
          addBoxMesh(pg, 0.78, 1.18, 0.42, 0, 1.52, 0, roughVerdigrisMat, geos);
          addBoxMesh(pg, 0.54, 0.22, 0.48, 0, 1.72, 0, roughBrassMat, geos);
          addBoxMesh(pg, 0.2, 0.2, 0.52, 0, 1.72, 0, roughRustedIronMat, geos);
          addBoxMesh(pg, 0.92, 0.18, 0.52, 0, 2.16, 0, roughBrassMat, geos);
        }
      } else if (dp.kind === 'stageFacade') {
        // Port Roger Trompe-l'oeil Painted Mirage False-Front Screen (ornate facade front, raw braced timber props behind!)
        addBoxMesh(pg, 3.1, 3.45, 0.16, 0, 1.72, 0, roughMiragePlasterMat, geos);
        addBoxMesh(pg, 3.24, 0.24, 0.24, 0, 3.48, 0, roughTimberMat, geos);
        // Front painted faux archway, shutters & bamboo-green foliage trim
        addBoxMesh(pg, 0.98, 2.05, 0.06, 0, 1.04, 0.1, roughBambooPaintMat, geos);
        addBoxMesh(pg, 0.48, 0.72, 0.06, -0.96, 2.18, 0.1, roughBambooPaintMat, geos);
        addBoxMesh(pg, 0.48, 0.72, 0.06, 0.96, 2.18, 0.1, roughBambooPaintMat, geos);
        addBoxMesh(pg, 0.34, 0.52, 0.08, -0.96, 2.18, 0.11, roughParchmentMat, geos);
        addBoxMesh(pg, 0.34, 0.52, 0.08, 0.96, 2.18, 0.11, roughParchmentMat, geos);
        // Backstage raw diagonal wooden braces & sandbag weights revealing the stage-set illusion!
        for (const sx of [-1.05, 1.05]) {
          const brace = addBoxMesh(pg, 0.14, 2.5, 0.14, sx, 1.12, -0.68, roughTimberMat, geos);
          brace.rotation.x = 0.52;
          addBoxMesh(pg, 0.44, 0.22, 0.52, sx, 0.11, -1.16, sackClothMat, geos);
        }
      } else if (dp.kind === 'ironCargo') {
        // Magnetized Iron Quarantine Trunks + Brass Surveyor Theodolite Tripod aimed at the sky!
        addBoxMesh(pg, 1.12, 0.62, 0.68, -0.26, 0.31, 0.08, roughRustedIronMat, geos);
        addBoxMesh(pg, 1.16, 0.08, 0.72, -0.26, 0.58, 0.08, roughBrassMat, geos);
        addBoxMesh(pg, 0.18, 0.18, 0.06, -0.26, 0.34, 0.44, roughCrimsonMat, geos);
        const topTrunk = addBoxMesh(pg, 0.88, 0.48, 0.56, -0.2, 0.86, 0.04, roughRustedIronMat, geos);
        topTrunk.rotation.y = 0.18;
        // Companion brass survey tripod
        for (let l = 0; l < 3; l++) {
          const ang = (l / 3) * Math.PI * 2;
          const leg = new THREE.Mesh(tripodLegGeo, roughTimberMat);
          leg.position.set(0.68 + Math.cos(ang) * 0.28, 0.76, -0.1 + Math.sin(ang) * 0.28);
          leg.rotation.set(Math.sin(ang) * 0.34, 0, -Math.cos(ang) * 0.34);
          pg.add(leg);
        }
        const scopeGeo = registerGeo(new THREE.CylinderGeometry(0.08, 0.11, 0.56, 7));
        scopeGeo.rotateX(Math.PI * 0.34);
        const scope = new THREE.Mesh(scopeGeo, roughBrassMat);
        scope.position.set(0.68, 1.66, -0.1);
        const prism = addBoxMesh(pg, 0.16, 0.16, 0.16, 0.68, 1.78, 0.16, cyanPrismGlowMat, geos);
        prism.rotation.y = Math.PI * 0.25;
        pg.add(scope);
      } else if (dp.kind === 'rainCistern') {
        // Covered Stone Rainwater Cistern bound in iron hoops + verdigris copper dome + drainage grate
        const body = new THREE.Mesh(cisternBodyGeo, wellStoneMat);
        body.position.y = 0.59;
        const dome = new THREE.Mesh(cisternDomeGeo, roughVerdigrisMat);
        dome.position.y = 1.42;
        const h1 = new THREE.Mesh(cisternHoopGeo, roughRustedIronMat);
        h1.position.y = 0.38;
        const h2 = new THREE.Mesh(cisternHoopGeo, roughRustedIronMat);
        h2.position.y = 0.92;
        // Side overflow brass spout & recessed stone drainage grate
        addBoxMesh(pg, 0.16, 0.14, 0.44, 0, 0.78, 1.12, roughBrassMat, geos);
        addBoxMesh(pg, 0.76, 0.08, 0.76, 0, 0.04, 1.38, roughRustedIronMat, geos);
        pg.add(body, dome, h1, h2);
      } else {
        // signpost — timber crossroads post with dual angled wooden arrow boards
        addBoxMesh(pg, 0.46, 0.3, 0.46, 0, 0.15, 0, wellStoneMat, geos);
        addBoxMesh(pg, 0.16, 2.7, 0.16, 0, 1.45, 0, plankMat, geos);
        const b1 = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.18, 0.26, 0.08)), crateWoodMat);
        b1.position.set(0.32, 2.38, 0.06);
        b1.rotation.y = 0.24;
        const b2 = new THREE.Mesh(registerGeo(new THREE.BoxGeometry(1.06, 0.26, 0.08)), crateWoodMat);
        b2.position.set(-0.28, 2.02, -0.06);
        b2.rotation.y = -0.35;
        pg.add(b1, b2);
      }
      group.add(pg);
    }
  }

  // 7b. Town Graveyard: stone-fenced churchyard plot with weathered headstones, crosses & obelisks!
  if (town.graves && town.graves.length > 0) {
    const graveStoneMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.townStoneWall, color: 0x9aa09c }),
    );
    const graveDarkMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.townStoneWall, color: 0x656b68 }),
    );
    const moundMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.forestFloorColor, color: 0x52634b }),
    );

    if (town.graveyardBounds) {
      const { minX, maxX, minZ, maxZ } = town.graveyardBounds;
      const wSpan = maxX - minX;
      const dSpan = maxZ - minZ;
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      // Low mossy stone churchyard border (wide open entrance on South side)
      addBoxMesh(group, wSpan, 0.72, 0.34, cx, 0.36, minZ, graveDarkMat, geos);
      addBoxMesh(group, 0.34, 0.72, dSpan, minX, 0.36, cz, graveDarkMat, geos);
      addBoxMesh(group, 0.34, 0.72, dSpan, maxX, 0.36, cz, graveDarkMat, geos);
      const sideSeg = Math.max(0.8, wSpan * 0.32);
      addBoxMesh(group, sideSeg, 0.72, 0.34, minX + sideSeg * 0.5, 0.36, maxZ, graveDarkMat, geos);
      addBoxMesh(group, sideSeg, 0.72, 0.34, maxX - sideSeg * 0.5, 0.36, maxZ, graveDarkMat, geos);
      // Gate pillars at graveyard entrance
      addBoxMesh(group, 0.55, 1.5, 0.55, minX + sideSeg, 0.75, maxZ, graveStoneMat, geos);
      addBoxMesh(group, 0.55, 1.5, 0.55, maxX - sideSeg, 0.75, maxZ, graveStoneMat, geos);
    }

    for (const g of town.graves) {
      // Mossy earth burial mound in front of stone
      addBoxMesh(group, 0.95, 0.14, 1.45, g.x, 0.07, g.z + 0.55, moundMat, geos);
      if (g.style === 'cross') {
        addBoxMesh(group, 0.62, 0.24, 0.54, g.x, 0.12, g.z, graveDarkMat, geos);
        addBoxMesh(group, 0.22, 1.52, 0.18, g.x, 0.88, g.z, graveStoneMat, geos);
        addBoxMesh(group, 0.86, 0.2, 0.18, g.x, 1.24, g.z, graveStoneMat, geos);
      } else if (g.style === 'obelisk') {
        addBoxMesh(group, 0.72, 0.28, 0.72, g.x, 0.14, g.z, graveDarkMat, geos);
        addBoxMesh(group, 0.44, 1.55, 0.44, g.x, 1.02, g.z, graveStoneMat, geos);
        const capGeo = registerGeo(new THREE.ConeGeometry(0.32, 0.45, 4));
        capGeo.rotateY(Math.PI / 4);
        const cap = new THREE.Mesh(capGeo, graveStoneMat);
        cap.position.set(g.x, 2.02, g.z);
        cap.frustumCulled = false;
        group.add(cap);
      } else {
        // Classic arched stone headstone
        addBoxMesh(group, 0.86, 0.22, 0.46, g.x, 0.11, g.z, graveDarkMat, geos);
        addBoxMesh(group, 0.72, 1.15, 0.22, g.x, 0.78, g.z, graveStoneMat, geos);
        addBoxMesh(group, 0.52, 0.24, 0.22, g.x, 1.44, g.z, graveStoneMat, geos);
      }
    }
  }

  // 8. Forged-Iron Gallows-Arm Gothic Street Lantern Stanchions + Overhead Catenary Cables!
  if (town.lanterns.length > 0) {
    const basePlinthGeo = registerGeo(new THREE.CylinderGeometry(0.22, 0.28, 0.48, 6));
    const postGeo = registerGeo(new THREE.CylinderGeometry(0.07, 0.11, 3.65, 6));
    const armGeo = registerGeo(new THREE.BoxGeometry(0.68, 0.08, 0.08));
    const capGeo = registerGeo(new THREE.ConeGeometry(0.28, 0.26, 6));
    const bottomCupGeo = registerGeo(new THREE.ConeGeometry(0.18, 0.18, 6));
    bottomCupGeo.rotateX(Math.PI);
    const bulbGeo = registerGeo(new THREE.CylinderGeometry(0.19, 0.13, 0.42, 6));
    const cageGeo = registerGeo(new THREE.CylinderGeometry(0.22, 0.16, 0.44, 6, 1, true));
    const postMat = registerMat(
      new THREE.MeshLambertMaterial({ map: textures.roughIron, color: 0x525a64 }),
    );
    const cageMat = registerMat(
      new THREE.MeshBasicMaterial({ color: 0x262b32, wireframe: true }),
    );
    const bulbMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xf4d89a }));

    const plinthInst = new THREE.InstancedMesh(basePlinthGeo, roughLimestoneMat, town.lanterns.length);
    const postInst = new THREE.InstancedMesh(postGeo, postMat, town.lanterns.length);
    const armInst = new THREE.InstancedMesh(armGeo, postMat, town.lanterns.length);
    const capInst = new THREE.InstancedMesh(capGeo, postMat, town.lanterns.length);
    const bottomCupInst = new THREE.InstancedMesh(bottomCupGeo, postMat, town.lanterns.length);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, town.lanterns.length);
    const cageInst = new THREE.InstancedMesh(cageGeo, cageMat, town.lanterns.length);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < town.lanterns.length; i++) {
      const l = town.lanterns[i];
      const angToPlaza = Math.atan2(town.plazaCenter.z - l.z, town.plazaCenter.x - l.x);
      const offX = Math.cos(angToPlaza) * 0.34;
      const offZ = Math.sin(angToPlaza) * 0.34;

      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(l.x, 0.24, l.z);
      dummy.updateMatrix();
      plinthInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(l.x, 2.02, l.z);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(l.x + offX * 0.5, 3.74, l.z + offZ * 0.5);
      dummy.rotation.set(0, -angToPlaza, 0);
      dummy.updateMatrix();
      armInst.setMatrixAt(i, dummy.matrix);

      dummy.rotation.set(0, 0, 0);
      dummy.position.set(l.x + offX, 3.66, l.z + offZ);
      dummy.updateMatrix();
      capInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(l.x + offX, 3.36, l.z + offZ);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(i, dummy.matrix);
      cageInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(l.x + offX, 3.08, l.z + offZ);
      dummy.updateMatrix();
      bottomCupInst.setMatrixAt(i, dummy.matrix);
    }
    for (const inst of [plinthInst, postInst, armInst, capInst, bottomCupInst, bulbInst, cageInst]) {
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      group.add(inst);
    }

    // String sagging overhead iron lantern/telegraph cables between nearby pairs of avenue lanterns
    const cablePaired = new Set<number>();
    let cablesBuilt = 0;
    for (let i = 0; i < town.lanterns.length && cablesBuilt < 10; i++) {
      if (cablePaired.has(i)) continue;
      let bestJ = -1;
      let bestDist = 17.5;
      for (let j = i + 1; j < town.lanterns.length; j++) {
        if (cablePaired.has(j)) continue;
        const d = Math.hypot(town.lanterns[i].x - town.lanterns[j].x, town.lanterns[i].z - town.lanterns[j].z);
        if (d > 5.0 && d < bestDist) {
          bestDist = d;
          bestJ = j;
        }
      }
      if (bestJ >= 0) {
        cablePaired.add(i);
        cablePaired.add(bestJ);
        cablesBuilt++;
        const a = town.lanterns[i];
        const b = town.lanterns[bestJ];
        const segs = 5;
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs;
          const t1 = (s + 1) / segs;
          const x0 = a.x + (b.x - a.x) * t0;
          const z0 = a.z + (b.z - a.z) * t0;
          const y0 = 3.78 - Math.sin(t0 * Math.PI) * 0.64;
          const x1 = a.x + (b.x - a.x) * t1;
          const z1 = a.z + (b.z - a.z) * t1;
          const y1 = 3.78 - Math.sin(t1 * Math.PI) * 0.64;
          const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
          const wireGeo = registerGeo(new THREE.BoxGeometry(0.068, 0.068, len + 0.04));
          const wire = new THREE.Mesh(wireGeo, roughRustedIronMat);
          wire.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
          wire.lookAt(x1, y1, z1);
          wire.frustumCulled = false;
          group.add(wire);
        }
        // Forged iron hood & glowing mid-cable signal lantern hanging over the street
        const mx = (a.x + b.x) * 0.5;
        const mz = (a.z + b.z) * 0.5;
        addBoxMesh(group, 0.34, 0.12, 0.34, mx, 3.12, mz, roughRustedIronMat, geos);
        addBoxMesh(group, 0.24, 0.36, 0.24, mx, 2.88, mz, cablesBuilt % 2 === 0 ? roughCrimsonMat : bulbMat, geos);
      }
    }
  }

  // 9. Lively Town Atmosphere: Market Stalls, Crackling Plaza Braziers, Swaying Pennants & Circling Sky Ravens!
  const townFlames: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  const swayingFlags: { obj: THREE.Object3D; phase: number; baseRotZ: number }[] = [];
  const skyRavens: {
    group: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    radius: number;
    height: number;
    speed: number;
    phase: number;
    dir: number;
  }[] = [];

  const stallWoodMat = registerMat(
    new THREE.MeshLambertMaterial({ map: textures.roughPlank, color: 0x9c7b58 }),
  );
  const awningA = registerMat(
    new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: 0x6f2d28, side: THREE.DoubleSide }),
  );
  const awningB = registerMat(
    new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: 0x455849, side: THREE.DoubleSide }),
  );
  const awningC = registerMat(
    new THREE.MeshLambertMaterial({ map: textures.roughCloth, color: 0x6b5c3e, side: THREE.DoubleSide }),
  );
  const wareGoodsMat = registerMat(
    new THREE.MeshLambertMaterial({ map: textures.roughCrateWood, color: 0xc29e68 }),
  );
  const brazierFlameMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xe68436 }));
  const brazierCoreMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xffe08a }));
  const ravenMat = registerMat(new THREE.MeshLambertMaterial({ color: 0x16181c, flatShading: true }));

  const plazaCenterX = town.plazaCenter.x;
  const plazaCenterZ = town.plazaCenter.z;

  // Check that a spot doesn't overlap any building footprint or door threshold
  const isClearForPlazaProp = (x: number, z: number, pad = 2.6): boolean => {
    for (const b of town.buildings) {
      if (
        Math.abs(x - b.x) < b.w * 0.5 + pad &&
        Math.abs(z - b.z) < b.d * 0.5 + pad
      ) {
        return false;
      }
      if (Math.hypot(x - b.doorX, z - b.doorZ) < pad + 1.4) return false;
    }
    if (town.playerSpawn && Math.hypot(x - town.playerSpawn.x, z - town.playerSpawn.z) < 4.5) return false;
    return true;
  };

  // Render medieval market stalls directly from town.marketStalls so visuals & solid colliders match 1:1
  const awningMats = [awningA, awningB, awningC];
  const resolvedStalls =
    town.marketStalls ??
    (
      [
        [plazaCenterX - 7.5, plazaCenterZ - 7.5, Math.PI * 0.25],
        [plazaCenterX + 7.5, plazaCenterZ - 7.5, -Math.PI * 0.25],
        [plazaCenterX - 7.5, plazaCenterZ + 7.5, Math.PI * 0.75],
        [plazaCenterX + 7.5, plazaCenterZ + 7.5, -Math.PI * 0.75],
      ] as [number, number, number][]
    )
      .filter(([sx, sz]) => isClearForPlazaProp(sx, sz, 2.2))
      .slice(0, 3)
      .map(([x, z, rotY], variant) => ({ x, z, rotY, variant }));

  resolvedStalls.forEach((st, si) => {
    const stall = new THREE.Group();
    stall.position.set(st.x, 0, st.z);
    stall.rotation.y = st.rotY;
    // Wooden counter & 4 corner awning posts
    addBoxMesh(stall, 2.5, 0.92, 0.95, 0, 0.46, 0, stallWoodMat, geos);
    addBoxMesh(stall, 2.66, 0.1, 1.12, 0, 0.96, 0, wareGoodsMat, geos);
    for (const px of [-1.18, 1.18]) {
      for (const pz of [-0.46, 0.46]) {
        addBoxMesh(stall, 0.12, 2.45, 0.12, px, 1.22, pz, stallWoodMat, geos);
      }
    }
    // Sloped weathered striped cloth awning canopy
    const canopy = addBoxMesh(stall, 2.86, 0.08, 1.68, 0, 2.48, 0.08, awningMats[st.variant % awningMats.length], geos);
    canopy.rotation.x = 0.22;
    // Stacked wares on counter (crates, bread/cloth rolls, glowing amber lantern)
    addBoxMesh(stall, 0.54, 0.36, 0.44, -0.78, 1.18, 0, wareGoodsMat, geos);
    addBoxMesh(stall, 0.46, 0.28, 0.42, -0.1, 1.14, 0.06, awningMats[(st.variant + 1) % awningMats.length], geos);
    addBoxMesh(stall, 0.36, 0.34, 0.36, 0.56, 1.17, -0.04, wareGoodsMat, geos);
    const lGlow = addBoxMesh(stall, 0.18, 0.24, 0.18, 1.05, 1.18, 0.12, brazierCoreMat, geos);
    townFlames.push({ mesh: lGlow, baseY: 1.18, phase: si * 1.9 });
    group.add(stall);
  });

  // Crackling forged-iron street fire-braziers flanking the town plaza with flickering flames
  const brazierBowlGeo = registerGeo(new THREE.CylinderGeometry(0.46, 0.26, 0.42, 7));
  const brazierLegGeo = registerGeo(new THREE.CylinderGeometry(0.1, 0.14, 1.05, 6));
  const flameOctGeo = registerGeo(new THREE.OctahedronGeometry(0.28, 0));
  const resolvedBraziers =
    town.braziers ??
    (
      [
        [plazaCenterX - 5.2, plazaCenterZ],
        [plazaCenterX + 5.2, plazaCenterZ],
        [plazaCenterX, plazaCenterZ - 5.2],
        [plazaCenterX, plazaCenterZ + 5.2],
      ] as [number, number][]
    )
      .filter(([bx, bz]) => isClearForPlazaProp(bx, bz, 1.2))
      .map(([x, z]) => ({ x, z }));

  resolvedBraziers.forEach(({ x: bx, z: bz }, bi) => {
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    const leg = new THREE.Mesh(brazierLegGeo, ironMat);
    leg.position.y = 0.52;
    const bowl = new THREE.Mesh(brazierBowlGeo, ironMat);
    bowl.position.y = 1.16;
    const fl = new THREE.Mesh(flameOctGeo, brazierFlameMat);
    fl.position.y = 1.54;
    const core = new THREE.Mesh(flameOctGeo, brazierCoreMat);
    core.scale.setScalar(0.55);
    core.position.y = 1.48;
    bg.add(leg, bowl, fl, core);
    group.add(bg);
    townFlames.push({ mesh: fl, baseY: 1.54, phase: bi * 1.7 + 0.4 });
  });

  // Tall weathered town banner poles near lanterns with gently swaying cloth pennants
  const flagPoleGeo = registerGeo(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 5));
  const flagClothGeo = registerGeo(new THREE.BoxGeometry(0.06, 1.55, 0.68));
  flagClothGeo.translate(0, -0.78, 0);
  const lanternFlagStep = Math.max(1, Math.floor(town.lanterns.length / 6));
  for (let i = 0; i < town.lanterns.length; i += lanternFlagStep) {
    const l = town.lanterns[i];
    const pole = new THREE.Mesh(flagPoleGeo, ironMat);
    pole.position.set(l.x + 0.55, 2.3, l.z);
    const flag = new THREE.Mesh(flagClothGeo, i % 2 === 0 ? awningA : awningB);
    flag.position.set(l.x + 0.55, 4.38, l.z + 0.36);
    flag.frustumCulled = false;
    group.add(pole, flag);
    swayingFlags.push({ obj: flag, phase: i * 1.1, baseRotZ: 0 });
  }

  // Circling dark PS1 ravens high above the town rooftops (iconic dreary King's Field sky life!)
  const bodyGeo = registerGeo(new THREE.BoxGeometry(0.16, 0.12, 0.48));
  const wingGeo = registerGeo(new THREE.BoxGeometry(0.54, 0.04, 0.24));
  const wingLGeo = wingGeo.clone();
  wingLGeo.translate(-0.27, 0, 0);
  const wingRGeo = wingGeo.clone();
  wingRGeo.translate(0.27, 0, 0);
  geos.push(wingLGeo, wingRGeo);
  for (let ri = 0; ri < 6; ri++) {
    const rg = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, ravenMat);
    const wingL = new THREE.Mesh(wingLGeo, ravenMat);
    const wingR = new THREE.Mesh(wingRGeo, ravenMat);
    rg.add(body, wingL, wingR);
    group.add(rg);
    skyRavens.push({
      group: rg,
      wingL,
      wingR,
      radius: 11 + (ri % 3) * 6.5,
      height: 11.5 + (ri % 4) * 2.2,
      speed: 0.24 + (ri % 3) * 0.07,
      phase: ri * 1.15,
      dir: ri % 2 === 0 ? 1 : -1,
    });
  }

  const updateTown = (timeSec: number) => {
    for (const fl of townFlames) {
      const f = 0.85 + Math.sin(timeSec * 8.4 + fl.phase) * 0.16 + Math.cos(timeSec * 14.2 + fl.phase) * 0.08;
      fl.mesh.scale.set(f * 0.92, f * 1.25, f * 0.92);
      fl.mesh.rotation.y = timeSec * 1.8 + fl.phase;
    }
    for (const sf of swayingFlags) {
      sf.obj.rotation.z = sf.baseRotZ + Math.sin(timeSec * 2.1 + sf.phase) * 0.14;
      sf.obj.rotation.x = Math.cos(timeSec * 1.6 + sf.phase) * 0.08;
    }
    for (const ww of windWheels) {
      // Eccentric uneven Red Night breeze rotation
      ww.obj.rotation.z = timeSec * ww.speed + Math.sin(timeSec * 0.7 + ww.phase) * 0.45;
    }
    for (const rv of skyRavens) {
      const ang = timeSec * rv.speed * rv.dir + rv.phase;
      const rx = plazaCenterX + Math.cos(ang) * rv.radius;
      const rz = plazaCenterZ + Math.sin(ang) * rv.radius;
      const ry = rv.height + Math.sin(timeSec * 0.9 + rv.phase) * 0.75;
      rv.group.position.set(rx, ry, rz);
      rv.group.rotation.y = -ang + (rv.dir > 0 ? 0 : Math.PI);
      const flap = Math.sin(timeSec * 6.2 + rv.phase * 3) * 0.48;
      rv.wingL.rotation.z = flap;
      rv.wingR.rotation.z = -flap;
    }
  };

  return {
    group,
    update: updateTown,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
