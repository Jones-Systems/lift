// FPL-11 workout execution polish: a typed entry is never silently thrown away (ValueTile), a movement change is one
// motion and scrolling only renders at the figure's edge (WorkoutScreen), the rest bar's grouped controls and its single
// completion beat (RestBar), and the recap that is spoken exactly once, by moving focus to its title (FinishRecap).
// The Reanimated mock recreates shared values on every render and resolves animations to their target, so motion
// assertions here are render-time facts (a style at mount, a call), never frames. Nothing here shows how the motion
// or haptics feel on a device.
import React, { type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions, StyleSheet, View } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { AppMode, Exercise, PerformedSet, WorkoutSession } from '../../src/api/domain';
import type { FormResources } from '../../src/api/resources';
import { IllustrationProvider, type FigureRendererProps, type IllustrationRenderer } from '../../src/features/shared/illustration';
import * as motion from '../../src/features/shared/motion';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { TC } from '../../src/features/training/copy';
import { FinishRecap, RECAP_FOCUS_DELAY_MS, recapTitleLabel } from '../../src/features/training/FinishRecap';
import { RestBar } from '../../src/features/training/RestBar';
import { createRestController, type RestTiming } from '../../src/features/training/source-rest';
import { stepperHaptic, ValueTile } from '../../src/features/training/ValueTile';
import { useSetBeats } from '../../src/features/training/useSetBeats';
import { useWorkout } from '../../src/features/training/useWorkout';
import { WorkoutDelightGallery } from '../../src/features/training/WorkoutDelightGallery';
import { WorkoutScreen } from '../../src/features/training/WorkoutScreen';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

// The test renderer has no native tags, so findNodeHandle would return null and focus could never be observed.
// `mockNodeHandle` null restores that (focus cannot be placed).
let mockNodeHandle: number | null = 7;
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({
  ...jest.requireActual<object>('react-native/Libraries/ReactNative/RendererProxy'),
  findNodeHandle: (ref: unknown) => (ref && mockNodeHandle !== null ? mockNodeHandle : null),
}));

/* ---------------- environment ---------------- */

const originalWindow = Dimensions.get('window');
const originalScreen = Dimensions.get('screen');
const setWindow = (fontScale: number, height = 844) => {
  Dimensions.set({ window: { width: 390, height, scale: 3, fontScale }, screen: { width: 390, height, scale: 3, fontScale } });
};
const AT = '2026-11-02T09:00:00.000Z';
const flat = (style: unknown) => StyleSheet.flatten(style as never) as Record<string, unknown>;
const settle = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };

