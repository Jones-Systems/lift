const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

const code = ts.transpileModule(readFileSync(join(__dirname, '../model.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', code)(mod, mod.exports);
const { START, MOVES, OPENINGS, cueOf, loggedSets, openAt, reduce, restLeft, setOf } = mod.exports;
const run = (state, ...actions) => actions.reduce((s, a) => reduce(s, typeof a === 'string' ? { type: a } : a), state);
const log = (now = 0) => ({ type: 'log', now });

test('taps bring set up, lower, press and finish, and never log', () => {
  let s = run(START, 'start');
  const seen = [s.step];
  for (let i = 0; i < 6; i += 1) { s = run(s, 'next'); seen.push(s.step); }
  assert.deepEqual(seen, ['setup', 'lower', 'press', 'finish', 'finish', 'finish', 'finish']);
  assert.equal(loggedSets(s), 0);
});

test('logging the planned numbers rests, goes on to every set and ends the workout', () => {
  let s = run(START, 'start');
  const total = MOVES.reduce((n, m) => n + m.sets, 0);
  for (let i = 1; i <= total; i += 1) {
    s = run(s, 'next', 'next', 'next', log());
    assert.equal(loggedSets(s), i);
    assert.equal(s.screen, i < total ? 'rest' : 'done');
    s = run(s, 'next');
  }
  assert.equal(s.screen, 'done');
});

test('undo returns to the end of that set with its numbers', () => {
  const s = run(START, 'start', { type: 'edit', field: 'reps', by: -1 }, log(), 'undo');
  assert.equal(s.screen, 'set'); assert.equal(s.step, 'finish'); assert.deepEqual(s.at, { move: 0, set: 0 });
  assert.deepEqual(setOf(s), { reps: 7, weight: 95, logged: false });
});

test('a new weight carries to the sets still to come, never to logged ones, and can be put back', () => {
  const s = run(START, 'start', log(), 'next', 'openNumbers', { type: 'edit', field: 'weight', by: 1 });
  assert.deepEqual(s.sets[0].map((x) => x.weight), [95, 100, 100]);
  assert.deepEqual(run(s, 'putBack').sets[0].map((x) => x.weight), [95, 95, 95]);
  const body = run({ ...START, at: { move: 2, set: 0 } }, 'start', { type: 'edit', field: 'weight', by: 1 });
  assert.equal(setOf(body).weight, null);
});

test('a swapped cue stays for the next set', () => {
  const s = run(START, 'start', 'next', 'swapCue'), chosen = cueOf(s);
  assert.equal(chosen, MOVES[0].cues.lower[1]);
  assert.equal(cueOf(run(s, log(), 'next', 'next')), chosen);
});

test('hands-free waits for a tap before every set, and an interruption holds the cue', () => {
  let s = run(START, 'handsFree', 'start');
  assert.equal(s.running, false);
  s = run(s, 'next'); assert.equal(s.step, 'setup'); assert.equal(s.running, true);
  s = run(s, 'next'); assert.equal(s.step, 'lower');
  s = run(s, 'interrupted'); assert.equal(s.running, false);
  s = run(s, 'next'); assert.equal(s.step, 'lower'); assert.equal(s.running, true);
  s = run(s, log(), 'next'); assert.equal(s.step, 'setup'); assert.equal(s.running, false);
});

test('rest follows the clock, can be longer, and ends on the next set', () => {
  const s = run(START, 'start', log(1000));
  assert.equal(restLeft(s, 1000), 90);
  assert.equal(run(s, { type: 'restOver', now: 50_000 }).screen, 'rest');
  assert.equal(restLeft(run(s, { type: 'moreRest', now: 1000 }), 1000), 120);
  assert.equal(run(s, { type: 'restOver', now: 91_000 }).screen, 'set');
});

test('every address opens its state', () => {
  const at = Object.fromEntries(OPENINGS.map((name) => [name, openAt(name, 0)]));
  for (const step of ['setup', 'lower', 'press', 'finish']) assert.equal(at[step].step, step);
  assert.equal(at.plan.screen, 'plan'); assert.equal(at.rest.screen, 'rest'); assert.equal(at.done.screen, 'done'); assert.equal(at.stopped.screen, 'stopped');
  assert.equal(at.numbers.panel, 'numbers'); assert.equal(at.stop.panel, 'stop'); assert.deepEqual(at['next-move'].at, { move: 1, set: 0 });
  assert.equal(openAt('unknown', 0).screen, 'plan');
});
