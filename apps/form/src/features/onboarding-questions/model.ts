// A few good questions: the answers, the order of screens, the words that reply to each answer, and the first plan.
// Pure data and functions. Everything is local to this page: nothing is saved or sent.
import type { SourceId } from './sources';
import type { ToneId } from './tokens';

/* ---------------- answers ---------------- */

export type Goal = 'everyday' | 'people' | 'comfort' | 'muscle' | 'again';
export type Experience = 'new' | 'returning' | 'regular';
export type Minutes = 20 | 30 | 45;
export type Place = 'home' | 'gym' | 'both';
export type Kit = 'dumbbells' | 'kettlebell' | 'bands' | 'barbell' | 'machines' | 'none';
export type Area = 'neck' | 'shoulder' | 'upper-back' | 'lower-back' | 'elbow-wrist' | 'hip' | 'knee' | 'ankle-foot' | 'other';
export type Worsening = 'no' | 'yes' | 'unsure';
export type Heart = 'no' | 'yes' | 'private';
export type Age = 'under50' | '50s' | '65s' | 'over75' | 'private';
export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type Look = 'standard' | 'clear';

export type Answers = Readonly<{
  look: Look | null;
  goal: Goal | null;
  experience: Experience | null;
  days: readonly DayIndex[];
  minutes: Minutes | null;
  place: Place | null;
  kit: readonly Kit[];
  areas: readonly Area[];
  /** True once "Nothing right now" is chosen, so an empty list is an answer and not a gap. */
  areasNone: boolean;
  /** The question was passed over. It can be answered later, from Answers. */
  areasSkipped: boolean;
  worsening: Worsening | null;
  heart: Heart | null;
  age: Age | null;
}>;

export const EMPTY: Answers = {
  look: null, goal: null, experience: null, days: [0, 3], minutes: null, place: null, kit: [], areas: [], areasNone: false, areasSkipped: false,
  worsening: null, heart: null, age: null,
};

/** What a reviewer sees when a later screen is opened directly. */
export const SAMPLE: Answers = {
  look: 'standard', goal: 'everyday', experience: 'returning', days: [0, 3], minutes: 30, place: 'home', kit: ['dumbbells'],
  areas: ['knee'], areasNone: false, areasSkipped: false, worsening: 'no', heart: 'no', age: '50s',
};

/* ---------------- screens ---------------- */

export const STEPS = [
  'welcome', 'read', 'want', 'life', 'experience', 'days', 'minutes', 'study', 'place', 'careful', 'check', 'pause', 'heart', 'clinician',
  'age', 'honest', 'plan', 'save', 'first', 'workout', 'later',
] as const;
export type Step = (typeof STEPS)[number];

export const STEP_TITLE: Record<Step, string> = {
  welcome: 'Welcome', read: 'Reading size', want: 'What you want', life: 'What it could look like', experience: 'Experience', days: 'Days a week',
  minutes: 'Minutes', study: 'From study to plan', place: 'Place and equipment', careful: 'Anything to be careful with', check: 'New or getting worse',
  pause: 'Get that checked first', heart: 'Your health', clinician: 'Check with your clinician', age: 'Age', honest: 'What we do not know',
  plan: 'Your first plan', save: 'Keep your plan', first: 'Before your first workout', workout: 'First workout', later: 'Ready when you are',
};

export const STEP_TONE: Record<Step, ToneId> = {
  welcome: 'dusk', read: 'read', want: 'want', life: 'life', experience: 'experience', days: 'days', minutes: 'minutes', study: 'study',
  place: 'place', careful: 'careful', check: 'check', pause: 'check', heart: 'careful', clinician: 'check', age: 'age', honest: 'honest',
  plan: 'plan', save: 'save', first: 'first', workout: 'workout', later: 'dusk',
};

export const QUESTIONS = ['want', 'experience', 'days', 'minutes', 'place', 'careful', 'heart', 'age'] as const satisfies readonly Step[];
const NUMBER: Partial<Record<Step, number>> = {
  ...Object.fromEntries(QUESTIONS.map((step, i) => [step, i + 1])), check: 6, pause: 6, clinician: 7,
};
export function questionNumber(step: Step): number | null {
  return NUMBER[step] ?? null;
}

export function applies(step: Step, a: Answers): boolean {
  if (step === 'check') return a.areas.length > 0;
  if (step === 'pause') return a.areas.length > 0 && (a.worsening === 'yes' || a.worsening === 'unsure');
  if (step === 'clinician') return a.heart === 'yes';
  if (step === 'later') return false;
  return true;
}
export function after(step: Step, a: Answers): Step {
  for (let i = STEPS.indexOf(step) + 1; i < STEPS.length; i += 1) if (applies(STEPS[i], a)) return STEPS[i];
  return step;
}
export function before(step: Step, a: Answers): Step | null {
  if (step === 'later' || step === 'workout') return 'first';
  for (let i = STEPS.indexOf(step) - 1; i >= 0; i -= 1) if (applies(STEPS[i], a)) return STEPS[i];
  return null;
}

/** What is still needed before Continue works, or null. */
export function missing(step: Step, a: Answers): string | null {
  switch (step) {
    case 'read': return a.look ? null : 'Choose the one that reads best.';
    case 'want': return a.goal ? null : 'Choose the one that matters most.';
    case 'experience': return a.experience ? null : 'Choose the closest one.';
    case 'days': return a.days.length ? null : 'Choose at least one day.';
    case 'minutes': return a.minutes ? null : 'Choose a length.';
    case 'place': return !a.place ? 'Choose where you will train.' : a.kit.length ? null : 'Choose what you have, or “No equipment”.';
    case 'careful': return a.areas.length || a.areasNone || a.areasSkipped ? null : 'Choose an area, or “Nothing right now”.';
    case 'check': return a.worsening ? null : 'Choose one, so we know how to begin.';
    case 'heart': return a.heart ? null : 'Choose one, or say you would rather not.';
    case 'age': return a.age ? null : 'Choose one, or say you would rather not.';
    default: return null;
  }
}

/** The first question before `target` that still needs an answer, so no plan is ever shown on a missing safety answer. */
export function gapBefore(target: Step, a: Answers): Step | null {
  for (let i = STEPS.indexOf('want'); i < STEPS.indexOf(target); i += 1) if (applies(STEPS[i], a) && missing(STEPS[i], a)) return STEPS[i];
  return null;
}

/* ---------------- questions and replies ---------------- */

