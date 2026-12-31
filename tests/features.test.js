import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../server/engine.js';
import { solve } from './solve.js';

function squad(size = 4, speed = 1) {
  let now = 0;
  const game = new Game('TEST', { now: () => now, speed });
  for (let i = 0; i < size; i++) game.join(`Scout ${i}`).ready = true;
  game.openOverview();
  const move = ms => { now += ms; game.tick(); };
  const plan = () => { game.start(); game.advance(); };
  const lock = p => game.plan(p.id, { route: 'ridge', gear: game.gearPool[game.players.indexOf(p)].id, lock: true });
  const night = () => { plan(); game.advance(); };
  const hold = id => game.act(id, { kind: 'hold', eventId: game.event.id, down: true });
  return { game, players: game.players, move, plan, lock, night, hold };
}

test('review is scaled, reversible, and restores the planning clock or at least 15 seconds', () => {
  const { game, players, plan, move, lock } = squad(4, .2);
  plan();
  const original = game.deadline;
  const unlock = () => game.plan(players[0].id, { lock: false });
  lock(players[0]); unlock();
  assert.equal(game.playtest.report().loadouts.length, 0);
  assert.equal(game.deadline, original);
  players.forEach(lock);
  assert.equal(game.phase, 'DAY_PLANNING');
  assert.equal(game.snapshot().reviewing, true);
  move(1999); unlock();
  assert.equal(game.deadline, original);
  assert.equal(game.snapshot().reviewing, false);
  move(original - game.now() - 1); lock(players[0]); move(1000); unlock();
  assert.equal(game.deadline - game.now(), 3000);
  lock(players[0]); move(2000);
  assert.equal(game.phase, 'NIGHT_ACTION');
  assert.equal(game.snapshot().reviewing, false);
  assert.equal(players[0].route, 'ridge', 'explicit locked routes are not corrected');
  const report = game.playtest.report();
  assert.equal(report.loadouts.length, players.length);
  assert.equal(report.events.filter(e => e.type === 'loadout_unlocked').length, 3);
});

test('timeout drafts mission equipment before optional gear and sends the charge to the river', () => {
  const { game, plan, move, players } = squad(5);
  plan();
  game.plan(players[0].id, { gear: 'medkit', route: 'road', lock: true });
  move(180000);
  assert.deepEqual(new Set(players.map(p => p.gear)), new Set(['satchel_charge', 'captured_radio', 'wire_cutters', 'sniper_rifle', 'medkit']));
  assert.equal(players.find(p => p.gear === 'satchel_charge').route, 'river');
});

test('a fully unattended plan gets a playable objective for every mission and squad size', () => {
  for (const size of [4, 5, 6]) for (const mission of [0, 1]) {
    const { game, players, plan, move } = squad(size);
    game.missionIndex = mission;
    plan(); move(180000);
    assert.equal(new Set(players.map(p => p.gear)).size, size);
    const carrier = players.find(p => p.gear === 'satchel_charge');
    assert.equal(carrier.route, 'river');
    game.createEvent(game.mission.obstacles.at(-1));
    assert.equal(game.event.operator, carrier.id);
  }
});

test('a short draft prioritizes unavoidable panels over the route-specific rifle', () => {
  const { game, players, plan } = squad();
  game.missionIndex = 1;
  plan();
  game.plan(players[0].id, { gear: 'flare_gun', route: 'road', lock: true });
  game.advance();
  assert.deepEqual(new Set(players.map(p => p.gear)), new Set(['flare_gun', 'satchel_charge', 'captured_radio', 'wire_cutters']));
});

test('pausing review shifts both deadlines and blocks input until the scaled countdown ends', () => {
  const { game, players, plan, lock, move } = squad(4, .2);
  plan(); players.forEach(lock);
  game.pause(); move(40000);
  const unlock = () => game.plan(players[0].id, { lock: false });
  assert.throws(unlock, /paused/);
  game.resume(); move(599);
  const state = game.snapshot();
  assert.equal(state.paused, true);
  assert.equal(state.serverNow, 0);
  assert.equal(state.resumeAt - state.realNow, 1);
  assert.throws(unlock, /paused/);
  move(1);
  assert.equal(game.snapshot().paused, false);
  assert.equal(game.deadline - game.now(), 2000);
  unlock();
  assert.equal(game.deadline - game.now(), 36000);
});

