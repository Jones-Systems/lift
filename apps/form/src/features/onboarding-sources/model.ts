// The steps, the answers and the plan behind "Show your sources". Pure rules: every choice in the plan names the
// published work it rests on, or says plainly that it is Form's own judgment. Nothing is saved or sent.
import type { SourceId } from './evidence';

export type Side = 'paper' | 'deep';
export const STEPS = [
  { id: 'welcome', label: 'Welcome', side: 'deep' },
  { id: 'reading', label: 'Reading comfort', side: 'paper' },
  { id: 'goal', label: 'What it is for', side: 'paper' },
  { id: 'start', label: 'Where you are now', side: 'paper' },
  { id: 'ahead', label: 'What to expect', side: 'deep' },
  { id: 'week', label: 'Your week', side: 'paper' },
  { id: 'place', label: 'Place and equipment', side: 'paper' },
  { id: 'method', label: 'From study to plan', side: 'deep' },
  { id: 'care', label: 'Anything to be careful about', side: 'paper' },
  { id: 'safety', label: 'Two safety questions', side: 'paper' },
  { id: 'missed', label: 'When life gets in the way', side: 'deep' },
  { id: 'age', label: 'Your age', side: 'paper' },
  { id: 'plan', label: 'Your plan', side: 'paper' },
  { id: 'begin', label: 'Ready when you are', side: 'paper' },
] as const satisfies readonly { id: string; label: string; side: Side }[];
export type StepId = (typeof STEPS)[number]['id'];
export const STEP_IDS: readonly StepId[] = STEPS.map((step) => step.id);

export type Look = 'standard' | 'easy';
export type Goal = 'everyday' | 'steady' | 'joints' | 'muscle' | 'return';
export type Start = 'none' | 'some' | 'regular';
export type Place = 'home' | 'gym' | 'both';
export type Gear = 'dumbbells' | 'bands' | 'kettlebell' | 'bench';
export type Care = 'knees' | 'hips' | 'back' | 'shoulders' | 'wrists' | 'balance';
export type Changing = 'no' | 'yes' | 'unsure';
export type Safety = 'clear' | 'check' | 'skipped';
export type AgeBand = '35' | '45' | '55' | '65';
export type Minutes = 20 | 30 | 45;
export type Reminder = 'none' | 'morning' | 'evening';
/** Monday is 0. */
export type Day = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export type Answers = Readonly<{
  look: Look; goal: Goal | null; start: Start | null; days: readonly Day[]; minutes: Minutes; snacks: boolean; place: Place; gear: readonly Gear[];
  care: readonly Care[]; careNone: boolean; changing: Changing | null; symptoms: boolean | null; condition: boolean | null; age: AgeBand | null; reminder: Reminder;
}>;
export const INITIAL: Answers = {
  look: 'standard', goal: null, start: null, days: [0, 3], minutes: 30, snacks: false, place: 'home', gear: [],
  care: [], careNone: false, changing: null, symptoms: null, condition: null, age: null, reminder: 'none',
};
/** What a reviewer sees when a later step is opened directly. */
export const SAMPLE: Answers = {
  ...INITIAL, goal: 'everyday', start: 'some', gear: ['dumbbells'], care: ['knees'], changing: 'no', symptoms: false, condition: false, age: '55',
};

