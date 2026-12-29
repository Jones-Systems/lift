// ON19: answers in, two plans out. `FIXED_PLAN` never reads an answer. `buildPlan` reads all of them. Pure and local:
// nothing is saved or sent.
import type { FactId } from './facts';
import { FIGURE_MOVES, type FigureMoveId } from './body';

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export const DAYS: readonly { id: DayKey; short: string; mid: string; name: string }[] = [
  { id: 'mon', short: 'M', mid: 'Mon', name: 'Monday' }, { id: 'tue', short: 'T', mid: 'Tue', name: 'Tuesday' },
  { id: 'wed', short: 'W', mid: 'Wed', name: 'Wednesday' }, { id: 'thu', short: 'T', mid: 'Thu', name: 'Thursday' },
  { id: 'fri', short: 'F', mid: 'Fri', name: 'Friday' }, { id: 'sat', short: 'S', mid: 'Sat', name: 'Saturday' },
  { id: 'sun', short: 'S', mid: 'Sun', name: 'Sunday' },
];

export type BeforeId = 'missed' | 'hard' | 'hurt' | 'long' | 'dull' | 'why' | 'first';
export type GoalId = 'stairs' | 'carry' | 'steady' | 'stronger' | 'freely';
export type AgeId = '35' | '50' | '65';
export type StartId = 'new' | 'returning' | 'regular';
export type Minutes = 20 | 30 | 45 | 60;
export type PlaceId = 'home' | 'gym';
export type GearId = 'dumbbells' | 'bands' | 'none';
export type CareId = 'knees' | 'back' | 'shoulders' | 'wrists' | 'hips' | 'balance';
export type Worsening = 'no' | 'yes' | 'unsure';

export type Answers = Readonly<{
  before: BeforeId | null; goals: readonly GoalId[]; age: AgeId | null; start: StartId | null;
  days: readonly DayKey[]; minutes: Minutes | null; place: PlaceId | null; gear: readonly GearId[];
  care: readonly CareId[]; /** 'none' is "nothing to add", 'skipped' is "rather not say". */ careState: 'open' | 'none' | 'skipped'; worsening: Worsening | null;
  agreed: boolean;
}>;
export const EMPTY: Answers = {
  before: null, goals: [], age: null, start: null, days: [], minutes: null, place: null, gear: [], care: [], careState: 'open', worsening: null, agreed: false,
};
/** What a reviewer sees when a later screen is opened directly. */
export const SAMPLE: Answers = {
  before: 'missed', goals: ['stairs'], age: '50', start: 'returning', days: ['tue', 'sat'], minutes: 30, place: 'home', gear: ['dumbbells'],
  care: ['knees'], careState: 'open', worsening: 'no', agreed: false,
};

/* ---------------- screens ---------------- */

export const SCREENS = ['welcome', 'before', 'want', 'expect', 'start', 'week', 'proof', 'place', 'care', 'look', 'honest', 'plan'] as const;
export type ScreenId = (typeof SCREENS)[number];
export const isScreen = (id: unknown): id is ScreenId => typeof id === 'string' && (SCREENS as readonly string[]).includes(id);

/** Whether Continue is open, and what is missing in plain words. */
export function ready(screen: ScreenId, a: Answers): string | null {
  switch (screen) {
    case 'before': return a.before ? null : 'Choose the closest one';
    case 'want': return a.goals.length ? null : 'Choose one or two';
    case 'start': return a.start ? null : 'Choose where you are now';
    case 'week': return !a.days.length ? 'Choose at least one day' : a.minutes ? null : 'Choose how long';
    case 'place': return !a.place ? 'Choose where you’ll train' : a.place === 'home' && !a.gear.length ? 'Choose what you have' : null;
    case 'care': return a.careState === 'open' && !a.care.length ? 'Choose any, or “Nothing to add”' : a.care.length && !a.worsening ? 'Answer the question above' : null;
    case 'honest': return a.agreed ? null : 'Please tick the box at the end';
    default: return null;
  }
}

/* ---------------- questions ---------------- */

