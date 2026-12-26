// ON4's first plan: the rules that turn answers, and the minute the person just did, into movements, sets and
// reasons. Pure and local. Loads are light first guesses; nothing here is medical advice.
import type { DayKey } from '../shared/controls/model';
import { careWords, listWords, sortedDays, type Answers, type Area, type Goal, type Minutes, type Step } from './model';

export type FigureMove = 'stand' | 'reach' | 'hinge' | 'push' | 'row' | 'calf' | 'march';
/** Something drawn with the figure, so the picture and the name always agree. */
export type Prop = 'cushion' | 'counter' | 'band' | 'cable';
export type Held = 'dumbbell' | 'kettlebell' | null;
export type PlanSet = Readonly<{ reps: string; load: string }>;
export type Choice = Readonly<{ index: number; name: string; note: string }>;
export type PlanMove = Readonly<{
  id: string; name: string; figure: FigureMove; prop: Prop | null; held: Held;
  /** The part of the movement that is shown and asked for, 0–1. */
  range: readonly [number, number];
  weighted: boolean; sets: readonly PlanSet[]; unit: 'reps' | 'steps' | 'slow breaths'; cues: readonly [string, string]; why: string;
  /** Every version that respects the answers so far, the recommended one first. */
  choices: readonly Choice[]; chosen: number; easier: boolean; familiar: boolean;
}>;
export type Reason = Readonly<{ from: Step; because: string; so: string }>;
export type Plan = Readonly<{
  name: string; /** What they asked for, or less when little is left in. */ minutes: number; moves: readonly PlanMove[]; rest: number; days: readonly DayKey[]; reasons: readonly Reason[];
  /** Named areas whose movements are left out for now, in words. */
  leftOut: string | null;
  /** True when an area was named but the quick check has no answer yet; those movements stay out until it has. */
  unchecked: boolean;
}>;

type Option = Readonly<{
  name: string; kettlebellName?: string; figure: FigureMove; prop?: Prop; range?: readonly [number, number]; cues: readonly [string, string]; note: string;
  /** Areas this version uses at all. It is left out while one of them still needs checking. */
  touches: readonly Area[];
  /** Areas this version really asks something of. Swapped for a gentler version when one of them was named. */
  strain: readonly Area[];
  /** For a gentler version: what makes it ask for less. */
  kinder?: string;
  needs?: 'weight' | 'bands' | 'machines'; share?: number; load?: string;
}>;
type Slot = Readonly<{ id: string; many: string; why: string; reps: number; unit?: PlanMove['unit']; options: readonly Option[] }>;

const STAND: readonly Area[] = ['knees', 'hips', 'back', 'balance'];
const PULL: readonly Area[] = ['back', 'shoulders', 'balance'];
const HINGE: readonly Area[] = ['back', 'hips', 'balance'];
const MARCH: readonly Area[] = ['knees', 'hips', 'balance'];
const PRESS: readonly Area[] = ['shoulders', 'wrists'];
/** Holding something also asks something of the wrists. */
const holding = (areas: readonly Area[]): readonly Area[] => [...areas, 'wrists'];

