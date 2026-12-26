// While a plan is being saved its rows cannot be used: they say so, and the wait itself is spoken.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Exercise, Plan } from '../../../src/api/domain';
import type { FormResources } from '../../../src/api/resources';
import { PlanEditScreen, PlansScreen } from '../../../src/features/plans/PlansScreens';

let said: string[] = [];
beforeEach(() => { said = []; jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(text => { said.push(text); }); });
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

const item = (id: string, exerciseId: string) => ({ id, exerciseId, setTarget: 3, repMin: 8, repMax: 10, targetKg: 0 });
const plan: Plan = { id: 'plan', revision: 4, name: 'My plan', minutes: 30, archived: false, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
  items: [item('one', 'squat'), item('two', 'raise')] };
const exercises = [{ id: 'squat', name: 'Goblet squat', retired: false }, { id: 'raise', name: 'Calf raise', retired: false }] as Exercise[];
const press = (id: string) => act(async () => { await fireEvent.press(screen.getByTestId(id)); });

test('saving is spoken once, and the rows it blocks are spoken as unavailable', async () => {
  let saved!: (value: Plan) => void;
  const resources = { api: { captureAuthContext: () => ({ isCurrent: () => true }) },
    editPlan: () => new Promise<Plan>(resolve => { saved = resolve; }) } as unknown as FormResources;
  await render(<PlanEditScreen resources={resources} plan={plan} exercises={exercises} appMode="basic" loadUnit="kg" defaultMinutes={30}
    onBack={() => {}} onSaved={() => true} onUnauthenticated={() => {}} />);
  await press('a-plan-move-2'); await press('a-move-remove');
  expect(said).toEqual([]);
  await press('a-plan-done');
  expect(said).toEqual(['Saving your plan…']);
  expect(screen.getByRole('button', { name: /Goblet squat/, disabled: true })).toBeTruthy();
  await act(async () => { saved({ ...plan, revision: 5, items: plan.items.slice(0, 1) }); });
  expect(screen.getByRole('button', { name: /Goblet squat/, disabled: false })).toBeTruthy();
  expect(said).toHaveLength(1);
});

test('plans that fail to load say so', async () => {
  await render(<PlansScreen plans={[]} activePlanId={null} backLabel="Today" error="Your plans didn’t load." onBack={() => {}} onOpen={() => {}}
    onCreate={() => {}} onRetry={() => {}} />);
  expect(said).toEqual(['Your plans didn’t load.']);
});
