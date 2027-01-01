// Know your starting point: the questions, the three check-ins and the rules that turn them into a first plan.
// Pure data and functions. Nothing here is stored or sent, and no reading is ever turned into a score, an age or a pass.
import type { PersonMove, Scene } from './body/contract';
import type { FactId } from './facts';
import type { LookId, ToneId } from './settings';

/* ---------------- screens ---------------- */

export const SCREENS = [
  { id: 'welcome', part: 'Welcome', tone: 'sage' },
  { id: 'aim', part: 'You', tone: 'paper' },
  { id: 'experience', part: 'You', tone: 'paper' },
  { id: 'expect', part: 'You', tone: 'mist' },
  { id: 'place', part: 'Your week', tone: 'paper' },
  { id: 'week', part: 'Your week', tone: 'sand' },
  { id: 'rules', part: 'Your week', tone: 'mist' },
  { id: 'care', part: 'Taking care', tone: 'paper' },
  { id: 'checks', part: 'Check-ins', tone: 'sage' },
  { id: 'start', part: 'Your starting point', tone: 'sand' },
  { id: 'weight', part: 'One optional detail', tone: 'paper' },
  { id: 'plan', part: 'Your first plan', tone: 'paper' },
  { id: 'keep', part: 'Keeping it', tone: 'mist' },
  { id: 'ready', part: 'First workout', tone: 'sage' },
] as const satisfies readonly { id: string; part: string; tone: ToneId }[];
export type ScreenId = (typeof SCREENS)[number]['id'];
export const SCREEN_IDS: readonly ScreenId[] = SCREENS.map((s) => s.id);

/* ---------------- answers ---------------- */

export type Aim = 'ease' | 'steady' | 'strong' | 'active' | 'return';
export type Experience = 'new' | 'some' | 'regular';
export type Place = 'home' | 'gym' | 'both';
export type Kit = 'chair' | 'counter' | 'dumbbells' | 'bands';
export type Area = 'knees' | 'hips' | 'back' | 'shoulders' | 'wrists' | 'dizzy';
export type Asked = 'no' | 'yes' | 'unsure';
export type Minutes = 15 | 25 | 40;
export type Day = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export const DAYS: readonly { id: Day; short: string; name: string }[] = [
  { id: 'mon', short: 'Mon', name: 'Monday' }, { id: 'tue', short: 'Tue', name: 'Tuesday' }, { id: 'wed', short: 'Wed', name: 'Wednesday' }, { id: 'thu', short: 'Thu', name: 'Thursday' },
  { id: 'fri', short: 'Fri', name: 'Friday' }, { id: 'sat', short: 'Sat', name: 'Saturday' }, { id: 'sun', short: 'Sun', name: 'Sunday' },
];

export type CheckId = 'rise' | 'balance' | 'reach';
export type Feel = 'light' | 'some' | 'hard';
/** `value`: rises counted, seconds on one leg, or a reach level 0 to 3. `seconds`: how long the rising lasted, if it ended early. */
export type Reading = Readonly<{ how: 'now' | 'memory'; value: number; easier: boolean; feel: Feel | null; seconds?: number }>;

export type Answers = Readonly<{
  look: LookId;
  aim: Aim | null;
  experience: Experience | null;
  place: Place | null;
  kit: readonly Kit[];
  days: readonly Day[];
  minutes: Minutes;
  areas: readonly Area[]; areasNone: boolean;
  /** Is any of it new, severe or getting worse. */ worse: Asked | null;
  /** Heart, metabolic or kidney condition, or told to limit activity. */ condition: Asked | null;
  /** The person says a clinician has told them they can go ahead. */ cleared: boolean;
  checks: Readonly<Partial<Record<CheckId, Reading | 'skipped'>>>;
  compareWeeks: 0 | 4 | 8 | 12;
  weight: number | null; unit: 'lb' | 'kg';
  swaps: Readonly<Record<string, number>>;
  /** Repetitions or seconds the person set on the plan, by movement. */ amounts: Readonly<Record<string, number>>;
  keep: 'phone' | 'account' | null; healthConsent: boolean; reminders: boolean;
}>;

export const EMPTY: Answers = {
  look: 'standard', aim: null, experience: null, place: null, kit: ['chair', 'counter'], days: ['tue', 'fri'], minutes: 25, areas: [], areasNone: false, worse: null, condition: null, cleared: false,
  checks: {}, compareWeeks: 8, weight: null, unit: 'lb', swaps: {}, amounts: {}, keep: null, healthConsent: false, reminders: false,
};
/** What is usually there. Choosing a place fills this in, and every item can be taken away again. */
export const usualKit = (place: Place): readonly Kit[] => (place === 'home' ? ['chair', 'counter'] : ['chair', 'counter', 'dumbbells']);
/** What a reviewer sees when a later screen is opened directly. */
export const SAMPLE: Answers = {
  ...EMPTY, aim: 'ease', experience: 'some', place: 'home', kit: ['chair', 'counter', 'dumbbells'], areas: ['knees'], worse: 'no', condition: 'no',
  checks: { rise: { how: 'now', value: 11, easier: false, feel: 'some' }, balance: { how: 'now', value: 18, easier: false, feel: 'some' }, reach: { how: 'memory', value: 2, easier: false, feel: null } },
};

