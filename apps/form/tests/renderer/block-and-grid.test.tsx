// Bold Block (theme 05) and Precision Grid (theme 06): the behaviour under both designs, then every screen of each one.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import type { ScreenId } from '../../src/types';
import BoldBlock from '../../src/variants/boldblock';
import PrecisionGrid from '../../src/variants/precisiongrid';
import { countSets, EXERCISE_LIST, EXERCISES, clipFor, kgText, movesWeight, PAST, setsText, TODAY_DATE, UPCOMING, WEEK } from '../../src/variants/session/catalog';
import {
  allSpots, elapsedSeconds, finishFacts, initialState, inWorkout, LAUNCH_STATES, launchState, loggedAt, moveSets, reduce, REST_SECONDS, restSeconds, screenName, spotLabel,
  type Action, type State,
} from '../../src/variants/session/model';
import { historyGroups, series, totals, weekTotals } from '../../src/variants/session/progress';
import { themedVariant } from '../../src/variants/themed';

const NOW = 1_000_000_000;
const run = (state: State, ...actions: Action[]) => actions.reduce(reduce, state);
const started = () => run(initialState(), { type: 'start', now: NOW });

describe('the workout', () => {
  test('opening Workout never starts one; only Start does, and it records nothing', () => {
    const opened = run(initialState(), { type: 'go', to: 'workout' });
    expect(opened.session).toBeNull();
    expect(screenName(opened)).toBe('Workout ready');
    const state = started();
    expect(inWorkout(state)).toBe(true);
    expect(state.session?.logged).toEqual([]);
    expect(state.entries).toHaveLength(PAST.length);
  });

  test('logging a set keeps its own reps and weight, rests, and moves to the next set', () => {
    const state = run(started(), { type: 'nudge', field: 'kg', by: 1 }, { type: 'nudge', field: 'reps', by: -1 }, { type: 'log', now: NOW });
    expect(loggedAt(state.session, { move: 0, set: 0 })).toMatchObject({ reps: 9, kg: 11 });
    expect(state.session).toMatchObject({ status: 'resting', spot: { move: 0, set: 1 }, draft: { reps: 10, kg: 12 }, beat: 1 });
    expect(restSeconds(state.session!, NOW + 10_000)).toBe(REST_SECONDS - 10);
    // A second tap while resting records nothing more.
    expect(run(state, { type: 'log', now: NOW })).toBe(state);
    expect(spotLabel(state)).toMatchObject({ exercise: 'Goblet squat', set: 'Set 2 of 3' });
  });

  test('people can step back, change a logged set, and undo', () => {
    const logged = run(started(), { type: 'log', now: NOW }, { type: 'rest-done' });
    const back = run(logged, { type: 'step', by: -1 });
    expect(back.session).toMatchObject({ spot: { move: 0, set: 0 }, draft: { reps: 10, kg: 10 }, status: 'active' });
    const changed = run(back, { type: 'nudge', field: 'reps', by: 1 }, { type: 'log', now: NOW });
    expect(changed.session?.logged).toHaveLength(1);
    expect(loggedAt(changed.session, { move: 0, set: 0 })?.reps).toBe(11);
    expect(run(changed, { type: 'undo-log' }).session?.logged).toHaveLength(0);
    // Stepping off either end stays put.
    expect(run(started(), { type: 'step', by: -1 }).session?.spot).toEqual({ move: 0, set: 0 });
  });

  test('a skipped set comes round again before the workout is finished', () => {
    let state = run(started(), { type: 'skip-move' });
    expect(state.session?.spot).toEqual({ move: 1, set: 0 });
    for (let index = 0; index < 8; index += 1) state = run(state, { type: 'log', now: NOW }, { type: 'rest-done' });
    expect(state.session).toMatchObject({ status: 'active', spot: { move: 0, set: 0 } });
  });

  test('pausing stops both clocks and resuming carries on from the same place', () => {
    const resting = run(started(), { type: 'log', now: NOW + 30_000 });
    const paused = run(resting, { type: 'pause', now: NOW + 40_000 });
    expect(screenName(paused)).toBe('Workout paused');
    expect(elapsedSeconds(paused.session!, NOW + 900_000)).toBe(40);
    expect(restSeconds(paused.session!, NOW + 900_000)).toBe(50);
    const resumed = run(paused, { type: 'resume', now: NOW + 900_000 });
    expect(restSeconds(resumed.session!, NOW + 910_000)).toBe(40);
    expect(elapsedSeconds(resumed.session!, NOW + 910_000)).toBe(50);
  });

  test('rest can be made longer or shorter, and cutting it to nothing ends it', () => {
    const resting = run(started(), { type: 'log', now: NOW });
    expect(restSeconds(run(resting, { type: 'rest-by', seconds: 15, now: NOW }).session!, NOW)).toBe(75);
    expect(run(resting, { type: 'rest-by', seconds: -15, now: NOW + 50_000 }).session?.status).toBe('active');
  });

  test('the last set finishes the workout, saves it once and offers its history entry', () => {
    let state = started();
    const sets = moveSets(state.plan);
    for (let index = 0; index < sets; index += 1) state = run(state, { type: 'log', now: NOW + 1_800_000 }, { type: 'rest-done' });
    expect(state.session?.status).toBe('complete');
    expect(state.entries).toHaveLength(PAST.length + 1);
    expect(state.groupDone).toBe(15);
    const facts = finishFacts(state)!;
    expect(facts).toMatchObject({ sets: 11, exercises: 5, minutes: 30 });
    expect(facts.kg).toBe(movesWeight(state.plan.moves));
    const history = run(state, { type: 'leave-finish', to: 'history' });
    expect(history).toMatchObject({ tab: 'progress', session: null, history: { open: true, entry: facts.entry.id } });
  });

  test('finishing early keeps what was done, and finishing with nothing saves nothing', () => {
    const early = run(started(), { type: 'log', now: NOW }, { type: 'finish', now: NOW + 300_000 });
    expect(finishFacts(early)).toMatchObject({ sets: 1, line: 'Every set you did counts.' });
    const none = run(started(), { type: 'finish', now: NOW });
    expect(none).toMatchObject({ tab: 'today', session: null });
    expect(none.entries).toHaveLength(PAST.length);
  });

  test('lighter only changes the sets still to do; a swap starts that exercise fresh', () => {
    const one = run(started(), { type: 'log', now: NOW }, { type: 'rest-done' });
    const lighter = run(one, { type: 'lighter' });
    expect(lighter.plan.moves[0].sets.map((set) => set.kg)).toEqual([10, 10, 11]);
    const swapped = run(one, { type: 'swap', move: 0, to: 'bodyweight-squat' });
    expect(swapped.session).toMatchObject({ spot: { move: 0, set: 0 }, logged: [] });
    expect(swapped.plan.moves[0].sets).toHaveLength(3);
  });
});

