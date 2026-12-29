// The warm-up set: lighter sets are really lighter, they never count, nothing starts without a tap, and in all ten versions the
// workout can be saved without a wind-down.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { BAR, LIFTS, lightsOf, partsFor, platesBetween, ramp, REAL_SETS, shortened, usuallySkipped, VISITS } from '../../src/features/sets/mwu/data';
import { allDone, fresh, realSets } from '../../src/features/sets/mwu/flow';
import { SetMwu, VERSIONS } from '../../src/features/sets/mwu/SetMwu';

afterEach(async () => { await cleanup(); });

describe('lighter first sets', () => {
  test('start with the bar, go up, and stay under the working weight', () => {
    for (let kg = 20; kg <= 200; kg += 2.5) for (const feel of ['usual', 'warm', 'stiff'] as const) {
      const steps = ramp(kg, feel);
      steps.forEach((s, i) => { expect(s.kg).toBeLessThan(kg); expect(s.kg).toBeGreaterThanOrEqual(BAR); if (i) { expect(s.kg).toBeGreaterThanOrEqual(steps[i - 1].kg); expect(s.reps).toBeLessThanOrEqual(steps[i - 1].reps); } });
    }
    expect(ramp(40)).toEqual([{ kg: 20, reps: 8 }, { kg: 30, reps: 5 }]);
    expect(ramp(20)).toEqual([]);
  });
  test('someone warm does fewer and someone stiff does more', () => {
    expect(ramp(60, 'warm').length).toBeLessThan(ramp(60).length);
    expect(ramp(60, 'stiff').length).toBeGreaterThan(ramp(60).length);
  });
  test('the plates add up on both sides', () => { expect(platesBetween(20, 35)).toEqual([5, 2.5]); expect(platesBetween(40, 40)).toEqual([]); });
  test('later exercises get one at most, and none without a bar', () => { LIFTS.forEach((l, i) => { if (i) expect(lightsOf(i, l.kg, 'usual').length).toBeLessThanOrEqual(1); }); expect(lightsOf(4, 8, 'usual')).toEqual([]); });
});
describe('what is kept and remembered', () => {
  test('lighter sets never count as sets', () => { const log = allDone(fresh({}, 'today')); expect(log.length).toBeGreaterThan(REAL_SETS); expect(realSets(log)).toBe(REAL_SETS); });
  test('a part is only left out after three visits without it', () => {
    expect(usuallySkipped(VISITS)).toEqual(['reach']); expect(usuallySkipped(VISITS.slice(0, 4))).toEqual([]);
    expect(partsFor('usual', ['reach']).find((i) => i.key === 'reach')?.state).toBe('off');
  });
  test('the short way keeps the movement of the first exercise', () => { expect(shortened(partsFor('usual')).filter((i) => i.state === 'on').map((i) => i.key)).toEqual(['sit']); });
});
describe('the ten versions', () => {
  test.each(VERSIONS.map((version, i) => [version.title, i + 1] as const))('%s', async (_, v) => {
    await render(<SetMwu v={v} state="end" />);
    await fireEvent.press(screen.getByTestId('save'));
    expect(screen.getByText('sets that count')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('done'));
    await fireEvent.press(screen.getByTestId('later'));
    expect(screen.queryByTestId('log')).toBeNull();
  });
  test('the next visit starts from what the last one found', async () => {
    await render(<SetMwu v={10} state="end" />);
    for (const id of ['save', 'done', 'later']) await fireEvent.press(screen.getByTestId(id));
    expect(screen.getByText('Friday, full-body strength')).toBeTruthy();
    expect(screen.getByText('Last time the hinge felt a bit tight. See how it is today.')).toBeTruthy();
  });
  test('finishing early never says every set was done', async () => {
    await render(<SetMwu v={4} state="set" />);
    for (const id of ['log', 'pause', 'end-now']) await fireEvent.press(screen.getByTestId(id));
    expect(screen.getByText('1 set done.')).toBeTruthy();
    expect(screen.queryByText(/every set/)).toBeNull();
  });
});
