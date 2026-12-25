import type { PlanningContext } from '../../planning/first-plan/index.js';
import { strictJson } from '../../runtime-modules/configuration.js';

/** Sent when no single answer explains it. The app shows its own words in place of this line. */
const general = 'No qualified plan was saved.';
const goals: Readonly<Record<string, string>> = { 'less-pain': 'moving with less pain' };
type Reason = (context: PlanningContext) => readonly string[];

function nothingNoted(history: string): boolean {
  try {
    const answer = strictJson(history) as { areas?: unknown; worsening?: unknown; note?: unknown } | null;
    return !!answer && Array.isArray(answer.areas) && !answer.areas.length && !answer.worsening && !answer.note;
  } catch { return false; } // An older free-text answer.
}

function injuryReason(history: string): readonly string[] {
  if (!history) return ['You skipped the question about injuries, and a starter plan needs an answer to it.'];
  return nothingNoted(history) ? [] : ['You told us about something to work around, and starter plans can’t adjust for that yet.'];
}

const reasons: Readonly<Record<string, Reason>> = {
  starter_adult_eligibility_unavailable: () => ['Starter plans need an age of 18 or over, and your answers don’t give one.'],
  starter_goal_unsupported: ({ profile }) => {
    const named = profile.goals.map(goal => goals[goal]).find(Boolean);
    return [named ? `Starter plans don’t cover your goal of ${named} yet.` : 'Starter plans don’t cover one of your goals yet.'];
  },
  starter_context_requires_review: ({ profile }) => [...injuryReason(profile.injuryHistory),
    ...(profile.trainingContext ? ['You added a note about your training, and starter plans can’t take notes into account yet.'] : [])],
  equipment_unknown: ({ preferences }) => [preferences.equipment.length
    ? 'Starter plans can’t use your mix of equipment.' : 'You didn’t choose any equipment, and a starter plan needs an answer to that.'],
  equipment_missing: () => ['Starter plans use dumbbells or body weight, and your equipment answer has neither.'],
  time_exceeded: () => ['The shortest starter plan is longer than the session you asked for.'],
};

/** Names every answer that stopped a starter plan. It never repeats what the person wrote. */
export function blockedReason(codes: readonly string[], context: PlanningContext, starter: boolean): string {
  const told = starter ? [...new Set(codes)].flatMap(code => reasons[code]?.(context) ?? []) : [];
  return told.join(' ') || general;
}
