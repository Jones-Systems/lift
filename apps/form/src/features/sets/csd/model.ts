// "Simple or detailed" (CSD): sample data and the logic all ten versions share. Every person, date and number here is
// invented. A piece is one thing a screen can say. Hiding a piece never deletes what it shows, and care notes, sets already
// logged and the log controls are not pieces, so no version can hide them.

export type Screen = 'today' | 'set' | 'progress';
/** usual: eight weeks of training. mixed: the same, but one movement has never been done. new: joined today. back: five weeks after the last visit. */
export type Account = 'usual' | 'mixed' | 'new' | 'back';
export type PieceId = 'why' | 'plan' | 'feel' | 'lastday' | 'week' | 'time' | 'last' | 'effort' | 'rest' | 'pace' | 'plates' | 'trend' | 'total'
  | 'workouts' | 'lift' | 'sets' | 'hard' | 'hours' | 'days';
export type Series = Readonly<{ kind: 'bars' | 'line'; points: readonly (number | null)[]; unit: string; one: string }>;
export type Piece = Readonly<{
  id: PieceId; screen: Screen;
  /** Short name in everyday words. */ name: string;
  /** The question it answers. */ ask: string;
  /** The number, with `span` giving its unit and time span. Empty when there is nothing to show yet. */ value: string; span: string;
  /** The same thing as a plain sentence. */ say: string;
  /** One step further. */ more: string;
  series?: Series;
  /** True when there is nothing logged yet; `say` then explains when it fills in. */ empty?: true;
}>;

export const SCREENS: readonly Screen[] = ['today', 'set', 'progress'];
export const SCREEN_NAME: Record<Screen, string> = { today: 'Today', set: 'During a set', progress: 'Progress' };
/** Most useful first. Versions that go from less to more add pieces in this order. */
export const ORDER: Record<Screen, readonly PieceId[]> = {
  today: ['plan', 'feel', 'lastday', 'week', 'why', 'time'],
  set: ['last', 'effort', 'rest', 'trend', 'pace', 'plates', 'total'],
  progress: ['workouts', 'lift', 'sets', 'hard', 'hours', 'days'],
};
export const ALL_PIECES: readonly PieceId[] = SCREENS.flatMap((s) => ORDER[s]);
export const screenOf = (id: PieceId): Screen => SCREENS.find((s) => ORDER[s].includes(id)) ?? 'today';

/* ---------------- the sample workout ---------------- */

export type Move = Readonly<{ id: 'back-squat' | 'romanian-deadlift' | 'bent-over-row'; name: string; many: string; reps: number; kg: number; last: readonly number[]; lastKg: number; cue: string; cue2: string; pace: string; trend: readonly (number | null)[]; restMin: number }>;
const base = {
  squat: { id: 'back-squat', name: 'Back squat', many: 'back squats', reps: 8, cue: 'Sit down between your feet.', cue2: 'Keep your whole foot on the floor.', pace: '3 seconds down, 1 second up', restMin: 2 },
  rdl: { id: 'romanian-deadlift', name: 'Romanian deadlift', many: 'Romanian deadlifts', reps: 10, cue: 'Send your hips back.', cue2: 'Let the bar stay close to your legs.', pace: '3 seconds down, 1 second up', restMin: 2 },
  row: { id: 'bent-over-row', name: 'Bent-over row', many: 'bent-over rows', reps: 10, cue: 'Pull toward your belly.', cue2: 'Keep your back long and still.', pace: '1 second up, 2 seconds down', restMin: 1.5 },
} as const;
const MOVES: Record<Account, readonly Move[]> = {
  usual: [
    { ...base.squat, kg: 40, last: [8, 8, 7], lastKg: 40, trend: [30, 32.5, 32.5, null, 35, 37.5, 37.5, 40] },
    { ...base.rdl, kg: 30, last: [10, 10, 10], lastKg: 30, trend: [25, 25, 27.5, null, 27.5, 30, 30, 30] },
    { ...base.row, kg: 22.5, last: [10, 10, 9], lastKg: 20, trend: [15, 15, 17.5, null, 17.5, 20, 20, 20] },
  ],
  mixed: [
    { ...base.squat, kg: 40, last: [8, 8, 7], lastKg: 40, trend: [30, 32.5, 32.5, null, 35, 37.5, 37.5, 40] },
    { ...base.rdl, kg: 30, last: [10, 10, 10], lastKg: 30, trend: [25, 25, 27.5, null, 27.5, 30, 30, 30] },
    { ...base.row, kg: 20, last: [], lastKg: 0, trend: [] },
  ],
  new: [
    { ...base.squat, kg: 20, last: [], lastKg: 0, trend: [] },
    { ...base.rdl, kg: 20, last: [], lastKg: 0, trend: [] },
    { ...base.row, kg: 20, last: [], lastKg: 0, trend: [] },
  ],
  back: [
    { ...base.squat, kg: 35, last: [8, 7, 6], lastKg: 42.5, trend: [37.5, 40, 40, 42.5, null, null, null, null] },
    { ...base.rdl, kg: 27.5, last: [10, 9, 9], lastKg: 32.5, trend: [30, 30, 32.5, 32.5, null, null, null, null] },
    { ...base.row, kg: 17.5, last: [10, 9, 8], lastKg: 22.5, trend: [20, 20, 22.5, 22.5, null, null, null, null] },
  ],
};
export const movesOf = (account: Account): readonly Move[] => MOVES[account];
export const SETS = 3;
export const kg = (n: number): string => `${Number(n.toFixed(2))} kg`;

