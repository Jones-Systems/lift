import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { parseRoute, routeQuery } from '../../src/GalleryShell';
import {
  after, AGE_REPLY, AREAS, before, buildPlan, CHECK_REPLY, EMPTY, EXPERIENCE_REPLY, GOAL_REPLY, HEART_REPLY, KIT, kitForPlace, LIFE, missing, NO_EDITS, QUESTIONS,
  SAMPLE, STEPS, toggleKit, traces, daysReply, minutesReply, gapBefore, stepDays, nextDay, feltText, type Age, type Answers, type Experience, type Kit, type Minutes, type Step,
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
    for (const m of plan.moves) expect(feltText('easy', m.move)).not.toMatch(/heavier/);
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
