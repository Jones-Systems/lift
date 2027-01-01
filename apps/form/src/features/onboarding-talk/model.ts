// What onboarding needs to know, how each answer reads back as a sentence, and the first plan
// those words build. Pure data and functions; fictional and local, nothing is saved or sent.
import { movementById } from '../../movements/data/movements';
import { leftOutBy, spotsFrom } from '../../whole/core/care';
import type { InjuryArea } from '../onboarding/model';

export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type DayKey = (typeof DAY_KEYS)[number];

/** Topics that can appear as a word in the sentence. */
export type SlotId = 'goal' | 'experience' | 'days' | 'minutes' | 'place' | 'gear' | 'care' | 'age';
/** One question at a time, in this order. `gear` is part of `place`; `look` changes the app, not the plan. */
export const TURNS = ['goal', 'look', 'experience', 'days', 'minutes', 'place', 'care', 'age'] as const;
export type TurnId = (typeof TURNS)[number];

export type Goal = 'family' | 'daily' | 'steady' | 'stronger' | 'muscle' | 'sore';
export type Experience = 'new' | 'returning' | 'regular';
export type Minutes = 15 | 20 | 30 | 45;
export type Place = 'home' | 'gym' | 'outdoors';
/** What there is to train with. The first six are the everyday ones; the rest are machines and larger things people own or find at a gym. */
export type Gear = 'none' | 'chair' | 'dumbbells' | 'kettlebell' | 'bands' | 'bench'
  | 'barbell' | 'rack' | 'cable' | 'trainer' | 'machines' | 'legpress' | 'smith' | 'pullup' | 'straps' | 'parkbars' | 'steps' | 'cardio' | 'full' | 'other';
/** Kinds of movement that can be hard or not possible. */
export type Limit = 'floor' | 'kneel' | 'lie' | 'overhead' | 'bend' | 'grip' | 'stand' | 'balance' | 'doctor';
export type How = 'cant' | 'help' | 'rather';
export type CareArea = 'knees' | 'back' | 'shoulders' | 'hips' | 'wrists' | 'neck' | 'ankles' | 'balance' | 'other';
export type Worsening = 'no' | 'yes' | 'unsure';
export type AgeBand = 'under40' | '40s' | '50s' | '60s' | '70s' | '80plus';

export type Care = Readonly<{
  /** `unasked` until the coach has an answer; `skipped` is never read as "none". */
  state: 'unasked' | 'none' | 'some' | 'skipped';
  areas: readonly CareArea[];
  /** Null until "is any of it new, severe or getting worse?" is answered. Never collapsed into "no". */
  worsening: Worsening | null;
  /** A health condition, a pregnancy or similar, in the person's own words: "my heart condition". Never treated as a sore spot. */
  condition?: string | null;
  /** Whether a doctor or nurse has agreed to exercise. Null until asked. Until it is true, no workout can be started here. */
  cleared?: boolean | null;
}>;
export const A_CONDITION = 'a health condition';
/** Someone who should have a word with their own doctor or nurse before starting. */
export const checkFirst = (a: Answers): boolean => a.care.state === 'some' && !!a.care.condition && a.care.cleared !== true;

export type Answers = Readonly<{
  goals: readonly Goal[];
  /** The person's own words for what they want, when they said it their way. */
  goalWords: string | null;
  experience: Experience | null;
  days: readonly DayKey[];
  minutes: Minutes | null;
  place: Place | null;
  /** Empty until asked; `['none']` is a real answer. A gym needs no list. */
  gear: readonly Gear[];
  care: Care;
  age: AgeBand | 'private' | null;
  name: string;
  /** Movements that are hard, not possible or not wanted. Missing means the person has none, or has not been asked. */
  limits?: Readonly<Partial<Record<Limit, How>>>;
  /** Movements the person chose instead of the coach's pick: pattern to movement id. */
  swaps: Readonly<Partial<Record<Pattern, string>>>;
}>;

export const NO_CARE: Care = { state: 'unasked', areas: [], worsening: null };
export const EMPTY: Answers = {
  goals: [], goalWords: null, experience: null, days: [], minutes: null, place: null, gear: [], care: NO_CARE, age: null, name: '', swaps: {},
};

export type Option<T extends string | number> = Readonly<{ id: T; /** On the button, in the person's own voice. */ say: string; /** In the sentence. */ phrase: string }>;