type Facts = { day: string; weekday: string; lastDate: string; lastShort: string; sinceDays: string; minutes: readonly (number | null)[]; workouts: readonly (number | null)[]; hard: readonly (number | null)[]; weeks: readonly string[]; range: string; since: string; care: string; missed: string };
const FACTS: Record<Exclude<Account, 'mixed'>, Facts> = {
  usual: {
    day: 'Tuesday 24 November', weekday: 'Tuesday', lastDate: 'Sunday 22 November', lastShort: 'Sunday', sinceDays: '2 days',
    workouts: [2, 3, 2, null, 3, 3, 2, 3], minutes: [70, 108, 71, null, 104, 110, 69, 107], hard: [null, null, null, null, 3, 2.5, 2, 2],
    weeks: ['28 Sep', '5 Oct', '12 Oct', '19 Oct', '26 Oct', '2 Nov', '9 Nov', '16 Nov'], range: '28 September to 22 November', since: '28 September',
    care: 'You noted a sore right knee on Sunday. If it hurts today, stop and see a doctor or physio.', missed: 'Nothing was logged in the week of 19 October.',
  },
  new: {
    day: 'Tuesday 24 November', weekday: 'Tuesday', lastDate: '', lastShort: '', sinceDays: '', workouts: [], minutes: [], hard: [], weeks: [], range: '', since: '',
    care: 'If anything hurts, or you feel dizzy, stop and see a doctor.', missed: '',
  },
  back: {
    day: 'Sunday 10 January', weekday: 'Sunday', lastDate: 'Sunday 6 December', lastShort: '6 December', sinceDays: '5 weeks',
    workouts: [2, 3, 3, 2, null, null, null, null], minutes: [69, 107, 105, 70, null, null, null, null], hard: [2, 2, 2, 2.5, null, null, null, null],
    weeks: ['9 Nov', '16 Nov', '23 Nov', '30 Nov', '7 Dec', '14 Dec', '21 Dec', '28 Dec'], range: '9 November to 3 January', since: '28 September',
    care: 'You noted a sore right knee in November. If it hurts today, stop and see a doctor or physio.', missed: 'Nothing was logged in the four weeks from 7 December.',
  },
};
export const factsOf = (account: Account): Facts => FACTS[account === 'mixed' ? 'usual' : account];
export const WORKOUT = { name: 'Legs and back', minutes: 35 } as const;

const sum = (xs: readonly (number | null)[]): number => xs.reduce<number>((n, x) => n + (x ?? 0), 0);
const list = (xs: readonly number[]): string => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : `${xs[0] ?? ''}`);
export type Logged = Readonly<{ move: number; set: number; reps: number; kg: number }>;

