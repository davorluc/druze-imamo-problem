// Interpret snapshot transitions, not ticks: reconnects and repeated snapshots
// should never announce old news. Resolve feedback takes priority if a tick
// both closes one obstacle and opens the next.
export function tvCue(previous, next) {
  if (!previous || previous.code !== next.code || next.paused || next.event?.stage === 'detonation') return null;
  const result = next.lastEncounterResult;
  if (result && result.id !== previous.lastEncounterResult?.id) {
    if (result.final && next.missionIndex === 1) return result.success ? 'finale' : 'finaleFailed';
    return result.success ? 'clear' : 'fail';
  }
  if (previous.phase === 'TRAINING' && next.phase === 'OVERVIEW') {
    return next.trainingResult === 'completed' ? 'clear' : null;
  }
  if (next.checkpoint && next.checkpoint.id !== previous.checkpoint?.id) return 'radio';
  return next.event && next.event.id !== previous.event?.id ? 'radio' : null;
}

// Keep transition cues separate from the ongoing score and field sounds.
const durations = { radio: 0.24, clear: 0.16, fail: 0.28, finale: 0.88, finaleFailed: 0.56 };

function makeBuffer(context, cue) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(durations[cue] * rate), rate);
  const samples = buffer.getChannelData(0);
  const tau = 2 * Math.PI;
  const noiseMix = 1 - Math.exp(-tau * 210 / rate);
  let bass = 0;
  let phase = 0;
  const burst = (t, start, length) => {
    const elapsed = t - start;
    return elapsed < 0 || elapsed >= length ? 0 : Math.min(elapsed / 0.006, 1) * (1 - elapsed / length) ** 2;
  };
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const noise = Math.random() * 2 - 1;
    bass += (noise - bass) * noiseMix;
    if (cue === 'radio') {
      samples[i] = (noise - bass) * 0.12 * (burst(t, 0, 0.09) + burst(t, 0.095, 0.14));
    } else if (cue === 'clear') {
      const click = burst(t, 0, 0.035) + burst(t, 0.05, 0.10);
      samples[i] = (0.12 * Math.sin(tau * 920 * t) + 0.05 * noise) * click;
    } else if (cue === 'fail' || cue === 'finaleFailed') {
      phase += tau * Math.max(64, 185 - t * 380) / rate;
      samples[i] = (0.14 * Math.sin(phase) + 0.16 * bass) * burst(t, 0, durations[cue]);
    } else {
      phase += tau * (50 + 68 * Math.exp(-t * 15)) / rate;
      samples[i] = (0.22 * Math.sin(phase) + 0.4 * bass) * burst(t, 0, 0.88) + 0.17 * noise * burst(t, 0, 0.13);
    }
  }
  return buffer;
}

const mixKey = 'druze-tv-mix';
const defaults = { music: 55, effects: 100 };
const percent = (value, fallback) => Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : fallback;
const listeners = new Set();
let mix;

export function getMix() {
  if (!mix) {
    let saved;
    try { saved = JSON.parse(window.localStorage.getItem(mixKey)); } catch { /* storage unavailable */ }
    mix = {
      music: percent(saved?.music, defaults.music),
      effects: percent(saved?.effects, defaults.effects),
    };
  }
  return mix;
}

