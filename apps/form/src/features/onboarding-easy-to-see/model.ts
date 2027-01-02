// Easy to see (ON7): the answers, the steps and the pure rules that turn answers into a first plan. Safety wording
// and the "new, severe or getting worse" check follow features/onboarding. Fictional and local: nothing is sent.
import { movementById } from '../../movements/data/movements';
import { AREAS, areasPhrase, type InjuryArea } from '../onboarding/model';
import { GEAR, toolsOf, type Gear, type Place } from './gear';
import { answerFor, limitIds, limits as appLimits, spotsFrom } from '../../whole/core/care';
import { avoids, limitOf, limitsIn, type LimitId, type Level, type Limits, type Need } from './limits';
import type { LightId, SizeStep } from './tokens';

export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type DayKey = (typeof DAY_KEYS)[number];
export const DAY_NAMES: Readonly<Record<DayKey, string>> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

/** One question each, in the order they are asked. Which of them someone meets depends on their answers; see `route`. */
export type StepId = 'hello' | 'light' | 'name' | 'goal' | 'start' | 'health' | 'weight' | 'tall' | 'age' | 'details'
  | 'care' | 'care-check' | 'care-pause' | 'limits' | 'doctor' | 'week' | 'time' | 'place' | 'kit-home' | 'kit-gym' | 'kit-outdoors' | 'plan' | 'remind' | 'save';
export const STEP_LABELS: Readonly<Record<StepId, string>> = {
  hello: 'Word size', light: 'Light', name: 'Your name', goal: 'Your reasons', start: 'Strength training so far', health: 'Apple Health', weight: 'Body weight', tall: 'Height', age: 'Age', details: 'Check your details',
  care: 'Sore spots and injuries', 'care-check': 'New, severe or getting worse', 'care-pause': 'Get it checked first', limits: 'Movement limits', doctor: 'Doctor’s advice',
  week: 'Days', time: 'Minutes', place: 'Places', 'kit-home': 'At home', 'kit-gym': 'At the gym', 'kit-outdoors': 'Outdoors', plan: 'Your plan', remind: 'Reminder', save: 'Save your plan',
};
export const STEP_IDS = Object.keys(STEP_LABELS) as readonly StepId[];

export type Goal = 'steady' | 'carry' | 'rise' | 'active' | 'ease' | 'keep' | 'strong' | 'unsure';
export type Start = 'new' | 'returning' | 'regular';
export type Minutes = 20 | 30 | 45;
export type Unit = 'kg' | 'lb';

export type Answers = Readonly<{
  size: SizeStep;
  light: LightId;
  /** Pictures move, or hold still. */
  moving: boolean;
  name: string;
  signedIn: 'apple' | 'google' | 'facebook' | 'email' | null;
  /** The name came with the account, so it is there to confirm. An email brings none. */
  nameGiven: boolean;
  goals: readonly Goal[];
  start: Start | null;
  /** `yes` once Apple Health has been asked, `no` when someone would rather enter the details themselves. */
  health: 'yes' | 'no' | null;
  fromHealth: readonly ('weight' | 'height' | 'age')[];
  unit: Unit;
  weightKg: number | null;
  heightCm: number | null;
  age: number | null;
  /** Details someone has said they would rather not give. */
  kept: readonly ('weight' | 'height' | 'age')[];
  areas: readonly InjuryArea[];
  /** "Nothing right now" is an answer, not a skip. */
  careNone: boolean;
  worsening: 'no' | 'yes' | 'unsure' | null;
  limits: Limits;
  limitsNone: boolean;
  doctor: 'yes' | 'no' | null;
  /** What a doctor said to avoid, in the person's own words. */
  doctorNote: string;
  days: readonly DayKey[];
  minutes: Minutes | null;
  places: readonly Place[];
  gear: Readonly<Record<Place, readonly Gear[]>>;
  /** Slot → chosen alternative, from "Swap" on the plan. */
  swaps: Readonly<Partial<Record<SlotId, number>>>;
  /** Move name → its sets after someone changed them on the plan. */
  edits: Readonly<Record<string, readonly PlanSet[]>>;
  remind: 'yes' | 'no' | null;
  /** Minutes after midnight. */
  remindAt: number | null;
}>;

/** `unit` is pounds for now. Once the app supports other countries it can follow the phone's region. */
export const INITIAL: Answers = {
  size: 1, light: 'daylight', moving: true, name: '', signedIn: null, nameGiven: false, goals: [], start: null, health: null, fromHealth: [], unit: 'lb', weightKg: null, heightCm: null, age: null, kept: [],
  areas: [], careNone: false, worsening: null, limits: {}, limitsNone: false, doctor: null, doctorNote: '', days: [], minutes: null, places: [], gear: { home: [], gym: [], outdoors: [] }, swaps: {}, edits: {}, remind: null, remindAt: null,
};

