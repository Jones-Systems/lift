// Notifications you control (set SNT): the invented data and the rules all ten versions share. Nothing here sends or
// schedules anything; every time, word and count is worked out from the sample below.

export type Day = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const DAY: readonly string[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const SHORT: readonly string[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const ALL_DAYS: readonly Day[] = [0, 1, 2, 3, 4, 5, 6];
/** The sample week stands on a Tuesday. */
export const TODAY: Day = 1;

export type Move = { name: string; sets: number; reps: string; cue: string };
export type Workout = { id: 'mon' | 'wed' | 'sat'; day: Day; name: string; minutes: number; /** When it really began, over six weeks, in minutes after midnight. */ starts: readonly number[]; moves: readonly Move[] };
const at = (h: number, m: number) => h * 60 + m;
export const WORKOUTS: readonly Workout[] = [
  { id: 'mon', day: 0, name: 'Full-body strength', minutes: 35, starts: [at(7, 5), at(7, 12), at(7, 20), at(7, 8), at(7, 15)], moves: [
    { name: 'Goblet squat', sets: 3, reps: '8 reps', cue: 'Sit between your heels, chest tall.' }, { name: 'Bench press', sets: 3, reps: '8 reps', cue: 'Shoulder blades down and back.' }, { name: 'Dead bug', sets: 2, reps: '6 each side', cue: 'Ribs heavy, slow leg.' }] },
  { id: 'wed', day: 2, name: 'Upper body and back', minutes: 30, starts: [at(7, 10), at(18, 5), at(7, 18), at(7, 22), at(7, 6), at(7, 14)], moves: [
    { name: 'Bent-over row', sets: 3, reps: '10 reps', cue: 'Elbows travel toward your pockets.' }, { name: 'Overhead press', sets: 3, reps: '8 reps', cue: 'Ribs down as the weight goes up.' }, { name: 'Side-lying rotation', sets: 2, reps: '12 each side', cue: 'Small and slow beats heavy here.' }] },
  { id: 'sat', day: 5, name: 'Legs and balance', minutes: 40, starts: [at(9, 40), at(9, 25), at(10, 5), at(9, 30), at(9, 35)], moves: [
    { name: 'Reverse lunge', sets: 3, reps: '8 each side', cue: 'Step back softly, front foot stays quiet.' }, { name: 'Romanian deadlift', sets: 3, reps: '8 reps', cue: 'Hips back, weight close to your legs.' }, { name: 'Single-leg stand', sets: 2, reps: '30 seconds each', cue: 'Find one spot to look at.' }] },
];
export const workoutOn = (day: Day) => WORKOUTS.find((w) => w.day === day);

/** The middle start, so one late evening does not move it. */
export function usualStart(starts: readonly number[]): number {
  const s = [...starts].sort((a, b) => a - b), mid = s.length >> 1;
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}
/** Half an hour before the usual start, on a five-minute mark. */
export const suggested = (w: Workout) => Math.floor((usualStart(w.starts) - 30) / 5) * 5;
export const roundTo5 = (minutes: number) => Math.round(minutes / 5) * 5;
export function clock(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440, h = Math.floor(m / 60);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
export const listOf = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const EVENING = at(20, 0);
export type Moment = 'evening' | 'before' | 'start';
/** The exact words. They name the day and the length, never what the workout is for: other people see a lock screen. */
export function wordsFor(w: Workout, moment: Moment): string {
  if (moment === 'evening') return `Tomorrow's workout is ${w.minutes} minutes. Nothing to do tonight.`;
  if (moment === 'start') return `${w.minutes} minutes, whenever you like.`;
  return `${DAY[w.day]}'s workout is ${w.minutes} minutes. It's ready when you are.`;
}
export const momentTime = (w: Workout, moment: Moment) => (moment === 'evening' ? EVENING : moment === 'before' ? suggested(w) : roundTo5(usualStart(w.starts)));
export const momentDay = (w: Workout, moment: Moment): Day => (moment === 'evening' ? (((w.day + 6) % 7) as Day) : w.day);

export type Quiet = { from: number; to: number };
export const QUIET: Quiet = { from: at(21, 0), to: at(6, 30) };
export const inQuiet = (time: number, q: Quiet) => (q.from > q.to ? time >= q.from || time < q.to : time >= q.from && time < q.to);
/** A reminder that falls in quiet hours waits for the end of them. */
export const afterQuiet = (time: number, q: Quiet) => (inQuiet(time, q) ? q.to : time);

export type Send = { id: string; day: Day; time: number; words: string; from: Moment | 'week' | 'change' };
const send = (w: Workout, moment: Moment): Send => ({ id: `${w.id}-${moment}`, day: momentDay(w, moment), time: momentTime(w, moment), words: wordsFor(w, moment), from: moment });

/* ---------------- how much: quiet, some, more ---------------- */
export type Level = 0 | 1 | 2;
export const LEVELS: readonly { name: string; most: number; line: string }[] = [
  { name: 'Quiet', most: 0, line: 'Nothing on your phone. Notes wait on Today.' },
  { name: 'Some', most: 3, line: 'One on each workout morning.' },
  { name: 'More', most: 7, line: 'Workout mornings, the evening before, and Sunday\u2019s look ahead.' },
];
export function weekAt(level: Level): Send[] {
  if (level === 0) return [];
  const mornings = WORKOUTS.map((w) => send(w, 'before'));
  const more: Send[] = level === 1 ? [] : [...WORKOUTS.map((w) => send(w, 'evening')), { id: 'week', day: 6, time: at(17, 0), words: 'Next week: workouts on Monday, Wednesday and Saturday.', from: 'week' }];
  return [...mornings, ...more].sort((a, b) => a.day - b.day || a.time - b.time);
}

/* ---------------- one daily note ---------------- */
export type NoteLine = 'workout' | 'tomorrow' | 'week' | 'change';
export const NOTE_LINES: Record<NoteLine, string> = { workout: 'Today\u2019s workout', tomorrow: 'What tomorrow holds', week: 'The week ahead', change: 'Changes to your plan' };
export function noteFor(day: Day, left: readonly NoteLine[]): { line: NoteLine; words: string }[] {
  const today = workoutOn(day), next = workoutOn(((day + 1) % 7) as Day), out: { line: NoteLine; words: string }[] = [];
  if (today) out.push({ line: 'workout', words: `Today's workout is ${today.minutes} minutes.` });
  if (day === 4) out.push({ line: 'change', words: 'Today\u2019s workout is now on Saturday, as you asked.' });
  if (next) out.push({ line: 'tomorrow', words: `Tomorrow: ${next.minutes} minutes. Nothing to do today.` });
  else if (today) out.push({ line: 'tomorrow', words: 'Tomorrow is free.' });
  if (day === 6) out.push({ line: 'week', words: 'Workouts on Monday, Wednesday and Saturday this week.' });
  return out.filter((l) => !left.includes(l.line));
}

/* ---------------- a weekly limit and an order ---------------- */
export type Rank = 'before' | 'change' | 'evening' | 'week';
export const RANKS: Record<Rank, { name: string; uses: number; note: string; /** After a number: "3 on workout mornings". */ said: string }> = {
  before: { name: 'Workout mornings', uses: 3, note: 'Half an hour before you usually start', said: 'on workout mornings' },
  change: { name: 'Your plan changed', uses: 1, note: 'Only if a workout moves', said: 'if your plan changes' },
  evening: { name: 'The evening before', uses: 3, note: 'At 8:00 PM', said: 'the evening before' },
  week: { name: 'Sunday\u2019s look ahead', uses: 1, note: 'At 5:00 PM', said: 'to look ahead on Sunday' },
};
/** Spends the limit from the top of the order down. The last one that still fits may be sent only in part. */
export function spend(order: readonly Rank[], limit: number): { rank: Rank; gets: number }[] {
  let left = limit;
  return order.map((rank) => { const gets = Math.min(left, RANKS[rank].uses); left -= gets; return { rank, gets }; });
}
export function sendsFor(order: readonly Rank[], limit: number): Send[] {
  const out: Send[] = [];
  for (const { rank, gets } of spend(order, limit)) {
    if (!gets) continue;
    if (rank === 'before' || rank === 'evening') out.push(...WORKOUTS.slice(0, gets).map((w) => send(w, rank)));
    else if (rank === 'week') out.push(...weekAt(2).filter((x) => x.from === 'week'));
  }
  return out.sort((a, b) => a.day - b.day || a.time - b.time);
}

/* ---------------- your own words ---------------- */
export const OWN_LIMIT = 90;
const PRIVATE = /\b(knees?|hips?|shoulders?|spine|necks?|ankles?|wrists?|pains?|painful|hurts?|sore|ache|aches|injur\w*|weigh\w*|pounds|kilos?|calorie\w*|diet|fat|belly|blood|heart|pills?|medicat\w*|medicine|surgery|doctor|physio\w*|arthritis|diabet\w*|pressure)\b/i;
/** The word that would tell a stranger something about someone's body or health, if there is one. */
export const privateWord = (text: string): string | null => PRIVATE.exec(text)?.[0].toLowerCase() ?? null;

/* ---------------- what Coach understands ---------------- */
export type Deal = { on: boolean; days: readonly Day[]; when: Moment; time: number | null; away: Day | null; words: string | null };
export const DEAL: Deal = { on: true, days: [0, 2, 5], when: 'before', time: null, away: null, words: null };
/** Reads a typed request with plain rules. Null means Coach should say so and offer answers, never guess. */
export function understand(text: string): Partial<Deal> | null {
  const said = text.toLowerCase().trim(), found = ALL_DAYS.filter((d) => said.includes(DAY[d].toLowerCase()));
  if (/\b(stop|off|none|no more|no reminders|nothing)\b/.test(said)) return { on: false };
  if (/\b(away|holiday|vacation|travel\w*)\b/.test(said)) return { away: found[0] ?? 0 };
  const patch: { -readonly [K in keyof Deal]?: Deal[K] } = {};
  if (found.length) { const not = /\b(not|no|except|but|skip)\b/.test(said), mine = [0, 2, 5] as Day[]; patch.days = not ? mine.filter((d) => !found.includes(d)) : mine.filter((d) => found.includes(d)); if (!patch.days.length) return null; patch.on = true; }
  else if (/\b(less|fewer|once a week|quieter)\b/.test(said)) { patch.days = [0]; patch.on = true; }
  if (/\b(evening|night) before\b|\bthe evening\b/.test(said)) { patch.when = 'evening'; patch.time = null; }
  const t = /\b(?:at|around|by|to)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/.exec(said);
  if (t) { const h = Number(t[1]), m = Number(t[2] ?? 0); if (h < 1 || h > 12 || m > 59) return null; patch.time = ((h % 12) + (t[3] === 'pm' ? 12 : 0)) * 60 + m; patch.when = 'before'; }
  return Object.keys(patch).length ? patch : null;
}

/* ---------------- the log ---------------- */
export type Kind = 'before' | 'evening' | 'change';
export const KINDS: Record<Kind, string> = { before: 'Workout mornings', evening: 'The evening before', change: 'Plan changes' };
export type Entry = { id: number; /** Days before today. */ ago: number; day: Day; time: number; kind: Kind; words: string; held?: string; after: string; trained: boolean };
const [mon, wed, sat] = WORKOUTS;
/** Four weeks, newest first. */
export const LOG: readonly Entry[] = [
  { id: 1, ago: 1, day: 0, time: at(6, 40), kind: 'before', words: wordsFor(mon, 'before'), after: 'You started at 7:15 AM.', trained: true },
  { id: 2, ago: 2, day: 6, time: EVENING, kind: 'evening', words: wordsFor(mon, 'evening'), after: 'No answer.', trained: false },
  { id: 3, ago: 3, day: 5, time: at(9, 5), kind: 'before', words: wordsFor(sat, 'before'), held: 'You had already started, at 8:50 AM.', after: '', trained: true },
  { id: 4, ago: 6, day: 2, time: at(6, 45), kind: 'before', words: wordsFor(wed, 'before'), after: 'You chose Tomorrow. It moved to Thursday.', trained: false },
  { id: 5, ago: 7, day: 1, time: EVENING, kind: 'evening', words: wordsFor(wed, 'evening'), after: 'No answer.', trained: false },
  { id: 6, ago: 9, day: 6, time: at(21, 20), kind: 'change', words: 'Your plan changed. Friday\u2019s workout is now Saturday.', held: 'It fell in quiet hours. It waited on Today.', after: '', trained: false },
  { id: 7, ago: 13, day: 2, time: at(6, 45), kind: 'before', words: wordsFor(wed, 'before'), after: 'You started at 7:14 AM.', trained: true },
  { id: 8, ago: 15, day: 0, time: at(6, 40), kind: 'before', words: wordsFor(mon, 'before'), after: 'You started at 7:08 AM.', trained: true },
  { id: 9, ago: 17, day: 5, time: at(9, 5), kind: 'before', words: wordsFor(sat, 'before'), after: 'You started at 9:35 AM.', trained: true },
];

/** Days before today on which a workout was done, over the same four weeks. */
export const TRAINED: readonly number[] = [1, 3, 5, 8, 10, 13, 15, 17, 20, 22, 24];

/* ---------------- what a lock screen button does ---------------- */
export type LockAct = 'start' | 'later' | 'tomorrow' | 'week';
export const LOCK_ACTS: readonly { id: LockAct; label: string }[] = [{ id: 'start', label: 'Start' }, { id: 'later', label: 'Later today' }, { id: 'tomorrow', label: 'Tomorrow' }, { id: 'week', label: 'Not this week' }];
export function answerTo(act: LockAct, day: Day, time: number): string {
  const next = ((day + 1) % 7) as Day;
  if (act === 'later') return `This one would come back once, at ${clock(time < at(15, 0) ? at(17, 30) : EVENING)}. Then it stops.`;
  if (act === 'tomorrow') return `This one would come back on ${DAY[next]} at ${clock(time)}, and the workout would move with it.`;
  if (act === 'week') return 'Nothing more would come this week. Reminders would pick up again on Monday.';
  return 'This opens the workout. Nothing starts until you press Start there.';
}
