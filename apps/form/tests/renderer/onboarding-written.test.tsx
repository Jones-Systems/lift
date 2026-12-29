import { describe, expect, test } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { ASK, reasons, RED_FLAGS, rulesFor, sentence, stopFor, STOPS } from '../../src/features/onboarding-written/copy';
import { hasFigure, movement } from '../../src/features/onboarding-written/figure/movements';
import {
  choicesFor, doseText, EMPTY, firstWorkout, changeOpen, gentler, heldCount, movedText, MOVES, needsClinician, nextScreen, pickArea, pickChange, pickGoal, pickHealth, previousScreen, QUESTIONS, rather, restore, restoreMove, SAMPLE, sessionMinutes, upcoming, warmUp, warmUpMinutes, weightUsed, type Answers,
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
    expect(firstWorkout(a).filter((row) => row.held).map((row) => row.slot)).toEqual(['squat', 'calf']);
    expect(needsClinician(a)).toBe(true);
    expect(needsClinician(answers({ health: 'known' }))).toBe(true);
    expect(needsClinician(SAMPLE)).toBe(false);
  });

  test('balance that has changed holds the standing movements, and the page says how many', () => {
    const a = answers({ areas: ['balance'], change: 'yes' }), waiting = firstWorkout(a).filter((row) => row.held);
    expect(waiting.map((row) => row.move.id)).toEqual(['chair-squat', 'dumbbell-row', 'dumbbell-rdl', 'wall-calf']);
    expect(reasons('change', a)[0].text).toContain('four movements on hold');
    expect(warmUp(a).map((step) => step.id)).toEqual(['arms', 'easy']);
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

  test('a newly named area opens the question about change again, and removing one keeps the answer', () => {
    const known = answers({ areas: ['knees'], change: 'no' });
    expect(pickArea(known, 'hips')).toMatchObject({ areas: ['knees', 'hips'], change: null });
    expect(pickArea({ ...known, areas: ['knees', 'hips'] }, 'hips')).toMatchObject({ areas: ['knees'], change: 'no' });
  });

  test('only an area that was checked comes off hold', () => {
    const a = answers({ areas: ['knees', 'hips'], change: 'yes' }), held = (x: Answers) => firstWorkout(x).filter((row) => row.held).map((row) => row.slot);
    expect(held(a)).toEqual(['squat', 'pull', 'hinge', 'calf']);
    expect(held({ ...a, cleared: ['hips'] })).toEqual(['squat', 'calf']);
    expect(needsClinician({ ...a, cleared: ['hips'] })).toBe(true);
    expect(needsClinician({ ...a, cleared: ['hips', 'knees'] })).toBe(false);
    expect(needsClinician(answers({ health: 'symptoms', cleared: ['knees'] }))).toBe(true);
  });

  test('a new answer about change or health is not covered by an earlier check', () => {
    const a = answers({ change: 'yes', health: 'known', cleared: ['knees', 'health'] });
    expect(pickChange(a, 'yes')).toMatchObject({ cleared: ['health'] });
    expect(pickHealth(a, 'symptoms')).toMatchObject({ cleared: ['knees'] });
    expect(needsClinician({ ...a, ...pickHealth(a, 'symptoms') })).toBe(true);
    expect(rather('careful', a)).toMatchObject({ areas: [], change: null, areasPrivate: true });
  });

  test('what waits is decided movement by movement, and there is always a warm-up when something can be done', () => {
    const held = (areas: Answers['areas'], patch: Partial<Answers> = {}) => firstWorkout(answers({ areas, change: 'yes', minutes: 60, ...patch })).filter((row) => row.held).map((row) => row.move.id);
    expect(held(['hips'])).toContain('dumbbell-row');
    expect(held(['wrists'])).toEqual(expect.arrayContaining(['dumbbell-squat', 'dumbbell-row', 'floor-press', 'dumbbell-rdl', 'biceps-curl']));
    for (const areas of [['hips'], ['balance'], ['knees', 'shoulders', 'back'], ['knees'], ['neck', 'wrists']] as Answers['areas'][]) for (const kit of [['none'], ['dumbbells', 'chair'], ['machines']] as Answers['kit'][]) {
      const a = answers({ areas, change: 'yes', kit }), rows = firstWorkout(a);
      if (rows.some((row) => !row.held)) expect(warmUpMinutes(a)).toBeGreaterThanOrEqual(3);
      for (const row of rows.filter((x) => !x.held)) for (const other of choicesFor(a, row.slot)) expect(firstWorkout({ ...a, swaps: { [row.slot]: other.id } }).find((x) => x.slot === row.slot)!.held).toBe(false);
    }
  });

  test('undo puts back one question or one movement, never what was changed since', () => {
    const was = answers({}), now = answers({ days: ['mon', 'thu', 'sat'], swaps: { push: 'counter-push-up' }, loads: { 'squat:0': 15, 'push:0': 20 } });
    expect(restore('week', now, was)).toEqual({ ...now, days: ['mon', 'thu'] });
    expect(restoreMove('push', now, was)).toEqual({ ...now, swaps: {}, loads: { 'squat:0': 15 } });
    expect(restoreMove('push', { ...now, unit: 'kg', loads: {} }, { ...was, loads: { 'push:0': 15 } }).loads).toEqual({});
  });

  test('a plan without weights does not talk about weights, and a regular is not called a learner', () => {
    const bare = answers({ kit: ['none'], start: 'new' });
    expect(sentence('start', bare).map((x) => x.t).join(' ')).not.toMatch(/light weights/);
    expect(stopFor(0, bare).text).not.toMatch(/weights/);
    expect(stopFor(0, answers({ start: 'regular' })).lead[1].t).not.toMatch(/learning/);
  });

  test('when a movement hurts, only easier ones that respect the sore areas are offered', () => {
    const all: Answers['kit'] = ['dumbbells', 'bands', 'chair', 'machines', 'barbell'], sore = answers({ kit: all, areas: ['knees'] });
    const [squat] = firstWorkout(sore).filter((row) => row.slot === 'squat');
    expect(gentler(sore, 'squat', squat.move)).toEqual([]);
    const push = MOVES.find((x) => x.id === 'floor-press')!;
    expect(gentler(sore, 'push', push).map((x) => x.id)).toEqual(['counter-push-up']);
    expect(gentler(answers({ kit: ['machines'], areas: ['balance'], change: 'yes' }), 'push', MOVES.find((x) => x.id === 'chest-press')!)).toEqual([]);
    expect(choicesFor(answers({ kit: all, areas: ['back'] }), 'hinge').map((x) => x.id)).not.toContain('dumbbell-rdl');
  });

  test('no combination of answers leaves a hole or a wrong count in a sentence', () => {
    const wrong: string[] = [];
    for (const start of ['new', 'returning', 'regular'] as Answers['start'][]) for (const minutes of [20, 30, 45, 60] as Answers['minutes'][]) for (const kit of [['none'], ['dumbbells', 'chair'], ['machines'], ['bands'], ['dumbbells', 'machines', 'barbell']] as Answers['kit'][])
      for (const areas of [[], ['knees'], ['back', 'neck'], ['knees', 'back', 'hips', 'shoulders', 'neck', 'wrists', 'ankles', 'balance']] as Answers['areas'][]) for (const change of ['yes', 'no', 'unsure'] as Answers['change'][]) for (const age of ['35', '65', 'private'] as Answers['age'][]) {
        const a = answers({ start, minutes, kit, areas, change: areas.length ? change : null, age });
        const text = QUESTIONS.flatMap((q) => [...sentence(q, a).map((x) => x.t), ...reasons(q, a).map((x) => x.text)]).join(' | ');
        if (/undefined|null|NaN| {2}|now \.|\b0 minutes|\b1 minutes|, and \./.test(text)) wrong.push(text.slice(0, 200));
        if (heldCount(firstWorkout(a)) === firstWorkout(a).length && sessionMinutes(a) !== 0) wrong.push('time for nothing');
      }
    expect(wrong).toEqual([]);
  });

  test('a change on the plan says which movements it moved', () => {
    expect(movedText(answers({ areas: [] }), answers({ areas: ['knees'] }))).toBe('Dumbbell squat becomes squat to a chair.');
    expect(movedText(SAMPLE, SAMPLE)).toBeNull();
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
  test('leaving the workout keeps the logged sets, and a movement that hurt is marked in the plan', async () => {
    await render(<WrittenOnboarding initialScreen="first" />);
    await fireEvent.press(screen.getByTestId('written-warm-done'));
    await fireEvent.press(screen.getByTestId('written-log'));
    await fireEvent.press(screen.getByTestId('written-back'));
    await fireEvent.press(screen.getByTestId('written-go-on'));
    expect(screen.getByText(/1 of 10 sets/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('written-end'));
    await fireEvent.press(screen.getByTestId('written-felt-hurt'));
    await fireEvent.press(screen.getByTestId('written-hurt-was-squat'));
    await fireEvent.press(screen.getByTestId('written-finish'));
    expect(screen.getByLabelText(/Squat to a chair\. .*This one hurt/)).toBeTruthy();
  });

  test('a sore area added on the plan leads to the question about change', async () => {
    await render(<WrittenOnboarding initialScreen="plan" />);
    await fireEvent.press(screen.getByTestId('written-line-careful'));
    await fireEvent.press(screen.getByTestId('written-area-hips'));
    await fireEvent.press(screen.getByTestId('written-edit-done'));
    await fireEvent.press(screen.getByTestId('written-back'));
    await fireEvent.press(screen.getByTestId('written-continue'));
    expect(changeOpen(answers({ areas: ['knees', 'hips'], change: null }))).toBe(true);
    expect(screen.queryByTestId('written-look-over')).toBeNull();
    await fireEvent.press(screen.getByTestId('written-ask-change'));
    await fireEvent.press(screen.getByTestId('written-change-yes'));
    await fireEvent.press(screen.getByTestId('written-edit-done'));
    expect(screen.getByTestId('written-care')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('written-checked'));
    await fireEvent.press(screen.getByTestId('written-cleared-hips'));
    await fireEvent.press(screen.getByTestId('written-cleared-knees'));
    await fireEvent.press(screen.getByTestId('written-checked-done'));
    expect(screen.queryByTestId('written-care')).toBeNull();
  });
  test('symptoms added while a workout is open bring the reminder back before it goes on', async () => {
    await render(<WrittenOnboarding initialScreen="first" />);
    await fireEvent.press(screen.getByTestId('written-warm-done'));
    await fireEvent.press(screen.getByTestId('written-log'));
    await fireEvent.press(screen.getByTestId('written-back'));
    await fireEvent.press(screen.getByTestId('written-line-health'));
    await fireEvent.press(screen.getByTestId('written-health-symptoms'));
    await fireEvent.press(screen.getByTestId('written-edit-done'));
    await fireEvent.press(screen.getByTestId('written-go-on'));
    expect(screen.queryByTestId('written-log')).toBeNull();
    expect(screen.getByTestId('written-confirm-checked')).toBeTruthy();
  });
});