export const SLOTS: readonly Slot[] = [
  { id: 'stand', many: 'stands', why: 'Getting up, stairs and low sofas all use this one.', reps: 8, options: [
    { name: 'Sit-to-stand', figure: 'stand', cues: ['Nose over toes, then push the floor away', 'Reach back for the seat as you sit'], note: 'From a steady chair', touches: STAND, strain: STAND },
    { name: 'Dumbbell sit-to-stand', kettlebellName: 'Kettlebell sit-to-stand', figure: 'stand', cues: ['Hold the weight close, nose over toes', 'Push the floor away, then sit down slowly'], note: 'A little weight in your hand', touches: holding(STAND), strain: holding(STAND), needs: 'weight', share: 0.08 },
    { name: 'High-seat stand', figure: 'stand', prop: 'cushion', range: [0.3, 1], cues: ['Put a firm cushion on the seat', 'Nose over toes, then push the floor away'], note: 'A shorter way up', touches: STAND, strain: [], kinder: 'A higher seat is a shorter way up' },
    { name: 'Slow sit-down', figure: 'stand', cues: ['Stand up your usual way', 'Take five slow counts to sit'], note: 'The way down does the work', touches: STAND, strain: STAND },
  ] },
  { id: 'push', many: 'push-ups', why: 'Heavy doors, strollers, and pushing yourself up.', reps: 8, options: [
    { name: 'Wall push-up', figure: 'push', cues: ['Body in one long line', 'Bend your elbows, then press away'], note: 'Hands on a wall', touches: PRESS, strain: PRESS },
    { name: 'Close-in wall push-up', figure: 'push', range: [0, 0.5], cues: ['Stand closer, so it stays light', 'Bend your elbows a little, then press away'], note: 'Less to push', touches: PRESS, strain: [], kinder: 'Standing closer leaves less to push' },
    { name: 'Slow wall push-up', figure: 'push', cues: ['Three slow counts towards the wall', 'One smooth press away'], note: 'Slower on the way in', touches: PRESS, strain: PRESS },
  ] },
  { id: 'row', many: 'rows', why: 'Shopping bags, suitcases and stubborn drawers.', reps: 10, options: [
    { name: 'Elbow pull-back', figure: 'row', cues: ['Long back, soft knees', 'Pull your elbows to your back pockets'], note: 'Nothing to hold', touches: PULL, strain: ['back', 'balance'] },
    { name: 'Dumbbell row', kettlebellName: 'Kettlebell row', figure: 'row', cues: ['Long back, soft knees', 'Pull your elbows to your back pockets'], note: 'Two light weights, slow and steady', touches: holding(PULL), strain: holding(PULL), needs: 'weight', share: 0.07 },
    { name: 'Band row', figure: 'row', prop: 'band', cues: ['Stand on the band, long back', 'Pull your elbows to your back pockets'], note: 'The band under your feet', touches: holding(PULL), strain: holding(PULL), needs: 'bands', load: 'light band' },
    { name: 'Cable row', figure: 'row', prop: 'cable', cues: ['Long back, soft knees', 'Pull your elbows to your back pockets'], note: 'Start on the lightest setting', touches: holding(PULL), strain: holding(PULL), needs: 'machines', load: 'lightest setting' },
  ] },
  { id: 'hinge', many: 'hip hinges', why: 'Picking things up with your hips doing the work.', reps: 8, options: [
    { name: 'Hip hinge', figure: 'hinge', cues: ['Send your hips back to a wall that isn’t there', 'Squeeze as you come up tall'], note: 'Hands slide down your legs', touches: HINGE, strain: HINGE },
    { name: 'Dumbbell hip hinge', kettlebellName: 'Kettlebell hip hinge', figure: 'hinge', cues: ['Keep the weight close to your legs', 'Squeeze as you come up tall'], note: 'A light weight, close to you', touches: holding(HINGE), strain: holding(HINGE), needs: 'weight', share: 0.1 },
    { name: 'Small hip hinge', figure: 'hinge', range: [0, 0.45], cues: ['Send your hips back a hand’s width', 'Come up tall again'], note: 'Half as far', touches: HINGE, strain: [], kinder: 'Going half as far asks for less' },
    { name: 'Slow hip hinge', figure: 'hinge', cues: ['Three slow counts on the way back', 'Squeeze as you come up tall'], note: 'Slower on the way back', touches: HINGE, strain: HINGE },
  ] },
  { id: 'calf', many: 'heel raises', why: 'A springier step on stairs and hills.', reps: 12, options: [
    { name: 'Heel raise', figure: 'calf', cues: ['Fingertips on the back of a steady chair', 'Rise up tall, lower slowly'], note: 'Behind a steady chair', touches: ['balance'], strain: ['balance'] },
    { name: 'Low heel raise', figure: 'calf', range: [0, 0.5], cues: ['Hold on to the chair the whole time', 'Lift your heels a little, lower slowly'], note: 'Holding on, half as high', touches: ['balance'], strain: [], kinder: 'You hold on the whole time' },
    { name: 'Paused heel raise', figure: 'calf', cues: ['Fingertips on the back of a steady chair', 'Stay up for two counts, lower slowly'], note: 'A little wait at the top', touches: ['balance'], strain: ['balance'] },
  ] },
  { id: 'march', many: 'marches', why: 'Steadiness while one foot is off the floor.', reps: 16, unit: 'steps', options: [
    { name: 'Standing march', figure: 'march', cues: ['Lift one knee, then the other', 'Stand tall, no rush'], note: 'On the spot', touches: MARCH, strain: MARCH },
    { name: 'Small march', figure: 'march', prop: 'counter', range: [0, 0.42], cues: ['Keep one hand on a counter', 'Low steps, one foot and then the other'], note: 'Low steps, holding on', touches: MARCH, strain: [], kinder: 'Low steps, with something to hold' },
    { name: 'Slow march', figure: 'march', cues: ['Hold each knee up for two counts', 'Stand tall, no rush'], note: 'A pause in every step', touches: MARCH, strain: MARCH },
  ] },
  { id: 'reach', many: 'reaches', why: 'High shelves, and a nice long stretch.', reps: 6, options: [
    { name: 'Seated reach', figure: 'reach', cues: ['Reach up as high as feels nice', 'Float your arms down slowly'], note: 'From your chair', touches: ['shoulders'], strain: ['shoulders'] },
    { name: 'Half reach', figure: 'reach', range: [0, 0.5], cues: ['Reach forward, to shoulder height', 'Float your arms down slowly'], note: 'Only to shoulder height', touches: ['shoulders'], strain: [], kinder: 'Staying below shoulder height asks for less' },
  ] },
  { id: 'breathe', many: 'slow breaths', why: 'A quiet minute that still counts.', reps: 5, unit: 'slow breaths', options: [
    { name: 'Sit tall and breathe', figure: 'reach', range: [0, 0.06], cues: ['Feet flat, hands resting', 'Breathe in slowly, breathe out slower'], note: 'From your chair', touches: [], strain: [], load: 'seated' },
  ] },
];

