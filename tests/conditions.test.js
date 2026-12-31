import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_CONDITIONS, MISSIONS } from '../shared/content.js';
import { setupConditions, conditionView, applyConditions } from '../server/conditions.js';
import catalog from '../src/locales/conditions.js';
import { makeTranslator } from '../src/translate.js';

function setup(count, missionIndex = 0) {
  const players = Array.from({ length: count }, (_, id) => ({ id, clues: ['original'] }));
  const game = { players, missionIndex, mission: MISSIONS[missionIndex], results: [], speed: 0.5 };
  setupConditions(game);
  return game;
}

test('both missions distribute distinct, private route alternatives without changing clues or charge requirements', () => {
  for (const index of [0, 1]) for (const size of [4, 5, 6]) {
    const game = setup(size, index);
    const host = conditionView(game);
    assert.ok(FIELD_CONDITIONS.some(c => c.report === host.report));
    assert.equal('intel' in host, false);
    assert.deepEqual(conditionView(game, { id: 'outsider' }), host);
    const reports = game.players.flatMap(p => {
      const view = conditionView(game, p);
      assert.deepEqual(p.clues, ['original']);
      assert.deepEqual(view, { ...host, intel: game.conditions.intel.get(p.id) });
      assert.ok(view.intel.length === 1 || view.intel.length === 2);
      assert.deepEqual(conditionView(game, p), view);
      return view.intel;
    });
    assert.equal(reports.length, 6);
    for (const gear of ['captured_radio', 'wire_cutters', 'sniper_rifle']) {
      const pair = reports.filter(r => r.gear === gear);
      assert.deepEqual(pair.map(r => r.seconds).sort(), [2, 8]);
      assert.notEqual(pair[0].route, pair[1].route);
      assert.ok(pair.every(r => game.mission.routes.some(route => route.id === r.route)));
    }
  }
});

test('forecast and carrier bonuses stack on scaled windows, without changing the obstacle or requiring an action', () => {
  for (const index of [0, 1]) {
    const game = setup(4, index);
    const carrier = game.players[0];
    for (const weather of FIELD_CONDITIONS) {
      game.conditions.weather = weather;
      for (const spec of game.mission.obstacles) for (const route of game.mission.routes) {
        carrier.gear = spec.gear;
        carrier.route = route.id;
        const base = spec.type === 'hold' ? 14 : spec.final ? 45 : spec.gear && route.id === 'road' ? 44 : 40;
        const event = { spec, windowMs: base * 500, deadline: 1000 + base * 500 };
        const report = game.players.flatMap(p => conditionView(game, p).intel).find(r => r.gear === spec.gear && r.route === route.id);
        const expected = (base + (report?.seconds ?? 0) + (weather.obstacle === spec.id ? weather.seconds : 0)) * 500;
        applyConditions(game, event);
        assert.deepEqual(event, { spec, windowMs: expected, deadline: 1000 + expected });
      }
    }
  }
});

test('carryover explains the existing campaign effects without applying them twice', () => {
  const game = setup(5);
  assert.equal(conditionView(game).carryover, undefined);
  game.missionIndex = 1;
  game.mission = MISSIONS[1];
  for (const success of [false, true]) {
    game.results = [{ success }];
    game.alert = success ? 0 : 25;
    setupConditions(game);
    const { carryover } = conditionView(game);
    assert.match(carryover, success ? /−5/ : /\+25/);
    assert.equal(conditionView(game, game.players[0]).carryover, carryover);
    assert.equal(game.alert, success ? 0 : 25);
    for (const locale of ['de', 'es', 'bs']) {
      const t = makeTranslator(locale, catalog);
      for (const text of [carryover, ...FIELD_CONDITIONS.map(c => c.report)]) assert.notEqual(t(text), text);
    }
  }
});
