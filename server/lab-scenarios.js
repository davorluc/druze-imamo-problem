import { randomUUID } from 'node:crypto';
import { startCheckpoint, voteCheckpoint } from './checkpoint.js';
import { startDiversion, actDiversion } from './diversion.js';
import { updateAlert } from './specialties.js';

// Only lab callers create checkpoints. Never put answers or retry state in Game.snapshot().
const retries = new WeakMap();
const obstacles = new Map(Object.entries({
  radio: 'radio', searchlight: 'searchlight', wire: 'wires', sniper: 'sniper',
  intercept: 'transmission', documents: 'transmission', diversion: 'sniper', wiring: 'objective', detonation: 'objective',
  missing: 'radio', wounded: 'radio', alert: 'radio', flare: 'radio',
}));
const scenarios = new Set([...obstacles.keys(), 'lobby', 'guide', 'practice', 'briefing', 'planning', 'checkpoint', 'victory', 'defeat', 'debrief']);
const secondMission = new Set(['documents', 'diversion', 'checkpoint', 'detonation', 'debrief']);

function reset(game) {
  Object.assign(game, {
    pausedAt: null, resumeAt: null, trained: false, trainingResult: undefined, missionIndex: 0,
    assignments: new Map(), lastSecondary: new Map(), credits: new Map(), results: [], outcomes: [],
    alert: 0, progress: { cleared: 0, failed: 0, avoided: 0 }, eventsDone: [], log: [],
    event: null, lastEncounterResult: null, diversion: null, diversionResult: null,
    checkpoint: null, checkpointResult: null, conditions: null, specialties: null, nextAt: null,
  });
  for (const p of game.players) Object.assign(p, {
    ready: true, route: null, gear: null, locked: false, wounded: false,
    used: false, specialtyUsed: false, aidUsed: false, contributions: 0, clues: [],
  });
  game.enter('LOBBY');
}

function night(game) {
  game.advance(); // briefing -> planning
  game.advance(); // use the normal automatic loadout
}

function playUntil(game, id, success = true) {
  for (const spec of game.mission.obstacles) {
    if (spec.id === id) break;
    game.createEvent(spec);
    if (spec.final && game.missionIndex === 1) game.startDetonation(game.event);
    game.resolveEvent(!spec.final || success);
  }
}

function jump(game, scenario, mission) {
  reset(game);
  if (scenario === 'lobby') return;
  game.openOverview();
  if (scenario === 'guide') return;
  if (scenario === 'practice') return game.train();
  game.start();
  if ((mission === 1 && scenario !== 'intercept') || secondMission.has(scenario)) {
    night(game);
    playUntil(game);
    game.advance();
    game.advance();
  }
  if (scenario === 'briefing') return;
  if (scenario === 'planning') return game.advance();
  night(game);
  if (['victory', 'defeat', 'debrief'].includes(scenario)) {
    playUntil(game, null, scenario !== 'defeat');
    return game.advance();
  }
  const id = scenario === 'checkpoint' ? 'searchlight' : obstacles.get(scenario);
  playUntil(game, id);
  game.lastEncounterResult = null;
  if (scenario === 'checkpoint') return startCheckpoint(game);
  if (scenario === 'missing') game.players.find(p => p.gear === 'captured_radio').gear = null;
  if (['missing', 'flare'].includes(scenario) && !game.players.some(p => p.gear === 'flare_gun')) {
    game.players.find(p => p.gear === 'sniper_rifle').gear = 'flare_gun';
  }
  game.createEvent(game.mission.obstacles.find(o => o.id === id));
  if (scenario === 'diversion') startDiversion(game);
  if (scenario === 'detonation') game.startDetonation(game.event);
  if (scenario === 'wounded') game.players.find(p => p.id === game.event.operator).wounded = true;
  if (scenario === 'alert') game.alert = 100;
  updateAlert(game);
}

// Save gameplay only: the transport, clock, playtest recorder and player objects stay live.
const fields = ['phase', 'startedAt', 'deadline', 'nextAt', 'missionIndex', 'trained', 'trainingResult', 'reviewing',
  'assignments', 'lastSecondary', 'credits', 'results', 'outcomes', 'alert', 'progress', 'eventsDone', 'log',
  'event', 'lastEncounterResult', 'diversion', 'diversionResult', 'checkpoint', 'checkpointResult', 'conditions', 'specialties'];
function save(game, scenario, now) {
  const state = Object.fromEntries(fields.map(key => [key, game[key]]));
  retries.set(game, { scenario, now, state: structuredClone(state), players: structuredClone(game.players) });
}

// Also checkpoint encounters reached by playing forward from a jump or the lobby.
export function captureEncounter(game) {
  const e = game.event;
  if (!e && !game.checkpoint) return;
  const saved = retries.get(game)?.state;
  if (saved?.event?.id === e?.id && saved?.event?.stage === e?.stage && saved?.checkpoint?.id === game.checkpoint?.id) return;
  const scenario = game.checkpoint ? 'checkpoint' : game.phase === 'TRAINING' ? 'practice'
    : game.diversion ? 'diversion' : e.stage === 'detonation' ? 'detonation'
    : e.spec.final ? 'wiring' : e.spec.type === 'interrupt' ? 'intercept'
    : e.spec.type === 'hold' ? 'searchlight' : e.spec.type;
  save(game, scenario, game.now());
}

