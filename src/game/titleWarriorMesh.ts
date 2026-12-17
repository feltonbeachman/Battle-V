import * as THREE from 'three';

const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Places a tapered low-poly limb cylinder spanning EXACTLY from point A to point B
 * so every anatomical joint connects cleanly with zero gaps or floating intersections.
 */
function addConnectedLimb(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radiusA: number,
  radiusB: number,
  segments: number,
  mat: THREE.Material,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.001, dir.length());
  const geo = new THREE.CylinderGeometry(radiusB, radiusA, len, segments);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP_AXIS, dir.normalize());
  parent.add(mesh);
  return mesh;
}

export interface PsxFallenWarriorBundle {
  group: THREE.Group;
  cloakGeo: THREE.PlaneGeometry;
  cloakBasePos: Float32Array;
  hairGeo: THREE.PlaneGeometry;
  hairBasePos: Float32Array;
}

/**
 * Handcrafted PSX-style low-poly 3D Fallen Female Warrior (anatomically grounded kneeling
 * prostration pose with seamless connected limbs & rough dithered nearest-neighbor textures):
 * collapsed forward on both knees in a sleek hourglass valkyrie cuirass & grounded pleated
 * crimson battle-skirt, slender armored arms slumped onto the stone, and her covered hooded
 * head bowed deeply face-down into the earth with rough silver-ash hair spilling softly from
 * beneath the crimson cowl onto the stone.
 */
