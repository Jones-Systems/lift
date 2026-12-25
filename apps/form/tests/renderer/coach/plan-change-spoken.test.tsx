// A plan change says why its button cannot be used, and says it again when the reason changes.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { cleanup, render, screen } from '@testing-library/react-native';
import { ChangeConfirmation } from '../../../src/features/adaptive/PlanChange';

type Props = React.ComponentProps<typeof ChangeConfirmation>;
let said: string[] = [], queued: string[] = [];
beforeEach(() => {
  said = []; queued = [];
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(text => { said.push(text); });
  jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation((text, options) => { (options.queue ? queued : said).push(text); });
});
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

const plan = { id: 'plan', name: 'Morning practice', minutes: 35 };
const receipt = { status: 'applied', fromRevision: 4, toRevision: 5 };
const page = (change: object, over: object = {}) => <ChangeConfirmation {...{ enabled: true, stale: false, workoutState: 'idle',
  undo() {}, leave() {}, retry() {}, onWarning() {}, ...over,
  change: { command: ['/v1/adaptive/apply'], plan, option: { plan: { name: 'Short session', minutes: 20 } }, receipt, ...change } } as unknown as Props} />;
const DURING = 'Plan changes are unavailable during a workout.', CHECKING = 'Checking for an active workout…', OFF = 'Plan changes are temporarily unavailable.';

test('a saved change also says why it cannot be undone, after the result and not over it', async () => {
  const view = await render(page({ stage: 'confirmed' }, { workoutState: 'checking' }));
  expect(said).toEqual(['Form saved Short session (20 minutes).']);
  expect(queued).toEqual([CHECKING]);
  await view.rerender(page({ stage: 'confirmed' }, { workoutState: 'active' }));
  expect(queued).toEqual([CHECKING, DURING]);
  await view.rerender(page({ stage: 'confirmed' }));
  expect(queued).toHaveLength(2);
  expect(screen.queryByText(DURING)).toBeNull();
});

test('a change that could not be confirmed says why Retry has to wait', async () => {
  await render(page({ stage: 'unknown' }, { workoutState: 'active' }));
  expect(said).toHaveLength(1);
  expect(queued).toEqual([DURING]);
});

test('an outdated change says when plan changes are off', async () => {
  await render(page({ stage: 'blocked' }, { enabled: false }));
  expect(said).toHaveLength(1);
  expect(queued).toEqual([OFF]);
});
