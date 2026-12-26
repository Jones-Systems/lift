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

export const GOALS: readonly { id: Goal; title: string; detail: string; tint: 'tomato' | 'teal' | 'pink' | 'violet' | 'blue' }[] = [
  { id: 'everyday', title: 'Feel strong every day', detail: 'Stairs, shopping, getting up from the floor', tint: 'tomato' },
  { id: 'joints', title: 'Look after my joints', detail: 'Steady, controlled work', tint: 'teal' },
  { id: 'keepUp', title: 'Keep up with my people', detail: 'Grandkids, hikes, long days out', tint: 'pink' },
  { id: 'muscle', title: 'Build muscle', detail: 'A little more work as you grow', tint: 'violet' },
  { id: 'comeback', title: 'Come back after a break', detail: 'The habit first, then the hard work', tint: 'blue' },
];
export const MAX_GOALS = 3;
export const STARTS: readonly { id: Start; title: string; detail: string; reply: string }[] = [
  { id: 'new', title: 'New to it', detail: 'I’d like to be shown', reply: 'Lovely. We show every movement before you try it.' },
  { id: 'returning', title: 'Some, on and off', detail: 'I know a few moves', reply: 'Welcome back. We’ll start lighter than you remember, on purpose.' },
  { id: 'regular', title: 'Most weeks', detail: 'I’m used to it', reply: 'Great. You get a third set from the start.' },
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
export function toggleGoal(list: readonly Goal[], goal: Goal): Goal[] {
  if (list.includes(goal)) return list.filter((g) => g !== goal);
  return list.length < MAX_GOALS ? [...list, goal] : [...list.slice(1), goal];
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

export type Beat = Readonly<{ at: number; length: number; cue: string; detail: string; up: boolean; travel: number; rep: number }>;
export const MINUTE_SECONDS = 60;
export const MINUTE_REPS = 5;

const WORDS: Record<MinuteMove, { settle: [string, string]; up: [string, string]; down: [string, string]; end: [string, string] }> = {
  stand: {
    settle: ['Sit tall', 'Come to the front of the chair, feet flat.'],
    up: ['Stand up', 'Lean forward, then push the floor away.'],
    down: ['Sit down slowly', 'Reach back for the seat. Take your time.'],
    end: ['And breathe', 'Shoulders loose. That was your minute.'],
  },
  reach: {
    settle: ['Sit tall', 'Feet flat, hands on your knees.'],
    up: ['Reach up', 'Only as high as feels nice. Breathe in.'],
    down: ['Float them down', 'Let your arms come down slowly. Breathe out.'],
    end: ['And breathe', 'Shoulders loose. That was your minute.'],
  },
};
/** Sixty seconds: settle for 7, five easy repetitions of 9, then 8 to breathe. */
export function minuteScript(move: MinuteMove): Beat[] {
  const w = WORDS[move];
  const beats: Beat[] = [{ at: 0, length: 7, cue: w.settle[0], detail: w.settle[1], up: false, travel: 0.6, rep: 0 }];
  for (let rep = 1; rep <= MINUTE_REPS; rep += 1) {
    const at = 7 + (rep - 1) * 9;
    beats.push({ at, length: 4, cue: w.up[0], detail: w.up[1], up: true, travel: 2.4, rep });
    beats.push({ at: at + 4, length: 5, cue: w.down[0], detail: w.down[1], up: false, travel: 3, rep });
  }
  beats.push({ at: 52, length: 8, cue: w.end[0], detail: w.end[1], up: false, travel: 0.6, rep: MINUTE_REPS + 1 });
  return beats;
}
export function beatAt(script: readonly Beat[], seconds: number): Beat {
  let found = script[0];
  for (const beat of script) if (beat.at <= seconds) found = beat;
  return found;
}
/** A repetition counts once the person is most of the way back down. */
export function repsAt(seconds: number): number {
  return Math.max(0, Math.min(MINUTE_REPS, Math.floor((seconds - 7 + 1.5) / 9)));
}

/* ---------------- the first plan ---------------- */

export type FigureMove = 'stand' | 'reach' | 'hinge' | 'push' | 'row' | 'calf' | 'march';
export type PlanSet = Readonly<{ reps: string; load: string }>;
export type PlanMove = Readonly<{
  id: string; name: string; figure: FigureMove; weighted: boolean; sets: readonly PlanSet[]; cues: readonly [string, string]; why: string; swaps: readonly string[]; easier: boolean; familiar: boolean;
}>;
export type Plan = Readonly<{ name: string; minutes: Minutes; moves: readonly PlanMove[]; rest: number; days: readonly DayKey[]; reasons: readonly { from: Step; because: string; so: string }[]; leftOut: string | null }>;

type Source = { id: string; figure: FigureMove; cues: [string, string]; loads: readonly Area[]; base: string; why: string; swaps: [string, string]; reps: number; share: number };
const LIBRARY: readonly Source[] = [
  { id: 'stand', figure: 'stand', base: 'Sit-to-stand', cues: ['Nose over toes, then push the floor away', 'Reach back for the seat as you sit'], loads: ['knees', 'hips'], why: 'Getting up, stairs and low sofas all use this one.', swaps: ['Wall sit', 'High-seat stand'], reps: 8, share: 0.08 },
  { id: 'push', figure: 'push', base: 'Wall push-up', cues: ['Body in one long line', 'Bend your elbows, then press away'], loads: ['shoulders', 'wrists'], why: 'Pushing doors, prams and yourself up from the floor.', swaps: ['Countertop push-up', 'Seated press-out'], reps: 8, share: 0 },
  { id: 'row', figure: 'row', base: 'Towel row', cues: ['Long back, soft knees', 'Pull your elbow to your back pocket'], loads: ['back'], why: 'Carrying, lifting and sitting up a little taller.', swaps: ['Seated row', 'Shoulder-blade squeeze'], reps: 10, share: 0.07 },
  { id: 'hinge', figure: 'hinge', base: 'Hip hinge', cues: ['Send your hips back to an imaginary wall', 'Squeeze as you come up tall'], loads: ['back', 'hips'], why: 'Picking things up with your hips doing the work.', swaps: ['Glute squeeze', 'Bridge on the floor'], reps: 8, share: 0.1 },
  { id: 'calf', figure: 'calf', base: 'Heel raise', cues: ['Fingertips on something steady', 'Rise up tall, lower slowly'], loads: ['balance'], why: 'A springier step on stairs and hills.', swaps: ['Seated heel raise', 'Toe taps'], reps: 12, share: 0 },
  { id: 'march', figure: 'march', base: 'Standing march', cues: ['Lift one knee, then the other', 'Stand tall, no rush'], loads: ['balance', 'hips'], why: 'Steadiness while one foot is off the floor.', swaps: ['Seated march', 'Side steps'], reps: 16, share: 0 },
];

const COUNT: Record<Minutes, number> = { 10: 3, 20: 4, 30: 5, 45: 6 };
const KG_PER_LB = 0.45359237;
const DUMBBELLS = { kg: [1, 2, 3, 4, 5, 6, 8, 10, 12], lb: [2, 3, 5, 8, 10, 12, 15, 20, 25] } as const;

export function toKg(value: number, unit: 'kg' | 'lb'): number { return unit === 'kg' ? value : value * KG_PER_LB; }
export function fromKg(kg: number, unit: 'kg' | 'lb'): number { return Math.round(unit === 'kg' ? kg : kg / KG_PER_LB); }

/** A light first weight. A guess to be corrected in the first set, never a target. */
export function firstWeight(a: Answers, share = 0.08): string {
  const body = a.weightKg ?? 62;
  const ease = (a.start === 'regular' ? 1.35 : a.start === 'returning' ? 1 : 0.75) * (a.feel === 'hard' ? 0.7 : a.feel === 'easy' ? 1.2 : 1);
  const want = fromKgExact(body * share * ease, a.unit);
  const rack: readonly number[] = DUMBBELLS[a.unit];
  const pick = rack.reduce((best, n) => (n <= want ? n : best), rack[0]);
  return `${pick} ${a.unit}`;
}
function fromKgExact(kg: number, unit: 'kg' | 'lb'): number { return unit === 'kg' ? kg : kg / KG_PER_LB; }

export function hasWeights(a: Answers): boolean { return a.kit.includes('dumbbells') || a.kit.includes('kettlebell') || a.kit.includes('machines'); }
/** Rest between sets, in seconds: the one thing age changes here. */
export function restFor(a: Answers): number {
  const base = a.age !== null && a.age >= 60 ? 90 : 60;
  return a.feel === 'hard' ? base + 30 : base;
}
export function setsFor(a: Answers): number { return a.start === 'regular' && a.feel !== 'hard' && a.minutes >= 20 ? 3 : 2; }

function build(source: Source, a: Answers): PlanMove {
  const weighted = source.share > 0 && hasWeights(a) && !(source.loads.some((l) => a.care.includes(l)));
  const bandRow = source.id === 'row' && a.kit.includes('bands') && !weighted;
  const gentle = source.loads.filter((l) => a.care.includes(l));
  let name = source.base;
  let why = source.why;
  if (weighted) name = { stand: 'Weighted sit-to-stand', row: 'Dumbbell row', hinge: 'Weighted hip hinge' }[source.id] ?? name;
  if (weighted && a.place === 'gym' && source.id === 'row' && a.kit.includes('machines')) name = 'Seated machine row';
  if (bandRow) name = 'Band row';
  if (gentle.length) {
    name = { stand: 'High-seat stand', push: 'Countertop push-up', row: 'Supported row', hinge: 'Small hip hinge', calf: 'Held heel raise', march: 'March holding a chair' }[source.id] ?? name;
    why = `Changed to be kinder to your ${careWords(gentle)}.`;
  } else if (source.id === 'stand' && (a.minute === 'done' || a.minute === 'some') && a.move === 'stand') {
    why = 'You already know this one. You did it today.';
  }
  const swaps = [name, ...source.swaps.filter((s) => s !== name)];
  const chosen = a.swaps[source.id] ?? 0;
  const count = setsFor(a);
  const cut = a.feel === 'hard' ? -2 : a.feel === 'easy' ? 2 : 0;
  const load = weighted && chosen === 0 ? firstWeight(a, source.share) : bandRow && chosen === 0 ? 'light band' : 'bodyweight';
  const sets = Array.from({ length: count }, (_, i): PlanSet => ({ reps: String(source.reps + cut - (i === count - 1 && count > 2 ? 2 : 0)), load }));
  return { id: source.id, name: swaps[chosen % swaps.length], figure: source.figure, weighted: weighted && chosen === 0, sets, cues: source.cues, why, swaps, easier: gentle.length > 0, familiar: source.id === 'stand' && a.move === 'stand' && a.minute !== 'skipped' && a.minute !== null };
}

export function makePlan(a: Answers): Plan {
  const held = a.worsening === 'yes' || a.worsening === 'unsure';
  const allowed = LIBRARY.filter((s) => !(held && s.loads.some((l) => a.care.includes(l))));
  // What the person wants decides the order; what fits their time decides how many.
  const first: Partial<Record<Goal, string[]>> = { everyday: ['stand', 'row', 'push', 'hinge'], joints: ['stand', 'push', 'calf', 'row'], keepUp: ['stand', 'march', 'row', 'push'], muscle: ['stand', 'push', 'row', 'hinge'], comeback: ['stand', 'push', 'row', 'march'] };
  const order = first[a.goals[0] ?? 'everyday'] ?? [];
  const ranked = [...allowed].sort((x, y) => rank(order, x.id) - rank(order, y.id));
  const moves = ranked.slice(0, COUNT[a.minutes]).map((s) => build(s, a));
  const reasons: { from: Step; because: string; so: string }[] = [];
  if (a.feel && a.minute !== 'skipped') reasons.push({ from: 'done', because: a.feel === 'easy' ? 'Your minute felt easy' : a.feel === 'hard' ? 'Your minute was hard work' : 'Your minute felt just right', so: a.feel === 'easy' ? 'two extra repetitions in each set' : a.feel === 'hard' ? 'fewer repetitions and longer rests' : `sets of about ${moves[0]?.sets[0]?.reps ?? 8}, the same easy pace` });
  const goal = GOALS.find((g) => g.id === a.goals[0]);
  if (goal) reasons.push({ from: 'want', because: `You want to ${goal.title.charAt(0).toLowerCase()}${goal.title.slice(1)}`, so: `${moves[1]?.name ?? 'this'} comes early` });
  if (a.start) reasons.push({ from: 'before', because: a.start === 'new' ? 'You’re new to this' : a.start === 'returning' ? 'You’ve done some before' : 'You train most weeks', so: `${setsFor(a)} sets of each` });
  reasons.push({ from: 'week', because: `You have ${a.minutes} minutes`, so: `${moves.length} movements, no more` });
  if (a.care.length) reasons.push({ from: 'care', because: `Your ${careWords(a.care)} need${a.care.length === 1 && !AREAS.find((x) => x.id === a.care[0])!.noun.endsWith('s') ? 's' : ''} care`, so: held ? 'left alone until it’s been checked' : 'gentler versions, marked below' });
  if (a.age !== null) reasons.push({ from: 'body', because: `You’re ${a.age}`, so: `${restFor(a)} seconds of rest to start` });
  const name = a.minutes === 10 ? 'Short and Sweet' : a.goals[0] === 'muscle' ? 'Strong Start' : 'Easy Does It';
  return { name, minutes: a.minutes, moves, rest: restFor(a), days: sortedDays(a.days), reasons, leftOut: held && a.care.length ? careWords(a.care) : null };
}
function rank(order: readonly string[], id: string): number { const i = order.indexOf(id); return i < 0 ? 99 : i; }

/** Whether the main button is ready, and the friendly reason when it is not. */
export function ready(step: Step, a: Answers): string | null {
  if (step === 'want' && !a.goals.length) return 'Pick one to carry on.';
  if (step === 'before' && !a.start) return 'Pick the closest one.';
  if (step === 'week' && !a.days.length) return 'Tap at least one day.';
  if (step === 'care-check' && !a.worsening) return 'Pick one, or go back and skip this.';
  return null;
}
/** The next screen; the care check appears only when an area was named. */
export function after(step: Step, a: Answers): Step {
  if (step === 'hello' && a.minute === 'skipped') return 'want';
  if (step === 'care') return a.care.length ? 'care-check' : 'body';
  if (step === 'care-check') return a.worsening === 'no' ? 'body' : 'care-pause';
  return STEPS[Math.min(STEPS.length - 1, STEPS.indexOf(step) + 1)];
}
