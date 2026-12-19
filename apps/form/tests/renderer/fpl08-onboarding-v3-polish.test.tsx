// FPL-08: the v3 onboarding motion, layout and reliability fixes. These prove structure, state, accessibility
// and the frame driver's start/stop decisions. The stock Reanimated mock jumps to final values and makes a new
// shared value on every render, so this file layers three things on it: shared values that persist across
// renders (as on device), a switch that holds animations "in flight", and a recording `useFrameCallback`. None
// of it says anything about feel. Animated styles are computed during render, so a value an effect writes shows
// on the next render.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions, Keyboard, StyleSheet, Text } from 'react-native';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { DraftStore, OnboardingDraft } from '../../src/features/onboarding/draft';
import { COPY } from '../../src/features/onboarding/v3/copy';
import { DEFAULT_FEATURES } from '../../src/features/onboarding/v3/flags';
import { OnboardingV3Gallery } from '../../src/features/onboarding/v3/gallery/OnboardingV3Gallery';
import { REP_MS } from '../../src/features/onboarding/v3/motionLocal';
import { ReadyCard } from '../../src/features/onboarding/v3/ReadyCard';
import { advanceRep, repDriverShouldRun } from '../../src/features/onboarding/v3/repDriver';
import { Stage } from '../../src/features/onboarding/v3/Stage';
import { SHORT_WINDOW, stageRoom, useStageRoom, type StageRoom } from '../../src/features/onboarding/v3/stageRoom';
import { StepTransition } from '../../src/features/onboarding/v3/StepTransition';
import * as illustration from '../../src/features/shared/illustration';
import * as motion from '../../src/features/shared/motion';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { byId, draftAt, maybeId, mountFlow } from './onboarding-v3-harness';

type FrameInfo = { timeSincePreviousFrame: number | null };
type AnimationCallback = (finished?: boolean) => void;

/** Test controls for the Reanimated mock below. `hold` keeps every timing and spring at `inFlight`, unfinished. */
const mockMotion = {
  hold: false,
  inFlight: 7,
  frame: null as ((info: FrameInfo) => void) | null,
  activations: [] as boolean[],
};

jest.mock('react-native-reanimated', () => {
  const base = require('react-native-reanimated/mock');
  const { useRef } = require('react');
  const held = (name: 'withTiming' | 'withSpring') => (to: unknown, config?: unknown, callback?: AnimationCallback) =>
    (mockMotion.hold ? mockMotion.inFlight : base[name](to, config, callback));
  return {
    ...base,
    __esModule: true,
    default: base.default,
    withTiming: held('withTiming'),
    withSpring: held('withSpring'),
    useSharedValue: (init: unknown) => {
      const ref = useRef(null);
      if (!ref.current) {
        ref.current = { value: init, get() { return this.value; }, set(next: unknown) { this.value = typeof next === 'function' ? next(this.value) : next; } };
      }
      return ref.current;
    },
    // Records the driver's callback and every start/stop, like the real hook's stable `setActive` object.
    useFrameCallback: (callback: (info: FrameInfo) => void, autostart = true) => {
      const ref = useRef(null);
      mockMotion.frame = callback;
      if (!ref.current) {
        ref.current = { isActive: autostart, setActive(active: boolean) { this.isActive = active; mockMotion.activations.push(active); } };
      }
      return ref.current;
    },
  };
});

const hidden = { includeHiddenElements: true };
const press = (id: string) => fireEvent.press(byId(id));
const flat = (id: string, options = {}) => StyleSheet.flatten(screen.getByTestId(id, options).props.style);
const translateX = (id: string) => {
  const transform = (flat(id, hidden).transform ?? []) as { translateX?: number }[];
  return transform.find(entry => entry.translateX !== undefined)?.translateX;
};

