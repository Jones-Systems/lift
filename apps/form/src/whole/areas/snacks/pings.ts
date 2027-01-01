// Which reminders a week would really bring, from what someone chose. Nothing is sent in this prototype.
import { addDays, dayIds, daysBetween, TODAY, weekday } from '../../core/dates';
import { workoutOn } from '../../core/facts';
import type { DayId, Facts, Workout } from '../../core/types';
import type { Keep } from './keep';

export const DAY_MINUTES = 1440, STEP = 15;
/** The clock on the sample phone: 9:41. */
export const NOW = 581;
export const sayClock = (v: number) => { const at = ((Math.round(v) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES, h = Math.floor(at / 60); return `${((h + 11) % 12) + 1}:${String(at % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
/** Reads "6:45 pm", "645pm", "18:45", "7" or "noon". Null when it isn't a time. */
export function readClock(said: string): number | null {
  const text = said.trim().toLowerCase(); if (text === 'noon') return 720; if (text === 'midnight') return 0;
  const hit = /^(\d{1,2})(?:[:.]?([0-5]\d))?\s*([ap])?\.?\s*m?\.?$/.exec(text); if (!hit) return null;
  let h = Number(hit[1]); const m = Number(hit[2] ?? 0), half = hit[3]; if (h > 23 || (half && (h < 1 || h > 12))) return null;
  if (half === 'p' && h < 12) h += 12; if (half === 'a' && h === 12) h = 0;
  return h * 60 + m;
}
export type Kind = 'workout' | 'snack';
export type Ping = { date: string; kind: Kind; at: number; workout?: Workout };
export const dayOf = (iso: string): DayId => dayIds[weekday(iso)];
export const nextDays = Array.from({ length: 7 }, (_, i) => addDays(TODAY, i));
/** One a day at most, a workout before a short session, and never more in a week than someone chose. */
export function comingUp(f: Facts, k: Keep): Ping[] {
  if (k.blocked || f.profile.onHold) return [];
  const free = nextDays.filter((d) => !k.quiet.includes(dayOf(d)) && k.restOn !== d), later = (d: string, at: number) => daysBetween(TODAY, d) > 0 || at > NOW;
  const planned = (d: string) => { const w = workoutOn(f, d); return w && !w.done ? w : undefined; };
  const forWorkouts: Ping[] = k.workout ? free.flatMap((date) => { const w = planned(date); return w && later(date, k.workoutAt) ? [{ date, kind: 'workout' as const, at: k.workoutAt, workout: w }] : []; }) : [];
  const forSnacks: Ping[] = k.snack ? free.filter((d) => !(k.workout && planned(d)) && later(d, k.snackAt)).sort((a, b) => Number(!!planned(a)) - Number(!!planned(b)) || a.localeCompare(b)).map((date) => ({ date, kind: 'snack' as const, at: k.snackAt })) : [];
  return [...forWorkouts.slice(0, k.most), ...forSnacks.slice(0, Math.max(0, k.most - forWorkouts.length))].sort((a, b) => a.date.localeCompare(b.date));
}
