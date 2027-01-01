import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { View } from 'react-native';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react-native';
import { EXERCISES, flush, json, mountShellV3, planWire, reset } from './shell-v3-harness';

// The signed-in shell hands the Plan Editor its cue reader and its catalogue-error retry: "Demo and cues" inside the
// editor shows the person's real cues, and a catalogue that failed to load says so in the picker and loads again on
// Try again. Nothing here reaches a real server.

afterEach(async () => { await cleanup(); reset(); });

const press = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID, { includeHiddenElements: true })); await flush(); };
const PLAN = planWire('pa', 'Full body A');
const CUES = {
  revision: 1, exerciseId: 'squat', kept: ['c1'], rejected: [], order: ['c1'], replacementRequested: [], requiredConstraints: [],
  availableCues: [{ id: 'c1', text: 'Brace before you lift.', required: false }],
};
const home = () => <View testID="screen-today" />;

describe('the Plan Editor opened from the shell', () => {
  test('Demo and cues shows the cues the person kept, read through the shell’s own resources', async () => {
    const h = await mountShellV3({ v3: false, plans: [[PLAN]], renderHome: home,
      route: path => (path === '/v1/exercises/squat/cue-preferences' ? json(CUES) : undefined) });
    await screen.findByTestId('screen-today');
    await flush();
    await act(async () => { h.ctx().openPlan('pa', 'Today'); });
    await flush();
    expect(screen.getByTestId('a-plan-move-1')).toBeTruthy();
    await press('a-plan-move-1');
    expect(h.calls).not.toContain('GET /v1/exercises/squat/cue-preferences');
    await press('a-move-about');
    expect(h.calls.filter(call => call === 'GET /v1/exercises/squat/cue-preferences')).toHaveLength(1);
    expect(within(screen.getByTestId('a-movement-cues')).getByText('1. Brace before you lift.')).toBeTruthy();
    expect(screen.queryByTestId('a-movement-cues-error')).toBeNull();
  });

  test('a cue read that fails says so and reads again on Try again', async () => {
    let failing = true;
    const h = await mountShellV3({ v3: false, plans: [[PLAN]], renderHome: home,
      route: path => (path === '/v1/exercises/squat/cue-preferences'
        ? (failing ? json({ error: { code: 'unavailable', message: 'Down.' } }, 503) : json(CUES)) : undefined) });
    await screen.findByTestId('screen-today');
    await flush();
    await act(async () => { h.ctx().openPlan('pa', 'Today'); });
    await flush();
    await press('a-plan-move-1');
    await press('a-move-about');
    await screen.findByTestId('a-movement-cues-error');
    failing = false;
    await press('a-movement-cues-error-retry');
    expect(within(screen.getByTestId('a-movement-cues')).getByText('1. Brace before you lift.')).toBeTruthy();
    expect(screen.queryByTestId('a-movement-cues-error')).toBeNull();
  });

  test('a catalogue that failed to load says so in the picker, and Try again loads it', async () => {
    let failing = true;
    const h = await mountShellV3({ v3: false, plans: [[PLAN]], renderHome: home,
      route: path => (path === '/v1/exercises' && failing
        ? json({ error: { code: 'unavailable', message: 'Down.' } }, 503) : undefined) });
    await screen.findByTestId('screen-today');
    await flush();
    await act(async () => { h.ctx().openPlans('Today'); });
    await flush();
    await press('a-plan-create');
    await press('a-plan-add');
    expect(screen.getByTestId('a-pick-catalog-error')).toBeTruthy();
    expect(screen.queryByText('No movements are available yet.')).toBeNull();
    const before = h.calls.filter(call => call === 'GET /v1/exercises').length;
    failing = false;
    await press('a-pick-catalog-error-retry');
    expect(h.calls.filter(call => call === 'GET /v1/exercises').length).toBeGreaterThan(before);
    expect(screen.queryByTestId('a-pick-catalog-error')).toBeNull();
    expect(screen.getByTestId(`a-pick-${EXERCISES[0]!.id}`)).toBeTruthy();
  });
});
