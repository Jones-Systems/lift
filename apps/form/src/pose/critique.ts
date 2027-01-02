// Plain-English coaching feedback built only from the deterministic measurements: a per-rep table with
// badges, "what went well" bullets, and flagged findings with one cue each, most important first.
// No model writes or ranks any of it; every sentence comes from copy.ts with numbers from the analysis.
import {
  cueFor, degText, expectedLeanText, issueSentence, leanAdaptedNote, passSentence, POSE_COPY, secondsText, signedDegText, summaryText,
  withConfidence, withheldSentence, type FindingFacts,
} from './copy';
import { analyzeLiftSet, exerciseFamily, type LiftSetInput } from './liftReview';
import type {
  CheckId, CheckStatus, CritiqueIssue, CritiqueRepRow, ExerciseKind, LiftCritique, LiftSetAnalysis, RepAnalysis, SetCheck,
  TempoTarget,
} from './types';

const STATUS_RANK: Record<CheckStatus, number> = { pass: 0, close: 1, unsized: 2, warn: 3, issue: 4, withheld: -1 };

function rowFor(rep: RepAnalysis, analysis: LiftSetAnalysis): CritiqueRepRow {
  const m = rep.measures;
  const ranked = rep.checks.filter(c => c.status !== 'withheld');
  const status = ranked.length
    ? ranked.reduce((w, c) => (STATUS_RANK[c.status] > STATUS_RANK[w] ? c.status : w), 'pass' as CheckStatus)
    : 'withheld';
  const cm = rep.bar?.plumbDriftCm;
  const share = rep.bar?.plumbDriftShareOfTravel;
  return {
    rep: rep.index + 1,
    status,
    depth: m.bottomThighAngleDeg === null ? null : signedDegText(m.bottomThighAngleDeg),
    kneeAngle: m.minKneeAngleDeg === null ? null : degText(m.minKneeAngleDeg),
    torsoLean: m.bottomTorsoLeanDeg === null ? null : degText(m.bottomTorsoLeanDeg),
    elbowAngle: m.minElbowAngleDeg === null ? null : degText(m.minElbowAngleDeg),
    eccentric: secondsText(rep.eccentricS),
    pause: secondsText(rep.pauseS),
    concentric: secondsText(rep.concentricS),
    barDrift: analysis.calibration.calibrated && cm != null ? `${cm.toFixed(1)} cm`
      : share != null ? `${Math.round(share * 100)}% of travel` : null,
    velocity: rep.velocity.status === 'measured' ? `${rep.velocity.meanConcentricMps.toFixed(2)} m/s` : null,
    badges: rep.checks.map(c => ({ id: c.id, status: c.status, label: POSE_COPY.labels[c.id] })),
  };
}

function rangeOf(values: (number | null)[]): [number, number] | null {
  const finite = values.filter((v): v is number => v !== null && Number.isFinite(v));
  return finite.length ? [Math.min(...finite), Math.max(...finite)] : null;
}

/** The numbers a sentence about one check may show. */
function factsFor(check: SetCheck, analysis: LiftSetAnalysis, tempo: TempoTarget): FindingFacts {
  const reps = analysis.reps;
  const chosen = check.status === 'pass' || check.status === 'withheld' ? reps : reps.filter(r => check.reps.includes(r.index));
  const valueOf = (rep: RepAnalysis) => rep.checks.find(c => c.id === check.id)?.value ?? null;
  const facts: FindingFacts = {
    exercise: analysis.exercise, total: reps.length, reps: chosen.map(r => r.index + 1), range: rangeOf(chosen.map(valueOf)),
    tempo: tempo ? { min: tempo.eccentricMinS, max: tempo.eccentricMaxS } : null,
    calibrated: analysis.calibration.calibrated, adapted: check.adaptedByProportions,
  };
  switch (check.id) {
    case 'depth': {
      facts.knee = rangeOf(chosen.map(r => r.measures.minKneeAngleDeg));
      facts.unsized = chosen.filter(r => r.checks.some(c => c.id === 'depth' && c.status === 'unsized')).map(r => r.index + 1);
      // A sentence about every rep can't quote a range that leaves one out.
      if (check.status === 'pass' && chosen.some(r => valueOf(r) === null)) { facts.range = null; facts.knee = null; }
      break;
    }
    case 'eccentricTempo': facts.range = rangeOf(chosen.map(r => r.eccentricS)); break;
    case 'pressDepth': facts.range = rangeOf(chosen.map(r => r.measures.minElbowAngleDeg)); break;
    case 'torsoLean': facts.extra = expectedLeanText(facts.range, analysis.leanEnvelope?.maxDeg); break;
    case 'barOverMidfoot': {
      const worst = chosen.map(r => r.bar).filter(b => b?.midfootOffsetMaxShareOfHeight != null)
        .reduce<NonNullable<RepAnalysis['bar']> | null>((w, b) => (!w || Math.abs(b!.midfootOffsetMaxShareOfHeight!) > Math.abs(w.midfootOffsetMaxShareOfHeight!) ? b! : w), null);
      if (worst) {
        facts.extra = analysis.calibration.calibrated && worst.midfootOffsetMaxCm != null
          ? `${Math.round(Math.abs(worst.midfootOffsetMaxCm))} cm`
          : `${Math.round(Math.abs(worst.midfootOffsetMaxShareOfHeight!) * 100)}% of your height`;
      }
      break;
    }
    case 'barPath': {
      const offsets = rangeOf(chosen.map(r => r.bar?.midfootOffsetTurnShareOfHeight ?? null));
      if (offsets && analysis.exercise === 'overhead_press') facts.extra = `up to ${Math.round(Math.max(Math.abs(offsets[0]), Math.abs(offsets[1])) * 100)}% of your height`;
      break;
    }
    case 'velocityLoss': facts.lossPct = analysis.velocity.lossPct; break;
    default: break;
  }
  return facts;
}