export type Reply = Readonly<{ /** Why Form suits this answer. */ why: string; /** What an ordinary day could look like. */ life?: string; fact?: FactId }>;
export type Choice<T extends string> = Readonly<{ id: T; title: string; reply: Reply }>;

export const AIMS: readonly Choice<Aim>[] = [
  { id: 'ease', title: 'Everyday things with less effort', reply: { why: 'Rising from a chair opens every session. From 25 minutes up, a carry joins in, or a slow march if you have no weights.', life: 'A low sofa, a full shopping bag, a second flight of stairs: things you do without planning for them.', fact: 'overview' } },
  { id: 'steady', title: 'Steadier on my feet', reply: { why: 'Balance comes first in every session, while your legs are fresh, always beside something solid.', life: 'Putting on a sock while standing, or crossing wet grass without looking for a hand.', fact: 'overview' } },
  { id: 'strong', title: 'Stronger, with more muscle', reply: { why: 'Rising and rowing, the two largest movements, get one more set than the rest.', life: 'The suitcase goes in the overhead locker, and you don’t think about it beforehand.', fact: 'over50' } },
  { id: 'active', title: 'Keep doing what I love', reply: { why: 'From 25 minutes up, heel raises join your session, for the lower legs that walks, courts and gardens rely on.', life: 'The long walk on Sunday, and legs that are ready for Monday.', fact: 'overview' } },
  { id: 'return', title: 'Come back after time away', reply: { why: 'You begin with two sets of everything, and any weight starts a step lighter.', life: 'A few familiar movements, twice a week, that begin to feel like yours again.', fact: 'pause' } },
];

export const EXPERIENCES: readonly Choice<Experience>[] = [
  { id: 'new', title: 'I’m new to it', reply: { why: 'Every movement is shown before you do it, and any weight begins at its lightest.', fact: 'over50' } },
  { id: 'some', title: 'Some, on and off', reply: { why: 'You’ll recognize most movements. Weights begin light, and you can change them as you go.', fact: 'pause' } },
  { id: 'regular', title: 'Most weeks', reply: { why: 'With 25 minutes or more you’ll do three sets, and you can adjust every weight as you go.', fact: 'shortOfFailure' } },
];

/** Coming back gently wins over a habit of three sets, and the screen says so. */
export const experienceReply = (a: Answers, id: Experience): string => (a.aim === 'return' && id === 'regular' ? 'You asked to come back gently, so you begin with two sets, a step lighter than usual.' : EXPERIENCES.find((e) => e.id === id)!.reply.why);

export const PLACES: readonly { id: Place; title: string }[] = [{ id: 'home', title: 'At home' }, { id: 'gym', title: 'At a gym' }, { id: 'both', title: 'Some of each' }];
export const KITS: readonly { id: Kit; title: string }[] = [
  { id: 'chair', title: 'A firm chair' }, { id: 'counter', title: 'A kitchen counter' }, { id: 'dumbbells', title: 'Dumbbells' }, { id: 'bands', title: 'Bands' },
];
export const kitsAt = (place: Place | null): readonly { id: Kit; title: string }[] => (place === 'gym' ? KITS.map((k) => (k.id === 'chair' ? { ...k, title: 'A bench' } : k.id === 'counter' ? { ...k, title: 'A rail or bar' } : k)) : KITS);
/** What each area changes. Every sentence is something `buildPlan` does. */
export const AREAS: readonly { id: Area; title: string; change: string }[] = [
  { id: 'knees', title: 'Knees', change: 'Rising starts from a higher seat, so your knees bend less.' },
  { id: 'hips', title: 'Hips', change: 'Rising starts from a higher seat, and any hip hinge stays short.' },
  { id: 'back', title: 'Lower back', change: 'Rowing begins without weight, and so does any hinging or carrying.' },
  { id: 'shoulders', title: 'Shoulders', change: 'Nothing goes overhead. Your arms rise to chest height at most.' },
  { id: 'wrists', title: 'Hands or wrists', change: 'You press against a wall, with less weight on your hands.' },
  { id: 'dizzy', title: 'Dizziness or falls', change: 'You hold on for balance and marching, and the timed check-ins on your feet are left out.' },
];

export const list = (words: readonly string[]): string => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

/* ---------------- what usually comes first ---------------- */

export type Stage = Readonly<{ id: string; when: string; title: string; feel: string; life: string; fact: FactId; /** A range from the study, drawn to scale. */ span?: { scale: number; from: number; to: number; low: string; high: string; typical?: { at: number; text: string }; says: string; title: string } }>;
export const STAGES: readonly Stage[] = [
  { id: 'first', when: 'First session', title: 'Lighter than a workout may sound', feel: 'You stop each set with something left. Some soreness over the next days is common, and lighter work is fine meanwhile.', life: 'The stairs may remind you that you did something new.', fact: 'shortOfFailure' },
  { id: 'weeks', when: 'First weeks', title: 'The movements feel familiar', feel: 'Form keeps these weeks light and works on skill first: slower, smoother, less to think about. A missed week is fine. You pick up near where you were.', life: 'You set out the chair and already know what comes next.', fact: 'habit',
    span: { title: 'Days until a new habit settled', scale: 260, from: 18, to: 254, low: '18', high: '254 days', typical: { at: 60, text: 'often about two months' }, says: 'New habits settled after anywhere from 18 to 254 days, often about two months.' } },
  { id: 'months', when: 'Three months', title: 'Strength you can compare', feel: 'Several studies measure again around now. On the same program some people change a lot and some very little.', life: 'You repeat a check-in and see your own two marks, side by side.', fact: 'range',
    span: { title: 'Strength gained by 585 people on one 12-week program', scale: 250, from: 0, to: 250, low: '0%', high: '250%', says: 'Strength gains ranged from 0% to 250% among 585 people on the same 12-week program.' } },
  { id: 'year', when: 'A year', title: 'A part of the week', feel: 'In one large set of gym records, people who trained once a week were clearly stronger after a year. By now it is mostly about keeping it pleasant.', life: 'It has its own half hour in the week, and nobody needs to remind you.', fact: 'weekly',
    span: { title: 'Strength gained in a first year, one session a week', scale: 100, from: 30, to: 50, low: '30%', high: '50%', says: 'Roughly 30 to 50% more strength in the first year, in gym records of 14,690 adults.' } },
];

