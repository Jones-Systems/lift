// ON6 onboarding: pages, answers and the pure rules that turn answers into a first plan. Nothing here saves,
// sends or starts anything. Safety wording and the areas list follow features/onboarding (the live flow).
import { AREAS, areasPhrase, type InjuryArea } from '../onboarding/model';
import { DAY_KEYS, DAY_NAMES, type DayKey } from '../shared/controls/model';
import type { FigureMovement } from '../shared/illustration';

export { AREAS, areasPhrase, DAY_KEYS, DAY_NAMES };
export type { DayKey, InjuryArea };

export const PAGE_IDS = [
  'welcome', 'goal', 'experience', 'you', 'gear', 'week', 'time', 'careful', 'check', 'pause', 'look', 'plan', 'save', 'first',
] as const;
export type PageId = (typeof PAGE_IDS)[number];

/** The eight counted questions, one stitch each. The check and pause belong to "careful" and add no stitch. */
export const QUESTIONS = ['goal', 'experience', 'you', 'gear', 'week', 'time', 'careful', 'look'] as const satisfies readonly PageId[];
export function questionNumber(page: PageId): number | null {
  if (page === 'check' || page === 'pause') return QUESTIONS.indexOf('careful') + 1;
  const index = (QUESTIONS as readonly PageId[]).indexOf(page);
  return index < 0 ? null : index + 1;
}
export const PAGE_TITLE: Readonly<Record<PageId, string>> = {
  welcome: 'Welcome', goal: 'What you want', experience: 'Experience', you: 'A first weight', gear: 'Place and equipment', week: 'Your week',
  time: 'Time', careful: 'Being careful', check: 'Being careful', pause: 'Being careful', look: 'How it looks', plan: 'Your first plan',
  save: 'Keep your plan', first: 'First workout',
};

export type GoalId = 'stairs' | 'bags' | 'chair' | 'steady' | 'people' | 'stronger';
export type Experience = 'new' | 'returning' | 'regular';
export type Lift = 'kettle' | 'bag' | 'suitcase';
export type Place = 'home' | 'gym' | 'both';
export type Gear = 'dumbbells' | 'kettlebell' | 'bands' | 'barbell' | 'machines' | 'body';
export type Minutes = 20 | 30 | 45;
export type Worsening = 'no' | 'yes' | 'unsure';
export type AgeBand = 'under40' | '40to64' | '65plus';
export type Look = 'standard' | 'easy';

export type Answers = Readonly<{
  /** In the order they were chosen; the first leads the plan. */
  goals: readonly GoalId[];
  experience: Experience | null;
  lift: Lift | null;
  name: string;
  age: AgeBand | null;
  place: Place | null;
  gear: readonly Gear[];
  days: readonly DayKey[];
  minutes: Minutes | null;
  areas: readonly InjuryArea[];
  /** "Nothing right now" was chosen: an answer, not a skip. */
  areasNone: boolean;
  /** null = unanswered. Never collapsed into "no". */
  worsening: Worsening | null;
  look: Look;
  /** Consent to keep the "careful" answer in an account. Off until the person turns it on. */
  keepHealth: boolean;
  /** Movements exchanged on the plan page, by the movement they replace. */
  swaps: Partial<Record<MoveId, string>>;
}>;
/** A change to the answers; the function form reads the newest answers, so two quick taps both count. */
export type Update = (patch: Partial<Answers> | ((answers: Answers) => Partial<Answers>)) => void;

export const START_ANSWERS: Answers = {
  goals: [], experience: null, lift: null, name: '', age: null, place: null, gear: [], days: [], minutes: null,
  areas: [], areasNone: false, worsening: null, look: 'standard', keepHealth: false, swaps: {},
};

/** What a reviewer sees when a later page is opened directly. */
export const SAMPLE_ANSWERS: Answers = {
  ...START_ANSWERS, goals: ['stairs', 'bags'], experience: 'returning', lift: 'bag', place: 'home', gear: ['dumbbells'],
  days: ['mon', 'wed', 'fri'], minutes: 30, areas: ['knee'], worsening: 'no',
};

