import * as THREE from 'three';
import { getItemDef } from './content';
import {
  buildUniqueBodyArmor3D,
  buildUniqueHeadgear3D,
  buildUniqueShield3D,
  buildUniqueWeapon3D,
} from './gearModels3d';
import { getMeldedSlotsForForm } from './gearPenalties';
import { createRoughSurfaceMaterial, type RoughSurfaceKind } from './roughTextures';
import type { EquipSlotKey, PlayerEquipment, TalismanFormId } from './types';

export interface ShapeshiftDollRig {
  group: THREE.Group;
  animate: (timeSec: number) => void;
  dispose: () => void;
  palette: {
    skinColor: string;
    hairColor: string;
    tunicColor: string;
    pantsColor: string;
    beltColor: string;
  };
}

export interface ShapeshiftWeapon3D {
  group: THREE.Group;
  dispose: () => void;
}

interface BuildCtx {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  childDisposables: (() => void)[];
}

interface FormGearSockets {
  rightHand?: {
    parent: THREE.Object3D;
    pos: [number, number, number];
    rot: [number, number, number];
    scale: number;
  };
  leftHand?: {
    parent: THREE.Object3D;
    pos: [number, number, number];
    rot: [number, number, number];
    scale: number;
  };
  torso?: {
    parent: THREE.Object3D;
    pos: [number, number, number];
    scale: [number, number, number];
  };
  head?: {
    parent: THREE.Object3D;
    pos: [number, number, number];
    scale: [number, number, number];
  };
  cloak?: {
    parent: THREE.Object3D;
    pos: [number, number, number];
    collarPos: [number, number, number];
    scale: [number, number, number];
  };
  legs?: {
    parent: THREE.Object3D;
    leftPos: [number, number, number];
    rightPos: [number, number, number];
    radius: number;
    height: number;
  };
  gloves?: {
    leftParent: THREE.Object3D;
    rightParent: THREE.Object3D;
    leftPos: [number, number, number];
    rightPos: [number, number, number];
    radius: number;
  };
  boots?: {
    parent: THREE.Object3D;
    leftPos: [number, number, number];
    rightPos: [number, number, number];
    scale: [number, number, number];
  };
  amulet?: {
    parent: THREE.Object3D;
    pos: [number, number, number];
    scale: number;
  };
}

