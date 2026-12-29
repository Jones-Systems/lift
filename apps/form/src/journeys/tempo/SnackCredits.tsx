import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';
import { civil, dayText, monday, shift } from '../dates';
import type { Journey } from '../model';
import type { Routine } from '../port';
import { count } from '../progress/records';
import { coverOf, draftOf, workoutDay, type Cover } from './SnackModel';
import { useExtras, type Snack } from './store';

export const todayOf = (j: Journey) => j.data.schedule?.value?.today ?? civil();
const isOpen = (j: Journey) => !!(j.data.paused ?? j.data.active);
/** The workout a snack done now can count toward. */
export const creditDay = (j: Journey) => workoutDay(j.data.schedule?.value, todayOf(j), isOpen(j));
export const planOf = (j: Journey): Routine | null => (j.data.paused ?? j.data.active)?.routine ?? j.data.plan;

/** "today’s workout", "tomorrow’s workout" or "Friday’s workout". */
export function workoutName(day: string, today: string) {
  return (day === today ? 'today' : day === shift(today, 1) ? 'tomorrow' : dayText(day, { weekday: 'long' })) + '’s workout';
}

/** Snacks waiting to count toward the workout on `day`. A workout that moved within the week keeps its credit. */
export function useCredited(j: Journey, day: string): Snack[] {
  const { credits, snacks } = useExtras();
  const today = todayOf(j), schedule = j.data.schedule?.value;
  return snacks.filter(snack => {
    const credit = credits[snack.id];
    if (!credit || credit.session) return false;
    if (credit.day === day) return true;
    const moved = workoutDay(schedule, today, false, credit.day);
    return !schedule?.days.some(item => item.date === credit.day && item.status === 'planned') && moved === day && monday(day) === monday(credit.day);
  });
}
/** Which sets of the workout that starts today are already done. */
export function useCovers(j: Journey): Cover[] {
  const snacks = useCredited(j, todayOf(j)), plan = planOf(j);
  return plan ? coverOf(plan, snacks, (j.data.paused ?? j.data.active)?.sets) : [];
}

/**
 * Writes covered sets into the workout that has just opened, one accepted set at a time, so it starts at the first set left.
 * Each set keeps its own number: one that is already there is never written again.
 */
export function SnackCredits({ j }: { j: Journey }) {
  const { owed, spend, paid } = useExtras();
  const { data } = j, { active } = data;
  const snacks = useCredited(j, todayOf(j));
  useEffect(() => {
    if (!active || !data.sample || data.busy || data.locked || data.problem) return;
    if (owed?.session !== active.id) {
      if (!snacks.length) return;
      const rows = coverOf(active.routine, snacks, active.sets), moved: Record<string, { kg: number; reps: number }[]> = {};
      for (const { snack, kg, reps } of rows) if (kg && reps) (moved[snack] ??= []).push({ kg, reps });
      spend(snacks.map(snack => snack.id), active.id, rows.map(draftOf), moved);
      return;
    }
    const next = owed.rows.find(row => !active.sets.some(set => set.key === row.key && set.number === row.number));
    if (!next) {
      paid();
      // The filled marks already show it, and a message would cover the numbers.
      AccessibilityInfo.announceForAccessibility?.(`${count(owed.rows.length, 'set')} from your snack ${owed.rows.length === 1 ? 'is' : 'are'} already in.`);
      return;
    }
    const wait = setTimeout(() => data.save(next), 30);
    return () => clearTimeout(wait);
  });
  return null;
}
