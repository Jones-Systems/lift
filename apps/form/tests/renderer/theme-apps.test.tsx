// Whole-app smoke test of the two theme designs. Fonts are stubbed and Reanimated is mocked: this proves the screens open
// and that viewing Workout starts nothing, not how anything looks or moves.
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { ScreenId } from '../../src/types';
import QuietEditorial from '../../src/variants/t1';
import PerformanceLab from '../../src/variants/t2';

// The real animated ref is a function that also carries `current`; the library's mock is only an object.
jest.mock('react-native-reanimated', () => Object.assign({}, jest.requireActual('react-native-reanimated/mock') as object, { useAnimatedRef: () => Object.assign(() => undefined, { current: null }) }));
jest.mock('expo-font', () => ({ ...(jest.requireActual('expo-font') as object), useFonts: () => [true, null] }));
afterEach(cleanup);

describe.each<[string, typeof QuietEditorial]>([['t1', QuietEditorial], ['t2', PerformanceLab]])('%s', (id, App) => {
  test('opening Workout names it and lists it, and only Start starts it', async () => {
    await render(<App initialScreen="today" />);
    await act(async () => { fireEvent.press(screen.getByTestId(`${id}-tab-workout`)); });
    expect(screen.getAllByText(/Full-body strength/).length).toBeGreaterThan(0);
    expect(screen.getByText('Goblet squat')).toBeTruthy();
    expect(screen.getByText('Standing calf raise')).toBeTruthy();
    expect(screen.queryByText('Log this set')).toBeNull();
    await act(async () => { fireEvent.press(screen.getByText('Start full-body strength')); });
    expect(screen.getByText('Log this set')).toBeTruthy();
  });

  test.each<[ScreenId, string]>([
    ['today', ''], ['today', 'active'], ['plan', 'open'], ['plan', 'edit'], ['workout', 'resting'], ['workout', 'paused'], ['workout', 'finish'],
    ['coach', ''], ['progress', ''], ['progress', 'empty'], ['progress', 'history'], ['progress', 'entry'],
  ])('%s %s opens directly', async (at, state) => {
    const view = await render(<App initialScreen={at} initialState={state || undefined} />);
    expect(view.toJSON()).not.toBeNull();
  });
});