const exercise = (id: string, name: string): Exercise => ({ id, name, loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] });
const EXERCISES: Record<string, Exercise> = {
  'goblet-squat': exercise('goblet-squat', 'Goblet squat'),
  'romanian-deadlift': exercise('romanian-deadlift', 'Romanian deadlift'),
};
const item = (id: string, exerciseId: string, setTarget: number, repMin: number, repMax: number, targetKg: number) => ({ id, exerciseId, setTarget, repMin, repMax, targetKg });
const performed = (occurrenceId: string, setNumber: number, reps: number, weightKg: number): PerformedSet => ({
  id: `${occurrenceId}-s${setNumber}`, occurrenceId, setNumber, reps, weightKg, status: 'confirmed', createdAt: AT, updatedAt: AT, revision: 1,
});
const PLAN = [item('i1', 'goblet-squat', 3, 8, 12, 24), item('i2', 'romanian-deadlift', 2, 8, 10, 40)];
function makeSession(sets: PerformedSet[] = [], extra: Partial<WorkoutSession> = {}): WorkoutSession {
  return {
    id: 'session-1', planId: 'plan-1', planRevision: 1, status: 'active', revision: 4,
    planSnapshot: { name: 'Lower body A', minutes: 40, items: PLAN },
    occurrences: PLAN.map((it, position) => ({ id: `o${position + 1}`, itemId: it.id, exerciseId: it.exerciseId, position, target: it })),
    sets, startedAt: AT, completedAt: null, ...extra,
  };
}
function makeResources() {
  const resources = {
    addSet: jest.fn(async (value: WorkoutSession, set: PerformedSet) => ({
      set: { ...set, id: `${set.occurrenceId}-s${set.setNumber}`, revision: 1, createdAt: AT, updatedAt: AT }, sessionRevision: value.revision + 1,
    })),
    editSet: jest.fn(), voidSet: jest.fn(),
    completeWorkout: jest.fn(async (value: WorkoutSession) => ({ ...value, status: 'completed' as const, revision: value.revision + 1, completedAt: AT })),
    workout: jest.fn(async () => makeSession()),
    cues: jest.fn(async (exerciseId: string) => ({
      revision: 1, exerciseId, kept: [], rejected: [], order: [], replacementRequested: [], requiredConstraints: [], availableCues: [],
    })),
  };
  return resources as typeof resources & FormResources;
}
function makeClock() {
  let time = 1000; const subscribers = new Set<() => void>();
  const timing: RestTiming = {
    now: () => time, wallNow: () => time,
    subscribe: (tick) => { subscribers.add(tick); return () => { subscribers.delete(tick); }; },
  };
  return { timing, advance: async (ms: number) => { time += ms; await act(async () => { [...subscribers].forEach((tick) => tick()); }); } };
}
const withProviders = (ui: ReactElement, reduceMotion = false, renderers?: readonly IllustrationRenderer[]) => (
  <MotionProvider reduceMotion={reduceMotion}><IllustrationProvider renderers={renderers}>{ui}</IllustrationProvider></MotionProvider>
);
function recorder() {
  const seen: FigureRendererProps[] = [];
  const renderer: IllustrationRenderer = {
    id: 'recorder', supports: () => true,
    Figure: (props) => { seen.push(props); return <View testID={props.testID ?? 'recorded-figure'} />; },
  };
  return { renderers: [renderer] as const, seen };
}

let hapticSpy: jest.SpiedFunction<typeof motion.haptic>;
let announceSpy: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibility>;
let focusSpy: jest.SpiedFunction<typeof AccessibilityInfo.setAccessibilityFocus>;
beforeEach(() => {
  setWindow(1, 844);
  mockNodeHandle = 7;
  hapticSpy = jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  // The RN jest setup already mocks AccessibilityInfo, so spyOn returns that same mock every test: clear it.
  announceSpy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  announceSpy.mockClear(); announceSpy.mockImplementation(() => undefined);
  focusSpy = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus');
  focusSpy.mockClear(); focusSpy.mockImplementation(() => undefined);
});
afterEach(() => {
  jest.useRealTimers();
  Dimensions.set({ window: originalWindow, screen: originalScreen });
});

/* ---------------- ValueTile: the typed entry is kept ---------------- */

