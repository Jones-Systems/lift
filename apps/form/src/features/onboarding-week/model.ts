// Onboarding, "Your week takes shape": the answers, the steps and the pure rules that turn answers into a week.
// The same rules draw the week on screen while people answer, so the finished plan is never a surprise. Local
// only: nothing here is saved or sent.
import type { MoveId, MoveTool } from './art/MoveFigure';

/* ---------------- days and steps ---------------- */

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const DAY3 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const DAY1 = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
export type Minutes = 20 | 30 | 45;
export const MINUTES: readonly Minutes[] = [20, 30, 45];

export const STEPS = [
  'welcome', 'goals', 'week', 'start', 'place', 'gentle', 'gentle-check', 'gentle-pause', 'you', 'look',
  'plan', 'first', 'nudge', 'save', 'done',
] as const;
export type StepId = (typeof STEPS)[number];
/** Seven questions, one for each day the little sun rolls across. */
export const QUESTIONS: readonly StepId[] = ['goals', 'week', 'start', 'place', 'gentle', 'you', 'look'];

export function questionNumber(step: StepId): number | null {
  const base: StepId = step === 'gentle-check' || step === 'gentle-pause' ? 'gentle' : step;
  const at = QUESTIONS.indexOf(base);
  return at === -1 ? null : at + 1;
}

/* ---------------- answers ---------------- */

export type GoalId = 'everyday' | 'joints' | 'people' | 'muscle' | 'comeback';
export type StartId = 'new' | 'returning' | 'regular';
export type PlaceId = 'home' | 'gym' | 'outside';
export type KitId = 'dumbbells' | 'kettlebell' | 'bands' | 'chair' | 'gym' | 'body';
export type AreaId = 'knees' | 'back' | 'shoulders' | 'wrists' | 'hips' | 'balance';
/** 'skipped' keeps the areas and is treated like 'unsure'. It is never read as "no". */
export type CheckId = 'no' | 'yes' | 'unsure' | 'skipped';
export type AgeId = 'under45' | '45to59' | '60to74' | '75plus';
export type LookId = 'standard' | 'clear';
export type NudgeId = 'morning' | 'evening' | 'none';

export type Answers = Readonly<{
  /** Up to three, in the order chosen; the first leads. */
  goals: readonly GoalId[];
  /** Minutes for each day, Monday first; 0 is a day without a session. */
  sessions: readonly (Minutes | 0)[];
  /** Days without a session that carry an easy walk instead of full rest. */
  walks: readonly boolean[];
  start: StartId | null;
  place: PlaceId | null;
  kit: readonly KitId[];
  areas: readonly AreaId[];
  /** "Nothing right now" was chosen, so an empty list is an answer and not a skip. */
  areasNone: boolean;
  /** null is unanswered. Never collapsed into "no". */
  check: CheckId | null;
  age: AgeId | null;
  /** Warm-up minutes the person set by hand, over the suggestion. */
  warmUp: number | null;
  look: LookId;
  nudge: NudgeId | null;
  /** Swapped movements: slot key to movement id. */
  swaps: Readonly<Record<string, string>>;
}>;

export const EMPTY: Answers = {
  goals: [], sessions: [0, 0, 0, 0, 0, 0, 0], walks: [false, false, false, false, false, false, false], start: null, place: null, kit: [],
  areas: [], areasNone: false, check: null, age: null, warmUp: null, look: 'standard', nudge: null, swaps: {},
};

/** What a reviewer sees when a later step is opened directly. */
export const SAMPLE: Answers = {
  ...EMPTY, goals: ['everyday', 'people'], sessions: [30, 0, 30, 0, 0, 45, 0], walks: [false, true, false, false, true, false, false],
  start: 'returning', place: 'home', kit: ['dumbbells', 'chair'], areas: ['knees'], check: 'no', age: '60to74', nudge: 'morning',
};

/** The answers someone would have on arriving at a step, taken from the sample. */
export function sampleFor(step: StepId): Answers {
  const keep: (keyof Answers)[][] = [
    ['goals'], ['sessions', 'walks'], ['start'], ['place', 'kit'], ['areas', 'check'], ['age'], [],
  ];
  const at = STEPS.indexOf(step) >= STEPS.indexOf('plan') ? 8 : (questionNumber(step) ?? 0);
  if (at === 0) return EMPTY;
  let out: Answers = EMPTY;
  keep.slice(0, at - 1).forEach((keys) => keys.forEach((key) => { out = { ...out, [key]: SAMPLE[key] }; }));
  if (at === 8) out = { ...out, nudge: step === 'nudge' ? null : SAMPLE.nudge };
  if (step === 'gentle-check' || step === 'gentle-pause') out = { ...out, areas: ['knees'], check: step === 'gentle-pause' ? 'yes' : null };
  return out;
}

