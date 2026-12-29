// "What it is for": the answers and the pure rules that turn them into a first plan. Moments from real life choose the
// movements, equipment and sore areas change them, and every movement can say which moment it serves and why it is there.
// Nothing here is sent anywhere.
import type { FigureMove } from './figure';

export const STEPS = [
  { id: 'welcome', label: 'Welcome' },
  { id: 'moments', label: 'What it is for' },
  { id: 'today', label: 'How it is today' },
  { id: 'asks', label: 'What it takes' },
  { id: 'experience', label: 'Experience' },
  { id: 'week', label: 'Your week' },
  { id: 'place', label: 'Place and equipment' },
  { id: 'ahead', label: 'What to expect' },
  { id: 'careful', label: 'Anything to be careful with' },
  { id: 'about', label: 'About you' },
  { id: 'research', label: 'Where the plan comes from' },
  { id: 'look', label: 'How it looks' },
  { id: 'plan', label: 'Your plan' },
  { id: 'start', label: 'First workout' },
] as const;
export type StepId = (typeof STEPS)[number]['id'];
export const STEP_IDS: readonly StepId[] = STEPS.map((s) => s.id);
export const isStep = (value: unknown): value is StepId => typeof value === 'string' && (STEP_IDS as readonly string[]).includes(value);

/* ---------------- moments ---------------- */

export type MomentId = 'luggage' | 'walk' | 'floor' | 'garden' | 'play' | 'locker' | 'sofa' | 'ground';
export type PatternId = 'legs' | 'step' | 'hinge' | 'push' | 'pull' | 'overhead' | 'calves' | 'carry';
export type Ease = 'fine' | 'effort' | 'avoid';

export type Moment = Readonly<{
  id: MomentId; title: string; /** For a narrow control. */ tab: string; /** After "for": "form for the luggage upstairs". */ short: string;
  /** What the body has to do, one line per demand, each tied to the pattern that trains it. */ asks: readonly (readonly [PatternId, string])[];
  /** What the person might notice, by stage. Everyday words, never a promise. */ ahead: readonly [string, string, string, string];
  /** A check the person can repeat. */ check: string;
}>;