/** Order of checks for showing: the lift's own order, then set-level. */
function order(analysis: LiftSetAnalysis, id: CheckId): number {
  return analysis.checks.findIndex(c => c.id === id);
}

/** The lift's own checks that the camera couldn't follow. Set-level ones explain themselves (too few reps, no plate). */
export function unseenChecks(analysis: LiftSetAnalysis): string[] {
  return analysis.checks.flatMap(check => (check.status === 'withheld' && check.id !== 'tempoConsistency' && check.id !== 'velocityLoss'
    ? [`${POSE_COPY.labels[check.id]}: ${withheldSentence(check.reason)}`] : []));
}

/** Checks that landed too close to the line to call, named the same way. */
export function closeChecks(analysis: LiftSetAnalysis): string[] {
  return analysis.checks.flatMap(check => (check.status === 'close' ? [`${POSE_COPY.labels[check.id]}: ${POSE_COPY.review.tooClose}`] : []));
}

/** Build the critique from an analysis (or analyse the input first). */
export function critiqueLiftSet(source: LiftSetAnalysis | LiftSetInput): LiftCritique {
  const analysis = 'schema' in source ? source : analyzeLiftSet(source);
  const exercise: ExerciseKind = analysis.exercise;
  const tempo = analysis.tempoTarget;
  const lift = POSE_COPY.review.lifts[exercise];
  const scope = POSE_COPY.review.scope[exerciseFamily(exercise)];
  if (analysis.abstained) {
    return {
      exercise, title: lift, status: 'abstained', abstainReason: analysis.abstained,
      summary: withheldSentence(analysis.abstained), scope, rows: [], wentWell: [], issues: [], withheld: [], close: [], notes: [],
    };
  }
  const rows = analysis.reps.map(rep => rowFor(rep, analysis));
  const wentWell: string[] = [];
  const issues: CritiqueIssue[] = [];
  const withheld: LiftCritique['withheld'] = [];
  const close: LiftCritique['close'] = [];
  const notes: string[] = [];
  for (const check of analysis.checks) {
    if (check.status === 'withheld') {
      if (check.id === 'velocityLoss' && check.reason === 'not_calibrated') continue; // explained once in the notes
      withheld.push({ id: check.id, text: withheldSentence(check.reason) });
      continue;
    }
    if (check.status === 'close') { close.push({ id: check.id, text: POSE_COPY.review.tooClose }); continue; }
    const facts = factsFor(check, analysis, tempo);
    if (check.status === 'pass') { wentWell.push(passSentence(check.id, facts)); continue; }
    const leanNote = check.id === 'torsoLean' && analysis.proportions.source === 'body_scan' ? leanAdaptedNote() : null;
    issues.push({
      id: check.id, severity: check.status, confidence: check.confidence, reps: facts.reps,
      seen: withConfidence(issueSentence(check.id, check.status, facts), check.confidence),
      cue: cueFor(check.id, facts), note: leanNote,
    });
  }
  issues.sort((a, b) => STATUS_RANK[b.severity] - STATUS_RANK[a.severity] || order(analysis, a.id) - order(analysis, b.id));
  if (!analysis.calibration.calibrated && analysis.bar.source) notes.push(POSE_COPY.review.speedWithheld);
  if (analysis.bar.source === 'pose_proxy') notes.push(POSE_COPY.review.proxyBar);
  if (analysis.proportions.source === 'body_scan' && exercise === 'squat') notes.push(POSE_COPY.review.proportionsNote);
  const reps = analysis.reps.length;
  return {
    exercise, title: `${lift} · ${reps} ${reps === 1 ? 'rep' : 'reps'}`, status: 'reviewed', abstainReason: null,
    summary: summaryText(exercise, reps, issues.length, wentWell.length, unseenChecks(analysis).length + close.length), scope, rows, wentWell, issues, withheld,
    close, notes,
  };
}