export const MAX_GOALS = 3;
export const GOALS: readonly { id: GoalId; title: string; echo: string; front: string }[] = [
  { id: 'stairs', title: 'Stairs and hills', echo: 'stairs', front: 'Stairs' },
  { id: 'bags', title: 'Carrying shopping', echo: 'shopping', front: 'Shopping' },
  { id: 'chair', title: 'Getting up easily', echo: 'getting up easily', front: 'Getting up' },
  { id: 'steady', title: 'Feeling steady', echo: 'feeling steady', front: 'Steady' },
  { id: 'people', title: 'Days out with my people', echo: 'days out', front: 'Days out' },
  { id: 'stronger', title: 'Getting stronger', echo: 'getting stronger', front: 'Strong' },
];

export const EXPERIENCES: readonly { id: Experience; title: string; detail: string }[] = [
  { id: 'new', title: 'New to it', detail: 'We’ll teach each movement first.' },
  { id: 'returning', title: 'Some, on and off', detail: 'We’ll start lighter than you remember.' },
  { id: 'regular', title: 'Regular, most weeks', detail: 'We’ll begin with three sets.' },
];

export const LIFTS: readonly { id: Lift; title: string; detail: string; dumbbellKg: number; kettlebellKg: number }[] = [
  { id: 'kettle', title: 'A full kettle', detail: 'from 2\u00a0kg', dumbbellKg: 2, kettlebellKg: 4 },
  { id: 'bag', title: 'A bag of shopping', detail: 'from 4\u00a0kg', dumbbellKg: 4, kettlebellKg: 6 },
  { id: 'suitcase', title: 'A packed suitcase', detail: 'from 8\u00a0kg', dumbbellKg: 8, kettlebellKg: 12 },
];

/** Age sets one thing: how long the first rests are. A product default people can change, not a health rule. */
export const AGES: readonly { id: AgeBand; label: string; restSeconds: number }[] = [
  { id: 'under40', label: 'Under 40', restSeconds: 60 },
  { id: '40to64', label: '40 to 64', restSeconds: 75 },
  { id: '65plus', label: '65 or over', restSeconds: 90 },
];
export const DEFAULT_REST = 75;

export const PLACES: readonly { id: Place; title: string }[] = [
  { id: 'home', title: 'At home' }, { id: 'gym', title: 'At a gym' }, { id: 'both', title: 'A bit of both' },
];
export const GEAR: readonly { id: Gear; label: string; gymOnly?: boolean }[] = [
  { id: 'dumbbells', label: 'Dumbbells' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'bands', label: 'Bands' },
  { id: 'barbell', label: 'Barbell' },
  { id: 'machines', label: 'Machines' },
  { id: 'body', label: 'Just my body' },
];

export const TIMES: readonly { id: Minutes; title: string; detail: string }[] = [
  { id: 20, title: '20', detail: '4 movements' }, { id: 30, title: '30', detail: '5 movements' }, { id: 45, title: '45', detail: '7 movements' },
];

export function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}
export function toggleGoal(list: readonly GoalId[], item: GoalId): readonly GoalId[] {
  return list.includes(item) || list.length < MAX_GOALS ? toggle(list, item) : list;
}
/** "Just my body" clears the weights; choosing a weight clears "Just my body". */
export function toggleGear(list: readonly Gear[], item: Gear): Gear[] {
  if (item === 'body') return list.includes('body') ? [] : ['body'];
  return toggle(list.filter((value) => value !== 'body'), item);
}
export function toggleArea(answers: Answers, area: InjuryArea): Pick<Answers, 'areas' | 'areasNone' | 'worsening'> {
  return { areas: toggle(answers.areas, area), areasNone: false, worsening: null };
}
export function toggleDay(list: readonly DayKey[], day: DayKey): DayKey[] {
  return DAY_KEYS.filter((key) => (key === day ? !list.includes(day) : list.includes(key)));
}

/** Every question can be passed: `needed` says what a plan cannot do without; the rest use a stated default. */
export function pageReady(page: PageId, a: Answers): { ready: true } | { ready: false; reason: string } {
  if (page === 'goal' && !a.goals.length) return { ready: false, reason: 'Tap at least one' };
  if (page === 'experience' && !a.experience) return { ready: false, reason: 'Tap the closest one' };
  if (page === 'gear' && !a.gear.length) return { ready: false, reason: 'Tap what you have' };
  if (page === 'week' && !a.days.length) return { ready: false, reason: 'Tap at least one day' };
  if (page === 'time' && !a.minutes) return { ready: false, reason: 'Tap a length' };
  if (page === 'careful' && !a.areas.length && !a.areasNone) return { ready: false, reason: 'Tap any that fit' };
  if (page === 'check' && !a.worsening) return { ready: false, reason: 'Tap one to continue' };
  return { ready: true };
}
export const SKIPPABLE: ReadonlySet<PageId> = new Set<PageId>(['you', 'careful', 'check', 'save']);