export const MOMENTS: readonly Moment[] = [
  {
    id: 'luggage', title: 'Carrying luggage up the stairs', tab: 'Luggage', short: 'the luggage upstairs',
    asks: [['step', 'Thighs that lift you and the case'], ['carry', 'Hands that hold on to the top'], ['hinge', 'A back that stays long when you pick it up']],
    ahead: ['The stairs feel the same. Your thighs may be stiff on them for a day or two.', 'You may find you brace before you lift, without thinking about it.', 'The case may ask for fewer stops on the way up.', 'You pack for the trip you want, and see to the stairs when you get there.'],
    check: 'The same stairs, the same bag. Do you stop on the way?',
  },
  {
    id: 'walk', title: 'A long walk on holiday', tab: 'The walk', short: 'the long walk',
    asks: [['calves', 'Calves that push you along for hours'], ['hinge', 'Hips that carry you uphill'], ['step', 'Knees that are steady on the way down']],
    ahead: ['The walk feels the same. Your calves may let you know they worked.', 'Hills and kerbs may start to feel a little more sure.', 'The last part of a walk may feel closer to the first.', 'You choose the route for the view, not for the benches.'],
    check: 'A route you know well. How do the last ten minutes feel?',
  },
  {
    id: 'floor', title: 'Getting up from the floor', tab: 'The floor', short: 'getting up from the floor',
    asks: [['legs', 'Thighs that push from a deep bend'], ['step', 'One foot forward, then up'], ['push', 'Arms that can help']],
    ahead: ['It takes the same effort. You begin by practicing the pieces.', 'You may notice you know which foot goes first.', 'One hand on the floor may be enough where it used to be two.', 'You sit down on the floor without first working out how to leave it.'],
    check: 'Down to the floor and up again. How many hands did you use?',
  },
  {
    id: 'garden', title: 'A full day in the garden', tab: 'The garden', short: 'a day in the garden',
    asks: [['hinge', 'Hips that bend, so your back does less'], ['pull', 'Arms that dig, pull and lift'], ['legs', 'Legs that go down and come up again']],
    ahead: ['The garden is as heavy as it was. Leave a day between it and a workout.', 'You may bend from the hips without being reminded.', 'The bags may move in fewer trips, with fewer pauses.', 'You stop because the light has gone, not because your back has.'],
    check: 'An afternoon outside. How is your back that evening?',
  },
  {
    id: 'play', title: 'Playing without paying for it tomorrow', tab: 'Playing', short: 'an afternoon of play',
    asks: [['legs', 'Legs that go down and up, many times'], ['overhead', 'Shoulders that lift someone small'], ['pull', 'Arms that hold them there']],
    ahead: ['You may be sore from training itself at first. It usually passes in a few days.', 'Getting down to their level may take less thought.', 'The day after may feel more like an ordinary day.', 'You are asked to play, and you say yes before you have done the sums.'],
    check: 'A real afternoon of play. How is the morning after?',
  },
  {
    id: 'locker', title: 'Lifting a case into the overhead locker', tab: 'The locker', short: 'the overhead locker',
    asks: [['overhead', 'Shoulders that press up and forward'], ['legs', 'Legs that start the lift'], ['pull', 'An upper back that keeps it steady']],
    ahead: ['The locker is as high as it was. You begin light and close to the body.', 'Reaching up may feel smoother.', 'The case may leave your chest with less of a heave.', 'You lift your own case, and perhaps the next person’s.'],
    check: 'A bag onto a high shelf. Was it one movement or two?',
  },
  {
    id: 'sofa', title: 'Standing up from a low sofa', tab: 'The sofa', short: 'the low sofa',
    asks: [['legs', 'Thighs that push without a swing'], ['hinge', 'Hips that bring you forward'], ['calves', 'Feet and ankles that settle you']],
    ahead: ['The sofa is as low as it was. You practice from a higher seat first.', 'You may stop looking for the armrest.', 'Standing up may take one try, without a swing.', 'You choose the comfortable seat, not the one that is easy to leave.'],
    check: 'Your lowest seat, arms crossed. Can you stand up once?',
  },
  {
    id: 'ground', title: 'Walking on uneven ground', tab: 'Uneven ground', short: 'uneven ground',
    asks: [['step', 'One leg that holds you while the other moves'], ['calves', 'Ankles that correct quickly'], ['carry', 'A trunk that stays quiet over your feet']],
    ahead: ['Nothing changes at first. Keep a hand near something solid when you practice.', 'Standing on one leg to put on a shoe may feel calmer.', 'You may look at the view a little more, and at your feet a little less.', 'You take the path, not the road beside it.'],
    check: 'One leg, near a wall. How long feels comfortable?',
  },
];
export const momentOf = (id: MomentId): Moment => MOMENTS.find((m) => m.id === id) as Moment;
export const MAX_MOMENTS = 3;

export const EASES: readonly { id: Ease; label: string }[] = [
  { id: 'fine', label: 'Easy' }, { id: 'effort', label: 'An effort' }, { id: 'avoid', label: 'I avoid it' },
];

/* ---------------- answers ---------------- */

export type Experience = 'new' | 'returning' | 'regular';
export type Place = 'home' | 'gym' | 'both';
export type Kit = 'dumbbells' | 'bands';
export type Minutes = 10 | 20 | 30 | 45;
export type Area = 'knee' | 'hip' | 'back' | 'shoulder' | 'wrist' | 'ankle' | 'neck' | 'balance';
export type Tri = 'no' | 'yes' | 'unsure';
export type AgeBand = '35' | '45' | '55' | '65' | '75';
export type Look = 'standard' | 'easier';
export type Reminder = 'morning' | 'evening' | 'none';
export type WeightUnit = 'lb' | 'kg';

export type Answers = Readonly<{
  moments: readonly MomentId[]; today: Readonly<Partial<Record<MomentId, Ease>>>;
  experience: Experience | null; days: readonly number[]; minutes: Minutes; place: Place | null; kit: readonly Kit[];
  areas: readonly Area[]; /** `none` and `skipped` are answers; an empty list on its own is not. */ areasSaid: 'none' | 'skipped' | null;
  worse: Tri | null; condition: Tri | 'skipped' | null;
  age: AgeBand | null; weight: number | null; unit: WeightUnit; look: Look;
  /** The version the person chose instead, by pattern. */ swaps: Readonly<Partial<Record<PatternId, string>>>; removed: readonly PatternId[];
  reminder: Reminder | null;
}>;

