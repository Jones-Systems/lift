// One step at a time: the same plan, workout and history with less on each screen.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { HowMuchFirst } from '../../src/whole/areas/steps/HowMuch';
import { stepsOn, turnSteps } from '../../src/whole/areas/steps/on';
import { gains } from '../../src/whole/areas/steps/Progress';
import { amountOf, doThis, saySetAloud } from '../../src/whole/areas/steps/say';
import { addDays, TODAY } from '../../src/whole/core/dates';
import { cuesFor, fromFirst } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers({ now: Date.UTC(2027, 0, 6, 12) }); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const open = (at: string, state?: string, more: (f: Facts) => Partial<Facts> = () => ({})) => render(<WholeApp start={() => { const s = launch(at, state), on = { ...s, ...turnSteps(s, true) }; return { ...on, ...more(on) }; }} />);
const pass = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); }), press = async (id: string) => { await pass(700); await fireEvent.press(screen.getByTestId(id)); };
const words = (id: string) => screen.getByTestId(id).props.children;

describe('screens', () => {
  test.each(['today', 'progress', 'more', 'steps-list', 'steps-later', 'steps-week', 'steps-numbers', 'how-much', 'workout', 'pause', 'finish'])('%s opens', async (name) => { await open(name, name === 'steps-numbers' ? undefined : 'start'); expect(screen.toJSON()).toBeTruthy(); });
  test('three tabs, and Coach says its name', async () => {
    await open('today'); expect(screen.getAllByRole('tab').map((x) => x.props.accessibilityLabel)).toEqual(['Today', 'Progress', 'More']); expect(screen.getAllByTestId('coach-button')).toHaveLength(1); expect(screen.getByText('Ask Coach')).toBeTruthy();
    await press('tab-more'); await press('more-people'); expect(screen.getByTestId('tab-more').props.accessibilityState?.selected ?? screen.getByTestId('tab-more').props['aria-selected']).toBe(true); await press('tab-more'); expect(screen.getByTestId('more-week')).toBeTruthy();
  });
  test('someone told to see a doctor first is never offered a start', async () => { await open('today', 'hold'); expect(screen.queryByTestId('start')).toBeNull(); expect(screen.queryByTestId('steps-later')).toBeNull(); expect(screen.getByText('See a doctor first')).toBeTruthy(); });
});

describe('a workout', () => {
  test('a rest that is over waits, and the next set starts only when asked', async () => {
    await open('today'); await press('start'); expect(words('do-this')).toBe('10 times with 25 lb'); await press('log');
    expect(words('saved')).toBe('10 times with 25 lb'); await pass(200_000); expect(screen.getByText('Ready when you are')).toBeTruthy(); expect(screen.queryByTestId('log')).toBeNull();
    await press('skip-rest'); expect(words('set-now')).toBe('Set 2 of 3');
  });
  test('a whole workout, from Start to Today, with one button', async () => {
    await open('today'); await press('start'); let sets = 0;
    while (screen.queryByTestId('log')) { await press('log'); sets += 1; if (screen.queryByTestId('skip-rest')) await press('skip-rest'); }
    expect(sets).toBe(13); expect(screen.getByText(/^13 sets in/)).toBeTruthy(); expect(screen.getByText('That’s 2 of 3 workouts this week.')).toBeTruthy();
    await press('finish-done'); expect(screen.getByText('Well done, Alex')).toBeTruthy(); expect(screen.queryByTestId('start')).toBeNull();
  });
  test('numbers change only when saved, before a set and after it', async () => {
    await open('today'); await press('start'); await press('numbers'); await press('how-many-down'); await press('sheet-close'); expect(words('do-this')).toBe('10 times with 25 lb');
    await press('numbers'); await press('how-many-down'); await press('how-heavy-up'); await press('numbers-save'); expect(words('do-this')).toBe('9 times with 30 lb');
    await press('log'); await press('fix'); await press('how-many-down'); await press('numbers-save'); expect(words('saved')).toBe('8 times with 30 lb');
  });
  test('a pause offers help, and stopping keeps what was done', async () => {
    await open('today'); await press('start'); await press('log'); await press('pause'); for (const id of ['hurts', 'unwell', 'skip', 'ask-coach']) expect(screen.getByTestId(id)).toBeTruthy();
    await press('end-save'); expect(screen.getByText(/^Well done/)).toBeTruthy(); expect(screen.getByText(/^1 set in/)).toBeTruthy();
  });
  test('an exercise that should be left alone is stopped here too', async () => { await open('workout', 'sore'); expect(screen.getByTestId('check')).toBeTruthy(); expect(screen.queryByTestId('log')).toBeNull(); });
});

describe('not today', () => {
  test('makes today shorter', async () => { await open('today'); await press('steps-later'); await press('later-short'); await press('later-do'); expect(screen.getByText('About 20 minutes. 3 exercises.')).toBeTruthy(); await press('undo'); expect(screen.getByText('About 35 minutes. 5 exercises.')).toBeTruthy(); });
  test('moves to a free day only after agreeing', async () => {
    const day = addDays(TODAY, 1); await open('today'); await press('steps-later'); await press(`later-day-${day}`); expect(screen.getByTestId('start', { includeHiddenElements: true })).toBeTruthy();
    await press('later-do'); expect(screen.queryByTestId('start')).toBeNull(); await press('undo'); expect(screen.getByTestId('start')).toBeTruthy();
  });
});

describe('how much on each screen', () => {
  test('turning it off brings everything back, and changes no facts', async () => {
    await open('how-much'); await press('way-all'); await press('how-much-save'); expect(screen.getByTestId('tab-plan')).toBeTruthy();
    const f = sample(), on = turnSteps(f, true); expect(stepsOn(on)).toBe(true); expect({ ...on, areas: f.areas }).toEqual(f); expect(turnSteps(f, false)).toBe(f);
  });
  test('first launch asks without choosing for anyone, and the answer is kept', async () => {
    const done = jest.fn(); await render(<HowMuchFirst name="Full body" id="goblet-squat" onDone={done} />); await press('how-much-next'); expect(done).not.toHaveBeenCalled();
    await press('way-steps'); expect(done).not.toHaveBeenCalled(); await press('how-much-next'); expect(done).toHaveBeenCalledWith(true);
    expect(stepsOn(fromFirst(sample(), { name: '', planName: 'Full body', minutes: 20, days: ['wed'], units: 'lb', onHold: false, moves: [], areas: { steps: { on: true } } }))).toBe(true);
  });
});

describe('words', () => {
  test('a set is one plain sentence', () => {
    expect(doThis({ reps: 1, load: null }, 'goblet-squat', 'lb')).toBe('1 time'); expect(amountOf({ secs: 30, load: null }, 'forearm-plank')).toBe('For 30 seconds'); expect(doThis({ reps: 10, load: 20 }, 'floor-press', 'lb')).toBe('10 times with 20 lb in each hand');
  });
  test('what is said out loud keeps every cue and adds no advice', () => {
    const cues = cuesFor(sample(), 'goblet-squat').map((x) => x.text), said = saySetAloud('goblet-squat', { reps: 10, load: 25 }, 1, 3, cues, 'lb').join(' ').toLowerCase(); for (const cue of cues) expect(said).toContain(cue.toLowerCase()); expect(said).toContain('25 pounds');
  });
  test('a gain compares the first time with the last', () => { const up = gains(sample()); expect(up.length).toBeGreaterThan(0); for (const x of up) expect(x.to).toBeGreaterThan(x.from); });
});
