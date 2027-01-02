// What the film shows. Every number is worked out from the measured points, with the same side of the body, the same moment and the same
// rules for every set, so two sets can be compared. A number that is nearer to a line than the film can tell is called too close to call,
// and a difference smaller than that is never called a change. The limits are samples until a coach has checked them.
import points from './clip/points.json';
import { clip } from './tokens';

export const FPS = 25;
/** `plain`: shown, never judged. `close`: too near to the line to say. `unseen`: the camera lost it, so there is no number. */
export type Look = 'good' | 'bit' | 'far' | 'close' | 'plain' | 'unseen';
export type Way = 'up' | 'down' | 'time' | 'none';
export type ReadingId = 'down' | 'depth' | 'lean' | 'hip' | 'knee' | 'up' | 'hips';
export type Reading = { id: ReadingId; name: string; value: string; spoken: string; look: Look; /** Which way it is off. */ way: Way; words: string; /** Before rounding. */ n: number };
export type MomentId = 'down' | 'low' | 'up';
export type Moment = { id: MomentId; name: string; frame: number; readings: Reading[] };
export type Rep = { n: number; from: number; low: number; to: number; moments: Moment[]; /** Every problem, with the moment it belongs to. */ off: { at: MomentId; reading: Reading }[] };
export type Part = 1 | 2 | 3;
export type Sees = 'all' | 'some' | 'none';
export type Spot = readonly [x: number, y: number];
export type Body = Record<'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle', Spot>;

/** Where each rep begins and ends. Sets 1 and 2 are the two halves of one clip. The third is another person, whose squat stops higher. */
const CUTS: Record<Part, readonly (readonly [number, number])[]> = { 1: [[0, 48], [48, 96], [96, 146], [146, 196]], 2: [[196, 245], [245, 296], [296, 346], [346, 394]], 3: [[395, 448]] };
/** Reps in every set that is filmed here. */
export const REPS = 4, OTHER = 395;
export const startOf = (part: Part) => CUTS[part][0][0], endOf = (part: Part) => CUTS[part].at(-1)![1];
/** Reps finished by this frame. */
export const repsBy = (part: Part, frame: number) => CUTS[part].filter((x) => frame >= x[1] - 2).length;

const rows = points as unknown as readonly (readonly number[])[], NAMES = ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'] as const;
/** The near side of the body, in the clip's own units. */
export function bodyAt(frame: number): Body {
  const row = rows[Math.min(rows.length - 1, Math.max(0, Math.round(frame)))];
  return Object.fromEntries(NAMES.map((name, i) => [name, [(row[i * 2] * clip.width) / 1000, (row[i * 2 + 1] * clip.height) / 1000]])) as unknown as Body;
}
const deg = (x: number) => (x * 180) / Math.PI, rad = (x: number) => (x * Math.PI) / 180;
const bend = (a: Spot, b: Spot, c: Spot) => { const v = [a[0] - b[0], a[1] - b[1]], w = [c[0] - b[0], c[1] - b[1]]; return deg(Math.acos((v[0] * w[0] + v[1] * w[1]) / (Math.hypot(v[0], v[1]) * Math.hypot(w[0], w[1])))); };
const upright = (top: Spot, foot: Spot) => deg(Math.atan2(Math.abs(top[0] - foot[0]), foot[1] - top[1]));
export function anglesAt(frame: number) {
  const b = bodyAt(frame);
  return { knee: bend(b.hip, b.knee, b.ankle), hip: bend(b.shoulder, b.hip, b.knee), /** Thigh above level. */ above: deg(Math.atan2(b.knee[1] - b.hip[1], Math.abs(b.knee[0] - b.hip[0]))), lean: upright(b.shoulder, b.hip), shin: upright(b.knee, b.ankle) };
}
/** One upright line for each rep, through the middle of the foot. It is never judged. */
function centerOf(from: number, to: number): number {
  const x = Array.from({ length: to - from + 1 }, (_, i) => bodyAt(from + i).ankle[0]).sort((a, b) => a - b), b = bodyAt(from), low = bodyAt(Math.round((from + to) / 2));
  return x[Math.floor(x.length / 2)] + Math.sign(low.knee[0] - low.hip[0]) * ((b.ankle[1] - b.shoulder[1]) / 0.78) * 0.04;
}
const CENTERS = Object.values(CUTS).flat().map(([from, to]) => ({ from, to, x: centerOf(from, to) }));
export const centerAt = (frame: number) => (CENTERS.find((c) => frame <= c.to) ?? CENTERS[CENTERS.length - 1]).x;

/* ---------------- the rules ---------------- */

