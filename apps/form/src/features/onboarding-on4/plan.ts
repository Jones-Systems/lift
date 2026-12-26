// ON4's first plan: the rules that turn answers, and the minute the person just did, into movements, sets, a time that
// adds up and reasons. Pure and local. Loads are light first guesses; nothing here is medical advice.
import type { DayKey } from '../shared/controls/model';
import { careWords, KITS, listWords, sortedDays, type Answers, type Area, type Goal, type Kit, type Minutes, type Step } from './model';

export type FigureMove = 'stand' | 'reach' | 'hinge' | 'push' | 'row' | 'calf' | 'march' | 'squat' | 'pull' | 'tiptoe' | 'stretch';
/** Something drawn with the figure, so the picture and the name always agree. The `wall` stands behind the person. */
export type Prop = 'cushion' | 'counter' | 'band' | 'cable' | 'wall';
export type Held = 'dumbbell' | 'kettlebell' | null;
export type PlanSet = Readonly<{ reps: string; load: string }>;
/** Another way to fill a row: a version of the same movement, or (`other`) a different movement altogether. */
export type Choice = Readonly<{ index: number; name: string; note: string; other: boolean }>;
export type PlanMove = Readonly<{
  /** The row it fills. `kind` is the movement in it, which differs only after a swap to another movement. */
  id: string; kind: string; name: string; figure: FigureMove; prop: Prop | null; held: Held;
  /** The part of the movement that is shown and asked for: where it starts and where it turns, 0–1. */
  range: readonly [number, number];
  weighted: boolean; sets: readonly PlanSet[]; unit: 'reps' | 'steps' | 'slow breaths'; cues: readonly [string, string]; why: string;
  /** What it cannot be done without. */
  needs: Kit | null;
  /** The version for days at a gym, when the plan is for both places. */
  gym: string | null;
  /** Seconds for one repetition, and for the whole movement with its rests and getting into place. */
  pace: number; seconds: number;
  /** Every version that respects the answers so far, the recommended one first; always at least two. */
  choices: readonly Choice[]; chosen: number; easier: boolean; familiar: boolean;
}>;
export type Reason = Readonly<{ from: Step; because: string; so: string }>;
/** The named start and end of a workout. */
export type Bracket = Readonly<{ name: string; detail: string; minutes: number }>;
export type PlanDay = Readonly<{ day: DayKey; /** Straight after a full day, so shorter on purpose. */ light: boolean; minutes: number }>;
/** What one thing on the shelf does for this plan: used in it, kept for the gym, offered as a swap, or nothing yet. */
export type KitUse = Readonly<{ kit: Kit; as: 'plan' | 'gym' | 'swap' | 'not now'; name: string | null }>;
export type Plan = Readonly<{
  name: string; /** Worked out from repetitions, rests, getting into place, warming up and cooling down. */ minutes: number;
  warm: Bracket | null; moves: readonly PlanMove[]; cool: Bracket | null; rest: number;
  days: readonly DayKey[]; week: readonly PlanDay[]; /** What a lighter day leaves out, in words. */ lightWords: string;
  reasons: readonly Reason[]; kits: readonly KitUse[];
  /** Named areas whose movements are left out for now, in words. */
  leftOut: string | null;
  /** True when an area was named but the quick check has no answer yet; those movements stay out until it has. */
  unchecked: boolean;
}>;

type Option = Readonly<{
  name: string; figure: FigureMove; prop?: Prop; range?: readonly [number, number]; cues: readonly [string, string]; note: string;
  /** Areas this version works hard. It is left out while one of them still needs checking. */
  touches: readonly Area[];
  /** Areas this version really asks something of. Swapped for a gentler version when one of them was named. */
  strain: readonly Area[];
  /** For a gentler version: what makes it ask for less. */
  kinder?: string;
  /** It cannot be done without this. Everything else needs a wall, a counter or nothing at all. */
  needs?: Kit; share?: number; load?: string; /** Seconds for one repetition, when it is not the usual. */ pace?: number;
}>;
type Slot = Readonly<{ id: string; many: string; why: string; reps: number; /** Seconds for one repetition. */ pace: number; unit?: PlanMove['unit']; options: readonly Option[] }>;

const STAND: readonly Area[] = ['knees', 'hips', 'back', 'balance'];
/** Leaning forward on soft knees, with a long back. */
const BENT: readonly Area[] = ['back', 'shoulders', 'balance', 'hips', 'knees'];
const HINGE: readonly Area[] = ['back', 'hips', 'balance', 'knees'];
/** Standing tall against a band or a cable. */
const TALL: readonly Area[] = ['shoulders', 'back', 'balance', 'wrists'];
const MARCH: readonly Area[] = ['knees', 'hips', 'balance'];
const PRESS: readonly Area[] = ['shoulders', 'wrists'];
const REACH: readonly Area[] = ['shoulders', 'back'];
const HEEL: readonly Area[] = ['balance', 'knees'];
/** Holding a weight also uses the wrists and shoulders. */
const holding = (areas: readonly Area[]): readonly Area[] => [...new Set<Area>([...areas, 'wrists', 'shoulders'])];
const WITH_WEIGHT: readonly Area[] = [...STAND, 'wrists'];