/** Answers a reviewer sees when a later screen is opened directly. */
export const SAMPLE: Answers = {
  ...INITIAL, name: 'Sam', goals: ['steady', 'strong'], start: 'returning', health: 'no', weightKg: 76.2, heightCm: 170, age: 58, areas: ['knee'], worsening: 'no', limits: { floor: 'cannot', overhead: 'help' }, doctor: 'no',
  days: ['mon', 'wed', 'fri'], minutes: 30, places: ['home'], gear: { home: ['chair', 'dumbbells'], gym: [], outdoors: [] },
};

export const GOALS: readonly { id: Goal; title: string; helps: string }[] = [
  { id: 'steady', title: 'Feel steady on stairs', helps: 'Calf strength and single-leg balance, the two things a stair asks for.' },
  { id: 'carry', title: 'Carry things with ease', helps: 'Grip, sides and upper back, practiced while you walk.' },
  { id: 'rise', title: 'Get up from a chair easily', helps: 'Leg strength, practiced in the very movement of standing up.' },
  { id: 'active', title: 'Keep up on walks and in sports', helps: 'Legs and hips strong enough that your day doesn’t use them up.' },
  { id: 'ease', title: 'Bend and reach with less effort', helps: 'Slow practice through the range that feels good today.' },
  { id: 'keep', title: 'Keep my muscle as I get older', helps: 'The big muscles, at least twice a week. Muscle answers training at any age.' },
  { id: 'strong', title: 'Get stronger', helps: 'A little more weight each time the last one starts to feel easy.' },
  { id: 'unsure', title: 'Not sure yet', helps: 'A bit of everything to begin with. You can choose a direction later.' },
];

export const STARTS: readonly { id: Start; title: string; detail: string }[] = [
  { id: 'new', title: 'New to it', detail: 'Two sets of each move, and we show you every one.' },
  { id: 'returning', title: 'I’ve done some before', detail: 'Three sets of most moves, easing back in.' },
  { id: 'regular', title: 'I do it most weeks', detail: 'Three sets or more, and the fuller version of each move.' },
];

export const MINUTE_CHOICES: readonly { minutes: Minutes; moves: number; detail: string }[] = [
  { minutes: 20, moves: 4, detail: 'Four moves. Easy to fit in before work or lunch.' },
  { minutes: 30, moves: 5, detail: 'Five moves, with room to rest between sets.' },
  { minutes: 45, moves: 6, detail: 'Six moves, for the whole body each time.' },
];

export { AREAS, areasPhrase };
export type { Gear, InjuryArea, Place };

/* ---------------- the way through ---------------- */

/** The steps this person meets. Nothing is asked for that an earlier answer already settled. */
export function route(a: Answers): readonly StepId[] {
  const out: StepId[] = ['hello', 'light', 'name', 'goal', 'start', 'health'];
  if (a.health === 'yes') {
    for (const item of ['weight', 'height', 'age'] as const) if (!a.fromHealth.includes(item)) out.push(item === 'height' ? 'tall' : item);
    if (a.fromHealth.length) out.push('details');
  } else out.push('weight', 'tall', 'age');
  out.push('care');
  if (a.areas.length) { out.push('care-check'); if (needsCheck(a)) out.push('care-pause'); }
  out.push('limits', 'doctor', 'week', 'time', 'place');
  for (const place of ['home', 'gym', 'outdoors'] as const) if (a.places.includes(place)) out.push(`kit-${place}`);
  out.push('plan');
  // With nothing safe to do yet there is no workout to be reminded of.
  if (!waiting(a)) out.push('remind');
  out.push('save');
  return out;
}

/** True once the question on this step has an answer, "I'd rather not say" included. */
export function answered(step: StepId, a: Answers): boolean {
  switch (step) {
    case 'name': return a.name.trim().length > 0;
    case 'goal': return a.goals.length > 0;
    case 'start': return a.start !== null;
    case 'health': return a.health !== null;
    case 'weight': return a.weightKg !== null || a.kept.includes('weight');
    case 'tall': return a.heightCm !== null || a.kept.includes('height');
    case 'age': return a.age !== null || a.kept.includes('age');
    case 'care': return a.careNone || a.areas.length > 0;
    case 'care-check': return a.worsening !== null;
    case 'limits': return a.limitsNone || Object.keys(a.limits).length > 0;
    case 'doctor': return a.doctor === 'no' || (a.doctor === 'yes' && a.doctorNote.trim().length > 0);
    case 'week': return a.days.length > 0;
    case 'time': return a.minutes !== null;
    case 'place': return a.places.length > 0;
    case 'remind': return a.remind === 'no' || (a.remind === 'yes' && a.remindAt !== null);
    default: return true;
  }
}

