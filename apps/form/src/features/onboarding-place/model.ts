// What the place knows: the moments of the day, the answers, and the pure rules that turn answers into a week and
// a first workout with a reason for every choice. The answers keep the current onboarding's keys (goals,
// experience, days, minutes, areas and the "new, severe or getting worse" check). Nothing is saved or sent.
import {
  AREAS, EXPERIENCE, GOALS, KG_PER_LB, MAX_GOALS, areasPhrase, type InjuryArea,
} from '../onboarding/model';
import { spreadWeekdays, type TrainingDays, type SessionMinutes, type Weekday } from '../onboarding/flow';
import type { Look } from './paletteTokens';

export { AREAS, EXPERIENCE, GOALS, MAX_GOALS, KG_PER_LB };
export type { InjuryArea, TrainingDays, SessionMinutes, Weekday };

/* ---------------- the day ---------------- */

export const STEPS = [
  { id: 'welcome', name: 'First light', hour: 5.8 },
  { id: 'light', name: 'The light', hour: 6.8 },
  { id: 'hopes', name: 'Your hopes', hour: 7.8 },
  { id: 'trail', name: 'Where you are', hour: 9.2 },
  { id: 'week', name: 'Your week', hour: 10.6 },
  { id: 'place', name: 'Your place', hour: 12 },
  { id: 'gear', name: 'What’s there', hour: 13.4 },
  { id: 'gentle', name: 'Go gently', hour: 14.6 },
  { id: 'you', name: 'About you', hour: 16 },
  { id: 'plan', name: 'Your plan', hour: 17.8 },
  { id: 'keep', name: 'Keep it', hour: 19.2 },
  { id: 'evening', name: 'When you’re ready', hour: 20.4 },
] as const;
export type StepId = (typeof STEPS)[number]['id'];
export const STEP_IDS: readonly StepId[] = STEPS.map((s) => s.id);
/** Sub-moments of "Go gently" that a link can open directly. */
export const SUB_STATES = ['gentle-check', 'gentle-rest'] as const;

/* ---------------- answers ---------------- */

export type GoalKey = (typeof GOALS)[number]['key'];
export type Experience = (typeof EXPERIENCE)[number]['value'];
export type Place = 'home' | 'outside' | 'gym';
export type GearId = 'chair' | 'bands' | 'dumbbells' | 'kettlebell' | 'bench' | 'barbell' | 'machines';
export type Unit = 'kg' | 'lb';

export type Answers = Readonly<{
  look: Look | null;
  goals: readonly GoalKey[];
  experience: Experience | null;
  days: readonly Weekday[];
  minutes: SessionMinutes;
  place: Place | null;
  gear: readonly GearId[];
  /** True once "Nothing, just me" is chosen, so an empty shelf is an answer. */
  gearNone: boolean;
  areas: readonly InjuryArea[];
  areasNone: boolean;
  areasSkipped: boolean;
  worsening: 'no' | 'yes' | 'unsure' | null;
  age: number | null;
  weightKg: number | null;
  unit: Unit;
  start: 'tomorrow' | 'today' | 'later' | null;
  nudge: boolean;
  /** Chosen swaps, by movement slot. */
  swaps: Readonly<Partial<Record<Slot, MoveId>>>;
}>;

export const FIRST_ANSWERS: Answers = {
  look: null, goals: [], experience: null, days: [1, 3, 5], minutes: 35, place: null, gear: [], gearNone: false,
  areas: [], areasNone: false, areasSkipped: false, worsening: null, age: null, weightKg: null, unit: 'lb',
  start: null, nudge: false, swaps: {},
};
/** What a reviewer sees when a link opens a later moment directly. */
export const SAMPLE_ANSWERS: Answers = {
  ...FIRST_ANSWERS, look: 'soft', goals: ['keep-up-family', 'independent'], experience: 'returning', place: 'home',
  gear: ['chair', 'dumbbells', 'bands'], areas: ['knee'], worsening: 'no', age: 58, weightKg: 74,
};

export const PLACES: readonly { id: Place; title: string; detail: string }[] = [
  { id: 'home', title: 'At home', detail: 'A bit of floor is plenty' },
  { id: 'outside', title: 'Outside', detail: 'A garden, a park, a path' },
  { id: 'gym', title: 'At a gym', detail: 'Racks, machines and mirrors' },
];

