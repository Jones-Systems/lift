import type { AdaptiveFact, AdaptiveHold, Symptom } from '../../../../../../services/api/src/planning/adaptive/contracts';
import { readChangeHold } from '../../adaptive/replies';
import { efforts, lastEfforts, symptoms, validId } from '../../adaptive/updates';
import { STARTING_CHECK } from '../../baseline/protocol';
import { isInterruptRoute, isWarning, safeCheckIn, stopGuidance, type Warning } from '../../adaptive/safety';
import { emptyBaseline, endsCheck, mayRepeat, readBaseline, type Baseline, type StepResult } from '../../baseline/model';
import { dense, plain } from './input';
import { snapshot } from './snapshot';
import { resolvedCheckIn } from './resolution';
import type { GuidanceContext, Withheld } from '../../../pose/movementAssessment';

type AttemptState = 'complete' | 'stopped' | 'unwell' | 'interrupted' | 'skipped' | 'unknown';
type HelpState = 'clear' | 'get_help_now' | 'unknown';
type Stop = AdaptiveHold | NonNullable<ReturnType<typeof stopGuidance>>
  | Exclude<AttemptState, 'complete' | 'unknown'> | 'get_help_now';
export type GuidanceWithheld = Withheld & { readonly stop?: Stop };

export type GuidanceSafetyInput = Readonly<{
  // The start of the current answers, on the same clock as the finding.
  changedAtMs: number;
  attempt: AttemptState;
  help: HelpState;
  checkIn: Parameters<typeof safeCheckIn>[0] | null;
  hold: AdaptiveHold | null;
  baseline?: Baseline;
  baselineStep?: StepResult;
}>;

const withStop = (stop?: Stop): GuidanceWithheld => ({
  status: 'withheld', confidence: 'low', reason: 'safety_hold', ...(stop === undefined ? {} : { stop }),
});

const routes = { emergency: 7, urgent: 5, same_day: 4, clinical_review: 3 };
function priority(stop?: Stop): number {
  if (!stop) return 0;
  if (typeof stop === 'string') return stop === 'get_help_now' ? 6 : 2;
  return 'route' in stop ? routes[stop.route] : 1;
}

const text = (value: unknown) => typeof value === 'string' && !!value.trim();
const strings = (value: unknown) => dense(value) && value.every(text);

// The app handles safety holds. Other replies include non-symptom questions.
function decision(value: unknown): Stop | undefined {
  if (value === 'get_help_now' || value === 'stopped' || value === 'interrupted' ||
      value === 'unwell' || value === 'skipped') return value;
  if (!plain(value) || !('status' in value)) return;
  const stop = value as Exclude<Stop, string>;
  if (!text(stop.message)) return;
  if (stop.status === 'local') return Object.keys(stop).length === 3 && isInterruptRoute(stop.route) ? stop : undefined;
  if (stop.applied !== false || !strings(stop.evidenceIds)) return;
  if (stop.status === 'interrupt' || (stop.status === 'clarify' && stop.field === 'symptoms')) {
    if (stop.status === 'interrupt' && !dense(stop.references)) return;
    try { return readChangeHold(stop) ?? undefined; } catch { return; }
  }
  if (Object.keys(stop).length !== 6) return;
  if (stop.status === 'clarify' && text(stop.question) && ['context', 'correction', 'goal',
    'equipment', 'minutes', 'avoidExercises', 'effort', 'lastEffort'].includes(stop.field)) return stop;
  if ((stop.status === 'infeasible' || stop.status === 'unavailable') && strings(stop.codes) &&
      dense(stop.excluded) && stop.excluded.length <= 32 && stop.excluded.every(item => plain(item) &&
        Object.keys(item).length === 2 && validId(item.optionId) && strings(item.codes))) return stop;
}

// A gap invalidates the enclosing record, not the other entries. Visit only
// present indices, even on a very long sparse list. Never use an input iterator.
function entriesOf<T>(list: readonly T[] | undefined): readonly T[] {
  if (!Array.isArray(list)) return [];
  if (dense(list as unknown)) return list;
  return Object.keys(list).filter(key => /^(0|[1-9]\d*)$/.test(key) && Number(key) < list.length)
    .map(key => list[Number(key)]!);
}

// A copied list can have numeric keys or one extra array. Never descend into
// options or infer a selection from a key, identifier or label.
function warningList(value: unknown): Warning[] {
  const list = dense(value) && value.length === 1 && typeof value[0] === 'object' ? value[0] : value;
  const entries = Array.isArray(list) ? entriesOf(list) : plain(list) && Object.keys(list).every(k => /^(0|[1-9]\d*)$/.test(k))
    ? Object.values(list) : [];
  return entries.filter(knownWarning);
}

