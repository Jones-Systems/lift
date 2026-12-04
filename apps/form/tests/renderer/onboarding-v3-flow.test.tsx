import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, screen } from '@testing-library/react-native';
import * as motion from '../../src/features/shared/motion';
import { byId, mountFlow } from './onboarding-v3-harness';

afterEach(async () => { await cleanup(); jest.useRealTimers(); });

test('smoke: welcome renders', async () => {
  jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  await mountFlow();
  expect(await screen.findByTestId('a-start')).toBeTruthy();
  await fireEvent.press(byId('a-start'));
  expect(await screen.findByTestId('a-rep')).toBeTruthy();
});
