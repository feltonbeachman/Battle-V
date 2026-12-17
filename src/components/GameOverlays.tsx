import React, { useState } from 'react';
import { CIRCLE_ROMAN, MAX_ENCHANT_LEVEL, SPELLS, getItemDef } from '../game/content';
import { getItemIconUrl, getSpellIconUrl } from '../game/icons';
import { getActiveRunSummary, loadGraveyard } from '../game/persistence';
import { ENCHANTABLE_ARMOUR_SLOTS, isSlotMelded } from '../game/simulation';
import type { EnchantableArmourSlot, HudSnapshot, SpellId } from '../game/types';

const ARMOUR_SLOT_LABELS: Record<EnchantableArmourSlot, string> = {
  headId: 'HEAD',
  bodyId: 'CHEST',
  legsId: 'LEGS',
  cloakId: 'CLOAK',
  glovesId: 'GLOVES',
  bootsId: 'BOOTS',
  shieldId: 'SHIELD',
};

interface GameOverlaysProps {
  hud: HudSnapshot;
  onStart: () => void;
  onContinueRun: () => void;
  onContinueEndless: () => void;
  onRetireVictory: () => void;
  onDismissSovereignUnlock: () => void;
  onOpenWorldMapFromUnlock: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onOpenOptions: () => void;
  onConfirmEnchantArmour?: (slot: EnchantableArmourSlot) => void;
  onCloseEnchantArmourPicker?: () => void;
  onConfirmAmnesiaSpell?: (spellId: SpellId) => void;
  onCloseAmnesiaPicker?: () => void;
}

