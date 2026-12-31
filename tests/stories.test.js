import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStory } from '../server/stories.js';
import stories from '../src/locales/stories.js';
import { makeTranslator } from '../src/translate.js';

function mission(events, obstacleId = 'radio') {
  return {
    now: () => 50000, missionIndex: 1, speed: 0.1,
    players: ['a', 'b', 'c'].map(id => ({ id, token: 'secret', clues: ['secret'] })),
    outcomes: [{ mission: 1, id: obstacleId, success: true }],
    playtest: { events: events.map(e => ({ phase: 'NIGHT_ACTION', at: 100, missionIndex: 1, eventId: 'one', obstacleId, ...e })) },
  };
}
const start = { type: 'encounter_started', operator: 'a', reader: 'b', verifier: 'c', title: 'secret' };
const answer = { type: 'answer_checked', playerId: 'a', correct: true };
const finish = { type: 'encounter_resolved', success: true, cause: 'completed', reason: 'secret' };

test('credits confirmed recovery and lookout, never exposing answers or private assignments', () => {
  const game = mission([start, { type: 'lookout_completed', participants: ['b'] }, { ...answer, correct: false }, answer, finish]);
  assert.deepEqual(buildStory(game), [
    { kind: 'recovery', playerId: 'a', obstacleId: 'radio' },
    { kind: 'lookout', playerId: 'b', obstacleId: 'radio' },
  ]);
  game.outcomes[0].mission = 0;
  assert.deepEqual(buildStory(game), []);
});

test('uses only normalized time, even across pauses and at drill speed', () => {
  for (const remainingMs of [undefined, null, -1, 0, 999, 1000, 1001, 9000]) {
    const game = mission([start, { type: 'game_paused' }, { type: 'game_resumed', pausedMs: 45000 },
      { ...answer, at: 46000 }, { ...finish, at: 46000, remainingMs }]);
    assert.equal(!!buildStory(game)[0].lastSecond, [0, 999, 1000].includes(remainingMs));
  }
});

test('the final hold clock belongs to the squad, not the wire operator', () => {
  const game = mission([{ ...start, encounterType: 'wire' }, answer, { type: 'detonation_started' }, { ...finish, remainingMs: 300 }], 'objective');
  assert.deepEqual(buildStory(game), [
    { kind: 'detonation', obstacleId: 'objective', lastSecond: true },
    { kind: 'wire', playerId: 'a', obstacleId: 'objective' },
  ]);
  game.playtest.events.at(-1).success = false;
  assert.deepEqual(buildStory(game), []);
});

test('only successful bypasses credit the actual flare carrier, never an earlier attempt or operator', () => {
  const flare = { type: 'action_submitted', kind: 'flare', playerId: 'b' };
  const game = mission([start, { ...answer, correct: false }, flare, { ...flare, playerId: 'c' }, { ...finish, cause: 'flare' }]);
  assert.deepEqual(buildStory(game), [{ kind: 'flare', playerId: 'c', obstacleId: 'radio' }]);
  game.playtest.events.at(-1).cause = 'completed';
  assert.deepEqual(buildStory(game), []);
});

test('only current, confirmed treatment and successful mission two diversion are named', () => {
  const treatment = { type: 'medkit_used', playerId: 'b', targetId: 'a', eventId: null };
  const game = mission([treatment, { ...treatment, phase: 'TRAINING' }, { ...treatment, targetId: 'missing' },
    { ...treatment, at: 50001 }, { ...treatment, missionIndex: 0 }, { ...treatment, type: 'action_submitted' }]);
  game.diversionResult = { success: true, playerId: 'c', bonus: 150 };
  const medic = { kind: 'medic', playerId: 'b', targetId: 'a' };
  assert.deepEqual(buildStory(game), [{ kind: 'hero', playerId: 'c' }, medic]);
  game.diversionResult.success = false;
  assert.deepEqual(buildStory(game), [medic]);
  game.diversionResult.success = true;
  game.missionIndex = 0;
  assert.deepEqual(buildStory(game), [medic]);
});

test('all story translations preserve fields and literal player names', () => {
  const slots = text => [...text.matchAll(/\{\w+\}/g)].map(m => m[0]).sort();
  for (const locale of ['en', 'de', 'es', 'bs']) {
    const t = makeTranslator(locale, stories);
    for (const key of Object.keys(stories.de)) {
      const text = t(key);
      if (locale !== 'en') assert.notEqual(text, key);
      assert.deepEqual(slots(text), slots(key));
    }
    assert.ok(t('{name} treated {target} in the field.', { name: 'First aid', target: 'Ada' }).includes('First aid'));
  }
});
