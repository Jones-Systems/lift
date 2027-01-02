// "Say it": every screen opens, a workout goes from Start to Finish, words change the plan and can be undone, and limits are kept.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { along } from '../../src/daylight/words/Coaching';
import { slowFor } from '../../src/whole/areas/people/live';
import { coming, misfits, setDays, shape, suit, trainingDays } from '../../src/daylight/words/facts';
import { ask, ready } from '../../src/daylight/words/talk';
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

/** Every word inside something, as one line. */
const words = (id: string) => { const all: string[] = [], read = (x: unknown): void => { if (typeof x === 'string') all.push(x); else if (Array.isArray(x)) x.forEach(read); else if (x && typeof x === 'object' && 'children' in x) read((x as { children: unknown }).children); }; read(last(id).children); return all.join(''); };

describe('every screen opens', () => {
  const all = Object.entries(version.screens).flatMap(([name, def]) => [undefined, ...Object.keys(def.states ?? {})].map((state) => [name, state ?? 'start'] as const));
  test.each(all)('%s, %s', async (name, state) => { await open(name, state); expect(screen.getByTestId('form-app')).toBeTruthy(); expect(screen.queryByTestId('placeholder-screen')).toBeNull(); });
  test.each(['minutes', 'usual', 'gear', 'kind', 'moves', 'when', 'time', 'days', 'heavy', 'set', 'swap', 'short', 'ask', 'limits', 'weigh'])('the page for changing %s', async (kind) => { await open('word', undefined, { kind }); expect(screen.getByTestId('the-word')).toBeTruthy(); await tap('word-done'); expect(screen.queryByTestId('word-page')).toBeNull(); });
});

describe('the things to say', () => {
  const pages = ['today', 'plan', 'progress', 'library', 'goals', 'goal', 'snacks', 'body', 'settings', 'membership', 'account', 'help', 'learn', 'reminders', 'people', 'group', 'workout'];
  test.each(pages)('on %s are all understood', (page) => { for (const f of [sample(), launch('workout', 'start')]) for (const words of ready(f, { page, id: undefined })) expect([words, ask(f, words, { page, id: undefined }).text]).not.toEqual([words, expect.stringMatching(/didn’t follow/)]); });
  test('open the right page', () => { const to = (words: string) => ask(sample(), words, here).go?.[0]; expect([to('I have a few minutes'), to('Show me my goals'), to('I need help'), to('I want larger words'), to('I can’t kneel')]).toEqual(['snacks', 'goals', 'help', 'word', 'limits']); });
});

describe('Coach in the workout', () => {
  const pass = async (ms: number) => { for (let i = 0; i < ms; i += 500) await act(async () => { jest.advanceTimersByTime(500); }); };
  test('one tap goes through every cue by itself, with pause, again, skip and stop', async () => {
    jest.useFakeTimers(); await open('workout', 'cues'); await tap('word-walk'); await pass(1000); expect(screen.getByTestId('walk')).toBeTruthy(); const opening = words('coach-line');
    const cues = new Set<string>(); for (let i = 0; i < 70 && screen.queryByTestId('walk'); i += 1) { cues.add(words('walk-cue')); await pass(1000); }
    expect(cues.size).toBeGreaterThanOrEqual(5); expect(screen.queryByTestId('walk')).toBeNull(); expect(screen.getByTestId('live')).toBeTruthy(); expect(opening).not.toContain('Sit back as if');
    await tap('word-walk'); await pass(1000); await tap('walk-pause'); const at = words('walk-cue'); await pass(15000); expect(words('walk-cue')).toBe(at); await tap('walk-skip'); expect(words('walk-cue')).not.toBe(at); await tap('walk-pause'); await tap('live-end'); expect(screen.queryByTestId('walk')).toBeNull(); expect(screen.getByTestId('log')).toBeTruthy();
  });
  test('typed words change the set, show on screen, and can be undone', async () => {
    jest.useFakeTimers(); await open('workout', 'live-hold-wait'); await tap('coach-button'); await fireEvent.changeText(last('coach-input'), 'This feels heavy'); await tap('coach-send'); await pass(500);
    expect(screen.getByTestId('undo')).toBeTruthy(); expect(words('coach-line').length).toBeGreaterThan(5); await tap('undo'); expect(within(last('set-load')).getByText('30')).toBeTruthy();
  });
  test('slow reps say down and up, and stop when the set is logged', async () => {
    jest.useFakeTimers(); await open('workout', 'cues'); await tap('word-pace'); await pass(2000); expect(within(screen.getByTestId('call-out')).getByText('Down')).toBeTruthy(); await pass(3000); expect(within(screen.getByTestId('call-out')).getByText('Up')).toBeTruthy(); await tap('log'); expect(screen.queryByTestId('call-out')).toBeNull();
  });
  test('the person goes down and up on the same clock as the words', () => { const slow = slowFor('goblet-squat')!; expect([0, 3, 5].map((x) => along('goblet-squat', x, slow))).toEqual([0, 0.5, 0]); expect(along('goblet-squat', 1.5, slow)).toBeCloseTo(0.25); });
  test('a hold counts down large, with Coach off', async () => {
    jest.useFakeTimers(); await open('workout', 'hold'); await tap('hold'); const seen = new Set<string>(); for (let i = 0; i < 70; i += 1) { await pass(500); const call = screen.queryByTestId('call-out'); if (call) for (const x of ['20', '10', '5', 'Done']) if (within(call).queryByText(x)) seen.add(x); } expect([...seen]).toEqual(['20', '10', '5', 'Done']);
  });
});

