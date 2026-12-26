import { describe, expect, test } from '@jest/globals';
import { chartPoints, chartTotal, entryVolume, liftedExercises, SAMPLE_HISTORY } from '../../src/themes/core/history';
import { EXERCISES, EXERCISE_IDS, loadText, setText, SNACKS } from '../../src/themes/core/library';
import {
  canStep, currentItem, elapsedMs, itemSummary, launchState, reducer, restMsLeft, restNotes, screenName, setsDone, toldToStop, workoutMinutes, workoutSets,
  type Action, type State,
} from '../../src/themes/core/model';

const T = 1_000_000;
const run = (state: State, ...actions: Action[]) => actions.reduce(reducer, state);
const begun = () => run(launchState('today', undefined, T), { type: 'ready', id: 'wed' }, { type: 'start', now: T });

describe('themed app model', () => {
  test('opening the Workout tab or choosing a workout never starts one', () => {
    const opened = run(launchState('today', undefined, T), { type: 'tab', to: 'workout' });
    expect(opened.session).toBeNull();
    expect(screenName(opened)).toBe('workout-ready');
    expect(run(opened, { type: 'ready', id: 'fri' }).session).toBeNull();
    expect(launchState('workout', undefined, T).session).toBeNull();
    expect(begun().session?.phase).toBe('work');
  });

  test('logging every set rests between them, finishes once, and saves what was lifted', () => {
    let state = begun();
    const total = workoutSets(state.session!.items);
    for (let n = 1; n <= total; n += 1) {
      state = run(state, { type: 'log-set', now: T + n * 1000 });
      expect(setsDone(state.session!)).toBe(n);
      if (n < total) {
        expect(state.session!.phase).toBe('rest');
        // A second tap while resting logs nothing.
        expect(run(state, { type: 'log-set', now: T })).toBe(state);
        state = run(state, { type: 'end-rest' });
      }
    }
    expect(state.session!.phase).toBe('finished');
    const saved = run(state, { type: 'save', to: 'history', feeling: 'good' });
    expect(saved.session).toBeNull();
    expect(screenName(saved)).toBe('history');
    expect(saved.history).toHaveLength(SAMPLE_HISTORY.length + 1);
    expect(saved.history[0].id).toBe(saved.freshEntryId);
    expect(entryVolume(saved.history[0])).toBeGreaterThan(1000);
  });

  test('people can step back and forth during rest without logging or losing anything', () => {
    const resting = run(begun(), { type: 'log-set', now: T });
    expect(resting.session!.at).toEqual({ item: 0, set: 1 });
    const back = run(resting, { type: 'step', direction: -1 });
    expect(back.session!.at).toEqual({ item: 0, set: 0 });
    expect(setsDone(back.session!)).toBe(1);
    expect(canStep(back.session!, -1)).toBe(false);
    expect(run(back, { type: 'step', direction: 1 }).session!.at).toEqual({ item: 0, set: 1 });
    expect(restNotes(resting.session!).length).toBeGreaterThan(3);
  });

  test('a pause stops both clocks and resuming gives the rest back', () => {
    const resting = run(begun(), { type: 'log-set', now: T + 10_000 });
    const paused = run(resting, { type: 'pause', now: T + 30_000 });
    expect(restMsLeft(paused.session!, T + 900_000)).toBe(40_000);
    expect(elapsedMs(paused.session!, T + 900_000)).toBe(30_000);
    const resumed = run(paused, { type: 'resume', now: T + 100_000 });
    expect(restMsLeft(resumed.session!, T + 100_000)).toBe(40_000);
    expect(elapsedMs(resumed.session!, T + 100_000)).toBe(30_000);
  });

  test('stopping before any set saves nothing; stopping early saves only what was logged', () => {
    const closed = run(begun(), { type: 'finish', now: T });
    expect(closed.session).toBeNull();
    expect(closed.history).toHaveLength(SAMPLE_HISTORY.length);
    const early = run(begun(), { type: 'log-set', now: T }, { type: 'finish', now: T + 5000 }, { type: 'save', to: 'today' });
    expect(early.history[0].items).toEqual([{ exerciseId: 'goblet-squat', sets: [{ reps: 10, kg: 10 }] }]);
  });

  test('a workout ended by mistake can be opened again with everything still logged', () => {
    const early = run(begun(), { type: 'log-set', now: T }, { type: 'finish', now: T + 5000 });
    const back = run(early, { type: 'reopen', now: T + 65_000 });
    expect(back.session).toMatchObject({ phase: 'work', at: { item: 0, set: 1 }, endedAt: null });
    expect(setsDone(back.session!)).toBe(1);
    expect(elapsedMs(back.session!, T + 65_000)).toBe(5000);
    // After the very last set, that set is open again, so the workout can be finished as usual.
    const total = workoutSets(begun().session!.items);
    let all = begun();
    for (let n = 0; n < total; n += 1) all = run(all, { type: 'log-set', now: T }, { type: 'end-rest' });
    const reopened = run(all, { type: 'reopen', now: T });
    expect(setsDone(reopened.session!)).toBe(total - 1);
    expect(run(reopened, { type: 'log-set', now: T }).session!.phase).toBe('finished');
  });

  test('an exercise snack added by mistake can be taken back', () => {
    const start = launchState('today', undefined, T);
    const added = run(start, { type: 'snack', snack: SNACKS[0] });
    expect(added.history).toHaveLength(start.history.length + 1);
    expect(run(added, { type: 'undo' }).history).toEqual(start.history);
  });

  test('swapping mid-workout keeps the sets already logged', () => {
    const swapped = run(begun(), { type: 'log-set', now: T }, { type: 'swap-now', exerciseId: 'glute-bridge' });
    expect(setsDone(swapped.session!)).toBe(1);
    expect(currentItem(swapped.session!).exerciseId).toBe('glute-bridge');
    expect(currentItem(swapped.session!).sets).toHaveLength(2);
  });

  test('pausing for help opens the coach with the workout safe, and its offers change the workout', () => {
    const asked = run(begun(), { type: 'log-set', now: T }, { type: 'ask', reason: 'unwell', now: T + 1000 });
    expect(asked.tab).toBe('coach');
    expect(asked.session!.phase).toBe('paused');
    const told = run(asked, { type: 'say', text: 'Make the rest lighter', now: T + 1500 });
    const offer = told.chat[told.chat.length - 1];
    expect(offer.offer?.kind).toBe('lighter');
    const lighter = run(told, { type: 'take-offer', id: offer.id, now: T + 2000 });
    expect(lighter.session!.phase).toBe('work');
    expect(lighter.session!.items[0].sets.map((set) => set.kg)).toEqual([10, 9.5, 11]);
    const dizzy = run(asked, { type: 'say', text: 'I feel dizzy', now: T + 1500 });
    expect(dizzy.chat[dizzy.chat.length - 1].text).toMatch(/stop and sit down/);
    expect(toldToStop(dizzy)).toBe(true);
    expect(toldToStop(told)).toBe(false);
    // Said while the workout is still running, it pauses the clock too, and only offers to save when there is something to save.
    const running = run(begun(), { type: 'say', text: 'I feel dizzy', now: T + 5000 });
    expect(running.session).toMatchObject({ phase: 'paused', pausedAt: T + 5000 });
    expect(running.chat[running.chat.length - 1].offer?.label).toBe('Stop for today');
    expect(dizzy.chat[dizzy.chat.length - 1].offer?.label).toBe('Save and stop here');
  });

  test('plan edits change the workout and can be undone', () => {
    const start = launchState('plan', undefined, T);
    const swapped = run(start, { type: 'plan-swap', workoutId: 'wed', key: 'wed-1', exerciseId: 'split-squat' });
    expect(swapped.plan[0].items[0]).toMatchObject({ exerciseId: 'split-squat' });
    expect(run(swapped, { type: 'undo' }).plan).toEqual(start.plan);
    const edited = run(start, { type: 'plan-set', workoutId: 'wed', key: 'wed-1', index: 0, field: 'kg', direction: 1 }, { type: 'plan-add-set', workoutId: 'wed', key: 'wed-1' });
    expect(edited.plan[0].items[0].sets.map((set) => set.kg)).toEqual([10.5, 12, 14, 14]);
    expect(workoutMinutes(start.plan[0].items)).toBe(35);
  });

  test('no load is ever written as zero kilograms', () => {
    for (const id of EXERCISE_IDS) {
      expect(loadText(id, 0)).toBe('bodyweight');
      expect(setText(id, { reps: 8, kg: 0 })).not.toMatch(/\b0 kg/);
      expect(EXERCISES[id].swaps.length).toBeGreaterThan(0);
      expect(EXERCISES[id].swaps).not.toContain(id);
    }
    expect(itemSummary({ exerciseId: 'calf-raise', sets: [{ reps: 12, kg: 0 }] })).toBe('1 set of 12, bodyweight');
  });

  test('chart ranges add up: filters split the total and snacks add minutes, never weight', () => {
    const all = chartTotal(chartPoints(SAMPLE_HISTORY, 'weight', 'lifetime'));
    const split = liftedExercises(SAMPLE_HISTORY).reduce((sum, id) => sum + chartTotal(chartPoints(SAMPLE_HISTORY, 'weight', 'lifetime', id)), 0);
    expect(Math.abs(all - split)).toBeLessThan(50);
    expect(all).toBe(Math.round(SAMPLE_HISTORY.reduce((sum, entry) => sum + entryVolume(entry), 0)));
    expect(chartTotal(chartPoints(SAMPLE_HISTORY, 'weight', 'month', 'snacks'))).toBe(0);
    expect(chartTotal(chartPoints(SAMPLE_HISTORY, 'minutes', 'month', 'snacks'))).toBeGreaterThan(0);
    expect(chartPoints(SAMPLE_HISTORY, 'weight', 'week')).toHaveLength(7);
  });
});
