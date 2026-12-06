// Body motion: which way a page enters from, when a ratio card grows, the wash and haptic on a commit, and the title
// focus. The Reanimated mock resolves animations to their targets, so this test watches what Body asks its motion leaf
// for (the props FlowStep, RatioValue and Highlight receive, and the haptics fired) instead of how it looks. Nothing here
// shows how the motion looks or feels on a device.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState, BackHandler, type AppStateStatus } from 'react-native';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { BodyFlow } from '../../src/body/BodyFlow';
import { RatioFill } from '../../src/body/bodyMotion';
import { MotionProvider } from '../../src/features/shared/motionProvider';

// The test renderer has no native tags, so findNodeHandle would return null and focus could never be observed.
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({
  ...jest.requireActual<object>('react-native/Libraries/ReactNative/RendererProxy'),
  findNodeHandle: (ref: unknown) => (ref ? 7 : null),
}));

type StepProps = { stepKey: string; direction: string; resetKey?: string | number };
type ValueProps = { value: number; animate: boolean };
type WashProps = { trigger: unknown; mountedBefore: boolean };

// Recorded by the wrappers below. Named `mock*` so the jest.mock factory may reference them.
const mockSteps: StepProps[] = [];
const mockValues: ValueProps[] = [];
const mockWashes: WashProps[] = [];
const mockHaptic = jest.fn();

jest.mock('../../src/body/bodyMotion', () => {
  const React = require('react') as typeof import('react');
  const actual = jest.requireActual<typeof import('../../src/body/bodyMotion')>('../../src/body/bodyMotion');
  return {
    ...actual,
    haptic: (intent: string) => mockHaptic(intent),
    FlowStep: (props: StepProps & { children?: React.ReactNode }) => {
      mockSteps.push({ stepKey: props.stepKey, direction: props.direction, resetKey: props.resetKey });
      return React.createElement(actual.FlowStep, { ...props, testID: 'body-flow-step' } as never);
    },
    RatioValue: (props: ValueProps & { text: string; format: (n: number) => string }) => {
      mockValues.push({ value: props.value, animate: props.animate });
      return React.createElement(actual.RatioValue, props as never);
    },
    Highlight: (props: { trigger: unknown; children?: React.ReactNode }) => {
      const mounted = React.useRef(false);
      mockWashes.push({ trigger: props.trigger, mountedBefore: mounted.current });
      mounted.current = true;
      return React.createElement(actual.Highlight, props as never);
    },
  };
});

beforeEach(() => {
  mockSteps.length = 0;
  mockValues.length = 0;
  mockWashes.length = 0;
  mockHaptic.mockClear();
});
afterEach(async () => { await cleanup(); });

// Reduce Motion is on unless a test is about the roll itself: a rolling number updates outside any act() scope.
async function mount(options: { reduceMotion?: boolean } = {}) {
  const listeners = new Set<(state: AppStateStatus) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((event, listener) => {
    const change = listener as (state: AppStateStatus) => void;
    if (event === 'change') listeners.add(change);
    return { remove: () => { listeners.delete(change); } };
  });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  const hardwareBack: { current: (() => boolean) | null } = { current: null };
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_event: string, handler: () => boolean) => {
    hardwareBack.current = handler;
    return { remove: () => { hardwareBack.current = null; } };
  }) as unknown as typeof BackHandler.addEventListener);
  await render(
    <MotionProvider reduceMotion={options.reduceMotion ?? true}>
      <BodyFlow accountId="acct-synthetic" appMode="advanced" onClose={jest.fn()} />
    </MotionProvider>,
  );
  return {
    appState: async (next: AppStateStatus) => { await act(async () => { listeners.forEach((listener) => listener(next)); }); },
    pressHardwareBack: async () => { await act(async () => { hardwareBack.current?.(); }); },
  };
}

const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
const type = async (id: string, text: string) => { await fireEvent.changeText(screen.getByTestId(id), text); };
const lastStep = () => mockSteps[mockSteps.length - 1];

