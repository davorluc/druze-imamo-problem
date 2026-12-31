import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setupPanel, panelView, panelAction, clearPanel } from '../server/panels.js';

function fixture(type, count) {
  const players = Array.from({ length: count }, (_, i) => ({ id: `p${i}`, connected: true }));
  const assigned = [];
  const game = { players, assign(p) { assigned.push(p.id); return p.id; } };
  const e = { id: 'event', spec: { type }, operator: players[0].id, reader: players[1].id };
  setupPanel(game, e);
  assert.equal(e.verifier, null);
  assert.deepEqual(assigned, e.participants);
  assert.deepEqual([...assigned].sort(), players.slice(2).map(p => p.id));
  const view = p => panelView(game, e, p);
  const byRole = Object.fromEntries(players.map(p => [view(p).role, p]));
  const act = (role, data) => panelAction(game, e, byRole[role], { eventId: e.id, ...data });
  return { game, e, view, byRole, act };
}

for (const type of ['radio', 'wire']) {
  const radio = type === 'radio';
  const control = radio ? 'antenna' : 'power';
  const gate = radio ? /Align the antenna/ : /Hold the power/;

  for (const count of [4, 5, 6]) {
    test(`${type} with ${count} players: public privacy and private solution`, () => {
      const { view, byRole, act } = fixture(type, count);
      const roles = Object.fromEntries(Object.entries(byRole).map(([role, p]) => [role, p.id]));
      assert.equal(Object.keys(roles).length, count);
      assert.deepEqual(view(null), { roles, ready: false });
      assert.deepEqual(view({ id: 'spectator' }), { roles, ready: false });

      const keys = radio ? {
        operator: count === 4 ? ['call'] : [], reader: count === 6 ? ['frequency'] : ['frequency', 'bearing'],
        auth: ['responses'], antenna: [], caller: ['call'], scout: ['bearing'],
      } : {
        operator: [], reader: [count === 4 ? 'symbol' : 'symbols'], power: [],
        color: [count === 6 ? 'colors' : 'color'], symbolKey: ['symbolCode'], colorKey: ['colorCode'],
      };
      const clues = {};
      for (const [role, p] of Object.entries(byRole)) {
        const { clue } = view(p);
        assert.deepEqual(Object.keys(clue).sort(), keys[role].sort());
        Object.assign(clues, clue);
      }
      const operator = view(byRole.operator);
      if (radio) {
        const { frequency, bearing, call, responses } = clues;
        assert.equal(act('antenna', { kind: 'align', bearing }), undefined);
        const wrong = operator.responses.find(r => r !== responses[call]);
        assert.equal(act('operator', { kind: 'submit', frequency, response: wrong }), false);
        assert.equal(act('operator', { kind: 'submit', frequency, response: responses[call] }), true);
      } else {
        const symbol = clues.symbol ?? clues.symbols[clues.symbolCode];
        const color = clues.color ?? clues.colors[clues.colorCode];
        assert.ok(operator.wires.filter(w => w.symbol === symbol).length > 1);
        assert.ok(operator.wires.filter(w => w.color === color).length > 1);
        const matches = operator.wires.filter(w => w.symbol === symbol && w.color === color);
        assert.equal(matches.length, 1);
        assert.equal(act('power', { kind: 'power', active: true }), undefined);
        assert.equal(act('operator', { kind: 'submit', value: matches[0].id }), true);
      }
      assert.deepEqual(view(null), { roles, ready: true });
    });
  }

  test(`${type}: permissions, readiness, wrong answers and invalid actions`, () => {
    const { game, e, view, byRole, act } = fixture(type, 4);
    const op = view(byRole.operator);
    const { bearing, frequency } = view(byRole.reader).clue;
    const enable = radio ? { kind: 'align', bearing } : { kind: 'power', active: true };
    const disable = radio ? { kind: 'align', bearing: view(byRole.antenna).bearings.find(b => b !== bearing) }
      : { kind: 'power', active: false };
    const wrong = radio ? { kind: 'submit', frequency: op.frequencies.find(f => f !== frequency), response: op.responses[0] }
      : { kind: 'submit', value: op.wires.find(w => w.symbol !== view(byRole.reader).clue.symbol).id };
    const submit = () => act('operator', wrong);

    assert.throws(() => act('operator', enable), /Invalid panel action/);
    assert.throws(() => act(control, { ...enable, eventId: undefined }), /already ended/);
    assert.throws(() => act(control, { ...enable, eventId: 'old' }), /already ended/);
    assert.throws(() => act(control, radio ? { kind: 'align', bearing: '000' } : { kind: 'power', active: 1 }), /Invalid panel action/);
    assert.throws(submit, gate);
    act(control, enable);
    assert.throws(() => act('reader', wrong), /Invalid panel action/);
    assert.throws(() => act('operator', { ...wrong, response: 'unknown', value: 'unknown' }), /Invalid panel action/);
    assert.equal(submit(), false);
    act(control, disable);
    assert.throws(submit, gate);

    act(control, enable);
    clearPanel(e, byRole.reader.id);
    assert.equal(view(null).ready, true);
    byRole[control].connected = false;
    clearPanel(e, byRole[control].id);
    assert.throws(() => act(control, enable), /Reconnect/);
    assert.throws(submit, gate);
    byRole[control].connected = true;
    act(control, enable);
    game.paused = true;
    clearPanel(e);
    assert.throws(() => act(control, enable), /paused/);
    game.paused = false;
    assert.throws(submit, gate);
    if (radio) assert.equal(view(byRole.antenna).dial, null);
  });
}
