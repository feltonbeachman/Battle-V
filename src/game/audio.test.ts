import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MUSIC_TRACK_COUNT,
  RetroAudioEngine,
  TITLE_TRACK_INDEX,
  selectTrackIndexForSetting,
} from './audio';
import {
  TITLE_THEME_BPM,
  TITLE_THEME_NAME,
  evaluateTitleBreakbeatStep,
} from './titleMusic';

test('title music defaults to irregular minimal breakbeat track and restores cleanly', () => {
  const engine = new RetroAudioEngine();
  assert.equal(engine.getTrackIndex(), TITLE_TRACK_INDEX);
  assert.equal(engine.getTrackName(), TITLE_THEME_NAME);
  assert.equal(engine.getTrackMood(), 'breakbeat');
  assert.ok(MUSIC_TRACK_COUNT >= 15);

  // Switching to town music changes track; returning to title restores breakbeat title track
  engine.setMusicForLocation('town', 1996, 'invertedCathedralSpires');
  assert.notEqual(engine.getTrackIndex(), TITLE_TRACK_INDEX);

  engine.setTitleMusic();
  assert.equal(engine.getTrackIndex(), TITLE_TRACK_INDEX);
  assert.equal(engine.getTrackName(), TITLE_THEME_NAME);
  assert.equal(engine.getTrackMood(), 'breakbeat');

  // Re-entering the exact same town setting must still leave the title track immediately
  engine.setMusicForLocation('town', 1996, 'invertedCathedralSpires');
  assert.notEqual(engine.getTrackIndex(), TITLE_TRACK_INDEX);
  assert.notEqual(engine.getTrackName(), TITLE_THEME_NAME);
});

test('title breakbeat blueprint is heavily syncopated, irregular, minimal, and contains glitch ratchets & displaced beats', () => {
  assert.equal(TITLE_THEME_BPM, 138);

  // Starts immediately with dry irregular syncopation (kick + rim + displaced snare, not standard beat 2/4)
  const bar0Step0 = evaluateTitleBreakbeatStep(0);
  assert.equal(bar0Step0.drumToken, 'K');
  assert.ok(bar0Step0.bassFreq > 0);
  const bar0Step3 = evaluateTitleBreakbeatStep(3);
  assert.equal(bar0Step3.drumToken, 'R');
  const bar0Step4 = evaluateTitleBreakbeatStep(4);
  assert.equal(bar0Step4.drumToken, '.', 'beat 2 is intentionally skipped for irregular syncopation');

  // Bar 5 (step 80) intentionally skips step-0 kick for off-kilter displacement
  const bar5Step0 = evaluateTitleBreakbeatStep(80);
  assert.notEqual(bar5Step0.drumToken, 'K');

  // Count irregular chops across the 16-bar cycle: pitched slices (P/p), ratchets (2/3/4), off-beat sub slides, sparse blips
  let ratchetSteps = 0;
  let pitchedSlices = 0;
  let offbeatSubSlides = 0;
  let sparseBlips = 0;
  let dryStabs = 0;
  let deadAirSteps = 0;

  for (let s = 0; s < 256; s++) {
    const ev = evaluateTitleBreakbeatStep(s);
    if (ev.drumToken === '2' || ev.drumToken === '3' || ev.drumToken === '4') ratchetSteps++;
    if (ev.drumToken === 'P' || ev.drumToken === 'p' || ev.ghostToken === 'P' || ev.ghostToken === 'p') {
      pitchedSlices++;
    }
    if (ev.bassSlideDown) offbeatSubSlides++;
    if (ev.blipFreq > 0) sparseBlips++;
    if (ev.stabNotes) dryStabs++;
    if (ev.drumToken === '.' && ev.ghostToken === '.' && ev.hatToken === '.' && ev.bassFreq === 0) {
      deadAirSteps++;
    }
  }

  assert.ok(ratchetSteps >= 12, `expected plenty of 32nd/64th glitch ratchets, got ${ratchetSteps}`);
  assert.ok(pitchedSlices >= 10, `expected micro-pitched sampler snare slices, got ${pitchedSlices}`);
  assert.ok(offbeatSubSlides >= 10, `expected rubbery off-beat sub slides, got ${offbeatSubSlides}`);
  assert.ok(sparseBlips >= 20 && sparseBlips <= 50, `expected sparse minimal blips (not busy melody), got ${sparseBlips}`);
  assert.ok(dryStabs >= 10, `expected stark off-beat dry industrial stabs, got ${dryStabs}`);
  assert.ok(deadAirSteps >= 16, `expected stark dead-air pockets between syncopated hits, got ${deadAirSteps}`);

  // Loop cycle 1 introduces subtle mutations while staying bounded
  const loop1Step14 = evaluateTitleBreakbeatStep(256 + 14);
  assert.equal(loop1Step14.loopCycle, 1);
  assert.equal(loop1Step14.drumToken, '2');
});

test('location music selector always returns valid in-bounds indices and excludes title track', () => {
  for (const mode of ['town', 'tavern', 'dungeon'] as const) {
    const idx = selectTrackIndexForSetting(mode, 1996, 'bloodCloudHorizon', 'crimson_sanctuary', 3);
    assert.ok(idx >= 0 && idx < MUSIC_TRACK_COUNT);
    assert.notEqual(idx, TITLE_TRACK_INDEX);
  }
});