test('a whole workout, from Start to Finish', async () => {
  await open(); await tap('start'); const sets = countSets(todays(sample())!.moves);
  for (let i = 0; i < sets; i += 1) { await tap('log'); if (i < sets - 1) await tap('skip-rest'); }
  await tap('finish'); expect(screen.getByTestId('finish-total')).toBeTruthy(); await tap('word-feel-right'); await tap('finish-done'); says('today-sentence', /is done: 13 sets/);
});

test('someone who trains without weights never sees a weight of nothing', async () => {
  const bare = (f: Facts): Facts => ({ ...f, sessions: f.sessions.slice(0, 2).map((x) => ({ ...x, moves: x.moves.map((m) => ({ ...m, sets: m.sets.map((y) => ({ ...y, load: null })) })) })) });
  await render(<Host version={version} start={() => { const s = launch('progress'); return { ...s, ...bare(s) }; }} />); expect(screen.queryByText(/^0/)).toBeNull(); expect(words('question')).toContain('sets I did');
});

describe('people, goals and short ones', () => {
  test('a cheer is one tap, and can be taken back', async () => { await open('people'); const who = screen.getAllByTestId(/^(word-)?cheer-/)[0]; const id = String(who.props.testID); await fireEvent.press(who); expect(screen.getByTestId('notice')).toBeTruthy(); await tap('undo'); expect(last(id)).toBeTruthy(); });
  test('a check-in goes through every goal', async () => { await open('check-in'); for (let i = 0; i < 6 && screen.queryByTestId('check-in'); i += 1) { const feels = screen.queryAllByTestId(/^(choose|feel|bank)-/); if (feels.length) await fireEvent.press(feels[0]); const go = screen.queryByTestId('check-in-go') ?? screen.queryByTestId('check-in-done'); if (!go) break; await fireEvent.press(go); } expect(screen.queryByTestId('check-in-go')).toBeNull(); });
  test('a short one goes from Start to Finish and counts', async () => { await open('snacks'); await tap('short-start'); for (let i = 0; i < 20 && !screen.queryByTestId('finish'); i += 1) await tap(screen.queryByTestId('skip-rest') ? 'skip-rest' : 'log'); await tap('finish'); expect(screen.getByTestId('finish-total')).toBeTruthy(); });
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
  test.each(people)('%s: the library and the swaps never offer what does not fit', async (_, who) => {
    const f = who(sample()), w = todays(f)!; for (const p of [{ part: 'any' }, { swap: w.moves[0].key, id: w.id }] as Record<string, string>[]) { await render(<Host version={version} start={() => { const s = launch('library', undefined, false, p); return { ...s, ...who(s) }; }} />); if (screen.queryByTestId('all')) await tap('all'); const offered = screen.queryAllByTestId(/^open-/).map((x) => String(x.props.testID).slice(5)); expect(offered.length).toBeGreaterThan(0); expect(offered.filter((id) => !fits(f, id))).toEqual([]); await cleanup(); }
  });
  test.each(people)('%s: the plan says so, and one tap puts it right', async (_, who) => { await render(<Host version={version} start={() => { const s = launch('plan'); return { ...s, ...who(s) }; }} />); expect(screen.getByTestId('plan-off')).toBeTruthy(); await tap('word-suit'); expect(screen.queryByTestId('plan-off')).toBeNull(); });
  test('a health answer closes workouts until someone says they have been seen', async () => {
    await open('safety'); await tap('choose-chest'); await tap('save-safety'); expect(screen.getByTestId('hold')).toBeTruthy(); await tap('been-seen'); await tap('choose-not-yet'); await tap('save-seen'); expect(screen.getByTestId('hold')).toBeTruthy();
    await tap('been-seen'); await tap('choose-go'); await tap('save-seen'); expect(screen.getByTestId('today-sentence')).toBeTruthy(); expect(screen.getByTestId('start')).toBeTruthy();
  });
  const type = async (said: string) => { await tap('coach-button'); await fireEvent.changeText(last('coach-input'), said); await tap('coach-send'); };
  test.each(['I have chest pain', 'There is pressure in my chest', 'I passed out', 'I can’t breathe'])('“%s” opens what to do, with the workout stopped', async (said) => { await open('workout', 'cues'); await type(said); expect(screen.getByTestId('get-help')).toBeTruthy(); expect(screen.getByTestId('call')).toBeTruthy(); expect(screen.queryByTestId('notice')).toBeNull(); await tap('back'); await act(async () => { await new Promise((r) => { setTimeout(r, 120); }); }); expect(screen.getByTestId('pause-sheet')).toBeTruthy(); });
  test.each([['today', undefined], ['workout', 'cues'], ['workout', 'live-hold-wait']])('“my knee hurts” on %s, %s leads with what to do and a red way to get help', async (at, state) => { await open(at, state); await type('My knee hurts'); expect(screen.getByTestId('sore-first')).toBeTruthy(); expect(screen.getAllByTestId('sore-help')).toHaveLength(1); expect(words('word-where')).toBe('knee'); expect(screen.queryByTestId('notice')).toBeNull(); });
  test('a wrong number is not numbness', () => { expect(ask(sample(), 'A number is wrong', here).go?.[0]).not.toBe('sore'); });
  test('words that sound like an emergency never change a workout', () => { const r = ask(sample(), 'I have chest pain', here); expect(r.change).toBeUndefined(); expect(r.go?.[0]).toBeTruthy(); });
});