/** The limits, and how near to one of them is too close to call. The films did not record how level the camera was, so angles get more room. */
export const rules = {
  down: { least: 2, most: 3, far: 1, near: 0.2 }, above: { good: 0, far: 10, near: 7 }, /** More than this person's own legs and back ask for. */ lean: { room: 10, far: 20, near: 7 }, hips: { good: 8, far: 16, near: 4 },
} as const;
const over = (n: number, good: number, far: number, near: number): Look => (n > far + near ? 'far' : n > good + near ? 'bit' : n >= good - near ? 'close' : 'good');
const CLOSE = 'Too close to call', plain = (id: ReadingId, name: string, value: string, spoken: string, n: number): Reading => ({ id, name, value, spoken, n, look: 'plain', way: 'none', words: '' });
const unseen = (id: ReadingId, name: string): Reading => ({ id, name, value: '–', spoken: 'not seen', n: Number.NaN, look: 'unseen', way: 'none', words: 'Couldn’t see' });
const secs = (n: number) => `${n.toFixed(1)} s`, saySecs = (n: number) => `${n.toFixed(1)} seconds`, round = (n: number) => Math.round(n);

function down(n: number): Reading {
  const { least, most, far, near } = rules.down, slow = n > most + near, look: Look = slow ? 'bit' : n < far - near ? 'far' : n < least - near ? 'bit' : n <= least + near || n >= most - near ? 'close' : 'good';
  return { id: 'down', name: 'Time down', value: secs(n), spoken: saySecs(n), n, look, way: look === 'bit' || look === 'far' ? 'time' : 'none', words: look === 'good' ? 'Good' : look === 'close' ? CLOSE : slow ? 'A bit slow' : look === 'far' ? 'Too fast' : 'A bit fast' };
}
function depth(n: number): Reading {
  const { good, far, near } = rules.above, look = over(n, good, far, near), by = round(Math.abs(n));
  return { id: 'depth', name: 'Depth', value: look === 'close' ? 'About level' : `${by}° ${n > 0 ? 'high' : 'low'}`, spoken: look === 'close' ? 'thighs about level' : `thighs ${by} degrees ${n > 0 ? 'above' : 'below'} level`, n, look, way: look === 'bit' || look === 'far' ? 'up' : 'none', words: look === 'good' ? 'Good' : look === 'close' ? CLOSE : look === 'far' ? 'Too high' : 'A bit high' };
}
/** The lean that keeps this person's shoulders over the middle of their foot, for how their legs are bent. Longer thighs need more. */
function ownLean(above: number, shin: number): number { const thigh = 1.04 / 2.04, reach = thigh * Math.sin(rad(90 - above)) - (1 - thigh) * Math.sin(rad(shin)) + 0.08; return deg(Math.asin(Math.max(0, Math.min(1, reach / 0.56)))); }
function lean(n: number, own: number): Reading {
  const { room, far, near } = rules.lean, look = over(n - own, room, far, near);
  return { id: 'lean', name: 'Chest lean', value: `${round(n)}°`, spoken: `${round(n)} degrees`, n, look, way: look === 'bit' || look === 'far' ? 'down' : 'none', words: look === 'good' ? 'Good' : look === 'close' ? CLOSE : look === 'far' ? 'Too far forward' : 'A bit far forward' };
}
function hips(n: number): Reading {
  const { good, far, near } = rules.hips, look = over(n, good, far, near);
  return { id: 'hips', name: 'Hips and chest', value: look === 'good' ? 'Together' : `${round(n)}° apart`, spoken: look === 'good' ? 'they rise together' : `your chest tips ${round(n)} degrees more`, n, look, way: look === 'bit' || look === 'far' ? 'up' : 'none', words: look === 'good' ? 'Good' : look === 'close' ? CLOSE : look === 'far' ? 'Hips rise too soon' : 'Hips rise a bit soon' };
}
/** When the hip really moves: faster than a tenth of its fastest. Standing still is not counted. */
function moving(from: number, to: number, sign: 1 | -1): [number, number] {
  const v = (f: number) => (f <= from && sign > 0) || (f >= to && sign < 0) ? 0 : ((bodyAt(f + 1).hip[1] - bodyAt(f - 1).hip[1]) / 2) * sign; let best = from;
  for (let f = from; f <= to; f += 1) if (v(f) > v(best)) best = f;
  const least = v(best) * 0.1; let a = best, b = best; while (a > from && v(a) > least) a -= 1; while (b < to && v(b) > least) b += 1; return [a, b];
}

/** Every rep of a film. `some`: the lower legs were out of view, so what needs them is not judged. */
export function repsOf(part: Part, sees: Sees): Rep[] {
  return CUTS[part].map(([from, to], i) => {
    let low = from + 5; for (let f = low; f < to - 4; f += 1) if (anglesAt(f).above < anglesAt(low).above) low = f;
    const at = anglesAt(low), [a, b] = moving(from, low, 1), [c, d] = moving(low, to, -1), half = Math.round((d - c) / 2), tips = Math.max(...Array.from({ length: half + 1 }, (_, n) => anglesAt(c + n).lean)) - anglesAt(c).lean, all = sees === 'all', moments: Moment[] = [
      { id: 'down', name: 'Going down', frame: Math.round(from + (low - from) * 0.55), readings: [down((b - a) / FPS)] },
      { id: 'low', name: 'Lowest point', frame: low, readings: [depth(at.above), all ? lean(at.lean, ownLean(at.above, at.shin)) : unseen('lean', 'Chest lean'), plain('hip', 'Hip angle', `${round(at.hip)}°`, `${round(at.hip)} degrees`, at.hip), all ? plain('knee', 'Knee angle', `${round(at.knee)}°`, `${round(at.knee)} degrees`, at.knee) : unseen('knee', 'Knee angle')] },
      { id: 'up', name: 'Coming up', frame: Math.round(low + (to - low) * 0.45), readings: [hips(Math.max(0, tips)), plain('up', 'Time up', secs((d - c) / FPS), saySecs((d - c) / FPS), (d - c) / FPS)] },
    ];
    return { n: i + 1, from, low, to, moments, off: moments.flatMap((m) => m.readings.filter((r) => r.look === 'bit' || r.look === 'far').map((reading) => ({ at: m.id, reading }))) };
  });
}
export const momentAt = (rep: Rep, frame: number): Moment => rep.moments[frame < rep.low - 4 ? 0 : frame <= rep.low + 4 ? 1 : 2];