export type Reply = Readonly<{ text: string; source?: SourceId }>;
export type Option<T extends string> = Readonly<{ id: T; title: string; detail: string }>;

export const GOALS: readonly Option<Goal>[] = [
  { id: 'everyday', title: 'Everyday life', detail: 'Stairs, shopping, up from the floor' },
  { id: 'people', title: 'The people I love', detail: 'Lifting, carrying, lasting the day' },
  { id: 'comfort', title: 'Moving more comfortably', detail: 'Around sore knees, hips or a back' },
  { id: 'muscle', title: 'Muscle and strength', detail: 'Feeling solid, and lifting more' },
  { id: 'again', title: 'Getting back to it', detail: 'After a break or some busy years' },
];

export const GOAL_REPLY: Record<Goal, Reply> = {
  everyday: { text: 'We train what a day asks of you: standing up, lifting, reaching, pulling and carrying.' },
  people: { text: 'We train for a full day with them: up from the floor, arms full, and energy left at the end.' },
  comfort: { text: 'We begin where it is comfortable. Major guidelines name exercise as core care for knee and hip osteoarthritis.', source: 'osteo' },
  muscle: { text: 'We add work steadily. Across 137 research reviews of healthy adults, strength training improved strength and muscle size.', source: 'position' },
  again: { text: 'In one trial of younger adults, a 10-week break was made up quickly. It did not study years away, so we begin lighter.', source: 'break' },
};

export const EXPERIENCES: readonly Option<Experience>[] = [
  { id: 'new', title: 'Little or none', detail: 'We explain every movement first' },
  { id: 'returning', title: 'Some, but not lately', detail: 'We start lighter than you remember' },
  { id: 'regular', title: 'I train most weeks', detail: 'We start close to where you are' },
];

export const EXPERIENCE_REPLY: Record<Experience, Reply> = {
  new: { text: 'You are not behind. Only about one in four US adults meets the guidelines for both activity and strength.', source: 'behind' },
  returning: { text: 'The first week may feel too easy. That is on purpose: the weights rise as soon as the sets feel comfortable.' },
  regular: { text: 'We start near your usual weights. In a small trial, stopping short grew thigh muscle about as much as going to the limit.', source: 'short' },
};

export const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const COUNT_WORD = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'] as const;

/** Days with rest between them wherever the week allows it. */
export const SPREAD: Record<1 | 2 | 3 | 4 | 5, readonly DayIndex[]> = {
  1: [2], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 5], 5: [0, 1, 3, 4, 6],
};
export const MAX_DAYS = 5;

export function hasNeighbours(days: readonly DayIndex[]): boolean {
  return days.length > 1 && days.some((d) => days.includes(((d + 1) % 7) as DayIndex));
}

const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((x) => b.includes(x));
/** One day more or fewer. Days someone picked by hand stay where they put them. */
export function stepDays(days: readonly DayIndex[], by: 1 | -1): readonly DayIndex[] {
  const count = Math.min(MAX_DAYS, Math.max(1, days.length + by)) as 1 | 2 | 3 | 4 | 5;
  if (!days.length || same(days, SPREAD[days.length as 1 | 2 | 3 | 4 | 5] ?? [])) return SPREAD[count];
  const all: readonly DayIndex[] = [0, 1, 2, 3, 4, 5, 6];
  const room = (d: DayIndex, among: readonly DayIndex[]) => Math.min(...among.filter((x) => x !== d).map((x) => Math.min((x - d + 7) % 7, (d - x + 7) % 7)), 7);
  if (by === 1) {
    const free = all.filter((d) => !days.includes(d)).sort((x, y) => room(y, days) - room(x, days));
    return [...days, free[0]].sort((x, y) => x - y);
  }
  const tight = [...days].sort((x, y) => room(x, days) - room(y, days) || y - x)[0];
  return days.filter((d) => d !== tight);
}
/** The chosen day that comes next, counted from tomorrow. */
export function nextDay(days: readonly DayIndex[], today = new Date()): DayIndex | null {
  const now = (today.getDay() + 6) % 7;
  for (let i = 1; i <= 7; i += 1) { const d = ((now + i) % 7) as DayIndex; if (days.includes(d)) return d; }
  return null;
}

export function daysReply(days: readonly DayIndex[]): Reply {
  switch (days.length) {
    case 0: return { text: 'Choose at least one day. One is a real beginning.' };
    case 1: return { text: 'One day is a real beginning. In gym records from 14,690 adults, strength rose with one session a week.', source: 'once' };
    case 2: return { text: 'Two is a whole plan. The World Health Organization recommends strength work on at least two days a week.', source: 'who' };
    case 3: return { text: `${hasNeighbours(days) ? 'Three is a strong week.' : 'Three leaves a day to recover between each.'} If one slips, two still cover everything.`, source: 'who' };
    case 4: return { text: 'Four is generous. Two would be enough.', source: 'who' };
    default: return { text: 'Five is a lot to begin with. You can, and we would rather see three that last.', source: 'who' };
  }
}

export const MINUTE_CHOICES: readonly Minutes[] = [20, 30, 45];
export function minutesReply(minutes: Minutes, days: number, moves: number): Reply {
  const total = minutes * days;
  const what = `${COUNT_WORD[moves]} ${moves === 1 ? 'movement' : 'movements'}, ${minutes === 20 ? 'no rushing' : 'with proper rests'}.`;
  const week = total < 30 ? `That is ${total} minutes a week, a good start toward the 30 to 60 studied most.`
    : total <= 60 ? `That is ${total} minutes a week. About 30 to 60 is linked to a lower risk of early death.`
      : `That is ${total} minutes a week. Even 30 to 60 is linked to a lower risk of early death.`;
  return { text: `${what} ${week}`, source: 'hour' };
}

export const PLACES: readonly { id: Place; title: string }[] = [
  { id: 'home', title: 'At home' }, { id: 'gym', title: 'At a gym' }, { id: 'both', title: 'Both' },
];
export const KIT: readonly { id: Kit; title: string }[] = [
  { id: 'dumbbells', title: 'Dumbbells' }, { id: 'kettlebell', title: 'Kettlebell' }, { id: 'bands', title: 'Bands' },
  { id: 'barbell', title: 'Barbell' }, { id: 'machines', title: 'Machines' }, { id: 'none', title: 'No equipment' },
];
export function toggleKit(kit: readonly Kit[], item: Kit): Kit[] {
  if (item === 'none') return kit.includes('none') ? [] : ['none'];
  const rest = kit.filter((k) => k !== 'none');
  return rest.includes(item) ? rest.filter((k) => k !== item) : [...rest, item];
}
export function kitForPlace(place: Place, kit: readonly Kit[], from: Place | null): readonly Kit[] {
  if (place === from) return kit;
  // What a gym usually has was ticked for them, so it does not follow them home.
  if (place === 'home') return from && kit.length === 2 && kit.includes('machines') && kit.includes('dumbbells') ? [] : kit.filter((k) => k !== 'machines');
  return [...new Set<Kit>([...kit.filter((k) => k !== 'none'), 'dumbbells', 'machines'])];
}

