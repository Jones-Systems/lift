import type {
  Estimate, ExerciseGuidance, FilmFinding, GuidanceContext, MovementAssessmentLogic, Observation, Option, PossibleLimit,
  Reason, RecognitionResult, Seen, Withheld,
} from '../../../pose/movementAssessment';
import {
  GUIDANCE_PREREQUISITES, GUIDANCE_RETEST, GUIDANCE_RULES, GUIDANCE_RULE_VERSION,
  type GuidanceRow, type GuidanceRule, type Practice, type Signal,
} from './catalogue';
import { guidanceStop, type GuidanceSafetyInput, type GuidanceWithheld } from './safety';

const MAX_FINDING_AGE_MS = 30 * 60 * 1000;

type CheckSetup = Readonly<{
  id: string;
  // The capture protocol binds every fixed condition, including load and effort context, to this ID.
  fixedConditionsId: string;
  changedFactorValue: string;
}>;

type Comparison = Readonly<{
  protocolId: string;
  factor: GuidanceRule['probe']['factor'];
  registeredAtMs: number;
  original: CheckSetup;
  trial: CheckSetup;
  // An independently qualified within-person change, in the units of the signal.
  minimumChange?: number;
  rows: readonly GuidanceRow[];
}>;

export type MovementGuidanceReview = Readonly<{
  // Advance the generation on correction, interruption, lost linkage or a change of account or switches.
  generation: number;
  openedAtMs: number;
  variantId: string;
  recognition: RecognitionResult;
  view: Seen['view'];
  side: Seen['side'];
  purposeId: string;
  confirmedHeelAtMs?: number;
  release: Readonly<{
    ruleVersion: string;
    expiresAtMs: number;
    readerVersion: string;
    basis: string;
    fitVersion?: string;
    retestProtocolIds: readonly string[];
  }>;
  comparisons: readonly Comparison[];
  followUp?: Readonly<{
    protocolId: string;
    originalAtMs: number;
    trialAtMs: number;
    rested: boolean;
    // The paired depth judgment comes from an independent review of the matched attempts.
    independentlyReviewedDepth?: boolean;
  }>;
  // Exact setups already permitted for this goal. An easier setup also needs a reviewed relation to the trial.
  permitted: readonly Readonly<{
    exerciseId: string;
    setupId: string;
    goalId: string;
    equipmentIds: readonly string[];
    easierThanSetupId?: string;
  }>[];
}>;

export type MovementGuidanceContext = GuidanceContext & {
  movementRecognitionEnabled?: boolean;
  movementGuidanceEnabled?: boolean;
  review?: MovementGuidanceReview;
  safetyInput?: GuidanceSafetyInput;
};

type Possible = Extract<PossibleLimit, { status: 'possible' }>;
type Suggestion = Extract<ExerciseGuidance, { status: 'suggestion' }>;
type Matched = { rule: GuidanceRule; comparison: Comparison; finding: FilmFinding };
type ActiveReview = MovementGuidanceContext & { review: MovementGuidanceReview; safetyInput: GuidanceSafetyInput };

const withheld = (reason: Reason): Withheld => ({ status: 'withheld', confidence: 'low', reason });
const id = (value: string | undefined) => typeof value === 'string' && value.trim().length > 0;
const time = (value: number) => Number.isFinite(value) && value >= 0;

function estimate(value: Estimate | undefined, max: number, tolerance: number): value is Estimate {
  return !!value && Number.isFinite(value.value) && Number.isFinite(value.low) && Number.isFinite(value.high) &&
    value.low >= 0 && value.low <= value.value && value.value <= value.high && value.high <= max &&
    Math.max(value.value - value.low, value.high - value.value) <= tolerance;
}

