import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { OnboardingSources } from '../../src/features/onboarding-sources/OnboardingSources';
import { SOURCES, sourceOf } from '../../src/features/onboarding-sources/evidence';
import { AGES, CARE, GOALS, holdFirst, INITIAL, planMoves, planRules, ready, restFor, SAMPLE, STARTS, upcoming, weekNote, type Answers } from '../../src/features/onboarding-sources/model';
import { MotionProvider } from '../../src/features/shared/motionProvider';

const reactNative = require('react-native') as typeof import('react-native');
beforeEach(() => { jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 }); });
const answers = (patch: Partial<Answers>): Answers => ({ ...SAMPLE, ...patch });
const open = (state?: string) => render(<MotionProvider reduceMotion><OnboardingSources initialState={state} /></MotionProvider>);

describe('the published work', () => {
  test('every source can be opened, names its limit, and says what it changes in a plan', () => {
    expect(new Set(SOURCES.map((s) => s.id)).size).toBe(SOURCES.length);
    for (const source of SOURCES) {
      expect(source.cites.length).toBeGreaterThan(0);
      for (const cite of source.cites) expect(cite.url).toMatch(/^https:\/\//);
      for (const text of [source.finding, source.who, source.limit, source.choice]) expect(text.length).toBeGreaterThan(5);
    }
  });

  test('the words stay inside what the studies can carry', () => {
    const words = JSON.stringify([SOURCES, GOALS, STARTS, AGES, planRules(SAMPLE), planMoves(answers({ minutes: 45 }))]);
    expect(words).not.toMatch(/!|adds years|21 days|66 days|risk-free|clinically proven|guarantee|no need to see a doctor|strong evidence/i);
    for (const id of ['momma', 'arem', 'dunlop'] as const) { expect(sourceOf(id).finding).toMatch(/linked to/); expect(sourceOf(id).limit).toMatch(/link/); }
  });
});

describe('the plan', () => {
  test('uses only what someone has, and changes for the areas they named', () => {
    const names = (patch: Partial<Answers>) => planMoves(answers(patch)).map((m) => m.name);
    expect(names({ gear: [], care: [], place: 'home' })).toEqual(['Sit to stand', 'Hip bridge', 'Counter push-up', 'Backpack row', 'Calf raise', 'Lying arm and leg reach']);
    expect(names({ gear: ['dumbbells'], care: [] })[0]).toBe('Squat holding a weight');
    expect(names({ gear: ['dumbbells'], care: ['knees'] })[0]).toBe('Sit to stand');
    expect(planMoves(answers({ care: ['knees'] }))[0].care).toMatch(/careful with your knees/);
    // A movement ruled out by a careful area is never offered as a swap, and an earlier swap gives way and says so.
    expect(planMoves(answers({ care: ['knees'] }))[0].swaps).not.toContain('Supported squat');
    const later = planMoves(answers({ care: ['knees'] }), { legs: { name: 'Squat holding a weight' } })[0];
    expect([later.name, later.care]).toEqual(['Sit to stand', expect.stringMatching(/set aside/)]);
    expect(names({ place: 'both', gear: ['dumbbells'], care: [] })[0]).toBe('Squat holding a weight');
    expect(names({ goal: 'steady', minutes: 20 })[0]).toBe('Heel-to-toe walk');
    expect(planMoves(answers({ goal: 'muscle' }))[0].sets).toHaveLength(3);
    expect(names({ minutes: 20 })).toHaveLength(4);
    expect(names({ minutes: 45 })).toHaveLength(7);
  });

  test('holds for every combination of answers: nothing ruled out, nothing they do not own, the main areas covered, and the time it says', () => {
    const goals = ['everyday', 'steady', 'joints', 'muscle', 'return'] as const, starts = ['none', 'some', 'regular'] as const, places = ['home', 'gym', 'both'] as const, areas = CARE.map((c) => c.id);
    const gears: Answers['gear'][] = [[], ['dumbbells'], ['bands'], ['kettlebell'], ['dumbbells', 'bands', 'kettlebell']];
    const handsFull = /Squat holding|with weights|with two bags/, bent = /Squat holding|with weights|with two bags|Supported row|Backpack row|Hip hinge/, seconds: number[] = [];
    for (const goal of goals) for (const start of starts) for (const place of places) for (const gear of gears) for (const minutes of [20, 30, 45] as const) for (let mask = 0; mask < 2 ** areas.length; mask += 1) {
      const a = answers({ goal, start, place, gear, minutes, care: areas.filter((_, i) => mask & (1 << i)) }), moves = planMoves(a), list = moves.map((m) => m.name).join('|'), all = [list, ...moves.flatMap((m) => m.swaps)].join('|');
      const parts = moves.map((m) => m.part);
      if (!(['legs', 'hips', 'push', 'pull'] as const).every((part) => parts.includes(part))) throw new Error(`missing an area: ${list}`);
      if (new Set(parts).size !== parts.length || (goal === 'steady') !== (parts[0] === 'steady')) throw new Error(`order: ${list}`);
      if (a.care.includes('wrists') && handsFull.test(all)) throw new Error(`hands: ${all}`);
      if (a.care.includes('back') && bent.test(all)) throw new Error(`back: ${all}`);
      if (a.care.includes('balance') && /Step-up|Standing march|Walk with/.test(all)) throw new Error(`balance: ${all}`);
      if (place === 'home' && /machine|Leg press|cable/i.test(all)) throw new Error(`equipment: ${all}`);
      if (mask === 0) seconds.push((5 * 60 + moves.reduce((n, m) => n + 45 + m.sets.reduce((k, x) => k + x.reps * (m.unit === 'steps' ? 1 : 4) + restFor(a), 0), 0) - restFor(a)) / 60 / minutes);
    }
    // Warm-up, sets, rests and moving between movements come to about the time the plan states.
    expect(Math.min(...seconds)).toBeGreaterThan(0.85);
    expect(Math.max(...seconds)).toBeLessThan(1.2);
  });

  test('names a source for each choice, or says it is a judgment', () => {
    const rules = planRules(SAMPLE);
    expect(rules.filter((r) => r.source === null).map((r) => r.id)).toEqual(['reps', 'rest']);
    expect(rules.find((r) => r.id === 'reps')?.why).toMatch(/own starting judgment/);
    expect(weekNote(answers({ days: [0] })).source).toBe('arem');
    expect(weekNote(answers({ days: [0, 3] })).source).toBe('who');
  });

  test('holds the first workout back when an answer calls for advice', () => {
    expect(holdFirst(SAMPLE)).toBe(false);
    expect(holdFirst(answers({ symptoms: true }))).toBe(true);
    expect(holdFirst(answers({ condition: true }))).toBe(true);
    expect(holdFirst(answers({ care: ['back'], changing: 'unsure' }))).toBe(true);
    expect(ready('safety', INITIAL)).toBe('Answer both, or skip.');
  });

  test('lists sessions on the chosen days, never today', () => {
    const monday = new Date(2026, 0, 5), next = upcoming(answers({ days: [0, 3] }), monday);
    expect(next.map((n) => n.label)).toEqual(['Thursday, January 8', 'Monday, January 12', 'Thursday, January 15']);
  });
});

describe('the flow', () => {
  test('opens at the welcome, asks before it moves on, and keeps answers going back', async () => {
    await open();
    expect(screen.getByTestId('sources-step-welcome')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sources-continue'));
    await fireEvent.press(screen.getByTestId('sources-continue'));
    expect(screen.getByTestId('sources-continue').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('sources-goal-steady'));
    await fireEvent.press(screen.getByTestId('sources-continue'));
    expect(screen.getByTestId('sources-step-start')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sources-back'));
    expect(screen.getByTestId('sources-goal-steady').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('an answer opens the study behind it, and the page comes back', async () => {
    await open('goal');
    await fireEvent.press(screen.getByTestId('sources-goal-everyday'));
    await fireEvent.press(screen.getByTestId('sources-open-peterson', { includeHiddenElements: true }));
    expect(screen.getByTestId('sources-study-peterson')).toBeTruthy();
    expect(screen.getAllByText(sourceOf('peterson').finding).length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('sources-back-to-page'));
    expect(screen.getByTestId('sources-step-goal')).toBeTruthy();
  });

  test('an answer can be taken back, skipping keeps the rest, and the skipped questions are named before the workout', async () => {
    await open('safety');
    expect(screen.queryByTestId('sources-skip')).toBeNull();
    await fireEvent.press(screen.getByTestId('sources-condition-no'));
    await fireEvent.press(screen.getByTestId('sources-skip'));
    expect(screen.getByTestId('sources-step-missed')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sources-back'));
    expect(screen.getByTestId('sources-symptoms-no').props.accessibilityState).toMatchObject({ checked: true });
    for (const id of ['condition-no', 'condition-yes']) expect(screen.getByTestId(`sources-${id}`).props.accessibilityState).toMatchObject({ checked: false });
    for (const id of ['sources-skip', 'sources-continue', 'sources-continue', 'sources-continue']) await fireEvent.press(screen.getByTestId(id));
    expect(screen.getByText('You have not answered both safety questions')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sources-answer-safety'));
    await fireEvent.press(screen.getByTestId('sources-condition-no'));
    await fireEvent.press(screen.getByTestId('sources-continue'));
    expect(screen.getByTestId('sources-step-begin')).toBeTruthy();
    expect(screen.queryByText('You have not answered both safety questions')).toBeNull();
  });

  test('the first workout waits for consent and a confirmation that lists it', async () => {
    await open('begin');
    expect(screen.getByTestId('sources-first-workout').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('sources-agree'));
    await fireEvent.press(screen.getByTestId('sources-first-workout'));
    expect(screen.getByTestId('sources-confirm')).toBeTruthy();
    expect(screen.queryByTestId('sources-workout')).toBeNull();
    await fireEvent.press(screen.getByTestId('sources-confirm-close'));
    expect(screen.queryByTestId('sources-confirm')).toBeNull();
  });

  test('a change in the plan shows where it happened, with Undo beside it', async () => {
    await open('plan');
    await fireEvent.press(screen.getByTestId('sources-move-hips'));
    await fireEvent.press(screen.getByTestId('sources-swap-hips-Hip bridge'));
    expect(screen.queryByText('Hip hinge with weights', { exact: true })).toBeTruthy();
    expect(screen.getByLabelText(/^Hip bridge\. /)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sources-undo-hips'));
    expect(screen.getByLabelText(/^Hip hinge with weights\. /)).toBeTruthy();
  });

  test('a doctor’s yes covers only the answers it was given for, and stopping unwell holds the next workout', async () => {
    await open('begin');
    await fireEvent.press(screen.getByTestId('sources-agree'));
    await fireEvent.press(screen.getByTestId('sources-begin-answers'));
    await fireEvent.press(screen.getByTestId('sources-answer-care'));
    await fireEvent.press(screen.getByTestId('sources-changing-yes'));
    await fireEvent.press(screen.getByTestId('sources-continue'));
    await fireEvent.press(screen.getByTestId('sources-cleared'));
    expect(screen.getByTestId('sources-first-workout').props.accessibilityState).toMatchObject({ disabled: false });
    await fireEvent.press(screen.getByTestId('sources-begin-answers'));
    await fireEvent.press(screen.getByTestId('sources-answer-safety'));
    await fireEvent.press(screen.getByTestId('sources-symptoms-yes'));
    await fireEvent.press(screen.getByTestId('sources-continue'));
    expect(screen.getByTestId('sources-first-workout').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('sources-cleared'));
    await fireEvent.press(screen.getByTestId('sources-first-workout'));
    await fireEvent.press(screen.getByTestId('sources-confirm-start'));
    await fireEvent.press(screen.getByTestId('sources-workout-start'));
    await fireEvent.press(screen.getByTestId('sources-workout-pause'));
    await fireEvent.press(screen.getByTestId('sources-workout-unwell'));
    await fireEvent.press(screen.getByTestId('sources-workout-stop', { includeHiddenElements: true }));
    await fireEvent.press(screen.getByTestId('sources-workout-done'));
    expect(screen.getByTestId('sources-first-workout').props.accessibilityState).toMatchObject({ disabled: true });
  });

  test('on a full-size phone the edge of the study shows under the question, and changes with the answer', async () => {
    await open('goal');
    await fireEvent(screen.getByTestId('onboarding-sources'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } } });
    await fireEvent.press(screen.getByTestId('sources-goal-everyday'));
    expect(screen.getByLabelText('24–33%, stronger, at 50 and over. Open Peterson 2010')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sources-goal-muscle'));
    await fireEvent.press(screen.getByTestId('sources-peek'));
    expect(screen.getByTestId('sources-study-marzuca')).toBeTruthy();
  });

  test('the workout starts only when asked, and a logged set can be undone', async () => {
    await open('workout');
    expect(screen.queryByTestId('sources-workout-log')).toBeNull();
    await fireEvent.press(screen.getByTestId('sources-workout-start'));
    await fireEvent(screen.getByTestId('sources-workout-sets'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 342, height: 180 } } });
    await fireEvent.press(screen.getByTestId('sources-workout-log'));
    expect(screen.getByText('Set 1 logged')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sources-workout-undo'));
    expect(screen.queryByText('Set 1 logged')).toBeNull();
    expect(screen.getByLabelText('Log set 1')).toBeTruthy();
  });
});
