// The moving body: the steps, the answers and the rules that turn them into a first plan. Pure data and functions,
// no React and no clock. Nothing here is sent anywhere, and the account is not part of this file.
import { DAY_KEYS, DAY_NAMES, type DayKey } from '../shared/controls/model';
import { AREAS, areasPhrase, KG_PER_LB, weightLabel, type InjuryArea } from '../onboarding/model';
import { REMINDERS, weekAdvice, weekRibbon } from '../onboarding-v4/model';
import type { MoveId } from './moves';

export { AREAS, REMINDERS };
export type { DayKey, InjuryArea, MoveId };

/* ---------------- steps ---------------- */

export const STEPS = [
  { id: 'welcome', label: 'Hello' },
  { id: 'look', label: 'Your look' },
  { id: 'goal', label: 'What you want' },
  { id: 'experience', label: 'Where you are' },
  { id: 'week', label: 'Your week' },
  { id: 'kit', label: 'Place and kit' },
  { id: 'care', label: 'Take care of' },
  { id: 'about', label: 'About you' },
  { id: 'plan', label: 'Your plan' },
  { id: 'try', label: 'Try one' },
  { id: 'ready', label: 'Ready' },
] as const;
export type StepId = (typeof STEPS)[number]['id'];
export const STEP_IDS: readonly StepId[] = STEPS.map((step) => step.id);

const COUNTED = STEPS.filter((step) => step.id !== 'welcome' && step.id !== 'ready');
export type Progress = { n: number; total: number; label: string };

/** "3 of 9" for the nine steps from look to try. Welcome and ready show no count. */
export function progress(step: StepId): Progress | null {
  const n = COUNTED.findIndex((item) => item.id === step) + 1;
  return n ? { n, total: COUNTED.length, label: `${n} of ${COUNTED.length}` } : null;
}

/* ---------------- answers ---------------- */

export type Look = 'standard' | 'easy';
export type Outfit = 'pine' | 'slate' | 'clay' | 'ochre';
export type Goal = 'everyday' | 'stronger' | 'muscle' | 'family' | 'steady' | 'joints';
export type Experience = 'new' | 'returning' | 'regular';
export type Minutes = 20 | 30 | 45;
export type Place = 'home' | 'gym' | 'away';
export type Kit = 'chair' | 'dumbbells' | 'bands' | 'barbell' | 'bench' | 'pullup';
export type Worsening = 'no' | 'yes' | 'unsure';
export type AgeBand = 'under40' | '40s' | '50s' | '60s' | '70plus';
export type Unit = 'kg' | 'lb';
export type When = 'today' | 'next';
export type Remind = 'morning' | 'evening' | 'none';

export type Care = Readonly<{
  areas: readonly InjuryArea[];
  /** "Nothing right now" was chosen, so empty areas are an answer rather than a gap. */
  none: boolean;
  skipped: boolean;
  /** null = not answered. Never treated as 'no'. */
  worsening: Worsening | null;
}>;

export type Answers = Readonly<{
  look: Look;
  outfit: Outfit;
  goal: Goal | null;
  experience: Experience | null;
  days: readonly DayKey[];
  minutes: Minutes;
  place: Place | null;
  /** Empty means no equipment. */
  kit: readonly Kit[];
  /** The kit last chosen at each place, so going back and forth between places loses nothing. */
  kitAt: Readonly<Partial<Record<Place, readonly Kit[]>>>;
  care: Care;
  ageBand: AgeBand | null;
  ageSkipped: boolean;
  unit: Unit;
  /** One dumbbell of the lightest pair they have. Asked only when the kit has dumbbells. */
  dumbbellKg: number | null;
  /** Exercises swapped by hand: what the plan suggested, and what they chose instead. */
  swaps: Readonly<Partial<Record<MoveId, MoveId>>>;
  start: Readonly<{ when: When | null; remind: Remind | null }>;
}>;
export type AnswerKey = keyof Answers;

export const INITIAL_ANSWERS: Answers = {
  look: 'standard', outfit: 'pine', goal: null, experience: null,
  days: ['mon', 'wed', 'fri'], minutes: 30,
  place: null, kit: [], kitAt: {},
  care: { areas: [], none: false, skipped: false, worsening: null },
  ageBand: null, ageSkipped: false, unit: 'kg', dumbbellKg: null,
  swaps: {}, start: { when: null, remind: null },
};

/* ---------------- choices ---------------- */

export const LOOKS: readonly { id: Look; title: string; detail: string }[] = [
  { id: 'standard', title: 'Standard', detail: 'Warm colours and lively moves.' },
  { id: 'easy', title: 'Easier to see', detail: 'Bigger words, stronger contrast, calmer moves.' },
];

export const OUTFITS: readonly { id: Outfit; label: string }[] = [
  { id: 'pine', label: 'Pine' }, { id: 'slate', label: 'Slate' }, { id: 'clay', label: 'Clay' }, { id: 'ochre', label: 'Ochre' },
];

export const GOALS: readonly { id: Goal; title: string; detail: string; move: MoveId }[] = [
  { id: 'everyday', title: 'Everyday strength', detail: 'Chairs, stairs, shopping, and getting up off the floor.', move: 'sit-to-stand' },
  { id: 'stronger', title: 'Get stronger', detail: 'Lift more, and feel sturdier doing it.', move: 'front-squat' },
  { id: 'muscle', title: 'Build muscle', detail: 'Look and feel more solid.', move: 'biceps-curl' },
  { id: 'family', title: 'Keep up with family', detail: 'Carry, lift, get down on the floor and back up.', move: 'lift-up' },
  { id: 'steady', title: 'Stay independent', detail: 'Balance, stairs, getting up easily.', move: 'balance' },
  { id: 'joints', title: 'Look after my joints', detail: 'My back too. Slow, controlled moves that start small.', move: 'shoulder-roll' },
];

export const EXPERIENCES: readonly { id: Experience; title: string; detail: string; move: MoveId }[] = [
  { id: 'new', title: 'New to it', detail: 'We’ll begin mostly with just your body.', move: 'squat' },
  { id: 'returning', title: 'Some, on and off', detail: 'We’ll start lighter than you remember, on purpose.', move: 'front-squat' },
  { id: 'regular', title: 'Regular, most weeks', detail: 'Ready for more, and the bar if you have one.', move: 'back-squat' },
];

export const MINUTE_CHOICES: readonly { minutes: Minutes; title: string; detail: string }[] = [
  { minutes: 20, title: '20 minutes', detail: 'Three moves, two sets of each.' },
  { minutes: 30, title: '30 minutes', detail: 'Four moves, at an easy pace.' },
  { minutes: 45, title: '45 minutes', detail: 'Five moves, with room to breathe.' },
];

export const DAY_COUNTS = [2, 3, 4, 5] as const;
export type DayCount = (typeof DAY_COUNTS)[number];

export const PLACES: readonly { id: Place; title: string; detail: string; kit: readonly Kit[] }[] = [
  { id: 'home', title: 'At home', detail: 'A little floor and a sturdy chair.', kit: ['chair'] },
  { id: 'gym', title: 'At a gym', detail: 'Weights, bars and benches.', kit: ['dumbbells', 'barbell', 'bench', 'pullup'] },
  { id: 'away', title: 'Out and about', detail: 'A park, a hotel room, anywhere.', kit: [] },
];