test('holds only assign and wound participants; pause and disconnect clear presses', () => {
  const { game, players, night, move, hold } = squad();
  night();
  const spec = game.mission.obstacles.find(o => o.type === 'hold');
  game.createEvent(spec);
  const e = game.event;
  assert.equal(e.operator, null); assert.equal(e.reader, null);
  assert.deepEqual(e.participants, [players[3].id]);
  assert.throws(() => hold(players[0].id), /not assigned/);
  const p = players[3];
  hold(p.id); move(2000); game.pause(); move(20000);
  assert.deepEqual(game.snapshot().event.holds, []);
  assert.throws(() => hold(p.id), /paused/);
  game.resume(); move(3000);
  const { weather } = game.conditions;
  assert.equal(e.deadline - game.now(), 12000 + (weather.obstacle === spec.id ? weather.seconds * 1000 : 0));
  assert.equal(game.now() - game.startedAt, 2000);
  hold(p.id); game.disconnect(p.id);
  assert.throws(() => hold(p.id), /Reconnect/);
  move(3000); assert.equal(game.event, e);
  game.resolveEvent(false);
  assert.deepEqual(players.filter(p => p.wounded), [p]);
  p.route = 'river'; game.createEvent(spec);
  assert.deepEqual(game.snapshot().progress, { cleared: 0, failed: 1, avoided: 1 });
});

test('missing gear leaves only a flare bypass, without phantom roles or contributions', () => {
  const { game, players, night } = squad(6);
  night();
  players.find(p => p.gear === 'captured_radio').gear = null;
  const flare = players.find(p => p.gear === 'flare_gun');
  game.createEvent(game.mission.obstacles[0]);
  const e = game.snapshot().event;
  assert.deepEqual([e.operator, e.reader, e.verifier, e.participants], [null, null, null, []]);
  game.act(flare.id, { kind: 'flare', eventId: e.id });
  assert.deepEqual(players.filter(p => p.contributions), [flare]);
  assert.equal(game.snapshot().progress.cleared, 1);
});