export const AREAS: readonly { id: Area; title: string; noun: string }[] = [
  { id: 'neck', title: 'Neck', noun: 'neck' }, { id: 'shoulder', title: 'Shoulder', noun: 'shoulder' },
  { id: 'upper-back', title: 'Upper back', noun: 'upper back' }, { id: 'lower-back', title: 'Lower back', noun: 'lower back' },
  { id: 'elbow-wrist', title: 'Elbow or wrist', noun: 'elbow or wrist' }, { id: 'hip', title: 'Hip', noun: 'hip' },
  { id: 'knee', title: 'Knee', noun: 'knee' }, { id: 'ankle-foot', title: 'Ankle or foot', noun: 'ankle or foot' },
  { id: 'other', title: 'Something else', noun: 'sore area' },
];
export function areasPhrase(areas: readonly Area[]): string {
  const nouns = AREAS.filter((a) => areas.includes(a.id)).map((a) => a.noun);
  return nouns.length <= 1 ? nouns.join('') : `${nouns.slice(0, -1).join(', ')} and ${nouns[nouns.length - 1]}`;
}

export const CHECKS: readonly Option<Worsening>[] = [
  { id: 'no', title: 'No, nothing like that', detail: 'We work around it from the first session' },
  { id: 'yes', title: 'Yes', detail: 'We suggest having it looked at first' },
  { id: 'unsure', title: 'Not sure', detail: 'We treat this as a yes, to be careful' },
];
export const CHECK_REPLY: Record<Worsening, Reply> = {
  no: { text: 'Then we change a movement before we remove it.' },
  yes: { text: 'Please have it looked at before you train it. We leave out what loads it until then.' },
  unsure: { text: 'We will be careful, and leave out what loads it until you have asked someone.' },
};

export const HEARTS: readonly Option<Heart>[] = [
  { id: 'no', title: 'No, none of these', detail: 'You can begin gently' },
  { id: 'yes', title: 'Yes, or I am not sure', detail: 'We suggest a check before the first session' },
  { id: 'private', title: 'I would rather not say', detail: 'Your plan is written either way' },
];
export const HEART_REPLY: Record<Heart, Reply> = {
  no: { text: 'Current sports-medicine guidance says you can start gently. If one of these ever applies, check first.', source: 'screening' },
  yes: { text: 'Thank you for saying so. Your plan will be written and kept. Please check with your clinician before you begin.', source: 'screening' },
  private: { text: 'That is fine. If any of these apply to you, please check with your clinician before you begin.', source: 'screening' },
};

export const AGES: readonly Option<Age>[] = [
  { id: 'under50', title: 'Under 50', detail: '90-second rests' },
  { id: '50s', title: '50 to 64', detail: '90-second rests' },
  { id: '65s', title: '65 to 75', detail: 'Two-minute rests, and balance work' },
  { id: 'over75', title: 'Over 75', detail: 'Two-minute rests, and balance work' },
  { id: 'private', title: 'I would rather not say', detail: 'Two-minute rests, to be generous' },
];
/** What each age changes, said plainly under the reply. */
export const AGE_CHANGES: Record<Age, string> = {
  under50: '90-second rests.', '50s': '90-second rests.', '65s': 'Two-minute rests, and a minute of balance at the end.', over75: 'Two-minute rests, and a minute of balance at the end.', private: 'Two-minute rests.',
};
export const AGE_REPLY: Record<Age, Reply> = {
  under50: { text: 'Your rests can be shorter. That is all your age changes.' },
  '50s': { text: 'Strength still grows after 50. In pooled trials, adults 50 and over got 24 to 33 percent stronger. Most were supervised.', source: 'over50' },
  '65s': { text: 'Strength still grows after 65. In a supervised 12-week program, even adults over 85 gained as well as people your age.', source: 'over85' },
  over75: { text: 'Strength still grows after 75. In a supervised 12-week program, adults over 85 gained as well as 65 to 75-year-olds.', source: 'over85' },
  private: { text: 'That is fine. You get longer rests, and you can shorten them whenever you like.' },
};

/* ---------------- between the questions ---------------- */

/** Said late in the flow: what to look out for, never when it will come. */
export const WATCH: Record<Goal, string> = {
  everyday: 'Watch for small things: a low chair, a heavy door, one trip from the car.',
  people: 'Watch for small things: getting up from the floor, a longer walk, a sleeping child carried in.',
  comfort: 'Watch for small things: the first step of the day, a low chair, a longer walk.',
  muscle: 'Watch for small things: a full suitcase, a stiff lid, a weight that used to feel heavy.',
  again: 'Watch for small things: a movement you remember, and a week with training in it.',
};

export type LifePart = 'weeks' | 'months' | 'later';
export const LIFE_PARTS: readonly { id: LifePart; title: string }[] = [
  { id: 'weeks', title: 'First weeks' }, { id: 'months', title: 'Two months' }, { id: 'later', title: 'Later on' },
];
export const LIFE_TITLE: Record<Goal, string> = {
  everyday: 'The stairs, without planning for them.',
  people: 'Still on your feet when everyone else sits down.',
  comfort: 'Out of a low chair, thinking of something else.',
  muscle: 'The heavy suitcase, up in one lift.',
  again: 'The day comes, and you simply go.',
};
export const LIFE: Record<LifePart, Reply> = {
  weeks: { text: 'You learn the movements. Muscles you have not used lately may ache at first. That is normal, and it eases.', source: 'harm' },
  months: { text: 'It starts to feel like part of your week. In studies, new habits typically took about two months, anywhere from 18 to 254 days.', source: 'habit' },
  later: { text: 'How far varies widely: on one 12-week program, strength gains ran from 0 to 250 percent.', source: 'range' },
};

