import React, { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Text } from 'react-native';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { Journeys } from '../../src/journeys';
import { advance, synchronize, type Clock } from '../../src/journeys/athlete/render/playback';
import { CueSwap } from '../../src/journeys/shared/CueSwap';
import { cueSwap, firstLook, laterLook, nextSwap, swapSlot, useCueSwap, type Swap, type SwapEvent } from '../../src/journeys/shared/cueSwapState';
import type { PreviewScreen } from '../../src/journeys/tempo/preview';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const through = (from: Swap, ...events: SwapEvent[]) => events.reduce((swap, event) => nextSwap(swap, event), from);
let slots = 0;
const fresh = () => swapSlot('test', 'exercise-' + ++slots, 1);

beforeEach(async () => { jest.useFakeTimers(); await AsyncStorage.clear(); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });

describe('which view leads', () => {
  test('the figure plays the movement twice, then the cues take over', () => {
    expect(cueSwap.plays).toBe(2);
    expect(through(firstLook, 'played')).toEqual({ view: 'figure', by: 'start', plays: 1 });
    expect(through(firstLook, 'played', 'played')).toEqual({ view: 'cues', by: 'auto', plays: 2 });
    // The count is a setting.
    expect(nextSwap(firstLook, 'played', 1).view).toBe('cues');
    expect(nextSwap(through(firstLook, 'played'), 'played', 3).view).toBe('figure');
  });

  test('a figure someone opened stays, however long it plays, until they ask for the cues', () => {
    const opened = through(firstLook, 'played', 'played', 'figure');
    expect(opened).toMatchObject({ view: 'figure', by: 'person' });
    expect(through(opened, 'played', 'played', 'played', 'waited', 'failed')).toBe(opened);
    expect(through(opened, 'cues')).toMatchObject({ view: 'cues', by: 'person' });
  });

  test('asking early skips the plays, turning the figure keeps it, and a missing figure gives way at once', () => {
    expect(through(firstLook, 'cues', 'played', 'played')).toMatchObject({ view: 'cues', by: 'person', plays: 0 });
    expect(through(firstLook, 'played', 'studied', 'played', 'played').view).toBe('figure');
    expect(through(firstLook, 'failed')).toMatchObject({ view: 'cues', by: 'auto' });
    expect(through(laterLook, 'played', 'waited', 'studied')).toBe(laterLook);
  });
});

test('only a completed movement counts as a play; pausing, Reduce Motion and the background add nothing', () => {
  const clock: Clock = { movement: 'goblet-squat', phase: 0 };
  const props = { movement: 'goblet-squat', playing: true, variant: 'tempo', label: '' } as const;
  expect(advance(clock, 900, 1, 1000)).toBe(false);
  for (const rate of [synchronize(clock, { ...props, playing: false }, false, true), synchronize(clock, props, true, true), synchronize(clock, props, false, false)]) {
    expect(rate).toBe(0);
    expect(advance(clock, 60_000, rate, 1000)).toBe(false);
  }
  expect(clock.phase).toBeCloseTo(0.9);
  expect(advance(clock, 200, 1, 1000)).toBe(true);
  expect(clock.phase).toBeCloseTo(0.1);
});

