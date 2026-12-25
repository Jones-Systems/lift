// "Only have 20 minutes?": today's choice to start only the first movements of a plan. The choice names the plan and
// the civil day, never the movements, so an edited plan is shortened again from what it now contains.
import { useState } from 'react';
import type { Plan, PlanItem } from '../../api/domain';

export const SHORT_MINUTES = 20;
const MIN_MOVEMENTS = 2;
type Shortened = { items: PlanItem[]; minutes: number };
export type ShortSession = Shortened & { planId: string };

/** Two minutes a set plus one to change movement. An estimate, so screens say "about". */
export const estimatedMinutes = (items: readonly PlanItem[]) => items.reduce((n, item) => n + item.setTarget * 2 + 1, 0);

/** The first movements that fit, in plan order; null when the plan is already short or fewer than two would fit. */
export function shorten(plan: Pick<Plan, 'items' | 'minutes'>): Shortened | null {
  if (plan.minutes <= SHORT_MINUTES) return null;
  let count = 0;
  while (count < plan.items.length && estimatedMinutes(plan.items.slice(0, count + 1)) <= SHORT_MINUTES) count++;
  if (count < MIN_MOVEMENTS || count === plan.items.length) return null;
  const items = plan.items.slice(0, count);
  return { items, minutes: estimatedMinutes(items) };
}

/** Today's choice, for as long as the app stays open. It ends with the day, with Restore, or once its workout starts. */
export function useShortSession(plan: Plan | null) {
  const [choice, setChoice] = useState<{ planId: string; day: string } | null>(null);
  const shortened = plan ? shorten(plan) : null, today = () => new Date().toDateString();
  return {
    /** The short version this plan has, chosen or not. */
    offer: shortened,
    short: plan && shortened && choice?.planId === plan.id && choice.day === today() ? { ...shortened, planId: plan.id } : null,
    choose: () => { if (plan && shortened) setChoice({ planId: plan.id, day: today() }); },
    clear: () => setChoice(null),
    /** Checked when Start is tapped: a screen left open past midnight still shows yesterday's choice. */
    stillToday: () => { if (choice?.day === today()) return true; setChoice(null); return false; },
  };
}
