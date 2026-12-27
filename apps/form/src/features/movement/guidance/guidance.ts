import type {
  Estimate, ExerciseGuidance, FilmFinding, FilmingCheckResult, FramingTarget, GuidanceContext, MovementAssessmentLogic,
  Observation, Option, PossibleLimit, Reason, RecognitionResult, Seen, Withheld,
} from '../../../pose/movementAssessment';
import {
  GUIDANCE_PREREQUISITES, GUIDANCE_RETEST, GUIDANCE_RULES, GUIDANCE_RULE_VERSION,
  type GuidanceRow, type GuidanceRule, type Practice, type Signal,
} from './catalogue';
import { detachedResult, snapshot } from './snapshot';
import { validInputs } from './input';
import { readReview, type GuidanceSafetyInput, type GuidanceWithheld } from './safety';

// Snapshot JSON fields independent of insertion order. Arrays retain their order.
// Review and capture symbols are checked separately by identity.
function recordKey(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
    return Object.fromEntries(Object.entries(item).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  });
}

const MAX_FINDING_AGE_MS = 30 * 60 * 1000;

// Mint once per person and review session. Do not persist or reconstruct from a generation number.
type ReviewBound = { readonly reviewToken: symbol };
// Capture and filming check receive the same token when the clip is recorded.
type Capture = ReviewBound & { readonly clipToken: symbol };
export type GuidanceFinding<T extends Observation = Observation> = FilmFinding<T> & Capture & {
  readonly filming: Pick<FilmingCheckResult, 'status' | 'confidence' | 'measurements'> & Capture &
    Readonly<Pick<Seen, 'side' | 'view'>>;
};

type FactorValue = 'flat' | 'raised' | 'unsupported' | 'supported' | 'unknown'
  | Readonly<{ unit: string; estimate: Estimate }>;

type CheckSetup = Readonly<{
  id: string;
  // The capture protocol binds every fixed condition, including load and effort context, to this ID.
  fixedConditionsId: string;
  changedFactorValue: FactorValue;
}>;

type Comparison = ReviewBound & Readonly<{
  protocolId: string;
  factor: GuidanceRule['probe']['factor'];
  registeredAtMs: number;
  original: CheckSetup;
  trial: CheckSetup;
  // The reviewed protocol must apply to the actual starting observation.
  start: Readonly<{
    observedAtMs: number;
    applicability: 'applicable' | 'not_applicable' | 'unknown' | 'needs_clinician_decision';
  }>;
  // An independently qualified within-person change, in the units of the signal.
  minimumChange?: number;
  rows: readonly GuidanceRow[];
}>;

type MovementConfirmation = ReviewBound & Readonly<{
  status: 'confirmed';
  source: 'person';
  exercise: GuidanceContext['exercise'];
  variantId: string;
  reviewGeneration: number;
  confirmedAtMs: number;
}> | Readonly<{ status: 'unconfirmed' | 'unknown' }>;

type DecisionCheck = ReviewBound & Readonly<{
  // Read the current decision inputs at the same monotone tick as this call.
  checkedAtMs: number;
  changedAtMs: number;
  reviewGeneration: number;
}>;

type Eligibility = DecisionCheck & Readonly<{
  status: 'eligible' | 'ineligible' | 'unknown' | 'needs_clinician_decision';
  goalId: string;
  equipmentIds: readonly string[];
  exclusions: readonly string[];
  permitted: readonly Readonly<{
    exerciseId: string;
    setupId: string;
    goalId: string;
    equipmentIds: readonly string[];
    easierThanSetupId?: string;
  }>[];
}>;

type Retest = ReviewBound & Readonly<{
  protocolId: string;
  comparisonProtocolId: string;
  originalAtMs: number;
  trialAtMs: number;
  fixedConditionsId: string;
  rested: boolean | null;
  result: GuidanceFinding<Extract<Observation, { kind: 'retest' }>>;
}>;

