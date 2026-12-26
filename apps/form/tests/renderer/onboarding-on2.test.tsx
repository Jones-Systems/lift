import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { act as settle } from 'react';
import { EXPLAIN, type ExplainId } from '../../src/features/onboarding-on2/explain';
import * as M from '../../src/features/onboarding-on2/model';
import { openAt } from '../../src/features/onboarding-on2/demo';
import { MOVES, type MoveId } from '../../src/features/onboarding-on2/moves';
import { OnboardingON2, TRY_REPS } from '../../src/features/onboarding-on2/OnboardingON2';
import { CREDIT } from '../../src/features/onboarding-on2/stage/credit';
import { LIGHTS, OUTFITS } from '../../src/features/onboarding-on2/stage/looks';
import { SPOT_IDS } from '../../src/features/onboarding-on2/stage/spots';
import { Still } from '../../src/features/onboarding-on2/stage/Still';
import { BACK_MARKS, FRONT_MARKS, GUIDES, STILLS } from '../../src/features/onboarding-on2/stage/stills';
import { DAY_KEYS } from '../../src/features/shared/controls/model';
import type { StageProps } from '../../src/features/onboarding-on2/stage/types';
import { MotionProvider } from '../../src/features/shared/motionProvider';

// The real stage of the phones (a still picture), with a note of what the page last asked of it. The moving figure exists
// only on the web: `moves` tells the page it is there, and the repeats it would report are then reported here by hand.
const mockStage: { now: StageProps | null; moves: boolean } = { now: null, moves: false };
jest.mock('../../src/features/onboarding-on2/stage/Stage', () => {
  const real = jest.requireActual('../../src/features/onboarding-on2/stage/Stage') as typeof import('../../src/features/onboarding-on2/stage/Stage');
  return { __esModule: true, get CAN_TURN() { return mockStage.moves; }, Stage: (props: StageProps) => { mockStage.now = props; return real.Stage(props); } };
});
// Views in this renderer have no native tag. React Native's animations allow for that when the lookup finds nothing, but it
// throws for a view that has just gone while a value it shared is still in use. On a phone the view itself holds its tag.
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => {
  const real = jest.requireActual('react-native/Libraries/ReactNative/RendererProxy') as object;
  return { __esModule: true, ...real, findNodeHandle: () => null };
});
const stage = () => mockStage.now!;

const reactNative = require('react-native') as typeof import('react-native');
const windowAt = (width: number, height: number, fontScale: number) =>
  jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width, height, scale: 2, fontScale });
beforeEach(() => { windowAt(390, 844, 1); mockStage.now = null; mockStage.moves = false; });

const open = (state?: string, reduceMotion = false) => render(<MotionProvider reduceMotion={reduceMotion}><OnboardingON2 state={state} /></MotionProvider>);
const tap = async (...ids: string[]) => { for (const id of ids) await fireEvent.press(screen.getByTestId(id)); };
const next = () => tap('on2-next');
const has = (id: string) => screen.queryByTestId(id) !== null;
const checked = (id: string): boolean => screen.getByTestId(id).props.accessibilityState.checked;
const waiting = (): boolean => screen.getByTestId('on2-next').props.accessibilityState.disabled;
const title = (): string => screen.getByTestId('on2-title').props.accessibilityLabel;
const line = () => screen.getByTestId('on2-line');

/** Something only this step has, so the test never depends on a headline. */
const SIGN: Readonly<Record<M.StepId, string>> = {
  welcome: 'on2-sign-in', look: `on2-look-${M.LOOKS[0].id}`, goal: `on2-goal-${M.GOALS[0].id}`, experience: `on2-experience-${M.EXPERIENCES[0].id}`,
  week: 'on2-day-mon', kit: `on2-place-${M.PLACES[0].id}`, care: 'on2-area-none', about: `on2-age-${M.AGES[0].id}`, plan: 'on2-move', try: 'on2-stage', ready: `on2-when-${M.WHENS[0].id}`,
};
function expectStep(step: M.StepId) {
  expect(has(SIGN[step])).toBe(true);
  const way = M.progress(step);
  if (!way) { expect(screen.queryByRole('progressbar')).toBeNull(); return; }
  expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({ min: 1, max: way.total, now: way.n });
  expect(screen.getByText(way.label)).toBeTruthy();
}
const expectCredit = () => expect(screen.getAllByText(CREDIT.anatomy).length).toBeGreaterThan(0);
/** One repeat of the host, as the moving stage would report it. */
const rep = (n: number) => settle(async () => { stage().onRep?.(n); });
const stones = (): string => screen.getByTestId('on2-stones').props.accessibilityLabel;
const says = (): string => screen.getByTestId('on2-next').props.accessibilityLabel;
/** The last count stands for a moment before the page goes on, so these tests move the clock themselves. */
const pass = (ms: number) => settle(async () => { jest.advanceTimersByTime(ms); });
const timed = (body: () => Promise<void>) => async () => { jest.useFakeTimers(); try { await body(); await screen.unmount(); } finally { jest.useRealTimers(); } };
const MOMENT = 1000;

