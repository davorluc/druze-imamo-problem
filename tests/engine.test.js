import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../server/engine.js';
import { MISSIONS } from '../shared/content.js';

function squad(count = 4, speed = 1, { inLobby = false } = {}) {
  let now = 10000;
  const game = new Game('TEST', { speed, now: () => now });
  for (let i = 0; i < count; i++) game.join(`Comrade ${i + 1}`).ready = true;
  if (!inLobby) game.openOverview();
  return { game, advance: ms => { now += ms; game.tick(); } };
}
function finishReview(game, advance) {
  assert.equal(game.phase, 'DAY_PLANNING');
  assert.equal(game.reviewing, true);
  assert.equal(game.deadline, game.now() + 10000 * game.speed);
  advance(game.deadline - game.now() - 1);
  assert.equal(game.phase, 'DAY_PLANNING');
  advance(1);
  assert.equal(game.phase, 'NIGHT_ACTION');
}
function loadout(game, advance) {
  game.players.forEach((p, i) => game.plan(p.id, { route: i === 0 ? 'river' : i === 1 ? 'road' : 'ridge', gear: game.gearPool[i].id, lock: true }));
  finishReview(game, advance);
}
function solve(game, advance) {
  const e = game.event;
  if (!e) return;
  if (e.participants.length) {
    e.participants.forEach(id => game.act(id, { kind: 'hold', down: true, eventId: e.id }));
    advance(3001 * game.speed);
    if (!game.event) return;
  }
  const data = { kind: 'submit', eventId: e.id, pin: e.pin };
  if (e.spec.type === 'sniper') Object.assign(data, e.target);
  else data.value = e.spec.type === 'interrupt' ? e.warning : e.target;
  game.act(e.operator, data);
}

test('route bonuses follow the carrier, with a real cost for escorting the charge', () => {
  for (const escort of [false, true]) {
    const { game, advance } = squad();
    game.start(); game.advance(); loadout(game, advance);
    const panel = id => game.mission.obstacles.find(o => o.id === id);
    const radio = game.players.find(p => p.gear === 'captured_radio');
    radio.route = 'road';
    game.createEvent(panel('radio'));
    assert.equal(game.event.windowMs, 18000);
    solve(game, advance);
    assert.equal(game.nextAt - game.now(), 6000);
    radio.route = escort ? 'river' : 'ridge';
    game.createEvent(panel('sniper'));
    game.resolveEvent(false);
    assert.equal(game.alert, panel('sniper').penalty + (escort ? 5 : 0));
    assert.equal(game.nextAt - game.now(), 7000);
    game.createEvent(panel('objective'));
    assert.equal(game.event.windowMs, escort ? 19000 : 14000);
  }
});

for (const n of [4, 5, 6]) {
  test(`${n} players: balanced private intel and complete winning two-mission campaign`, () => {
    const { game, advance } = squad(n);
    game.start();
    assert.equal(game.phase, 'BRIEFING');
    assert.ok(game.players.every(p => p.clues.length === (n === 4 ? 3 : 2)));
    assert.equal(new Set(game.players.flatMap(p => p.clues)).size, n === 5 ? 10 : 12);
    for (let mission = 0; mission < 2; mission++) {
      advance(30000);
      assert.equal(game.phase, 'DAY_PLANNING');
      loadout(game, advance);
      for (const spec of MISSIONS[mission].obstacles) {
        if (game.diversion) advance(game.diversion.deadline - game.now());
        if (!game.event) advance(game.nextAt - game.now());
        if (game.checkpoint) {
          for (const p of game.players) game.act(p.id, { kind: 'vote', checkpointId: game.checkpoint.id, choice: 'detour' });
          advance(game.nextAt - game.now());
        }
        assert.equal(game.event.spec.id, spec.id);
        if (n >= 5 && ['wire', 'radio', 'sniper'].includes(spec.type)) {
          assert.ok(game.event.verifier);
          assert.equal(game.event.participants.length, 1);
        }
        const { id } = game.event;
        if (spec.type === 'documents') {
          const { reader, operator, target } = game.event;
          const options = game.snapshot(operator).event.options;
          assert.equal(new Set(options).size, 4);
          assert.ok(options.includes(target));
          assert.equal(game.snapshot().event.options, undefined);
          for (const p of game.players) {
            const view = game.snapshot(p.id);
            assert.equal(view.me.assignment.target, p.id === reader ? target : undefined);
            assert.equal(Boolean(view.event.options), p.id === operator);
          }
        }
        solve(game, advance);
        if (mission === 1 && spec.final) {
          assert.equal(game.event.id, id);
          assert.equal(game.event.stage, 'detonation');
          assert.equal(game.event.spec.type, 'hold');
          assert.deepEqual(new Set(game.event.participants), new Set(game.players.map(p => p.id)));
          assert.notEqual(game.snapshot().lastEncounterResult?.id, id);
          solve(game, advance);
          assert.equal(game.snapshot().lastEncounterResult.id, id);
          assert.equal(game.snapshot().lastEncounterResult.success, true);
        }
        assert.equal(game.event, null);
      }
      advance(game.deadline - game.now());
      assert.equal(game.phase, 'DEBRIEF');
      assert.equal(game.results[mission].success, true);
      assert.equal(game.results[mission].wounded, 0);
      assert.equal(game.results[mission].alert, mission ? 5 : 0);
      if (mission === 0) { advance(45000); assert.equal(game.missionIndex, 1); }
    }
    assert.equal(game.deadline, null);
    advance(10000000);
    assert.equal(game.phase, 'DEBRIEF');
  });
}

