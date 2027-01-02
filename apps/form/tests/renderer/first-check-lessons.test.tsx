// A lesson opened from a check's result: pain shuts it for the day, and no result offers any lesson again that day.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { lessonScreens, onlyWhenAsked, readyLessons, useLesson } from '../../src/assess/Lesson';
import { moments } from '../../src/assess/moments';
import type { LessonId } from '../../src/assess/results';
import { useCheck } from '../../src/assess/useCheck';
import { wearCalm } from '../../src/daylight/shared/person/wear';
import { wearDaylight } from '../../src/daylight/shared/skin';
import { screens } from '../../src/whole/areas';
import { launch } from '../../src/whole/core/store';
import { Button, Page } from '../../src/whole/kit';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers(); wearDaylight(true); wearCalm(); readyLessons(); Object.assign(screens, lessonScreens, { 'check-results': { title: 'Results', place: 'cover', Component: Results } }); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
/** What every version has on its results: a way into each lesson. `any` opens one the results don't offer, as an old link could. */
function Results() { const { lessons } = useCheck(), open = useLesson(); return <Page testID="results" title="Results">{lessons.map((l) => <Button key={l.id} testID={`lesson-${l.id}`} label={l.title} onPress={() => open(l.id)} />)}{(['ankles', 'lineup'] as LessonId[]).map((id) => <Button key={id} testID={`any-${id}`} label={id} onPress={() => open(id)} />)}</Page>; }
const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); }, has = (id: string) => screen.queryAllByTestId(id).length > 0, press = async (id: string) => { await fireEvent.press(screen.getAllByTestId(id).at(-1)!); await wait(450); };
const start = async () => { await render(<WholeApp start={() => { const s = launch('check-results', null, false, {}); return onlyWhenAsked({ ...s, ...moments.done(s), prefs: { ...s.prefs, calm: true } }); }} />); await wait(1500); };
const shut = () => { expect(has('stopped')).toBe(true); for (const x of ['again', 'start', 'next', 'easier', 'try-chair', 'read-on', 'finish']) expect([x, has(x)]).toEqual([x, false]); };

test('from a result: read it, try it, it hurt, and nothing offers another try', async () => {
  await start(); expect(has('lesson-ankles')).toBe(true); await press('lesson-ankles'); expect(screen.queryAllByText(/^You saw that your left knee/).length).toBeGreaterThan(0);
  for (let i = 0; i < 8 && !has('finish'); i += 1) await press('next'); await press('finish'); await press('again'); await press('hurt'); await press('help-done'); shut(); await press('leave');
  expect(has('results')).toBe(true); expect(screen.queryAllByTestId(/^lesson-/)).toEqual([]); await press('any-ankles'); shut();
});
test('from a lesson’s own question: no guess, start, it hurt, and it stays shut', async () => {
  await start(); await press('any-lineup'); await press('skip'); await press('start'); await press('hurt'); await press('help-done'); shut(); await press('leave'); expect(screen.queryAllByTestId(/^lesson-/)).toEqual([]); await press('any-lineup'); shut();
});
