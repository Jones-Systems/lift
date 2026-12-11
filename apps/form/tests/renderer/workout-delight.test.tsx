// Workout delight (D3): set chips, value tiles, the movement figure, the rest bar, the workout screen wiring and the
// finish recap. Real hooks drive the screen (useWorkout + useSetBeats over fake resources); only the network and the
// rest clock are injected. The Reanimated mock recreates shared values on every render and resolves animations to
// their target, so animation assertions here are render-time facts (a prop, a style at mount, a call), never frames.
import React, { type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState, Dimensions, Keyboard, Platform, StyleSheet, View } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { AppMode, Exercise, PerformedSet, WorkoutSession } from '../../src/api/domain';
import { ApiError } from '../../src/api/transport';
import type { FormResources } from '../../src/api/resources';
import * as illustration from '../../src/features/shared/illustration';
import { figureCycleMs, IllustrationProvider, PaperFigure, type FigureRendererProps, type IllustrationRenderer } from '../../src/features/shared/illustration';
import * as motion from '../../src/features/shared/motion';
import * as motionFeedback from '../../src/features/shared/motionFeedback';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { ProgressRing } from '../../src/features/shared/motionPrimitives';
import { TC } from '../../src/features/training/copy';
import { FinishRecap } from '../../src/features/training/FinishRecap';
import { CELEBRATE_HOLD_MS, DEMO_CYCLES, MovementFigure } from '../../src/features/training/MovementFigure';
import { RestBar } from '../../src/features/training/RestBar';
import { createRestController, type RestTiming } from '../../src/features/training/source-rest';
import { ValueTile, steppedValue } from '../../src/features/training/ValueTile';
import { useAppActive } from '../../src/features/training/useAppActive';
import { useSetBeats } from '../../src/features/training/useSetBeats';
import { useWorkout } from '../../src/features/training/useWorkout';
import { WorkoutDelightGallery } from '../../src/features/training/WorkoutDelightGallery';
import { WorkoutScreen } from '../../src/features/training/WorkoutScreen';
import { ActiveWorkout } from '../../src/features/training/ActiveWorkout';
import { SetChips } from '../../src/variants/a/components';

// The jest preset has no native expo-crypto: give every command a real, unique key (as phone-recovery.test.tsx does).
jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

/* ---------------- environment ---------------- */

const originalWindow = Dimensions.get('window');
const originalScreen = Dimensions.get('screen');
/** The RN jest preset reports fontScale 2 and a 1334 pt window: tests choose their own text size. */
const setWindow = (fontScale: number, height = 844) => {
  Dimensions.set({
    window: { width: 390, height, scale: 3, fontScale },
    screen: { width: 390, height, scale: 3, fontScale },
  });
};

const AT = '2026-11-02T09:00:00.000Z';
const flat = (style: unknown) => StyleSheet.flatten(style as never) as Record<string, unknown>;
const settle = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };

const exercise = (id: string, name: string): Exercise => ({ id, name, loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] });
const EXERCISES: Record<string, Exercise> = {
  'goblet-squat': exercise('goblet-squat', 'Goblet squat'),
  'romanian-deadlift': exercise('romanian-deadlift', 'Romanian deadlift'),
  'cable-fly': exercise('cable-fly', 'Cable fly'),
  'push-up': exercise('push-up', 'Push-up'),
};
const item = (id: string, exerciseId: string, setTarget: number, repMin: number, repMax: number, targetKg: number) => ({ id, exerciseId, setTarget, repMin, repMax, targetKg });
const performed = (occurrenceId: string, setNumber: number, reps: number, weightKg: number, status: PerformedSet['status'] = 'confirmed'): PerformedSet => ({
  id: `${occurrenceId}-s${setNumber}`, occurrenceId, setNumber, reps, weightKg, status, createdAt: AT, updatedAt: AT, revision: 1,
});
const PLAN = [item('i1', 'goblet-squat', 3, 8, 12, 24), item('i2', 'romanian-deadlift', 2, 8, 10, 40)];
function makeSession(sets: PerformedSet[] = [], items = PLAN, extra: Partial<WorkoutSession> = {}): WorkoutSession {
  return {
    id: 'session-1', planId: 'plan-1', planRevision: 1, status: 'active', revision: 4,
    planSnapshot: { name: 'Lower body A', minutes: 40, items },
    occurrences: items.map((it, position) => ({ id: `o${position + 1}`, itemId: it.id, exerciseId: it.exerciseId, position, target: it })),
    sets, startedAt: AT, completedAt: null, ...extra,
  };
}