export function nextPage(page: PageId, a: Answers): PageId {
  if (page === 'careful') return a.areas.length ? 'check' : 'look';
  if (page === 'check') return a.worsening === 'yes' || a.worsening === 'unsure' ? 'pause' : 'look';
  const index = PAGE_IDS.indexOf(page);
  if (page === 'pause') return 'look';
  return PAGE_IDS[Math.min(PAGE_IDS.length - 1, index + 1)];
}

/* ---------------- the week ---------------- */

export type DayKind = 'strength' | 'rest';
export function weekAdvice(days: readonly DayKey[]): string {
  if (!days.length) return 'Tap the days that suit you. Two or three is plenty.';
  if (days.length === 1) return 'One day is a real start. Two or more is the general target when you’re ready.';
  if (days.length > 4) return 'That’s a full week. Three leaves more room for everything else, and you can add days later.';
  const pair = backToBack(days);
  if (pair) return `${DAY_NAMES[pair[0]]} and ${DAY_NAMES[pair[1]]} are back to back, so the second will be lighter.`;
  return days.length === 2 ? 'Two days, with rest between. A good start.' : `${days.length === 3 ? 'Three' : 'Four'} days, each with a rest after it.`;
}
export function backToBack(days: readonly DayKey[]): [DayKey, DayKey] | null {
  for (const day of days) {
    const next = DAY_KEYS[(DAY_KEYS.indexOf(day) + 1) % 7];
    if (days.length > 1 && days.includes(next)) return [day, next];
  }
  return null;
}

/* ---------------- the first plan ---------------- */

export type StickerId = GoalId | Lift | Gear | 'step' | 'box' | 'door' | 'towel' | 'counter' | 'book' | 'moon' | 'clock' | 'glasses' | 'hand' | 'home' | 'gym' | 'both';
export type MoveId = 'sit' | 'hinge' | 'push' | 'row' | 'step' | 'carry' | 'balance' | 'calf';
export type PlanSet = Readonly<{ amount: number; unit: 'reps' | 'seconds' | 'steps'; kg: number | null }>;
export type PlanMove = Readonly<{
  id: MoveId;
  name: string;
  /** The everyday thing this movement is for. */
  everyday: string;
  sticker: StickerId;
  /** null when Form has no moving figure for it yet; the row says so instead of showing the wrong one. */
  figure: FigureMovement | null;
  /** What the moving figure shows differently from this version. */
  figureNote: string | null;
  cues: readonly string[];
  sets: readonly PlanSet[];
  why: string;
  /** What changed because of an area to be careful with. */
  softened: string | null;
  swaps: readonly string[];
}>;
export type FirstPlan = Readonly<{
  name: string;
  minutes: Minutes;
  restSeconds: number;
  moves: readonly PlanMove[];
  leftOut: readonly { name: string; reason: string }[];
  /** New, severe or worsening pain: the plan can be read, and starting waits until it has been checked. */
  onHold: boolean;
}>;

type Base = Readonly<{
  id: MoveId; name: string; bodyName: string; everyday: string; sticker: StickerId; figure: FigureMovement | null; figureNote: string | null;
  /** What this movement shares with everyday life, in plain mechanics. */
  link: string;
  goals: readonly GoalId[]; loads: readonly InjuryArea[]; cues: readonly string[]; bodyCues?: readonly string[];
  loaded: boolean; unit: PlanSet['unit']; amount: number; swaps: readonly string[];
}>;

