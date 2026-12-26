// Easy to see (ON7): the answers, the steps and the pure rules that turn answers into a first plan. Safety wording
// and the "new, severe or getting worse" check follow features/onboarding. Fictional and local: nothing is sent.
import { DAY_KEYS, type DayKey } from '../shared/controls/model';
import { AREAS, areasPhrase, type InjuryArea } from '../onboarding/model';
import type { LightId, PageTone, SizeStep } from './tokens';

export type StepId = 'hello' | 'light' | 'goal' | 'start' | 'week' | 'kit' | 'care' | 'you' | 'plan' | 'ready';
export const STEPS: readonly { id: StepId; label: string; tone: PageTone }[] = [
  { id: 'hello', label: 'Word size', tone: 'sun' },
  { id: 'light', label: 'Light', tone: 'cream' },
  { id: 'goal', label: 'Your reason', tone: 'peach' },
  { id: 'start', label: 'Starting point', tone: 'mint' },
  { id: 'week', label: 'Your week', tone: 'butter' },
  { id: 'kit', label: 'Place and kit', tone: 'sage' },
  { id: 'care', label: 'Go gently', tone: 'blush' },
  { id: 'you', label: 'About you', tone: 'sky' },
  { id: 'plan', label: 'Your plan', tone: 'cream' },
  { id: 'ready', label: 'Ready', tone: 'sun' },
];
export const STEP_IDS: readonly StepId[] = STEPS.map((step) => step.id);

export type Goal = 'steady' | 'carry' | 'play' | 'ease' | 'strong' | 'unsure';
export type Start = 'new' | 'returning' | 'regular';
export type Place = 'home' | 'gym' | 'both';
export type Kit = 'chair' | 'dumbbells' | 'kettlebell' | 'bands' | 'machines';
export type Minutes = 20 | 30 | 45;
export type Unit = 'kg' | 'lb';

export type Answers = Readonly<{
  size: SizeStep;
  light: LightId;
  /** Pictures move, or hold still. */
  moving: boolean;
  goals: readonly Goal[];
  start: Start | null;
  days: readonly DayKey[];
  minutes: Minutes;
  place: Place | null;
  kit: readonly Kit[];
  areas: readonly InjuryArea[];
  /** "Nothing right now" is an answer, not a skip. */
  careNone: boolean;
  worsening: 'no' | 'yes' | 'unsure' | null;
  name: string;
  unit: Unit;
  bodyKg: number | null;
  /** Slot → chosen alternative, from "Swap" on the plan. */
  swaps: Readonly<Partial<Record<SlotId, number>>>;
  /** Move name → its sets after someone changed them on the plan. */
  edits: Readonly<Record<string, readonly PlanSet[]>>;
  reminder: 'morning' | 'evening' | 'none' | null;
}>;

export const INITIAL: Answers = {
  size: 1, light: 'sunny', moving: true, goals: [], start: null, days: ['mon', 'thu'], minutes: 20, place: null, kit: ['chair'],
  areas: [], careNone: false, worsening: null, name: '', unit: 'kg', bodyKg: null, swaps: {}, edits: {}, reminder: null,
};

/** Answers a reviewer sees when a later screen is opened directly. */
export const SAMPLE: Answers = {
  ...INITIAL, goals: ['steady'], start: 'new', days: ['mon', 'wed', 'fri'], minutes: 30, place: 'home', kit: ['chair', 'dumbbells'],
  areas: ['knee'], worsening: 'no',
};

export const GOALS: readonly { id: Goal; title: string; echo: string }[] = [
  { id: 'steady', title: 'Steady on stairs', echo: 'steady on the stairs' },
  { id: 'carry', title: 'Carry it all', echo: 'able to carry it all in one go' },
  { id: 'play', title: 'Join in and play', echo: 'ready to join in and play' },
  { id: 'ease', title: 'Move with less pain', echo: 'moving with less pain in the way' },
  { id: 'strong', title: 'Get properly strong', echo: 'properly strong' },
  { id: 'unsure', title: 'Not sure yet', echo: 'a bit stronger every week' },
];
export const MAX_GOALS = 2;

