/**
 * Pure compositional blueprint and step evaluator for the VARGADA Title Screen theme:
 * "ASHEN SIGNAL" — 138 BPM bone-dry, minimal, heavily syncopated & irregular IDM breakbeat.
 *
 * Aesthetic:
 *  - Stark, dry, surgical — zero cathedral reverb washes or long echo tails.
 *  - Very irregular, off-beat, chopped breakbeat rhythms: displaced kicks (even skipping step 0),
 *    unpredictable off-grid snares/rimshots, dead-air silence pockets, micro-pitched sampler slices,
 *    and sudden mid-bar 32nd/64th glitch ratchets.
 *  - Minimal & non-melodic: instead of lush chords or soaring melodies, uses stark dead-dry
 *    off-beat rubbery sub-bass thumps, cold metallic FM clicks, dissonant semitone/tritone blips,
 *    and a subtle narrow-band industrial tension hum.
 *
 * Structure (4 sections x 4 bars x 16 steps = 256 steps):
 *  - Section 0 (Bars 0-3): Sparse irregular minimal pulse (bars 0-1) -> jagged breakbeat locks in (bars 2-3)
 *  - Section 1 (Bars 4-7): Main off-kilter chopped breakbeat groove with displaced backbeats & silence pockets
 *  - Section 2 (Bars 8-11): Polyrhythmic fractured breakbeat with micro-pitched snare slices & 32nd/64th ratchets
 *  - Section 3 (Bars 12-15): Stripped minimal glitch-clock & off-beat sub-bass -> jagged ratchet turnaround
 */

export const TITLE_THEME_ID = 'ashenSignal';
export const TITLE_THEME_NAME = 'ASHEN SIGNAL';
export const TITLE_THEME_BPM = 138;

// Dark minimal chromatic / Phrygian-tritone pitch table (Hz) — D tonal center with Eb (b2) & Ab (b5) tension
const P = {
  // Deep minimal sub-bass (Octave 1-2)
  D1: 36.71,
  Eb1: 38.89,
  Ab1: 51.91,
  A1: 55.0,
  Bb1: 58.27,
  C2: 65.41,
  D2: 73.42,
  Eb2: 77.78,
  F2: 87.31,
  G2: 98.0,
  Ab2: 103.83,
  A2: 110.0,
  Bb2: 116.54,
  // Cold minimal metallic pings & industrial blips (non-melodic, dissonant intervals)
  D3: 146.83,
  Eb3: 155.56,
  Ab3: 207.65,
  D4: 293.66,
  Eb4: 311.13,
  F4: 349.23,
  Ab4: 415.3,
  A4: 440.0,
  Bb4: 466.16,
  D5: 587.33,
  Eb5: 622.25,
  Ab5: 830.61,
  Bb5: 932.33,
  D6: 1174.66,
  Eb6: 1244.51,
} as const;

export type BreakbeatDrumToken =
  | '.' // dead silence
  | 'K' // heavy dry punch kick
  | 'k' // tight ghost kick / syncopated thud
  | 'D' // double 32nd kick chop
  | 'S' // sharp dry chopped snare
  | 's' // tight low-vol ghost snare
  | 'R' // woody/metallic dry rimshot click
  | 'P' // high-pitched sampler snare slice (1.35x)
  | 'p' // low-pitched dark snare slice (0.78x)
  | '2' // rapid 32nd double-snare ratchet
  | '3' // rapid triplet glitch-snare chop
  | '4'; // tight 64th drill-n-bass micro-burst

export type BreakbeatHatToken =
  | '.' // silence
  | 'h' // tight dry closed tick
  | 'H' // accented sharp metallic hat
  | 'o' // choked short breakbeat open-hat slice (cuts off fast!)
  | 'c' // dry metallic glitch click / static micro-burst
  | 'r'; // rapid 32nd hi-hat ratchet

