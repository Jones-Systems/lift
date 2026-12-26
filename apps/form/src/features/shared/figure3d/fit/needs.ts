// A filmed bend is a floor. Only a separate sign of running out, such as a heel rising, can set a ceiling.
import { createBody, type AnatomyHeader } from '../body';
import type { Exercise } from '../exercise';
import { fitsFor, LEAST_ANKLE, USUAL_ANKLE, type Checked, type Limits } from './fit';
import { buildOf, PARTS, type Build, type Part, type Person } from './person';
import { factorsOf, shapeBody } from './shape';

export type Joint = 'ankle' | 'hip';
/** Degrees in readStill's frame. A filmed thigh against trunk needs converting to thigh against pelvis first. */
export type Shown = { atLeast?: number; stoppedAt?: number; error: number };
export type Have = Partial<Record<Joint, Shown>>;
/** Degrees, at a fraction of the way from the file's start to its other end. The return retraces this course. */
export type Need = { degrees: number; at: number; error: number; course: readonly number[] };
export type Needs = Partial<Record<Joint, Need>>;
export type Stop = { certainty: 'cannot tell' } | { certainty: 'yes' | 'maybe'; joint: Joint; gap: number; at: number };
export type Evidence = { have?: Have; limits?: Limits; ankleError?: number; hingeError?: number };

/** Rough angular scale of the uncertainty in a proportion. Linearise atan(a / b), keeping the lengths' covariance.
 * This is a sensitivity estimate, not a measured spread of people's movements. */
function doubt(build: Build, first: Part, second: Part): number {
  const a = build.parts[first], b = build.parts[second], together = build.spread[PARTS.indexOf(first)][PARTS.indexOf(second)];
  const variance = (b.cm * a.sd) ** 2 + (a.cm * b.sd) ** 2 - 2 * a.cm * b.cm * together;
  return 180 / Math.PI * Math.sqrt(Math.max(0, variance)) / (a.cm ** 2 + b.cm ** 2);
}

/** The same 13 poses used to check the fit. Extension asks for no bend. */
export function needsFrom(build: Build, { bends }: Checked): Required<Needs> {
  const peak = (course: number[], error: number): Need => {
    const most = Math.max(...course);
    return { degrees: Math.max(0, most), at: most > 0 ? course.indexOf(most) / (course.length - 1) : 0, error, course };
  };
  return { ankle: peak(bends.ankle, doubt(build, 'thigh', 'shin')), hip: peak(bends.hip, doubt(build, 'thigh', 'trunk')) };
}

/** Always use the reference movement on their bones, without their limits or help. */
export function needsOf(file: Exercise, header: AnatomyHeader, { person }: { person: Person } & Evidence): Needs {
  if (file.root.mode !== 'stand') return {};
  const build = buildOf(person), { body } = shapeBody(header, factorsOf(build, person.group));
  const fit = fitsFor(file, createBody(header))(body, {});
  return typeof fit === 'string' ? {} : needsFrom(build, fit);
}

const joints = ['ankle', 'hip'] as const;
const angle = (n?: number): n is number => n !== undefined && Number.isFinite(n) && n >= 0 && n <= 180;
function reading(s?: Shown): Shown | undefined {
  if (!s || !angle(s.error) || !(angle(s.atLeast) || angle(s.stoppedAt))) return;
  return { error: s.error, ...(angle(s.atLeast) ? { atLeast: s.atLeast } : {}), ...(angle(s.stoppedAt) ? { stoppedAt: s.stoppedAt } : {}) };
}

// A later bend beyond a reported stop disproves that ceiling.
export function stopOf(s?: Shown): number | undefined {
  return s?.stoppedAt !== undefined && (s.atLeast ?? 0) <= s.stoppedAt ? s.stoppedAt : undefined;
}

/** A direct stop is softened by half its error for the figure. Keep the observation itself for comparison.
 * A deeper bend can lift an earlier limit, but can never set one by itself. */
export function haveFrom(have: Have, prior: Omit<Evidence, 'have'> = {}): Evidence {
  const seen: Have = {}, result: Evidence = { ...prior };
  for (const joint of joints) {
    const s = reading(have[joint]); if (!s) continue;
    seen[joint] = s;
    const key = joint === 'ankle' ? 'ankle' : 'hinge';
    const stop = s.stoppedAt === undefined ? prior.limits?.[key] : s.stoppedAt + s.error / 2;
    if (stop === undefined) continue;
    const limit = Math.max(stop, s.atLeast ?? 0);
    if (joint === 'ankle') {
      result.limits = { ...result.limits, ankle: Math.max(LEAST_ANKLE, Math.min(USUAL_ANKLE, limit)) };
      if (s.stoppedAt !== undefined) result.ankleError = s.error;
    } else {
      result.limits = { ...result.limits, hinge: limit };
      if (s.stoppedAt !== undefined) result.hingeError = s.error;
    }
  }
  return seen.ankle || seen.hip ? { ...result, have: seen } : result;
}

/** A joint may peak before the bottom. Find the first crossing, including a pull that starts at the floor. */
function crossing(course: readonly number[], limit: number): number {
  const i = course.findIndex((v) => v > limit);
  if (i < 0) return Infinity;
  if (!i) return 0;
  return (i - 1 + (limit - course[i - 1]) / (course[i] - course[i - 1])) / (course.length - 1);
}

export function sticksAt(needs: Needs, have: Have): Stop {
  const possible = joints.flatMap((joint) => {
    const need = needs[joint], s = reading(have[joint]), limit = stopOf(s);
    if (!need || !s || limit === undefined) return [];
    const gap = need.degrees - limit, error = Math.hypot(need.error, s.error);
    if (gap + error <= 0) return [];
    return [{ joint, gap, error, at: crossing(need.course, limit),
      early: crossing(need.course, limit - error), late: crossing(need.course, limit + error) }];
  }).sort((a, b) => a.at - b.at);
  const [first, next] = possible;
  if (!first || first.gap <= 0) return { certainty: 'cannot tell' };
  // Even separate peaks need not tell us which limit was reached first.
  if (next && (first.late >= next.early || Math.abs(first.gap - next.gap) <= Math.hypot(first.error, next.error))) return { certainty: 'cannot tell' };
  return { joint: first.joint, gap: first.gap, at: first.at, certainty: first.gap > first.error ? 'yes' : 'maybe' };
}
