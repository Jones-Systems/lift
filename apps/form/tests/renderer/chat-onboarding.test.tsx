// The chat onboarding: invented people answer in very different ways, and each one's limits, health and wishes must reach the plan and the app.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { answerFor, fits, helpFor, sayLimit, soreNames } from '../../src/whole/core/care';
import { fromFirst } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import { answer, begin, passOn, reword, undo } from '../../src/whole/first/on20/coach';
import { keep, keptOf, resultOf, tell } from '../../src/whole/first/on20/keep';
import { needsClearing, onHold } from '../../src/whole/first/on20/model';
import { PEOPLE, personOf } from '../../src/whole/first/on20/people';
import { leaveAlone, makePlan } from '../../src/whole/first/on20/plan';
import { played } from '../../src/whole/first/on20/ready';
import { WholeApp } from '../../src/whole/Shell';
import { movementById } from '../../src/movements/data/movements';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
afterEach(async () => { await cleanup(); });
const known = (id: string) => played(personOf(id)!).known, plan = (id: string) => makePlan(known(id)), ids = (id: string) => { const p = plan(id); return [...p.moves, ...(p.second ?? [])].map((m) => m.id); };
const FLOOR = ['glute-bridge', 'floor-press', 'push-up', 'dead-bug', 'toe-taps', 'forearm-plank'];

describe('understanding', () => {
  test.each(PEOPLE.map((p) => p.id))('%s gets to the end, with a plan made only of real movements they are not told to leave alone', (id) => {
    const s = played(personOf(id)!), p = makePlan(s.known), out = leaveAlone(s.known);
    expect(s.done).toBe(true); expect(s.turns.length).toBeLessThan(16); expect(p.moves.length).toBeGreaterThanOrEqual(3);
    for (const m of [...p.moves, ...(p.second ?? [])]) { expect(movementById[m.id]).toBeTruthy(); expect(out).not.toContain(m.id); expect(m.why.line).toBeTruthy(); }
  });
  test('someone who can’t get to the floor gets nothing on it, and is shown what they get instead and why', () => {
    const p = plan('walter'), hips = p.moves.find((m) => m.pattern === 'hips')!;
    expect(ids('walter').some((x) => FLOOR.includes(x))).toBe(false); expect(hips.instead).toBe('Glute bridge'); expect(hips.why.said).toMatch(/can’t get down on the floor/); expect(p.left.map((l) => l.what)).toContain('Anything on the floor');
  });
  test('a bad shoulder keeps lifting overhead out, and "the other one" corrects the side', () => {
    expect(ids('elena')).not.toContain('overhead-press'); expect(known('marion').sore).toMatchObject([{ area: 'hips', side: 'left' }]); expect(known('marion').days).toEqual(['wed', 'sat']); expect(known('marion').weight?.value).toBe(164);
  });
  test('not wanting to talk about health is never kept as "nothing to mention"', () => {
    const k = known('pat'); expect(k.passed).toContain('health'); expect(k.nothingElse).toBe(false); expect(plan('pat').gaps.join(' ')).toMatch(/ask a doctor or nurse/); expect(ids('pat').some((x) => FLOOR.includes(x))).toBe(false);
  });
  test('a warning sign interrupts at once, and nothing can start until a clinician has agreed', () => {
    const s = answer(begin('Sam', 'Apple'), personOf('sam')!.says.open!, 'typed'); expect(s.interruption).toBe('urgent'); expect(needsClearing(known('sam'))).toBe(true); expect(resultOf(known('sam'), 'lb').onHold).toBe(true); expect(plan('sam').moves.some((m) => m.weighted)).toBe(false);
  });
  test('pain that is getting worse is checked first, and what loads it waits', () => {
    let s = answer(begin('A', 'Apple'), 'My right knee hurts and I want to walk further', 'typed'); expect(s.ask.id).toBe('worse'); s = answer(s, 'Yes', 'typed');
    expect(s.interruption).toBe('checked'); expect(onHold(s.known)).toBe(true); expect(leaveAlone(s.known)).toEqual(expect.arrayContaining(['sit-to-stand', 'calf-raise'])); expect(makePlan(s.known).moves.some((m) => m.pattern === 'legs')).toBe(false);
  });
  test('changing your words changes what was understood, and taking an answer back restores it', () => {
    const one = answer(begin('A', 'Apple'), 'My right knee is sore', 'typed'), two = reword(one, 'My left knee is sore'); expect(two.known.sore[0].side).toBe('left'); expect(undo(two).known.sore).toEqual([]);
    expect(passOn(begin('A', 'Apple')).known.sore).toEqual([]);
  });
  test('words it can’t follow are never guessed at', () => { const s = answer(played(PEOPLE[1], 'health'), 'the thing with the blue one', 'typed'); expect(s.known.nothingElse).toBe(false); expect(s.ask.id).toBe('health'); });
});