interface BarPattern {
  /** 16-char main breakbeat drum/chop grid (kicks, snares, rims, ratchets) */
  drums: string;
  /** 16-char secondary layer (allows overlapping kick+rim/snare or displaced ghost hits) */
  ghosts: string;
  /** 16-char irregular metallic hat/click/choked-open grid */
  hats: string;
  /** 16-step dry minimal off-beat sub-bass (0 = rest; >0 = Hz) */
  bass: readonly number[];
  /** Optional downward pitch-slide steps (step indices where bass bends down a semitone) */
  bassSlideSteps: readonly number[];
  /** 16-step sparse cold industrial blip / dissonant ping (0 = rest; >0 = Hz) */
  blip: readonly number[];
  /** Optional stark dry chord-stab step (e.g. cold dissonant FM/noise stab on an off-beat) */
  stabStep: number;
  stabNotes: readonly number[];
  /** Subtle dry narrow-band industrial hum level for this bar (0..1) */
  humLevel: number;
}

const BARS: readonly BarPattern[] = [
  // =========================================================================
  // SECTION 0 (Bars 0-3): Stark minimal irregular entry -> breakbeat locks in
  // =========================================================================
  // Bar 0: Immediate strange off-beat skeleton — displaced kicks, dry rim clicks, off-beat sub
  {
    drums: 'K..R..k...S..k..',
    ghosts: '......s.....R..s',
    hats: 'h.c..h..c.h..c.h',
    bass: [P.D2, 0, 0, 0, 0, P.Eb2, 0, 0, 0, 0, P.D2, 0, 0, P.Ab1, 0, 0],
    bassSlideSteps: [5],
    blip: [0, 0, 0, P.Eb5, 0, 0, 0, 0, 0, 0, 0, P.D5, 0, 0, 0, 0],
    stabStep: 13,
    stabNotes: [P.D3, P.Eb4, P.Ab4],
    humLevel: 0.45,
  },
  // Bar 1: Skips expected beat 2 snare, lurches on step 5 & 11, mini ratchet on 15
  {
    drums: 'K.k..S...k.R..2.',
    ghosts: '....s..R.....s.P',
    hats: 'c..h.H..c..h.o.c',
    bass: [0, 0, P.D2, 0, 0, 0, 0, P.Ab1, 0, P.D2, 0, 0, 0, 0, P.Eb2, 0],
    bassSlideSteps: [14],
    blip: [0, P.Ab5, 0, 0, 0, 0, P.D5, 0, 0, 0, 0, 0, 0, P.Eb5, 0, 0],
    stabStep: 6,
    stabNotes: [P.D3, P.Ab3, P.Eb4],
    humLevel: 0.5,
  },
  // Bar 2: Jagged full breakbeat snaps in! Displaced kick 0, 3, 10; snappy snares 6 & 13
  {
    drums: 'K..K..S..kK..S.p',
    ghosts: '....s...R..s..s.',
    hats: 'H.h.c.H.h.c.H.o.',
    bass: [P.D2, 0, 0, P.D2, 0, 0, 0, P.Eb2, 0, 0, P.D2, 0, 0, 0, P.Ab1, 0],
    bassSlideSteps: [7],
    blip: [0, 0, 0, 0, 0, P.D5, 0, 0, 0, 0, 0, P.Ab5, 0, 0, 0, 0],
    stabStep: 11,
    stabNotes: [P.Eb3, P.A4, P.D5],
    humLevel: 0.55,
  },
  // Bar 3: Sudden dead-air pocket (steps 4-7 sparse), then wild chopped ratchet turnaround!
  {
    drums: 'K..S....k.P.2.34',
    ghosts: '..s..R...s......',
    hats: 'H.c..h..H..r.c..',
    bass: [P.D2, 0, 0, 0, 0, 0, 0, 0, P.Ab1, 0, P.Eb2, 0, 0, 0, P.D2, 0],
    bassSlideSteps: [10],
    blip: [0, 0, P.Eb6, 0, 0, 0, P.D5, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    stabStep: 2,
    stabNotes: [P.D3, P.Eb4, P.Ab4],
    humLevel: 0.4,
  },

  // =========================================================================
  // SECTION 1 (Bars 4-7): Main irregular chopped breakbeat groove
  // =========================================================================
  // Bar 4: Asymmetric 3+3+4+3+3 feel — kicks 0, 6, 11; sharp snares 3, 10, 14
  {
    drums: 'K..S..K...SK..S.',
    ghosts: '.s...R..s...p..R',
    hats: 'H.h.o.H.c.h.H.r.',
    bass: [P.D2, 0, 0, 0, 0, 0, P.D2, 0, 0, P.Eb2, 0, P.D2, 0, 0, 0, P.Ab1],
    bassSlideSteps: [9],
    blip: [0, 0, 0, 0, P.Ab4, 0, 0, 0, 0, 0, 0, 0, P.Eb5, 0, 0, 0],
    stabStep: 7,
    stabNotes: [P.D3, P.Ab3, P.D4, P.Eb4],
    humLevel: 0.6,
  },
  // Bar 5: SKIPS STEP 0 KICK! Starts with dry rim + sub on step 2, displaced snare on 5 & 12
  {
    drums: 'R.K..S..k..pS.2.',
    ghosts: '...s..R..K....s.',
    hats: 'c.H.h.c.o.h.H..c',
    bass: [0, 0, P.D2, 0, 0, P.Ab1, 0, 0, P.D2, 0, 0, 0, 0, P.Eb2, 0, 0],
    bassSlideSteps: [13],
    blip: [P.D5, 0, 0, 0, 0, 0, 0, P.Eb5, 0, 0, P.Ab4, 0, 0, 0, 0, 0],
    stabStep: 10,
    stabNotes: [P.Eb3, P.Ab3, P.D4],
    humLevel: 0.55,
  },
  // Bar 6: Heavy double-kick syncopation + pitched snare slice dialogue (S / P / p)
  {
    drums: 'D..R.S..K..P.kS.',
    ghosts: '..s....s..R..p.s',
    hats: 'H.c.h.H.c.h.o.r.',
    bass: [P.D2, 0, 0, P.Eb2, 0, 0, 0, 0, P.D2, 0, 0, P.Ab1, 0, P.D2, 0, 0],
    bassSlideSteps: [3],
    blip: [0, 0, 0, 0, 0, 0, P.D6, 0, 0, 0, 0, 0, 0, 0, P.Eb5, 0],
    stabStep: 4,
    stabNotes: [P.D3, P.F4, P.Ab4],
    humLevel: 0.6,
  },
  // Bar 7: Minimal drop-out first half -> vicious glitch-chop breakbeat fill
  {
    drums: 'K....R.k..2.P3.4',
    ghosts: '..c...s.S.......',
    hats: 'H..c.h..c..r..c.',
    bass: [P.D2, 0, 0, 0, 0, 0, 0, P.D2, 0, 0, 0, P.Eb2, 0, 0, P.Ab1, 0],
    bassSlideSteps: [11],
    blip: [0, 0, 0, P.Ab5, 0, 0, 0, 0, 0, P.D5, 0, 0, 0, 0, 0, 0],
    stabStep: 14,
    stabNotes: [P.D3, P.Eb4, P.A4],
    humLevel: 0.5,
  },

  // =========================================================================
  // SECTION 2 (Bars 8-11): Fractured polyrhythmic IDM breakbeat
  // =========================================================================
  // Bar 8: Polyrhythmic 5/16 accents over 16 steps (hits on 0, 5, 10, 15) + sharp snare slices
  {
    drums: 'K..p.S.k..K.S..2',
    ghosts: '..R...s..P...R..',
    hats: 'H.c.h.o.c.H.h.c.',
    bass: [P.D2, 0, 0, 0, 0, P.D2, 0, 0, 0, 0, P.Eb2, 0, 0, 0, 0, P.Ab1],
    bassSlideSteps: [10],
    blip: [0, P.Eb5, 0, 0, 0, 0, P.Ab5, 0, 0, 0, 0, P.D5, 0, 0, 0, 0],
    stabStep: 5,
    stabNotes: [P.D3, P.Eb4, P.Ab4],
    humLevel: 0.65,
  },
  // Bar 9: Strange lurching break — starts on step 1 kick, snare on 4, 9, 13, rapid ratchet on 7
  {
    drums: '.K..S..3.S.k.SP.',
    ghosts: 'R..s..k....R...s',
    hats: 'c.H..h.r.H.c.o.h',
    bass: [0, P.D2, 0, 0, 0, 0, P.Ab1, 0, 0, P.D2, 0, 0, P.Eb2, 0, 0, 0],
    bassSlideSteps: [12],
    blip: [0, 0, 0, P.D6, 0, 0, 0, 0, P.Eb5, 0, 0, 0, 0, 0, P.Ab4, 0],
    stabStep: 9,
    stabNotes: [P.Eb3, P.D4, P.Ab4],
    humLevel: 0.6,
  },
  // Bar 10: Hyper-syncopated micro-chopped Funk/Karous breakbeat (D, S, p, P, R interlocking)
  {
    drums: 'K.R.2.k.D..S.p.R',
    ghosts: '...s...P..s..s.K',
    hats: 'H.h.c.H.h.o.H.r.',
    bass: [P.D2, 0, P.D2, 0, 0, 0, P.Eb2, 0, P.D2, 0, 0, 0, 0, P.Ab1, 0, 0],
    bassSlideSteps: [6],
    blip: [0, 0, 0, 0, P.Eb5, 0, 0, 0, 0, 0, P.D5, 0, 0, 0, 0, P.Ab5],
    stabStep: 12,
    stabNotes: [P.D3, P.Ab3, P.Eb4],
    humLevel: 0.65,
  },
  // Bar 11: Stark silence gap (steps 6-9 completely dead except one dry click!) -> 64th drill chop
  {
    drums: 'K..S.k....K.2.43',
    ghosts: '..p...c.........',
    hats: 'H.c.h...c.H.r...',
    bass: [P.D2, 0, 0, 0, 0, P.Ab1, 0, 0, 0, 0, P.D2, 0, 0, P.Eb2, 0, 0],
    bassSlideSteps: [13],
    blip: [0, 0, 0, 0, 0, 0, 0, P.D6, 0, 0, 0, 0, 0, 0, 0, 0],
    stabStep: 3,
    stabNotes: [P.D3, P.Eb4, P.Ab4],
    humLevel: 0.5,
  },

  // =========================================================================
  // SECTION 3 (Bars 12-15): Minimal glitch-clock & off-beat sub -> jagged turnaround
  // =========================================================================
  // Bar 12: Stripped stark minimalism — weird metallic clockwork + off-beat rubbery sub
  {
    drums: 'K.....R...k..R..',
    ghosts: '...s.......p...s',
    hats: 'c..h.c..h..c.h.c',
    bass: [0, 0, 0, P.D2, 0, 0, 0, 0, 0, P.Eb2, 0, 0, 0, 0, P.Ab1, 0],
    bassSlideSteps: [9],
    blip: [0, P.D5, 0, 0, 0, 0, 0, P.Ab5, 0, 0, 0, 0, P.Eb5, 0, 0, 0],
    stabStep: -1,
    stabNotes: [],
    humLevel: 0.42,
  },
  // Bar 13: Displaced double-rim & tight ghost snare chatter over stark silence
  {
    drums: '.R.K....R.2..k..',
    ghosts: '.....s.....s...p',
    hats: 'h.c..H.c..h.c.o.',
    bass: [P.D2, 0, 0, 0, 0, 0, P.Ab1, 0, 0, 0, 0, P.D2, 0, 0, 0, 0],
    bassSlideSteps: [],
    blip: [0, 0, 0, 0, P.Eb5, 0, 0, 0, 0, 0, P.D5, 0, 0, 0, 0, 0],
    stabStep: 8,
    stabNotes: [P.D3, P.Ab3, P.Eb4],
    humLevel: 0.48,
  },
  // Bar 14: Breakbeat lurches back in off-beat with erratic chopped snares
  {
    drums: 'K..k.S..R.K.P.S.',
    ghosts: '..R...s....s...k',
    hats: 'H.c.h.H.c.h.H.r.',
    bass: [P.D2, 0, 0, P.D2, 0, 0, 0, P.Eb2, 0, 0, P.D2, 0, 0, 0, P.Ab1, 0],
    bassSlideSteps: [7],
    blip: [0, 0, P.Ab5, 0, 0, 0, 0, 0, 0, P.Eb5, 0, 0, 0, 0, P.D5, 0],
    stabStep: 5,
    stabNotes: [P.Eb3, P.A4, P.D5],
    humLevel: 0.58,
  },
  // Bar 15: Staccato jagged turnaround with 32nd/64th chops snapping cleanly back to Bar 0
  {
    drums: 'K.S..k.2..P.3.42',
    ghosts: '...R..s..K......',
    hats: 'H.h.c.H.r.c..r..',
    bass: [P.D2, 0, 0, 0, 0, P.Ab1, 0, 0, 0, P.D2, 0, 0, P.Eb2, 0, P.D2, 0],
    bassSlideSteps: [12],
    blip: [0, 0, 0, 0, P.D6, 0, 0, 0, 0, 0, 0, P.Eb6, 0, 0, 0, 0],
    stabStep: 9,
    stabNotes: [P.D3, P.Eb4, P.Ab4],
    humLevel: 0.62,
  },
];

export interface TitleBreakbeatStepEvent {
  section: number;
  bar: number;
  barIndex16: number;
  stepInBar: number;
  loopCycle: number;

  /** Bone-dry primary & secondary breakbeat chop tokens */
  drumToken: BreakbeatDrumToken;
  ghostToken: BreakbeatDrumToken;
  hatToken: BreakbeatHatToken;

  /** Minimal dry off-beat rubbery sub-bass */
  bassFreq: number;
  bassSlideDown: boolean;
  bassVelocity: number;
  bassDurSteps: number;

  /** Sparse cold metallic FM blip (non-melodic minimal texture) */
  blipFreq: number;
  blipVel: number;

  /** Optional stark bone-dry dissonant industrial stab */
  stabNotes: readonly number[] | null;
  stabVel: number;

  /** Subtle dry narrow-band industrial tension hum on bar downbeats */
  humLevel: number;
}

/**
 * Pure deterministic step evaluator for "ASHEN SIGNAL" (bone-dry irregular minimal breakbeat).
 * On loop 2+, subtly rotates bar accents/extra off-beat ghost micro-chops so it stays eerie and alive.
 */
export function evaluateTitleBreakbeatStep(totalStep: number): TitleBreakbeatStepEvent {
  const safeStep = Math.max(0, Math.floor(totalStep));
  const loopCycle = Math.floor(safeStep / 256);
  const step256 = safeStep % 256;
  const barIndex16 = Math.floor(step256 / 16);
  const section = Math.floor(barIndex16 / 4);
  const bar = barIndex16 % 4;
  const stepInBar = step256 % 16;

  const pat = BARS[barIndex16];
  let drumToken = (pat.drums[stepInBar] ?? '.') as BreakbeatDrumToken;
  let ghostToken = (pat.ghosts[stepInBar] ?? '.') as BreakbeatDrumToken;
  let hatToken = (pat.hats[stepInBar] ?? '.') as BreakbeatHatToken;

  // Subtle loop-cycle mutation on odd cycles: extra micro-chop / displaced rim for hypnotic irregularity
  if (loopCycle % 2 === 1) {
    if (barIndex16 === 0 && stepInBar === 14 && drumToken === '.') {
      drumToken = '2';
    } else if (barIndex16 === 4 && stepInBar === 15 && ghostToken === 'R') {
      ghostToken = '3';
    } else if (barIndex16 === 12 && stepInBar === 7 && hatToken === '.') {
      hatToken = 'r';
    }
  }

  const bassFreq = pat.bass[stepInBar] ?? 0;
  const bassSlideDown = bassFreq > 0 && pat.bassSlideSteps.includes(stepInBar);
  const bassVelocity =
    bassFreq > 0
      ? stepInBar === 0
        ? 0.92
        : stepInBar % 2 === 1
          ? 0.86
          : 0.78
      : 0;
  // Tight gated minimal sub durations — never mushy or booming
  const bassDurSteps = bassSlideDown ? 1.65 : stepInBar % 4 === 0 ? 1.35 : 0.95;

  const blipFreq = pat.blip[stepInBar] ?? 0;
  const blipVel = blipFreq > 0 ? (section === 3 ? 0.62 : 0.72) : 0;

  const stabNotes =
    pat.stabStep === stepInBar && pat.stabNotes.length > 0 ? pat.stabNotes : null;
  const stabVel = stabNotes ? (section === 2 ? 0.76 : 0.64) : 0;

  const humLevel = stepInBar === 0 ? pat.humLevel : 0;

  return {
    section,
    bar,
    barIndex16,
    stepInBar,
    loopCycle,
    drumToken,
    ghostToken,
    hatToken,
    bassFreq,
    bassSlideDown,
    bassVelocity,
    bassDurSteps,
    blipFreq,
    blipVel,
    stabNotes,
    stabVel,
    humLevel,
  };
}
