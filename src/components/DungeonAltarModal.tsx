import React from 'react';
import { GODS } from '../game/content';
import { getGodIconUrl } from '../game/icons';
import type { GodId, HudSnapshot } from '../game/types';

interface DungeonAltarModalProps {
  hud: HudSnapshot;
  godId: Exclude<GodId, 'none'>;
  onJoinGod: (godId: Exclude<GodId, 'none'>) => void;
  onClose: () => void;
}

export const DungeonAltarModal: React.FC<DungeonAltarModalProps> = ({
  hud,
  godId,
  onJoinGod,
  onClose,
}) => {
  const god = GODS[godId];
  if (!god) return null;
  const devoted = hud.godId === god.id;
  const abandoningOther = !devoted && hud.godId !== 'none';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={god.name}
      data-testid="dungeon-altar-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 select-none"
      style={{ background: 'rgba(6, 8, 12, 0.86)' }}
      onClick={onClose}
    >
      <div
        className="kf-window-solid w-full max-w-[680px] flex flex-col gap-3.5 px-6 py-5 text-[#dce4ee]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/25">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={getGodIconUrl(god.id)}
              alt={god.name}
              className="w-14 h-14 shrink-0 object-contain pixel-canvas"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2
                  className="kf-tall text-4xl leading-none uppercase kf-text-shadow"
                  style={{ color: god.color }}
                >
                  {god.name}
                </h2>
                <span className="kf-pixel text-base uppercase text-[#b8c4d4]">
                  {god.title}
                </span>
                {god.forbidsSpells && (
                  <span className="kf-pixel px-2 py-0.5 text-sm uppercase bg-[#2a1519] border border-[#ef4444]/60 text-[#fca5a5]">
                    NO SPELLS
                  </span>
                )}
              </div>
              <div className="kf-pixel text-sm text-[#9fb0c4] mt-1">
                PIETY: {god.pietySourceText}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="kf-btn kf-tall px-5 py-1.5 text-2xl uppercase cursor-pointer shrink-0"
          >
            LEAVE
          </button>
        </div>

        <p className="p-3.5 bg-[#161b23] border border-white/20 kf-pixel text-xl text-[#e2e8f0] leading-snug">
          <span className="text-[#facc15] uppercase mr-2">BLESSING:</span>
          {god.passiveText}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {god.abilities.map((ab) => (
            <div key={ab.id} className="p-3 bg-[#151a22] border border-white/15">
              <div className="flex items-center justify-between kf-tall text-2xl leading-none text-[#f1f5f9]">
                <span>{ab.name}</span>
                <span className="kf-pixel text-base text-[#86efac]">{ab.minStars}★</span>
              </div>
              <p className="kf-pixel text-base text-[#b0bccb] mt-1.5 leading-snug">
                {ab.description}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-white/20">
          <div className="kf-pixel text-base uppercase text-[#fca5a5]">
            {abandoningOther && hud.godId !== 'none' ? `Abandoning ${GODS[hud.godId].name} incurs wrath` : ''}
          </div>
          <button
            type="button"
            disabled={devoted}
            onClick={() => {
              onJoinGod(god.id);
              onClose();
            }}
            className={`px-6 py-2 text-2xl leading-none uppercase kf-tall ${
              devoted
                ? 'bg-[#1b2e21] text-[#86efac] border border-[#4ade80]/50 cursor-default'
                : 'kf-btn cursor-pointer'
            }`}
          >
            {devoted ? 'SWORN' : `SWEAR TO ${god.name.toUpperCase()}`}
          </button>
        </div>
      </div>
    </div>
  );
};
