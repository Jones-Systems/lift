import { describe, expect, test } from '@jest/globals';
import { FULL_BODY, MOVEMENTS, replyFor, SNACKS, UPCOMING } from '../../src/variants/lab/data';
import {
  elapsedSeconds, initialState, isLogged, itemSummary, loggedCount, lookingAhead, positions, reducer, restLeft, setCount, weightText, type Action, type State,
} from '../../src/variants/lab/model';
import { byMonth, gains, HISTORY, series, shares, snackEntry, totalsOf, usual, workoutEntry } from '../../src/variants/lab/progress';
import { themeApp } from '../../src/variants/lab/themeApp';
import { movementClips } from '../../src/features/shared/figure/exercises';

const T = 1_800_000_000_000;
const run = (state: State, ...actions: Action[]) => actions.reduce(reducer, state);
const started = () => run(initialState('today', undefined, T), { type: 'start', now: T });
const logAll = (state: State) => {
  let s = state;
  while (s.session && s.session.phase !== 'done') s = run(s, { type: 'rest-end' }, { type: 'log', now: T });
  return s;
};

describe('starting', () => {
  test('viewing Workout never starts one, from a tab or from an address', () => {
    expect(run(initialState('today', undefined, T), { type: 'go', to: 'workout' }).session).toBeNull();
    expect(initialState('workout', undefined, T).session).toBeNull();
    expect(initialState('workout', 'nonsense', T).session).toBeNull();
  });

  test('starting twice keeps the workout already under way', () => {
    const s = run(started(), { type: 'log', now: T });
    expect(run(s, { type: 'start', now: T + 9000 }).session).toBe(s.session);
  });
});

describe('a workout', () => {
  test('a logged set moves to the next one and starts a rest; the rest running out records nothing', () => {
    const s = run(started(), { type: 'log', now: T });
    expect(s.session?.phase).toBe('rest');
    expect(s.session?.at).toEqual({ item: 0, set: 1 });
    expect(s.session?.beat).toBe(1);
    expect(restLeft(s.session!, T)).toBe(60);
    const after = run(s, { type: 'rest-end' });
    expect(after.session?.phase).toBe('work');
    expect(loggedCount(after.session!)).toBe(1);
  });

  test('a second tap while resting records nothing', () => {
    const s = run(started(), { type: 'log', now: T });
    expect(run(s, { type: 'log', now: T })).toBe(s);
  });

  test('people can step back and forth, and correcting a set keeps the count and starts no new rest', () => {
    const s = run(started(), { type: 'log', now: T }, { type: 'browse', by: -1 });
    expect(s.session?.phase).toBe('rest');
    expect(isLogged(s.session!, s.session!.at)).toBe(true);
    // Going to a set during a rest only looks at it. Changing it is a choice of its own.
    expect(run(s, { type: 'goto', at: { item: 0, set: 0 } }).session?.phase).toBe('rest');
    const fixed = run(s, { type: 'start-here' }, { type: 'set-draft', draft: { reps: 7 } }, { type: 'log', now: T + 120_000 });
    expect(fixed.session?.logged['0:0']).toEqual({ reps: 7, kg: 12 });
    expect(loggedCount(fixed.session!)).toBe(1);
    expect(fixed.session?.phase).toBe('work');
    expect(run(s, { type: 'start-here' }, { type: 'log', now: T + 5000 }).session?.phase).toBe('rest');
    expect(run(started(), { type: 'browse', by: -1 }).session?.at).toEqual({ item: 0, set: 0 });
  });

  test('pausing stops the clock and the rest', () => {
    const paused = run(started(), { type: 'log', now: T + 10_000 }, { type: 'pause', now: T + 20_000 });
    expect(elapsedSeconds(paused.session!, T + 500_000)).toBe(20);
    expect(restLeft(paused.session!, T + 500_000)).toBe(50);
    const back = run(paused, { type: 'resume', now: T + 500_000 });
    expect(elapsedSeconds(back.session!, T + 500_000)).toBe(20);
    expect(restLeft(back.session!, T + 501_000)).toBe(49);
  });

  test('a skipped set is offered again before the workout is done', () => {
    let s = run(started(), { type: 'goto', at: { item: 4, set: 0 } }, { type: 'log', now: T });
    expect(s.session?.at).toEqual({ item: 0, set: 0 });
    s = logAll(s);
    expect(loggedCount(s.session!)).toBe(setCount(FULL_BODY.items));
  });

  test('finishing celebrates, saves one entry that opens in History, and adds up truthfully', () => {
    const s = run(logAll(started()), { type: 'finish', now: T + 34 * 60_000 });
    expect(s.session).toBeNull();
    expect(s.finished).toMatchObject({ minutes: 34, sets: 11, title: 'Full-body strength' });
    expect(s.finished?.kg).toBe(10 * 12 * 2 + 8 * 14 + (10 * 8 * 2 + 8 * 10) * 2 + 12 * 10 * 2 + 10 * 12 + 10 * 14 * 2);
    expect(s.history).toHaveLength(HISTORY.length + 1);
    const opened = run(s, { type: 'close-finish', to: 'history' });
    expect(opened).toMatchObject({ screen: 'history', entry: s.finished?.id, finished: null });
  });

  test('finishing with nothing logged saves nothing', () => {
    const s = run(started(), { type: 'finish', now: T });
    expect(s).toMatchObject({ session: null, finished: null });
    expect(s.history).toHaveLength(HISTORY.length);
  });
});

