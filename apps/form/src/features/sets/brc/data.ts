// "Not feeling well today": the invented week, the rules that adjust it and the words that explain why. Pure and shared by
// all ten versions. Everything here is sample data for one invented person. There is no readiness score: a rule reads the
// person's own word first, and Apple Health facts can only suggest.

export type Level = 'planned' | 'lighter' | 'easy' | 'rest';
export type Reason = 'sleep' | 'ill' | 'worn' | 'life' | 'care' | 'fine';
export type Sign = 'fever' | 'chest' | 'faint' | 'breath';
export type Move = Readonly<{ id: string; name: string; sets: number; reps: number; kg: number | null }>;

/** Three minutes for each set, rest included. Every length on screen comes from this. */
export const MINUTES_PER_SET = 3;
export const setsOf = (moves: readonly Move[]) => moves.reduce((n, m) => n + m.sets, 0);
export const minutesOf = (moves: readonly Move[]) => setsOf(moves) * MINUTES_PER_SET;

export const fullBody: readonly Move[] = [
  { id: 'squat', name: 'Goblet squat', sets: 3, reps: 8, kg: 16 },
  { id: 'row', name: 'One-arm row', sets: 3, reps: 10, kg: 14 },
  { id: 'push', name: 'Raised push-up', sets: 3, reps: 8, kg: null },
  { id: 'hinge', name: 'Romanian deadlift', sets: 3, reps: 8, kg: 30 },
  { id: 'calf', name: 'Calf raise', sets: 2, reps: 12, kg: 12 },
];
export const upperBody: readonly Move[] = [
  { id: 'press', name: 'Overhead press', sets: 3, reps: 8, kg: 8 },
  { id: 'pull', name: 'Band pull-down', sets: 3, reps: 10, kg: null },
  { id: 'raise', name: 'Side raise', sets: 2, reps: 12, kg: 4 },
  { id: 'plank', name: 'Side plank', sets: 2, reps: 1, kg: null },
];
export type EasyMove = Readonly<{ name: string; minutes: number }>;
export const easyTen: readonly EasyMove[] = [
  { name: 'Slow walk on the spot', minutes: 2 },
  { name: 'Cat and cow', minutes: 2 },
  { name: 'Hip flexor stretch', minutes: 2 },
  { name: 'Upper-back rotation', minutes: 2 },
  { name: 'Slow breathing, lying down', minutes: 2 },
];
export const EASY_MINUTES = easyTen.reduce((n, m) => n + m.minutes, 0);

/** A lighter weight a person can really pick up: whole even kilos, never below 2. */
export const scaleKg = (kg: number, share: number) => Math.max(2, Math.round((kg * share) / 2) * 2);

/** Two sets of the first moves at a lighter weight; the last move is left out. */
export function lighter(moves: readonly Move[], share = 0.85): Move[] {
  return moves.slice(0, 4).map((m) => ({ ...m, sets: Math.min(2, m.sets), kg: m.kg === null ? null : scaleKg(m.kg, share) }));
}
export function movesAt(level: Level, moves: readonly Move[] = fullBody): readonly Move[] {
  return level === 'planned' ? moves : level === 'lighter' ? lighter(moves) : [];
}
export function minutesAt(level: Level, moves: readonly Move[] = fullBody): number {
  return level === 'rest' ? 0 : level === 'easy' ? EASY_MINUTES : minutesOf(movesAt(level, moves));
}
export const dose = (m: Move) => `${m.sets} × ${m.reps}`;
export const load = (m: Move) => (m.kg === null ? 'body\u00a0weight' : `${m.kg}\u00a0kg`);
export const levelName: Record<Level, string> = { planned: 'As planned', lighter: 'Lighter', easy: 'Ten easy minutes', rest: 'Rest' };

/* ---------------- the week ---------------- */

