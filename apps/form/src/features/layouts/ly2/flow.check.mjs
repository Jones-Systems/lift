// The rules all ten versions share. Run with: node --test src/features/layouts/ly2/flow.check.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as m from './model.ts';
import { VERSIONS } from './titles.ts';

const run = (actions, from = m.EMPTY) => actions.reduce(m.reduce, from);
const all = (answers) => run(Object.entries(answers).map(([part, answer]) => ({ type: 'answer', part, answer })));
const EVEN = { shoulders: 'even', hips: 'even', feet: 'even', balance: 'even', head: 'over' };

test('the whole path keeps what was said, chosen and planned', () => {
  const s = run([...m.PARTS.map((p) => ({ type: 'answer', part: p.id, answer: m.SAMPLE[p.id] })), { type: 'go', step: 'practice' }, { type: 'go', step: 'plan' }, { type: 'place', place: 'snack' }, { type: 'weeks', weeks: 6 }, { type: 'go', step: 'saved' }]);
  assert.deepEqual(s.answers, m.SAMPLE);
  assert.deepEqual(m.movesOf(s), ['head', 'blades', 'hip']);
  assert.equal(s.place, 'snack');
  assert.equal(m.laterOf(s.weeks).date, 'Tuesday, April 20');
});

test('there are always two or three exercises to start with, whatever was noticed', () => {
  for (const shoulders of ['left', 'even', 'unsure']) for (const hips of ['right', 'even']) for (const feet of ['left', 'even']) for (const balance of ['left', 'right', 'even']) for (const head of ['over', 'front', 'far', 'unsure']) {
    const n = m.movesOf(all({ shoulders, hips, feet, balance, head })).length;
    assert.ok(n === 2 || n === 3, `${n} exercises`);
  }
});

test('the less steady side gets one more hold, and nobody gets one when both feel alike', () => {
  const right = all({ ...EVEN, balance: 'right' }), left = all({ ...EVEN, balance: 'left' }), same = all(EVEN);
  assert.deepEqual([m.holds(right, 'left'), m.holds(right, 'right')], [4, 3]);
  assert.deepEqual([m.holds(left, 'left'), m.holds(left, 'right')], [3, 4]);
  assert.deepEqual([m.holds(same, 'left'), m.holds(same, 'right')], [3, 3]);
});

test('every change can be taken back where it happened', () => {
  const s = m.sceneOf('practice');
  for (const a of [{ type: 'drop', move: 'hip' }, { type: 'add', move: 'heels' }, { type: 'swap', from: 'head', to: 'heels' }, { type: 'answer', part: 'head', answer: 'over', change: true }]) {
    const after = m.reduce(s, a), back = m.reduce(after, { type: 'undo' });
    assert.ok(after.undo, a.type);
    assert.deepEqual(m.movesOf(back), m.movesOf(s));
    assert.deepEqual(back.answers, s.answers);
    assert.equal(back.undo, null);
  }
});

test('looking at the page on seeing someone leaves everything as it was', () => {
  const s = m.sceneOf('plan'), back = run([{ type: 'see', open: true }, { type: 'see', open: false }], s);
  assert.deepEqual(back, s);
});

test('ten versions, ten names, and words that stay plain', () => {
  assert.equal(VERSIONS.length, 10);
  assert.equal(new Set(VERSIONS.map((v) => v.title)).size, 10);
  const words = JSON.stringify([m.PARTS, m.MOVES, m.PLACES, m.SEE, m.WHY, m.WHY_SHORT, m.EVEN_NOTE, VERSIONS]);
  assert.doesNotMatch(words, /!|posture score|abnormal|imbalance|bad |wrong|correct your|fix your|seniors?|elderly/i);
});