describe('the plan', () => {
  test('editing changes a copy: Cancel leaves the workout alone and Save keeps the change', () => {
    const editing = run(initialState(), { type: 'edit' }, { type: 'edit-set', move: 0, set: 1, field: 'kg', by: 1 }, { type: 'edit-sets', move: 3, by: 1 }, { type: 'edit-move', move: 0, by: 1 });
    expect(editing.editing?.moves.map((move) => move.exercise).slice(0, 2)).toEqual(['floor-press', 'goblet-squat']);
    expect(run(editing, { type: 'edit-cancel' }).plan).toBe(initialState().plan);
    const saved = run(editing, { type: 'edit-save' });
    expect(saved.plan.moves[1].sets.map((set) => set.kg)).toEqual([10, 13, 14]);
    expect(countSets(saved.plan.moves)).toBe(12);
  });

  test('a workout always keeps one exercise, and is never edited while under way', () => {
    let state = run(initialState(), { type: 'edit' });
    for (let index = 0; index < 8; index += 1) state = run(state, { type: 'edit-remove', move: 0 });
    expect(state.editing?.moves).toHaveLength(1);
    expect(run(started(), { type: 'edit' }).editing).toBeNull();
  });

  test('every exercise can be shown moving and every swap exists', () => {
    for (const item of EXERCISE_LIST) {
      expect(clipFor(item.id)?.keys.length).toBeGreaterThan(2);
      expect(item.swaps.length).toBeGreaterThan(0);
      for (const id of item.swaps) expect(EXERCISES[id]).toBeDefined();
    }
    expect(UPCOMING).toHaveLength(3);
    expect(kgText(0)).toBe('bodyweight');
    expect(setsText([{ reps: 10, kg: 0 }, { reps: 8, kg: 0 }])).toBe('2 sets of 8 to 10');
  });
});

