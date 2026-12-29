const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

// The rules of the flow are plain TypeScript, compiled here in memory.
const loaded = new Map();
function load(name) {
  if (loaded.has(name)) return loaded.get(name).exports;
  const mod = { exports: {} }; loaded.set(name, mod);
  const code = ts.transpileModule(readFileSync(join(__dirname, '..', `${name}.ts`), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', code)((path) => load(path.replace('./', '')), mod, mod.exports);
  return mod.exports;
}
const { openState, reduce, restLeft, screenName, STATES } = load('model');
const { PLAN, totalSets } = load('plan');
const NOW = 1_000_000;
const go = (state, ...actions) => actions.reduce(reduce, state);

test('two full reps hand over to the cues, and later sets of the movement open on them', () => {
  let s = openState(null, NOW);
  assert.equal(s.view, 'movement');
  s = go(s, { type: 'rep-shown', reps: 1 });
  assert.equal(s.view, 'movement');
  s = go(s, { type: 'rep-shown', reps: 2 });
  assert.equal(s.view, 'words');
  s = go(s, { type: 'step', field: 'kg', by: 1 }, { type: 'log', now: NOW });
  assert.deepEqual(s.logged, [{ move: 0, set: 1, reps: 8, kg: 42.5 }]);
  assert.equal(restLeft(s, NOW), PLAN[0].rest);
  s = go(s, { type: 'start-set' });
  assert.deepEqual([s.at.set, s.view, s.draft.kg], [2, 'words', 42.5]);
  // The first set of the next movement is new again, so it plays first.
  s = go(s, { type: 'log', now: NOW }, { type: 'start-set' }, { type: 'log', now: NOW }, { type: 'start-set' });
  assert.deepEqual([s.at, s.view, s.intro], [{ move: 1, set: 1 }, 'movement', true]);
});

test('a movement someone opened, held or turned never steps aside by itself', () => {
  const start = openState(null, NOW), seen = { type: 'rep-shown', reps: 5 };
  assert.equal(go(start, { type: 'show-cues' }, { type: 'show-movement' }, seen).view, 'movement');
  assert.equal(go(start, { type: 'play', on: false }, { type: 'play', on: true }, seen).view, 'movement');
  assert.equal(go(start, { type: 'took-over' }, seen).view, 'movement');
  assert.equal(go(start, { type: 'took-over' }, { type: 'show-cues' }).view, 'words');
});

test('changing views never touches the numbers being entered', () => {
  const s = go(openState(null, NOW), { type: 'step', field: 'reps', by: -1 }, { type: 'show-cues' }, { type: 'cue', index: 2 }, { type: 'show-movement' }, { type: 'show-cues' });
  assert.deepEqual(s.draft, { reps: 7, kg: 40 });
});

test('undo brings the set back, and a corrected set can be put right again', () => {
  const rest = openState('rest', NOW);
  assert.deepEqual([go(rest, { type: 'undo' }).phase, go(rest, { type: 'undo' }).logged.length], ['set', 0]);
  let s = go(openState('later-set', NOW), { type: 'step', field: 'reps', by: 1 }, { type: 'fix', place: { move: 0, set: 1 } }, { type: 'step', field: 'reps', by: -1 }, { type: 'save-fix' });
  assert.deepEqual([s.logged[0].reps, s.draft.reps, s.at.set], [7, 9, 2]);
  s = go(s, { type: 'undo' });
  assert.deepEqual([s.logged[0].reps, s.draft.reps], [8, 9]);
});

test('an interruption stops the rest clock and keeps the place', () => {
  const left = go(openState('rest', NOW), { type: 'leave', now: NOW + 10_000 });
  assert.equal(restLeft(left, NOW + 500_000), PLAN[0].rest - 10);
  const back = go(left, { type: 'stay', now: NOW + 500_000 });
  assert.equal(restLeft(back, NOW + 500_000), PLAN[0].rest - 10);
  assert.deepEqual(go(left, { type: 'finish' }, { type: 'reopen' }, { type: 'stay', now: NOW + 500_000 }).at, back.at);
});

test('every named state opens on its own screen', () => {
  const names = STATES.map((name) => screenName(openState(name, NOW)));
  assert.deepEqual(names, ['Watch the movement', 'Cues', 'Cue, opened', 'Movement, large', 'Rest', 'Cues', 'Watch the movement', 'Change a logged set', 'Paused', 'Finished']);
  assert.equal(openState('finished', NOW).logged.length, totalSets);
});
