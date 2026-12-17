import React, { useState } from 'react';
import type { HudSnapshot, RpActionKind } from '../game/types';

interface TownNoticeModalProps {
  hud: HudSnapshot;
  onRpAction: (action: RpActionKind, targetName: string) => string;
  onClose: () => void;
}

const CENTERPIECE_TITLES: Record<string, string> = {
  fountain: 'PLAZA FOUNTAIN',
  well: 'TOWN WELL',
  monument: 'MONUMENT',
  gallows: 'CROSSROADS',
  obelisk: 'RUNED OBELISK',
  weepingStatue: 'WEEPING STATUE',
  statue: 'STONE STATUE',
  shrine: 'PLAZA SHRINE',
  bonfire: 'SQUARE BONFIRE',
};

export const TownNoticeModal: React.FC<TownNoticeModalProps> = ({
  hud,
  onRpAction,
  onClose,
}) => {
  const [reply, setReply] = useState<string | null>(null);

  if (!hud.townNoticeOpen) return null;

  const lore = hud.townLore;
  const headerTitle = CENTERPIECE_TITLES[hud.townCenterpiece] ?? 'TOWN SQUARE';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 select-none"
      style={{ background: 'rgba(6, 8, 12, 0.84)' }}
      onClick={onClose}
    >
      <div
        className="kf-window-solid w-[min(94vw,680px)] overflow-hidden text-[#dce4ee]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/25 bg-[#141921] px-6 py-3.5">
          <div>
            <div className="flex items-center gap-2 kf-pixel text-sm uppercase text-[#94a3b8]">
              <span>{headerTitle}</span>
              <span>·</span>
              <span>{hud.currentSettlement.province}</span>
            </div>
            <div className="kf-tall mt-0.5 text-3xl text-[#f3f6fa] uppercase">
              {hud.currentSettlement.name}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="kf-btn px-5 py-2 text-lg uppercase cursor-pointer"
          >
            LEAVE
          </button>
        </div>

        <div className="space-y-3.5 p-5 bg-[#171d26]">
          <div className="border border-white/20 bg-[#141921] p-3.5">
            <p className="kf-pixel text-lg leading-snug text-[#dce4ee]">{lore.history}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2.5 mt-2.5 border-t border-white/15 kf-pixel text-base">
              <div>
                <div className="text-xs uppercase text-[#8d99a8]">FARE</div>
                <div className="text-[#e5be5c]">{lore.signatureDish}</div>
              </div>
              <div>
                <div className="text-xs uppercase text-[#8d99a8]">OMEN</div>
                <div className="text-[#b8d4e8]">{lore.omen}</div>
              </div>
            </div>
          </div>

          <div className="border border-white/20 bg-[#141921] p-3.5">
            <div className="kf-tall text-base uppercase text-[#94a3b8] mb-2">
              NOTICES
            </div>
            <ul className="space-y-1.5 kf-pixel text-lg text-[#dce4ee]">
              {lore.notices.map((notice, i) => (
                <li key={i} className="border-l-2 border-white/40 pl-3 leading-snug">
                  {notice}
                </li>
              ))}
            </ul>
          </div>

          {reply && (
            <div className="border border-[#4ade80]/50 bg-[#15241a] px-4 py-2.5 kf-pixel text-lg text-[#bbf7d0]">
              {reply}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="kf-pixel text-base font-tabular text-[#e5be5c]">
              {hud.gold}G · RENOWN {hud.rp.renown}
            </div>
            <button
              type="button"
              onClick={() => setReply(onRpAction('wellWish', hud.currentSettlement.name))}
              className="kf-btn px-5 py-2 text-lg uppercase cursor-pointer"
            >
              TOSS COIN (5G)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
