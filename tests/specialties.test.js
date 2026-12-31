import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../server/engine.js';
import { chooseSpecialty } from '../server/specialties.js';
import catalog from '../src/locales/specialties.js';

function squad(count = 6) {
  let now = 1000;
  const game = new Game('TEST', { now: () => now, speed: 0.5 });
  const players = Array.from({ length: count }, (_, i) => game.join(`Player ${i}`));
  const night = () => {
    players.forEach(p => { p.ready = true; });
    game.openOverview(); game.start(); game.advance(); game.advance();
  };
  const act = (p, data = {}) => game.act(p.id, { kind: 'specialty', missionIndex: game.missionIndex, ...data });
  return { game, players, night, act, setTime: at => { now = at; } };
}

test('choices reserve unique campaign roles; automatic assignment respects later players and reconnects', () => {
  const { game, players, night } = squad();
  const [first, second] = players;
  const choose = (p, specialty) => chooseSpecialty(game, p, { specialty });
  choose(second, 'scout');
  assert.throws(() => choose(first, 'scout'), /taken/);
  assert.throws(() => choose(first, '__proto__'));
  choose(second, null); choose(first, 'scout'); choose(second, 'decoy');
  game.disconnect(second.id);
  assert.equal(game.join('', second.token).specialty, 'decoy');
  night();
  const ids = players.map(p => p.specialty);
  assert.equal(new Set(ids).size, 6);
  assert.equal(ids[1], 'decoy');
  assert.throws(() => choose(first, null));
  assert.equal(game.snapshot().specialties.aid, undefined);
  for (const role of game.snapshot().specialties.roles) {
    for (const language of ['de', 'es', 'bs']) {
      assert.ok(catalog[language][role.name] && catalog[language][role.effect]);
    }
  }
  game.advance(); game.advance();
  assert.deepEqual(players.map(p => p.specialty), ids);
});

test('time support scales with the game clock, rejects stale or expired panels and never resolves one', () => {
  const { game, night, players: [scout, , , engineer], act, setTime } = squad(4);
  night(); setTime(game.nextAt); game.tick();
  const e = game.event;
  const { deadline, windowMs } = e;
  game.deadline = deadline;
  assert.throws(() => act(scout, { eventId: 'old' }));
  game.pause();
  assert.throws(() => act(scout, { eventId: e.id }));
  game.resume(); setTime(game.resumeAt); game.tick();
  act(scout, { eventId: e.id });
  assert.equal(e.windowMs, windowMs + 6000);
  assert.equal(e.deadline, deadline + 1500 + 6000);
  assert.ok(game.deadline >= e.deadline);
  assert.throws(() => act(scout, { eventId: e.id }));
  game.alert = 5;
  act(engineer, { eventId: e.id });
  assert.equal(e.windowMs, windowMs + 10000);
  assert.equal(game.alert, 0);
  assert.equal(game.event, e);
  assert.equal(game.progress.cleared, 0);
  const other = squad(4);
  other.night(); other.setTime(other.game.nextAt); other.game.tick();
  other.setTime(other.game.event.deadline);
  assert.throws(() => other.act(other.players[0], { eventId: other.game.event.id }));
});

test('wounds suspend only the skill; teammate aid and medic restore it without using gear', () => {
  const { game, players: [scout, medic, jammer, engineer], night, act } = squad(4);
  night(); game.alert = 40; game.tick();
  jammer.wounded = medic.wounded = true;
  assert.throws(() => act(jammer));
  assert.throws(() => act(jammer, { kind: 'aid', target: jammer.id }));
  assert.deepEqual(game.snapshot(engineer.id).specialties.aid, [medic.id, jammer.id]);
  act(scout, { kind: 'aid', target: jammer.id });
  assert.throws(() => act(scout, { kind: 'aid', target: medic.id }));
  act(jammer); act(medic, { target: medic.id });
  assert.equal(game.alert, 15);
  assert.ok(game.players.every(p => !p.wounded && !p.used));
  assert.throws(() => act(jammer));
  game.advance(); game.advance(); game.advance(); game.advance();
  assert.ok(game.players.every(p => !p.aidUsed && !p.specialtyUsed));
  assert.throws(() => act(jammer, { missionIndex: 0 }));
});

test('refill requires spent consumables; patrol evasion requires 40 alert', () => {
  const { game, players: [carrier, , , , quartermaster, decoy], night, act } = squad();
  night(); carrier.gear = 'flare_gun';
  assert.throws(() => act(quartermaster, { target: carrier.id }));
  carrier.used = true;
  act(quartermaster, { target: carrier.id });
  assert.equal(carrier.used, false);
  assert.throws(() => act(decoy));
  game.alert = 40; game.tick(); act(decoy);
  assert.equal(game.alert, 20);
  assert.equal(game.snapshot().specialties.level, 0);
});

test('shared rally and last chance are single-use, including for wounded players; rescue can save a regular win', () => {
  const { game, players: [a, b], night, act, setTime } = squad(4);
  night(); game.alert = 75; game.tick();
  act(a, { kind: 'aid', action: 'rally' });
  assert.equal(game.alert, 65);
  game.alert = 75; game.tick();
  assert.throws(() => act(b, { kind: 'aid', action: 'rally' }));
  game.alert = 100;
  game.eventsDone = game.mission.obstacles.slice(0, -1).map(o => o.id);
  game.createEvent(game.mission.obstacles.at(-1));
  game.resolveEvent(true);
  game.tick();
  const deadline = game.deadline;
  assert.equal(deadline, game.now() + 6000);
  setTime(deadline - 1); game.tick();
  assert.equal(game.deadline, deadline);
  a.wounded = a.specialtyUsed = a.aidUsed = true;
  act(a, { kind: 'aid', action: 'rescue' });
  assert.equal(game.alert, 75);
  setTime(deadline); game.tick();
  assert.equal(game.results[0].success, true);
});

test('100 alert never auto-clears or ends the night, and a second rescue is unavailable', () => {
  const { game, players: [a, b], night, act, setTime } = squad(4);
  night(); game.alert = 100; game.tick();
  act(a, { kind: 'aid', action: 'rescue' });
  game.alert = 100; game.tick();
  assert.throws(() => act(b, { kind: 'aid', action: 'rescue' }));
  setTime(game.nextAt); game.tick();
  assert.ok(game.event);
  assert.equal(game.alert, 100);
  assert.equal(game.progress.cleared, 0);
});