describe('ON2, the moving body: the whole first run', () => {
  test('goes from hello to the first workout by tapping, and starts only after the last yes', timed(async () => {
    await open();
    expect(screen.getByTestId('on2-wordmark')).toHaveTextContent('form');
    expect(has('on2-back')).toBe(false);
    let answers: M.Answers = M.INITIAL_ANSWERS;
    const answer = async (id: string, change: M.Answers) => { await tap(id); answers = change; };
    for (const step of M.STEP_IDS) {
      expectStep(step); expectCredit();
      expect(stage().act in MOVES).toBe(true);
      if (step === 'look') await answer(`on2-outfit-${M.OUTFITS[1].id}`, { ...answers, outfit: M.OUTFITS[1].id });
      if (step === 'goal') await answer('on2-goal-family', { ...answers, goal: 'family' });
      if (step === 'experience') await answer('on2-experience-returning', { ...answers, experience: 'returning' });
      if (step === 'week') await answer('on2-day-sat', M.toggleDay(answers, 'sat'));
      if (step === 'kit') { await answer('on2-place-home', M.choosePlace(answers, 'home')); await answer('on2-kit-dumbbells', M.toggleKit(answers, 'dumbbells')); }
      if (step === 'care') await answer('on2-area-none', M.chooseNoCare(answers));
      if (step === 'about') { await answer('on2-age-60s', { ...answers, ageBand: '60s' }); await answer('on2-heavier', M.stepDumbbell(answers, 1)); }
      if (step === 'plan') {
        const plan = M.buildPlan(answers);
        expect(title()).toBe(plan.name);
        plan.moves.forEach((move, i) => expect(within(screen.getByTestId(`on2-plan-${i}`)).getByText(move.name)).toBeTruthy());
      }
      if (step === 'try') {
        expect(stage().playing).toBe(false); await next();
        expect(stage()).toMatchObject({ playing: true, act: M.buildPlan(answers).moves[0].move, reps: 3 });
        for (let n = 0; n < TRY_REPS; n += 1) await next();
        await pass(MOMENT); expect(stage().act).toBe('cheer');
      }
      if (step === 'ready') await answer('on2-when-today', { ...answers, start: { ...answers.start, when: 'today' } });
      expect(waiting()).toBe(false);
      await next();
    }
    const plan = M.buildPlan(answers), words = M.confirmText(plan), sheet = within(screen.getByTestId('on2-confirm'));
    expect(words.title).toContain(plan.name);
    expect(sheet.getByText(words.title)).toBeTruthy(); expect(sheet.getByText(words.lead)).toBeTruthy();
    expect(words.list.map((item) => item.name)).toEqual(plan.moves.map((move) => move.name));
    for (const item of words.list) { expect(sheet.getByText(item.name)).toBeTruthy(); expect(sheet.getAllByText(item.detail).length).toBeGreaterThan(0); }

    await tap('on2-confirm-no');
    expect(has('on2-confirm')).toBe(false); expectStep('ready');
    await next(); await tap('on2-sheet-close'); expectStep('ready');
    await next(); await tap('on2-confirm-yes');
    expect(has('on2-confirm')).toBe(false); expect(has(SIGN.ready)).toBe(false);
    expect(line()).toHaveTextContent(plan.name, { exact: false }); expectCredit();
    await tap('on2-back'); expectStep('ready'); expect(checked('on2-when-today')).toBe(true);
  }));

  test('waiting for the next strength day ends in a goodbye that names it, and starts nothing', async () => {
    await open('ready');
    await tap('on2-when-next', 'on2-remind-none');
    const { answers } = openAt('ready'), plan = M.buildPlan(answers), tomorrow = DAY_KEYS[new Date().getDay()], day = M.nextDay(answers, tomorrow)!;
    const promise = says(); expect(promise).toContain(M.daysPhrase([day]));
    await next();
    expect(has('on2-confirm')).toBe(false); expect(has('on2-account')).toBe(false); expect(has(SIGN.ready)).toBe(false);
    expect(title()).toBe(promise); expect(line()).toHaveTextContent(plan.name, { exact: false }); expect(stage().act).toBe('wave'); expectCredit();
    const quiet = line().props.children;

    // What was chosen about reminders shows here too, and going back keeps it.
    await tap('on2-back'); expectStep('ready'); expect(checked('on2-when-next')).toBe(true); expect(checked('on2-remind-none')).toBe(true);
    await tap('on2-remind-evening'); await next(); expect(line().props.children).not.toEqual(quiet);

    // An account is only offered; the plan can be looked at again.
    await tap('on2-save'); expect(has('on2-account')).toBe(true); await tap('on2-account-later');
    expect(title()).toBe(promise); await next(); expectStep('plan'); expect(title()).toBe(plan.name);
  });

  test('saving with an account starts nothing either', async () => {
    await open('ready');
    await tap('on2-save'); expect(has('on2-account')).toBe(true); expect(has('on2-confirm')).toBe(false);
    await tap('on2-sheet-close'); expectStep('ready');
    await tap('on2-save', 'on2-account-later'); expectStep('ready');
  });

  test('with a still picture the person counts the first three, one tap for each', timed(async () => {
    await open('try');
    expect(stage().playing).toBe(false); expect(has('on2-stones')).toBe(false); const before = says();
    await next();
    const words = [before];
    for (let n = 0; n < TRY_REPS; n += 1) {
      expect(stones()).toBe(`${n} of ${TRY_REPS}`); expect(stage().act).not.toBe('cheer'); expectCredit();
      expect(has('on2-skip')).toBe(true); expect(has('on2-again')).toBe(false);
      expect(words).not.toContain(says()); words.push(says());
      await next();
    }
    expect(stones()).toBe(`${TRY_REPS} of ${TRY_REPS}`); await pass(MOMENT);
    expect(has('on2-stones')).toBe(false); expect(stage().act).toBe('cheer'); expect(words).not.toContain(says());
    await tap('on2-again'); expect(stones()).toBe(`0 of ${TRY_REPS}`);
    await next(); expect(stones()).toBe(`1 of ${TRY_REPS}`);
    await tap('on2-skip'); expectStep('ready');
    await tap('on2-back'); expect(says()).toBe(before);
    await tap('on2-skip'); expectStep('ready');
  }));

  test('the last count stands for a moment, and leaving in that moment is really leaving', timed(async () => {
    await open('try'); const act = stage().act;
    await next(); for (let n = 0; n < TRY_REPS; n += 1) await next();
    const heading = title();
    await pass(400); expect(stones()).toBe(`${TRY_REPS} of ${TRY_REPS}`); expect(stage().act).toBe(act); expect(title()).toBe(heading);
    await next(); expect(stones()).toBe(`${TRY_REPS} of ${TRY_REPS}`); expectStep('try');
    await pass(MOMENT); expect(stage().act).toBe('cheer'); expect(title()).not.toBe(heading); expect(has('on2-again')).toBe(true);

    await tap('on2-again'); for (let n = 0; n < TRY_REPS; n += 1) await next();
    await tap('on2-back'); expectStep('plan'); await pass(MOMENT);
    expectStep('plan'); expect(stage().act).toBe(act);
  }));

  test('so does someone who prefers less motion, wherever the figure could move', timed(async () => {
    mockStage.moves = true;
    await open('try', true); await next();
    for (let n = 0; n < TRY_REPS; n += 1) { expect(stones()).toBe(`${n} of ${TRY_REPS}`); await next(); }
    await pass(MOMENT); expect(stage().act).toBe('cheer'); await next(); expectStep('ready');
  }));

  test('a moving host counts by itself, only after a tap, and can be stopped', timed(async () => {
    mockStage.moves = true;
    await open('try');
    expect(stage().playing).toBe(false); await rep(1); expect(has('on2-stones')).toBe(false);
    await next(); expect(stage()).toMatchObject({ playing: true, reps: TRY_REPS });
    await rep(1); expect(stones()).toBe(`1 of ${TRY_REPS}`);
    await next(); expect(stage().playing).toBe(false); expect(has('on2-stones')).toBe(false);
    await next(); for (let n = 1; n <= TRY_REPS; n += 1) { expect(stage().act).not.toBe('cheer'); await rep(n); }
    await pass(MOMENT); expect(stage().act).toBe('cheer'); expect(has('on2-again')).toBe(true);
    await next(); expectStep('ready');
  }));

  test('if the figure cannot be drawn after all, the page goes on with the still picture', async () => {
    mockStage.moves = true;
    await open('care-empty'); expect(has('on2-turn')).toBe(true);
    await settle(async () => { stage().onStill?.(); });
    expect(has('on2-turn')).toBe(false);
    await tap('on2-area-none'); await next(); expectStep('about');
  });
});

