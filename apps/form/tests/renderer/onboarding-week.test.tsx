import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { SCREEN_NAMES, NOTES } from '../../src/features/onboarding-week/copy';
import {
  EMPTY, firstSession, gentleChanges, MOVES, moveDay, nextStep, planFor, QUESTIONS, readiness, reasonsFor, SAMPLE, sampleFor, STEPS, takenOut, tasteFor,
  toggleGoal, toggleKit, warmUpFor, weekWord, type Answers, type AreaId, type GoalId, type KitId, type StartId,
} from '../../src/features/onboarding-week/model';
import { OnboardingWeek } from '../../src/features/onboarding-week/OnboardingWeek';
import { clear, silks, standard } from '../../src/features/onboarding-week/weektokens';

// The library's own test stand-in has no frame loop, so the week's motion is not exercised here; it is judged in a browser.
jest.mock('react-native-reanimated', () => ({ ...jest.requireActual<object>('react-native-reanimated/mock'), useFrameCallback: () => ({ setActive: () => undefined, isActive: false, callbackId: 0 }) }));

const answers = (patch: Partial<Answers>): Answers => ({ ...SAMPLE, ...patch });
const GOAL_IDS: GoalId[] = ['everyday', 'joints', 'people', 'muscle', 'comeback'];
const AREA_IDS: AreaId[] = ['knees', 'back', 'shoulders', 'wrists', 'hips', 'balance'];
const KITS: KitId[][] = [['body'], ['chair', 'body'], ['dumbbells'], ['bands'], ['kettlebell'], ['gym'], ['dumbbells', 'bands', 'kettlebell', 'chair']];