export const GOALS: readonly Option<Goal>[] = [
  { id: 'family', say: 'Keeping up with family', phrase: 'keeping up with my family' },
  { id: 'daily', say: 'Stairs, bags, getting up', phrase: 'stairs, bags and getting up easily' },
  { id: 'steady', say: 'Staying steady on my feet', phrase: 'staying steady on my feet' },
  { id: 'stronger', say: 'Getting stronger', phrase: 'getting stronger' },
  { id: 'muscle', say: 'Building muscle', phrase: 'building muscle' },
  { id: 'sore', say: 'Less pain getting in the way', phrase: 'moving with less pain in the way' },
];
export const EXPERIENCES: readonly Option<Experience>[] = [
  { id: 'new', say: 'Hardly any', phrase: 'hardly any' },
  { id: 'returning', say: 'Some, on and off', phrase: 'some on-and-off' },
  { id: 'regular', say: 'Most weeks', phrase: 'regular' },
];
export const MINUTE_CHOICES: readonly Option<Minutes>[] = [
  { id: 15, say: '15 minutes', phrase: '15 minutes' },
  { id: 20, say: '20 minutes', phrase: '20 minutes' },
  { id: 30, say: '30 minutes', phrase: '30 minutes' },
  { id: 45, say: '45 minutes', phrase: '45 minutes' },
];
export const PLACES: readonly Option<Place>[] = [
  { id: 'home', say: 'At home', phrase: 'at home' },
  { id: 'gym', say: 'At a gym', phrase: 'at a gym' },
  { id: 'outdoors', say: 'Outdoors', phrase: 'outdoors' },
];
export const GEAR: readonly Option<Gear>[] = [
  { id: 'chair', say: 'A sturdy chair', phrase: 'a sturdy chair' },
  { id: 'dumbbells', say: 'Dumbbells', phrase: 'dumbbells' },
  { id: 'bands', say: 'Bands', phrase: 'bands' },
  { id: 'kettlebell', say: 'A kettlebell', phrase: 'a kettlebell' },
  { id: 'bench', say: 'A bench', phrase: 'a bench' },
  { id: 'none', say: 'No equipment', phrase: 'bodyweight only' },
];
/** Every piece of equipment as it reads inside the sentence. */
export const KIT_PHRASE: Readonly<Record<Gear, string>> = {
  none: 'bodyweight only', chair: 'a sturdy chair', dumbbells: 'dumbbells', bands: 'bands', kettlebell: 'a kettlebell', bench: 'a bench', barbell: 'a barbell and plates', rack: 'a squat rack',
  cable: 'a cable machine', trainer: 'a full-body trainer', machines: 'weight machines', legpress: 'a leg press', smith: 'a Smith machine', pullup: 'a pull-up bar', straps: 'suspension straps',
  parkbars: 'park bars', steps: 'steps or a hill', cardio: 'a bike or treadmill', full: 'most gym equipment', other: 'something else',
};
type Kit = Readonly<{ id: Gear; say: string }>;
/** What people really have in each place, everyday things first. "Something else" opens a line to write on. */
export const KITS: Readonly<Record<Place, readonly Kit[]>> = {
  home: [
    { id: 'chair', say: 'A sturdy chair' }, { id: 'dumbbells', say: 'Dumbbells' }, { id: 'bands', say: 'Bands' }, { id: 'kettlebell', say: 'A kettlebell' }, { id: 'bench', say: 'A bench' },
    { id: 'barbell', say: 'Barbell and plates' }, { id: 'rack', say: 'Squat rack' }, { id: 'trainer', say: 'Full-body trainer' }, { id: 'cable', say: 'Cable machine' }, { id: 'pullup', say: 'Pull-up bar' },
    { id: 'straps', say: 'Suspension straps' }, { id: 'cardio', say: 'Bike or treadmill' }, { id: 'other', say: 'Something else' }, { id: 'none', say: 'No equipment' },
  ],
  gym: [
    { id: 'full', say: 'Most gym equipment' }, { id: 'machines', say: 'Weight machines' }, { id: 'cable', say: 'Cable machines' }, { id: 'dumbbells', say: 'Dumbbells' }, { id: 'bench', say: 'Benches' }, { id: 'barbell', say: 'Barbells' },
    { id: 'rack', say: 'Squat rack' }, { id: 'legpress', say: 'Leg press' }, { id: 'smith', say: 'Smith machine' }, { id: 'kettlebell', say: 'Kettlebells' }, { id: 'bands', say: 'Bands' }, { id: 'pullup', say: 'Pull-up bar' }, { id: 'other', say: 'Something else' },
  ],
  outdoors: [
    { id: 'none', say: 'No equipment' }, { id: 'bench', say: 'A park bench' }, { id: 'parkbars', say: 'Park bars' }, { id: 'steps', say: 'Steps or a hill' }, { id: 'bands', say: 'Bands' }, { id: 'kettlebell', say: 'A kettlebell' },
    { id: 'dumbbells', say: 'Dumbbells' }, { id: 'straps', say: 'Suspension straps' }, { id: 'other', say: 'Something else' },
  ],
};
export const LIMITS: readonly Option<Limit>[] = [
  { id: 'floor', say: 'Getting to the floor and up', phrase: 'get down to the floor and back up' },
  { id: 'kneel', say: 'Kneeling', phrase: 'kneel' },
  { id: 'lie', say: 'Lying down', phrase: 'lie down flat' },
  { id: 'overhead', say: 'Reaching overhead', phrase: 'reach overhead' },
  { id: 'bend', say: 'Bending down', phrase: 'bend down' },
  { id: 'grip', say: 'Gripping', phrase: 'grip things' },
  { id: 'stand', say: 'Standing for long', phrase: 'stand for long' },
  { id: 'balance', say: 'Keeping my balance', phrase: 'balance on one leg' },
  { id: 'doctor', say: 'Something a doctor said to avoid', phrase: 'do what my doctor said to avoid' },
];
export const HOWS: readonly Option<How>[] = [
  { id: 'cant', say: 'I can’t', phrase: 'I can’t' }, { id: 'help', say: 'I can with help', phrase: 'I need help to' }, { id: 'rather', say: 'I’d rather not', phrase: 'I’d rather not' },
];
export const CARE_AREAS: readonly Option<CareArea>[] = [
  { id: 'knees', say: 'Knees', phrase: 'my knees' },
  { id: 'back', say: 'Lower back', phrase: 'my lower back' },
  { id: 'shoulders', say: 'Shoulders', phrase: 'my shoulders' },
  { id: 'hips', say: 'Hips', phrase: 'my hips' },
  { id: 'wrists', say: 'Wrists or elbows', phrase: 'my wrists or elbows' },
  { id: 'neck', say: 'Neck', phrase: 'my neck' },
  { id: 'ankles', say: 'Ankles or feet', phrase: 'my ankles or feet' },
  { id: 'balance', say: 'My balance', phrase: 'my balance' },
  { id: 'other', say: 'Something else', phrase: 'something else' },
];
export const AGES: readonly Option<AgeBand>[] = [
  { id: 'under40', say: 'Under 40', phrase: 'under 40' },
  { id: '40s', say: '40s', phrase: 'in my 40s' },
  { id: '50s', say: '50s', phrase: 'in my 50s' },
  { id: '60s', say: '60s', phrase: 'in my 60s' },
  { id: '70s', say: '70s', phrase: 'in my 70s' },
  { id: '80plus', say: '80 or over', phrase: '80 or over' },
];

