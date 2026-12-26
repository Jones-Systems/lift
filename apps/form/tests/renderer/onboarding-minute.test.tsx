import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import {
  buildPlan, describeChange, doseLabel, fetchList, GOALS, KIT, MINUTES, moveById, MOVES, needsCare, needsCheck, NO_EDITS, START, stepLoad, tell, toggleArea, toggleKit, upcoming, warmUp, wordFor,
  type Answers, type Area,
} from '../../src/features/onboarding-minute/model';
import { OnboardingMinute } from '../../src/features/onboarding-minute/OnboardingMinute';

// The library's own test stand-in has no frame clock, which the kettle's steam runs on. It stands still here.
jest.mock('react-native-reanimated', () => ({
  ...(jest.requireActual('react-native-reanimated/mock') as object),
  useFrameCallback: () => ({ setActive: () => {}, isActive: false, callbackId: 0 }),
}));

const answers = (patch: Partial<Answers>): Answers => ({ ...START.answers, ...patch });
const ids = (a: Answers) => buildPlan(a).moves.map((m) => m.move.id);

describe('Ready in a minute: guesses', () => {
  test('a goal moves the guesses, and never anything the person set', () => {
    const muscle = tell(START, 'goal', 'muscle');
    expect(muscle.answers).toMatchObject({ experience: 'regular', minutes: 30, days: 3 });
    const kept = tell(tell(START, 'minutes', 10), 'goal', 'muscle');
    expect(kept.answers.minutes).toBe(10);
    expect(kept.told).toEqual({ minutes: true, goal: true });
    expect(tell(START, 'place', 'gym').answers.kit).toEqual(['dumbbells', 'bench']);
    expect(tell(tell(START, 'kit', ['bands']), 'place', 'gym').answers.kit).toEqual(['bands']);
  });

  test('an unanswered body question stays unanswered, and is not read as “nothing”', () => {
    expect(START.answers.ease).toBeNull();
    expect(wordFor('ease', START.answers)).toBe('none mentioned yet');
    expect(wordFor('ease', answers({ ease: [] }))).toBe('nothing’s sore');
    expect(toggleArea(null, 'knees')).toEqual(['knees']);
    expect(toggleKit(['bands', 'chair'], 'dumbbells')).toEqual(['chair', 'dumbbells', 'bands']);
  });
});

