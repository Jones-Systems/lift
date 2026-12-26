// ON4 model: the order of screens, the answers and the rules that turn them into a first plan. Pure data and
// functions. Nothing is stored or sent. The minute comes first, so the plan can use what the person just did.
import { DAY_KEYS, DAY_NAMES, type DayKey } from '../shared/controls/model';

export const STEPS = ['hello', 'minute', 'done', 'want', 'before', 'week', 'kit', 'care', 'care-check', 'care-pause', 'body', 'look', 'plan', 'save', 'first'] as const;
export type Step = (typeof STEPS)[number];
export const STEP_NAMES: Record<Step, string> = {
  hello: 'Hello', minute: 'Your minute', done: 'You did it', want: 'What you want', before: 'Where you are', week: 'Your week', kit: 'Place and kit',
  care: 'Go gently', 'care-check': 'A quick check', 'care-pause': 'Get it checked', body: 'About you', look: 'How it looks', plan: 'Your first plan', save: 'Keep it', first: 'First workout',
};
/** The counted questions. The minute, the plan and saving are not questions. */
export const QUESTIONS: readonly Step[] = ['want', 'before', 'week', 'kit', 'care', 'body', 'look'];
export function questionNumber(step: Step): number {
  return QUESTIONS.indexOf(step === 'care-check' || step === 'care-pause' ? 'care' : step) + 1;
}

export type MinuteMove = 'stand' | 'reach';
export type Feel = 'easy' | 'right' | 'hard';
export type Goal = 'everyday' | 'joints' | 'keepUp' | 'muscle' | 'comeback';
export type Start = 'new' | 'returning' | 'regular';
export type Place = 'home' | 'gym' | 'both';
export type Kit = 'chair' | 'dumbbells' | 'bands' | 'kettlebell' | 'machines';
export type Area = 'knees' | 'back' | 'shoulders' | 'wrists' | 'hips' | 'balance';
export type Minutes = 10 | 20 | 30 | 45;
export type Look = 'standard' | 'easy';
export type Reminder = 'none' | 'morning' | 'evening';

export type Answers = Readonly<{
  move: MinuteMove;
  minute: 'done' | 'some' | 'skipped' | null;
  reps: number;
  /** Of those, the seated reaches, when both movements were done. Left out when `move` says it all. */
  reaches?: number;
  seconds: number;
  feel: Feel | null;
  goals: readonly Goal[];
  start: Start | null;
  days: readonly DayKey[];
  minutes: Minutes;
  place: Place;
  kit: readonly Kit[];
  care: readonly Area[];
  careSkipped: boolean;
  worsening: 'no' | 'yes' | 'unsure' | null;
  age: number | null;
  weightKg: number | null;
  unit: 'kg' | 'lb';
  look: Look;
  reminder: Reminder;
  /** Movement id → chosen swap name. */
  swaps: Readonly<Record<string, number>>;
}>;

export const START_ANSWERS: Answers = {
  move: 'stand', minute: null, reps: 0, seconds: 0, feel: null, goals: [], start: null, days: ['mon', 'wed', 'fri'], minutes: 20, place: 'home', kit: ['chair'],
  care: [], careSkipped: false, worsening: null, age: null, weightKg: null, unit: 'lb', look: 'standard', reminder: 'none', swaps: {},
};
/** What a reviewer sees when a later screen is opened directly. */
export const DEMO_ANSWERS: Answers = {
  ...START_ANSWERS, minute: 'done', reps: 5, seconds: 60, feel: 'right', goals: ['everyday', 'keepUp'], start: 'returning', kit: ['chair', 'dumbbells'], care: ['knees'], worsening: 'no', age: 62,
};

export const GOALS: readonly { id: Goal; title: string; detail: string; tint: 'ember' | 'pine' | 'apricot' | 'denim' | 'lagoon' }[] = [
  { id: 'everyday', title: 'Feel strong every day', detail: 'Stairs, shopping, getting up from the floor', tint: 'ember' },
  { id: 'joints', title: 'Look after my joints', detail: 'Steady, controlled work', tint: 'pine' },
  { id: 'keepUp', title: 'Keep up with my people', detail: 'Grandkids, hikes, long days out', tint: 'apricot' },
  { id: 'muscle', title: 'Build muscle', detail: 'A little more work as you grow', tint: 'denim' },
  { id: 'comeback', title: 'Come back after a break', detail: 'The habit first, then the hard work', tint: 'lagoon' },
];
export const MAX_GOALS = 3;
export const STARTS: readonly { id: Start; title: string; detail: string; reply: string }[] = [
  { id: 'new', title: 'New to it', detail: 'I’d like to be shown', reply: 'Good. We show every movement before you try it.' },
  { id: 'returning', title: 'Some, on and off', detail: 'I know a few moves', reply: 'Welcome back. We’ll start lighter than you remember, on purpose.' },
  { id: 'regular', title: 'Most weeks', detail: 'I’m used to it', reply: 'You get a third set from the start.' },
];
export const KITS: readonly { id: Kit; title: string }[] = [
  { id: 'chair', title: 'Sturdy chair' }, { id: 'dumbbells', title: 'Dumbbells' }, { id: 'bands', title: 'Bands' }, { id: 'kettlebell', title: 'Kettlebell' }, { id: 'machines', title: 'Machines' },
];
export const AREAS: readonly { id: Area; title: string; noun: string }[] = [
  { id: 'shoulders', title: 'Shoulders', noun: 'shoulders' }, { id: 'back', title: 'Lower back', noun: 'lower back' }, { id: 'wrists', title: 'Wrists', noun: 'wrists' },
  { id: 'hips', title: 'Hips', noun: 'hips' }, { id: 'knees', title: 'Knees', noun: 'knees' }, { id: 'balance', title: 'Balance', noun: 'balance' },
];
export const MINUTE_CHOICES: readonly Minutes[] = [10, 20, 30, 45];

