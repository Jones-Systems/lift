const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

// The rules are plain TypeScript, compiled here in memory.
const code = ts.transpileModule(readFileSync(join(__dirname, '..', 'model.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} }; new Function('module', 'exports', code)(mod, mod.exports);
const { answer, firstPair, freshWork, isTest, larger, MOVES, pairOf, REST, SCALE, scaleOf, stepForPhone, together, totalSets, USUAL, VERSIONS, work } = mod.exports;
const go = (s, ...types) => types.reduce((at, type) => work(at, typeof type === 'string' ? { type } : type), s);

test('Form never makes words smaller than the phone asks for', () => {
  assert.equal(scaleOf(USUAL, 1), 1);
  assert.equal(scaleOf(USUAL, 1.45), 1.45);
  assert.equal(scaleOf(together(1), 1.45), 1.45);
  assert.equal(scaleOf(together(4), 1), SCALE[4]);
  assert.equal(scaleOf(USUAL, 3), SCALE[4]);
  assert.deepEqual([1, 1.2, 1.94, 3].map(stepForPhone), [0, 1, 4, 4]);
  assert.equal(larger(together(4), 1).size, 4);
  assert.equal(larger(USUAL, -1).size, 0);
});

test('a logged set rests, and Undo brings back exactly what was logged', () => {
  const s = go(freshWork(), { type: 'weight', by: 1 }, { type: 'reps', by: -1 }, 'log');
  assert.deepEqual([s.phase, s.set, s.rest, s.log.length], ['rest', 2, REST, 1]);
  const back = go(s, 'tick', 'undo');
  assert.deepEqual([back.phase, back.set, back.weight, back.reps, back.log.length], ['work', 1, 62.5, 5, 0]);
  assert.equal(go(s, 'log').log.length, 1, 'a second touch while resting logs nothing');
  assert.equal(go(back, 'undo'), back);
});

test('a whole workout can be logged, and stopping asks first and keeps everything', () => {
  let s = freshWork();
  for (const m of MOVES) { for (let i = 0; i < m.sets; i += 1) s = go(s, 'log', 'set'); s = go(s, 'next'); }
  assert.deepEqual([s.phase, s.log.length], ['over', totalSets]);
  const asked = go(freshWork(), 'log', 'ask');
  assert.equal(asked.phase, 'stop');
  assert.equal(go(asked, 'stay').phase, 'rest');
  assert.deepEqual([go(asked, 'stop').phase, go(asked, 'stop').log.length], ['over', 1]);
});

test('comparing two settles every size, and "no difference" keeps the smaller', () => {
  const settle = (want, dark) => { let t = firstPair(USUAL, 0), n = 0; while (isTest(t)) { const [a, b] = pairOf(t); t = answer(t, t.part === 'words' ? (Math.abs(b.size - want) < Math.abs(a.size - want) ? 1 : 0) : t.part === 'ink' && dark ? 1 : null); n += 1; } return { look: t, n }; };
  for (const size of [0, 1, 2, 3, 4]) { const { look, n } = settle(size, true); assert.equal(look.size, size); assert.equal(look.dark, true); assert.ok(n <= 6, `${n} touches`); }
  assert.deepEqual(settle(0, false).look, USUAL);
  assert.equal(VERSIONS.length, 10);
});