export type MovementGuidanceReview = ReviewBound & Readonly<{
  // Advance the generation on correction, interruption, lost linkage or a change of account or switches.
  generation: number;
  openedAtMs: number;
  variantId: string;
  recognition: RecognitionResult & Partial<ReviewBound>;
  confirmation: MovementConfirmation;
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
  followUp?: ReviewBound & Readonly<{
    protocolId: string;
    originalAtMs: number;
    trialAtMs: number;
    rested: boolean;
    // The paired depth judgment comes from an independent review of the matched attempts.
    independentlyReviewedDepth?: boolean;
  }>;
  retest?: Retest;
}>;

export type MovementGuidanceContext = GuidanceContext & {
  movementRecognitionEnabled?: boolean;
  movementGuidanceEnabled?: boolean;
  review?: MovementGuidanceReview;
  safetyInput?: GuidanceSafetyInput & DecisionCheck;
  eligibility?: Eligibility;
};

type Possible = Extract<PossibleLimit, { status: 'possible' }>;
type Suggestion = Extract<ExerciseGuidance, { status: 'suggestion' }>;
type Matched = { rule: GuidanceRule; comparison: Comparison; finding: GuidanceFinding };
type ActiveReview = MovementGuidanceContext & {
  review: MovementGuidanceReview;
  safetyInput: GuidanceSafetyInput & DecisionCheck;
  eligibility: Eligibility;
};

const withheld = (reason: Reason): Withheld => ({ status: 'withheld', confidence: 'low', reason });
const id = (value: string | undefined) => typeof value === 'string' && value.trim().length > 0 && value.trim() !== 'unknown';
const time = (value: number) => Number.isFinite(value) && value >= 0;

function estimate(value: Estimate | undefined, max: number, tolerance: number): value is Estimate {
  return !!value && Number.isFinite(value.value) && Number.isFinite(value.low) && Number.isFinite(value.high) &&
    value.low >= 0 && value.low <= value.value && value.value <= value.high && value.high <= max &&
    Math.max(value.value - value.low, value.high - value.value) <= tolerance;
}

function decisionBlock(check: DecisionCheck, context: MovementGuidanceContext, missingReason: Reason): Reason | undefined {
  if (!time(check.checkedAtMs) || !time(check.changedAtMs) || !Number.isSafeInteger(check.reviewGeneration)) return missingReason;
  if (check.reviewToken !== context.review?.reviewToken || check.reviewGeneration !== context.reviewGeneration) return 'not_comparable';
  if (check.checkedAtMs !== context.nowMs || check.changedAtMs > check.checkedAtMs) return 'stale_review';
}

