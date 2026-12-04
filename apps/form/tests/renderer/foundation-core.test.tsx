import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, render, renderHook, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ReduceMotion } from 'react-native-reanimated';
import { hasIcon, Icon, iconNames, semanticIcon } from '../../src/features/shared/icons';
import { figureMovementFor, PaperFigure } from '../../src/features/shared/illustration';
import { fadeTiming, haptic, motionDuration, springConfig, staggerDelay, timingConfig } from '../../src/features/shared/motion';
import { MotionProvider, useMotionState, useReduceMotion } from '../../src/features/shared/motionProvider';

afterEach(() => { jest.useRealTimers(); });

describe('motion tokens', () => {
  test('springs honour the live Reduce Motion value explicitly', () => {
    expect(springConfig('standard', false)).toMatchObject({ stiffness: 260, damping: 30, mass: 1, reduceMotion: ReduceMotion.Never });
    expect(springConfig('press', true).reduceMotion).toBe(ReduceMotion.Always);
    expect(springConfig('gentle', false, 3).velocity).toBe(3);
  });

  test('fades always play, shorter under Reduce Motion; tweens can opt to keep essential progress', () => {
    expect(fadeTiming(false)).toMatchObject({ duration: motionDuration.quick, reduceMotion: ReduceMotion.Never });
    expect(fadeTiming(true)).toMatchObject({ duration: motionDuration.reduced, reduceMotion: ReduceMotion.Never });
    expect(timingConfig(300, true).reduceMotion).toBe(ReduceMotion.Always);
    expect(timingConfig(90_000, true, undefined, true).reduceMotion).toBe(ReduceMotion.Never);
  });

  test('transition durations stay inside the 150–400 ms band and stagger is capped', () => {
    for (const key of ['quick', 'confirm', 'base', 'page', 'ceiling'] as const) {
      expect(motionDuration[key]).toBeGreaterThanOrEqual(150);
      expect(motionDuration[key]).toBeLessThanOrEqual(400);
    }
    expect(staggerDelay(2, false)).toBe(2 * motionDuration.stagger);
    expect(staggerDelay(20, false)).toBe(motionDuration.staggerMaxSteps * motionDuration.stagger);
    expect(staggerDelay(3, true)).toBe(0);
  });

  test('haptic intents map to expo-haptics on iOS only', () => {
    const selection = jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
    const notify = jest.spyOn(Haptics, 'notificationAsync').mockResolvedValue(undefined);
    haptic('selection');
    haptic('success');
    expect(selection).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    try { haptic('error'); } finally { Object.defineProperty(Platform, 'OS', { value: os, configurable: true }); }
    expect(notify).toHaveBeenCalledTimes(1);
  });
});

describe('useReduceMotion', () => {
  test('a provider override wins and nested hooks share it', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => <MotionProvider reduceMotion>{children}</MotionProvider>;
    const { result } = await renderHook(() => useMotionState(), { wrapper });
    expect(result.current).toEqual({ reduceMotion: true, resolved: true });
  });

  test('without an override it resolves from the system and follows later system changes', async () => {
    let listener: ((enabled: boolean) => void) | undefined;
    let answer: (enabled: boolean) => void = () => undefined;
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((event: string, callback: (enabled: boolean) => void) => {
      if (event === 'reduceMotionChanged') listener = callback;
      return { remove: () => undefined };
    }) as typeof AccessibilityInfo.addEventListener);
    const wrapper = ({ children }: { children: ReactNode }) => <MotionProvider>{children}</MotionProvider>;
    const { result } = await renderHook(() => useReduceMotion(), { wrapper });
    // Unknown readings behave as reduced until the system answers.
    expect(result.current).toBe(true);
    await act(async () => { answer(false); await Promise.resolve(); });
    expect(result.current).toBe(false);
    await act(() => listener?.(true));
    expect(result.current).toBe(true);
  });
});

