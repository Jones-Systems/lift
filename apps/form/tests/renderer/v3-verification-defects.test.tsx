import 'react-native-gesture-handler/jestSetup';
import React, { useState } from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Platform, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AnchoredFooter } from '../../src/features/onboarding/v3/AnchoredFooter';
import { DockReporterProvider, createFocusReturn, focusAccessibility, toastBottomOffset } from '../../src/features/shared/shellChrome';
import { NotesField } from '../../src/community/ui/kit';
import { L, t } from '../../src/features/shared/tokens';
import { FitValue, Screen, TextAnswer } from '../../src/features/shared/ui';
import { stageCrowded } from '../../src/features/onboarding/v3/stageRoom';
import { Icon } from '../../src/features/shared/icons';
import { iconElements } from '../../src/variants/a/art';
import { icons, type IconName } from '../../src/variants/a/assets/generatedicons';
import { Txt } from '../../src/variants/a/primitives';
import { TextScaleOverride, typeStyles } from '../../src/variants/a/theme';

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

  test('a pinned footer taller than one button keeps the last answer scrollable clear of it', async () => {
    type JsonNode = { type: string; props: { style?: unknown }; children: (JsonNode | string)[] | null };
    const nodes = (node: JsonNode | string): JsonNode[] => (typeof node === 'string' ? [] : [node, ...(node.children ?? []).flatMap(nodes)]);
    // The page's scroll content ends with the reserve the pinned footer covers.
    const reserve = () => {
      const scroller = nodes(screen.toJSON() as JsonNode).find(node => node.type === 'RCTScrollView')!;
      const content = (scroller.children![0] as JsonNode).children!;
      return (StyleSheet.flatten(((content[content.length - 1]) as JsonNode).props.style as object) as { height: number }).height;
    };
    const oneButton = L.frame.scrollBottomGap + L.button.minHeight + L.footer.paddingTop + L.footer.paddingBottom;
    const footer = <Text testID="page-commit">Review report</Text>;
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <Screen testID="page" footer={footer}><Text>Show my reports</Text></Screen>
      </SafeAreaProvider>,
    );
    expect(reserve()).toBe(oneButton);
    await fireEvent(screen.getByTestId('page'), 'layout', { ...layout(320, 568), persist: () => undefined });
    // A wrapped label over the home-indicator inset: still pinned (under half the page), and the page ends past it.
    await fireEvent(screen.getByTestId('page-commit').parent!, 'layout', layout(320, 181));
    expect(insideScroller(screen.getByTestId('page-commit') as unknown as HostNode)).toBe(false);
    expect(reserve()).toBe(181 + L.frame.scrollBottomGap);
    // A footer shorter than one button never shrinks the reserve.
    await fireEvent(screen.getByTestId('page-commit').parent!, 'layout', layout(320, 40));
    expect(reserve()).toBe(oneButton);
  });
});

describe('a heading never breaks a word (320 x 568 at AX2)', () => {
  const HIDDEN = { includeHiddenElements: true };
  const heading = () => screen.getByTestId('title');
  // The measuring twin sets each word on its own line (text queries read a line break as a space); it has no testID
  // and is found only when hidden elements are included.
  const twin = () => screen.queryAllByText('Add a measurement', HIDDEN).find(node => node.props.testID !== 'title') ?? null;
  const type = () => StyleSheet.flatten(heading().props.style) as { fontSize: number; lineHeight: number };
  const mount = (fontScale: number) => render(
    <TextScaleOverride fontScale={fontScale}><Txt role="pageTitle" testID="title">Add a measurement</Txt></TextScaleOverride>,
  );

  test('at standard text the heading is the plain Text, with no measuring twin', async () => {
    await mount(1);
    expect(heading().props.children).toBe('Add a measurement');
    expect(twin()).toBeNull();
    expect(type().fontSize).toBe(typeStyles.pageTitle.fontSize);
  });

  test('a word wider than the line shrinks the heading until it fits; a word that fits leaves it alone', async () => {
    await mount(1.94);
    const full = type();
    expect(twin()).not.toBeNull();
    expect(twin()!.props.children).toBe('Add\na\nmeasurement');
    expect(screen.getAllByText('Add a measurement')).toHaveLength(1);
    // Nothing is measured yet: the heading is drawn at its full size.
    await fireEvent(heading(), 'layout', layout(272, 200));
    expect(type()).toEqual(full);
    // "measurement" at full size is 340 wide on a 272 line: the type size and its line height give way together.
    await fireEvent(twin()!, 'layout', layout(340, 300));
    const scale = (272 - t.space.s2) / 340;
    expect(type().fontSize).toBeCloseTo(full.fontSize * scale, 5);
    expect(type().lineHeight).toBeCloseTo(full.lineHeight * scale, 5);
    // The shrunken heading reports a narrower box; the measured line only grows, so it cannot talk itself smaller.
    await fireEvent(heading(), 'layout', layout(240, 160));
    expect(type().fontSize).toBeCloseTo(full.fontSize * scale, 5);
    // A word that fits the line leaves the heading at its full size.
    await fireEvent(twin()!, 'layout', layout(200, 300));
    expect(type()).toEqual(full);
  });

  test('a heading sized by its own words keeps its size: its line is exactly as wide as its widest word', async () => {
    await mount(1.94);
    const full = type();
    // In a content-sized row the heading's box is its widest word, to the point.
    await fireEvent(heading(), 'layout', layout(340, 200));
    await fireEvent(twin()!, 'layout', layout(340, 300));
    expect(type()).toEqual(full);
  });

  test('a heading of short words has nothing to measure at any text size: it stays the plain Text', async () => {
    // No word of it could be wider than a 320 pt phone's line, even at a generous width per character.
    await render(<TextScaleOverride fontScale={1.94}><Txt role="display" testID="short">Step onto the mat.</Txt></TextScaleOverride>);
    expect(screen.getAllByText('Step onto the mat.', HIDDEN)).toHaveLength(1);
    expect(screen.getByTestId('short').props.onLayout).toBeUndefined();
    await cleanup();
    // With the system's own text size (no gallery override) the role's cap bounds the size the same way.
    await render(<Txt role="display" testID="short">Step onto the mat.</Txt>);
    expect(screen.getAllByText('Step onto the mat.', HIDDEN)).toHaveLength(1);
    await cleanup();
    await render(<Txt role="display" testID="long">Measurements</Txt>);
    expect(screen.getAllByText('Measurements', HIDDEN)).toHaveLength(2);
  });

  test('the heading never shrinks below half its size', async () => {
    await mount(1.94);
    const full = type();
    await fireEvent(heading(), 'layout', layout(272, 200));
    await fireEvent(twin()!, 'layout', layout(4000, 300));
    expect(type().fontSize).toBeCloseTo(full.fontSize / 2, 5);
  });

  test('the twin adds no width and is hidden from assistive technology', async () => {
    await mount(1.94);
    const box = twin()!.parent!;
    expect(StyleSheet.flatten(box.props.style)).toMatchObject({ position: 'absolute', width: 0, height: 0, overflow: 'hidden' });
    expect(box.props.accessibilityElementsHidden).toBe(true);
    expect(box.props.importantForAccessibility).toBe('no-hide-descendants');
  });
});