async function toMeasure() {
  await press('body-continue');
  await press('body-session-only');
  await press('body-purpose-continue');
  await press('body-protocol-enter');
}

async function addMeasurement(options: { construct: string; side?: 'left' | 'right'; value: string }) {
  await press(`body-construct-${options.construct}`);
  if (options.side) await press(`body-side-${options.side}`);
  await type('body-value-input', options.value);
  await press('body-by-self');
  await press('body-measure-commit');
}

async function toResults() {
  await toMeasure();
  await addMeasurement({ construct: 'armSpan', value: '178' });
  await addMeasurement({ construct: 'stature', value: '175.5' });
  await press('a-footer-secondary');
}

/* ---------------- page transitions ---------------- */

describe('page transitions', () => {
  test('every page change is forward except a Back press, and the first page has no step to enter from', async () => {
    await mount();
    expect(mockSteps.every((step) => step.stepKey === 'overview')).toBe(true);
    await press('body-continue');
    expect(lastStep()).toMatchObject({ stepKey: 'purpose', direction: 'forward' });
    await press('body-session-only');
    await press('body-purpose-continue');
    expect(lastStep()).toMatchObject({ stepKey: 'protocol', direction: 'forward' });
    await press('a-back');
    expect(lastStep()).toMatchObject({ stepKey: 'purpose', direction: 'back' });
    await press('body-purpose-continue');
    expect(lastStep()).toMatchObject({ stepKey: 'protocol', direction: 'forward' });
  });

  test('Add another and a gap card go from Results to Measure, which is earlier in the flow, and still enter forward', async () => {
    await mount();
    await toMeasure();
    await addMeasurement({ construct: 'forearm', side: 'left', value: '26.5' });
    await press('a-footer-secondary');
    expect(lastStep()).toMatchObject({ stepKey: 'results', direction: 'forward' });

    await press('body-ratio-add-upperArm-left');
    expect(lastStep()).toMatchObject({ stepKey: 'measure', direction: 'forward' });
    await press('a-back');
    expect(lastStep()).toMatchObject({ stepKey: 'results', direction: 'back' });

    await press('a-footer-secondary');
    expect(lastStep()).toMatchObject({ stepKey: 'measure', direction: 'forward' });
  });

  test('the hardware Back button goes back like the nav Back does', async () => {
    const f = await mount();
    await toMeasure();
    await f.pressHardwareBack();
    expect(lastStep()).toMatchObject({ stepKey: 'protocol', direction: 'back' });
  });

  test('the session is the reset key: it changes only when the values are cleared', async () => {
    const f = await mount();
    await toMeasure();
    const first = lastStep().resetKey;
    await addMeasurement({ construct: 'armSpan', value: '178' });
    expect(lastStep().resetKey).toBe(first);

    await f.appState('background');
    await f.appState('active');
    expect(lastStep()).toMatchObject({ stepKey: 'overview' });
    expect(lastStep().resetKey).not.toBe(first);
  });

  test('the cover is never inside a step transition', async () => {
    const f = await mount();
    await toMeasure();
    expect(screen.getByTestId('body-flow-step')).toBeTruthy();
    await f.appState('inactive');
    expect(screen.getByTestId('body-covered')).toBeTruthy();
    expect(screen.queryByTestId('body-flow-step')).toBeNull();
    const rendersWhileCovered = mockSteps.length;
    await f.appState('active');
    expect(screen.getByTestId('body-flow-step')).toBeTruthy();
    expect(mockSteps.length).toBeGreaterThan(rendersWhileCovered);
  });
});

/* ---------------- title focus ---------------- */

describe('title focus', () => {
  test('VoiceOver focus moves to the title when the page changes, never when Body first opens', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined);
    focus.mockClear();
    await mount();
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)); });
    expect(focus).not.toHaveBeenCalled();
    await press('body-continue');
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
    expect(focus).toHaveBeenCalledWith(7);
  });
});

