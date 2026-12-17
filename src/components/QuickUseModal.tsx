import React, { useMemo, useState } from 'react';
import {
  ALL_SPELL_CIRCLES,
  CIRCLE_ROMAN,
  RARITY_META,
  SKILL_SPECS,
  SPELLS,
  getItemDef,
  getItemRarity,
} from '../game/content';
import { getItemIconUrl, getSpellIconUrl } from '../game/icons';
import { getTomeSpellIds } from '../game/dcssSimulationHelpers';
import {
  MAX_MEMORIZED_SPELLS,
  getMaxSpellLevels,
  getSpellFailureRate,
  getSpellSchoolPower,
  getUsedSpellLevels,
  isSpellUnlockedBySkills,
} from '../game/simulation';
import type { HudSnapshot, ItemDef, SpellId } from '../game/types';
import { ItemTooltip, type HoverTooltipState } from './ItemTooltip';
import { SpellTooltip, type SpellTooltipState } from './SpellTooltip';

interface QuickUseModalProps {
  hud: HudSnapshot;
  onUseItem: (itemId: string) => void;
  onBindQuickItem: (itemId: string | null) => void;
  onCastSpell: (spellId: SpellId) => void;
  onEquipSpell: (spellId: SpellId) => void;
  onMemorizeSpell: (spellId: SpellId) => void;
  onForgetSpell: (spellId: SpellId) => void;
  onClose: () => void;
}