describe('a typed value follows the gallery text size', () => {
  const input = () => screen.getByTestId('field-input');
  const size = () => (StyleSheet.flatten(input().props.style) as { fontSize: number }).fontSize;

  test('under a gallery text size the value is drawn at that size, and the system does not scale it again', async () => {
    await render(<TextScaleOverride fontScale={1.94}><TextAnswer testID="field" value="33.5" onChangeText={jest.fn()} placeholder="Length in cm" /></TextScaleOverride>);
    expect(size()).toBeCloseTo(t.type.body.fontSize * 1.94, 5);
    expect(input().props.allowFontScaling).toBe(false);
  });

  test('with no gallery override the field is as it always was: the role’s own size, scaled by the system', async () => {
    await render(<TextAnswer testID="field" value="33.5" onChangeText={jest.fn()} placeholder="Length in cm" />);
    expect(size()).toBe(typeStyles.body.fontSize);
    expect(input().props.allowFontScaling).toBeUndefined();
  });

  test('a longer written field follows it too, so two fields on one form are set in one size', async () => {
    const notes = () => screen.getByTestId('notes');
    const notesSize = () => (StyleSheet.flatten(notes().props.style) as { fontSize: number }).fontSize;
    const view = await render(<TextScaleOverride fontScale={1.94}><NotesField testID="notes" label="What happened" value="" maxLength={400} onChangeText={jest.fn()} /></TextScaleOverride>);
    expect(notesSize()).toBeCloseTo(t.type.body.fontSize * 1.94, 5);
    expect(notes().props.allowFontScaling).toBe(false);
    await view.rerender(<NotesField testID="notes" label="What happened" value="" maxLength={400} onChangeText={jest.fn()} />);
    expect(notesSize()).toBe(typeStyles.body.fontSize);
    expect(notes().props.allowFontScaling).toBeUndefined();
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

// The error mark (circle-alert) heads every inline error and error banner. Its generated nodes carry two lines with no
// coordinates, which drew as an empty ring and a stray dot at the corner of the icon box.
describe('the error mark draws its exclamation', () => {
  test('every line of every Open Mat icon has both of its ends', () => {
    for (const name of Object.keys(icons) as IconName[]) {
      for (const el of iconElements(name)) {
        if (el.tag !== 'line') continue;
        expect({ name, ends: [el.x1, el.y1, el.x2, el.y2].every(value => typeof value === 'number') }).toEqual({ name, ends: true });
      }
    }
    expect(iconElements('circle-alert').filter(el => el.tag === 'line')).toEqual([
      expect.objectContaining({ x1: 12, y1: 8, x2: 12, y2: 12 }),
      expect.objectContaining({ x1: 12, y1: 16, x2: 12.01, y2: 16 }),
    ]);
    // Icons the package generated whole are handed back untouched.
    expect(iconElements('check')).toBe(icons.check.elements);
  });

  test('the shared Icon draws the stem and the dot, labelled or not', async () => {
    const lines = (testID: string) => {
      const found: Record<string, unknown>[] = [];
      const walk = (node: { props?: Record<string, unknown>; children?: unknown[] } | string) => {
        if (typeof node === 'string') return;
        if (node.props && node.props.x1 !== undefined && node.props.y2 !== undefined) found.push(node.props);
        (node.children ?? []).forEach(child => walk(child as never));
      };
      walk(screen.getByTestId(testID, { includeHiddenElements: true }) as never);
      return found.map(props => [props.x1, props.y1, props.x2, props.y2].map(Number));
    };
    await render(<Icon name="circle-alert" testID="mark" />);
    expect(lines('mark')).toEqual([[12, 8, 12, 12], [12, 16, 12.01, 16]]);
  });
});
