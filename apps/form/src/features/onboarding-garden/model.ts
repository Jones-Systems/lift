// A garden that grows: the questions, what each answer changes in the plan, and what it grows in the picture.
// Pure data and functions. Nothing is saved or sent; the page is a local preview with made-up answers.
import { EMPTY_GARDEN, type GardenState, type Kit, type Place } from './garden/types';
import type { FlowerKind, Look } from './tokens';

export type { Kit, Place } from './garden/types';

/* ---------------- steps ---------------- */

export const STEPS = [
  'welcome', 'look', 'goals', 'experience', 'week', 'place', 'care', 'care-check', 'care-pause', 'body',
  'plan', 'first-workout', 'first-set', 'save',
] as const;
export type Step = (typeof STEPS)[number];

/** The counted questions. The care check and pause belong to the care question. */
export const QUESTIONS = ['look', 'goals', 'experience', 'week', 'place', 'care', 'body'] as const;

export function questionNumber(step: Step): number | null {
  const base = step === 'care-check' || step === 'care-pause' ? 'care' : step;
  const index = (QUESTIONS as readonly Step[]).indexOf(base);
  return index === -1 ? null : index + 1;
}

/* ---------------- answers ---------------- */

export type Goal = 'everyday' | 'joints' | 'people' | 'muscle' | 'restart';
export type Experience = 'new' | 'some' | 'regular';
export type Minutes = 20 | 30 | 45;
export type CareArea = 'knees' | 'back' | 'hips' | 'shoulders' | 'neck' | 'wrists' | 'ankles' | 'balance';
export type AgeBand = 'under40' | '40s' | '50s' | '60s' | '70plus';
export type Unit = 'kg' | 'lb';
export type Reminder = 'morning' | 'evening' | 'none';

export type Answers = Readonly<{
  look: Look;
  /** Up to three, in the order they were planted. The first leads. */
  goals: readonly Goal[];
  experience: Experience | null;
  /** Monday to Sunday. */
  days: readonly boolean[];
  /** False until the week question has been seen; the garden then grows one spot per goal. */
  weekSeen: boolean;
  minutes: Minutes;
  place: Place | null;
  kit: readonly Kit[];
  care: readonly CareArea[];
  /** 'none' is an answer; null with no areas means skipped or not reached. */
  careNone: boolean;
  /** Is any of it new, severe or getting worse? Never collapsed into 'no'. */
  worse: 'no' | 'yes' | 'unsure' | null;
  age: AgeBand | null;
  unit: Unit;
  reminder: Reminder | null;
  /** Movement id to the swap chosen for it on the plan. */
  swaps: Readonly<Partial<Record<MoveId, number>>>;
}>;

export const INITIAL: Answers = {
  look: 'standard', goals: [], experience: null, days: [true, false, true, false, true, false, false], weekSeen: false, minutes: 30,
  place: null, kit: [], care: [], careNone: false, worse: null, age: null, unit: 'kg', reminder: null, swaps: {},
};

/** What a reviewer sees when the gallery opens a later screen directly. */
export const DEMO: Answers = {
  ...INITIAL, goals: ['everyday', 'people', 'joints'], experience: 'some', weekSeen: true, place: 'home', kit: ['dumbbells', 'bench'],
  care: ['knees'], worse: 'no', age: '60s', reminder: 'morning',
};

/** The example answers a person would have given by the time they reach a screen, with that screen's own answer in place. */
export function demoAt(step: Step): Answers {
  const reached = STEPS.indexOf(step);
  const by = (asked: Step) => reached >= STEPS.indexOf(asked);
  return {
    ...INITIAL,
    ...(reached > STEPS.indexOf('goals') ? { goals: DEMO.goals } : {}),
    ...(by('experience') ? { experience: DEMO.experience } : {}),
    ...(by('week') ? { weekSeen: true } : {}),
    ...(by('place') ? { place: DEMO.place, kit: DEMO.kit } : {}),
    ...(by('care') ? { care: DEMO.care, worse: DEMO.worse } : {}),
    ...(by('body') ? { age: DEMO.age } : {}),
    ...(by('save') ? { reminder: DEMO.reminder } : {}),
  };
}