describe('the week that answers build', () => {
  test('asks seven questions, one for each day, and asks for an account only after the plan', () => {
    expect(QUESTIONS).toHaveLength(7);
    expect(STEPS[0]).toBe('welcome');
    expect(STEPS.indexOf('save')).toBeGreaterThan(STEPS.indexOf('plan'));
    expect(STEPS.every((step) => SCREEN_NAMES[step].length > 0)).toBe(true);
  });

  test('every mix of answers gives full sessions of different movements that fit the equipment, each with a swap', () => {
    for (const goal of GOAL_IDS) for (const kit of KITS) for (const start of ['new', 'returning', 'regular'] as StartId[]) {
      const week = planFor(answers({ goals: [goal], kit, start, areas: [], check: null }));
      for (const [day, count] of [[0, 5], [2, 5], [5, 7]] as const) {
        const moves = week[day]!.moves;
        expect(moves).toHaveLength(count);
        expect(new Set(moves.map((m) => m.move.id)).size).toBe(count);
        for (const { move, options, sets } of moves) {
          expect(move.needs.length === 0 || move.needs.some((need) => kit.includes(need))).toBe(true);
          expect(options.length).toBeGreaterThan(1);
          expect(sets.length).toBeGreaterThanOrEqual(2);
          if (move.load === 'bodyweight') expect(sets.every((set) => set.load === 'Bodyweight')).toBe(true);
        }
      }
      expect(week[1]).toBeNull();
    }
  });

  test('an area waiting to be checked is never loaded, in the plan, its swaps or the taste', () => {
    for (const area of AREA_IDS) for (const check of ['yes', 'unsure', 'skipped'] as const) for (const kit of KITS) {
      const a = answers({ areas: [area], check, kit });
      const offered = planFor(a).flatMap((session) => session?.moves ?? []).flatMap((m) => [m.move, ...m.options]);
      expect(offered.length).toBeGreaterThan(0);
      expect(offered.filter((move) => move.asks.includes(area))).toEqual([]);
      expect(tasteFor(a)).toBeNull();
    }
    expect(nextStep('gentle', answers({ areas: ['knees'] }))).toBe('gentle-check');
    expect(nextStep('gentle-check', answers({ check: 'unsure' }))).toBe('gentle-pause');
    expect(nextStep('gentle-check', answers({ check: 'no' }))).toBe('you');
    expect(nextStep('gentle', answers({ areas: [] }))).toBe('you');
  });

  test('when nothing suits an area waiting to be checked, the days are kept and nothing is suggested', () => {
    const all = answers({ areas: AREA_IDS, check: 'unsure', kit: ['body'] });
    expect(planFor(all).every((session) => session === null)).toBe(true);
    expect(nextStep('plan', all)).toBe('nudge');
    expect(reasonsFor(all)[0].so).toBe('We’ll build it around this once you’ve been seen.');
    expect(takenOut(answers({ check: 'yes' }))).toContain('Squat with a weight');
  });

  test('sore areas come first in the order too: nothing that still asks more of them opens a session', () => {
    for (const goal of GOAL_IDS) for (const session of planFor(answers({ goals: [goal], areas: ['knees'], check: 'no' }))) {
      if (session) expect(session.moves[0].move.asks.includes('knees') && !session.moves[0].move.kind.includes('knees')).toBe(false);
    }
    const names = planFor(answers({ goals: ['everyday'], areas: ['knees'], check: 'no' }))[0]!.moves.map((m) => m.move.name);
    expect(names).not.toContain('Step-up');
  });

  test('the goal reason only names what is really there', () => {
    const goals = (a: Answers) => reasonsFor(a)[0].so;
    expect(goals(answers({ goals: ['everyday'], areas: [], check: null }))).toBe('So getting up and down and stepping come early.');
    expect(goals(answers({ goals: ['everyday'], areas: ['knees'], check: 'yes' }))).toBe('So we’ll bring in getting up and down and stepping when your knees is ready.'.replace('knees is', 'knees are'));
    expect(goals(answers({ goals: ['people'], kit: ['body'], place: 'outside', areas: [], check: null }))).toBe('So marching comes early.');
    expect(goals(answers({ goals: ['muscle'], start: 'new' }))).toMatch(/starts with two sets/);
  });

  test('going easy on knees trades the squat for a kinder one and says so', () => {
    expect(gentleChanges(answers({ areas: ['knees'], check: null }))).toContainEqual({ from: 'Squat with a weight', to: 'Stand up from a chair' });
    const [first] = planFor(answers({}))[0]!.moves;
    expect(first).toMatchObject({ changed: true, why: 'Instead of the squat with a weight, to go easy on your knees.' });
  });

  test('a chosen swap stays, and never puts the same movement in twice', () => {
    for (const { slot, options } of planFor(SAMPLE)[5]!.moves) for (const option of options) {
      const moves = planFor(answers({ swaps: { [slot]: option.id } }))[5]!.moves;
      expect(new Set(moves.map((m) => m.move.id)).size).toBe(moves.length);
      expect(moves.find((m) => m.slot === slot)!.move.id).toBe(option.id);
    }
  });

  test('the reasons say what the plan really does', () => {
    const so = (a: Answers, step: string) => reasonsFor(a).find((reason) => reason.step === step)!.so;
    const setsOf = (a: Answers) => planFor(a)[0]!.moves.map((m) => m.sets.length);
    expect(so(answers({ start: 'new' }), 'start')).toMatch(/two easy sets/);
    expect(setsOf(answers({ start: 'new' })).every((n) => n === 2)).toBe(true);
    expect(so(answers({ start: 'regular' }), 'start')).toMatch(/first two movements of each session get an extra set/);
    expect(setsOf(answers({ start: 'regular' }))).toEqual([4, 4, 3, 3, 3]);
    const back = answers({ goals: ['comeback'] });
    expect(so(back, 'goals')).toMatch(/repeats the same movements/);
    expect(planFor(back)[2]!.moves.map((m) => m.move.id)).toEqual(planFor(back)[0]!.moves.map((m) => m.move.id));
    expect(so(SAMPLE, 'you')).toContain(`${warmUpFor(SAMPLE)} minutes`);
    expect(so(answers({ sessions: [30, 0, 30, 0, 30, 0, 0] }), 'week')).toBe('So 4 days are left to recover.');
  });

  test('sessions trade places when moved, and the next one counts from today', () => {
    expect(moveDay([30, 0, 45, 0, 0, 0, 0], 0, 2)).toEqual([45, 0, 30, 0, 0, 0, 0]);
    expect(moveDay([30, 0, 0, 0, 0, 0, 0], 0, 7)).toEqual([30, 0, 0, 0, 0, 0, 0]);
    expect(firstSession([30, 0, 30, 0, 0, 0, 0], 3)).toBe(0);
    expect(firstSession([30, 0, 30, 0, 0, 0, 0], 2)).toBe(2);
    expect(weekWord([30, 30, 0, 0, 0, 0, 0])).toMatch(/^Monday and Tuesday are back to back/);
  });

  test('choices keep to their limits and unanswered never counts as answered', () => {
    const three: GoalId[] = ['everyday', 'people', 'joints'];
    expect(toggleGoal(three, 'muscle')).toEqual(three);
    expect(toggleKit(['chair', 'dumbbells'], 'body')).toEqual(['chair', 'body']);
    expect(toggleKit(['body'], 'bands')).toEqual(['bands']);
    for (const step of ['goals', 'week', 'start', 'place', 'gentle', 'gentle-check', 'nudge'] as const) expect(readiness(step, EMPTY).ready).toBe(false);
    expect(sampleFor('gentle-check').check).toBeNull();
  });

  test('health statements name their sources', () => {
    expect(NOTES.movement.sources.length).toBeGreaterThanOrEqual(3);
    for (const note of Object.values(NOTES)) if (/\d+ in \d+|%|guideline/.test(note.body.join(' '))) expect('sources' in note).toBe(true);
    expect(MOVES.every((move) => move.cues.length === 2)).toBe(true);
  });
});

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