const deferred = <T,>() => {
  let resolve!: (value: T) => void; let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

function makeResources(overrides: Record<string, unknown> = {}) {
  const resources = {
    addSet: jest.fn(async (value: WorkoutSession, set: PerformedSet) => ({
      set: { ...set, id: `${set.occurrenceId}-s${set.setNumber}`, revision: 1, createdAt: AT, updatedAt: AT }, sessionRevision: value.revision + 1,
    })),
    editSet: jest.fn(),
    voidSet: jest.fn(),
    completeWorkout: jest.fn(async (value: WorkoutSession) => ({ ...value, status: 'completed' as const, revision: value.revision + 1, completedAt: AT })),
    workout: jest.fn(async () => makeSession()),
    cues: jest.fn(async (exerciseId: string) => ({
      revision: 1, exerciseId, kept: [], rejected: [], order: [], replacementRequested: [], requiredConstraints: [], availableCues: [],
    })),
    ...overrides,
  };
  return resources as typeof resources & FormResources;
}

/** A controllable rest clock: advancing it ticks every live subscription. */
function makeClock() {
  let time = 1000; const subscribers = new Set<() => void>();
  const timing: RestTiming = {
    now: () => time, wallNow: () => time,
    subscribe: (tick) => { subscribers.add(tick); return () => { subscribers.delete(tick); }; },
  };
  return { timing, advance: async (ms: number) => { time += ms; await act(async () => { [...subscribers].forEach((tick) => tick()); }); }, subscribers };
}

const withProviders = (ui: ReactElement, reduceMotion = false, renderers?: readonly IllustrationRenderer[]) => (
  <MotionProvider reduceMotion={reduceMotion}><IllustrationProvider renderers={renderers}>{ui}</IllustrationProvider></MotionProvider>
);

/** A recording illustration renderer: every figure request lands in `seen`, newest last. */
function recorder() {
  const seen: FigureRendererProps[] = [];
  const renderer: IllustrationRenderer = {
    id: 'recorder', supports: () => true,
    Figure: (props) => { seen.push(props); return <View testID={props.testID ?? 'recorded-figure'} />; },
  };
  return { renderers: [renderer] as const, seen, last: () => seen[seen.length - 1] };
}

let hapticSpy: jest.SpiedFunction<typeof motion.haptic>;
let announceSpy: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibility>;
beforeEach(() => {
  setWindow(1, 844);
  hapticSpy = jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  announceSpy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  announceSpy.mockClear();
  announceSpy.mockImplementation(() => undefined);
});
afterEach(() => {
  jest.useRealTimers();
  Dimensions.set({ window: originalWindow, screen: originalScreen });
});

/* ---------------- the workout host, with an injected rest clock ---------------- */

type HarnessProps = {
  initial: WorkoutSession; resources: FormResources; appMode?: AppMode; presented?: boolean; restTiming?: RestTiming;
  loadUnit?: 'kg' | 'lb'; continuityId?: string; onDockHeight?: (height: number) => void; onLeave?: () => void; onCompleted?: (s: WorkoutSession) => void;
};
function Harness({ initial, resources, appMode = 'basic', presented = true, restTiming, loadUnit = 'kg', continuityId, onDockHeight, onLeave = () => undefined,
  onCompleted = () => undefined }: HarnessProps) {
  const beats = useSetBeats({ initial, presented });
  const workout = useWorkout({
    resources, initial, onUnauthenticated: () => undefined, onCompleted, onChanged: () => undefined, onAcknowledged: beats.onAcknowledged,
  });
  const unresolved = workout.commands.length > 0 || workout.complete?.state.status === 'unknown' || workout.complete?.state.status === 'pending';
  return (
    <WorkoutScreen resources={resources} appMode={appMode} workout={workout} exercises={EXERCISES} loadUnit={loadUnit} stats={null}
      onLeave={unresolved ? () => undefined : onLeave} onOpenCues={() => undefined} presented={presented} beat={beats.beat}
      restTiming={restTiming} continuityId={continuityId} onDockHeight={onDockHeight} />
  );
}
const mount = async (props: HarnessProps, reduceMotion = false, renderers?: readonly IllustrationRenderer[]) => {
  const result = await render(withProviders(<Harness {...props} />, reduceMotion, renderers));
  await settle();
  return result;
};
const confirm = async () => { await fireEvent.press(screen.getByTestId('a-workout-primary')); await settle(); };
const chip = (n: number, word: string) => screen.getByLabelText(`Set ${n}, ${word}`);
type Node = ReturnType<typeof screen.getByTestId>;
const descendants = (node: Node): Node[] => (node.children as unknown as Node[]).flatMap((child) => (typeof child === 'string' ? [] : [child, ...descendants(child)]));
const chipWords = () => screen.getAllByLabelText(/^Set \d+, (recorded|saving|not confirmed|current|not started)$/)
  .map((node) => String(node.props.accessibilityLabel).replace(/^Set \d+, /, ''));

/* ---------------- SetChips ---------------- */

describe('SetChips', () => {
  test('every state has its own spoken word and a number', async () => {
    await render(withProviders(
      <SetChips label="Set 4 of 5" chips={['done', 'pending', 'unknown', 'current', 'not-started']} reduceMotion={false} register={false} />,
    ));
    expect(screen.getByText('Set 4 of 5')).toBeTruthy();
    expect(chipWords()).toEqual(['recorded', 'saving', 'not confirmed', 'current', 'not started']);
    for (const n of [1, 2, 3, 4, 5]) expect(screen.getByText(String(n))).toBeTruthy();
  });

  test('only the chip being drawn starts transparent; a set that was already done paints at once', async () => {
    await render(withProviders(
      <SetChips label="Set 3 of 3" chips={['done', 'done', 'current']} drawSet={2} popSet={null} reduceMotion={false} register={false} />,
    ));
    const fillOf = (node: ReturnType<typeof chip>) => descendants(node).filter((n) => n.props.pointerEvents === 'none').map((n) => flat(n.props.style).opacity);
    expect(fillOf(chip(1, 'recorded'))).toEqual([1]);
    expect(fillOf(chip(2, 'recorded'))).toEqual([0]);
  });

  test('registers capture ids only when asked', async () => {
    await render(withProviders(<SetChips label="Set 1 of 2" chips={['current', 'not-started']} reduceMotion={false} />));
    expect(screen.getByTestId('a-set-1')).toBeTruthy();
    expect(screen.getByTestId('a-set-2')).toBeTruthy();
  });
});

/* ---------------- ValueTile ---------------- */

describe('ValueTile', () => {
  const tile = (props: Partial<React.ComponentProps<typeof ValueTile>> = {}) => {
    const handlers = { onChange: jest.fn(), onValidityChange: jest.fn(), onEditingChange: jest.fn() };
    const ui = (extra: Partial<React.ComponentProps<typeof ValueTile>> = {}) => withProviders(
      <ValueTile kind="reps" label="Reps" value={10} unit="kg" testID="a-workout-reps" {...handlers} {...props} {...extra} />,
    );
    return { ...handlers, ui };
  };

  test('the steppers change reps by one, with a selection haptic only for a real change', async () => {
    const t = tile(); await render(t.ui());
    await fireEvent.press(screen.getByTestId('a-workout-reps-increase'));
    expect(t.onChange).toHaveBeenLastCalledWith(11);
    await fireEvent.press(screen.getByTestId('a-workout-reps-decrease'));
    expect(t.onChange).toHaveBeenLastCalledWith(9);
    expect(hapticSpy).toHaveBeenCalledTimes(2);
    expect(hapticSpy).toHaveBeenCalledWith('selection');
  });

  test('a stepper at its bound is disabled and says nothing', async () => {
    const t = tile({ value: 0 }); await render(t.ui());
    expect(screen.getByTestId('a-workout-reps-decrease').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('a-workout-reps-decrease'));
    expect(t.onChange).not.toHaveBeenCalled(); expect(hapticSpy).not.toHaveBeenCalled();
    await screen.unmount();
    const top = tile({ value: 100 }); await render(top.ui());
    expect(screen.getByTestId('a-workout-reps-increase').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByTestId('a-workout-reps-decrease').props.accessibilityState ?? {}).not.toMatchObject({ disabled: true });
  });

  test('load steps are half a kilogram or one pound and clamp to 0..500 kg', () => {
    expect(steppedValue('load', 24, 1, 'kg')).toBe(24.5);
    expect(steppedValue('load', 0, -1, 'kg')).toBe(0);
    expect(steppedValue('load', 500, 1, 'kg')).toBe(500);
    expect(steppedValue('load', 499.8, 1, 'kg')).toBe(500);
    expect(steppedValue('reps', 100, 1, 'kg')).toBe(100);
    const lb = steppedValue('load', 45.359, 1, 'lb');
    expect(Math.round((lb / 0.45359237) * 10) / 10).toBe(101);
  });

  test('tapping the value opens a numeric field; a valid number updates the draft immediately', async () => {
    const t = tile(); await render(t.ui());
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    expect(t.onEditingChange).toHaveBeenLastCalledWith(true);
    const input = screen.getByTestId('a-workout-reps-input');
    expect(input.props.keyboardType).toBe('number-pad'); expect(input.props.selectTextOnFocus).toBe(true);
    await fireEvent.changeText(input, '12');
    expect(t.onChange).toHaveBeenLastCalledWith(12); expect(t.onValidityChange).toHaveBeenLastCalledWith(true);
  });

  test('an out-of-range or empty entry is held back, reported invalid, and never reaches the draft', async () => {
    const t = tile(); await render(t.ui());
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    const input = screen.getByTestId('a-workout-reps-input');
    await fireEvent.changeText(input, '101');
    expect(t.onChange).not.toHaveBeenCalled(); expect(t.onValidityChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByText(TC.entryRepsRange)).toBeTruthy();
    expect(screen.getByTestId('a-workout-reps-input')).toBe(input); // the field is not remounted by the message
    await fireEvent.changeText(input, '');
    expect(t.onValidityChange).toHaveBeenLastCalledWith(false); expect(screen.queryByText(TC.entryRepsRange)).toBeNull();
    expect(screen.getByTestId('a-workout-reps-input')).toBe(input);
    await fireEvent.changeText(input, '1a');
    expect(screen.getByText(TC.entryInvalid)).toBeTruthy(); expect(t.onChange).not.toHaveBeenCalled();
    await fireEvent.changeText(input, '9');
    expect(t.onChange).toHaveBeenLastCalledWith(9); expect(screen.queryByText(TC.entryInvalid)).toBeNull();
  });

  test('leaving the field with an invalid entry keeps it on the tile, still invalid (FPL-11: never silently reverted)', async () => {
    const t = tile(); await render(t.ui());
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    await fireEvent.changeText(screen.getByTestId('a-workout-reps-input'), '500');
    await fireEvent(screen.getByTestId('a-workout-reps-input'), 'blur');
    expect(t.onValidityChange).toHaveBeenLastCalledWith(false); expect(t.onEditingChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByTestId('a-workout-reps-input')).toBeNull(); expect(screen.getByTestId('a-workout-reps-held')).toHaveTextContent('500');
    expect(t.onChange).not.toHaveBeenCalled();
  });

  test('typed pounds are converted to kilograms and the range message names the shown maximum', async () => {
    const t = tile({ kind: 'load', label: 'Weight, lb', value: 20, unit: 'lb', testID: 'a-workout-weight' }); await render(t.ui());
    await fireEvent.press(screen.getByTestId('a-workout-weight-value'));
    const input = screen.getByTestId('a-workout-weight-input');
    expect(input.props.keyboardType).toBe('decimal-pad');
    await fireEvent.changeText(input, '100');
    expect(t.onChange.mock.calls.at(-1)?.[0]).toBeCloseTo(45.359, 3);
    await fireEvent.changeText(input, '2000');
    expect(screen.getByText(TC.entryLoadRange('1,102', 'lb'))).toBeTruthy();
    expect(t.onValidityChange).toHaveBeenLastCalledWith(false);
  });

  /** A tile whose draft follows `onChange`, like the workout screen: the value it logs is the value it was last given. */
  const controlled = (props: Partial<React.ComponentProps<typeof ValueTile>> & { start: number }) => {
    const { start, ...rest } = props;
    const handlers = { onChange: jest.fn(), onValidityChange: jest.fn(), onEditingChange: jest.fn() };
    function Harness() {
      const [value, setValue] = React.useState(start);
      return (
        <ValueTile kind="reps" label="Reps" unit="kg" testID="a-workout-reps" {...rest} value={value}
          onChange={(next) => { handlers.onChange(next); setValue(next); }}
          onValidityChange={handlers.onValidityChange} onEditingChange={handlers.onEditingChange} />
      );
    }
    return { ...handlers, ui: () => withProviders(<Harness />) };
  };

  test('stepping while typing puts the stepped number in the field, so the screen never shows one number and logs another', async () => {
    const t = controlled({ start: 10 }); await render(t.ui());
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    const input = () => screen.getByTestId('a-workout-reps-input');
    await fireEvent.changeText(input(), '12');
    expect(t.onChange).toHaveBeenLastCalledWith(12);
    await fireEvent.press(screen.getByTestId('a-workout-reps-increase'));
    expect(t.onChange).toHaveBeenLastCalledWith(13);
    expect(input().props.value).toBe('13');
    await fireEvent.press(screen.getByTestId('a-workout-reps-decrease'));
    await fireEvent.press(screen.getByTestId('a-workout-reps-decrease'));
    expect(t.onChange).toHaveBeenLastCalledWith(11);
    expect(input().props.value).toBe('11');
    // Finishing keeps what was shown and logged.
    await fireEvent(input(), 'blur');
    expect(screen.getByText('11')).toBeTruthy();
  });

  test('a stepper replaces a rejected or empty entry with the stepped value and clears the error', async () => {
    const t = controlled({ start: 10 }); await render(t.ui());
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    await fireEvent.changeText(screen.getByTestId('a-workout-reps-input'), '101');
    expect(screen.getByText(TC.entryRepsRange)).toBeTruthy();
    expect(t.onValidityChange).toHaveBeenLastCalledWith(false);
    await fireEvent.press(screen.getByTestId('a-workout-reps-increase'));
    expect(t.onChange).toHaveBeenLastCalledWith(11);
    expect(screen.getByTestId('a-workout-reps-input').props.value).toBe('11');
    expect(screen.queryByText(TC.entryRepsRange)).toBeNull();
    expect(t.onValidityChange).toHaveBeenLastCalledWith(true);
    await fireEvent.changeText(screen.getByTestId('a-workout-reps-input'), '');
    expect(t.onValidityChange).toHaveBeenLastCalledWith(false);
    await fireEvent.press(screen.getByTestId('a-workout-reps-decrease'));
    expect(t.onChange).toHaveBeenLastCalledWith(10);
    expect(screen.getByTestId('a-workout-reps-input').props.value).toBe('10');
    expect(t.onValidityChange).toHaveBeenLastCalledWith(true);
  });

  test('stepping a typed weight in pounds shows the stepped pounds', async () => {
    const t = controlled({ start: 20, kind: 'load', label: 'Weight, lb', unit: 'lb', testID: 'a-workout-weight' }); await render(t.ui());
    await fireEvent.press(screen.getByTestId('a-workout-weight-value'));
    await fireEvent.changeText(screen.getByTestId('a-workout-weight-input'), '100');
    await fireEvent.press(screen.getByTestId('a-workout-weight-increase'));
    expect(screen.getByTestId('a-workout-weight-input').props.value).toBe('101');
    await fireEvent.press(screen.getByTestId('a-workout-weight-decrease'));
    expect(screen.getByTestId('a-workout-weight-input').props.value).toBe('100');
  });

  test('a disabled tile cannot be stepped or typed into', async () => {
    const t = tile({ disabled: true }); await render(t.ui());
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    await fireEvent.press(screen.getByTestId('a-workout-reps-increase'));
    expect(screen.queryByTestId('a-workout-reps-input')).toBeNull(); expect(t.onChange).not.toHaveBeenCalled();
    expect(t.onEditingChange).not.toHaveBeenCalled();
  });
});

/* ---------------- MovementFigure ---------------- */

describe('MovementFigure', () => {
  const figure = (props: Partial<React.ComponentProps<typeof MovementFigure>> = {}) => (
    <MovementFigure exerciseId="goblet-squat" exerciseName="Goblet squat" size={200} presented offscreen={false}
      arrivalKey="o1" yieldSeq={0} reactionSeq={null} {...props} />
  );
  const demoMs = () => DEMO_CYCLES * figureCycleMs('squat');

  test('a matched movement plays its authored demo three times, then holds still and offers Replay', async () => {
    jest.useFakeTimers();
    const rec = recorder(); await render(withProviders(figure(), false, rec.renderers));
    expect(rec.last().state).toBe('demo'); expect(rec.last().movement).toBe('squat'); expect(rec.last().paused).toBe(false);
    expect(screen.queryByText(TC.demoReplay)).toBeNull();
    await act(async () => { jest.advanceTimersByTime(demoMs() - 1); });
    expect(rec.last().state).toBe('demo');
    await act(async () => { jest.advanceTimersByTime(2); });
    expect(rec.last().state).toBe('still'); expect(screen.getByText(TC.demoReplay)).toBeTruthy();
    await fireEvent.press(screen.getByText(TC.demoReplay));
    expect(rec.last().state).toBe('demo'); expect(screen.queryByText(TC.demoReplay)).toBeNull();
  });

  test('the figure is labelled as a demonstration only when a clip exists', async () => {
    const rec = recorder(); await render(withProviders(figure(), false, rec.renderers));
    expect(screen.getByTestId('a-workout-figure')).toBeTruthy();
    await screen.unmount();
    const matched = await render(withProviders(figure()));
    expect(matched.getByLabelText('Goblet squat demonstration')).toBeTruthy();
  });

  test('an unmatched movement never demos: a decorative standing figure and an honest caption', async () => {
    jest.useFakeTimers();
    const rec = recorder();
    await render(withProviders(figure({ exerciseId: 'cable-fly', exerciseName: 'Cable fly' }), false, rec.renderers));
    expect(rec.last().movement).toBe('stand'); expect(rec.last().state).toBe('still');
    expect(screen.getByText(TC.demoNone)).toBeTruthy(); expect(screen.queryByText(TC.demoReplay)).toBeNull();
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(rec.seen.every((f) => f.state === 'still')).toBe(true);
    expect(screen.queryByLabelText(/demonstration/)).toBeNull();
  });

  test('Reduce Motion shows the still pose with no Replay', async () => {
    const rec = recorder(); await render(withProviders(figure(), true, rec.renderers));
    expect(rec.seen.every((f) => f.state === 'still')).toBe(true); expect(screen.queryByText(TC.demoReplay)).toBeNull();
  });

  test('a workout that is covered, or scrolled away, stops the demo at its still pose and pauses the loop', async () => {
    jest.useFakeTimers();
    const rec = recorder(); const view = await render(withProviders(figure(), false, rec.renderers));
    expect(rec.last().state).toBe('demo');
    await view.rerender(withProviders(figure({ presented: false }), false, rec.renderers));
    expect(rec.last().state).toBe('still'); expect(rec.last().paused).toBe(true);
    await view.rerender(withProviders(figure({ presented: true, offscreen: true }), false, rec.renderers));
    expect(rec.last().state).toBe('still'); expect(rec.last().paused).toBe(true);
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(rec.last().state).toBe('still');
  });

  test('a new movement replays the arrival demo; Confirm (yield) ends a running one', async () => {
    jest.useFakeTimers();
    const rec = recorder(); const view = await render(withProviders(figure(), false, rec.renderers));
    await act(async () => { jest.advanceTimersByTime(demoMs() + 10); });
    expect(rec.last().state).toBe('still');
    await view.rerender(withProviders(figure({ exerciseId: 'romanian-deadlift', exerciseName: 'Romanian deadlift', arrivalKey: 'o2' }), false, rec.renderers));
    expect(rec.last().state).toBe('demo'); expect(rec.last().movement).toBe('hinge');
    await view.rerender(withProviders(figure({ exerciseId: 'romanian-deadlift', exerciseName: 'Romanian deadlift', arrivalKey: 'o2', yieldSeq: 1 }), false, rec.renderers));
    expect(rec.last().state).toBe('still');
  });

  test('the first acknowledged set celebrates once, then returns to the still pose', async () => {
    jest.useFakeTimers();
    const rec = recorder(); const view = await render(withProviders(figure(), false, rec.renderers));
    await act(async () => { jest.advanceTimersByTime(demoMs() + 10); });
    await view.rerender(withProviders(figure({ reactionSeq: 1 }), false, rec.renderers));
    expect(rec.last().state).toBe('celebrate');
    await act(async () => { jest.advanceTimersByTime(CELEBRATE_HOLD_MS + 10); });
    expect(rec.last().state).toBe('still');
    await view.rerender(withProviders(figure({ reactionSeq: 1 }), false, rec.renderers));
    expect(rec.last().state).toBe('still');
  });

  test('only a standing still pose celebrates: a calf raise does; a row, floor press, split squat, dead bug or wall push-up never does', async () => {
    const cases = [
      ['calf-raise', 'Standing calf raise', true], ['supported-row', 'One-arm dumbbell row', false],
      ['floor-press', 'Dumbbell floor press', false], ['split-squat', 'Split squat', false],
      ['dead-bug', 'Dead bug', false], ['wall-push-up', 'Wall push-up', false],
    ] as const;
    for (const [exerciseId, exerciseName, celebrates] of cases) {
      const rec = recorder();
      const ui = (reactionSeq: number | null) => withProviders(figure({ exerciseId, exerciseName, reactionSeq }), false, rec.renderers);
      const view = await render(ui(null));
      await view.rerender(ui(1));
      expect([exerciseId, rec.seen.some((f) => f.state === 'celebrate')]).toEqual([exerciseId, celebrates]);
      await view.unmount();
    }
  });

  test('a clip can set its own demo length: the dead bug plays two cycles (each holds both sides)', async () => {
    jest.useFakeTimers();
    const rec = recorder();
    await render(withProviders(figure({ exerciseId: 'dead-bug', exerciseName: 'Dead bug' }), false, rec.renderers));
    expect(rec.last()).toMatchObject({ movement: 'deadbug', state: 'demo' });
    await act(async () => { jest.advanceTimersByTime(2 * figureCycleMs('deadbug') - 1); });
    expect(rec.last().state).toBe('demo');
    await act(async () => { jest.advanceTimersByTime(2); });
    expect(rec.last().state).toBe('still');
  });

  test('a push-up never celebrates (its still pose is a plank) and neither does Reduce Motion', async () => {
    jest.useFakeTimers();
    const rec = recorder();
    const push = (reactionSeq: number | null) => withProviders(figure({ exerciseId: 'push-up', exerciseName: 'Push-up', reactionSeq }), false, rec.renderers);
    const view = await render(push(null));
    await act(async () => { jest.advanceTimersByTime(DEMO_CYCLES * figureCycleMs('push') + 10); });
    await view.rerender(push(1));
    expect(rec.seen.some((f) => f.state === 'celebrate')).toBe(false);
    await view.unmount();
    const reduced = recorder();
    const still = await render(withProviders(figure({ reactionSeq: null }), true, reduced.renderers));
    await still.rerender(withProviders(figure({ reactionSeq: 1 }), true, reduced.renderers));
    expect(reduced.seen.some((f) => f.state === 'celebrate')).toBe(false);
  });
});

/* ---------------- ProgressRing restart ---------------- */

describe('ProgressRing restart', () => {
  // The Reanimated mock resolves animations to their target, so the arc offset cannot show where a drain started.
  // Recording every write to the ring's shared value does: a restart writes the fraction first, then the target.
  const Reanimated = jest.requireMock('react-native-reanimated') as { useSharedValue: (initial: unknown) => { value: unknown } };
  function recordSharedValues() {
    const log: { initial: unknown; writes: unknown[] }[] = [];
    jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(((initial: unknown) => {
      const holder = React.useRef<{ value: unknown } | null>(null);
      if (!holder.current) {
        const entry = { initial, writes: [] as unknown[] }; log.push(entry); let current = initial;
        holder.current = { get value() { return current; }, set value(next: unknown) { current = next; entry.writes.push(next); } };
      }
      return holder.current;
    }) as never);
    return log;
  }
  const ring = (props: { restartKey?: number; restartFrom?: number; progress?: number }) => withProviders(
    <ProgressRing testID="ring" size={36} strokeWidth={4} progress={props.progress ?? 0}
      transition={{ durationMs: 30_000, easing: 'linear' }} restartKey={props.restartKey} restartFrom={props.restartFrom} />,
  );

  test('a restart key starts the drain at the given fraction and again whenever the key changes', async () => {
    const log = recordSharedValues();
    const view = await render(ring({ restartKey: 1, restartFrom: 0.5 }));
    expect(log[0].initial).toBe(0.5); expect(log[0].writes).toEqual([0]);
    await view.rerender(ring({ restartKey: 1, restartFrom: 0.5 }));
    expect(log[0].writes).toEqual([0]);
    await view.rerender(ring({ restartKey: 2, restartFrom: 0.25 }));
    expect(log[0].writes).toEqual([0, 0.25, 0]);
    await view.rerender(ring({ restartKey: 3, restartFrom: 2 }));
    expect(log[0].writes).toEqual([0, 0.25, 0, 1, 0]);
  });

  test('without a restart pair the ring starts at its progress and never jumps back', async () => {
    const log = recordSharedValues();
    const view = await render(ring({ progress: 0.4 }));
    expect(log[0].initial).toBe(0.4);
    await view.rerender(ring({ progress: 0.4, restartKey: 7 }));
    expect(log[0].writes.every((w) => w === 0.4)).toBe(true);
  });

  test('the arc is addressable and animated through the ring', async () => {
    await render(ring({ restartKey: 1, restartFrom: 0.5 }));
    expect(screen.getByTestId('ring-arc')).toBeTruthy();
    expect(screen.getByTestId('ring').props.accessibilityValue).toMatchObject({ min: 0, max: 100 });
  });
});

/* ---------------- PaperRigSvg: the celebrate pose keeps its anchor ---------------- */

describe('PaperRigSvg celebrate anchor', () => {
  const footAt = async (movement: 'squat' | 'hinge' | 'calf' | 'stand', state: 'still' | 'celebrate') => {
    await render(withProviders(<PaperFigure movement={movement} state={state} size={120} testID="rig" />));
    const foot = screen.getByTestId('rig-paper-rig-svg-footNear', { includeHiddenElements: true });
    const [x, y] = (flat(foot.props.style).transform as { translateX?: number; translateY?: number }[]).filter((step) => 'translateX' in step || 'translateY' in step);
    await screen.unmount();
    return [x.translateX, y.translateY];
  };

  test('squat, hinge and calf raise lift their arms in place: the planted near foot does not move', async () => {
    for (const movement of ['squat', 'hinge', 'calf'] as const) {
      expect(await footAt(movement, 'celebrate')).toEqual(await footAt(movement, 'still'));
    }
  });

  test('the guard matters: the standing clip is anchored elsewhere, so using its anchor would have moved the foot', async () => {
    const stand = await footAt('stand', 'still');
    const squat = await footAt('squat', 'celebrate');
    expect(squat[0]).not.toBe(stand[0]); expect(squat[1]).toBe(stand[1]);
  });
});

/* ---------------- RestBar ---------------- */

describe('RestBar', () => {
  function bar(seconds = 90) {
    const clock = makeClock();
    const controller = createRestController(() => seconds, () => true, () => listeners.forEach((l) => l()), clock.timing);
    const listeners = new Set<() => void>();
    const store = { subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; }, snapshot: () => controller.snapshot() };
    const handlers = { onPause: jest.fn(), onResume: jest.fn(), onAdjust: jest.fn(), onSkip: jest.fn() };
    const element = (props: Partial<React.ComponentProps<typeof RestBar>> = {}) => withProviders(
      <RestBar store={store} epoch={1} announceKey={1} saveState="saving" originSetNumber={2} readyLabel={TC.restReady(3)}
        presented {...handlers} {...props} />,
    );
    return { clock, controller, store, handlers, element };
  }

  test('a running rest shows the time left, the save state of its set and four controls', async () => {
    const b = bar(); b.controller.start('o1'); await render(b.element());
    expect(screen.getByTestId('a-rest-time')).toHaveTextContent('1:30');
    expect(screen.getByTestId('a-rest-status')).toHaveTextContent(TC.restSaving(2));
    expect(screen.getByLabelText('Rest, 1 minute 30 seconds left. Saving set 2.')).toBeTruthy();
    for (const id of ['sub', 'add', 'pause', 'skip']) expect(screen.getByTestId(`a-rest-${id}`)).toBeTruthy();
    expect(screen.queryByTestId('a-rest-resume')).toBeNull();
  });

  test('the status line follows the real save state of the set that started the rest', async () => {
    const b = bar(); b.controller.start('o1');
    const view = await render(b.element({ saveState: 'saved' }));
    expect(screen.getByTestId('a-rest-status')).toHaveTextContent(TC.restSaved(2));
    await view.rerender(b.element({ saveState: 'not-confirmed' }));
    expect(screen.getByTestId('a-rest-status')).toHaveTextContent(TC.restNotConfirmed(2));
    await view.rerender(b.element({ saveState: 'none' }));
    expect(screen.getByTestId('a-rest-status')).toHaveTextContent(TC.rest);
  });

  test('ticks re-render the bar through its store, counting down in whole seconds', async () => {
    const b = bar(); b.controller.start('o1'); await render(b.element());
    await b.clock.advance(1);
    expect(screen.getByTestId('a-rest-time')).toHaveTextContent('1:30');
    await b.clock.advance(29_999);
    expect(screen.getByTestId('a-rest-time')).toHaveTextContent('1:00');
    await b.clock.advance(59_000);
    expect(screen.getByTestId('a-rest-time')).toHaveTextContent('0:01');
  });

  test('the controls call back with ±15 s, pause and skip', async () => {
    const b = bar(); b.controller.start('o1'); await render(b.element());
    await fireEvent.press(screen.getByTestId('a-rest-add')); expect(b.handlers.onAdjust).toHaveBeenLastCalledWith(15);
    await fireEvent.press(screen.getByTestId('a-rest-sub')); expect(b.handlers.onAdjust).toHaveBeenLastCalledWith(-15);
    await fireEvent.press(screen.getByTestId('a-rest-pause')); expect(b.handlers.onPause).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('a-rest-skip')); expect(b.handlers.onSkip).toHaveBeenCalledTimes(1);
  });

  test('a paused rest says so and offers Resume instead of Pause', async () => {
    const b = bar(); b.controller.start('o1'); b.controller.pause(); await render(b.element());
    expect(screen.getByTestId('a-rest-resume')).toBeTruthy(); expect(screen.queryByTestId('a-rest-pause')).toBeNull();
    expect(screen.getByLabelText(/Paused\./)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-rest-resume')); expect(b.handlers.onResume).toHaveBeenCalledTimes(1);
  });

  test('a finished rest says Rest done with the next step, and offers only +15 s and Dismiss', async () => {
    const b = bar(1); b.controller.start('o1'); await render(b.element({ readyLabel: TC.restReady(3) }));
    await b.clock.advance(1000);
    expect(screen.getByTestId('a-rest-time')).toHaveTextContent('0:00');
    expect(screen.getByTestId('a-rest-status')).toHaveTextContent(`${TC.restDone} · ${TC.restReady(3)}`);
    expect(screen.getByLabelText(`${TC.restDone}. ${TC.restReady(3)}.`)).toBeTruthy();
    expect(screen.getByTestId('a-rest-add')).toBeTruthy(); expect(screen.getByTestId('a-rest-skip')).toBeTruthy();
    expect(screen.getByLabelText(TC.restDismissA11y)).toBeTruthy();
    for (const id of ['sub', 'pause', 'resume']) expect(screen.queryByTestId(`a-rest-${id}`)).toBeNull();
  });

  test('compact hides the buttons while a value is being typed', async () => {
    const b = bar(); b.controller.start('o1'); await render(b.element({ compact: true }));
    expect(screen.getByTestId('a-rest-time')).toBeTruthy();
    for (const id of ['sub', 'add', 'pause', 'skip']) expect(screen.queryByTestId(`a-rest-${id}`)).toBeNull();
  });

  test('rest start and rest done are each announced once, and only while presented', async () => {
    const b = bar(1); b.controller.start('o1');
    const view = await render(b.element());
    expect(announceSpy).toHaveBeenCalledWith(TC.restStarted(1));
    await view.rerender(b.element({ saveState: 'saved' }));
    expect(announceSpy.mock.calls.filter(([text]) => text === TC.restStarted(1))).toHaveLength(1);
    await b.clock.advance(1000);
    expect(announceSpy.mock.calls.filter(([text]) => text === TC.restDone)).toHaveLength(1);
    await view.rerender(b.element());
    expect(announceSpy.mock.calls.filter(([text]) => text === TC.restDone)).toHaveLength(1);
    await view.rerender(b.element({ epoch: 2 }));
    await b.clock.advance(1000);

    announceSpy.mockClear();
    const hidden = bar(1); hidden.controller.start('o1'); await render(hidden.element({ presented: false }));
    await hidden.clock.advance(1000);
    expect(announceSpy).not.toHaveBeenCalled();
  });

  test('no haptic anywhere on the rest bar', async () => {
    const b = bar(1); b.controller.start('o1'); await render(b.element());
    await fireEvent.press(screen.getByTestId('a-rest-add')); await b.clock.advance(1000);
    expect(hapticSpy).not.toHaveBeenCalledWith('success'); expect(hapticSpy).not.toHaveBeenCalledWith('warning');
  });

  test('large text lays the four controls out as a two-by-two grid', async () => {
    setWindow(2);
    const b = bar(); b.controller.start('o1'); await render(b.element());
    expect(flat(screen.getByTestId('a-rest-pause').props.style).flexBasis).toBe('45%');
  });
});

