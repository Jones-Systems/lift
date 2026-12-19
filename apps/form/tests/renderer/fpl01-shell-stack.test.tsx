import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Text } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import * as Reanimated from 'react-native-reanimated';
import type { HandoffInput } from '../../src/features/onboarding/v3/handoff';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import * as shellChrome from '../../src/features/shared/shellChrome';
import {
  EMPTY_STACK, RETAINED_ROUTES, StackLayer, mountPose, nextRouteStack, pruneRouteStack, type RouteInput, type RouteStack,
} from '../../src/features/shell/ShellLayers';
import { flush, mountShellV3, planWire, present, reset } from './shell-v3-harness';

// FPL-01: the shell's stack layers (push/pop depth, retained routes, focus lifecycle, Reduce Motion) and Coach's
// zero-plan entry into the first-plan flow (P2-1). The Reanimated mock jumps to final values, so these prove the stack's
// bookkeeping and wiring, not how a transition feels on a device.

// The test renderer has no native tags, so findNodeHandle would return null and focus could never be observed.
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({
  ...jest.requireActual<object>('react-native/Libraries/ReactNative/RendererProxy'),
  findNodeHandle: (ref: unknown) => (ref ? 7 : null),
}));
// The jest preset has no native expo-crypto: give every command a real, unique key.
jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));
// Counts Settings mounts: a retained Settings stays mounted under a deeper push.
const mockSettings = { mounts: 0, unmounts: 0 };
jest.mock('../../src/settings/SettingsScreen', () => {
  const actual = jest.requireActual<typeof import('../../src/settings/SettingsScreen')>('../../src/settings/SettingsScreen');
  const react = jest.requireActual<typeof import('react')>('react');
  const Counted = (props: Record<string, unknown>) => {
    react.useEffect(() => { mockSettings.mounts += 1; return () => { mockSettings.unmounts += 1; }; }, []);
    return react.createElement(actual.SettingsScreen as React.ComponentType<Record<string, unknown>>, props);
  };
  return { ...actual, SettingsScreen: Counted };
});
// Records how the signed-in onboarding entry was opened.
const mockEntry = { props: [] as Record<string, unknown>[] };
jest.mock('../../src/features/onboarding/v3/OnboardingEntry', () => {
  const actual = jest.requireActual<typeof import('../../src/features/onboarding/v3/OnboardingEntry')>('../../src/features/onboarding/v3/OnboardingEntry');
  const react = jest.requireActual<typeof import('react')>('react');
  const Spy = (props: Record<string, unknown>) => {
    mockEntry.props.push(props);
    return react.createElement(actual.SignedInOnboarding as React.ComponentType<Record<string, unknown>>, props);
  };
  return { ...actual, SignedInOnboarding: Spy };
});

afterEach(async () => {
  await cleanup(); reset(); jest.restoreAllMocks();
  mockSettings.mounts = 0; mockSettings.unmounts = 0; mockEntry.props = [];
});

const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await flush(); };
const lastEntry = () => mockEntry.props[mockEntry.props.length - 1] as { mode: string; marker: unknown; backToToday: boolean };
const covered = (routeKey: string, depth: number, retain = RETAINED_ROUTES.has(routeKey.split(':')[0])): RouteInput =>
  ({ covered: true, routeKey, depth, retain });
const HOME: RouteInput = { covered: false, routeKey: 'home:1:', depth: 1, retain: false };
const summary = (stack: RouteStack) => stack.layers.map(layer => `${layer.key}/${layer.phase}/${layer.entry}`);

