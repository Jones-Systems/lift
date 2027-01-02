// Body-part colors, a try-out: dots that add up to real sets, a shape and a name beside every color, and no trace of it unless it is asked for.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { Dimensions } from 'react-native';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { movements } from '../../src/movements/data/movements';
import { shapes } from '../../src/movements/library.tokens';
import { alsoWorks, colorOf, countParts, daysOf, first, keptOf, none, partOf, parts, recolor, spread, total, weekOf, withColors } from '../../src/whole/areas/colors/keep';
import { colors, type ColorId } from '../../src/whole/areas/colors/tokens';
import { addDays, monday, TODAY } from '../../src/whole/core/dates';
import { beginWorkout, countSets, finishWorkout, logSet, endRest, skipMove, todays } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import { palettes } from '../../src/whole/look';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
const phone = { width: 402, height: 874, scale: 3, fontScale: 1 };
beforeEach(() => Dimensions.set({ window: phone, screen: phone }));
afterEach(async () => { await cleanup(); });
const open = (at: string, state?: string, p?: Record<string, string>, asked: string | null = '1') => render(<WholeApp start={() => withColors(launch(at, state, false, p), asked)} />), press = (id: string) => fireEvent.press(screen.getByTestId(id));
const unseen = { includeHiddenElements: true };
const T0 = Date.UTC(2027, 0, 6, 12), marks = (root: { queryAllByTestId: typeof screen.queryAllByTestId }, part: string) => root.queryAllByTestId(`mark-${part}`, unseen).length;

describe('counting', () => {
  test('one set is one dot, so the parts add up to the sets that were logged', () => {
    for (const s of sample().sessions) { expect(total(countParts(s.moves))).toBe(countSets(s.moves)); expect(spread(countParts(s.moves))).toHaveLength(countSets(s.moves)); }
    const f = sample(), from = monday(TODAY), week = weekOf(f); expect(total(week.done)).toBe(countSets(f.sessions.filter((s) => s.date >= from).flatMap((s) => s.moves)));
    expect(total(week.plan)).toBe(countSets(f.workouts.filter((w) => !w.done && w.date >= TODAY && w.date < addDays(from, 7)).flatMap((w) => w.moves)));
  });
  test('a set logged in the workout under way moves from planned to done, once, and finishing changes nothing', () => {
    const before = weekOf(sample()); let f = beginWorkout(sample(), todays(sample())!, T0); expect(weekOf(f)).toEqual(before);
    f = logSet(f, T0); const now = weekOf(f); expect(now.done.legs).toBe(before.done.legs + 1); expect(now.plan.legs).toBe(before.plan.legs - 1); expect(total(now.done) + total(now.plan)).toBe(total(before.done) + total(before.plan));
    const over = weekOf(finishWorkout(f, T0 + 60_000)); expect(over.done).toEqual(now.done);
  });
  test('a movement that is skipped is not counted, and not still planned', () => {
    let f = beginWorkout(sample(), todays(sample())!, T0); f = skipMove(endRest(logSet(f, T0))); const day = daysOf(f).find((d) => d.date === TODAY)!; expect(day.done.legs).toBe(1); expect(day.plan.legs).toBe(0);
  });
  test('an earlier week holds only what was logged then', () => { const from = addDays(monday(TODAY), -7), week = weekOf(sample(), from); expect(total(week.plan)).toBe(0); expect(total(week.done)).toBe(countSets(sample().sessions.filter((s) => s.date >= from && s.date < monday(TODAY)).flatMap((s) => s.moves))); });
  test('every movement has one part, and its other parts are said in words without naming it twice', () => {
    for (const m of movements) { expect(parts).toContain(partOf(m.id)); expect(alsoWorks(m.id).split(' and ')).not.toContain(partOf(m.id)); }
    expect(alsoWorks('supported-row')).toMatch(/arms/);
  });
});