/* ---------------- the first plan ---------------- */

export type SlotId = 'legs' | 'push' | 'pull' | 'hinge' | 'middle' | 'calves' | 'carry';
/** The movement in the app's library, which also gives its name and the person doing it. */
export type PoseId = 'bodyweight-squat' | 'goblet-squat' | 'sit-to-stand' | 'step-up' | 'glute-bridge' | 'hip-hinge' | 'dumbbell-hinge' | 'floor-press' | 'wall-push-up' | 'incline-push-up' | 'overhead-press'
  | 'supported-row' | 'calf-raise' | 'standing-march' | 'suitcase-carry' | 'bird-dog' | 'dead-bug' | 'side-leg-lift' | 'reverse-lunge' | 'split-squat' | 'bicep-curl' | 'single-leg-calf-raise' | 'bent-over-row' | 'back-lift';
export type Tool = 'none' | 'chair' | 'step' | 'bench' | 'dumbbells' | 'kettlebell';
/** `adds` are the sore areas this version loads on top of the ones every version of the slot loads. `needs` is what the body has to be able to do. */
type Option = Readonly<{ name: string; pose: PoseId; tool: Tool; or?: Tool; /** Needed as well as the tool. */ beside?: Tool; adds?: readonly InjuryArea[]; needs?: readonly Need[]; cues: readonly [string, string]; feel: string; seconds?: number }>;
const HELD: readonly InjuryArea[] = ['shoulder', 'upper-back', 'elbow-wrist'];

