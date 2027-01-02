// The movement library where people meet it: inside the whole app, reached from More, changing today's real workout.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { forgetPlace } from '../../src/movements/place';
import { launch, opened } from '../../src/whole/core/store';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
jest.mock('../../src/movements/figure/Mover', () => ({ Mover: () => null }));
afterEach(async () => { await cleanup(); forgetPlace(); });
const open = (at: string, state?: string, p?: Record<string, string>) => render(<WholeApp start={() => launch(at, state, false, p)} />);
const press = (id: string) => fireEvent.press(screen.getByTestId(id));

test('More, Movements, add one, see it in the workout, and go back to the same filtered list', async () => {
  await open('more'); await press('more-library'); await press('area-chest'); await press('open-wall-push-up');
  await press('add'); await press('see-workout'); expect(screen.getByText('Wall push-up')).toBeTruthy();
  await press('back'); expect(screen.getByTestId('in-workout')).toBeTruthy();
  await press('movement-back'); expect(screen.getByTestId('open-wall-push-up')).toBeTruthy(); expect(screen.queryByTestId('open-calf-raise')).toBeNull();
});
test('Undo takes out only what was added', async () => {
  await open('movement', undefined, { id: 'calf-raise' }); await press('add'); await press('undo-add'); expect(screen.getByTestId('add')).toBeTruthy();
  await press('tab-today'); expect(screen.queryByText('Calf raise')).toBeNull(); expect(screen.getAllByText('Goblet squat').length).toBeGreaterThan(0);
});
test('a muscle is chosen in the app’s own sheet', async () => {
  await open('library'); await press('open-muscle'); const sheet = within(screen.getByTestId('sheet'));
  await fireEvent.press(sheet.getByTestId('muscle-chest')); await fireEvent.press(sheet.getByTestId('muscle-done'));
  expect(screen.queryByTestId('sheet')).toBeNull(); expect(screen.queryByTestId('open-calf-raise')).toBeNull(); expect(screen.getByTestId('open-push-up')).toBeTruthy();
});
test('during a workout the page lies over it, adds nothing and leads back to the set', async () => {
  await render(<WholeApp start={() => { const s = launch('workout', 'cues'); return { ...s, nav: opened(s.nav, 'movement', { id: 'goblet-squat' }) }; }} />);
  expect(screen.queryByTestId('log')).toBeNull(); expect(screen.queryByTestId('add')).toBeNull();
  await press('movement-back'); expect(screen.getByTestId('log')).toBeTruthy();
});
test('opened from the warm-up, the page leads back to the warm-up', async () => {
  await render(<WholeApp start={() => { const s = launch('workout'); return { ...s, nav: opened(s.nav, 'movement', { id: 'goblet-squat' }) }; }} />);
  expect(screen.queryByTestId('skip-warm-up')).toBeNull(); expect(screen.queryByTestId('add')).toBeNull();
  await press('movement-back'); expect(screen.getByTestId('skip-warm-up')).toBeTruthy();
});
test('says why a movement does not fit a sore spot', async () => {
  await render(<WholeApp start={() => { const s = launch('library'); return { ...s, areas: { ...s.areas, body: { sore: ['knee'] } }, nav: opened(s.nav, 'movement', { id: 'step-up' }) }; }} />);
  expect(screen.queryByTestId('add')).toBeNull(); expect(screen.getByTestId('cannot-add').props.children).toMatch(/knee/);
});
test('says why nothing can be added while workouts are on hold', async () => {
  await open('today', 'hold'); await press('tab-more'); await press('more-library'); await press('open-calf-raise');
  expect(screen.queryByTestId('add')).toBeNull(); expect(screen.getByTestId('cannot-add')).toBeTruthy();
});
