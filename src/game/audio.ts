import type {
  DungeonBiome,
  LocationMode,
  SimEvent,
  SkyboxTheme,
  SwingKind,
  WeaponClass,
} from './types';
import {
  TITLE_THEME_BPM,
  TITLE_THEME_ID,
  TITLE_THEME_NAME,
} from './titleMusic';

export type MusicMood =
  | 'acfa_anthem'
  | 'acfa_dive'
  | 'acfa_afterimage'
  | 'acfa_haze'
  | 'acfa_elegy'
  | 'breakbeat';

interface AcfaSection {
  /** 4 bar root frequencies (bass / guitar / cello root in Hz) */
  roots: number[];
  /** 4 soaring choir / string chord voicings (Hz) */
  choirChords: number[][];
  /** 6-note scale for arps, piano echoes & shimmer cascades */
  arpScale: number[];
  /** 16-step melody/lead motif (Hz or 0 for rest) */
  leadMotif: number[];
  /** Guitar / felt-piano rhythm across 16 steps (0=rest, 1=soft/muted pulse, 2=open warm chord, 3=octave swell) */
  guitarRiff: number[];
  /** Choir vowel & intensity per section */
  vowel: 'ah' | 'eh' | 'oo';
  /** Intensity profile: 0=misty minimal/elegy, 1=drifting nocturnal pulse, 2=melodic mid-drive, 3=emotional climax */
  intensity: 0 | 1 | 2 | 3;
}

interface MusicTrackSpec {
  id: string;
  name: string;
  mood: MusicMood;
  bpm: number;
  /** 16-step bass pattern: semitone offset from bar root (or -99 for rest) */
  bassOffsets: number[];
  /** 16-step vocal sigh / chop trigger (0=rest, 1=soft sigh, 2=accented chant) */
  vocalChops: number[];
  /** 16-step arp / felt-piano pattern (index into arpScale, -1 = rest) */
  arpPattern: number[];
  /** Filter resonance Q (kept warm and smooth) */
  acidQ: number;
  /** 4 distinct musical sections (4 bars each = 16-bar evolving cycle) */
  sections: [AcfaSection, AcfaSection, AcfaSection, AcfaSection];
}

// Note frequency table (Hz)
const N = {
  // Octave 1 (Deep cello & sub-bass)
  B1: 61.74,
  C2: 65.41, Cs2: 69.3, Db2: 69.3, D2: 73.42, Ds2: 77.78, Eb2: 77.78,
  E2: 82.41, F2: 87.31, Fs2: 92.5, Gb2: 92.5, G2: 98.0, Gs2: 103.83, Ab2: 103.83,
  A2: 110.0, As2: 116.54, Bb2: 116.54, B2: 123.47,
  // Octave 3
  C3: 130.81, Cs3: 138.59, Db3: 138.59, D3: 146.83, Ds3: 155.56, Eb3: 155.56, E3: 164.81, F3: 174.61,
  Fs3: 185.0, Gb3: 185.0, G3: 196.0, Gs3: 207.65, Ab3: 207.65, A3: 220.0, As3: 233.08, Bb3: 233.08, B3: 246.94,
  // Octave 4
  C4: 261.63, Cs4: 277.18, Db4: 277.18, D4: 293.66, Ds4: 311.13, Eb4: 311.13, E4: 329.63, F4: 349.23,
  Fs4: 369.99, Gb4: 369.99, G4: 392.0, Gs4: 415.3, Ab4: 415.3, A4: 440.0, As4: 466.16, Bb4: 466.16, B4: 493.88,
  // Octave 5
  C5: 523.25, Cs5: 554.37, Db5: 554.37, D5: 587.33, Ds5: 622.25, Eb5: 622.25, E5: 659.25, F5: 698.46,
  Fs5: 739.99, Gb5: 739.99, G5: 783.99, Gs5: 830.61, Ab5: 830.61, A5: 880.0, As5: 932.33, Bb5: 932.33, B5: 987.77,
  // Octave 6
  C6: 1046.5, Cs6: 1108.73, D6: 1174.66, Ds6: 1244.51, E6: 1318.51, F6: 1396.91, Fs6: 1479.98, G6: 1567.98,
};

function semi(freq: number, semitones: number): number {
  return freq * Math.pow(2, semitones / 12);
}

/**
 * Slow, heartbreakingly sad, atmospheric PS2/ACFA elegy for towns, shrines & inns (58–74 BPM).
 * Sparse felt piano, mournful bowed strings, distant breathy soprano sighs, zero distortion.
 */
function buildElegyTrack(opts: {
  id: string;
  name: string;
  bpm: number;
  root: number;
  progA: [number, number, number, number];
  progB: [number, number, number, number];
  progC: [number, number, number, number];
  progD: [number, number, number, number];
  pianoPattern: number[];
  melodyA: number[];
  melodyC: number[];
}): MusicTrackSpec {
  const makeSec = (prog: [number, number, number, number]) => ({
    roots: prog.map((st) => semi(opts.root, st)),
    choirChords: prog.map((st) => [
      semi(opts.root * 2, st),
      semi(opts.root * 2, st + 7),
      semi(opts.root * 2, st + 14), // warm mid-register add9 / sus2 melancholy (never shrill)
    ]),
    arpScale: [0, 2, 3, 7, 10, 14].map((iv) => semi(opts.root * 2, iv)),
  });
  const mapLead = (ivs: number[], octMult: number) =>
    ivs.map((iv) => (iv <= -90 ? 0 : semi(opts.root * octMult, iv)));

  return {
    id: opts.id,
    name: opts.name,
    mood: 'acfa_elegy',
    bpm: opts.bpm,
    bassOffsets: [0, -99, -99, -99, -99, -99, -99, -99, 7, -99, -99, -99, -99, -99, -99, -99],
    vocalChops: new Array(16).fill(0),
    arpPattern: opts.pianoPattern,
    acidQ: 1.0,
    sections: [
      {
        ...makeSec(opts.progA),
        leadMotif: mapLead(opts.melodyA, 2),
        guitarRiff: new Array(16).fill(0),
        vowel: 'oo',
        intensity: 0,
      },
      {
        ...makeSec(opts.progB),
        leadMotif: mapLead(opts.melodyA, 2),
        guitarRiff: new Array(16).fill(0),
        vowel: 'oo',
        intensity: 0,
      },
      {
        ...makeSec(opts.progC),
        leadMotif: mapLead(opts.melodyC, 2),
        guitarRiff: new Array(16).fill(0),
        vowel: 'oo',
        intensity: 1,
      },
      {
        ...makeSec(opts.progD),
        leadMotif: mapLead([14, -99, -99, -99, -99, -99, 10, -99, 7, -99, -99, -99, 3, -99, -99, -99], 2),
        guitarRiff: new Array(16).fill(0),
        vowel: 'oo',
        intensity: 0,
      },
    ],
  };
}

/**
 * Foreboding Dark Cathedral Dirge blueprint (96–104 BPM, felt in oppressive half-time ~48–52 BPM):
 * Deep pipe-organ/contrabass pedal drones, solemn dark liturgical choir, weeping solo cello melody,
 * distant bronze cathedral bells, and sparse heavy subterranean war-drum heartbeats.
 */
function buildAnthemTrack(opts: {
  id: string;
  name: string;
  bpm: number;
  root: number;
  progA: [number, number, number, number];
  progB: [number, number, number, number];
  progC: [number, number, number, number];
  progD: [number, number, number, number];
  leadIntervalsA: number[];
  leadIntervalsC: number[];
  guitarRiffA: number[];
  guitarRiffC: number[];
  vocalChops: number[];
}): MusicTrackSpec {
  const makeChords = (prog: [number, number, number, number]) => ({
    roots: prog.map((st) => semi(opts.root, st)),
    choirChords: prog.map((st) => [
      semi(opts.root * 2, st),
      semi(opts.root * 2, st + 7),
      semi(opts.root * 4, st + 3), // dark minor 3rd
    ]),
    arpScale: [0, 1, 3, 7, 8, 12].map((iv) => semi(opts.root * 4, iv)),
  });

  const sA = makeChords(opts.progA);
  const sB = makeChords(opts.progB);
  const sC = makeChords(opts.progC);
  const sD = makeChords(opts.progD);

  const mapLead = (ivs: number[], octMult: number) =>
    ivs.map((iv) => (iv <= -90 ? 0 : semi(opts.root * octMult, iv)));

  return {
    id: opts.id,
    name: opts.name,
    mood: 'acfa_anthem',
    bpm: opts.bpm,
    // Slow looming pedal bass with ominous minor-2nd & tritone pull
    bassOffsets: [0, -99, -99, -99, -99, -99, -99, -99, 0, -99, -99, -99, 1, -99, -99, -99],
    vocalChops: opts.vocalChops,
    arpPattern: [0, -1, -1, -1, -1, -1, 2, -1, -1, -1, 1, -1, -1, -1, -1, -1],
    acidQ: 1.6,
    sections: [
      {
        ...sA,
        leadMotif: mapLead(opts.leadIntervalsA, 4),
        guitarRiff: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        vowel: 'oo',
        intensity: 0,
      },
      {
        ...sB,
        leadMotif: mapLead(opts.leadIntervalsA, 4),
        guitarRiff: opts.guitarRiffA,
        vowel: 'oo',
        intensity: 1,
      },
      {
        ...sC,
        leadMotif: mapLead(opts.leadIntervalsC, 4),
        guitarRiff: opts.guitarRiffC,
        vowel: 'ah',
        intensity: 2,
      },
      {
        ...sD,
        leadMotif: mapLead([12, -99, -99, -99, -99, -99, 8, -99, 7, -99, -99, -99, 1, -99, -99, -99], 4),
        guitarRiff: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        vowel: 'oo',
        intensity: 0,
      },
    ],
  };
}

/**
 * Foreboding Subterranean Dread March blueprint (94–100 BPM):
 * Stalking low bowed-bass ostinato, ominous rising dark brass swells, hollow stone-chamber
 * bell echoes, and heavy muffled cavern drum thuds separated by tense dark silence.
 */
function buildDiveTrack(opts: {
  id: string;
  name: string;
  bpm: number;
  root: number;
  progA: [number, number, number, number];
  progB: [number, number, number, number];
  progC: [number, number, number, number];
  progD: [number, number, number, number];
  riffMain: number[];
  leadC: number[];
}): MusicTrackSpec {
  const makeSec = (prog: [number, number, number, number]) => ({
    roots: prog.map((st) => semi(opts.root, st)),
    choirChords: prog.map((st) => [
      semi(opts.root * 2, st),
      semi(opts.root * 2, st + 6), // foreboding tritone shadow
      semi(opts.root * 4, st + 3),
    ]),
    arpScale: [0, 1, 3, 6, 7, 10].map((iv) => semi(opts.root * 4, iv)),
  });
  const mapLead = (ivs: number[], octMult: number) =>
    ivs.map((iv) => (iv <= -90 ? 0 : semi(opts.root * octMult, iv)));

  return {
    id: opts.id,
    name: opts.name,
    mood: 'acfa_dive',
    bpm: opts.bpm,
    // Creeping Phrygian bass ostinato with tense dark rests
    bassOffsets: [0, -99, -99, -99, 1, -99, -99, -99, 0, -99, -99, -99, 6, -99, -99, -99],
    vocalChops: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    arpPattern: [0, -1, -1, -1, 1, -1, -1, -1, -1, -1, 3, -1, -1, -1, -1, -1],
    acidQ: 1.8,
    sections: [
      {
        ...makeSec(opts.progA),
        leadMotif: mapLead([7, -99, -99, -99, -99, -99, 8, -99, 7, -99, -99, -99, 3, -99, -99, -99], 4),
        guitarRiff: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        vowel: 'oo',
        intensity: 0,
      },
      {
        ...makeSec(opts.progB),
        leadMotif: mapLead([12, -99, -99, -99, 13, -99, -99, -99, 10, -99, -99, -99, 7, -99, -99, -99], 4),
        guitarRiff: opts.riffMain,
        vowel: 'oo',
        intensity: 1,
      },
      {
        ...makeSec(opts.progC),
        leadMotif: mapLead(opts.leadC, 4),
        guitarRiff: [2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 1, 0],
        vowel: 'ah',
        intensity: 2,
      },
      {
        ...makeSec(opts.progD),
        leadMotif: mapLead([8, -99, -99, -99, -99, -99, 7, -99, -99, -99, 1, -99, -99, -99, -99, -99], 4),
        guitarRiff: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        vowel: 'oo',
        intensity: 0,
      },
    ],
  };
}

