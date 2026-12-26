import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Exercise, Plan } from '../../src/api/domain';
import type { FormResources } from '../../src/api/resources';
import { ApiError } from '../../src/api/transport';
import { PlanEditScreen } from '../../src/features/plans/PlansScreens';

afterEach(async () => { await cleanup(); });

const plan = {
  id: 'plan-1', revision: 4, name: 'My plan', minutes: 30, archived: false,
  items: [
    { id: 'item-1', exerciseId: 'goblet-squat', setTarget: 3, repMin: 8, repMax: 10, targetKg: 20 },
    { id: 'item-2', exerciseId: 'calf-raise', setTarget: 3, repMin: 8, repMax: 10, targetKg: 0 },
  ],
  createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
} as Plan;
const exercises = [
  { id: 'goblet-squat', name: 'Goblet squat', retired: false }, { id: 'calf-raise', name: 'Standing calf raise', retired: false },
] as Exercise[];

type EditPlan = FormResources['editPlan'];
type CreatePlan = FormResources['createPlan'];

async function mount(initial: Plan | null = plan, over: { editPlan?: EditPlan; createPlan?: CreatePlan; latest?: () => Plan } = {}) {
  const onBack = jest.fn(), onSaved = jest.fn(() => true);
  const editPlan = jest.fn<EditPlan>(over.editPlan ?? (async (base, body) => ({ ...base, ...body, revision: base.revision + 1 }) as Plan));
  const createPlan = jest.fn<CreatePlan>(over.createPlan ?? (async (fields) => ({ ...plan, ...fields, revision: 1 }) as Plan));
  const resources = { api: { captureAuthContext: () => ({ isCurrent: () => true }) }, editPlan, createPlan,
    sourceTraining: async () => ({ plans: async () => ({ items: [over.latest?.()] }) }) } as unknown as FormResources;
  await render(<PlanEditScreen resources={resources} plan={initial} exercises={exercises} appMode="basic" loadUnit="kg" defaultMinutes={30}
    onBack={onBack} onSaved={onSaved} onUnauthenticated={jest.fn()} />);
  return { onBack, onSaved, editPlan, createPlan };
}
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
async function removeSecond() { await press('a-plan-move-2'); await press('a-move-remove'); }

test('Back with nothing changed leaves without a question', async () => {
  const f = await mount();
  await press('a-back');
  expect(f.onBack.mock.calls).toEqual([[false]]);
  expect(screen.queryByTestId('a-plan-leave')).toBeNull();
});

test('Back with unsaved changes asks, and Keep editing keeps them', async () => {
  const f = await mount();
  await removeSecond();
  await press('a-back');
  expect(f.onBack).not.toHaveBeenCalled();
  expect(screen.getByTestId('a-plan-leave')).toBeTruthy();
  await press('a-plan-leave-keep');
  expect(screen.queryByTestId('a-plan-leave')).toBeNull();
  expect(screen.queryByTestId('a-plan-move-2')).toBeNull();
  expect(f.onBack).not.toHaveBeenCalled();
  expect(f.editPlan).not.toHaveBeenCalled();
});

test('Discard leaves without saving', async () => {
  const f = await mount();
  await removeSecond();
  await press('a-back');
  await press('a-plan-leave-discard');
  expect(f.onBack).toHaveBeenCalledTimes(1);
  expect(f.editPlan).not.toHaveBeenCalled();
});

test('Save sends the changes once', async () => {
  const f = await mount();
  await removeSecond();
  await press('a-back');
  await press('a-plan-leave-save');
  expect(f.editPlan).toHaveBeenCalledTimes(1);
  expect(f.editPlan.mock.calls[0]![1]).toEqual({ items: [plan.items[0]] });
  expect(f.onSaved).toHaveBeenCalledTimes(1);
});

test('a failed save stays on the screen with the changes and the reason', async () => {
  const f = await mount(plan, { editPlan: async () => { throw new ApiError(500, 'server_error', 'Synthetic failure'); } });
  await removeSecond();
  await press('a-back');
  await press('a-plan-leave-save');
  expect(screen.queryByTestId('a-plan-leave')).toBeNull();
  expect(screen.getByTestId('a-notice')).toBeTruthy();
  expect(screen.queryByTestId('a-plan-move-2')).toBeNull();
  expect(f.onBack).not.toHaveBeenCalled();
  expect(f.onSaved).not.toHaveBeenCalled();
});