export const SLOTS: readonly Slot[] = [
  { id: 'stand', many: 'stands', why: 'Getting up, stairs and low sofas all use this one.', reps: 8, pace: 6, options: [
    { name: 'Sit-to-stand', figure: 'stand', cues: ['Nose over toes, then push the floor away', 'Reach back for the seat as you sit'], note: 'From a steady chair', touches: STAND, strain: STAND, needs: 'chair' },
    { name: 'Dumbbell sit-to-stand', figure: 'stand', cues: ['Hold the weight close, nose over toes', 'Push the floor away, then sit down slowly'], note: 'A little weight in your hands', touches: holding(STAND), strain: WITH_WEIGHT, needs: 'dumbbells', share: 0.08 },
    { name: 'Kettlebell sit-to-stand', figure: 'stand', cues: ['Hold the weight close, nose over toes', 'Push the floor away, then sit down slowly'], note: 'A little weight in your hands', touches: holding(STAND), strain: WITH_WEIGHT, needs: 'kettlebell', share: 0.08 },
    { name: 'High-seat stand', figure: 'stand', prop: 'cushion', range: [0.3, 1], cues: ['Put a firm cushion on the seat', 'Nose over toes, then push the floor away'], note: 'A shorter way up', touches: STAND, strain: [], kinder: 'A higher seat is a shorter way up', needs: 'chair' },
    { name: 'Slow sit-down', figure: 'stand', cues: ['Stand up your usual way', 'Take five slow counts to sit'], note: 'The way down does the work', touches: STAND, strain: STAND, needs: 'chair', pace: 9 },
    { name: 'Counter squat', figure: 'squat', prop: 'counter', cues: ['Both hands on a counter, feet flat', 'Sit back a little, then stand tall'], note: 'No chair, something to hold', touches: STAND, strain: ['knees', 'hips', 'back'], pace: 5 },
    { name: 'Small counter squat', figure: 'squat', prop: 'counter', range: [0, 0.5], cues: ['Both hands on a counter, feet flat', 'Bend a hand’s width, then stand tall'], note: 'A small bend, holding on', touches: STAND, strain: [], kinder: 'A small bend with both hands on a counter asks for less', pace: 4 },
    { name: 'Small squat and hold', figure: 'squat', prop: 'counter', range: [0, 0.5], cues: ['Both hands on a counter, feet flat', 'Bend a hand’s width, wait for two counts'], note: 'A small bend, with a short wait', touches: STAND, strain: [], kinder: 'A small bend with both hands on a counter asks for less', pace: 6 },
  ] },
  { id: 'push', many: 'push-ups', why: 'Heavy doors, strollers, and pushing yourself up.', reps: 8, pace: 5, options: [
    { name: 'Wall push-up', figure: 'push', cues: ['Body in one long line', 'Bend your elbows, then press away'], note: 'Hands on a wall', touches: PRESS, strain: PRESS },
    { name: 'Band press', figure: 'pull', prop: 'band', range: [1, 0], cues: ['The band behind your back, an end in each hand', 'Press forward, then come back slowly'], note: 'Standing tall, against the band', touches: TALL, strain: ['shoulders', 'wrists', 'balance'], needs: 'bands', load: 'light band' },
    { name: 'Close-in wall push-up', figure: 'push', range: [0, 0.5], cues: ['Stand closer, so it stays light', 'Bend your elbows a little, then press away'], note: 'Less to push', touches: PRESS, strain: [], kinder: 'Standing closer leaves less to push' },
    { name: 'Gentle wall press', figure: 'push', range: [0, 0.12], cues: ['Stand close, both palms on the wall', 'Press gently for a slow breath, then ease off'], note: 'No bending, a quiet press', touches: PRESS, strain: [], kinder: 'A press without the bend asks for less', pace: 6 },
    { name: 'Slow wall push-up', figure: 'push', cues: ['Three slow counts towards the wall', 'One smooth press away'], note: 'Slower on the way in', touches: PRESS, strain: PRESS, pace: 7 },
  ] },
  { id: 'row', many: 'rows', why: 'Shopping bags, suitcases and stubborn drawers.', reps: 10, pace: 4, options: [
    { name: 'Elbow pull-back', figure: 'row', cues: ['Lean forward, long back, soft knees', 'Pull your elbows to your back pockets'], note: 'Leaning forward, nothing to hold', touches: BENT, strain: ['back', 'balance'] },
    { name: 'Dumbbell row', figure: 'row', cues: ['Lean forward, long back, soft knees', 'Pull your elbows to your back pockets'], note: 'Leaning forward, two light weights', touches: holding(BENT), strain: ['back', 'shoulders', 'balance', 'wrists'], needs: 'dumbbells', share: 0.07 },
    { name: 'Kettlebell row', figure: 'row', cues: ['Lean forward, long back, soft knees', 'Pull your elbow to your back pocket'], note: 'Leaning forward, a light weight', touches: holding(BENT), strain: ['back', 'shoulders', 'balance', 'wrists'], needs: 'kettlebell', share: 0.07 },
    { name: 'Band row', figure: 'pull', prop: 'band', cues: ['Fix the band to a closed door, stand tall', 'Pull your elbows back past your ribs'], note: 'Standing tall, against the band', touches: TALL, strain: ['shoulders', 'wrists', 'balance'], needs: 'bands', load: 'light band' },
    { name: 'Cable row', figure: 'pull', prop: 'cable', cues: ['Stand tall, feet apart', 'Pull your elbows back past your ribs'], note: 'Standing tall, on the lightest setting', touches: TALL, strain: ['shoulders', 'wrists', 'balance'], needs: 'machines', load: 'lightest setting' },
    { name: 'Shoulder squeeze', figure: 'pull', cues: ['Stand tall, arms out in front', 'Draw your elbows back, squeeze gently'], note: 'Standing tall, nothing to hold', touches: ['shoulders'], strain: [], kinder: 'Standing tall leaves out the bend' },
    { name: 'Small shoulder squeeze', figure: 'pull', range: [0.5, 1], cues: ['Elbows by your sides', 'Draw them back a little, hold for two counts'], note: 'Shorter, with a little wait', touches: ['shoulders'], strain: [], kinder: 'A short pull with nothing to hold asks for less', pace: 5 },
  ] },
  { id: 'hinge', many: 'hip hinges', why: 'Picking things up with your hips doing the work.', reps: 8, pace: 5, options: [
    { name: 'Hip hinge', figure: 'hinge', cues: ['Send your hips back, long back', 'Squeeze as you come up tall'], note: 'Hands slide down your legs', touches: HINGE, strain: ['back', 'hips', 'balance'] },
    { name: 'Dumbbell hip hinge', figure: 'hinge', cues: ['Keep the weights close to your legs', 'Squeeze as you come up tall'], note: 'Light weights, close to you', touches: holding(HINGE), strain: ['back', 'hips', 'balance', 'wrists'], needs: 'dumbbells', share: 0.1 },
    { name: 'Kettlebell hip hinge', figure: 'hinge', cues: ['Keep the weight close to your legs', 'Squeeze as you come up tall'], note: 'A light weight, close to you', touches: holding(HINGE), strain: ['back', 'hips', 'balance', 'wrists'], needs: 'kettlebell', share: 0.1 },
    { name: 'Small hip hinge', figure: 'hinge', range: [0, 0.45], cues: ['Send your hips back a hand’s width', 'Come up tall again'], note: 'Half as far', touches: HINGE, strain: [], kinder: 'Going half as far asks for less' },
    { name: 'Small hinge and hold', figure: 'hinge', range: [0, 0.45], cues: ['Send your hips back a hand’s width', 'Wait for two counts, come up tall'], note: 'Half as far, with a short wait', touches: HINGE, strain: [], kinder: 'Going half as far asks for less', pace: 6 },
    { name: 'Wall-tap hinge', figure: 'hinge', prop: 'wall', range: [0, 0.6], cues: ['Stand a short step in front of a wall', 'Tap it with your hips, come up tall'], note: 'A wall behind you to aim for', touches: HINGE, strain: ['back', 'hips'], kinder: 'The wall behind you is there to lean on' },
    { name: 'Slow hip hinge', figure: 'hinge', cues: ['Three slow counts on the way back', 'Squeeze as you come up tall'], note: 'Slower on the way back', touches: HINGE, strain: ['back', 'hips', 'balance'], pace: 7 },
  ] },
  { id: 'calf', many: 'heel raises', why: 'A springier step on stairs and hills.', reps: 12, pace: 4, options: [
    { name: 'Heel raise', figure: 'calf', cues: ['Fingertips on the back of a steady chair', 'Rise up tall, lower slowly'], note: 'Behind a steady chair', touches: HEEL, strain: ['balance'], needs: 'chair' },
    { name: 'Counter heel raise', figure: 'tiptoe', prop: 'counter', cues: ['Both hands on a counter', 'Rise up tall, lower slowly'], note: 'Both hands on a counter', touches: HEEL, strain: [], kinder: 'Both hands on a counter keep you steady' },
    { name: 'Low heel raise', figure: 'tiptoe', prop: 'counter', range: [0, 0.5], cues: ['Hold on to a counter the whole time', 'Lift your heels a little, lower slowly'], note: 'Holding on, half as high', touches: HEEL, strain: [], kinder: 'You hold on the whole time, half as high', pace: 3 },
    { name: 'Paused heel raise', figure: 'calf', cues: ['Fingertips on the back of a steady chair', 'Stay up for two counts, lower slowly'], note: 'A little wait at the top', touches: HEEL, strain: ['balance'], needs: 'chair', pace: 6 },
  ] },
  { id: 'march', many: 'marches', why: 'Steadiness while one foot is off the floor.', reps: 16, pace: 2, unit: 'steps', options: [
    { name: 'Standing march', figure: 'march', cues: ['Lift one knee, then the other', 'Stand tall, no rush'], note: 'On the spot', touches: MARCH, strain: MARCH },
    { name: 'Counter march', figure: 'march', prop: 'counter', cues: ['Keep one hand on a counter', 'Lift one knee, then the other'], note: 'One hand on a counter', touches: MARCH, strain: ['knees', 'hips'], kinder: 'One hand on a counter keeps you steady' },
    { name: 'Small march', figure: 'march', prop: 'counter', range: [0, 0.42], cues: ['Keep one hand on a counter', 'Low steps, one foot and then the other'], note: 'Low steps, holding on', touches: MARCH, strain: [], kinder: 'Low steps, with something to hold' },
    { name: 'Slow small march', figure: 'march', prop: 'counter', range: [0, 0.42], cues: ['Keep one hand on a counter', 'Low steps, two counts for each one'], note: 'Low steps, with more time', touches: MARCH, strain: [], kinder: 'Low steps, with something to hold', pace: 3 },
    { name: 'Slow march', figure: 'march', cues: ['Hold each knee up for two counts', 'Stand tall, no rush'], note: 'A pause in every step', touches: MARCH, strain: MARCH, pace: 3 },
  ] },
  { id: 'reach', many: 'reaches', why: 'High shelves, and a good long stretch.', reps: 6, pace: 6, options: [
    { name: 'Seated reach', figure: 'reach', cues: ['Reach up as high as feels nice', 'Float your arms down slowly'], note: 'From your chair', touches: REACH, strain: ['shoulders'], needs: 'chair' },
    { name: 'Standing reach', figure: 'stretch', cues: ['Stand tall, reach as high as feels nice', 'Float your arms down slowly'], note: 'On your feet, no chair', touches: [...REACH, 'balance'], strain: ['shoulders', 'balance'] },
    { name: 'Half reach', figure: 'reach', range: [0, 0.5], cues: ['Reach forward, to shoulder height', 'Float your arms down slowly'], note: 'Seated, to shoulder height', touches: REACH, strain: [], kinder: 'Staying below shoulder height asks for less', needs: 'chair' },
    { name: 'Standing half reach', figure: 'stretch', range: [0, 0.5], cues: ['Stand tall, reach forward to shoulder height', 'Float your arms down slowly'], note: 'Standing, to shoulder height', touches: [...REACH, 'balance'], strain: [], kinder: 'Staying below shoulder height asks for less' },
  ] },
  { id: 'breathe', many: 'slow breaths', why: 'A quiet minute that still counts.', reps: 5, pace: 10, unit: 'slow breaths', options: [
    { name: 'Sit tall and breathe', figure: 'reach', range: [0, 0.06], cues: ['Feet flat, hands resting', 'Breathe in slowly, breathe out slower'], note: 'From your chair', touches: [], strain: [], load: 'seated', needs: 'chair' },
    { name: 'Stand tall and breathe', figure: 'march', prop: 'counter', range: [0, 0.04], cues: ['One hand on a counter, shoulders loose', 'Breathe in slowly, breathe out slower'], note: 'On your feet, holding on', touches: [], strain: [], load: 'standing' },
    { name: 'Longer breaths out', figure: 'march', range: [0, 0.04], cues: ['Stand or sit, however you like', 'Count four in and six out'], note: 'Four counts in, six out', touches: [], strain: [], load: 'your own pace' },
  ] },
];