export const GEAR: Readonly<Record<GearId, { label: string; note: string }>> = {
  chair: { label: 'Sturdy chair', note: 'A sturdy chair, for sitting, standing and steadying.' },
  bench: { label: 'Bench', note: 'A bench, for steps, presses and rows.' },
  bands: { label: 'Bands', note: 'Bands, for pulling without weights.' },
  dumbbells: { label: 'Dumbbells', note: 'Dumbbells, light ones first.' },
  kettlebell: { label: 'Kettlebell', note: 'A kettlebell, for lifting from the hips.' },
  barbell: { label: 'Barbell', note: 'A barbell, waiting on its rack.' },
  machines: { label: 'Machines', note: 'A cable machine, for smooth pulls.' },
};
export const GEAR_FOR: Readonly<Record<Place, readonly GearId[]>> = {
  home: ['chair', 'bands', 'dumbbells', 'kettlebell', 'bench', 'barbell'],
  outside: ['bench', 'bands', 'dumbbells', 'kettlebell'],
  gym: ['dumbbells', 'machines', 'barbell', 'bench', 'kettlebell', 'bands'],
};

/** Weights are the only answer that uses body weight, so it is asked only when one is in the room. */
export function usesWeight(a: Pick<Answers, 'gear'>): boolean {
  return a.gear.some((g) => g === 'dumbbells' || g === 'kettlebell' || g === 'barbell' || g === 'machines');
}

export function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((v) => v !== item) : [...list, item];
}

/** Changing place keeps the gear that the new place can hold. */
export function withPlace(a: Answers, place: Place): Answers {
  return { ...a, place, gear: a.gear.filter((g) => GEAR_FOR[place].includes(g)), swaps: {} };
}

export function daysFor(count: TrainingDays): Weekday[] {
  return spreadWeekdays(count, 1);
}

/** Whether the way on is open, and a kind word about what is missing when it is not. */
export function ready(step: StepId, a: Answers, check: boolean): { ok: true } | { ok: false; hint: string } {
  const no = (hint: string) => ({ ok: false as const, hint });
  switch (step) {
    case 'hopes': return a.goals.length ? { ok: true } : no('Pick at least one');
    case 'trail': return a.experience ? { ok: true } : no('Pick your spot');
    case 'week': return a.days.length >= 2 ? { ok: true } : no('Light at least two days');
    case 'place': return a.place ? { ok: true } : no('Pick a place');
    case 'gear': return a.gear.length || a.gearNone ? { ok: true } : no('Tap what you have');
    case 'gentle':
      if (check) return a.worsening ? { ok: true } : no('Pick the closest answer');
      return a.areas.length || a.areasNone ? { ok: true } : no('Tap any that fit');
    default: return { ok: true };
  }
}

/* ---------------- movements ---------------- */

export type ClipId =
  | 'squat' | 'chair-squat' | 'hinge' | 'push-up' | 'raised-push-up' | 'wall-push-up' | 'press' | 'row' | 'band-row' | 'back-squeeze'
  | 'calf-raise' | 'march' | 'carry' | 'bridge' | 'bird-dog' | 'step-up' | 'stretch' | 'stand';
/** What the figure holds or uses while it moves. */
export type Prop = 'none' | 'dumbbells' | 'kettlebell' | 'barbell' | 'band' | 'cable';
export type Support = 'none' | 'chair' | 'bench' | 'wall';

export type Slot = 'legs' | 'hips' | 'push' | 'pull' | 'steady' | 'carry' | 'core';
export type MoveId =
  | 'sit-stand' | 'squat' | 'goblet' | 'step-up' | 'back-squat' | 'hinge' | 'rdl' | 'bridge' | 'wall-push' | 'raised-push' | 'push-up' | 'press'
  | 'squeeze' | 'band-row' | 'row' | 'cable-row' | 'calf' | 'march' | 'carry' | 'bird-dog';

type Move = Readonly<{
  id: MoveId; slot: Slot; name: string; clip: ClipId;
  /** Any one of these makes it possible; empty means nothing is needed. */
  needs: readonly GearId[];
  /** Areas this movement loads; a "go gently" area prefers another choice. */
  loads: readonly InjuryArea[];
  /** Best for: 1 gentlest … 3 most demanding. */
  level: 1 | 2 | 3;
  cues: readonly [string, string, string];
  unit?: 'steps' | 'each side';
}>;

