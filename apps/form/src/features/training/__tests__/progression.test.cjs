const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../../integration/tests/fixtures/transpile-cache.cjs');
const filename = resolve(__dirname, '../progression.ts');
const loaded = { exports: {} };
new Function('require', 'module', 'exports', transpileCached(ts, filename, readFileSync(filename, 'utf8'), {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
}))(name => { throw new Error(`Unexpected import: ${name}`); }, loaded, loaded.exports);
const { liftRecords, nextLine, nextTarget, nextWorkout, stepKg } = loaded.exports;

const DAY = 86400000, now = Date.parse('2026-06-30T12:00:00.000Z');
const target = { setTarget: 3, repMin: 8, repMax: 12 };
const ago = (days, weightKg, ...reps) => ({ date: new Date(now - days * DAY).toISOString(), sets: reps.map(r => ({ reps: r, weightKg })) });
const next = (records, step = 2, kind = 'weight') => nextTarget(target, kind, records, now, step);
const pick = ({ action, weightKg, offerKg }) => [action, weightKg, offerKg];

test('a heavier weight is only ever offered, after every set reached the top twice and never by more than a tenth', () => {
  const twice = (kg, reps = 12) => [ago(6, kg, reps, reps, reps), ago(3, kg, reps, reps, reps)];
  assert.deepEqual(pick(next(twice(20))), ['offer_step_up', 20, 22]);
  assert.deepEqual(pick(next(twice(20).slice(1))), ['same', 20, undefined]);
  assert.deepEqual(pick(next([ago(6, 20, 12, 12, 12), ago(3, 20, 12, 12, 11)])), ['same', 20, undefined]);
  assert.deepEqual(pick(next([ago(6, 18, 12, 12, 12), ago(3, 20, 12, 12, 12)])), ['same', 20, undefined]);
  // 12 to 14 kg is a big jump, so more reps come first; 6 to 8 kg is never offered.
  assert.deepEqual(pick(next(twice(12))), ['more_reps_beyond_range', 12, undefined]);
  assert.deepEqual(pick(next(twice(12, 15))), ['offer_step_up', 12, 14]);
  assert.deepEqual(pick(next(twice(6, 20))), ['slower_reps', 6, undefined]);
});

test('one hard day changes nothing, two bring the weight down and a failed increase is undone', () => {
  assert.deepEqual(pick(next([ago(6, 20, 10, 10, 9), ago(3, 20, 9, 8, 6)])), ['same', 20, undefined]);
  assert.deepEqual(pick(next([ago(6, 20, 9, 8, 7), ago(3, 20, 9, 8, 7)])), ['lighter', 18, undefined]);
  assert.deepEqual(pick(next([ago(6, 20, 12, 12, 12), ago(3, 22, 7, 6, 5)])), ['lighter', 20, undefined]);
  assert.deepEqual(pick(next([ago(6, 20, 12, 12, 12), ago(3, 20, 12)])), ['same', 20, undefined]);
});

test('time off brings a lighter start and never an increase', () => {
  const top = days => [ago(days + 3, 20, 12, 12, 12), ago(days, 20, 12, 12, 12)];
  assert.deepEqual([13, 14, 21, 42, 84].map(days => pick(next(top(days)))), [['offer_step_up', 20, 22], ['same', 20, undefined],
    ['lighter', 18, undefined], ['much_lighter', 16, undefined], ['find_weight', null, undefined]]);
});

test('records that cannot be trusted are not built on', () => {
  assert.equal(next([]).action, 'find_weight');
  assert.equal(next([ago(6, 60, 8, 8, 8), ago(3, 600, 8, 8, 8)], 2.5).reason, 'unclear');
  assert.equal(next([ago(6, 20, 8, 8, 8), ago(3, 0, 8, 8, 8)]).action, 'find_weight');
  // A slip in the log is still a slip after a break, or inside the very first workout.
  for (const days of [3, 22, 43]) assert.deepEqual(pick(next([ago(days + 3, 20, 10, 10), ago(days, 100, 10, 10)])), ['find_weight', null, undefined]);
  const mixed = weights => [{ ...ago(3, 1, 10, 10), sets: weights.map(weightKg => ({ reps: 10, weightKg })) }];
  assert.equal(next(mixed([10, 100])).reason, 'unclear');
  assert.equal(next(mixed([10, 20])).weightKg, 20);
});