/** The most movements for the time given; the exact number is worked out from how long they last. */
const COUNT: Record<Minutes, number> = { 10: 3, 20: 4, 30: 5, 45: 6 };
/** Minutes to warm up and to cool down. */
const EDGES: Record<Minutes, readonly [number, number]> = { 10: [1, 1], 20: [2, 2], 30: [4, 2], 45: [5, 4] };
/** Seconds to read what is next and get into place. */
const SET_UP = 30;
const ORDER: Record<Goal, readonly string[]> = {
  everyday: ['stand', 'row', 'hinge', 'push'], joints: ['stand', 'row', 'calf', 'push'], keepUp: ['march', 'stand', 'row', 'calf'], muscle: ['stand', 'push', 'row', 'hinge'], comeback: ['stand', 'push', 'march', 'row'],
};
const WANTS: Record<Goal, string> = {
  everyday: 'You want to feel strong every day', joints: 'You want to look after your joints', keepUp: 'You want to keep up with your people', muscle: 'You want to build muscle', comeback: 'You’re coming back after a break',
};
const NAMES: Record<Goal, string> = { everyday: 'Everyday strength', joints: 'Steady strength', keepUp: 'Strength for long days', muscle: 'Building strength', comeback: 'Back to strength' };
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
export function firstWeight(a: Answers, share = 0.08, lighter = 0, held: Held = heldFor(a)): string {
  const body = a.weightKg ?? 62;
  const ease = (a.start === 'regular' ? 1.35 : a.start === 'returning' ? 1 : 0.75) * (a.feel === 'hard' ? 0.7 : a.feel === 'easy' ? 1.2 : 1);
  const want = exact(body * share * ease, a.unit);
  const rack: readonly number[] = RACK[held ?? 'dumbbell'][a.unit];
  let at = 0;
  rack.forEach((n, i) => { if (n <= want) at = i; });
  return `${rack[Math.max(0, at - lighter)]} ${a.unit}`;
}
/** The weight the plan really starts at: the first weighted movement's working sets. */
export function startWeight(a: Answers): string { const m = weightedMove(a); return m ? m.sets[m.sets.length - 1].load : firstWeight(a); }
/** Rest between sets, in seconds: the one thing age changes here. Without an age it starts long rather than short. */
export function restFor(a: Answers): number {
  const base = a.age !== null && a.age < 60 ? 60 : 90;
  return a.feel === 'hard' ? base + 30 : base;
}
/** The usual number of sets. The time asked for can take one away, or add one to the first movements. */
export function setsFor(a: Answers): number { return a.start === 'regular' && a.feel !== 'hard' && a.minutes >= 20 ? 3 : 2; }
/** The first weighted movement, if there is one: body weight is asked for only when it changes that guess. */
export function weightedMove(a: Answers): PlanMove | null { return makePlan({ ...a, swaps: {} }).moves.find((m) => m.weighted) ?? null; }