export const GOALS: readonly { id: GoalId; title: string; detail: string }[] = [
  { id: 'everyday', title: 'Everyday strength', detail: 'Stairs, shopping, up off the floor' },
  { id: 'people', title: 'Keep up with family', detail: 'Grandchildren, hikes, long days out' },
  { id: 'joints', title: 'Look after joints and back', detail: 'Steady work at a careful pace' },
  { id: 'muscle', title: 'Build muscle and shape', detail: 'More sets, added gradually' },
  { id: 'comeback', title: 'Come back after a break', detail: 'The routine first, then more' },
];
export const MAX_GOALS = 3;

export const STARTS: readonly { id: StartId; title: string; detail: string }[] = [
  { id: 'new', title: 'New to it', detail: 'We’ll show you each movement before any weight. Two easy sets of each.' },
  { id: 'returning', title: 'On and off', detail: 'We’ll start lighter than you remember, on purpose.' },
  { id: 'regular', title: 'Most weeks', detail: 'We’ll match what you lift now after your first session.' },
];

export const PLACES: readonly { id: PlaceId; label: string }[] = [
  { id: 'home', label: 'Home' }, { id: 'gym', label: 'Gym' }, { id: 'outside', label: 'Outside' },
];
export const KIT: readonly { id: KitId; label: string }[] = [
  { id: 'dumbbells', label: 'Dumbbells' }, { id: 'bands', label: 'Bands' }, { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'chair', label: 'Sturdy chair' }, { id: 'gym', label: 'Gym weights' }, { id: 'body', label: 'No equipment' },
];

export const AREAS: readonly { id: AreaId; label: string; noun: string }[] = [
  { id: 'knees', label: 'Knees', noun: 'knees' }, { id: 'back', label: 'Lower back', noun: 'lower back' },
  { id: 'hips', label: 'Hips', noun: 'hips' }, { id: 'shoulders', label: 'Shoulders', noun: 'shoulders' },
  { id: 'wrists', label: 'Wrists', noun: 'wrists' }, { id: 'balance', label: 'Balance', noun: 'balance' },
];
export const CHECKS: readonly { id: CheckId; title: string }[] = [
  { id: 'no', title: 'No, it’s been like this a while' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'I’m not sure' },
];

export const AGES: readonly { id: AgeId; label: string; warmUp: number; rest: number }[] = [
  { id: 'under45', label: 'Under 45', warmUp: 4, rest: 60 }, { id: '45to59', label: '45 to 59', warmUp: 5, rest: 60 },
  { id: '60to74', label: '60 to 74', warmUp: 6, rest: 75 }, { id: '75plus', label: '75 or over', warmUp: 8, rest: 90 },
];
export const WARM_UP_RANGE = [3, 10] as const;

export const NUDGES: readonly { id: NudgeId; title: string; detail: string }[] = [
  { id: 'morning', title: 'Morning', detail: '7:30 am' }, { id: 'evening', title: 'Evening', detail: '5:30 pm' }, { id: 'none', title: 'None', detail: 'Off' },
];

export function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}

export function toggleGoal(goals: readonly GoalId[], goal: GoalId): readonly GoalId[] {
  if (goals.includes(goal)) return goals.filter((g) => g !== goal);
  return goals.length >= MAX_GOALS ? goals : [...goals, goal];
}

/** "No equipment" clears the rest; choosing equipment clears it. A sturdy chair goes with either. */
export function toggleKit(kit: readonly KitId[], item: KitId): KitId[] {
  if (kit.includes(item)) return kit.filter((k) => k !== item);
  if (item === 'body') return [...kit.filter((k) => k === 'chair'), 'body'];
  return item === 'chair' ? [...kit, item] : [...kit.filter((k) => k !== 'body'), item];
}

/** Choosing a place fills in what is usually there, only while nothing has been chosen by hand. */
export function placeKit(place: PlaceId): KitId[] {
  return place === 'gym' ? ['gym'] : place === 'home' ? ['chair', 'body'] : ['body'];
}

/* ---------------- the week by hand ---------------- */

export const trainingDays = (sessions: readonly (Minutes | 0)[]): number[] => sessions.flatMap((m, i) => (m ? [i] : []));
export const weeklyMinutes = (sessions: readonly (Minutes | 0)[]): number => sessions.reduce<number>((sum, m) => sum + m, 0);

export function setDay(sessions: readonly (Minutes | 0)[], day: number, minutes: Minutes | 0): (Minutes | 0)[] {
  return sessions.map((m, i) => (i === day ? minutes : m));
}

/** Moves a session to another day. A session already there trades places, so nothing is ever lost. */
export function moveDay(sessions: readonly (Minutes | 0)[], from: number, to: number): (Minutes | 0)[] {
  if (from === to || to < 0 || to > 6) return [...sessions];
  return sessions.map((m, i) => (i === to ? sessions[from] : i === from ? sessions[to] : m));
}