describe('Ready in a minute: the plan', () => {
  test('time sets how much is in it, and the estimate never runs over', () => {
    for (const goal of GOALS) for (const minutes of MINUTES) for (const kit of [[], ['chair'], ['dumbbells', 'bench'], KIT.map((k) => k.id)] as Answers['kit'][]) {
      const plan = buildPlan(answers({ goal: goal.id, minutes: minutes.id, kit }));
      expect(plan.moves.length).toBeGreaterThanOrEqual(3);
      expect(plan.minutes).toBeLessThanOrEqual(minutes.id);
      expect(new Set(plan.moves.map((m) => m.slot)).size).toBe(plan.moves.length);
    }
  });

  test('every move can be done with what the person has, and leaves out what they are going easy on', () => {
    const areas: Area[] = ['knees', 'back', 'shoulders', 'wrists', 'hips', 'balance', 'floor'];
    for (const area of areas) for (const kit of [[], ['chair'], ['dumbbells'], KIT.map((k) => k.id)] as Answers['kit'][]) {
      for (const { move } of buildPlan(answers({ minutes: 45, kit, ease: [area], worsening: area === 'floor' ? null : 'no' })).moves) {
        expect(move.loads).not.toContain(area);
        expect(move.needs.length === 0 || move.needs.some((k) => kit.includes(k))).toBe(true);
      }
    }
    expect(ids(answers({ kit: ['dumbbells'] }))[0]).toBe('goblet-squat');
    expect(ids(answers({ kit: ['dumbbells', 'chair'], ease: ['knees'], worsening: 'no' }))[0]).toBe('sit-stand');
  });

  test('something new, severe or worsening is asked about, then its moves wait', () => {
    expect(needsCheck(answers({ ease: ['knees'] }))).toBe(true);
    expect(needsCheck(answers({ ease: ['floor'] }))).toBe(false);
    expect(needsCare(answers({ ease: ['knees'], worsening: 'no' }))).toBe(false);
    for (const worsening of ['yes', 'unsure'] as const) {
      const plan = buildPlan(answers({ minutes: 45, ease: ['knees'], worsening }));
      expect(needsCare(answers({ ease: ['knees'], worsening }))).toBe(true);
      expect(plan.moves.map((m) => m.slot)).not.toContain('legs');
      expect(plan.held).toEqual(['knees']);
    }
  });

  test('while something needs checking, no weights are used and the plan says what is waiting', () => {
    const full = KIT.map((k) => k.id);
    for (const area of ['knees', 'back', 'shoulders', 'wrists', 'hips', 'balance'] as Area[]) for (const goal of GOALS) for (const worsening of ['yes', 'unsure'] as const) {
      const plan = buildPlan(answers({ goal: goal.id, experience: 'regular', minutes: 45, place: 'gym', kit: full, ease: [area], worsening }));
      expect(plan.moves.filter((m) => m.move.weighted || m.swaps.some((x) => x.weighted))).toEqual([]);
      expect(plan.gentle).toMatch(/^Waiting until you’ve been seen: /);
    }
    const back = buildPlan(answers({ goal: 'muscle', experience: 'regular', minutes: 45, place: 'gym', kit: full, ease: ['back'], worsening: 'unsure' }));
    expect(back.moves.map((m) => m.move.id)).not.toContain('counter-push');
    expect(back.gentle).toContain('goblet squat');
  });

  test('while something needs checking, the warm-up leaves it alone too', () => {
    const how = (ease: Area[], kit: Answers['kit'] = []) => warmUp(answers({ ease, kit, worsening: 'yes' })).how;
    for (const area of ['knees', 'hips', 'back', 'balance'] as Area[]) for (const kit of [[], ['chair']] as Answers['kit'][]) expect(how([area], kit)).not.toMatch(/march/i);
    expect(how(['shoulders'])).not.toMatch(/shoulders/);
    expect(how(['shoulders', 'wrists'])).not.toMatch(/shoulders|hands/);
    expect(buildPlan(answers({ minutes: 45, goal: 'muscle', ease: ['hips'], worsening: 'yes' })).moves.map((m) => m.move.id)).not.toContain('dead-bug');
  });

  test('what the plan says about itself is true of its moves, and reads well', () => {
    const joints = buildPlan(answers({ goal: 'joints', experience: 'regular', kit: ['dumbbells', 'chair'] }));
    expect(joints.moves.some((m) => m.move.weighted)).toBe(false);
    for (const goal of ['everyday', 'family'] as const) for (const minutes of MINUTES) {
      const plan = buildPlan(answers({ goal, minutes: minutes.id, experience: 'regular', kit: ['dumbbells'] }));
      expect(plan.reason.toLowerCase().includes('carrying')).toBe(plan.moves.slice(0, 4).some((m) => m.slot === 'carry'));
    }
    expect(buildPlan(answers({ ease: ['floor'] })).gentle).toBe('No getting down to the floor in this plan.');
    expect(buildPlan(answers({ minutes: 45, kit: [], ease: ['wrists'], worsening: 'no' })).shorter).toMatch(/^You have 45 minutes/);
  });

  test('an edit is described truthfully', () => {
    const base = answers({ minutes: 20, kit: ['chair'] });
    const plan = buildPlan({ ...base, experience: 'new' });
    expect(describeChange(plan, buildPlan({ ...base, experience: 'regular' })).text).toContain('Now 12 of each, up from 8.');
    expect(describeChange(plan, plan).text).toMatch(/^Noted/);
    const gym = buildPlan({ ...base, place: 'gym', kit: ['dumbbells', 'bench'], experience: 'regular', minutes: 45 });
    expect(describeChange(plan, gym).text.length).toBeLessThan(80);
    const out = { ...base, place: 'out', kit: ['bench'] } as const;
    expect(fetchList(buildPlan(out), out)).toMatch(/^Find a bench and a sturdy railing/);
  });

  test('swaps and set edits stay, sets can differ, and no weight reads “bodyweight”', () => {
    const base = answers({ kit: ['chair'] });
    expect(doseLabel(buildPlan(base).moves[0])).toBe('2 sets of 10 · bodyweight');
    const edited = buildPlan(answers({ kit: ['dumbbells', 'chair'] }), { swaps: { legs: 'sit-stand' }, sets: { 'sit-stand': [{ count: 12, load: null }, { count: 8, load: null }] } });
    expect(edited.moves[0].move.id).toBe('sit-stand');
    expect(doseLabel(edited.moves[0])).toBe('2 sets of 8–12 · bodyweight');
    expect(edited.moves[0].swaps.map((m) => m.id)).toContain('goblet-squat');
    expect(stepLoad(null, 1, 'kg')).toBe(2);
    expect(stepLoad(null, 1, 'kg', 'challenging')).toBe(8);
    expect(stepLoad(2, -1, 'kg')).toBeNull();
    const row = buildPlan(answers({ kit: ['dumbbells'] })).moves.find((m) => m.move.weighted)!;
    expect(doseLabel({ ...row, sets: [{ count: 10, load: 4 }, { count: 10, load: null }] })).toContain('different weights');
    expect(doseLabel({ ...row, sets: [{ count: 10, load: 4 }, { count: 10, load: 6 }] })).toContain('up to 6 kg');
  });

  test('experience, place and sore spots each change the plan in a way that can be seen', () => {
    const gym = { goal: 'muscle', minutes: 45, days: 5, place: 'gym', kit: ['dumbbells', 'bench'] } as const;
    const regular = buildPlan(answers({ ...gym, experience: 'regular' }));
    expect(regular.moves.map((m) => m.move.id)).toContain('floor-press');
    expect(regular.moves[0].sets.map((x) => x.count)).toEqual([12, 12, 12]);
    expect(doseLabel(regular.moves[0])).toBe('3 sets of 12 · challenging');
    expect(regular.second?.length).toBe(regular.moves.length);
    const fresh = buildPlan(answers({ ...gym, experience: 'new' }));
    expect(fresh.moves[0].move.weighted).toBe(false);
    expect(fresh.moves[0].sets.map((x) => x.count)).toEqual([8, 8]);
    expect(fresh.second).toBeNull();
    expect(fresh.shorter).toContain('45 minutes');

    const outside = buildPlan(answers({ place: 'out', kit: ['bench'] }));
    expect(outside.moves.map((m) => `${m.move.name} ${m.move.setup}`).join(' ')).not.toMatch(/counter/i);
    const wrists = buildPlan(answers({ ...gym, experience: 'regular', ease: ['wrists'], worsening: 'no' }));
    expect(wrists.moves.some((m) => m.move.weighted)).toBe(false);
    expect(wrists.gentle).toMatch(/^Easy on your wrists/);
    expect(buildPlan(answers({ kit: [], ease: ['knees'], worsening: 'no' })).moves[0].why).toMatch(/^Easy on your knees/);
  });

  test('a swap that no longer fits the answers falls back to one that does', () => {
    const plan = buildPlan(answers({ kit: [] }), { ...NO_EDITS, swaps: { legs: 'goblet-squat' } });
    expect(plan.moves[0].move.needs).toEqual([]);
    expect(moveById('goblet-squat')).toBeTruthy();
    expect(new Set(MOVES.map((m) => m.id)).size).toBe(MOVES.length);
  });

  test('coming workouts leave a day between where the week allows', () => {
    expect(upcoming(3, 1, 0).map((d) => d.label)).toEqual(['Today', 'Wednesday', 'Friday']);
    expect(upcoming(2, 6, 1).map((d) => d.label)).toEqual(['Tomorrow', 'Wednesday']);
  });
});

