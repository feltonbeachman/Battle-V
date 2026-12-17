import * as THREE from 'three';
import { getItemDef } from './content';
import {
  buildUniqueBodyArmor3D,
  buildUniqueHeadgear3D,
  buildUniqueShield3D,
  buildUniqueWeapon3D,
  resolveHeadgearStyle,
} from './gearModels3d';
import { getMeldedSlotsForForm } from './gearPenalties';
import { getSharedRoughTextures } from './roughTextures';
import { buildShapeshiftedDollRig, buildShapeshiftedWeapon3D } from './talismanForms3d';
import type {
  ItemDef,
  PlayerEquipment,
  PlayerState,
  TalismanFormId,
} from './types';

/**
 * First-person view shows the creature's transformed paw/claw/blade limb only when the
 * active shapeshift form melds the weapon slot (Blade, Dragon, Storm) or when unarmed.
 * Otherwise (e.g. Beast Form holding a sword), the equipped unmelded weapon stays visible.
 */
export function shouldShowShapeshiftWeaponLimb(
  activeForm: TalismanFormId | null | undefined,
  weaponDef: ItemDef | null | undefined,
): boolean {
  if (!activeForm) return false;
  return getMeldedSlotsForForm(activeForm).includes('weaponId') || !weaponDef;
}

export interface DisposableMeshGroup {
  group: THREE.Group;
  dispose: () => void;
}

// ---------------------------------------------------------------------------
// Crisp Procedural PSX Metal / Wood / Leather Surface Texture (cached once)
// ---------------------------------------------------------------------------
let cachedPsxGrainTex: THREE.CanvasTexture | null = null;

function getPsxGrainTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedPsxGrainTex) return cachedPsxGrainTex;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(32, 32);
  let seed = 0x51a7f3;
  for (let i = 0; i < 32 * 32; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const x = i & 31;
    const y = i >> 5;
    const streak = ((y & 3) === 0 ? 8 : 0) + ((x & 7) === 0 ? -5 : 0);
    const n = 228 + ((seed >>> 24) % 28) - 14 + streak;
    const v = Math.max(180, Math.min(255, n));
    const p = i * 4;
    img.data[p] = v;
    img.data[p + 1] = v;
    img.data[p + 2] = v;
    img.data[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  cachedPsxGrainTex = tex;
  return tex;
}

function makeMat(
  color: string | number,
  opts?: {
    metalness?: number;
    roughness?: number;
    emissive?: string | number;
    emissiveIntensity?: number;
    doubleSide?: boolean;
    flatShading?: boolean;
  },
): THREE.MeshStandardMaterial {
  const metalness = opts?.metalness ?? 0.25;
  const pair = getSharedRoughTextures(metalness >= 0.5 ? 'roughSteel' : 'roughCloth');
  const tex = getPsxGrainTexture() ?? pair.map;
  return new THREE.MeshStandardMaterial({
    color,
    map: tex,
    bumpMap: pair.bumpMap,
    bumpScale: 0.035,
    metalness,
    roughness: Math.max(opts?.roughness ?? 0.72, metalness >= 0.5 ? 0.48 : 0.74),
    emissive: opts?.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    flatShading: opts?.flatShading ?? true,
    side: opts?.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
  bucket?: { geos: THREE.BufferGeometry[] },
): THREE.Mesh {
  if (bucket) bucket.geos.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------------------
// 1. COMPOSITE 3D PSX WEAPON BUILDER (Bespoke Rough-Textured Models)
// Local origin (0,0,0) = grip center; weapon extends upward along +Y, cutting edge toward -Z/+X
// ---------------------------------------------------------------------------

export function buildWeaponMesh3D(item: ItemDef | null | undefined): DisposableMeshGroup {
  return buildUniqueWeapon3D(item);
}

// ---------------------------------------------------------------------------
// 2. COMPOSITE 3D PSX SHIELD BUILDER (Bespoke Rough-Textured Models, No Center Sphere Blob)
// ---------------------------------------------------------------------------

export function buildShieldMesh3D(item: ItemDef | null | undefined): DisposableMeshGroup {
  return buildUniqueShield3D(item);
}

// ---------------------------------------------------------------------------
// 3. FIRST-PERSON 3D FLOATING WEAPON & SHIELD OVERLAY RIG (Zero Wall Clipping!)
// Rendered via renderer.clearDepth() + dedicated fpScene & fpCamera
// ---------------------------------------------------------------------------

export class FirstPerson3DRig {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private weaponAnchor: THREE.Group;
  private shieldAnchor: THREE.Group;
  private weaponMesh: DisposableMeshGroup | null = null;
  private shieldMesh: DisposableMeshGroup | null = null;
  private currentWeaponKey = '';
  private currentShieldKey = '';
  private bobPhase = 0;
  private smoothBlock = 0;

  constructor(aspect: number) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(54, Math.max(0.5, aspect), 0.05, 20);

    // Warm torchlit key + cool dungeon fill so 3D steel/gold pops crisply in dungeons
    const hemi = new THREE.HemisphereLight(0xdce6f5, 0x3b2c22, 1.35);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffe8c2, 1.75);
    key.position.set(1.6, 2.2, 2.5);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x88b4e8, 0.72);
    rim.position.set(-2.0, 0.8, -1.2);
    this.scene.add(rim);

    this.weaponAnchor = new THREE.Group();
    this.shieldAnchor = new THREE.Group();
    this.scene.add(this.weaponAnchor, this.shieldAnchor);
  }

  public setAspect(aspect: number): void {
    this.camera.aspect = Math.max(0.5, aspect);
    this.camera.updateProjectionMatrix();
  }

  private syncEquipment(player: PlayerState): void {
    const weaponDef = getItemDef(player.equipment.weaponId);
    const activeForm = player.equipment.talismanId
      ? getItemDef(player.equipment.talismanId)?.talismanForm ?? null
      : null;
    const melded = new Set(getMeldedSlotsForForm(activeForm));
    const weaponMelded = melded.has('weaponId');
    const shieldMelded = melded.has('shieldId');

    // Show the creature's transformed paw/claw/blade only if the form melds weaponId or the hero is barehanded.
    // Whenever weaponId is NOT melded (e.g. Beast Form, Maw, Granite, Death, Flux, Serpent), keep the equipped weapon visible!
    const useShapeshiftLimb = shouldShowShapeshiftWeaponLimb(activeForm, weaponDef);
    const wKey = useShapeshiftLimb
      ? `__form__:${activeForm}`
      : weaponMelded
        ? '__melded__'
        : (weaponDef?.id ?? '__bare__');
    if (wKey !== this.currentWeaponKey) {
      if (this.weaponMesh) {
        this.weaponAnchor.remove(this.weaponMesh.group);
        this.weaponMesh.dispose();
        this.weaponMesh = null;
      }
      this.currentWeaponKey = wKey;
      if (useShapeshiftLimb && activeForm) {
        this.weaponMesh = buildShapeshiftedWeapon3D(activeForm);
        this.weaponAnchor.add(this.weaponMesh.group);
      } else if (!weaponMelded) {
        this.weaponMesh = buildWeaponMesh3D(weaponDef);
        this.weaponAnchor.add(this.weaponMesh.group);
      }
    }

    const shieldDef =
      !weaponDef?.twoHanded && !shieldMelded && player.equipment.shieldId
        ? getItemDef(player.equipment.shieldId)
        : null;
    const sKey = shieldDef?.id ?? '__none__';
    if (sKey !== this.currentShieldKey) {
      if (this.shieldMesh) {
        this.shieldAnchor.remove(this.shieldMesh.group);
        this.shieldMesh.dispose();
        this.shieldMesh = null;
      }
      this.currentShieldKey = sKey;
      if (shieldDef) {
        this.shieldMesh = buildShieldMesh3D(shieldDef);
        this.shieldAnchor.add(this.shieldMesh.group);
      }
    }
  }

  public update(
    player: PlayerState,
    nowSec: number,
    dt: number,
    shieldBlockFlashTimer: number,
    hitMarkerTimer: number,
  ): void {
    this.syncEquipment(player);

    const weaponDef = getItemDef(player.equipment.weaponId);
    const isRanged = Boolean(weaponDef?.ranged);
    const hSpeed = Math.hypot(player.vx, player.vz);
    const moving = hSpeed > 0.35;
    this.bobPhase += dt * (moving ? 8.8 : 2.1);

    const bobX = moving ? Math.cos(this.bobPhase) * 0.028 : Math.cos(nowSec * 1.4) * 0.008;
    const bobY = moving ? Math.abs(Math.sin(this.bobPhase)) * 0.03 : Math.sin(nowSec * 2.1) * 0.011;

    // Base resting pose for floating right-hand weapon (zero hands/arms!)
    let wx = isRanged ? 0.38 : 0.48;
    let wy = isRanged ? -0.36 : -0.46;
    let wz = isRanged ? -0.88 : -0.94;
    let rx = isRanged ? -0.05 : -0.24;
    let ry = isRanged ? Math.PI + 0.14 : -0.32;
    let rz = isRanged ? 0.08 : 0.22;
    this.weaponAnchor.scale.setScalar(0.92);

    // Swing animation arc driven cleanly by player.sword state
    const sw = player.sword;
    const stageDur = Math.max(0.05, sw.stageDuration || 0.18);
    const p = Math.max(0, Math.min(1, sw.timer / stageDur));

    if (sw.stage !== 'idle') {
      if (isRanged) {
        // Bow / Crossbow recoil kick & settle
        const kick = sw.stage === 'windup' ? p * 0.45 : sw.stage === 'active' ? 1.0 - p * 0.3 : (1 - p) * 0.7;
        wz += kick * 0.16;
        wy += kick * 0.04;
        rx += kick * 0.18;
      } else if (sw.kind === 'thrust') {
        if (sw.stage === 'windup') {
          wz += p * 0.22;
          rx -= p * 0.75;
          rz -= p * 0.22;
        } else if (sw.stage === 'active') {
          const lunge = Math.sin(p * Math.PI);
          wx -= lunge * 0.22;
          wy += lunge * 0.12;
          wz -= lunge * 0.56;
          rx -= 0.95;
          ry += 0.25;
          rz = 0.02;
        } else {
          const rec = 1 - p;
          wz -= rec * 0.16;
          rx -= rec * 0.65;
        }
      } else if (sw.kind === 'chop') {
        if (sw.stage === 'windup') {
          wy += p * 0.32;
          wx -= p * 0.12;
          rx += p * 0.55;
          rz -= p * 0.24;
        } else if (sw.stage === 'active') {
          const arc = Math.sin(p * Math.PI * 0.85);
          wx -= 0.18 + arc * 0.12;
          wy += 0.32 - arc * 0.62;
          wz -= arc * 0.32;
          rx += 0.55 - arc * 2.15;
          rz -= 0.24 - arc * 0.3;
        } else {
          const rec = 1 - p;
          wx -= rec * 0.26;
          wy -= rec * 0.24;
          rx -= rec * 1.25;
        }
      } else if (sw.kind === 'slashLeft') {
        if (sw.stage === 'windup') {
          wx -= p * 0.58;
          wy += p * 0.08;
          rz += p * 0.95;
          ry += p * 0.55;
        } else if (sw.stage === 'active') {
          const sweep = 1 - Math.pow(1 - p, 2);
          wx += -0.58 + sweep * 1.05;
          wy += 0.08 - Math.sin(sweep * Math.PI) * 0.12;
          wz -= Math.sin(sweep * Math.PI) * 0.26;
          rx -= Math.sin(sweep * Math.PI) * 0.78;
          ry += 0.55 - sweep * 1.35;
          rz += 0.95 - sweep * 1.95;
        } else {
          const rec = 1 - p;
          wx += rec * 0.34;
          ry -= rec * 0.6;
          rz -= rec * 0.75;
        }
      } else {
        // Default slashRight: classic King's Field sweeping diagonal right-to-left slash!
        if (sw.stage === 'windup') {
          wx += p * 0.18;
          wy += p * 0.22;
          rz -= p * 0.55;
          rx += p * 0.26;
        } else if (sw.stage === 'active') {
          const sweep = 1 - Math.pow(1 - p, 2);
          wx += 0.18 - sweep * 0.96;
          wy += 0.22 - sweep * 0.38;
          wz -= Math.sin(sweep * Math.PI) * 0.3;
          rx += 0.26 - Math.sin(sweep * Math.PI) * 1.05;
          ry += sweep * 0.95;
          rz += -0.55 + sweep * 1.85;
        } else {
          const rec = 1 - p;
          wx -= rec * 0.58;
          wy -= rec * 0.12;
          ry += rec * 0.68;
          rz += rec * 1.05;
        }
      }
    }

    // Subtle crisp hit-impact jolt
    if (hitMarkerTimer > 0.02) {
      wz += Math.sin(hitMarkerTimer * 48) * 0.03;
    }

    this.weaponAnchor.position.set(wx + bobX, wy + bobY, wz);
    this.weaponAnchor.rotation.set(rx, ry, rz);

    // Floating Left-Hand 3D Shield (raises inward when blocking!)
    const targetBlock = shieldBlockFlashTimer > 0.02 ? 1 : 0;
    this.smoothBlock += (targetBlock - this.smoothBlock) * Math.min(1, dt * 16);
    if (this.shieldMesh) {
      this.shieldAnchor.visible = true;
      this.shieldAnchor.scale.setScalar(0.76);
      const sx = -0.53 + this.smoothBlock * 0.26 - bobX * 0.7;
      const sy = -0.38 + this.smoothBlock * 0.18 + bobY * 0.65;
      const sz = -0.95 + this.smoothBlock * 0.1;
      this.shieldAnchor.position.set(sx, sy, sz);
      this.shieldAnchor.rotation.set(
        -0.06 + this.smoothBlock * 0.12,
        0.58 - this.smoothBlock * 0.42,
        -0.05 + this.smoothBlock * 0.08,
      );
    } else {
      this.shieldAnchor.visible = false;
    }
  }

  public dispose(): void {
    if (this.weaponMesh) {
      this.weaponMesh.dispose();
      this.weaponMesh = null;
    }
    if (this.shieldMesh) {
      this.shieldMesh.dispose();
      this.shieldMesh = null;
    }
  }
}

// ---------------------------------------------------------------------------
// 4. LIVE 3D CHARACTER EQUIPMENT DOLL BUILDER (Townsfolk-style PSX 3D Hero!)
// Reflects equipped Head, Body, Legs, Cloak, Gloves, Boots, Weapon & Shield
// ---------------------------------------------------------------------------

export function buildPlayerDollRig(
  equipment: PlayerEquipment,
  appearanceSeed = 1996,
  gender?: 'male' | 'female',
): DisposableMeshGroup & { animate: (nowSec: number) => void } {
  const activeTalisman = equipment.talismanId ? getItemDef(equipment.talismanId) : null;
  const activeForm = activeTalisman?.talismanForm ?? null;
  if (activeForm) {
    return buildShapeshiftedDollRig(activeForm, equipment);
  }

  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const childDisposables: (() => void)[] = [];
  const bucket = { geos };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Deterministic per-run appearance hash so every new run gets a distinct randomized look
  const hashPick = (salt: number, len: number): number => {
    let h = Math.imul((appearanceSeed ^ (salt * 0x9e3779b1)) >>> 0, 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    return h % len;
  };

  const resolvedGender: 'male' | 'female' =
    gender ?? (hashPick(1, 2) === 0 ? 'female' : 'male');
  const isFemale = resolvedGender === 'female';

  const headDef = equipment.headId ? getItemDef(equipment.headId) : null;
  const bodyDef = equipment.bodyId ? getItemDef(equipment.bodyId) : null;
  const legsDef = equipment.legsId ? getItemDef(equipment.legsId) : null;
  const cloakDef = equipment.cloakId ? getItemDef(equipment.cloakId) : null;
  const glovesDef = equipment.glovesId ? getItemDef(equipment.glovesId) : null;
  const bootsDef = equipment.bootsId ? getItemDef(equipment.bootsId) : null;
  const weaponDef = equipment.weaponId ? getItemDef(equipment.weaponId) : null;
  const shieldDef = !weaponDef?.twoHanded && equipment.shieldId ? getItemDef(equipment.shieldId) : null;
  const amuletDef = equipment.amuletId ? getItemDef(equipment.amuletId) : null;

  const skinPalette = ['#d9b59a', '#cca282', '#bd8f6a', '#a97a56', '#8c5e3f', '#6c4730'];
  const hairPalette = ['#1d1b20', '#38251a', '#5b3922', '#7d3622', '#a88454', '#8e7a5a', '#bcc2cc', '#343840'];
  const tunicPalette = ['#4e596a', '#45584a', '#66393c', '#6c5c40', '#564258', '#54514c'];
  const trouserPalette = ['#363a44', '#3d3630', '#2e3836', '#3d333c', '#383633'];

  const skinColor = skinPalette[hashPick(2, skinPalette.length)];
  const hairColor = hairPalette[hashPick(3, hairPalette.length)];
  const baseTunicColor = tunicPalette[hashPick(4, tunicPalette.length)];
  const baseTrouserColor = trouserPalette[hashPick(5, trouserPalette.length)];
  const hairStyle = hashPick(6, 4); // 4 distinct styles per gender
  const femaleSkirtDefault = isFemale && hashPick(7, 2) === 0;

  const isHeavyBody = Boolean(bodyDef && ((bodyDef.encumbrance ?? 0) >= 6 || /plate|mail|scale|brigandine/i.test(bodyDef.name)));
  const isRobeBody = Boolean(bodyDef && /robe|vestment|cassock|mantle|silk/i.test(bodyDef.name));
  const useSkirtSilhouette = isRobeBody || (femaleSkirtDefault && !legsDef && !isHeavyBody);

  const skinMat = trackMat(makeMat(skinColor, { metalness: 0.04, roughness: 0.78 }));
  const hairMat = trackMat(makeMat(hairColor, { metalness: 0.05, roughness: 0.82, doubleSide: true }));
  const bodyMat = trackMat(
    makeMat(bodyDef?.color ?? baseTunicColor, {
      metalness: isHeavyBody ? 0.68 : 0.14,
      roughness: isHeavyBody ? 0.36 : 0.76,
    }),
  );
  const legsMat = trackMat(
    makeMat(legsDef?.color ?? (isRobeBody ? bodyDef?.color ?? baseTunicColor : baseTrouserColor), {
      metalness: legsDef && (legsDef.encumbrance ?? 0) >= 4 ? 0.6 : 0.12,
      roughness: legsDef && (legsDef.encumbrance ?? 0) >= 4 ? 0.42 : 0.8,
    }),
  );
  const bootMat = trackMat(
    makeMat(bootsDef?.color ?? '#2a221c', {
      metalness: bootsDef && /iron|steel|plate|greave/i.test(bootsDef.name) ? 0.62 : 0.15,
      roughness: 0.56,
    }),
  );
  // Dedicated leather belt material so equipping or swapping boots NEVER alters the belt color
  const beltColorHex = '#2c221c';
  const beltMat = trackMat(
    makeMat(beltColorHex, {
      metalness: 0.16,
      roughness: 0.72,
    }),
  );
  const gloveMat = trackMat(
    makeMat(glovesDef?.color ?? skinColor, {
      metalness: glovesDef && /gauntlet|iron|steel|plate/i.test(glovesDef.name) ? 0.65 : 0.15,
      roughness: glovesDef ? 0.45 : 0.78,
    }),
  );
  const trimMat = trackMat(makeMat('#c8a24a', { metalness: 0.74, roughness: 0.32 }));

  group.userData = {
    gender: resolvedGender,
    skinColor,
    hairColor,
    baseTunicColor,
    hairStyle,
    beltColor: beltColorHex,
  };

  // Rare fey heritage roll (~17% have pointed elf ears; most heroes have clean human ears)
  const hasElfEars = hashPick(8, 6) === 0;
  group.userData.hasElfEars = hasElfEars;

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Local high-polygon slender anime-inspired geometry builders (all tracked in bucket.geos for clean disposal)
  const makePleatedSkirt = (pts: THREE.Vector2[], radialSegs: number, pleats: number, amp: number) => {
    const geo = new THREE.LatheGeometry(pts, radialSegs);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const spanY = Math.max(0.001, maxY - minY);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (Math.hypot(x, z) > 0.01) {
        const down = 1 - (y - minY) / spanY;
        const angle = Math.atan2(z, x);
        const fold = 1 + Math.sin(angle * pleats) * amp * (0.25 + 0.75 * down);
        pos.setX(i, x * fold);
        pos.setZ(i, z * fold);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const makeDollBootGeo = () => {
    // Sleek slender pointed fantasy boot/slipper
    const s = new THREE.Shape();
    s.moveTo(-0.078, -0.048);
    s.lineTo(-0.024, -0.048);
    s.lineTo(-0.008, -0.032);
    s.lineTo(0.036, -0.044);
    s.lineTo(0.098, -0.040);
    s.quadraticCurveTo(0.116, -0.028, 0.106, -0.006);
    s.quadraticCurveTo(0.082, 0.018, 0.036, 0.028);
    s.lineTo(0.012, 0.056);
    s.lineTo(-0.058, 0.056);
    s.quadraticCurveTo(-0.08, 0.012, -0.078, -0.048);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: isFemale ? 0.048 : 0.056,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 8,
    });
    geo.translate(0, 0, isFemale ? -0.024 : -0.028);
    geo.rotateY(-Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  };

  const makeDollPalmGeo = () => {
    const s = new THREE.Shape();
    s.moveTo(-0.017, 0.028);
    s.lineTo(0.017, 0.028);
    s.quadraticCurveTo(0.023, 0.006, 0.020, -0.022);
    s.quadraticCurveTo(0.0, -0.028, -0.020, -0.022);
    s.quadraticCurveTo(-0.023, 0.006, -0.017, 0.028);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 6,
    });
    geo.translate(0, 0, -0.007);
    geo.computeVertexNormals();
    return geo;
  };

  const makeDollFingersGeo = () => {
    const s = new THREE.Shape();
    s.moveTo(-0.018, 0.024);
    s.lineTo(0.018, 0.024);
    s.quadraticCurveTo(0.016, -0.008, 0.009, -0.036);
    s.quadraticCurveTo(0.0, -0.044, -0.010, -0.034);
    s.quadraticCurveTo(-0.017, -0.006, -0.018, 0.024);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.009,
      bevelEnabled: true,
      bevelThickness: 0.0045,
      bevelSize: 0.004,
      bevelSegments: 2,
      curveSegments: 6,
    });
    geo.translate(0, 0, -0.0045);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const down = Math.max(0, 0.024 - y);
      pos.setZ(i, z + down * down * 2.2);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const makeDollThumbGeo = () => {
    const geo = new THREE.CylinderGeometry(0.0065, 0.0045, 0.036, 8, 2);
    geo.computeVertexNormals();
    return geo;
  };

  const makeDollCapeGeo = (w: number, h: number) => {
    const geo = new THREE.PlaneGeometry(w, h, 12, 10);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const down = (h * 0.5 - y) / h;
      const flare = 0.78 + down * 0.48;
      const nx = x * flare;
      const normX = x / (w * 0.5);
      const archZ = -Math.pow(Math.abs(normX), 1.65) * (0.06 - down * 0.015) - down * 0.08;
      const foldZ = Math.cos(normX * Math.PI * 2.5) * 0.018 * down;
      pos.setXYZ(i, nx, y, archZ + foldZ);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const makeDollTabardGeo = () => {
    const geo = new THREE.PlaneGeometry(0.145, 0.72, 6, 8);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const down = (0.36 - y) / 0.72;
      const flare = 0.88 + down * 0.24;
      const curveZ = (1 - Math.pow(x / 0.0725, 2)) * 0.02 + down * 0.018;
      pos.setXYZ(i, x * flare, y, curveZ);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const makeDollAnimeHeadGeo = () => {
    // Graceful anime-inspired faceless head (rounded cranium -> slim cheeks -> delicate V-chin; ZERO eyes/mouth!)
    const pts = [
      new THREE.Vector2(0.001, -0.148),
      new THREE.Vector2(isFemale ? 0.024 : 0.028, -0.138),
      new THREE.Vector2(isFemale ? 0.054 : 0.059, -0.112),
      new THREE.Vector2(isFemale ? 0.082 : 0.087, -0.068),
      new THREE.Vector2(isFemale ? 0.102 : 0.107, -0.016),
      new THREE.Vector2(isFemale ? 0.112 : 0.116, 0.038),
      new THREE.Vector2(isFemale ? 0.112 : 0.116, 0.092),
      new THREE.Vector2(isFemale ? 0.100 : 0.104, 0.140),
      new THREE.Vector2(0.075, 0.176),
      new THREE.Vector2(0.036, 0.194),
      new THREE.Vector2(0.001, 0.200),
    ];
    const geo = new THREE.LatheGeometry(pts, 22);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      const y = pos.getY(i);
      let z = pos.getZ(i);
      x *= isFemale ? 0.90 : 0.94;
      if (y < 0.01) {
        const chinT = Math.min(1, (0.01 - y) / 0.158);
        x *= 1 - chinT * (isFemale ? 0.30 : 0.24);
        if (z > 0) {
          z *= 1 + chinT * 0.12;
        } else {
          z *= 1 - chinT * 0.22;
        }
      } else if (z < 0 && y > 0.02) {
        z *= 1.07;
      }
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const makeDollElfEarGeo = () => {
    const s = new THREE.Shape();
    s.moveTo(-0.012, -0.022);
    s.quadraticCurveTo(0.032, -0.018, 0.088, 0.012);
    s.quadraticCurveTo(0.128, 0.042, 0.142, 0.064);
    s.quadraticCurveTo(0.096, 0.056, 0.048, 0.036);
    s.quadraticCurveTo(0.012, 0.028, -0.012, 0.022);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
      curveSegments: 8,
    });
    geo.translate(0, 0, -0.006);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setZ(i, z - Math.max(0, x) * 0.42);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const makeDollBangsGeo = (height = 0.108) => {
    // Sharply parted anime brow bangs with pointed V-strands & framing temple tips!
    const geo = new THREE.CylinderGeometry(0.112, 0.126, height, 20, 5, false, -Math.PI * 0.46, Math.PI * 0.92);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const angle = Math.atan2(x, z);
      const lowerT = Math.max(0, (height * 0.5 - y) / height);
      const partNotch = Math.exp(-Math.pow((angle - 0.08) * 5.2, 2)) * 0.046;
      const spikeWave = Math.abs(Math.sin(angle * 3.8 + 0.35)) * 0.034;
      const templeDrop = Math.pow(Math.abs(angle) / 1.45, 1.8) * 0.036;
      const ny = y + lowerT * (partNotch - spikeWave - templeDrop);
      const flare = 1 + lowerT * 0.05;
      pos.setXYZ(i, x * flare * 0.95, ny, z * flare);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const makeDollWaveLockGeo = (rTop: number, rBot: number, len: number) => {
    const geo = new THREE.CylinderGeometry(rTop, rBot, len, 10, 7);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const wave = Math.sin(y * 12) * 0.01;
      const tipSweep = Math.max(0, -y) * 0.055;
      pos.setXYZ(i, x + wave * 0.45, y, z * 0.62 + wave + tipSweep);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const makeSculptedLimbLathe = (pts: Array<[number, number]>, segs = 14) =>
    new THREE.LatheGeometry(
      pts.map(([r, y]) => new THREE.Vector2(r, y)),
      segs,
    );

  // --- SAILOR MOON / PSX MULTI-PART LONG SLENDER LEGS & SLEEK BOOTS (Hip at 1.04m ≈ 54% of figure height!) ---
  const hipY = 1.04;
  const legKnees: THREE.Group[] = [];
  const legAnkles: THREE.Group[] = [];
  const tScale = isFemale ? 0.82 : 0.92;

  if (useSkirtSilhouette) {
    const skirtPts = isRobeBody
      ? [
          new THREE.Vector2(0.245, 0.05),
          new THREE.Vector2(0.228, 0.22),
          new THREE.Vector2(0.205, 0.44),
          new THREE.Vector2(0.178, 0.66),
          new THREE.Vector2(0.148, 0.88),
          new THREE.Vector2(0.112, 1.07),
        ]
      : [
          // Graceful flared Sailor Moon / PSX pleated tunic skirt revealing long slender legs & sleek boots!
          new THREE.Vector2(0.232, 0.62),
          new THREE.Vector2(0.214, 0.72),
          new THREE.Vector2(0.188, 0.84),
          new THREE.Vector2(0.148, 0.96),
          new THREE.Vector2(0.108, 1.07),
        ];
    addMesh(bodyRoot, makePleatedSkirt(skirtPts, 26, 9, 0.058), legsMat, [0, 0, 0], [0, 0, 0], [1, 1, 1], bucket);
    if (isRobeBody) {
      // Graceful front cloth drape strip for long robes
      const tabardMat = trackMat(makeMat('#dad6ce', { metalness: 0.06, roughness: 0.82, doubleSide: true }));
      addMesh(bodyRoot, makeDollTabardGeo(), tabardMat, [0, 0.60, 0.142], [0, 0, 0], [1, 1.04, 1], bucket);
      addMesh(bodyRoot, makeDollBootGeo(), bootMat, [-0.082, 0.05, 0.028], [0, 0, 0], [0.92, 0.95, 0.95], bucket);
      addMesh(bodyRoot, makeDollBootGeo(), bootMat, [0.082, 0.05, 0.028], [0, 0, 0], [0.92, 0.95, 0.95], bucket);
    } else {
      // Full long sculpted Sailor Moon legs beneath the flared pleated skirt!
      for (const side of [-1, 1]) {
        const lx = side * 0.080;
        const hip = new THREE.Group();
        hip.position.set(lx, hipY, 0);
        bodyRoot.add(hip);

        addMesh(
          hip,
          makeSculptedLimbLathe(
            [
              [0.044 * tScale, -0.25],
              [0.056 * tScale, -0.10],
              [0.066 * tScale, 0.04],
              [0.062 * tScale, 0.14],
            ],
            16,
          ),
          skinMat,
          [0, -0.24, 0],
          [0, 0, 0],
          [1, 1, 1],
          bucket,
        );

        const knee = new THREE.Group();
        knee.position.set(0, -0.50, 0.006);
        knee.rotation.x = 0.035;
        hip.add(knee);
        legKnees.push(knee);

        addMesh(knee, new THREE.IcosahedronGeometry(0.041 * tScale, 2), skinMat, [0, 0, 0.006], [0, 0, 0], [1, 0.94, 1.02], bucket);
        // Sculpted graceful calf -> slender ankle in tall fitted boots or bare/stocking calves
        addMesh(
          knee,
          makeSculptedLimbLathe(
            [
              [0.039 * tScale, -0.13],
              [0.051 * tScale, -0.01],
              [0.050 * tScale, 0.07],
              [0.043 * tScale, 0.13],
            ],
            16,
          ),
          bootsDef ? bootMat : skinMat,
          [0, -0.13, -0.006],
          [0, 0, 0],
          [1, 1, 1],
          bucket,
        );
        addMesh(
          knee,
          makeSculptedLimbLathe(
            [
              [0.027 * tScale, -0.125],
              [0.031 * tScale, -0.03],
              [0.037 * tScale, 0.055],
              [0.040 * tScale, 0.125],
            ],
            16,
          ),
          bootsDef ? bootMat : bootMat,
          [0, -0.36, -0.004],
          [0, 0, 0],
          [1, 1, 1],
          bucket,
        );

        const ankle = new THREE.Group();
        ankle.position.set(0, -0.475, 0);
        ankle.rotation.x = -0.035;
        knee.add(ankle);
        legAnkles.push(ankle);

        addMesh(ankle, new THREE.IcosahedronGeometry(0.029 * tScale, 2), bootMat, [0, 0.006, 0], [0, 0, 0], [1, 1, 1], bucket);
        addMesh(ankle, new THREE.TorusGeometry(0.040 * tScale, 0.008, 10, 18), trimMat, [0, 0.21, 0.004], [Math.PI / 2, 0, 0], [1, 1, 1], bucket);
        addMesh(ankle, makeDollBootGeo(), bootMat, [0, -0.015, 0.026], [0, 0, 0], [0.92, 0.94, 0.94], bucket);
      }
    }
  } else {
    for (const side of [-1, 1]) {
      const lx = side * (isFemale ? 0.080 : 0.092);
      const hip = new THREE.Group();
      hip.position.set(lx, hipY, 0);
      bodyRoot.add(hip);

      // Hip socket + 2-segment long slender sculpted thigh (graceful Sailor Moon / PSX proportions!)
      addMesh(hip, new THREE.IcosahedronGeometry(0.050 * tScale, 2), legsMat, [0, -0.02, 0], [0, 0, 0], [1.04, 0.96, 1.02], bucket);
      addMesh(
        hip,
        makeSculptedLimbLathe(
          [
            [0.053 * tScale, -0.135],
            [0.064 * tScale, -0.025],
            [0.068 * tScale, 0.065],
            [0.062 * tScale, 0.135],
          ],
          16,
        ),
        legsMat,
        [0, -0.138, 0],
        [0, 0, 0],
        [1, 1, 1],
        bucket,
      );
      addMesh(
        hip,
        makeSculptedLimbLathe(
          [
            [0.042 * tScale, -0.13],
            [0.047 * tScale, -0.03],
            [0.053 * tScale, 0.06],
            [0.055 * tScale, 0.13],
          ],
          16,
        ),
        legsMat,
        [0, -0.375, 0],
        [0, 0, 0],
        [1, 1, 1],
        bucket,
      );

      // Articulated Knee Pivot + Patella + 2-segment long sculpted calf & delicate tapered shin
      const knee = new THREE.Group();
      knee.position.set(0, -0.50, 0.008);
      knee.rotation.x = 0.035;
      hip.add(knee);
      legKnees.push(knee);

      addMesh(knee, new THREE.IcosahedronGeometry(0.042 * tScale, 2), legsMat, [0, 0, 0.007], [0, 0, 0], [1, 0.94, 1.03], bucket);
      addMesh(
        knee,
        makeSculptedLimbLathe(
          [
            [0.040 * tScale, -0.13],
            [0.051 * tScale, -0.015],
            [0.052 * tScale, 0.065],
            [0.044 * tScale, 0.13],
          ],
          16,
        ),
        bootsDef ? bootMat : legsMat,
        [0, -0.13, -0.006],
        [0, 0, 0],
        [1, 1, 1],
        bucket,
      );
      addMesh(
        knee,
        makeSculptedLimbLathe(
          [
            [0.028 * tScale, -0.125],
            [0.032 * tScale, -0.03],
            [0.038 * tScale, 0.055],
            [0.041 * tScale, 0.125],
          ],
          16,
        ),
        bootsDef ? bootMat : legsMat,
        [0, -0.36, -0.004],
        [0, 0, 0],
        [1, 1, 1],
        bucket,
      );

      // Articulated Ankle Pivot + Boot Cuff + Sleek Tapered Fantasy Boot
      const ankle = new THREE.Group();
      ankle.position.set(0, -0.475, 0);
      ankle.rotation.x = -0.035;
      knee.add(ankle);
      legAnkles.push(ankle);

      addMesh(ankle, new THREE.IcosahedronGeometry(0.030 * tScale, 2), bootMat, [0, 0.006, 0], [0, 0, 0], [1, 1, 1], bucket);
      addMesh(ankle, new THREE.TorusGeometry(0.042 * tScale, 0.0085, 10, 18), bootMat, [0, 0.07, 0.004], [Math.PI / 2, 0, 0], [1, 1, 1], bucket);
      addMesh(ankle, makeDollBootGeo(), bootMat, [0, -0.015, 0.026], [0, 0, 0], [0.94, 0.94, 0.95], bucket);
    }
  }

  // --- GRACEFUL SAILOR MOON / PSX TORSO, PELVIS GIRDLE, TINY CINCHED WAIST & AMULET ---
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, hipY, 0);
  bodyRoot.add(torsoPivot);

  // Pelvis girdle grounding the slender high waist
  addMesh(
    torsoPivot,
    makeSculptedLimbLathe(
      [
        [isFemale ? 0.108 : 0.116, -0.055],
        [isFemale ? 0.126 : 0.130, -0.008],
        [isFemale ? 0.114 : 0.122, 0.038],
        [isFemale ? 0.090 : 0.106, 0.084],
      ],
      18,
    ),
    legsMat,
    [0, 0.02, 0],
    [0, 0, 0],
    [1, 1, 0.84],
    bucket,
  );

  const torsoPts = isFemale
    ? [
        new THREE.Vector2(0.102, 0.0),
        new THREE.Vector2(0.112, 0.045),
        new THREE.Vector2(0.094, 0.10),
        new THREE.Vector2(0.078, 0.165), // slim subtle waist
        new THREE.Vector2(0.086, 0.235),
        new THREE.Vector2(0.110, 0.315),
        new THREE.Vector2(0.120, 0.380),
        new THREE.Vector2(0.114, 0.440),
        new THREE.Vector2(0.098, 0.486),
        new THREE.Vector2(0.068, 0.520),
        new THREE.Vector2(0.040, 0.548),
      ]
    : [
        new THREE.Vector2(0.098, 0.0),
        new THREE.Vector2(0.110, 0.055),
        new THREE.Vector2(0.102, 0.12),
        new THREE.Vector2(0.094, 0.18), // lean understated PS2 waist
        new THREE.Vector2(0.108, 0.265),
        new THREE.Vector2(0.128, 0.358),
        new THREE.Vector2(0.144, 0.442),
        new THREE.Vector2(0.126, 0.494),
        new THREE.Vector2(0.088, 0.524),
        new THREE.Vector2(0.060, 0.540),
        new THREE.Vector2(0.046, 0.548),
      ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 22);
  {
    const pos = torsoGeo.attributes.position as THREE.BufferAttribute;
    const zFlatten = isFemale ? 0.58 : 0.62;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      let z = pos.getZ(i) * zFlatten;
      if (isFemale && z > 0 && y > 0.29 && y < 0.435) {
        const bustBell = Math.sin(((y - 0.29) / 0.145) * Math.PI);
        z += bustBell * 0.011;
      }
      pos.setZ(i, z);
    }
    pos.needsUpdate = true;
    torsoGeo.computeVertexNormals();
  }
  addMesh(
    torsoPivot,
    torsoGeo,
    bodyMat,
    [0, 0, 0],
    [0, 0, 0],
    [isFemale ? 0.94 : 0.96, 1, 1],
    bucket,
  );
  // Delicate collar trim at base of neck
  addMesh(torsoPivot, new THREE.TorusGeometry(isFemale ? 0.054 : 0.062, 0.008, 10, 20), trimMat, [0, 0.535, 0.003], [Math.PI / 2, 0, 0], [1, 0.84, 1], bucket);

  // Subtle shoulder strap accents on unarmored female hero
  if (isFemale && !isHeavyBody) {
    for (const side of [-1, 1] as const) {
      addMesh(torsoPivot, new THREE.BoxGeometry(0.017, 0.098, 0.082), trimMat, [side * 0.090, 0.448, 0.004], [0, 0, -side * 0.14], [1, 1, 1], bucket);
    }
  }

  // Slim cinched waist belt + refined buckle (flattened Z to match subtle torso, never barrel-like!)
  const beltRadius = isFemale ? 0.090 : 0.106;
  const beltMesh = addMesh(
    torsoPivot,
    new THREE.CylinderGeometry(beltRadius, beltRadius + 0.004, 0.042, 20),
    beltMat,
    [0, 0.135, 0],
    [0, 0, 0],
    [isFemale ? 0.96 : 0.98, 1, 0.60],
    bucket,
  );
  beltMesh.name = 'dollBelt';
  addMesh(torsoPivot, new THREE.BoxGeometry(0.046, 0.044, 0.022), trimMat, [0, 0.135, beltRadius * 0.60], [0, 0, 0], [1, 1, 1], bucket);

  const shoulderX = isFemale ? 0.136 : 0.160;

  if (bodyDef) {
    const armor3d = buildUniqueBodyArmor3D(bodyDef);
    armor3d.group.position.set(0, 0.275, 0);
    armor3d.group.scale.set(isFemale ? 0.66 : 0.74, 0.90, isFemale ? 0.56 : 0.60);
    torsoPivot.add(armor3d.group);
    childDisposables.push(armor3d.dispose);
  }

  if (amuletDef) {
    const amuMat = trackMat(makeMat(amuletDef.color ?? '#facc15', { metalness: 0.7, roughness: 0.2, emissive: amuletDef.color ?? '#facc15', emissiveIntensity: 0.45 }));
    addMesh(torsoPivot, new THREE.TorusGeometry(0.058, 0.008, 10, 20), trimMat, [0, 0.495, 0.015], [Math.PI * 0.44, 0, 0], [1, 0.82, 1], bucket);
    addMesh(torsoPivot, new THREE.OctahedronGeometry(0.026, 0), amuMat, [0, 0.405, 0.098], [0, 0, 0], [1, 1.25, 0.55], bucket);
  }

  // --- EQUIPPED CLOAK (Curved flared mantle with realistic vertical cloth drape!) ---
  if (cloakDef) {
    const cloakMat = trackMat(
      makeMat(cloakDef.color ?? '#5a2232', {
        metalness: 0.1,
        roughness: 0.85,
        doubleSide: true,
      }),
    );
    addMesh(torsoPivot, makeDollCapeGeo(isFemale ? 0.34 : 0.38, 1.02), cloakMat, [0, 0.02, -0.105], [0.08, 0, 0], [1, 1, 1], bucket);
    addMesh(torsoPivot, new THREE.CylinderGeometry(isFemale ? 0.130 : 0.152, isFemale ? 0.155 : 0.178, 0.082, 18), cloakMat, [0, 0.48, -0.012], [0, 0, 0], [1.0, 1, 0.62], bucket);
  }

  // --- SLENDER NECK, PETITE ANIME V-CHIN FACELESS HEAD (~1:7.3 PROPORTIONS) & EXPRESSIVE ANIME HAIR ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.548, 0.008);
  torsoPivot.add(headPivot);

  addMesh(
    headPivot,
    makeSculptedLimbLathe(
      [
        [isFemale ? 0.043 : 0.049, -0.055],
        [isFemale ? 0.034 : 0.040, -0.008],
        [isFemale ? 0.032 : 0.038, 0.04],
        [isFemale ? 0.035 : 0.041, 0.074],
      ],
      14,
    ),
    skinMat,
    [0, 0.048, 0],
    [0, 0, 0],
    [1, 1, 1],
    bucket,
  );
  // Delicate throat choker accent
  if (isFemale || hasElfEars) {
    addMesh(headPivot, new THREE.TorusGeometry(isFemale ? 0.040 : 0.046, 0.0065, 8, 18), trimMat, [0, 0.026, 0], [Math.PI / 2, 0, 0], [1, 1, 1], bucket);
  }

  // Smooth sculpted anime V-chin faceless head (refined petite Sailor Moon / PSX head scale; ZERO eyes/mouth!)
  const headScale = isFemale ? 0.92 : 0.95;
  addMesh(headPivot, makeDollAnimeHeadGeo(), skinMat, [0, 0.205, 0.01], [0, 0, 0], [headScale, headScale * (isFemale ? 1.03 : 1.01), headScale * 1.03], bucket);

  // Rare Pointed Elf Ears OR clean subtle human ears
  const headStyle = resolveHeadgearStyle(headDef);
  const earsVisible = !headStyle || headStyle === 'crownOfWill' || headStyle === 'hellfireCrown' || headStyle === 'crownOfMinraud' || headStyle === 'wizardHat' || headStyle === 'hatPondering' || headStyle === 'hatOfAlchemist' || headStyle === 'kettleHelm';
  if (earsVisible) {
    if (hasElfEars) {
      const earScale = (isFemale ? 0.96 : 0.90) * headScale;
      const leftEar = addMesh(headPivot, makeDollElfEarGeo(), skinMat, [-0.090 * headScale, 0.202, 0.002], [0.05, 0.18, -0.06], [-earScale, earScale, earScale], bucket);
      leftEar.name = 'doll_elf_ear';
      const rightEar = addMesh(headPivot, makeDollElfEarGeo(), skinMat, [0.090 * headScale, 0.202, 0.002], [0.05, -0.18, 0.06], [earScale, earScale, earScale], bucket);
      rightEar.name = 'doll_elf_ear';
      if (isFemale) {
        const jewelMat = trackMat(makeMat('#4ea8de', { metalness: 0.65, roughness: 0.25, emissive: '#2d7fb8', emissiveIntensity: 0.3 }));
        addMesh(headPivot, new THREE.OctahedronGeometry(0.012, 0), jewelMat, [-0.104 * headScale, 0.160, 0.008], [0, 0, 0], [0.8, 1.6, 0.8], bucket);
        addMesh(headPivot, new THREE.OctahedronGeometry(0.012, 0), jewelMat, [0.104 * headScale, 0.160, 0.008], [0, 0, 0], [0.8, 1.6, 0.8], bucket);
      }
    } else {
      const earX = (isFemale ? 0.096 : 0.100) * headScale;
      addMesh(headPivot, new THREE.IcosahedronGeometry(0.017, 2), skinMat, [-earX, 0.202, 0.004], [0, 0, 0], [0.55, 1.25, 0.78], bucket);
      addMesh(headPivot, new THREE.IcosahedronGeometry(0.017, 2), skinMat, [earX, 0.202, 0.004], [0, 0, 0], [0.55, 1.25, 0.78], bucket);
    }
  }

  // Rear skull hair cap so back of head is always covered
  const backCapPts = [
    new THREE.Vector2(0.082, -0.102),
    new THREE.Vector2(0.106, -0.052),
    new THREE.Vector2(0.122, 0.015),
    new THREE.Vector2(0.130, 0.085),
    new THREE.Vector2(0.114, 0.148),
    new THREE.Vector2(0.076, 0.192),
    new THREE.Vector2(0.008, 0.214),
  ];
  const backCapGeo = new THREE.LatheGeometry(backCapPts, 18, Math.PI * 0.48, Math.PI * 1.04);
  const showHairUnderHeadgear =
    !headStyle ||
    headStyle === 'wizardHat' ||
    headStyle === 'hatPondering' ||
    headStyle === 'hatOfAlchemist' ||
    headStyle === 'crownOfWill' ||
    headStyle === 'hellfireCrown' ||
    headStyle === 'crownOfMinraud' ||
    headStyle === 'kettleHelm';

  if (showHairUnderHeadgear) {
    addMesh(headPivot, backCapGeo, hairMat, [0, 0.205, 0.006], [0, 0, 0], [headScale * 1.01, headScale * 1.02, headScale * 1.06], bucket);
  }

  const addFullHairSculpt = (underHatOrCrown = false) => {
    const hs = headScale;
    // Smooth high-segment domed anime hair crown (zero bald spot from any angle!)
    addMesh(headPivot, new THREE.SphereGeometry(0.136 * hs, 18, 14), hairMat, [0, 0.205 + 0.116 * hs, -0.01], [0, 0, 0], [1.04, 0.90, 1.06], bucket);
    // Subtle gold brow circlet on elf-eared bare-headed hero
    if (hasElfEars && !underHatOrCrown) {
      addMesh(headPivot, new THREE.TorusGeometry(0.110 * hs, 0.0065, 8, 22), trimMat, [0, 0.205 + 0.078 * hs, 0.013], [Math.PI / 2 + 0.08, 0, 0], [1, 1.02, 1], bucket);
    }
    if (isFemale) {
      if (hairStyle === 0) {
        // Long sweeping anime hair + parted brow bangs + cheek-framing locks
        for (let k = -2; k <= 2; k++) {
          addMesh(headPivot, makeDollWaveLockGeo(0.034 * hs, 0.009 * hs, 0.48), hairMat, [k * 0.040 * hs, 0.045, -0.102 * hs + Math.abs(k) * 0.012], [0.08, 0, k * 0.045], [1, 1, 1], bucket);
        }
        addMesh(headPivot, makeDollWaveLockGeo(0.028 * hs, 0.007 * hs, 0.34), hairMat, [-0.100 * hs, 0.130, 0.034], [-0.06, 0, 0.09], [1, 1, 1], bucket);
        addMesh(headPivot, makeDollWaveLockGeo(0.028 * hs, 0.007 * hs, 0.34), hairMat, [0.100 * hs, 0.130, 0.034], [-0.06, 0, -0.09], [1, 1, 1], bucket);
        if (!underHatOrCrown) {
          addMesh(headPivot, makeDollBangsGeo(0.106), hairMat, [0, 0.205 + 0.102 * hs, 0.013], [-0.10, 0, 0], [hs, hs, hs], bucket);
        }
      } else if (hairStyle === 1) {
        // Sleek anime parted bob framing the jawline
        addMesh(headPivot, makeDollWaveLockGeo(0.026 * hs, 0.008 * hs, 0.20), hairMat, [-0.098 * hs, 0.192, 0.030], [-0.05, 0, 0.09], [1, 1, 1], bucket);
        addMesh(headPivot, makeDollWaveLockGeo(0.026 * hs, 0.008 * hs, 0.20), hairMat, [0.098 * hs, 0.192, 0.030], [-0.05, 0, -0.09], [1, 1, 1], bucket);
        for (let k = -2; k <= 2; k++) {
          addMesh(headPivot, makeDollWaveLockGeo(0.032 * hs, 0.011 * hs, 0.23), hairMat, [k * 0.040 * hs, 0.165, -0.098 * hs + Math.abs(k) * 0.012], [0.06, 0, k * 0.03], [1, 1, 1], bucket);
        }
        if (!underHatOrCrown) {
          addMesh(headPivot, makeDollBangsGeo(0.110), hairMat, [0, 0.205 + 0.104 * hs, 0.013], [-0.10, 0, 0], [hs, hs, hs], bucket);
        }
      } else if (hairStyle === 2) {
        // Iconic Sailor Moon twin odango buns + sweeping twin-tails + parted fringe!
        if (!underHatOrCrown) {
          for (const side of [-1, 1] as const) {
            addMesh(headPivot, new THREE.SphereGeometry(0.058 * hs, 14, 12), hairMat, [side * 0.118 * hs, 0.205 + 0.155 * hs, -0.052 * hs], [0, 0, 0], [1, 0.96, 1], bucket);
            addMesh(headPivot, new THREE.TorusGeometry(0.040 * hs, 0.010 * hs, 8, 16), trimMat, [side * 0.112 * hs, 0.205 + 0.135 * hs, -0.052 * hs], [0.35, 0, side * 0.4], [1, 1, 1], bucket);
          }
          addMesh(headPivot, makeDollBangsGeo(0.104), hairMat, [0, 0.205 + 0.102 * hs, 0.013], [-0.10, 0, 0], [hs, hs, hs], bucket);
        }
        for (const side of [-1, 1] as const) {
          addMesh(headPivot, makeDollWaveLockGeo(0.038 * hs, 0.010 * hs, 0.56), hairMat, [side * 0.138 * hs, 0.05, -0.095 * hs], [0.14, 0, side * 0.16], [1, 1, 1], bucket);
          addMesh(headPivot, makeDollWaveLockGeo(0.025 * hs, 0.007 * hs, 0.26), hairMat, [side * 0.098 * hs, 0.172, 0.032], [-0.04, 0, -side * 0.08], [1, 1, 1], bucket);
        }
      } else {
        // High ribboned anime ponytail + flowing sweep + cheek-framing locks
        if (!underHatOrCrown) {
          addMesh(headPivot, new THREE.SphereGeometry(0.068 * hs, 14, 12), hairMat, [0, 0.205 + 0.155 * hs, -0.110 * hs], [0, 0, 0], [1, 0.95, 1], bucket);
          addMesh(headPivot, new THREE.TorusGeometry(0.044 * hs, 0.011 * hs, 10, 18), trimMat, [0, 0.205 + 0.125 * hs, -0.122 * hs], [0.4, 0, 0], [1, 1, 1], bucket);
          addMesh(headPivot, makeDollBangsGeo(0.102), hairMat, [0, 0.205 + 0.102 * hs, 0.013], [-0.10, 0, 0], [hs, hs, hs], bucket);
        }
        addMesh(headPivot, makeDollWaveLockGeo(0.048 * hs, 0.011 * hs, 0.46), hairMat, [0, 0.08, -0.148 * hs], [0.22, 0, 0], [1, 1, 1], bucket);
        addMesh(headPivot, makeDollWaveLockGeo(0.026 * hs, 0.007 * hs, 0.30), hairMat, [-0.098 * hs, 0.155, 0.034], [-0.04, 0, 0.08], [1, 1, 1], bucket);
        addMesh(headPivot, makeDollWaveLockGeo(0.026 * hs, 0.007 * hs, 0.30), hairMat, [0.098 * hs, 0.155, 0.034], [-0.04, 0, -0.08], [1, 1, 1], bucket);
      }
    } else {
      if (hairStyle === 0) {
        if (!underHatOrCrown) {
          addMesh(headPivot, makeDollBangsGeo(0.104), hairMat, [0, 0.205 + 0.104 * hs, 0.012], [-0.10, 0, 0], [hs, hs, hs], bucket);
        }
        addMesh(headPivot, makeDollWaveLockGeo(0.025 * hs, 0.008 * hs, 0.18), hairMat, [-0.102 * hs, 0.202, 0.024], [0, 0, 0.08], [1, 1, 1], bucket);
        addMesh(headPivot, makeDollWaveLockGeo(0.025 * hs, 0.008 * hs, 0.18), hairMat, [0.102 * hs, 0.202, 0.024], [0, 0, -0.08], [1, 1, 1], bucket);
      } else if (hairStyle === 1) {
        for (let k = -1; k <= 1; k++) {
          addMesh(headPivot, makeDollWaveLockGeo(0.040 * hs, 0.013 * hs, 0.26), hairMat, [k * 0.050 * hs, 0.128, -0.094 * hs], [0.10, 0, 0], [1, 1, 1], bucket);
        }
        addMesh(headPivot, makeDollWaveLockGeo(0.026 * hs, 0.008 * hs, 0.20), hairMat, [-0.104 * hs, 0.198, 0.026], [0, 0, 0.09], [1, 1, 1], bucket);
        addMesh(headPivot, makeDollWaveLockGeo(0.026 * hs, 0.008 * hs, 0.20), hairMat, [0.104 * hs, 0.198, 0.026], [0, 0, -0.09], [1, 1, 1], bucket);
        if (!underHatOrCrown) {
          addMesh(headPivot, makeDollBangsGeo(0.100), hairMat, [0, 0.205 + 0.104 * hs, 0.012], [-0.10, 0, 0], [hs, hs, hs], bucket);
        }
      } else if (hairStyle === 2) {
        if (!underHatOrCrown) {
          addMesh(headPivot, makeDollBangsGeo(0.094), hairMat, [0, 0.205 + 0.106 * hs, 0.012], [-0.10, 0, 0], [hs, hs, hs], bucket);
        }
      } else {
        addMesh(headPivot, makeDollWaveLockGeo(0.046 * hs, 0.011 * hs, 0.32), hairMat, [0, 0.118, -0.125 * hs], [0.16, 0, 0], [1, 1, 1], bucket);
        addMesh(headPivot, new THREE.TorusGeometry(0.040 * hs, 0.009 * hs, 10, 18), trimMat, [0, 0.215, -0.110 * hs], [0.35, 0, 0], [1, 1, 1], bucket);
        if (!underHatOrCrown) {
          addMesh(headPivot, makeDollBangsGeo(0.100), hairMat, [0, 0.205 + 0.104 * hs, 0.012], [-0.10, 0, 0], [hs, hs, hs], bucket);
        }
      }
    }
  };

  if (showHairUnderHeadgear) {
    addFullHairSculpt(Boolean(headStyle));
  }

  if (headDef) {
    const headgear3d = buildUniqueHeadgear3D(headDef);
    if (headgear3d) {
      headgear3d.group.position.set(0, 0.232, 0.01);
      headgear3d.group.scale.setScalar(headScale * 1.02);
      headPivot.add(headgear3d.group);
      childDisposables.push(headgear3d.dispose);
    }
  }

  // --- DELICATE LIMBER MULTI-PART ARTICULATED ARMS (Graceful Sailor Moon / PSX slender arms & hands!) ---
  const armScale = isFemale ? 0.78 : 0.90;
  const makeUpperArmGeo = () =>
    makeSculptedLimbLathe(
      [
        [0.034 * armScale, -0.148],
        [0.038 * armScale, -0.072],
        [0.044 * armScale, 0.015],
        [0.046 * armScale, 0.092],
        [0.041 * armScale, 0.148],
      ],
      14,
    );
  const makeUpperForearmGeo = () =>
    makeSculptedLimbLathe(
      [
        [0.029 * armScale, -0.076],
        [0.035 * armScale, -0.01],
        [0.038 * armScale, 0.052],
        [0.034 * armScale, 0.076],
      ],
      14,
    );
  const makeLowerForearmGeo = () =>
    makeSculptedLimbLathe(
      [
        [0.022 * armScale, -0.072],
        [0.025 * armScale, -0.02],
        [0.029 * armScale, 0.042],
        [0.030 * armScale, 0.072],
      ],
      14,
    );

  const buildDollArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderX, 0.458, 0);
    torsoPivot.add(shoulder);

    // Slender clavicle/deltoid shoulder cap
    addMesh(shoulder, new THREE.IcosahedronGeometry(0.042 * armScale, 2), bodyMat, [-side * 0.008, 0.004, 0], [0, 0, 0], [0.96, 0.94, 0.92], bucket);
    addMesh(shoulder, makeUpperArmGeo(), bodyMat, [side * 0.005, -0.148, 0], [0, 0, 0], [1, 1, 1], bucket);

    // True Articulated Elbow Pivot
    const elbow = new THREE.Group();
    elbow.position.set(side * 0.01, -0.295, 0);
    shoulder.add(elbow);
    const foreMat = glovesDef ? gloveMat : isFemale && !isHeavyBody && !isRobeBody ? skinMat : bodyMat;
    addMesh(elbow, new THREE.IcosahedronGeometry(0.034 * armScale, 2), foreMat, [0, 0, 0], [0, 0, 0], [1, 1, 1], bucket);
    addMesh(elbow, makeUpperForearmGeo(), foreMat, [0, -0.076, 0], [0, 0, 0], [1, 1, 1], bucket);
    addMesh(elbow, makeLowerForearmGeo(), foreMat, [0, -0.205, 0], [0, 0, 0], [1, 1, 1], bucket);

    // True Articulated Wrist Pivot + Dual Ornamental Wrist Cuffs
    const wrist = new THREE.Group();
    wrist.position.set(0, -0.278, 0.004);
    elbow.add(wrist);
    addMesh(wrist, new THREE.IcosahedronGeometry(0.023 * armScale, 2), gloveMat, [0, 0, 0], [0, 0, 0], [1, 1, 1], bucket);
    const cuffMat = glovesDef ? gloveMat : trimMat;
    addMesh(wrist, new THREE.TorusGeometry(0.030 * armScale, 0.0065, 8, 16), cuffMat, [0, 0.022, 0], [Math.PI / 2, 0, 0], [1, 1, 1], bucket);
    addMesh(wrist, new THREE.TorusGeometry(0.032 * armScale, 0.0055, 8, 16), trimMat, [0, 0.046, 0], [Math.PI / 2, 0, 0], [1, 1, 1], bucket);

    // Multi-Part Sculpted Hand (palm + curled tapered fingers + separate thumb!)
    const hand = new THREE.Group();
    hand.position.set(0, -0.024, 0.006);
    wrist.add(hand);
    addMesh(hand, makeDollPalmGeo(), gloveMat, [0, -0.012, 0], [0, 0, 0], [-side * 0.94, 0.96, 0.94], bucket);
    addMesh(hand, makeDollFingersGeo(), gloveMat, [0, -0.050, 0.004], [-0.14, 0, 0], [-side * 0.94, 0.96, 0.94], bucket);
    addMesh(hand, makeDollThumbGeo(), gloveMat, [-side * 0.019 * armScale, -0.024, 0.013], [-0.28, 0, -side * 0.45], [0.94, 0.96, 0.94], bucket);

    return { shoulder, elbow, wrist, hand };
  };

  // Right arm (viewer-left, -X) holds Weapon; Left arm (viewer-right, +X) holds Shield
  const rightArm = buildDollArm(-1);
  const leftArm = buildDollArm(1);

  rightArm.shoulder.rotation.set(-0.08, 0, -0.06);
  rightArm.elbow.rotation.x = weaponDef ? -0.44 : -0.34;
  rightArm.wrist.rotation.x = -0.10;

  leftArm.shoulder.rotation.set(-0.08, 0, 0.06);
  leftArm.elbow.rotation.x = shieldDef ? -0.48 : -0.32;
  leftArm.wrist.rotation.x = -0.10;

  if (weaponDef) {
    const w3d = buildWeaponMesh3D(weaponDef);
    w3d.group.scale.setScalar(0.72);
    w3d.group.position.set(-0.02, -0.02, 0.05);
    w3d.group.rotation.set(0.62, 0.15, 0.28);
    rightArm.hand.add(w3d.group);
    childDisposables.push(w3d.dispose);
  }

  if (shieldDef) {
    const s3d = buildShieldMesh3D(shieldDef);
    s3d.group.scale.setScalar(0.84);
    s3d.group.position.set(0.08, 0.04, 0.08);
    s3d.group.rotation.set(0, 0.62, 0);
    leftArm.hand.add(s3d.group);
    childDisposables.push(s3d.dispose);
  }

  const animate = (nowSec: number) => {
    const breath = Math.sin(nowSec * 2.1);
    const sway = Math.sin(nowSec * 1.05);
    torsoPivot.position.y = hipY + breath * 0.010;
    torsoPivot.rotation.y = sway * 0.035;
    torsoPivot.rotation.z = breath * 0.012;
    rightArm.shoulder.rotation.x = -0.08 + breath * 0.030;
    rightArm.elbow.rotation.x = (weaponDef ? -0.44 : -0.34) - breath * 0.032;
    rightArm.wrist.rotation.x = -0.10 + breath * 0.038;
    leftArm.shoulder.rotation.x = -0.08 - breath * 0.026;
    leftArm.elbow.rotation.x = (shieldDef ? -0.48 : -0.32) + breath * 0.028;
    leftArm.wrist.rotation.x = -0.10 - breath * 0.038;
    for (let i = 0; i < legKnees.length; i++) {
      const k = 0.038 + breath * (i === 0 ? 0.014 : -0.014);
      legKnees[i].rotation.x = k;
      legAnkles[i].rotation.x = -k * 0.6;
    }
    headPivot.rotation.y = Math.sin(nowSec * 0.85) * 0.095;
    headPivot.rotation.x = Math.sin(nowSec * 1.35) * 0.025;
  };

  return {
    group,
    animate,
    dispose: () => {
      for (const fn of childDisposables) fn();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