function admitted(context: MovementGuidanceContext, evidence: readonly unknown[], followUp = false): ActiveReview | GuidanceWithheld {
  if (!context || typeof context !== 'object') return withheld('invalid_input');
  if ('status' in context) return withheld('invalid_input');
  if (context.movementRecognitionEnabled !== true || context.movementGuidanceEnabled !== true) return withheld('disabled');
  const { review, nowMs, ruleVersion, safetyInput, eligibility, demand } = context;
  if (!review?.release || !safetyInput || ruleVersion !== GUIDANCE_RULE_VERSION || review.release.ruleVersion !== ruleVersion ||
      !time(nowMs) || !time(review.release.expiresAtMs) || nowMs >= review.release.expiresAtMs) return withheld('disabled');
  if (typeof review.reviewToken !== 'symbol' || !time(review.openedAtMs) || review.openedAtMs > nowMs ||
      !Number.isSafeInteger(review.generation) || review.generation < 0 || review.generation !== context.reviewGeneration ||
      !id(review.purposeId) || !id(review.release.readerVersion) ||
      !id(review.release.basis) || !id(context.goalId) || !id(context.setupId)) return withheld('not_comparable');
  const safetyBlock = decisionBlock(safetyInput, context, 'safety_unverified');
  if (safetyBlock) return withheld(safetyBlock);
  if (safetyInput.hold !== null) return withheld('safety_unverified');
  const { recognition, confirmation } = review;
  if (recognition?.status !== 'identified' || recognition.reviewToken !== review.reviewToken ||
      recognition.exercise !== context.exercise ||
      (recognition.confidence !== 'high' && recognition.confidence !== 'medium') ||
      (recognition.patternConfidence !== 'high' && recognition.patternConfidence !== 'medium') ||
      !id(review.variantId) || review.variantId !== context.variantId) return withheld('insufficient_evidence');
  if (confirmation?.status !== 'confirmed' || confirmation.source !== 'person' || !time(confirmation.confirmedAtMs)) {
    return withheld('movement_unconfirmed');
  }
  if (confirmation.reviewToken !== review.reviewToken) return withheld('not_comparable');
  if (confirmation.reviewGeneration !== review.generation || confirmation.confirmedAtMs < review.openedAtMs ||
      confirmation.confirmedAtMs > nowMs) return withheld('stale_review');
  if (confirmation.exercise !== recognition.exercise || confirmation.variantId !== review.variantId) return withheld('not_comparable');

  if (!eligibility) return withheld('eligibility_unknown');
  const eligibilityBlock = decisionBlock(eligibility, context, 'eligibility_unknown');
  if (eligibilityBlock) return withheld(eligibilityBlock);
  if (eligibility.goalId !== context.goalId) return withheld('not_comparable');
  if (eligibility.status === 'needs_clinician_decision') return withheld('needs_clinician_decision');
  if (eligibility.status === 'ineligible') return withheld('ineligible');
  if (eligibility.status !== 'eligible' || !Array.isArray(eligibility.permitted) ||
      !Array.isArray(eligibility.equipmentIds) || !Array.isArray(eligibility.exclusions)) return withheld('eligibility_unknown');
  // Demand can accompany a qualified review. A model estimate or a gap from a filmed lower bound supplies no trigger.
  if (demand && (demand.observedLift !== review.variantId || demand.setupId !== context.setupId ||
      !id(review.release.fitVersion) || demand.fitVersion !== review.release.fitVersion ||
      [demand.flatFootShinDeg, demand.pelvisThighFlexionDeg, demand.independentHingeLimitDeg]
        .some(value => value !== undefined && !estimate(value, 180, 180)))) return withheld('not_comparable');
  if (!validInputs(context, evidence, followUp)) {
    // Preserve specific refusal reasons for incomplete protocols.
    if (review.retest && !review.retest.result) return withheld('retest_missing');
    if (review.retest?.result?.finding?.observation?.kind === 'retest' &&
        !review.retest.result.finding.observation.outcome) return withheld('retest_unknown');
    if (Array.isArray(review.comparisons)) {
      for (const check of review.comparisons) {
        if (!check?.start) return withheld('insufficient_evidence');
        if (!check.original?.changedFactorValue || !check.trial?.changedFactorValue) return withheld('comparison_direction_unknown');
      }
    }
    return withheld('not_comparable');
  }
  const permissions = eligibility.permitted.map(option => recordKey([option.exerciseId, option.setupId, option.goalId]));
  if (new Set(permissions).size !== permissions.length) return withheld('ambiguous');
  return { ...context, review, safetyInput, eligibility };
}

function currentFinding(finding: FilmFinding, context: ActiveReview): boolean {
  const { observedAtMs, expiresAtMs } = finding;
  return time(observedAtMs) && time(expiresAtMs) && observedAtMs >= context.review.openedAtMs &&
    observedAtMs > context.safetyInput.changedAtMs && observedAtMs <= context.nowMs && context.nowMs < expiresAtMs &&
    expiresAtMs - observedAtMs <= MAX_FINDING_AGE_MS;
}

function targetFor(observation: Observation): FramingTarget | undefined {
  if (observation.kind === 'number') return observation.metric;
  if (observation.kind !== 'comparison' && observation.kind !== 'retest') return observation.kind;
}