export type Choice<T extends string> = Readonly<{ id: T; title: string; detail?: string; because?: string; source?: SourceId }>;
export const GOALS: readonly Choice<Goal>[] = [
  { id: 'everyday', title: 'Everyday strength', because: 'Bags, stairs, getting up from a low chair: all of it rests on strength, and strength can still be built after 50.', source: 'peterson' },
  { id: 'steady', title: 'Steady on my feet', because: 'In healthy adults, strength training improved balance and walking speed as well as strength.', source: 'currier' },
  { id: 'joints', title: 'Look after my joints and back', because: 'For knee and hip osteoarthritis, major guidelines name exercise as core care. We begin with comfortable ranges.', source: 'arthritis' },
  { id: 'muscle', title: 'Keep or build muscle', because: 'Muscle still responds late in life. In one 12-week trial, people past 85 gained it as well as people aged 65 to 75.', source: 'marzuca' },
  { id: 'return', title: 'Come back after a break', because: 'A break costs less than it seems. After ten weeks off, people regained their strength quickly.', source: 'halonen' },
];
export const STARTS: readonly Choice<Start>[] = [
  { id: 'none', title: 'None at the moment', because: 'You are not behind. About one in four US adults meets both activity guidelines, so your plan starts from ordinary life.', source: 'elgaddal' },
  { id: 'some', title: 'Now and then, or not lately', because: 'What you built before helps you now. The first sessions start lighter than you remember, on purpose.', source: 'halonen' },
  { id: 'regular', title: 'Most weeks', because: 'Good. You get a third set where time allows, and there is no need to push every set to the limit.', source: 'refalo' },
];
export const PLACES: readonly { id: Place; title: string }[] = [{ id: 'home', title: 'At home' }, { id: 'gym', title: 'At a gym' }, { id: 'both', title: 'Both' }];
export const GEAR: readonly { id: Gear; title: string }[] = [
  { id: 'dumbbells', title: 'Dumbbells' }, { id: 'bands', title: 'Resistance band' }, { id: 'kettlebell', title: 'Kettlebell' }, { id: 'bench', title: 'Bench' },
];
export const CARE: readonly { id: Care; title: string }[] = [
  { id: 'knees', title: 'Knees' }, { id: 'hips', title: 'Hips' }, { id: 'back', title: 'Lower back' },
  { id: 'shoulders', title: 'Shoulders' }, { id: 'wrists', title: 'Wrists or hands' }, { id: 'balance', title: 'Balance' },
];
export const AGES: readonly { id: AgeBand; title: string; because: string; source: SourceId }[] = [
  { id: '35', title: '35 to 44', because: 'One weekly session was enough to build strength in gym records of 14,690 adults, 48 years old on average.', source: 'steele' },
  { id: '45', title: '45 to 54', because: 'This sits close to the average age, 48, in records of 14,690 adults who built strength on one short session a week.', source: 'steele' },
  { id: '55', title: '55 to 64', because: 'People your age were included. Pooled trials of adults 50 and over found gains of 24 to 33% in strength.', source: 'peterson' },
  { id: '65', title: '65 to 75', because: 'In a 12-week supervised trial, people your age gained muscle and strength, and so did people past 85.', source: 'marzuca' },
];
export const STOP_SIGNS: readonly string[] = ['Chest pain or pressure, severe or unusual shortness of breath, or fainting', 'Sudden weakness, numbness, or trouble speaking', 'Severe or unexpected pain'];