describe('the route stack (pure bookkeeping)', () => {
  const settings = nextRouteStack(EMPTY_STACK, covered('settings:2:', 2), null);
  const plans = nextRouteStack(settings, covered('plans:3:', 3), 'settings-node');

  test('a push covers the old top, which keeps showing what it last showed', () => {
    expect(summary(settings)).toEqual(['settings:2:/top/push']);
    expect(summary(plans)).toEqual(['settings:2:/under/push', 'plans:3:/top/push']);
    expect(plans.layers[0].node).toBe('settings-node');
  });

  test('Back to a retained route reveals the same layer while the top leaves above it', () => {
    const back = nextRouteStack(plans, covered('settings:2:', 2), 'plans-node');
    expect(summary(back)).toEqual(['settings:2:/top/push', 'plans:3:/exiting/push']);
    expect(back.layers[0].id).toBe(settings.layers[0].id);
    expect(back.layers[1].node).toBe('plans-node');
  });

  test('Back to a route that was not retained builds it again and reveals it under the leaving top', () => {
    const access = nextRouteStack(EMPTY_STACK, covered('access:2:', 2), null);
    const deeper = nextRouteStack(access, covered('plans:3:', 3), 'access-node');
    // The covered, unretained layer is dropped once it has finished sinking.
    const dropped = pruneRouteStack(deeper, new Map([[access.layers[0].id, 'under' as const]]));
    expect(summary(dropped)).toEqual(['plans:3:/top/push']);
    const back = nextRouteStack(dropped, covered('access:2:', 2), 'plans-node');
    expect(summary(back)).toEqual(['access:2:/top/reveal', 'plans:3:/exiting/push']);
    expect(back.layers[0].id).not.toBe(access.layers[0].id);
  });

  test('finished layers are pruned: one that left, or a covered one not retained; a retained or moved-on layer stays', () => {
    const [under, top] = plans.layers;
    const leaving = nextRouteStack(plans, covered('settings:2:', 2), 'plans-node');
    expect(summary(pruneRouteStack(leaving, new Map([[top.id, 'exiting' as const]])))).toEqual(['settings:2:/top/push']);
    // Settings is retained: covering finishes but the layer stays.
    expect(pruneRouteStack(plans, new Map([[under.id, 'under' as const]]))).toBe(plans);
    // A record from an earlier phase does not match the layer's current one.
    expect(pruneRouteStack(plans, new Map([[top.id, 'exiting' as const]]))).toBe(plans);
    expect(pruneRouteStack(plans, new Map())).toBe(plans);
  });

  test('Back to Home: the top leaves and covered layers go at once', () => {
    expect(summary(nextRouteStack(plans, HOME, 'plans-node'))).toEqual(['plans:3:/exiting/push']);
  });

  test('a same-depth change swaps in place; the same input twice is no change; a re-push while leaving is a new layer', () => {
    const swapped = nextRouteStack(settings, covered('account-security:2:', 2), 'settings-node');
    expect(summary(swapped)).toEqual(['account-security:2:/top/replace']);
    expect(nextRouteStack(swapped, covered('account-security:2:', 2), 'x')).toBe(swapped);
    const leaving = nextRouteStack(plans, covered('settings:2:', 2), 'plans-node');
    const again = nextRouteStack(leaving, covered('plans:3:', 3), 'settings-node');
    expect(summary(again)).toEqual(['settings:2:/under/push', 'plans:3:/exiting/push', 'plans:3:/top/push']);
    expect(again.layers[2].id).not.toBe(again.layers[1].id);
  });

  test('poses: a push starts off the trailing edge, a reveal from a quarter width back and dimmed; Reduce Motion never travels', () => {
    expect(mountPose('top', 'push', false, 400)).toEqual({ x: 400, dim: 0, fade: 1 });
    expect(mountPose('top', 'reveal', false, 400)).toEqual({ x: -100, dim: 1, fade: 1 });
    expect(mountPose('top', 'push', true, 400)).toEqual({ x: 0, dim: 0, fade: 0 });
    expect(mountPose('top', 'reveal', true, 400)).toEqual({ x: 0, dim: 0, fade: 1 });
    expect(mountPose('under', 'none', false, 400)).toMatchObject({ x: -100, fade: 0 });
  });
});

describe('a stack layer', () => {
  const layer = (props: Partial<React.ComponentProps<typeof StackLayer>>, reduce: boolean) => (
    <MotionProvider reduceMotion={reduce}>
      <StackLayer phase="top" testID="layer" {...props}><Text>content</Text></StackLayer>
    </MotionProvider>
  );

  test('only the top layer is touchable and visible to assistive technology', async () => {
    const view = await render(layer({ phase: 'top' }, false));
    expect(screen.getByTestId('layer').props.pointerEvents).toBe('auto');
    expect(screen.getByText('content')).toBeTruthy();
    await view.rerender(layer({ phase: 'under' }, false));
    expect(screen.queryByText('content')).toBeNull();
    expect(screen.getByTestId('layer', { includeHiddenElements: true }).props.pointerEvents).toBe('none');
  });

  test('Reduce Motion turned on mid-flight lands every layer: a leaving one is removed, a pushed one takes focus', async () => {
    // Nothing settles on its own, as if every spring were still running.
    jest.spyOn(Reanimated, 'withSpring').mockImplementation(((to: number) => to) as typeof Reanimated.withSpring);
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined);
    const cancel = jest.spyOn(Reanimated, 'cancelAnimation');
    const onExited = jest.fn();
    const leaving = await render(layer({ phase: 'top' }, false));
    await leaving.rerender(layer({ phase: 'exiting', onExited }, false));
    expect(onExited).not.toHaveBeenCalled();
    await leaving.rerender(layer({ phase: 'exiting', onExited }, true));
    expect(cancel).toHaveBeenCalled();
    expect(onExited).toHaveBeenCalledTimes(1);
    await cleanup();

    const pushed = await render(layer({ phase: 'top', entry: 'push' }, false));
    expect(focus).not.toHaveBeenCalled();
    await pushed.rerender(layer({ phase: 'top', entry: 'push' }, true));
    expect(focus).toHaveBeenCalledTimes(1);
  });
});

