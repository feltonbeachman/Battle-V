import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CONTINENT_NAME,
  WORLD_SECTOR_SIZE,
  computeTravelDays,
  computeTravelOptions,
  getProvinceName,
  getSettlementsInBounds,
  sampleContinentBiome,
  sampleContinentElevation,
} from '../game/world';
import type {
  DaggerfallQuest,
  HudSnapshot,
  TravelMode,
  TravelOption,
  WorldSettlement,
} from '../game/types';

export interface WorldMapPanelProps {
  hud: HudSnapshot;
  onTravelToSettlement: (settlement: WorldSettlement, mode: TravelMode) => void;
  onEnterQuestDungeon: (questId: string) => void;
  onTravelToQuestGiver: (quest: DaggerfallQuest) => void;
  onReturnToCurrentTown: () => void;
}

interface WorldMapModalProps extends WorldMapPanelProps {
  onSwitchToLocalMap: () => void;
  onClose: () => void;
}

// Molded, desaturated PS1 King's Field stone/slate/moss cartography palette
const BIOME_PALETTE: Record<string, [number, number, number]> = {
  deepOcean: [20, 27, 35],
  shallowSea: [32, 43, 53],
  plains: [52, 60, 50],
  forest: [37, 45, 39],
  highlands: [64, 64, 60],
  mountains: [58, 61, 66],
  snowPeaks: [108, 114, 120],
  meatBadlands: [68, 45, 47],
  redNightWastes: [66, 44, 42],
  saltSwamp: [43, 52, 50],
  volcanicCaldera: [52, 38, 38],
  glacialShelf: [72, 83, 92],
};

const RISK_STYLE: Record<TravelOption['riskLabel'], string> = {
  DEADLY: 'bg-[#3b191d] text-[#fca5a5] border-[#99363c]',
  HIGH: 'bg-[#38271c] text-[#fdba74] border-[#8c5a34]',
  MODERATE: 'bg-[#2a2f38] text-[#cbd5e1] border-[#64748b]',
  LOW: 'bg-[#1c3024] text-[#86efac] border-[#3d6e4e]',
};

const SETTLEMENT_KIND_COLORS: Record<WorldSettlement['size'], { fill: string; roof: string; text: string }> = {
  capital: { fill: '#e0bf64', roof: '#8c6922', text: '#fef0b8' },
  city: { fill: '#cc6868', roof: '#702629', text: '#fecaca' },
  town: { fill: '#75a8d4', roof: '#345878', text: '#cde6fa' },
  hamlet: { fill: '#7db587', roof: '#385e40', text: '#c4e8ca' },
};

function drawMedievalCastleIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: WorldSettlement['size'],
  selected: boolean,
  hasTurnIn: boolean,
  hasCourierDest: boolean,
): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  if (selected) {
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, size === 'capital' ? 16 : 13, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (hasTurnIn || hasCourierDest) {
    ctx.strokeStyle = hasCourierDest ? '#7dd3fc' : '#86efac';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, size === 'capital' ? 20 : 16, 0, Math.PI * 2);
    ctx.stroke();
  }

  const col = SETTLEMENT_KIND_COLORS[size];
  ctx.strokeStyle = '#090c10';
  ctx.lineWidth = 1.6;

  if (size === 'capital') {
    ctx.fillStyle = col.fill;
    ctx.fillRect(-10, -4, 20, 11);
    ctx.strokeRect(-10, -4, 20, 11);
    ctx.fillRect(-11, -11, 5, 18);
    ctx.strokeRect(-11, -11, 5, 18);
    ctx.fillRect(6, -11, 5, 18);
    ctx.strokeRect(6, -11, 5, 18);
    ctx.fillStyle = col.roof;
    ctx.beginPath();
    ctx.moveTo(-12, -11);
    ctx.lineTo(-8.5, -17);
    ctx.lineTo(-5, -11);
    ctx.moveTo(5, -11);
    ctx.lineTo(8.5, -17);
    ctx.lineTo(12, -11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0e1217';
    ctx.fillRect(-2.5, 0, 5, 7);
  } else if (size === 'city') {
    ctx.fillStyle = col.fill;
    ctx.fillRect(-8, -4, 16, 9);
    ctx.strokeRect(-8, -4, 16, 9);
    ctx.fillStyle = col.roof;
    ctx.fillRect(-8, -9, 5, 5);
    ctx.strokeRect(-8, -9, 5, 5);
    ctx.fillRect(3, -9, 5, 5);
    ctx.strokeRect(3, -9, 5, 5);
    ctx.fillStyle = '#0e1217';
    ctx.fillRect(-2, 0, 4, 5);
  } else if (size === 'town') {
    ctx.fillStyle = col.fill;
    ctx.fillRect(-6, -2, 12, 7);
    ctx.strokeRect(-6, -2, 12, 7);
    ctx.fillStyle = col.roof;
    ctx.beginPath();
    ctx.moveTo(-8, -2);
    ctx.lineTo(0, -9);
    ctx.lineTo(8, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = col.fill;
    ctx.fillRect(-4, -3, 8, 6);
    ctx.strokeRect(-4, -3, 8, 6);
  }

  ctx.restore();
}

function drawCompassRose(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(16, 20, 26, 0.86)';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const pts = [
    [0, -17, '#e2e8f0'],
    [17, 0, '#94a3b8'],
    [0, 17, '#64748b'],
    [-17, 0, '#94a3b8'],
  ] as const;

  for (const [tx, ty, col] of pts) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tx, ty);
    ctx.lineTo(ty * 0.24, -tx * 0.24);
    ctx.closePath();
    ctx.fill();
  }

  ctx.font = '700 22px "VT323", monospace';
  ctx.fillStyle = '#dce4ee';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -29);
  ctx.restore();
}