export const DAY_SHORT: Readonly<Record<DayKey, string>> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };

export function list(words: readonly string[]): string {
  if (words.length < 2) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}
const phrases = <T extends string | number>(options: readonly Option<T>[], ids: readonly T[]) =>
  list(options.filter((o) => ids.includes(o.id)).map((o) => o.phrase));

export function daysPhrase(days: readonly DayKey[]): string {
  if (days.length === 7) return 'every day';
  return list(DAY_KEYS.filter((d) => days.includes(d)).map((d) => DAY_SHORT[d]));
}
export function carePhrase(areas: readonly CareArea[]): string { return phrases(CARE_AREAS, areas); }

/** Sore spots inside a sentence of the coach's: "your knees", "your knees and the sore spot you mentioned". */
export function sore(areas: readonly CareArea[]): string {
  const named = areas.filter((x) => x !== 'other');
  const spot = areas.includes('other') ? [named.length ? 'the other sore spot' : 'the sore spot you mentioned'] : [];
  return list([...(named.length ? [yours(carePhrase(named))] : []), ...spot]) || 'the sore area';
}

/** The word that fills a topic's blank, or null while the coach has not heard it. */
export function slotPhrase(slot: SlotId, a: Answers): string | null {
  switch (slot) {
    case 'goal': return a.goals.length ? a.goalWords ?? phrases(GOALS, a.goals) : null;
    case 'experience': return EXPERIENCES.find((o) => o.id === a.experience)?.phrase ?? null;
    case 'days': return a.days.length ? daysPhrase(a.days) : null;
    case 'minutes': return a.minutes ? `${a.minutes} minutes` : null;
    case 'place': return PLACES.find((o) => o.id === a.place)?.phrase ?? null;
    case 'gear': return a.place === 'gym' ? null : a.gear.length ? phrases(GEAR, a.gear) : null;
    case 'care':
      if (a.care.state === 'some') return list([...(a.care.areas.length ? [carePhrase(a.care.areas)] : []), ...(a.care.condition ? [a.care.condition] : [])]) || null;
      return a.care.state === 'none' ? 'nothing' : a.care.state === 'skipped' ? 'rather not say' : null;
    case 'age': return a.age === 'private' ? 'keeping my age to myself' : AGES.find((o) => o.id === a.age)?.phrase ?? null;
  }
}

/** The person's words said back to them: "my knees" becomes "your knees". */
export function yours(phrase: string): string { return phrase.replace(/\bmy\b/g, 'your').replace(/\bI’d\b/g, 'you’d'); }

export function turnAnswered(turn: TurnId, a: Answers, look: string | null): boolean {
  switch (turn) {
    case 'goal': return a.goals.length > 0;
    case 'look': return look !== null;
    case 'experience': return a.experience !== null;
    case 'days': return a.days.length > 0;
    case 'minutes': return a.minutes !== null;
    case 'place': return a.place === 'gym' || (a.place !== null && a.gear.length > 0);
    case 'care': return a.care.state === 'none' || a.care.state === 'skipped' || (a.care.state === 'some' && (a.care.areas.length > 0 || !!a.care.condition)
      && (a.care.areas.length === 0 || a.care.worsening !== null) && (!a.care.condition || typeof a.care.cleared === 'boolean'));
    case 'age': return a.age !== null;
  }
}

/** "No equipment" clears the gear; choosing gear clears "No equipment". */
export function toggleGear(gear: readonly Gear[], id: Gear): Gear[] {
  if (id === 'none') return gear.includes('none') ? [] : ['none'];
  const rest = gear.filter((g) => g !== 'none');
  return rest.includes(id) ? rest.filter((g) => g !== id) : [...rest, id];
}
export function toggle<T>(items: readonly T[], id: T): T[] {
  return items.includes(id) ? items.filter((i) => i !== id) : [...items, id];
}

/* ---------------- the first plan ---------------- */

/** One name for each movement, so a plan never holds the same one twice. */
export type MoveClip = 'sitstand' | 'squat' | 'legpress' | 'hinge' | 'legraise' | 'backlift' | 'wallpush' | 'inclinepush' | 'floorpress' | 'chestpress' | 'row' | 'bandrow' | 'cablerow' | 'straprow' | 'squeeze' | 'calf' | 'seatedcalf' | 'carry' | 'march' | 'seatedmarch';
export type Pattern = 'sit' | 'hinge' | 'push' | 'pull' | 'calf' | 'carry';

export type Move = Readonly<{
  id: string; pattern: Pattern; clip: MoveClip; /** In the app's movement library, which has its picture, its steps and its name. */ lib: string; name: string;
  /** Reps (or steps) per set; sets may differ. */
  sets: readonly number[]; unit: 'reps' | 'seconds'; load: string; weighted: boolean;
  cues: readonly string[]; why: string; /** The words this choice came from. */ because: readonly (SlotId | 'limits')[];
}>;
export type LeftOut = Readonly<{ pattern: Pattern; name: string; why: string }>;
export type FirstPlan = Readonly<{
  title: string; reason: string; minutes: number; warmup: number; restSeconds: number;
  moves: readonly Move[]; leftOut: readonly LeftOut[];
  /** True when every movement is waiting on a check-up: no workout is offered. */
  onHold: boolean;
}>;

type Draft = Omit<Move, 'sets' | 'unit' | 'id' | 'pattern' | 'lib'> & Readonly<{ helped?: boolean }>;