let haptic: jest.SpiedFunction<typeof motion.haptic>;
let announce: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibility>;
beforeEach(() => {
  haptic = jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(async () => {
  mockMotion.hold = false;
  mockMotion.frame = null;
  mockMotion.activations = [];
  await cleanup();
  jest.restoreAllMocks();
});

/* ---------------- motion: Reduce Motion mid-step ---------------- */

function Steps({ step, reduce }: { step: string; reduce: boolean }) {
  return (
    <MotionProvider reduceMotion={reduce}>
      <StepTransition stepKey={step} direction="forward" render={key => <Text testID={`screen-${key}`}>{key}</Text>} />
    </MotionProvider>
  );
}

describe('StepTransition follows Reduce Motion live', () => {
  test('turning Reduce Motion on mid-step stops travel: the outgoing layer goes, the incoming one lands at rest', async () => {
    mockMotion.hold = true;
    const view = await render(<Steps step="name" reduce={false} />);
    await view.rerender(<Steps step="goals" reduce={false} />);
    // In flight: both layers mounted, the incoming one still travelling.
    expect(screen.getAllByTestId('a-step-layer-out', hidden)).toHaveLength(1);
    expect(translateX('a-step-layer-in')).not.toBe(0);
    await view.rerender(<Steps step="goals" reduce />);
    expect(screen.queryByTestId('a-step-layer-out', hidden)).toBeNull();
    expect(translateX('a-step-layer-in')).toBe(0);
    expect(screen.getByTestId('screen-goals')).toBeTruthy();
  });

  test('turning Reduce Motion off again changes nothing, and a later step still travels', async () => {
    mockMotion.hold = true;
    const view = await render(<Steps step="name" reduce />);
    await view.rerender(<Steps step="name" reduce={false} />);
    expect(screen.queryByTestId('a-step-layer-out', hidden)).toBeNull();
    await view.rerender(<Steps step="goals" reduce={false} />);
    expect(screen.getAllByTestId('a-step-layer-out', hidden)).toHaveLength(1);
    expect(translateX('a-step-layer-in')).not.toBe(0);
  });
});

/* ---------------- motion: the Try rep driver stops when caught up ---------------- */

describe('the Try rep driver', () => {
  test('advanceRep: one clip per rep, catch-up above one rep behind, null once caught up', () => {
    expect(advanceRep(1, 1, 16)).toBeNull();
    expect(advanceRep(2, 1, 16)).toBeNull();
    const half = advanceRep(0, 1, REP_MS / 2)!;
    expect(half.phase).toBeCloseTo(0.5);
    expect(half.progress).toBeGreaterThan(0);
    expect(advanceRep(0, 1, REP_MS * 4)).toEqual({ phase: 1, progress: 0 });
    // Two reps behind plays twice as fast until one rep is left.
    expect(advanceRep(0, 2, REP_MS / 4)!.phase).toBeCloseTo(0.5);
    expect(advanceRep(1.5, 2, REP_MS / 4)!.phase).toBeCloseTo(1.75);
    expect(advanceRep(0, 1, null)!.phase).toBeGreaterThan(0);
    expect(repDriverShouldRun(true, 2, 1)).toBe(true);
    expect(repDriverShouldRun(true, 2, 2)).toBe(false);
    expect(repDriverShouldRun(false, 2, 1)).toBe(false);
    expect(repDriverShouldRun(true, 0, 0)).toBe(false);
  });

  function TryStage({ reps }: { reps: 0 | 1 | 2 | 3 }) {
    return (
      <MotionProvider reduceMotion={false}>
        <Stage size="hero" movement="squat" drive={{ kind: 'reps', reps }} features={DEFAULT_FEATURES} />
      </MotionProvider>
    );
  }
  const frame = (ms: number) => act(() => { mockMotion.frame!({ timeSincePreviousFrame: ms }); });
  const flush = () => act(async () => { await Promise.resolve(); });

  test('the frame callback stops itself once the figure has caught up, and the next rep starts it again', async () => {
    const view = await render(<TryStage reps={0} />);
    expect(mockMotion.activations.at(-1)).toBe(false);
    await view.rerender(<TryStage reps={1} />);
    expect(mockMotion.activations.at(-1)).toBe(true);
    await frame(REP_MS / 2);
    await flush();
    expect(mockMotion.activations.at(-1)).toBe(true);
    await frame(REP_MS);
    await flush();
    expect(mockMotion.activations.at(-1)).toBe(false);
    // Idle frames before the stop lands never ask again.
    const stops = mockMotion.activations.length;
    await frame(16);
    await frame(16);
    await flush();
    expect(mockMotion.activations).toHaveLength(stops);
    await view.rerender(<TryStage reps={2} />);
    expect(mockMotion.activations.at(-1)).toBe(true);
  });

  test('a rep logged while the stop is on its way keeps the callback running', async () => {
    const view = await render(<TryStage reps={1} />);
    await frame(REP_MS);
    // Caught up and the stop is queued; another rep lands before it runs.
    await view.rerender(<TryStage reps={2} />);
    await flush();
    expect(mockMotion.activations.at(-1)).toBe(true);
    await frame(REP_MS);
    await flush();
    expect(mockMotion.activations.at(-1)).toBe(false);
  });
});

/* ---------------- P2-3: a disabled Continue says why ---------------- */

/** At Goals with only a name: Goals and the questions after it are unanswered. */
const noGoals = (): OnboardingDraft => draftAt('goals', { answers: { name: 'Rowan', goals: [] } });
const reasonText = () => {
  const children = screen.getByTestId('a-footer-reason', hidden).props.children as React.ReactElement[];
  const line = React.Children.toArray(children).find(child => React.isValidElement(child) && typeof (child.props as { children?: unknown }).children === 'string');
  return React.isValidElement(line) ? String((line.props as { children: string }).children) : '';
};

describe('a dimmed Continue is never silent', () => {
  test('Goals with nothing picked: the reason sits above the pill and is its VoiceOver hint', async () => {
    await mountFlow({ seed: noGoals() });
    await screen.findByTestId('a-goal-1');
    expect(byId('a-continue').props.accessibilityState).toMatchObject({ disabled: true });
    expect(byId('a-continue').props.accessibilityHint).toBe(COPY.blocked.goals);
    expect(reasonText()).toBe(COPY.blocked.goals);
    const line = byId('a-footer-reason');
    expect(line.props.accessibilityLabel).toBe(COPY.blocked.goals);
    expect(line.props.accessibilityElementsHidden).toBe(false);
  });

  test('answering fades the line but keeps its space for the rest of the step; the next step brings its own reason', async () => {
    await mountFlow({ seed: noGoals() });
    await screen.findByTestId('a-goal-1');
    await press('a-goal-1');
    expect(byId('a-continue').props.accessibilityState ?? {}).not.toMatchObject({ disabled: true });
    expect(byId('a-continue').props.accessibilityHint).toBeUndefined();
    // Still mounted (its space is kept), out of the accessibility tree and no longer a live region.
    const held = screen.getByTestId('a-footer-reason', hidden);
    expect(held.props.accessibilityElementsHidden).toBe(true);
    expect(held.props.accessibilityLiveRegion).toBe('none');
    await press('a-continue');
    await screen.findByTestId('a-exp-new');
    expect(byId('a-continue').props.accessibilityHint).toBe(COPY.blocked.experience);
    expect(reasonText()).toBe(COPY.blocked.experience);
  });

  test('a screen that opens already answered shows no reason line at all', async () => {
    await mountFlow({ seed: draftAt('goals') });
    await screen.findByTestId('a-goal-1');
    expect(screen.queryByTestId('a-footer-reason', hidden)).toBeNull();
  });

  test('every question with a completion rule has its own reason copy', async () => {
    await mountFlow({ seed: draftAt('name', { answers: {} }) });
    await screen.findByTestId('a-name-field-input');
    expect(byId('a-continue').props.accessibilityHint).toBe(COPY.blocked.name);
    await fireEvent.changeText(byId('a-name-field-input'), 'Rowan');
    expect(byId('a-continue').props.accessibilityHint).toBeUndefined();
  });
});

/* ---------------- draft persistence failures are visible ---------------- */

describe('the page light runs through the footer', () => {
  const layout = (testID: string, y: number, height: number) =>
    fireEvent(screen.getByTestId(testID), 'layout', { nativeEvent: { layout: { x: 0, y, width: 390, height } } });
  const strip = () => screen.getByTestId('a-page-light-strip', hidden);
  const page = () => StyleSheet.flatten((strip().props.children as React.ReactElement<{ style: unknown }>).props.style) as Record<string, unknown>;

  test('until the page has measured itself the footer draws no light of its own', async () => {
    await mountFlow({ seed: noGoals() });
    await screen.findByTestId('a-goal-1');
    expect(screen.queryByTestId('a-page-light-strip', hidden)).toBeNull();
  });

  test('the footer redraws the page light at the page height, clipped to itself and lined up with the page bottom', async () => {
    await mountFlow({ seed: noGoals() });
    await screen.findByTestId('a-goal-1');
    await layout('a-onboarding-page', 0, 844);
    await layout('a-footer', 686, 158);
    // The strip fills the footer, clips the light to it, takes no touches and is hidden from assistive tech.
    expect(StyleSheet.flatten(strip().props.style)).toMatchObject({ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, overflow: 'hidden', pointerEvents: 'none' });
    expect(strip().props.accessibilityElementsHidden).toBe(true);
    expect(page()).toMatchObject({ position: 'absolute', left: 0, right: 0, height: 844, bottom: -0 });
    // It is the footer's first child, so the reason line, pill and secondary action all draw above it.
    expect((screen.getByTestId('a-footer').children[0] as { props: { testID?: string } }).props.testID).toBe('a-page-light-strip');
  });

  test('when the keyboard lifts the footer the light inside it stays lined up with the page', async () => {
    await mountFlow({ seed: noGoals() });
    await screen.findByTestId('a-goal-1');
    await layout('a-onboarding-page', 0, 844);
    await layout('a-footer', 386, 158);
    expect(page()).toMatchObject({ height: 844, bottom: -300 });
  });
});

describe('a device draft that cannot be saved', () => {
  function failingDrafts(seed: OnboardingDraft) {
    const state = { failing: true };
    const save = jest.fn(async (_draft: OnboardingDraft) => { if (state.failing) throw new Error('synthetic storage failure'); });
    const drafts: DraftStore = { load: async () => seed, save, clear: async () => undefined };
    return { drafts, save, state };
  }

  test('shows a calm line, announces it once, and clears it when a later save works', async () => {
    const { drafts, save, state } = failingDrafts(draftAt('name', { answers: {} }));
    await mountFlow({ drafts });
    await screen.findByTestId('a-name-field-input');
    await fireEvent.changeText(byId('a-name-field-input'), 'Rowan');
    await press('a-continue');
    await screen.findByTestId('a-draft-unsaved');
    expect(announce.mock.calls.filter(call => call[0] === COPY.draft.unsaved)).toHaveLength(1);
    // Another failing save keeps the line without saying it again.
    await press('a-goal-1');
    await waitFor(() => expect(save.mock.calls.length).toBeGreaterThanOrEqual(2));
    expect(byId('a-draft-unsaved')).toBeTruthy();
    expect(announce.mock.calls.filter(call => call[0] === COPY.draft.unsaved)).toHaveLength(1);
    state.failing = false;
    await press('a-goal-2');
    await waitFor(() => expect(maybeId('a-draft-unsaved')).toBeNull());
    // The flow was never blocked.
    expect(byId('a-continue').props.accessibilityState ?? {}).not.toMatchObject({ disabled: true });
  });

  test('saves that work never show it', async () => {
    await mountFlow({ seed: draftAt('name', { answers: {} }) });
    await screen.findByTestId('a-name-field-input');
    await fireEvent.changeText(byId('a-name-field-input'), 'Rowan');
    await press('a-continue');
    await screen.findByTestId('a-goal-1');
    expect(maybeId('a-draft-unsaved')).toBeNull();
  });
});

/* ---------------- room for the question: keyboard and short windows ---------------- */

describe('the stage makes room', () => {
  test('stageRoom: the keyboard tucks it, a short window compacts it, otherwise full', () => {
    expect(stageRoom({ keyboard: true, windowHeight: 900 })).toBe('tucked');
    expect(stageRoom({ keyboard: false, windowHeight: 667 })).toBe('short');
    expect(stageRoom({ keyboard: false, windowHeight: SHORT_WINDOW })).toBe('full');
    expect(stageRoom({ keyboard: false, windowHeight: 874 })).toBe('full');
    expect(stageRoom({ keyboard: false, windowHeight: Number.NaN })).toBe('full');
    expect(stageRoom({ keyboard: false, windowHeight: 0 })).toBe('full');
  });

  test('while the keyboard is up the band closes and the stage leaves the accessibility tree; it opens when it goes', async () => {
    const handlers = new Map<string, ((event: unknown) => void)[]>();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, handler: (event: unknown) => void) => {
      handlers.set(event, [...(handlers.get(event) ?? []), handler]);
      return { remove: () => undefined };
    }) as unknown as typeof Keyboard.addListener);
    const emit = (event: string) => act(() => {
      const payload = { endCoordinates: { screenX: 0, screenY: 574, width: 402, height: 300 }, duration: 250, easing: 'keyboard', isEventFromThisApp: true };
      for (const handler of handlers.get(event) ?? []) handler(payload);
    });
    await mountFlow({ seed: draftAt('name', { answers: {} }) });
    await screen.findByTestId('a-name-field-input');
    // Typing re-renders, so the band's animated height (written by an effect) shows.
    const type = (name: string) => fireEvent.changeText(byId('a-name-field-input'), name);
    const open = flat('a-stage-band', hidden).height;
    expect(open).toBe(128);
    await emit('keyboardWillShow');
    expect(screen.getByTestId('a-stage-band', hidden).props.accessibilityElementsHidden).toBe(true);
    await type('R');
    expect(flat('a-stage-band', hidden).height).toBe(0);
    await emit('keyboardWillHide');
    expect(screen.getByTestId('a-stage-band', hidden).props.accessibilityElementsHidden).toBe(false);
    await type('Ro');
    expect(flat('a-stage-band', hidden).height).toBe(open);
  });

  test('useStageRoom reads a short window as short', async () => {
    jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width: 375, height: 667, scale: 2, fontScale: 1 }) as ReturnType<typeof Dimensions.get>);
    const seen: StageRoom[] = [];
    function Probe() { seen.push(useStageRoom()); return null; }
    await render(<Probe />);
    expect(seen.at(-1)).toBe('short');
  });

  test('a short window draws the hero at its compact size; tucked keeps the figure size while the band closes', async () => {
    jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width: 402, height: 874, scale: 3, fontScale: 1 }) as ReturnType<typeof Dimensions.get>);
    const figure = jest.spyOn(illustration, 'PaperFigure');
    const stage = (room: StageRoom) => (
      <MotionProvider reduceMotion={false}>
        <Stage size="hero" movement="squat" drive={{ kind: 'still' }} room={room} />
      </MotionProvider>
    );
    const view = await render(stage('full'));
    expect(figure.mock.calls.at(-1)![0]).toMatchObject({ size: 200 });
    await view.rerender(stage('short'));
    expect(figure.mock.calls.at(-1)![0]).toMatchObject({ size: 160 });
    await view.rerender(stage('tucked'));
    expect(figure.mock.calls.at(-1)![0]).toMatchObject({ size: 160, paused: true });
    await view.rerender(stage('tucked'));
    expect(flat('a-stage-band', hidden).height).toBe(0);
  });
});