describe('ValueTile keeps what was typed', () => {
  /** A tile whose draft follows `onChange`, like the workout screen. */
  const controlled = (props: Partial<React.ComponentProps<typeof ValueTile>> & { start: number }) => {
    const { start, ...rest } = props;
    const handlers = { onChange: jest.fn(), onValidityChange: jest.fn(), onEditingChange: jest.fn() };
    function Harness(extra: Partial<React.ComponentProps<typeof ValueTile>>) {
      const [value, setValue] = React.useState(start);
      return (
        <ValueTile kind="reps" label="Reps" unit="kg" testID="a-workout-reps" {...rest} {...extra} value={value}
          onChange={(next) => { handlers.onChange(next); setValue(next); }}
          onValidityChange={handlers.onValidityChange} onEditingChange={handlers.onEditingChange} />
      );
    }
    return { ...handlers, ui: (extra: Partial<React.ComponentProps<typeof ValueTile>> = {}) => withProviders(<Harness {...extra} />) };
  };
  const typeThenLeave = async (text: string, testID = 'a-workout-reps') => {
    await fireEvent.press(screen.getByTestId(`${testID}-value`));
    await fireEvent.changeText(screen.getByTestId(`${testID}-input`), text);
    await fireEvent(screen.getByTestId(`${testID}-input`), 'blur');
  };

  test('an out-of-range entry stays on the tile with its message, a fix hint and a reset chip; Confirm stays blocked', async () => {
    const t = controlled({ start: 10 }); await render(t.ui());
    await typeThenLeave('500');
    expect(screen.getByTestId('a-workout-reps-held')).toHaveTextContent('500');
    expect(screen.getByTestId('a-workout-reps-error')).toBeTruthy();
    expect(screen.getByText(TC.entryRepsRange)).toBeTruthy();
    const value = screen.getByTestId('a-workout-reps-value');
    expect(value.props.accessibilityLabel).toBe(`Reps, 500. ${TC.entryRepsRange}`);
    expect(value.props.accessibilityHint).toBe(TC.valueTileFixHint);
    expect(screen.getByLabelText(TC.entryResetA11y('reps', '10'))).toBeTruthy();
    expect(t.onValidityChange).toHaveBeenLastCalledWith(false);
    expect(t.onEditingChange).toHaveBeenLastCalledWith(false);
    expect(t.onChange).not.toHaveBeenCalled();
  });

  test('the error message is announced once, when it appears, not again when the field closes', async () => {
    const t = controlled({ start: 10 }); await render(t.ui());
    await typeThenLeave('500');
    expect(announceSpy.mock.calls.filter(([text]) => text === TC.entryRepsRange)).toHaveLength(1);
  });

  test('the held entry is drawn in the error ink and the numeral is tabular', async () => {
    const t = controlled({ start: 10 }); await render(t.ui());
    expect(flat(screen.getByText('10').props.style).fontVariant).toEqual(['tabular-nums']);
    await typeThenLeave('500');
    const held = flat(screen.getByTestId('a-workout-reps-held').props.style);
    expect(held.fontVariant).toEqual(['tabular-nums']);
    expect(held.color).toBe(flat(screen.getByText(TC.entryRepsRange).props.style).color);
  });

  test('tapping the held value reopens the field with exactly what was typed, message intact', async () => {
    const t = controlled({ start: 10 }); await render(t.ui());
    await typeThenLeave('1a');
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    expect(screen.getByTestId('a-workout-reps-input').props.value).toBe('1a');
    expect(screen.getByText(TC.entryInvalid)).toBeTruthy();
    expect(t.onEditingChange).toHaveBeenLastCalledWith(true);
    expect(t.onValidityChange).toHaveBeenLastCalledWith(false);
    await fireEvent.changeText(screen.getByTestId('a-workout-reps-input'), '12');
    expect(t.onChange).toHaveBeenLastCalledWith(12); expect(t.onValidityChange).toHaveBeenLastCalledWith(true);
  });

  test('one tap on the reset chip puts the last valid value back, frees Confirm and moves focus to the value', async () => {
    const t = controlled({ start: 10 }); await render(t.ui());
    await typeThenLeave('500');
    focusSpy.mockClear(); hapticSpy.mockClear();
    await fireEvent.press(screen.getByTestId('a-workout-reps-reset'));
    expect(screen.queryByTestId('a-workout-reps-held')).toBeNull();
    expect(screen.queryByTestId('a-workout-reps-reset')).toBeNull();
    expect(screen.queryByText(TC.entryRepsRange)).toBeNull();
    expect(within(screen.getByTestId('a-workout-reps-value')).getByText('10')).toBeTruthy();
    expect(t.onValidityChange).toHaveBeenLastCalledWith(true);
    expect(t.onChange).not.toHaveBeenCalled();
    expect(hapticSpy.mock.calls).toEqual([['selection']]);
    expect(focusSpy).toHaveBeenCalledWith(7);
  });

  test('the reset chip also works while typing: the field stays open with the last valid value', async () => {
    const t = controlled({ start: 10 }); await render(t.ui());
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    await fireEvent.changeText(screen.getByTestId('a-workout-reps-input'), '101');
    await fireEvent.press(screen.getByTestId('a-workout-reps-reset'));
    expect(screen.getByTestId('a-workout-reps-input').props.value).toBe('10');
    expect(screen.queryByText(TC.entryRepsRange)).toBeNull();
    expect(t.onValidityChange).toHaveBeenLastCalledWith(true);
  });

  test('an empty entry has nothing to lose: leaving it shows the last valid value and is valid again', async () => {
    const t = controlled({ start: 10 }); await render(t.ui());
    await typeThenLeave('');
    expect(screen.queryByTestId('a-workout-reps-held')).toBeNull();
    expect(within(screen.getByTestId('a-workout-reps-value')).getByText('10')).toBeTruthy();
    expect(t.onValidityChange).toHaveBeenLastCalledWith(true);
    expect(screen.queryByTestId('a-workout-reps-reset')).toBeNull();
  });

  test('a stepper replaces a held entry, stepping from the last valid value', async () => {
    const t = controlled({ start: 10 }); await render(t.ui());
    await typeThenLeave('500');
    await fireEvent.press(screen.getByTestId('a-workout-reps-decrease'));
    expect(t.onChange).toHaveBeenLastCalledWith(9);
    expect(screen.queryByTestId('a-workout-reps-held')).toBeNull();
    expect(within(screen.getByTestId('a-workout-reps-value')).getByText('9')).toBeTruthy();
    expect(t.onValidityChange).toHaveBeenLastCalledWith(true);
  });

  test('a held weight in pounds names the shown maximum and resets to the shown pounds', async () => {
    const t = controlled({ start: 20, kind: 'load', label: 'Weight, lb', unit: 'lb', testID: 'a-workout-weight' }); await render(t.ui());
    await typeThenLeave('2000', 'a-workout-weight');
    expect(screen.getByTestId('a-workout-weight-held')).toHaveTextContent('2000');
    expect(screen.getByText(TC.entryLoadRange('1,102', 'lb'))).toBeTruthy();
    expect(screen.getByLabelText(TC.entryResetA11y('weight', '44'))).toBeTruthy(); // 20 kg, shown in whole pounds
  });

  test('a new draft (another movement) drops the held entry and reports the tile valid', async () => {
    const t = controlled({ start: 10 });
    const view = await render(t.ui({ resetKey: 'o1' }));
    await typeThenLeave('500');
    await view.rerender(t.ui({ resetKey: 'o2' }));
    expect(screen.queryByTestId('a-workout-reps-held')).toBeNull();
    expect(screen.queryByText(TC.entryRepsRange)).toBeNull();
    expect(t.onValidityChange).toHaveBeenLastCalledWith(true);
  });

  test('a new draft while typing closes the field and reports not editing', async () => {
    const t = controlled({ start: 10 });
    const view = await render(t.ui({ resetKey: 'o1' }));
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    await view.rerender(t.ui({ resetKey: 'o2' }));
    expect(screen.queryByTestId('a-workout-reps-input')).toBeNull();
    expect(t.onEditingChange).toHaveBeenLastCalledWith(false);
  });

  test('a tile that unmounts while holding an invalid entry never leaves Confirm blocked', async () => {
    const t = controlled({ start: 10 }); const view = await render(t.ui());
    await typeThenLeave('500');
    expect(t.onValidityChange).toHaveBeenLastCalledWith(false);
    await view.unmount();
    expect(t.onValidityChange).toHaveBeenLastCalledWith(true);
  });

  test('a seeded entry (gallery) mounts held and reported invalid; a valid seed is ignored', async () => {
    const t = controlled({ start: 10 });
    const view = await render(t.ui({ initialHeld: '500' }));
    expect(screen.getByTestId('a-workout-reps-held')).toHaveTextContent('500');
    expect(t.onValidityChange).toHaveBeenLastCalledWith(false);
    await view.unmount();
    const ok = controlled({ start: 10 }); await render(ok.ui({ initialHeld: '12' }));
    expect(screen.queryByTestId('a-workout-reps-held')).toBeNull();
    expect(ok.onValidityChange).not.toHaveBeenCalled();
  });

  test('stepper haptics: a tick per step, a firmer detent on a bound, and no smear for a hammered button', () => {
    expect(stepperHaptic(false, 1, 1000, null)).toBe('selection');
    expect(stepperHaptic(true, -1, 1000, null)).toBe('light');
    expect(stepperHaptic(false, 1, 1000 + motion.motionDuration.press - 1, { at: 1000, delta: 1 })).toBeNull();
    expect(stepperHaptic(false, 1, 1000 + motion.motionDuration.press, { at: 1000, delta: 1 })).toBe('selection');
    expect(stepperHaptic(false, -1, 1001, { at: 1000, delta: 1 })).toBe('selection');
  });

  test('stepping onto a bound gives the light detent', async () => {
    const t = controlled({ start: 1 }); await render(t.ui());
    await fireEvent.press(screen.getByTestId('a-workout-reps-decrease'));
    expect(t.onChange).toHaveBeenLastCalledWith(0);
    expect(hapticSpy.mock.calls).toEqual([['light']]);
  });

  test('focus and error share one ring that never changes the field padding', async () => {
    const t = controlled({ start: 10 }); await render(t.ui());
    const padding = () => flat(screen.getByTestId('a-workout-reps').props.style).padding;
    const before = padding();
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    expect(padding()).toBe(before);
    await fireEvent.changeText(screen.getByTestId('a-workout-reps-input'), '500');
    expect(padding()).toBe(before);
    expect(flat(screen.getByTestId('a-workout-reps-ring').props.style).borderColor)
      .toBe(flat(screen.getByText(TC.entryRepsRange).props.style).color);
  });
});

