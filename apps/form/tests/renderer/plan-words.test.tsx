import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { cleanup, screen } from '@testing-library/react-native';
import type { Plan } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { contextReviewRows } from '../../src/features/training/context-review/rows';
import { openSettings, press } from './editable-account';

beforeEach(() => { jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false); });
afterEach(async () => { await cleanup(); });

const plan = (id: string, name: string, updatedAt: string): Plan => ({ id, name, minutes: 30, revision: 1, archived: false,
  createdAt: '2027-03-01T08:00:00.000Z', updatedAt, items: [{ id: `${id}-1`, exerciseId: 'goblet-squat', setTarget: 3, repMin: 8, repMax: 10, targetKg: 12 }] });

test('Plans says the top plan is the one changed last, not one the person made active', async () => {
  const items = [plan('a', 'Upper', '2027-03-01T08:00:00.000Z'), plan('b', 'Lower', '2027-03-02T08:00:00.000Z')];
  // The renderer cannot load this module on demand, so the real shell gets the plans here.
  jest.spyOn(FormResources.prototype, 'sourceTraining').mockResolvedValue({ plans: async () => ({ items }) } as never);
  await openSettings();
  await press('a-row-plans');
  const top = await screen.findByTestId('a-plan-active');
  expect(top).toHaveTextContent(/^Last changed ?Lower/);
  expect(screen.queryByText('Active')).toBeNull();
});

test('the row for days a week and minutes says that, and never that it schedules anything', async () => {
  const { account } = await openSettings();
  expect(screen.getByTestId('a-row-schedule')).toHaveTextContent('How often and how long', { exact: false });
  expect(screen.getByTestId('a-row-schedule')).toHaveTextContent('3 days · 35 min', { exact: false });
  expect(screen.queryByText('Schedule')).toBeNull();
  expect(contextReviewRows(account).find(row => row.id === 'schedule')).toMatchObject({ label: 'How often and how long', text: '3 days a week, 35 minutes' });
});