export const INITIAL: Answers = {
  moments: [], today: {}, experience: null, days: [], minutes: 30, place: null, kit: [], areas: [], areasSaid: null, worse: null, condition: null,
  age: null, weight: null, unit: 'lb', look: 'standard', swaps: {}, removed: [], reminder: null,
};
/** A filled-in example, used only when a later screen is opened directly in the gallery. */
export const EXAMPLE: Answers = {
  ...INITIAL, moments: ['luggage', 'garden', 'floor'], today: { luggage: 'effort', garden: 'effort', floor: 'fine' }, experience: 'returning',
  days: [0, 3], minutes: 30, place: 'home', kit: ['dumbbells'], areas: ['knee'], worse: 'no', condition: 'no', age: '55',
};

export const EXPERIENCES: readonly { id: Experience; title: string; detail: string }[] = [
  { id: 'new', title: 'New to strength training', detail: 'Or it has been many years' },
  { id: 'returning', title: 'Some, but not lately', detail: 'You remember parts of it' },
  { id: 'regular', title: 'Most weeks', detail: 'You train and want a clearer reason' },
];
export const MINUTES: readonly Minutes[] = [10, 20, 30, 45];
export const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const AREAS: readonly { id: Area; label: string; noun: string }[] = [
  { id: 'knee', label: 'Knee', noun: 'knee' }, { id: 'hip', label: 'Hip', noun: 'hip' }, { id: 'back', label: 'Lower back', noun: 'lower back' },
  { id: 'shoulder', label: 'Shoulder', noun: 'shoulder' }, { id: 'wrist', label: 'Wrist or hand', noun: 'wrist or hand' },
  { id: 'ankle', label: 'Ankle or foot', noun: 'ankle or foot' }, { id: 'neck', label: 'Neck', noun: 'neck' }, { id: 'balance', label: 'Balance', noun: 'balance' },
];
export const AGES: readonly { id: AgeBand; label: string }[] = [
  { id: '35', label: '35–44' }, { id: '45', label: '45–54' }, { id: '55', label: '55–64' }, { id: '65', label: '65–74' }, { id: '75', label: '75+' },
];
export const list = (words: readonly string[]): string => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
export const areaPhrase = (areas: readonly Area[]): string => list(AREAS.filter((a) => areas.includes(a.id)).map((a) => a.noun));

/* ---------------- movements ---------------- */

type Needs = 'none' | 'gym' | Kit;
export type Version = Readonly<{
  id: string; name: string; /** Undefined when there is no moving figure that shows exactly this. */ figure?: FigureMove; needs: Needs; load: string;
  /** Areas this version is hard on. It is not offered while one of them is marked. */ hardOn: readonly Area[]; cues: readonly [string, string, string]; reps: string;
}>;
export type Pattern = Readonly<{ id: PatternId; name: string; /** Inside a sentence: "leaves out squats and carrying". */ plain: string; /** For a narrow control. */ short: string; trains: string; versions: readonly Version[] }>;

const v = (id: string, name: string, figure: FigureMove | undefined, needs: Needs, load: string, hardOn: Area[], cues: [string, string, string], reps = '8–12'): Version =>
  ({ id, name, figure, needs, load, hardOn, cues, reps });
const LIGHT = 'light dumbbells', MACHINE = 'machine, light to begin';