test('overview is untimed and starts a fresh briefing only on confirmation', () => {
  const { game, advance } = squad(4, 0.2, { inLobby: true });
  const player = game.players[0];
  assert.throws(() => game.start(), /Open the overview/);
  player.ready = false;
  assert.throws(() => game.openOverview(), /ready/);
  player.ready = true;
  game.openOverview();
  assert.equal(game.snapshot().deadline, null);
  advance(60000);
  assert.equal(game.phase, 'OVERVIEW');
  assert.deepEqual(game.snapshot(player.id).me.clues, []);
  assert.equal(game.playtest.report().gameplayDurationMs, 0);
  game.disconnect(player.id);
  assert.throws(() => game.start(), /connected/);
  game.backToLobby();
  assert.equal(game.phase, 'LOBBY');
  assert.equal(game.snapshot().deadline, null);
  game.join('', player.token);
  game.openOverview();
  game.start();
  assert.equal(game.phase, 'BRIEFING');
  assert.equal(game.deadline, game.now() + 6000);
  assert.throws(() => game.backToLobby(), /only return/);
  advance(5999);
  assert.equal(game.phase, 'BRIEFING');
  advance(1);
  assert.equal(game.phase, 'DAY_PLANNING');
});

test('cannot start early, share gear, change locked plan, or bypass active state', () => {
  const { game } = squad(4);
  game.players[0].ready = false;
  assert.throws(() => game.start(), /ready/);
  game.players[0].ready = true;
  game.start(); game.advance();
  const [a,b] = game.players;
  game.plan(a.id, { route: 'river', gear: 'satchel_charge', lock: true });
  assert.throws(() => game.plan(b.id, { route: 'road', gear: 'satchel_charge', lock: true }), /taken/);
  assert.throws(() => game.plan(a.id, { route: 'ridge', gear: 'captured_radio' }), /locked/);
  assert.throws(() => game.act(a.id, {}), /No active/);
});

test('public snapshots do not expose intel, tokens, randomized answers or authentication codes', () => {
  const { game, advance } = squad(6);
  game.start(); game.advance(); loadout(game, advance);
  game.createEvent(MISSIONS[0].obstacles[0]);
  const host = game.snapshot();
  assert.equal(host.me, null);
  assert.equal(host.mission.clues, undefined);
  assert.equal(host.mission.obstacles, undefined);
  assert.ok(host.players.every(p => p.clues === undefined && p.token === undefined));
  assert.equal(host.event.target, undefined);
  assert.equal(host.event.pin, undefined);
  assert.equal(host.hostToken, undefined);
  const operator = game.snapshot(game.event.operator);
  assert.ok(!operator.me.assignment.instruction.includes('MHz'));
  assert.equal(operator.me.token, undefined);
  const reader = game.snapshot(game.event.reader);
  assert.match(reader.me.assignment.instruction, /MHz/);
  assert.equal(reader.me.clues.length, 2);
});