export function nextMinutes(minutes: Minutes | 0, by: 1 | -1): Minutes | 0 {
  const steps = [0, 20, 30, 45] as const;
  return steps[Math.min(3, Math.max(0, steps.indexOf(minutes) + by))];
}

/** Shown as dotted hills on an empty week. A day between each, and the weekend left open. */
export const SUGGESTED: readonly number[] = [0, 2, 4];

/** One friendly line about the week as it stands. */
export function weekWord(sessions: readonly (Minutes | 0)[]): string {
  const days = trainingDays(sessions);
  if (!days.length) return 'Tap a day to add a session, or drag it upward.';
  if (days.length === 7) return 'That’s every day. Leave at least one to recover.';
  if (days.length > 4) return 'That’s a full week. Three leaves room to recover, and you can add more later.';
  const pair = days.find((d) => days.includes((d + 1) % 7));
  if (pair !== undefined) return `${DAYS[pair]} and ${DAYS[(pair + 1) % 7]} are back to back. That’s fine if it suits you.`;
  if (days.length === 1) return 'One day is a good start. You can add a second at any time.';
  return 'Well spaced, with room to recover in between.';
}

/** The day of the next session, counting today. */
export function firstSession(sessions: readonly (Minutes | 0)[], today: number): number {
  for (let i = 0; i < 7; i += 1) if (sessions[(today + i) % 7]) return (today + i) % 7;
  return 0;
}
export const weekdayOf = (date: Date): number => (date.getDay() + 6) % 7;

/* ---------------- movements ---------------- */

export type Pattern = 'sit' | 'hinge' | 'push' | 'pull' | 'reach' | 'step' | 'calf' | 'carry' | 'core' | 'bridge';
export type Load = 'bodyweight' | 'dumbbells' | 'kettlebell' | 'band' | 'machine';
export type Move = Readonly<{
  id: string; name: string; pattern: Pattern;
  /** What a trainer or a gym would call it, when that is different. */
  gymName?: string; figure: MoveId; tool: MoveTool; load: Load;
  /** Any one of these makes it possible; empty needs nothing. */
  needs: readonly KitId[];
  /** Areas this movement asks something of: left out while one of them is waiting to be checked. */
  asks: readonly AreaId[];
  /** Areas this version is a kinder choice for. */
  kind: readonly AreaId[];
  /** Reps, or steps for a carry. */
  reps: number; unit?: 'steps' | 'each side';
  cues: readonly [string, string];
  /** What it is called, and how it goes, away from home. */
  outside?: Readonly<{ name: string; cues: readonly [string, string] }>;
}>;