describe('a set remembers its view', () => {
  type Options = Parameters<typeof useCueSwap>[0];
  const open = (options: Partial<Options> & { slot: string }) =>
    renderHook((props: Options) => useCueSwap(props), { initialProps: { later: false, quiet: false, ...options } });

  test('a first set starts large, a later one on the cues, and leaving and returning changes nothing', async () => {
    const slot = fresh();
    const first = await open({ slot });
    expect(first.result.current.view).toBe('figure');
    await act(async () => first.result.current.send('played'));
    await first.unmount();
    const again = await open({ slot });
    expect(again.result.current).toMatchObject({ view: 'figure', plays: 1 });
    await act(async () => again.result.current.send('played'));
    expect(again.result.current.view).toBe('cues');
    // The next set, then a new exercise, then back, without unmounting in between.
    await again.rerender({ slot: slot + '-next', later: true, quiet: false });
    expect(again.result.current.view).toBe('cues');
    await again.rerender({ slot: fresh(), later: false, quiet: false });
    expect(again.result.current).toMatchObject({ view: 'figure', plays: 0 });
    await again.rerender({ slot, later: false, quiet: false });
    expect(again.result.current).toMatchObject({ view: 'cues', by: 'auto' });
  });

  test('a double tap counts once, and a tap that lands as the view changes by itself is not turned around', async () => {
    const { result } = await open({ slot: fresh() });
    await act(async () => { result.current.show('cues'); result.current.show('figure'); });
    expect(result.current.view).toBe('cues');
    await wait(cueSwap.settle);
    await act(async () => { result.current.show('figure'); result.current.show('cues'); });
    expect(result.current.view).toBe('figure');

    const { result: auto } = await open({ slot: fresh() });
    await act(async () => { auto.current.send('played'); auto.current.send('played'); auto.current.show('figure'); });
    expect(auto.current.view).toBe('cues');
  });

  test('with Reduce Motion the still picture has its moment, which waits while covered or in the background', async () => {
    let tell: (state: string) => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, listener: typeof tell) => {
      tell = listener;
      return { remove() {} };
    }) as never);
    AppState.currentState = 'active';
    const slot = fresh();
    const { result, rerender } = await open({ slot, quiet: true });
    await wait(cueSwap.still - 1);
    await rerender({ slot, later: false, quiet: true, held: true });
    await wait(cueSwap.still * 3);
    expect(result.current.view).toBe('figure');
    await rerender({ slot, later: false, quiet: true, held: false });
    await act(async () => tell('background'));
    await wait(cueSwap.still * 3);
    expect(result.current.view).toBe('figure');
    await act(async () => tell('active'));
    await wait(cueSwap.still);
    expect(result.current).toMatchObject({ view: 'cues', by: 'auto' });
  });
});

describe('the view that moves the parts', () => {
  const built = jest.fn();
  function Dancer() { useEffect(() => { built(); }, []); return <Text>Figure</Text>; }
  let swap: ReturnType<typeof useCueSwap>;
  function Host({ slot }: { slot: string }) {
    swap = useCueSwap({ slot, later: false, quiet: false });
    return <CueSwap swap={swap} figure={<Dancer />} controls={<Text>Pause</Text>} hint={<Text>Hint</Text>} cues={<Text>All cues</Text>}
      corner={{ key: <Text>Key</Text>, place: null }} size={{ corner: { width: 100, height: 100, top: 0 }, top: 50, bleed: 0 }}
      label={{ figure: 'Exercise view', cues: 'Cues view', hint: 'First cue', showFigure: 'Show exercise', showCues: 'Show cues', changed: 'Showing cues.' }} />;
  }
  const mount = () => render(<MotionProvider reduceMotion={false}><Host slot={fresh()} /></MotionProvider>);
  const at = (pageX: number, pageY = 0) => ({ nativeEvent: { pageX, pageY } });
  beforeEach(() => { built.mockClear(); });

  test('one figure lives through every change, and only the view in front can be reached', async () => {
    await mount();
    expect(screen.getByLabelText('Exercise view')).toBeTruthy();
    expect(screen.queryByText('All cues')).toBeNull();
    await act(async () => { swap.send('played'); swap.send('played'); });
    expect(screen.getByLabelText('Cues view')).toBeTruthy();
    expect(screen.getByText('All cues')).toBeTruthy();
    expect(screen.getByText('Showing cues.')).toBeTruthy();
    for (const gone of ['Pause', 'Figure', 'Hint']) expect(screen.queryByText(gone)).toBeNull();
    await wait(cueSwap.settle);
    await fireEvent.press(screen.getByRole('button', { name: 'Show exercise' }), at(0));
    expect(screen.getByText('Figure')).toBeTruthy();
    expect(screen.queryByText('Showing cues.')).toBeNull();
    await wait(cueSwap.settle);
    await fireEvent.press(screen.getByRole('button', { name: 'Show cues' }), at(0));
    expect(screen.getByText('All cues')).toBeTruthy();
    // Only a change nobody asked for is announced.
    expect(screen.queryByText('Showing cues.')).toBeNull();
    expect(built).toHaveBeenCalledTimes(1);
  });

  test('the hint skips ahead, and a drag across the small figure is not a tap', async () => {
    await mount();
    await fireEvent.press(screen.getByRole('button', { name: 'First cue' }));
    expect(screen.getByLabelText('Cues view')).toBeTruthy();
    await wait(cueSwap.settle);
    const small = screen.getByRole('button', { name: 'Show exercise' });
    await fireEvent(small, 'pressIn', at(20));
    await fireEvent.press(small, at(20 + cueSwap.slip * 4));
    expect(screen.getByLabelText('Cues view')).toBeTruthy();
    await fireEvent(small, 'pressIn', at(20));
    await fireEvent.press(small, at(22));
    expect(screen.getByLabelText('Exercise view')).toBeTruthy();
  });

  test('a press that began on “Show cues” still means that after the cues arrive by themselves', async () => {
    await mount();
    await fireEvent(screen.getByRole('button', { name: 'Show cues' }), 'pressIn', at(5));
    await act(async () => { swap.send('played'); swap.send('played'); });
    await wait(cueSwap.settle * 2);
    await fireEvent.press(screen.getByRole('button', { name: 'Show exercise' }), at(5));
    expect(screen.getByLabelText('Cues view')).toBeTruthy();
  });
});

