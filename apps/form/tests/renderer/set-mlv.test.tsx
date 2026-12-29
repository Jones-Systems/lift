// Free, trial and member: nobody pays without a reminder or an agreement, a failed payment switches nothing off at once,
// and every version opens on every moment and says who it is.
import React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SetMlv, VERSIONS } from '../../src/features/sets/mlv';
import { between, GRACE_DAYS, hasMembership, later, lifeAt, MOMENTS, newLife, reduce, REMIND_DAYS, type Action, type Life } from '../../src/features/sets/mlv/model';
import { leftIn } from '../../src/features/sets/mlv/V4Helpers';

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));

afterEach(async () => { await cleanup(); });
const run = (l: Life, ...actions: Action[]) => actions.reduce(reduce, l);
const start: Action[] = [{ do: 'ask', ask: 'start' }, { do: 'apple', yes: true }], stop: Action[] = [{ do: 'ask', ask: 'stop' }, { do: 'apple', yes: true }];

describe('membership over time', () => {
  test('a reminder comes three days before the first charge, and stopping then means no payment at all', () => {
    const reminder = later(run(newLife(), ...start));
    expect([reminder.notice, between(reminder.day, reminder.firstCharge!), reminder.payments.length]).toEqual(['reminder', REMIND_DAYS, 0]);
    const ended = later(run(reminder, ...stop));
    expect([ended.stage, ended.payments]).toEqual(['left', []]);
    expect(later(reminder)).toMatchObject({ stage: 'member', payments: [{ ok: true, cents: 999 }] });
  });

  test('saying no on Apple’s page changes nothing', () => {
    const member = lifeAt('membership');
    expect(run(member, { do: 'ask', ask: 'stop' }, { do: 'apple', yes: false })).toEqual(member);
  });

  test('a trial without a card is never charged unless the person agrees first', () => {
    const base = newLife({ ownTrial: true }), reminder = later(run(base, { do: 'try' }));
    expect(later(reminder)).toMatchObject({ stage: 'left', payments: [] });
    expect(later(run(reminder, { do: 'ask', ask: 'agree' }, { do: 'apple', yes: true }))).toMatchObject({ stage: 'member', payments: [{ ok: true }] });
  });

  test('a failed payment leaves everything on for the grace days, and paying picks up the old dates', () => {
    const problem = lifeAt('problem');
    expect([hasMembership(problem), between(problem.day, problem.until!)]).toEqual([true, GRACE_DAYS]);
    expect(run(problem, { do: 'ask', ask: 'card' }, { do: 'apple', yes: true })).toMatchObject({ stage: 'member', next: '2027-03-12', until: null });
  });

  test('a borrowed helper is taken from next month, not charged', () => {
    const uses = [{ day: '2026-12-08', id: 'swap' }, { day: '2026-12-15', id: 'swap' }, { day: '2026-12-22', id: 'swap' }, { day: '2026-12-29', id: 'swap', borrowed: true }] as const;
    expect(leftIn(uses, '2026-12-29')).toEqual({ left: 0, borrowed: true, total: 3 });
    expect(leftIn(uses, '2027-01-02')).toEqual({ left: 2, borrowed: false, total: 2 });
  });
});

describe('the ten versions', () => {
  test('their titles are the ones the review page lists', () => {
    const listed = JSON.parse(readFileSync(join(__dirname, '../../../../design/updated/MLV.json'), 'utf8')) as { screens: { title: string; path: string }[] };
    expect(listed.screens.map((x) => x.title)).toEqual(VERSIONS.map((v) => v.title));
  });

  test.each(VERSIONS.map((v, i) => [v.title, i + 1] as const))('%s opens on every moment', async (_title, v) => {
    for (const moment of MOMENTS) {
      await render(<SetMlv v={v} moment={moment} />);
      expect(screen.getByTestId('set-mlv')).toBeTruthy();
      await cleanup();
    }
  });

  test('finishing the day moves on, and the message on the phone opens the right place', async () => {
    await render(<SetMlv v={5} moment="trial" />);
    await fireEvent.press(screen.getByTestId('v5-back'));
    await fireEvent.press(screen.getByTestId('log-day'));
    await fireEvent.press(screen.getByTestId('day-done'));
    await fireEvent.press(screen.getByTestId('lock-notice'));
    expect(screen.getByText('Before Tuesday')).toBeTruthy();
  });
});
