import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../server/engine.js';
import { startDiversion, actDiversion, tickDiversion, diversionView } from '../server/diversion.js';
import catalog from '../src/locales/diversion.js';
import { makeTranslator } from '../src/translate.js';

function fixture() {
  let now = 1000;
  const game = new Game('TEST', { now: () => now, speed: 0.5 });
  const [operator, reader, verifier, lookout, first, second] = ['Ada', 'Ben', 'Cal', 'Dan', 'Eve', 'Fran'].map(name => game.join(name));
  game.missionIndex = 1;
  game.phase = 'NIGHT_ACTION';
  game.alert = 25;
  game.event = {
    id: 'opening', spec: { type: 'sniper' }, deadline: 8000, operator: operator.id,
    reader: reader.id, verifier: verifier.id, participants: [lookout.id],
  };
  game.diversion = null;
  const act = (player, data = {}) => actDiversion(game, player, {
    kind: 'diversion', diversionId: game.diversion?.id, action: 'volunteer', ...data,
  });
  return { game, first, second, act, setTime: value => { now = value; } };
}

test('only the equipped mission two sniper opens a diversion', () => {
  const { game } = fixture();
  game.missionIndex = 0;
  startDiversion(game);
  assert.equal(game.diversion, null);
  game.missionIndex = 1;
  game.event.missingGear = true;
  startDiversion(game);
  assert.equal(game.diversion, null);
  game.event.missingGear = false;
  game.event.spec.type = 'wire';
  startDiversion(game);
  assert.equal(game.diversion, null);
});

test('roles stay excluded after sniper resolution; first volunteer alone sees the code', () => {
  const { game, first, second, act } = fixture();
  startDiversion(game);
  const { id } = game.diversion;
  assert.ok(id);
  assert.deepEqual(diversionView(game), { id, deadline: 10000, playerId: null });
  game.event = null;
  for (const player of game.players.slice(0, 4)) {
    assert.deepEqual(diversionView(game, player), diversionView(game));
    assert.throws(() => act(player));
  }
  assert.deepEqual(diversionView(game, first), { ...diversionView(game), eligible: true });
  assert.throws(() => act(first, { diversionId: 'opening' }));
  assert.throws(() => act(first, { action: 'tap', signal: 1, step: 0 }));
  act(first);
  assert.throws(() => act(second));
  assert.throws(() => act(first));
  assert.deepEqual(diversionView(game), { id, deadline: 10000, playerId: first.id });
  assert.deepEqual(diversionView(game, second), diversionView(game));
  const { sequence, step } = diversionView(game, first);
  assert.equal(sequence.length, 6);
  assert.equal(step, 0);
  const tap = { action: 'tap', signal: sequence[0], step };
  assert.throws(() => act(second, tap));
  assert.throws(() => act(first, { ...tap, signal: '1' }));
  act(first, tap);
  assert.throws(() => act(first, tap));
  assert.equal(diversionView(game, first).step, 1);
});

for (const alert of [25, 5]) test(`success credits once and reduces alert from ${alert} without resolving sniper`, () => {
  const { game, first, act } = fixture();
  game.alert = alert;
  startDiversion(game);
  act(first);
  const { id, sequence } = diversionView(game, first);
  sequence.forEach((signal, step) => act(first, { action: 'tap', signal, step }));
  assert.equal(game.event.id, 'opening');
  assert.equal(game.diversion, null);
  assert.equal(diversionView(game, first), null);
  assert.deepEqual(game.diversionResult, { playerId: first.id, success: true, bonus: 100 });
  assert.throws(() => act(first, { diversionId: id }));
  tickDiversion(game);
  assert.equal(game.alert, Math.max(0, alert - 10));
  assert.equal(game.credits.get(first.id).diversion, 1);
});

test('a late volunteer still gets a full scaled code window', () => {
  const { game, first, act, setTime } = fixture();
  startDiversion(game);
  setTime(game.diversion.deadline - 1);
  act(first);
  assert.equal(game.diversion.deadline - game.now(), 18000 * game.speed);
  setTime(10001);
  tickDiversion(game);
  assert.equal(game.diversion.playerId, first.id);
});

test('unclaimed expiry is harmless; only the shifted deadline matters', () => {
  const { game, first, act, setTime } = fixture();
  startDiversion(game);
  game.diversion.deadline += 4000;
  setTime(10000);
  tickDiversion(game);
  assert.ok(game.diversion);
  setTime(14000);
  assert.throws(() => act(first));
  tickDiversion(game);
  assert.equal(game.diversion, null);
  assert.equal(game.diversionResult, null);
  assert.equal(game.alert, 25);
  assert.ok(game.players.every(p => !p.wounded));
});

for (const reason of ['wrong signal', 'disconnect', 'timeout']) test(`${reason} wounds only the volunteer`, () => {
  const { game, first, act, setTime } = fixture();
  startDiversion(game);
  act(first);
  const { sequence, deadline } = diversionView(game, first);
  const tap = { action: 'tap', step: 0, signal: sequence[0] };
  if (reason === 'wrong signal') act(first, { ...tap, signal: tap.signal % 3 + 1 });
  if (reason === 'disconnect') first.connected = false;
  if (reason === 'timeout') {
    setTime(deadline);
    assert.throws(() => act(first, tap));
  }
  tickDiversion(game);
  assert.equal(game.diversion, null);
  assert.deepEqual(game.diversionResult, { playerId: first.id, success: false, bonus: 0 });
  assert.deepEqual(game.players.filter(p => p.wounded), [first]);
  assert.equal(first.contributions, 0);
  assert.equal(game.alert, 25);
});

test('diversion log entries translate while retaining player names', () => {
  for (const locale of ['de', 'es', 'bs']) {
    const t = makeTranslator(locale, catalog);
    for (const source of Object.keys(catalog.de)) {
      const text = source.replace('{name}', 'Eve');
      assert.notEqual(t(text), text);
      if (source.includes('{name}')) assert.ok(t(text).includes('Eve'));
    }
  }
});