test('host and phone snapshots show the latest encounter success until the next mission', () => {
  const { game, advance } = squad();
  assert.equal(game.snapshot().lastEncounterResult, null);
  game.start(); game.advance(); loadout(game, advance);
  const [first, second] = MISSIONS[0].obstacles;
  advance(first.at * 1000);
  const { id, operator } = game.event;
  assert.equal(game.snapshot(operator).lastEncounterResult, null);
  solve(game, advance);
  const result = { id, title: first.title, success: true, reason: '', at: game.now() };
  assert.equal(game.snapshot().event, null);
  assert.deepEqual(game.snapshot().lastEncounterResult, result);
  assert.deepEqual(game.snapshot(operator).lastEncounterResult, result);
  advance(game.nextAt - game.now());
  assert.ok(game.snapshot().event);
  assert.deepEqual(game.snapshot().lastEncounterResult, result);
  solve(game, advance);
  game.advance();
  assert.ok(game.snapshot().lastEncounterResult);
  game.advance();
  assert.equal(game.snapshot().missionIndex, 1);
  assert.equal(game.snapshot().lastEncounterResult, null);
  assert.equal(game.snapshot(operator).lastEncounterResult, null);
});

test('encounter timeout and night end expose distinct feedback without changing reports or logs', () => {
  const { game, advance } = squad();
  game.start(); game.advance(); loadout(game, advance);
  const [first, second] = MISSIONS[0].obstacles;
  advance(first.at * 1000);
  const timedOut = game.event;
  advance(timedOut.deadline - game.now());
  assert.deepEqual(game.snapshot().lastEncounterResult, {
    id: timedOut.id, title: first.title, success: false, reason: 'Time ran out.', at: timedOut.deadline,
    alertPenalty: first.penalty, woundedPlayerId: timedOut.operator,
  });
  assert.deepEqual(game.log[0], { text: `FAILED · ${first.title}`, at: timedOut.deadline });

  advance(game.nextAt - game.now());
  const interrupted = game.event;
  game.advance();
  assert.equal(game.phase, 'DEBRIEF');
  assert.deepEqual(game.snapshot(interrupted.operator).lastEncounterResult, {
    id: interrupted.id, title: second.title, success: false, reason: 'Night phase ended.', at: game.now(),
    alertPenalty: second.penalty, woundedPlayerId: null, // the only road player was already wounded
  });
  assert.equal(game.log[0].text, `FAILED · ${second.title}`);
  assert.deepEqual(game.playtest.events.filter(e => e.type === 'encounter_resolved').map(({ cause, reason }) => ({ cause, reason })), [
    { cause: 'timeout', reason: 'Action window expired.' },
    { cause: 'phase_ended', reason: 'Action window expired.' },
  ]);
});

test('holds require every participant simultaneously; release and disconnect reset progress', () => {
  const { game, advance } = squad();
  game.start(); game.advance();
  game.players.forEach((p,i) => game.plan(p.id, { route: 'road', gear: game.gearPool[i].id, lock: true }));
  finishReview(game, advance);
  const spec = MISSIONS[0].obstacles.find(o => o.type === 'hold');
  game.eventsDone = MISSIONS[0].obstacles.filter(o => o.id !== spec.id).map(o => o.id);
  game.createEvent(spec);
  const e = game.event;
  const hold = (id,down) => game.act(id,{kind:'hold',down,eventId:e.id});
  e.participants.slice(0,3).forEach(id=>hold(id,true));
  advance(3100); assert.ok(game.event);
  hold(e.participants[3],true); advance(1000);
  hold(e.participants[0],false); advance(2100); assert.ok(game.event);
  hold(e.participants[0],true); game.disconnect(e.participants[1]);
  advance(3100); assert.ok(game.event);
  game.join('',game.players[1].token); hold(e.participants[1],true);
  advance(3001); assert.equal(game.event,null);
});

test('failures cause wounds and alert, flare is single-use, medic heals once', () => {
  const { game, advance } = squad(6);
  game.start(); game.advance(); loadout(game, advance);
  const spec = MISSIONS[0].obstacles[0];
  game.createEvent(spec); game.resolveEvent(false);
  assert.equal(game.alert,15); assert.equal(game.players.filter(p=>p.wounded).length,1);
  const medic = game.players.find(p=>p.gear==='medkit');
  const wounded = game.players.find(p=>p.wounded);
  game.act(medic.id,{kind:'medkit',target:wounded.id});
  assert.equal(wounded.wounded,false);
  assert.throws(()=>game.act(medic.id,{kind:'medkit',target:wounded.id}),/remaining/);
  const flare = game.players.find(p=>p.gear==='flare_gun');
  game.createEvent(spec); game.act(flare.id,{kind:'flare',eventId:game.event.id});
  assert.equal(game.event,null); assert.equal(flare.used,true);
  assert.equal(game.snapshot().lastEncounterResult.reason, 'Emergency flare deployed.');
  game.createEvent(spec);
  assert.throws(()=>game.act(flare.id,{kind:'flare',eventId:game.event.id}),/unavailable/);
});

