import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Playtest } from '../server/playtest.js';
import { formatPlaytestReport } from '../shared/playtest-report.js';

function fixture() {
  let now = 0, phase = 'LOBBY', missionIndex = 0;
  const log = new Playtest({ code: 'TEST', speed: 1, now: () => now });
  const record = (type, details = {}) => log.record(type, { missionIndex, phase, ...details });
  const ids = ['a', 'b', 'c', 'd', 'e'];
  for (const playerId of ids) record('player_joined', { playerId, name: `Player|${playerId}` });
  return {
    ids, record, report: () => log.report(), move: ms => { now += ms; },
    enter(next, mission = 0) { phase = next; missionIndex = mission; record('phase_entered'); },
    start(eventId, details = {}) {
      record('encounter_started', { eventId, encounterType: 'radio', operator: 'a', reader: 'b', verifier: 'c', participants: ['d'], ...details });
    },
    resolve(eventId, cause = 'completed') { record('encounter_resolved', { eventId, success: cause === 'completed', cause }); },
  };
}

test('squad metrics separate spoken clues from controls and count assists once per panel', () => {
  const { record, move, enter, start, resolve, report } = fixture();
  enter('NIGHT_ACTION');
  start('wire', { cooperative: true, verifier: null, participants: ['c', 'd'], controls: ['d'] });
  move(250);
  for (let i = 0; i < 3; i++) record('panel_assisted', { eventId: 'wire', playerId: 'd', kind: 'power' });
  move(1300);
  record('action_submitted', { eventId: 'wire', playerId: 'a', kind: 'submission' });
  resolve('wire');
  start('docs', { cooperative: true, verifier: null, participants: ['c', 'd'], controls: ['b', 'c', 'd'] });
  move(1000); resolve('docs', 'timeout');
  const result = report();
  const [, reader, color, power] = result.players.map(p => p.participation);
  assert.equal(result.encounters[0].firstActionMs, 250);
  assert.equal(result.encounters[0].firstSubmissionMs, 1550);
  assert.equal(power.roles.partner, 2);
  assert.equal(power.assists, 1);
  assert.equal(power.submissions, 0);
  for (const p of [reader, color, power]) assert.equal(p.withoutInput, 1);
});

test('night assignments use actual roles, not training, avoided routes or placeholder operators', () => {
  const { record, move, enter, start, resolve, report } = fixture();
  enter('TRAINING'); start('practice'); move(30000);
  record('action_submitted', { playerId: 'a', eventId: 'practice' }); resolve('practice');
  enter('NIGHT_ACTION'); move(1000);
  record('encounter_avoided'); start('blocked'); resolve('blocked', 'wrong_route');
  start('missing', { missingGear: true }); resolve('missing', 'missing_gear');
  move(2000); start('radio'); move(1000);
  record('hold_changed', { eventId: 'radio', playerId: 'd', down: true });
  record('hold_changed', { eventId: 'radio', playerId: 'd', down: false });
  record('action_submitted', { eventId: 'radio', playerId: 'a', kind: 'submission' });
  resolve('radio'); move(6000);
  start('cover', { encounterType: 'hold', participants: ['b', 'd'] }); move(2000); resolve('cover', 'timeout');
  move(1000); enter('DEBRIEF'); move(60000);
  const result = report();
  const [a, b, c, d, e] = result.players.map(p => p.participation);
  assert.equal(result.summary.encounters, 4);
  assert.equal(a.roles.operator, 1); assert.equal(a.submissions, 1);
  assert.equal(b.roles.reader, 1); assert.equal(b.roles.hold, 1); assert.equal(b.withoutInput, 1);
  assert.equal(c.roles.verifier, 1); assert.equal(c.withoutInput, 0);
  assert.equal(d.roles.lookout, 1); assert.equal(d.holdPresses, 1);
  assert.equal(e.encounters, 0); assert.equal(e.longestInactiveMs, 13000);
  assert.equal(a.longestInactiveMs, 9000);
  assert.deepEqual(b.longestInactiveNight, { missionIndex: 0, fromMs: 4000, toMs: 10000 });
  assert.match(formatPlaytestReport(result), /Player\\\|b .*6\.0s \(M1, 4\.0s–10\.0s\)/);
  for (const player of result.players) delete player.participation;
  assert.doesNotMatch(formatPlaytestReport(result), /## Night participation/);
});

test('night edges, ongoing pauses, resume countdown, and interrupted nights use live night time only', () => {
  const { record, move, enter, report } = fixture();
  record('player_removed', { playerId: 'e' });
  enter('NIGHT_ACTION'); move(4000); enter('DEBRIEF'); move(90000);
  enter('NIGHT_ACTION', 1); move(2000); record('game_paused'); move(30000);
  record('resume_started'); move(3000);
  assert.equal(report().players[0].participation.longestInactiveMs, 4000);
  move(100); record('game_resumed', { pausedMs: 33000 }); move(3000);
  record('session_closed'); move(90000);
  const { players } = report();
  assert.equal(players[0].participation.longestInactiveMs, 5100);
  assert.deepEqual(players[0].participation.longestInactiveNight, { missionIndex: 1, fromMs: 0, toMs: 5100 });
  assert.equal(players[4].participation.longestInactiveMs, 0);
});

test('detonation adds a squad hold without double-counting the encounter or reusing wire inputs', () => {
  const { ids, record, move, enter, start, resolve, report } = fixture();
  enter('NIGHT_ACTION', 1); move(1000);
  start('final', { encounterType: 'wire', final: true }); move(5000);
  record('hold_changed', { playerId: 'd', eventId: 'final', down: true });
  record('action_submitted', { playerId: 'a', eventId: 'final', kind: 'submission' });
  record('detonation_started', { eventId: 'final', participants: ids }); move(3000);
  record('hold_changed', { playerId: 'e', eventId: 'final', down: true });
  resolve('final', 'timeout'); move(2000);
  const result = report();
  assert.equal(result.summary.encounters, 1);
  assert.equal(result.encounters[0].resolutionMs, 8000);
  const players = result.players.map(p => p.participation);
  assert.ok(players.every(p => p.encounters === 1 && p.roles.hold === 1));
  assert.equal(players[0].roles.operator, 1); assert.equal(players[0].withoutInput, 1);
  assert.equal(players[3].withoutInput, 1); assert.equal(players[3].longestInactiveMs, 2000);
  assert.equal(players[4].withoutInput, 0); assert.equal(players[4].longestInactiveMs, 6000);
});

test('fully offline assignments are missed, pending ones and mid-encounter rejoins are not', () => {
  const { record, move, enter, start, resolve, report } = fixture();
  enter('NIGHT_ACTION'); move(1000);
  for (const playerId of ['a', 'b']) record('player_disconnected', { playerId });
  start('radio'); move(2000);
  assert.equal(report().players[0].participation.missedAssignments, 0);
  record('player_rejoined', { playerId: 'b' }); move(1000); resolve('radio', 'timeout');
  const [a, b] = report().players.map(p => p.participation);
  assert.equal(a.missedAssignments, 1); assert.equal(a.withoutInput, 0);
  assert.equal(a.longestInactiveMs, 4000);
  assert.equal(b.missedAssignments, 0); assert.equal(b.longestInactiveMs, 3000);
});
