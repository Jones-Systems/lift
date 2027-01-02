// Comparable per-set movement scores for longitudinal trends. Each score is 0–100, computed only from
// the deterministic analysis, and rounded so equal inputs always give equal snapshots. A score that
// cannot be measured is null with its reason. Compare snapshots only when their fingerprints match:
// the fingerprint changes whenever the lift, the camera view, the bar source, the proportions used,
// the tempo target or the engine version would change what the scores mean.
import { clamp, coefficientOfVariation, mean, standardDeviation } from './geometry';
import { exerciseFamily } from './liftReview';
import {
  ENGINE_VERSION, PLUMB_DRIFT_WARN_SHARE_OF_TRAVEL, SCORE_DEPTH_SPREAD_PER_DEG, SCORE_DRIFT_PENALTY, SCORE_LOOP_PENALTY,
  SCORE_STATUS_POINTS, SCORE_TEMPO_CV_PENALTY, SCORE_WEIGHTS,
} from './thresholds';
import type {
  CapabilityComponent, CheckId, CheckStatus, LiftSetAnalysis, MovementCapability, RepAnalysis, WithheldReason,
} from './types';

/** Average points of a per-rep check across reps; null when it was not run or any rep was withheld or couldn't be sized. */
function statusPoints(reps: readonly RepAnalysis[], id: CheckId): number | null {
  const results = reps.map(r => r.checks.find(c => c.id === id));
  if (!results.length || results.some(r => !r || r.status === 'withheld' || r.status === 'unsized')) return null;
  return mean(results.map(r => SCORE_STATUS_POINTS[r!.status as Exclude<CheckStatus, 'withheld' | 'unsized'>]));
}

/** Stable text naming everything that changes what the scores mean. */
export function protocolFingerprint(analysis: LiftSetAnalysis): string {
  const tempo = analysis.tempoTarget ? `${analysis.tempoTarget.eccentricMinS}-${analysis.tempoTarget.eccentricMaxS}` : 'none';
  return [
    `engine:${ENGINE_VERSION}`, `lift:${analysis.exercise}`, `view:${analysis.protocol.view}`,
    `bar:${analysis.bar.source ?? 'none'}`, `path:${analysis.bar.pathScored ? 'scored' : 'none'}`, `proportions:${analysis.proportions.source}`, `tempo:${tempo}`,
  ].join('|');
}

/** Snapshot of one analysed set. */
export function computeMovementCapability(analysis: LiftSetAnalysis): MovementCapability {
  const reps = analysis.reps;
  const family = exerciseFamily(analysis.exercise);
  const scores: Record<CapabilityComponent, number | null> = { depthConsistency: null, tempoControl: null, barPathEfficiency: null, romScore: null };
  const withheld: Partial<Record<CapabilityComponent, WithheldReason>> = {};
  const faultCounts: Partial<Record<CheckId, number>> = {};
  const fingerprint = protocolFingerprint(analysis);
  if (analysis.abstained || reps.length === 0) {
    const reason = analysis.abstained ?? 'no_reps';
    for (const key of Object.keys(scores) as CapabilityComponent[]) withheld[key] = reason;
    return { schema: 'lift.movement-capability/v1', exercise: analysis.exercise, protocolFingerprint: fingerprint, repCount: 0,
      scores, overallScore: null, faultCounts, withheld };
  }

  // Depth consistency: how much the depth measure varies from rep to rep.
  const depthOf = (r: RepAnalysis) => (family === 'squat' ? r.measures.bottomThighAngleDeg
    : family === 'press' ? r.measures.minElbowAngleDeg : r.measures.hingeHipBendDeg);
  const depths = reps.map(depthOf);
  if (depths.every((v): v is number => v !== null)) {
    scores.depthConsistency = Math.round(clamp(100 - SCORE_DEPTH_SPREAD_PER_DEG * standardDeviation(depths), 0, 100));
  } else withheld.depthConsistency = 'joints_not_seen';

  // Tempo control: lowering against the target, less rep-to-rep variation.
  const cv = reps.length > 1 ? coefficientOfVariation(reps.map(r => r.eccentricS)) : 0;
  const tempoPoints = analysis.tempoTarget ? statusPoints(reps, 'eccentricTempo') : SCORE_STATUS_POINTS.pass;
  scores.tempoControl = tempoPoints === null ? null : Math.round(clamp(tempoPoints - SCORE_TEMPO_CV_PENALTY * (Number.isFinite(cv) ? cv : 0), 0, 100));
  if (scores.tempoControl === null) withheld.tempoControl = 'joints_not_seen';

  // Bar path efficiency: the lift's bar check, less wasted sideways travel.
  const barCheck: CheckId = family === 'press' ? 'barPath' : 'barOverMidfoot';
  const bars = reps.map(r => r.bar);
  const barPoints = statusPoints(reps, barCheck);
  if (!analysis.bar.source || bars.some(b => b === null) || barPoints === null) withheld.barPathEfficiency = 'bar_not_seen';
  else {
    const loop = mean(bars.map(b => b!.loopWidthShareOfTravel ?? 0));
    const excessDrift = family === 'press' ? 0 : mean(bars.map(b => Math.max(0, b!.plumbDriftShareOfTravel - PLUMB_DRIFT_WARN_SHARE_OF_TRAVEL)));
    const loopPenalty = analysis.exercise === 'bench_press' ? 0 : SCORE_LOOP_PENALTY * loop;
    scores.barPathEfficiency = Math.round(clamp(barPoints - loopPenalty - SCORE_DRIFT_PENALTY * excessDrift, 0, 100));
  }

  // Range of motion: reaching depth (squats and presses) and finishing each rep.
  const romChecks: CheckId[] = family === 'squat' ? ['depth', 'lockout'] : family === 'press' ? ['pressDepth', 'lockout'] : ['lockout'];
  const romPoints = romChecks.map(id => statusPoints(reps, id));
  if (romPoints.every((p): p is number => p !== null)) scores.romScore = Math.round(mean(romPoints));
  else withheld.romScore = 'joints_not_seen';

  for (const rep of reps) {
    for (const check of rep.checks) {
      if (check.status === 'unsized' || check.status === 'warn' || check.status === 'issue') faultCounts[check.id] = (faultCounts[check.id] ?? 0) + 1;
    }
  }
  for (const check of analysis.checks) {
    if ((check.id === 'tempoConsistency' || check.id === 'velocityLoss') && (check.status === 'warn' || check.status === 'issue')) {
      faultCounts[check.id] = (faultCounts[check.id] ?? 0) + 1;
    }
  }

  // An average of whatever was seen would jump when one part goes missing, so a missing part leaves no overall score.
  const counted: CapabilityComponent[] = ['depthConsistency', 'tempoControl', 'romScore', ...(analysis.bar.pathScored ? ['barPathEfficiency' as const] : [])];
  const totalWeight = counted.reduce((sum, k) => sum + SCORE_WEIGHTS[k], 0);
  const overallScore = counted.every(k => scores[k] !== null)
    ? Math.round(counted.reduce((sum, k) => sum + SCORE_WEIGHTS[k] * scores[k]!, 0) / totalWeight) : null;
  return { schema: 'lift.movement-capability/v1', exercise: analysis.exercise, protocolFingerprint: fingerprint, repCount: reps.length,
    scores, overallScore, faultCounts, withheld };
}

/** True when two snapshots measured the same thing the same way and can sit on one trend line. */
export function capabilitiesComparable(a: MovementCapability, b: MovementCapability): boolean {
  return a.schema === b.schema && a.exercise === b.exercise && a.protocolFingerprint === b.protocolFingerprint;
}