export function subscribeMix(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setVolume(channel, value) {
  if (!Object.hasOwn(defaults, channel) || !Number.isFinite(value)) return;
  mix = { ...getMix(), [channel]: percent(value) };
  try { window.localStorage.setItem(mixKey, JSON.stringify(mix)); } catch { /* keep the session mix */ }
  for (const listener of listeners) listener();
}

// One transport for both layers. Read the latest snapshot on each beat rather
// than restarting a phrase on every network update. Never catch up late beats.
function createScore(context, music, effects) {
  const voices = new Set();
  let state, timer, wind;
  let beat = 0;
  let nextTime = 0;

  function voice(bus, wave, hz, at, length, peak, attack, endHz = hz) {
    const osc = context.createOscillator();
    const envelope = context.createGain();
    if (typeof wave === 'string') osc.type = wave;
    else osc.setPeriodicWave(wave);
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.linearRampToValueAtTime(endHz, at + length);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(peak, at + attack);
    envelope.gain.linearRampToValueAtTime(0, at + length);
    osc.connect(envelope);
    envelope.connect(bus);
    voices.add(osc);
    osc.onended = () => {
      voices.delete(osc);
      osc.disconnect();
      envelope.disconnect();
    };
    osc.start(at);
    osc.stop(at + length);
  }

  function schedule() {
    const now = context.currentTime;
    const at = Math.max(nextTime, now + 0.015);
    const night = state.phase === 'NIGHT_ACTION';
    const second = state.missionIndex === 1;
    const settled = state.phase === 'DEBRIEF';
    const victory = settled && state.results?.[state.missionIndex]?.success;
    const pressure = night ? (state.alert >= 70 || state.event?.final ? 2 : 1) : 0;
    const bpm = settled ? 54 : night ? 62 + pressure * 18 : state.phase === 'DAY_PLANNING' ? 72 : 60;
    const pulse = 60 / bpm;
    const step = beat % 4;
    const bar = Math.floor(beat / 4);
    const space = state.event || state.checkpoint ? 0.32 : 1;
    const root = second ? 110 : 130.81;
    const pitch = semitones => root * 2 ** (semitones / 12);
    const bass = (victory ? [0, 4, 7, 0] : second ? [0, -5, -2, -7] : [0, -2, -5, -2])[bar % 4];

    // Bowed pedal, staggered open fifths, and a changing upper answer.
    if (!step) {
      voice(music, 'sine', pitch(bass), at, 4.3 * pulse, 0.078 * space, pulse * 0.6);
      voice(music, 'triangle', pitch(bass + 7), at + pulse * 0.25, 3.7 * pulse, 0.036 * space, pulse);
    }
    if (step === 2 || (step === 3 && bar % 2 && !settled)) {
      const degrees = victory ? [4, 7, 9, 12] : [0, 3, 5, 7, 10];
      const index = (bar * 3 + step + (state.completedSteps || 0)) % degrees.length;
      voice(music, 'sine', pitch(12 + degrees[index]), at, pulse * 1.7, 0.032 * space, 0.07);
    }
    if (night && (pressure === 2 || step % 2 === 0)) {
      voice(music, 'triangle', pitch(-5), at, pulse * 0.56, 0.049 * space, 0.025);
    }

    if (night && !step) {
      // A slow pitch sweep through random partials makes a gust without samples.
      if (!wind) {
        const spectrum = Float32Array.from({ length: 256 }, () => Math.random() * 2 - 1);
        wind = context.createPeriodicWave(new Float32Array(256), spectrum);
      }
      voice(effects, wind, 2, at, pulse * 4.2, 0.035 * space, pulse * 1.6, 3 + Math.random());
      if (second) {
        // Distant rail vibration, with a beating pair of low frequencies.
        for (const hz of [64, 66]) voice(effects, 'sine', hz, at, pulse * 3, 0.013 * space, pulse, hz - 5);
      } else if (bar % 2 === 0) {
        for (const offset of [0, 0.16]) voice(effects, 'sine', 2250, at + offset, 0.12, 0.006 * space, 0.03, 2550);
      }
    }
    beat++;
    nextTime = at + pulse;
    timer = setTimeout(schedule, (nextTime - now - 0.09) * 1000);
  }

  function stop() {
    clearTimeout(timer);
    timer = undefined;
    for (const voice of voices) voice.stop();
    voices.clear();
    beat = nextTime = 0;
  }

  return {
    stop,
    update(next) {
      if (next.phase === 'TRAINING') return stop();
      if (state?.code !== next.code || state?.phase !== next.phase || state?.missionIndex !== next.missionIndex) stop();
      state = next;
      if (timer === undefined) schedule();
    },
  };
}

export function createTvAudio() {
  let context;
  let enabled = false;
  let music, effects, score, unsubscribe;

  function applyMix() {
    const levels = getMix();
    music.gain.value = levels.music / 100;
    effects.gain.value = levels.effects / 100;
  }

  function updateScore() {
    if (!enabled || context.state !== 'running' || !previous) return;
    if (previous.paused || previous.event?.stage === 'detonation') score.stop();
    else score.update(previous);
  }
  let previous = null;
  let source;
  let revision = 0;
  const buffers = new Map();

  function silence() {
    if (!source) return;
    source.stop();
    source.disconnect();
    source = undefined;
  }

  function mute() {
    revision++;
    enabled = false;
    if (context) context.onstatechange = null;
    unsubscribe?.();
    score?.stop();
    silence();
  }

  function enable(onUnavailable) {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    try {
      if (!context || context.state === 'closed') {
        context = new Context();
        music = context.createGain();
        effects = context.createGain();
        music.connect(context.destination);
        effects.connect(context.destination);
        score = createScore(context, music, effects);
        buffers.clear();
      }
      const attempt = ++revision;
      const unavailable = () => {
        if (attempt !== revision) return;
        mute();
        onUnavailable();
      };
      let wasRunning = context.state === 'running';
      const resume = context.resume();
      context.onstatechange = () => {
        if (context.state === 'running') {
          wasRunning = true;
          updateScore();
        }
        // Some browsers interrupt an active context when the TV tab is hidden.
        // Let the next explicitly enabled cue play, rather than replaying old ones.
        else if (wasRunning || context.state === 'closed') unavailable();
      };
      resume.then(() => {
        if (attempt === revision) updateScore();
      }).catch(unavailable);
      enabled = true;
      applyMix();
      unsubscribe = subscribeMix(applyMix);
      updateScore();
      return true;
    } catch {
      mute();
      return false;
    }
  }

  return {
    enable, mute,
    accept(next) {
      const cue = tvCue(previous, next);
      previous = next;
      updateScore();
      if (next.paused || next.event?.stage === 'detonation') silence();
      if (!cue || !enabled || context?.state !== 'running') return;
      silence();
      if (!buffers.has(cue)) buffers.set(cue, makeBuffer(context, cue));
      const playing = context.createBufferSource();
      source = playing;
      playing.buffer = buffers.get(cue);
      playing.connect(effects);
      playing.onended = () => {
        if (source !== playing) return;
        playing.disconnect();
        source = undefined;
      };
      playing.start();
    },
    reset() {
      previous = null;
      score?.stop();
      silence();
    },
    dispose() {
      mute();
      previous = null;
      context?.close().catch(() => {});
      context = music = effects = score = undefined;
      buffers.clear();
    },
  };
}
