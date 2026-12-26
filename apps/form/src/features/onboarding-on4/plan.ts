// ON4's first plan: the rules that turn answers, and the minute the person just did, into movements, sets and
// reasons. Pure and local. Loads are light first guesses; nothing here is medical advice.
import type { DayKey } from '../shared/controls/model';
import { AREAS, careWords, GOALS, sortedDays, type Answers, type Area, type Goal, type Minutes, type Step } from './model';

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
