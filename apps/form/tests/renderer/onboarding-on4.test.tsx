import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { bandsFor } from '../../src/features/onboarding-on4/bandShapes';
import {
  after, AREAS, beatAt, DEMO_ANSWERS, GOALS, MINUTE_REPS, MINUTE_SECONDS, minuteScript, repsAt, START_ANSWERS, STEPS, toggleGoal,
  type Answers, type Area, type Minutes, type Start, type Feel,
} from '../../src/features/onboarding-on4/model';
import { OnboardingOn4 } from '../../src/features/onboarding-on4/OnboardingOn4';
import { hasWeights, makePlan, restFor } from '../../src/features/onboarding-on4/plan';
import { CLIPS, joint, poseAt } from '../../src/features/onboarding-on4/poses';
import { MotionProvider } from '../../src/features/shared/motionProvider';

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const open = (step?: string) => render(<MotionProvider reduceMotion><OnboardingOn4 initialStep={step} /></MotionProvider>);

describe('the minute', () => {
  test('is sixty seconds of back-to-back cues with an easier, seated version of the same length', () => {
    for (const move of ['stand', 'reach'] as const) {
      const script = minuteScript(move);
      let clock = 0;
      for (const beat of script) { expect(beat.at).toBe(clock); clock += beat.length; expect(beat.travel).toBeLessThanOrEqual(beat.length); }
      expect(clock).toBe(MINUTE_SECONDS);
    }
    expect(beatAt(minuteScript('stand'), 0).cue).toBe('Sit tall');
  });

  test('counts only repetitions that were really finished', () => {
    expect(repsAt(0)).toBe(0);
    expect(repsAt(12)).toBe(0);
    expect(repsAt(16)).toBe(1);
    expect(repsAt(MINUTE_SECONDS)).toBe(MINUTE_REPS);
  });
});

describe('the figure', () => {
  test('limbs keep their length and both seated movements share a starting pose, so switching is seamless', () => {
    expect(CLIPS.stand.start).toEqual(CLIPS.reach.start);
    const [kx, ky, fx, fy] = joint(0, 0, 40, 90, 62, 62, -1);
    expect(Math.hypot(kx, ky)).toBeCloseTo(62, 1);
    expect(Math.hypot(fx - kx, fy - ky)).toBeCloseTo(62, 1);
    for (const clip of Object.values(CLIPS)) {
      expect(poseAt(clip, 0)).toEqual([...clip.start]);
      poseAt(clip, 1).forEach((v, i) => expect(v).toBeCloseTo(clip.end[i], 5));
    }
  });
});

describe('answers', () => {
  test('every answer visibly changes the stripe or the plan', () => {
    const base = DEMO_ANSWERS;
    const shape = (step: Parameters<typeof bandsFor>[0], a: Answers) => JSON.stringify(bandsFor(step, a));
    expect(shape('want', { ...base, goals: ['joints'] })).not.toBe(shape('want', base));
    expect(new Set((['new', 'returning', 'regular'] as Start[]).map((start) => shape('before', { ...base, start }))).size).toBe(3);
    expect(shape('week', { ...base, days: ['tue'] })).not.toBe(shape('week', base));
    expect(new Set(([10, 20, 30, 45] as Minutes[]).map((minutes) => shape('week', { ...base, minutes }))).size).toBe(4);
    const plan = (patch: Partial<Answers>) => JSON.stringify(makePlan({ ...base, ...patch }));
    expect(new Set((['easy', 'right', 'hard'] as Feel[]).map((feel) => plan({ feel }))).size).toBe(3);
    expect(new Set(GOALS.map((g) => plan({ goals: [g.id] }))).size).toBe(GOALS.length);
    expect(plan({ kit: [] })).not.toBe(plan({}));
    expect(restFor({ ...base, age: 70 })).toBeGreaterThan(restFor({ ...base, age: 30 }));
  });

  test('keeps at most three goals', () => {
    let goals: Answers['goals'] = [];
    for (const g of GOALS) goals = toggleGoal(goals, g.id);
    expect(goals).toHaveLength(3);
  });

  test('the safety check appears only for a named area, and an unresolved one is left out of the plan', () => {
    expect(after('care', START_ANSWERS)).toBe('body');
    const sore = { ...DEMO_ANSWERS, care: ['knees'] as Area[] };
    expect(after('care', sore)).toBe('care-check');
    expect(after('care-check', { ...sore, worsening: 'no' })).toBe('body');
    for (const worsening of ['yes', 'unsure'] as const) {
      const held = { ...sore, worsening };
      expect(after('care-check', held)).toBe('care-pause');
      expect(makePlan(held).moves.map((m) => m.id)).not.toContain('stand');
      expect(makePlan(held).leftOut).toBe('knees');
    }
  });

  test('always gives a usable plan, says bodyweight without weights, and never repeats a movement', () => {
    const kits: Answers['kit'][] = [[], ['chair'], ['dumbbells'], ['bands'], ['kettlebell', 'machines']];
    for (const kit of kits) for (const minutes of [10, 20, 30, 45] as Minutes[]) for (const start of ['new', 'returning', 'regular'] as Start[]) {
      for (const care of [[], ...AREAS.map((x) => [x.id]), AREAS.map((x) => x.id)] as Area[][]) for (const feel of ['easy', 'hard', null] as (Feel | null)[]) {
        const answers: Answers = { ...DEMO_ANSWERS, kit, minutes, start, care, feel, worsening: care.length ? 'no' : null };
        const plan = makePlan(answers);
        expect(plan.moves.length).toBeGreaterThanOrEqual(3);
        expect(new Set(plan.moves.map((m) => m.name)).size).toBe(plan.moves.length);
        for (const move of plan.moves) for (const set of move.sets) {
          expect(Number.parseInt(set.reps, 10)).toBeGreaterThan(0);
          if (!hasWeights(answers) && !kit.includes('bands')) expect(set.load).toBe('bodyweight');
        }
      }
    }
  });
});

