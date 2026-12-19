import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Dimensions, Platform, StyleSheet } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import * as Reanimated from 'react-native-reanimated';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { motionSpring } from '../../src/features/shared/motion';
import { TABS, TabBar } from '../../src/variants/a/frame';
import { t } from '../../src/variants/a/theme';
import type { ScreenId } from '../../src/types';
import { flush, mountShellV3, planWire, reset } from './shell-v3-harness';

// FPL-01: the tab bar's sliding indicator, press feedback, haptics ownership, label legibility, the large-content view
// at accessibility sizes and Reduce Motion. The Reanimated mock jumps to final values, so these prove wiring and
// structure (which springs run, what is hidden, what fires), not how anything feels on a device.

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

const os = Platform.OS;
const setFontScale = (fontScale: number) => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 400, height: 874, scale: 3, fontScale } as never);
};
beforeEach(() => {
  Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
  setFontScale(1);
  (Haptics.selectionAsync as jest.Mock).mockClear();
});
afterEach(async () => {
  await cleanup();
  reset();
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
  jest.restoreAllMocks();
});

const tab = (id: ScreenId) => screen.getByLabelText(TABS.find(item => item.id === id)!.label);
const layoutBar = async (width = 400) => {
  await act(async () => {
    fireEvent(screen.getByTestId('a-tabbar'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height: 90 } } });
  });
};
function Bar({ current, reduce, onSelect = () => undefined, haptics }: {
  current: ScreenId; reduce: boolean; onSelect?: (id: ScreenId) => void; haptics?: boolean;
}) {
  return <MotionProvider reduceMotion={reduce}><TabBar current={current} bottomInset={34} onSelect={onSelect} haptics={haptics} /></MotionProvider>;
}

describe('the tab bar', () => {
  test('five tabs in a tablist, the current one selected, each label one line that may shrink but never grows', async () => {
    await render(<Bar current="coach" reduce={false} />);
    expect(screen.getAllByRole('tab')).toHaveLength(5);
    for (const item of TABS) {
      expect(tab(item.id).props.accessibilityState).toEqual({ selected: item.id === 'coach' });
      const label = screen.getByText(item.label);
      expect(label.props.numberOfLines).toBe(1);
      expect(label.props.adjustsFontSizeToFit).toBe(true);
      expect(label.props.minimumFontScale).toBeGreaterThan(0.5);
      expect(label.props.maxFontSizeMultiplier).toBe(1);
      // Two points of leading over the 11 pt role so descenders clear.
      const style = StyleSheet.flatten(label.props.style) as { lineHeight?: number };
      expect(style.lineHeight).toBe(t.type.tab.lineHeight + t.space.s2);
    }
  });

  test('the sliding indicator appears once the bar is measured, and is hidden from assistive technology and touch', async () => {
    await render(<Bar current="today" reduce={false} />);
    expect(screen.queryByTestId('a-tab-indicator', { includeHiddenElements: true })).toBeNull();
    await layoutBar();
    expect(screen.queryByTestId('a-tab-indicator')).toBeNull();
    expect(screen.getByTestId('a-tab-indicator', { includeHiddenElements: true })).toBeTruthy();
  });

  test('a tab change slides the indicator: its two edges spring with different presets, so it stretches toward the tab', async () => {
    const view = await render(<Bar current="today" reduce={false} />);
    await layoutBar();
    const spring = jest.spyOn(Reanimated, 'withSpring');
    await view.rerender(<Bar current="coach" reduce={false} />);
    const targets = spring.mock.calls.map(call => call[0]);
    // Slot 80, pill 56: Coach (index 3) is at 3 * 80 + 12 = 252 … 308.
    expect(targets).toEqual(expect.arrayContaining([252, 308]));
    const configs = spring.mock.calls.filter(call => call[0] === 252 || call[0] === 308).map(call => call[1] as { stiffness: number });
    expect(new Set(configs.map(config => config.stiffness))).toEqual(new Set([motionSpring.snappy.stiffness, motionSpring.page.stiffness]));
  });

  test('Reduce Motion: no travel; the indicator lands and fades in', async () => {
    const view = await render(<Bar current="today" reduce />);
    await layoutBar();
    const spring = jest.spyOn(Reanimated, 'withSpring');
    const timing = jest.spyOn(Reanimated, 'withTiming');
    await view.rerender(<Bar current="progress" reduce />);
    expect(spring.mock.calls.filter(call => call[0] === 332 || call[0] === 388)).toHaveLength(0);
    expect(timing).toHaveBeenCalledWith(1, expect.objectContaining({ duration: t.motion.reduced }));
  });

  test('turning Reduce Motion on mid-slide cancels the slide and lands the indicator', async () => {
    const view = await render(<Bar current="today" reduce={false} />);
    await layoutBar();
    await view.rerender(<Bar current="workout" reduce={false} />);
    const cancel = jest.spyOn(Reanimated, 'cancelAnimation');
    const spring = jest.spyOn(Reanimated, 'withSpring');
    await view.rerender(<Bar current="workout" reduce />);
    expect(cancel).toHaveBeenCalled();
    expect(spring.mock.calls.filter(call => call[0] === 172 || call[0] === 228)).toHaveLength(0);
  });

  test('pressing a tab springs it down and back; under Reduce Motion it dims instead', async () => {
    await render(<Bar current="today" reduce={false} />);
    const spring = jest.spyOn(Reanimated, 'withSpring');
    await fireEvent(tab('plan'), 'pressIn');
    await fireEvent(tab('plan'), 'pressOut');
    expect(spring.mock.calls.map(call => (call[1] as { stiffness: number }).stiffness))
      .toEqual(expect.arrayContaining([motionSpring.instant.stiffness, motionSpring.lively.stiffness]));
    await cleanup();

    await render(<Bar current="today" reduce />);
    spring.mockClear();
    const timing = jest.spyOn(Reanimated, 'withTiming');
    await fireEvent(tab('plan'), 'pressIn');
    expect(spring).not.toHaveBeenCalled();
    expect(timing).toHaveBeenCalledWith(1, expect.objectContaining({ duration: t.motion.reduced }));
  });
});