export const KIT: readonly { id: Kit; label: string; move: MoveId }[] = [
  { id: 'chair', label: 'Sturdy chair', move: 'sit-to-stand' },
  { id: 'dumbbells', label: 'Dumbbells', move: 'biceps-curl' },
  { id: 'bands', label: 'Resistance band', move: 'band-pull' },
  { id: 'barbell', label: 'Barbell', move: 'romanian-deadlift' },
  { id: 'bench', label: 'Bench', move: 'bench-press' },
  { id: 'pullup', label: 'Pull-up bar', move: 'pull-up' },
];
/** The empty kit, shown as a choice of its own. */
export const JUST_ME = { label: 'No equipment', move: 'reach-press' as MoveId };

export const AGES: readonly { id: AgeBand; label: string }[] = [
  { id: 'under40', label: 'Under 40' }, { id: '40s', label: '40s' }, { id: '50s', label: '50s' },
  { id: '60s', label: '60s' }, { id: '70plus', label: '70 or over' },
];

export const WHENS: readonly { id: When; title: string; detail: string }[] = [
  { id: 'today', title: 'Today', detail: 'You press start when you’re ready.' },
  { id: 'next', title: 'On my next strength day', detail: 'It’ll be waiting for you.' },
];

/** Why there is no height or weight question. */
export const NO_BODY_LINE = 'We don’t ask your height or weight. Nothing in your first plan uses them.';

/* ---------------- changing answers ---------------- */

/** Training days with rest between wherever a week allows it, and Sunday always free. */
const SPREAD: Readonly<Record<DayCount, readonly DayKey[]>> = {
  2: ['mon', 'thu'],
  3: ['mon', 'wed', 'fri'],
  4: ['mon', 'tue', 'thu', 'sat'],
  5: ['mon', 'tue', 'thu', 'fri', 'sat'],
};
export function spreadDays(count: DayCount): readonly DayKey[] { return SPREAD[count]; }

export function toggleDay(answers: Answers, day: DayKey): Answers {
  return { ...answers, days: DAY_KEYS.filter((key) => (key === day) !== answers.days.includes(key)) };
}

/** A place brings a sensible kit the first time, and the person's own kit every time after that. */
export function choosePlace(answers: Answers, place: Place): Answers {
  if (answers.place === place) return answers;
  const kitAt = answers.place ? { ...answers.kitAt, [answers.place]: answers.kit } : answers.kitAt;
  return { ...answers, place, kitAt, kit: kitAt[place] ?? PLACES.find((item) => item.id === place)!.kit };
}

export function toggleKit(answers: Answers, item: Kit): Answers {
  return { ...answers, kit: KIT.map((k) => k.id).filter((id) => (id === item) !== answers.kit.includes(id)) };
}
export function chooseJustMe(answers: Answers): Answers { return { ...answers, kit: [] }; }

/** As in the current onboarding, any change of area asks the "new, severe or getting worse" question again. */
export function toggleArea(answers: Answers, area: InjuryArea): Answers {
  const areas = AREAS.map((a) => a.key).filter((key) => (key === area) !== answers.care.areas.includes(key));
  return { ...answers, care: { areas, none: false, skipped: false, worsening: null } };
}
export function chooseNoCare(answers: Answers): Answers {
  return { ...answers, care: { areas: [], none: true, skipped: false, worsening: null } };
}
export function answerWorsening(answers: Answers, worsening: Worsening): Answers {
  return { ...answers, care: { ...answers.care, worsening } };
}

/** What "Skip" does on the steps that offer it. Skipping the care question keeps nothing about the body. */
export function skipStep(step: StepId, answers: Answers): Answers {
  if (step === 'care') return { ...answers, care: { areas: [], none: false, skipped: true, worsening: null } };
  if (step === 'about') return { ...answers, ageBand: null, ageSkipped: true };
  return answers;
}
export const SKIPPABLE: readonly StepId[] = ['care', 'about', 'try'];

/* ---------------- care: the check and the pause ---------------- */

export type CareStage = 'ask' | 'check' | 'pause';

/** Where Continue goes inside the care step; null leaves the step. A skipped check goes on, and the plan stays careful. */
export function nextCareStage(stage: CareStage, answers: Answers): CareStage | null {
  if (stage === 'ask') return answers.care.areas.length ? 'check' : null;
  if (stage === 'check') return answers.care.worsening === 'yes' || answers.care.worsening === 'unsure' ? 'pause' : null;
  return null;
}

// Safety wording. Word for word from features/onboarding/OnboardingFlow.tsx (the injury, injury-check and
// injury-pause screens, RED_FLAGS and UrgentCareSheet), which does not export it. The test compares the two.
export const CARE_TITLE = 'Anything we should work around?';
export const CARE_LEAD = 'Old injuries, sore spots or surgeries. This isn’t a diagnosis.';
export const CHECK_TITLE = 'Is any of it new, severe or getting worse?';
export function checkLead(areas: readonly InjuryArea[]): string {
  const phrase = areasPhrase(areas);
  return `${phrase ? `About your ${phrase}.` : 'About what you told us.'} If it is, we’ll suggest getting it checked first.`;
}
export const CHECK_CHOICES: readonly { id: Worsening; title: string }[] = [
  { id: 'no', title: 'No, it’s been like this a while' }, { id: 'yes', title: 'Yes' }, { id: 'unsure', title: 'Not sure' },
];
export const PAUSE_TITLE = 'Let’s get that checked first.';
export function pauseNotice(areas: readonly InjuryArea[]): string {
  const phrase = areasPhrase(areas);
  return `New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${phrase || 'sore area'}.`;
}
/** Our own line, not the original: here the account comes last, so nothing has been saved to one. */
export const PAUSE_KEPT = 'We’ve kept this with your plan on this phone. Come back and change it once you’ve been seen.';
export const URGENT_LINK = 'When to get urgent care';
export const URGENT_TITLE = 'Get help now';
export const URGENT_LEAD = 'Stop exercising and call 911 or go to an emergency department if you have any one of these:';
export const URGENT_SIGNS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;
export const URGENT_FOOT = 'Form can’t assess symptoms. If you’re unsure, contact a clinician.';

/* ---------------- dumbbells ---------------- */

/** Pairs people really own: whole kilos, or the usual pound sizes. The answer is always stored in kilos. */
const PAIRS: Readonly<Record<Unit, readonly number[]>> = {
  kg: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  lb: [2, 3, 5, 8, 10, 12, 15, 20].map((lb) => lb * KG_PER_LB),
};
const FIRST_PAIR: Readonly<Record<Unit, number>> = { kg: 3, lb: 5 * KG_PER_LB };

export function asksDumbbells(answers: Answers): boolean { return answers.kit.includes('dumbbells'); }

/** One tap on − or +. The first tap starts at a light pair rather than at the end of the list. */
export function stepDumbbell(answers: Answers, direction: 1 | -1): Answers {
  const { dumbbellKg: kg, unit } = answers;
  if (kg === null) return { ...answers, dumbbellKg: FIRST_PAIR[unit] };
  const next = direction > 0 ? PAIRS[unit].find((pair) => pair > kg + 0.05) : [...PAIRS[unit]].reverse().find((pair) => pair < kg - 0.05);
  return next === undefined ? answers : { ...answers, dumbbellKg: next };
}

/** "4 kg", or "9 lb" for the same pair. */
export function pairLabel(kg: number, unit: Unit): string { return weightLabel(kg, unit); }
/** "4 kg (9 lb)": the chosen unit first. */
export function pairInBoth(kg: number, unit: Unit): string {
  return `${weightLabel(kg, unit)} (${weightLabel(kg, unit === 'kg' ? 'lb' : 'kg')})`;
}

/* ---------------- what each move needs and loads ---------------- */

