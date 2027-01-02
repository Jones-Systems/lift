// On the mat: every screen of this version opens on its own stage, a workout goes from Start to Finish, changes can be undone,
// and what someone can't do is kept out.
import { yesNo } from '../../src/daylight/shared/care';
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { stage } from '../../src/daylight/stage';
import { boundsOf, centerIn, standIn } from '../../src/daylight/stage/fit';
import { movements } from '../../src/movements/data/movements';
import { screens } from '../../src/whole/areas';
import { fits, spotsFrom } from '../../src/whole/core/care';
import { totalLifted } from '../../src/whole/core/facts';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers(); Object.assign(screens, stage.screens); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });

const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const open = async (at?: string, state?: string, change?: (f: Facts) => Facts) => { await render(<Host version={stage} start={() => { const s = launch(at, state); return change ? { ...s, ...change(s) } : s; }} />); await wait(50); };
/** The one in front when the same control stands on more than one layer. */
const top = (id: string) => screen.getAllByTestId(id).at(-1)!;
const press = async (id: string) => { await fireEvent.press(top(id)); await wait(400); };
const has = (id: string) => screen.queryAllByTestId(id).length > 0;
const says = (id: string) => top(id).props.accessibilityLabel as string;
const title = () => screen.getByTestId('stage-title', { includeHiddenElements: true }).props.children as string;

describe('every screen of this version', () => {
  const all = Object.keys(stage.screens).flatMap((name) => Object.keys({ start: 0, ...stage.screens[name].states }).map((state) => [name, state] as const));
  test.each(all)('%s (%s) opens on its own stage with a person, Coach and a way on', async (name, state) => {
    await open(name, state);
    expect(has('placeholder-screen')).toBe(false); expect(has('panel')).toBe(true); expect(has('coach-button')).toBe(true); expect(title()).toBeTruthy();
    expect(has('place-today') || has('back') || has('sheet-close') || ['to-now', 'log', 'skip-rest', 'hold-start', 'hold-stop', 'pause', 'finish-done', 'broken-again', 'start-over', 'no-account', 'later', 'update', 'live-unlock'].some(has)).toBe(true);
  });
});

describe('a workout', () => {
  test('goes from Start to Finish, with the log kept', async () => {
    await open('today'); expect(says('start')).toBe('Start Full body, 35 minutes'); await press('start'); expect(title()).toBe('Goblet squat');
    await press('reps-up'); await press('log'); expect(has('skip-rest')).toBe(true); expect(says('fix-set')).toMatch(/^Logged 11 reps, 25 lb/);
    for (let i = 0; i < 60 && !has('finish'); i += 1) await press(has('skip-rest') ? 'skip-rest' : 'log');
    await wait(5000); expect(screen.getByText('You did it, Alex')).toBeTruthy(); expect(screen.getByText('13 sets in 1 minute')).toBeTruthy();
    await press('finish-done'); expect(screen.getByText('Done for today')).toBeTruthy(); expect(has('see-done')).toBe(true);
  });
  test('the cues take over by themselves after two full plays, and a tap brings the person back', async () => {
    await open('today'); await press('start'); expect(has('person-small')).toBe(false); await wait(30_000); expect(has('person-small')).toBe(true); await press('person-small'); expect(has('person-small')).toBe(false); expect(has('log')).toBe(true);
  });
  test('looking ahead in a rest leaves the place alone', async () => {
    await open('workout', 'rest'); await press('trail-2'); expect(title()).toBe('Incline push-up'); await press('back-to-set'); expect(says('skip-rest')).toBe('Start set 2');
  });
  test('a pause keeps the place, and the way back stands on every screen', async () => {
    await open('today'); await press('start'); await press('pause'); await press('leave'); expect(has('live-strip')).toBe(true); await press('place-progress'); await press('live-strip'); expect(has('log')).toBe(true);
  });
});