export const MAX_GOALS = 3;

export const GOALS: readonly { id: Goal; title: string; flower: FlowerKind; flowerName: string; grew: string }[] = [
  { id: 'everyday', title: 'Everyday strength', flower: 'sunflower', flowerName: 'Sunflower', grew: 'for stairs, shopping bags and getting up off the floor.' },
  { id: 'joints', title: 'Move with more ease', flower: 'bellflower', flowerName: 'Bellflower', grew: 'for steady, unhurried work your joints can get used to.' },
  { id: 'people', title: 'Keep up with family', flower: 'poppy', flowerName: 'Poppy', grew: 'for long walks, full days out and the people you love.' },
  { id: 'muscle', title: 'Build muscle', flower: 'dahlia', flowerName: 'Dahlia', grew: 'for strength that adds up, layer by layer.' },
  { id: 'restart', title: 'Ease back in', flower: 'tulip', flowerName: 'Tulip', grew: 'for a fresh start. Tulips come back too.' },
];

export const EXPERIENCES: readonly { id: Experience; title: string; detail: string; grew: string }[] = [
  { id: 'new', title: 'New to this', detail: 'We’ll show you every movement', grew: 'Young stems and two sets of each movement. Plenty of room to grow.' },
  { id: 'some', title: 'Some, on and off', detail: 'You know a few movements', grew: 'Taller stems, deeper roots. We’ll begin a little lighter than you remember.' },
  { id: 'regular', title: 'Most weeks', detail: 'Ready for a bit more', grew: 'Tall stems on deep roots. Your first plan has three full sets.' },
];

export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const DAY_LETTER = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export const MINUTES: readonly { minutes: Minutes; moves: number }[] = [
  { minutes: 20, moves: 4 }, { minutes: 30, moves: 5 }, { minutes: 45, moves: 7 },
];

export const PLACES: readonly { id: Place; title: string; grew: string }[] = [
  { id: 'home', title: 'At home', grew: 'A cottage. Every movement fits in a living room.' },
  { id: 'gym', title: 'At a gym', grew: 'A glasshouse. Your plan can use the weights there.' },
  { id: 'outdoors', title: 'Outdoors', grew: 'A stand of trees. A park bench is all the kit you need.' },
];

export const KITS: readonly { id: Kit; title: string; grew: string }[] = [
  { id: 'dumbbells', title: 'Dumbbells', grew: 'Two smooth stones, for your dumbbells.' },
  { id: 'kettlebell', title: 'Kettlebell', grew: 'A watering can, for your kettlebell.' },
  { id: 'bands', title: 'Bands', grew: 'A climbing vine, for your bands.' },
  { id: 'bench', title: 'Sturdy chair or bench', grew: 'A garden seat, for your chair or bench.' },
  { id: 'body', title: 'Just me', grew: 'Butterflies. No kit needed at all.' },
];

export const CARE_AREAS: readonly { id: CareArea; title: string; noun: string }[] = [
  { id: 'knees', title: 'Knees', noun: 'knees' },
  { id: 'back', title: 'Lower back', noun: 'lower back' },
  { id: 'hips', title: 'Hips', noun: 'hips' },
  { id: 'shoulders', title: 'Shoulders', noun: 'shoulders' },
  { id: 'neck', title: 'Neck', noun: 'neck' },
  { id: 'wrists', title: 'Wrists or elbows', noun: 'wrists or elbows' },
  { id: 'ankles', title: 'Ankles or feet', noun: 'ankles or feet' },
  { id: 'balance', title: 'Balance', noun: 'balance' },
];

