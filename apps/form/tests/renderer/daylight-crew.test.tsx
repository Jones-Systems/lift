// Together: every screen opens, a workout runs from Start to the end, nothing is shared by itself, a change can be put back, and limits are kept.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { crew } from '../../src/daylight/crew';
import { markAt } from '../../src/daylight/crew/Lane';
import { answer } from '../../src/daylight/crew/talk';
import { Host } from '../../src/daylight/shared/Host';
import { screens } from '../../src/whole/areas';
import { movementById } from '../../src/movements/data/movements';
import { limits, sayLimit, type LimitId, type LimitWord } from '../../src/whole/core/care';
import { nameOf } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
Object.assign(screens, crew.screens);
type Make = (f: ReturnType<typeof launch>) => ReturnType<typeof launch>;
const open = (at?: string, state?: string, p?: Record<string, string>, make: Make = (f) => f) => render(<Host version={crew} start={() => make(launch(at, state, false, p))} />);
const first = () => render(<Host version={crew} start={() => launch(null, null, true, {})} />);
/** Taps through the questions, with an answer for each one that is not given. */
const walk = async (to: string, given: Record<string, string[]> = {}) => {
  const say: Record<string, string[]> = { name: [], goals: ['goal-stronger'], experience: ['level-some'], about: ['age-55', 'weight-skip', 'skip-yes'], limits: ['limit-none'], careful: ['area-none'], places: ['place-home'], 'gear-home': ['gear-none'], week: ['day-mon', 'day-thu'], time: ['time-20'], plan: [], save: [], ...given }; await tap('first-start');
  for (const page of Object.keys(say)) { if (screen.queryByTestId(`first-${to}`)) return; expect(screen.getByTestId(`first-${page}`)).toBeTruthy(); for (const id of say[page]) await tap(id); await tap('first-next'); }
};
const hard = (limit: LimitId, word: LimitWord = 'cant'): Make => (f) => ({ ...f, profile: sayLimit(f.profile, limit, word) });
const ids = (match: RegExp, cut: number) => screen.queryAllByTestId(match).map((x) => String(x.props.testID).slice(cut));
const tap = async (id: string) => { await fireEvent.press(screen.getAllByTestId(id).at(-1)!); };
afterEach(async () => { jest.useRealTimers(); await cleanup(); });

test.each(Object.entries(crew.screens).flatMap(([name, def]) => [undefined, ...Object.keys(def.states ?? {})].map((state) => [name, state] as const)))('%s opens (%s)', async (name, state) => {
  await open(name, state); expect(screen.getByTestId('form-app')).toBeTruthy(); expect(screen.queryByTestId('placeholder-screen')).toBeNull();
});

