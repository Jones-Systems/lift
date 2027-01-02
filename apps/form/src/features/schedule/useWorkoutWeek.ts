import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { Plan, Schedule } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { createScheduleStore } from '../../api/schedule';
import { useScreenHidden } from '../shared/screenFocus';
import { deviceCivilToday, deviceZone } from './dates';
import { notAvailable, readWindow, type WeekTarget } from './yourWeek';

type Answer = Schedule | 'loading' | 'failed' | 'unavailable';

/** Recheck after the editor, a workout or a return from the background. A covered page cannot publish a late read. */
export function useWorkoutWeek(resources: FormResources, enabled: boolean) {
  const hidden = useScreenHidden();
  const [answer, setAnswer] = useState<Answer>('loading');
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt(value => value + 1);
  useEffect(() => {
    setAnswer('loading');
    if (!enabled || hidden) return;
    let live = true;
    const session = resources.sessionRequest();
    const store = createScheduleStore(session.request, session.isCurrent);
    const { from, to } = readWindow(deviceCivilToday());
    void store.read(from, to, deviceZone()).then(
      view => { if (live && session.isCurrent()) setAnswer(view); },
      error => { if (live && session.isCurrent()) setAnswer(notAvailable(error) ? 'unavailable' : 'failed'); },
    );
    const listener = AppState.addEventListener('change', state => { if (state === 'active') retry(); });
    return () => { live = false; listener.remove(); };
  }, [resources, enabled, hidden, attempt]);
  return { answer: enabled ? answer : 'unavailable' as const, retry };
}

/** Before the first saved edit, the rotating suggestion may differ from the weekly template.
 * Never offer to move a different plan under the recommendation's name. */
export function workoutForWeek(answer: Answer, plans: readonly Plan[], suggestion: Plan | null): {
  plan: Plan | null; target?: WeekTarget; upcoming?: string; empty?: boolean;
} {
  if (answer === 'unavailable' || answer === 'failed') return { plan: suggestion };
  if (answer === 'loading') return { plan: null };
  const day = answer.days.find(entry => entry.status === 'planned' && entry.date >= answer.today);
  const plan = answer.derived ? suggestion : plans.find(entry => entry.id === day?.planId) ?? null;
  if (!day || !plan || day.planId !== plan.id) return { plan, empty: !day && !answer.derived };
  const { date, planId, sessionId } = day;
  return { plan, upcoming: !answer.derived && date > answer.today ? date : undefined,
    target: sessionId ? { date, sessionId, planId, revision: answer.revision } : undefined };
}
