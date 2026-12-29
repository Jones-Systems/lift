// The answers, the order of the screens and the plan they produce. Pure rules: nothing is saved or sent.
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Day = (typeof DAYS)[number];
export const DAY_NAME: Record<Day, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

export type Goal = 'everyday' | 'joints' | 'family' | 'independent' | 'muscle' | 'comeback';
export type Start = 'new' | 'returning' | 'regular';
export type Minutes = 20 | 30 | 45 | 60;
export type Place = 'home' | 'gym' | 'both';
export type Kit = 'dumbbells' | 'bands' | 'chair' | 'barbell' | 'machines' | 'none';
export type Area = 'neck' | 'shoulders' | 'back' | 'wrists' | 'hips' | 'knees' | 'ankles' | 'balance';
export type Change = 'no' | 'yes' | 'unsure';
export type Health = 'none' | 'known' | 'symptoms' | 'private';
export type Age = '35' | '45' | '55' | '65' | 'private';
export type Unit = 'lb' | 'kg';
export type Reminder = 'none' | 'morning' | 'evening';

export type Answers = Readonly<{
  goals: readonly Goal[]; look: 'standard' | 'clear' | null; start: Start | null; days: readonly Day[]; minutes: Minutes | null;
  place: Place | null; kit: readonly Kit[]; /** `[]` with `areasSaid` true means nothing to work around. */ areas: readonly Area[]; areasSaid: boolean; areasPrivate: boolean;
  change: Change | null; health: Health | null; age: Age | null; /** Pounds. Null until given. */ weight: number | null; unit: Unit; reminder: Reminder; name: string;
  /** Slot to the movement the person chose in its place. */ swaps: Readonly<Record<string, string>>; /** "slot:set" to the repetitions chosen for that set. */ reps: Readonly<Record<string, number>>; /** "slot:set" to the weight chosen for that set, in the unit in use. */ loads: Readonly<Record<string, number>>;
  /** Movements the person left out. */ out: readonly SlotId[]; /** What a clinician has looked at since: an area, or the health question. */ cleared: readonly (Area | 'health')[];
}>;

export const EMPTY: Answers = {
  goals: [], look: null, start: null, days: [], minutes: null, place: null, kit: [], areas: [], areasSaid: false, areasPrivate: false,
  change: null, health: null, age: null, weight: null, unit: 'lb', reminder: 'none', name: '', swaps: {}, reps: {}, loads: {}, out: [], cleared: [],
};
/** What a later screen shows when it is opened directly. */
export const SAMPLE: Answers = {
  ...EMPTY, goals: ['everyday'], look: 'standard', start: 'returning', days: ['mon', 'thu'], minutes: 30, place: 'home', kit: ['dumbbells', 'chair'],
  areas: ['knees'], areasSaid: true, change: 'no', health: 'none', age: '55', weight: 165,
};

export const SCREENS = ['welcome', 'want', 'look', 'start', 'months', 'week', 'rules', 'place', 'careful', 'change', 'health', 'body', 'plan', 'first'] as const;
export type Screen = (typeof SCREENS)[number];
/** Screens that ask something, and so write a sentence. */
export const QUESTIONS = ['want', 'look', 'start', 'week', 'place', 'careful', 'change', 'health', 'body'] as const;
export type Question = (typeof QUESTIONS)[number];
export const isQuestion = (s: string): s is Question => (QUESTIONS as readonly string[]).includes(s);
export const PART: Record<Question, { n: number; name: string }> = {
  want: { n: 1, name: 'What it is for' }, look: { n: 2, name: 'How it reads' }, start: { n: 3, name: 'Where you start' }, week: { n: 4, name: 'Your week' },
  place: { n: 5, name: 'Where you train' }, careful: { n: 6, name: 'What needs care' }, change: { n: 6, name: 'What needs care' }, health: { n: 7, name: 'Your health' }, body: { n: 8, name: 'About you' },
};
export const PARTS = 8;

/** The follow-up about change is only asked when an area was named. */
export function screensFor(a: Answers): Screen[] { return SCREENS.filter((s) => s !== 'change' || a.areas.length > 0); }
export function nextScreen(s: Screen, a: Answers): Screen { const list = screensFor(a), i = list.indexOf(s); return list[Math.min(list.length - 1, i + 1)]; }
export function previousScreen(s: Screen, a: Answers): Screen { const list = screensFor(a), i = list.indexOf(s); return list[Math.max(0, i - 1)]; }