describe('ON2: asking', () => {
  const NEEDS: readonly { state: string; step: M.StepId; stage?: M.CareStage; answer: string; to: string }[] = [
    { state: 'goal-empty', step: 'goal', answer: 'on2-goal-steady', to: SIGN.experience },
    { state: 'experience-empty', step: 'experience', answer: 'on2-experience-new', to: SIGN.week },
    { state: 'kit-empty', step: 'kit', answer: 'on2-place-away', to: SIGN.care },
    { state: 'care-empty', step: 'care', answer: 'on2-area-none', to: SIGN.about },
    { state: 'about-empty', step: 'about', answer: 'on2-age-40s', to: SIGN.plan },
    { state: 'ready-empty', step: 'ready', answer: 'on2-when-today', to: 'on2-confirm' },
  ];
  test.each(NEEDS)('$step: Next says why it waits, then goes on', async ({ state, step, answer, to }) => {
    await open(state);
    const { reason } = M.ready(step, openAt(state).answers);
    expect(reason).toBeTruthy(); expect(waiting()).toBe(true); expect(line()).not.toHaveTextContent(reason!);
    await next();
    expectStep(step); expect(line()).toHaveTextContent(reason!); expect(has(to)).toBe(false);
    await tap(answer);
    expect(waiting()).toBe(false); expect(line()).not.toHaveTextContent(reason!);
    await next(); expect(has(to)).toBe(true);
  });

  test('a week needs one day at least', async () => {
    await open('week');
    await tap(...M.INITIAL_ANSWERS.days.map((day) => `on2-day-${day}`));
    expect(waiting()).toBe(true); await next();
    expectStep('week'); expect(line()).toHaveTextContent(M.ready('week', { ...M.INITIAL_ANSWERS, days: [] }).reason!);
    await tap('on2-day-sun'); await next(); expectStep('kit');
  });

  // Each tap has to show: the host does something or looks different, or the line under the question answers.
  const TAPS: readonly { state: string; ids: readonly string[] }[] = [
    { state: 'look', ids: ['on2-look-easy', 'on2-look-standard', ...M.OUTFITS.slice(1).map((o) => `on2-outfit-${o.id}`), `on2-outfit-${M.OUTFITS[0].id}`] },
    { state: 'goal-empty', ids: M.GOALS.map((g) => `on2-goal-${g.id}`) },
    { state: 'experience-empty', ids: M.EXPERIENCES.map((e) => `on2-experience-${e.id}`) },
    { state: 'week', ids: ['on2-minutes-20', 'on2-minutes-45', 'on2-minutes-30'] },
    { state: 'kit-empty', ids: [...M.PLACES.map((p) => `on2-place-${p.id}`), ...M.KIT.map((k) => `on2-kit-${k.id}`), 'on2-kit-none'] },
    { state: 'care-empty', ids: [...SPOT_IDS.map((id) => `on2-area-${id}`), 'on2-area-none', 'on2-area-other', 'on2-area-none'] },
    { state: 'care-check', ids: ['on2-check-yes', 'on2-check-unsure', 'on2-check-no'] },
    { state: 'about-empty', ids: [...M.AGES.map((a) => `on2-age-${a.id}`), 'on2-heavier', 'on2-lighter'] },
    { state: 'ready-empty', ids: [...M.WHENS.map((w) => `on2-when-${w.id}`), ...M.REMINDERS.map((r) => `on2-remind-${r.id}`)] },
  ];
  test.each(TAPS)('$state: every answer visibly changes something', async ({ state, ids }) => {
    await open(state);
    const look = () => { const { act, cue, outfit, easy, light, spots } = stage(); return JSON.stringify([act, cue, outfit, easy, light, spots, line().props.children]); };
    for (const id of ids) { const before = look(); await tap(id); expect({ id, same: look() === before }).toEqual({ id, same: false }); }
  });

  test('days change their own words, and the pair of dumbbells its number', async () => {
    await open('week');
    const about = (day: string) => screen.getByTestId(`on2-day-${day}`).props.accessibilityLabel;
    expect([checked('on2-day-mon'), checked('on2-day-tue')]).toEqual([true, false]);
    const before = about('tue'); await tap('on2-day-tue');
    expect(checked('on2-day-tue')).toBe(true); expect(about('tue')).not.toBe(before);
    expect(about('tue')).toContain(M.weekView(M.toggleDay(M.INITIAL_ANSWERS, 'tue'))[1].text);
    await screen.unmount();

    await open('about');
    const kg = openAt('about').answers.dumbbellKg!;
    expect(screen.getByTestId('on2-pair')).toHaveTextContent(M.pairLabel(kg, 'kg'));
    await tap('on2-unit-lb'); expect(screen.getByTestId('on2-pair')).toHaveTextContent(M.pairLabel(kg, 'lb'));
  });

  test('every piece of equipment gets its own answer, coming and going', async () => {
    await open('kit-empty'); await tap('on2-place-gym');
    let answers = M.choosePlace(openAt('kit-empty').answers, 'gym'); const heard: string[] = [];
    for (const { id } of [...M.KIT, ...M.KIT]) {
      const had = answers.kit.includes(id); answers = M.toggleKit(answers, id);
      await tap(`on2-kit-${id}`); expect(checked(`on2-kit-${id}`)).toBe(!had);
      const words = M.kitLine(answers, id, !had); expect(line()).toHaveTextContent(words); heard.push(words);
    }
    expect(new Set(heard).size).toBe(M.KIT.length * 2);
    await tap('on2-kit-none'); expect(line()).toHaveTextContent(M.kitLine(answers, 'me', true));
  });

  test('a reminder is offered only once there is something to be reminded of', async () => {
    await open('ready-empty');
    const reminders = () => M.REMINDERS.filter((r) => has(`on2-remind-${r.id}`)).length;
    expect(reminders()).toBe(0); await next(); expect(reminders()).toBe(0);
    await tap('on2-when-next'); expect(reminders()).toBe(M.REMINDERS.length); expect(waiting()).toBe(false);
  });

  test('dumbbells are asked about only when there are some', async () => {
    await open('kit'); expect(checked('on2-kit-dumbbells')).toBe(true);
    await tap('on2-kit-none'); await next(); await tap('on2-area-none'); await next();
    expectStep('about'); expect(has('on2-pair')).toBe(false);
  });

  test('the question marks open a short explanation, with its source where there is one', async () => {
    const BUTTONS: readonly [string, string, ExplainId][] = [
      ['welcome', 'on2-why-movement', 'movement'], ['look', 'on2-why', 'look'], ['goal', 'on2-why', 'goal'], ['experience', 'on2-why', 'experience'],
      ['week', 'on2-why', 'restDays'], ['kit', 'on2-why', 'kit'], ['care', 'on2-why', 'care'], ['about', 'on2-why', 'age'], ['about', 'on2-why-body', 'noBody'],
    ];
    for (const [state, button, id] of BUTTONS) {
      await open(state); await tap(button);
      const sheet = within(screen.getByTestId('on2-explain')), item = EXPLAIN[id];
      expect(sheet.getByText(item.title)).toBeTruthy(); expect(sheet.getByText(item.body)).toBeTruthy();
      expect(sheet.queryByTestId('on2-source') !== null).toBe(!!item.source);
      await tap('on2-sheet-close'); expect(has('on2-explain')).toBe(false); expectStep(state as M.StepId);
      await screen.unmount();
    }
  });
});