/* ---------------- how a study becomes a choice ---------------- */

export type Rule = Readonly<{ id: string; title: string; fact: FactId; /** What the study made Form do. */ choice: (a: Answers) => string }>;
const DAY_NAME = (d: Day) => DAYS.find((x) => x.id === d)!.name;
export const RULES: readonly Rule[] = [
  { id: 'twice', title: 'How often', fact: 'twice', choice: (a) => (a.days.length >= 2 ? `Each of your ${a.days.length} days works legs, pushing, pulling and balance.` : `You chose one day${a.days.length ? `, ${DAY_NAME(a.days[0])}` : ''}. It works legs, pushing, pulling and balance. A second day is there when you want it.`) },
  { id: 'short', title: 'How hard', fact: 'shortOfFailure', choice: () => 'Your sets are meant to end while you could still do one or two more. If one feels like the limit, you can make the next one lighter.' },
  { id: 'yours', title: 'Whose pace', fact: 'range', choice: () => 'People differ so much on one program that an average says little about you. Form compares you only with your own earlier marks.' },
  { id: 'enjoy', title: 'Which moves', fact: 'enjoyment', choice: () => 'Any movement you don’t care for can be swapped for another way of doing it, before or during a workout.' },
];
export const NOT_KNOWN: readonly string[] = [
  'Form can’t see your health history, and it can’t tell why something hurts.',
  'It doesn’t diagnose or treat anything, and it doesn’t replace a clinician.',
  'It can’t say how quickly you’ll change.',
  'Where research gives no answer, such as how many repetitions to begin with, Form makes a careful choice and says so.',
];

export const workoutName = 'First session: whole body';

/* ---------------- check-ins ---------------- */

export const REACH_LEVELS = [
  { title: 'Below my shoulders', short: 'Lower', at: 0.32, plain: 'below the shoulders' },
  { title: 'Shoulder height', short: 'Shoulder height', at: 0.5, plain: 'at shoulder height' },
  { title: 'Above my eyes', short: 'Above my eyes', at: 0.76, plain: 'above your eyes' },
  { title: 'Beside my ears', short: 'Beside my ears', at: 1, plain: 'beside your ears' },
] as const;
export const RISE_MEMORY = [
  { value: 4, easier: true, title: 'I push up with my hands', plain: 'with your hands' },
  { value: 8, easier: false, title: 'Without hands, with some effort', plain: 'without hands, with some effort' },
  { value: 12, easier: false, title: 'Without hands, comfortably', plain: 'without hands, comfortably' },
] as const;
export const BALANCE_MEMORY = [
  { value: 3, easier: true, title: 'I hold on to something', plain: 'holding on' },
  { value: 8, easier: false, title: 'For a moment, like putting on a sock', plain: 'for a moment' },
  { value: 20, easier: false, title: 'For a good while', plain: 'for a good while' },
] as const;

export type Check = Readonly<{
  id: CheckId; name: string; ask: string; /** What it takes. */ takes: string; move: PersonMove;
  how: string; safe: readonly string[]; easier: { off: string; on: string; note: string }; memory: string; tells: string;
}>;
export const CHECKS: readonly Check[] = [
  {
    id: 'rise', name: 'Rising from a chair', ask: 'How many times can you stand up in 30 seconds?', takes: '30 seconds, one firm chair', move: 'rise',
    how: 'Sit toward the front, feet flat. Stand fully up, then sit down with control. Go at a pace you could keep.',
    safe: ['Chair against a wall, no wheels. Shoes on, or bare feet.', 'Phone propped where you can see and reach it.', 'Stop for chest pain, dizziness or shortness of breath.'],
    easier: { off: 'Arms free', on: 'Hands on the chair', note: 'Push up with your hands. Next time you compare with the same version.' },
    memory: 'Lately, how do you get up from a dining chair?', tells: 'It sets how many rises your first set asks for, and whether you begin with a cushion and your hands.',
  },
  {
    id: 'balance', name: 'Standing on one leg', ask: 'How long is it comfortable to stand on one leg?', takes: 'Up to 30 seconds, beside a counter', move: 'balance',
    how: 'Stand tall beside the counter. Lift one foot a little behind you. Put it down whenever you want to.',
    safe: ['Stay within reach of a counter, and clear the floor.', 'If you’ve fallen lately, answer from memory instead.', 'Stop for chest pain, dizziness or shortness of breath.'],
    easier: { off: 'Hand nearby', on: 'Fingertips on it', note: 'Rest your fingertips on the counter the whole time.' },
    memory: 'Lately, how long can you stand on one leg?', tells: 'It sets how long each balance hold lasts, and whether you hold on.',
  },
  {
    id: 'reach', name: 'Raising both arms', ask: 'How high do your arms go comfortably?', takes: 'A few seconds, no equipment', move: 'reach',
    how: 'Stand or sit tall. Raise both arms in front of you as high as is comfortable, then slide to the height that matches.',
    safe: ['Move slowly, and stop before anything hurts.'],
    easier: { off: 'Standing', on: 'Seated', note: 'Sit tall, both feet on the floor.' },
    memory: 'When you reach for a high shelf, how high do your arms go?', tells: 'It decides whether your arms work overhead or only to chest height.',
  },
];
export const checkOf = (id: CheckId): Check => CHECKS.find((c) => c.id === id)!;
export const isReading = (r: Reading | 'skipped' | undefined): r is Reading => !!r && r !== 'skipped';