type Family = 'squat' | 'lunge' | 'heel' | 'hinge' | 'press' | 'pull' | 'arms' | 'lift' | 'breath';
type Gear = 'bodyweight' | 'dumbbells' | 'barbell' | 'band' | 'bar';
type Facts = {
  name: string; family: Family; gear: Gear;
  /** Everything here must be in the kit. A bench counts as a seat. */
  needs?: readonly Kit[];
  /** The least experience the plan picks it for. Anyone may still swap to it by hand, except for bars. */
  from?: Exclude<Experience, 'new'>;
  works: readonly InjuryArea[];
  touches: Partial<Record<InjuryArea, string>>;
};

const FLAT = 'Keep both feet flat the whole time.';
const LOOSE = 'Light weights, and a loose grip.';
const EVERYWHERE: readonly InjuryArea[] = ['neck', 'shoulder', 'upper-back', 'lower-back', 'elbow-wrist', 'hip', 'knee', 'ankle-foot'];

/**
 * Which areas a move loads. This is Form's own careful estimate, made to err on the side of leaving a move out.
 * It is not a clinical rule and nobody's diagnosis.
 *   works    the area does real work. The move is left out whenever that area was mentioned.
 *   touches  the area joins in. The move is eased as written here, or left out while the area still needs checking.
 */
const FACTS: Readonly<Partial<Record<MoveId, Facts>>> = {
  'sit-to-stand': { name: 'Sit to stand', family: 'squat', gear: 'bodyweight', needs: ['chair'], works: [], touches: {
    'lower-back': 'Go slowly, and push on your thighs if it helps.', hip: 'Pick a higher seat to begin with.',
    knee: 'Pick a higher seat, so your knees bend less.', 'ankle-foot': FLAT } },
  squat: { name: 'Bodyweight squat', family: 'squat', gear: 'bodyweight', works: [], touches: {
    'lower-back': 'Small and slow, with your chest up.', hip: 'Only as low as feels easy.',
    knee: 'Only halfway down, and hold on if you like.', 'ankle-foot': FLAT } },
  'front-squat': { name: 'Dumbbell front squat', family: 'squat', gear: 'dumbbells', needs: ['dumbbells'], from: 'returning',
    works: ['lower-back', 'elbow-wrist', 'hip', 'knee'], touches: {
      neck: 'Light weights, shoulders low.', shoulder: 'Hold the weights lower, close to your chest.',
      'upper-back': 'Light weights, standing tall.', 'ankle-foot': FLAT } },
  'back-squat': { name: 'Back squat', family: 'squat', gear: 'barbell', needs: ['barbell'], from: 'regular', works: EVERYWHERE, touches: {} },
  hinge: { name: 'Hip hinge', family: 'hinge', gear: 'bodyweight', works: [], touches: {
    'lower-back': 'A small bow, hands sliding down your thighs.', hip: 'A small bow is plenty.' } },
  'db-hinge': { name: 'Dumbbell hip hinge', family: 'hinge', gear: 'dumbbells', needs: ['dumbbells'], from: 'returning',
    works: ['lower-back', 'hip'], touches: { neck: 'Light weights, neck long.', shoulder: 'Light weights, shoulders low.', 'upper-back': 'Light weights, shoulders low.', 'elbow-wrist': LOOSE } },
  lunge: { name: 'Reverse lunge', family: 'lunge', gear: 'bodyweight', from: 'returning',
    works: ['hip', 'knee', 'ankle-foot'], touches: { 'lower-back': 'A short step back, standing tall.' } },
  'calf-raise': { name: 'Calf raise', family: 'heel', gear: 'bodyweight', works: ['ankle-foot'], touches: {} },
  'db-press': { name: 'Dumbbell shoulder press', family: 'press', gear: 'dumbbells', needs: ['dumbbells'], from: 'returning',
    works: ['neck', 'shoulder'], touches: { 'upper-back': 'Light weights, only as high as feels easy.',
      'lower-back': 'Stop before your back wants to arch.', 'elbow-wrist': 'Light weights, wrists straight.' } },
  'reach-press': { name: 'Reach overhead', family: 'press', gear: 'bodyweight', works: [], touches: {
    neck: 'Look straight ahead, and reach a little in front.', shoulder: 'Reach only as high as is comfortable.',
    'upper-back': 'Reach only as high as feels easy.', 'elbow-wrist': 'Keep your elbows soft at the top.' } },
  'db-row': { name: 'Dumbbell row', family: 'pull', gear: 'dumbbells', needs: ['dumbbells'],
    works: ['upper-back', 'lower-back'], touches: { neck: 'Look at the floor, neck long.',
      shoulder: 'Small pulls, elbows close to your ribs.', 'elbow-wrist': LOOSE, hip: 'Lean over only a little.' } },
  'band-pull': { name: 'Band pull-apart', family: 'pull', gear: 'band', needs: ['bands'], works: [], touches: {
    neck: 'Keep your shoulders low, away from your ears.', shoulder: 'Hands a little lower, and a small opening.',
    'upper-back': 'Your lightest band, and a small opening.', 'elbow-wrist': 'Loop the band round your hands, so no tight grip.' } },
  'lift-up': { name: 'Pick up and lift', family: 'lift', gear: 'bodyweight', works: ['lower-back'], touches: {
    neck: 'Look straight ahead as your arms go up.', shoulder: 'Lift only as high as is comfortable.',
    'upper-back': 'Lift only as high as feels easy.', 'elbow-wrist': 'Empty hands, elbows soft.',
    hip: 'Start from a small bend, not the floor.', knee: 'Start from a small bend, not the floor.', 'ankle-foot': FLAT } },
  'bench-press': { name: 'Bench press', family: 'press', gear: 'barbell', needs: ['barbell', 'bench'], from: 'regular',
    works: ['neck', 'shoulder', 'upper-back', 'lower-back', 'elbow-wrist'], touches: {} },
  'overhead-press': { name: 'Overhead press', family: 'press', gear: 'barbell', needs: ['barbell'], from: 'regular',
    works: ['neck', 'shoulder', 'upper-back', 'lower-back', 'elbow-wrist'], touches: {} },
  'push-up': { name: 'Push-up', family: 'press', gear: 'bodyweight', from: 'returning',
    works: ['shoulder', 'lower-back', 'elbow-wrist'], touches: { neck: 'Look just ahead of your hands, neck long.',
      'upper-back': 'Small and slow to begin with.', 'ankle-foot': 'Put your knees down to begin with.' } },
  'bent-over-row': { name: 'Bent-over row', family: 'pull', gear: 'barbell', needs: ['barbell'], from: 'regular',
    works: ['neck', 'shoulder', 'upper-back', 'lower-back', 'elbow-wrist', 'hip'], touches: {} },
  'pull-up': { name: 'Pull-up', family: 'pull', gear: 'bar', needs: ['pullup'], from: 'regular',
    works: ['neck', 'shoulder', 'upper-back', 'elbow-wrist'], touches: { 'lower-back': 'Slow ones, with your legs quiet.' } },
  deadlift: { name: 'Deadlift', family: 'hinge', gear: 'barbell', needs: ['barbell'], from: 'regular', works: EVERYWHERE, touches: {} },
  'romanian-deadlift': { name: 'Romanian deadlift', family: 'hinge', gear: 'barbell', needs: ['barbell'], from: 'regular',
    works: ['neck', 'shoulder', 'upper-back', 'lower-back', 'elbow-wrist', 'hip'], touches: {} },
  'biceps-curl': { name: 'Biceps curl', family: 'arms', gear: 'dumbbells', needs: ['dumbbells'], works: ['elbow-wrist'], touches: {
    neck: 'Light weights, shoulders low.', shoulder: 'Keep your elbows by your ribs.', 'upper-back': 'Light weights, standing tall.',
    'lower-back': 'Stand tall, with no leaning back.' } },
  'lateral-raise': { name: 'Lateral raise', family: 'arms', gear: 'dumbbells', needs: ['dumbbells'], from: 'returning',
    works: ['neck', 'shoulder'], touches: { 'upper-back': 'Light weights, only as high as feels easy.',
      'lower-back': 'Stand tall, with no leaning back.', 'elbow-wrist': 'Light weights, elbows soft.' } },
  // Two of the host's own gestures. They load nothing, so there is always something kind left to do.
  rest: { name: 'Tall, slow breaths', family: 'breath', gear: 'bodyweight', works: [], touches: {} },
  heart: { name: 'Hand on heart, breathe', family: 'breath', gear: 'bodyweight', works: [], touches: {} },
};
const facts = (move: MoveId): Facts => FACTS[move]!;