/* ---------------- WorkoutScreen ---------------- */

type HarnessProps = { initial: WorkoutSession; resources: FormResources; appMode?: AppMode; restTiming?: RestTiming };
function Harness({ initial, resources, appMode = 'basic', restTiming }: HarnessProps) {
  const beats = useSetBeats({ initial, presented: true });
  const workout = useWorkout({
    resources, initial, onUnauthenticated: () => undefined, onCompleted: () => undefined, onChanged: () => undefined, onAcknowledged: beats.onAcknowledged,
  });
  return (
    <WorkoutScreen resources={resources} appMode={appMode} workout={workout} exercises={EXERCISES} loadUnit="kg" stats={null}
      onLeave={() => undefined} onOpenCues={() => undefined} presented beat={beats.beat} restTiming={restTiming} />
  );
}
const mount = async (props: HarnessProps, renderers?: readonly IllustrationRenderer[]) => {
  const result = await render(withProviders(<Harness {...props} />, false, renderers));
  await settle();
  return result;
};
type Node = ReturnType<typeof screen.getByTestId>;
const descendants = (node: Node): Node[] => (node.children as unknown as Node[]).flatMap((child) => (typeof child === 'string' ? [] : [child, ...descendants(child)]));
const scroller = () => descendants(screen.getByTestId('screen-workout')).find((node) => typeof node.props.onScroll === 'function')!;
const scrollTo = async (y: number) => { await fireEvent.scroll(scroller(), { nativeEvent: { contentOffset: { x: 0, y } } }); };
const layoutStage = async () => {
  await fireEvent(screen.getByTestId('a-workout-stage'), 'layout', { nativeEvent: { layout: { x: 0, y: 52, width: 390, height: 300 } } });
};
const goTo = async (name: string, done: number, target: number) => {
  await fireEvent.press(screen.getByTestId('a-all-movements'));
  await fireEvent.press(screen.getByText(`${name} · ${done} of ${target}`));
  await settle();
};
const headingOpacity = () => flat(screen.getByTestId('a-workout-heading').props.style).opacity;

