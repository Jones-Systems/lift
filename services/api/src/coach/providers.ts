import { coachReply, type CoachTurn } from './contracts.js';
import type { CoachContext } from './context.js';

/** Optional, text-only completion for open questions. It cannot supply a proposal or run a command. */
export type CoachCompletionPort = Readonly<{
  complete(input: Readonly<{ message: string; sessionMinutes: number; trainingDaysPerWeek: number;
    completedSessions: number; confirmedSets: number }>): Promise<string>;
}>;

export async function openQuestion(message: string, context: CoachContext, completion?: CoachCompletionPort):
Promise<Pick<CoachTurn, 'reply' | 'engine'>> {
  const { sessionMinutes, trainingDaysPerWeek } = context.preferences;
  const { completedSessions, confirmedSets } = context.stats;
  if (completion) {
    try {
      const result = coachReply.safeParse(await completion.complete({ message, sessionMinutes, trainingDaysPerWeek, completedSessions, confirmedSets }));
      if (result.success) return { engine: 'provider', reply: result.data };
    } catch {
      // A provider outage still leaves the local coach available. Never save the provider's error text.
    }
  }
  const next = context.upcoming[0];
  const start = next ? `Your next planned workout is ${next.planName} on ${next.date}.` :
    `You prefer ${sessionMinutes}-minute workouts on ${trainingDaysPerWeek} days per week.`;
  return { engine: 'rules', reply: `${start} Ask about your weekly volume, a movement cue, or a plan change such as “shorten today to 20 minutes”.` };
}
