// Fictional, deterministic fixtures for the precision controls. Nothing here is real user data: the history is
// generated from a fixed pattern ending on the caller's "today", so every direction can show a ledger that matches
// its own calendar.
import { addDays, dayNumber, weekdayOf, type BodyweightEntry, type LoggedSet, type LoggedWorkout, type ScheduledItem, type WeightUnit } from './model';

type Lift = { exercise: string; kg: number; growKg: number; capKg: number; lb: number; growLb: number; capLb: number; sets: number };

const LIFTS: readonly Lift[] = [
  { exercise: 'Goblet squat', kg: 10, growKg: 1, capKg: 24, lb: 20, growLb: 2.5, capLb: 50, sets: 3 },
  { exercise: 'Dumbbell floor press', kg: 8, growKg: 1, capKg: 18, lb: 15, growLb: 2.5, capLb: 40, sets: 3 },
  { exercise: 'Supported row', kg: 10, growKg: 1, capKg: 20, lb: 20, growLb: 2.5, capLb: 45, sets: 3 },
  { exercise: 'Romanian deadlift', kg: 12, growKg: 1, capKg: 28, lb: 25, growLb: 2.5, capLb: 60, sets: 3 },
  { exercise: 'Standing calf raise', kg: 0, growKg: 0, capKg: 0, lb: 0, growLb: 0, capLb: 0, sets: 2 },
];

const TITLES = ['Full-body strength', 'Lower-body focus', 'Upper-body focus'] as const;
/** The ledger's shortest range ("4 weeks"), which a direction's own records fill. */
const RECENT_WINDOW_DAYS = 28;
const WEEKS = 60;
/** Session days within each week (Mon, Wed, Fri). */
const SESSION_OFFSETS = [0, 2, 4] as const;

function mondayOnOrBefore(iso: string): string {
  const weekday = weekdayOf(iso);
  return addDays(iso, -((weekday + 6) % 7));
}

/** About 14 months of three-a-week sessions ending on `today`, with realistic gaps and slow progression. */
export function ledgerHistory(today: string, unit: WeightUnit): LoggedWorkout[] {
  const firstMonday = addDays(mondayOnOrBefore(today), -(WEEKS - 1) * 7);
  const out: LoggedWorkout[] = [];
  for (let week = 0; week < WEEKS; week += 1) {
    // A quiet week every so often (travel, a cold); never the current week.
    if (week % 13 === 7 && week < WEEKS - 1) continue;
    SESSION_OFFSETS.forEach((offset, session) => {
      if ((week * 3 + session) % 7 === 5) return;
      const date = addDays(firstMonday, week * 7 + offset);
      if (dayNumber(date) > dayNumber(today)) return;
      const step = Math.floor(week / 4);
      const sets: LoggedSet[] = [];
      for (const lift of LIFTS) {
        const base = unit === 'kg' ? lift.kg : lift.lb;
        const grow = unit === 'kg' ? lift.growKg : lift.growLb;
        const cap = unit === 'kg' ? lift.capKg : lift.capLb;
        const weight = Math.min(cap, base + step * grow);
        for (let n = 0; n < lift.sets; n += 1) {
          const reps = lift.kg === 0 ? 12 : 8 + ((week + session + n) % 3) * 2;
          sets.push({ exercise: lift.exercise, reps, weight });
        }
      }
      out.push({ id: `log-${date}`, date, title: TITLES[session], minutes: 31 + ((week + session) % 4) * 2, sets });
    });
  }
  return out.sort((a, b) => dayNumber(b.date) - dayNumber(a.date));
}

/**
 * A direction's own recent workouts on top of the generated older history, so the ledger's 4-week numbers match
 * the screen around it: the recent records own the last four weeks (and anything after their first date).
 */
export function ledgerWithRecent(today: string, unit: WeightUnit, recent: readonly LoggedWorkout[]): LoggedWorkout[] {
  if (!recent.length) return ledgerHistory(today, unit);
  const cutoff = Math.min(dayNumber(today) - RECENT_WINDOW_DAYS + 1, ...recent.map((workout) => dayNumber(workout.date)));
  const older = ledgerHistory(today, unit).filter((workout) => dayNumber(workout.date) < cutoff);
  return [...recent, ...older].sort((a, b) => dayNumber(b.date) - dayNumber(a.date));
}