function framed(finding: Partial<GuidanceFinding>, target?: FramingTarget): boolean {
  const { filming } = finding;
  if (typeof finding.clipToken !== 'symbol' || finding.clipToken === finding.reviewToken || filming?.clipToken !== finding.clipToken ||
      filming.reviewToken !== finding.reviewToken || filming.side !== finding.finding?.side ||
      filming.view !== finding.finding?.view) return false;
  if (filming.status !== 'ready' || (filming.confidence !== 'high' && filming.confidence !== 'medium') ||
      !Array.isArray(filming.measurements)) return false;
  if (!target) return true; // Paired depth uses its own independent review.
  const matches = filming.measurements.filter(item => item?.target === target);
  const [match] = matches;
  return matches.length === 1 && match.status === 'framed' &&
    (match.confidence === 'high' || match.confidence === 'medium');
}

function applies(finding: FilmFinding & Partial<ReviewBound>, context: ActiveReview, setupId: string,
  target?: FramingTarget,
): finding is GuidanceFinding {
  const { review } = context;
  if (!finding || finding.reviewToken !== review.reviewToken) return false;
  const a = finding.applicability, seen = finding.finding;
  return finding.kind === 'film_finding' && finding.version === 1 && !!a && seen?.status === 'observed' && !!seen.observation &&
    framed(finding, target ?? targetFor(seen.observation)) &&
    finding.readerVersion === review.release.readerVersion && seen.basis === review.release.basis &&
    (seen.confidence === 'medium' || seen.confidence === 'high') &&
    (seen.rep === null || (Number.isSafeInteger(seen.rep) && seen.rep >= 0)) &&
    a.exercise === context.exercise && a.variantId === review.variantId && a.setupId === setupId &&
    a.purposeId === review.purposeId && a.reviewGeneration === review.generation &&
    // All current guidance signals (heel and joint angles) require the visible side view.
    review.view === 'side' && (review.side === 'left' || review.side === 'right') &&
    seen.view === review.view && a.view === review.view && seen.side === review.side && a.side === review.side &&
    currentFinding(finding, context);
}

function permissionBlock(context: ActiveReview, exerciseId: string, setupId: string, equipment: readonly string[] = [],
  easierThanSetupId?: string,
): Reason | undefined {
  const { equipmentIds, exclusions, permitted } = context.eligibility;
  const available = (item: string) => equipmentIds.includes(item) && !exclusions.includes(item);
  if (exclusions.includes(exerciseId) || exclusions.includes(setupId) || !equipment.every(available)) return 'ineligible';
  const options = permitted.filter(option => option?.exerciseId === exerciseId &&
    option.setupId === setupId && option.goalId === context.goalId);
  if (options.length > 1) return 'ambiguous';
  const [option] = options;
  if (!option || !Array.isArray(option.equipmentIds)) return 'eligibility_unknown';
  if (!option.equipmentIds.every(available)) return 'ineligible';
  if (easierThanSetupId !== undefined && option.easierThanSetupId !== easierThanSetupId) return 'not_comparable';
}

function settingBlock(probe: GuidanceRule['probe'], before: FactorValue, after: FactorValue): Reason | undefined {
  if (probe.result === 'depth') {
    if (before === probe.from && after === probe.to) return;
    if ((before === probe.from || before === probe.to) && (after === probe.from || after === probe.to)) {
      return 'comparison_wrong_direction';
    }
    return 'comparison_direction_unknown';
  }
  if (!before || !after || typeof before !== 'object' || typeof after !== 'object' ||
      !id(before.unit) || before.unit === 'unknown' || !id(after.unit) || after.unit === 'unknown' ||
      !estimate(before.estimate, Infinity, Infinity) || !estimate(after.estimate, Infinity, Infinity)) {
    return 'comparison_direction_unknown';
  }
  if (before.unit !== after.unit) return 'not_comparable';
  if (probe.settingDirection !== 'up' && probe.settingDirection !== 'down') return 'comparison_direction_unknown';
  if (after.estimate.low > before.estimate.high) return probe.settingDirection === 'up' ? undefined : 'comparison_wrong_direction';
  if (after.estimate.high < before.estimate.low) return probe.settingDirection === 'down' ? undefined : 'comparison_wrong_direction';
  return 'comparison_direction_unknown';
}

