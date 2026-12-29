// Fit it into the day (gallery page flow-sn2): from picking moments to minutes in the week, changing plans, and stopping
// early. The 3D person needs WebGL and is not drawn here.
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FitTheDay } from '../../src/features/flows/sn2';
import { doneInWeek, doneOn, launch, movesFor, reducer, screenName, slotAt, STATES, TODAY, type Action, type State } from '../../src/features/flows/sn2/model';
import { SHOWN } from '../../src/features/flows/sn2/moves3d';
import { parseExercise } from '../../src/features/shared/figure3d/exercise';

jest.mock('react-native-safe-area-context', () => ({ ...(jest.requireActual('react-native-safe-area-context') as object), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
afterEach(async () => { await cleanup(); });
const LUNCH = `lunch-${TODAY}`, run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s);

describe('fit it into the day', () => {
  test('pick moments, say what is to hand, do a snack, and see the minutes in the day and the week', async () => {
    await render(<FitTheDay initialState="start" />);
    const tap = (id: string) => fireEvent.press(screen.getByTestId(id));
    await tap('sn2-moment-kettle'); await tap('sn2-moment-lunch'); await tap('sn2-to-hand');
    expect(screen.getByTestId('sn2-moves-lunch')).toHaveTextContent('Squat, push-up, calf raise');
    await tap('sn2-kit-lunch-floor');
    expect(screen.getByTestId('sn2-moves-lunch')).toHaveTextContent('Squat, calf raise');
    await tap('sn2-use-day');
    expect(screen.getByTestId('sn2-today')).toHaveTextContent('0 of 5 minutes done');
    await tap('sn2-start');
    expect(screen.getByTestId('sn2-move-name')).toHaveTextContent('Squat');
    for (let i = 0; i < 6; i += 1) await tap('sn2-next');
    expect(screen.getByTestId('sn2-today')).toHaveTextContent('3 of 5 minutes done');
    expect(screen.getByTestId('sn2-week-sum')).toHaveTextContent('3 minutes');
    await tap('sn2-undo');
    expect(screen.getByTestId('sn2-week-sum')).toHaveTextContent('0 minutes');
  });

  test('stopping early keeps the finished minutes, and the rest can be done later', () => {
    const s = run(launch('day'), { type: 'start', key: LUNCH }, { type: 'next' }, { type: 'tick', seconds: 60 }, { type: 'next' }, { type: 'tick', seconds: 10 }, { type: 'stop' });
    expect(slotAt(s, LUNCH)).toMatchObject({ done: 1, state: 'open' });
    const back = run(s, { type: 'start', key: LUNCH });
    expect(back.session).toMatchObject({ index: 1, phase: 'ready' });
    // Past half way, the minute under way counts too.
    expect(slotAt(run(back, { type: 'next' }, { type: 'tick', seconds: 31 }, { type: 'stop' }), LUNCH)?.done).toBe(2);
  });

  test('a paused snack waits, and time away does not count', () => {
    const s = run(launch('day'), { type: 'start', key: LUNCH }, { type: 'next' }, { type: 'leave' }, { type: 'tick', seconds: 500 });
    expect(s).toMatchObject({ screen: 'day', session: { left: 60, paused: true } });
    expect(run(s, { type: 'start', key: LUNCH })).toMatchObject({ screen: 'snack', session: { left: 60, paused: false } });
  });

  test('a waiting snack keeps its minutes when another starts or the day changes', () => {
    const waiting = run(launch('day'), { type: 'start', key: LUNCH }, { type: 'next' }, { type: 'next' }, { type: 'leave' });
    for (const a of [{ type: 'start', key: `dinner-${TODAY}` }, { type: 'edit' }, { type: 'drop-moment', id: 'lunch' }] as Action[]) expect(doneOn(reducer(waiting, a).week[TODAY])).toBe(6);
  });

  test('a spare few minutes counts, and can become a moment from tomorrow', () => {
    const open = run(launch('day'), { type: 'now' }), key = open.open as string;
    const s = run(open, { type: 'start', key }, ...Array.from({ length: 4 }, (): Action => ({ type: 'next' })), { type: 'keep-time', key });
    expect(doneOn(s.week[TODAY])).toBe(7);
    expect(s.week.map((d) => d.filter((x) => x.name === 'A few minutes at midday').length)).toEqual([0, 0, 0, 1, 1, 1, 1]);
    expect(reducer(s, { type: 'undo' }).moments).toHaveLength(4);
  });

  test('moving, skipping and dropping can each be undone exactly', () => {
    const s = launch('day');
    for (const a of [{ type: 'later', key: LUNCH, name: 'This evening', at: 1200 }, { type: 'tomorrow', key: LUNCH }, { type: 'skip', key: LUNCH }, { type: 'did-it', key: LUNCH }, { type: 'drop-moment', id: 'dinner' }] as Action[]) {
      const changed = reducer(s, a);
      expect(changed.week).not.toEqual(s.week);
      expect(reducer(changed, { type: 'undo' })).toMatchObject({ week: s.week, moments: s.moments });
    }
  });

  test('changing the day leaves finished minutes and past days alone', () => {
    const s = launch('day'), after = run(s, { type: 'edit' }, { type: 'toggle-moment', id: 'kettle' }, { type: 'use-day' });
    expect(doneInWeek(after.week)).toBe(doneInWeek(s.week));
    expect(doneOn(after.week[TODAY])).toBe(doneOn(s.week[TODAY]));
    expect(after.week[TODAY + 1].some((x) => x.moment === 'kettle')).toBe(false);
  });

  test('moves only ask for what is to hand, and the person can show each of them', () => {
    expect(movesFor([], 4)).toEqual(['squat', 'calf-raise', 'squat', 'calf-raise']);
    expect(movesFor(['dumbbells', 'floor'], 6)).not.toContain('reverse-lunge');
    for (const move of Object.values(SHOWN)) expect(parseExercise(move)).toMatchObject({ ok: true });
  });

  test('every named state opens on its own screen', () => {
    for (const name of Object.keys(STATES)) expect(screenName(launch(name))).toBeTruthy();
    expect(launch('nonsense')).toEqual(launch('day'));
  });
});
