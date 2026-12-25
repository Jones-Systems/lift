// On a small phone at the largest text, buttons pinned over the page would hide the answers they ask for.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, test } from '@jest/globals';
import { Dimensions } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AdaptiveCoach, type AdaptiveCoachProps } from '../../../src/features/adaptive/AdaptiveCoach';

const window = Dimensions.get('window'), device = Dimensions.get('screen');
const textSize = (fontScale: number) => act(async () => { Dimensions.set({ window: { ...window, fontScale }, screen: { ...device, fontScale } }); });
afterEach(async () => { await cleanup(); Dimensions.set({ window, screen: device }); });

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
const reason = 'Choose a symptom answer before reviewing.';

test('at normal text size the review button stays at the bottom of the screen', async () => {
  await textSize(1);
  await render(<AdaptiveCoach {...coach} />);
  const pinned = within(screen.getByTestId('screen-coach-footer'));
  expect(pinned.getByText(reason)).toBeTruthy();
  expect(pinned.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  expect(screen.getAllByRole('button', { name: 'Review answers' })).toHaveLength(1);
});

test('at large text the review button follows the answers instead of covering them', async () => {
  await textSize(3.1);
  await render(<AdaptiveCoach {...coach} />);
  expect(screen.queryByTestId('screen-coach-footer')).toBeNull();
  expect(screen.getByText(reason)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', { name: 'No symptoms' }));
  expect(screen.queryByText(reason)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Review answers' }));
  expect(screen.getByText('Check your answers')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Review answers' })).toBeNull();
});
