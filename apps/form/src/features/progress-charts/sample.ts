// Invented training logs for the Progress chart designs. Nobody's real history: a fixed seed writes the same sets every
// time, so a total on screen can be checked against the sets it came from.
import { dateOf, dayOf, type Exercise, type LoggedSet, type Session, type TrainingLog, type WeighIn } from './model';

export const SAMPLES = ['regular', 'quiet', 'first', 'new', 'bodyweight'] as const;
export type SampleId = (typeof SAMPLES)[number];
export const SAMPLE_LABEL: Record<SampleId, string> = {
  regular: 'Years of training', quiet: 'A quiet week', first: 'First workout', new: 'New account', bodyweight: 'Body weight only',
};

export const SAMPLE_TODAY = dayOf(2026, 10, 24);
const FIRST_DAY = dayOf(2023, 3, 6);

const EXERCISES: readonly Exercise[] = [
  { id: 'squat', name: 'Back squat', area: 'legs', hands: 1 },
  { id: 'rdl', name: 'Romanian deadlift', area: 'legs', hands: 1 },
  { id: 'leg-press', name: 'Leg press', area: 'legs', hands: 1 },
  { id: 'lunge', name: 'Walking lunge', area: 'legs', hands: 2 },
  { id: 'air-squat', name: 'Body weight squat', area: 'legs', hands: 1, bodyWeight: true },
  { id: 'bench', name: 'Bench press', area: 'chest', hands: 1 },
  { id: 'incline', name: 'Incline dumbbell press', area: 'chest', hands: 2 },
  { id: 'push-up', name: 'Push-up', area: 'chest', hands: 1, bodyWeight: true },
  { id: 'row', name: 'Barbell row', area: 'back', hands: 1 },
  { id: 'pulldown', name: 'Lat pulldown', area: 'back', hands: 1 },
  { id: 'pull-up', name: 'Pull-up', area: 'back', hands: 1, bodyWeight: true },
  { id: 'press', name: 'Overhead press', area: 'shoulders', hands: 1 },
  { id: 'lateral', name: 'Lateral raise', area: 'shoulders', hands: 2 },
  { id: 'curl', name: 'Biceps curl', area: 'arms', hands: 2 },
  { id: 'pushdown', name: 'Triceps pushdown', area: 'arms', hands: 1 },
  { id: 'knee-raise', name: 'Hanging knee raise', area: 'core', hands: 1, bodyWeight: true },
  { id: 'dead-bug', name: 'Dead bug', area: 'core', hands: 1, bodyWeight: true },
];

/** Starting weight, how much it grows over the years, and the smallest jump; null for body weight. */
const LOADS: Record<string, readonly [start: number, gain: number, jump: number] | null> = {
  squat: [75, 115, 5], rdl: [65, 90, 5], 'leg-press': [120, 170, 10], lunge: [10, 25, 5], bench: [55, 75, 5], incline: [15, 25, 5],
  'push-up': null, row: [55, 65, 5], pulldown: [60, 60, 5], 'pull-up': null, press: [35, 45, 5], lateral: [5, 10, 5],
  curl: [10, 15, 5], pushdown: [25, 35, 5], 'knee-raise': null, 'dead-bug': null, 'air-squat': null,
};

type Plan = { name: string; moves: readonly (readonly [exercise: string, sets: number, reps: number])[] };
/** Keyed by weekday, 0 is Monday. */
const WEEK: Record<number, Plan> = {
  0: { name: 'Leg day', moves: [['squat', 4, 8], ['rdl', 3, 10], ['leg-press', 3, 10], ['lunge', 2, 10], ['knee-raise', 2, 12]] },
  1: { name: 'Push day', moves: [['bench', 4, 8], ['press', 3, 8], ['incline', 3, 10], ['pushdown', 3, 12], ['push-up', 2, 15]] },
  3: { name: 'Pull day', moves: [['row', 4, 8], ['pull-up', 3, 6], ['pulldown', 3, 10], ['curl', 3, 12], ['dead-bug', 2, 10]] },
  5: { name: 'Full body', moves: [['squat', 3, 8], ['bench', 3, 8], ['row', 3, 10], ['lateral', 3, 12], ['knee-raise', 2, 12]] },
};
const BODY_WEEK: Record<number, Plan> = {
  1: { name: 'Push-ups and core', moves: [['push-up', 4, 12], ['dead-bug', 3, 10]] },
  3: { name: 'Pull-ups and core', moves: [['pull-up', 4, 5], ['knee-raise', 3, 10]] },
  5: { name: 'All body weight', moves: [['push-up', 3, 12], ['pull-up', 3, 5], ['knee-raise', 2, 10]] },
};
/** Exercise snacks: a few minutes on their own, on training days and rest days alike. */
const SNACKS: readonly (Plan & { minutes: number })[] = [
  { name: 'Desk push-ups', minutes: 3, moves: [['push-up', 2, 12]] },
  { name: 'Kettle squats', minutes: 4, moves: [['air-squat', 3, 15]] },
  { name: 'Curls between calls', minutes: 6, moves: [['curl', 3, 12]] },
  { name: 'Doorway pull-ups', minutes: 5, moves: [['pull-up', 3, 4]] },
  { name: 'Mat break', minutes: 7, moves: [['dead-bug', 2, 10], ['air-squat', 2, 12]] },
];
const SNACKS_FROM = dayOf(2025, 6, 2);
const SNACK_CHANCE = 0.42;
/** Snacks in the current week, by weekday, so the first screen always shows some beside full workouts. */
const SNACKS_THIS_WEEK: Record<number, readonly number[]> = { 1: [0], 2: [2, 1], 4: [4], 5: [] };

