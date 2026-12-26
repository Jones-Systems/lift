import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { OnboardingWhy } from '../../src/features/onboarding-why/OnboardingWhy';
import { SOURCES, TOPICS } from '../../src/features/onboarding-why/facts';
import {
  buildPlan, nextPage, PAGE_IDS, pageReady, planReasons, QUESTIONS, SAMPLE_ANSWERS, setLabel, START_ANSWERS, toggleGear, toggleGoal, weekAdvice, type Answers,
} from '../../src/features/onboarding-why/model';

const answers = (patch: Partial<Answers>): Answers => ({ ...SAMPLE_ANSWERS, areas: [], worsening: null, ...patch });

describe('the facts in the book', () => {
  test('every health statement names a source, and nothing else borrows one', () => {
    for (const topic of Object.values(TOPICS)) {
      for (const card of topic.cards) {
        if (card.kind === 'guidance') {
          expect(card.sources?.length).toBeGreaterThan(0);
          for (const id of card.sources ?? []) expect(SOURCES[id].url).toMatch(/^https:\/\//);
        } else expect(card.sources).toBeUndefined();
      }
    }
  });
});

describe('the first plan', () => {
  test('goals lead, time sets the count and the four basics always fit', () => {
    const plan = buildPlan(answers({ goals: ['stairs'], minutes: 20 }));
    expect(plan.moves).toHaveLength(4);
    expect(plan.moves[0].id).toBe('step');
    expect(plan.moves[0].why).toContain('You chose stairs');
    expect(buildPlan(answers({ minutes: 45 })).moves).toHaveLength(7);
    expect(buildPlan(answers({ goals: ['steady'], minutes: 45 })).moves.map((move) => move.id)).toEqual(expect.arrayContaining(['sit', 'hinge', 'push', 'row']));
  });

  test('says bodyweight when there is no weight, and starts from what is comfortable when there is', () => {
    const none = buildPlan(answers({ gear: ['body'] }));
    expect(none.moves.flatMap((move) => move.sets).every((set) => set.kg === null)).toBe(true);
    expect(setLabel(none.moves[0].sets[0])).toMatch(/bodyweight$/);
    const kg = buildPlan(answers({ lift: 'suitcase', gear: ['dumbbells'] })).moves.flatMap((move) => move.sets).find((set) => set.kg !== null)?.kg;
    expect(kg).toBe(8);
  });

  test('an area softens its movements, and new or worsening pain leaves them out and holds the start', () => {
    const softer = buildPlan(answers({ areas: ['knee'], worsening: 'no', minutes: 45 }));
    expect(softer.onHold).toBe(false);
    expect(softer.moves.find((move) => move.id === 'step')?.softened).toBeTruthy();
    for (const worsening of ['yes', 'unsure'] as const) {
      const held = buildPlan(answers({ areas: ['knee'], worsening, minutes: 45 }));
      expect(held.onHold).toBe(true);
      expect(held.moves.map((move) => move.id)).not.toEqual(expect.arrayContaining(['step']));
      expect(held.leftOut.length).toBeGreaterThan(0);
      expect(nextPage('check', answers({ areas: ['knee'], worsening }))).toBe('pause');
    }
  });

  test('every reason comes from an answer', () => {
    const a = answers({ goals: ['bags', 'chair'], areas: ['shoulder'], worsening: 'no' });
    const text = planReasons(a, buildPlan(a)).map((reason) => reason.text).join(' ');
    expect(text).toContain('Shopping and getting up easily come first');
    expect(text).toContain('shoulder');
    expect(text).toContain('30 minutes holds 5 movements');
  });
});

describe('answers', () => {
  test('goals stop at three, and “Just my body” clears the weights', () => {
    expect(toggleGoal(['stairs', 'bags', 'chair'], 'steady')).toEqual(['stairs', 'bags', 'chair']);
    expect(toggleGear(['dumbbells', 'bands'], 'body')).toEqual(['body']);
    expect(toggleGear(['body'], 'bands')).toEqual(['bands']);
  });
  test('a page says what is missing, and the sensitive ones can be passed', () => {
    expect(pageReady('goal', START_ANSWERS).ready).toBe(false);
    expect(pageReady('you', START_ANSWERS).ready).toBe(true);
    expect(weekAdvice(['mon', 'tue'])).toContain('back to back');
    expect(QUESTIONS).toHaveLength(8);
    expect(PAGE_IDS[PAGE_IDS.length - 1]).toBe('first');
  });
});

const reactNative = require('react-native') as typeof import('react-native');
const tap = (id: string) => fireEvent.press(screen.getByTestId(id));

describe('the book', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
  });

  test('runs from the cover to the plan, keeps answers on the way back, and never starts by itself', async () => {
    await render(<OnboardingWhy />);
    expect(screen.getByTestId('why-wordmark')).toHaveTextContent('form');
    await tap('why-continue');
    expect(screen.getByTestId('why-continue')).toBeDisabled();
    await tap('why-goal-chair');
    await tap('why-continue');
    await tap('why-experience-new');
    await tap('why-back');
    expect(screen.getByTestId('why-goal-chair')).toBeChecked();
    await tap('why-continue');
    expect(screen.getByTestId('why-experience-new')).toBeChecked();
    await tap('why-continue');
    await tap('why-skip');
    await tap('why-place-home'); await tap('why-gear-body');
    await tap('why-continue');
    await tap('why-day-mon'); await tap('why-day-thu');
    await tap('why-continue');
    await tap('why-time-20');
    await tap('why-continue');
    await tap('why-skip');
    expect(screen.getByTestId('why-page-look')).toBeTruthy();
    await tap('why-continue');
    expect(screen.getByTestId('why-page-plan')).toBeTruthy();
    expect(screen.getByTestId('why-plan-reasons')).toHaveTextContent(/Getting up easily comes first/);
    await tap('why-continue');
    await tap('why-later');
    expect(screen.queryByTestId('why-confirm')).toBeNull();
    await tap('why-open-workout');
    expect(screen.getByTestId('why-confirm')).toHaveTextContent(/Getting up strength/);
    expect(screen.getByTestId('why-confirm')).toHaveTextContent(/bodyweight/);
  });

  test('the question mark opens a labelled explanation with its source, and closes again', async () => {
    await render(<OnboardingWhy initialPage="week" />);
    await tap('why-open');
    expect(screen.getByTestId('why-flap')).toHaveTextContent(/What the guidance says/);
    expect(screen.getByTestId('why-source-nhlbi')).toBeTruthy();
    await tap('why-next');
    expect(screen.getByTestId('why-flap')).toHaveTextContent(/How form plans/);
    await tap('why-done');
    expect(screen.queryByTestId('why-flap')).toBeNull();
  });

  test('worsening pain shows the pause page and removes the start', async () => {
    await render(<OnboardingWhy initialPage="check" />);
    await tap('why-check-yes');
    await tap('why-continue');
    expect(screen.getByTestId('why-pause-text')).toHaveTextContent(/checked by a clinician before you train it/);
    for (const id of ['why-continue', 'why-continue', 'why-continue', 'why-later']) await tap(id);
    expect(screen.getByTestId('why-page-first')).toBeTruthy();
    expect(screen.queryByTestId('why-open-workout')).toBeNull();
  });

  test('a swap on the plan is what the first workout lists', async () => {
    await render(<OnboardingWhy initialPage="plan" />);
    await tap('why-move-step');
    await tap('why-swap-step');
    await tap('why-swap-step-1');
    await tap('why-continue'); await tap('why-later'); await tap('why-open-workout');
    expect(screen.getByTestId('why-confirm')).toHaveTextContent(/Sit to stand/);
    expect(screen.getByTestId('why-confirm')).not.toHaveTextContent(/Step-up on the bottom stair/);
  });

  test('saving what needs care is a separate choice, off until it is chosen', async () => {
    await render(<OnboardingWhy initialPage="save" />);
    expect(screen.getByTestId('why-consent')).not.toBeChecked();
  });

  test('the easier look can be turned on from any page', async () => {
    await render(<OnboardingWhy initialPage="look" />);
    await tap('why-look-easy');
    expect(screen.getByTestId('why-look')).toBeChecked();
  });
});