/** What an ordinary day might ask less of, before the number that keeps it honest. */
const LATER: Record<Goal, string> = {
  everyday: 'Bags, stairs and low chairs may ask less of you.',
  people: 'You may be the one still carrying the coats.',
  comfort: 'A low chair or a long walk may ask less of you.',
  muscle: 'The weight that felt heavy may be where you begin.',
  again: 'Training may be something you simply do again.',
};
export function lifeReply(part: LifePart, goal: Goal | null): Reply {
  return part === 'later' ? { ...LIFE.later, text: `${LATER[goal ?? 'everyday']} ${LIFE.later.text}` } : LIFE[part];
}

export type TraceId = 'limit' | 'enjoy' | 'start';
export function traces(a: Answers): readonly { id: TraceId; title: string; source: SourceId; study: string; doubt: string; plan: string }[] {
  return [
    { id: 'limit', title: 'Effort', source: 'short', study: 'In an eight-week trial, stopping one or two repetitions short grew thigh muscle about as much as going to the limit.',
      doubt: 'It was a small trial: 18 adults who already trained.', plan: 'Each set ends while one or two good repetitions are still in you.' },
    { id: 'enjoy', title: 'Enjoyment', source: 'enjoy', study: 'Among new gym members followed for a year, enjoyment was the best predictor of who kept training.',
      doubt: 'It was one group of gym members, in their first year.', plan: 'You can change any movement you dislike, and keep the rest.' },
    { id: 'start', title: 'Starting', source: 'harm', study: 'Across 378 trials, exercise programs did not raise the risk of serious harm. Small aches were somewhat more common.',
      doubt: 'Most programs were supervised. No exercise is free of risk.',
      plan: a.experience === 'regular' ? 'Your first set of each movement is lighter than usual, and you raise it from there.' : 'Your first sets are light, and you decide when to raise them.' },
  ];
}

export type Felt = 'easy' | 'right' | 'hard';
export const FELT: readonly { id: Felt; title: string; text: string }[] = [
  { id: 'easy', title: 'Too easy', text: 'Next time: the same movement, a little heavier.' },
  { id: 'right', title: 'About right', text: 'Next time: the same weight, one more repetition.' },
  { id: 'hard', title: 'Too hard', text: 'Next time: one set fewer.' },
];

/** What changes next time, as a short phrase that fits the movement. `learn` makes exactly these changes. */
export function nextStep(felt: Felt, m: PlanMove, weight: number | null = null): string {
  const { move, sets, usual } = m;
  if (felt === 'hard') return sets.length > 1 ? 'One set fewer' : move.unit === 'steps' ? 'Fewer steps' : move.unit === 'seconds' ? 'A shorter hold' : 'Fewer repetitions';
  if (felt === 'easy' && sets.length < usual) return 'One set more';
  if (move.unit === 'seconds') return felt === 'easy' ? 'Ten seconds longer' : 'The same again';
  const adds = isBodyweight(move.id) || (usesBand(move) && (weight ?? 0) >= HEAVIEST_BAND);
  if (felt === 'easy' && !adds) return usesBand(move) ? 'A stronger band' : 'A little heavier';
  if (move.unit === 'steps') return felt === 'easy' ? 'Ten more steps' : 'Five more steps';
  return felt === 'easy' ? 'Three more repetitions' : 'One more repetition';
}
const lower = (text: string) => text[0].toLowerCase() + text.slice(1);
export const feltText = (felt: Felt, m: PlanMove, weight: number | null = null) => `Next time: ${lower(nextStep(felt, m, weight))}.`;
const HEAVIEST_BAND = 2;

/** Where a movement begins next time, from what was logged and how it felt. */
export type Learned = Readonly<Record<string, Readonly<{ amounts: readonly number[]; weight: number; line: string }>>>;
type LoggedSet = Readonly<{ move: number; set: number; amount: number; weight: number | null; felt: Felt | null }>;
/** The sets of one movement in the order they are done, whatever order they were corrected in. */
const setsLogged = (log: readonly LoggedSet[], move: number) => log.filter((l) => l.move === move).sort((x, y) => x.set - y.set);
/** What counts for a movement: the answer after its latest set, and the weight of that latest set. */
export function lastOf(log: readonly LoggedSet[], move: number): { felt: Felt | null; weight: number | null } {
  const mine = setsLogged(log, move);
  return { felt: [...mine].reverse().find((l) => l.felt)?.felt ?? null, weight: mine[mine.length - 1]?.weight ?? null };
}
export function learn(plan: Plan, log: readonly LoggedSet[], before: Learned = {}): Learned {
  const next: Record<string, Learned[string]> = { ...before };
  plan.moves.forEach((m, i) => {
    const mine = setsLogged(log, i);
    if (!mine.length) return;
    const { felt, weight: used } = lastOf(log, i);
    const weight = used ?? 0;
    const step = felt ? nextStep(felt, m, used) : null;
    const amounts = m.sets.map((x, j) => mine.find((l) => l.set === j)?.amount ?? x.count);
    const more = (n: number) => amounts.map((x) => x + n);
    const start = { amounts, weight };
    const then = ((): typeof start => {
      switch (step) {
        case 'One set fewer': return { amounts: amounts.slice(0, -1), weight };
        case 'Fewer steps': case 'A shorter hold': case 'Fewer repetitions': return { amounts: [Math.max(1, Math.floor(amounts[0] * 0.75))], weight };
        case 'One set more': return { amounts: [...amounts, amounts[amounts.length - 1]], weight };
        case 'Ten seconds longer': case 'Ten more steps': return { amounts: more(10), weight };
        case 'Five more steps': return { amounts: more(5), weight };
        case 'Three more repetitions': return { amounts: more(3), weight };
        case 'One more repetition': return { amounts: more(1), weight };
        case 'A stronger band': return { amounts, weight: weight + 1 };
        case 'A little heavier': return { amounts, weight: weight ? weight + 5 : 0 };
        default: return start;
      }
    })();
    next[m.move.id] = { ...then, line: step ? `After last time: ${lower(step)}.` : 'The same as last time.' };
  });
  return next;
}

/* ---------------- the first plan ---------------- */

export type Pattern = 'legs' | 'hinge' | 'push' | 'pull' | 'carry' | 'calf' | 'core' | 'balance';
export type Move = Readonly<{
  id: string; name: string; pattern: Pattern; kit: readonly Kit[]; loads: readonly Area[]; unit?: 'steps' | 'seconds' | 'each side';
  how: readonly [string, string, string];
}>;