export const AGES: readonly { id: AgeBand; title: string }[] = [
  { id: 'under40', title: 'Under 40' }, { id: '40s', title: '40s' }, { id: '50s', title: '50s' }, { id: '60s', title: '60s' }, { id: '70plus', title: '70 or over' },
];

export const REMINDERS: readonly { id: Reminder; title: string }[] = [
  { id: 'morning', title: 'Morning' }, { id: 'evening', title: 'Evening' }, { id: 'none', title: 'No, thanks' },
];

/* ---------------- changing answers ---------------- */

export function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}

/** Up to three goals. A fourth replaces the most recent, so a tap always does something you can see. */
export function toggleGoal(list: readonly Goal[], goal: Goal): Goal[] {
  if (list.includes(goal)) return list.filter((value) => value !== goal);
  return list.length < MAX_GOALS ? [...list, goal] : [...list.slice(0, MAX_GOALS - 1), goal];
}

/** "Just me" clears the kit; choosing any kit clears "Just me". */
export function toggleKit(list: readonly Kit[], item: Kit): Kit[] {
  if (item === 'body') return list.includes('body') ? [] : ['body'];
  return toggle(list.filter((value) => value !== 'body'), item);
}

export function dayCount(answers: Answers): number {
  return answers.days.filter(Boolean).length;
}

/** Plain words about the chosen days. */
export function weekWords(answers: Answers): string {
  const count = dayCount(answers);
  if (count === 0) return 'Tap a day to plant it. Two or three is a lovely start.';
  const total = `${count} ${count === 1 ? 'day' : 'days'} a week, ${count * answers.minutes} minutes in all.`;
  if (count === 1) return `${total} One day is a real start.`;
  if (count > 4) return `${total} That’s a lot to begin with. Three leaves more time to rest, and you can add days later.`;
  const touching = answers.days.some((on, i) => on && answers.days[(i + 1) % 7]);
  return touching ? `${total} Two of them touch, so the second changes which movements lead.` : `${total} There’s a rest day between each one.`;
}

export type Ready = Readonly<{ ready: boolean; reason?: string }>;

/** Whether the main button is available on a step, and what is missing in plain words. */
export function stepReady(step: Step, answers: Answers): Ready {
  switch (step) {
    case 'goals': return answers.goals.length ? { ready: true } : { ready: false, reason: 'Tap a seed to plant it.' };
    case 'experience': return answers.experience ? { ready: true } : { ready: false, reason: 'Tap the one that sounds most like you.' };
    case 'week': return dayCount(answers) ? { ready: true } : { ready: false, reason: 'Tap at least one day.' };
    case 'place':
      if (!answers.place) return { ready: false, reason: 'Tap where you’ll train.' };
      return answers.place === 'gym' || answers.kit.length ? { ready: true } : { ready: false, reason: 'Tap what you have, or “Just me”.' };
    case 'care': return answers.care.length || answers.careNone ? { ready: true } : { ready: false, reason: 'Tap an area, or “Nothing right now”.' };
    case 'care-check': return answers.worse ? { ready: true } : { ready: false, reason: 'Tap an answer so we know how careful to be.' };
    default: return { ready: true };
  }
}

/** The step after this one. Care branches: areas lead to the check, and anything but "no" leads to the pause. */
export function nextStep(step: Step, answers: Answers): Step {
  if (step === 'care') return answers.care.length ? 'care-check' : 'body';
  if (step === 'care-check') return answers.worse === 'no' ? 'body' : 'care-pause';
  const index = STEPS.indexOf(step);
  return STEPS[Math.min(STEPS.length - 1, index + 1)];
}

/* ---------------- the plan ---------------- */

export type MoveId = 'squat' | 'hinge' | 'push' | 'row' | 'calf' | 'march' | 'carry';

/** One set. `load` is ready to show: "Bodyweight", "3 kg each hand", "Light band". */
export type PlannedSet = Readonly<{ reps: string; load: string }>;