/* ---------------- ratio cards ---------------- */

describe('ratio cards grow once', () => {
  const armSpanValue = () => mockValues.filter((entry) => Math.abs(entry.value - 178 / 175.5) < 1e-9);

  test('the first time a ratio is shown it plays; showing it again unchanged does not', async () => {
    await mount();
    await toResults();
    expect(armSpanValue().length).toBeGreaterThan(0);
    expect(armSpanValue().every((entry) => entry.animate)).toBe(true);

    mockValues.length = 0;
    await press('a-back');
    await press('a-footer-secondary');
    expect(screen.getByTestId('body-results')).toBeTruthy();
    expect(armSpanValue().length).toBeGreaterThan(0);
    expect(armSpanValue().every((entry) => !entry.animate)).toBe(true);
  });

  test('a card keeps playing when the page renders again after marking it seen', async () => {
    await mount();
    await toResults();
    const renders = armSpanValue().length;
    // Opening the session sheet renders the page again, now that its ratios are marked seen.
    await press('body-session-pill');
    expect(armSpanValue().length).toBeGreaterThan(renders);
    expect(armSpanValue().every((entry) => entry.animate)).toBe(true);
  });

  test('a ratio whose value changed plays again', async () => {
    await mount();
    await toResults();
    await press('a-back');
    await press('body-added-stature:none');
    await type('body-value-input', '170');
    await press('body-measure-commit');
    mockValues.length = 0;
    await press('a-footer-secondary');
    const changed = mockValues.filter((entry) => Math.abs(entry.value - 178 / 170) < 1e-9);
    expect(changed.length).toBeGreaterThan(0);
    expect(changed.every((entry) => entry.animate)).toBe(true);
  });

  test('a new session forgets what was shown: the same ratio plays again after the values are cleared', async () => {
    const f = await mount();
    await toResults();
    await f.appState('background');
    await f.appState('active');
    expect(screen.getByTestId('body-overview')).toBeTruthy();

    mockValues.length = 0;
    await toResults();
    expect(armSpanValue().length).toBeGreaterThan(0);
    expect(armSpanValue().every((entry) => entry.animate)).toBe(true);
  });

  test('under Reduce Motion the number is the final value from the first frame', async () => {
    await mount({ reduceMotion: true });
    await toResults();
    const card = within(screen.getByTestId('body-ratio-armSpanToStature'));
    expect(card.getByText('1.01')).toBeTruthy();
  });

  test('with motion on the number rolls up from zero to the final value, and its label is always the final one', async () => {
    await mount({ reduceMotion: false });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
    await toResults();
    const card = within(screen.getByTestId('body-ratio-armSpanToStature'));
    expect(card.getByLabelText('1.01')).toBeTruthy();
    expect(card.queryByText('1.01')).toBeNull();
    // The roll takes 600 ms; let all of it run inside act so no update lands outside it.
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 900)); });
    expect(card.getByText('1.01')).toBeTruthy();
    expect(card.getByLabelText('1.01')).toBeTruthy();
  });
});

/* ---------------- commit: haptic and wash ---------------- */