/** Versions run from the most loaded to the gentlest; the first one that fits the person is chosen. */
export const PATTERNS: readonly Pattern[] = [
  { id: 'legs', name: 'Sit and stand', plain: 'squats', short: 'Sit, stand', trains: 'Thighs and hips', versions: [
    v('squat', 'Squat with dumbbells', 'squat', 'dumbbells', LIGHT, ['knee', 'hip', 'balance', 'back'], ['Sit down between your feet.', 'Keep your whole foot on the floor.', 'Push the floor away to stand.']),
    v('leg-press', 'Leg press', undefined, 'gym', MACHINE, [], ['Feet flat, about hip width.', 'Lower as far as is comfortable, back against the pad.', 'Press through your whole foot.']),
    v('stand', 'Sit to stand', 'sit-to-stand', 'none', 'bodyweight', [], ['Use a firm seat, higher if your knees prefer it.', 'Lean forward, then press through your feet.', 'Sit back down slowly.']),
  ] },
  { id: 'hinge', name: 'Bend and lift', plain: 'bending and lifting', short: 'Bend', trains: 'Hips and back of the thighs', versions: [
    v('rdl', 'Hip hinge with dumbbells', 'hinge', 'dumbbells', LIGHT, ['back'], ['Send your hips back, knees soft.', 'Keep the weights close to your legs.', 'Stand tall by squeezing your hips forward.']),
    v('good-morning', 'Hip hinge, hands on hips', undefined, 'none', 'bodyweight', [], ['Hands on your hips, knees soft.', 'Send your hips back until you feel your thighs.', 'Keep your back long. A smaller bend is fine.']),
  ] },
  { id: 'push', name: 'Push', plain: 'pushing', short: 'Push', trains: 'Chest, shoulders and arms', versions: [
    v('push-up', 'Push-up', 'push-up', 'none', 'bodyweight', ['shoulder', 'wrist', 'neck'], ['Hands a little wider than your shoulders.', 'Lower in one long line.', 'Press the floor away.'], '5–10'),
    v('chest-press', 'Seated chest press', undefined, 'gym', MACHINE, ['shoulder'], ['Handles level with your chest.', 'Press forward without locking your elbows.', 'Return slowly.']),
    v('counter', 'Push-up at a counter', undefined, 'none', 'bodyweight', [], ['Hands on a solid counter, feet back.', 'Lower your chest toward the edge.', 'Step closer to make it easier.']),
  ] },
  { id: 'pull', name: 'Pull', plain: 'pulling', short: 'Pull', trains: 'Upper back and arms', versions: [
    v('row', 'Bent-over row', 'row', 'dumbbells', LIGHT, ['back', 'neck'], ['Bend from your hips, back long.', 'Pull your elbows toward your back pockets.', 'Lower with control.']),
    v('cable-row', 'Seated cable row', undefined, 'gym', MACHINE, [], ['Sit tall, knees soft.', 'Draw your elbows back past your ribs.', 'Let your arms lengthen slowly.']),
    v('band-row', 'Seated band row', undefined, 'bands', 'a light band', [], ['Sit tall, band around your feet.', 'Draw your elbows back.', 'Let the band return slowly.']),
    v('towel', 'Seated towel pull', undefined, 'none', 'bodyweight', [], ['Sit tall, a towel around both feet.', 'Pull toward you while your feet resist.', 'Hold for five slow breaths, then let go.'], '5 slow holds'),
  ] },
  { id: 'overhead', name: 'Lift overhead', plain: 'lifting overhead', short: 'Overhead', trains: 'Shoulders and arms', versions: [
    v('press', 'Overhead press', 'press', 'dumbbells', LIGHT, ['shoulder', 'neck', 'back', 'wrist'], ['Start with the weights at your shoulders.', 'Press up and slightly back.', 'Keep your ribs down.']),
    v('wall-reach', 'Wall slide', undefined, 'none', 'bodyweight', [], ['Forearms on a wall, elbows bent.', 'Slide your arms up as far as is comfortable.', 'Come down slowly.']),
  ] },
  { id: 'step', name: 'One leg at a time', plain: 'single-leg work', short: 'One leg', trains: 'Thighs, hips and balance', versions: [
    v('lunge', 'Reverse lunge', 'lunge', 'none', 'bodyweight', ['knee', 'balance', 'hip', 'ankle'], ['Step back and lower straight down.', 'Keep most of your weight on the front foot.', 'Push through the front heel to return.'], '6–10 each side'),
    v('step-up', 'Low step-up, hand on a rail', undefined, 'none', 'bodyweight', [], ['Use the bottom stair and hold the rail.', 'Put your whole foot on the step.', 'Step down slowly.'], '6–10 each side'),
  ] },
  { id: 'calves', name: 'Rise and lower', plain: 'calf raises', short: 'Rise', trains: 'Calves and ankles', versions: [
    v('calf', 'Calf raise', 'calf-raise', 'none', 'bodyweight', ['balance', 'ankle'], ['Rise onto the balls of your feet.', 'Pause at the top.', 'Lower slowly.'], '10–15'),
    v('calf-held', 'Calf raise, hands on a counter', undefined, 'none', 'bodyweight', [], ['Rest your fingertips on a counter.', 'Rise as far as is comfortable.', 'Lower slowly.'], '10–15'),
  ] },
  { id: 'carry', name: 'Hold and carry', plain: 'carrying', short: 'Carry', trains: 'Grip, trunk and posture', versions: [
    v('carry', 'Dumbbell carry', 'carry', 'dumbbells', LIGHT, ['wrist'], ['Stand tall, weights at your sides.', 'Walk slowly with quiet steps.', 'Put them down before your grip goes.'], '30 steps'),
    v('bag', 'Shopping bag carry', undefined, 'none', 'a bag you choose', [], ['Hold a bag in one hand and stand tall.', 'Walk slowly without leaning.', 'Change hands halfway.'], '30 steps'),
  ] },
];
export const patternOf = (id: PatternId): Pattern => PATTERNS.find((p) => p.id === id) as Pattern;