/** Everything a screen could say for this account, most useful first. */
export function piecesOf(account: Account, screen: Screen, move = 0, logged: readonly Logged[] = []): Piece[] {
  const f = factsOf(account), m = MOVES[account][move], fresh = account === 'new', back = account === 'back';
  const nothing = (id: PieceId, name: string, ask: string, say: string): Piece => ({ id, screen, name, ask, value: '', span: '', say, more: say, empty: true });
  const make = (id: PieceId): Piece => {
    switch (id) {
      case 'plan': return { id, screen, name: 'The three movements', ask: 'What will I be doing?', value: '9 sets', span: 'of 3 movements today',
        say: 'Three movements today, three sets of each.', more: MOVES[account].map((x) => `${x.name}, 3 sets of ${x.reps} with ${kg(x.kg)}`).join('. ') + '.' };
      case 'feel': return { id, screen, name: 'How hard it should feel', ask: 'How hard should it feel?', value: '2 reps', span: 'left in you when each set ends',
        say: 'End each set while you could still do about two more.', more: back ? 'After five weeks away, today starts lighter than your last visit, so expect to have more left than that.' : 'If you could do four or more, go up a little next time. If you could do none, go down.' };
      case 'lastday': return fresh ? nothing(id, 'Last time', 'How did last time go?', 'No last time yet. This fills in after today.')
        : { id, screen, name: 'Last time', ask: 'How did last time go?', value: `${back ? 35 : 36} min`, span: `for all 9 sets, ${f.lastDate}`, say: `On ${f.lastDate} you finished all nine sets in ${back ? 35 : 36} minutes.`,
          more: MOVES[account].map((x) => `${x.name}: ${list(x.last)} reps with ${kg(x.lastKg)}`).join('. ') + '.' };
      case 'week': return { id, screen, name: 'This week', ask: 'Where am I this week?', value: '1 of 3', span: 'workouts planned this week', say: back ? 'This is your first workout since 6 December.' : 'This is the first of three workouts this week.',
        more: fresh ? 'The next two are planned for Thursday and Sunday.' : back ? 'The next two are planned for Tuesday and Thursday.' : 'The next two are planned for Thursday and Sunday. Last week you did all three.' };
      case 'why': return fresh ? { id, screen, name: 'Why this workout', ask: 'Why this workout?', value: 'First', span: 'workout, chosen from your answers', say: 'It starts with an empty bar, so you can find a weight that suits you.', more: 'You said you have a bar at home and about 35 minutes.' }
        : { id, screen, name: 'Why this workout', ask: 'Why this workout?', value: f.sinceDays, span: `since your last workout, ${f.lastDate}`, say: back ? 'It is the workout you know, with less weight than on 6 December.' : 'It is the next one in your plan, two days after Sunday.',
          more: back ? 'Back squat starts at 35 kg instead of 42.5 kg. You can change it on any set.' : 'The bent-over row goes up from 20 to 22.5 kg because you did nearly every rep on Sunday.' };
      case 'time': return { id, screen, name: 'Where the time goes', ask: 'Where do the 35 minutes go?', value: '35 min', span: 'about, with rests', say: 'About 35 minutes: 5 to warm up, 14 lifting and 16 resting.', more: 'Rests are 2 minutes for the squat and deadlift, and a minute and a half for the row.' };
      case 'last': return !m.last.length ? nothing(id, 'Last time', 'What did I do last time?', `No last time yet. This fills in after your first ${m.name.toLowerCase()}.`)
        : { id, screen, name: 'Last time', ask: 'What did I do last time?', value: m.last.join(', '), span: `reps with ${kg(m.lastKg)}, ${f.lastDate}`, say: `On ${f.lastDate} you did ${list(m.last)} reps with ${kg(m.lastKg)}.`,
          more: m.kg > m.lastKg ? `Today is ${kg(m.kg - m.lastKg)} heavier.` : m.kg < m.lastKg ? `Today is ${kg(m.lastKg - m.kg)} lighter, after five weeks away.` : `Today is the same weight. One more rep on the last set would match your target of ${m.reps}.` };
      case 'effort': return { id, screen, name: 'How hard', ask: 'How hard should this set feel?', value: '2 reps', span: 'left in you at the end of the set', say: 'Stop while you could still do about two more.', more: 'If the last rep slows right down, the set is done, whatever the number says.' };
      case 'rest': return { id, screen, name: 'Rest', ask: 'How long do I rest?', value: m.restMin === 2 ? '2 min' : '1½ min', span: 'before the next set', say: `Rest about ${m.restMin === 2 ? 'two minutes' : 'a minute and a half'} after this set.`, more: 'Longer is fine. The next set waits until you are ready.' };
      case 'pace': return { id, screen, name: 'Pace', ask: 'How fast should I go?', value: m.pace.split(',')[0], span: m.pace.split(', ')[1], say: `Take ${m.pace.replace(', ', ' and ')}.`, more: 'Count it in your head for the first two reps, then let it settle.' };
      case 'plates': {
        const bar = m.kg < 20 ? 15 : 20, side = (m.kg - bar) / 2;
        return { id, screen, name: 'On the bar', ask: 'What goes on the bar?', value: side ? kg(side) : 'Bar only', span: side ? `each side of the ${bar} kg bar` : `the empty bar is ${bar} kg`,
          say: side ? `Put ${kg(side)} on each side of the ${bar} kg bar.` : `No plates today. The empty bar is ${bar} kg.`, more: `That makes ${kg(m.kg)} in all.` };
      }
      case 'trend': {
        if (!m.trend.length) return nothing(id, 'Last 8 weeks', 'Am I lifting more than before?', `Nothing to compare yet. This needs two workouts with a ${m.name.toLowerCase()} in them.`);
        const seen = m.trend.filter((x): x is number => x !== null);
        return { id, screen, name: 'Last 8 weeks', ask: 'Am I lifting more than before?', value: `${seen[0]} to ${kg(seen[seen.length - 1])}`, span: `best set of ${m.reps} each week, last 8 weeks`, say: `Over the last eight weeks your ${m.name.toLowerCase()} went from ${kg(seen[0])} to ${kg(seen[seen.length - 1])}.`, more: f.missed, series: { kind: 'line', points: m.trend, unit: 'kg', one: 'kg' } };
      }
      case 'total': {
        const mine = logged.filter((x) => x.move === move), total = mine.reduce((n, x) => n + x.reps * x.kg, 0);
        return mine.length ? { id, screen, name: 'Lifted so far', ask: 'How much have I lifted so far?', value: `${total.toLocaleString('en-GB')} kg`, span: `today, ${mine.length} ${mine.length === 1 ? 'set' : 'sets'} of ${m.name.toLowerCase()}`, say: `So far today: ${mine.map((x) => `${x.reps} reps with ${kg(x.kg)}`).join(', then ')}.`, more: 'Reps times weight, added up for this movement.' }
          : nothing(id, 'Lifted so far', 'How much have I lifted so far?', 'Nothing logged for this movement today. It adds up after your first set.');
      }
      case 'workouts': return fresh ? nothing(id, 'Workouts', 'How often have I trained?', 'Nothing logged yet. Your first workout will show here.')
        : { id, screen, name: 'Workouts', ask: 'How often have I trained?', value: `${sum(f.workouts)}`, span: 'workouts in the last 8 weeks', say: back ? 'You trained ten times in the four weeks before your break.' : 'You trained eighteen times in the last eight weeks.', more: f.missed, series: { kind: 'bars', points: f.workouts, unit: 'workouts', one: 'workout' } };
      case 'lift': {
        const sq = MOVES[account][0].trend, seen = sq.filter((x): x is number => x !== null);
        return fresh ? nothing(id, 'Back squat', 'Is my back squat changing?', 'This needs two workouts with a back squat in them.')
          : { id, screen, name: 'Back squat', ask: 'Is my back squat changing?', value: `${seen[0]} to ${kg(seen[seen.length - 1])}`, span: 'best set of 8 each week, last 8 weeks', say: `Your best set of eight back squats went from ${kg(seen[0])} to ${kg(seen[seen.length - 1])}.`, more: f.missed, series: { kind: 'line', points: sq, unit: 'kg', one: 'kg' } };
      }
      case 'sets': return fresh ? nothing(id, 'Sets', 'How many sets have I done?', 'Nothing logged yet. Sets are counted as you log them.')
        : { id, screen, name: 'Sets', ask: 'How many sets have I done?', value: `${sum(f.workouts) * 9}`, span: 'sets in the last 8 weeks', say: `You logged ${sum(f.workouts) * 9} sets in the last eight weeks, nine in each workout.`, more: f.missed, series: { kind: 'bars', points: f.workouts.map((x) => (x === null ? null : x * 9)), unit: 'sets', one: 'set' } };
      case 'hard': return fresh ? nothing(id, 'Effort', 'How hard have I been working?', 'Nothing logged yet. You can note how a set felt after you log it.')
        : { id, screen, name: 'Effort', ask: 'How hard have I been working?', value: back ? '2 to 2.5' : '3 to 2', span: 'reps left at the end of a set, weekly average', say: back ? 'Before your break you stopped most sets with about two reps left.' : 'You now stop most sets with about two reps left. In October it was three.',
          more: back ? 'Logged on all 90 sets.' : 'Logged on 99 of 162 sets. Effort was not logged before 26 October.', series: { kind: 'line', points: f.hard, unit: 'reps left', one: 'rep left' } };
      case 'hours': {
        const mins = sum(f.minutes);
        return fresh ? nothing(id, 'Time', 'How long have I trained?', 'Nothing logged yet. Time counts from Start to Finish.')
          : { id, screen, name: 'Time', ask: 'How long have I trained?', value: `${Math.floor(mins / 60)} h ${mins % 60} min`, span: 'of training in the last 8 weeks', say: `That is about ${Math.round(mins / sum(f.workouts))} minutes for each workout.`, more: f.missed, series: { kind: 'bars', points: f.minutes, unit: 'minutes', one: 'minute' } };
      }
      case 'days': return fresh ? nothing(id, 'Days', 'Which days do I train?', 'Nothing logged yet. Your days will show after a week or two.')
        : { id, screen, name: 'Days', ask: 'Which days do I train?', value: 'Tuesday', span: `most often: ${back ? '4 of 10' : '7 of 18'} workouts in 8 weeks`, say: back ? 'Tuesday 4 times, Thursday 3 times and Sunday 3 times.' : 'Tuesday 7 times, Thursday 6 times and Sunday 5 times.', more: 'Counted from the day you pressed Finish.' };
    }
  };
  return ORDER[screen].map(make);
}

