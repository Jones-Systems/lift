// When the stage figure nods: once when an answer lands on a question about the plan. Never on body or safety
// topics, never on a deselection, and never for a refused tap (the goal cap has its own feedback).
import type { OnboardingDraft } from '../draft';

/** Whether `after` is an answer that just landed on `screen`, so the stage figure should give one small nod. */
export function answerLanded(screen: string, before: OnboardingDraft, after: OnboardingDraft): boolean {
  switch (screen) {
    case 'goals': return (before.answers.goals?.length ?? 0) === 0 && (after.answers.goals?.length ?? 0) > 0;
    case 'experience': return !!after.answers.trainingBackground && after.answers.trainingBackground !== before.answers.trainingBackground;
    case 'days': return after.preferences.trainingDaysPerWeek != null && after.preferences.trainingDaysPerWeek !== before.preferences.trainingDaysPerWeek;
    case 'length': return after.preferences.sessionMinutes != null && after.preferences.sessionMinutes !== before.preferences.sessionMinutes;
    default: return false;
  }
}
