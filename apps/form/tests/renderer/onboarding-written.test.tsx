import { describe, expect, test } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { ASK, reasons, RED_FLAGS, rulesFor, sentence, STOPS } from '../../src/features/onboarding-written/copy';
import { hasFigure, movement } from '../../src/features/onboarding-written/figure/movements';
import {
  choicesFor, doseText, EMPTY, firstWorkout, MOVES, needsClinician, nextScreen, pickArea, pickGoal, previousScreen, QUESTIONS, SAMPLE, upcoming, warmUp, warmUpMinutes, weightUsed, type Answers,
} from '../../src/features/onboarding-written/model';
import { SOURCES } from '../../src/features/onboarding-written/sources';
import { WrittenOnboarding } from '../../src/features/onboarding-written/WrittenOnboarding';

const answers = (patch: Partial<Answers>): Answers => ({ ...SAMPLE, ...patch });
const names = (a: Answers) => firstWorkout(a).map((row) => row.move.name);

describe('written onboarding rules', () => {
  test('asks about change only when an area was named, going forward and back', () => {
    expect(nextScreen('careful', answers({ areas: [] }))).toBe('health');
    expect(nextScreen('careful', answers({ areas: ['back'] }))).toBe('change');
    expect(previousScreen('health', answers({ areas: [] }))).toBe('careful');
  });

  test('a third goal takes the place of the second, and clearing every area clears its follow-up', () => {
    expect(pickGoal(answers({ goals: ['everyday', 'family'] }), 'muscle')).toEqual({ goals: ['everyday', 'muscle'] });
    expect(pickArea(answers({ areas: ['knees'], change: 'yes' }), 'knees')).toMatchObject({ areas: [], change: null });
  });

  test('every movement in a plan fits the equipment that was named', () => {
    for (const kit of [['none'], ['bands'], ['dumbbells'], ['machines'], ['barbell'], ['chair']] as Answers['kit'][]) {
      for (const row of firstWorkout(answers({ kit, minutes: 60 }))) {
        expect(row.move.needs.every((need) => kit.includes(need))).toBe(true);
        for (const other of choicesFor(answers({ kit }), row.slot)) expect(other.slot).toBe(row.slot);
      }
    }
    expect(names(answers({ kit: ['none'], areas: [], minutes: 20 }))).toContain('Bodyweight squat');
  });

  test('the first goal decides what the workout opens with', () => {
    const opens = (goal: Answers['goals'][number]) => firstWorkout(answers({ goals: [goal], minutes: 20 })).map((row) => row.slot);
    expect(opens('everyday')[0]).toBe('squat');
    expect(opens('family')[0]).toBe('hinge');
    expect(opens('independent')).toContain('calf');
    expect(opens('muscle')).not.toContain('calf');
  });

  test('a worsening area holds only the movements that load it, and asks for a clinician first', () => {
    const a = answers({ areas: ['knees'], change: 'yes' });
    expect(firstWorkout(a).filter((row) => row.held).map((row) => row.slot)).toEqual(['squat']);
    expect(needsClinician(a)).toBe(true);
    expect(needsClinician(answers({ health: 'known' }))).toBe(true);
    expect(needsClinician(SAMPLE)).toBe(false);
  });

  test('balance that has changed holds the standing movements, and the page says how many', () => {
    const a = answers({ areas: ['balance'], change: 'yes' }), waiting = firstWorkout(a).filter((row) => row.held);
    expect(waiting.map((row) => row.move.id)).toEqual(['chair-squat', 'dumbbell-row', 'dumbbell-rdl', 'wall-calf']);
    expect(reasons('change', a)[0].text).toContain('four movements on hold');
    expect(warmUp(a).map((step) => step.id)).toEqual(['arms']);
  });

  test('the care text describes the movements that are really in the plan, for every area', () => {
    const bare = reasons('careful', answers({ kit: ['none'], areas: ['shoulders', 'wrists', 'neck', 'back', 'ankles'] }))[0].text;
    expect(bare).not.toMatch(/dumbbell|on the floor, which/);
    for (const word of ['shoulders', 'wrists', 'overhead', 'back', 'wall']) expect(bare).toContain(word);
  });

  test('the warm-up adds up to the minutes that are promised, and weight is only asked for when it is used', () => {
    expect((['35', '55', '65'] as const).map((age) => warmUpMinutes(answers({ age })))).toEqual([5, 7, 8]);
    expect(warmUp(answers({ age: '65' })).map((step) => step.id)).toContain('balance');
    expect(weightUsed(answers({ start: 'regular' }))).toBe(false);
    expect(weightUsed(answers({ kit: ['bands'] }))).toBe(false);
  });

  test('sets can carry their own repetitions and weight, and bodyweight never gets a number', () => {
    const row = (a: Answers, slot: string) => firstWorkout(a).find((x) => x.slot === slot)!;
    expect(doseText(row(SAMPLE, 'pull').sets)).toBe('2 sets of 8, 10 lb each');
    expect(doseText(row(answers({ reps: { 'pull:1': 6 }, loads: { 'pull:1': 15 } }), 'pull').sets)).toBe('2 sets of 8 and 6, 10 and 15 lb each');
    expect(doseText(row(answers({ loads: { 'squat:0': 40 } }), 'squat').sets)).toBe('2 sets of 10, bodyweight');
    expect(doseText(row(answers({ weight: null }), 'pull').sets)).toBe('2 sets of 8, light dumbbells');
  });

  test('the first training day is never earlier than tomorrow', () => {
    const monday = new Date(2026, 11, 28);
    expect(upcoming(SAMPLE, monday).map((x) => x.date.getDate())).toEqual([31, 4, 7]);
  });

  test('every claim points at a listed source, and a named figure shows its own movement', () => {
    const cited = [...QUESTIONS.flatMap((q) => reasons(q, SAMPLE)), ...STOPS, ...rulesFor(SAMPLE)].flatMap((x) => (x.source ? [x.source] : []));
    expect(cited.length).toBeGreaterThan(5);
    for (const id of cited) { expect(SOURCES[id].url).toMatch(/^https:\/\//); expect(SOURCES[id].limit.length).toBeGreaterThan(0); }
    for (const move of MOVES) if (move.figure && hasFigure(move.figure)) expect(move.figure).toBe(move.id);
  });

  test('a bodyweight movement is never shown with weights in its hands', () => {
    for (const move of MOVES.filter((x) => x.load === 'body' && x.figure)) {
      const { load } = movement(move.figure!)!.exercise as { load?: { kind: string } };
      expect(`${move.id}: ${load?.kind ?? 'none'}`).not.toMatch(/dumbbell|barbell/);
    }
  });

  test('every question writes a sentence, sensitive ones say why they can be skipped, and nothing shouts', () => {
    for (const q of QUESTIONS) expect(sentence(q, SAMPLE).length).toBeGreaterThan(0);
    for (const q of ['careful', 'health', 'body'] as const) expect(ASK[q].why).toMatch(/skip/);
    const words = JSON.stringify([ASK, STOPS, RED_FLAGS, SOURCES, QUESTIONS.map((q) => [sentence(q, SAMPLE), reasons(q, SAMPLE)])]);
    expect(words).not.toMatch(/!/);
  });
});

describe('written onboarding page', () => {
  test('begins with no answers, and a tapped answer is written into the line', async () => {
    await render(<WrittenOnboarding />);
    expect(EMPTY.goals).toEqual([]);
    await fireEvent.press(screen.getByTestId('written-begin'));
    await fireEvent.press(screen.getByTestId('written-goal-everyday'));
    expect(screen.getByTestId('written-sentence').props.accessibilityLabel).toMatch(/everyday strength/);
    await fireEvent.press(screen.getByTestId('written-goal-everyday'));
    expect(screen.getByTestId('written-sentence').props.accessibilityLabel).not.toMatch(/everyday strength/);
  });

  test('the first workout waits for a confirmation that lists what is in it', async () => {
    await render(<WrittenOnboarding initialScreen="plan" />);
    expect(screen.queryByTestId('written-log')).toBeNull();
    await fireEvent.press(screen.getByTestId('written-look-over'));
    const sheet = within(screen.getByTestId('written-confirm'));
    for (const name of names(SAMPLE)) expect(sheet.getByText(name)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('written-start'));
    expect(screen.queryByTestId('written-log')).toBeNull();
    await fireEvent.press(screen.getByTestId('written-warm-done'));
    await fireEvent.press(screen.getByTestId('written-log'));
    await fireEvent.press(screen.getByTestId('written-hurts'));
    await fireEvent.press(screen.getByTestId('written-hurt-skip'));
    expect(screen.getByLabelText('Dumbbell row')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('written-first-undo'));
    expect(screen.getByLabelText('Squat to a chair')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('written-end'));
    await fireEvent.press(screen.getByTestId('written-felt-fine'));
    await fireEvent.press(screen.getByTestId('written-finish'));
    expect(screen.getByTestId('written-done').props.accessibilityLabel).toMatch(/1 set\. It felt fine\./);
  });
});