export const QuickUseModal: React.FC<QuickUseModalProps> = ({
  hud,
  onUseItem,
  onBindQuickItem,
  onCastSpell,
  onEquipSpell,
  onMemorizeSpell,
  onForgetSpell,
  onClose,
}) => {
  const [tab, setTab] = useState<'spells' | 'scrolls' | 'items'>('spells');
  const [spellSubTab, setSpellSubTab] = useState<'memorized' | 'library'>('memorized');
  const [tooltip, setTooltip] = useState<HoverTooltipState | null>(null);
  const [spellTooltip, setSpellTooltip] = useState<SpellTooltipState | null>(null);

  React.useEffect(() => {
    setTooltip(null);
    setSpellTooltip(null);
  }, [hud.spellDrawerOpen, tab, spellSubTab]);

  const scrollItems = useMemo(
    () =>
      hud.inventory
        .map((entry) => ({ entry, def: getItemDef(entry.itemId) }))
        .filter(
          (x): x is { entry: HudSnapshot['inventory'][number]; def: ItemDef } =>
            Boolean(x.def) && x.def!.category === 'scroll' && x.entry.quantity > 0,
        ),
    [hud.inventory],
  );

  const usableItems = useMemo(
    () =>
      hud.inventory
        .map((entry) => ({ entry, def: getItemDef(entry.itemId) }))
        .filter(
          (x): x is { entry: HudSnapshot['inventory'][number]; def: ItemDef } =>
            Boolean(x.def) &&
            (x.def!.category === 'throwable' ||
              x.def!.category === 'potion' ||
              x.def!.category === 'wand' ||
              x.def!.category === 'evocable') &&
            x.entry.quantity > 0,
        ),
    [hud.inventory],
  );

  const spells = useMemo(
    () =>
      hud.knownSpells
        .map((id) => SPELLS[id])
        .filter((sp): sp is (typeof SPELLS)[SpellId] => Boolean(sp))
        .sort((a, b) => a.circle - b.circle || a.name.localeCompare(b.name)),
    [hud.knownSpells],
  );

  const ownedBooks = useMemo(
    () =>
      (hud.ownedSpellbooks ?? [])
        .map((id) => getItemDef(id))
        .filter((def): def is ItemDef => Boolean(def) && def!.category === 'tome'),
    [hud.ownedSpellbooks],
  );

  const looseLibrarySpells = useMemo(() => {
    const inBooks = new Set<SpellId>();
    for (const book of ownedBooks) {
      for (const sid of getTomeSpellIds(book)) inBooks.add(sid);
    }
    return (hud.spellLibrary ?? [])
      .filter((sid) => !inBooks.has(sid) && !hud.knownSpells.includes(sid))
      .map((id) => SPELLS[id])
      .filter((sp): sp is (typeof SPELLS)[SpellId] => Boolean(sp));
  }, [ownedBooks, hud.spellLibrary, hud.knownSpells]);

  const unlearnedLibraryCount = useMemo(
    () => (hud.spellLibrary ?? []).filter((id) => !hud.knownSpells.includes(id)).length,
    [hud.spellLibrary, hud.knownSpells],
  );

  if (!hud.spellDrawerOpen) return null;

  const boundQuickItemId = hud.equipment.equippedQuickItemId ?? null;
  const turnLocked = hud.actionLockTimer > 0.05;
  const usedSpellLvls = getUsedSpellLevels(hud);
  const maxSpellLvls = getMaxSpellLevels(hud);

  return (
    <div
      data-testid="quick-use-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 select-none"
      style={{ background: 'rgba(10, 11, 14, 0.88)' }}
      onClick={onClose}
    >
      <div
        className="dos-panel w-full max-w-[960px] max-h-[86vh] flex flex-col px-6 py-5 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b-2 border-[#8a6728]">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="dos-heading text-4xl font-bold text-[#f5e8c8] uppercase dos-stroke">
              SPELLS &amp; ITEMS
            </h2>
            <span className="px-3 py-1 text-lg font-bold font-tabular bg-[#2c4760] text-[#d9ecfc] border-2 border-[#8a6728]">
              INT {hud.stats.int} · SPWR {hud.stats.spellPower}%
            </span>
            {turnLocked && (
              <span className="px-2.5 py-1 text-sm font-bold font-tabular uppercase bg-[#3b1c1c] text-[#ff9a9a] border border-[#b84b4f]">
                ACTION COOLDOWN {hud.actionLockTimer.toFixed(1)}s
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="dos-btn-sky px-5 py-2 text-xl uppercase cursor-pointer"
          >
            EXIT [C]
          </button>
        </div>

        {/* Strictly 3 Manual Action Tabs: SPELLS | SCROLLS | ITEMS (All Religion Powers Proc Automatically) */}
        <div className="grid grid-cols-3 gap-2 mt-4">
          <button
            type="button"
            onClick={() => setTab('spells')}
            className={`py-2.5 text-xl font-bold uppercase border-2 cursor-pointer ${
              tab === 'spells'
                ? 'bg-[#c49a42] text-[#1a110a] border-[#0e0804]'
                : 'bg-[#21150d] text-[#dcc9a3] border-[#6e5022] hover:border-[#e5be5c]'
            }`}
          >
            SPELLS ({spells.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('scrolls')}
            className={`py-2.5 text-xl font-bold uppercase border-2 cursor-pointer ${
              tab === 'scrolls'
                ? 'bg-[#c49a42] text-[#1a110a] border-[#0e0804]'
                : 'bg-[#21150d] text-[#dcc9a3] border-[#6e5022] hover:border-[#e5be5c]'
            }`}
          >
            SCROLLS ({scrollItems.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('items')}
            className={`py-2.5 text-xl font-bold uppercase border-2 cursor-pointer ${
              tab === 'items'
                ? 'bg-[#c49a42] text-[#1a110a] border-[#0e0804]'
                : 'bg-[#21150d] text-[#dcc9a3] border-[#6e5022] hover:border-[#e5be5c]'
            }`}
          >
            ITEMS ({usableItems.length})
          </button>
        </div>

        {/* Body */}
        <div
          className="mt-4 flex-1 overflow-y-auto pr-1"
          onMouseLeave={() => {
            setTooltip(null);
            setSpellTooltip(null);
          }}
        >
          {tab === 'spells' && (
            <div className="flex flex-col gap-3.5">
              {/* Sub-toggle: Memorized Active Spells vs DCSS Spellbook Library */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="quick-spells-subtab-memorized"
                    onClick={() => setSpellSubTab('memorized')}
                    className={`px-3.5 py-1.5 text-base font-bold uppercase border-2 cursor-pointer ${
                      spellSubTab === 'memorized'
                        ? 'bg-[#2c4760] text-[#f5e8c8] border-[#8ec4e8]'
                        : 'bg-[#1a110b] text-[#b8a07a] border-[#5e4420] hover:border-[#c49a42]'
                    }`}
                  >
                    MEMORIZED ({spells.length}/{MAX_MEMORIZED_SPELLS})
                  </button>
                  <button
                    type="button"
                    data-testid="quick-spells-subtab-library"
                    onClick={() => setSpellSubTab('library')}
                    className={`px-3.5 py-1.5 text-base font-bold uppercase border-2 cursor-pointer ${
                      spellSubTab === 'library'
                        ? 'bg-[#c49a42] text-[#1a110a] border-[#ffe37a]'
                        : 'bg-[#1a110b] text-[#e5be5c] border-[#6e5022] hover:border-[#e5be5c]'
                    }`}
                  >
                    SPELLBOOKS ({ownedBooks.length}{unlearnedLibraryCount > 0 ? ` · ${unlearnedLibraryCount} NEW` : ''})
                  </button>
                </div>
                <span
                  data-testid="spell-levels-badge"
                  className="px-3 py-1 text-base font-bold font-tabular uppercase bg-[#1a110b] text-[#d9ecfc] border border-[#6e5022]"
                  title="Spell Levels capacity — scales with XL, Spellcasting, and INT"
                >
                  SPELL LVLS {usedSpellLvls}/{maxSpellLvls}
                </span>
              </div>

              {/* Spell Circle Pool Bar (I–VII) */}
              <div
                data-testid="wizardry-circle-bar"
                className="p-2.5 bg-[#1a110b] border-2 border-[#8a6728] flex flex-wrap items-center justify-between gap-2"
              >
                <div className="text-sm font-bold tracking-wider uppercase text-[#c49a42]">
                  SPELL CIRCLES · REFILLS ON DUNGEON ENTRY &amp; REST
                </div>
                <div className="flex flex-wrap items-center gap-1.5 font-tabular">
                  {ALL_SPELL_CIRCLES.map((c) => {
                    const cur = hud.spellSlots[c] ?? 0;
                    const max = hud.maxSpellSlots[c] ?? 0;
                    const locked = max === 0;
                    return (
                      <span
                        key={c}
                        className={`px-2 py-0.5 text-base font-bold border ${
                          locked
                            ? 'bg-[#140c07] text-[#5e4c38] border-[#3d2c19]'
                            : cur > 0
                              ? 'bg-[#26384d] text-[#f5e8c8] border-[#8ec4e8]'
                              : 'bg-[#2e1416] text-[#ff8a8a] border-[#8f2d32]'
                        }`}
                      >
                        {CIRCLE_ROMAN[c]}:{cur}/{max}
                      </span>
                    );
                  })}
                </div>
              </div>

              {spellSubTab === 'memorized' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {spells.length === 0 ? (
                    <div className="col-span-full py-10 text-center flex flex-col items-center gap-2">
                      <div className="text-2xl font-bold text-[#b8a07a]">NO SPELLS MEMORIZED</div>
                      {ownedBooks.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSpellSubTab('library')}
                          className="dos-btn px-4 py-1.5 text-base uppercase cursor-pointer"
                        >
                          OPEN SPELLBOOKS ({ownedBooks.length})
                        </button>
                      )}
                    </div>
                  ) : (
                    spells.map((sp) => {
                      const circleCur = hud.spellSlots[sp.circle] ?? 0;
                      const circleMax = hud.maxSpellSlots[sp.circle] ?? 0;
                      const cd = hud.cooldowns[`spell:${sp.id}`] ?? 0;
                      const isEq = hud.equipment.equippedSpellId === sp.id && !boundQuickItemId;
                      const failPct = getSpellFailureRate(hud, sp.id);
                      const unlocked = isSpellUnlockedBySkills(hud, sp.id);
                      const schoolPwr = getSpellSchoolPower(hud, sp.id);
                      const schoolNames = sp.schools
                        .map((s) => SKILL_SPECS[s].shortLabel.toUpperCase())
                        .join('/');
                      const failColor =
                        failPct <= 10
                          ? 'text-[#7cc984]'
                          : failPct <= 35
                            ? 'text-[#e5be5c]'
                            : 'text-[#ff7878]';
                      const canCast = circleCur > 0 && cd <= 0.05 && unlocked && !turnLocked;
                      return (
                        <div
                          key={sp.id}
                          data-testid={`quick-spell-card-${sp.id}`}
                          onMouseEnter={(e) =>
                            setSpellTooltip({ spell: sp, x: e.clientX, y: e.clientY, equipped: isEq })
                          }
                          onMouseMove={(e) =>
                            setSpellTooltip((prev) =>
                              prev ? { ...prev, x: e.clientX, y: e.clientY } : null,
                            )
                          }
                          onMouseLeave={() => setSpellTooltip(null)}
                          className={`p-3.5 bg-[#21150d] border-2 flex flex-col justify-between gap-2.5 ${
                            isEq ? 'border-[#e5be5c]' : 'border-[#6e5022]'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <img
                              src={getSpellIconUrl(sp.id)}
                              alt={sp.name}
                              className="w-14 h-14 shrink-0 object-contain pixel-canvas"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-2xl font-bold text-[#f5e8c8] truncate leading-tight">
                                  {sp.name}
                                </span>
                                <span
                                  className={`text-xl font-bold font-tabular shrink-0 ${
                                    circleCur > 0 ? 'text-[#e5be5c]' : 'text-[#ff7878]'
                                  }`}
                                >
                                  {circleCur}/{circleMax}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2 text-base font-bold font-tabular mt-0.5">
                                <span className="text-[#9ad0f5]">
                                  C-{CIRCLE_ROMAN[sp.circle]} · {schoolNames}
                                </span>
                                <span className={failColor}>
                                  {unlocked ? `FAIL ${failPct}%` : `NEED ${schoolNames} ${sp.minSchoolSkill}`}
                                </span>
                                <span className="text-[#d4c2a1]">PWR {schoolPwr}%</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={!canCast}
                              onClick={() => onCastSpell(sp.id)}
                              className={`flex-1 py-2 text-xl font-bold uppercase border-2 ${
                                canCast
                                  ? 'dos-btn cursor-pointer'
                                  : 'bg-[#150d08] text-[#66523b] border-[#3d2c19] cursor-not-allowed'
                              }`}
                            >
                              {cd > 0.05
                                ? `${cd.toFixed(1)}S`
                                : turnLocked
                                  ? 'WAIT'
                                  : !unlocked
                                    ? 'TRAIN SCHOOL'
                                    : 'CAST'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEquipSpell(sp.id)}
                              className={`px-3.5 py-2 text-lg font-bold uppercase border-2 cursor-pointer ${
                                isEq
                                  ? 'bg-[#3f6e49] text-[#f5e8c8] border-[#7cc984]'
                                  : 'dos-btn-sky'
                              }`}
                            >
                              {isEq ? 'BOUND [E]' : 'BIND [E]'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onForgetSpell(sp.id)}
                              title="Forget spell (frees Spell Levels; stays in your Library)"
                              className="px-2.5 py-2 text-sm font-bold uppercase border-2 bg-[#1c100c] hover:bg-[#331717] text-[#c98b8b] border-[#6b3434] cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                <div data-testid="spellbook-library-panel" className="flex flex-col gap-3">
                  {ownedBooks.length === 0 && looseLibrarySpells.length === 0 ? (
                    <div className="py-10 text-center text-xl font-bold text-[#b8a07a]">
                      NO SPELLBOOKS COLLECTED YET · FIND GRIMOIRES IN DUNGEONS OR MAGIC SHOPS
                    </div>
                  ) : (
                    <>
                      {ownedBooks.map((book) => {
                        const bookSpellIds = getTomeSpellIds(book);
                        return (
                          <div
                            key={book.id}
                            data-testid={`library-book-${book.id}`}
                            className="p-3 bg-[#1c120b] border-2 border-[#7a5b2b] flex flex-col gap-2.5"
                          >
                            <div className="flex items-center gap-2.5 pb-2 border-b border-[#4a351d]">
                              <img
                                src={getItemIconUrl(book.id)}
                                alt={book.name}
                                className="w-9 h-9 shrink-0 object-contain pixel-canvas"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xl font-bold uppercase text-[#e5be5c] truncate">
                                  {book.name}
                                </div>
                                <div className="text-sm font-bold text-[#c4ad87]">
                                  {bookSpellIds.length} SPELLS · LEARN ONLY WHAT YOU CAN CAST
                                </div>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {bookSpellIds.map((sid) => {
                                const sp = SPELLS[sid];
                                if (!sp) return null;
                                const memorized = hud.knownSpells.includes(sid);
                                const unlocked = isSpellUnlockedBySkills(hud, sid);
                                const failPct = getSpellFailureRate(hud, sid);
                                const meetsXl = sp.circle <= hud.stats.xl;
                                const underCap = hud.knownSpells.length < MAX_MEMORIZED_SPELLS;
                                const hasBudget = usedSpellLvls + sp.circle <= maxSpellLvls;
                                const canLearn = !memorized && unlocked && meetsXl && underCap && hasBudget;
                                const schoolNames = sp.schools
                                  .map((s) => SKILL_SPECS[s].shortLabel.toUpperCase())
                                  .join('/');
                                const failColor =
                                  failPct <= 10
                                    ? 'text-[#7cc984]'
                                    : failPct <= 35
                                      ? 'text-[#e5be5c]'
                                      : 'text-[#ff7878]';
                                return (
                                  <div
                                    key={sid}
                                    data-testid={`library-spell-${sid}`}
                                    onMouseEnter={(e) =>
                                      setSpellTooltip({ spell: sp, x: e.clientX, y: e.clientY, equipped: false })
                                    }
                                    onMouseMove={(e) =>
                                      setSpellTooltip((prev) =>
                                        prev ? { ...prev, x: e.clientX, y: e.clientY } : { spell: sp, x: e.clientX, y: e.clientY, equipped: false },
                                      )
                                    }
                                    onMouseLeave={() => setSpellTooltip(null)}
                                    className="p-2.5 bg-[#24170e] hover:bg-[#2d1d12] border border-[#5e4420] hover:border-[#c49a42] flex items-center justify-between gap-2 transition-colors"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <img
                                        src={getSpellIconUrl(sp.id)}
                                        alt={sp.name}
                                        className="w-10 h-10 shrink-0 object-contain pixel-canvas"
                                      />
                                      <div className="min-w-0">
                                        <div className="text-lg font-bold text-[#f5e8c8] truncate leading-tight">
                                          {sp.name}
                                        </div>
                                        <div className="text-xs font-bold uppercase tracking-wide text-[#d4b678] truncate mt-0.5">
                                          {sp.deliveryTag}
                                        </div>
                                        <div className="text-sm font-bold font-tabular text-[#9ad0f5] leading-tight mt-0.5">
                                          C-{CIRCLE_ROMAN[sp.circle]} · {schoolNames} ·{' '}
                                          <span className={failColor}>
                                            {unlocked ? `FAIL ${failPct}%` : `NEED ${schoolNames} ${sp.minSchoolSkill}`}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                    {memorized ? (
                                      <span className="px-2.5 py-1 text-sm font-bold uppercase bg-[#1b3322] text-[#86efac] border border-[#4ade80] shrink-0">
                                        KNOWN
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        data-testid={`learn-spell-btn-${sid}`}
                                        aria-disabled={!canLearn}
                                        onClick={() => {
                                          if (!canLearn) return;
                                          setSpellTooltip(null);
                                          onMemorizeSpell(sid);
                                        }}
                                        className={`px-3 py-1.5 text-sm font-bold uppercase border-2 shrink-0 ${
                                          canLearn
                                            ? 'dos-btn cursor-pointer'
                                            : 'bg-[#140c07] text-[#6e5a42] border-[#3d2c19] cursor-not-allowed'
                                        }`}
                                      >
                                        {!meetsXl
                                          ? `NEED XL ${sp.circle}`
                                          : !underCap
                                            ? `MAX ${MAX_MEMORIZED_SPELLS}`
                                            : !unlocked
                                              ? `TRAIN ${sp.minSchoolSkill}`
                                              : !hasBudget
                                                ? `NEED ${sp.circle} LVL`
                                                : `LEARN (${sp.circle})`}
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                      {looseLibrarySpells.length > 0 && (
                        <div className="p-3 bg-[#1c120b] border-2 border-[#5e4420] flex flex-col gap-2">
                          <div className="text-base font-bold uppercase text-[#c49a42]">
                            OTHER FORGOTTEN / INSCRIBED SPELLS
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {looseLibrarySpells.map((sp) => {
                              const unlocked = isSpellUnlockedBySkills(hud, sp.id);
                              const meetsXl = sp.circle <= hud.stats.xl;
                              const underCap = hud.knownSpells.length < MAX_MEMORIZED_SPELLS;
                              const hasBudget = usedSpellLvls + sp.circle <= maxSpellLvls;
                              const canLearn = unlocked && meetsXl && underCap && hasBudget;
                              return (
                                <div
                                  key={sp.id}
                                  data-testid={`library-loose-spell-${sp.id}`}
                                  onMouseEnter={(e) =>
                                    setSpellTooltip({ spell: sp, x: e.clientX, y: e.clientY, equipped: false })
                                  }
                                  onMouseMove={(e) =>
                                    setSpellTooltip((prev) =>
                                      prev ? { ...prev, x: e.clientX, y: e.clientY } : { spell: sp, x: e.clientX, y: e.clientY, equipped: false },
                                    )
                                  }
                                  onMouseLeave={() => setSpellTooltip(null)}
                                  className="p-2.5 bg-[#24170e] hover:bg-[#2d1d12] border border-[#5e4420] hover:border-[#c49a42] flex items-center justify-between gap-2 transition-colors"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <img
                                      src={getSpellIconUrl(sp.id)}
                                      alt={sp.name}
                                      className="w-9 h-9 shrink-0 object-contain pixel-canvas"
                                    />
                                    <div className="min-w-0">
                                      <div className="text-base font-bold text-[#f5e8c8] truncate">{sp.name}</div>
                                      <div className="text-xs font-bold uppercase tracking-wide text-[#d4b678] truncate">
                                        {sp.deliveryTag}
                                      </div>
                                      <div className="text-sm font-bold font-tabular text-[#9ad0f5]">C-{CIRCLE_ROMAN[sp.circle]}</div>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    aria-disabled={!canLearn}
                                    onClick={() => {
                                      if (!canLearn) return;
                                      setSpellTooltip(null);
                                      onMemorizeSpell(sp.id);
                                    }}
                                    className={`px-3 py-1 text-sm font-bold uppercase border-2 shrink-0 ${
                                      canLearn
                                        ? 'dos-btn cursor-pointer'
                                        : 'bg-[#140c07] text-[#6e5a42] border-[#3d2c19] cursor-not-allowed'
                                    }`}
                                  >
                                    {!meetsXl
                                      ? `NEED XL ${sp.circle}`
                                      : !underCap
                                        ? `MAX ${MAX_MEMORIZED_SPELLS}`
                                        : canLearn
                                          ? `LEARN (${sp.circle})`
                                          : 'LOCKED'}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'scrolls' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {scrollItems.length === 0 ? (
                <div className="col-span-full py-12 text-center text-2xl font-bold text-[#b8a07a]">
                  NO SCROLLS IN PACK — BUY AT ARCANE SHOPS OR LOOT DUNGEONS
                </div>
              ) : (
                scrollItems.map(({ entry, def }) => {
                  const isBound = boundQuickItemId === def.id;
                  const meta = RARITY_META[getItemRarity(def)];
                  return (
                    <div
                      key={def.id}
                      data-testid={`scroll-card-${def.id}`}
                      onMouseEnter={(e) =>
                        setTooltip({ item: def, x: e.clientX, y: e.clientY })
                      }
                      onMouseMove={(e) =>
                        setTooltip((prev) =>
                          prev ? { ...prev, x: e.clientX, y: e.clientY } : null,
                        )
                      }
                      onMouseLeave={() => setTooltip(null)}
                      className="p-3.5 bg-[#21150d] border-2 flex flex-col justify-between gap-2.5"
                      style={{ borderColor: isBound ? '#e5be5c' : meta.borderColor }}
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={getItemIconUrl(def.id)}
                          alt={def.name}
                          className="w-14 h-14 shrink-0 object-contain pixel-canvas"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-xl font-bold truncate"
                              style={{ color: meta.color }}
                            >
                              {def.name}
                            </span>
                            <span className="text-xl font-bold font-tabular text-[#e5be5c] shrink-0">
                              ×{entry.quantity}
                            </span>
                          </div>
                          <p className="text-base text-[#dcc9a3] mt-0.5 line-clamp-2">
                            {def.description}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={turnLocked}
                          onClick={() => onUseItem(def.id)}
                          className={`flex-1 py-2 text-xl font-bold uppercase border-2 ${
                            turnLocked
                              ? 'bg-[#150d08] text-[#66523b] border-[#3d2c19] cursor-not-allowed'
                              : 'dos-btn cursor-pointer'
                          }`}
                        >
                          {turnLocked ? 'WAIT' : 'READ'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onBindQuickItem(isBound ? null : def.id)}
                          className={`px-4 py-2 text-lg font-bold uppercase border-2 cursor-pointer ${
                            isBound
                              ? 'bg-[#3f6e49] text-[#f5e8c8] border-[#7cc984]'
                              : 'dos-btn-sky'
                          }`}
                        >
                          {isBound ? 'BOUND [E]' : 'BIND [E]'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'items' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {usableItems.length === 0 ? (
                <div className="col-span-full py-12 text-center text-2xl font-bold text-[#b8a07a]">
                  NO USABLE ITEMS
                </div>
              ) : (
                usableItems.map(({ entry, def }) => {
                  const isBound = boundQuickItemId === def.id;
                  const meta = RARITY_META[getItemRarity(def)];
                  return (
                    <div
                      key={def.id}
                      onMouseEnter={(e) =>
                        setTooltip({ item: def, x: e.clientX, y: e.clientY })
                      }
                      onMouseMove={(e) =>
                        setTooltip((prev) =>
                          prev ? { ...prev, x: e.clientX, y: e.clientY } : null,
                        )
                      }
                      onMouseLeave={() => setTooltip(null)}
                      className="p-3.5 bg-[#21150d] border-2 flex flex-col justify-between gap-2.5"
                      style={{ borderColor: isBound ? '#e5be5c' : meta.borderColor }}
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={getItemIconUrl(def.id)}
                          alt={def.name}
                          className="w-14 h-14 shrink-0 object-contain pixel-canvas"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-xl font-bold truncate"
                              style={{ color: meta.color }}
                            >
                              {def.name}
                            </span>
                            <span className="text-xl font-bold font-tabular text-[#e5be5c]">
                              {def.category === 'evocable'
                                ? `${hud.evocableCharges?.[def.id] ?? def.evocableMaxCharges ?? 3}/${def.evocableMaxCharges ?? 3}`
                                : `×${entry.quantity}`}
                            </span>
                          </div>
                          <p className="text-base text-[#dcc9a3] truncate">
                            {def.description}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={turnLocked}
                          onClick={() => onUseItem(def.id)}
                          className={`flex-1 py-2 text-xl font-bold uppercase border-2 ${
                            turnLocked
                              ? 'bg-[#150d08] text-[#66523b] border-[#3d2c19] cursor-not-allowed'
                              : 'dos-btn cursor-pointer'
                          }`}
                        >
                          {turnLocked
                            ? 'WAIT'
                            : def.category === 'throwable'
                              ? 'THROW'
                              : def.category === 'evocable'
                                ? 'EVOKE'
                                : 'USE'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onBindQuickItem(isBound ? null : def.id)}
                          className={`px-4 py-2 text-lg font-bold uppercase border-2 cursor-pointer ${
                            isBound
                              ? 'bg-[#3f6e49] text-[#f5e8c8] border-[#7cc984]'
                              : 'dos-btn-sky'
                          }`}
                        >
                          {isBound ? 'BOUND [E]' : 'BIND [E]'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      <ItemTooltip tooltip={tooltip} hud={hud} />
      <SpellTooltip tooltip={spellTooltip} hud={hud} />
    </div>
  );
};
