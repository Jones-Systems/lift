// The paywall set: the money is said truthfully, nothing is sold twice or charged by a failure, and all ten versions show a
// price, a way to say no and a way back to an earlier purchase.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { paidAfter, PRICE, yearWinsFrom } from '../../src/features/sets/mpw/data';
import { SetMpwPage, VERSIONS } from '../../src/features/sets/mpw/SetMpw';
import { outcome, preset, reducer, type Action, type State } from '../../src/features/sets/mpw/store';

afterEach(async () => { await cleanup(); });
const run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s);

describe('paying', () => {
  test('yearly is only called cheaper from the month it is', () => {
    const month = yearWinsFrom();
    expect(paidAfter('month', month)).toBeGreaterThan(PRICE.year);
    expect(paidAfter('month', month - 1)).toBeLessThanOrEqual(PRICE.year);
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