/**
 * Foreboding Hollow Labyrinth Nocturne blueprint (98–106 BPM):
 * Hypnotic cold echoing celesta/music-box motifs in bleak minor/Phrygian modes,
 * deep breathing cello-organ drones, ghostly solo violin, and slow subterranean pulse.
 */
function buildAfterimageTrack(opts: {
  id: string;
  name: string;
  bpm: number;
  root: number;
  progA: [number, number, number, number];
  progB: [number, number, number, number];
  progC: [number, number, number, number];
  progD: [number, number, number, number];
  vocalChops: number[];
  arpPattern: number[];
}): MusicTrackSpec {
  const makeSec = (prog: [number, number, number, number]) => ({
    roots: prog.map((st) => semi(opts.root, st)),
    choirChords: prog.map((st) => [
      semi(opts.root * 2, st),
      semi(opts.root * 2, st + 7),
      semi(opts.root * 4, st + 1), // ghostly minor 9th chill
    ]),
    arpScale: [0, 3, 7, 8, 12, 13].map((iv) => semi(opts.root * 4, iv)),
  });
  const mapLead = (ivs: number[], octMult: number) =>
    ivs.map((iv) => (iv <= -90 ? 0 : semi(opts.root * octMult, iv)));

  return {
    id: opts.id,
    name: opts.name,
    mood: 'acfa_afterimage',
    bpm: opts.bpm,
    bassOffsets: [0, -99, -99, -99, -99, -99, -99, -99, 7, -99, -99, -99, 8, -99, -99, -99],
    vocalChops: opts.vocalChops,
    arpPattern: opts.arpPattern,
    acidQ: 1.5,
    sections: [
      {
        ...makeSec(opts.progA),
        leadMotif: mapLead([12, -99, -99, -99, -99, -99, 13, -99, 12, -99, -99, -99, 7, -99, -99, -99], 4),
        guitarRiff: new Array(16).fill(0),
        vowel: 'oo',
        intensity: 0,
      },
      {
        ...makeSec(opts.progB),
        leadMotif: mapLead([15, -99, -99, -99, 13, -99, -99, -99, 12, -99, -99, -99, 8, -99, 7, -99], 4),
        guitarRiff: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        vowel: 'oo',
        intensity: 1,
      },
      {
        ...makeSec(opts.progC),
        leadMotif: mapLead([19, -99, -99, -99, 15, -99, -99, -99, 13, -99, -99, -99, 12, -99, -99, -99], 4),
        guitarRiff: [2, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
        vowel: 'ah',
        intensity: 2,
      },
      {
        ...makeSec(opts.progD),
        leadMotif: mapLead([12, -99, -99, -99, -99, -99, 8, -99, -99, -99, 7, -99, -99, -99, 3, -99], 4),
        guitarRiff: new Array(16).fill(0),
        vowel: 'oo',
        intensity: 0,
      },
    ],
  };
}

/**
 * Foreboding Abyssal Fog Requiem blueprint (92–96 BPM):
 * Ultra-atmospheric dark subterranean drone, ghostly choir mist, solitary bronze bells,
 * mournful weeping strings, and faint echoing cavern creature sounds buried in darkness.
 */
function buildHazeTrack(opts: {
  id: string;
  name: string;
  bpm: number;
  root: number;
  progA: [number, number, number, number];
  progB: [number, number, number, number];
  progC: [number, number, number, number];
  progD: [number, number, number, number];
  arpPattern: number[];
  leadB: number[];
}): MusicTrackSpec {
  const makeSec = (prog: [number, number, number, number]) => ({
    roots: prog.map((st) => semi(opts.root, st)),
    choirChords: prog.map((st) => [
      semi(opts.root * 2, st),
      semi(opts.root * 2, st + 7),
      semi(opts.root * 4, st + 3),
    ]),
    arpScale: [0, 1, 3, 7, 8, 12].map((iv) => semi(opts.root * 4, iv)),
  });
  const mapLead = (ivs: number[], octMult: number) =>
    ivs.map((iv) => (iv <= -90 ? 0 : semi(opts.root * octMult, iv)));

  return {
    id: opts.id,
    name: opts.name,
    mood: 'acfa_haze',
    bpm: opts.bpm,
    bassOffsets: [0, -99, -99, -99, -99, -99, -99, -99, -99, -99, 1, -99, -99, -99, -99, -99],
    vocalChops: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    arpPattern: opts.arpPattern,
    acidQ: 1.4,
    sections: [
      {
        ...makeSec(opts.progA),
        leadMotif: mapLead([12, -99, -99, -99, -99, -99, 8, -99, -99, -99, 7, -99, -99, -99, -99, -99], 4),
        guitarRiff: new Array(16).fill(0),
        vowel: 'oo',
        intensity: 0,
      },
      {
        ...makeSec(opts.progB),
        leadMotif: mapLead(opts.leadB, 4),
        guitarRiff: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        vowel: 'oo',
        intensity: 1,
      },
      {
        ...makeSec(opts.progC),
        leadMotif: mapLead(opts.leadB, 4),
        guitarRiff: [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
        vowel: 'ah',
        intensity: 2,
      },
      {
        ...makeSec(opts.progD),
        leadMotif: mapLead([13, -99, -99, -99, -99, -99, 12, -99, -99, -99, 7, -99, -99, -99, -99, -99], 4),
        guitarRiff: new Array(16).fill(0),
        vowel: 'oo',
        intensity: 0,
      },
    ],
  };
}

/**
 * Foreboding Dark-Fantasy / PS2-Nightmare procedural soundtrack:
 * - Dungeons: deeply foreboding, oppressive, zero-static cathedral dirges, subterranean
 *   dread marches, hollow labyrinth nocturnes, and abyssal fog requiems (92–106 BPM half-time)
 * - Towns & Inns: slow, sad, atmospheric piano/cello/choir elegies (60–72 BPM) for reprieve
 */
const MUSIC_TRACKS: MusicTrackSpec[] = [
  // 0: CRYPT OF ASH (98 BPM · Foreboding Dark Cathedral Dirge — Pipe Organ, Low Choir & Cello)
  buildAnthemTrack({
    id: 'forTheAnswer',
    name: 'CRYPT OF ASH',
    bpm: 98,
    root: N.E2,
    progA: [0, 1, 0, 7], // bleak E Phrygian descent
    progB: [0, 8, 7, 1],
    progC: [0, 5, 1, 7],
    progD: [0, 1, 8, 7],
    leadIntervalsA: [12, -99, -99, -99, 13, -99, -99, -99, 12, -99, -99, 10, 7, -99, -99, -99],
    leadIntervalsC: [15, -99, -99, -99, 13, -99, 12, -99, 10, -99, -99, 8, 7, -99, -99, -99],
    guitarRiffA: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    guitarRiffC: [2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0],
    vocalChops: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  }),

  // 1: SUNKEN VAULT (96 BPM · Subterranean Dread March — Creeping Bass, Low Brass & Distant Bells)
  buildDiveTrack({
    id: 'dragonDive',
    name: 'SUNKEN VAULT',
    bpm: 96,
    root: N.D2,
    progA: [0, 0, 1, 0],
    progB: [0, 8, 1, 7],
    progC: [0, 6, 5, 1],
    progD: [8, 7, 1, 0],
    riffMain: [1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0],
    leadC: [13, -99, -99, -99, 12, -99, -99, -99, 8, -99, -99, -99, 7, -99, -99, -99],
  }),

  // 2: HOLLOW LABYRINTH (102 BPM · Cold Echoing Celesta, Dark String Drone & Ghostly Violin)
  buildAfterimageTrack({
    id: 'afterimageRush',
    name: 'HOLLOW LABYRINTH',
    bpm: 102,
    root: N.Fs2,
    progA: [0, 8, 0, 7],
    progB: [0, 5, 8, 7],
    progC: [8, 5, 1, 7],
    progD: [0, 1, 8, 0],
    vocalChops: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    arpPattern: [0, -1, -1, 1, -1, -1, 2, -1, -1, 3, -1, -1, 1, -1, -1, -1],
  }),

  // 3: ASHEN REPRIEVE (64 BPM · Town Elegy — Slow Fragile Felt Piano, Bowed Cello & Soprano Mist)
  buildElegyTrack({
    id: 'ashenReprieve',
    name: 'ASHEN REPRIEVE',
    bpm: 64,
    root: N.A2,
    progA: [0, 8, 5, 7],
    progB: [8, 10, 0, 7],
    progC: [5, 8, 10, 0],
    progD: [0, 7, 8, 5],
    pianoPattern: [0, -1, -1, 2, -1, -1, 3, -1, 5, -1, -1, 3, -1, -1, 2, -1],
    melodyA: [12, -99, -99, -99, 14, -99, -99, 12, 10, -99, -99, -99, 7, -99, -99, -99],
    melodyC: [15, -99, -99, -99, 14, -99, 12, -99, 10, -99, -99, -99, 12, -99, -99, -99],
  }),

  // 4: RAIN ON THE CRADLE (60 BPM · Town/Inn Elegy — Heartbreaking Slow Piano & White-Fog Strings)
  buildElegyTrack({
    id: 'rainOnTheCradle',
    name: 'RAIN ON THE CRADLE',
    bpm: 60,
    root: N.D2,
    progA: [0, 10, 8, 7],
    progB: [3, 8, 5, 7],
    progC: [8, 10, 12, 7],
    progD: [0, 5, 3, 7],
    pianoPattern: [0, -1, 3, -1, -1, -1, 5, -1, 2, -1, -1, -1, 4, -1, -1, -1],
    melodyA: [14, -99, -99, -99, -99, -99, 12, -99, 10, -99, -99, -99, 7, -99, -99, -99],
    melodyC: [12, -99, -99, -99, 15, -99, -99, 14, 12, -99, -99, -99, 10, -99, -99, -99],
  }),

  // 5: COLD OSSUARY (100 BPM · Hollow Labyrinth Nocturne — Sparse Bells & Deep Cello)
  buildAfterimageTrack({
    id: 'cradleHorizon',
    name: 'COLD OSSUARY',
    bpm: 100,
    root: N.D2,
    progA: [0, 1, 8, 7],
    progB: [0, 5, 1, 7],
    progC: [8, 7, 1, 0],
    progD: [0, 8, 7, 1],
    vocalChops: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    arpPattern: [0, -1, -1, -1, 2, -1, -1, 4, -1, -1, 3, -1, -1, 1, -1, -1],
  }),

  // 6: TOMB OF IRON (102 BPM · Foreboding Dark Cathedral Dirge — Looming Choir & Heavy Timpani)
  buildAnthemTrack({
    id: 'spiritOfMotherwill',
    name: 'TOMB OF IRON',
    bpm: 102,
    root: N.C2,
    progA: [0, 1, 8, 7],
    progB: [0, 6, 5, 1],
    progC: [8, 7, 1, 0],
    progD: [0, 1, 6, 0],
    leadIntervalsA: [7, -99, -99, -99, 8, -99, -99, -99, 12, -99, -99, 7, 3, -99, -99, -99],
    leadIntervalsC: [12, -99, -99, -99, 13, -99, 12, -99, 8, -99, -99, 7, 1, -99, -99, -99],
    guitarRiffA: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    guitarRiffC: [2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 1, 0],
    vocalChops: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  }),

  // 7: BLACK CATACOMBS (98 BPM · Subterranean Dread March — Low Horns & Slow War-Drums)
  buildDiveTrack({
    id: 'pantherOverdrive',
    name: 'BLACK CATACOMBS',
    bpm: 98,
    root: N.B1,
    progA: [0, 1, 0, 8],
    progB: [0, 5, 6, 1],
    progC: [8, 7, 1, 0],
    progD: [6, 5, 1, 0],
    riffMain: [2, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    leadC: [12, -99, -99, -99, 13, -99, -99, -99, 10, -99, -99, -99, 7, -99, 1, -99],
  }),

  // 8: SOMEONE ON THE SURFACE (68 BPM · Inn/Temple Elegy — Hollow Choir & Solitary Felt Piano)
  buildElegyTrack({
    id: 'cosmosEcho',
    name: 'SOMEONE ON THE SURFACE',
    bpm: 68,
    root: N.E2,
    progA: [0, 7, 8, 5],
    progB: [3, 7, 0, 10],
    progC: [5, 8, 7, 0],
    progD: [0, 10, 8, 7],
    pianoPattern: [0, -1, -1, 4, -1, -1, 5, -1, 3, -1, -1, 1, -1, -1, 2, -1],
    melodyA: [12, -99, -99, -99, 15, -99, -99, -99, 14, -99, -99, 12, 10, -99, -99, -99],
    melodyC: [14, -99, -99, -99, 12, -99, -99, 10, 7, -99, -99, -99, 10, -99, -99, -99],
  }),

  // 9: LONELY CORRIDOR (72 BPM · Town/Shrine Elegy — Misty Reflective Piano & Distant Wind Choir)
  buildElegyTrack({
    id: 'thinkerPulse',
    name: 'LONELY CORRIDOR',
    bpm: 72,
    root: N.F2,
    progA: [0, 3, 8, 7],
    progB: [5, 8, 10, 7],
    progC: [8, 10, 12, 10],
    progD: [3, 5, 0, 7],
    pianoPattern: [0, -1, 2, -1, -1, 4, -1, -1, 3, -1, 5, -1, -1, 2, -1, -1],
    melodyA: [10, -99, -99, 12, -99, -99, 14, -99, 12, -99, -99, 10, 7, -99, -99, -99],
    melodyC: [12, -99, -99, 15, -99, -99, 14, -99, 12, -99, -99, 10, 7, -99, -99, -99],
  }),

  // 10: VESPER OF BLOOD (104 BPM · Deep Dungeon Foreboding Cathedral Dirge)
  buildAnthemTrack({
    id: 'rememberVargada',
    name: 'VESPER OF BLOOD',
    bpm: 104,
    root: N.G2,
    progA: [0, 1, 8, 7],
    progB: [0, 6, 1, 7],
    progC: [8, 6, 1, 0],
    progD: [0, 1, 5, 7],
    leadIntervalsA: [13, -99, -99, -99, 12, -99, -99, -99, 8, -99, -99, 7, 3, -99, -99, -99],
    leadIntervalsC: [15, -99, -99, -99, 13, -99, 12, -99, 8, -99, -99, 7, 1, -99, -99, -99],
    guitarRiffA: [1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0],
    guitarRiffC: [2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0],
    vocalChops: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  }),

  // 11: FROSTED SANCTUM (100 BPM · Cold Labyrinth Nocturne — Ghostly Music-Box & Dark Cello)
  buildAfterimageTrack({
    id: 'scorcherAcid',
    name: 'FROSTED SANCTUM',
    bpm: 100,
    root: N.Gs2,
    progA: [0, 1, 8, 0],
    progB: [0, 5, 8, 7],
    progC: [1, 8, 7, 0],
    progD: [0, 1, 0, 7],
    vocalChops: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    arpPattern: [0, -1, -1, 3, -1, -1, 1, -1, -1, 4, -1, -1, 2, -1, -1, -1],
  }),

  // 12: FALL INTO HAZE (94 BPM · Abyssal Fog Requiem — Deep Cavern Drone, Bells & Distant Echoes)
  buildHazeTrack({
    id: 'fallIntoHaze',
    name: 'FALL INTO HAZE',
    bpm: 94,
    root: N.Eb2,
    progA: [0, 1, 8, 0],
    progB: [0, 8, 1, 7],
    progC: [8, 5, 1, 0],
    progD: [0, 1, 8, 7],
    arpPattern: [0, -1, -1, -1, -1, 2, -1, -1, -1, -1, 3, -1, -1, -1, -1, -1],
    leadB: [12, -99, -99, -99, -99, -99, 13, -99, 10, -99, -99, -99, 7, -99, -99, -99],
  }),

  // 13: ABYSSAL THRESHOLD (104 BPM · Endgame Foreboding Requiem Dirge)
  buildAnthemTrack({
    id: 'zeroAltitude',
    name: 'ABYSSAL THRESHOLD',
    bpm: 104,
    root: N.Fs2,
    progA: [0, 1, 6, 7],
    progB: [0, 8, 1, 7],
    progC: [1, 8, 7, 0],
    progD: [0, 6, 1, 0],
    leadIntervalsA: [12, -99, -99, -99, 13, -99, -99, -99, 10, -99, -99, 8, 7, -99, -99, -99],
    leadIntervalsC: [15, -99, -99, -99, 13, -99, 12, -99, 8, -99, -99, 7, 1, -99, -99, -99],
    guitarRiffA: [1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0],
    guitarRiffC: [2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0],
    vocalChops: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  }),

  // 14: SILENT TITLE SLOT (kept at final index so TITLE_TRACK_INDEX stays valid; title screen remains silent)
  {
    id: TITLE_THEME_ID,
    name: TITLE_THEME_NAME,
    mood: 'breakbeat',
    bpm: TITLE_THEME_BPM,
    bassOffsets: new Array(16).fill(-99),
    vocalChops: new Array(16).fill(0),
    arpPattern: new Array(16).fill(-1),
    acidQ: 2,
    sections: [
      {
        roots: [N.D2, N.D2, N.D2, N.D2],
        choirChords: [[N.D4, N.A4, N.F5], [N.D4, N.A4, N.F5], [N.D4, N.A4, N.F5], [N.D4, N.A4, N.F5]],
        arpScale: [N.D4, N.F4, N.A4, N.C5, N.D5, N.F5],
        leadMotif: new Array(16).fill(0),
        guitarRiff: new Array(16).fill(0),
        vowel: 'oo',
        intensity: 0,
      },
      {
        roots: [N.D2, N.D2, N.D2, N.D2],
        choirChords: [[N.D4, N.A4, N.F5], [N.D4, N.A4, N.F5], [N.D4, N.A4, N.F5], [N.D4, N.A4, N.F5]],
        arpScale: [N.D4, N.F4, N.A4, N.C5, N.D5, N.F5],
        leadMotif: new Array(16).fill(0),
        guitarRiff: new Array(16).fill(0),
        vowel: 'oo',
        intensity: 0,
      },
      {
        roots: [N.D2, N.D2, N.D2, N.D2],
        choirChords: [[N.D4, N.A4, N.F5], [N.D4, N.A4, N.F5], [N.D4, N.A4, N.F5], [N.D4, N.A4, N.F5]],
        arpScale: [N.D4, N.F4, N.A4, N.C5, N.D5, N.F5],
        leadMotif: new Array(16).fill(0),
        guitarRiff: new Array(16).fill(0),
        vowel: 'oo',
        intensity: 0,
      },
      {
        roots: [N.D2, N.D2, N.D2, N.D2],
        choirChords: [[N.D4, N.A4, N.F5], [N.D4, N.A4, N.F5], [N.D4, N.A4, N.F5], [N.D4, N.A4, N.F5]],
        arpScale: [N.D4, N.F4, N.A4, N.C5, N.D5, N.F5],
        leadMotif: new Array(16).fill(0),
        guitarRiff: new Array(16).fill(0),
        vowel: 'oo',
        intensity: 0,
      },
    ],
  },
];

export const TITLE_TRACK_INDEX = MUSIC_TRACKS.length - 1;
export const MUSIC_TRACK_COUNT = MUSIC_TRACKS.length;

export function getTrackBpmForIndex(idx: number): number {
  return MUSIC_TRACKS[idx]?.bpm ?? TITLE_THEME_BPM;
}

export function getTrackMoodForIndex(idx: number): MusicMood {
  return MUSIC_TRACKS[idx]?.mood ?? 'breakbeat';
}

/**
 * Deterministic ACFA soundtrack selector across gameplay modes, biomes, skies, and depths.
 * - Towns & Taverns: ALWAYS slow, heartbreakingly sad atmospheric elegies (60–72 BPM) for reprieve.
 * - Dungeons: faithful misty 4 the Answer / Dragon Dive / Afterimage / Fall Into Haze tracks.
 */
export function selectTrackIndexForSetting(
  mode: LocationMode,
  seed: number,
  skyTheme?: SkyboxTheme,
  biome?: DungeonBiome,
  depth = 0,
  prevTrackIndex = -1,
): number {
  let pool: number[];
  if (mode === 'tavern') {
    // Inns, temples & quiet interiors: ultra-slow sad felt piano & floating choir
    pool = [4, 8, 9, 3];
  } else if (mode === 'town') {
    // Towns: slow, mournful, atmospheric PS2 reprieve (60–72 BPM)
    if (
      skyTheme === 'bloodCloudHorizon' ||
      skyTheme === 'meatVeinedCumulus' ||
      skyTheme === 'bleedingSkyWound' ||
      skyTheme === 'bleedingCoronaEclipse' ||
      skyTheme === 'redNightFurnace' ||
      skyTheme === 'violetCraterAurora'
    ) {
      pool = [4, 8, 3, 9];
    } else {
      pool = [3, 4, 9, 8];
    }
  } else {
    // Dungeons & Opening Nightmare: faithful 4 the Answer / Dragon Dive / Afterimage / Fall Into Haze
    if (
      biome === 'abyss' ||
      biome === 'meat' ||
      biome === 'crimson_sanctuary' ||
      biome === 'obsidian_citadel' ||
      depth >= 4
    ) {
      pool = [10, 11, 13, 7, 0];
    } else if (
      biome === 'castle' ||
      biome === 'basalt_columns' ||
      biome === 'crypt' ||
      biome === 'bone'
    ) {
      pool = [12, 1, 6, 0, 7];
    } else if (
      biome === 'salt_flats' ||
      biome === 'crystal_caverns' ||
      biome === 'ice' ||
      biome === 'fungal_grotto'
    ) {
      pool = [2, 5, 11, 12, 0];
    } else if (depth >= 2) {
      pool = [0, 1, 2, 5, 6, 7, 10, 13];
    } else {
      pool = [12, 2, 0, 1, 5, 6];
    }
  }

  const hash = Math.abs(
    Math.imul(seed | 0, 2654435761) +
      depth * 31 +
      (mode === 'tavern' ? 17 : mode === 'dungeon' ? 7 : 3),
  );
  let pick = pool[hash % pool.length];
  if (pick === prevTrackIndex && pool.length > 1) {
    pick = pool[(hash + 1) % pool.length];
  }
  return pick;
}

const AUDIO_VOLS_KEY = 'sarxolith_audio_vols_v1';
const MUSIC_PRESENCE_BOOST = 0.92;
const MAX_ACTIVE_MUSIC_SOURCES = 42;

const MOOD_LOUDNESS_TRIM: Record<MusicMood, number> = {
  acfa_anthem: 0.98,
  acfa_dive: 0.98,
  acfa_afterimage: 1.0,
  acfa_haze: 1.04,
  acfa_elegy: 1.08,
  breakbeat: 0.96,
};

function clampVol(v: number): number {
  if (!Number.isFinite(v)) return 0.85;
  return Math.max(0, Math.min(1, v));
}

export class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicPreGain: GainNode | null = null;
  private musicLeveler: DynamicsCompressorNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  // Per-track haze reverb & feedback delay sends (cleanly disposed on track change)
  private hazeReverb: ConvolverNode | null = null;
  private hazeReverbSend: GainNode | null = null;
  private hazeReverbWet: GainNode | null = null;
  private hazeDelayNode: DelayNode | null = null;
  private hazeDelayFb: GainNode | null = null;
  private hazeDelaySend: GainNode | null = null;
  private hazeDelayWet: GainNode | null = null;
  private currentDelayTime = 0;
  private cachedReverbIr: AudioBuffer | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private masterVolume = 0.92;
  private musicVolume = 0.9;
  private sfxVolume = 0.78;
  private trackBus: GainNode | null = null;
  private activeMusicSources: Set<AudioScheduledSourceNode> = new Set();
  private musicTimer: number | null = null;
  private musicSuppressed = true;
  private nextStepTime = 0;
  private musicStep = 0;
  private musicIntensity = 0;
  private trackIndex = TITLE_TRACK_INDEX;
  private manualTrackLock = false;
  private lastSettingKey = '';

  constructor() {
    this.loadVolumes();
  }

  public isMusicSuppressed(): boolean {
    return this.musicSuppressed;
  }

  private loadVolumes(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(AUDIO_VOLS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<{
        master: number;
        music: number;
        sfx: number;
        muted: boolean;
      }>;
      if (typeof parsed.master === 'number') this.masterVolume = clampVol(parsed.master);
      if (typeof parsed.music === 'number') this.musicVolume = clampVol(parsed.music);
      if (typeof parsed.sfx === 'number') this.sfxVolume = clampVol(parsed.sfx);
      if (typeof parsed.muted === 'boolean') this.muted = parsed.muted;
    } catch {
      // ignore storage errors
    }
  }

  private saveVolumes(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        AUDIO_VOLS_KEY,
        JSON.stringify({
          master: this.masterVolume,
          music: this.musicVolume,
          sfx: this.sfxVolume,
          muted: this.muted,
        }),
      );
    } catch {
      // ignore storage errors
    }
  }

  private syncGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const track = MUSIC_TRACKS[this.trackIndex] ?? MUSIC_TRACKS[0];
    const moodTrim = MOOD_LOUDNESS_TRIM[track.mood] ?? 1.0;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.02);
    }
    if (this.musicPreGain) {
      this.musicPreGain.gain.setTargetAtTime(moodTrim, now, 0.04);
    }
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * MUSIC_PRESENCE_BOOST, now, 0.02);
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 1.1, now, 0.02);
    }
  }

  private ensureBuses(ctx: AudioContext): void {
    if (this.masterGain && this.musicGain && this.sfxGain && this.musicPreGain) return;
    // Brickwall master safety limiter so output NEVER clips into digital static
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-4, ctx.currentTime);
    compressor.knee.setValueAtTime(8, ctx.currentTime);
    compressor.ratio.setValueAtTime(14, ctx.currentTime);
    compressor.attack.setValueAtTime(0.002, ctx.currentTime);
    compressor.release.setValueAtTime(0.14, ctx.currentTime);

    // Gentle transparent music glue compressor
    const musicLeveler = ctx.createDynamicsCompressor();
    musicLeveler.threshold.setValueAtTime(-16, ctx.currentTime);
    musicLeveler.knee.setValueAtTime(18, ctx.currentTime);
    musicLeveler.ratio.setValueAtTime(3.0, ctx.currentTime);
    musicLeveler.attack.setValueAtTime(0.015, ctx.currentTime);
    musicLeveler.release.setValueAtTime(0.22, ctx.currentTime);

    const track = MUSIC_TRACKS[this.trackIndex] ?? MUSIC_TRACKS[0];
    const moodTrim = MOOD_LOUDNESS_TRIM[track.mood] ?? 1.0;

    const master = ctx.createGain();
    const musicPre = ctx.createGain();
    const music = ctx.createGain();
    const sfx = ctx.createGain();

    master.gain.setValueAtTime(this.muted ? 0 : this.masterVolume, ctx.currentTime);
    musicPre.gain.setValueAtTime(moodTrim, ctx.currentTime);
    music.gain.setValueAtTime(this.musicVolume * MUSIC_PRESENCE_BOOST, ctx.currentTime);
    sfx.gain.setValueAtTime(this.sfxVolume * 1.1, ctx.currentTime);

    musicPre.connect(musicLeveler);
    musicLeveler.connect(music);
    music.connect(master);
    sfx.connect(master);
    master.connect(compressor);
    compressor.connect(ctx.destination);

    this.compressor = compressor;
    this.musicLeveler = musicLeveler;
    this.masterGain = master;
    this.musicPreGain = musicPre;
    this.musicGain = music;
    this.sfxGain = sfx;
  }

  private musicOut(ctx: AudioContext): AudioNode {
    this.ensureBuses(ctx);
    if (!this.trackBus) {
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(1.0, ctx.currentTime);
      bus.connect(this.musicPreGain ?? this.musicGain ?? ctx.destination);
      this.trackBus = bus;
    }
    return this.trackBus;
  }

  /**
   * Velvety 2.1-second dark-cathedral reverb.
   * CRITICAL: `conv.normalize = false` prevents Web Audio from auto-boosting our
   * dark low-passed IR by +20dB (which previously saturated the bus into static!).
   */
  private getHazeReverbSend(ctx: AudioContext): AudioNode {
    if (this.hazeReverbSend) return this.hazeReverbSend;
    const out = this.musicOut(ctx);
    const send = ctx.createGain();
    send.gain.setValueAtTime(1.0, ctx.currentTime);

    if (!this.cachedReverbIr || this.cachedReverbIr.sampleRate !== ctx.sampleRate) {
      const irLen = Math.floor(ctx.sampleRate * 2.1);
      const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        let lp1 = 0;
        let lp2 = 0;
        let lp3 = 0;
        let energy = 0;
        for (let i = 0; i < irLen; i++) {
          const t = i / irLen;
          const fadeIn = Math.min(1, i / (ctx.sampleRate * 0.045));
          const env = Math.pow(1 - t, 2.6) * fadeIn;
          const raw = (Math.random() * 2 - 1) * env;
          // Three-pole air absorption keeps the cathedral tail dark, smooth, and 100% hiss-free
          lp1 = lp1 * 0.78 + raw * 0.22;
          lp2 = lp2 * 0.74 + lp1 * 0.26;
          lp3 = lp3 * 0.70 + lp2 * 0.30;
          d[i] = lp3;
          energy += lp3 * lp3;
        }
        // Sample-rate-independent L2 energy normalization guarantees identical safe headroom across 44.1/48/96kHz
        const normScale = 0.62 / Math.sqrt(Math.max(1e-6, energy));
        for (let i = 0; i < irLen; i++) {
          d[i] *= normScale;
        }
      }
      this.cachedReverbIr = ir;
    }

    const conv = ctx.createConvolver();
    conv.normalize = false;
    conv.buffer = this.cachedReverbIr;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(175, ctx.currentTime);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1950, ctx.currentTime);

    const wet = ctx.createGain();
    wet.gain.setValueAtTime(0.32, ctx.currentTime);

    send.connect(conv).connect(hp).connect(lp).connect(wet).connect(out);
    this.hazeReverb = conv;
    this.hazeReverbSend = send;
    this.hazeReverbWet = wet;
    return send;
  }

  /**
   * Dark cathedral tape echo send.
   * Only updates `delayTime` when track tempo actually changes (never per-step, preventing zipper static!).
   */
  private getHazeDelaySend(ctx: AudioContext, stepSec: number): AudioNode {
    const targetDelay = Math.min(0.85, Math.max(0.14, stepSec * 3));
    if (this.hazeDelaySend && this.hazeDelayNode) {
      if (Math.abs(targetDelay - this.currentDelayTime) > 0.005) {
        this.currentDelayTime = targetDelay;
        this.hazeDelayNode.delayTime.setTargetAtTime(targetDelay, ctx.currentTime, 0.08);
      }
      return this.hazeDelaySend;
    }
    const out = this.musicOut(ctx);
    const send = ctx.createGain();
    send.gain.setValueAtTime(1.0, ctx.currentTime);

    const delay = ctx.createDelay(1.0);
    this.currentDelayTime = targetDelay;
    delay.delayTime.setValueAtTime(targetDelay, ctx.currentTime);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(220, ctx.currentTime);

    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1320, ctx.currentTime);
    filt.Q.setValueAtTime(0.6, ctx.currentTime);

    const fb = ctx.createGain();
    fb.gain.setValueAtTime(0.28, ctx.currentTime);

    const wet = ctx.createGain();
    wet.gain.setValueAtTime(0.24, ctx.currentTime);

    send.connect(delay);
    delay.connect(hp).connect(filt);
    filt.connect(fb).connect(delay);
    filt.connect(wet).connect(out);

    this.hazeDelaySend = send;
    this.hazeDelayNode = delay;
    this.hazeDelayFb = fb;
    this.hazeDelayWet = wet;
    return send;
  }

  private trackSource<T extends AudioScheduledSourceNode>(src: T, disconnectNode?: AudioNode): T {
    this.activeMusicSources.add(src);
    src.onended = () => {
      this.activeMusicSources.delete(src);
      if (disconnectNode) {
        try {
          disconnectNode.disconnect();
        } catch {
          // ignore disconnect edge cases
        }
      }
    };
    return src;
  }

  private canSpawnVoice(priority: 'high' | 'normal' = 'normal'): boolean {
    const cap = priority === 'high' ? MAX_ACTIVE_MUSIC_SOURCES + 10 : MAX_ACTIVE_MUSIC_SOURCES;
    return this.activeMusicSources.size < cap;
  }

  private killActiveTrackVoices(fadeSec = 0.065): void {
    const ctx = this.ctx;
    const oldBus = this.trackBus;
    const oldSources = this.activeMusicSources;
    this.trackBus = null;
    this.activeMusicSources = new Set();

    const oldRevWet = this.hazeReverbWet;
    const oldRevSend = this.hazeReverbSend;
    const oldRevConv = this.hazeReverb;
    this.hazeReverbWet = null;
    this.hazeReverbSend = null;
    this.hazeReverb = null;

    const oldDelWet = this.hazeDelayWet;
    const oldDelSend = this.hazeDelaySend;
    const oldDelNode = this.hazeDelayNode;
    const oldDelFb = this.hazeDelayFb;
    this.hazeDelayWet = null;
    this.hazeDelaySend = null;
    this.hazeDelayNode = null;
    this.hazeDelayFb = null;
    this.currentDelayTime = 0;

    if (!ctx) return;
    const now = ctx.currentTime;

    for (const node of [oldBus, oldRevWet, oldDelWet, oldDelFb]) {
      if (!node) continue;
      try {
        node.gain.cancelScheduledValues(now);
        node.gain.setValueAtTime(Math.max(0.0001, node.gain.value), now);
        node.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
      } catch {
        // ignore audio param edge cases
      }
    }

    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        for (const n of [oldBus, oldRevSend, oldRevConv, oldRevWet, oldDelSend, oldDelNode, oldDelFb, oldDelWet]) {
          try {
            n?.disconnect();
          } catch {
            // ignore disconnect errors
          }
        }
      }, Math.round((fadeSec + 0.06) * 1000));
    }

    for (const src of oldSources) {
      try {
        src.stop(now + fadeSec + 0.015);
      } catch {
        // already stopped
      }
    }
    oldSources.clear();
  }

  private sfxOut(ctx: AudioContext): AudioNode {
    this.ensureBuses(ctx);
    return this.sfxGain ?? ctx.destination;
  }

  public getVolumes(): { master: number; music: number; sfx: number } {
    return {
      master: this.masterVolume,
      music: this.musicVolume,
      sfx: this.sfxVolume,
    };
  }

  public setMasterVolume(v: number): void {
    this.masterVolume = clampVol(v);
    this.syncGains();
    this.saveVolumes();
  }

  public setMusicVolume(v: number): void {
    this.musicVolume = clampVol(v);
    this.syncGains();
    this.saveVolumes();
  }

  public setSfxVolume(v: number): void {
    this.sfxVolume = clampVol(v);
    this.syncGains();
    this.saveVolumes();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.syncGains();
    this.saveVolumes();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.syncGains();
    this.saveVolumes();
    return this.muted;
  }

  public getTrackName(): string {
    return MUSIC_TRACKS[this.trackIndex]?.name ?? TITLE_THEME_NAME;
  }

  public getTrackMood(): MusicMood {
    return MUSIC_TRACKS[this.trackIndex]?.mood ?? 'breakbeat';
  }

  public getTrackIndex(): number {
    return this.trackIndex;
  }

  public getTrackBpm(): number {
    return MUSIC_TRACKS[this.trackIndex]?.bpm ?? TITLE_THEME_BPM;
  }

  public nextTrack(): string {
    this.manualTrackLock = true;
    const playableCount = Math.max(1, MUSIC_TRACKS.length - 1);
    this.trackIndex = (this.trackIndex + 1) % playableCount;
    this.musicStep = 0;
    this.restartMusicInterval();
    return this.getTrackName();
  }

  public setTitleMusic(): void {
    // Title screen stays completely silent until gameplay begins
    this.musicSuppressed = true;
    this.trackIndex = TITLE_TRACK_INDEX;
    this.lastSettingKey = 'title:vargada';
    this.manualTrackLock = false;
    this.stopMusic();
  }

  public setMusicForLocation(
    mode: LocationMode,
    seed = 0,
    skyTheme?: SkyboxTheme,
    biome?: DungeonBiome,
    depth = 0,
  ): void {
    const wasSuppressed = this.musicSuppressed;
    this.musicSuppressed = false;
    const settingKey = `${mode}:${seed}:${skyTheme ?? ''}:${biome ?? ''}:${depth}`;
    if (
      !wasSuppressed &&
      settingKey === this.lastSettingKey &&
      !this.manualTrackLock &&
      this.trackIndex !== TITLE_TRACK_INDEX
    ) {
      return;
    }
    this.lastSettingKey = settingKey;
    this.manualTrackLock = false;
    const nextIdx = selectTrackIndexForSetting(mode, seed, skyTheme, biome, depth, this.trackIndex);
    if (nextIdx !== this.trackIndex || wasSuppressed) {
      this.trackIndex = nextIdx;
      this.musicStep = 0;
      if (this.musicTimer !== null) {
        this.restartMusicInterval();
      } else if (this.ctx) {
        this.startEuropopMusic();
      }
    }
  }

  public setMusicIntensity(depth: number, skyTheme?: SkyboxTheme, biome?: DungeonBiome): void {
    this.musicIntensity = Math.max(0, Math.min(3, depth - 1));
    if (!this.manualTrackLock) {
      const nextIdx = selectTrackIndexForSetting(
        'dungeon',
        depth * 131 + 19,
        skyTheme,
        biome,
        depth,
        this.trackIndex,
      );
      if (nextIdx !== this.trackIndex) {
        this.trackIndex = nextIdx;
        this.musicStep = 0;
        this.restartMusicInterval();
      }
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.ensureBuses(this.ctx);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.whiteNoiseBuffer = this.createWhiteNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.syncGains();
    if (!this.musicSuppressed) {
      this.startEuropopMusic();
    }
  }

  public startEerieMusic(): void {
    this.startEuropopMusic();
  }

  private restartMusicInterval(): void {
    this.killActiveTrackVoices(0.065);
    this.syncGains();
    if (this.musicSuppressed || this.musicTimer === null) return;
    this.stopMusic();
    this.startEuropopMusic();
  }

  public startEuropopMusic(): void {
    if (typeof window === 'undefined') return;
    if (this.musicSuppressed) return;
    const win = window as unknown as { __sarxolithActiveAudio?: RetroAudioEngine };
    if (win.__sarxolithActiveAudio && win.__sarxolithActiveAudio !== this) {
      win.__sarxolithActiveAudio.stopMusic();
    }
    win.__sarxolithActiveAudio = this;

    if (this.musicTimer !== null) return;
    this.syncGains();
    this.nextStepTime = 0;

    this.musicTimer = window.setInterval(() => {
      this.pumpMusicScheduler();
    }, 35);
    this.pumpMusicScheduler();
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.nextStepTime = 0;
    this.killActiveTrackVoices(0.055);
  }

  public dispose(): void {
    this.stopMusic();
    if (typeof window !== 'undefined') {
      const win = window as unknown as { __sarxolithActiveAudio?: RetroAudioEngine };
      if (win.__sarxolithActiveAudio === this) {
        delete win.__sarxolithActiveAudio;
      }
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.musicPreGain = null;
      this.musicLeveler = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.compressor = null;
      this.hazeReverb = null;
      this.hazeReverbSend = null;
      this.hazeReverbWet = null;
      this.hazeDelayNode = null;
      this.hazeDelayFb = null;
      this.hazeDelaySend = null;
      this.hazeDelayWet = null;
      this.currentDelayTime = 0;
      this.cachedReverbIr = null;
      this.whiteNoiseBuffer = null;
    }
  }

  private pumpMusicScheduler(): void {
    const ctx = this.ready();
    if (!ctx || this.musicSuppressed) return;
    const track = MUSIC_TRACKS[this.trackIndex] ?? MUSIC_TRACKS[0];
    if (this.trackIndex === TITLE_TRACK_INDEX) return;

    const stepSec = 60 / track.bpm / 4;
    const now = ctx.currentTime;

    // Never schedule steps in the past! Resync cleanly ahead of `now` if a frame stalled.
    if (this.nextStepTime <= 0 || this.nextStepTime < now + 0.015) {
      this.nextStepTime = now + 0.03;
    }

    const lookaheadEnd = now + 0.11;
    let guard = 0;
    while (this.nextStepTime < lookaheadEnd && guard < 2) {
      this.scheduleAcfaStep(ctx, track, this.nextStepTime, this.musicStep);
      this.nextStepTime += stepSec;
      this.musicStep = (this.musicStep + 1) % 256;
      guard++;
    }
  }

  // =========================================================================
  // ZERO-STATIC FOREBODING DUNGEON & MELANCHOLY TOWN SYNTH ENGINE
  // - Zero per-note WaveShapers, zero white-noise drum bursts, bounded voice
  //   count, clean node teardown, and safe low-Q warm filtering throughout.
  // =========================================================================

  private scheduleAcfaStep(
    ctx: AudioContext,
    track: MusicTrackSpec,
    now: number,
    rawStep: number,
  ): void {
    const stepSec = 60 / track.bpm / 4;
    const barDur = stepSec * 16;
    const sectionIdx = Math.floor(rawStep / 64) % 4;
    const stepInSection = rawStep % 64;
    const barInSection = Math.floor(stepInSection / 16);
    const stepInBar = rawStep % 16;

    const sec = track.sections[sectionIdx];
    const root = sec.roots[barInSection % sec.roots.length];
    const chord = sec.choirChords[barInSection % sec.choirChords.length];
    const isElegy = track.mood === 'acfa_elegy';
    const isAnthem = track.mood === 'acfa_anthem';
    const isDive = track.mood === 'acfa_dive';
    const isAfterimage = track.mood === 'acfa_afterimage';
    const isHaze = track.mood === 'acfa_haze';

    const intensity = isElegy
      ? sec.intensity
      : Math.min(2, sec.intensity + (this.musicIntensity >= 2 && sectionIdx === 2 ? 1 : 0));

    const out = this.musicOut(ctx);
    const revSend = this.getHazeReverbSend(ctx);
    const delSend = this.getHazeDelaySend(ctx, stepSec);

    // ---------------------------------------------------------------------
    // TOWN / INN ELEGIES: Slow, fragile sad felt piano, warm strings & mist
    // ---------------------------------------------------------------------
    if (isElegy) {
      if (stepInBar === 0) {
        for (let i = 0; i < chord.length; i++) {
          this.playAcfaChoirVoice(
            ctx,
            chord[i],
            now,
            barDur * 0.98,
            0.036 * (i === 2 ? 0.68 : 1.0),
            sec.vowel,
            out,
            revSend,
          );
        }
        this.playAcfaWarmPad(ctx, root * 2, now, barDur * 0.98, 0.048, out, revSend);
        this.playSubBassNote(ctx, root, now, barDur * 0.92, 0.068, out);
      } else if (stepInBar === 8 && track.bassOffsets[stepInBar] > -90) {
        this.playSubBassNote(ctx, semi(root, track.bassOffsets[stepInBar]), now, barDur * 0.45, 0.048, out);
      }

      const arpIdx = track.arpPattern[stepInBar];
      if (arpIdx >= 0) {
        const aFreq = sec.arpScale[arpIdx % sec.arpScale.length];
        this.playAcfaFeltPiano(ctx, aFreq, now, stepSec * 4.2, 0.072, out, revSend, delSend);
      }

      const leadHz = sec.leadMotif[stepInBar];
      if (leadHz > 0) {
        let gapSteps = 1;
        for (let k = 1; k < 10 && stepInBar + k < 16; k++) {
          if (sec.leadMotif[stepInBar + k] > 0) break;
          gapSteps++;
        }
        const lDur = Math.min(stepSec * 6.0, Math.max(stepSec * 1.4, gapSteps * stepSec * 0.95));
        this.playAcfaFeltPiano(ctx, leadHz, now, lDur * 1.35, 0.082, out, revSend, delSend);
      }

      if (intensity >= 1 && stepInBar === 0 && barInSection % 2 === 0) {
        this.playSubterraneanDrum(ctx, now, 0.062, true, out, revSend);
      }
      return;
    }

    // ---------------------------------------------------------------------
    // FOREBODING DUNGEON ENGINE (Zero static, lean voice count, deep dread)
    // ---------------------------------------------------------------------
    const isOddBar = barInSection % 2 === 1;

    // 1. DEEP SUBTERRANEAN ORGAN / CONTRABASS DRONE & DARK LITURGICAL CHOIR (Bar downbeat)
    if (stepInBar === 0) {
      // Constant oppressive low drone anchor (subtle detuned bowed cello/organ pedal)
      this.playForebodingDrone(ctx, root, now, barDur * 1.04, isHaze ? 0.088 : 0.082, out, revSend);

      // Solemn dark choir chord swell (only 2-note hollow voicing to keep mix clear & spacious)
      const playChoir =
        isAnthem ||
        (isHaze && (barInSection % 2 === 0 || intensity >= 1)) ||
        (isAfterimage && intensity >= 1) ||
        (isDive && sectionIdx >= 1);
      if (playChoir) {
        const choirVol = isAnthem ? 0.048 : isHaze ? 0.044 : 0.036;
        this.playDarkChoirVoice(ctx, chord[0], now, barDur * 0.96, choirVol, sec.vowel, out, revSend);
        this.playDarkChoirVoice(
          ctx,
          chord[isOddBar ? 2 : 1],
          now + stepSec * 0.5,
          barDur * 0.9,
          choirVol * 0.85,
          sec.vowel,
          out,
          revSend,
        );
      }

      // Distant tolling cathedral bell on every 2-bar or section entrance
      if (barInSection === 0 || (barInSection === 2 && (isAnthem || isHaze))) {
        const bellHz = semi(root * 4, barInSection === 0 ? 0 : 7);
        this.playCathedralBell(ctx, bellHz, now, barDur * 0.92, isHaze ? 0.056 : 0.046, out, revSend);
      }
    }

    // 2. OMINOUS LOW BRASS / TOMB HORN SWELLS (replaces noisy fuzz guitars!)
    const swellHit = sec.guitarRiff[stepInBar];
    if (swellHit > 0) {
      const hornDur = swellHit === 2 ? stepSec * 7.5 : stepSec * 5.2;
      const hornVol = swellHit === 2 ? 0.072 : 0.052;
      const hornRoot = isOddBar && sectionIdx === 2 ? semi(root * 2, 1) : root * 2;
      this.playOminousBrassSwell(ctx, hornRoot, now, hornDur, hornVol, out, revSend);
    }

    // 3. CREEPING LOW BOWED BASS OSTINATO
    const bassOff = track.bassOffsets[stepInBar];
    if (bassOff > -90 && (stepInBar > 0 || isDive)) {
      const bFreq = semi(root, bassOff);
      const bDur = isDive ? stepSec * 3.6 : stepSec * 4.8;
      this.playSubBassNote(ctx, bFreq, now, bDur, isDive ? 0.082 : 0.068, out);
    }

    // 4. COLD SUBTERRANEAN CELESTA / MUSIC-BOX / HOLLOW CHIME MOTIFS
    const arpIdx = track.arpPattern[stepInBar];
    if (arpIdx >= 0) {
      const aFreq = sec.arpScale[arpIdx % sec.arpScale.length];
      if (isAfterimage) {
        // Hypnotic ghostly music-box / celesta echoing through cold halls
        this.playEerieMusicBox(ctx, aFreq, now, stepSec * 3.8, 0.058, out, revSend, delSend);
      } else if (isHaze || isDive) {
        // Distant hollow bell / stone-chamber chime
        this.playEerieMusicBox(ctx, aFreq * 0.5, now, stepSec * 4.4, 0.044, out, revSend, delSend);
      } else if (isAnthem && intensity >= 1) {
        this.playEerieMusicBox(ctx, aFreq, now, stepSec * 3.4, 0.038, out, revSend, delSend);
      }
    }

    // 5. HAUNTING WEEPING CELLO / SPECTRAL SOLO MELODY
    const leadHz = sec.leadMotif[stepInBar];
    if (leadHz > 0) {
      let gapSteps = 1;
      for (let k = 1; k < 10 && stepInBar + k < 16; k++) {
        if (sec.leadMotif[stepInBar + k] > 0) break;
        gapSteps++;
      }
      const lDur = Math.min(stepSec * 6.8, Math.max(stepSec * 2.2, gapSteps * stepSec * 0.94));
      const lVol = isAfterimage ? 0.062 : isHaze ? 0.058 : 0.064;
      this.playHauntingStrings(ctx, leadHz, now, lDur, lVol, out, revSend, delSend);
    }

    // 6. SUBTLE, PURELY TONAL DISTANT DUNGEON MONSTER ECHOES (zero white-noise static!)
    const monsterStep =
      rawStep === 26 ||
      rawStep === 86 ||
      rawStep === 148 ||
      rawStep === 212;
    if (monsterStep) {
      const variant = (Math.floor(rawStep / 48) + this.trackIndex) % 3;
      this.playDungeonMonsterNoise(ctx, now, variant, root, out, revSend);
    }

    // 7. SPARSE HEAVY SUBTERRANEAN TIMPANI / WAR-DRUM HEARTBEAT & HOLLOW STONE KNOCKS
    this.scheduleForebodingPercussion(
      ctx,
      track.mood,
      now,
      sectionIdx,
      barInSection,
      stepInBar,
      intensity,
      out,
      revSend,
    );
  }

  private scheduleForebodingPercussion(
    ctx: AudioContext,
    mood: MusicMood,
    now: number,
    sectionIdx: number,
    barInSection: number,
    stepInBar: number,
    intensity: number,
    out: AudioNode,
    revSend: AudioNode,
  ): void {
    const isOddBar = barInSection % 2 === 1;

    if (mood === 'acfa_haze') {
      // Ultra-sparse cavernous heartbeat & solitary distant stone knock
      if (stepInBar === 0 && (!isOddBar || intensity >= 1)) {
        this.playSubterraneanDrum(ctx, now, 0.095, true, out, revSend);
      }
      if (stepInBar === 10 && intensity >= 1) {
        this.playHollowKnock(ctx, now, 0.036, 420 + barInSection * 55, out, revSend);
      }
      return;
    }

    if (mood === 'acfa_afterimage') {
      // Slow creeping subterranean pulse + uncanny hollow bone/wood knock
      if (stepInBar === 0 || (intensity >= 1 && stepInBar === 10)) {
        this.playSubterraneanDrum(ctx, now, stepInBar === 0 ? 0.1 : 0.068, true, out, revSend);
      }
      if (stepInBar === 6 || (isOddBar && stepInBar === 14)) {
        this.playHollowKnock(ctx, now, 0.034, 580 + (stepInBar * 35), out, revSend);
      }
      return;
    }

    if (mood === 'acfa_dive') {
      // Heavy stalking dread march — deep muffled timpani + solemn low double-thud
      if (stepInBar === 0 || stepInBar === 8 || (intensity >= 1 && isOddBar && stepInBar === 12)) {
        this.playSubterraneanDrum(ctx, now, stepInBar === 0 ? 0.125 : 0.088, false, out, revSend);
      }
      if (intensity >= 1 && (stepInBar === 4 || stepInBar === 14)) {
        this.playHollowKnock(ctx, now, 0.04, 360 + barInSection * 40, out, revSend);
      }
      return;
    }

    // `acfa_anthem`: Dark Cathedral Dirge — crushing slow funeral timpani
    if (sectionIdx === 3) {
      if (stepInBar === 0 && barInSection === 0) {
        this.playSubterraneanDrum(ctx, now, 0.13, false, out, revSend);
      }
      return;
    }
    if (stepInBar === 0 || (intensity >= 1 && stepInBar === 8) || (intensity >= 2 && stepInBar === 12)) {
      this.playSubterraneanDrum(ctx, now, stepInBar === 0 ? 0.125 : 0.085, false, out, revSend);
    }
    if (intensity >= 1 && stepInBar === 4 && isOddBar) {
      this.playHollowKnock(ctx, now, 0.036, 390, out, revSend);
    }
  }

  /**
   * Deep, oppressive subterranean pipe-organ / bowed contrabass pedal drone.
   */
  private playForebodingDrone(
    ctx: AudioContext,
    freq: number,
    now: number,
    dur: number,
    vol: number,
    out: AudioNode,
    revSend: AudioNode,
  ): void {
    if (!this.canSpawnVoice('high')) return;
    const safeFreq = Math.max(41, Math.min(180, freq));
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.setValueAtTime(safeFreq, now);
    oscB.frequency.setValueAtTime(safeFreq * 1.498, now); // hollow dark fifth
    oscA.detune.setValueAtTime(-5, now);
    oscB.detune.setValueAtTime(4, now);

    const gB = ctx.createGain();
    gB.gain.setValueAtTime(0.36, now);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);
    lp.Q.setValueAtTime(0.8, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0002, now);
    env.gain.linearRampToValueAtTime(vol, now + Math.min(dur * 0.35, 0.55));
    env.gain.setValueAtTime(vol * 0.88, now + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    oscA.connect(lp);
    oscB.connect(gB).connect(lp);
    lp.connect(env);
    env.connect(out);
    const rG = ctx.createGain();
    rG.gain.setValueAtTime(0.35, now);
    env.connect(rG).connect(revSend);

    this.trackSource(oscA, env).start(now);
    this.trackSource(oscB).start(now);
    oscA.stop(now + dur + 0.04);
    oscB.stop(now + dur + 0.04);
  }

  /**
   * Solemn, low dark cathedral choir voice (lean 2-oscillator + gentle dual formant, zero harshness).
   */
  private playDarkChoirVoice(
    ctx: AudioContext,
    freq: number,
    now: number,
    dur: number,
    vol: number,
    vowel: 'ah' | 'eh' | 'oo',
    out: AudioNode,
    revSend: AudioNode,
  ): void {
    if (!this.canSpawnVoice('normal')) return;
    const safeFreq = Math.max(95, Math.min(760, freq));
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.setValueAtTime(safeFreq, now);
    oscB.frequency.setValueAtTime(safeFreq * 1.003, now);
    oscA.detune.setValueAtTime(-7, now);
    oscB.detune.setValueAtTime(7, now);

    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(vowel === 'ah' ? 620 : 340, now);
    f1.Q.setValueAtTime(2.6, now);

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(vowel === 'ah' ? 1120 : 780, now);
    f2.Q.setValueAtTime(2.8, now);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1650, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0002, now);
    env.gain.linearRampToValueAtTime(vol, now + Math.min(dur * 0.36, 0.52));
    env.gain.setValueAtTime(vol * 0.84, now + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    oscA.connect(f1);
    oscB.connect(f1);
    oscA.connect(f2);
    oscB.connect(f2);
    f1.connect(lp);
    f2.connect(lp);
    lp.connect(env);
    env.connect(out);
    const rG = ctx.createGain();
    rG.gain.setValueAtTime(0.65, now);
    env.connect(rG).connect(revSend);

    this.trackSource(oscA, env).start(now);
    this.trackSource(oscB).start(now);
    oscA.stop(now + dur + 0.04);
    oscB.stop(now + dur + 0.04);
  }

  /**
   * Ominous low tomb-horn / dark orchestral brass swell (warm lowpass rise, zero distortion).
   */
  private playOminousBrassSwell(
    ctx: AudioContext,
    freq: number,
    now: number,
    dur: number,
    vol: number,
    out: AudioNode,
    revSend: AudioNode,
  ): void {
    if (!this.canSpawnVoice('normal')) return;
    const safeFreq = Math.max(70, Math.min(340, freq));
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'sawtooth';
    oscA.frequency.setValueAtTime(safeFreq, now);
    oscB.frequency.setValueAtTime(safeFreq * 1.498, now);
    oscA.detune.setValueAtTime(-6, now);
    oscB.detune.setValueAtTime(6, now);

    const gB = ctx.createGain();
    gB.gain.setValueAtTime(0.45, now);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.setValueAtTime(1.1, now);
    lp.frequency.setValueAtTime(240, now);
    lp.frequency.exponentialRampToValueAtTime(760, now + dur * 0.42);
    lp.frequency.exponentialRampToValueAtTime(260, now + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0002, now);
    env.gain.linearRampToValueAtTime(vol, now + Math.min(dur * 0.34, 0.38));
    env.gain.setValueAtTime(vol * 0.78, now + dur * 0.68);
    env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    oscA.connect(lp);
    oscB.connect(gB).connect(lp);
    lp.connect(env);
    env.connect(out);
    const rG = ctx.createGain();
    rG.gain.setValueAtTime(0.55, now);
    env.connect(rG).connect(revSend);

    this.trackSource(oscA, env).start(now);
    this.trackSource(oscB).start(now);
    oscA.stop(now + dur + 0.04);
    oscB.stop(now + dur + 0.04);
  }

  /**
   * Clean, deep bowed bass / cello-sub note (low Q, smooth envelope, zero resonance spikes).
   */
  private playSubBassNote(
    ctx: AudioContext,
    freq: number,
    now: number,
    dur: number,
    vol: number,
    out: AudioNode,
  ): void {
    if (!this.canSpawnVoice('high')) return;
    const safeFreq = Math.max(41, Math.min(260, freq));
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc.type = 'triangle';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(safeFreq, now);
    sub.frequency.setValueAtTime(safeFreq, now);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(320, now);
    lp.Q.setValueAtTime(0.9, now);

    const subG = ctx.createGain();
    subG.gain.setValueAtTime(0.65, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0002, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.028);
    env.gain.setValueAtTime(vol * 0.8, now + dur * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    osc.connect(lp).connect(env).connect(out);
    sub.connect(subG).connect(env);

    this.trackSource(osc, env).start(now);
    this.trackSource(sub).start(now);
    osc.stop(now + dur + 0.03);
    sub.stop(now + dur + 0.03);
  }

  /**
   * Distant tolling dark bronze cathedral bell (pure sine/triangle partials, long misty ring).
   */
  private playCathedralBell(
    ctx: AudioContext,
    freq: number,
    now: number,
    dur: number,
    vol: number,
    out: AudioNode,
    revSend: AudioNode,
  ): void {
    if (!this.canSpawnVoice('normal')) return;
    const safeFreq = Math.max(130, Math.min(920, freq));
    const partials = [
      { mult: 0.5, g: 0.52, d: dur },
      { mult: 1.0, g: 0.72, d: dur * 0.85 },
      { mult: 2.0, g: 0.24, d: dur * 0.45 },
      { mult: 2.41, g: 0.16, d: dur * 0.35 },
    ];

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(vol, now);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1950, now);

    bus.connect(lp);
    lp.connect(out);
    const rG = ctx.createGain();
    rG.gain.setValueAtTime(0.85, now);
    lp.connect(rG).connect(revSend);

    partials.forEach((p, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(safeFreq * p.mult, now);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.0002, now);
      pg.gain.linearRampToValueAtTime(p.g, now + 0.016);
      pg.gain.exponentialRampToValueAtTime(0.0002, now + p.d);
      osc.connect(pg).connect(bus);
      this.trackSource(osc, idx === 0 ? bus : undefined).start(now);
      osc.stop(now + p.d + 0.04);
    });
  }

  /**
   * Cold, eerie echoing celesta / music-box note for haunted labyrinth corridors.
   */
  private playEerieMusicBox(
    ctx: AudioContext,
    freq: number,
    now: number,
    dur: number,
    vol: number,
    out: AudioNode,
    revSend: AudioNode,
    delSend: AudioNode,
  ): void {
    if (!this.canSpawnVoice('normal')) return;
    const safeFreq = Math.max(190, Math.min(1850, freq));
    const body = ctx.createOscillator();
    const over = ctx.createOscillator();
    body.type = 'sine';
    over.type = 'triangle';
    body.frequency.setValueAtTime(safeFreq, now);
    over.frequency.setValueAtTime(safeFreq * 2.0, now);
    over.detune.setValueAtTime(3.5, now);

    const ovG = ctx.createGain();
    ovG.gain.setValueAtTime(0.22, now);
    ovG.gain.exponentialRampToValueAtTime(0.01, now + Math.min(dur * 0.4, 0.35));

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(2400, safeFreq * 3.5), now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0002, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    body.connect(lp);
    over.connect(ovG).connect(lp);
    lp.connect(env);
    env.connect(out);
    const rG = ctx.createGain();
    rG.gain.setValueAtTime(0.6, now);
    env.connect(rG).connect(revSend);
    const dG = ctx.createGain();
    dG.gain.setValueAtTime(0.35, now);
    env.connect(dG).connect(delSend);

    this.trackSource(body, env).start(now);
    this.trackSource(over).start(now);
    body.stop(now + dur + 0.04);
    over.stop(now + dur + 0.04);
  }

  /**
   * Weeping bowed solo cello / spectral violin melody for foreboding dungeon themes.
   */
  private playHauntingStrings(
    ctx: AudioContext,
    freq: number,
    now: number,
    dur: number,
    vol: number,
    out: AudioNode,
    revSend: AudioNode,
    delSend: AudioNode,
  ): void {
    if (!this.canSpawnVoice('high')) return;
    const safeFreq = Math.max(120, Math.min(1650, freq));
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.setValueAtTime(safeFreq * 0.988, now);
    oscA.frequency.exponentialRampToValueAtTime(safeFreq, now + Math.min(0.12, dur * 0.25));
    oscB.frequency.setValueAtTime(safeFreq * 1.003, now);

    const gA = ctx.createGain();
    gA.gain.setValueAtTime(0.34, now);
    const gB = ctx.createGain();
    gB.gain.setValueAtTime(0.58, now);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.setValueAtTime(1.1, now);
    lp.frequency.setValueAtTime(Math.min(1950, safeFreq * 2.6), now);
    lp.frequency.exponentialRampToValueAtTime(Math.max(420, safeFreq * 1.35), now + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0002, now);
    env.gain.linearRampToValueAtTime(vol, now + Math.min(0.16, dur * 0.3));
    env.gain.setValueAtTime(vol * 0.8, now + dur * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    oscA.connect(gA).connect(lp);
    oscB.connect(gB).connect(lp);
    lp.connect(env);
    env.connect(out);
    const rG = ctx.createGain();
    rG.gain.setValueAtTime(0.7, now);
    env.connect(rG).connect(revSend);
    const dG = ctx.createGain();
    dG.gain.setValueAtTime(0.28, now);
    env.connect(dG).connect(delSend);

    this.trackSource(oscA, env).start(now);
    this.trackSource(oscB).start(now);
    oscA.stop(now + dur + 0.05);
    oscB.stop(now + dur + 0.05);
  }

  /**
   * Deep resonant subterranean war-drum / cathedral timpani heartbeat (ZERO WaveShaper, ZERO noise!).
   */
  private playSubterraneanDrum(
    ctx: AudioContext,
    now: number,
    vol: number,
    soft: boolean,
    out: AudioNode,
    revSend: AudioNode,
  ): void {
    if (!this.canSpawnVoice('high')) return;
    const dur = soft ? 0.36 : 0.44;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(soft ? 86 : 104, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(190, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0002, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    osc.connect(lp).connect(env);
    env.connect(out);
    const rG = ctx.createGain();
    rG.gain.setValueAtTime(0.32, now);
    env.connect(rG).connect(revSend);

    this.trackSource(osc, env).start(now);
    osc.stop(now + dur + 0.03);
  }

  /**
   * Soft muffled distant stone / hollow wood knock (pure filtered triangle, ZERO noise static).
   */
  private playHollowKnock(
    ctx: AudioContext,
    now: number,
    vol: number,
    freq: number,
    out: AudioNode,
    revSend: AudioNode,
  ): void {
    if (!this.canSpawnVoice('normal')) return;
    const dur = 0.085;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.58, now + 0.045);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq * 0.9, now);
    bp.Q.setValueAtTime(2.2, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0002, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    osc.connect(bp).connect(env);
    env.connect(out);
    const rG = ctx.createGain();
    rG.gain.setValueAtTime(0.55, now);
    env.connect(rG).connect(revSend);

    this.trackSource(osc, env).start(now);
    osc.stop(now + dur + 0.025);
  }

  /**
   * Fragile, melancholic felt acoustic piano for Town & Inn Elegies.
   */
  private playAcfaFeltPiano(
    ctx: AudioContext,
    freq: number,
    now: number,
    dur: number,
    vol: number,
    out: AudioNode,
    revSend: AudioNode,
    delSend: AudioNode,
  ): void {
    if (!this.canSpawnVoice('high')) return;
    // Keep felt piano strictly inside the warm, gentle mid-register (never shrill/screechy)
    let safeFreq = freq;
    while (safeFreq > 660) safeFreq *= 0.5;
    safeFreq = Math.max(130, safeFreq);

    const body = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    body.type = 'triangle';
    overtone.type = 'sine';

    body.frequency.setValueAtTime(safeFreq, now);
    overtone.frequency.setValueAtTime(safeFreq * 2, now);
    body.detune.setValueAtTime(-2.0, now);
    overtone.detune.setValueAtTime(1.5, now);

    const ovG = ctx.createGain();
    ovG.gain.setValueAtTime(0.14, now);
    ovG.gain.exponentialRampToValueAtTime(0.015, now + Math.min(dur * 0.45, 0.5));

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.setValueAtTime(0.55, now);
    lp.frequency.setValueAtTime(Math.min(1350, safeFreq * 2.8), now);
    lp.frequency.exponentialRampToValueAtTime(Math.max(320, safeFreq * 1.25), now + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0002, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.022);
    env.gain.exponentialRampToValueAtTime(vol * 0.34, now + Math.min(dur * 0.45, 0.75));
    env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    body.connect(lp);
    overtone.connect(ovG).connect(lp);
    lp.connect(env);
    env.connect(out);
    env.connect(revSend);

    const delG = ctx.createGain();
    delG.gain.setValueAtTime(0.24, now);
    env.connect(delG).connect(delSend);

    this.trackSource(body, env).start(now);
    this.trackSource(overtone).start(now);
    body.stop(now + dur + 0.05);
    overtone.stop(now + dur + 0.05);
  }

  /**
   * Mournful warm bowed cello / string bed for Town & Inn Elegies (pure mellow lowpass, zero buzz).
   */
  private playAcfaWarmPad(
    ctx: AudioContext,
    freq: number,
    now: number,
    dur: number,
    vol: number,
    out: AudioNode,
    revSend: AudioNode,
  ): void {
    if (!this.canSpawnVoice('high')) return;
    let safeFreq = freq;
    while (safeFreq > 320) safeFreq *= 0.5;
    safeFreq = Math.max(65, safeFreq);

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'triangle';
    oscB.type = 'sine';
    oscA.frequency.setValueAtTime(safeFreq, now);
    oscB.frequency.setValueAtTime(safeFreq * 1.498, now);
    oscA.detune.setValueAtTime(-4, now);
    oscB.detune.setValueAtTime(4, now);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(460, now);
    lp.Q.setValueAtTime(0.55, now);

    const gB = ctx.createGain();
    gB.gain.setValueAtTime(0.38, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0002, now);
    env.gain.linearRampToValueAtTime(vol, now + Math.min(dur * 0.35, 0.65));
    env.gain.setValueAtTime(vol * 0.85, now + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    oscA.connect(lp);
    oscB.connect(gB).connect(lp);
    lp.connect(env);
    env.connect(out);
    env.connect(revSend);

    this.trackSource(oscA, env).start(now);
    this.trackSource(oscB).start(now);
    oscA.stop(now + dur + 0.06);
    oscB.stop(now + dur + 0.06);
  }

  /**
   * Soft, silky low-passed string/hum voice for Town & Inn Elegies (zero sawtooth resonance or high screeching).
   */
  private playAcfaChoirVoice(
    ctx: AudioContext,
    freq: number,
    now: number,
    dur: number,
    vol: number,
    _vowel: 'ah' | 'eh' | 'oo',
    out: AudioNode,
    revSend: AudioNode,
  ): void {
    if (!this.canSpawnVoice('normal')) return;
    let safeFreq = freq;
    while (safeFreq > 390) safeFreq *= 0.5;
    safeFreq = Math.max(95, safeFreq);

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'triangle';
    oscB.type = 'sine';
    oscA.frequency.setValueAtTime(safeFreq, now);
    oscB.frequency.setValueAtTime(safeFreq * 1.0025, now);
    oscA.detune.setValueAtTime(-5, now);
    oscB.detune.setValueAtTime(5, now);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(580, now);
    lp.Q.setValueAtTime(0.55, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0002, now);
    env.gain.linearRampToValueAtTime(vol, now + Math.min(dur * 0.38, 0.58));
    env.gain.setValueAtTime(vol * 0.84, now + dur * 0.74);
    env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    oscA.connect(lp);
    oscB.connect(lp);
    lp.connect(env);
    env.connect(out);
    const rG = ctx.createGain();
    rG.gain.setValueAtTime(0.5, now);
    env.connect(rG).connect(revSend);

    this.trackSource(oscA, env).start(now);
    this.trackSource(oscB).start(now);
    oscA.stop(now + dur + 0.05);
    oscB.stop(now + dur + 0.05);
  }

  /**
   * Subtle, deeply unsettling subterranean creature echoes woven into foreboding dungeon music.
   * 100% pure low-Q filtered oscillators — ZERO noise buffers, ZERO static!
   */
  private playDungeonMonsterNoise(
    ctx: AudioContext,
    now: number,
    variant: number,
    rootFreq: number,
    out: AudioNode,
    revSend: AudioNode,
  ): void {
    if (!this.canSpawnVoice('normal')) return;
    const v = ((variant % 3) + 3) % 3;

    if (v === 0) {
      // 0: Distant guttural cavernous throat-groan in the dark
      const dur = 1.65;
      const base = Math.max(44, Math.min(78, rootFreq * 0.85));
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(base * 1.12, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + dur);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(320, now);
      lp.frequency.exponentialRampToValueAtTime(160, now + dur);
      lp.Q.setValueAtTime(2.2, now);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0002, now);
      env.gain.linearRampToValueAtTime(0.036, now + 0.36);
      env.gain.setValueAtTime(0.028, now + dur * 0.65);
      env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

      osc.connect(lp).connect(env);
      const dry = ctx.createGain();
      dry.gain.setValueAtTime(0.35, now);
      env.connect(dry).connect(out);
      env.connect(revSend);

      this.trackSource(osc, env).start(now);
      osc.stop(now + dur + 0.05);
      return;
    }

    if (v === 1) {
      // 1: Distant mournful hollow creature wail echoing down a corridor
      const dur = 1.4;
      const startHz = Math.max(320, Math.min(620, rootFreq * 5.2));
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(startHz * 0.9, now);
      osc.frequency.exponentialRampToValueAtTime(startHz * 1.12, now + 0.32);
      osc.frequency.exponentialRampToValueAtTime(startHz * 0.7, now + dur);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(680, now);
      bp.frequency.exponentialRampToValueAtTime(400, now + dur);
      bp.Q.setValueAtTime(2.6, now);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0002, now);
      env.gain.linearRampToValueAtTime(0.026, now + 0.28);
      env.gain.exponentialRampToValueAtTime(0.0002, now + dur);

      osc.connect(bp).connect(env);
      env.connect(revSend);

      this.trackSource(osc, env).start(now);
      osc.stop(now + dur + 0.05);
      return;
    }

    // 2: Uncanny hollow echoing bone-clicks in the deep stone darkness
    const offsets = [0, 0.08, 0.17, 0.28];
    for (let i = 0; i < offsets.length; i++) {
      const t = now + offsets[i];
      const f = 460 + ((i * 157) % 340);
      this.playHollowKnock(ctx, t, 0.022 * (1 - i * 0.14), f, out, revSend);
    }
  }

  // =========================================================================
  // LSD: DREAM EMULATOR STAIRS-OUT TRANSITION SOUND (LONG "FFFFFFFFFFFFFS")
  // =========================================================================

  /**
   * Long, surreal, breathless "fffffffffffffffsssssssss..." fricative warp rush
   * layered with a dreamy pitch-bending harmonic shimmer when taking stairs out to town.
   */
  public playLsdStairsWarpSound(durationSec = 2.75): void {
    const ctx = this.ready();
    if (!ctx) return;
    if (!this.whiteNoiseBuffer) {
      this.whiteNoiseBuffer = this.createWhiteNoiseBuffer(ctx);
    }
    const now = ctx.currentTime;
    const dur = Math.max(1.6, Math.min(4.0, durationSec));
    const out = this.sfxOut(ctx);

    // 1. Long sweeping "ffffffffffffffffssssss..." fricative breath/air stream
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer;
    src.loop = true;

    // Formant 1: labiodental 'f' (1.7kHz) rising smoothly into sibilant 's' (4.4kHz)
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(1650, now);
    f1.frequency.exponentialRampToValueAtTime(2550, now + dur * 0.45);
    f1.frequency.exponentialRampToValueAtTime(4400, now + dur * 0.85);
    f1.frequency.exponentialRampToValueAtTime(3200, now + dur);
    f1.Q.setValueAtTime(2.6, now);
    f1.Q.linearRampToValueAtTime(4.8, now + dur * 0.78);

    // Formant 2: upper airy sheen (3.6kHz -> 6.8kHz)
    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(3400, now);
    f2.frequency.exponentialRampToValueAtTime(6800, now + dur * 0.82);
    f2.frequency.exponentialRampToValueAtTime(5100, now + dur);
    f2.Q.setValueAtTime(3.0, now);
    f2.Q.linearRampToValueAtTime(5.2, now + dur * 0.8);

    // Hypnotic LSD-style swirling phase wobble on the filter cutoffs
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(1.6, now);
    lfo.frequency.exponentialRampToValueAtTime(5.2, now + dur * 0.55);
    lfo.frequency.exponentialRampToValueAtTime(1.3, now + dur);
    lfoGain.gain.setValueAtTime(320, now);
    lfo.connect(lfoGain).connect(f1.frequency);
    lfoGain.connect(f2.frequency);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.68, now);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.45, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0005, now);
    env.gain.linearRampToValueAtTime(0.145, now + 0.14);
    env.gain.linearRampToValueAtTime(0.185, now + dur * 0.46);
    env.gain.linearRampToValueAtTime(0.125, now + dur * 0.76);
    env.gain.exponentialRampToValueAtTime(0.0005, now + dur);

    src.connect(f1).connect(g1).connect(env);
    src.connect(f2).connect(g2).connect(env);
    env.connect(out);

    src.start(now);
    lfo.start(now);
    src.stop(now + dur + 0.05);
    lfo.stop(now + dur + 0.05);

    // 2. Surreal dream-bending glass harmonic shimmer underneath
    const dreamTones = [293.66, 415.3, 587.33];
    dreamTones.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, now);
      osc.frequency.exponentialRampToValueAtTime(hz * (idx === 1 ? 0.78 : 1.18), now + dur * 0.48);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.94, now + dur);

      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.0004, now);
      tg.gain.linearRampToValueAtTime(0.042 / (idx + 1), now + dur * 0.36);
      tg.gain.exponentialRampToValueAtTime(0.0004, now + dur * 0.96);

      osc.connect(tg).connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    });
  }

  // =========================================================================
  // GAMEPLAY & COMBAT SOUND EFFECTS
  // =========================================================================

  /**
   * Smoothly damped 2-second pink-tilted percussion/SFX noise buffer (prevents harsh static spikes).
   */
  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 2.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const raw = Math.random() * 2 - 1;
      lp = lp * 0.38 + raw * 0.62;
      data[i] = lp * 0.85;
    }
    return buffer;
  }

  /**
   * Clean 2-second full-spectrum noise buffer dedicated to smooth swept fricative SFX (stairs warp).
   */
  private createWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 2.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.75;
    }
    return buffer;
  }

  private ready(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private pitchJitter(amount = 0.08): number {
    return 1 + (Math.random() * 2 - 1) * amount;
  }

  public handleEvent(event: SimEvent): void {
    switch (event.type) {
      case 'footstep':
        this.playFootstep(event.source === 'enemy');
        break;
      case 'jump':
        this.playJump();
        break;
      case 'land':
        this.playLand(event.impact);
        break;
      case 'swing':
        this.playSwing(event.kind, event.weaponClass);
        break;
      case 'enemyHit':
        this.playSwordHit(event.aerialCrit || event.counterHit);
        break;
      case 'enemyAlert':
        this.playEnemyAlert();
        break;
      case 'enemyChargeStart':
        this.playEnemyChargeStart();
        break;
      case 'enemyWindup':
        this.playEnemyWindup();
        break;
      case 'enemyStrike':
        this.playEnemyStrike();
        break;
      case 'shieldBlock':
        this.playShieldBlock();
        break;
      case 'hexResisted':
        this.playHexResisted();
        break;
      case 'playerHurt':
        if (!event.blocked && !event.evaded) this.playPlayerHurt();
        break;
      case 'enemyKilled':
        this.playEnemyKilled();
        break;
      case 'stairsUnlocked':
        this.playStairsUnlocked();
        break;
      case 'enemySpawned':
        this.playDistantSpawn();
        break;
      case 'gigaSpawned':
        this.playGigaRoar();
        break;
      case 'shirenWhisper':
        this.playShirenWhisper(event.tier);
        break;
      case 'spellCast':
        this.playSpellCast(event.spellId);
        break;
      case 'projectileFired':
        this.playProjectileFired(event.projectile.fromPlayer);
        break;
      case 'projectileImpact':
        this.playProjectileImpact(event.splash);
        break;
      case 'itemUsed':
        this.playItemUsed();
        break;
      case 'lootPickedUp':
      case 'vaultOpened':
        this.playLootPickup();
        break;
      case 'lootDropped':
        this.playLootDropSparkle();
        break;
      case 'levelUp':
        this.playLevelUp();
        break;
      case 'floorDescended':
        this.musicIntensity = Math.max(0, Math.min(3, event.depth - 1));
        this.playFloorDescend();
        break;
      case 'questAccepted':
        this.playQuestAccepted();
        break;
      case 'questRelicFound':
        this.playQuestRelicFound();
        break;
      case 'questCompleted':
        this.playLevelUp();
        break;
      case 'shopPurchase':
      case 'shopSale':
        this.playLootPickup();
        break;
      case 'tavernRest':
      case 'templeBlessing':
      case 'godJoined':
      case 'godInvoked':
      case 'statAllocated':
        this.playQuestAccepted();
        break;
      case 'ambushStarted':
        this.playGigaRoar();
        break;
      case 'traveled':
        this.playTraveled();
        break;
      case 'animalPetted':
        this.playAnimalSound(event.species);
        break;
      case 'rpAction':
        this.playRpChime();
        break;
      case 'playerKilled':
        this.playDefeatSting();
        break;
    }
  }

  private playQuestAccepted(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
      const t = now + i * 0.08;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  private playQuestRelicFound(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }

  private playTraveled(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [293.66, 349.23, 440.0].forEach((f, i) => {
      const t = now + i * 0.1;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  private playLootDropSparkle(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66, 1567.98].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  private playFootstep(heavy: boolean): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const jitter = this.pitchJitter(0.1);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime((heavy ? 680 : 1350) * jitter, now);
    filter.Q.setValueAtTime(heavy ? 1.8 : 2.6, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.1 : 0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.08 : 0.05));
    src.connect(filter).connect(gain).connect(this.sfxOut(ctx));
    src.start(now);
    src.stop(now + 0.09);
  }

  private playJump(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240 * this.pitchJitter(0.05), now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.11);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.13);
  }

  private playLand(impact: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.min(0.2, 0.08 + impact * 0.12);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.12);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(vol, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(oGain).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.14);
  }

  private playSwing(kind: SwingKind, weaponClass: WeaponClass): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    if (weaponClass === 'bow' || weaponClass === 'crossbow') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(weaponClass === 'crossbow' ? 280 : 420, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.13);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(now);
      osc.stop(now + 0.15);
      return;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startFreq =
      weaponClass === 'dagger'
        ? 1850
        : weaponClass === 'polearm'
          ? 1240
          : kind === 'chop'
            ? 620
            : 1080;
    const endFreq =
      weaponClass === 'dagger'
        ? 780
        : weaponClass === 'polearm'
          ? 410
          : kind === 'chop'
            ? 240
            : 380;
    const dur = weaponClass === 'dagger' ? 0.1 : kind === 'chop' ? 0.22 : 0.16;
    filter.frequency.setValueAtTime(startFreq * this.pitchJitter(0.07), now);
    filter.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    filter.Q.setValueAtTime(2.2, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.15, now + dur * 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter).connect(gain).connect(this.sfxOut(ctx));
    noise.start(now);
    noise.stop(now + dur + 0.02);
  }

  private playSwordHit(critical: boolean): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const jitter = this.pitchJitter(0.06);
    const freqs = critical ? [540, 1080, 1760] : [380, 780, 1280];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + (critical ? 0.24 : 0.15));
      const gain = ctx.createGain();
      gain.gain.setValueAtTime((critical ? 0.12 : 0.085) / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (critical ? 0.26 : 0.17));
      osc.connect(gain).connect(this.sfxOut(ctx));
      osc.start(now);
      osc.stop(now + 0.28);
    });
  }

  private playShieldBlock(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880, 1480].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.9, now + 0.25);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14 / (i + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      osc.connect(gain).connect(this.sfxOut(ctx));
      osc.start(now);
      osc.stop(now + 0.29);
    });
  }

  private playHexResisted(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [740, 1108].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.04);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09, now + i * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(now + i * 0.04);
      osc.stop(now + 0.24);
    });
  }

  private playStairsUnlocked(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [554.37, 739.99, 932.33, 1108.73].forEach((f, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  private playEnemyAlert(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.linearRampToValueAtTime(240, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.22);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(filter).connect(gain).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.26);
  }

  private playEnemyChargeStart(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(78, now + 0.36);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.15, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.4);
  }

  private playEnemyWindup(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.16);
  }

  private playEnemyStrike(): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.18);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.17, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    noise.connect(filter).connect(gain).connect(this.sfxOut(ctx));
    noise.start(now);
    noise.stop(now + 0.22);
  }

  private playPlayerHurt(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.18);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.22);
  }

  private playEnemyKilled(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [369.99, 554.37, 739.99].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.04);
      osc.frequency.exponentialRampToValueAtTime(f * 1.18, now + idx * 0.04 + 0.14);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.1, now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.16);
      osc.connect(gain).connect(this.sfxOut(ctx));
      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.18);
    });
  }

  private playDefeatSting(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [369.99, 311.13, 246.94].forEach((f, i) => {
      const t = now + i * 0.12;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(filter).connect(g).connect(this.sfxOut(ctx));
      osc.start(t);
      osc.stop(t + 0.42);
    });
  }

  private playSpellCast(spellId: string): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (spellId === 'blink') {
      [587.33, 880, 1318.5].forEach((f, i) => {
        const t = now + i * 0.03;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 1.35, t + 0.14);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.1, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(g).connect(this.sfxOut(ctx));
        osc.start(t);
        osc.stop(t + 0.18);
      });
      return;
    }
    const isFire = spellId === 'fireball' || spellId === 'fireStorm';
    const isStorm = spellId === 'chainLightning' || spellId === 'airstrike';
    const isIce = spellId === 'frostNova' || spellId === 'boltOfCold' || spellId === 'ozocubuArmour';
    const base = isFire ? 290 : isStorm ? 820 : isIce ? 680 : 480;
    [base, base * 1.5, base * 2].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = isFire || isStorm ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f * this.pitchJitter(0.06), now + i * 0.025);
      osc.frequency.exponentialRampToValueAtTime(isFire ? f * 0.5 : f * 1.6, now + 0.24);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.1 / (i + 1), now + i * 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(now + i * 0.025);
      osc.stop(now + 0.28);
    });
  }

  private playProjectileFired(fromPlayer: boolean): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = fromPlayer ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(fromPlayer ? 620 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(fromPlayer ? 260 : 150, now + 0.13);
    const g = ctx.createGain();
    g.gain.setValueAtTime(fromPlayer ? 0.075 : 0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.15);
  }

  private playProjectileImpact(splash: boolean): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(splash ? 1150 : 760, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + (splash ? 0.32 : 0.15));
    const g = ctx.createGain();
    g.gain.setValueAtTime(splash ? 0.18 : 0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (splash ? 0.34 : 0.17));
    noise.connect(filter).connect(g).connect(this.sfxOut(ctx));
    noise.start(now);
    noise.stop(now + (splash ? 0.36 : 0.19));
  }

  private playItemUsed(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [554.37, 739.99, 932.33, 1108.73].forEach((f, i) => {
      const t = now + i * 0.04;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  private playLootPickup(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.sfxOut(ctx);

    // Subtle tactile grab click so pickup feels immediate and physical
    const click = ctx.createOscillator();
    click.type = 'triangle';
    click.frequency.setValueAtTime(520, now);
    click.frequency.exponentialRampToValueAtTime(210, now + 0.032);
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.09, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    click.connect(clickGain).connect(out);
    click.start(now);
    click.stop(now + 0.045);

    // Crisp retro ascending chime (fundamental + bright harmonic octave)
    const notes = [659.25, 880.0, 1174.66];
    notes.forEach((f, i) => {
      const t = now + 0.015 + i * 0.052;
      const body = ctx.createOscillator();
      body.type = 'triangle';
      body.frequency.setValueAtTime(f, t);

      const shimmer = ctx.createOscillator();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(f * 2.0, t);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(4200, t);

      const gBody = ctx.createGain();
      gBody.gain.setValueAtTime(0.001, t);
      gBody.gain.linearRampToValueAtTime(0.16, t + 0.009);
      gBody.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

      const gShimmer = ctx.createGain();
      gShimmer.gain.setValueAtTime(0.001, t);
      gShimmer.gain.linearRampToValueAtTime(0.055, t + 0.008);
      gShimmer.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

      body.connect(lp).connect(gBody).connect(out);
      shimmer.connect(gShimmer).connect(out);

      body.start(t);
      body.stop(t + 0.26);
      shimmer.start(t);
      shimmer.stop(t + 0.18);
    });
  }

  private playLevelUp(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [554.37, 739.99, 932.33, 1108.73, 1479.98].forEach((f, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t);
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(2800, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.085, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(filt).connect(g).connect(this.sfxOut(ctx));
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  private playFloorDescend(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [739.99, 932.33, 1108.73, 1479.98].forEach((f, i) => {
      const t = now + i * 0.06;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  private playGigaRoar(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [65, 92.5, 110].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.62, now + 1.1);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(380, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.15 / (i + 1), now + 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      osc.connect(filter).connect(g).connect(this.sfxOut(ctx));
      osc.start(now);
      osc.stop(now + 1.2);
    });
  }

  private playDistantSpawn(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(84, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.45);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(g).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.5);
  }

  private playShirenWhisper(tier: number): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.setValueAtTime(420 + tier * 110, now);
    nf.frequency.exponentialRampToValueAtTime(190, now + 0.5);
    nf.Q.setValueAtTime(4.2, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.08, now + 0.15);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    noise.connect(nf).connect(ng).connect(this.sfxOut(ctx));
    noise.start(now);
    noise.stop(now + 0.54);
  }

  public playAnimalSound(species: 'cat' | 'dog'): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (species === 'cat') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(790, now + 0.11);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.34);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(now);
      osc.stop(now + 0.4);
    } else {
      [0, 0.17].forEach((offset, idx) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        const base = idx === 0 ? 235 : 265;
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 0.56, t + 0.11);
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(920, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.125);
        osc.connect(f).connect(g).connect(this.sfxOut(ctx));
        osc.start(t);
        osc.stop(t + 0.14);
      });
    }
  }

  public playRpChime(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [293.66, 369.99, 440.0, 587.33].forEach((f, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(t);
      osc.stop(t + 0.46);
    });
  }
}