function retry(game, saved, now) {
  if (game.players.length !== saved.players.length || game.players.some((p, i) => p.id !== saved.players[i].id)) {
    throw new Error('Squad changed. Jump to the scenario again.');
  }
  const { state, players } = structuredClone(saved);
  const shift = now - saved.now;
  for (const key of ['startedAt', 'deadline', 'nextAt']) if (state[key] != null) state[key] += shift;
  for (const task of [state.event, state.diversion, state.checkpoint]) if (task) {
    task.deadline += shift;
    task.id = randomUUID(); // reject delayed actions from the previous attempt
  }
  for (const entry of state.log) entry.at += shift;
  if (state.lastEncounterResult) state.lastEncounterResult.at += shift;
  Object.assign(game, state, { pausedAt: null, resumeAt: null });
  game.players.forEach((p, i) => Object.assign(p, players[i], { connected: p.connected }));
}

function checkpointAnswer(c) {
  const reports = [...c.reports.values()];
  const guards = reports.reduce((sum, r) => sum + r.guards, 0);
  const reinforced = reports.filter(r => r.guards === 3).length;
  return { guards, reinforced, capacity: c.capacity, choice: reinforced <= 1 ? 'bluff' : guards <= c.capacity ? 'distract' : 'detour' };
}

function force(game, success) {
  if (game.phase === 'TRAINING') return game.finishTraining(success ? 'completed' : 'timeout');
  const c = game.checkpoint;
  const d = game.diversion;
  const e = game.event;
  if (c) {
    c.votes.clear();
    // A random layout may have no losing vote. Reinforce two posts for a forced bluff failure.
    if (!success) for (const report of [...c.reports.values()].slice(0, 2)) report.guards = 3;
    const choice = success ? checkpointAnswer(c).choice : 'bluff';
    for (const p of game.players) voteCheckpoint(game, p, { checkpointId: c.id, choice });
    game.nextAt = game.now() + 6000 * game.speed;
  } else if (d) {
    const player = game.players.find(p => d.playerId ? p.id === d.playerId : p.connected && !d.assigned.includes(p.id));
    const act = data => actDiversion(game, player, { diversionId: d.id, ...data });
    if (!d.playerId) act({ action: 'volunteer' });
    while (game.diversion) {
      const signal = d.sequence[d.step];
      act({ action: 'tap', step: d.step, signal: success ? signal : signal % 3 + 1 });
    }
  } else if (!e) throw new Error('No active encounter.');
  else if (success && e.spec.final && e.spec.type === 'wire' && game.missionIndex === 1) game.startDetonation(e);
  else if (success && e.missingGear) game.act(game.players.find(p => p.gear === 'flare_gun').id, { kind: 'flare', eventId: e.id });
  else game.resolveEvent(success);
  updateAlert(game);
}

export function labScenario(room, action, now = room.now()) {
  const saved = retries.get(room);
  const { type, scenario = type === 'jump' ? undefined : saved?.scenario } = action ?? {};
  const mission = action?.mission ?? (type === 'reroll' ? saved?.state.missionIndex : undefined)
    ?? (['wiring', 'victory', 'defeat'].includes(scenario) ? 1 : 0);
  if (!['jump', 'retry', 'reroll', 'success', 'failure'].includes(type)) throw new Error('Unknown lab action.');
  if (type !== 'success' && type !== 'failure' && !scenarios.has(scenario)) throw new Error('Unknown lab scenario.');
  if (![0, 1].includes(mission)) throw new Error('Unknown lab mission.');
  if (['jump', 'reroll'].includes(type) && scenario !== 'lobby' &&
      (room.players.length < 4 || room.players.length > 6 || room.players.some(p => !p.connected))) {
    throw new Error('Lab requires 4–6 connected players.');
  }
  if (!Number.isFinite(now)) throw new Error('Invalid lab time.');
  const clock = room.now;
  room.now = () => now;
  try {
    if (type === 'jump' || type === 'reroll') {
      jump(room, scenario, mission);
      save(room, scenario, now);
    } else if (type === 'retry') {
      if (saved?.scenario !== scenario) throw new Error('Jump to the scenario before retrying.');
      retry(room, saved, now);
      save(room, scenario, now);
    } else force(room, type === 'success');
    return labInspect(room);
  } finally { room.now = clock; }
}

export function labInspect(room) {
  const { checkpoint: c, diversion: d, event: e } = room;
  if (c) return { type: 'checkpoint', ...checkpointAnswer(c) };
  if (!e && !d) return null;
  const answer = {};
  if (d) answer.diversion = { playerId: d.playerId ?? room.players.find(p => !d.assigned.includes(p.id))?.id ?? null, sequence: [...d.sequence], step: d.step };
  if (!e) return { type: 'diversion', ...answer };
  const panel = e.panel;
  Object.assign(answer, { type: e.stage ?? e.spec.type, operator: e.operator, participants: [...e.participants] });
  if (room.phase === 'TRAINING') return { ...answer, type: 'practice', value: e.target, pin: e.verifier ? e.pin : null };
  if (!e.spec.final) answer.flare = room.players.find(p => p.gear === 'flare_gun' && !p.used)?.id ?? null;
  if (e.missingGear) return { ...answer, type: 'missing', gear: e.spec.gear };
  if (!panel) return { ...answer, holdMs: 3000 * room.speed };
  answer.roles = structuredClone(panel.roles);
  if (panel.bearings) return { ...answer, frequency: panel.frequency, bearing: panel.bearing, response: panel.response };
  if (panel.wires) return { ...answer, value: panel.target, wire: { ...panel.wires.find(w => w.id === panel.target) } };
  if (e.spec.type === 'sniper') return { ...answer, x: panel.target.x, y: panel.target.y };
  return { ...answer, value: structuredClone(panel.target) };
}