const COUNT: Record<Minutes, number> = { 10: 3, 20: 4, 30: 5, 45: 6 };
const ORDER: Record<Goal, readonly string[]> = {
  everyday: ['stand', 'row', 'hinge', 'push'], joints: ['stand', 'push', 'calf', 'row'], keepUp: ['march', 'stand', 'row', 'calf'], muscle: ['stand', 'push', 'row', 'hinge'], comeback: ['stand', 'push', 'row', 'march'],
};
const WANTS: Record<Goal, string> = {
  everyday: 'You want to feel strong every day', joints: 'You want to look after your joints', keepUp: 'You want to keep up with your people', muscle: 'You want to build muscle', comeback: 'You’re coming back after a break',
};
const NAMES: Record<Goal, string> = { everyday: 'Easy Does It', joints: 'Smooth and Steady', keepUp: 'Out and About', muscle: 'Strong Start', comeback: 'Welcome Back' };
const KG_PER_LB = 0.45359237;
const RACK = {
  dumbbell: { kg: [1, 2, 3, 4, 5, 6, 8, 10, 12], lb: [2, 3, 5, 8, 10, 12, 15, 20, 25] },
  kettlebell: { kg: [4, 6, 8, 10, 12, 16], lb: [5, 10, 15, 20, 25, 35] },
} as const;

export function toKg(value: number, unit: 'kg' | 'lb'): number { return unit === 'kg' ? value : value * KG_PER_LB; }
export function fromKg(kg: number, unit: 'kg' | 'lb'): number { return Math.round(exact(kg, unit)); }
function exact(kg: number, unit: 'kg' | 'lb'): number { return unit === 'kg' ? kg : kg / KG_PER_LB; }

