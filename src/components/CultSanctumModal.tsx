import React from 'react';
import type { DungeonCultSanctum, HudSnapshot } from '../game/types';

interface CultSanctumModalProps {
  hud: HudSnapshot;
  sanctum: DungeonCultSanctum;
  onAction: (action: 'read' | 'offering' | 'desecrate') => void;
  onClose: () => void;
}

export const CultSanctumModal: React.FC<CultSanctumModalProps> = ({
  hud,
  sanctum,
  onAction,
  onClose,
}) => {
  const canRead = !sanctum.inspected;
  const canOffer = !sanctum.offeringMade && !sanctum.desecrated && hud.gold >= 45;
  const canPlunder = !sanctum.desecrated;
  const bloodCost = Math.max(5, Math.round(hud.playerMaxHp * 0.2));
  const goldGain = 120 + hud.depth * 45;

  return (
    <div
      data-testid="cult-sanctum-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 select-none"
      style={{ background: 'rgba(6, 8, 12, 0.78)' }}
      onClick={onClose}
    >
      <div
        className="kf-window-solid w-full max-w-[680px] flex flex-col px-5 py-4 overflow-hidden text-[#dce4ee]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/25">
          <div className="min-w-0">
            <h2 className="kf-tall text-[34px] leading-none text-[#f3f6fa] uppercase truncate kf-text-shadow">
              {sanctum.cultName}
            </h2>
            <div className="kf-pixel text-sm text-[#cbd5e1] mt-1 font-tabular">
              {hud.gold}G · HP {Math.round(hud.playerHp)}/{Math.round(hud.playerMaxHp)}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="kf-btn kf-tall px-5 py-1.5 text-[24px] leading-none uppercase cursor-pointer shrink-0"
          >
            EXIT [G]
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-2.5">
          {/* Option 1: Free Skill XP */}
          <div className="p-3 bg-[#171d26] border border-white/20 flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="kf-tall text-[26px] leading-none uppercase text-[#b8d4e8]">
                STUDY LEDGER
              </div>
              <div className="kf-pixel text-base text-[#cbd5e1] mt-1">
                Free · +140 Skill XP
              </div>
            </div>
            <button
              type="button"
              disabled={!canRead}
              onClick={() => onAction('read')}
              className={`px-5 py-1.5 text-[24px] leading-none uppercase shrink-0 ${
                canRead
                  ? 'kf-btn kf-tall cursor-pointer'
                  : 'bg-[#12161d] text-[#596475] border border-white/10 cursor-not-allowed kf-tall'
              }`}
            >
              {sanctum.inspected ? 'DONE' : 'STUDY'}
            </button>
          </div>

          {/* Option 2: Blood & Gold Offering -> Full Spell Refill + Spell/Scroll */}
          <div className="p-3 bg-[#171d26] border border-[#a855f7]/45 flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="kf-tall text-[26px] leading-none uppercase text-[#d8b4fe]">
                BLOOD OFFERING
              </div>
              <div className="kf-pixel text-base text-[#cbd5e1] mt-1">
                Pay 45G &amp; {bloodCost} HP · Refill all spell charges + gain a spell or scroll
              </div>
            </div>
            <button
              type="button"
              disabled={!canOffer}
              onClick={() => onAction('offering')}
              className={`px-5 py-1.5 text-[24px] leading-none uppercase shrink-0 ${
                canOffer
                  ? 'kf-btn kf-tall cursor-pointer border-[#c084fc]/60'
                  : 'bg-[#12161d] text-[#596475] border border-white/10 cursor-not-allowed kf-tall'
              }`}
            >
              {sanctum.offeringMade
                ? 'DONE'
                : sanctum.desecrated
                  ? 'LOCKED'
                  : hud.gold < 45
                    ? 'NEED 45G'
                    : 'OFFER'}
            </button>
          </div>

          {/* Option 3: Plunder Shrine -> Gold + Rare Item, Alerts Guards */}
          <div className="p-3 bg-[#1b161b] border border-[#ef4444]/45 flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="kf-tall text-[26px] leading-none uppercase text-[#fca5a5]">
                PLUNDER SHRINE
              </div>
              <div className="kf-pixel text-base text-[#cbd5e1] mt-1">
                +{goldGain}G + rare item{hud.godId !== 'none' ? ' +22 piety' : ''} · Alerts nearby guards (locks Offering)
              </div>
            </div>
            <button
              type="button"
              disabled={!canPlunder}
              onClick={() => onAction('desecrate')}
              className={`px-5 py-1.5 text-[24px] leading-none uppercase shrink-0 ${
                canPlunder
                  ? 'kf-btn kf-tall cursor-pointer border-[#ef4444]/60 text-[#fca5a5]'
                  : 'bg-[#12161d] text-[#596475] border border-white/10 cursor-not-allowed kf-tall'
              }`}
            >
              {sanctum.desecrated ? 'PLUNDERED' : 'PLUNDER'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
