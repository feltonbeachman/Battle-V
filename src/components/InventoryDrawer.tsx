import React, { useEffect, useMemo, useState } from 'react';
import {
  ALL_SPELL_CIRCLES,
  CIRCLE_ROMAN,
  GODS,
  MAX_SKILL_LEVEL,
  MUTATIONS,
  SKILL_SPECS,
  SPELLS,
  TALISMAN_FORM_META,
  getItemDef,
} from '../game/content';
import {
  getItemEquipSlotKey,
  getMeldedSlotsForForm,
  getSlotRestriction,
} from '../game/gearPenalties';
import { resolveActiveBoundAction } from '../game/hudHelpers';
import { getGodIconUrl, getItemIconUrl, getSpellIconUrl } from '../game/icons';
import type { AutomapSnapshot } from '../game/scene';
import {
  MAX_MEMORIZED_SPELLS,
  getMaxSpellLevels,
  getSpellFailureRate,
  getUsedSpellLevels,
  isSpellUnlockedBySkills,
} from '../game/simulation';
import type {
  ActiveStatus,
  DaggerfallQuest,
  EquipSlotKey,
  HudSnapshot,
  ItemDef,
  SkillId,
  SpellCircle,
  SpellDef,
  SpellId,
  TravelMode,
  WorldSettlement,
} from '../game/types';
import { LocalMapPanel } from './DungeonAutomap';
import { ItemTooltip, type HoverTooltipState } from './ItemTooltip';
import { SystemPanel } from './OptionsManualModal';
import { PlayerDoll3D } from './PlayerDoll3D';
import { SpellTooltip, type SpellTooltipState } from './SpellTooltip';
import { RESIST_HELP, STAT_HELP, STATUS_HELP, StatTooltip, type InfoTooltipState } from './StatTooltip';
import { WorldMapPanel } from './WorldMapModal';

export type MenuTab = 'character' | 'items' | 'spells' | 'skills' | 'faith' | 'map' | 'journal' | 'system';

interface InventoryDrawerProps {
  open: boolean;
  externalTab?: MenuTab;
  externalMapMode?: 'local' | 'world';
  hud: HudSnapshot;
  automap: AutomapSnapshot | null;
  appearanceSeed?: number;
  onEquipItem: (itemId: string) => void;
  onUseItem: (itemId: string) => void;
  onBindQuickItem: (itemId: string | null) => void;
  onCycleSkillMode: (skillId: SkillId) => void;
  onEquipSpell: (spellId: SpellId) => void;
  onCastSpell: (spellId: SpellId) => void;
  onMemorizeSpell: (spellId: SpellId) => void;
  onForgetSpell?: (spellId: SpellId) => void;
  onAllocateStat: (stat: 'str' | 'dex' | 'int') => void;
  onTravelToSettlement: (settlement: WorldSettlement, mode: TravelMode) => void;
  onEnterQuestDungeon: (questId: string) => void;
  onTravelToQuestGiver: (quest: DaggerfallQuest) => void;
  onReturnToCurrentTown: () => void;
  onToggleMute: () => void;
  onSetMasterVolume: (value: number) => void;
  onSetMusicVolume: (value: number) => void;
  onSetSfxVolume: (value: number) => void;
  onSaveAndQuit: () => void;
  onClose: () => void;
}

const SPELL_CIRCLES: SpellCircle[] = [1, 2, 3, 4, 5, 6, 7];

const LEFT_EQUIP_SLOTS: { key: EquipSlotKey; label: string }[] = [
  { key: 'headId', label: 'HEAD' },
  { key: 'bodyId', label: 'BODY' },
  { key: 'legsId', label: 'LEGS' },
  { key: 'cloakId', label: 'CLOAK' },
  { key: 'glovesId', label: 'HANDS' },
  { key: 'bootsId', label: 'BOOTS' },
];

const RIGHT_EQUIP_SLOTS: { key: EquipSlotKey; label: string }[] = [
  { key: 'weaponId', label: 'WEAPON' },
  { key: 'shieldId', label: 'SHIELD' },
  { key: 'amuletId', label: 'AMULET' },
  { key: 'ringId', label: 'RING 1' },
  { key: 'ring2Id', label: 'RING 2' },
  { key: 'talismanId', label: 'TALISMAN' },
];

const SHORT_SLOT_NAME: Record<EquipSlotKey, string> = {
  headId: 'HEAD',
  bodyId: 'BODY',
  legsId: 'LEGS',
  cloakId: 'CLOAK',
  glovesId: 'HANDS',
  bootsId: 'BOOTS',
  weaponId: 'WEAPON',
  shieldId: 'SHIELD',
  amuletId: 'AMULET',
  ringId: 'RING 1',
  ring2Id: 'RING 2',
  talismanId: 'TALISMAN',
};

const USABLE_CATEGORIES = new Set(['potion', 'scroll', 'wand', 'evocable', 'throwable', 'tome']);
const EQUIP_CATEGORIES = new Set(['weapon', 'armour', 'ring', 'amulet', 'talisman']);

const SKILL_CATEGORIES: { id: string; label: string; color: string; skills: SkillId[] }[] = [
  {
    id: 'combat',
    label: 'WEAPONS & COMBAT',
    color: '#fca5a5',
    skills: ['fighting', 'shortBlades', 'longBlades', 'axes', 'macesFlails', 'polearms', 'staves', 'ranged'],
  },
  {
    id: 'defense',
    label: 'DEFENSE & ARTIFICE',
    color: '#86efac',
    skills: ['armour', 'dodging', 'shields', 'stealth', 'evocations', 'shapeshifting'],
  },
  {
    id: 'magic',
    label: 'MAGIC SCHOOLS',
    color: '#93c5fd',
    skills: ['spellcasting', 'conjurations', 'fireMagic', 'iceMagic', 'hexes', 'necromancy', 'translocations'],
  },
];

function sumPool(pool: Record<SpellCircle, number> | undefined): number {
  if (!pool) return 0;
  let t = 0;
  for (const c of SPELL_CIRCLES) t += Math.max(0, Math.floor(pool[c] ?? 0));
  return t;
}

function formatPips(n: number): string {
  if (n <= 0) return '0';
  return '+'.repeat(Math.min(3, n));
}

