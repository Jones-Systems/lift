import type { AccountContext, LifecycleBindings } from '../lifecycle/types.js';
import { assertCivilDate, dateRange, localDate } from './calendar.js';
import type { ActivityService } from './service.js';
import type { ActivityCommunityDay, ActivityCommunityField, ActivityCommunityReader, CommunityReadInput, TrustedActivityCommunityContext } from './types.js';

const fieldsAllowed = new Set<ActivityCommunityField>(['workout', 'exerciseSnack', 'planAdherence', 'workoutMinutes', 'exerciseCount', 'streakDays']);
export function createActivityCommunityReader(input: Readonly<{
  service: ActivityService;
  viewer: AccountContext;
  lifecycle: LifecycleBindings;
  trustedContext: (request: CommunityReadInput) => TrustedActivityCommunityContext | null;
}>): ActivityCommunityReader {
  return {
    readDays(request, scope) {
      if (!input.lifecycle?.assertActive || !input.trustedContext || !input.viewer ||
        !Array.isArray(request.fields) || request.fields.some(field => !fieldsAllowed.has(field)) || new Set(request.fields).size !== request.fields.length)
        return { status: 'unavailable' };
      try {
        dateRange(request.from, request.to);
        input.lifecycle.assertActive(input.viewer);
        const result = input.service.read(input.viewer, () => {
          // The callback resolves subject identity from fresh canonical Community membership/grants, never HTTP input.
          const trusted = input.trustedContext(request);
          if (!trusted || trusted.subjectAccountId !== request.subjectAccountId) return { status: 'unavailable' } as const;
          trusted.assertAuthorized(request); trusted.assertSubjectActive();
          const db = input.service.deps.db;
          const calendar = db.prepare('SELECT revision, time_zone, activation_date FROM activity_calendar WHERE account_id=?')
            .get(trusted.subjectAccountId) as { revision: number; time_zone: string; activation_date: string } | undefined;
          if (!calendar) {
            trusted.assertSubjectActive(); trusted.assertAuthorized(request);
            return { status: 'not_set_up', days: [] } as const;
          }
          const { streakSince } = trusted;
          const value = input.service.projection(trusted.subjectAccountId, request.from, request.to, streakSince);
          const { timeZone, createdAt } = value.calendar;
          const { throughDate, asOf } = value.replay;
          if (value.calendar.revision !== calendar.revision || timeZone !== calendar.time_zone ||
            value.calendar.activationDate !== calendar.activation_date || new Date(createdAt).toISOString() !== createdAt ||
            new Date(asOf).toISOString() !== asOf || assertCivilDate(throughDate) > localDate(asOf, timeZone))
            return { status: 'unavailable' } as const;
          const days: ActivityCommunityDay[] = value.days.map(day => {
            const result: { -readonly [K in keyof ActivityCommunityDay]: ActivityCommunityDay[K] } = {
              localDate: day.localDate, timeZone, ...day.boundaries,
              revision: value.sourceGeneration.projectionRevision,
            };
            if (day.localDate > throughDate) {
              if (request.fields.includes('workout')) result.workout = 'unknown';
              if (request.fields.includes('exerciseSnack')) result.exerciseSnack = 'unknown';
              if (request.fields.includes('planAdherence')) result.planAdherence = 'unknown';
              return result;
            }
            const workout = day.entries.filter(x => x.kind === 'workout');
            const snack = day.entries.some(x => x.kind === 'exerciseSnack');
            if (request.fields.includes('workout')) result.workout = workout.length || day.legacyRecorded ? 'recorded'
              : day.legacyAvailable ? 'not_recorded' : 'unknown';
            if (request.fields.includes('exerciseSnack')) result.exerciseSnack = snack ? 'recorded' : 'not_recorded';
            if (request.fields.includes('planAdherence')) result.planAdherence = day.adherence?.actual ?? 'unknown';
            const occurrenceCountsKnown = day.legacyEvidence.every(x => x.confirmedOccurrenceCount !== undefined && Number.isSafeInteger(x.confirmedOccurrenceCount) && x.confirmedOccurrenceCount! >= 1);
            if (request.fields.includes('exerciseCount') && day.legacyAvailable && occurrenceCountsKnown)
              result.exerciseCount = workout.reduce((n, entry) => n + entry.items.length, 0) + day.legacyEvidence.reduce((n, x) => n + x.confirmedOccurrenceCount!, 0);
            const completeElapsed = workout.every(x => x.items.length === 1 && x.items[0]!.snapshot.kind === 'run' && x.items[0]!.durationSeconds !== undefined);
            if (request.fields.includes('workoutMinutes') && !day.legacyRecorded && day.legacyAvailable && completeElapsed)
              result.workoutMinutes = workout.reduce((n, x) => n + x.items[0]!.durationSeconds!, 0) / 60;
            if (request.fields.includes('streakDays') && day.localDate === throughDate && day.legacyAvailable && value.replay.coverageStart !== null) {
              result.streakDays = value.replay.currentPlanDays;
              if (streakSince) result.streakSince = streakSince;
            }
            return result;
          });
          trusted.assertSubjectActive(); trusted.assertAuthorized(request);
          input.lifecycle.assertActive(input.viewer);
          return { status: 'projected', days, timeZone, projectionThroughDate: throughDate } as const;
        });
        if (result.status !== 'projected' || scope === 'group') return result;
        const today = localDate(input.service.now(), result.timeZone);
        if (result.projectionThroughDate > today) return { status: 'unavailable' };
        if (result.projectionThroughDate < today)
          return { status: 'behind', projectionThroughDate: result.projectionThroughDate, days: result.days };
        return { status: 'available', days: result.days };
      } catch {
        return { status: 'unavailable' };
      }
    },
  };
}