export type Move = Readonly<{
  id: MoveId;
  name: string;
  /** Which drawing shows it (plan/figures.ts). */
  figure: FigureId;
  sets: readonly PlannedSet[];
  cues: readonly string[];
  /** One sentence: why this is in the plan, or how it was changed for this person. */
  why: string;
  /** Set when an answer changed the movement: "Easier on your knees". */
  eased?: string;
  /** Names it can be swapped for, this one first. */
  options: readonly string[];
}>;

export type FigureId = 'sit-to-stand' | 'squat' | 'hinge' | 'counter-push-up' | 'push-up' | 'press' | 'row' | 'band-row' | 'squeeze' | 'calf-raise' | 'march' | 'carry';

export type Workout = Readonly<{
  /** 0 to 6, Monday first. */
  day: number;
  name: string;
  minutes: Minutes;
  warmUp: number;
  moves: readonly Move[];
  /** Movements held back until a sore area has been checked. */
  resting: readonly string[];
}>;

type Variant = Readonly<{ name: string; figure: FigureId; loaded: 'weight' | 'band' | 'none'; cues: readonly string[]; why: string }>;

const V = {
  sitToStand: {
    name: 'Sit to stand', figure: 'sit-to-stand', loaded: 'none', why: 'The movement you use every time you leave a chair.',
    cues: ['Sit near the front of a sturdy chair, feet under your knees.', 'Lean forward a little and stand up tall.', 'Lower slowly until you touch the seat.'],
  },
  sitToStandLoaded: {
    name: 'Sit to stand with a weight', figure: 'sit-to-stand', loaded: 'weight', why: 'Standing up from a seat, with a little extra to lift.',
    cues: ['Hold the weight close to your chest.', 'Push through your whole foot to stand.', 'Lower slowly until you touch the seat.'],
  },
  squat: {
    name: 'Squat', figure: 'squat', loaded: 'none', why: 'Strong legs for stairs, floors and low shelves.',
    cues: ['Feet about shoulder width apart.', 'Sit back and down, as far as feels good.', 'Push the floor away to stand.'],
  },
  goblet: {
    name: 'Goblet squat', figure: 'squat', loaded: 'weight', why: 'Strong legs for stairs, floors and low shelves.',
    cues: ['Hold the weight close to your chest.', 'Sit back and down, as far as feels good.', 'Push the floor away to stand.'],
  },
  hingeDrill: {
    name: 'Hip hinge', figure: 'hinge', loaded: 'none', why: 'Teaches your hips to do the lifting when you pick things up.',
    cues: ['Soften your knees and rest your hands on your thighs.', 'Send your hips back, as if closing a car door.', 'Stand tall again.'],
  },
  deadlift: {
    name: 'Romanian deadlift', figure: 'hinge', loaded: 'weight', why: 'Teaches your hips to do the lifting when you pick things up.',
    cues: ['Keep the weight close to your legs.', 'Send your hips back with soft knees.', 'Stop at your shins, then stand tall.'],
  },
  counter: {
    name: 'Counter push-up', figure: 'counter-push-up', loaded: 'none', why: 'Pushing strength for doors, prams and getting up.',
    cues: ['Hands on a solid counter, a little wider than your shoulders.', 'Lower your chest towards the edge.', 'Press away until your arms are long.'],
  },
  pushUp: {
    name: 'Push-up', figure: 'push-up', loaded: 'none', why: 'Pushing strength for doors, prams and getting up.',
    cues: ['Make one long line from head to heels.', 'Lower with control.', 'Press the floor away.'],
  },
  press: {
    name: 'Standing press', figure: 'press', loaded: 'weight', why: 'For lifting things on to a high shelf.',
    cues: ['Start with the weights at your shoulders.', 'Press up until your arms are long.', 'Lower slowly, ribs down.'],
  },
  row: {
    name: 'Bent-over row', figure: 'row', loaded: 'weight', why: 'Pulling strength for bags, gates and good posture.',
    cues: ['Hips back, chest long.', 'Pull your elbow towards your back pocket.', 'Lower slowly.'],
  },
  bandRow: {
    name: 'Band row', figure: 'band-row', loaded: 'band', why: 'Pulling strength for bags, gates and good posture.',
    cues: ['Loop the band around something that can’t move.', 'Pull your elbows back past your ribs.', 'Let it return slowly.'],
  },
  squeeze: {
    name: 'Shoulder blade squeeze', figure: 'squeeze', loaded: 'none', why: 'Wakes up the muscles between your shoulder blades. No kit needed.',
    cues: ['Stand tall with your elbows bent.', 'Draw your elbows back and squeeze.', 'Hold for one breath, then let go.'],
  },
  calf: {
    name: 'Calf raise', figure: 'calf-raise', loaded: 'none', why: 'Steady ankles for uneven paths.',
    cues: ['Rest a hand on a wall or worktop.', 'Rise on to the balls of your feet.', 'Lower slowly.'],
  },
  march: {
    name: 'Slow march', figure: 'march', loaded: 'none', why: 'Balance and a steady middle, one leg at a time.',
    cues: ['Stand tall beside something solid.', 'Lift one knee to a comfortable height.', 'Place it down quietly, then change sides.'],
  },
  carry: {
    name: 'Suitcase carry', figure: 'carry', loaded: 'weight', why: 'It’s carrying the shopping, on purpose.',
    cues: ['Hold the weight at your side.', 'Walk tall, without leaning.', 'Change hands halfway.'],
  },
  tallWalk: {
    name: 'Tall walk', figure: 'carry', loaded: 'none', why: 'Practises walking tall, with your middle switched on.',
    cues: ['Lift the top of your head.', 'Take slow, even steps.', 'Let your arms swing.'],
  },
} as const satisfies Record<string, Variant>;

