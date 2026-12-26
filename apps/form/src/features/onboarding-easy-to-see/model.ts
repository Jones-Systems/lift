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

export const GOALS: readonly { id: Goal; title: string }[] = [
  { id: 'steady', title: 'Steady on stairs' },
  { id: 'carry', title: 'Carry the shopping' },
  { id: 'play', title: 'Keep up and join in' },
  { id: 'ease', title: 'Move with less pain' },
  { id: 'strong', title: 'Get stronger' },
  { id: 'unsure', title: 'Not sure yet' },
];
export const MAX_GOALS = 2;

export const STARTS: readonly { id: Start; title: string; detail: string }[] = [
  { id: 'new', title: 'New to this', detail: 'Fewer sets, and we show you every move.' },
  { id: 'returning', title: 'Done some before', detail: 'An easier start than you may remember.' },
  { id: 'regular', title: 'Most weeks', detail: 'More sets, and more weight if you have it.' },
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
/** `adds` are the areas this version loads on top of the ones every version of the slot loads. `or` is a second tool that does as well. */
type Option = { name: string; clip: ClipId; tool: Tool; or?: Tool; chair?: true; adds?: readonly InjuryArea[]; cues: readonly [string, string]; feel: string; timed?: string };
const HELD: readonly InjuryArea[] = ['shoulder', 'upper-back', 'elbow-wrist'];

/** Each part of the workout, from its most loaded version to its gentlest. `loads` are the areas no version of it spares. */
export const SLOTS: Readonly<Record<SlotId, { plain: string; loads: readonly InjuryArea[]; options: readonly Option[] }>> = {
  legs: { plain: 'Legs', loads: ['knee', 'hip', 'ankle-foot'], options: [
    { name: 'Goblet squat', clip: 'squat', tool: 'dumbbells', or: 'kettlebell', adds: [...HELD, 'lower-back'], cues: ['Hold the weight close to your chest.', 'Sit down between your feet, then stand tall.'], feel: 'Front of your thighs' },
    { name: 'Small squat', clip: 'squat', tool: 'none', cues: ['Feet a little wider than your hips.', 'Sit down as far as feels easy, then stand tall.'], feel: 'Front of your thighs' },
    { name: 'Sit to stand', clip: 'sit-to-stand', tool: 'none', chair: true, cues: ['Feet flat, a little behind your knees.', 'Lean forward, then stand up tall.'], feel: 'Thighs and seat' },
  ] },
  hinge: { plain: 'Back of the legs', loads: ['lower-back', 'hip'], options: [
    { name: 'Kettlebell deadlift', clip: 'hinge', tool: 'kettlebell', adds: HELD, cues: ['Stand over the kettlebell. Push your hips back.', 'Hold it with both hands and stand up tall.'], feel: 'Back of your thighs' },
    { name: 'Dumbbell deadlift', clip: 'hinge', tool: 'dumbbells', adds: HELD, cues: ['Push your hips back, as if closing a door.', 'Keep the weights close to your legs.'], feel: 'Back of your thighs' },
    { name: 'Hip hinge', clip: 'hinge', tool: 'none', cues: ['Hands on hips. Push your hips back.', 'Stop when you feel a gentle stretch, then stand.'], feel: 'Back of your thighs' },
  ] },
  push: { plain: 'Pushing', loads: ['shoulder', 'elbow-wrist', 'neck'], options: [
    { name: 'Floor press', clip: 'floor-press', tool: 'dumbbells', cues: ['Lie down, knees bent, elbows on the floor.', 'Press up, then lower slowly.'], feel: 'Chest and arms' },
    { name: 'Wall push', clip: 'wall-push', tool: 'none', cues: ['Hands on the wall at chest height.', 'Bend your elbows, then push the wall away.'], feel: 'Chest and arms' },
  ] },
  pull: { plain: 'Pulling', loads: ['shoulder', 'upper-back', 'elbow-wrist', 'neck'], options: [
    { name: 'Cable row', clip: 'band-row', tool: 'machines', cues: ['Set the handle at chest height and step back.', 'Pull your elbows back, slow on the way out.'], feel: 'Between your shoulder blades' },
    { name: 'Band row', clip: 'band-row', tool: 'bands', cues: ['Fix the band somewhere solid at chest height.', 'Pull your elbows back, slow on the way out.'], feel: 'Between your shoulder blades' },
    { name: 'One-arm row', clip: 'row', tool: 'dumbbells', or: 'kettlebell', chair: true, adds: ['lower-back'], cues: ['One hand on the chair, back long.', 'Pull your elbow up past your ribs.'], feel: 'Between your shoulder blades' },
    { name: 'Elbow squeeze', clip: 'band-row', tool: 'none', cues: ['Stand tall with your arms out in front.', 'Pull both elbows back and hold for two breaths.'], feel: 'Between your shoulder blades' },
  ] },
  calves: { plain: 'Ankles and balance', loads: ['ankle-foot'], options: [
    { name: 'Heel raise', clip: 'heel-raise', tool: 'none', cues: ['One hand on the chair or a wall.', 'Rise onto your toes, then lower slowly.'], feel: 'Your calves' },
  ] },
  carry: { plain: 'Carrying and marching', loads: ['hip', 'knee', 'ankle-foot'], options: [
    { name: 'Suitcase walk', clip: 'carry', tool: 'dumbbells', or: 'kettlebell', adds: [...HELD, 'lower-back', 'neck'], cues: ['One weight at your side, like a suitcase.', 'Walk slowly without leaning.'], feel: 'Your sides and grip', timed: '30 steps' },
    { name: 'Slow march', clip: 'march', tool: 'none', cues: ['Hold a chair or the wall if you want to.', 'Lift one knee, pause, then the other.'], feel: 'Hips and middle', timed: '20 steps' },
  ] },
};

const ORDER: readonly SlotId[] = ['legs', 'push', 'hinge', 'pull', 'calves', 'carry'];
/** The part each reason puts first. "Get stronger" looks for one that uses a weight; see `weighted`. */
const FOCUS: Readonly<Record<Goal, SlotId>> = { steady: 'calves', carry: 'carry', play: 'legs', ease: 'hinge', strong: 'legs', unsure: 'legs' };

export type PlanSet = Readonly<{ reps: string; kg: number | null }>;
export type PlanMove = Readonly<{ slot: SlotId; part: string; name: string; clip: ClipId; tool: Tool; chair: boolean; cues: readonly [string, string]; feel: string; sets: readonly PlanSet[]; focus: boolean; care: string | null; swapCount: number }>;
export type Because = Readonly<{ id: 'goal' | 'start' | 'care' | 'kit' | 'time'; said: string; so: string }>;
/** `minutes` follows the moves that are left; with none left there is nothing to start until the sore area has been checked. */
export type Plan = Readonly<{ title: string; minutes: number; moves: readonly PlanMove[]; resting: readonly SlotId[]; because: readonly Because[] }>;

const START_KG: Readonly<Record<'dumbbells' | 'kettlebell' | 'machines', Readonly<Record<Start, readonly number[]>>>> = {
  dumbbells: { new: [2, 3], returning: [3, 4, 4], regular: [6, 8, 8] },
  kettlebell: { new: [4], returning: [6], regular: [8] },
  machines: { new: [5, 5], returning: [10, 10, 15], regular: [15, 20, 20] },
};

/** What an option would be done with here, or null when the kit for it isn't within reach. */
function toolFor(a: Answers, option: Option): Tool | null {
  if (option.chair && !a.kit.includes('chair')) return null;
  const near = (tool: Tool) => tool === 'none' || a.kit.includes(tool);
  return near(option.tool) ? option.tool : option.or && near(option.or) ? option.or : null;
}

/** "your knee and hip". "Something else" has no name of its own, so it is always called a sore area. */
export function soreWords(areas: readonly InjuryArea[]): string {
  if (!areas.includes('other')) return areasPhrase(areas);
  return areas.length > 1 ? 'sore areas' : 'sore area';
}

/** New, severe or worsening trouble rests every part that loads the sore area until it has been checked. */
export function needsCheck(a: Answers): boolean {
  return a.areas.length > 0 && (a.worsening === 'yes' || a.worsening === 'unsure');
}

export function buildPlan(a: Answers): Plan {
  const start = a.start ?? 'new';
  const goals = a.goals.length ? a.goals : (['unsure'] as const);
  const rest = needsCheck(a);
  // "Something else" gives no area to work around, so an unchecked problem there rests everything.
  const other = a.areas.includes('other');
  const loadsSlot = (slot: SlotId) => other || SLOTS[slot].loads.some((area) => a.areas.includes(area));
  const adds = (option: Option) => !!option.adds?.some((area) => a.areas.includes(area));
  /** The version a slot opens with, or the one Swap has reached. */
  const pickFor = (slot: SlotId, swap: number) => {
    // A version that loads a sore area is never offered, not even by Swap, while a gentler one exists.
    const usable = SLOTS[slot].options.filter((option) => toolFor(a, option) && !adds(option));
    // Sore areas, less pain as the reason, and first-timers' legs begin with the gentlest version; Swap offers the others.
    const gentle = loadsSlot(slot) || (start === 'new' && (slot === 'legs' || (slot === 'hinge' && a.goals.includes('ease'))));
    const ranked = gentle ? [...usable].reverse() : usable;
    return { pick: ranked[swap % ranked.length], swapCount: usable.length };
  };
  const weighted = (['legs', 'push', 'hinge', 'pull'] as const).find((slot) => {
    const tool = toolFor(a, pickFor(slot, 0).pick);
    return !loadsSlot(slot) && tool !== 'none' && tool !== 'bands';
  });
  const focusSlots = goals.map((goal) => (goal === 'strong' ? weighted ?? FOCUS.strong : FOCUS[goal]));
  const order = [...new Set([...focusSlots, ...ORDER])];
  const resting = rest ? order.filter(loadsSlot) : [];
  const count = MINUTE_CHOICES.find((choice) => choice.minutes === a.minutes)?.moves ?? 4;
  const moves = order.filter((slot) => !resting.includes(slot)).slice(0, count).map((slot): PlanMove => {
    const sore = loadsSlot(slot);
    const { pick, swapCount } = pickFor(slot, a.swaps[slot] ?? 0);
    const tool = toolFor(a, pick) ?? 'none';
    const isFocus = focusSlots.includes(slot);
    const setCount = (start === 'new' ? 2 : 3) + (isFocus && !sore && a.minutes > 20 ? 1 : 0);
    const kgs = tool === 'dumbbells' || tool === 'kettlebell' || tool === 'machines' ? START_KG[tool][start] : null;
    const sets = Array.from({ length: setCount }, (_, i): PlanSet => ({
      reps: pick.timed ?? String(i === setCount - 1 && setCount > 2 ? 8 : 10),
      // At home one weight does every set; a gym has the next one up.
      kg: kgs ? kgs[a.place === 'gym' ? Math.min(i, kgs.length - 1) : 0] : null,
    }));
    const care = sore ? `Kept small and slow for your ${soreWords(a.areas.filter((area) => area === 'other' || SLOTS[slot].loads.includes(area)))}. Stop if it hurts.` : null;
    return { slot, part: SLOTS[slot].plain, name: pick.name, clip: pick.clip, tool, chair: !!pick.chair, cues: pick.cues, feel: pick.feel, sets: a.edits[pick.name] ?? sets, focus: isFocus, care, swapCount };
  });
  // Time follows the sets: about two minutes for each with its rest (a little longer while the moves are new), and one to set up.
  const takes = moves.reduce((sum, move) => sum + 1 + move.sets.length * (start === 'new' ? 2.2 : 1.6), 0);
  const minutes = Math.abs(takes - a.minutes) < 6 ? a.minutes : Math.round(takes / 5) * 5;
  return { title: a.place === 'gym' ? 'Your first gym workout' : 'Your first workout', minutes, moves, resting, because: reasons(a, moves, resting, minutes) };
}

/** Why the move that goes first suits the reason behind it, in plain movement words. */
function suits(a: Answers, move: PlanMove): string {
  if (move.slot === 'calves') return 'It’s the push you use on every step.';
  if (move.slot === 'carry') return move.name === 'Suitcase walk' ? 'It’s carrying practice, one side at a time.' : move.care ? 'It stands in for carrying while you’re sore.' : 'Steady on each leg first, then add a weight.';
  if (move.slot === 'legs') return a.goals.includes('unsure') || !a.goals.length ? 'You use your legs all day.' : 'Getting down and up again is where it starts.';
  if (move.slot === 'hinge') return 'It’s how you bend to pick things up.';
  return 'It’s a simple base to build on.';
}

const TOOL_WORD: Readonly<Record<Exclude<Kit, 'chair'>, string>> = { dumbbells: 'dumbbells', kettlebell: 'kettlebell', bands: 'band', machines: 'machines' };
const listed = (words: readonly string[]) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0]);