type Side = { fixed: string; form: string; why: string; fact: FactId };
export const BEFORE: readonly ({ id: BeforeId; label: string } & Side)[] = [
  { id: 'missed', label: 'I missed a week or two', fixed: 'Week 4 follows week 3, whether you were there or not.', form: 'The missed workouts move forward. Your first one back is a little lighter.',
    why: 'Strength lost in a break tends to come back quickly.', fact: 'break' },
  { id: 'hard', label: 'Too hard, too soon', fixed: 'Everyone starts with 3 sets of 10 at the printed weight.', form: 'You start lighter than you could manage. After each set you say how it felt, and Form suggests the next.',
    why: 'Sets can stop before your limit and still do their job.', fact: 'notToFailure' },
  { id: 'hurt', label: 'Something hurt', fixed: 'A printed plan can’t ask, so the same squat is there either way.', form: 'Form asks what to be careful with first, then changes the movements that load it. New or severe pain waits for a clinician.',
    why: 'Being a little sore for a day or two is ordinary. Sharp pain is a reason to stop.', fact: 'harm' },
  { id: 'long', label: 'It took too long', fixed: '45 minutes. Leave early and the last exercises never happen.', form: 'The workout fits the time you have, most important first.',
    why: 'One short session a week has been enough to build strength.', fact: 'firstYear' },
  { id: 'dull', label: 'It got dull', fixed: 'The same six exercises until week 12.', form: 'Swap any exercise for another that trains the same muscles. Keep the ones you like.',
    why: 'So liking it counts.', fact: 'enjoyment' },
  { id: 'why', label: 'I never knew why I was doing it', fixed: 'It tells you what to do.', form: 'Every part of your plan carries its reason, and the study behind it is one tap away.',
    why: 'Tap the study here to read it yourself.', fact: 'overview' },
  { id: 'first', label: 'Nothing yet, this is my first', fixed: 'It assumes you know the movements.', form: 'You see how each movement is done before you start it, and the first session stays short and light.',
    why: 'Starting small still counts.', fact: 'someCounts' },
];

export type PatternId = 'legs' | 'hips' | 'push' | 'pull' | 'calves' | 'shoulders' | 'step';
export const GOALS: readonly { id: GoalId; label: string; /** What goes first, and what goes next when there is room. */ lead: PatternId; second: PatternId; part: string; life: string; when: string; /** What it may feel like along the way, in an ordinary day. */ notice: { weeks: string; months: string; year: string }; fact: FactId }[] = [
  { id: 'stairs', label: 'Stairs, getting up', lead: 'legs', second: 'step', part: 'legs', life: 'Up from a low sofa without using your hands. Stairs with the groceries in one go.', when: 'The movement gets familiar first. Stairs may take longer.', fact: 'overview',
    notice: { weeks: 'Sitting down feels controlled, not a drop.', months: 'You may catch yourself standing up without reaching for the armrest.', year: 'Stairs with bags may feel more ordinary.' } },
  { id: 'carry', label: 'Carrying, lifting', lead: 'pull', second: 'hips', part: 'back and grip', life: 'Both bags in one trip. The suitcase into the overhead rack. A grandchild, when asked.', when: 'The first weeks teach the lift. Grip and back build over months.', fact: 'overview',
    notice: { weeks: 'You know how to set your back before a lift.', months: 'The heavy bag may stop being the one you leave for later.', year: 'You may lift the suitcase without looking for help.' } },
  { id: 'steady', label: 'Feeling steady', lead: 'step', second: 'calves', part: 'single-leg work', life: 'Putting on a sock standing up. A curb in the dark without thinking about it.', when: 'It’s practice, so little and often helps. People differ a lot in how fast.', fact: 'overview',
    notice: { weeks: 'Less wobble at the counter, some days.', months: 'You may notice you’re putting shoes on standing up.', year: 'Uneven ground may take less thought.' } },
  { id: 'stronger', label: 'Getting stronger', lead: 'hips', second: 'legs', part: 'hips and back', life: 'Moving the furniture yourself. Lifting the garden bags out of the car. Having some in reserve.', when: 'Studies measure this over months, and people differ a lot.', fact: 'over50',
    notice: { weeks: 'The same weight feels tidier.', months: 'The weight has probably gone up a step or two.', year: 'Some things you planned around, you may just do.' } },
  { id: 'freely', label: 'Moving freely', lead: 'hips', second: 'shoulders', part: 'hips', life: 'Reaching the top shelf. Tying a shoe without sitting down. Looking over your shoulder in the car.', when: 'It takes weeks of training through a full range, not one long stretch.', fact: 'range',
    notice: { weeks: 'Movements start to feel longer and smoother.', months: 'Shoes and socks may take less planning.', year: 'The top shelf may be an easier reach.' } },
];