/** The plain name used all over the plan; the same words as in moves/index.ts, which the test checks. */
export function moveName(move: MoveId): string { return FACTS[move]?.name ?? SHOWN[move] ?? move; }
/** Moves the host shows for an answer, which no plan prescribes yet. */
const SHOWN: Readonly<Partial<Record<MoveId, string>>> = { balance: 'One-leg stand', 'shoulder-roll': 'Shoulder circles' };

/** Whether a move loads an area at all, by our own estimate. We cannot know what "something else" is, so only breathing is sure. */
export function loadsArea(move: MoveId, area: InjuryArea): boolean {
  const f = FACTS[move];
  if (!f) return false;
  return area === 'other' ? f.family !== 'breath' : f.works.includes(area) || area in f.touches;
}

/* ---------------- choosing the moves ---------------- */

/** Areas that count: none when the question was skipped. */
function careAreas(answers: Answers): readonly InjuryArea[] { return answers.care.skipped ? [] : answers.care.areas; }

/** An area was named and nobody has said it is an old, settled one. Then no move may load it. */
export function isGuarded(answers: Answers): boolean {
  return careAreas(answers).length > 0 && answers.care.worsening !== 'no';
}

const LEVEL: Readonly<Record<Experience, number>> = { new: 0, returning: 1, regular: 2 };
/** Above this a pair is a lot to hold overhead in a first week. Form's own starting line. */
const HEAVY_OVERHEAD_KG = 5.5;

/** Kit and experience: could this person do the move at all? By hand, someone new may choose more than the plan would. */
function possible(move: MoveId, a: Answers, byHand = false): boolean {
  const f = FACTS[move];
  if (!f) return false;
  const has = (item: Kit) => a.kit.includes(item) || (item === 'chair' && a.kit.includes('bench'));
  if (!(f.needs ?? []).every(has)) return false;
  if (LEVEL[a.experience ?? 'new'] < LEVEL[f.from ?? 'new'] && !(byHand && f.from === 'returning')) return false;
  const heavy = (a.dumbbellKg ?? 0) > HEAVY_OVERHEAD_KG;
  if (move === 'lateral-raise' && heavy) return false;
  return !(move === 'db-press' && heavy && a.experience !== 'regular');
}

/** Care: does the answer about sore spots leave room for the move? */
function kind(move: MoveId, a: Answers): boolean {
  const areas = careAreas(a);
  const f = facts(move);
  // While something needs checking, the bars wait as well.
  if (isGuarded(a)) return f.gear !== 'barbell' && f.gear !== 'bar' && !areas.some((area) => loadsArea(move, area));
  if (areas.includes('other') && f.gear === 'barbell') return false;
  return !areas.some((area) => f.works.includes(area));
}

/** Whether the plan would offer a move. `byHand` asks the same of a swap the person makes. Care is never relaxed. */
export function fits(move: MoveId, answers: Answers, byHand = false): boolean { return possible(move, answers, byHand) && kind(move, answers); }

type Slot = 'legs' | 'push' | 'pull' | 'hinge' | 'extra' | 'more' | 'breath';
type Pick = { slot: Slot; move: MoveId };

/** The first move is also the one tried in onboarding, so it never needs anything in the hands. */
const FIRST: readonly MoveId[] = ['sit-to-stand', 'squat', 'calf-raise', 'hinge', 'reach-press'];
const BREATHS: readonly MoveId[] = ['rest', 'heart'];
const EXTRA: Readonly<Record<Goal, readonly MoveId[]>> = {
  everyday: ['lift-up', 'calf-raise', 'lunge', 'hinge'],
  stronger: ['deadlift', 'back-squat', 'front-squat', 'lunge', 'lift-up', 'hinge'],
  muscle: ['biceps-curl', 'lunge', 'lift-up', 'calf-raise'],
  family: ['lift-up', 'front-squat', 'lunge', 'hinge'],
  steady: ['calf-raise', 'lunge', 'hinge'],
  joints: ['hinge', 'calf-raise', 'band-pull'],
};
const MORE: readonly MoveId[] = ['calf-raise', 'hinge', 'lift-up', 'band-pull', 'biceps-curl', 'lunge', 'reach-press', 'db-press',
  'db-row', 'lateral-raise', 'db-hinge', 'front-squat', 'push-up', 'squat', 'sit-to-stand'];

function candidates(slot: Slot, a: Answers): readonly MoveId[] {
  const strength = a.goal === 'stronger' || a.goal === 'muscle';
  // People who train most weeks get the bar, unless they came to be gentle with themselves.
  const bar = a.goal !== 'joints' && a.goal !== 'steady';
  switch (slot) {
    case 'legs': {
      const seat = a.goal === 'everyday' || a.goal === 'joints' || a.goal === 'steady' || (a.experience ?? 'new') === 'new'
        || careAreas(a).some((area) => area in facts('sit-to-stand').touches);
      return seat ? FIRST : ['squat', ...FIRST];
    }
    case 'push': return [...(bar ? ['bench-press', 'overhead-press'] as const : []), 'db-press',
      ...(strength || a.experience === 'regular' ? ['push-up'] as const : []), 'reach-press', 'push-up'];
    // Dumbbells first: people who told us their lightest pair should meet it in the plan.
    case 'pull': return ['db-row', ...(strength ? ['pull-up'] as const : []), ...(bar ? ['bent-over-row'] as const : []), 'band-pull'];
    case 'hinge': return [...(bar ? ['romanian-deadlift'] as const : []), 'db-hinge', 'hinge'];
    case 'extra': return EXTRA[a.goal ?? 'everyday'];
    case 'more': return MORE;
    case 'breath': return BREATHS;
  }
}

/** Two moves that do the same job with the same kind of load, such as two hinges with weight. */
function alike(a: MoveId, b: MoveId): boolean {
  return facts(a).family === facts(b).family && (facts(a).gear === 'bodyweight') === (facts(b).gear === 'bodyweight');
}

const COUNT: Readonly<Record<Minutes, number>> = { 20: 3, 30: 4, 45: 5 };

