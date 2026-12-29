const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

const code = ts.transpileModule(readFileSync(join(__dirname, '../model.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', code)(mod, mod.exports);
const { cueOf, minutesLeft, MOVES, movesOf, PLANS, reduce, startIn, STATES } = mod.exports;
const run = (state, ...actions) => actions.reduce((s, a) => reduce(s, typeof a === 'string' ? { type: a } : a), state);
const log = { type: 'log', now: 5 };

test('one tap starts the first set, and every set has its own cue', () => {
  let s = run(startIn('open'), 'begin');
  assert.equal(s.screen, 'work');
  const first = cueOf(s).id;
  s = run(s, log);
  assert.notEqual(cueOf(s).id, first);
  assert.equal(s.restFrom, 5);
});

test('logging the planned numbers goes through every set of every plan and ends', () => {
  for (const plan of Object.keys(PLANS)) {
    let s = run(startIn('open'), { type: 'plan', to: plan }, 'begin');
    const total = movesOf(s).reduce((n, m) => n + m.sets, 0);
    for (let i = 1; i <= total; i += 1) { s = run(s, log); assert.equal(s.logs.length, i); assert.equal(s.screen, i < total ? 'work' : 'done'); }
  }
});

test('Undo brings back the set, its numbers and its cue', () => {
  const before = run(startIn('first'), { type: 'reps', by: -1 }, { type: 'load', by: -1 }, { type: 'pick', cue: 'sq-bar' }), after = run(before, log);
  assert.deepEqual([after.logs[0].reps, after.logs[0].load, after.logs[0].cue], [7, 90, 'sq-bar']);
  assert.equal(after.draft.load, 90, 'the weight of the last set carries on');
  assert.equal(after.picked, null, 'a picked cue is for one set');
  const back = run(after, 'undo');
  assert.deepEqual([back.logs.length, back.draft, back.picked], [0, { reps: 7, load: 90 }, 'sq-bar']);
});

test('changing your mind before starting can be undone, and tomorrow leaves today free', () => {
  const short = run(startIn('change'), { type: 'plan', to: 'short' });
  assert.deepEqual([short.plan, short.choosing, run(short, 'undo').plan], ['short', false, 'full']);
  const later = run(startIn('change'), 'later');
  assert.deepEqual([later.screen, run(later, 'undo').screen], ['later', 'open']);
});

test('a half-done workout continues where it stopped, and starting again can be undone', () => {
  const s = startIn('resume');
  assert.ok(minutesLeft(s) < MOVES['back-squat'].minutes + 21);
  const on = run(s, 'begin');
  assert.deepEqual([on.at, on.logs.length], [{ move: 0, set: 2 }, 2]);
  const again = run(s, 'again');
  assert.deepEqual([again.at.set, again.logs.length, run(again, 'undo').logs.length], [0, 0, 2]);
});

test('every address opens a screen, and numbers stay sensible', () => {
  for (const name of STATES) assert.ok(startIn(name).screen, name);
  assert.equal(startIn('nonsense').screen, 'open');
  let s = startIn('first');
  for (let i = 0; i < 60; i += 1) s = run(s, { type: 'reps', by: -1 }, { type: 'load', by: -1 });
  assert.deepEqual(s.draft, { reps: 0, load: 0 });
  assert.equal(run(startIn('open'), { type: 'load', by: 1 }).draft.load, 100);
});