describe('text contrast', () => {
  test.each(['standard', 'clear'] as const)('%s look keeps text at 4.5 to 1 or better', (look) => {
    const p = look === 'clear' ? clear : standard;
    const pairs: [string, string][] = [
      [p.ink, p.page], [p.soft, p.page], [p.soft, p.quiet], [p.action, p.page], [p.action, p.quiet], [p.action, p.quietPressed], [p.onAction, p.action], [p.careInk, p.care],
      ...[p.skyTop, p.skyMid, p.skyLow].flatMap((sky): [string, string][] => [[p.ink, sky], [p.action, sky], [p.soft, sky]]),
      ...Object.values(silks).flatMap((s): [string, string][] => [[p.ink, s.light], [p.ink, s.pale]]),
    ];
    for (const [text, ground] of pairs) expect(contrast(text, ground)).toBeGreaterThanOrEqual(4.5);
  });
});

// The renderer's mocked window reports a 2x font scale; the flow runs at a standard phone size and text scale here.
const reactNative = require('react-native') as typeof import('react-native');
// Each press is a deliberate one: the flow ignores a second press that lands right after a page change.
let clock = Date.now();
const press = async (id: string) => { clock += 1000; jest.spyOn(Date, 'now').mockReturnValue(clock); await fireEvent.press(screen.getByTestId(id)); };