/** With both places the plan has to work at home, so it only counts on what is at home. Machines are there to swap to. */
const hasKit = (a: Answers, needs: Needs): boolean => needs === 'none' || (needs === 'gym' ? a.place === 'gym' || a.place === 'both' : a.place === 'gym' || a.kit.includes(needs));
/** Every version this person could do now: equipment at hand, nothing that is hard on a marked area, and no weights while pain is new or worsening. */
export function versionsFor(a: Answers, id: PatternId): readonly Version[] {
  const all = patternOf(id).versions.filter((x) => (paused(a) ? x.needs === 'none' : hasKit(a, x.needs)) && !x.hardOn.some((area) => a.areas.includes(area)));
  // With both places a machine is something to swap to, never the version that was chosen for them.
  return a.place === 'both' ? [...all.filter((x) => x.needs !== 'gym'), ...all.filter((x) => x.needs === 'gym')] : all;
}
export function chosenVersion(a: Answers, id: PatternId): Version {
  const all = versionsFor(a, id);
  // The version they chose stays chosen for as long as it still suits their other answers.
  const own = all.find((x) => x.id === a.swaps[id]); if (own) return own;
  // Someone new starts one version gentler where the harder one is a squat, a floor push-up or a lunge.
  // Machines guide the movement, so at a gym they come first for anyone who does not train most weeks.
  const machine = a.place === 'gym' && a.experience !== 'regular' ? all.findIndex((x) => x.needs === 'gym') : -1;
  const gentle = a.experience === 'new' && (id === 'legs' || id === 'push' || id === 'step') ? Math.max(0, all.findLastIndex((x) => x.needs === 'none')) : 0, start = machine >= 0 ? machine : gentle;
  return all[start];
}

export type Reason = Readonly<{ kind: 'moment'; moments: readonly MomentId[]; text: string } | { kind: 'whole'; moments: readonly MomentId[]; text: string }>;
export type Planned = Readonly<{ pattern: Pattern; version: Version; sets: number; reason: Reason; /** What an answer changed, if anything. */ changed: string | null; extra: boolean }>;

export const MOVES_FOR: Readonly<Record<Minutes, number>> = { 10: 3, 20: 4, 30: 5, 45: 6 };

/** How strongly the chosen moments call for each pattern. The first moment counts most, and so does one that is hard today. */
export function scores(a: Answers): Record<PatternId, number> {
  const out = Object.fromEntries(PATTERNS.map((p) => [p.id, 0])) as Record<PatternId, number>;
  a.moments.forEach((id, i) => {
    const ease = a.today[id], lift = ease === 'avoid' ? 2 : ease === 'effort' ? 1 : 0;
    momentOf(id).asks.forEach(([pattern], j) => { out[pattern] += (3 - i) * 2 + (3 - j) + lift; });
  });
  return out;
}