/** Health answers that make Form suggest a conversation with a clinician. */
export const flagged = (a: Answers): boolean => a.condition === 'yes' || a.condition === 'unsure' || a.worse === 'yes' || a.worse === 'unsure';
/** Until the person says a clinician agrees, Form holds back the timed check-ins and any added weight. */
export const checkFirst = (a: Answers): boolean => flagged(a) && !a.cleared;
/** Whether a timed version is offered. A check-in can always be answered from memory or skipped. */
export const canTry = (id: CheckId, a: Answers): boolean => id === 'reach' || (!checkFirst(a) && !a.areas.includes('dizzy'));

/** Up to four rises or five seconds, counted just now: the plan then begins with something to hold. */
export const few = (id: CheckId, r: Reading): boolean => r.how === 'now' && r.value <= (id === 'rise' ? 4 : 5);
const needsHands = (id: CheckId, r: Reading): boolean => r.easier || few(id, r);
/** A reading in words. It never says whether that is good, and a very small one is shown as the way it begins. */
export function readingText(id: CheckId, r: Reading): { value: string; unit: string; detail: string } {
  if (id === 'reach') return { value: REACH_LEVELS[r.value].title, unit: '', detail: r.how === 'memory' ? 'From memory' : r.easier ? 'Seated' : 'Standing' };
  const options = id === 'rise' ? RISE_MEMORY : BALANCE_MEMORY;
  if (r.how === 'memory') return { value: options.find((o) => o.value === r.value)?.title ?? '', unit: '', detail: 'From memory' };
  if (r.value === 0) return { value: id === 'rise' ? 'Beginning with hands to help' : 'Beginning with something to hold', unit: '', detail: '' };
  if (id === 'rise') return { value: String(r.value), unit: `${r.value === 1 ? 'rise' : 'rises'} in ${r.seconds ?? 30} seconds`, detail: r.easier ? 'Hands on the chair' : 'Arms free' };
  return { value: String(r.value), unit: r.value === 1 ? 'second on one leg' : 'seconds on one leg', detail: r.easier ? 'Holding on' : 'Something solid nearby' };
}

/** What this reading changes in the plan, in one sentence, read from the plan itself. */
export function readingChange(id: CheckId, r: Reading, a: Answers = EMPTY): string {
  const plan = buildPlan({ ...a, swaps: {}, amounts: {}, checks: { ...a.checks, [id]: r } });
  if (id === 'rise') {
    const n = plan.find((m) => m.id === 'rise')!.sets[0].amount, first = `Your first set asks for ${n} rises`;
    if (few('rise', r)) return `${first}, from a cushion, with your hands to help.`;
    if (r.how === 'memory') return `${first}${r.easier ? ', with your hands to help' : ''}. If that feels like too many or too few, you can change it on the plan.`;
    return `${first}${r.easier ? ', with your hands to help' : ''}. That is well below what you counted, so you finish before you tire.`;
  }
  if (id === 'balance') { const m = plan.find((x) => x.id === 'balance')!; return `Each balance hold lasts ${m.sets[0].amount} seconds, ${m.easier ? 'holding on to something solid' : 'with something solid in reach'}.`; }
  const m = plan.find((x) => x.id === 'reach');
  if (!m) return 'A 15-minute session has no arm raise. This mark is kept for when you choose a longer one.';
  return m.name.includes('chest') ? 'In your plan, your arms rise to chest height and no further for now.' : `Your plan includes ${m.sets[0].load ? 'a light overhead press' : 'an overhead reach, without weight'}.`;
}
/** The same, short enough to stand under a mark. */
export function readingPays(id: CheckId, plan: readonly Move[]): string | null {
  const m = plan.find((x) => x.id === id); if (!m) return null;
  return id === 'rise' ? `Your first set: ${m.sets[0].amount} rises` : id === 'balance' ? `Each hold in your plan: ${m.sets[0].amount} seconds` : m.scene.low ? 'In your plan: to chest height' : 'In your plan: overhead, as far as is comfortable';
}
/** A mark that felt like hard work sets a gentler beginning. */
const gentle = (r: Reading): number => (r.feel === 'hard' ? r.value * 0.8 : r.value);
/** What a remembered answer begins with. A person who holds on can hold for longer, so holding on never means less. */
const RISE_FROM_MEMORY: Readonly<Record<number, number>> = { 4: 5, 8: 6, 12: 8 }, HOLD_FROM_MEMORY: Readonly<Record<number, number>> = { 3: 10, 8: 6, 20: 15 };
export const riseReps = (r: Reading): number => (r.how === 'memory' ? RISE_FROM_MEMORY[r.value] ?? 6 : few('rise', r) ? 3 : Math.min(12, Math.max(3, Math.round(gentle(r) / 2))));
export const holdSeconds = (r: Reading): number => (r.how === 'memory' ? HOLD_FROM_MEMORY[r.value] ?? 8 : few('balance', r) ? 8 : Math.min(20, Math.max(4, Math.round((gentle(r) * 2) / 3))));