export function heldFor(a: Answers): Held { return a.kit.includes('dumbbells') ? 'dumbbell' : a.kit.includes('kettlebell') ? 'kettlebell' : null; }
export function hasWeights(a: Answers): boolean { return heldFor(a) !== null; }

/** A light first weight, `lighter` steps down the rack. A guess to be corrected in the first set, never a target. */
export function firstWeight(a: Answers, share = 0.08, lighter = 0): string {
  const body = a.weightKg ?? 62;
  const ease = (a.start === 'regular' ? 1.35 : a.start === 'returning' ? 1 : 0.75) * (a.feel === 'hard' ? 0.7 : a.feel === 'easy' ? 1.2 : 1);
  const want = exact(body * share * ease, a.unit);
  const rack: readonly number[] = RACK[heldFor(a) ?? 'dumbbell'][a.unit];
  let at = 0;
  rack.forEach((n, i) => { if (n <= want) at = i; });
  return `${rack[Math.max(0, at - lighter)]} ${a.unit}`;
}
/** The weight the plan really starts at: the first weighted movement's working sets. */
export function startWeight(a: Answers): string { const m = weightedMove(a); return m ? m.sets[m.sets.length - 1].load : firstWeight(a); }
/** Rest between sets, in seconds: the one thing age changes here. */
export function restFor(a: Answers): number {
  const base = a.age !== null && a.age >= 60 ? 90 : 60;
  return a.feel === 'hard' ? base + 30 : base;
}
export function setsFor(a: Answers): number { return a.start === 'regular' && a.feel !== 'hard' && a.minutes >= 20 ? 3 : 2; }
/** The first weighted movement, if there is one: body weight is asked for only when it changes that guess. */
export function weightedMove(a: Answers): PlanMove | null { return makePlan({ ...a, swaps: {} }).moves.find((m) => m.weighted) ?? null; }

const overlap = (areas: readonly Area[], care: readonly Area[]) => areas.filter((x) => care.includes(x));

/** An area that is new, severe, getting worse, uncertain or not checked yet: nothing that uses it stays. */
export function isHeld(a: Answers): boolean { return a.care.length > 0 && a.worsening !== 'no'; }

/** The versions of one movement that suit the kit and respect every named area; the recommended one first. */
function optionsFor(slot: Slot, a: Answers): number[] {
  const held = isHeld(a);
  const fits = slot.options.map((_, i) => i).filter((i) => {
    const o = slot.options[i];
    if (o.needs === 'weight' && !hasWeights(a)) return false;
    if (o.needs === 'bands' && !a.kit.includes('bands')) return false;
    if (o.needs === 'machines' && !a.kit.includes('machines')) return false;
    return !overlap(held ? o.touches : o.strain, a.care).length;
  });
  // Chose the seated minute? Then standing starts from a higher seat.
  const seated = slot.id === 'stand' && a.move === 'reach' && a.minute !== 'skipped';
  const score = (i: number) => { const o = slot.options[i]; return seated && o.kinder ? 0 : o.needs === 'weight' ? 1 : o.needs === 'machines' ? 2 : o.needs === 'bands' ? 3 : 4 + i; };
  return fits.sort((x, y) => score(x) - score(y));
}

