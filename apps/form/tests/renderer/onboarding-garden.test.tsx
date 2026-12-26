import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { OnboardingGarden } from '../../src/features/onboarding-garden/OnboardingGarden';
import {
  buildWeek, DEMO, gardenFor, GOALS, INITIAL, lookAhead, nextStep, planReason, questionNumber, stepReady, STEPS, toggleGoal, toggleKit,
  WHY, type Answers,
} from '../../src/features/onboarding-garden/model';
import { contrastRatio } from '../../src/features/shared/contrast';
import { palettes } from '../../src/features/onboarding-garden/tokens';

const answers = (patch: Partial<Answers>): Answers => ({ ...DEMO, care: [], worse: null, ...patch });
const names = (a: Answers, index = 0) => buildWeek(a)[index].moves.map((move) => move.name);

describe('garden onboarding rules', () => {
  test('covers the whole first run, and only branches for care', () => {
    expect(STEPS[0]).toBe('welcome');
    expect(STEPS[STEPS.length - 1]).toBe('save');
    expect(questionNumber('look')).toBe(1);
    expect(questionNumber('care-pause')).toBe(questionNumber('care'));
    expect(questionNumber('plan')).toBeNull();
    expect(nextStep('care', answers({}))).toBe('body');
    expect(nextStep('care', answers({ care: ['knees'] }))).toBe('care-check');
    expect(nextStep('care-check', answers({ care: ['knees'], worse: 'no' }))).toBe('body');
    expect(nextStep('care-check', answers({ care: ['knees'], worse: 'yes' }))).toBe('care-pause');
    expect(nextStep('care-check', answers({ care: ['knees'], worse: 'unsure' }))).toBe('care-pause');
  });

  test('every answer changes the garden', () => {
    const at = (patch: Partial<Answers>) => JSON.stringify(gardenFor({ ...INITIAL, ...patch }, 'plan'));
    const bare = at({});
    const changes: Partial<Answers>[] = [
      { goals: ['everyday'] }, { experience: 'new' }, { weekSeen: true }, { place: 'home' }, { place: 'gym' }, { kit: ['bands'] },
      { care: ['knees'] }, { age: '50s' }, { age: '70plus' }, { reminder: 'morning' }, { reminder: 'evening' },
    ];
    const seen = changes.map(at);
    expect(seen).not.toContain(bare);
    expect(new Set(seen).size).toBe(seen.length);
    expect(at({ weekSeen: true, minutes: 20 })).not.toBe(at({ weekSeen: true, minutes: 45 }));
    expect(new Set(GOALS.map((goal) => goal.flower)).size).toBe(GOALS.length);
  });

  test('plants up to three goals, and “Just me” excludes kit', () => {
    expect(toggleGoal(['everyday', 'joints', 'people'], 'muscle')).toEqual(['everyday', 'joints', 'muscle']);
    expect(toggleGoal(['everyday'], 'everyday')).toEqual([]);
    expect(toggleKit(['dumbbells', 'bench'], 'body')).toEqual(['body']);
    expect(toggleKit(['body'], 'bands')).toEqual(['bands']);
  });

  test('the plan follows days, minutes, kit, care and units', () => {
    const week = buildWeek(answers({}));
    expect(week.map((workout) => workout.day)).toEqual([0, 2, 4]);
    expect(week.map((workout) => workout.name)).toEqual(['Stand and push', 'Hinge and pull', 'Stand and push']);
    expect(buildWeek(answers({ minutes: 20 }))[0].moves).toHaveLength(4);
    expect(buildWeek(answers({ minutes: 45 }))[0].moves).toHaveLength(7);
    expect(names(answers({ care: ['knees'], worse: 'no', experience: 'new' }))[0]).toBe('Sit to stand');
    const bare = buildWeek(answers({ kit: ['body'], minutes: 45 })).flatMap((workout) => workout.moves.flatMap((move) => move.sets.map((set) => set.load)));
    expect(new Set(bare)).toEqual(new Set(['Bodyweight']));
    const pounds = buildWeek(answers({ unit: 'lb' })).flatMap((workout) => workout.moves.flatMap((move) => move.sets.map((set) => set.load)));
    expect(pounds.some((load) => load.endsWith('lb'))).toBe(true);
    expect(pounds.some((load) => load.endsWith('kg'))).toBe(false);
    expect(buildWeek(answers({ swaps: { push: 1 } }))[0].moves.find((move) => move.id === 'push')?.name).toBe('Standing press');
    expect(planReason(answers({}))).toContain('Monday, Wednesday and Friday');
  });

  test('pain that is worse or unclear rests every movement that loads the area; “not sure” is never treated as no', () => {
    for (const worse of ['yes', 'unsure'] as const) {
      const first = buildWeek(answers({ care: ['knees'], worse }))[0];
      expect(first.moves.map((move) => move.id)).not.toEqual(expect.arrayContaining(['squat']));
      expect(first.moves.map((move) => move.id)).not.toEqual(expect.arrayContaining(['march']));
      expect(first.resting.length).toBeGreaterThan(0);
    }
    const all = buildWeek(answers({ care: ['knees', 'back', 'hips', 'shoulders', 'neck', 'wrists', 'ankles', 'balance'], worse: 'yes' }))[0];
    expect(all.moves).toHaveLength(0);
  });

  test('says what is missing, and health statements carry the repository’s source', () => {
    expect(stepReady('goals', INITIAL)).toEqual({ ready: false, reason: 'Tap a seed to plant it.' });
    expect(stepReady('place', { ...INITIAL, place: 'gym' }).ready).toBe(true);
    expect(stepReady('place', { ...INITIAL, place: 'home' }).ready).toBe(false);
    for (const why of Object.values(WHY)) if (why.body.join(' ').includes('CDC')) expect(why.source?.url).toMatch(/^https:\/\/www\.cdc\.gov\//);
  });

  test('the look-ahead opens flowers week by week', () => {
    const open = ([0, 1, 2, 3, 4] as const).map((week) => lookAhead(DEMO, week).bloomed[0]);
    expect([...open].sort((a, b) => a - b)).toEqual(open);
    expect(lookAhead(DEMO, 4).bloomed[1]).toBe(0);
  });

  test('words stay readable on every ground they sit on', () => {
    for (const [look, least] of [['standard', 7], ['clear', 12]] as const) {
      const p = palettes[look];
      for (const sky of [...p.dawn, ...p.day]) expect(contrastRatio(p.ink, sky)).toBeGreaterThanOrEqual(least);
      for (const ground of [p.earth, p.earthDeep]) expect(contrastRatio(p.onEarth, ground)).toBeGreaterThanOrEqual(least);
      for (const seed of [p.seed, p.chosen, p.paper]) expect(contrastRatio(p.ink, seed)).toBeGreaterThanOrEqual(least);
      for (const button of [p.act, p.actPressed]) expect(contrastRatio(p.onAct, button)).toBeGreaterThanOrEqual(look === 'clear' ? 7 : 4.5);
      expect(contrastRatio(p.inkSoft, p.seed)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(p.onEarthSoft, p.earth)).toBeGreaterThanOrEqual(7);
    }
  });
});

const reactNative = require('react-native') as typeof import('react-native');

describe('garden onboarding flow', () => {
  beforeEach(() => {
    jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
  });

  test('walks from a bare plot to a planted goal, and back without losing it', async () => {
    await render(<OnboardingGarden />);
    await fireEvent.press(screen.getByTestId('garden-begin'));
    expect(screen.getByTestId('garden-step-look')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('garden-continue'));
    expect(screen.getByTestId('garden-continue').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('garden-goal-people'));
    expect(screen.getByText(/^Poppy, for long walks/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('garden-continue'));
    expect(screen.getByTestId('garden-step-experience')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('garden-back'));
    expect(screen.getByTestId('garden-goal-people').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('care can be skipped, and skipping clears a half-made choice', async () => {
    await render(<OnboardingGarden initialState="care" />);
    expect(screen.getByTestId('garden-care-knees').props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(screen.getByTestId('garden-skip'));
    expect(screen.getByTestId('garden-step-body')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('garden-back'));
    expect(screen.getByTestId('garden-care-knees').props.accessibilityState).toMatchObject({ checked: false });
  });

  test('worsening pain gets the clinician wording and the urgent care list', async () => {
    await render(<OnboardingGarden initialState="care-pause" />);
    expect(screen.getByText(/New, severe or worsening pain should be checked by a clinician before you train it\./)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('garden-urgent'));
    expect(screen.getByText(/Stop exercising and call 911/)).toBeTruthy();
  });

  test('the look can be switched on any screen without losing the place', async () => {
    await render(<OnboardingGarden initialState="week" />);
    await fireEvent.press(screen.getByTestId('garden-look'));
    expect(screen.getByLabelText('Switch to the standard look')).toBeTruthy();
    expect(screen.getByTestId('garden-step-week')).toBeTruthy();
  });

  test('opening the plan or the workout never starts anything', async () => {
    await render(<OnboardingGarden initialState="plan" />);
    await fireEvent.press(screen.getByTestId('garden-continue'));
    expect(screen.getByTestId('garden-step-first-workout')).toBeTruthy();
    expect(screen.getByText('Stand and push')).toBeTruthy();
    expect(screen.queryByTestId('garden-step-first-set')).toBeNull();
  });
});
