import type { PlanningContext } from '../../planning/first-plan/index.js';
import { noWorkAround } from './work-around.js';

const goals: Readonly<Record<string, string>> = { 'less-pain': 'moving with less pain' };
type Reason = (context: PlanningContext) => readonly string[];

function injuryReason(history: string): readonly string[] {
  if (!history) return ['You skipped the question about injuries, and a starter plan needs an answer to it.'];
  return noWorkAround(history) ? [] : ['You told us about something to work around, and starter plans can’t adjust for that yet.'];
}

const reasons: Readonly<Record<string, Reason>> = {
  starter_adult_eligibility_unavailable: () => ['Starter plans need an age of 18 or over, and your answers don’t give one.'],
  starter_goal_unsupported: ({ profile }) => {
    const named = profile.goals.map(goal => Object.hasOwn(goals, goal) ? goals[goal] : undefined).find(Boolean);
    return [named ? `Starter plans don’t cover your goal of ${named} yet.` : 'Starter plans don’t cover one of your goals yet.'];
  },
  starter_context_requires_review: ({ profile }) => [...injuryReason(profile.injuryHistory),
    ...(profile.trainingContext ? ['You added a note about your training, and starter plans can’t take notes into account yet.'] : [])],
  equipment_unknown: ({ preferences }) => [preferences.equipment.length
    ? 'Starter plans can’t use your mix of equipment.' : 'You didn’t choose any equipment, and a starter plan needs an answer to that.'],
  equipment_missing: () => ['This starter plan needs equipment you didn’t select.'],
  time_exceeded: () => ['The shortest starter plan is longer than the session you asked for.'],
};

/** Names every answer that stopped a starter plan, or nothing when no single answer explains it. It never repeats what the person wrote. */
export const blockedReason = (codes: readonly string[], context: PlanningContext): string =>
  [...new Set(codes)].flatMap(code => Object.hasOwn(reasons, code) ? reasons[code]!(context) : []).join(' ');
