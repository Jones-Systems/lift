// A rough study: which back squat suits these bones? Depth and balance are kept. What gives is a choice, so it is written
// down here once, as numbers. Where they come from, and how sure they are, is in the plan.
import type { Body } from '../../../apps/form/src/features/shared/figure3d/body';
import { parseExercise, type Exercise } from '../../../apps/form/src/features/shared/figure3d/exercise';
import { createClip, type Pose } from '../../../apps/form/src/features/shared/figure3d/motion';

export type Rule = { /** Share of the change that the ankle and knee take. The trunk's lean takes the rest. */ ankleShare: number; /** Degrees the ankle may bend. */ ankleLimit: number };
/** Degrees from hip to shoulder past which depth gives instead. */
export const LEAN_LIMIT = 45;
/** The plan's rule, the simpler one it was weighed against, and what stiff ankles allow. */
export const SHARED = 0.6, USUAL_ANKLE = 35, STIFF_ANKLE = 20;

const DEG = 180 / Math.PI;
const tilt = (from: readonly number[], to: readonly number[]): number => Math.atan2(to[2] - from[2], to[1] - from[1]) * DEG;
export type Reading = { /** Hip to shoulder, from upright. This is what studies and pose trackers measure. */ lean: number; ankle: number; knee: number; hip: number; /** Thigh above level. */ thigh: number; /** Knee ahead of ankle, in centimetres. */ travel: number; /** Bar from the middle of the foot, in centimetres. */ bar: number };
export function readPose(p: Pose): Reading {
  const { femL: hip, tibL: knee, footL: ankle, humL: shoulder } = p.bones, a = p.angles.L;
  return {
    lean: tilt(hip.p, shoulder.p), ankle: a.ankle, knee: a.knee, hip: a.hip, travel: Math.hypot(knee.p[0] - ankle.p[0], knee.p[2] - ankle.p[2]) * 100, bar: p.props.bar ? (p.props.bar[2] - p.midfoot[2]) * 100 : 0,
    thigh: Math.atan2(hip.p[1] - knee.p[1], Math.hypot(hip.p[0] - knee.p[0], hip.p[2] - knee.p[2])) * DEG,
  };
}
/** The deepest moment of the rep, as a share of it. */
export const bottomOf = (e: Exercise): number => (e.tempo.start + e.tempo.out * 0.9999) / (e.tempo.start + e.tempo.out + e.tempo.end + e.tempo.back);

type Set = { knee: number; pelvis: number };
const settings = (e: Exercise): Set => ({ knee: (e.pose.knee as number[])[1], pelvis: (e.pose.pelvis as number[])[1] });
function withSettings(e: Exercise, s: Set): Exercise {
  const parsed = parseExercise({ ...e, pose: { ...e.pose, knee: [(e.pose.knee as number[])[0], s.knee], pelvis: [(e.pose.pelvis as number[])[0], s.pelvis] } });
  if (!parsed.ok) throw new Error(parsed.errors.join(' '));
  return parsed.exercise;
}
/** The lowest point of a rep as numbers. */
export const lowest = (body: Body, e: Exercise): Reading => readPose(createClip(body, e).pose(bottomOf(e)));
/** Finds the knee and pelvis that give two wanted readings. Newton's method with measured slopes; two or three steps are enough. */
function meet(body: Body, e: Exercise, want: Partial<Reading>, from: Set): Set {
  const [a, b] = Object.keys(want) as (keyof Reading)[], off = (knee: number, pelvis: number): [number, number] => { const r = lowest(body, withSettings(e, { knee, pelvis })); return [r[a] - want[a]!, r[b] - want[b]!]; };
  // Short steps, so a body far from the average one cannot throw the search off.
  let { knee, pelvis } = from; const H = 0.4, step = (x: number): number => Math.max(-8, Math.min(8, x));
  for (let tries = 0; tries < 24; tries += 1) {
    const m = off(knee, pelvis); if (Math.max(Math.abs(m[0]), Math.abs(m[1])) < 0.01) return { knee, pelvis };
    const k = off(knee + H, pelvis).map((x, i) => (x - m[i]) / H), p = off(knee, pelvis + H).map((x, i) => (x - m[i]) / H), det = k[0] * p[1] - k[1] * p[0];
    knee += step((p[0] * m[1] - p[1] * m[0]) / det); pelvis += step((k[1] * m[0] - k[0] * m[1]) / det);
  }
  throw new Error('No squat found for this body');
}

/** The file's own depth and shin angle on the average body, whose feet are longer than those the file was tuned on. */
export const averageSquat = (average: Body, tuned: Body, file: Exercise): Exercise => { const { thigh, ankle } = lowest(tuned, file); return withSettings(file, meet(average, file, { thigh, ankle }, settings(file))); };

export type Fit = { exercise: Exercise; /** What differs from the average body, in the order it gave. */ gave: ('ankle' | 'lean' | 'depth')[] };
/** `file` is the squat of the `average` body. */
export function fitSquat(body: Body, average: Body, file: Exercise, rule: Rule): Fit {
  const goal = lowest(average, file), level = { thigh: goal.thigh }, start = settings(file), gave: Fit['gave'] = [];
  // First let the ankle do it all, with the trunk leaning as it always did. That is the whole of the change to share out.
  const most = lowest(body, withSettings(file, meet(body, file, { ...level, lean: goal.lean }, start))).ankle, ankle = Math.min(rule.ankleLimit, goal.ankle + rule.ankleShare * (most - goal.ankle));
  let s = meet(body, file, { ...level, ankle }, start); const { lean } = lowest(body, withSettings(file, s));
  if (Math.abs(ankle - goal.ankle) > 0.5) gave.push('ankle');
  if (Math.abs(lean - goal.lean) > 0.5) gave.push('lean');
  // Going deeper would also bring the lean back, so look from a higher squat.
  if (lean > LEAN_LIMIT) { gave.push('depth'); s = meet(body, file, { ankle, lean: LEAN_LIMIT }, { ...s, knee: s.knee - 25 }); }
  return { exercise: withSettings(file, s), gave };
}