export const toggle = <T,>(list: readonly T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
export const weekMinutes = (a: Answers): number => a.days.length * a.minutes;
export const spokenDays = (days: readonly Day[]): string => [...days].sort((x, y) => x - y).map((d) => DAY_SHORT[d]).join(', ');
export const countOf = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/** One sentence about the chosen week, with the work it rests on. */
export function weekNote(a: Answers): { text: string; source: SourceId } {
  const n = a.days.length;
  if (n === 1) return { text: 'One day still counts. In studies, some activity was linked to better odds than none.', source: 'arem' };
  if (n >= 5) return { text: 'That is a lot to begin with. Two days meets the strength guideline, and you can add more once this feels settled.', source: 'who' };
  return { text: `${n === 2 ? 'Two' : n === 3 ? 'Three' : 'Four'} days meets the World Health Organization’s guideline for strength.`, source: 'who' };
}

export function ready(step: StepId, a: Answers): string | null {
  if (step === 'goal' && !a.goal) return 'Choose the one that matters most.';
  if (step === 'start' && !a.start) return 'Choose the closest answer.';
  if (step === 'week' && a.days.length === 0) return 'Choose at least one day.';
  if (step === 'care' && a.care.length > 0 && !a.changing) return 'Tell us if it is new or getting worse, or skip.';
  if (step === 'care' && a.care.length === 0 && !a.careNone) return 'Choose any that apply, or “Nothing right now”.';
  if (step === 'safety' && (a.symptoms === null || a.condition === null)) return 'Answer both, or skip.';
  if (step === 'age' && !a.age) return 'Choose a range, or skip.';
  return null;
}
export const OPTIONAL: readonly StepId[] = ['care', 'safety', 'age'];
/** Someone who may need advice first sees their plan, but the first workout waits. */
export const holdFirst = (a: Answers): boolean => a.symptoms === true || a.condition === true || (a.care.length > 0 && (a.changing === 'yes' || a.changing === 'unsure'));

/* ---------------- the plan ---------------- */

export type SetPlan = Readonly<{ reps: number; load: number | null }>;
export type Part = 'legs' | 'hips' | 'push' | 'pull' | 'calves' | 'carry' | 'trunk';
type Option = Readonly<{ name: string; load: 'body' | 'weight' | 'band' | 'machine'; cues: readonly [string, string, string]; needs?: readonly (Gear | 'gym')[]; avoid?: readonly Care[]; note?: string }>;
type PartSpec = Readonly<{ part: Part; works: string; life: string; why: string; source: SourceId; from: Minutes; reps: readonly [number, number, number]; unit: 'reps' | 'steps' | 'each side'; options: readonly Option[] }>;

/** Most essential first. Within a part, the first option that suits the answers is chosen; the rest are swaps. */
const PARTS: readonly PartSpec[] = [
  {
    part: 'legs', works: 'Thighs', life: 'Getting up from a low chair, or out of a car.', why: 'Legs are one of the major muscle groups the World Health Organization asks everyone to train.', source: 'who', from: 20, reps: [8, 10, 10], unit: 'reps',
    options: [
      { name: 'Leg press', load: 'machine', needs: ['gym'], avoid: ['knees'], cues: ['Feet flat, a little wider than your hips.', 'Lower until your knees are comfortably bent.', 'Press through your whole foot.'] },
      { name: 'Goblet squat', load: 'weight', needs: ['dumbbells', 'kettlebell'], avoid: ['knees', 'balance'], cues: ['Hold the weight close to your chest.', 'Sit down between your feet.', 'Stand tall, without locking your knees.'] },
      { name: 'Sit to stand', load: 'body', cues: ['Sit near the front of a sturdy chair.', 'Lean forward, then press the floor away.', 'Sit back down slowly.'], note: 'A higher seat makes it kinder to knees.' },
      { name: 'Supported squat', load: 'body', avoid: ['knees'], cues: ['Hold a counter with both hands.', 'Sit back between your heels, as low as is comfortable.', 'Stand tall again.'] },
    ],
  },
  {
    part: 'hips', works: 'Hips and hamstrings', life: 'Lifting a laundry basket or a suitcase.', why: 'Hips do most of the lifting in daily life, and they are a major muscle group in the same guideline.', source: 'who', from: 20, reps: [8, 10, 10], unit: 'reps',
    options: [
      { name: 'Romanian deadlift', load: 'weight', needs: ['dumbbells', 'kettlebell', 'gym'], avoid: ['back'], cues: ['Soften your knees a little.', 'Send your hips back, weights close to your legs.', 'Stop when your hamstrings feel long, then stand.'] },
      { name: 'Hip bridge', load: 'body', cues: ['Lie on your back with your knees bent.', 'Press through your heels to lift your hips.', 'Pause, then lower slowly.'] },
      { name: 'Hip hinge to a wall', load: 'body', cues: ['Stand a step away from a wall, facing out.', 'Send your hips back until they touch it.', 'Keep your back long as you stand.'] },
    ],
  },
  {
    part: 'push', works: 'Chest, shoulders and arms', life: 'Pushing a heavy door, or yourself up from the floor.', why: 'Your last one or two reps stay in reserve. In a small trial, that grew muscle about as much as going to the limit.', source: 'refalo', from: 20, reps: [8, 8, 8], unit: 'reps',
    options: [
      { name: 'Chest press machine', load: 'machine', needs: ['gym'], avoid: ['shoulders'], cues: ['Set the handles level with your chest.', 'Press without lifting your shoulders.', 'Come back slowly.'] },
      { name: 'Floor press', load: 'weight', needs: ['dumbbells'], cues: ['Lie down, knees bent, palms facing each other.', 'Keep your elbows close to your sides.', 'Press up, and let your arms touch down softly.'] },
      { name: 'Counter push-up', load: 'body', avoid: ['wrists', 'shoulders'], cues: ['Hands on a counter, feet back.', 'Keep one long line from head to heels.', 'Lower your chest, then press away.'] },
      { name: 'Wall push-up', load: 'body', cues: ['Stand an arm’s length from a wall.', 'Bend your elbows until your nose is near it.', 'Press back to straight arms.'] },
    ],
  },
  {
    part: 'pull', works: 'Upper back and arms', life: 'Carrying shopping, or opening a drawer that sticks.', why: 'Reach fully at the bottom of each rep. Training through a full range improved flexibility about as much as stretching.', source: 'alizadeh', from: 20, reps: [8, 10, 10], unit: 'reps',
    options: [
      { name: 'Seated cable row', load: 'machine', needs: ['gym'], cues: ['Sit tall with soft knees.', 'Pull toward your lower ribs.', 'Let your arms reach forward again.'] },
      { name: 'Supported row', load: 'weight', needs: ['dumbbells', 'kettlebell'], cues: ['Rest one hand on a chair or bench.', 'Pull the weight toward your hip.', 'Let your arm hang long between reps.'] },
      { name: 'Band row', load: 'band', needs: ['bands'], cues: ['Loop the band around something solid.', 'Pull your elbows past your sides.', 'Return slowly.'] },
      { name: 'Backpack row', load: 'body', cues: ['Put a few books in a backpack.', 'Rest one hand on a chair.', 'Pull the bag toward your hip.'] },
    ],
  },
  {
    part: 'calves', works: 'Calves and balance', life: 'Stairs, curbs, and standing on one leg to put on a shoe.', why: 'Reviews of healthy adults found that resistance training improved balance and walking speed.', source: 'currier', from: 30, reps: [10, 12, 12], unit: 'reps',
    options: [
      { name: 'Calf raise', load: 'body', cues: ['Rest your fingertips on a wall.', 'Rise onto the balls of your feet.', 'Pause, then lower slowly.'] },
      { name: 'Step-up', load: 'body', avoid: ['knees', 'balance'], cues: ['Use a low, solid step with a rail nearby.', 'Place your whole foot on it.', 'Stand up, then step down slowly.'] },
    ],
  },
  {
    part: 'carry', works: 'Grip and posture', life: 'Bringing in every bag in one trip.', why: 'Your longer session has room for a movement that looks like daily life.', source: 'who', from: 45, reps: [30, 30, 30], unit: 'steps',
    options: [
      { name: 'Farmer carry', load: 'weight', needs: ['dumbbells', 'kettlebell', 'gym'], cues: ['Stand tall, weights at your sides.', 'Take short, quiet steps.', 'Set the weights down with bent knees.'] },
      { name: 'Two-bag carry', load: 'body', cues: ['Fill two bags evenly.', 'Stand tall and walk slowly.', 'Set them down with bent knees.'] },
    ],
  },
  {
    part: 'trunk', works: 'Front of the trunk', life: 'Turning over in bed, or reaching a high shelf.', why: 'The trunk is a major muscle group too, and this version is done lying down.', source: 'who', from: 45, reps: [6, 6, 6], unit: 'each side',
    options: [
      { name: 'Dead bug', load: 'body', cues: ['Lie on your back, knees over hips.', 'Reach one arm and the opposite leg away.', 'Keep your lower back quiet.'] },
      { name: 'Standing march', load: 'body', cues: ['Stand tall beside a counter.', 'Lift one knee slowly.', 'Set it down without a sound.'] },
    ],
  },
];

export type Move = Readonly<{ part: Part; name: string; works: string; life: string; why: string; source: SourceId; care: string | null; unit: PartSpec['unit']; load: Option['load']; cues: readonly string[]; note: string | null; sets: readonly SetPlan[]; swaps: readonly string[] }>;
export type Edits = Readonly<Partial<Record<Part, { name?: string; sets?: readonly SetPlan[] }>>>;

const hasGear = (a: Answers, option: Option): boolean => !option.needs || option.needs.some((need) => (need === 'gym' ? a.place !== 'home' : a.gear.includes(need) || a.place === 'gym'));
const careLabel = (id: Care): string => CARE.find((c) => c.id === id)!.title.toLowerCase();
/** A third set only where there is time for it, and only for people who are not just starting. */
export const setCount = (a: Answers): number => (a.minutes >= 30 && (a.start === 'regular' || (a.goal === 'muscle' && a.start === 'some')) ? 3 : 2);

/** What the goal changed, said at the top of the plan. */
export const goalLine = (a: Answers): string => {
  switch (a.goal) {
    case 'steady': return 'Built around being steady on your feet, so the balance movement comes first.';
    case 'joints': return 'Built to look after your joints and back. A comfortable range comes before more weight.';
    case 'muscle': return setCount(a) === 3 ? 'Built to keep and build muscle, with a third set of each movement.' : 'Built to keep and build muscle. Two sets to begin, and a third once this feels settled.';
    case 'return': return 'Built for coming back. The first sessions stay light, and we add from there.';
    default: return 'Built for everyday strength. Each movement names the daily task it resembles.';
  }
};
/** People who want to be steadier always get the balance movement, and get it while they are fresh. */
const partsFor = (a: Answers): readonly PartSpec[] => {
  const parts = PARTS.filter((spec) => spec.from <= a.minutes || (a.goal === 'steady' && spec.part === 'calves'));
  return a.goal === 'steady' ? [...parts].sort((x, y) => Number(y.part === 'calves') - Number(x.part === 'calves')) : parts;
};

export function planMoves(a: Answers, edits: Edits = {}): Move[] {
  return partsFor(a).map((spec) => {
    const available = spec.options.filter((o) => hasGear(a, o));
    const kind = available.filter((o) => !o.avoid?.some((area) => a.care.includes(area)));
    const chosen = kind[0] ?? available[0] ?? spec.options[spec.options.length - 1];
    const edit = edits[spec.part];
    const option = available.find((o) => o.name === edit?.name) ?? chosen;
    const passed = available.slice(0, available.indexOf(chosen)).find((o) => o.avoid?.some((area) => a.care.includes(area)));
    const area = passed?.avoid?.find((x) => a.care.includes(x));
    const sets = edit?.sets ?? spec.reps.slice(0, setCount(a)).map((reps): SetPlan => ({ reps, load: null }));
    return {
      part: spec.part, name: option.name, works: spec.works, life: spec.life, why: spec.why, source: spec.source, unit: spec.unit, load: option.load, cues: option.cues, note: option.note ?? null, sets,
      care: area && option === chosen ? `Chosen over the ${passed!.name.toLowerCase()} because you asked us to be careful with your ${careLabel(area)}.` : null,
      swaps: (kind.length > 1 ? kind : available).map((o) => o.name).filter((name) => name !== option.name),
    };
  });
}

export const loadText = (move: Pick<Move, 'load'>, set: SetPlan): string => {
  if (move.load === 'body') return 'Bodyweight';
  if (move.load === 'band') return 'Light band';
  return set.load === null ? 'Light' : `${set.load} lb`;
};
export function doseText(move: Move): string {
  const reps = move.sets.map((s) => s.reps), same = reps.every((r) => r === reps[0]);
  const unit = move.unit === 'reps' ? ' reps' : move.unit === 'steps' ? ' steps' : ' each side';
  const loads = [...new Set(move.sets.map((s) => loadText(move, s)))];
  return `${countOf(move.sets.length, 'set')} · ${same ? reps[0] : reps.join(' then ')}${unit} · ${loads.join(' then ').toLowerCase().replace(/ lb/g, ' lb')}`;
}

/** The choices behind the whole plan. `source: null` marks Form's own judgment, and says so. */
export type Rule = Readonly<{ id: string; value: string; title: string; why: string; source: SourceId | null }>;
export function planRules(a: Answers): Rule[] {
  const n = a.days.length, sets = setCount(a), total = weekMinutes(a);
  return [
    { id: 'days', value: countOf(n, 'day'), title: 'a week', why: weekNote(a).text, source: weekNote(a).source },
    { id: 'minutes', value: `${total} min`, title: 'a week in all', why: total < 30 ? 'A little under the 30 to 60 minutes linked to a lower risk of early death, and still worth doing.' : total <= 60 ? 'Inside the 30 to 60 minutes a week that was linked to a lower risk of early death.' : 'Above the 30 to 60 minutes linked to a lower risk of early death. You do not need more to begin.', source: 'momma' },
    { id: 'sets', value: countOf(sets, 'set'), title: 'of each movement', why: sets === 2 ? 'Gym records show strength building on single sets, so two is a sensible place to begin.' : 'You already train most weeks, so there is room for a third. Single sets built strength too, so drop one on a busy day.', source: 'steele' },
    { id: 'effort', value: '1 to 2 reps', title: 'left at the end of each set', why: 'In a small trial, stopping a little short grew muscle about as much.', source: 'refalo' },
    { id: 'reps', value: '8 to 12 reps', title: 'to begin with', why: 'This one is Form’s own starting judgment, not a study’s. After your first session, your log decides.', source: null },
  ];
}

/** The next sessions, from a given day. The first is never today, so nothing feels overdue. */
export function upcoming(a: Answers, today: Date, count = 3): { date: Date; day: Day; label: string }[] {
  const out: { date: Date; day: Day; label: string }[] = [];
  for (let i = 1; out.length < count && i < 60 && a.days.length; i += 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const day = ((date.getDay() + 6) % 7) as Day;
    if (a.days.includes(day)) out.push({ date, day, label: `${DAY_NAMES[day]}, ${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}` });
  }
  return out;
}