export const WorldMapPanel: React.FC<WorldMapPanelProps> = ({
  hud,
  onTravelToSettlement,
  onEnterQuestDungeon,
  onTravelToQuestGiver,
  onReturnToCurrentTown,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [centerWx, setCenterWx] = useState(hud.currentSettlement.wx);
  const [centerWz, setCenterWz] = useState(hud.currentSettlement.wz);
  const [zoom, setZoom] = useState(0.85);
  const [selectedSettlement, setSelectedSettlement] = useState<WorldSettlement>(
    hud.currentSettlement,
  );
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number; moved: boolean }>({
    active: false,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  const viewSpan = Math.round(310 / zoom);

  const visibleSettlements = useMemo(
    () =>
      getSettlementsInBounds(
        hud.worldSeed,
        centerWx - viewSpan,
        centerWx + viewSpan,
        centerWz - viewSpan * 0.72,
        centerWz + viewSpan * 0.72,
      ),
    [hud.worldSeed, centerWx, centerWz, viewSpan],
  );

  const centerProvince = useMemo(
    () =>
      getProvinceName(
        hud.worldSeed,
        Math.floor(centerWx / WORLD_SECTOR_SIZE),
        Math.floor(centerWz / WORLD_SECTOR_SIZE),
      ),
    [hud.worldSeed, centerWx, centerWz],
  );

  const playerWx =
    hud.locationMode === 'dungeon' && hud.activeDungeonQuest
      ? hud.activeDungeonQuest.wx
      : hud.currentSettlement.wx;
  const playerWz =
    hud.locationMode === 'dungeon' && hud.activeDungeonQuest
      ? hud.activeDungeonQuest.wz
      : hud.currentSettlement.wz;

  const travelOptions = useMemo(
    () => computeTravelOptions(hud.currentSettlement, selectedSettlement, hud.rank),
    [hud.currentSettlement, selectedSettlement, hud.rank],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scaleX = w / (viewSpan * 2);
    const scaleY = h / (viewSpan * 1.44);
    const scale = Math.min(scaleX, scaleY);

    const toScreenX = (wx: number) => w * 0.5 + (wx - centerWx) * scale;
    const toScreenY = (wz: number) => h * 0.5 + (wz - centerWz) * scale;

    // 1. Molded desaturated PS1 terrain relief with Bayer dither
    const pw = 195;
    const ph = 135;
    const off = document.createElement('canvas');
    off.width = pw;
    off.height = ph;
    const octx = off.getContext('2d');
    if (octx) {
      const img = octx.createImageData(pw, ph);
      const data = img.data;
      const stepX = w / pw;
      const stepY = h / ph;

      for (let py = 0; py < ph; py++) {
        const sy = (py + 0.5) * stepY;
        const wz = centerWz + (sy - h * 0.5) / scale;
        for (let px = 0; px < pw; px++) {
          const sx = (px + 0.5) * stepX;
          const wx = centerWx + (sx - w * 0.5) / scale;

          const elev = sampleContinentElevation(hud.worldSeed, wx, wz);
          const biome = sampleContinentBiome(hud.worldSeed, wx, wz);
          const base = BIOME_PALETTE[biome] ?? BIOME_PALETTE.plains;

          const bayer = ((px & 1) * 2 + (py & 1)) - 1.5;
          let r = base[0];
          let g = base[1];
          let b = base[2];

          if (biome === 'deepOcean') {
            const wave = (px + py * 3) % 9 === 0 && py % 2 === 0 ? 6 : 0;
            const depthShade = Math.max(-8, Math.min(6, (elev + 0.35) * 18));
            r = Math.max(10, Math.min(255, r + depthShade + wave + bayer * 2));
            g = Math.max(14, Math.min(255, g + depthShade + wave + bayer * 2));
            b = Math.max(18, Math.min(255, b + depthShade + wave + bayer * 2.5));
          } else if (biome === 'shallowSea') {
            const foam = elev > -0.025 && (px + py) % 2 === 0 ? 16 : 0;
            r = Math.min(255, r + foam + bayer * 2.5);
            g = Math.min(255, g + foam + bayer * 2.5);
            b = Math.min(255, b + foam + bayer * 2.5);
          } else {
            const elevNW = sampleContinentElevation(hud.worldSeed, wx - 14, wz - 14);
            const slope = Math.max(-16, Math.min(16, (elev - elevNW) * 125));
            const grain = (px * 7 + py * 13) % 7 === 0 ? -7 : 0;
            const crag = (biome === 'mountains' || biome === 'snowPeaks') && (px * 5 + py * 11) % 6 === 0 ? 12 : 0;
            r = Math.max(16, Math.min(220, r + slope + grain + crag + bayer * 3));
            g = Math.max(18, Math.min(220, g + slope + grain + crag + bayer * 3));
            b = Math.max(20, Math.min(220, b + slope + grain + crag + bayer * 3));
          }

          const idx = (py * pw + px) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 255;
        }
      }
      octx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, w, h);
    }

    // Subtle slate grid
    const minSx = Math.floor((centerWx - viewSpan) / WORLD_SECTOR_SIZE) - 1;
    const maxSx = Math.floor((centerWx + viewSpan) / WORLD_SECTOR_SIZE) + 1;
    const minSz = Math.floor((centerWz - viewSpan) / WORLD_SECTOR_SIZE) - 1;
    const maxSz = Math.floor((centerWz + viewSpan) / WORLD_SECTOR_SIZE) + 1;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let sx = minSx; sx <= maxSx; sx++) {
      const gx = toScreenX(sx * WORLD_SECTOR_SIZE);
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let sz = minSz; sz <= maxSz; sz++) {
      const gy = toScreenY(sz * WORLD_SECTOR_SIZE);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // Province labels (large crisp pixel font)
    const placedProvinceBoxes: [number, number, number, number][] = [];
    ctx.font = '700 24px "VT323", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const provStep = Math.max(2, Math.round(2.4 / Math.max(0.45, zoom)));
    for (let sx = minSx; sx <= maxSx; sx++) {
      if (Math.abs(sx) % provStep !== 0) continue;
      for (let sz = minSz; sz <= maxSz; sz++) {
        if (Math.abs(sz) % provStep !== 0) continue;
        const pwx = (sx + 0.5) * WORLD_SECTOR_SIZE;
        const pwz = (sz + 0.5) * WORLD_SECTOR_SIZE;
        if (sampleContinentElevation(hud.worldSeed, pwx, pwz) < 0.01) continue;
        const px = toScreenX(pwx);
        const py = toScreenY(pwz);
        if (px < 75 || px > w - 75 || py < 46 || py > h - 54) continue;
        const label = getProvinceName(hud.worldSeed, sx, sz).toUpperCase();
        const tw = ctx.measureText(label).width;
        const bx0 = px - tw * 0.5 - 24;
        const by0 = py - 22;
        const bx1 = px + tw * 0.5 + 24;
        const by1 = py + 22;
        if (placedProvinceBoxes.some(([ax0, ay0, ax1, ay1]) => bx0 < ax1 && bx1 > ax0 && by0 < ay1 && by1 > ay0)) {
          continue;
        }
        placedProvinceBoxes.push([bx0, by0, bx1, by1]);
        ctx.fillStyle = 'rgba(8, 10, 14, 0.72)';
        ctx.fillText(label, px + 1, py + 1);
        ctx.fillStyle = 'rgba(186, 198, 212, 0.44)';
        ctx.fillText(label, px, py);
      }
    }

    // Muted trade roads
    ctx.strokeStyle = 'rgba(162, 174, 190, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    const drawnRoads = new Set<string>();
    for (let i = 0; i < visibleSettlements.length; i++) {
      const a = visibleSettlements[i];
      const neighbors: { idx: number; d: number }[] = [];
      for (let j = 0; j < visibleSettlements.length; j++) {
        if (i === j) continue;
        const b = visibleSettlements[j];
        const d = Math.hypot(a.wx - b.wx, a.wz - b.wz);
        if (d < 135) neighbors.push({ idx: j, d });
      }
      neighbors.sort((u, v) => u.d - v.d);
      for (let k = 0; k < Math.min(2, neighbors.length); k++) {
        const j = neighbors[k].idx;
        const key = i < j ? `${i}:${j}` : `${j}:${i}`;
        if (drawnRoads.has(key)) continue;
        drawnRoads.add(key);
        const b = visibleSettlements[j];
        ctx.beginPath();
        ctx.moveTo(toScreenX(a.wx), toScreenY(a.wz));
        ctx.lineTo(toScreenX(b.wx), toScreenY(b.wz));
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    const sizeRank: Record<WorldSettlement['size'], number> = {
      capital: 4,
      city: 3,
      town: 2,
      hamlet: 1,
    };
    const sortedSettlements = [...visibleSettlements].sort((a, b) => {
      const aScore =
        (selectedSettlement.id === a.id ? 100 : 0) +
        (hud.currentSettlement.id === a.id ? 50 : 0) +
        sizeRank[a.size];
      const bScore =
        (selectedSettlement.id === b.id ? 100 : 0) +
        (hud.currentSettlement.id === b.id ? 50 : 0) +
        sizeRank[b.size];
      return bScore - aScore;
    });

    for (let i = sortedSettlements.length - 1; i >= 0; i--) {
      const s = sortedSettlements[i];
      const sx = toScreenX(s.wx);
      const sy = toScreenY(s.wz);
      const isSelected = selectedSettlement.id === s.id;
      const hasTurnIn = hud.activeQuests.some(
        (q) => q.giverSettlementId === s.id && q.status === 'readyToTurnIn',
      );
      const hasCourierDest = hud.activeQuests.some(
        (q) => q.isNonCombat && q.status === 'active' && q.targetSettlementId === s.id,
      );
      drawMedievalCastleIcon(ctx, sx, sy, s.size, isSelected, hasTurnIn, hasCourierDest);
    }

    const placedLabelBoxes: [number, number, number, number][] = [
      [0, 0, 260, 36],
      [0, h - 48, 220, h],
      [w - 82, h - 82, w, h],
    ];
    for (const s of sortedSettlements) {
      const sx = toScreenX(s.wx);
      const sy = toScreenY(s.wz);
      if (sx < 36 || sx > w - 36 || sy < 24 || sy > h - 30) continue;
      const isSelected = selectedSettlement.id === s.id;
      const isCurrent = hud.currentSettlement.id === s.id && hud.locationMode !== 'dungeon';
      const hasCourierDest = hud.activeQuests.some(
        (q) => q.isNonCombat && q.status === 'active' && q.targetSettlementId === s.id,
      );
      if (s.size === 'hamlet' && zoom < 1.25 && !isSelected && !isCurrent && !hasCourierDest) {
        continue;
      }

      const displayName = (hasCourierDest ? `${s.name} ✉` : s.name).toUpperCase();
      ctx.font =
        s.size === 'capital' || isSelected || isCurrent || hasCourierDest
          ? '700 26px "VT323", monospace'
          : '700 23px "VT323", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const labelY = sy + (s.size === 'capital' ? 12 : 10);
      const tw = ctx.measureText(displayName).width;
      const bx0 = sx - tw * 0.5 - 6;
      const by0 = labelY - 2;
      const bx1 = sx + tw * 0.5 + 6;
      const by1 = labelY + 23;

      const overlaps = placedLabelBoxes.some(
        ([ax0, ay0, ax1, ay1]) => bx0 < ax1 && bx1 > ax0 && by0 < ay1 && by1 > ay0,
      );
      if (overlaps && !isSelected && !isCurrent && !hasCourierDest) continue;
      placedLabelBoxes.push([bx0, by0, bx1, by1]);

      if (isSelected || isCurrent || hasCourierDest) {
        ctx.fillStyle = 'rgba(12, 16, 22, 0.92)';
        ctx.fillRect(bx0 + 1, by0, tw + 10, 24);
        ctx.strokeStyle = isSelected ? '#e2e8f0' : hasCourierDest ? '#7dd3fc' : '#64748b';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(bx0 + 1, by0, tw + 10, 24);
      }

      ctx.fillStyle = '#080b0f';
      ctx.fillText(displayName, sx + 1, labelY + 1);
      ctx.fillStyle = isSelected
        ? '#ffffff'
        : hasCourierDest
          ? '#93c5fd'
          : isCurrent
            ? '#86efac'
            : SETTLEMENT_KIND_COLORS[s.size].text;
      ctx.fillText(displayName, sx, labelY);
    }

    // Quest Dungeon & Courier Routes
    for (const q of hud.activeQuests) {
      const qx = toScreenX(q.wx);
      const qy = toScreenY(q.wz);
      const gx = toScreenX(q.giverWx);
      const gy = toScreenY(q.giverWz);

      ctx.strokeStyle = q.isNonCombat
        ? 'rgba(125, 211, 252, 0.72)'
        : q.status === 'readyToTurnIn'
          ? 'rgba(134, 239, 172, 0.72)'
          : 'rgba(205, 84, 88, 0.78)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(qx, qy);
      ctx.stroke();
      ctx.setLineDash([]);

      if (q.isNonCombat) continue;

      ctx.fillStyle = '#090c10';
      ctx.fillRect(qx - 1.5, qy - 16, 3, 20);
      ctx.fillStyle = q.status === 'readyToTurnIn' ? '#4f9c64' : '#a8343a';
      ctx.strokeStyle = '#dce4ee';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(qx, qy - 16);
      ctx.lineTo(qx + 14, qy - 10);
      ctx.lineTo(qx, qy - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 24px "VT323", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#080b0f';
      ctx.fillText(q.targetDungeonName.toUpperCase(), qx + 1, qy - 18);
      ctx.fillStyle = q.status === 'readyToTurnIn' ? '#86efac' : '#fca5a5';
      ctx.fillText(q.targetDungeonName.toUpperCase(), qx, qy - 19);
    }

    // Sovereign Capital Marker
    if (hud.hasAbyssalHeart && hud.sovereignRulerSettlementId) {
      const rx = toScreenX(hud.sovereignRulerWx);
      const ry = toScreenY(hud.sovereignRulerWz);
      ctx.save();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(rx, ry, 22, 0, Math.PI * 2);
      ctx.stroke();
      const crownLabel = `★ ${(hud.sovereignRulerSettlementName ?? 'CAPITAL').toUpperCase()}`;
      ctx.font = '700 25px "VT323", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const cw = ctx.measureText(crownLabel).width;
      ctx.fillStyle = 'rgba(14, 18, 24, 0.92)';
      ctx.fillRect(rx - cw * 0.5 - 7, ry - 48, cw + 14, 24);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rx - cw * 0.5 - 7, ry - 48, cw + 14, 24);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(crownLabel, rx, ry - 26);
      ctx.restore();
    }

    // Player Marker
    const plX = toScreenX(playerWx);
    const plY = toScreenY(playerWz);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(plX, plY, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(plX, plY, 3.5, 0, Math.PI * 2);
    ctx.fill();

    drawCompassRose(ctx, w - 48, h - 48);

    // Subtle slate border
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
  }, [
    hud.worldSeed,
    hud.activeQuests,
    hud.currentSettlement,
    hud.locationMode,
    hud.hasAbyssalHeart,
    hud.sovereignRulerSettlementId,
    hud.sovereignRulerSettlementName,
    hud.sovereignRulerWx,
    hud.sovereignRulerWz,
    centerWx,
    centerWz,
    viewSpan,
    zoom,
    visibleSettlements,
    selectedSettlement,
    playerWx,
    playerWz,
  ]);

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY, moved: false };
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragRef.current.moved = true;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scale = Math.min(canvas.width / (viewSpan * 2), canvas.height / (viewSpan * 1.44));
    const rect = canvas.getBoundingClientRect();
    const cssToCanvas = canvas.width / Math.max(1, rect.width);
    setCenterWx((v) => v - (dx * cssToCanvas) / scale);
    setCenterWz((v) => v - (dy * cssToCanvas) / scale);
  };

  const handleCanvasMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    const scale = Math.min(canvas.width / (viewSpan * 2), canvas.height / (viewSpan * 1.44));
    const clickWx = centerWx + (cx - canvas.width * 0.5) / scale;
    const clickWz = centerWz + (cy - canvas.height * 0.5) / scale;

    let best: WorldSettlement | null = null;
    let bestDist = 28 / zoom;
    for (const s of visibleSettlements) {
      const d = Math.hypot(s.wx - clickWx, s.wz - clickWz);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    if (best) {
      setSelectedSettlement(best);
    }
  };

  const isAtSelectedTown =
    hud.locationMode !== 'dungeon' && hud.currentSettlement.id === selectedSettlement.id;

  return (
    <div
      data-testid="world-map-panel"
      className="flex h-full flex-col overflow-hidden text-[#e6edf5]"
    >
      {/* Minimal Status Line + Color Legend */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <span data-testid="continent-map-title" className="kf-tall text-[32px] leading-none uppercase text-[#f1f5f9]">
            {CONTINENT_NAME}
          </span>
          <span className="kf-tall text-[25px] leading-none uppercase text-[#94a3b8]">
            {centerProvince} · DAY {hud.worldDay} · {hud.gold}G
          </span>
        </div>
        {hud.locationMode === 'dungeon' && !hud.isAmbush && !hud.ascentActive && !hud.inAbyss && (
          <div className="flex flex-wrap items-center gap-3 kf-tall text-[22px] leading-none uppercase">
            <button
              type="button"
              onClick={onReturnToCurrentTown}
              className="kf-btn kf-tall px-4 py-1 text-[23px] leading-none uppercase cursor-pointer"
            >
              RETURN TO {hud.currentSettlement.name.toUpperCase()}
            </button>
          </div>
        )}
      </div>

      {/* Main Split: Continent Canvas + Compact Travel & Contracts */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_360px] gap-3 overflow-hidden">
        <div className="relative flex min-h-0 flex-col border border-white/25 bg-[#10141a] overflow-hidden">
          <canvas
            ref={canvasRef}
            width={780}
            height={540}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            onMouseLeave={() => {
              dragRef.current.active = false;
            }}
            className="h-full w-full cursor-grab active:cursor-grabbing pixel-canvas"
          />

          {/* Compact Zoom & Recenter Controls */}
          <div className="pointer-events-auto absolute bottom-2.5 left-2.5 flex items-center gap-1 border border-white/25 bg-[#12161e]/92 p-1 kf-tall text-[23px]">
            <button
              type="button"
              onClick={() => {
                setCenterWx(playerWx);
                setCenterWz(playerWz);
              }}
              className="kf-btn kf-btn-active px-2.5 py-0.5 leading-none cursor-pointer"
            >
              YOU
            </button>
            <button type="button" onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.25).toFixed(2)))} className="kf-btn px-2.5 py-0.5 leading-none cursor-pointer">+</button>
            <button type="button" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))} className="kf-btn px-2.5 py-0.5 leading-none cursor-pointer">−</button>
          </div>
        </div>

        {/* Right Sidebar: Selected Settlement & Contracts */}
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-0.5">
          {hud.hasAbyssalHeart && hud.sovereignRulerSettlementId && (
            <div
              data-testid="sovereign-capital-banner"
              className="border border-white/40 bg-[#1e2430] p-3 flex flex-col gap-2"
            >
              <div className="kf-tall text-[26px] leading-none uppercase text-[#f8fafc]">
                ★ {(hud.sovereignRulerSettlementName ?? 'CAPITAL').toUpperCase()}
              </div>
              <button
                type="button"
                onClick={() => {
                  setCenterWx(hud.sovereignRulerWx);
                  setCenterWz(hud.sovereignRulerWz);
                  const nearby = getSettlementsInBounds(
                    hud.worldSeed,
                    hud.sovereignRulerWx - 90,
                    hud.sovereignRulerWx + 90,
                    hud.sovereignRulerWz - 90,
                    hud.sovereignRulerWz + 90,
                  );
                  const match = nearby.find((s) => s.id === hud.sovereignRulerSettlementId);
                  if (match) setSelectedSettlement(match);
                }}
                className="kf-btn kf-btn-active kf-tall w-full py-1.5 text-[24px] leading-none uppercase cursor-pointer"
              >
                LOCATE CAPITAL
              </button>
            </div>
          )}

          {/* Selected Settlement Card */}
          <div className="border border-white/25 bg-black/35 p-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-block h-3.5 w-3.5 shrink-0 border border-black/80"
                style={{ backgroundColor: SETTLEMENT_KIND_COLORS[selectedSettlement.size].fill }}
              />
              <div
                className="kf-tall text-[32px] leading-none uppercase"
                style={{ color: SETTLEMENT_KIND_COLORS[selectedSettlement.size].text }}
              >
                {selectedSettlement.name}
              </div>
            </div>

            {isAtSelectedTown ? (
              <div className="mt-2.5 py-2 text-center kf-tall text-[25px] leading-none uppercase border border-white/20 bg-black/35 text-[#86efac]">
                HERE
              </div>
            ) : (
              <div className="mt-2.5 space-y-2" data-testid="paid-travel-options">
                {travelOptions.map((opt) => {
                  const cantAfford = hud.gold < opt.cost;
                  return (
                    <button
                      key={opt.mode}
                      type="button"
                      disabled={cantAfford}
                      onClick={() => onTravelToSettlement(selectedSettlement, opt.mode)}
                      className={`w-full px-3 py-2 text-left border transition-colors ${
                        cantAfford
                          ? 'bg-black/25 border-white/10 text-[#64748b] cursor-not-allowed'
                          : 'bg-[#1a202a] hover:bg-[#27303e] border-white/25 hover:border-white/60 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="kf-tall text-[26px] leading-none uppercase text-[#f1f5f9]">
                          {opt.label}
                        </span>
                        <span className={`px-2 py-0.5 kf-tall text-[20px] leading-none uppercase border ${RISK_STYLE[opt.riskLabel]}`}>
                          {Math.round(opt.ambushChance * 100)}% AMBUSH
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 kf-tall text-[23px] leading-none mt-1.5">
                        <span className={opt.cost === 0 ? 'text-[#86efac]' : 'text-[#dce4ee]'}>
                          {opt.cost === 0 ? 'FREE' : `${opt.cost}G`} · {opt.days}D
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Contracts */}
          <div className="flex flex-1 flex-col gap-2">
            <div className="kf-tall text-[27px] leading-none uppercase text-[#cbd5e1] border-b border-white/15 pb-1">
              CONTRACTS ({hud.activeQuests.length})
            </div>

            {hud.activeQuests.length === 0 ? (
              <div className="border border-white/15 bg-black/25 p-3 text-center kf-tall text-[25px] text-[#94a3b8]">
                NONE
              </div>
            ) : (
              hud.activeQuests.map((q) => {
                const ready = q.status === 'readyToTurnIn';
                const isCourier = Boolean(q.isNonCombat);
                const travelDays = computeTravelDays(playerWx, playerWz, q.wx, q.wz);
                return (
                  <div
                    key={q.id}
                    className={`border p-3 ${
                      isCourier
                        ? 'border-[#5a7fa6] bg-[#161f2b]'
                        : ready
                          ? 'border-[#4d855c] bg-[#16231a]'
                          : 'border-[#7c353a] bg-[#241618]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="kf-tall text-[26px] leading-none uppercase text-[#f1f5f9]">
                        {q.title}
                      </div>
                      <span className="kf-tall text-[22px] leading-none text-[#cbd5e1] shrink-0">
                        {isCourier ? 'COURIER' : ready ? 'DONE' : `D:${q.targetDepth}`}
                      </span>
                    </div>
                    <div className="kf-pixel text-[16px] text-[#94a3b8] mt-1">
                      {isCourier
                        ? `${q.targetSettlementName ?? q.targetDungeonName} · +${q.rewardGold}G`
                        : `${q.targetDungeonName} · +${q.rewardGold}G`}
                    </div>

                    <div className="mt-2.5 flex gap-2">
                      {isCourier ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCenterWx(q.wx);
                            setCenterWz(q.wz);
                            const target = visibleSettlements.find(
                              (s) => s.id === q.targetSettlementId,
                            );
                            if (target) setSelectedSettlement(target);
                          }}
                          className="kf-btn kf-tall flex-1 py-1.5 text-[24px] leading-none uppercase cursor-pointer"
                        >
                          SELECT ({travelDays}D)
                        </button>
                      ) : ready ? (
                        <button
                          type="button"
                          onClick={() => onTravelToQuestGiver(q)}
                          className="kf-btn kf-btn-active kf-tall flex-1 py-1.5 text-[24px] leading-none uppercase cursor-pointer"
                        >
                          TURN IN
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onEnterQuestDungeon(q.id)}
                          className="kf-btn kf-btn-active kf-tall flex-1 py-1.5 text-[24px] leading-none uppercase cursor-pointer"
                        >
                          ENTER ({travelDays}D)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setCenterWx(q.wx);
                          setCenterWz(q.wz);
                        }}
                        className="kf-btn kf-tall px-3.5 py-1.5 text-[24px] leading-none uppercase cursor-pointer"
                      >
                        FIND
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  hud,
  onSwitchToLocalMap,
  onClose,
  onTravelToSettlement,
  onEnterQuestDungeon,
  onTravelToQuestGiver,
  onReturnToCurrentTown,
}) => {
  return (
    <div
      data-testid="world-map-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 select-none"
      style={{ background: 'rgba(8, 10, 14, 0.84)' }}
      onClick={onClose}
    >
      <div
        className="kf-window-solid relative flex h-[min(88vh,760px)] w-[min(95vw,1180px)] flex-col overflow-hidden p-4"
        style={{ backgroundColor: 'rgba(42, 46, 54, 0.94)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/20">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onSwitchToLocalMap}
              className="kf-btn kf-tall px-4 py-1 text-[22px] leading-none cursor-pointer"
            >
              LOCAL
            </button>
            <span className="kf-btn kf-btn-active kf-tall px-4 py-1 text-[22px] leading-none">
              {CONTINENT_NAME}
            </span>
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
          <WorldMapPanel
            hud={hud}
            onTravelToSettlement={onTravelToSettlement}
            onEnterQuestDungeon={onEnterQuestDungeon}
            onTravelToQuestGiver={onTravelToQuestGiver}
            onReturnToCurrentTown={onReturnToCurrentTown}
          />
        </div>
      </div>
    </div>
  );
};