describe('in the app', () => {
  const first = (id: string) => fromFirst(sample(), resultOf(known(id), 'lb'));
  test('the plan, the limits and what was said all arrive', () => {
    const f = first('walter'); expect(f.workouts[0].moves.map((m) => m.id)).toEqual(ids('walter')); expect(f.workouts[0].moves[0].why).toMatch(/You said/); expect(fits(f, 'glute-bridge')).toBe(false); expect(fits(f, 'single-leg-squat')).toBe(false); expect(fits(f, 'wall-push-up')).toBe(true); expect(f.prefs.rest).toBe(90);
    const names = first('marcus').workouts.map((w) => w.name); expect(new Set(names).size).toBe(2); expect(names[0]).not.toBe(names[1]);
  });
  test('every movement in everyone’s plan suits them by the app’s own rules too', () => {
    const odd = PEOPLE.flatMap((p) => { const f = first(p.id); return f.workouts.flatMap((w) => w.moves).filter((m) => ['never', 'rather'].includes(answerFor(f, m.id).is)).map((m) => `${p.id}: ${m.id}, ${answerFor(f, m.id).why}`); }); expect([...new Set(odd)]).toEqual([]);
  });
  test('Coach and Body and health keep one answer between them', () => {
    const f = first('ruth'), changed = { ...f, profile: sayLimit(f.profile, 'grip', 'help' as const) }; expect(keptOf(changed).known.limits.grip?.can).toBe('help'); expect(helpFor(changed, 'bicep-curl')).toMatch(/handles/);
    const sore = keep(f, tell(f, 'My right wrist is sore too').known!); expect(soreNames(sore)).toContain('right wrist or hand'); expect(soreNames(sore).length).toBe(soreNames(f).length + 1);
    const healed = { ...sore, areas: { ...sore.areas, body: { ...sore.areas.body, sore: [] } } }; expect(keptOf(healed).known.sore.filter((x) => x.area !== 'other')).toEqual([]);
  });
  test('telling Coach something later changes the workouts still to come', () => {
    const f = first('ruth'), told = tell(f, 'I can’t get down on the floor any more'), next = keep(f, told.known!);
    expect(f.workouts[0].moves.some((m) => FLOOR.includes(m.id))).toBe(true); expect(next.workouts.flatMap((w) => w.moves).some((m) => FLOOR.includes(m.id))).toBe(false); expect(next.profile.limits).toContain('floor'); expect(keptOf(next).known.limits.floor?.can).toBe('cant');
    expect(tell(f, 'blue bicycle moon').known).toBeNull();
  });
  test('typing a whole conversation ends on Today with the plan', async () => {
    await render(<WholeApp first="on20" start={() => launch(null, null, true)} />); const dan = personOf('dan')!;
    await fireEvent.press(screen.getByTestId('sign-in-apple')); await waitFor(() => screen.getByTestId('on20-name')); await fireEvent.changeText(screen.getByTestId('on20-name'), 'Dan'); await fireEvent(screen.getByTestId('on20-name'), 'blur');
    for (const ask of ['open', 'floor', 'rest', 'health', 'experience', 'place', 'gear', 'days', 'minutes', 'numbers', 'name'] as const) {
      await fireEvent.changeText(screen.getByTestId('on20-type'), dan.says[ask]!); await fireEvent.press(screen.getByTestId('on20-send'));
      if (ask === 'open') await fireEvent.press(screen.getByTestId('on20-allow-no'));
    }
    await fireEvent.press(screen.getByTestId('on20-review')); await fireEvent.press(screen.getByTestId('on20-confirm')); await fireEvent.press(screen.getByTestId('on20-start'));
    expect(screen.getByTestId('tab-today')).toBeTruthy(); await fireEvent.press(screen.getByTestId('tab-more')); await fireEvent.press(screen.getByTestId('more-about')); expect(screen.getByTestId('on20-row-fine')).toBeTruthy();
  });
});