describe('icons', () => {
  test('every listed icon renders and semantic choices are drawable', async () => {
    for (const name of iconNames) await render(<Icon name={name} />);
    for (const name of Object.values(semanticIcon)) expect(hasIcon(name)).toBe(true);
    expect(semanticIcon.retry).toBe('rotate-cw');
    expect(semanticIcon.undo).toBe('undo-2');
    expect(hasIcon('not-an-icon')).toBe(false);
  });

  test('icons are decorative unless labelled', async () => {
    await render(<Icon name="wifi-off" size="notice" testID="offline-glyph" accessibilityLabel="Offline" />);
    const glyph = screen.getByTestId('offline-glyph');
    expect(glyph.props.accessibilityLabel).toBe('Offline');
    expect(glyph.props.accessibilityRole).toBe('image');
    await render(<Icon name="play" testID="play-glyph" />);
    expect(screen.getByTestId('play-glyph', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
  });
});

describe('movement illustrations', () => {
  test('map an exercise to an authored movement only where the clip shows that pattern', () => {
    expect(figureMovementFor({ exerciseId: 'goblet-squat' })).toBe('squat');
    expect(figureMovementFor('Goblet squat')).toBe('squat');
    expect(figureMovementFor('Romanian deadlift')).toBe('hinge');
    expect(figureMovementFor({ exerciseId: 'push-up' })).toBe('push');
    expect(figureMovementFor({ exerciseId: 'bench-press', name: 'Bench press' })).toBeNull();
    expect(figureMovementFor('split squat')).toBe('split');
    expect(figureMovementFor(null)).toBeNull();
  });

  test('cover the live catalog by id, the fallback plan where the rig can show it, and never guess from a bare pattern id', () => {
    // API catalog seed (services/api/src/catalog.ts): every id has a demo.
    expect(figureMovementFor({ exerciseId: 'goblet-squat', name: 'Goblet squat' })).toBe('squat');
    expect(figureMovementFor({ exerciseId: 'floor-press', name: 'Dumbbell floor press' })).toBe('press');
    expect(figureMovementFor({ exerciseId: 'supported-row', name: 'One-arm dumbbell row' })).toBe('row');
    expect(figureMovementFor({ exerciseId: 'dumbbell-hinge' })).toBe('hinge');
    expect(figureMovementFor({ exerciseId: 'calf-raise', name: 'Standing calf raise' })).toBe('calf');
    // First-plan fallback recipe: the machine row needs a machine the rig cannot show.
    expect(figureMovementFor({ exerciseId: 'bodyweight-squat' })).toBe('squat');
    expect(figureMovementFor({ exerciseId: 'wall-push-up' })).toBe('wallpush');
    expect(figureMovementFor({ exerciseId: 'dead-bug' })).toBe('deadbug');
    expect(figureMovementFor({ exerciseId: 'chest-supported-machine-row' })).toBeNull();
    // Native catalog aliases and plan fixtures.
    expect(figureMovementFor({ exerciseId: 'one-arm-dumbbell-row' })).toBe('row');
    expect(figureMovementFor({ exerciseId: 'dumbbell-floor-press' })).toBe('press');
    expect(figureMovementFor({ exerciseId: 'db-row', name: 'Dumbbell row' })).toBe('row');
    expect(figureMovementFor({ exerciseId: 'split-squat', name: 'Split squat' })).toBe('split');
    // A bare pattern id is never trusted: the name decides.
    expect(figureMovementFor({ exerciseId: 'press', name: 'Dumbbell floor press' })).toBe('press');
    expect(figureMovementFor({ exerciseId: 'press', name: 'Overhead press' })).toBe('overhead');
    // The four newer clips: found by catalog id or by display name.
    expect(figureMovementFor('Glute bridge')).toBe('bridge');
    expect(figureMovementFor('Plank')).toBe('plank');
    expect(figureMovementFor({ exerciseId: 'forearm-plank' })).toBe('plank');
    expect(figureMovementFor('Dumbbell biceps curl')).toBe('curl');
    expect(figureMovementFor({ exerciseId: 'bicep-curl' })).toBe('curl');
    expect(figureMovementFor({ exerciseId: 'dumbbell-overhead-press' })).toBe('overhead');
    // The bare id 'curl' is a leg curl in some catalogs, so it never maps.
    expect(figureMovementFor({ exerciseId: 'curl' })).toBeNull();
    // Look-alikes the clips do not genuinely show.
    for (const name of [
      'Bulgarian split squat', 'Walking lunge', 'Seated calf raise', 'Incline push-up', 'Bird dog', 'Barbell row', 'Side plank', 'High plank',
      'Single-leg glute bridge', 'Hip thrust', 'Hammer curl', 'Leg curl', 'Seated dumbbell shoulder press', 'Push press',
    ]) {
      expect(figureMovementFor(name)).toBeNull();
    }
  });

  test('figures are decorative by default and excluded from accessibility queries', async () => {
    await render(<MotionProvider reduceMotion><PaperFigure movement="squat" size={120} testID="art" /></MotionProvider>);
    expect(screen.getByTestId('art', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
    expect(screen.queryByTestId('art')).toBeNull();
  });
});
