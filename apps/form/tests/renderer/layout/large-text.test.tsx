// Large text: the bottom buttons never cover the end of a page, and choice bars and rows grow with their words.
// At normal text size every measurement stays what it was.
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { Dimensions, StyleSheet } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { MovementReviewView } from '../../../src/features/movement/MovementReviewView';
import { reviewFromInput, sampleInput } from '../../../src/features/movement/review';
import { PeriodBars } from '../../../src/features/progress/charts';
import { AccountRow, OutlineAction, PlainAction, PrimaryAction, Screen, Segmented, StepperField, Subtitle, TextAnswer, Title, Wordmark } from '../../../src/features/shared/ui';
import { L, t } from '../../../src/features/shared/tokens';

const window = Dimensions.get('window'), device = Dimensions.get('screen');
const textSize = (fontScale: number) => act(async () => { Dimensions.set({ window: { ...window, fontScale }, screen: { ...device, fontScale } }); });
afterEach(async () => { await cleanup(); Dimensions.set({ window, screen: device }); });
const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);

const ONE_BUTTON = L.frame.scrollBottomGap + L.button.minHeight + L.footer.paddingTop + L.footer.paddingBottom;
const page = (footer: boolean) => <Screen testID="page" footer={footer ? <PrimaryAction label="Go" onPress={() => {}} /> : undefined}><Title text="Page" /></Screen>;
const footerIs = (height: number) => fireEvent(screen.getByTestId('page-footer'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height } } });

test('the page scrolls clear of its floating buttons, however tall they are', async () => {
  await textSize(1);
  await render(page(true));
  expect(styleOf('page-end').height).toBe(ONE_BUTTON);
  await footerIs(ONE_BUTTON - 1);
  expect(styleOf('page-end').height).toBe(ONE_BUTTON);
  await footerIs(320);
  expect(styleOf('page-end').height).toBe(320);
  await footerIs(180);
  expect(styleOf('page-end').height).toBe(180);
  // The space goes when the buttons do.
  await screen.rerender(page(false));
  expect(styleOf('page-end').height).toBe(ONE_BUTTON);
});

test('at accessibility sizes the footer scrolls with the page and values can wrap between controls', async () => {
  await textSize(3.1);
  await render(<Screen testID="page" footer={<PlainAction label="Create my own plan" />}>
    <Title text="Check your training details" />
    <OutlineAction label="Continue with phone number" onPress={() => {}} />
    <TextAnswer label="Email" testID="email" value="" onChangeText={() => {}} />
    <StepperField label="Weight, lb" value="1,102.25" testID="weight" onStep={() => {}} />
  </Screen>);
  expect(styleOf('email-input').minHeight).toBeGreaterThanOrEqual(44);
  expect(styleOf('page-footer').position).not.toBe('absolute');
  for (const label of ['Create my own plan', 'Continue with phone number']) {
    expect(StyleSheet.flatten(screen.getByText(label).props.style).flexShrink).toBe(1);
  }
  expect(screen.getByText('Check your training details').props.maxFontSizeMultiplier).toBe(3.1);
  expect(screen.getByText('1,102.25').props.numberOfLines).toBeUndefined();
  expect(screen.getByRole('adjustable', { name: 'Weight, lb' }).props.accessibilityValue.text).toBe('1,102.25');
  expect(screen.getByRole('button', { name: 'Increase Weight, lb' })).toBeTruthy();
});

// iOS keeps a text's old height after the text size changes unless React also sends that text a changed prop.
test('every text that changes size with the phone gets a changed prop, and is not mounted again', async () => {
  await textSize(1);
  await render(<><Title text="Hello" display /><Wordmark /><Subtitle text="Body" /></>);
  const words = ['Hello', 'form', 'Body'];
  const caps = () => words.map(word => screen.getByText(word).props.maxFontSizeMultiplier as number);
  const first = words.map(word => screen.getByText(word));
  const seen = [caps()];
  for (const scale of [3.571, 1, 0.823, 0.882, 1.118]) {
    await textSize(scale);
    const now = caps(), before = seen.at(-1)!;
    now.forEach((cap, i) => {
      expect(cap).not.toBe(before[i]);
      // Native ignores a cap below 1, and a smaller text size must stay small.
      expect(cap).toBeGreaterThanOrEqual(1);
    });
    seen.push(now);
  }
  expect(seen[1]).toEqual([3.571, t.accessibility.displayMaxMultiplier, 3.571]);
  words.forEach((word, i) => expect(screen.getByText(word)).toBe(first[i]));
});

test('a heading stops growing when its longest word fills the line', async () => {
  const cap = (text: string) => screen.getByText(text).props.maxFontSizeMultiplier as number;
  for (const width of [375, 402]) {
    await act(async () => { Dimensions.set({ window: { ...window, width, fontScale: 3.571 }, screen: { ...device, fontScale: 3.571 } }); });
    await render(<><Title text="Hello, Tester." display /><Title text="Coach" /><Title text="Go on" /></>);
    // Widths at size 1 in the wider heading font: "Tester." is 3.569 em and "Coach" 3.111 em.
    for (const [text, em, size] of [['Hello, Tester.', 3.569, t.type.display.fontSize], ['Coach', 3.111, t.type.pageTitle.fontSize]] as const) {
      expect(cap(text) * em * size).toBeLessThanOrEqual(width - 2 * L.frame.gutter);
      expect(cap(text)).toBeGreaterThan(2);
    }
    expect(cap('Go on')).toBe(3.571);
    await cleanup();
  }
});

