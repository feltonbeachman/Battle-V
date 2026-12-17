import React from 'react';
import { CIRCLE_ROMAN, SKILL_SPECS } from '../game/content';
import { getSpellIconUrl } from '../game/icons';
import {
  getSpellFailureRate,
  getSpellSchoolPower,
  isSpellUnlockedBySkills,
} from '../game/simulation';
import type { HudSnapshot, SpellDef } from '../game/types';

export interface SpellTooltipState {
  spell: SpellDef;
  x: number;
  y: number;
  equipped?: boolean;
}

interface SpellTooltipProps {
  tooltip: SpellTooltipState | null;
  hud?: HudSnapshot;
}

const ROLE_META: Record<SpellDef['role'], { label: string; color: string; border: string }> = {
  attack: { label: 'ATTACK', color: '#fb923c', border: '#7c4e38' },
  hex: { label: 'HEX', color: '#d8b4fe', border: '#6c4d8a' },
  buff: { label: 'BUFF', color: '#86efac', border: '#3f7350' },
  utility: { label: 'UTILITY', color: '#7dd3fc', border: '#3e6485' },
};

export const SpellTooltip: React.FC<SpellTooltipProps> = ({ tooltip, hud }) => {
  if (!tooltip) return null;
  const { spell, x, y, equipped } = tooltip;
  const roleMeta = ROLE_META[spell.role];

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const tipW = 380;
  const tipH = 300;
  const left = Math.max(12, Math.min(vw - tipW - 12, x + 16));
  const top = Math.max(12, Math.min(vh - tipH - 12, y - 14));

  const isForbiddenByGod = hud?.godId === 'trog';
  const unlocked = hud ? isSpellUnlockedBySkills(hud, spell.id) : true;
  const failPct = hud ? getSpellFailureRate(hud, spell.id) : null;
  const schoolPower = hud ? getSpellSchoolPower(hud, spell.id) : null;
  const curCharges = hud ? hud.spellSlots[spell.circle] ?? 0 : null;
  const maxCharges = hud ? hud.maxSpellSlots[spell.circle] ?? 0 : null;
  const cdRem = hud ? hud.cooldowns[`spell:${spell.id}`] ?? 0 : 0;

  const estDamage =
    spell.role === 'attack' && spell.basePower > 0
      ? (() => {
          const spPwr = schoolPower ?? 100;
          const pwr = Math.max(0.38, 0.41 + (spPwr - 100) / 430);
          const scLvl = hud?.skills?.spellcasting?.level ?? 0;
          const avgSchool =
            spell.schools.length > 0 && hud
              ? spell.schools.reduce((sum, s) => sum + (hud.skills[s]?.level ?? 0), 0) /
                spell.schools.length
              : 0;
          const scBonus = 1 + scLvl * 0.032 + avgSchool * 0.022;
          const base = Math.max(10, Math.round(spell.basePower * pwr));
          return spell.id === 'foxfire'
            ? `2×${Math.max(8, Math.round(base * 0.92))}`
            : `${Math.round(base * scBonus)}`;
        })()
      : null;

  const schoolList = spell.schools
    .map((s) => {
      const lvl = hud ? Math.floor(hud.skills[s]?.level ?? 0) : null;
      return lvl !== null
        ? `${SKILL_SPECS[s].shortLabel.toUpperCase()} (${lvl})`
        : SKILL_SPECS[s].shortLabel.toUpperCase();
    })
    .join(' / ');

  const failColor =
    isForbiddenByGod || (failPct !== null && failPct > 40)
      ? '#f87171'
      : failPct !== null && failPct <= 15
        ? '#86efac'
        : '#fde047';

  return (
    <div
      data-testid="spell-hover-tooltip"
      className="fixed z-[92] pointer-events-none w-[380px] p-3.5 border-2 shadow-2xl"
      style={{
        left,
        top,
        background: 'rgba(18, 22, 28, 0.96)',
        borderColor: roleMeta.border,
        boxShadow: '0 8px 24px rgba(0,0,0,0.92)',
      }}
    >
      {/* Header */}
      <div className="flex items-start gap-2.5 pb-2 border-b border-white/20">
        <img
          src={getSpellIconUrl(spell.id)}
          alt={spell.name}
          className="w-12 h-12 shrink-0 object-contain pixel-canvas bg-black/50 p-1 border"
          style={{ borderColor: roleMeta.border }}
        />
        <div className="min-w-0 flex-1">
          <div className="kf-tall text-[32px] leading-none tracking-[0.06em] text-[#f5f8fa]">
            {spell.name}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 mt-1 kf-tall text-[22px] leading-none tracking-wider uppercase">
            <span style={{ color: roleMeta.color }}>{roleMeta.label}</span>
            <span className="text-[#64748b]">·</span>
            <span className="text-[#9ad0f5]">C-{CIRCLE_ROMAN[spell.circle]}</span>
            {equipped && (
              <span className="px-1.5 py-0.5 bg-[#1e3526] text-[#9de6a8] border border-[#4ade80]">
                BOUND
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Minimal Mechanical Tag */}
      {spell.deliveryTag && (
        <div
          className="mt-2 px-2.5 py-1 bg-[#141820] border kf-tall text-[23px] leading-tight uppercase text-[#dce4ee]"
          style={{ borderColor: roleMeta.border }}
        >
          {spell.deliveryTag}
        </div>
      )}

      {/* Stat Grid */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 pt-2 kf-tall text-[25px] leading-none">
        <div className="flex items-center justify-between gap-1 col-span-2">
          <span className="text-[#94a3b8]">SCHOOL</span>
          <span className="text-[#9ad0f5]">{schoolList}</span>
        </div>
        {estDamage && (
          <div className="flex items-center justify-between gap-1">
            <span className="text-[#94a3b8]">DMG</span>
            <span className="text-[#fb923c]">{estDamage}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-1">
          <span className="text-[#94a3b8]">MEMO</span>
          <span className="text-[#f5f8fa]">{spell.circle}</span>
        </div>
        <div className="flex items-center justify-between gap-1">
          <span className="text-[#94a3b8]">MIN SKL</span>
          <span className={unlocked ? 'text-[#86efac]' : 'text-[#f87171]'}>
            {spell.minSchoolSkill}
          </span>
        </div>
        <div className="flex items-center justify-between gap-1">
          <span className="text-[#94a3b8]">CD</span>
          <span className="text-[#f5f8fa]">{spell.cooldown.toFixed(1)}s</span>
        </div>
        {failPct !== null && (
          <div className="flex items-center justify-between gap-1">
            <span className="text-[#94a3b8]">FAIL</span>
            <span style={{ color: failColor }}>
              {isForbiddenByGod ? 'BLOCKED' : `${failPct}%`}
            </span>
          </div>
        )}
        {schoolPower !== null && (
          <div className="flex items-center justify-between gap-1">
            <span className="text-[#94a3b8]">PWR</span>
            <span className="text-[#d8b4fe]">{schoolPower}%</span>
          </div>
        )}
        {curCharges !== null && maxCharges !== null && (
          <div className="flex items-center justify-between gap-1">
            <span className="text-[#94a3b8]">CHARGES</span>
            <span className={curCharges > 0 ? 'text-[#e2e8f0]' : 'text-[#f87171]'}>
              {curCharges}/{maxCharges}
            </span>
          </div>
        )}
        {cdRem > 0.05 && (
          <div className="flex items-center justify-between gap-1">
            <span className="text-[#94a3b8]">READY</span>
            <span className="text-[#fde047]">{cdRem.toFixed(1)}s</span>
          </div>
        )}
      </div>

      {/* Status warning if forbidden or locked */}
      {isForbiddenByGod ? (
        <div className="mt-2 px-2.5 py-1 bg-[#2a1216] border border-[#ef4444] kf-tall text-[19px] uppercase text-[#fca5a5]">
          MAGIC FORBIDDEN BY KHORGATH
        </div>
      ) : !unlocked && hud ? (
        <div className="mt-2 px-2.5 py-1 bg-[#1b2029] border border-[#64748b] kf-tall text-[19px] uppercase text-[#cbd5e1]">
          NEED {spell.schools.map((s) => SKILL_SPECS[s].shortLabel.toUpperCase()).join('/')} {spell.minSchoolSkill}
        </div>
      ) : null}
    </div>
  );
};
