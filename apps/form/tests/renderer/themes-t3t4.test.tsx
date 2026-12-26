import { describe, expect, test } from '@jest/globals';
import {
  AREAS, clock, coachReply, DAYS, elapsedSeconds, entryFor, EXERCISES, exerciseOf, historyMonths, isSaved, lastTimeOf, loadText, nextOpen, openingState, PAST, pointsFor, reducer, restLeft,
  sessionTotals, sessionWorkout, setKey, setKg, stepFrom, todayWorkout, totalKg, totalsOf, totalSets, WORKOUTS, type Action, type State,
} from '../../src/themes/t3t4-core/model';
import { clipFor } from '../../src/themes/t3t4-core/figure';

const NOW = 1_000_000_000_000;
const run = (state: State, ...actions: Action[]) => actions.reduce(reducer, state);
const begin = () => run(openingState('workout', undefined, NOW), { type: 'start', workoutId: 'w-today', now: NOW });

describe('T3 and T4 demo logic', () => {
  test('opening the Workout tab never starts a workout; only Start does', () => {
    const today = openingState('today', undefined, NOW);
    expect(run(today, { type: 'open', screen: 'workout' }).session).toBeNull();
    expect(openingState('workout', undefined, NOW).session).toBeNull();
    expect(begin().session).toMatchObject({ phase: 'lifting', item: 0, set: 0, done: {} });
  });

  test('logging acts at once, rests, and moves to the next set without logging it', () => {
    const after = run(begin(), { type: 'log', now: NOW });
    expect(after.session).toMatchObject({ phase: 'resting', item: 0, set: 1, beat: 1 });
    expect(Object.keys(after.session!.done)).toEqual(['t1:0']);
    expect(restLeft(after.session!, NOW + 20_000)).toBe(40);
    const lifting = run(after, { type: 'rest-end' });
    expect(lifting.session).toMatchObject({ phase: 'lifting', item: 0, set: 1 });
    expect(Object.keys(lifting.session!.done)).toHaveLength(1);
    // A second tap while resting changes nothing.
    expect(run(after, { type: 'log', now: NOW })).toBe(after);
  });

  test('people can step back and forth, take a set back, and skipped sets come round again', () => {
    const workout = todayWorkout(begin());
    expect(stepFrom(workout, { item: 0, set: 2 }, 1)).toEqual({ item: 1, set: 0 });
    expect(stepFrom(workout, { item: 1, set: 0 }, -1)).toEqual({ item: 0, set: 2 });
    expect(stepFrom(workout, { item: 0, set: 0 }, -1)).toBeNull();
    const jumped = run(begin(), { type: 'goto', item: 4, set: 1 }, { type: 'log', now: NOW });
    expect(jumped.session).toMatchObject({ item: 0, set: 0 });
    expect(run(jumped, { type: 'unlog', key: 't5:1' }).session!.done).toEqual({});
    expect(nextOpen(workout, Object.fromEntries(workout.items.flatMap((row) => row.sets.map((set, i) => [setKey(row, i), set]))), { item: 0, set: 0 })).toBeNull();
  });

  test('pausing holds both clocks', () => {
    const resting = run(begin(), { type: 'log', now: NOW }, { type: 'pause', now: NOW + 10_000 });
    expect(restLeft(resting.session!, NOW + 500_000)).toBe(50);
    expect(elapsedSeconds(resting.session!, NOW + 500_000)).toBe(10);
    const back = run(resting, { type: 'resume', now: NOW + 110_000 });
    expect(restLeft(back.session!, NOW + 110_000)).toBe(50);
    expect(elapsedSeconds(back.session!, NOW + 110_000)).toBe(10);
  });

  test('finishing keeps only logged sets, saves once, and lands in history and the week chart', () => {
    expect(run(begin(), { type: 'finish', now: NOW }).session!.phase).toBe('lifting');
    const some = run(begin(), { type: 'log', now: NOW }, { type: 'finish', now: NOW + 60_000 });
    expect(some.session!.phase).toBe('finished');
    expect(some.history).toHaveLength(PAST.length + 1);
    expect(some.history[0]).toMatchObject({ kg: 100, sets: 1, exerciseIds: ['goblet-squat'], id: some.session!.savedId });
    expect(isSaved(some)).toBe(true);
    expect(run(some, { type: 'finish', now: NOW })).toBe(some);
    expect(pointsFor(some.history, 'week')[2].kg).toBe(100);
    const all = openingState('workout', 'finish', NOW);
    expect(sessionTotals(all)).toMatchObject({ sets: 13, ofSets: 13, exercises: 5 });
  });

  test('sets differ by set, and edits keep a live session on a real set', () => {
    const edited = run(begin(), { type: 'edit-set', workoutId: 'w-today', uid: 't1', set: 1, kg: 13.5 }, { type: 'edit-set', workoutId: 'w-today', uid: 't1', set: 2, reps: 0 });
    expect(todayWorkout(edited).items[0].sets).toEqual([{ reps: 10, kg: 10 }, { reps: 10, kg: 13.5 }, { reps: 1, kg: 14 }]);
    const shorter = run(begin(), { type: 'goto', item: 0, set: 2 }, { type: 'remove-set', workoutId: 'w-today', uid: 't1' });
    expect(shorter.session!.set).toBe(1);
    const swapped = run(begin(), { type: 'log', now: NOW }, { type: 'swap', workoutId: 'w-today', uid: 't1', to: 'chair-squat' });
    // The logged squat set is kept; the new exercise takes the two that were left, and is next.
    expect(sessionWorkout(swapped).items.slice(0, 2)).toMatchObject([{ exerciseId: 'goblet-squat', sets: [{ reps: 10, kg: 10 }] }, { exerciseId: 'chair-squat', sets: [{}, {}] }]);
    expect(swapped.session).toMatchObject({ item: 1, set: 0, done: { 't1:0': { reps: 10, kg: 10 } } });
    expect(todayWorkout(run(begin(), { type: 'swap', workoutId: 'w-today', uid: 't2', to: 'push-up' })).items).toHaveLength(5);
    // The original plan is never touched.
    expect(WORKOUTS[1].items[0].sets[1].kg).toBe(12);
  });

  test('a shorter day keeps the first three exercises with two sets, and nothing already logged is lost', () => {
    const fresh = todayWorkout(run(openingState('coach', undefined, NOW), { type: 'shorten', workoutId: 'w-today' }));
    expect(fresh.items.map((row) => row.sets.length)).toEqual([2, 2, 2]);
    expect(fresh.minutes).toBe(20);
    const begun = run(begin(), { type: 'goto', item: 4, set: 0 }, { type: 'log', now: NOW }, { type: 'shorten', workoutId: 'w-today' });
    expect(todayWorkout(begun).items.map((row) => row.uid)).toEqual(['t1', 't2', 't3', 't5']);
    expect(begun.session!.done).toHaveProperty('t5:0');
    expect(sessionTotals(begun).sets).toBe(1);
    const at = begun.session!;
    expect(sessionWorkout(begun).items[at.item]?.sets[at.set]).toBeDefined();
  });

  test('history keeps what was really done, so an early finish never reads as a full workout', () => {
    const some = run(openingState('workout', 'middle', NOW), { type: 'finish', now: NOW });
    expect(some.history[0].did).toEqual([{ exerciseId: 'goblet-squat', sets: [{ reps: 10, kg: 10 }, { reps: 10, kg: 12 }, { reps: 8, kg: 14 }] }, { exerciseId: 'floor-press', sets: [{ reps: 10, kg: 8 }] }]);
    expect(entryFor(some.history, 'w-today')).toBe(some.history[0]);
    for (const entry of PAST) if (entry.did) expect(entry.kg).toBe(entry.did.reduce((sum, row) => sum + row.sets.reduce((n, set) => n + setKg(exerciseOf(row.exerciseId), set), 0), 0));
    const monday = WORKOUTS[0];
    expect(entryFor(PAST, monday.id)).toMatchObject({ kg: totalKg(monday), minutes: monday.minutes, sets: totalSets(monday) });
    expect(lastTimeOf(begin(), 'goblet-squat')).toMatchObject({ reps: 10, kg: 12 });
    expect(lastTimeOf(some, 'goblet-squat')).toMatchObject({ reps: 10, kg: 12 });
  });

  test('time follows edits, a removed exercise can come back, and Plan can open ready to edit', () => {
    const start = openingState('plan', undefined, NOW);
    const [first, second] = todayWorkout(start).items;
    const without = run(start, { type: 'remove-item', workoutId: 'w-today', uid: second.uid });
    expect(todayWorkout(without).minutes).toBeLessThan(todayWorkout(start).minutes);
    const back = todayWorkout(run(without, { type: 'restore-item', workoutId: 'w-today', item: second, index: 1 }));
    expect(back.items.slice(0, 2)).toEqual([first, second]);
    expect(back.minutes).toBe(todayWorkout(start).minutes);
    const live = openingState('plan', 'live', NOW);
    const [squat] = todayWorkout(live).items;
    const undone = run(live, { type: 'remove-item', workoutId: 'w-today', uid: squat.uid }, { type: 'restore-item', workoutId: 'w-today', item: squat, index: 0 });
    expect(undone.session!.done).toEqual(live.session!.done);
    expect(run(start, { type: 'open', screen: 'plan', focus: 'edit' }).editing).toBe(true);
    expect(run(start, { type: 'open', screen: 'plan' }).editing).toBe(false);
  });

  test('stepping back keeps the rest clock, and the coach never tells you to stop when nothing is running', () => {
    const back = run(begin(), { type: 'log', now: NOW }, { type: 'goto', item: 0, set: 0 });
    expect(back.session!.phase).toBe('lifting');
    expect(restLeft(back.session!, NOW + 10_000)).toBe(50);
    expect(coachReply('I’m not feeling well')).not.toMatch(/stop here|saved/i);
    expect(coachReply('I’m not feeling well', true)).toMatch(/stop here/);
    expect(coachReply('A rest day please')).toMatch(/rest day is a good choice/);
  });

  test('charts add up to the history they come from, by area and by kind', () => {
    const life = pointsFor(PAST, 'life');
    expect(totalsOf(life).kg).toBe(PAST.reduce((sum, entry) => sum + entry.kg, 0));
    expect(AREAS.reduce((sum, area) => sum + totalsOf(pointsFor(PAST, 'life', area)).kg, 0)).toBe(totalsOf(life).kg);
    expect(totalsOf(life).workouts + totalsOf(life).snacks).toBe(PAST.length);
    for (const point of life) expect(point.minutes).toBe(point.workoutMinutes + point.snackMinutes);
    expect(pointsFor(PAST, 'week').filter((point) => point.current)).toHaveLength(1);
    expect(historyMonths(PAST).reduce((sum, month) => sum + month.entries.length, 0)).toBe(PAST.length);
    expect(historyMonths(PAST, 'snack').every((month) => month.entries.every((entry) => entry.kind === 'snack'))).toBe(true);
  });

  test('every exercise has a figure and real swaps, and no weight reads as Bodyweight', () => {
    for (const exercise of EXERCISES) {
      expect(clipFor(exercise).keys.length).toBeGreaterThanOrEqual(3);
      for (const id of exercise.swaps) { expect(exerciseOf(id).id).toBe(id); expect(id).not.toBe(exercise.id); }
    }
    expect(loadText(exerciseOf('calf-raise'), 0)).toBe('Bodyweight');
    expect(loadText(exerciseOf('floor-press'), 8)).toBe('8 kg each');
    expect(clock(125)).toBe('2:05');
    for (const workout of WORKOUTS) { expect(DAYS.some((day) => day.id === workout.dayId)).toBe(true); expect(totalSets(workout)).toBeGreaterThan(6); }
  });
});