describe('a workout', () => {
  test('runs from Start to the end, and stays private unless someone is chosen', async () => {
    jest.useFakeTimers(); await open(); await tap('start'); expect(screen.getByText('Only you see this')).toBeTruthy();
    for (let i = 0; i < 13; i += 1) { await tap('log'); if (i < 12) await tap('skip-rest'); }
    await act(async () => { jest.advanceTimersByTime(3000); });
    expect(screen.getByTestId('finish')).toBeTruthy(); expect(screen.getByText('Keep it to myself')).toBeTruthy();
    await tap('finish-done'); expect(screen.getByText('Full body, done')).toBeTruthy(); expect(screen.queryByTestId(/^given-/)).toBeNull();
  });
  test('goes to the people who were chosen, and can be taken back', async () => {
    await open('finish'); await tap('to-jo'); await tap('finish-done'); expect(screen.getByText('You shared this with Jo')).toBeTruthy();
    await tap('undo'); expect(screen.queryByText('You shared this with Jo')).toBeNull();
  });
  test('shows a cheer only during a rest, and only from someone who can see it', async () => {
    jest.useFakeTimers(); await open('workout', 'rest'); await act(async () => { jest.advanceTimersByTime(3000); }); expect(screen.getByTestId('cheer-in')).toBeTruthy();
    await tap('skip-rest'); expect(screen.queryByTestId('cheer-in')).toBeNull();
  });
});
test('a swapped movement can be put back', async () => {
  await open('day'); await tap('move-goblet-squat'); await tap('swap-goblet-squat'); const first = screen.getAllByTestId(/^pick-/)[0]; await fireEvent.press(first);
  expect(screen.queryByTestId('move-goblet-squat')).toBeNull(); await tap('undo'); expect(screen.getByTestId('move-goblet-squat')).toBeTruthy();
});
test('movements that ask for something someone cannot do are not offered', async () => {
  await open('add-move', 'limited'); const ids = screen.getAllByTestId(/^pick-/).map((x) => String(x.props.testID).slice(5)); expect(ids.length).toBeGreaterThan(5); expect(ids.filter((id) => limits.floor.out(movementById[id]))).toEqual([]);
});
test('Coach changes the plan in view and puts it back', async () => {
  await open(); await tap('coach-button'); await tap('say-make-today'); expect(screen.getByText(/Today is three movements/)).toBeTruthy(); await tap('undo'); expect(screen.getByText('Put back the way it was.')).toBeTruthy();
});
test('Coach only swaps in what suits someone', () => {
  const f = { ...sample(), profile: { ...sample().profile, limits: ['floor'] } }, a = answer(f, `Swap the ${nameOf('dead-bug')}`, []), next = a.change?.[1](f); const moves = next?.workouts.find((w) => w.id === 'w1-full')!.moves.map((m) => m.id) ?? [];
  expect(moves[4] === 'dead-bug' || !moves[4] || !limits.floor.out(movementById[moves[4]])).toBe(true);
});
test('a blocked person is gone from every page', async () => {
  await open('block'); await tap('block-now'); expect(screen.queryByTestId('face-robin')).toBeNull(); expect(screen.queryByTestId('doing-robin')).toBeNull();
});
test('the face on a lane moves forward with every set', () => { const at = Array.from({ length: 14 }, (_, n) => markAt([3, 3, 3, 2, 2], n, 320)); expect(at.every((x, i) => !i || x > at[i - 1])).toBe(true); expect(at[13]).toBe(320); });

test('every page has a name and a place', () => { expect(Object.entries(crew.screens).filter(([, x]) => !x.title || !x.place).map(([id]) => id)).toEqual([]); });
test.each([['today', 'I have chest pain', 'Call 911'], ['today', 'my knee hurts', 'sore'], ['workout', 'I have chest pain', 'Call 911'], ['workout', 'my knee hurts', 'Stop goblet squat']])('on %s, "%s" leads with what to do and a way to get help', async (at, said, lead) => {
  await open(at, at === 'workout' ? 'start' : undefined); await tap('coach-button'); await fireEvent.changeText(screen.getByTestId('coach-input'), said); await tap('coach-send'); expect(screen.getByTestId('coach-said')).toHaveTextContent(new RegExp(lead)); expect(screen.getByTestId('coach-link-get-help')).toBeTruthy();
});
test('nothing is borrowed', () => { expect(crew.standIns).toEqual([]); expect(Object.keys(screens).filter((x) => !crew.screens[x])).toEqual([]); });