const reactNative = require('react-native') as typeof import('react-native');

describe('Ready in a minute: the flow', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
  });
  afterEach(() => { jest.useRealTimers(); });
  const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };

  test('the first tap is an answer, and the body question is shown before any plan', async () => {
    await render(<OnboardingMinute />);
    await press('minute-goal-family');
    expect(screen.getByTestId('minute-word-goal').props.accessibilityLabel).toBe('What you want: to keep up with family. You told us.');
    expect(screen.getByTestId('minute-word-days').props.accessibilityLabel).toBe('Days a week: three days. Our guess.');
    await press('minute-next');
    expect(screen.getByTestId('minute-word-place')).toBeTruthy();
    await press('minute-next');
    expect(screen.getByTestId('minute-ease-knees')).toBeTruthy();
    expect(screen.getByText('Skip this, make my plan')).toBeTruthy();
    await press('minute-next');
    expect(screen.getByTestId('minute-plan')).toBeTruthy();
  });

  test('going back keeps the answers', async () => {
    await render(<OnboardingMinute />);
    await press('minute-goal-joints');
    await press('minute-experience-new');
    await act(async () => { jest.advanceTimersByTime(700); });
    await press('minute-minutes-10');
    await press('minute-next');
    await press('minute-back');
    expect(screen.getByTestId('minute-word-minutes').props.accessibilityLabel).toBe('Minutes: 10 minutes. You told us.');
    expect(screen.getByTestId('minute-word-experience').props.accessibilityLabel).toMatch(/You told us/);
  });

  test('a sore area is followed up before the plan, and “not sure” shows the care note', async () => {
    await render(<OnboardingMinute initialScreen="check" />);
    expect(screen.getByTestId('minute-next').props.accessibilityState).toMatchObject({ disabled: true });
    await press('minute-check-unsure');
    expect(screen.getByTestId('minute-care')).toBeTruthy();
    await press('minute-urgent');
    expect(screen.getByText(/call 911/)).toBeTruthy();
  });

  test('changing a word on the plan changes the plan in place', async () => {
    await render(<OnboardingMinute initialScreen="plan" />);
    expect(screen.getByTestId('minute-move-sit-stand')).toBeTruthy();
    await press('minute-word-kit');
    await press('minute-kit-dumbbells');
    expect(screen.getByTestId('minute-move-goblet-squat')).toBeTruthy();
    expect(screen.queryByTestId('minute-move-sit-stand')).toBeNull();
    expect(screen.getByText(/Added goblet squat/)).toBeTruthy();
  });

  test('on the plan, a sore area is followed up before anything else can happen', async () => {
    await render(<OnboardingMinute initialScreen="plan" />);
    await press('minute-word-ease');
    await press('minute-ease-back');
    expect(screen.queryByTestId('minute-see-workout')).toBeNull();
    await press('minute-word-days');
    expect(screen.getByTestId('minute-check')).toBeTruthy();
    expect(screen.queryByTestId('minute-edit-done')).toBeNull();
    await press('minute-check-unsure');
    expect(screen.getByTestId('minute-care')).toBeTruthy();
    await press('minute-edit-done');
    expect(screen.getByTestId('minute-see-workout')).toBeTruthy();
  });

  test('when everything has to wait there is no workout to start, only care and the way on', async () => {
    await render(<OnboardingMinute initialScreen="check" />);
    await press('minute-back');
    await press('minute-goal-muscle');
    await press('minute-next');
    await press('minute-word-ease');
    await press('minute-ease-back');
    await press('minute-ease-shoulders');
    await press('minute-ease-balance');
    await press('minute-ease-hips');
    await press('minute-next');
    await press('minute-check-yes');
    await press('minute-next');
    expect(screen.getByTestId('minute-care')).toBeTruthy();
    expect(screen.getByText('Your plan can wait.')).toBeTruthy();
    expect(screen.queryByTestId('minute-see-workout')).toBeNull();
    expect(screen.queryByText('Coming up')).toBeNull();
    await press('minute-keep');
    expect(screen.getByText('Your answers will be here once you’ve been seen.')).toBeTruthy();
    expect(screen.queryByTestId('minute-first-0')).toBeNull();
  });

  test('a first tap on something guessed keeps it, the next takes it away', async () => {
    await render(<OnboardingMinute initialScreen="plan" />);
    await press('minute-word-kit');
    await press('minute-kit-chair');
    expect(screen.getByTestId('minute-word-kit').props.accessibilityLabel).toBe('What you have: a sturdy chair. You told us.');
    await press('minute-kit-chair');
    expect(screen.getByTestId('minute-word-kit').props.accessibilityLabel).toBe('What you have: no equipment. You told us.');
  });

  test('the workout is named and listed, and waits for the person', async () => {
    await render(<OnboardingMinute initialScreen="plan" />);
    await press('minute-see-workout');
    expect(screen.getByTestId('minute-start-sheet')).toBeTruthy();
    expect(screen.getByText('Workout one: Everyday strength')).toBeTruthy();
    expect(screen.getByText('Easy warm-up')).toBeTruthy();
    // Start never does nothing: without the tick it stays here and says what is missing.
    await press('minute-start');
    expect(screen.queryByTestId('minute-first-move')).toBeNull();
    expect(screen.getByText('Please tick this first, then start.')).toBeTruthy();
    await press('minute-adult');
    await press('minute-start');
    expect(screen.getByTestId('minute-first-move')).toBeTruthy();
    // The warm-up that was promised comes first, and waits too.
    expect(screen.getByText('Before move 1')).toBeTruthy();
    await press('minute-warm-done');
    expect(screen.getByText('Move 1 of 4')).toBeTruthy();
  });

  test('putting it off keeps the chosen day on the plan', async () => {
    await render(<OnboardingMinute initialScreen="plan" />);
    expect(screen.getByLabelText('Today, workout one')).toBeTruthy();
    await press('minute-see-workout');
    await press('minute-later-start');
    expect(screen.getByText('See you tomorrow.')).toBeTruthy();
    await press('minute-open-plan');
    expect(screen.getByLabelText('Tomorrow, workout one')).toBeTruthy();
    expect(screen.queryByLabelText('Today, workout one')).toBeNull();
  });
});