describe('changing a workout', () => {
  test('swap, sets and order change today’s plan and can be undone', () => {
    const plan = initialState('plan', undefined, T);
    const s = run(plan, { type: 'swap', item: 1, move: 'wallpush' });
    expect(s.workout.items[1].move).toBe('wallpush');
    expect(run(s, { type: 'undo-edit' }).workout).toEqual(plan.workout);
    expect(run(plan, { type: 'edit-set', item: 0, set: 2, patch: { kg: 16 } }).workout.items[0].sets.map((x) => x.kg)).toEqual([12, 12, 16]);
    expect(run(plan, { type: 'move-item', item: 0, by: 1 }).workout.items[0].move).toBe('press');
    expect(run(plan, { type: 'move-item', item: 0, by: -1 })).toBe(plan);
  });

  test('a recorded set is never changed by an edit, a lighter day or a shorter one', () => {
    const s = run(started(), { type: 'log', now: T }, { type: 'offer', id: 'lighter', now: T }, { type: 'offer', id: 'shorten', now: T });
    expect(s.session?.logged['0:0']).toEqual({ reps: 10, kg: 12 });
    expect(s.session?.items[0].sets[0].kg).toBe(12);
    expect(s.session?.items[0].sets[1].kg).toBeLessThan(12);
    expect(s.session?.items).toHaveLength(3);
    expect(run(s, { type: 'swap', item: 0, move: 'bridge' })).toBe(s);
  });

  test('shortening keeps every movement already begun, and can finish the workout', () => {
    const skipped = run(started(), { type: 'goto', at: { item: 4, set: 0 } }, { type: 'log', now: T }, { type: 'offer', id: 'shorten', now: T });
    expect(skipped.session?.items).toHaveLength(5);
    let s = started();
    for (let i = 0; i < 9; i += 1) s = run(s, { type: 'rest-end' }, { type: 'log', now: T });
    s = run(s, { type: 'offer', id: 'shorten', now: T });
    expect(s.session).toMatchObject({ phase: 'done', rest: null });
    expect(run(s, { type: 'add-set', item: 0 }).session?.phase).toBe('work');
  });
});

