// Try it on the person: a finger moves the body, the words come because of it, and every lesson can be finished, stopped and found again.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { lessons } from '../../src/teaching/core/lessons';
import { clipOf, madeClips } from '../../src/teaching/figure/clips';
import { show as version } from '../../src/teaching/show';
import { gentle } from '../../src/teaching/show/gentle';
import { momentAt, nearest, onRail, railOf } from '../../src/teaching/show/hold';
import { jointOf, parts, seenIn, stopLines } from '../../src/teaching/show/say';
import { screens } from '../../src/whole/areas';
import { launch } from '../../src/whole/core/store';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers(); Object.assign(screens, version.screens); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const open = async (at: string, state?: string, p?: Record<string, string>) => { await render(<Host version={version} start={() => launch(at, state, false, p)} />); await wait(1500); };
const top = (id: string) => screen.getAllByTestId(id, { includeHiddenElements: true }).at(-1)!, has = (id: string) => screen.queryAllByTestId(id).length > 0;
const press = async (id: string) => { await fireEvent.press(top(id)); await wait(1200); };
const words = (text: string) => screen.queryAllByText(text, { exact: false }).length > 0;
/** The whole stop line is in view, with nothing left out. */
const stops = (l: (typeof lessons)[number]) => { expect(stopLines(l).join(' ')).toBe(l.stop); for (const line of stopLines(l)) expect(words(line)).toBe(true); };
const more = async (times: number, name = 'increment') => { for (let i = 0; i < times; i += 1) { await fireEvent(top('pull'), 'accessibilityAction', { nativeEvent: { actionName: name } }); await wait(1100); } };

describe('a finger on the body', () => {
  test.each([...madeClips, ...Object.values(gentle)])('%s can be moved from one end to the other', (show) => {
    for (const side of ['right', 'left'] as const) {
      const rail = railOf(show, jointOf(show), side, 400, 480, 0), a = onRail(rail, 0), b = onRail(rail, 1);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(15);
      for (const share of [0, 0.25, 0.5, 0.75, 1]) { const p = onRail(rail, share), back = onRail(rail, nearest(rail, p, share)); expect(Math.hypot(p.x - back.x, p.y - back.y)).toBeLessThan(1); expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(400); expect(p.y).toBeGreaterThan(0); expect(p.y).toBeLessThan(480); }
    }
  });
  test('the left side moves the left leg', () => {
    const still = clipOf('hip-turn').pose(momentAt('hip-turn', 0, 'left')), left = clipOf('hip-turn').pose(momentAt('hip-turn', 1, 'left')), right = clipOf('hip-turn').pose(momentAt('hip-turn', 1, 'right'));
    expect(Math.abs(left.left.ankle[2] - still.left.ankle[2])).toBeGreaterThan(0.1); expect(left.right.ankle[2]).toBeCloseTo(still.right.ankle[2], 2); expect(Math.abs(right.right.ankle[2] - still.right.ankle[2])).toBeGreaterThan(0.1);
  });
});