describe('the panel', () => {
  test('has a plain tap for every height, and the words on its edge change the place', async () => {
    await open('today'); expect(says('panel-height')).toBe('Show more'); await press('panel-height'); await press('panel-height'); expect(says('panel-height')).toBe('Show the person large'); await press('person-small'); expect(says('panel-height')).toBe('Show more');
    await press('place-plan'); expect(title()).toBe('Today'); await press('place-progress'); expect(title()).toBe('30 lb');
  });
  test('something opened leads back to the same spot', async () => {
    await open('today'); await press('panel-height'); await press('how'); expect(has('back')).toBe(true); await press('back'); expect(has('back')).toBe(false); expect(says('start')).toBe('Start Full body, 35 minutes'); expect(has('how')).toBe(true);
  });
});

describe('changing the plan', () => {
  test('a shorter day can be put back', async () => {
    await open('today'); await press('panel-height'); await press('shorter'); expect(says('start')).toBe('Start Full body, 20 minutes'); await press('undo'); expect(says('start')).toBe('Start Full body, 35 minutes');
  });
  test('a workout moves to another day, and back', async () => {
    await open('plan'); await press('day-move'); await press('day-2027-01-07'); await press('move-confirm'); expect(screen.getByText('Full body is now on Thursday.')).toBeTruthy(); expect(title()).toBe('Tomorrow');
    await press('undo'); await press('day-2027-01-07'); expect(title()).toBe('A day off');
  });
  test('sets, reps, order and movements all change on the day', async () => {
    await open('day'); await press('set-0'); await press('plan-reps-up'); expect(says('set-0')).toBe('Set 1, 11 reps, 25 lb'); await press('more-sets'); expect(has('set-3')).toBe(true); await press('undo'); expect(has('set-3')).toBe(false);
    await press('later'); expect(title()).toBe('Goblet squat'); await press('swap'); const named = says('use-move').replace('Use ', ''); await press('use-move'); expect(title()).toBe(named);
  });
  test('Coach changes the day behind it', async () => {
    await open('today'); await press('coach-button'); await fireEvent.press(screen.getByLabelText('Make today shorter')); await wait(2000); expect(screen.getByTestId('start', { includeHiddenElements: true }).props.accessibilityLabel).toBe('Start Full body, 20 minutes');
  });
});

test('what someone can’t do is never offered, and it says so', async () => {
  const f = (s: Facts): Facts => ({ ...s, profile: { ...s.profile, limits: ['floor'], helped: ['balance'] } }), who = f(launch());
  await open('add-move', 'start', f); const offered = screen.getAllByTestId(/^pick-/).map((x) => (x.props.testID as string).slice(5)); expect(offered.length).toBeGreaterThan(3); expect(offered.filter((id) => !fits(who, id))).toEqual([]); await press('part-middle'); expect(says('left-out')).toMatch(/left out for you/);
});
/** What `&sore=knee` in the address does. */
const soreKnee = (s: Facts): Facts => ({ ...s, areas: { ...s.areas, body: { ...s.areas.body, sore: spotsFrom(['knee'], false) } } });
test('a sore knee is said on the stage and in the list, with a way to swap', async () => {
  await open('today', 'start', soreKnee); expect(screen.getByText('Asks a lot of your knee. Swap it below.')).toBeTruthy(); expect(says('swap-misfit')).toMatch(/^Goblet squat may not suit you today/); await press('swap-misfit'); const id = screen.getAllByTestId(/^pick-/)[0].props.testID.slice(5); expect(fits(soreKnee(launch()), id)).toBe(true);
  await press('use-move'); expect(has('swap-misfit') && /Goblet/.test(says('swap-misfit'))).toBe(false);
});
test('a workout that opens on something sore says so first, with a way to swap it there', async () => {
  await open('workout', 'start', soreKnee); expect(screen.getByText('Asks a lot of your knee.')).toBeTruthy(); await press('swap-misfit'); const id = screen.getAllByTestId(/^pick-/)[0].props.testID.slice(5); expect(fits(soreKnee(launch()), id)).toBe(true);
});
test('on hold, nothing can be started', async () => {
  await open('today', 'start', (s) => ({ ...s, profile: { ...s.profile, onHold: true } })); expect(has('start')).toBe(false); await press('place-plan'); expect(has('day-start')).toBe(false);
});
test('the person always stands on the panel and stays out of the words', () => {
  for (const { id } of movements) for (const [w, h, ceiling, floor] of [[402, 874, 180, 520], [402, 874, 110, 370], [320, 568, 104, 240]]) {
    const wide = w * 1.24, high = h * 0.6, box = boundsOf(id, wide, high), at = standIn(box, wide, high, { left: 16, right: w - 16, ceiling, floor }), x = (n: number) => wide / 2 + (n - wide / 2) * at.scale + at.x, y = (n: number) => high / 2 + (n - high / 2) * at.scale + at.y;
    expect(y(box.bottom)).toBeCloseTo(floor); expect(y(box.top)).toBeGreaterThanOrEqual(ceiling - 0.01); expect(x(box.left)).toBeGreaterThanOrEqual(15.99); expect(x(box.right)).toBeLessThanOrEqual(w - 15.99); expect(centerIn(box, wide, high, { left: 20, top: 100, side: 96 }).scale).toBeGreaterThan(0.05);
  }
});