describe('in a Tempo workout', () => {
  const launch = (shot: PreviewScreen) => render(<MotionProvider reduceMotion={false}>
    <Journeys launch={{ variant: 'tempo', scenario: 'week', local: true, screen: shot }} /></MotionProvider>);
  const view = (name: 'exercise' | 'cues') => screen.findByLabelText('One-arm row, ' + name + ' view');
  const value = (name: string) => screen.getByLabelText(name).props.accessibilityValue.text;

  test('numbers changed before and after the swap are the ones that are logged', async () => {
    await launch('workout');
    await view('exercise');
    await fireEvent.press(screen.getByLabelText('Increase Reps per side'));
    await fireEvent.press(screen.getByLabelText('Increase Weight · One dumbbell'));
    const weight = value('Weight · One dumbbell');
    expect(weight).not.toBe('20 lb');
    await fireEvent.press(screen.getByRole('button', { name: 'Show cues' }), { nativeEvent: {} });
    await view('cues');
    expect(value('Weight · One dumbbell')).toBe(weight);
    await fireEvent.press(screen.getByLabelText('Increase Reps per side'));
    expect(value('Reps per side')).toBe('10 reps');
    await wait(1000);
    await fireEvent.press(screen.getByLabelText('Log set 1'));
    expect(await screen.findByText('Logged ' + weight + ' × 10 reps')).toBeTruthy();
    // The next set of the same exercise opens on its cues.
    await wait(1000);
    await fireEvent.press(screen.getByLabelText('Skip rest'));
    await view('cues');
    expect(screen.getByLabelText('Log set 2')).toBeTruthy();
  });

  test('preview links open each state directly', async () => {
    const links = [['workout', 'exercise'], ['workout-cues', 'cues'], ['workout-figure', 'exercise'], ['workout-later', 'cues'], ['workout-still', 'exercise']] as const;
    for (const [shot, name] of links) {
      const shown = await launch(shot);
      await view(name);
      expect(!!screen.queryByLabelText('Next key pose')).toBe(shot === 'workout-still');
      expect(!!screen.queryByLabelText('Log set 2')).toBe(shot === 'workout-later');
      await shown.unmount();
    }
  });
});
