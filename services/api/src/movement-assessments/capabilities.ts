import { MOVEMENT_CAPABILITIES_SCHEMA, type MovementAssessmentInput, type MovementExerciseKind } from './schemas.js';
import { movementClaimApproved } from './approvedClaims.js';

// Longitudinal Movement Capabilities. Assessments are only ever compared inside one cohort: the same exercise captured
// under the same protocol fingerprint. A change of camera view, tracker, plate calibration or frame rate starts a new
// cohort that is reported next to the old one, never subtracted from it (the same refusal progress comparison makes).

export interface RollupRow {
  id: string; exerciseKind: MovementExerciseKind; createdAt: string;
  captureMode: MovementAssessmentInput['captureMode'];
  captureProtocol: MovementAssessmentInput['captureProtocol'];
  summary: MovementAssessmentInput['summary'];
  capability: MovementAssessmentInput['capability'];
  critique: MovementAssessmentInput['critique'];
  /** Legacy clients and stored v1 records provide no qualified measurement revision. */
  measurementRevision?: number;
}

export type TrendStatus = 'no_data' | 'insufficient_history' | 'trend';
export interface MetricTrend {
  status: TrendStatus; sampleCount: number; latest: number | null; baseline: number | null;
  deltaFromBaseline: number | null; recentDelta: number | null;
  direction: 'up' | 'down' | 'flat' | null;
  /** 'unrated' for measures with no better or worse direction (tempo, velocity). */
  assessment: 'improving' | 'declining' | 'steady' | 'unrated' | null;
}
export type VelocityTrend = MetricTrend | { status: 'uncalibrated'; sampleCount: 0 };
export interface FaultSummary { code: string; title: string; severity: 'low' | 'medium' | 'high'; occurrences: number; lastSeenAt: string }
export interface CohortCapability {
  protocolFingerprint: string; isCurrent: boolean;
  cameraView: string; trackerMode: string; plateCalibrated: boolean; plateDiameterMm: number | null; fps: number;
  assessmentCount: number; captureModes: { post_clip: number; live: number };
  firstAt: string; lastAt: string; latestAssessmentId: string;
  metrics: Record<typeof trendMetrics[number]['id'], MetricTrend>;
  velocity: VelocityTrend;
  faults: {
    counts: { recurring: number; resolved: number; new: number };
    recurring: FaultSummary[]; resolved: FaultSummary[]; new: FaultSummary[];
  };
}
export interface ExerciseCapability {
  exerciseKind: MovementExerciseKind; assessmentCount: number; latestAt: string;
  comparability: {
    status: 'single_protocol' | 'protocol_changed';
    currentProtocolFingerprint: string;
    comparableAssessmentCount: number; excludedAssessmentCount: number;
  };
  cohorts: CohortCapability[];
}
export interface MovementCapabilities {
  schema: typeof MOVEMENT_CAPABILITIES_SCHEMA; generatedAt: string;
  window: { assessmentCount: number; limit: number; truncated: boolean };
  exercises: ExerciseCapability[];
}

type Polarity = 'higher_better' | 'lower_better' | 'neutral';
interface Def { id: string; polarity: Polarity; band: number; read(row: RollupRow): number | null }
const trendMetrics = [
  { id: 'overallScore', polarity: 'higher_better', band: 2, read: r => r.capability.overallScore },
  { id: 'depthConsistency', polarity: 'higher_better', band: 2, read: r => r.capability.depthConsistency },
  { id: 'tempoControl', polarity: 'higher_better', band: 2, read: r => r.capability.tempoControl },
  { id: 'barPathEfficiency', polarity: 'higher_better', band: 2, read: r => r.capability.barPathEfficiency },
  { id: 'avgEccentricSec', polarity: 'neutral', band: 0.2, read: r => r.summary.avgEccentricSec },
  { id: 'maxHorizontalDriftPct', polarity: 'lower_better', band: 0.5, read: r => r.summary.maxHorizontalDriftPct },
] as const satisfies readonly Def[];
const velocityDef: Def = { id: 'meanConcentricVelocityMs', polarity: 'neutral', band: 0.02, read: r => r.summary.meanConcentricVelocityMs };

