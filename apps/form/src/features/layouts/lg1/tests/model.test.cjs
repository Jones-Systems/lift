const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

const code = ts.transpileModule(readFileSync(join(__dirname, '../model.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', code)(mod, mod.exports);
const { OPENINGS, START, ahead, openAt, plates, readSet, reduce, restLeft, suggest, volume } = mod.exports;
const run = (state, ...actions) => actions.reduce((s, a) => reduce(s, typeof a === 'string' ? { type: a, now: 0 } : a), state);

test('the whole path runs from today to done, and only the buttons move it on', () => {
  assert.equal(run(START, 'begin').phase, 'today');
  let s = run(START, 'start'); const seen = [s.phase];
  for (let i = 0; i < 40 && s.phase !== 'done'; i += 1) { s = run(s, { ready: 'begin', work: 'log', rest: 'next' }[s.phase]); if (s.phase !== seen[seen.length - 1]) seen.push(s.phase); }
  assert.equal(s.phase, 'done');
  assert.equal(s.logged.length, 7);
  assert.equal(volume(s.logged), 3 * 6 * 155 + 2 * 8 * 65 + 2 * 10 * 95);
  // A new movement is set up before its first set; the sets inside a movement follow each other.
  assert.deepEqual(seen.slice(0, 9), ['ready', 'work', 'rest', 'work', 'rest', 'work', 'rest', 'ready', 'work']);
});
test('undo goes back to the set, with its numbers', () => {
  const working = run(START, 'start', 'begin', { type: 'step', field: 'weight', by: 1 }), rested = run(working, 'log');
  assert.equal(rested.phase, 'rest'); assert.equal(rested.weight, 160);
  const back = run(rested, { type: 'undo' });
  assert.deepEqual([back.phase, back.weight, back.logged.length], ['work', 160, 0]);
  assert.equal(run(run(working, 'finish'), { type: 'undo' }).phase, 'work');
});
test('tapped reps fill in the number to log', () => {
  const s = run(START, 'start', 'begin', { type: 'count', by: 1 }, { type: 'count', by: 1 }, { type: 'count', by: -1 });
  assert.deepEqual([s.count, s.reps], [1, 1]);
  assert.equal(run(s, { type: 'count', by: -1 }).reps, 6);
});
test('reps left suggest the next weight only within the same movement', () => {
  const s = run(START, 'start', 'begin', 'log');
  assert.equal(suggest(s), null);
  assert.deepEqual([0, 1, 2, 3].map((value) => suggest(run(s, { type: 'left', value }))), [150, 155, 155, 160]);
  assert.equal(suggest(run(s, 'next', 'log', 'next', 'log', { type: 'left', value: 3 })), null);
});
test('finishing sooner shortens what is ahead and can be undone', () => {
  const s = run(START, 'start'), sooner = run(s, { type: 'shorten', how: 'rests' }), fewer = run(s, { type: 'shorten', how: 'set' });
  assert.equal(ahead(s, 0) - ahead(sooner, 0), 6 * 30);
  assert.ok(ahead(fewer, 0) < ahead(s, 0)); assert.equal(fewer.plan.length, 6);
  assert.equal(run(fewer, { type: 'undo' }).plan.length, 7);
});
test('plates, typed sets and every opening', () => {
  assert.deepEqual([plates(155), plates(65), plates(95), plates(45)], [[45, 10], [10], [25], []]);
  assert.deepEqual([readSet('5 at 150'), readSet('5x150'), readSet('7'), readSet('160 lb'), readSet('hello')], [{ reps: 5, weight: 150 }, { reps: 5, weight: 150 }, { reps: 7 }, { weight: 160 }, null]);
  const phases = OPENINGS.map((name) => openAt(name, 1e9).phase);
  assert.deepEqual(phases, ['today', 'ready', 'work', 'rest', 'rest', 'rest', 'done']);
  assert.equal(Math.round(restLeft(openAt('rest', 1e9), 1e9)), 92);
});
