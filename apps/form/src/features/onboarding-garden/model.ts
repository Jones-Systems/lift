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
  { id: 'restart', title: 'Ease back in', flower: 'tulip', flowerName: 'Tulip', grew: 'for a steady return after time away.' },
];

export const EXPERIENCES: readonly { id: Experience; title: string; detail: string; grew: string }[] = [
  { id: 'new', title: 'New to this', detail: 'We’ll show you every movement', grew: 'Shorter stems for now: two sets of each movement, with room to build.' },
  { id: 'some', title: 'Some, on and off', detail: 'You know a few movements', grew: 'Taller stems. We’ll begin a little lighter than you remember.' },
  { id: 'regular', title: 'Most weeks', detail: 'Ready for a bit more', grew: 'Tall stems, wide roots. Up to three sets of each movement.' },
];

export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const DAY_LETTER = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export const MINUTES: readonly { minutes: Minutes; moves: number }[] = [
  { minutes: 20, moves: 4 }, { minutes: 30, moves: 5 }, { minutes: 45, moves: 7 },
];

export const PLACES: readonly { id: Place; title: string; grew: string }[] = [
  { id: 'home', title: 'At home', grew: 'Home it is. Every movement fits in a living room.' },
  { id: 'gym', title: 'At a gym', grew: 'A glasshouse, for the gym. Your plan can use the weights there.' },
  { id: 'outdoors', title: 'Outdoors', grew: 'Open air. A park bench is all the kit you need.' },
];

export const KITS: readonly { id: Kit; title: string; grew: string }[] = [
  { id: 'dumbbells', title: 'Dumbbells', grew: 'Dumbbells added. In the garden, a pair of stones.' },
  { id: 'kettlebell', title: 'Kettlebell', grew: 'Kettlebell added. In the garden, a watering can.' },
  { id: 'bands', title: 'Bands', grew: 'Bands added. In the garden, a climbing vine.' },
  { id: 'bench', title: 'Sturdy chair or bench', grew: 'Chair or bench added. In the garden, a seat.' },
  { id: 'body', title: 'Just me', grew: 'No kit needed. Every movement uses your bodyweight.' },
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
  if (count === 0) return 'Choose a day to begin. Two or three is a good start.';
  const total = `${count} ${count === 1 ? 'day' : 'days'} a week, ${count * answers.minutes} minutes in all.`;
  if (count === 1) return `${total} One day is a real start.`;
  if (count > 4) return `${total} That’s a lot to begin with. Three leaves more time to rest, and you can add days later.`;
  const touching = answers.days.some((on, i) => on && i < 6 && answers.days[i + 1]);
  if (!touching && answers.days[6] && answers.days[0]) return `${total} Sunday runs into Monday. Move one if you’d like a rest between.`;
  return touching ? `${total} Where days touch, the second starts with different movements.` : `${total} There’s a rest day between each one.`;
}

export type Ready = Readonly<{ ready: boolean; reason?: string }>;