/** Legs, a push and a pull are always there, so the whole body is trained; the moments choose everything else. */
const FAMILY: Record<PatternId, 'legs' | 'push' | 'pull' | 'more'> = { legs: 'legs', step: 'legs', hinge: 'legs', push: 'push', overhead: 'push', pull: 'pull', carry: 'more', calves: 'more' };

export function pickPatterns(a: Answers, workout: 'A' | 'B' = 'A'): PatternId[] {
  const s = scores(a), size = MOVES_FOR[a.minutes], held = heldBack(a);
  const ranked = PATTERNS.filter((p) => !held.includes(p.id)).map((p, i) => ({ id: p.id, score: s[p.id], i })).sort((x, y) => y.score - x.score || x.i - y.i).map((x) => x.id);
  const asks = a.moments[0] ? momentOf(a.moments[0]).asks.map(([id]) => id).filter((id) => !held.includes(id)) : [];
  // What the first moment asks for is placed first, as far as the time allows, and then whatever legs, push or pull is missing.
  const picked = (order: PatternId[], wanted: PatternId[]): PatternId[] => {
    const lead = wanted.slice(0, size >= 5 ? 3 : size === 4 ? 2 : 0), first = [...lead, ...order.filter((id) => !lead.includes(id))];
    const families = (['legs', 'push', 'pull'] as const).map((f) => first.find((id) => FAMILY[id] === f)).filter((id): id is PatternId => !!id);
    const must = [...new Set([...lead, ...families])];
    const rest = order.filter((id) => !must.includes(id));
    const chosen = new Set([...must, ...rest].slice(0, size));
    return order.filter((id) => chosen.has(id));
  };
  const first = picked(ranked, asks), later = ranked.filter((id) => !first.includes(id)), left = asks.filter((id) => !first.includes(id));
  const out = workout === 'A' ? first : picked([...left, ...later.filter((id) => !left.includes(id)), ...first], [...left, ...asks.filter((id) => !left.includes(id))]);
  return out;
}
/** What the first moment asks for that the two workouts have no room for yet. */
export function notYet(a: Answers): PatternId[] {
  const both = [...pickPatterns(a, 'A'), ...(sameWorkouts(a) ? [] : pickPatterns(a, 'B'))];
  return a.moments[0] ? momentOf(a.moments[0]).asks.map(([id]) => id).filter((id) => !both.includes(id) && !heldBack(a).includes(id)) : [];
}
/** With one day a week there is one workout, so nothing waits two weeks for its turn. */
export const sameWorkouts = (a: Answers): boolean => a.days.length === 1 || [...pickPatterns(a, 'A')].sort().join() === [...pickPatterns(a, 'B')].sort().join();
/** "Whole body" is only said of a plan that is one. */
export function workoutName(a: Answers, workout: 'A' | 'B'): string { const letter = sameWorkouts(a) ? '' : ` ${workout}`; return heldBack(a).length || a.removed.length ? `Workout${letter}` : `Whole body${letter}`; }

const WHOLE: Record<PatternId, string> = {
  legs: 'Keeps your thighs and hips in the week.', step: 'Trains each leg on its own.', hinge: 'Keeps your hips and back in the week.', push: 'Keeps your chest and arms in the week.',
  pull: 'Balances the pushing with some pulling.', overhead: 'Keeps your shoulders in the week.', calves: 'Keeps your calves and ankles in the week.', carry: 'Trains your grip and trunk together.',
};

export function setsFor(a: Answers): number { return a.minutes === 10 ? 1 : a.experience === 'regular' && a.minutes >= 30 ? 3 : 2; }

/** Heavier or harder versions are left out while pain is new, severe, worsening or uncertain. */
export const paused = (a: Answers): boolean => a.areas.length > 0 && (a.worse === 'yes' || a.worse === 'unsure');
/** They would rather not say. The start then repeats who should check first, without standing in the way. */
export const unanswered = (a: Answers): boolean => a.condition === 'skipped' || a.condition === null;
export const checkFirst = (a: Answers): boolean => paused(a) || a.condition === 'yes' || a.condition === 'unsure';