/** Each part of the workout, from its most loaded version to its gentlest. `loads` are the areas no version of it spares. */
const PARTS: Readonly<Record<SlotId, { plain: string; loads: readonly InjuryArea[]; options: readonly Omit<Option, 'name'>[] }>> = {
  legs: { plain: 'Legs', loads: ['knee', 'hip', 'ankle-foot'], options: [
    { pose: 'goblet-squat', tool: 'dumbbells', or: 'kettlebell', adds: [...HELD, 'lower-back'], needs: ['grip'], cues: ['Hold the weight close to your chest.', 'Sit down between your feet, then stand tall.'], feel: 'Front of your thighs' },
    { pose: 'step-up', tool: 'step', needs: ['balance'], cues: ['Put your whole foot on the step.', 'Push through that foot and stand up tall.'], feel: 'Thighs and seat' },
    { pose: 'bodyweight-squat', tool: 'none', cues: ['Feet a little wider than your hips.', 'Sit down as far as feels easy, then stand tall.'], feel: 'Front of your thighs' },
    { pose: 'sit-to-stand', tool: 'chair', cues: ['Feet flat, a little behind your knees.', 'Lean forward, then stand up tall.'], feel: 'Thighs and seat' },
  ] },
  push: { plain: 'Pushing', loads: ['shoulder', 'elbow-wrist', 'neck'], options: [
    { pose: 'overhead-press', tool: 'dumbbells', adds: ['upper-back', 'lower-back'], needs: ['overhead', 'grip'], cues: ['Start with the weights at your shoulders.', 'Press up until your arms are long, then lower slowly.'], feel: 'Shoulders and arms' },
    { pose: 'floor-press', tool: 'dumbbells', needs: ['floor', 'lie', 'grip'], cues: ['Lie down, knees bent, elbows on the floor.', 'Press up, then lower slowly.'], feel: 'Chest and arms' },
    { pose: 'incline-push-up', tool: 'bench', needs: ['bend'], cues: ['Hands on the bench, body in one long line.', 'Lower your chest toward it, then push away.'], feel: 'Chest and arms' },
    { pose: 'wall-push-up', tool: 'none', cues: ['Hands on the wall at chest height.', 'Bend your elbows, then push the wall away.'], feel: 'Chest and arms' },
  ] },
  pull: { plain: 'Pulling', loads: ['shoulder', 'upper-back', 'elbow-wrist', 'neck'], options: [
    { pose: 'bent-over-row', tool: 'dumbbells', adds: ['lower-back'], needs: ['grip', 'bend'], cues: ['Lean forward from your hips, back long.', 'Pull both elbows up past your ribs, then lower slowly.'], feel: 'Between your shoulder blades' },
    { pose: 'supported-row', tool: 'dumbbells', or: 'kettlebell', beside: 'bench', adds: ['lower-back', 'knee'], needs: ['grip', 'bend', 'kneel'], cues: ['One hand and one knee on the bench, back long.', 'Pull your elbow up past your ribs.'], feel: 'Between your shoulder blades' },
    { pose: 'back-lift', tool: 'none', adds: ['lower-back'], needs: ['floor', 'lie'], cues: ['Lie face down, arms by your sides.', 'Lift your chest just off the floor, pause, then lower.'], feel: 'Along your upper back' },
  ] },
  hinge: { plain: 'Back of the legs', loads: ['lower-back', 'hip'], options: [
    { pose: 'dumbbell-hinge', tool: 'dumbbells', adds: HELD, needs: ['bend', 'grip'], cues: ['Push your hips back, as if closing a door.', 'Keep the weights close to your legs.'], feel: 'Back of your thighs' },
    { pose: 'glute-bridge', tool: 'none', adds: ['neck'], needs: ['floor', 'lie'], cues: ['Lie on your back, knees bent, feet flat.', 'Lift your hips until your body makes one line, then lower.'], feel: 'Seat and back of your thighs' },
    { pose: 'hip-hinge', tool: 'none', needs: ['bend'], cues: ['Hands on hips. Push your hips back.', 'Stop when you feel a gentle stretch, then stand.'], feel: 'Back of your thighs' },
  ] },
  middle: { plain: 'Middle and hips', loads: ['lower-back'], options: [
    { pose: 'bird-dog', tool: 'none', adds: ['knee', 'shoulder', 'elbow-wrist', 'hip'], needs: ['floor', 'kneel'], cues: ['On hands and knees, back flat.', 'Reach one arm and the other leg long, then swap.'], feel: 'Your middle and seat' },
    { pose: 'dead-bug', tool: 'none', adds: ['neck', 'hip'], needs: ['floor', 'lie'], cues: ['Lie on your back, arms and knees up.', 'Lower one arm and the other leg, then swap.'], feel: 'Your middle' },
    { pose: 'side-leg-lift', tool: 'none', adds: ['hip', 'ankle-foot', 'knee'], needs: ['balance'], cues: ['Stand tall, one hand on a wall if you like.', 'Lift one leg out to the side, then lower slowly.'], feel: 'The side of your hips' },
  ] },
  calves: { plain: 'Ankles and calves', loads: ['ankle-foot'], options: [
    { pose: 'calf-raise', tool: 'none', cues: ['One hand on a wall or the back of a chair.', 'Rise onto your toes, then lower slowly.'], feel: 'Your calves' },
  ] },
  carry: { plain: 'Carrying and marching', loads: ['hip', 'knee', 'ankle-foot'], options: [
    { pose: 'suitcase-carry', tool: 'dumbbells', or: 'kettlebell', adds: [...HELD, 'lower-back', 'neck'], needs: ['grip', 'stand'], cues: ['One weight at your side, like a suitcase.', 'Walk slowly without leaning.'], feel: 'Your sides and grip', seconds: 30 },
    { pose: 'standing-march', tool: 'none', needs: ['balance'], cues: ['Hold a chair or the wall if you want to.', 'Lift one knee, pause, then the other.'], feel: 'Hips and middle', seconds: 30 },
  ] },
};
/** Every move is in the app's library, goes by its name there and asks for at least what the app says it asks for, so a move reads the same here, on Today and in a workout. */
export const SLOTS = Object.fromEntries(Object.entries(PARTS).map(([id, part]) => [id, { ...part, options: part.options.map((option) => ({ ...option, name: movementById[option.pose].name, needs: limitIds.filter((id) => option.needs?.includes(id) || appLimits[id].out(movementById[option.pose])) })) }])) as unknown as Readonly<Record<SlotId, { plain: string; loads: readonly InjuryArea[]; options: readonly Option[] }>>;

const ORDER: readonly SlotId[] = ['legs', 'push', 'pull', 'hinge', 'middle', 'calves', 'carry'];
/** The part each reason puts first. "Get stronger" looks for one that uses a weight; see `weighted`. */
const FOCUS: Readonly<Record<Goal, SlotId>> = { steady: 'calves', carry: 'carry', rise: 'legs', active: 'legs', ease: 'hinge', keep: 'legs', strong: 'legs', unsure: 'legs' };

/** How many times, or how many seconds, one set is. Weights are never asked or guessed here: the first workout finds them. */
export type PlanSet = number;
export type PlanMove = Readonly<{ slot: SlotId; part: string; name: string; pose: PoseId; tool: Tool; cues: readonly [string, string]; feel: string; sets: readonly PlanSet[]; unit: 'times' | 'seconds'; /** Done on one side, then the other. */ sides: boolean; focus: boolean; care: string | null; help: string | null; fit: string | null; swapCount: number }>;
/** One thing the plan does differently because of a movement limit. `to` is null when that part is left out. */
export type Change = Readonly<{ slot: SlotId; from: string; fromPose: PoseId; to: string | null; toPose: PoseId | null; why: string }>;
export type Because = Readonly<{ id: 'goal' | 'start' | 'care' | 'kit' | 'time' | 'age'; said: string; so: string }>;
/** `minutes` follows the moves that are left; with none left there is nothing to start until the sore area has been checked. */
export type Plan = Readonly<{ title: string; place: Place; minutes: number; moves: readonly PlanMove[]; resting: readonly SlotId[]; changes: readonly Change[]; because: readonly Because[] }>;

