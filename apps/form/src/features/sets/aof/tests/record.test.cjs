// The promises every version leans on: no set is lost or repeated, and no screen claims more than is true.
// Run from apps/form: node --test src/features/sets/aof/tests/record.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join: path } = require('node:path');
const ts = require('typescript');

const folder = path(__dirname, '..'), mod = { exports: {} };
new Function('module', 'exports', ts.transpileModule(readFileSync(path(folder, 'model.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText)(mod, mod.exports);
const { arrive, byExercise, done, hurts, join, logSet, narrow, nextTry, ownReply, PLAN, settle, waiting, whereWords, wide, widen, writeSet } = mod.exports;

test('losing signal in the middle neither drops nor repeats a set', () => {
  let sets = [];
  PLAN.forEach((slot, i) => { sets = logSet(sets, slot, slot, i < 2); });
  sets = logSet(sets, PLAN[4], { weight: 60, reps: 9 }, false); // the same set, logged again as a correction
  assert.equal(sets.length, 9);
  assert.equal(whereWords(sets), '2 in your account, 7 on this phone');
  const once = arrive(sets, sets.slice(0, 5).map((s) => s.id));
  assert.equal(waiting(once).length, 4);
  assert.deepEqual(arrive(arrive(once)), arrive(once));
  assert.equal(new Set(arrive(once).map((s) => s.id)).size, 9);
  assert.equal(sets.find((s) => s.id === PLAN[4].id).reps, 9);
});

test('two devices: a match counts once, an extra is kept, a difference waits for the person', () => {
  const mine = done(8, 0), theirs = done(9, 9, { [PLAN[2].id]: { reps: 9 } }).map((s) => ({ ...s, device: 'watch' }));
  const both = join(mine, theirs);
  assert.deepEqual([both.sets.length, both.once, both.added, both.clashes.length], [9, 7, 1, 1]);
  const after = settle(both.sets, both.clashes[0], 9, false);
  assert.equal(after.length, 9);
  assert.equal(after.find((s) => s.id === PLAN[2].id).reps, 9);
});

test('a starting range closes with answers, opens only downward with time away, and stays on a plate step', () => {
  const start = { low: 45, high: 95 }, a = narrow(start, nextTry(start), 'easy'), b = narrow(a, nextTry(a), 'right');
  assert.ok(wide(a) < wide(start) && wide(b) <= 10);
  const away = widen(b, 7);
  assert.ok(away.low < b.low && away.high === b.high && nextTry(away) % 5 === 0);
});

test('a set is kept under the exercise actually done, and writing it again never repeats it', () => {
  let sets = writeSet([], PLAN[0].id, 1, { did: 'Back squat', weight: 95, reps: 8 });
  sets = writeSet(sets, PLAN[1].id, 2, { did: 'Goblet squat', weight: 50, reps: 8 });
  sets = writeSet(sets, PLAN[1].id, 2, { did: 'Goblet squat', weight: 50, reps: 9 });
  assert.deepEqual(byExercise(sets).map((x) => [x.did, x.sets.map((s) => s.reps)]), [['Back squat', [8]], ['Goblet squat', [9]]]);
  assert.ok(sets.every((s) => s.where === 'phone'));
});

test('a typed question about pain leads to seeing someone, and nothing else is treated as pain', () => {
  for (const said of ['My knee hurts', 'chest feels tight', 'Lower back pain', 'My shoulder aches']) assert.match(ownReply(said), /see a doctor/, said);
  for (const said of ['Can I use a machine?', 'Each arm alone?', 'Is spain far?']) assert.equal(hurts(said), false, said);
});

test('no screen says saved, shouts, or shows a code', () => {
  for (const file of readdirSync(folder).filter((name) => /^v\d+\.tsx$|^model\.ts$/.test(name))) {
    const code = readFileSync(path(folder, file), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const words = [...code.matchAll(/'([^'\n]*)'|`([^`]*)`|>([^<>{}\n]+)</g)].map((m) => m[1] ?? m[2] ?? m[3]).join('\n');
    assert.doesNotMatch(words, /\bsaved\b|[a-z]!|\berror\b|\boops\b|\bsync/i, file);
  }
});