/** Two holidays, so long histories have real gaps in them. */
const BREAKS = [[dayOf(2024, 7, 8), dayOf(2024, 7, 28)], [dayOf(2025, 12, 20), dayOf(2026, 1, 4)]] as const;
const SHOW_UP = 0.82;

/** Mulberry32: a tiny seeded generator, so the sample never changes between runs. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32;
  };
}

function setsFor(plan: Plan, weeks: number, roll: () => number): LoggedSet[] {
  const easyWeek = weeks % 8 === 7;
  return plan.moves.flatMap(([exercise, sets, reps]) => {
    const load = LOADS[exercise];
    const grown = load && (load[0] + load[1] * (1 - Math.exp(-weeks / 70))) * (easyWeek ? 0.85 : 1);
    const lb = load && grown ? Math.max(load[2], Math.round(grown / load[2]) * load[2]) : null;
    return Array.from({ length: sets }, (_, index) => ({ exercise, lb, reps: Math.max(1, reps - (index > 1 && roll() < 0.4 ? 1 : 0) + (load ? 0 : Math.floor(weeks / 60))) }));
  });
}

function write(week: Record<number, Plan>, from: number, to: number, seed: number): Session[] {
  const roll = random(seed);
  const sessions: Session[] = [];
  for (let day = from; day <= to; day += 1) {
    const plan = week[dateOf(day).weekday];
    if (!plan) continue;
    const showed = roll() < SHOW_UP || to - day < 7;
    if (!showed || BREAKS.some(([start, end]) => day >= start && day <= end)) continue;
    const sets = setsFor(plan, Math.floor((day - from) / 7), roll);
    sessions.push({ id: `s${day}`, day, name: plan.name, kind: 'workout', minutes: sets.length * 3 + 2 + Math.floor(roll() * 10), sets });
  }
  return sessions;
}

function snacks(from: number, to: number, seed: number): Session[] {
  const roll = random(seed);
  const out: Session[] = [];
  const add = (day: number, pick: number, index: number) => {
    const { name, minutes, ...plan } = SNACKS[pick];
    out.push({ id: `n${day}-${index}`, day, name, kind: 'snack', minutes, sets: setsFor({ name, ...plan }, Math.floor((day - FIRST_DAY) / 7), () => 1) });
  };
  for (let day = Math.max(from, SNACKS_FROM); day <= to; day += 1) {
    if (BREAKS.some(([start, end]) => day >= start && day <= end)) continue;
    const chance = roll();
    const pick = Math.floor(roll() * SNACKS.length);
    if (to - day < 6) (SNACKS_THIS_WEEK[dateOf(day).weekday] ?? []).forEach((snack, index) => add(day, snack, index));
    else if (chance < SNACK_CHANCE) add(day, pick, 0);
  }
  return out;
}

/** One check-in a week or so: a slow drift with an ordinary day-to-day wobble. */
function weighIns(from: number, to: number): WeighIn[] {
  const roll = random(11);
  const out: WeighIn[] = [];
  for (let day = from; day <= to; day += 6 + Math.floor(roll() * 3)) {
    const years = (day - FIRST_DAY) / 365;
    out.push({ day, lb: Math.round((183 - 5.5 * years + 0.9 * years * years + 2.2 * Math.sin(years * 5) + (roll() - 0.5) * 2.4) * 10) / 10 });
  }
  return out;
}

/** Two starred lifts for someone with years behind them; everyone else starts with none. */
export const sampleFavorites = (id: SampleId): string[] => (id === 'regular' || id === 'quiet' ? ['squat', 'bench'] : []);

const together = (...lists: Session[][]) => lists.flat().sort((a, b) => a.day - b.day || (a.kind === b.kind ? 0 : a.kind === 'snack' ? 1 : -1));

const cache = new Map<SampleId, TrainingLog>();
export function sampleLog(id: SampleId): TrainingLog {
  const known = cache.get(id);
  if (known) return known;
  const today = SAMPLE_TODAY;
  let sessions: Session[] = [];
  const years = () => together(write(WEEK, FIRST_DAY, today, 24), snacks(FIRST_DAY, today, 7));
  if (id === 'regular') sessions = years();
  // The same person after two weeks away: one workout and one snack this week.
  if (id === 'quiet') sessions = years().filter(({ day, kind }) => day < dayOf(2026, 10, 5) || day === dayOf(2026, 10, 22) || (kind === 'snack' && day === dayOf(2026, 10, 20)));
  if (id === 'first') sessions = write(WEEK, today, today, 24);
  if (id === 'bodyweight') sessions = together(write(BODY_WEEK, dayOf(2026, 8, 3), today, 24), snacks(dayOf(2026, 8, 3), today, 7).filter(({ sets }) => sets.every((set) => set.lb === null)));
  const since = id === 'first' ? today : id === 'bodyweight' ? dayOf(2026, 8, 3) : FIRST_DAY;
  const log: TrainingLog = { today, exercises: EXERCISES, sessions, weighIns: id === 'new' ? [] : weighIns(since, today) };
  cache.set(id, log);
  return log;
}