describe('committing a measurement', () => {
  test('a successful commit taps once and washes the new row after it has mounted', async () => {
    await mount();
    await toMeasure();
    mockHaptic.mockClear();
    await addMeasurement({ construct: 'armSpan', value: '178' });
    expect(mockHaptic.mock.calls).toEqual([['light']]);
    const row = screen.getByTestId('body-added-armSpan:none');
    expect(row).toBeTruthy();
    // The wash is a change of trigger on a row that already exists; no row ever appears with its trigger already set.
    const washed = mockWashes.filter((entry) => entry.trigger !== 0);
    expect(washed.length).toBeGreaterThan(0);
    expect(washed.every((entry) => entry.mountedBefore)).toBe(true);
    expect(mockWashes.filter((entry) => !entry.mountedBefore).every((entry) => entry.trigger === 0)).toBe(true);
  });

  test('a commit that fails validation is silent and washes nothing', async () => {
    await mount();
    await toMeasure();
    mockHaptic.mockClear();
    await press('body-measure-commit');
    expect(screen.getByTestId('body-draft-summary')).toBeTruthy();
    expect(mockHaptic).not.toHaveBeenCalled();
    expect(mockWashes.every((entry) => entry.trigger === 0)).toBe(true);
  });

  test('leaving Measure and coming back to it with entries does not tap or wash again', async () => {
    await mount();
    await toMeasure();
    await addMeasurement({ construct: 'armSpan', value: '178' });
    await press('a-footer-secondary');
    mockHaptic.mockClear();
    mockWashes.length = 0;
    await press('a-back');
    expect(screen.getByTestId('body-measure')).toBeTruthy();
    expect(mockHaptic).not.toHaveBeenCalled();
    expect(mockWashes.every((entry) => entry.trigger === 0)).toBe(true);
  });

  test('removing an entry neither taps nor washes', async () => {
    await mount();
    await toMeasure();
    await addMeasurement({ construct: 'armSpan', value: '178' });
    await addMeasurement({ construct: 'stature', value: '175.5' });
    await press('body-added-armSpan:none');
    mockHaptic.mockClear();
    await press('body-remove');
    expect(mockHaptic).not.toHaveBeenCalled();
  });

  test('saving an edit taps and washes again', async () => {
    await mount();
    await toMeasure();
    await addMeasurement({ construct: 'armSpan', value: '178' });
    await press('body-added-armSpan:none');
    await type('body-value-input', '179');
    mockHaptic.mockClear();
    await press('body-measure-commit');
    expect(mockHaptic.mock.calls).toEqual([['light']]);
    expect(screen.getByTestId('body-added-armSpan:none')).toBeTruthy();
  });
});

/* ---------------- ratio bar fill ---------------- */

describe('RatioFill', () => {
  const Reanimated = jest.requireMock('react-native-reanimated') as { useSharedValue: (initial: unknown) => { value: unknown } };
  // The mock resolves animations to their targets, so record the writes to the fill's shared value: a growing fill
  // starts at nothing and is then written its fraction; a resting fill starts at its fraction.
  function record() {
    const log: { initial: unknown; writes: unknown[] }[] = [];
    jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(((initial: unknown) => {
      const holder = React.useRef<{ value: unknown } | null>(null);
      if (!holder.current) {
        const entry = { initial, writes: [] as unknown[] };
        log.push(entry);
        let current = initial;
        holder.current = { get value() { return current; }, set value(next: unknown) { current = next; entry.writes.push(next); } };
      }
      return holder.current;
    }) as never);
    return log;
  }
  const fill = (props: { animate: boolean; fraction?: number }, reduceMotion = false) => (
    <MotionProvider reduceMotion={reduceMotion}><RatioFill fraction={props.fraction ?? 0.6} color="#000" animate={props.animate} index={0} /></MotionProvider>
  );

  test('a growing fill starts at nothing and heads for its fraction', async () => {
    const log = record();
    await render(fill({ animate: true }));
    expect(log[0].initial).toBe(0);
    expect(log[0].writes).toEqual([0.6]);
  });

  test('a resting fill is at its fraction from the first frame', async () => {
    const log = record();
    await render(fill({ animate: false }));
    expect(log[0].initial).toBe(0.6);
  });

  test('under Reduce Motion even a growing fill is at its fraction from the first frame', async () => {
    const log = record();
    await render(fill({ animate: true }, true));
    expect(log[0].initial).toBe(0.6);
  });

  test('a fill follows a changed fraction', async () => {
    const log = record();
    const view = await render(fill({ animate: false, fraction: 0.5 }));
    await view.rerender(fill({ animate: false, fraction: 1 }));
    expect(log[0].writes[log[0].writes.length - 1]).toBe(1);
  });
});
