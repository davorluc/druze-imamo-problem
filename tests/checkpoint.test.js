import test from 'node:test';
import assert from 'node:assert/strict';
import { startCheckpoint, tickCheckpoint, voteCheckpoint, checkpointView } from '../server/checkpoint.js';
import checkpoint from '../src/locales/checkpoint.js';
import { makeTranslator } from '../src/translate.js';

function setup(count = 4) {
  const game = {
    checkpoint: null, checkpointResult: null, alert: 20, speed: 0.5, deadline: 90000,
    time: 1000, now() { return this.time; },
    players: Array.from({ length: count }, (_, i) => Object.freeze({ id: `p${i}`, gear: 'radio', route: 'a' })),
    log: [], addLog(text) { this.log.push(text); },
    records: [], record(type, details) { this.records.push({ type, ...details }); },
  };
  startCheckpoint(game);
  const checkpointId = game.checkpoint.id;
  const vote = (index, choice) => voteCheckpoint(game, game.players[index], { kind: 'vote', checkpointId, choice });
  return { game, vote };
}

test('each squad member sees only their report and own ballot; host sees participation only', () => {
  for (const size of [4, 5, 6]) {
    const { game, vote } = setup(size);
    const views = game.players.map(p => checkpointView(game, p));
    assert.equal(new Set(views.map(v => v.intel.post)).size, size);
    assert.ok(views.every(v => v.intel.guards >= 1 && v.intel.guards <= 3));
    vote(0, 'distract');
    const { id, deadline, scene, capacity } = views[0];
    const host = { id, deadline, scene, capacity, voted: 1, total: size };
    assert.deepEqual(checkpointView(game), host);
    assert.deepEqual(checkpointView(game, game.players[0]), { ...host, intel: views[0].intel, myVote: 'distract' });
    assert.deepEqual(checkpointView(game, game.players[1]), { ...host, intel: views[1].intel, myVote: null });
    assert.doesNotMatch(JSON.stringify(game.records), /distract|p0/);
  }
});

test('rejects stale, malformed, duplicate, outsider and expired votes without counting them', () => {
  const { game, vote } = setup();
  const data = { checkpointId: game.checkpoint.id, choice: 'detour' };
  assert.throws(() => voteCheckpoint(game, game.players[0], { ...data, checkpointId: 'old' }), /closed/);
  assert.throws(() => voteCheckpoint(game, game.players[0], null), /closed/);
  assert.throws(() => voteCheckpoint(game, { id: 'other' }, data), /Invalid/);
  assert.throws(() => vote(0, ['detour']), /Invalid/);
  vote(0, 'detour');
  assert.throws(() => vote(0, 'distract'), /locked/);
  game.time = game.checkpoint.deadline;
  assert.throws(() => vote(1, 'distract'), /closed/);
  assert.equal(checkpointView(game).voted, 1);
});

test('scaled timeout counts cast votes only, with a safe fallback for ties and silence', () => {
  for (const choices of [[], ['detour', 'distract'], ['distract', 'detour', 'distract']]) {
    const { game, vote } = setup();
    choices.forEach((choice, i) => vote(i, choice));
    game.time = 12999;
    tickCheckpoint(game);
    assert.equal(game.checkpoint.deadline, 13000);
    game.time++;
    tickCheckpoint(game);
    assert.equal(game.checkpoint, null);
    assert.equal(game.checkpointResult.choice, choices.length === 3 ? 'distract' : 'detour');
    if (choices.length < 3) assert.equal(game.alert, 25);
  }
});

test('final ballot resolves once, keeps mission state intact and localizes public reports', () => {
  const { game, vote } = setup();
  ['distract', 'detour', 'detour', 'distract'].forEach((choice, i) => vote(i, choice));
  assert.equal(checkpointView(game), null);
  const result = game.checkpointResult;
  assert.equal(result.choice, 'detour');
  assert.equal(game.alert, 25);
  assert.equal(game.deadline, 90000);
  assert.equal(game.log.at(-1), result.text);
  assert.throws(() => vote(2, 'detour'), /closed/);
  tickCheckpoint(game);
  startCheckpoint(game);
  assert.equal(game.checkpointResult, result);
  assert.equal(game.checkpoint, null);
  assert.deepEqual(game.records.map(r => r.type), ['checkpoint_started', 'checkpoint_resolved']);
  for (const locale of ['de', 'es', 'bs']) {
    const t = makeTranslator(locale, checkpoint);
    assert.notEqual(t(game.log[0]), game.log[0]);
    assert.ok(t(result.text).includes(t('Detour taken')));
    assert.doesNotMatch(t(result.text), /Checkpoint|Detour taken|\{/);
  }
});

test('bluff uses the number of reinforced posts, not total guards, and reveals no live ballots', () => {
  for (const guards of [[3, 2, 2, 2], [3, 3, 1, 1]]) {
    const { game, vote } = setup();
    guards.forEach((n, i) => { game.checkpoint.reports.get(`p${i}`).guards = n; });
    vote(0, 'bluff');
    assert.equal(checkpointView(game, game.players[0]).myVote, 'bluff');
    assert.doesNotMatch(JSON.stringify(checkpointView(game)), /bluff|reinforced/);
    vote(1, 'detour'); vote(2, 'bluff'); vote(3, 'bluff');
    const result = game.checkpointResult;
    assert.equal(result.choice, 'bluff');
    assert.equal(result.reinforced, guards.filter(n => n === 3).length);
    assert.equal(result.success, guards[1] === 2);
    assert.equal(game.alert, result.success ? 10 : 40);
    for (const locale of ['de', 'es', 'bs']) {
      const t = makeTranslator(locale, checkpoint);
      assert.doesNotMatch(t(result.text), /Checkpoint|Bluff worked|Bluff exposed|Reinforced posts|\{/);
    }
  }
});

test('a three-way split without a majority keeps the +5 detour', () => {
  const { game, vote } = setup(5);
  ['bluff', 'detour', 'distract', 'bluff', 'distract'].forEach((choice, i) => vote(i, choice));
  assert.equal(game.checkpointResult.choice, 'detour');
  assert.equal(game.alert, 25);
});

test('distraction succeeds exactly up to capacity and reports the actual clamped alert change', () => {
  for (const [excess, before, after] of [[0, 20, 15], [1, 20, 35], [0, 2, 0], [1, 98, 100]]) {
    const { game, vote } = setup();
    game.alert = before;
    const c = game.checkpoint;
    for (const report of c.reports.values()) report.guards = 2;
    c.reports.get('p0').guards = c.capacity - 6 + excess;
    game.players.forEach((_, i) => vote(i, i ? 'distract' : 'detour'));
    assert.equal(game.checkpointResult.success, !excess);
    assert.equal(game.checkpointResult.guards, c.capacity + excess);
    assert.equal(game.alert, after);
    assert.equal(game.checkpointResult.delta, after - before);
  }
});
