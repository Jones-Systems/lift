// The steps, the answers and the plan behind "Show your sources". Pure rules: every choice in the plan names the
// published work it rests on, or says plainly that it is Form's own judgment. Nothing is saved or sent.
import { sourceOf, type SourceId } from './evidence';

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
export type Gear = 'dumbbells' | 'bands' | 'kettlebell';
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
  { id: 'everyday', title: 'Everyday strength', because: 'Bags, stairs, getting up from a low chair: all of it asks for strength, and strength can still be built after 50.', source: 'peterson' },
  { id: 'steady', title: 'Steady on my feet', because: 'In healthy adults, strength training improved balance and walking speed as well as strength.', source: 'currier' },
  { id: 'joints', title: 'Look after my joints and back', because: 'For knee and hip osteoarthritis, major guidelines name exercise as core care. They do not cover backs. We begin with comfortable ranges.', source: 'arthritis' },
  { id: 'muscle', title: 'Keep or build muscle', because: 'Muscle still responds late in life. Over 12 supervised weeks, people past 85 gained it, and so did people aged 65 to 75.', source: 'marzuca' },
  { id: 'return', title: 'Come back after a break', because: 'In one trial, adults of about 32 regained strength quickly after ten weeks off. Longer breaks are less certain, so we begin light.', source: 'halonen' },
];
export const STARTS: readonly Choice<Start>[] = [
  { id: 'none', title: 'None at the moment', because: 'You are not behind. About one in four US adults meets both activity guidelines, so your plan starts from ordinary life.', source: 'elgaddal' },
  { id: 'some', title: 'Now and then, or not lately', because: 'In one trial, people regained strength quickly after ten weeks off. Your break may have been longer, so the first workouts start light.', source: 'halonen' },
  { id: 'regular', title: 'Most weeks', because: 'Good. You have a base to build on, and there is no need to push every set to the limit.', source: 'refalo' },
];
export const PLACES: readonly { id: Place; title: string }[] = [{ id: 'home', title: 'At home' }, { id: 'gym', title: 'At a gym' }, { id: 'both', title: 'Both' }];
export const GEAR: readonly { id: Gear; title: string }[] = [
  { id: 'dumbbells', title: 'Dumbbells' }, { id: 'bands', title: 'Resistance band' }, { id: 'kettlebell', title: 'Kettlebell' },
];
export const CARE: readonly { id: Care; title: string }[] = [
  { id: 'knees', title: 'Knees' }, { id: 'hips', title: 'Hips' }, { id: 'back', title: 'Lower back' },
  { id: 'shoulders', title: 'Shoulders' }, { id: 'wrists', title: 'Wrists or hands' }, { id: 'balance', title: 'Balance' },
];
export const AGES: readonly { id: AgeBand; title: string; because: string; source: SourceId }[] = [
  { id: '35', title: '35 to 44', because: 'In gym records of 14,690 adults, 48 years old on average, people got stronger on one short session a week.', source: 'steele' },
  { id: '45', title: '45 to 54', because: 'This sits close to the average age, 48, in records of 14,690 adults who built strength on one short session a week.', source: 'steele' },
  { id: '55', title: '55 to 64', because: 'People your age were included. Pooled studies of adults 50 and over, most of them supervised, found gains of 24 to 33% in strength.', source: 'peterson' },
  { id: '65', title: '65 to 75', because: 'In a 12-week supervised study, people your age gained muscle and strength, and so did people past 85.', source: 'marzuca' },
];
export const STOP_SIGNS: readonly { text: string; signs: readonly string[] }[] = [
  { text: 'Stop, and call your local emergency number, for:', signs: ['Chest pain or pressure', 'Severe or unusual shortness of breath', 'Fainting', 'Sudden weakness, numbness or trouble speaking'] },
  { text: 'Stop, and speak to a doctor before you train again, for:', signs: ['Dizziness', 'A racing or uneven heartbeat', 'Severe or unexpected pain'] },
];