export const STARTS: readonly { id: StartId; label: string; detail: string }[] = [
  { id: 'new', label: 'New to it', detail: 'Or it was a long time ago' },
  { id: 'returning', label: 'On and off', detail: 'I know a few movements' },
  { id: 'regular', label: 'Most weeks', detail: 'I already lift' },
];
export const AGES: readonly { id: AgeId; label: string; fact: FactId }[] = [
  { id: '35', label: '35 to 49', fact: 'firstYear' }, { id: '50', label: '50 to 64', fact: 'over50' }, { id: '65', label: '65 or over', fact: 'over65' },
];
export const MINUTES: readonly Minutes[] = [20, 30, 45, 60];
export const GEAR: readonly { id: GearId; label: string }[] = [{ id: 'dumbbells', label: 'Dumbbells' }, { id: 'bands', label: 'Bands' }, { id: 'none', label: 'Neither' }];
export const CARE: readonly { id: CareId; label: string; noun: string }[] = [
  { id: 'knees', label: 'Knees', noun: 'knees' }, { id: 'back', label: 'Lower back', noun: 'lower back' }, { id: 'shoulders', label: 'Shoulders', noun: 'shoulders' },
  { id: 'wrists', label: 'Wrists', noun: 'wrists' }, { id: 'hips', label: 'Hips', noun: 'hips' }, { id: 'balance', label: 'Balance', noun: 'balance' },
];

/* ---------------- the ordinary fixed plan ---------------- */

export type FixedItem = Readonly<{ pattern: PatternId; name: string; needs: string }>;
/** A typical example written for this comparison. It is no company's plan. */
export const FIXED_PLAN = {
  days: ['mon', 'wed', 'fri'] as readonly DayKey[], minutes: 45, sets: 3, reps: 10, weeks: 12, perItem: 7,
  items: [
    { pattern: 'legs', name: 'Barbell squat', needs: 'a rack' },
    { pattern: 'push', name: 'Bench press', needs: 'a bench' },
    { pattern: 'pull', name: 'Barbell row', needs: 'a barbell' },
    { pattern: 'hips', name: 'Deadlift', needs: 'a barbell' },
    { pattern: 'shoulders', name: 'Overhead press', needs: 'a barbell' },
    { pattern: 'step', name: 'Lunge', needs: '' },
  ] as readonly FixedItem[],
} as const;

/* ---------------- Form's plan ---------------- */

export type Variant = Readonly<{
  id: string; name: string; /** What it trains, in everyday words. */ trains: string; tool: string; figure: string | null;
  /** Starting weight in pounds per hand or on the bar. 0 is bodyweight, null is a band. */ load: number | null; cues: readonly string[];
}>;
const v = (id: string, name: string, trains: string, tool: string, figure: string | null, load: number | null, cues: string[]): Variant => ({ id, name, trains, tool, figure, load, cues });