export function answered(q: Question, a: Answers): boolean {
  switch (q) {
    case 'want': return a.goals.length > 0;
    case 'look': return a.look !== null;
    case 'start': return a.start !== null;
    case 'week': return a.days.length > 0 && a.minutes !== null;
    case 'place': return a.place !== null && a.kit.length > 0;
    case 'careful': return a.areasSaid || a.areasPrivate;
    case 'change': return a.change !== null;
    case 'health': return a.health !== null;
    case 'body': return a.age !== null || (a.weight !== null && weightUsed(a));
  }
}

/* ---------------- changing answers ---------------- */
const flip = <T,>(list: readonly T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

/** One or two goals. A third takes the place of the second. */
export const pickGoal = (a: Answers, g: Goal): Partial<Answers> => ({ goals: a.goals.includes(g) ? a.goals.filter((x) => x !== g) : [...a.goals.slice(0, 1), g] });
export const pickDay = (a: Answers, d: Day): Partial<Answers> => { const next = flip(a.days, d); return { days: DAYS.filter((x) => next.includes(x)) }; };
export function pickKit(a: Answers, k: Kit): Partial<Answers> {
  const next = k === 'none' ? (a.kit.includes('none') ? [] : ['none' as Kit]) : flip(a.kit.filter((x) => x !== 'none'), k);
  return { kit: next, swaps: {} };
}
/** A place brings its usual equipment along, so most people only tap once. */
export function pickPlace(a: Answers, place: Place): Partial<Answers> {
  const kit: Kit[] = place === 'home' ? ['dumbbells', 'chair'] : place === 'gym' ? ['machines', 'dumbbells', 'barbell'] : ['dumbbells', 'chair', 'machines'];
  return a.place === place ? {} : { place, kit, swaps: {} };
}
export function pickArea(a: Answers, area: Area): Partial<Answers> {
  const areas = flip(a.areas, area); // A new area has not been asked about yet, so the question about change is open again.
  return { areas, areasSaid: areas.length > 0, areasPrivate: false, change: areas.length && !areas.some((x) => !a.areas.includes(x)) ? a.change : null, cleared: a.cleared.filter((x) => x !== area), swaps: {} };
}

/** A new answer about change or health has not been looked at by anyone yet, so an earlier "I've been checked" no longer counts. */
export const pickChange = (a: Answers, change: Change): Partial<Answers> => ({ change, cleared: a.cleared.filter((x) => x === 'health') });
export const pickHealth = (a: Answers, health: Health): Partial<Answers> => ({ health, cleared: a.cleared.filter((x) => x !== 'health') });
export const pickNoArea = (a: Answers): Partial<Answers> => ({ areas: [], areasSaid: true, areasPrivate: false, change: null, cleared: a.cleared.filter((x) => x === 'health'), swaps: {} });
/** An area was named, but not whether it is new or getting worse. Nothing starts until that is answered. */
export const changeOpen = (a: Answers): boolean => a.areas.length > 0 && a.change === null;
/** "I'd rather not say", for the three questions that allow it. */
export function rather(q: Question, a: Answers): Partial<Answers> {
  if (q === 'careful') return { ...pickNoArea(a), areasSaid: false, areasPrivate: true };
  return q === 'health' ? pickHealth(a, 'private') : { age: 'private', weight: null };
}
export const canSkip = (q: Question): boolean => q === 'careful' || q === 'health' || q === 'body';
export const isPrivate = (q: Question, a: Answers): boolean => (q === 'careful' ? a.areasPrivate : q === 'health' ? a.health === 'private' : a.age === 'private' && a.weight === null);

/** Puts back what one question decided, and leaves everything changed since as it is. */
export function restore(q: Question, now: Answers, was: Answers): Answers {
  switch (q) {
    case 'want': return { ...now, goals: was.goals };
    case 'look': return { ...now, look: was.look };
    case 'start': return { ...now, start: was.start };
    case 'week': return { ...now, days: was.days, minutes: was.minutes };
    case 'place': return { ...now, place: was.place, kit: was.kit, swaps: { ...was.swaps, ...now.swaps } };
    case 'careful': return { ...now, areas: was.areas, areasSaid: was.areasSaid, areasPrivate: was.areasPrivate, change: was.change, cleared: was.cleared, swaps: { ...was.swaps, ...now.swaps } };
    case 'change': return { ...now, change: was.change, cleared: was.cleared };
    case 'health': return { ...now, health: was.health, cleared: was.cleared };
    case 'body': return { ...now, age: was.age, weight: was.weight, unit: was.unit, loads: now.unit === was.unit ? now.loads : was.loads };
  }
}
/** The same for one movement: its swap, its sets, and whether it is left out. */
export function restoreMove(slot: SlotId, now: Answers, was: Answers): Answers {
  const mine = (k: string) => k === slot || k.startsWith(`${slot}:`);
  const mix = <T,>(n: Readonly<Record<string, T>>, w: Readonly<Record<string, T>>): Record<string, T> => Object.fromEntries([...Object.entries(n).filter(([k]) => !mine(k)), ...Object.entries(w).filter(([k]) => mine(k))]);
  return { ...now, swaps: mix(now.swaps, was.swaps), reps: mix(now.reps, was.reps), loads: now.unit === was.unit ? mix(now.loads, was.loads) : now.loads, out: [...now.out.filter((x) => x !== slot), ...was.out.filter((x) => x === slot)] };
}

/* ---------------- the first workout ---------------- */
export type SlotId = 'squat' | 'push' | 'pull' | 'hinge' | 'calf' | 'shoulder' | 'curl';
export type Move = Readonly<{
  id: string; name: string; slot: SlotId; /** The figure that shows exactly this movement, if there is one. */ figure?: string;
  /** What has to be to hand. Empty means bodyweight. */ needs: readonly Kit[]; load: 'heavy' | 'light' | 'body' | 'band' | 'machine';
  cues: readonly string[];
}>;

const m = (id: string, name: string, slot: SlotId, needs: Kit[], load: Move['load'], cues: string[], figure?: string): Move => ({ id, name, slot, needs, load, cues, figure });
export const MOVES: readonly Move[] = [
  m('dumbbell-squat', 'Dumbbell squat', 'squat', ['dumbbells'], 'heavy', ['Hold the dumbbells at your sides.', 'Sit down between your feet, as far as is comfortable.', 'Press the floor away to stand.'], 'dumbbell-squat'),
  m('chair-squat', 'Squat to a chair', 'squat', ['chair'], 'body', ['Stand in front of a sturdy chair.', 'Reach your hips back until you touch the seat.', 'Stand up without rocking forward.'], 'chair-squat'),
  m('bodyweight-squat', 'Bodyweight squat', 'squat', [], 'body', ['Feet a little wider than your hips.', 'Sit down as far as is comfortable.', 'Stand tall at the top.'], 'bodyweight-squat'),
  m('leg-press', 'Leg press', 'squat', ['machines'], 'machine', ['Feet flat and hip-width apart.', 'Lower until your knees are comfortably bent.', 'Press without locking your knees.']),
  m('back-squat', 'Back squat', 'squat', ['barbell'], 'heavy', ['Rest the bar on your upper back.', 'Sit between your feet.', 'Drive up evenly.'], 'back-squat'),
  m('counter-push-up', 'Push-up on a counter', 'push', [], 'body', ['Hands on a solid counter, wider than your shoulders.', 'Keep one long line from head to heels.', 'Lower your chest, then press away.']),
  m('floor-press', 'Dumbbell floor press', 'push', ['dumbbells'], 'heavy', ['Lie on the floor with your knees bent.', 'Lower until your upper arms touch the floor.', 'Press up, palms facing each other.'], 'floor-press'),
  m('push-up', 'Push-up', 'push', [], 'body', ['Hands under your shoulders.', 'Keep one long line from head to heels.', 'Lower with control, then press.'], 'push-up'),
  m('chest-press', 'Chest press machine', 'push', ['machines'], 'machine', ['Set the handles level with your chest.', 'Keep your back on the pad.', 'Press, then return slowly.']),
  m('bench-press', 'Bench press', 'push', ['barbell'], 'heavy', ['Feet flat on the floor.', 'Lower the bar with control.', 'Press up and slightly back.'], 'bench-press'),
  m('dumbbell-row', 'Dumbbell row', 'pull', ['dumbbells'], 'heavy', ['Hinge forward with a long back.', 'Pull your elbows toward your hips.', 'Lower slowly.'], 'dumbbell-row'),
  m('one-arm-row', 'One-arm row on a chair', 'pull', ['dumbbells', 'chair'], 'heavy', ['Rest one hand on the seat of a sturdy chair.', 'Pull the dumbbell toward your hip.', 'Lower slowly, then change sides.'], 'one-arm-row'),
  m('band-row', 'Band row', 'pull', ['bands'], 'band', ['Loop the band around something that cannot move.', 'Pull your elbows back past your ribs.', 'Let it return slowly.']),
  m('cable-row', 'Seated cable row', 'pull', ['machines'], 'machine', ['Sit tall with soft knees.', 'Pull the handle to your belly.', 'Reach forward without rounding.']),
  m('prone-lift', 'Face-down arm lift', 'pull', [], 'body', ['Lie face down, arms out to the sides.', 'Lift your hands a little off the floor.', 'Pause, then lower.']),
  m('dumbbell-rdl', 'Dumbbell Romanian deadlift', 'hinge', ['dumbbells'], 'heavy', ['Soft knees, dumbbells close to your legs.', 'Send your hips back until you feel your hamstrings.', 'Stand up by bringing your hips forward.'], 'dumbbell-rdl'),
  m('hip-hinge', 'Hip hinge', 'hinge', [], 'body', ['Hands on your hips, knees soft.', 'Send your hips back with a long back.', 'Squeeze to stand.']),
  m('bridge', 'Glute bridge', 'hinge', [], 'body', ['Lie on your back, knees bent.', 'Press through your heels to lift your hips.', 'Pause, then lower.'], 'bridge'),
  m('romanian-deadlift', 'Romanian deadlift', 'hinge', ['barbell'], 'heavy', ['Keep the bar close to your legs.', 'Send your hips back.', 'Stand tall without leaning back.'], 'romanian-deadlift'),
  m('calf-raise', 'Calf raise', 'calf', [], 'body', ['Stand tall, weight over the balls of your feet.', 'Rise, pause, then lower slowly.'], 'calf-raise'),
  m('wall-calf', 'Calf raise with a hand on the wall', 'calf', [], 'body', ['Rest one hand lightly on a wall.', 'Rise, pause, then lower slowly.']),
  m('lateral-raise', 'Lateral raise', 'shoulder', ['dumbbells'], 'light', ['A slight bend in your elbows.', 'Lift out to the sides and stop at shoulder height.', 'Lower slowly.'], 'lateral-raise'),
  m('wall-slide', 'Wall slide', 'shoulder', [], 'body', ['Back and forearms against a wall.', 'Slide your arms up as far as is comfortable.']),
  m('biceps-curl', 'Biceps curl', 'curl', ['dumbbells'], 'light', ['Elbows stay by your sides.', 'Lower more slowly than you lift.'], 'biceps-curl'),
  m('band-curl', 'Band curl', 'curl', ['bands'], 'band', ['Stand on the band.', 'Curl up, then lower slowly.']),
];
export const moveOf = (id: string): Move => MOVES.find((x) => x.id === id) ?? MOVES[0];

const JOB: Record<SlotId, string> = {
  squat: 'Trains sitting down and standing up.', push: 'Trains pushing: heavy doors, a stuck drawer, getting up from the floor.', pull: 'Trains pulling, and the upper back that holds you tall.',
  hinge: 'Trains picking things up from the floor.', calf: 'Trains the push of each step and stair.', shoulder: 'Trains lifting your arms to a shelf.', curl: 'Trains holding and carrying.',
};
/** The first goal decides what each workout opens with, and what is kept when time is short. */
const ORDER: Record<Goal, readonly SlotId[]> = {
  everyday: ['squat', 'pull', 'push', 'hinge', 'calf', 'shoulder', 'curl'], comeback: ['squat', 'push', 'pull', 'hinge', 'calf', 'shoulder', 'curl'],
  joints: ['hinge', 'squat', 'pull', 'push', 'calf', 'shoulder', 'curl'], family: ['hinge', 'squat', 'pull', 'push', 'curl', 'calf', 'shoulder'],
  independent: ['squat', 'calf', 'pull', 'push', 'hinge', 'shoulder', 'curl'], muscle: ['squat', 'push', 'pull', 'hinge', 'shoulder', 'curl', 'calf'],
};
const COUNT: Record<Minutes, number> = { 20: 4, 30: 5, 45: 6, 60: 7 };
/** Areas each slot loads. Pain that is new, severe or getting worse takes the movement out until it has been checked. */
const LOADS: Record<SlotId, readonly Area[]> = {
  squat: ['knees', 'hips', 'ankles', 'back'], push: ['shoulders', 'wrists', 'neck'], pull: ['shoulders', 'back', 'wrists', 'neck'], hinge: ['back', 'hips'],
  calf: ['ankles', 'knees'], shoulder: ['shoulders', 'neck'], curl: ['wrists'],
};
/** What single movements load beyond their slot. */
const ALSO: Readonly<Record<string, readonly Area[]>> = { 'dumbbell-row': ['hips'], 'one-arm-row': ['hips'], 'push-up': ['back'], 'counter-push-up': ['back'], 'back-squat': ['neck', 'shoulders'] };
const loadsArea = (slot: SlotId, move: Move, x: Area): boolean => LOADS[slot].includes(x) || (ALSO[move.id] ?? []).includes(x) || (x === 'wrists' && move.needs.some((k) => k === 'dumbbells' || k === 'barbell' || k === 'bands'));

/** An area that has changed and has not been checked yet. */
const waiting = (a: Answers, x: Area): boolean => (a.change === 'yes' || a.change === 'unsure') && a.areas.includes(x) && !a.cleared.includes(x);
/** Movements done on your feet with nothing to hold you. When balance itself has changed, these wait. */
const SEATED: readonly string[] = ['leg-press', 'chest-press', 'cable-row', 'floor-press', 'bench-press', 'bridge', 'prone-lift', 'push-up'];
const loads = (a: Answers, slot: SlotId, move: Move): boolean => a.areas.some((x) => waiting(a, x) && loadsArea(slot, move, x)) || (waiting(a, 'balance') && !SEATED.includes(move.id));

export type SetPlan = Readonly<{ reps: number; /** "10 lb each", "bodyweight". */ load: string; /** The number behind `load`, when there is one. */ weight: number | null }>;
export type PlanRow = Readonly<{ slot: SlotId; move: Move; sets: readonly SetPlan[]; why: string; held: boolean; /** Left out by the person. */ out: boolean; swapped: boolean }>;

const has = (a: Answers, needs: readonly Kit[]) => needs.every((k) => a.kit.includes(k));
/** Movements for one slot that fit the equipment, best first. */
export function choicesFor(a: Answers, slot: SlotId): Move[] {
  const all = MOVES.filter((x) => x.slot === slot && has(a, x.needs)).sort((x, y) => EFFORT[x.id] - EFFORT[y.id]), kind = all.filter((x) => !a.areas.some((area) => ROUGH[area]?.includes(x.id)));
  const fits = kind.length ? kind : all, best = preferred(a, slot);
  // A choice that would itself be on hold is not offered.
  return [...fits.filter((x) => x.id === best), ...fits.filter((x) => x.id !== best && !loads(a, slot, x))];
}
/** Easier movements for the same job, for when this one hurts. Never a harder one. */
export const gentler = (a: Answers, slot: SlotId, move: Move): Move[] => choicesFor(a, slot).filter((x) => EFFORT[x.id] < EFFORT[move.id] && !loads(a, slot, x)).sort((x, y) => EFFORT[x.id] - EFFORT[y.id]);
/** How demanding each movement is among those for the same job. Our own order. */
const EFFORT: Readonly<Record<string, number>> = {
  'chair-squat': 1, 'leg-press': 2, 'bodyweight-squat': 2, 'dumbbell-squat': 3, 'back-squat': 4, 'counter-push-up': 1, 'chest-press': 2, 'floor-press': 2, 'push-up': 3, 'bench-press': 4,
  'band-row': 1, 'prone-lift': 1, 'cable-row': 2, 'one-arm-row': 2, 'dumbbell-row': 3, bridge: 1, 'hip-hinge': 2, 'dumbbell-rdl': 3, 'romanian-deadlift': 4, 'wall-calf': 1, 'calf-raise': 2, 'wall-slide': 1, 'lateral-raise': 2, 'band-curl': 1, 'biceps-curl': 2,
};
/** Movements we do not offer while an area needs care, as long as another one fits. */
const ROUGH: Partial<Record<Area, readonly string[]>> = {
  knees: ['back-squat', 'dumbbell-squat'], balance: ['back-squat', 'dumbbell-squat', 'calf-raise'], ankles: ['calf-raise'], hips: ['back-squat', 'romanian-deadlift'], back: ['back-squat', 'dumbbell-row', 'dumbbell-rdl', 'romanian-deadlift'],
  shoulders: ['back-squat', 'push-up', 'bench-press', 'lateral-raise'], neck: ['back-squat', 'lateral-raise'], wrists: ['push-up', 'counter-push-up', 'bench-press'],
};
function preferred(a: Answers, slot: SlotId): string {
  const kit = (k: Kit) => a.kit.includes(k), care = (x: Area) => a.areas.includes(x), regular = a.start === 'regular';
  switch (slot) {
    case 'squat': return care('knees') || care('balance') ? (kit('chair') ? 'chair-squat' : kit('machines') ? 'leg-press' : 'bodyweight-squat') : regular && kit('barbell') && !care('neck') && !care('shoulders') && !care('back') ? 'back-squat' : kit('dumbbells') ? 'dumbbell-squat' : kit('machines') ? 'leg-press' : 'bodyweight-squat';
    case 'push': return care('wrists') || care('shoulders') ? (kit('dumbbells') ? 'floor-press' : kit('machines') ? 'chest-press' : 'counter-push-up') : regular ? (kit('barbell') ? 'bench-press' : 'push-up') : kit('machines') ? 'chest-press' : kit('dumbbells') ? 'floor-press' : 'counter-push-up';
    case 'pull': return kit('machines') ? 'cable-row' : kit('dumbbells') && !care('back') ? 'dumbbell-row' : kit('dumbbells') && kit('chair') ? 'one-arm-row' : kit('bands') ? 'band-row' : kit('dumbbells') ? 'dumbbell-row' : 'prone-lift';
    case 'hinge': return care('back') ? 'bridge' : regular && kit('barbell') ? 'romanian-deadlift' : kit('dumbbells') ? 'dumbbell-rdl' : 'bridge';
    case 'calf': return care('balance') || care('ankles') ? 'wall-calf' : 'calf-raise';
    case 'shoulder': return kit('dumbbells') && !care('shoulders') && !care('neck') ? 'lateral-raise' : 'wall-slide';
    case 'curl': return kit('dumbbells') ? 'biceps-curl' : 'band-curl';
  }
}

const step = (lb: number, by: number) => Math.max(by, Math.round(lb / by) * by);
export const weightText = (lb: number, unit: Unit) => (unit === 'lb' ? `${Math.round(lb)} lb` : `${Math.round(lb * 0.4536)} kg`);
/** A cautious first guess for one dumbbell, as a share of bodyweight. Form's own rule, corrected by the first set. */
export function firstDumbbell(a: Answers, load: 'heavy' | 'light' = 'heavy'): number | null {
  if (a.weight === null || a.start === 'regular') return null;
  const lb = a.weight * (load === 'light' ? 0.025 : a.start === 'returning' ? 0.075 : 0.055);
  if (a.unit === 'kg') return step(lb * 0.4536, load === 'light' ? 1 : 2);
  return step(lb, load === 'light' ? 2 : 5);
}
const dumbbell = (move: Move): boolean => move.needs.includes('dumbbells');
/** Whether a weight can be set for this movement at all. */
export const weighted = (move: Move): boolean => move.load === 'heavy' || move.load === 'light' || move.load === 'machine';
export const loadStep = (a: Answers, move: Move): number => (a.unit === 'kg' ? (move.load === 'light' ? 1 : 2) : move.load === 'light' ? 2 : 5);
const guess = (a: Answers, move: Move): number | null => (dumbbell(move) ? firstDumbbell(a, move.load === 'light' ? 'light' : 'heavy') : null);
/** Where the weight buttons begin when form has made no guess: an empty bar, or the lightest step. */
export const loadStart = (a: Answers, move: Move): number => (move.needs.includes('barbell') ? (a.unit === 'kg' ? 20 : 45) : loadStep(a, move) * 2);
function loadText(a: Answers, move: Move, weight: number | null): string {
  if (weight !== null) return `${weight} ${a.unit}${dumbbell(move) && move.id !== 'one-arm-row' ? ' each' : ''}`;
  if (move.load === 'body') return 'bodyweight';
  if (move.load === 'band') return 'light band';
  if (a.start === 'regular') return 'your usual weight';
  if (move.needs.includes('barbell')) return 'an empty bar';
  if (move.load === 'machine') return 'light setting';
  return 'light dumbbells';
}

/** Whether every movement in the plan is done without any weight. False until the equipment is known. */
export const noWeight = (a: Answers): boolean => a.kit.length > 0 && firstWorkout(a).every((r) => r.move.load === 'body');
export const setsPerMove = (a: Answers): number => (a.start === 'regular' ? 3 : a.minutes === 60 ? 3 : 2);

function weightFor(a: Answers, slot: SlotId, move: Move, i: number): Pick<SetPlan, 'load' | 'weight'> { const weight = weighted(move) ? a.loads[`${slot}:${i}`] ?? guess(a, move) : null; return { weight, load: loadText(a, move, weight) }; }

export function firstWorkout(a: Answers): PlanRow[] {
  const minutes = a.minutes ?? 30;
  return ORDER[a.goals[0] ?? 'everyday'].filter((slot) => choicesFor(a, slot).length > 0).slice(0, COUNT[minutes]).map((slot) => {
    const choices = choicesFor(a, slot), asked = a.swaps[slot], move = choices.find((x) => x.id === asked) ?? choices[0];
    const reps = move.load === 'body' || move.load === 'light' ? 10 : 8;
    const sets = Array.from({ length: setsPerMove(a) }, (_, i): SetPlan => ({ reps: a.reps[`${slot}:${i}`] ?? (i === 0 ? reps : reps - (a.start === 'regular' ? i : 0)), ...weightFor(a, slot, move, i) }));
    return { slot, move, sets, held: loads(a, slot, move), out: a.out.includes(slot), swapped: move.id !== choices[0].id, why: whyOf(a, slot, move) };
  });
}

function whyOf(a: Answers, slot: SlotId, move: Move): string {
  const care = (x: Area) => a.areas.includes(x), job = JOB[slot];
  if (slot === 'squat' && care('knees') && move.id === 'chair-squat') return `${job} The seat sets the depth, so your knees meet the same bend every time.`;
  if (slot === 'squat' && care('balance') && move.id === 'chair-squat') return `${job} The seat is there if you lose your balance.`;
  if (slot === 'hinge' && care('back') && move.id === 'bridge') return `${job} We begin on the floor, with your lower back supported.`;
  if (slot === 'push' && care('wrists') && move.id === 'floor-press') return `${job} Holding dumbbells keeps your wrists straight.`;
  if (slot === 'push' && care('shoulders') && move.id === 'floor-press') return `${job} The floor stops the movement before your shoulders have to.`;
  if (move.id === 'wall-calf') return `${job} The wall keeps you steady.`;
  return job;
}

export const heldCount = (rows: readonly PlanRow[]): number => rows.filter((r) => r.held).length;
/** Each step of the warm-up with its share of the minutes. Steps that load a held area are left out. */
export type WarmStep = Readonly<{ id: string; name: string; how: string; minutes: number }>;
export function warmUp(a: Answers): WarmStep[] {
  const all: readonly (WarmStep & { loads: readonly Area[] })[] = [
    { id: 'march', name: 'March on the spot', how: 'Easy pace, arms swinging. You should still be able to talk.', minutes: a.age === '65' || a.age === '55' ? 3 : 2, loads: ['knees', 'hips', 'ankles', 'balance'] },
    { id: 'arms', name: 'Shoulder rolls and arm circles', how: 'Slow and wide, both directions.', minutes: 1, loads: ['shoulders', 'neck'] },
    { id: 'sit', name: 'Half squats', how: 'Shallow at first, a little lower each time.', minutes: a.age === '65' || a.age === '55' ? 2 : 1, loads: ['knees', 'hips', 'ankles', 'back', 'balance'] },
    { id: 'hinge', name: 'Hip hinges', how: 'Hands on your hips, long back, no weight.', minutes: 1, loads: ['back', 'hips', 'balance'] },
    ...(a.age === '65' ? [{ id: 'balance', name: 'Stand on one leg', how: 'Beside a wall or counter, half a minute each side.', minutes: 1, loads: ['balance', 'ankles', 'knees', 'hips'] as const }] : []),
  ];
  const steps = all.filter((x) => !x.loads.some((area) => waiting(a, area))).map(({ loads: _, ...step }) => step);
  if (firstWorkout(a).every((r) => r.held)) return [];
  // When the steps that warm the whole body wait, the movements themselves are the warm-up.
  return steps.some((x) => x.id === 'march' || x.id === 'sit') ? steps : [...steps, { id: 'easy', name: 'One easy round', how: 'A few slow repetitions of each movement below, with no weight or the lightest setting.', minutes: 3 }];
}
export const warmUpMinutes = (a: Answers): number => warmUp(a).reduce((sum, x) => sum + x.minutes, 0);
/** The first movement whose dumbbells are guessed from bodyweight. */
export const firstBell = (a: Answers): PlanRow | null => (a.start === 'regular' ? null : firstWorkout(a).find((r) => dumbbell(r.move) && r.move.load !== 'body') ?? null);
/** How long the first workout takes: what was asked for, or less when movements wait or are left out. */
export function sessionMinutes(a: Answers): number {
  const rows = firstWorkout(a), going = rows.filter((r) => !r.held && !r.out), asked = a.minutes ?? 30;
  if (going.length === rows.length) return asked;
  const warm = warmUpMinutes(a), each = (asked - Math.min(warm, asked / 2)) / rows.length; return going.length ? Math.max(5, Math.round((warm + each * going.length) / 5) * 5) : 0;
}
export const minutesText = (n: number): string => `${n} ${n === 1 ? 'minute' : 'minutes'}`;
/** Weight only sets the first dumbbells, so it is only asked for when it will be used. */
export const weightUsed = (a: Answers): boolean => firstBell(a) !== null;
export const needsClinician = (a: Answers): boolean => healthWaits(a) || areasWaiting(a).length > 0;
/** Areas that changed and still have to be checked. */
export const areasWaiting = (a: Answers): Area[] => a.areas.filter((x) => waiting(a, x));
export const healthWaits = (a: Answers): boolean => (a.health === 'known' || a.health === 'symptoms') && !a.cleared.includes('health');

/** What an answer did to the workout, said in one line. */
export function movedText(was: Answers, now: Answers): string | null {
  const before = firstWorkout(was), after = firstWorkout(now), said: string[] = [];
  after.forEach((r) => {
    const old = before.find((x) => x.slot === r.slot);
    if (!old) said.push(`${r.move.name} comes in.`); else if (old.move.id !== r.move.id) said.push(`${old.move.name} becomes ${r.move.name.toLowerCase().replace('romanian', 'Romanian')}.`); else if (r.held && !old.held) said.push(`${r.move.name} waits until you’ve been checked.`); else if (old.held && !r.held) said.push(`${r.move.name} is back.`);
  });
  before.forEach((r) => { if (!after.some((x) => x.slot === r.slot)) said.push(`${r.move.name} goes.`); });
  const more = said.length - 3; return said.length ? `${said.slice(0, 3).join(' ')}${more > 0 ? ` And ${more} more.` : ''}` : null;
}

/** "2 sets of 8", or each number when they differ. */
export function doseText(sets: readonly SetPlan[]): string {
  const list = (all: readonly string[]) => (all.every((x) => x === all[0]) ? all[0] : all.join(', ').replace(/, ([^,]+)$/, ' and $1'));
  const loads = sets.map((x) => x.load), numbers = loads.every((x) => /^\d/.test(x)) && new Set(loads).size > 1;
  return `${sets.length} sets of ${list(sets.map((x) => `${x.reps}`))}, ${numbers ? `${list(sets.map((x) => `${x.weight}`))} ${loads[0].replace(/^\d+ /, '')}` : list(loads)}`;
}

/** The next three training days from today, with the first one never earlier than tomorrow. */
export function upcoming(a: Answers, now: Date, count = 3): { day: Day; date: Date }[] {
  if (!a.days.length) return [];
  const out: { day: Day; date: Date }[] = [];
  for (let i = 1; out.length < count && i < 30; i += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), day = DAYS[(date.getDay() + 6) % 7];
    if (a.days.includes(day)) out.push({ day, date });
  }
  return out;
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dateText = (d: Date): string => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