describe('words', () => {
  test('no weight is always said as bodyweight', () => {
    expect(weightText('calf', 0)).toBe('Bodyweight');
    expect(weightText('press', 8)).toBe('8 kg each');
    expect(itemSummary(FULL_BODY.items[4]).weight).toBe('Bodyweight');
    expect(itemSummary({ key: 'k', move: 'split', sets: [{ reps: 8, kg: 0 }, { reps: 8, kg: 4 }] }).weight).toBe('Bodyweight to 4 kg');
    expect(itemSummary(FULL_BODY.items[0])).toEqual({ sets: '3 sets', reps: '8–10 reps', weight: '12–14 kg' });
  });

  test('every movement the app can show has a clip that really shows it', () => {
    for (const m of Object.values(MOVEMENTS)) {
      expect(movementClips[m.clip]).toBeDefined();
      for (const other of m.swaps) expect(MOVEMENTS[other]).toBeDefined();
    }
    for (const { workout } of UPCOMING) expect(positions(workout.items).length).toBeGreaterThan(0);
  });

  test('the coach hears a sore knee inside other words', () => {
    expect(replyFor('My knee still hurts').offer?.id).toBe('swap');
    expect(replyFor('Every time I sit down it hurts').offer?.id).toBe('swap');
    expect(replyFor('I only have 20 minutes').offer?.id).toBe('shorten');
    expect(replyFor('I feel ill').offer?.id).toBe('breather');
  });

  test('looking ahead during a rest never skips the next set, unless you choose to', () => {
    const resting = run(started(), { type: 'log', now: T });
    const ahead = run(resting, { type: 'browse', by: 1 });
    expect(lookingAhead(resting.session!)).toBe(false);
    expect(lookingAhead(ahead.session!)).toBe(true);
    expect(run(ahead, { type: 'rest-end' }).session?.at).toEqual({ item: 0, set: 1 });
    expect(run(ahead, { type: 'start-here' }).session?.at).toEqual({ item: 0, set: 2 });
  });

  test('gentler is always an easier movement, and says so', () => {
    const asked = (s: State) => run(s, { type: 'ask', text: 'This hurts' }, { type: 'answer' });
    const at = (item: number) => asked(run(started(), { type: 'goto', at: { item, set: 0 } }));
    expect(at(1).chat.at(-1)?.offer?.label).toBe('Swap to wall push-up');
    const press = at(1);
    const swapped = run(press, { type: 'offer', id: 'swap', chat: press.chat.at(-1)?.id, now: T });
    expect(swapped.session?.items[1].move).toBe('wallpush');
    expect(swapped.chat.at(-1)?.outcome).toBe('Wall push-up it is.');
    expect(swapped.notice).toBeNull();
    // Nothing here is clearly easier than a calf raise, so it gets shorter instead of swapped.
    const calf = at(4);
    expect(calf.chat.at(-1)?.offer?.id).toBe('lighter');
    expect(run(calf, { type: 'offer', id: 'lighter', now: T }).session?.items[4].sets[0]).toEqual({ reps: 9, kg: 0 });
  });

  test('the coach offers only what can be done now, and hears a breather as a breather', () => {
    const say = (s: State, text: string) => run(s, { type: 'ask', text }, { type: 'answer' }).chat.at(-1);
    const idle = initialState('coach', undefined, T);
    expect(say(idle, 'I have chest pain')?.offer).toBeUndefined();
    expect(say(started(), 'I can’t catch my breath')?.offer?.id).toBe('stop');
    expect(say(idle, 'I’m not feeling well')?.offer?.id).toBe('lighter');
    expect(say(started(), 'Is a longer breather ok?')?.offer?.id).not.toBe('stop');
  });

  test('the coach never offers a swap the workout cannot make', () => {
    const asked = (s: State) => run(s, { type: 'ask', text: 'My knee is sore' }, { type: 'answer' }).chat.at(-1)?.offer?.id;
    expect(asked(started())).toBe('swap');
    expect(asked(run(started(), { type: 'log', now: T }))).toBe('lighter');
  });

  test('the coach answers worrying words with care first', () => {
    expect(replyFor('My chest feels tight').text).toMatch(/get medical help now/);
    expect(replyFor('I’m not feeling well').offer?.id).toBe('breather');
    expect(replyFor('This isn’t working for me').offer?.id).toBe('swap');
    expect(replyFor('purple').offer).toBeDefined();
  });
});

