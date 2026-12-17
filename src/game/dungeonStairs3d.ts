import * as THREE from 'three';
import { createRoughSurfaceMaterial } from './roughTextures';

export type DungeonStairsState = 'open' | 'sealed' | 'return';

export interface BuiltDungeonStairs3D {
  group: THREE.Group;
  direction: 'down' | 'up';
  stepCount: number;
  setVisualState: (state: DungeonStairsState, nowSec: number) => void;
  dispose: () => void;
}

/**
 * Builds a rough-textured 3D carved stone dungeon staircase (descending or ascending)
 * with gothic stone archway, recessed masonry steps, flanking stone balustrades,
 * wrought-iron torch sconces, and animated 3D flames — replacing the legacy 2D stair sprite!
 *
 * Local origin (0, 0, 0) sits flush on the dungeon floor tile.
 * Local +Z faces the open floor approach where the player walks up to the stairs.
 */
export function buildDungeonStairs3D(direction: 'down' | 'up' = 'down'): BuiltDungeonStairs3D {
  const group = new THREE.Group();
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

  const isUp = direction === 'up';

  const stoneMat = regMat(
    createRoughSurfaceMaterial('roughStone', {
      color: isUp ? 0x9b927c : 0x767470,
      repeat: [2, 2],
      bumpScale: 0.09,
    }),
  );
  const darkStoneMat = regMat(
    createRoughSurfaceMaterial('cobbleHearth', {
      color: isUp ? 0x6f6858 : 0x4b4a48,
      repeat: [2, 2],
      bumpScale: 0.1,
    }),
  );
  const treadMat = regMat(
    createRoughSurfaceMaterial('roughStone', {
      color: isUp ? 0xb4a482 : 0x64625e,
      repeat: [2, 1],
      bumpScale: 0.085,
    }),
  );
  const ironMat = regMat(
    createRoughSurfaceMaterial('hammeredIron', {
      color: 0x3b4048,
      repeat: [1, 2],
      bumpScale: 0.065,
    }),
  );
  const trimMat = regMat(
    createRoughSurfaceMaterial('agedBronze', {
      color: isUp ? 0xd9b355 : 0x9e8960,
      repeat: [1, 1],
      bumpScale: 0.055,
    }),
  );
  const voidMat = regMat(
    createRoughSurfaceMaterial('charredSoot', {
      color: isUp ? 0x2a271f : 0x090a0d,
      repeat: [1, 1],
      bumpScale: 0.04,
      emissive: isUp ? 0x3b2d12 : 0x050810,
      emissiveIntensity: isUp ? 0.35 : 0.15,
    }),
  );
  const flameMat = regMat(
    createRoughSurfaceMaterial('glowingEmber', {
      color: isUp ? 0xfee082 : 0x7fd8ff,
      emissive: isUp ? 0xf59e0b : 0x38bdf8,
      emissiveIntensity: 0.95,
      bumpScale: 0.04,
    }),
  );
  const sealGateMat = regMat(
    createRoughSurfaceMaterial('hammeredIron', {
      color: 0x6b4528,
      repeat: [1, 2],
      bumpScale: 0.07,
    }),
  );

  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    parent: THREE.Object3D = group,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };

  // 1. Stone Threshold Slab & Flanking Low Balustrade Curb Walls
  addMesh(regGeo(new THREE.BoxGeometry(2.72, 0.14, 2.58)), darkStoneMat, [0, 0.07, 0]);
  for (const sx of [-1, 1]) {
    // Low stepped stone curb wall flanking the stairwell opening
    addMesh(regGeo(new THREE.BoxGeometry(0.32, 0.56, 2.38)), stoneMat, [sx * 1.18, 0.36, 0]);
    addMesh(regGeo(new THREE.BoxGeometry(0.4, 0.12, 2.48)), darkStoneMat, [sx * 1.18, 0.68, 0]);
    // Front stone corner newel posts
    addMesh(regGeo(new THREE.BoxGeometry(0.42, 0.92, 0.42)), stoneMat, [sx * 1.18, 0.52, 1.06]);
    addMesh(regGeo(new THREE.ConeGeometry(0.28, 0.24, 4)), trimMat, [sx * 1.18, 1.08, 1.06], [0, Math.PI * 0.25, 0]);
  }

  // 2. Towering Carved Stone Gothic Archway at the Back/Portal Side (-Z)
  const archZ = -0.82;
  for (const sx of [-1, 1]) {
    // Column plinth + rough-hewn stone jamb + capital
    addMesh(regGeo(new THREE.BoxGeometry(0.56, 0.36, 0.68)), darkStoneMat, [sx * 1.12, 0.24, archZ]);
    addMesh(regGeo(new THREE.BoxGeometry(0.44, 2.35, 0.56)), stoneMat, [sx * 1.12, 1.56, archZ]);
    addMesh(regGeo(new THREE.BoxGeometry(0.54, 0.22, 0.64)), darkStoneMat, [sx * 1.12, 2.74, archZ]);
    // Angled gothic pointed-arch voussoirs meeting at center keystone
    addMesh(
      regGeo(new THREE.BoxGeometry(1.18, 0.38, 0.58)),
      stoneMat,
      [sx * 0.54, 3.04, archZ],
      [0, 0, -sx * 0.36],
    );
  }
  // Carved bronze/stone keystone + backing stone gable crown
  addMesh(regGeo(new THREE.BoxGeometry(0.44, 0.52, 0.66)), trimMat, [0, 3.24, archZ]);
  addMesh(regGeo(new THREE.BoxGeometry(2.68, 0.24, 0.64)), darkStoneMat, [0, 3.52, archZ]);
  // Dark stone hood/throat wall closing the back behind the steps so you see into the stairwell
  addMesh(regGeo(new THREE.BoxGeometry(2.1, 2.95, 0.26)), voidMat, [0, 1.55, archZ - 0.28]);
  addMesh(regGeo(new THREE.BoxGeometry(2.35, 0.22, 0.72)), darkStoneMat, [0, 2.95, archZ - 0.16]);

  // 3. Sculpted 3D Stone Steps!
  const stepCount = 6;
  if (direction === 'down') {
    // Dark sunken stairwell pit interior + 6 distinct descending chiseled stone treads
    addMesh(regGeo(new THREE.BoxGeometry(1.96, 0.1, 2.02)), voidMat, [0, 0.12, 0.02]);
    for (let i = 0; i < stepCount; i++) {
      // Steps start near the front (+Z) and step downward into the dark back archway (-Z)
      // Built as stepped stone terraces descending from front threshold toward the deep throat
      const frac = i / (stepCount - 1);
      const stepW = 1.94 - frac * 0.14;
      const stepH = Math.max(0.12, 0.56 - i * 0.082);
      const stepD = 0.32;
      const stepZ = 0.84 - i * 0.31;
      addMesh(regGeo(new THREE.BoxGeometry(stepW, stepH, stepD)), i % 2 === 0 ? treadMat : stoneMat, [
        0,
        0.08 + stepH * 0.5,
        stepZ,
      ]);
      // Subtle iron nosing strip along each front step edge so each tread reads unmistakably in torchlight
      addMesh(regGeo(new THREE.BoxGeometry(stepW - 0.08, 0.04, 0.05)), trimMat, [
        0,
        0.08 + stepH + 0.01,
        stepZ + stepD * 0.5 - 0.02,
      ]);
    }
    // Deep recessed lower shadow opening beneath the archway
    addMesh(regGeo(new THREE.BoxGeometry(1.78, 1.65, 0.35)), voidMat, [0, 0.9, archZ + 0.05]);
  } else {
    // Ascending 3D stone flight climbing UPWARD from front (+Z) toward the sunlit/golden archway (-Z)
    for (let i = 0; i < stepCount; i++) {
      const stepH = 0.22 + i * 0.22;
      const stepZ = 0.88 - i * 0.32;
      addMesh(regGeo(new THREE.BoxGeometry(1.92, stepH, 0.34)), i % 2 === 0 ? treadMat : stoneMat, [
        0,
        0.1 + stepH * 0.5,
        stepZ,
      ]);
      addMesh(regGeo(new THREE.BoxGeometry(1.86, 0.04, 0.05)), trimMat, [
        0,
        0.1 + stepH + 0.01,
        stepZ + 0.15,
      ]);
    }
  }

  // 4. Optional Iron Portcullis Bars (shown only when sealed for a boss/relic floor!)
  const sealGate = new THREE.Group();
  sealGate.position.set(0, 0, archZ + 0.22);
  for (let bx = -0.72; bx <= 0.72; bx += 0.28) {
    addMesh(regGeo(new THREE.CylinderGeometry(0.036, 0.036, 2.55, 6)), sealGateMat, [bx, 1.45, 0], [0, 0, 0], sealGate);
  }
  addMesh(regGeo(new THREE.BoxGeometry(1.85, 0.1, 0.09)), sealGateMat, [0, 0.9, 0], [0, 0, 0], sealGate);
  addMesh(regGeo(new THREE.BoxGeometry(1.85, 0.1, 0.09)), sealGateMat, [0, 2.0, 0], [0, 0, 0], sealGate);
  sealGate.visible = false;
  group.add(sealGate);

  // 5. Flanking Wrought-Iron Wall Torch Sconces & Animated 3D Flame Crystals
  const flames: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const sconceX = sx * 1.12;
    const sconceY = 1.92;
    const sconceZ = archZ + 0.34;
    addMesh(regGeo(new THREE.BoxGeometry(0.14, 0.38, 0.1)), ironMat, [sconceX, sconceY, sconceZ - 0.05]);
    addMesh(regGeo(new THREE.CylinderGeometry(0.12, 0.07, 0.2, 6)), ironMat, [sconceX, sconceY + 0.08, sconceZ + 0.08]);
    const fl = addMesh(regGeo(new THREE.OctahedronGeometry(0.13, 0)), flameMat, [
      sconceX,
      sconceY + 0.3,
      sconceZ + 0.08,
    ]);
    flames.push(fl);
  }

  // Keystone signal lantern crystal
  const crownGem = addMesh(regGeo(new THREE.OctahedronGeometry(0.16, 0)), flameMat, [0, 3.24, archZ + 0.36]);
  flames.push(crownGem);

  const setVisualState = (state: DungeonStairsState, nowSec: number) => {
    sealGate.visible = state === 'sealed';
    if (state === 'sealed') {
      flameMat.color.setHex(0x8a5a2b);
      flameMat.emissive.setHex(0x4a2510);
      flameMat.emissiveIntensity = 0.35;
    } else if (state === 'return') {
      const pulse = Math.sin(nowSec * 4.2) > 0;
      flameMat.color.setHex(pulse ? 0xfacc15 : 0x4ade80);
      flameMat.emissive.setHex(pulse ? 0xca8a04 : 0x16a34a);
      flameMat.emissiveIntensity = 1.05;
    } else {
      const pulse = Math.sin(nowSec * 3.5) > 0;
      flameMat.color.setHex(isUp ? 0xfee082 : pulse ? 0xf2c14e : 0x6ec6ff);
      flameMat.emissive.setHex(isUp ? 0xf59e0b : pulse ? 0xd97706 : 0x0284c7);
      flameMat.emissiveIntensity = 0.92;
    }

    for (let i = 0; i < flames.length; i++) {
      const flick = 0.86 + Math.sin(nowSec * 8.2 + i * 2.1) * 0.16 + Math.cos(nowSec * 14.3 + i) * 0.08;
      flames[i].scale.set(flick * 0.92, flick * 1.24, flick * 0.92);
      flames[i].rotation.y = nowSec * 1.4 + i;
    }
  };

  return {
    group,
    direction,
    stepCount,
    setVisualState,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