/** "your knee and hip". "Something else" has no name of its own, so it is always called a sore area. */
export function soreWords(areas: readonly InjuryArea[]): string {
  if (!areas.includes('other')) return areasPhrase(areas);
  return areas.length > 1 ? 'sore areas' : 'sore area';
}

/** New, severe or worsening trouble rests every part that loads the sore area until it has been checked. */
export function needsCheck(a: Answers): boolean {
  return a.areas.length > 0 && (a.worsening === 'yes' || a.worsening === 'unsure');
}

/** True when resting the sore area leaves nothing to do anywhere. */
export const waiting = (a: Answers): boolean => needsCheck(a) && (a.places.length ? a.places : (['home'] as const)).every((place) => !buildPlan(a, place).moves.length);

/** Movements named in a doctor's advice. They are left out just as firmly as a "can't". */
export function doctorLimits(a: Pick<Answers, 'doctor' | 'doctorNote'>): readonly LimitId[] {
  return a.doctor === 'yes' ? limitsIn(a.doctorNote) : [];
}
/** The same answers in the app's words: its three lists, with a doctor's advice as firm as a "can't". */
export function saidFor(a: Answers) {
  const all = allLimits(a), said = (level: Level) => limitIds.filter((id) => all[id] === level);
  return { limits: said('cannot'), helped: said('help'), rather: said('rather') };
}
/** What the person said and what their doctor said, together. The stricter one counts. */
function allLimits(a: Answers): Limits {
  return { ...a.limits, ...Object.fromEntries(doctorLimits(a).map((id) => [id, 'cannot' as const])) };
}

type Draft = Readonly<{ moves: readonly PlanMove[]; resting: readonly SlotId[]; order: readonly SlotId[] }>;

function draft(a: Answers, place: Place): Draft {
  const start = a.start ?? 'new';
  const limits = allLimits(a);
  const goals = a.goals.length ? a.goals : (['unsure'] as const);
  const tools = toolsOf(a.gear[place]);
  const rest = needsCheck(a);
  const toolFor = (option: Option): Tool | null => {
    const near = (tool: Tool) => tool === 'none' || tools.includes(tool);
    if (option.beside && !near(option.beside)) return null;
    return near(option.tool) ? option.tool : option.or && near(option.or) ? option.or : null;
  };
  // "Something else" gives no area to work around, so an unchecked problem there rests everything.
  const other = a.areas.includes('other');
  const loadsSlot = (slot: SlotId) => other || SLOTS[slot].loads.some((area) => a.areas.includes(area));
  const adds = (option: Option) => !!option.adds?.some((area) => a.areas.includes(area));
  const ruledOut = (option: Option) => !!option.needs?.some((need) => avoids(limits, need));
  const hard = (option: Option) => (option.needs ?? []).filter((need) => limitOf(limits, need) === 'help');
  // The rest of the app asks this before it offers anything, so the first plan holds nothing it would leave out.
  const who = { profile: { name: '', units: a.unit, onHold: false, ...saidFor(a) }, areas: { body: { sore: spotsFrom(a.areas, rest) } } };
  const suits = (option: Option) => { const { is } = answerFor(who, option.pose); return is === 'yes' || is === 'help'; };
  /** The version a slot opens with, or the one Swap has reached. None when nothing in it suits this body. */
  const pickFor = (slot: SlotId, swap: number): { pick: Option; swapCount: number } | null => {
    // A version that loads a sore area, or asks for something this body can't do, is never offered, not even by Swap.
    const usable = SLOTS[slot].options.filter((option) => toolFor(option) && !adds(option) && !ruledOut(option) && suits(option));
    if (!usable.length) return null;
    // Sore areas, easier bending as a reason, and first-timers' legs and presses begin with the gentlest version; Swap offers the others.
    const gentle = loadsSlot(slot) || (start === 'new' && (slot === 'legs' || (slot === 'hinge' && a.goals.includes('ease'))));
    const ranked = gentle ? [...usable].reverse() : slot === 'push' ? [...usable.filter((o) => o.pose !== 'overhead-press'), ...usable.filter((o) => o.pose === 'overhead-press')] : usable;
    // What needs no help comes before what needs some.
    const easiest = [...ranked.filter((option) => !hard(option).length), ...ranked.filter((option) => hard(option).length)];
    return { pick: easiest[swap % easiest.length], swapCount: easiest.length };
  };
  const weighted = (['legs', 'push', 'hinge', 'pull'] as const).find((slot) => {
    const found = pickFor(slot, 0);
    const tool = found && toolFor(found.pick);
    return !loadsSlot(slot) && (tool === 'dumbbells' || tool === 'kettlebell');
  });
  const focusSlots = goals.map((goal) => (goal === 'strong' ? weighted ?? FOCUS.strong : FOCUS[goal]));
  // From 65 the general guidance adds balance to strength, so ankles and calves come near the front.
  const base: readonly SlotId[] = (a.age ?? 0) >= 65 ? ['calves', ...ORDER] : ORDER;
  const order = [...new Set([...focusSlots, ...base])];
  const resting = rest ? order.filter(loadsSlot) : [];
  const count = MINUTE_CHOICES.find((choice) => choice.minutes === (a.minutes ?? 30))?.moves ?? 5;
  const moves = order.filter((slot) => !resting.includes(slot)).flatMap((slot): PlanMove[] => {
    const found = pickFor(slot, a.swaps[slot] ?? 0);
    if (!found) return [];
    const { pick, swapCount } = found;
    const sore = loadsSlot(slot);
    const tool = toolFor(pick) ?? 'none';
    const isFocus = focusSlots.includes(slot);
    const setCount = (start === 'new' ? 2 : 3) + (start !== 'new' && isFocus && !sore && focusSlots.length < 3 && (a.minutes ?? 30) > 20 ? 1 : 0);
    const sides = !!movementById[pick.pose].perSide, full = sides ? 8 : 10;
    const sets = Array.from({ length: setCount }, (_, i): PlanSet => pick.seconds ?? (i === setCount - 1 && setCount > 2 ? full - 2 : full));
    const care = sore ? `Kept small and slow for your ${soreWords(a.areas.filter((area) => area === 'other' || SLOTS[slot].loads.includes(area)))}. Stop if it hurts.` : null;
    const help = [...hard(pick), ...(limitOf(limits, 'stand') ? (['stand'] as const) : [])].map((need) => HELP[need]).filter((words, i, all) => all.indexOf(words) === i).join(' ') || null;
    return [{ slot, part: SLOTS[slot].plain, name: pick.name, pose: pick.pose, tool, cues: pick.cues, feel: pick.feel, sets: a.edits[pick.name] ?? sets, unit: pick.seconds ? 'seconds' : 'times', sides, focus: isFocus, care, help, fit: tool === 'chair' ? seatWords(a.heightCm, a.unit) : null, swapCount }];
  }).slice(0, count);
  return { moves, resting, order };
}

