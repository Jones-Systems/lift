import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';
import { act, cleanup, screen } from '@testing-library/react-native';
import { openSettings, press } from './editable-account';

// Studio on the website saves Basic or Advanced to the account. The open app shows it when it returns to the front.
const listeners = new Set<(state: AppStateStatus) => void>();
beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((event, listener) => {
    const change = listener as (state: AppStateStatus) => void;
    if (event === 'change') listeners.add(change);
    return { remove() { listeners.delete(change); } } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(async () => { await cleanup(); listeners.clear(); jest.restoreAllMocks(); });

const settle = () => act(async () => { for (let i = 0; i < 6; i++) await new Promise(resolve => setImmediate(resolve)); });
const returnToFront = async () => {
  await act(async () => { for (const listener of [...listeners]) listener('active'); });
  await settle();
};
const selected = (mode: 'basic' | 'advanced') => expect(screen.getByTestId(`a-mode-${mode}`)).toBeChecked();

test('detail changed on the website shows when the app returns to the front', async () => {
  const { account } = await openSettings();
  selected('basic');
  Object.assign(account.preferences, { appMode: 'advanced', revision: 8 });
  await returnToFront();
  selected('advanced');
});

test('an older account answer does not undo a detail choice saved on this phone', async () => {
  const { account } = await openSettings();
  await press('a-mode-advanced');
  await settle();
  expect(account.preferences).toMatchObject({ appMode: 'advanced', revision: 8 });
  Object.assign(account.preferences, { appMode: 'basic', revision: 7 });
  await returnToFront();
  selected('advanced');
});