export function buildPsxFallenFemaleWarrior(
  armorMat: THREE.Material,
  darkSteelMat: THREE.Material,
  trimMat: THREE.Material,
  cloakMat: THREE.Material,
  hairSolidMat: THREE.Material,
  hairFringeMat: THREE.Material,
  ashMoundMat: THREE.Material,
): PsxFallenWarriorBundle {
  const g = new THREE.Group();

  // 1. Compact Anatomically Proportioned Kneeling Legs (hips over heels, knees grounded, +Z = forward)
  for (const side of [-1, 1]) {
    const hipPt = new THREE.Vector3(side * 0.155, 0.42, -0.32);
    const kneePt = new THREE.Vector3(side * 0.185, 0.10, 0.02);
    const anklePt = new THREE.Vector3(side * 0.155, 0.095, -0.58);
    const toePt = new THREE.Vector3(side * 0.145, 0.045, -0.78);

    addConnectedLimb(g, hipPt, kneePt, 0.115, 0.086, 6, darkSteelMat);
    addConnectedLimb(g, kneePt, anklePt, 0.084, 0.060, 6, armorMat);
    addConnectedLimb(g, anklePt, toePt, 0.062, 0.038, 5, darkSteelMat);

    const kneeGuard = new THREE.Mesh(new THREE.SphereGeometry(0.086, 6, 5), trimMat);
    kneeGuard.scale.set(0.92, 0.85, 1.12);
    kneeGuard.position.copy(kneePt);
    g.add(kneeGuard);
  }

  // 2. Solid Closed Organic Feminine Hourglass Cuirass with Natural Arched Bowed Spine
  // Note: when rotated by +theta around +X, local +Y points forward/up, local -Z points UP (back),
  // and local +Z points DOWN (chest/ventral).
  const torsoPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.32),
    new THREE.Vector2(0.24, -0.26), // rounded feminine hips/pelvis
    new THREE.Vector2(0.21, -0.16),
    new THREE.Vector2(0.145, -0.04), // slender cinched corseted waist
    new THREE.Vector2(0.185, 0.09),
    new THREE.Vector2(0.22, 0.19), // fitted chest/ribcage
    new THREE.Vector2(0.19, 0.27), // narrow feminine shoulders
    new THREE.Vector2(0.12, 0.31), // collar base
    new THREE.Vector2(0.0, 0.32), // solid closed cap
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 10);
  const tPos = torsoGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const vx = tPos.getX(i);
    const vy = tPos.getY(i);
    const vz = tPos.getZ(i);
    const u = Math.min(1, Math.max(0, (vy + 0.32) / 0.64));
    // Gentle organic spinal arch (lifts mid-back cleanly upward in local -Z, curves shoulders/neck down)
    const spineArch = -Math.sin(u * Math.PI) * 0.055;
    // Feminine chest contour on ventral side (vz > 0), sleek flat-arched back on dorsal side (vz < 0)
    const depthScale = vz > 0 && vy > 0.04 && vy < 0.24 ? 1.18 : 0.84;
    tPos.setXYZ(i, vx * 1.06, vy, vz * depthScale + spineArch);
  }
  torsoGeo.computeVertexNormals();
  const torso = new THREE.Mesh(torsoGeo, armorMat);
  torso.position.set(0, 0.45, -0.04);
  torso.rotation.x = 1.32; // natural ~75-degree bowed prostration angle
  g.add(torso);

  // Cinched oxidized-bronze waist belt hugging the narrowest part of her waist
  const girdle = new THREE.Mesh(new THREE.TorusGeometry(0.156, 0.028, 5, 10), trimMat);
  girdle.scale.set(1.06, 0.86, 1.0);
  girdle.position.set(0, 0.47, -0.09);
  girdle.rotation.x = Math.PI * 0.5 + 1.32;
  g.add(girdle);

  // 3. Grounded Draped Pleated Crimson Battle-Skirt (hugs hips & settles smoothly onto the stone)
  const skirtPts: THREE.Vector2[] = [
    new THREE.Vector2(0.17, 0.24), // tucked smoothly at waist/belt
    new THREE.Vector2(0.28, 0.12), // rounded hip drape
    new THREE.Vector2(0.37, -0.04), // mid thigh fold
    new THREE.Vector2(0.43, -0.22), // grounded hem pooling around kneeling legs
  ];
  const skirtGeo = new THREE.LatheGeometry(skirtPts, 12);
  const sPos = skirtGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const sx = sPos.getX(i);
    const sy = sPos.getY(i);
    const sz = sPos.getZ(i);
    const tDown = Math.min(1, Math.max(0, (0.24 - sy) / 0.46));
    const ang = Math.atan2(sz, sx);
    const pleat = 1 + tDown * Math.sin(ang * 8) * 0.065;
    // Transform directly into a grounded kneeling drape centered around hips (0, 0.42, -0.30)
    const gx = sx * pleat * 1.02;
    // Tilt top slightly forward toward waist, trail bottom gently backward over heels
    const gz = -0.32 + sz * pleat * 1.12 - tDown * 0.16;
    const rawY = 0.44 - tDown * 0.41 + (sz > 0 ? 0.04 * (1 - tDown) : -0.03 * tDown);
    const gy = Math.max(0.035, rawY);
    sPos.setXYZ(i, gx, gy, gz);
  }
  skirtGeo.computeVertexNormals();
  const battleSkirt = new THREE.Mesh(skirtGeo, cloakMat);
  g.add(battleSkirt);

  // 4. Seamlessly Connected Slender Armored Arms & Gauntlets Slumped on the Stone
  // Slight natural asymmetry between left & right hands for tragic human realism
  const armSpecs = [
    {
      side: -1, // near/camera-facing arm
      shoulder: new THREE.Vector3(-0.22, 0.48, 0.15),
      elbow: new THREE.Vector3(-0.33, 0.17, 0.29),
      wrist: new THREE.Vector3(-0.26, 0.075, 0.56),
      fingers: new THREE.Vector3(-0.17, 0.045, 0.72),
    },
    {
      side: 1, // far arm
      shoulder: new THREE.Vector3(0.22, 0.48, 0.15),
      elbow: new THREE.Vector3(0.31, 0.18, 0.32),
      wrist: new THREE.Vector3(0.24, 0.075, 0.60),
      fingers: new THREE.Vector3(0.15, 0.045, 0.76),
    },
  ];

  for (const arm of armSpecs) {
    // Compact feminine rounded pauldron cap + bronze trim
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.10, 7, 6), armorMat);
    pauldron.scale.set(0.92, 0.84, 1.12);
    pauldron.position.copy(arm.shoulder);
    g.add(pauldron);

    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.015, 4, 8), trimMat);
    strap.position.copy(arm.shoulder);
    strap.rotation.set(0.28, arm.side * 0.45, arm.side * 0.85);
    g.add(strap);

    // Slender dark-steel sleeved upper arm
    addConnectedLimb(g, arm.shoulder, arm.elbow, 0.072, 0.056, 7, darkSteelMat);

    // Tarnished bronze elbow cop
    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.060, 6, 5), trimMat);
    elbowJoint.position.copy(arm.elbow);
    g.add(elbowJoint);

    // Fitted rough-iron vambrace forearm
    addConnectedLimb(g, arm.elbow, arm.wrist, 0.058, 0.044, 7, armorMat);

    // Bronze wrist cuff + slender gauntlet resting flat on the stone
    const wristCuff = new THREE.Mesh(new THREE.SphereGeometry(0.046, 6, 5), trimMat);
    wristCuff.position.copy(arm.wrist);
    g.add(wristCuff);

    const gauntlet = addConnectedLimb(g, arm.wrist, arm.fingers, 0.044, 0.028, 6, darkSteelMat);
    gauntlet.scale.set(1.15, 1.0, 0.48);
  }

  // 5. Seamless Crimson Shoulder Cowl + Bowed Covered Hooded Head Facing Straight Down Into the Stone
  // Draped cloth mantle/cowl wrapping directly over her upper chest, shoulders, and nape
  // (bridges torso to hooded head organically with ZERO pipe-neck gap!)
  const cowlPts: THREE.Vector2[] = [
    new THREE.Vector2(0.145, 0.14), // hood base collar
    new THREE.Vector2(0.215, 0.06), // nape & clavicle drape
    new THREE.Vector2(0.275, -0.05), // upper shoulder mantle
    new THREE.Vector2(0.245, -0.15), // lower hem tucked neatly onto cuirass
  ];
  const cowlGeo = new THREE.LatheGeometry(cowlPts, 10);
  const cwPos = cowlGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cwPos.count; i++) {
    const x = cwPos.getX(i);
    const y = cwPos.getY(i);
    const z = cwPos.getZ(i);
    const fold = 1 + Math.sin(Math.atan2(z, x) * 6) * 0.04;
    cwPos.setXYZ(i, x * 1.08 * fold, y, z * 0.88 * fold);
  }
  cowlGeo.computeVertexNormals();
  const shoulderCowl = new THREE.Mesh(cowlGeo, cloakMat);
  shoulderCowl.position.set(0, 0.47, 0.22);
  shoulderCowl.rotation.x = 1.52;
  g.add(shoulderCowl);

  // Subtle tarnished-bronze cloak clasp resting across the shoulder cowl collar
  const cowlClasp = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.016, 4, 9), trimMat);
  cowlClasp.scale.set(1.06, 0.88, 1.0);
  cowlClasp.position.set(0, 0.43, 0.28);
  cowlClasp.rotation.x = Math.PI * 0.5 + 1.56;
  g.add(cowlClasp);

  // Covered Hooded Head — compact human scale, tucked tightly against shoulders, bowed FACE-DOWN to the ground
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.26, 0.40);
  headGroup.rotation.set(1.48, 0.04, 0.0);

  // Deep dark shrouded inner void inside the hood (NO visible face — pure dark shadow facing straight down)
  const innerShadow = new THREE.Mesh(new THREE.SphereGeometry(0.142, 7, 6), darkSteelMat);
  innerShadow.scale.set(0.88, 1.02, 0.92);
  headGroup.add(innerShadow);

  // Sleek Sculpted Medieval/Dark-Fantasy Pointed Crimson Hood Covering Her Entire Bowed Head
  // Local +Y = crown/peak swept gracefully toward the nape, local -Y = front hood brow pressed down into the stone!
  const hoodPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.27), // graceful pointed medieval hood tail
    new THREE.Vector2(0.085, 0.21),
    new THREE.Vector2(0.158, 0.11), // crown
    new THREE.Vector2(0.180, -0.01), // temples
    new THREE.Vector2(0.178, -0.12), // deep cowl brow shielding her face completely
    new THREE.Vector2(0.150, -0.185), // tucked veil rim resting into the earth
  ];
  const hoodGeo = new THREE.LatheGeometry(hoodPts, 10);
  const hdPos = hoodGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < hdPos.count; i++) {
    const hx = hdPos.getX(i);
    const hy = hdPos.getY(i);
    const hz = hdPos.getZ(i);
    const ang = Math.atan2(hz, hx);
    const fold = 1 + Math.sin(ang * 5) * 0.045;
    // Sweep the pointed hood tail gracefully backward toward her nape/shoulders
    const peakCurve = hy > 0.04 ? -(hy - 0.04) * 0.56 : 0;
    const cheekFlare = hy < -0.05 && hz < 0 ? 1.12 : 1.0;
    hdPos.setXYZ(i, hx * 0.92 * fold, hy, hz * 1.02 * fold * cheekFlare + peakCurve);
  }
  hoodGeo.computeVertexNormals();
  const hoodMesh = new THREE.Mesh(hoodGeo, cloakMat);
  hoodMesh.rotation.x = -0.28;
  headGroup.add(hoodMesh);

  // Fine tarnished-bronze trim hugging the bowed crimson hood brow
  const hoodTrim = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.013, 4, 10), trimMat);
  hoodTrim.rotation.x = Math.PI * 0.5 + 0.16;
  hoodTrim.position.set(0, -0.09, 0.01);
  headGroup.add(hoodTrim);

  // Subtle dark-silver hair mass tucked closely inside the lower hood rim (only peeks out at the bottom)
  const hairUnder = new THREE.Mesh(new THREE.SphereGeometry(0.142, 8, 6), hairSolidMat);
  hairUnder.scale.set(0.88, 0.68, 0.90);
  hairUnder.position.set(0, -0.11, 0.02);
  headGroup.add(hairUnder);

  g.add(headGroup);

  // 6. Tapered Cascading Silver-Ash Hair Locks Spilling Naturally From Under the Bowed Hood Onto the Stone
  // Builds a single organically tapered & curved hair lock (narrowing to a pointed tip — never a flat sheet)
  const buildTaperedHairLock = (
    width: number,
    length: number,
    startX: number,
    startY: number,
    startZ: number,
    driftX: number,
    driftZ: number,
    curlAmp: number,
    curlPhase: number,
  ): THREE.PlaneGeometry => {
    const geo = new THREE.PlaneGeometry(width, length, 3, 7);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      const t = Math.min(1, Math.max(0, (length * 0.5 - ly) / length));
      // Swell softly just out of the hood then taper cleanly to a slender pointed lock tip
      const taper = Math.max(0.08, (1 - t * 0.88) * (0.78 + Math.sin(t * Math.PI) * 0.35));
      const curl = Math.sin(t * Math.PI * 1.35 + curlPhase) * curlAmp * t;
      const worldX = startX + t * driftX + curl + lx * taper;
      const worldY = Math.max(0.032, startY * Math.pow(Math.max(0, 1 - t), 1.85) + 0.018);
      const worldZ = startZ + t * driftZ + lx * taper * 0.18;
      pos.setXYZ(i, worldX, worldY, worldZ);
    }
    geo.computeVertexNormals();
    return geo;
  };

  // Near-side main draped lock (gently stirred at the loose tip by the slow mournful wind)
  const hairGeo = buildTaperedHairLock(0.17, 0.54, -0.09, 0.20, 0.43, -0.22, 0.10, 0.04, 0.2);
  const hPos = hairGeo.attributes.position as THREE.BufferAttribute;
  const hairBasePos = new Float32Array(hPos.array);
  g.add(new THREE.Mesh(hairGeo, hairFringeMat));

  // Secondary overlapping tapered locks spilling from underneath the bowed hood rim onto the dark stone
  const extraLocks: THREE.PlaneGeometry[] = [
    buildTaperedHairLock(0.16, 0.46, -0.02, 0.16, 0.47, -0.08, 0.28, 0.035, 1.1),
    buildTaperedHairLock(0.15, 0.44, 0.06, 0.16, 0.48, 0.11, 0.24, -0.03, 0.6),
    buildTaperedHairLock(0.14, 0.48, -0.12, 0.19, 0.39, -0.24, -0.12, 0.03, 2.0),
    buildTaperedHairLock(0.14, 0.46, 0.11, 0.19, 0.42, 0.22, 0.06, -0.035, 1.6),
  ];
  for (const lockGeo of extraLocks) {
    g.add(new THREE.Mesh(lockGeo, hairFringeMat));
  }

  // Subtle dark crushed stone & ash pillowed right beneath her bowed hooded brow & pooling hair
  const buriedRubble = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.62, 0.08, 7), ashMoundMat);
  buriedRubble.scale.set(1.15, 1.0, 0.92);
  buriedRubble.position.set(0, 0.024, 0.48);
  g.add(buriedRubble);

  // 7. Draped Tattered Crimson Cloak flowing seamlessly from the shoulder cowl down behind her kneeling form
  const cloakGeo = new THREE.PlaneGeometry(0.60, 1.18, 5, 7);
  const cPos = cloakGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    const y = cPos.getY(i);
    const t = Math.min(1, Math.max(0, (0.59 - y) / 1.18));
    const worldZ = 0.16 - t * 1.12;
    const archY =
      t < 0.46
        ? 0.58 + Math.sin((t / 0.46) * Math.PI) * 0.06 - t * 0.12
        : Math.max(0.04, 0.52 * Math.pow(Math.max(0, 1 - (t - 0.46) / 0.54), 1.35));
    const shiftX = 0.09 + t * 0.10;
    const spreadX = shiftX + x * (0.64 + t * 0.52);
    const wrapDrop = -Math.abs(x) * 0.12 * (1 - t * 0.65);
    cPos.setXYZ(i, spreadX, Math.max(0.036, archY + wrapDrop), worldZ);
  }
  cloakGeo.computeVertexNormals();
  const cloakBasePos = new Float32Array(cPos.array);
  const cloakMesh = new THREE.Mesh(cloakGeo, cloakMat);
  g.add(cloakMesh);

  return { group: g, cloakGeo, cloakBasePos, hairGeo, hairBasePos };
}