export const VARIANTS = {
  'back-squat': v('back-squat', 'Barbell squat', 'Thighs and glutes', 'barbell', 'back-squat', 45, ['Bend your knees and sit straight down', 'Knees travel in line with your toes', 'Whole foot stays flat']),
  'goblet-squat': v('goblet-squat', 'Goblet squat', 'Thighs and glutes', 'one dumbbell', 'goblet-squat', 10, ['Hold the weight close to your chest', 'Bend your knees and sit straight down', 'Stand up tall']),
  'chair-squat': v('chair-squat', 'Chair squat', 'Thighs and glutes', 'a sturdy chair', 'chair-squat', 0, ['Touch the seat, don’t drop onto it', 'Lean forward a little as you stand', 'Use a hand if you need one']),
  deadlift: v('deadlift', 'Deadlift', 'Hips, thighs and back', 'barbell', 'deadlift', 65, ['Push the floor away', 'Keep the bar close to your legs', 'Stand tall, no lean back']),
  'romanian-deadlift': v('romanian-deadlift', 'Romanian deadlift', 'Back of the thighs and hips', 'barbell', 'romanian-deadlift', 45, ['Send your hips back', 'The bar stays close to your thighs', 'Your back keeps one shape']),
  'dumbbell-deadlift': v('dumbbell-deadlift', 'Dumbbell deadlift', 'Back of the thighs and hips', 'two dumbbells', 'dumbbell-deadlift', 10, ['Send your hips back', 'Weights stay close to your legs', 'Your back keeps one shape']),
  'hip-hinge': v('hip-hinge', 'Hip hinge', 'Back of the thighs and hips', 'bodyweight', 'hip-hinge', 0, ['Send your hips back', 'Soft knees, long back', 'Stop where the backs of your legs feel it']),
  'bench-press': v('bench-press', 'Bench press', 'Chest and back of the arms', 'barbell', 'bench-press', 45, ['Lower with control', 'Feet flat on the floor', 'Forearms stay upright']),
  'push-up': v('push-up', 'Push-up', 'Chest and back of the arms', 'bodyweight', 'push-up', 0, ['One long line from head to heels', 'Elbows angle back', 'Lower slowly']),
  'counter-push-up': v('counter-push-up', 'Incline push-up', 'Chest and back of the arms', 'a kitchen counter', 'counter-push-up', 0, ['Hands on a solid edge', 'Body in one long line', 'A higher surface makes it easier']),
  'bent-over-row': v('bent-over-row', 'Barbell row', 'Upper back and arms', 'barbell', 'bent-over-row', 45, ['Pull toward your belly', 'Elbows close to your ribs', 'Trunk stays still']),
  'dumbbell-row': v('dumbbell-row', 'Dumbbell row', 'Upper back and arms', 'two dumbbells', 'dumbbell-row', 10, ['Pull toward your belt', 'Elbows close to your ribs', 'Trunk stays still']),
  'supported-row': v('supported-row', 'Supported row', 'Upper back and arms', 'a dumbbell and a chair', 'supported-row', 10, ['One hand on the chair takes the weight off your back', 'Pull toward your hip', 'Lower slowly']),
  'band-row': v('band-row', 'Band row', 'Upper back and arms', 'a band', 'band-row', null, ['Anchor the band at chest height', 'Pull your elbows back', 'Let it return slowly']),
  'towel-row': v('towel-row', 'Doorway row', 'Upper back and arms', 'a towel and a solid door', 'towel-row', 0, ['Loop the towel round both handles', 'Lean back a little, then pull', 'Step closer to make it easier']),
  'calf-raise': v('calf-raise', 'Calf raise', 'Calves and ankles', 'two dumbbells', 'calf-raise', 10, ['Rise, pause, lower', 'Press through the big toe', 'Heels touch down each time']),
  'held-calf-raise': v('held-calf-raise', 'Calf raise, with support', 'Calves and ankles', 'a kitchen counter', 'held-calf-raise', 0, ['Fingertips on something solid', 'Rise, pause, lower', 'Heels touch down each time']),
  'overhead-press': v('overhead-press', 'Overhead press', 'Shoulders and arms', 'barbell', 'overhead-press', 45, ['Ribs down, legs still', 'Press straight up', 'Lower to your collarbone']),
  'lateral-raise': v('lateral-raise', 'Lateral raise', 'Shoulders', 'two dumbbells', 'lateral-raise', 5, ['Stop at shoulder height', 'Soft elbows', 'Lower slowly']),
  'band-press': v('band-press', 'Band press', 'Shoulders and arms', 'a band', 'band-press', null, ['Stand on the band', 'Press up without arching', 'Lower slowly']),
  'biceps-curl': v('biceps-curl', 'Biceps curl', 'Front of the arms and grip', 'two dumbbells', 'biceps-curl', 10, ['Elbows stay by your sides', 'Lower slower than you lift', 'Wrists straight']),
  'reverse-lunge': v('reverse-lunge', 'Reverse lunge', 'One leg at a time', 'two dumbbells', 'reverse-lunge', 5, ['Step back, then drop straight down', 'Front foot stays flat', 'Push the floor away to return']),
  'low-step': v('low-step', 'Low step-up', 'One leg at a time', 'the bottom stair', 'low-step', 0, ['A hand on a rail', 'Whole foot on the step', 'Come down slowly']),
  'one-leg-stand': v('one-leg-stand', 'One-leg stand, with support', 'Balance and hips', 'a kitchen counter', 'one-leg-stand', 0, ['Fingertips on something solid', 'Stand tall on one leg', 'Lift a finger at a time as it gets easier']),
} as const satisfies Record<string, Variant>;
export type VariantId = keyof typeof VARIANTS;
export const variant = (id: VariantId): Variant => VARIANTS[id];
/** The moving figure for exactly this movement, or null. Never a stand-in for another one. */
export const figureOf = (id: VariantId): FigureMoveId | null => FIGURE_MOVES.find((m) => m === variant(id).figure) ?? null;

