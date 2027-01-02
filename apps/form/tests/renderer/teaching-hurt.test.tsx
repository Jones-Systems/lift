// After "Pain, unwell or unsteady", no version offers that lesson's try, cue or easier way again that day: not by going back, opening it again,
// coming from a check or a movement, or carrying on with a workout.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { helpDraft } from '../../src/teaching/core/words';
import { isDue, isHurt, keptIn, nextLesson } from '../../src/teaching/core/keep';
import { cueFor, lessons, type LessonId } from '../../src/teaching/core/lessons';
import { find } from '../../src/teaching/find';
import { fit } from '../../src/teaching/fit';
import { lookIn, moveFor, offerFor } from '../../src/teaching/fit/match';
import { path } from '../../src/teaching/path';
import { show } from '../../src/teaching/show';
import { screens } from '../../src/whole/areas';
import { launch, useForm } from '../../src/whole/core/store';
import type { Params, State } from '../../src/whole/core/types';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers(); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
let state: State; const versions = { show, find, fit, path }, names = Object.keys(versions) as (keyof typeof versions)[];
const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
function Peek() { state = useForm().s; return null; }
const open = async (name: keyof typeof versions, at: string, moment?: string, p: Params = {}, from?: State) => {
  const v = versions[name], Frame = v.Frame; v.before?.(); Object.assign(screens, v.screens);
  await render(<Host version={{ ...v, Frame: () => <><Frame /><Peek /></> }} start={() => { const s = launch(at, moment, false, p); return { ...s, ...(from ? { areas: from.areas } : null), prefs: { ...s.prefs, calm: true } }; }} />); await wait(1500);
};
const has = (id: string) => screen.queryAllByTestId(id).length > 0, top = (id: string) => screen.getAllByTestId(id).at(-1)!, press = async (id: string) => { await fireEvent.press(top(id)); await wait(450); };
const sees = (words: string) => screen.queryAllByText(words, { exact: false }).length > 0;
/** Goes on through a lesson, whatever its version, until something can hurt. */
const toTry = async () => { for (let i = 0; i < 30 && !has('hurt'); i += 1) { const easy = screen.queryAllByTestId(/^look-my|^guess-0$|^look-controlling/)[0]; if (easy) await press(easy.props.testID as string); else await press(has('next') ? 'next' : 'start'); } };
const shut = (id: LessonId) => { const l = lessons.find((x) => x.id === id)!; expect(has('stopped')).toBe(true); for (const x of ['again', 'start', 'next', 'easier', 'try-chair', 'read-on', 'back', 'hurt', 'finish', 'cue', 'pull']) expect([x, has(x)]).toEqual([x, false]); for (const words of [l.doThis, l.easier, l.cue ?? l.doThis]) expect(sees(words)).toBe(false); expect(sees(l.stop)).toBe(true); };