describe('the colors', () => {
  const lin = (hex: string) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), light = (rgb: number[]) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const contrast = (a: string, b: string) => { const [x, y] = [light(lin(a)), light(lin(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const lab = ([r, g, b]: number[]) => { const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map((v) => Math.cbrt(Math.max(0, v))); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
  const sees = { 'no red': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]], 'no green': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]] };
  test('every edge can be seen on every background, and words on the soft tints are easy to read', () => {
    for (const c of Object.values(colors)) for (const p of Object.values(palettes)) { for (const on of [p.page, p.panel, p.stage, p.stageDeep]) expect(contrast(c.edge, on)).toBeGreaterThanOrEqual(3); expect(contrast(p.ink, c.soft)).toBeGreaterThanOrEqual(7); }
  });
  test.each(Object.entries(sees))('the first six stay apart for someone who sees %s', (_, by) => {
    const all = parts.map((p) => lab(by.map((row) => Math.min(1, Math.max(0, row.reduce((n, k, i) => n + k * lin(colors[first[p]].strong)[i], 0)))))); all.forEach((a, i) => all.slice(0, i).forEach((b) => expect(100 * Math.hypot(...a.map((v, k) => v - b[k]))).toBeGreaterThanOrEqual(8)));
  });
  test('each part also has a shape of its own', () => { expect(new Set(parts.map((p) => shapes[p])).size).toBe(parts.length); });
  test('no two parts ever share a color, whatever is chosen', () => {
    let k = { ...none, on: true }; const ids = Object.keys(colors) as ColorId[]; for (let i = 0; i < 60; i += 1) { k = recolor(k, parts[(i * 5) % 6], ids[(i * 7 + (i % 3)) % ids.length]).next; expect(new Set(parts.map((p) => colorOf(k, p))).size).toBe(6); }
  });
  test('an address can start with someone’s own colors, and ignores what it does not know', () => {
    const k = keptOf(withColors(sample(), 'back:green,legs:blue,arms:purple,chest:red,nose:red,hips:plaid')); expect(k.on).toBe(true); expect(['back', 'legs', 'arms', 'chest'].map((p) => colorOf(k, p as 'back'))).toEqual(['green', 'blue', 'purple', 'red']);
  });
});

describe('on the screens', () => {
  test('without the address, nothing of it shows anywhere', async () => {
    for (const at of ['today', 'progress', 'history', 'session', 'finish', 'settings']) { const view = await open(at, undefined, undefined, null); expect(screen.queryAllByTestId(/^mark-/, unseen)).toHaveLength(0); expect(screen.queryByTestId('open-part-colors')).toBeNull(); await view.unmount(); }
  });
  test('Today shows a dot for every set this week, with each part’s name and count', async () => {
    await open('today'); const week = weekOf(sample()), card = within(screen.getByTestId('week-dots')); for (const p of parts) expect(marks(within(card.getByTestId(`part-row-${p}`)), p)).toBe(week.done[p]);
    expect(screen.getByTestId('part-row-legs').props.accessibilityLabel).toBe('Legs, 5 of 10 sets done'); expect(screen.queryByTestId('body-week')).toBeNull();
  });
  test('the same week by day opens the workout of that day', async () => { await open('week-parts'); await press('week-by-day'); await press('day-row-Mon'); expect(screen.getByTestId('session')).toBeTruthy(); });
  test('Progress holds four weeks, and a tap names each part’s count', async () => {
    await open('progress'); await press('week-heap-1'); const then = weekOf(sample(), addDays(monday(TODAY), -14)).done; expect(screen.getByTestId('heap-week')).toHaveTextContent(`${total(then)} sets`, { exact: false }); expect(within(screen.getByTestId('week-heap-1')).queryAllByTestId(/^mark-/, unseen)).toHaveLength(total(then));
    expect(within(screen.getByTestId('part-weeks')).getByLabelText(`Legs, ${then.legs} sets`)).toBeTruthy();
  });
  test('a past workout keeps every rep and weight, and names the part', async () => { await open('session'); expect(screen.getAllByLabelText('Set 1, 10 reps, 30 lb each, Hips')).toHaveLength(1); expect(screen.getByText(/^Hips\. Also/)).toBeTruthy(); });
  test('logging a set fills its mark and adds to the week', async () => {
    await open('workout', 'cues'); const before = marks(within(screen.getByTestId('trail')), 'legs'); await press('log'); expect(marks(within(screen.getByTestId('trail')), 'legs')).toBe(before + 1); expect(screen.getByTestId('trail').props.accessibilityLabel).toMatch(/Sets done: Legs/); expect(screen.getByTestId('week-count')).toHaveTextContent(/Legs, \d+ sets this week/);
  });
  test('a color another part has is swapped, said in words, and can be undone', async () => {
    await open('part-colors'); await press('color-back'); await press('swatch-green'); expect(screen.getByText('Back is now green, and core took teal.')).toBeTruthy(); expect(screen.getByTestId('color-middle').props.accessibilityLabel).toBe('Core, Teal');
    await fireEvent.press(screen.getByText('Undo')); expect(screen.getByTestId('color-back').props.accessibilityLabel).toBe('Back, Teal');
  });
  test('turning it off makes every screen plain again', async () => { await open('part-colors'); await fireEvent(screen.getByTestId('colors-on'), 'press'); await press('tab-today'); expect(screen.queryByTestId('week-dots')).toBeNull(); expect(screen.getByTestId('body-week')).toBeTruthy(); });
});