/** Exercises that train the same muscles, for swapping. Order is from gentler to heavier. */
export const SWAPS: Record<PatternId, readonly VariantId[]> = {
  legs: ['chair-squat', 'goblet-squat', 'back-squat'], hips: ['hip-hinge', 'dumbbell-deadlift', 'romanian-deadlift', 'deadlift'],
  push: ['counter-push-up', 'push-up', 'bench-press'], pull: ['towel-row', 'band-row', 'supported-row', 'dumbbell-row', 'bent-over-row'],
  calves: ['held-calf-raise', 'calf-raise'], shoulders: ['band-press', 'lateral-raise', 'biceps-curl', 'overhead-press'], step: ['one-leg-stand', 'low-step', 'reverse-lunge'],
};
/** One or two words, for a list beside another list. */
export const PATTERN_SHORT: Record<PatternId, string> = { legs: 'Legs', hips: 'Hips', push: 'Push', pull: 'Pull', calves: 'Calves', shoulders: 'Shoulders', step: 'One leg' };
export const PATTERN_NAME: Record<PatternId, string> = { legs: 'Legs', hips: 'Hips', push: 'Push', pull: 'Pull', calves: 'Calves', shoulders: 'Shoulders and arms', step: 'One leg at a time' };

export type PlanSet = Readonly<{ reps: number; load: number | null }>;
export type PlanItem = Readonly<{ pattern: PatternId; variant: VariantId; sets: readonly PlanSet[]; minutes: number; /** Why it is here, from an answer. */ why: string; fact: FactId; /** The care answer that changed it. */ eased: CareId | null }>;
export type Plan = Readonly<{ name: string; items: readonly PlanItem[]; minutes: number; days: readonly DayKey[]; /** Parts of the body that did not fit. */ left: readonly PatternId[] }>;

const BASE_ORDER: readonly PatternId[] = ['legs', 'push', 'pull', 'hips', 'step', 'shoulders', 'calves'];
const COUNT: Record<Minutes, { items: number; sets: number }> = { 20: { items: 4, sets: 2 }, 30: { items: 6, sets: 2 }, 45: { items: 6, sets: 3 }, 60: { items: 7, sets: 3 } };
/** A set and the rest after it, about two minutes, and one minute to set up. */
export const minutesFor = (sets: number): number => sets * 2 + 1;