function comparisonFor(rule: GuidanceRule, context: ActiveReview): Comparison | Withheld {
  const comparisons = context.review.comparisons;
  const checks = Array.isArray(comparisons) ? comparisons.filter(item => item?.protocolId === rule.check.protocolId) : [];
  if (checks.length !== 1) return withheld(checks.length ? 'ambiguous' : 'insufficient_evidence');
  const [check] = checks;
  if ('status' in check || check.reviewToken !== context.review.reviewToken) return withheld('not_comparable');
  const { original, trial } = check;
  if (!time(check.registeredAtMs) || check.registeredAtMs < context.review.openedAtMs ||
      check.registeredAtMs > context.nowMs) return withheld('stale_review');
  if (check.factor !== rule.probe.factor || !original || !trial || original.id !== context.setupId || trial.id === original.id ||
      !id(trial.id) || !id(original.fixedConditionsId) || original.fixedConditionsId !== trial.fixedConditionsId ||
      !Array.isArray(check.rows) || !GUIDANCE_PREREQUISITES.every(row => check.rows.includes(row))) return withheld('not_comparable');
  if (rule.probe.result === 'depth' && !check.rows.includes('D')) return withheld('insufficient_evidence');
  if (rule.probe.result === 'angle' &&
      (check.minimumChange === undefined || !Number.isFinite(check.minimumChange) || check.minimumChange <= 0)) {
    return withheld('insufficient_evidence');
  }
  const setting = settingBlock(rule.probe, original.changedFactorValue, trial.changedFactorValue);
  if (setting) return withheld(setting);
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
  rule: GuidanceRule, comparison: Comparison, findings: readonly GuidanceFinding[], confirmedHeelAtMs: number | undefined,
): GuidanceFinding | 'ambiguous' | undefined {
  let selected: GuidanceFinding | undefined;
  for (const signal of rule.signals) {
    if (!signal.rows.every(row => comparison.rows.includes(row))) continue;
    let min = -Infinity, max = Infinity;
    let heel: boolean | undefined;
    let latest: GuidanceFinding | undefined;
    for (const finding of findings) {
      const { observation } = finding.finding;
      const key = observation.kind === 'number' ? observation.metric : observation.kind;
      if (key !== signal.key) continue;
      const value = read(signal.key, observation);
      if (value === undefined) return 'ambiguous';
      if (typeof value === 'boolean') {
        if (heel !== undefined && heel !== value) return 'ambiguous';
        heel = value;
      }
      const bounds = observation.kind === 'heel' && observation.lifted ? observation.onsetDeg : value;
      if (typeof bounds !== 'boolean') {
        min = Math.max(min, bounds.low);
        max = Math.min(max, bounds.high);
        if (min > max) return 'ambiguous';
      }
      if (heel === true && finding.observedAtMs !== confirmedHeelAtMs) continue;
      if (heel !== false && (!latest || finding.observedAtMs > latest.observedAtMs)) latest = finding;
      else if (latest && finding.observedAtMs === latest.observedAtMs &&
          (finding.finding.rep !== latest.finding.rep ||
            recordKey(finding.finding.observation) !== recordKey(latest.finding.observation))) return 'ambiguous';
    }
    selected ??= latest;
  }
  return selected;
}