/** Weekly weigh-ins drifting gently down with small, honest wobble. */
export function bodyweightHistory(today: string, unit: WeightUnit): BodyweightEntry[] {
  const start = unit === 'kg' ? 84 : 185;
  const drift = unit === 'kg' ? 0.045 : 0.1;
  const wobble = unit === 'kg' ? 0.15 : 0.3;
  return Array.from({ length: WEEKS }, (_, week) => {
    const date = addDays(today, -(WEEKS - 1 - week) * 7);
    const weight = start - week * drift + (((week * 7) % 5) - 2) * wobble;
    return { date, weight: Number(weight.toFixed(1)) };
  });
}

/** A fictional week for the Reschedule sheet; `strength-fri` is the session being moved. */
export const rescheduleWeek: readonly ScheduledItem[] = [
  { id: 'strength-mon', day: 'mon', title: 'Full-body strength', duration: 35, time: { kind: 'period', period: 'morning' }, kind: 'strength' },
  { id: 'walk-tue', day: 'tue', title: 'Easy walk', duration: 20, time: { kind: 'any' }, kind: 'walk' },
  { id: 'strength-wed', day: 'wed', title: 'Full-body strength', duration: 35, time: { kind: 'exact', minutes: 7 * 60 + 30 }, kind: 'strength' },
  { id: 'mobility-thu', day: 'thu', title: 'Mobility', duration: 15, time: { kind: 'exact', minutes: 7 * 60 }, kind: 'mobility' },
  { id: 'physio-thu', day: 'thu', title: 'Physio appointment', duration: 45, time: { kind: 'exact', minutes: 8 * 60 }, kind: 'commitment' },
  { id: 'strength-fri', day: 'fri', title: 'Full-body strength', duration: 35, time: { kind: 'period', period: 'evening' }, kind: 'strength' },
  { id: 'walk-sat', day: 'sat', title: 'Long walk', duration: 45, time: { kind: 'any' }, kind: 'walk' },
];

/** A cue and, when known, why it helps (an empty `why` hides the reason line). */
export type CueOption = Readonly<{ id: string; text: string; why: string }>;

const CUES: readonly { match: RegExp; cues: readonly CueOption[] }[] = [
  {
    match: /squat/i,
    cues: [
      { id: 'squat-between', text: 'Sit between your feet.', why: 'Keeps the knees tracking over the toes.' },
      { id: 'squat-tall', text: 'Keep your chest tall.', why: 'The weight stays close and your back stays long.' },
      { id: 'squat-floor', text: 'Push the floor away to stand.', why: 'Drives through the whole foot, not the toes.' },
    ],
  },
  {
    match: /press/i,
    cues: [
      { id: 'press-control', text: 'Lower with control.', why: 'Two slow counts down protects the shoulders.' },
      { id: 'press-elbows', text: 'Elbows at a slight angle.', why: 'About 45° from your sides is kinder to shoulders.' },
      { id: 'press-together', text: 'Press up and slightly together.', why: 'Finishes the rep with the chest, not the elbows.' },
    ],
  },
  {
    match: /row/i,
    cues: [
      { id: 'row-hip', text: 'Pull toward your hip.', why: 'Works the back instead of the arm.' },
      { id: 'row-steady', text: 'Keep your support hand steady.', why: 'A still body makes the back do the work.' },
      { id: 'row-pause', text: 'Pause at the top.', why: 'One beat at the top removes the swing.' },
    ],
  },
  {
    match: /deadlift|hinge/i,
    cues: [
      { id: 'hinge-back', text: 'Send your hips back.', why: 'The hinge loads the hips, not the lower back.' },
      { id: 'hinge-close', text: 'Keep the weights close.', why: 'Close weights are lighter on the back.' },
      { id: 'hinge-soft', text: 'Soft knees, long spine.', why: 'Lets the hamstrings lengthen safely.' },
    ],
  },
  {
    match: /calf/i,
    cues: [
      { id: 'calf-rise', text: 'Rise, pause, lower.', why: 'The pause is where the calf does its work.' },
      { id: 'calf-support', text: 'Use support if helpful.', why: 'A hand on the wall keeps balance easy.' },
    ],
  },
];

/** Cue options for a movement name; the first is the default primary cue. Unknown movements get none. */
export function cuesFor(movement: string): readonly CueOption[] {
  return CUES.find((entry) => entry.match.test(movement))?.cues ?? [];
}