export const GameOverlays: React.FC<GameOverlaysProps> = ({
  hud,
  onStart,
  onContinueRun,
  onContinueEndless,
  onRetireVictory,
  onDismissSovereignUnlock,
  onOpenWorldMapFromUnlock,
  onResume,
  onRestart,
  onReturnTitle,
  onOpenOptions,
  onConfirmEnchantArmour,
  onCloseEnchantArmourPicker,
  onConfirmAmnesiaSpell,
  onCloseAmnesiaPicker,
}) => {
  const [graveyardOpen, setGraveyardOpen] = useState(false);

  // Interactive Scroll of Enchant Armour Piece Picker
  if (hud.phase === 'playing' && hud.enchantArmourPickerOpen) {
    const pieces = ENCHANTABLE_ARMOUR_SLOTS.map((slot) => {
      const itemId = hud.equipment[slot];
      const def = itemId ? getItemDef(itemId) : null;
      const melded = isSlotMelded(hud, slot, getItemDef);
      const currentPlus = hud.armourSlotEnchants?.[slot] ?? 0;
      return { slot, def, melded, currentPlus };
    });
    const anyValid = pieces.some((p) => p.def && !p.melded && p.currentPlus < MAX_ENCHANT_LEVEL);
    return (
      <div
        role="dialog"
        aria-modal="true"
        data-testid="enchant-armour-picker-modal"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none"
        style={{ background: 'rgba(8, 10, 14, 0.84)' }}
        onClick={onCloseEnchantArmourPicker}
      >
        <div
          className="kf-window-solid w-full max-w-[660px] max-h-[88vh] flex flex-col px-6 py-5 overflow-hidden"
          style={{ backgroundColor: 'rgba(42, 46, 54, 0.95)' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/20">
            <div>
              <div className="kf-pixel text-sm uppercase tracking-widest text-[#94a3b8]">
                ENCHANT ARMOR
              </div>
              <h2 className="kf-tall text-3xl uppercase text-[#f1f5f9] kf-text-shadow">
                CHOOSE ARMOR PIECE
              </h2>
            </div>
            <button
              type="button"
              onClick={onCloseEnchantArmourPicker}
              className="kf-btn kf-tall px-4 py-1 text-xl uppercase cursor-pointer"
            >
              CANCEL [G]
            </button>
          </div>

          <div className="mt-3 flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 pr-1">
            {pieces.map(({ slot, def, melded, currentPlus }) => {
              const canEnchant = Boolean(def) && !melded && currentPlus < MAX_ENCHANT_LEVEL;
              return (
                <button
                  key={slot}
                  type="button"
                  data-testid={`enchant-slot-${slot}`}
                  disabled={!canEnchant}
                  onClick={() => canEnchant && onConfirmEnchantArmour?.(slot)}
                  className={`p-3 border flex items-center gap-3 text-left transition-colors ${
                    canEnchant
                      ? 'bg-[#1a2029] hover:bg-[#26303d] border-white/30 cursor-pointer'
                      : 'bg-black/30 border-white/10 opacity-55 cursor-not-allowed'
                  }`}
                >
                  {def ? (
                    <img
                      src={getItemIconUrl(def.id)}
                      alt={def.name}
                      className="w-11 h-11 shrink-0 object-contain pixel-canvas"
                    />
                  ) : (
                    <div className="w-11 h-11 shrink-0 bg-black/40 border border-white/15 flex items-center justify-center text-sm text-[#64748b]">
                      —
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="kf-pixel text-xs uppercase text-[#94a3b8]">
                      {ARMOUR_SLOT_LABELS[slot]}
                      {currentPlus > 0 ? ` · +${currentPlus}` : ''}
                    </div>
                    <div className="kf-tall text-2xl leading-none text-[#f1f5f9] truncate">
                      {def ? def.name : 'EMPTY'}
                    </div>
                    <div className="kf-pixel text-xs uppercase text-[#86efac] mt-0.5">
                      {!def
                        ? 'EMPTY'
                        : melded
                          ? 'MELDED'
                          : currentPlus >= MAX_ENCHANT_LEVEL
                            ? `MAX (+${MAX_ENCHANT_LEVEL})`
                            : `+${currentPlus + 1} (${slot === 'shieldId' ? '+1 SH' : '+1 AC'})`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {!anyValid && (
            <div className="mt-3 p-2.5 bg-[#2a1416] border border-[#ef4444] kf-tall text-xl text-[#fca5a5]">
              NO ELIGIBLE ARMOR EQUIPPED
            </div>
          )}
        </div>
      </div>
    );
  }

  // Interactive Scroll of Amnesia Spell Picker
  if (hud.phase === 'playing' && hud.amnesiaPickerOpen) {
    const memorized = hud.knownSpells
      .map((id) => SPELLS[id])
      .filter((sp): sp is (typeof SPELLS)[SpellId] => Boolean(sp));
    return (
      <div
        role="dialog"
        aria-modal="true"
        data-testid="amnesia-picker-modal"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none"
        style={{ background: 'rgba(8, 10, 14, 0.84)' }}
        onClick={onCloseAmnesiaPicker}
      >
        <div
          className="kf-window-solid w-full max-w-[660px] max-h-[88vh] flex flex-col px-6 py-5 overflow-hidden"
          style={{ backgroundColor: 'rgba(42, 46, 54, 0.95)' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/20">
            <div>
              <div className="kf-pixel text-sm uppercase tracking-widest text-[#93c5fd]">
                AMNESIA
              </div>
              <h2 className="kf-tall text-3xl uppercase text-[#f1f5f9] kf-text-shadow">
                FORGET SPELL
              </h2>
            </div>
            <button
              type="button"
              onClick={onCloseAmnesiaPicker}
              className="kf-btn kf-tall px-4 py-1 text-xl uppercase cursor-pointer"
            >
              CANCEL [G]
            </button>
          </div>

          <div className="mt-3 flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 pr-1">
            {memorized.length === 0 ? (
              <div className="col-span-full py-8 text-center kf-tall text-2xl text-[#94a3b8]">
                NONE
              </div>
            ) : (
              memorized.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  data-testid={`amnesia-spell-${sp.id}`}
                  onClick={() => onConfirmAmnesiaSpell?.(sp.id)}
                  className="p-3 bg-[#1a2029] hover:bg-[#331a1e] border border-white/25 hover:border-[#ef4444] flex items-center gap-3 text-left cursor-pointer transition-colors"
                >
                  <img
                    src={getSpellIconUrl(sp.id)}
                    alt={sp.name}
                    className="w-10 h-10 shrink-0 object-contain pixel-canvas"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="kf-tall text-2xl leading-none text-[#f1f5f9] truncate">{sp.name}</div>
                    <div className="kf-pixel text-xs text-[#93c5fd] mt-0.5">
                      C-{CIRCLE_ROMAN[sp.circle]} · FREES {sp.circle} MEM
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  // Unmistakable Notification Modal when The Shifting Abyss is cleared & Sovereign Ruler's 15F Quest unlocks!
  if (hud.phase === 'playing' && hud.sovereignUnlockModalOpen && !hud.victoryModalOpen) {
    return (
      <div
        data-testid="sovereign-unlock-modal"
        className="fixed inset-0 z-40 flex items-center justify-center p-6 select-none"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(24, 28, 38, 0.9) 0%, rgba(8, 10, 14, 0.96) 100%)',
        }}
      >
        <div className="kf-window-solid w-full max-w-2xl px-9 py-8 text-center text-[#dce4ee]">
          <div className="kf-pixel text-base tracking-[0.2em] uppercase text-[#c4b5fd]">
            THE SHIFTING ABYSS CLEARED
          </div>
          <h2 className="kf-tall text-5xl uppercase text-[#f8fafc] kf-text-shadow mt-1">
            SOVEREIGN MANDATE UNLOCKED
          </h2>
          <div className="mt-4 px-5 py-3 bg-[#151a22] border border-white/25 inline-block">
            <div className="kf-pixel text-xs uppercase tracking-widest text-[#94a3b8]">
              RELIC ACQUIRED
            </div>
            <div className="kf-tall text-3xl uppercase text-[#d8b4fe]">
              HEART OF THE SHIFTING ABYSS
            </div>
          </div>
          <p className="mt-4 kf-pixel text-lg text-[#cbd5e1] leading-snug">
            Return Rift (&lt;) open. Present the Heart to the Castle Ruler in{' '}
            <span className="text-[#f8fafc]">{hud.sovereignRulerSettlementName ?? 'the Capital'}</span>{' '}
            to unlock the 15-Floor Sovereign Vault.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              data-testid="sovereign-unlock-continue-btn"
              onClick={onDismissSovereignUnlock}
              className="kf-btn kf-btn-active kf-tall px-7 py-2.5 text-2xl tracking-wider uppercase cursor-pointer"
            >
              RETURN (&lt; EXIT)
            </button>
            <button
              type="button"
              data-testid="sovereign-unlock-map-btn"
              onClick={onOpenWorldMapFromUnlock}
              className="kf-btn kf-tall px-7 py-2.5 text-2xl tracking-wider uppercase cursor-pointer"
            >
              WORLD MAP [V]
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Sovereign Vault 15-Floor Ascent Victory Modal (continue in Endless Mode or Retire)
  if (hud.phase === 'playing' && hud.victoryModalOpen) {
    return (
      <div
        data-testid="victory-modal"
        className="fixed inset-0 z-40 flex items-center justify-center p-6 select-none"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(24, 28, 36, 0.9) 0%, rgba(8, 10, 14, 0.96) 100%)',
        }}
      >
        <div className="kf-window-solid w-full max-w-2xl px-9 py-8 text-center text-[#dce4ee]">
          <div className="kf-pixel text-base tracking-[0.2em] uppercase text-[#94a3b8]">
            SOVEREIGN VAULT CONQUERED
          </div>
          <h2 className="kf-tall text-6xl uppercase text-[#f8fafc] kf-text-shadow mt-1">
            VICTORY
          </h2>
          <p className="mt-2 kf-pixel text-lg text-[#cbd5e1] leading-snug">
            {hud.rp.heroName} returned with The Sarxolith Prime.
          </p>

          <div className="grid grid-cols-3 gap-3 my-5 py-4 px-4 bg-[#141820] border border-white/25 font-tabular">
            <div>
              <div className="kf-pixel text-xs text-[#94a3b8]">SCORE</div>
              <div className="kf-tall text-4xl text-[#f1f5f9]">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="kf-pixel text-xs text-[#94a3b8]">LEVEL</div>
              <div className="kf-tall text-4xl text-[#93c5fd]">
                LV {hud.stats.xl}
              </div>
            </div>
            <div>
              <div className="kf-pixel text-xs text-[#94a3b8]">MAX DEPTH</div>
              <div className="kf-tall text-4xl text-[#e2e8f0]">
                D:{hud.runStats.maxDepthReached ?? hud.runStats.depth}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              data-testid="victory-endless-btn"
              onClick={onContinueEndless}
              className="kf-btn kf-btn-active kf-tall px-7 py-2.5 text-2xl tracking-wider uppercase cursor-pointer"
            >
              CONTINUE (ENDLESS)
            </button>
            <button
              type="button"
              data-testid="victory-retire-btn"
              onClick={onRetireVictory}
              className="kf-btn kf-tall px-7 py-2.5 text-2xl tracking-wider uppercase cursor-pointer"
            >
              RETIRE
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'title') {
    const activeRun = getActiveRunSummary();
    const graveyard = graveyardOpen ? loadGraveyard() : [];

    return (
      <div
        data-testid="title-screen"
        className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-12 px-6 py-8 select-none pointer-events-none overflow-hidden"
      >
        {/* Massive chiseled PSX logo front and center: BATTLE over VARGADA */}
        <div className="relative z-10 w-full flex flex-col items-center text-center">
          <h1 className="flex flex-col items-center leading-[0.86] uppercase">
            <span className="psx-title-logo text-[clamp(3.6rem,8.4vw,7.4rem)] pl-[0.14em]">
              BATTLE
            </span>
            <span className="psx-title-logo text-[clamp(4.8rem,12.2vw,11.2rem)] pl-[0.14em] mt-1">
              VARGADA
            </span>
          </h1>
        </div>

        {/* Clean PSX stone command row */}
        <div className="relative z-10 pointer-events-auto flex flex-col items-center gap-3.5">
          {activeRun && (
            <button
              type="button"
              data-testid="continue-run-btn"
              onClick={onContinueRun}
              className="kf-btn kf-btn-active kf-tall px-9 py-2.5 text-[24px] tracking-[0.14em] uppercase cursor-pointer whitespace-nowrap"
            >
              CONTINUE — {activeRun.heroName} · LV {activeRun.xl} · {activeRun.locationName}
            </button>
          )}
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="kf-btn kf-btn-active kf-tall px-11 sm:px-14 py-2.5 text-[34px] tracking-[0.2em] uppercase cursor-pointer whitespace-nowrap shrink-0"
            >
              {activeRun ? 'NEW RUN' : 'PLAY'}
            </button>
            <button
              type="button"
              data-testid="open-graveyard-btn"
              onClick={() => setGraveyardOpen(true)}
              className="kf-btn kf-tall px-9 py-2.5 text-[34px] tracking-[0.16em] uppercase cursor-pointer whitespace-nowrap shrink-0"
            >
              GRAVEYARD
            </button>
            <button
              type="button"
              onClick={onOpenOptions}
              className="kf-btn kf-tall px-9 py-2.5 text-[34px] tracking-[0.16em] uppercase cursor-pointer whitespace-nowrap shrink-0"
            >
              SETTINGS
            </button>
          </div>
        </div>

        {/* Graveyard Modal (Sorted Descending by Highest Score) */}
        {graveyardOpen && (
          <div
            data-testid="graveyard-modal"
            className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(8, 10, 12, 0.92)' }}
            onClick={() => setGraveyardOpen(false)}
          >
            <div
              className="kf-window-solid w-full max-w-[920px] max-h-[84vh] flex flex-col px-7 py-6 overflow-hidden"
              style={{ backgroundColor: 'rgba(42, 46, 54, 0.95)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-white/20">
                <h2 className="kf-tall text-4xl text-[#f1f5f9] uppercase kf-text-shadow">
                  GRAVEYARD
                </h2>
                <button
                  type="button"
                  onClick={() => setGraveyardOpen(false)}
                  className="kf-btn kf-tall px-5 py-1.5 text-2xl uppercase cursor-pointer"
                >
                  CLOSE
                </button>
              </div>

              <div className="mt-4 flex-1 overflow-y-auto pr-1">
                {graveyard.length === 0 ? (
                  <div className="py-16 text-center">
                    <div className="kf-tall text-3xl text-[#94a3b8] uppercase">
                      NO HEADSTONES CARVED YET
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {graveyard.map((entry, idx) => (
                      <div
                        key={entry.id}
                        data-testid={`graveyard-entry-${idx}`}
                        className={`p-3.5 border flex flex-wrap items-center justify-between gap-3 ${
                          entry.victory
                            ? 'bg-[#202733] border-[#cbd5e1]'
                            : 'bg-[#171b22] border-white/20'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 text-center kf-tall text-2xl text-[#cbd5e1]">
                            #{idx + 1}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="kf-tall text-2xl text-[#f8fafc] uppercase">
                                {entry.heroName}
                              </span>
                              {entry.victory && (
                                <span className="px-2 py-0.5 text-xs uppercase border bg-[#243242] text-[#f1f5f9] border-[#cbd5e1]">
                                  VICTORY
                                </span>
                              )}
                            </div>
                            <div className="kf-pixel text-sm text-[#cbd5e1] mt-0.5">
                              {entry.causeOfDeath}
                            </div>
                            <div className="kf-tall text-lg text-[#94a3b8] mt-0.5">
                              XL {entry.xl} · {entry.locationName}
                            </div>
                          </div>
                        </div>

                        <div className="text-right font-tabular shrink-0">
                          <div className="kf-pixel text-xs uppercase text-[#94a3b8]">SCORE</div>
                          <div className="kf-tall text-3xl leading-none text-[#f1f5f9]">
                            {entry.score.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (hud.phase === 'paused') {
    const placeLabel =
      hud.locationMode === 'tavern'
        ? hud.tavernName || hud.currentSettlement.name
        : hud.locationMode === 'town'
          ? hud.currentSettlement.name
          : hud.isAmbush
            ? 'THE ROAD'
            : `D:${hud.depth}`;

    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center p-6 select-none"
        style={{ background: 'rgba(9, 11, 13, 0.84)' }}
      >
        <div className="kf-window-solid w-full max-w-lg px-9 py-9 text-center" style={{ backgroundColor: 'rgba(42, 46, 54, 0.94)' }}>
          <div className="kf-tall text-xl tracking-widest uppercase text-[#94a3b8]">
            {placeLabel} · LV {hud.stats.xl} · DAY {hud.worldDay}
          </div>
          <h2 className="kf-tall text-6xl uppercase text-[#f1f5f9] kf-text-shadow mt-1">PAUSED</h2>

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={onResume}
              className="kf-btn kf-btn-active kf-tall w-full py-2.5 text-3xl tracking-wider uppercase cursor-pointer"
            >
              RESUME [F]
            </button>
            <button
              type="button"
              onClick={onOpenOptions}
              className="kf-btn kf-tall w-full py-2.5 text-2xl tracking-wider uppercase cursor-pointer"
            >
              SYSTEM
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="kf-btn kf-tall w-full py-2.5 text-2xl tracking-wider uppercase cursor-pointer"
            >
              NEW WORLD
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="kf-btn kf-tall w-full py-2.5 text-2xl tracking-wider uppercase cursor-pointer"
            >
              SAVE &amp; TITLE
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'gameover') {
    return (
      <div
        onClick={onReturnTitle}
        className="fixed inset-0 z-30 flex items-center justify-center p-6 select-none cursor-pointer bg-black"
      >
        <div
          className="w-full max-w-lg px-9 py-10 text-center"
          onClick={(e) => {
            e.stopPropagation();
            onReturnTitle();
          }}
        >
          <h2 className="kf-tall text-7xl uppercase text-[#f8fafc] kf-text-shadow tracking-wider">
            YOU ARE DEAD
          </h2>

          <div className="mt-8">
            <div className="kf-pixel text-xs tracking-widest text-[#94a3b8]">SCORE</div>
            <div className="kf-tall text-5xl text-[#f1f5f9] mt-1">
              {hud.score.toLocaleString()}
            </div>
          </div>

          <div className="mt-10 flex items-center justify-center">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReturnTitle();
              }}
              className="kf-btn kf-btn-active kf-tall px-10 py-3 text-2xl tracking-wider uppercase cursor-pointer"
            >
              TITLE
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