/** Which version of a movement fits the place, the equipment, the experience and what to be careful with. */
export type Pick = { id: VariantId; eased: CareId | null; /** Left out for now. */ out?: boolean };
/** New, severe or worsening pain, or not sure: whatever loads that area waits until a clinician has looked at it. */
export const onHold = (a: Answers): boolean => a.care.length > 0 && (a.worsening === 'yes' || a.worsening === 'unsure');
/** Which parts of a workout load an area. One table, used wherever something has to wait. */
export const LOADS: Record<CareId, readonly PatternId[]> = {
  knees: ['legs', 'step'], hips: ['legs', 'hips', 'step'], back: ['legs', 'hips', 'push', 'pull', 'shoulders', 'step'],
  shoulders: ['push', 'pull', 'shoulders'], wrists: ['push', 'pull', 'shoulders'], balance: ['step', 'calves', 'hips'],
};
/** Versions that still load a held area although their part of the workout may stay: anything carried, for one. */
export const HOLD_BLOCKS: Record<CareId, readonly VariantId[]> = {
  knees: ['goblet-squat', 'back-squat', 'dumbbell-deadlift', 'romanian-deadlift', 'deadlift', 'reverse-lunge'], hips: ['calf-raise', 'dumbbell-row', 'supported-row', 'bent-over-row'], balance: ['calf-raise', 'biceps-curl', 'lateral-raise', 'overhead-press', 'goblet-squat', 'back-squat'],
  back: ['push-up', 'bench-press', 'calf-raise', 'biceps-curl'], shoulders: ['goblet-squat', 'back-squat', 'dumbbell-deadlift', 'romanian-deadlift', 'deadlift', 'reverse-lunge', 'calf-raise', 'biceps-curl'],
  wrists: ['goblet-squat', 'back-squat', 'dumbbell-deadlift', 'romanian-deadlift', 'deadlift', 'reverse-lunge', 'calf-raise', 'biceps-curl', 'push-up'],
};
/** Whether this version has to wait for a clinician. */
export const blocked = (id: VariantId, a: Answers): boolean => onHold(a) && a.care.some((c) => HOLD_BLOCKS[c].includes(id));
/** Rather not say: Form starts as gently as it would for someone new. */
export const startOf = (a: Answers): StartId | null => (a.careState === 'skipped' ? 'new' : a.start);
export function pickVariant(pattern: PatternId, a: Answers): Pick {
  const waits = onHold(a) ? a.care.find((c) => LOADS[c].includes(pattern)) : undefined;
  // What stays in while something else waits is the lightest version there is, so nothing is carried past a sore area.
  const pick = choose(pattern, a), light = onHold(a) && blocked(pick.id, a) ? SWAPS[pattern].find((id) => !blocked(id, a)) : undefined;
  if (!waits && light) return { id: light, eased: null };
  return waits ? { ...pick, eased: waits, out: true } : pick;
}
function choose(pattern: PatternId, a: Answers): Pick {
  const start = startOf(a), gym = a.place === 'gym', bells = gym || a.gear.includes('dumbbells'), bands = a.gear.includes('bands'), bar = gym && start === 'regular';
  const eased = (id: VariantId, care: CareId) => ({ id, eased: care }), plain = (id: VariantId) => ({ id, eased: null });
  const has = (id: CareId) => a.care.includes(id);
  switch (pattern) {
    case 'legs':
      for (const care of ['knees', 'hips', 'back'] as const) if (has(care)) return eased('chair-squat', care);
      return plain(bar && !has('wrists') ? 'back-squat' : bells && start !== 'new' ? 'goblet-squat' : 'chair-squat');
    case 'hips':
      for (const care of ['back', 'hips'] as const) if (has(care)) return eased('hip-hinge', care);
      return plain(bar && !has('wrists') ? 'romanian-deadlift' : bells ? 'dumbbell-deadlift' : 'hip-hinge');
    case 'push':
      for (const care of ['shoulders', 'wrists'] as const) if (has(care)) return eased('counter-push-up', care);
      return plain(bar ? 'bench-press' : start === 'regular' ? 'push-up' : 'counter-push-up');
    case 'pull':
      if (has('back')) return eased(bells ? 'supported-row' : bands ? 'band-row' : 'towel-row', 'back');
      if (has('wrists') && bells) return eased('dumbbell-row', 'wrists');
      return plain(bar ? 'bent-over-row' : bells ? 'dumbbell-row' : bands ? 'band-row' : 'towel-row');
    case 'step':
      if (has('balance')) return eased('one-leg-stand', 'balance');
      for (const care of ['knees', 'hips', 'back'] as const) if (has(care)) return eased('low-step', care);
      return plain(bells && start !== 'new' ? 'reverse-lunge' : 'low-step');
    case 'shoulders':
      if (has('shoulders')) return bells ? eased('biceps-curl', 'shoulders') : { ...eased('band-press', 'shoulders'), out: true };
      for (const care of ['back', 'wrists'] as const) if (has(care) && bells) return eased('lateral-raise', care);
      return plain(bar ? 'overhead-press' : bells ? 'lateral-raise' : 'band-press');
    default:
      if (has('balance')) return eased('held-calf-raise', 'balance');
      return plain(bells ? 'calf-raise' : 'held-calf-raise');
  }
}
/** What a movement needs, in the place where it happens. */
const GYM_TOOL: Partial<Record<VariantId, string>> = { 'counter-push-up': 'a bar set high', 'low-step': 'a low step', 'chair-squat': 'a bench or box', 'held-calf-raise': 'a rack or rail to hold', 'one-leg-stand': 'a rack or rail to hold' };
export const toolOf = (id: VariantId, place: PlaceId | null): string => (place === 'gym' && GYM_TOOL[id]) || variant(id).tool;
/** A band press needs a band. Without one, that part waits and the next takes its place. */
export const usable = (pattern: PatternId, a: Answers): boolean => { const { id, out } = pickVariant(pattern, a); return !out && !(id === 'band-press' && !a.gear.includes('bands')); };

