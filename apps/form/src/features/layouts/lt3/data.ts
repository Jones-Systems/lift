// Today, standard look: the one sample week, plan and rules behind all ten arrangements. Everything here is fictional and
// stays on the page. The movements are ones the 3D body can show, and the numbers match the app's own demo week.
import type { MoveId } from '../../../variants/d/moves';

export type Length = 35 | 20 | 10;
export type PlanMove = { id: MoveId; name: string; cue: string; more: string; reps: number; kg: number; step: number; sets: Record<Length, number> };
const m = (id: MoveId, name: string, cue: string, more: string, reps: number, kg: number, step: number, sets: [number, number, number]): PlanMove =>
  ({ id, name, cue, more, reps, kg, step, sets: { 35: sets[0], 20: sets[1], 10: sets[2] } });

export const PLAN: readonly PlanMove[] = [
  m('back-squat', 'Back squat', 'Sit between your feet.', 'Whole foot on the floor. Stand up at the same pace you went down.', 10, 40, 2.5, [3, 3, 2]),
  m('bench-press', 'Bench press', 'Lower with control.', 'Bring the bar to mid-chest, then press it back over your shoulders.', 10, 30, 2.5, [3, 2, 0]),
  m('bent-over-row', 'Bent-over row', 'Pull toward your belly.', 'Keep your back long and let the elbows go past your sides.', 12, 30, 2.5, [3, 2, 2]),
  m('romanian-deadlift', 'Romanian deadlift', 'Send your hips back.', 'Soft knees. Stop when you feel the backs of your legs.', 10, 40, 2.5, [1, 0, 0]),
  m('calf-raise', 'Calf raise', 'Rise, pause, lower.', 'Hold on to something steady if you like.', 12, 0, 1, [1, 0, 0]),
];
/** The same day with nothing but the floor, for a night away or a day without equipment. */
export const FLOOR: readonly PlanMove[] = [
  m('reverse-lunge', 'Reverse lunge', 'Drop straight down.', 'Take a long step back and keep your front foot flat.', 8, 0, 1, [3, 2, 2]),
  m('push-up', 'Push-up', 'Keep one long line.', 'Hands on a bench or table makes it easier.', 8, 0, 1, [3, 2, 2]),
  m('calf-raise', 'Calf raise', 'Rise, pause, lower.', 'Hold on to something steady if you like.', 12, 0, 1, [3, 2, 0]),
];
/** Four minutes, no equipment. Each part lasts a minute and a bit, by the clock or until you say you are done. */
export const SNACK: readonly { id: MoveId; name: string; cue: string; seconds: number }[] = [
  { id: 'calf-raise', name: 'Calf raises', cue: 'Rise, pause, lower.', seconds: 80 },
  { id: 'push-up', name: 'Push-ups', cue: 'Hands on a table makes it easier.', seconds: 80 },
  { id: 'reverse-lunge', name: 'Reverse lunges', cue: 'Drop straight down. Change legs each time.', seconds: 80 },
];

export type Kind = 'workout' | 'rest';
export type Day = { date: number; kind: Kind; done?: boolean; missed?: boolean; /** Away from the gym: the workout needs no equipment. */ away?: boolean; length: Length; time: number; snack?: boolean };
export const TODAY = 7, REST_SECONDS = 60;
const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
/** October 2026 starts on a Thursday. */
export const weekday = (date: number) => (date + 2) % 7;
export const dayName = (date: number) => (date === TODAY ? 'Today' : date === TODAY + 1 ? 'Tomorrow' : date === TODAY - 1 ? 'Yesterday' : NAMES[weekday(date)]);
export const fullName = (date: number) => NAMES[weekday(date)];
export const shortName = (date: number) => NAMES[weekday(date)].slice(0, 3);
export const WEEK = [5, 6, 7, 8, 9, 10, 11] as const;
export const clockTime = (h: number) => { const hour = Math.floor(h), min = Math.round((h - hour) * 60), twelve = hour % 12 || 12; return `${twelve}:${String(min).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`; };
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.round(s % 60))).padStart(2, '0')}`;
export const weight = (kg: number) => (kg === 0 ? 'bodyweight' : `${kg} kg`);

export type Scenario = 'planned' | 'rest' | 'missed' | 'first' | 'progress' | 'workout' | 'snack' | 'finish' | 'preview';
export const SCENARIOS: readonly Scenario[] = ['planned', 'rest', 'missed', 'first', 'progress', 'workout', 'snack', 'finish', 'preview'];

export function month(scenario: Scenario): Record<number, Day> {
  const days: Record<number, Day> = {};
  for (let date = 1; date <= 31; date += 1) { const w = weekday(date); days[date] = { date, kind: w === 0 || w === 2 || w === 4 ? 'workout' : 'rest', length: 35, time: 17.5 }; }
  const first = scenario === 'first';
  for (const d of [2, 5]) days[d] = { ...days[d], done: !first, kind: first ? 'rest' : 'workout' };
  if (first) days[TODAY].length = 20;
  if (scenario === 'missed') days[5] = { ...days[5], done: false, missed: true };
  if (scenario === 'missed' || scenario === 'rest') days[TODAY] = { ...days[TODAY], kind: 'rest' };
  if (scenario === 'rest') days[TODAY + 1] = { ...days[TODAY + 1], kind: 'workout' };
  return days;
}
