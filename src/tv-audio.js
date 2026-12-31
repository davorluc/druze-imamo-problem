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

// Short sound effects, not a score: band-limited static, mechanical clicks,
// and a soft low impact. No samples, loops or ticking under spoken clues.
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

export function createTvAudio() {
  let context;
  let enabled = false;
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
    silence();
  }

  function enable(onUnavailable) {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    try {
      if (!context || context.state === 'closed') {
        context = new Context();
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
        if (context.state === 'running') wasRunning = true;
        // Some browsers interrupt an active context when the TV tab is hidden.
        // Let the next explicitly enabled cue play, rather than replaying old ones.
        else if (wasRunning || context.state === 'closed') unavailable();
      };
      resume.catch(unavailable);
      enabled = true;
      return true;
    } catch {
      return false;
    }
  }

  return {
    enable, mute,
    accept(next) {
      const cue = tvCue(previous, next);
      previous = next;
      if (next.paused || next.event?.stage === 'detonation') silence();
      if (!cue || !enabled || context?.state !== 'running') return;
      silence();
      if (!buffers.has(cue)) buffers.set(cue, makeBuffer(context, cue));
      const playing = context.createBufferSource();
      source = playing;
      playing.buffer = buffers.get(cue);
      playing.connect(context.destination);
      playing.onended = () => {
        if (source !== playing) return;
        playing.disconnect();
        source = undefined;
      };
      playing.start();
    },
    reset() {
      previous = null;
      silence();
    },
    dispose() {
      mute();
      previous = null;
      context?.close().catch(() => {});
      context = undefined;
      buffers.clear();
    },
  };
}
