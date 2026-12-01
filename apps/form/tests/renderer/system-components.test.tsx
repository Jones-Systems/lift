import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { Dimensions, Platform, StyleSheet, Switch, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import {
  AppHeader, Badge, Button, Card, Chip, ChipRow, density, EmptyState, FormThemeProvider, formatRest, IconButton, ListRow,
  PageBackdrop, pressedTint, SegmentedControl, SystemText, TabBar, tabBarFootprint, tabCatalog, tabsFor, tightenElevation, typeRamp,
  usePressMotion, useSlide, Wordmark, wordmarkText, WorkoutStrip, workoutStripLabel, chrome, elevation, highlight, ring, systemColor,
  type CardPress, type FormMode, type PressKind, type TextSize,
} from '../../src/features/shared/system';
import { SystemGallery } from '../../src/features/shared/system/SystemGallery';

const hidden = { includeHiddenElements: true } as const;

// RN's Jest setup reports a system text scale of 2; pin it to 1 so Automatic stays Standard unless a test says otherwise.
beforeEach(() => {
  jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width: 402, height: 874, scale: 3, fontScale: 1 }));
});

type ShellOptions = {
  size?: TextSize; mode?: FormMode; reduceMotion?: boolean; reduceTransparency?: boolean; increaseContrast?: boolean;
  fontScale?: number; cardPress?: CardPress; keyLight?: boolean;
};

function Shell({
  size = 'standard', mode = 'basic', reduceMotion = false, reduceTransparency = false, increaseContrast = false, fontScale = 1, cardPress, keyLight, children,
}: ShellOptions & { children: ReactNode }) {
  return (
    <MotionProvider reduceMotion={reduceMotion}>
      <FormThemeProvider
        mode={mode} initialPreference={size} fontScale={fontScale} reduceTransparency={reduceTransparency} increaseContrast={increaseContrast}
        cardPress={cardPress} keyLight={keyLight}
      >
        {children}
      </FormThemeProvider>
    </MotionProvider>
  );
}

const mount = (ui: ReactElement, options: ShellOptions = {}) => render(<Shell {...options}>{ui}</Shell>);
const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID, hidden).props.style);
const textStyle = (text: string) => StyleSheet.flatten(screen.getByText(text, hidden).props.style);
const sizes: readonly TextSize[] = ['standard', 'large'];
const none = () => undefined;

/** WCAG relative luminance of a #rrggbb colour: a higher number is a lighter colour. */
function luminance(hex: string): number {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

/** A touch event with the fields RN's Pressability reads, so a press goes through the real state machine. */
const touchEvent = () => ({
  persist: () => undefined,
  preventDefault: () => undefined,
  stopPropagation: () => undefined,
  isDefaultPrevented: () => false,
  isPropagationStopped: () => false,
  nativeEvent: { changedTouches: [], identifier: 0, locationX: 0, locationY: 0, pageX: 0, pageY: 0, target: 0, timestamp: Date.now(), touches: [] },
  currentTarget: { measure: () => undefined },
});
const grant = (testID: string) => fireEvent(screen.getByTestId(testID, hidden), 'responderGrant', touchEvent());
const release = (testID: string) => fireEvent(screen.getByTestId(testID, hidden), 'responderRelease', touchEvent());
const elapse = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const tintOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(`${testID}-tint`, hidden).props.style).backgroundColor as string;

/** Fires a layout of the given width on a view, as the device would after the first measure. */
const layoutWidth = (testID: string, width: number) =>
  fireEvent(screen.getByTestId(testID, hidden), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height: 60 } } });

describe('touch targets', () => {
  test.each(sizes)('every control meets the %s minimum', async (size) => {
    const d = density[size];
    await mount(
      <View>
        <Button label="Primary" testID="t-primary" />
        <Button label="Secondary" variant="secondary" testID="t-secondary" />
        <Button label="Tertiary" variant="tertiary" testID="t-tertiary" />
        <IconButton icon="settings" label="Settings" testID="t-icon" />
        <Chip label="Legs" testID="t-chip" />
        <ListRow label="Goblet squat" onPress={none} testID="t-row" />
        <SegmentedControl label="Units" items={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} selected="kg" onSelect={none} testID="t-seg" />
        <AppHeader initial="A" onAvatarPress={none} testID="t-header" />
        <TabBar selected="today" onSelect={none} testID="t-tabs" />
      </View>,
      { size },
    );
    expect(styleOf('t-primary').minHeight).toBe(d.pillHeight);
    expect(styleOf('t-secondary').minHeight).toBe(d.pillHeight);
    expect(styleOf('t-tertiary').minHeight).toBe(d.hitMin);
    expect(styleOf('t-icon')).toMatchObject({ width: d.hitMin, height: d.hitMin });
    expect(styleOf('t-chip').minHeight).toBe(d.hitMin);
    expect(styleOf('t-row').minHeight).toBe(d.rowMin);
    expect(styleOf('t-seg').minHeight).toBe(d.controlHeight);
    expect(styleOf('t-header-avatar')).toMatchObject({ width: d.avatar, height: d.avatar });
    expect(styleOf('t-tabs-capsule').height).toBe(d.tabBarHeight);
    for (const tab of tabsFor(false)) expect(styleOf(`t-tabs-${tab.key}`).height).toBeGreaterThanOrEqual(d.hitMin);
  });

  test('the pill is 56 pt at Standard and 64 pt at Large', async () => {
    await mount(<Button label="Start" testID="pill" />, { size: 'standard' });
    expect(styleOf('pill')).toMatchObject({ minHeight: 56, borderRadius: expect.any(Number) });
    await mount(<Button label="Start" testID="pill-large" />, { size: 'large' });
    expect(styleOf('pill-large').minHeight).toBe(64);
  });

  test('Advanced rows are denser than Basic rows and still meet the target', async () => {
    for (const size of sizes) {
      await mount(<ListRow label="Row" onPress={none} testID="row" />, { size, mode: 'basic' });
      expect(styleOf('row').minHeight).toBe(density[size].rowMin);
      await mount(<ListRow label="Row" onPress={none} testID="row" />, { size, mode: 'advanced' });
      expect(styleOf('row').minHeight).toBe(density[size].rowMinAdvanced);
      expect(styleOf('row').minHeight).toBeGreaterThanOrEqual(density[size].hitMin);
    }
  });

  test.each(sizes)('a chip is drawn smaller than its touch area at %s', async (size) => {
    await mount(<Chip label="Legs" testID="chip" />, { size });
    // The outer view is the touch area; the inner view is what is drawn.
    expect(styleOf('chip').minHeight).toBe(density[size].hitMin);
    expect(styleOf('chip-surface').minHeight).toBe(density[size].chipHeight);
    expect(styleOf('chip-surface').minHeight as number).toBeLessThan(styleOf('chip').minHeight as number);
  });
});

