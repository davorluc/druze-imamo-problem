import test from 'node:test';
import assert from 'node:assert/strict';
import { setupPuzzle, puzzleView, puzzleAction, clearPuzzle } from '../server/field-puzzles.js';

function fixture(type, size, missionIndex) {
  const players = Array.from({ length: size }, (_, i) => ({ id: `player-${i}`, connected: true }));
  const assigned = [];
  const game = { players, missionIndex, assign(p) { assigned.push(p.id); return p.id; } };
  const e = { id: 'event', spec: { type }, operator: players[0].id, reader: players[1].id };
  setupPuzzle(game, e);
  assert.deepEqual(e.participants, assigned);
  assert.equal(e.verifier, null);
  const view = id => puzzleView(game, e, players.find(p => p.id === id));
  const act = (id, data) => puzzleAction(game, e, players.find(p => p.id === id), { eventId: e.id, ...data });
  return { e, players, view, act };
}

for (const size of [4, 5, 6]) {
  for (const [type, mission] of [['sniper', 0], ['sniper', 1], ['documents', 1], ['interrupt', 0]]) {
    test(`${type}, mission ${mission + 1}, ${size} players: private reports solve the public roles`, () => {
      const { e, players, view, act } = fixture(type, size, mission);
      const { roles } = view();
      assert.deepEqual(view(), { roles });
      const ids = roles.map(r => r.id);
      assert.deepEqual(ids, [e.operator, e.reader, ...e.participants]);
      const spare = type === 'sniper' && mission === 1;
      assert.equal(new Set(ids).size, spare ? size - 1 : size);
      if (spare) {
        const other = players.find(p => !ids.includes(p.id));
        assert.deepEqual(view(other.id), view());
        assert.throws(() => act(other.id, { kind: 'ready' }));
      }
      const { options } = view(e.operator);
      assert.equal(view(e.operator).clue, undefined);
      assert.throws(() => act(e.operator, { kind: 'ready' }));
      assert.throws(() => act(e.reader, { kind: 'ready', eventId: 'old' }));
      const reports = roles.slice(1).map(({ id, key }) => {
        const { clue } = view(id);
        assert.equal(clue.key, key);
        assert.deepEqual(view(id), { roles: view().roles, clue });
        assert.equal(act(id, { kind: 'ready' }), undefined);
        return clue;
      });
      assert.ok(view().roles.slice(1).every(r => r.ready));
      let answer, wrong;
      if (type === 'interrupt') {
        const value = reports.map(r => r.value);
        answer = { value };
        wrong = { value: [value[0] === 'WEST' ? 'EAST' : 'WEST', ...value.slice(1)] };
      } else {
        const matches = skip => options.filter(option => reports.every(({ key, value }, i) =>
          i === skip || (type === 'sniper' ? option[key] : option.split('-')[i]) === value));
        assert.equal(matches().length, 1);
        reports.forEach((_, i) => assert.ok(matches(i).length >= 2));
        const [correct] = matches();
        const payload = option => type === 'sniper' ? { x: option.x, y: option.y } : { value: option };
        answer = payload(correct);
        wrong = payload(options.find(option => option !== correct));
      }
      const submit = data => act(e.operator, { kind: 'submit', ...data });
      assert.throws(() => act(e.reader, { kind: 'submit', ...answer }));
      assert.throws(() => submit({ x: NaN, y: 0, value: [] }));
      assert.equal(submit(wrong), false);
      clearPuzzle(e, e.reader);
      assert.throws(() => submit(answer), /Wait/);
      assert.ok(view().roles.slice(2).every(r => r.ready));
      act(e.reader, { kind: 'ready' });
      assert.equal(submit(answer), true);
      clearPuzzle(e);
      assert.ok(view().roles.every(r => !r.ready));
      assert.throws(() => submit(answer), /Wait/);
    });
  }
}
