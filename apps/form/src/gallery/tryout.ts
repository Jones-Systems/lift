// One visit to the gallery. Only the sample responses used by this walkthrough are available.
import type { Account, PerformedSet, Plan, Schedule, ScheduleChangeInput, WorkoutSession } from '../api/domain';
import { FormResources } from '../api/resources';
import { ApiError, FormTransport } from '../api/transport';
import { validateManualCommandConfirmation } from '../body/manualCommandConfirmation';
import type { ManualMeasurement } from '../body/manualMeasurements';
import { validateManualRetentionCommandConfirmation } from '../body/manualRetentionConfirmation';
import * as retention from '../body/manualRetentionContract';
import { createCommandCustody } from '../integration/commandCustody';
import { trendsAnswer } from '../features/progress/fixtures';
import { addDays, deviceCivilToday, deviceZone, isoWeekday, mondayOf } from '../features/schedule/dates';

const at = () => new Date().toISOString();
export const account: Account = {
  accountId: 'gallery', appAccountToken: '', onboarding: { revision: 1, status: 'completed', completedAt: at(), step: 'review', answers: {}, preferences: {} },
  profile: { revision: 1, name: 'there', age: null, heightCm: null, weightKg: null, trainingBackground: null, goals: ['stronger'], injuryHistory: '' },
  preferences: { revision: 1, appMode: 'advanced', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 2, sessionMinutes: 20, equipment: ['dumbbells'], remindersEnabled: false },
};
export const plans: Plan[] = ['goblet-squat', 'supported-row'].map((exerciseId, i) => ({
  id: exerciseId, revision: 1, name: i ? 'Upper body' : 'Lower body', minutes: 10, archived: false, createdAt: at(), updatedAt: at(),
  items: [{ id: 'item', exerciseId, setTarget: 2, repMin: 6, repMax: 8, targetKg: 10 }],
}));

function sampleWeek(today: string) {
  const days = plans.map(({ id, name }, i) => ({ planId: id, planName: name, sessionId: 'day-' + i,
    date: addDays(today, i * 3), status: 'planned' as const }));
  let week: Schedule = { today, days, revision: 1, zone: deviceZone(), derived: false, changes: [],
    template: days.map(day => ({ weekday: isoWeekday(day.date), planId: day.planId })) };
  let previous: Schedule | undefined;
  return {
    read: () => week,
    finish(planId: string) {
      const day = week.days.find(item => item.planId === planId && item.status === 'planned');
      if (day) day.status = 'done';
      previous = undefined;
    },
    undo() {
      if (!previous) throw new ApiError(409, 'stale_revision', 'This move is unavailable.');
      const removed = week.changes.at(-1);
      week = { ...previous, revision: week.revision + 1 };
      previous = undefined;
      return { revision: week.revision, removed };
    },
    move(input: ScheduleChangeInput) {
      if (input.kind !== 'move' && input.kind !== 'time') throw new ApiError(422, 'gallery', 'Only moves are available in the sample.');
      const change = { ...input, id: 'change-' + week.revision, createdAt: at() };
      const target = change.kind === 'move' ? change.toDate : change.fromDate;
      const next = week.days.map(day => {
        if (day.sessionId === change.sessionId) return { ...day, date: target, time: change.time ?? day.time,
          movedFrom: change.fromDate, changeId: change.id };
        if (day.date === target && change.kind === 'move') return { ...day, movedFrom: target, changeId: change.id,
          date: change.onConflict === 'swap' ? change.fromDate : addDays(target, 1) };
        return day;
      }).sort((a, b) => a.date.localeCompare(b.date));
      previous = week;
      week = { ...week, revision: week.revision + 1, changes: [...week.changes, change], days: next };
      return { revision: week.revision, change };
    },
  };
}

function totals(sessions: WorkoutSession[]) {
  const rows = sessions.flatMap(session => session.sets.filter(s => s.status === 'confirmed')
    .map(set => ({ ...set, exerciseId: session.planId })));
  const sum = (sets: PerformedSet[]) => ({ confirmedSets: sets.length, repetitions: sets.reduce((n, s) => n + s.reps, 0),
    volumeKg: sets.reduce((n, s) => n + s.reps * s.weightKg, 0) });
  return { ...sum(rows), completedSessions: sessions.filter(s => s.status === 'completed').length,
    units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true,
    byExercise: plans.flatMap(({ id }) => {
      const sets = rows.filter(s => s.exerciseId === id);
      return sets.length ? [{ exerciseId: id, ...sum(sets), maxWeightKg: Math.max(...sets.map(s => s.weightKg)) }] : [];
    }) };
}