test('connected secondary assignments stay distinct and balanced across failed encounters', () => {
  const { game, players, night } = squad(6);
  night();
  game.disconnect(players[5].id);
  const counts = new Map();
  const spec = game.mission.obstacles.find(o => o.type === 'sniper');
  for (let i = 0; i < 8; i++) {
    game.createEvent(spec);
    const e = game.event;
    const secondary = [e.reader, ...e.participants];
    assert.equal(secondary.length, 4);
    assert.equal(new Set([e.operator, ...secondary]).size, 5);
    for (const id of secondary) {
      assert.ok(players.some(p => p.connected && p.id === id));
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    game.resolveEvent(false);
  }
  assert.deepEqual([...counts.values()], [8, 8, 8, 8]);
  assert.ok(players.every(p => !p.contributions));
});

test('radio training is optional, repeatable, and isolated from campaign outcomes', () => {
  const { game, move, players } = squad(6, .2);
  assert.equal(game.snapshot().trained, false);
  game.train();
  assert.equal(game.phase, 'TRAINING');
  const e = game.event;
  assert.match(game.snapshot(e.reader).me.assignment.instruction, /MHz/);
  const submit = value => game.act(e.operator, { kind: 'submit', eventId: e.id, value, pin: e.pin });
  assert.match(game.snapshot(e.verifier).me.assignment.instruction, /authentication code/);
  assert.throws(() => submit(e.target), /lookout/);
  game.act(e.participants[0], { kind: 'hold', down: true, eventId: e.id });
  move(600);
  assert.throws(() => game.act(e.operator, { eventId: e.id, value: e.target }), /Verification/);
  for (let i = 0; i < 4; i++) assert.throws(() => submit(0), /Incorrect/);
  submit(e.target);
  assert.equal(game.phase, 'OVERVIEW'); assert.equal(game.snapshot().trained, true);
  game.train(); move(8999); assert.equal(game.phase, 'TRAINING'); move(1);
  assert.equal(game.phase, 'OVERVIEW');
  game.train(); game.finishTraining();
  assert.equal(game.event, null); assert.equal(game.deadline, null);
  assert.equal(game.alert, 0); assert.equal(game.lastEncounterResult, null);
  assert.ok(players.every(p => !p.contributions && !p.wounded));
  assert.equal(game.playtest.report().encounters.length, 0);
  game.start(); assert.throws(() => game.train(), /overview/);
});

for (const success of [true, false]) test(`Viaduct detonation ${success ? 'success' : 'timeout'} counts just one objective`, () => {
  const { game, players, night, move, hold } = squad(4, .2);
  game.missionIndex = 1; night();
  game.eventsDone = game.mission.obstacles.slice(0, -1).map(o => o.id);
  move(27000);
  const wire = game.event;
  assert.equal(wire.windowMs, 11000); // 50 seconds plus the drafted river escort, at 0.2 speed.
  move(wire.deadline - game.now() - 1);
  solve(game, move);
  const e = game.snapshot().event;
  assert.equal(e.id, wire.id); assert.equal(e.stage, 'detonation');
  assert.equal(game.event.spec.id, 'detonation'); assert.equal(e.final, true);
  assert.equal(e.type, 'hold'); assert.equal(e.operator, null);
  assert.deepEqual(e.participants, players.map(p => p.id));
  assert.equal(e.deadline - game.now(), 2800); assert.equal(game.deadline, e.deadline);
  assert.equal(game.snapshot().progress.cleared, 0);
  assert.equal(game.lastEncounterResult, null);
  assert.equal(game.playtest.events.filter(r => r.type === 'detonation_started').length, 1);
  if (success) e.participants.forEach(hold);
  move(2800);
  assert.equal(game.event, null);
  assert.equal(game.lastEncounterResult.success, success);
  assert.equal(game.deadline - game.now(), 1200);
  move(1200);
  const result = game.results[1];
  assert.equal(result.total, 1); assert.equal(result.objective, success);
  assert.equal(result.cleared, Number(success));
  assert.equal(game.snapshot().progress[success ? 'cleared' : 'failed'], 1);
  assert.ok(players.every(p => p.contributions === Number(success)));
  assert.deepEqual(result.commendations.map(c => c.playerId), players.map(p => p.id));
  assert.ok(result.commendations.every(c => c.title && c.description));
  const report = game.playtest.report();
  assert.equal(report.encounters.length, 1);
  assert.equal(report.encounters[0].obstacleId, 'objective');
  assert.equal(report.summary.successes, Number(success));
});

test('final commendations reflect actual support actions, not bypassed assignments', () => {
  const { game, players, night } = squad(6);
  game.missionIndex = 1;
  night();
  const flare = players.find(p => p.gear === 'flare_gun');
  const medic = players.find(p => p.gear === 'medkit');
  const sweep = game.mission.obstacles.find(o => o.type === 'hold');
  game.createEvent(sweep);
  game.resolveEvent(false);
  game.act(medic.id, { kind: 'medkit', target: players.find(p => p.wounded).id });
  game.createEvent(sweep);
  game.act(flare.id, { kind: 'flare', eventId: game.event.id });
  game.advance();
  const awards = game.snapshot().results[1].commendations;
  assert.match(awards.find(c => c.playerId === flare.id).description, /flare/);
  assert.match(awards.find(c => c.playerId === medic.id).description, /treated/);
  assert.equal(players.reduce((n, p) => n + p.contributions, 0), 2);
});

test('Garrison objective still resolves directly after wiring', () => {
  const { game, night } = squad();
  night(); game.createEvent(game.mission.obstacles.at(-1));
  solve(game);
  assert.equal(game.event, null); assert.equal(game.snapshot().progress.cleared, 1);
  assert.ok(game.players.every(p => p.contributions === 1));
});