function parseColorHex(hex: string | undefined, fallback: number): number {
  if (!hex) return fallback;
  const cleaned = hex.trim().replace(/^#/, '');
  const parsed = Number.parseInt(cleaned, 16);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function mountUnmeldedGear(
  formId: TalismanFormId,
  equipment: PlayerEquipment | undefined,
  sockets: FormGearSockets,
  ctx: BuildCtx,
): void {
  if (!equipment) return;
  const melded = new Set<EquipSlotKey>(getMeldedSlotsForForm(formId));

  const weaponDef = !melded.has('weaponId') && equipment.weaponId ? getItemDef(equipment.weaponId) : null;
  const shieldDef =
    !melded.has('shieldId') && !weaponDef?.twoHanded && equipment.shieldId
      ? getItemDef(equipment.shieldId)
      : null;
  const bodyDef = !melded.has('bodyId') && equipment.bodyId ? getItemDef(equipment.bodyId) : null;
  const headDef = !melded.has('headId') && equipment.headId ? getItemDef(equipment.headId) : null;
  const cloakDef = !melded.has('cloakId') && equipment.cloakId ? getItemDef(equipment.cloakId) : null;
  const legsDef = !melded.has('legsId') && equipment.legsId ? getItemDef(equipment.legsId) : null;
  const glovesDef = !melded.has('glovesId') && equipment.glovesId ? getItemDef(equipment.glovesId) : null;
  const bootsDef = !melded.has('bootsId') && equipment.bootsId ? getItemDef(equipment.bootsId) : null;
  const amuletDef = equipment.amuletId ? getItemDef(equipment.amuletId) : null;

  // 1. Unmelded Weapon
  if (weaponDef && sockets.rightHand) {
    const holder = new THREE.Group();
    holder.name = 'unmelded_weapon';
    holder.position.set(...sockets.rightHand.pos);
    holder.rotation.set(...sockets.rightHand.rot);
    holder.scale.setScalar(sockets.rightHand.scale);
    const w3d = buildUniqueWeapon3D(weaponDef);
    holder.add(w3d.group);
    ctx.childDisposables.push(w3d.dispose);
    sockets.rightHand.parent.add(holder);
  }

  // 2. Unmelded Shield
  if (shieldDef && sockets.leftHand) {
    const holder = new THREE.Group();
    holder.name = 'unmelded_shield';
    holder.position.set(...sockets.leftHand.pos);
    holder.rotation.set(...sockets.leftHand.rot);
    holder.scale.setScalar(sockets.leftHand.scale);
    const s3d = buildUniqueShield3D(shieldDef);
    holder.add(s3d.group);
    ctx.childDisposables.push(s3d.dispose);
    sockets.leftHand.parent.add(holder);
  }

  // 3. Unmelded Body Armor (tailored bespoke 3D armor fitted over creature chest!)
  if (bodyDef && sockets.torso) {
    const holder = new THREE.Group();
    holder.name = 'unmelded_body';
    holder.position.set(...sockets.torso.pos);
    holder.scale.set(...sockets.torso.scale);
    const a3d = buildUniqueBodyArmor3D(bodyDef);
    holder.add(a3d.group);
    ctx.childDisposables.push(a3d.dispose);
    sockets.torso.parent.add(holder);
  }

  // 4. Unmelded Headgear
  if (headDef && sockets.head) {
    const h3d = buildUniqueHeadgear3D(headDef);
    if (h3d) {
      const holder = new THREE.Group();
      holder.name = 'unmelded_head';
      holder.position.set(...sockets.head.pos);
      holder.scale.set(...sockets.head.scale);
      holder.add(h3d.group);
      ctx.childDisposables.push(h3d.dispose);
      sockets.head.parent.add(holder);
    }
  }

  // 5. Unmelded Cloak (rough cloth curved mantle + shoulder collar!)
  if (cloakDef && sockets.cloak) {
    const holder = new THREE.Group();
    holder.name = 'unmelded_cloak';
    const cloakMat = makeMat(ctx, 'roughCloth', parseColorHex(cloakDef.color, 0x5a2232), {
      roughness: 0.88,
      metalness: 0.08,
      doubleSide: true,
    });
    const trimMat = makeMat(ctx, 'agedBronze', 0xc8a24a, { roughness: 0.48, metalness: 0.65 });
    const w = 0.54;
    const h = 0.96;
    const capeGeo = new THREE.PlaneGeometry(w, h, 10, 8);
    const pos = capeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const down = (h * 0.5 - y) / h;
      const flare = 0.82 + down * 0.45;
      const normX = x / (w * 0.5);
      const archZ = -Math.pow(Math.abs(normX), 1.6) * 0.06 - down * 0.09;
      const foldZ = Math.cos(normX * Math.PI * 2.5) * 0.018 * down;
      pos.setXYZ(i, x * flare, y, archZ + foldZ);
    }
    pos.needsUpdate = true;
    capeGeo.computeVertexNormals();
    addPart(holder, ctx, capeGeo, cloakMat, sockets.cloak.pos, [0.1, 0, 0], sockets.cloak.scale);
    addPart(
      holder,
      ctx,
      new THREE.TorusGeometry(0.24 * sockets.cloak.scale[0], 0.036, 7, 16, Math.PI * 1.4),
      cloakMat,
      sockets.cloak.collarPos,
      [Math.PI / 2, 0, Math.PI * 0.8],
      [1, 1, 1],
    );
    addPart(
      holder,
      ctx,
      new THREE.OctahedronGeometry(0.036, 0),
      trimMat,
      [sockets.cloak.collarPos[0], sockets.cloak.collarPos[1] - 0.03, sockets.cloak.collarPos[2] + 0.22 * sockets.cloak.scale[0]],
    );
    sockets.cloak.parent.add(holder);
  }

  // 6. Unmelded Leg Armor (sculpted cuisses/greaves + knee cops strapped around thighs!)
  if (legsDef && sockets.legs) {
    const holder = new THREE.Group();
    holder.name = 'unmelded_legs';
    const isMetal = (legsDef.encumbrance ?? 0) >= 4 || /plate|mail|iron|steel|greave/i.test(legsDef.name);
    const legMat = makeMat(
      ctx,
      isMetal ? 'roughSteel' : 'roughLeather',
      parseColorHex(legsDef.color, 0x525c6b),
      {
        metalness: isMetal ? 0.62 : 0.12,
        roughness: isMetal ? 0.48 : 0.82,
      },
    );
    const strapMat = makeMat(ctx, 'roughLeather', 0x2c221a, { roughness: 0.88 });
    const r = sockets.legs.radius;
    const h = sockets.legs.height;
    for (const lp of [sockets.legs.leftPos, sockets.legs.rightPos]) {
      addPart(holder, ctx, new THREE.CylinderGeometry(r * 1.06, r * 0.94, h, 10), legMat, lp);
      addPart(holder, ctx, new THREE.TorusGeometry(r * 1.04, 0.016, 6, 14), strapMat, [lp[0], lp[1] + h * 0.34, lp[2]], [Math.PI / 2, 0, 0]);
      addPart(holder, ctx, new THREE.TorusGeometry(r * 0.98, 0.016, 6, 14), strapMat, [lp[0], lp[1] - h * 0.34, lp[2]], [Math.PI / 2, 0, 0]);
      addPart(holder, ctx, new THREE.DodecahedronGeometry(r * 0.56, 0), legMat, [lp[0], lp[1] - h * 0.42, lp[2] + r * 0.72], [0, 0, 0], [1, 0.85, 0.6]);
    }
    sockets.legs.parent.add(holder);
  }

  // 7. Unmelded Gloves / Gauntlets (fitted armored cuffs & knuckle guards)
  if (glovesDef && sockets.gloves) {
    const isMetal = /gauntlet|iron|steel|plate|mail/i.test(glovesDef.name);
    const gloveMat = makeMat(
      ctx,
      isMetal ? 'roughSteel' : 'roughLeather',
      parseColorHex(glovesDef.color, 0x646e7d),
      {
        metalness: isMetal ? 0.65 : 0.14,
        roughness: isMetal ? 0.45 : 0.8,
      },
    );
    const r = sockets.gloves.radius;
    const leftHolder = new THREE.Group();
    leftHolder.name = 'unmelded_gloves';
    addPart(leftHolder, ctx, new THREE.CylinderGeometry(r * 1.06, r * 0.92, 0.18, 9), gloveMat, sockets.gloves.leftPos);
    addPart(leftHolder, ctx, new THREE.TorusGeometry(r * 1.12, 0.018, 6, 12), gloveMat, [sockets.gloves.leftPos[0], sockets.gloves.leftPos[1] + 0.07, sockets.gloves.leftPos[2]], [Math.PI / 2, 0, 0]);
    sockets.gloves.leftParent.add(leftHolder);

    const rightHolder = new THREE.Group();
    rightHolder.name = 'unmelded_gloves_right';
    addPart(rightHolder, ctx, new THREE.CylinderGeometry(r * 1.06, r * 0.92, 0.18, 9), gloveMat, sockets.gloves.rightPos);
    addPart(rightHolder, ctx, new THREE.TorusGeometry(r * 1.12, 0.018, 6, 12), gloveMat, [sockets.gloves.rightPos[0], sockets.gloves.rightPos[1] + 0.07, sockets.gloves.rightPos[2]], [Math.PI / 2, 0, 0]);
    sockets.gloves.rightParent.add(rightHolder);
  }

  // 8. Unmelded Boots (fitted sabatons / leather boots)
  if (bootsDef && sockets.boots) {
    const holder = new THREE.Group();
    holder.name = 'unmelded_boots';
    const isMetal = /iron|steel|plate|greave|sabaton/i.test(bootsDef.name);
    const bootMat = makeMat(
      ctx,
      isMetal ? 'roughSteel' : 'roughLeather',
      parseColorHex(bootsDef.color, 0x3b2c22),
      {
        metalness: isMetal ? 0.64 : 0.16,
        roughness: isMetal ? 0.48 : 0.78,
      },
    );
    for (const bp of [sockets.boots.leftPos, sockets.boots.rightPos]) {
      addPart(holder, ctx, new THREE.BoxGeometry(0.18, 0.14, 0.28), bootMat, bp, [0, 0, 0], sockets.boots.scale);
      addPart(holder, ctx, new THREE.CylinderGeometry(0.095, 0.1, 0.16, 8), bootMat, [bp[0], bp[1] + 0.11 * sockets.boots.scale[1], bp[2] - 0.04], [0, 0, 0], sockets.boots.scale);
    }
    sockets.boots.parent.add(holder);
  }

  // 9. Jewelry (Amulet always remains active & visible on non-fully-melded forms)
  if (amuletDef && sockets.amulet) {
    const holder = new THREE.Group();
    holder.name = 'unmelded_amulet';
    const amuColor = parseColorHex(amuletDef.color, 0xfacc15);
    const amuMat = makeMat(ctx, 'glowingEmber', amuColor, {
      emissive: amuColor,
      emissiveIntensity: 0.55,
      metalness: 0.6,
      roughness: 0.35,
    });
    const chainMat = makeMat(ctx, 'agedBronze', 0xc8a24a, { metalness: 0.7, roughness: 0.45 });
    const s = sockets.amulet.scale;
    addPart(holder, ctx, new THREE.TorusGeometry(0.09 * s, 0.012 * s, 7, 14), chainMat, [sockets.amulet.pos[0], sockets.amulet.pos[1] + 0.06 * s, sockets.amulet.pos[2] - 0.04], [Math.PI * 0.45, 0, 0]);
    addPart(holder, ctx, new THREE.OctahedronGeometry(0.045 * s, 0), amuMat, sockets.amulet.pos, [0, 0, 0], [1, 1.25, 0.65]);
    sockets.amulet.parent.add(holder);
  }
}

function makeMat(
  ctx: BuildCtx,
  kind: RoughSurfaceKind,
  color: number,
  opts?: {
    roughness?: number;
    metalness?: number;
    emissive?: number;
    emissiveIntensity?: number;
    bumpScale?: number;
    doubleSide?: boolean;
    repeat?: [number, number];
  },
): THREE.MeshStandardMaterial {
  const m = createRoughSurfaceMaterial(kind, {
    color,
    roughness: opts?.roughness,
    metalness: opts?.metalness,
    emissive: opts?.emissive,
    emissiveIntensity: opts?.emissiveIntensity,
    bumpScale: opts?.bumpScale,
    repeat: opts?.repeat,
  });
  if (opts?.doubleSide) m.side = THREE.DoubleSide;
  ctx.mats.push(m);
  return m;
}

function addPart(
  parent: THREE.Object3D,
  ctx: BuildCtx,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
  scl: [number, number, number] = [1, 1, 1],
  name?: string,
): THREE.Mesh {
  ctx.geos.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.scale.set(scl[0], scl[1], scl[2]);
  if (name) mesh.name = name;
  parent.add(mesh);
  return mesh;
}

/**
 * Completely transforms the 3D character doll into the active Talisman Shapeshift creature,
 * tailored to melded slots: melded body parts become purely the shifted creature, while all
 * unmelded equipped weapons, shields, armor, cloaks, and headgear remain visibly worn/wielded!
 */
export function buildShapeshiftedDollRig(
  formId: TalismanFormId,
  equipment?: PlayerEquipment,
): ShapeshiftDollRig {
  const group = new THREE.Group();
  group.name = `shapeshiftDoll_${formId}`;
  const ctx: BuildCtx = { geos: [], mats: [], childDisposables: [] };
  let sockets: FormGearSockets = {};

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Animation hooks populated per creature
  let animFn: (t: number) => void = (t) => {
    bodyRoot.position.y = Math.sin(t * 2.1) * 0.015;
  };

  let palette = {
    skinColor: '#6b4428',
    hairColor: '#3a2214',
    tunicColor: '#5a3820',
    pantsColor: '#482d1a',
    beltColor: '#2c1c10',
  };

  if (formId === 'beast') {
    // =========================================================================
    // BEAST FORM -> HULKING GRIZZLY BEAR (rearing upright, snout, ears, paws & claws!)
    // =========================================================================
    palette = {
      skinColor: '#6d472a',
      hairColor: '#4a2d18',
      tunicColor: '#6d472a',
      pantsColor: '#56361f',
      beltColor: '#3a2212',
    };
    const furMat = makeMat(ctx, 'roughLeather', 0x6b4528, { roughness: 0.94, bumpScale: 0.085 });
    const darkFurMat = makeMat(ctx, 'roughLeather', 0x472c18, { roughness: 0.96, bumpScale: 0.095 });
    const muzzleMat = makeMat(ctx, 'roughLeather', 0x9b7450, { roughness: 0.9, bumpScale: 0.065 });
    const noseMat = makeMat(ctx, 'charredSoot', 0x181312, { roughness: 0.72 });
    const clawMat = makeMat(ctx, 'weatheredBone', 0xe5d9be, { roughness: 0.84, metalness: 0.06 });
    const eyeMat = makeMat(ctx, 'glowingEmber', 0xf59e0b, {
      emissive: 0xd97706,
      emissiveIntensity: 0.85,
      roughness: 0.4,
    });

    // Heavy plantigrade bear hind legs & clawed paws grounded at y = 0
    for (const side of [-1, 1] as const) {
      const lx = side * 0.22;
      addPart(bodyRoot, ctx, new THREE.CylinderGeometry(0.16, 0.13, 0.44, 8), darkFurMat, [lx, 0.5, -0.02], [0.1, 0, -side * 0.06]);
      addPart(bodyRoot, ctx, new THREE.CylinderGeometry(0.13, 0.11, 0.34, 8), furMat, [lx, 0.22, 0.02]);
      // Wide bear foot pad + 4 curved claws
      addPart(bodyRoot, ctx, new THREE.BoxGeometry(0.22, 0.12, 0.32), darkFurMat, [lx, 0.06, 0.07]);
      for (let c = -1.5; c <= 1.5; c += 1) {
        addPart(
          bodyRoot,
          ctx,
          new THREE.ConeGeometry(0.022, 0.11, 5),
          clawMat,
          [lx + c * 0.048, 0.055, 0.25],
          [Math.PI * 0.46, 0, 0],
        );
      }
    }

    // Massive shaggy bear belly, barrel chest, and humped ursine shoulders
    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.68, 0);
    bodyRoot.add(torsoPivot);

    addPart(torsoPivot, ctx, new THREE.DodecahedronGeometry(0.36, 1), furMat, [0, 0.22, 0.02], [0, 0, 0], [1.14, 1.12, 0.96]);
    addPart(torsoPivot, ctx, new THREE.DodecahedronGeometry(0.39, 1), darkFurMat, [0, 0.56, 0.04], [0, 0, 0], [1.18, 0.95, 1.0]);
    // Shaggy shoulder ruff & grizzly dorsal hump
    addPart(torsoPivot, ctx, new THREE.DodecahedronGeometry(0.26, 1), darkFurMat, [0, 0.72, -0.14], [0, 0, 0], [1.3, 0.8, 0.92]);
    // Lighter chest patch
    addPart(torsoPivot, ctx, new THREE.DodecahedronGeometry(0.24, 1), muzzleMat, [0, 0.46, 0.24], [0, 0, 0], [0.95, 1.15, 0.45]);
    // Stubby bear tail at rear
    addPart(torsoPivot, ctx, new THREE.DodecahedronGeometry(0.11, 0), darkFurMat, [0, 0.04, -0.35], [0, 0, 0], [1.0, 0.9, 1.1]);

    // Sculpted Grizzly Bear Head (cranium, rounded ears, snout, wet nose, jaw & fangs!)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.88, 0.18);
    torsoPivot.add(headPivot);

    addPart(headPivot, ctx, new THREE.DodecahedronGeometry(0.24, 1), furMat, [0, 0.14, 0.02], [0, 0, 0], [1.08, 0.96, 1.05]);
    // Cheek ruffs
    for (const side of [-1, 1] as const) {
      addPart(headPivot, ctx, new THREE.ConeGeometry(0.12, 0.18, 6), darkFurMat, [side * 0.2, 0.06, 0.02], [0, 0, -side * 1.15]);
      // Iconic rounded grizzly bear ears!
      addPart(headPivot, ctx, new THREE.CylinderGeometry(0.082, 0.072, 0.055, 8), darkFurMat, [side * 0.18, 0.34, -0.02], [Math.PI * 0.45, side * 0.18, -side * 0.35]);
      addPart(headPivot, ctx, new THREE.CylinderGeometry(0.046, 0.042, 0.06, 7), muzzleMat, [side * 0.18, 0.335, 0.005], [Math.PI * 0.45, side * 0.18, -side * 0.35]);
      // Fierce amber bear eyes under heavy brow ridge
      addPart(headPivot, ctx, new THREE.BoxGeometry(0.11, 0.048, 0.08), darkFurMat, [side * 0.095, 0.21, 0.19], [0.1, 0, -side * 0.15]);
      addPart(headPivot, ctx, new THREE.OctahedronGeometry(0.028, 0), eyeMat, [side * 0.09, 0.17, 0.215]);
    }
    // Protruding ursine muzzle + dark nose + hinged lower jaw + white canine fangs
    addPart(headPivot, ctx, new THREE.BoxGeometry(0.19, 0.14, 0.22), muzzleMat, [0, 0.11, 0.24]);
    addPart(headPivot, ctx, new THREE.DodecahedronGeometry(0.064, 0), noseMat, [0, 0.145, 0.35], [0, 0, 0], [1.25, 0.85, 0.85]);
    const bearJaw = new THREE.Group();
    bearJaw.position.set(0, 0.03, 0.18);
    headPivot.add(bearJaw);
    addPart(bearJaw, ctx, new THREE.BoxGeometry(0.16, 0.075, 0.19), darkFurMat, [0, -0.02, 0.06]);
    for (const side of [-1, 1] as const) {
      addPart(headPivot, ctx, new THREE.ConeGeometry(0.018, 0.072, 5), clawMat, [side * 0.056, 0.032, 0.31], [Math.PI, 0, 0]);
      addPart(bearJaw, ctx, new THREE.ConeGeometry(0.016, 0.06, 5), clawMat, [side * 0.052, 0.032, 0.12]);
    }

    // Muscular bear forelimbs with huge clawed paws
    const leftArm = new THREE.Group();
    leftArm.position.set(0.42, 0.62, 0.06);
    torsoPivot.add(leftArm);
    const rightArm = new THREE.Group();
    rightArm.position.set(-0.42, 0.62, 0.06);
    torsoPivot.add(rightArm);

    for (const [arm, side] of [
      [leftArm, 1],
      [rightArm, -1],
    ] as const) {
      addPart(arm, ctx, new THREE.CylinderGeometry(0.145, 0.12, 0.38, 8), darkFurMat, [side * 0.04, -0.15, 0.02], [0.18, 0, side * 0.2]);
      addPart(arm, ctx, new THREE.CylinderGeometry(0.12, 0.105, 0.34, 8), furMat, [side * 0.08, -0.42, 0.14], [-0.55, 0, side * 0.1]);
      // Wide shaggy bear paw + 4 razor claws
      addPart(arm, ctx, new THREE.BoxGeometry(0.19, 0.14, 0.22), darkFurMat, [side * 0.09, -0.56, 0.25], [-0.25, 0, 0]);
      for (let c = -1.5; c <= 1.5; c += 1) {
        addPart(
          arm,
          ctx,
          new THREE.ConeGeometry(0.02, 0.12, 5),
          clawMat,
          [side * 0.09 + c * 0.042, -0.6, 0.38],
          [Math.PI * 0.56, 0, 0],
        );
      }
    }

    sockets = {
      rightHand: { parent: rightArm, pos: [-0.11, -0.55, 0.3], rot: [0.68, 0.14, 0.24], scale: 0.86 },
      leftHand: { parent: leftArm, pos: [0.16, -0.46, 0.28], rot: [0, 0.62, 0], scale: 0.96 },
      torso: { parent: torsoPivot, pos: [0, 0.42, 0.03], scale: [1.52, 1.32, 1.56] },
      cloak: { parent: torsoPivot, pos: [0, 0.14, -0.34], collarPos: [0, 0.68, -0.02], scale: [1.35, 1.08, 1.1] },
      legs: { parent: bodyRoot, leftPos: [0.22, 0.46, -0.01], rightPos: [-0.22, 0.46, -0.01], radius: 0.175, height: 0.34 },
      amulet: { parent: torsoPivot, pos: [0, 0.62, 0.35], scale: 1.25 },
    };

    animFn = (t) => {
      torsoPivot.position.y = 0.68 + Math.sin(t * 2.2) * 0.022;
      torsoPivot.rotation.x = Math.sin(t * 1.1) * 0.035;
      headPivot.rotation.y = Math.sin(t * 1.3) * 0.14;
      bearJaw.rotation.x = 0.08 + Math.max(0, Math.sin(t * 2.2)) * 0.14;
      leftArm.rotation.x = -0.1 + Math.sin(t * 2.2) * 0.09;
      rightArm.rotation.x = -0.1 - Math.sin(t * 2.2) * 0.09;
    };
  } else if (formId === 'dragon') {
    // =========================================================================
    // DRAGON FORM -> WINGED HORNED SCALED FIRE-DRAKE!
    // =========================================================================
    palette = {
      skinColor: '#b93818',
      hairColor: '#451a12',
      tunicColor: '#c2410c',
      pantsColor: '#7c2d12',
      beltColor: '#f59e0b',
    };
    const scaleMat = makeMat(ctx, 'chitin', 0xb8361c, { roughness: 0.72, metalness: 0.18, bumpScale: 0.085 });
    const bellyMat = makeMat(ctx, 'roughLeather', 0xd8a14c, { roughness: 0.85, bumpScale: 0.06 });
    const wingMemMat = makeMat(ctx, 'roughLeather', 0x6b1e16, { roughness: 0.88, doubleSide: true, bumpScale: 0.065 });
    const hornMat = makeMat(ctx, 'weatheredBone', 0xd9cbb0, { roughness: 0.82 });
    const emberMat = makeMat(ctx, 'glowingEmber', 0xff9b26, {
      emissive: 0xff5a12,
      emissiveIntensity: 1.0,
      roughness: 0.35,
    });

    // Digitigrade clawed legs
    for (const side of [-1, 1] as const) {
      const lx = side * 0.2;
      addPart(bodyRoot, ctx, new THREE.CylinderGeometry(0.13, 0.09, 0.44, 7), scaleMat, [lx, 0.48, -0.05], [-0.28, 0, -side * 0.08]);
      addPart(bodyRoot, ctx, new THREE.CylinderGeometry(0.085, 0.075, 0.36, 7), scaleMat, [lx, 0.2, -0.02], [0.22, 0, 0]);
      addPart(bodyRoot, ctx, new THREE.BoxGeometry(0.18, 0.09, 0.26), scaleMat, [lx, 0.045, 0.08]);
      for (let c = -1; c <= 1; c++) {
        addPart(bodyRoot, ctx, new THREE.ConeGeometry(0.024, 0.12, 5), hornMat, [lx + c * 0.055, 0.045, 0.23], [Math.PI * 0.48, 0, 0]);
      }
    }

    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.68, 0);
    bodyRoot.add(torsoPivot);

    // Muscular draconic chest + golden plated underbelly
    addPart(torsoPivot, ctx, new THREE.CylinderGeometry(0.28, 0.22, 0.62, 8), scaleMat, [0, 0.34, 0], [0.12, 0, 0], [1.15, 1, 0.92]);
    for (let r = 0; r < 4; r++) {
      addPart(torsoPivot, ctx, new THREE.BoxGeometry(0.26 - r * 0.02, 0.11, 0.07), bellyMat, [0, 0.12 + r * 0.14, 0.23 - r * 0.01]);
      // Dorsal spine crest plates
      addPart(torsoPivot, ctx, new THREE.ConeGeometry(0.045, 0.16, 4), hornMat, [0, 0.12 + r * 0.15, -0.24], [-1.05, 0, 0]);
    }

    // Sweeping segmented spiked tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.08, -0.22);
    torsoPivot.add(tailPivot);
    for (let s = 0; s < 5; s++) {
      const rTop = 0.13 - s * 0.02;
      addPart(tailPivot, ctx, new THREE.ConeGeometry(rTop, 0.24, 6), scaleMat, [0, -0.12 - s * 0.09, -0.14 - s * 0.16], [-1.15 + s * 0.12, 0, 0]);
      addPart(tailPivot, ctx, new THREE.ConeGeometry(0.026, 0.1, 4), hornMat, [0, -0.05 - s * 0.09, -0.14 - s * 0.16], [-0.4, 0, 0]);
    }

    // Arched serpentine dragon neck + horned fanged drake skull
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.68, 0.08);
    torsoPivot.add(headPivot);
    addPart(headPivot, ctx, new THREE.CylinderGeometry(0.11, 0.16, 0.34, 7), scaleMat, [0, 0.14, 0.03], [0.22, 0, 0]);
    addPart(headPivot, ctx, new THREE.BoxGeometry(0.24, 0.18, 0.28), scaleMat, [0, 0.34, 0.12]);
    addPart(headPivot, ctx, new THREE.BoxGeometry(0.16, 0.12, 0.26), scaleMat, [0, 0.31, 0.33]);
    addPart(headPivot, ctx, new THREE.BoxGeometry(0.14, 0.06, 0.23), bellyMat, [0, 0.22, 0.3]);
    // Glowing dragon throat & fierce eyes
    addPart(headPivot, ctx, new THREE.OctahedronGeometry(0.06, 0), emberMat, [0, 0.26, 0.27]);
    for (const side of [-1, 1] as const) {
      addPart(headPivot, ctx, new THREE.OctahedronGeometry(0.032, 0), emberMat, [side * 0.1, 0.38, 0.24]);
      // Swept curved dragon horns
      addPart(headPivot, ctx, new THREE.ConeGeometry(0.04, 0.36, 5), hornMat, [side * 0.13, 0.48, -0.04], [-0.95, 0, -side * 0.32]);
      addPart(headPivot, ctx, new THREE.ConeGeometry(0.024, 0.18, 4), hornMat, [side * 0.15, 0.36, -0.02], [-1.25, 0, -side * 0.55]);
      // Fangs
      addPart(headPivot, ctx, new THREE.ConeGeometry(0.016, 0.075, 4), hornMat, [side * 0.055, 0.24, 0.41], [Math.PI, 0, 0]);
    }

    // Spread leathery Dragon Wings!
    const leftWing = new THREE.Group();
    leftWing.position.set(0.22, 0.54, -0.18);
    torsoPivot.add(leftWing);
    const rightWing = new THREE.Group();
    rightWing.position.set(-0.22, 0.54, -0.18);
    torsoPivot.add(rightWing);
    for (const [wing, side] of [
      [leftWing, 1],
      [rightWing, -1],
    ] as const) {
      addPart(wing, ctx, new THREE.CylinderGeometry(0.032, 0.042, 0.56, 6), scaleMat, [side * 0.24, 0.2, -0.06], [-0.15, -side * 0.35, -side * 0.88]);
      addPart(wing, ctx, new THREE.CylinderGeometry(0.022, 0.03, 0.58, 5), scaleMat, [side * 0.58, 0.24, -0.1], [-0.12, -side * 0.45, -side * 1.48]);
      // Tapered wing membrane panels
      addPart(wing, ctx, new THREE.ConeGeometry(0.32, 0.56, 3), wingMemMat, [side * 0.26, 0.02, -0.1], [0.1, -side * 0.35, -side * 0.32], [1.0, 1.0, 0.16]);
      addPart(wing, ctx, new THREE.ConeGeometry(0.28, 0.62, 3), wingMemMat, [side * 0.56, 0.04, -0.14], [0.12, -side * 0.48, -side * 0.68], [1.0, 1.0, 0.14]);
      addPart(wing, ctx, new THREE.ConeGeometry(0.026, 0.12, 4), hornMat, [side * 0.44, 0.41, -0.06], [0, 0, -side * 0.4]);
    }

    // Taloned draconic forelimbs
    for (const side of [-1, 1] as const) {
      addPart(torsoPivot, ctx, new THREE.CylinderGeometry(0.09, 0.072, 0.38, 7), scaleMat, [side * 0.34, 0.44, 0.08], [0.42, 0, side * 0.22]);
      addPart(torsoPivot, ctx, new THREE.CylinderGeometry(0.072, 0.06, 0.32, 7), scaleMat, [side * 0.38, 0.2, 0.22], [-0.45, 0, side * 0.1]);
      for (let c = -1; c <= 1; c++) {
        addPart(torsoPivot, ctx, new THREE.ConeGeometry(0.018, 0.11, 4), hornMat, [side * 0.38 + c * 0.04, 0.08, 0.35], [Math.PI * 0.55, 0, 0]);
      }
    }

    animFn = (t) => {
      torsoPivot.position.y = 0.68 + Math.sin(t * 2.0) * 0.02;
      leftWing.rotation.y = Math.sin(t * 2.0) * 0.22;
      rightWing.rotation.y = -Math.sin(t * 2.0) * 0.22;
      tailPivot.rotation.y = Math.sin(t * 1.7) * 0.24;
      headPivot.rotation.y = Math.sin(t * 1.1) * 0.14;
    };
  } else if (formId === 'serpent') {
    // =========================================================================
    // SERPENT FORM -> COILED HOODED GREAT COBRA / GIANT SERPENT (no legs!)
    // =========================================================================
    palette = {
      skinColor: '#2f8a4e',
      hairColor: '#1d5e34',
      tunicColor: '#2f8a4e',
      pantsColor: '#1f5e36',
      beltColor: '#c9a84c',
    };
    const scaleMat = makeMat(ctx, 'chitin', 0x2d8a4d, { roughness: 0.66, metalness: 0.16, bumpScale: 0.085 });
    const darkScaleMat = makeMat(ctx, 'chitin', 0x1b5230, { roughness: 0.74, metalness: 0.14, bumpScale: 0.09 });
    const bellyMat = makeMat(ctx, 'roughLeather', 0xd6c478, { roughness: 0.82, bumpScale: 0.06 });
    const fangMat = makeMat(ctx, 'weatheredBone', 0xf0ebd8, { roughness: 0.72 });
    const eyeMat = makeMat(ctx, 'glowingEmber', 0xfacc15, { emissive: 0xeab308, emissiveIntensity: 0.95 });
    const tongueMat = makeMat(ctx, 'glowingEmber', 0xef4444, { emissive: 0xb91c1c, emissiveIntensity: 0.45 });

    // Coiled muscular serpent rings stacked from pedestal
    addPart(bodyRoot, ctx, new THREE.TorusGeometry(0.36, 0.135, 8, 16), scaleMat, [0, 0.14, 0], [Math.PI / 2, 0, 0]);
    addPart(bodyRoot, ctx, new THREE.TorusGeometry(0.28, 0.115, 8, 14), darkScaleMat, [0, 0.34, -0.02], [Math.PI / 2 + 0.08, 0, 0.3]);
    addPart(bodyRoot, ctx, new THREE.ConeGeometry(0.085, 0.38, 6), scaleMat, [0.32, 0.12, 0.22], [0.2, 0.4, -1.25]);

    // S-curved rising serpent torso & broad flared cobra hood
    const upperCoil = new THREE.Group();
    upperCoil.position.set(0, 0.44, 0);
    bodyRoot.add(upperCoil);

    addPart(upperCoil, ctx, new THREE.CylinderGeometry(0.16, 0.21, 0.42, 8), scaleMat, [0, 0.2, -0.05], [-0.2, 0, 0]);
    addPart(upperCoil, ctx, new THREE.CylinderGeometry(0.145, 0.165, 0.48, 8), scaleMat, [0, 0.6, 0.03], [0.22, 0, 0]);
    for (let i = 0; i < 6; i++) {
      addPart(upperCoil, ctx, new THREE.BoxGeometry(0.18 - i * 0.01, 0.075, 0.07), bellyMat, [0, 0.18 + i * 0.13, 0.14 + (i > 2 ? 0.04 : 0)]);
    }

    // Wide flared cobra hood + viper head
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.88, 0.1);
    upperCoil.add(headPivot);

    addPart(headPivot, ctx, new THREE.DodecahedronGeometry(0.34, 1), darkScaleMat, [0, 0.06, -0.06], [0.1, 0, 0], [1.28, 1.05, 0.28]);
    addPart(headPivot, ctx, new THREE.DodecahedronGeometry(0.26, 1), bellyMat, [0, 0.04, 0.01], [0.1, 0, 0], [1.05, 0.9, 0.18]);
    // Wedge viper head + slit yellow eyes + twin venom fangs + forked tongue
    addPart(headPivot, ctx, new THREE.ConeGeometry(0.17, 0.38, 6), scaleMat, [0, 0.22, 0.18], [Math.PI * 0.48, 0, 0], [1.1, 1.0, 0.7]);
    addPart(headPivot, ctx, new THREE.BoxGeometry(0.15, 0.06, 0.22), bellyMat, [0, 0.12, 0.2], [0.14, 0, 0]);
    for (const side of [-1, 1] as const) {
      addPart(headPivot, ctx, new THREE.OctahedronGeometry(0.03, 0), eyeMat, [side * 0.095, 0.25, 0.21]);
      addPart(headPivot, ctx, new THREE.ConeGeometry(0.016, 0.11, 4), fangMat, [side * 0.055, 0.13, 0.3], [Math.PI, 0, 0]);
    }
    const tongue = new THREE.Group();
    tongue.position.set(0, 0.14, 0.34);
    headPivot.add(tongue);
    addPart(tongue, ctx, new THREE.BoxGeometry(0.018, 0.012, 0.14), tongueMat, [0, 0, 0.06]);
    addPart(tongue, ctx, new THREE.BoxGeometry(0.012, 0.01, 0.07), tongueMat, [-0.022, 0, 0.15], [0, -0.35, 0]);
    addPart(tongue, ctx, new THREE.BoxGeometry(0.012, 0.01, 0.07), tongueMat, [0.022, 0, 0.15], [0, 0.35, 0]);

    sockets = {
      head: { parent: headPivot, pos: [0, 0.26, 0.14], scale: [1.08, 1.04, 1.12] },
      cloak: { parent: upperCoil, pos: [0, 0.28, -0.22], collarPos: [0, 0.78, -0.04], scale: [1.15, 0.96, 1.0] },
      rightHand: { parent: upperCoil, pos: [-0.28, 0.54, 0.16], rot: [0.52, 0.18, 0.3], scale: 0.78 },
      leftHand: { parent: upperCoil, pos: [0.28, 0.56, 0.18], rot: [0, 0.55, 0], scale: 0.84 },
      gloves: {
        leftParent: upperCoil,
        rightParent: upperCoil,
        leftPos: [0.24, 0.54, 0.14],
        rightPos: [-0.24, 0.54, 0.14],
        radius: 0.072,
      },
      amulet: { parent: upperCoil, pos: [0, 0.74, 0.22], scale: 1.0 },
    };

    animFn = (t) => {
      upperCoil.rotation.z = Math.sin(t * 2.1) * 0.09;
      headPivot.rotation.y = Math.sin(t * 1.5) * 0.22;
      tongue.scale.z = 0.6 + Math.abs(Math.sin(t * 5.2)) * 0.65;
    };
  } else if (formId === 'granite') {
    // =========================================================================
    // STATUE / GRANITE FORM -> LIVING CARVED GRANITE COLOSSUS GOLEM!
    // =========================================================================
    palette = {
      skinColor: '#8f8c86',
      hairColor: '#66635e',
      tunicColor: '#827e78',
      pantsColor: '#6e6b65',
      beltColor: '#524f4b',
    };
    const stoneMat = makeMat(ctx, 'roughStone', 0x928e88, { roughness: 0.94, bumpScale: 0.11 });
    const darkStoneMat = makeMat(ctx, 'cobbleHearth', 0x5c5954, { roughness: 0.96, bumpScale: 0.12 });
    const runeMat = makeMat(ctx, 'glowingEmber', 0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 0.9, roughness: 0.3 });

    // Heavy stone pillar legs
    for (const side of [-1, 1] as const) {
      addPart(bodyRoot, ctx, new THREE.BoxGeometry(0.24, 0.44, 0.24), stoneMat, [side * 0.19, 0.56, 0]);
      addPart(bodyRoot, ctx, new THREE.BoxGeometry(0.26, 0.38, 0.28), darkStoneMat, [side * 0.19, 0.19, 0.02]);
    }
    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.76, 0);
    bodyRoot.add(torsoPivot);

    // Chiseled monolithic granite chest & glowing carved stone runes
    addPart(torsoPivot, ctx, new THREE.BoxGeometry(0.62, 0.66, 0.4), stoneMat, [0, 0.36, 0]);
    addPart(torsoPivot, ctx, new THREE.BoxGeometry(0.5, 0.14, 0.44), darkStoneMat, [0, 0.04, 0]);
    addPart(torsoPivot, ctx, new THREE.OctahedronGeometry(0.11, 0), runeMat, [0, 0.4, 0.2], [0, 0, 0], [0.85, 1.3, 0.45]);
    addPart(torsoPivot, ctx, new THREE.BoxGeometry(0.32, 0.035, 0.05), runeMat, [0, 0.4, 0.2]);

    // Huge boulder pauldrons + stone slab arms & fists
    for (const side of [-1, 1] as const) {
      addPart(torsoPivot, ctx, new THREE.DodecahedronGeometry(0.2, 0), darkStoneMat, [side * 0.42, 0.58, 0], [0.2, 0.3, -side * 0.25]);
      addPart(torsoPivot, ctx, new THREE.BoxGeometry(0.2, 0.4, 0.2), stoneMat, [side * 0.44, 0.3, 0.02]);
      addPart(torsoPivot, ctx, new THREE.BoxGeometry(0.24, 0.32, 0.24), darkStoneMat, [side * 0.46, -0.02, 0.06]);
    }

    // Carved monolithic statue head with glowing rune-visor eyes & chiseled brow
    addPart(torsoPivot, ctx, new THREE.BoxGeometry(0.28, 0.34, 0.28), stoneMat, [0, 0.86, 0.02]);
    addPart(torsoPivot, ctx, new THREE.BoxGeometry(0.32, 0.08, 0.32), darkStoneMat, [0, 0.99, 0.03]);
    addPart(torsoPivot, ctx, new THREE.BoxGeometry(0.2, 0.045, 0.05), runeMat, [0, 0.88, 0.16]);

    sockets = {
      rightHand: { parent: torsoPivot, pos: [-0.48, -0.02, 0.16], rot: [0.62, 0.14, 0.22], scale: 0.88 },
      leftHand: { parent: torsoPivot, pos: [0.54, 0.12, 0.18], rot: [0, 0.62, 0], scale: 0.96 },
      head: { parent: torsoPivot, pos: [0, 0.92, 0.02], scale: [1.34, 1.25, 1.32] },
      torso: { parent: torsoPivot, pos: [0, 0.36, 0.0], scale: [1.46, 1.16, 1.42] },
      legs: { parent: bodyRoot, leftPos: [0.19, 0.5, 0], rightPos: [-0.19, 0.5, 0], radius: 0.17, height: 0.34 },
      gloves: {
        leftParent: torsoPivot,
        rightParent: torsoPivot,
        leftPos: [0.46, 0.04, 0.06],
        rightPos: [-0.46, 0.04, 0.06],
        radius: 0.145,
      },
      amulet: { parent: torsoPivot, pos: [0, 0.58, 0.23], scale: 1.2 },
    };

    animFn = (t) => {
      torsoPivot.position.y = 0.76 + Math.sin(t * 1.1) * 0.012;
      torsoPivot.rotation.y = Math.sin(t * 0.7) * 0.05;
    };
  } else if (formId === 'blade') {
    // =========================================================================
    // BLADE FORM -> LIVING RAZOR-STEEL AVATAR WITH TWIN SCYTHE-BLADE ARMS!
    // =========================================================================
    palette = {
      skinColor: '#94a3b8',
      hairColor: '#334155',
      tunicColor: '#cbd5e1',
      pantsColor: '#475569',
      beltColor: '#1e293b',
    };
    const steelMat = makeMat(ctx, 'roughSteel', 0xcbd5e1, { roughness: 0.46, metalness: 0.76, bumpScale: 0.06 });
    const darkIronMat = makeMat(ctx, 'hammeredIron', 0x333c48, { roughness: 0.68, metalness: 0.62, bumpScale: 0.08 });
    const edgeMat = makeMat(ctx, 'roughSteel', 0xf1f5f9, { roughness: 0.32, metalness: 0.85, emissive: 0x38bdf8, emissiveIntensity: 0.25 });

    for (const side of [-1, 1] as const) {
      addPart(bodyRoot, ctx, new THREE.CylinderGeometry(0.095, 0.065, 0.5, 6), darkIronMat, [side * 0.14, 0.56, 0]);
      addPart(bodyRoot, ctx, new THREE.ConeGeometry(0.085, 0.42, 5), steelMat, [side * 0.14, 0.21, 0.02], [Math.PI, 0, 0]);
    }
    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.8, 0);
    bodyRoot.add(torsoPivot);

    // Sharp faceted laminar blade-torso + dorsal fan of steel fins
    addPart(torsoPivot, ctx, new THREE.CylinderGeometry(0.24, 0.14, 0.6, 6), darkIronMat, [0, 0.32, 0], [0, 0, 0], [1.1, 1, 0.78]);
    addPart(torsoPivot, ctx, new THREE.ConeGeometry(0.16, 0.44, 4), steelMat, [0, 0.36, 0.12], [0, Math.PI / 4, Math.PI]);
    for (let i = -2; i <= 2; i++) {
      addPart(torsoPivot, ctx, new THREE.BoxGeometry(0.045, 0.46, 0.025), edgeMat, [i * 0.09, 0.62, -0.18], [-0.25, 0, -i * 0.28]);
    }

    // Sharp horned steel helm-face
    addPart(torsoPivot, ctx, new THREE.OctahedronGeometry(0.16, 0), steelMat, [0, 0.78, 0.02], [0, 0, 0], [0.95, 1.25, 1.0]);
    addPart(torsoPivot, ctx, new THREE.BoxGeometry(0.18, 0.032, 0.05), edgeMat, [0, 0.79, 0.14]);
    for (const side of [-1, 1] as const) {
      addPart(torsoPivot, ctx, new THREE.ConeGeometry(0.032, 0.28, 4), edgeMat, [side * 0.12, 0.94, -0.02], [-0.2, 0, -side * 0.38]);
    }

    // Twin massive Scythe-Blade Forearms!
    const leftBladeArm = new THREE.Group();
    leftBladeArm.position.set(0.32, 0.54, 0.02);
    torsoPivot.add(leftBladeArm);
    const rightBladeArm = new THREE.Group();
    rightBladeArm.position.set(-0.32, 0.54, 0.02);
    torsoPivot.add(rightBladeArm);
    for (const [arm, side] of [
      [leftBladeArm, 1],
      [rightBladeArm, -1],
    ] as const) {
      addPart(arm, ctx, new THREE.ConeGeometry(0.12, 0.22, 4), darkIronMat, [side * 0.04, 0.04, 0], [0, 0, -side * 0.4]);
      addPart(arm, ctx, new THREE.CylinderGeometry(0.068, 0.058, 0.34, 6), darkIronMat, [side * 0.08, -0.16, 0.04], [0.22, 0, side * 0.2]);
      // Massive curved forged forearm scythe-blade
      addPart(arm, ctx, new THREE.BoxGeometry(0.032, 0.72, 0.14), edgeMat, [side * 0.12, -0.5, 0.2], [0.42, 0, side * 0.14]);
      addPart(arm, ctx, new THREE.ConeGeometry(0.075, 0.3, 4), edgeMat, [side * 0.16, -0.84, 0.34], [Math.PI + 0.55, 0, side * 0.16], [0.35, 1.0, 1.0]);
    }

    sockets = {
      head: { parent: torsoPivot, pos: [0, 0.81, 0.02], scale: [1.12, 1.12, 1.12] },
      torso: { parent: torsoPivot, pos: [0, 0.32, 0], scale: [1.05, 1.02, 1.02] },
      cloak: { parent: torsoPivot, pos: [0, 0.08, -0.22], collarPos: [0, 0.56, -0.02], scale: [1.05, 1.0, 1.0] },
      legs: { parent: bodyRoot, leftPos: [0.14, 0.5, 0], rightPos: [-0.14, 0.5, 0], radius: 0.11, height: 0.32 },
      boots: { parent: bodyRoot, leftPos: [0.14, 0.08, 0.04], rightPos: [-0.14, 0.08, 0.04], scale: [1.0, 1.0, 1.0] },
      amulet: { parent: torsoPivot, pos: [0, 0.52, 0.18], scale: 1.0 },
    };

    animFn = (t) => {
      torsoPivot.position.y = 0.8 + Math.sin(t * 2.6) * 0.018;
      leftBladeArm.rotation.x = Math.sin(t * 2.6) * 0.12;
      rightBladeArm.rotation.x = -Math.sin(t * 2.6) * 0.12;
    };
  } else if (formId === 'maw') {
    // =========================================================================
    // MAW FORM -> RAVENOUS ELDRITCH HORROR WITH GAPING FANGED TORSO MAW!
    // =========================================================================
    palette = {
      skinColor: '#8c2230',
      hairColor: '#3b0c14',
      tunicColor: '#7a1c28',
      pantsColor: '#4c1018',
      beltColor: '#e5d9be',
    };
    const fleshMat = makeMat(ctx, 'roughLeather', 0x8f2232, { roughness: 0.86, bumpScale: 0.095 });
    const darkHideMat = makeMat(ctx, 'chitin', 0x45121c, { roughness: 0.88, bumpScale: 0.1 });
    const fangMat = makeMat(ctx, 'weatheredBone', 0xeee4cc, { roughness: 0.78 });
    const gulletMat = makeMat(ctx, 'glowingEmber', 0xe11d48, { emissive: 0x9f1239, emissiveIntensity: 0.9, roughness: 0.4 });

    for (const side of [-1, 1] as const) {
      addPart(bodyRoot, ctx, new THREE.CylinderGeometry(0.14, 0.1, 0.48, 7), darkHideMat, [side * 0.2, 0.46, 0]);
      addPart(bodyRoot, ctx, new THREE.CylinderGeometry(0.11, 0.09, 0.32, 7), fleshMat, [side * 0.2, 0.16, 0.04]);
      addPart(bodyRoot, ctx, new THREE.BoxGeometry(0.2, 0.1, 0.28), darkHideMat, [side * 0.2, 0.05, 0.08]);
    }

    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.66, 0);
    bodyRoot.add(torsoPivot);

    // Broad monstrous body split open across the belly/chest into a glowing fanged maw!
    addPart(torsoPivot, ctx, new THREE.DodecahedronGeometry(0.39, 1), fleshMat, [0, 0.38, -0.02], [0, 0, 0], [1.22, 1.15, 0.95]);
    addPart(torsoPivot, ctx, new THREE.DodecahedronGeometry(0.26, 1), gulletMat, [0, 0.36, 0.2], [0, 0, 0], [1.05, 0.85, 0.42]);

    // Ring of 12 jagged curved teeth around the gaping torso maw!
    const mawTeeth = new THREE.Group();
    mawTeeth.position.set(0, 0.36, 0.3);
    torsoPivot.add(mawTeeth);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const tx = Math.cos(a) * 0.21;
      const ty = Math.sin(a) * 0.17;
      addPart(mawTeeth, ctx, new THREE.ConeGeometry(0.028, 0.13, 4), fangMat, [tx, ty, 0.02], [0, 0, a + Math.PI * 0.5]);
    }

    // Hunched horned feral head + oversized rending arms
    addPart(torsoPivot, ctx, new THREE.DodecahedronGeometry(0.18, 1), darkHideMat, [0, 0.84, 0.12]);
    for (const side of [-1, 1] as const) {
      addPart(torsoPivot, ctx, new THREE.ConeGeometry(0.042, 0.26, 5), fangMat, [side * 0.14, 0.98, 0.06], [-0.4, 0, -side * 0.45]);
      addPart(torsoPivot, ctx, new THREE.OctahedronGeometry(0.028, 0), gulletMat, [side * 0.075, 0.87, 0.26]);
      addPart(torsoPivot, ctx, new THREE.CylinderGeometry(0.13, 0.1, 0.46, 7), darkHideMat, [side * 0.44, 0.48, 0.06], [0.22, 0, side * 0.24]);
      addPart(torsoPivot, ctx, new THREE.CylinderGeometry(0.1, 0.085, 0.42, 7), fleshMat, [side * 0.52, 0.14, 0.18], [-0.35, 0, side * 0.1]);
      for (let c = -1; c <= 1; c++) {
        addPart(torsoPivot, ctx, new THREE.ConeGeometry(0.022, 0.14, 4), fangMat, [side * 0.54 + c * 0.04, -0.05, 0.3], [Math.PI * 0.72, 0, 0]);
      }
    }

    sockets = {
      rightHand: { parent: torsoPivot, pos: [-0.55, 0.0, 0.28], rot: [0.64, 0.14, 0.24], scale: 0.86 },
      leftHand: { parent: torsoPivot, pos: [0.6, 0.14, 0.24], rot: [0, 0.6, 0], scale: 0.92 },
      head: { parent: torsoPivot, pos: [0, 0.88, 0.12], scale: [1.22, 1.22, 1.22] },
      cloak: { parent: torsoPivot, pos: [0, 0.1, -0.35], collarPos: [0, 0.66, -0.04], scale: [1.35, 1.04, 1.08] },
      legs: { parent: bodyRoot, leftPos: [0.2, 0.42, 0], rightPos: [-0.2, 0.42, 0], radius: 0.15, height: 0.32 },
      gloves: {
        leftParent: torsoPivot,
        rightParent: torsoPivot,
        leftPos: [0.53, 0.08, 0.21],
        rightPos: [-0.53, 0.08, 0.21],
        radius: 0.115,
      },
      boots: { parent: bodyRoot, leftPos: [0.2, 0.08, 0.08], rightPos: [-0.2, 0.08, 0.08], scale: [1.25, 1.05, 1.15] },
      amulet: { parent: torsoPivot, pos: [0, 0.7, 0.24], scale: 1.1 },
    };

    animFn = (t) => {
      torsoPivot.position.y = 0.66 + Math.sin(t * 2.5) * 0.022;
      const chomp = 0.92 + Math.sin(t * 4.2) * 0.12;
      mawTeeth.scale.set(1, chomp, 1);
    };
  } else if (formId === 'flux') {
    // =========================================================================
    // FLUX FORM -> UNSTABLE ARCANE PRISMATIC MUTANT WITH ORBITING SHARDS!
    // =========================================================================
    palette = {
      skinColor: '#7e3ff2',
      hairColor: '#4c1d95',
      tunicColor: '#9333ea',
      pantsColor: '#581c87',
      beltColor: '#e879f9',
    };
    const fluxBodyMat = makeMat(ctx, 'chitin', 0x7c3aed, { roughness: 0.62, metalness: 0.22, bumpScale: 0.085 });
    const crystalMat = makeMat(ctx, 'glowingEmber', 0xe879f9, { emissive: 0xc026d3, emissiveIntensity: 0.85, roughness: 0.28 });
    const darkFluxMat = makeMat(ctx, 'roughStone', 0x3b1764, { roughness: 0.8, bumpScale: 0.09 });

    for (const side of [-1, 1] as const) {
      addPart(bodyRoot, ctx, new THREE.CylinderGeometry(0.1, 0.075, 0.74, 7), darkFluxMat, [side * 0.15, 0.37, 0], [0, 0, -side * 0.05]);
    }
    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.74, 0);
    bodyRoot.add(torsoPivot);

    addPart(torsoPivot, ctx, new THREE.OctahedronGeometry(0.28, 1), fluxBodyMat, [0, 0.34, 0], [0, 0, 0], [1.0, 1.35, 0.82]);
    addPart(torsoPivot, ctx, new THREE.OctahedronGeometry(0.12, 0), crystalMat, [0, 0.38, 0.18]);
    // Asymmetrical crystalline growths & arcane mask head
    addPart(torsoPivot, ctx, new THREE.DodecahedronGeometry(0.17, 0), darkFluxMat, [0, 0.8, 0.02]);
    addPart(torsoPivot, ctx, new THREE.ConeGeometry(0.055, 0.32, 5), crystalMat, [0.12, 0.98, -0.02], [-0.15, 0, -0.45]);
    addPart(torsoPivot, ctx, new THREE.ConeGeometry(0.042, 0.24, 5), crystalMat, [-0.14, 0.92, 0.02], [0.1, 0, 0.55]);
    addPart(torsoPivot, ctx, new THREE.OctahedronGeometry(0.055, 0), crystalMat, [0, 0.82, 0.15]);

    // Mutated oversized crystal right claw + slender glowing left tendril
    addPart(torsoPivot, ctx, new THREE.CylinderGeometry(0.11, 0.15, 0.54, 6), fluxBodyMat, [-0.34, 0.32, 0.08], [0.25, 0, -0.22]);
    addPart(torsoPivot, ctx, new THREE.OctahedronGeometry(0.16, 0), crystalMat, [-0.42, 0.02, 0.18], [0.2, 0, 0.3], [0.9, 1.35, 0.9]);
    addPart(torsoPivot, ctx, new THREE.CylinderGeometry(0.06, 0.045, 0.56, 6), darkFluxMat, [0.3, 0.34, 0.04], [-0.15, 0, 0.18]);
    addPart(torsoPivot, ctx, new THREE.ConeGeometry(0.06, 0.22, 5), crystalMat, [0.34, 0.02, 0.1], [Math.PI, 0, 0.1]);

    // Orbiting prismatic flux shards
    const shardRing = new THREE.Group();
    shardRing.position.set(0, 0.48, 0);
    torsoPivot.add(shardRing);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      addPart(shardRing, ctx, new THREE.OctahedronGeometry(0.068, 0), crystalMat, [Math.cos(a) * 0.46, Math.sin(i * 1.4) * 0.16, Math.sin(a) * 0.46]);
    }

    sockets = {
      rightHand: { parent: torsoPivot, pos: [-0.44, 0.04, 0.22], rot: [0.62, 0.18, 0.26], scale: 0.78 },
      leftHand: { parent: torsoPivot, pos: [0.39, 0.12, 0.16], rot: [0, 0.62, 0], scale: 0.86 },
      head: { parent: torsoPivot, pos: [0, 0.85, 0.02], scale: [1.18, 1.18, 1.18] },
      torso: { parent: torsoPivot, pos: [0, 0.34, 0], scale: [1.15, 1.12, 1.12] },
      cloak: { parent: torsoPivot, pos: [0, 0.08, -0.24], collarPos: [0, 0.56, -0.02], scale: [1.05, 1.0, 1.0] },
      legs: { parent: bodyRoot, leftPos: [0.15, 0.42, 0], rightPos: [-0.15, 0.42, 0], radius: 0.115, height: 0.34 },
      boots: { parent: bodyRoot, leftPos: [0.15, 0.08, 0.04], rightPos: [-0.15, 0.08, 0.04], scale: [1.0, 1.0, 1.0] },
      amulet: { parent: torsoPivot, pos: [0, 0.54, 0.22], scale: 1.0 },
    };

    animFn = (t) => {
      torsoPivot.position.y = 0.74 + Math.sin(t * 2.8) * 0.03;
      shardRing.rotation.y = t * 1.6;
      shardRing.rotation.x = Math.sin(t * 1.2) * 0.18;
    };
  } else if (formId === 'storm') {
    // =========================================================================
    // STORM FORM -> LEVITATING LIVING LIGHTNING TEMPEST AVATAR!
    // =========================================================================
    palette = {
      skinColor: '#38bdf8',
      hairColor: '#e0f2fe',
      tunicColor: '#1e3a5f',
      pantsColor: '#0f172a',
      beltColor: '#7dd3fc',
    };
    const cloudMat = makeMat(ctx, 'roughStone', 0x3b4a62, { roughness: 0.92, bumpScale: 0.1 });
    const darkCloudMat = makeMat(ctx, 'charredSoot', 0x1e293b, { roughness: 0.95, bumpScale: 0.11 });
    const boltMat = makeMat(ctx, 'glowingEmber', 0xbae6fd, { emissive: 0x38bdf8, emissiveIntensity: 1.2, roughness: 0.2 });

    // Swirling tornado vortex base instead of legs!
    const vortex = new THREE.Group();
    bodyRoot.add(vortex);
    for (let i = 0; i < 4; i++) {
      const r = 0.12 + i * 0.08;
      addPart(vortex, ctx, new THREE.TorusGeometry(r, 0.075, 6, 12), i % 2 === 0 ? cloudMat : darkCloudMat, [0, 0.16 + i * 0.18, 0], [Math.PI / 2 + 0.12, 0, i * 0.8]);
    }

    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.78, 0);
    bodyRoot.add(torsoPivot);

    // Crackling lightning core torso wrapped in tempest cloud pauldrons
    addPart(torsoPivot, ctx, new THREE.CylinderGeometry(0.24, 0.13, 0.58, 7), darkCloudMat, [0, 0.34, 0]);
    addPart(torsoPivot, ctx, new THREE.OctahedronGeometry(0.15, 0), boltMat, [0, 0.38, 0.12], [0, 0, 0], [0.9, 1.4, 0.6]);
    for (const side of [-1, 1] as const) {
      addPart(torsoPivot, ctx, new THREE.DodecahedronGeometry(0.2, 1), cloudMat, [side * 0.34, 0.56, 0]);
      // Jagged crackling lightning arms!
      addPart(torsoPivot, ctx, new THREE.BoxGeometry(0.08, 0.32, 0.08), boltMat, [side * 0.38, 0.32, 0.05], [0.2, 0, -side * 0.32]);
      addPart(torsoPivot, ctx, new THREE.BoxGeometry(0.07, 0.32, 0.07), boltMat, [side * 0.42, 0.05, 0.14], [-0.3, 0, side * 0.26]);
      addPart(torsoPivot, ctx, new THREE.ConeGeometry(0.08, 0.22, 4), boltMat, [side * 0.44, -0.14, 0.2], [Math.PI * 0.75, 0, 0]);
    }

    // Thunder-crowned tempest head
    addPart(torsoPivot, ctx, new THREE.OctahedronGeometry(0.17, 0), boltMat, [0, 0.8, 0.02], [0, 0, 0], [0.95, 1.15, 0.95]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addPart(torsoPivot, ctx, new THREE.ConeGeometry(0.026, 0.22, 4), boltMat, [Math.cos(a) * 0.16, 0.94, Math.sin(a) * 0.16], [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]);
    }

    animFn = (t) => {
      vortex.rotation.y = t * 2.8;
      torsoPivot.position.y = 0.78 + Math.sin(t * 3.4) * 0.055;
    };
  } else {
    // =========================================================================
    // DEATH FORM -> CROWNED SKELETAL ARCH-LICH WITH RIB CAGE & PHYLACTERY!
    // =========================================================================
    palette = {
      skinColor: '#d9d2be',
      hairColor: '#1e1b2e',
      tunicColor: '#271c3a',
      pantsColor: '#181224',
      beltColor: '#9333ea',
    };
    const boneMat = makeMat(ctx, 'weatheredBone', 0xe2d9c2, { roughness: 0.88, bumpScale: 0.085 });
    const shroudMat = makeMat(ctx, 'roughCloth', 0x261a38, { roughness: 0.95, doubleSide: true, bumpScale: 0.08 });
    const crownMat = makeMat(ctx, 'hammeredIron', 0x2a2e38, { roughness: 0.65, metalness: 0.6 });
    const soulMat = makeMat(ctx, 'glowingEmber', 0xc084fc, { emissive: 0x9333ea, emissiveIntensity: 1.1, roughness: 0.25 });

    // Tattered hovering burial shroud skirt
    const shroudPoints = [
      new THREE.Vector2(0.32, 0.08),
      new THREE.Vector2(0.26, 0.38),
      new THREE.Vector2(0.2, 0.76),
      new THREE.Vector2(0.14, 0.92),
    ];
    addPart(bodyRoot, ctx, new THREE.LatheGeometry(shroudPoints, 9), shroudMat, [0, 0, 0]);

    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.86, 0);
    bodyRoot.add(torsoPivot);

    // Exposed skeletal spine, ribs, and glowing phylactery heart!
    addPart(torsoPivot, ctx, new THREE.CylinderGeometry(0.045, 0.055, 0.56, 6), boneMat, [0, 0.3, -0.02]);
    for (let r = 0; r < 4; r++) {
      addPart(torsoPivot, ctx, new THREE.TorusGeometry(0.145 - r * 0.012, 0.022, 5, 10, Math.PI * 1.4), boneMat, [0, 0.48 - r * 0.095, 0.02], [Math.PI / 2, 0, -Math.PI * 0.2]);
    }
    addPart(torsoPivot, ctx, new THREE.OctahedronGeometry(0.078, 0), soulMat, [0, 0.34, 0.06]);
    // Ragged lich mantle & collar
    addPart(torsoPivot, ctx, new THREE.CylinderGeometry(0.29, 0.19, 0.22, 8, 1, true, Math.PI * 0.3, Math.PI * 1.4), shroudMat, [0, 0.58, -0.02]);

    // Exposed bleached skull with jagged iron crown & glowing purple eye sockets
    const skull = new THREE.Group();
    skull.position.set(0, 0.76, 0.02);
    torsoPivot.add(skull);
    addPart(skull, ctx, new THREE.DodecahedronGeometry(0.155, 1), boneMat, [0, 0.06, 0], [0, 0, 0], [0.95, 1.08, 1.0]);
    addPart(skull, ctx, new THREE.BoxGeometry(0.13, 0.1, 0.12), boneMat, [0, -0.06, 0.06]);
    for (const side of [-1, 1] as const) {
      addPart(skull, ctx, new THREE.OctahedronGeometry(0.032, 0), soulMat, [side * 0.058, 0.06, 0.14]);
    }
    addPart(skull, ctx, new THREE.TorusGeometry(0.145, 0.02, 5, 10), crownMat, [0, 0.16, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addPart(skull, ctx, new THREE.ConeGeometry(0.024, 0.14, 4), crownMat, [Math.cos(a) * 0.14, 0.23, Math.sin(a) * 0.14]);
    }

    // Skeletal arms & bony clawed hands
    for (const side of [-1, 1] as const) {
      addPart(torsoPivot, ctx, new THREE.CylinderGeometry(0.036, 0.032, 0.34, 6), boneMat, [side * 0.26, 0.4, 0.02], [0.18, 0, side * 0.18]);
      addPart(torsoPivot, ctx, new THREE.CylinderGeometry(0.032, 0.028, 0.3, 6), boneMat, [side * 0.3, 0.14, 0.14], [-0.45, 0, side * 0.08]);
      addPart(torsoPivot, ctx, new THREE.OctahedronGeometry(0.052, 0), soulMat, [side * 0.32, 0.02, 0.25]);
    }

    sockets = {
      rightHand: { parent: torsoPivot, pos: [-0.34, 0.04, 0.27], rot: [0.62, 0.16, 0.25], scale: 0.82 },
      leftHand: { parent: torsoPivot, pos: [0.38, 0.12, 0.26], rot: [0, 0.6, 0], scale: 0.88 },
      head: { parent: skull, pos: [0, 0.09, 0.0], scale: [1.14, 1.14, 1.14] },
      cloak: { parent: torsoPivot, pos: [0, 0.06, -0.22], collarPos: [0, 0.58, -0.02], scale: [1.12, 1.04, 1.02] },
      legs: { parent: bodyRoot, leftPos: [0.14, 0.44, 0.06], rightPos: [-0.14, 0.44, 0.06], radius: 0.095, height: 0.3 },
      gloves: {
        leftParent: torsoPivot,
        rightParent: torsoPivot,
        leftPos: [0.31, 0.1, 0.2],
        rightPos: [-0.31, 0.1, 0.2],
        radius: 0.068,
      },
      boots: { parent: bodyRoot, leftPos: [0.14, 0.07, 0.08], rightPos: [-0.14, 0.07, 0.08], scale: [0.95, 0.95, 1.0] },
      amulet: { parent: torsoPivot, pos: [0, 0.54, 0.16], scale: 1.0 },
    };

    animFn = (t) => {
      bodyRoot.position.y = 0.06 + Math.sin(t * 2.0) * 0.045;
      skull.rotation.y = Math.sin(t * 1.1) * 0.12;
    };
  }

  // Mount every unmelded equipped piece onto the creature's tailored sockets!
  mountUnmeldedGear(formId, equipment, sockets, ctx);

  return {
    group,
    animate: animFn,
    dispose: () => {
      for (const fn of ctx.childDisposables) fn();
      for (const g of ctx.geos) g.dispose();
      for (const m of ctx.mats) m.dispose();
    },
    palette,
  };
}