/** The crease behind the knee sits at about a quarter of a person's height, and a seat there is a fair place to begin. */
export function seatWords(heightCm: number | null, unit: Unit): string | null {
  if (heightCm === null) return null;
  const seat = heightCm * 0.25;
  return `For your height, start with a seat about ${unit === 'kg' ? `${Math.round(seat)} cm` : `${Math.round(seat / 2.54)} inches`} high. A higher one is easier.`;
}

/** What makes a movement someone can do with help possible in this plan. */
const HELP: Readonly<Record<Need, string>> = {
  floor: 'Have a sturdy chair beside you, or someone with you, to get down and up.', kneel: 'Put a folded towel or cushion under your knees.', lie: 'Put a pillow under your head, and roll to your side to get up.',
  overhead: 'Go only as high as feels easy.', bend: 'Keep a chair in front of you to hold on to.', grip: 'Use the lightest one, and put it down whenever you like.',
  stand: 'Sit down between sets.', balance: 'Keep one hand on a wall or a sturdy chair.',
};

const DOCTOR_SAID: Readonly<Record<LimitId, string>> = {
  floor: 'getting down to the floor', kneel: 'kneeling', lie: 'lying down', overhead: 'reaching overhead', bend: 'bending forward', grip: 'gripping', stand: 'standing for long', balance: 'balancing on one leg',
};
const SAID: Readonly<Record<Need, Readonly<Record<'cannot' | 'rather', string>>>> = {
  floor: { cannot: 'You can’t get down to the floor', rather: 'You’d rather not get down to the floor' }, kneel: { cannot: 'You can’t kneel', rather: 'You’d rather not kneel' }, lie: { cannot: 'You can’t lie down for this', rather: 'You’d rather not lie down' },
  overhead: { cannot: 'You can’t reach overhead', rather: 'You’d rather not reach overhead' }, bend: { cannot: 'You can’t bend forward', rather: 'You’d rather not bend forward' },
  grip: { cannot: 'You can’t grip a weight', rather: 'You’d rather not grip a weight' }, stand: { cannot: 'You can’t stand for long', rather: 'You’d rather not stand for long' }, balance: { cannot: 'You can’t balance on one leg', rather: 'You’d rather not balance on one leg' },
};

const optionNamed = (slot: SlotId, name: string) => SLOTS[slot].options.find((option) => option.name === name);

