import { describe, expect, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { FACT_IDS, fact } from '../../src/features/onboarding-on16/facts';
import { parseRoute, routeName } from '../../src/features/onboarding-on16/flow';
import {
  AIMS, buildPlan, canTry, checkFirst, CHECKS, EMPTY, missing, moveText, NOT_KNOWN, readingChange, readingText, RULES, SAMPLE, SCREENS, STAGES, toggleDay, type Answers,
} from '../../src/features/onboarding-on16/model';
import { OnboardingOn16 } from '../../src/features/onboarding-on16/OnboardingOn16';

const names = (patch: Partial<Answers>) => buildPlan({ ...EMPTY, ...patch }).map((m) => m.name);

describe('Know your starting point: rules', () => {
  test('answers change the plan, and every part says why it is there', () => {
    expect(names({ minutes: 15 })).toHaveLength(4);
    expect(names({ minutes: 25 })).toHaveLength(5);
    expect(names({ minutes: 40 })).toHaveLength(7);
    expect(names({ place: 'home', kit: ['dumbbells'] })).toContain('Dumbbell row');
    expect(names({ place: 'home', kit: ['bands'] })).toContain('Band row');
    expect(names({ areas: ['knees'] })).toContain('Sit to stand, higher seat');
    expect(names({ swaps: { row: 1 } })).toContain('Curl, no weight');
    for (const move of buildPlan({ ...SAMPLE, minutes: 40 })) {
      expect(move.why.length).toBeGreaterThan(20);
      expect(move.from).toBeTruthy();
      expect(moveText(move, 'lb')).toMatch(/bodyweight|lb/);
    }
  });

  test('a mark sets the first set well below what was counted, and never judges', () => {
    const rise = { how: 'now', value: 11, easier: false, feel: null } as const;
    expect(readingChange('rise', rise)).toContain('6 rises');
    expect(readingText('rise', rise)).toEqual({ value: '11', unit: 'rises in 30 seconds', detail: 'Arms free' });
    expect(buildPlan({ ...EMPTY, checks: { rise } })[0].sets[0].amount).toBe(6);
    expect(buildPlan({ ...EMPTY, checks: { rise: { ...rise, value: 0 } } })[0]).toMatchObject({ name: 'Sit to stand, with hands' });
    const words = [...CHECKS.flatMap((c) => [c.name, c.ask, c.how, c.tells, ...c.safe]), readingChange('rise', rise), readingChange('balance', { ...rise, value: 18 }), readingChange('reach', { ...rise, value: 1 })].join(' ');
    expect(words).not.toMatch(/\b(poor|good|excellent|below average|above average|score of|pass|fail|years old)\b/i);
  });

  test('health answers hold back the timed check-ins, and sensitive questions never block', () => {
    expect(checkFirst({ ...EMPTY, condition: 'unsure' })).toBe(true);
    expect(canTry('rise', { ...EMPTY, condition: 'yes' })).toBe(false);
    expect(canTry('balance', { ...EMPTY, areas: ['dizzy'] })).toBe(false);
    expect(canTry('rise', { ...EMPTY, areas: ['dizzy'] })).toBe(true);
    for (const id of ['care', 'checks', 'start', 'weight', 'keep'] as const) expect(missing(id, EMPTY)).toBeNull();
    expect(missing('week', { ...EMPTY, days: [] })).toBeTruthy();
    expect(toggleDay(['fri'], 'mon')).toEqual(['mon', 'fri']);
  });

  test('every fact has a kind, a limit and an openable source, and the words stay calm', () => {
    for (const id of FACT_IDS) { const f = fact(id); expect(f.limit).toBeTruthy(); expect(f.kind).toBeTruthy(); for (const l of f.links) expect(l.url).toMatch(/^https:\/\//); }
    const words = JSON.stringify([AIMS, STAGES, RULES.map((r) => [r.title, r.choice(SAMPLE)]), NOT_KNOWN, CHECKS, FACT_IDS.map(fact)]);
    expect(words).not.toContain('!');
    expect(words).not.toMatch(/21 days|66 days|adds years|risk-free/i);
  });

  test('every screen and check-in can be opened by name', () => {
    for (const { id } of SCREENS) expect(routeName(parseRoute(id))).toBe(id);
    for (const id of ['check-rise', 'check-balance-doing', 'check-rise-note', 'check-reach-memory', 'confirm', 'session', 'rest', 'finished']) expect(routeName(parseRoute(id))).toBe(id);
    expect(parseRoute('nope').screen).toBe('welcome');
  });
});

describe('Know your starting point: flow', () => {
  test('begins, keeps answers when going back, and undoes a change where it shows', async () => {
    await render(<OnboardingOn16 />);
    await fireEvent.press(screen.getByTestId('on16-continue'));
    expect(screen.getByText('Choose the one closest to you.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('on16-aim-steady'));
    await fireEvent.press(screen.getByTestId('on16-continue'));
    await fireEvent.press(screen.getByTestId('on16-back'));
    expect(screen.getByTestId('on16-aim-steady').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('place: a new answer changes the session, and Undo restores it', async () => {
    await render(<OnboardingOn16 initialScreen="place" />);
    expect(screen.getByText('Dumbbell row')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('on16-kit-dumbbells'));
    expect(screen.getByText('Elbows back, no weight')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('on16-undo'));
    expect(screen.getByText('Dumbbell row')).toBeTruthy();
  });

  test('the workout is named and listed before it can start', async () => {
    await render(<OnboardingOn16 initialScreen="ready" />);
    expect(screen.queryByTestId('on16-start-workout')).toBeNull();
    await fireEvent.press(screen.getByTestId('on16-continue'));
    expect(screen.getByText('First session: whole body')).toBeTruthy();
    expect(screen.getByTestId('on16-start-workout')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('on16-later'));
    expect(screen.queryByTestId('on16-start-workout')).toBeNull();
  });
});