const BASE: readonly Base[] = [
  { id: 'sit', link: 'Every time you get up from a chair, your legs do this.', name: 'Goblet squat to a chair', bodyName: 'Sit to stand', everyday: 'Getting up from chairs', sticker: 'chair', figure: 'squat', figureNote: 'Shown without the chair, so you can see the shape.',
    goals: ['chair', 'stairs', 'people'], loads: ['hip', 'knee', 'ankle-foot', 'lower-back'], loaded: true, unit: 'reps', amount: 10,
    cues: ['Touch the seat lightly, don’t drop.', 'Push the floor away to stand.'], swaps: ['Sit to stand from a higher seat', 'Wall sit'] },
  { id: 'hinge', link: 'It’s how you pick a bag or a box up from the floor.', name: 'Romanian deadlift', bodyName: 'Hip hinge with a broomstick', everyday: 'Picking things up', sticker: 'box', figure: 'hinge', figureNote: null,
    goals: ['bags', 'stronger'], loads: ['lower-back', 'upper-back', 'hip'], loaded: true, unit: 'reps', amount: 10,
    cues: ['Send your hips back, like closing a car door.', 'Keep the weight close to your legs.'], swaps: ['Glute bridge', 'Hip hinge to a wall'] },
  { id: 'push', link: 'It’s the push you use on heavy doors, trolleys and prams.', name: 'Counter push-up', bodyName: 'Counter push-up', everyday: 'Pushing doors and prams', sticker: 'counter', figure: 'push', figureNote: 'Shown on the floor. Your counter makes it easier.',
    goals: ['people', 'stronger'], loads: ['shoulder', 'elbow-wrist', 'neck'], loaded: false, unit: 'reps', amount: 8,
    cues: ['One long line from head to heels.', 'Lower slowly, press the counter away.'], swaps: ['Wall push-up', 'Floor press'] },
  { id: 'row', link: 'It’s the pull and the grip you use to lift, hold and carry.', name: 'Supported row', bodyName: 'Towel row on a closed door', everyday: 'Pulling and holding on', sticker: 'towel', figure: null, figureNote: null,
    goals: ['bags', 'stronger', 'people'], loads: ['shoulder', 'elbow-wrist', 'upper-back', 'neck'], loaded: true, unit: 'reps', amount: 10,
    cues: ['Pull your elbow towards your back pocket.', 'Pause, then lower it slowly.'], swaps: ['Band row', 'Seated row'] },
  { id: 'step', link: 'One leg lifts you while the other moves up, as on every stair.', name: 'Step-up on the bottom stair', bodyName: 'Step-up on the bottom stair', everyday: 'Climbing stairs', sticker: 'stairs', figure: null, figureNote: null,
    goals: ['stairs', 'people'], loads: ['knee', 'hip', 'ankle-foot'], loaded: false, unit: 'reps', amount: 8,
    cues: ['Whole foot on the stair, hand on the rail.', 'Let the top leg do the lifting.'], swaps: ['Sit to stand', 'Marching on the spot'] },
  { id: 'carry', link: 'It’s bringing the shopping in: pick up, stand tall, walk.', name: 'Two-hand carry', bodyName: 'Shopping-bag carry', everyday: 'Bringing the shopping in', sticker: 'bags', figure: null, figureNote: null,
    goals: ['bags', 'steady'], loads: ['shoulder', 'elbow-wrist', 'neck', 'upper-back', 'lower-back', 'ankle-foot'], loaded: true, unit: 'steps', amount: 30,
    cues: ['Same weight in each hand, stand tall.', 'Quiet, even steps.'], swaps: ['Suitcase hold, standing still', 'One-bag carry'] },
  { id: 'balance', link: 'Each step you take has a moment on one foot. This makes it longer.', name: 'One-foot stand at the counter', bodyName: 'One-foot stand at the counter', everyday: 'Feeling steady', sticker: 'steady', figure: null, figureNote: null,
    goals: ['steady', 'stairs'], loads: ['ankle-foot', 'knee', 'hip'], loaded: false, unit: 'seconds', amount: 20,
    cues: ['Fingertips on the counter.', 'Look at something that isn’t moving.'], swaps: ['Heel-to-toe stand', 'Side steps along the counter'] },
  { id: 'calf', link: 'It’s the push off your toes for hills, stairs and top shelves.', name: 'Heel raise at the counter', bodyName: 'Heel raise at the counter', everyday: 'Top shelves and hills', sticker: 'step', figure: null, figureNote: null,
    goals: ['stairs', 'steady'], loads: ['ankle-foot'], loaded: false, unit: 'reps', amount: 12,
    cues: ['Rise slowly, pause at the top.', 'Lower slower than you rose.'], swaps: ['Seated heel raise', 'Toe raise'] },
];

const COUNT: Readonly<Record<Minutes, number>> = { 20: 4, 30: 5, 45: 7 };