const free: readonly Kit[] = ['dumbbells', 'kettlebell'];
const MOVES: readonly Move[] = [
  { id: 'barbell-squat', name: 'Barbell squat', pattern: 'legs', kit: ['barbell'], loads: ['knee', 'hip', 'ankle-foot', 'lower-back', 'neck', 'shoulder', 'upper-back'], how: ['Rest the bar across your upper back, feet shoulder-width.', 'Sit down between your feet as far as is comfortable.', 'Push the floor away to stand.'] },
  { id: 'goblet-squat', name: 'Goblet squat', pattern: 'legs', kit: free, loads: ['knee', 'hip', 'ankle-foot', 'lower-back', 'elbow-wrist'], how: ['Hold one weight against your chest, feet shoulder-width.', 'Sit down slowly, as far as is comfortable.', 'Push the floor away to stand.'] },
  { id: 'leg-press', name: 'Leg press', pattern: 'legs', kit: ['machines'], loads: ['knee', 'hip', 'ankle-foot'], how: ['Set your feet hip-width in the middle of the plate.', 'Lower until your knees are at a comfortable bend.', 'Press away smoothly, and stop before your knees lock.'] },
  { id: 'chair-squat', name: 'Squat to a chair', pattern: 'legs', kit: free, loads: ['knee', 'hip', 'ankle-foot', 'lower-back'], how: ['Stand in front of a firm chair, one weight at your chest.', 'Reach your hips back and lower until you touch the seat.', 'Stand up without dropping onto the chair.'] },
  { id: 'chair-stand', name: 'Stand up from a chair', pattern: 'legs', kit: ['none', 'bands', ...free, 'machines', 'barbell'], loads: ['knee', 'hip', 'ankle-foot'], how: ['Sit toward the front of a firm chair, feet under your knees.', 'Lean forward a little and stand up.', 'Sit back down slowly. Use your hands if you need them.'] },
  { id: 'step-up', name: 'Low step-up', pattern: 'legs', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['knee', 'hip', 'ankle-foot'], how: ['Stand in front of a low, steady step, a rail or wall beside you.', 'Put your whole foot on it and stand up tall.', 'Step down slowly, and change legs.'] },
  { id: 'deadlift', name: 'Deadlift', pattern: 'hinge', kit: free, loads: ['lower-back', 'hip', 'ankle-foot', 'elbow-wrist', 'upper-back'], how: ['Hold the weights in front of your thighs, knees soft.', 'Send your hips back and keep the weights close to your legs.', 'Stand tall by bringing your hips forward.'] },
  { id: 'barbell-deadlift', name: 'Barbell deadlift', pattern: 'hinge', kit: ['barbell'], loads: ['lower-back', 'hip', 'ankle-foot', 'elbow-wrist', 'upper-back'], how: ['Stand with the bar over the middle of your feet.', 'Hold it with straight arms and a long back.', 'Push the floor away and stand tall.'] },
  { id: 'band-pull', name: 'Band deadlift', pattern: 'hinge', kit: ['bands'], loads: ['lower-back', 'hip', 'ankle-foot'], how: ['Stand on the band and hold both ends.', 'Send your hips back, with a long back.', 'Stand tall against the band.'] },
  { id: 'bridge', name: 'Hip bridge', pattern: 'hinge', kit: ['none', 'bands', ...free, 'machines', 'barbell'], loads: ['hip', 'knee', 'lower-back'], how: ['Lie on your back, knees bent, feet flat.', 'Press your feet down and lift your hips.', 'Pause for a breath, then lower slowly.'] },
  { id: 'wall-hinge', name: 'Hip hinge at the wall', pattern: 'hinge', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['hip', 'lower-back', 'ankle-foot'], how: ['Stand a foot-length in front of a wall, facing away.', 'Soften your knees and reach your hips back to touch it.', 'Stand tall by bringing your hips forward.'] },
  { id: 'floor-press', name: 'Floor press', pattern: 'push', kit: ['dumbbells'], loads: ['shoulder', 'elbow-wrist'], how: ['Lie on your back, a weight in each hand above your chest.', 'Lower until your upper arms touch the floor.', 'Press up smoothly.'] },
  { id: 'chest-press', name: 'Chest press machine', pattern: 'push', kit: ['machines'], loads: ['shoulder', 'elbow-wrist'], how: ['Set the seat so the handles are level with your chest.', 'Press forward without shrugging.', 'Come back slowly.'] },
  { id: 'band-press', name: 'Band chest press', pattern: 'push', kit: ['bands'], loads: ['shoulder', 'elbow-wrist'], how: ['Pass the band behind your upper back, one end in each hand.', 'Press forward until your arms are nearly straight.', 'Come back slowly.'] },
  { id: 'counter-press', name: 'Push-up on a counter', pattern: 'push', kit: ['none', ...free, 'bands', 'machines', 'barbell'], loads: ['shoulder', 'elbow-wrist', 'ankle-foot'], how: ['Put your hands on a steady counter, body in one line.', 'Lower your chest toward the edge.', 'Press away until your arms are straight.'] },
  { id: 'wall-press', name: 'Push-up at the wall', pattern: 'push', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['shoulder', 'elbow-wrist'], how: ['Put your hands on the wall at chest height, feet a step back.', 'Bend your arms and bring your chest toward the wall.', 'Press away until your arms are straight.'] },
  { id: 'row', name: 'Supported row', pattern: 'pull', kit: free, loads: ['elbow-wrist', 'upper-back', 'shoulder', 'lower-back'], unit: 'each side', how: ['Put one hand on a chair, a weight in the other.', 'Pull your elbow back past your ribs.', 'Lower until your arm is long again.'] },
  { id: 'cable-row', name: 'Seated row', pattern: 'pull', kit: ['machines'], loads: ['elbow-wrist', 'upper-back', 'shoulder', 'lower-back'], how: ['Sit tall with your feet set.', 'Pull the handle toward your lower ribs.', 'Let your arms lengthen slowly.'] },
  { id: 'band-row', name: 'Band row', pattern: 'pull', kit: ['bands'], loads: ['elbow-wrist', 'upper-back', 'shoulder', 'lower-back'], how: ['Sit with the band around your feet, one end in each hand.', 'Pull your elbows back past your ribs.', 'Let your arms lengthen slowly.'] },
  { id: 'towel-row', name: 'Seated towel row', pattern: 'pull', kit: ['none', ...free, 'machines', 'barbell'], loads: ['elbow-wrist', 'upper-back', 'shoulder', 'lower-back'], how: ['Sit on the floor or a chair, a towel around one foot.', 'Pull the towel toward your ribs as your leg resists.', 'Hold for a breath, then ease off slowly.'] },
  { id: 'arm-raise', name: 'Lying arm raise', pattern: 'pull', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['neck', 'shoulder', 'upper-back', 'lower-back'], how: ['Lie face down, forehead on a folded towel, arms out to the sides.', 'Lift your arms a little, thumbs up.', 'Hold for a breath, then lower slowly.'] },
  { id: 'carry', name: 'Suitcase carry', pattern: 'carry', kit: free, loads: ['elbow-wrist', 'lower-back', 'neck', 'shoulder', 'hip', 'knee', 'ankle-foot'], unit: 'steps', how: ['Hold one weight at your side, like a suitcase.', 'Walk slowly without leaning toward it.', 'Change hands and walk back.'] },
  { id: 'march', name: 'Slow march', pattern: 'carry', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['hip', 'knee', 'ankle-foot'], unit: 'steps', how: ['Stand tall beside a wall or counter.', 'Lift one knee, pause, and lower it slowly.', 'Change legs. Touch the wall whenever you like.'] },
  { id: 'line-walk', name: 'Heel-to-toe walk', pattern: 'carry', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['hip', 'knee', 'ankle-foot'], unit: 'steps', how: ['Stand beside a counter with your fingertips on it.', 'Walk slowly, each heel just in front of the other toes.', 'Turn around and walk back.'] },
  { id: 'dead-bug', name: 'Dead bug', pattern: 'core', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['neck', 'lower-back', 'shoulder', 'hip'], unit: 'each side', how: ['Lie on your back, arms up, knees above your hips.', 'Lower one arm and the opposite leg.', 'Come back, and change sides.'] },
  { id: 'bird-dog', name: 'Bird dog', pattern: 'core', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['neck', 'shoulder', 'elbow-wrist', 'lower-back', 'hip', 'knee'], unit: 'each side', how: ['Start on your hands and knees, on something soft.', 'Reach one arm forward and the opposite leg back.', 'Come back, and change sides.'] },
  { id: 'calf', name: 'Calf raise at the wall', pattern: 'calf', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['ankle-foot'], how: ['Stand with one hand on the wall.', 'Rise onto the balls of your feet.', 'Lower slowly, for a count of three.'] },
  { id: 'seated-calf', name: 'Seated heel raise', pattern: 'calf', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['ankle-foot'], how: ['Sit tall on a firm chair, feet flat.', 'Lift your heels as high as is comfortable.', 'Lower slowly, for a count of three.'] },
  { id: 'balance', name: 'Supported one-leg stand', pattern: 'balance', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['ankle-foot', 'hip', 'knee'], unit: 'seconds', how: ['Stand beside a counter with your fingertips on it.', 'Lift one foot just off the floor.', 'Hold, then change sides.'] },
  { id: 'line-stand', name: 'Heel-to-toe stand', pattern: 'balance', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['ankle-foot', 'hip', 'knee'], unit: 'seconds', how: ['Stand beside a counter with your fingertips on it.', 'Put one heel just in front of the other toes.', 'Hold, then change feet.'] },
];
const BY_ID: Record<string, Move> = Object.fromEntries(MOVES.map((m) => [m.id, m]));
const BODYWEIGHT = new Set(['chair-stand', 'bridge', 'counter-press', 'towel-row', 'march', 'dead-bug', 'calf', 'balance', 'step-up', 'wall-hinge', 'wall-press', 'arm-raise', 'line-walk', 'bird-dog', 'seated-calf', 'line-stand']);
export const isBodyweight = (id: string) => BODYWEIGHT.has(id);
const isMachine = (move: Move) => move.kit.length === 1 && move.kit[0] === 'machines';
export const usesBand = (move: Move) => move.kit.includes('bands') && !isBodyweight(move.id);
/** What to have ready for a workout, in plain words. */
export function gearFor(moves: readonly Move[], experience: Experience | null): string[] {
  const list: string[] = [];
  const add = (x: string) => { if (!list.includes(x)) list.push(x); };
  for (const m of moves) if (!isBodyweight(m.id) && m.kit.includes('dumbbells')) add(experience === 'regular' ? 'your usual weights' : 'one or two light weights');
  for (const m of moves) {
    if (usesBand(m)) add('a light band');
    if (m.kit[0] === 'barbell' && !isBodyweight(m.id)) add('a barbell');
    if (['chair-stand', 'chair-squat', 'row', 'seated-calf'].includes(m.id)) add('a firm chair');
    if (m.id === 'towel-row' || m.id === 'arm-raise') add('a towel');
    if (m.id === 'step-up') add('a low, steady step');
    if (['counter-press', 'march', 'calf', 'balance', 'wall-hinge', 'wall-press', 'line-walk', 'line-stand'].includes(m.id)) add('a wall or steady counter');
    if (['bridge', 'floor-press', 'dead-bug', 'arm-raise', 'bird-dog'].includes(m.id)) add('space to lie down');
  }
  return list;
}

