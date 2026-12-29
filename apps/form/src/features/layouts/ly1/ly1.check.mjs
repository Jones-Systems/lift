// The rules every version shares. Run from apps/form: node --test src/features/layouts/ly1/ly1.check.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { againOn, checked, COUNT_IDS, findingOf, LOOKS, MOVES, nextCount, nextLook, reduce, SCENES, sceneOf, SEE, SIDES, START } from './model.ts';
const run = (s, ...actions) => actions.reduce(reduce, s);

test('the whole path can be walked from the first look to the next check', () => {
  let s = START;
  while (nextLook(s)) s = reduce(s, { type: 'look', id: nextLook(s), answer: 'even' });
  while (nextCount(s)) { const c = nextCount(s); s = reduce(s, { type: 'count', ...c, n: c.side === 'R' ? 12 : 30 }); }
  assert.ok(checked(s)); assert.equal(findingOf(s).side, 'R');
  s = run(s, { type: 'step', to: 'moves' }, { type: 'step', to: 'place' }, { type: 'commit' });
  assert.ok(s.added); s = reduce(s, { type: 'recheck' });
  assert.equal(s.round, 2); assert.equal(s.before.stand.R, 12); assert.equal(s.counts.stand.R, null); assert.ok(s.added);
});
test('what the check says follows the numbers, either way round', () => {
  const at = (L, R) => findingOf(run(sceneOf('noticed'), { type: 'count', id: 'stand', side: 'L', n: L }, { type: 'count', id: 'stand', side: 'R', n: R }, { type: 'count', id: 'heel', side: 'L', n: 18 }, { type: 'count', id: 'heel', side: 'R', n: 18 }));
  assert.deepEqual([at(12, 30).key, at(12, 30).side, at(12, 30).gap], ['hip', 'L', 18]); assert.equal(at(30, 12).side, 'R'); assert.equal(at(30, 30).key, 'neck');
});
test('a change of mind comes back whole', () => {
  const s = sceneOf('moves'), swapped = reduce(s, { type: 'swap', from: 'yraise', to: 'chin' });
  assert.ok(swapped.moves.includes('chin')); assert.deepEqual(reduce(swapped, { type: 'undo' }).moves, s.moves);
  const moved = reduce(s, { type: 'place', id: 'snack' }); assert.equal(moved.days.length, 5); assert.equal(reduce(moved, { type: 'undo' }).place, 'warmup');
});
test('an exercise that hurts stops, is not replaced by itself and can come back', () => {
  const s = reduce(sceneOf('done'), { type: 'hurt', id: 'hipstand' });
  assert.deepEqual(s.moves, ['heel', 'yraise']); assert.equal(reduce(s, { type: 'undo' }).moves.length, 3);
});
test('nothing here scores, blames or promises', () => {
  const words = JSON.stringify([LOOKS, MOVES, SEE, findingOf(sceneOf('noticed'))]).toLowerCase();
  for (const no of ['!', 'score', 'bad ', 'poor', 'wrong side', 'fix ', 'cure', 'ugly', 'guarantee', 'pain-free', 'weak side']) assert.ok(!words.includes(no), no);
});
test('every named scene opens', () => { for (const name of SCENES) { const s = sceneOf(name); assert.ok(s.moves.length === 3 && COUNT_IDS.every((c) => SIDES.every((x) => x in s.counts[c])), name); } });

test('the next check is always after today, in both rounds', () => {
  const first = sceneOf('done'), second = reduce(first, { type: 'recheck' });
  assert.equal(againOn(first), 'Tue, Jan 26');
  assert.equal(againOn(second), 'Tue, Feb 23');
  assert.equal(againOn(second, 2), 'Tue, Feb 9');
});