export const STARTS: readonly { id: Start; title: string; detail: string }[] = [
  { id: 'new', title: 'New to this', detail: 'Two short sets, and we show you every move.' },
  { id: 'returning', title: 'Done some before', detail: 'We start lighter than you remember.' },
  { id: 'regular', title: 'Most weeks', detail: 'Three sets, and a little more weight.' },
];

export const MINUTE_CHOICES: readonly { minutes: Minutes; moves: number }[] = [{ minutes: 20, moves: 4 }, { minutes: 30, moves: 5 }, { minutes: 45, moves: 6 }];

export const KIT: readonly { id: Kit; label: string }[] = [
  { id: 'chair', label: 'Chair' },
  { id: 'dumbbells', label: 'Dumbbells' },
  { id: 'bands', label: 'Band' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'machines', label: 'Machines' },
];

export { AREAS, areasPhrase, DAY_KEYS };
export type { DayKey, InjuryArea };

/* ---------------- the first plan ---------------- */

export type SlotId = 'legs' | 'hinge' | 'push' | 'pull' | 'calves' | 'carry';
/** Which moving picture shows the move. Every id has its own clip in figure/clips. */
export type ClipId = 'sit-to-stand' | 'squat' | 'hinge' | 'wall-push' | 'floor-press' | 'row' | 'band-row' | 'heel-raise' | 'march' | 'carry';

type Tool = 'none' | 'dumbbells' | 'kettlebell' | 'bands' | 'machines';
type Option = { name: string; clip: ClipId; tool: Tool; cues: readonly [string, string]; feel: string; timed?: string };

/** Each part of the workout, with gentler and loaded options. The first option that suits the kit and cares is used. */
export const SLOTS: Readonly<Record<SlotId, { plain: string; loads: readonly InjuryArea[]; options: readonly Option[] }>> = {
  legs: { plain: 'Legs', loads: ['knee', 'hip'], options: [
    { name: 'Goblet squat', clip: 'squat', tool: 'dumbbells', cues: ['Hold the weight close to your chest.', 'Sit down between your feet, then stand tall.'], feel: 'Front of your thighs' },
    { name: 'Sit to stand', clip: 'sit-to-stand', tool: 'none', cues: ['Feet flat, a little behind your knees.', 'Lean forward, then stand up tall.'], feel: 'Thighs and seat' },
  ] },
  hinge: { plain: 'Back of the legs', loads: ['lower-back', 'hip'], options: [
    { name: 'Dumbbell deadlift', clip: 'hinge', tool: 'dumbbells', cues: ['Push your hips back, as if closing a door.', 'Keep the weights close to your legs.'], feel: 'Back of your thighs' },
    { name: 'Hip hinge, no weight', clip: 'hinge', tool: 'none', cues: ['Hands on hips. Push your hips back.', 'Stop when you feel a gentle stretch, then stand.'], feel: 'Back of your thighs' },
  ] },
  push: { plain: 'Pushing', loads: ['shoulder', 'elbow-wrist', 'neck'], options: [
    { name: 'Floor press', clip: 'floor-press', tool: 'dumbbells', cues: ['Lie down, knees bent, elbows on the floor.', 'Press up, then lower slowly.'], feel: 'Chest and arms' },
    { name: 'Wall push', clip: 'wall-push', tool: 'none', cues: ['Hands on the wall at chest height.', 'Bend your elbows, then push the wall away.'], feel: 'Chest and arms' },
  ] },
  pull: { plain: 'Pulling', loads: ['shoulder', 'upper-back', 'elbow-wrist'], options: [
    { name: 'One-arm row', clip: 'row', tool: 'dumbbells', cues: ['One hand on the chair, back long.', 'Pull your elbow up past your ribs.'], feel: 'Between your shoulder blades' },
    { name: 'Band row', clip: 'band-row', tool: 'bands', cues: ['Fix the band somewhere solid at chest height.', 'Pull your elbows back, slow on the way out.'], feel: 'Between your shoulder blades' },
    { name: 'Elbow squeeze', clip: 'band-row', tool: 'none', cues: ['Stand tall with your arms out in front.', 'Pull both elbows back and hold for two breaths.'], feel: 'Between your shoulder blades' },
  ] },
  calves: { plain: 'Ankles and balance', loads: ['ankle-foot'], options: [
    { name: 'Heel raise', clip: 'heel-raise', tool: 'none', cues: ['One hand on the chair or a wall.', 'Rise onto your toes, then lower slowly.'], feel: 'Your calves' },
  ] },
  carry: { plain: 'Walking tall', loads: [], options: [
    { name: 'Suitcase walk', clip: 'carry', tool: 'dumbbells', cues: ['One weight at your side, like a suitcase.', 'Walk slowly without leaning.'], feel: 'Your sides and grip', timed: '30 steps' },
    { name: 'Slow march', clip: 'march', tool: 'none', cues: ['Hold the chair if you want to.', 'Lift one knee, pause, then the other.'], feel: 'Hips and middle', timed: '20 steps' },
  ] },
};

