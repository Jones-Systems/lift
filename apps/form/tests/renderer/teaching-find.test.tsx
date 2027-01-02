// Start with your own body: a guess on the panel, a try on each side, what was noticed, then the explanation built around it. Pain stops
// it and records nothing. Every lesson runs on the same screens, and trying one again keeps the earlier time.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { Dimensions } from 'react-native';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { find as version } from '../../src/teaching/find';
import { clipOf } from '../../src/teaching/figure/clips';
import { lessons } from '../../src/teaching/core/lessons';
import { keptIn } from '../../src/teaching/core/keep';
import { ownMove } from '../../src/teaching/find/moves';
import { ideasFor, sayNoticed, secondsOf, shareAt, turnsOf, wordsFor } from '../../src/teaching/find/tries';
import { screens } from '../../src/whole/areas';
import { launch, useForm } from '../../src/whole/core/store';
import type { Facts, Params } from '../../src/whole/core/types';
import { foot, shin, thigh } from '../../src/movements/figure/athlete/kinematics';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
let facts: Facts; function Watch() { facts = useForm().s; return null; }
const Frame = version.Frame, watched = { ...version, Frame: () => <><Frame /><Watch /></> };
const phone = { width: 402, height: 874, scale: 3, fontScale: 1 };
beforeEach(() => { jest.useFakeTimers(); Dimensions.set({ window: phone, screen: phone }); version.before?.(); Object.assign(screens, version.screens); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const open = async (at: string, state?: string, p?: Params) => { await render(<Host version={watched} start={() => launch(at, state, false, p)} />); await wait(1500); };
const top = (id: string) => screen.getAllByTestId(id).at(-1)!, has = (id: string) => screen.queryAllByTestId(id).length > 0, press = async (id: string) => { await fireEvent.press(top(id)); await wait(450); };
const says = (words: string | RegExp) => screen.queryAllByText(words).length > 0, /** What to do is said one sentence to a line. */ saysAll = (words: string) => says(words) || words.split(/(?<=[.?!]) /).every((x) => says(x)), kept = () => keptIn(facts);

describe('every page and moment', () => {
  const all = ['today', 'lesson', 'lessons', 'learn', 'movement', 'lesson-often', 'lesson-help'].flatMap((name) => Object.keys({ start: 0, ...version.screens[name].states }).map((state) => [name, state] as const));
  test.each(all)('%s (%s) opens with a way on', async (name, state) => { await open(name, state); expect(has('placeholder-screen')).toBe(false); expect(['tab-today', 'back', 'lesson-close', 'sheet-close', 'panel-later'].some(has)).toBe(true); });
});

describe('the panel', () => {
  test('asks about your own body and how often, and chooses nothing for you', async () => {
    await open('today', 'start'); expect(has('guess-0')).toBe(true); expect(has('pace-daily')).toBe(true); expect(kept().often).toBeNull();
    await press('pace-weekly'); expect(kept().often).toBe('weekly'); expect(has('pace-daily')).toBe(false); expect(has('panel-often')).toBe(true);
  });
  test('an answer goes straight to trying it, and is never marked', async () => {
    await open('today', 'ankles'); await press('guess-1'); expect(has('start')).toBe(true); expect(says(/wrong|correct/i)).toBe(false);
  });
  test('not today puts it away', async () => { await open('today', 'ankles'); await press('panel-later'); expect(has('find-panel')).toBe(false); expect(kept().passed).toBe(1); });
  test('goes on from what was noticed when it was left part way', async () => { await open('today', 'partway'); expect(says('You noticed your heels lifted a little.')).toBe(true); await press('panel-open'); expect(has('line-step-2')).toBe(true); });
});

test('a month on, the panel offers an old one again with what was noticed', async () => { await open('today', 'all'); expect(says('You noticed your muscles working.')).toBe(true); expect(says('That was Nov 24. Try it again and see.')).toBe(true); });

describe('a lesson', () => {
  test('tries the right, then the left, and builds the explanation on both', async () => {
    await open('lesson', 'start', { lesson: 'ankles' }); await press('guess-0'); expect(says('Right knee first')).toBe(true); expect(says(lessons.find((l) => l.id === 'ankles')!.stop)).toBe(true);
    await press('start'); await press('stops'); expect(says(lessons.find((l) => l.id === 'ankles')!.stop)).toBe(true); expect(says('Paused')).toBe(true); await press('stops'); await wait(26_000); await wait(1000); expect(says('How close did your right knee get?')).toBe(true);
    await press('answer-0'); await press('next'); expect(says('Now your left knee')).toBe(true); await press('start'); await press('next'); await press('answer-1'); await press('next');
    expect(has('both-sides')).toBe(true); expect(says('You noticed your right knee touched the wall and your left knee came close.')).toBe(true);
    await press('next'); expect(has('line-step-1')).toBe(true); expect(has('line-point')).toBe(false); await press('next'); expect(has('line-point')).toBe(true); await press('next'); await press('next'); expect(kept().done.some((d) => d.id === 'ankles')).toBe(false);
    await press('finish'); expect(says('There’s no pass mark.')).toBe(true); expect(kept().notes[0]).toMatchObject({ lesson: 'ankles', onRight: 'touch', onLeft: 'close', guess: 'Yes', date: '2027-01-06' }); await press('lesson-done'); expect(has('lesson')).toBe(false);
  });
  test('pain opens help and records nothing, even after reading on', async () => {
    await open('lesson', 'midway', { lesson: 'hips' }); const before = kept().done.length; await press('guess-0'); await press('hurt'); expect(has('help-done')).toBe(true); await press('help-done'); await press('read-on'); while (has('next')) await press('next'); await press('finish');
    expect(kept().done.length).toBe(before); expect(kept().notes[0].answer).not.toBe('hurt'); await press('lesson-done'); expect(has('lesson')).toBe(false);
  });
  test('the easier way is one tap, and a check leads with the chair', async () => {
    const squat = lessons.find((l) => l.id === 'squat')!; await open('lesson', 'start', { lesson: 'squat', from: 'check' }); expect(says('You saw that you used your hands to get up from the chair.')).toBe(true); await press('try-chair'); expect(saysAll(squat.easier)).toBe(true); await press('easier'); expect(saysAll(squat.doThis)).toBe(true);
  });
  test('closing part way keeps the place', async () => { await open('lesson', 'start', { lesson: 'hips' }); await press('guess-0'); await press('start'); await press('lesson-close'); expect(kept().at).toEqual({ id: 'hips', step: 1 }); expect(kept().done.some((d) => d.id === 'hips')).toBe(false); });
  test.each(lessons.map((l) => l.id))('%s goes from a guess to its last line, with every word of it', async (id) => {
    const l = lessons.find((x) => x.id === id)!, seen = new Set<string>(), look = () => [l.point, ...l.steps, l.doThis, l.stop, l.remember].forEach((w) => { if (saysAll(w)) seen.add(w); }); await open('lesson', 'start', { lesson: id }); await press('guess-0');
    for (let i = 0; i < 24 && !has('lesson-done'); i += 1) { look(); if (has('start')) { await press('start'); await press('next'); } else if (has('finish')) await press('finish'); else { if (has('answer-right')) await press('answer-right'); else if (has('answer-arm')) await press('answer-arm'); else if (has('answer-0')) await press('answer-0'); await press('next'); } }
    look(); expect([...seen].sort()).toEqual([...new Set([l.point, ...l.steps, l.doThis, l.stop, l.remember])].sort()); expect(kept().notes[0].lesson).toBe(id);
  });
});

test('past lessons show two times next to each other, and trying again adds one', async () => {
  await open('lessons', 'all'); await press('part-ankles'); expect(has('both-sides')).toBe(true); expect(top('time-0').props.accessibilityLabel).toBe('Dec 25. Both knees touched the wall.'); expect(top('time-1').props.accessibilityLabel).toBe('Nov 26. Your right knee touched the wall and your left knee wasn’t close.');
  const before = kept().notes.length; await press('try-again'); await press('start'); await press('next'); await press('answer-0'); await press('next'); await press('start'); await press('next'); await press('answer-0'); await press('next'); while (has('next')) await press('next'); await press('finish'); expect(kept().notes.length).toBe(before + 1);
});
test('the movement page asks the question that goes with it', async () => { await open('movement', 'midway', { id: 'goblet-squat' }); expect(has('own-body')).toBe(true); await press('guess-0'); expect(has('start')).toBe(true); });

describe('what it says and shows', () => {
  test('repeats an answer and never reads anything into it', () => { for (const l of lessons) for (const a of l.noticed.answers) { const g = l.noticed.sides ? { onRight: a.id, onLeft: a.id } : { answer: a.id }, words = sayNoticed(l, g)!; expect(words).toMatch(/^You noticed /); expect(words).not.toMatch(/\b(weak|bad|stiff|tight|problem|should|less than|normal)\b/i); } });
  test('everyone gets the point and every step, whatever they answered', () => { for (const l of lessons) for (const a of [{ id: undefined }, ...l.noticed.answers]) expect(ideasFor(l, { answer: a.id }, false).map((x) => x.key).sort()).toEqual(['point', ...l.steps.map((_, i) => `step-${i}`)]); });
  test('how to stand and what to hold is said before a try, not after', () => { for (const l of lessons.filter((x) => ['squat', 'balance', 'sides', 'hinge', 'lineup', 'good-form'].includes(x.id))) expect(wordsFor(l, false).join(' ')).toMatch(/fixed counter/); });
  test('an easier way that is only smaller still says how to do the movement', () => { for (const id of ['hips', 'pushup', 'side-hold']) { const l = lessons.find((x) => x.id === id)!; expect(wordsFor(l, true)).toEqual(expect.arrayContaining([l.doThis, l.easier])); } const squat = lessons.find((l) => l.id === 'squat')!; expect(wordsFor(squat, true)).toEqual([squat.easier]); });
  test('a try starts and ends at rest and fits its seconds', () => { for (const l of lessons) { const all = secondsOf(l); expect(shareAt(l, 0, 2.4).share).toBe(0); expect(shareAt(l, all, 2.4).share).toBe(0); expect(Math.max(...Array.from({ length: 200 }, (_, i) => shareAt(l, (all * i) / 200, 2.4).share))).toBeCloseTo(1, 1); expect(all * turnsOf(l).length).toBeGreaterThanOrEqual(l.seconds - 1); } });
  test('the easier ways and the other side are bodies that could exist', () => {
    const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    for (const move of ['ankle-sit', 'knee-out', 'press', 'sit-tall', 'sit-fold', 'arm-up', 'ankle-wall', 'side-wall'] as const) for (const side of ['right', 'left'] as const) for (let i = 0; i <= 20; i += 1) { const pose = clipOf(ownMove(move, side)).pose(i / 20); for (const x of [pose.left, pose.right]) { expect(far(x.hip, x.knee)).toBeCloseTo(thigh, 1); expect(far(x.knee, x.ankle)).toBeCloseTo(shin, 1); expect(far(x.ankle, x.toe)).toBeCloseTo(foot, 1); } }
  });
});
describe('places to tap on the body', () => {
  const toQuestion = async () => { await open('lesson', undefined, { lesson: 'side-hold' }); await press('guess-0'); for (const _ of turnsOf(lessons.find((l) => l.id === 'side-hold')!)) { await press('start'); await press('next'); } };
  test('stand beside the body when there is room', async () => { await toQuestion(); expect(has('answer-waist')).toBe(true); });
  test('are plain answers under the question on a small phone, with none cut off', async () => { const small = { ...phone, width: 320, height: 568 }; Dimensions.set({ window: small, screen: small }); await toQuestion(); expect(has('answer-waist')).toBe(false); expect(screen.getAllByTestId(/^answer-\d$/)).toHaveLength(lessons.find((l) => l.id === 'side-hold')!.noticed.answers.length); });
});