/**
 * First-person 3D transformed weapon/limb shown when shapeshifted via a Talisman.
 * Every single mesh uses rough textures.
 */
export function buildShapeshiftedWeapon3D(formId: TalismanFormId): ShapeshiftWeapon3D {
  const group = new THREE.Group();
  group.name = `shapeshiftFp_${formId}`;
  const ctx: BuildCtx = { geos: [], mats: [], childDisposables: [] };

  if (formId === 'beast') {
    // Shaggy Grizzly Bear Forepaw with 4 massive curved bone claws
    const furMat = makeMat(ctx, 'roughLeather', 0x6b4528, { roughness: 0.94, bumpScale: 0.09 });
    const darkFurMat = makeMat(ctx, 'roughLeather', 0x452a16, { roughness: 0.96, bumpScale: 0.095 });
    const clawMat = makeMat(ctx, 'weatheredBone', 0xe8dcc0, { roughness: 0.8 });
    addPart(group, ctx, new THREE.CylinderGeometry(0.11, 0.14, 0.52, 8), furMat, [0, -0.05, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.24, 0.22, 0.18), darkFurMat, [0, 0.28, 0.02]);
    for (let i = -1.5; i <= 1.5; i += 1) {
      addPart(group, ctx, new THREE.ConeGeometry(0.026, 0.22, 5), clawMat, [i * 0.058, 0.46, 0.05], [0.28, 0, -i * 0.08]);
    }
  } else if (formId === 'dragon') {
    // Scaled crimson dragon claw wreathed in glowing ember heat
    const scaleMat = makeMat(ctx, 'chitin', 0xb8361c, { roughness: 0.72, metalness: 0.18, bumpScale: 0.085 });
    const hornMat = makeMat(ctx, 'weatheredBone', 0xe2d3b5, { roughness: 0.8 });
    const emberMat = makeMat(ctx, 'glowingEmber', 0xff8c24, { emissive: 0xff4c10, emissiveIntensity: 0.95 });
    addPart(group, ctx, new THREE.CylinderGeometry(0.1, 0.13, 0.54, 7), scaleMat, [0, -0.04, 0]);
    addPart(group, ctx, new THREE.DodecahedronGeometry(0.14, 0), scaleMat, [0, 0.28, 0.02]);
    addPart(group, ctx, new THREE.OctahedronGeometry(0.06, 0), emberMat, [0, 0.28, 0.11]);
    for (let i = -1; i <= 1; i++) {
      addPart(group, ctx, new THREE.ConeGeometry(0.028, 0.28, 5), hornMat, [i * 0.075, 0.48, 0.05], [0.25, 0, -i * 0.14]);
    }
  } else if (formId === 'serpent') {
    // Emerald scaled viper strike-claw dripping venom
    const scaleMat = makeMat(ctx, 'chitin', 0x2d8a4d, { roughness: 0.68, metalness: 0.16, bumpScale: 0.085 });
    const fangMat = makeMat(ctx, 'weatheredBone', 0xf2ecd9, { roughness: 0.72 });
    const venomMat = makeMat(ctx, 'glowingEmber', 0x4ade80, { emissive: 0x22c55e, emissiveIntensity: 0.85 });
    addPart(group, ctx, new THREE.CylinderGeometry(0.085, 0.11, 0.54, 8), scaleMat, [0, -0.04, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.14, 0.26, 6), scaleMat, [0, 0.3, 0.02]);
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.ConeGeometry(0.024, 0.24, 5), fangMat, [side * 0.058, 0.46, 0.04], [0.18, 0, -side * 0.08]);
      addPart(group, ctx, new THREE.OctahedronGeometry(0.024, 0), venomMat, [side * 0.058, 0.55, 0.06]);
    }
  } else if (formId === 'granite') {
    // Heavy chiseled granite boulder fist with glowing stone runes & carved knuckles
    const stoneMat = makeMat(ctx, 'roughStone', 0x928e88, { roughness: 0.94, bumpScale: 0.11 });
    const darkStoneMat = makeMat(ctx, 'cobbleHearth', 0x5c5954, { roughness: 0.96, bumpScale: 0.12 });
    const runeMat = makeMat(ctx, 'glowingEmber', 0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 0.9 });
    addPart(group, ctx, new THREE.BoxGeometry(0.22, 0.44, 0.22), stoneMat, [0, -0.04, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.25, 0.08, 0.25), darkStoneMat, [0, 0.14, 0]);
    addPart(group, ctx, new THREE.DodecahedronGeometry(0.19, 0), stoneMat, [0, 0.28, 0.02]);
    for (let i = -1; i <= 1; i++) {
      addPart(group, ctx, new THREE.BoxGeometry(0.065, 0.07, 0.08), darkStoneMat, [i * 0.072, 0.42, 0.05]);
    }
    addPart(group, ctx, new THREE.BoxGeometry(0.16, 0.04, 0.04), runeMat, [0, 0.3, 0.16]);
  } else if (formId === 'blade') {
    // Massive forged living scythe-blade forearm with riveted cuff & serrated spine!
    const darkIronMat = makeMat(ctx, 'hammeredIron', 0x333c48, { roughness: 0.65, metalness: 0.65 });
    const edgeMat = makeMat(ctx, 'roughSteel', 0xe2e8f0, { roughness: 0.34, metalness: 0.85 });
    addPart(group, ctx, new THREE.CylinderGeometry(0.075, 0.095, 0.36, 6), darkIronMat, [0, -0.1, 0]);
    addPart(group, ctx, new THREE.CylinderGeometry(0.105, 0.105, 0.09, 8), darkIronMat, [0, 0.06, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.038, 0.72, 0.14), edgeMat, [0, 0.4, 0.02]);
    addPart(group, ctx, new THREE.BoxGeometry(0.05, 0.62, 0.045), darkIronMat, [0, 0.36, -0.045]);
    addPart(group, ctx, new THREE.ConeGeometry(0.075, 0.28, 4), edgeMat, [0, 0.88, 0.02], [0, 0, 0], [0.4, 1.0, 1.0]);
  } else if (formId === 'maw') {
    // Blood-crimson fanged chitin claw
    const fleshMat = makeMat(ctx, 'roughLeather', 0x8f2232, { roughness: 0.86, bumpScale: 0.09 });
    const fangMat = makeMat(ctx, 'weatheredBone', 0xeee4cc, { roughness: 0.78 });
    addPart(group, ctx, new THREE.CylinderGeometry(0.1, 0.13, 0.5, 7), fleshMat, [0, -0.05, 0]);
    addPart(group, ctx, new THREE.DodecahedronGeometry(0.14, 0), fleshMat, [0, 0.26, 0.02]);
    for (let i = -1; i <= 1; i++) {
      addPart(group, ctx, new THREE.ConeGeometry(0.028, 0.26, 4), fangMat, [i * 0.068, 0.46, 0.04], [0.22, 0, -i * 0.12]);
    }
  } else if (formId === 'flux') {
    // Prismatic mutated violet crystal claw with radiant arcane spines
    const fluxMat = makeMat(ctx, 'chitin', 0x7c3aed, { roughness: 0.62, metalness: 0.22 });
    const crystalMat = makeMat(ctx, 'glowingEmber', 0xe879f9, { emissive: 0xc026d3, emissiveIntensity: 0.9 });
    addPart(group, ctx, new THREE.CylinderGeometry(0.09, 0.12, 0.48, 6), fluxMat, [0, -0.06, 0]);
    addPart(group, ctx, new THREE.DodecahedronGeometry(0.13, 0), fluxMat, [0, 0.22, 0.01]);
    addPart(group, ctx, new THREE.OctahedronGeometry(0.14, 0), crystalMat, [0, 0.34, 0.02], [0, 0, 0], [0.85, 1.35, 0.8]);
    for (let i = -1; i <= 1; i++) {
      addPart(group, ctx, new THREE.ConeGeometry(0.026, 0.26, 5), crystalMat, [i * 0.068, 0.52, 0.04], [0.2, 0, -i * 0.14]);
    }
  } else if (formId === 'storm') {
    // Crackling lightning claw
    const cloudMat = makeMat(ctx, 'roughStone', 0x334155, { roughness: 0.92 });
    const boltMat = makeMat(ctx, 'glowingEmber', 0xbae6fd, { emissive: 0x38bdf8, emissiveIntensity: 1.2 });
    addPart(group, ctx, new THREE.CylinderGeometry(0.085, 0.11, 0.42, 7), cloudMat, [0, -0.08, 0]);
    addPart(group, ctx, new THREE.OctahedronGeometry(0.13, 0), boltMat, [0, 0.26, 0.02]);
    for (let i = -1; i <= 1; i++) {
      addPart(group, ctx, new THREE.ConeGeometry(0.028, 0.3, 4), boltMat, [i * 0.072, 0.48, 0.03], [0.15, 0, -i * 0.16]);
    }
  } else {
    // Skeletal Lich claw with glowing purple soul fire
    const boneMat = makeMat(ctx, 'weatheredBone', 0xe2d9c2, { roughness: 0.88 });
    const soulMat = makeMat(ctx, 'glowingEmber', 0xc084fc, { emissive: 0x9333ea, emissiveIntensity: 1.1 });
    addPart(group, ctx, new THREE.CylinderGeometry(0.045, 0.055, 0.5, 6), boneMat, [0, -0.05, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.14, 0.16, 0.09), boneMat, [0, 0.25, 0.02]);
    addPart(group, ctx, new THREE.OctahedronGeometry(0.075, 0), soulMat, [0, 0.36, 0.06]);
    for (let i = -1; i <= 1; i++) {
      addPart(group, ctx, new THREE.ConeGeometry(0.018, 0.22, 4), boneMat, [i * 0.052, 0.44, 0.03], [0.22, 0, -i * 0.1]);
    }
  }

  return {
    group,
    dispose: () => {
      for (const g of ctx.geos) g.dispose();
      for (const m of ctx.mats) m.dispose();
    },
  };
}