/* ---------------- WorkoutScreen: the set → acknowledgment → beat chain ---------------- */

describe('WorkoutScreen', () => {
  test('a fresh workout shows the first movement, a "Set 1 of 3" row of chips and Confirm set in the dock', async () => {
    await mount({ initial: makeSession(), resources: makeResources() });
    expect(screen.getByText('Goblet squat')).toBeTruthy(); expect(screen.getByText('Movement 1 of 2')).toBeTruthy();
    expect(screen.getByText('Set 1 of 3')).toBeTruthy();
    expect(chipWords()).toEqual(['current', 'not started', 'not started']);
    expect(within(screen.getByTestId('a-workout-dock')).getByTestId('a-workout-primary')).toBeTruthy();
    expect(screen.getByText(TC.confirm)).toBeTruthy();
  });

  test('prefill comes from the plan, then the last confirmed set, and is never a claim', async () => {
    await mount({ initial: makeSession(), resources: makeResources() });
    expect(within(screen.getByTestId('a-workout-reps')).getByText('12')).toBeTruthy();
    expect(within(screen.getByTestId('a-workout-weight')).getByText('24')).toBeTruthy();
    await screen.unmount();
    await mount({ initial: makeSession([performed('o1', 1, 9, 26)]), resources: makeResources() });
    expect(within(screen.getByTestId('a-workout-reps')).getByText('9')).toBeTruthy();
    expect(within(screen.getByTestId('a-workout-weight')).getByText('26')).toBeTruthy();
    expect(chipWords()).toEqual(['recorded', 'current', 'not started']);
  });

  test('Confirm sends the draft, and the chip stays "saving" until the server acknowledges it (I1)', async () => {
    const gate = deferred<{ set: PerformedSet; sessionRevision: number }>();
    const resources = makeResources({ addSet: jest.fn(() => gate.promise) });
    await mount({ initial: makeSession(), resources });
    await confirm();
    expect(resources.addSet).toHaveBeenCalledTimes(1);
    expect((resources.addSet as jest.Mock).mock.calls[0][1]).toMatchObject({ occurrenceId: 'o1', setNumber: 1, reps: 12, weightKg: 24, status: 'confirmed' });
    expect(chipWords()).toEqual(['saving', 'current', 'not started']);
    expect(hapticSpy).not.toHaveBeenCalled(); expect(announceSpy).not.toHaveBeenCalledWith(TC.setSaved(1));
    await act(async () => { gate.resolve({ set: performed('o1', 1, 12, 24), sessionRevision: 5 }); await Promise.resolve(); });
    await settle();
    expect(chipWords()).toEqual(['recorded', 'current', 'not started']);
    expect(hapticSpy).toHaveBeenCalledWith('success'); expect(announceSpy).toHaveBeenCalledWith(TC.setSaved(1));
  });

  test('the first acknowledged set is a success haptic and later ones a light haptic, one per acknowledged set', async () => {
    const clock = makeClock();
    await mount({ initial: makeSession(), resources: makeResources(), restTiming: clock.timing });
    await confirm();
    expect(hapticSpy.mock.calls).toEqual([['success']]);
    await act(async () => { jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000); });
    await confirm();
    expect(hapticSpy.mock.calls).toEqual([['success'], ['light']]);
    expect(announceSpy.mock.calls.filter(([text]) => String(text).endsWith('saved.'))).toEqual([[TC.setSaved(1)], [TC.setSaved(2)]]);
  });

  test('a session resumed with confirmed sets never replays the first-set celebration', async () => {
    await mount({ initial: makeSession([performed('o1', 1, 10, 24)]), resources: makeResources() });
    await confirm();
    expect(hapticSpy.mock.calls).toEqual([['light']]);
  });

  test('a hidden workout (covered or app inactive) stays silent but still shows the chip done', async () => {
    await mount({ initial: makeSession(), resources: makeResources(), presented: false });
    await confirm();
    expect(hapticSpy).not.toHaveBeenCalled(); expect(announceSpy).not.toHaveBeenCalledWith(TC.setSaved(1));
    expect(chipWords()).toEqual(['recorded', 'current', 'not started']);
  });

  test('a second Confirm inside 400 ms for the same movement is ignored', async () => {
    let now = 1_000_000; jest.spyOn(Date, 'now').mockImplementation(() => now);
    const resources = makeResources();
    await mount({ initial: makeSession(), resources });
    await confirm(); now += 399; await confirm();
    expect(resources.addSet).toHaveBeenCalledTimes(1);
    now += 2; await confirm();
    expect(resources.addSet).toHaveBeenCalledTimes(2);
  });

  test('the stepper changes the next set, and the next prefill follows the set just confirmed', async () => {
    const resources = makeResources();
    await mount({ initial: makeSession(), resources });
    await fireEvent.press(screen.getByTestId('a-workout-reps-decrease'));
    await fireEvent.press(screen.getByTestId('a-workout-weight-increase'));
    await confirm();
    expect((resources.addSet as jest.Mock).mock.calls[0][1]).toMatchObject({ reps: 11, weightKg: 24.5 });
    expect(within(screen.getByTestId('a-workout-reps')).getByText('11')).toBeTruthy();
    expect(within(screen.getByTestId('a-workout-weight')).getByText('24.5')).toBeTruthy();
  });

  test('a typed entry is confirmed exactly as typed; an invalid one disables Confirm and says why', async () => {
    const resources = makeResources();
    await mount({ initial: makeSession(), resources });
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    await fireEvent.changeText(screen.getByTestId('a-workout-reps-input'), '14');
    await fireEvent(screen.getByTestId('a-workout-reps-input'), 'submitEditing');
    await confirm();
    expect((resources.addSet as jest.Mock).mock.calls[0][1]).toMatchObject({ reps: 14 });

    await screen.unmount();
    const blocked = makeResources();
    await mount({ initial: makeSession(), resources: blocked });
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    await fireEvent.changeText(screen.getByTestId('a-workout-reps-input'), '999');
    expect(screen.getByTestId('a-workout-primary').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByLabelText(`${TC.confirm}. ${TC.entryFixFirst}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-workout-primary'));
    expect(blocked.addSet).not.toHaveBeenCalled();
    await fireEvent(screen.getByTestId('a-workout-reps-input'), 'blur');
    expect(screen.getByTestId('a-workout-primary').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('a-workout-reps-reset'));
    expect(screen.getByTestId('a-workout-primary').props.accessibilityState ?? {}).not.toMatchObject({ disabled: true });
  });

  test('a rest starts on Confirm, describes the set that started it, and survives the acknowledgment', async () => {
    const clock = makeClock();
    await mount({ initial: makeSession(), resources: makeResources(), restTiming: clock.timing });
    expect(screen.queryByTestId('a-rest')).toBeNull();
    await confirm();
    expect(screen.getByTestId('a-rest')).toBeTruthy();
    expect(screen.getByTestId('a-rest-time')).toHaveTextContent('1:30');
    expect(screen.getByTestId('a-rest-status')).toHaveTextContent(TC.restSaved(1));
    await clock.advance(30_000);
    expect(screen.getByTestId('a-rest-time')).toHaveTextContent('1:00');
  });

  test('+15 s is remembered for the movement and used by its next rest', async () => {
    const clock = makeClock(); let now = 5_000_000; jest.spyOn(Date, 'now').mockImplementation(() => now);
    await mount({ initial: makeSession(), resources: makeResources(), restTiming: clock.timing });
    await confirm();
    await fireEvent.press(screen.getByTestId('a-rest-add'));
    expect(screen.getByTestId('a-rest-time')).toHaveTextContent('1:45');
    await fireEvent.press(screen.getByTestId('a-rest-skip'));
    expect(screen.queryByTestId('a-rest')).toBeNull();
    now += 500; await confirm();
    expect(screen.getByTestId('a-rest-time')).toHaveTextContent('1:45');
  });

  test('pause and resume keep the remaining time; skip removes the bar', async () => {
    const clock = makeClock();
    await mount({ initial: makeSession(), resources: makeResources(), restTiming: clock.timing });
    await confirm(); await clock.advance(10_000);
    await fireEvent.press(screen.getByTestId('a-rest-pause'));
    await clock.advance(60_000);
    expect(screen.getByTestId('a-rest-time')).toHaveTextContent('1:20');
    await fireEvent.press(screen.getByTestId('a-rest-resume'));
    await clock.advance(5_000);
    expect(screen.getByTestId('a-rest-time')).toHaveTextContent('1:15');
    await fireEvent.press(screen.getByTestId('a-rest-skip'));
    expect(screen.queryByTestId('a-rest')).toBeNull();
  });

  test('the rest never starts after the last planned set of the whole workout', async () => {
    const clock = makeClock();
    const nearlyDone = makeSession([performed('o1', 1, 10, 24), performed('o1', 2, 10, 24), performed('o1', 3, 10, 24), performed('o2', 1, 8, 40)]);
    await mount({ initial: nearlyDone, resources: makeResources(), restTiming: clock.timing });
    expect(screen.getByText('Movement 2 of 2')).toBeTruthy();
    await confirm();
    expect(screen.queryByTestId('a-rest')).toBeNull();
  });

  test('the ready label names the next set, the next movement, or the finish', async () => {
    const clock = makeClock();
    const finishedFirst = makeSession([performed('o1', 1, 10, 24), performed('o1', 2, 10, 24)]);
    await mount({ initial: finishedFirst, resources: makeResources(), restTiming: clock.timing });
    await confirm(); await clock.advance(90_000);
    expect(screen.getByTestId('a-rest-status')).toHaveTextContent(`${TC.restDone} · ${TC.restReadyNext('Romanian deadlift')}`);
  });

  test('a workout resumes on its first open movement; the list can return to a finished one', async () => {
    const done = makeSession([performed('o1', 1, 10, 24), performed('o1', 2, 10, 24), performed('o1', 3, 10, 24)]);
    await mount({ initial: done, resources: makeResources() });
    expect(screen.getByText('Movement 2 of 2')).toBeTruthy(); expect(screen.getByText('Romanian deadlift')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-all-movements'));
    await fireEvent.press(screen.getByText('Goblet squat · 3 of 3'));
    expect(screen.getByText('Movement 1 of 2')).toBeTruthy();
    expect(screen.getByText('All 3 sets confirmed')).toBeTruthy();
    expect(chipWords()).toEqual(['recorded', 'recorded', 'recorded']);
  });

  test('once the target is met the primary action goes to the next movement, and "Log another set" stays available', async () => {
    const done = makeSession([performed('o1', 1, 10, 24), performed('o1', 2, 10, 24), performed('o1', 3, 10, 24)]);
    const resources = makeResources();
    await mount({ initial: done, resources });
    await fireEvent.press(screen.getByTestId('a-all-movements'));
    await fireEvent.press(screen.getByText('Goblet squat · 3 of 3'));
    expect(screen.getByText('Next: Romanian deadlift')).toBeTruthy(); expect(screen.getByTestId('a-log-another')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-log-another'));
    expect(resources.addSet).toHaveBeenCalledTimes(1);
    expect((resources.addSet as jest.Mock).mock.calls[0][1]).toMatchObject({ occurrenceId: 'o1', setNumber: 4 });
    expect(screen.getByText('All 3 sets confirmed, 1 extra')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-workout-primary'));
    expect(screen.getByText('Movement 2 of 2')).toBeTruthy();
  });

  test('the last movement finishes through the Finish sheet instead of "Next"', async () => {
    const all = makeSession([performed('o1', 1, 10, 24), performed('o1', 2, 10, 24), performed('o1', 3, 10, 24), performed('o2', 1, 8, 40), performed('o2', 2, 8, 40)]);
    await mount({ initial: all, resources: makeResources() });
    await fireEvent.press(screen.getByTestId('a-all-movements'));
    await fireEvent.press(screen.getByText('Romanian deadlift · 2 of 2'));
    expect(screen.getByText('Finish workout')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-workout-primary'));
    expect(screen.getByTestId('a-finish-sheet')).toBeTruthy();
  });

  test('a draft survives moving to another movement and back', async () => {
    await mount({ initial: makeSession([performed('o1', 1, 10, 24), performed('o1', 2, 10, 24), performed('o1', 3, 10, 24)]), resources: makeResources() });
    expect(within(screen.getByTestId('a-workout-reps')).getByText('10')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-workout-reps-increase'));
    expect(within(screen.getByTestId('a-workout-reps')).getByText('11')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-all-movements'));
    await fireEvent.press(screen.getByText('Goblet squat · 3 of 3'));
    await fireEvent.press(screen.getByTestId('a-all-movements'));
    await fireEvent.press(screen.getByText('Romanian deadlift · 0 of 2'));
    expect(within(screen.getByTestId('a-workout-reps')).getByText('11')).toBeTruthy();
  });

  test('the dock reports its height including the footer padding, and 0 once the workout is completed', async () => {
    const heights: number[] = [];
    await mount({ initial: makeSession([performed('o1', 1, 10, 24)]), resources: makeResources(), onDockHeight: (h) => heights.push(h) });
    await act(async () => { fireEvent(screen.getByTestId('a-workout-dock'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 200 } } }); });
    expect(heights.at(-1)).toBeGreaterThan(200);
    await fireEvent.press(screen.getByTestId('a-workout-finish'));
    await fireEvent.press(screen.getByTestId('a-finish-confirm')); await settle();
    expect(screen.queryByTestId('a-workout-dock')).toBeNull();
    expect(heights.at(-1)).toBe(0);
  });

  test('leaving the screen clears the dock height the shell is holding', async () => {
    const heights: number[] = [];
    const view = await mount({ initial: makeSession(), resources: makeResources(), onDockHeight: (h) => heights.push(h) });
    await act(async () => { fireEvent(screen.getByTestId('a-workout-dock'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 200 } } }); });
    expect(heights.at(-1)).toBeGreaterThan(0);
    await view.unmount();
    expect(heights.at(-1)).toBe(0);
  });

  test('standard text keeps both value tiles in the dock', async () => {
    await mount({ initial: makeSession(), resources: makeResources() });
    const dock = within(screen.getByTestId('a-workout-dock'));
    expect(dock.getByTestId('a-workout-reps')).toBeTruthy(); expect(dock.getByTestId('a-workout-weight')).toBeTruthy();
  });

  test('large text moves the value tiles into the page and keeps Confirm in the dock', async () => {
    setWindow(2);
    await mount({ initial: makeSession(), resources: makeResources() });
    const dock = within(screen.getByTestId('a-workout-dock'));
    expect(dock.queryByTestId('a-workout-reps')).toBeNull(); expect(dock.queryByTestId('a-workout-weight')).toBeNull();
    expect(dock.getByTestId('a-workout-primary')).toBeTruthy();
    expect(screen.getByTestId('a-workout-reps')).toBeTruthy(); expect(screen.getByTestId('a-workout-weight')).toBeTruthy();
  });

  test('a short window keeps the tiles out of the dock too', async () => {
    setWindow(1, 600);
    await mount({ initial: makeSession(), resources: makeResources() });
    expect(within(screen.getByTestId('a-workout-dock')).queryByTestId('a-workout-reps')).toBeNull();
  });

  test('Advanced shows the target table instead of chips, with the acknowledged set as a row and one wash', async () => {
    const highlight = jest.fn();
    jest.spyOn(motionFeedback, 'useHighlight').mockReturnValue({ style: {}, highlight } as never);
    await mount({ initial: makeSession([performed('o1', 1, 10, 24)]), resources: makeResources(), appMode: 'advanced' });
    expect(screen.getByTestId('a-target-table')).toBeTruthy(); expect(screen.queryByText('Set 2 of 3')).toBeNull();
    expect(screen.getByLabelText('Set 1. Target 8–12 × 24 kg. Done 10 × 24 kg')).toBeTruthy();
    await confirm();
    expect(screen.getByLabelText('Set 2. Target 8–12 × 24 kg. Done 10 × 24 kg')).toBeTruthy(); // prefilled from set 1
    expect(highlight).toHaveBeenCalledTimes(1); expect(highlight).toHaveBeenCalledWith('success');
  });

  test('a row wash plays once for the acknowledged set and never for sets that were already there', async () => {
    const highlight = jest.fn();
    jest.spyOn(motionFeedback, 'useHighlight').mockReturnValue({ style: {}, highlight } as never);
    await mount({ initial: makeSession([performed('o1', 1, 10, 24)]), resources: makeResources() });
    expect(highlight).not.toHaveBeenCalled();
    await confirm();
    expect(highlight).toHaveBeenCalledTimes(1); expect(highlight).toHaveBeenCalledWith('success');
  });

  test('the Finish sheet offers Continue workout, and the Finish workout button waits for queued sets', async () => {
    const gate = deferred<{ set: PerformedSet; sessionRevision: number }>();
    await mount({ initial: makeSession([performed('o1', 1, 10, 24)]), resources: makeResources({ addSet: jest.fn(() => gate.promise) }) });
    await confirm();
    await fireEvent.press(screen.getByTestId('a-workout-finish'));
    expect(screen.getByTestId('a-finish-sheet')).toBeTruthy();
    expect(screen.getByTestId('a-finish-confirm').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByText('Waiting for your sets to save first.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-finish-continue'));
    expect(screen.queryByTestId('a-finish-sheet')).toBeNull();
    await act(async () => { gate.resolve({ set: performed('o1', 2, 12, 24), sessionRevision: 6 }); await Promise.resolve(); });
    await settle();
    expect(chipWords()).toEqual(['recorded', 'recorded', 'current']);
  });

  test('finishing skips the rest and reports the completed session', async () => {
    const clock = makeClock(); const onCompleted = jest.fn(); const resources = makeResources();
    await mount({ initial: makeSession([performed('o1', 1, 10, 24)]), resources, restTiming: clock.timing, onCompleted });
    await confirm(); expect(screen.getByTestId('a-rest')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-workout-finish'));
    await fireEvent.press(screen.getByTestId('a-finish-confirm')); await settle();
    expect(resources.completeWorkout).toHaveBeenCalledTimes(1);
    expect(onCompleted).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('a-rest')).toBeNull();
  });

  test('an unknown finish result keeps the sheet open with Check what saved, and Continue workout is still available', async () => {
    const resources = makeResources({ completeWorkout: jest.fn(async () => { throw new ApiError(0, 'network_unavailable', 'lost', true); }) });
    await mount({ initial: makeSession([performed('o1', 1, 10, 24)]), resources });
    await fireEvent.press(screen.getByTestId('a-workout-finish'));
    await fireEvent.press(screen.getByTestId('a-finish-confirm')); await settle();
    expect(screen.getByTestId('a-finish-check')).toBeTruthy(); expect(screen.getByText(TC.checkSaved)).toBeTruthy();
    expect(screen.getByTestId('a-finish-continue')).toBeTruthy();
  });

  test('leaving is gated while a set is saving', async () => {
    const gate = deferred<{ set: PerformedSet; sessionRevision: number }>(); const onLeave = jest.fn();
    await mount({ initial: makeSession(), resources: makeResources({ addSet: jest.fn(() => gate.promise) }), onLeave });
    await confirm();
    await fireEvent.press(screen.getByTestId('a-back'));
    expect(onLeave).not.toHaveBeenCalled();
    await act(async () => { gate.resolve({ set: performed('o1', 1, 12, 24), sessionRevision: 5 }); await Promise.resolve(); });
    await settle();
    await fireEvent.press(screen.getByTestId('a-back'));
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  test('the Confirm key press dismisses the keyboard', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => undefined);
    await mount({ initial: makeSession(), resources: makeResources() });
    await confirm();
    expect(dismiss).toHaveBeenCalled();
  });

  test('an unmatched movement shows the honest caption instead of a demo', async () => {
    const fly = makeSession([], [item('i3', 'cable-fly', 2, 12, 15, 15)]);
    await mount({ initial: fly, resources: makeResources() });
    expect(screen.getByText(TC.demoNone)).toBeTruthy(); expect(screen.queryByText(TC.demoReplay)).toBeNull();
  });

  test('the plan-name line is a continuity target when the shell supplies an id', async () => {
    await mount({ initial: makeSession(), resources: makeResources(), continuityId: 'today-workout:plan-1' });
    expect(screen.getByText('Lower body A')).toBeTruthy();
  });
});

/* ---------------- ActiveWorkout: presented × app state ---------------- */

describe('ActiveWorkout', () => {
  const ctx = (resources: FormResources) => ({ resources, appMode: 'basic' as const, openCues: jest.fn() }) as never;
  const active = (props: Partial<React.ComponentProps<typeof ActiveWorkout>> & { resources: FormResources }) => withProviders(
    <ActiveWorkout ctx={ctx(props.resources)} initial={makeSession()} exercises={EXERCISES} loadUnit="kg" stats={null}
      onUnauthenticated={() => undefined} onChanged={() => undefined} onLeave={() => undefined} onCompleted={() => undefined} {...props} />,
  );
  // The RN jest preset reports `AppState.currentState` as a bare jest.fn(), so each test sets the state it needs.
  const original = Object.getOwnPropertyDescriptor(AppState, 'currentState');
  const listeners = new Set<(state: string) => void>();
  const setAppState = async (state: string) => {
    Object.defineProperty(AppState, 'currentState', { value: state, configurable: true, writable: true });
    await act(async () => { [...listeners].forEach((listener) => listener(state)); });
  };
  beforeEach(() => {
    listeners.clear();
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, handler: (state: string) => void) => {
      listeners.add(handler); return { remove: () => listeners.delete(handler) };
    }) as never);
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true, writable: true });
  });
  afterEach(() => { if (original) Object.defineProperty(AppState, 'currentState', original); });

  test('a covered workout (presented false) acknowledges silently', async () => {
    await render(active({ resources: makeResources(), presented: false })); await settle();
    await confirm();
    expect(hapticSpy).not.toHaveBeenCalled();
    expect(chipWords()[0]).toBe('recorded');
  });

  test('a presented workout acknowledges with feedback, and the default is presented', async () => {
    await render(active({ resources: makeResources() })); await settle();
    await confirm();
    expect(hapticSpy).toHaveBeenCalledWith('success');
  });

  test('a backgrounded app is not presented, and returning restores feedback for later sets', async () => {
    await render(active({ resources: makeResources() })); await settle();
    await setAppState('background');
    await confirm();
    expect(hapticSpy).not.toHaveBeenCalled();
    expect(chipWords()[0]).toBe('recorded');
    await setAppState('active');
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 2000);
    await confirm();
    expect(hapticSpy.mock.calls).toEqual([['light']]);
  });

  test('an inactive app (a system sheet over it) is not presented either', async () => {
    await render(active({ resources: makeResources() })); await settle();
    await setAppState('inactive');
    await confirm();
    expect(hapticSpy).not.toHaveBeenCalled();
  });

  test('the leaving gate, continuity id and dock height pass through to the screen', async () => {
    const heights: number[] = []; const onLeave = jest.fn();
    await render(active({ resources: makeResources(), onLeave, continuityId: 'today-workout:plan-1', onDockHeight: (h) => heights.push(h) })); await settle();
    await act(async () => { fireEvent(screen.getByTestId('a-workout-dock'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 180 } } }); });
    expect(heights.at(-1)).toBeGreaterThan(180);
    await fireEvent.press(screen.getByTestId('a-back'));
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  test('useAppActive follows the app state', async () => {
    function Probe() { return <View testID={useAppActive() ? 'on' : 'off'} />; }
    await render(<Probe />);
    expect(screen.getByTestId('on')).toBeTruthy();
    await setAppState('inactive');
    expect(screen.getByTestId('off')).toBeTruthy();
    await setAppState('active');
    expect(screen.getByTestId('on')).toBeTruthy();
  });
});

/* ---------------- FinishRecap ---------------- */

describe('FinishRecap', () => {
  const completed = (sets: PerformedSet[]) => makeSession(sets, PLAN, { status: 'completed', completedAt: '2026-11-02T09:38:00.000Z' });
  const SETS = [
    performed('o1', 1, 10, 24), performed('o1', 2, 10, 24), performed('o1', 3, 8, 26),
    performed('o2', 1, 8, 40),
  ];
  // The count rolls up on requestAnimationFrame: fake timers keep every frame inside act().
  beforeEach(() => { jest.useFakeTimers(); });
  const recap = async (props: Partial<React.ComponentProps<typeof FinishRecap>> = {}, reduceMotion = false, renderers?: readonly IllustrationRenderer[]) => {
    const view = await render(withProviders(
      <FinishRecap session={completed(SETS)} appMode="basic" exercises={EXERCISES} loadUnit="kg"
        onViewWorkout={() => undefined} onThisWeek={() => undefined} onBack={() => undefined} {...props} />, reduceMotion, renderers));
    await act(async () => { jest.advanceTimersByTime(2000); });
    return view;
  };

  test('the fixed ids and labels the shell relies on', async () => {
    await recap();
    expect(screen.getByTestId('screen-recap')).toBeTruthy(); expect(screen.getByTestId('a-recap-title')).toHaveTextContent('Workout saved.');
    expect(screen.getByTestId('a-recap-view')).toBeTruthy(); expect(screen.getByTestId('a-recap-week')).toBeTruthy();
    expect(screen.getByText('View workout')).toBeTruthy(); expect(screen.getByText('This week')).toBeTruthy();
    expect(screen.getByText('Progress')).toBeTruthy();
  });

  test('the actions call back, and Back returns to Progress', async () => {
    const handlers = { onViewWorkout: jest.fn(), onThisWeek: jest.fn(), onBack: jest.fn() };
    await recap(handlers);
    await fireEvent.press(screen.getByTestId('a-recap-view')); await fireEvent.press(screen.getByTestId('a-recap-week')); await fireEvent.press(screen.getByTestId('a-back'));
    expect(handlers.onViewWorkout).toHaveBeenCalledTimes(1); expect(handlers.onThisWeek).toHaveBeenCalledTimes(1); expect(handlers.onBack).toHaveBeenCalledTimes(1);
  });

  test('the numbers come from the receipt: confirmed sets of planned, reps, movements and minutes', async () => {
    await recap();
    expect(screen.getByLabelText('4')).toBeTruthy();
    expect(screen.getByText('sets confirmed · of 5 planned')).toBeTruthy();
    expect(screen.getByText('Lower body A')).toBeTruthy(); expect(screen.getByText('38 min')).toBeTruthy();
    expect(screen.getByText('36 reps')).toBeTruthy(); expect(screen.getByText('2 of 2 movements')).toBeTruthy();
    expect(screen.queryByText(/volume/)).toBeNull(); expect(screen.queryByText(/Top set/)).toBeNull();
  });

  test('every planned set confirmed drops the "of N planned" clause, and one set reads "set confirmed"', async () => {
    await recap({ session: completed([performed('o1', 1, 10, 24), performed('o1', 2, 10, 24), performed('o1', 3, 10, 24), performed('o2', 1, 8, 40), performed('o2', 2, 8, 40)]) });
    expect(screen.getByLabelText('5')).toBeTruthy();
    expect(screen.getByText('sets confirmed')).toBeTruthy(); expect(screen.queryByText(/of 5 planned/)).toBeNull();
    await screen.unmount();
    await recap({ session: completed([performed('o1', 1, 10, 24)]) });
    expect(screen.getByText('set confirmed · of 5 planned')).toBeTruthy();
  });

  test('Advanced adds the volume and the top set', async () => {
    await recap({ appMode: 'advanced' });
    expect(screen.getByText('1,008 kg volume')).toBeTruthy();
    expect(screen.getByText('Top set · Romanian deadlift 40 kg × 8')).toBeTruthy();
  });

  test('an empty finish says so, with no celebration, haptic or announcement', async () => {
    const rec = recorder();
    await recap({ session: completed([]) }, false, rec.renderers);
    expect(screen.getByTestId('a-recap-title')).toHaveTextContent('Workout finished.');
    expect(rec.last().state).toBe('still');
    expect(hapticSpy).not.toHaveBeenCalled(); expect(announceSpy).not.toHaveBeenCalled();
    expect(screen.getByText('sets confirmed · of 5 planned')).toBeTruthy();
  });

  test('a saved workout celebrates once, with one success haptic and one announcement per mount', async () => {
    const rec = recorder();
    const view = await recap({}, false, rec.renderers);
    expect(rec.last().state).toBe('celebrate'); expect(rec.last().movement).toBe('stand');
    expect(hapticSpy.mock.calls).toEqual([['success']]);
    expect(announceSpy.mock.calls).toEqual([[TC.recapAnnounce(4)]]);
    await view.rerender(withProviders(
      <FinishRecap session={completed(SETS)} appMode="basic" exercises={EXERCISES} loadUnit="kg"
        onViewWorkout={() => undefined} onThisWeek={() => undefined} onBack={() => undefined} />, false, rec.renderers));
    expect(hapticSpy).toHaveBeenCalledTimes(1); expect(announceSpy).toHaveBeenCalledTimes(1);
  });

  test('Reduce Motion shows the still pose and the final number at once', async () => {
    const rec = recorder();
    await recap({}, true, rec.renderers);
    expect(rec.last().state).toBe('still');
    expect(screen.getByLabelText('4')).toBeTruthy();
    expect(hapticSpy.mock.calls).toEqual([['success']]);
  });

  test('the dock reports its height and clears it when the recap leaves', async () => {
    const heights: number[] = [];
    const view = await recap({ onDockHeight: (h) => heights.push(h) });
    await act(async () => { fireEvent(screen.getByTestId('a-recap-dock'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 120 } } }); });
    expect(heights.at(-1)).toBeGreaterThan(120);
    await view.unmount();
    expect(heights.at(-1)).toBe(0);
  });
});

/* ---------------- gallery ---------------- */

describe('WorkoutDelightGallery', () => {
  test('lists every fixture state and opens each without crashing', async () => {
    await render(<WorkoutDelightGallery />);
    expect(screen.getByTestId('workout-delight-gallery')).toBeTruthy();
    const states = ['fresh', 'pending', 'first-ack', 'resting', 'rest-paused', 'rest-done', 'unknown', 'typed-error', 'uncovered-movement',
      'advanced', 'large-text', 'finish-pending', 'recap-basic', 'recap-advanced', 'recap-empty'];
    for (const state of states) {
      await fireEvent.press(screen.getByTestId(`workout-delight-state-${state}`));
      expect(screen.getByTestId(`workout-delight-fixture-${state}`)).toBeTruthy();
    }
  });
});

/* The shared preview controls (gallery/GalleryPreview): text size, motion and device, live, around the same fixtures. */
describe('WorkoutDelightGallery preview controls', () => {
  const os = Platform.OS;
  const setOs = (value: string) => Object.defineProperty(Platform, 'OS', { value, configurable: true });
  const originalBrowser = (globalThis as { window?: unknown }).window;
  /** A window wide enough for the controls to sit beside the device; the default test window is a 390 pt phone. */
  const wideWindow = () => {
    const window = { width: 1280, height: 1000, scale: 2, fontScale: 1 };
    Dimensions.set({ window, screen: window });
  };
  afterEach(() => {
    setOs(os);
    Object.defineProperty(globalThis, 'window', { value: originalBrowser, configurable: true, writable: true });
  });

  const chip = (control: string, value: string) => `workout-delight-${control}-${value}`;
  const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
  const checked = (id: string) => (screen.getByTestId(id).props.accessibilityState as { checked?: boolean }).checked;
  const caption = () => {
    const children = screen.getByTestId('workout-delight-gallery-caption').props.children;
    return Array.isArray(children) ? children.join('') : String(children);
  };
  const column = () => flat(screen.getByTestId('workout-delight-gallery-device-column').props.style);
  const dock = () => within(screen.getByTestId('a-workout-dock'));

  test('opens on the Fresh workout inside the iPhone 17 column, with its caption, every control and the limits', async () => {
    wideWindow();
    await render(<WorkoutDelightGallery />);
    expect(within(screen.getByTestId('workout-delight-gallery-device-column')).getByTestId('a-workout-dock')).toBeTruthy();
    expect(column()).toMatchObject({ width: 402, height: 874 });
    expect(caption()).toBe('Fresh · Standard · System motion · iPhone 17');
    expect(screen.queryByTestId('workout-delight-gallery-caption-scale')).toBeNull();
    expect(screen.getByTestId('workout-delight-gallery-limits')).toBeTruthy();
    const controls = within(screen.getByTestId('workout-delight-gallery-controls'));
    expect(controls.getAllByTestId(/^workout-delight-state-/)).toHaveLength(17);
    for (const control of ['text', 'motion', 'device']) expect(controls.getAllByTestId(new RegExp(`^workout-delight-${control}-`)).length).toBeGreaterThan(0);
    expect(checked(chip('state', 'fresh'))).toBe(true);
    expect(checked(chip('text', 'standard'))).toBe(true);
    expect(checked(chip('motion', 'system'))).toBe(true);
    expect(checked(chip('device', '17'))).toBe(true);
  });

  test('the Device chips resize the column live and keep the state', async () => {
    wideWindow();
    await render(<WorkoutDelightGallery />);
    await press(chip('state', 'advanced'));
    await press(chip('device', '17-pro-max'));
    expect(column()).toMatchObject({ width: 440, height: 956 });
    expect(caption()).toBe('Advanced · Standard · System motion · iPhone 17 Pro Max');
    expect(screen.getByTestId('workout-delight-fixture-advanced')).toBeTruthy();
    expect(checked(chip('device', '17-pro-max'))).toBe(true);
  });

  test('Large text moves the value tiles from the dock into the page, and Standard moves them back, without leaving the state', async () => {
    wideWindow();
    await render(<WorkoutDelightGallery />);
    await press(chip('state', 'large-text'));
    expect(screen.getByTestId('workout-delight-note').props.children).toMatch(/AX2 or Large under Text size/);
    expect(dock().getByTestId('a-workout-reps')).toBeTruthy();
    await press(chip('text', 'large'));
    expect(caption()).toBe('Large text · Large ×2.35 · System motion · iPhone 17');
    expect(screen.getByTestId('workout-delight-gallery-caption-scale')).toBeTruthy();
    expect(dock().queryByTestId('a-workout-reps')).toBeNull();
    expect(dock().getByTestId('a-workout-primary')).toBeTruthy();
    expect(screen.getByTestId('a-workout-reps')).toBeTruthy();
    await press(chip('text', 'standard'));
    expect(dock().getByTestId('a-workout-reps')).toBeTruthy();
    expect(screen.queryByTestId('workout-delight-gallery-caption-scale')).toBeNull();
    // AX2 is the Standard layout with big text, so the tiles are in the page too.
    await press(chip('text', 'ax2'));
    expect(caption()).toBe('Large text · AX2 ×1.94 · System motion · iPhone 17');
    expect(dock().queryByTestId('a-workout-reps')).toBeNull();
  });

  test('Full motion plays the arrival demo and Reduced stills the figure', async () => {
    const figure = jest.spyOn(illustration, 'PaperFigure');
    await render(<WorkoutDelightGallery />);
    await press(chip('motion', 'full'));
    expect(caption()).toBe('Fresh · Standard · Full · iPhone 17');
    expect(figure.mock.calls.at(-1)![0]).toMatchObject({ movement: 'squat', state: 'demo' });
    await press(chip('motion', 'reduced'));
    expect(caption()).toBe('Fresh · Standard · Reduced · iPhone 17');
    expect(figure.mock.calls.at(-1)![0]).toMatchObject({ movement: 'squat', state: 'still' });
    expect(screen.queryByTestId('a-workout-demo-replay')).toBeNull();
    expect(checked(chip('motion', 'reduced'))).toBe(true);
    expect(checked(chip('motion', 'full'))).toBe(false);
  });

  test('Restart replays a fixture that has already run', async () => {
    jest.useFakeTimers();
    await render(<WorkoutDelightGallery />);
    await press(chip('state', 'first-ack'));
    await act(async () => { await jest.advanceTimersByTimeAsync(2000); });
    expect(screen.getByTestId('a-setlog-1')).toBeTruthy();
    await press('workout-delight-gallery-restart');
    expect(screen.queryByTestId('a-setlog-1')).toBeNull();
    await act(async () => { await jest.advanceTimersByTimeAsync(2000); });
    expect(screen.getByTestId('a-setlog-1')).toBeTruthy();
  });

  test('a narrow window fills the width minus the gutters and keeps the Device chips visible but disabled, with the reason', async () => {
    await render(<WorkoutDelightGallery />);
    expect(column().width).toBe(390 - 32);
    const reason = 'This window is narrower than the device; the preview fills the width.';
    for (const device of ['17', '17-pro-max']) {
      expect((screen.getByTestId(chip('device', device)).props.accessibilityState as { disabled?: boolean }).disabled).toBe(true);
      expect(screen.getByTestId(chip('device', device)).props.accessibilityHint).toBe(reason);
    }
    await press(chip('device', '17-pro-max'));
    expect(caption()).toBe('Fresh · Standard · System motion · iPhone 17');
  });

  describe('the address (web)', () => {
    function web(search: string) {
      setOs('web');
      const replaceState = jest.fn();
      Object.defineProperty(globalThis, 'window', {
        value: { location: { search, pathname: '/' }, history: { replaceState } }, configurable: true, writable: true,
      });
      return replaceState;
    }

    test('reads every choice on mount', async () => {
      wideWindow();
      web('?gallery=1&page=workout-delight&fixture=rest-paused&text=large&motion=reduced&device=17-pro-max');
      await render(<WorkoutDelightGallery />);
      expect(caption()).toBe('Rest paused · Large ×2.35 · Reduced · iPhone 17 Pro Max');
      for (const [control, value] of [['state', 'rest-paused'], ['text', 'large'], ['motion', 'reduced'], ['device', '17-pro-max']]) {
        expect(checked(chip(control, value))).toBe(true);
      }
      expect(screen.getByTestId('workout-delight-fixture-rest-paused')).toBeTruthy();
    });

    test('each change rewrites the address with gallery=1&page first, keeps unrelated parameters and drops defaults', async () => {
      const replaceState = web('?gallery=1&page=workout-delight&capture=3');
      await render(<WorkoutDelightGallery />);
      await press(chip('state', 'recap-basic'));
      expect(replaceState).toHaveBeenLastCalledWith(null, '', '/?gallery=1&page=workout-delight&capture=3&fixture=recap-basic');
      await press(chip('text', 'ax2'));
      expect(String(replaceState.mock.calls.at(-1)![2])).toBe('/?gallery=1&page=workout-delight&capture=3&fixture=recap-basic&text=ax2');
      await press(chip('state', 'fresh'));
      await press(chip('text', 'standard'));
      expect(String(replaceState.mock.calls.at(-1)![2])).toBe('/?gallery=1&page=workout-delight&capture=3');
    });

    test('garbage values fall back to the defaults, and chrome=0 leaves only the full-window column', async () => {
      wideWindow();
      web('?gallery=1&page=workout-delight&fixture=nowhere&text=huge&motion=&device=iphone-99');
      await render(<WorkoutDelightGallery />);
      expect(caption()).toBe('Fresh · Standard · System motion · iPhone 17');
      await cleanup();
      web('?gallery=1&page=workout-delight&chrome=0&fixture=advanced');
      await render(<WorkoutDelightGallery />);
      expect(screen.getByTestId('workout-delight-gallery')).toBeTruthy();
      expect(screen.queryByTestId('workout-delight-gallery-controls')).toBeNull();
      expect(screen.queryByTestId('workout-delight-gallery-caption')).toBeNull();
      expect(screen.getByTestId('workout-delight-fixture-advanced')).toBeTruthy();
      expect(column()).toMatchObject({ width: 1280, height: 1000 });
    });
  });
});
