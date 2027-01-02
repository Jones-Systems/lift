// Lessons that come where you train: the panel names today's movement, the thing to look for never holds up a set, one question comes in
// the rest, and what was noticed can be found again on the movement.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { lessons } from '../../src/teaching/core/lessons';
import { fit as version } from '../../src/teaching/fit';
import { lineOf, lookOf, sayNote, stopParts } from '../../src/teaching/fit/looks';
import { many } from '../../src/teaching/fit/match';
import { movements } from '../../src/movements/data/movements';
import { screens } from '../../src/whole/areas';
import { launch } from '../../src/whole/core/store';
import type { Facts, Params } from '../../src/whole/core/types';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers(); Object.assign(screens, version.screens); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });

const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const open = async (at: string, state?: string, p: Params = {}, change?: (f: Facts) => Facts) => { await render(<Host version={version} start={() => { const s = launch(at, state, false, p); return change ? { ...s, ...change(s) } : s; }} />); await wait(1200); };
const top = (id: string) => screen.getAllByTestId(id).at(-1)!;
const press = async (id: string) => { await fireEvent.press(top(id)); await wait(450); };
const has = (id: string) => screen.queryAllByTestId(id).length > 0, sees = (words: string | RegExp) => screen.queryAllByText(words).length > 0;

