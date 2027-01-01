// Short sessions, the week by body part, reminders, and Form on the phone's own screens: honest counts, kind limits, and taps that lead somewhere real.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { first, keepOf, withKeep } from '../../src/whole/areas/snacks/keep';
import { comingUp, readClock, sayClock } from '../../src/whole/areas/snacks/pings';
import { ahead, places, sayTime, shortFor, wheres } from '../../src/whole/areas/snacks/sessions';
import { allParts, quickFor, quickSession, roomFor, sayPart, weekParts } from '../../src/whole/areas/snacks/week';
import { addDays, TODAY } from '../../src/whole/core/dates';
import { beginWorkout, endRest, finishWorkout, logSet, todays } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
afterEach(async () => { await cleanup(); });
const open = (at: string, state?: string, p?: Record<string, string>) => render(<WholeApp start={() => launch(at, state, false, p)} />), press = (id: string) => fireEvent.press(screen.getByTestId(id));
const T0 = Date.UTC(2027, 0, 6, 12), part = (f: Facts, id: string) => weekParts(f).find((p) => p.id === id)!;
const sore = (f: Facts, ...spots: string[]): Facts => ({ ...f, areas: { ...f.areas, body: { sore: spots } } }), noFloor = (f: Facts): Facts => ({ ...f, profile: { ...f.profile, limits: ['floor'] } });

describe('the week by body part', () => {
  test('counts only logged sets, and says what the plan still holds', () => {
    expect(part(sample(), 'chest')).toMatchObject({ done: 3, goal: 6, planned: 3, reps: 27, state: 'open' });
    expect(part(sample(), 'glutes')).toMatchObject({ done: 6, state: 'reached' }); expect(part(sample(), 'front-arms')).toMatchObject({ done: 0, planned: 0, short: 4 });
    expect(sayPart(part(sample(), 'chest'))).toBe('Chest, 3 of 6 sets this week, 3 more in your plan');
    const before = part(sample(), 'front-thighs'), f = logSet(beginWorkout(sample(), todays(sample())!, T0), T0), now = part(f, 'front-thighs');
    expect(now.done).toBe(before.done + 1); expect(now.done + now.planned).toBe(before.done + before.planned);
  });
  test('last week counts for nothing, and nobody starts behind', () => {
    const f: Facts = { ...sample(), sessions: sample().sessions.filter((s) => s.date < addDays(TODAY, -2)) }; expect(weekParts(f).every((p) => p.done === 0)).toBe(true);
  });
  test('offers only what suits this person, and nothing for a part that is sore, left out or on hold', () => {
    const f = noFloor(sample()); expect(part(f, 'lower-back').state).toBe('none'); expect(allParts.flatMap((m) => quickFor(f, m)).some((m) => ['back-lift', 'glute-bridge', 'push-up', 'dead-bug'].includes(m.id))).toBe(false);
    expect(part(sore(sample(), 'shoulder'), 'chest').state).toBe('resting'); expect(roomFor(sore(sample(), 'knee')).map((p) => p.id)).not.toContain('calves');
    expect(roomFor(withKeep(sample(), { leave: ['front-arms'] })).map((p) => p.id)).not.toContain('front-arms');
    expect(roomFor({ ...sample(), profile: { ...sample().profile, onHold: true } })).toEqual([]); expect(roomFor(withKeep(sample(), { restOn: TODAY }))).toEqual([]);
  });
  test('a part worked today is not asked for again today', () => {
    let f = beginWorkout(sample(), quickSession(sample(), 'front-arms', 'hammer-curl'), T0); for (let i = 0; i < 2; i += 1) f = endRest(logSet(f, T0)); f = finishWorkout(f, T0 + 120_000);
    expect(f.sessions[0]).toMatchObject({ snack: true, name: 'Two sets for your front arms' }); expect(part(f, 'front-arms')).toMatchObject({ done: 2, fresh: true }); expect(roomFor(f).map((p) => p.id)).not.toContain('front-arms');
  });
  test('tapping a part offers movements that start at once', async () => {
    await open('week-body'); await press('part-chest'); expect(screen.getByTestId('part-count')).toHaveTextContent('3 of 6 sets this week, 27 reps');
    await press('goal-up'); expect(screen.getByTestId('part-count')).toHaveTextContent('3 of 7 sets this week, 27 reps');
    await press('quick-wall-push-up'); expect(screen.getByTestId('log')).toBeTruthy();
  });
  test('resting and leaving a part out can both be taken back', async () => {
    await open('week-body'); await press('rest-today'); expect(screen.getByText('You are resting today. Your week keeps.')).toBeTruthy(); await press('rest-today'); expect(screen.getByTestId('quick-hammer-curl')).toBeTruthy();
    await press('part-chest'); await press('leave-out'); expect(screen.getByTestId('bring-back')).toBeTruthy(); await press('undo'); expect(screen.getByTestId('goal')).toBeTruthy();
  });
  test('sits low on Today and starts a movement from there', async () => { await open('today'); expect(screen.getByTestId('body-week')).toBeTruthy(); await press('quick-hammer-curl'); expect(screen.getByTestId('log')).toBeTruthy(); });
});

