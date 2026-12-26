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
const { inTurnOrder, liftRecords, lightestKg, nextLine, nextTarget, nextWorkout, stepKg } = loaded.exports;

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

test('a suggested barbell weight is never below the empty bar, unless the person has lifted a lighter one', () => {
  const bar = records => nextTarget(target, 'weight', records, now, 2.5, lightestKg('Whole bar', 'kg'));
  const top = (kg, days) => [ago(days + 3, kg, 10, 10, 10), ago(days, kg, 10, 10, 10)];
  assert.deepEqual([22, 43].map(days => pick(bar(top(22.5, days)))), [['lighter', 20, undefined], ['much_lighter', 20, undefined]]);
  assert.deepEqual([22, 43].map(days => pick(bar(top(20, days)))), [['same', 20, undefined], ['same', 20, undefined]]);
  assert.deepEqual(pick(bar([ago(6, 20, 7, 7, 6), ago(3, 20, 7, 7, 6)])), ['same', 20, undefined]);
  // A lighter bar shows up more than once. One light entry is as likely to be a typing slip.
  assert.deepEqual(pick(bar([ago(90, 15, 10, 10), ago(80, 15, 10, 10), ...top(20, 43)])), ['much_lighter', 15, undefined]);
  assert.deepEqual(pick(bar([ago(90, 2, 10, 10), ...top(20, 43)])), ['same', 20, undefined]);
  assert.deepEqual(pick(bar([ago(90, 2, 10, 10), ago(80, 5, 10, 10), ...top(20, 43)])), ['same', 20, undefined]);
  assert.deepEqual(pick(bar(top(15, 43))), ['same', 15, undefined]);
  // Lighter warm-up sets in the log are not a lighter bar.
  const warm = days => ({ ...ago(days, 20, 10, 10, 10), sets: [{ reps: 10, weightKg: 10 }, ...ago(days, 20, 10, 10).sets] });
  assert.equal(bar([warm(50), warm(43)]).weightKg, 20);
  // Showing pounds instead of kilograms does not make a 20 kg bar wrong.
  const pounds = records => nextTarget(target, 'weight', records, now, stepKg('Whole bar', 'lb'), lightestKg('Whole bar', 'lb'));
  assert.deepEqual(pick(pounds([ago(3, 20, 10, 10, 10)])), ['same', 20, undefined]);
  // A failed increase never goes back to a weight no ordinary bar has, and a light last entry is asked about, not reused.
  assert.deepEqual(pick(bar([ago(6, 15, 10, 10, 10), ago(3, 20, 7, 6, 5)])), ['same', 20, undefined]);
  const slip = [ago(6, 20, 10, 10, 10), ago(3, 2, 10, 10, 10)];
  assert.equal(bar(slip).weightKg, null);
  assert.match(nextLine(bar(slip), 'weight', target, slip[1], kg => `${kg} kg`), /2 kg is less than most empty bars\. Check it/);
  assert.deepEqual(['Whole bar', 'Each dumbbell', 'Machine setting', undefined].map(label => lightestKg(label, 'kg')), [20, 0, 0, 0]);
  assert.equal(lightestKg('Whole bar', 'lb'), 45 * 0.45359237);
  // A single half-step below the lighter of the two ordinary bars is still below both.
  for (const predict of [bar, pounds]) {
    assert.deepEqual(pick(predict([ago(3, 19.5, 10, 10)])), ['find_weight', null, undefined]);
    assert.deepEqual(pick(predict(top(19.5, 43))), ['same', 19.5, undefined]);
  }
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

// The server saves the starter workouts together: the second, third and fourth, then the first.
const saved = (place, { week = 'a', of = 3, items = [`starter-w${place}of${of}-x`], updatedAt = '2026-06-01' } = {}) => ({ id: `${week}${place}`, updatedAt,
  createdAt: `2026-0${week === 'a' ? 6 : 5}-01T00:00:00.0${place === 1 ? 9 : place}0Z`, items: items.map(id => ({ id })) });
const done = (id, day, items) => ({ planId: id, completedAt: `2026-06-0${day}T00:00:00.000Z`, sets: [{ status: 'confirmed' }], ...(items ? { planSnapshot: { items: items.map(id => ({ id })) } } : {}) });

test('workouts take turns by when each was last finished; a missed day, a removed one or a personal plan is respected', () => {
  const all = [saved(1), saved(2), saved(3)];
  assert.equal(nextWorkout(all, []).id, 'a1');
  assert.equal(nextWorkout(all, [done('a1', 1), { planId: 'a2', completedAt: null, sets: [] }]).id, 'a2');
  // Finishing a workout opened by mistake, with nothing logged, does not use up its turn.
  assert.equal(nextWorkout(all, [{ ...done('a1', 1), sets: [] }, { ...done('a1', 1), sets: [{ status: 'voided' }] }]).id, 'a1');
  assert.equal(nextWorkout(all, [done('a1', 1), done('a2', 3), done('a3', 5)]).id, 'a1');
  assert.equal(nextWorkout([saved(1), saved(3)], [done('a1', 1)]).id, 'a3');
  const own = { id: 'mine', updatedAt: '2026-06-09', createdAt: '2026-06-09T00:00:00.000Z', items: [{ id: 'item-1' }] };
  assert.equal(nextWorkout([own, ...all], []).id, 'mine');
  assert.equal(nextWorkout([], []), null);
});

test('replacing every movement in a starter workout keeps its turn', () => {
  for (const place of [1, 2, 3]) {
    const edited = saved(place, { items: ['mine-1', 'mine-2'], updatedAt: '2026-06-09' });
    const all = [edited, ...[1, 2, 3].filter(other => other !== place).map(other => saved(other))];
    assert.equal(nextWorkout(all, []).id, 'a1');
    assert.equal(nextWorkout(all, [done('a1', 1)]).id, 'a2');
    assert.equal(nextWorkout(all, [done('a1', 1), done('a2', 2)]).id, 'a3');
    assert.equal(nextWorkout(all, [done('a1', 1), done('a2', 2), done('a3', 3)]).id, 'a1');
  }
  // Even with all of them replaced, a finished workout still shows that they came as a week.
  const replaced = [3, 1, 2].map(place => saved(place, { items: [`mine-${place}`] }));
  assert.equal(nextWorkout(replaced, [done('a1', 1, ['starter-w1of3-x'])]).id, 'a2');
});

test('moving a movement between two starter workouts does not swap or drop a turn', () => {
  const all = [saved(2, { items: ['starter-w1of3-y', 'starter-w2of3-x', 'starter-w2of3-z'], updatedAt: '2026-06-09' }), saved(1), saved(3)];
  assert.equal(nextWorkout(all, [done('a1', 1)]).id, 'a2');
  assert.equal(nextWorkout(all, [done('a1', 1), done('a2', 2)]).id, 'a3');
  assert.equal(nextWorkout(all, []).id, 'a1');
  assert.equal(nextWorkout(all, [done('a2', 2), done('a3', 3)]).id, 'a1');
  // One movement of its own and one from another workout, in either order.
  for (const items of [['starter-w1of3-y', 'starter-w2of3-x'], ['starter-w2of3-x', 'starter-w1of3-y']]) {
    assert.equal(nextWorkout([saved(2, { items }), saved(1), saved(3)], []).id, 'a1');
    assert.equal(nextWorkout([saved(2, { items }), saved(1), saved(3)], [done('a1', 1)]).id, 'a2');
  }
});

test('a second starter week saved in the same moment does not mix with the newest one', () => {
  const both = ['b', 'a'].flatMap((week, i) => [2, 3, 1].map((place, j) => ({ ...saved(place, { week }), createdAt: `2026-06-01T00:00:0${i}.${j}00Z` })));
  assert.equal(nextWorkout([both[5], ...both.slice(0, 5)], [done('a1', 1)]).id, 'a2');
  assert.equal(nextWorkout([both[5], ...both.slice(0, 5)], [done('a1', 1), done('a2', 2), done('a3', 3)]).id, 'a1');
  // A different number of workouts, saved a second earlier.
  const two = [2, 1].map((place, j) => ({ ...saved(place, { week: 'b', of: 2 }), createdAt: `2026-06-01T00:00:00.${j}00Z` })), three = both.slice(3);
  assert.equal(nextWorkout([three[2], ...two, ...three.slice(0, 2)], [done('a1', 1)]).id, 'a2');
  assert.equal(nextWorkout([three[2], ...two, ...three.slice(0, 2)], [done('a1', 1), done('a2', 2)]).id, 'a3');
});

test('archiving a starter workout does not bring back one from an older week', () => {
  const old = [1, 2, 3].map(place => saved(place, { week: 'b', updatedAt: '2026-05-01' }));
  const left = [saved(1), saved(3), ...old];
  assert.equal(nextWorkout(left, [done('a1', 1)]).id, 'a3');
  assert.equal(nextWorkout(left, [done('a1', 1), done('a3', 2)]).id, 'a1');
});

test('an unsaved week takes turns on open days only, and a saved one keeps its own order', () => {
  const day = (date, status = 'planned') => ({ date, sessionId: `t:${date}:a`, planId: 'a', planName: 'A', status });
  const week = { derived: true, revision: 1, zone: 'UTC', today: '2026-01-05', changes: [],
    template: [{ weekday: 1, planId: 'a', time: { kind: 'evening' } }, { weekday: 3, planId: 'a' }, { weekday: 7, planId: 'a' }],
    days: [day('2026-01-04'), day('2026-01-05', 'done'), day('2026-01-07'), day('2026-01-11'), day('2026-01-12'), day('2026-01-14')] };
  const order = ['b', 'c', 'a'].map(id => ({ id, name: id.toUpperCase() }));
  const shown = inTurnOrder(week, order);
  assert.deepEqual(shown.days.map(row => row.planName), ['A', 'A', 'B', 'C', 'A', 'B']);
  assert.deepEqual(shown.days.map(row => row.sessionId), week.days.map(row => row.sessionId));
  assert.deepEqual(shown.template, [{ weekday: 1, planId: 'a', time: { kind: 'evening' } }, { weekday: 3, planId: 'b' }, { weekday: 7, planId: 'c' }]);
  assert.equal(inTurnOrder(week, null), null);
  for (const same of [undefined, [], order.slice(0, 1)]) assert.equal(inTurnOrder(week, same), week);
  const saved = { ...week, derived: false };
  for (const any of [null, order]) assert.equal(inTurnOrder(saved, any), saved);
});