/** In each slot, the gentlest choice first. */
export const MOVES: readonly Move[] = [
  { id: 'sit-stand', slot: 'legs', name: 'Sit to stand', clip: 'chair-squat', needs: ['chair', 'bench'], loads: [], level: 1,
    cues: ['Feet under your knees, chest tall.', 'Lean forward a little and push the floor away.', 'Sit back down slowly, all the way.'] },
  { id: 'squat', slot: 'legs', name: 'Easy squat', clip: 'squat', needs: [], loads: ['knee', 'ankle-foot'], level: 2,
    cues: ['Feet about shoulder width.', 'Sit down between your heels, only as low as feels good.', 'Push the floor away to stand.'] },
  { id: 'goblet', slot: 'legs', name: 'Goblet squat', clip: 'squat', needs: ['dumbbells', 'kettlebell'], loads: ['knee', 'ankle-foot', 'hip'], level: 2,
    cues: ['Hold the weight close to your chest.', 'Sit down between your heels.', 'Stand up tall and breathe out.'] },
  { id: 'step-up', slot: 'legs', name: 'Step-up', clip: 'step-up', needs: ['bench'], loads: ['knee', 'hip', 'ankle-foot'], level: 2, unit: 'each side',
    cues: ['Whole foot on the step.', 'Lean in a little and stand up through that leg.', 'Lower yourself back down quietly.'] },
  { id: 'back-squat', slot: 'legs', name: 'Barbell squat', clip: 'squat', needs: ['barbell'], loads: ['knee', 'lower-back', 'hip', 'ankle-foot', 'shoulder'], level: 3,
    cues: ['Bar settled across your upper back.', 'Big breath, then sit down between your heels.', 'Drive up evenly through both feet.'] },
  { id: 'bridge', slot: 'hips', name: 'Lying hip raise', clip: 'bridge', needs: [], loads: [], level: 1,
    cues: ['Lie down, knees bent, feet flat.', 'Press your feet down and lift your hips.', 'Pause, then lower slowly.'] },
  { id: 'hinge', slot: 'hips', name: 'Hip hinge', clip: 'hinge', needs: [], loads: ['lower-back'], level: 1,
    cues: ['Soft knees, hands on your thighs.', 'Send your hips straight back.', 'Stand tall by squeezing your seat.'] },
  { id: 'rdl', slot: 'hips', name: 'Romanian deadlift', clip: 'hinge', needs: ['dumbbells', 'kettlebell', 'barbell'], loads: ['lower-back', 'hip'], level: 2,
    cues: ['Weight close to your legs.', 'Send your hips back, back long.', 'Stand tall by squeezing your seat.'] },
  { id: 'wall-push', slot: 'push', name: 'Wall push-up', clip: 'wall-push-up', needs: [], loads: [], level: 1,
    cues: ['Hands on the wall at chest height.', 'Bend your elbows and lean in slowly.', 'Press the wall away.'] },
  { id: 'raised-push', slot: 'push', name: 'Raised push-up', clip: 'raised-push-up', needs: ['bench', 'chair'], loads: ['shoulder', 'elbow-wrist'], level: 2,
    cues: ['Hands on the edge, body in one long line.', 'Lower your chest towards the edge.', 'Press away and breathe out.'] },
  { id: 'push-up', slot: 'push', name: 'Push-up', clip: 'push-up', needs: [], loads: ['shoulder', 'elbow-wrist', 'neck'], level: 3,
    cues: ['Hands under your shoulders.', 'Lower with your body in one line.', 'Press the floor away.'] },
  { id: 'press', slot: 'push', name: 'Overhead press', clip: 'press', needs: ['dumbbells', 'kettlebell'], loads: ['shoulder', 'neck', 'upper-back', 'elbow-wrist'], level: 2,
    cues: ['Weights at your shoulders.', 'Press up until your arms are long.', 'Lower slowly to your shoulders.'] },
  { id: 'squeeze', slot: 'pull', name: 'Standing back squeeze', clip: 'back-squeeze', needs: [], loads: [], level: 1,
    cues: ['Stand tall, arms out in front.', 'Pull your elbows back past your ribs.', 'Squeeze your shoulder blades, then reach again.'] },
  { id: 'band-row', slot: 'pull', name: 'Band row', clip: 'band-row', needs: ['bands'], loads: [], level: 1,
    cues: ['Loop the band round something solid.', 'Pull your elbows back past your ribs.', 'Let your arms go long slowly.'] },
  { id: 'cable-row', slot: 'pull', name: 'Cable row', clip: 'band-row', needs: ['machines'], loads: [], level: 1,
    cues: ['Stand tall and hold the handles.', 'Pull your elbows back past your ribs.', 'Let your arms go long slowly.'] },
  { id: 'row', slot: 'pull', name: 'Bent-over row', clip: 'row', needs: ['dumbbells', 'kettlebell', 'barbell'], loads: ['lower-back'], level: 2,
    cues: ['Hips back, back long.', 'Pull the weight towards your pocket.', 'Lower it slowly.'] },
  { id: 'march', slot: 'steady', name: 'Standing march', clip: 'march', needs: [], loads: ['hip'], level: 1, unit: 'each side',
    cues: ['Stand tall, near a wall if you like.', 'Lift one knee, pause, then switch.', 'Keep your body still as you change legs.'] },
  { id: 'calf', slot: 'steady', name: 'Calf raise', clip: 'calf-raise', needs: [], loads: ['ankle-foot'], level: 1,
    cues: ['Fingertips on a wall for balance.', 'Rise onto the balls of your feet.', 'Lower slowly until your heels land.'] },
  { id: 'carry', slot: 'carry', name: 'Easy carry', clip: 'carry', needs: ['dumbbells', 'kettlebell'], loads: ['elbow-wrist', 'shoulder'], level: 2, unit: 'steps',
    cues: ['A weight in each hand, shoulders down.', 'Walk slowly and stand tall.', 'Put them down with your legs.'] },
  { id: 'bird-dog', slot: 'core', name: 'Reach and balance', clip: 'bird-dog', needs: [], loads: ['elbow-wrist', 'knee'], level: 1, unit: 'each side',
    cues: ['On hands and knees, back flat.', 'Reach one arm and the other leg long.', 'Pause, then switch slowly.'] },
];
const BY_ID = Object.fromEntries(MOVES.map((m) => [m.id, m])) as Record<MoveId, Move>;