test('day timeout drafts unique gear; night timeout resolves failure and prep penalty carries over', () => {
  const { game, advance } = squad(5);
  game.start(); advance(30000); advance(180000);
  assert.equal(game.phase,'NIGHT_ACTION');
  assert.equal(new Set(game.players.map(p=>p.gear)).size,5);
  for (let i=0;i<150;i++) advance(1000);
  assert.equal(game.phase,'DEBRIEF'); assert.equal(game.results[0].success,false);
  advance(45000); assert.equal(game.phase,'BRIEFING'); assert.equal(game.alert,25);
});

test('wrong answers incur alert and three failures close a panel; stale actions are rejected', () => {
  const { game, advance } = squad(); game.start(); game.advance(); loadout(game, advance);
  game.createEvent(MISSIONS[0].obstacles[0]);
  const e=game.event;
  assert.throws(()=>game.act(e.reader,{kind:'submit',eventId:e.id,value:e.target}),/assigned operator/);
  for(let i=0;i<2;i++) assert.throws(()=>game.act(e.operator,{kind:'submit',eventId:e.id,value:-1}),/attempts left/);
  game.act(e.operator,{kind:'submit',eventId:e.id,value:-1});
  assert.equal(game.event,null); assert.equal(game.alert,30);
  assert.equal(game.snapshot().lastEncounterResult.reason, 'Three incorrect attempts.');
  assert.throws(()=>game.act(e.operator,{kind:'submit',eventId:e.id,value:e.target}),/already ended/);
});

test('riverbed placement is mandatory for the viaduct objective; absent gear fails explicitly', () => {
  const { game, advance }=squad(); game.start();game.advance();loadout(game, advance);
  game.players.find(p=>p.gear==='captured_radio').gear=null;
  game.createEvent(MISSIONS[0].obstacles[0]);
  assert.equal(game.event,null); assert.match(game.log[0].text,/left behind/);
  game.missionIndex=1; game.players.find(p=>p.gear==='satchel_charge').route='road';
  game.createEvent(MISSIONS[1].obstacles.at(-1));
  assert.equal(game.event,null);assert.match(game.log[0].text,/riverbed/);
});

test('basic token rejoin preserves identity and slot, but new players cannot enter mid-round', () => {
  const {game}=squad(); const p=game.players[0];
  game.disconnect(p.id); assert.equal(p.connected,false);
  assert.equal(game.join('ignored',p.token).id,p.id);
  assert.equal(game.players.length,4);assert.equal(p.connected,true);
  game.start(); assert.throws(()=>game.join('Intruder'),/already started/);
  assert.equal(game.join('',p.token).id,p.id);
});

test('joins accept all six portraits, including duplicates, and default to the joining roster index', () => {
  const game = new Game('TEST');
  for (const portrait of [-1, 6, 1.5, '2', null, false, [], {}, NaN, Infinity]) {
    assert.throws(() => game.join('Invalid', undefined, portrait), { message: 'Choose a valid portrait.' });
  }
  assert.equal(game.players.length, 0);
  for (let portrait = 5; portrait >= 0; portrait--) {
    assert.equal(game.join(`Comrade ${portrait}`, undefined, portrait).portrait, portrait);
  }
  assert.deepEqual(game.snapshot().players.map(p => p.portrait), [5, 4, 3, 2, 1, 0]);
  game.remove(game.players[1].id);
  const last = game.join('Newcomer');
  assert.deepEqual(game.snapshot(last.id).players.map(p => p.portrait), [5, 3, 2, 1, 0, 5]);
  assert.equal(game.snapshot(last.id).me.portrait, 5);
});

test('quick drill scales phase timers, obstacles and synchronized holds consistently', () => {
  const {game,advance}=squad(6,.2);game.start();advance(6000);loadout(game, advance);advance(2000);
  assert.equal(game.event.spec.id,'radio');solve(game,advance);assert.equal(game.event,null);
  assert.equal(game.alert,0);
});