describe('press feedback by control frequency', () => {
  const withMotion = (reduceMotion: boolean) => ({ children }: { children: ReactNode }) => (
    <Shell reduceMotion={reduceMotion}>{children}</Shell>
  );

  test('class B (buttons, cards) settles at 0.97 and 0.98; class A (rows) does not scale; release returns to 1', async () => {
    const cases: [PressKind, number][] = [['button', 0.97], ['card', 0.98], ['row', 1]];
    for (const [kind, scale] of cases) {
      const { result } = await renderHook(() => usePressMotion(kind), { wrapper: withMotion(false) });
      await act(() => result.current.onPressIn());
      expect(result.current.scale.value).toBe(scale);
      expect(result.current.tint.value).toBe(1);
      await act(() => result.current.onPressOut());
      expect(result.current.scale.value).toBe(1);
      expect(result.current.tint.value).toBe(0);
    }
  });

  test('under Reduce Motion every press is colour only', async () => {
    for (const kind of ['button', 'card', 'row'] as const) {
      const { result } = await renderHook(() => usePressMotion(kind), { wrapper: withMotion(true) });
      await act(() => result.current.onPressIn());
      expect(result.current.scale.value).toBe(1);
      expect(result.current.tint.value).toBe(1);
    }
  });

  test('a disabled surface never animates', async () => {
    const { result } = await renderHook(() => usePressMotion('button', true), { wrapper: withMotion(false) });
    await act(() => result.current.onPressIn());
    expect(result.current.scale.value).toBe(1);
    expect(result.current.tint.value).toBe(0);
  });

  test('buttons, pressable cards, the avatar and the workout strip carry a scale; rows, chips, segments and tabs carry none', async () => {
    await mount(
      <View>
        <Button label="Go" testID="b-primary" />
        <Button label="Go" variant="secondary" testID="b-secondary" />
        <Button label="Go" variant="tertiary" testID="b-tertiary" />
        <IconButton icon="settings" label="Settings" testID="b-icon" />
        <Card onPress={none} testID="b-card"><Text>Card</Text></Card>
        <AppHeader initial="A" onAvatarPress={none} testID="b-header" />
        <WorkoutStrip movement="Squat" set={1} totalSets={3} onResume={none} testID="b-strip" />
        <ListRow label="Row" onPress={none} testID="a-row" />
        <Chip label="Chip" testID="a-chip" />
        <SegmentedControl items={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} selected="a" onSelect={none} testID="a-seg" />
        <TabBar selected="today" onSelect={none} testID="a-tabs" />
      </View>,
    );
    for (const id of ['b-primary', 'b-secondary', 'b-tertiary', 'b-icon', 'b-card', 'b-header-avatar', 'b-strip']) {
      expect(styleOf(id).transform).toEqual([{ scale: 1 }]);
    }
    for (const id of ['a-row', 'a-chip', 'a-seg-a', 'a-seg-b', 'a-tabs-today', 'a-tabs-plan']) {
      expect(styleOf(id).transform).toBeUndefined();
    }
  });

  test('every pressed tint is darker than the fill it covers, so Reduce Motion users always see the press', async () => {
    const three = [{ value: 'automatic', label: 'Automatic' }, { value: 'standard', label: 'Standard' }, { value: 'large', label: 'Large' }] as const;
    await mount(
      <View>
        <Chip label="On" selected testID="chip-on" />
        <Chip label="Off" testID="chip-off" />
        <IconButton icon="ellipsis" label="More" look="quiet" testID="icon-quiet" />
        <IconButton icon="settings" label="Settings" testID="icon-raised" />
        <Card onPress={none} tone="tint" testID="card-tint"><Text>Note</Text></Card>
        <Card onPress={none} testID="card-plain"><Text>Plain</Text></Card>
        <Button label="Skip" variant="secondary" testID="button-secondary" />
        <Button label="Go" testID="button-primary" />
        <Button label="Delete" destructive testID="button-danger" />
        <WorkoutStrip movement="Squat" set={1} totalSets={3} onResume={none} testID="strip" />
        <SegmentedControl items={three} selected="automatic" onSelect={none} testID="rows" />
        <TabBar selected="today" onSelect={none} testID="bar" />
      </View>,
      { size: 'large', reduceTransparency: true },
    );
    const fills: [string, string][] = [
      ['chip-on', styleOf('chip-on-surface').backgroundColor as string],
      ['chip-off', styleOf('chip-off-surface').backgroundColor as string],
      ['icon-quiet', styleOf('icon-quiet').backgroundColor as string],
      ['icon-raised', styleOf('icon-raised').backgroundColor as string],
      ['card-tint', styleOf('card-tint').backgroundColor as string],
      ['card-plain', styleOf('card-plain').backgroundColor as string],
      ['button-secondary', styleOf('button-secondary').backgroundColor as string],
      ['button-primary', styleOf('button-primary').backgroundColor as string],
      ['button-danger', styleOf('button-danger').backgroundColor as string],
      ['strip', styleOf('strip').backgroundColor as string],
      ['rows-automatic', styleOf('rows-automatic').backgroundColor as string],
      ['rows-standard', styleOf('rows-standard').backgroundColor as string],
      // The selected tab sits on the slip; the others on the capsule.
      ['bar-today', systemColor.selection],
      ['bar-plan', styleOf('bar-capsule').backgroundColor as string],
    ];
    for (const [id, fill] of fills) {
      expect([id, luminance(tintOf(id)) < luminance(fill)]).toEqual([id, true]);
    }
  });

  describe('pressable card: scale or settle', () => {
    const withCardPress = (cardPress: CardPress | undefined, reduceMotion = false) => ({ children }: { children: ReactNode }) => (
      <Shell cardPress={cardPress} reduceMotion={reduceMotion}>{children}</Shell>
    );

    test('scale is the default: 0.98, no movement', async () => {
      const { result } = await renderHook(() => usePressMotion('card'), { wrapper: withCardPress(undefined) });
      await act(() => result.current.onPressIn());
      expect(result.current.scale.value).toBe(0.98);
      expect(result.current.offset.value).toBe(0);
      expect(result.current.tint.value).toBe(1);
    });

    test('settle moves the card down 1 pt with the tint and no scale, and release puts it back', async () => {
      const { result } = await renderHook(() => usePressMotion('card'), { wrapper: withCardPress('settle') });
      await act(() => result.current.onPressIn());
      expect(result.current.scale.value).toBe(1);
      expect(result.current.offset.value).toBe(1);
      expect(result.current.tint.value).toBe(1);
      await act(() => result.current.onPressOut());
      expect(result.current.offset.value).toBe(0);
      expect(result.current.tint.value).toBe(0);
    });

    test('settle under Reduce Motion is the tint alone', async () => {
      const { result } = await renderHook(() => usePressMotion('card'), { wrapper: withCardPress('settle', true) });
      await act(() => result.current.onPressIn());
      expect(result.current.offset.value).toBe(0);
      expect(result.current.scale.value).toBe(1);
      expect(result.current.tint.value).toBe(1);
    });

    test('buttons and rows ignore the card choice', async () => {
      for (const [kind, scale] of [['button', 0.97], ['row', 1]] as const) {
        const { result } = await renderHook(() => usePressMotion(kind), { wrapper: withCardPress('settle') });
        await act(() => result.current.onPressIn());
        expect(result.current.scale.value).toBe(scale);
        expect(result.current.offset.value).toBe(0);
      }
    });

    test('a settled card tightens its shadow one elevation step and drops 1 pt while pressed; a scaled card keeps its shadow', async () => {
      const rest = `${highlight.surface}, ${elevation.e1}`;
      await mount(<Card onPress={none} testID="settle"><Text>a</Text></Card>, { cardPress: 'settle' });
      expect(styleOf('settle').boxShadow).toBe(rest);
      // A settled card carries a translate, never a scale (the offset itself runs on the UI thread; the hook tests read it).
      expect(styleOf('settle').transform).toEqual([{ translateY: 0 }]);
      await fireEvent(screen.getByTestId('settle'), 'pressIn');
      expect(styleOf('settle').boxShadow).toBe(`${highlight.surface}, ${elevation.e0}`);
      await fireEvent(screen.getByTestId('settle'), 'pressOut');
      expect(styleOf('settle').boxShadow).toBe(rest);

      await mount(<Card onPress={none} testID="scale"><Text>a</Text></Card>, { cardPress: 'scale' });
      expect(styleOf('scale').transform).toEqual([{ scale: 1 }]);
      await fireEvent(screen.getByTestId('scale'), 'pressIn');
      expect(styleOf('scale').boxShadow).toBe(rest);
    });

    test('the workout strip follows the same choice', async () => {
      await mount(<WorkoutStrip movement="Squat" set={1} totalSets={3} onResume={none} testID="strip" />, { cardPress: 'settle' });
      await fireEvent(screen.getByTestId('strip'), 'pressIn');
      expect(styleOf('strip').boxShadow).toBe(`${highlight.surface}, ${elevation.e0}`);
    });

    test('one step down never goes below e0', () => {
      expect([tightenElevation('e3'), tightenElevation('e2'), tightenElevation('e1'), tightenElevation('e0')]).toEqual(['e2', 'e1', 'e0', 'e0']);
    });
  });

  describe('keyboard focus ring', () => {
    const focusWith = (matches: (selector: string) => boolean) =>
      fireEvent(screen.getByTestId('go'), 'focus', { target: { matches }, nativeEvent: { target: 0 } });

    test('on web a pointer focus shows no ring and a keyboard focus does', async () => {
      jest.replaceProperty(Platform, 'OS', 'web');
      await mount(<Button label="Go" testID="go" />);
      await focusWith(() => false);
      expect(styleOf('go').boxShadow).not.toBe(ring.focus);
      await fireEvent(screen.getByTestId('go'), 'blur', { nativeEvent: { target: 0 } });
      await focusWith((selector) => selector === ':focus-visible');
      expect(styleOf('go').boxShadow).toBe(ring.focus);
    });

    test('a browser without :focus-visible still shows the ring', async () => {
      jest.replaceProperty(Platform, 'OS', 'web');
      await mount(<Button label="Go" testID="go" />);
      await focusWith(() => { throw new SyntaxError('unsupported selector'); });
      expect(styleOf('go').boxShadow).toBe(ring.focus);
    });

    test('on native every focus is from a keyboard or Switch Control, so it shows the ring', async () => {
      await mount(<Button label="Go" testID="go" />);
      await fireEvent(screen.getByTestId('go'), 'focus', { nativeEvent: { target: 7 } });
      expect(styleOf('go').boxShadow).toBe(ring.focus);
    });
  });

  test('a plain card is a container, not a button', async () => {
    await mount(<Card testID="plain"><Text>Plain</Text></Card>);
    expect(screen.getByTestId('plain', hidden).props.accessibilityRole).toBeUndefined();
    expect(styleOf('plain').transform).toBeUndefined();
  });
});