/* ---------------- Week rows at large text sizes ---------------- */

describe('the week grows with its text', () => {
  test('just below Large the ribbon and the card are flex rows with minimum heights, never fixed or absolute', async () => {
    await mountFlow({ fontScale: 1.9, seed: draftAt('days') });
    await screen.findByTestId('a-days-3');
    const ribbon = flat('a-week-ribbon');
    expect(ribbon.flexDirection).toBe('row');
    expect(ribbon.height).toBeUndefined();
    expect(ribbon.minHeight).toBeGreaterThan(0);
    await cleanup();
    await mountFlow({ fontScale: 1.9, seed: draftAt('week') });
    await screen.findByTestId('a-week-card');
    for (const day of [1, 2, 3, 4, 5, 6, 7]) {
      const cell = flat(`a-week-day-${day}`);
      expect(cell.flex).toBe(1);
      expect(cell.position).toBeUndefined();
      expect(cell.height).toBeUndefined();
      expect(cell.minHeight).toBeGreaterThanOrEqual(96);
    }
    expect(byId('a-week-day-3').props.accessibilityLabel).toBe('Wednesday, December 2, workout, 35 minutes');
  });

  test('the weekly total appears with its exact spoken value when days are first chosen', async () => {
    await mountFlow({ seed: draftAt('days', { preferences: { equipment: ['dumbbells'] }, weekdays: undefined }) });
    await screen.findByTestId('a-days-3');
    expect(maybeId('a-week-total')).toBeNull();
    await press('a-days-3');
    expect(byId('a-week-total').props.accessibilityLabel).toBe('3 workouts a week');
  });
});

