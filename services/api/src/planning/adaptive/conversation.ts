import { z } from 'zod';
import type { AdaptiveFact, AdaptiveHold, AdaptiveRequest, AdaptiveSnapshot, Symptom } from './contracts.js';
import { careFor, faster, routes, stopMessage, type Care, type Sign } from './advice.js';
import { symptomSchema } from './contracts.js';

type Field = AdaptiveFact['kind'];
type Facts = { [K in Field]?: Extract<AdaptiveFact, { kind: K }>['value'] };
type Observation = { id: string; value: Symptom; userReportedAt?: number };
type EffortReport = { id: string; at: number; value: NonNullable<Facts['lastEffort']> };
type History = { concerns: Observation[]; efforts: EffortReport[]; limitations: string[] };
type Conversation = { status: 'ready'; facts: Facts; evidenceIds: string[]; limitations: string[] };

// These are planning freshness limits. They never expire a safety concern.
const day = 24 * 60 * 60 * 1000;
const timestamp = z.iso.datetime().max(32);
const questions: Record<Field | 'context' | 'correction', string> = {
  symptoms: 'Are you having any symptoms now? What changed, when did it start, and has it affected everyday movement?',
  goal: 'Which training goal should this session preserve?',
  minutes: 'How many minutes do you have for this session?',
  equipment: 'What equipment can you actually use today?',
  avoidExercises: 'Which exercises should be left out today?',
  effort: 'Would you prefer a lighter session or to keep the current effort?',
  lastEffort: 'How demanding was your most recent session?',
  context: 'Can you review and confirm your current profile, restrictions and training preferences?',
  correction: 'Which earlier answer should change, and what should replace it?',
};

export function clarify(field: keyof typeof questions, evidenceIds: string[], message: string): AdaptiveHold {
  return { status: 'clarify', field, question: questions[field], applied: false, evidenceIds, message };
}
export function unavailable(code: string, evidenceIds: string[] = []): AdaptiveHold {
  return { status: 'unavailable', applied: false, codes: [code], excluded: [], evidenceIds,
    message: 'I can’t verify a suitable change from the current information. Your plan is unchanged.' };
}

type Route = Extract<AdaptiveHold, { status: 'interrupt' }>['route'];
const firstAid = 'https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines';
const muscleSymptoms = 'https://www.cdc.gov/niosh/rhabdo/signs-symptoms/index.html';
const muscleAssessment = 'https://www.healthdirect.gov.au/conditions/kidney-and-urinary-problems/rhabdomyolysis';
const neurological = 'https://www.nice.org.uk/guidance/ng127/chapter/Recommendations-for-adults-aged-over-16';
const legPain = 'https://www.nhs.uk/conditions/sciatica/';
const jointPain = 'https://www.nhs.uk/symptoms/joint-pain/';

// How fast each sign needs care, and the words for it, are in advice.ts. These are the pages shown with the stop.
const pages: Record<Sign, readonly string[]> = {
  new_or_unusual: [],
  worsening: [],
  loss_of_function: [],
  chest_pain_or_pressure: ['https://www.heart.org/en/health-topics/heart-attack/warning-signs-of-a-heart-attack'],
  severe_breathlessness: ['https://www.nhs.uk/symptoms/shortness-of-breath/'],
  fainted_during_exercise: ['https://www.nhs.uk/symptoms/fainting/'],
  sudden_neurological_change: ['https://www.cdc.gov/stroke/signs-symptoms/index.html'],
  back_pain_with_new_saddle_or_bladder_bowel_changes: [legPain, neurological],
  dark_urine_after_exertion: [muscleSymptoms],
  unexpectedly_severe_muscle_pain: [muscleSymptoms],
  weakness_preventing_usual_tasks: [muscleSymptoms],
  head_injury_on_anticoagulant: ['https://www.nice.org.uk/guidance/ng232/chapter/Recommendations'],
  painful_one_sided_leg_swelling: ['https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/'],
  dark_urine_with_severe_weakness: [muscleSymptoms, muscleAssessment],
  hot_swollen_joint: [jointPain],
  traumatic_loss_of_arm_lift: ['https://www.nhs.uk/symptoms/shoulder-pain/', jointPain],
  near_fainting_now: [firstAid],
  near_fainting_recurrent_or_persistent: [firstAid],
  new_leg_radiation: [neurological, legPain],
  fall_with_unsteadiness: ['https://www.nice.org.uk/guidance/ng249/chapter/Recommendations',
    'https://www.nhs.uk/conditions/falls/', neurological],
};