/* ---------------- the first plan ---------------- */

export type WorkSet = Readonly<{ amount: number; unit: 'reps' | 'sec'; /** Null means bodyweight. */ load: number | null }>;
export type Move = Readonly<{
  id: string; name: string; figure: PersonMove; easier: boolean; /** What the picture must show to match the words. */ scene: Scene; sets: readonly WorkSet[]; each?: string; /** Two dumbbells are held, one in each hand. */ pair: boolean;
  /** Why it is in the plan, and which answer decided how it looks. */ why: string; from: string; fact: FactId | null; cues: readonly string[]; options: number; /** Which of the two ways it is, so an amount belongs to one of them. */ key?: string;
}>;

type Draft = Omit<Move, 'options' | 'sets' | 'scene' | 'pair'> & { scene?: Scene; amount: number; unit?: 'sec'; load?: number | null; more?: boolean };
/** Dumbbells as they usually stand on a rack. A first set takes the next one down. */
const RACK = [3, 5, 8, 10, 12, 15, 20] as const;
const lighter = (load: number): number => [...RACK].reverse().find((x) => x < load) ?? load;
const same = (count: number, d: Draft): WorkSet[] => Array.from({ length: count }, (_, i) => ({
  // The first set of a loaded movement is lighter. Every set asks for the same amount, which is the one the plan lets people change.
  amount: d.amount,
  unit: d.unit ?? 'reps', load: d.load ? (i === 0 ? lighter(d.load) : d.load) : null,
}));

const YOURS = 'You chose this one';
/**
 * The first session. Each place in it holds two ways of doing the same job, so a swap never repeats a movement.
 * 15 minutes holds four movements, 25 holds six and 40 holds eight. If a clinician should be asked first, everything is
 * at its gentlest: no added weight, two sets, a higher seat, something to hold and nothing overhead.
 */
