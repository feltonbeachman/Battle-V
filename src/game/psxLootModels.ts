import * as THREE from 'three';
import { getItemDef } from './content';
import {
  buildUniqueBodyArmor3D,
  buildUniqueHeadgear3D,
  buildUniqueShield3D,
  buildUniqueWeapon3D,
} from './gearModels3d';
import { getSharedRoughTextures } from './roughTextures';
import type { ItemDef, ProjectileKind } from './types';

export interface PsxLoot3DModel {
  group: THREE.Group;
  glowMesh: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  haloSprite?: THREE.Sprite;
  accentHex: number;
  dispose: () => void;
}

let cachedLootGlowSpriteTex: THREE.CanvasTexture | null = null;

export function getLootGlowSpriteTexture(): THREE.CanvasTexture | null {
  if (cachedLootGlowSpriteTex) return cachedLootGlowSpriteTex;
  if (typeof document === 'undefined') return null;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.78)');
  grad.addColorStop(0.52, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(0.82, 'rgba(255, 255, 255, 0.06)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedLootGlowSpriteTex = tex;
  return tex;
}

function resolveGlowColor(def: ItemDef | null | undefined): THREE.Color {
  if (!def) return new THREE.Color(0xbce4ff);

  // Give weapons & armour with neutral/grey/brown material tints an unmistakable luminous glow hue
  if (def.category === 'weapon' || def.category === 'armour') {
    if (def.isArtifact || def.rarity === 'legendary') return new THREE.Color(0xffe67a);
    if (def.rarity === 'epic') return new THREE.Color(0xdf9cff);
    if (def.element === 'fire') return new THREE.Color(0xff9a44);
    if (def.element === 'frost') return new THREE.Color(0x7eeaff);
    if (def.element === 'venom') return new THREE.Color(0x74f59a);
    if (def.element === 'arcane' || def.element === 'shadow') return new THREE.Color(0xd596ff);
    if (def.element === 'shock') return new THREE.Color(0xfff08a);
  }

  const raw = new THREE.Color(def.color || '#a8d4ff');
  const hsl = { h: 0, s: 0, l: 0 };
  raw.getHSL(hsl);

  // Desaturated iron/steel/leather tones get a bright moonlit ice-gold pickup glow so they pop & bloom
  if ((def.category === 'weapon' || def.category === 'armour') && hsl.s < 0.28) {
    return new THREE.Color(def.rarity === 'rare' ? 0x9ce2ff : 0xcce8ff);
  }

  // Lift lightness high enough to cross the bloom threshold cleanly in dark King's Field corridors
  const liftedL = Math.max(0.68, Math.min(0.84, hsl.l + 0.22));
  const liftedS = Math.max(0.52, Math.min(0.94, hsl.s + 0.14));
  return new THREE.Color().setHSL(hsl.h, liftedS, liftedL);
}

/**
 * Gear models built by gearModels3d.ts use physically-shaded MeshStandardMaterials
 * (often high-metalness / low-emissive), which render dark on dungeon floors without an
 * environment map and fall below UnrealBloomPass's threshold. Boost their emissive above
 * linear 1.0 and strip metalness on floor-pickup instances so weapons, shields, helmets,
 * and armour visibly glow and bloom just like potions and scrolls.
 */
function applyFloorLootGlow(
  group: THREE.Object3D,
  glowColor: THREE.Color,
  isArtifact: boolean,
): void {
  const white = new THREE.Color(0xffffff);
  const brightEmissive = glowColor.clone().lerp(white, isArtifact ? 0.34 : 0.26);
  const targetEmissiveIntensity = isArtifact ? 1.85 : 1.45;
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (m instanceof THREE.MeshStandardMaterial) {
        m.metalness = 0.02;
        m.roughness = 0.48;
        m.color.lerp(white, 0.28).lerp(glowColor, 0.3);
        m.emissive.copy(brightEmissive);
        m.emissiveIntensity = Math.max(m.emissiveIntensity, targetEmissiveIntensity);
        m.needsUpdate = true;
      } else if (m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshPhongMaterial) {
        m.color.lerp(white, 0.25).lerp(glowColor, 0.28);
        m.emissive.copy(brightEmissive);
        m.emissiveIntensity = Math.max(m.emissiveIntensity, targetEmissiveIntensity);
        m.needsUpdate = true;
      }
    }
  });
}

/**
 * Builds a chunky, unmistakable King's Field PS1 glowing 3D pickup model for any item
 * (potions, weapons, shields, armour, scrolls, grimoires, wands, rings, amulets, ammo, relics).
 * Replaces legacy 2D sprite ground loot billboards across dungeons & overworld.
 */
