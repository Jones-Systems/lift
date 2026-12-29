import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { parseRoute, routeQuery } from '../../src/GalleryShell';
import {
  after, AGE_REPLY, AREAS, before, buildPlan, CHECK_REPLY, EMPTY, EXPERIENCE_REPLY, GOAL_REPLY, HEART_REPLY, KIT, kitForPlace, LIFE, missing, NO_EDITS, QUESTIONS,
  SAMPLE, STEPS, toggleKit, traces, daysReply, minutesReply, gapBefore, stepDays, nextDay, feltText, learn, stillFits, type Age, type Answers, type Experience, type Kit, type Minutes, type Step,
} from '../../src/features/onboarding-questions/model';
import { OnboardingQuestions } from '../../src/features/onboarding-questions/OnboardingQuestions';
import { SOURCE_LIST } from '../../src/features/onboarding-questions/sources';

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('../../src/features/shared/motionProvider', () => ({ useReduceMotion: () => true }));

const kits: Kit[][] = [['none'], ['dumbbells'], ['kettlebell'], ['bands'], ['barbell'], ['machines'], ['dumbbells', 'machines', 'barbell']];

describe('a few good questions: rules', () => {
  test('a movement that loads a new or worsening area is never in the plan, and nothing appears twice', () => {
    for (const kit of kits) for (const minutes of [20, 30, 45] as Minutes[]) for (const age of ['under50', '65s'] as Age[]) for (const experience of ['new', 'regular'] as Experience[]) {
      for (const area of AREAS) for (const worsening of ['yes', 'unsure', 'no'] as const) {
        const a: Answers = { ...SAMPLE, kit, minutes, age, experience, areas: [area.id], worsening };
        const plan = buildPlan(a);
        const ids = plan.moves.map((m) => m.move.id);
        expect(new Set(ids).size).toBe(ids.length);
        if (worsening === 'no') continue;
        for (const m of plan.moves) for (const option of [m.move, ...m.swaps]) expect(option.loads).not.toContain(area.id);
      }
    }
  });

  test('swaps and removals change only their own part and can be put back', () => {
    const plan = buildPlan(SAMPLE);
    const row = plan.moves.find((m) => m.slot === 'pull')!;
    const swapped = buildPlan(SAMPLE, { swap: { pull: row.swaps[0].id }, removed: [] });
    expect(swapped.moves.find((m) => m.slot === 'pull')?.move.id).toBe(row.swaps[0].id);
    expect(swapped.moves.filter((m) => m.slot !== 'pull')).toEqual(plan.moves.filter((m) => m.slot !== 'pull'));
    expect(buildPlan(SAMPLE, { swap: {}, removed: ['pull'] }).moves).toHaveLength(plan.moves.length - 1);
    expect(buildPlan(SAMPLE, NO_EDITS)).toEqual(plan);
  });

  test('a plan is never emptied by removals, and never offered for a sore area that nobody has named', () => {
    const removed = buildPlan({ ...SAMPLE, minutes: 20 }, { swap: {}, removed: ['legs', 'hinge', 'push', 'pull'] });
    expect(removed.moves.length).toBeGreaterThanOrEqual(2);
    expect(buildPlan({ ...SAMPLE, areas: ['other'], worsening: 'yes' }).wait).toBe(true);
    expect(buildPlan({ ...SAMPLE, areas: ['other'], worsening: 'no' }).wait).toBe(false);
    for (const x of AREAS) for (const y of AREAS) for (const z of AREAS) {
      const plan = buildPlan({ ...SAMPLE, minutes: 20, age: '65s', areas: [...new Set([x.id, y.id, z.id])], worsening: 'yes' });
      if (!plan.moves.length) expect(plan.wait).toBe(true);
    }
  });

  test('an unanswered “getting worse” question counts as a yes and stops the way to the plan', () => {
    const open: Answers = { ...SAMPLE, worsening: null };
    expect(gapBefore('plan', open)).toBe('check');
    expect(gapBefore('plan', SAMPLE)).toBeNull();
    expect(gapBefore('plan', { ...SAMPLE, areas: [], areasSkipped: true })).toBeNull();
    for (const m of buildPlan(open).moves) expect(m.move.loads).not.toContain('knee');
  });

  test('every movement has another to swap to, whatever the equipment', () => {
    for (const kit of kits) for (const age of ['under50', '65s'] as Age[]) {
      for (const m of buildPlan({ ...SAMPLE, kit, age, minutes: 45, areas: [], areasNone: true, worsening: null }).moves) expect(m.swaps.length).toBeGreaterThan(0);
    }
  });

  test('plus and minus keep days chosen by hand, and the next day is counted from today', () => {
    expect(stepDays([0, 3], 1)).toEqual([0, 2, 4]);
    const more = stepDays([5, 6], 1);
    expect(more).toHaveLength(3);
    expect(more).toEqual(expect.arrayContaining([5, 6]));
    expect(stepDays([1, 2, 5], -1)).toHaveLength(2);
    expect(nextDay([0, 3], new Date(2026, 11, 29))).toBe(3);
    expect(nextDay([], new Date())).toBeNull();
  });

  test('what changes next time fits the movement', () => {
    const plan = buildPlan({ ...SAMPLE, kit: ['none'], age: '65s', areas: [], areasNone: true });
    for (const m of plan.moves) expect(feltText('easy', m)).not.toMatch(/heavier/);
  });

  test('how a set felt changes where the movement begins next time, and says the same thing', () => {
    const plan = buildPlan(SAMPLE);
    const log = (felt: 'easy' | 'right' | 'hard') => [0, 1].map((set) => ({ move: 1, set, amount: 10, weight: 20, felt }));
    const next = (felt: 'easy' | 'right' | 'hard') => buildPlan(SAMPLE, NO_EDITS, learn(plan, log(felt))).moves[1];
    expect(next('right').sets.map((x) => x.count)).toEqual([11, 11]);
    expect(next('easy').start).toBe(25);
    expect(next('hard').sets).toHaveLength(1);
    expect(next('hard').learned).toMatch(/one set fewer/);
    expect(buildPlan(SAMPLE, NO_EDITS, learn(plan, log('right'))).moves[0]).toEqual(plan.moves[0]);
    // A set corrected later is still the earlier set: the last set's answer and weight count.
    const corrected = [{ move: 1, set: 1, amount: 10, weight: 30, felt: 'hard' as const }, { move: 1, set: 0, amount: 9, weight: 20, felt: 'easy' as const }];
    expect(learn(plan, corrected)[plan.moves[1].move.id]).toMatchObject({ amounts: [9], weight: 30, line: 'After last time: one set fewer.' });
    // A set taken away comes back once the movement feels easy.
    const less = buildPlan(SAMPLE, NO_EDITS, learn(plan, log('hard')));
    expect(buildPlan(SAMPLE, NO_EDITS, learn(less, [log('easy')[0]])).moves[1].sets).toHaveLength(2);
  });

  test('from 65 balance is added at the end and never takes another movement’s place', () => {
    for (const minutes of [20, 30, 45] as Minutes[]) {
      const slots = (age: Age) => buildPlan({ ...SAMPLE, minutes, age, areas: [], areasNone: true }).moves.map((m) => m.slot);
      expect(slots('65s')).toEqual([...slots('under50'), 'balance']);
    }
  });

  test('a workout left half done is only offered again while its remaining movements are still in the plan', () => {
    const plan = buildPlan(SAMPLE);
    expect(stillFits(plan, [], plan)).toBe(true);
    expect(stillFits(plan, [], buildPlan({ ...SAMPLE, areas: ['hip', 'lower-back', 'shoulder'], worsening: 'yes' }))).toBe(false);
  });

  test('follow-up screens appear only when an answer calls for them, going forward and back', () => {
    const none: Answers = { ...SAMPLE, areas: [], areasNone: true, worsening: null };
    expect(after('careful', none)).toBe('heart');
    expect(after('careful', SAMPLE)).toBe('check');
    expect(after('check', { ...SAMPLE, worsening: 'unsure' })).toBe('pause');
    expect(after('heart', { ...SAMPLE, heart: 'yes' })).toBe('clinician');
    expect(before('heart', none)).toBe('careful');
    for (const q of QUESTIONS.filter((x) => x !== 'days')) expect(missing(q, EMPTY)).toBeTruthy();
  });

  test('equipment follows the place, and “No equipment” excludes the rest', () => {
    expect(kitForPlace('home', ['machines', 'dumbbells', 'bands'], 'gym')).toEqual(['dumbbells', 'bands']);
    expect(kitForPlace('home', kitForPlace('gym', [], null), 'gym')).toEqual([]);
    expect(kitForPlace('home', ['barbell'], 'home')).toEqual(['barbell']);
    expect(toggleKit(['dumbbells', 'bands'], 'none')).toEqual(['none']);
    expect(toggleKit(['none'], 'bands')).toEqual(['bands']);
    expect(KIT).toHaveLength(6);
  });

  test('the words keep to the tone: no exclamation marks, no fixed habit date, no promise', () => {
    const replies = [GOAL_REPLY, EXPERIENCE_REPLY, CHECK_REPLY, HEART_REPLY, AGE_REPLY, LIFE].flatMap((r) => Object.values(r).map((x) => x.text));
    const words = [...replies, ...[0, 1, 2, 3, 4, 5].map((n) => daysReply(([0, 1, 2, 3, 4] as const).slice(0, n)).text), minutesReply(45, 5, 7).text,
      ...traces(SAMPLE).flatMap((t) => [t.study, t.doubt, t.plan]), ...SOURCE_LIST.flatMap((s) => [s.finding, s.kind, s.limit, s.choice])].join('\n');
    expect(words).not.toMatch(/!|\b21 days|\b66 days|risk-free|adds years|guarantee/i);
    for (const source of SOURCE_LIST) for (const cite of source.cite) expect(cite.url).toMatch(/^https:\/\//);
  });
});

const reactNative = require('react-native') as typeof import('react-native');
beforeEach(() => { jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 }); });
afterEach(() => { jest.restoreAllMocks(); });
const tap = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };

describe('a few good questions: the flow', () => {
  test('every screen opens directly', async () => {
    for (const step of STEPS as readonly Step[]) {
      const view = await render(<OnboardingQuestions initialStep={step} />);
      expect(screen.getByTestId('q-title')).toBeTruthy();
      await view.unmount();
    }
  });

  test('Continue asks for what is missing, the answer replies, and going back keeps it', async () => {
    await render(<OnboardingQuestions initialStep="want" />);
    await tap('q-continue');
    expect(screen.getByTestId('q-need')).toBeTruthy();
    await tap('q-comfort');
    expect(screen.getByText(GOAL_REPLY.comfort.text)).toBeTruthy();
    await tap('q-continue');
    expect(screen.getByTestId('q-screen-life')).toBeTruthy();
    await tap('q-back');
    expect(screen.getByTestId('q-comfort').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('someone can tap from welcome to the plan, answering everything on the way', async () => {
    await render(<OnboardingQuestions />);
    for (const id of ['q-begin', 'q-standard', 'q-continue', 'q-again', 'q-continue', 'q-continue', 'q-regular', 'q-continue', 'q-days-more', 'q-continue', 'q-minutes-45', 'q-continue', 'q-continue',
      'q-gym', 'q-machines', 'q-continue', 'q-knee', 'q-continue', 'q-no', 'q-continue', 'q-private', 'q-continue', 'q-65s', 'q-continue', 'q-tab-right', 'q-continue']) await tap(id);
    expect(screen.getByTestId('q-screen-plan')).toBeTruthy();
    expect(screen.getByText(/little balance/)).toBeTruthy();
  });

  test('the first workout is confirmed before it starts', async () => {
    await render(<OnboardingQuestions initialStep="save" />);
    await tap('q-not-now');
    expect(screen.getByTestId('q-screen-first')).toBeTruthy();
    expect(screen.queryByTestId('q-clock')).toBeNull();
    for (const m of buildPlan(SAMPLE).moves) expect(screen.getByText(m.move.name)).toBeTruthy();
    await tap('q-start');
    expect(screen.getByTestId('q-clock')).toBeTruthy();
  });

  test('leaving a workout keeps its sets, and it goes on where it stopped', async () => {
    await render(<OnboardingQuestions initialStep="first" />);
    await tap('q-start');
    await tap('q-log');
    await tap('q-leave');
    await tap('q-leave-yes');
    expect(screen.getByText('1 of 2 sets logged')).toBeTruthy();
    await tap('q-start');
    expect(screen.getByText('Set 2 of 2')).toBeTruthy();
  });

  test('a new health answer or Start again never leads back into the old workout', async () => {
    await render(<OnboardingQuestions initialStep="first" />);
    await tap('q-start'); await tap('q-log'); await tap('q-leave'); await tap('q-leave-yes');
    await tap('q-answers'); await tap('q-jump-careful');
    for (const id of ['q-hip', 'q-lower-back', 'q-shoulder']) await tap(id);
    await tap('q-continue'); await tap('q-yes'); await tap('q-continue'); await tap('q-continue');
    expect(screen.getByTestId('q-screen-first')).toBeTruthy();
    expect(screen.queryByText('Pick up where you stopped.')).toBeNull();
    await tap('q-answers'); await tap('q-restart');
    await tap('q-undo');
    expect(screen.getByTestId('q-screen-first')).toBeTruthy();
  });

  test('undoing a changed set puts back what was logged before, and a finished workout shows what comes next', async () => {
    await render(<OnboardingQuestions initialStep="first" />);
    await tap('q-start');
    const first = screen.getByTestId('q-amount').props.children;
    await tap('q-log'); await tap('q-felt-right'); await tap('q-next'); await tap('q-previous');
    await tap('q-amount-plus'); await tap('q-log'); await tap('q-undo');
    expect(screen.getByTestId('q-amount').props.children).toBe(first);
    expect(screen.getByText('Update set 1')).toBeTruthy();
    await tap('q-log'); await tap('q-leave'); await tap('q-finish-early');
    expect(screen.getByTestId('q-did')).toBeTruthy();
    expect(screen.getByText('One more repetition')).toBeTruthy();
    await tap('q-done');
    expect(screen.getByText('First workout done')).toBeTruthy();
    expect(screen.getByText(/^After last time/)).toBeTruthy();
  });

  test('changing a sore area on the plan asks whether it is getting worse before the plan returns', async () => {
    await render(<OnboardingQuestions initialStep="plan" />);
    await tap('q-answers');
    await tap('q-jump-careful');
    await tap('q-hip');
    await tap('q-continue');
    expect(screen.getByTestId('q-screen-check')).toBeTruthy();
    await tap('q-back');
    await tap('q-back');
    expect(screen.getByTestId('q-screen-plan')).toBeTruthy();
    expect(screen.queryByText(/Left out until/)).toBeNull();
  });

  test('a swap in the plan can be undone beside the change', async () => {
    await render(<OnboardingQuestions initialStep="plan" />);
    await tap('q-open-pull');
    await tap('q-swap-towel-row');
    expect(screen.getByTestId('q-undo-line')).toBeTruthy();
    await tap('q-undo');
    expect(screen.queryByTestId('q-undo-line')).toBeNull();
    expect(screen.getByTestId('q-swap-towel-row')).toBeTruthy();
  });
});

test('chrome=0 is kept by the route and absent otherwise', () => {
  const url = 'http://localhost/?gallery=1&page=onboarding-questions&state=want&chrome=0';
  expect(parseRoute(url).bare).toBe(true);
  expect(routeQuery(parseRoute(url))).toBe('?gallery=1&page=onboarding-questions&state=want&chrome=0');
  expect(parseRoute('http://localhost/?gallery=1&page=onboarding-questions').bare).toBeUndefined();
});