/** What the plan would have held without the limits, set against what it holds with them. Nothing is claimed that did not change. */
function changesIn(a: Answers, place: Place, now: Draft): Change[] {
  const limits = allLimits(a), byDoctor = doctorLimits(a);
  if (!Object.keys(limits).length) return [];
  const before = draft({ ...a, limits: {}, doctor: null, swaps: {} }, place);
  const after = draft({ ...a, swaps: {} }, place);
  return before.moves.flatMap((was): Change[] => {
    const option = optionNamed(was.slot, was.name);
    const same = after.moves.find((move) => move.slot === was.slot);
    if (same?.name === was.name) return [];
    const need = option?.needs?.find((item) => avoids(limits, item)) ?? option?.needs?.find((item) => limitOf(limits, item));
    if (!need) return [];
    const level = limitOf(limits, need);
    const said = byDoctor.includes(need) ? `Your doctor said to avoid ${DOCTOR_SAID[need]}` : SAID[need][level === 'rather' ? 'rather' : 'cannot'];
    const shown = now.moves.find((move) => move.slot === was.slot) ?? null;
    const why = level === 'help' ? `${NEED_HELP[need]}, so an easier one comes first.` : `${said}, so ${shown ? 'this takes its place' : 'we left it out'}.`;
    return [{ slot: was.slot, from: was.name, fromPose: was.pose, to: shown?.name ?? null, toPose: shown?.pose ?? null, why }];
  });
}
const NEED_HELP: Readonly<Record<Need, string>> = {
  floor: 'Getting down to the floor takes some help', kneel: 'Kneeling takes some help', lie: 'Lying down takes some help', overhead: 'Reaching overhead takes some help', bend: 'Bending takes some help',
  grip: 'Gripping takes some help', stand: 'Standing for long takes some help', balance: 'Balancing takes some help',
};

/** The gentler or different version someone with this limit gets, for showing it beside the question. */
export function insteadOf(a: Answers, need: Need): Change | null {
  const only = { ...a, limits: { [need]: a.limits[need] ?? 'cannot' }, areas: [], worsening: null, doctor: null, swaps: {}, minutes: 45 as const };
  const place = a.places[0] ?? 'home';
  return changesIn(only, place, draft(only, place))[0] ?? null;
}

export function buildPlan(a: Answers, place: Place = a.places[0] ?? 'home'): Plan {
  const now = draft(a, place);
  const { moves, resting } = now;
  const wanted = a.minutes ?? 30;
  // Time follows the sets: about two minutes for each with its rest (a little longer while the moves are new), and one to set up.
  const takes = moves.reduce((sum, move) => sum + 1 + move.sets.length * (a.start === 'new' || !a.start ? 2.2 : 1.6), 0);
  const minutes = Math.abs(takes - wanted) < 6 ? wanted : Math.round(takes / 5) * 5;
  return { title: 'Your first workout', place, minutes, moves, resting, changes: changesIn(a, place, now), because: reasons(a, place, moves, resting, minutes) };
}

const PLACE_SAID: Readonly<Record<Place, string>> = { home: 'At home', gym: 'At the gym', outdoors: 'Outdoors' };
const TOOL_WORD: Readonly<Record<Exclude<Tool, 'none'>, string>> = { chair: 'chair', step: 'step', bench: 'bench', dumbbells: 'dumbbells', kettlebell: 'kettlebell' };
export const listed = (words: readonly string[]) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0] ?? '');

/** What the equipment does in these very moves, and why any of it is left out. */
function kitWords(a: Answers, place: Place, moves: readonly PlanMove[]): string {
  const used = [...new Set(moves.map((move) => move.tool))].filter((tool): tool is Exclude<Tool, 'none'> => tool !== 'none');
  const later = a.gear[place].filter((id) => GEAR[id].later);
  const wait = later.length ? ` Your ${listed(later.slice(0, 2).map((id) => GEAR[id].word))} can come in after your first workouts.` : '';
  if (!used.length) return `Just you, nothing to buy.${wait}`;
  return `Uses ${place === 'gym' ? 'the' : 'your'} ${listed(used.map((tool) => TOOL_WORD[tool]))}${moves.some((move) => move.tool === 'none') ? ', and just you for the rest' : ''}.${wait}`;
}