const m = (move: Move): Move => move;
/** Within a pattern, the first that fits is used; the others are offered as swaps. */
export const MOVES: readonly Move[] = [
  m({ id: 'goblet-squat', name: 'Squat with a weight', gymName: 'goblet squat', pattern: 'sit', figure: 'squat', tool: 'dumbbell', load: 'dumbbells', needs: ['dumbbells', 'gym'], asks: ['knees', 'hips'], kind: [], reps: 10, cues: ['Hold the weight close to your chest.', 'Sit between your feet, then push the floor away.'] }),
  m({ id: 'kettlebell-squat', name: 'Squat with a kettlebell', gymName: 'kettlebell squat', pattern: 'sit', figure: 'squat', tool: 'kettlebell', load: 'kettlebell', needs: ['kettlebell'], asks: ['knees', 'hips'], kind: [], reps: 10, cues: ['Hold the bell by its handle, close to you.', 'Sit between your feet, then push the floor away.'] }),
  m({ id: 'chair-stand', name: 'Stand up from a chair', pattern: 'sit', figure: 'chair-stand', tool: 'none', load: 'bodyweight', needs: [], asks: ['knees', 'hips'], kind: ['knees', 'hips', 'balance', 'back'], reps: 10, cues: ['Feet under your knees, lean forward a little.', 'Stand tall, then sit back down slowly.'],
    outside: { name: 'Stand up from a bench', cues: ['Feet under your knees, lean forward a little.', 'Stand tall, then sit back down slowly.'] } }),
  m({ id: 'deadlift', name: 'Lift from the floor', gymName: 'dumbbell deadlift', pattern: 'hinge', figure: 'hinge', tool: 'dumbbell', load: 'dumbbells', needs: ['dumbbells', 'gym'], asks: ['back', 'hips'], kind: ['knees'], reps: 10, cues: ['Send your hips back, keep the weights close.', 'Squeeze to stand tall.'] }),
  m({ id: 'kettlebell-deadlift', name: 'Kettlebell floor lift', gymName: 'kettlebell deadlift', pattern: 'hinge', figure: 'hinge', tool: 'kettlebell', load: 'kettlebell', needs: ['kettlebell'], asks: ['back', 'hips'], kind: ['knees'], reps: 10, cues: ['Send your hips back, bell between your feet.', 'Squeeze to stand tall.'] }),
  m({ id: 'hip-hinge', name: 'Hip bend', gymName: 'hip hinge', pattern: 'hinge', figure: 'hinge', tool: 'none', load: 'bodyweight', needs: [], asks: ['back', 'hips'], kind: ['back', 'knees', 'wrists'], reps: 10, cues: ['Hands on your hips, soft knees.', 'Push your hips back as if closing a door.'] }),
  m({ id: 'floor-press', name: 'Lying chest press', gymName: 'floor press', pattern: 'push', figure: 'floor-press', tool: 'dumbbell', load: 'dumbbells', needs: ['dumbbells', 'gym'], asks: ['shoulders', 'wrists'], kind: ['back', 'balance'], reps: 10, cues: ['Palms facing each other, elbows close.', 'Press up smoothly, lower until your arms touch down.'] }),
  m({ id: 'counter-push', name: 'Counter push-up', pattern: 'push', figure: 'counter-push', tool: 'none', load: 'bodyweight', needs: [], asks: ['shoulders', 'wrists'], kind: ['shoulders', 'balance'], reps: 10, cues: ['Hands on a solid counter, body in one line.', 'Lower with control, push the counter away.'],
    outside: { name: 'Push-up on a railing', cues: ['Hands on a solid railing or wall, body in one line.', 'Lower with control, push it away.'] } }),
  m({ id: 'dumbbell-row', name: 'One-arm pull', gymName: 'supported row', pattern: 'pull', figure: 'row', tool: 'dumbbell', load: 'dumbbells', needs: ['dumbbells', 'gym'], asks: ['back', 'shoulders'], kind: ['wrists', 'knees', 'balance'], reps: 10, unit: 'each side', cues: ['One hand on something steady, long back.', 'Pull your elbow to your pocket.'] }),
  m({ id: 'kettlebell-row', name: 'One-arm kettlebell pull', gymName: 'kettlebell row', pattern: 'pull', figure: 'row', tool: 'kettlebell', load: 'kettlebell', needs: ['kettlebell'], asks: ['back', 'shoulders'], kind: ['knees', 'balance'], reps: 10, unit: 'each side', cues: ['One hand on something steady, long back.', 'Pull your elbow to your pocket.'] }),
  m({ id: 'band-row', name: 'Band pull', gymName: 'band row', pattern: 'pull', figure: 'band-row', tool: 'band', load: 'band', needs: ['bands', 'gym'], asks: ['shoulders'], kind: ['back', 'knees', 'balance'], reps: 12, cues: ['Loop the band around something solid.', 'Pull to your ribs, shoulders low.'] }),
  m({ id: 'dumbbell-press', name: 'Overhead press', pattern: 'reach', figure: 'overhead-press', tool: 'dumbbell', load: 'dumbbells', needs: ['dumbbells', 'gym'], asks: ['shoulders', 'back'], kind: ['knees', 'hips'], reps: 8, cues: ['Ribs down, weights by your shoulders.', 'Press up past your ears, lower slowly.'] }),
  m({ id: 'arm-raise', name: 'Tall reach', pattern: 'reach', figure: 'warm-up', tool: 'none', load: 'bodyweight', needs: [], asks: ['shoulders'], kind: ['back', 'wrists', 'knees', 'hips'], reps: 10, cues: ['Stand tall, thumbs up.', 'Reach only as high as feels easy.'] }),
  m({ id: 'step-up', name: 'Step-up', pattern: 'step', figure: 'step-up', tool: 'none', load: 'bodyweight', needs: [], asks: ['knees', 'hips', 'balance'], kind: ['back', 'wrists'], reps: 8, unit: 'each side', cues: ['Whole foot on the step, hand on a rail if you like.', 'Stand tall on top, step down softly.'] }),
  m({ id: 'calf-raise', name: 'Heel raise', pattern: 'calf', figure: 'calf', tool: 'none', load: 'bodyweight', needs: [], asks: ['balance'], kind: ['knees', 'back', 'balance', 'hips'], reps: 12, cues: ['Fingertips on a wall or chair.', 'Rise tall, pause, lower slowly.'] }),
  m({ id: 'carry', name: 'Easy carry', pattern: 'carry', figure: 'carry', tool: 'dumbbell', load: 'dumbbells', needs: ['dumbbells', 'gym'], asks: ['back', 'wrists'], kind: ['knees'], reps: 30, unit: 'steps', cues: ['Stand tall, a weight in each hand.', 'Short, quiet steps.'] }),
  m({ id: 'kettlebell-carry', name: 'One-side carry', gymName: 'suitcase carry', pattern: 'carry', figure: 'carry', tool: 'kettlebell', load: 'kettlebell', needs: ['kettlebell'], asks: ['back', 'wrists'], kind: ['knees'], reps: 30, unit: 'steps', cues: ['Stand tall, bell at your side.', 'Short, quiet steps, then change hands.'] }),
  m({ id: 'march', name: 'Tall march', pattern: 'carry', figure: 'march', tool: 'none', load: 'bodyweight', needs: [], asks: ['balance'], kind: ['back', 'wrists', 'shoulders'], reps: 30, unit: 'steps', cues: ['Stand tall by a wall.', 'Lift each knee as high as feels easy.'] }),
  m({ id: 'dead-bug', name: 'Opposite arm and leg', gymName: 'dead bug', pattern: 'core', figure: 'dead-bug', tool: 'none', load: 'bodyweight', needs: [], asks: ['back'], kind: ['wrists', 'knees', 'balance'], reps: 8, unit: 'each side', cues: ['On your back, ribs heavy on the floor.', 'Reach one arm and the other leg away, slowly.'] }),
  m({ id: 'bridge', name: 'Hip lift', gymName: 'bridge', pattern: 'bridge', figure: 'bridge', tool: 'none', load: 'bodyweight', needs: [], asks: ['hips'], kind: ['knees', 'wrists', 'balance', 'back'], reps: 10, cues: ['On your back, feet flat.', 'Squeeze and lift, then roll down slowly.'] }),
];
export const moveById = (id: string): Move | undefined => MOVES.find((move) => move.id === id);