const overlap = (areas: readonly Area[], care: readonly Area[]) => areas.filter((x) => care.includes(x));
function didMinute(a: Answers): boolean { return a.minute === 'done' || a.minute === 'some'; }
/** An area that is new, severe, getting worse, uncertain or not checked yet: nothing that works it hard stays. */
export function isHeld(a: Answers): boolean { return a.care.length > 0 && a.worsening !== 'no'; }

/* ---------------- which movements ---------------- */

type Open = Readonly<{ slot: Slot; fits: readonly number[] }>;
type Pick = Readonly<{ slot: Slot; index: number }>;
const version = (p: Pick): Option => p.slot.options[p.index];

/** The versions of one movement that suit the kit and respect every named area. */
function fitting(slot: Slot, a: Answers): number[] {
  const held = isHeld(a);
  return slot.options.map((_, i) => i).filter((i) => {
    const o = slot.options[i];
    // Standing up from a chair with a weight needs the chair as well.
    if ((o.needs && !a.kit.includes(o.needs)) || (o.figure === 'stand' && !a.kit.includes('chair'))) return false;
    return !overlap(held ? o.touches : o.strain, a.care).length;
  });
}
/** What the person just did comes first, then each goal takes a turn. */
function orderFor(a: Answers): string[] {
  const order: string[] = didMinute(a) ? [a.move] : [];
  const goals: readonly Goal[] = a.goals.length ? a.goals : ['everyday'];
  for (let i = 0; i < 4; i += 1) for (const g of goals) if (!order.includes(ORDER[g][i])) order.push(ORDER[g][i]);
  return order;
}
function rank(order: readonly string[], id: string): number { const i = order.indexOf(id); return i < 0 ? 99 : i; }
/** Every movement that is open to this person, the most useful first. */
function rankedSlots(a: Answers): Open[] {
  const open = SLOTS.map((slot) => ({ slot, fits: fitting(slot, a) })).filter((x) => x.fits.length);
  // A quiet minute steps in only when very little else is left.
  const pool = open.filter((x) => x.slot.id !== 'breathe' || open.length < 4);
  const order = orderFor(a);
  const list = [...pool].sort((x, y) => rank(order, x.slot.id) - rank(order, y.slot.id));
  // Bands and a cable are for pulling, and without a chair so are weights: then a pull is one of the first three.
  const at = list.findIndex((x) => x.slot.id === 'row'), useful = (needs?: Kit) => needs === 'bands' || needs === 'machines' || (!!needs && !a.kit.includes('chair'));
  if (at > 2 && list[at].fits.some((i) => useful(list[at].slot.options[i].needs))) list.splice(2, 0, ...list.splice(at, 1));
  return list;
}
/** Gives each thing on the shelf a movement of its own where it can, then the plainest version to the rest. */
function assign(open: readonly Open[], a: Answers): Pick[] {
  const got = new Map<string, number>();
  const give = (kit: Kit, ids: readonly string[]) => ids.some((id) => {
    const x = open.find((y) => y.slot.id === id);
    const i = x && !got.has(id) ? x.fits.find((n) => x.slot.options[n].needs === kit) : undefined;
    if (i !== undefined) got.set(id, i);
    return i !== undefined;
  });
  // Chose the seated minute? Then standing starts from a higher seat, without a weight.
  const up = open.find((x) => x.slot.id === 'stand');
  const cushion = up?.fits.find((i) => up.slot.options[i].prop === 'cushion');
  if (didMinute(a) && a.move === 'reach' && cushion !== undefined) got.set('stand', cushion);
  // With two places the plan is one that works in both, and the cable is named for days at the gym.
  if (a.place !== 'both') give('machines', ['row']);
  give('bands', ['row', 'push']);
  if (a.kit.includes('dumbbells')) give('kettlebell', ['hinge', 'row', 'stand']);
  for (const id of ['stand', 'row', 'hinge']) if (!give('dumbbells', [id])) give('kettlebell', [id]);
  return open.map((x) => ({ slot: x.slot, index: got.get(x.slot.id) ?? x.fits.find((i) => (x.slot.options[i].needs ?? 'chair') === 'chair') ?? x.fits[0] }));
}

