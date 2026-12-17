import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildPlayerDollRig } from '../game/firstPerson3d';
import { createRoughSurfaceMaterial } from '../game/roughTextures';
import type { PlayerEquipment } from '../game/types';

interface PlayerDoll3DProps {
  equipment: PlayerEquipment;
  appearanceSeed?: number;
  gender?: 'male' | 'female';
  className?: string;
}

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const PlayerDoll3D: React.FC<PlayerDoll3DProps> = ({
  equipment,
  appearanceSeed = 1996,
  gender,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const yawRef = useRef<number>(0.24);
  const draggingRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const renderTriggerRef = useRef<(() => void) | null>(null);
  const [spinTick, setSpinTick] = useState(0);

  // Stable key representing visible equipped gear & hero identity so rig rebuilds when gear or run changes
  const equipKey = [
    equipment.headId ?? '',
    equipment.bodyId ?? '',
    equipment.legsId ?? '',
    equipment.cloakId ?? '',
    equipment.glovesId ?? '',
    equipment.bootsId ?? '',
    equipment.weaponId ?? '',
    equipment.shieldId ?? '',
    equipment.amuletId ?? '',
    equipment.ringId ?? '',
    equipment.ring2Id ?? '',
    equipment.talismanId ?? '',
    appearanceSeed,
    gender ?? '',
  ].join('|');

  const sceneRefs = useRef<{
    scene: THREE.Scene | null;
    rig: (ReturnType<typeof buildPlayerDollRig>) | null;
  }>({ scene: null, rig: null });

  // Mount WebGLRenderer once
  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;
    const isSoft = detectSoftwareGl();

    const w = Math.max(1, Math.round(host.clientWidth) || 230);
    const h = Math.max(1, Math.round(host.clientHeight) || 310);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoft,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoft ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRefs.current.scene = scene;

    // Procedural Studio Environment Map for crisp metallic glint on armor & blades
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 30);
    const syncCameraFraming = (cw: number, ch: number) => {
      const aspect = cw / Math.max(1, ch);
      camera.aspect = aspect;
      // Pull camera back gently only if the container gets very narrow so proportions stay 1:1 without clipping
      const narrowBoost = aspect < 0.62 ? 0.62 / Math.max(0.36, aspect) : 1.0;
      camera.position.set(0, 1.06, 3.38 * narrowBoost);
      camera.lookAt(0, 0.98, 0);
      camera.updateProjectionMatrix();
    };
    syncCameraFraming(w, h);

    const hemi = new THREE.HemisphereLight(0xdce6f5, 0x2c2620, 1.35);
    const key = new THREE.DirectionalLight(0xfff0d4, 1.9);
    key.position.set(2.4, 3.6, 3.2);
    const rim = new THREE.DirectionalLight(0x88b4e8, 0.85);
    rim.position.set(-2.5, 2.2, -2.6);
    scene.add(hemi, key, rim);

    // Grounded beveled rough stone pedestal plinth + contact shadow
    const plinthGeo = new THREE.CylinderGeometry(0.56, 0.64, 0.12, 10);
    const plinthMat = createRoughSurfaceMaterial('roughStone', {
      color: 0x5c626c,
      roughness: 0.92,
      metalness: 0.08,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.06;
    scene.add(plinth);

    const shadowGeo = new THREE.CircleGeometry(0.42, 14);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x050608,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.008;
    scene.add(shadow);

    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    const startSec = performance.now() * 0.001;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 50);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const drawFrame = () => {
      if (disposed) return;
      const rig = sceneRefs.current.rig;
      if (rig) {
        const now = performance.now() * 0.001 - startSec;
        rig.animate(isSoft ? 0 : now);
        rig.group.rotation.y = yawRef.current;
      }
      renderer.render(scene, camera);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        drawFrame();
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoft) afterDraw(done);
        else done();
      });
    };

    renderTriggerRef.current = requestRender;

    // Smooth idle breathing on hardware GPUs; strictly on-demand on Software WebGL
    const gpuLoop = () => {
      if (disposed) return;
      drawFrame();
      frameId = requestAnimationFrame(gpuLoop);
    };

    const ro = new ResizeObserver(() => {
      if (disposed || !mountRef.current) return;
      const nw = Math.round(mountRef.current.clientWidth);
      const nh = Math.round(mountRef.current.clientHeight);
      if (nw < 8 || nh < 8) return;
      syncCameraFraming(nw, nh);
      renderer.setSize(nw, nh, false);
      if (isSoft) requestRender();
    });
    ro.observe(host);

    if (isSoft) {
      requestRender();
    } else {
      frameId = requestAnimationFrame(gpuLoop);
    }

    return () => {
      disposed = true;
      renderTriggerRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      if (sceneRefs.current.rig) {
        scene.remove(sceneRefs.current.rig.group);
        sceneRefs.current.rig.dispose();
        sceneRefs.current.rig = null;
      }
      sceneRefs.current.scene = null;
      plinthGeo.dispose();
      plinthMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild 3D character doll meshes whenever equipped gear changes
  useEffect(() => {
    const scene = sceneRefs.current.scene;
    if (!scene) return;
    if (sceneRefs.current.rig) {
      scene.remove(sceneRefs.current.rig.group);
      sceneRefs.current.rig.dispose();
      sceneRefs.current.rig = null;
    }
    const rig = buildPlayerDollRig(equipment, appearanceSeed, gender);
    rig.group.rotation.y = yawRef.current;
    scene.add(rig.group);
    sceneRefs.current.rig = rig;
    renderTriggerRef.current?.();
  }, [equipKey]);

  // Re-render when user clicks rotate buttons
  useEffect(() => {
    renderTriggerRef.current?.();
  }, [spinTick]);

  // Reliable window-level pointer drag so dragging works seamlessly inside iframes & over WebGL canvases
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingRef.current.active) return;
      const dx = e.clientX - draggingRef.current.lastX;
      draggingRef.current.lastX = e.clientX;
      yawRef.current += dx * 0.016;
      if (sceneRefs.current.rig) {
        sceneRefs.current.rig.group.rotation.y = yawRef.current;
      }
      renderTriggerRef.current?.();
    };
    const onUp = () => {
      draggingRef.current.active = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingRef.current = { active: true, lastX: e.clientX };
  };

  return (
    <div
      data-testid="player-doll-3d"
      data-hero-gender={gender ?? 'auto'}
      data-appearance-seed={appearanceSeed}
      className={`relative flex flex-col items-center justify-center overflow-hidden border border-white/25 ${className}`}
      style={{
        background:
          'radial-gradient(ellipse at 50% 42%, rgba(76, 84, 96, 0.55) 0%, rgba(28, 31, 36, 0.88) 72%, rgba(14, 16, 20, 0.96) 100%)',
      }}
    >
      <div
        ref={mountRef}
        onPointerDown={handlePointerDown}
        style={{ touchAction: 'none', userSelect: 'none' }}
        className="w-full flex-1 min-h-0 cursor-grab active:cursor-grabbing"
        title="Drag to turn character"
      />
      {/* Clean bottom turn controls (works seamlessly alongside dragging the 3D doll) */}
      <div className="shrink-0 w-full flex items-center justify-between border-t border-white/20 bg-black/55 px-2 py-1.5">
        <button
          type="button"
          onClick={() => {
            yawRef.current -= Math.PI / 4;
            if (sceneRefs.current.rig) sceneRefs.current.rig.group.rotation.y = yawRef.current;
            setSpinTick((t) => t + 1);
          }}
          aria-label="Rotate character left"
          className="kf-btn kf-tall px-2.5 py-0 text-[20px] leading-tight cursor-pointer"
        >
          ◄
        </button>
        <button
          type="button"
          onClick={() => {
            yawRef.current += Math.PI / 4;
            if (sceneRefs.current.rig) sceneRefs.current.rig.group.rotation.y = yawRef.current;
            setSpinTick((t) => t + 1);
          }}
          aria-label="Rotate character right"
          className="kf-btn kf-tall px-2.5 py-0 text-[20px] leading-tight cursor-pointer"
        >
          ►
        </button>
      </div>
    </div>
  );
};