// The trusted assessment can stop training without a reported sign.
const assessed: Partial<Record<Care, string>> = {
  today: 'Stop exercising and seek urgent medical assessment today.',
  soon: 'Pause training and discuss the change with a healthcare professional before resuming.',
};

// Two direct reports spanning the first-aid window warrant escalation. The age of one
// report, a model echo or an undated feedback record cannot establish persistence.
function repeatedNearFainting(reports: Observation[]): boolean {
  let first: number | undefined;
  for (const { value, userReportedAt } of reports) {
    if (value !== 'near_fainting_now' || userReportedAt === undefined) continue;
    first ??= userReportedAt;
    if (userReportedAt - first >= 2 * 60 * 1000) return true;
  }
  return false;
}

function interrupt(reports: Observation[], preflight: AdaptiveSnapshot['constraints']): AdaptiveHold | null {
  const screen = preflight?.preflight;
  const state = screen?.trainingState;
  const symptoms = new Set(reports.map(report => report.value));
  const references = new Set([...symptoms].flatMap(symptom => Object.hasOwn(pages, symptom) ? pages[symptom as Sign] : []));
  // Escalate the pair, even when reported over separate turns. A single
  // observation alone is not evidence of both signs.
  if (symptoms.has('dark_urine_after_exertion') && symptoms.has('weakness_preventing_usual_tasks')) references.add(muscleAssessment);
  const signs = careFor(symptoms);
  // Never dilute an emergency-services instruction from the trusted assessment
  // with a suggestion to travel by private transport.
  const host: Care | null = state === 'urgent' || screen?.regions.some(region => region.route === 'emergency') ? 'services'
    : state === 'same_day' || screen?.regions.some(region => region.route === 'urgent_assessment') ? 'today'
      : state === 'clinical_review' ? 'soon' : null;
  const care = faster(faster(signs, host), repeatedNearFainting(reports) ? 'services' : null);
  if (!care) return null;
  const route: Route = routes[care];
  const message = (signs ? undefined : assessed[care]) ?? stopMessage(symptoms, care);
  const ids = reports.filter(report => report.value !== 'none' && report.value !== 'familiar_stable_soreness')
    .map(report => report.id);
  if (screen) ids.push(screen.source.id);
  return {
    status: 'interrupt', route, applied: false, message,
    evidenceIds: [...new Set(ids)], references: [...references],
    ...(route === 'clinical_review' ? { question: questions.symptoms } : {}),
  };
}

/** The check-in's own stop rules for symptoms reported somewhere else, such as speech. */
export function symptomStop(symptoms: Iterable<Symptom>): { route: Route; message: string } | null {
  const stop = interrupt([...symptoms].map(value => ({ id: value, value })), null);
  return stop?.status === 'interrupt' ? { route: stop.route, message: stop.message } : null;
}