function admitted(context: MovementGuidanceContext): ActiveReview | GuidanceWithheld {
  const stop = guidanceStop(context.safety, context.safetyInput);
  if (stop) return stop;
  if (context.movementRecognitionEnabled !== true || context.movementGuidanceEnabled !== true) return withheld('disabled');
  const { review, nowMs, ruleVersion, safetyInput, demand } = context;
  if (!review || !safetyInput || ruleVersion !== GUIDANCE_RULE_VERSION || review.release.ruleVersion !== ruleVersion ||
      !time(nowMs) || !time(review.release.expiresAtMs) || nowMs >= review.release.expiresAtMs) return withheld('disabled');
  if (!time(review.openedAtMs) || review.openedAtMs > nowMs || !time(safetyInput.changedAtMs) ||
      safetyInput.changedAtMs > nowMs || !Number.isSafeInteger(review.generation) || review.generation < 0 ||
      review.generation !== context.reviewGeneration || !id(review.purposeId) || !id(review.release.readerVersion) ||
      !id(review.release.basis) || !id(context.goalId) || !id(context.setupId)) return withheld('not_comparable');
  const { recognition } = review;
  if (recognition.status !== 'identified' || recognition.exercise !== context.exercise ||
      (recognition.confidence !== 'high' && recognition.confidence !== 'medium') ||
      (recognition.patternConfidence !== 'high' && recognition.patternConfidence !== 'medium') ||
      !id(review.variantId) || review.variantId !== context.variantId) return withheld('insufficient_evidence');
  // Demand can accompany a qualified review. A model estimate or a gap from a filmed lower bound supplies no trigger.
  if (demand && (demand.observedLift !== review.variantId || demand.setupId !== context.setupId ||
      !id(review.release.fitVersion) || demand.fitVersion !== review.release.fitVersion ||
      [demand.flatFootShinDeg, demand.pelvisThighFlexionDeg, demand.independentHingeLimitDeg]
        .some(value => value !== undefined && !estimate(value, 180, 180)))) return withheld('not_comparable');
  return { ...context, review, safetyInput };
}

function applies(finding: FilmFinding, context: ActiveReview, setupId: string): boolean {
  const { review, nowMs } = context;
  const a = finding.applicability, seen = finding.finding;
  return finding.kind === 'film_finding' && finding.version === 1 && seen.status === 'observed' &&
    finding.readerVersion === review.release.readerVersion && seen.basis === review.release.basis &&
    (seen.confidence === 'medium' || seen.confidence === 'high') &&
    (seen.rep === null || (Number.isSafeInteger(seen.rep) && seen.rep >= 0)) &&
    a.exercise === context.exercise && a.variantId === review.variantId && a.setupId === setupId &&
    a.purposeId === review.purposeId && a.reviewGeneration === review.generation &&
    (review.view === 'side' || review.view === 'front' || review.view === 'oblique') &&
    (review.side === 'left' || review.side === 'right' || review.side === 'both') &&
    seen.view === review.view && a.view === review.view && seen.side === review.side && a.side === review.side &&
    time(finding.observedAtMs) && time(finding.expiresAtMs) &&
    finding.observedAtMs >= review.openedAtMs && finding.observedAtMs > context.safetyInput.changedAtMs &&
    finding.observedAtMs <= nowMs && nowMs < finding.expiresAtMs &&
    finding.expiresAtMs - finding.observedAtMs <= MAX_FINDING_AGE_MS;
}

function permitted(context: ActiveReview, exerciseId: string, setupId: string, equipment: readonly string[] = [],
  easierThanSetupId?: string,
): boolean {
  const available = (item: string) => context.equipmentIds.includes(item) && !context.exclusions.includes(item);
  return !context.exclusions.includes(exerciseId) && !context.exclusions.includes(setupId) &&
    equipment.every(available) &&
    context.review.permitted.some(option => option.exerciseId === exerciseId && option.setupId === setupId &&
      option.goalId === context.goalId && option.equipmentIds.every(available) &&
      (easierThanSetupId === undefined || option.easierThanSetupId === easierThanSetupId));
}

