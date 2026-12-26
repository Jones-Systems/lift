// Onboarding V4: the 12 beats and the pure rules behind them. The first workout adapts to equipment, session
// length and the areas to go easy on, and every movement says whether it was kept or trimmed and why. The week
// builder recommends rest between strength days. No account until the last beat; nothing is sent anywhere.
import type { FigureMovement } from '../shared/illustration';
import { DAY_KEYS, DAY_NAMES, type DayKey } from '../shared/controls/model';

export const BEATS = [
  { id: 'welcome', label: 'Welcome' },
  { id: 'goal', label: 'Goal' },
  { id: 'start', label: 'Starting point' },
  { id: 'body', label: 'Go easy on' },
  { id: 'equipment', label: 'Equipment' },
  { id: 'time', label: 'Time' },
  { id: 'week', label: 'Your week' },
  { id: 'stage', label: 'Movements' },
  { id: 'first', label: 'First workout' },
  { id: 'practice', label: 'Practice' },
  { id: 'rhythm', label: 'Reminders' },
  { id: 'account', label: 'Save your plan' },
] as const;

export type BeatId = (typeof BEATS)[number]['id'];
export const BEAT_IDS: readonly BeatId[] = BEATS.map((beat) => beat.id);

export type Goal = 'everyday' | 'joints' | 'keepUp' | 'muscle' | 'comeback';
export type StartingPoint = 'new' | 'returning' | 'regular';
export type EaseArea = 'knees' | 'back' | 'shoulders' | 'wrists' | 'hips' | 'balance';
export type Equipment = 'dumbbells' | 'kettlebell' | 'bands' | 'bench' | 'gym' | 'body';
export type SessionMinutes = 20 | 30 | 45;
export type Reminder = 'morning' | 'evening' | 'none';

export type Answers = Readonly<{
  goal: Goal | null;
  start: StartingPoint | null;
  ease: readonly EaseArea[];
  /** True once "Nothing right now" is chosen, so an empty `ease` is an answer rather than a skip. */
  easeNone: boolean;
  equipment: readonly Equipment[];
  minutes: SessionMinutes;
  days: readonly DayKey[];
  reminder: Reminder | null;
}>;

export const INITIAL_ANSWERS: Answers = {
  goal: null,
  start: null,
  ease: [],
  easeNone: false,
  equipment: ['dumbbells'],
  minutes: 30,
  days: ['mon', 'wed', 'fri'],
  reminder: null,
};

/** `means` is what a choice changes, shown once it is picked. */
export const GOALS: readonly { id: Goal; title: string; detail: string; means: string }[] = [
  { id: 'everyday', title: 'Everyday strength', detail: 'Stairs, groceries, getting up from the floor with ease.', means: 'You’ll do more standing up from low seats, carrying and steady stepping.' },
  { id: 'joints', title: 'Look after my joints and back', detail: 'Steady, controlled work that keeps you moving well.', means: 'You’ll do more slow, controlled reps for hips, knees and back.' },
  { id: 'keepUp', title: 'Keep up with the people I love', detail: 'Energy for grandkids, hikes and long days out.', means: 'You’ll do more leg work and carries, with a little more pace.' },
  { id: 'muscle', title: 'Build muscle and shape', detail: 'Progressive work with more sets as you grow.', means: 'You’ll do extra sets, with weight added in small, steady steps.' },
  { id: 'comeback', title: 'Come back after a break', detail: 'A gentle restart that rebuilds the habit first.', means: 'Your first weeks are short, then build up gently.' },
];

export const STARTS: readonly { id: StartingPoint; title: string; detail: string; means: string }[] = [
  { id: 'new', title: 'New to strength training', detail: 'We’ll teach each movement before adding weight.', means: 'Two sets of each movement while you learn.' },
  { id: 'returning', title: 'I’ve done some, not lately', detail: 'We’ll start lighter than you remember, on purpose.', means: 'Up to three sets, finishing each with plenty left.' },
  { id: 'regular', title: 'I train most weeks', detail: 'We’ll match your current loads after the first session.', means: 'Up to three sets, close to what you lift now.' },
];

export const EASE_AREAS: readonly { id: EaseArea; label: string }[] = [
  { id: 'knees', label: 'Knees' },
  { id: 'back', label: 'Lower back' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'wrists', label: 'Wrists' },
  { id: 'hips', label: 'Hips' },
  { id: 'balance', label: 'Balance' },
];

export const EQUIPMENT: readonly { id: Equipment; label: string }[] = [
  { id: 'dumbbells', label: 'Dumbbells' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'bands', label: 'Resistance bands' },
  { id: 'bench', label: 'Bench or sturdy chair' },
  { id: 'gym', label: 'A full gym' },
  { id: 'body', label: 'Just my body' },
];