export function sampleTraining() {
  const today = deviceCivilToday(), week = sampleWeek(today);
  const sessions: WorkoutSession[] = [];
  let favorites = { revision: 0, order: [] as string[] };
  const manual = { status: 'available', scope: 'manual_only', provenance: 'manual_reported' };
  const statement = retention.MANUAL_RETENTION_STATEMENT_BINDING;
  const weights = new Map<string, ManualMeasurement>();
  for (const [i, value] of [72, 72.4, 72.2].entries()) {
    const id = '11111111-1111-4111-8111-11111111111' + i;
    weights.set(id, { id, kind: 'weight', value, unit: 'kg', originalUnit: 'kg', measuredOn: addDays(today, i * 3 - 7),
      provenance: 'manual_reported', note: null });
  }
  const api = new FormTransport('https://gallery.invalid', { async load() { return null; }, async save() {}, async clear() {} },
    async (url, init) => {
      const { pathname } = new URL(String(url));
      const input = JSON.parse(String(init?.body ?? '{}'));
      const key = new Headers(init?.headers).get('Idempotency-Key') ?? '';
      const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200 });
      switch (pathname) {
        case '/v1/plans': return json({ items: plans });
        case '/v1/schedule': return json(week.read());
        case '/v1/schedule/changes': {
          const { expectedRevision, zone, ...change } = input;
          return json(week.move(change));
        }
        case '/v1/history': return json({ items: sessions, nextBefore: null });
        case '/v1/movement-assessments': return json({ items: [] });
        case '/v1/stats': return json(totals(sessions));
        case '/v1/workout-sessions/active': return json({ session: sessions.find(s => s.status === 'active') ?? null });
        case '/v1/workout-sessions': {
          const plan = plans.find(p => p.id === input.planId)!;
          const session: WorkoutSession = { id: key, revision: 1, planId: plan.id, planRevision: plan.revision, planSnapshot: plan,
            status: 'active', startedAt: at(), completedAt: null, sets: [],
            occurrences: plan.items.map((target, position) => ({ id: 'occ', itemId: target.id, exerciseId: target.exerciseId, position, target })) };
          sessions.unshift(session);
          return json(input.ifNoneActive ? { started: true, session } : session);
        }
        case '/v1/body/capabilities': return json({ schema: 'form.body-capabilities/v1', progress: manual, retainedMeasurements: manual,
          bodyDeletion: manual, operations: { list_progress: manual, save_manual_measurement: manual, delete_assessment: manual },
          manualRetention: { schema: retention.MANUAL_RETENTION_CAPABILITY_SCHEMA, protocol: retention.MANUAL_RETENTION_PROTOCOL,
            status: 'available', grant: 'available', revoke: 'available', current: 'available', statement } });
        case '/v1/body/manual-retention': return json({ schema: retention.MANUAL_RETENTION_COMMAND_RESULT_SCHEMA,
          receipt: { operation: 'grant', decisionId: input.decisionId, outcome: 'granted', decisionRevision: 1 },
          current: { decisionId: input.decisionId, state: 'granted', revision: 1, statement } });
        case '/v1/body/measurements': {
          if (init?.method === 'GET') return json({ items: [...weights.values()].sort((a, b) => a.measuredOn.localeCompare(b.measuredOn)) });
          if (input.replacesWeight) weights.delete(input.replacesWeight);
          const row: ManualMeasurement = { id: key, kind: 'weight', value: input.value, unit: 'kg', originalUnit: 'kg',
            measuredOn: input.measuredOn, provenance: 'manual_reported', note: null };
          weights.set(key, row);
          return json(row);
        }
      }
      if (pathname.startsWith('/v1/schedule/changes/') && init?.method === 'DELETE') return json(week.undo());
      const [, id, action, setId, voided] = /^\/v1\/workout-sessions\/([^/]+)(?:\/(complete|sets)(?:\/([^/]+)(\/void)?)?)?$/.exec(pathname) ?? [];
      const session = sessions.find(s => s.id === id);
      if (!session) return new Response(null, { status: 404 });
      if (!action) return json(session);
      session.revision++;
      if (action === 'complete') {
        week.finish(session.planId);
        session.status = 'completed';
        session.completedAt = at();
        return json(session);
      }
      const old = session.sets.find(set => set.id === setId);
      const { expectedRevision, next, ...values } = input;
      const set: PerformedSet = old
        ? { ...old, ...values, ...(voided ? { status: 'voided' } : {}), revision: old.revision + 1, updatedAt: at() }
        : { ...values, id: key, revision: 1, setNumber: session.sets.length + 1, createdAt: at(), updatedAt: at() };
      session.sets = old ? session.sets.map(s => s === old ? set : s) : [...session.sets, set];
      return json({ set, sessionRevision: session.revision });
    });
  const isCurrentSession = () => true;
  const resources = new FormResources(api, isCurrentSession);
  resources.saveFavorites = async (revision, order) => (favorites = { revision: revision + 1, order });
  resources.trends = async ({ zone, bucket, exercise }) => {
    const sample = trendsAnswer({ bucket, exercise });
    const visit = totals(sessions);
    const current = sample.series.items.at(-1)!;
    current.start = bucket === 'week' ? mondayOf(today) : bucket === 'month' ? today.slice(0, 7) + '-01' : today.slice(0, 4) + '-01-01';
    for (const period of [current, sample.series.allTime]) {
      period.completedSessions += visit.completedSessions;
      period.confirmedSets += visit.confirmedSets;
      period.repetitions = (period.repetitions ?? 0) + visit.repetitions;
      period.volumeKg = (period.volumeKg ?? 0) + visit.volumeKg;
    }
    for (const row of sample.exercises) row.confirmedSets += visit.byExercise.find(item => item.exerciseId === row.exerciseId)?.confirmedSets ?? 0;
    return { ...sample, zone, today, favorites };
  };
  const sessionGeneration = 'gallery';
  const commandOwner = createCommandCustody({ accountId: account.accountId, sessionGeneration, transport: api, isCurrentSession,
    validateConfirmation: (intent, value) => intent.operation === 'save_manual_measurement' || intent.operation === 'delete_assessment'
      ? validateManualCommandConfirmation(intent, value) : validateManualRetentionCommandConfirmation(intent, value) });
  return { resources, commandOwner, isCurrentSession, sessionGeneration };
}