/* ---------------- first workout ---------------- */

export type PlannedSet = Readonly<{ reps: number; kg: number | null }>;
export type PlannedMove = Readonly<{
  slot: Slot; id: MoveId; name: string; clip: ClipId; prop: Prop; support: Support; sets: readonly PlannedSet[]; unit?: 'steps' | 'each side';
  cues: readonly string[];
  /** One plain sentence tying this choice to an answer. */
  why: string;
  others: readonly { id: MoveId; name: string }[];
}>;
export type FirstWorkout = Readonly<{
  name: string; moves: readonly PlannedMove[]; minutes: SessionMinutes; warmupMinutes: number; restSeconds: number;
  /** "Built around your answers" lines, strongest first. */
  reasons: readonly string[];
  /** Areas whose loading movements were left out until they have been checked. */
  heldBack: string | null;
}>;

const ORDER: readonly Slot[] = ['legs', 'pull', 'hips', 'push', 'steady', 'core', 'carry'];
/** How many movements fit, warm-up and rests included. */
const COUNT: Readonly<Record<SessionMinutes, number>> = { 20: 4, 35: 5, 45: 6, 60: 7 };
const TOP_LEVEL: Readonly<Record<Experience, number>> = { new: 1, returning: 2, regular: 3 };

function possible(m: Move, a: Answers): boolean {
  return m.needs.length === 0 || m.needs.some((g) => a.gear.includes(g));
}
/** True when the answers ask for a pause on an area until a clinician has seen it. */
export function onHold(a: Answers): boolean {
  return a.areas.length > 0 && (a.worsening === 'yes' || a.worsening === 'unsure');
}

/** "your knee and hip"; an area we can't name stays "what you told us about". */
export function areaWords(areas: readonly InjuryArea[]): string {
  const named = areas.filter((area) => area !== 'other');
  return named.length ? `your ${areasPhrase(named)}` : 'what you told us about';
}

/** Never offers a movement that loads an area the person named. An unnamed worry on hold keeps to the gentlest. */
function choicesFor(slot: Slot, a: Answers): Move[] {
  const gentlest = onHold(a) && a.areas.includes('other');
  return MOVES.filter((m) => m.slot === slot && possible(m, a) && !m.loads.some((area) => a.areas.includes(area)) && (!gentlest || m.level === 1));
}