function reasons(a: Answers, place: Place, moves: readonly PlanMove[], resting: readonly SlotId[], minutes: number): Because[] {
  const out: Because[] = [];
  const first = moves[0];
  if (a.goals.length && first) {
    const chosen = GOALS.filter((g) => a.goals.includes(g.id)).map((g, i) => (i ? g.title.charAt(0).toLowerCase() + g.title.slice(1) : g.title));
    const leads = moves.filter((move) => move.focus).slice(0, 3);
    out.push({ id: 'goal', said: listed(chosen), so: !leads.length ? `Their moves are resting for now, so ${first.name.toLowerCase()} goes first.` : `${leads[0].name}${leads.length > 1 ? ` and ${leads.slice(1).map((move) => move.name.toLowerCase()).join(' and ')}` : ''} ${leads.length > 1 ? 'come' : 'comes'} first, while you’re fresh.` });
  }
  const phrase = soreWords(a.areas);
  if (resting.length) out.push({ id: 'care', said: `Your ${phrase}`, so: 'Moves that load it are resting until you’ve had it checked.' });
  else if (phrase) out.push({ id: 'care', said: `Your ${phrase}`, so: moves.some((m) => m.care) ? 'The gentlest version of those moves, kept small and slow.' : 'Nothing here loads it directly.' });
  if (!moves.length) return out;
  const start = a.start ?? 'new';
  out.push({ id: 'start', said: STARTS.find((s) => s.id === start)?.title ?? 'New to it', so: start === 'new' ? 'Two sets of most moves, so you finish with some left.' : start === 'returning' ? 'Three sets of most moves, easing back in.' : 'Three sets or more, and the fuller version of each move.' });
  out.push({ id: 'kit', said: PLACE_SAID[place], so: kitWords(a, place, moves) });
  if ((a.age ?? 0) >= 65 && moves.some((move) => move.slot === 'calves')) out.push({ id: 'age', said: `You’re ${a.age}`, so: 'Calf raises are in every time. They help with balance.' });
  const wanted = a.minutes ?? 30;
  out.push({ id: 'time', said: `${wanted} minutes`, so: minutes >= wanted ? `${moves.length} ${moves.length === 1 ? 'move fits' : 'moves fit'}, with time to rest.` : `These ${moves.length} take about ${minutes}, so rest as long as you like.` });
  return out;
}

/* ---------------- small helpers ---------------- */

export const LB = 2.2046226;
/** "3 sets of 10", "3 sets: 10, 10 and 8", "2 sets of 30 seconds each side". */
export function setsLabel({ sets, unit, sides }: Pick<PlanMove, 'sets' | 'unit' | 'sides'>): string {
  const n = `${sets.length} ${sets.length === 1 ? 'set' : 'sets'}`, last = sets[sets.length - 1], what = `${unit === 'seconds' ? ' seconds' : ''}${sides ? ' each side' : ''}`;
  return sets.every((count) => count === last) ? `${n} of ${last}${what}` : `${n}: ${listed(sets.map(String))}${what}`;
}
export function loadLabel(tool: Tool): string {
  return tool === 'dumbbells' || tool === 'kettlebell' ? 'You’ll find your weight in the first workout' : 'Your own body weight';
}

/** Days between two weekdays, the short way round. */
const between = (x: DayKey, y: DayKey) => { const d = Math.abs(DAY_KEYS.indexOf(x) - DAY_KEYS.indexOf(y)); return Math.min(d, 7 - d); };
const nearest = (day: DayKey, others: readonly DayKey[]) => Math.min(7, ...others.filter((other) => other !== day).map((other) => between(day, other)));

/** One more training day, as far from the chosen ones as the week allows. The chosen ones stay. */
export function addDay(days: readonly DayKey[]): DayKey[] {
  const free = DAY_KEYS.filter((day) => !days.includes(day));
  const best = free.reduce<DayKey | null>((pick, day) => (pick === null || nearest(day, days) > nearest(pick, days) ? day : pick), null);
  return DAY_KEYS.filter((day) => days.includes(day) || day === best);
}

/** One training day fewer: the one closest to another goes first. */
export function dropDay(days: readonly DayKey[]): DayKey[] {
  const crowded = days.reduce<DayKey | null>((pick, day) => (pick === null || nearest(day, days) <= nearest(pick, days) ? day : pick), null);
  return days.filter((day) => day !== crowded);
}

/** `count` days spread over the week, keeping the chosen ones where it can. */
export function spreadDays(days: readonly DayKey[], count: number): DayKey[] {
  let out = [...days];
  while (out.length < count) out = addDay(out);
  while (out.length > count) out = dropDay(out);
  return out;
}

export function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}

/** Any number of reasons; "Not sure yet" stands alone. */
export function toggleGoal(list: readonly Goal[], item: Goal): Goal[] {
  if (item === 'unsure') return list.includes('unsure') ? [] : ['unsure'];
  return toggle(list.filter((goal) => goal !== 'unsure'), item);
}

export function timeLabel(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24, minute = minutes % 60;
  return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}
export function heightLabel(cm: number, unit: Unit): string {
  if (unit === 'kg') return `${Math.round(cm)} cm`;
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
}
export const weightIn = (kg: number, unit: Unit) => Math.round(unit === 'kg' ? kg : kg * LB);
export const weightKgOf = (value: number, unit: Unit) => (unit === 'kg' ? value : value / LB);