export function buildPlan(a: Answers): Move[] {
  const ask = checkFirst(a), back = a.aim === 'return', has = (x: Area) => a.areas.includes(x), gym = a.place === 'gym';
  const sets = a.experience === 'regular' && a.minutes > 15 && !ask && !back ? 3 : 2, bells = a.kit.includes('dumbbells') && !ask, bands = a.kit.includes('bands') && !ask;
  const pounds = (a.experience === 'regular' ? 15 : a.experience === 'some' ? 8 : 5) - (back ? (a.experience === 'regular' ? 5 : a.experience === 'some' ? 3 : 2) : 0);
  const rise = a.checks.rise, balance = a.checks.balance, reach = a.checks.reach, free = !has('back');
  const support = a.kit.includes('counter') ? (gym ? 'rail' : 'counter') : 'wall', edge = support !== 'wall', beside: Scene = support === 'counter' ? {} : { support };
  const reps = isReading(rise) ? riseReps(rise) : 6, hands = isReading(rise) && needsHands('rise', rise), cushion = has('knees') || has('hips') || ask || (isReading(rise) && few('rise', rise));
  const hold = isReading(balance) ? holdSeconds(balance) : 8, tips = ask || has('dizzy') || (isReading(balance) && needsHands('balance', balance));
  const overhead = !ask && !has('shoulders') && isReading(reach) && reach.value >= 2;
  const care = 'The gentlest version, until you’ve talked with a clinician';

  const chair = a.kit.includes('chair'), seat = gym ? (chair ? ' from a bench' : ' from a box') : chair ? '' : ' from your bed', on = gym ? (chair ? 'bench' : 'box') : chair ? 'seat' : 'edge of the bed';
  const standing = (h: boolean, c: boolean, own: boolean): Draft => ({
    id: own ? 'rise' : 'rise2', name: `Sit to stand${seat}${h && c ? ', cushion and hands' : h ? ', with hands' : c ? ', higher seat' : ''}`, figure: 'rise', easier: h, amount: reps, more: true, scene: { seat: gym ? 'box' : !chair ? 'bed' : c ? 'cushion' : undefined }, fact: 'overview',
    why: c ? 'It trains the legs for chairs and stairs. A cushion raises the seat, so your knees and hips bend less.' : 'It trains the legs for chairs, stairs and getting out of the car.',
    from: !own ? YOURS : ask ? care : isReading(rise) ? (rise.how === 'memory' ? 'From what you remember about getting up' : few('rise', rise) ? 'A cushion and your hands make the first sets steady' : `You counted ${rise.value} rises, and a first set stays well below that`) : 'Six is a careful start without a check-in',
    cues: [...(c ? [`Put a firm cushion on the ${on}`] : []), 'Feet flat, a little behind your knees', h ? 'Push up with your hands, then stand' : 'Lean forward, then stand', 'Sit down slowly, all the way'],
  });
  const [altHands, altCushion] = !hands && !cushion ? [false, true] : hands && cushion ? [true, false] : [true, true];
  const wall: Draft = { id: 'wall', name: 'Wall press', figure: 'press', easier: true, amount: 10, scene: { support: 'wall' }, fact: 'twice', why: 'It trains the chest and arms, with less weight on your hands.', from: YOURS, cues: ['Stand an arm’s length away', 'Bend your elbows slowly', 'Press until your arms are straight'] };
  const press: Draft = { id: 'press', name: edge ? (gym ? 'Press at a rail' : 'Counter press') : 'Press at a sturdy table', figure: 'press', easier: false, amount: 8, scene: edge ? beside : { support: 'table' }, fact: 'twice', why: 'It trains the chest and arms, without getting down to the floor.', from: edge ? (gym ? 'Uses the rail at your gym' : 'Uses your kitchen counter') : YOURS, cues: ['Hands under your shoulders', 'Body in one line', 'Chest toward the edge, then press away'] };
  const onWall = has('wrists') || ask || !edge, rowLoad = bells && free ? pounds : null, banded = !rowLoad && bands && free;
  const heel: Draft = { id: 'heel', name: `Heel raise at the ${support}`, figure: 'heel', easier: true, amount: 8, scene: beside, fact: 'overview', why: 'It trains the calves, which push you up every stair.', from: a.aim === 'active' ? 'For the things you love doing on your feet' : 'Added because you chose 40 minutes', cues: [`Fingertips on the ${support}`, 'Rise slowly onto your toes', 'Lower for longer than you rise'] };
  const short = has('hips') || has('back') || ask, hinge: Draft = {
    id: 'hinge', name: short ? 'Short hip hinge' : bells ? 'Hip hinge with dumbbells' : 'Hip hinge', figure: 'hinge', easier: false, amount: 8, load: bells && !short ? pounds : null, fact: 'overview', why: 'It is how you pick things up, with your hips doing the work.',
    from: ask ? care : has('back') ? 'No weight, because of your lower back' : has('hips') ? 'A shorter bend, because of your hips' : 'Bending and lifting belong in a whole-body session', cues: ['Soft knees, long back', short ? 'Send your hips back a little way' : 'Send your hips back', 'Stand up by pushing the floor away'],
  };
  const steady = ask || has('dizzy'), carried = bells && free && !steady ? pounds : null, carry: Draft = {
    id: 'carry', name: carried ? 'Carry two dumbbells' : 'Slow march', figure: 'carry', easier: false, amount: 30, unit: 'sec', load: carried, fact: 'overview', why: carried ? 'Like carrying shopping: grip, posture and steady steps.' : 'It trains steady steps and an upright back, without weight.',
    from: ask ? care : has('back') ? 'No weight, because of your lower back' : a.aim === 'ease' ? 'For everyday things with less effort' : 'Added because you chose 40 minutes', cues: carried ? ['Stand tall between the weights', 'Short, quiet steps', 'Set them down before your grip tires'] : ['Stand tall', 'Lift one knee, then the other', 'Short, quiet steps'],
  };
  // Marching is standing on one leg again and again, so anyone who may be unsteady keeps a hand on something solid.
  const march = (own: boolean): Draft => ({
    id: own ? 'carry' : 'march', name: own ? 'Slow march, holding on' : 'Slow march, a few steps', figure: 'carry', easier: true, scene: beside, amount: own ? 20 : 10, unit: 'sec', fact: 'overview', why: own ? 'It trains steady steps, with something solid under your hand.' : 'The same steady steps, for half as long.',
    from: !own ? YOURS : ask ? care : 'Holding on, because of dizziness or falls', cues: [`Fingertips on the ${support}`, 'Lift one knee, then the other', 'Stop whenever you like'],
  });
  const arms = (over: boolean, own: boolean): Draft => ({
    id: own ? 'reach' : 'reach2', name: over ? (bells ? 'Light overhead press' : 'Overhead reach') : own ? 'Arm raise to chest height' : 'Arm raise to chest height, seated', figure: 'reach', easier: !over && !own, amount: 8, scene: { low: !over, seat: over || own ? undefined : gym ? 'box' : chair ? undefined : 'bed' }, load: over && bells ? Math.max(3, pounds - 5) : null, fact: 'motion',
    why: over ? 'It trains the shoulders for shelves and overhead lockers.' : 'It keeps the shoulders moving in the range that is comfortable now.',
    from: !own ? YOURS : ask ? care : has('shoulders') ? 'Nothing overhead, because of your shoulders' : isReading(reach) ? `Your arms go ${REACH_LEVELS[reach.value].plain} today` : 'Chest height is a careful start without a check-in', cues: ['Ribs down, legs still', over ? 'Raise only as far as is comfortable' : 'Stop at chest height', 'Lower slowly'],
  });

  const lean: Record<'hinge' | 'carry' | 'heel', Draft[]> = {
    hinge: [hinge, { ...hinge, id: 'hinge2', name: 'Hip hinge, hands on thighs', load: null, from: YOURS, cues: ['Hands slide down your thighs', 'Send your hips back a little way', 'Stand up by pushing the floor away'] }],
    carry: steady ? [march(true), march(false)] : [carry, { ...carry, id: 'march', name: 'Slow march, a few steps', easier: true, amount: 15, load: null, why: 'The same steady steps, without weight and for half as long.', from: YOURS, cues: [`Stay beside the ${support}`, 'Lift one knee, then the other', 'Stand tall'] }],
    heel: [heel, { ...heel, id: 'heel2', name: 'Heel raise, half height', from: YOURS, cues: [`Both hands on the ${support}`, 'Rise halfway onto your toes', 'Lower slowly'] }],
  };
  const lead = a.aim === 'ease' ? 'carry' : a.aim === 'active' ? 'heel' : 'hinge', rest = (['hinge', 'carry', 'heel'] as const).filter((k) => k !== lead);
  const slots: Record<'rise' | 'press' | 'row' | 'balance' | 'reach', Draft[]> = {
    rise: [standing(hands, cushion, true), standing(altHands, altCushion, false)],
    press: onWall ? [{ ...wall, from: ask ? care : has('wrists') ? 'Adjusted for your hands and wrists' : 'Uses a wall, so there is nothing to buy' }, press] : [press, wall],
    row: [
      { id: 'row', name: rowLoad ? 'Dumbbell row' : banded ? 'Band row' : 'Elbows back, no weight', figure: 'row', easier: false, amount: 8, load: rowLoad, more: true, fact: 'twice', why: 'It trains the back: the muscles that lift a bag and hold you upright.', from: ask ? care : !free ? 'No weight, because of your lower back' : rowLoad ? 'Uses your dumbbells' : banded ? 'Uses your band' : 'No equipment needed yet', cues: ['Lean from the hips, back long', 'Draw your elbows toward your back pockets', rowLoad || banded ? 'Lower slowly' : 'Bring your arms forward slowly'] },
      { id: 'curl', name: rowLoad ? 'Dumbbell curl' : 'Curl, no weight', figure: 'curl', easier: false, amount: 10, load: rowLoad, more: true, fact: 'twice', why: 'It trains the arms for lifting and carrying close to you.', from: YOURS, cues: ['Elbows stay by your sides', 'Lift without swinging', 'Lower slowly'] },
    ],
    balance: [
      { id: 'balance', name: tips ? 'One-leg stand, holding on' : 'One-leg stand', figure: 'balance', easier: tips, amount: hold, unit: 'sec', scene: beside, each: 'each side', fact: 'overview', why: 'It trains balance, a little at a time, always beside something solid.', from: ask ? care : has('dizzy') ? 'Holding on, because of dizziness or falls' : isReading(balance) ? (balance.how === 'memory' ? 'From what you remember' : few('balance', balance) ? 'Something to hold makes the first sets steady' : `You held ${balance.value} seconds, and holds stay below that`) : 'Eight seconds is a careful start without a check-in', cues: [tips ? `Fingertips on the ${support}` : `Stay within reach of the ${support}`, 'Lift one foot a little behind you', 'Put it down whenever you like'] },
      { id: 'balance2', name: tips ? 'Feet together, holding on' : 'One-leg stand, holding on', figure: tips ? 'stand' : 'balance', easier: true, amount: hold, unit: 'sec', scene: beside, each: tips ? undefined : 'each side', fact: 'overview', why: tips ? 'Both feet stay down, close together, and your balance still works.' : 'The same stand, with your fingertips on something solid.', from: YOURS, cues: [`Fingertips on the ${support}`, tips ? 'Feet close together, stand tall' : 'Lift one foot a little behind you', tips ? 'Step apart whenever you like' : 'Put it down whenever you like'] },
    ],
    reach: overhead ? [arms(true, true), arms(false, false)] : [arms(false, true), arms(false, false)],
  };
  const four = a.aim === 'steady' ? [slots.balance, slots.rise, slots.press, slots.row] : [slots.rise, slots.press, slots.row, slots.balance];
  const session = [...four, ...(a.minutes > 15 ? [lean[lead], slots.reach] : []), ...(a.minutes > 25 ? rest.map((k) => lean[k]) : [])];
  return session.map((options) => {
    const first = options[0], pick = options[(a.swaps[first.id] ?? 0) % options.length], count = sets + (pick.more && a.aim === 'strong' && !ask ? 1 : 0), amount = a.amounts[pick.id];
    const { amount: _amount, unit: _unit, load: _load, more: _more, ...rest2 } = pick;
    return { ...rest2, scene: pick.scene ?? {}, pair: !!pick.load, id: first.id, key: pick.id, from: amount === undefined ? pick.from : 'You set this amount', options: options.length, sets: same(count, amount === undefined ? pick : { ...pick, amount }) };
  });
}
/** What the session is likely to take, in steps of five minutes: the sets, the rests between them and getting into place. */
export function minutesFor(a: Answers, plan: readonly Move[] = buildPlan(a)): number {
  const seconds = plan.reduce((all, m) => all + 60 + m.sets.reduce((n, x) => n + (x.unit === 'sec' ? x.amount * (m.each ? 2 : 1) + 35 : x.amount * 4 + 60), 0), 0);
  return Math.min(a.minutes, Math.max(10, Math.round(seconds / 300) * 5));
}
/** Keeping a new mark lets it decide again: what was changed by hand on that movement before goes. */
export function withMark(a: Answers, id: CheckId, mark: Reading | 'skipped'): Partial<Answers> {
  const { [id]: _a, [`${id}2`]: _b, ...amounts } = a.amounts, { [id]: _c, ...swaps } = a.swaps;
  return { checks: { ...a.checks, [id]: mark }, amounts, swaps };
}
/** One step more or less on the plan: a repetition, or five seconds of a long hold. */
export function stepAmount(m: Move, dir: 1 | -1): number {
  const x = m.sets[0], step = x.unit === 'sec' && (dir > 0 ? x.amount >= 20 : x.amount > 20) ? 5 : 1;
  return Math.min(x.unit === 'sec' ? 60 : 20, Math.max(x.unit === 'sec' ? 2 : 1, x.amount + dir * step));
}