/**
 * The library movement behind each version. What the library can't show yet, such as machines, bands and seated versions,
 * is left out of the plan: a plan never holds a movement the app has no picture and no steps for.
 */
const LIBRARY: Readonly<Record<MoveClip, string | readonly [plain: string, weighted: string] | null>> = {
  sitstand: 'sit-to-stand', squat: ['bodyweight-squat', 'goblet-squat'], hinge: ['hip-hinge', 'dumbbell-hinge'], wallpush: 'wall-push-up', inclinepush: 'incline-push-up', floorpress: 'floor-press', row: 'supported-row', calf: 'calf-raise', carry: 'suitcase-carry', march: 'standing-march',
  legraise: 'side-leg-lift', backlift: 'back-lift', legpress: null, chestpress: null, bandrow: null, cablerow: null, straprow: null, squeeze: null, seatedcalf: null, seatedmarch: null,
};
const inLibrary = (d: Draft): string | null => { const found = LIBRARY[d.clip]; return typeof found === 'string' || !found ? found : found[d.weighted ? 1 : 0]; };

const PAIR = 'a light pair';
const ONE = 'one light weight';
/** At a gym with "most equipment", or before anyone has said what is there, everything is taken to be within reach. */
const wholeGym = (a: Answers) => a.place === 'gym' && (!a.gear.length || a.gear.includes('full'));
const has = (a: Answers, ...ids: Gear[]) => wholeGym(a) || ids.some((id) => a.gear.includes(id));
const limited = (a: Answers, ...ids: Limit[]) => ids.filter((id) => a.limits?.[id]);
const FOUND_HARD: Readonly<Record<Limit, string>> = {
  floor: 'getting down to the floor', kneel: 'kneeling', lie: 'lying down', overhead: 'reaching overhead', bend: 'bending', grip: 'gripping', stand: 'standing for long', balance: 'your balance', doctor: 'what your doctor said to avoid',
};
export const limitWords = (ids: readonly Limit[]): string => list(ids.map((id) => FOUND_HARD[id]));
/** Credits the goal only where the movement really follows from it. */
const wants = (a: Answers, ...ids: Goal[]): SlotId[] => (ids.some((id) => a.goals.includes(id)) ? ['goal'] : []);
const careful = (a: Answers, ...ids: CareArea[]) => a.care.state === 'some' && ids.some((id) => a.care.areas.includes(id));

/** The app's name for each sore spot. Balance has none: it counts as something to do with help. */
const SPOT: Readonly<Partial<Record<CareArea, InjuryArea>>> = { knees: 'knee', hips: 'hip', back: 'lower-back', shoulders: 'shoulder', wrists: 'elbow-wrist', neck: 'neck', ankles: 'ankle-foot', other: 'other' };
export const soreAreas = (care: Answers['care']): InjuryArea[] => care.areas.flatMap((area) => SPOT[area] ?? []);
/** New, severe or getting worse, or not sure: it waits until someone has looked at it. */
export const waits = (care: Answers['care']) => care.worsening === 'yes' || care.worsening === 'unsure';

