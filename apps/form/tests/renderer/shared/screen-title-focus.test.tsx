// VoiceOver goes to a new page's title once, and is otherwise left where the person put it.
import React, { useState } from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { ActivityFrame } from '../../../src/activity/presentation/ActivityScreens';
import { CheckIn } from '../../../src/features/adaptive/CheckIn';
import * as ui from '../../../src/features/shared/ui';
import { MotionProvider } from '../../../src/features/shared/motionProvider';

const { PlainAction, Screen, Sheet, Title } = ui;
const HiddenScreens = ui.HiddenScreens ?? (({ children }: { children: React.ReactNode }) => <>{children}</>);

let moves: unknown[] = [];
beforeEach(() => {
  jest.useFakeTimers();
  moves = [];
  jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation((node, type) => {
    const { props } = node as unknown as { props: { children: string } };
    moves.push([type, props.children]);
  });
});
afterEach(async () => { await cleanup(); jest.useRealTimers(); jest.restoreAllMocks(); });
const wait = () => act(async () => { jest.advanceTimersByTime(2000); });

test('a new page moves VoiceOver to its title once, and a refresh or a changed name does not', async () => {
  const page = (id: string, title: string, extra?: React.ReactNode) => <Screen testID={id}><Title text={title} />{extra}</Screen>;
  const view = await render(page('today', 'Hello, there.'));
  await wait();
  expect(moves).toEqual([['focus', 'Hello, there.']]);
  await view.rerender(page('today', 'Hello, Sam.', <PlainAction label="New" />)); await wait();
  expect(moves).toHaveLength(1);
  await view.rerender(page('history', 'History')); await wait();
  expect(moves.slice(1)).toEqual([['focus', 'History']]);
});

test('a page that loads first gets its title when it arrives, and a later reload leaves VoiceOver alone', async () => {
  const page = (ready: boolean) => <Screen testID="stats">{ready ? <Title text="Stats" /> : null}</Screen>;
  const view = await render(page(false)); await wait();
  expect(moves).toEqual([]);
  for (const ready of [true, false, true]) { await view.rerender(page(ready)); await wait(); }
  expect(moves).toEqual([['focus', 'Stats']]);
});

test('a title that appears inside the page, without the page itself updating, is still found', async () => {
  function Late() {
    const [ready, setReady] = useState(false);
    return ready ? <Title text="Ready" /> : <PlainAction label="Load" onPress={() => setReady(true)} />;
  }
  await render(<Screen testID="late"><Late /></Screen>); await wait();
  await fireEvent.press(screen.getByRole('button', { name: 'Load' })); await wait();
  expect(moves).toEqual([['focus', 'Ready']]);
});

// The native modal unmounts immediately in the renderer. Keep the callbacks so
// the test can deliver the presentation and dismissal events at native times.
function modalFor(title: string) {
  for (let node = screen.getByText(title).parent; node; node = node.parent) {
    if (node.props.onShow && node.props.onDismiss) return node;
  }
  throw new Error('Sheet must have a native modal');
}

test('only the presented sheet takes focus, then its page gets it back after dismissal', async () => {
  const page = (open: boolean) => <ui.SheetHost><Screen testID="page"><Title text="Page" /></Screen>
    <Sheet visible={open} title="Sheet" onClose={() => {}}>{null}</Sheet></ui.SheetHost>;
  const view = await render(page(false)); await wait();
  await view.rerender(page(true)); await wait();
  expect(moves).toEqual([['focus', 'Page']]);
  const modal = modalFor('Sheet');
  const dismiss = modal.props.onDismiss;
  await fireEvent(modal, 'show');
  expect(moves).toEqual([['focus', 'Page'], ['focus', 'Sheet']]);
  await view.rerender(page(false)); await wait();
  expect(moves).toHaveLength(2);
  await act(async () => { dismiss(); });
  expect(moves.at(-1)).toEqual(['focus', 'Page']);
});

test('a sheet opened during page arrival takes priority and cannot focus a hidden page on close', async () => {
  const page = (hidden: boolean) => <HiddenScreens hidden={hidden}>
    <Screen testID="page"><Title text="Page" /></Screen>
    <Sheet visible title="Details" onClose={() => {}}>{null}</Sheet>
  </HiddenScreens>;
  const view = await render(page(false));
  await fireEvent(modalFor('Details'), 'show');
  await wait();
  expect(moves).toEqual([['focus', 'Details']]);
  await view.rerender(page(true));
  await fireEvent(modalFor('Details'), 'dismiss');
  expect(moves).toHaveLength(1);
});

test('a sheet drops its slide when Reduce Motion changes', async () => {
  const sheet = (reduced: boolean) => <MotionProvider reduceMotion={reduced}>
    <Sheet visible title="Details" onClose={() => {}}>{null}</Sheet>
  </MotionProvider>;
  const view = await render(sheet(false));
  expect(modalFor('Details').props.animationType).toBe('slide');
  await view.rerender(sheet(true));
  expect(modalFor('Details').props.animationType).toBe('none');
});

test('a page kept behind another takes no focus until it is shown again', async () => {
  const both = (hidden: boolean, title: string) => <HiddenScreens hidden={hidden}><Screen testID={title}><Title text={title} /></Screen></HiddenScreens>;
  const view = await render(both(true, 'Today')); await wait();
  await view.rerender(both(true, 'Workout')); await wait();
  expect(moves).toEqual([]);
  await view.rerender(both(false, 'Workout')); await wait();
  expect(moves).toEqual([['focus', 'Workout']]);
});

test('covering a page before its title arrives cancels the pending move', async () => {
  const page = (hidden: boolean) => <HiddenScreens hidden={hidden}><Screen><Title text="Covered" /></Screen></HiddenScreens>;
  const view = await render(page(false));
  await view.rerender(page(true)); await wait();
  expect(moves).toEqual([]);
  await view.rerender(page(false)); await wait();
  expect(moves).toEqual([['focus', 'Covered']]);
});

test('leaving before the move happens cancels it', async () => {
  const view = await render(<Screen testID="gone"><Title text="Gone" /></Screen>);
  await view.unmount(); await wait();
  expect(moves).toEqual([]);
});

test('each Activity page counts as a new page although they share one frame', async () => {
  const view = await render(<ActivityFrame title="Activity">{null}</ActivityFrame>); await wait();
  await view.rerender(<ActivityFrame title="Log activity">{null}</ActivityFrame>); await wait();
  expect(moves).toEqual([['focus', 'Activity'], ['focus', 'Log activity']]);
});

test('the warning to stop exercising is not talked over by a move to the title', async () => {
  const at = '2026-01-01T12:00:00.000Z';
  await render(<CheckIn plan={{ id: 'plan', revision: 1, name: 'Plan', minutes: 30, archived: false, createdAt: at, updatedAt: at, items: [] }}
    request={{ turns: [] } as never} names={new Map()} goals={[]} equipment={[]} uncertain onUncertain={() => {}} onConfirm={() => {}} onWarning={() => {}} />);
  await wait();
  expect(screen.getByText(/^Stop exercising/)).toBeTruthy();
  expect(moves).toEqual([]);
});
