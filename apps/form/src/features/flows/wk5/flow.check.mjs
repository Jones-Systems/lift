// The flow's main path and the ways back, on the rules alone. Run from apps/form: node src/features/flows/wk5/flow.check.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { doneWords, itemOf, nextOf, reduce, restLeft, SCENES, sceneOf, setsDone, setsLeft, START } from './model.ts';

const NOW = 1_000_000, log = { type: 'log', now: NOW };
const run = (state, ...actions) => actions.reduce(reduce, state);

test('nothing starts by itself, and looking is not starting', () => {
  const looked = run(START, { type: 'open', id: 'bench-press' }, log);
  assert.equal(looked.phase, 'plan');
  assert.equal(setsDone(looked), 0);
});

test('a normal run goes down the list and ends with every set done', () => {
  let s = run(START, { type: 'start' }); const order = [s.open], all = setsLeft(s);
  for (let i = 0; i < all; i += 1) { s = reduce(s, log); if (s.open && s.open !== order.at(-1)) order.push(s.open); }
  assert.deepEqual(order, ['back-squat', 'bench-press', 'bent-over-row', 'reverse-lunge', 'calf-raise']);
  assert.equal(setsLeft(s), 0); assert.equal(s.open, null); assert.equal(s.rest, null);
  assert.equal(reduce(s, { type: 'save' }).phase, 'saved');
});

test('an exercise passed over keeps its sets and comes round again', () => {
  const s = run(START, { type: 'start' }, log, { type: 'open', id: 'bent-over-row' }, log, log, log);
  assert.equal(itemOf(s, 'back-squat').logged.length, 1);
  assert.equal(s.open, 'back-squat');
  assert.equal(nextOf(s), 'back-squat');
});

test('undo puts back only what it names, and keeps work done since', () => {
  const finished = run(START, { type: 'start' }, log, log, log, { type: 'step', field: 'kg', by: 1 }), back = reduce(finished, { type: 'undo' });
  assert.equal(back.open, 'back-squat'); assert.equal(itemOf(back, 'back-squat').logged.length, 2);
  assert.equal(itemOf(back, 'bench-press').draft.kg, 32.5);
  const moved = run(START, { type: 'start' }, { type: 'later' });
  assert.equal(moved.items.at(-1).id, 'back-squat'); assert.equal(moved.open, 'bench-press');
  assert.deepEqual(reduce(moved, { type: 'undo' }).items.map((x) => x.id), START.items.map((x) => x.id));
});

test('a logged set can be changed or removed, and a cancelled change leaves it alone', () => {
  const s = run(START, { type: 'start' }, log, { type: 'edit', set: 0 }, { type: 'step', field: 'reps', by: -1 });
  assert.equal(itemOf(reduce(s, { type: 'edit-cancel' }), 'back-squat').logged[0].reps, 8);
  assert.equal(doneWords(itemOf(reduce(s, { type: 'edit-save' }), 'back-squat')), '7 at 40 kg');
  assert.equal(itemOf(reduce(s, { type: 'edit-remove' }), 'back-squat').logged.length, 0);
});

test('a rest is a time of day, so an interruption cannot stretch it', () => {
  const { rest } = run(START, { type: 'start' }, log);
  assert.equal(restLeft(rest, NOW + 30_000), 60); assert.equal(restLeft(rest, NOW + 600_000), 0);
});

test('every named scene opens', () => { for (const name of SCENES) assert.ok(sceneOf(name, NOW).items.length === 5, name); });
