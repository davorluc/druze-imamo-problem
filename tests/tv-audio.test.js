import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTvAudio, getMix, setVolume, tvCue } from '../src/tv-audio.js';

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

function setup(t, initialState = 'running') {
  const played = [];
  const voices = [];
  const gains = [];
  const param = () => ({ setValueAtTime(value) { this.value = value; }, linearRampToValueAtTime() {} });
  let context;
  class AudioContext {
    constructor() { context = this; }
    state = initialState;
    currentTime = 0;
    createGain() {
      const node = { gain: param(), connect(bus) { this.bus = bus; }, disconnect() {} };
      gains.push(node);
      return node;
    }
    createPeriodicWave() { return {}; }
    createOscillator() {
      return {
        frequency: param(), setPeriodicWave() {}, disconnect() {},
        connect(envelope) { this.envelope = envelope; },
        get bus() { return this.envelope.bus; },
        start() { voices.push(this); },
        stop(at) { if (at === undefined) this.stopped = true; },
      };
    }
    sampleRate = 48000;
    resume() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
    createBuffer(channels, length) {
      return { getChannelData: () => new Float32Array(length) };
    }
    createBufferSource() {
      return {
        connect(bus) { this.bus = bus; }, disconnect() {},
        start() { played.push(this); },
        stop() { this.stopped = true; },
      };
    }
  }
  globalThis.window = { AudioContext };
  t.after(() => { delete globalThis.window; });
  const audio = createTvAudio();
  t.after(() => audio.dispose());
  return { audio, played, voices, gains, get context() { return context; } };
}

test('TV playback stops on mute and detonation hold, and never replays missed cues', t => {
  const fixture = setup(t);
  const { audio, played, voices } = fixture;
  audio.accept(base);
  assert.equal(audio.enable(() => assert.fail('Audio should be available')), true);
  const { context } = fixture;
  audio.accept(obstacle);
  assert.equal(played.length, 1);
  audio.accept({ ...obstacle, event: { ...obstacle.event, stage: 'detonation' } });
  assert.equal(played[0].stopped, true);
  assert.ok(voices.length && voices.every(v => v.stopped));
  assert.equal(played.length, 1);
  audio.accept(cleared);
  audio.mute();
  assert.equal(played.length, 2);
  assert.equal(played[1].stopped, true);
  assert.ok(voices.every(v => v.stopped));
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

test('score follows phase, mission, and alert without restarting on ticks', t => {
  let tick;
  t.mock.method(globalThis, 'setTimeout', callback => { tick = callback; return 1; });
  const fixture = setup(t);
  const { audio, voices, gains } = fixture;
  const planning = { ...base, missionIndex: 0, phase: 'DAY_PLANNING' };
  audio.accept(planning);
  assert.equal(voices.length, 0);
  audio.enable(assert.fail);
  const [music, effects] = gains;
  assert.ok(voices.length && voices.every(v => v.bus === music));
  const count = voices.length;
  audio.accept({ ...planning, serverNow: 500 });
  assert.equal(voices.length, count);
  audio.accept(base);
  assert.ok(voices.slice(0, count).every(v => v.stopped));
  assert.notEqual(voices[count].frequency.value, voices[0].frequency.value);
  assert.ok(voices.some(v => v.bus === effects));
  const nightCount = voices.length;
  audio.accept({ ...base, alert: 75 });
  assert.equal(voices.length, nightCount);
  fixture.context.currentTime = 0.7;
  tick(); // High alert adds a pulse on the otherwise empty second beat.
  assert.equal(voices.length, nightCount + 1);
  audio.accept({ ...base, paused: true, resumeAt: 800 });
  assert.ok(voices.every(v => v.stopped));
  audio.accept(base);
  assert.ok(voices.some(v => !v.stopped));
  audio.reset();
  assert.ok(voices.every(v => v.stopped));
});

test('resume starts only the latest score and interruption stops all layers', async t => {
  const fixture = setup(t, 'suspended');
  const { audio, voices, played } = fixture;
  audio.enable(() => {});
  audio.accept(base);
  audio.accept(obstacle);
  assert.equal(voices.length, 0);
  fixture.context.state = 'running';
  await Promise.resolve();
  assert.ok(voices.length);
  const count = voices.length;
  fixture.context.onstatechange();
  assert.equal(voices.length, count);
  assert.equal(played.length, 0);
  fixture.context.state = 'interrupted';
  fixture.context.onstatechange();
  assert.ok(voices.every(v => v.stopped));
});

test('independent stored levels apply live to music, ambience and cues without enabling playback', async t => {
  const { audio, voices, played, gains } = setup(t);
  const original = getMix();
  const storage = new Map();
  window.localStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) };
  t.after(() => {
    for (const [channel, level] of Object.entries(original)) setVolume(channel, level);
  });
  setVolume('music', 35);
  setVolume('effects', 20);
  assert.equal(gains.length, 0);
  const reloaded = await import('../src/tv-audio.js?reload');
  assert.deepEqual(reloaded.getMix(), { music: 35, effects: 20 });
  audio.enable(assert.fail);
  audio.accept(base);
  audio.accept(obstacle);
  const [music, effects] = gains;
  assert.equal(music.gain.value, 0.35);
  assert.equal(effects.gain.value, 0.2);
  assert.equal(played[0].bus, effects);
  assert.ok(voices.some(v => v.bus === effects));
  setVolume('effects', -5);
  assert.equal(effects.gain.value, 0);
  assert.equal(music.gain.value, 0.35);
  audio.mute();
  setVolume('music', 110);
  assert.ok(voices.every(v => v.stopped));
  audio.enable(assert.fail);
  assert.equal(music.gain.value, 1);
  assert.equal(effects.gain.value, 0);
  assert.equal(played.length, 1);
});
