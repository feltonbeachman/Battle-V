import React, { useEffect, useRef } from 'react';
import type { AutomapSnapshot } from '../game/scene';
import { CONTINENT_NAME } from '../game/world';
import type { DungeonBiome, TownShopKind } from '../game/types';

export const SHOP_KIND_MAP_COLOR: Record<TownShopKind | 'castle', { fill: string; stroke: string; label: string }> = {
  armoury: { fill: '#c94a44', stroke: '#fca5a5', label: 'ARMORY' },
  general: { fill: '#d9a441', stroke: '#fde68a', label: 'MARKET' },
  pawn: { fill: '#d9a441', stroke: '#fde68a', label: 'MARKET' },
  arcane: { fill: '#8f6fd4', stroke: '#ddd6fe', label: 'MAGIC' },
  alchemist: { fill: '#4ca670', stroke: '#bbf7d0', label: 'APOTH' },
  tavern: { fill: '#d97c38', stroke: '#fed7aa', label: 'INN' },
  temple: { fill: '#5ca4d6', stroke: '#bae6fd', label: 'TEMPLE' },
  guild: { fill: '#b5658e', stroke: '#fbcfe8', label: 'GUILD' },
  castle: { fill: '#d8b85c', stroke: '#fef3c7', label: 'CASTLE' },
};

export function getShopMapStyle(shopKind: TownShopKind | null | undefined, isCastle?: boolean): {
  fill: string;
  stroke: string;
  label: string;
} {
  if (isCastle) return SHOP_KIND_MAP_COLOR.castle;
  if (shopKind && SHOP_KIND_MAP_COLOR[shopKind]) return SHOP_KIND_MAP_COLOR[shopKind];
  return SHOP_KIND_MAP_COLOR.general;
}

export interface LocalMapPanelProps {
  snapshot: AutomapSnapshot | null;
  active?: boolean;
}

interface DungeonAutomapProps {
  open: boolean;
  snapshot: AutomapSnapshot | null;
  onSwitchToWorldMap: () => void;
  onClose: () => void;
}

// Muted, dark PS1 stone/slate biome floor tints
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

