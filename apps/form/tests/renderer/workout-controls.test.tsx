import { describe, expect, jest, test } from '@jest/globals';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import {
  ActionWithRetry, addDays, canStep, collisionsFor, ControlButton, ControlSkinProvider, CueSelector, formatClock, formatNumber,
  formatWeight, groupDigits, heaviestSet, isoFromLabel, ledgerHistory, ledgerSummary, ledgerWithRecent, marginSkin, moveItem,
  nextFreeStart, openMatSkin, parseWeight, ProgressLedger, RescheduleSheet, rescheduleWeek, snapWeight, spokenWeight, stepWeight,
  useReschedule, valueAtIndex, weekdayOf, weeklyVolume, WeightField, WeightWheelSheet, wheelIndex, wheelValues, workoutVolume,
  WorkoutCelebration, type CueOption, type LoggedWorkout, type SaveStatus,
} from '../../src/features/shared/controls';
import { WorkoutControlsGallery } from '../../src/features/shared/controls/WorkoutControlsGallery';

const workout = (date: string, sets: [number, number][], exercise = 'Goblet squat'): LoggedWorkout => ({
  id: `w-${date}`, date, title: 'Full-body strength', minutes: 30, sets: sets.map(([reps, weight]) => ({ exercise, reps, weight })),
});

describe('weight model', () => {
  test('snaps to the unit detent and range so the wheel, ± and typed values agree', () => {
    expect(snapWeight(23.7, 'lb')).toBe(22.5);
    expect(snapWeight(-5, 'lb')).toBe(0);
    expect(snapWeight(999, 'lb')).toBe(400);
    expect(snapWeight(Number.NaN, 'kg')).toBe(0);
    expect(stepWeight(25, 'lb', 5)).toBe(30);
    expect(stepWeight(400, 'lb', 5)).toBe(400);
    expect(canStep(400, 'lb', 5)).toBe(false);
    expect(canStep(0, 'kg', -1)).toBe(false);
    expect(wheelValues('kg')).toHaveLength(401);
    expect(valueAtIndex(wheelIndex(25, 'lb'), 'lb')).toBe(25);
    expect(valueAtIndex(-3, 'lb')).toBe(0);
    // The 20 → 50 lb jump is twelve detents: one flick on the wheel instead of six taps on +5.
    expect(wheelIndex(50, 'lb') - wheelIndex(20, 'lb')).toBe(12);
  });

  test('parses typed weights with friendly reasons and formats without trailing zeros', () => {
    expect(parseWeight('47,5 lb', 'lb')).toEqual({ ok: true, value: 47.5 });
    expect(parseWeight('12 kg', 'kg')).toEqual({ ok: true, value: 12 });
    expect(parseWeight('', 'lb')).toEqual({ ok: false, reason: 'Enter a weight.' });
    expect(parseWeight('heavy', 'lb')).toEqual({ ok: false, reason: 'Use numbers only, like 45 or 47.5.' });
    expect(parseWeight('500', 'lb')).toEqual({ ok: false, reason: 'Use 0–400 lb.' });
    expect(parseWeight('47.3', 'lb')).toEqual({ ok: false, reason: 'Use 2.5 lb steps (for example 47.5).' });
    expect(formatNumber(12.5)).toBe('12.5');
    expect(formatNumber(12)).toBe('12');
    expect(formatWeight(0, 'kg')).toBe('Body weight');
    expect(spokenWeight(1, 'lb')).toBe('1 pound');
    expect(spokenWeight(2.5, 'kg')).toBe('2.5 kilograms');
  });
});

