import * as THREE from 'three';
import type { RoomTextureSet } from './textures';

export interface TitleLakeBundle {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  waterTexture: THREE.Texture;
  mistPlanes: {
    mesh: THREE.Mesh;
    baseX: number;
    baseY: number;
    baseZ: number;
    speed: number;
    phase: number;
  }[];
  ashPoints: THREE.Points;
  ashPositions: Float32Array;
  ripples: { mesh: THREE.Mesh; phase: number; baseScale: number }[];
  skyDome: THREE.Mesh;
  update: (timeSec: number, dt: number, camera: THREE.PerspectiveCamera) => void;
  dispose: () => void;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Pure pitch-black King's Field PS1 Title Screen Void:
 * Clean black expanse with slow drifting dust specks — no floating 3D objects.
 */
export function buildTitleBlastedLake(
  textures: RoomTextureSet,
  isSoftwareGl = false,
): TitleLakeBundle {
  const group = new THREE.Group();
  const rng = makeRng(199611);

  const skyGeo = new THREE.SphereGeometry(90, 12, 8);
  const skyMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // Subtle dummy waterMesh to preserve TitleLakeBundle contract
  const dummyTex = textures.rustWallColor;
  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.01, 0.01),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  waterMesh.visible = false;
  group.add(waterMesh);

  // Slow cold dust specks suspended in deep black space
  const ashCount = isSoftwareGl ? 56 : 110;
  const ashPositions = new Float32Array(ashCount * 3);
  const ashSpeed = new Float32Array(ashCount);
  for (let i = 0; i < ashCount; i++) {
    ashPositions[i * 3] = (rng() - 0.5) * 28;
    ashPositions[i * 3 + 1] = (rng() - 0.5) * 16;
    ashPositions[i * 3 + 2] = -4 - rng() * 20;
    ashSpeed[i] = 0.08 + rng() * 0.16;
  }
  const ashGeo = new THREE.BufferGeometry();
  ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPositions, 3));
  const ashMat = new THREE.PointsMaterial({
    color: 0xa8b4c4,
    size: 0.075,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const ashPoints = new THREE.Points(ashGeo, ashMat);
  group.add(ashPoints);

  const mistPlanes: TitleLakeBundle['mistPlanes'] = [];
  const ripples: TitleLakeBundle['ripples'] = [];

  const update = (_timeSec: number, dt: number, camera: THREE.PerspectiveCamera): void => {
    const clampedDt = Math.min(dt, 0.05);
    camera.position.set(0, 0.25, 0);
    camera.lookAt(0, 0.15, -13.5);

    const ashAttr = ashGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < ashCount; i++) {
      let y = ashPositions[i * 3 + 1] + ashSpeed[i] * clampedDt;
      if (y > 8.5) y = -8.5;
      ashPositions[i * 3 + 1] = y;
    }
    ashAttr.needsUpdate = true;
  };

  const dispose = (): void => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
  };

  return {
    group,
    waterMesh,
    waterTexture: dummyTex,
    mistPlanes,
    ashPoints,
    ashPositions,
    ripples,
    skyDome,
    update,
    dispose,
  };
}