describe('the signed-in shell stack', () => {
  test('Settings stays mounted under Plans, hidden, and Back returns to the same Settings', async () => {
    await mountShellV3({ plans: [[planWire('pa', 'Full body A')]] });
    await screen.findByTestId('screen-today');
    await tap('a-account-entry');
    expect(screen.getByTestId('screen-settings')).toBeTruthy();
    expect(mockSettings.mounts).toBe(1);
    await tap('a-row-plans');
    expect(screen.getByTestId('screen-plans')).toBeTruthy();
    // Covered: present for state, invisible to assistive technology, and only one Back control is reachable.
    expect(screen.queryByTestId('screen-settings')).toBeNull();
    expect(screen.getByTestId('screen-settings', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getAllByTestId('a-back')).toHaveLength(1);
    expect(screen.getByTestId('a-back').props.accessibilityLabel).toBe('Back to Settings');
    await tap('a-back');
    expect(screen.getByTestId('screen-settings')).toBeTruthy();
    expect(present('screen-plans')).toBe(false);
    expect(mockSettings.mounts).toBe(1);
    expect(mockSettings.unmounts).toBe(0);
    await tap('a-back');
    expect(present('screen-settings')).toBe(false);
    expect(mockSettings.unmounts).toBe(1);
  });

  test('focus: a push moves it into the new screen; a pop returns it to the opener when one is marked, else the screen', async () => {
    const restores: boolean[] = [];
    const original = shellChrome.createFocusReturn;
    let marked: shellChrome.FocusReturn | null = null;
    jest.spyOn(shellChrome, 'createFocusReturn').mockImplementation(() => {
      const inner = original();
      marked = inner;
      return { mark: inner.mark, restore: () => { const result = inner.restore(); restores.push(result); return result; } };
    });
    await mountShellV3({ plans: [[planWire('pa', 'Full body A')]] });
    await screen.findByTestId('screen-today');
    const focus = AccessibilityInfo.setAccessibilityFocus as unknown as jest.Mock;
    focus.mockClear();
    await tap('a-account-entry');
    expect(focus).toHaveBeenCalledTimes(1);
    await tap('a-back');
    // Nothing marked itself: focus goes to the revealed screen.
    expect(restores).toEqual([false]);
    expect(focus).toHaveBeenCalledTimes(2);
    // A control that marks itself (as Coach and Settings rows do) gets focus back.
    await tap('a-account-entry');
    await act(async () => { marked?.mark({ current: {} }); });
    await tap('a-back');
    expect(restores).toEqual([false, true]);
    expect(focus).toHaveBeenCalledTimes(4);
  });
});

describe('P2-1: Coach with no plan at all opens the first-plan flow, as Today does', () => {
  const toCoach = async () => {
    await screen.findByTestId('a-today-first-plan');
    await fireEvent.press(screen.getByLabelText('Coach'));
    await screen.findByTestId('screen-coach');
  };

  test('Create a plan on Coach opens the flow at the plan stage, with a way back to Today, never an empty Plans', async () => {
    await mountShellV3({ plans: [[]] });
    await toCoach();
    await tap('a-coach-create-plan');
    await screen.findByTestId('a-onboarding');
    expect(lastEntry()).toMatchObject({ mode: 'first-plan-recovery', backToToday: true });
    expect(present('screen-plans')).toBe(false);
  });

  test('the Plans row does the same, and a stored plan command is replayed with its own key', async () => {
    const h = await mountShellV3({ plans: [[]] });
    await toCoach();
    const marker: HandoffInput = { stage: 'plan', weekdays: [3, 5, 7], planCommand: { key: 'key-kept', profileRevision: 4, preferencesRevision: 7 } };
    await h.device.handoffs.save('acct-1', marker);
    await tap('a-coach-plans');
    await screen.findByTestId('a-onboarding');
    expect(lastEntry()).toMatchObject({ mode: 'resume-handoff', backToToday: true });
    expect(lastEntry().marker).toMatchObject({ planCommand: { key: 'key-kept' } });
  });

  test('unchanged otherwise: with a plan, or with v3 off, Coach opens Plans and Back reads Coach', async () => {
    await mountShellV3({ plans: [[planWire('pa', 'Full body A')]] });
    await screen.findByTestId('screen-today');
    await fireEvent.press(screen.getByLabelText('Coach'));
    await screen.findByTestId('screen-coach');
    await tap('a-coach-plans');
    expect(screen.getByTestId('screen-plans')).toBeTruthy();
    expect(screen.getByTestId('a-back').props.accessibilityLabel).toBe('Back to Coach');
    await cleanup(); reset();

    await mountShellV3({ plans: [[]], v3: false });
    await screen.findByTestId('screen-today');
    await fireEvent.press(screen.getByLabelText('Coach'));
    await screen.findByTestId('screen-coach');
    await tap('a-coach-create-plan');
    expect(screen.getByTestId('screen-plans')).toBeTruthy();
    expect(present('a-onboarding')).toBe(false);
  });
});