const LOADS: Record<PatternId, readonly Area[]> = {
  legs: ['knee', 'hip'], step: ['knee', 'hip', 'ankle', 'balance'], hinge: ['back', 'hip', 'neck'], push: ['shoulder', 'wrist', 'neck'], pull: ['shoulder', 'neck', 'wrist'],
  overhead: ['shoulder', 'neck'], calves: ['ankle', 'balance'], carry: ['wrist', 'back', 'shoulder', 'neck', 'knee', 'hip', 'ankle', 'balance'],
};
/** Movements set aside until someone has looked at pain that is new or getting worse. */
export function heldBack(a: Answers): PatternId[] { return paused(a) ? PATTERNS.map((p) => p.id).filter((id) => LOADS[id].some((area) => a.areas.includes(area))) : []; }

export function buildWorkout(a: Answers, workout: 'A' | 'B' = 'A'): Planned[] {
  const sets = setsFor(a), lead = a.moments[0], ids = pickPatterns(a, workout);
  const extraFor = lead && a.minutes > 10 && (a.today[lead] === 'effort' || a.today[lead] === 'avoid') ? ids.find((id) => momentOf(lead).asks.some(([p]) => p === id)) : undefined;
  const planned = ids.filter((id) => !a.removed.includes(id)).map((id): Planned => {
    const pattern = patternOf(id), picked = chosenVersion(a, id), version = picked.load === LIGHT && a.experience === 'regular' ? { ...picked, load: 'your usual dumbbells' } : picked;
    const serves = a.moments.filter((m) => momentOf(m).asks.some(([p]) => p === id));
    const ask = serves.length ? momentOf(serves[0]).asks.find(([p]) => p === id)?.[1] ?? '' : '';
    const first = pattern.versions[0], hard = first.hardOn.filter((x) => a.areas.includes(x)), extra = id === extraFor;
    const changed = a.swaps[id] ? (a.swaps[id] === version.id ? 'You chose this version.' : 'Changed because your answers changed.')
      : version.id === first.id ? null
      : hard.length ? `Chosen to be kinder to your ${areaPhrase(hard)}.`
      : paused(a) ? 'No weights while your pain is new or getting worse.' : version.needs === 'gym' ? 'A machine guides the movement while you learn it.' : !hasKit(a, first.needs) ? 'Chosen for the equipment you have.' : 'A gentler version to begin with.';
    return {
      pattern, version, extra, sets: sets + (extra ? 1 : 0), changed,
      reason: serves.length ? { kind: 'moment', moments: serves, text: `${ask}.` } : { kind: 'whole', moments: [], text: WHOLE[id] },
    };
  });
  // Movements for the first moment come first, then the next one; what keeps the whole body in the week closes the workout.
  const rank = (x: Planned) => (x.reason.kind === 'moment' ? a.moments.indexOf(x.reason.moments[0]) : a.moments.length);
  return planned.map((x, i) => ({ x, i })).sort((m, n) => rank(m.x) - rank(n.x) || m.i - n.i).map((e) => e.x);
}

export type Group = Readonly<{ title: string; moments: readonly MomentId[]; items: readonly Planned[]; /** Moments that lead no group of their own. The movements that serve them say so. */ stray: readonly MomentId[] }>;
/** The movements under the moments they are for. A heading only names a moment that every movement under it serves. */
export function groupsOf(a: Answers, plan: readonly Planned[]): Group[] {
  const leads = [...new Set(plan.map((x) => x.reason.moments[0] ?? null))], homeless = a.moments.filter((m) => !leads.includes(m));
  return leads.map((lead) => {
    const items = plan.filter((x) => (x.reason.moments[0] ?? null) === lead), shared = homeless.filter((m) => lead && items.every((x) => x.reason.moments.includes(m))), moments = lead ? [lead, ...shared] : [];
    return { items, moments, title: lead ? `For ${list(moments.map((m) => momentOf(m).short))}` : 'For the whole body', stray: homeless.filter((m) => !shared.includes(m)) };
  });
}

/* ---------------- the week ---------------- */

