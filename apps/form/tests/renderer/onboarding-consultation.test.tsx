import { describe, expect, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Consultation } from '../../src/features/onboarding-consultation/Consultation';
import {
  AGES, AREAS, available, buildSession, easedNote, EXPERIENCES, FIRST_ANSWERS, GEAR, MOVES, ready, route, ruledOut, SAMPLE_ANSWERS, shouldCheckFirst, upcoming, WANTS,
  type Answers, type Area, type Gear, type Place,
} from '../../src/features/onboarding-consultation/model';

const subsets = <X,>(items: readonly X[]): X[][] => items.reduce<X[][]>((all, x) => [...all, ...all.map((s) => [...s, x])], [[]]);

describe('the consultation’s plan', () => {
  test('never repeats an exercise, asks for missing equipment or includes what the answers rule out', () => {
    const problems = new Set<string>();
    for (const place of ['home', 'gym'] as Place[]) for (const gear of subsets(GEAR[place].map((g) => g.id).filter((g) => g !== 'none')) as Gear[][])
      for (const areas of subsets(AREAS.map((x) => x.id)).filter((x) => x.length < 4 || x.length === AREAS.length) as Area[][])
        for (const minutes of [20, 30, 45] as const) for (const { id: experience } of EXPERIENCES) for (const age of [AGES[0].id, AGES[3].id]) {
          const a: Answers = { ...SAMPLE_ANSWERS, place, gear: gear.length ? gear : ['none'], areas, minutes, experience, age };
          for (const id of ['A', 'B'] as const) {
            const { rows } = buildSession(id, a), ids = rows.map((r) => r.move.id);
            for (const need of [['legs', 'hinge'], ['push'], ['pull']]) if (!rows.some((r) => need.includes(r.slot))) problems.add(`no ${need[0]}: ${minutes} minutes, ${age}, ${areas.join()}`);
            if (new Set(ids).size !== ids.length) problems.add(`repeat: ${ids.join()} for ${areas.join()}`);
            for (const row of rows) for (const move of [row.move, ...row.options]) {
              if (!available(move, a)) problems.add(`equipment: ${move.id} with ${gear.join()}`);
              if (ruledOut(move.id, a)) problems.add(`ruled out: ${move.id} for ${areas.join()}`);
            }
          }
        }
    expect([...problems].slice(0, 10)).toEqual([]);
  });

  test('keeps a swap, its sets and the follow-up questions the answers call for', () => {
    const base = { ...SAMPLE_ANSWERS, areas: [], areasDone: 'none' as const };
    const legs = buildSession('B', base).rows[0], other = legs.options[0];
    expect(buildSession('B', { ...base, swaps: { [legs.key]: other.id } }).rows[0]).toMatchObject({ move: MOVES[other.id], swapped: true });
    expect(route(base)).not.toContain('careful-check');
    expect(route({ ...base, areas: ['hip'], worsening: 'yes' })).toEqual(expect.arrayContaining(['careful-check', 'careful-pause']));
    expect(shouldCheckFirst({ ...base, health: 'yes' })).toBe(true);
    expect(ready('want', FIRST_ANSWERS)).toBeTruthy();
    expect(upcoming({ ...base, days: [0] }, new Date(2026, 11, 28)).map((d) => d.date.getDate())).toEqual([4, 11, 18, 25, 1, 8]);
    expect(WANTS.every((w) => w.signs.length === 3)).toBe(true);
  });
});

describe('what the answers change', () => {
  const plain: Answers = { ...SAMPLE_ANSWERS, areas: [], areasDone: 'none', worsening: null, minutes: 45 };
  const plan = (a: Answers) => (['A', 'B'] as const).map((id) => buildSession(id, a).rows.map((r) => `${r.move.id}×${r.sets.length}`).join()).join(' | ');

  test('every reason for coming makes its own plan, and a gym with machines uses them', () => {
    const regular = { ...plain, experience: 'regular' as const }, plans = WANTS.filter((w) => w.id !== 'joint').map((w) => plan({ ...regular, want: w.id }));
    expect(new Set(plans).size).toBe(plans.length);
    expect(buildSession('A', { ...plain, want: 'joint', areas: ['shoulder'], areasDone: 'some' }).rows[0].slot).toBe('push');
    expect(plan({ ...plain, place: 'gym', gear: ['dumbbells', 'machines', 'bench'] })).toMatch(/leg-press.*chest-press/);
  });

  test('a sore area is held until its follow-up is answered', () => {
    const sore: Answers = { ...plain, areas: ['knee'], areasDone: 'some' };
    expect(shouldCheckFirst(plain)).toBe(false);
    for (const worsening of [null, 'skipped', 'unsure', 'yes'] as const) expect(shouldCheckFirst({ ...sore, worsening })).toBe(true);
    expect(shouldCheckFirst({ ...sore, worsening: 'no' })).toBe(false);
  });

  test('edited sets belong to one exercise, and no reason names an area it does nothing for', () => {
    const row = buildSession('A', plain).rows.find((r) => r.slot === 'pull')!, edited = { ...plain, sets: { [row.setsKey]: [{ weight: 25, reps: 6 }] } };
    expect(buildSession('A', edited).rows.find((r) => r.slot === 'pull')!.sets).toEqual([{ weight: 25, reps: 6 }]);
    expect(buildSession('A', { ...edited, gear: ['none'] }).rows.find((r) => r.slot === 'pull')!.sets).not.toEqual([{ weight: 25, reps: 6 }]);
    expect(buildSession('A', { ...plain, areas: ['wrist'], areasDone: 'some' }).rows.map((r) => r.move.id)).not.toContain('biceps-curl');
  });

  test('a choice of our own says so beside the exercise, and easing back in is described in the plan’s own sets', () => {
    for (const { id: want } of WANTS) for (const gear of [['none'], ['bands'], ['dumbbells']] as Gear[][]) for (const age of ['50s', '75s'] as const) for (const id of ['A', 'B'] as const)
      for (const row of buildSession(id, { ...plain, want, gear, age }).rows) expect(/our own judgment/i.test(row.reason)).toBe(row.basis === 'judgment');
    expect(easedNote({ ...plain, experience: 'new' })).toMatch(/one set of each movement instead of two/);
    expect(easedNote({ ...plain, experience: 'regular', want: 'muscle' })).toMatch(/one set fewer/);
  });
});

