// Progress, goals, check-ins and alignment: the numbers add up, only the person moves a goal, and nothing sore is ever tested.
import { weightsOf } from '../../src/whole/core/weights';
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { limitIds, sayLimit, spotAt, type LimitId, type LimitWord } from '../../src/whole/core/care';
import { addDays, TODAY } from '../../src/whole/core/dates';
import { countSets, fromFirst, totalLifted } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';
import { FormProvider } from '../../src/whole/core/store';
import { WholeApp } from '../../src/whole/Shell';
import { CheckInOffer } from '../../src/whole/areas/learn/CheckInOffer';
import { answerOf, canOffer, canTry, checkedIn, dueGoals, keptOf, nextCheckIn, pickGoal, putAt, things, worrying } from '../../src/whole/areas/learn/data';
import { doneMovements, look, measures, sayStory, within } from '../../src/whole/areas/learn/numbers';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
afterEach(async () => { await cleanup(); });
const open = (at: string, state?: string, p?: Record<string, string>) => render(<WholeApp start={() => launch(at, state, false, p)} />);
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const sore = (f: Facts, spot: string): Facts => ({ ...f, areas: { ...f.areas, body: { sore: [spot] } } });
const ids = (f: Facts, parts?: Parameters<typeof dueGoals>[1]) => dueGoals(f, parts).map((t) => t.id);

describe('the chart', () => {
  const f = sample(), [weight, workouts, minutes] = measures();
  test.each(['week', 'month', 'year'] as const)('%s bars add up to the number above them', (span) => {
    for (const m of [weight, workouts, minutes]) { const win = look(f.sessions, span, m, 'lb'), real = within(f.sessions, win.slots[0].from, TODAY).reduce((n, s) => n + m.of(s), 0); expect(win.total).toBe(real); expect(win.slots.reduce((n, x) => n + x.value, 0)).toBe(real); }
  });
  test('all of time rises to everything ever logged', () => { const win = look(f.sessions, 'all', weight, 'lb'), all = f.sessions.reduce((n, s) => n + totalLifted(s.moves), 0); expect(win.total).toBe(all); expect(win.slots.at(-1)!.value).toBe(all); });
  test('short sessions count as minutes, not as workouts', () => { const only = f.sessions.filter((s) => s.snack); expect(only.length).toBeGreaterThan(0); expect(look(only, 'all', workouts, 'lb').total).toBe(0); expect(look(only, 'all', minutes, 'lb').total).toBeGreaterThan(0); });
  test('stars lead, then what is done most', () => { const { stars, rest } = doneMovements({ ...f, favorites: ['dead-bug', 'goblet-squat'] }); expect(stars).toEqual(['dead-bug', 'goblet-squat']); expect(rest).not.toContain('dead-bug'); expect(sayStory(f, 'goblet-squat')).toBe('10 to 30 lb since Oct 21'); });
  test('kilograms change the words, never the log', () => { const kg = { ...f, profile: { ...f.profile, units: 'kg' as const } }; expect(sayStory(kg, 'goblet-squat')).toBe('5 to 14 kg since Oct 21'); expect(look(f.sessions, 'all', weight, 'kg').total).toBe(look(f.sessions, 'all', weight, 'lb').total); });
  test('a bar opens its workouts, and one movement can be charted', async () => {
    await open('progress'); await press('point-2'); await press('chart-open'); expect(screen.getByTestId('history')).toBeTruthy();
    await press('back'); await press('chart-filter'); await press('only-goblet-squat'); expect(screen.getByTestId('chart-filter').props.accessibilityLabel).toMatch(/^Goblet squat/); expect(screen.getByTestId('measure-sets')).toBeTruthy();
  });
});

describe('logs', () => {
  test('past workouts list every set of every movement', async () => {
    await open('history'); const first = sample().sessions[0]; expect(screen.getByTestId(`past-${first.id}`)).toBeTruthy();
    expect(screen.getAllByLabelText(/^Set \d, /).length).toBe(sample().sessions.slice(0, 5).reduce((n, s) => n + countSets(s.moves), 0));
  });
  test('a set can be corrected, and a workout deleted and put back', async () => {
    await open('session', undefined, { id: 's-0-0' }); await press('session-fix'); await fireEvent.press(screen.getAllByLabelText('Change set 1, 8 reps')[0]); await press('fix-amount-up'); expect(screen.getAllByLabelText('Change set 1, 9 reps').length).toBe(1);
    await press('session-delete'); await press('undo'); await press('open-history'); expect(screen.getByTestId('past-s-0-0')).toBeTruthy();
  });
});