/* ---------------- how long it takes ---------------- */

/** Repetitions in each set. With three the last is a little shorter. */
function repsIn(slot: Slot, count: number, a: Answers): number[] {
  const breaths = slot.unit === 'slow breaths';
  const more = breaths ? 0 : (a.feel === 'hard' ? -2 : a.feel === 'easy' ? 2 : 0) * (slot.unit === 'steps' ? 2 : 1);
  return Array.from({ length: count }, (_, i) => Math.max(4, slot.reps + more - (count > 2 && i === count - 1 && !breaths ? 2 : 0)));
}
/** Seconds for one movement: getting into place, every repetition, and the rests between its sets. */
function lasts(p: Pick, count: number, a: Answers): number {
  return SET_UP + repsIn(p.slot, count, a).reduce((all, reps) => all + reps, 0) * (version(p).pace ?? p.slot.pace) + (count - 1) * restFor(a);
}
/** How many movements, and how many sets of each, come closest to the time asked for without going over it. */
function fitTime(picks: readonly Pick[], a: Answers): number[] {
  const usual = setsFor(a), most = picks.length, least = Math.min(3, most);
  const room = (a.minutes - EDGES[a.minutes][0] - EDGES[a.minutes][1] + 0.45) * 60;
  let best: number[] = Array.from({ length: least }, () => 1), cost = Infinity;
  for (let n = least; n <= most; n += 1) for (let total = n; total <= n * 3; total += 1) {
    // Sets are shared out evenly, and one over goes to the first movements.
    const sets = Array.from({ length: n }, (_, i) => Math.floor(total / n) + (i < total % n ? 1 : 0));
    const time = sets.reduce((all, s, i) => all + lasts(picks[i], s, a), (n - 1) * restFor(a));
    const now = time > room ? Infinity : (room - time) / 60 + sets.reduce((all, s) => all + Math.abs(s - usual), 0) * 0.5 + (most - n) * 1.2;
    if (now < cost) { cost = now; best = sets; }
  }
  return best;
}
/** The same workout made lighter: one set fewer of each or, where there is only one, just the first two movements. */
function lightTime(moves: readonly PlanMove[], rest: number): { seconds: number; words: string } {
  const gaps = (n: number) => Math.max(0, n - 1) * rest;
  if (moves.every((m) => m.sets.length < 2)) { const few = moves.slice(0, 2); return { seconds: few.reduce((all, m) => all + m.seconds, gaps(few.length)), words: 'just the first two movements' }; }
  return { seconds: moves.reduce((all, m) => all + m.seconds - (m.sets.length > 1 ? rest + Number(m.sets[m.sets.length - 1].reps) * m.pace : 0), gaps(moves.length)), words: 'one set fewer of each' };
}
const WEEK: readonly DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
/** The day after a full day is a light one. The week goes round, so Sunday looks ahead to Monday. */
function weekOf(days: readonly DayKey[], full: number, light: number): PlanDay[] {
  const out: PlanDay[] = [];
  for (const day of days) {
    const before = out[out.length - 1];
    const next = !!before && !before.light && WEEK.indexOf(before.day) === WEEK.indexOf(day) - 1;
    const easy = next || (day === 'sun' && days[0] === 'mon');
    out.push({ day, light: easy, minutes: easy ? light : full });
  }
  return out;
}