function comparisonFor(rule: GuidanceRule, context: ActiveReview): Comparison | undefined {
  const checks = context.review.comparisons.filter(item => item.protocolId === rule.check.protocolId);
  if (checks.length !== 1) return;
  const [check] = checks;
  const { original, trial } = check;
  if (check.factor !== rule.probe.factor || !time(check.registeredAtMs) || check.registeredAtMs > context.nowMs ||
      original.id !== context.setupId || trial.id === original.id ||
      !id(trial.id) || !id(original.fixedConditionsId) || original.fixedConditionsId !== trial.fixedConditionsId ||
      !id(original.changedFactorValue) || !id(trial.changedFactorValue) ||
      original.changedFactorValue === trial.changedFactorValue ||
      !GUIDANCE_PREREQUISITES.every(row => check.rows.includes(row))) return;
  if (rule.probe.result === 'depth' && !check.rows.includes('D')) return;
  if (rule.probe.result === 'angle' &&
      (check.minimumChange === undefined || !Number.isFinite(check.minimumChange) || check.minimumChange <= 0)) return;
  return check;
}

function read(signal: Signal, observation: Observation): Estimate | boolean | undefined {
  if (signal === 'heel' && observation.kind === 'heel') {
    if (observation.lifted === false) return false;
    if (observation.lifted === true && estimate(observation.onsetDeg, 180, 6)) return true;
  }
  if (observation.kind === 'number' && observation.metric === signal) {
    if (estimate(observation.estimate, 180, 5)) return observation.estimate;
  }
}

function matchFinding(
  rule: GuidanceRule, comparison: Comparison, findings: readonly FilmFinding[], confirmedHeelAtMs: number | undefined,
): FilmFinding | 'ambiguous' | undefined {
  let selected: FilmFinding | undefined;
  for (const signal of rule.signals) {
    if (!signal.rows.every(row => comparison.rows.includes(row))) continue;
    let min = -Infinity, max = Infinity;
    let heel: boolean | undefined;
    let latest: FilmFinding | undefined;
    for (const finding of findings) {
      const value = read(signal.key, finding.finding.observation);
      if (value === undefined) continue;
      if (typeof value === 'boolean') {
        if (heel !== undefined && heel !== value) return 'ambiguous';
        heel = value;
      } else {
        min = Math.max(min, value.low);
        max = Math.min(max, value.high);
        if (min > max) return 'ambiguous';
      }
      if (heel === true && finding.observedAtMs !== confirmedHeelAtMs) continue;
      if (heel !== false && (!latest || finding.observedAtMs > latest.observedAtMs)) latest = finding;
      else if (latest && finding.observedAtMs === latest.observedAtMs &&
          (finding.finding.rep !== latest.finding.rep ||
            JSON.stringify(finding.finding.observation) !== JSON.stringify(latest.finding.observation))) return 'ambiguous';
    }
    selected ??= latest;
  }
  return selected;
}

function matchedRule(
  rules: readonly GuidanceRule[], findings: readonly FilmFinding[], context: ActiveReview,
): Matched | Withheld {
  if (!permitted(context, context.variantId, context.setupId)) return withheld('insufficient_evidence');
  const candidates = findings.filter(item => applies(item, context, context.setupId));
  let matched: Matched | undefined;
  for (const rule of rules) {
    const { recognition } = context.review;
    if (rule.status !== 'reviewed' || rule.exercise !== context.exercise || rule.variantId !== context.variantId ||
        recognition.status !== 'identified' || recognition.pattern !== rule.pattern) continue;
    const comparison = comparisonFor(rule, context);
    if (!comparison || !permitted(context, rule.practice.exerciseId, comparison.trial.id, rule.practice.equipment)) continue;
    const earlierFindings = candidates.filter(item => item.observedAtMs <= comparison.registeredAtMs);
    const finding = matchFinding(rule, comparison, earlierFindings, context.review.confirmedHeelAtMs);
    if (finding === 'ambiguous' || (finding && matched)) return withheld('ambiguous');
    if (finding) matched = { rule, comparison, finding };
  }
  return matched ?? withheld('insufficient_evidence');
}