function build(slot: Slot, order: readonly number[], a: Answers): PlanMove {
  const picked = a.swaps[slot.id];
  const chosen = picked !== undefined && order.includes(picked) ? picked : order[0];
  const o = slot.options[chosen];
  const weighted = o.needs === 'weight';
  const name = (x: Option) => (x.needs === 'weight' && heldFor(a) === 'kettlebell' && x.kettlebellName ? x.kettlebellName : x.name);
  const spared = overlap(slot.options[0].strain, a.care);
  const familiar = didMinute(a) && a.reps > 0 && slot.id === a.move;
  const easier = !!o.kinder && spared.length > 0;
  const why = easier ? `${o.kinder}, so it’s easier on your ${careWords(spared)}.`
    : familiar ? 'You already know this one. You did it today.'
    : slot.id === 'stand' && a.move === 'reach' && o.kinder ? 'A higher seat to start with, since staying seated suited you today.' : slot.why;
  const count = setsFor(a);
  const breaths = slot.unit === 'slow breaths';
  const cut = breaths ? 0 : (a.feel === 'hard' ? -2 : a.feel === 'easy' ? 2 : 0) * (slot.unit === 'steps' ? 2 : 1);
  // With three sets the first is a lighter warm-up and the last is a little shorter.
  const sets = Array.from({ length: count }, (_, i): PlanSet => ({
    reps: String(slot.reps + cut - (count > 2 && i === count - 1 && !breaths ? 2 : 0)),
    load: weighted ? firstWeight(a, o.share, count > 2 && i === 0 ? 1 : 0) : o.load ?? 'bodyweight',
  }));
  return {
    id: slot.id, name: name(o), figure: o.figure, prop: o.prop ?? null, held: weighted ? heldFor(a) : null, range: o.range ?? [0, 1], weighted, sets, unit: slot.unit ?? 'reps', cues: o.cues, why,
    choices: order.map((i) => ({ index: i, name: name(slot.options[i]), note: slot.options[i].note })), chosen, easier, familiar,
  };
}
function didMinute(a: Answers): boolean { return a.minute === 'done' || a.minute === 'some'; }

export function makePlan(a: Answers): Plan {
  const held = isHeld(a);
  const open = SLOTS.map((slot) => ({ slot, order: optionsFor(slot, a) })).filter((x) => x.order.length);
  // A quiet minute steps in only when very little else is left.
  const pool = open.filter((x) => x.slot.id !== 'breathe' || open.length < 4);
  const order = orderFor(a);
  const ranked = [...pool].sort((x, y) => rank(order, x.slot.id) - rank(order, y.slot.id));
  const moves = ranked.slice(0, COUNT[a.minutes]).map((x) => build(x.slot, x.order, a));
  return { name: planName(a, moves), minutes: moves.length < COUNT[a.minutes] ? Math.min(a.minutes, moves.length * 5) : a.minutes, moves, rest: restFor(a), days: sortedDays(a.days), reasons: reasonsFor(a, moves), leftOut: held ? spots(a.care) : null, unchecked: held && a.worsening === null };
}
/** What the person just did comes first, then each goal takes a turn. */
function orderFor(a: Answers): string[] {
  const order: string[] = didMinute(a) ? [a.move] : [];
  const goals: readonly Goal[] = a.goals.length ? a.goals : ['everyday'];
  for (let i = 0; i < 4; i += 1) for (const g of goals) if (!order.includes(ORDER[g][i])) order.push(ORDER[g][i]);
  return order;
}
/** What naming one area changes, in a line: the clearest swap, or what steps in. */
export function careReply(a: Answers, short: boolean): string | null {
  const area = a.care[a.care.length - 1];
  if (!area) return null;
  const now = makePlan({ ...a, care: [area], worsening: 'no', swaps: {} }).moves, before = makePlan({ ...a, care: [], swaps: {} }).moves;
  const swapped = now.find((m) => before.some((b) => b.id === m.id && b.name !== m.name));
  const was = swapped && before.find((b) => b.id === swapped.id);
  if (swapped && was && short) return `${swapped.name} instead, for your ${careWords([area])}.`;
  if (swapped && was) return `For your ${careWords([area])}, ${was.name.toLowerCase()} becomes ${swapped.name.toLowerCase()}.`;
  const added = now.find((m) => !before.some((b) => b.id === m.id)), gone = before.find((b) => !now.some((m) => m.id === b.id));
  if (added && gone) return `For your ${careWords([area])}, ${added.name.toLowerCase()} steps in for ${gone.name.toLowerCase()}.`;
  return `Got it. We’ll stay kind to your ${careWords([area])}.`;
}
function rank(order: readonly string[], id: string): number { const i = order.indexOf(id); return i < 0 ? 99 : i; }