const WHY: Record<Pattern, Record<Goal, string>> = {
  legs: { everyday: 'For stairs, low chairs and the bottom shelf.', people: 'For getting down to the floor, and back up.', comfort: 'Works the muscles around your knees and hips.', muscle: 'Thighs and hips, for anything you lift from low down.', again: 'For low chairs and stairs. We begin lighter than you remember.' },
  hinge: { everyday: 'For lifting things from the ground with your hips.', people: 'For picking up a child, or the other end of a sofa.', comfort: 'Works your hips, so they share what your back does.', muscle: 'The back of your body, for lifting from the ground.', again: 'For lifting from the ground again, with your hips.' },
  push: { everyday: 'For heavy doors, and pushing yourself up.', people: 'For pushing a swing, a stroller or a stuck car.', comfort: 'Works your chest and arms at a range you choose.', muscle: 'Chest, shoulders and arms, for anything you push.', again: 'For heavy doors, at a gentle first weight.' },
  pull: { everyday: 'For shopping bags, and anything you pull toward you.', people: 'For lifting someone small, and holding on.', comfort: 'Works your upper back, so your shoulders have help.', muscle: 'Upper back and arms, for anything you pull or hold.', again: 'For bags, cases and anything you pull toward you.' },
  carry: { everyday: 'The shopping, from the car, in one trip.', people: 'Bags, coats, a tired five-year-old.', comfort: 'Steady walking work for your hips and trunk.', muscle: 'Grip and trunk, for the heavy suitcase.', again: 'For the bags you carry in. Simple, and easy to judge.' },
  calf: { everyday: 'For stairs, curbs and standing on tiptoe.', people: 'For long walks and uneven ground.', comfort: 'Works your ankles with a wall beside you.', muscle: 'Lower legs, for hills and stairs.', again: 'For hills and curbs. A small movement to ease back in.' },
  core: { everyday: 'For turning, reaching and carrying steadily.', people: 'For carrying someone who will not hold still.', comfort: 'Works your trunk while your back rests on the floor.', muscle: 'Trunk, for holding steady under a weight.', again: 'For turning and reaching, lying down at your own pace.' },
  balance: { everyday: 'For getting dressed without holding on.', people: 'For uneven paths and crowded rooms.', comfort: 'Works your balance with a counter beside you.', muscle: 'Steadier feet under everything else.', again: 'For uneven paths, with a counter beside you.' },
};
const STEADY: Record<Goal, string> = {
  everyday: 'For stairs, curbs and uneven ground.', people: 'For keeping pace on a long day out.', comfort: 'Works your hips and legs, one slow step at a time.',
  muscle: 'Hips and trunk, one slow step at a time.', again: 'For stairs and curbs, at your own pace.',
};
/** Movements whose reason differs from the usual one for that part of the body. */
const OWN_WHY: Partial<Record<string, Partial<Record<Goal, string>>>> = {
  march: STEADY, 'line-walk': STEADY,
  'bird-dog': { comfort: 'Works your trunk, on your hands and knees.', again: 'For turning and reaching, on your hands and knees.' },
  'seated-calf': { comfort: 'Works your ankles, from a chair.' },
  'counter-press': { again: 'For heavy doors, starting against a counter.' },
  'wall-press': { again: 'For heavy doors, starting against a wall.' },
  'band-press': { again: 'For heavy doors, starting with a light band.' },
};
/** One plain word for each part of a session. */
export const PART: Record<Pattern, string> = { legs: 'legs', hinge: 'hips', push: 'chest', pull: 'back', carry: 'trunk', calf: 'ankles', core: 'trunk', balance: 'balance' };
const COVERS: Record<Pattern, string> = {
  legs: 'Thighs and hips', hinge: 'Hips and hamstrings', push: 'Chest, shoulders, arms', pull: 'Upper back, arms', carry: 'Grip and trunk', calf: 'Lower legs', core: 'Trunk', balance: 'Balance',
};