const plates = [{ value: 'a', label: '45 cm' }, { value: 'b', label: 'Small' }, { value: 'c', label: 'Other size' }, { value: 'd', label: 'Path only' }] as const;
describe('a choice bar', () => {
  const bar = () => render(<Segmented items={plates} selected="a" onSelect={() => {}} testID="bar" />);
  test('keeps its size at normal text size', async () => {
    await textSize(1); await bar();
    const { minHeight, height, ...rest } = styleOf('bar');
    expect(height ?? minHeight).toBe(L.segmented.height);
    expect(screen.getByTestId('bar-b').props.hitSlop).toMatchObject({ top: L.segmented.padding, bottom: L.segmented.padding });
    expect(rest).toEqual({ borderRadius: t.radius.capsule, backgroundColor: t.color.selection, padding: L.segmented.padding,
      flexDirection: 'row', alignSelf: 'flex-start' });
    expect(styleOf('bar-b')).toEqual({ minWidth: L.segmented.segmentMinWidth, borderRadius: t.radius.capsule, alignItems: 'center',
      justifyContent: 'center', paddingHorizontal: t.space.s16 });
  });
  test.each([1.35, 2, 3.1])('grows and wraps at text size %s', async scale => {
    await textSize(scale); await bar();
    expect(styleOf('bar')).toMatchObject({ minHeight: L.segmented.height, flexWrap: 'wrap', flexShrink: 1 });
    expect(styleOf('bar').height).toBeUndefined();
    expect(styleOf('bar-b')).toMatchObject({ minHeight: L.frame.minimumTarget, flexShrink: 1 });
  });
  test('that fills the row shares it equally, and at large text wraps by the width of its words', async () => {
    const fill = () => <Segmented items={plates} selected="a" onSelect={() => {}} testID="bar" fill />;
    await textSize(1); await render(fill());
    expect(styleOf('bar')).toMatchObject({ alignSelf: 'stretch' });
    expect(styleOf('bar-b')).toMatchObject({ flex: 1, minWidth: 0 });
    await textSize(2); await screen.rerender(fill());
    expect(styleOf('bar')).toMatchObject({ alignSelf: 'stretch', flexWrap: 'wrap' });
    expect(styleOf('bar-b')).toMatchObject({ flexGrow: 1, flexShrink: 1, minWidth: L.segmented.segmentMinWidth });
    expect(styleOf('bar-b').flex).toBeUndefined(); // an equal share would never wrap
  });
});

test('a long value moves under its label at large text, and stays beside it otherwise', async () => {
  const row = () => <AccountRow label="Email and password" value="someone.with.a.long.name@example.invalid" testID="row" />;
  const inside = () => screen.getByTestId('row').children.length;
  await textSize(1); await render(row());
  expect(inside()).toBe(2);
  await textSize(3.1);
  expect(inside()).toBe(1);
  expect(screen.getByText('someone.with.a.long.name@example.invalid')).toBeTruthy();
});

test('a settings row reads its label, detail and value in the same order at every text size', async () => {
  for (const size of [1, 3.1]) {
    await textSize(size); await render(<AccountRow label="Standing height" detail="Measured by you" value="170.0 cm" onPress={() => {}} />);
    expect(screen.getAllByText(/./).map((node) => node.props.children)).toEqual(['Standing height', 'Measured by you', '170.0 cm']);
    await cleanup();
  }
});


describe('the progress chart', () => {
  const bars = ['11/16', '11/23', '11/30', '12/7', '12/14', '12/21'].map((label, i) => ({ key: label, label, value: 9000 + i, text: `9,00${i}` }));
  const chart = () => render(<PeriodBars bars={bars} summary="Volume." testID="chart" />);
  test('keeps its columns at normal text size', async () => {
    await textSize(1); await chart();
    expect(styleOf('chart')).toEqual({ flexDirection: 'row', alignItems: 'flex-end' });
    expect(screen.getByText('9,005').props.numberOfLines).toBe(1);
  });
  test('does not cut off its numbers and dates at large text', async () => {
    await textSize(2); await chart();
    // Six columns share the page, so each has room for about two large digits.
    expect(L.frame.contentWidth / bars.length).toBeLessThan(2 * '9,005'.length * t.type.meta.fontSize / 2);
    for (const { label, text } of bars) {
      for (const words of [label, text]) expect(screen.getByText(words).props.numberOfLines).toBeUndefined();
    }
    expect(styleOf('chart').flexDirection).not.toBe('row');
    expect(screen.getByRole('image', { name: /^Volume\. 11\/16: 9,000, .*12\/21: 9,005\.$/ })).toBeTruthy();
  });
});

test('the rep table gives each rep its own lines at large text, and keeps its columns otherwise', async () => {
  const review = reviewFromInput(sampleInput('squat', 450, null), { captureMode: 'post_clip', exerciseLabel: 'Back squat' });
  const table = () => render(<MovementReviewView review={review} store={null} />);
  const speed = () => screen.getByTestId('movement-row-1-speed').props.children;
  await textSize(1); await table();
  expect(styleOf('movement-row-1')).toMatchObject({ flexDirection: 'row', alignItems: 'center' });
  expect(screen.getByTestId('movement-row-1').children).toHaveLength(6);
  expect(styleOf('movement-row-1-speed')).toMatchObject({ flex: 1, minWidth: 0 });
  const shown = speed();
  await cleanup(); await textSize(2); await table();
  expect(styleOf('movement-row-1')).toMatchObject({ flexDirection: 'column' });
  // A column would give each number less than a fifth of the page, too little for one large word.
  expect(styleOf('movement-row-1-speed').flex).toBeUndefined();
  expect(speed()).toBe(shown);
  await fireEvent.press(screen.getByTestId('movement-row-2'));
  expect(screen.getByTestId('movement-row-2').props.accessibilityState.selected).toBe(true);
});