export const SESSION_CHOICES: readonly { minutes: SessionMinutes; title: string; detail: string }[] = [
  { minutes: 20, title: '20 minutes', detail: 'Four movements, two sets each.' },
  { minutes: 30, title: '30 minutes', detail: 'Five movements, the full-body core.' },
  { minutes: 45, title: '45 minutes', detail: 'Seven movements with carries and core.' },
];

export const REMINDERS: readonly { id: Reminder; title: string; detail: string }[] = [
  { id: 'morning', title: 'Morning nudge', detail: '7:30 AM on training days.' },
  { id: 'evening', title: 'Evening nudge', detail: '5:30 PM on training days.' },
  { id: 'none', title: 'No reminders', detail: 'You’ll find your plan on Today.' },
];

/* ---------------- first workout ---------------- */

export type MoveStatus = 'kept' | 'trimmed';

export type PlannedMove = Readonly<{
  id: string;
  name: string;
  status: MoveStatus;
  /** "2 × 10 at a light dumbbell", or what replaced it. */
  dose: string;
  why: string;
  movement: FigureMovement;
}>;

type Base = { id: string; name: string; movement: FigureMovement; needs: readonly Equipment[]; priority: number; minMinutes: SessionMinutes };

/** The full plan, most essential first. `needs` lists any one piece of equipment that makes the loaded version possible. */
const BASE: readonly Base[] = [
  { id: 'squat', name: 'Goblet squat', movement: 'squat', needs: ['dumbbells', 'kettlebell', 'gym'], priority: 1, minMinutes: 20 },
  { id: 'hinge', name: 'Romanian deadlift', movement: 'hinge', needs: ['dumbbells', 'kettlebell', 'gym'], priority: 2, minMinutes: 20 },
  { id: 'push', name: 'Dumbbell floor press', movement: 'push', needs: ['dumbbells', 'gym'], priority: 3, minMinutes: 20 },
  { id: 'row', name: 'Supported row', movement: 'row', needs: ['dumbbells', 'kettlebell', 'bands', 'gym'], priority: 4, minMinutes: 20 },
  { id: 'calf', name: 'Standing calf raise', movement: 'calf', needs: [], priority: 5, minMinutes: 30 },
  { id: 'carry', name: 'Farmer carry', movement: 'stand', needs: ['dumbbells', 'kettlebell', 'gym'], priority: 6, minMinutes: 45 },
  { id: 'core', name: 'Dead bug', movement: 'side', needs: [], priority: 7, minMinutes: 45 },
];

function has(answers: Answers, item: Equipment): boolean {
  return answers.equipment.includes(item) || (item !== 'body' && answers.equipment.includes('gym'));
}

function loaded(answers: Answers, base: Base): boolean {
  return base.needs.length === 0 || base.needs.some((need) => has(answers, need));
}

function setsFor(answers: Answers): number {
  if (answers.minutes === 20) return 2;
  return answers.start === 'new' ? 2 : 3;
}

/**
 * Adapts the first workout to the answers. Movements that do not fit the session length are trimmed (with the
 * reason); movements kept are adjusted for equipment and the areas to go easy on, and say how.
 */