export type Day = Readonly<{ key: string; day: string; long: string; date: number; title: string | null; minutes: number; kind: 'done' | 'plan' | 'easy' | 'rest' | 'free'; note?: string }>;
const WEEK = [['Mon', 'Monday', 11], ['Tue', 'Tuesday', 12], ['Wed', 'Wednesday', 13], ['Thu', 'Thursday', 14], ['Fri', 'Friday', 15], ['Sat', 'Saturday', 16], ['Sun', 'Sunday', 17]] as const;
export const TODAY = 'Thursday 14 January';

export type Plan = Readonly<{ today: Level; saturday: 'planned' | 'full' | 'lighter' | 'rest'; monday: 'planned' | 'lighter' | 'off' }>;
export const plannedWeek: Plan = { today: 'planned', saturday: 'planned', monday: 'planned' };

/** What each word does. The person can still pick another option, put it back, or undo. */
export function planFor(reason: Reason): Plan {
  if (reason === 'sleep') return { today: 'lighter', saturday: 'planned', monday: 'planned' };
  if (reason === 'worn') return { today: 'easy', saturday: 'full', monday: 'planned' };
  if (reason === 'ill') return { today: 'rest', saturday: 'rest', monday: 'lighter' };
  if (reason === 'life' || reason === 'care') return { today: 'rest', saturday: 'lighter', monday: 'planned' };
  return plannedWeek;
}
/** After a warning sign nothing is planned at all, on any day, until the person has been cleared. */
export const putAway: Plan = { today: 'rest', saturday: 'rest', monday: 'off' };
/** The rest of the week once today is chosen without a reason. */
export function planAt(today: Level): Plan {
  if (today === 'rest' || today === 'easy') return { today, saturday: 'full', monday: 'planned' };
  return { ...plannedWeek, today };
}
export function weekOf(plan: Plan): Day[] {
  return WEEK.map(([day, long, date]) => {
    const base = { key: day, day, long, date };
    if (day === 'Mon') return { ...base, title: 'Legs and back', minutes: 39, kind: 'done' };
    if (day === 'Thu') return plan.today === 'rest' ? { ...base, title: 'Rest', minutes: 0, kind: 'rest' }
      : { ...base, title: plan.today === 'easy' ? 'Ten easy minutes' : 'Full-body strength', minutes: minutesAt(plan.today), kind: plan.today === 'easy' ? 'easy' : 'plan' };
    if (day === 'Sat') {
      if (plan.saturday === 'rest') return { ...base, title: 'Rest', minutes: 0, kind: 'rest' };
      if (plan.saturday === 'full') return { ...base, title: 'Full-body strength', minutes: minutesOf(fullBody), kind: 'plan', note: 'moved from today' };
      if (plan.saturday === 'lighter') return { ...base, title: 'Full-body strength', minutes: minutesAt('lighter'), kind: 'plan', note: 'lighter' };
      return { ...base, title: 'Upper body', minutes: minutesOf(upperBody), kind: 'plan' };
    }
    return { ...base, title: null, minutes: 0, kind: 'free' };
  });
}
export const wordFor: Record<Reason, string> = {
  sleep: 'I slept badly', ill: 'I have a cold', worn: 'I’m worn out', life: 'It’s a hard time', care: 'My nights are broken', fine: 'I feel fine',
};
export const saidFor: Record<Reason, string> = {
  sleep: 'you slept badly', ill: 'you have a cold', worn: 'you’re worn out', life: 'it’s a hard time', care: 'your nights are broken', fine: 'you feel fine',
};
/** Why the plan changed, in one or two plain sentences: what was used, and what happens next. */
export function whyFor(reason: Reason): string {
  if (reason === 'sleep') return 'Fewer sets and lighter weights today. Saturday stays as it was.';
  if (reason === 'worn') return 'Ten easy minutes, or nothing. Full-body strength moves to Saturday, and Saturday’s upper body is let go.';
  if (reason === 'ill') return 'No workouts today or Saturday. Monday starts lighter, if you say you’re better.';
  if (reason === 'life' || reason === 'care') return 'No workout today. Saturday is short, and it can wait too.';
  return 'Nothing changes.';
}