describe('reschedule model', () => {
  test('orders overlaps before same-day items before back-to-back strength days', () => {
    const thursday = collisionsFor(rescheduleWeek, 'strength-fri', 'thu', { kind: 'exact', minutes: 8 * 60 + 15 });
    expect(thursday.map((c) => [c.kind, c.item.id])).toEqual([
      ['overlap', 'physio-thu'], ['sameDay', 'mobility-thu'], ['backToBack', 'strength-wed'],
    ]);
    expect(thursday[0].message).toBe('Overlaps Physio appointment (8:00 AM, 45 min).');
  });

  test('never claims a clash it cannot prove between loose times', () => {
    const saturday = collisionsFor(rescheduleWeek, 'strength-fri', 'sat', { kind: 'period', period: 'evening' });
    expect(saturday).toHaveLength(1);
    expect(saturday[0]).toMatchObject({ kind: 'sameDay', message: 'Long walk is also on Saturday (any time).' });
    expect(collisionsFor(rescheduleWeek, 'missing', 'sat', { kind: 'any' })).toEqual([]);
  });

  test('finds the next free exact start and moves only the chosen item', () => {
    expect(nextFreeStart(rescheduleWeek, 'strength-fri', 'thu', 7 * 60 + 30)).toBe(8 * 60 + 45);
    expect(formatClock(8 * 60 + 45)).toBe('8:45 AM');
    expect(formatClock(0)).toBe('12:00 AM');
    expect(formatClock(12 * 60 + 5)).toBe('12:05 PM');
    const moved = moveItem(rescheduleWeek, 'strength-fri', 'sun', { kind: 'period', period: 'morning' });
    expect(moved.find((item) => item.id === 'strength-fri')).toMatchObject({ day: 'sun', time: { kind: 'period', period: 'morning' } });
    expect(moved.filter((item) => item.id !== 'strength-fri')).toEqual(rescheduleWeek.filter((item) => item.id !== 'strength-fri'));
  });
});

describe('ledger model', () => {
  test('reads short date labels and groups digits without the locale', () => {
    expect(isoFromLabel('Mon, Oct 5', 2026)).toBe('2026-10-05');
    expect(isoFromLabel('Oct 12', 2026)).toBe('2026-10-12');
    expect(isoFromLabel('Someday', 2026)).toBeNull();
    expect(groupDigits(1_234_567)).toBe('1,234,567');
    expect(groupDigits(-1200)).toBe('−1,200');
  });

  test('totals weight per workout, range, month, year and all time', () => {
    const list = [
      workout('2026-10-05', [[10, 12], [10, 12]]),
      workout('2026-09-01', [[8, 20]]),
      workout('2025-12-30', [[10, 10]]),
      workout('2026-10-09', [[10, 100]]),
    ];
    expect(workoutVolume(list[0])).toBe(240);
    const summary = ledgerSummary(list, '4w', '2026-10-07');
    expect(summary).toMatchObject({ workouts: 1, totalVolume: 240, thisMonth: 240, thisYear: 400, allTime: 500 });
    expect(summary.latest).toMatchObject({ date: '2026-10-05', volume: 240 });
    expect(ledgerSummary(list, 'all', '2026-10-07').workouts).toBe(3);
    expect(heaviestSet([workout('2026-10-01', [[8, 20], [10, 20], [12, 15]])])).toMatchObject({ weight: 20, reps: 10 });
  });

  test('buckets weekly volume by calendar week, Monday first, ending with the current week so far', () => {
    expect(weekdayOf('2026-10-05')).toBe(1);
    const weeks = weeklyVolume([workout('2026-10-05', [[10, 10]]), workout('2026-10-04', [[10, 5]]), workout('2026-10-08', [[10, 50]])], 4, '2026-10-07');
    expect(weeks.map((week) => week.start)).toEqual(['2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05']);
    expect(weeks.map((week) => week.volume)).toEqual([0, 0, 50, 100]);
  });

  test('lets a direction own the recent weeks while generated history fills the older ledger', () => {
    const today = '2026-10-07';
    const recent = [workout('2026-10-05', [[10, 12]]), workout('2026-09-28', [[10, 12]])];
    const merged = ledgerWithRecent(today, 'kg', recent);
    const window = merged.filter((w) => w.date >= addDays(today, -27));
    expect(window.map((w) => w.id)).toEqual(['w-2026-10-05', 'w-2026-09-28']);
    expect(merged.length).toBeGreaterThan(100);
    expect(merged.every((w, i) => i === 0 || merged[i - 1].date >= w.date)).toBe(true);
    expect(ledgerWithRecent(today, 'kg', [])).toEqual(ledgerHistory(today, 'kg'));
  });
});