export function strongestStop(...inputs: readonly unknown[]): GuidanceWithheld | undefined {
  const { data, valid, damaged } = snapshot(inputs);
  return collect(damaged, undefined, data) ?? (valid ? undefined : withStop());
}

function collect(
  damaged: ReadonlySet<object>, input?: GuidanceSafetyInput, evidence: unknown = [], current: unknown = input,
): GuidanceWithheld | undefined {
  let best: Stop | undefined;
  let held = false;
  function offer(stop?: Stop) {
    if (priority(stop) > priority(best)) best = stop;
  }
  // Compare ordinary records first, preserving stopGuidance's local tie break.
  const reports = new Set<Warning>();
  const { baseline, checkIn, baselineStep: step, attempt, help, hold } = input ?? {};
  if (baseline && !damaged.has(baseline) && completeBaseline(baseline)) for (const code of baseline.warnings) reports.add(code);
  const answers = checkIn && !damaged.has(checkIn) && validAnswers(checkIn) ? reports : new Set<Warning>();
  for (const turn of entriesOf(checkIn?.turns)) {
    for (const fact of entriesOf(turn?.facts)) {
      if (fact?.kind === 'symptoms' && !damaged.has(fact) && validFact(fact) && knownWarning(fact.value)) answers.add(fact.value);
    }
  }
  offer(stopGuidance(reports, null) ?? undefined);
  if (plain(hold) && !damaged.has(hold)) offer(decision(hold));
  if (help === 'get_help_now') offer(help);
  const stopped = attempt === 'stopped' || attempt === 'unwell' || attempt === 'skipped' || attempt === 'interrupted';
  if (stopped && input && !damaged.has(input)) offer(attempt);
  if (step && !damaged.has(step) && completeStep(step)) offer(stepStop(step));
  const history = new Set(baseline && plain(baseline.steps) ? Object.values(baseline.steps) : []);
  for (const saved of history) {
    if (saved && saved !== 'skipped' && !damaged.has(saved) && completeStep(saved) && endsCheck(saved)) offer('stopped');
  }
  if (Array.isArray(evidence)) for (const prior of entriesOf(evidence)) {
    if (plain(prior) && !damaged.has(prior) && 'reason' in prior && prior.reason === 'safety_hold' && 'stop' in prior &&
        'status' in prior && prior.status === 'withheld' && 'confidence' in prior && prior.confidence === 'low' &&
        Object.keys(prior).length === 4) offer(decision(prior.stop));
  }

  // Only a stronger recovered decision can replace a validated one.
  if (stopped && input && damaged.has(input)) offer(attempt);
  if (answers !== reports) offer(stopGuidance(answers, null) ?? undefined);
  const pending: [unknown, boolean][] = [[evidence, true], [current, true]];
  const seen = new Set<object>();
  while (pending.length) {
    const [value, reportsAllowed] = pending.pop()!;
    if (!value || typeof value !== 'object' || seen.has(value)) continue;
    seen.add(value);
    if (('reason' in value && value.reason === 'safety_hold') || ('hold' in value && value.hold !== null) ||
        ('stop' in value && !('way' in value))) held = true;
    if (!damaged.has(value) && 'status' in value) offer(decision(value));
    if (reportsAllowed && 'warnings' in value) offer(stopGuidance(new Set(warningList(value.warnings)), null) ?? undefined);
    if (reportsAllowed && 'way' in value && !damaged.has(value) &&
        !history.has(value as StepResult) && completeStep(value as StepResult)) {
      offer(stepStop(value as StepResult));
    }
    for (const key of Reflect.ownKeys(value).reverse()) {
      const child = Reflect.get(value, key);
      if (child && typeof child === 'object') pending.push([child, reportsAllowed &&
        !['warnings', 'options', 'key', 'label', 'id'].includes(String(key))]);
    }
  }
  return best || held ? withStop(best) : undefined;
}

function stepStop(step: StepResult) {
  if (endsCheck(step) || !mayRepeat(step)) return 'stopped';
  if (step.interrupted || step.stop === 'interrupted') return 'interrupted';
}

const knownWarning = (value: unknown): value is Warning =>
  typeof value === 'string' && Object.hasOwn(symptoms, value) && isWarning(value as Symptom);

function validFact(fact: AdaptiveFact): boolean {
  if (!plain(fact) || !validId(fact?.id) || (fact.corrects !== undefined && !validId(fact.corrects)) ||
      Object.keys(fact).some(key => !['kind', 'id', 'corrects', 'value'].includes(key))) return false;
  switch (fact.kind) {
    case 'symptoms': return typeof fact.value === 'string' && Object.hasOwn(symptoms, fact.value);
    case 'goal': return validId(fact.value);
    case 'minutes': return Number.isInteger(fact.value) && fact.value >= 0 && fact.value <= 180;
    case 'equipment': case 'avoidExercises':
      return dense(fact.value) && fact.value.length <= 30 && new Set(fact.value).size === fact.value.length &&
        Array.from(fact.value).every(validId);
    case 'effort': return typeof fact.value === 'string' && Object.hasOwn(efforts, fact.value);
    case 'lastEffort': return typeof fact.value === 'string' && Object.hasOwn(lastEfforts, fact.value);
    default: return false;
  }
}