describe('ON2: going back', () => {
  test('keeps every answer', async () => {
    const outfit = M.OUTFITS[2].id;
    await open();
    await next(); await tap('on2-look-easy', `on2-outfit-${outfit}`);
    await next(); await tap('on2-goal-steady');
    await next(); await tap('on2-experience-regular');
    await next(); await tap('on2-day-fri', 'on2-minutes-45');
    await next(); await tap('on2-place-gym', 'on2-kit-bench', 'on2-place-home', 'on2-kit-bands');
    await next(); await tap('on2-area-hip'); await next(); await tap('on2-check-no');
    await next(); await tap('on2-age-70plus');
    await next(); expectStep('plan');
    const name = title();

    const back = (n = 1) => tap(...Array<string>(n).fill('on2-back'));
    await back(); expect(checked('on2-age-70plus')).toBe(true);
    await back(); expect(checked('on2-area-hip')).toBe(true); expect(checked('on2-area-knee')).toBe(false);
    await back(); expect(['chair', 'bands', 'dumbbells'].map((k) => checked(`on2-kit-${k}`))).toEqual([true, true, false]);
    await tap('on2-place-gym'); expect(['bench', 'barbell'].map((k) => checked(`on2-kit-${k}`))).toEqual([false, true]); await tap('on2-place-home');
    await back(); expect(checked('on2-day-fri')).toBe(false); expect(checked('on2-day-mon')).toBe(true); expect(checked('on2-minutes-45')).toBe(true);
    await back(); expect(checked('on2-experience-regular')).toBe(true);
    await back(); expect(checked('on2-goal-steady')).toBe(true); expect(stage()).toMatchObject({ easy: true, outfit, light: 'plain' });
    await back(); expect(checked('on2-look-easy')).toBe(true); expect(checked(`on2-outfit-${outfit}`)).toBe(true);
    await back(); expectStep('welcome');

    for (let i = 0; i < 6; i += 1) await next();
    expectStep('care'); await next(); expect(checked('on2-check-no')).toBe(true);
    await next(); await next(); expectStep('plan'); expect(title()).toBe(name);
  });

  test('a swapped move is still there after changing something else', async () => {
    await open('plan');
    const { answers } = openAt('plan'), plan = M.buildPlan(answers), old = plan.moves[1], other = old.swaps[0];
    await tap('on2-plan-1', 'on2-swap-open');
    const sheet = within(screen.getByTestId('on2-swap'));
    for (const id of [old.move, ...old.swaps]) expect(sheet.getByTestId(`on2-swap-${id}`)).toBeTruthy();
    await tap(`on2-swap-${other}`); expect(stage().act).toBe(other);
    await tap('on2-swap-use');
    expect(has('on2-swap')).toBe(false); expect(screen.getByTestId('on2-move')).toHaveTextContent(M.moveName(other));

    await tap('on2-back'); expectStep('about'); await tap('on2-age-40s'); await next(); expectStep('plan');
    expect(within(screen.getByTestId('on2-plan-1')).getByText(M.moveName(other))).toBeTruthy();
    await tap('on2-plan-1', 'on2-swap-open', `on2-swap-${old.move}`, 'on2-swap-use');
    expect(screen.getByTestId('on2-move')).toHaveTextContent(old.name);
  });

  test('looking at another move without taking it changes nothing', async () => {
    await open('plan-swap');
    const first = M.buildPlan(openAt('plan').answers).moves[0];
    await tap(`on2-swap-${first.swaps[0]}`, 'on2-sheet-close');
    expect(screen.getByTestId('on2-move')).toHaveTextContent(first.name);
  });
});

