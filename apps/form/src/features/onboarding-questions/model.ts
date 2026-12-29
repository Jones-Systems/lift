// A few good questions: the answers, the order of screens, the words that reply to each answer, and the first plan.
// Pure data and functions. Everything is local to this page: nothing is saved or sent.
import type { SourceId } from './sources';
import type { ToneId } from './tokens';

/* ---------------- answers ---------------- */

export type Goal = 'everyday' | 'people' | 'comfort' | 'muscle' | 'back';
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
  worsening: Worsening | null;
  heart: Heart | null;
  age: Age | null;
}>;

export const EMPTY: Answers = {
  look: null, goal: null, experience: null, days: [0, 3], minutes: null, place: null, kit: [], areas: [], areasNone: false,
  worsening: null, heart: null, age: null,
};

/** What a reviewer sees when a later screen is opened directly. */
export const SAMPLE: Answers = {
  look: 'standard', goal: 'everyday', experience: 'returning', days: [0, 3], minutes: 30, place: 'home', kit: ['dumbbells'],
  areas: ['knee'], areasNone: false, worsening: 'no', heart: 'no', age: '50s',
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
    case 'careful': return a.areas.length || a.areasNone ? null : 'Choose an area, or “Nothing right now”.';
    case 'check': return a.worsening ? null : 'Choose one, so we know how to begin.';
    case 'heart': return a.heart ? null : 'Choose one, or say you would rather not.';
    case 'age': return a.age ? null : 'Choose one, or say you would rather not.';
    default: return null;
  }
}

/* ---------------- questions and replies ---------------- */

export type Reply = Readonly<{ text: string; source?: SourceId }>;
export type Option<T extends string> = Readonly<{ id: T; title: string; detail: string }>;

export const GOALS: readonly Option<Goal>[] = [
  { id: 'everyday', title: 'Everyday life', detail: 'Stairs, shopping, up from the floor' },
  { id: 'people', title: 'The people I love', detail: 'Lifting, carrying, lasting the day' },
  { id: 'comfort', title: 'Moving more comfortably', detail: 'Around sore knees, hips or a back' },
  { id: 'muscle', title: 'Muscle and strength', detail: 'Feeling solid, and lifting more' },
  { id: 'back', title: 'Getting back to it', detail: 'After a break or some busy years' },
];

export const GOAL_REPLY: Record<Goal, Reply> = {
  everyday: { text: 'Then we train what a day asks of you: standing up, lifting, reaching, pulling and carrying.' },
  people: { text: 'Then we train for being useful: up from the floor, arms full, and still fresh at the end of the day.' },
  comfort: { text: 'Then we begin where it is comfortable. Major guidelines name exercise as core care for knee and hip osteoarthritis.', source: 'osteo' },
  muscle: { text: 'Then we add work steadily. Across 137 research reviews of healthy adults, strength training improved strength and muscle size.', source: 'position' },
  back: { text: 'Then we begin gently. In one trial of younger adults, a 10-week break was made up quickly. After years away, we allow longer.', source: 'break' },
};

export const EXPERIENCES: readonly Option<Experience>[] = [
  { id: 'new', title: 'Little or none', detail: 'We explain every movement first' },
  { id: 'returning', title: 'Some, but not lately', detail: 'We start lighter than you remember' },
  { id: 'regular', title: 'I train most weeks', detail: 'We start close to where you are' },
];