/** Areas each movement asks something of. A sore area that needs checking rests these. */
const LOADS: Readonly<Record<MoveId, readonly CareArea[]>> = {
  squat: ['knees', 'hips'], hinge: ['back', 'hips'], push: ['shoulders', 'wrists', 'neck'], row: ['shoulders', 'back', 'wrists', 'neck'],
  calf: ['ankles', 'balance'], march: ['balance', 'hips', 'knees'], carry: ['back', 'shoulders', 'wrists', 'ankles', 'neck', 'balance'],
};

/** Most useful first, so shorter sessions keep the essentials. */
const ORDER: Readonly<Record<'a' | 'b', readonly MoveId[]>> = {
  a: ['squat', 'push', 'row', 'calf', 'march', 'hinge', 'carry'],
  b: ['hinge', 'row', 'push', 'march', 'squat', 'calf', 'carry'],
};
export const WORKOUT_NAMES = { a: 'Stand and push', b: 'Hinge and pull' } as const;

function variants(id: MoveId, answers: Answers): { list: readonly Variant[]; eased?: string } {
  const has = (kit: Kit) => answers.kit.includes(kit) || (answers.place === 'gym' && kit !== 'body');
  const weight = has('dumbbells') || has('kettlebell');
  const care = (area: CareArea) => answers.care.includes(area);
  const fresh = answers.experience === 'new' || answers.experience === null;
  switch (id) {
    case 'squat':
      if (care('knees')) return { list: weight && !fresh ? [V.sitToStandLoaded, V.sitToStand] : [V.sitToStand, V.squat], eased: 'To a seat, so your knees choose the depth' };
      if (care('hips')) return { list: [V.sitToStand, V.squat], eased: 'To a seat, for a range your hips like' };
      if (fresh) return { list: weight ? [V.sitToStand, V.goblet, V.squat] : [V.sitToStand, V.squat] };
      return { list: weight ? [V.goblet, V.squat, V.sitToStandLoaded] : [V.squat, V.sitToStand] };
    case 'hinge':
      if (care('back')) return { list: weight ? [V.hingeDrill, V.deadlift] : [V.hingeDrill], eased: 'No weight to begin with, for your lower back' };
      return { list: !weight ? [V.hingeDrill] : fresh ? [V.hingeDrill, V.deadlift] : [V.deadlift, V.hingeDrill] };
    case 'push': {
      if (care('wrists')) return { list: weight ? [V.press, V.counter] : [V.counter], eased: weight ? 'Straight wrists, no leaning on your hands' : 'Hands high, so less weight goes through your wrists' };
      if (care('shoulders') || care('neck')) return { list: [V.counter], eased: `Hands high, a comfortable range for your ${care('shoulders') ? 'shoulders' : 'neck'}` };
      if (answers.experience === 'regular') return { list: weight ? [V.pushUp, V.press, V.counter] : [V.pushUp, V.counter] };
      return { list: weight ? [V.counter, V.press, V.pushUp] : [V.counter, V.pushUp] };
    }
    case 'row': {
      const upright = has('bands') ? [V.bandRow, V.squeeze] : [V.squeeze];
      if (care('back')) return { list: upright, eased: 'Standing tall, so your lower back can rest' };
      if (has('bands') && !weight) return { list: [V.bandRow, V.squeeze] };
      return { list: weight ? [V.row, ...upright] : upright };
    }
    case 'calf': return { list: [V.calf], eased: care('balance') || care('ankles') ? 'Both hands on something solid' : undefined };
    case 'march': return { list: [V.march], eased: care('balance') ? 'One hand on a worktop the whole time' : undefined };
    default: return { list: weight && !care('back') ? [V.carry, V.tallWalk] : [V.tallWalk] };
  }
}

