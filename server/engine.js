import { randomInt, randomUUID } from 'node:crypto';
import { Playtest } from './playtest.js';
import { setupPanel, panelView, panelAction, clearPanel } from './panels.js';
import { setupPuzzle, puzzleView, puzzleAction, clearPuzzle } from './field-puzzles.js';
import { setupConditions, conditionView, applyConditions } from './conditions.js';
import { startSpecialties, specialtyView, specialtyAction, updateAlert } from './specialties.js';

const instrument = e => ['wire', 'radio'].includes(e.spec.type);
function resetControls(e, id) {
  if (e?.panel) (instrument(e) ? clearPanel : clearPuzzle)(e, id);
}
import { startCheckpoint, tickCheckpoint, voteCheckpoint, checkpointView } from './checkpoint.js';
import { startDiversion, tickDiversion, actDiversion, diversionView } from './diversion.js';
import { buildStory } from './stories.js';
import { MISSIONS, GEAR, PHASE_SECONDS, PLAYER_COLORS } from '../shared/content.js';
import { PORTRAIT_COUNT } from '../shared/portraits.js';

const choose = (xs) => xs[randomInt(xs.length)];
const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
export function validatePortrait(portrait) {
  requireThat(portrait === undefined || (Number.isInteger(portrait) && portrait >= 0 && portrait < PORTRAIT_COUNT), 'Choose a valid portrait.');
}
export class Game {
  constructor(code, { speed = 1, now = Date.now, onRecord } = {}) {
    this.code = code;
    this.hostToken = randomUUID();
    this.speed = speed;
    this.now = now;
    this.phase = 'LOBBY';
    this.deadline = null;
    this.pausedAt = null;
    this.resumeAt = null;
    this.reviewing = false;
    this.trained = false;
    this.assignments = new Map();
    this.lastSecondary = new Map();
    this.credits = new Map();
    this.progress = { cleared: 0, failed: 0, avoided: 0 };
    this.missionIndex = 0;
    this.players = [];
    this.results = [];
    this.alert = 0;
    this.event = null;
    this.lastEncounterResult = null;
    this.eventsDone = [];
    this.log = [];
    this.updatedAt = now();
    this.hostConnected = false;
    this.playtest = new Playtest({ code, speed, now, onRecord });
    this.record('session_created', { schemaVersion: 1, sessionId: this.playtest.id, roomCode: code, speed, phaseSeconds: { ...PHASE_SECONDS } });
    this.record('phase_entered');
  }
  record(type, details = {}) { this.playtest.record(type, { missionIndex: this.missionIndex, phase: this.phase, ...details }); }
  setHostConnected(connected, reason = '') {
    if (this.hostConnected !== connected) this.record('host_connection', { connected, reason });
    this.hostConnected = connected;
  }
  get mission() { return MISSIONS[this.missionIndex]; }
  get duration() {
    const seconds = PHASE_SECONDS[this.phase];
    return seconds === undefined ? null : seconds * 1000 * this.speed;
  }
  get gearPool() { return GEAR.filter(g => g.id !== 'medkit' || this.players.length >= 5); }
  join(name, token, portrait) {
    validatePortrait(portrait);
    const existing = this.players.find(p => p.token === token);
    if (existing) {
      // A replacement tab can supersede the old socket before its disconnect arrives.
      resetControls(this.event, existing.id);
      if (this.event?.holds) delete this.event.holds[existing.id];
      this.record('player_rejoined', { playerId: existing.id, wasConnected: existing.connected });
      existing.connected = true;
      return existing;
    }
    requireThat(this.phase === 'LOBBY', 'This operation has already started. Rejoin from your original browser.');
    requireThat(this.players.length < 6, 'This squad is full (6 comrades maximum).');
    requireThat(typeof name === 'string' && name.trim().length >= 2 && name.trim().length <= 18, 'Use a codename of 2–18 characters.');
    requireThat(!this.players.some(p => p.name.toLowerCase() === name.trim().toLowerCase()), 'That codename is already in use.');
    const player = { id: randomUUID(), token: randomUUID(), name: name.trim(), portrait: portrait ?? this.players.length, connected: true, ready: false, route: null, gear: null, locked: false, wounded: false, used: false, contributions: 0, clues: [], color: PLAYER_COLORS.find(color => !this.players.some(p => p.color === color)) };
    this.players.push(player);
    this.record('player_joined', { playerId: player.id, name: player.name });
    return player;
  }
  disconnect(id, reason = 'transport_disconnect') {
    const p = this.players.find(p => p.id === id);
    if (p) {
      if (p.connected) this.record('player_disconnected', { playerId: id, reason, eventId: this.event?.id ?? null });
      p.connected = false;
      resetControls(this.event, id);
      if (this.event?.holds) delete this.event.holds[id];
    }
  }
  remove(id) {
    requireThat(this.phase === 'LOBBY', 'The roster is locked during an operation.');
    if (this.players.some(p => p.id === id)) this.record('player_removed', { playerId: id });
    this.players = this.players.filter(p => p.id !== id);
  }
  requireReadySquad() {
    requireThat(this.players.length >= 4 && this.players.length <= 6 && this.players.every(p => p.connected && p.ready), 'You need 4–6 connected, ready comrades.');
  }
  openOverview() {
    requireThat(this.phase === 'LOBBY', 'The overview can only be opened from the lobby.');
    this.requireReadySquad();
    this.enter('OVERVIEW');
  }
  backToLobby() {
    requireThat(this.phase === 'OVERVIEW', 'You can only return to the lobby from the overview.');
    this.enter('LOBBY');
  }
  start() {
    requireThat(this.phase === 'OVERVIEW', 'Open the overview before starting the operation.');
    this.requireReadySquad();
    this.enter('BRIEFING');
  }
  get paused() { return this.pausedAt !== null; }
  requireActive() { requireThat(!this.paused, 'The operation is paused.'); }
  pause() {
    this.requireActive();
    requireThat(this.deadline !== null, 'No active timer to pause.');
    this.pausedAt = this.now();
    if (this.event) this.event.holds = {};
    resetControls(this.event);
    this.record('game_paused', { eventId: this.event?.id ?? null });
  }
  resume() {
    requireThat(this.paused && this.resumeAt === null, 'The operation is not awaiting resume.');
    this.resumeAt = this.now() + 3000 * this.speed;
    this.record('resume_started', { resumeAt: this.resumeAt });
  }
  train() {
    requireThat(this.phase === 'OVERVIEW', 'Open the overview before training.');
    this.requireReadySquad();
    this.enter('TRAINING');
    this.deadline = this.startedAt + 45000 * this.speed;
    const pool = [...this.players];
    const draw = () => pool.splice(randomInt(pool.length), 1)[0].id;
    const extra = pool.length >= 5;
    this.event = {
      id: randomUUID(), spec: { id: 'training', type: 'radio', gear: 'captured_radio', title: 'RADIO DRILL', prompt: 'Relay the frequency and tune the radio.' },
      operator: draw(), reader: draw(), verifier: extra ? draw() : null, pin: String(randomInt(100, 1000)),
      participants: extra ? [draw()] : [], holds: {}, lookoutDone: false, attempts: 0, target: randomInt(400, 501), deadline: this.deadline,
    };
    this.record('training_started');
  }
  finishTraining(cause = 'skipped') {
    this.requireActive();
    requireThat(this.phase === 'TRAINING', 'No training exercise is active.');
    this.record('training_finished', { cause });
    this.trained = true;
    this.trainingResult = cause;
    this.event = null;
    this.enter('OVERVIEW');
  }
  enter(phase) {
    this.phase = phase;
    this.reviewing = false;
    this.record('phase_entered');
    this.startedAt = this.now();
    const duration = this.duration;
    this.deadline = duration === null ? null : this.startedAt + duration;
    if (phase === 'BRIEFING') {
      this.alert = this.missionIndex && !this.results[0]?.success ? 25 : 0;
      this.record('mission_started', { missionId: this.mission.id, title: this.mission.title, playerCount: this.players.length, startingAlert: this.alert });
      this.event = null;
      this.lastEncounterResult = null;
      this.eventsDone = [];
      this.diversion = this.diversionResult = this.checkpoint = this.checkpointResult = null;
      this.nextAt = null;
      this.progress = { cleared: 0, failed: 0, avoided: 0 };
      this.log = [];
      const clueCount = this.players.length === 5 ? 10 : 12;
      this.players.forEach((p, i) => {
        p.route = null; p.gear = null; p.locked = false; p.wounded = false; p.used = false;
        p.clues = this.mission.clues.slice(0, clueCount).filter((_, j) => j % this.players.length === i);
      });
      setupConditions(this);
      startSpecialties(this);
    }
    if (phase === 'NIGHT_ACTION') {
      // Cover the objective and unavoidable panels before route-specific or support gear.
      const panels = this.mission.obstacles.filter(o => o.gear && !o.route);
      const draft = [
        ...panels.filter(o => o.final).map(o => o.gear),
        ...panels.filter(o => !o.final).map(o => o.gear),
        ...this.gearPool.map(g => g.id),
      ];
      for (const p of this.players) {
        const autoAssigned = !p.locked;
        p.gear ||= draft.find(id => !this.players.some(other => other.gear === id));
        if (autoAssigned && p.gear === 'satchel_charge') p.route = 'river';
        p.route ||= this.mission.routes[this.players.indexOf(p) % 3].id;
        p.locked = true;
        if (autoAssigned) this.record('loadout_locked', { playerId: p.id, route: p.route, gear: p.gear, automatic: true });
      }
      this.nextAt = this.startedAt + this.mission.obstacles[0].at * 1000 * this.speed;
      this.addLog('Nightfall. Keep your voices low and your phones close.');
    }
    if (phase === 'DEBRIEF') this.finishMission();
  }
  advance() {
    this.requireActive();
    if (this.phase === 'TRAINING') this.finishTraining('timeout');
    else if (this.phase === 'BRIEFING') this.enter('DAY_PLANNING');
    else if (this.phase === 'DAY_PLANNING') this.enter('NIGHT_ACTION');
    else if (this.phase === 'NIGHT_ACTION') { if (this.event) this.resolveEvent(false, '', 'phase_ended'); this.enter('DEBRIEF'); }
    else if (this.phase === 'DEBRIEF' && this.missionIndex === 0) { this.missionIndex = 1; this.enter('BRIEFING'); }
  }
  plan(id, { route, gear, lock }) {
    this.requireActive();
    requireThat(this.phase === 'DAY_PLANNING' && this.now() < this.deadline, 'Planning is not open.');
    const p = this.players.find(p => p.id === id);
    requireThat(p?.connected, 'Reconnect before planning.');
    if (p.locked && lock === false) {
      p.locked = false;
      p.route = p.gear = null;
      if (this.reviewing) {
        this.reviewing = false;
        this.deadline = Math.max(this.planningDeadline, this.now() + 15000 * this.speed);
      }
      this.record('loadout_unlocked', { playerId: id });
      return;
    }
    requireThat(!p.locked, 'Your loadout is already locked.');
    requireThat(this.mission.routes.some(r => r.id === route), 'Choose a route.');
    requireThat(this.gearPool.some(g => g.id === gear), 'Choose a gear item.');
    requireThat(!this.players.some(other => other.id !== id && other.gear === gear), 'Another comrade has taken that item. Choose another.');
    p.route = route; p.gear = gear; p.locked = Boolean(lock);
    this.record(p.locked ? 'loadout_locked' : 'loadout_selected', { playerId: id, route, gear, automatic: false });
    if (this.players.every(p => p.locked)) {
      this.reviewing = true;
      this.planningDeadline = this.deadline;
      this.deadline = this.now() + 10000 * this.speed;
      this.record('review_started', { deadline: this.deadline });
    }
  }
  tick() {
    this.step();
    if (this.phase === 'NIGHT_ACTION' && !this.paused) updateAlert(this);
  }
  step() {
    const now = this.now();
    if (this.paused) {
      if (this.resumeAt === null || now < this.resumeAt) return;
      const shift = this.resumeAt - this.pausedAt;
      if (this.lastEncounterResult) this.lastEncounterResult.at += shift;
      this.startedAt += shift;
      this.deadline += shift;
      if (this.reviewing) this.planningDeadline += shift;
      for (const task of [this.event, this.checkpoint, this.diversion]) if (task) task.deadline += shift;
      if (this.nextAt != null) this.nextAt += shift;
      this.pausedAt = this.resumeAt = null;
      this.record('game_resumed', { pausedMs: shift });
    }
    if (this.deadline === null) return;
    if (this.phase === 'NIGHT_ACTION' || this.phase === 'TRAINING') {
      if (this.event) {
        const e = this.event;
        if (!e.panel && e.participants?.length && e.participants.every(id => e.holds[id] !== undefined && now - e.holds[id] >= 3000 * this.speed && e.holds[id] + 3000 * this.speed <= e.deadline)) {
          if (e.spec.type === 'hold') this.resolveEvent(true);
          else if (!e.lookoutDone) { e.lookoutDone = true; this.record('lookout_completed', { eventId: e.id, participants: [...e.participants] }); }
        }
        if (this.phase === 'TRAINING') {
          if (now >= e.deadline) this.finishTraining('timeout');
          return;
        }
        if (this.event && now >= this.event.deadline) this.resolveEvent(false);
      }
      if (this.diversion) tickDiversion(this);
      if (this.checkpoint) {
        tickCheckpoint(this);
        if (!this.checkpoint) this.nextAt = now + 6000 * this.speed;
      }
      if (now < this.deadline && !this.event && !this.diversion && !this.checkpoint && now >= this.nextAt) {
        const next = this.mission.obstacles.find(o => !this.eventsDone.includes(o.id));
        if (this.missionIndex === 1 && this.eventsDone.length === 2 && !this.checkpointResult) {
          startCheckpoint(this);
          this.deadline = Math.max(this.deadline, this.checkpoint.deadline + 8000 * this.speed);
        } else if (next) {
          this.createEvent(next);
          if (this.missionIndex === 1 && next.id === 'sniper' && this.event && !this.event.missingGear) startDiversion(this);
        }
      }
    }
    if (now >= this.deadline) this.advance();
  }
  addLog(text) { this.log.unshift({ text, at: this.now() }); this.log = this.log.slice(0, 8); }
  assign(player) {
    if (!player) return null;
    this.assignments.set(player.id, (this.assignments.get(player.id) ?? 0) + 1);
    return player.id;
  }
  createEvent(spec) {
    this.eventsDone.push(spec.id);
    const team = this.players.filter(p => !spec.route || p.route === spec.route);
    if (!team.length) {
      this.nextAt = this.now() + 2500 * this.speed;
      this.deadline = Math.max(this.deadline, this.nextAt + 8000 * this.speed);
      this.progress.avoided++;
      this.record('encounter_avoided', { obstacleId: spec.id, title: spec.title, route: spec.route });
      this.addLog(`${spec.title}: route clear. Obstacle avoided.`);
      return;
    }
    const carrier = spec.gear && this.players.find(p => p.gear === spec.gear);
    const missingGear = Boolean(spec.gear && !carrier);
    const candidates = this.players.filter(p => p !== carrier);
    const pick = role => {
      if (!candidates.length) return null;
      const count = p => this.assignments.get(p.id) ?? 0;
      const online = candidates.filter(p => p.connected);
      const pool = online.length ? online : candidates;
      const lowest = Math.min(...pool.map(count));
      const eligible = pool.filter(p => count(p) === lowest);
      const fresh = eligible.filter(p => this.lastSecondary.get(p.id) !== role);
      const player = choose(fresh.length ? fresh : eligible);
      this.lastSecondary.set(player.id, role);
      candidates.splice(candidates.indexOf(player), 1);
      return this.assign(player);
    };
    const panel = spec.type !== 'hold' && !missingGear;
    const operator = panel ? (carrier ? this.assign(carrier) : pick('operator')) : null;
    const reader = panel ? pick('reader') : null;
    const escort = spec.final && team.some(p => p !== carrier && p.route === 'river');
    const baseSeconds = spec.final && this.missionIndex === 1 ? 50 : 40;
    const seconds = panel ? baseSeconds + (escort ? 5 : carrier?.route === 'road' ? 4 : 0) : 14;
    const windowMs = seconds * 1000 * this.speed;
    const event = {
      id: randomUUID(), spec, operator, reader, verifier: null,
      participants: spec.type === 'hold' ? team.map(p => this.assign(p)) : [],
      holds: {}, lookoutDone: false, windowMs, deadline: this.now() + windowMs,
      missingGear, attempts: 0,
    };
    applyConditions(this, event);
    if (panel) (instrument(event) ? setupPanel : setupPuzzle)(this, event);
    this.event = event;
    // A slow group still gets the full next panel and a moment to see its result.
    this.deadline = Math.max(this.deadline, event.deadline + (spec.final ? 0 : 8000 * this.speed));
    const controls = !panel ? [] : instrument(event)
      ? [event.panel.roles.power ?? event.panel.roles.antenna]
      : [reader, ...event.participants];
    this.record('encounter_started', { controls, eventId: event.id, obstacleId: spec.id, title: spec.title, encounterType: spec.type, final: Boolean(spec.final), operator: event.operator, reader: event.reader, verifier: event.verifier ?? null, participants: [...event.participants], cooperative: panel, windowMs: event.windowMs, missingGear: event.missingGear, alertBefore: this.alert });
    this.addLog(spec.title);
    if (event.missingGear && (spec.final || !this.players.some(p => p.gear === 'flare_gun' && !p.used))) this.resolveEvent(false, 'Required gear was left behind.', 'missing_gear');
    else if (spec.requiredRoute && carrier?.route !== spec.requiredRoute) this.resolveEvent(false, 'The charge carrier did not take the riverbed.', 'wrong_route');
  }
  act(id, data) {
    try { return this.handleAction(id, data); }
    finally { if (this.phase === 'NIGHT_ACTION' && !this.paused) updateAlert(this); }
  }
  handleAction(id, data) {
    this.requireActive();
    const p = this.players.find(p => p.id === id);
    requireThat(p?.connected, 'Reconnect before acting.');
    const training = this.phase === 'TRAINING';
    requireThat(training || this.phase === 'NIGHT_ACTION', 'No active field operation.');
    if (training) requireThat(!data.kind || ['submit', 'hold'].includes(data.kind), 'Use the radio practice controls.');
    if (data.kind === 'specialty' || data.kind === 'aid') return specialtyAction(this, p, data);
    if (data.kind === 'vote') {
      voteCheckpoint(this, p, data);
      if (!this.checkpoint) this.nextAt = this.now() + 6000 * this.speed;
      return;
    }
    if (data.kind === 'diversion') return actDiversion(this, p, data);
    if (data.kind === 'medkit') {
      this.record('action_submitted', { playerId: id, eventId: null, kind: 'medkit' });
      requireThat(p.gear === 'medkit' && !p.used, 'No field treatment remaining.');
      const target = this.players.find(x => x.id === data.target && x.wounded);
      requireThat(target, 'Select a wounded comrade.');
      target.wounded = false; p.used = true; this.credit(id, 'medkit'); this.record('medkit_used', { playerId: id, targetId: target.id }); this.addLog(`${p.name} treated ${target.name}.`); return;
    }
    const e = this.event;
    requireThat(e && data.eventId === e.id, 'That obstacle has already ended.');
    requireThat(this.now() < e.deadline, 'Too late. The obstacle window has closed.');
    if (data.kind === 'flare') {
      requireThat(p.gear === 'flare_gun' && !p.used && !e.spec.final, 'The flare is unavailable for this obstacle.');
      this.record('action_submitted', { playerId: id, eventId: e.id, kind: 'flare' });
      e.flareId = id;
      p.used = true; this.credit(id, 'flare'); this.alert = Math.max(0, this.alert - 5); this.resolveEvent(true, 'Emergency flare deployed.', 'flare'); return;
    }
    if (!e.panel && data.kind === 'hold') {
      requireThat(e.participants.includes(id), 'You are not assigned to this hold.');
      if (Boolean(data.down) !== (e.holds[id] !== undefined)) this.record('hold_changed', { playerId: id, eventId: e.id, down: Boolean(data.down) });
      if (data.down && e.holds[id] === undefined) e.holds[id] = this.now();
      if (!data.down) delete e.holds[id];
      return;
    }
    requireThat(!e.missingGear, 'Required equipment is missing. Ask the flare carrier for an emergency bypass.');
    if (training) {
      requireThat(id === e.operator, 'Relay your instructions to the assigned operator.');
      if (e.participants.length) requireThat(e.lookoutDone, 'Wait for your lookout to hold cover for 3 seconds.');
      if (e.verifier) requireThat(String(data.pin) === e.pin, 'Verification code incorrect. Ask your second reader.');
      requireThat(Number(data.value) === e.target, 'Incorrect. Ask your reader and try again.');
      return this.finishTraining('completed');
    }
    requireThat(e.panel, 'You are not assigned to this hold.');
    const correct = (instrument(e) ? panelAction : puzzleAction)(this, e, p, data);
    if (correct === undefined) {
      this.record('panel_assisted', { playerId: id, eventId: e.id, kind: data.kind });
      return;
    }
    this.record('action_submitted', { playerId: id, eventId: e.id, kind: 'submission' });
    this.record('answer_checked', { playerId: id, eventId: e.id, correct });
    if (correct) {
      if (this.mission.id === 'iron_viaduct' && e.spec.final && e.spec.type === 'wire') this.startDetonation(e);
      else this.resolveEvent(true);
    } else {
      e.attempts++;
      if (e.attempts === 1 && p.route === 'ridge' && e.spec.gear) {
        this.record('ridge_cover', { eventId: e.id, playerId: id });
        this.addLog(`${p.name} caught the mistake under cover.`);
        throw new Error('Incorrect. Ridge cover prevented +5 alert. Two attempts left.');
      }
      this.alert = Math.min(100, this.alert + 5);
      if (e.attempts >= 3) this.resolveEvent(false, 'Three incorrect attempts.', 'incorrect_attempts');
      else throw new Error(`Incorrect. ${3 - e.attempts} attempts left. Ask your reader!`);
    }
  }
  startDetonation(wire) {
    const deadline = this.now() + 14000 * this.speed;
    this.deadline = Math.max(this.deadline, deadline);
    this.event = {
      id: wire.id, objectiveId: wire.spec.id, stage: 'detonation', deadline, windowMs: 14000 * this.speed, attempts: wire.attempts,
      spec: { ...wire.spec, id: 'detonation', type: 'hold', title: 'CHARGE ARMED', prompt: 'Everyone hold together to detonate the charges!' },
      operator: null, reader: null, verifier: null, participants: this.players.map(p => this.assign(p)), holds: {}, lookoutDone: false,
    };
    this.record('detonation_started', { eventId: wire.id, obstacleId: wire.spec.id, participants: [...this.event.participants], windowMs: 14000 * this.speed });
    this.addLog('Charge armed. Hold together to detonate!');
  }
  credit(id, role) {
    if (!id) return;
    this.players.find(p => p.id === id).contributions++;
    const counts = this.credits.get(id) ?? {};
    counts[role] = (counts[role] ?? 0) + 1;
    this.credits.set(id, counts);
  }
  resolveEvent(success, reason = '', cause = success ? 'completed' : 'timeout') {
    const e = this.event;
    if (!e) return;
    const obstacleId = e.objectiveId ?? e.spec.id;
    this.progress[success ? 'cleared' : 'failed']++;
    if (success && cause !== 'flare') {
      this.credit(e.operator, 'operator');
      this.credit(e.reader, 'reader');
      this.credit(e.verifier, 'verifier');
      e.participants.forEach(id => this.credit(id, e.stage ?? (e.panel ? 'teamwork' : 'hold')));
    }
    const previousAlert = this.alert;
    let woundedPlayerId = null;
    if (!success) {
      const discount = this.missionIndex === 1 && this.results[0]?.success ? 5 : 0;
      const exposedEscort = e.spec.type === 'sniper' && this.players.filter(p => p.route === 'river').length > 1;
      this.alert = Math.min(100, this.alert + Math.max(0, e.spec.penalty + (exposedEscort ? 5 : 0) - discount));
      const exposed = this.players.filter(p => !p.wounded && (e.spec.type !== 'hold' || e.participants.includes(p.id)));
      const victim = exposed.find(p => p.id === e.operator) || exposed[0];
      if (victim) { victim.wounded = true; woundedPlayerId = victim.id; }
    }
    this.record('encounter_resolved', { eventId: e.id, obstacleId, remainingMs: Math.max(0, Math.round((e.deadline - this.now()) / this.speed)), success, cause, reason: reason || (success ? 'Completed.' : 'Action window expired.'), attempts: e.attempts, alertAfter: this.alert, woundedPlayerId });
    const at = this.now();
    this.lastEncounterResult = {
      id: e.id, title: e.spec.title, success, actorId: e.flareId ?? e.operator,
      ...(e.spec.final && { final: true }),
      ...(!success && { alertPenalty: this.alert - previousAlert, woundedPlayerId }),
      reason: reason || (success ? '' : cause === 'phase_ended' ? 'Night phase ended.' : 'Time ran out.'), at,
    };
    this.log.unshift({ text: `${success ? 'SUCCESS' : 'FAILED'} · ${e.spec.title}${reason ? ` — ${reason}` : ''}`, at });
    this.log = this.log.slice(0, 8);
    this.outcomes ||= [];
    this.outcomes.push({ mission: this.missionIndex, id: obstacleId, success });
    const rest = e.spec.final ? 6 : !success ? 7 : this.missionIndex ? 4 : 6;
    this.nextAt = at + rest * 1000 * this.speed;
    if (e.spec.final) this.deadline = this.nextAt;
    else this.deadline = Math.max(this.deadline, this.nextAt + 8000 * this.speed);
    this.event = null;
  }
  commendations() {
    const awards = {
      teamwork: ['Field Partner', 'helped solve a squad puzzle'],
      diversion: ['Decoy', 'drew the patrol away'],
      medkit: ['Field Medic', 'treated wounded comrades'],
      flare: ['Signal Fire', 'bypassed obstacles with a flare'],
      operator: ['Steady Hands', 'worked the live panel'],
      reader: ['Voice of the Resistance', 'carried the vital instructions'],
      verifier: ['Cipher Keeper', 'held the verification code'],
      hold: ['Night Watch', 'held cover for the squad'],
      detonation: ['Bridge Breaker', 'triggered the charges with the squad'],
    };
    return this.players.map(p => {
      const [role, count] = Object.entries(this.credits.get(p.id) ?? {}).sort((a, b) => b[1] - a[1])[0] ?? [];
      if (!role) return { playerId: p.id, title: 'Reserve Comrade', description: 'Stood with the squad through the campaign.' };
      const [title, action] = awards[role] ?? awards.teamwork;
      return { playerId: p.id, title, description: `${p.name} ${action} ${count} time${count === 1 ? '' : 's'}.` };
    });
  }
  finishMission() {
    const outcomes = (this.outcomes || []).filter(o => o.mission === this.missionIndex);
    const cleared = outcomes.filter(o => o.success).length;
    const wounded = this.players.filter(p => p.wounded).length;
    const objective = outcomes.some(o => o.id === 'objective' && o.success);
    const success = objective && this.alert < 100 && cleared >= Math.ceil(outcomes.length / 2);
    const bonus = this.diversionResult?.bonus ?? 0;
    const score = Math.max(0, cleared * 150 + (success ? 500 : 0) + (100 - this.alert) * 5 - wounded * 75 + bonus);
    this.results[this.missionIndex] = { success, score, bonus, story: buildStory(this), alert: this.alert, wounded, cleared, total: outcomes.length, objective };
    if (this.missionIndex === 1) this.results[1].commendations = this.commendations();
    this.record('mission_finished', { result: { ...this.results[this.missionIndex] } });
    if (this.missionIndex === 1) this.deadline = null;
  }
  snapshot(playerId = null) {
    const p = this.players.find(p => p.id === playerId);
    const e = this.event;
    let assignment = null;
    if (p && e?.panel) {
      const role = e.operator === p.id ? 'operator' : e.reader === p.id ? 'reader' : e.participants.includes(p.id) ? 'partner' : 'support';
      assignment = { role };
    } else if (p && e) {
      assignment = { role: 'support', instruction: 'Listen to your squad. Relay instructions aloud and watch the shared screen.' };
      if (e.reader === p.id) {
        assignment = { role: 'reader', instruction: `Tune to ${(e.target / 10).toFixed(1)} MHz.` };
      }
      if (e.verifier === p.id) assignment = { role: 'verifier', instruction: `Second authentication code: ${e.pin}. Read this to the operator.` };
      if (e.operator === p.id) assignment = { role: 'operator', instruction: `Your ${e.spec.type === 'interrupt' ? 'signal panel' : GEAR.find(g => g.id === e.spec.gear)?.name || 'panel'} is live. Ask your reader for instructions.`, needsPin: Boolean(e.verifier) };
      if (e.participants.includes(p.id)) assignment = { role: 'hold', instruction: e.stage === 'detonation' ? e.spec.prompt : e.spec.type === 'hold' ? 'Take cover! Everyone on your route must hold together.' : `You are the lookout. Hold cover for ${3000 * this.speed / 1000} seconds so the operator can work.` };
      if (e.missingGear) assignment = { role: 'support', instruction: 'Required equipment is missing. Flare carrier: deploy your emergency flare before time runs out!' };
    }
    const realNow = this.now();
    return {
      code: this.code, phase: this.phase, missionIndex: this.missionIndex, mission: { ...this.mission, clues: undefined, obstacles: undefined },
      completedSteps: this.progress.cleared + this.progress.failed + this.progress.avoided, totalSteps: this.mission.obstacles.length,
      reviewing: this.reviewing, trained: this.trained, trainingResult: this.trainingResult, progress: { ...this.progress },
      paused: this.paused, resumeAt: this.resumeAt, realNow,
      serverNow: this.pausedAt ?? realNow, deadline: this.deadline, phaseStartedAt: this.startedAt, speed: this.speed,
      hostConnected: this.hostConnected, alert: this.alert, gearPool: this.gearPool,
      players: this.players.map(({ token, clues, ...safe }) => safe),
      me: p ? { ...this.players.map(({ token, ...safe }) => safe).find(x => x.id === p.id), assignment } : null,
      specialties: specialtyView(this, p), conditions: conditionView(this, p),
      checkpoint: this.checkpoint ? checkpointView(this, p) : null, checkpointResult: this.checkpointResult,
      diversion: this.diversion ? diversionView(this, p) : null, diversionResult: this.diversionResult,
      event: e ? { id: e.id, windowMs: e.windowMs, ...(e.panel && { panel: (instrument(e) ? panelView : puzzleView)(this, e, p) }), stage: e.stage ?? null, type: e.spec.type, title: e.spec.title, prompt: e.missingGear ? 'Required equipment missing. Deploy an emergency flare!' : e.spec.prompt, final: Boolean(e.spec.final), deadline: e.deadline, operator: e.operator, reader: e.reader, verifier: e.verifier, participants: e.participants, holds: Object.keys(e.holds), holdStartedAt: { ...e.holds }, missingGear: Boolean(e.missingGear), lookoutDone: e.lookoutDone, attempts: e.attempts } : null,
      lastEncounterResult: this.lastEncounterResult,
      log: this.log, results: this.results, commendations: this.results[1]?.commendations ?? [],
    };
  }
}