const round = (value: number) => Math.round(value * 1000) / 1000;
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const noTrend = (): MetricTrend => ({ status: 'no_data', sampleCount: 0, latest: null, baseline: null,
  deltaFromBaseline: null, recentDelta: null, direction: null, assessment: null });

/** Rows are oldest first. The baseline never includes the latest value; recent compares the newest window to the one before it. */
export function trendOf(rows: readonly RollupRow[], def: Def): MetricTrend {
  const values = rows.map(def.read).filter((value): value is number => value !== null);
  const n = values.length;
  if (n === 0) return noTrend();
  const latest = values[n - 1]!;
  if (n === 1) return { status: 'insufficient_history', sampleCount: 1, latest: round(latest), baseline: null, deltaFromBaseline: null, recentDelta: null, direction: null, assessment: null };
  const baseline = mean(values.slice(0, Math.min(3, n - 1)));
  const window = Math.min(3, Math.floor(n / 2));
  const recentDelta = mean(values.slice(n - window)) - mean(values.slice(n - 2 * window, n - window));
  const direction = recentDelta > def.band ? 'up' : recentDelta < -def.band ? 'down' : 'flat';
  const assessment = def.polarity === 'neutral' ? 'unrated' : direction === 'flat' ? 'steady'
    : (direction === 'up') === (def.polarity === 'higher_better') ? 'improving' : 'declining';
  return { status: 'trend', sampleCount: n, latest: round(latest), baseline: round(baseline), deltaFromBaseline: round(latest - baseline),
    recentDelta: round(recentDelta), direction, assessment };
}

/**
 * Whether an assessment measured what a fault is about. A part of a score is null when the camera missed it, and then
 * the fault's absence says nothing. Faults about body position need the joints both the depth and range scores use.
 */
function measured(row: RollupRow, code: string): boolean {
  const { depthConsistency, tempoControl, barPathEfficiency, romScore } = row.capability;
  switch (code) {
    case 'velocity_loss': return row.summary.velocityLossPct !== null;
    case 'bar_over_midfoot': case 'bar_path': return barPathEfficiency !== null;
    case 'eccentric_tempo': case 'tempo_consistency': return tempoControl !== null;
    case 'heel_lift': return false; // Saved assessments carry no evidence of heel visibility.
    default: return depthConsistency !== null && romScore !== null;
  }
}

const severityRank = { low: 0, medium: 1, high: 2 } as const;
function faultsOf(rows: readonly RollupRow[]): CohortCapability['faults'] {
  const latest = rows[rows.length - 1]!;
  const before = rows.slice(0, -1);
  // A fault is resolved once the newest two assessments (the newest one for a short history) looked for it and did not find it.
  const recentSpan = Math.min(2, rows.length - 1);
  const earlier = rows.slice(0, rows.length - recentSpan), recent = rows.slice(rows.length - recentSpan);
  const seen = new Map<string, FaultSummary>();
  for (const row of rows) for (const issue of row.critique.issues) {
    const prior = seen.get(issue.code);
    seen.set(issue.code, { code: issue.code, title: issue.title,
      severity: prior && severityRank[prior.severity] > severityRank[issue.severity] ? prior.severity : issue.severity,
      occurrences: (prior?.occurrences ?? 0) + 1, lastSeenAt: row.createdAt });
  }
  const has = (set: readonly RollupRow[], code: string) => set.some(row => row.critique.issues.some(issue => issue.code === code));
  const byCode = (a: FaultSummary, b: FaultSummary) => a.code < b.code ? -1 : a.code > b.code ? 1 : 0;
  const recurring: FaultSummary[] = [], fresh: FaultSummary[] = [], resolved: FaultSummary[] = [];
  for (const fault of seen.values()) {
    const inLatest = latest.critique.issues.some(issue => issue.code === fault.code);
    if (inLatest) (has(before, fault.code) ? recurring : fresh).push(fault);
    else if (rows.length > 1 && has(earlier, fault.code) && !has(recent, fault.code) && recent.every(row => measured(row, fault.code))) resolved.push(fault);
  }
  recurring.sort(byCode); fresh.sort(byCode); resolved.sort(byCode);
  return { counts: { recurring: recurring.length, resolved: resolved.length, new: fresh.length }, recurring, resolved, new: fresh };
}

