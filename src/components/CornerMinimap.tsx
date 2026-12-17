import React, { useEffect, useRef } from 'react';
import type { AutomapSnapshot } from '../game/scene';
import type { DungeonBiome } from '../game/types';
import { getShopMapStyle } from './DungeonAutomap';

interface CornerMinimapProps {
  snapshot: AutomapSnapshot | null;
  exploredPct: number;
  gigaCountdownSec?: number;
  gigaActive?: boolean;
  isAmbush?: boolean;
  onOpenFullMap: () => void;
}

// Muted PS1 stone/slate biome floor tints
const BIOME_COLORS: Record<DungeonBiome, string> = {
  caves: '#4a4c52',
  forest: '#3d4c42',
  castle: '#4b515c',
  crypt: '#3d444e',
  volcano: '#573a36',
  ice: '#4b5f6e',
  swamp: '#3a4c45',
  red_night: '#593638',
  marble: '#524b50',
  meat: '#5c383b',
  mire: '#394c4a',
  bone: '#5a5854',
  rust: '#59453e',
  salt_flats: '#66727a',
  fungal_grotto: '#4d445c',
  obsidian_citadel: '#383846',
  sunken_ruins: '#3a5258',
  amber_dunes: '#62594b',
  basalt_columns: '#414954',
  petrified_grove: '#505254',
  crimson_sanctuary: '#5a3638',
  crystal_caverns: '#47506b',
  abyss: '#422c54',
};

function shadeHex(hex: string, elev: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const factor = 0.78 + elev * 0.14;
  const nr = Math.min(255, Math.max(0, Math.round(r * factor)));
  const ng = Math.min(255, Math.max(0, Math.round(g * factor)));
  const nb = Math.min(255, Math.max(0, Math.round(b * factor)));
  return `rgb(${nr},${ng},${nb})`;
}

