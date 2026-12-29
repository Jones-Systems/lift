import { describe, expect, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { FACT_IDS, fact } from '../../src/features/onboarding-on16/facts';
import { parseRoute, routeName } from '../../src/features/onboarding-on16/flow';
import {
  AIMS, AREAS, buildPlan, canTry, checkFirst, CHECKS, EMPTY, minutesFor, missing, moveText, NOT_KNOWN, readingChange, readingText, RULES, SAMPLE, SCREENS, STAGES, thingsFor, toggleDay, usualKit, withMark, type Answers,
} from '../../src/features/onboarding-on16/model';
import { change, newSession, setsDone, setsPlanned, updated } from '../../src/features/onboarding-on16/workout-model';
import { OnboardingOn16 } from '../../src/features/onboarding-on16/OnboardingOn16';

const names = (patch: Partial<Answers>) => buildPlan({ ...EMPTY, ...patch }).map((m) => m.name);

describe('Know your starting point: rules', () => {
  const amount = (a: Answers, id: string) => buildPlan(a).find((m) => m.id === id)?.sets[0].amount;

  test('answers change the plan, and every part says why it is there', () => {
    expect(names({ minutes: 15 })).toHaveLength(4);
    expect(names({ minutes: 25 })).toHaveLength(6);
    expect(names({ minutes: 40 })).toHaveLength(8);
    expect(names({ place: 'home', kit: ['chair', 'counter', 'dumbbells'] })).toContain('Dumbbell row');
    expect(names({ place: 'home', kit: ['bands'] })).toEqual(expect.arrayContaining(['Band row', 'Sit to stand from your bed', 'Wall press']));
    expect(names({ place: 'gym', kit: usualKit('gym') })).toContain('Press at a rail');
    expect(names({ areas: ['knees'] })).toContain('Sit to stand, higher seat');
    expect(names({ areas: ['wrists'] })).toContain('Wall press');
    expect(names({ swaps: { row: 1 } })).toContain('Curl, no weight');
    expect(amount({ ...EMPTY, amounts: { rise: 9 } }, 'rise')).toBe(9);
    for (const move of buildPlan({ ...SAMPLE, minutes: 40 })) {
      expect(move.why.length).toBeGreaterThan(20);
      expect(move.from).toBeTruthy();
      expect(moveText(move, 'lb')).toMatch(/bodyweight|lb/);
    }
  });

  test('each aim leads to a plan of its own, and each area changes something', () => {
    const plans = AIMS.map((a) => JSON.stringify(buildPlan({ ...SAMPLE, areas: [], experience: 'regular', aim: a.id }).map((m) => [m.name, moveText(m, 'lb')])));
    expect(new Set(plans).size).toBe(AIMS.length);
    expect(names({ aim: 'steady' })[0]).toContain('One-leg stand');
    const plain = { ...SAMPLE, areas: [], minutes: 40 } as Answers;
    for (const { id } of AREAS) expect(JSON.stringify(buildPlan({ ...plain, areas: [id] }).map((m) => m.name))).not.toBe(JSON.stringify(buildPlan(plain).map((m) => m.name)));
  });

  test('the picture and the list of things follow the answers', () => {
    const of = (patch: Partial<Answers>, id: string) => buildPlan({ ...EMPTY, ...patch }).find((m) => m.id === id)!;
    expect(of({ kit: [] }, 'rise').scene.seat).toBe('bed');
    expect(of({ areas: ['knees'] }, 'rise').scene.seat).toBe('cushion');
    expect(of({ areas: ['knees'] }, 'rise').cues[0]).toContain('cushion');
    expect(of({ kit: ['chair'] }, 'balance').scene.support).toBe('wall');
    expect(of({ areas: ['shoulders'] }, 'reach').scene.low).toBe(true);
    expect(thingsFor(buildPlan({ ...EMPTY, kit: [] }), EMPTY)).not.toContain('chair');
    expect(thingsFor(buildPlan(SAMPLE), SAMPLE)).toMatch(/a firm chair, a firm cushion and dumbbells of [\d, and]+ lb/);
    for (const m of buildPlan({ ...SAMPLE, minutes: 40, experience: 'regular' })) for (const x of m.sets) if (x.load !== null) expect([3, 5, 8, 10, 12, 15, 20]).toContain(x.load);
  });

  test('no movement appears twice, whatever is swapped', () => {
    for (const aim of [null, 'ease', 'steady', 'strong', 'active', 'return'] as const) for (const kit of [[], ['chair', 'counter'], ['chair', 'counter', 'dumbbells', 'bands']] as const) for (const areas of [[], ['knees'], ['dizzy', 'wrists'], ['shoulders', 'back']] as const) {
      const base: Answers = { ...EMPTY, aim, kit, areas, minutes: 40 }, ids = buildPlan(base).map((m) => m.id);
      for (let bits = 0; bits < 2 ** ids.length; bits += 7) { const all = names({ ...base, swaps: Object.fromEntries(ids.map((id, i) => [id, (bits >> i) & 1])) }); expect(new Set(all).size).toBe(all.length); }
    }
  });

  test('until a clinician has been asked, the plan is at its gentlest', () => {
    for (const patch of [{ condition: 'yes' }, { condition: 'unsure' }, { areas: ['knees'], worse: 'yes' }] as Partial<Answers>[]) for (const aim of ['strong', 'ease'] as const) {
      const plan = buildPlan({ ...SAMPLE, experience: 'regular', minutes: 40, aim, ...patch });
      for (const m of plan) { expect(m.sets).toHaveLength(2); for (const x of m.sets) expect(x.load).toBeNull(); expect(m.name).not.toMatch(/overhead/i); }
      expect(plan.find((m) => m.id === 'balance')!.easier).toBe(true);
    }
  });

  test('a mark sets the first set well below what was counted, and never judges', () => {
    const rise = { how: 'now', value: 11, easier: false, feel: null } as const;
    expect(readingChange('rise', rise)).toContain('6 rises');
    expect(readingText('rise', rise)).toEqual({ value: '11', unit: 'rises in 30 seconds', detail: 'Arms free' });
    expect(readingText('rise', { ...rise, seconds: 10 }).unit).toBe('rises in 10 seconds');
    expect(amount({ ...EMPTY, checks: { rise } }, 'rise')).toBe(6);
    const none = { ...rise, value: 0 };
    expect(buildPlan({ ...EMPTY, checks: { rise: none } })[0]).toMatchObject({ name: 'Sit to stand, cushion and hands', easier: true });
    expect(readingText('rise', none).value).not.toContain('0');
    expect(readingChange('rise', none)).toContain('from a cushion, with your hands');
    for (const [value, reps] of [[4, 5], [8, 6], [12, 8]] as const) expect(amount({ ...EMPTY, checks: { rise: { ...rise, how: 'memory', value, easier: value === 4 } } }, 'rise')).toBe(reps);
    for (const [value, seconds] of [[3, 10], [8, 6], [20, 15]] as const) expect(amount({ ...EMPTY, checks: { balance: { ...rise, how: 'memory', value, easier: value === 3 } } }, 'balance')).toBe(seconds);
    const words = [...CHECKS.flatMap((c) => [c.name, c.ask, c.how, c.tells, ...c.safe]), readingChange('rise', rise), readingChange('balance', { ...rise, value: 18 }), readingChange('reach', { ...rise, value: 1 })].join(' ');
    expect(words).not.toMatch(/\b(poor|good|excellent|below average|above average|score of|pass|fail|years old)\b/i);
  });

  test('anyone who may be unsteady marches with a hand on something solid', () => {
    for (const patch of [{ condition: 'yes' }, { areas: ['dizzy'] }] as Partial<Answers>[]) for (const carry of [0, 1]) {
      const march = buildPlan({ ...SAMPLE, minutes: 40, ...patch, swaps: { carry } }).find((m) => m.id === 'carry')!;
      expect(march.name).toMatch(/march/i); expect(march.easier).toBe(true); expect(march.cues[0]).toContain('Fingertips');
    }
  });

  test('the minutes come from the plan, and never exceed what was asked for', () => {
    expect(minutesFor({ ...EMPTY, minutes: 15 })).toBe(15);
    expect(minutesFor({ ...EMPTY, minutes: 25 })).toBe(25);
    expect(minutesFor({ ...EMPTY, minutes: 40, experience: 'new' })).toBe(30);
    expect(minutesFor({ ...EMPTY, minutes: 40, experience: 'regular' })).toBe(40);
  });

  test('a new mark decides again after a change by hand', () => {
    const edited: Answers = { ...EMPTY, amounts: { rise: 12, press: 9 }, swaps: { rise: 1 } }, next = { ...edited, ...withMark(edited, 'rise', { how: 'memory', value: 4, easier: true, feel: null }) };
    expect(amount(next, 'rise')).toBe(5);
    expect(amount(next, 'press')).toBe(9);
  });

  test('a workout left part-way keeps what was logged and follows a changed plan', () => {
    let s = newSession(SAMPLE); for (let i = 0; i < 3; i += 1) { s = change(s, { type: 'log' }); s = change(s, { type: 'rested' }); }
    const same = updated(s, { ...SAMPLE, amounts: { press: 11 } });
    expect(setsDone(same)).toBe(3);
    expect(same.parts[1].sets.map((x) => x.amount)).toEqual([8, 11]);
    const swapped = updated(s, { ...SAMPLE, swaps: { press: 1 } });
    expect(setsDone(swapped)).toBe(3);
    expect(setsPlanned(swapped)).toBe(setsPlanned(s));
    expect(swapped.phase).toBe('set');
  });

  test('what a raised arm is said to change is what the plan holds', () => {
    const high = { how: 'now', value: 3, easier: false, feel: null } as const;
    expect(readingChange('reach', high, { ...EMPTY, minutes: 15 })).toContain('15-minute');
    expect(readingChange('reach', high, EMPTY)).toContain('overhead');
    expect(readingChange('reach', high, { ...EMPTY, areas: ['shoulders'] })).toContain('chest height');
  });

  test('health answers hold back the timed check-ins, and sensitive questions never block', () => {
    expect(checkFirst({ ...EMPTY, condition: 'unsure' })).toBe(true);
    expect(canTry('rise', { ...EMPTY, condition: 'yes' })).toBe(false);
    expect(canTry('balance', { ...EMPTY, areas: ['dizzy'] })).toBe(false);
    expect(canTry('rise', { ...EMPTY, areas: ['dizzy'] })).toBe(false);
    expect(canTry('rise', EMPTY)).toBe(true);
    // Saying that a clinician agrees lifts the hold without taking back the condition itself.
    const cleared: Answers = { ...SAMPLE, condition: 'yes', cleared: true };
    expect(checkFirst(cleared)).toBe(false);
    expect(buildPlan(cleared).some((m) => m.sets.some((x) => x.load !== null))).toBe(true);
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

  test('with a health condition, the workout opens once the person says a clinician agrees', async () => {
    await render(<OnboardingOn16 initialScreen="care" />);
    await fireEvent.press(screen.getByTestId('on16-condition-yes'));
    expect(screen.getByText('Please talk with a clinician first')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('on16-cleared'));
    expect(screen.queryByText('Please talk with a clinician first')).toBeNull();
    await fireEvent.press(screen.getByTestId('on16-uncleared'));
    expect(screen.getByText('Please talk with a clinician first')).toBeTruthy();
  });

  test('stopping before a check-in begins records nothing', async () => {
    await render(<OnboardingOn16 initialScreen="check-rise-doing" />);
    await fireEvent.press(screen.getByTestId('on16-stop'));
    expect(screen.queryByText('How many times did you stand up?')).toBeNull();
  });

  test('removing a mark can be undone in the same row', async () => {
    await render(<OnboardingOn16 initialScreen="checks" />);
    await fireEvent.press(screen.getByTestId('on16-remove-rise'));
    expect(screen.queryByText(/11 rises/)).toBeNull();
    await fireEvent.press(screen.getByTestId('on16-undo'));
    expect(screen.getByText(/11 rises/)).toBeTruthy();
  });

  test('care: an old answer cannot stay behind when its question goes', async () => {
    await render(<OnboardingOn16 initialScreen="care" />);
    await fireEvent.press(screen.getByTestId('on16-worse-yes'));
    expect(screen.getByText('Please talk with a clinician first')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('on16-area-knees'));
    expect(screen.queryByText('Please talk with a clinician first')).toBeNull();
  });
});