const SOFTER: Partial<Record<MoveId, Partial<Record<InjuryArea, string>>>> = {
  sit: { knee: 'Higher seat, so there’s less bend.', hip: 'Higher seat, so there’s less bend.', 'lower-back': 'No weight at first.', 'ankle-foot': 'Feet a little further forward.' },
  hinge: { 'lower-back': 'A practice hinge with no weight at first.', hip: 'A smaller, slower hinge.', 'upper-back': 'No weight at first.' },
  push: { shoulder: 'Higher surface and a shorter range.', 'elbow-wrist': 'Hands on the edge, so wrists stay straight.', neck: 'Higher surface, eyes on the counter.' },
  row: { shoulder: 'Elbow stays low and close.', 'elbow-wrist': 'Lighter, with a relaxed grip.', 'upper-back': 'Lighter, one side at a time.', neck: 'Lighter, shoulders kept low.' },
  step: { knee: 'A lower step, holding the rail.', hip: 'A lower step, holding the rail.', 'ankle-foot': 'A lower step, holding the rail.' },
  carry: { 'lower-back': 'Half the weight, shared evenly.', shoulder: 'Half the weight, shared evenly.', 'elbow-wrist': 'Half the weight, shared evenly.', neck: 'Half the weight, shared evenly.', 'upper-back': 'Half the weight, shared evenly.', 'ankle-foot': 'Fewer steps, on a flat floor.' },
  balance: { 'ankle-foot': 'Whole hand on the counter.', knee: 'Whole hand on the counter.', hip: 'Whole hand on the counter.' },
  calf: { 'ankle-foot': 'Both feet, small and slow.' },
};

export function defaults(a: Answers): { experience: Experience; minutes: Minutes; days: readonly DayKey[]; gear: readonly Gear[] } {
  return { experience: a.experience ?? 'new', minutes: a.minutes ?? 30, days: a.days.length ? a.days : ['mon', 'thu'], gear: a.gear.length ? a.gear : ['body'] };
}

function loadFor(a: Answers, gear: readonly Gear[]): { kg: number | null; tool: string } {
  const lift = LIFTS.find((item) => item.id === a.lift);
  if (gear.includes('dumbbells')) return { kg: lift?.dumbbellKg ?? 2, tool: 'dumbbells' };
  if (gear.includes('kettlebell')) return { kg: lift?.kettlebellKg ?? 4, tool: 'a kettlebell' };
  if (gear.includes('machines') || gear.includes('barbell')) return { kg: lift?.dumbbellKg ?? 2, tool: 'light dumbbells' };
  return { kg: null, tool: 'no weight' };
}