/* ---------------- the plan ---------------- */

function build(row: Slot, p: Pick, count: number, choices: readonly Choice[], chosen: number, a: Answers): PlanMove {
  const o = version(p), from = p.slot;
  const held: Held = o.needs === 'dumbbells' ? 'dumbbell' : o.needs === 'kettlebell' ? 'kettlebell' : null;
  const spared = overlap(from.options[0].strain, a.care);
  const familiar = didMinute(a) && a.reps > 0 && from.id === a.move && o.figure === a.move;
  const easier = !!o.kinder && spared.length > 0;
  const why = easier ? `${o.kinder}, so it’s easier on your ${careWords(spared)}.`
    : didMinute(a) && a.move === 'reach' && o.prop === 'cushion' ? 'A higher seat to start with, since staying seated suited you today.'
    : familiar ? 'You already know this one. You did it today.' : from.why;
  // With three sets the first is a lighter one.
  const sets = repsIn(from, count, a).map((n, i): PlanSet => ({ reps: String(n), load: held ? firstWeight(a, o.share, count > 2 && i === 0 ? 1 : 0, held) : o.load ?? 'bodyweight' }));
  const cable = a.place === 'both' && o.needs !== 'machines' ? fitting(from, a).map((i) => from.options[i]).find((x) => x.needs === 'machines') : undefined;
  return {
    id: row.id, kind: from.id, name: o.name, figure: o.figure, prop: o.prop ?? null, held, range: o.range ?? [0, 1], weighted: held !== null, sets, unit: from.unit ?? 'reps', cues: o.cues, why,
    needs: o.needs ?? null, gym: cable?.name ?? null, pace: o.pace ?? from.pace, seconds: lasts(p, count, a), choices, chosen, easier, familiar,
  };
}
/** The number of a swap to another movement says which movement and which version. */
const code = (p: Pick) => 100 * (SLOTS.indexOf(p.slot) + 1) + p.index;
const choice = (p: Pick, other: boolean): Choice => ({ index: other ? code(p) : p.index, name: version(p).name, note: version(p).note, other });