/* ---------------- one thing to try ---------------- */

export type Thing = 'down' | 'depth';
export const THINGS: readonly Thing[] = ['down', 'depth'];
export const things: Record<Thing, { title: string; cue: string; short: string; instead: string }> = {
  down: { title: 'Take two seconds to go down', cue: 'Count “one, two” on the way down.', short: 'Two seconds down', instead: 'Work on going down slower' },
  depth: { title: 'Sit a little lower', cue: 'Sit down and back until your thighs are level. Only as low as feels good.', short: 'Sit until thighs are level', instead: 'Work on depth' },
};
export const readingOf = (rep: Rep, what: Thing) => rep.moments.flatMap((m) => m.readings).find((r) => r.id === what)!;
const isOff = (r: Reading) => r.look === 'bit' || r.look === 'far';
/** The middle one of all reps. */
const middle = (reps: readonly Rep[], what: Thing) => { const n = reps.map((r) => readingOf(r, what).n).sort((a, b) => a - b); return (n[Math.floor((n.length - 1) / 2)] + n[Math.ceil((n.length - 1) / 2)]) / 2; };
/** What could be better, the furthest off first. Going lower is never suggested when it may not suit someone. */
export function worthTrying(reps: readonly Rep[], lower = true): Thing[] {
  const how = (what: Thing) => reps.reduce((n, r) => n + { far: 3, bit: 1, good: 0, close: 0, plain: 0, unseen: 0 }[readingOf(r, what).look], 0);
  return THINGS.filter((x) => how(x) > 0 && (lower || x !== 'depth')).sort((a, b) => how(b) - how(a));
}
const say = (what: Thing, n: number) => (what === 'down' ? `${n.toFixed(1)} seconds` : depth(n).look === 'close' ? 'about level' : `${round(Math.abs(n))}° ${n > 0 ? 'above' : 'below'} level`);
export function why(reps: readonly Rep[], what: Thing): string {
  const off = reps.filter((r) => isOff(readingOf(r, what))), who = reps.length === 1 ? 'This rep' : off.length === reps.length ? `All ${off.length} reps` : off.length === 1 ? '1 rep' : `${off.length} of ${reps.length} reps`, n = middle(off.length ? off : reps, what);
  return what === 'down' ? `${who} went down in about ${say(what, n)}.` : `${who} stopped about ${say(what, n)}.`;
}
/** The first place to see it. */
export const whereIs = (reps: readonly Rep[], what: Thing) => { const rep = reps.find((r) => isOff(readingOf(r, what))) ?? reps[0]; return { rep: rep.n - 1, at: (what === 'down' ? 'down' : 'low') as MomentId }; };
/** Did it get better on one thing? Only a difference bigger than the film's own error counts. */
export function changed(before: readonly Rep[], now: readonly Rep[], what: Thing): { better: boolean; was: string; is: string; title: string; words: string } {
  const a = middle(before, what), b = middle(now, what), near = what === 'down' ? rules.down.near : rules.above.near, by = what === 'down' ? b - a : a - b, moved = Math.abs(by) > near, better = moved && by > 0, was = say(what, a), is = say(what, b), name = what === 'down' ? 'Going down' : 'Your lowest point', still = now.some((r) => isOff(readingOf(r, what)));
  return { better, was, is, title: better ? 'That helped' : moved ? 'Not this time' : still ? 'No change yet' : 'About the same', words: moved ? `${name} ${what === 'down' ? 'took' : 'was'} ${was}. Now it’s ${is}.` : `${name} ${what === 'down' ? 'took' : 'was'} about the same both times.${still ? ' Keep trying, or work on something else.' : ''}` };
}
/** One line about a film: what was off, and how often. */
export function inShort(reps: readonly Rep[]): string {
  const off = [...new Set(reps.flatMap((r) => r.off.map((x) => x.reading.id)))].map((id) => { const list = reps.flatMap((r) => r.off.filter((x) => x.reading.id === id)), r = list[0].reading; return `${r.name}: ${r.words.toLowerCase()}${reps.length > 1 ? ` in ${list.length} of ${reps.length}` : ''}`; });
  return off.length ? off.join('. ') : 'Nothing was off';
}
