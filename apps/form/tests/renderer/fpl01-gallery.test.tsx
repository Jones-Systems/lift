import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Platform, StyleSheet, Text } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { useReduceMotion } from '../../src/features/shared/motionProvider';
import { L } from '../../src/features/shared/tokens';
import { framedGalleryPage } from '../../src/gallery/FramedGalleryPage';
import { GalleryPageView } from '../../src/gallery/registry';

// FPL-01: the gallery root. Foundation and Paper figure share the lane pages' preview chrome; the Shell and schedule
// page gains the first-plan Today card, the tab bar over a live stack, Coach (with and without a plan) and Progress; the
// web app gives gallery routes the whole window and keeps the phone frame for the app and direction previews.

const os = Platform.OS;
const originalWindow = (globalThis as { window?: unknown }).window;
afterEach(async () => {
  await cleanup();
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
  Object.defineProperty(globalThis, 'window', { value: originalWindow, configurable: true, writable: true });
});

const settle = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };
const caption = (id: string) => {
  const children = screen.getByTestId(`${id}-gallery-caption`).props.children;
  return Array.isArray(children) ? children.join('') : String(children);
};
const checked = (testID: string) => (screen.getByTestId(testID).props.accessibilityState as { checked?: boolean }).checked;

describe('Foundation and Paper figure on the shared preview chrome', () => {
  test.each([
    { id: 'foundation', lead: 'Foundation' },
    { id: 'figure', lead: 'Paper figure' },
  ])('$id offers the shared Text size, Motion and Device choices, caption, limits and device column', async ({ id, lead }) => {
    await render(<GalleryPageView id={id} onOpen={() => undefined} />);
    await settle();
    expect(screen.getByTestId(`${id}-gallery`)).toBeTruthy();
    for (const value of ['standard', 'ax2', 'large']) expect(screen.getByTestId(`${id}-gallery-text-${value}`)).toBeTruthy();
    for (const value of ['system', 'reduced', 'full']) expect(screen.getByTestId(`${id}-gallery-motion-${value}`)).toBeTruthy();
    for (const value of ['17', '17-pro-max']) expect(screen.getByTestId(`${id}-gallery-device-${value}`)).toBeTruthy();
    expect(screen.getByTestId(`${id}-gallery-device-column`)).toBeTruthy();
    expect(screen.getByTestId(`${id}-gallery-limits`)).toBeTruthy();
    expect(caption(id)).toBe(`${lead} · Standard · System motion · iPhone 17`);
    await fireEvent.press(screen.getByTestId(`${id}-gallery-text-ax2`));
    await fireEvent.press(screen.getByTestId(`${id}-gallery-motion-reduced`));
    expect(checked(`${id}-gallery-text-ax2`)).toBe(true);
    expect(caption(id)).toContain('AX2 ×1.94 · Reduced');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test('the Motion chip drives the page inside the frame', async () => {
    function Probe() {
      return <Text testID="probe-motion">{useReduceMotion() ? 'reduced' : 'full'}</Text>;
    }
    const Framed = framedGalleryPage({ id: 'probe', title: 'Probe preview', subtitle: 'Synthetic', captionLead: 'Probe', limits: 'None', Page: Probe });
    await render(<Framed />);
    await fireEvent.press(screen.getByTestId('probe-gallery-motion-reduced'));
    expect(screen.getByTestId('probe-motion').props.children).toBe('reduced');
    await fireEvent.press(screen.getByTestId('probe-gallery-motion-full'));
    expect(screen.getByTestId('probe-motion').props.children).toBe('full');
  });
});

describe('the Shell and schedule fixtures', () => {
  const section = async (value: string) => {
    await render(<GalleryPageView id="shell-schedule" onOpen={() => undefined} />);
    await settle();
    await fireEvent.press(screen.getByTestId(`shell-schedule-gallery-section-${value}`));
    await settle();
  };

  test('Today shows the first-plan card beside the scheduled states', async () => {
    await section('today');
    expect(screen.getByTestId('gallery-today-first-plan-not-built')).toBeTruthy();
    expect(screen.getByTestId('a-today-first-plan')).toBeTruthy();
  });

  test('Tab bar and stack: tabs switch, Settings pushes over Today and Back pops', async () => {
    await section('shell');
    expect(caption('shell-schedule').startsWith('Tab bar and stack · ')).toBe(true);
    expect(screen.getByTestId('shell-schedule-gallery-note')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Plan' }));
    expect(screen.getByTestId('gallery-stack-tab-plan')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('gallery-stack-open-settings'));
    expect(screen.getByTestId('gallery-stack-settings')).toBeTruthy();
    // Home is covered: still mounted, hidden from assistive technology.
    expect(screen.queryByTestId('gallery-stack-tab-plan')).toBeNull();
    await fireEvent.press(screen.getByTestId('gallery-stack-open-account'));
    expect(screen.getByTestId('gallery-stack-account')).toBeTruthy();
    expect(screen.getAllByTestId('a-back')).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('a-back'));
    expect(screen.getByTestId('gallery-stack-settings')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-back'));
    expect(screen.getByTestId('gallery-stack-tab-plan')).toBeTruthy();
    expect(screen.queryByTestId('gallery-stack-settings', { includeHiddenElements: true })).toBeNull();
  });

  test('Coach with no plan offers Create a plan; Coach with a plan and Progress render', async () => {
    await section('coach-empty');
    expect(screen.getByTestId('shell-schedule-gallery-coach-empty')).toBeTruthy();
    expect(screen.getByTestId('a-coach-create-plan')).toBeTruthy();
    expect(screen.getByTestId('shell-schedule-gallery-note')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('shell-schedule-gallery-section-coach'));
    await settle();
    expect(screen.getByTestId('shell-schedule-gallery-coach')).toBeTruthy();
    expect(screen.queryByTestId('a-coach-create-plan')).toBeNull();
    await fireEvent.press(screen.getByTestId('shell-schedule-gallery-section-progress'));
    await settle();
    expect(screen.getByTestId('shell-schedule-gallery-progress')).toBeTruthy();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test('Progress draws a trend line per repeated movement, and follows the page’s Detail choice', async () => {
    const HIDDEN = { includeHiddenElements: true };
    const spoken = (id: string) => String(screen.getByTestId(`a-progress-movement-${id}`).props.accessibilityLabel);
    await section('progress');
    // Basic: reps per workout, never a weight. Three workouts share the first four movements; the fifth has one.
    expect(screen.getByTestId('a-progress-trend-exercise-0', HIDDEN)).toBeTruthy();
    expect(screen.queryByTestId('a-progress-trend-exercise-4', HIDDEN)).toBeNull();
    expect(screen.getByTestId('a-progress-trend-legend').props.children).toBe('Lines show reps per workout.');
    expect(spoken('exercise-0')).toContain('reps per workout went from 24 to 30 over 3 workouts');
    expect(spoken('exercise-0')).not.toMatch(/kg/);
    expect(screen.getByText(/^Progress · Basic · /)).toBeTruthy();

    // Advanced: the heaviest set per workout.
    await fireEvent.press(screen.getByTestId('shell-schedule-gallery-detail-advanced'));
    await settle();
    expect(screen.getByText(/^Progress · Advanced · /)).toBeTruthy();
    expect(screen.getByTestId('a-progress-trend-legend').props.children).toBe('Lines show the heaviest set per workout; bodyweight movements show reps.');
    expect(spoken('exercise-0')).toContain('heaviest set went from 16 kg to 20 kg over 3 workouts');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});

describe('the web viewport', () => {
  test('gallery routes get the whole window; the app keeps the reference phone frame', () => {
    const app = readFileSync(join(__dirname, '../../App.tsx'), 'utf8');
    expect(app).toMatch(/Platform\.OS === 'web' && \(gallery \? styles\.webFull : styles\.webPhone\)/);
    expect(app).toMatch(/webPhone: \{ width: '100%', maxWidth: L\.viewport\.width, maxHeight: L\.viewport\.height \}/);
    expect(app).not.toMatch(/webFull: \{[^}]*maxWidth/);
  });

  const loadWebShell = (search: string) => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    const replaceState = jest.fn();
    const pushState = jest.fn();
    const browser = {
      location: { search, pathname: '/', href: `http://localhost/${search}` },
      history: { replaceState, pushState },
      addEventListener: jest.fn(), removeEventListener: jest.fn(),
    };
    Object.defineProperty(globalThis, 'window', { value: browser, configurable: true, writable: true });
    let shell: typeof import('../../src/GalleryShell') | undefined;
    // IS_WEB is read when the module loads, so load a fresh copy. It shares this file's React (so its hooks run in this
    // renderer); its own react-native copy is told it runs on the web.
    const shared = { react: jest.requireActual<object>('react'), jsx: jest.requireActual<object>('react/jsx-runtime') };
    jest.isolateModules(() => {
      jest.doMock('react', () => shared.react);
      jest.doMock('react/jsx-runtime', () => shared.jsx);
      const native: typeof import('react-native') = require('react-native');
      Object.defineProperty(native.Platform, 'OS', { value: 'web', configurable: true });
      shell = require('../../src/GalleryShell');
    });
    if (!shell) throw new Error('GalleryShell did not load');
    return { GalleryShell: shell.GalleryShell, routeQuery: shell.routeQuery, parseRoute: shell.parseRoute, replaceState, pushState };
  };

  test('a direction preview draws the phone frame inside the full-width gallery', async () => {
    const { GalleryShell } = loadWebShell('?gallery=1&direction=a');
    await render(<GalleryShell />);
    await settle();
    const frame = StyleSheet.flatten(screen.getByTestId('gallery-direction-frame').props.style) as Record<string, unknown>;
    expect(frame).toMatchObject({ maxWidth: L.viewport.width, maxHeight: L.viewport.height, overflow: 'hidden' });
  });

  test('the foundation=1 alias opens on the canonical page address, keeping the preview choices', async () => {
    const { GalleryShell, replaceState } = loadWebShell('?gallery=1&foundation=1&text=ax2');
    await render(<GalleryShell />);
    await settle();
    expect(replaceState).toHaveBeenCalledWith(null, '', '/?gallery=1&page=foundation&text=ax2');
    expect(screen.getByTestId('foundation-gallery')).toBeTruthy();
  });

  test('a canonical page address is left alone', async () => {
    const { GalleryShell, replaceState } = loadWebShell('?gallery=1&page=figure');
    await render(<GalleryShell />);
    await settle();
    expect(replaceState).not.toHaveBeenCalledWith(null, '', expect.stringContaining('foundation'));
    expect(screen.getByTestId('figure-gallery')).toBeTruthy();
  });

  test('every direction address keeps gallery=1, so a reload stays in the gallery', () => {
    const { routeQuery, parseRoute } = loadWebShell('?gallery=1');
    expect(routeQuery(parseRoute('http://localhost/?gallery=1&direction=b&screen=plan'))).toBe('?gallery=1&direction=b&screen=plan');
    expect(routeQuery({ direction: 'c', screen: 'progress', showcase: true, state: 'empty' }))
      .toBe('?gallery=1&direction=c&screen=progress&showcase=1&state=empty');
    expect(routeQuery({ direction: null, screen: 'today', showcase: false })).toBe('');
  });

  test('changing detail, text size or direction stays on the screen the reviewer is on', async () => {
    const { GalleryShell, pushState, replaceState } = loadWebShell('?gallery=1&direction=a&screen=today');
    await render(<GalleryShell />);
    await settle();
    await fireEvent.press(screen.getByRole('tab', { name: 'Progress' }));
    await settle();
    expect(replaceState).toHaveBeenLastCalledWith(null, '', '?gallery=1&direction=a&screen=progress');

    for (const choice of ['gallery-bar-detail-advanced', 'gallery-bar-text-ax2', 'gallery-bar-detail-basic']) {
      await fireEvent.press(screen.getByTestId(choice));
      await settle();
      expect(screen.getByRole('tab', { name: 'Progress' }).props.accessibilityState).toMatchObject({ selected: true });
    }

    await fireEvent.press(screen.getByTestId('gallery-bar-b'));
    await settle();
    expect(pushState).toHaveBeenLastCalledWith(null, '', '?gallery=1&direction=b&screen=progress&text=ax2');
  });

  test('a framing page hears which screen shows, by name only, on load and on each change', async () => {
    const { GalleryShell } = loadWebShell('?gallery=1&direction=a&screen=today');
    const postMessage = jest.fn();
    (window as unknown as { parent: unknown }).parent = { postMessage };
    await render(<GalleryShell />);
    await settle();
    expect(postMessage.mock.calls).toEqual([[{ type: 'form-preview:screen', screen: 'Today' }, '*']]);
    await fireEvent.press(screen.getByRole('tab', { name: 'Progress' }));
    await settle();
    expect(postMessage).toHaveBeenLastCalledWith({ type: 'form-preview:screen', screen: 'Progress' }, '*');
    expect(postMessage).toHaveBeenCalledTimes(2);
  });

  test('the bar switches directions and pages instantly, carrying gallery=1 and the shell toggles', async () => {
    const { GalleryShell, pushState, replaceState } = loadWebShell('?gallery=1&direction=a&screen=today');
    await render(<GalleryShell />);
    await settle();
    expect(screen.getByTestId('gallery-bar')).toBeTruthy();
    expect(screen.getByTestId('gallery-bar-a').props.accessibilityState).toMatchObject({ selected: true });

    await fireEvent.press(screen.getByTestId('gallery-bar-b'));
    await settle();
    expect(pushState).toHaveBeenLastCalledWith(null, '', '?gallery=1&direction=b&screen=today');
    expect(screen.getByTestId('gallery-direction-frame')).toBeTruthy();
    expect(screen.getByTestId('gallery-bar-b').props.accessibilityState).toMatchObject({ selected: true });

    await fireEvent.press(screen.getByTestId('gallery-bar-text-ax2'));
    await settle();
    // The stand-in window keeps its first address, so only the shell's own parameter is checked here.
    expect(replaceState).toHaveBeenLastCalledWith(null, '', expect.stringMatching(/^\/\?gallery=1&.*&text=ax2$/));
    expect(checked('gallery-bar-text-ax2')).toBe(true);

    await fireEvent.press(screen.getByTestId('gallery-bar-onboarding-v3'));
    await settle();
    expect(pushState).toHaveBeenLastCalledWith(null, '', '?gallery=1&page=onboarding-v3&text=ax2');
    expect(screen.getByTestId('onboarding-v3-gallery')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('gallery-bar-index'));
    await settle();
    expect(screen.getByText('Form 2 directions')).toBeTruthy();
  });

  test('Basic gives the page to the device with its notes collapsed; Advanced adds the controls', async () => {
    const { GalleryShell } = loadWebShell('?gallery=1&page=onboarding-v3');
    await render(<GalleryShell />);
    await settle();
    expect(checked('gallery-bar-detail-basic')).toBe(true);
    expect(screen.queryByTestId('onboarding-v3-gallery-controls')).toBeNull();
    expect(screen.queryByTestId('onboarding-v3-gallery-caption')).toBeNull();
    await fireEvent.press(screen.getByTestId('onboarding-v3-gallery-notes-toggle'));
    expect(caption('onboarding-v3')).toMatch(/ · Standard · /);
    expect(screen.getByTestId('onboarding-v3-gallery-limits')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('gallery-bar-detail-advanced'));
    await settle();
    expect(screen.getByTestId('onboarding-v3-gallery-controls')).toBeTruthy();
    expect(screen.queryByTestId('onboarding-v3-gallery-caption')).toBeNull();
  });

  test('the Preview only notice can be dismissed, and capture addresses render no bar', async () => {
    const first = loadWebShell('?gallery=1&page=figure');
    await render(<first.GalleryShell />);
    await settle();
    expect(screen.getByTestId('gallery-preview-notice')).toHaveTextContent(/Preview only/);
    await fireEvent.press(screen.getByTestId('gallery-preview-notice-dismiss'));
    expect(screen.queryByTestId('gallery-preview-notice')).toBeNull();
    expect(screen.getByTestId('figure-gallery')).toBeTruthy();
    await cleanup();

    const capture = loadWebShell('?gallery=1&page=figure&chrome=0');
    await render(<capture.GalleryShell />);
    await settle();
    expect(screen.queryByTestId('gallery-bar')).toBeNull();
    expect(screen.getByTestId('figure-gallery')).toBeTruthy();
  });
});
