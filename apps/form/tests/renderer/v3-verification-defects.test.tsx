import 'react-native-gesture-handler/jestSetup';
import React, { useState } from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AnchoredFooter } from '../../src/features/onboarding/v3/AnchoredFooter';
import { DockReporterProvider, createFocusReturn, focusAccessibility, toastBottomOffset } from '../../src/features/shared/shellChrome';
import { L } from '../../src/features/shared/tokens';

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
