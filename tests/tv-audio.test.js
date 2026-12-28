import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTvAudio, tvCue } from '../src/tv-audio.js';

const base = { code: 'ROOM', phase: 'NIGHT_ACTION', missionIndex: 1 };
const obstacle = { ...base, event: { id: 'obstacle' } };
const cleared = { ...base, lastEncounterResult: { id: 'obstacle', success: true, at: 1 } };

test('TV cues announce new encounters or outcomes once, prioritizing outcomes over starts', () => {
  assert.equal(tvCue(base, obstacle), 'radio');
  assert.equal(tvCue(obstacle, { ...obstacle, event: { ...obstacle.event, holds: ['player'] } }), null);
  assert.equal(tvCue(obstacle, cleared), 'clear');
  assert.equal(tvCue(obstacle, { ...cleared, event: { id: 'next' } }), 'clear');
  assert.equal(tvCue(obstacle, { ...cleared, lastEncounterResult: { id: 'obstacle', success: false } }), 'fail');
  assert.equal(tvCue(cleared, { ...cleared, lastEncounterResult: { ...cleared.lastEncounterResult, at: 800 } }), null);
});

test('arming and holding are quiet; the finale uses the demolition outcome even on a debrief transition', () => {
  const arming = { ...obstacle, event: { ...obstacle.event, stage: 'detonation' } };
  const final = { ...cleared, phase: 'DEBRIEF', lastEncounterResult: { ...cleared.lastEncounterResult, final: true } };
  assert.equal(tvCue(obstacle, arming), null);
  assert.equal(tvCue(base, arming), null);
  assert.equal(tvCue(arming, final), 'finale');
  assert.equal(tvCue(obstacle, { ...final, lastEncounterResult: { ...final.lastEncounterResult, success: false } }), 'finaleFailed');
  assert.equal(tvCue(obstacle, { ...final, missionIndex: 0 }), 'clear');
  assert.equal(tvCue(final, final), null);
});

test('first snapshots, room changes, pause and resume do not replay old cues', () => {
  assert.equal(tvCue(null, obstacle), null);
  assert.equal(tvCue(null, cleared), null);
  assert.equal(tvCue({ ...base, code: 'OLD' }, obstacle), null);
  const paused = { ...obstacle, paused: true };
  assert.equal(tvCue(obstacle, paused), null);
  assert.equal(tvCue(paused, { ...paused, resumeAt: 123 }), null);
  assert.equal(tvCue(paused, obstacle), null);
  assert.equal(tvCue(paused, cleared), 'clear');
});

test('radio practice demonstrates the cues without treating a skipped exercise as a failure', () => {
  const overview = { ...base, phase: 'OVERVIEW', trainingResult: 'completed' };
  const drill = { ...obstacle, phase: 'TRAINING' };
  assert.equal(tvCue(overview, drill), 'radio');
  assert.equal(tvCue(drill, overview), 'clear');
  assert.equal(tvCue(drill, { ...overview, trainingResult: 'skipped' }), null);
  assert.equal(tvCue(drill, { ...overview, trainingResult: 'timeout' }), null);
  assert.equal(tvCue(overview, overview), null);
});

test('TV playback stops on mute and detonation hold, and never replays missed cues', t => {
  const played = [];
  let context;
  class AudioContext {
    constructor() { context = this; }
    state = 'running';
    sampleRate = 48000;
    resume() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
    createBuffer(channels, length) {
      return { getChannelData: () => new Float32Array(length) };
    }
    createBufferSource() {
      return {
        connect() {}, disconnect() {},
        start() { played.push(this); },
        stop() { this.stopped = true; },
      };
    }
  }
  globalThis.window = { AudioContext };
  t.after(() => { delete globalThis.window; });
  const audio = createTvAudio();
  t.after(() => audio.dispose());
  audio.accept(base);
  assert.equal(audio.enable(() => assert.fail('Audio should be available')), true);
  audio.accept(obstacle);
  assert.equal(played.length, 1);
  audio.accept({ ...obstacle, event: { ...obstacle.event, stage: 'detonation' } });
  assert.equal(played[0].stopped, true);
  assert.equal(played.length, 1);
  audio.accept(cleared);
  audio.mute();
  assert.equal(played.length, 2);
  assert.equal(played[1].stopped, true);
  const next = { ...cleared, event: { id: 'next' } };
  audio.accept(next);
  let interruptions = 0;
  audio.enable(() => { interruptions++; });
  audio.accept(next);
  audio.reset();
  audio.accept(cleared);
  assert.equal(played.length, 2);
  context.state = 'interrupted';
  context.onstatechange();
  assert.equal(interruptions, 1);
  context.state = 'running';
  audio.accept(next);
  assert.equal(played.length, 2);
  audio.enable(() => assert.fail('Audio should be available'));
  audio.accept({ ...cleared, lastEncounterResult: { id: 'next', success: true } });
  assert.equal(played.length, 3);
});