/* ---------------- what shows, and how it changes ---------------- */

/** The pieces a person has on each screen. Order follows `ORDER` unless a version lets people arrange it. */
export type Shown = Readonly<Record<Screen, readonly PieceId[]>>;
/** How Form comes: the plan and how hard it should feel, last time during a set, and one line of progress. */
export const USUAL: Shown = { today: ['plan', 'feel'], set: ['last', 'effort'], progress: ['workouts', 'lift'] };
export const EVERYTHING: Shown = ORDER;
/** Three ways to have the same workout. */
export type WayId = 'next' | 'plan' | 'whole';
export const WAYS: readonly { id: WayId; name: string; says: string; shown: Shown }[] = [
  { id: 'next', name: 'What to do next', says: 'One thing at a time, in words.', shown: { today: [], set: [], progress: [] } },
  { id: 'plan', name: 'The plan around it', says: 'The workout, how hard, and last time.', shown: { today: ['plan', 'feel'], set: ['last', 'effort'], progress: ['workouts', 'lift'] } },
  { id: 'whole', name: 'The whole picture', says: 'Every set, effort and the last eight weeks.', shown: ORDER },
];

export const firstOf = (screen: Screen, count: number): readonly PieceId[] => ORDER[screen].slice(0, Math.max(0, Math.min(count, ORDER[screen].length)));
const inOrder = (screen: Screen, ids: readonly PieceId[]): PieceId[] => ORDER[screen].filter((id) => ids.includes(id));
export function toggle(shown: Shown, id: PieceId, on = !shown[screenOf(id)].includes(id)): Shown {
  const s = screenOf(id), rest = shown[s].filter((x) => x !== id);
  return { ...shown, [s]: on ? inOrder(s, [...rest, id]) : rest };
}
/** Exactly what a change adds and takes away, by screen. */
export function difference(from: Shown, to: Shown): { screen: Screen; adds: PieceId[]; removes: PieceId[] }[] {
  return SCREENS.map((screen) => ({ screen, adds: to[screen].filter((x) => !from[screen].includes(x)), removes: from[screen].filter((x) => !to[screen].includes(x)) }));
}
export const same = (a: Shown, b: Shown): boolean => difference(a, b).every((d) => !d.adds.length && !d.removes.length);
export const nameOf = (id: PieceId): string => piecesOf('usual', screenOf(id)).find((p) => p.id === id)?.name ?? id;
/** "last time, rest and pace", to finish a sentence. */
export function names(ids: readonly PieceId[]): string {
  const xs = ids.map((id) => nameOf(id).replace(/^./, (c) => c.toLowerCase()));
  return xs.length < 2 ? xs[0] ?? '' : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

/* ---------------- how well you know a movement ---------------- */

/** How much a movement shows. A step is about help, never about the person. */
export type Help = 0 | 1 | 2;
export const HELP: Record<Help, { name: string; adds: string }> = {
  0: { name: 'One line', adds: '' }, 1: { name: 'A few lines', adds: 'the cue and last time' }, 2: { name: 'Full help', adds: 'the picture, the steps and how hard' },
};
/** Full help the first three times, a few lines until the tenth, then one line. */
export const helpFor = (times: number): Help => (times < 3 ? 2 : times < 10 ? 1 : 0);
/** Workouts each movement has been finished in. */
const TIMES: Record<Account, readonly number[]> = { usual: [14, 9, 9], mixed: [14, 9, 0], new: [0, 0, 0], back: [20, 15, 4] };
export const timesOf = (account: Account, move: number): number => TIMES[account][move];
export const timesSaid = (n: number): string => (n === 0 ? 'New to you' : n === 1 ? 'Done once' : n === 2 ? 'Done twice' : `Done ${n} times`);
const STEPS: readonly (readonly string[])[] = [
  ['Rest the bar across your upper back.', 'Sit down between your feet.', 'Stand up through your whole foot.'],
  ['Stand tall, bar against your thighs.', 'Send your hips back, bar close to your legs.', 'Stand up once the backs of your legs feel tight.'],
  ['Lean forward from the hips, back long.', 'Pull the bar toward your belly.', 'Lower it until your arms are straight.'],
];
export const stepsOf = (move: number): readonly string[] => STEPS[move];
/** A movement's eight weeks. Someone back after a break first did the row in the week of 23 November, so earlier weeks are missing. */
export function trendFor(account: Account, move: number): Piece {
  const p = piecesOf(account, 'set', move).find((x) => x.id === 'trend')!;
  return account === 'back' && move === 2 && p.series ? { ...p, series: { ...p.series, points: p.series.points.map((x, i) => (i < 2 ? null : x)) } } : p;
}

/* ---------------- Form noticing ---------------- */

/** Opening the same piece on this many different workouts is when Form asks, once, whether to leave it open. */
export const ASK_AFTER = 3;
export type Habit = Readonly<{ opened: number; answer: 'none' | 'leave' | 'never' }>;
export const shouldAsk = (h: Habit | undefined): boolean => !!h && h.answer === 'none' && h.opened >= ASK_AFTER;

/* ---------------- borrowing ---------------- */

export type Loan = 'look' | 'set' | 'workout' | 'stay';
export type LoanEvent = 'leave-screen' | 'log-set' | 'finish-workout' | 'next-day';
/** Whether borrowed detail goes back after something happens. `stay` only ends when the person says so. */
export function loanEnds(loan: Loan, event: LoanEvent): boolean {
  if (loan === 'stay') return false;
  if (event === 'next-day' || event === 'finish-workout') return true;
  if (loan === 'look') return event === 'leave-screen' || event === 'log-set';
  return loan === 'set' && event === 'log-set';
}

/* ---------------- the workout ---------------- */

export type Workout = Readonly<{ status: 'waiting' | 'on' | 'done'; move: number; set: number; reps: number; kg: number; logged: readonly Logged[] }>;
export function startWorkout(account: Account, status: Workout['status'] = 'waiting'): Workout {
  const m = MOVES[account][0], mid = (account === 'usual' || account === 'mixed') && status === 'on';
  return { status, move: 0, set: mid ? 1 : 0, reps: m.reps, kg: m.kg, logged: mid ? [{ move: 0, set: 0, reps: m.reps, kg: m.kg }] : [] };
}
export function logSet(account: Account, w: Workout): Workout {
  if (w.status !== 'on') return w;
  const logged = [...w.logged, { move: w.move, set: w.set, reps: w.reps, kg: w.kg }];
  if (w.set + 1 < SETS) return { ...w, logged, set: w.set + 1 };
  const next = MOVES[account][w.move + 1];
  return next ? { ...w, logged, move: w.move + 1, set: 0, reps: next.reps, kg: next.kg } : { ...w, logged, status: 'done' };
}
export function undoSet(w: Workout): Workout {
  const last = w.logged[w.logged.length - 1];
  return last ? { ...w, status: 'on', logged: w.logged.slice(0, -1), move: last.move, set: last.set, reps: last.reps, kg: last.kg } : w;
}

/* ---------------- addresses ---------------- */

export type StateName = 'start' | 'today' | 'set' | 'progress' | 'new' | 'back';
export const STATES: readonly StateName[] = ['start', 'today', 'set', 'progress', 'new', 'back'];
export const isState = (x: string | null | undefined): x is StateName => STATES.includes(x as StateName);

export const VERSIONS = [
  '1. Standard: pull a number open and pin it',
  '2. Standard: less and more on each screen',
  '3. Standard: your workout shown three ways',
  '4. Standard: Form asks after three looks',
  '5. Refined: a short note that unfolds',
  '6. Refined: the long page on your planning day',
  '7. Refined: the questions you want answered',
  '8. Clinical: detail follows how well you know it',
  '9. Clinical: more while you rest',
  '10. Clinical: borrow the full picture',
] as const;
