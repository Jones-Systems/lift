import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BigAndBold } from '../../src/features/easy-view/BigAndBold';
import { ez, ezSize, ezType, SHAPE_PAIRS, TEXT_PAIRS } from '../../src/features/easy-view/easytokens';
import { EasyViewGallery } from '../../src/features/easy-view/EasyViewGallery';
import { useFlow, type EasyScreen } from '../../src/features/easy-view/flow';
import { commas, liftedIn, MEASURES, setCount, WORKOUTS, weeksOf } from '../../src/features/easy-view/log';
import { OneAtATime } from '../../src/features/easy-view/OneAtATime';
import { TapToOpen } from '../../src/features/easy-view/TapToOpen';
import { contrastRatio } from '../../src/features/shared/contrast';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { findGalleryPage } from '../../src/gallery/registry';

const VIEWS = { turns: OneAtATime, bold: BigAndBold, folds: TapToOpen };
type Id = keyof typeof VIEWS;
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 59, right: 0, bottom: 34, left: 0 } };
let flow: ReturnType<typeof useFlow>;
function Harness({ id, at }: { id: Id; at: EasyScreen }) {
  flow = useFlow(at);
  const Screens = VIEWS[id];
  return <SafeAreaProvider initialMetrics={metrics}><MotionProvider reduceMotion><View><Screens flow={flow} /></View></MotionProvider></SafeAreaProvider>;
}
const show = (id: Id, at: EasyScreen) => render(<Harness id={id} at={at} />);
const press = (id: string) => fireEvent.press(screen.getByTestId(id));

afterEach(async () => { await cleanup(); jest.useRealTimers(); });

describe('Big view tokens', () => {
  test('every text pair is 7:1 or better and every shape with a meaning is 3:1 or better', () => {
    const below = (pairs: typeof TEXT_PAIRS, least: number) => pairs
      .map(([a, b]) => [a, b, contrastRatio(ez[a], ez[b])] as const).filter(([, , ratio]) => ratio < least).map(([a, b, ratio]) => `${a} on ${b}: ${ratio.toFixed(2)}`);
    expect(below(TEXT_PAIRS, 7)).toEqual([]);
    expect(below(SHAPE_PAIRS, 3)).toEqual([]);
  });

  test('nothing is drawn below 20 points, words to read start at 23, and nothing to press is under 60', () => {
    expect(Math.min(...Object.values(ezType).map(({ floor }) => floor))).toBe(20);
    expect(ezType.body.floor).toBeGreaterThanOrEqual(23);
    expect(Math.min(ezSize.target, ezSize.action, ezSize.step, ezSize.fold, ezSize.tabBlob)).toBeGreaterThanOrEqual(60);
  });
});

describe('Big view log', () => {
  test('totals are the sum of the sets underneath them', () => {
    const totals = Object.fromEntries(MEASURES.map((measure) => [measure, weeksOf(WORKOUTS, measure)]));
    expect(totals.workouts.total).toBe(WORKOUTS.length);
    expect(totals.weight.total).toBe(WORKOUTS.reduce((sum, workout) => sum + liftedIn(workout), 0));
    for (const { weeks, total } of Object.values(totals)) expect(weeks.reduce((sum, { amount }) => sum + amount, 0)).toBe(total);
    expect(commas(totals.weight.total)).toBe('10,404');
  });
});

describe('logging a set', () => {
  test('One at a time asks how many, then rests', async () => {
    await show('turns', 'workout');
    await press('ez-done');
    expect(flow.screen).toBe('count');
    await press('ez-reps-less');
    await press('ez-save-set');
    expect(flow.state.confirmed).toEqual([{ move: 0, set: 1, reps: 9, kg: 12 }]);
    expect(flow.screen).toBe('rest');
  });

  test('Big and bold saves the planned set in one press, and it can be corrected without saving it twice', async () => {
    await show('bold', 'workout');
    await press('ez-done');
    expect(flow.state.confirmed).toEqual([{ move: 0, set: 1, reps: 10, kg: 12 }]);
    await act(async () => flow.amend('reps', -1));
    expect(flow.state.confirmed).toEqual([{ move: 0, set: 1, reps: 9, kg: 12 }]);
  });

  test('Tap to open saves what its open mat says', async () => {
    await show('folds', 'workout');
    await act(async () => flow.step('reps', 1));
    await press('ez-done');
    expect(flow.state.confirmed).toEqual([{ move: 0, set: 1, reps: 11, kg: 12 }]);
  });

  test('a finished rest waits for a tap', async () => {
    jest.useFakeTimers();
    await show('bold', 'rest');
    await act(async () => { jest.advanceTimersByTime(120_000); });
    expect(flow.resting).toBe(false);
    expect(flow.screen).toBe('rest');
    await act(async () => flow.next());
    expect(flow.screen).toBe('workout');
    expect(flow.session.set).toBe(2);
  });

  test.each(Object.keys(VIEWS) as Id[])('%s goes from the finish to Progress with the workout counted once', async (id) => {
    await show(id, 'finish');
    const sets = setCount(flow.finished);
    await act(async () => flow.save());
    expect(flow.screen).toBe('progress');
    expect(flow.log).toHaveLength(WORKOUTS.length + 1);
    expect(setCount(flow.log[0])).toBe(sets);
  });
});

describe('Big view page', () => {
  test('is registered for the gallery and opens on its phone', async () => {
    expect(findGalleryPage('easy-to-see')?.title).toBe('Big view');
    await render(<SafeAreaProvider initialMetrics={metrics}><EasyViewGallery /></SafeAreaProvider>);
    expect(screen.getByTestId('easy-to-see-phone')).toBeTruthy();
    await press('ez-view');
    expect(screen.getByTestId('ez-choose')).toBeTruthy();
  });
});