describe('the first run', () => {
  beforeEach(() => { jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 }); });

  test('goes from welcome to the finished week, with every choice made on the way', async () => {
    await render(<OnboardingWeek today={1} />);
    await press('week-next');
    expect(screen.getByTestId('week-next').props.accessibilityState).toMatchObject({ disabled: true });
    await press('week-goal-everyday'); await press('week-next');
    await press('week-day-0'); await press('week-day-3');
    expect(screen.getByText('2 sessions, 60 minutes a week')).toBeTruthy();
    await press('week-longer');
    expect(screen.getByText('2 sessions, 75 minutes a week')).toBeTruthy();
    await press('week-later');
    expect(within(screen.getByTestId('week-tuner')).getByText('Friday, 45 minutes')).toBeTruthy();
    await press('week-next'); await press('week-start-new'); await press('week-next');
    await press('week-place-home'); await press('week-next');
    await press('week-area-knees'); await press('week-next');
    await press('week-check-no'); await press('week-next');
    await press('week-skip');
    await press('week-next');
    expect(screen.getByText('The week you built')).toBeTruthy();
    expect(screen.getByText('Friday: hips, reach and legs')).toBeTruthy();
  });

  test('Back keeps what was answered', async () => {
    await render(<OnboardingWeek initialStep="start" today={1} />);
    await press('week-start-returning'); await press('week-next'); await press('week-back');
    expect(screen.getByTestId('week-start-returning').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('skipping the safety check keeps the area and leaves out what loads it', async () => {
    await render(<OnboardingWeek initialStep="gentle" today={1} />);
    await press('week-area-knees'); await press('week-next'); await press('week-skip');
    await press('week-next'); await press('week-next');
    expect(screen.getByText('Easy on your knees')).toBeTruthy();
    expect(screen.getByText('You skipped the check, so nothing here loads your knees for now.')).toBeTruthy();
    expect(screen.queryByText('Squat with a weight')).toBeNull();
  });

  test('taking a session away has its own button, and an empty week offers the suggestion again', async () => {
    await render(<OnboardingWeek initialStep="week" today={1} />);
    await press('week-day-0'); await press('week-day-0');
    expect(screen.getByText('1 session, 30 minutes a week')).toBeTruthy();
    await press('week-remove');
    expect(screen.getByText('No sessions yet')).toBeTruthy();
    await press('week-suggest');
    expect(screen.getByText('3 sessions, 90 minutes a week')).toBeTruthy();
  });

  test('signing in opens its own page and leaves the first run where it was', async () => {
    await render(<OnboardingWeek today={1} />);
    await press('week-sign-in');
    expect(screen.getByText('Welcome back')).toBeTruthy();
    await press('week-sign-in-sheet-close');
    expect(screen.queryByText('Welcome back')).toBeNull();
    expect(screen.getByTestId('week-next')).toBeTruthy();
  });

  test('changing an answer from the finished week leads straight back to it', async () => {
    await render(<OnboardingWeek initialStep="plan" today={1} />);
    await press('week-reason-goals');
    expect(screen.getByText('Save this change')).toBeTruthy();
    await press('week-next');
    expect(screen.getByText('The week you built')).toBeTruthy();
  });

  test('leaving a change half way keeps the week as it was', async () => {
    await render(<OnboardingWeek initialStep="plan" today={1} />);
    await press('week-reason-week');
    for (const day of [0, 2, 5]) { await press(`week-day-${day}`); await press('week-remove'); }
    expect(screen.getByText('No sessions yet')).toBeTruthy();
    await press('week-back');
    expect(screen.getByText('The week you built')).toBeTruthy();
    expect(screen.getByText('Monday, Wednesday and Saturday')).toBeTruthy();
  });

  test('changing the sore areas offers no way to lose them by accident and asks the check again', async () => {
    await render(<OnboardingWeek initialStep="plan" today={1} />);
    await press('week-reason-gentle');
    expect(screen.queryByTestId('week-skip')).toBeNull();
    expect(screen.getByText('Continue')).toBeTruthy();
    await press('week-next');
    expect(screen.getByText('Save this change')).toBeTruthy();
    await press('week-next');
    expect(screen.getByText('Easy on your knees')).toBeTruthy();
  });

  test('a second press straight after a page change is ignored', async () => {
    await render(<OnboardingWeek initialStep="you" today={1} />);
    await press('week-next');
    await fireEvent.press(screen.getByTestId('week-next'));
    expect(screen.getByText('How should it look?')).toBeTruthy();
  });

  test('starting over asks first', async () => {
    await render(<OnboardingWeek initialStep="done" today={1} />);
    await press('week-restart'); await press('week-restart-no');
    expect(screen.getByText('Your week starts Wednesday')).toBeTruthy();
    await press('week-restart'); await press('week-restart-yes');
    expect(screen.getByText('Plan my week')).toBeTruthy();
  });

  test('a movement opens with its cues and every set, and can be swapped', async () => {
    await render(<OnboardingWeek initialStep="plan" today={2} />);
    await press('week-day-0'); await press('week-move-A-sit');
    const sheet = within(screen.getByTestId('week-move-sheet'));
    expect(sheet.getAllByText('Bodyweight')).toHaveLength(3);
    await press('week-swap'); await press('week-swap-goblet-squat');
    expect(sheet.getByText('You chose this one.', { exact: false })).toBeTruthy();
  });

  test('the first workout is named and listed, and nothing starts by itself', async () => {
    await render(<OnboardingWeek initialStep="done" today={5} />);
    expect(screen.queryByTestId('week-first-sheet')).toBeNull();
    await press('week-open-first');
    const sheet = within(screen.getByTestId('week-first-sheet'));
    expect(sheet.getByText('Saturday: legs, push and pull')).toBeTruthy();
    expect(sheet.getByText('Stand up from a chair')).toBeTruthy();
    expect(sheet.queryByText(/nothing has started/)).toBeNull();
    await press('week-start-workout');
    expect(sheet.getByText(/nothing has started/)).toBeTruthy();
  });

  test('the easier look can be switched on from any screen', async () => {
    await render(<OnboardingWeek today={1} />);
    await press('week-aa');
    expect(screen.getByTestId('week-aa').props.accessibilityState).toMatchObject({ checked: true });
  });
});