function feedbackHistory(snapshot: AdaptiveSnapshot, now: number): History {
  const result: History = { concerns: [], efforts: [], limitations: [] };
  const view = snapshot.feedback;
  if (!view) {
    result.limitations.push('No feedback history was available.');
    return result;
  }
  const sources = new Map(view.sources.map(source => [source.recordId, source]));
  const times = new Map(snapshot.feedbackTimes?.map(time => [time.recordId, time]));
  for (const record of view.records) {
    const { content, recordId, revision } = record;
    if (record.status !== 'active' || content?.payload.kind !== 'feedback') continue;
    const scope = content.scope;
    // Match recommendation scope in training-feedback. Session evidence stays with that session.
    if (scope.contextId !== snapshot.contextId || scope.kind === 'session' ||
        (scope.kind === 'plan' && scope.planId !== snapshot.plan.id)) continue;
    const id = `feedback:${recordId}@${revision}`;
    const source = sources.get(recordId);
    const witness = source?.binding?.witness;
    const time = times.get(recordId);
    const at = time?.revision === revision && timestamp.safeParse(time.at).success
      ? Date.parse(time.at) : NaN;
    const current = source?.state === 'current' && source.binding?.scope.contextId === scope.contextId &&
      source.binding.scope.kind === scope.kind && witness?.contextId === scope.contextId &&
      witness.profileRevision === snapshot.context.profile.revision &&
      witness.preferencesRevision === snapshot.context.preferences.revision &&
      (scope.kind === 'context' ? witness.targetPlan === null :
        source.binding.scope.kind === 'plan' && source.binding.scope.planId === scope.planId &&
        witness.targetPlan?.id === scope.planId && witness.targetPlan.revision === snapshot.plan.revision &&
        !witness.targetPlan.archived);
    const usable = record.confirmed && current && at <= now && now - at <= 7 * day &&
      sources.size === view.sources.length && times.size === snapshot.feedbackTimes?.length;
    for (const signal of content.payload.signals) {
      if (signal.state === 'missing') continue;
      const value = signal.value;
      const symptom = symptomSchema.safeParse(value);
      if (symptom.success && symptom.data !== 'none') {
        const label = symptom.data;
        result.concerns.push({ id, value: label === 'familiar_stable_soreness' && !usable ? 'uncertain' : label });
        continue;
      }
      if (signal.dimension === 'performance' || signal.dimension === 'rir') continue;
      if (signal.dimension === 'effort') {
        if (usable && signal.unit === null && (signal.scale === null || signal.scale === 'own words') &&
            (value === 'hard' || value === 'too_hard' || value === 'easy' || value === 'manageable')) {
          result.efforts.push({ id, at, value });
        } else result.limitations.push('Some effort feedback lacked a current confirmation, time or supported scale.');
        continue;
      }
      // Generic numeric ratings and free text do not establish symptom severity or absence.
      if (value === false || value === 'none') continue;
      result.concerns.push({ id, value: 'uncertain' });
    }
  }
  return result;
}

type Entry = { fact: AdaptiveFact; at: number; turn: string; confirmed: boolean };
function sameAnswer(a: AdaptiveFact['value'], b: AdaptiveFact['value']): boolean {
  return a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every(key => b.includes(key)));
}

function activeFacts(request: AdaptiveRequest, now: number): Entry[] | AdaptiveHold {
  const ids = new Set<string>();
  const turns = new Set<string>();
  const active = new Map<string, Entry>();
  let last = -Infinity;
  for (const turn of request.turns) {
    const at = Date.parse(turn.at);
    if (!Number.isFinite(at) || at > now || at < last || turns.has(turn.id)) return unavailable('turn_order_invalid');
    turns.add(turn.id);
    last = at;
    for (const fact of turn.facts) {
      if (ids.has(fact.id)) return unavailable('duplicate_fact_id');
      ids.add(fact.id);
      if (fact.corrects !== undefined) {
        const target = active.get(fact.corrects);
        if (!target || target.turn === turn.id || target.fact.kind !== fact.kind || turn.source !== 'user') {
          return clarify('correction', [fact.id], 'A correction needs an active earlier answer to the same question.');
        }
        active.delete(fact.corrects);
      }
      active.set(fact.id, { fact, at, turn: turn.id, confirmed: turn.source === 'user' });
    }
  }
  return [...active.values()];
}

