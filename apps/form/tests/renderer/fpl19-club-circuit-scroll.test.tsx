// FPL-19 Club Circuit (B) tab roots: one persistent page scroll view keeps each tab's own offset across
// tab switches (no remount, no jump to top); re-selecting the current tab returns it to the top.
import 'react-native-gesture-handler/jestSetup';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, ScrollView } from 'react-native';
import VariantApp from '../../src/variants/b';

const settle = () => act(async () => { await Promise.resolve(); });
const page = () => screen.getByTestId('b.page-scroll');
const scrollBy = (y: number) => act(async () => {
  fireEvent.scroll(page(), { nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 402, height: 2400 }, layoutMeasurement: { width: 402, height: 700 } } });
});
const tab = (id: string) => fireEvent.press(screen.getByTestId(`b.tab.${id}`));

let scrollTo: ReturnType<typeof jest.spyOn>;
beforeEach(() => {
  scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo');
  scrollTo.mockClear();
});

describe('Club Circuit per-tab scroll', () => {
  test('each tab restores its own offset instead of remounting at the top', async () => {
    await render(<VariantApp initialScreen="today" />);
    await settle();
    const first = page();

    await scrollBy(320);
    await tab('plan');
    expect(screen.getByTestId('b.screen.plan')).toBeTruthy();
    // Plan has never been scrolled: it starts at the top, without animation.
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false });

    await scrollBy(140);
    await tab('today');
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 320, animated: false });

    await tab('plan');
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 140, animated: false });

    // The same scroll view instance serves every tab: it was never keyed out and remounted.
    expect(page()).toBe(first);
  });

  test('in-page navigation (Review workout) restores the destination tab the same way', async () => {
    await render(<VariantApp initialScreen="workout" />);
    await settle();
    await scrollBy(260);
    await tab('today');
    await scrollBy(90);
    await fireEvent.press(screen.getByTestId('b.today.review-workout'));
    expect(screen.getByTestId('b.screen.workout')).toBeTruthy();
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 260, animated: false });
  });

  test('settling scroll events (end of drag, end of momentum) update the remembered offset', async () => {
    await render(<VariantApp initialScreen="progress" />);
    await settle();
    await act(async () => {
      fireEvent(page(), 'momentumScrollEnd', { nativeEvent: { contentOffset: { x: 0, y: 410 } } });
    });
    await tab('coach');
    await tab('progress');
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 410, animated: false });
  });

  test('re-selecting the current tab scrolls it to the top and forgets the old offset', async () => {
    await render(<VariantApp initialScreen="plan" />);
    await settle();
    await scrollBy(500);
    scrollTo.mockClear();

    await tab('plan');
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: true });

    await tab('today');
    await tab('plan');
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false });
  });

  test('under Reduce Motion, returning to the top is immediate', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await render(<VariantApp initialScreen="today" />);
    await settle();
    await scrollBy(200);
    await tab('today');
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false });
  });
});
