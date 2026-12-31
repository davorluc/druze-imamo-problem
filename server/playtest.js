import { randomUUID } from 'node:crypto';
import { mkdir, appendFile, writeFile, rename } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { formatPlaytestReport } from '../shared/playtest-report.js';

function assignedRole(event, id) {
  if (event.type === 'detonation_started') return event.participants && !event.participants.includes(id) ? null : 'hold';
  if (event.missingGear) return null;
  if (event.encounterType === 'hold') return event.participants.includes(id) ? 'hold' : null;
  if (event.participants?.includes(id)) return event.cooperative ? 'partner' : 'lookout';
  return ['operator', 'reader', 'verifier'].find(role => event[role] === id);
}

// Walk in record order: a finale can switch roles without changing event ID or timestamp.
function participation(id, events, end, blocked) {
  const roles = { operator: 0, reader: 0, verifier: 0, lookout: 0, hold: 0, partner: 0 };
  const assisted = new Set();
  const assigned = new Set();
  let night = null, paused = false, connected = false, stage = null;
  let missedAssignments = 0, withoutInput = 0, submissions = 0, holdPresses = 0, medkits = 0;
  let volunteering = false, checkpoint = false, diversionClaims = 0;
  let longestInactiveMs = 0, longestInactiveNight = null;
  function advance(at) {
    if (!night || paused) return;
    night.elapsed += Math.max(0, at - night.at);
    night.at = at;
    // A social window can outlive the panel it overlaps. Advance the clock only once.
    if (connected && (stage || volunteering || checkpoint)) {
      if (stage) stage.reached = true;
      night.lastActive = night.elapsed;
    }
    const gap = night.elapsed - night.lastActive;
    if (gap > longestInactiveMs) {
      longestInactiveMs = gap;
      longestInactiveNight = { missionIndex: night.missionIndex, fromMs: night.lastActive, toMs: night.elapsed };
    }
  }
  function finishStage() {
    if (!stage) return;
    if (!stage.reached) missedAssignments++;
    else if (!stage.input && stage.expectsInput) withoutInput++;
    stage = null;
  }
  for (const e of events) {
    if (e.at > end) break;
    advance(e.at);
    if (e.type === 'phase_entered') {
      night = e.phase === 'NIGHT_ACTION' ? { missionIndex: e.missionIndex, at: e.at, elapsed: 0, lastActive: 0 } : null;
      stage = null;
      volunteering = checkpoint = false;
      paused = false;
    }
    if (e.playerId === id) {
      if (e.type === 'player_joined' || e.type === 'player_rejoined') connected = true;
      if (e.type === 'player_disconnected') connected = false;
      if (e.type === 'player_removed') break;
    }
    if (!night) continue;
    if (e.type === 'game_paused') paused = true;
    if (e.type === 'game_resumed' && paused) {
      paused = false;
      // The server tick recording resume may run later than the countdown deadline.
      night.at = Math.min(e.at, night.at + (e.pausedMs ?? e.at - night.at));
      advance(e.at);
    }
    if (e.type === 'encounter_started' || e.type === 'detonation_started') {
      finishStage();
      const role = !blocked.has(e.eventId) && assignedRole(e, id);
      if (role) {
        assigned.add(e.eventId);
        roles[role]++;
        const expectsInput = ['operator', 'lookout', 'hold'].includes(role) || e.controls?.includes(id);
        stage = { role, reached: false, input: false, expectsInput };
      }
    }
    if (e.type === 'encounter_resolved') finishStage();
    if (e.type === 'diversion_resolved') volunteering = false;
    if (e.type === 'checkpoint_started') checkpoint = true;
    if (e.type === 'checkpoint_resolved') checkpoint = false;
    if (e.playerId !== id) continue;
    if (e.type === 'diversion_claimed') {
      volunteering = true;
      diversionClaims++;
    }
    if (e.type === 'panel_assisted' && stage) {
      stage.input = true;
      assisted.add(e.eventId);
    }
    if (e.type === 'medkit_used') medkits++;
    if (e.type === 'action_submitted' && e.eventId) {
      submissions++;
      if (stage?.role === 'operator' && e.kind !== 'flare') stage.input = true;
    }
    if (e.type === 'hold_changed' && e.down) {
      holdPresses++;
      if (stage) stage.input = true;
    }
  }
  advance(end);
  return { encounters: assigned.size, assists: assisted.size, roles, missedAssignments, withoutInput, submissions, holdPresses, medkits,
    diversionClaims, longestInactiveMs, longestInactiveNight };
}

