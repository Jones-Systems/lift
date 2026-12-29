import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { parseRoute, routeQuery } from '../../src/GalleryShell';
import {
  after, AGE_REPLY, AREAS, before, buildPlan, CHECK_REPLY, EMPTY, EXPERIENCE_REPLY, GOAL_REPLY, HEART_REPLY, KIT, kitForPlace, LIFE, missing, NO_EDITS, QUESTIONS,
  SAMPLE, STEPS, toggleKit, traces, daysReply, minutesReply, type Age, type Answers, type Experience, type Kit, type Minutes, type Step,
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
    expect(kitForPlace('home', ['machines', 'dumbbells'])).toEqual(['dumbbells']);
    expect(toggleKit(['dumbbells', 'bands'], 'none')).toEqual(['none']);
    expect(toggleKit(['none'], 'bands')).toEqual(['bands']);
    expect(KIT).toHaveLength(6);
  });

  test('the words keep to the tone: no exclamation marks, no fixed habit date, no promise', () => {
    const replies = [GOAL_REPLY, EXPERIENCE_REPLY, CHECK_REPLY, HEART_REPLY, AGE_REPLY, LIFE].flatMap((r) => Object.values(r).map((x) => x.text));
    const words = [...replies, ...[0, 1, 2, 3, 4, 5].map((n) => daysReply(([0, 1, 2, 3, 4] as const).slice(0, n)).text), minutesReply(45, 5).text,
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
