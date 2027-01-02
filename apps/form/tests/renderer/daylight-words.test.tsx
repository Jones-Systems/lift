// "Say it": every screen opens, a workout goes from Start to Finish, words change the plan and can be undone, and limits are kept.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { coming, misfits, setDays, shape, suit, trainingDays } from '../../src/daylight/words/facts';
import { ask } from '../../src/daylight/words/talk';
import { versions } from '../../src/daylight/versions';
import { screens } from '../../src/whole/areas';
import { fits, sayLimit } from '../../src/whole/core/care';
import { countSets, todays } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
const version = versions.words, here = { page: 'today', id: undefined };
beforeEach(() => { Object.assign(screens, version.screens); });
afterEach(async () => { jest.useRealTimers(); await cleanup(); });
const open = (at?: string, state?: string, p?: Record<string, string>) => render(<Host version={version} start={() => launch(at, state, false, p)} />);
const last = (id: string) => screen.getAllByTestId(id).at(-1)!;
const tap = async (id: string) => { await fireEvent.press(last(id)); };
const says = (id: string, words: RegExp) => expect(within(last(id)).getAllByText(words).length).toBeGreaterThan(0);

describe('every screen opens', () => {
  const all = Object.entries(version.screens).flatMap(([name, def]) => [undefined, ...Object.keys(def.states ?? {})].map((state) => [name, state ?? 'start'] as const));
  test.each(all)('%s, %s', async (name, state) => { await open(name, state); expect(screen.getByTestId('form-app')).toBeTruthy(); expect(screen.queryByTestId('placeholder-screen')).toBeNull(); });
  test.each(['minutes', 'usual', 'gear', 'kind', 'moves', 'when', 'time', 'days', 'heavy', 'set', 'swap', 'short', 'ask'])('the page for changing %s', async (kind) => { await open('word', undefined, { kind }); expect(screen.getByTestId('the-word')).toBeTruthy(); await tap('word-done'); expect(screen.queryByTestId('word-page')).toBeNull(); });
});

test('a whole workout, from Start to Finish', async () => {
  await open(); await tap('start'); const sets = countSets(todays(sample())!.moves);
  for (let i = 0; i < sets; i += 1) { await tap('log'); if (i < sets - 1) await tap('skip-rest'); }
  await tap('finish'); expect(screen.getByTestId('finish-total')).toBeTruthy(); await tap('word-feel-right'); await tap('finish-done'); says('today-sentence', /is done: 13 sets/);
});

describe('changing a word', () => {
  test('is kept only with Done, and can be undone', async () => {
    await open(); await tap('word-minutes'); await tap('slide-down'); await tap('word-close'); says('today-sentence', /35 minutes/);
    await tap('word-minutes'); await tap('slide-down'); await tap('word-done'); says('today-sentence', /30 minutes/); await tap('undo'); says('today-sentence', /35 minutes/);
  });
  test('works the same by typing', async () => {
    await open(); await tap('coach-button'); await fireEvent.changeText(last('coach-input'), 'Make it 20 minutes'); await tap('coach-send'); says('today-sentence', /20 minutes/); await tap('undo'); says('today-sentence', /35 minutes/);
  });
  test('more time brings back what less time took out', () => { const f = sample(), w = todays(f)!; expect(todays(shape(shape(f, w.id, { minutes: 15 }), w.id, { minutes: w.minutes }))!.moves).toEqual(w.moves); });
  test('the days of the plan follow', () => { const f = setDays(sample(), ['tue', 'sat']); expect(trainingDays(f)).toEqual(['tue', 'sat']); expect(f.workouts.filter((w) => w.done)).toEqual(sample().workouts.filter((w) => w.done)); });
});

describe('limits are kept', () => {
  const people: [string, (f: Facts) => Facts][] = [['a sore knee', (f) => ({ ...f, areas: { ...f.areas, body: { ...f.areas.body, sore: ['knee'] } } })], ['no getting down to the floor', (f) => ({ ...f, profile: sayLimit(f.profile, 'floor', 'cant') })]];
  test.each(people)('%s: the plan is put right, and nothing else is offered', (_, who) => {
    const f = who(sample()); expect(coming(f).some((w) => misfits(f, w).length)).toBe(true); const next = suit(f);
    for (const w of coming(next)) { expect(w.moves.length).toBeGreaterThan(0); expect(misfits(next, w)).toEqual([]); expect(new Set(w.moves.map((m) => m.id)).size).toBe(w.moves.length); }
    const bare = todays(shape(next, todays(next)!.id, { gear: 'none' }))!; expect(bare.moves.every((m) => fits(next, m.id))).toBe(true);
  });
  test('Today offers to swap before it offers Start', async () => {
    await render(<Host version={version} start={() => { const s = launch(); return { ...s, ...people[0][1](s) }; }} />);
    expect(screen.queryByTestId('start')).toBeNull(); says('today-sentence', /suit you right now/); await tap('suit'); says('today-sentence', /with dumbbells/); expect(screen.getByTestId('start')).toBeTruthy();
  });
  test('words that sound like an emergency never change a workout', () => { const r = ask(sample(), 'I have chest pain', here); expect(r.change).toBeUndefined(); expect(r.go?.[0]).toBeTruthy(); });
});