export const toggle = <T,>(list: readonly T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
/** Two days running, with fewer than five chosen: worth a word, because rest days are the reason for spacing them. */
const backToBack = (days: readonly Day[]): boolean => days.length < 5 && days.some((d) => days.includes(((d + 1) % 7) as Day));
export const weekMinutes = (a: Answers): number => a.days.length * a.minutes;
export const spokenDays = (days: readonly Day[]): string => (days.length === 7 ? 'Every day' : days.length > 3 ? `${days.length} days` : [...days].sort((x, y) => x - y).map((d) => DAY_SHORT[d]).join(', '));
export const fullDays = (days: readonly Day[]): string => { if (days.length === 7) return 'every day'; const names = [...days].sort((x, y) => x - y).map((d) => DAY_NAMES[d]); return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? 'your days'; };
export const countOf = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/** One sentence about the chosen week, with the work it rests on. */
export function weekNote(a: Answers): { text: string; source: SourceId } {
  const n = a.days.length;
  if (n === 1) return { text: 'One day is below the guideline, and it still counts. Doing some activity was linked to a lower risk of death than doing none.', source: 'arem' };
  if (n >= 5) return { text: 'Two days already meets the least the World Health Organization recommends, so the rest is your choice. An easier day here and there is fine.', source: 'who' };
  return { text: `${n === 2 ? 'Two days is the least the World Health Organization recommends for strength.' : `${n === 3 ? 'Three' : 'Four'} days is above the least the World Health Organization recommends, which is two.`}${backToBack(a.days) ? ' Where you can, leave a day between workouts.' : ''}`, source: 'who' };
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
export type Part = 'steady' | 'legs' | 'hips' | 'push' | 'pull' | 'calves' | 'carry' | 'trunk';
type Option = Readonly<{ name: string; /** What a gym would call it. */ known?: string; load: 'body' | 'weight' | 'band' | 'machine' | 'bag'; cues: readonly [string, string, string]; needs?: readonly (Gear | 'gym')[]; avoid?: readonly Care[]; note?: string }>;
type PartSpec = Readonly<{ part: Part; works: string; life: string; why: string; /** `null` marks our own judgment, and the plan says so. */ source: SourceId | null; from: Minutes; reps: readonly [number, number, number]; unit: 'reps' | 'steps' | 'each side'; options: readonly Option[] }>;

/** Most essential first. Within a part, the first option that suits the answers is chosen; the rest are swaps. */
const PARTS: readonly PartSpec[] = [
  {
    part: 'steady', works: 'Balance', life: 'Turning quickly, or stepping over something in the dark.', why: 'In healthy adults, strength training improved balance. This walk is our own addition, so you practice it directly.', source: 'currier', from: 20, reps: [10, 10, 10], unit: 'steps',
    options: [
      { name: 'Heel-to-toe walk', load: 'body', cues: ['Stand beside a counter, one hand close to it.', 'Place one heel just in front of the other toes.', 'Take slow steps, looking ahead, then turn.'], note: 'Rest your hand on the counter whenever you want to.' },
      { name: 'Side steps at a counter', load: 'body', cues: ['Face a counter with both hands on it.', 'Step sideways, then bring the other foot to meet it.', 'Keep your knees soft and your steps small.'] },
    ],
  },
  {
    part: 'legs', works: 'Thighs', life: 'Getting up from a low chair, or out of a car.', why: 'Legs are one of the major muscle groups the World Health Organization asks everyone to train.', source: 'who', from: 20, reps: [8, 10, 10], unit: 'reps',
    options: [
      { name: 'Leg press', load: 'machine', needs: ['gym'], avoid: ['knees', 'hips'], cues: ['Feet flat, a little wider than your hips.', 'Lower until your knees are comfortably bent.', 'Press through your whole foot.'] },
      { name: 'Squat holding a weight', known: 'Goblet squat', load: 'weight', needs: ['dumbbells', 'kettlebell'], avoid: ['knees', 'hips', 'back', 'wrists', 'balance'], cues: ['Hold the weight close to your chest.', 'Sit down between your feet.', 'Stand tall, without locking your knees.'] },
      { name: 'Sit to stand', load: 'body', cues: ['Sit near the front of a sturdy chair.', 'Lean forward, then press the floor away.', 'Sit back down slowly.'], note: 'A higher seat makes it kinder to knees and hips.' },
      { name: 'Supported squat', load: 'body', avoid: ['knees', 'hips'], cues: ['Hold a counter with both hands.', 'Sit back between your heels, as low as is comfortable.', 'Stand tall again.'] },
    ],
  },
  {
    part: 'hips', works: 'Hips and hamstrings', life: 'Lifting a laundry basket or a suitcase.', why: 'Your hips are one of the major muscle groups in the same World Health Organization guideline.', source: 'who', from: 20, reps: [8, 10, 10], unit: 'reps',
    options: [
      { name: 'Hip hinge with weights', known: 'Romanian deadlift', load: 'weight', needs: ['dumbbells', 'kettlebell', 'gym'], avoid: ['back', 'hips', 'wrists', 'balance'], cues: ['Soften your knees a little.', 'Send your hips back, weights close to your legs.', 'Stop when your hamstrings feel long, then stand.'] },
      { name: 'Hip bridge', load: 'body', cues: ['Lie on your back with your knees bent.', 'Press through your heels to lift your hips.', 'Pause, then lower slowly.'] },
      { name: 'Hip hinge to a wall', load: 'body', avoid: ['back', 'balance'], cues: ['Stand a step away from a wall, facing out.', 'Send your hips back until they touch it.', 'Keep your back long as you stand.'] },
    ],
  },
  {
    part: 'push', works: 'Chest, shoulders and arms', life: 'Pushing a heavy door, or yourself up from the floor.', why: 'Your chest is one of the major muscle groups the World Health Organization asks everyone to train.', source: 'who', from: 20, reps: [8, 8, 8], unit: 'reps',
    options: [
      { name: 'Chest press machine', load: 'machine', needs: ['gym'], avoid: ['shoulders'], cues: ['Set the handles level with your chest.', 'Press without lifting your shoulders.', 'Come back slowly.'] },
      { name: 'Chest press on the floor', known: 'Floor press', load: 'weight', needs: ['dumbbells'], cues: ['Lie down, knees bent, palms facing each other.', 'Keep your elbows close to your sides.', 'Press up, and let your arms touch down softly.'] },
      { name: 'Counter push-up', load: 'body', avoid: ['wrists', 'shoulders'], cues: ['Hands on a counter, feet back.', 'Keep one long line from head to heels.', 'Lower your chest, then press away.'] },
      { name: 'Wall push-up', load: 'body', cues: ['Stand an arm’s length from a wall.', 'Bend your elbows until your nose is near it.', 'Press back to straight arms.'] },
    ],
  },
  {
    part: 'pull', works: 'Upper back and arms', life: 'Carrying groceries, or opening a drawer that sticks.', why: 'Let your arms reach fully between reps. Training through a full range improved flexibility about as much as stretching.', source: 'alizadeh', from: 20, reps: [8, 10, 10], unit: 'reps',
    options: [
      { name: 'Seated cable row', load: 'machine', needs: ['gym'], cues: ['Sit tall with soft knees.', 'Pull toward your lower ribs.', 'Let your arms reach forward again.'] },
      { name: 'Supported row', load: 'weight', needs: ['dumbbells', 'kettlebell'], avoid: ['back', 'wrists'], cues: ['Rest one hand on a chair or bench.', 'Pull the weight toward your hip.', 'Let your arm hang long between reps.'] },
      { name: 'Band row', load: 'band', needs: ['bands'], cues: ['Loop the band around something solid.', 'Pull your elbows past your sides.', 'Return slowly.'] },
      { name: 'Backpack row', load: 'bag', avoid: ['back', 'wrists'], cues: ['Put a few books in a backpack.', 'Rest one hand on a chair.', 'Pull the bag toward your hip.'] },
      { name: 'Seated elbow pull', load: 'body', cues: ['Sit tall, away from the back of the chair.', 'Draw both elbows back until your shoulder blades meet.', 'Hold for a slow breath, then reach forward.'], note: 'Gentle on the back and hands.' },
    ],
  },
  {
    part: 'calves', works: 'Calves and balance', life: 'Stairs, curbs, and standing on one leg to put on a shoe.', why: 'Reviews of healthy adults found that resistance training improved balance and walking speed.', source: 'currier', from: 30, reps: [10, 12, 12], unit: 'reps',
    options: [
      { name: 'Calf raise', load: 'body', cues: ['Rest your fingertips on a wall.', 'Rise onto the balls of your feet.', 'Pause, then lower slowly.'] },
      { name: 'Seated heel raise', load: 'body', cues: ['Sit with your feet flat under your knees.', 'Rest your hands on your thighs and press down lightly.', 'Lift your heels, pause, then lower them.'] },
      { name: 'Step-up', load: 'body', avoid: ['knees', 'hips', 'balance'], cues: ['Use a low, solid step with a rail nearby.', 'Place your whole foot on it.', 'Stand up, then step down slowly.'] },
    ],
  },
  {
    part: 'carry', works: 'Grip and posture', life: 'Bringing in the bags from the car.', why: 'Forty-five minutes leaves room for a movement that looks like daily life.', source: null, from: 45, reps: [30, 30, 30], unit: 'steps',
    options: [
      { name: 'Walk with weights', known: 'Farmer carry', load: 'weight', needs: ['dumbbells', 'kettlebell', 'gym'], avoid: ['wrists', 'shoulders', 'back', 'balance'], cues: ['Stand tall, weights at your sides.', 'Take short, quiet steps.', 'Set the weights down with bent knees.'] },
      { name: 'Walk with two bags', load: 'bag', avoid: ['wrists', 'shoulders', 'back', 'balance'], cues: ['Fill two bags evenly.', 'Stand tall and walk slowly.', 'Set them down with bent knees.'] },
    ],
  },
  {
    part: 'trunk', works: 'Stomach and core', life: 'Turning over in bed, or reaching a high shelf.', why: 'Your core is one of the major muscle groups in the same World Health Organization guideline.', source: 'who', from: 30, reps: [6, 6, 6], unit: 'each side',
    options: [
      { name: 'Lying arm and leg reach', known: 'Dead bug', load: 'body', cues: ['Lie on your back, knees over hips.', 'Reach one arm and the opposite leg away.', 'Keep your lower back still against the floor.'] },
      { name: 'Standing march', load: 'body', avoid: ['balance'], cues: ['Stand tall beside a counter.', 'Lift one knee slowly.', 'Set it down without a sound.'] },
    ],
  },
];

export type Move = Readonly<{ part: Part; name: string; known: string | null; works: string; life: string; why: string; source: SourceId | null; care: string | null; unit: PartSpec['unit']; load: Option['load']; cues: readonly string[]; note: string | null; sets: readonly SetPlan[]; swaps: readonly string[] }>;
export type Edits = Readonly<Partial<Record<Part, { name?: string; sets?: readonly SetPlan[] }>>>;

const hasGear = (a: Answers, option: Option): boolean => !option.needs || option.needs.some((need) => (need === 'gym' ? a.place !== 'home' : a.gear.includes(need) || a.place === 'gym'));
/** With both a home and a gym, the plan is built from what is at home, so it works on any day. Machines are swaps. */
const worksAtHome = (a: Answers, option: Option): boolean => !option.needs || option.needs.some((need) => need !== 'gym' && a.gear.includes(need));
const careLabel = (id: Care): string => CARE.find((c) => c.id === id)!.title.toLowerCase();
/** A third set only where there is time for it, and only for people who are not just starting. */
/** Rest between sets, in seconds. A longer workout with two sets of each gives the time to rest. Our own judgment. */
export const restFor = (a: Answers): number => (a.minutes === 45 && setCount(a) === 2 ? 120 : 60);
export const setCount = (a: Answers): number => (a.minutes >= 30 && a.goal !== 'return' && (a.start === 'regular' || (a.goal === 'muscle' && a.start === 'some')) ? 3 : 2);

/** The careful areas in a sentence: "knees and lower back". */
export const careNames = (a: Answers): string => { const names = a.care.map((id) => (id === 'wrists' ? 'wrists or hands' : careLabel(id))); return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? ''; };
/** A name in the middle of a sentence. */
export const midName = (name: string): string => (name.charAt(0).toLowerCase() + name.slice(1));
/** How to find a starting weight, said the same way in the plan and in the workout. */
export const lightText = (move: Pick<Move, 'unit'>): string => (move.unit === 'steps' ? 'Choose a weight you can hold comfortably for the whole walk.' : 'Start with a weight you could lift about twelve times. It will feel easy. Add a little until you finish with one or two reps left.');

/** What the goal changed, said at the top of the plan. */
export const goalLine = (a: Answers): string => {
  switch (a.goal) {
    case 'steady': return 'Built around being steady on your feet, so balance practice comes first.';
    case 'joints': return 'Built to look after your joints and back. A comfortable range comes before more weight.';
    case 'muscle': return setCount(a) === 3 ? 'Built to keep and build muscle, with a third set of each movement.' : 'Built to keep and build muscle. Two sets to begin, and a third once this feels settled.';
    case 'return': return 'Built for coming back. The first workouts stay light, and we add from there.';
    default: return 'Built for everyday strength. Each movement names the daily task it resembles.';
  }
};
/** People who want to be steadier begin with balance practice, while they are fresh. With three sets, half an hour has no room for the core. */
const partsFor = (a: Answers): readonly PartSpec[] => {
  const clear = (spec: PartSpec) => spec.options.some((o) => !o.avoid?.some((area) => a.care.includes(area)));
  return PARTS.filter((spec) => spec.from <= a.minutes && (spec.part !== 'steady' || a.goal === 'steady') && (spec.part !== 'trunk' || a.minutes === 45 || setCount(a) === 2) && clear(spec));
};
/** Said when a whole movement was left out because no version of it suits. */
export const leftOut = (a: Answers): string | null => (a.minutes === 45 && !partsFor(a).some((spec) => spec.part === 'carry') ? `We left out the loaded carry, to be careful with your ${careLabel(PARTS.find((spec) => spec.part === 'carry')!.options[0].avoid!.find((area) => a.care.includes(area))!)}.` : null);

export function planMoves(a: Answers, edits: Edits = {}): Move[] {
  return partsFor(a).map((spec) => {
    const available = spec.options.filter((o) => hasGear(a, o));
    const clash = (o?: Option): Care | undefined => o?.avoid?.find((area) => a.care.includes(area));
    const kind = available.filter((o) => !clash(o)), first = a.place === 'both' ? kind.find((o) => worksAtHome(a, o)) : undefined;
    const chosen = first ?? kind[0] ?? available[0] ?? spec.options[spec.options.length - 1];
    const edit = edits[spec.part];
    // A swap made earlier gives way when a later answer rules it out, and the plan says so.
    const wanted = available.find((o) => o.name === edit?.name), setAside = clash(wanted), option = wanted && !setAside ? wanted : chosen;
    const passed = available.slice(0, available.indexOf(chosen)).find((o) => clash(o) && (a.place !== 'both' || worksAtHome(a, o))), area = clash(passed);
    const sets = edit?.sets ?? spec.reps.slice(0, spec.part !== 'steady' ? setCount(a) : a.minutes === 20 ? 1 : 2).map((reps): SetPlan => ({ reps, load: null }));
    return {
      part: spec.part, name: option.name, known: option.known ?? null, works: spec.works, life: spec.life, why: spec.why, source: spec.source, unit: spec.unit, load: option.load, cues: option.cues, note: option.note ?? null, sets,
      care: setAside && wanted ? `Your earlier choice, the ${midName(wanted.name)}, is set aside because you asked us to be careful with your ${careLabel(setAside)}.` : area && option === chosen ? `Chosen over the ${midName(passed!.name)} because you asked us to be careful with your ${careLabel(area)}.` : null,
      swaps: kind.map((o) => o.name).filter((name) => name !== option.name),
    };
  });
}

export const loadText = (move: Pick<Move, 'load'>, set: SetPlan): string => {
  if (move.load === 'body') return 'Bodyweight';
  if (move.load === 'bag') return 'Your bag';
  if (move.load === 'band') return 'Light band';
  return set.load === null ? 'Light' : `${set.load} lb`;
};
export function doseText(move: Move): string {
  const reps = move.sets.map((s) => s.reps), same = reps.every((r) => r === reps[0]);
  const unit = move.unit === 'reps' ? ' reps' : move.unit === 'steps' ? ' steps' : ' each side';
  const loads = [...new Set(move.sets.map((s) => loadText(move, s)))];
  return `${countOf(move.sets.length, 'set')} · ${same ? reps[0] : reps.join(reps.length > 2 ? ', ' : ' then ')}${unit} · ${loads.join(' then ').toLowerCase().replace(/ lb/g, ' lb')}`;
}

/** The choices behind the whole plan. `source: null` marks Form's own judgment, and says so. */
export type Rule = Readonly<{ id: string; value: string; title: string; why: string; source: SourceId | null }>;
export function planRules(a: Answers): Rule[] {
  const n = a.days.length, sets = setCount(a), total = weekMinutes(a), reps = planMoves(a).filter((m) => m.unit === 'reps').flatMap((m) => m.sets.map((x) => x.reps));
  const age = AGES.find((x) => x.id === a.age);
  return [
    { id: 'days', value: countOf(n, 'day'), title: 'a week', why: weekNote(a).text, source: weekNote(a).source },
    { id: 'minutes', value: `${total} min`, title: 'a week in all', why: total < 30 ? 'A little under the 30 to 60 minutes linked to a lower risk of early death, and still worth doing.' : total <= 60 ? 'Inside the 30 to 60 minutes a week that was linked to a lower risk of early death.' : 'Above the 30 to 60 minutes linked to a lower risk of early death. You do not need more to begin.', source: 'momma' },
    { id: 'sets', value: countOf(sets, 'set'), title: 'of most movements', why: sets === 2 ? 'In gym records, people built strength on single sets, so two is a sensible place to begin.' : `${a.start === 'regular' ? 'You already train most weeks' : 'You want to build muscle, and you have trained before'}, so there is room for a third. People built strength on single sets too, so drop one on a busy day.`, source: 'steele' },
    { id: 'effort', value: '1 to 2 reps', title: 'left at the end of each set', why: 'In a trial of 18 people who already trained, stopping a little short grew thigh muscle about as much as going to the limit.', source: 'refalo' },
    { id: 'reps', value: `${Math.min(...reps)} to ${Math.max(...reps)} reps`, title: 'for most movements', why: 'This one is Form’s own starting judgment, not a study’s. After your first workout, your log decides.', source: null },
    { id: 'rest', value: restFor(a) === 60 ? '1 minute' : '2 minutes', title: 'of rest between sets', why: 'Our own judgment too, and never a deadline. Take longer whenever you like.', source: null },
    ...(age ? [{ id: 'age', value: age.title, title: 'and what was found', why: age.because, source: age.source }] : []),
  ];
}

/** The next workouts, from a given day. The first is never today, so nothing feels overdue. */
export function upcoming(a: Answers, today: Date, count = 3): { date: Date; day: Day; label: string }[] {
  const out: { date: Date; day: Day; label: string }[] = [];
  for (let i = 1; out.length < count && i < 60 && a.days.length; i += 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const day = ((date.getDay() + 6) % 7) as Day;
    if (a.days.includes(day)) out.push({ date, day, label: `${DAY_NAMES[day]}, ${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}` });
  }
  return out;
}

/** "In your plan", written from this person's own answers wherever an answer decides it. */
export function inYourPlan(id: SourceId, a: Answers): string {
  const n = a.days.length, total = weekMinutes(a), named = a.care.filter((x) => x === 'knees' || x === 'hips').map(careLabel);
  switch (id) {
    case 'who': return n === 0 ? sourceOf(id).choice : n === 1 ? `You chose ${fullDays(a.days)}. That is below the guideline and it still counts. The workout covers legs, hips, chest and back.` : `You chose ${fullDays(a.days)}. Every workout covers legs, hips, chest and back.`;
    case 'momma': return n === 0 ? sourceOf(id).choice : `Your week comes to ${total} minutes. ${total < 30 ? 'That is a little under this range, and still worth doing.' : total <= 60 ? 'That sits inside this range.' : 'That is already past this range, so there is no need to add more.'}`;
    case 'arem': return n === 1 ? `You chose ${fullDays(a.days)}, so the plan is written for one good workout.` : sourceOf(id).choice;
    case 'steele': return `You begin with ${setCount(a) === 2 ? 'two sets' : 'three sets'} of each movement. ${setCount(a) === 2 ? 'There is no need to start with more.' : 'On a busy day, one is still worth doing.'}`;
    case 'snacks': return a.snacks ? 'You added five-minute walks or stairs on your other days. You can take them or leave them.' : sourceOf(id).choice;
    case 'arthritis': return named.length ? `You asked us to be careful with your ${named.join(' and ')}, so we changed the movements that load them most and kept you moving.` : 'If a knee or hip needs care, tell us, and we change the movement and keep you moving.';
    case 'riebe': return holdFirst(a) ? 'One of your answers means your first workout waits until a doctor has said you can start.' : a.symptoms === null || a.condition === null ? 'You have not answered both safety questions. You can do that before your first workout.' : 'You answered no to both safety questions. Your plan still starts gently.';
    case 'elgaddal': return a.start === 'regular' ? 'You already train most weeks, so your plan starts from there.' : sourceOf(id).choice;
    case 'refalo': return `Every set${a.goal === 'muscle' ? ', even when building muscle,' : ''} ends with one or two good reps still in you.`;
    case 'currier': return a.goal === 'steady' ? 'You want to be steady on your feet, so balance practice comes first.' : sourceOf(id).choice;
    default: return sourceOf(id).choice;
  }
}