describe('progress', () => {
  test('charts add up to the entries behind them', () => {
    const all = totalsOf(HISTORY);
    expect(series(HISTORY, 'life', 'kg', 'All').at(-1)?.value).toBe(all.kg);
    expect(series(HISTORY, 'life', 'min', 'All').at(-1)).toMatchObject({ value: all.minutes, snack: all.snackMinutes });
    const life = series(HISTORY, 'life', 'kg', 'All').map((p) => p.value);
    expect([...life].sort((a, b) => a - b)).toEqual(life);
    const weeks = series(HISTORY, 'week', 'kg', 'All');
    expect(weeks).toHaveLength(8);
    expect(weeks.at(-1)).toMatchObject({ current: true, long: 'This week, so far' });
    const byArea = (['Legs', 'Push', 'Pull', 'Core'] as const).reduce((n, area) => n + (series(HISTORY, 'week', 'kg', area).at(-1)?.value ?? 0), 0);
    expect(byArea).toBe(weeks.at(-1)?.value);
  });

  test('a snack adds minutes and never weight', () => {
    const before = initialState('today', undefined, T);
    const s = run(before, { type: 'snack', id: SNACKS[0].id });
    expect(totalsOf(s.history).minutes - totalsOf(before.history).minutes).toBe(SNACKS[0].minutes);
    expect(totalsOf(s.history).kg).toBe(totalsOf(before.history).kg);
  });

  test('History groups by month, newest first, and loses nothing', () => {
    const months = byMonth(HISTORY);
    expect(months[0].month).toBe('October 2026');
    expect(months.reduce((n, m) => n + m.entries.length, 0)).toBe(HISTORY.length);
  });

  test('the usual week leaves out the one still going', () => {
    const p = (value: number, current: boolean) => ({ key: `${value}`, label: '', long: '', value, snack: 0, current });
    expect(usual([p(100, false), p(200, false), p(10, true)])).toBe(150);
    expect(usual([p(10, true)])).toBe(0);
  });

  test('shares of the body always add up to 100', () => {
    const part = shares(HISTORY.filter((e) => e.ago < 56));
    expect(Object.values(part).reduce((n, x) => n + x, 0)).toBe(100);
    expect(Object.values(shares([])).every((x) => x === 0)).toBe(true);
  });

  test('getting stronger only claims weights that really went up', () => {
    const at = (id: string, ago: number, kg: number) => workoutEntry(id, 'Test', ago, 10, [{ move: 'squat', sets: [{ reps: 5, kg }] }, { move: 'calf', sets: [{ reps: 5, kg: 0 }] }]);
    expect(gains([at('new', 1, 12), at('old', 40, 8), snackEntry('s', 'Walk', 2, 2)])).toEqual([{ move: 'squat', from: 8, to: 12 }]);
    expect(gains([at('new', 1, 8), at('old', 40, 12)])).toEqual([]);
  });

  test('the address that shows one entry opens a workout with sets in it', () => {
    const s = initialState('progress', 'entry', T);
    expect(s.screen).toBe('history');
    expect(s.history.find((e) => e.id === s.entry)?.moves.length).toBeGreaterThan(0);
  });
});

describe('which themes have their own app', () => {
  test('only 01 and 02, and they are two different ones', () => {
    expect(themeApp('01')).not.toBeNull();
    expect(themeApp('02')).not.toBeNull();
    expect(themeApp('01')).not.toBe(themeApp('02'));
    for (const id of ['core', '03', '04', '05', '06', '07', '08', '09', '10']) expect(themeApp(id)).toBeNull();
  });
});
