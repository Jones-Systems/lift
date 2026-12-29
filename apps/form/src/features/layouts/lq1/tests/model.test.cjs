const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

const code = ts.transpileModule(readFileSync(join(__dirname, '../model.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', code)(mod, mod.exports);
const { START, OPENINGS, clock, doneSets, liftedOf, logsOf, minutesLeft, minutesOf, moveOf, openAt, platesFor, readSet, reduce, restLeft, totalSets } = mod.exports;
const run = (state, ...actions) => actions.reduce((s, a) => reduce(s, typeof a === 'string' ? { type: a } : a), state);
const log = (now = 0) => ({ type: 'log', now });

test('nothing is logged before the workout has been started', () => {
  assert.equal(doneSets(run(START, log())), 0);
  assert.equal(run(START, 'start').stage, 'work');
});

test('logging the planned numbers goes through every set and ends the workout', () => {
  let s = run(START, 'start');
  for (let i = 1; i <= totalSets(START); i += 1) { s = run(s, log()); assert.equal(doneSets(s), i); }
  assert.equal(s.stage, 'done');
  assert.equal(s.rest, null);
  assert.equal(liftedOf(s), 3 * 6 * 135 + 3 * 8 * 95 + 3 * 10 * 75 + 2 * 8 * 20 * 2);
});

test('each logged set brings the next cue, starts a rest and can be undone', () => {
  const before = run(START, 'start', { type: 'reps', reps: 5 }), after = run(before, log(1000));
  assert.equal(after.cue, 1);
  assert.equal(restLeft(after, 1000), 120);
  assert.equal(clock(restLeft(after, 32_000)), '1:29');
  assert.deepEqual(logsOf(after, 'back-squat'), [{ reps: 5, load: 135 }]);
  assert.deepEqual(run(after, 'undo'), before);
});

test('a cue that did not hold comes again in other words, one that did makes room', () => {
  const s = run(START, 'start', log());
  assert.deepEqual([run(s, { type: 'held', held: false })].map((x) => [x.cue, x.other, x.ask]), [[0, true, null]]);
  assert.deepEqual([run(s, { type: 'held', held: true })].map((x) => [x.cue, x.other, x.ask]), [[1, false, null]]);
});

test('changing the plan before starting starts from its first exercise, and undo brings the old plan back', () => {
  const s = run(START, { type: 'panel', panel: 'change' }, { type: 'plan', plan: 'upper' });
  assert.equal(run(s, 'undo').panel, null);
  assert.equal(s.at, 'bench-press');
  assert.equal(s.draft.load, moveOf('bench-press').load);
  assert.ok(minutesOf(s.slots) < minutesOf(START.slots));
  assert.deepEqual(run(s, 'undo'), START);
  assert.equal(run(START, 'later').stage, 'later');
  assert.equal(run(START, 'later', 'today').stage, 'open');
});

test('leaving keeps what was logged and going on starts at the same set', () => {
  const half = openAt('resume', 0);
  assert.equal(half.stage, 'open');
  assert.equal(doneSets(half), 5);
  assert.ok(minutesLeft(half) < minutesOf(half.slots));
  const on = run(half, 'start');
  assert.equal(on.at, 'bench-press');
  assert.equal(logsOf(on, 'bench-press').length, 2);
  assert.equal(doneSets(run(half, 'restart')), 0);
  assert.equal(doneSets(run(half, 'restart', 'undo')), 5);
});

test('an exercise can be done now without losing the ones it passes', () => {
  const s = run(START, 'start', log(), { type: 'first', move: 'bent-over-row' });
  assert.equal(s.at, 'bent-over-row');
  assert.deepEqual(s.slots.map((x) => x.id), ['bent-over-row', 'back-squat', 'bench-press', 'reverse-lunge', 'push-up']);
  assert.equal(totalSets(s), totalSets(START));
  const later = run(s, log(), log(), log());
  assert.equal(later.at, 'back-squat');
  assert.equal(logsOf(later, 'back-squat').length, 1);
});

test('the warm-up steps bring one cue each and never count as sets', () => {
  let s = run(START, 'start');
  for (const done of [1, 2, 3]) { s = run(s, { type: 'warm', done, now: 0 }); assert.equal(s.cue, Math.min(2, done)); }
  assert.equal(doneSets(s), 0);
  assert.equal(s.draft.load, 135);
});

test('plates and typed sets read as a lifter means them', () => {
  assert.deepEqual(platesFor(135), [45]);
  assert.deepEqual(platesFor(115), [25, 10]);
  assert.deepEqual(platesFor(45), []);
  const draft = { reps: 6, load: 135 };
  assert.deepEqual(readSet('5 at 130', draft), { reps: 5, load: 130 });
  assert.deepEqual(readSet('130 x 5', draft), { reps: 5, load: 130 });
  assert.deepEqual(readSet('8 reps', draft), { reps: 8, load: 135 });
  assert.deepEqual(readSet('140', draft), { reps: 6, load: 140 });
  assert.equal(readSet('why?', draft), null);
});

test('closing a finished workout keeps the cue chosen for next time', () => {
  const s = run(openAt('done', 0), { type: 'keep', move: 'back-squat', cue: 2 }, 'close');
  assert.equal(s.stage, 'open');
  assert.equal(s.cue, 2);
  assert.equal(s.undo, null);
});

test('every named state opens', () => {
  for (const name of OPENINGS) assert.ok(openAt(name, 0).stage, name);
  assert.equal(openAt('change', 0).panel, 'change');
  assert.equal(doneSets(openAt('logged', 0)), 1);
  assert.equal(openAt('done', 0).stage, 'done');
});