function matchedRule(
  rules: readonly GuidanceRule[], findings: readonly FilmFinding[], context: ActiveReview,
): Matched | Withheld {
  const originalPermission = permissionBlock(context, context.variantId, context.setupId);
  if (originalPermission) return withheld(originalPermission);
  // A rejected reading must not disappear behind a usable one, in either order.
  if (!Array.isArray(findings)) return withheld('invalid_input');
  const originals = Array.from(findings); // Materialize sparse slots so every entry is checked.
  if (!originals.every((item): item is GuidanceFinding => applies(item, context, context.setupId))) {
    return withheld('insufficient_evidence');
  }
  let matched: Matched | undefined;
  let blocked: Withheld | undefined;
  for (const rule of rules) {
    const { recognition } = context.review;
    if (rule.status !== 'reviewed' || rule.exercise !== context.exercise || rule.variantId !== context.variantId ||
        recognition.status !== 'identified' || recognition.pattern !== rule.pattern) continue;
    const comparison = comparisonFor(rule, context);
    if ('status' in comparison) {
      if (comparison.reason === 'ambiguous') return comparison;
      blocked ??= comparison;
      continue;
    }
    const trialPermission = permissionBlock(context, rule.practice.exerciseId, comparison.trial.id, rule.practice.equipment);
    if (trialPermission) {
      if (trialPermission === 'ambiguous') return withheld(trialPermission);
      blocked ??= withheld(trialPermission);
      continue;
    }
    if (originals.some(item => item.observedAtMs > comparison.registeredAtMs)) return withheld('stale_review');
    const finding = matchFinding(rule, comparison, originals, context.review.confirmedHeelAtMs);
    if (finding === 'ambiguous') return withheld('ambiguous');
    if (!finding) continue;
    const start = comparison.start;
    if (start?.applicability === 'needs_clinician_decision') {
      blocked ??= withheld('needs_clinician_decision');
      continue;
    }
    if (!start || !time(start.observedAtMs) || start.applicability !== 'applicable') {
      blocked ??= withheld('insufficient_evidence');
      continue;
    }
    if (start.observedAtMs !== finding.observedAtMs) {
      blocked ??= withheld('not_comparable');
      continue;
    }
    if (matched) return withheld('ambiguous');
    matched = { rule, comparison, finding };
  }
  return matched ?? blocked ?? withheld('insufficient_evidence');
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

function retestBlock(context: ActiveReview, { comparison, finding }: Matched, followUp: GuidanceFinding): Reason | undefined {
  const retest = context.review.retest;
  if (!retest?.result) return 'retest_missing';
  if (!currentFinding(retest.result, context)) return 'stale_review';
  if (retest.reviewToken !== context.review.reviewToken ||
      retest.protocolId !== GUIDANCE_RETEST.protocolId || retest.comparisonProtocolId !== comparison.protocolId ||
      retest.originalAtMs !== finding.observedAtMs || retest.trialAtMs !== followUp.observedAtMs ||
      retest.result.clipToken === finding.clipToken || retest.result.clipToken === followUp.clipToken ||
      retest.result.observedAtMs <= followUp.observedAtMs || retest.fixedConditionsId !== comparison.original.fixedConditionsId ||
      !applies(retest.result, context, comparison.original.id, targetFor(finding.finding.observation))) return 'not_comparable';
  const observation = retest.result.finding.observation;
  if (retest.rested !== true || observation?.kind !== 'retest') return 'retest_unknown';
  switch (observation.outcome) {
    case 'supports_comparison': return;
    case 'unchanged': return 'retest_unchanged';
    case 'worse': return 'retest_worse';
    case 'unclear': return 'retest_unclear';
    case 'needs_clinician_decision': return 'needs_clinician_decision';
    default: return 'retest_unknown';
  }
}

const option = ({ exerciseId, setup, cue }: Practice): Option => ({ exerciseId, setup, cue, doseId: null });

// A possible limit belongs to this in-memory review and a particular registered comparison.
// The association stays in memory and is omitted by serialization.
export function createMovementGuidance(catalogue: readonly GuidanceRule[]) {
  const checked = snapshot(catalogue);
  const rules = checked.valid && Array.isArray(checked.data) ? checked.data : [];
  // Resolve the identity of the exact issued object before snapshotting. Never
  // read a binding supplied by the caller or persist it on the result. A copy,
  // even one containing every public field and symbol, is not an issued limit.
  type Issuance = Capture & { signature: string; issuedAtMs: number; originals: ReadonlySet<symbol> };
  const issuedLimits = new WeakMap<object, Issuance>();

  function signature({ finding, comparison }: Matched, context: ActiveReview): string {
    const { generation, openedAtMs, purposeId, confirmation, release } = context.review;
    return recordKey([generation, openedAtMs, purposeId, context.goalId, release,
      { ...context.safetyInput, checkedAtMs: undefined }, { ...context.eligibility, checkedAtMs: undefined },
      confirmation, comparison, finding]);
  }

  function possible({ rule, finding }: Matched): Possible {
    return {
      status: 'possible', observation: finding, questionToCheck: rule.question,
      alternatives: rule.alternatives, followUp: rule.check,
      confidence: finding.finding.confidence, evidenceIds: rule.evidenceIds,
    };
  }

  function consider(inputs: readonly FilmFinding[], context: MovementGuidanceContext): Possible | GuidanceWithheld {
    const { current: review, evidence: findings, stop } = readReview(context, inputs);
    if (stop) return stop;
    const current = admitted(review, findings);
    if ('status' in current) return current;
    const match = matchedRule(rules, findings, current);
    if ('status' in match) return match;
    const limit = detachedResult(possible(match));
    // Matching checks every original for conflicts, even if a later one wins.
    issuedLimits.set(limit, {
      reviewToken: current.review.reviewToken, clipToken: match.finding.clipToken,
      signature: signature(match, current), issuedAtMs: current.nowMs,
      originals: new Set((findings as readonly GuidanceFinding[]).map(item => item.clipToken)),
    });
    return limit;
  }

  function suggest(
    proposed: Possible | GuidanceWithheld, trial: FilmFinding | GuidanceWithheld, context: MovementGuidanceContext,
  ): Suggestion | GuidanceWithheld {
    const issued = issuedLimits.get(proposed);
    const { current: review, evidence: [limit, followUp], stop } = readReview(context, [proposed, trial] as const);
    if (stop) return stop;
    const current = admitted(review, [limit, followUp], true);
    if ('status' in current) return current;
    if (limit.status !== 'possible' || !issued) return withheld('not_comparable');
    const match = matchedRule(rules, [limit.observation], current);
    if ('status' in match) return match;
    const basis = possible(match);
    if (issued.reviewToken !== current.review.reviewToken || issued.clipToken !== match.finding.clipToken ||
        issued.signature !== signature(match, current) || recordKey(limit) !== recordKey(basis)) return withheld('not_comparable');
    if (issued.issuedAtMs > current.nowMs) return withheld('stale_review');
    if ('status' in followUp) return withheld(followUp.reason);
    if (issued.issuedAtMs >= followUp.observedAtMs) return withheld('stale_review');
    const { rule, comparison, finding } = match;
    const link = current.review.followUp;
    const retestProtocols = current.review.release.retestProtocolIds;
    if (!comparison.rows.includes('G') || !Array.isArray(retestProtocols) || !retestProtocols.includes(GUIDANCE_RETEST.protocolId) ||
        !link || link.reviewToken !== current.review.reviewToken || link.rested !== true || link.protocolId !== comparison.protocolId ||
        link.originalAtMs !== finding.observedAtMs || link.trialAtMs !== followUp.observedAtMs ||
        link.trialAtMs <= comparison.registeredAtMs || !applies(followUp, current, comparison.trial.id)) return withheld('not_comparable');
    if (issued.originals.has(followUp.clipToken) ||
        (current.review.retest && issued.originals.has(current.review.retest.result.clipToken))) return withheld('not_comparable');
    if (rule.probe.result === 'depth' && link.independentlyReviewedDepth !== true) return withheld('insufficient_evidence');
    if (!supports(match, followUp)) return withheld('insufficient_evidence');
    const { easier } = rule;
    if (easier?.demand === 'needs_clinician_decision') return withheld('needs_clinician_decision');
    if (easier?.demand !== 'lower') return withheld('insufficient_evidence');
    if (!id(easier.exerciseId) || !id(easier.setupId) || easier.setupId === comparison.trial.id) return withheld('not_comparable');
    const easierPermission = permissionBlock(current, easier.exerciseId, easier.setupId, easier.equipment, comparison.trial.id);
    if (easierPermission) return withheld(easierPermission);
    const retest = retestBlock(current, match, followUp);
    if (retest) return withheld(retest);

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
