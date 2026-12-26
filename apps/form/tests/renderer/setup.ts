import { afterEach, beforeEach, jest } from '@jest/globals';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
// The published mock predates the library's CSS animation helpers.
jest.mock('react-native-reanimated', () => Object.assign(require('react-native-reanimated/mock'), {
  cubicBezier: (...points: number[]) => `cubic-bezier(${points.join(', ')})`,
}));

beforeEach(() => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    throw new Error('Renderer tests must use the injected synthetic transport');
  });
});

afterEach(() => { jest.restoreAllMocks(); });
