// Step by step: a lesson starts from one you know and goes through its own words to the try, what you noticed and the finish. Leaving,
// coming back, pain, skipping and the look again keep to the rules, and the course page opens any lesson.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { thigh } from '../../src/movements/figure/athlete/kinematics';
import { keptIn } from '../../src/teaching/core/keep';
import { lessons } from '../../src/teaching/core/lessons';
import { path as version } from '../../src/teaching/path';
import { holdsOf, poseOf, wayTo, type Move } from '../../src/teaching/path/body';
import { stopsOf } from '../../src/teaching/path/course';
import { moments } from '../../src/teaching/path/stories';
import { screens } from '../../src/whole/areas';
import { launch, useForm } from '../../src/whole/core/store';
import type { Params, State } from '../../src/whole/core/types';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers(); Object.assign(screens, version.screens); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
let state: State; const Peek = () => { state = useForm().s; return null; }, Frame = version.Frame, watched = { ...version, Frame: () => <><Frame /><Peek /></> };
const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const open = async (at: string, moment?: string, p: Params = {}) => { await render(<Host version={watched} start={() => { const s = launch(at, moment, false, p); return { ...s, prefs: { ...s.prefs, calm: true } }; }} />); await wait(900); };
const has = (id: string) => screen.queryAllByTestId(id).length > 0, top = (id: string) => screen.getAllByTestId(id).at(-1)!;
const press = async (id: string) => { await fireEvent.press(top(id)); await wait(450); };
const says = (words: string) => screen.queryAllByText(words, { exact: false }).length > 0, kept = () => keptIn(state);
const toTry = async () => { const seen: string[] = []; for (let i = 0; i < 20 && !has('skip'); i += 1) { seen.push(JSON.stringify(screen.toJSON())); const easy = screen.queryAllByTestId(/^look-/)[0]; if (easy) await press(easy.props.testID as string); else await press('next'); } return seen.join('\n'); };