describe('progress', () => {
  const all = { area: 'all', minutes: 'all' } as const;
  test('the week chart, the week strip and the history agree', () => {
    const week = series(PAST, { range: 'week', measure: 'minutes', ...all });
    expect(week.points.map((point) => point.value > 0)).toEqual(WEEK.map((day) => day.kind === 'done' || day.kind === 'snack'));
    expect(week.total).toBe(weekTotals(PAST).minutes);
    expect(historyGroups(PAST)[0].entries.reduce((sum, entry) => sum + entry.minutes, 0)).toBe(week.total);
    expect(week.points[1].snacks).toBe(week.points[1].value);
    expect(PAST.every((entry) => entry.date < TODAY_DATE)).toBe(true);
  });

  test('lifetime adds up to every kilo, and the filters split the total', () => {
    const lifetime = (area: 'all' | 'legs' | 'push' | 'pull') => series(PAST, { range: 'lifetime', measure: 'weight', minutes: 'all', area }).total;
    expect(lifetime('all')).toBe(totals(PAST).kg);
    expect(lifetime('legs') + lifetime('push') + lifetime('pull')).toBe(lifetime('all'));
    const minutes = (filter: 'all' | 'workouts' | 'snacks') => series(PAST, { range: 'month', measure: 'minutes', area: 'all', minutes: filter }).total;
    expect(minutes('workouts') + minutes('snacks')).toBe(minutes('all'));
    expect(minutes('snacks')).toBeGreaterThan(0);
  });
});

describe('the coach', () => {
  test('answers a suggestion or typed words, ignores nothing at all, and is careful about pain', () => {
    const asked = run(initialState(), { type: 'compose', text: 'My knee hurts' }, { type: 'send' });
    expect(asked.composer).toBe('');
    expect(asked.chat[1].text).toMatch(/stop anything that hurts/i);
    expect(run(initialState(), { type: 'send' }).chat).toHaveLength(0);
  });
});

describe.each([{ name: 'Bold Block', Design: BoldBlock, id: 't05' }, { name: 'Precision Grid', Design: PrecisionGrid, id: 't06' }])('$name', ({ Design, id }) => {
  beforeEach(() => {
    jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width: 390, height: 844, scale: 3, fontScale: 1 }) as ReturnType<typeof Dimensions.get>);
  });
  afterEach(async () => { await cleanup(); });

  const places: [ScreenId, string | undefined][] = [
    ['today', undefined], ['today', 'during'], ['plan', undefined], ['plan', 'open'], ['plan', 'edit'], ['plan', 'swap'], ['workout', undefined], ['workout', 'active'],
    ['workout', 'rest'], ['workout', 'paused'], ['workout', 'help'], ['workout', 'finished'], ['progress', undefined], ['progress', 'minutes'], ['progress', 'history'],
    ['progress', 'entry'], ['coach', undefined], ['coach', 'ask'],
  ];
  test('covers every named starting point', () => {
    expect(new Set(places.map(([, state]) => state).filter(Boolean))).toEqual(new Set(LAUNCH_STATES));
  });

  test.each(places)('%s %s opens with a heading and named controls', async (tab, state) => {
    await render(<Design initialScreen={tab} initialState={state} />);
    expect(screen.getByTestId(`${id}-root`)).toBeTruthy();
    expect(screen.getAllByRole('header').length).toBeGreaterThan(0);
    for (const button of screen.getAllByRole('button')) expect(String(button.props.accessibilityLabel ?? '').trim()).not.toBe('');
  });

  test('the Workout tab names the workout and its exercises, and waits for Start', async () => {
    const seen: string[] = [];
    await render(<Design onScreenChange={(name) => seen.push(name)} />);
    await fireEvent.press(screen.getByTestId(`${id}-tab-workout`));
    expect(seen).toEqual(['workout']);
    expect(screen.getAllByText(/Full-body strength/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /^Log set/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Start workout' }));
    expect(screen.getByRole('button', { name: /^Log set/ })).toBeTruthy();
  });
});

test('only a build or address that chooses theme 05 or 06 gets one of these designs', () => {
  expect(themedVariant()).toBeNull();
  expect(allSpots(initialState().plan)).toHaveLength(11);
  expect(launchState('today', 'not-a-state', NOW).session).toBeNull();
});
