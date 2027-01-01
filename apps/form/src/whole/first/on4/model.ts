// ON4 model: the order of screens, the answers, and the small rules that read them. Pure data and functions.
// The person comes first; days come last, just before the plan. Nothing is stored or sent, and nobody exercises here.
import type { SignedIn } from '../../SignIn';

export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type DayKey = (typeof DAY_KEYS)[number];
export const DAY_NAMES: Record<DayKey, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

export const STEPS = ['hello', 'signin', 'name', 'goals', 'before', 'health', 'body', 'where', 'kit-home', 'kit-gym', 'kit-outdoors', 'moves', 'care', 'care-check', 'care-pause', 'doctor', 'days', 'plan', 'save', 'remind', 'ready'] as const;
export type Step = (typeof STEPS)[number];
export const STEP_NAMES: Record<Step, string> = {
  hello: 'Welcome', signin: 'Sign in first', name: 'Your name', goals: 'What you want', before: 'Strength work before', health: 'Apple Health', body: 'Age, height and weight', where: 'Where you train',
  'kit-home': 'Equipment at home', 'kit-gym': 'Equipment at your gym', 'kit-outdoors': 'Equipment outdoors', moves: 'Hard movements', care: 'Anything to be gentle with', 'care-check': 'A quick safety check', 'care-pause': 'Get it checked first', doctor: 'What a doctor said', days: 'Your days', plan: 'Your first plan', save: 'Keep your plan', remind: 'Reminders', ready: 'Ready',
};

export type Goal = 'everyday' | 'stronger' | 'bones' | 'joints' | 'balance' | 'active' | 'comeback';
export type Start = 'new' | 'returning' | 'regular';
export type Place = 'home' | 'gym' | 'outdoors';
export type Kit = 'chair' | 'bands' | 'dumbbells' | 'kettlebell' | 'barbell' | 'rack' | 'bench' | 'step' | 'mat' | 'pullup' | 'straps' | 'trainer' | 'cable' | 'pulldown' | 'legpress' | 'chestpress' | 'rower' | 'bike' | 'stairs' | 'parkbench';
export type Limit = 'floor' | 'kneel' | 'lie' | 'overhead' | 'bend' | 'grip' | 'stand' | 'balance';
export type Level = 'cant' | 'help' | 'rather';
export type Area = 'neck' | 'shoulders' | 'elbows' | 'wrists' | 'back' | 'hips' | 'knees' | 'ankles';
export type Minutes = 10 | 20 | 30 | 45;
export type Effort = 'harder' | 'lighter';
/** The ways in that the app's shared sign-in set offers. */
export type Provider = SignedIn['by'];
export const PROVIDERS: Record<Provider, string> = { apple: 'Apple', google: 'Google', facebook: 'Facebook', email: 'email' };
export type HealthResult = 'all' | 'some' | 'none' | 'skipped';
export type DayTweak = Readonly<{ effort?: Effort; time?: number }>;
/** Questions someone chose not to answer. Each opened the pop-up first. */
export type Passed = 'name' | 'goals' | 'before' | 'body' | 'where' | 'kit' | 'moves' | 'care' | 'care-check' | 'doctor' | 'days';

export type Answers = Readonly<{
  name: string; nameFrom: Provider | null; signedIn: Provider | null;
  goals: readonly Goal[]; goalNote: string; start: Start | null;
  age: number | null; heightIn: number | null; weightLb: number | null; unit: 'lb' | 'kg';
  health: HealthResult | null; fromHealth: readonly ('age' | 'height' | 'weight')[];
  places: readonly Place[]; kit: Readonly<Record<Place, readonly Kit[]>>; kitNone: Readonly<Partial<Record<Place, boolean>>>; kitNote: Readonly<Partial<Record<Place, string>>>;
  limits: Readonly<Partial<Record<Limit, Level>>>; limitsNone: boolean;
  care: readonly Area[]; careNone: boolean; worsening: 'no' | 'yes' | 'unsure' | null;
  doctor: 'no' | 'yes' | null; doctorNote: string; doctorLimits: readonly Limit[]; doctorAreas: readonly Area[];
  days: readonly DayKey[]; minutes: Minutes; /** Usual start, in minutes after midnight. */ time: number; tweaks: Readonly<Partial<Record<DayKey, DayTweak>>>;
  remind: 'off' | 'on' | 'refused'; remindAt: number | null; remindDays: readonly DayKey[] | null; remindEach: Readonly<Partial<Record<DayKey, number>>>;
  passed: readonly Passed[];
}>;

