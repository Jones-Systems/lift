// The chat onboarding: invented people answer in very different ways, and each one's limits, health and wishes must reach the plan and the app.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { answerFor, fits, helpFor, limitWord, sayLimit, soreNames, soreSpots } from '../../src/whole/core/care';
import { fromFirst } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import { answer, begin, passOn, reword, undo } from '../../src/whole/first/on20/coach';
import { knownOf, resultOf, saidOf, tell, unsay } from '../../src/whole/first/on20/keep';
import { needsClearing, onHold } from '../../src/whole/first/on20/model';
import { PEOPLE, personOf } from '../../src/whole/first/on20/people';
import { leaveAlone, makePlan } from '../../src/whole/first/on20/plan';
import { played } from '../../src/whole/first/on20/ready';
import { differences } from '../../src/whole/areas/people/changed';
import { answer as coachAnswer } from '../../src/whole/areas/people/coachTalk';
import type { Facts } from '../../src/whole/core/types';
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
    expect(ids('elena')).not.toContain('overhead-press'); expect(known('marion').sore).toMatchObject([{ area: 'hips', side: 'left' }]); expect(known('marion').days).toEqual(['wed', 'sat']); expect(known('marion').weekSaid).toBeNull(); expect(known('marion').gearSaid).toBeNull(); expect(known('walter').weekSaid).toMatch(/Monday/); expect(known('ruth').gearSaid).toMatch(/dumbbells/); expect(known('marion').weight?.value).toBe(164);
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
  const notes = (f: Facts) => f.areas.coach.notes as string[], told = (f: Facts, words: string, at?: number) => tell(f, words, at).next!(f), coming = (f: Facts) => f.workouts.flatMap((w) => w.moves.map((m) => m.id));
  test('the notes, the limits and the sore spots together give back the same plan, for everyone', () => {
    for (const p of PEOPLE) { const f = first(p.id), a = makePlan(known(p.id)), b = makePlan(knownOf(f)); expect([p.id, b.moves, b.second, b.days, b.minutes]).toEqual([p.id, a.moves, a.second, a.days, a.minutes]); expect(notes(f).length).toBeGreaterThan(3); expect(new Set(notes(f)).size).toBe(notes(f).length); }
  });
  test('Coach and Body and health keep one answer between them', () => {
    const f = first('ruth'), changed = { ...f, profile: sayLimit(f.profile, 'grip', 'help' as const) }; expect(knownOf(changed).limits.grip?.can).toBe('help'); expect(helpFor(changed, 'bicep-curl')).toMatch(/handles/);
    expect(saidOf(f, 'floor')).toMatch(/hold on to the sofa/); expect(saidOf({ ...f, profile: sayLimit(f.profile, 'floor', 'cant') }, 'floor')).toBeNull(); expect(saidOf(f, soreSpots(f)[0])).toMatch(/left knee/);
    const sore = told(f, 'My right wrist is sore too'); expect(soreNames(sore)).toContain('right wrist or hand'); expect(soreNames(sore).length).toBe(soreNames(f).length + 1); expect(notes(sore)).toEqual(notes(f));
    const healed = { ...sore, areas: { ...sore.areas, body: { ...sore.areas.body, sore: [] } } }; expect(knownOf(healed).sore).toEqual([]);
  });
  test('telling Coach something later changes the workouts still to come', () => {
    const f = first('ruth'), next = told(f, 'I can’t get down on the floor any more');
    expect(coming(f).some((m) => FLOOR.includes(m))).toBe(true); expect(coming(next).some((m) => FLOOR.includes(m))).toBe(false); expect(limitWord(next, 'floor')).toBe('cant'); expect(next.workouts.map((w) => w.id)).toEqual(f.workouts.map((w) => w.id));
    expect(tell(f, 'blue bicycle moon').next).toBeNull();
    // Only saying so gives someone another name. "This is too light" is not an introduction.
    for (const words of ['This is too light', 'I’m tired', 'It’s heavy']) expect(tell(f, words).next?.(f).profile.name ?? f.profile.name).toBe(f.profile.name);
    expect(tell(f, 'Call me Robin').next!(f).profile.name).toBe('Robin');
  });
  test('a note that is changed or deleted changes what the plan goes by', () => {
    const f = first('ruth'), at = (word: string) => notes(f).findIndex((n) => n.includes(word)), week = at('Monday'), gear = at('dumbbells');
    const days = told(f, 'I can train on Tuesday and Friday', week); expect(notes(days)[week]).toBe('I can train on Tuesday and Friday'); expect(notes(days)).toHaveLength(notes(f).length); expect(new Set(days.workouts.map((w) => new Date(`${w.date}T12:00`).getDay()))).toEqual(new Set([2, 5])); expect(days.workouts[0].minutes).toBe(20);
    const bare = unsay(f, gear); expect(coming(f).some((m) => movementById[m].gear.includes('dumbbells'))).toBe(true); expect(coming(bare).some((m) => movementById[m].gear.includes('dumbbells'))).toBe(false); expect(bare.workouts.map((w) => w.date)).toEqual(f.workouts.map((w) => w.date));
    const place = told(f, 'I train at home, with dumbbells and a kettlebell', gear); expect(knownOf(place).experience).toBe('new'); expect(knownOf(place).gear).toEqual(['dumbbells', 'kettlebell']); expect(knownOf(told(f, 'I train at a gym now')).experience).toBe('new');
    const typo = tell(f, 'something nobody could place', gear); expect(typo.reply).toMatch(/can’t tell what it changes/); expect(notes(typo.next!(f))[gear]).toBe('Something nobody could place');
  });
  test('something a doctor should agree to first puts the workouts on hold, and deleting the words does not lift it', () => {
    const f = first('dan'), t = tell(f, 'I have a heart condition'), held = t.next!(f); expect(t.reply).toMatch(/wait until a doctor/); expect(held.profile.onHold).toBe(true); expect(unsay(held, notes(held).findIndex((n) => /heart/.test(n))).profile.onHold).toBe(true);
  });
  test('what was allowed again stays allowed when something else changes', () => {
    const f = first('marion'), [id] = f.profile.leaveOut!, open = { ...f, profile: { ...f.profile, leaveOut: f.profile.leaveOut!.filter((x) => x !== id) } }; expect(answerFor(f, id).is).toBe('never'); expect(answerFor(open, id).is).not.toBe('never'); expect(answerFor(told(open, 'I can do 45 minutes now'), id).is).not.toBe('never');
  });
  test('Coach keeps what someone says about themselves, and shows the plan changing', () => {
    const f = first('ruth'), a = coachAnswer(f, 'I can’t get down on the floor any more'); expect(a.change).toBeTruthy(); expect(differences(f, a.change![1](f))!.rows.map((r) => r.label)).toContain('Never offered');
    const quiet = coachAnswer(f, 'I’m 69'); expect(quiet.keep).toBeTruthy(); expect(notes(quiet.keep!(f)).join()).toMatch(/69/); expect(coachAnswer(f, 'what colour is the moon?').keep).toBeUndefined();
  });
  test('typing a whole conversation ends on Today with the plan', async () => {
    await render(<WholeApp first="on20" start={() => launch(null, null, true)} />); const dan = personOf('dan')!;
    await fireEvent.press(screen.getByTestId('sign-in-apple')); await waitFor(() => screen.getByTestId('on20-name')); await fireEvent.changeText(screen.getByTestId('on20-name'), 'Dan'); await fireEvent(screen.getByTestId('on20-name'), 'blur');
    for (const ask of ['open', 'floor', 'rest', 'health', 'experience', 'place', 'gear', 'days', 'minutes', 'numbers', 'name'] as const) {
      await fireEvent.changeText(screen.getByTestId('on20-type'), dan.says[ask]!); await fireEvent.press(screen.getByTestId('on20-send'));
      if (ask === 'open') await fireEvent.press(screen.getByTestId('on20-allow-no'));
    }
    await fireEvent.press(screen.getByTestId('on20-review')); await fireEvent.press(screen.getByTestId('on20-confirm')); await fireEvent.press(screen.getByTestId('on20-start'));
    expect(screen.getByTestId('tab-today')).toBeTruthy(); await fireEvent.press(screen.getByTestId('coach-button')); await fireEvent.press(screen.getByTestId('coach-about')); expect(screen.getByTestId('note-0').props.value).toMatch(/stronger/); expect(screen.getByTestId('hard-floor')).toBeTruthy();
  });
});