/** A light starting guess per hand. It is only ever a suggestion, and the plan says so. */
const START_WEIGHT: Readonly<Record<Unit, Readonly<Record<Experience, readonly [number, number]>>>> = {
  kg: { new: [2, 3], some: [4, 5], regular: [8, 10] },
  lb: { new: [5, 8], some: [8, 10], regular: [18, 20] },
};

function setsFor(variant: Variant, id: MoveId, answers: Answers): PlannedSet[] {
  const experience = answers.experience ?? 'new';
  const count = answers.minutes === 20 || experience === 'new' ? 2 : 3;
  const base = experience === 'new' ? 8 : 10;
  const [light, next] = START_WEIGHT[answers.unit][experience];
  return Array.from({ length: count }, (_, i) => {
    const last = i === count - 1;
    const reps = id === 'carry' ? '30 steps' : id === 'march' ? `${experience === 'new' ? 6 : 8} each side` : `${last && count === 3 ? base - 2 : base} reps`;
    // The first set is a touch lighter; the ones after it step up.
    const load = variant.loaded === 'weight' ? `${i === 0 ? light : next} ${answers.unit}` : variant.loaded === 'band' ? 'Light band' : 'Bodyweight';
    return { reps, load };
  });
}

function buildMove(id: MoveId, answers: Answers): Move {
  const { list, eased } = variants(id, answers);
  const chosen = list[(answers.swaps[id] ?? 0) % list.length];
  return {
    id, name: chosen.name, figure: chosen.figure, sets: setsFor(chosen, id, answers), cues: chosen.cues, why: chosen.why,
    ...(eased ? { eased } : {}), options: list.map((variant) => variant.name),
  };
}

export function warmUpMinutes(answers: Answers): number {
  return answers.age === '60s' || answers.age === '70plus' ? 8 : 5;
}

export function movesPerSession(minutes: Minutes): number {
  return MINUTES.find((option) => option.minutes === minutes)?.moves ?? 5;
}

/** Pain that is new, severe, getting worse, or unclear: movements that load the area rest until it is checked. */
export function needsCheck(answers: Answers): boolean {
  return answers.care.length > 0 && (answers.worse === 'yes' || answers.worse === 'unsure');
}

