import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import {
  AppHeader, Badge, Button, Card, Chip, ChipRow, density, EmptyState, FormThemeProvider, formatRest, IconButton, ListRow,
  SegmentedControl, SystemText, TabBar, tabCatalog, tabsFor, typeRamp, usePressMotion, useSlide, Wordmark, wordmarkText, WorkoutStrip,
  workoutStripLabel, chrome, elevation, systemColor, type FormMode, type PressKind, type TextSize,
} from '../../src/features/shared/system';
import { SystemGallery } from '../../src/features/shared/system/SystemGallery';

const hidden = { includeHiddenElements: true } as const;

// RN's Jest setup reports a system text scale of 2; pin it to 1 so Automatic stays Standard unless a test says otherwise.
beforeEach(() => {
  jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width: 402, height: 874, scale: 3, fontScale: 1 }));
});

type ShellOptions = { size?: TextSize; mode?: FormMode; reduceMotion?: boolean; reduceTransparency?: boolean; increaseContrast?: boolean };

function Shell({ size = 'standard', mode = 'basic', reduceMotion = false, reduceTransparency = false, increaseContrast = false, children }: ShellOptions & { children: ReactNode }) {
  return (
    <MotionProvider reduceMotion={reduceMotion}>
      <FormThemeProvider mode={mode} initialPreference={size} fontScale={1} reduceTransparency={reduceTransparency} increaseContrast={increaseContrast}>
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
        <AppHeader initial="A" testID="t-header" />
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
    for (const tab of tabsFor(false)) expect(styleOf(`system-tab-${tab.key}`).height).toBeGreaterThanOrEqual(d.hitMin);
    for (const value of [d.pillHeight, d.hitMin, d.avatar, d.rowMin, d.controlHeight]) expect(value).toBeGreaterThanOrEqual(d.hitMin);
  });

  test('the capsule is 56 pt at Standard and 64 pt at Large; targets are 44 and 56', async () => {
    await mount(<Button label="Start" testID="pill" />, { size: 'standard' });
    expect(styleOf('pill')).toMatchObject({ minHeight: 56, borderRadius: expect.any(Number) });
    await mount(<Button label="Start" testID="pill-large" />, { size: 'large' });
    expect(styleOf('pill-large').minHeight).toBe(64);
    expect(density.standard.hitMin).toBe(44);
    expect(density.large.hitMin).toBe(56);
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

  test('a chip is drawn smaller than its touch area', async () => {
    await mount(<Chip label="Legs" testID="chip" />, { size: 'standard' });
    expect(density.standard.chipHeight).toBeLessThan(styleOf('chip').minHeight as number);
    expect(styleOf('chip').minHeight).toBe(44);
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
        <AppHeader initial="A" testID="b-header" />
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
    for (const id of ['a-row', 'a-chip', 'a-seg-a', 'a-seg-b', 'system-tab-today', 'system-tab-plan']) {
      expect(styleOf(id).transform).toBeUndefined();
    }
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

  test('is a radio group; each segment reads "label, i of n" with checked and selected state', async () => {
    const onSelect = jest.fn();
    await mount(<SegmentedControl label="Units" items={two} selected="kg" onSelect={onSelect} testID="units" />);
    expect(screen.getByTestId('units').props.accessibilityRole).toBe('radiogroup');
    expect(screen.getByTestId('units').props.accessibilityLabel).toBe('Units');
    const kg = screen.getByTestId('units-kg');
    const lb = screen.getByTestId('units-lb');
    expect(kg.props.accessibilityRole).toBe('radio');
    expect(kg.props.accessibilityLabel).toBe('kg, 1 of 2');
    expect(kg.props.accessibilityState).toMatchObject({ checked: true, selected: true });
    expect(lb.props.accessibilityState).toMatchObject({ checked: false, selected: false });
    await fireEvent.press(kg);
    expect(onSelect).not.toHaveBeenCalled();
    await fireEvent.press(lb);
    expect(onSelect).toHaveBeenCalledWith('lb');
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
    expect(screen.getByTestId('rows-automatic').props.accessibilityState).toMatchObject({ checked: true });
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

  test('the avatar has a spoken name and opens the account sheet', async () => {
    const onAvatarPress = jest.fn();
    await mount(<AppHeader initial="A" onAvatarPress={onAvatarPress} testID="header" />);
    const avatar = screen.getByTestId('header-avatar');
    expect(avatar.props.accessibilityLabel).toBe('Account and settings');
    await fireEvent.press(avatar);
    expect(onAvatarPress).toHaveBeenCalledTimes(1);
    await mount(<AppHeader initial="A" avatarLabel="Account, mode and text size" testID="custom" />);
    expect(screen.getByTestId('custom-avatar').props.accessibilityLabel).toBe('Account, mode and text size');
  });
});

describe('TabBar', () => {
  test('four tabs by default and five when Coach is enabled, in a fixed order', () => {
    expect(tabsFor(false).map((tab) => tab.key)).toEqual(['today', 'plan', 'workout', 'progress']);
    expect(tabsFor(true).map((tab) => tab.key)).toEqual(['today', 'plan', 'workout', 'coach', 'progress']);
    expect(Object.keys(tabCatalog)).toHaveLength(5);
  });

  test.each([false, true])('renders its tabs as a tab list (coach %s) with roles, names and selected state', async (coachEnabled) => {
    const onSelect = jest.fn();
    await mount(<TabBar coachEnabled={coachEnabled} selected="plan" onSelect={onSelect} testID="bar" />);
    expect(screen.getByTestId('bar-capsule', hidden).props.accessibilityRole).toBe('tablist');
    const keys = tabsFor(coachEnabled).map((tab) => tab.key);
    expect(screen.getAllByRole('tab', hidden)).toHaveLength(keys.length);
    for (const key of keys) {
      const tab = screen.getByTestId(`system-tab-${key}`, hidden);
      expect(tab.props.accessibilityRole).toBe('tab');
      expect(tab.props.accessibilityLabel).toBe(tabCatalog[key as keyof typeof tabCatalog].label);
      expect(tab.props.accessibilityState).toMatchObject({ selected: key === 'plan' });
    }
    expect(screen.queryByTestId('system-tab-coach', hidden) !== null).toBe(coachEnabled);
    await fireEvent.press(screen.getByTestId('system-tab-workout', hidden));
    expect(onSelect).toHaveBeenCalledWith('workout');
  });

  test('the selected tab is drawn in the action colour on a slip one slot wide', async () => {
    await mount(<TabBar selected="workout" onSelect={none} testID="bar" />);
    expect(screen.queryByTestId('system-tab-slip', hidden)).toBeNull();
    await layoutWidth('bar-capsule', 348);
    const slot = (348 - 8) / 4;
    expect(styleOf('system-tab-slip')).toMatchObject({ width: slot, backgroundColor: systemColor.selection });
    expect(textStyle('Workout').color).toBe(systemColor.action);
    expect(textStyle('Plan').color).toBe(systemColor.inkSoft);
  });

  test('the accessory slot tucks content behind the capsule and tells it how far', async () => {
    await mount(
      <TabBar selected="today" onSelect={none} testID="bar"
        accessory={<WorkoutStrip movement="Goblet squat" set={2} totalSets={3} restRemaining={42} onResume={none} testID="strip" />} />,
      { size: 'standard' },
    );
    const tuck = density.standard.targetGap;
    expect(styleOf('system-tab-accessory').marginBottom).toBe(-tuck);
    expect(styleOf('strip').minHeight).toBe(density.standard.workoutStripHeight + tuck);
    await mount(<TabBar selected="today" onSelect={none} testID="bare" />);
    expect(screen.queryByTestId('system-tab-accessory', hidden)).toBeNull();
  });

  test('the capsule is paper at 90% and opaque under Reduce Transparency; Increase Contrast adds an outline', async () => {
    await mount(<TabBar selected="today" onSelect={none} testID="open" />);
    expect(styleOf('open-capsule').backgroundColor).toBe(chrome.tabBarTranslucent);
    await mount(<TabBar selected="today" onSelect={none} testID="solid" />, { reduceTransparency: true, increaseContrast: true });
    expect(styleOf('solid-capsule')).toMatchObject({ backgroundColor: systemColor.surfaceRaised, borderWidth: 1.5 });
  });

  test('at Large a long press shows the tab enlarged above the bar, and letting go hides it', async () => {
    await mount(<TabBar selected="today" onSelect={none} testID="bar" />, { size: 'large' });
    await layoutWidth('bar-capsule', 348);
    expect(screen.queryByTestId('system-tab-large-label', hidden)).toBeNull();
    await fireEvent(screen.getByTestId('system-tab-progress', hidden), 'longPress');
    expect(screen.getByTestId('system-tab-large-label', hidden)).toBeTruthy();
    expect(screen.getAllByText('Progress', hidden).length).toBeGreaterThanOrEqual(2);
    await fireEvent(screen.getByTestId('system-tab-progress', hidden), 'pressOut');
    expect(screen.queryByTestId('system-tab-large-label', hidden)).toBeNull();
  });

  test('at Standard a long press shows nothing extra', async () => {
    await mount(<TabBar selected="today" onSelect={none} testID="bar" />, { size: 'standard' });
    await fireEvent(screen.getByTestId('system-tab-plan', hidden), 'longPress');
    expect(screen.queryByTestId('system-tab-large-label', hidden)).toBeNull();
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

  test('is one element for assistive tech that returns to the workout', async () => {
    const onResume = jest.fn();
    await mount(<WorkoutStrip movement="Goblet squat" set={2} totalSets={3} restRemaining={42} onResume={onResume} testID="strip" />);
    const node = screen.getByTestId('strip');
    expect(node.props.accessibilityRole).toBe('button');
    expect(node.props.accessibilityLabel).toBe('Workout in progress. Goblet squat, set 2 of 3, resting 42 seconds. Double tap to return.');
    expect(screen.getByText('Set 2 of 3 · Rest 0:42', hidden)).toBeTruthy();
    await fireEvent.press(node);
    expect(onResume).toHaveBeenCalledTimes(1);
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
    expect(screen.getAllByRole('tab', hidden)).toHaveLength(4);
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
});