/** Builds the first workout. Goals lead, basics fill in, areas to be careful with soften or remove. */
export function buildPlan(a: Answers): FirstPlan {
  const { experience, minutes, gear } = defaults(a);
  const load = loadFor(a, gear);
  const worse = a.worsening === 'yes' || a.worsening === 'unsure';
  const onHold = worse && a.areas.length > 0;
  const blocked = (base: Base) => onHold && (a.areas.includes('other') || base.loads.some((area) => a.areas.includes(area)));
  const rank = (base: Base) => {
    const hit = a.goals.findIndex((goal) => base.goals.includes(goal));
    const first = a.goals.findIndex((goal) => base.goals[0] === goal);
    return (first >= 0 ? first * 2 : hit >= 0 ? 7 + hit * 2 : 14) + BASE.indexOf(base) / 10;
  };
  const allowed = BASE.filter((base) => !blocked(base));
  const ordered = [...allowed].sort((x, y) => rank(x) - rank(y));
  const count = COUNT[minutes];
  // Whatever the goals, the four basics (stand up, pick up, push, pull) always get in before the extras.
  const chosen = new Set(ordered.slice(0, Math.max(1, count - 2)));
  for (const base of allowed) if (chosen.size < count && ['sit', 'hinge', 'push', 'row'].includes(base.id)) chosen.add(base);
  for (const base of ordered) if (chosen.size < count) chosen.add(base);
  const setCount = minutes === 20 || experience === 'new' ? 2 : 3;

  const moves = ordered.filter((base) => chosen.has(base)).map((base): PlanMove => {
    const withBand = base.id === 'row' && gear.includes('bands') && load.kg === null;
    const area = a.areas.find((item) => base.loads.includes(item));
    const softened = area ? SOFTER[base.id]?.[area] ?? 'Smaller and slower to begin.' : null;
    const dropLoad = !!softened && /No weight|no weight/.test(softened);
    const halve = !!softened && /Half|Lighter/.test(softened);
    const base0 = base.loaded && !dropLoad ? load.kg : null;
    const kg = base0 === null ? null : halve ? Math.max(1, base0 / 2) : base0;
    const usesLoad = kg !== null;
    const sets = Array.from({ length: setCount }, (_, i): PlanSet => ({
      // The last set asks for a little less on day one, so people finish with something left.
      amount: i === setCount - 1 ? Math.round(base.amount * 0.8) : base.amount, unit: base.unit, kg,
    }));
    const goal = a.goals.find((item) => base.goals.includes(item));
    const why = goal
      ? `You chose ${GOALS.find((item) => item.id === goal)?.echo}. ${base.link}`
      : base.link;
    return {
      id: base.id, everyday: base.everyday, sticker: base.sticker, figure: base.figure, figureNote: base.figureNote,
      name: withBand ? 'Band row' : usesLoad || !base.loaded ? base.name : base.bodyName,
      cues: base.cues, sets, why, softened, swaps: base.swaps,
    };
  });
  const leftOut = BASE.filter((base) => blocked(base)).map((base) => ({
    name: base.loaded && load.kg === null ? base.bodyName : base.name,
    reason: `Left out until your ${areasPhrase(a.areas) || 'sore area'} has been checked.`,
  }));
  return { name: planName(a), minutes, restSeconds: AGES.find((item) => item.id === a.age)?.restSeconds ?? DEFAULT_REST, moves, leftOut, onHold };
}

export function planName(a: Answers): string {
  const fronts = a.goals.slice(0, 2).map((goal) => GOALS.find((item) => item.id === goal)?.front ?? '');
  if (!fronts.length) return 'Everyday strength';
  return fronts.length === 1 ? `${fronts[0]} strength` : `${fronts[0]} and ${fronts[1].toLowerCase()}`;
}

export function setLabel(set: PlanSet): string {
  const amount = set.unit === 'seconds' ? `${set.amount} sec` : set.unit === 'steps' ? `${set.amount} steps` : `${set.amount} reps`;
  return `${amount} · ${set.kg === null ? 'bodyweight' : `${set.kg} kg`}`;
}
/** "3 sets · 10, 10, 8 reps · 4 kg" */
export function movementLine(move: PlanMove): string {
  const unit = move.sets[0].unit === 'seconds' ? 'sec' : move.sets[0].unit;
  const kg = move.sets[0].kg;
  return `${move.sets.length} × ${[...new Set(move.sets.map((set) => set.amount))].join('–')} ${unit} · ${kg === null ? 'bodyweight' : `${kg} kg`}`;
}

/** One sentence per answer that shaped the plan, each with the sticker of the thing it came from. */
export function planReasons(a: Answers, plan: FirstPlan): readonly { sticker: StickerId; text: string }[] {
  const out: { sticker: StickerId; text: string }[] = [];
  const goals = a.goals.map((goal) => GOALS.find((item) => item.id === goal)!.echo);
  if (goals.length) out.push({ sticker: a.goals[0], text: `${sentence(goals)} ${goals.length === 1 ? 'comes' : 'come'} first, because you chose ${goals.length === 1 ? 'it' : 'them'}.` });
  if (a.areas.length) out.push({ sticker: 'hand', text: plan.onHold
    ? `Movements that load your ${areasPhrase(a.areas)} stay out until it’s been checked.`
    : `Movements that use your ${areasPhrase(a.areas)} are softer to begin with.` });
  const lift = LIFTS.find((item) => item.id === a.lift);
  const kg = plan.moves.flatMap((move) => move.sets).find((set) => set.kg !== null)?.kg;
  if (lift && kg) out.push({ sticker: lift.id, text: `${lift.title} is comfortable for you, so weights begin at ${kg} kg.` });
  else if (kg === undefined) out.push({ sticker: 'body', text: 'Every movement works with just your body.' });
  out.push({ sticker: 'clock', text: `${plan.minutes} minutes holds ${plan.moves.length} movements, the big ones first.` });
  return out;
}
export function sentence(items: readonly string[]): string {
  const text = items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