/** Every version of a pattern that suits the answers, best first. The rest are offered as swaps. */
function versions(pattern: Pattern, a: Answers): Draft[] {
  const support = has(a, 'chair', 'bench') ? 'a sturdy chair' : 'a wall';
  const gearWords: SlotId[] = wholeGym(a) ? ['place'] : ['gear'];
  // One kettlebell is held in both hands; a pair goes one in each.
  const bell = !wholeGym(a) && a.gear.includes('kettlebell') && !a.gear.includes('dumbbells');
  const one = bell ? 'a light kettlebell' : ONE;
  const sit: Draft = {
    clip: 'sitstand', name: 'Sit to stand', load: 'Bodyweight', weighted: false, because: wants(a, 'daily', 'steady', 'family', 'sore'),
    cues: [has(a, 'chair', 'bench') ? 'Sit near the front of the chair, feet flat.' : 'Sit near the front of any sturdy seat, feet flat.', 'Lean forward, press the floor away and stand tall.', 'Lower slowly until you feel the seat.'],
    why: 'Getting up with ease is the movement you will use most.',
  };
  const squat: Draft = {
    clip: 'squat', name: 'Squat with a weight', load: one, weighted: true, because: gearWords,
    cues: ['Hold the weight close to your chest.', 'Sit down between your feet, chest up.', 'Press the floor away to stand.'],
    why: 'You have something to hold, so your legs get a little more to do.',
  };
  const free: Draft = {
    clip: 'squat', name: 'Easy squat', load: 'Bodyweight', weighted: false, because: ['gear'],
    cues: ['Stand near a rail or a tree, and hold on if you like.', 'Sit back as far as feels easy.', 'Press the ground away to stand.'],
    why: 'No seat needed. You decide how low to go.',
  };
  const hinge: Draft = {
    clip: 'hinge', name: 'Hip hinge', load: 'Bodyweight', weighted: false, because: a.experience === 'new' ? ['experience'] : [],
    cues: ['Soft knees, hands on your thighs.', 'Send your hips back as if closing a door.', 'Squeeze to stand tall.'],
    why: 'This is how to pick things up. We learn it before adding weight.',
  };
  const deadlift: Draft = {
    clip: 'hinge', name: bell ? 'Kettlebell deadlift' : 'Dumbbell deadlift', load: bell ? one : PAIR, weighted: true, because: gearWords,
    cues: [bell ? 'Hold it in both hands, close to your legs.' : 'Weights close to your legs the whole way.', 'Send your hips back, back long.', 'Press the floor away to stand.'],
    why: 'Picking things up from low down, with the equipment you have.',
  };
  const wall: Draft = {
    clip: 'wallpush', name: 'Wall push-up', load: 'Bodyweight', weighted: false, because: a.gear.includes('none') ? ['gear'] : [],
    cues: ['Hands on the wall at chest height.', 'Bend your elbows and bring your chest in.', 'Push the wall away.'],
    why: 'A push you can do anywhere, and easy to make lighter or harder.',
  };
  const incline: Draft = {
    clip: 'inclinepush', name: 'Incline push-up', load: 'Bodyweight', weighted: false, because: gearWords,
    cues: ['Hands on the edge of a bench, body in one line.', 'Lower your chest towards it.', 'Push away to straight arms.'],
    why: 'The bench makes it lighter than a push-up, and you never get down to the floor.',
  };
  const press: Draft = {
    clip: 'floorpress', name: 'Floor press', load: PAIR, weighted: true, because: gearWords,
    cues: ['Lie down, knees bent, weights above your chest.', 'Lower until your arms touch the floor.', 'Press up smoothly.'],
    why: 'The floor stops your elbows, so the range looks after itself.',
  };
  const row: Draft = {
    clip: 'row', name: 'Supported row', load: one, weighted: true, because: gearWords,
    cues: [`One hand on ${support}.`, 'Pull the weight towards your pocket.', 'Lower it slowly.'],
    why: 'Pulling balances all the pushing, with a hand down for support.',
  };
  const band: Draft = {
    clip: 'bandrow', name: 'Band row', load: 'a medium band', weighted: false, because: ['gear'],
    cues: ['Loop the band around something solid.', 'Pull your elbows back past your ribs.', 'Let it return slowly.'],
    why: 'Your band gives a steady pull without a heavy weight.',
  };
  const squeeze: Draft = {
    clip: 'squeeze', name: 'Shoulder-blade squeeze', load: 'Bodyweight', weighted: false, because: a.gear.includes('none') ? ['gear'] : [],
    cues: ['Stand tall, elbows bent by your sides.', 'Draw your elbows back and squeeze for two seconds.', 'Relax and repeat.'],
    why: 'No gear needed: your upper back does the work.',
  };
  const calf: Draft = careful(a, 'balance', 'ankles') ? {
    clip: 'calf', name: careful(a, 'balance') ? 'Calf raise, both hands on a chair' : 'Small calf raise', load: 'Bodyweight', weighted: false, because: ['care'],
    cues: ['Rest both hands on something steady.', 'Rise only as far as feels easy.', 'Lower as slowly as you can.'],
    why: careful(a, 'balance') ? 'You mentioned your balance, so both hands stay on the chair.' : 'You said to be careful with your ankles, so this one stays small and supported.',
  } : {
    clip: 'calf', name: 'Calf raise with support', load: 'Bodyweight', weighted: false, because: wants(a, 'daily', 'steady', 'family'),
    cues: ['Rest your fingertips on something steady.', 'Rise up onto your toes.', 'Lower as slowly as you can.'],
    why: 'Calves help with stairs and walking.',
  };
  const carry: Draft = {
    clip: 'carry', name: 'Carry and walk', load: bell ? one : PAIR, weighted: true, because: a.goals.includes('daily') || a.goals.includes('family') ? ['goal'] : gearWords,
    cues: [bell ? 'Stand tall, the weight in one hand.' : 'Stand tall, a weight in each hand.', 'Walk with short, steady steps.', bell ? 'Change hands halfway, and bend your knees to put it down.' : 'Put them down with bent knees.'],
    why: 'Carrying shopping or a bag is a skill of its own.',
  };
  const march: Draft = {
    clip: 'march', name: 'Slow march', load: 'Bodyweight', weighted: false, because: wants(a, 'steady', 'daily', 'family'),
    cues: ['Fingertips on something steady.', 'Lift one knee, pause, and set it down.', 'Stay tall and breathe.'],
    why: 'Standing on one leg for a moment, over and over, with support close by.',
  };
  const cableRow: Draft = {
    clip: 'cablerow', name: has(a, 'cable') ? 'Seated cable row' : 'Seated row', load: 'the lightest setting', weighted: true, because: gearWords,
    cues: ['Sit tall, feet flat, arms long.', 'Pull your elbows back past your ribs.', 'Let it return slowly.'],
    why: 'The machine guides the path, so you can think about the pull.',
  };
  const strapRow: Draft = {
    clip: 'straprow', name: 'Strap row', load: 'Bodyweight', weighted: false, because: gearWords,
    cues: ['Hold both handles and lean back a little.', 'Pull your chest to your hands.', 'Step forward to make it easier.'],
    why: 'Your straps give a pull you can make lighter by standing taller.',
  };
  const chestPress: Draft = {
    clip: 'chestpress', name: 'Seated chest press', load: 'the lightest setting', weighted: true, because: gearWords,
    cues: ['Sit with your back against the pad.', 'Press the handles away.', 'Let them come back slowly.'],
    why: 'You stay seated, and the machine guides the path.',
  };
  const legPress: Draft = {
    clip: 'legpress', name: 'Leg press', load: 'the lightest setting', weighted: true, because: gearWords,
    cues: ['Feet hip-width on the plate.', 'Lower until your knees are comfortably bent.', 'Press away without locking your knees.'],
    why: 'Leg strength with your back supported.',
  };
  const pressBack: Draft = {
    clip: 'legraise', name: 'Side leg lift', load: 'Bodyweight', weighted: false, because: ['limits'],
    cues: ['Hold a chair with both hands, standing tall.', 'Lift one leg out to the side.', 'Lower it slowly, then change sides.'],
    why: 'It works your hips without bending down.',
  };
  const backLift: Draft = {
    clip: 'backlift', name: 'Back lift', load: 'Bodyweight', weighted: false, because: a.gear.includes('none') ? ['gear'] : [],
    cues: ['Lie face down, legs long.', 'Lift your chest just off the floor.', 'Pause for a breath, then lower gently.'],
    why: 'No equipment needed: your upper back does the work.',
  };
  const seatedCalf: Draft = {
    clip: 'seatedcalf', name: 'Seated heel raise', load: 'Bodyweight', weighted: false, because: ['limits'],
    cues: ['Sit tall, feet flat.', 'Lift both heels as high as is easy.', 'Lower them slowly.'],
    why: 'Your calves get the same work while you sit.',
  };
  const seatedMarch: Draft = {
    clip: 'seatedmarch', name: 'Seated march', load: 'Bodyweight', weighted: false, because: ['limits'],
    cues: ['Sit near the front of the chair.', 'Lift one knee, pause, and set it down.', 'Stay tall and breathe.'],
    why: 'Steady work for your hips, sitting down.',
  };
  const fits = (pattern_: Pattern, drafts: Draft[]): Draft[] => suited(pattern_, drafts, a, { pressBack, seatedCalf, seatedMarch, wall, squeeze, sit, hinge, calf, march });
  // Somewhere sore that isn't on the list, or a health condition: the first plan stays without weights everywhere.
  const condition = a.care.state === 'some' && !!a.care.condition;
  const unnamed = careful(a, 'other') || condition;
  const minding = (...ids: CareArea[]) => yours(carePhrase(a.care.areas.filter((x) => ids.includes(x))));
  const weights = has(a, 'dumbbells', 'kettlebell') && !unnamed;
  const picks = (): Draft[] => { switch (pattern) {
    case 'sit':
      if (careful(a, 'knees', 'hips')) return [{ ...sit, because: ['care'], why: `You said to be careful with ${yours(carePhrase(a.care.areas.filter((x) => x === 'knees' || x === 'hips')))}. The seat sets the depth, so you stay in charge.` }];
      if (unnamed) return [{ ...sit, because: ['care'], why: condition ? `You mentioned ${yours(a.care.condition ?? '')}, so your first plan uses no weights.` : 'You mentioned somewhere sore, so your first plan uses no weights. You can add them when it feels right.' }];
      if (careful(a, 'back', 'ankles')) return [{ ...sit, because: ['care'], why: `You said to be careful with ${minding('back', 'ankles')}, so this one has a seat and no weight.` }];
      if (a.place === 'outdoors' && a.gear.includes('none')) return [free, sit];
      return !unnamed && has(a, 'machines', 'legpress') && a.experience === 'new' ? [sit, legPress] : weights && a.experience !== 'new' ? [squat, sit, ...(has(a, 'machines', 'legpress') ? [legPress] : [])] : weights ? [{ ...sit, because: ['experience'], why: 'New to this, so we learn it with a seat behind you. Weight comes later.' }, squat] : [sit];
    case 'hinge':
      if (careful(a, 'back', 'hips')) return [{ ...hinge, because: ['care'], why: `You said to be careful with ${minding('back', 'hips')}, so we learn the hinge with no weight at all.` }];
      // The library shows this one with two dumbbells, so a single kettlebell keeps the plain hinge.
      return weights && !bell && a.experience !== 'new' ? [deadlift, hinge] : weights && !bell ? [hinge, deadlift] : [hinge];
    case 'push':
      if (careful(a, 'shoulders', 'wrists', 'neck')) return [{ ...wall, because: ['care'], why: `You said to be careful with ${yours(carePhrase(a.care.areas.filter((x) => x === 'shoulders' || x === 'wrists' || x === 'neck')))}. At a wall you choose how far to lean.` }];
      return unnamed ? [wall] : [...(has(a, 'dumbbells') ? [press] : []), ...(has(a, 'machines', 'trainer', 'cable') ? [chestPress] : []), ...(has(a, 'bench') && a.experience !== 'new' ? [incline] : []), wall];
    case 'pull':
      // Leaning on one hand with a weight asks a lot of a sore back, wrist, shoulder or neck, so these pulls are done standing.
      if (careful(a, 'back', 'wrists', 'shoulders', 'neck')) {
        const why = `You said to be careful with ${minding('back', 'wrists', 'shoulders', 'neck')}, so this one is done standing, with nothing heavy.`;
        const upright: Draft = { ...squeeze, because: ['care'], why };
        return a.gear.includes('bands') && !careful(a, 'wrists', 'shoulders') ? [upright, { ...band, because: ['care'], why }] : [upright];
      }
      return [...(weights ? [row] : []), ...(!unnamed && has(a, 'cable', 'trainer', 'machines') ? [cableRow] : []), ...(has(a, 'straps') && !unnamed ? [strapRow] : []), ...(a.gear.includes('bands') ? [band] : []), backLift];
    case 'calf': return [calf, march];
    case 'carry':
      if (careful(a, 'balance')) return [{ ...march, because: ['care'], why: 'You mentioned your balance, so this one stays next to a chair.' }];
      if (careful(a, 'back', 'wrists', 'shoulders', 'neck', 'hips', 'knees', 'ankles')) return [{ ...march, because: ['care'], why: `You said to be careful with ${minding('back', 'wrists', 'shoulders', 'neck', 'hips', 'knees', 'ankles')}, so we leave carrying weights for later.` }];
      return weights ? [carry, march] : [march];
  } };
  // The app's own rules have the last word on a sore spot, so Today never shows what it would leave out elsewhere.
  const spots = spotsFrom(soreAreas(a.care), waits(a.care)), leaning = (d: Draft) => spots.some((x) => leftOutBy(x, inLibrary(d) ?? ''));
  const all = fits(pattern, picks()).filter((d) => inLibrary(d)), kept = all.filter((d) => !leaning(d));
  // Something that needs help is only ever a swap, so it never leads.
  if (kept[0]?.helped) return [];
  return kept.length && leaning(all[0]) ? [{ ...kept[0], because: ['care'], why: `You said to be careful with ${yours(carePhrase(a.care.areas))}. ${kept[0].why}` }, ...kept.slice(1)] : kept;
}