/* ---------------- facts from Apple Health ---------------- */

/** Minutes asleep for the last fourteen nights, oldest first. The last one is last night. */
export const nights: readonly number[] = [430, 412, 445, 398, 425, 460, 418, 435, 402, 441, 428, 410, 395, 340];
export const usualSleep = 425;
export const sleepBand: readonly [number, number] = [395, 450];
/** Resting heart rate for the same days. */
export const restingRates: readonly number[] = [58, 59, 57, 60, 58, 58, 59, 61, 58, 57, 59, 60, 61, 64];
export const rateBand: readonly [number, number] = [57, 61];
export const hm = (minutes: number) => `${Math.floor(minutes / 60)}\u00a0h\u00a0${String(minutes % 60).padStart(2, '0')}`;
export const lastNight = nights[nights.length - 1];
export const lastRate = restingRates[restingRates.length - 1];
export const outside = (value: number, [low, high]: readonly [number, number]) => value < low || value > high;

/** Facts can suggest a lighter day. Only the person's word changes the plan, and their word wins when the two disagree. */
export function decide(input: { word: Reason | null; sleep: number | null; rate: number | null }): { plan: Plan; from: 'word' | 'plan'; suggestion: Level | null } {
  if (input.word) return { plan: planFor(input.word), from: 'word', suggestion: null };
  const short = input.sleep !== null && input.sleep < sleepBand[0], high = input.rate !== null && input.rate > rateBand[1];
  return { plan: plannedWeek, from: 'plan', suggestion: short || high ? 'lighter' : null };
}

/* ---------------- coming back ---------------- */

export type Pace = 'slower' | 'usual' | 'quicker';
export type Step = Readonly<{ day: string; share: number; sets: number; minutes: number; moves: readonly Move[] }>;
const BACK_DAYS = ['Mon 18', 'Thu 21', 'Sat 23', 'Mon 25', 'Thu 28', 'Sat 30'] as const;
/**
 * The first workouts back: each a step nearer the last weights, the first always easier. Longer away means more steps.
 * After illness "quicker" is not offered.
 */
export function wayBack(daysOff: number, pace: Pace = 'usual', ill = true): Step[] {
  const base = daysOff <= 3 ? 1 : daysOff <= 9 ? 3 : 4;
  const easier = Math.max(1, base + (pace === 'slower' ? 1 : pace === 'quicker' && !ill ? -1 : 0));
  const from = daysOff <= 3 ? 0.85 : daysOff <= 9 ? 0.7 : 0.6;
  return Array.from({ length: easier + 1 }, (_, i) => {
    const share = i === easier ? 1 : Math.round((from + ((1 - from) * i) / easier) * 100) / 100;
    const moves = i === easier ? fullBody : fullBody.slice(0, i === 0 ? 4 : 5).map((m) => ({ ...m, sets: Math.min(m.sets, 2), kg: m.kg === null ? null : scaleKg(m.kg, share) }));
    return { day: BACK_DAYS[i], share, sets: setsOf(moves), minutes: minutesOf(moves), moves };
  });
}

/* ---------------- signs that end a workout ---------------- */

export const signName: Record<Sign, string> = {
  fever: 'A fever', chest: 'Chest pain or pressure', faint: 'Fainted, or nearly did', breath: 'Unusually short of breath',
};
export const signs = Object.keys(signName) as Sign[];
/** What has to be true before a workout is offered again after a warning sign. */
export type Hold = 'doctor' | 'fever';
export type Care = Readonly<{ hold: Hold; title: string; lines: readonly string[]; back: string }>;
/** Guidance to get care. Never a workout, never a fix. The strongest sign decides. */
export function careFor(reported: readonly Sign[]): Care | null {
  if (!reported.length) return null;
  if (reported.some((s) => s !== 'fever')) {
    return {
      hold: 'doctor', title: 'Please get help now', lines: ['Don’t exercise.', 'Call your local emergency number now if you have it at this moment. Don’t drive yourself.', 'If it has passed, see a doctor today, even if you feel better.'],
      back: 'Workouts are put away. Before you start again, ask a doctor whether you can exercise.',
    };
  }
  return {
    hold: 'fever', title: 'No workout with a fever', lines: ['Rest today.', 'Call a doctor if the fever is high, lasts more than three days, or you feel worse.', 'For chest pain, fainting or trouble breathing, call your local emergency number.'],
    back: 'Workouts are put away. When the fever has been gone for a full day and you feel up to it, tell Form. The first one back is easier.',
  };
}