function supports({ rule, comparison, finding }: Matched, followUp: FilmFinding): boolean {
  const next = followUp.finding.observation;
  if (rule.probe.result === 'depth') {
    return next.kind === 'comparison' && next.change === rule.probe.factor && next.deeper === true;
  }
  const before = read(rule.probe.signal, finding.finding.observation);
  const after = read(rule.probe.signal, next);
  if (!before || !after || typeof before === 'boolean' || typeof after === 'boolean') return false;
  const gap = rule.probe.direction === 'up' ? after.low - before.high : before.low - after.high;
  return gap > (comparison.minimumChange ?? Infinity);
}

const option = ({ exerciseId, setup, cue }: Practice): Option => ({ exerciseId, setup, cue, doseId: null });

// A possible limit belongs to this in-memory review and a particular registered comparison.
// The association stays in memory and is omitted by serialization.
export function createMovementGuidance(rules: readonly GuidanceRule[]) {
  const binding = Symbol('movement guidance review');
  type LinkedLimit = Possible & { readonly [binding]: string };
  function possible({ rule, finding, comparison }: Matched, context: ActiveReview): LinkedLimit {
    const { generation, openedAtMs, purposeId } = context.review;
    const { factor, original, trial, minimumChange, registeredAtMs } = comparison;
    return {
      status: 'possible', observation: finding, questionToCheck: rule.question,
      alternatives: rule.alternatives, followUp: rule.check,
      confidence: finding.finding.confidence, evidenceIds: rule.evidenceIds,
      [binding]: JSON.stringify([generation, openedAtMs, purposeId, context.goalId, context.safetyInput.changedAtMs,
        rule.check.protocolId, factor, registeredAtMs, original, trial, minimumChange, finding]),
    };
  }

  function consider(findings: readonly FilmFinding[], context: MovementGuidanceContext): Possible | GuidanceWithheld {
    const current = admitted(context);
    if ('status' in current) return current;
    const match = matchedRule(rules, findings, current);
    return 'status' in match ? match : possible(match, current);
  }

  function suggest(
    limit: PossibleLimit, followUp: FilmFinding | Withheld, context: MovementGuidanceContext,
  ): Suggestion | GuidanceWithheld {
    const current = admitted(context);
    if ('status' in current) return current;
    if (limit.status === 'withheld') return withheld(limit.reason);
    const match = matchedRule(rules, [limit.observation], current);
    if ('status' in match) return match;
    const basis = possible(match, current);
    if ((limit as Partial<LinkedLimit>)[binding] !== basis[binding]) return withheld('not_comparable');
    if ('status' in followUp) return withheld(followUp.reason);
    const { rule, comparison, finding } = match;
    const link = current.review.followUp;
    if (!comparison.rows.includes('G') || !current.review.release.retestProtocolIds.includes(GUIDANCE_RETEST.protocolId) ||
        !link || link.rested !== true || link.protocolId !== comparison.protocolId ||
        link.originalAtMs !== finding.observedAtMs || link.trialAtMs !== followUp.observedAtMs ||
        link.trialAtMs <= comparison.registeredAtMs || !applies(followUp, current, comparison.trial.id)) return withheld('not_comparable');
    if (rule.probe.result === 'depth' && link.independentlyReviewedDepth !== true) return withheld('insufficient_evidence');
    if (!supports(match, followUp)) return withheld('insufficient_evidence');
    const { easier } = rule;
    if (easier.setupId === comparison.trial.id || !permitted(current, easier.exerciseId, easier.setupId, easier.equipment,
      comparison.trial.id)) return withheld('insufficient_evidence');

    return {
      status: 'suggestion', basis, followUpResult: followUp,
      why: 'The attempts differed. The setup, practice or ordinary variation could play a part.',
      practice: option(rule.practice), easier: option(easier), replacesExerciseId: null, retest: GUIDANCE_RETEST,
      confidence: finding.finding.confidence === 'high' && followUp.finding.confidence === 'high' ? 'high' : 'medium',
      evidenceIds: rule.evidenceIds,
    };
  }

  return { consider, suggest };
}

export const { consider, suggest } = createMovementGuidance(GUIDANCE_RULES) satisfies
  Pick<MovementAssessmentLogic, 'consider' | 'suggest'>;
