// Keep what the person showed separate from the figure's fit and from possible explanations.
import { createBody, type AnatomyHeader } from '../body';
import type { Exercise } from '../exercise';
import { fitsFor, LEAST_ANKLE, USUAL_ANKLE, type Checked, type Limits, type Setup } from './fit';
import { buildOf, PARTS, type Build, type Part, type Person } from './person';
import { factorsOf, shapeBody } from './shape';

export type Joint = 'ankle' | 'hip';
/** Degrees in readStill's frame. A filmed thigh against trunk needs converting to thigh against pelvis first. */
export type Shown = { atLeast?: number; heelsRoseAt?: number; error: number };
export type Have = { ankle?: Shown; hip?: Omit<Shown, 'heelsRoseAt'> };
/** Difference in hip height as a share of leg length. Keep the two comparisons separate. */
export type Ways = { deeper: 'yes' | 'no' | 'cannot tell'; by?: number };
export type Comparisons = { raisedHeels?: Ways; holdingOn?: Ways };
export type Stuck = { joint?: Joint; short?: number; sure: 'likely' | 'maybe' | 'cannot tell' };
/** Degrees, at a fraction of the way from the file's start to its other end. The return retraces this course. */
export type Need = { degrees: number; at: number; error: number; course: readonly number[] };
type Bends = Record<Joint, Need>;
export type Needs = Partial<Bends> & { lift?: string; wider?: Bends };
export type Evidence = { have?: Have; limits?: Limits; ankleError?: number; hingeError?: number };

/** The same wider stance in the comparison and the setup trials. */
export const WIDE: Setup = { stance: 2.3, toeOut: 25 };

/** Rough angular scale of the uncertainty in a proportion. Linearise atan(a / b), keeping the lengths' covariance.
 * This is a sensitivity estimate, not a measured spread of people's movements. */
function doubt(build: Build, first: Part, second: Part): number {
  const a = build.parts[first], b = build.parts[second], together = build.spread[PARTS.indexOf(first)][PARTS.indexOf(second)];
  const variance = (b.cm * a.sd) ** 2 + (a.cm * b.sd) ** 2 - 2 * a.cm * b.cm * together;
  return 180 / Math.PI * Math.sqrt(Math.max(0, variance)) / (a.cm ** 2 + b.cm ** 2);
}

/** The same 13 poses used to check the fit. Extension asks for no bend. */
function peaks(build: Build, { bends }: Checked): Bends {
  const peak = (course: number[], error: number): Need => {
    const most = Math.max(...course);
    return { degrees: Math.max(0, most), at: most > 0 ? course.indexOf(most) / (course.length - 1) : 0, error, course };
  };
  return { ankle: peak(bends.ankle, doubt(build, 'thigh', 'shin')), hip: peak(bends.hip, doubt(build, 'thigh', 'trunk')) };
}

export function needsFrom(build: Build, plain: Checked, wider?: Checked | string) {
  return { lift: plain.fitted.exercise.id, ...peaks(build, plain), wider: wider && typeof wider !== 'string' ? peaks(build, wider) : undefined };
}

/** Always use the reference movement on their bones, without their limits or help. */
export function needsOf(file: Exercise, header: AnatomyHeader, { person }: { person: Person } & Evidence): Needs {
  if (file.root.mode !== 'stand') return {};
  const build = buildOf(person), { body } = shapeBody(header, factorsOf(build, person.group));
  const fit = fitsFor(file, createBody(header)), plain = fit(body, {});
  if (typeof plain === 'string') return {};
  return needsFrom(build, plain, file.id === 'back-squat' ? fit(body, {}, WIDE) : undefined);
}

const angle = (n?: number): n is number => n !== undefined && Number.isFinite(n) && n >= 0 && n <= 180;
function reading(s: Shown | undefined, joint: Joint): Shown | undefined {
  if (!s || !angle(s.error)) return;
  const rise = joint === 'ankle' && angle(s.heelsRoseAt) ? s.heelsRoseAt : undefined;
  if (!angle(s.atLeast) && rise === undefined) return;
  return { error: s.error, ...(angle(s.atLeast) ? { atLeast: s.atLeast } : {}), ...(rise !== undefined ? { heelsRoseAt: rise } : {}) };
}

