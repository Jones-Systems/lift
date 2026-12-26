// Two phones edit one plan. The one that saves second sees both sets of changes before it saves, and loses neither.
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { ApiError } from '../../../src/api/client';
import type { Exercise, Plan, PlanItem } from '../../../src/api/domain';
import type { FormResources } from '../../../src/api/resources';
import { PlanEditScreen } from '../../../src/features/plans/PlansScreens';

afterEach(async () => { await cleanup(); });

const at = '2026-10-01T00:00:00Z';
const item = (id: string, over: Partial<PlanItem> = {}): PlanItem => ({ id, exerciseId: id, setTarget: 3, repMin: 8, repMax: 10, targetKg: 20, ...over });
const plan: Plan = { id: 'plan', revision: 1, name: 'My plan', minutes: 30, archived: false, createdAt: at, updatedAt: at, items: [item('squat'), item('raise')] };
const exercises = [['squat', 'Goblet squat'], ['raise', 'Calf raise'], ['row', 'Dumbbell row']].map(([id, name]) => ({ id, name, retired: false })) as Exercise[];
const press = (id: string) => act(async () => { await fireEvent.press(screen.getByTestId(id)); });
const heavier = () => act(async () => { await fireEvent(screen.getByTestId('a-move-weight-value'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } }); });
const shown = (name: RegExp) => screen.queryByRole('button', { name }) !== null;

/** The other phone's items are saved while this phone is editing. */
async function open(theirs: PlanItem[], newer = false) {
  let saved: Plan = plan;
  const onSaved = jest.fn<(value: Plan) => boolean>(() => true);
  const resources = { api: { captureAuthContext: () => ({ isCurrent: () => true }) },
    editPlan: async (base: Plan, change: Partial<Plan>) => {
      if (base.revision !== saved.revision) throw new ApiError(409, 'stale_revision', 'Changed');
      return saved = { ...saved, ...change, revision: saved.revision + 1 };
    },
    sourceTraining: async () => ({ plans: async () => newer ? { items: [], newer: [plan.id] } : { items: [saved] } }) } as unknown as FormResources;
  await render(<PlanEditScreen resources={resources} plan={plan} exercises={exercises} appMode="advanced" loadUnit="kg" defaultMinutes={30}
    onBack={() => {}} onSaved={onSaved} onUnauthenticated={() => {}} />);
  saved = { ...plan, revision: 2, items: theirs };
  return { onSaved, saved: () => saved };
}

test('a movement added and one changed on another phone are shown before saving, next to this phone’s own change', async () => {
  const added = item('row', { targetKg: 12 });
  const { saved, onSaved } = await open([item('squat', { setTarget: 5 }), item('raise', { repMin: 12, repMax: 15 }), added]);
  await press('a-plan-move-1'); await heavier(); await press('a-move-save');
  await press('a-plan-done');
  expect(screen.getByText(/changed on another device/)).toBeTruthy();
  expect(onSaved).not.toHaveBeenCalled();
  expect(shown(/Dumbbell row/)).toBe(true);
  expect(shown(/Calf raise.*12.15 reps/)).toBe(true);
  expect(shown(/Goblet squat.*5 sets.*20\.5 kg/)).toBe(true);
  await press('a-plan-done');
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(saved().items).toEqual([item('squat', { setTarget: 5, targetKg: 20.5 }), item('raise', { repMin: 12, repMax: 15 }), added]);
});

test('a movement removed here stays removed, and one changed here stays even if the other phone removed it', async () => {
  const { saved } = await open([item('raise', { setTarget: 4 })]);
  await press('a-plan-move-2'); await press('a-move-remove');
  await press('a-plan-move-1'); await heavier(); await press('a-move-save');
  await press('a-plan-done');
  expect(shown(/Calf raise/)).toBe(false);
  expect(shown(/Goblet squat.*20\.5 kg/)).toBe(true);
  await press('a-plan-done');
  expect(saved().items).toEqual([item('squat', { targetKg: 20.5 })]);
});

test('a movement removed on the other phone and not touched here is gone', async () => {
  const { saved } = await open([item('raise')]);
  await press('a-plan-move-2'); await heavier(); await press('a-move-save');
  await press('a-plan-done');
  expect(shown(/Goblet squat/)).toBe(false);
  await press('a-plan-done');
  expect(saved().items).toEqual([item('raise', { targetKg: 20.5 })]);
});

test('a plan the other phone saved in a newer format asks for an update, and nothing is saved over it', async () => {
  const { saved, onSaved } = await open([item('raise')], true);
  await press('a-plan-move-2'); await heavier(); await press('a-move-save');
  await press('a-plan-done');
  expect(screen.getByText('Update the app to see this')).toBeTruthy();
  expect(screen.getByTestId('a-plan-done')).toBeDisabled();
  expect(shown(/Calf raise.*20\.5 kg/)).toBe(true);
  expect(onSaved).not.toHaveBeenCalled();
  expect(saved().items).toEqual([item('raise')]);
});
