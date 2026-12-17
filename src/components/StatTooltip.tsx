import React from 'react';
import type { StatusEffectId } from '../game/types';

export interface InfoTooltipState {
  title: string;
  value?: string;
  subtitle?: string;
  description: string;
  details?: string[];
  accentColor?: string;
  x: number;
  y: number;
}

export interface StatHelpEntry {
  title: string;
  accentColor: string;
  description: string;
  details: string[];
}

export const STAT_HELP: Record<
  'str' | 'dex' | 'int' | 'ac' | 'ev' | 'sh' | 'mr' | 'charges' | 'hp' | 'xp' | 'ammo',
  StatHelpEntry
> = {
  str: {
    title: 'STR',
    accentColor: '#e2e8f0',
    description: 'Melee dmg · Offsets heavy armor burden.',
    details: [],
  },
  dex: {
    title: 'DEX',
    accentColor: '#86efac',
    description: 'EV, accuracy, bows, short blades, stabs.',
    details: [],
  },
  int: {
    title: 'INT',
    accentColor: '#7dd3fc',
    description: 'Spell power, lower fail %, spell memory.',
    details: [],
  },
  ac: {
    title: 'AC',
    accentColor: '#e2e8f0',
    description: 'Physical damage reduction on hit.',
    details: [],
  },
  ev: {
    title: 'EV',
    accentColor: '#60a5fa',
    description: 'Dodge chance · Lowered by armor/shield.',
    details: [],
  },
  sh: {
    title: 'SH',
    accentColor: '#cbd5e1',
    description: 'Shield block chance vs attacks & missiles.',
    details: [],
  },
  mr: {
    title: 'MR',
    accentColor: '#d8b4fe',
    description: 'Resists curses, hexes, slow, silence.',
    details: [],
  },
  hp: {
    title: 'HP',
    accentColor: '#f87171',
    description: 'Vitality · 0 HP ends run permanently.',
    details: [],
  },
  charges: {
    title: 'CHARGES',
    accentColor: '#93c5fd',
    description: 'Per-circle spell casts remaining.',
    details: [],
  },
  xp: {
    title: 'XP',
    accentColor: '#cbd5e1',
    description: 'Raises Level, HP, Stat Points & active Skills.',
    details: [],
  },
  ammo: {
    title: 'AMMO',
    accentColor: '#86efac',
    description: 'Arrows & bolts for ranged weapons.',
    details: [],
  },
};

export const RESIST_HELP: Record<'rF' | 'rC' | 'rN' | 'rE' | 'rP' | 'rCorr', StatHelpEntry> = {
  rF: {
    title: 'rF',
    accentColor: '#fb923c',
    description: 'Fire resistance (up to 80% at +++).',
    details: [],
  },
  rC: {
    title: 'rC',
    accentColor: '#60a5fa',
    description: 'Cold resistance (up to 80% at +++).',
    details: [],
  },
  rN: {
    title: 'rN',
    accentColor: '#c084fc',
    description: 'Negative energy & drain resistance.',
    details: [],
  },
  rE: {
    title: 'rE',
    accentColor: '#fde047',
    description: 'Electric resistance (-66% shock dmg).',
    details: [],
  },
  rP: {
    title: 'rP',
    accentColor: '#4ade80',
    description: 'Poison resistance & venom immunity.',
    details: [],
  },
  rCorr: {
    title: 'rCorr',
    accentColor: '#a3e635',
    description: 'Acid & corrosion resistance.',
    details: [],
  },
};

export const STATUS_HELP: Record<
  StatusEffectId,
  { title: string; accentColor: string; description: string }
