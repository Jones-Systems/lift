const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

function load(file) {
  const code = ts.transpileModule(readFileSync(join(__dirname, '..', file), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', code)(mod, mod.exports, () => ({}));
  return mod.exports;
}
const { START, CUES, MOVES, USUAL, clean, cueAt, deal, fit, lasts, learn, paceOf, readable, reduce, repsFor, rounds, tapped, toggleRep } = load('model.ts');
const { versions } = load('versions.ts');
const run = (state, ...actions) => actions.reduce((s, a) => reduce(s, typeof a === 'string' ? { type: a } : a), state);

test('nothing is read until it is turned on, and turning it on survives an undo', () => {
  assert.equal(START.on, false);
  const s = run(START, { type: 'pace', move: null, patch: { speed: 0.8 } }, { type: 'on', on: true }, 'undo');
  assert.equal(s.on, true);
  assert.deepEqual(s.all, USUAL);
});

test('one exercise can differ, go back to the usual, or lend its way to all', () => {
  const s = run(START, { type: 'pace', move: 'back-squat', patch: { speed: 0.8, wait: 9 } });
  assert.equal(paceOf(s, 'back-squat').wait, 9);
  assert.deepEqual(paceOf(s, 'bench-press'), USUAL);
  assert.deepEqual(paceOf(run(s, { type: 'same', move: 'back-squat' }), 'back-squat'), USUAL);
  const spread = run(s, { type: 'spread', move: 'back-squat' });
  assert.equal(paceOf(spread, 'bench-press').speed, 0.8);
  assert.deepEqual(spread.own, {});
  assert.deepEqual(run(spread, 'undo').own, s.own);
});

test('a pace stays inside its limits', () => {
  assert.deepEqual(clean({ speed: 9, wait: -4, times: 99 }), { speed: 1.4, wait: 1, times: 5 });
});

test('cues are read round by round in the chosen order, own cues included, and left-out ones are skipped', () => {
  const s = run(START, { type: 'add', move: 'bench-press', text: '  Chin tucked ' }, { type: 'cue', move: 'bench-press', id: 'b2', patch: { on: false } }, { type: 'shift', move: 'bench-press', id: 'b3', by: -1 });
  const said = rounds(readable(s, 'bench-press'), { speed: 1, wait: 2, times: 2 }).map((i) => i.text);
  const once = ['Shoulders back and down', 'Left wrist straight', 'Chin tucked'];
  assert.deepEqual(said, [...once, ...once]);
  assert.equal(run(s, { type: 'add', move: 'bench-press', text: '   ' }), s);
});

test('logging keeps going through every set, and Undo brings the set back with its numbers', () => {
  let s = run(START, 'go', { type: 'step', field: 'reps', by: -1 }, 'log');
  assert.equal(s.set, 2);
  assert.equal(s.log[0].reps, 9);
  const changed = run(s, { type: 'pace', move: null, patch: { speed: 0.8 } }, { type: 'step', field: 'kg', by: 1 }), back = run(changed, 'unlog');
  assert.deepEqual([back.stage, back.set, back.reps, back.kg, back.log.length], ['going', 1, 9, 40, 0]);
  assert.equal(back.all.speed, 0.8, 'taking a set back leaves the cues as they are now');
  const kept = run(changed, 'undo');
  assert.deepEqual([kept.all.speed, kept.kg, kept.log.length], [1, 42.5, 1], 'taking a cue change back leaves the set as it is');
  assert.equal(run(s, 'go').logged, null);
  for (let i = 1; i < MOVES.reduce((n, m) => n + m.sets, 0); i += 1) s = run(s, 'go', 'log');
  assert.equal(s.stage, 'over');
});

test('cues that run past the set are cut back without speeding up the voice', () => {
  const long = { speed: 0.7, wait: 9, times: 4 }, cues = CUES['back-squat'], cut = fit(cues, long, 40);
  assert.ok(lasts(rounds(cues, long)) > 40_000);
  assert.ok(lasts(rounds(cues, cut)) <= 40_000);
  assert.equal(cut.speed, long.speed);
});

test('three even taps give a pace, uneven ones ask again', () => {
  assert.equal(tapped([0, 3000]), null);
  assert.deepEqual(tapped([0, 3600, 7200]), { seconds: 3.6, steady: true });
  assert.equal(tapped([0, 900, 7200]).steady, false);
  assert.equal(tapped([0, 200, 400]).steady, false);
});

test('a rep holds one cue: placing another hands it over, placing it again empties it', () => {
  const plan = deal(CUES['bench-press'], repsFor('ends', 10));
  assert.deepEqual([1, 2, 3, 9, 10].map((r) => cueAt(plan, r)), ['b1', 'b2', null, 'b3', 'b1']);
  const moved = toggleRep(plan, 'b3', 1);
  assert.equal(cueAt(moved, 1), 'b3');
  assert.equal(cueAt(toggleRep(moved, 'b3', 1), 1), null);
});

test('two skips make a cue quiet, asking again brings one to the front, one skip changes nothing', () => {
  const cues = CUES['back-squat'], none = learn(cues, { s1: { skipped: 1, again: 0 } });
  assert.deepEqual(none.cues, cues);
  const { cues: next, quiet, first } = learn(cues, { s1: { skipped: 2, again: 0 }, s3: { skipped: 0, again: 1 } });
  assert.deepEqual(quiet.map((c) => c.id), ['s1']);
  assert.equal(first.id, 's3');
  assert.deepEqual(next.map((c) => [c.id, c.on]), [['s3', true], ['s1', false], ['s2', true], ['s4', true]]);
});

test('there are ten different takes in the agreed styles', () => {
  assert.deepEqual(versions.map((v) => v.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(versions.map((v) => v.look), [...Array(4).fill('standard'), ...Array(3).fill('refined'), ...Array(3).fill('clinical')]);
  assert.equal(new Set(versions.map((v) => v.idea)).size, 10);
  for (const v of versions) assert.ok(v.states.includes('later') && v.states.includes('out') && v.states.includes('silent'), v.title);
});