export const InventoryDrawer: React.FC<InventoryDrawerProps> = ({
  open,
  externalTab,
  externalMapMode,
  hud,
  automap,
  appearanceSeed = 1996,
  onEquipItem,
  onUseItem,
  onBindQuickItem,
  onCycleSkillMode,
  onEquipSpell,
  onCastSpell,
  onMemorizeSpell,
  onAllocateStat,
  onTravelToSettlement,
  onEnterQuestDungeon,
  onTravelToQuestGiver,
  onReturnToCurrentTown,
  onToggleMute,
  onSetMasterVolume,
  onSetMusicVolume,
  onSetSfxVolume,
  onSaveAndQuit,
  onClose,
}) => {
  const [tab, setTab] = useState<MenuTab>('character');
  const [mapMode, setMapMode] = useState<'local' | 'world'>('local');
  const [magicView, setMagicView] = useState<'memorized' | 'library'>('memorized');
  const [itemTip, setItemTip] = useState<HoverTooltipState | null>(null);
  const [spellTip, setSpellTip] = useState<SpellTooltipState | null>(null);
  const [statTip, setStatTip] = useState<InfoTooltipState | null>(null);

  useEffect(() => {
    if (!open) {
      setItemTip(null);
      setSpellTip(null);
      setStatTip(null);
      return;
    }
    if (externalTab) {
      setTab(externalTab);
    }
    if (externalMapMode) {
      setMapMode(externalMapMode);
    }
  }, [open, externalTab, externalMapMode]);

  const usableItems = useMemo(() => {
    return hud.inventory
      .filter((e) => e.quantity > 0)
      .map((e) => ({ entry: e, def: getItemDef(e.itemId) }))
      .filter((x): x is { entry: typeof x.entry; def: ItemDef } =>
        Boolean(x.def && USABLE_CATEGORIES.has(x.def.category)),
      );
  }, [hud.inventory]);

  const equipItems = useMemo(() => {
    return hud.inventory
      .filter((e) => e.quantity > 0)
      .map((e) => ({ entry: e, def: getItemDef(e.itemId) }))
      .filter((x): x is { entry: typeof x.entry; def: ItemDef } =>
        Boolean(x.def && EQUIP_CATEGORIES.has(x.def.category)),
      );
  }, [hud.inventory]);

  if (!open) return null;

  const curCharges = sumPool(hud.spellSlots);
  const maxCharges = sumPool(hud.maxSpellSlots);
  const xpPct = Math.max(0, Math.min(100, (hud.stats.xp / Math.max(1, hud.stats.nextXp)) * 100));
  const activeGod = hud.godId !== 'none' ? GODS[hud.godId] : null;
  const activeTalismanDef = hud.equipment.talismanId ? getItemDef(hud.equipment.talismanId) : null;
  const activeFormId = activeTalismanDef?.talismanForm ?? null;
  const activeFormMeta = activeFormId ? TALISMAN_FORM_META[activeFormId] : null;
  const activeMeldedSlots = activeFormId ? getMeldedSlotsForForm(activeFormId) : [];
  const activeMeldedSet = new Set<EquipSlotKey>(activeMeldedSlots);
  const restrictionSubject = {
    equipment: hud.equipment,
    stats: hud.stats,
    mutations: hud.mutations,
  };

  const casterLike = {
    classId: hud.classId,
    equipment: hud.equipment,
    skills: hud.skills,
    stats: hud.stats,
    statuses: hud.statuses,
  };
  const usedSpellLevels = getUsedSpellLevels({ knownSpells: hud.knownSpells });
  const maxSpellLevels = getMaxSpellLevels(casterLike);

  const clearTooltips = () => {
    setItemTip(null);
    setSpellTip(null);
    setStatTip(null);
  };

  const showItemTip = (def: ItemDef, e: React.MouseEvent, equipped?: boolean) => {
    setSpellTip(null);
    setStatTip(null);
    setItemTip({ item: def, x: e.clientX, y: e.clientY, equipped });
  };

  const showSpellTip = (spell: SpellDef, e: React.MouseEvent, equipped?: boolean) => {
    setItemTip(null);
    setStatTip(null);
    setSpellTip({ spell, x: e.clientX, y: e.clientY, equipped });
  };

  const showStatTip = (
    key: keyof typeof STAT_HELP,
    value: string,
    e: React.MouseEvent,
    subtitle?: string,
  ) => {
    const info = STAT_HELP[key];
    setItemTip(null);
    setSpellTip(null);
    setStatTip({
      title: info.title,
      value,
      subtitle,
      description: info.description,
      details: info.details,
      accentColor: info.accentColor,
      x: e.clientX,
      y: e.clientY,
    });
  };

  const showStatusTip = (st: ActiveStatus, e: React.MouseEvent) => {
    const info = STATUS_HELP[st.id];
    const sec = Math.max(1, Math.ceil(st.timer));
    setItemTip(null);
    setSpellTip(null);
    setStatTip({
      title: info?.title ?? st.label.toUpperCase(),
      value: `${sec}s`,
      subtitle: st.positive ? 'ACTIVE BUFF' : 'STATUS AILMENT',
      description: info?.description ?? (st.positive ? 'Active beneficial effect.' : 'Active negative condition.'),
      accentColor: info?.accentColor ?? (st.positive ? '#67e8f9' : '#f87171'),
      x: e.clientX,
      y: e.clientY,
    });
  };

  const showResistTip = (key: keyof typeof RESIST_HELP, value: string, e: React.MouseEvent) => {
    const info = RESIST_HELP[key];
    setItemTip(null);
    setSpellTip(null);
    setStatTip({
      title: info.title,
      value,
      description: info.description,
      details: info.details,
      accentColor: info.accentColor,
      x: e.clientX,
      y: e.clientY,
    });
  };

  const showSkillTip = (skillId: SkillId, e: React.MouseEvent) => {
    const spec = SKILL_SPECS[skillId];
    const st = hud.skills[skillId];
    const mode = st?.mode ?? 'off';
    const modeLabel = mode === 'focus' ? 'FOCUS (*)' : mode === 'train' ? 'TRAIN (+)' : 'OFF (-)';
    setItemTip(null);
    setSpellTip(null);
    setStatTip({
      title: spec.name.toUpperCase(),
      value: `${(st?.level ?? 0).toFixed(1)} / ${MAX_SKILL_LEVEL}`,
      subtitle: modeLabel,
      description: spec.summary,
      accentColor: '#93c5fd',
      x: e.clientX,
      y: e.clientY,
    });
  };

  const renderEquipSlot = ({ key, label }: { key: EquipSlotKey; label: string }) => {
    const itemId = hud.equipment[key] ?? null;
    const def = itemId ? getItemDef(itemId) : null;
    const restriction = getSlotRestriction(restrictionSubject, key, getItemDef);
    const isMelded = Boolean(restriction?.melded || activeMeldedSet.has(key));
    const isLocked = Boolean(restriction?.locked);

    const handleSlotHover = (e: React.MouseEvent) => {
      if (def) {
        showItemTip(def, e, true);
      } else if (restriction) {
        setItemTip(null);
        setSpellTip(null);
        setStatTip({
          title: `${label} · ${restriction.shortTag}`,
          value: isLocked ? 'LOCKED' : 'MELDED',
          subtitle: activeFormMeta ? activeFormMeta.name.toUpperCase() : undefined,
          description: restriction.reason,
          accentColor: isLocked ? '#f87171' : '#c084fc',
          x: e.clientX,
          y: e.clientY,
        });
      }
    };

    return (
      <button
        key={key}
        type="button"
        data-testid={`equip-slot-${key}`}
        data-melded={isMelded ? 'true' : 'false'}
        data-locked={isLocked ? 'true' : 'false'}
        onMouseEnter={handleSlotHover}
        onMouseMove={handleSlotHover}
        onMouseLeave={() => {
          setItemTip(null);
          setStatTip(null);
        }}
        onClick={() => {
          if (itemId) onEquipItem(itemId);
        }}
        className={`flex w-full items-center gap-2 px-2 py-1.5 text-left cursor-pointer border transition-colors ${
          isLocked
            ? 'border-[#f87171]/65 bg-[#331419]/65 hover:border-[#f87171]'
            : isMelded
              ? 'border-[#c084fc]/70 bg-[#271538]/65 hover:border-[#d8b4fe]'
              : def
                ? 'border-white/30 bg-black/35 hover:border-white/75 hover:bg-white/10'
                : 'border-white/15 bg-black/20 opacity-75 hover:border-white/35'
        }`}
      >
        {def ? (
          <img
            src={getItemIconUrl(def.id)}
            alt={def.name}
            className={`h-8 w-8 shrink-0 object-contain pixel-canvas bg-black/40 p-0.5 border ${
              isMelded || isLocked ? 'border-[#c084fc]/50 opacity-45 grayscale-[50%]' : 'border-white/20'
            }`}
          />
        ) : (
          <div
            className={`h-8 w-8 shrink-0 border border-dashed flex items-center justify-center kf-pixel text-[11px] ${
              isLocked
                ? 'border-[#f87171]/60 bg-[#2a0f14]/60 text-[#fca5a5]'
                : isMelded
                  ? 'border-[#c084fc]/60 bg-[#1e0f2d]/60 text-[#d8b4fe]'
                  : 'border-white/20 bg-black/30 text-transparent'
            }`}
          >
            {isLocked ? 'X' : isMelded ? 'M' : ''}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span
              className={`kf-pixel text-[14px] leading-none tracking-[0.06em] ${
                isLocked ? 'text-[#fca5a5]' : isMelded ? 'text-[#d8b4fe]' : 'text-[#94a3b8]'
              }`}
            >
              {label}
            </span>
            {isLocked ? (
              <span className="kf-pixel text-[11px] leading-none px-1 py-0.5 bg-[#45151d] border border-[#f87171]/60 text-[#fecaca]">
                LOCKED
              </span>
            ) : isMelded ? (
              <span className="kf-pixel text-[11px] leading-none px-1 py-0.5 bg-[#3b1c54] border border-[#c084fc]/70 text-[#f3e8ff]">
                MELDED
              </span>
            ) : null}
          </div>
          <div
            className={`kf-tall mt-0.5 text-[24px] leading-none uppercase truncate ${
              isLocked
                ? 'text-[#fca5a5]/80 line-through'
                : isMelded
                  ? def
                    ? 'text-[#d8b4fe]/75 line-through'
                    : 'text-[#c084fc]'
                  : 'text-[#f4f7fa]'
            }`}
          >
            {def ? def.name : isLocked ? restriction?.shortTag ?? 'LOCKED' : isMelded ? 'MELDED' : 'EMPTY'}
          </div>
        </div>
      </button>
    );
  };

  const navTabs: { id: MenuTab; label: string; meta?: string; badge?: string }[] = [
    {
      id: 'character',
      label: 'CHARACTER',
      badge: hud.pendingStatPoints > 0 ? `+${hud.pendingStatPoints}` : undefined,
    },
    { id: 'items', label: 'ITEMS', meta: `(${usableItems.length})` },
    { id: 'spells', label: 'SPELLS', meta: `(${curCharges}/${maxCharges})` },
    { id: 'skills', label: 'SKILLS' },
    {
      id: 'faith',
      label: 'FAITH',
      meta: activeGod ? `(${hud.pietyStars}★)` : undefined,
    },
    { id: 'map', label: 'MAP' },
    { id: 'journal', label: 'JOURNAL' },
    { id: 'system', label: 'SYSTEM' },
  ];

  const primaryStats: { key: 'str' | 'dex' | 'int'; label: string; value: number; color: string }[] = [
    { key: 'str', label: 'STR', value: hud.stats.str, color: '#e2e8f0' },
    { key: 'dex', label: 'DEX', value: hud.stats.dex, color: '#86efac' },
    { key: 'int', label: 'INT', value: hud.stats.int, color: '#7dd3fc' },
  ];

  const defenseStats: { key: 'ac' | 'ev' | 'sh' | 'mr'; label: string; value: number; color: string }[] = [
    { key: 'ac', label: 'AC', value: hud.stats.ac, color: '#f1f5f9' },
    { key: 'ev', label: 'EV', value: hud.stats.ev, color: '#60a5fa' },
    { key: 'sh', label: 'SH', value: hud.stats.sh, color: '#cbd5e1' },
    { key: 'mr', label: 'MR', value: hud.stats.mr, color: '#d8b4fe' },
  ];

  const resistStats: { key: keyof typeof RESIST_HELP; label: string; value: string; active: boolean; color: string }[] = [
    { key: 'rF', label: 'rF', value: formatPips(hud.stats.fireRes ?? 0), active: (hud.stats.fireRes ?? 0) > 0, color: '#fb923c' },
    { key: 'rC', label: 'rC', value: formatPips(hud.stats.coldRes ?? 0), active: (hud.stats.coldRes ?? 0) > 0, color: '#60a5fa' },
    { key: 'rN', label: 'rN', value: formatPips(hud.stats.negRes ?? 0), active: (hud.stats.negRes ?? 0) > 0, color: '#c084fc' },
    { key: 'rE', label: 'rE', value: hud.stats.elecRes ? '+' : '0', active: Boolean(hud.stats.elecRes), color: '#fde047' },
    { key: 'rP', label: 'rP', value: hud.stats.poisonRes ? '+' : '0', active: Boolean(hud.stats.poisonRes), color: '#4ade80' },
    { key: 'rCorr', label: 'rCorr', value: hud.stats.corrRes ? '+' : '0', active: Boolean(hud.stats.corrRes), color: '#a3e635' },
  ];

  return (
    <div
      data-testid="inventory-drawer"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 select-none"
      style={{ backgroundColor: 'rgba(6, 8, 12, 0.68)' }}
      onClick={() => {
        clearTooltips();
        onClose();
      }}
    >
      <div
        className="kf-window-solid flex w-full max-w-[1280px] h-[min(92vh,840px)] flex-col sm:flex-row overflow-hidden"
        style={{ backgroundColor: 'rgba(46, 51, 59, 0.94)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* LEFT VERTICAL NAVIGATION RAIL — Unified [C] Menu */}
        <nav
          aria-label="Character menu sections"
          className="sm:w-[208px] shrink-0 flex flex-row sm:flex-col justify-between gap-2 border-b-2 sm:border-b-0 sm:border-r-2 border-black/55 bg-black/40 p-2.5 overflow-x-auto sm:overflow-x-visible"
        >
          <div className="flex flex-row sm:flex-col items-stretch gap-1.5 min-w-0">
            {navTabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`c-tab-${t.id}`}
                  onClick={() => {
                    clearTooltips();
                    setTab(t.id);
                  }}
                  className={`kf-btn kf-tall flex w-full min-w-0 items-center justify-between gap-1.5 overflow-hidden px-2.5 py-1.5 text-left text-[22px] leading-none tracking-[0.04em] uppercase cursor-pointer whitespace-nowrap ${
                    active ? 'kf-btn-active' : ''
                  }`}
                >
                  <span className="truncate">{t.label}</span>
                  {t.meta && (
                    <span className="shrink-0 text-[18px] leading-none tracking-normal text-[#cbd5e1]">
                      {t.meta}
                    </span>
                  )}
                  {t.badge && (
                    <span className="shrink-0 bg-[#dce4ee] px-1.5 py-0.5 text-[17px] leading-none text-[#10141a] font-bold">
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              clearTooltips();
              onClose();
            }}
            className="kf-btn kf-tall px-3 py-1.5 text-[24px] leading-none uppercase cursor-pointer whitespace-nowrap sm:w-full"
          >
            CLOSE [C]
          </button>
        </nav>

        {/* MAIN BODY */}
        <div className="flex-1 min-w-0 overflow-hidden p-4">
          {/* =============================================================== */}
          {/* TAB 1: CHARACTER                                                */}
          {/* =============================================================== */}
          {tab === 'character' && (
            <div className="flex h-full flex-col lg:flex-row gap-4 overflow-hidden">
              {/* LEFT SIDE: Enlarged 3D Equipment Doll Flanked by 12 Slots */}
              <div className="lg:w-[58%] flex flex-col gap-2 overflow-hidden">
                <div className="flex items-baseline justify-between border-b border-white/20 pb-1">
                  <span className="kf-tall text-[30px] leading-none tracking-[0.08em] text-[#f4f7fa] kf-text-shadow">
                    {hud.rp.heroName.toUpperCase()} — LV {hud.stats.xl}
                  </span>
                  <span className="kf-tall text-[28px] leading-none text-[#dce4ee] kf-text-shadow">
                    {hud.gold}G
                  </span>
                </div>

                {activeFormMeta && (
                  <div
                    data-testid="active-form-meld-banner"
                    className="flex flex-wrap items-center justify-between gap-2 border border-[#c084fc]/60 bg-[#251335]/80 px-2.5 py-1"
                  >
                    <span
                      className="kf-tall text-[22px] leading-none uppercase tracking-wider"
                      style={{ color: activeFormMeta.color }}
                    >
                      {activeFormMeta.name.toUpperCase()}
                    </span>
                    <span className="kf-pixel text-[13px] uppercase text-[#e9d5ff]">
                      {activeMeldedSlots.length >= 8
                        ? 'MELDED: ALL ARMOR & WEAPONS'
                        : activeMeldedSlots.length > 0
                          ? `MELDED: ${activeMeldedSlots.map((s) => SHORT_SLOT_NAME[s]).join(', ')}`
                          : 'NO SLOTS MELDED'}
                    </span>
                  </div>
                )}

                <div className="grid flex-1 min-h-0 grid-cols-[minmax(120px,0.86fr)_minmax(240px,1.82fr)_minmax(120px,0.86fr)] gap-2.5 items-stretch">
                  <div className="flex flex-col justify-between gap-1.5 overflow-y-auto pr-0.5">
                    {LEFT_EQUIP_SLOTS.map(renderEquipSlot)}
                  </div>

                  <div className="h-full min-h-0 flex items-center justify-center overflow-hidden">
                    <PlayerDoll3D
                      equipment={hud.equipment}
                      appearanceSeed={appearanceSeed}
                      gender={hud.rp.heroGender}
                      className="h-full w-full min-h-0"
                    />
                  </div>

                  <div className="flex flex-col justify-between gap-1.5 overflow-y-auto pl-0.5">
                    {RIGHT_EQUIP_SLOTS.map(renderEquipSlot)}
                  </div>
                </div>

                {hud.statuses.length > 0 && (
                  <div
                    data-testid="character-statuses-bar"
                    className="shrink-0 flex flex-wrap items-center gap-1.5 pt-0.5"
                  >
                    {hud.statuses.map((st) => {
                      const sec = Math.max(1, Math.ceil(st.timer));
                      return (
                        <span
                          key={st.id}
                          data-testid={`character-status-${st.id}`}
                          onMouseEnter={(e) => showStatusTip(st, e)}
                          onMouseMove={(e) => showStatusTip(st, e)}
                          onMouseLeave={() => setStatTip(null)}
                          className={`kf-pixel text-[14px] uppercase px-2 py-0.5 border cursor-help transition-colors ${
                            st.positive
                              ? 'border-[#67e8f9]/60 bg-[#122630]/80 text-[#cffafe] hover:border-[#67e8f9]'
                              : 'border-[#f87171]/70 bg-[#321419]/85 text-[#fecaca] hover:border-[#fca5a5]'
                          }`}
                        >
                          {st.label} · {sec}s
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div
                    onMouseEnter={(e) => showStatTip('hp', `${Math.round(hud.playerHp)} / ${Math.round(hud.playerMaxHp)}`, e)}
                    onMouseMove={(e) => showStatTip('hp', `${Math.round(hud.playerHp)} / ${Math.round(hud.playerMaxHp)}`, e)}
                    onMouseLeave={() => setStatTip(null)}
                    className="border border-white/20 bg-black/30 px-3 py-1.5 cursor-help hover:border-white/60"
                  >
                    <div className="kf-pixel text-[15px] text-[#fca5a5]">HP</div>
                    <div className="kf-tall text-[30px] leading-none text-[#f8fafc] kf-text-shadow">
                      {Math.round(hud.playerHp)} / {Math.round(hud.playerMaxHp)}
                    </div>
                  </div>
                  {(() => {
                    const bound = resolveActiveBoundAction(hud);
                    return (
                      <div
                        data-testid="menu-bound-action-card"
                        onMouseEnter={(e) => showStatTip('charges', bound.countText, e, bound.label)}
                        onMouseMove={(e) => showStatTip('charges', bound.countText, e, bound.label)}
                        onMouseLeave={() => setStatTip(null)}
                        className="border border-white/20 bg-black/30 px-3 py-1.5 cursor-help hover:border-white/60"
                      >
                        <div
                          className={`kf-pixel truncate text-[15px] ${
                            bound.kind === 'item' ? 'text-[#86efac]' : 'text-[#93c5fd]'
                          }`}
                        >
                          {bound.label}
                        </div>
                        <div className="kf-tall text-[30px] leading-none text-[#f8fafc] kf-text-shadow">
                          {bound.countText}
                        </div>
                      </div>
                    );
                  })()}
                  <div
                    onMouseEnter={(e) => showStatTip('xp', `${hud.stats.xp} / ${hud.stats.nextXp}`, e, `LV ${hud.stats.xl}`)}
                    onMouseMove={(e) => showStatTip('xp', `${hud.stats.xp} / ${hud.stats.nextXp}`, e, `LV ${hud.stats.xl}`)}
                    onMouseLeave={() => setStatTip(null)}
                    className="border border-white/20 bg-black/30 px-3 py-1.5 cursor-help hover:border-white/60"
                  >
                    <div className="flex items-center justify-between kf-pixel text-[15px] text-[#cbd5e1]">
                      <span>XP</span>
                      <span>{Math.round(xpPct)}%</span>
                    </div>
                    <div className="kf-tall text-[28px] leading-none text-[#f8fafc] kf-text-shadow">
                      {hud.stats.xp} / {hud.stats.nextXp}
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT SIDE: Level-Up + Stats/Resists + Pack Gear */}
              <div className="lg:w-[42%] flex flex-col gap-3 overflow-hidden border-t lg:border-t-0 lg:border-l border-white/20 pt-3 lg:pt-0 lg:pl-4">
                {hud.pendingStatPoints > 0 && (
                  <div
                    data-testid="level-up-allocate-panel"
                    className="border-2 border-[#cbd5e1] bg-[#222936] px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="kf-tall text-[24px] leading-none text-[#f8fafc] kf-text-shadow">
                      LEVEL UP · +{hud.pendingStatPoints} {hud.pendingStatPoints === 1 ? 'PT' : 'PTS'}
                    </div>
                    <div className="flex gap-1.5">
                      {(['str', 'dex', 'int'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onMouseEnter={(e) => showStatTip(st, String(hud.stats[st]), e)}
                          onMouseMove={(e) => showStatTip(st, String(hud.stats[st]), e)}
                          onMouseLeave={() => setStatTip(null)}
                          onClick={() => onAllocateStat(st)}
                          className="kf-btn kf-btn-active kf-tall px-3.5 py-1 text-[23px] leading-none uppercase cursor-pointer"
                        >
                          +1 {st}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="grid grid-cols-7 gap-1.5">
                    {primaryStats.map((s) => (
                      <div
                        key={s.key}
                        data-testid={`stat-card-${s.key}`}
                        onMouseEnter={(e) => showStatTip(s.key, String(s.value), e)}
                        onMouseMove={(e) => showStatTip(s.key, String(s.value), e)}
                        onMouseLeave={() => setStatTip(null)}
                        className="flex flex-col items-center justify-center border border-white/25 bg-black/35 py-1.5 cursor-help hover:border-white/80 hover:bg-white/10"
                      >
                        <span className="kf-pixel text-[16px] leading-none" style={{ color: s.color }}>
                          {s.label}
                        </span>
                        <span className="kf-tall mt-0.5 text-[34px] leading-none text-white kf-text-shadow">
                          {s.value}
                        </span>
                      </div>
                    ))}
                    {defenseStats.map((s) => (
                      <div
                        key={s.key}
                        data-testid={`stat-card-${s.key}`}
                        onMouseEnter={(e) => showStatTip(s.key, String(s.value), e)}
                        onMouseMove={(e) => showStatTip(s.key, String(s.value), e)}
                        onMouseLeave={() => setStatTip(null)}
                        className="flex flex-col items-center justify-center border border-white/25 bg-black/35 py-1.5 cursor-help hover:border-white/80 hover:bg-white/10"
                      >
                        <span className="kf-pixel text-[16px] leading-none" style={{ color: s.color }}>
                          {s.label}
                        </span>
                        <span className="kf-tall mt-0.5 text-[34px] leading-none text-white kf-text-shadow">
                          {s.value}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1.5">
                    {resistStats.map((r) => (
                      <div
                        key={r.key}
                        data-testid={`resist-card-${r.key}`}
                        onMouseEnter={(e) => showResistTip(r.key, r.value, e)}
                        onMouseMove={(e) => showResistTip(r.key, r.value, e)}
                        onMouseLeave={() => setStatTip(null)}
                        className={`flex flex-col items-center justify-center border py-1.5 cursor-help hover:border-white/80 ${
                          r.active
                            ? 'border-white/40 bg-black/45'
                            : 'border-white/20 bg-black/30 opacity-90'
                        }`}
                      >
                        <span className="kf-pixel text-[16px] leading-none" style={{ color: r.color }}>
                          {r.label}
                        </span>
                        <span className="kf-tall mt-0.5 text-[28px] leading-none text-white">
                          {r.value}
                        </span>
                      </div>
                    ))}
                    <div
                      onMouseEnter={(e) => showStatTip('ammo', String(hud.playerAmmo), e)}
                      onMouseMove={(e) => showStatTip('ammo', String(hud.playerAmmo), e)}
                      onMouseLeave={() => setStatTip(null)}
                      className="flex flex-col items-center justify-center border border-white/20 bg-black/30 py-1.5 cursor-help hover:border-white/75"
                    >
                      <span className="kf-pixel text-[15px] leading-none text-[#86efac]">AMMO</span>
                      <span className="kf-tall mt-0.5 text-[28px] leading-none text-white">
                        {hud.playerAmmo}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Active Deity Summary Card (immediately visible on Character Sheet!) */}
                <button
                  type="button"
                  data-testid="character-god-card"
                  onClick={() => {
                    clearTooltips();
                    setTab('faith');
                  }}
                  className="w-full text-left border border-white/25 bg-black/35 px-3 py-2 hover:border-white/75 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {activeGod ? (
                    <div className="flex items-start gap-2.5">
                      <img
                        src={getGodIconUrl(activeGod.id)}
                        alt={activeGod.name}
                        className="h-10 w-10 shrink-0 object-contain pixel-canvas border border-white/20 bg-black/40 p-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-baseline gap-2 min-w-0">
                            <span
                              className="kf-tall text-[26px] leading-none uppercase truncate kf-text-shadow"
                              style={{ color: activeGod.color }}
                            >
                              {activeGod.name}
                            </span>
                            <span className="kf-pixel text-[14px] uppercase text-[#cbd5e1] shrink-0">
                              {'★'.repeat(hud.pietyStars)}
                              {'☆'.repeat(Math.max(0, 6 - hud.pietyStars))}
                            </span>
                          </div>
                          <span className="kf-pixel text-[13px] uppercase text-[#93c5fd] shrink-0">
                            DETAILS ▸
                          </span>
                        </div>
                        <div className="kf-pixel text-[14px] text-[#cbd5e1] leading-snug line-clamp-2 mt-0.5">
                          {activeGod.passiveText}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="kf-tall text-[24px] leading-none uppercase text-[#94a3b8]">
                        NO DEITY CURRENTLY SWORN
                      </div>
                    </div>
                  )}
                </button>

                {/* Pack Gear List */}
                <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
                  <div className="flex items-baseline justify-between border-b border-white/20 pb-1 mb-1.5">
                    <span className="kf-tall text-[28px] leading-none tracking-[0.08em] text-[#e6edf5]">
                      GEAR ({equipItems.length})
                    </span>
                  </div>
                  <div className="flex-1 overflow-y-auto space-y-1 pr-1">
                    {equipItems.length === 0 ? (
                      <div className="kf-tall py-8 text-center text-[27px] text-[#94a3b8]">
                        NONE
                      </div>
                    ) : (
                      equipItems.map(({ entry, def }) => {
                        const isCurrentlyEquipped =
                          hud.equipment.weaponId === def.id ||
                          hud.equipment.shieldId === def.id ||
                          hud.equipment.headId === def.id ||
                          hud.equipment.bodyId === def.id ||
                          hud.equipment.legsId === def.id ||
                          hud.equipment.cloakId === def.id ||
                          hud.equipment.glovesId === def.id ||
                          hud.equipment.bootsId === def.id ||
                          hud.equipment.amuletId === def.id ||
                          hud.equipment.ringId === def.id ||
                          hud.equipment.ring2Id === def.id ||
                          hud.equipment.talismanId === def.id;
                        const slotKey = getItemEquipSlotKey(def);
                        const slotRestriction = slotKey
                          ? getSlotRestriction(restrictionSubject, slotKey, getItemDef)
                          : null;
                        const itemSlotMelded = Boolean(slotRestriction?.melded || (slotKey && activeMeldedSet.has(slotKey)));
                        const itemSlotLocked = Boolean(slotRestriction?.locked);
                        return (
                          <button
                            key={def.id}
                            type="button"
                            data-testid={`pack-gear-${def.id}`}
                            data-slot-melded={itemSlotMelded ? 'true' : 'false'}
                            onMouseEnter={(e) => showItemTip(def, e, isCurrentlyEquipped)}
                            onMouseMove={(e) => showItemTip(def, e, isCurrentlyEquipped)}
                            onMouseLeave={() => setItemTip(null)}
                            onClick={() => onEquipItem(def.id)}
                            className={`kf-row flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left cursor-pointer ${
                              itemSlotLocked
                                ? 'bg-[#331419]/65 border-[#f87171]/60 opacity-85'
                                : itemSlotMelded
                                  ? 'bg-[#251335]/65 border-[#c084fc]/55 opacity-85'
                                  : isCurrentlyEquipped
                                    ? 'bg-[#26303d]/80 border-[#94a3b8]/70'
                                    : 'bg-black/25'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={getItemIconUrl(def.id)}
                                alt={def.name}
                                className={`h-8 w-8 shrink-0 object-contain pixel-canvas ${
                                  itemSlotMelded || itemSlotLocked ? 'opacity-55 grayscale-[45%]' : ''
                                }`}
                              />
                              <span
                                className={`kf-tall text-[28px] leading-none uppercase truncate ${
                                  itemSlotLocked
                                    ? 'text-[#fca5a5]'
                                    : itemSlotMelded
                                      ? 'text-[#e9d5ff]'
                                      : 'text-[#f4f7fa]'
                                }`}
                              >
                                {def.name}
                              </span>
                            </span>
                            <span className="flex items-center gap-2 shrink-0">
                              {itemSlotLocked && (
                                <span className="kf-pixel text-[12px] px-1.5 py-0.5 bg-[#45151d] border border-[#f87171]/60 text-[#fecaca]">
                                  LOCKED
                                </span>
                              )}
                              {!itemSlotLocked && itemSlotMelded && (
                                <span className="kf-pixel text-[12px] px-1.5 py-0.5 bg-[#3b1c54] border border-[#c084fc]/70 text-[#f3e8ff]">
                                  MELDED
                                </span>
                              )}
                              <span
                                className={`kf-tall text-[24px] ${
                                  isCurrentlyEquipped
                                    ? itemSlotMelded
                                      ? 'text-[#d8b4fe]'
                                      : 'text-[#86efac]'
                                    : 'text-[#cbd5e1]'
                                }`}
                              >
                                {isCurrentlyEquipped
                                  ? 'EQUIPPED'
                                  : entry.quantity > 1
                                    ? `x${entry.quantity}`
                                    : 'EQUIP'}
                              </span>
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 2: ITEMS (Explicit USE + BIND buttons, zero bloat copy)     */}
          {/* =============================================================== */}
          {tab === 'items' && (
            <div className="flex h-full flex-col overflow-hidden">
              <div className="mb-2.5 flex items-baseline justify-between border-b border-white/20 pb-1.5">
                <span className="kf-tall text-[28px] leading-none tracking-[0.08em] text-[#f4f7fa]">
                  ITEMS
                </span>
              </div>
              <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-2 content-start pr-1">
                {usableItems.length === 0 ? (
                  <div className="col-span-2 kf-tall py-12 text-center text-[26px] text-[#94a3b8]">
                    EMPTY
                  </div>
                ) : (
                  usableItems.map(({ entry, def }) => {
                    const isBound = hud.equipment.equippedQuickItemId === def.id;
                    return (
                      <div
                        key={def.id}
                        data-testid={`item-row-${def.id}`}
                        onMouseEnter={(e) => showItemTip(def, e, false)}
                        onMouseMove={(e) => showItemTip(def, e, false)}
                        onMouseLeave={() => setItemTip(null)}
                        className="kf-row flex items-center justify-between gap-2.5 bg-black/30 px-3 py-2"
                      >
                        <div className="flex flex-1 items-center gap-2.5 min-w-0">
                          <img
                            src={getItemIconUrl(def.id)}
                            alt={def.name}
                            className="h-9 w-9 shrink-0 object-contain pixel-canvas"
                          />
                          <div className="kf-tall text-[28px] leading-none uppercase truncate text-[#f4f7fa]">
                            {def.name}
                          </div>
                        </div>
                        <span className="kf-tall text-[25px] text-[#cbd5e1] shrink-0">
                          x{entry.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUseItem(def.id)}
                          className="kf-btn kf-tall px-3.5 py-1 text-[24px] leading-none uppercase cursor-pointer shrink-0"
                        >
                          USE
                        </button>
                        <button
                          type="button"
                          onClick={() => onBindQuickItem(isBound ? null : def.id)}
                          className={`kf-btn kf-tall px-3.5 py-1 text-[24px] leading-none uppercase cursor-pointer shrink-0 ${
                            isBound ? 'kf-btn-active' : ''
                          }`}
                        >
                          {isBound ? 'BOUND' : 'BIND'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 3: SPELLS (Explicit CAST + BIND + FORGET, zero prose bloat) */}
          {/* =============================================================== */}
          {tab === 'spells' && (
            <div className="flex h-full flex-col overflow-hidden">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/20 pb-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      clearTooltips();
                      setMagicView('memorized');
                    }}
                    className={`kf-btn kf-tall px-4 py-1 text-[27px] leading-none cursor-pointer ${
                      magicView === 'memorized' ? 'kf-btn-active' : ''
                    }`}
                  >
                    MEMORIZED ({hud.knownSpells.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearTooltips();
                      setMagicView('library');
                    }}
                    className={`kf-btn kf-tall px-4 py-1 text-[27px] leading-none cursor-pointer ${
                      magicView === 'library' ? 'kf-btn-active' : ''
                    }`}
                  >
                    SPELLBOOKS ({hud.spellLibrary.length})
                  </button>
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="kf-tall text-[27px] text-[#dbe4f0]">
                    MEMORY {usedSpellLevels}/{maxSpellLevels}
                  </span>
                </div>
              </div>

              <div
                onMouseEnter={(e) => showStatTip('charges', `${curCharges} / ${maxCharges}`, e)}
                onMouseMove={(e) => showStatTip('charges', `${curCharges} / ${maxCharges}`, e)}
                onMouseLeave={() => setStatTip(null)}
                className="mb-3 flex flex-wrap items-center gap-2 border border-white/20 bg-black/30 px-3 py-1.5 cursor-help"
              >
                <span className="kf-tall text-[25px] text-[#93c5fd] mr-1">CIRCLES</span>
                {ALL_SPELL_CIRCLES.map((c) => {
                  const mx = hud.maxSpellSlots[c] ?? 0;
                  if (mx <= 0) return null;
                  const cur = hud.spellSlots[c] ?? 0;
                  return (
                    <span
                      key={c}
                      className={`kf-tall border px-2.5 py-0.5 text-[24px] leading-none ${
                        cur > 0
                          ? 'border-[#93c5fd]/50 bg-[#1c2b48]/65 text-[#eef6ff]'
                          : 'border-white/15 bg-black/40 text-[#94a3b8]'
                      }`}
                    >
                      {CIRCLE_ROMAN[c]}: {cur}/{mx}
                    </span>
                  );
                })}
              </div>

              {magicView === 'memorized' ? (
                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                  {hud.knownSpells.length === 0 ? (
                    <div className="kf-tall py-12 text-center text-[28px] text-[#94a3b8]">
                      NONE
                    </div>
                  ) : (
                    hud.knownSpells.map((spellId) => {
                      const sp = SPELLS[spellId];
                      if (!sp) return null;
                      const failPct = Math.round(getSpellFailureRate(casterLike, spellId));
                      const slotsLeft = hud.spellSlots[sp.circle] ?? 0;
                      const maxSlots = hud.maxSpellSlots[sp.circle] ?? 0;
                      const isBound =
                        hud.equipment.equippedSpellId === spellId && !hud.equipment.equippedQuickItemId;
                      return (
                        <div
                          key={spellId}
                          data-testid={`spell-row-${spellId}`}
                          onMouseEnter={(e) => showSpellTip(sp, e, isBound)}
                          onMouseMove={(e) => showSpellTip(sp, e, isBound)}
                          onMouseLeave={() => setSpellTip(null)}
                          className="kf-row flex items-center justify-between gap-2.5 bg-black/30 px-3 py-2"
                        >
                          <div className="flex flex-1 items-center gap-2.5 min-w-0">
                            <img
                              src={getSpellIconUrl(spellId)}
                              alt={sp.name}
                              className="h-9 w-9 shrink-0 object-contain pixel-canvas"
                            />
                            <div className="kf-tall text-[28px] leading-none uppercase truncate text-[#f4f7fa]">
                              {sp.name}
                            </div>
                          </div>
                          <div className="kf-tall text-[24px] text-[#cbd5e1] shrink-0 flex items-center gap-3">
                            <span>C-{CIRCLE_ROMAN[sp.circle]} ({slotsLeft}/{maxSlots})</span>
                            <span className={failPct <= 15 ? 'text-[#86efac]' : failPct <= 40 ? 'text-[#fde047]' : 'text-[#f87171]'}>
                              {failPct}%
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onCastSpell(spellId)}
                            className="kf-btn kf-tall px-3.5 py-1 text-[24px] leading-none uppercase cursor-pointer shrink-0"
                          >
                            CAST
                          </button>
                          <button
                            type="button"
                            onClick={() => onEquipSpell(spellId)}
                            className={`kf-btn kf-tall px-3.5 py-1 text-[24px] leading-none uppercase cursor-pointer shrink-0 ${
                              isBound ? 'kf-btn-active' : ''
                            }`}
                          >
                            {isBound ? 'BOUND' : 'BIND'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                  {hud.spellLibrary.length === 0 ? (
                    <div className="kf-tall py-12 text-center text-[28px] text-[#94a3b8]">
                      NONE
                    </div>
                  ) : (
                    hud.spellLibrary.map((spellId) => {
                      const sp = SPELLS[spellId];
                      if (!sp) return null;
                      const known = hud.knownSpells.includes(spellId);
                      const unlocked = isSpellUnlockedBySkills(casterLike, spellId);
                      const canFit =
                        usedSpellLevels + sp.level <= maxSpellLevels &&
                        hud.knownSpells.length < MAX_MEMORIZED_SPELLS;
                      return (
                        <div
                          key={spellId}
                          onMouseEnter={(e) => showSpellTip(sp, e, known)}
                          onMouseMove={(e) => showSpellTip(sp, e, known)}
                          onMouseLeave={() => setSpellTip(null)}
                          className="kf-row flex items-center justify-between gap-3 bg-black/30 px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <img
                              src={getSpellIconUrl(spellId)}
                              alt={sp.name}
                              className="h-9 w-9 shrink-0 object-contain pixel-canvas"
                            />
                            <div className="kf-tall text-[28px] leading-none uppercase truncate text-[#f4f7fa]">
                              {sp.name}
                            </div>
                          </div>
                          <span className="kf-tall text-[24px] text-[#cbd5e1] shrink-0">
                            C-{CIRCLE_ROMAN[sp.circle]} · MEM {sp.level}
                          </span>
                          <button
                            type="button"
                            disabled={known || !unlocked || !canFit}
                            onClick={() => onMemorizeSpell(spellId)}
                            className={`kf-btn kf-tall px-4 py-1 text-[24px] leading-none uppercase cursor-pointer shrink-0 ${
                              known ? 'kf-btn-active' : ''
                            } disabled:opacity-45`}
                          >
                            {known ? 'KNOWN' : unlocked ? 'MEMORIZE' : 'LOCKED'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 4: SKILLS                                                   */}
          {/* =============================================================== */}
          {tab === 'skills' && (
            <div className="flex h-full flex-col overflow-hidden">
              <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2 border-b border-white/20 pb-1.5">
                <span className="kf-tall text-[31px] leading-none tracking-[0.08em] text-[#f4f7fa]">
                  SKILLS
                </span>
                <span className="kf-tall text-[24px] text-[#cbd5e1]">
                  - OFF · + TRAIN · * FOCUS
                </span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                {SKILL_CATEGORIES.map((category) => (
                  <section key={category.id} data-testid={`skill-category-${category.id}`}>
                    <div
                      className="kf-tall mb-1.5 border-b border-white/20 pb-0.5 text-[24px] leading-none tracking-[0.08em] uppercase"
                      style={{ color: category.color }}
                    >
                      {category.label}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                      {category.skills.map((skillId) => {
                        const spec = SKILL_SPECS[skillId];
                        const st = hud.skills[skillId];
                        const mode = st?.mode ?? 'off';
                        const lvl = (st?.level ?? 0).toFixed(1);
                        const modeBadge = mode === 'focus' ? '*' : mode === 'train' ? '+' : '-';
                        return (
                          <button
                            key={spec.id}
                            type="button"
                            onMouseEnter={(e) => showSkillTip(spec.id, e)}
                            onMouseMove={(e) => showSkillTip(spec.id, e)}
                            onMouseLeave={() => setStatTip(null)}
                            onClick={() => onCycleSkillMode(spec.id)}
                            className={`flex items-center justify-between px-3 py-2 text-left cursor-pointer ${
                              mode !== 'off' ? 'kf-row-selected' : 'kf-row bg-black/25'
                            }`}
                          >
                            <span className="kf-tall text-[26px] leading-none uppercase truncate">
                              <span
                                className={
                                  mode === 'focus'
                                    ? 'text-[#f8fafc]'
                                    : mode === 'train'
                                      ? 'text-[#86efac]'
                                      : 'text-[#64748b]'
                                }
                              >
                                {modeBadge}
                              </span>{' '}
                              {spec.name}
                            </span>
                            <span className="kf-tall text-[26px] leading-none tabular-nums text-[#e2e8f0]">
                              {lvl}/{MAX_SKILL_LEVEL}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 5: MAP (Embedded LOCAL & WORLD maps inside [C])             */}
          {/* =============================================================== */}
          {tab === 'map' && (
            <div className="flex h-full flex-col overflow-hidden">
              <div className="mb-2 flex items-center gap-2 border-b border-white/20 pb-2">
                <button
                  type="button"
                  data-testid="map-mode-local"
                  onClick={() => setMapMode('local')}
                  className={`kf-btn kf-tall px-5 py-1 text-[27px] leading-none uppercase cursor-pointer ${
                    mapMode === 'local' ? 'kf-btn-active' : ''
                  }`}
                >
                  LOCAL
                </button>
                <button
                  type="button"
                  data-testid="map-mode-world"
                  onClick={() => setMapMode('world')}
                  className={`kf-btn kf-tall px-5 py-1 text-[27px] leading-none uppercase cursor-pointer ${
                    mapMode === 'world' ? 'kf-btn-active' : ''
                  }`}
                >
                  WORLD
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                {mapMode === 'local' ? (
                  <LocalMapPanel snapshot={automap} active={open && tab === 'map' && mapMode === 'local'} />
                ) : (
                  <WorldMapPanel
                    hud={hud}
                    onTravelToSettlement={onTravelToSettlement}
                    onEnterQuestDungeon={onEnterQuestDungeon}
                    onTravelToQuestGiver={onTravelToQuestGiver}
                    onReturnToCurrentTown={onReturnToCurrentTown}
                  />
                )}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 5: FAITH & ACTIVE DEITY                                     */}
          {/* =============================================================== */}
          {tab === 'faith' && (
            <div
              data-testid="faith-tab-panel"
              className="flex h-full flex-col gap-4 overflow-y-auto pr-1"
            >
              {activeGod ? (
                <>
                  <div className="border border-white/25 bg-black/35 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/20 pb-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={getGodIconUrl(activeGod.id)}
                          alt={activeGod.name}
                          className="h-14 w-14 shrink-0 object-contain pixel-canvas border border-white/20 bg-black/40 p-1"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-2.5">
                            <span
                              className="kf-tall text-[38px] leading-none uppercase kf-text-shadow"
                              style={{ color: activeGod.color }}
                            >
                              {activeGod.name}
                            </span>
                            <span className="kf-pixel text-lg uppercase text-[#cbd5e1]">
                              {activeGod.title}
                            </span>
                            {activeGod.forbidsSpells && (
                              <span className="kf-pixel px-2 py-0.5 text-sm uppercase bg-[#2a1519] border border-[#ef4444]/60 text-[#fca5a5]">
                                NO SPELLS
                              </span>
                            )}
                          </div>
                          <div className="kf-pixel text-base text-[#9fb0c4] mt-0.5">
                            PIETY SOURCE: {activeGod.pietySourceText}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="kf-tall text-[30px] leading-none text-[#facc15] kf-text-shadow">
                          {'★'.repeat(hud.pietyStars)}
                          {'☆'.repeat(Math.max(0, 6 - hud.pietyStars))}
                        </div>
                        <div className="kf-pixel text-sm uppercase text-[#cbd5e1] mt-1">
                          PIETY {Math.round(hud.piety)} / 200 ({hud.pietyStars}★)
                        </div>
                      </div>
                    </div>

                    <div className="p-3 bg-[#151a22] border border-white/20 kf-pixel text-lg text-[#e6edf5] leading-snug">
                      <span className="text-[#facc15] uppercase mr-2">PASSIVE BLESSING:</span>
                      {activeGod.passiveText}
                    </div>
                  </div>

                  <div>
                    <div className="kf-tall border-b border-white/20 pb-1 text-[28px] tracking-[0.08em] text-[#f4f7fa]">
                      DIVINE POWERS &amp; MIRACLES
                    </div>
                    <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {activeGod.abilities.map((ab) => {
                        const unlocked = hud.pietyStars >= ab.minStars;
                        return (
                          <div
                            key={ab.id}
                            className={`p-3 border ${
                              unlocked
                                ? 'border-[#86efac]/50 bg-[#14201a]/80'
                                : 'border-white/15 bg-black/30 opacity-80'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="kf-tall text-[26px] leading-none text-[#f8fafc] uppercase">
                                {ab.name}
                              </span>
                              <span
                                className={`kf-pixel text-sm uppercase px-2 py-0.5 border ${
                                  unlocked
                                    ? 'border-[#86efac]/60 text-[#86efac] bg-[#163022]'
                                    : 'border-white/20 text-[#94a3b8] bg-black/40'
                                }`}
                              >
                                {unlocked ? `ACTIVE · ${ab.minStars}★` : `REQUIRES ${ab.minStars}★`}
                              </span>
                            </div>
                            <p className="kf-pixel text-base text-[#cbd5e1] mt-1.5 leading-snug">
                              {ab.description}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center">
                  <div className="border border-white/25 bg-black/35 px-8 py-6 text-center">
                    <div className="kf-tall text-[32px] leading-none text-[#dce4ee]">
                      No deity currently sworn
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 6: JOURNAL                                                  */}
          {/* =============================================================== */}
          {tab === 'journal' && (
            <div className="flex h-full flex-col gap-5 overflow-y-auto pr-1">
              <div>
                <div className="kf-tall border-b border-white/20 pb-1 text-[30px] tracking-[0.08em] text-[#f4f7fa]">
                  CONTRACTS ({hud.activeQuests.length})
                </div>
                {hud.activeQuests.length === 0 ? (
                  <div className="kf-tall mt-2 text-[26px] text-[#94a3b8]">NONE</div>
                ) : (
                  <div className="mt-2.5 space-y-2">
                    {hud.activeQuests.map((q) => (
                      <div key={q.id} className="border border-white/25 bg-black/30 px-3.5 py-2.5">
                        <div className="kf-tall flex items-center justify-between text-[28px] leading-none text-[#f8fafc]">
                          <span>{q.title.toUpperCase()}</span>
                          <span className={q.status === 'readyToTurnIn' ? 'text-[#86efac]' : 'text-[#cbd5e1]'}>
                            {q.status === 'readyToTurnIn' ? 'DONE' : 'ACTIVE'}
                          </span>
                        </div>
                        <div className="kf-pixel mt-1 text-[17px] text-[#cbd5e1]">{q.summary}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {hud.mutations && hud.mutations.length > 0 && (
                <div>
                  <div className="kf-tall border-b border-white/20 pb-1 text-[26px] tracking-[0.08em] text-[#f4f7fa]">
                    MUTATIONS
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {hud.mutations.map((m) => (
                      <span
                        key={m.id}
                        className="kf-tall border border-white/30 bg-black/35 px-3 py-1 text-[22px] text-[#e9d5ff]"
                      >
                        {(MUTATIONS[m.id]?.name ?? m.id).toUpperCase()} {m.rank > 1 ? `x${m.rank}` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 7: SYSTEM (Embedded Audio & Keys / Reference inside [C])    */}
          {/* =============================================================== */}
          {tab === 'system' && (
            <SystemPanel
              hud={hud}
              onToggleMute={onToggleMute}
              onSetMasterVolume={onSetMasterVolume}
              onSetMusicVolume={onSetMusicVolume}
              onSetSfxVolume={onSetSfxVolume}
              onSaveAndQuit={onSaveAndQuit}
            />
          )}
        </div>
      </div>

      <ItemTooltip tooltip={itemTip} hud={hud} />
      <SpellTooltip tooltip={spellTip} hud={hud} />
      <StatTooltip tooltip={statTip} />
    </div>
  );
};