export const CornerMinimap: React.FC<CornerMinimapProps> = ({
  snapshot,
  exploredPct,
  gigaCountdownSec,
  gigaActive = false,
  isAmbush = false,
  onOpenFullMap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!snapshot || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#11151b';
    ctx.fillRect(0, 0, w, h);

    // Subtle cool-slate reticle rings
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.24, 0, Math.PI * 2);
    ctx.arc(cx, cy, w * 0.44, 0, Math.PI * 2);
    ctx.stroke();

    const drawPlayerArrow = (px: number, py: number, yaw: number) => {
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      const rx = -fz;
      const rz = fx;
      const len = 6.5;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#090c10';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(px + fx * len, py + fz * len);
      ctx.lineTo(
        px - fx * len * 0.55 + rx * len * 0.58,
        py - fz * len * 0.55 + rz * len * 0.58,
      );
      ctx.lineTo(
        px - fx * len * 0.55 - rx * len * 0.58,
        py - fz * len * 0.55 - rz * len * 0.58,
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    // Walkable Interior floorplan
    if (snapshot.locationMode === 'tavern' && snapshot.tavern) {
      const tv = snapshot.tavern;
      const pad = 14;
      const scale = Math.min((w - pad * 2) / (tv.halfW * 2), (h - pad * 2) / (tv.halfD * 2));
      const toPx = (wx: number, wz: number) => ({
        x: cx + wx * scale,
        y: cy + wz * scale,
      });

      const roomW = tv.halfW * 2 * scale;
      const roomH = tv.halfD * 2 * scale;
      ctx.fillStyle = '#252b34';
      ctx.fillRect(cx - roomW * 0.5, cy - roomH * 0.5, roomW, roomH);

      ctx.strokeStyle = 'rgba(10, 14, 20, 0.42)';
      ctx.lineWidth = 1;
      for (let py = cy - roomH * 0.5; py <= cy + roomH * 0.5; py += 7) {
        ctx.beginPath();
        ctx.moveTo(cx - roomW * 0.5, py);
        ctx.lineTo(cx + roomW * 0.5, py);
        ctx.stroke();
      }

      ctx.strokeStyle = '#7c8899';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - roomW * 0.5, cy - roomH * 0.5, roomW, roomH);

      const hp = toPx(tv.hearthPos.x, tv.hearthPos.z);
      ctx.fillStyle = '#b4532a';
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 5.5, 0, Math.PI * 2);
      ctx.fill();

      for (const t of tv.tables) {
        const tp = toPx(t.x, t.z);
        const tw = Math.max(4, t.w * scale);
        const td = Math.max(4, t.d * scale);
        ctx.fillStyle = '#3e4652';
        ctx.strokeStyle = '#11151b';
        ctx.lineWidth = 1;
        ctx.fillRect(tp.x - tw * 0.5, tp.y - td * 0.5, tw, td);
        ctx.strokeRect(tp.x - tw * 0.5, tp.y - td * 0.5, tw, td);
      }

      const ep = toPx(tv.exitDoor.x, tv.exitDoor.z);
      ctx.fillStyle = '#2c4a38';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.4;
      ctx.fillRect(ep.x - 7, ep.y - 3.5, 14, 7);
      ctx.strokeRect(ep.x - 7, ep.y - 3.5, 14, 7);

      for (const pat of tv.patrons) {
        const pp = toPx(pat.x, pat.z);
        ctx.fillStyle = pat.role === 'innkeeper' ? '#e2e8f0' : '#7ea8c4';
        ctx.strokeStyle = '#090c10';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, pat.role === 'innkeeper' ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const playerPos = toPx(snapshot.playerX, snapshot.playerZ);
      drawPlayerArrow(playerPos.x, playerPos.y, snapshot.playerYaw);
      return;
    }

    const N = snapshot.gridSize;
    const isTown = snapshot.locationMode === 'town';
    const viewRadiusTiles = 14;
    const pad = 6;
    const cell = isTown ? (w - pad * 2) / N : w / (viewRadiusTiles * 2);
    const pGridX = snapshot.playerX / snapshot.tileSize + N * 0.5;
    const pGridZ = snapshot.playerZ / snapshot.tileSize + N * 0.5;
    const camGridX = isTown ? N * 0.5 : pGridX;
    const camGridZ = isTown ? N * 0.5 : pGridZ;

    const worldToPx = (wx: number, wz: number) => ({
      x: cx + (wx / snapshot.tileSize + N * 0.5 - camGridX) * cell,
      y: cy + (wz / snapshot.tileSize + N * 0.5 - camGridZ) * cell,
    });

    const getTile = (gx: number, gz: number) => {
      if (gx < 0 || gz < 0 || gx >= N || gz >= N) return null;
      return snapshot.tiles[gz * N + gx];
    };

    const minGx = isTown ? 0 : Math.max(0, Math.floor(camGridX - viewRadiusTiles - 1));
    const maxGx = isTown ? N - 1 : Math.min(N - 1, Math.ceil(camGridX + viewRadiusTiles + 1));
    const minGz = isTown ? 0 : Math.max(0, Math.floor(camGridZ - viewRadiusTiles - 1));
    const maxGz = isTown ? N - 1 : Math.min(N - 1, Math.ceil(camGridZ + viewRadiusTiles + 1));

    for (let gz = minGz; gz <= maxGz; gz++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        const idx = gz * N + gx;
        if (!isTown && !snapshot.explored[idx]) continue;
        const tile = snapshot.tiles[idx];
        const px = cx + (gx - camGridX) * cell;
        const py = cy + (gz - camGridZ) * cell;

        if (tile.solid) {
          if (isTown) {
            ctx.fillStyle = '#191e26';
            ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
          }
          continue;
        }

        if (isTown) {
          ctx.fillStyle = '#3d444f';
        } else if (tile.floorStyle === 'lava') {
          ctx.fillStyle = '#8a3222';
        } else if (tile.topographyRole === 'trench' && (tile.floorStyle === 'mire' || tile.floorStyle === 'swamp')) {
          ctx.fillStyle = '#253b36';
        } else if (tile.topographyRole === 'bridge') {
          ctx.fillStyle = '#6c737d';
        } else {
          ctx.fillStyle = shadeHex(BIOME_COLORS[tile.wallStyle], tile.elevation);
        }
        ctx.fillRect(px, py, cell + 0.5, cell + 0.5);

        ctx.fillStyle = isTown ? '#788496' : '#8b96a6';
        const wallT = Math.max(1.1, cell * 0.22);
        if (getTile(gx, gz - 1)?.solid) ctx.fillRect(px, py, cell + 0.5, wallT);
        if (getTile(gx, gz + 1)?.solid) ctx.fillRect(px, py + cell - wallT, cell + 0.5, wallT);
        if (getTile(gx - 1, gz)?.solid) ctx.fillRect(px, py, wallT, cell + 0.5);
        if (getTile(gx + 1, gz)?.solid) ctx.fillRect(px + cell - wallT, py, wallT, cell + 0.5);

        if (!isTown && tile.rampDir !== null) {
          ctx.fillStyle = '#cbd5e1';
          if (tile.rampDir === 'N' || tile.rampDir === 'S') {
            ctx.fillRect(px + 1, py + cell * 0.3, cell - 2, Math.max(1, cell * 0.16));
            ctx.fillRect(px + 1, py + cell * 0.62, cell - 2, Math.max(1, cell * 0.16));
          } else {
            ctx.fillRect(px + cell * 0.3, py + 1, Math.max(1, cell * 0.16), cell - 2);
            ctx.fillRect(px + cell * 0.62, py + 1, Math.max(1, cell * 0.16), cell - 2);
          }
        }
      }
    }

    if (isTown) {
      if (snapshot.waterTiles.length > 0) {
        ctx.fillStyle = '#294256';
        for (const wt of snapshot.waterTiles) {
          if (wt.gx < minGx || wt.gx > maxGx || wt.gz < minGz || wt.gz > maxGz) continue;
          const px = cx + (wt.gx - camGridX) * cell;
          const py = cy + (wt.gz - camGridZ) * cell;
          ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
        }
      }

      for (const cit of snapshot.citizens) {
        const cp = worldToPx(cit.x, cit.z);
        if (cp.x < -4 || cp.x > w + 4 || cp.y < -4 || cp.y > h + 4) continue;
        ctx.fillStyle = '#8b97a8';
        ctx.beginPath();
        ctx.arc(cp.x, cp.y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const shop of snapshot.shops) {
        const sp = worldToPx(shop.x, shop.z);
        if (sp.x < -6 || sp.x > w + 6 || sp.y < -6 || sp.y > h + 6) continue;
        const st = getShopMapStyle(shop.shopKind, shop.isCastle);
        if (shop.isCastle) {
          ctx.fillStyle = st.fill;
          ctx.strokeStyle = st.stroke;
          ctx.lineWidth = 1.6;
          ctx.fillRect(sp.x - 5, sp.y - 5, 10, 10);
          ctx.strokeRect(sp.x - 5, sp.y - 5, 10, 10);

          // Crisp miniature "KEEP" text label clamped neatly inside the minimap frame
          ctx.save();
          ctx.font = 'bold 12px "VT323", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          const lbl = 'KEEP';
          const tw = ctx.measureText(lbl).width;
          const bx = Math.max(tw * 0.5 + 5, Math.min(w - tw * 0.5 - 5, sp.x));
          const by = Math.max(15, sp.y - 7);
          ctx.fillStyle = 'rgba(10, 12, 17, 0.92)';
          ctx.fillRect(bx - tw * 0.5 - 3, by - 12, tw + 6, 12);
          ctx.strokeStyle = st.fill;
          ctx.lineWidth = 1;
          ctx.strokeRect(bx - tw * 0.5 - 3, by - 12, tw + 6, 12);
          ctx.fillStyle = st.stroke;
          ctx.fillText(lbl, bx, by);
          ctx.restore();
        } else {
          ctx.fillStyle = st.fill;
          ctx.strokeStyle = st.stroke;
          ctx.lineWidth = 1.2;
          ctx.fillRect(sp.x - 3.5, sp.y - 3.5, 7, 7);
          ctx.strokeRect(sp.x - 3.5, sp.y - 3.5, 7, 7);
        }
      }

      for (const npc of snapshot.npcs) {
        const np = worldToPx(npc.x, npc.z);
        const isErrandHandover = npc.handoverKind === 'errand';
        const isDungeonHandover = npc.handoverKind === 'dungeon' || (npc.turnInReady && !isErrandHandover);
        const isHandover = isErrandHandover || isDungeonHandover;

        if (!isHandover && (np.x < -6 || np.x > w + 6 || np.y < -6 || np.y > h + 6)) continue;

        if (isHandover) {
          // Always keep handover NPC beacon visible even if near the town edge
          const mx = Math.max(9, Math.min(w - 9, np.x));
          const my = Math.max(9, Math.min(h - 9, np.y));
          const ringColor = '#4ade80';
          const fillColor = '#4ade80';
          const coreColor = '#fef08a';

          ctx.save();
          // Outer beacon halo ring
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(mx, my, 6.5, 0, Math.PI * 2);
          ctx.stroke();

          // Distinct diamond handover marker
          const r = 4.5;
          ctx.fillStyle = fillColor;
          ctx.strokeStyle = '#090c10';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(mx, my - r);
          ctx.lineTo(mx + r, my);
          ctx.lineTo(mx, my + r);
          ctx.lineTo(mx - r, my);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = coreColor;
          ctx.fillRect(mx - 1.2, my - 1.2, 2.4, 2.4);
          ctx.restore();
        } else {
          ctx.fillStyle = npc.hasQuest ? '#facc15' : '#7ea8c4';
          ctx.strokeStyle = '#090c10';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(np.x, np.y, npc.hasQuest ? 3.5 : 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      const gateList =
        snapshot.gates.length > 0
          ? snapshot.gates
          : snapshot.gatePos
            ? [{ dir: 'N', x: snapshot.gatePos.x, z: snapshot.gatePos.z, openRoad: false }]
            : [];

      for (const gate of gateList) {
        const gp = worldToPx(gate.x, gate.z);
        const dx = gp.x - cx;
        const dy = gp.y - cy;
        const maxRim = w * 0.5 - 8;
        const distPx = Math.hypot(dx, dy);
        const inBounds = Math.abs(dx) <= maxRim && Math.abs(dy) <= maxRim;
        const mx = inBounds ? gp.x : cx + (dx / Math.max(0.001, distPx)) * maxRim;
        const my = inBounds ? gp.y : cy + (dy / Math.max(0.001, distPx)) * maxRim;

        ctx.save();
        ctx.fillStyle = '#181e26';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(mx, my, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#eef2f6';
        ctx.font = 'bold 13px "VT323", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(gate.dir, mx, my + 0.5);
        ctx.restore();
      }
    } else {
      for (const loot of snapshot.loots) {
        const gx = Math.floor(loot.x / snapshot.tileSize + N * 0.5);
        const gz = Math.floor(loot.z / snapshot.tileSize + N * 0.5);
        if (gx < 0 || gz < 0 || gx >= N || gz >= N) continue;
        if (!snapshot.explored[gz * N + gx]) continue;
        const lp = worldToPx(loot.x, loot.z);
        if (lp.x < -4 || lp.x > w + 4 || lp.y < -4 || lp.y > h + 4) continue;
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const enemy of snapshot.livingEnemies) {
        const ep = worldToPx(enemy.x, enemy.z);
        if (ep.x < -8 || ep.x > w + 8 || ep.y < -8 || ep.y > h + 8) continue;
        ctx.fillStyle = enemy.isGiga ? '#e2e8f0' : enemy.isFlying ? '#7ea8c4' : '#c23b3e';
        ctx.strokeStyle = '#090c10';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, enemy.isGiga ? 4.4 : 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (snapshot.questRelic && !snapshot.questRelic.collected) {
        const rp = worldToPx(snapshot.questRelic.x, snapshot.questRelic.z);
        const dx = rp.x - cx;
        const dy = rp.y - cy;
        const maxRim = w * 0.5 - 9;
        const distPx = Math.hypot(dx, dy);
        const inBounds = Math.abs(dx) <= maxRim && Math.abs(dy) <= maxRim;
        const rx = inBounds ? rp.x : cx + (dx / Math.max(0.001, distPx)) * maxRim;
        const ry = inBounds ? rp.y : cy + (dy / Math.max(0.001, distPx)) * maxRim;
        ctx.save();
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#090c10';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const dp = worldToPx(snapshot.downstairs.x, snapshot.downstairs.z);
      const dx = dp.x - cx;
      const dy = dp.y - cy;
      const maxRim = w * 0.5 - 9;
      const distPx = Math.hypot(dx, dy);
      const inBounds = Math.abs(dx) <= maxRim && Math.abs(dy) <= maxRim;
      const mx = inBounds ? dp.x : cx + (dx / Math.max(0.001, distPx)) * maxRim;
      const my = inBounds ? dp.y : cy + (dy / Math.max(0.001, distPx)) * maxRim;

      ctx.save();
      ctx.fillStyle = '#181e26';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(mx, my, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#eef2f6';
      ctx.font = 'bold 14px "VT323", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('>', mx, my + 0.5);
      ctx.restore();
    }

    const pp = isTown ? worldToPx(snapshot.playerX, snapshot.playerZ) : { x: cx, y: cy };
    drawPlayerArrow(pp.x, pp.y, snapshot.playerYaw);
  }, [snapshot]);

  if (!snapshot) return null;

  const isTown = snapshot.locationMode === 'town';
  const isTavern = snapshot.locationMode === 'tavern';
  const showReckonerTimer = !isTown && !isTavern && !isAmbush && (typeof gigaCountdownSec === 'number' || gigaActive);
  const remSec = Math.max(0, Math.ceil(gigaCountdownSec ?? 0));
  const mm = Math.floor(remSec / 60);
  const ss = String(remSec % 60).padStart(2, '0');
  const timerUrgent = gigaActive || remSec <= 20;
  const timerWarning = !timerUrgent && remSec <= 45;

  return (
    <button
      type="button"
      data-testid="hud-minimap"
      onClick={onOpenFullMap}
      aria-label="Open map"
      className="pointer-events-auto kf-window flex w-[182px] flex-col overflow-hidden cursor-pointer text-left hover:brightness-105"
    >
      <canvas
        ref={canvasRef}
        width={176}
        height={176}
        className="block w-full aspect-square pixel-canvas"
      />
      <div className="flex w-full items-center justify-between gap-1 border-t border-white/20 bg-[#141820]/90 px-2 py-1 kf-tall text-[21px] leading-none uppercase text-[#dce4ee]">
        <span className="truncate min-w-0">
          {isTavern
            ? snapshot.tavern?.tavernName ?? 'INTERIOR'
            : isTown
              ? snapshot.townName
              : `D:${snapshot.depth} · ${exploredPct}%`}
        </span>
        <span className="shrink-0 text-[#94a3b8]">[V]</span>
      </div>
      {showReckonerTimer && (
        <div
          data-testid="minimap-reckoner-timer"
          className={`flex w-full items-center justify-between gap-1 border-t border-white/15 px-2 py-1 kf-tall text-[18px] leading-none uppercase tracking-[0.03em] ${
            timerUrgent
              ? 'bg-[#361318]/95 text-[#fca5a5]'
              : timerWarning
                ? 'bg-[#2c2114]/95 text-[#fcd34d]'
                : 'bg-[#0f131a]/92 text-[#cbd5e1]'
          }`}
        >
          <span className="truncate min-w-0">PALE RECKONER</span>
          <span className="shrink-0 font-bold tabular-nums">
            {gigaActive ? 'HERE' : `${mm}:${ss}`}
          </span>
        </div>
      )}
    </button>
  );
};