const A_ORDER: readonly Pattern[] = ['sit', 'push', 'pull', 'calf', 'core', 'carry', 'step', 'bridge', 'hinge', 'reach'];
const B_ORDER: readonly Pattern[] = ['hinge', 'reach', 'step', 'pull', 'bridge', 'carry', 'calf', 'core', 'sit', 'push'];
/** Patterns each goal brings forward. */
const LEANS: Record<GoalId, readonly Pattern[]> = {
  everyday: ['sit', 'step'], people: ['carry'], joints: ['bridge', 'hinge'], muscle: [], comeback: [],
};
/** The plain words a session is named with, taken from what is really in it. */
const PATTERNS = A_ORDER;
const WORD: Record<Pattern, string> = { sit: 'legs', step: 'legs', calf: 'legs', hinge: 'hips', bridge: 'hips', push: 'push', pull: 'pull', reach: 'reach', core: 'core', carry: 'carry' };
/** What each pattern can trade with when its own versions run out. */
const NEAR: Record<Pattern, readonly Pattern[]> = {
  sit: ['step', 'bridge'], hinge: ['bridge', 'sit'], push: ['reach'], pull: ['bridge', 'hinge'], reach: ['push', 'calf'],
  step: ['sit', 'calf', 'bridge'], calf: ['carry', 'step', 'bridge'], carry: ['calf', 'step', 'core'], core: ['bridge', 'carry'], bridge: ['core', 'hinge', 'sit'],
};
export const MOVE_COUNT: Record<Minutes, number> = { 20: 4, 30: 5, 45: 7 };

const usable = (move: Move, kit: readonly KitId[]) => move.needs.length === 0 || move.needs.some((need) => kit.includes(need));
export const waiting = (answers: Answers) => answers.areas.length > 0 && (answers.check === 'yes' || answers.check === 'unsure' || answers.check === 'skipped');
const allowed = (move: Move, answers: Answers) => !waiting(answers) || !move.asks.some((area) => answers.areas.includes(area));

const careScore = (move: Move, answers: Answers) => answers.areas.reduce((sum, area) => sum + (move.kind.includes(area) ? 2 : move.asks.includes(area) ? -3 : 0), 0);

/** Every version of a pattern that fits, best first: kinder versions lead when an area asks for care. */
export function versionsOf(pattern: Pattern, answers: Answers): Move[] {
  const score = (move: Move) => careScore(move, answers);
  return MOVES.filter((move) => move.pattern === pattern && usable(move, answers.kit) && allowed(move, answers))
    .map((move, at) => ({ move, at, score: score(move) })).sort((x, y) => y.score - x.score || x.at - y.at).map(({ move }) => (answers.place === 'outside' && move.outside ? { ...move, ...move.outside } : move));
}

export type PlannedSet = Readonly<{ reps: number; load: string }>;
export type PlannedMove = Readonly<{ slot: string; move: Move; sets: readonly PlannedSet[]; why: string; changed: boolean; options: readonly Move[] }>;
export type PlannedSession = Readonly<{ day: number; minutes: Minutes; kind: 'A' | 'B'; name: string; moves: readonly PlannedMove[] }>;

export function setCount(answers: Answers, minutes: Minutes): number {
  return minutes === 20 || answers.start === 'new' ? 2 : 3;
}

function setsFor(move: Move, count: number): PlannedSet[] {
  return Array.from({ length: count }, (_, i) => {
    const weighted = move.load !== 'bodyweight';
    const load = !weighted ? 'Bodyweight' : move.load === 'band' ? 'Light band' : i === 0 ? 'Light' : i === 1 ? 'Same again' : 'A little more';
    return { reps: weighted && move.unit !== 'steps' && i >= 2 ? move.reps - 2 : move.reps, load };
  });
}

