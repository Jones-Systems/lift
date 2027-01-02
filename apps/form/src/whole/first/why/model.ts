// ON6: the questions, the answers, and the plain rules that turn answers into a first plan. Nothing here saves, sends or
// starts anything. Movements are the app's own library; the areas and the health steps follow features/onboarding.
import { movementById } from '../../../movements';
import { answerFor, spotsFrom } from '../../core/care';
import type { FirstResult } from '../../core/types';
import { AREAS, areasPhrase, type InjuryArea } from '../../../features/onboarding/model';

export { AREAS, areasPhrase };
export type { InjuryArea };

export type GoalId = 'stronger' | 'muscle' | 'sport' | 'energy' | 'work' | 'family' | 'back' | 'stairs' | 'steady' | 'independent';
export type Experience = 'new' | 'some' | 'regular';
export type AgeBand = 'under35' | '35' | '45' | '55' | '65' | '75';
export type Place = 'home' | 'gym' | 'outdoors';
export type LimitId = 'floor' | 'kneel' | 'lie' | 'overhead' | 'bend' | 'grip' | 'stand' | 'balance';
export type Limit = 'cant' | 'help' | 'rather';
export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type Minutes = 20 | 30 | 45;
export type Worsening = 'no' | 'yes' | 'unsure';
export type Units = 'lb' | 'kg';

export const PAGES = ['welcome', 'goals', 'experience', 'about', 'limits', 'careful', 'check', 'pause', 'places', 'gear-home', 'gear-gym', 'gear-outdoors', 'week', 'time', 'plan', 'save', 'name'] as const;
export type PageId = (typeof PAGES)[number];
export const PAGE_TITLE: Record<PageId, string> = {
  welcome: 'Welcome', goals: 'What you want', experience: 'Experience', about: 'Age and weight', limits: 'Hard movements', careful: 'Being careful', check: 'Is it getting worse',
  pause: 'Get it checked first', places: 'Places', 'gear-home': 'Equipment at home', 'gear-gym': 'Equipment at the gym', 'gear-outdoors': 'Equipment outdoors', week: 'Your week', time: 'Time', plan: 'Your first plan', save: 'Keep your plan', name: 'Your name',
};

export type Answers = Readonly<{
  goals: readonly GoalId[]; goalNote: string;
  experience: Experience | null;
  age: AgeBand | 'private' | null; /** Always kept in pounds; the switch only changes how it is shown. */ pounds: number | 'private' | null; units: Units; fromHealth: boolean;
  limits: Partial<Record<LimitId, Limit>>; limitsNone: boolean; /** What a doctor or therapist said to avoid. */ avoid: string;
  areas: readonly InjuryArea[]; areasNone: boolean; areasPrivate: boolean; /** null = unanswered. Never collapsed into "no". */ worsening: Worsening | null;
  places: readonly Place[]; gear: Record<Place, readonly string[]>; gearNote: Record<Place, string>;
  days: readonly DayKey[]; /** They saw the advice about rest and chose six or seven days anyway. */ keepDays: boolean;
  minutes: Minutes | null; swaps: Record<string, string>; /** Consent to keep the health answers. Off until they turn it on. */ keepHealth: boolean;
  signedIn: 'apple' | 'google' | 'facebook' | 'email' | null; name: string;
}>;
export type Update = (patch: Partial<Answers> | ((a: Answers) => Partial<Answers>)) => void;
export const START: Answers = {
  goals: [], goalNote: '', experience: null, age: null, pounds: null, units: 'lb', fromHealth: false, limits: {}, limitsNone: false, avoid: '', areas: [], areasNone: false, areasPrivate: false, worsening: null,
  places: [], gear: { home: [], gym: [], outdoors: [] }, gearNote: { home: '', gym: '', outdoors: '' }, days: [], keepDays: false, minutes: null, swaps: {}, keepHealth: false, signedIn: null, name: '',
};
/** What a reviewer sees when a later page is opened by its address. */
export const SAMPLE: Answers = {
  ...START, goals: ['stronger', 'stairs', 'family'], experience: 'some', age: '55', pounds: 168, limits: { floor: 'cant' }, areas: ['knee'], worsening: 'no', places: ['home', 'outdoors'],
  gear: { home: ['dumbbells', 'bench', 'chair'], gym: [], outdoors: ['stairs'] }, days: ['mon', 'wed', 'fri'], minutes: 30,
};

