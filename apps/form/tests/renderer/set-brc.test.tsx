// "Not feeling well today": the rules every version relies on, and one version's safety path on screen.
import { describe, expect, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { careFor, decide, fullBody, lastNight, lastRate, lighter, minutesAt, minutesOf, planFor, setsOf, understand, wayBack, weekOf } from '../../src/features/sets/brc/data';
import { versions } from '../../src/features/sets/brc';
import { trim } from '../../src/features/sets/brc/V9';
import { findGalleryPage } from '../../src/gallery/registry';

describe('not feeling well today', () => {
  test('the gallery page offers ten versions', () => {
    expect(findGalleryPage('set-brc')?.title).toMatch(/Not feeling well/);
    expect(versions).toHaveLength(10);
    expect(new Set(versions.map((v) => v.title)).size).toBe(10);
  });

  test('numbers only suggest, and the person’s word outranks them', () => {
    const numbers = decide({ word: null, sleep: lastNight, rate: lastRate });
    expect(numbers.plan.today).toBe('planned');
    expect(numbers.suggestion).toBe('lighter');
    expect(decide({ word: 'fine', sleep: lastNight, rate: lastRate })).toMatchObject({ from: 'word', suggestion: null, plan: { today: 'planned' } });
    expect(decide({ word: null, sleep: null, rate: null }).suggestion).toBeNull();
  });

  test('a warning sign wins over any feeling and never leads to a workout', () => {
    expect(understand('I slept badly and my chest hurts').signs).toEqual(['chest']);
    expect(understand('a cold but no fever')).toEqual({ signs: [], reason: 'ill' });
    expect(careFor([])).toBeNull();
    expect(careFor(['fever'])?.hold).toBe('fever');
    expect(careFor(['fever', 'breath'])?.hold).toBe('doctor');
  });

  test('the way back starts easier, never steps down and ends at the usual plan', () => {
    for (const days of [1, 3, 6, 9, 20]) {
      const steps = wayBack(days);
      expect(steps[0].sets).toBeLessThan(setsOf(fullBody));
      steps.slice(1).forEach((step, i) => expect(step.share).toBeGreaterThan(steps[i].share));
      expect(steps[steps.length - 1].moves).toBe(fullBody);
    }
    expect(wayBack(6, 'quicker', true)).toHaveLength(wayBack(6).length);
  });

  test('minutes, sets and the week agree with each other', () => {
    expect(minutesAt('lighter')).toBe(minutesOf(lighter(fullBody)));
    expect(setsOf(trim(fullBody, 8))).toBe(8);
    expect(setsOf(trim(fullBody, 0))).toBe(0);
    expect(weekOf(planFor('worn')).find((d) => d.key === 'Sat')).toMatchObject({ title: 'Full-body strength', minutes: 42 });
  });

  test('after chest pain, saying you are better asks about a doctor before any workout', async () => {
    const First = versions[0].View;
    await render(<First state="" />);
    await fireEvent.press(screen.getByTestId('open'));
    await fireEvent.press(screen.getByTestId('say-ill'));
    await fireEvent.press(screen.getByTestId('sign-chest'));
    await fireEvent.press(screen.getByTestId('sign-continue'));
    expect(screen.queryByTestId('start')).toBeNull();
    await fireEvent.press(screen.getByTestId('care-done'));
    expect(screen.queryByTestId('start')).toBeNull();
    await fireEvent.press(screen.getByTestId('see-monday'));
    await fireEvent.press(screen.getByTestId('better'));
    expect(screen.getByTestId('gate')).toBeTruthy();
    expect(screen.queryByTestId('start-back')).toBeNull();
    await fireEvent.press(screen.getByTestId('gate-clear'));
    expect(screen.getByTestId('start-back')).toBeTruthy();
  });
});