export type PlanSet = Readonly<{ amount: string; count: number; load: string }>;
export type PlanMove = Readonly<{ slot: Pattern; move: Move; covers: string; why: string; changed: string | null; note: string | null; sets: readonly PlanSet[]; /** What last time changed. */ learned: string | null; /** How many sets it has before anything is learned. */ usual: number; /** The weight, or band, to begin with. */ start: number; swaps: readonly Move[] }>;
export type Plan = Readonly<{ /** What someone left out, where the plan could honor it. */ removed: readonly Pattern[]; moves: readonly PlanMove[]; leftOut: readonly { slot: Pattern; covers: string }[]; minutes: Minutes; sets: number; rest: string; restSeconds: number; /** Minutes this many movements are likely to take. */ about: number; /** Do not start until someone has looked at it. */ wait: boolean }>;
/** What the person changed on the plan itself. */
export type Edits = Readonly<{ swap: Readonly<Partial<Record<Pattern, string>>>; removed: readonly Pattern[] }>;
export const NO_EDITS: Edits = { swap: {}, removed: [] };

function slotsFor(a: Answers): Pattern[] {
  const minutes = a.minutes ?? 30;
  // From 65 a minute of balance is added at the end. It never takes another movement's place.
  const balance: Pattern[] = a.age === '65s' || a.age === 'over75' ? ['balance'] : [];
  if (minutes === 20) return ['legs', 'hinge', 'push', 'pull', ...balance];
  if (minutes === 30) return ['legs', 'push', 'hinge', 'pull', 'carry', ...balance];
  return ['legs', 'push', 'hinge', 'pull', 'carry', 'core', 'calf', ...balance];
}

const amountText = (move: Move, n: number) => (move.unit === 'steps' ? `${n} steps` : move.unit === 'seconds' ? `${n} seconds a side` : `${n} ${n === 1 ? 'repetition' : 'repetitions'}${move.unit === 'each side' ? ' each side' : ''}`);
function setsOf(move: Move, count: number, a: Answers, learned?: Learned[string]): PlanSet[] {
  const body = isBodyweight(move.id);
  const load = usesBand(move) ? 'a light band' : 'a light weight';
  const regular = a.experience === 'regular';
  if (learned) {
    const with_ = body ? 'Bodyweight' : usesBand(move) ? ['A light band', 'A medium band', 'A heavy band'][learned.weight] : learned.weight ? `${learned.weight} lb` : 'The weight you used, or a little more';
    return learned.amounts.map((n) => ({ amount: amountText(move, n), count: n, load: with_ }));
  }
  if (move.pattern === 'balance') return [{ amount: amountText(move, 30), count: 30, load: 'Bodyweight' }];
  return Array.from({ length: count }, (_, i) => {
    const n = move.unit === 'steps' ? (i === 0 ? 20 : 30) : regular && i === count - 1 && count > 2 && !body ? 8 : i === 0 && !regular ? 8 : 10;
    return { amount: amountText(move, n), count: n, load: body ? 'Bodyweight' : i > 0 ? (regular ? 'Your usual weight' : 'The same, or a little more') : regular ? 'Lighter than usual' : `Start with ${load}` };
  });
}

