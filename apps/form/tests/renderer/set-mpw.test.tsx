// The paywall set: the money is said truthfully, nothing is sold twice or charged by a failure, and all ten versions show a
// price, a way to say no and a way back to an earlier purchase.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { paidAfter, PRICE, season, yearWinsFrom } from '../../src/features/sets/mpw/data';
import { SetMpwPage, VERSIONS } from '../../src/features/sets/mpw/SetMpw';
import { outcome, preset, reducer, standing, type Action, type State } from '../../src/features/sets/mpw/store';

afterEach(async () => { await cleanup(); });
const run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s);

describe('paying', () => {
  test('yearly is only called cheaper from the month it is', () => {
    const month = yearWinsFrom();
    expect(paidAfter('month', month)).toBeGreaterThan(PRICE.year);
    expect(paidAfter('month', month - 1)).toBeLessThanOrEqual(PRICE.year);
  });
  test('the months someone trains decide what is cheaper', () => {
    const months = (count: number) => Array.from({ length: 12 }, (_, i) => i < count);
    expect(season(months(9))).toMatchObject({ cheaper: 'year', less: 9.92, away: { from: 9, to: 11 } });
    expect(season(months(6))).toMatchObject({ cheaper: 'month', monthly: 59.94, less: 20.05 });
    expect(season(months(12)).away).toBeNull();
    expect(season(months(0))).toMatchObject({ count: 0, monthly: 0, first: -1, away: null });
  });
  test('a lent week costs nothing, ends by itself, and moves the first charge', () => {
    const over = run(preset('ask'), { type: 'lend' }, { type: 'week-over' });
    expect(over).toMatchObject({ access: 'free', status: 'idle' });
    expect(standing(run(over, { type: 'buy' }, { type: 'confirm' }, { type: 'settle' })).title).toBe('Free until January 26');
  });
  test('only a confirmed payment opens anything', () => {
    const sheet = run(preset('ask'), { type: 'buy' });
    expect(run(sheet, { type: 'settle' })).toBe(sheet);
    expect(run(sheet, { type: 'confirm' }, { type: 'settle' })).toMatchObject({ access: 'trial', view: 'home', status: 'idle' });
    expect(run(sheet, { type: 'pay-with', payWith: 'old-card' }, { type: 'confirm' }, { type: 'settle' })).toMatchObject({ access: 'free', status: 'failed' });
    expect(run(sheet, { type: 'pay-with', payWith: 'family' }, { type: 'confirm' }, { type: 'settle' })).toMatchObject({ access: 'free', status: 'pending' });
  });
  test('a member is never sold a second membership, and stopping can be undone', () => {
    expect(run(preset('yes'), { type: 'buy' }).status).toBe('already');
    expect(outcome(preset('already'))?.line).toContain('Nothing was charged today');
    expect(run(preset('yes'), { type: 'stop' }, { type: 'undo-stop' })).toEqual(preset('yes'));
  });
});

describe('the ten versions', () => {
  test.each(VERSIONS.map((version, i) => [version.title, i + 1] as const))('%s', async (_, v) => {
    await render(<SetMpwPage v={v} state="ask" />);
    expect(screen.getAllByText(/\$79\.99/).length).toBeGreaterThan(0);
    expect(screen.getByTestId('mpw-restore')).toBeTruthy();
    expect(screen.getByTestId('mpw-terms')).toBeTruthy();
    expect(screen.getByTestId('mpw-privacy')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('mpw-close'));
    expect(screen.queryByTestId('mpw-restore')).toBeNull();
  });
});
