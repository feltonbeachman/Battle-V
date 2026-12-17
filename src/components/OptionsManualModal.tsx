import React, { useState } from 'react';
import type { HudSnapshot } from '../game/types';

export interface SystemPanelProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onSetMasterVolume: (value: number) => void;
  onSetMusicVolume: (value: number) => void;
  onSetSfxVolume: (value: number) => void;
  onSaveAndQuit?: () => void;
}

interface OptionsManualModalProps extends SystemPanelProps {
  onClose: () => void;
}

const CONTROLS: { key: string; action: string }[] = [
  { key: 'WASD', action: 'Move' },
  { key: 'SPACE', action: 'Jump' },
  { key: 'LEFT CLICK', action: 'Attack / Shoot' },
  { key: 'E', action: 'Bound Spell / Item' },
  { key: 'F', action: 'Interact / Confirm' },
  { key: 'C', action: 'Menu' },
  { key: 'V', action: 'Map' },
  { key: 'G', action: 'Cancel / Pause' },
];

export const SystemPanel: React.FC<SystemPanelProps> = ({
  hud,
  onToggleMute,
  onSetMasterVolume,
  onSetMusicVolume,
  onSetSfxVolume,
  onSaveAndQuit,
}) => {
  const [subTab, setSubTab] = useState<'audio' | 'guide'>('audio');

  const masterPct = Math.round(hud.masterVolume * 100);
  const musicPct = Math.round(hud.musicVolume * 100);
  const sfxPct = Math.round(hud.sfxVolume * 100);

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="system-panel">
      {/* Compact Sub-Toggle */}
      <div className="mb-3 flex items-center gap-2 border-b border-white/20 pb-2">
        <button
          type="button"
          onClick={() => setSubTab('audio')}
          className={`kf-btn kf-tall px-5 py-1.5 text-[27px] leading-none uppercase cursor-pointer ${
            subTab === 'audio' ? 'kf-btn-active' : ''
          }`}
        >
          AUDIO &amp; KEYS
        </button>
        <button
          type="button"
          onClick={() => setSubTab('guide')}
          className={`kf-btn kf-tall px-5 py-1.5 text-[27px] leading-none uppercase cursor-pointer ${
            subTab === 'guide' ? 'kf-btn-active' : ''
          }`}
        >
          MANUAL
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pr-1">
        {subTab === 'audio' ? (
          <div className="flex flex-col gap-4">
            {/* Audio Box */}
            <div className="p-4 bg-black/35 border border-white/25 flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="kf-tall text-[30px] leading-none text-[#f1f5f9] uppercase">
                  AUDIO
                </div>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`kf-btn kf-tall px-5 py-1.5 text-[26px] leading-none uppercase cursor-pointer ${
                    !hud.muted ? 'kf-btn-active' : ''
                  }`}
                >
                  {hud.muted ? 'SOUND: OFF' : 'SOUND: ON'}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 pt-3 border-t border-white/15">
                <div className="flex items-center gap-4">
                  <label htmlFor="vol-master" className="w-32 kf-tall text-[26px] text-[#e2e8f0] shrink-0">
                    MASTER
                  </label>
                  <input
                    id="vol-master"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={masterPct}
                    onChange={(e) => onSetMasterVolume(Number(e.target.value) / 100)}
                    className="flex-1 accent-[#94a3b8] h-3 bg-[#1a1f28] cursor-pointer"
                  />
                  <span className="w-16 text-right kf-tall text-[26px] text-[#f1f5f9]">
                    {masterPct}%
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <label htmlFor="vol-music" className="w-32 kf-tall text-[26px] text-[#cbd5e1] shrink-0">
                    MUSIC
                  </label>
                  <input
                    id="vol-music"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={musicPct}
                    onChange={(e) => onSetMusicVolume(Number(e.target.value) / 100)}
                    className="flex-1 accent-[#94a3b8] h-3 bg-[#1a1f28] cursor-pointer"
                  />
                  <span className="w-16 text-right kf-tall text-[26px] text-[#f1f5f9]">
                    {musicPct}%
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <label htmlFor="vol-sfx" className="w-32 kf-tall text-[26px] text-[#93c5fd] shrink-0">
                    SFX
                  </label>
                  <input
                    id="vol-sfx"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={sfxPct}
                    onChange={(e) => onSetSfxVolume(Number(e.target.value) / 100)}
                    className="flex-1 accent-[#7dd3fc] h-3 bg-[#1a1f28] cursor-pointer"
                  />
                  <span className="w-16 text-right kf-tall text-[26px] text-[#93c5fd]">
                    {sfxPct}%
                  </span>
                </div>
              </div>
            </div>

            {/* Controls Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CONTROLS.map((c) => (
                <div
                  key={c.key}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 bg-black/30 border border-white/20"
                >
                  <span className="px-3 py-0.5 bg-[#242c38] border border-white/30 kf-tall text-[25px] leading-none text-[#f1f5f9]">
                    {c.key}
                  </span>
                  <span className="kf-tall text-[26px] leading-none text-[#dce4ee] text-right uppercase">
                    {c.action}
                  </span>
                </div>
              ))}
            </div>

            {onSaveAndQuit && (
              <div className="pt-2 border-t border-white/20 flex items-center justify-between gap-3">
                <span className="kf-pixel text-[17px] text-[#cbd5e1]">
                  Saves current progress and returns to the title screen.
                </span>
                <button
                  type="button"
                  data-testid="save-and-quit-btn"
                  onClick={onSaveAndQuit}
                  className="kf-btn kf-tall px-6 py-2 text-[28px] leading-none uppercase cursor-pointer border-[#fca5a5]/50 text-[#fee2e2]"
                >
                  SAVE &amp; QUIT
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <section className="p-4 bg-black/30 border border-white/20" data-testid="manual-stats-section">
              <div className="kf-tall text-[28px] leading-none text-[#f1f5f9] border-b border-white/15 pb-1.5 mb-2.5">
                STATS
              </div>
              <div className="space-y-2 kf-pixel text-[17px] text-[#cbd5e1]">
                <div><strong className="text-[#f1f5f9]">STR</strong> — Heavy melee dmg · Offsets ER</div>
                <div><strong className="text-[#86efac]">DEX</strong> — EV · Accuracy · Bows · Stabs</div>
                <div><strong className="text-[#7dd3fc]">INT</strong> — Spell power · Lower fail %</div>
                <div><strong className="text-[#e2e8f0]">AC</strong> — Damage reduction on hit</div>
                <div><strong className="text-[#60a5fa]">EV</strong> — Dodge chance</div>
                <div><strong className="text-[#cbd5e1]">SH</strong> — Shield block chance</div>
                <div><strong className="text-[#d8b4fe]">MR</strong> — Resist hexes &amp; curses</div>
              </div>
            </section>

            <section className="p-4 bg-black/30 border border-white/20" data-testid="manual-resists-section">
              <div className="kf-tall text-[28px] leading-none text-[#f1f5f9] border-b border-white/15 pb-1.5 mb-2.5">
                RESISTANCES
              </div>
              <div className="space-y-2 kf-pixel text-[17px] text-[#cbd5e1]">
                <div><strong className="text-[#fb923c]">rF</strong> — Fire (up to +++)</div>
                <div><strong className="text-[#60a5fa]">rC</strong> — Cold (up to +++)</div>
                <div><strong className="text-[#c084fc]">rN</strong> — Negative energy (up to +++)</div>
                <div><strong className="text-[#fde047]">rE</strong> — Electricity (+)</div>
                <div><strong className="text-[#4ade80]">rP</strong> — Poison (+)</div>
                <div><strong className="text-[#a3e635]">rCorr</strong> — Corrosion (+)</div>
              </div>
            </section>

            <section className="p-4 bg-black/30 border border-white/20" data-testid="manual-skills-section">
              <div className="kf-tall text-[28px] leading-none text-[#f1f5f9] border-b border-white/15 pb-1.5 mb-2.5">
                SKILLS &amp; SPELLS
              </div>
              <div className="space-y-2 kf-pixel text-[17px] text-[#cbd5e1]">
                <div><strong className="text-[#94a3b8]">- OFF</strong> · 0% XP &nbsp; <strong className="text-[#86efac]">+ TRAIN</strong> · 1× &nbsp; <strong className="text-[#f1f5f9]">* FOCUS</strong> · 2×</div>
                <div>Spell Circles I–VII use per-circle charges.</div>
                <div>Train weapon skills to reach minimum swing delay.</div>
              </div>
            </section>

            <section className="p-4 bg-black/30 border border-white/20">
              <div className="kf-tall text-[28px] leading-none text-[#f1f5f9] border-b border-white/15 pb-1.5 mb-2.5">
                WEAPONS
              </div>
              <div className="space-y-2 kf-pixel text-[17px] text-[#cbd5e1]">
                <div><strong className="text-[#f1f5f9]">SHORT BLADES</strong> — Fastest · High backstab</div>
                <div><strong className="text-[#f1f5f9]">LONG BLADES</strong> — Riposte on dodge/block</div>
                <div><strong className="text-[#f1f5f9]">AXES</strong> — 360° cleave</div>
                <div><strong className="text-[#f1f5f9]">MACES</strong> — Armor pierce + stun</div>
                <div><strong className="text-[#f1f5f9]">POLEARMS</strong> — Extended reach</div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};

export const OptionsManualModal: React.FC<OptionsManualModalProps> = ({
  hud,
  onToggleMute,
  onSetMasterVolume,
  onSetMusicVolume,
  onSetSfxVolume,
  onSaveAndQuit,
  onClose,
}) => {
  if (!hud.optionsOpen) return null;

  return (
    <div
      data-testid="standalone-settings-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none"
      style={{ background: 'rgba(8, 10, 14, 0.84)' }}
      onClick={onClose}
    >
      <div
        className="kf-window-solid w-full max-w-[920px] h-[min(90vh,760px)] flex flex-col p-5 overflow-hidden"
        style={{ backgroundColor: 'rgba(42, 46, 54, 0.96)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-white/20">
          <h2 className="kf-tall text-[38px] leading-none text-[#f1f5f9] uppercase kf-text-shadow">
            SETTINGS &amp; MANUAL
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="kf-btn kf-tall px-5 py-1.5 text-[26px] leading-none uppercase cursor-pointer"
          >
            CLOSE [G]
          </button>
        </div>
        <div className="flex-1 min-h-0">
          <SystemPanel
            hud={hud}
            onToggleMute={onToggleMute}
            onSetMasterVolume={onSetMasterVolume}
            onSetMusicVolume={onSetMusicVolume}
            onSetSfxVolume={onSetSfxVolume}
            onSaveAndQuit={onSaveAndQuit}
          />
        </div>
      </div>
    </div>
  );
};