function planName(a: Answers, moves: readonly PlanMove[]): string {
  if (moves.length < 3) return 'A Quiet Start';
  return a.minutes === 10 ? 'Short and Sweet' : NAMES[a.goals[0] ?? 'everyday'];
}
const many = (id: string) => SLOTS.find((x) => x.id === id)?.many ?? id;
const capital = (x: string) => `${x.charAt(0).toUpperCase()}${x.slice(1)}`;
/** Named areas in a few words, however many there are. */
export function spots(care: readonly Area[]): string { return care.length > 2 ? 'sore spots' : careWords(care); }

/** Short, true and linked to the answer each one came from. The strongest come first. */
function reasonsFor(a: Answers, moves: readonly PlanMove[]): Reason[] {
  const out: Reason[] = [];
  if (a.feel && didMinute(a)) {
    const reps = moves.find((m) => m.unit === 'reps')?.sets[0].reps;
    out.push({ from: 'done', because: `Your ${a.minute === 'done' ? 'minute' : 'first try'} ${a.feel === 'easy' ? 'felt easy' : a.feel === 'hard' ? 'was hard work' : 'felt just right'}`,
      so: a.feel === 'easy' ? 'Two more in every set' : a.feel === 'hard' ? 'Shorter sets, longer rests' : reps ? `Sets of about ${reps}` : 'The same easy pace' });
  }
  if (a.care.length && !isHeld(a)) {
    const spared = moves.filter((m) => m.easier);
    out.push({ from: 'care', because: `Kind to your ${spots(a.care)}`, so: !spared.length ? 'Nothing here to swap' : spared.length === 1 ? spared[0].name : `${spared.length} gentler versions` });
  }
  out.push({ from: 'week', because: `You have ${a.minutes} minutes`, so: moves.length === 1 ? 'One quiet movement' : `${moves.length} movements, no more` });
  const goal = a.goals[0];
  if (goal && moves.length > 2) {
    const lead = orderFor({ ...a, goals: [goal], minute: null }).filter((id) => moves.some((m) => m.id === id)).slice(0, 2);
    out.push({ from: 'want', because: WANTS[goal], so: `${capital(listWords(lead.map(many)))} made the list` });
  }
  if (a.start) out.push({ from: 'before', because: a.start === 'new' ? 'You’re new to this' : a.start === 'returning' ? 'You’ve done some before' : 'You train most weeks', so: `${setsFor(a) === 3 ? 'Three' : 'Two'} sets of each` });
  const heavy = moves.find((m) => m.weighted);
  const other = moves.find((m) => m.prop === 'band' || m.prop === 'cable');
  if (heavy) out.push({ from: 'kit', because: `You have ${heavy.held === 'kettlebell' ? 'a kettlebell' : 'dumbbells'}`, so: `Start near ${heavy.sets[heavy.sets.length - 1].load}` });
  else if (other) out.push({ from: 'kit', because: other.prop === 'band' ? 'You have bands' : 'You have machines', so: `${other.name}, kept light` });
  if (a.age !== null) out.push({ from: 'body', because: `You’re ${a.age}`, so: `${restFor(a)} seconds of rest` });
  return out;
}

/** One line for a row: "2 sets of 8, 10 lb", or a range when sets differ. */
export function moveWords(m: PlanMove): string {
  const reps = m.sets.map((x) => Number(x.reps));
  const lo = Math.min(...reps), hi = Math.max(...reps);
  const loads = [...new Set(m.sets.map((x) => x.load))];
  const weight = loads.length > 1 ? `${loads[0].split(' ')[0]}–${loads[loads.length - 1]}` : loads[0];
  return `${m.sets.length} sets of ${lo === hi ? hi : `${lo}–${hi}`}${m.unit === 'reps' ? '' : ` ${m.unit}`}, ${weight}`;
}
