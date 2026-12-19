// workoutView.ts (D3 §4.2): chips, prefill, typed-entry parsing, rest status, formatting and the recap numbers.
// The module is loaded with the same transpile-and-inject loader as source-model.test.cjs: it may import only
// ./model and ./copy at runtime, so a stray runtime import (react-native, haptics, …) fails these tests loudly.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');

function load(file, imports) {
  const module = { exports: {} };
  const source = ts.transpileModule(readFileSync(resolve(__dirname, '..', file), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  new Function('require', 'module', 'exports', source)((name) => {
    assert.ok(Object.hasOwn(imports, name), `Unexpected runtime import in ${file}: ${name}`);
    return imports[name];
  }, module, module.exports);
  return module.exports;
}

class ApiError extends Error {}
const model = load('model.ts', {
  '../../api/client': { ApiError },
  '../cues/CuesScreen': { normalizeCues: () => { throw new Error('Not used by the workout view'); } },
});
const TC = load('copy.ts', {}).TC;
const view = load('workoutView.ts', { './model': model, './copy': { TC } });

const AT = '2026-11-02T09:00:00.000Z';
const item = (id, exerciseId, setTarget = 3, repMin = 8, repMax = 12, targetKg = 24) => ({ id, exerciseId, setTarget, repMin, repMax, targetKg });
const set = (occurrenceId, setNumber, reps, weightKg, status = 'confirmed') => ({
  id: `${occurrenceId}-s${setNumber}`, occurrenceId, setNumber, reps, weightKg, status, createdAt: AT, updatedAt: AT, revision: 1,
});
const session = (sets = [], items = [item('i1', 'squat'), item('i2', 'hinge', 2, 8, 10, 40)], extra = {}) => ({
  id: 'session-1', revision: 3, status: 'active', planId: 'plan-1', planRevision: 1,
  planSnapshot: { name: 'Lower body A', minutes: 40, items },
  occurrences: items.map((target, position) => ({ id: `o${position + 1}`, itemId: target.id, exerciseId: target.exerciseId, position, target })),
  sets, startedAt: AT, completedAt: null, ...extra,
});
const add = (occurrenceId, setNumber, reps, weightKg, state = 'pending') => ({
  key: `k-${occurrenceId}-${setNumber}`, sentRevision: 3, sentSet: null, wasUnknown: state === 'unknown',
  payload: { kind: 'add', set: { occurrenceId, setNumber, reps, weightKg, status: 'confirmed' } },
  state: state === 'idle' || state === 'pending' ? { status: state } : { status: state, error: { status: 0, code: 'x', message: 'x', effectUnknown: true } },
});
const edit = (setId) => ({
  key: `k-edit-${setId}`, sentRevision: 3, sentSet: null, wasUnknown: false,
  payload: { kind: 'edit', setId, changes: { reps: 9, weightKg: 24, status: 'confirmed' } }, state: { status: 'pending' },
});

/* ---------------- module hygiene ---------------- */

test('the view module imports only ./model and ./copy at runtime', () => {
  const source = ts.transpileModule(readFileSync(resolve(__dirname, '../workoutView.ts'), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const required = [...source.matchAll(/require\("([^"]+)"\)/g)].map((m) => m[1]).sort();
  assert.deepEqual(required, ['./copy', './model']);
});

/* ---------------- chips ---------------- */

test('chip states: an empty active movement starts at the current chip', () => {
  const s = session();
  assert.deepEqual(view.chipStatesFor(s, s.occurrences[0], []), ['current', 'not-started', 'not-started']);
});

test('chip states: only confirmed sets are done, and drafts and voided sets never are', () => {
  const s = session([set('o1', 1, 10, 24), set('o1', 2, 10, 24, 'draft'), set('o1', 3, 10, 24, 'voided')]);
  assert.deepEqual(view.chipStatesFor(s, s.occurrences[0], []), ['done', 'current', 'not-started']);
});

test('chip states: queued adds read pending until acknowledged, and unresolved ones read unknown', () => {
  const s = session([set('o1', 1, 10, 24)]);
  const occ = s.occurrences[0];
  assert.deepEqual(view.chipStatesFor(s, occ, [add('o1', 2, 10, 24, 'pending')]), ['done', 'pending', 'current']);
  assert.deepEqual(view.chipStatesFor(s, occ, [add('o1', 2, 10, 24, 'idle')]), ['done', 'pending', 'current']);
  for (const state of ['unknown', 'conflict', 'failed']) {
    assert.deepEqual(view.chipStatesFor(s, occ, [add('o1', 2, 10, 24, state)]), ['done', 'unknown', 'current'], state);
  }
});

test('chip states: other movements and non-add commands never change this movement', () => {
  const s = session([set('o1', 1, 10, 24)]);
  assert.deepEqual(view.chipStatesFor(s, s.occurrences[0], [add('o2', 1, 8, 40), edit('o1-s1')]), ['done', 'current', 'not-started']);
});

test('chip states: extras past the target extend the row and there is no current chip', () => {
  const sets = [1, 2, 3, 4].map((n) => set('o1', n, 10, 24));
  const s = session(sets);
  assert.deepEqual(view.chipStatesFor(s, s.occurrences[0], []), ['done', 'done', 'done', 'done']);
  assert.deepEqual(view.chipStatesFor(s, s.occurrences[0], [add('o1', 5, 10, 24)]), ['done', 'done', 'done', 'done', 'pending']);
});

test('chip states: a completed session has no current chip, and a target of zero is empty', () => {
  const done = session([set('o1', 1, 10, 24)], undefined, { status: 'completed' });
  assert.deepEqual(view.chipStatesFor(done, done.occurrences[0], []), ['done', 'not-started', 'not-started']);
  const zero = session([], [item('i1', 'squat', 0)]);
  assert.deepEqual(view.chipStatesFor(zero, zero.occurrences[0], []), []);
});

test('chip label counts only confirmed sets', () => {
  assert.equal(view.chipLabelFor(0, 0, 3), 'Set 1 of 3');
  assert.equal(view.chipLabelFor(2, 0, 3), 'Set 3 of 3');
  assert.equal(view.chipLabelFor(2, 1, 3), 'Set 3 of 3', 'a set still saving does not advance the label');
  assert.equal(view.chipLabelFor(3, 0, 3), 'All 3 sets confirmed');
  assert.equal(view.chipLabelFor(5, 0, 3), 'All 3 sets confirmed, 2 extra');
});

/* ---------------- prefill ---------------- */

test('prefill: plan target, then the last confirmed set, then the latest queued add', () => {
  const s = session();
  const occ = s.occurrences[0];
  assert.deepEqual(view.prefillFor(s, occ, []), { reps: 12, weightKg: 24 }, 'the top of the rep range and the target load');
  const logged = session([set('o1', 1, 9, 25), set('o1', 2, 8, 26)]);
  assert.deepEqual(view.prefillFor(logged, logged.occurrences[0], []), { reps: 8, weightKg: 26 });
  assert.deepEqual(view.prefillFor(logged, logged.occurrences[0], [add('o1', 3, 7, 27), add('o1', 4, 6, 28)]), { reps: 6, weightKg: 28 });
});

test('prefill: drafts, voided sets and other movements never seed it', () => {
  const s = session([set('o1', 1, 9, 25, 'draft'), set('o1', 2, 8, 26, 'voided'), set('o2', 1, 5, 99)]);
  assert.deepEqual(view.prefillFor(s, s.occurrences[0], [add('o2', 2, 4, 98)]), { reps: 12, weightKg: 24 });
});

/* ---------------- remaining sets ---------------- */

test('remaining planned sets subtract confirmed and queued sets per movement, never below zero', () => {
  const s = session([set('o1', 1, 10, 24), set('o2', 1, 8, 40), set('o2', 2, 8, 40)]);
  const [o1, o2] = s.occurrences;
  assert.equal(view.remainingInOccurrence(s, o1, []), 2);
  assert.equal(view.remainingInOccurrence(s, o2, []), 0);
  assert.equal(view.remainingInOccurrence(s, o1, [add('o1', 2, 10, 24)]), 1);
  assert.equal(view.remainingInOccurrence(s, o1, [add('o1', 2, 10, 24), add('o1', 3, 10, 24), add('o1', 4, 10, 24)]), 0);
  assert.equal(view.remainingPlannedSets(s, []), 2);
  assert.equal(view.remainingPlannedSets(s, [add('o1', 2, 10, 24)]), 1);
});

test('other-movement-remaining tells the last planned set of a movement from the last of the plan', () => {
  const s = session([set('o1', 1, 10, 24), set('o1', 2, 10, 24)]);
  assert.equal(view.otherMovementRemaining(s, [], 'o1'), true, 'the second movement still has sets');
  assert.equal(view.otherMovementRemaining(s, [], 'o2'), true, 'the first movement still has its third set');
  const firstDone = session([set('o1', 1, 10, 24), set('o1', 2, 10, 24), set('o1', 3, 10, 24)]);
  assert.equal(view.otherMovementRemaining(firstDone, [], 'o1'), true);
  assert.equal(view.otherMovementRemaining(firstDone, [], 'o2'), false, 'nothing else is left once the first movement is done');
  const nearlyDone = session([set('o1', 1, 10, 24), set('o1', 2, 10, 24), set('o1', 3, 10, 24), set('o2', 1, 8, 40)]);
  assert.equal(view.remainingPlannedSets(nearlyDone, []), 1);
  assert.equal(view.otherMovementRemaining(nearlyDone, [], 'o2'), false);
  assert.equal(view.otherMovementRemaining(nearlyDone, [add('o2', 2, 8, 40)], 'o1'), false, 'a queued add uses up the last planned set');
});

/* ---------------- typed entry ---------------- */

test('reps entry: digits only, 0 to 100', () => {
  assert.deepEqual(view.parseRepsEntry('12'), { ok: true, value: 12 });
  assert.deepEqual(view.parseRepsEntry('0'), { ok: true, value: 0 });
  assert.deepEqual(view.parseRepsEntry(' 007 '), { ok: true, value: 7 });
  assert.deepEqual(view.parseRepsEntry('100'), { ok: true, value: 100 });
  assert.deepEqual(view.parseRepsEntry('101'), { ok: false, reason: 'range' });
  assert.deepEqual(view.parseRepsEntry('999'), { ok: false, reason: 'range' });
  assert.deepEqual(view.parseRepsEntry(''), { ok: false, reason: 'empty' });
  assert.deepEqual(view.parseRepsEntry('   '), { ok: false, reason: 'empty' });
  for (const bad of ['a', '1a', '-1', '+1', '1.5', '1,5', '1e2', '٣']) assert.deepEqual(view.parseRepsEntry(bad), { ok: false, reason: 'invalid' }, bad);
});

test('kilogram entry: up to two decimals, "." or ",", at most 500', () => {
  assert.deepEqual(view.parseLoadEntry('22.5', 'kg'), { ok: true, value: 22.5 });
  assert.deepEqual(view.parseLoadEntry('22,5', 'kg'), { ok: true, value: 22.5 });
  assert.deepEqual(view.parseLoadEntry('0', 'kg'), { ok: true, value: 0 });
  assert.deepEqual(view.parseLoadEntry('.5', 'kg'), { ok: true, value: 0.5 });
  assert.deepEqual(view.parseLoadEntry('5.', 'kg'), { ok: true, value: 5 }, 'a trailing separator while typing');
  assert.deepEqual(view.parseLoadEntry('7.25', 'kg'), { ok: true, value: 7.25 });
  assert.deepEqual(view.parseLoadEntry('500', 'kg'), { ok: true, value: 500 });
  assert.deepEqual(view.parseLoadEntry('500.5', 'kg'), { ok: false, reason: 'range' });
  assert.deepEqual(view.parseLoadEntry('999', 'kg'), { ok: false, reason: 'range' });
  assert.deepEqual(view.parseLoadEntry('', 'kg'), { ok: false, reason: 'empty' });
  for (const bad of ['.', ',', 'abc', '12a', '-5', '1.2.3', '22.555', '1 000']) assert.deepEqual(view.parseLoadEntry(bad, 'kg'), { ok: false, reason: 'invalid' }, bad);
});

test('pound entry converts to kilograms for the draft and range-checks in kilograms', () => {
  const hundred = view.parseLoadEntry('100', 'lb');
  assert.equal(hundred.ok, true);
  assert.equal(hundred.value, model.kgFromDisplay(100, 'lb'));
  assert.ok(Math.abs(hundred.value - 45.359) < 0.001);
  assert.equal(view.parseLoadEntry('1102', 'lb').ok, true);
  assert.deepEqual(view.parseLoadEntry('1103', 'lb'), { ok: false, reason: 'range' });
});

test('the advertised maximum is accepted and one step above it is not', () => {
  assert.equal(view.maxLoadDisplay('kg'), '500');
  assert.equal(view.maxLoadDisplay('lb'), '1,102');
  assert.equal(view.parseLoadEntry('500', 'kg').ok, true);
  assert.equal(view.parseLoadEntry('1102', 'lb').ok, true);
  assert.equal(view.parseLoadEntry('1102.5', 'lb').ok, false, 'rounded down so the message never advertises a rejected value');
});

/* ---------------- rest ---------------- */

test('rest status follows the set that started the rest', () => {
  const s = session([set('o1', 1, 10, 24)]);
  const origin = { occurrenceId: 'o1', setNumber: 1 };
  assert.equal(view.restStatusFor(null, s, []), 'none');
  assert.equal(view.restStatusFor(origin, s, []), 'saved');
  assert.equal(view.restStatusFor({ occurrenceId: 'o1', setNumber: 2 }, s, [add('o1', 2, 10, 24, 'pending')]), 'saving');
  assert.equal(view.restStatusFor({ occurrenceId: 'o1', setNumber: 2 }, s, [add('o1', 2, 10, 24, 'idle')]), 'saving');
  for (const state of ['unknown', 'conflict', 'failed']) {
    assert.equal(view.restStatusFor({ occurrenceId: 'o1', setNumber: 2 }, s, [add('o1', 2, 10, 24, state)]), 'not-confirmed', state);
  }
  assert.equal(view.restStatusFor({ occurrenceId: 'o1', setNumber: 2 }, s, []), 'none', 'dropped after a definite error: nothing to claim');
  const draftOnly = session([set('o1', 2, 10, 24, 'draft')]);
  assert.equal(view.restStatusFor({ occurrenceId: 'o1', setNumber: 2 }, draftOnly, []), 'none');
});

test('rest formatting rounds up to whole seconds', () => {
  assert.equal(view.formatRest(90_000), '1:30');
  assert.equal(view.formatRest(89_001), '1:30');
  assert.equal(view.formatRest(1), '0:01');
  assert.equal(view.formatRest(59_000), '0:59');
  assert.equal(view.formatRest(60_000), '1:00');
  assert.equal(view.formatRest(600_000), '10:00');
  assert.equal(view.formatRest(3_600_000), '1:00:00');
  assert.equal(view.formatRest(10_800_000), '3:00:00');
  assert.equal(view.formatRest(3_725_000), '1:02:05');
  for (const none of [0, -5, Number.NaN, Number.POSITIVE_INFINITY * -1]) assert.equal(view.formatRest(none), '0:00', String(none));
});

/* ---------------- recap ---------------- */

test('recap numbers come from confirmed sets only', () => {
  const s = session([
    set('o1', 1, 10, 24), set('o1', 2, 10, 24), set('o1', 3, 8, 26, 'draft'), set('o1', 4, 8, 26, 'voided'),
    set('o2', 1, 8, 40),
  ], undefined, { status: 'completed', completedAt: '2026-11-02T09:38:00.000Z' });
  const recap = view.recapFrom(s);
  assert.equal(recap.confirmedSets, 3);
  assert.equal(recap.plannedSets, 5);
  assert.equal(recap.reps, 28);
  assert.equal(recap.volumeKg, 10 * 24 * 2 + 8 * 40);
  assert.equal(recap.minutes, 38);
  assert.equal(recap.movementsWithSets, 2);
  assert.equal(recap.movementCount, 2);
  assert.deepEqual(recap.topSet, { exerciseId: 'hinge', weightKg: 40, reps: 8 });
});

test('the top set is the heaviest, then the most reps, then the lowest set number, then the earlier movement', () => {
  const top = (sets) => view.recapFrom(session(sets)).topSet;
  assert.deepEqual(top([set('o1', 1, 10, 24), set('o2', 1, 5, 40)]), { exerciseId: 'hinge', weightKg: 40, reps: 5 });
  assert.deepEqual(top([set('o1', 1, 10, 40), set('o2', 1, 12, 40)]), { exerciseId: 'hinge', weightKg: 40, reps: 12 });
  assert.deepEqual(top([set('o1', 2, 10, 40), set('o1', 1, 10, 40)]), { exerciseId: 'squat', weightKg: 40, reps: 10 });
  assert.deepEqual(top([set('o2', 1, 10, 40), set('o1', 1, 10, 40)]), { exerciseId: 'squat', weightKg: 40, reps: 10 });
});

test('the top set ignores bodyweight sets, unconfirmed sets and sets of unknown movements', () => {
  assert.equal(view.recapFrom(session([set('o1', 1, 20, 0)])).topSet, null);
  assert.equal(view.recapFrom(session([])).topSet, null);
  assert.equal(view.recapFrom(session([set('o1', 1, 5, 90, 'draft'), set('o1', 2, 5, 90, 'voided')])).topSet, null);
  assert.equal(view.recapFrom(session([set('gone', 1, 5, 90)])).topSet, null);
});

test('an empty or unfinished session recaps to zeros and no minutes', () => {
  const recap = view.recapFrom(session());
  assert.equal(recap.confirmedSets, 0);
  assert.equal(recap.reps, 0);
  assert.equal(recap.volumeKg, 0);
  assert.equal(recap.minutes, null);
  assert.equal(recap.movementsWithSets, 0);
  assert.equal(recap.topSet, null);
});

test('movement names fall back to "Movement"', () => {
  assert.equal(view.movementName({ squat: { name: 'Goblet squat' } }, 'squat'), 'Goblet squat');
  assert.equal(view.movementName({}, 'squat'), 'Movement');
});

test('dock fit constants are the documented dock-fit thresholds, not the large-text switch', () => {
  assert.equal(view.DOCK_TILES_MAX_FONT_SCALE, 1.5);
  assert.equal(view.DOCK_TILES_MIN_WINDOW_HEIGHT, 700);
});