function pick(slot: Slot, a: Answers): { move: Move; others: Move[] } | null {
  const choices = choicesFor(slot, a);
  if (!choices.length) return null;
  const top = TOP_LEVEL[a.experience ?? 'new'];
  const asked = a.swaps[slot];
  const fit = choices.filter((m) => m.level <= top);
  // Prefer something that uses what is in the room, at the level that fits.
  const best = [...(fit.length ? fit : choices)].sort((x, y) => (y.needs.length ? 1 : 0) - (x.needs.length ? 1 : 0) || y.level - x.level)[0];
  const move = choices.find((m) => m.id === asked) ?? best;
  return { move, others: choices.filter((m) => m.id !== move.id) };
}

const LIGHT_KG: Partial<Record<MoveId, readonly [number, number, number]>> = {
  goblet: [4, 6, 12], 'back-squat': [20, 20, 30], rdl: [4, 6, 12], press: [2, 3, 6], row: [3, 5, 10], 'cable-row': [5, 10, 20], carry: [4, 6, 12],
};
/** A deliberately light first weight, per hand for dumbbells, from experience and (when given) body weight. */
function firstKg(m: Move, a: Answers, prop: Prop): number | null {
  const row = LIGHT_KG[m.id];
  if (!row) return null;
  if (prop === 'barbell') return a.experience === 'regular' ? 30 : 20;
  const base = row[TOP_LEVEL[a.experience ?? 'new'] - 1];
  const size = a.weightKg === null ? 0 : a.weightKg < 60 ? -1 : a.weightKg > 90 ? 1 : 0;
  return Math.max(2, base + size);
}

function propFor(m: Move, a: Answers): Prop {
  const has = (g: GearId) => m.needs.includes(g) && a.gear.includes(g);
  if (m.id === 'back-squat') return 'barbell';
  if (has('dumbbells')) return 'dumbbells';
  if (has('kettlebell')) return 'kettlebell';
  if (has('barbell')) return 'barbell';
  if (has('bands')) return 'band';
  if (has('machines')) return 'cable';
  return 'none';
}
function supportFor(m: Move, a: Answers): Support {
  if (m.clip === 'wall-push-up' || m.clip === 'calf-raise') return 'wall';
  if (m.needs.includes('chair') || m.needs.includes('bench')) return a.gear.includes('bench') && (m.clip === 'step-up' || !a.gear.includes('chair')) ? 'bench' : 'chair';
  return 'none';
}

const GOAL_LINE: Readonly<Record<GoalKey, Partial<Record<Slot, string>>>> = {
  'less-pain': { hips: 'Strong hips help you do more of what you want.', pull: 'Here for steady, easy posture work.', core: 'Slow and steady, for a body that feels sure of itself.' },
  stronger: { legs: 'The big one for getting stronger.', pull: 'A big, simple pull for getting stronger.', push: 'A big, simple push for getting stronger.' },
  'keep-up-family': { legs: 'This is getting down to the floor and back up.', carry: 'This is shopping bags and sleepy children.', hips: 'This is lifting something heavy off the ground.' },
  independent: { legs: 'This is getting out of a chair, easily.', steady: 'Here for balance and stairs.', core: 'Here for balance.' },
  'build-muscle': { legs: 'Your biggest muscles, first.', push: 'For chest, shoulders and arms.', pull: 'For your back and arms.' },
};
const SLOT_LINE: Readonly<Record<Slot, string>> = {
  legs: 'Legs first, while you feel fresh.', hips: 'Hips do the heavy lifting in daily life.', push: 'One push, to balance the pull.', pull: 'One pull, to balance the push.',
  steady: 'A steady moment to finish on.', carry: 'Strength you can feel on the way home.', core: 'Slow and steady, for your middle.',
};

function whyFor(m: Move, a: Answers): string {
  const loaded = MOVES.filter((o) => o.slot === m.slot && possible(o, a) && o.id !== m.id && o.loads.some((area) => a.areas.includes(area)));
  if (loaded.length) {
    const areas = a.areas.filter((area) => loaded.some((o) => o.loads.includes(area)));
    return `Chosen to go easy on ${areaWords(areas)}.`;
  }
  for (const goal of a.goals) {
    const line = GOAL_LINE[goal][m.slot];
    if (line) return line;
  }
  return SLOT_LINE[m.slot];
}