export const toggle = <T,>(list: readonly T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
const list = (items: readonly string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
export const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export { list };

/* ---------------- what you want ---------------- */

/** Each goal with the movement that serves it, and what links the two. */
export const GOALS: readonly { id: GoalId; label: string; echo: string; move: string; why: string; words: readonly string[] }[] = [
  { id: 'stronger', label: 'Get stronger', echo: 'getting stronger', move: 'goblet-squat', why: 'works your legs and hips together, where your biggest muscles are.', words: ['strong', 'strength'] },
  { id: 'muscle', label: 'Build muscle', echo: 'building muscle', move: 'bent-over-row', why: 'builds your back and arms. We add a little weight as the sets get easier.', words: ['muscle', 'tone', 'bigger', 'shape'] },
  { id: 'sport', label: 'Sport or a hobby', echo: 'your sport or hobby', move: 'split-squat', why: 'trains one leg at a time, the way running, tennis and hiking use them.', words: ['sport', 'hobby', 'tennis', 'golf', 'run', 'ski', 'cycling', 'garden', 'hike', 'hiking', 'dance', 'pickleball', 'swim'] },
  { id: 'energy', label: 'More energy', echo: 'more energy', move: 'standing-march', why: 'gets you warm in a minute. Sessions stay short enough to fit a busy day.', words: ['energy', 'tired', 'fit', 'fitter'] },
  { id: 'work', label: 'My work', echo: 'your work', move: 'dumbbell-hinge', why: 'practices lifting from low down with your hips and legs.', words: ['work', 'job', 'desk', 'lifting at'] },
  { id: 'family', label: 'Keep up with family', echo: 'your family', move: 'suitcase-carry', why: 'is holding something heavy, standing tall and walking with it.', words: ['family', 'kids', 'children', 'grandkids', 'grandchildren', 'grandson', 'granddaughter'] },
  { id: 'back', label: 'Get back after time off', echo: 'getting back after time off', move: 'bodyweight-squat', why: 'needs no weight, so you can find your form again before adding any.', words: ['time off', 'get back', 'getting back', 'used to', 'break', 'again'] },
  { id: 'stairs', label: 'Stairs and hills', echo: 'stairs and hills', move: 'step-up', why: 'is a stair, practiced slowly. One leg lifts you at a time.', words: ['stairs', 'hill', 'hills', 'climb', 'walk', 'walking'] },
  { id: 'steady', label: 'Steadier on my feet', echo: 'feeling steady', move: 'single-leg-calf-raise', why: 'practices balancing on one foot, with a counter within reach.', words: ['steady', 'balance', 'falling', 'fall', 'wobbly'] },
  { id: 'independent', label: 'Stay independent', echo: 'staying independent', move: 'sit-to-stand', why: 'is getting up from a chair with your legs alone.', words: ['independent', 'independence', 'own', 'chair'] },
];
export const goalOf = (id: GoalId) => GOALS.find((g) => g.id === id)!;

export const EXPERIENCES: readonly { id: Experience; label: string; detail: string; move: string; back: string; words: readonly string[] }[] = [
  { id: 'new', label: 'I’m new to it', detail: 'Little or none so far', move: 'sit-to-stand', back: 'Then we teach every movement first, and begin with two sets of each.', words: ['new', 'never', 'beginner', 'little'] },
  { id: 'some', label: 'I’ve done some', detail: 'On and off, or long ago', move: 'bodyweight-squat', back: 'Then we begin lighter than you may remember. In one study, people who took ten weeks off got their strength back quickly.', words: ['some', 'on and off', 'used to', 'while ago', 'bit'] },
  { id: 'regular', label: 'I train most weeks', detail: 'I know the basics', move: 'goblet-squat', back: 'Then you get three sets and harder versions from the start.', words: ['regular', 'most weeks', 'every week', 'often', 'experienced', 'years'] },
];

/** Age sets one thing: the first rest between sets. A starting point they can change, not a health rule. */
export const AGES: readonly { id: AgeBand; label: string; rest: number }[] = [
  { id: 'under35', label: 'Under 35', rest: 60 }, { id: '35', label: '35 to 44', rest: 60 }, { id: '45', label: '45 to 54', rest: 75 }, { id: '55', label: '55 to 64', rest: 75 }, { id: '65', label: '65 to 74', rest: 90 }, { id: '75', label: '75 or over', rest: 90 },
];
export const restOf = (a: Answers) => AGES.find((x) => x.id === a.age)?.rest ?? 75;
export function ageBand(years: number): AgeBand { return years < 35 ? 'under35' : years < 45 ? '35' : years < 55 ? '45' : years < 65 ? '55' : years < 75 ? '65' : '75'; }
export const KG = 0.45359237;
export const showWeight = (pounds: number, units: Units) => `${Math.round(units === 'lb' ? pounds : pounds * KG)} ${units}`;
export const WEIGHT_RANGE = { lb: [80, 400], kg: [36, 181] } as const;
/** What a phone's health app might share in the preview. */
export const HEALTH_SAMPLE = { years: 52, pounds: 168 } as const;

/* ---------------- what is hard ---------------- */

export const LIMITS: readonly { id: LimitId; label: string; echo: string; /** A movement that asks for it. */ move: string; /** What they get instead. */ instead: string; why: string; help: string; words: readonly string[] }[] = [
  { id: 'floor', label: 'Getting down to the floor and up again', echo: 'getting down to the floor', move: 'glute-bridge', instead: 'hip-hinge', why: 'works the same hips, standing up', help: 'a chair beside you to get down and up', words: ['floor', 'get up off', 'getting down'] },
  { id: 'kneel', label: 'Kneeling', echo: 'kneeling', move: 'knee-push-up', instead: 'wall-push-up', why: 'is the same push, standing at a wall', help: 'a folded towel under your knees', words: ['kneel', 'kneeling', 'knees down'] },
  { id: 'lie', label: 'Lying on my back', echo: 'lying on your back', move: 'floor-press', instead: 'incline-push-up', why: 'trains the same chest and arms without lying down', help: 'a pillow, and time to sit up between sets', words: ['lying', 'lie down', 'on my back'] },
  { id: 'overhead', label: 'Reaching overhead', echo: 'reaching overhead', move: 'overhead-press', instead: 'side-raise', why: 'trains your shoulders and stops at shoulder height', help: 'one arm at a time, only as high as feels easy', words: ['overhead', 'above my head', 'reach up', 'reaching up'] },
  { id: 'bend', label: 'Bending forward', echo: 'bending forward', move: 'dumbbell-hinge', instead: 'sit-to-stand', why: 'trains your hips and legs while your back stays tall', help: 'a smaller bend, with no weight at first', words: ['bend', 'bending'] },
  { id: 'grip', label: 'Gripping or holding weights', echo: 'holding weights', move: 'goblet-squat', instead: 'bodyweight-squat', why: 'is the same squat with empty hands', help: 'light weights with thicker handles', words: ['grip', 'holding', 'hands', 'hold weights'] },
  { id: 'stand', label: 'Standing for long', echo: 'standing for long', move: 'standing-march', instead: 'sit-to-stand', why: 'gives you a seat between every one', help: 'a chair behind you and a longer rest', words: ['standing', 'stand for'] },
  { id: 'balance', label: 'Balancing on one foot', echo: 'balancing on one foot', move: 'single-leg-calf-raise', instead: 'calf-raise', why: 'keeps both feet on the floor', help: 'a counter to hold the whole time', words: ['balance', 'balancing', 'one foot', 'one leg', 'wobbly'] },
];
export const limitOf = (id: LimitId) => LIMITS.find((x) => x.id === id)!;
export const LIMIT_WORDS: readonly { id: Limit; label: string }[] = [{ id: 'cant', label: 'I can’t' }, { id: 'help', label: 'I can with help' }, { id: 'rather', label: 'I’d rather not' }];

/* ---------------- where and with what ---------------- */

export const PLACES: readonly { id: Place; label: string; at: string; move: string; words: readonly string[] }[] = [
  { id: 'home', label: 'Home', at: 'at home', move: 'sit-to-stand', words: ['home', 'house', 'garage', 'living room', 'basement'] },
  { id: 'gym', label: 'Gym', at: 'at the gym', move: 'supported-row', words: ['gym', 'health club', 'ymca', 'rec center'] },
  { id: 'outdoors', label: 'Outdoors', at: 'outdoors', move: 'standing-march', words: ['outdoors', 'outside', 'park', 'garden', 'yard', 'trail'] },
];
export const placeOf = (id: Place) => PLACES.find((p) => p.id === id)!;

/** `move`: a movement the person can show with it. `says`: what it is good for when nobody can show it yet. */
export type GearItem = { id: string; label: string; move?: string; says: string; words: readonly string[] };
const G: Record<string, GearItem> = Object.fromEntries(([
  ['dumbbells', 'Dumbbells', 'bent-over-row', 'Dumbbells open rows, presses, curls and carries.', 'dumbbell weights hand-weights'],
  ['adjustable', 'Adjustable dumbbells', 'goblet-squat', 'Adjustable dumbbells let you add a little weight at a time, which is how strength grows.', 'adjustable bowflex powerblock'],
  ['kettlebells', 'Kettlebells', undefined, 'Kettlebells are good for carries, rows and hinges.', 'kettlebell kettlebells'],
  ['barbell', 'Barbell and plates', undefined, 'A barbell lets you go heavier on squats and deadlifts, once your form is steady.', 'barbell plates olympic'],
  ['bench', 'Bench', 'supported-row', 'A bench gives you something to lean on for rows, and a height for push-ups.', 'bench'],
  ['rack', 'Squat rack', undefined, 'A rack holds the bar at shoulder height, and catches it if you need to stop.', 'rack squat-rack power-rack cage'],
  ['cable', 'Cable machine', undefined, 'A cable machine gives a smooth pull from any height, for rows and presses.', 'cable cables functional'],
  ['multigym', 'Full-body trainer', undefined, 'A full-body trainer puts presses, pulls and leg work in one seat.', 'multi-gym multigym full-body-trainer home-gym total-gym trainer'],
  ['legpress', 'Leg press', undefined, 'A leg press works your legs while your back is supported.', 'leg-press legpress'],
  ['pulldown', 'Lat pulldown', undefined, 'A lat pulldown is a pull-up you can set to any weight.', 'lat pulldown pull-down'],
  ['treadmill', 'Treadmill', 'standing-march', 'A treadmill is for warming up, and for walking on rest days.', 'treadmill'],
  ['bike', 'Exercise bike', undefined, 'A bike is for warming up, and for easy minutes on rest days.', 'bike cycle peloton spin'],
  ['rower', 'Rowing machine', undefined, 'A rowing machine warms up your legs and back together.', 'rower rowing erg'],
  ['bands', 'Bands', undefined, 'Bands give you a pull anywhere, and fit in a drawer.', 'band bands resistance'],
  ['mat', 'Mat', 'glute-bridge', 'A mat makes floor work comfortable.', 'mat yoga'],
  ['step', 'Step or low box', 'step-up', 'A step is for step-ups, which is stairs practiced slowly.', 'step box stepper'],
  ['chair', 'Sturdy chair', 'sit-to-stand', 'A sturdy chair is all you need for your first leg exercise.', 'chair seat'],
  ['pullup', 'Pull-up bar', undefined, 'A pull-up bar is for hanging, and later for pull-ups.', 'pull-up pullup chin-up'],
  ['straps', 'Hanging straps', undefined, 'Hanging straps let you row your own weight at any angle.', 'straps trx suspension rings'],
  ['medball', 'Medicine ball', undefined, 'A medicine ball is a weight you can hug, good for squats.', 'medicine ball slam'],
  ['parkbench', 'Park bench', 'incline-push-up', 'A park bench is the right height for push-ups.', 'bench park-bench'],
  ['stairs', 'Steps or stairs', 'step-up', 'Steps are for step-ups. One is enough.', 'steps stairs bleachers curb'],
  ['parkbars', 'Outdoor bars', undefined, 'Outdoor bars are for hanging and leaning rows.', 'bars playground calisthenics'],
] as const).map(([id, label, move, says, words]) => [id, { id, label, move, says, words: words.split(' ').map((w) => w.replace(/-/g, ' ')) }]));
export const gearOf = (id: string): GearItem => G[id];
export const GEAR: Record<Place, readonly { title: string; items: readonly string[] }[]> = {
  home: [
    { title: 'Weights', items: ['dumbbells', 'adjustable', 'kettlebells', 'barbell', 'bench', 'rack'] },
    { title: 'Machines', items: ['multigym', 'cable', 'treadmill', 'bike', 'rower'] },
    { title: 'Small things', items: ['chair', 'bands', 'mat', 'step', 'pullup', 'straps', 'medball'] },
  ],
  gym: [
    { title: 'Weights', items: ['dumbbells', 'kettlebells', 'barbell', 'bench', 'rack'] },
    { title: 'Machines', items: ['cable', 'legpress', 'pulldown', 'multigym', 'treadmill', 'bike', 'rower'] },
    { title: 'Small things', items: ['bands', 'mat', 'step', 'pullup', 'straps', 'medball'] },
  ],
  outdoors: [
    { title: 'What’s there', items: ['parkbench', 'stairs', 'parkbars'] },
    { title: 'What you bring', items: ['bands', 'dumbbells', 'kettlebells', 'mat', 'straps'] },
  ],
};
/** What a movement in the library needs, met by what they said they have. A wall is always there; outdoors a bench and steps count. */
const MEETS: Record<string, readonly string[]> = { dumbbells: ['dumbbells', 'adjustable'], bench: ['bench', 'parkbench'], chair: ['chair', 'bench', 'parkbench'], step: ['step', 'stairs'] };
const ownedIn = (a: Answers) => new Set(a.places.flatMap((p) => a.gear[p]));
export const has = (owned: ReadonlySet<string>, move: string) => movementById[move].gear.every((g) => g === 'wall' || (MEETS[g] ?? []).some((x) => owned.has(x)));
/** How many of the app's movements they can do with these things. */
export const opens = (ids: readonly string[]) => { const owned = new Set(ids); return Object.keys(movementById).filter((id) => has(owned, id)).length; };

/* ---------------- the week ---------------- */

export const DAYS: readonly { id: DayKey; short: string; name: string }[] = [
  { id: 'mon', short: 'Mon', name: 'Monday' }, { id: 'tue', short: 'Tue', name: 'Tuesday' }, { id: 'wed', short: 'Wed', name: 'Wednesday' }, { id: 'thu', short: 'Thu', name: 'Thursday' }, { id: 'fri', short: 'Fri', name: 'Friday' }, { id: 'sat', short: 'Sat', name: 'Saturday' }, { id: 'sun', short: 'Sun', name: 'Sunday' },
];
export const inOrder = (days: readonly DayKey[]) => DAYS.map((d) => d.id).filter((d) => days.includes(d));
export const SUGGESTED: readonly DayKey[] = ['mon', 'tue', 'wed', 'fri', 'sat'];
/** Movements the week shows, one a day, so no two training days look alike. */
export const dayMoves = ['goblet-squat', 'overhead-press', 'dumbbell-hinge', 'bent-over-row', 'split-squat', 'bicep-curl', 'suitcase-carry'] as const;
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
export function weekSays(days: readonly DayKey[]): string {
  const n = days.length, order = inOrder(days);
  if (!n) return 'Two or three days is a good start. You can add more later.';
  if (n === 1) return 'One day is a real start. Health guidance for adults is at least two, so add another when you’re ready.';
  const pair = order.map((d) => [d, DAYS[(DAYS.findIndex((x) => x.id === d) + 1) % 7].id] as const).find(([, next]) => days.includes(next));
  if (n >= 6) return `That leaves ${n === 6 ? 'one rest day' : 'no rest days'}. We suggest at least two, because muscle is still rebuilding a day or two after you train.`;
  const rest = `${COUNT[n]} days to train, ${COUNT[7 - n].toLowerCase()} to rest.`;
  if (!pair) return `${rest} Every workout has a day off after it, when your muscles rebuild.`;
  const name = (d: DayKey) => DAYS.find((x) => x.id === d)!.name;
  return `${rest} ${name(pair[0])} and ${name(pair[1])} are back to back. A day between them gives your muscles longer to rebuild.`;
}
/** What one day is for, next to the days around it. */
export function daySays(day: DayKey, days: readonly DayKey[]): { name: string; train: boolean; says: string } {
  const i = DAYS.findIndex((d) => d.id === day), before = DAYS[(i + 6) % 7], after = DAYS[(i + 1) % 7], train = days.includes(day);
  return { name: DAYS[i].name, train, says: train
    ? days.includes(after.id) ? `There’s a workout on ${after.name} too. Go easier that day if you’re still sore.` : `${after.name} is a rest day, so your muscles get time to rebuild.`
    : days.includes(before.id) ? `The muscles you trained on ${before.name} are rebuilding. A walk is still good.` : 'A free day. Walking, stretching and sport all fit here.' };
}

/* ---------------- the first plan ---------------- */

export type Planned = { id: string; name: string; sets: number; amount: number; unit: 'reps' | 'seconds'; perSide: boolean; /** Why it is in this person's plan. */ why: string; /** What it replaces, and because of which answer. */ instead: string | null; /** What changed for a sore area. */ gentler: string | null; /** A weight will be found for it in the assessment. */ weighted: boolean; swaps: readonly string[] };
export type Plan = { name: string; minutes: Minutes; rest: number; moves: readonly Planned[]; leftOut: readonly { name: string; why: string }[]; onHold: boolean };

type Pattern = 'squat' | 'hinge' | 'push' | 'pull' | 'step' | 'shoulders' | 'carry' | 'balance' | 'core' | 'arms';
type Choice = { id: string; asks?: readonly LimitId[]; /** Areas it works, so it starts gentler. */ loads: readonly InjuryArea[]; /** Areas it is never given to, however gently. */ never?: readonly InjuryArea[]; from?: Experience };
/** For each kind of movement, the choices from hardest to gentlest. The first one that fits the answers goes in. */
const CHOICES: Record<Pattern, readonly Choice[]> = {
  squat: [{ id: 'goblet-squat', asks: ['grip', 'stand'], loads: ['knee', 'hip', 'lower-back', 'elbow-wrist'], from: 'some' }, { id: 'bodyweight-squat', asks: ['stand'], loads: ['knee', 'hip', 'ankle-foot'], from: 'some' }, { id: 'sit-to-stand', loads: ['knee', 'hip'] }],
  hinge: [{ id: 'dumbbell-hinge', asks: ['bend', 'grip'], loads: ['lower-back', 'upper-back', 'hip', 'elbow-wrist'], never: ['lower-back'], from: 'some' }, { id: 'glute-bridge', asks: ['floor', 'lie'], loads: ['hip', 'lower-back'] }, { id: 'hip-hinge', asks: ['bend'], loads: ['lower-back', 'hip'] }, { id: 'side-leg-lift', asks: ['balance'], loads: ['hip'] }],
  push: [{ id: 'push-up', asks: ['floor'], loads: ['shoulder', 'elbow-wrist', 'neck', 'lower-back'], never: ['shoulder', 'elbow-wrist'], from: 'regular' }, { id: 'floor-press', asks: ['floor', 'lie', 'grip'], loads: ['shoulder', 'elbow-wrist'] }, { id: 'incline-push-up', asks: [], loads: ['shoulder', 'elbow-wrist', 'neck'], from: 'some' }, { id: 'wall-push-up', loads: ['shoulder', 'elbow-wrist'] }],
  pull: [{ id: 'bent-over-row', asks: ['bend', 'grip'], loads: ['lower-back', 'upper-back', 'shoulder', 'elbow-wrist', 'neck'], never: ['lower-back'], from: 'some' }, { id: 'supported-row', asks: ['grip'], loads: ['shoulder', 'elbow-wrist', 'upper-back'] }, { id: 'back-lift', asks: ['floor'], loads: ['lower-back', 'upper-back', 'neck'], never: ['lower-back', 'neck'] }],
  step: [{ id: 'reverse-lunge', asks: ['balance', 'kneel'], loads: ['knee', 'hip', 'ankle-foot'], never: ['knee'], from: 'regular' }, { id: 'step-up', asks: [], loads: ['knee', 'hip', 'ankle-foot'] }, { id: 'split-squat', asks: ['balance', 'kneel'], loads: ['knee', 'hip'], never: ['knee'] }],
  shoulders: [{ id: 'overhead-press', asks: ['overhead', 'grip'], loads: ['shoulder', 'neck', 'elbow-wrist', 'lower-back'], never: ['shoulder', 'neck'] }, { id: 'side-raise', asks: ['grip'], loads: ['shoulder', 'neck', 'elbow-wrist'] }],
  carry: [{ id: 'suitcase-carry', asks: ['grip', 'stand'], loads: ['lower-back', 'shoulder', 'elbow-wrist', 'ankle-foot'], never: ['lower-back'] }, { id: 'standing-march', asks: ['stand'], loads: ['hip', 'ankle-foot'] }],
  balance: [{ id: 'single-leg-calf-raise', asks: ['balance'], loads: ['ankle-foot'], never: ['ankle-foot'] }, { id: 'calf-raise', loads: ['ankle-foot'] }],
  core: [{ id: 'forearm-plank', asks: ['floor'], loads: ['shoulder', 'lower-back'], never: ['shoulder', 'lower-back'], from: 'regular' }, { id: 'dead-bug', asks: ['floor', 'lie'], loads: ['lower-back', 'neck'] }, { id: 'standing-march', asks: ['stand'], loads: ['hip', 'ankle-foot'] }],
  arms: [{ id: 'bicep-curl', asks: ['grip'], loads: ['elbow-wrist'] }],
};
const WANTS: Record<GoalId, readonly Pattern[]> = {
  stronger: ['squat', 'pull', 'push'], muscle: ['pull', 'arms', 'shoulders'], sport: ['step', 'core'], energy: ['carry', 'squat'], work: ['hinge', 'carry'], family: ['carry', 'squat'], back: ['squat', 'push'], stairs: ['step', 'balance'], steady: ['balance', 'step'], independent: ['squat', 'balance'],
};
const DOES: Record<Pattern, string> = {
  squat: 'It trains sitting down and standing up.', hinge: 'It trains picking things up with your hips.', push: 'It trains your chest and arms to push.', pull: 'It trains your back to pull, and balances the pushing.', step: 'It trains one leg at a time.',
  shoulders: 'It trains lifting to a shelf.', carry: 'It trains you to hold on and stand tall.', balance: 'It trains your ankles and balance.', core: 'It trains your middle to hold you steady.', arms: 'It trains lifting with your arms.',
};
const BASICS: readonly Pattern[] = ['squat', 'push', 'pull', 'hinge'], EXTRAS: readonly Pattern[] = ['step', 'balance', 'carry', 'core', 'shoulders', 'arms'];
export const MOVES_IN: Record<Minutes, number> = { 20: 4, 30: 5, 45: 7 };
const RANK: Record<Experience, number> = { new: 0, some: 1, regular: 2 };
const AREA_GENTLER: Record<InjuryArea, string> = {
  neck: 'Eyes level, and a lighter weight to begin.', shoulder: 'A shorter reach to begin, below where it pinches.', 'upper-back': 'Lighter and slower to begin.', 'lower-back': 'A smaller bend and no rush to add weight.', 'elbow-wrist': 'Straight wrists and a lighter grip to begin.',
  hip: 'A smaller range to begin.', knee: 'Less bend to begin, and slower on the way down.', 'ankle-foot': 'A hand on something sturdy to begin.', other: 'Smaller and slower to begin.',
};

/** New, severe or worsening pain that has not been checked yet. */
export const onHold = (a: Answers) => a.areas.length > 0 && (a.worsening === 'yes' || a.worsening === 'unsure');

export function buildPlan(a: Answers, minutes: Minutes = a.minutes ?? 30): Plan {
  const level = a.experience ?? 'new', owned = ownedIn(a), hold = onHold(a), leftOut: { name: string; why: string }[] = [];
  const cannot = (id: LimitId) => a.limits[id] === 'cant' || a.limits[id] === 'rather';
  const sore = (c: Choice) => a.areas.find((x) => x === 'other' || c.loads.includes(x));
  // The rest of the app asks the same question before it offers anything, so the first plan holds nothing it would leave out.
  const said = (word: Limit) => (Object.keys(a.limits) as LimitId[]).filter((id) => a.limits[id] === word), who = { profile: { name: '', units: a.units, onHold: false, limits: said('cant'), helped: said('help'), rather: said('rather') }, areas: { body: { sore: spotsFrom(a.areas, hold) } } };
  const suits = (c: Choice) => { const { is } = answerFor(who, c.id); return is === 'yes' || is === 'help'; };
  const wanted = [...new Set(a.goals.flatMap((g) => WANTS[g]))], count = MOVES_IN[minutes];
  const used = new Set<string>();
  const pick = (pattern: Pattern): Planned | null => {
    const within = CHOICES[pattern].filter((c) => has(owned, c.id) || (c.id === 'sit-to-stand' && a.places.includes('home'))).filter((c) => RANK[c.from ?? 'new'] <= RANK[level] && !used.has(c.id));
    const fits = within.filter((c) => !(c.asks ?? []).some(cannot) && (hold || !(c.never ?? []).some((x) => a.areas.includes(x)))), safe = fits.filter((c) => suits(c) && !(hold && sore(c)));
    if (hold && fits.length && !safe.length) { leftOut.push({ name: movementById[fits[0].id].name, why: `Left out until your ${areasPhrase(a.areas)} has been checked.` }); return null; }
    const chosen = safe.find((c) => !sore(c)) ?? safe[safe.length - 1]; if (!chosen) return null;
    const first = within[0], blocked = (first.asks ?? []).find(cannot), area = sore(chosen), item = movementById[chosen.id], goal = a.goals.find((g) => WANTS[g].includes(pattern));
    const helped = (chosen.asks ?? []).find((x) => a.limits[x] === 'help');
    used.add(chosen.id);
    return {
      id: chosen.id, name: item.name, sets: level === 'regular' && minutes > 20 ? 3 : 2, amount: item.start.reps ?? item.start.seconds ?? 8, unit: item.start.seconds ? 'seconds' : 'reps', perSide: !!item.perSide,
      why: goal ? `You chose ${goalOf(goal).echo}. ${DOES[pattern]}` : DOES[pattern],
      instead: blocked && first.id !== chosen.id ? `Instead of the ${movementById[first.id].name.toLowerCase()}, because ${limitOf(blocked).echo} ${a.limits[blocked] === 'cant' ? 'is hard for you' : 'isn’t for you'}.` : helped ? `With ${limitOf(helped).help}.` : null,
      gentler: area ? `For your ${areasPhrase([area])}: ${AREA_GENTLER[area].charAt(0).toLowerCase()}${AREA_GENTLER[area].slice(1)}` : null, weighted: item.gear.includes('dumbbells'),
      swaps: safe.filter((c) => c.id !== chosen.id).map((c) => c.id),
    };
  };
  const moves: Planned[] = [];
  const take = (patterns: readonly Pattern[], until: number) => { for (const p of patterns) { if (moves.length >= until || done.has(p)) continue; const m = pick(p); done.add(p); if (m) moves.push(m); } };
  const done = new Set<Pattern>();
  // What they came for leads, the four basics always get room, and the rest fills the time.
  take(wanted, Math.max(1, count - 2)); take(BASICS, count); take(wanted, count); take(EXTRAS, count);
  return { name: planName(a), minutes, rest: restOf(a), moves: moves.map((m) => swapped(m, a.swaps[m.id])), leftOut, onHold: hold };
}
/** Only a swap that still fits today's answers counts; one chosen before a health answer changed may not. */
function swapped(m: Planned, to?: string): Planned {
  const item = to && m.swaps.includes(to) ? movementById[to] : undefined; if (!item) return m;
  return { ...m, id: item.id, name: item.name, amount: item.start.reps ?? item.start.seconds ?? 8, unit: item.start.seconds ? 'seconds' : 'reps', perSide: !!item.perSide, weighted: item.gear.includes('dumbbells'), instead: `You swapped this in for the ${m.name.toLowerCase()}.`, gentler: m.gentler, swaps: [m.id, ...m.swaps.filter((s) => s !== item.id)] };
}
export function planName(a: Answers): string {
  const g = a.goals[0]; if (!g) return 'Full-body strength';
  return ({ stronger: 'Full-body strength', muscle: 'Full-body muscle', sport: 'Strength for your sport', energy: 'Short and strong', work: 'Strength for work', family: 'Strength for family life', back: 'Back into strength', stairs: 'Strength for stairs and hills', steady: 'Strong and steady', independent: 'Strength for everyday life' })[g];
}
export const amountOf = (m: Planned) => `${m.sets} sets of ${m.amount}${m.unit === 'seconds' ? ' seconds' : ''}${m.perSide ? ' each side' : ''}`;

/** What the app gets when someone finishes. Weights stay empty: they come from the assessment and the first workouts. */
export function resultOf(a: Answers): FirstResult {
  const plan = buildPlan(a), said = (word: Limit) => (Object.keys(a.limits) as LimitId[]).filter((id) => a.limits[id] === word);
  return { name: a.name.trim(), planName: plan.name, minutes: plan.minutes, days: inOrder(a.days.length ? a.days : ['mon', 'thu']), units: a.units, onHold: plan.onHold, limits: said('cant'), helped: said('help'), rather: said('rather'), sore: [...a.areas], avoid: a.avoid.trim(), moves: plan.moves.map((m) => ({ id: m.id, name: m.name, sets: m.sets, amount: m.amount, unit: m.unit, why: [m.why, m.instead, m.gentler].filter(Boolean).join(' '), ...(m.instead ? { instead: m.instead } : null) })) };
}

/* ---------------- getting around ---------------- */

/** Why Next waits, in the words shown on it. Null when the page is answered. */
export function missing(page: PageId, a: Answers): string | null {
  if (page === 'goals') return a.goals.length || a.goalNote ? null : 'Choose at least one';
  if (page === 'experience') return a.experience ? null : 'Choose the closest one';
  if (page === 'about') return !a.age ? 'Choose your age' : a.pounds === null ? 'Set your weight' : null;
  if (page === 'limits') return a.limitsNone || Object.keys(a.limits).length || a.avoid ? null : 'Choose any, or “None of these”';
  if (page === 'careful') return a.areas.length || a.areasNone || a.areasPrivate ? null : 'Choose any that fit';
  if (page === 'check') return a.worsening ? null : 'Choose one to go on';
  if (page === 'places') return a.places.length ? null : 'Choose at least one';
  if (page.startsWith('gear-')) { const p = page.slice(5) as Place; return a.gear[p].length || a.gearNote[p] ? null : 'Choose any, or “Nothing yet”'; }
  if (page === 'week') return a.days.length ? null : 'Choose at least one day';
  if (page === 'time') return a.minutes ? null : 'Choose a length';
  if (page === 'name') return a.name.trim() ? null : 'Type your name';
  return null;
}
/** The pages this person goes through, in order. */
export function route(a: Answers): PageId[] {
  return PAGES.filter((p) => (p === 'check' ? a.areas.length > 0 : p === 'pause' ? onHold(a) : p.startsWith('gear-') ? a.places.includes(p.slice(5) as Place) : true));
}
export function step(page: PageId, a: Answers, by: 1 | -1): PageId { const r = route(a), i = r.indexOf(page); return r[Math.max(0, Math.min(r.length - 1, i + by))]; }
/** How far along, from 0 to 1. The steps in between never move the bar backwards. */
export const progress = (page: PageId) => PAGES.indexOf(page) / (PAGES.length - 1);

/* ---------------- said or typed ---------------- */

const says = (text: string, words: readonly string[]) => words.some((w) => new RegExp(`(^|[^a-z])${w.replace(/[-]/g, '.')}`, 'i').test(text));
const numbers: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, twenty: 20, thirty: 30, forty: 40, 'forty five': 45, fifty: 50, sixty: 60, seventy: 70, eighty: 80 };
const numberIn = (text: string): number | null => { const d = text.match(/\d+(\.\d+)?/); if (d) return Number(d[0]); const tens = text.toLowerCase().match(/(twenty|thirty|forty|fifty|sixty|seventy|eighty)[ -]?(one|two|three|four|five|six|seven|eight|nine)?/); return tens ? numbers[tens[1]] + (numbers[tens[2]] ?? ({ eight: 8, nine: 9 } as Record<string, number>)[tens[2]] ?? 0) : null; };

/** What a sentence answers on this page, and how to say back what was understood. Nothing is applied until they agree. */
export function understand(page: PageId, text: string, a: Answers): { patch: Partial<Answers>; heard: string[] } {
  const t = text.toLowerCase(), none: { patch: Partial<Answers>; heard: string[] } = { patch: {}, heard: [] }; if (!t.trim()) return none;
  if (page === 'goals') {
    const hit = GOALS.filter((g) => says(t, g.words));
    return hit.length ? { patch: { goals: [...new Set([...a.goals, ...hit.map((g) => g.id)])] }, heard: hit.map((g) => g.label) } : { patch: { goalNote: text.trim() }, heard: [`In your words: ${text.trim()}`] };
  }
  if (page === 'experience') { const hit = [...EXPERIENCES].reverse().find((e) => says(t, e.words)); return hit ? { patch: { experience: hit.id }, heard: [hit.label] } : none; }
  if (page === 'about') {
    const pounds = t.match(/(\d{2,3})\s*(lb|pound|kilo|kg)/), years = t.match(/(?:i.?m|age|aged|am)\s+(\d{2})\b/) ?? t.match(/\b(\d{2})\s*(?:years|year)/), spoken = pounds || years ? null : numberIn(t), patch: Partial<Answers> = {}, heard: string[] = [];
    const age = years ? Number(years[1]) : spoken !== null && spoken < 100 ? spoken : null;
    if (age !== null) { const band = ageBand(age); Object.assign(patch, { age: band }); heard.push(`Age: ${AGES.find((x) => x.id === band)!.label}`); }
    const kg = pounds ? /k/.test(pounds[2]) : false, weight = pounds ? Number(pounds[1]) : spoken !== null && spoken >= 100 ? spoken : null;
    if (weight !== null) { Object.assign(patch, { pounds: kg ? weight / KG : weight, units: kg ? 'kg' : 'lb' }); heard.push(`Weight: ${Math.round(weight)} ${kg ? 'kg' : 'lb'}`); }
    return { patch, heard };
  }
  if (page === 'limits') {
    if (/^(no|none|nothing)\b/.test(t)) return { patch: { limits: {}, limitsNone: true }, heard: ['None of these'] };
    const how: Limit = /help|support|hold on/.test(t) ? 'help' : /rather not|don.t want|don.t like/.test(t) ? 'rather' : 'cant', hit = LIMITS.filter((l) => says(t, l.words));
    const word = LIMIT_WORDS.find((w) => w.id === how)!.label;
    return hit.length ? { patch: { limits: { ...a.limits, ...Object.fromEntries(hit.map((l) => [l.id, how])) }, limitsNone: false }, heard: hit.map((l) => `${l.label}: ${word.toLowerCase().replace('i ', 'I ').replace('i’d', 'I’d')}`) } : { patch: { avoid: text.trim(), limitsNone: false }, heard: [`To avoid: ${text.trim()}`] };
  }
  if (page === 'careful') {
    if (/^(no|none|nothing)\b/.test(t)) return { patch: { areas: [], areasNone: true, worsening: null }, heard: ['Nothing right now'] };
    const words: Record<InjuryArea, readonly string[]> = { neck: ['neck'], shoulder: ['shoulder'], 'upper-back': ['upper back'], 'lower-back': ['lower back', 'my back', 'bad back', 'back pain'], 'elbow-wrist': ['elbow', 'wrist', 'hand'], hip: ['hip'], knee: ['knee'], 'ankle-foot': ['ankle', 'foot', 'feet', 'heel'], other: ['somewhere else'] };
    const hit = AREAS.filter((x) => says(t, words[x.key]));
    return hit.length ? { patch: { areas: [...new Set([...a.areas, ...hit.map((x) => x.key)])], areasNone: false, areasPrivate: false, worsening: null }, heard: hit.map((x) => x.label) } : none;
  }
  // The health check takes only a plain yes, no or not sure. A “no” with anything worrying after it is asked again.
  if (page === 'check') { const w: Worsening | null = /not sure|unsure|maybe|don.t know/.test(t) ? 'unsure' : /^\s*(yes|yeah|it is|worse)/.test(t) ? 'yes' : /^\s*no\b/.test(t) && !/worse|severe|\bnew\b|\bbut\b/.test(t) ? 'no' : null; return w ? { patch: { worsening: w }, heard: [w === 'yes' ? 'Yes' : w === 'no' ? 'No' : 'I’m not sure'] } : none; }
  if (page === 'places') { const hit = PLACES.filter((p) => says(t, p.words)); return hit.length ? { patch: { places: PLACES.map((p) => p.id).filter((p) => a.places.includes(p) || hit.some((h) => h.id === p)) }, heard: hit.map((p) => p.label) } : none; }
  if (page.startsWith('gear-')) {
    const p = page.slice(5) as Place, ids = GEAR[p].flatMap((g) => g.items), hit = ids.filter((id) => says(t, G[id].words)).filter((id) => id !== 'dumbbells' || !/adjustable/.test(t));
    return hit.length ? { patch: { gear: { ...a.gear, [p]: [...new Set([...a.gear[p].filter((x) => x !== 'none'), ...hit])] } }, heard: hit.map((id) => G[id].label) } : { patch: { gearNote: { ...a.gearNote, [p]: text.trim() }, gear: { ...a.gear, [p]: a.gear[p].filter((x) => x !== 'none') } }, heard: [`Also: ${text.trim()}`] };
  }
  if (page === 'week') {
    const hit = DAYS.filter((d) => says(t, [d.name.toLowerCase(), `${d.short.toLowerCase()}\\b`])).map((d) => d.id), days = /every ?day|all week/.test(t) ? DAYS.map((d) => d.id) : /weekend/.test(t) ? [...hit, 'sat' as const, 'sun' as const] : /weekdays/.test(t) ? DAYS.slice(0, 5).map((d) => d.id) : hit;
    return days.length ? { patch: { days: inOrder(days), keepDays: false }, heard: inOrder(days).map((d) => DAYS.find((x) => x.id === d)!.name) } : none;
  }
  if (page === 'time') { const n = /half an hour|half hour/.test(t) ? 30 : /three quarters/.test(t) ? 45 : numberIn(t); if (n === null) return none; const m: Minutes = n <= 24 ? 20 : n <= 37 ? 30 : 45; return { patch: { minutes: m }, heard: [`${m} minutes`] }; }
  if (page === 'name') { const name = text.trim().replace(/^(my name is|i.?m|call me|it.?s)\s+/i, '').replace(/[.!]$/, ''); return { patch: { name: sentence(name).slice(0, 30) }, heard: [sentence(name).slice(0, 30)] }; }
  return none;
}
