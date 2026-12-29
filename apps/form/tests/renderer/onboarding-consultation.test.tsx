import { describe, expect, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Consultation } from '../../src/features/onboarding-consultation/Consultation';
import {
  AGES, AREAS, available, buildSession, EXPERIENCES, FIRST_ANSWERS, GEAR, MOVES, ready, route, ruledOut, SAMPLE_ANSWERS, shouldCheckFirst, upcoming, WANTS,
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

  test('the first session is named and listed before it can start, and waits for a clinician when it should', async () => {
    await render(<Consultation initialScreen="careful-pause" />);
    for (const id of ['consult-continue', 'health-no', 'consult-continue', 'age-50s', 'consult-continue', 'consult-continue', 'consult-continue', 'consult-continue', 'keep-phone', 'open-first-session']) await fireEvent.press(await screen.findByTestId(id));
    expect(screen.getByText('Your first session')).toBeTruthy();
    expect(screen.getByTestId('confirm-start').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('confirm-seen'));
    expect(screen.getByTestId('confirm-start').props.accessibilityState).toMatchObject({ disabled: false });
    expect(screen.queryByTestId('consult-session')).toBeNull();
  });
});