export const repsWord = (move: Move, reps: number): string => `${reps} ${move.unit === 'steps' ? 'steps' : move.unit === 'each side' ? 'each side' : 'times'}`;

function patternsFor(kind: 'A' | 'B', answers: Answers): Pattern[] {
  const base = kind === 'A' ? A_ORDER : B_ORDER;
  // One from each goal, in the order they were picked, before a second from any of them.
  const leans = [0, 1].flatMap((n) => answers.goals.flatMap((goal) => LEANS[goal].slice(n, n + 1))).filter((p) => p !== base[0]);
  // The day's main movement opens; what the goals lean on follows; then the rest of the day.
  const order = [base[0], ...leans.slice(0, 3), ...base.slice(1)];
  // Anything that still asks more of a sore area waits its turn behind everything that doesn't.
  const heavy = (pattern: Pattern) => { const best = versionsOf(pattern, answers)[0]; return !!best && careScore(best, answers) < 0; };
  const unique = [...new Set(order)];
  return [...unique.filter((pattern) => !heavy(pattern)), ...unique.filter(heavy)];
}

export function sessionFor(answers: Answers, day: number): PlannedSession | null {
  const minutes = answers.sessions[day];
  if (!minutes) return null;
  const at = trainingDays(answers.sessions).indexOf(day);
  // Coming back leads with the habit: the same friendly session each time.
  const kind = answers.goals.includes('comeback') || at % 2 === 0 ? 'A' : 'B';
  const count = setCount(answers, minutes);
  const moves: PlannedMove[] = [];
  const used = new Set<string>();
  for (const pattern of patternsFor(kind, answers)) {
    if (moves.length >= MOVE_COUNT[minutes]) break;
    const own = versionsOf(pattern, answers).filter((o) => !used.has(o.id));
    if (!own.length) continue;
    // With more than one thing to lift or pull, every other session uses the next one, so all of it earns its place.
    if (kind === 'B' && !answers.areas.length && own.length > 1 && own[1].load !== 'bodyweight') own.unshift(...own.splice(1, 1));
    // Something close by is offered too, so every movement can be swapped.
    const options = [...own, ...NEAR[pattern].flatMap((near) => versionsOf(near, answers)).filter((o) => !used.has(o.id))];
    const slot = `${kind}-${pattern}`;
    const chosen = moveById(answers.swaps[slot] ?? '');
    const picked = chosen && !used.has(chosen.id) ? versionsOf(chosen.pattern, answers).find((o) => o.id === chosen.id) : undefined;
    const move = picked ?? options[0];
    const plain = versionsOf(pattern, { ...answers, areas: [], check: null })[0];
    const extra = (answers.goals.includes('muscle') && answers.start !== 'new' && moves.length < 2) || (answers.start === 'regular' && moves.length < 2) ? 1 : 0;
    const cared = AREAS.filter((area) => answers.areas.includes(area.id) && move.kind.includes(area.id) && !plain.kind.includes(area.id));
    const lead = answers.goals.find((goal) => LEANS[goal].includes(pattern));
    const why = answers.swaps[slot] === move.id ? 'You chose this one.'
      : cared.length && plain.id !== move.id ? `Instead of the ${plain.name.toLowerCase()}, to go easy on your ${cared[0].noun}.`
        : lead ? `Chosen for “${GOALS.find((g) => g.id === lead)!.title}”.`
          : move.load === 'bodyweight' ? 'No equipment needed.' : `Uses your ${move.load === 'band' ? 'band' : move.load === 'machine' ? 'gym' : move.load}.`;
    used.add(move.id);
    moves.push({ slot, move, sets: setsFor(move, count + extra), why, changed: plain.id !== move.id, options });
  }
  // Too little left to call a workout: the day is kept for later instead.
  if (moves.length < 3) return null;
  // With little equipment a long session can use up everything nearby; then anything else that fits is offered.
  const spare = PATTERNS.flatMap((pattern) => versionsOf(pattern, answers)).filter((move) => !used.has(move.id));
  const settled = moves.map((planned) => {
    const near = planned.options.filter((o) => o.id === planned.move.id || !used.has(o.id));
    return { ...planned, options: (near.length > 1 ? near : [planned.move, ...spare]).slice(0, 4) };
  });
  const naming = kind === 'A' ? A_ORDER : B_ORDER;
  // Named for its main work; carrying and core only lend their name when there is little else.
  const present = [...naming.filter((pattern) => pattern !== 'carry' && pattern !== 'core'), 'core' as const, 'carry' as const].filter((pattern) => moves.some((planned) => planned.move.pattern === pattern));
  const name = list([...new Set(present.map((pattern) => WORD[pattern]))].slice(0, 3));
  return { day, minutes, kind, name: name.charAt(0).toUpperCase() + name.slice(1), moves: settled };
}