/** Legs, push, pull or hinge, then something for the goal. Shorter sessions stop earlier in the same order. */
function choose(a: Answers): Pick[] {
  const picks: Pick[] = [];
  const add = (slot: Slot, repeat = false): boolean => {
    const used = picks.map((p) => p.move);
    const move = candidates(slot, a).find((m) => fits(m, a) && !used.includes(m) && (repeat || !used.some((u) => alike(u, m))));
    if (move) picks.push({ slot, move });
    return !!move;
  };
  const want = COUNT[a.minutes];
  if (!add('legs')) add('breath');
  add('push');
  const pulled = add('pull');
  if (!pulled || want === 5) add('hinge');
  if (picks.length < want) add('extra');
  while (picks.length < want && add('more'));
  while (picks.length < want && add('more', true));
  // While an area waits to be checked the plan can get very short. Breathing fills it to three and loads nothing.
  if (isGuarded(a)) while (picks.length < 3 && add('breath', true));
  return picks.slice(0, want);
}

/* ---------------- the plan ---------------- */

export type PlanSet = Readonly<{ reps: number; load: string }>;
export type PlanMove = Readonly<{
  move: MoveId;
  /** What the plan suggested before any swap. */
  base: MoveId;
  name: string;
  sets: readonly PlanSet[];
  /** Said after the number when a rep is not simply a rep. */
  unit?: 'each side' | 'slow breaths';
  why: string;
  from: AnswerKey;
  /** What was made easier for an area they mentioned. */
  eased?: string;
  /** Up to three others that fit the same kit and care. Empty only when care leaves nothing else to offer. */
  swaps: readonly MoveId[];
}>;
export type Reason = Readonly<{ from: AnswerKey; text: string }>;
export type Plan = Readonly<{
  name: string;
  /** A time box to stay inside, not a measurement. */
  minutes: number;
  warmup: number;
  restSeconds: number;
  moves: readonly PlanMove[];
  reasons: readonly Reason[];
  /** What the care answer took out for now, in plain words. */
  leaveOut: readonly string[];
  /** Set when care leaves fewer than two real exercises: the plan is mostly a pause, and should look like one. */
  hold?: string;
}>;

const PLAN_NAME: Readonly<Record<Goal, string>> = {
  everyday: 'Everyday start', stronger: 'Strong start', muscle: 'Building start',
  family: 'Family start', steady: 'Steady start', joints: 'Easy-moving start',
};

/** Extra warm-up minutes and rest between sets. Our own choice to begin gently, not a health rule. It all still fits the time box. */
const PACE: Readonly<Record<AgeBand, { warmup: number; rest: number }>> = {
  under40: { warmup: 0, rest: 60 }, '40s': { warmup: 1, rest: 60 }, '50s': { warmup: 1, rest: 75 },
  '60s': { warmup: 2, rest: 75 }, '70plus': { warmup: 2, rest: 90 },
};
const WARMUP: Readonly<Record<Minutes, number>> = { 20: 3, 30: 4, 45: 5 };

/** Two sets for new people, short sessions and anyone waiting to have something checked. Three for the rest. */
function setCount(a: Answers): number {
  return (a.experience ?? 'new') === 'new' || a.minutes === 20 || isGuarded(a) ? 2 : 3;
}

/** 8 to 12, the range the server's starter plan uses (Physical Activity Guidelines for Americans, 2nd edition, p. 61). */
function repsFor(move: MoveId, a: Answers): number {
  const f = facts(move);
  if (f.gear === 'barbell' || f.gear === 'bar' || f.family === 'breath' || move === 'lunge') return 8;
  if (f.family === 'heel' || f.family === 'arms') return 12;
  if (f.gear === 'bodyweight') return 10;
  return a.goal === 'stronger' ? 8 : a.goal === 'muscle' ? 12 : 10;
}

/** Only ever a number the person gave. */
function loadFor(move: MoveId, a: Answers): string {
  switch (facts(move).gear) {
    case 'dumbbells': return a.dumbbellKg === null ? 'light dumbbells' : `${pairLabel(a.dumbbellKg, a.unit)} each`;
    case 'barbell': return 'empty bar';
    case 'band': return 'a light band';
    default: return 'bodyweight';
  }
}

function easedText(move: MoveId, a: Answers): string | undefined {
  if (isGuarded(a)) return undefined;
  const lines = careAreas(a).map((area) => facts(move).touches[area]).filter((line): line is string => !!line);
  return lines.length ? [...new Set(lines)].slice(0, 2).join(' ') : undefined;
}

/** For moves that need nothing: "so there's time for a good slow bend". */
const FOR: Readonly<Partial<Record<MoveId, string>>> = {
  'sit-to-stand': 'a few ups and downs', squat: 'a squat or two', hinge: 'a good slow bend', lunge: 'a few steps back',
  'calf-raise': 'a rise on your toes', 'reach-press': 'a good long reach', 'push-up': 'a proper push', 'lift-up': 'one that uses all of you',
};
/** For moves that use something they told us they have. */
const USES: Readonly<Partial<Record<MoveId, string>>> = {
  'db-row': 'You have dumbbells, so there’s something good to pull.', 'db-press': 'You have dumbbells, so you press them from your shoulders.',
  'db-hinge': 'You have dumbbells, so you hold them for the bend.', 'front-squat': 'You have dumbbells, so you hold them close and sit down.',
  'biceps-curl': 'You have dumbbells, so your arms get a turn of their own.', 'lateral-raise': 'You have dumbbells, so your shoulders get a turn.',
  'bench-press': 'You have a bench and a barbell, so we begin with the empty bar.', 'overhead-press': 'You have a barbell, and empty is plenty to press with at first.',
  'bent-over-row': 'You have a barbell, so there’s something good to pull.', 'back-squat': 'You have a barbell, so it rests on your back for this one.',
  deadlift: 'You have a barbell, so we pick it up, empty at first.', 'romanian-deadlift': 'You have a barbell, which is a good way to learn the hip bend.',
  'band-pull': 'You have a band, so we use it for your upper back.', 'pull-up': 'You have a bar to hang from, so your back gets its turn.',
};
const lower = (move: MoveId) => { const name = moveName(move); return name.startsWith('Romanian') ? name : name.charAt(0).toLowerCase() + name.slice(1); };
/** "your knee and hip", "another area". */
const yourAreas = (a: Answers) => { const areas = careAreas(a); return areas.length === 1 && areas[0] === 'other' ? 'another area' : `your ${areasPhrase(areas).replace(/other area$/, 'another area')}`; };
const it = (a: Answers) => (careAreas(a).length > 1 ? 'them' : 'it');

/** What they said they want, as we say it back. */
const WANT: Readonly<Record<Goal, string>> = {
  everyday: 'want everyday things to feel easier', stronger: 'want to get stronger', muscle: 'want to build muscle',
  family: 'want to keep up with family', steady: 'want to stay independent', joints: 'want to look after your joints and back',
};