describe('pages that have nothing to show say so, with a way on', () => {
  test.each([['workout', 'none'], ['finish', 'none']])('%s (%s)', async (name, state) => {
    await open(name, state); const ways = screen.getAllByRole('button').map((x) => x.props.accessibilityLabel as string).filter((x) => !/Coach|Turn|Show more|Show the person/.test(x ?? '')); expect(ways.length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByLabelText(ways[0])); await wait(400); expect(has('place-today')).toBe(true);
  });
});

test('a workout on hold says why, and what to do', async () => {
  await open('workout', 'hold'); expect(screen.getByText('Check with a doctor first')).toBeTruthy(); expect(has('log')).toBe(false); await press('to-hold'); await wait(400); expect(has('been-seen')).toBe(true);
});

describe('the log', () => {
  test('last time shows its day and every set, and is one tap away', async () => {
    await open('today'); await press('start'); expect(says('see-last')).toMatch(/^Last time, \w+, \w+ \d+: .*(,.*){2}/); await press('see-last'); await wait(600);
    expect(screen.getByText(/^Last time, \w+, \w+ \d+$/)).toBeTruthy(); expect(screen.getAllByText(/^Set 3: 7 reps, 30 lb$/).length).toBeGreaterThan(0); expect(screen.queryByText(/\b0 lb/)).toBeNull();
  });
  test('a set in a past workout can be put right, and put back', async () => {
    await open('progress'); await press('panel-height'); const id = (screen.getAllByTestId(/^past-/)[0].props.testID as string); await press(id); await press('done-set-0'); const before = says('done-set-0'); await press('done-reps-up'); expect(says('done-set-0')).not.toBe(before); await press('undo'); expect(says('done-set-0')).toBe(before);
    await press('delete-session'); await press('delete-it'); expect(has(id)).toBe(false); await press('undo'); expect(has(id)).toBe(true);
  });
});

describe('Coach talks a movement through', () => {
  test('one tap starts it, it moves on by itself, and it can be paused and stopped', async () => {
    await open('today'); await press('start'); await press('talk-me-low'); await wait(500); const words = () => top('walk-words').props.children as string, first = words(); expect(first).toBeTruthy(); expect(has('log')).toBe(true);
    await wait(30_000); const second = words(); expect(second).not.toBe(first); await press('walk-pause'); const held = words(); await wait(30_000); expect(words()).toBe(held); await press('walk-stop'); expect(has('walk')).toBe(false); expect(has('log')).toBe(true);
  });
});

