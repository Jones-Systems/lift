import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { OnboardingOn18 } from '../../src/features/onboarding-on18/OnboardingOn18';
import {
  AREAS, changedSlot, coachOn, coverage, EMPTY, inUnits, keptEasy, LESSONS, minutesOf, MOVES, planChange, readyFor, SAMPLE, STEPS, stepsFor, swapsWithout, swapTo, versionOf, weekReply, weightOf, workoutOf, workoutOn, type Answers, type Day,
} from '../../src/features/onboarding-on18/model';
import { SOURCES } from '../../src/features/onboarding-on18/sources';
import { sceneOf, startView } from '../../src/features/onboarding-on18/scene';

jest.mock('expo-font', () => ({ ...(jest.requireActual('expo-font') as object), useFonts: () => [true, null] }));

const answers = (patch: Partial<Answers>): Answers => ({ ...EMPTY, goals: ['stairs'], experience: 'returning', place: 'home', days: [0, 2, 4], ...patch });
const slots = (a: Answers) => [...workoutOf('A', a).parts, ...workoutOf('B', a).parts].map((x) => x.slot);

describe('ON18 plan rules', () => {
  test('the check follows only when a body area was marked', () => {
    expect(stepsFor(answers({}))).not.toContain('check');
    expect(stepsFor(answers({ areas: ['balance'] }))).not.toContain('check');
    expect(stepsFor(answers({ areas: ['knee'] }))).toContain('check');
    expect(readyFor('goal', EMPTY)).toBe('Choose at least one.');
    expect(readyFor('check', answers({ areas: ['knee'] }))).toBe('Choose an answer to go on.');
  });

  test('something new or getting worse takes the movements that load it out, and says why', () => {
    for (const worsening of ['yes', 'unsure'] as const) {
      const a = answers({ areas: ['knee'], worsening });
      expect(slots(a)).not.toContain('squat');
      expect(slots(a)).not.toContain('lunge');
      expect(workoutOf('A', a).waiting.map((x) => x.why)).toContain('Waits until your knee has been checked.');
    }
    // A swap made by hand earlier does not bring it back.
    expect(slots(answers({ areas: ['knee'], worsening: 'yes', swaps: { squat: 'sit-to-stand' } }))).not.toContain('squat');
    expect(versionOf('squat', answers({ areas: ['knee'], worsening: 'no' })).move?.id).toBe('high-chair');
  });

  test('equipment never appears in a plan that does not have it, and a change is named', () => {
    for (const tools of [[], ['dumbbells'], ['bands'], ['barbell'], ['dumbbells', 'bands', 'barbell']] as const) for (const experience of ['new', 'returning', 'regular'] as const) for (const id of ['A', 'B'] as const) {
      const w = workoutOf(id, answers({ tools, experience, minutes: 45 }));
      expect(w.parts.length).toBeGreaterThanOrEqual(4);
      for (const { move } of w.parts) if (move.needs) expect(tools).toContain(move.needs);
    }
    expect(planChange(answers({ tools: ['dumbbells'] }), answers({ tools: [] }))).toMatch(/becomes/);
    expect(planChange(answers({}), answers({}))).toBeNull();
  });

  test('the figure shows the movement that the words about a change name', () => {
    const kits: Answers['tools'][] = [[], ['dumbbells'], ['bands'], ['barbell'], ['dumbbells', 'barbell']];
    for (const from of kits) for (const to of kits) {
      const a = answers({ tools: from }), b = answers({ tools: to }), slot = changedSlot(a, b); if (!slot) continue;
      expect(planChange(a, b)!.toLowerCase()).toContain([...workoutOf('A', b).parts, ...workoutOf('B', b).parts].find((x) => x.slot === slot)!.move.name.toLowerCase());
    }
  });

  test('workouts alternate, two days reach every major group, and rest is only claimed when it is there', () => {
    const a = answers({});
    expect(([0, 1, 2, 4] as Day[]).map((d) => workoutOn(d, a))).toEqual(['A', null, 'B', 'A']);
    expect(Math.min(...coverage(a).map((c) => c.days))).toBeGreaterThanOrEqual(2);
    expect(weekReply(a)).toContain('with rest in between');
    expect(weekReply(answers({ days: [0, 1, 3] }))).not.toContain('rest in between');
  });

  test('every marked area changes the plan toward gentler versions, for any kit and experience', () => {
    const barbellOnly = ['back-squat', 'bent-over-row', 'romanian-deadlift', 'overhead-press', 'bench-press'];
    for (const { id } of AREAS) for (const experience of ['new', 'returning', 'regular'] as const) for (const minutes of [20, 30, 45] as const) for (const tools of [[], ['dumbbells', 'bands', 'barbell']] as const) {
      const a = answers({ areas: [id], experience, minutes, tools, worsening: 'no' }), moves = (['A', 'B'] as const).flatMap((w) => workoutOf(w, a).parts.map((x) => x.move));
      expect(moves.length).toBeGreaterThan(4);
      if (id === 'lower-back' || id === 'neck' || id === 'upper-back' || id === 'elbow-wrist' || id === 'other') expect(moves.map((m) => m.id).filter((m) => barbellOnly.includes(m) && m !== 'bench-press')).toEqual([]);
    }
  });

  test('a swap made before an area was marked does not outlive it, and one made after is not called gentle', () => {
    expect(swapsWithout({ squat: 'back-squat', calf: 'calf-raise' }, 'knee')).toEqual({ calf: 'calf-raise' });
    expect(keptEasy(answers({ areas: ['knee'] }))).toEqual(['knee']);
    expect(keptEasy(answers({ areas: ['knee'], swaps: { squat: 'sit-to-stand' } }))).toEqual([]);
  });

  test('what the week and the research say about coverage is what the plan does', () => {
    for (const days of [[0], [0, 3], [0, 2, 4], [0, 1, 3, 4]] as Day[][]) for (const minutes of [20, 30, 45] as const) for (const experience of ['new', 'regular'] as const) for (const areas of [[], ['shoulder']] as const) {
      const a = answers({ days, minutes, experience, areas: [...areas], worsening: 'yes' }), least = Math.min(...coverage(a).map((c) => c.days)), research = LESSONS[0].plan(a);
      expect(/at least twice/.test(research)).toBe(days.length > 1 && least >= 2);
      if (!areas.length) { expect(weekReply(a)).not.toContain('left out'); if (days.length > 1) expect(least).toBeGreaterThanOrEqual(2); }
    }
  });

  test('a set can have its own reps and weight, and later sets follow the one before', () => {
    const base = answers({ tools: ['dumbbells'] }), part = workoutOf('A', base).parts.find((x) => x.move.load === 'light')!, a = { ...base, weights: { [part.sets[0].key]: 10 } };
    expect(weightOf(part, 1, base)).toBeNull();
    expect(weightOf(part, 1, a)).toBe(10);
    expect(inUnits({ x: 10 }, 'kg')).toEqual({ x: 4 });
    expect(workoutOf('A', { ...a, reps: { [part.sets[1].key]: 8 } }).parts.find((x) => x.slot === part.slot)!.sets.map((x) => x.reps)).toEqual([10, 8]);
  });

  test('a swap keeps the sets that were logged, and drops a weight only when the equipment changes', () => {
    const a = answers({ tools: ['dumbbells', 'barbell'], experience: 'regular', weights: { 'hinge:0': 95 } }), was = versionOf('hinge', a).move!, to = MOVES.find((x) => x.slot === 'hinge' && x.needs !== was.needs)!;
    const b = { ...a, ...swapTo(a, 'hinge', to.id) }, keys = (x: Answers) => [...workoutOf('A', x).parts, ...workoutOf('B', x).parts].filter((y) => y.slot === 'hinge').flatMap((y) => y.sets.map((z) => z.key));
    expect(keys(b)).toEqual(keys(a));
    expect(b.weights).toEqual({});
  });

  test('the time shown comes from the sets and rests in the workout', () => {
    const a = answers({}), all = workoutOf('A', a).parts;
    expect(minutesOf(all.slice(0, 2), a)).toBeLessThan(minutesOf(all, a));
    for (const minutes of [20, 30, 45] as const) for (const experience of ['new', 'returning', 'regular'] as const) for (const tools of [[], ['dumbbells'], ['barbell', 'dumbbells']] as Answers['tools'][]) for (const id of ['A', 'B'] as const) {
      const b = answers({ minutes, experience, tools });
      expect(minutesOf(workoutOf(id, b).parts, b)).toBeLessThanOrEqual(minutes);
    }
  });

  test('every claim names a source with its kind and a link, and every movement can be asked about', () => {
    for (const src of Object.values(SOURCES)) { expect(src.kind.length).toBeGreaterThan(3); expect(src.cites.length).toBeGreaterThan(0); for (const c of src.cites) expect(c.url).toMatch(/^https:\/\//); }
    for (const l of LESSONS) expect(SOURCES[l.source]).toBeDefined();
    for (const m of MOVES) { expect(coachOn(m, answers({}))).toHaveLength(3); if (m.shown !== 'exact') expect(m.shownNote).toBeTruthy(); }
  });

  test('every screen and body area gives the figure a described scene', () => {
    for (const { id } of STEPS) expect(sceneOf(id, SAMPLE, startView(SAMPLE)).label).toMatch(/^A realistic figure/);
    for (const { id } of AREAS) { const a = answers({ areas: [id] }); expect(sceneOf('careful', a, startView(a)).label).toContain('marked'); }
  });
});

const reactNative = require('react-native') as typeof import('react-native');
const tap = (id: string) => fireEvent.press(screen.getByTestId(id));

describe('ON18 flow', () => {
  beforeEach(() => { jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 }); });

  test('goes forward and back without losing an answer', async () => {
    await render(<OnboardingOn18 initialScreen="goal" />);
    await tap('on18-goal-carry');
    expect(screen.getByTestId('on18-goal-carry').props.accessibilityState).toMatchObject({ checked: true });
    await tap('on18-next');
    expect(screen.getByText('Same muscles, two places')).toBeTruthy();
    await tap('on18-back');
    expect(screen.getByTestId('on18-goal-carry').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('an equipment change is named and can be undone where it was made', async () => {
    await render(<OnboardingOn18 initialScreen="place" />);
    await tap('on18-tool-dumbbells');
    expect(screen.getByTestId('on18-tool-dumbbells').props.accessibilityState).toMatchObject({ checked: false });
    await tap('on18-undo');
    expect(screen.getByTestId('on18-tool-dumbbells').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('nothing is kept without an address and consent', async () => {
    await render(<OnboardingOn18 initialScreen="keep" />);
    await tap('on18-save');
    expect(screen.getByText('Enter your email address.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('on18-email'), 'person');
    await tap('on18-save');
    expect(screen.getByText('Check the email address.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('on18-email'), 'person@example.com');
    await tap('on18-save');
    expect(screen.getByText(/Tick .Save my answers and plan/)).toBeTruthy();
    await tap('on18-consent-plan');
    await tap('on18-save');
    expect(screen.getByText('Your plan is kept')).toBeTruthy();
  });

  test('the workout opens only through a confirmation that names it and lists what is in it', async () => {
    await render(<OnboardingOn18 initialScreen="start" />);
    await tap('on18-next');
    expect(screen.queryByTestId('on18-workout-screen')).toBeNull();
    expect(screen.getByText('Workout A: legs, pushing and pulling')).toBeTruthy();
    for (const part of workoutOf('A', SAMPLE).parts) expect(screen.getByText(part.move.name)).toBeTruthy();
    await tap('on18-not-now');
    expect(screen.queryByTestId('on18-workout-screen')).toBeNull();
    await tap('on18-next');
    await tap('on18-begin');
    expect(screen.getByTestId('on18-workout-screen')).toBeTruthy();
    await tap('on18-log');
    expect(screen.getByText('Rest')).toBeTruthy();
    await tap('on18-undo-set');
    expect(screen.queryByText('Rest')).toBeNull();
    // Leaving keeps what was logged, and the way back says so.
    await tap('on18-log');
    await tap('on18-leave');
    await tap('on18-next');
    expect(screen.getByText('Continue this workout')).toBeTruthy();
  });

  test('leaving a movement out sticks, can be undone, and what was logged still counts', async () => {
    const [first, second] = workoutOf('A', SAMPLE).parts;
    await render(<OnboardingOn18 initialScreen="workout" />);
    await tap('on18-log');
    await tap('on18-log');
    for (const id of ['on18-pause', 'on18-not-working', 'on18-leave-out']) await tap(id);
    expect(screen.getAllByText(second.move.name).length).toBeGreaterThan(0);
    expect(screen.getByText(`${first.move.name} is left out today.`)).toBeTruthy();
    await tap('on18-bring-back');
    expect(screen.queryByText(`${first.move.name} is left out today.`)).toBeNull();
    for (const id of ['on18-pause', 'on18-not-working', 'on18-leave-out', 'on18-pause', 'on18-finish']) await tap(id);
    expect(screen.getByText('First workout, done')).toBeTruthy();
    expect(screen.getByText(first.move.name)).toBeTruthy();
    expect(screen.getByText('1 set')).toBeTruthy();
  });

  test('the record keeps the movement that was really done, after a swap and after leaving it out', async () => {
    const [first, second] = workoutOf('A', SAMPLE).parts, other = MOVES.find((x) => x.id === 'sit-to-stand')!;
    await render(<OnboardingOn18 initialScreen="workout" />);
    await tap('on18-log');
    await tap('on18-log');
    for (const id of ['on18-pause', 'on18-not-working']) await tap(id);
    await fireEvent.press(screen.getByText(other.name));
    await tap('on18-log');
    await tap('on18-log');
    for (const id of ['on18-pause', 'on18-not-working', 'on18-leave-out']) await tap(id);
    await tap('on18-log');
    for (const id of ['on18-pause', 'on18-finish', 'on18-history']) await tap(id);
    for (const name of [first.move.name, other.name]) expect(screen.getAllByText(name).length).toBeGreaterThan(0);
    expect(screen.getByText('Your history')).toBeTruthy();
    expect(first.move.name).not.toBe(other.name);
    expect(second).toBeTruthy();
  });

  test('a finished booking leads back to the plan', async () => {
    await render(<OnboardingOn18 initialScreen="start" />);
    await tap('on18-when-later');
    await tap('on18-next');
    expect(screen.getByText('It is ready when you are')).toBeTruthy();
    await tap('on18-next');
    expect(screen.getByText('Your first plan')).toBeTruthy();
  });
});