const KG = 0.45359237;
export function loadText(load: number | null, unit: Answers['unit']): string {
  if (load === null) return 'bodyweight';
  return unit === 'lb' ? `${load} lb` : `${Math.max(1, Math.round(load * KG))} kg`;
}
export function setText(set: WorkSet, unit: Answers['unit'], pair = false): string {
  return `${set.amount} ${set.unit === 'sec' ? 'sec' : set.amount === 1 ? 'rep' : 'reps'} · ${loadText(set.load, unit)}${pair && set.load !== null ? ' each' : ''}`;
}
/** What to have at hand, read from the plan itself. */
export function thingsFor(plan: readonly Move[], a: Answers): string {
  const things: string[] = [], rise = plan.find((m) => m.id === 'rise'), loads = [...new Set(plan.flatMap((m) => m.sets.map((x) => x.load)))].filter((x): x is number => x !== null).sort((x, y) => x - y);
  if (rise && rise.scene.seat !== 'bed') things.push(rise.scene.seat === 'box' ? (a.kit.includes('chair') ? 'a bench' : 'a low box') : 'a firm chair');
  if (rise?.cues[0].includes('cushion')) things.push('a firm cushion');
  if (plan.some((m) => m.scene.support === 'table')) things.push('a sturdy table');
  if (loads.length) things.push(`dumbbells of ${list([...new Set(loads.map((x) => loadText(x, a.unit).split(' ')[0]))])} ${a.unit}`);
  if (plan.some((m) => m.name.startsWith('Band'))) things.push('a band');
  return things.length ? list(things) : 'a clear wall';
}
/** The check-ins name what this person has beside them. */
export const nearby = (text: string, a: Answers): string => (a.kit.includes('chair') ? text : text.replace('30 seconds, one firm chair', 'Needs a firm chair, or answer from memory')).replace(/\bcounter\b/g, a.kit.includes('counter') ? (a.place === 'gym' ? 'rail' : 'counter') : 'wall');
export const besideOf = (a: Answers): Scene => (a.kit.includes('counter') ? (a.place === 'gym' ? { support: 'rail' } : {}) : { support: 'wall' });
/** A short line for a closed row: "2 sets · 6 reps · bodyweight". */
export function moveText(move: Move, unit: Answers['unit']): string {
  const amounts = [...new Set(move.sets.map((s) => s.amount))].sort((x, y) => x - y), last = move.sets[move.sets.length - 1];
  const range = amounts.length > 1 ? `${amounts[0]} to ${amounts[amounts.length - 1]}` : String(amounts[0]);
  const from = loadText(move.sets[0].load, unit), to = loadText(last.load, unit), load = from === to ? to : `${from.split(' ')[0]} to ${to}`;
  return `${move.sets.length} sets · ${range} ${last.unit === 'sec' ? 'sec' : range === '1' ? 'rep' : 'reps'}${move.each ? ` ${move.each}` : ''} · ${load}${move.pair ? ' each' : ''}`;
}