describe('what someone can’t do, or what is sore, stays out everywhere', () => {
  const people: Record<string, (s: Facts) => Facts> = { 'the floor is out and balance needs help': (s) => ({ ...s, profile: { ...s.profile, limits: ['floor'], helped: ['balance'] } }), 'a knee is sore': soreKnee };
  const idOf = (name: string) => movements.find((m) => m.name === name)!.id, ids = (at: RegExp) => screen.queryAllByTestId(at, { includeHiddenElements: true }).map((x) => x.props.testID as string);
  test.each(Object.keys(people))('the library: %s', async (who) => {
    const facts = people[who](launch()), seen = new Set<string>(); await open('library', 'start', people[who]);
    for (const way of ['part', 'gear', 'level']) { await press(`by-${way}`); for (const word of ids(new RegExp(`^${way}-`))) { await press(word); for (const id of ids(/^pick-/)) seen.add(id.slice(5)); } }
    expect(seen.size).toBeGreaterThan(20); expect([...seen].filter((id) => !fits(facts, id))).toEqual([]);
  });
  test.each(Object.keys(people))('short sessions: %s', async (who) => {
    const facts = people[who](launch()), seen = new Set<string>(); await open('snacks', 'start', people[who]);
    for (const where of ids(/^where-/)) { await press(where); for (const long of ids(/^minutes-/)) { await press(long); for (let turn = 0; turn < 3; turn += 1) { for (const one of ids(/^short-\d/)) { await press(one); seen.add(idOf(title())); } if (has('another')) await press('another'); } } }
    expect(seen.size).toBeGreaterThan(3); expect([...seen].filter((id) => !fits(facts, id))).toEqual([]);
  });
});

describe('the first launch', () => {
  const ids = (at: RegExp) => screen.queryAllByTestId(at).map((x) => x.props.testID as string), first = async (at: RegExp, n = 0) => { const one = ids(at)[n]; if (one) await press(one); };
  test('goes from hello to a plan of its own, and holds only what fits', async () => {
    await render(<Host version={stage} start={() => launch(undefined, undefined, true)} />); await wait(50); const walked: string[] = [];
    for (let i = 0; i < 60 && !has('place-today'); i += 1) {
      const step = ids(/^first-(welcome|name|goals|experience|age|weight|limits|careful|places|gear-.*|week|time|plan|save)$/).at(-1) ?? '?'; if (walked.at(-1) !== step) walked.push(step);
      if (step === 'first-name') await fireEvent.changeText(top('first-name-words'), 'Sam'); if (step === 'first-goals') { await first(/^goal-(?!note)/); await first(/^goal-(?!note)/, 1); } if (step === 'first-experience') await first(/^exp-/); if (step === 'first-age') await first(/^age-/, 2); if (step === 'first-weight') await press('first-pounds-up');
      if (step === 'first-limits') { const id = ids(/^limit-.*-cant$/)[0].split('-')[1]; await press(`limit-${id}-${id === 'floor' ? 'cant' : id === 'balance' ? 'help' : 'fine'}`); await press(has('limit-next') ? 'limit-next' : 'first-next'); continue; }
      if (step === 'first-careful') await press('careful-none'); if (step === 'first-places') await first(/^first-place-/); if (step.startsWith('first-gear-')) await first(/^have-/); if (step === 'first-week') for (const n of [0, 2, 4]) await first(/^train-/, n); if (step === 'first-time') await first(/^time-/, 1);
      const on = top('first-next').props.accessibilityState?.disabled; if (on) throw new Error(`No way on from ${step}, after ${walked.join(' ')}`); await press('first-next');
    }
    expect(walked.length).toBeGreaterThan(9); expect(has('place-today')).toBe(true); expect(has('start')).toBe(true);
    const offered = new Set<string>(); await press('panel-height'); for (const one of ids(/^lineup-\d/)) { await press(one); offered.add(title()); }
    const who = { ...launch(), profile: { ...launch().profile, limits: ['floor'], helped: ['balance'] } } as Facts; expect([...offered].map((n) => movements.find((m) => m.name === n)).filter((m) => m && !fits(who, m.id))).toEqual([]);
  });
});
test('talking to Coach can be sent or called off', async () => {
  await open('today'); await press('coach-button'); await press('coach-mic'); await wait(3000); await press('heard-cancel'); expect(has('hearing')).toBe(false); await press('coach-mic'); await wait(3000); await press('heard-use'); await wait(2000); expect(has('hearing')).toBe(false); expect(screen.getByTestId('start', { includeHiddenElements: true }).props.accessibilityLabel).toBe('Start Full body, 20 minutes');
});
test('a past workout in Coach’s answer shows its date and every set', async () => {
  await open('today'); await press('coach-button'); await fireEvent.press(screen.getByLabelText('What did I do last time?')); await wait(2000);
  expect(screen.getAllByText(/^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day, [A-Z][a-z]{2} \d+$/).length).toBeGreaterThan(0); expect(screen.queryByText(/^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day$/)).toBeNull(); expect(screen.getAllByText(/^Set 1: \d+ reps/).length).toBeGreaterThan(0);
});
test('the warm-up opens with something to do and ends in the workout', async () => {
  await open('warm-up'); expect(has('warm-next')).toBe(true); for (let i = 0; i < 6 && has('warm-next'); i += 1) await press('warm-next'); expect(has('log')).toBe(true);
});
test('the finish page says the true total from the very first moment', async () => {
  await render(<Host version={stage} start={() => launch('finish')} />); await act(async () => { jest.advanceTimersByTime(1); }); const done = launch('finish').sessions[0].moves, total = totalLifted(done); expect(total).toBeGreaterThan(0);
  for (let i = 0; i < 20; i += 1) { expect(title()).toBe(`${total.toLocaleString('en-US')} lb`); await wait(200); }
});