/* ---------------- Try, Body and Ready polish ---------------- */

describe('choreography details', () => {
  test('Try: each rep ticks the count; the third fires success once', async () => {
    await mountFlow();
    await screen.findByTestId('a-start');
    await press('a-start');
    await screen.findByTestId('a-rep');
    await press('a-rep');
    expect(byId('a-try-count').props.children).toBe('1 of 3');
    await press('a-rep');
    await press('a-rep');
    expect(byId('a-try-count').props.children).toBe('3 of 3');
    expect(haptic.mock.calls.map(call => call[0])).toEqual(['light', 'light', 'success']);
    expect(byId('a-try-wash')).toBeTruthy();
  });

  test('Body: a stepper dims at the edge of the range and typing above it dims plus', async () => {
    await mountFlow({ seed: draftAt('body') });
    await screen.findByTestId('a-body-age');
    await press('a-body-age');
    const disabled = (id: string) => (byId(id).props.accessibilityState as { disabled?: boolean } | undefined)?.disabled === true;
    expect(disabled('a-body-field-up')).toBe(false);
    expect(disabled('a-body-field-down')).toBe(false);
    await fireEvent.changeText(byId('a-body-field-input'), '120');
    expect(disabled('a-body-field-up')).toBe(true);
    expect(disabled('a-body-field-down')).toBe(false);
    await fireEvent.changeText(byId('a-body-field-input'), '13');
    expect(disabled('a-body-field-down')).toBe(true);
    expect(byId('a-body-field-input').props.selectTextOnFocus).toBe(true);
  });

  test('Body: holding a stepper repeats it, with the selection haptic on the first three steps only', async () => {
    await mountFlow({ seed: draftAt('body') });
    await screen.findByTestId('a-body-age');
    await press('a-body-age');
    haptic.mockClear();
    await fireEvent(byId('a-body-field-up'), 'longPress');
    await act(() => new Promise(resolve => setTimeout(resolve, 700)));
    await fireEvent(byId('a-body-field-up'), 'pressOut');
    const held = Number(byId('a-body-field-input').props.value);
    expect(held).toBeGreaterThanOrEqual(43);
    expect(haptic.mock.calls.filter(call => call[0] === 'selection')).toHaveLength(3);
    await act(() => new Promise(resolve => setTimeout(resolve, 300)));
    expect(Number(byId('a-body-field-input').props.value)).toBe(held);
  });

  test('Ready: starting the first workout lays an unfinished unfold flat for the handoff', async () => {
    mockMotion.hold = true;
    const summary = { title: 'Rowan, your first plan is ready.', planId: 'plan-first', planName: 'Synthetic first plan', duration: '35 min', movements: ['Goblet squat'], more: 0, days: null, injury: null };
    const card = (settled: boolean) => (
      <MotionProvider reduceMotion={false}>
        <ReadyCard summary={summary} unfold settled={settled} />
      </MotionProvider>
    );
    const rotation = () => {
      const transform = (flat('a-ready-hinge', hidden).transform ?? []) as { rotateX?: string }[];
      return transform.find(entry => entry.rotateX !== undefined)?.rotateX;
    };
    const view = await render(card(false));
    expect(rotation()).not.toBe('0deg');
    await view.rerender(card(true));
    await view.rerender(card(true));
    expect(rotation()).toBe('0deg');
    expect(flat('a-ready-hinge', hidden).opacity).toBe(1);
  });
});