/** Whether Continue has what it needs. Sensitive questions never hold anyone back. */
export function missing(screen: ScreenId, a: Answers): string | null {
  if (screen === 'aim' && !a.aim) return 'Choose the one closest to you.';
  if (screen === 'experience' && !a.experience) return 'Choose the one closest to you.';
  if (screen === 'place' && !a.place) return 'Choose where you’ll usually train.';
  if (screen === 'week' && !a.days.length) return 'Choose at least one day.';
  return null;
}

export const toggle = <T,>(items: readonly T[], item: T): T[] => (items.includes(item) ? items.filter((x) => x !== item) : [...items, item]);
export const toggleDay = (days: readonly Day[], day: Day): Day[] => DAYS.map((d) => d.id).filter((d) => (d === day ? !days.includes(d) : days.includes(d)));

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dateText = (d: Date): string => `${MONTHS[d.getMonth()]} ${d.getDate()}`;
export const weeksFrom = (d: Date, weeks: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + weeks * 7);
export const sameDay = (x: Date, y: Date): boolean => x.toDateString() === y.toDateString();
/** The first training day from `today` on. */
export function nextDays(days: readonly Day[], today: Date, count: number): { day: Day; date: Date }[] {
  const out: { day: Day; date: Date }[] = [];
  for (let i = 0; out.length < count && i < 60 && days.length; i += 1) { const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i), day = DAYS[(date.getDay() + 6) % 7].id; if (days.includes(day)) out.push({ day, date }); }
  return out;
}