describe('useSlide', () => {
  type SlideProps = { index: number; unit: number };
  const slide = ({ index, unit }: SlideProps) => useSlide(index, unit);
  const standard = ({ children }: { children: ReactNode }) => <Shell>{children}</Shell>;
  const reduced = ({ children }: { children: ReactNode }) => <Shell reduceMotion>{children}</Shell>;

  test('waits for the measure, places the first layout without travel, then follows the index', async () => {
    const { result, rerender } = await renderHook(slide, { initialProps: { index: 2, unit: 0 }, wrapper: standard });
    expect(result.current.x.value).toBe(0);
    await rerender({ index: 2, unit: 80 });
    expect(result.current.x.value).toBe(160);
    await rerender({ index: 0, unit: 80 });
    expect(result.current.x.value).toBe(0);
    await rerender({ index: 3, unit: 80 });
    expect(result.current.x.value).toBe(240);
  });

  test('under Reduce Motion it still lands on the slot', async () => {
    const { result, rerender } = await renderHook(slide, { initialProps: { index: 1, unit: 50 }, wrapper: reduced });
    expect(result.current.x.value).toBe(50);
    await rerender({ index: 2, unit: 50 });
    expect(result.current.x.value).toBe(100);
  });

  test('only a change of index springs; the first placement and a change of slot width jump', async () => {
    const spring = jest.spyOn(Reanimated, 'withSpring');
    const { result, rerender } = await renderHook(slide, { initialProps: { index: 2, unit: 80 }, wrapper: standard });
    expect(result.current.x.value).toBe(160);
    expect(spring).not.toHaveBeenCalled();
    // Rotating the phone changes the slot width: the slip is re-placed, not animated across.
    await rerender({ index: 2, unit: 100 });
    expect(result.current.x.value).toBe(200);
    expect(spring).not.toHaveBeenCalled();
    await rerender({ index: 0, unit: 100 });
    expect(spring).toHaveBeenCalledTimes(1);
    expect(result.current.x.value).toBe(0);
    // Index and width changing together is still a re-placement.
    await rerender({ index: 3, unit: 120 });
    expect(spring).toHaveBeenCalledTimes(1);
    expect(result.current.x.value).toBe(360);
  });

  test('the first frame after the measure is already on its slot, so nothing flashes at slot 0', async () => {
    const frames: number[] = [];
    const probe = ({ index, unit }: SlideProps) => {
      const slideResult = useSlide(index, unit);
      const transform = StyleSheet.flatten(slideResult.style as StyleProp<ViewStyle>).transform as { translateX: number }[];
      frames.push(transform[0].translateX);
      return slideResult;
    };
    await renderHook(probe, { initialProps: { index: 2, unit: 80 }, wrapper: standard });
    expect(frames[0]).toBe(160);
    expect(frames.every((x) => x === 160)).toBe(true);
  });
});