type Spare = Readonly<Record<'pressBack' | 'seatedCalf' | 'seatedMarch' | 'wall' | 'squeeze' | 'sit' | 'hinge' | 'calf' | 'march', Draft>>;
/** Takes out every version that asks for something the person finds hard, and puts what they get instead in its place. */
function suited(pattern: Pattern, drafts: Draft[], a: Answers, spare: Spare): Draft[] {
  const asks: Partial<Record<MoveClip, readonly Limit[]>> = {
    floorpress: ['floor', 'lie', 'grip'], hinge: ['bend'], row: ['bend', 'grip'], inclinepush: ['balance'], straprow: ['grip', 'balance'], cablerow: ['grip'], chestpress: ['grip'], bandrow: ['grip'],
    squat: ['balance', 'stand'], carry: ['grip', 'balance', 'stand'], calf: ['stand'], march: ['stand'], legraise: ['balance', 'stand'], backlift: ['floor', 'lie', 'kneel'],
  };
  const against = (d: Draft) => limited(a, ...(asks[d.clip] ?? []), ...(d.weighted ? ['doctor' as const, ...(asks[d.clip]?.includes('grip') ? [] : ['grip' as const])] : []));
  // What they can do with help stays out of the first plan, but they can swap it in for a day when someone is there.
  const helped = drafts.filter((d) => { const hard = against(d); return hard.length > 0 && hard.every((id) => a.limits?.[id] === 'help'); }).map((d) => ({ ...d, helped: true, why: `For a day when you have help with ${limitWords(against(d))}. ${d.why}` }));
  const kept = drafts.filter((d) => !against(d).length);
  if (kept.length === drafts.length) return drafts;
  const why = (d: Draft, hard: readonly Limit[]): Draft => ({ ...d, because: ['limits'], why: `You told us about ${limitWords(hard)}. ${d.why}` });
  if (kept.length) { const first = against(drafts[0]); return [...(first.length ? [why(kept[0], first), ...kept.slice(1)] : kept), ...helped]; }
  const hard = against(drafts[0]);
  const instead = (): Draft => { switch (pattern) {
    case 'sit': return why(spare.sit, hard);
    case 'hinge': return limited(a, 'bend').length ? why(limited(a, 'balance', 'stand').length ? spare.seatedMarch : spare.pressBack, hard) : why(spare.hinge, hard);
    case 'push': return why(spare.wall, hard);
    case 'pull': return why(spare.squeeze, hard);
    case 'calf': return why(spare.seatedCalf, hard);
    case 'carry': return why(limited(a, 'stand').length ? spare.seatedMarch : spare.march, hard);
  } };
  return [instead(), ...helped];
}