describe.each(names)('%s', (name) => {
  test.each(lessons.map((l) => l.id))('%s is over for the day', async (id) => {
    await open(name, 'lesson', 'midway', { lesson: id }); await toTry(); expect(sees('Pain')).toBe(true); await press('hurt'); expect(sees(helpDraft)).toBe(true); await press('help-done'); shut(id); expect(isHurt(keptIn(state), id)).toBe(true); expect(keptIn(state).at).toBeNull();
    const after = state; await press('leave'); expect(has('stopped')).toBe(false); await cleanup();
    for (const p of (id === 'squat' ? [{}, { from: 'check' }, { again: '1' }, { guess: 'Yes' }, { from: 'movement' }, { from: 'set' }, { part: 'do' }, { scene: 'try' }] : [{ from: 'check' }]) as Params[]) { await open(name, 'lesson', 'midway', { lesson: id, ...p }, after); shut(id); await cleanup(); }
  }, 60_000);
  test('no page offers it again that day', async () => {
    const squat = lessons.find((l) => l.id === 'squat')!; await open(name, 'today', 'hurt'); expect(has('lesson-panel')).toBe(false); expect(isDue(state)).toBe(false); await cleanup();
    await open(name, 'lessons', 'hurt', { lesson: 'squat' }); expect(sees(squat.cue!)).toBe(false); expect(has('open-squat') || has('lesson-squat') && name === 'find').toBe(false); for (const id of ['part-squat', 'part-doing-it-well', 'row-squat']) if (has(id)) await press(id); if (name !== 'find') expect(sees('Left for today')).toBe(true); if (has('open-lesson')) expect(top('open-lesson')).toBeFalsy(); await cleanup();
    await open(name, 'movement', 'hurt', { id: 'goblet-squat' }); if (name !== 'fit') expect(sees(squat.cue!)).toBe(false); expect(sees(squat.guess.ask)).toBe(false);
  }, 30_000);
});
test('what was noticed before stays, with nothing to try again', async () => {
  await open('find', 'lessons', 'midway'); if (!has('open-hips')) await press('part-hips'); expect(has('open-hips') && has('try-again')).toBe(true); const before = state; await cleanup();
  await open('find', 'lessons', 'midway', {}, { ...before, areas: { ...before.areas, teaching: { ...keptIn(before), hurt: [{ id: 'hips', date: '2027-01-06' }] } } }); if (!has('open-hips')) await press('part-hips'); expect(has('open-hips')).toBe(true); expect(has('try-again')).toBe(false); expect(sees('Left for today')).toBe(true);
});
test('another day it can be opened again', () => { const s = launch('today', 'start', false), k = { ...keptIn(s), hurt: [{ id: 'ankles' as const, date: '2027-01-05' }] }; expect(isHurt(k, 'ankles')).toBe(false); });
test('the next lesson is never the one that hurt', () => { Object.assign(screens, fit.screens); const s = launch('today', 'hurt', false); expect(nextLesson(keptIn(s))?.lesson.id).not.toBe('squat'); expect(offerFor(s)?.lesson.id).not.toBe('squat'); });
test('in a workout, the clock waits and the next sets carry no cue', async () => {
  await open('fit', 'workout', 'question'); await press('hurt'); expect(state.live?.pausedAt).not.toBeNull(); await press('help-done'); expect(sees('Leave it there for today.')).toBe(true); expect(has('hurt-sore')).toBe(true); for (const id of ['skip-rest', 'log', 'controls', 'hurt-swap']) expect(has(id)).toBe(false); await wait(90_000); expect(has('after-pain')).toBe(true); expect(state.live?.pausedAt).not.toBeNull(); expect(has('whole-lesson')).toBe(false); expect(has('look-line')).toBe(false); await press('hurt-sore'); expect(state.nav.covers.concat(state.nav.sheet ?? []).some((x) => x.name === 'sore')).toBe(true); const after = state; await cleanup();
  await open('fit', 'workout', 'during', {}, after); expect(has('look-line')).toBe(false); expect(has('look-beside')).toBe(false); expect(sees('Heels stay down')).toBe(false); expect(lookIn({ ...state, areas: { ...state.areas, fit: {} } })).toBeNull(); await cleanup();
  await open('fit', 'finish', 'looked', {}, after); expect(has('looked')).toBe(false);
});
test('going back to the workout is a choice, and the clock goes on then', async () => { await open('fit', 'workout', 'hurt'); await press('skip'); await wait(600); expect(has('skip-rest')).toBe(true); expect(state.live?.pausedAt).toBeNull(); expect(has('in-rest')).toBe(false); });
test('a cue shows only on the movements it fits', () => {
  const f = launch('today', 'start', false), by = (id: LessonId) => lessons.find((l) => l.id === id)!;
  for (const move of ['goblet-squat', 'bodyweight-squat', 'sit-to-stand', 'wall-sit']) expect(cueFor(by('ankles'), move)).toBe('Heels stay down'); for (const move of ['calf-raise', 'step-up', 'split-squat']) { expect(cueFor(by('ankles'), move)).toBeUndefined(); expect(moveFor(f, by('ankles'), [{ id: move }])).toBeNull(); }
  for (const move of ['dumbbell-hinge', 'hip-hinge', 'single-leg-deadlift', 'bodyweight-squat']) expect(cueFor(by('hips'), move)).toBe('Fold at your hips'); for (const move of ['glute-bridge', 'side-leg-lift']) expect(cueFor(by('hips'), move)).toBeUndefined();
});