describe('the consultation', () => {
  test('begins by asking, notes what was understood and keeps the answer when going back', async () => {
    await render(<Consultation />);
    await fireEvent.press(await screen.findByTestId('consult-begin'));
    await fireEvent.press(screen.getByTestId('consult-continue'));
    await fireEvent.press(screen.getByTestId('want-steady'));
    expect(screen.getAllByText(/^Steady and independent\./).length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('consult-continue'));
    expect(screen.getByText('How would you know it was working?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('consult-back'));
    expect(screen.getByTestId('want-steady').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('leaving a reopened answer half done puts the old one back, and Undo touches nothing else', async () => {
    await render(<Consultation initialScreen="summary" />);
    await fireEvent.press(await screen.findByTestId('said-careful'));
    await fireEvent.press(screen.getByTestId('area-hip'));
    await fireEvent.press(screen.getByTestId('consult-back'));
    expect(screen.getByTestId('said-careful').props.accessibilityLabel).toBe('knee. Change');
    await fireEvent.press(screen.getByTestId('said-week'));
    await fireEvent.press(screen.getByTestId('day-0'));
    await fireEvent.press(screen.getByTestId('consult-continue'));
    await fireEvent.changeText(screen.getByTestId('summary-name'), 'Robin');
    await fireEvent.press(screen.getByTestId('undo-summary'));
    expect(screen.getByTestId('said-week').props.accessibilityLabel).toMatch(/^Tuesday and Friday/);
    expect(screen.getByTestId('summary-name').props.value).toBe('Robin');
  });

  test('the first session is named and listed before it can start, and waits for a clinician when it should', async () => {
    await render(<Consultation initialScreen="careful-pause" />);
    for (const id of ['consult-continue', 'health-no', 'consult-continue', 'age-50s', 'consult-continue', 'consult-continue', 'consult-continue', 'consult-continue', 'keep-phone', 'open-first-session']) await fireEvent.press(await screen.findByTestId(id));
    expect(screen.getByText('Your first session')).toBeTruthy();
    expect(screen.getByTestId('confirm-start').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('confirm-seen'));
    expect(screen.getByTestId('confirm-start').props.accessibilityState).toMatchObject({ disabled: false });
    expect(screen.queryByTestId('consult-session')).toBeNull();
  });

  test('the plan remembers a session that was paused, and takes it up again', async () => {
    await render(<Consultation initialScreen="keep" />);
    await fireEvent.press(await screen.findByTestId('keep-phone'));
    await fireEvent.press(screen.getByTestId('open-first-session'));
    await fireEvent.press(screen.getByTestId('confirm-start'));
    await fireEvent.press(await screen.findByTestId('warmup-skip'));
    if (screen.queryByText('Start the first set')) await fireEvent.press(screen.getByText('Start the first set'));
    await fireEvent.press(screen.getByTestId('session-log'));
    await fireEvent.press(screen.getByTestId('session-time'));
    await fireEvent.press(screen.getByText('Back to the plan for now'));
    expect(screen.getByTestId('plan-paused').props.children).toBe('Paused at sit to stand, 1 set logged. Your place is kept.');
    await fireEvent.press(screen.getByTestId('plan-carry-on'));
    expect(screen.queryByText('Paused.')).toBeNull();
    expect(screen.getByTestId('session-time').props.accessibilityLabel).not.toMatch(/Paused/);
  });

  test('what a finished session said about next time is what the plan asks for, and Undo puts it back', async () => {
    await render(<Consultation initialScreen="session.history" />);
    const said = await screen.findAllByText(/^Next time starts at/);
    expect(said.length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('history-plan'));
    expect(screen.getByText(/^First session done: 10 sets/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('plan-date-2'));
    expect(screen.getByTestId('plan-row-legs').props.accessibilityLabel).toMatch(/2 × 12, bodyweight/);
    await fireEvent.press(screen.getByTestId('undo-plan'));
    expect(screen.getByTestId('plan-row-legs').props.accessibilityLabel).toMatch(/2 × 10, bodyweight/);
    await fireEvent.press(screen.getByTestId('plan-date-0'));
    await fireEvent.press(screen.getByTestId('plan-history'));
    expect(screen.getAllByText(/^Next time starts at/)).toHaveLength(said.length);
  });
});