describe('ON2: care', () => {
  const urgent = async () => {
    await tap('on2-urgent');
    const sheet = within(screen.getByTestId('on2-urgent-sheet'));
    for (const words of [M.URGENT_TITLE, M.URGENT_LEAD, ...M.URGENT_SIGNS, M.URGENT_FOOT]) expect(sheet.getByText(words)).toBeTruthy();
    await tap('on2-sheet-close'); expect(has('on2-urgent-sheet')).toBe(false);
  };

  test('a sore spot brings the check, and “yes” or “not sure” the pause, with urgent help in reach of both', async () => {
    await open('care-empty');
    expect(title()).toBe(M.CARE_TITLE); expect(line()).toHaveTextContent(M.CARE_LEAD, { exact: false });
    await tap('on2-area-lower-back', 'on2-area-knee');
    expect(stage().spots).toEqual(['lower-back', 'knee']);
    await next();
    expect(title()).toBe(M.CHECK_TITLE); expect(line()).toHaveTextContent(M.checkLead(['lower-back', 'knee']));
    expect(M.CHECK_CHOICES.map((c) => checked(`on2-check-${c.id}`))).toEqual([false, false, false]);
    expect(waiting()).toBe(true); await next();
    expect(title()).toBe(M.CHECK_TITLE);
    expect(line()).toHaveTextContent(M.ready('care', { ...M.INITIAL_ANSWERS, care: { areas: ['knee'], none: false, skipped: false, worsening: null } }, 'check').reason!);
    await urgent(); expect(title()).toBe(M.CHECK_TITLE);

    for (const id of ['yes', 'unsure'] as const) {
      await tap(`on2-check-${id}`); await next();
      expect(title()).toBe(M.PAUSE_TITLE); expect(line()).toHaveTextContent(M.pauseNotice(['lower-back', 'knee'])); expect(screen.getByText(M.PAUSE_KEPT)).toBeTruthy();
      await urgent(); expect(title()).toBe(M.PAUSE_TITLE);
      await tap('on2-back'); expect(title()).toBe(M.CHECK_TITLE); expect(checked(`on2-check-${id}`)).toBe(true);
    }
    await next(); await next(); expectStep('about');
    await tap('on2-age-40s'); await next();
    const guarded = M.buildPlan({ ...openAt('about').answers, ageBand: '40s', dumbbellKg: null, care: { areas: ['lower-back', 'knee'], none: false, skipped: false, worsening: 'unsure' } });
    expect(title()).toBe(guarded.name);
    guarded.moves.forEach((move, i) => { expect(within(screen.getByTestId(`on2-plan-${i}`)).getByText(move.name)).toBeTruthy(); expect(M.loadsArea(move.move, 'knee') || M.loadsArea(move.move, 'lower-back')).toBe(false); });
  });

  test('“no” goes straight on, and a new spot asks the question again', async () => {
    await open('care-empty');
    await tap('on2-area-shoulder'); await next(); await tap('on2-check-no'); await next(); expectStep('about');
    await tap('on2-back'); await tap('on2-area-neck'); await next();
    expect(title()).toBe(M.CHECK_TITLE); expect(checked('on2-check-no')).toBe(false); expect(waiting()).toBe(true);
  });

  test('the check can be skipped too: the page moves on and the sore spots stay', async () => {
    await open('care-empty');
    await tap('on2-area-knee'); await next(); expect(title()).toBe(M.CHECK_TITLE);
    await tap('on2-check-no', 'on2-skip'); expectStep('about');
    await tap('on2-back'); expectStep('care'); expect(checked('on2-area-knee')).toBe(true); expect(stage().spots).toEqual(['knee']);

    await tap('on2-area-hip'); await next(); expect(title()).toBe(M.CHECK_TITLE);
    expect(M.CHECK_CHOICES.map((c) => checked(`on2-check-${c.id}`))).toEqual([false, false, false]); expect(waiting()).toBe(true);
    await tap('on2-skip'); expectStep('about'); await tap('on2-age-50s'); await next();
    const guarded = M.buildPlan({ ...openAt('about').answers, ageBand: '50s', dumbbellKg: null, care: { areas: ['knee', 'hip'], none: false, skipped: false, worsening: null } });
    expect(title()).toBe(guarded.name); guarded.moves.forEach((move, i) => expect(within(screen.getByTestId(`on2-plan-${i}`)).getByText(move.name)).toBeTruthy());
    await tap('on2-reasons-open'); expect(guarded.reasons.some((r) => r.from === 'care')).toBe(true);
    for (const reason of guarded.reasons) expect(within(screen.getByTestId('on2-reasons')).getByText(reason.text)).toBeTruthy();
  });

  test('skipping the care question keeps nothing about the body', async () => {
    await open('care-empty');
    await tap('on2-area-elbow-wrist', 'on2-skip'); expectStep('about');
    await tap('on2-back'); expectStep('care');
    for (const area of M.AREAS) expect(checked(`on2-area-${area.key}`)).toBe(false);
    expect(checked('on2-area-none')).toBe(false); expect(stage().spots).toEqual([]);
    expect(waiting()).toBe(false); await next(); expectStep('about');
  });

  test('skipping the age gives a plan at the usual pace', async () => {
    await open('about');
    await tap('on2-skip'); expectStep('plan');
    const { answers } = openAt('about'), plan = M.buildPlan(M.skipStep('about', answers));
    expect(plan.warmup).toBeLessThan(M.buildPlan(answers).warmup);
    await tap('on2-back'); for (const age of M.AGES) expect(checked(`on2-age-${age.id}`)).toBe(false);
    expect(waiting()).toBe(false);
    await next(); await tap('on2-reasons-open');
    const sheet = within(screen.getByTestId('on2-reasons'));
    for (const reason of plan.reasons) expect(sheet.getByText(reason.text)).toBeTruthy();
  });
});