describe('WorkoutScreen typed entries', () => {
  test('a held entry keeps Confirm blocked after the keyboard goes; reset frees it and Confirm logs the last valid value', async () => {
    const resources = makeResources();
    await mount({ initial: makeSession(), resources });
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    await fireEvent.changeText(screen.getByTestId('a-workout-reps-input'), '999');
    await fireEvent(screen.getByTestId('a-workout-reps-input'), 'blur');
    expect(screen.getByTestId('a-workout-primary').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByLabelText(`${TC.confirm}. ${TC.entryFixFirst}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-workout-reps-reset'));
    await fireEvent.press(screen.getByTestId('a-workout-primary')); await settle();
    expect((resources.addSet as jest.Mock).mock.calls[0][1]).toMatchObject({ reps: 12, weightKg: 24 });
  });

  test('moving to another movement drops a held entry, so the next movement is never blocked by it', async () => {
    await mount({ initial: makeSession(), resources: makeResources() });
    await fireEvent.press(screen.getByTestId('a-workout-reps-value'));
    await fireEvent.changeText(screen.getByTestId('a-workout-reps-input'), '999');
    await fireEvent(screen.getByTestId('a-workout-reps-input'), 'blur');
    await goTo('Romanian deadlift', 0, 2);
    expect(screen.getByText('Romanian deadlift')).toBeTruthy();
    expect(screen.queryByTestId('a-workout-reps-held')).toBeNull();
    expect(screen.getByTestId('a-workout-primary').props.accessibilityState ?? {}).not.toMatchObject({ disabled: true });
  });
});

describe('WorkoutScreen movement choreography', () => {
  test('scrolling renders nothing until the figure crosses the edge of the viewport', async () => {
    const rec = recorder();
    await mount({ initial: makeSession(), resources: makeResources() }, rec.renderers);
    await layoutStage();
    const renders = rec.seen.length;
    for (const y of [10, 40, 120, 200]) await scrollTo(y);
    expect(rec.seen.length).toBe(renders);
    await scrollTo(400); // past the figure's bottom (352) less the slack
    expect(rec.seen.length).toBeGreaterThan(renders);
    const crossed = rec.seen.length;
    for (const y of [420, 480, 600]) await scrollTo(y);
    expect(rec.seen.length).toBe(crossed);
  });

  test('with the heading in view, a movement change is the heading rising in; the first arrival never animates', async () => {
    await mount({ initial: makeSession(), resources: makeResources() });
    expect(headingOpacity()).toBe(1);
    await goTo('Romanian deadlift', 0, 2);
    expect(headingOpacity()).toBe(0); // mounted at the start of its rise
  });

  test('scrolled away, the scroll back to the top carries the change and the heading does not animate as well', async () => {
    await mount({ initial: makeSession(), resources: makeResources() });
    await layoutStage();
    await scrollTo(400);
    await goTo('Romanian deadlift', 0, 2);
    expect(headingOpacity()).toBe(1);
  });

  test('the figure stays mounted across movements and replays its arrival instead of being remounted', async () => {
    const rec = recorder();
    await mount({ initial: makeSession(), resources: makeResources() }, rec.renderers);
    const figure = screen.getByTestId('a-workout-figure');
    await goTo('Romanian deadlift', 0, 2);
    expect(screen.getByTestId('a-workout-figure')).toBe(figure);
    expect(rec.seen[rec.seen.length - 1].movement).toBe('hinge');
  });
});

/* ---------------- RestBar ---------------- */

describe('RestBar controls and completion beat', () => {
  function bar(seconds = 90) {
    const clock = makeClock();
    const listeners = new Set<() => void>();
    const controller = createRestController(() => seconds, () => true, () => listeners.forEach((l) => l()), clock.timing);
    const store = { subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; }, snapshot: () => controller.snapshot() };
    const handlers = { onPause: jest.fn(), onResume: jest.fn(), onAdjust: jest.fn(), onSkip: jest.fn() };
    const element = (props: Partial<React.ComponentProps<typeof RestBar>> = {}, reduceMotion = false) => withProviders(
      <RestBar store={store} epoch={1} announceKey={1} saveState="saved" originSetNumber={2} readyLabel={TC.restReady(3)}
        presented {...handlers} {...props} />, reduceMotion,
    );
    return { clock, controller, handlers, element };
  }
  const kicks = (spring: jest.SpiedFunction<typeof Reanimated.withSpring>) =>
    spring.mock.calls.filter(([, config]) => (config as { velocity?: number } | undefined)?.velocity !== undefined);

  test('−15s and +15s share one capsule; Skip is the quiet control', async () => {
    const b = bar(); b.controller.start('o1'); await render(b.element());
    const pair = within(screen.getByTestId('a-rest-adjust'));
    expect(pair.getByTestId('a-rest-sub')).toBeTruthy(); expect(pair.getByTestId('a-rest-add')).toBeTruthy();
    expect(flat(screen.getByTestId('a-rest-skip').props.style).backgroundColor)
      .not.toBe(flat(screen.getByTestId('a-rest-pause').props.style).backgroundColor);
  });

  test('every control press is one selection tick and calls back once', async () => {
    const b = bar(); b.controller.start('o1'); await render(b.element());
    for (const id of ['sub', 'add', 'pause', 'skip']) await fireEvent.press(screen.getByTestId(`a-rest-${id}`));
    expect(hapticSpy.mock.calls).toEqual([['selection'], ['selection'], ['selection'], ['selection']]);
    expect(b.handlers.onAdjust.mock.calls).toEqual([[-15], [15]]);
    expect(b.handlers.onPause).toHaveBeenCalledTimes(1); expect(b.handlers.onSkip).toHaveBeenCalledTimes(1);
  });

  test('large text keeps the even two-by-two grid without the pair', async () => {
    setWindow(2);
    const b = bar(); b.controller.start('o1'); await render(b.element());
    expect(screen.queryByTestId('a-rest-adjust')).toBeNull();
    for (const id of ['sub', 'add', 'pause', 'skip']) expect(flat(screen.getByTestId(`a-rest-${id}`).props.style).flexBasis).toBe('45%');
  });

  test('the end of a rest is one beat: the ring closes with a check, one kick, one light haptic, one announcement', async () => {
    const spring = jest.spyOn(Reanimated, 'withSpring');
    const b = bar(1); b.controller.start('o1');
    const view = await render(b.element());
    expect(screen.queryByTestId('a-rest-ring-done')).toBeNull();
    hapticSpy.mockClear();
    await b.clock.advance(1000);
    expect(hapticSpy.mock.calls).toEqual([['light']]);
    expect(announceSpy.mock.calls.filter(([text]) => text === TC.restDone)).toHaveLength(1);
    expect(kicks(spring)).toHaveLength(1);
    expect(screen.getByTestId('a-rest-ring').props.accessibilityValue).toMatchObject({ now: 100 });
    await view.rerender(b.element({ saveState: 'not-confirmed' }));
    await b.clock.advance(1000);
    expect(hapticSpy.mock.calls).toEqual([['light']]);
    expect(kicks(spring)).toHaveLength(1);
  });

  test('a rest that ends while the workout is hidden stays silent and still, and never buzzes later', async () => {
    const spring = jest.spyOn(Reanimated, 'withSpring');
    const b = bar(1); b.controller.start('o1');
    const view = await render(b.element({ presented: false }));
    hapticSpy.mockClear();
    await b.clock.advance(1000);
    await view.rerender(b.element({ presented: true }));
    expect(hapticSpy).not.toHaveBeenCalled();
    expect(announceSpy).not.toHaveBeenCalledWith(TC.restDone);
    expect(kicks(spring)).toHaveLength(0);
  });

  test('Reduce Motion keeps the haptic, the announcement and the closed ring, but drops the kick', async () => {
    const spring = jest.spyOn(Reanimated, 'withSpring');
    const b = bar(1); b.controller.start('o1');
    await render(b.element({}, true));
    hapticSpy.mockClear();
    await b.clock.advance(1000);
    expect(hapticSpy.mock.calls).toEqual([['light']]);
    expect(announceSpy).toHaveBeenCalledWith(TC.restDone);
    expect(kicks(spring)).toHaveLength(0);
    expect(screen.getByTestId('a-rest-ring').props.accessibilityValue).toMatchObject({ now: 100 });
  });
});

/* ---------------- FinishRecap ---------------- */

describe('FinishRecap speaks once', () => {
  const completed = (sets: PerformedSet[]) => makeSession(sets, { status: 'completed', completedAt: '2026-11-02T09:38:00.000Z' });
  const SETS = [performed('o1', 1, 10, 24), performed('o1', 2, 10, 24), performed('o1', 3, 8, 26), performed('o2', 1, 8, 40)];
  beforeEach(() => { jest.useFakeTimers(); });
  const element = (sets = SETS, reduceMotion = false) => withProviders(
    <FinishRecap session={completed(sets)} appMode="basic" exercises={EXERCISES} loadUnit="kg"
      onViewWorkout={() => undefined} onThisWeek={() => undefined} onBack={() => undefined} />, reduceMotion);
  const advance = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };

  test('after the screen arrives, focus moves to the title, whose label is the recap; nothing is announced as well', async () => {
    await render(element());
    expect(focusSpy).not.toHaveBeenCalled();
    await advance(RECAP_FOCUS_DELAY_MS);
    expect(focusSpy.mock.calls).toEqual([[7]]);
    expect(announceSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId('a-recap-heading').props.accessibilityLabel).toBe(TC.recapAnnounce(4));
    expect(screen.getByTestId('a-recap-title')).toHaveTextContent(TC.recapTitle);
    expect(recapTitleLabel(4)).toBe(TC.recapAnnounce(4));
  });

  test('when focus cannot be placed, the same sentence is announced instead, exactly once', async () => {
    mockNodeHandle = null;
    const view = await render(element());
    await advance(2000);
    expect(focusSpy).not.toHaveBeenCalled();
    expect(announceSpy.mock.calls).toEqual([[TC.recapAnnounce(4)]]);
    await view.rerender(element());
    await advance(2000);
    expect(announceSpy).toHaveBeenCalledTimes(1);
  });

  test('a rerender never moves focus or celebrates again', async () => {
    const view = await render(element());
    await advance(2000);
    await view.rerender(element());
    await advance(2000);
    expect(focusSpy).toHaveBeenCalledTimes(1);
    expect(hapticSpy.mock.calls).toEqual([['success']]);
  });

  test('leaving before the screen has arrived neither focuses nor announces', async () => {
    const view = await render(element());
    await view.unmount();
    await advance(2000);
    expect(focusSpy).not.toHaveBeenCalled(); expect(announceSpy).not.toHaveBeenCalled();
  });

  test('an empty finish focuses its plain title and has no haptic or announcement', async () => {
    await render(element([]));
    await advance(2000);
    expect(focusSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('a-recap-heading').props.accessibilityLabel).toBe(TC.recapTitleEmpty);
    expect(hapticSpy).not.toHaveBeenCalled(); expect(announceSpy).not.toHaveBeenCalled();
  });

  test('the count rolls up once its panel has entered; its spoken value is the final number throughout', async () => {
    await render(element());
    expect(screen.getByTestId('a-recap-sets')).toHaveTextContent('0');
    expect(screen.getByLabelText('4')).toBeTruthy();
    await advance(motion.staggerDelay(2, false)); // the panel's entrance delay: the roll starts here
    expect(screen.getByTestId('a-recap-sets')).toHaveTextContent('0');
    await advance(2000);
    expect(screen.getByTestId('a-recap-sets')).toHaveTextContent('4');
  });

  test('Reduce Motion shows the final count at once', async () => {
    await render(element(SETS, true));
    expect(screen.getByTestId('a-recap-sets')).toHaveTextContent('4');
  });
});

/* ---------------- gallery ---------------- */

describe('WorkoutDelightGallery FPL-11 states', () => {
  test('Kept entry shows the held 500 with its reset chip and a blocked Confirm; the chip frees Confirm', async () => {
    await render(<WorkoutDelightGallery />);
    await fireEvent.press(screen.getByTestId('workout-delight-state-held-entry'));
    expect(screen.getByTestId('a-workout-reps-held')).toHaveTextContent('500');
    expect(screen.getByTestId('workout-delight-tiles-confirm').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('a-workout-reps-reset'));
    expect(screen.getByTestId('workout-delight-tiles-confirm').props.accessibilityState ?? {}).not.toMatchObject({ disabled: true });
  });

  test('Next movement opens on the last squat set; once it is saved, Next moves on with the heading rising', async () => {
    jest.useFakeTimers();
    await render(<WorkoutDelightGallery />);
    await fireEvent.press(screen.getByTestId('workout-delight-state-next-movement'));
    expect(screen.getByTestId('workout-delight-note').props.children).toMatch(/heading rises/);
    expect(screen.getByText('Set 3 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-workout-primary'));
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(screen.getByText('Next: Romanian deadlift')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-workout-primary'));
    expect(screen.getByText('Movement 2 of 3')).toBeTruthy();
    expect(headingOpacity()).toBe(0);
  });
});
