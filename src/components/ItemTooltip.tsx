import React from 'react';
import {
  ARMOUR_EGO_META,
  CIRCLE_ROMAN,
  RARITY_META,
  SKILL_SPECS,
  SPELLS,
  TALISMAN_FORM_META,
  WEAPON_BRAND_META,
  getItemDef,
  getItemRarity,
} from '../game/content';
import { getItemIconUrl } from '../game/icons';
import {
  MAX_ENCHANT_LEVEL,
  getArmourEncumbranceProfile,
  getItemEquipSlotKey,
  getMeldedSlotsForForm,
  getShieldPenaltyProfile,
  getSlotRestriction,
  getSpellFailureRate,
  getTalismanSkillProfile,
  getTomeSpellIds,
  getWeaponAttackProfile,
  getWeaponBaseTiming,
} from '../game/simulation';
import type { EquipSlotKey, HudSnapshot, ItemDef, PlayerEquipment } from '../game/types';

export function isItemEquipped(equipment: PlayerEquipment, itemId: string): boolean {
  return (
    equipment.weaponId === itemId ||
    equipment.shieldId === itemId ||
    equipment.headId === itemId ||
    equipment.bodyId === itemId ||
    equipment.legsId === itemId ||
    equipment.cloakId === itemId ||
    equipment.glovesId === itemId ||
    equipment.bootsId === itemId ||
    equipment.ringId === itemId ||
    equipment.ring2Id === itemId ||
    equipment.amuletId === itemId ||
    equipment.talismanId === itemId
  );
}

export function getEquippedSlotLabel(equipment: PlayerEquipment, itemId: string): string | null {
  if (equipment.weaponId === itemId) return 'WEAPON';
  if (equipment.shieldId === itemId) return 'SHIELD';
  if (equipment.headId === itemId) return 'HEAD';
  if (equipment.bodyId === itemId) return 'CHEST';
  if (equipment.legsId === itemId) return 'LEGS';
  if (equipment.cloakId === itemId) return 'CLOAK';
  if (equipment.glovesId === itemId) return 'GLOVES';
  if (equipment.bootsId === itemId) return 'BOOTS';
  if (equipment.ringId === itemId) return 'RING L';
  if (equipment.ring2Id === itemId) return 'RING R';
  if (equipment.amuletId === itemId) return 'AMULET';
  if (equipment.talismanId === itemId) return 'TALISMAN';
  return null;
}

const MELDED_SLOT_NAME: Record<EquipSlotKey, string> = {
  weaponId: 'Weapon',
  shieldId: 'Shield',
  headId: 'Head',
  bodyId: 'Chest',
  legsId: 'Legs',
  cloakId: 'Cloak',
  glovesId: 'Gloves',
  bootsId: 'Boots',
  ringId: 'Ring L',
  ring2Id: 'Ring R',
  amuletId: 'Amulet',
  talismanId: 'Talisman',
};

const CONSUMABLE_EFFECT_TAG: Record<string, string> = {
  potionHeal: 'RESTORE HP · CURE POISON',
  potionCuring: 'CURE STATUS · RESTORE HP',
  potionHaste: '+HASTE (TEMP)',
  potionMight: '+MIGHT MELEE DMG (TEMP)',
  potionAgility: '+EVASION & DEX (TEMP)',
  potionBrilliance: '+SPELL PWR & -FAIL (TEMP)',
  potionResistance: '+rF +rC +rE +rP (TEMP)',
  potionInvisibility: 'INVISIBLE (TEMP)',
  potionBerserk: 'BERSERK · +HP +DMG +SPD',
  potionMagic: 'RESTORE SPELL CHARGES',
  potionExperience: '+EXPERIENCE',
  potionMutation: 'RANDOM MUTATION',
  scrollTeleport: 'TELEPORT RANDOM TILE',
  scrollBlink: 'SHORT BLINK',
  scrollMapping: 'REVEAL FLOOR MAP',
  scrollFear: 'FEAR NEARBY FOES',
  scrollFog: 'OBSCURE SIGHTLINES',
  scrollSummoning: 'SUMMON ALLY',
  scrollEnchantWeapon: '+1 WEAPON ENCHANT',
  scrollEnchantArmour: '+1 ARMOR ENCHANT',
  scrollAcquirement: 'CONJURE RARE ITEM',
  scrollAmnesia: 'FORGET 1 SPELL',
  scrollSilence: 'SILENCE NEARBY CASTERS',
  scrollVulnerability: 'HALVE ENEMY WILLPOWER',
  scrollTorment: 'HALVE ALL LIVING HP',
  scrollImmolation: 'BLAST NEARBY FOES',
  wandFlame: 'FIRE BOLT',
  wandIceblast: 'ICE BLAST (AOE)',
  wandAcid: 'ACID BOLT · CORRODE',
  wandPolymorph: 'POLYMORPH FOE',
  wandCharming: 'CHARM FOE',
  wandParalysis: 'PARALYZE FOE',
  wandDigging: 'CARVE STONE WALLS',
  wandMindburst: 'MENTAL BLAST',
  wandRoots: 'SNARE FOES IN ROOTS',
  wandWarping: 'BLINK TARGET AWAY',
  dartPoison: 'THROW · POISON',
  dartCurare: 'THROW · SLOW + VENOM',
  dartAtropa: 'THROW · BLIND',
  dartDatura: 'THROW · FRENZY',
  javelin: 'THROW · PIERCING',
  boomerang: 'THROW · RETURNS',
  largeRock: 'THROW · HEAVY IMPACT',
};

