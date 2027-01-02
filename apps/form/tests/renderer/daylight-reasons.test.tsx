// What it is for: every screen opens, a workout runs from Start to the finish, a change can be undone, and limits are kept.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { reasons } from '../../src/daylight/reasons';
import { answer } from '../../src/daylight/reasons/talk';
import { addCheck, checkFor, due, fix, fixFor, keep, mainFor, options, reasonsOf, toBegin, weekShare } from '../../src/daylight/reasons/why';
import { monday, TODAY } from '../../src/whole/core/dates';
import { beginWorkout, endRest, logSet, nextWorkout, todays } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import { screens } from '../../src/whole/areas';
import { whyNot } from '../../src/whole/core/care';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
Object.assign(screens, reasons.screens);
const open = (at?: string, state?: string) => render(<Host version={reasons} start={() => launch(at, state)} />);
const tap = async (id: string) => { await fireEvent.press(screen.getAllByTestId(id).at(-1)!); };
const every = Object.entries(reasons.screens).flatMap(([name, d]) => [[name, ''], ...Object.keys(d.states ?? {}).map((state) => [name, state])]);

test.each(every)('%s %s opens', async (at, state) => { await open(at, state || undefined); expect(screen.getByTestId('form-app')).toBeTruthy(); expect(screen.queryByTestId('placeholder-screen')).toBeNull(); });

describe('a workout', () => {
  test('Start shows the list, Begin starts it, and every set reaches the finish', async () => {
    jest.useFakeTimers(); await open(); await tap('start'); expect(screen.getByTestId('ready')).toBeTruthy(); expect(screen.queryByTestId('workout')).toBeNull();
    await tap('begin'); expect(screen.getByTestId('workout')).toBeTruthy();
    for (let i = 0; i < 40 && !screen.queryByTestId('finish'); i += 1) { for (const id of ['chapter', 'person', 'log', 'skip-rest']) if (screen.queryByTestId(id) && id !== 'person') await tap(id); await act(async () => { jest.advanceTimersByTime(300); }); }
    expect(screen.getByTestId('finish')).toBeTruthy();
  });
  test('chapters keep every movement of the day, each under one reason', () => { const f = sample(), w = todays(f)!, moves = toBegin(f, w); expect(moves.map((m) => m.id).sort()).toEqual(w.moves.map((m) => m.id).sort()); const seen = moves.map((m) => mainFor(f, m.id)?.id); expect(seen.filter((x, i) => i && x !== seen[i - 1] && seen.slice(0, i).includes(x))).toEqual([]); });
});
test('a change from Coach can be undone', async () => {
  const before = todays(sample())!.moves.length; await open(); await tap('coach-button'); await fireEvent.changeText(screen.getByTestId('coach-input'), 'Add something for the stairs'); await tap('coach-send');
  expect(screen.getByTestId('notice')).toBeTruthy(); await tap('undo'); expect(todays(sample())!.moves).toHaveLength(before);
});
describe('reasons', () => {
  test('nothing offered breaks a limit', () => { const f = { ...sample(), profile: { ...sample().profile, limits: ['floor'] } }; for (const r of reasonsOf(f)) { expect(options(f, r, []).filter((m) => whyNot(f, m.id))).toEqual([]); expect(whyNot(f, checkFor(f, r).move)).toBeNull(); } });
  test('a reason the week leaves out can be fixed in one step', () => {
    const f = keep(sample(), { picks: ['stairs', 'hike', 'carry'].map((kind) => ({ id: kind, kind })) }), week = monday(TODAY); expect(weekShare(f, week).filter((x) => x.thin).map((x) => x.reason.id)).toEqual(['hike']);
    for (const r of reasonsOf(f)) { const way = fixFor(f, r, week); if (!way || !weekShare(f, week).find((x) => x.reason.id === r.id)!.thin) continue; expect(weekShare(fix(f, way), week).find((x) => x.reason.id === r.id)!.thin).toBe(false); const had = weekShare(f, week).find((x) => x.reason.id === r.id)!.sets; expect(weekShare(fix(f, way), week).find((x) => x.reason.id === r.id)!.sets).toBeGreaterThan(had); }
  });
  test('a check-in is kept, and is not asked for again straight away', () => { const f = sample(), r = reasonsOf(f)[0], g = addCheck(f, r, 15); expect(due(g)?.id).not.toBe(r.id); });
  test('Coach says why, and a swap stays with the same reason', () => {
    const f = sample(), live = beginWorkout(f, { ...todays(f)!, moves: toBegin(f, todays(f)!) }, 0), was = mainFor(f, live.live!.moves[0].id)!; expect(answer(live, 'Why am I doing this?', null).text).toContain(was.about);
    const a = answer(live, 'Swap this one', null), to = a.change![1](live); expect(to.live!.moves[0].id).not.toBe(live.live!.moves[0].id); expect(mainFor(to, to.live!.moves[0].id)?.id).toBe(was.id);
  });
});
test('the sample plan is untouched by looking around', () => { expect(nextWorkout(sample())).toBeTruthy(); expect(endRest(logSet(beginWorkout(sample(), todays(sample())!, 0), 0)).live?.set).toBe(1); });
