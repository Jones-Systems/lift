import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, render, renderHook, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ReduceMotion } from 'react-native-reanimated';
import { icons as openMatIcons } from '../../src/variants/a/assets/generatedicons';
import { hasIcon, Icon, iconNames, semanticIcon } from '../../src/features/shared/icons';
import { figureMovementFor, PaperFigure } from '../../src/features/shared/illustration';
import { fadeTiming, haptic, motionDuration, springConfig, staggerDelay, timingConfig } from '../../src/features/shared/motion';
import { MotionProvider, useMotionState, useReduceMotion } from '../../src/features/shared/motionProvider';

afterEach(() => { jest.useRealTimers(); });

describe('motion tokens', () => {
  test('springs, fades, transition durations and stagger honour Reduce Motion', () => {
    expect(springConfig('standard', false)).toMatchObject({ stiffness: 260, damping: 30, mass: 1, reduceMotion: ReduceMotion.Never });
    expect(springConfig('press', true).reduceMotion).toBe(ReduceMotion.Always);
    expect(springConfig('gentle', false, 3).velocity).toBe(3);

    expect(fadeTiming(false)).toMatchObject({ duration: motionDuration.quick, reduceMotion: ReduceMotion.Never });
    expect(fadeTiming(true)).toMatchObject({ duration: motionDuration.reduced, reduceMotion: ReduceMotion.Never });
    expect(timingConfig(300, true).reduceMotion).toBe(ReduceMotion.Always);
    expect(timingConfig(90_000, true, undefined, true).reduceMotion).toBe(ReduceMotion.Never);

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
  test('honours provider override or resolves from the system and follows later changes', async () => {
    const overrideWrapper = ({ children }: { children: ReactNode }) => <MotionProvider reduceMotion>{children}</MotionProvider>;
    const overridden = await renderHook(() => useMotionState(), { wrapper: overrideWrapper });
    expect(overridden.result.current).toEqual({ reduceMotion: true, resolved: true });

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
  test('every stroke in the generated icons has coordinates, so no part of a symbol goes missing', () => {
    const required: Record<string, string[]> = { path: ['d'], line: ['x1', 'y1', 'x2', 'y2'], circle: ['cx', 'cy', 'r'], rect: ['x', 'y', 'width', 'height'] };
    const incomplete = Object.entries(openMatIcons).flatMap(([name, icon]) => (icon.elements as readonly Record<string, unknown>[])
      .filter(el => (required[String(el.tag)] ?? ['tag-is-drawable']).some(key => el[key] === undefined)).map(() => name));
    expect(incomplete).toEqual([]);
  });

  test('every listed icon renders, semantic choices are drawable, and icons are decorative unless labelled', async () => {
    await render(
      <View>
        {iconNames.map((name) => <Icon key={name} name={name} />)}
        <Icon name="wifi-off" size="notice" testID="offline-glyph" accessibilityLabel="Offline" />
        <Icon name="play" testID="play-glyph" />
      </View>,
    );
    for (const name of Object.values(semanticIcon)) expect(hasIcon(name)).toBe(true);
    expect(semanticIcon.retry).toBe('rotate-cw');
    expect(semanticIcon.undo).toBe('undo-2');
    expect(hasIcon('not-an-icon')).toBe(false);

    const glyph = screen.getByTestId('offline-glyph');
    expect(glyph.props.accessibilityLabel).toBe('Offline');
    expect(glyph.props.accessibilityRole).toBe('image');
    expect(screen.getByTestId('play-glyph', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
  });
});

describe('movement illustrations', () => {
  test('map authored patterns accurately and render decorative figures excluded from accessibility queries', async () => {
    expect(figureMovementFor({ exerciseId: 'goblet-squat' })).toBe('squat');
    expect(figureMovementFor('Goblet squat')).toBe('squat');
    expect(figureMovementFor('Romanian deadlift')).toBe('hinge');
    expect(figureMovementFor({ exerciseId: 'push-up' })).toBe('push');
    expect(figureMovementFor({ exerciseId: 'bench-press', name: 'Bench press' })).toBeNull();
    expect(figureMovementFor('split squat')).toBeNull();
    expect(figureMovementFor(null)).toBeNull();

    await render(<MotionProvider reduceMotion><PaperFigure movement="squat" size={120} testID="art" /></MotionProvider>);
    expect(screen.getByTestId('art', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
    expect(screen.queryByTestId('art')).toBeNull();
  });
});