describe('live coaching says what it can do', () => {
  test('with no microphone it never asks anyone to hold and talk', async () => {
    await open('workout', 'live-refused'); expect(screen.getByText('I can’t hear you, but I can still talk you through it and count for you.')).toBeTruthy(); expect(screen.queryByText(/Hold to talk/)).toBeNull(); expect(says('live-talk')).not.toMatch(/Hold/);
  });
  test('when it isn’t sure it asks, and both answers do something', async () => {
    await open('workout', 'live-ask'); expect(says('live-yes')).toBe('Yes, Can you turn it down?'); expect(has('live-no')).toBe(true); await press('live-no'); expect(has('live-no')).toBe(false); await cleanup();
    await open('workout', 'live-ask'); await press('live-yes'); await wait(1500); expect(screen.queryByText(/Was that for me/)).toBeNull(); expect(screen.getByText(/Do you mean the weight/)).toBeTruthy();
  });
  test('a walk-through shows the cue and the whole line', async () => { await open('workout', 'live-walk'); expect(top('walk-cue').props.children).toBeTruthy(); expect(top('walk-words').props.numberOfLines).toBeUndefined(); });
  test('when the time is up it says so once, and can be put away', async () => { await open('workout', 'live-over'); expect(screen.getByText(/^That’s our hour/)).toBeTruthy(); expect(has('log')).toBe(true); await press('live-over-close'); expect(has('live-over')).toBe(false); });
});
test('the library says first how much it left out', async () => {
  const f = (s: Facts): Facts => ({ ...s, profile: { ...s.profile, limits: ['floor'], helped: ['balance'] } }), n = movements.filter((m) => !fits(f(launch()), m.id)).length; expect(n).toBeGreaterThan(0);
  await open('library', 'start', f); expect(screen.getAllByText(new RegExp(`${n} (of ${movements.length} )?left out`)).length).toBeGreaterThan(0);
});

// Shared Coach first asks how bad it is, so the way to help is added here.
test('something that hurts during a workout comes with a red way to get help', async () => {
  await open('workout', 'cues'); await press('coach-button'); await fireEvent.changeText(screen.getByTestId('coach-input'), 'my knee hurts'); await press('coach-send'); expect(screen.getByTestId('coach-link-get-help')).toBeTruthy();
});
test('a yes-or-no safety question becomes two short answers, and nothing else does', () => {
  expect(yesNo(['Yes, it’s sharp', 'No, just sore'])).toEqual([{ say: 'Yes, it’s sharp', word: 'Yes' }, { say: 'No, just sore', word: 'No' }]); expect(yesNo(['Hold my workout', 'No, just sore'])).toBeNull(); expect(yesNo(['Nothing', 'Yes'])).toBeNull();
});