/** Whether the main button is available on a step, and what is missing in plain words. */
export function stepReady(step: Step, answers: Answers): Ready {
  switch (step) {
    case 'goals': return answers.goals.length ? { ready: true } : { ready: false, reason: 'Choose at least one' };
    case 'experience': return answers.experience ? { ready: true } : { ready: false, reason: 'Choose the closest one' };
    case 'week': return dayCount(answers) ? { ready: true } : { ready: false, reason: 'Choose at least one day' };
    case 'place':
      if (!answers.place) return { ready: false, reason: 'Choose a place' };
      return answers.place === 'gym' || answers.kit.length ? { ready: true } : { ready: false, reason: 'Choose kit, or “Just me”' };
    case 'care': return answers.care.length || answers.careNone ? { ready: true } : { ready: false, reason: 'Choose an answer' };
    case 'care-check': return answers.worse ? { ready: true } : { ready: false, reason: 'Choose an answer' };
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

export type FigureId = 'sit-to-stand' | 'squat' | 'hinge' | 'counter-push-up' | 'bench-push-up' | 'push-up' | 'press' | 'row' | 'band-row' | 'squeeze' | 'calf-raise' | 'march' | 'carry';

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
    cues: ['Sit near the front of a sturdy seat, feet under your knees.', 'Lean forward a little and stand up tall.', 'Lower slowly until you touch the seat.'],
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
  benchPush: {
    name: 'Bench push-up', figure: 'bench-push-up', loaded: 'none', why: 'Pushing strength for doors, prams and getting up.',
    cues: ['Hands on the edge of something solid and low that can’t slide.', 'Lower your chest towards the edge.', 'Press away until your arms are long.'],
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
    name: 'Shoulder blade squeeze', figure: 'squeeze', loaded: 'none', why: 'Wakes up the muscles between your shoulder blades.',
    cues: ['Stand tall with your elbows bent.', 'Draw your elbows back and squeeze.', 'Hold for one breath, then let go.'],
  },
  calf: {
    name: 'Calf raise', figure: 'calf-raise', loaded: 'none', why: 'Steady ankles for uneven paths.',
    cues: ['Rest a hand on something solid.', 'Rise on to the balls of your feet.', 'Lower slowly.'],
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
  squat: ['knees', 'hips'], hinge: ['back', 'hips', 'knees'], push: ['shoulders', 'wrists', 'neck'], row: ['shoulders', 'back', 'wrists', 'neck'],
  calf: ['ankles', 'balance'], march: ['balance', 'hips', 'knees'], carry: ['knees', 'hips', 'back', 'shoulders', 'wrists', 'ankles', 'neck', 'balance'],
};

/** What comes first in each of the two sessions, by main goal. Shorter sessions keep the start of the list. */
const ORDER: Readonly<Record<Goal, Readonly<Record<'a' | 'b', readonly MoveId[]>>>> = {
  everyday: { a: ['squat', 'push', 'row', 'carry', 'calf', 'march', 'hinge'], b: ['hinge', 'row', 'push', 'march', 'squat', 'calf', 'carry'] },
  joints: { a: ['squat', 'march', 'push', 'row', 'calf', 'hinge', 'carry'], b: ['hinge', 'row', 'calf', 'march', 'push', 'squat', 'carry'] },
  people: { a: ['squat', 'carry', 'push', 'march', 'row', 'calf', 'hinge'], b: ['hinge', 'march', 'row', 'carry', 'squat', 'push', 'calf'] },
  muscle: { a: ['squat', 'push', 'row', 'hinge', 'carry', 'calf', 'march'], b: ['hinge', 'row', 'squat', 'push', 'carry', 'calf', 'march'] },
  restart: { a: ['squat', 'row', 'push', 'march', 'calf', 'hinge', 'carry'], b: ['hinge', 'push', 'march', 'row', 'squat', 'calf', 'carry'] },
};

/** A workout is named after the two movements it really opens with. */
const NAME_WORD: Readonly<Record<MoveId, string>> = { squat: 'Stand', hinge: 'Hinge', push: 'Push', row: 'Pull', calf: 'Rise', march: 'Balance', carry: 'Carry' };
function workoutName(moves: readonly Move[]): string {
  const words = moves.slice(0, 2).map((move) => (move.name === V.tallWalk.name ? 'Walk' : NAME_WORD[move.id]));
  return words.length ? [words[0], ...words.slice(1).map((word) => word.toLowerCase())].join(' and ') : 'On hold';
}

/** One way of doing a movement, with the reason it suits a sore area. The reason belongs to the variant, so a swap never keeps an untrue one. */
type Choice = Readonly<{ v: Variant; eased?: string }>;

/** Only offers versions that suit the kit, the place and every area to go easy on. */
function choices(id: MoveId, answers: Answers): readonly Choice[] {
  const has = (kit: Kit) => answers.kit.includes(kit) || (answers.place === 'gym' && kit !== 'body');
  const weight = has('dumbbells') || has('kettlebell');
  const care = (...areas: CareArea[]) => areas.find((area) => answers.care.includes(area));
  const noun = (area: CareArea) => CARE_AREAS.find((option) => option.id === area)?.noun ?? area;
  const fresh = answers.experience === 'new' || answers.experience === null;
  const plain = (...list: Variant[]): Choice[] => list.map((v) => ({ v }));
  const eased = (line: string, ...list: Variant[]): Choice[] => list.map((v) => ({ v, eased: line }));
  switch (id) {
    case 'squat': {
      const sore = care('knees', 'hips', 'back', 'balance');
      if (sore) {
        const light = !weight || fresh || sore !== 'knees' || care('hips', 'back', 'balance');
        return eased(sore === 'balance' ? 'To a seat, with something solid behind you' : `To a seat, so the range stays comfortable for your ${noun(sore)}`, ...(light ? [V.sitToStand] : [V.sitToStandLoaded, V.sitToStand]));
      }
      if (fresh) return plain(V.sitToStand, ...(weight ? [V.goblet] : []), V.squat);
      return plain(...(weight ? [V.goblet, V.squat, V.sitToStandLoaded] : [V.squat, V.sitToStand]));
    }
    case 'hinge': {
      const sore = care('back', 'hips');
      if (sore) return eased(`No weight, and a small range, for your ${noun(sore)}`, V.hingeDrill);
      return plain(...(!weight ? [V.hingeDrill] : fresh ? [V.hingeDrill, V.deadlift] : [V.deadlift, V.hingeDrill]));
    }
    case 'push': {
      const high = answers.place === 'outdoors' ? V.benchPush : V.counter;
      const sore = care('shoulders', 'neck');
      if (sore) return eased(`Hands raised, in a comfortable range for your ${noun(sore)}`, high);
      if (care('wrists')) {
        return [...(weight ? eased('Straight wrists, no leaning on your hands', V.press) : []), ...eased('Hands raised, so less weight goes through your wrists', high)];
      }
      const low = high === V.counter && has('bench') ? [V.benchPush] : [];
      const press = weight ? [V.press] : [];
      if (answers.experience === 'regular') return plain(V.pushUp, ...press, ...low, high);
      return fresh ? plain(high, ...low, ...press) : plain(...low, high, ...press, V.pushUp);
    }
    case 'row': {
      const upright = has('bands') ? [V.bandRow, V.squeeze] : [V.squeeze];
      const sore = care('back', 'shoulders', 'neck', 'wrists');
      if (sore === 'back') return eased('Standing tall, so your lower back can rest', ...upright);
      if (sore) return eased(`Light and upright, for your ${noun(sore)}`, ...(sore === 'wrists' ? [V.squeeze] : upright));
      if (has('bands') && !weight) return plain(V.bandRow, V.squeeze);
      return plain(...(weight ? [V.row] : []), ...upright);
    }
    case 'calf': return care('balance', 'ankles') ? eased('Both hands on something solid', V.calf) : plain(V.calf);
    case 'march': return care('balance') ? eased('One hand on something solid the whole time', V.march) : plain(V.march);
    default: {
      const sore = care('back', 'knees', 'hips', 'shoulders', 'neck', 'wrists', 'ankles', 'balance');
      if (weight && sore) return eased(`Nothing to hold, for your ${noun(sore)}`, V.tallWalk);
      return plain(...(weight ? [V.carry] : []), V.tallWalk);
    }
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
  const list = choices(id, answers);
  const { v, eased } = list[(answers.swaps[id] ?? 0) % list.length];
  return {
    id, name: v.name, figure: v.figure, sets: setsFor(v, id, answers), cues: v.cues, why: v.why,
    ...(eased ? { eased } : {}), options: list.map((choice) => choice.v.name),
  };
}

/** The easiest version of a movement, bodyweight only, for the one set someone can try before any warm-up. */
export function trialMove(id: MoveId, answers: Answers): Move {
  const bare: Record<MoveId, Variant> = {
    squat: V.sitToStand, hinge: V.hingeDrill, push: answers.place === 'outdoors' ? V.benchPush : V.counter, row: V.squeeze, calf: V.calf, march: V.march, carry: V.tallWalk,
  };
  const v = bare[id];
  const eased = choices(id, answers).find((choice) => choice.v === v)?.eased;
  const reps = id === 'carry' ? '30 steps' : id === 'march' ? '6 each side' : '8 reps';
  return { id, name: v.name, figure: v.figure, sets: [{ reps, load: 'Bodyweight' }], cues: v.cues, why: v.why, ...(eased ? { eased } : {}), options: [v.name] };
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
    const order = ORDER[answers.goals[0] ?? 'everyday'][kind];
    const moves = order.filter((id) => !resting(id)).slice(0, count).map((id) => buildMove(id, answers));
    return [{
      day, name: workoutName(moves), minutes: answers.minutes, warmUp: warmUpMinutes(answers), moves,
      resting: order.filter(resting).map((id) => buildMove(id, answers).name),
    }];
  });
}

/** Leaves on a stem: the movements really in a workout, after anything on hold has been taken out. */
export function leavesFor(answers: Answers): number {
  const week = buildWeek(answers);
  return week.length ? Math.max(...week.map((workout) => workout.moves.length)) : 0;
}

const joined = (words: readonly string[]): string => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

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
  const week = buildWeek(answers);
  const first = week.find((workout) => workout.moves.length);
  if (!first) return `Your movements are on hold until your ${careList(answers)} ${answers.care.length === 1 && !/s$/.test(careList(answers)) ? 'has' : 'have'} been checked.`;
  const doing: Record<MoveId, string> = {
    squat: 'standing up', hinge: 'bending from the hips', push: 'pushing', row: 'pulling', calf: 'rising on to your toes', march: 'balance', carry: 'carrying',
  };
  const opens = joined(first.moves.slice(0, 3).map((move) => (move.name === V.tallWalk.name ? 'walking tall' : doing[move.id])));
  const lead: Record<Goal, string> = {
    everyday: `You want everyday strength, so it begins with ${opens}.`,
    joints: `You want to move with more ease, so it begins with ${opens}, at a slow and steady pace.`,
    people: `You want to keep up with family, so it begins with ${opens}.`,
    muscle: `You want to build muscle, so the biggest movements come first: ${opens}.`,
    restart: `You’re easing back in, so it begins simply, with ${opens}.`,
  };
  const goal = answers.goals[0];
  const sets = first.moves[0].sets.length;
  const start = sets === 2 ? (answers.minutes === 20 && answers.experience !== 'new' ? 'Two sets of each keeps it to 20 minutes.' : 'Two sets of each is plenty while you learn.')
    : answers.experience === 'some' ? 'It begins lighter than you may remember, which leaves room to add.' : 'Three sets suit how often you already train.';
  const touching = week.some((workout) => answers.days[(workout.day + 1) % 7]);
  const rest = week.length < 2 ? '' : touching ? '' : `${daysSentence(answers)} give you time to rest in between.`;
  return `${goal ? lead[goal] : `It’s a steady whole-body start: ${opens}.`} ${start} ${rest}`.trim();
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
    leaves: answers.weekSeen ? leavesFor(answers) : 0,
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
      'The CDC’s guideline for adults is 150 minutes of moderate activity a week, with muscle-strengthening activity on at least two days.',
      'That’s guidance for everyone, not a rule for where you begin. Your plan starts from the days and minutes you choose.',
    ],
    source: CDC_ADULTS,
  },
  garden: {
    title: 'Why a garden?',
    body: ['Each answer adds something to the picture, and each part stands for something real in your plan.', 'Later, finished sets open petals and finished workouts open flowers. If you miss a day, nothing wilts.'],
  },
  look: { title: 'About these two looks', body: ['“Easier to see” uses larger words, stronger contrast and a simpler picture. Everything else is the same.', 'You can switch at any time with the Aa button at the top.'] },
  goals: { title: 'Why we ask this', body: ['Your first choice decides which movements come first in each workout.', 'Pick up to three. You can change them any time.'] },
  experience: { title: 'Why we ask this', body: ['It sets how many sets you start with and how light the first weights are.', 'There’s no wrong answer. If the first week feels too easy or too hard, the plan can change.'] },
  week: {
    title: 'How many days is enough?',
    body: ['For adults in general, the CDC describes muscle-strengthening activity on at least two days a week. You can begin with less.', 'A rest day between workouts gives you time to recover, so we suggest spreading them out.'],
    source: CDC_ADULTS,
  },
  place: { title: 'Why we ask this', body: ['We only choose movements you can do with what’s around you.', 'At home, a sturdy chair and a worktop are enough. Outdoors, a park bench does both jobs.'] },
  care: {
    title: 'Why we ask this',
    body: ['So we can change or leave out movements that ask a lot of a sore spot. It’s optional, and it isn’t a diagnosis.', 'Your plan keeps the change. Your answer itself is only saved with your account if you tick the box at the end.'],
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