describe('a lesson', () => {
  test('the point comes only after the person has been moved, and says what happens on the way', async () => {
    await open('lesson', 'ankles', { lesson: 'ankles' }); expect(words('Slide the knee toward the wall')).toBe(true); expect(has('point')).toBe(false);
    await more(2); expect(words('The shin tips over the foot')).toBe(true); expect(top('pull').props.accessibilityValue.text).toBe('The shin tips over the foot'); expect(has('point')).toBe(false);
    await more(3); expect(has('point')).toBe(true); expect(words('The knee is at the wall')).toBe(true);
  });
  test.each(lessons.map((l) => [l.id, l] as const))('%s goes all the way to its line to remember, in its own words', async (id, l) => {
    await open('lesson', 'ankles', { lesson: id });
    if (l.stopFirst) { stops(l); expect(has('pull')).toBe(false); expect(has('body')).toBe(false); await press('start'); } await press('next'); expect(words(l.point)).toBe(true); await press('next');
    for (const step of l.steps) { await wait(4000); expect(words(step)).toBe(true); await press('next'); }
    if (l.pair) { expect(words(l.pair.a.word)).toBe(true); expect(words(l.pair.b.word)).toBe(true); await press('next'); }
    stops(l); expect(has('skip')).toBe(true); expect(has('pull')).toBe(false); await press('start'); expect(words(l.doThis)).toBe(true); expect(words(l.notice)).toBe(true); expect(has('hurt')).toBe(true); expect(has('skip')).toBe(true);
    await press('easier'); expect(words(l.easier)).toBe(true); await press('easier'); expect(words(l.doThis)).toBe(true); await press('next');
    expect(words(l.noticed.ask)).toBe(true); const a = l.noticed.answers[0].id; if (l.noticed.sides) { await press(`noticed-right-${a}`); await press(`noticed-left-${a}`); } else await press(`noticed-${a}`);
    await press('finish'); expect(words(l.remember)).toBe(true); expect(words('You noticed')).toBe(true); await press('lesson-done'); expect(has('lesson-end')).toBe(false); expect(has('lesson-panel')).toBe(false);
  });
  test('"It hurt" opens help, and nothing counts as done', async () => {
    await open('today', 'ankles'); await press('panel-open'); for (let i = 0; i < 6; i += 1) await press('next'); await press('start'); await press('hurt'); expect(words('When to get help')).toBe(true); await press('help-done'); expect(has('stopped')).toBe(true); await press('leave');
    expect(has('lesson')).toBe(false); expect(has('lesson-panel')).toBe(false); await press('tab-more'); await press('more-learn'); await press('part-ankles'); expect(words('Not tried yet')).toBe(true);
  });
  test('closing part way keeps the place', async () => {
    await open('today', 'ankles'); await press('panel-open'); await press('next'); await press('next'); await press('next'); await press('lesson-close'); expect(has('lesson-panel')).toBe(false);
    await press('tab-more'); await press('more-learn'); await press('part-ankles'); await press('open-lesson'); await wait(4000); expect(has('step-1')).toBe(true);
  });
  test('after a check the squat starts with the chair', async () => { await open('lesson', 'ankles', { lesson: 'squat', from: 'check' }); expect(top('pull').props.accessibilityValue.text).toBe('Standing'); for (let i = 0; i < 6; i += 1) await press('next'); await press('start'); expect(words('Use a firm, high chair')).toBe(true); });
  test('the person is never seen from the same place twice in a row', () => { for (const l of lessons) { const places = l.steps.map((_, n) => JSON.stringify(seenIn(l, n))); places.forEach((x, n) => { if (n) expect(x).not.toBe(places[n - 1]); }); } });
  test('someone who has done it before is asked what they will focus on, before they see the cue', async () => {
    await open('lesson', 'all', { lesson: 'squat', part: 'now' }); await press('start'); expect(words('What will you focus on?')).toBe(true); expect(has('cue')).toBe(false); await press('start'); expect(words('Only as low as you can control')).toBe(true); await press('start'); expect(words('Do five slow ones.')).toBe(true);
  });
  test('a lesson that is not for everyone can be skipped before anything moves, and says so again when it is opened later', async () => {
    await open('today', 'off'); await press('tab-more'); await press('more-learn'); await press('part-balance'); expect(has('pull')).toBe(false); await press('open-lesson'); expect(has('stop-line')).toBe(true); await press('start'); await press('next'); await press('next'); await press('lesson-close');
    await press('open-lesson'); expect(has('stop-line')).toBe(true); expect(has('pull')).toBe(false); await press('skip'); expect(has('lesson')).toBe(false); expect(has('lessons')).toBe(true);
  });
});

describe('the panel and the way back', () => {
  test('nothing is chosen for anyone the first time, and each pace can be picked there', async () => {
    await open('today', 'start'); for (const x of ['daily', 'weekly', 'off']) expect(top(`pace-${x}`).props.accessibilityState?.selected ?? false).toBe(false);
    await press('pace-weekly'); expect(has('panel-often')).toBe(true); await press('panel-often'); await press('often-off'); await press('often-done'); expect(has('lesson-panel')).toBe(false);
  });
  test('a drag on the panel says what is happening, and "Not today" puts it away', async () => { await open('today', 'ankles'); await more(3); expect(words('The shin tips over the foot')).toBe(true); await press('panel-later'); expect(has('lesson-panel')).toBe(false); });
  test('Learn brings a part to the person, with what was noticed and when', async () => {
    await open('lessons', 'all'); await press('part-ankles'); expect(words('Both: it touched')).toBe(true); expect(words('Left: not close')).toBe(true); await press('noted-2026-11-26'); expect(Math.round(top('pull').props.accessibilityValue.now)).toBe(42); await press('part-squat'); expect(words('Did your heels stay down?')).toBe(true);
    expect(parts.flatMap((x) => x.lessons).sort()).toEqual(lessons.map((l) => l.id).sort());
  });
  test('a movement has one way into its lesson', async () => { await open('movement', undefined, { id: 'goblet-squat' }); await press('to-lesson'); expect(has('lesson')).toBe(true); await press('lesson-close'); expect(has('movement')).toBe(true); });
});
