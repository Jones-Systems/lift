import assert from 'node:assert/strict';
import test from 'node:test';
import { exerciseSeed } from '../../../src/catalog.js';
import { starterWeek, type WeekAnswers, type WeekWorkout } from '../../../src/integration/first-plan/weekly.js';

const kits = ['dumbbells', 'machines', 'barbell', 'bands', 'bodyweight'], goals = ['stronger', 'build-muscle', 'keep-up-family', 'independent'];
const subsets = <T,>(values: readonly T[]) => Array.from({ length: 2 ** values.length }, (_, mask) => values.filter((_, i) => mask & (1 << i)));
const needs = (id: string) => {
  const label = exerciseSeed.find(row => row.id === id)!.loadLabel;
  return /^Bodyweight/.test(label) ? 'bodyweight' : /^Band/.test(label) ? 'bands' : /Machine/.test(label) ? 'machines' : /bar/.test(label) ? 'barbell' : 'dumbbells';
};
const every: WeekAnswers[] = subsets(goals).filter(chosen => chosen.length > 0 && chosen.length < 4).flatMap(chosen =>
  (['new', 'returning', 'regular'] as const).flatMap(background => subsets(kits).filter(kit => kit.length > 0).flatMap(equipment =>
    [20, 35, 45, 60].flatMap(minutes => [2, 3, 4, 5].map(days => ({ goals: chosen, background,
      equipment, minutes, days }))))));
const ids = (answers: WeekAnswers) => starterWeek(answers).map(workout => workout.items.map(item => item.exerciseId));

test('every answer gets workouts that use only its equipment, fit the time and stay inside the set limits', () => {
  assert.equal(every.length, 20_832);
  for (const answers of every) {
    const week = starterWeek(answers), most = answers.background === 'regular' ? 3 : 2;
    assert.ok(week.length >= 2 && week.length <= 4);
    for (const { minutes, items } of week) {
      assert.ok(minutes <= answers.minutes && items.length >= 3);
      assert.equal(new Set(items.map(item => item.exerciseId)).size, items.length);
      for (const { exerciseId, setTarget, repMin, repMax } of items) {
        assert.ok(needs(exerciseId) === 'bodyweight' || answers.equipment.includes(needs(exerciseId)), `${exerciseId} ${answers.equipment}`);
        assert.ok(setTarget >= 1 && setTarget <= most);
        assert.deepEqual([repMin, repMax], [8, 12]);
      }
    }
  }
});

test('floor deadlifts are for regular lifters only, at most two sets and never in a five-day week', () => {
  for (const answers of every) for (const { items } of starterWeek(answers)) for (const item of items)
    if (item.exerciseId === 'starter-barbell-deadlift')
      assert.ok(answers.background === 'regular' && answers.days <= 4 && item.setTarget <= 2);
});

test('the week follows experience and days', () => {
  const base = { goals: ['stronger'], equipment: ['dumbbells', 'machines'], minutes: 45 };
  const names = (answers: WeekAnswers) => starterWeek(answers).map(workout => workout.name);
  assert.deepEqual(names({ ...base, background: 'returning', days: 4 }), ['Upper body A', 'Lower body A', 'Upper body B', 'Lower body B']);
  assert.deepEqual(names({ ...base, background: 'new', days: 4 }), ['Full body A', 'Full body B']);
  assert.deepEqual(names({ ...base, background: 'regular', days: 3 }), ['Full body A', 'Full body B', 'Full body C']);
  // Someone new who trains two or three days repeats the main lifts; more days bring more variety.
  const main = ['starter-leg-press', 'starter-chest-press', 'starter-machine-row', 'dumbbell-hinge'];
  const [first, second] = ids({ ...base, background: 'new', days: 2 });
  assert.ok(main.every(id => first!.includes(id) && second!.includes(id)));
  assert.ok(!main.every(id => ids({ ...base, background: 'new', days: 4 })[1]!.includes(id)));
  // With no weight for squats, the second day has the harder split squat.
  assert.ok(ids({ ...base, equipment: ['bodyweight'], background: 'new', days: 2 })[1]!.includes('starter-split-squat'));
});

test('returning never adds sets to the week, a matching workout or a shared exercise', () => {
  const sets = (workout: WeekWorkout) => workout.items.reduce((sum, item) => sum + item.setTarget, 0);
  const total = (week: WeekWorkout[]) => week.reduce((sum, workout) => sum + sets(workout), 0);
  for (const answers of every) {
    if (answers.background !== 'returning') continue;
    const returning = starterWeek(answers), regular = starterWeek({ ...answers, background: 'regular' });
    assert.ok(total(returning) <= total(regular), JSON.stringify(answers));
    const saved = starterWeek(answers, 'before-set-cap');
    for (const [index, workout] of returning.entries()) {
      const original = saved[index]!;
      const match = regular.find(other => other.name === workout.name);
      if (!match) {
        assert.deepEqual(workout, original);
        continue;
      }
      assert.ok(sets(workout) <= sets(match), JSON.stringify(answers));
      assert.deepEqual(workout.items, original.items.map(item => {
        const other = match.items.find(row => row.exerciseId === item.exerciseId);
        return other && other.setTarget < item.setTarget ? { ...item, setTarget: other.setTarget } : item;
      }), JSON.stringify(answers));
      assert.equal(workout.minutes, original.minutes - 3 * (sets(original) - sets(workout)));
    }
  }
});