describe('weight field and wheel', () => {
  function Harness({ onChange }: { onChange: (value: number) => void }) {
    const [value, setValue] = useState(25);
    return <WeightField value={value} unit="lb" exercise="Goblet squat" previous={20} testID="wf" onChange={(next) => { setValue(next); onChange(next); }} />;
  }

  test('quick ± steps by the unit quick value and the wheel commits only on Set', async () => {
    const onChange = jest.fn();
    await render(<Harness onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('wf-plus'));
    expect(onChange).toHaveBeenLastCalledWith(30);

    await fireEvent.press(screen.getByTestId('wf-value'));
    expect(screen.getByText('Saved value 30 lb · last time 20 lb')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('wf-wheel-jump-10'));
    await fireEvent.press(screen.getByTestId('wf-wheel-jump-10'));
    expect(screen.getByText('+20 lb from 30 lb · last time 20 lb')).toBeTruthy();
    expect(onChange).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('wf-wheel-set'));
    expect(onChange).toHaveBeenLastCalledWith(50);
  });

  test('typed fallback validates before it reaches the draft, and Cancel keeps the saved value', async () => {
    const onCommit = jest.fn();
    const onClose = jest.fn();
    await render(<WeightWheelSheet visible unit="kg" value={12} onCommit={onCommit} onClose={onClose} testID="ww" />);
    await fireEvent.press(screen.getByTestId('ww-type'));
    await fireEvent.changeText(screen.getByTestId('ww-typed'), '12.3');
    await fireEvent.press(screen.getByTestId('ww-typed-use'));
    expect(screen.getByText('Use 0.5 kg steps (for example 12.5).')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('ww-typed'), '14,5');
    await fireEvent.press(screen.getByTestId('ww-typed-use'));
    expect(screen.getByText('Set 14.5 kg')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ww-cancel'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onCommit).not.toHaveBeenCalled();
  });

  test('at large text on a short window the sheet footer scrolls with the body instead of pinning', async () => {
    // The real module object (not an import namespace copy), so the sheet's own import sees the short window.
    const reactNative = require('react-native') as typeof import('react-native');
    jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 320, height: 568, scale: 2, fontScale: 1 });
    const view = await render(
      <ControlSkinProvider skin={openMatSkin} large>
        <WeightWheelSheet visible unit="kg" value={12} exercise="Goblet squat" onCommit={() => {}} onClose={() => {}} testID="ww" />
      </ControlSkinProvider>,
    );
    const body = screen.getByTestId('ww-body');
    expect(within(body).getByTestId('ww-set')).toBeTruthy();
    expect(within(body).getByText('Goblet squat')).toBeTruthy();

    // Standard text (the renderer's mocked window reports a large font scale, so say so explicitly).
    await view.rerender(
      <ControlSkinProvider skin={openMatSkin} large={false}>
        <WeightWheelSheet visible unit="kg" value={12} exercise="Goblet squat" onCommit={() => {}} onClose={() => {}} testID="ww" />
      </ControlSkinProvider>,
    );
    expect(within(screen.getByTestId('ww-body')).queryByTestId('ww-set')).toBeNull();
    expect(screen.getByTestId('ww-set')).toBeTruthy();
  });
});

describe('reschedule sheet', () => {
  function Harness() {
    const reschedule = useReschedule(rescheduleWeek, 'strength-fri');
    return (
      <View>
        <ControlButton label="Reschedule" onPress={() => reschedule.setOpen(true)} testID="open" />
        <Text testID="where">{`${reschedule.item?.day}`}</Text>
        {reschedule.status}
        <RescheduleSheet visible={reschedule.open} week={reschedule.week} itemId="strength-fri" firstDay="wed"
          onConfirm={reschedule.confirm} onClose={() => reschedule.setOpen(false)} testID="rs" inline />
      </View>
    );
  }

  test('moves the session, previews collisions, then acknowledges Undo in words', async () => {
    await render(<Harness />);
    await fireEvent.press(screen.getByTestId('open'));
    // Opens on the next open day after the session, keeping its time.
    expect(screen.getByText('Move to Sat')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('rs-day-fri'));
    expect(screen.getByText('No change')).toBeTruthy();
    expect(screen.getByTestId('rs-day-tue').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('rs-day-thu'));
    await fireEvent.press(screen.getByTestId('rs-mode-exact'));
    expect(screen.getByText('Move anyway')).toBeTruthy();
    expect(screen.getByText('Overlaps Physio appointment (8:00 AM, 45 min).')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('rs-free'));
    expect(screen.getByText('Move to Thu')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('rs-day-sun'));
    await fireEvent.press(screen.getByTestId('rs-mode-period'));
    await fireEvent.press(screen.getByTestId('rs-period-morning'));
    await fireEvent.press(screen.getByTestId('rs-confirm'));
    expect(screen.queryByTestId('rs')).toBeNull();
    expect(screen.getByTestId('where').props.children).toBe('sun');
    expect(screen.getByText('Moved to Sunday, morning')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('reschedule-undo'));
    expect(screen.getByTestId('where').props.children).toBe('fri');
    expect(screen.getByText('Undone. Back on Friday, evening.')).toBeTruthy();
    expect(screen.queryByTestId('reschedule-undo')).toBeNull();
  });
});