export const START_ANSWERS: Answers = {
  name: '', nameFrom: null, signedIn: null, goals: [], goalNote: '', start: null, age: null, heightIn: null, weightLb: null, unit: 'lb', health: null, fromHealth: [],
  places: [], kit: { home: [], gym: [], outdoors: [] }, kitNone: {}, kitNote: {}, limits: {}, limitsNone: false, care: [], careNone: false, worsening: null,
  doctor: null, doctorNote: '', doctorLimits: [], doctorAreas: [], days: [], minutes: 30, time: 7 * 60 + 30, tweaks: {}, remind: 'off', remindAt: null, remindDays: null, remindEach: {}, passed: [],
};
/** What a reviewer sees when a later screen is opened directly. An invented person. */
export const DEMO_ANSWERS: Answers = {
  ...START_ANSWERS, name: 'Sam', goals: ['everyday', 'balance'], start: 'returning', age: 58, heightIn: 67, weightLb: 172, health: 'skipped', places: ['home', 'gym'],
  kit: { home: ['chair', 'dumbbells', 'bands'], gym: ['cable', 'legpress', 'dumbbells', 'bench'], outdoors: [] }, limits: { floor: 'cant' }, care: ['knees'], worsening: 'no', doctor: 'no', days: ['mon', 'wed', 'fri'],
};

export const GOALS: readonly { id: Goal; title: string; detail: string }[] = [
  { id: 'everyday', title: 'Make everyday things easier', detail: 'Stairs, heavy bags, getting up' },
  { id: 'stronger', title: 'Get stronger and build muscle', detail: 'Lift more than I can now' },
  { id: 'active', title: 'Keep doing what I love', detail: 'Sport, hiking, travel, long days out' },
  { id: 'balance', title: 'Feel steadier on my feet', detail: 'Balance and sure footing' },
  { id: 'joints', title: 'Look after my joints', detail: 'Knees, hips, back and shoulders' },
  { id: 'bones', title: 'Look after my bones', detail: 'Keep them loaded and used' },
  { id: 'comeback', title: 'Get back into it', detail: 'After a break, an illness or a busy stretch' },
];
export const STARTS: readonly { id: Start; title: string; detail: string; change: string }[] = [
  { id: 'new', title: 'No, I’m new to it', detail: 'I’d like to be shown how', change: 'We show you every movement before you try it, and keep to two harder days a week at most.' },
  { id: 'returning', title: 'Yes, on and off', detail: 'I know some of the movements', change: 'We skip the basics you know, start easier than you remember, and build back up over the first weeks.' },
  { id: 'regular', title: 'Yes, most weeks', detail: 'I’m used to it', change: 'You get three sets instead of two, and up to three harder days a week.' },
];
export const PLACES: readonly { id: Place; title: string; detail: string; at: string }[] = [
  { id: 'home', title: 'At home', detail: 'A room, a garage, a hallway', at: 'at home' },
  { id: 'gym', title: 'At a gym', detail: 'A club, a studio, one in your building', at: 'at your gym' },
  { id: 'outdoors', title: 'Outdoors', detail: 'A park, a yard, a track', at: 'outdoors' },
];
export const KIT_NAMES: Record<Kit, string> = {
  chair: 'Sturdy chair', bands: 'Resistance bands', dumbbells: 'Dumbbells', kettlebell: 'Kettlebell', barbell: 'Barbell and plates', rack: 'Squat rack', bench: 'Weight bench', step: 'Low step', mat: 'Exercise mat', pullup: 'Pull-up bar', straps: 'Hanging straps',
  trainer: 'Full-body trainer', cable: 'Cable machine', pulldown: 'Lat pulldown', legpress: 'Leg press', chestpress: 'Chest press', rower: 'Rowing machine', bike: 'Bike or treadmill', stairs: 'Steps or stairs', parkbench: 'Park bench',
};
export const KIT_GROUPS: Readonly<Record<Place, readonly { title: string; items: readonly Kit[] }[]>> = {
  home: [{ title: 'Weights and bands', items: ['dumbbells', 'bands', 'kettlebell', 'barbell'] }, { title: 'Machines and racks', items: ['trainer', 'cable', 'rack', 'legpress', 'rower', 'bike'] }, { title: 'Around the house', items: ['chair', 'step', 'bench', 'mat', 'pullup', 'straps'] }],
  gym: [{ title: 'Machines', items: ['cable', 'legpress', 'chestpress', 'pulldown', 'rower', 'bike'] }, { title: 'Weights and bands', items: ['dumbbells', 'barbell', 'kettlebell', 'bands'] }, { title: 'Racks, benches and more', items: ['rack', 'bench', 'step', 'mat', 'pullup', 'straps'] }],
  outdoors: [{ title: 'What’s there', items: ['parkbench', 'stairs', 'pullup'] }, { title: 'What you bring', items: ['bands', 'straps', 'kettlebell', 'mat'] }],
};
/** What most gyms have, for one tap. Every mark can still be changed. */
export const USUAL_GYM: readonly Kit[] = ['cable', 'legpress', 'chestpress', 'pulldown', 'dumbbells', 'barbell', 'rack', 'bench', 'mat', 'bike'];

