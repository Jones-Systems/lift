import { coachReply, type CoachTurn } from './contracts.js';
import { coachOptions } from './follow-up.js';
import type { CoachContext } from './context.js';

/** Optional, text-only completion for open questions. It cannot supply a proposal or run a command. */
export type CoachCompletionPort = Readonly<{
  complete(input: Readonly<{ message: string; sessionMinutes: number; trainingDaysPerWeek: number;
    completedSessions: number; confirmedSets: number }>): Promise<string>;
}>;

export async function openQuestion(message: string, context: CoachContext, completion?: CoachCompletionPort):
Promise<Pick<CoachTurn, 'reply' | 'engine' | 'choices'>> {
  const { sessionMinutes, trainingDaysPerWeek } = context.preferences;
  const { completedSessions, confirmedSets } = context.stats;
  if (completion && /\b(training|train harder|workouts?|fitness|exercis\w*|motivat\w*|focus|recovery|lifting|strength|routine)\b/i.test(message)) {
    try {
      const result = coachReply.safeParse(await completion.complete({ message, sessionMinutes, trainingDaysPerWeek, completedSessions, confirmedSets }));
      if (result.success) return { engine: 'provider', reply: result.data };
    } catch {
      // A provider outage still leaves the local coach available. Never save the provider's error text.
    }
  }
  return { engine: 'rules', ...coachOptions(context) };
}