const ORDER: readonly SlotId[] = ['legs', 'push', 'hinge', 'pull', 'calves', 'carry'];
/** The part each reason puts first. */
const FOCUS: Readonly<Record<Goal, SlotId>> = { steady: 'calves', carry: 'carry', play: 'legs', ease: 'hinge', strong: 'legs', unsure: 'legs' };

export type PlanSet = Readonly<{ reps: string; kg: number | null }>;
export type PlanMove = Readonly<{ slot: SlotId; part: string; name: string; clip: ClipId; tool: Tool; cues: readonly [string, string]; feel: string; sets: readonly PlanSet[]; focus: boolean; care: string | null; swapCount: number }>;
export type Because = Readonly<{ id: 'goal' | 'start' | 'care' | 'kit' | 'time'; said: string; so: string }>;
export type Plan = Readonly<{ title: string; minutes: Minutes; moves: readonly PlanMove[]; resting: readonly SlotId[]; because: readonly Because[] }>;

const START_KG: Readonly<Record<Start, readonly number[]>> = { new: [2, 3], returning: [3, 4, 4], regular: [6, 8, 8] };

function has(a: Answers, tool: Tool): boolean {
  if (tool === 'none') return true;
  if (tool !== 'bands' && (a.place === 'gym' || a.place === 'both')) return true;
  if (tool === 'dumbbells') return a.kit.includes('dumbbells') || a.kit.includes('kettlebell');
  return a.kit.includes(tool);
}

/** New, severe or worsening trouble rests every part that loads the sore area until it has been checked. */
export function needsCheck(a: Answers): boolean {
  return a.areas.length > 0 && (a.worsening === 'yes' || a.worsening === 'unsure');
}

export function buildPlan(a: Answers): Plan {
  const start = a.start ?? 'new';
  const goals = a.goals.length ? a.goals : (['unsure'] as const);
  const focusSlots = goals.map((goal) => FOCUS[goal]);
  const rest = needsCheck(a);
  // "Something else" gives no area to work around, so an unchecked problem there rests everything but walking tall.
  const loadsArea = (slot: SlotId) => SLOTS[slot].loads.some((area) => a.areas.includes(area)) || (a.areas.includes('other') && slot !== 'carry');
  const order = [...new Set([...focusSlots, ...ORDER])];
  const resting = rest ? order.filter(loadsArea) : [];
  const count = MINUTE_CHOICES.find((choice) => choice.minutes === a.minutes)?.moves ?? 4;
  const moves = order.filter((slot) => !resting.includes(slot)).slice(0, count).map((slot): PlanMove => {
    const { options, plain } = SLOTS[slot];
    const usable = options.filter((option) => has(a, option.tool));
    const sore = loadsArea(slot);
    // Sore areas and first-timers' legs begin with the gentlest option; Swap still offers the others.
    const gentle = sore || (start === 'new' && slot === 'legs');
    const ranked = gentle ? [...usable].reverse() : usable;
    const pick = ranked[(a.swaps[slot] ?? 0) % ranked.length];
    const isFocus = focusSlots.includes(slot);
    const setCount = (start === 'new' ? 2 : 3) + (isFocus && !sore && a.minutes > 20 ? 1 : 0);
    const kgs = START_KG[start];
    const sets = Array.from({ length: setCount }, (_, i): PlanSet => ({
      reps: pick.timed ?? String(i === setCount - 1 && setCount > 2 ? 8 : 10),
      kg: pick.tool === 'dumbbells' || pick.tool === 'kettlebell' ? kgs[Math.min(i, kgs.length - 1)] : null,
    }));
    const care = sore ? `Kept small and slow for your ${areasPhrase(SLOTS[slot].loads.filter((area) => a.areas.includes(area))) || 'sore area'}. Stop if it hurts.` : null;
    return { slot, part: plain, name: pick.name, clip: pick.clip, tool: pick.tool, cues: pick.cues, feel: pick.feel, sets: a.edits[pick.name] ?? sets, focus: isFocus, care, swapCount: usable.length };
  });
  return { title: a.place === 'gym' ? 'Your first gym workout' : 'Your first workout', minutes: a.minutes, moves, resting, because: reasons(a, moves, resting) };
}

