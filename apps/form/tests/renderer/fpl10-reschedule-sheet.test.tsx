import 'react-native-gesture-handler/jestSetup';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Dimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Schedule, ScheduleChange, ScheduleChangeInput, ScheduleDay } from '../../src/api/domain';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { createScheduleController, type ScheduleController } from '../../src/features/schedule/controller';
import { RescheduleSheet } from '../../src/features/schedule/RescheduleSheet';
import { TimeField, stepQuarter } from '../../src/features/schedule/TimeField';

const TODAY = '2026-12-09';
const NAMES: Record<string, string> = { pa: 'Full body A', pb: 'Full body B', pc: 'Upper' };
const day = (date: string, planId: string, extra: Partial<ScheduleDay> = {}): ScheduleDay => ({ date, planId, planName: NAMES[planId], status: 'planned', ...extra });
const baseWeek = (): Schedule => ({ revision: 3, derived: false, zone: 'America/New_York', today: TODAY,
  template: [{ weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pb', time: { kind: 'evening' } }, { weekday: 5, planId: 'pc' }], changes: [],
  days: [day('2026-12-07', 'pa', { status: 'done' }), day(TODAY, 'pb', { time: { kind: 'evening' } }), day('2026-12-11', 'pc'),
    day('2026-12-14', 'pa'), day('2026-12-16', 'pb', { time: { kind: 'evening' } }), day('2026-12-18', 'pc')] });
const SOURCE = baseWeek().days[1];
const fail = (status: number, code: string, effectUnknown = false) => Object.assign(new Error(code), { status, code, effectUnknown });

function makeController(changeResult?: (change: ScheduleChangeInput) => Promise<unknown>) {
  const week = baseWeek();
  const sent: ScheduleChangeInput[] = [];
  const resources = {
    schedule: async () => JSON.parse(JSON.stringify(week)) as Schedule,
    changeSchedule: async (_current: unknown, change: ScheduleChangeInput) => {
      sent.push(change);
      if (changeResult) return changeResult(change);
      return { revision: week.revision + 1, change: { id: 'ch1', createdAt: '2026-12-09T12:00:00.000Z', ...change } as ScheduleChange };
    },
    saveScheduleTemplate: async (_current: unknown, template: unknown) => ({ revision: week.revision + 1, zone: week.zone, template }),
    undoScheduleChange: async () => ({ revision: week.revision + 2, removed: {} }),
  };
  let keys = 0;
  const controller = createScheduleController({ resources: resources as never, isCurrent: () => true, onUnauthenticated: () => undefined,
    newKey: () => `key-${++keys}`, zone: () => week.zone, today: () => TODAY });
  return { controller, sent };
}
const handlers = () => ({ onClose: jest.fn(), onAcknowledged: jest.fn(), onUnconfirmed: jest.fn(), onOpenWeekly: jest.fn(), onDismissed: jest.fn(), onOpenWeek: jest.fn() });
const flush = async () => { await act(async () => { await new Promise(resolve => setImmediate(resolve)); }); };
const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await flush(); };

async function open(controller: ScheduleController, h = handlers(), reduceMotion = true) {
  await controller.refresh();
  await render(<FoundationProvider reduceMotion={reduceMotion} scopeKey="s"><RescheduleSheet controller={controller} source={SOURCE} {...h} /></FoundationProvider>);
  await flush();
  return h;
}

beforeEach(() => { jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 } as never); });
afterEach(() => { jest.restoreAllMocks(); });