describe('haptics: one tick per tap that changes the tab, none otherwise', () => {
  test('with haptics on, a new tab ticks once and the selected tab never ticks', async () => {
    const onSelect = jest.fn();
    await render(<Bar current="today" reduce={false} onSelect={onSelect} haptics />);
    await fireEvent.press(tab('coach'));
    expect(onSelect).toHaveBeenLastCalledWith('coach');
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    await fireEvent.press(tab('today'));
    expect(onSelect).toHaveBeenLastCalledWith('today');
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  test('off by default, so a host that plays its own tick is never doubled', async () => {
    await render(<Bar current="today" reduce={false} />);
    await fireEvent.press(tab('coach'));
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });

  test('in the signed-in shell a tab change ticks exactly once, and re-tapping the current tab is silent', async () => {
    await mountShellV3({ plans: [[planWire('pa', 'Full body A')]] });
    await screen.findByTestId('screen-today');
    await flush();
    (Haptics.selectionAsync as jest.Mock).mockClear();
    await fireEvent.press(screen.getByLabelText('Coach'));
    await screen.findByTestId('screen-coach');
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByLabelText('Coach'));
    await flush();
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });
});

describe('accessibility text sizes', () => {
  test('beyond the display cap a long press shows the large-content view; lifting selects the tab and closes it', async () => {
    setFontScale(2.35);
    const onSelect = jest.fn();
    await render(<Bar current="today" reduce={false} onSelect={onSelect} />);
    expect(screen.queryByTestId('a-tab-large-content', { includeHiddenElements: true })).toBeNull();
    await fireEvent(tab('progress'), 'longPress');
    const view = screen.getByTestId('a-tab-large-content', { includeHiddenElements: true });
    expect(view).toBeTruthy();
    // Visual only: VoiceOver reads the tab itself.
    expect(screen.queryByTestId('a-tab-large-content')).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
    await fireEvent(tab('progress'), 'pressOut');
    expect(onSelect).toHaveBeenCalledWith('progress');
    expect(screen.queryByTestId('a-tab-large-content', { includeHiddenElements: true })).toBeNull();
  });

  test('at standard sizes a long press does nothing special (the labels are already readable)', async () => {
    await render(<Bar current="today" reduce={false} />);
    expect(tab('plan').props.onLongPress).toBeUndefined();
  });
});