export interface HoverTooltipState {
  item: ItemDef;
  x: number;
  y: number;
  priceLabel?: string;
  equipped?: boolean;
}

interface ItemTooltipProps {
  tooltip: HoverTooltipState | null;
  hud?: HudSnapshot;
}

function getSlotLabel(def: ItemDef): string {
  if (def.category === 'weapon') {
    const cls = def.weaponClass ? def.weaponClass.toUpperCase() : 'WEAPON';
    return `${def.twoHanded ? '2H ' : ''}${cls}`;
  }
  if (def.category === 'armour') {
    if (def.armourSlot === 'body') return 'CHEST';
    if (def.armourSlot === 'legs') return 'LEGS';
    return (def.armourSlot ?? 'ARMOR').toUpperCase();
  }
  if (def.category === 'tome') {
    const count = getTomeSpellIds(def).length;
    return count > 1 ? `SPELLBOOK (${count})` : 'GRIMOIRE';
  }
  if (def.category === 'talisman') return 'TALISMAN';
  if (def.category === 'evocable') return 'EVOCABLE';
  return def.category.toUpperCase();
}

function formatResPips(label: string, pips: number): string {
  if (pips < 0) return `${label}-`;
  return `${label}${'+'.repeat(Math.min(3, pips))}`;
}