describe('the panel', () => {
  test.each([['ankles', 'For today’s goblet squats', 'Heels stay down'], ['midway', 'For today’s goblet squats', 'Only as low as you can control'], ['sides', 'For today’s one-arm rows', 'Same work on both sides'], ['rest-day', 'No workout today', 'How your ankles bend'], ['all', 'For today’s dumbbell deadlifts', 'Fold at your hips'], ['again', 'For today’s goblet squats', 'What will you focus on?']])('%s', async (state, where, title) => { await open('today', state); expect(sees(where)).toBe(true); expect(sees(title)).toBe(true); });
  test('the first one asks how often, with nothing chosen', async () => { await open('today', 'start'); expect(sees('How often should one come up?')).toBe(true); await press('pace-weekly'); expect(has('panel-often') || !has('fit-panel')).toBe(true); });
  test.each(['finished', 'away', 'off', 'break'])('stays away: %s', async (state) => { await open('today', state); expect(has('fit-panel')).toBe(false); });
  test('after today’s workout it speaks of the next one', async () => { await open('today', 'done'); expect(sees('For next time')).toBe(true); expect(has('panel-there')).toBe(false); });
  test('waiting for the movement counts as choosing, and can be put back', async () => { await open('today', 'midway'); await press('panel-there'); expect(has('fit-panel')).toBe(false); expect(sees('It waits at your goblet squats.')).toBe(true); await press('undo'); await wait(1200); expect(has('fit-panel')).toBe(true); });
});
describe('in the workout', () => {
  test('from the panel to the finish', async () => {
    await open('today', 'ankles'); await press('panel-there'); await press('start'); await press('warm-skip');
    expect(sees('Look for')).toBe(true); expect(has('log')).toBe(true); expect(has('reps')).toBe(true); expect(sees(/Stop for pain or a pinch/)).toBe(true);
    await wait(10_600); expect(has('look-line')).toBe(true); expect(has('cues')).toBe(true);
    await press('log'); expect(sees('Did your heels stay down?')).toBe(true); expect(has('skip-rest')).toBe(true);
    await press('answer-little'); expect(sees('Your heels lifted a little')).toBe(true); expect(sees(/Your ankle lets your shin lean forward/)).toBe(true); await press('next'); expect(has('more-rest')).toBe(true);
    await press('skip-rest'); await press('log'); expect(has('in-rest')).toBe(false); expect(has('between')).toBe(true); await press('skip-rest');
    for (let i = 0; i < 11; i += 1) { expect(has('look-beside') || sees('Look for')).toBe(false); await press('log'); expect(has('in-rest')).toBe(false); if (has('skip-rest')) await press('skip-rest'); }
    expect(has('looked')).toBe(true); expect(sees(/Your heels lifted a little/)).toBe(true); await press('whole-lesson'); expect(has('lesson')).toBe(true);
  }, 30_000);
  test('the next time, it asks what to focus on before it shows', async () => {
    await open('today', 'again'); expect(sees('Last time: your heels lifted a little')).toBe(true); await press('panel-there'); await press('start'); await press('warm-skip');
    expect(sees('What will you focus on?')).toBe(true); expect(sees('Heels stay down')).toBe(false); expect(sees(/Stop for pain or a pinch/)).toBe(true); expect(has('log')).toBe(true);
    await wait(4200); expect(sees('Heels stay down')).toBe(true); expect(sees('What will you focus on?')).toBe(false); await wait(6400); expect(has('look-line')).toBe(true);
  });
  test('or at once, with a tap', async () => { await open('workout', 'recall'); await press('tell'); expect(sees('Heels stay down')).toBe(true); });
  test('a set can be logged while the thing to look for is up', async () => { await open('workout', 'look'); await press('log'); expect(sees('Did your heels stay down?')).toBe(true); await press('skip-rest'); expect(has('log')).toBe(true); });
  test('pain opens help and keeps nothing', async () => { await open('workout', 'question'); await press('hurt'); expect(has('sheet')).toBe(true); expect(sees(/Leave it there for today. If it keeps/)).toBe(true); await press('help-done'); expect(has('hurt-sore')).toBe(true); expect(has('hurt-swap')).toBe(false); await press('skip-move'); expect(has('in-rest')).toBe(false); });
  test('skipping it leaves the workout as it was', async () => { await open('workout', 'look'); await press('skip'); expect(has('look-line')).toBe(false); await press('log'); expect(has('in-rest')).toBe(false); });
  test('both sides get the same work', async () => { await open('workout', 'look-sides'); expect(has('both-sides')).toBe(true); expect(sees('Same work on both sides')).toBe(true); });
  test.each(['away', 'off'])('nothing comes after %s', async (state) => { await open('today', state); await press('start'); await press('warm-skip'); expect(sees('Look for')).toBe(false); });
});
describe('the whole lesson', () => {
  test.each(lessons.map((l) => l.id))('%s runs from start to finish', async (id) => {
    const l = lessons.find((x) => x.id === id)!; await open('lesson', 'start', { lesson: id });
    expect(sees(l.title)).toBe(true); expect(l.beats).toHaveLength(l.steps.length);
    // A lesson someone may need to skip says so before anyone shows the movement.
    if (l.stopFirst) { expect(has('teacher')).toBe(false); for (const x of stopParts(l)) expect(sees(x)).toBe(true); expect(stopParts(l).join(' ')).toBe(l.stop); } else expect(has('teacher') || has('both-sides')).toBe(true);
    for (let i = 0; i < l.steps.length; i += 1) { await press('next'); expect(sees(l.steps[i])).toBe(true); expect(sees(l.steps[i + 1] ?? l.doThis)).toBe(false); }
    await press('next'); expect(sees(l.doThis)).toBe(true); expect(sees(l.stop)).toBe(true); expect(sees(l.notice)).toBe(true); await press('easier'); expect(sees(l.easier)).toBe(true);
    await press('next'); expect(has('hurt') && has('skip')).toBe(true);
    if (l.noticed.sides) { await press(`right-${l.noticed.answers[0].id}`); await press(`left-${l.noticed.answers[1].id}`); await press('finish'); } else await press(`answer-${l.noticed.answers[0].id}`);
    expect(sees(l.remember)).toBe(true); await press('lesson-done'); expect(has('lesson')).toBe(false);
  });
  test('nobody is moved on', async () => { await open('lesson', 'start', { lesson: 'ankles', scene: 'step', step: '2' }); await wait(60_000); expect(has('line-1')).toBe(true); expect(has('do-this')).toBe(false); await press('back'); expect(has('line-0')).toBe(true); });
  test('after a check, the squat starts with the chair', async () => { await open('check-result', 'start', { lesson: 'squat' }); await press('check-lesson'); for (let i = 0; i < 4; i += 1) await press('next'); expect(sees(/Use a firm, high chair/)).toBe(true); });
  test('left part way, it goes on there', async () => { await open('today', 'partway'); await press('panel-open'); expect(has('line-1')).toBe(true); });
  test('pain keeps nothing as done', async () => { await open('lesson', 'start', { lesson: 'hips', scene: 'try' }); await press('hurt'); await press('help-done'); expect(has('stopped')).toBe(true); expect(has('do-this')).toBe(false); await press('leave'); expect(has('lesson')).toBe(false); });
});
describe('finding them again', () => {
  test('by movement, this week’s first', async () => { await open('lessons', 'all'); expect(has('for-goblet-squat')).toBe(true); expect(sees('Dec 23: Your heels stayed down')).toBe(true); await press('move-supported-row'); expect(has('lesson-sides')).toBe(true); expect(has('lesson-ankles')).toBe(false); await press('panel-often'); expect(has('often-weekly')).toBe(true); });
  test('before any', async () => { await open('lessons', 'start'); expect(has('next-lesson')).toBe(true); expect(has('lesson-squat')).toBe(true); });
  test('on a movement’s page', async () => { await open('movement', 'all', { id: 'goblet-squat' }); expect(has('move-lessons')).toBe(true); await press('lesson-ankles'); expect(has('lesson')).toBe(true); });
});
test('every question has answers, and every movement can be named for several', () => { for (const l of lessons) { const look = lookOf(l); expect(look.answers.length).toBeGreaterThan(1); for (const a of look.answers) expect(lineOf(l, a.why)).toBeTruthy(); for (const a of l.noticed.answers) expect(sayNote({ lesson: l.id, ...(l.noticed.sides ? { onRight: a.id, onLeft: a.id } : { answer: a.id }) })).not.toBe(a.id); if (l.cue) expect(l.cue.split(' ').length).toBeLessThanOrEqual(8); } expect(movements.map((m) => many(m.id)).every((x) => /s$/.test(x))).toBe(true); });