export function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((v) => v !== item) : [...list, item];
}
/** A pick past the limit replaces the last one, so the goal that leads the plan stays. */
export function toggleGoal(list: readonly Goal[], goal: Goal): Goal[] {
  if (list.includes(goal)) return list.filter((g) => g !== goal);
  return list.length < MAX_GOALS ? [...list, goal] : [...list.slice(0, MAX_GOALS - 1), goal];
}
export function listWords(words: readonly string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}
export function careWords(care: readonly Area[]): string {
  return listWords(AREAS.filter((a) => care.includes(a.id)).map((a) => a.noun));
}
export function sortedDays(days: readonly DayKey[]): DayKey[] { return DAY_KEYS.filter((d) => days.includes(d)); }
export function dayName(day: DayKey): string { return DAY_NAMES[day]; }

/* ---------------- the minute ---------------- */

export type Beat = Readonly<{ at: number; length: number; cue: string; detail: string; up: boolean; travel: number; rep: number;
  /** Back on the seat for a breath: nothing to follow. */
  rest?: boolean }>;
export const MINUTE_SECONDS = 60;
export const MINUTE_REPS = 5;

const WORDS: Record<MinuteMove, { settle: [string, string]; up: [string, string]; down: [string, string]; end: [string, string] }> = {
  stand: {
    settle: ['Sit tall', 'Come to the front of the chair, feet flat.'],
    up: ['Stand up', 'Lean forward, then push the floor away.'],
    down: ['Sit down slowly', 'Reach back for the seat. Take your time.'],
    end: ['And breathe', 'That was your minute. Shoulders loose.'],
  },
  reach: {
    settle: ['Sit tall', 'Feet flat, hands on your knees.'],
    up: ['Reach up', 'Only as high as feels nice. Breathe in.'],
    down: ['Float them down', 'Let your arms come down slowly. Breathe out.'],
    end: ['And breathe', 'That was your minute. Shoulders loose.'],
  },
};
/** What is said on the seat between repetitions. */
const RESTS = ['That’s one. Breathe out.', 'Two done. Breathe out.', 'Three. Past halfway.', 'Four. One more to go.'] as const;
/** Seconds: getting ready, going up and standing there, coming down slowly, a breath on the seat. */
const PACE = { settle: 6.5, up: 3.5, down: 4.25, rest: 1.75, upTravel: 2.75, downTravel: 4 } as const;
const EACH = PACE.up + PACE.down + PACE.rest;
/** Sixty seconds: settle, five easy repetitions with a breath between them, and what is left to breathe at the end. */
export function minuteScript(move: MinuteMove): Beat[] {
  const w = WORDS[move];
  const beats: Beat[] = [];
  let at = 0;
  const add = (length: number, words: readonly [string, string], up: boolean, travel: number, rep: number, rest?: boolean) => { beats.push({ at, length, cue: words[0], detail: words[1], up, travel, rep, ...(rest ? { rest } : {}) }); at += length; };
  add(PACE.settle, w.settle, false, 0.6, 0);
  for (let rep = 1; rep <= MINUTE_REPS; rep += 1) {
    add(PACE.up, w.up, true, PACE.upTravel, rep);
    add(PACE.down, w.down, false, PACE.downTravel, rep);
    if (rep < MINUTE_REPS) add(PACE.rest, ['Rest', RESTS[rep - 1]], false, 0.4, rep, true);
  }
  add(MINUTE_SECONDS - at, w.end, false, 0.6, MINUTE_REPS + 1, true);
  return beats;
}
export function beatAt(script: readonly Beat[], seconds: number): Beat {
  let found = script[0];
  for (const beat of script) if (beat.at <= seconds) found = beat;
  return found;
}
/** A repetition counts once the person is back down. */
export function repsAt(seconds: number): number {
  return Math.max(0, Math.min(MINUTE_REPS, Math.floor((seconds - PACE.settle + EACH - PACE.up - PACE.downTravel) / EACH)));
}

/** Whether the main button is ready, and the friendly reason when it is not. */
export function ready(step: Step, a: Answers): string | null {
  if (step === 'want' && !a.goals.length) return 'Pick one to carry on.';
  if (step === 'before' && !a.start) return 'Pick the closest one.';
  if (step === 'week' && !a.days.length) return 'Tap at least one day.';
  if (step === 'care-check' && !a.worsening) return 'Pick one, or go back and skip this.';
  return null;
}
/** The versions of the minute that are fine for this person. Pain that is new, severe, worse or not yet sorted out keeps
 *  its area out of the minute too, wherever it is offered; with none left the minute is not offered at all. */
const MINUTE_USES: Record<MinuteMove, readonly Area[]> = { stand: ['knees', 'hips', 'back', 'balance'], reach: ['shoulders', 'back'] };
export function minuteMoves(a: Answers): readonly MinuteMove[] {
  const held = a.care.length > 0 && a.worsening !== 'no';
  return (['stand', 'reach'] as const).filter((m) => !held || !MINUTE_USES[m].some((area) => a.care.includes(area)));
}
/** The next screen; the care check appears only when an area was named. */
export function after(step: Step, a: Answers): Step {
  // Someone who came back from the plan to look at the minute returns to that plan, not to the questions.
  if (step === 'hello' && a.minute === 'skipped') return a.start ? 'plan' : 'want';
  if (step === 'care') return a.care.length ? 'care-check' : 'body';
  if (step === 'care-check') return a.worsening === 'no' ? 'body' : 'care-pause';
  return STEPS[Math.min(STEPS.length - 1, STEPS.indexOf(step) + 1)];
}