export function buildPsxLoot3DModel(itemId: string): PsxLoot3DModel {
  const def = getItemDef(itemId);
  const cat = def?.category ?? 'potion';
  const glowColor = resolveGlowColor(def);
  const accentHex = glowColor.getHex();
  const isArtifact = Boolean(def?.isArtifact || def?.rarity === 'legendary' || def?.rarity === 'epic');

  const root = new THREE.Group();
  const itemGroup = new THREE.Group();
  itemGroup.position.y = 0.62;
  root.add(itemGroup);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const childDisposers: Array<() => void> = [];

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    parent: THREE.Object3D = itemGroup,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };

  // Shared PS1 low-poly rough-textured self-lit materials (always luminous & blooming in dark dungeon corners)
  const roughSteelMap = getSharedRoughTextures('roughSteel').map;
  const roughBronzeMap = getSharedRoughTextures('agedBronze').map;
  const roughWoodMap = getSharedRoughTextures('roughWood').map;
  const roughLeatherMap = getSharedRoughTextures('roughLeather').map;
  const roughClothMap = getSharedRoughTextures('roughCloth').map;

  const primaryGlowMat = regMat(
    new THREE.MeshLambertMaterial({
      map: roughClothMap,
      color: glowColor,
      emissive: glowColor,
      emissiveIntensity: isArtifact ? 1.35 : 1.12,
      flatShading: true,
    }),
  );
  const steelMat = regMat(
    new THREE.MeshLambertMaterial({
      map: roughSteelMap,
      color: 0xdce8f6,
      emissive: glowColor,
      emissiveIntensity: 1.05,
      flatShading: true,
    }),
  );
  const goldMat = regMat(
    new THREE.MeshLambertMaterial({
      map: roughBronzeMap,
      color: 0xf4d47c,
      emissive: 0xf4d47c,
      emissiveIntensity: 1.05,
      flatShading: true,
    }),
  );
  const woodMat = regMat(
    new THREE.MeshLambertMaterial({
      map: roughWoodMap,
      color: 0xa67c54,
      emissive: glowColor,
      emissiveIntensity: 0.84,
      flatShading: true,
    }),
  );
  const leatherMat = regMat(
    new THREE.MeshLambertMaterial({
      map: roughLeatherMap,
      color: 0x8a684e,
      emissive: glowColor,
      emissiveIntensity: 0.84,
      flatShading: true,
    }),
  );
  const parchmentMat = regMat(
    new THREE.MeshLambertMaterial({
      map: roughClothMap,
      color: 0xefe3c2,
      emissive: 0xefe3c2,
      emissiveIntensity: 0.96,
      flatShading: true,
    }),
  );
  const glassMat = regMat(
    new THREE.MeshLambertMaterial({
      map: roughSteelMap,
      color: 0xdcebf7,
      emissive: glowColor,
      emissiveIntensity: 0.92,
      transparent: true,
      opacity: 0.58,
      flatShading: true,
    }),
  );

  const isGearPickup = cat === 'weapon' || cat === 'armour';

  // Soft glowing 3D aura halo enveloping the floating item so it pops in dark dungeons
  const glowMat = regMat(
    new THREE.MeshBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: isArtifact ? 0.42 : isGearPickup ? 0.34 : 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const glowRadius = isArtifact ? (isGearPickup ? 0.68 : 0.56) : isGearPickup ? 0.58 : 0.46;
  const glowMesh = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(glowRadius, 0)), glowMat);
  glowMesh.position.y = 0.62;
  glowMesh.frustumCulled = false;
  root.add(glowMesh);

  // Ethereal camera-facing radial glow halo sprite (triggers soft PS2 bloom around every pickup)
  let haloSprite: THREE.Sprite | undefined;
  const haloTex = getLootGlowSpriteTexture();
  if (haloTex) {
    const haloMat = regMat(
      new THREE.SpriteMaterial({
        map: haloTex,
        color: glowColor,
        transparent: true,
        opacity: isArtifact ? 0.92 : isGearPickup ? 0.84 : 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    haloSprite = new THREE.Sprite(haloMat);
    const haloSize = isArtifact ? 2.05 : isGearPickup ? 1.75 : 1.38;
    haloSprite.scale.set(haloSize, haloSize, 1);
    haloSprite.position.y = 0.62;
    haloSprite.frustumCulled = false;
    root.add(haloSprite);
  }

  if (isGearPickup) {
    // Secondary elongated inner luminous core shimmer so tall weapons/armour shine clearly from afar
    const innerAuraMat = regMat(
      new THREE.MeshBasicMaterial({
        color: glowColor,
        transparent: true,
        opacity: isArtifact ? 0.32 : 0.25,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const innerAura = new THREE.Mesh(
      regGeo(new THREE.OctahedronGeometry(isArtifact ? 0.44 : 0.36, 0)),
      innerAuraMat,
    );
    innerAura.scale.set(0.85, 1.52, 0.85);
    innerAura.position.y = 0.62;
    innerAura.frustumCulled = false;
    root.add(innerAura);
  }

  if (cat === 'potion') {
    // Glowing 3D Alchemy Flask: glass outer body, bright luminous liquid core, narrow neck & cork
    add(regGeo(new THREE.OctahedronGeometry(0.24, 1)), primaryGlowMat, 0, -0.05, 0);
    add(regGeo(new THREE.OctahedronGeometry(0.29, 1)), glassMat, 0, -0.04, 0);
    add(regGeo(new THREE.CylinderGeometry(0.085, 0.12, 0.24, 7)), glassMat, 0, 0.25, 0);
    add(regGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 7)), goldMat, 0, 0.34, 0);
    add(regGeo(new THREE.CylinderGeometry(0.07, 0.06, 0.12, 6)), woodMat, 0, 0.41, 0);
  } else if (cat === 'weapon') {
    const w3d = buildUniqueWeapon3D(def);
    applyFloorLootGlow(w3d.group, glowColor, isArtifact);
    w3d.group.scale.setScalar(0.84);
    w3d.group.position.set(0, -0.32, 0);
    w3d.group.rotation.set(0, 0, -0.42);
    itemGroup.add(w3d.group);
    childDisposers.push(w3d.dispose);
  } else if (cat === 'armour') {
    const slot = def?.armourSlot ?? 'body';
    if (slot === 'shield') {
      const s3d = buildUniqueShield3D(def);
      applyFloorLootGlow(s3d.group, glowColor, isArtifact);
      s3d.group.scale.setScalar(1.15);
      itemGroup.add(s3d.group);
      childDisposers.push(s3d.dispose);
    } else if (slot === 'head') {
      const h3d = buildUniqueHeadgear3D(def);
      if (h3d) {
        applyFloorLootGlow(h3d.group, glowColor, isArtifact);
        h3d.group.scale.setScalar(1.85);
        itemGroup.add(h3d.group);
        childDisposers.push(h3d.dispose);
      }
    } else if (slot === 'cloak') {
      add(regGeo(new THREE.ConeGeometry(0.34, 0.72, 7)), primaryGlowMat, 0, 0, 0);
      add(regGeo(new THREE.TorusGeometry(0.16, 0.05, 5, 10)), leatherMat, 0, 0.3, 0, Math.PI * 0.5, 0, 0);
      add(regGeo(new THREE.OctahedronGeometry(0.09, 0)), goldMat, 0, 0.26, 0.16);
    } else if (slot === 'gloves') {
      for (const sx of [-0.16, 0.16]) {
        add(regGeo(new THREE.BoxGeometry(0.18, 0.28, 0.16)), steelMat, sx, 0.04, 0, 0, 0, sx * 0.6);
        add(regGeo(new THREE.BoxGeometry(0.2, 0.12, 0.18)), primaryGlowMat, sx * 1.1, -0.12, 0, 0, 0, sx * 0.6);
      }
    } else if (slot === 'boots') {
      for (const sx of [-0.16, 0.16]) {
        add(regGeo(new THREE.BoxGeometry(0.18, 0.38, 0.18)), leatherMat, sx, 0.06, -0.04);
        add(regGeo(new THREE.BoxGeometry(0.19, 0.14, 0.32)), steelMat, sx, -0.1, 0.05);
        add(regGeo(new THREE.BoxGeometry(0.2, 0.06, 0.2)), primaryGlowMat, sx, 0.22, -0.04);
      }
    } else if (slot === 'legs') {
      // Sculpted rough-textured trousers / greaves with leather belt & brass buckle
      add(regGeo(new THREE.BoxGeometry(0.46, 0.12, 0.22)), leatherMat, 0, 0.24, 0);
      add(regGeo(new THREE.BoxGeometry(0.11, 0.11, 0.24)), goldMat, 0, 0.24, 0.02);
      for (const sx of [-0.13, 0.13]) {
        add(regGeo(new THREE.CylinderGeometry(0.11, 0.09, 0.44, 7)), primaryGlowMat, sx, -0.04, 0);
        add(regGeo(new THREE.BoxGeometry(0.14, 0.09, 0.14)), steelMat, sx, -0.06, 0.06);
      }
    } else {
      const a3d = buildUniqueBodyArmor3D(def);
      applyFloorLootGlow(a3d.group, glowColor, isArtifact);
      a3d.group.scale.setScalar(1.38);
      itemGroup.add(a3d.group);
      childDisposers.push(a3d.dispose);
    }
  } else if (cat === 'scroll') {
    // 3D Rolled Parchment Scroll with wooden dowel caps & glowing wax seal
    itemGroup.rotation.z = 0.42;
    add(regGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.66, 8)), parchmentMat, 0, 0, 0);
    add(regGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.78, 6)), woodMat, 0, 0, 0);
    add(regGeo(new THREE.CylinderGeometry(0.132, 0.132, 0.09, 8)), primaryGlowMat, 0, 0, 0);
    add(regGeo(new THREE.OctahedronGeometry(0.085, 0)), primaryGlowMat, 0, 0, 0.13);
  } else if (cat === 'tome') {
    // Thick 3D Leather-Bound Spellbook Grimoire with glowing arcane sigil clasp
    itemGroup.rotation.x = 0.28;
    itemGroup.rotation.z = -0.24;
    add(regGeo(new THREE.BoxGeometry(0.48, 0.6, 0.16)), leatherMat, 0, 0, 0);
    add(regGeo(new THREE.BoxGeometry(0.43, 0.54, 0.12)), parchmentMat, 0.03, 0, 0);
    add(regGeo(new THREE.BoxGeometry(0.09, 0.61, 0.18)), goldMat, -0.22, 0, 0);
    add(regGeo(new THREE.OctahedronGeometry(0.12, 0)), primaryGlowMat, 0.02, 0.02, 0.1);
  } else if (cat === 'wand') {
    // Glowing 3D Arcane Wand with crystal tip
    itemGroup.rotation.z = -0.58;
    add(regGeo(new THREE.CylinderGeometry(0.032, 0.045, 0.78, 6)), woodMat, 0, -0.04, 0);
    add(regGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.07, 6)), goldMat, 0, 0.22, 0);
    add(regGeo(new THREE.CylinderGeometry(0.054, 0.054, 0.07, 6)), goldMat, 0, -0.24, 0);
    add(regGeo(new THREE.OctahedronGeometry(0.12, 0)), primaryGlowMat, 0, 0.41, 0);
  } else if (cat === 'ring') {
    // Gleaming 3D Metallic Ring Band + Glowing Faceted Gem
    itemGroup.rotation.x = 0.32;
    add(regGeo(new THREE.TorusGeometry(0.24, 0.06, 7, 14)), goldMat, 0, -0.04, 0);
    add(regGeo(new THREE.OctahedronGeometry(0.13, 0)), primaryGlowMat, 0, 0.22, 0);
  } else if (cat === 'amulet') {
    // 3D Chain Loop + Ornate Medallion with Glowing Jewel
    add(regGeo(new THREE.TorusGeometry(0.22, 0.025, 5, 12)), goldMat, 0, 0.18, 0);
    add(regGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 8)), goldMat, 0, -0.1, 0, Math.PI * 0.5, 0, 0);
    add(regGeo(new THREE.OctahedronGeometry(0.12, 0)), primaryGlowMat, 0, -0.1, 0.04);
  } else if (cat === 'ammo' || cat === 'throwable') {
    // 3D Leather Quiver stuffed with fletched arrows / throwing darts
    itemGroup.rotation.z = -0.35;
    add(regGeo(new THREE.CylinderGeometry(0.14, 0.11, 0.56, 7)), leatherMat, 0, -0.08, 0);
    for (const [ax, az] of [[-0.05, 0], [0.05, 0.03], [0, -0.05]]) {
      add(regGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 5)), woodMat, ax, 0.26, az);
      add(regGeo(new THREE.BoxGeometry(0.07, 0.11, 0.02)), primaryGlowMat, ax, 0.44, az);
    }
  } else if (cat === 'relic') {
    // Radiant 3D Ancient Crown / Orb Reliquary
    add(regGeo(new THREE.CylinderGeometry(0.28, 0.24, 0.22, 8)), goldMat, 0, -0.04, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(regGeo(new THREE.ConeGeometry(0.065, 0.2, 4)), goldMat, Math.cos(a) * 0.25, 0.15, Math.sin(a) * 0.25);
    }
    add(regGeo(new THREE.OctahedronGeometry(0.18, 0)), primaryGlowMat, 0, 0.22, 0);
  } else {
    // Talisman / Evocable: Floating Carved Mystic Crystal Idol
    add(regGeo(new THREE.OctahedronGeometry(0.26, 0)), primaryGlowMat, 0, 0.04, 0);
    add(regGeo(new THREE.TorusGeometry(0.34, 0.032, 5, 12)), goldMat, 0, 0.04, 0, 0.5, 0.3, 0);
  }

  return {
    group: root,
    glowMesh,
    glowMat,
    haloSprite,
    accentHex,
    dispose: () => {
      for (const fn of childDisposers) fn();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 3D PS1 SPELL, RANGED & ENEMY PROJECTILE MODELS (+Z = flight direction)
// ---------------------------------------------------------------------------

export interface PsxProjectile3DModel {
  group: THREE.Group;
  coreGroup: THREE.Group;
  glowMesh: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  orientToVelocity: boolean;
  spinSpeed: number;
  tumble: boolean;
  dispose: () => void;
}

export function buildPsxProjectile3DModel(
  kind: ProjectileKind,
  isSplash = false,
): PsxProjectile3DModel {
  const root = new THREE.Group();
  const coreGroup = new THREE.Group();
  root.add(coreGroup);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    parent: THREE.Object3D = coreGroup,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };

  let glowHex = 0x7dd3fc;
  let glowOpacity = 0.24;
  let glowRadius = isSplash ? 0.54 : 0.36;
  let orientToVelocity = true;
  let spinSpeed = 7.5;
  let tumble = false;

  if (kind === 'arrow' || kind === 'heavyBolt' || kind === 'thrownJavelin') {
    const isJavelin = kind === 'thrownJavelin';
    const isBolt = kind === 'heavyBolt';
    const shaftLen = isJavelin ? 1.18 : isBolt ? 0.72 : 0.92;
    const shaftR = isJavelin ? 0.036 : isBolt ? 0.03 : 0.022;
    glowHex = isJavelin ? 0xdbeafe : isBolt ? 0xfbbf24 : 0xe2e8f0;
    glowOpacity = 0.14;
    glowRadius = 0.24;
    spinSpeed = 5.5;

    const woodMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0x8b623f, emissive: 0x2a1a0d, emissiveIntensity: 0.25, flatShading: true }),
    );
    const tipMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0xd4dee8, emissive: glowHex, emissiveIntensity: 0.42, flatShading: true }),
    );
    const fletchMat = regMat(
      new THREE.MeshLambertMaterial({
        color: isBolt ? 0xdc4a38 : 0xe8e2d0,
        emissive: isBolt ? 0x6a1c12 : 0x4a4538,
        emissiveIntensity: 0.3,
        flatShading: true,
      }),
    );

    // Shaft aligned along Z (+Z is nose)
    add(regGeo(new THREE.CylinderGeometry(shaftR, shaftR * 1.1, shaftLen, 6)), woodMat, 0, 0, 0, Math.PI * 0.5, 0, 0);
    // Faceted steel broadhead tip pointing +Z
    add(
      regGeo(new THREE.ConeGeometry(shaftR * 2.8, isJavelin ? 0.32 : 0.22, 4)),
      tipMat,
      0,
      0,
      shaftLen * 0.5 + (isJavelin ? 0.14 : 0.09),
      Math.PI * 0.5,
      0,
      Math.PI * 0.25,
    );
    // Crossed 3D fletching fins at tail (-Z)
    if (!isJavelin) {
      add(regGeo(new THREE.BoxGeometry(0.16, 0.018, 0.22)), fletchMat, 0, 0, -shaftLen * 0.44);
      add(regGeo(new THREE.BoxGeometry(0.018, 0.16, 0.22)), fletchMat, 0, 0, -shaftLen * 0.44);
    } else {
      add(regGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.08, 6)), fletchMat, 0, 0, 0.12, Math.PI * 0.5, 0, 0);
    }
  } else if (kind === 'fireball') {
    glowHex = 0xff7b29;
    glowOpacity = 0.34;
    glowRadius = isSplash ? 0.62 : 0.44;
    orientToVelocity = false;
    tumble = true;
    spinSpeed = 5.4;

    const coreMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0xfff0a8, emissive: 0xffa028, emissiveIntensity: 0.95, flatShading: true }),
    );
    const shellMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0xe64a19, emissive: 0xd83208, emissiveIntensity: 0.72, flatShading: true }),
    );
    add(regGeo(new THREE.IcosahedronGeometry(0.26, 0)), coreMat, 0, 0, 0);
    add(regGeo(new THREE.OctahedronGeometry(0.34, 0)), shellMat, 0, 0, 0, 0.4, 0.6, 0.2);
    add(regGeo(new THREE.TorusGeometry(0.36, 0.045, 5, 10)), coreMat, 0, 0, 0, Math.PI * 0.35, 0.4, 0);
  } else if (kind === 'frostShard' || kind === 'iceblast') {
    const big = kind === 'iceblast';
    glowHex = 0x7dd3fc;
    glowOpacity = 0.3;
    glowRadius = big ? 0.56 : 0.38;
    spinSpeed = 8.8;

    const iceMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0xdff6ff, emissive: 0x38bdf8, emissiveIntensity: 0.68, flatShading: true }),
    );
    const deepIceMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0x38a3d8, emissive: 0x0ea5e9, emissiveIntensity: 0.52, flatShading: true }),
    );
    // Elongated crystalline icicle spear pointing +Z
    add(regGeo(new THREE.ConeGeometry(big ? 0.16 : 0.11, big ? 0.72 : 0.54, 5)), iceMat, 0, 0, 0.16, Math.PI * 0.5, 0, 0);
    add(regGeo(new THREE.ConeGeometry(big ? 0.14 : 0.1, big ? 0.38 : 0.28, 5)), deepIceMat, 0, 0, -0.24, -Math.PI * 0.5, 0, 0);
    // Side crystalline fins
    add(regGeo(new THREE.OctahedronGeometry(big ? 0.14 : 0.095, 0)), deepIceMat, 0.15, 0, -0.06);
    add(regGeo(new THREE.OctahedronGeometry(big ? 0.14 : 0.095, 0)), deepIceMat, -0.15, 0, -0.06);
  } else if (kind === 'lightningBolt') {
    glowHex = 0xfef08a;
    glowOpacity = 0.36;
    glowRadius = 0.46;
    spinSpeed = 14.0;

    const boltMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xfacc15, emissiveIntensity: 0.96, flatShading: true }),
    );
    const arcMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0x93c5fd, emissive: 0x38bdf8, emissiveIntensity: 0.82, flatShading: true }),
    );
    // Jagged 3-segment 3D lightning zig-zag pointing along Z
    add(regGeo(new THREE.BoxGeometry(0.085, 0.085, 0.34)), boltMat, 0.06, 0.04, 0.24, 0.16, -0.28, 0.3);
    add(regGeo(new THREE.BoxGeometry(0.09, 0.09, 0.36)), boltMat, -0.06, -0.04, 0, -0.18, 0.34, -0.25);
    add(regGeo(new THREE.BoxGeometry(0.08, 0.08, 0.34)), arcMat, 0.05, 0.03, -0.24, 0.14, -0.26, 0.2);
  } else if (kind === 'magicDart' || kind === 'spiritBlade') {
    const isBlade = kind === 'spiritBlade';
    glowHex = isBlade ? 0xc4b5fd : 0x60a5fa;
    glowOpacity = 0.3;
    glowRadius = isBlade ? 0.44 : 0.34;
    spinSpeed = isBlade ? 10.5 : 9.0;

    const crystalMat = regMat(
      new THREE.MeshLambertMaterial({
        color: isBlade ? 0xf3e8ff : 0xe0f2fe,
        emissive: isBlade ? 0xa855f7 : 0x3b82f6,
        emissiveIntensity: 0.82,
        flatShading: true,
      }),
    );
    const trimMat = regMat(
      new THREE.MeshLambertMaterial({
        color: isBlade ? 0xd8b4fe : 0x93c5fd,
        emissive: isBlade ? 0x7c3aed : 0x2563eb,
        emissiveIntensity: 0.65,
        flatShading: true,
      }),
    );

    if (isBlade) {
      // Spectral 3D flying greatsword blade pointing +Z
      add(regGeo(new THREE.BoxGeometry(0.14, 0.045, 0.72)), crystalMat, 0, 0, 0.08);
      add(regGeo(new THREE.ConeGeometry(0.11, 0.26, 4)), crystalMat, 0, 0, 0.54, Math.PI * 0.5, 0, Math.PI * 0.25);
      add(regGeo(new THREE.BoxGeometry(0.36, 0.06, 0.07)), trimMat, 0, 0, -0.24);
    } else {
      // Faceted arcane diamond dart pointing +Z
      add(regGeo(new THREE.ConeGeometry(0.11, 0.44, 4)), crystalMat, 0, 0, 0.16, Math.PI * 0.5, 0, Math.PI * 0.25);
      add(regGeo(new THREE.ConeGeometry(0.1, 0.3, 4)), trimMat, 0, 0, -0.18, -Math.PI * 0.5, 0, Math.PI * 0.25);
      add(regGeo(new THREE.TorusGeometry(0.14, 0.025, 4, 8)), trimMat, 0, 0, -0.02);
    }
  } else if (kind === 'ironShot' || kind === 'thrownRock') {
    const isIron = kind === 'ironShot';
    glowHex = isIron ? 0x94a3b8 : 0xa8a29e;
    glowOpacity = 0.15;
    glowRadius = isIron ? 0.36 : 0.42;
    orientToVelocity = false;
    tumble = true;
    spinSpeed = 6.2;

    const rockMat = regMat(
      new THREE.MeshLambertMaterial({
        color: isIron ? 0x64748b : 0x8c7f72,
        emissive: isIron ? 0x1e293b : 0x29221c,
        emissiveIntensity: 0.32,
        flatShading: true,
      }),
    );
    const bandMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0xcbd5e1, emissive: 0x475569, emissiveIntensity: 0.35, flatShading: true }),
    );
    add(regGeo(new THREE.DodecahedronGeometry(isIron ? 0.24 : 0.28, 0)), rockMat, 0, 0, 0);
    if (isIron) {
      add(regGeo(new THREE.TorusGeometry(0.24, 0.032, 5, 10)), bandMat, 0, 0, 0);
    }
  } else if (kind === 'thrownBomb') {
    glowHex = 0xff6b2b;
    glowOpacity = 0.32;
    glowRadius = 0.46;
    orientToVelocity = false;
    tumble = true;
    spinSpeed = 5.8;

    const bombMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0x2b303a, emissive: 0x181014, emissiveIntensity: 0.35, flatShading: true }),
    );
    const brassMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0xd4a84c, emissive: 0x6b4c14, emissiveIntensity: 0.4, flatShading: true }),
    );
    const sparkMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0xfff2a6, emissive: 0xff5a1f, emissiveIntensity: 0.96, flatShading: true }),
    );
    add(regGeo(new THREE.IcosahedronGeometry(0.25, 0)), bombMat, 0, 0, 0);
    add(regGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.1, 6)), brassMat, 0, 0.24, 0);
    add(regGeo(new THREE.OctahedronGeometry(0.1, 0)), sparkMat, 0.04, 0.35, 0);
  } else if (kind === 'acidGlob' || kind === 'venomBolt') {
    glowHex = kind === 'acidGlob' ? 0xa3e635 : 0x4ade80;
    glowOpacity = 0.3;
    glowRadius = 0.4;
    orientToVelocity = kind === 'venomBolt';
    tumble = kind === 'acidGlob';
    spinSpeed = 7.2;

    const toxicMat = regMat(
      new THREE.MeshLambertMaterial({
        color: kind === 'acidGlob' ? 0xbef264 : 0x6ee7b7,
        emissive: kind === 'acidGlob' ? 0x65a30d : 0x16a34a,
        emissiveIntensity: 0.78,
        flatShading: true,
      }),
    );
    const darkToxicMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0x166534, emissive: 0x14532d, emissiveIntensity: 0.45, flatShading: true }),
    );
    add(regGeo(new THREE.DodecahedronGeometry(0.2, 0)), toxicMat, 0, 0, 0.06);
    add(regGeo(new THREE.OctahedronGeometry(0.14, 0)), darkToxicMat, 0.13, 0.07, -0.08);
    add(regGeo(new THREE.OctahedronGeometry(0.13, 0)), toxicMat, -0.11, -0.08, -0.1);
  } else if (kind === 'smiteOrb') {
    glowHex = 0xfde047;
    glowOpacity = 0.36;
    glowRadius = 0.5;
    orientToVelocity = false;
    tumble = true;
    spinSpeed = 6.5;

    const holyMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xfacc15, emissiveIntensity: 0.92, flatShading: true }),
    );
    const goldMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.65, flatShading: true }),
    );
    add(regGeo(new THREE.OctahedronGeometry(0.23, 0)), holyMat, 0, 0, 0);
    add(regGeo(new THREE.TorusGeometry(0.32, 0.036, 5, 10)), goldMat, 0, 0, 0, Math.PI * 0.25, 0, 0);
    add(regGeo(new THREE.TorusGeometry(0.32, 0.036, 5, 10)), goldMat, 0, 0, 0, -Math.PI * 0.25, Math.PI * 0.5, 0);
  } else {
    // painBolt, gazeBolt, mindburst: menacing eldritch dark-obsidian & crimson/violet 3D shard
    const isMind = kind === 'mindburst';
    const isGaze = kind === 'gazeBolt';
    glowHex = isMind ? 0xe879f9 : isGaze ? 0xf43f5e : 0xc084fc;
    glowOpacity = 0.34;
    glowRadius = 0.44;
    spinSpeed = 9.6;

    const voidMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0x24162d, emissive: glowHex, emissiveIntensity: 0.48, flatShading: true }),
    );
    const sigilMat = regMat(
      new THREE.MeshLambertMaterial({ color: 0xfce7f3, emissive: glowHex, emissiveIntensity: 0.9, flatShading: true }),
    );
    add(regGeo(new THREE.ConeGeometry(0.14, 0.54, 5)), voidMat, 0, 0, 0.14, Math.PI * 0.5, 0, 0);
    add(regGeo(new THREE.ConeGeometry(0.12, 0.32, 5)), sigilMat, 0, 0, -0.18, -Math.PI * 0.5, 0, 0);
    add(regGeo(new THREE.TorusGeometry(0.22, 0.03, 4, 8)), sigilMat, 0, 0, -0.02);
  }

  const glowMat = regMat(
    new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: glowOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const glowMesh = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(glowRadius, 0)), glowMat);
  glowMesh.frustumCulled = false;
  root.add(glowMesh);

  const scale = isSplash ? 1.24 : 1.0;
  root.scale.setScalar(scale);

  return {
    group: root,
    coreGroup,
    glowMesh,
    glowMat,
    orientToVelocity,
    spinSpeed,
    tumble,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 3D SCULPTED QUEST EXCLAMATION (!) AND QUESTION (?) MARK MODELS ABOVE NPCS
// ---------------------------------------------------------------------------

export type QuestBadgeMode = 'available' | 'active' | 'turnIn';

export interface PsxQuestBadge3D {
  group: THREE.Group;
  setMode: (mode: QuestBadgeMode) => void;
  animate: (nowSec: number, phase: number) => void;
  dispose: () => void;
}

export function buildPsxQuestBadge3D(): PsxQuestBadge3D {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const addPart = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };

  // Golden beveled PS1 3D "!" for available quests
  const goldMat = regMat(
    new THREE.MeshLambertMaterial({
      color: 0xfde047,
      emissive: 0xd99212,
      emissiveIntensity: 0.72,
      flatShading: true,
    }),
  );
  const goldRimMat = regMat(
    new THREE.MeshLambertMaterial({
      color: 0xb45309,
      emissive: 0x78350f,
      emissiveIntensity: 0.42,
      flatShading: true,
    }),
  );

  // Dynamic material for 3D "?" (emerald-gold when ready to turn in, cool astral-blue when active)
  const questionMat = regMat(
    new THREE.MeshLambertMaterial({
      color: 0x60a5fa,
      emissive: 0x2563eb,
      emissiveIntensity: 0.72,
      flatShading: true,
    }),
  );
  const auraMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const exclaimGroup = new THREE.Group();
  root.add(exclaimGroup);
  // Tapered chunky 3D exclamation stem + beveled crown cap + diamond dot below
  addPart(exclaimGroup, regGeo(new THREE.CylinderGeometry(0.115, 0.058, 0.46, 6)), goldMat, 0, 0.16, 0);
  addPart(exclaimGroup, regGeo(new THREE.CylinderGeometry(0.085, 0.115, 0.06, 6)), goldRimMat, 0, 0.42, 0);
  addPart(exclaimGroup, regGeo(new THREE.OctahedronGeometry(0.095, 0)), goldMat, 0, -0.22, 0);

  const questionGroup = new THREE.Group();
  questionGroup.visible = false;
  root.add(questionGroup);
  // Sculpted chunky 3D "?" formed from angled beveled bars + faceted diamond dot
  addPart(questionGroup, regGeo(new THREE.BoxGeometry(0.11, 0.18, 0.11)), questionMat, -0.14, 0.25, 0, 0, 0, -0.26);
  addPart(questionGroup, regGeo(new THREE.BoxGeometry(0.28, 0.11, 0.11)), questionMat, 0.01, 0.37, 0);
  addPart(questionGroup, regGeo(new THREE.BoxGeometry(0.11, 0.21, 0.11)), questionMat, 0.15, 0.24, 0, 0, 0, 0.2);
  addPart(questionGroup, regGeo(new THREE.BoxGeometry(0.17, 0.1, 0.11)), questionMat, 0.06, 0.11, 0, 0, 0, 0.55);
  addPart(questionGroup, regGeo(new THREE.BoxGeometry(0.1, 0.16, 0.11)), questionMat, 0, -0.01, 0);
  addPart(questionGroup, regGeo(new THREE.OctahedronGeometry(0.092, 0)), questionMat, 0, -0.22, 0);

  // Subtle translucent halo diamond so the 3D mark reads cleanly against dark stone roofs
  const auraMesh = addPart(root, regGeo(new THREE.OctahedronGeometry(0.38, 0)), auraMat, 0, 0.08, 0);

  let currentMode: QuestBadgeMode | null = null;
  const setMode = (mode: QuestBadgeMode) => {
    if (currentMode === mode) return;
    currentMode = mode;
    if (mode === 'available') {
      exclaimGroup.visible = true;
      questionGroup.visible = false;
      auraMat.color.setHex(0xfde047);
    } else if (mode === 'turnIn') {
      exclaimGroup.visible = false;
      questionGroup.visible = true;
      questionMat.color.setHex(0x6ee7b7);
      questionMat.emissive.setHex(0x10b981);
      auraMat.color.setHex(0x4ade80);
    } else {
      exclaimGroup.visible = false;
      questionGroup.visible = true;
      questionMat.color.setHex(0x93c5fd);
      questionMat.emissive.setHex(0x2563eb);
      auraMat.color.setHex(0x60a5fa);
    }
  };
  setMode('available');

  const animate = (nowSec: number, phase: number) => {
    root.rotation.y = nowSec * 1.95 + phase;
    const pulse = 0.92 + Math.sin(nowSec * 4.2 + phase) * 0.12;
    auraMesh.scale.setScalar(pulse);
    auraMesh.rotation.y = -nowSec * 1.2;
  };

  return {
    group: root,
    setMode,
    animate,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