export const LocalMapPanel: React.FC<LocalMapPanelProps> = ({ snapshot, active = true }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active || !snapshot || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#10141a';
    ctx.fillRect(0, 0, w, h);

    const drawPlayerArrow = (px: number, py: number, yaw: number, arrowLen: number) => {
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      const rx = -fz;
      const rz = fx;
      ctx.fillStyle = '#f1f5f9';
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + fx * arrowLen, py + fz * arrowLen);
      ctx.lineTo(
        px - fx * arrowLen * 0.55 + rx * arrowLen * 0.55,
        py - fz * arrowLen * 0.55 + rz * arrowLen * 0.55,
      );
      ctx.lineTo(
        px - fx * arrowLen * 0.55 - rx * arrowLen * 0.55,
        py - fz * arrowLen * 0.55 - rz * arrowLen * 0.55,
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    // Walkable Interior full map
    if (snapshot.locationMode === 'tavern' && snapshot.tavern) {
      const tv = snapshot.tavern;
      const pad = 42;
      const scale = Math.min((w - pad * 2) / (tv.halfW * 2), (h - pad * 2) / (tv.halfD * 2));
      const cx = w * 0.5;
      const cy = h * 0.5;
      const toPx = (wx: number, wz: number) => ({
        x: cx + wx * scale,
        y: cy + wz * scale,
      });

      const roomW = tv.halfW * 2 * scale;
      const roomH = tv.halfD * 2 * scale;

      ctx.fillStyle = '#252b34';
      ctx.fillRect(cx - roomW * 0.5, cy - roomH * 0.5, roomW, roomH);

      ctx.strokeStyle = 'rgba(10, 14, 20, 0.45)';
      ctx.lineWidth = 1.5;
      for (let py = cy - roomH * 0.5; py <= cy + roomH * 0.5; py += 16) {
        ctx.beginPath();
        ctx.moveTo(cx - roomW * 0.5, py);
        ctx.lineTo(cx + roomW * 0.5, py);
        ctx.stroke();
      }

      ctx.strokeStyle = '#7c8899';
      ctx.lineWidth = 4;
      ctx.strokeRect(cx - roomW * 0.5, cy - roomH * 0.5, roomW, roomH);

      // Hearth
      const hp = toPx(tv.hearthPos.x, tv.hearthPos.z);
      ctx.fillStyle = '#38404c';
      ctx.fillRect(hp.x - 24, hp.y - 14, 48, 28);
      ctx.fillStyle = '#b4532a';
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 28px "VT323", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('HEARTH', hp.x, hp.y + 18);

      // Tables & Counter
      for (const t of tv.tables) {
        const tp = toPx(t.x, t.z);
        const tw = Math.max(14, t.w * scale);
        const td = Math.max(14, t.d * scale);
        ctx.fillStyle = '#3e4652';
        ctx.strokeStyle = '#11151b';
        ctx.lineWidth = 2;
        ctx.fillRect(tp.x - tw * 0.5, tp.y - td * 0.5, tw, td);
        ctx.strokeRect(tp.x - tw * 0.5, tp.y - td * 0.5, tw, td);
      }

      // Exit Door
      const ep = toPx(tv.exitDoor.x, tv.exitDoor.z);
      ctx.fillStyle = '#2c4a38';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.fillRect(ep.x - 38, ep.y - 14, 76, 28);
      ctx.strokeRect(ep.x - 38, ep.y - 14, 76, 28);
      ctx.fillStyle = '#eef2f6';
      ctx.font = 'bold 26px "VT323", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DOOR', ep.x, ep.y + 1);

      // Patrons
      for (const pat of tv.patrons) {
        const pp = toPx(pat.x, pat.z);
        ctx.fillStyle = pat.role === 'innkeeper' ? '#e2e8f0' : '#7ea8c4';
        ctx.strokeStyle = '#090c10';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, pat.role === 'innkeeper' ? 12 : 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.font = 'bold 28px "VT323", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const lbl = pat.name.toUpperCase();
        const lw = ctx.measureText(lbl).width;
        ctx.fillStyle = 'rgba(14, 18, 24, 0.92)';
        ctx.fillRect(pp.x - lw * 0.5 - 6, pp.y - 40, lw + 12, 26);
        ctx.fillStyle = '#f1f5f9';
        ctx.fillText(lbl, pp.x, pp.y - 14);
        ctx.restore();
      }

      const playerPos = toPx(snapshot.playerX, snapshot.playerZ);
      drawPlayerArrow(playerPos.x, playerPos.y, snapshot.playerYaw, 13);
      return;
    }

    const N = snapshot.gridSize;
    const pad = 18;
    const cell = Math.floor(Math.min((w - pad * 2) / N, (h - pad * 2) / N));
    const offsetX = Math.floor((w - cell * N) * 0.5);
    const offsetY = Math.floor((h - cell * N) * 0.5);

    const getTile = (gx: number, gz: number) => {
      if (gx < 0 || gz < 0 || gx >= N || gz >= N) return null;
      return snapshot.tiles[gz * N + gx];
    };

    const isTown = snapshot.locationMode === 'town';

    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const idx = gz * N + gx;
        if (!isTown && !snapshot.explored[idx]) continue;
        const tile = snapshot.tiles[idx];
        const px = offsetX + gx * cell;
        const py = offsetY + gz * cell;

        if (tile.solid) {
          if (isTown) {
            ctx.fillStyle = '#191e26';
            ctx.fillRect(px, py, cell, cell);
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
        ctx.fillRect(px, py, cell, cell);

        ctx.fillStyle = isTown ? '#788496' : '#8b96a6';
        const wallT = Math.max(1, Math.floor(cell * 0.16));
        if (getTile(gx, gz - 1)?.solid) ctx.fillRect(px, py, cell, wallT);
        if (getTile(gx, gz + 1)?.solid) ctx.fillRect(px, py + cell - wallT, cell, wallT);
        if (getTile(gx - 1, gz)?.solid) ctx.fillRect(px, py, wallT, cell);
        if (getTile(gx + 1, gz)?.solid) ctx.fillRect(px + cell - wallT, py, wallT, cell);

        if (!isTown) {
          const nNorth = getTile(gx, gz - 1);
          if (nNorth && !nNorth.solid && Math.abs(nNorth.elevation - tile.elevation) > 0.32) {
            ctx.fillStyle = nNorth.elevation > tile.elevation ? 'rgba(214,224,238,0.42)' : 'rgba(10,12,16,0.52)';
            ctx.fillRect(px, py, cell, Math.max(1, Math.floor(cell * 0.12)));
          }
          const nWest = getTile(gx - 1, gz);
          if (nWest && !nWest.solid && Math.abs(nWest.elevation - tile.elevation) > 0.32) {
            ctx.fillStyle = nWest.elevation > tile.elevation ? 'rgba(214,224,238,0.42)' : 'rgba(10,12,16,0.52)';
            ctx.fillRect(px, py, Math.max(1, Math.floor(cell * 0.12)), cell);
          }

          if (tile.rampDir !== null) {
            ctx.fillStyle = 'rgba(186, 200, 218, 0.78)';
            const stripes = Math.max(2, Math.floor(cell / 3));
            const horiz = tile.rampDir === 'N' || tile.rampDir === 'S';
            for (let s = 0; s < stripes; s++) {
              if (horiz) {
                ctx.fillRect(px + 1, py + 1 + s * 3, cell - 2, 1);
              } else {
                ctx.fillRect(px + 1 + s * 3, py + 1, 1, cell - 2);
              }
            }
          }
        }
      }
    }

    const toPx = (wx: number, wz: number) => ({
      x: offsetX + (wx / snapshot.tileSize + N * 0.5) * cell,
      y: offsetY + (wz / snapshot.tileSize + N * 0.5) * cell,
    });

    if (isTown) {
      if (snapshot.waterTiles.length > 0) {
        ctx.fillStyle = '#294256';
        for (const wt of snapshot.waterTiles) {
          ctx.fillRect(offsetX + wt.gx * cell, offsetY + wt.gz * cell, cell, cell);
        }
      }

      for (const cit of snapshot.citizens) {
        const cp = toPx(cit.x, cit.z);
        ctx.fillStyle = '#9aa6b5';
        ctx.beginPath();
        ctx.arc(cp.x, cp.y, Math.max(2.2, cell * 0.18), 0, Math.PI * 2);
        ctx.fill();
      }

      for (const shop of snapshot.shops) {
        const sp = toPx(shop.x, shop.z);
        const st = getShopMapStyle(shop.shopKind, shop.isCastle);
        const s = shop.isCastle ? Math.max(18, cell * 1.25) : Math.max(13, cell * 0.94);
        ctx.fillStyle = st.fill;
        ctx.strokeStyle = st.stroke;
        ctx.lineWidth = shop.isCastle ? 2.8 : 2.2;
        ctx.fillRect(sp.x - s * 0.5, sp.y - s * 0.5, s, s);
        ctx.strokeRect(sp.x - s * 0.5, sp.y - s * 0.5, s, s);

        ctx.save();
        const fontPx = shop.isCastle
          ? Math.max(30, Math.round(cell * 1.65))
          : Math.max(26, Math.round(cell * 1.45));
        ctx.font = `bold ${fontPx}px "VT323", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const label = (shop.isCastle ? shop.signText || 'KEEP' : shop.signText).toUpperCase();
        const tw = ctx.measureText(label).width;
        const boxH = fontPx + 2;
        const labelY = sp.y - s * 0.65;
        ctx.fillStyle = 'rgba(10, 12, 17, 0.92)';
        ctx.fillRect(sp.x - tw * 0.5 - 6, labelY - boxH + 3, tw + 12, boxH);
        ctx.strokeStyle = st.fill;
        ctx.lineWidth = 2;
        ctx.strokeRect(sp.x - tw * 0.5 - 6, labelY - boxH + 3, tw + 12, boxH);
        ctx.fillStyle = st.stroke;
        ctx.fillText(label, sp.x, labelY);
        ctx.restore();
      }

      for (const npc of snapshot.npcs) {
        const np = toPx(npc.x, npc.z);
        const isErrandHandover = npc.handoverKind === 'errand';
        const isDungeonHandover = npc.handoverKind === 'dungeon' || (npc.turnInReady && !isErrandHandover);
        const isHandover = isErrandHandover || isDungeonHandover;
        const radius = isHandover
          ? Math.max(10.5, cell * 0.78)
          : Math.max(6, cell * 0.48);

        if (isHandover) {
          const strokeColor = '#4ade80';
          const fillColor = '#65b86f';
          const textColor = '#a3f0ae';

          ctx.save();
          // Outer beacon ring
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(np.x, np.y, radius + 5, 0, Math.PI * 2);
          ctx.stroke();

          // Distinct diamond turn-in marker
          ctx.fillStyle = fillColor;
          ctx.strokeStyle = '#090c10';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(np.x, np.y - radius);
          ctx.lineTo(np.x + radius, np.y);
          ctx.lineTo(np.x, np.y + radius);
          ctx.lineTo(np.x - radius, np.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          if (npc.name) {
            const fontPx = Math.max(27, Math.round(cell * 1.45));
            ctx.font = `bold ${fontPx}px "VT323", monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            const label = `★ TURN IN: ${npc.name.toUpperCase()}`;
            const tw = ctx.measureText(label).width;
            ctx.fillStyle = 'rgba(10, 14, 20, 0.94)';
            ctx.fillRect(np.x - tw * 0.5 - 7, np.y - radius - fontPx - 8, tw + 14, fontPx + 4);
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 2;
            ctx.strokeRect(np.x - tw * 0.5 - 7, np.y - radius - fontPx - 8, tw + 14, fontPx + 4);
            ctx.fillStyle = textColor;
            ctx.fillText(label, np.x, np.y - radius - 6);
          }
          ctx.restore();
        } else {
          ctx.fillStyle = npc.hasQuest ? '#facc15' : '#7ea8c4';
          ctx.strokeStyle = '#090c10';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(np.x, np.y, radius, 0, Math.PI * 2);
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
        const gp = toPx(gate.x, gate.z);
        ctx.save();
        ctx.fillStyle = '#181e26';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(gp.x, gp.y, Math.max(15, cell * 1.05), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#eef2f6';
        ctx.font = `bold ${Math.max(26, Math.round(cell * 1.5))}px "VT323", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(gate.dir, gp.x, gp.y + 1);
        ctx.restore();
      }
    } else {
      for (const loot of snapshot.loots) {
        const gx = Math.floor(loot.x / snapshot.tileSize + N * 0.5);
        const gz = Math.floor(loot.z / snapshot.tileSize + N * 0.5);
        if (gx < 0 || gz < 0 || gx >= N || gz >= N) continue;
        if (!snapshot.explored[gz * N + gx]) continue;
        const lp = toPx(loot.x, loot.z);
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, Math.max(2.4, cell * 0.24), 0, Math.PI * 2);
        ctx.fill();
      }

      if (snapshot.doors) {
        for (const door of snapshot.doors) {
          const gx = Math.floor(door.x / snapshot.tileSize + N * 0.5);
          const gz = Math.floor(door.z / snapshot.tileSize + N * 0.5);
          if (gx < 0 || gz < 0 || gx >= N || gz >= N) continue;
          if (!snapshot.explored[gz * N + gx]) continue;
          const dp2 = toPx(door.x, door.z);
          ctx.fillStyle = door.open ? '#4c5664' : '#94a3b8';
          ctx.strokeStyle = '#090c10';
          ctx.lineWidth = 1.4;
          const s = Math.max(4, cell * 0.5);
          ctx.fillRect(dp2.x - s * 0.5, dp2.y - s * 0.5, s, s);
          ctx.strokeRect(dp2.x - s * 0.5, dp2.y - s * 0.5, s, s);
        }
      }

      if (snapshot.vaultChests) {
        for (const chest of snapshot.vaultChests) {
          if (chest.opened) continue;
          const gx = Math.floor(chest.x / snapshot.tileSize + N * 0.5);
          const gz = Math.floor(chest.z / snapshot.tileSize + N * 0.5);
          if (gx < 0 || gz < 0 || gx >= N || gz >= N) continue;
          if (!snapshot.explored[gz * N + gx]) continue;
          const cp = toPx(chest.x, chest.z);
          const rad = Math.max(5, cell * 0.5);
          ctx.fillStyle = chest.isHidden ? '#c4b5fd' : '#e2e8f0';
          ctx.strokeStyle = '#090c10';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(cp.x, cp.y - rad);
          ctx.lineTo(cp.x + rad, cp.y);
          ctx.lineTo(cp.x, cp.y + rad);
          ctx.lineTo(cp.x - rad, cp.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      if (snapshot.bazaarVault) {
        const bv = snapshot.bazaarVault;
        const bgx = Math.floor(bv.x / snapshot.tileSize + N * 0.5);
        const bgz = Math.floor(bv.z / snapshot.tileSize + N * 0.5);
        const bSeen =
          bv.discovered ||
          (bgx >= 0 && bgz >= 0 && bgx < N && bgz < N && Boolean(snapshot.explored[bgz * N + bgx]));
        if (bSeen) {
          const bp = toPx(bv.x, bv.z);
          ctx.save();
          ctx.fillStyle = '#2a2238';
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, Math.max(8, cell * 0.75), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#e2e8f0';
          ctx.font = `bold ${Math.max(15, Math.round(cell * 1.1))}px "VT323", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('B', bp.x, bp.y + 0.5);
          ctx.restore();
        }
      }

      if (snapshot.cultSanctum) {
        const cs = snapshot.cultSanctum;
        const cgx = Math.floor(cs.x / snapshot.tileSize + N * 0.5);
        const cgz = Math.floor(cs.z / snapshot.tileSize + N * 0.5);
        const cSeen =
          cs.discovered ||
          (cgx >= 0 && cgz >= 0 && cgx < N && cgz < N && Boolean(snapshot.explored[cgz * N + cgx]));
        if (cSeen) {
          const cp = toPx(cs.x, cs.z);
          ctx.save();
          ctx.fillStyle = '#241830';
          ctx.strokeStyle = '#c4b5fd';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cp.x, cp.y, Math.max(8, cell * 0.75), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#e9d5ff';
          ctx.font = `bold ${Math.max(15, Math.round(cell * 1.1))}px "VT323", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✦', cp.x, cp.y + 0.5);
          ctx.restore();
        }
      }

      for (const enemy of snapshot.livingEnemies) {
        const ep = toPx(enemy.x, enemy.z);
        if (enemy.isAnomalyGiant) {
          ctx.strokeStyle = '#7dd3fc';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ep.x, ep.y, Math.max(7, cell * 0.68), 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#d94848';
          ctx.beginPath();
          ctx.arc(ep.x, ep.y, Math.max(4, cell * 0.42), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = enemy.isGiga ? '#e2e8f0' : enemy.isFlying ? '#7ea8c4' : '#b83b3e';
          ctx.beginPath();
          ctx.arc(
            ep.x,
            ep.y,
            enemy.isGiga ? Math.max(5, cell * 0.5) : Math.max(2.4, cell * 0.24),
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }

      if (snapshot.questRelic && !snapshot.questRelic.collected) {
        const rp = toPx(snapshot.questRelic.x, snapshot.questRelic.z);
        ctx.save();
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#090c10';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, Math.max(8.5, cell * 0.76), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#090c10';
        ctx.font = `bold ${Math.max(15, Math.round(cell * 1.05))}px "VT323", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', rp.x, rp.y + 0.5);
        ctx.restore();
      }

      const dp = toPx(snapshot.downstairs.x, snapshot.downstairs.z);
      ctx.save();
      ctx.fillStyle = '#181e26';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(dp.x, dp.y, Math.max(8, cell * 0.76), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#eef2f6';
      ctx.font = `bold ${Math.max(16, Math.round(cell * 1.2))}px "VT323", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('>', dp.x, dp.y + 0.5);
      ctx.restore();

      if (snapshot.upstairs) {
        const up = toPx(snapshot.upstairs.x, snapshot.upstairs.z);
        ctx.save();
        ctx.fillStyle = '#14261c';
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(up.x, up.y, Math.max(8, cell * 0.76), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#eef2f6';
        ctx.font = `bold ${Math.max(16, Math.round(cell * 1.2))}px "VT323", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('<', up.x, up.y + 0.5);
        ctx.restore();
      }

      if (snapshot.abyssGate) {
        const ag = toPx(snapshot.abyssGate.x, snapshot.abyssGate.z);
        ctx.save();
        ctx.fillStyle = '#241230';
        ctx.strokeStyle = '#d8b4fe';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ag.x, ag.y, Math.max(8.5, cell * 0.8), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f3e8ff';
        ctx.font = `bold ${Math.max(16, Math.round(cell * 1.2))}px "VT323", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Ω', ag.x, ag.y + 0.5);
        ctx.restore();
      }
    }

    const pp = toPx(snapshot.playerX, snapshot.playerZ);
    drawPlayerArrow(pp.x, pp.y, snapshot.playerYaw, Math.max(8, cell * 0.88));
  }, [active, snapshot]);

  if (!snapshot) {
    return (
      <div className="flex h-full items-center justify-center kf-tall text-[26px] text-[#94a3b8]">
        NO MAP DATA
      </div>
    );
  }

  const isTown = snapshot.locationMode === 'town';
  const isTavern = snapshot.locationMode === 'tavern';
  const title = isTavern
    ? snapshot.tavern?.tavernName ?? 'INTERIOR'
    : isTown
      ? snapshot.townName
      : `${snapshot.currentRoomName} · D:${snapshot.depth}`;

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="local-map-panel">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="kf-tall text-[32px] leading-none uppercase text-[#f1f5f9] kf-text-shadow">
          {title}
        </span>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center bg-[#10141a] border border-white/25 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={940}
          height={640}
          className="h-full w-full object-contain pixel-canvas"
        />
      </div>
    </div>
  );
};

export const DungeonAutomap: React.FC<DungeonAutomapProps> = ({
  open,
  snapshot,
  onSwitchToWorldMap,
  onClose,
}) => {
  if (!open || !snapshot) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-5 select-none"
      style={{ background: 'rgba(8, 10, 14, 0.82)' }}
      onClick={onClose}
    >
      <div
        className="kf-window-solid w-full max-w-[1040px] h-[min(86vh,740px)] flex flex-col p-4"
        style={{ backgroundColor: 'rgba(42, 46, 54, 0.94)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/20">
          <div className="flex gap-2">
            <span className="kf-btn kf-btn-active kf-tall px-4 py-1 text-[22px] leading-none">
              LOCAL
            </span>
            <button
              type="button"
              onClick={onSwitchToWorldMap}
              className="kf-btn kf-tall px-4 py-1 text-[22px] leading-none cursor-pointer"
            >
              {CONTINENT_NAME}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="kf-btn kf-tall px-4 py-1 text-[22px] leading-none cursor-pointer"
          >
            CLOSE
          </button>
        </div>
        <div className="flex-1 min-h-0">
          <LocalMapPanel snapshot={snapshot} active={open} />
        </div>
      </div>
    </div>
  );
};