/** What the kit does in these very moves, and why any of it is left out. */
function kitWords(a: Answers, moves: readonly PlanMove[]): string {
  const own = a.kit.filter((item): item is Exclude<Kit, 'chair'> => item !== 'chair');
  const used = own.filter((item) => moves.some((move) => move.tool === item));
  if (used.length) return `${a.place === 'gym' ? 'The' : 'Your'} ${listed(used.map((item) => TOOL_WORD[item]))} where ${used.length > 1 || used[0] === 'dumbbells' || used[0] === 'machines' ? 'they help' : 'it helps'}${moves.some((move) => move.tool === 'none') ? ', bodyweight for the rest' : ''}.`;
  if (!own.length) return 'All bodyweight. No kit to buy.';
  return a.areas.length ? `All bodyweight. Your ${listed(own.map((item) => TOOL_WORD[item]))} can wait until nothing is sore.` : `All bodyweight to begin with. Swap brings your ${listed(own.map((item) => TOOL_WORD[item]))} in.`;
}

function reasons(a: Answers, moves: readonly PlanMove[], resting: readonly SlotId[], minutes: number): Because[] {
  const out: Because[] = [];
  const first = moves[0];
  if (a.goals.length && first) {
    const chosen = GOALS.filter((g) => a.goals.includes(g.id)).map((g) => g.title);
    const leads = moves.filter((move) => move.focus);
    out.push({
      id: 'goal', said: chosen.join('” and “'),
      so: !leads.length ? `Its move is resting for now. ${first.name} goes first instead.`
        : leads.length > 1 ? `${leads[0].name} and ${leads[1].name.toLowerCase()} come first.`
        : `${first.name} comes first. ${a.goals.includes('strong') && first.sets.some((set) => set.kg !== null) ? 'It’s a move you can add weight to.' : suits(a, first)}`,
    });
  }
  const phrase = soreWords(a.areas);
  if (resting.length) out.push({ id: 'care', said: `Your ${phrase}`, so: `Moves that load it are resting until you’ve had it checked.` });
  else if (phrase) out.push({ id: 'care', said: `Your ${phrase}`, so: moves.some((m) => m.care) ? 'The gentlest version of those moves, kept small and slow.' : 'Nothing here loads it directly.' });
  if (!moves.length) return out;
  const start = a.start ?? 'new';
  const loaded = moves.some((m) => m.sets.some((set) => set.kg !== null));
  const of = moves.every((move) => move.sets.length === moves[0].sets.length) ? 'each move' : 'most moves';
  out.push({ id: 'start', said: STARTS.find((s) => s.id === start)?.title ?? 'New to this', so: start === 'new' ? `Two sets of ${of}, so you finish with some left.`
    : `Three sets of ${of}${!loaded ? ', all without weights' : start === 'returning' ? ', starting light' : ', starting a little heavier'}.` });
  out.push({ id: 'kit', said: a.place === 'gym' ? 'At the gym' : a.place === 'both' ? 'Home and gym' : 'At home', so: kitWords(a, moves) });
  out.push({ id: 'time', said: `${a.minutes} minutes`, so: minutes >= a.minutes ? `${moves.length} ${moves.length === 1 ? 'move fits' : 'moves fit'}, with time to rest.`
    : resting.length ? `About ${minutes} for now, while the other moves rest.` : `These ${moves.length} moves take about ${minutes}, so rest as long as you like.` });
  return out;
}

const LB = 2.2046226;
export function loadLabel(kg: number | null, unit: Unit): string {
  if (kg === null) return 'Bodyweight';
  return unit === 'kg' ? `${kg} kg` : `${Math.max(2, Math.round((kg * LB) / 2.5) * 2.5)} lb`;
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