export const LIMITS: readonly { id: Limit; title: string; words: string }[] = [
  { id: 'floor', title: 'Getting down to the floor and back up', words: 'getting to the floor' },
  { id: 'kneel', title: 'Kneeling', words: 'kneeling' },
  { id: 'lie', title: 'Lying down flat', words: 'lying flat' },
  { id: 'overhead', title: 'Reaching overhead', words: 'reaching overhead' },
  { id: 'bend', title: 'Bending forward', words: 'bending forward' },
  { id: 'grip', title: 'Gripping or holding on', words: 'gripping' },
  { id: 'stand', title: 'Standing for a long time', words: 'standing for long' },
  { id: 'balance', title: 'Keeping my balance', words: 'balance' },
];
export const LEVELS: readonly { id: Level; title: string; words: string }[] = [
  { id: 'cant', title: 'I can’t', words: 'can’t' }, { id: 'help', title: 'With help', words: 'with help' }, { id: 'rather', title: 'Rather not', words: 'would rather not' },
];
export const AREAS: readonly { id: Area; title: string; noun: string }[] = [
  { id: 'neck', title: 'Neck', noun: 'neck' }, { id: 'shoulders', title: 'Shoulders', noun: 'shoulders' }, { id: 'elbows', title: 'Elbows', noun: 'elbows' }, { id: 'wrists', title: 'Wrists or hands', noun: 'wrists or hands' },
  { id: 'back', title: 'Lower back', noun: 'lower back' }, { id: 'hips', title: 'Hips', noun: 'hips' }, { id: 'knees', title: 'Knees', noun: 'knees' }, { id: 'ankles', title: 'Ankles or feet', noun: 'ankles or feet' },
];
export const MINUTE_CHOICES: readonly Minutes[] = [10, 20, 30, 45];

export const toggle = <T,>(list: readonly T[], item: T): T[] => (list.includes(item) ? list.filter((v) => v !== item) : [...list, item]);
export const sortedDays = (days: readonly DayKey[]): DayKey[] => DAY_KEYS.filter((d) => days.includes(d));
export function listWords(words: readonly string[], last = 'and'): string { return words.length < 2 ? words.join('') : words.length === 2 ? `${words[0]} ${last} ${words[1]}` : `${words.slice(0, -1).join(', ')} ${last} ${words[words.length - 1]}`; }
export const areaWords = (areas: readonly Area[]): string => listWords(AREAS.filter((a) => areas.includes(a.id)).map((a) => a.noun));
export const capital = (x: string): string => `${x.charAt(0).toUpperCase()}${x.slice(1)}`;
export function clock(minutes: number): string { const m = ((minutes % 1440) + 1440) % 1440, h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; }
export const heightWords = (inches: number): string => `${Math.floor(inches / 12)} ft ${inches % 12} in`;
export const LB_PER_KG = 2.2046226218;
export const weightIn = (lb: number, unit: 'lb' | 'kg'): number => Math.round(unit === 'lb' ? lb : lb / LB_PER_KG);

/** Every place counts on its own, so the same dumbbells can be at home and at the gym. */
export const allKit = (a: Answers): Kit[] => [...new Set(a.places.flatMap((p) => a.kit[p]))];
/** Areas that are new, severe or getting worse, or not checked yet: nothing that works them hard stays in the plan. */
export const isHeld = (a: Answers): boolean => a.care.length > 0 && a.worsening !== 'no';

/* ---------------- the way through ---------------- */

