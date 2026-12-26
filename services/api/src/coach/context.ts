import { addCalendarDays, localDate } from '../activity/calendar.js';
import type { Domain } from '../domain.js';
import { notFound } from '../errors.js';
import { createScheduleService } from '../schedule/service.js';
import type { Preferences, Profile, SavedPlan } from '../schemas.js';
import { createTrainingStatsService } from '../training-stats/service.js';
import type { CoachTurnRequest } from './contracts.js';

export type CoachExercise = Readonly<{
  id: string; name: string; retired?: boolean; loadLabel?: string;
  cues?: readonly { text: string }[]; requiredConstraints?: readonly { text: string }[];
}>;
export type ListExercises = (accountId: string) => readonly CoachExercise[];

export function availableExercises(domain: Domain, accountId: string, list?: ListExercises) {
  const exercises = list ? list(accountId) : domain.exercises();
  return exercises.filter(exercise => !exercise.retired);
}

export function words(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .replace(/\bpresses\b/g, 'press').replace(/\b(rows|squats|deadlifts|raises|hinges|curls|lunges)\b/g, word => word.slice(0, -1));
}

function selectPlan(plans: SavedPlan[], input: CoachTurnRequest, activeId?: string, todayId?: string) {
  if (input.planId) return plans.find(plan => plan.id === input.planId) ?? notFound();
  const text = ' ' + words(input.message) + ' ';
  const named = plans.filter(plan => text.includes(' ' + words(plan.name) + ' '));
  if (named.length) return named.length === 1 ? named[0] : undefined;
  return plans.find(plan => plan.id === activeId) ?? plans.find(plan => plan.id === todayId) ??
    (plans.length === 1 ? plans[0] : undefined);
}

export function readCoachContext(domain: Domain, accountId: string, input: CoachTurnRequest, now: number, list?: ListExercises) {
  return domain.db.transaction(() => {
    const plans = domain.plans(accountId).filter(plan => !plan.archived);
    const activeSession = domain.activeSession(accountId);
    // The stored schedule zone wins. Include both sides of UTC midnight before selecting its local dates.
    const utc = localDate(now, 'UTC');
    const schedule = createScheduleService(domain, { clock: () => now }).read(accountId, {
      from: addCalendarDays(utc, -1), to: addCalendarDays(utc, 15), zone: input.zone,
    });
    const upcoming = schedule.days.filter(day => day.date >= schedule.today && day.status === 'planned');
    const plan = selectPlan(plans, input, activeSession?.planId, upcoming.find(day => day.date === schedule.today)?.planId);
    if (input.itemId && !plan?.items.some(item => item.id === input.itemId)) notFound();
    const series = createTrainingStatsService(domain.db, { now: () => now })
      .series(accountId, { bucket: 'week', zone: schedule.zone, count: 2 });
    const exercises = availableExercises(domain, accountId, list);
    const byId = new Map(exercises.map(exercise => [exercise.id, exercise]));
    return {
      profile: domain.document<Profile>(accountId, 'profile'),
      preferences: domain.document<Preferences>(accountId, 'preferences'),
      plans, plan, activeSession, history: domain.history(accountId, 10).items,
      stats: domain.stats(accountId), weeks: series.items, streak: series.streak,
      schedule, upcoming, exercises, byId,
    };
  }).deferred();
}
export type CoachContext = ReturnType<typeof readCoachContext>;