function validTime(at: string): boolean {
  if (typeof at !== 'string' || at.length > 32 || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z$/.test(at)) return false;
  const time = Date.parse(at);
  // Date.parse silently normalizes impossible dates and 24:00.
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 16) === at.slice(0, 16);
}

function validAnswers(checkIn: GuidanceSafetyInput['checkIn']): boolean {
  return !!checkIn && plain(checkIn) && Object.keys(checkIn).length === 3 && validId(checkIn.planId) &&
    Number.isSafeInteger(checkIn.expectedRevision) && checkIn.expectedRevision > 0 &&
    dense(checkIn.turns) && checkIn.turns.length <= 32 && checkIn.turns.every(turn =>
      plain(turn) && Object.keys(turn).length === 4 && validId(turn.id) && validTime(turn.at) &&
      (turn.source === 'user' || turn.source === 'suggestion') &&
      dense(turn.facts) && turn.facts.length > 0 && turn.facts.length <= 12 && turn.facts.every(validFact));
}

// Compare with the existing reader without letting it silently repair missing fields.
// The baseline's selection arrays are sets. Their display order is not significant.
function unchanged(raw: unknown, read: unknown): boolean {
  if (raw === read) return true;
  if (!raw || !read || typeof raw !== 'object' || typeof read !== 'object') return false;
  if (Array.isArray(read)) {
    return dense(raw) && raw.length === read.length && read.every(value => raw.includes(value));
  }
  if (!plain(raw) || Object.keys(raw).length !== Object.keys(read).length) return false;
  return Object.entries(read).every(([key, value]) => Object.hasOwn(raw, key) && unchanged(Reflect.get(raw, key), value));
}

function completeBaseline(baseline: Baseline): boolean {
  const parsed = readBaseline(baseline);
  return !!parsed && parsed.protocol === STARTING_CHECK.version && unchanged(baseline, parsed) &&
    Object.values(parsed.steps).every(saved => saved === 'skipped' || (saved && saved.pain !== null && saved.stop !== null));
}

function completeStep(step: StepResult): boolean {
  const baseline = emptyBaseline(STARTING_CHECK, new Date(0));
  return plain(step) && STARTING_CHECK.steps.some(({ id }) =>
    unchanged(step, readBaseline({ ...baseline, steps: { [id]: step } })?.steps[id]));
}

export function guidanceStop(
  safety: GuidanceContext['safety'], input?: GuidanceSafetyInput,
): GuidanceWithheld | null {
  const { data, valid, damaged } = snapshot(input);
  return collect(damaged, data) ?? (valid ? clearance(safety, data) : withStop());
}

// The two decision paths share one snapshot across safety, evidence and matching.
export function readReview<C extends { safety: GuidanceContext['safety']; safetyInput?: GuidanceSafetyInput }, E>(
  current: C, evidence: E,
) {
  const { data, valid, damaged } = snapshot({ current, evidence });
  const stop = collect(damaged, data.current?.safetyInput, data.evidence, data.current) ??
    (valid ? clearance(data.current?.safety, data.current?.safetyInput) : withStop());
  return { ...data, stop };
}

function clearance(safety: GuidanceContext['safety'], input?: GuidanceSafetyInput): GuidanceWithheld | null {
  if (!plain(input) || !input || input.hold !== null || Object.keys(input).some(key => ![
    'reviewToken', 'reviewGeneration', 'changedAtMs', 'checkedAtMs', 'attempt', 'help', 'checkIn', 'hold', 'baseline', 'baselineStep',
  ].includes(key))) return withStop();
  const { baseline, checkIn, attempt, baselineStep: step } = input;
  if (!validAnswers(checkIn) || (baseline !== undefined && !completeBaseline(baseline)) ||
      (step !== undefined && (!step || !completeStep(step) || !mayRepeat(step) || step.stop === null || step.pain !== 'none'))) return withStop();
  // Use the final turn's wall clock. A fresh server decision is still required at use.
  const last = checkIn?.turns.at(-1);
  return safety === 'eligible_for_review' && attempt === 'complete' && input.help === 'clear' &&
    checkIn && last && safeCheckIn(checkIn) && resolvedCheckIn(checkIn, Date.parse(last.at)) ? null : withStop();
}