/* ---------------- the gallery shows the new states ---------------- */

describe('the Onboarding v3 gallery', () => {
  test('"Device draft: Can’t save" shows the unsaved line live, and "Saves" clears it on the next save', async () => {
    jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width: 1280, height: 1000, scale: 2, fontScale: 1 }) as ReturnType<typeof Dimensions.get>);
    await render(<OnboardingV3Gallery />);
    await press('onboarding-v3-gallery-screen-goals');
    await screen.findByTestId('a-goal-1');
    expect(maybeId('a-draft-unsaved')).toBeNull();
    await press('onboarding-v3-gallery-storage-fails');
    await press('a-goal-3');
    await screen.findByTestId('a-draft-unsaved', {}, { timeout: 2000 });
    await press('onboarding-v3-gallery-storage-ok');
    await press('a-goal-3');
    await waitFor(() => expect(maybeId('a-draft-unsaved')).toBeNull(), { timeout: 2000 });
  });

  test('a question with nothing picked shows its reason above the dimmed pill', async () => {
    jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width: 1280, height: 1000, scale: 2, fontScale: 1 }) as ReturnType<typeof Dimensions.get>);
    await render(<OnboardingV3Gallery />);
    await press('onboarding-v3-gallery-screen-work-around-check');
    await screen.findByTestId('a-check-no');
    expect(byId('a-continue').props.accessibilityHint).toBe(COPY.blocked.check);
  });
});
