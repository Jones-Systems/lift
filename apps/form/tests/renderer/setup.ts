import { afterEach, beforeEach, jest } from '@jest/globals';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
// The library's own mock leaves out its easing builders for CSS-style animations; a named easing stands in for them.
jest.mock('react-native-reanimated', () => ({ ...require('react-native-reanimated/mock'), cubicBezier: () => 'ease-out' }));

beforeEach(() => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    throw new Error('Renderer tests must use the injected synthetic transport');
  });
});

afterEach(() => { jest.restoreAllMocks(); });
