import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { FACTS } from '../../src/features/onboarding-why/facts';
import {
  blocked, buildPlan, CARE, doneBy, EMPTY, FIXED_PLAN, fixedWeeks, formWeeks, LOADS, nextSet, pickVariant, SAMPLE, SCREENS, SWAPS, toggleGear, toggleGoal, variant, type Answers, type PatternId,
} from '../../src/features/onboarding-why/model';
import { OnboardingWhy } from '../../src/features/onboarding-why/OnboardingWhy';
import { choicesFor, doseLine } from '../../src/features/onboarding-why/plan-logic';
import { OnField, UiProvider } from '../../src/features/onboarding-why/ui';
import { WorkoutScreen, type WorkoutSummary } from '../../src/features/onboarding-why/Workout';
import { answerSet, begin, setAt, setWords, summarize, swapFrom } from '../../src/features/onboarding-why/workout-logic';

const a = (patch: Partial<Answers>): Answers => ({ ...SAMPLE, care: [], careState: 'none', worsening: null, ...patch });
const names = (x: Answers) => buildPlan(x).items.map((i) => variant(i.variant).name);

describe('ON19 model', () => {
  test('a missed week leaves the printed plan alone and moves Form’s, one step lighter', () => {
    expect(fixedWeeks(2).map((w) => w.load)).toEqual([20, 25, 30, 35, 40]);
    expect(formWeeks(null)).toEqual(fixedWeeks(null));
    expect(formWeeks(2).map((w) => w.load)).toEqual([20, 25, 0, 25, 35]);
  });

  test('the plan always fits the time, and the fixed one stops where time runs out', () => {
    for (const minutes of [20, 30, 45, 60] as const) expect(buildPlan(a({ minutes })).minutes).toBeLessThanOrEqual(minutes);
    expect(doneBy(FIXED_PLAN.items.map(() => ({ minutes: FIXED_PLAN.perItem })), 20)).toBe(2);
  });

  test('goals lead the workout, and equipment and experience choose the version', () => {
    expect(buildPlan(a({ goals: ['steady', 'carry'] })).items.slice(0, 2).map((i) => i.pattern)).toEqual(['step', 'pull']);
    expect(names(a({ gear: ['none'], start: 'new' })).every((n) => !/dumbbell|barbell/i.test(n))).toBe(true);
    expect(pickVariant('legs', a({ place: 'gym', start: 'regular' })).id).toBe('back-squat');
    expect(pickVariant('legs', a({ place: 'gym', start: 'new' })).id).toBe('chair-squat');
    expect(toggleGear(['dumbbells'], 'none')).toEqual(['none']);
    expect(toggleGoal(['stairs', 'carry'], 'freely')).toEqual(['carry', 'freely']);
  });

  test('a sore area gets a gentler version, and pain that is new or getting worse keeps it out of the plan', () => {
    const knees = a({ care: ['knees'], careState: 'open', worsening: 'no' });
    expect(buildPlan(knees).items.find((i) => i.pattern === 'legs')).toMatchObject({ variant: 'chair-squat', eased: 'knees' });
    for (const worsening of ['yes', 'unsure'] as const) {
      expect(buildPlan({ ...knees, worsening }).items.some((i) => i.pattern === 'legs' || i.pattern === 'step')).toBe(false);
    }
    expect(buildPlan(a({ care: CARE.map((c) => c.id), careState: 'open', worsening: 'yes', gear: ['none'] })).items).toHaveLength(0);
  });

  test('every area, in every place: nothing that loads it stays while it waits, and nothing heavy loads it otherwise', () => {
    const heavy: Record<string, RegExp> = { knees: /barbell squat|goblet|lunge/i, hips: /barbell squat|goblet|deadlift|lunge/i, back: /barbell|deadlift$|overhead|goblet/i, shoulders: /bench|overhead|lateral|^push-up/i, wrists: /barbell|bench|overhead|deadlift$|^push-up/i, balance: /lunge|step-up/i };
    for (const place of ['home', 'gym'] as const) for (const start of ['new', 'returning', 'regular'] as const) for (const gear of ['none', 'dumbbells', 'bands'] as const) for (const { id } of CARE) {
      const base = a({ place, start, gear: [gear], care: [id], careState: 'open', minutes: 60 });
      for (const worsening of ['yes', 'unsure'] as const) {
        const held = { ...base, worsening }, items = buildPlan(held).items;
        expect(items.filter((i) => LOADS[id].includes(i.pattern) || blocked(i.variant, held))).toEqual([]);
        for (const p of Object.keys(SWAPS) as PatternId[]) expect(choicesFor(p, held).filter((v) => blocked(v, held))).toEqual([]);
        // Nothing carried while the back, shoulders or wrists wait.
        if (id === 'back' || id === 'shoulders' || id === 'wrists') for (const i of items) expect(i.sets.every((x) => !x.load)).toBe(true);
      }
      for (const name of names({ ...base, worsening: 'no' })) if (!(id === 'wrists' && name === 'Dumbbell deadlift')) expect(name).not.toMatch(heavy[id]);
    }
  });

  test('the first set is the lightest, and rather not say starts like someone new', () => {
    const gym = a({ place: 'gym', start: 'regular', minutes: 60 });
    for (const i of buildPlan(gym).items) for (const x of i.sets) { expect(x.load ?? 0).toBeGreaterThanOrEqual(i.sets[0].load ?? 0); expect(x.load ?? 0).toBeLessThanOrEqual(65); }
    expect(buildPlan({ ...gym, careState: 'skipped' }).items.map((i) => i.sets)).toEqual(buildPlan({ ...gym, start: 'new' }).items.map((i) => i.sets));
  });

  test('a hard set never leads to a heavier one', () => {
    expect(nextSet(15, 'hard')).toMatchObject({ load: 10, reps: 8 });
    expect(nextSet(5, 'hard').load).toBe(5);
    expect(nextSet(15, 'right').load).toBe(15);
  });

  test('every finding names its kind of study, its limit and a source', () => {
    for (const f of Object.values(FACTS)) {
      expect(f.kind && f.limit && f.source).toBeTruthy();
      expect(f.url).toMatch(/^https:\/\//);
      expect(`${f.say} ${f.limit}`).not.toMatch(/!|guarantee|proven/i);
    }
  });
});

describe('ON19 flow', () => {
  // A second tap within a moment of a screen change is ignored, so each press here comes a second after the last.
  let clock = 0;
  beforeEach(() => { clock = 1_800_000_000_000; jest.spyOn(Date, 'now').mockImplementation(() => (clock += 1000)); });
  afterEach(() => { jest.restoreAllMocks(); });

  test('Continue waits for an answer, Undo takes it back, and Back keeps it', async () => {
    await render(<OnboardingWhy />);
    await fireEvent.press(screen.getByTestId('why-continue'));
    expect(screen.getByTestId('why-continue').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('why-before-hard'));
    expect(screen.getByText(/You start lighter than you could manage/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('why-undo'));
    expect(screen.queryByText(/You start lighter than you could manage/)).toBeNull();
    await fireEvent.press(screen.getByTestId('why-before-hard'));
    await fireEvent.press(screen.getByTestId('why-continue'));
    await fireEvent.press(screen.getByTestId('why-back'));
    expect(screen.getByTestId('why-before-hard').props.accessibilityState.checked).toBe(true);
  });

  test('pain that is new or getting worse shows the clinician notice and urgent care', async () => {
    await render(<OnboardingWhy state="care" />);
    await fireEvent.press(screen.getByTestId('why-worse-yes'));
    expect(screen.getByText(/should be checked by a clinician before you train it/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('why-urgent-open'));
    expect(screen.getByText(/911 in the US/)).toBeTruthy();
  });

  test('the plan needs consent, and every screen opens directly', async () => {
    const view = await render(<OnboardingWhy state="honest" />);
    // Without consent a tap only brings the line into view. It never opens the plan.
    expect(screen.getByText('Please tick the box at the end')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('why-continue'));
    expect(screen.queryByTestId('why-plan')).toBeNull();
    expect(screen.getByTestId('why-agree')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('why-agree'));
    await fireEvent.press(screen.getByTestId('why-continue'));
    expect(screen.getByTestId('why-plan')).toBeTruthy();
    for (const id of SCREENS) { await view.rerender(<OnboardingWhy key={id} state={id} />); expect(screen.getByTestId('onboarding-why')).toBeTruthy(); }
    expect(EMPTY.agreed).toBe(false);
  });
});

describe('ON19 workout', () => {
  const row = (load: [number, number], reps: [number, number] = [10, 10]) => begin([{ pattern: 'pull', variant: 'dumbbell-row', sets: load.map((x, i) => ({ load: x, reps: reps[i] })), minutes: 5, why: '', fact: 'overview', eased: null }]);
  const at = { i: 0, s: 0 }, second = (work: ReturnType<typeof begin>, feel: 'easy' | 'right' | 'hard') => { const { reps, load } = answerSet(work, at, feel).work[0].sets[1]; return { reps, load }; };

  test('“about right” keeps to the plan, “easy” goes up and “hard” comes down', () => {
    expect(second(row([10, 15], [10, 11]), 'right')).toEqual({ reps: 11, load: 15 });
    expect(second(row([10, 15]), 'easy')).toEqual({ reps: 10, load: 15 });
    expect(second(row([15, 15]), 'easy')).toEqual({ reps: 10, load: 20 });
    expect(second(row([10, 15]), 'hard')).toEqual({ reps: 8, load: 5 });
  });

  test('a set the person corrected counts from what they did', () => {
    expect(second(setAt(row([10, 15]), at, { load: 5 }), 'right')).toEqual({ reps: 10, load: 10 });
    expect(second(setAt(row([15, 15]), at, { reps: 6 }), 'right')).toEqual({ reps: 6, load: 15 });
  });
});

describe('ON19 after the plan', () => {
  let clock = 0;
  beforeEach(() => { clock = 1_800_000_000_000; jest.spyOn(Date, 'now').mockImplementation(() => (clock += 1000)); });
  afterEach(() => { jest.restoreAllMocks(); });
  const tap = (id: string) => fireEvent.press(screen.getByTestId(id));

  test('changing one answer leads straight back to the plan, and half an answer never stays', async () => {
    await render(<OnboardingWhy state="plan" />);
    await tap('why-plan-change'); await tap('why-change-place'); await tap('why-place-gym');
    expect(screen.getByText('Back to my plan')).toBeTruthy();
    await tap('why-continue');
    expect(screen.getByTestId('why-plan')).toBeTruthy();
    // A new sore area without its follow-up question is put back as it was.
    const before = screen.getAllByTestId(/^why-row-/).map((x) => x.props.testID);
    await tap('why-plan-change'); await tap('why-change-care'); await tap('why-care-state-none'); await tap('why-care-back');
    expect(screen.getByText('Answer the question above')).toBeTruthy();
    await tap('why-back');
    expect(screen.getAllByTestId(/^why-row-/).map((x) => x.props.testID)).toEqual(before);
    expect(screen.getAllByText(/For your knees/)).toHaveLength(2);
  });

  test('a movement done one side at a time says so wherever its reps are written', () => {
    const lunge = { pattern: 'step', variant: 'reverse-lunge', sets: [{ reps: 10, load: 5 }, { reps: 10, load: 5 }], minutes: 5, why: '', fact: 'overview', eased: null } as const;
    expect(doseLine(lunge)).toBe('2 × 10 each leg, 5 lb');
    expect(setWords('low-step', { reps: 10, load: 0 })).toBe('10 reps each leg, bodyweight');
    // Both hands and both legs.
    expect(summarize('', setAt(begin([lunge]), { i: 0, s: 0 }, { done: true }), 60).pounds).toBe(200);
  });

  test('a curl is never offered as if it trained the shoulders', () => {
    expect(choicesFor('shoulders', { ...SAMPLE, care: [], careState: 'none', worsening: null })).not.toContain('biceps-curl');
  });
});

describe('ON19 workout screen', () => {
  const show = async (props: Partial<Parameters<typeof WorkoutScreen>[0]> = {}) => {
    const onLeave = jest.fn(), onFinished = jest.fn<(summary: WorkoutSummary) => void>();
    await render(<UiProvider><OnField><WorkoutScreen items={buildPlan(SAMPLE).items} name="Whole body" onLeave={onLeave} onFinished={onFinished} {...props} /></OnField></UiProvider>);
    return { onLeave, onFinished };
  };
  const tap = (id: string) => fireEvent.press(screen.getByTestId(id));

  test('a workout with nothing in it goes back to the plan', async () => {
    const x = await show({ items: [] });
    expect(x.onLeave).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('why-workout')).toBeNull();
  });

  test('a workout stopped early is reported once, when it ends', async () => {
    const x = await show();
    for (const id of ['why-log', 'why-feel-hard', 'why-pause', 'why-help-leave']) await tap(id);
    expect(x.onFinished).not.toHaveBeenCalled();
    await tap('why-help-finish');
    expect(x.onFinished).toHaveBeenCalledTimes(1);
    expect(x.onFinished.mock.calls[0][0]).toMatchObject({ sets: 1, next: [{ pattern: 'legs' }] });
    for (const id of ['why-see-history', 'why-history-back', 'why-see-history', 'why-workout-done']) await tap(id);
    expect(x.onFinished).toHaveBeenCalledTimes(1);
    expect(x.onLeave).toHaveBeenCalledTimes(1);
  });

  test('stopping because of feeling unwell is quiet, and nothing goes up next time', async () => {
    const x = await show();
    for (const id of ['why-log', 'why-feel-easy', 'why-pause', 'why-help-unwell', 'why-help-stop']) await tap(id);
    expect(screen.getByTestId('why-stopped')).toBeTruthy();
    expect(screen.queryByTestId('why-finish')).toBeNull();
    expect(x.onFinished.mock.calls[0][0].next).toEqual([]);
  });

  test('a swap leaves what was already done as it was', () => {
    const rows = begin([{ pattern: 'pull', variant: 'dumbbell-row', sets: [{ reps: 10, load: 10 }, { reps: 10, load: 15 }], minutes: 5, why: '', fact: 'overview', eased: null }]);
    const swapped = swapFrom(setAt(rows, { i: 0, s: 0 }, { done: true }), 0, 'towel-row', 'returning'), sum = summarize('Whole body', Array.isArray(swapped) ? swapped : (swapped as { work: typeof rows }).work, 60);
    expect(sum.items.map((i) => [i.variant, i.sets.length])).toEqual([['dumbbell-row', 1]]);
    expect(sum.pounds).toBe(200);
  });
});