/** Both readings show a bend the person reached. Neither sets a ceiling, even on a film where the heels rose. */
export function haveFrom(have: Have, prior: Omit<Evidence, 'have'> = {}): Evidence {
  const seen: Have = {}, result: Evidence = { ...prior };
  for (const joint of ['ankle', 'hip'] as const) {
    const s = reading(have[joint], joint); if (!s) continue;
    seen[joint] = s;
    const key = joint === 'ankle' ? 'ankle' : 'hinge', previous = prior.limits?.[key];
    if (previous === undefined) continue;
    const shown = Math.max(s.atLeast ?? 0, s.heelsRoseAt ?? 0);
    const raised = joint === 'ankle' ? Math.min(USUAL_ANKLE, shown) : shown;
    if (raised > previous) result.limits = { ...result.limits, [key]: raised };
  }
  return seen.ankle || seen.hip ? { ...result, have: seen } : result;
}

/** The last flat-footed pose of this rep, usable only for drawing that condition on the same lift. */
export function flatFoot(need: Need, ankle?: Shown): number | undefined {
  if (!ankle || ankle.heelsRoseAt === undefined) return;
  const rise = ankle.heelsRoseAt;
  if (rise < LEAST_ANKLE || (ankle.atLeast ?? 0) > rise) return;
  if (need.degrees - rise > Math.hypot(need.error, ankle.error)) return rise;
}

/** A joint may peak before the bottom. Find the first crossing, including a pull that starts at the floor. */
function crossing(course: readonly number[], limit: number): number {
  const i = course.findIndex((v) => v > limit);
  if (i < 0) return Infinity;
  if (!i) return 0;
  return (i - 1 + (limit - course[i - 1]) / (course[i] - course[i - 1])) / (course.length - 1);
}

/** A hip comparison requires a separately supplied hinge limit. A filmed hip angle is only a lower bound. */
function first(needs: Needs, have: Have, limits: Limits, hingeError: number) {
  const possible = (['ankle', 'hip'] as const).flatMap((joint) => {
    const need = needs[joint], limit = joint === 'ankle' ? have.ankle?.heelsRoseAt : limits.hinge;
    if (!need || limit === undefined || !angle(limit) || (have[joint]?.atLeast ?? 0) > limit) return [];
    const readingError = joint === 'ankle' ? have.ankle?.error : hingeError;
    if (!angle(readingError)) return [];
    const gap = need.degrees - limit, error = Math.hypot(need.error, readingError);
    if (gap + error <= 0) return [];
    return [{ joint, gap, error, at: crossing(need.course, limit),
      early: crossing(need.course, limit - error), late: crossing(need.course, limit + error) }];
  }).sort((a, b) => a.at - b.at);
  const [a, b] = possible;
  if (!a || a.gap <= a.error) return;
  if (b && (a.late >= b.early || Math.abs(a.gap - b.gap) <= Math.hypot(a.error, b.error))) return;
  return { joint: a.joint, short: a.gap };
}

type Context = Comparisons & Pick<Evidence, 'limits' | 'hingeError'>;

/** A change of stance can be worth trying even when it takes away our reason to name a joint. */
export function compareReach(needs: Needs, have: Have, context: Context): { stuck: Stuck; tryWider: boolean } {
  const { limits = {}, hingeError = 0, raisedHeels } = context, unknown: Stuck = { sure: 'cannot tell' };
  const seen = haveFrom(have).have ?? {}, squat = needs.lift === 'back-squat';
  const candidate = first(needs, seen, limits, hingeError);
  if (!candidate || (squat && !needs.wider)) return { stuck: unknown, tryWider: false };
  if (squat && needs.wider && first(needs.wider, seen, limits, hingeError)?.joint !== candidate.joint) return { stuck: unknown, tryWider: true };
  if (squat && seen.ankle?.heelsRoseAt !== undefined && raisedHeels?.deeper === 'no') return { stuck: unknown, tryWider: false };
  const ankle = candidate.joint === 'ankle';
  if (ankle && (!needs.ankle || flatFoot(needs.ankle, seen.ankle) === undefined)) return { stuck: unknown, tryWider: false };
  const sure = ankle && squat && raisedHeels?.deeper === 'yes' ? 'likely' : 'maybe';
  return { stuck: { ...candidate, sure }, tryWider: false };
}

export function sticksAt(needs: Needs, have: Have, context: Context = {}): Stuck {
  return compareReach(needs, have, context).stuck;
}