/** The order of the workout: what you came for goes first, while you are fresh. A short workout only has room for the lead. */
export function orderFor(goals: readonly GoalId[], short = false): PatternId[] {
  const mine = goals.map((g) => GOALS.find((x) => x.id === g)!), lead = [...new Set([...mine.map((g) => g.lead), ...(short ? [] : mine.map((g) => g.second))])];
  return [...lead, ...BASE_ORDER.filter((p) => !lead.includes(p))];
}

const EASED: Record<CareId, string> = {
  knees: 'Chosen for your knees: you decide how deep to go.', back: 'Chosen for your lower back: learn the movement before adding weight.', shoulders: 'Chosen for your shoulders: they stay below the load.',
  wrists: 'Chosen for your wrists: a raised edge lets them stay straighter.', hips: 'Chosen for your hips: the seat sets a comfortable depth.', balance: 'Chosen for your balance: a hand stays on something solid.',
};
const NOTE: Partial<Record<VariantId, string>> = {
  'chair-squat': 'The seat sets the depth, and you choose the seat.', 'low-step': 'One low step, with a hand on a rail.', 'hip-hinge': 'No weight until the movement is easy.', 'counter-push-up': 'The raised edge takes part of your weight.',
  'band-row': 'You stand tall, so your back isn’t bent under load.', 'towel-row': 'Your feet and the towel share your weight.', 'supported-row': 'A hand on the chair takes the load off your back.', 'biceps-curl': 'Your arms work while your shoulders rest.', 'held-calf-raise': 'Fingertips stay on something solid.', 'lateral-raise': 'Light weights at your sides, nothing pressed overhead.', 'dumbbell-row': 'A dumbbell lets your wrist stay straight.', 'band-press': 'A light band, stopping where it feels fine.', 'one-leg-stand': 'Practiced with something solid in reach.',
};
/** What makes this version gentler, in one line. */
export const gentler = (id: VariantId, care: CareId): string => (care === 'wrists' && id === 'counter-push-up' ? 'Hold the edge, so your wrists stay straighter.' : NOTE[id] ?? EASED[care]);

/** Reps and starting loads. Light on purpose, and the first set is the lightest: it tells the rest. */
export function setsFor(id: VariantId, count: number, start: StartId | null): PlanSet[] {
  const { load: base, tool } = variant(id), reps = id === 'one-leg-stand' ? 20 : 10;
  if (!base) return Array.from({ length: count }, () => ({ reps, load: base }));
  // A bar starts empty, or with the smallest plates when it has to leave the floor. Only the legs and hips add to it in the first workout.
  if (tool === 'barbell') { const more = id === 'back-squat' || id === 'romanian-deadlift' ? 10 : 0; return Array.from({ length: count }, (_, i) => ({ reps, load: base + (i ? more : 0) })); }
  const top = Math.max(base, Math.round((base * (start === 'regular' ? 2 : start === 'returning' ? 1.5 : 1)) / 5) * 5);
  return Array.from({ length: count }, (_, i) => ({ reps, load: i === 0 && count > 1 ? Math.max(5, top - 5) : top }));
}

export function buildPlan(a: Answers): Plan {
  const minutes = a.minutes ?? 30, shape = COUNT[minutes], order = orderFor(a.goals, shape.items < 5);
  const fit = order.filter((p) => usable(p, a));
  const goal = a.goals.length ? GOALS.find((g) => g.id === a.goals[0])! : null;
  const items = fit.slice(0, shape.items).map((pattern, i): PlanItem => {
    const { id, eased } = pickVariant(pattern, a), mine = a.goals.map((g) => GOALS.find((x) => x.id === g)!).find((g) => g.lead === pattern || g.second === pattern);
    const why = eased ? `Chosen for your ${CARE.find((c) => c.id === eased)!.noun}. ${gentler(id, eased)}` : mine ? `${i === 0 ? 'First' : i < 3 ? 'Early on' : 'Here'}, because you chose “${mine.label.toLowerCase()}”.`
      : a.place === 'home' && a.gear.includes('none') ? 'Here so the whole body gets its turn, without equipment.' : 'Here so the whole body gets its turn each time.';
    return { pattern, variant: id, sets: setsFor(id, shape.sets, startOf(a)), minutes: minutesFor(shape.sets), why, fact: eased ? (eased === 'knees' || eased === 'hips' ? 'joints' : 'harm') : mine ? mine.fact : 'twoDays', eased };
  });
  // A short workout that leaves parts of the body for another day doesn’t call itself the whole body.
  const most = fit.length - items.length < 2, leads = goal && items[0]?.pattern === goal.lead, name = most ? (leads ? `Whole body, ${goal.part} first` : 'Whole body') : leads ? `Short, ${goal.part} first` : 'A short workout';
  return { name, items, minutes: items.reduce((n, i) => n + i.minutes, 0), days: a.days.length ? a.days : ['tue', 'sat'], left: fit.slice(shape.items) };
}