// Deliberately accepts only explicit engine events, never raw socket payloads or snapshots.
export class Playtest {
  constructor({ code, speed, now = Date.now, onRecord = () => {}, maxEvents = 10000 }) {
    this.id = randomUUID();
    this.code = code;
    this.speed = speed;
    this.now = now;
    this.createdAt = now();
    this.events = [];
    this.droppedEvents = 0;
    this.onRecord = onRecord;
    this.maxEvents = maxEvents;
    this.sequence = 0;
  }
  record(type, details = {}) {
    const event = { seq: ++this.sequence, at: this.now(), elapsedMs: this.now() - this.createdAt, type, ...details };
    if (this.events.length >= this.maxEvents) this.droppedEvents++;
    else this.events.push(event);
    this.onRecord(this.id, event);
  }
  report(storage = {}) {
    const events = this.events.map(e => ({ ...e }));
    const completed = events.find(e => e.type === 'mission_finished' && e.missionIndex === 1);
    const closed = events.find(e => e.type === 'session_closed');
    const end = completed?.at ?? closed?.at ?? this.now();
    // Retain the choice history in events, but report only currently committed loadouts.
    const loadouts = new Map();
    for (const event of events) {
      const key = `${event.missionIndex}:${event.playerId}`;
      if (event.type === 'loadout_locked') loadouts.set(key, event);
      if (event.type === 'loadout_unlocked') loadouts.delete(key);
    }
    const phaseEvents = events.filter(e => e.type === 'phase_entered');
    const phases = phaseEvents.map((e, i) => ({
      missionIndex: e.missionIndex, phase: e.phase, startedAt: e.at,
      endedAt: Math.min(phaseEvents[i + 1]?.at ?? end, end),
      durationMs: Math.max(0, Math.min(phaseEvents[i + 1]?.at ?? end, end) - e.at),
      ongoing: !phaseEvents[i + 1] && !completed && !closed,
    }));
    const encounters = events.filter(e => e.type === 'encounter_started' && e.phase !== 'TRAINING').map(e => {
      const related = events.filter(x => x.eventId === e.eventId);
      const outcome = related.find(x => x.type === 'encounter_resolved');
      const actions = related.filter(x => x.type === 'panel_assisted' || x.type === 'action_submitted' || x.type === 'hold_changed' && x.down);
      const firstSubmission = related.find(x => x.type === 'action_submitted');
      return { ...e, outcome: outcome ? outcome.success ? 'success' : 'failure' : 'pending',
        reason: outcome?.reason ?? null, cause: outcome?.cause ?? null,
        resolvedAt: outcome?.at ?? null, resolutionMs: outcome ? outcome.at - e.at : null,
        firstActionMs: actions.length ? actions[0].at - e.at : null,
        firstSubmissionMs: firstSubmission ? firstSubmission.at - e.at : null,
        submissions: related.filter(x => x.type === 'action_submitted').length,
        incorrectAnswers: related.filter(x => x.type === 'answer_checked' && !x.correct).length,
        rejectedCommands: related.filter(x => x.type === 'command_rejected').length,
        alertAfter: outcome?.alertAfter ?? null, woundedPlayerId: outcome?.woundedPlayerId ?? null,
      };
    });
    const blocked = new Set(encounters.filter(e => e.cause === 'wrong_route' || e.cause === 'missing_gear').map(e => e.eventId));
    const players = events.filter(e => e.type === 'player_joined').map(e => {
      const related = events.filter(x => x.playerId === e.playerId && x.at <= end);
      let disconnectedAt = null; let downtime = 0;
      for (const x of related.filter(x => x.at <= end)) {
        if (x.type === 'player_disconnected') disconnectedAt ??= x.at;
        if (x.type === 'player_rejoined' || x.type === 'player_removed') {
          if (disconnectedAt !== null) downtime += x.at - disconnectedAt;
          disconnectedAt = null;
        }
      }
      if (disconnectedAt !== null) downtime += Math.max(0, end - disconnectedAt);
      return { id: e.playerId, name: e.name,
        participation: participation(e.playerId, events, end, blocked),
        disconnects: related.filter(x => x.type === 'player_disconnected').length,
        rejoins: related.filter(x => x.type === 'player_rejoined').length,
        disconnectedMs: downtime,
        removed: related.some(x => x.type === 'player_removed'),
      };
    });
    const results = events.filter(e => e.type === 'mission_finished').map(e => ({ missionIndex: e.missionIndex, ...e.result }));
    return {
      schemaVersion: 1, sessionId: this.id, roomCode: this.code,
      createdAt: new Date(this.createdAt).toISOString(), generatedAt: new Date(this.now()).toISOString(),
      status: completed ? 'completed' : closed ? 'interrupted' : results.length || events.some(e => e.phase === 'BRIEFING') ? 'in_progress' : 'lobby',
      speed: this.speed, durationMs: Math.max(0, end - this.createdAt),
      gameplayDurationMs: Math.max(0, end - (phaseEvents.find(e => e.phase === 'BRIEFING')?.at ?? end)),
      storage, retention: { limit: this.maxEvents, recorded: events.length, dropped: this.droppedEvents },
      summary: { players: players.length, encounters: encounters.length,
        successes: encounters.filter(e => e.outcome === 'success').length,
        failures: encounters.filter(e => e.outcome === 'failure').length,
        timeouts: encounters.filter(e => e.cause === 'timeout' || e.cause === 'phase_ended').length,
        avoided: events.filter(e => e.type === 'encounter_avoided').length,
        diversionClaims: players.reduce((n, p) => n + p.participation.diversionClaims, 0),
        checkpointVotes: events.filter(e => e.type === 'checkpoint_resolved').reduce((n, e) => n + e.voted, 0),
        incorrectAnswers: encounters.reduce((n, e) => n + e.incorrectAnswers, 0),
        rejectedCommands: events.filter(e => e.type === 'command_rejected' && e.phase !== 'TRAINING').length,
        disconnects: players.reduce((n, p) => n + p.disconnects, 0),
        hostDisconnects: events.filter(e => e.type === 'host_connection' && !e.connected && e.at <= end).length,
        score: results.reduce((n, r) => n + r.score, 0),
      },
      players, phases, loadouts: [...loadouts.values()], encounters,
      avoidedEncounters: events.filter(e => e.type === 'encounter_avoided'), results,
      notes: events.filter(e => e.type === 'observer_note'), events,
      definitions: {
        times: 'Event timestamps are Unix milliseconds; durations are real wall-clock milliseconds, not speed-adjusted. Gameplay duration excludes the lobby and ends at final mission resolution.',
        participation: 'Night roles count assignments, not confirmed communication. Each encounter counts once per assigned player, even when the finale adds a squad hold. Missed means offline throughout a finished assignment; without input means online but no submission, support control or hold press where expected. Assists count distinct panels with an antenna, switch or report action. Neither implies fault.',
        social: 'Diversion claims and checkpoint votes are separate from panel assignments and submissions. Votes count only at checkpoint resolution, as a squad total without individual ballots.',
        inactivity: 'Longest inactive stretch is time without a connected assignment, including night edges. The whole squad is active during a checkpoint and the volunteer from claim until diversion resolution. Overlaps count once. Offsets start at nightfall; pauses, training and time between nights are excluded.',
        submissions: 'Encounter submissions count operator submissions and flare actions; holds are separate and medkit treatments are standalone support events. Incorrect authentication and other rejected actions are counted as rejected commands, not incorrect answers.',
        privacy: 'Contains player codenames and internal player IDs, but no tokens, IP addresses, private clues, randomized answers, PINs, or submitted answer values. Observer notes are free text: do not enter sensitive information.',
        limitations: 'Server-observed events only: cannot measure actual speech, reading, screen visibility, or diagnose why a player struggled. Interrupted sessions do not imply game failure. If retention.dropped > 0, metrics cover retained events only; the disk JSONL continues recording beyond the in-memory limit.',
      },
    };
  }
}

