// The Body screen: three tiles, one entry sheet, units, clamping and Skip. A seed is never an answer, so an
// untouched sheet writes nothing and Set waits for a value.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as motion from '../../src/features/shared/motion';
import { byId, draftAt, maybeId, mountFlow } from './onboarding-v3-harness';

let haptic: jest.SpiedFunction<typeof motion.haptic>;
let announce: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibility>;
const intents = () => haptic.mock.calls.map(call => call[0]);

beforeEach(() => {
  haptic = jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

const press = (id: string) => fireEvent.press(byId(id));
const children = (id: string) => {
  const value = byId(id).props.children;
  return Array.isArray(value) ? value.join('') : String(value ?? '');
};
const accessibleLabel = (id: string) => String(byId(id).props.accessibilityLabel ?? '');

async function atBody(options: Parameters<typeof mountFlow>[0] = {}) {
  const mounted = await mountFlow({ seed: draftAt('body', { answers: { name: 'Rowan', goals: ['stronger'], trainingBackground: 'returning' } }), ...options });
  await screen.findByTestId('a-body-age');
  return mounted;
}
const savedAnswers = async (device: Awaited<ReturnType<typeof atBody>>['device']) => (await device.drafts.load())?.answers;

describe('tiles and the entry sheet', () => {
  test('every tile starts as Add, and Set waits for a value; pressing it early writes nothing', async () => {
    const { device } = await atBody();
    expect(children('a-body-age-value')).toBe('Add');
    expect(children('a-body-height-value')).toBe('Add');
    expect(children('a-body-weight-value')).toBe('Add');
    await press('a-body-age');
    await screen.findByTestId('a-body-sheet');
    expect(byId('a-body-set').props.accessibilityState).toMatchObject({ disabled: true });
    expect(byId('a-body-field-input').props.placeholder).toBe('40');
    haptic.mockClear();
    await press('a-body-set');
    expect(intents()).toEqual([]);
    await press('a-body-close');
    expect(children('a-body-age-value')).toBe('Add');
    expect((await savedAnswers(device))?.age).toBeUndefined();
  });

  test('typing a number enables Set; Set writes it, rolls the tile and fires one selection haptic', async () => {
    const { device } = await atBody();
    await press('a-body-age');
    await fireEvent.changeText(await screen.findByTestId('a-body-field-input'), '34');
    expect(byId('a-body-set').props.accessibilityState).toMatchObject({ disabled: false });
    haptic.mockClear();
    await press('a-body-set');
    expect(intents()).toEqual(['selection']);
    expect(children('a-body-age-value')).toBe('34');
    await press('a-continue');
    await screen.findByTestId('a-area-knee');
    await waitFor(async () => expect((await savedAnswers(device))?.age).toBe(34));
  });

  test('the first stepper press starts from the seed; the stepper is adjustable for assistive tech', async () => {
    await atBody();
    await press('a-body-age');
    await screen.findByTestId('a-body-field-input');
    haptic.mockClear();
    await press('a-body-field-up');
    expect(byId('a-body-field-input').props.value).toBe('41');
    expect(intents()).toEqual(['selection']);
    await press('a-body-field-down');
    await press('a-body-field-down');
    expect(byId('a-body-field-input').props.value).toBe('39');
    const stepper = byId('a-body-field-stepper');
    expect(stepper.props.accessibilityRole).toBe('adjustable');
    expect(stepper.props.accessibilityActions).toEqual(expect.arrayContaining([{ name: 'increment' }, { name: 'decrement' }]));
    await fireEvent(stepper, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(byId('a-body-field-input').props.value).toBe('40');
  });

  test('a number past the range is moved to its edge and said aloud', async () => {
    await atBody();
    await press('a-body-age');
    await fireEvent.changeText(await screen.findByTestId('a-body-field-input'), '200');
    await press('a-body-set');
    expect(children('a-body-age-value')).toBe('120');
    expect(announce).toHaveBeenCalledWith('Set to 120, the most allowed.');
  });

  test('"Rather not say" writes null and the tile reads Not shared', async () => {
    const { device } = await atBody();
    await press('a-body-age');
    await screen.findByTestId('a-age-none');
    await press('a-age-none');
    expect(children('a-body-age-value')).toBe('Not shared');
    await press('a-skip');
    await screen.findByTestId('a-area-knee');
    await waitFor(async () => expect((await savedAnswers(device))?.age).toBeNull());
  });
});

describe('units', () => {
  test('height in feet and inches is stored as centimetres and shown back in feet and inches', async () => {
    const { device } = await atBody();
    await press('a-body-height');
    await press(await screen.findByTestId('a-unit-height-ft-in').then(() => 'a-unit-height-ft-in'));
    await fireEvent.changeText(byId('a-body-feet-input'), '5');
    await fireEvent.changeText(byId('a-body-inches-input'), '7');
    await press('a-body-set');
    expect(children('a-body-height-value')).toBe('5′ 7″');
    await press('a-continue');
    await screen.findByTestId('a-area-knee');
    await waitFor(async () => {
      const saved = await device.drafts.load();
      expect(saved?.answers.heightCm).toBe(170.2);
      expect(saved?.preferences.heightUnit).toBe('ft-in');
    });
  });

  test('weight in pounds is stored as kilograms and the unit is kept as a preference', async () => {
    const { device } = await atBody();
    await press('a-body-weight');
    await press(await screen.findByTestId('a-unit-weight-lb').then(() => 'a-unit-weight-lb'));
    await fireEvent.changeText(byId('a-body-field-input'), '154');
    await press('a-body-set');
    expect(children('a-body-weight-value')).toBe('154');
    await press('a-continue');
    await screen.findByTestId('a-area-knee');
    await waitFor(async () => {
      const saved = await device.drafts.load();
      expect(saved?.answers.weightKg).toBe(69.9);
      expect(saved?.preferences.loadUnit).toBe('lb');
    });
  });

  test('a US locale starts in feet, inches and pounds; any other starts metric', async () => {
    // No unit has been chosen yet, so the locale decides.
    const unitless = draftAt('body', { preferences: { equipment: ['dumbbells'], trainingDaysPerWeek: 3, sessionMinutes: 35 } });
    await atBody({ locale: 'en-US', seed: unitless });
    await press('a-body-height');
    expect((await screen.findByTestId('a-unit-height-ft-in')).props.accessibilityState).toMatchObject({ checked: true });
    await press('a-body-close');
    await cleanup();
    await atBody({ locale: 'en-GB', seed: unitless });
    await press('a-body-height');
    expect((await screen.findByTestId('a-unit-height-cm')).props.accessibilityState).toMatchObject({ checked: true });
  });
});

describe('Skip and existing values', () => {
  test('Skip writes null to all three numbers and moves on', async () => {
    const { device } = await atBody();
    await press('a-skip');
    await screen.findByTestId('a-area-knee');
    await waitFor(async () => {
      const answers = await savedAnswers(device);
      expect(answers).toMatchObject({ age: null, heightCm: null, weightKg: null });
    });
  });

  test('values already on the draft show on their tiles and are editable', async () => {
    await atBody({ seed: draftAt('body', { answers: { name: 'Rowan', goals: ['stronger'], trainingBackground: 'returning', age: 52, heightCm: 180, weightKg: 81.5 } }) });
    expect(children('a-body-age-value')).toBe('52');
    expect(children('a-body-height-value')).toBe('180');
    expect(children('a-body-weight-value')).toBe('81.5');
    expect(accessibleLabel('a-body-age')).toBe('Age, 52 years');
    await press('a-body-age');
    expect((await screen.findByTestId('a-body-field-input')).props.value).toBe('52');
    expect(maybeId('a-body-sheet')).not.toBeNull();
  });
});