describe('ON2: opening one screen', () => {
  const STATES: readonly [string, M.StepId, string?][] = [
    ...M.STEP_IDS.map((id) => [id, id] as [string, M.StepId]),
    ...(['goal', 'week', 'care', 'plan', 'ready'] as const).map((id) => [`${id}-easy`, id] as [string, M.StepId]),
    ['welcome-why-movement', 'welcome', 'on2-explain'], ['care-check', 'care'], ['care-pause', 'care'], ['care-urgent', 'care', 'on2-urgent-sheet'],
    ['plan-howto', 'plan', 'on2-howto'], ['plan-swap', 'plan', 'on2-swap'], ['plan-reasons', 'plan', 'on2-reasons'],
    ['try-going', 'try'], ['try-done', 'try'], ['ready-confirm', 'ready', 'on2-confirm'], ['ready-account', 'ready', 'on2-account'], ['ready-started', 'ready'], ['ready-later', 'ready'],
  ];
  const visit = async (reduceMotion: boolean) => {
    for (const [state, step, sheet] of STATES) {
      await open(state, reduceMotion);
      const way = M.progress(step);
      // The page is always there. Behind an open sheet it stays in view, but a screen reader keeps to the sheet.
      const bars = screen.queryAllByRole('progressbar', { includeHiddenElements: true }).map((bar) => bar.props.accessibilityValue.now);
      expect({ state, bars, read: screen.queryByRole('progressbar') !== null }).toEqual({ state, bars: way ? [way.n] : [], read: !!way && !sheet });
      const host = { drawn: screen.queryByTestId('on2-stage', { includeHiddenElements: true }) !== null, read: has('on2-stage') };
      expect({ state, host, sheet: sheet ? has(sheet) : null }).toEqual({ state, host: { drawn: true, read: !sheet }, sheet: sheet ? true : null });
      if (!sheet) { expect(title().length).toBeGreaterThan(0); expect(has('on2-next')).toBe(true); }
      expectCredit(); expect(stage().still).toBe(reduceMotion);
      await screen.unmount();
    }
  };
  test('every screen opens by its name, and always names where the figure comes from', () => visit(false));
  test('and all of them stand still for people who prefer less motion', () => visit(true));

  test('with less motion the week does not walk by itself', async () => {
    mockStage.moves = true;
    jest.useFakeTimers();
    try {
      await open('week', true); const { act, cue } = stage();
      await settle(async () => { jest.advanceTimersByTime(20000); });
      expect(stage()).toMatchObject({ act, cue }); await screen.unmount();
      await open('week', false); await settle(async () => { jest.advanceTimersByTime(20000); });
      expect(stage().cue).toBeGreaterThan(cue!); await screen.unmount();
    } finally { jest.useRealTimers(); }
  });

  test('on a small phone with the largest text nothing is lost', async () => {
    windowAt(320, 568, 2);
    for (const step of M.STEP_IDS) {
      await open(step); expectStep(step); expectCredit();
      expect(has('on2-next')).toBe(true); expect(has('on2-line')).toBe(true); expect(has('on2-skip')).toBe(M.SKIPPABLE.includes(step));
      await screen.unmount();
    }
  });
});