/** Movements that load each area. They wait while it is new or getting worse, and lose their weights otherwise. */
export const LOADS: Readonly<Record<CareArea, readonly Pattern[]>> = {
  knees: ['sit', 'calf', 'carry'], back: ['hinge', 'carry', 'sit', 'pull'], shoulders: ['push', 'pull', 'carry'], hips: ['sit', 'hinge', 'carry'],
  wrists: ['push', 'pull', 'carry'], neck: ['push', 'pull', 'carry'], ankles: ['calf', 'carry', 'sit'], balance: ['calf', 'carry'],
  other: ['sit', 'hinge', 'push', 'pull', 'calf', 'carry'],
};
const PATTERN_NAME: Readonly<Record<Pattern, string>> = {
  sit: 'Squatting', hinge: 'Hinging', push: 'Pushing', pull: 'Pulling', calf: 'Calf raises', carry: 'Carrying',
};
/** What each goal brings to the front of a short session. */
export const ORDER: Readonly<Record<Goal, readonly Pattern[]>> = {
  family: ['sit', 'hinge', 'carry', 'pull', 'push', 'calf'],
  daily: ['sit', 'carry', 'hinge', 'calf', 'push', 'pull'],
  steady: ['sit', 'calf', 'carry', 'hinge', 'pull', 'push'],
  stronger: ['sit', 'hinge', 'push', 'pull', 'carry', 'calf'],
  muscle: ['sit', 'push', 'pull', 'hinge', 'calf', 'carry'],
  sore: ['sit', 'pull', 'hinge', 'push', 'calf', 'carry'],
};
const TITLE: Readonly<Record<Goal, string>> = {
  family: 'Strength for family life', daily: 'Everyday strength', steady: 'Steady on your feet',
  stronger: 'Strength foundations', muscle: 'Muscle foundations', sore: 'A gentle start',
};
const COUNT: Readonly<Record<Minutes, number>> = { 15: 3, 20: 4, 30: 5, 45: 6 };

/** About how long a session is once some movements are waiting. */
const TIME_FOR = [0, 10, 10, 15, 20, 30, 45] as const;

/** Every version of a movement that suits the answers, for "Swap". Never one that is already elsewhere in the plan. */
export function swapsFor(pattern: Pattern, a: Answers): Move[] {
  const taken = firstPlan(a).moves.filter((m) => m.pattern !== pattern).map((m) => m.clip);
  return versions(pattern, a).filter((v) => !taken.includes(v.clip)).map((v) => finish(pattern, v, a));
}