export function resolveConversation(request: AdaptiveRequest, snapshot: AdaptiveSnapshot): Conversation | AdaptiveHold {
  const now = Date.parse(snapshot.now);
  const reports = request.turns.flatMap(turn => {
    const timing = turn.source === 'user' ? { userReportedAt: Date.parse(turn.at) } : {};
    return turn.facts.flatMap(fact => fact.kind === 'symptoms' ? [{ id: fact.id, value: fact.value, ...timing }] : []);
  });
  // Screen the whole episode first, including unconfirmed and corrected warnings. A fresh
  // assessment belongs to the host. A later preference, timeout or denial cannot clear a stop.
  const initial = interrupt(reports, snapshot.constraints);
  if (initial?.status === 'interrupt' && initial.route === 'emergency') return initial;
  const { feedback } = snapshot;
  if ((snapshot.feedbackTimes?.length ?? 0) > 128 ||
    (feedback && (feedback.records.length > 128 || feedback.sources.length > 128 ||
    feedback.records.some(record => record.content?.payload.kind === 'feedback' &&
      record.content.payload.signals.length > 32)))) return initial ?? unavailable('feedback_limit');
  const history = feedbackHistory(snapshot, now);
  const stop = interrupt([...reports, ...history.concerns], snapshot.constraints);
  if (stop) return stop;
  if (feedback && new Set(feedback.records.map(record => record.recordId)).size !== feedback.records.length) {
    return unavailable('duplicate_feedback');
  }
  if (!Number.isFinite(now) || !timestamp.safeParse(snapshot.now).success) return unavailable('clock_invalid');
  const active = activeFacts(request, now);
  if (!Array.isArray(active)) return active;
  const uncertain = [...history.concerns, ...active.flatMap(({ fact }) =>
    fact.kind === 'symptoms' ? [{ id: fact.id, value: fact.value }] : [])].filter(item => item.value === 'uncertain');
  if (uncertain.length || snapshot.constraints?.preflight.trainingState === 'safety_unknown' ||
      snapshot.constraints?.preflight.regions.some(region => region.route === 'unknown')) {
    return clarify('symptoms', uncertain.map(item => item.id), 'Pause training until the safety question is resolved.');
  }
  const facts: Facts = {};
  const evidenceIds: string[] = [];
  const fields = new Set(active.map(entry => entry.fact.kind));
  for (const field of fields) {
    const entries = active.filter(entry => entry.fact.kind === field);
    const current = entries.filter(entry => now - entry.at < day);
    const last = current.at(-1);
    const ids = entries.map(entry => entry.fact.id);
    if (!last || current.some(entry => !entry.confirmed)) {
      return clarify(field, ids, 'Please confirm this answer for today before I use it.');
    }
    if (current.some(entry => !sameAnswer(entry.fact.value, last.fact.value))) {
      return clarify(field, ids, 'I have conflicting answers. Please correct the one that no longer applies.');
    }
    Object.assign(facts, { [field]: last.fact.value });
    evidenceIds.push(last.fact.id);
  }
  if (!facts.symptoms) return clarify('symptoms', [], 'Check in about symptoms before choosing a session.');
  const latest = history.efforts.sort((a, b) => b.at - a.at)[0];
  if (latest) {
    const effort = active.findLast(entry => entry.fact.kind === 'lastEffort');
    if (!effort || latest.at >= effort.at) {
      const tied = history.efforts.filter(report => report.at === latest.at);
      if (tied.some(report => report.value !== latest.value) ||
        (effort?.at === latest.at && facts.lastEffort !== latest.value)) {
        return clarify('lastEffort', tied.map(item => item.id), 'The latest effort reports disagree.');
      }
      facts.lastEffort = latest.value;
      evidenceIds.push(latest.id);
    }
  }
  if (history.concerns.some(item => item.value === 'familiar_stable_soreness')) {
    facts.symptoms = 'familiar_stable_soreness';
    evidenceIds.push(...history.concerns.map(item => item.id));
  }
  return { status: 'ready', facts, evidenceIds, limitations: [...new Set(history.limitations)] };
}