const KIT_STEP: Record<Place, Step> = { home: 'kit-home', gym: 'kit-gym', outdoors: 'kit-outdoors' };
export const placeOf = (step: Step): Place | null => (step === 'kit-home' ? 'home' : step === 'kit-gym' ? 'gym' : step === 'kit-outdoors' ? 'outdoors' : null);
/** The counted questions for these answers: one equipment page for each place that was chosen. */
export function questions(a: Answers): Step[] {
  const kits = (['home', 'gym', 'outdoors'] as const).filter((p) => a.places.includes(p)).map((p) => KIT_STEP[p]);
  return ['name', 'goals', 'before', 'body', 'where', ...(kits.length ? kits : ['kit-home' as Step]), 'moves', 'care', 'doctor', 'days'];
}
/** The questions as they are counted on screen. */
export const numbered = (a: Answers): Step[] => questions(a).flatMap((s, i, all) => (!placeOf(s) ? [s] : placeOf(all[i - 1]) ? [] : ['kit-home' as Step]));
export function questionNumber(step: Step, a: Answers): number {
  const at: Step = step === 'care-check' || step === 'care-pause' ? 'care' : step === 'health' ? 'body' : step;
  // What someone has is one step, however many places it is asked for, so the total never grows on the way.
  return numbered(a).indexOf(placeOf(at) ? 'kit-home' : at) + 1;
}
export function after(step: Step, a: Answers): Step {
  const kits = questions(a).filter((s) => placeOf(s));
  switch (step) {
    case 'hello': case 'signin': return 'name';
    case 'before': return a.health === null ? 'health' : 'body';
    case 'where': return a.places.length ? kits[0] : 'moves';
    case 'kit-home': case 'kit-gym': case 'kit-outdoors': return kits[kits.indexOf(step) + 1] ?? 'moves';
    case 'care': return a.care.length ? 'care-check' : 'doctor';
    case 'care-check': return a.worsening === 'no' ? 'doctor' : 'care-pause';
    case 'plan': return a.signedIn ? 'remind' : 'save';
    default: return STEPS[Math.min(STEPS.length - 1, STEPS.indexOf(step) + 1)];
  }
}
export function before(step: Step, a: Answers): Step {
  const all: Step[] = ['hello', ...questions(a), 'plan', 'save', 'remind', 'ready'];
  if (step === 'signin') return 'hello';
  if (step === 'health') return 'before';
  if (step === 'care-check') return 'care';
  if (step === 'care-pause') return 'care-check';
  return all[Math.max(0, all.indexOf(step) - 1)];
}
/** Someone who opened a question from their plan goes straight back, once the safety check is answered. */
export function onward(trail: readonly Step[], a: Answers): Step {
  const step = trail[trail.length - 1], to = after(step, a), asked = questionNumber(step, a) > 0;
  const more = to === 'care-check' || to === 'care-pause' || (placeOf(to) !== null && (step === 'where' || placeOf(step) !== null));
  return trail.includes('plan') && asked && !more ? 'plan' : to;
}
export const passKey = (step: Step): Passed | null => (placeOf(step) ? 'kit' : (['name', 'goals', 'before', 'body', 'where', 'moves', 'care', 'care-check', 'doctor', 'days'] as readonly string[]).includes(step) ? (step as Passed) : null);
/** What is still needed before Next, in kind words; null when the answer can be confirmed. */
export function needs(step: Step, a: Answers): string | null {
  const place = placeOf(step), passed = passKey(step);
  if (passed && a.passed.includes(passed)) return null;
  if (step === 'name') return a.name.trim() ? null : 'Tell us your name first.';
  if (step === 'goals') return a.goals.length || a.goalNote ? null : 'Choose at least one.';
  if (step === 'before') return a.start ? null : 'Choose the closest one.';
  if (step === 'body') return a.age === null ? 'Add your age.' : a.heightIn === null ? 'Add your height.' : a.weightLb === null ? 'Add your weight.' : null;
  if (step === 'where') return a.places.length ? null : 'Choose at least one place.';
  if (place) return a.kit[place].length || a.kitNone[place] || a.kitNote[place] ? null : 'Tick what you have, or “Nothing yet”.';
  if (step === 'moves') return Object.keys(a.limits).length || a.limitsNone ? null : 'Mark any that are hard, or “None of these”.';
  if (step === 'care') return a.care.length || a.careNone ? null : 'Mark a place, or “Nothing right now”.';
  if (step === 'care-check') return a.worsening ? null : 'Choose the closest one.';
  if (step === 'doctor') return a.doctor === 'no' || (a.doctor === 'yes' && a.doctorNote.trim()) ? null : a.doctor === 'yes' ? 'Tell us what they said.' : 'Choose yes or no.';
  if (step === 'days') return a.days.length ? null : 'Choose at least one day.';
  return null;
}
