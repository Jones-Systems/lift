// What VoiceOver hears in the Coach check-in: which question it is on, and why the answers can't be reviewed yet.
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { AdaptiveRequest } from '../../../../../services/api/src/planning/adaptive/contracts';
import type { Plan } from '../../../src/api/domain';
import { CheckIn } from '../../../src/features/adaptive/CheckIn';

const at = '2026-01-01T12:00:00.000Z';
const plan: Plan = { id: 'plan', revision: 4, name: 'Morning practice', minutes: 35, archived: false, createdAt: at, updatedAt: at,
  items: [{ id: 'item', exerciseId: 'row', setTarget: 2, repMin: 6, repMax: 8, targetKg: 10 }] };
let said: string[] = [];
async function open() {
  said = [];
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(text => { said.push(text); });
  await render(<CheckIn plan={plan} request={{ turns: [] } as unknown as AdaptiveRequest} names={new Map([['row', 'Dumbbell row']])}
    goals={['stronger']} equipment={['dumbbells']} uncertain={false} onUncertain={() => {}} onConfirm={() => {}} onWarning={() => {}} />);
}
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

test('a reason the answers cannot be reviewed is spoken when it changes, not when the page opens', async () => {
  await open();
  expect(screen.getByText('Choose a symptom answer before reviewing.')).toBeTruthy();
  expect(said).toEqual([]);
  await fireEvent.press(screen.getByRole('radio', { name: 'No symptoms' }));
  expect(said).toEqual([]);
  await fireEvent.changeText(screen.getByTestId('coach-minutes-input'), '181');
  expect(said).toEqual(['Enter a whole number of minutes from 0 to 180.']);
});

test('each question is a heading, so VoiceOver can move between them', async () => {
  await open();
  await fireEvent.press(screen.getByRole('button', { name: 'More session details' }));
  for (const name of ['Symptoms and recent injuries', 'What’s different?', 'Today’s effort', 'How did your last session feel?',
    'Which goal matters today?', 'Available equipment', 'Movements to leave out']) expect(screen.getByRole('header', { name })).toBeTruthy();
});