describe('ON2: the still pictures', () => {
  test('there is one for every movement, with its own shadow and its own measure', async () => {
    for (const id of Object.keys(MOVES) as MoveId[]) {
      const still = STILLS[id];
      expect({ id, picture: !!still?.picture, shadow: !!still?.shadow, tall: still.tall > 0.5, wide: still.wide > 0.2 }).toEqual({ id, picture: true, shadow: true, tall: true, wide: true });
      await render(<Still act={id} top={200} bottom={300} light="dawn" />);
      expect(screen.getByTestId('on2-still', { includeHiddenElements: true }).props.source).toEqual(still.picture);
      await screen.unmount();
    }
  });

  test('a movement without a picture yet shows the guide standing easy', async () => {
    await render(<Still act={'not-drawn-yet' as MoveId} top={200} bottom={300} light="dawn" />);
    expect(screen.getByTestId('on2-still', { includeHiddenElements: true }).props.source).toEqual(STILLS.rest.picture);
  });

  test('every guide has a portrait of their own', () => {
    expect(M.OUTFITS.map((o) => o.id).sort()).toEqual(Object.keys(OUTFITS).sort());
    for (const { id } of M.OUTFITS) expect({ id, portrait: !!GUIDES[id] }).toEqual({ id, portrait: true });
  });

  test('the light opens for something finished in any motion setting', async () => {
    for (const reduceMotion of [false, true]) {
      await render(<MotionProvider reduceMotion={reduceMotion}><Still act="cheer" top={200} bottom={300} light="gold" glow /></MotionProvider>);
      expect(screen.getByTestId('on2-still', { includeHiddenElements: true }).props.source).toEqual(STILLS.cheer.picture);
      await screen.unmount();
    }
  });

  test('sore spots glow on the side that shows them, and every light can be drawn', async () => {
    for (const id of SPOT_IDS) expect({ id, shown: !!(FRONT_MARKS[id] ?? BACK_MARKS[id])?.length }).toEqual({ id, shown: true });
    const glows = () => screen.queryByTestId('on2-still-marks', { includeHiddenElements: true }) !== null;
    await render(<Still act="rest" top={200} bottom={300} light="rose" spots={['lower-back']} yaw={12} />); expect(glows()).toBe(false);
    await screen.rerender(<Still act="rest" top={200} bottom={300} light="rose" spots={['lower-back']} yaw={180} />); expect(glows()).toBe(true);
    await screen.rerender(<Still act="squat" top={200} bottom={300} light="rose" spots={['knee']} />); expect(glows()).toBe(false);
    for (const light of Object.keys(LIGHTS) as (keyof typeof LIGHTS)[]) await screen.rerender(<Still act="rest" top={200} bottom={300} light={light} easy={light === 'plain'} />);
  });
});