describe('Button', () => {
  test('fires once on press, with its label as the spoken name and the button role', async () => {
    const onPress = jest.fn();
    await mount(<Button label="Start workout" onPress={onPress} testID="go" />);
    const node = screen.getByTestId('go');
    expect(node.props.accessibilityRole).toBe('button');
    expect(node.props.accessibilityLabel).toBe('Start workout');
    await fireEvent.press(node);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('disabled and loading ignore presses and say so', async () => {
    const onPress = jest.fn();
    await mount(
      <View>
        <Button label="Off" onPress={onPress} disabled testID="off" />
        <Button label="Saving" onPress={onPress} loading testID="busy" />
      </View>,
    );
    await fireEvent.press(screen.getByTestId('off'));
    await fireEvent.press(screen.getByTestId('busy'));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByTestId('off').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByTestId('busy').props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    expect(screen.getByTestId('system-button-spinner', hidden)).toBeTruthy();
  });

  test('a loading button keeps its width: the spinner takes the icon slot, or floats over a label that stays in the layout', async () => {
    await mount(
      <View>
        <Button label="Save" variant="tertiary" icon="check" loading testID="with-icon" />
        <Button label="Try again" variant="tertiary" loading testID="no-icon" />
        <Button label="Try again" variant="tertiary" testID="idle" />
      </View>,
    );
    const [inline, floating] = screen.getAllByTestId('system-button-spinner', hidden);
    expect(StyleSheet.flatten(inline.props.style).position).toBeUndefined();
    expect(StyleSheet.flatten(floating.props.style).position).toBe('absolute');
    // The label keeps its width but is not drawn under the spinner; its spoken name does not change.
    const labels = screen.getAllByText('Try again', hidden);
    expect(StyleSheet.flatten(labels[0].props.style).opacity).toBe(0);
    expect(StyleSheet.flatten(labels[1].props.style).opacity).toBeUndefined();
    expect(screen.getByTestId('no-icon').props.accessibilityLabel).toBe('Try again');
    expect(StyleSheet.flatten(screen.getByText('Save', hidden).props.style).opacity).toBeUndefined();
  });

  test('the primary is a flat action fill with an ink shadow: no gradient, no coloured glow', async () => {
    await mount(<Button label="Go" testID="go" />);
    const style = styleOf('go');
    expect(style.backgroundColor).toBe(systemColor.action);
    expect(style.boxShadow).toContain(elevation.action);
    expect(JSON.stringify(style)).not.toMatch(/gradient/i);
    expect(textStyle('Go').color).toBe(systemColor.onAction);
  });

  test('secondary is an outlined paper pill, tertiary has no fill, destructive uses the error colour', async () => {
    await mount(
      <View>
        <Button label="Skip" variant="secondary" testID="secondary" />
        <Button label="Quiet" variant="tertiary" testID="tertiary" />
        <Button label="Delete" variant="primary" destructive testID="danger" />
        <Button label="Remove" variant="secondary" destructive testID="danger-outline" />
      </View>,
    );
    expect(styleOf('secondary')).toMatchObject({ backgroundColor: systemColor.surface, borderWidth: 1.5, borderColor: systemColor.controlBorder });
    expect(styleOf('tertiary').backgroundColor).toBe(systemColor.transparent);
    expect(styleOf('danger').backgroundColor).toBe(systemColor.error);
    expect(textStyle('Remove').color).toBe(systemColor.error);
  });

  test('a long label wraps instead of shrinking, and the type size stays the role size', async () => {
    await mount(<Button label="Start 35-minute full-body workout with a long label" testID="long" />, { size: 'large' });
    const label = screen.getByText('Start 35-minute full-body workout with a long label', hidden);
    expect(label.props.numberOfLines).toBeUndefined();
    expect(label.props.adjustsFontSizeToFit).toBeUndefined();
    expect(textStyle('Start 35-minute full-body workout with a long label').fontSize).toBe(typeRamp.large.button.fontSize);
  });

  test('Increase Contrast strengthens the secondary outline', async () => {
    await mount(<Button label="Skip" variant="secondary" testID="skip" />, { increaseContrast: true });
    expect(styleOf('skip')).toMatchObject({ borderWidth: 2, borderColor: systemColor.ink });
  });

  test('an icon button needs a spoken name and shows a new-item dot only when asked', async () => {
    const onPress = jest.fn();
    await mount(<IconButton icon="bell" label="Reminders, 1 new" dot onPress={onPress} testID="bell" />);
    const node = screen.getByTestId('bell');
    expect(node.props.accessibilityLabel).toBe('Reminders, 1 new');
    await fireEvent.press(node);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('Chip', () => {
  test('a filter chip is a checkbox whose selected state adds a heavier label and a 2 pt ring', async () => {
    await mount(<View><Chip label="All" selected testID="on" /><Chip label="Legs" testID="off" /></View>);
    expect(screen.getByTestId('on').props.accessibilityRole).toBe('checkbox');
    expect(screen.getByTestId('on').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('off').props.accessibilityState).toMatchObject({ checked: false });
    expect(textStyle('All').fontFamily).toBe(typeRamp.standard.bodyStrong.fontFamily);
    expect(textStyle('Legs').fontFamily).toBe(typeRamp.standard.meta.fontFamily);
  });

  test('a removable chip is a button that speaks "Remove <label>"', async () => {
    const onPress = jest.fn();
    await mount(<Chip label="Dumbbells" removable onPress={onPress} testID="tag" />);
    const node = screen.getByTestId('tag');
    expect(node.props.accessibilityRole).toBe('button');
    expect(node.props.accessibilityLabel).toBe('Remove Dumbbells');
    await fireEvent.press(node);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('a press gives a selection haptic once; a disabled chip is silent and inert', async () => {
    const selection = jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
    const onPress = jest.fn();
    await mount(<View><Chip label="On" onPress={onPress} testID="live" /><Chip label="Off" disabled onPress={onPress} testID="dead" /></View>);
    await fireEvent.press(screen.getByTestId('live'));
    await fireEvent.press(screen.getByTestId('dead'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(selection).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('dead').props.accessibilityState).toMatchObject({ disabled: true });
  });

  test('a chip row holds its chips', async () => {
    await mount(<ChipRow><Chip label="A" /><Chip label="B" /></ChipRow>, { size: 'large' });
    expect(screen.getByText('A', hidden)).toBeTruthy();
    expect(screen.getByText('B', hidden)).toBeTruthy();
  });
});

describe('SegmentedControl', () => {
  const two = [{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }] as const;
  const three = [{ value: 'automatic', label: 'Automatic' }, { value: 'standard', label: 'Standard' }, { value: 'large', label: 'Large' }] as const;

  test('is a radio group; on iOS the group name is folded into each segment, which carries one selected state', async () => {
    const onSelect = jest.fn();
    await mount(<SegmentedControl label="Units" items={two} selected="kg" onSelect={onSelect} testID="units" />);
    expect(screen.getByTestId('units').props.accessibilityRole).toBe('radiogroup');
    expect(screen.getByTestId('units').props.accessibilityLabel).toBe('Units');
    const kg = screen.getByTestId('units-kg');
    const lb = screen.getByTestId('units-lb');
    expect(kg.props.accessibilityRole).toBe('radio');
    // iOS has no radio-group trait, so the group name would never be spoken unless each segment carries it.
    expect(kg.props.accessibilityLabel).toBe('Units, kg, 1 of 2');
    expect(kg.props.accessibilityState.selected).toBe(true);
    expect(kg.props.accessibilityState.checked).toBeUndefined();
    expect(lb.props.accessibilityState.selected).toBe(false);
    expect(lb.props.accessibilityState.checked).toBeUndefined();
    await fireEvent.press(kg);
    expect(onSelect).not.toHaveBeenCalled();
    await fireEvent.press(lb);
    expect(onSelect).toHaveBeenCalledWith('lb');
  });

  test.each(['android', 'web'] as const)('on %s the group role speaks the name, so segments say "label, i of n" and carry checked only', async (os) => {
    jest.replaceProperty(Platform, 'OS', os);
    await mount(<SegmentedControl label="Units" items={two} selected="kg" onSelect={none} testID="units" />);
    const kg = screen.getByTestId('units-kg');
    expect(kg.props.accessibilityLabel).toBe('kg, 1 of 2');
    expect(kg.props.accessibilityState.checked).toBe(true);
    expect(kg.props.accessibilityState.selected).toBeUndefined();
    expect(screen.getByTestId('units-lb').props.accessibilityState.checked).toBe(false);
  });

  test('without a group name the segment label is unchanged', async () => {
    await mount(<SegmentedControl items={two} selected="kg" onSelect={none} testID="units" />);
    expect(screen.getByTestId('units-kg').props.accessibilityLabel).toBe('kg, 1 of 2');
  });

  test('radio rows at Large follow the same rules', async () => {
    await mount(<SegmentedControl label="Text size" items={three} selected="automatic" onSelect={none} testID="rows" />, { size: 'large' });
    const on = screen.getByTestId('rows-automatic');
    expect(on.props.accessibilityLabel).toBe('Text size, Automatic, 1 of 3');
    expect(on.props.accessibilityState.selected).toBe(true);
    expect(on.props.accessibilityState.checked).toBeUndefined();
    jest.replaceProperty(Platform, 'OS', 'android');
    await mount(<SegmentedControl label="Text size" items={three} selected="automatic" onSelect={none} testID="rows-android" />, { size: 'large' });
    expect(screen.getByTestId('rows-android-automatic').props.accessibilityLabel).toBe('Automatic, 1 of 3');
    expect(screen.getByTestId('rows-android-automatic').props.accessibilityState.checked).toBe(true);
  });

  test('the thumb appears once the track is measured, is one segment wide and never stretches', async () => {
    await mount(<SegmentedControl items={two} selected="lb" onSelect={none} testID="units" />);
    expect(screen.queryByTestId('units-thumb', hidden)).toBeNull();
    await layoutWidth('units', 308);
    expect(styleOf('units-thumb').width).toBe((308 - 8) / 2);
  });

  test('three choices stay a track at Standard and become radio rows at Large', async () => {
    await mount(<SegmentedControl items={three} selected="automatic" onSelect={none} testID="three" />, { size: 'standard' });
    await layoutWidth('three', 320);
    expect(screen.getByTestId('three-thumb', hidden)).toBeTruthy();

    await mount(<SegmentedControl items={three} selected="automatic" onSelect={none} testID="rows" />, { size: 'large' });
    await layoutWidth('rows', 320);
    expect(screen.queryByTestId('rows-thumb', hidden)).toBeNull();
    expect(styleOf('rows-large').minHeight).toBe(density.large.hitMin + density.large.targetGap);
    expect(screen.getByTestId('rows-automatic').props.accessibilityState).toMatchObject({ selected: true });
  });

  test('two choices stay a track at Large', async () => {
    await mount(<SegmentedControl items={two} selected="kg" onSelect={none} testID="two" />, { size: 'large' });
    await layoutWidth('two', 320);
    expect(screen.getByTestId('two-thumb', hidden)).toBeTruthy();
    expect(styleOf('two').minHeight).toBe(density.large.controlHeight);
  });
});

describe('ListRow', () => {
  test('a pressable row speaks label, detail and value together and takes a chevron by default', async () => {
    const onPress = jest.fn();
    await mount(<ListRow label="Goblet squat" detail="3 sets" value="16 kg" onPress={onPress} testID="row" />);
    const node = screen.getByTestId('row');
    expect(node.props.accessibilityLabel).toBe('Goblet squat, 3 sets, 16 kg');
    expect(node.props.accessibilityRole).toBe('button');
    await fireEvent.press(node);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('a plain row is one readable element; a row with a control keeps the control separate', async () => {
    await mount(
      <View>
        <ListRow label="Weight" value="52 kg" testID="plain" />
        <ListRow label="Rest timer" trailing={<Text>control</Text>} testID="with-control" />
      </View>,
    );
    expect(screen.getByTestId('plain').props.accessible).toBe(true);
    expect(screen.getByTestId('plain').props.accessibilityLabel).toBe('Weight, 52 kg');
    expect(screen.getByTestId('with-control').props.accessible).toBeUndefined();
  });

  test('a stray string in trailing is drawn as text and never as a bare child of a view', async () => {
    await mount(<ListRow label="Weight" trailing={'52 kg' as unknown as ReactElement} testID="row" />);
    expect(screen.getByText('52 kg', hidden)).toBeTruthy();
    await mount(<ListRow label="Sets" trailing={3 as unknown as ReactElement} onPress={none} testID="row-number" />);
    expect(screen.getByText('3', hidden)).toBeTruthy();
  });

  test('a pressable row treats its trailing element as decoration: inert and hidden, so no live control hides inside a button', async () => {
    const onPress = jest.fn();
    await mount(
      <View>
        <ListRow label="Rest timer" onPress={onPress} trailing={<Switch testID="decor" value onValueChange={none} />} testID="pressable" />
        <ListRow label="Rest timer" trailing={<Switch testID="control" value onValueChange={none} />} testID="control-row" />
      </View>,
    );
    const wrapper = screen.getByTestId('pressable-trailing', hidden);
    expect(wrapper.props.pointerEvents).toBe('none');
    expect(wrapper.props.accessibilityElementsHidden).toBe(true);
    expect(wrapper.props.importantForAccessibility).toBe('no-hide-descendants');
    // A row without onPress is a control row: the element is left alone and stays reachable.
    expect(screen.queryByTestId('control-row-trailing', hidden)).toBeNull();
    expect(screen.getByTestId('control-row').props.accessible).toBeUndefined();
    expect(screen.getByTestId('control', hidden)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pressable'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('the value sits beside the label at Standard and stacks under it at Large', async () => {
    await mount(<ListRow label="Goblet squat" value="3 sets" testID="row" />, { size: 'standard' });
    expect(textStyle('3 sets').textAlign).toBe('right');
    await mount(<ListRow label="Goblet squat" value="3 sets" testID="row-large" />, { size: 'large' });
    expect(screen.getAllByText('3 sets', hidden)).toHaveLength(1);
    expect(textStyle('3 sets').textAlign).toBeUndefined();
  });

  test('the ordinal uses the display face with tabular digits', async () => {
    await mount(<ListRow label="Goblet squat" ordinal={1} testID="row" />);
    const style = textStyle('1');
    expect(style.fontFamily).toBe(typeRamp.standard.numeral.fontFamily);
    expect(style.fontVariant).toEqual(['tabular-nums']);
  });

  test('the last row drops its divider', async () => {
    await mount(<View><ListRow label="One" testID="one" /><ListRow label="Two" last testID="two" /></View>);
    expect(styleOf('one').borderBottomWidth).toBe(1);
    expect(styleOf('two').borderBottomWidth).toBe(0);
  });
});

describe('Badge', () => {
  test('is one readable element carrying its label, and never colour alone', async () => {
    await mount(
      <View>
        <Badge label="Done" tone="success" icon="check" testID="success" />
        <Badge label="Not saved" tone="error" icon="octagon-alert" testID="error" />
        <Badge label="Rest day" testID="neutral" />
      </View>,
    );
    expect(screen.getByTestId('success').props.accessible).toBe(true);
    expect(screen.getByTestId('success').props.accessibilityLabel).toBe('Done');
    expect(styleOf('success').backgroundColor).toBe(systemColor.successSurface);
    expect(styleOf('error').backgroundColor).toBe(systemColor.errorSurface);
    expect(styleOf('neutral').backgroundColor).toBe(chrome.badgeNeutral);
    expect(screen.getByText('Rest day', hidden)).toBeTruthy();
  });

  test('is not pressable', async () => {
    await mount(<Badge label="New" testID="badge" />);
    expect(screen.getByTestId('badge').props.accessibilityRole).toBeUndefined();
  });
});

describe('Card', () => {
  test('plain is white with an ink shadow and a lit top edge; tint is the pale note card', async () => {
    await mount(
      <View>
        <Card testID="plain"><Text>a</Text></Card>
        <Card tone="tint" elevation="e0" testID="tint"><Text>b</Text></Card>
        <Card elevation="e3" testID="high"><Text>c</Text></Card>
      </View>,
    );
    expect(styleOf('plain').backgroundColor).toBe(systemColor.surface);
    expect(styleOf('plain').boxShadow).toContain(elevation.e1);
    expect(styleOf('tint').backgroundColor).toBe(systemColor.surfaceTint);
    expect(styleOf('tint').boxShadow).toContain(elevation.e0);
    expect(styleOf('high').boxShadow).toContain(elevation.e3);
    expect(JSON.stringify(styleOf('plain'))).not.toMatch(/gradient/i);
  });

  test('a pressable card is a button; Increase Contrast adds a real outline', async () => {
    const onPress = jest.fn();
    await mount(<Card onPress={onPress} accessibilityLabel="Last session" testID="card"><Text>Last session</Text></Card>, { increaseContrast: true });
    const node = screen.getByTestId('card');
    expect(node.props.accessibilityRole).toBe('button');
    expect(node.props.accessibilityLabel).toBe('Last session');
    expect(styleOf('card').borderWidth).toBe(1.5);
    await fireEvent.press(node);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('padding follows the size and can be turned off', async () => {
    await mount(<Card testID="padded"><Text>a</Text></Card>, { size: 'large' });
    expect(styleOf('padded').padding).toBe(density.large.cardPadding);
    await mount(<Card padded={false} testID="flush"><Text>a</Text></Card>);
    expect(styleOf('flush').padding).toBe(0);
  });
});

describe('EmptyState', () => {
  test('a title, one plain sentence and up to two actions', async () => {
    const onAction = jest.fn();
    const onSecondary = jest.fn();
    await mount(
      <EmptyState title="Your first workout is ready" body="Nothing is recorded until you confirm a set." actionLabel="Start workout" onAction={onAction}
        secondaryLabel="See the plan" onSecondary={onSecondary} testID="empty" />,
    );
    expect(screen.getByText('Your first workout is ready', hidden).props.accessibilityRole).toBe('header');
    await fireEvent.press(screen.getByTestId('empty-action'));
    await fireEvent.press(screen.getByTestId('empty-secondary'));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onSecondary).toHaveBeenCalledTimes(1);
  });

  test('without actions it shows none, and custom art replaces the default art', async () => {
    await mount(<EmptyState title="You are offline" art={<View testID="custom-art" />} testID="empty" />);
    expect(screen.queryByTestId('empty-action', hidden)).toBeNull();
    expect(screen.queryByTestId('empty-secondary', hidden)).toBeNull();
    expect(screen.getByTestId('custom-art', hidden)).toBeTruthy();
  });

  test('the primary action is the standard pill at both sizes', async () => {
    for (const size of sizes) {
      await mount(<EmptyState title="Empty" actionLabel="Go" testID={`empty-${size}`} />, { size });
      expect(styleOf(`empty-${size}-action`).minHeight).toBe(density[size].pillHeight);
    }
  });
});

describe('Wordmark', () => {
  test('reads "form", is a header named Form, in ink, tracking -0.2', async () => {
    await mount(<Wordmark />);
    expect(wordmarkText).toBe('form');
    const node = screen.getByTestId('system-wordmark', hidden);
    expect(node.props.accessibilityRole).toBe('header');
    expect(node.props.accessibilityLabel).toBe('Form');
    expect(screen.getByText('form', hidden)).toBeTruthy();
    expect(textStyle('form')).toMatchObject({ color: systemColor.ink, letterSpacing: -0.2 });
  });

  test('is 24/29 at Standard and 26/31 at Large and never scales with the system', async () => {
    await mount(<Wordmark testID="wm-standard" />, { size: 'standard' });
    expect(styleOf('wm-standard')).toMatchObject({ fontSize: 24, lineHeight: 29 });
    expect(screen.getByTestId('wm-standard', hidden).props.maxFontSizeMultiplier).toBe(1);
    await mount(<Wordmark testID="wm-large" />, { size: 'large' });
    expect(styleOf('wm-large')).toMatchObject({ fontSize: 26, lineHeight: 31 });
    expect(screen.getByTestId('wm-large', hidden).props.maxFontSizeMultiplier).toBe(1);
  });
});

describe('SystemText', () => {
  test('a role picks the size, a tone picks the colour, and the cap follows the role', async () => {
    await mount(
      <View>
        <SystemText role="body" testID="body">Body</SystemText>
        <SystemText role="stat" tone="action" testID="stat">3,480</SystemText>
        <SystemText role="tab" tone="inkSoft" testID="tab">Today</SystemText>
      </View>,
      { size: 'large' },
    );
    expect(styleOf('body')).toMatchObject({ fontSize: 20, color: systemColor.ink });
    expect(styleOf('stat')).toMatchObject({ fontSize: 60, color: systemColor.action });
    expect(screen.getByTestId('stat', hidden).props.maxFontSizeMultiplier).toBe(1.5);
    expect(screen.getByTestId('tab', hidden).props.maxFontSizeMultiplier).toBe(1);
  });
});

describe('AppHeader', () => {
  test('Today shows the wordmark; other roots show their title in the same slot', async () => {
    await mount(<View><AppHeader initial="A" date="Wed, Oct 7" testID="today" /><AppHeader title="Plan" initial="A" testID="plan" /></View>);
    expect(screen.getAllByText('form', hidden)).toHaveLength(1);
    expect(screen.getByTestId('plan-title', hidden).props.accessibilityRole).toBe('header');
    expect(screen.getByText('Wed, Oct 7', hidden)).toBeTruthy();
    expect(screen.queryByTestId('today-title', hidden)).toBeNull();
  });

  test('without a handler the avatar is not a button; with one it is an enabled button', async () => {
    await mount(<AppHeader initial="A" testID="quiet" />);
    expect(screen.queryAllByRole('button', hidden)).toHaveLength(0);
    expect(screen.getByTestId('quiet-avatar', hidden).props.onStartShouldSetResponder).toBeUndefined();
    await mount(<AppHeader initial="A" onAvatarPress={none} testID="live" />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByTestId('live-avatar').props.accessibilityState?.disabled).toBeFalsy();
  });

  test('the avatar has a spoken name and opens the account sheet', async () => {
    const onAvatarPress = jest.fn();
    await mount(<AppHeader initial="A" onAvatarPress={onAvatarPress} testID="header" />);
    const avatar = screen.getByTestId('header-avatar');
    expect(avatar.props.accessibilityLabel).toBe('Account and settings');
    await fireEvent.press(avatar);
    expect(onAvatarPress).toHaveBeenCalledTimes(1);
    await mount(<AppHeader initial="A" onAvatarPress={none} avatarLabel="Account, mode and text size" testID="custom" />);
    expect(screen.getByTestId('custom-avatar').props.accessibilityLabel).toBe('Account, mode and text size');
  });
});

describe('TabBar', () => {
  test('four tabs by default and five when Coach is enabled, in a fixed order', () => {
    expect(tabsFor(false).map((tab) => tab.key)).toEqual(['today', 'plan', 'workout', 'progress']);
    expect(tabsFor(true).map((tab) => tab.key)).toEqual(['today', 'plan', 'workout', 'coach', 'progress']);
    expect(Object.keys(tabCatalog)).toHaveLength(5);
  });

  test.each([false, true])('renders its tabs by name with the selected one marked (coach %s)', async (coachEnabled) => {
    const onSelect = jest.fn();
    await mount(<TabBar coachEnabled={coachEnabled} selected="plan" onSelect={onSelect} testID="bar" />);
    const keys = tabsFor(coachEnabled).map((tab) => tab.key);
    for (const key of keys) {
      const tab = screen.getByTestId(`bar-${key}`, hidden);
      expect(tab.props.accessibilityLabel).toBe(tabCatalog[key as keyof typeof tabCatalog].label);
      expect(tab.props.accessibilityState).toMatchObject({ selected: key === 'plan' });
    }
    expect(screen.queryByTestId('bar-coach', hidden) !== null).toBe(coachEnabled);
    await fireEvent.press(screen.getByTestId('bar-workout', hidden));
    expect(onSelect).toHaveBeenCalledWith('workout');
  });

  test.each<['ios' | 'android' | 'web', string, string]>([
    ['ios', 'tabbar', 'button'],
    ['android', 'tablist', 'tab'],
    ['web', 'tablist', 'tab'],
  ])('on %s the capsule is a %s and each tab a %s', async (os, listRole, tabRole) => {
    // RN 0.86 maps tablist and tab to no iOS trait; only tabbar does, and a button is what VoiceOver can act on there.
    jest.replaceProperty(Platform, 'OS', os);
    await mount(<TabBar selected="plan" onSelect={none} testID="bar" />);
    expect(screen.getByTestId('bar-capsule', hidden).props.accessibilityRole).toBe(listRole);
    for (const tab of tabsFor(false)) {
      const node = screen.getByTestId(`bar-${tab.key}`, hidden);
      expect(node.props.accessibilityRole).toBe(tabRole);
      expect(node.props.accessibilityState).toMatchObject({ selected: tab.key === 'plan' });
    }
  });

  test('every id derives from the testID, so two bars on one page never collide', async () => {
    await mount(
      <View>
        <TabBar selected="today" onSelect={none} testID="first" accessory={<Text>strip</Text>} />
        <TabBar selected="plan" onSelect={none} testID="second" accessory={<Text>strip</Text>} />
      </View>,
    );
    await layoutWidth('first-capsule', 348);
    await layoutWidth('second-capsule', 348);
    for (const id of ['first', 'second']) {
      for (const part of ['today', 'plan', 'workout', 'progress', 'slip', 'accessory']) {
        expect(screen.getAllByTestId(`${id}-${part}`, hidden)).toHaveLength(1);
      }
    }
    // The defaults stay namespaced too.
    await mount(<TabBar selected="today" onSelect={none} />);
    expect(screen.getByTestId('system-tab-bar-today', hidden)).toBeTruthy();
    expect(screen.queryByTestId('system-tab-today', hidden)).toBeNull();
  });

  test('the selected tab is drawn in the action colour on a slip one slot wide', async () => {
    await mount(<TabBar selected="workout" onSelect={none} testID="bar" />);
    expect(screen.queryByTestId('bar-slip', hidden)).toBeNull();
    await layoutWidth('bar-capsule', 348);
    const slot = (348 - 8) / 4;
    expect(styleOf('bar-slip')).toMatchObject({ width: slot, backgroundColor: systemColor.selection });
    expect(textStyle('Workout').color).toBe(systemColor.action);
    expect(textStyle('Plan').color).toBe(systemColor.inkSoft);
  });

  test('the accessory slot tucks content behind the capsule and tells it how far', async () => {
    await mount(
      <TabBar selected="today" onSelect={none} testID="bar"
        accessory={<WorkoutStrip movement="Goblet squat" set={2} totalSets={3} restRemaining={42} restTotal={60} onResume={none} testID="strip" />} />,
      { size: 'standard' },
    );
    const tuck = density.standard.targetGap;
    expect(styleOf('bar-accessory').marginBottom).toBe(-tuck);
    expect(styleOf('strip').minHeight).toBe(density.standard.workoutStripHeight + tuck);
    await mount(<TabBar selected="today" onSelect={none} testID="bare" />);
    expect(screen.queryByTestId('bare-accessory', hidden)).toBeNull();
  });

  test('the bar keeps itself clear of the bottom inset, and the footprint helper adds up what bar and strip occupy', async () => {
    const standard = density.standard;
    await mount(<TabBar selected="today" onSelect={none} bottomInset={34} testID="notched" />);
    expect(styleOf('notched').paddingBottom).toBe(34);
    await mount(<TabBar selected="today" onSelect={none} testID="flat" />);
    // With no inset the bar still floats a target gap above the edge.
    expect(styleOf('flat').paddingBottom).toBe(standard.targetGap);
    await mount(<TabBar selected="today" onSelect={none} bottomInset={2} testID="tiny" />);
    expect(styleOf('tiny').paddingBottom).toBe(standard.targetGap);

    expect(tabBarFootprint(standard, 34)).toBe(standard.tabBarHeight + 34);
    expect(tabBarFootprint(standard, 0)).toBe(standard.tabBarHeight + standard.targetGap);
    // The strip tucks `targetGap` behind the capsule, so it adds its own height and no more.
    expect(tabBarFootprint(standard, 34, { accessory: true })).toBe(standard.tabBarHeight + 34 + standard.workoutStripHeight);
    const large = density.large;
    expect(tabBarFootprint(large, 34, { accessory: true })).toBe(large.tabBarHeight + 34 + large.workoutStripHeight);
    expect(tabBarFootprint(large, 0)).toBe(large.tabBarHeight + large.targetGap);
  });

  test('the capsule is paper at 90% and opaque under Reduce Transparency; Increase Contrast adds an outline', async () => {
    await mount(<TabBar selected="today" onSelect={none} testID="open" />);
    expect(styleOf('open-capsule').backgroundColor).toBe(chrome.tabBarTranslucent);
    await mount(<TabBar selected="today" onSelect={none} testID="solid" />, { reduceTransparency: true, increaseContrast: true });
    expect(styleOf('solid-capsule')).toMatchObject({ backgroundColor: systemColor.surfaceRaised, borderWidth: 1.5 });
  });

  describe('holding a tab', () => {
    beforeEach(() => { jest.useFakeTimers(); });
    afterEach(() => { jest.useRealTimers(); });

    test('at Large the enlarged label shows while held, and letting go selects the tab', async () => {
      const onSelect = jest.fn();
      await mount(<TabBar selected="today" onSelect={onSelect} testID="bar" />, { size: 'large' });
      await layoutWidth('bar-capsule', 348);
      expect(screen.queryByTestId('bar-large-label', hidden)).toBeNull();
      await grant('bar-progress');
      expect(screen.queryByTestId('bar-large-label', hidden)).toBeNull();
      await elapse(400);
      expect(screen.getByTestId('bar-large-label', hidden)).toBeTruthy();
      expect(screen.getAllByText('Progress', hidden).length).toBeGreaterThanOrEqual(2);
      // RN skips onPress after a long press when onLongPress is set; the tab must select on release regardless.
      expect(onSelect).not.toHaveBeenCalled();
      await release('bar-progress');
      await elapse(200);
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledWith('progress');
      expect(screen.queryByTestId('bar-large-label', hidden)).toBeNull();
    });

    test('a quick tap at Large selects once and never shows the label', async () => {
      const onSelect = jest.fn();
      await mount(<TabBar selected="today" onSelect={onSelect} testID="bar" />, { size: 'large' });
      await grant('bar-plan');
      await elapse(80);
      await release('bar-plan');
      await elapse(200);
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledWith('plan');
      expect(screen.queryByTestId('bar-large-label', hidden)).toBeNull();
    });

    test('at Standard a long hold selects on release and shows nothing extra', async () => {
      const onSelect = jest.fn();
      await mount(<TabBar selected="today" onSelect={onSelect} testID="bar" />, { size: 'standard' });
      await grant('bar-plan');
      await elapse(700);
      expect(screen.queryByTestId('bar-large-label', hidden)).toBeNull();
      await release('bar-plan');
      await elapse(200);
      expect(onSelect).toHaveBeenCalledWith('plan');
    });

    test('with Standard chosen but a large system text scale the label still shows, because the tab text never grows', async () => {
      const onSelect = jest.fn();
      await mount(<TabBar selected="today" onSelect={onSelect} testID="bar" />, { size: 'standard', fontScale: 1.6 });
      await grant('bar-plan');
      await elapse(400);
      expect(screen.getByTestId('bar-large-label', hidden)).toBeTruthy();
      await release('bar-plan');
      await elapse(200);
      expect(onSelect).toHaveBeenCalledWith('plan');
    });

    test('the enlarged label sizes to its content on one line and stays inside the bar', async () => {
      await mount(<TabBar selected="today" onSelect={none} testID="bar" />, { size: 'large' });
      await layoutWidth('bar-capsule', 348);
      await grant('bar-progress');
      await elapse(400);
      const label = screen.getByTestId('bar-large-label', hidden);
      const style = () => StyleSheet.flatten(label.props.style);
      expect(style().width).toBeUndefined();
      expect(style().minWidth).toEqual(expect.any(Number));
      expect(style().maxWidth).toBe(348);
      expect(within(label).getByText('Progress', hidden).props.numberOfLines).toBe(1);
      // Once measured, it is centred on its tab but never past either edge of the bar.
      await fireEvent(label, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 90 } } });
      expect(style().left).toBe(348 - 200);
      await release('bar-progress');
      await elapse(200);
      await grant('bar-today');
      await elapse(400);
      await fireEvent(screen.getByTestId('bar-large-label', hidden), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 90 } } });
      expect(StyleSheet.flatten(screen.getByTestId('bar-large-label', hidden).props.style).left).toBe(0);
    });
  });

  test('tab labels are 11 at Standard and 13 at Large and never grow with the system', async () => {
    await mount(<TabBar selected="today" onSelect={none} testID="bar" />, { size: 'standard' });
    expect(textStyle('Today').fontSize).toBe(11);
    expect(screen.getByText('Today', hidden).props.maxFontSizeMultiplier).toBe(1);
    await mount(<TabBar selected="today" onSelect={none} testID="bar-large" />, { size: 'large' });
    expect(screen.getAllByText('Today', hidden).map((node) => StyleSheet.flatten(node.props.style).fontSize)).toContain(13);
  });
});

describe('WorkoutStrip', () => {
  test('formats the countdown and builds one spoken label', () => {
    expect(formatRest(42)).toBe('0:42');
    expect(formatRest(65)).toBe('1:05');
    expect(formatRest(0.2)).toBe('0:01');
    expect(formatRest(-3)).toBe('0:00');
    expect(formatRest(Number.NaN)).toBe('0:00');
    expect(workoutStripLabel({ movement: 'Goblet squat', set: 2, totalSets: 3, restRemaining: 41.2 }))
      .toBe('Workout in progress. Goblet squat, set 2 of 3, resting 42 seconds.');
    expect(workoutStripLabel({ movement: 'Goblet squat', set: 2, totalSets: 3 })).toBe('Workout in progress. Goblet squat, set 2 of 3.');
  });

  test('is one element for assistive tech that returns to the workout; the hint is not part of the changing label', async () => {
    const onResume = jest.fn();
    await mount(<WorkoutStrip movement="Goblet squat" set={2} totalSets={3} restRemaining={42} restTotal={60} onResume={onResume} testID="strip" />);
    const node = screen.getByTestId('strip');
    expect(node.props.accessibilityRole).toBe('button');
    expect(node.props.accessibilityLabel).toBe('Workout in progress. Goblet squat, set 2 of 3, resting 42 seconds.');
    expect(node.props.accessibilityHint).toBe('Double tap to return.');
    expect(screen.getByText('Set 2 of 3 · Rest 0:42', hidden)).toBeTruthy();
    await fireEvent.press(node);
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  test('the ring drains against the rest the host gave, or against the first value it saw, never against the current one', async () => {
    const strip = (restRemaining: number | null, restTotal?: number) => (
      <Shell>
        <WorkoutStrip movement="Squat" set={1} totalSets={3} onResume={none} testID="strip" {...({ restRemaining, restTotal } as { restRemaining: number; restTotal: number })} />
      </Shell>
    );
    const ring = () => screen.getByTestId('strip-ring', hidden).props.accessibilityValue.now as number;
    const view = await render(strip(30, 60));
    expect(ring()).toBe(50);
    // A host that leaves restTotal out: the ring keeps the first value as the length of the rest.
    await view.rerender(strip(60));
    expect(ring()).toBe(100);
    await view.rerender(strip(45));
    expect(ring()).toBe(75);
    await view.rerender(strip(15));
    expect(ring()).toBe(25);
    // Between sets the ring counts sets, and the next rest starts a new length.
    await view.rerender(strip(null));
    expect(ring()).toBe(33);
    await view.rerender(strip(30));
    expect(ring()).toBe(100);
    await view.rerender(strip(15));
    expect(ring()).toBe(50);
  });

  test('at Large the rest time is its own first line and is never truncated', async () => {
    await mount(
      <WorkoutStrip movement="Dumbbell floor press" set={2} totalSets={3} restRemaining={42} restTotal={60} detail="8 × 16 kg" onResume={none} testID="strip" />,
      { size: 'large', mode: 'advanced' },
    );
    const column = within(screen.getByTestId('strip-text', hidden));
    const rest = screen.getByText('Rest 0:42', hidden);
    expect(rest.props.numberOfLines).toBeUndefined();
    expect(column.getAllByText(/./, hidden)[0].props.children).toBe('Rest 0:42');
    // Nothing else repeats it, and the lines around it may wrap instead of cutting.
    expect(screen.getAllByText(/0:42/, hidden)).toHaveLength(1);
    expect(screen.getByText('Set 2 of 3 · 8 × 16 kg', hidden).props.numberOfLines).not.toBe(1);
    expect(screen.getByText('Dumbbell floor press', hidden).props.numberOfLines).not.toBe(1);
    expect(styleOf('strip').minHeight).toBe(density.large.workoutStripHeight);
  });

  test('a large system text scale stacks the rest line even when Standard was chosen', async () => {
    await mount(<WorkoutStrip movement="Squat" set={2} totalSets={3} restRemaining={42} restTotal={60} onResume={none} testID="strip" />, { size: 'standard', fontScale: 2 });
    expect(screen.getByText('Rest 0:42', hidden).props.numberOfLines).toBeUndefined();
    expect(screen.getByText('Set 2 of 3', hidden)).toBeTruthy();
  });

  test('at Standard the rest time shares the set line, which wraps rather than cuts', async () => {
    await mount(<WorkoutStrip movement="Squat" set={2} totalSets={3} restRemaining={42} restTotal={60} onResume={none} testID="strip" />, { size: 'standard' });
    expect(screen.getByText('Set 2 of 3 · Rest 0:42', hidden).props.numberOfLines).toBeGreaterThan(1);
  });

  test('the word Resume shows at Standard and drops at Large, where the chevron stays', async () => {
    await mount(<WorkoutStrip movement="Squat" set={1} totalSets={3} onResume={none} testID="strip" />, { size: 'standard' });
    expect(screen.getByText('Resume', hidden)).toBeTruthy();
    await mount(<WorkoutStrip movement="Squat" set={1} totalSets={3} onResume={none} testID="strip-large" />, { size: 'large' });
    expect(screen.queryByText('Resume', hidden)).toBeNull();
    expect(screen.getByText('Squat', hidden)).toBeTruthy();
  });

  test('extra detail is shown in Advanced mode only', async () => {
    await mount(<WorkoutStrip movement="Squat" set={1} totalSets={3} detail="8 × 16 kg" onResume={none} />, { mode: 'basic' });
    expect(screen.queryByText('Set 1 of 3 · 8 × 16 kg', hidden)).toBeNull();
    await mount(<WorkoutStrip movement="Squat" set={1} totalSets={3} detail="8 × 16 kg" onResume={none} testID="adv" />, { mode: 'advanced' });
    expect(screen.getByText('Set 1 of 3 · 8 × 16 kg', hidden)).toBeTruthy();
  });

  test('is a tall-enough target at both sizes', async () => {
    for (const size of sizes) {
      await mount(<WorkoutStrip movement="Squat" set={1} totalSets={3} onResume={none} testID={`strip-${size}`} />, { size });
      expect(styleOf(`strip-${size}`).minHeight).toBeGreaterThanOrEqual(density[size].hitMin);
    }
  });
});

describe('without a provider', () => {
  test('every component renders with the defaults (Basic, Automatic)', async () => {
    await render(
      <MotionProvider reduceMotion>
        <View>
          <Button label="Go" />
          <IconButton icon="settings" label="Settings" />
          <Card><Text>Card</Text></Card>
          <ListRow label="Row" onPress={none} />
          <Chip label="Chip" />
          <Badge label="Badge" />
          <SegmentedControl items={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} selected="a" onSelect={none} />
          <EmptyState title="Empty" />
          <Wordmark />
          <AppHeader initial="A" />
          <TabBar selected="today" onSelect={none} />
          <WorkoutStrip movement="Squat" set={1} totalSets={3} onResume={none} />
        </View>
      </MotionProvider>,
    );
    // The Wordmark and the Today header (which also shows it) both render.
    expect(screen.getAllByText('form', hidden)).toHaveLength(2);
    for (const tab of tabsFor(false)) expect(screen.getByTestId(`system-tab-bar-${tab.key}`, hidden)).toBeTruthy();
  });
});

describe('page backdrop', () => {
  test('is flat paper by default; the key light is an opt-in behind one prop or the theme', async () => {
    await mount(<PageBackdrop />);
    expect(screen.getByTestId('system-page-backdrop', hidden)).toBeTruthy();
    expect(screen.queryByTestId('system-key-light', hidden)).toBeNull();
    expect(styleOf('system-page-backdrop').backgroundColor).toBe(systemColor.canvas);

    await mount(<PageBackdrop keyLight />);
    expect(screen.getByTestId('system-key-light', hidden)).toBeTruthy();
  });

  test('the theme can turn it on for a whole page', async () => {
    await mount(<PageBackdrop />, { keyLight: true });
    expect(screen.getByTestId('system-key-light', hidden)).toBeTruthy();
    expect(screen.queryByTestId('system-page-backdrop', hidden)).toBeNull();
  });

  test('both stay out of assistive tech and never take touches', async () => {
    await mount(<View><PageBackdrop testID="flat" /><PageBackdrop keyLight testID="lit" /></View>);
    for (const id of ['flat', 'lit']) {
      expect(screen.getByTestId(id, hidden).props.pointerEvents).toBe('none');
      expect(screen.getByTestId(id, hidden).props.importantForAccessibility).toBe('no-hide-descendants');
    }
  });
});

describe('pressed tints', () => {
  test('a pressed tint is darker than its fill for every system surface, and a clear fill takes the selection tint', () => {
    const fills = [
      systemColor.surface, systemColor.surfaceRaised, systemColor.canvas, systemColor.canvasDeep, systemColor.surfaceSunken,
      systemColor.surfaceTint, systemColor.selection, systemColor.action, systemColor.error,
    ];
    for (const fill of fills) expect([fill, luminance(pressedTint(fill)) < luminance(fill)]).toEqual([fill, true]);
    expect(pressedTint(systemColor.transparent)).toBe(systemColor.selection);
    expect(pressedTint(chrome.tabBarTranslucent)).toBe(systemColor.selection);
    expect(pressedTint(systemColor.action)).toBe(systemColor.actionPressed);
    expect(pressedTint(systemColor.error)).toBe(systemColor.errorPressed);
    // The label colours that sit on the pressed selection stay readable.
    expect(luminance(pressedTint(systemColor.selection))).toBeLessThan(luminance(systemColor.selection));
  });
});

describe('gallery page', () => {
  test('shows every section and flips Mode and Text size live', async () => {
    await render(<SystemGallery />);
    for (const id of [
      'system-today-shell', 'system-buttons', 'system-cards', 'system-chips', 'system-segmented', 'system-empty', 'system-header',
      'system-tabs', 'system-strip', 'system-tokens',
    ]) expect(screen.getByTestId(id, hidden)).toBeTruthy();
    expect(screen.getByTestId('system-gallery-page-basic-standard', hidden)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('system-gallery-text-large', hidden));
    expect(screen.getByTestId('system-gallery-page-basic-large', hidden)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('system-gallery-mode-advanced', hidden));
    expect(screen.getByTestId('system-gallery-page-advanced-large', hidden)).toBeTruthy();
  });

  test('the controls stay at Standard while the page is at Large', async () => {
    await render(<SystemGallery />);
    await fireEvent.press(screen.getByTestId('system-gallery-text-large', hidden));
    expect(StyleSheet.flatten(screen.getByTestId('system-gallery-text', hidden).props.style).minHeight).toBe(density.standard.controlHeight);
  });

  test('the shell starts with four tabs; Coach is a switch that adds the fifth', async () => {
    await render(<SystemGallery />);
    for (const key of ['today', 'plan', 'workout', 'progress']) expect(screen.getByTestId(`system-tab-bar-${key}`, hidden)).toBeTruthy();
    expect(screen.queryByTestId('system-tab-bar-coach', hidden)).toBeNull();
    await fireEvent.press(screen.getByTestId('system-gallery-coach', hidden));
    expect(screen.getByTestId('system-tab-bar-coach', hidden)).toBeTruthy();
  });

  test('the key light starts off (flat paper) and is only a toggle', async () => {
    await render(<SystemGallery />);
    expect(screen.queryByTestId('system-key-light', hidden)).toBeNull();
    expect(screen.getByTestId('system-page-backdrop', hidden)).toBeTruthy();
    expect(screen.getByTestId('system-gallery-key-light', hidden).props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(screen.getByTestId('system-gallery-key-light', hidden));
    expect(screen.getByTestId('system-key-light', hidden)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('system-gallery-key-light', hidden));
    expect(screen.queryByTestId('system-key-light', hidden)).toBeNull();
  });

  test('the card press starts as scale and a toggle switches the page cards to settle', async () => {
    await render(<SystemGallery />);
    expect(screen.getByTestId('system-gallery-card-settle', hidden).props.accessibilityState).toMatchObject({ checked: false });
    const card = () => StyleSheet.flatten(screen.getByTestId('system-card-press', hidden).props.style);
    expect(card().transform).toEqual([{ scale: 1 }]);
    const rest = card().boxShadow;
    await fireEvent(screen.getByTestId('system-card-press', hidden), 'pressIn');
    expect(card().boxShadow).toBe(rest);
    await fireEvent(screen.getByTestId('system-card-press', hidden), 'pressOut');

    await fireEvent.press(screen.getByTestId('system-gallery-card-settle', hidden));
    expect(screen.getByTestId('system-gallery-card-settle', hidden).props.accessibilityState).toMatchObject({ checked: true });
    expect(card().transform).toEqual([{ translateY: 0 }]);
    await fireEvent(screen.getByTestId('system-card-press', hidden), 'pressIn');
    expect(card().boxShadow).toBe(`${highlight.surface}, ${elevation.e0}`);
  });

  test('the tab section shows what the bar and strip occupy above the bottom inset', async () => {
    await render(<SystemGallery />);
    expect(screen.getByTestId('system-tabs-footprint', hidden)).toBeTruthy();
    expect(screen.getByTestId('system-tabs-footprint', hidden).props.children).toContain(String(tabBarFootprint(density.standard, 34, { accessory: true })));
  });
});