/** Days spread through the week, for the quick choices. Monday is 0. */
export const SPREAD: Readonly<Record<number, readonly number[]>> = { 1: [2], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4] };
export const sortDays = (days: readonly number[]): number[] => [...days].sort((x, y) => x - y);
export const hasNeighbors = (days: readonly number[]): boolean => days.length > 1 && days.some((d) => days.includes((d + 1) % 7));
export const mondayIndex = (date: Date): number => (date.getDay() + 6) % 7;

export type Upcoming = Readonly<{ date: Date; workout: 'A' | 'B'; name: string }>;
/** The next workouts from tomorrow on, taking turns between the two workouts. */
export function upcoming(a: Answers, now: Date, count = 4): Upcoming[] {
  const out: Upcoming[] = [], same = sameWorkouts(a);
  if (!a.days.length) return out;
  for (let i = 1; out.length < count && i < 60; i += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (a.days.includes(mondayIndex(date))) { const workout = out.length % 2 && !same ? 'B' : 'A'; out.push({ date, workout, name: workoutName(a, workout) }); }
  }
  return out;
}

/* ---------------- moving on ---------------- */

export function missing(step: StepId, a: Answers): string | null {
  switch (step) {
    case 'moments': return a.moments.length ? null : 'Choose at least one moment.';
    case 'experience': return a.experience ? null : 'Choose the closest one.';
    case 'week': return a.days.length ? null : 'Choose at least one day.';
    case 'place': return a.place ? null : 'Choose where you will train.';
    case 'careful': return a.areas.length && !a.worse ? 'Tell us if any of it is new or getting worse, or skip.' : a.areas.length || a.areasSaid ? (a.condition ? null : 'Answer the health question, or choose “Rather not say”.') : 'Choose an area, “None”, or skip.';
    default: return null;
  }
}
export const SKIPPABLE: readonly StepId[] = ['today', 'careful', 'about'];
export function toggle<T>(items: readonly T[], item: T): T[] { return items.includes(item) ? items.filter((x) => x !== item) : [...items, item]; }

/** One line for each answer, for the list that opens from the progress line. */
export function summary(step: StepId, a: Answers): string | null {
  switch (step) {
    case 'moments': return a.moments.length ? a.moments.map((m) => momentOf(m).title).join(' · ') : null;
    case 'today': { const said = a.moments.filter((m) => a.today[m]); return said.length ? said.map((m) => `${momentOf(m).tab}: ${EASES.find((e) => e.id === a.today[m])?.label.replace(/^[EA]/, (c) => c.toLowerCase())}`).join(' · ') : null; }
    case 'experience': return EXPERIENCES.find((e) => e.id === a.experience)?.title ?? null;
    case 'week': return a.days.length ? `${list(sortDays(a.days).map((d) => DAY_NAMES[d]))}, ${a.minutes} minutes` : null;
    case 'place': return a.place ? `${{ home: 'Home', gym: 'Gym', both: 'Home and gym' }[a.place]}${a.place !== 'gym' ? `, ${a.kit.length ? list(a.kit.map((k) => k)) : 'no equipment'}` : ''}` : null;
    case 'careful': return a.areas.length ? AREAS.filter((x) => a.areas.includes(x.id)).map((x) => x.label).join(', ') : a.areasSaid === 'none' ? 'Nothing right now' : a.areasSaid === 'skipped' ? 'Skipped' : null;
    case 'about': return a.age || a.weight ? [a.age && `Age ${AGES.find((x) => x.id === a.age)?.label}`, a.weight && `${Math.round(a.weight)} ${a.unit}`].filter(Boolean).join(', ') : null;
    case 'look': return a.look === 'easier' ? 'Easier to see' : 'Standard';
    default: return null;
  }
}
/** The moment's tab word inside a sentence. */
export const inWords = (id: MomentId): string => { const t = momentOf(id).tab; return t.charAt(0).toLowerCase() + t.slice(1); };
/** The one sentence about effort, used everywhere it is needed. */
export const EFFORT = 'Choose a weight where the last two repetitions feel slow but tidy, and stop with one or two left.';
export const warmUp = (a: Answers): number => a.minutes === 10 ? 2 : a.age === '65' || a.age === '75' ? 7 : 5;