export const doseOf = (item: PlanItem): string => `${item.sets.length} × ${item.sets[0].reps}${item.variant === 'one-leg-stand' ? ' sec' : ''}`;
export const loadOf = (set: PlanSet): string => (set.load === null ? 'band' : set.load === 0 ? 'bodyweight' : `${set.load} lb`);

/* ---------------- a missed week ---------------- */

export type WeekRow = Readonly<{ /** Which printed week this row trains, or null while away. */ step: number | null; load: number; note: string }>;
export const WEEKS = 5;
const PRINTED = [20, 25, 30, 35, 40, 45];
/** The printed page: the load goes up every week, whether or not anyone was there. */
export function fixedWeeks(missed: number | null): WeekRow[] {
  return Array.from({ length: WEEKS }, (_, i) => ({ step: i, load: PRINTED[i], note: i === missed ? 'missed' : '' }));
}
/** Form: the missed week moves on, and the first one back is a step lighter. */
export function formWeeks(missed: number | null): WeekRow[] {
  return Array.from({ length: WEEKS }, (_, i) => {
    if (missed === null || i < missed) return { step: i, load: PRINTED[i], note: '' };
    if (i === missed) return { step: null, load: 0, note: 'away' };
    const step = i - 1; return { step, load: i === missed + 1 ? Math.max(PRINTED[0], PRINTED[step] - 5) : PRINTED[step], note: i === missed + 1 && step > 0 ? 'eased back in' : '' };
  });
}

/* ---------------- how a set felt ---------------- */

export type Feel = 'easy' | 'right' | 'hard';
export const FEELS: readonly { id: Feel; label: string }[] = [{ id: 'easy', label: 'Easy' }, { id: 'right', label: 'About right' }, { id: 'hard', label: 'Hard' }];
export const startLoad = (s: StartId | null): number => (s === 'regular' ? 20 : s === 'returning' ? 15 : 10);
export function nextSet(load: number, feel: Feel | null): PlanSet & { say: string } {
  if (feel === 'easy') return { reps: 10, load: load + 5, say: 'A step up, if you agree.' };
  if (feel === 'hard') return { reps: 8, load: Math.max(5, load - 5), say: 'Lighter and shorter. Nothing to make up.' };
  if (feel === 'right') return { reps: 10, load, say: 'The same again. This weight suits you today.' };
  return { reps: 10, load, say: 'Waits for your answer.' };
}

/* ---------------- time ---------------- */

/** What gets done when a workout stops at `minutes`. An exercise counts once its last set is over. */
export function doneBy(items: readonly { minutes: number }[], minutes: number): number {
  let clock = 0, n = 0;
  for (const item of items) { clock += item.minutes; if (clock <= minutes + 0.01) n += 1; else break; }
  return n;
}

export function daysPhrase(days: readonly DayKey[], form: 'mid' | 'name' = 'mid'): string {
  const names = DAYS.filter((d) => days.includes(d.id)).map((d) => d[form]);
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
export const toggle = <T,>(list: readonly T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
export function toggleGear(list: readonly GearId[], item: GearId): GearId[] {
  if (item === 'none') return list.includes('none') ? [] : ['none'];
  return toggle(list.filter((x) => x !== 'none'), item);
}
/** At most two goals: a third choice replaces the older one. */
export const toggleGoal = (list: readonly GoalId[], item: GoalId): GoalId[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item].slice(-2));