/** The week's workouts in day order, taking turns between two full-body sessions. */
export function buildWeek(answers: Answers): Workout[] {
  const count = movesPerSession(answers.minutes);
  const resting = (id: MoveId) => needsCheck(answers) && LOADS[id].some((area) => answers.care.includes(area));
  let turn = 0;
  return answers.days.flatMap((on, day) => {
    if (!on) return [];
    const kind = turn % 2 === 0 ? 'a' : 'b';
    turn += 1;
    const order = ORDER[kind];
    return [{
      day, name: WORKOUT_NAMES[kind], minutes: answers.minutes, warmUp: warmUpMinutes(answers),
      moves: order.filter((id) => !resting(id)).slice(0, count).map((id) => buildMove(id, answers)),
      resting: order.filter(resting).map((id) => buildMove(id, answers).name),
    }];
  });
}

export function careList(answers: Answers): string {
  const nouns = CARE_AREAS.filter((area) => answers.care.includes(area.id)).map((area) => area.noun);
  if (nouns.length <= 1) return nouns.join('');
  return `${nouns.slice(0, -1).join(', ')} and ${nouns[nouns.length - 1]}`;
}

export function daysSentence(answers: Answers): string {
  const names = DAY_NAMES.filter((_, i) => answers.days[i]);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** The plan's reason in two or three plain sentences, from the person's own answers. */
export function planReason(answers: Answers): string {
  const goal = GOALS.find((option) => option.id === answers.goals[0]);
  const lead: Record<Goal, string> = {
    everyday: 'You want everyday strength, so it starts with standing up, pushing, pulling and carrying.',
    joints: 'You want to move with more ease, so everything is slow, steady and in a range that feels good.',
    people: 'You want to keep up with your people, so it works your legs, your balance and your carrying.',
    muscle: 'You want to build muscle, so every session trains your whole body and leaves room to add more.',
    restart: 'You’re coming back after a break, so it starts lighter than you might expect. That’s on purpose.',
  };
  const count = dayCount(answers);
  const start = answers.experience === 'regular' ? 'Three sets suit how often you already train.'
    : answers.experience === 'some' ? 'It begins lighter than you may remember, so week one feels good.' : 'Two sets of each is plenty while you learn.';
  return `${goal ? lead[goal.id] : 'It’s a gentle whole-body start.'} ${start} ${count > 1 ? `${daysSentence(answers)} give you time to rest in between.` : ''}`.trim();
}

/* ---------------- answers into garden ---------------- */

const LIGHT: Readonly<Record<Step, number>> = {
  welcome: 0.1, look: 0.12, goals: 0.24, experience: 0.36, week: 0.48, place: 0.6, care: 0.7, 'care-check': 0.7, 'care-pause': 0.7, body: 0.82,
  plan: 1, 'first-workout': 1, 'first-set': 1, save: 1,
};
/** Where the first one, two or three flowers stand before the week has been chosen: in the middle, then either side. */
const FIRST_SPOTS = [0, 2, 4] as const;
const CLOSED = 0.4;

export function gardenFor(answers: Answers, step: Step, options: { bloomed?: readonly number[]; fullness?: number } = {}): GardenState {
  const plots = answers.weekSeen ? answers.days : answers.days.map((_, i) => (FIRST_SPOTS as readonly number[]).indexOf(i) !== -1
    && (FIRST_SPOTS as readonly number[]).indexOf(i) < answers.goals.length);
  const vigour = answers.experience === 'regular' ? 3 : answers.experience === 'some' ? 2 : answers.experience === 'new' ? 1 : 0;
  return {
    ...EMPTY_GARDEN,
    flowers: answers.goals.map((goal) => GOALS.find((option) => option.id === goal)?.flower ?? 'sunflower'),
    vigour, plots,
    leaves: answers.weekSeen ? movesPerSession(answers.minutes) : 0,
    place: answers.place, kit: answers.place === 'gym' ? answers.kit.filter((kit) => kit !== 'body') : answers.kit,
    canes: answers.care.length,
    water: answers.age === null ? 0 : warmUpMinutes(answers) > 5 ? 2 : 1,
    visitor: answers.reminder === 'morning' ? 'robin' : answers.reminder === 'evening' ? 'fireflies' : null,
    light: LIGHT[step],
    bloom: plots.map((on, i) => options.bloomed?.[i] ?? (on ? CLOSED : 0)),
    fullness: options.fullness ?? 0,
  };
}

/** The look-ahead on the plan: how the same garden stands after each week, if every session in it is done. */
export function lookAhead(answers: Answers, week: 0 | 1 | 2 | 3 | 4): { bloomed: number[]; fullness: number } {
  return { bloomed: answers.days.map((on) => (on ? (week === 0 ? CLOSED : Math.min(1, 0.7 + week * 0.1)) : 0)), fullness: week / 4 };
}

/* ---------------- short explanations ---------------- */

export type WhyId = 'movement' | 'garden' | 'look' | 'goals' | 'experience' | 'week' | 'place' | 'care' | 'body' | 'plan' | 'save';
export type Why = Readonly<{ title: string; body: readonly string[]; source?: Readonly<{ label: string; url: string }> }>;

const CDC_ADULTS = { label: 'CDC, Adult Activity: An Overview', url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html' } as const;

export const WHY: Readonly<Record<WhyId, Why>> = {
  movement: {
    title: 'Why movement matters',
    body: [
      'The CDC describes a general target for adults of 150 minutes of moderate activity a week, with muscle-strengthening activity on at least two days.',
      'That’s guidance for everyone, not a rule for where you begin. Your plan starts smaller and grows at your pace.',
    ],
    source: CDC_ADULTS,
  },
  garden: {
    title: 'Why a garden?',
    body: ['Each answer plants something, and each part stands for something real in your plan.', 'Later, finished sets open petals and finished workouts open flowers. If you miss a day, nothing wilts.'],
  },
  look: { title: 'About these two looks', body: ['“Easier to see” uses larger words, stronger contrast and a simpler picture. Everything else is the same.', 'You can switch at any time with the Aa button at the top.'] },
  goals: { title: 'Why we ask this', body: ['Your first choice decides which movements lead each workout and how we explain them.', 'Pick up to three. You can replant any time.'] },
  experience: { title: 'Why we ask this', body: ['It sets how many sets you start with and how light the first weights are.', 'There’s no wrong answer. If the first week feels too easy or too hard, the plan can change.'] },
  week: {
    title: 'How many days is enough?',
    body: ['For adults in general, the CDC describes muscle-strengthening activity on at least two days a week. You can begin with less.', 'A rest day between workouts gives you time to recover, so we suggest spreading them out.'],
    source: CDC_ADULTS,
  },
  place: { title: 'Why we ask this', body: ['We only choose movements you can do with what’s around you.', 'A sturdy chair and a worktop are enough for a full first plan.'] },
  care: {
    title: 'Why we ask this',
    body: ['So we can change or leave out movements that ask a lot of a sore spot. It’s optional, and it isn’t a diagnosis.', 'In this preview your answer stays on this screen. In the app it’s saved with your account, and you can change it there.'],
  },
  body: {
    title: 'Why we ask this',
    body: ['Your age range sets one thing: how long your warm-up is. You can skip it.', 'We don’t ask for your height or weight, because nothing in your first plan uses them.'],
  },
  plan: { title: 'How this plan was made', body: ['Every part comes from your answers. Tap a part of the garden key to see which one.', 'Weights are a light starting guess. Check them before you begin, and change anything you like.', 'Form gives general fitness information, not medical advice.'] },
  save: { title: 'What saving does', body: ['Saving creates your account, so your plan, garden and history can follow you to another phone.', 'Until then, your answers stay on this phone.'] },
};

/** Shown whenever pain needs checking. Wording carried over unchanged from the current onboarding. */
export const URGENT_SIGNS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;