describe('the flow', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  test('asks before moving, offers the easier choice, and can be skipped straight to the questions', async () => {
    await open();
    expect(screen.getByTestId('on4-ready')).toBeTruthy();
    await press('on4-move-reach');
    expect(screen.getByTestId('on4-move-reach').props.accessibilityState).toMatchObject({ checked: true });
    await act(async () => { jest.advanceTimersByTime(120_000); });
    expect(screen.getByTestId('on4-hello')).toBeTruthy();
    await press('on4-skip-minute');
    expect(screen.getByTestId('on4-want')).toBeTruthy();
  });

  test('the minute can pause, get easier, or end early with an honest count', async () => {
    await open('minute');
    await act(async () => { jest.advanceTimersByTime(17_000); });
    await press('on4-pause');
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(screen.getByTestId('on4-minute')).toBeTruthy();
    expect(screen.getByTestId('on4-unwell')).toBeTruthy();
    await press('on4-resume');
    await press('on4-make-easier');
    await press('on4-enough');
    expect(screen.getByTestId('on4-done')).toBeTruthy();
    await press('on4-feel-right');
    expect(screen.getByTestId('on4-want')).toBeTruthy();
  });

  test('changing an answer or trying the minute from the plan leads back to the plan', async () => {
    await open('plan');
    await press('on4-plan-days');
    expect(screen.getByTestId('on4-week')).toBeTruthy();
    await press('on4-day-sat');
    await press('on4-next');
    expect(screen.getByTestId('on4-plan')).toBeTruthy();
    expect(after('hello', { ...DEMO_ANSWERS, minute: 'skipped' })).toBe('plan');
    expect(after('hello', { ...START_ANSWERS, minute: 'skipped' })).toBe('want');
  });

  test('going back keeps answers', async () => {
    await open();
    await press('on4-skip-minute');
    expect(screen.getByTestId('on4-note')).toBeTruthy();
    await press('on4-goal-joints');
    await press('on4-next');
    await press('on4-start-new');
    await press('on4-next');
    await press('on4-back');
    expect(screen.getByTestId('on4-start-new').props.accessibilityState).toMatchObject({ checked: true });
    await press('on4-back');
    expect(screen.getByTestId('on4-goal-joints').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('sensitive questions can be skipped', async () => {
    await open('care');
    await press('on4-skip');
    expect(screen.getByTestId('on4-body')).toBeTruthy();
    await press('on4-skip');
    expect(screen.getByTestId('on4-look')).toBeTruthy();
  });

  test('the first workout is named, listed and confirmed before anything starts', async () => {
    await open('first');
    expect(screen.queryByTestId('on4-start-first')).toBeNull();
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(screen.queryByTestId('on4-start-first')).toBeNull();
    await press('on4-open-first');
    expect(screen.getByTestId('on4-confirm')).toBeTruthy();
    expect(screen.getByTestId('on4-start-first')).toBeTruthy();
    await press('on4-not-yet');
    expect(screen.queryByTestId('on4-start-first')).toBeNull();
  });

  test.each(STEPS.map((s) => [s]))('opens %s directly', async (step) => {
    await open(step);
    expect(screen.getByTestId(`on4-${step}`)).toBeTruthy();
  });
});