export function buildPlan(a: Answers, edits: Edits = NO_EDITS, learned: Learned = {}): Plan {
  const minutes = a.minutes ?? 30;
  const goal = a.goal ?? 'everyday';
  const kit: readonly Kit[] = a.kit.length ? a.kit : ['none'];
  const sets = a.experience === 'regular' && minutes > 20 ? 3 : 2;
  const longRest = a.age === '65s' || a.age === 'over75' || a.age === 'private' || a.age === null;
  // Anything but a clear "no" counts as a yes, an unanswered question included.
  const careful = a.areas.length > 0 && a.worsening !== 'no';
  const all: PlanMove[] = [];
  const leftOut: { slot: Pattern; covers: string }[] = [];
  for (const slot of slotsFor(a)) {
    const usable = MOVES.filter((m) => m.pattern === slot && m.kit.some((k) => kit.includes(k)))
      .filter((m) => a.experience !== 'new' || (m.id !== 'barbell-squat' && m.id !== 'barbell-deadlift'))
      // In a gym with machines ticked, a machine is the steadiest place to begin.
      .sort((x, y) => (a.place === 'gym' ? Number(isMachine(y)) - Number(isMachine(x)) : 0));
    const clash = (m: Move) => m.loads.filter((area) => a.areas.includes(area));
    const safe = careful ? usable.filter((m) => clash(m).length === 0) : usable;
    if (!safe.length) { leftOut.push({ slot, covers: COVERS[slot] }); continue; }
    const usual = usable[0];
    const gentle = slot === 'legs' && !(a.place === 'gym' && kit.includes('machines')) && a.areas.some((x) => x === 'knee' || x === 'hip') && !careful ? safe.find((m) => m.id === 'chair-squat') : undefined;
    const chosen = gentle ?? [...safe].sort((x, y) => clash(x).length - clash(y).length)[0];
    const swapped = edits.swap[slot] ? safe.find((m) => m.id === edits.swap[slot]) : undefined;
    const move = swapped ?? chosen;
    const about = clash(usual).length ? areasPhrase(clash(usual)) : a.areas.includes('knee') && move.id === 'chair-squat' ? 'knee' : '';
    const changed = swapped && swapped !== chosen ? 'Your choice.'
      : move !== usual && about ? `Instead of ${usual.name.toLowerCase()}, because of your ${about}.`
        : clash(move).length && !careful ? `Only as far as your ${areasPhrase(clash(move))} ${clash(move).length > 1 ? 'are' : 'is'} comfortable.` : null;
    all.push({ slot, move, covers: COVERS[slot], why: OWN_WHY[move.id]?.[goal] ?? WHY[slot][goal], changed, note: swapped && swapped !== chosen ? 'Your choice.' : move !== usual && about ? `Chosen with your ${about} in mind.` : changed, sets: setsOf(move, sets, a, learned[move.id]), learned: learned[move.id]?.line ?? null, usual: slot === 'balance' ? 1 : sets, start: learned[move.id]?.weight ?? 0, swaps: safe.filter((m) => m !== move).slice(0, 4) });
  }
  // A shorter session after removals never empties the plan: they come back when fewer than two movements would be left.
  const main = (list: readonly PlanMove[]) => list.filter((m) => m.slot !== 'balance').length;
  const kept = all.filter((m) => !edits.removed.includes(m.slot));
  const honoured = main(kept) >= Math.min(2, main(all));
  const whole = honoured ? kept : all;
  // One movement left by care is not a workout: it waits with the rest until someone has looked.
  const alone = careful && main(whole) < 2;
  if (alone) for (const m of whole) leftOut.push({ slot: m.slot, covers: m.covers });
  const moves = alone ? [] : whole;
  const about = Math.max(5, Math.round((minutes * moves.filter((m) => m.slot !== 'balance').reduce((n, m) => n + m.sets.length, 0)) / (slotsFor(a).filter((x) => x !== 'balance').length * sets) / 5) * 5);
  const wait = moves.length === 0 || (careful && a.areas.includes('other'));
  return { moves, leftOut, removed: honoured ? edits.removed : [], about, wait, minutes, sets, rest: longRest ? 'two minutes' : '90 seconds', restSeconds: longRest ? 120 : 90 };
}

/** "Five movements, two sets of each, then a minute of balance". */
export function shapeOf(plan: Plan): { count: string; sets: string; balance: boolean } {
  const balance = plan.moves.some((m) => m.slot === 'balance');
  const main = plan.moves.filter((m) => m.slot !== 'balance');
  const sets = [...new Set(main.map((m) => m.sets.length))].sort((x, y) => x - y).map((x) => COUNT_WORD[x].toLowerCase());
  return {
    count: `${COUNT_WORD[main.length]} ${main.length === 1 ? 'movement' : 'movements'}`, balance,
    sets: `${sets.length > 1 ? `${sets[0]} or ${sets[sets.length - 1]}` : sets[0] ?? 'two'} ${sets.length === 1 && sets[0] === 'one' ? 'set' : 'sets'} of ${main.length === 1 ? 'it' : 'each'}`,
  };
}
/** Whether a workout someone stepped away from is still right for them: nothing left in it that the plan has since taken out. */
export function stillFits(kept: Plan, log: readonly LoggedSet[], current: Plan): boolean {
  const ids = new Set(current.moves.map((m) => m.move.id));
  return !current.wait && kept.moves.every((m, i) => ids.has(m.move.id) || m.sets.every((_, j) => log.some((l) => l.move === i && l.set === j)));
}
export const mainCount = (plan: Plan) => plan.moves.filter((m) => m.slot !== 'balance').length;

export function moveName(id: string): string {
  return BY_ID[id]?.name ?? id;
}

export function daysPhrase(days: readonly DayIndex[], short = false): string {
  const names = [...days].sort((x, y) => x - y).map((d) => (short ? DAY_SHORT[d] : DAY_NAMES[d]));
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
export function placePhrase(a: Answers): string {
  return a.place === 'gym' ? 'at the gym' : a.place === 'both' ? 'at home or the gym' : 'at home';
}

/** Every answer in plain words, for the answers sheet. */
export function answerWords(step: Step, a: Answers): string | null {
  switch (step) {
    case 'want': return GOALS.find((x) => x.id === a.goal)?.title ?? null;
    case 'experience': return EXPERIENCES.find((x) => x.id === a.experience)?.title ?? null;
    case 'days': return a.days.length ? daysPhrase(a.days, true) : null;
    case 'minutes': return a.minutes ? `${a.minutes} minutes` : null;
    case 'place': return a.place ? `${PLACES.find((x) => x.id === a.place)?.title}${a.kit.length ? `, ${KIT.filter((k) => a.kit.includes(k.id)).map((k) => k.title.toLowerCase()).join(', ')}` : ''}` : null;
    case 'careful': return a.areas.length ? AREAS.filter((x) => a.areas.includes(x.id)).map((x) => x.title).join(', ') : a.areasNone ? 'Nothing right now' : a.areasSkipped ? 'Skipped' : null;
    case 'heart': return HEARTS.find((x) => x.id === a.heart)?.title ?? null;
    case 'age': return AGES.find((x) => x.id === a.age)?.title ?? null;
    default: return null;
  }
}

export const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;