export function planFor(answers: Answers): (PlannedSession | null)[] {
  return answers.sessions.map((_, day) => sessionFor(answers, day));
}

export function warmUpFor(answers: Answers): number {
  return answers.warmUp ?? AGES.find((a) => a.id === answers.age)?.warmUp ?? 5;
}
export function restFor(answers: Answers): number {
  return AGES.find((a) => a.id === answers.age)?.rest ?? 60;
}

/** What going easy really changed: the sessions as they were, next to the sessions as they are. */
export function gentleChanges(answers: Answers): { from: string; to: string }[] {
  const now: Answers = trainingDays(answers.sessions).length ? answers : { ...answers, sessions: [30, 0, 30, 0, 0, 0, 0] };
  const movesOf = (a: Answers) => [...new Map(planFor(a).flatMap((session) => session?.moves ?? []).map(({ move }) => [move.id, move])).values()];
  const before = movesOf({ ...now, areas: [], check: null });
  const after = movesOf(now);
  const gone = before.filter((move) => !after.some((m2) => m2.id === move.id));
  const come = after.filter((move) => !before.some((m2) => m2.id === move.id));
  return gone.map((move) => {
    const at = Math.max(0, come.findIndex((other) => other.pattern === move.pattern));
    const [to] = come.splice(at, 1);
    return { from: move.name, to: to?.name ?? 'Left out' };
  });
}

/** Labels joined into one plain phrase: only the first keeps its capital. */
const phrase = (labels: readonly string[]) => list(labels.map((label, i) => (i ? label.charAt(0).toLowerCase() + label.slice(1) : label)));
export const list = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
export const areasPhrase = (areas: readonly AreaId[]): string => list(AREAS.filter((a) => areas.includes(a.id)).map((a) => a.noun));
export const daysPhrase = (days: readonly number[]): string => list(days.map((d) => DAYS[d]));

/** How the equipment is really used across the week. */
function kitReason(answers: Answers): string {
  const moves = new Map(planFor(answers).flatMap((session) => session?.moves ?? []).map(({ move }) => [move.id, move]));
  const count = (loads: readonly Load[]) => [...moves.values()].filter((move) => loads.includes(move.load)).length;
  const parts = [[count(['dumbbells', 'kettlebell', 'machine']), 'weights'], [count(['band']), 'a band'], [count(['bodyweight']), 'bodyweight']] as const;
  const used = parts.filter(([n]) => n > 0);
  if (!used.length) return 'We’ll use it once there’s something to do with it.';
  if (used.length === 1) return `So every movement uses ${used[0][1]}.`;
  return `So ${list(used.map(([n, what], i) => `${n}${i ? '' : n === 1 ? ' movement' : ' movements'} ${n === 1 ? 'uses' : 'use'} ${what}`))}.`;
}

/** What the leading goal did, read back from the sessions themselves. */
function goalReason(answers: Answers): string {
  const lead = answers.goals[0];
  const moves = planFor(answers).flatMap((session) => session?.moves ?? []);
  if (!moves.length) return 'We’ll build it around this once you’ve been seen.';
  if (lead === 'comeback') return 'So every session repeats the same movements, and they soon feel familiar.';
  if (lead === 'muscle') return answers.start === 'new' ? 'So it starts with two sets of each, with plenty of room to grow.' : 'So the first two movements of each session get an extra set.';
  const seen = LEANS[lead].filter((pattern) => moves.some((planned) => planned.move.pattern === pattern));
  if (!seen.length) return `So we’ll bring in ${list(LEANS[lead].map((pattern) => DOING[pattern]!))} when your ${areasPhrase(answers.areas)} ${answers.areas.length > 1 || ['knees', 'hips', 'shoulders', 'wrists'].includes(answers.areas[0]) ? 'are' : 'is'} ready.`;
  const march = seen.includes('carry') && moves.every((planned) => planned.move.pattern !== 'carry' || planned.move.load === 'bodyweight');
  return `So ${list(seen.map((pattern) => (pattern === 'carry' && march ? 'marching' : DOING[pattern]!)))} ${seen.length > 1 ? 'come' : 'comes'} early.`;
}
const DOING: Partial<Record<Pattern, string>> = { sit: 'getting up and down', step: 'stepping', carry: 'carrying', bridge: 'slow hip lifting', hinge: 'slow hip bending' };
export const minuteWords = (minutes: number): string => `${minutes === 8 ? 'an' : 'a'} ${minutes} minute`;