describe('short sessions', () => {
  test('a set for every minute, in the place someone is', () => {
    for (const where of wheres(sample())) for (const minutes of [2, 3, 5] as const) for (const turn of [0, 1, 2]) { const x = shortFor(sample(), { where, minutes, turn })!; expect(x.moves.reduce((n, m) => n + m.sets.length, 0)).toBe(minutes); expect(new Set(x.moves.map((m) => m.id)).size).toBe(x.moves.length); expect(x.moves.every((m) => places[where].list.includes(m.id))).toBe(true); }
    expect(wheres(noFloor(sample()))).not.toContain('floor'); expect(shortFor({ ...sample(), profile: { ...sample().profile, onHold: true } }, first)).toBeNull();
    expect(shortFor(sore(sample(), 'hip', 'knee'), first)?.moves.map((m) => m.id) ?? []).not.toContain('standing-march');
  });
  test('rests half a minute, so it stays short', () => { const f = logSet(beginWorkout(sample(), shortFor(sample(), first)!, T0), T0); expect(f.live!.restEnds).toBe(T0 + 30_000); });
  test('Start goes straight into the workout, and every set lands in history', async () => {
    await open('snacks'); await press('where-wall'); expect(screen.getByTestId('short-name')).toHaveTextContent(/by a wall/); await press('minutes-2'); await press('another'); await press('short-start');
    // A tap straight after Log is taken as a slip, so time passes between taps as it does for a person.
    let ahead = 0; const real = Date.now.bind(Date), clock = jest.spyOn(Date, 'now').mockImplementation(() => real() + ahead); for (const id of ['log', 'skip-rest', 'log']) { ahead += 1000; await press(id); } clock.mockRestore();
    expect(screen.getByTestId('finish-done')).toBeTruthy(); await press('finish-done'); await press('tab-more'); expect(screen.getByTestId('so-far')).toHaveTextContent(/So far.*4 short sessions/);
  });
  test('adds up plainly', () => { expect(Math.round(ahead(4, 3).month)).toBe(52); expect([sayTime(52), sayTime(60), sayTime(312), sayTime(624)]).toEqual(['52 min', '1 hour', '5 hours', '10½ hours']); });
});

describe('reminders', () => {
  test('nothing is on at first', async () => { expect(comingUp(sample(), keepOf(sample()))).toEqual([]); await open('reminders'); for (const id of ['remind-workout', 'remind-snack']) expect(screen.getByTestId(id).props.accessibilityState.checked).toBe(false); });
  test('one a day, never on a quiet day, never more than someone chose', () => {
    const k = { ...first, workout: true, snack: true, most: 7 }, all = comingUp(sample(), k); expect(new Set(all.map((p) => p.date)).size).toBe(all.length); expect(all[0].date > TODAY || all[0].at > 581).toBe(true);
    expect(comingUp(sample(), { ...k, quiet: ['sat', 'sun'] }).some((p) => ['2027-01-09', '2027-01-10'].includes(p.date))).toBe(false); expect(comingUp(sample(), { ...k, most: 2 })).toHaveLength(2); expect(comingUp(sample(), { ...k, blocked: true })).toEqual([]);
  });
  test('any time of day, slid, stepped or typed', async () => {
    expect(['6:45 pm', '645pm', '18:45', '6.45 pm'].map(readClock)).toEqual([1125, 1125, 1125, 1125]); expect([readClock('noon'), readClock('12 am'), readClock('25:00'), readClock('soon')]).toEqual([720, 0, null, null]); expect([sayClock(0), sayClock(720), sayClock(1425)]).toEqual(['12:00 AM', '12:00 PM', '11:45 PM']);
    await open('reminders', 'short'); await press('snack-time-up'); expect(screen.getByTestId('snack-time-words').props.accessibilityLabel).toMatch(/^12:45 PM/);
    await press('snack-time-words'); await fireEvent.changeText(screen.getByTestId('snack-time-type'), '6:30 pm'); await press('snack-time-done'); expect(screen.getByTestId('snack-time-words').props.accessibilityLabel).toMatch(/^6:30 PM/);
  });
  test('a tap lands where it says', async () => { await open('reminders', 'short'); await press('ping-start'); expect(screen.getByTestId('log')).toBeTruthy(); await cleanup(); await open('reminders', 'short'); await press('ping-snack'); expect(screen.getByTestId('snacks')).toBeTruthy(); });
});

describe('on the phone', () => {
  test('the locked phone logs the real workout', async () => { await open('home-screen', 'live'); expect(screen.getByTestId('live-log').props.accessibilityLabel).toBe('Log set 2'); await press('live-log'); await press('live-open'); expect(screen.getByTestId('skip-rest').props.accessibilityLabel).toBe('Start set 3'); });
  test('a try-out saves nothing', async () => { await open('home-screen', 'working'); await press('live-log'); expect(screen.queryByTestId('live-strip')).toBeNull(); });
  test('a private lock screen names no movement', async () => { await open('home-screen', 'private'); expect(screen.getByTestId('live-open').props.accessibilityLabel).toBe('A workout is under way. Opens your workout'); expect(screen.queryByText('Goblet squat')).toBeNull(); });
  test('widgets lead somewhere real', async () => { await open('home-screen'); await press('widget-short'); expect(screen.getByTestId('log')).toBeTruthy(); await cleanup(); await open('home-screen'); await press('widget-day'); expect(screen.getByTestId('day')).toBeTruthy(); });
});
