import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../server/engine.js';
import { solve } from './solve.js';
import { captureEncounter, labInspect, labScenario } from '../server/lab-scenarios.js';

function squad(size = 4) {
  let now = 10000;
  const game = new Game('TEST', { now: () => now });
  for (let i = 0; i < size; i++) game.join(`Player ${i}`);
  const run = (type, scenario) => labScenario(game, { type, scenario }, now);
  return { game, run, advance(ms) { now += ms; game.tick(); } };
}

test('jump resets campaign state without replacing the room, clock or phones', () => {
  const { game, run } = squad();
  const phone = game.players[0];
  const clock = game.now;
  for (const [scenario, phase] of Object.entries({ victory: 'DEBRIEF', defeat: 'DEBRIEF', debrief: 'DEBRIEF', planning: 'DAY_PLANNING', briefing: 'BRIEFING', guide: 'OVERVIEW', lobby: 'LOBBY' })) {
    assert.equal(run('jump', scenario), null);
    assert.equal(game.phase, phase);
    assert.equal(game.now, clock);
    assert.equal(game.players[0], phone);
    if (phase === 'DEBRIEF') {
      assert.equal(game.missionIndex, 1);
      assert.equal(game.results.at(-1).success, scenario !== 'defeat');
    } else assert.deepEqual(game.results, []);
  }
  assert.equal(game.deadline, null);
  assert.equal(game.alert, 0);
  assert.equal(phone.gear, null);
  assert.equal(phone.contributions, 0);
});

test('mission selection survives reroll and unique scenarios select the required mission', () => {
  const { game, run } = squad();
  labScenario(game, { type: 'jump', scenario: 'radio', mission: 1 });
  run('reroll');
  assert.equal(game.missionIndex, 1);
  assert.equal(game.event.spec.id, 'radio');
  labScenario(game, { type: 'jump', scenario: 'defeat', mission: 0 });
  assert.equal(game.missionIndex, 0);
  assert.equal(game.results[0].success, false);
  labScenario(game, { type: 'jump', scenario: 'documents', mission: 0 });
  assert.equal(game.missionIndex, 1);
  assert.equal(game.event.spec.type, 'documents');
});

for (const size of [4, 5, 6]) test(`lab encounters use playable engine controls for ${size} phones`, () => {
  const { game, run, advance } = squad(size);
  for (const scenario of ['searchlight', 'radio', 'sniper', 'wire', 'intercept', 'documents', 'wiring', 'detonation']) {
    const solution = run('jump', scenario);
    assert.deepEqual(JSON.parse(JSON.stringify(solution)), solution);
    assert.equal(JSON.stringify(solution).includes(game.players[0].token), false);
    solve(game, advance);
    if (scenario === 'wiring') {
      assert.equal(game.event.stage, 'detonation');
      solve(game, advance);
    }
    assert.equal(game.lastEncounterResult.success, true);
  }
});

test('retry restores original answers, roles, controls and full time after a failure; reroll replaces the saved attempt', () => {
  const { game, run, advance } = squad(6);
  const solution = run('jump', 'radio');
  const { id, windowMs } = game.event;
  game.act(solution.roles.antenna, { kind: 'align', bearing: solution.bearing, eventId: id });
  assert.equal(game.event.panel.ready, true);
  advance(windowMs);
  assert.equal(game.lastEncounterResult.success, false);
  assert.deepEqual(run('retry'), solution);
  assert.equal(game.event.panel.ready, false);
  assert.notEqual(game.event.id, id);
  assert.equal(game.event.deadline, game.now() + windowMs);
  assert.equal(game.players.some(p => p.wounded), false);
  assert.equal(game.alert, 0);
  assert.deepEqual(game.outcomes, []);
  const retryId = game.event.id;
  const fresh = run('reroll');
  assert.notEqual(game.event.id, retryId);
  run('success');
  assert.equal(game.lastEncounterResult.success, true);
  assert.deepEqual(run('retry'), fresh);
});

test('practice, checkpoint and concurrent diversion force both outcomes and retry cleanly', () => {
  const { game, run } = squad(5);
  for (const scenario of ['practice', 'checkpoint', 'diversion']) {
    const solution = run('jump', scenario);
    for (const success of [true, false]) {
      run(success ? 'success' : 'failure');
      if (scenario === 'practice') assert.equal(game.trainingResult, success ? 'completed' : 'timeout');
      else assert.equal(game[`${scenario}Result`].success, success);
      if (scenario === 'diversion') assert.equal(game.event.spec.type, 'sniper');
      assert.deepEqual(run('retry'), solution);
    }
  }
});

test('support scenarios and final objective follow engine outcomes', () => {
  const { game, run } = squad();
  assert.ok(run('jump', 'flare').flare);
  assert.equal(game.event.missingGear, false);
  const missing = run('jump', 'missing');
  assert.equal(game.event.missingGear, true);
  run('success');
  assert.equal(game.lastEncounterResult.actorId, missing.flare);
  run('jump', 'wounded');
  assert.ok(game.players.some(p => p.wounded));
  run('jump', 'alert');
  assert.equal(game.specialties.level, 100);
  run('jump', 'wiring');
  assert.equal(run('success').type, 'detonation');
  run('failure');
  assert.equal(game.lastEncounterResult.final, true);
  assert.equal(game.lastEncounterResult.success, false);
});

test('playing onward updates the retry point once per encounter', () => {
  const { game, run, advance } = squad();
  run('jump', 'radio');
  run('success');
  advance(10000);
  assert.equal(game.event.spec.id, 'searchlight');
  captureEncounter(game);
  const answer = labInspect(game);
  advance(1000);
  captureEncounter(game);
  run('failure');
  assert.deepEqual(run('retry'), answer);
  assert.equal(game.event.deadline - game.now(), game.event.windowMs);
});

test('inspection is detached and invalid actions leave the encounter intact', () => {
  const { game, run } = squad();
  const solution = run('jump', 'documents');
  solution.roles.length = 0;
  assert.equal(labInspect(game).roles.length, 4);
  const event = game.event;
  assert.throws(() => run('jump', 'unknown'), /scenario/);
  assert.throws(() => run('unknown'), /action/);
  assert.equal(game.event, event);
});
