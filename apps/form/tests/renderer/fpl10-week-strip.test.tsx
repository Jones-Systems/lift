import 'react-native-gesture-handler/jestSetup';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Dimensions, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { Schedule, ScheduleDay } from '../../src/api/domain';
import type { CivilDate } from '../../src/features/schedule/dates';
import { ScheduleLandingProvider, type ScheduleLanding } from '../../src/features/schedule/landing';
import { weekStrip } from '../../src/features/schedule/today';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { L, t } from '../../src/features/shared/tokens';
import { WeekStrip, stripGeometry } from '../../src/features/training/WeekStrip';

// Wednesday 9 December 2026 is the schedule's today.
const TODAY = '2026-12-09';
const day = (date: string, planId: string, planName: string, extra: Partial<ScheduleDay> = {}): ScheduleDay =>
  ({ date, planId, planName, status: 'planned', ...extra });
const WEEK: Schedule = {
  revision: 3, derived: false, zone: 'America/New_York', today: TODAY,
  template: [{ weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pb' }, { weekday: 5, planId: 'pc' }], changes: [],
  days: [day('2026-12-07', 'pa', 'Full body A', { status: 'done' }), day(TODAY, 'pb', 'Full body B'), day('2026-12-11', 'pc', 'Upper')],
};
const CELLS = weekStrip(WEEK);
const DATES = CELLS.map(cell => cell.date);

const windowAt = (width: number, fontScale = 1) => ({ width, height: 844, scale: 3, fontScale });
const setWindow = (width: number, fontScale = 1) => { jest.spyOn(Dimensions, 'get').mockReturnValue(windowAt(width, fontScale) as never); };
const flush = async () => { await act(async () => { await new Promise(resolve => setImmediate(resolve)); }); };
const flat = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style) ?? {};
const layout = (width: number, x = 0) => ({ nativeEvent: { layout: { x, y: 0, width, height: L.dayPicker.minHeight } } });

let selection: jest.SpiedFunction<typeof Haptics.selectionAsync>;
beforeEach(() => { setWindow(390); selection = jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined); });
afterEach(() => { jest.restoreAllMocks(); });

function Strip({ onSelect, landing = null, initial = TODAY }: { onSelect?: (date: CivilDate) => void; landing?: ScheduleLanding | null; initial?: CivilDate }) {
  const [selected, setSelected] = useState<CivilDate>(initial);
  return (
    <FoundationProvider reduceMotion scopeKey="s">
      <ScheduleLandingProvider value={landing}>
        <WeekStrip cells={CELLS} selected={selected} onSelect={date => { onSelect?.(date); setSelected(date); }} onToday={() => setSelected(TODAY)} />
      </ScheduleLandingProvider>
    </FoundationProvider>
  );
}

describe('WeekStrip geometry', () => {
  test('seven ≥44 pt cells share a standard phone: the gaps give way before the side padding', () => {
    // 375 − 2×16 = 343 for the cells; 7 × 44 = 308 leaves 35 for six gaps → 5.5 (half-point floor), not the 7 pt default.
    expect(stripGeometry(375, false)).toEqual({ mode: 'fit', pad: t.space.s16, gap: 5.5 });
    expect(stripGeometry(390, false)).toEqual({ mode: 'fit', pad: t.space.s16, gap: L.dayPicker.gap });
    expect(stripGeometry(430, false)).toEqual({ mode: 'fit', pad: t.space.s16, gap: L.dayPicker.gap });
    // Tight padding before giving up the fit.
    expect(stripGeometry(340, false)).toEqual({ mode: 'fit', pad: t.space.s8, gap: 2.5 });
    for (const width of [375, 390, 340]) {
      const { pad, gap } = stripGeometry(width, false);
      expect(2 * pad + 7 * L.dayPicker.targetWidth + 6 * gap).toBeLessThanOrEqual(width);
    }
  });

  test('too narrow for seven touch targets, or Large text: the strip scrolls instead of clipping', () => {
    expect(stripGeometry(320, false).mode).toBe('scroll');
    expect(stripGeometry(390, true).mode).toBe('scroll');
    expect(stripGeometry(Number.NaN, false).mode).toBe('scroll');
  });
});

