import 'react-native-gesture-handler/jestSetup';
import React, { useState } from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Platform, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AnchoredFooter } from '../../src/features/onboarding/v3/AnchoredFooter';
import { DockReporterProvider, createFocusReturn, focusAccessibility, toastBottomOffset } from '../../src/features/shared/shellChrome';
import { L, t } from '../../src/features/shared/tokens';
import { FitValue, Screen } from '../../src/features/shared/ui';
import { stageCrowded } from '../../src/features/onboarding/v3/stageRoom';
import { typeStyles } from '../../src/variants/a/theme';

// Open Mat V3 verification: a toast shown during full-screen onboarding (no tab bar) must never cover Continue. The
// footer reports its height above the safe area and the shell's bottom toasts clear it.

const metrics = { frame: { x: 0, y: 0, width: 402, height: 874 }, insets: { top: 62, left: 0, right: 0, bottom: 34 } };
afterEach(async () => { await cleanup(); });

describe('bottom toast clearance', () => {
  test('Home keeps the tab bar and dock; a full-screen flow clears its own footer; nothing reported is zero', () => {
    expect(toastBottomOffset({ tabHeight: L.frame.tabHeight, homeVisible: true, dock: 80, flowDock: 120 })).toBe(L.frame.tabHeight + 80);
    expect(toastBottomOffset({ tabHeight: L.frame.tabHeight, homeVisible: false, dock: 80, flowDock: 120 })).toBe(120);
    expect(toastBottomOffset({ tabHeight: L.frame.tabHeight, homeVisible: false, dock: null })).toBe(0);
    expect(toastBottomOffset({ tabHeight: L.frame.tabHeight, homeVisible: false, dock: null, flowDock: -4 })).toBe(0);
  });

  test('the anchored footer reports its height above the safe area, and clears it when it goes', async () => {
    const reports: (number | null)[] = [];
    function Host() {
      const [shown, setShown] = useState(true);
      return (
        <DockReporterProvider value={(height) => reports.push(height)}>
          {shown ? <AnchoredFooter primary={{ label: 'Continue', testID: 'a-continue', onPress: () => setShown(false) }} step="name" /> : null}
        </DockReporterProvider>
      );
    }
    await render(<SafeAreaProvider initialMetrics={metrics}><Host /></SafeAreaProvider>);
    await fireEvent(screen.getByTestId('a-footer'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 130 } } });
    expect(reports[reports.length - 1]).toBe(130 - metrics.insets.bottom);
    await fireEvent.press(screen.getByTestId('a-continue'));
    expect(reports[reports.length - 1]).toBeNull();
  });
});

describe('focus restoration on web (Open Mat V3 verification)', () => {
  const os = Platform.OS;
  afterEach(() => { Object.defineProperty(Platform, 'OS', { value: os, configurable: true }); });

  test('after a save or a sheet dismissal, keyboard focus returns to the control inside the marked row', () => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    const control = { focus: jest.fn() };
    const row = { focus: jest.fn(), querySelector: jest.fn(() => control) };
    const focusReturn = createFocusReturn();
    focusReturn.mark({ current: row });
    expect(focusReturn.restore()).toBe(true);
    expect(control.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(row.focus).not.toHaveBeenCalled();
    // Restoring is one-shot: a second dismissal with nothing marked moves nothing.
    expect(focusReturn.restore()).toBe(false);
  });

  test('a row with no inner control takes focus itself; an unmounted row reports nothing to focus', () => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    const row = { focus: jest.fn(), querySelector: jest.fn(() => null) };
    expect(focusAccessibility({ current: row })).toBe(true);
    expect(row.focus).toHaveBeenCalledTimes(1);
    expect(focusAccessibility({ current: null })).toBe(false);
  });
});

const layout = (width: number, height: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width, height } } });
type HostNode = { type: unknown; parent: HostNode | null };
const insideScroller = (node: HostNode | null): boolean => {
  for (let at = node?.parent ?? null; at; at = at.parent) if (at.type === 'RCTScrollView') return true;
  return false;
};

describe('accessibility text on a small phone (320 x 568 at AX2)', () => {
  test('the onboarding stage gives up its hero figure only for accessibility text on a short window', () => {
    expect(stageCrowded({ room: 'short', fontScale: 1.94 })).toBe(true);
    expect(stageCrowded({ room: 'short', fontScale: 1 })).toBe(false);
    expect(stageCrowded({ room: 'full', fontScale: 2.35 })).toBe(false);
    expect(stageCrowded({ room: 'tucked', fontScale: 2.35 })).toBe(false);
    expect(stageCrowded({ room: 'short', fontScale: Number.NaN })).toBe(false);
  });

  test('a pinned footer taller than half the page scrolls after the answers instead of covering them', async () => {
    const footer = <Text testID="page-commit">Add measurement</Text>;
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <Screen testID="page" footer={footer}><Text>Answers</Text></Screen>
      </SafeAreaProvider>,
    );
    // The footer's own wrapper is the commit's host parent; it is the view that measures the footer.
    const wrapper = () => screen.getByTestId('page-commit').parent!;
    const scrolls = () => insideScroller(screen.getByTestId('page-commit') as unknown as HostNode);
    expect(scrolls()).toBe(false);
    // The page is a KeyboardAvoidingView, which persists the event before reading it, as a native event allows.
    await fireEvent(screen.getByTestId('page'), 'layout', { ...layout(320, 568), persist: () => undefined });
    await fireEvent(wrapper(), 'layout', layout(320, 200));
    expect(scrolls()).toBe(false);
    await fireEvent(wrapper(), 'layout', layout(320, 330));
    expect(scrolls()).toBe(true);
    // Measured again in the scroller at the same height, it stays there: the choice settles.
    await fireEvent(wrapper(), 'layout', layout(320, 330));
    expect(scrolls()).toBe(true);
  });
});

describe('field figures shrink instead of truncating', () => {
  const os = Platform.OS;
  afterEach(() => { Object.defineProperty(Platform, 'OS', { value: os, configurable: true }); });

  test('on iOS the figure shrinks natively, with no measuring twin', async () => {
    await render(<FitValue value="22.5" testID="figure" />);
    const shown = screen.getByTestId('figure');
    expect(shown.props.adjustsFontSizeToFit).toBe(true);
    expect(shown.props.numberOfLines).toBe(1);
    expect(screen.getAllByText('22.5', { includeHiddenElements: true })).toHaveLength(1);
  });

  test('on web the figure is drawn at the size that fits its box, less a small slack', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    await render(<FitValue value="22.5" testID="figure" />);
    const base = typeStyles.value.fontSize ?? 0;
    expect(StyleSheet.flatten(screen.getByTestId('figure').props.style).fontSize).toBe(base);
    const box = screen.getByTestId('figure').parent!;
    const twin = screen.getAllByText('22.5', { includeHiddenElements: true }).find((node) => node.props.testID !== 'figure')!;
    expect(twin.props.accessibilityElementsHidden).toBe(true);
    await fireEvent(box, 'layout', layout(40, 38));
    await fireEvent(twin, 'layout', layout(70, 38));
    expect(StyleSheet.flatten(screen.getByTestId('figure').props.style).fontSize).toBeCloseTo(base * (40 - t.space.s2) / 70);
    // A figure that already fits keeps its type size.
    await fireEvent(twin, 'layout', layout(30, 38));
    expect(StyleSheet.flatten(screen.getByTestId('figure').props.style).fontSize).toBe(base);
  });
});
