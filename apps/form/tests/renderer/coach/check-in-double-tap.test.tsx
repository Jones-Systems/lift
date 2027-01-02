// The second tap of a double-tap lands on whatever took the button's place. It must never report a warning sign.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { AdaptiveCoach, type AdaptiveCoachProps } from '../../../src/features/adaptive/AdaptiveCoach';

let clock = 0;
beforeEach(() => { jest.spyOn(performance, 'now').mockImplementation(() => clock); });
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

const at = '2026-01-01T12:00:00.000Z';
const coach: AdaptiveCoachProps = {
  plan: { id: 'plan', revision: 1, name: 'Row day', minutes: 20, archived: false, createdAt: at, updatedAt: at,
    items: [{ id: 'item', exerciseId: 'row', setTarget: 2, repMin: 6, repMax: 8, targetKg: 2 }] },
  appMode: 'basic', workoutState: 'idle', exercises: [{ id: 'row', name: 'Row' }], sessionGeneration: 'one',
  account: { accountId: 'synthetic', profile: { revision: 1, goals: ['stronger'] },
    preferences: { revision: 1, equipment: ['dumbbells'], loadUnit: 'kg' } },
  isCurrentSession: () => true, onUnauthenticated: () => {},
  api: { captureAuthContext: () => ({ isCurrent: () => true }), request: () => new Promise(() => {}) },
};
/** A finger on the glass: a parent that takes the touch keeps it from the row. VoiceOver presses the row directly. */
async function touch(role: 'button' | 'checkbox' | 'radio', name: string) {
  const target = screen.getByRole(role, { name });
  if (await fireEvent(target, 'startShouldSetResponderCapture') !== true) await fireEvent.press(target);
}
const stopped = () => screen.queryByText(/^Stop exercising/);

const cases: [string, 'checkbox' | 'radio', string][] = [
  ['Confirm and check', 'checkbox', 'Feeling faint now'],
  ['Edit answers', 'radio', 'Head injury while taking an anticoagulant (blood thinner)'],
  ['More symptoms', 'radio', 'Severe breathlessness'],
];
async function open(button: string) {
  await render(<AdaptiveCoach {...coach} />);
  clock += 1000;
  await touch('radio', 'No symptoms');
  if (button !== 'More symptoms') await touch('button', 'Review answers');
  await touch('button', button);
}

test.each(cases)('a double-tap on %s reports nothing, and a tap once the list can be read still does', async (button, role, warning) => {
  await open(button);
  clock += 300;
  await touch(role, warning);
  expect(stopped()).toBeNull();
  clock += 200;
  await touch(role, warning);
  expect(stopped()).toBeTruthy();
});

test('a double-tap on Other warning signs adds nothing to the first report', async () => {
  await open('Confirm and check');
  clock += 1000;
  await touch('checkbox', 'Weakness that prevents my usual tasks');
  const first = stopped()?.props.children;
  clock += 1000;
  await touch('button', 'Other warning signs');
  clock += 300;
  await touch('checkbox', 'Chest pain or pressure');
  expect(stopped()?.props.children).toEqual(first);
  expect(screen.getByRole('checkbox', { name: 'Chest pain or pressure' })).toBeTruthy();
});

test('VoiceOver can report a warning sign at once', async () => {
  await open('Confirm and check');
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Chest pain or pressure' }));
  expect(stopped()).toBeTruthy();
});