export function adaptFirstWorkout(answers: Answers): { moves: PlannedMove[]; kept: number; minutes: SessionMinutes; sets: number } {
  const sets = setsFor(answers);
  const moves = BASE.map((base): PlannedMove => {
    if (base.minMinutes > answers.minutes) {
      return {
        id: base.id, name: base.name, movement: base.movement, status: 'trimmed', dose: 'Not today',
        why: `Trimmed to fit ${answers.minutes} minutes. It returns when a session has room.`,
      };
    }
    const reps = base.id === 'carry' ? '30 steps' : base.id === 'calf' ? '12' : '10';
    let name = base.name;
    let why = 'Kept: a core pattern for everyday strength.';
    let tool = loaded(answers, base) ? (base.needs.length ? (answers.equipment.includes('kettlebell') && !answers.equipment.includes('dumbbells') ? 'a light kettlebell' : 'light dumbbells') : 'body weight') : 'body weight';
    if (!loaded(answers, base)) {
      const alt: Record<string, string> = { squat: 'Sit-to-stand', hinge: 'Hip hinge with a broomstick', push: 'Incline push-up', carry: 'Suitcase march' };
      name = alt[base.id] ?? name;
      why = `Kept as ${name.toLowerCase()}: no ${base.needs.includes('dumbbells') ? 'dumbbells' : 'weights'} needed.`;
    }
    if (base.id === 'row' && !loaded(answers, base)) {
      name = 'Towel row on a door';
      why = 'Kept as a towel row: a sturdy door does the work of a weight.';
    }
    if (base.id === 'row' && answers.equipment.includes('bands') && !answers.equipment.includes('dumbbells') && !answers.equipment.includes('gym')) {
      name = 'Band row';
      tool = 'a medium band';
      why = 'Kept as a band row: your band gives the same pull.';
    }
    if (base.id === 'squat' && answers.ease.includes('knees')) {
      name = has(answers, 'bench') ? 'Box squat to a bench' : 'Box squat to a chair';
      why = 'Kept, to a box: touching a seat keeps the depth knee-friendly.';
    }
    if (base.id === 'hinge' && answers.ease.includes('back')) {
      name = 'Hip hinge drill';
      tool = 'no weight at first';
      why = 'Kept as a drill: we teach the hinge before loading the lower back.';
    }
    if (base.id === 'push' && (answers.ease.includes('shoulders') || answers.ease.includes('wrists'))) {
      name = loaded(answers, base) ? 'Neutral-grip floor press' : 'Incline push-up on a counter';
      why = answers.ease.includes('wrists') ? 'Kept, palms facing in: easier on the wrists.' : 'Kept with palms facing in and a shorter range for the shoulders.';
    }
    if (base.id === 'calf' && answers.ease.includes('balance')) {
      name = 'Supported calf raise';
      why = 'Kept with a hand on the wall for steady balance.';
    }
    return { id: base.id, name, movement: base.movement, status: 'kept', dose: `${sets} × ${reps} with ${tool}`, why };
  });
  return { moves, kept: moves.filter((m) => m.status === 'kept').length, minutes: answers.minutes, sets };
}

/* ---------------- week builder ---------------- */

export type WeekCell = Readonly<{ day: DayKey; kind: 'strength' | 'rest' | 'walk'; note?: string }>;

/** The ribbon: strength on chosen days, an easy walk the day after a strength day, rest otherwise. */
export function weekRibbon(days: readonly DayKey[]): WeekCell[] {
  return DAY_KEYS.map((day, index) => {
    if (days.includes(day)) return { day, kind: 'strength' };
    const yesterday = DAY_KEYS[(index + 6) % 7];
    return days.includes(yesterday) ? { day, kind: 'walk', note: 'Easy walk' } : { day, kind: 'rest' };
  });
}

/** Plain advice for the chosen days, or null when the week looks balanced. */
export function weekAdvice(days: readonly DayKey[]): string | null {
  if (days.length === 0) return 'Pick at least one day. Two or three is a strong start.';
  if (days.length > 4) return `${days.length} days is a lot to start with. Three leaves room to recover, and you can add more later.`;
  const sorted = DAY_KEYS.filter((day) => days.includes(day));
  for (let i = 0; i < sorted.length; i += 1) {
    const a = DAY_KEYS.indexOf(sorted[i]);
    const b = DAY_KEYS.indexOf(sorted[(i + 1) % sorted.length]);
    if (sorted.length > 1 && (b - a + 7) % 7 === 1) {
      return `${DAY_NAMES[sorted[i]]} and ${DAY_NAMES[sorted[(i + 1) % sorted.length]]} are back to back. That’s fine; the second will be lighter.`;
    }
  }
  return null;
}

export function weeklyMinutes(answers: Answers): number {
  return answers.days.length * answers.minutes;
}

/** Whether Continue is available on a beat, and why not. */
export function beatReady(beat: BeatId, answers: Answers): { ready: boolean; reason?: string } {
  switch (beat) {
    case 'goal': return answers.goal ? { ready: true } : { ready: false, reason: 'Choose what matters most to continue.' };
    case 'start': return answers.start ? { ready: true } : { ready: false, reason: 'Choose where you’re starting from.' };
    case 'body': return answers.ease.length || answers.easeNone ? { ready: true } : { ready: false, reason: 'Choose an area, or “Nothing right now”.' };
    case 'equipment': return answers.equipment.length ? { ready: true } : { ready: false, reason: 'Choose at least one, even “Just my body”.' };
    case 'week': return answers.days.length ? { ready: true } : { ready: false, reason: 'Pick at least one training day.' };
    case 'rhythm': return answers.reminder ? { ready: true } : { ready: false, reason: 'Choose a reminder, or none.' };
    default: return { ready: true };
  }
}

export function toggle<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}

/** Choosing "Just my body" clears the weights; choosing a weight clears "Just my body". */
export function toggleEquipment(list: readonly Equipment[], item: Equipment): Equipment[] {
  if (item === 'body') return list.includes('body') ? [] : ['body'];
  return toggle(list.filter((value) => value !== 'body'), item);
}