function reasons(a: Answers, moves: readonly PlanMove[], resting: readonly SlotId[]): Because[] {
  const out: Because[] = [];
  const first = moves[0];
  const goal = GOALS.find((g) => g.id === a.goals[0]);
  if (goal && first) out.push({ id: 'goal', said: goal.title, so: `${first.name} comes first${first.sets.length > moves[moves.length - 1].sets.length ? ' and gets an extra set' : ''}.` });
  const phrase = areasPhrase(a.areas);
  if (resting.length) out.push({ id: 'care', said: `Your ${phrase === 'other area' ? 'sore area' : phrase}`, so: `Moves that load it are resting until you’ve had it checked.` });
  else if (phrase) out.push({ id: 'care', said: `Your ${phrase === 'other area' ? 'sore area' : phrase}`, so: moves.some((m) => m.care) ? 'The gentlest version of those moves, kept small and slow.' : 'Nothing here loads it directly.' });
  const start = a.start ?? 'new';
  out.push({ id: 'start', said: STARTS.find((s) => s.id === start)?.title ?? 'New to this', so: start === 'new' ? 'Two sets for most moves, so you finish with some left.' : start === 'returning' ? 'Three sets, lighter than you remember.' : 'Three sets with a little more weight.' });
  const loaded = moves.some((m) => m.sets.some((set) => set.kg !== null));
  out.push({ id: 'kit', said: a.place === 'gym' ? 'At the gym' : a.place === 'both' ? 'Home and gym' : 'At home', so: loaded ? 'Light weights where they help, bodyweight for the rest.' : 'All bodyweight. No kit to buy.' });
  out.push({ id: 'time', said: `${a.minutes} minutes`, so: `${moves.length} moves fit, with time to rest.` });
  return out;
}

const LB = 2.2046226;
export function loadLabel(kg: number | null, unit: Unit): string {
  if (kg === null) return 'Bodyweight';
  return unit === 'kg' ? `${kg} kg` : `${Math.max(2, Math.round((kg * LB) / 2.5) * 2.5)} lb`;
}

/** Spreads a number of training days so there is a rest day between them where the week allows. */
export function spreadDays(count: number): DayKey[] {
  const patterns: Record<number, readonly DayKey[]> = {
    1: ['mon'], 2: ['mon', 'thu'], 3: ['mon', 'wed', 'fri'], 4: ['mon', 'tue', 'thu', 'sat'], 5: ['mon', 'tue', 'wed', 'fri', 'sat'],
  };
  return [...(patterns[Math.min(5, Math.max(1, count))])];
}

export function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}

/** Up to two reasons; "Not sure yet" stands alone, and a third choice replaces the oldest. */
export function toggleGoal(list: readonly Goal[], item: Goal): Goal[] {
  if (item === 'unsure') return list.includes('unsure') ? [] : ['unsure'];
  const rest = list.filter((goal) => goal !== 'unsure');
  if (rest.includes(item)) return rest.filter((goal) => goal !== item);
  return [...rest, item].slice(-MAX_GOALS);
}
