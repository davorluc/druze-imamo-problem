import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startCheckpoint, voteCheckpoint, tickCheckpoint } from '../server/checkpoint.js';
import { Playtest } from '../server/playtest.js';
import { formatPlaytestReport } from '../shared/playtest-report.js';

function night() {
  let now = 0;
  const log = new Playtest({ code: 'TEST', speed: 1, now: () => now });
  const players = ['a', 'b', 'c'].map(id => ({ id }));
  for (const { id } of players) log.record('player_joined', { playerId: id, name: id });
  const record = (type, details) => log.record(type, { missionIndex: 1, phase: 'NIGHT_ACTION', ...details });
  record('phase_entered');
  const game = { record, players, now: () => now, speed: 1, alert: 0, addLog() {} };
  return { game, record, move: ms => { now += ms; }, report: () => log.report() };
}

test('only the volunteer is active from claim to resolution, independently of the sniper panel', () => {
  const { record, move, report } = night();
  record('encounter_started', { eventId: 's', encounterType: 'sniper', operator: 'a' });
  record('diversion_started', { eventId: 's', diversionId: 'd' });
  move(2000);
  record('diversion_claimed', { diversionId: 'd', playerId: 'b' });
  move(1000);
  record('encounter_resolved', { eventId: 's', success: false, cause: 'timeout' });
  move(5000);
  record('diversion_resolved', { diversionId: 'd', playerId: 'b', success: true });
  move(3000);
  const result = report();
  const [operator, volunteer, idle] = result.players.map(p => p.participation);
  assert.equal(result.summary.encounters, 1);
  assert.equal(result.summary.diversionClaims, 1);
  assert.equal(operator.withoutInput, 1);
  assert.equal(operator.longestInactiveMs, 8000);
  assert.equal(volunteer.diversionClaims, 1);
  assert.equal(volunteer.encounters, 0);
  assert.equal(volunteer.submissions, 0);
  assert.deepEqual(volunteer.longestInactiveNight, { missionIndex: 1, fromMs: 8000, toMs: 11000 });
  assert.equal(idle.longestInactiveMs, 11000);
});

test('checkpoint discussion covers connected nonvoters, excludes pauses and does not inflate document metrics', () => {
  const { game, record, move, report } = night();
  move(1000);
  record('player_disconnected', { playerId: 'c' });
  startCheckpoint(game);
  move(2000);
  voteCheckpoint(game, game.players[0], { checkpointId: game.checkpoint.id, choice: 'detour' });
  assert.equal(report().summary.checkpointVotes, 0);
  record('game_paused'); move(30000); record('game_resumed', { pausedMs: 30000 });
  game.checkpoint.deadline += 30000;
  move(22000);
  tickCheckpoint(game);
  move(2000);
  record('encounter_started', { eventId: 'papers', encounterType: 'documents', operator: 'a', reader: 'b' });
  move(500);
  record('action_submitted', { eventId: 'papers', playerId: 'a', kind: 'submission' });
  record('encounter_resolved', { eventId: 'papers', success: true });
  const result = report();
  const [voter, reader, offline] = result.players.map(p => p.participation);
  assert.equal(result.summary.checkpointVotes, 1);
  assert.doesNotMatch(JSON.stringify(result), /"(intel|reports|myVote|guards|votes)"/);
  assert.ok(result.events.filter(e => e.type.startsWith('checkpoint_')).every(e => !('playerId' in e)));
  assert.equal(voter.submissions, 1);
  assert.equal(reader.roles.reader, 1);
  assert.equal(result.summary.encounters, 1);
  assert.equal(result.encounters[0].firstSubmissionMs, 500);
  assert.deepEqual(voter.longestInactiveNight, { missionIndex: 1, fromMs: 25000, toMs: 27000 });
  assert.deepEqual(reader.longestInactiveNight, voter.longestInactiveNight);
  assert.equal(offline.longestInactiveMs, 27500);
  const markdown = formatPlaytestReport(result);
  assert.match(markdown, /checkpointVotes: 1/);
  assert.match(markdown, /\| Diversion claims \|/);
});
