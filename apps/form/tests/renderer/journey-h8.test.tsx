import { describe, expect, test } from '@jest/globals';
import { contrastRatio } from '../../src/features/shared/contrast';
import { buckets, history, moves, today, workouts, type MoveId } from '../../src/journeys/h8/data/sample';
import { doneSets, initialState, nextOpen, reduce } from '../../src/journeys/h8/data/state';
import { open, screens } from '../../src/journeys/h8/routes';
import { palettes } from '../../src/journeys/h8/theme.tokens';

describe('H8 colours', () => {
  test('text passes with room to spare in Composed and passes in Friendly', () => {
    for (const [look, least] of [['composed', 5.5], ['friendly', 4.5]] as const) {
      const c = palettes[look];
      const pairs = [
        ...[c.page, c.raised, c.sunk].flatMap(ground => [[c.ink, ground], [c.soft, ground], [c.accentInk, ground]]),
        [c.onAction, c.action], [c.onAction, c.actionPressed],
        ...[c.deep, c.deepLo].flatMap(ground => [[c.onDeep, ground], [c.onDeepSoft, ground], [c.onDeepAccent, ground]]),
        ...[c.rest, c.restLo].flatMap(ground => [[c.onDeep, ground], [c.onDeepSoft, ground]]),
      ];
      expect(pairs.map(([ink, ground]) => ({ look, ink, ground, ratio: contrastRatio(ink, ground) })).filter(p => p.ratio < least)).toEqual([]);
      for (const mark of [c.chart, c.chart2, c.chart3]) expect(contrastRatio(mark, c.page)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('H8 state', () => {
  test('no address starts a workout, and only a deliberate begin does', () => {
    for (const screen of ['today', 'confirm', 'plan', 'progress', 'settings']) {
      expect(open(new URLSearchParams({ screen })).state.live).toBeNull();
    }
    expect(reduce(initialState(), { type: 'begin', workout: 'full' }).live?.workout.name).toBe(workouts.full.name);
    expect(open(new URLSearchParams({ screen: 'not-a-screen' })).route.screen).toBe('today');
    expect(Object.keys(screens)).toContain('choose');
  });

  test('changing any setting keeps the workout, the plan and the history', () => {
    const { state } = open(new URLSearchParams({ screen: 'set' }));
    let next = reduce(state, { type: 'settings', patch: { look: 'friendly' } });
    next = reduce(next, { type: 'settings', patch: { detail: 'advanced', textSize: 'largest' } });
    next = reduce(next, { type: 'settings', patch: { figure: { shown: false, moving: false, shade: 'ink' } } });
    next = reduce(next, { type: 'arrange', sections: [...state.settings.arrangement].reverse() });
    expect(next.live).toBe(state.live);
    expect(next.plan).toBe(state.plan);
    expect(next.history).toBe(state.history);
    expect(next.settings).toMatchObject({ look: 'friendly', detail: 'advanced', textSize: 'largest' });
  });

  test('logging moves on, undo steps back, and finishing records exactly what was done', () => {
    let state = reduce(initialState(), { type: 'begin', workout: 'full' });
    state = reduce(state, { type: 'log', set: { reps: 10, load: 35 } });
    expect(state.live).toMatchObject({ at: { move: 0, set: 1 }, last: '0-0', rest: { seconds: 75 } });
    const undone = reduce(state, { type: 'undo' });
    expect(undone.live).toMatchObject({ at: { move: 0, set: 0 }, rest: null, logged: {} });
    state = reduce(state, { type: 'log', set: { reps: 8, load: 40 } });
    expect(doneSets(state.live!)).toBe(2);
    expect(nextOpen(state.live!, { move: 0, set: 0 })).toEqual({ move: 0, set: 2 });
    state = reduce(state, { type: 'finish' });
    expect(state.live).toBeNull();
    expect(state.history[0]).toMatchObject({ id: 'today', date: today, weight: 670, reps: 18 });
    expect(state.finished?.ornament).toEqual({ plan: [3, 3, 3, 3, 2], done: [2, 0, 0, 0, 0] });
  });
});

describe('H8 sample', () => {
  test('chart totals are the history added up, and every movement can be swapped for a real one', () => {
    const lifetime = buckets(history, 'lifetime');
    expect(lifetime.reduce((n, b) => n + b.weight, 0)).toBe(history.reduce((n, e) => n + e.weight, 0));
    expect(lifetime.reduce((n, b) => n + b.workoutMinutes + b.snackMinutes, 0)).toBe(history.reduce((n, e) => n + e.minutes, 0));
    expect(buckets(history, 'week').filter(b => b.current)).toHaveLength(1);
    for (const move of Object.values(moves)) for (const swap of move.swaps) expect(moves[swap as MoveId]).toBeDefined();
  });
});