// Serialized writes keep each JSONL ordered and reports atomically replaced. Disk failure
// is visible to the host but never interrupts gameplay or blocks in-memory downloads.
export class PlaytestStore {
  constructor(directory = process.env.PLAYTEST_DIR || './playtests') {
    this.directory = resolve(directory);
    this.queue = Promise.resolve();
    this.error = null;
  }
  enqueue(task) {
    this.queue = this.queue.then(async () => {
      await mkdir(this.directory, { recursive: true, mode: 0o700 });
      await task();
      return true;
    }).catch(error => { this.error = error.message; console.error('Playtest persistence failed:', error.message); return false; });
    return this.queue;
  }
  record(id, event) {
    return this.enqueue(() => appendFile(join(this.directory, `${id}.jsonl`), `${JSON.stringify(event)}\n`, { mode: 0o600 }));
  }
  save(report) {
    return this.enqueue(async () => {
      const file = join(this.directory, `${report.sessionId}.json`);
      await writeFile(`${file}.tmp`, JSON.stringify(report, null, 2), { mode: 0o600 });
      await rename(`${file}.tmp`, file);
      const markdown = join(this.directory, `${report.sessionId}.md`);
      await writeFile(`${markdown}.tmp`, formatPlaytestReport(report), { mode: 0o600 });
      await rename(`${markdown}.tmp`, markdown);
    });
  }
  status() { return { enabled: true, error: this.error }; }
  flush() { return this.queue; }
}