describe('cue selector, retry, celebration and ledger', () => {
  const cues: CueOption[] = [
    { id: 'feet', text: 'Sit between your feet.', why: 'Keeps the knees tracking.' },
    { id: 'chest', text: 'Chest tall.', why: '' },
  ];

  test('Basic shows the primary cue with a disclosure; Advanced lists every cue with its reason', async () => {
    const onChange = jest.fn();
    const view = await render(<CueSelector cues={cues} primaryId="feet" onChange={onChange} testID="cue" />);
    expect(screen.getByText('Primary')).toBeTruthy();
    expect(screen.queryByTestId('cue-chest')).toBeNull();
    await fireEvent.press(screen.getByTestId('cue-toggle'));
    expect(screen.getByText('Keeps the knees tracking.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cue-chest'));
    expect(onChange).toHaveBeenCalledWith('chest');
    expect(screen.queryByTestId('cue-chest')).toBeNull();

    await view.rerender(
      <ControlSkinProvider skin={marginSkin} experience="advanced">
        <CueSelector cues={cues} primaryId="chest" onChange={onChange} testID="cue" />
      </ControlSkinProvider>,
    );
    expect(screen.queryByTestId('cue-toggle')).toBeNull();
    expect(screen.getByTestId('cue-feet')).toBeTruthy();
    expect(screen.getByTestId('cue-chest').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('a failed save keeps the entry on screen and puts Retry beside the action', async () => {
    const onRetry = jest.fn();
    const onPress = jest.fn();
    const view = await render(<ActionWithRetry label="Save set 2" status={'error' as SaveStatus} onPress={onPress} onRetry={onRetry}
      errorTitle="Couldn’t save set 2." keptValue="10 reps × 45 lb" testID="save" />);
    expect(screen.getByText('Your entry is kept: 10 reps × 45 lb. Nothing was lost.')).toBeTruthy();
    expect(screen.getByTestId('save-primary')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('save-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);

    await view.rerender(<ActionWithRetry label="Save set 2" status="saved" onPress={onPress} onRetry={onRetry} savedTitle="Set 2 saved" />);
    expect(screen.queryByTestId('action-retry-retry')).toBeNull();
    expect(screen.getByText('Set 2 saved')).toBeTruthy();
  });

  test('the celebration states the change against last time and offers the matching pair', async () => {
    const onView = jest.fn();
    const onWeek = jest.fn();
    const view = await render(<WorkoutCelebration unit="kg" sets={3} minutes={18} volume={420} previousVolume={360} detail="Wed, Oct 7"
      onViewWorkout={onView} onThisWeek={onWeek} />);
    expect(screen.getByText('Workout saved.')).toBeTruthy();
    expect(screen.getByText('+60 kg vs last time')).toBeTruthy();
    await fireEvent.press(screen.getByText('View workout'));
    await fireEvent.press(screen.getByText('This week'));
    expect(onView).toHaveBeenCalledTimes(1);
    expect(onWeek).toHaveBeenCalledTimes(1);

    await view.rerender(<WorkoutCelebration unit="kg" sets={3} minutes={18} volume={420} previousVolume={420} detail="Wed, Oct 7" />);
    expect(screen.getByText('Same as last time')).toBeTruthy();
  });

  test('the ledger headline follows the range filter', async () => {
    const history = [workout('2026-10-05', [[10, 12]]), workout('2026-06-01', [[10, 20]]), workout('2025-01-10', [[10, 30]])];
    await render(<ProgressLedger today="2026-10-07" unit="kg" history={history} initialRange="4w" testID="ledger" />);
    expect(screen.getByTestId('ledger-total')).toHaveTextContent('120 kg', { exact: true });
    await fireEvent.press(screen.getByTestId('ledger-range-all'));
    expect(screen.getByTestId('ledger-total')).toHaveTextContent('620 kg', { exact: true });
  });

  test('the controls page renders in every direction skin', async () => {
    for (const direction of ['a', 'b', 'c']) {
      const view = await render(<WorkoutControlsGallery direction={direction} />);
      expect(screen.getByTestId('workout-controls-page')).toBeTruthy();
      expect(screen.getByTestId('controls-ledger')).toBeTruthy();
      await view.unmount();
    }
  });
});