export function restSecondsFor(a: Pick<Answers, 'age' | 'experience'>): number {
  return (a.age !== null && a.age >= 60 ? 90 : 60) + (a.experience === 'new' ? 15 : 0);
}
export function warmupMinutesFor(a: Pick<Answers, 'age'>): number {
  return a.age !== null && a.age >= 50 ? 6 : 4;
}

function setsFor(m: Move, a: Answers, prop: Prop): PlannedSet[] {
  const count = a.minutes === 20 || a.experience === 'new' ? 2 : 3;
  const kg = firstKg(m, a, prop);
  const reps = m.unit === 'steps' ? 30 : m.unit === 'each side' ? 6 : m.level === 1 ? 10 : 8;
  return Array.from({ length: count }, (_, i): PlannedSet => {
    // The first set is a rehearsal; later sets ask for a little more weight or a couple more reps.
    if (kg === null) return { reps: m.unit === 'steps' ? reps : reps - (i === 0 ? 2 : 0), kg: null };
    const step = prop === 'barbell' ? 5 : 1;
    return { reps: m.unit === 'steps' ? reps : i === 0 ? reps + 2 : reps, kg: i === 0 ? kg : kg + step };
  });
}

export function buildFirstWorkout(a: Answers): FirstWorkout {
  const moves: PlannedMove[] = [];
  for (const slot of ORDER) {
    if (moves.length >= COUNT[a.minutes]) break;
    const found = pick(slot, a);
    if (!found) continue;
    const { move, others } = found;
    const prop = propFor(move, a);
    moves.push({
      slot, id: move.id, name: move.name, clip: move.clip, prop, support: supportFor(move, a), sets: setsFor(move, a, prop), unit: move.unit,
      cues: move.cues, why: whyFor(move, a), others: others.map((m) => ({ id: m.id, name: m.name })),
    });
  }
  const reasons: string[] = [];
  if (a.goals.length) reasons.push(`You want to ${GOALS.find((g) => g.key === a.goals[0])?.echo ?? 'get stronger'}, so ${moves[0]?.name.toLowerCase() ?? 'an easy start'} comes first.`);
  if (a.areas.length) reasons.push(`Every move goes easy on ${areaWords(a.areas)}.`);
  reasons.push(a.experience === 'regular' ? 'You train most weeks, so there are three sets of most things.' : a.experience === 'returning' ? 'You’re coming back to it, so it starts lighter than you remember.' : 'You’re new to it, so there are two sets and plenty of rest.');
  reasons.push(a.gear.length ? `It only uses what you have ${a.place === 'gym' ? 'at the gym' : a.place === 'outside' ? 'outside' : 'at home'}.` : 'It needs nothing but you.');
  reasons.push(`It fits ${a.minutes} minutes, with a ${warmupMinutesFor(a)}-minute warm-up.`);
  return {
    name: a.minutes === 20 ? 'Short and steady' : 'Whole body, easy start', moves, minutes: a.minutes, warmupMinutes: warmupMinutesFor(a),
    restSeconds: restSecondsFor(a), reasons, heldBack: onHold(a) ? areaWords(a.areas) : null,
  };
}

/* ---------------- words ---------------- */

export const DAY_NAMES: Readonly<Record<Weekday, string>> = { 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday', 7: 'Sunday' };

export function loadText(kg: number | null, unit: Unit, prop: Prop): string {
  if (kg === null) return prop === 'band' ? 'Light band' : 'Bodyweight';
  return unit === 'kg' ? `${kg} kg` : `${Math.max(5, Math.round(kg / KG_PER_LB / 5) * 5)} lb`;
}
export function repsText(set: PlannedSet, unit?: 'steps' | 'each side'): string {
  return unit === 'steps' ? `${set.reps} steps` : unit === 'each side' ? `${set.reps} each side` : `${set.reps} reps`;
}
export function doseText(m: PlannedMove, unit: Unit): string {
  const last = m.sets[m.sets.length - 1];
  return `${m.sets.length} sets · ${repsText(last, m.unit)} · ${loadText(last.kg, unit, m.prop)}`;
}
export function nextDay(days: readonly Weekday[], today: Weekday): Weekday {
  for (let i = 1; i <= 7; i += 1) {
    const day = (((today - 1 + i) % 7) + 1) as Weekday;
    if (days.includes(day)) return day;
  }
  return 1;
}