export function makePlan(a: Answers): Plan {
  const held = isHeld(a), rest = restFor(a);
  const ranked = rankedSlots(a);
  const counts = fitTime(assign(ranked.slice(0, COUNT[a.minutes]), a), a);
  const rows = ranked.slice(0, counts.length), picks = assign(rows, a), spare = assign(ranked.slice(counts.length), a);
  const quiet = SLOTS[SLOTS.length - 1];
  if (!ranked.some((x) => x.slot === quiet)) spare.push(...assign([{ slot: quiet, fits: fitting(quiet, a) }], a));
  // Another movement can stand in for only one row, so nothing is ever listed twice.
  const lent = new Map<number, string>();
  for (const { slot } of rows) { const n = a.swaps[slot.id]; if (n !== undefined && !lent.has(n) && spare.some((p) => code(p) === n)) lent.set(n, slot.id); }
  const moves = rows.map(({ slot, fits }, i) => {
    const own = [picks[i], ...fits.filter((n) => n !== picks[i].index).map((index) => ({ slot, index }))];
    const instead = spare.find((p) => lent.get(code(p)) === slot.id);
    const others = [...(instead ? [instead] : []), ...spare.filter((p) => !lent.has(code(p)))].slice(0, own.length > 2 ? 1 : 2);
    const pick = instead ?? own.find((p) => p.index === a.swaps[slot.id]) ?? picks[i];
    return build(slot, pick, counts[i], [...own.map((p) => choice(p, false)), ...others.map((p) => choice(p, true))], instead ? code(instead) : pick.index, a);
  });
  const active = moves.filter((m) => m.kind !== quiet.id);
  const [before, after] = active.length ? EDGES[a.minutes] : [0, 0];
  const warm = active.length ? { name: 'Warm-up', detail: `Small, slow ${listWords(active.slice(0, 2).map((m) => many(m.kind)))}`, minutes: before } : null;
  const cool = active.length ? { name: 'Cool-down', detail: 'Slow breaths, sitting or standing', minutes: after } : null;
  const total = (seconds: number) => Math.max(1, Math.round(seconds / 60 + before + after));
  const minutes = total(moves.reduce((all, m) => all + m.seconds, Math.max(0, moves.length - 1) * rest)), light = lightTime(moves, rest);
  const days = sortedDays(a.days);
  return {
    name: planName(a, moves), minutes, warm, moves, cool, rest, days, week: weekOf(days, minutes, total(light.seconds)), lightWords: light.words,
    reasons: reasonsFor(a, moves, minutes), kits: kitsFor(a, moves), leftOut: held ? spots(a.care) : null, unchecked: held && a.worsening === null,
  };
}
/** What each thing on the shelf does for this plan, so no pick goes unanswered. */
function kitsFor(a: Answers, moves: readonly PlanMove[]): KitUse[] {
  return KITS.filter((k) => a.kit.includes(k.id)).map(({ id }): KitUse => {
    const now = moves.find((m) => m.needs === id || (id === 'chair' && m.figure === 'stand'));
    if (now) return { kit: id, as: 'plan', name: now.name };
    const gym = id === 'machines' ? moves.find((m) => m.gym) : undefined;
    if (gym) return { kit: id, as: 'gym', name: gym.gym };
    for (const m of moves) {
      const slot = SLOTS.find((x) => x.id === m.id), swap = m.choices.find((x) => !x.other && slot?.options[x.index].needs === id);
      if (swap) return { kit: id, as: 'swap', name: swap.name };
    }
    return { kit: id, as: 'not now', name: null };
  });
}
/** What naming one area changes, in a line: the clearest swap, or what steps in. */
export function careReply(a: Answers, short: boolean): string | null {
  const area = a.care[a.care.length - 1];
  if (!area) return null;
  const now = makePlan({ ...a, care: [area], worsening: 'no', swaps: {} }).moves, before = makePlan({ ...a, care: [], swaps: {} }).moves;
  // Only a version that asked something of this area counts as swapped for it; others may just have moved along.
  const asked = (b: PlanMove) => SLOTS.find((x) => x.id === b.id)?.options.find((o) => o.name === b.name)?.strain.includes(area);
  const swapped = now.find((m) => before.some((b) => b.id === m.id && b.name !== m.name && asked(b)));
  const was = swapped && before.find((b) => b.id === swapped.id);
  if (swapped && was && short) return `${swapped.name} instead, for your ${careWords([area])}.`;
  if (swapped && was) return `For your ${careWords([area])}, ${was.name.toLowerCase()} becomes ${swapped.name.toLowerCase()}.`;
  const added = now.find((m) => !before.some((b) => b.id === m.id)), gone = before.find((b) => !now.some((m) => m.id === b.id));
  if (added && gone) return `For your ${careWords([area])}, ${added.name.toLowerCase()} steps in for ${gone.name.toLowerCase()}.`;
  return `Got it. We’ll stay kind to your ${careWords([area])}.`;
}