describe('goals and check-ins', () => {
  test('only the person moves a goal, and easy checks it off', () => {
    const k = keptOf(sample()), same = checkedIn(k, 'chair', { feel: 'same', place: 'effort', words: '' }); expect(same.goals).toContain('chair'); expect(same.where.chair).toBe('effort');
    const won = { ...k, ...checkedIn(k, 'chair', { feel: 'easier', place: 'easy', words: ' No hands ' }) }; expect(won.goals).not.toContain('chair'); expect(won.reached[0]).toEqual({ id: 'chair', date: TODAY }); expect(won.felt[0].words).toBe('No hands');
    const back = { ...won, ...putAt(won, 'chair', 'effort') }; expect(back.reached.some((x) => x.id === 'chair')).toBe(false); expect(pickGoal(back, 'chair').goals).toContain('chair');
  });
  test('a check-in comes round after its days, and waits when moved or off', () => {
    const f = sample(), k = keptOf(f), put = (patch: object): Facts => ({ ...f, areas: { ...f.areas, learn: { ...k, ...patch } } }); expect(ids(f)).toEqual(['chair', 'box', 'socks']); expect(nextCheckIn(f)).toBe(TODAY);
    expect(ids(put({ every: 28 }))).toEqual([]); expect(ids(put({ every: 0 }))).toEqual([]); expect(ids(put({ notBefore: addDays(TODAY, 7) }))).toEqual([]);
  });
  test('a workout asks only about what it trains', () => { expect(ids(sample(), ['legs'])).toEqual(['chair']); expect(ids(sample(), ['chest'])).toEqual([]); });
  test('nothing sore, on hold or out of reach is asked for', () => {
    expect(ids(sore(sample(), 'knee'))).toEqual(['box']); expect(ids({ ...sample(), profile: { ...sample().profile, onHold: true } })).toEqual([]);
    const f = sample(), k = keptOf(f), floor = { ...f, profile: { ...f.profile, limits: ['floor'] }, areas: { learn: { ...k, goals: ['floor'], began: { floor: { date: addDays(TODAY, -30), place: 'not' } } } } } as Facts; expect(ids(floor)).toEqual([]);
    expect(worrying('it hurts since my surgery')).toBe(true); expect(worrying('carry my grandson')).toBe(false);
  });
  const says = (f: Facts, said: Partial<Record<LimitId, LimitWord>>): Facts => ({ ...f, profile: Object.entries(said).reduce((p, [id, word]) => sayLimit(p, id as LimitId, word), f.profile) }), goals = (f: Facts, list: string[]): Facts => ({ ...f, areas: { ...f.areas, learn: { ...keptOf(f), goals: list, began: Object.fromEntries(list.map((id) => [id, { date: addDays(TODAY, -30), place: 'effort' }])), felt: [] } } });
  const thing = (id: string) => things.find((t) => t.id === id)!;
  test.each(limitIds)('what someone says about %s decides what is offered, kept and asked', (id) => {
    const all = things.map((t) => t.id), f = goals(sample(), all), touched = things.filter((t) => answerOf(says(f, { [id]: 'cant' }), t).is === 'never').map((t) => t.id), rest = all.filter((x) => !touched.includes(x));
    expect(ids(says(f, { [id]: 'cant' }))).toEqual(rest); expect(ids(says(f, { [id]: 'rather' }))).toEqual(all); expect(ids(says(f, { [id]: 'help' }))).toEqual(all);
    for (const x of touched) { expect(canOffer(says(f, { [id]: 'rather' }), thing(x))).toBe(false); expect(canTry(says(f, { [id]: 'rather' }), thing(x))).toBe(true); expect(canOffer(says(f, { [id]: 'help' }), thing(x))).toBe(true); }
  });
  test('help is said where it is needed, and never argues with what to do', () => {
    expect(answerOf(says(sample(), { balance: 'help' }), thing('socks'))).toEqual({ is: 'help', help: 'With a counter to hold the whole time.' }); expect(answerOf(says(sample(), { grip: 'help' }), thing('box'))).toEqual({ is: 'yes' }); expect(answerOf(says(sample(), { grip: 'cant' }), thing('box')).is).toBe('never');
  });
  test('a sore goal waits and keeps its place', async () => {
    const f = goals(sample(), ['chair']), hurt = { ...f, areas: { ...f.areas, body: { sore: [spotAt('knee', 'hurts', 'left')] } } }; expect(nextCheckIn(f)! <= TODAY).toBe(true); expect(nextCheckIn(hurt)).toBeNull(); expect(keptOf(hurt).goals).toEqual(['chair']);
    await open('goals', 'careful'); expect(screen.getByTestId('goal-chair').props.accessibilityLabel).toBe('Get up from a low chair, Waiting for now. Leans on your left knee');
  });
  test('a check-in shows the help, and does not ask to try what someone would rather skip', async () => {
    await open('check-in', 'careful'); expect(screen.getByText('You’d rather skip bending forward. This one is up to you.')).toBeTruthy(); expect(screen.getByText(/No need to try it now/)).toBeTruthy(); await press('ask-skip'); expect(screen.getByText('With a counter to hold the whole time.')).toBeTruthy();
  });
  test('practice and alignment stop for what hurts, and not for what is up to them', async () => {
    await open('practice', 'careful', { id: 'goblet-squat' }); expect(screen.queryByTestId('practice-next')).toBeNull(); await cleanup(); await open('practice', 'careful', { id: 'hip-hinge' }); expect(screen.getByTestId('practice-next')).toBeTruthy(); expect(screen.getByTestId('beside')).toBeTruthy();
    await cleanup(); await open('alignment', 'careful', { id: 'goblet-squat' }); expect(screen.queryByTestId('align-start')).toBeNull(); await cleanup(); await open('alignment', 'careful', { id: 'hip-hinge' }); expect(screen.getByTestId('align-start')).toBeTruthy();
  });
  test('each answer is kept as it is given, with last time beside it', async () => {
    await open('check-in'); expect(screen.getByText('No hands, but slow.')).toBeTruthy(); expect(screen.getByTestId('ask-next').props.accessibilityState.disabled).toBe(true);
    await press('feel-harder'); await press('ask-next'); await press('feel-same'); await press('ask-next'); await press('ask-skip'); expect(screen.getByText(/Some days feel harder/)).toBeTruthy(); await press('check-in-done');
    expect(screen.queryByTestId('check-in-go')).toBeNull(); expect(screen.getByTestId('goal-chair').props.accessibilityLabel).toBe('Get up from a low chair, With effort. Harder, Jan 6');
  });
  test('pain leaves the check-in for the sore screen', async () => { await open('check-in'); await press('ask-hurts'); expect(screen.getByTestId('sore')).toBeTruthy(); });
  test('the camera waits to be turned on, and a clip can be deleted', async () => {
    await open('check-in'); await press('ask-clip'); expect(screen.queryByTestId('clip-start')).toBeNull(); await press('camera-allow'); await press('clip-start'); await press('clip-stop'); await press('clip-keep'); await press('ask-clip-drop'); expect(screen.getByTestId('ask-clip')).toBeTruthy();
  });
  test('the offer shows only when something is due, and can wait', async () => {
    await render(<FormProvider start={() => launch()}><CheckInOffer moves={[{ id: 'goblet-squat' }]} /></FormProvider>); expect(screen.getByTestId('check-in-offer')).toBeTruthy(); await press('offer-later'); expect(screen.queryByTestId('check-in-offer')).toBeNull();
    await cleanup(); await render(<FormProvider start={() => launch()}><CheckInOffer moves={[{ id: 'push-up' }]} /></FormProvider>); expect(screen.queryByTestId('check-in-offer')).toBeNull();
  });
  test('sorting never moves on by itself', async () => { await open('sort-goals'); await press('sort-effort'); expect(screen.getByText('1 of 9')).toBeTruthy(); await press('sort-next'); expect(screen.getByText('2 of 9')).toBeTruthy(); });
  test('someone new starts with nothing of the sample person', () => { const f = fromFirst(sample(), { name: 'Kai', planName: 'Full body', minutes: 20, days: ['wed'], units: 'lb', moves: [], onHold: false }); expect(keptOf(f).goals).toEqual([]); expect(weightsOf(f)).toEqual([]); });
});