function cohortOf(rows: readonly RollupRow[], isCurrent: boolean): CohortCapability {
  const first = rows[0]!, latest = rows[rows.length - 1]!, protocol = latest.captureProtocol;
  const revision = latest.measurementRevision;
  const canCompare = revision !== undefined && movementClaimApproved(`trends@${revision}`)
    && rows.every(row => row.measurementRevision === revision);
  const metrics = Object.fromEntries(trendMetrics.map(def => [def.id, canCompare ? trendOf(rows, def) : noTrend()])) as CohortCapability['metrics'];
  return {
    protocolFingerprint: protocol.protocolFingerprint, isCurrent,
    cameraView: protocol.cameraView, trackerMode: protocol.trackerMode, plateCalibrated: protocol.plateCalibrated,
    plateDiameterMm: protocol.plateDiameterMm, fps: protocol.fps,
    assessmentCount: rows.length,
    captureModes: { post_clip: rows.filter(row => row.captureMode === 'post_clip').length, live: rows.filter(row => row.captureMode === 'live').length },
    firstAt: first.createdAt, lastAt: latest.createdAt, latestAssessmentId: latest.id,
    metrics,
    // Physical velocity only exists under a calibrated plate; an uncalibrated cohort never reports a velocity trend.
    velocity: protocol.plateCalibrated ? (canCompare ? trendOf(rows, velocityDef) : noTrend()) : { status: 'uncalibrated', sampleCount: 0 },
    faults: canCompare ? faultsOf(rows) : { counts: { recurring: 0, resolved: 0, new: 0 }, recurring: [], resolved: [], new: [] },
  };
}

/** `rows` must be ordered oldest first. */
export function buildMovementCapabilities(rows: readonly RollupRow[], now: Date, limit: number, truncated: boolean): MovementCapabilities {
  const byExercise = new Map<MovementExerciseKind, RollupRow[]>();
  for (const row of rows) byExercise.set(row.exerciseKind, [...(byExercise.get(row.exerciseKind) ?? []), row]);
  const exercises: ExerciseCapability[] = [...byExercise.entries()].map(([exerciseKind, list]) => {
    const currentFingerprint = list[list.length - 1]!.captureProtocol.protocolFingerprint;
    const groups = new Map<string, RollupRow[]>();
    for (const row of list) groups.set(row.captureProtocol.protocolFingerprint, [...(groups.get(row.captureProtocol.protocolFingerprint) ?? []), row]);
    const cohorts = [...groups.entries()].map(([fingerprint, group]) => cohortOf(group, fingerprint === currentFingerprint))
      .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || (a.lastAt < b.lastAt ? 1 : a.lastAt > b.lastAt ? -1 : 0));
    const current = cohorts[0]!;
    return { exerciseKind, assessmentCount: list.length, latestAt: list[list.length - 1]!.createdAt,
      comparability: { status: cohorts.length === 1 ? 'single_protocol' as const : 'protocol_changed' as const,
        currentProtocolFingerprint: currentFingerprint, comparableAssessmentCount: current.assessmentCount,
        excludedAssessmentCount: list.length - current.assessmentCount },
      cohorts };
  }).sort((a, b) => a.latestAt < b.latestAt ? 1 : a.latestAt > b.latestAt ? -1 : a.exerciseKind < b.exerciseKind ? -1 : 1);
  return { schema: MOVEMENT_CAPABILITIES_SCHEMA, generatedAt: now.toISOString(),
    window: { assessmentCount: rows.length, limit, truncated }, exercises };
}