describe('the first time', () => {
  test('goes from a name to a plan, and then to Today, alone', async () => {
    await first(); await tap('first-start'); await fireEvent.changeText(screen.getByTestId('name-type'), 'Ana'); expect(screen.getByText('Hello, Ana')).toBeTruthy(); await tap('step-back');
    await walk('plan'); expect(screen.getByText('Made for Ana')).toBeTruthy(); await tap('first-next'); await tap('first-next'); await tap('with-own'); await tap('first-next');
    expect(screen.getByTestId('today')).toBeTruthy(); expect(screen.queryByTestId('face-robin')).toBeNull();
  });
  test('never moves on by itself', async () => { await first(); await walk('goals'); await tap('goal-stronger'); expect(screen.getByTestId('first-goals')).toBeTruthy(); });
  test('joins the group behind a code', async () => {
    await first(); await walk('company'); await tap('with-code'); await fireEvent.changeText(screen.getByTestId('first-code'), 'SUNDA-2746'); await tap('first-next'); expect(screen.getByTestId('today')).toBeTruthy(); expect(screen.getAllByTestId(/^face-/).length).toBeGreaterThan(2);
  });
  test('the plan leaves out what someone cannot do, then and later', async () => {
    await first(); await walk('plan', { limits: ['hard-floor', 'hard-floor-cant'] }); const list = ids(/^plan-/, 5).filter((id) => movementById[id]); expect(list.length).toBeGreaterThan(1); expect(list.filter((id) => limits.floor.out(movementById[id]))).toEqual([]);
    await tap('first-next'); await tap('first-next'); await tap('with-later'); await tap('first-next'); expect(screen.queryByTestId('suit')).toBeNull();
  });
  test('someone who was here before is asked only to sign in', async () => { await first(); await tap('first-account'); expect(screen.getByText('Welcome back')).toBeTruthy(); });
});

describe('what does not suit someone', () => {
  test('is named on Today, swapped in one tap, and put back', async () => {
    await open('today', undefined, undefined, hard('floor')); expect(screen.getByTestId('suit-dead-bug')).toBeTruthy(); await tap('suit-swap'); expect(screen.queryByTestId('suit')).toBeNull(); expect(screen.queryByTestId('today-dead-bug')).toBeNull();
    await tap('undo'); expect(screen.getByTestId('suit-dead-bug')).toBeTruthy();
  });
  test('is never in a workout that starts', async () => {
    jest.useFakeTimers(); await open('today', undefined, undefined, hard('floor')); await tap('start'); for (let i = 0; i < 20 && screen.queryByTestId('log'); i += 1) { expect(screen.queryByText(nameOf('dead-bug'))).toBeNull(); await tap('log'); if (screen.queryByTestId('skip-rest')) await tap('skip-rest'); }
    await act(async () => { jest.advanceTimersByTime(3000); }); expect(screen.getByTestId('finish')).toBeTruthy();
  });
  test('stays when they would only rather not, and say keep', async () => { await open('today', undefined, undefined, hard('floor', 'rather')); await tap('suit-keep'); expect(screen.queryByTestId('suit')).toBeNull(); expect(screen.getByTestId('today-dead-bug')).toBeTruthy(); });
  test('is fixed for two weeks at once from the plan', async () => { await open('plan', undefined, undefined, hard('floor')); await tap('suit-swap'); expect(screen.queryByTestId('suit')).toBeNull(); });
  test('is not in the library, or a few minutes', async () => {
    await open('library', undefined, undefined, hard('floor')); const shown = ids(/^move-/, 5); expect(shown.length).toBeGreaterThan(10); expect(shown.filter((id) => limits.floor.out(movementById[id]))).toEqual([]); await cleanup();
    await open('snacks', undefined, undefined, hard('floor')); expect(screen.queryByTestId('where-floor')).toBeNull(); const lines = ids(/^line-/, 5); expect(lines.filter((id) => movementById[id] && limits.floor.out(movementById[id]))).toEqual([]);
  });
});

describe('the library', () => {
  test('keeps a favorite', async () => { await open('library'); const id = ids(/^heart-/, 6).find((x) => screen.queryAllByLabelText(`Make ${nameOf(x)} a favorite`).length)!; await tap(`heart-${id}`); await tap('of-favorites'); expect(ids(/^move-/, 5)).toContain(id); });
  test('is open to someone in the middle of a workout', async () => { await open('library', undefined, { live: '1' }); expect(screen.getByTestId('library')).toBeTruthy(); });
});