test('a new plan asks only once it holds a movement', async () => {
  const f = await mount(null);
  await press('a-pick-close');
  expect(f.onBack).toHaveBeenCalledTimes(1);
  await act(async () => { fireEvent.press(screen.getByTestId('a-plan-add')); });
  await fireEvent.press(screen.getByText('Goblet squat'));
  await press('a-move-save');
  await press('a-back');
  expect(f.onBack).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('a-plan-leave')).toBeTruthy();
  await press('a-plan-leave-save');
  expect(f.createPlan).toHaveBeenCalledTimes(1);
});

const lost = () => new ApiError(0, 'network_unavailable', 'Synthetic lost reply', true);

test('Back still works while a save cannot be confirmed: keep, save again or discard', async () => {
  const edits: unknown[] = [];
  const f = await mount(plan, { editPlan: async (base, body) => {
    edits.push(body);
    throw lost();
  } });
  await removeSecond();
  await press('a-plan-done');
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  await press('a-back');
  expect(screen.getByText(/may still have gone through/)).toBeTruthy();
  await press('a-plan-leave-keep');
  expect(f.onBack).not.toHaveBeenCalled();
  await press('a-back');
  await press('a-plan-leave-save');
  expect(edits).toEqual([{ items: [plan.items[0]] }, { items: [plan.items[0]] }]);
  await press('a-back');
  await press('a-plan-leave-discard');
  // The save may have gone through, so the plans are read again.
  expect(f.onBack.mock.calls).toEqual([[true]]);
  expect(f.onSaved).not.toHaveBeenCalled();
});

test.each([
  ['a movement', removeSecond, { items: [plan.items[0]!] }],
  ['the name', () => fireEvent.changeText(screen.getByLabelText('Plan name'), 'Leg day'), { name: 'Leg day' }],
])('a change to %s that was saved, though its reply was lost, counts as saved on Try again', async (_what, change, sent) => {
  let saved = plan;
  const f = await mount(plan, { latest: () => saved, editPlan: async (base, body) => {
    if (base.revision !== saved.revision) throw new ApiError(409, 'stale_revision', 'Changed');
    saved = { ...saved, ...body, revision: saved.revision + 1 } as Plan;
    throw lost();
  } });
  await change();
  await press('a-plan-done');
  await act(async () => { await fireEvent.press(screen.getByRole('button', { name: 'Try again' })); });
  expect(f.onSaved.mock.calls).toEqual([[{ ...plan, ...sent, revision: 5 }]]);
  expect(screen.queryByTestId('a-notice')).toBeNull();
});

test('Back works while a save is still on its way', async () => {
  const f = await mount(plan, { editPlan: () => new Promise<Plan>(() => {}) });
  await removeSecond();
  await press('a-plan-done');
  await press('a-back');
  await press('a-plan-leave-discard');
  expect(f.onBack).toHaveBeenCalledTimes(1);
});

test('a new plan can be named', async () => {
  const f = await mount(null);
  await fireEvent.press(screen.getByText('Goblet squat'));
  await press('a-move-save');
  await fireEvent.changeText(screen.getByLabelText('Plan name'), ' Leg day ');
  expect(screen.getByTestId('a-plan-title')).toHaveTextContent('Leg day');
  await press('a-plan-done');
  expect(f.createPlan.mock.calls[0]![0]).toMatchObject({ name: 'Leg day', items: [{ exerciseId: 'goblet-squat' }] });
});

test('renaming a plan sends only the name, and an empty name keeps the saved one', async () => {
  const f = await mount();
  await fireEvent.changeText(screen.getByLabelText('Plan name'), '  ');
  await press('a-back');
  expect(f.onBack).toHaveBeenCalledTimes(1);
  await fireEvent.changeText(screen.getByLabelText('Plan name'), 'Leg day');
  await press('a-plan-done');
  expect(f.editPlan.mock.calls.map(call => call[1])).toEqual([{ name: 'Leg day' }]);
});
