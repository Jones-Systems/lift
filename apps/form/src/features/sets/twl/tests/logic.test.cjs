const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

// The logic has no imports, so compiling it in memory is all it needs.
const mod = { exports: {} };
new Function('module', 'exports', ts.transpileModule(readFileSync(join(__dirname, '..', 'logic.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText)(mod, mod.exports);
const { act, newState, openingState, STATES } = mod.exports;
const run = (s, ...actions) => actions.reduce(act, s);
const did = (track, id) => track.rows.find((r) => r.id === id).did;

test('a workout never starts by itself, and a rest never starts the next set', () => {
  assert.equal(act(newState(), { t: 'tick' }).watch.phase, 'ready');
  const rested = run(newState(), { t: 'start' }, { t: 'log', side: 'watch' }, ...Array.from({ length: 200 }, () => ({ t: 'tick' })));
  assert.equal(rested.watch.phase, 'over');
  assert.equal(rested.watch.at, 1);
});

test('out of touch, each side keeps its own sets and nothing is lost when they meet', () => {
  const s = run(newState(), { t: 'start' }, { t: 'part' }, { t: 'log', side: 'watch', did: { reps: 8, load: 50 } }, { t: 'go', side: 'watch' }, { t: 'log', side: 'watch' });
  assert.equal(did(s.phone, '0-1'), undefined);
  const met = act(s, { t: 'meet' });
  assert.deepEqual(did(met.phone, '0-1'), { reps: 8, load: 50 });
  assert.deepEqual(met.joined, ['0-1', '0-2']);
  assert.equal(met.clash, null);
  assert.equal(met.watch, met.phone);
});

test('only a set changed on both sides is asked about; the watch stands until the other is picked', () => {
  const met = run(newState(), { t: 'start' }, { t: 'log', side: 'watch' }, { t: 'part' }, { t: 'fix', side: 'phone', id: '0-1', did: { reps: 7, load: 50 } }, { t: 'log', side: 'watch' }, { t: 'log', side: 'phone', did: { reps: 9, load: 50 } }, { t: 'meet' });
  assert.deepEqual(did(met.watch, '0-1'), { reps: 7, load: 50 }, 'a fix made on one side only is simply taken');
  assert.equal(met.clash.id, '0-2');
  assert.equal(did(met.watch, '0-2').reps, 10);
  const picked = act(met, { t: 'pick', which: 'phone' });
  assert.equal(did(picked.phone, '0-2').reps, 9);
  assert.equal(did(act(picked, { t: 'undo' }).phone, '0-2').reps, 10);
});

test('an earlier set can be put right, a changed weight carries on, and undo gives both back', () => {
  const s = run(newState(), { t: 'start' }, { t: 'nudge', side: 'watch', field: 'load', by: 1 }, { t: 'log', side: 'watch' });
  assert.equal(s.watch.draft.load, 55, 'the next set starts from the weight just used');
  const fixed = act(s, { t: 'fix', side: 'watch', id: '0-1', did: { reps: 9, load: 45 } });
  assert.equal(fixed.watch.draft.load, 45);
  assert.deepEqual(fixed.watch.rows[0].was, { reps: 10, load: 55 });
  assert.deepEqual(did(act(fixed, { t: 'undo' }).watch, '0-1'), { reps: 10, load: 55 });
});

test('every named state opens', () => {
  for (const name of STATES) assert.ok(openingState(name).watch.rows.length === 11, name);
  assert.equal(openingState('again').clash.phone.reps, 9);
  assert.equal(openingState('done').watch.phase, 'done');
});

test('undoing a corrected set keeps the rest running where it is', () => {
  const s = run(newState(), { t: 'start' }, { t: 'log', side: 'watch' }, { t: 'fix', side: 'watch', id: '0-1', did: { reps: 9, load: 50 } }, { t: 'tick' }, { t: 'tick' });
  const back = act(s, { t: 'undo' });
  assert.deepEqual(did(back.watch, '0-1'), { reps: 10, load: 50 });
  assert.equal(back.watch.left, s.watch.left);
  assert.equal(back.watch, back.phone);
});

test('confirming the last watch answer preserves completion and makes a repeat explicit', () => {
  const s = act(openingState('done'), { t: 'clear' });
  const result = mod.exports.completion(s.phone);
  assert.equal(result.title, 'Full body, done');
  assert.equal(result.repeat, 'Start again');
  assert.equal(mod.exports.completion(act(s, { t: 'start' }).phone), null);
});

test('the phone shows the completed workout after the final Island log', () => {
  let s = act(openingState('start'), { t: 'start' });
  for (const row of s.phone.rows) s = act(s, { t: 'log', side: 'phone' });
  assert.equal(mod.exports.completion(s.phone).summary, '11 sets kept');
  assert.equal(mod.exports.completion(act(s, { t: 'undo' }).phone), null);
});