> = {
  poison: {
    title: 'POISONED',
    accentColor: '#4ade80',
    description: 'Deals poison damage over time until cured or expired.',
  },
  toxic: {
    title: 'TOXIC',
    accentColor: '#84cc16',
    description: 'Virulent toxin dealing heavy poison damage over time.',
  },
  bleed: {
    title: 'BLEEDING',
    accentColor: '#f87171',
    description: 'Losing HP steadily from an open wound.',
  },
  burn: {
    title: 'BURNING',
    accentColor: '#fb923c',
    description: 'Engulfed in flames; takes periodic fire damage.',
  },
  slow: {
    title: 'SLOWED',
    accentColor: '#fbbf24',
    description: 'Movement and attack speed are reduced.',
  },
  corrode: {
    title: 'CORRODED',
    accentColor: '#a3e635',
    description: 'Acid weakens armor, lowering AC and weapon damage.',
  },
  confuse: {
    title: 'CONFUSED',
    accentColor: '#e879f9',
    description: 'Disoriented; controls and attacks become erratic.',
  },
  vulnerable: {
    title: 'VULNERABLE',
    accentColor: '#f472b6',
    description: 'Magic resistance (MR) is reduced against enemy hexes.',
  },
  silence: {
    title: 'SILENCED',
    accentColor: '#c084fc',
    description: 'Cannot cast spells or read scrolls while silenced.',
  },
  petrify: {
    title: 'PETRIFIED',
    accentColor: '#94a3b8',
    description: 'Turned to stone; movement and actions are stalled.',
  },
  drain: {
    title: 'DRAINED',
    accentColor: '#a855f7',
    description: 'Vitality sapped by negative energy, reducing combat effectiveness.',
  },
  blind: {
    title: 'BLINDED',
    accentColor: '#94a3b8',
    description: 'Vision impaired; melee and ranged accuracy reduced.',
  },
  mesmerised: {
    title: 'MESMERISED',
    accentColor: '#d8b4fe',
    description: 'Drawn toward the caster; unable to retreat freely.',
  },
  constricted: {
    title: 'CONSTRICTED',
    accentColor: '#f87171',
    description: 'Crushed by coils; movement slowed and takes periodic damage.',
  },
  marked: {
    title: 'MARKED',
    accentColor: '#fb7185',
    description: 'Alerts nearby dungeon foes to converge on your location.',
  },
  berserkExhaust: {
    title: 'EXHAUSTED',
    accentColor: '#fca5a5',
    description: 'Fatigued after berserking; slowed and unable to berserk again.',
  },
  haste: {
    title: 'HASTE',
    accentColor: '#38bdf8',
    description: 'Greatly increases movement speed and attack rate.',
  },
  might: {
    title: 'MIGHT',
    accentColor: '#fb923c',
    description: 'Boosts melee weapon damage and physical impact.',
  },
  brilliance: {
    title: 'BRILLIANCE',
    accentColor: '#60a5fa',
    description: 'Increases spell power and lowers spell failure rate.',
  },
  berserk: {
    title: 'BERSERK',
    accentColor: '#ef4444',
    description: 'Massive melee power, speed, and bonus HP; cannot cast spells.',
  },
  icyArmour: {
    title: 'ICY ARMOUR',
    accentColor: '#7dd3fc',
    description: 'Sheathes you in frost, granting bonus AC.',
  },
  repelMissiles: {
    title: 'REPEL MISSILES',
    accentColor: '#67e8f9',
    description: 'Deflects incoming arrows, bolts, and enemy projectiles.',
  },
  resistance: {
    title: 'RESISTANCE',
    accentColor: '#facc15',
    description: 'Grants temporary fire, cold, poison, and shock resistance.',
  },
  antidoteWard: {
    title: 'ANTIDOTE WARD',
    accentColor: '#86efac',
    description: 'Shields against poison and toxin effects.',
  },
  wellFed: {
    title: 'WELL FED',
    accentColor: '#fde68a',
    description: 'Hearty meal bonus boosting vitality and recovery.',
  },
  steadyNerves: {
    title: 'STEADY NERVES',
    accentColor: '#93c5fd',
    description: 'Calmed focus boosting willpower and accuracy.',
  },
  invisibility: {
    title: 'INVISIBLE',
    accentColor: '#cbd5e1',
    description: 'Hidden from foes without See Invisible.',
  },
  lignification: {
    title: 'TREE FORM',
    accentColor: '#86efac',
    description: 'Rooted in bark; massive AC and poison immunity, cannot move.',
  },
  enlightenment: {
    title: 'ENLIGHTENED',
    accentColor: '#fef08a',
    description: 'Heightened arcane perception, willpower, and spell insight.',
  },
  ambrosia: {
    title: 'AMBROSIA',
    accentColor: '#fde047',
    description: 'Rapidly regenerates health and arcane vigor while confused.',
  },
  fogCloud: {
    title: 'FOG VEIL',
    accentColor: '#94a3b8',
    description: 'Shrouded in thick mist, obscuring enemy sightlines.',
  },
  mutated: {
    title: 'MUTATED',
    accentColor: '#d8b4fe',
    description: 'Body altered by mutagenic energy.',
  },
  swiftness: {
    title: 'SWIFTNESS',
    accentColor: '#38bdf8',
    description: 'Temporary burst of increased movement speed.',
  },
  deathChannel: {
    title: 'DEATH CHANNEL',
    accentColor: '#c084fc',
    description: 'Slain enemies rise temporarily as spectral allies.',
  },
  battlesphere: {
    title: 'BATTLESPHERE',
    accentColor: '#60a5fa',
    description: 'An orbiting arcane sphere fires destructive bolts alongside your spells.',
  },
  stealthVeil: {
    title: 'SHADOW VEIL',
    accentColor: '#a78bfa',
    description: 'Cloaked in shadow; greatly lowers enemy detection radius.',
  },
};

interface StatTooltipProps {
  tooltip: InfoTooltipState | null;
}

export const StatTooltip: React.FC<StatTooltipProps> = ({ tooltip }) => {
  if (!tooltip) return null;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const tipW = 330;
  const tipH = 120;
  const left = Math.max(12, Math.min(vw - tipW - 12, tooltip.x + 16));
  const top = Math.max(12, Math.min(vh - tipH - 12, tooltip.y - 14));

  return (
    <div
      data-testid="stat-hover-tooltip"
      className="fixed z-[95] pointer-events-none w-[330px] p-3 border-2 shadow-2xl"
      style={{
        left,
        top,
        backgroundColor: 'rgba(18, 22, 28, 0.96)',
        borderColor: tooltip.accentColor ?? '#64748b',
      }}
    >
      <div className="flex items-baseline justify-between gap-2 border-b border-white/15 pb-1">
        <div
          className="kf-tall text-[28px] leading-none tracking-[0.08em] uppercase"
          style={{ color: tooltip.accentColor ?? '#f5f8fa' }}
        >
          {tooltip.title}
        </div>
        {tooltip.value && (
          <div className="kf-tall text-[28px] leading-none text-[#ffffff]">
            {tooltip.value}
          </div>
        )}
      </div>
      {tooltip.subtitle && (
        <div className="mt-1 kf-tall text-[22px] tracking-[0.06em] text-[#94a3b8]">
          {tooltip.subtitle}
        </div>
      )}
      <p className="mt-1.5 kf-pixel text-[18px] leading-snug text-[#dce4ee]">
        {tooltip.description}
      </p>
      {tooltip.details && tooltip.details.length > 0 && (
        <ul className="mt-1.5 space-y-0.5 border-t border-white/15 pt-1.5 kf-pixel text-[16px] leading-snug text-[#94a3b8]">
          {tooltip.details.map((line, i) => (
            <li key={i}>• {line}</li>
          ))}
        </ul>
      )}
    </div>
  );
};