/** One sentence tied to one answer. Goal first, then what is in the hands, then experience. */
function whyFor(move: MoveId, a: Answers): readonly [AnswerKey, string] {
  const isNew = a.experience === 'new';
  const goal = (text: string): readonly [AnswerKey, string] => ['goal', `You ${WANT[a.goal!]}, ${text}`];
  switch (move) {
    case 'sit-to-stand':
      if (a.goal === 'everyday') return goal('and this is getting out of a chair.');
      if (a.goal === 'steady') return goal('and getting up easily is where it starts.');
      if (a.goal === 'joints') return goal('so there’s a seat to catch you.');
      if (isNew) return ['experience', 'You’re new to this, and you already know how to sit and stand.'];
      return ['kit', 'You have a sturdy seat, so there’s always something to land on.'];
    case 'squat':
      if (a.goal === 'family') return goal('and getting down and up again starts here.');
      if (a.experience === 'regular') return ['experience', 'You train most weeks, so this one is just to loosen up.'];
      if (a.experience === 'returning') return ['experience', 'You’ve done some before, so this will come back first.'];
      if (isNew) return ['experience', 'You’re new to this, so we begin with nothing in your hands.'];
      break;
    case 'hinge':
      if (a.goal === 'joints') return goal('so we practise bending from the hips.');
      if (isNew) return ['experience', 'You’re new to this, so we learn the bend before adding weight.'];
      break;
    case 'calf-raise':
      if (a.goal === 'steady') return goal('and this one asks for a little balance.');
      if (a.goal === 'everyday') return goal('and this is the push-off for every stair.');
      break;
    case 'lift-up':
      if (a.goal === 'family') return goal('and this is picking someone up for a hug.');
      if (a.goal === 'everyday') return goal('and this is putting the shopping away.');
      if (a.goal === 'stronger') return goal('so legs and arms work together here.');
      break;
    case 'reach-press':
      if (asksDumbbells(a) && (a.dumbbellKg ?? 0) > HEAVY_OVERHEAD_KG && !isNew) {
        return ['dumbbellKg', `Your lightest pair is ${pairLabel(a.dumbbellKg!, a.unit)} each, so overhead starts with empty hands.`];
      }
      if (isNew) return ['experience', 'You’re new to this, so we learn the reach with empty hands.'];
      break;
    case 'biceps-curl': if (a.goal === 'muscle') return goal('so your arms get a turn of their own.'); break;
    case 'front-squat': case 'back-squat': case 'deadlift': if (a.goal === 'stronger') return goal('so this is the big one of the day.'); break;
    case 'lunge': if (a.goal && a.goal !== 'joints') return goal('and this works one leg at a time.'); break;
    case 'rest': return ['care', `You mentioned ${yourAreas(a)}. This asks nothing of ${it(a)}.`];
    case 'heart': return ['care', `You mentioned ${yourAreas(a)}. This one is only breathing.`];
    default: break;
  }
  const uses = USES[move];
  if (uses) return ['kit', uses];
  return a.kit.length
    ? ['minutes', `You have ${a.minutes} minutes, so there’s time for ${FOR[move]}.`]
    : ['kit', `You need no equipment for ${FOR[move]}.`];
}

/** The answer that brought a move in: care when it took another move's place, otherwise as above. */
function explain(pick: Pick, instead: MoveId | undefined, a: Answers): readonly [AnswerKey, string] {
  if (careAreas(a).length && instead && instead !== pick.move && !fits(instead, a)) {
    return ['care', `You mentioned ${yourAreas(a)}, so this takes the place of the ${lower(instead)}.`];
  }
  if (careAreas(a).length && instead === 'squat' && pick.move === 'sit-to-stand') {
    return ['care', `You mentioned ${yourAreas(a)}, so squats go to a seat.`];
  }
  return whyFor(pick.move, a);
}

/** Up to three others: the same kind of move first, then anything that fits. The first move only swaps for one with empty hands. */
function swapsFor(move: MoveId, base: MoveId, index: number, inPlan: readonly MoveId[], a: Answers): MoveId[] {
  const all = [...FIRST, ...(Object.keys(FACTS) as MoveId[])].filter((id) => facts(id).family !== 'breath' && (index > 0 || facts(id).gear === 'bodyweight'));
  const open = all.filter((id) => id !== move && !inPlan.includes(id) && fits(id, a, true));
  const same = open.filter((id) => alike(id, move));
  const near = open.filter((id) => facts(id).family === facts(move).family);
  const back = open.filter((id) => id === base);
  const found = [...new Set([...back, ...same, ...near, ...(index > 0 ? MORE : FIRST).filter((id) => open.includes(id)), ...open])].slice(0, 3);
  if (found.length || !careAreas(a).length) return found;
  return BREATHS.filter((id) => id !== move && !inPlan.includes(id));
}

function planMove(move: MoveId, base: MoveId, why: readonly [AnswerKey, string], a: Answers): Omit<PlanMove, 'swaps'> {
  const eased = easedText(move, a);
  return {
    move, base, name: moveName(move), from: why[0], why: why[1],
    sets: Array.from({ length: setCount(a) }, () => ({ reps: repsFor(move, a), load: loadFor(move, a) })),
    ...(move === 'lunge' ? { unit: 'each side' as const } : facts(move).family === 'breath' ? { unit: 'slow breaths' as const } : {}),
    ...(eased ? { eased } : {}),
  };
}

const FAMILY_NAMES: readonly (readonly [Family, string])[] = [
  ['squat', 'Squats and chair stands'], ['lunge', 'Lunges'], ['heel', 'Calf raises'], ['hinge', 'Bending from the hips'],
  ['press', 'Presses and push-ups'], ['pull', 'Rows and pulls'], ['arms', 'Arm raises and curls'], ['lift', 'Lifting from low down'],
];

/**
 * What care took out, in plain words. While something still needs checking that is every kind of move that could load
 * it, so the person can leave those alone elsewhere too. Otherwise it is only what this plan would have had.
 */
function leftOut(a: Answers, without: readonly MoveId[]): string[] {
  const areas = careAreas(a);
  if (!areas.length) return [];
  if (!isGuarded(a)) return without.filter((id) => !kind(id, a)).map(moveName);
  if (areas.includes('other')) return ['Everything but easy breathing, because we can’t tell what would load it'];
  const all = (Object.keys(FACTS) as MoveId[]).filter((id) => possible(id, a, true));
  const bars = all.some((id) => facts(id).gear === 'barbell');
  return [...FAMILY_NAMES.flatMap(([family, label]) => {
    const kindred = all.filter((id) => facts(id).family === family && facts(id).gear !== 'barbell');
    const out = kindred.filter((id) => !kind(id, a));
    return !out.length ? [] : out.length === kindred.length ? [label] : out.map(moveName);
  }), ...(bars ? ['Anything with the barbell'] : [])];
}

const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five'] as const;
const AGE_WORDS: Readonly<Record<AgeBand, string>> = { under40: 'under 40', '40s': 'in your 40s', '50s': 'in your 50s', '60s': 'in your 60s', '70plus': '70 or over' };