function finish(pattern: Pattern, draft: Draft, a: Answers): Move {
  const lib = inLibrary(draft) ?? '', item = movementById[lib], { reps, seconds } = item.start;
  const count = a.experience === 'regular' && (a.minutes ?? 30) >= 30 ? 3 : 2, amount = seconds ?? (a.goals.includes('muscle') ? Math.max(12, reps ?? 0) : reps ?? 10);
  // The library's own name and cues, so a movement reads the same here as on Today.
  return { ...draft, lib, name: item.name, cues: item.cues, id: `${pattern}-${draft.clip}-${draft.weighted ? 'w' : 'b'}`, pattern, unit: seconds ? 'seconds' : 'reps', sets: Array.from({ length: count }, () => amount) };
}

export function firstPlan(a: Answers): FirstPlan {
  const goal = a.goals[0] ?? 'stronger';
  const minutes = a.minutes ?? 30;
  const older = a.age === '60s' || a.age === '70s' || a.age === '80plus';
  const waiting = a.care.state === 'some' && (a.care.worsening === 'yes' || a.care.worsening === 'unsure');
  const blocked = new Set<Pattern>(waiting ? a.care.areas.flatMap((area) => LOADS[area]) : []);
  const open = ORDER[goal].filter((p) => !blocked.has(p));
  // A kind of movement with nothing that suits gives its place to the next one.
  const picked = open.filter((p) => versions(p, a).length).slice(0, COUNT[minutes]);
  const choices = new Map(picked.map((p) => [p, versions(p, a).map((v) => finish(p, v, a))] as const));
  // What the person chose comes first; the rest are then picked so that no movement appears twice.
  const chosen = new Map<Pattern, Move>();
  picked.forEach((p) => { const own = choices.get(p)?.find((v) => v.id === a.swaps[p]); if (own) chosen.set(p, own); });
  const used = () => [...chosen.values()].map((v) => v.clip);
  picked.forEach((p) => { if (!chosen.has(p)) { const own = choices.get(p)?.find((v) => !used().includes(v.clip)); if (own) chosen.set(p, own); } });
  const moves = picked.flatMap((p) => { const own = chosen.get(p); return own ? [own] : []; });
  const leftOut = ORDER[goal].filter((p) => blocked.has(p)).map((pattern) => ({
    pattern, name: PATTERN_NAME[pattern], why: `They’ll wait until you’ve had ${sore(a.care.areas)} checked.`,
  }));
  // When movements are waiting, the plan says so instead of claiming to serve the goal in full.
  const held = leftOut.length > 0;
  const length = moves.length < COUNT[minutes] ? TIME_FOR[moves.length] : minutes;
  const time = a.days.length ? `${a.days.length} ${a.days.length === 1 ? 'day' : 'days'} a week, about ${length} minutes` : `About ${length} minutes`;
  const condition = a.care.state === 'some' ? a.care.condition : null;
  return {
    title: held || condition ? 'A gentle first step' : TITLE[goal], minutes: length, warmup: older || a.experience === 'new' ? 5 : 3, restSeconds: older ? 90 : 60,
    reason: held ? `${time}. Only moves that don’t load ${sore(a.care.areas)}, until you’ve had a check-up.`
      : condition ? `${time}, with no weights, keeping ${yours(condition)} in mind.` : `${time}, built around ${yours(slotPhrase('goal', a) ?? 'getting stronger')}.`,
    moves, leftOut, onHold: moves.length === 0,
  };
}

/** What a movement is good for, in a few plain words, for rows with no particular word behind them. */
export const GOOD_FOR: Readonly<Record<Pattern, string>> = {
  sit: 'For your legs', hinge: 'For your hips and back', push: 'For your chest and arms', pull: 'For your upper back', calf: 'For your calves and balance', carry: 'For your grip and posture',
};

/** Chosen equipment that no movement in the app's library uses yet, so the screen can say so. */
const IN_USE: readonly Gear[] = ['none', 'chair', 'dumbbells', 'kettlebell', 'bench', 'full', 'other'];
export const notYet = (gear: readonly Gear[]): string => {
  const words = gear.filter((g) => !IN_USE.includes(g)).map((g) => KIT_PHRASE[g].replace(/^a /, 'your '));
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`;
};
const USES: Readonly<Partial<Record<MoveClip, readonly Gear[]>>> = {
  inclinepush: ['bench'], bandrow: ['bands'], cablerow: ['cable', 'trainer', 'machines'], chestpress: ['machines', 'trainer', 'cable'], legpress: ['legpress', 'machines'], straprow: ['straps'],
};
/** The person's own words behind a choice, narrowed to the part that mattered ("dumbbells", not the whole list). */
export function saidFor(move: Move, a: Answers): { slot: SlotId | 'limits'; text: string } | null {
  const slot = move.because[0];
  if (!slot) return null;
  if (slot === 'limits') return { slot, text: limitWords((Object.keys(a.limits ?? {}) as Limit[]).filter((id) => move.why.includes(FOUND_HARD[id]))).replace('your ', 'my ') || 'what is hard for me' };
  if (slot === 'gear') {
    const wanted: readonly Gear[] = USES[move.clip] ?? (move.weighted ? ['dumbbells', 'kettlebell', 'barbell'] : a.gear);
    const found = wanted.find((g) => a.gear.includes(g));
    if (found) return { slot, text: KIT_PHRASE[found] };
  }
  if (slot === 'care' && a.care.state === 'some') {
    const near = a.care.areas.filter((area) => LOADS[area].includes(move.pattern));
    return { slot, text: carePhrase(near.length ? near : a.care.areas) };
  }
  const text = slotPhrase(slot, a);
  return text ? { slot, text } : null;
}

/** Days a person gets when they ask the coach to choose: spread out, with rest between. */
export function suggestDays(count: 2 | 3 | 4): DayKey[] {
  return count === 2 ? ['mon', 'thu'] : count === 3 ? ['mon', 'wed', 'fri'] : ['mon', 'tue', 'thu', 'sat'];
}