describe('WeekStrip layout', () => {
  test('a 375 pt phone at Standard text fits all seven cells in one row with no scroller', async () => {
    setWindow(375);
    await render(<Strip />);
    await flush();
    expect(screen.getByTestId('a-week-strip-row')).toBeTruthy();
    expect(screen.queryByTestId('a-week-strip-scroll')).toBeNull();
    expect(flat('a-week-strip-row')).toMatchObject({ gap: 5.5, paddingHorizontal: t.space.s16 });
    for (const date of DATES) expect(flat(`a-week-day-${date}`)).toMatchObject({ flex: 1, minWidth: L.dayPicker.targetWidth });
  });

  test('the measured width wins over the window: a narrow container switches to the scroller with full-size cells', async () => {
    await render(<Strip />);
    await flush();
    expect(screen.getByTestId('a-week-strip-row')).toBeTruthy();
    await act(async () => { fireEvent(screen.getByTestId('a-week-strip'), 'layout', layout(320)); });
    expect(screen.getByTestId('a-week-strip-scroll')).toBeTruthy();
    expect(screen.queryByTestId('a-week-strip-row')).toBeNull();
    for (const date of DATES) expect(flat(`a-week-day-${date}`)).toMatchObject({ width: L.dayPicker.targetWidth });
  });

  test('Large text scrolls with cells that grow with their text, never narrower than a touch target', async () => {
    setWindow(390, 2);
    await render(<Strip />);
    await flush();
    expect(screen.getByTestId('a-week-strip-scroll')).toBeTruthy();
    for (const date of DATES) expect(flat(`a-week-day-${date}`)).toMatchObject({ minWidth: L.dayPicker.targetWidth });
  });

  test('the header keeps one height: the Today pill appears in a reserved slot, so nothing under the sticky strip moves', async () => {
    await render(<Strip />);
    await flush();
    const header = () => flat('a-week-strip-header');
    const before = header();
    expect(before).toMatchObject({ minHeight: L.dayPicker.targetWidth });
    expect(flat('a-week-strip-slot')).toMatchObject({ minHeight: L.dayPicker.targetWidth, minWidth: L.dayPicker.targetWidth });
    expect(screen.getByTestId('a-week-strip-range').props.children).toBe('Dec 7–13');
    expect(screen.queryByTestId('a-week-today')).toBeNull();
    await fireEvent.press(screen.getByTestId('a-week-day-2026-12-11'));
    await flush();
    expect(screen.getByTestId('a-week-today')).toBeTruthy();
    expect(header()).toEqual(before);
    expect(flat('a-week-today')).toMatchObject({ minHeight: L.dayPicker.targetWidth, minWidth: L.dayPicker.targetWidth });
    await fireEvent.press(screen.getByTestId('a-week-today'));
    await flush();
    expect(screen.queryByTestId('a-week-today')).toBeNull();
    expect(header()).toEqual(before);
  });
});

describe('WeekStrip selection', () => {
  test('one selection haptic per change of day; pressing the day already shown does nothing', async () => {
    const onSelect = jest.fn();
    await render(<Strip onSelect={onSelect} />);
    await flush();
    await fireEvent.press(screen.getByTestId(`a-week-day-${TODAY}`));
    await flush();
    expect(onSelect).not.toHaveBeenCalled();
    expect(selection).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('a-week-day-2026-12-11'));
    await flush();
    expect(onSelect).toHaveBeenCalledWith('2026-12-11');
    expect(selection).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('a-week-day-2026-12-11'));
    await flush();
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(selection).toHaveBeenCalledTimes(1);
  });

  test('the selected day draws its own fill until measured, then hands it to the one sliding pill', async () => {
    await render(<Strip />);
    await flush();
    expect(flat(`a-week-day-${TODAY}`)).toMatchObject({ backgroundColor: t.color.selection });
    expect(screen.getByTestId(`a-week-day-${TODAY}`).props.accessibilityState).toMatchObject({ selected: true });
    await act(async () => { fireEvent(screen.getByTestId(`a-week-day-${TODAY}`), 'layout', layout(48, 120)); });
    await flush();
    expect(flat(`a-week-day-${TODAY}`).backgroundColor).toBeUndefined();
    expect(flat('a-week-strip-pill')).toMatchObject({ position: 'absolute', backgroundColor: t.color.selection });
    // A day that has not been measured yet falls back to its own fill again.
    await fireEvent.press(screen.getByTestId('a-week-day-2026-12-12'));
    await flush();
    expect(flat('a-week-day-2026-12-12')).toMatchObject({ backgroundColor: t.color.selection });
  });

  test('a move being sent marks the day it lands on, in the cell and its spoken label', async () => {
    const landing: ScheduleLanding = { fromDate: '2026-12-11', toDate: '2026-12-10', planName: 'Upper', today: TODAY };
    await render(<Strip landing={landing} />);
    await flush();
    expect(screen.getByTestId('a-week-landing-2026-12-10')).toBeTruthy();
    expect(screen.getByTestId('a-week-day-2026-12-10').props.accessibilityLabel).toBe('Thursday, December 10, rest day, moving here');
    expect(screen.getByTestId('a-week-day-2026-12-11').props.accessibilityLabel).toBe('Friday, December 11, Upper, planned');
    expect(screen.queryByTestId('a-week-landing-2026-12-11')).toBeNull();
  });
});