function planName(a: Answers, moves: readonly PlanMove[]): string {
  if (moves.length < 3) return 'A quiet start';
  return a.minutes === 10 ? 'Ten-minute strength' : NAMES[a.goals[0] ?? 'everyday'];
}
function many(id: string): string { return SLOTS.find((x) => x.id === id)?.many ?? id; }
const capital = (x: string) => `${x.charAt(0).toUpperCase()}${x.slice(1)}`;
/** Named areas in a few words, however many there are. */
export function spots(care: readonly Area[]): string { return care.length > 2 ? 'sore spots' : careWords(care); }
const COUNTED = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'] as const;
const THINGS: Record<Kit, string> = { chair: 'a sturdy chair', dumbbells: 'dumbbells', bands: 'bands', kettlebell: 'a kettlebell', machines: 'machines' };

/** Short, true and linked to the answer each one came from. The strongest come first. */
function reasonsFor(a: Answers, moves: readonly PlanMove[], minutes: number): Reason[] {
  const out: Reason[] = [];
  if (a.feel && didMinute(a)) {
    const reps = moves.find((m) => m.unit === 'reps')?.sets[0].reps;
    out.push({ from: 'done', because: `Your ${a.minute === 'done' ? 'minute' : 'first try'} ${a.feel === 'easy' ? 'felt easy' : a.feel === 'hard' ? 'was hard work' : 'felt just right'}`,
      so: a.feel === 'easy' ? 'A few more in every set' : a.feel === 'hard' ? 'Shorter sets, longer rests' : reps ? `Sets of about ${reps}` : 'The same easy pace' });
  }
  if (a.care.length && !isHeld(a)) {
    const spared = moves.filter((m) => m.easier);
    out.push({ from: 'care', because: `Kind to your ${spots(a.care)}`, so: !spared.length ? 'Nothing here to swap' : spared.length === 1 ? spared[0].name : `${spared.length} gentler versions` });
  }
  out.push({ from: 'week', because: `You have ${a.minutes} minutes`, so: `${COUNTED[moves.length] ?? moves.length} movement${moves.length === 1 ? '' : 's'}, about ${minutes} minute${minutes === 1 ? '' : 's'}` });
  const goal = a.goals[0];
  if (goal && moves.length > 2) {
    const lead = orderFor({ ...a, goals: [goal], minute: null }).filter((id) => moves.some((m) => m.kind === id)).slice(0, 2);
    if (lead.length) out.push({ from: 'want', because: WANTS[goal], so: `${capital(listWords(lead.map(many)))} made the list` });
  }
  if (a.start) {
    const sets = moves.map((m) => m.sets.length), lo = Math.min(...sets), hi = Math.max(...sets);
    out.push({ from: 'before', because: a.start === 'new' ? 'You’re new to this' : a.start === 'returning' ? 'You’ve done some before' : 'You train most weeks', so: `${COUNTED[lo]}${hi > lo ? ` or ${COUNTED[hi].toLowerCase()}` : ''} set${hi === 1 ? '' : 's'} of each` });
  }
  const used = KITS.map((k) => k.id).filter((id) => a.kit.includes(id) && moves.some((m) => m.needs === id)), first = moves.find((m) => m.needs && m.needs !== 'chair');
  if (first) { const own = used.filter((id) => id !== 'chair'); out.push({ from: 'kit', because: `You have ${listWords(own.map((id) => THINGS[id]))}`, so: own.length === 1 && first.weighted ? `Start near ${first.sets[first.sets.length - 1].load}` : listWords(own.map((id, i) => { const n = moves.find((m) => m.needs === id)?.name ?? ''; return i ? n.toLowerCase() : n; })) }); }
  else if (used.length) out.push({ from: 'kit', because: 'You have a sturdy chair', so: `${moves.find((m) => m.needs === 'chair')?.name} uses it` });
  else out.push({ from: 'kit', because: 'You have no chair handy', so: 'A wall or a counter to hold' });
  if (a.age !== null) out.push({ from: 'body', because: `You’re ${a.age}`, so: `${restFor(a)} seconds of rest` });
  return out;
}

/** One line for a row: "2 sets of 8, 10 lb", or a range when sets differ. */
export function moveWords(m: PlanMove): string {
  const reps = m.sets.map((x) => Number(x.reps));
  const lo = Math.min(...reps), hi = Math.max(...reps);
  const loads = [...new Set(m.sets.map((x) => x.load))];
  const weight = loads.length > 1 ? `${loads[0].split(' ')[0]}–${loads[loads.length - 1]}` : loads[0];
  return `${m.sets.length} set${m.sets.length === 1 ? '' : 's'} of ${lo === hi ? hi : `${lo}–${hi}`}${m.unit === 'reps' ? '' : ` ${m.unit}`}, ${weight}`;
}