/** "Monday, Wednesday and Friday". */
export function daysPhrase(days: readonly DayKey[]): string {
  const names = DAY_KEYS.filter((day) => days.includes(day)).map((day) => DAY_NAMES[day]);
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Three to five, each naming the answer it came from and only what is really in the plan. */
function reasonsFor(moves: readonly Omit<PlanMove, 'swaps'>[], a: Answers): Reason[] {
  const reasons: Reason[] = [];
  const say = (from: AnswerKey, text: string) => { reasons.push({ from, text }); };
  if (a.goal) {
    const forGoal = moves.filter((m) => m.from === 'goal');
    const own = forGoal.find((m) => !m.eased) ?? forGoal[forGoal.length - 1];
    say('goal', own ? `You ${WANT[a.goal]}, so “${moveName(own.move)}” is in here for that.`
      : `You ${WANT[a.goal]}. We begin with the basics and build from there.`);
  }
  const areas = careAreas(a);
  if (areas.length) {
    const eased = moves.find((m) => m.eased);
    if (isGuarded(a)) {
      say('care', a.care.worsening === 'yes' ? `You said ${yourAreas(a)} ${areas.length > 1 ? 'need' : 'needs'} checking first, so nothing here should load ${it(a)}.`
        : a.care.worsening === 'unsure' ? `You weren’t sure about ${yourAreas(a)}, so nothing here should load ${it(a)} for now.`
          : `You mentioned ${yourAreas(a)}, so nothing here should load ${it(a)} for now.`);
    } else if (areas.length === 1 && areas[0] === 'knee' && moves.some((m) => m.move === 'sit-to-stand')) say('care', 'You said knees, so squats go to a seat.');
    else if (eased) say('care', `You mentioned ${yourAreas(a)}, so the ${lower(eased.move)} starts gently.`);
    else say('care', `You mentioned ${yourAreas(a)}. Swap any move that bothers ${it(a)}.`);
  }
  if (a.experience) {
    const sets = `${NUMBER[moves[0].sets.length]} sets of each`;
    say('experience', a.experience === 'new' ? `You’re new to this, so it’s ${sets} and nothing rushed.`
      : a.experience === 'returning' ? `You’ve done some before, so it’s ${sets}, a little lighter than you remember.`
        : `You train most weeks, so it’s ${sets}, and the first session is easy on purpose.`);
  }
  const gear = (['dumbbells', 'barbell', 'band', 'bar'] as const).find((g) => moves.some((m) => facts(m.move).gear === g));
  const named = gear && moves.find((m) => facts(m.move).gear === gear)!;
  if (named) say('kit', `You have ${{ dumbbells: 'dumbbells', barbell: 'a barbell', band: 'a band', bar: 'a pull-up bar' }[gear]}, so the ${lower(named.move)} uses ${gear === 'dumbbells' ? 'them' : 'it'}.`);
  else say('kit', a.kit.length ? 'You have what you need already. Nothing here needs weights.' : 'You chose no equipment, so there’s nothing to prepare.');
  if (a.ageBand && a.ageBand !== 'under40') {
    say('ageBand', `You’re ${AGE_WORDS[a.ageBand]}, so we chose a longer warm-up${PACE[a.ageBand].rest > 60 ? ' and longer rests' : ''} for week one.`);
  }
  say('minutes', `You have ${a.minutes} minutes, so it’s ${NUMBER[moves.length]} moves${moves.length < COUNT[a.minutes] ? ' at most' : ''}.`);
  if (a.days.length) say('days', `You picked ${daysPhrase(a.days)}, so that’s when it’ll be waiting.`);
  // The first three or four are the ones people came with; time and days only fill the list up to three.
  const most = reasons.filter((r) => r.from !== 'minutes' && r.from !== 'days');
  return most.length >= 3 ? most.slice(0, 5) : reasons.slice(0, Math.max(3, most.length));
}

function finish(moves: readonly Omit<PlanMove, 'swaps'>[], a: Answers): Omit<Plan, 'leaveOut'> {
  const pace = PACE[a.ageBand ?? 'under40'];
  const warmup = WARMUP[a.minutes] + pace.warmup;
  const real = moves.filter((m) => facts(m.move).family !== 'breath').length;
  const want = COUNT[a.minutes];
  // A shorter list takes less of the time box, rounded to five minutes.
  const minutes = moves.length >= want ? a.minutes
    : Math.max(10, Math.round((warmup + ((a.minutes - warmup) * moves.length) / want) / 5) * 5);
  const inPlan = moves.map((m) => m.move);
  return {
    name: isGuarded(a) ? 'Gentle start' : a.goal ? PLAN_NAME[a.goal] : 'First start',
    minutes, warmup, restSeconds: pace.rest,
    moves: moves.map((m, i) => ({ ...m, swaps: swapsFor(m.move, m.base, i, inPlan, a) })),
    reasons: reasonsFor(moves, a),
    ...(real < 2 ? { hold: 'This stays very small until you’ve been seen. The rest of your plan can wait for you.' } : {}),
  };
}

/** The whole first plan, from whatever has been answered so far. Swaps made by hand are kept while they still fit. */
export function buildPlan(answers: Answers): Plan {
  const without = choose({ ...answers, care: INITIAL_ANSWERS.care });
  const picks = choose(answers);
  const plan = { leaveOut: leftOut(answers, without.map((p) => p.move)), ...finish(picks.map((pick) => {
    // The move that would have stood here without the care answer: the same slot, counting repeats of it.
    const nth = picks.filter((p) => p.slot === pick.slot).indexOf(pick);
    const instead = without.filter((p) => p.slot === pick.slot)[nth]?.move;
    return planMove(pick.move, pick.move, explain(pick, picks.some((p) => p.move === instead) ? undefined : instead, answers), answers);
  }), answers) };
  return picks.reduce<Plan>((current, pick, index) => {
    const chosen = answers.swaps[pick.move];
    return chosen ? swapMove(current, index, chosen, answers) : current;
  }, plan);
}

/** The plan with one move changed. A move that does not fit the kit or the care answer changes nothing. */
export function swapMove(plan: Plan, index: number, move: MoveId, answers: Answers): Plan {
  const old = plan.moves[index];
  if (!old || old.move === move || !fits(move, answers, true) || plan.moves.some((m) => m.move === move)) return plan;
  if (index === 0 && facts(move).gear !== 'bodyweight') return plan;
  // Going back to the suggestion brings its own reason back too.
  const first = move === old.base && buildPlan({ ...answers, swaps: {} }).moves.find((m) => m.move === move);
  const why = first ? [first.from, first.why] as const : ['swaps', `You swapped this in for the ${lower(old.base)}. Swap back any time.`] as const;
  return { ...plan, ...finish(plan.moves.map((m, i) => (i === index ? planMove(move, old.base, why, answers) : m)), answers) };
}

/** Keeps a swap with the answers, so it is still there after going back and changing something else. */
export function rememberSwap(answers: Answers, plan: Plan, index: number, move: MoveId): Answers {
  const base = plan.moves[index]?.base;
  if (!base) return answers;
  const { [base]: _old, ...rest } = answers.swaps;
  return { ...answers, swaps: move === base ? rest : { ...rest, [base]: move } };
}

/** "2 sets of 10, bodyweight" / "2 sets of 8 each side, bodyweight" / "2 sets of 8 slow breaths". */
export function doseText(move: PlanMove): string {
  const [first] = move.sets;
  const count = `${move.sets.length} sets of ${first.reps}${move.unit ? ` ${move.unit}` : ''}`;
  return move.unit === 'slow breaths' ? count : `${count}, ${first.load}`;
}

/** The sheet that asks before anything starts. It names the workout and lists all of it. */
export function confirmText(plan: Plan): { title: string; lead: string; list: { name: string; detail: string }[]; yes: string; no: string } {
  return {
    title: `Start “${plan.name}” now?`,
    lead: `About ${plan.minutes} minutes, rests included. It begins with ${plan.warmup} minutes of warming up.`,
    list: plan.moves.map((m) => ({ name: m.name, detail: doseText(m) })),
    yes: 'Yes, let’s start',
    no: 'Not yet',
  };
}

/* ---------------- the week ---------------- */

const SHORT: Readonly<Record<DayKey, string>> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
export type WeekDay = Readonly<{ day: DayKey; name: string; short: string; kind: 'strength' | 'rest' | 'walk'; text: string }>;

/** Seven days, Monday first: strength on the chosen days, an easy walk the day after, rest otherwise (as in v4). */
export function weekView(answers: Answers): WeekDay[] {
  return weekRibbon(answers.days).map(({ day, kind: what }) => ({
    day, name: DAY_NAMES[day], short: SHORT[day], kind: what,
    text: what === 'strength' ? `Strength, ${answers.minutes} min` : what === 'walk' ? 'Easy walk, if you like' : 'Rest',
  }));
}

/** v4's friendly advice, word for word; null when the week looks balanced. */
export function adviceFor(answers: Answers): string | null { return weekAdvice(answers.days); }

/** The next strength day from today, today included. Null when no days are chosen. */
export function nextDay(answers: Answers, today: DayKey): DayKey | null {
  const from = DAY_KEYS.indexOf(today);
  return DAY_KEYS.map((_, i) => DAY_KEYS[(from + i) % 7]).find((day) => answers.days.includes(day)) ?? null;
}

/* ---------------- moving on ---------------- */

/** Whether Continue is available, and a friendly reason when it is not. */
export function ready(step: StepId, answers: Answers, stage: CareStage = 'ask'): { ready: boolean; reason?: string } {
  const need = (ok: boolean, reason: string) => (ok ? { ready: true } : { ready: false, reason });
  const { care } = answers;
  switch (step) {
    case 'goal': return need(!!answers.goal, 'Pick the one that matters most.');
    case 'experience': return need(!!answers.experience, 'Pick the one that sounds most like you.');
    case 'week': return need(answers.days.length > 0, 'Pick at least one day.');
    case 'kit': return need(!!answers.place, 'Pick where you’ll move most often.');
    case 'care':
      if (stage === 'check') return need(!!care.worsening, 'Pick one, or skip this if you’d rather not say.');
      return need(stage === 'pause' || care.areas.length > 0 || care.none || care.skipped, 'Pick an area, “Nothing right now”, or skip this one.');
    case 'about': return need(!!answers.ageBand || answers.ageSkipped, 'Pick your age range, or skip this one.');
    case 'ready': return need(!!answers.start.when, 'Pick today or your next strength day.');
    default: return { ready: true };
  }
}

/* ---------------- what the host says back ---------------- */

export type MentionKey = 'look' | 'outfit' | 'goal' | 'experience' | 'days' | 'minutes' | 'place' | 'kit' | 'care' | 'worsening' | 'ageBand' | 'dumbbellKg' | 'when' | 'remind';

const SAY = {
  look: { standard: 'Standard text, with full movement.', easy: 'Larger text, stronger contrast, calmer movement.' },
  outfit: { pine: 'This guide will show you every exercise.', slate: 'This guide will show you every exercise.', clay: 'This guide will show you every exercise.', ochre: 'This guide will show you every exercise.' },
  goal: {
    everyday: 'We’ll focus on standing up, stairs and carrying.', stronger: 'We’ll add weight gradually, as you’re ready.',
    muscle: 'We’ll do steady sets, and a little more over time.', family: 'We’ll practise lifting, carrying and getting up.',
    steady: 'We’ll work on balance and leg strength.', joints: 'We’ll use slow, controlled movements.',
  },
  experience: {
    new: 'We’ll start simply and show every exercise.', returning: 'We’ll start light and build from there.',
    regular: 'We’ll start with exercises you may know.',
  },
  place: { home: 'Your plan will fit a small space at home.', gym: 'We ticked what most gyms have. Change it if needed.', away: 'Your plan will work anywhere.' },
  worsening: { no: 'Thank you. We’ll go gently there.', yes: 'Thank you for telling us. That comes first.', unsure: 'That’s fine. We’ll be careful.' },
  ageBand: {
    under40: 'A minute’s rest between sets.', '40s': 'One extra minute of warm-up.',
    '50s': 'A longer warm-up, and longer rests.', '60s': 'Two extra warm-up minutes, and longer rests.',
    '70plus': 'An unhurried warm-up, and longer rests.',
  },
  when: { today: 'You’ll see the whole workout before it starts.', next: 'Your plan will be ready that day.' },
  remind: { morning: 'We’ll remind you in the morning.', evening: 'We’ll remind you in the evening.', none: 'No reminders. You can turn them on later.' },
  minutes: { 20: 'Twenty minutes: three exercises.', 30: 'Thirty minutes: four exercises.', 45: 'Forty-five minutes: five exercises.' },
} as const;

function sayKit(a: Answers): string {
  if (!a.kit.length) return 'No equipment needed.';
  if (a.kit.includes('barbell') && a.experience !== 'regular') return 'The barbell comes later. We start without it.';
  if (a.kit.includes('dumbbells')) return 'We’ll include dumbbell exercises.';
  if (a.kit.includes('bands')) return 'We’ll use the band for your upper back.';
  if (a.kit.includes('barbell')) return 'We’ll begin with the empty bar.';
  if (a.kit.includes('pullup')) return a.experience === 'regular' ? 'We’ll include the pull-up bar.' : 'The pull-up bar comes later.';
  return 'We’ll use the chair for support and for sitting.';
}

/** What the host says about the very thing that was just tapped. */
export function kitLine(a: Answers, id: Kit | 'me', on: boolean): string {
  if (id === 'me') return SAY_KIT_NONE;
  const { label } = KIT.find((k) => k.id === id)!;
  if (!on) return `${label} removed from your plan.`;
  switch (id) {
    case 'chair': return 'We’ll use the chair for support and for sitting.';
    case 'dumbbells': return 'We’ll include dumbbell exercises.';
    case 'bands': return 'We’ll use the band for your upper back.';
    case 'barbell': return a.experience === 'regular' ? 'We’ll begin with the empty bar.' : 'The barbell comes later. We start without it.';
    case 'bench': return a.kit.includes('dumbbells') || a.kit.includes('barbell') ? 'We’ll use the bench for presses.' : 'The bench is there for later.';
    case 'pullup': return a.experience === 'regular' ? 'We’ll include the pull-up bar.' : 'The pull-up bar comes later.';
  }
}
const SAY_KIT_NONE = 'No equipment needed.';

/** For each answer given so far, the one short sentence the host says back. Sixty characters at most. */
export function mention(a: Answers): Partial<Record<MentionKey, string>> {
  const { care, start } = a;
  const one = care.areas.length === 1 ? areasPhrase(care.areas) : '';
  return {
    look: SAY.look[a.look],
    outfit: SAY.outfit[a.outfit],
    ...(a.goal ? { goal: SAY.goal[a.goal] } : {}),
    ...(a.experience ? { experience: SAY.experience[a.experience] } : {}),
    days: a.days.length === 0 ? 'Which days suit you?' : a.days.length === 1 ? 'One day a week is a good start.'
      : a.days.length > 4 ? 'That’s a full week. Fewer days is fine too.'
        : `${a.days.length === 2 ? 'Two' : a.days.length === 3 ? 'Three' : 'Four'} days, ${adviceFor(a) ? 'and we’ll plan around them.' : 'with rest in between.'}`,
    minutes: SAY.minutes[a.minutes],
    ...(a.place ? { place: SAY.place[a.place], kit: sayKit(a) } : {}),
    ...(care.areas.length ? { care: one && one !== 'other area' ? `We’ll work around your ${one}.` : 'We’ll work around those.' }
      : care.none ? { care: 'Good. You can change this at any time.' } : care.skipped ? { care: 'That’s fine. You can add this at any time.' } : {}),
    ...(care.areas.length && care.worsening ? { worsening: SAY.worsening[care.worsening] } : {}),
    ...(a.ageBand ? { ageBand: SAY.ageBand[a.ageBand] } : a.ageSkipped ? { ageBand: 'That’s fine. We’ll use the usual pace.' } : {}),
    ...(asksDumbbells(a) && a.dumbbellKg !== null ? { dumbbellKg: `${pairLabel(a.dumbbellKg, a.unit)} each. ${
      a.dumbbellKg > HEAVY_OVERHEAD_KG && a.experience !== 'regular' ? 'We’ll keep those low to begin with.' : 'That’s where we’ll start.'}` } : {}),
    ...(start.when ? { when: SAY.when[start.when] } : {}),
    ...(start.remind ? { remind: SAY.remind[start.remind] } : {}),
  };
}