describe('Coach', () => {
  test('always shows the way to help when something could be wrong', async () => { await open(); await tap('coach-button'); await fireEvent.changeText(screen.getByTestId('coach-input'), 'I have chest pain'); await tap('coach-send'); expect(screen.getByTestId('coach-link-get-help')).toBeTruthy(); });
  test('says the date of what was lifted last', async () => { await open(); await tap('coach-button'); await fireEvent.changeText(screen.getByTestId('coach-input'), 'What did I lift last time on goblet squat?'); await tap('coach-send'); expect(screen.getAllByText(/(Jan|Dec|Nov) \d+/).length).toBeGreaterThan(0); });
  test('talks through the whole workout after one tap', async () => { jest.useFakeTimers(); await open('live-guide', 'start'); expect(screen.getByTestId('live-guide')).toBeTruthy(); });
});

describe('what was logged', () => {
  test('can be deleted and put back', async () => { await open('session'); await tap('session-fix'); await tap('session-delete'); await tap('undo'); expect(screen.getByTestId('form-app')).toBeTruthy(); });
});
test('a workout can be added to a free day', async () => { await open('plan'); const free = ids(/^free-/, 5)[0]; await tap(`free-${free}`); await tap('add-Full body'); expect(screen.queryByTestId(`free-${free}`)).toBeNull(); await tap('undo'); expect(screen.getByTestId(`free-${free}`)).toBeTruthy(); });
test('a check-in asks one thing at a time and waits', async () => { await open('check-in'); expect(screen.getByTestId('ask-next')).toBeDisabled(); });
test('someone who was blocked can come back', async () => { await open('group-manage', 'blocked'); await tap('unblock-reed'); expect(screen.queryByTestId('unblock-reed')).toBeNull(); });
test('a group can be left and come back to', async () => { await open('group-manage'); await tap('leave-group'); expect(screen.getByTestId('undo')).toBeTruthy(); });
test('a trainer changes nothing until someone says yes', async () => { await open('trainer', 'on'); const idea = ids(/^use-/, 4)[0]; await tap(`use-${idea}`); await tap('undo'); expect(screen.getByTestId(`use-${idea}`)).toBeTruthy(); });
test('a few minutes start with one tap', async () => { await open('snacks'); await tap('short-start'); expect(screen.getByTestId('log')).toBeTruthy(); });
test('reminders stay off until they are turned on', async () => { await open('reminders'); expect(screen.getAllByRole('switch').every((x) => !x.props.accessibilityState?.checked && !x.props['aria-checked'])).toBe(true); });
test('progress never says 0 lb', async () => { await open('progress', undefined, undefined, (f) => ({ ...f, sessions: f.sessions.slice(0, 1).map((x) => ({ ...x, moves: x.moves.map((m) => ({ ...m, sets: m.sets.map((y) => ({ ...y, load: null })) })) })) })); expect(screen.queryByText('0 lb')).toBeNull(); });

describe('live coaching', () => {
  test('never says hold to talk when there is no microphone', async () => { await open('workout', 'live-refused'); expect(screen.queryByText(/Hold to talk/)).toBeNull(); expect(screen.getAllByText("I can't hear you, but I can still talk you through it and count for you.").length).toBeGreaterThan(0); });
  test('asks with a yes and a no, and no changes nothing', async () => { await open('workout', 'live-ask'); expect(screen.getByTestId('ask-yes')).toBeTruthy(); await tap('ask-no'); expect(screen.queryByTestId('ask-yes')).toBeNull(); });
  test('yes acts on the words that were heard', async () => { await open('workout', 'live-ask'); await tap('ask-yes'); expect(screen.queryByTestId('ask-yes')).toBeNull(); expect(screen.queryByText(/“Yes”/)).toBeNull(); });
  test('the walk-through shows its words', async () => { await open('workout', 'live-walk'); expect(screen.getByTestId('walk-words')).toHaveTextContent(/your heels should stay on the floor/); });
});
test('the library says at the top how many were left out', async () => { await open('library', undefined, undefined, hard('floor')); expect(screen.getByTestId('left-out')).toHaveTextContent(/movements left out for you/); });
