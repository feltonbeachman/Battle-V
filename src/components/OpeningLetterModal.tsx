import React from 'react';
import type { OpeningLetter } from '../game/types';

interface OpeningLetterModalProps {
  open: boolean;
  letter: OpeningLetter;
  heroName: string;
  settlementName: string;
  onDismiss: () => void;
}

export const OpeningLetterModal: React.FC<OpeningLetterModalProps> = ({
  open,
  letter,
  heroName,
  settlementName,
  onDismiss,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Opening Letter"
      data-testid="opening-letter-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none"
      style={{ background: 'rgba(5, 6, 9, 0.78)' }}
    >
      <div className="kf-window-solid w-full max-w-[760px] max-h-[90vh] flex flex-col overflow-hidden text-[#dce4ee]">
        <div className="flex-1 overflow-y-auto px-7 py-6 bg-[#151a22] space-y-4">
          <div className="kf-tall text-[28px] uppercase text-[#f3f6fa] tracking-[0.08em] pb-2 border-b border-white/15">
            {letter.salutation || `TO ${heroName.toUpperCase()},`}
          </div>

          {letter.paragraphs.map((para, idx) => (
            <p
              key={idx}
              className="kf-pixel text-[21px] sm:text-[23px] leading-[1.58] text-[#e2e8f0]"
            >
              {para}
            </p>
          ))}

          <div className="pt-3 border-t border-white/15">
            <div className="kf-tall text-[24px] uppercase text-[#cbd5e1] tracking-[0.08em]">
              {letter.signoff}
            </div>
          </div>
        </div>

        <div className="px-7 py-3.5 bg-[#12161d] border-t border-white/25 flex items-center justify-end">
          <button
            type="button"
            data-testid="dismiss-opening-letter"
            onClick={onDismiss}
            className="kf-btn kf-btn-active kf-tall w-full sm:w-auto px-8 py-2 text-[26px] tracking-[0.12em] uppercase cursor-pointer"
          >
            ENTER {settlementName.toUpperCase()} [F]
          </button>
        </div>
      </div>
    </div>
  );
};