/* ---------------- a typed sentence ---------------- */

const has = (text: string, words: RegExp) => {
  const m = words.exec(text);
  return !!m && !/\b(no|not|without|don’t have|don't have|isn’t|isn't)( a| any)? $/.test(text.slice(0, m.index));
};
/** Reads a few plain words, on the phone. Warning signs win over everything; anything it can't place comes back as null. */
export function understand(input: string): { signs: Sign[]; reason: Reason | null } {
  const text = input.toLowerCase();
  const found: Sign[] = [];
  if (has(text, /fever|temperature/)) found.push('fever');
  if (has(text, /chest (pain|pressure|hurts|tight)|pain in my chest|tight chest/)) found.push('chest');
  if (has(text, /faint|pass(ed)? out|black(ed)? out/)) found.push('faint');
  if (has(text, /short of breath|breathless|can.?t breathe|trouble breathing/)) found.push('breath');
  const reason: Reason | null = has(text, /\bcold\b|\bflu\b|\bill\b|\bsick\b|sore throat|cough|virus|stomach|under the weather|unwell|poorly|migraine|headache/) ? 'ill'
    : has(text, /\bbaby\b|caring|broken nights|up all night with|looking after/) ? 'care'
      : has(text, /slept|sleep|awake|insomnia|bad night/) ? 'sleep'
        : has(text, /grief|died|funeral|lost my|hard (week|time|day)|stress|work is/) ? 'life'
          : has(text, /worn|tired|exhausted|drained|shattered|no energy|wiped/) ? 'worn'
            : /\b(fine|good|great|better|ok|okay)\b/.test(text) ? 'fine' : null;
  return { signs: found, reason };
}

/* ---------------- earlier weeks ---------------- */

export type WeekWord = 'Good' | 'Ordinary' | 'Hard' | 'Ill' | 'Away';
export type PastWeek = Readonly<{ dates: string; name: string; word: WeekWord; workouts: number; freeDays: boolean; asleep: number }>;
export const pastWeeks: readonly PastWeek[] = [
  { dates: '4 to 10 January', name: 'Back to it', word: 'Good', workouts: 3, freeDays: true, asleep: 432 },
  { dates: '28 December to 3 January', name: 'The cold', word: 'Ill', workouts: 0, freeDays: true, asleep: 451 },
  { dates: '21 to 27 December', name: 'Family here', word: 'Ordinary', workouts: 1, freeDays: true, asleep: 398 },
  { dates: '14 to 20 December', name: 'Steady', word: 'Good', workouts: 3, freeDays: true, asleep: 427 },
  { dates: '7 to 13 December', name: 'Year-end at work', word: 'Hard', workouts: 4, freeDays: false, asleep: 371 },
  { dates: '30 November to 6 December', name: 'Long walks', word: 'Good', workouts: 3, freeDays: true, asleep: 436 },
];
export function goodWeeks() {
  const good = pastWeeks.filter((w) => w.word === 'Good');
  return { count: good.length, workouts: good[0].workouts, sameWorkouts: good.every((w) => w.workouts === good[0].workouts), spaced: good.filter((w) => w.freeDays).length, asleep: Math.round(good.reduce((n, w) => n + w.asleep, 0) / good.length) };
}
/** Sets logged in each of the last four full weeks, oldest first: what a normal spread looks like for this person. */
export const recentSets: readonly number[] = [37, 29, 34, 31];