test('bands and body weight get a version to try, never a weight', () => {
  const twice = [ago(6, 0, 12, 12, 12), ago(3, 0, 12, 12, 12)];
  for (const kind of ['band', 'body']) assert.deepEqual(pick(next(twice, 1, kind)), ['harder_version', null, undefined]);
  assert.equal(next([ago(30, 0, 12, 12, 12)], 1, 'body').action, 'easier_version');
});

test('every line names what happened and leaves the choice to the person', () => {
  const say = (...records) => nextLine(next(records), 'weight', target, records.at(-1), kg => `${kg} kg`);
  assert.equal(say(ago(6, 20, 12, 12, 12), ago(3, 20, 12, 12, 12)), 'Last time: 20 kg for 12, 12, 12 reps. If that felt comfortable, try the next weight up, about 22 kg, from 8 reps. If not, stay at 20 kg.');
  assert.match(say(ago(3, 20, 9, 8, 6)), /One hard day is normal\. Use 20 kg and aim for 8\./);
  assert.match(say(ago(23, 20, 12, 11, 10)), /start at 18 kg and see how you feel/);
  // At the lightest weight there is nothing to go down to, and a push-up has no weight to find.
  assert.match(say(ago(6, 2, 7, 7, 6), ago(3, 2, 7, 6, 6)), /Stay at 2 kg, do fewer reps if you need to/);
  const long = ago(90, 0, 12, 12, 12), body = nextLine(next([long], 2, 'body'), 'body', target, long, String);
  assert.match(body, /start with an easier version/); assert.doesNotMatch(body, /weight/);
  assert.equal(nextLine(next([]), 'weight', target, null, String), null);
});

test('steps follow the equipment and the unit, and only confirmed sets of finished workouts count', () => {
  assert.deepEqual(['Each dumbbell', 'Whole bar', 'Machine setting'].map(label => stepKg(label, 'kg')), [2, 2.5, 5]);
  assert.equal(stepKg('Each dumbbell', 'lb'), 5 * 0.45359237);
  const workout = (status, setStatus) => ({ id: status, status, startedAt: '2026-06-01T00:00:00.000Z', completedAt: status === 'completed' ? '2026-06-01T01:00:00.000Z' : null,
    occurrences: [{ id: 'o', exerciseId: 'row' }, { id: 'p', exerciseId: 'press' }],
    sets: [{ occurrenceId: 'o', setNumber: 1, status: setStatus, reps: 8, weightKg: 20 }, { occurrenceId: 'p', setNumber: 1, status: 'confirmed', reps: 5, weightKg: 9 }] });
  assert.deepEqual(liftRecords([workout('completed', 'confirmed'), workout('active', 'confirmed'), workout('completed', 'voided')], 'row'),
    [{ date: '2026-06-01T01:00:00.000Z', sets: [{ reps: 8, weightKg: 20 }] }]);
});

test('workouts take turns by when each was last finished; a missed day, a removed one or a personal plan is respected', () => {
  const plan = (place, updatedAt = '2026-06-01') => ({ id: `w${place}`, createdAt: '2026-06-01', updatedAt, items: [{ id: `starter-w${place}of3-x` }] });
  const done = (place, day) => ({ planId: `w${place}`, completedAt: `2026-06-0${day}T00:00:00.000Z`, sets: [{ status: 'confirmed' }] });
  const all = [plan(1), plan(2), plan(3)];
  assert.equal(nextWorkout(all, []).id, 'w1');
  assert.equal(nextWorkout(all, [done(1, 1), { planId: 'w2', completedAt: null, sets: [] }]).id, 'w2');
  // Finishing a workout opened by mistake, with nothing logged, does not use up its turn.
  assert.equal(nextWorkout(all, [{ ...done(1, 1), sets: [] }, { ...done(1, 1), sets: [{ status: 'voided' }] }]).id, 'w1');
  assert.equal(nextWorkout(all, [done(1, 1), done(2, 3), done(3, 5)]).id, 'w1');
  assert.equal(nextWorkout([plan(1), plan(3)], [done(1, 1)]).id, 'w3');
  const own = { id: 'mine', updatedAt: '2026-06-09', items: [{ id: 'item-1' }] };
  assert.equal(nextWorkout([own, ...all], []).id, 'mine');
  assert.equal(nextWorkout([], []), null);
});