describe('every lesson', () => {
  test.each(lessons.map((l) => [l.id, l] as const))('%s says all its words and ends with the line to remember', async (id, l) => {
    await open('lesson', 'midway', { lesson: id }); const seen = await toTry();
    for (const words of [l.title, l.point, ...l.steps]) expect(seen).toContain(words);
    expect(says(l.doThis)).toBe(true); expect(says(l.stop)).toBe(true); expect(says(l.notice)).toBe(true); expect(has('hurt')).toBe(true);
    await press('easier'); expect(says(l.easier)).toBe(true); expect(says(l.stop)).toBe(true);
    await press('next'); const first = l.noticed.answers[0].id; if (l.noticed.sides) { await press(`onRight-${first}`); await press(`onLeft-${first}`); } else await press(`answer-${first}`);
    await press('finish'); expect(says(l.remember)).toBe(true); expect(says('You noticed')).toBe(true); expect(kept().done[0].id).toBe(id); expect(kept().at).toBeNull();
  });
});
describe('a lesson on the way', () => {
  test('the squat starts from ankles and hips, each in its own words', () => { const [a, b] = stopsOf(lessons.find((l) => l.id === 'squat')!, keptIn(moments.midway(launch('today')))); expect(a.words).toContain('shin lean forward'); expect(b.words).toContain('folds when you sit or squat'); });
  test.each(lessons.filter((l) => l.stopFirst).map((l) => [l.id, l] as const))('%s shows when to stop before anyone does it', (_, l) => {
    for (const again of [false, true]) { const stops = stopsOf(l, keptIn(moments.all(launch('today'))), { again }), care = stops.findIndex((x) => x.kind === 'care'); expect(care).toBeGreaterThan(-1); for (const x of stops.slice(0, care + 1)) expect(x.beat.move).toBe('line-tall'); }
  });
  test('time is told in the lesson’s own words', () => { const l = lessons.find((x) => x.id === 'sides-time')!, told = stopsOf(l, keptIn(moments.time(launch('today')))).filter((x) => x.time).map((x) => x.words); expect(told).toEqual([l.point, l.steps[0]]); });
  test('every step has its own place, and no two in a row are laid out the same way more than twice', () => { for (const l of lessons) { const lays = stopsOf(l, keptIn(moments.midway(launch('today')))).map((x) => x.lay); expect(new Set(lays).size).toBeGreaterThan(4); expect([l.id, lays.filter((x, i) => i > 1 && x === lays[i - 1] && x === lays[i - 2])]).toEqual([l.id, []]); } });
  test('the easy question has no score and can be passed by', async () => { await open('lesson', 'hips', { lesson: 'hips' }); await press('look-my-toes'); expect(says('Your ankle lets your shin lean forward')).toBe(true); expect(says('wrong')).toBe(false); });
  test('leaving keeps the place, and coming back goes on from there', async () => {
    await open('lesson', 'hips', { lesson: 'hips' }); await press('look-my-shin'); await press('next'); await press('next'); await press('lesson-close'); expect(kept().at).toEqual({ id: 'hips', step: 2 }); expect(kept().done.some((d) => d.id === 'hips')).toBe(false);
    await cleanup(); await open('lesson', 'partway', { lesson: 'squat' }); expect(says('A squat is sitting down and standing up')).toBe(true);
  });
  test('pain opens help and records nothing', async () => { await open('lesson', 'hips', { lesson: 'hips' }); await toTry(); await press('hurt'); expect(has('help-done')).toBe(true); await press('help-done'); await press('leave-it'); expect(kept().done.some((d) => d.id === 'hips')).toBe(false); expect(kept().notes.some((n) => n.lesson === 'hips')).toBe(false); expect(kept().at).toBeNull(); });
  test('skipping the try still ends the lesson', async () => { await open('lesson', 'hips', { lesson: 'hips' }); await toTry(); await press('skip'); expect(has('lesson-done')).toBe(true); expect(kept().notes[0].answer).toBe('skip'); });
  test('after a check the squat leads with the chair', async () => { await open('lesson', 'midway', { lesson: 'squat', from: 'check' }); await toTry(); expect(says('Use a firm, high chair')).toBe(true); });
  test('a finished lesson comes back as a short look, and shows then and now', async () => { await open('lesson', 'all', { lesson: 'hips', again: '1' }); expect(says('you noticed')).toBe(true); await press('next'); await press('next'); await press('answer-same'); await press('finish'); expect(says('Nov 29')).toBe(true); expect(says('Today')).toBe(true); });
});
describe('around the lessons', () => {
  test('the first panel chooses nothing, and keeps what someone chooses only when they go on', async () => { await open('today', 'start'); for (const x of ['daily', 'weekly', 'off']) expect(top(`pace-${x}`).props.accessibilityState.checked).toBe(false); await press('pace-weekly'); expect(kept().often).toBeNull(); await press('panel-open'); expect(kept()).toMatchObject({ often: 'weekly', on: 2 }); expect(has('lesson')).toBe(true); });
  test('off puts the panel away', async () => { await open('today', 'start'); await press('pace-off'); await press('panel-open'); expect(has('panel-open')).toBe(false); expect(kept().often).toBe('off'); });
  test('not today leaves Today clean', async () => { await open('today', 'midway'); await press('panel-later'); expect(has('panel-open')).toBe(false); expect(has('start')).toBe(true); });
  test.each(['away', 'off', 'finished', 'break'])('no panel: %s', async (moment) => { await open('today', moment); expect(has('panel-open')).toBe(false); });
  test.each(['start', 'midway', 'all', 'off', 'partway', 'break'])('any lesson opens from the course page: %s', async (moment) => { await open('lessons', moment); await press('part-line-up'); await press('row-lineup'); await press('start'); expect(has('lesson')).toBe(true); });
  test('a movement shows what goes into it', async () => { await open('movement', 'start', { id: 'goblet-squat' }); await press('learn-hips'); expect(has('lesson')).toBe(true); });
});
test('the way from any moment to another keeps both ends where they were', () => {
  const moves: Move[] = ['squat-side', 'hip-turn', 'one-leg', 'wall-both', 'foot-back', 'knee-straight', 'foot-press', 'sit-taller', 'side-heels'];
  for (const a of moves) for (const b of moves) { const way = wayTo(a, holdsOf(a)[0], b, holdsOf(b)[0]), end = poseOf(b, Math.round(holdsOf(b)[0] * 60) / 60); expect(way.pose(1).pelvis[1]).toBeCloseTo(end.pelvis[1], 3); for (const p of [0, 0.5, 1]) for (const limb of [way.pose(p).left, way.pose(p).right]) expect(limb.ankle[1]).toBeGreaterThan(0.01); }
  for (const m of moves) for (let i = 0; i < 24; i += 1) for (const l of Object.values({ l: poseOf(m, i / 24).left, r: poseOf(m, i / 24).right })) expect(Math.abs(Math.hypot(l.hip[0] - l.knee[0], l.hip[1] - l.knee[1], l.hip[2] - l.knee[2]) - thigh)).toBeLessThan(0.06);
});
