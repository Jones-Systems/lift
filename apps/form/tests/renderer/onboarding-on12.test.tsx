import { describe, expect, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { questionsFor, readyFor, routeFor, sampleFor, SCREENS } from '../../src/features/onboarding-on12/flow';
import { answer, begin, close, current, log, start, undo } from '../../src/features/onboarding-on12/workout';
import { buildWeeks, choicesOf, describeWeek, firstSession, GOALS, missNote, needsCheck, optionsFor, START, totalSessions, weightText, whatChanged, type Answers } from '../../src/features/onboarding-on12/model';
import { Onboarding12 } from '../../src/features/onboarding-on12/Shell';
import { NOT_KNOWN, SOURCES } from '../../src/features/onboarding-on12/sources';

const answers = (patch: Partial<Answers>): Answers => ({ ...START, goal: 'floor', experience: 'returning', place: 'home', kit: ['dumbbells'], areasDone: 'none', condition: 'no', ...patch });
const kinds = (a: Answers) => buildWeeks(a).map((w) => w.kind);
const names = (a: Answers) => firstSession(a).moves.map((m) => m.name);

describe('the next twelve weeks: rules', () => {
  test('experience and care change the first weeks, days change every week', () => {
    expect(kinds(answers({ experience: 'new' })).filter((k) => k === 'learn')).toHaveLength(3);
    expect(kinds(answers({ experience: 'regular' })).filter((k) => k === 'learn')).toHaveLength(1);
    expect(kinds(answers({ areas: ['knee'] })).filter((k) => k === 'learn')).toHaveLength(3);
    expect(totalSessions(buildWeeks(answers({ days: [0, 2, 4] })))).toBe(36);
  });

  test('a missed week is a gap, the next repeats the last one done, and nothing starts over', () => {
    const plain = buildWeeks(answers({})), missed = buildWeeks(answers({ missed: [5] }));
    expect(missed[4]).toMatchObject({ kind: 'missed', minutes: 0 });
    expect({ ...missed[5], n: 0 }).toEqual({ ...plain[3], n: 0 });
    expect({ ...missed[6], n: 0 }).toEqual({ ...plain[4], n: 0 });
    expect(totalSessions(missed)).toBe(22);
  });

  test('the first session only uses what is there and is gentler where care was asked for', () => {
    const none = firstSession(answers({ kit: [] }));
    expect(none.moves.every((m) => m.loaded === 'none')).toBe(true);
    expect(none.gaps).toHaveLength(1);
    expect(choicesOf(answers({ kit: [] }))[0].choice).toMatch(/A band would add pulling/);
    expect(names(answers({ areas: ['knee', 'back'] }))).toEqual(expect.arrayContaining(['Sit to stand', 'Hip hinge']));
    expect(firstSession(answers({ minutes: 20 })).moves).toHaveLength(4);
    expect(optionsFor(answers({ kit: [] }), 'legs').map((o) => o.id)).toEqual(['chair-squat']);
    expect(weightText(answers({}), null, 'none')).toBe('bodyweight');
  });

  test('equipment that is not there is never asked for, and both places start at home', () => {
    const bar = firstSession(answers({ kit: ['barbell'], minutes: 45 }));
    expect(bar.moves.every((m) => m.loaded === 'none')).toBe(true);
    expect(optionsFor(answers({ kit: ['barbell'], experience: 'regular' }), 'push').map((o) => o.id)).not.toContain('bench-press');
    expect(names(answers({ place: 'both', kit: [] }))).toEqual(names(answers({ place: 'home', kit: [] })));
    expect(bar.shorter).toBe(true);
    expect(whatChanged(answers({ kit: [] }), answers({ kit: ['bands'] }))).toMatch(/Band row joins/);
  });

  test('the goal decides what a session opens with, and always leaves the whole body in it', () => {
    for (const { id } of GOALS) {
      const slots = firstSession(answers({ goal: id })).moves.map((m) => m.slot);
      expect(slots[0]).toBe(id === 'carry' ? 'hinge' : 'legs');
      expect(slots).toEqual(expect.arrayContaining(['legs', 'push', 'hinge', 'pull']));
    }
    expect(names(answers({ goal: 'stairs' }))[0]).toBe('Step-back lunge');
    expect(names(answers({ goal: 'stairs', areas: ['knee'] }))[0]).toBe('Sit to stand');
  });

  test('missing the very first week, or several, is said as it is', () => {
    expect(missNote([1], 1)).toMatch(/You begin in week 2/);
    expect(missNote([5, 6], 5)).toMatch(/Week 7 repeats/);
    expect(missNote([12], 12)).toMatch(/what you did still counts/);
    const late = answers({ missed: [1] });
    expect(describeWeek(late, buildWeeks(late), 2).title).toMatch(/Your first week/);
  });

  test('after a set the next one follows what was left, and can be taken back', () => {
    const a = answers({}), { moves } = firstSession(a), i = moves.findIndex((m) => m.loaded === 'pair'), at = { ...begin(a), move: i, next: moves[i].sets[0] };
    const done = log(moves, start(at, 1), 2), more = answer(a, moves, done, 2), less = answer(a, moves, done, 0);
    expect(done.since).toBeNull();
    expect(more.next.kg!).toBeGreaterThan(done.next.kg!);
    expect(less.next.kg! <= done.next.kg!).toBe(true);
    expect(more.said).toMatch(/goes up to/);
    expect(undo(more).logs[i]).toHaveLength(0);
  });

  test('a changed plan keeps every logged set of the movements that are still in it', () => {
    const a = answers({}), { moves } = firstSession(a), one = log(moves, start(begin(a), 1), 2), pull = optionsFor(a, 'pull'), other = pull.find((o) => o.id !== moves.find((m) => m.slot === 'pull')?.id);
    expect(current({ ...a, unit: 'kg' }, one).logs[0]).toHaveLength(1);
    if (other) expect(current({ ...a, swaps: { pull: other.id } }, one).logs[0]).toHaveLength(1);
    expect(current({ ...a, minutes: 20 }, one).logs[0]).toHaveLength(1);
    expect(current({ ...a, place: 'gym', experience: 'regular' }, one).logs[0]).toHaveLength(0);
  });

  test('a finished session stays finished, as it was done, when the plan changes after it', () => {
    const a = answers({}), { moves } = firstSession(a), done = close(moves, begin(a)), later = current({ ...a, kit: [], experience: 'regular' }, done);
    expect(later.closed).toBe(true);
    expect(later.did.map((m) => m.name)).toEqual(names(a));
  });

  test('someone who trains names their own first weights, and they reach the session', () => {
    const a = answers({ place: 'gym', experience: 'regular' }), m = firstSession(a).moves.find((x) => x.loaded === 'bar' || x.loaded === 'pair')!;
    const own = firstSession({ ...a, firsts: { [m.id]: 40 } }).moves.find((x) => x.id === m.id)!;
    expect(own.sets[own.sets.length - 1].kg).toBe(40);
    expect(weightText({ ...a, unit: 'kg' }, 29.5359237, 'bar')).toBe('30 kg');
  });

  test('new or worsening pain, or a condition, puts a clinician before the first session', () => {
    expect(needsCheck(answers({ areas: ['knee'], worse: 'no' }))).toBe(false);
    expect(needsCheck(answers({ areas: ['knee'], worse: 'unsure' }))).toBe(true);
    expect(needsCheck(answers({ condition: 'yes' }))).toBe(true);
    expect(readyFor('care', { ...START, areas: ['knee'] })).toBe(false);
  });

  test('body weight is only asked when there is a weight to suggest', () => {
    expect(routeFor(answers({ kit: [] }))).not.toContain('weights');
    expect(questionsFor(answers({}))).toHaveLength(8);
    expect(sampleFor('welcome')).toEqual(START);
  });

  test('every source names its kind, its limit and a link, and no choice rests on a missing one', () => {
    for (const s of Object.values(SOURCES)) {
      expect(s.kind && s.limit).toBeTruthy();
      expect(s.cites.every((c) => c.url.startsWith('https://'))).toBe(true);
      expect(`${s.finding} ${s.limit}`).not.toMatch(/!|\b(21|66) days|adds years|risk-free/);
    }
    for (const c of choicesOf(answers({}))) expect(SOURCES[c.source]).toBeTruthy();
    expect(NOT_KNOWN.join(' ')).toMatch(/does not diagnose or treat/);
  });
});

describe('the next twelve weeks: screens', () => {
  test('an answer is said beside the path with Undo, and is kept when going back', async () => {
    await render(<Onboarding12 initial="goal" />);
    expect(screen.getByTestId('on12-next').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('on12-goal-stairs'));
    expect(screen.getByTestId('on12-caption')).toHaveTextContent(/stairs/);
    await fireEvent.press(screen.getByTestId('on12-undo'));
    expect(screen.getByTestId('on12-next').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('on12-goal-stairs'));
    await fireEvent.press(screen.getByTestId('on12-next'));
    await fireEvent.press(screen.getByTestId('on12-back'));
    expect(screen.getByTestId('on12-goal-stairs').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('skipping the health question keeps the area already chosen', async () => {
    await render(<Onboarding12 initial="care" />);
    await fireEvent.press(screen.getByTestId('on12-area-knee'));
    await fireEvent.press(screen.getByTestId('on12-worse-no'));
    await fireEvent.press(screen.getByTestId('on12-skip'));
    await fireEvent.press(screen.getByTestId('on12-back'));
    expect(screen.getByTestId('on12-area-knee').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('the first session is named and listed before it opens, and no clock runs by itself', async () => {
    await render(<Onboarding12 initial="ready" />);
    await fireEvent.press(screen.getByTestId('on12-next'));
    expect(screen.getByText('First session: learn the movements')).toBeTruthy();
    expect(screen.getByText('Sit to stand')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('on12-start-confirm'));
    expect(screen.getByTestId('on12-clock')).toHaveTextContent('Not started');
  });

  test('every screen can be opened on its own', async () => {
    for (const name of SCREENS) {
      const view = await render(<Onboarding12 initial={name} />);
      expect(screen.getByTestId('onboarding-on12')).toBeTruthy();
      await view.unmount();
    }
  });
});