describe('TimeField: quarter hours carry like a clock', () => {
  test('stepQuarter carries into the hour, AM/PM and across midnight, and snaps an off-grid minute first', () => {
    expect(stepQuarter('06:45', 1)).toBe('07:00');
    expect(stepQuarter('07:00', -1)).toBe('06:45');
    expect(stepQuarter('11:45', 1)).toBe('12:00');
    expect(stepQuarter('12:00', -1)).toBe('11:45');
    expect(stepQuarter('23:45', 1)).toBe('00:00');
    expect(stepQuarter('00:00', -1)).toBe('23:45');
    expect(stepQuarter('06:35', 1)).toBe('06:45');
    expect(stepQuarter('06:35', -1)).toBe('06:30');
    expect(stepQuarter('06:15', 1)).toBe('06:30');
  });

  function Field({ initial, seen }: { initial: string; seen: string[] }) {
    const [value, setValue] = useState(initial);
    return <FoundationProvider reduceMotion scopeKey="s"><TimeField value={value} onChange={next => { seen.push(next); setValue(next); }} /></FoundationProvider>;
  }
  const pm = () => screen.getByTestId('a-reschedule-exact-field-period-pm').props.accessibilityState;

  test(':45 + 15 min is the next hour at :00, and :00 − 15 min is the hour before at :45', async () => {
    const seen: string[] = [];
    await render(<Field initial="18:45" seen={seen} />);
    expect(screen.getByLabelText('Hour, 6')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Increase Minute'));
    expect(screen.getByLabelText('Hour, 7')).toBeTruthy();
    expect(screen.getByLabelText('Minute, 00')).toBeTruthy();
    expect(pm()).toMatchObject({ checked: true });
    await fireEvent.press(screen.getByLabelText('Decrease Minute'));
    expect(screen.getByLabelText('Hour, 6')).toBeTruthy();
    expect(screen.getByLabelText('Minute, 45')).toBeTruthy();
    expect(seen).toEqual(['19:00', '18:45']);
  });

  test('11:45 AM + 15 min is 12:00 PM (noon), and 12:00 AM − 15 min is 11:45 PM', async () => {
    const seen: string[] = [];
    const view = await render(<Field initial="11:45" seen={seen} />);
    await fireEvent.press(screen.getByLabelText('Increase Minute'));
    expect(screen.getByLabelText('Hour, 12')).toBeTruthy();
    expect(screen.getByLabelText('Minute, 00')).toBeTruthy();
    expect(pm()).toMatchObject({ checked: true });
    await view.rerender(<Field key="midnight" initial="00:00" seen={seen} />);
    await fireEvent.press(screen.getByLabelText('Decrease Minute'));
    expect(screen.getByLabelText('Hour, 11')).toBeTruthy();
    expect(screen.getByLabelText('Minute, 45')).toBeTruthy();
    expect(pm()).toMatchObject({ checked: true });
    expect(seen).toEqual(['12:00', '23:45']);
  });

  test('the hour stepper still wraps 12 ⇄ 1 without touching the minute or AM/PM', async () => {
    const seen: string[] = [];
    await render(<Field initial="12:30" seen={seen} />);
    await fireEvent.press(screen.getByLabelText('Increase Hour'));
    expect(screen.getByLabelText('Hour, 1')).toBeTruthy();
    expect(screen.getByLabelText('Minute, 30')).toBeTruthy();
    expect(seen).toEqual(['13:30']);
  });
});

describe('Reschedule sheet: edit ⇄ review', () => {
  test.each([true, false])('the review slides in inside the step container and Back returns the edit body there (Reduce Motion %s)', async reduce => {
    const { controller } = makeController();
    await open(controller, handlers(), reduce);
    const step = () => screen.getByTestId('a-reschedule-step');
    expect(within(step()).getByText('Day')).toBeTruthy();
    await tap('a-reschedule-day-2026-12-11');
    await tap('a-reschedule-primary');
    expect(within(step()).getByTestId('a-reschedule-review')).toBeTruthy();
    expect(within(step()).queryByText('Day')).toBeNull();
    expect(step().props.style).toBeTruthy();
    await tap('a-reschedule-back');
    expect(within(step()).queryByTestId('a-reschedule-review')).toBeNull();
    expect(within(step()).getByText('Day')).toBeTruthy();
  });

  test('swap and shift are radio cards: one selection tick per change, then the comparison and the Undo promise appear', async () => {
    const selection = jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
    const { controller } = makeController();
    await open(controller);
    await tap('a-reschedule-day-2026-12-11');
    selection.mockClear();
    await tap('a-reschedule-primary');
    const swap = () => screen.getByTestId('a-reschedule-choice-swap');
    expect(swap().props.accessibilityRole).toBe('radio');
    expect(swap().props.accessibilityLabel).toBe('Swap days. Upper moves to Wed, Dec 9.');
    expect(swap().props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.queryByTestId('a-reschedule-undo-hint')).toBeNull();
    await tap('a-reschedule-choice-swap');
    expect(swap().props.accessibilityState).toMatchObject({ checked: true });
    expect(selection).toHaveBeenCalledTimes(1);
    await tap('a-reschedule-choice-swap');
    expect(selection).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('a-reschedule-compare')).toBeTruthy();
    expect(screen.getByText('You can undo this right after it’s saved.')).toBeTruthy();
    await tap('a-reschedule-choice-shift');
    expect(selection).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('a-reschedule-choice-shift').props.accessibilityState).toMatchObject({ checked: true });
    expect(swap().props.accessibilityState).toMatchObject({ checked: false });
  });

  test('a resolution that is saving keeps the review on screen, busy, with its cards and Back held', async () => {
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const { controller, sent } = makeController(async change => {
      await gate;
      return { revision: 4, change: { id: 'ch1', createdAt: 'x', ...change } };
    });
    const h = await open(controller);
    await tap('a-reschedule-day-2026-12-11');
    await tap('a-reschedule-primary');
    await tap('a-reschedule-choice-swap');
    await tap('a-reschedule-confirm');
    expect(sent).toEqual([{ kind: 'move', fromDate: TODAY, toDate: '2026-12-11', onConflict: 'swap' }]);
    expect(screen.getByTestId('a-reschedule-review')).toBeTruthy();
    expect(screen.getByTestId('a-reschedule-confirm').props.accessibilityState).toMatchObject({ busy: true });
    expect(screen.getByTestId('a-reschedule-back').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByTestId('a-reschedule-choice-shift').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.queryByTestId('a-reschedule-primary')).toBeNull();
    await act(async () => { release(); await new Promise(resolve => setImmediate(resolve)); });
    expect(h.onAcknowledged).toHaveBeenCalledTimes(1);
    expect(h.onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Reschedule sheet: a server without time-of-day changes', () => {
  test('a refused time change says times can’t change yet; Keep current time puts the draft back with nothing to send', async () => {
    const { controller, sent } = makeController(async () => { throw fail(422, 'invalid_request'); });
    await open(controller);
    await tap('a-reschedule-time-morning');
    await tap('a-reschedule-primary');
    expect(sent).toEqual([{ kind: 'time', fromDate: TODAY, time: { kind: 'morning' } }]);
    expect(screen.getByText('Session times can’t be changed yet. Keep the current time and try again.')).toBeTruthy();
    expect(screen.getByTestId('a-reschedule-notice')).toBeTruthy();
    await tap('a-reschedule-keep-time');
    expect(screen.queryByTestId('a-reschedule-notice')).toBeNull();
    expect(screen.getByTestId('a-reschedule-time-evening').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByText('Nothing to change yet')).toBeTruthy();
    expect(screen.getByTestId('a-reschedule-primary').props.accessibilityState).toMatchObject({ disabled: true });
  });

  test('a refused timed move keeps the new day: after Keep current time the move goes without a time', async () => {
    let attempts = 0;
    const { controller, sent } = makeController(async change => {
      attempts += 1;
      if (attempts === 1) throw fail(400, 'invalid_request');
      return { revision: 4, change: { id: 'ch2', createdAt: 'x', ...change } };
    });
    const h = await open(controller);
    await tap('a-reschedule-day-2026-12-10');
    await tap('a-reschedule-time-morning');
    await tap('a-reschedule-primary');
    expect(screen.getByTestId('a-reschedule-keep-time')).toBeTruthy();
    await tap('a-reschedule-keep-time');
    expect(screen.getByText('Move to Thu')).toBeTruthy();
    await tap('a-reschedule-primary');
    expect(sent[1]).toEqual({ kind: 'move', fromDate: TODAY, toDate: '2026-12-10' });
    expect(h.onAcknowledged).toHaveBeenCalledTimes(1);
  });
});