export const EXPERIENCE_REPLY: Record<Experience, Reply> = {
  new: { text: 'You are not behind. Only about one in four US adults meets the guidelines for both activity and strength.', source: 'behind' },
  returning: { text: 'The first week may feel too easy. That is on purpose. Expect some soreness for a day or two all the same.' },
  regular: { text: 'Then we skip the basics. In a small trial of trained adults, stopping a repetition or two early built about as much muscle.', source: 'short' },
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

export function daysReply(days: readonly DayIndex[]): Reply {
  switch (days.length) {
    case 0: return { text: 'Choose at least one day. One is a real beginning.' };
    case 1: return { text: 'One day is a real beginning. In gym records from 14,690 adults, one short session a week still built strength.', source: 'once' };
    case 2: return { text: 'Two is a whole plan. The World Health Organization recommends strength work on at least two days a week.', source: 'who' };
    case 3: return { text: 'Three leaves a day to recover between each. If one slips, two is still a whole plan.', source: 'who' };
    case 4: return { text: 'Four is generous. When two days touch, the second is lighter. Two would still be a whole plan.', source: 'who' };
    default: return { text: 'Five is a lot to begin with. You can, and we would rather see three that last. Two is already a whole plan.', source: 'who' };
  }
}

export const MINUTE_CHOICES: readonly Minutes[] = [20, 30, 45];
export function minutesReply(minutes: Minutes, days: number): Reply {
  const total = minutes * days;
  const what = minutes === 20 ? 'Four movements, no rushing.' : minutes === 30 ? 'Five movements, with proper rests.' : 'Seven movements, with proper rests.';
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
export function kitForPlace(place: Place, kit: readonly Kit[]): Kit[] {
  if (place === 'home') { const kept = kit.filter((k) => k !== 'machines' && k !== 'barbell'); return kept; }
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
  { id: 'no', title: 'No, it has been like this a while', detail: 'We work around it from the first session' },
  { id: 'yes', title: 'Yes', detail: 'We suggest having it looked at first' },
  { id: 'unsure', title: 'Not sure', detail: 'We treat this as a yes, to be careful' },
];
export const CHECK_REPLY: Record<Worsening, Reply> = {
  no: { text: 'Good to know. We change the movement around it before we remove anything.', source: 'harm' },
  yes: { text: 'Then please have it looked at before you train it. The rest of you can still begin.' },
  unsure: { text: 'Then we will be careful, and leave out what loads it until you have asked someone.' },
};

export const HEARTS: readonly Option<Heart>[] = [
  { id: 'no', title: 'No, none of these', detail: 'You can begin gently' },
  { id: 'yes', title: 'Yes, or I am not sure', detail: 'We suggest a check before the first session' },
  { id: 'private', title: 'I would rather not say', detail: 'Your plan is written either way' },
];
export const HEART_REPLY: Record<Heart, Reply> = {
  no: { text: 'Then current sports-medicine guidance says you can start gently. If that ever changes, check first.', source: 'screening' },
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
export const AGE_REPLY: Record<Age, Reply> = {
  under50: { text: 'A good time to build. In gym records from adults averaging 48, one session a week built strength through the first year.', source: 'once' },
  '50s': { text: 'A good time to build. In pooled trials, adults 50 and over got 24 to 33 percent stronger. Most were supervised.', source: 'over50' },
  '65s': { text: 'Strength still answers. In a supervised 12-week program, even adults over 85 gained as well as people your age.', source: 'over85' },
  over75: { text: 'Strength still answers. In a supervised 12-week program, adults over 85 gained as well as 65 to 75-year-olds.', source: 'over85' },
  private: { text: 'That is fine. You get longer rests, and you can shorten them whenever you like.' },
};

/* ---------------- between the questions ---------------- */

export type LifePart = 'weeks' | 'months' | 'later';
export const LIFE_PARTS: readonly { id: LifePart; title: string }[] = [
  { id: 'weeks', title: 'First weeks' }, { id: 'months', title: 'Two months' }, { id: 'later', title: 'Later on' },
];
export const LIFE_TITLE: Record<Goal, string> = {
  everyday: 'The stairs, without planning for them.',
  people: 'Still on your feet when everyone else sits down.',
  comfort: 'Out of a low chair, thinking of something else.',
  muscle: 'The heavy suitcase, up in one lift.',
  back: 'The quiet satisfaction of being back at it.',
};
export const LIFE: Record<LifePart, Reply> = {
  weeks: { text: 'You learn the movements. Muscles you had forgotten may ache for a day or two. That is ordinary, and it does not mean something is wrong.', source: 'harm' },
  months: { text: 'It starts to feel like something you do. In studies this typically took about two months, anywhere from 18 to 254 days. One missed day did not matter.', source: 'habit' },
  later: { text: 'This is where people notice it in ordinary things. How much varies widely: on one 12-week program, strength gains ran from 0 to 250 percent.', source: 'range' },
};

export type TraceId = 'days' | 'limit' | 'time';
export function traces(a: Answers): readonly { id: TraceId; title: string; source: SourceId; study: string; doubt: string; plan: string }[] {
  const n = a.days.length;
  return [
    { id: 'days', title: 'How often', source: 'who', study: 'The World Health Organization recommends strength work for all major muscle groups, at least two days a week.',
      doubt: 'It is written for everyone. It does not know your week.',
      plan: n >= 2 ? `You train your whole body on each of your ${COUNT_WORD[n].toLowerCase()} days.` : 'You train your whole body on your one day, with room for a second.' },
    { id: 'limit', title: 'How hard', source: 'short', study: 'In an eight-week trial, stopping one or two repetitions short grew thigh muscle about as much as going to the limit.',
      doubt: 'It was a small trial: 18 adults who already trained.', plan: 'Each set ends while one or two good repetitions are still in you.' },
    { id: 'time', title: 'How long', source: 'hour', study: 'About 30 to 60 minutes of strength work a week is linked to a 10 to 20 percent lower risk of early death.',
      doubt: 'It is a link. It cannot prove the cause.', plan: `Your sessions stay at ${a.minutes ?? 30} minutes, so they fit the week you have.` },
  ];
}

export type Felt = 'easy' | 'right' | 'hard';
export const FELT: readonly { id: Felt; title: string; text: string }[] = [
  { id: 'easy', title: 'Too easy', text: 'Next time: the same movement, a little heavier.' },
  { id: 'right', title: 'About right', text: 'Next time: the same weight, one more repetition.' },
  { id: 'hard', title: 'Too hard', text: 'Next time: one set fewer, or an easier version.' },
];

/* ---------------- the first plan ---------------- */

export type Pattern = 'legs' | 'hinge' | 'push' | 'pull' | 'carry' | 'calf' | 'core' | 'balance';
export type Move = Readonly<{
  id: string; name: string; pattern: Pattern; kit: readonly Kit[]; loads: readonly Area[]; unit?: 'steps' | 'seconds' | 'each side';
  how: readonly [string, string, string];
}>;

const free: readonly Kit[] = ['dumbbells', 'kettlebell'];
const MOVES: readonly Move[] = [
  { id: 'barbell-squat', name: 'Barbell squat', pattern: 'legs', kit: ['barbell'], loads: ['knee', 'hip', 'lower-back', 'neck', 'shoulder'], how: ['Rest the bar across your upper back, feet shoulder-width.', 'Sit down between your feet as far as is comfortable.', 'Push the floor away to stand.'] },
  { id: 'goblet-squat', name: 'Goblet squat', pattern: 'legs', kit: free, loads: ['knee', 'hip', 'elbow-wrist'], how: ['Hold one weight against your chest, feet shoulder-width.', 'Sit down slowly, as far as is comfortable.', 'Push the floor away to stand.'] },
  { id: 'leg-press', name: 'Leg press', pattern: 'legs', kit: ['machines'], loads: ['knee', 'hip'], how: ['Set your feet hip-width in the middle of the plate.', 'Lower until your knees are at a comfortable bend.', 'Press away smoothly, and stop before your knees lock.'] },
  { id: 'chair-squat', name: 'Squat to a chair', pattern: 'legs', kit: free, loads: ['knee', 'hip'], how: ['Stand in front of a firm chair, one weight at your chest.', 'Reach your hips back and lower until you touch the seat.', 'Stand up without dropping onto the chair.'] },
  { id: 'chair-stand', name: 'Stand up from a chair', pattern: 'legs', kit: ['none', 'bands', ...free, 'machines', 'barbell'], loads: ['knee', 'hip'], how: ['Sit toward the front of a firm chair, feet under your knees.', 'Lean forward a little and stand up.', 'Sit back down slowly. Use your hands if you need them.'] },
  { id: 'deadlift', name: 'Dumbbell deadlift', pattern: 'hinge', kit: free, loads: ['lower-back', 'hip', 'elbow-wrist'], how: ['Hold the weights in front of your thighs, knees soft.', 'Send your hips back and keep the weights close to your legs.', 'Stand tall by bringing your hips forward.'] },
  { id: 'barbell-deadlift', name: 'Barbell deadlift', pattern: 'hinge', kit: ['barbell'], loads: ['lower-back', 'hip', 'elbow-wrist'], how: ['Stand with the bar over the middle of your feet.', 'Hold it with straight arms and a long back.', 'Push the floor away and stand tall.'] },
  { id: 'band-pull', name: 'Band deadlift', pattern: 'hinge', kit: ['bands'], loads: ['lower-back', 'hip'], how: ['Stand on the band and hold both ends.', 'Send your hips back, with a long back.', 'Stand tall against the band.'] },
  { id: 'bridge', name: 'Hip bridge', pattern: 'hinge', kit: ['none', 'bands', ...free, 'machines', 'barbell'], loads: [], how: ['Lie on your back, knees bent, feet flat.', 'Press your feet down and lift your hips.', 'Pause for a breath, then lower slowly.'] },
  { id: 'floor-press', name: 'Floor press', pattern: 'push', kit: ['dumbbells'], loads: ['shoulder', 'elbow-wrist'], how: ['Lie on your back, a weight in each hand above your chest.', 'Lower until your upper arms touch the floor.', 'Press up smoothly.'] },
  { id: 'chest-press', name: 'Chest press machine', pattern: 'push', kit: ['machines'], loads: ['shoulder', 'elbow-wrist'], how: ['Set the seat so the handles are level with your chest.', 'Press forward without shrugging.', 'Come back slowly.'] },
  { id: 'band-press', name: 'Band chest press', pattern: 'push', kit: ['bands'], loads: ['shoulder', 'elbow-wrist'], how: ['Pass the band behind your upper back, one end in each hand.', 'Press forward until your arms are nearly straight.', 'Come back slowly.'] },
  { id: 'counter-press', name: 'Push-up on a counter', pattern: 'push', kit: ['none', ...free, 'bands', 'machines', 'barbell'], loads: ['shoulder', 'elbow-wrist'], how: ['Put your hands on a steady counter, body in one line.', 'Lower your chest toward the edge.', 'Press away until your arms are straight.'] },
  { id: 'row', name: 'Supported row', pattern: 'pull', kit: free, loads: ['elbow-wrist', 'upper-back'], unit: 'each side', how: ['Put one hand on a chair, a weight in the other.', 'Pull your elbow back past your ribs.', 'Lower until your arm is long again.'] },
  { id: 'cable-row', name: 'Seated row', pattern: 'pull', kit: ['machines'], loads: ['elbow-wrist', 'upper-back'], how: ['Sit tall with your feet set.', 'Pull the handle toward your lower ribs.', 'Let your arms lengthen slowly.'] },
  { id: 'band-row', name: 'Band row', pattern: 'pull', kit: ['bands'], loads: ['elbow-wrist', 'upper-back'], how: ['Sit with the band around your feet, one end in each hand.', 'Pull your elbows back past your ribs.', 'Let your arms lengthen slowly.'] },
  { id: 'towel-row', name: 'Seated towel row', pattern: 'pull', kit: ['none', ...free, 'machines', 'barbell'], loads: ['elbow-wrist', 'upper-back'], how: ['Sit on the floor or a chair, a towel around one foot.', 'Pull the towel toward your ribs as your leg resists.', 'Hold for a breath, then ease off slowly.'] },
  { id: 'carry', name: 'Suitcase carry', pattern: 'carry', kit: free, loads: ['elbow-wrist', 'lower-back', 'neck'], unit: 'steps', how: ['Hold one weight at your side, like a suitcase.', 'Walk slowly without leaning toward it.', 'Change hands and walk back.'] },
  { id: 'march', name: 'Slow march', pattern: 'carry', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: [], unit: 'steps', how: ['Stand tall beside a wall or counter.', 'Lift one knee, pause, and lower it slowly.', 'Change legs. Touch the wall whenever you like.'] },
  { id: 'dead-bug', name: 'Dead bug', pattern: 'core', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['neck'], unit: 'each side', how: ['Lie on your back, arms up, knees above your hips.', 'Lower one arm and the opposite leg.', 'Come back, and change sides.'] },
  { id: 'calf', name: 'Calf raise at the wall', pattern: 'calf', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['ankle-foot'], how: ['Stand with one hand on the wall.', 'Rise onto the balls of your feet.', 'Lower slowly, for a count of three.'] },
  { id: 'balance', name: 'Supported one-leg stand', pattern: 'balance', kit: ['none', 'bands', 'machines', 'barbell', ...free], loads: ['ankle-foot'], unit: 'seconds', how: ['Stand beside a counter with your fingertips on it.', 'Lift one foot just off the floor.', 'Hold, then change sides.'] },
];
const BY_ID: Record<string, Move> = Object.fromEntries(MOVES.map((m) => [m.id, m]));
const BODYWEIGHT = new Set(['chair-stand', 'bridge', 'counter-press', 'towel-row', 'march', 'dead-bug', 'calf', 'balance']);
export const isBodyweight = (id: string) => BODYWEIGHT.has(id);

const WHY: Record<Pattern, Record<Goal, string>> = {
  legs: { everyday: 'For stairs, low chairs and the bottom shelf.', people: 'For getting down to the floor, and back up.', comfort: 'Works the muscles around your knees and hips.', muscle: 'Works your thighs and hips together.', back: 'A movement you know. We begin lighter than you remember.' },
  hinge: { everyday: 'For lifting things from the ground with your hips.', people: 'For picking up a child, or the other end of a sofa.', comfort: 'Works your hips, so they share what your back does.', muscle: 'Works the whole back of your body.', back: 'Brings your hips and hamstrings back into use.' },
  push: { everyday: 'For heavy doors, and pushing yourself up.', people: 'For pushing a swing, a stroller or a stuck car.', comfort: 'Works your chest and arms at a range you choose.', muscle: 'Works your chest, shoulders and arms.', back: 'Upper-body strength, at a gentle first weight.' },
  pull: { everyday: 'For shopping bags, and anything you pull toward you.', people: 'For lifting someone small, and holding on.', comfort: 'Works your upper back while your other hand steadies you.', muscle: 'Works your upper back and arms.', back: 'Balances the pushing, and wakes up your upper back.' },
  carry: { everyday: 'The shopping, from the car, in one trip.', people: 'Bags, coats, a tired five-year-old.', comfort: 'Steady walking work for your hips and trunk.', muscle: 'Works your grip and trunk while you walk.', back: 'Simple, whole-body and easy to judge.' },
  calf: { everyday: 'For stairs, curbs and standing on tiptoe.', people: 'For long walks and uneven ground.', comfort: 'Works your ankles with a wall beside you.', muscle: 'Works your lower legs.', back: 'A small movement that eases you back in.' },
  core: { everyday: 'For turning, reaching and carrying steadily.', people: 'For carrying someone who will not hold still.', comfort: 'Works your trunk while your back rests on the floor.', muscle: 'Works your trunk, slowly.', back: 'Trunk strength, lying down, at your pace.' },
  balance: { everyday: 'For getting dressed without holding on.', people: 'For uneven paths and crowded rooms.', comfort: 'Works your balance with a counter beside you.', muscle: 'Steadier feet for everything else.', back: 'A minute of balance to finish.' },
};
/** One plain word for each part of a session. */
export const PART: Record<Pattern, string> = { legs: 'legs', hinge: 'hips', push: 'chest', pull: 'back', carry: 'grip', calf: 'ankles', core: 'trunk', balance: 'balance' };
const COVERS: Record<Pattern, string> = {
  legs: 'Thighs and hips', hinge: 'Hips and hamstrings', push: 'Chest, shoulders, arms', pull: 'Upper back, arms', carry: 'Grip and trunk', calf: 'Lower legs', core: 'Trunk', balance: 'Balance',
};

export type PlanSet = Readonly<{ amount: string; load: string }>;
export type PlanMove = Readonly<{ slot: Pattern; move: Move; covers: string; why: string; changed: string | null; note: string | null; sets: readonly PlanSet[]; swaps: readonly Move[] }>;
export type Plan = Readonly<{ moves: readonly PlanMove[]; leftOut: readonly { slot: Pattern; covers: string }[]; minutes: Minutes; sets: number; rest: string; restSeconds: number }>;
/** What the person changed on the plan itself. */
export type Edits = Readonly<{ swap: Readonly<Partial<Record<Pattern, string>>>; removed: readonly Pattern[] }>;
export const NO_EDITS: Edits = { swap: {}, removed: [] };

function slotsFor(a: Answers): Pattern[] {
  const minutes = a.minutes ?? 30;
  const steady = a.age === '65s' || a.age === 'over75';
  if (minutes === 20) return steady ? ['legs', 'push', 'pull', 'balance'] : ['legs', 'hinge', 'push', 'pull'];
  if (minutes === 30) return ['legs', 'push', 'hinge', 'pull', steady ? 'balance' : 'carry'];
  return ['legs', 'push', 'hinge', 'pull', 'carry', 'core', steady ? 'balance' : 'calf'];
}

function setsOf(move: Move, count: number, a: Answers): PlanSet[] {
  const body = isBodyweight(move.id);
  const each = move.unit === 'each side' ? ' each side' : '';
  const load = move.kit.includes('bands') && !body ? 'a light band' : 'a light weight';
  return Array.from({ length: count }, (_, i) => {
    if (move.unit === 'steps') return { amount: i === 0 ? '20 steps' : '30 steps', load: body ? 'Bodyweight' : i === 0 ? 'A light weight' : 'The same, or a little more' };
    if (move.unit === 'seconds') return { amount: `${i === 0 ? 15 : 20} seconds a side`, load: 'Bodyweight' };
    const first = a.experience === 'regular' ? 10 : 8;
    const reps = i === 0 ? first : 10;
    if (body) return { amount: `${reps} repetitions${each}`, load: 'Bodyweight' };
    if (a.experience === 'regular') return { amount: `${i === count - 1 && count > 2 ? 8 : reps} repetitions${each}`, load: i === 0 ? 'Lighter than usual' : 'Your usual weight' };
    return { amount: `${reps} repetitions${each}`, load: i === 0 ? `Start with ${load}` : 'The same, or a little more' };
  });
}

export function buildPlan(a: Answers, edits: Edits = NO_EDITS): Plan {
  const minutes = a.minutes ?? 30;
  const goal = a.goal ?? 'everyday';
  const kit: readonly Kit[] = a.kit.length ? a.kit : ['none'];
  const sets = a.experience === 'regular' && minutes > 20 ? 3 : 2;
  const longRest = a.age === '65s' || a.age === 'over75' || a.age === 'private' || a.age === null;
  const careful = a.worsening === 'yes' || a.worsening === 'unsure';
  const moves: PlanMove[] = [];
  const leftOut: { slot: Pattern; covers: string }[] = [];
  for (const slot of slotsFor(a)) {
    if (edits.removed.includes(slot)) continue;
    const usable = MOVES.filter((m) => m.pattern === slot && m.kit.some((k) => kit.includes(k)))
      .filter((m) => a.experience !== 'new' || (m.id !== 'barbell-squat' && m.id !== 'barbell-deadlift'));
    const clash = (m: Move) => m.loads.filter((area) => a.areas.includes(area));
    const safe = careful ? usable.filter((m) => clash(m).length === 0) : usable;
    if (!safe.length) { leftOut.push({ slot, covers: COVERS[slot] }); continue; }
    const usual = usable[0];
    const gentle = slot === 'legs' && a.areas.some((x) => x === 'knee' || x === 'hip') && !careful ? safe.find((m) => m.id === 'chair-squat') : undefined;
    const chosen = gentle ?? [...safe].sort((x, y) => clash(x).length - clash(y).length)[0];
    const swapped = edits.swap[slot] ? safe.find((m) => m.id === edits.swap[slot]) : undefined;
    const move = swapped ?? chosen;
    const about = clash(usual).length ? areasPhrase(clash(usual)) : a.areas.includes('knee') && move.id === 'chair-squat' ? 'knee' : '';
    const changed = swapped && swapped !== chosen ? 'Your choice.'
      : move !== usual && about ? `Instead of ${usual.name.toLowerCase()}, because of your ${about}.`
        : clash(move).length && !careful ? `Only as far as your ${areasPhrase(clash(move))} is comfortable.` : null;
    moves.push({ slot, move, covers: COVERS[slot], why: WHY[slot][goal], changed, note: swapped && swapped !== chosen ? 'Your choice.' : move !== usual && about ? `Chosen with your ${about} in mind.` : changed, sets: setsOf(move, sets, a), swaps: safe.filter((m) => m !== move) });
  }
  return { moves, leftOut, minutes, sets, rest: longRest ? 'two minutes' : '90 seconds', restSeconds: longRest ? 120 : 90 };
}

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
    case 'careful': return a.areas.length ? AREAS.filter((x) => a.areas.includes(x.id)).map((x) => x.title).join(', ') : a.areasNone ? 'Nothing right now' : null;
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