export const ItemTooltip: React.FC<ItemTooltipProps> = ({ tooltip, hud }) => {
  if (!tooltip) return null;
  const { item, x, y, priceLabel } = tooltip;
  const rarity = getItemRarity(item);
  const meta = RARITY_META[rarity];
  const equipped = tooltip.equipped ?? (hud ? isItemEquipped(hud.equipment, item.id) : false);
  const equippedSlot = hud ? getEquippedSlotLabel(hud.equipment, item.id) : null;
  const tomeSpellIds = item.category === 'tome' ? getTomeSpellIds(item) : [];
  const tomeSpells = tomeSpellIds
    .map((id) => SPELLS[id])
    .filter((sp): sp is (typeof SPELLS)[keyof typeof SPELLS] => Boolean(sp));

  const itemSlotKey = getItemEquipSlotKey(item);
  const slotRestriction =
    hud && itemSlotKey ? getSlotRestriction(hud, itemSlotKey, getItemDef) : null;
  const weaponTiming = item.category === 'weapon' ? getWeaponBaseTiming(item) : null;
  const weaponProfile =
    hud && item.category === 'weapon' ? getWeaponAttackProfile(hud, item, getItemDef) : null;
  const armourProfile =
    hud &&
    item.category === 'armour' &&
    (item.armourSlot === 'body' || item.armourSlot === 'legs') &&
    (item.encumbrance ?? 0) > 0
      ? item.armourSlot === 'body'
        ? getArmourEncumbranceProfile(hud, getItemDef, item, null)
        : getArmourEncumbranceProfile(hud, getItemDef, null, item)
      : null;
  const shieldProfile =
    hud && item.category === 'armour' && item.armourSlot === 'shield' && (item.encumbrance ?? 0) > 0
      ? getShieldPenaltyProfile(hud, getItemDef, item)
      : null;
  const talismanMeldedSlots =
    item.category === 'talisman' && item.talismanForm
      ? getMeldedSlotsForForm(item.talismanForm)
      : [];
  const talismanProfile =
    item.category === 'talisman' && item.talismanForm && hud
      ? getTalismanSkillProfile(hud, item.talismanForm)
      : null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const tipW = 390;
  const tipH = tomeSpells.length > 1 ? 390 : 280;
  const left = Math.max(12, Math.min(vw - tipW - 12, x + 16));
  const top = Math.max(12, Math.min(vh - tipH - 12, y - 14));

  const statLines: { label: string; value: string; color?: string }[] = [];
  if (item.damage) {
    const enchBonus =
      hud && hud.equipment.weaponId === item.id && hud.stats.weaponEnchant > 0
        ? ` +${hud.stats.weaponEnchant}/${MAX_ENCHANT_LEVEL}`
        : '';
    statLines.push({ label: 'DMG', value: `${item.damage}${enchBonus}`, color: '#f1f5f9' });
  }
  if (item.weaponBrand && WEAPON_BRAND_META[item.weaponBrand]) {
    const b = WEAPON_BRAND_META[item.weaponBrand];
    statLines.push({ label: 'BRAND', value: b.label.toUpperCase(), color: b.color });
  } else if (item.element && item.element !== 'iron') {
    statLines.push({ label: 'BRAND', value: item.element.toUpperCase(), color: '#fb923c' });
  }
  if (item.armourEgo && ARMOUR_EGO_META[item.armourEgo]) {
    const e = ARMOUR_EGO_META[item.armourEgo];
    statLines.push({ label: 'EGO', value: e.label.toUpperCase(), color: e.color });
  }
  if (item.talismanForm && TALISMAN_FORM_META[item.talismanForm]) {
    const f = TALISMAN_FORM_META[item.talismanForm];
    statLines.push({ label: 'FORM', value: f.name.toUpperCase(), color: f.color });
    if (f.slayBonus) {
      statLines.push({ label: 'SLAY', value: `+${f.slayBonus}`, color: '#cbd5e1' });
    }
  }
  if (item.stabMult) statLines.push({ label: 'STAB', value: `${item.stabMult.toFixed(1)}×`, color: '#86efac' });
  if (item.armourPierce) statLines.push({ label: 'PIERCE', value: `${Math.round(item.armourPierce * 100)}%`, color: '#e2e8f0' });
  if (item.cleave) statLines.push({ label: 'ARC', value: 'CLEAVE', color: '#fb923c' });
  if (item.ranged) statLines.push({ label: 'AMMO', value: `${item.ammoCost ?? 1}/SHOT`, color: '#9de6a8' });
  if (item.ammoGrant) statLines.push({ label: 'QUIVER', value: `+${item.ammoGrant}`, color: '#9de6a8' });
  if (item.acBonus) statLines.push({ label: 'AC', value: `+${item.acBonus}`, color: '#f1f5f9' });
  if (item.gdr) statLines.push({ label: 'GDR', value: `${item.gdr}%`, color: '#cbd5e1' });
  if (item.encumbrance && item.encumbrance > 0) {
    statLines.push({
      label: 'ER',
      value: `${item.encumbrance}`,
      color: item.encumbrance >= 10 ? '#f87171' : item.encumbrance >= 6 ? '#fb923c' : '#cbd5e1',
    });
  }
  if (item.evBonus) {
    statLines.push({
      label: 'EV',
      value: item.evBonus > 0 ? `+${item.evBonus}` : `${item.evBonus}`,
      color: item.evBonus > 0 ? '#60a5fa' : '#f87171',
    });
  }
  if (item.shBonus) statLines.push({ label: 'SH', value: `+${item.shBonus}`, color: '#cbd5e1' });
  if (item.mrBonus) statLines.push({ label: 'MR', value: `+${item.mrBonus}`, color: '#c084fc' });
  if (item.slayBonus) {
    statLines.push({
      label: 'SLAY',
      value: item.slayBonus > 0 ? `+${item.slayBonus}` : `${item.slayBonus}`,
      color: item.slayBonus > 0 ? '#e2e8f0' : '#f87171',
    });
  }
  if (item.strBonus) statLines.push({ label: 'STR', value: `${item.strBonus > 0 ? '+' : ''}${item.strBonus}`, color: item.strBonus > 0 ? '#e2e8f0' : '#f87171' });
  if (item.dexBonus) statLines.push({ label: 'DEX', value: `${item.dexBonus > 0 ? '+' : ''}${item.dexBonus}`, color: item.dexBonus > 0 ? '#86efac' : '#f87171' });
  if (item.intBonus) statLines.push({ label: 'INT', value: `${item.intBonus > 0 ? '+' : ''}${item.intBonus}`, color: item.intBonus > 0 ? '#7dd3fc' : '#f87171' });
  if (item.hpBonus) statLines.push({ label: 'HP', value: `+${item.hpBonus}`, color: '#f87171' });
  if (item.speedBonus) statLines.push({ label: 'SPD', value: `+${item.speedBonus.toFixed(2)}`, color: '#86efac' });
  if (item.jumpBonus) statLines.push({ label: 'JUMP', value: `+${item.jumpBonus.toFixed(1)}`, color: '#7dd3fc' });
  if (item.spellPowerBonus) statLines.push({ label: 'PWR', value: `+${item.spellPowerBonus}%`, color: '#c084fc' });
  if (item.enhancesSchool) statLines.push({ label: 'SCHOOL', value: `+25% ${SKILL_SPECS[item.enhancesSchool].shortLabel.toUpperCase()}`, color: '#c084fc' });
  if (item.fireRes) statLines.push({ label: 'FIRE', value: formatResPips('rF', item.fireRes), color: item.fireRes > 0 ? '#fb923c' : '#f87171' });
  if (item.coldRes) statLines.push({ label: 'COLD', value: formatResPips('rC', item.coldRes), color: item.coldRes > 0 ? '#60a5fa' : '#f87171' });
  if (item.negRes) statLines.push({ label: 'NEG', value: formatResPips('rN', item.negRes), color: '#c084fc' });
  if (item.poisonResist) statLines.push({ label: 'POIS', value: 'rP+', color: '#4ade80' });
  if (item.elecRes) statLines.push({ label: 'ELEC', value: 'rE+', color: '#fde047' });
  if (item.corrRes) statLines.push({ label: 'CORR', value: 'rCorr+', color: '#a3e635' });
  if (item.reflectChance) statLines.push({ label: 'REFLECT', value: `${Math.round(item.reflectChance * 100)}%`, color: '#38bdf8' });
  if (item.regenBonus) statLines.push({ label: 'REGEN', value: `+${item.regenBonus.toFixed(1)}/s`, color: '#4ade80' });
  if (item.clarity) statLines.push({ label: 'MIND', value: 'CLARITY', color: '#93c5fd' });
  if (item.faithBonus) statLines.push({ label: 'PIETY', value: '+35%', color: '#e2e8f0' });
  if (item.spiritShield) statLines.push({ label: 'WARD', value: 'SPIRIT', color: '#c084fc' });
  if (item.acrobatBonus) statLines.push({ label: 'MOVE', value: '+12 EV', color: '#86efac' });
  if (item.spellFailReduction) statLines.push({ label: 'FAIL', value: `-${item.spellFailReduction}%`, color: '#c084fc' });
  if (item.bonusSpellSlots) statLines.push({ label: 'CHARGES', value: `+${item.bonusSpellSlots}/C`, color: '#7dd3fc' });
  if (item.harm) statLines.push({ label: 'HARM', value: '+25% / +15%', color: '#f87171' });
  if (item.category === 'evocable' && item.evocableMaxCharges) {
    const cur = hud?.evocableCharges?.[item.id] ?? item.evocableMaxCharges;
    statLines.push({ label: 'CHARGES', value: `${cur}/${item.evocableMaxCharges}`, color: '#7dd3fc' });
  }

  // Concise mechanical effect line for consumables/wands/scrolls/evocables (zero flavor prose)
  const effectLine =
    CONSUMABLE_EFFECT_TAG[item.id] ??
    (statLines.length === 0 && tomeSpells.length === 0
      ? item.description.split(/[.!]/)[0]?.trim()
      : null);

  return (
    <div
      data-testid="item-hover-tooltip"
      className="fixed z-[90] pointer-events-none w-[390px] p-3.5 border-2 shadow-2xl"
      style={{
        left,
        top,
        background: 'rgba(18, 22, 28, 0.96)',
        borderColor: slotRestriction?.locked
          ? '#ef4444'
          : item.isArtifact
            ? '#cbd5e1'
            : meta.borderColor,
        boxShadow: '0 8px 24px rgba(0,0,0,0.9)',
      }}
    >
      {/* Header */}
      <div className="flex items-start gap-2.5 pb-2 border-b border-white/20">
        <img
          src={getItemIconUrl(item.id)}
          alt={item.name}
          className="w-12 h-12 shrink-0 object-contain pixel-canvas bg-black/50 p-1 border"
          style={{ borderColor: item.isArtifact ? '#cbd5e1' : meta.borderColor }}
        />
        <div className="min-w-0 flex-1">
          <div
            className="kf-tall text-[32px] leading-none tracking-[0.06em]"
            style={{ color: item.isArtifact ? '#f8fafc' : meta.color }}
          >
            {item.name}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 mt-1 kf-tall text-[22px] leading-none tracking-wider uppercase">
            {item.isArtifact && (
              <span className="px-1.5 py-0.5 bg-[#2a313c] text-[#f8fafc] border border-[#94a3b8]">
                ARTIFACT
              </span>
            )}
            <span style={{ color: meta.color }}>{meta.label}</span>
            <span className="text-[#64748b]">·</span>
            <span className="text-[#dce4ee]">{getSlotLabel(item)}</span>
            {equipped && (
              <span className="px-1.5 py-0.5 bg-[#1e3526] text-[#9de6a8] border border-[#4ade80]">
                {equippedSlot ?? 'EQUIPPED'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Stat Grid */}
      {statLines.length > 0 && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 py-2 border-b border-white/15 kf-tall text-[25px] leading-tight">
          {statLines.map((st) => (
            <div key={st.label} className="flex items-center justify-between gap-1">
              <span className="text-[#94a3b8]">{st.label}</span>
              <span style={{ color: st.color ?? '#f5f8fa' }}>{st.value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Terse mechanical effect for potions/scrolls/wands */}
      {effectLine && (
        <div className="mt-2 kf-tall text-[25px] leading-tight uppercase text-[#dce4ee]">
          {effectLine}
        </div>
      )}

      {/* Slot Lock / Meld */}
      {slotRestriction && (
        <div
          className={`mt-2 px-2.5 py-1.5 border kf-tall text-[20px] leading-tight uppercase ${
            slotRestriction.locked
              ? 'bg-[#2a1216] border-[#ef4444] text-[#fecaca]'
              : 'bg-[#21152c] border-[#a855f7] text-[#e9d5ff]'
          }`}
        >
          {slotRestriction.locked ? `LOCKED · ${slotRestriction.shortTag}` : 'MELDED BY FORM'}
        </div>
      )}

      {/* Weapon Delay (minimal 1-line) */}
      {weaponProfile ? (
        <div className="mt-2 px-2.5 py-1.5 bg-[#141820] border border-[#3e4856] kf-tall text-[20px] leading-tight">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#94a3b8]">{item.ranged ? 'SHOT' : 'SWING'}</span>
            <span
              style={{
                color:
                  weaponProfile.severity === 'severe'
                    ? '#f87171'
                    : weaponProfile.severity === 'heavy'
                      ? '#fb923c'
                      : weaponProfile.severity === 'mild'
                        ? '#fde047'
                        : '#86efac',
              }}
            >
              {weaponProfile.effectiveDelaySec.toFixed(2)}s (MIN {weaponProfile.minDelaySec.toFixed(2)}s)
            </span>
          </div>
          {!weaponProfile.atMinDelay && (
            <div className="kf-pixel text-[13px] text-[#94a3b8] mt-0.5">
              {weaponProfile.skillLabel.toUpperCase()} {weaponProfile.currentSkill.toFixed(1)}/{weaponProfile.minDelaySkill}
              {weaponProfile.armourDelaySec > 0 ? ` · +${weaponProfile.armourDelaySec.toFixed(2)}s ER` : ''}
              {weaponProfile.shieldDelaySec > 0 ? ` · +${weaponProfile.shieldDelaySec.toFixed(2)}s SH` : ''}
            </div>
          )}
        </div>
      ) : weaponTiming ? (
        <div className="mt-2 px-2.5 py-1 bg-[#141820] border border-[#3e4856] kf-tall text-[20px] text-[#cbd5e1]">
          DELAY {weaponTiming.baseDelaySec.toFixed(2)}s → {weaponTiming.minDelaySec.toFixed(2)}s (SKL {weaponTiming.minDelaySkill})
        </div>
      ) : null}

      {/* Armour Encumbrance (minimal) */}
      {armourProfile && (
        <div className="mt-2 px-2.5 py-1.5 bg-[#141820] border border-[#3e4856] kf-tall text-[20px] leading-tight">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#94a3b8]">BURDEN</span>
            <span className={armourProfile.effectiveEr <= 0.5 ? 'text-[#86efac]' : 'text-[#fca5a5]'}>
              {armourProfile.effectiveEr <= 0.5
                ? `ER ${armourProfile.er} OFFSET`
                : `-${armourProfile.evPenalty} EV · +${armourProfile.spellFailPenalty}% FAIL`}
            </span>
          </div>
        </div>
      )}

      {/* Shield Weight (minimal) */}
      {shieldProfile && (
        <div className="mt-2 px-2.5 py-1.5 bg-[#141820] border border-[#3e4856] kf-tall text-[20px] leading-tight">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#94a3b8]">SHIELD {shieldProfile.shieldsSkill.toFixed(1)}/{shieldProfile.skillToOffset}</span>
            <span className={shieldProfile.effectiveEr <= 0.4 ? 'text-[#86efac]' : 'text-[#fdba74]'}>
              {shieldProfile.effectiveEr <= 0.4
                ? 'OFFSET'
                : `-${shieldProfile.evPenalty} EV · +${shieldProfile.spellFailPenalty}% FAIL`}
            </span>
          </div>
        </div>
      )}

      {/* Talisman Scaling & Meld (minimal) */}
      {item.category === 'talisman' && item.talismanForm && (
        <div className="mt-2 px-2.5 py-1.5 bg-[#191624] border border-[#5b4d78] kf-tall text-[20px] leading-tight text-[#e2d8f8]">
          {talismanProfile && (
            <div className="flex items-center justify-between gap-2">
              <span>SHIFT {talismanProfile.shapeshiftSkill.toFixed(1)}/{talismanProfile.minSkill}</span>
              <span className={talismanProfile.hpPenaltyPct > 0 ? 'text-[#f87171]' : 'text-[#86efac]'}>
                {talismanProfile.hpPenaltyPct > 0
                  ? `-${Math.round(talismanProfile.hpPenaltyPct * 100)}% HP`
                  : `${Math.round(talismanProfile.scaleFactor * 100)}% PWR`}
              </span>
            </div>
          )}
          {talismanMeldedSlots.length > 0 && (
            <div className="kf-pixel text-[13px] text-[#cbd5e1] mt-0.5">
              MELDS: {talismanMeldedSlots.map((s) => MELDED_SLOT_NAME[s]).join(', ')}
            </div>
          )}
        </div>
      )}

      {/* Spellbook Spells (minimal, no prose) */}
      {tomeSpells.length > 0 && (
        <div className="pt-2 space-y-1">
          {tomeSpells.map((sp) => {
            const known = Boolean(hud?.knownSpells.includes(sp.id));
            const failPct = hud ? getSpellFailureRate(hud, sp.id) : null;
            const schools = sp.schools
              .map((s) => SKILL_SPECS[s].shortLabel.toUpperCase())
              .join('/');
            return (
              <div
                key={sp.id}
                className="bg-black/40 px-2 py-1 border border-white/15"
              >
                <div className="flex items-center justify-between gap-1.5 kf-tall text-[21px] leading-none">
                  <span className="text-[#f5f8fa] truncate">{sp.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[#9ad0f5]">C-{CIRCLE_ROMAN[sp.circle]}</span>
                    <span className="text-[#94a3b8]">{schools}</span>
                    {failPct !== null && (
                      <span className={failPct <= 15 ? 'text-[#86efac]' : failPct <= 40 ? 'text-[#fde047]' : 'text-[#f87171]'}>
                        {failPct}%
                      </span>
                    )}
                    <span className={known ? 'text-[#86efac]' : 'text-[#cbd5e1]'}>
                      {known ? 'KNOWN' : 'NEW'}
                    </span>
                  </div>
                </div>
                {sp.deliveryTag && (
                  <div className="kf-pixel text-[13px] uppercase text-[#cbd5e1] truncate mt-0.5">
                    {sp.deliveryTag}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {priceLabel && (
        <div className="mt-2 pt-1.5 border-t border-white/15 kf-tall text-[23px] uppercase text-[#e2e8f0]">
          {priceLabel}
        </div>
      )}
    </div>
  );
};