export type Reason = Readonly<{ step: StepId; said: string; so: string }>;
/** Why the week looks the way it does: one line for each answer, each leading back to its question. */
export function reasonsFor(answers: Answers): Reason[] {
  const days = trainingDays(answers.sessions);
  const out: Reason[] = [];
  const lead = GOALS.find((g) => g.id === answers.goals[0]);
  if (lead) out.push({ step: 'goals', said: phrase(answers.goals.map((id) => GOALS.find((g) => g.id === id)!.title)), so: goalReason(answers) });
  if (days.length) out.push({ step: 'week', said: `${daysPhrase(days)}`, so: days.length === 6 ? 'So one day is left to recover.' : days.length < 7 ? `So ${7 - days.length} days are left to recover.` : 'So every day has a session. Ease off whenever you like.' });
  if (answers.start) {
    out.push({ step: 'start', said: STARTS.find((s) => s.id === answers.start)!.title,
      so: answers.start === 'new' ? 'So it’s two easy sets of each movement.' : answers.start === 'returning' ? 'So the first set is always a light one.' : (answers.goals.includes('muscle') ? 'So there are more sets from the start.' : 'So the first two movements of each session get an extra set.') });
  }
  if (answers.kit.length) out.push({ step: 'place', said: phrase(KIT.filter((k) => answers.kit.includes(k.id)).map((k) => (k.id === 'body' ? 'Bodyweight' : k.label))), so: kitReason(answers) });
  if (answers.areas.length) {
    const spots = areasPhrase(answers.areas);
    out.push({ step: 'gentle', said: `Easy on your ${spots}`, so: answers.check === 'skipped' ? `You skipped the check, so nothing here loads your ${spots} for now.` : waiting(answers) ? `So nothing here loads your ${spots} until you’ve been seen.` : 'So the kinder movements come first.' });
  }
  if (answers.areasNone || !answers.areas.length) out.push({ step: 'gentle', said: 'Nothing to go easy on', so: 'If something gets sore, tell us here and the movements change.' });
  out.push({ step: 'you', said: answers.age ? AGES.find((a) => a.id === answers.age)!.label : 'Your own pace',
    so: `So you warm up for ${warmUpFor(answers)} minutes and rest ${restFor(answers)} seconds between sets.` });
  return out;
}

/* ---------------- moving on ---------------- */

/** Whether the step has what the plan needs, and the friendly words for the button until it does. */
export function readiness(step: StepId, answers: Answers): { ready: boolean; ask?: string } {
  switch (step) {
    case 'goals': return answers.goals.length ? { ready: true } : { ready: false, ask: 'Choose one to continue' };
    case 'week': return trainingDays(answers.sessions).length ? { ready: true } : { ready: false, ask: 'Add at least one day' };
    case 'start': return answers.start ? { ready: true } : { ready: false, ask: 'Choose one to continue' };
    case 'place': return !answers.place ? { ready: false, ask: 'Choose a place' } : answers.kit.length ? { ready: true } : { ready: false, ask: 'Choose what you have' };
    case 'gentle': return answers.areas.length || answers.areasNone ? { ready: true } : { ready: false, ask: 'Choose any, or skip' };
    case 'gentle-check': return answers.check ? { ready: true } : { ready: false, ask: 'Choose one to continue' };
    case 'nudge': return answers.nudge ? { ready: true } : { ready: false, ask: 'Choose one to continue' };
    default: return { ready: true };
  }
}

export function nextStep(step: StepId, answers: Answers): StepId {
  if (step === 'gentle') return answers.areas.length ? 'gentle-check' : 'you';
  if (step === 'gentle-check') return answers.check === 'yes' || answers.check === 'unsure' ? 'gentle-pause' : 'you';
  if (step === 'plan') return tasteFor(answers) ? 'first' : 'nudge';
  return STEPS[Math.min(STEPS.length - 1, STEPS.indexOf(step) + 1)];
}

/** Movements that work well as a first taste: on your feet, nothing to set up. */
const TASTES = ['chair-stand', 'hip-hinge', 'calf-raise', 'arm-raise', 'march', 'counter-push'];

/** One movement to try now: from the first session when it has an easy one, or null when it is kinder to wait. */
export function tasteFor(answers: Answers): Move | null {
  if (waiting(answers)) return null;
  const fits = (move: Move) => TASTES.includes(move.id) && careScore(move, answers) >= 0;
  for (const session of planFor(answers)) {
    const found = session?.moves.find((planned) => fits(planned.move));
    if (found) return found.move;
  }
  return PATTERNS.flatMap((pattern) => versionsOf(pattern, answers)).find(fits) ?? null;
}
/** Days that carry a movement, for saying truthfully where it turns up. */
export const daysWith = (answers: Answers, id: string): number[] => planFor(answers).flatMap((session, day) => (session?.moves.some((planned) => planned.move.id === id) ? [day] : []));

/** What was taken out of the week while an area waits to be checked. */
export function takenOut(answers: Answers): string[] {
  const now = new Set(planFor(answers).flatMap((session) => session?.moves ?? []).map((planned) => planned.move.id));
  const before = planFor({ ...answers, check: null, areas: [], swaps: {} }).flatMap((session) => session?.moves ?? []);
  return [...new Set(before.filter(({ move }) => !now.has(move.id) && move.asks.some((area) => answers.areas.includes(area))).map(({ move }) => move.name))];
}
