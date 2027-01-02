// The person posed at each answer, left and right: how high a knee came up, how far the toes were from the wall, when a foot came down.
// Two people: the one who shows the check, and a stand-in for someone's own video. Nothing here is a real recording.
import { Platform } from 'react-native';
import { movementById } from '../../movements/data/movements';
import type { Clip, Limb, Point, Pose } from '../../movements/figure/athlete/contract';
import { brace } from '../../movements/figure/athlete/kinematics';
import { stills } from '../../movements/figure/body/stills';
import { clips } from '../../movements/figure/clips';
import { ease } from '../../movements/figure/poses';
import { checkById, figureOf, type CheckId, type Side } from '../checks';
import { sampleSaid } from '../moments';
import { pickOf, type Answer } from '../results';
import type { Facts } from '../../whole/core/types';

export type Who = /** Shows how it goes. */ 'guide' | /** Stands in for someone's own video. */ 'you';
/** How long a saved clip is, in seconds. */
export const CLIP = { balance: 12, side: 22 } as const;
/** Someone else from the same cast stands in for the person using the app. */
const STAND_IN = 'bodyweight-squat';

/* ---------------- how far, at any moment ---------------- */

/** The checks' own clips go out, stay, and come back. This is the moment on the way out when `effort` is reached. */
const moment = (effort: number) => { let a = 0.03, b = 0.3; for (let i = 0; i < 18; i += 1) { const m = (a + b) / 2; if (ease(m, 0.03, 0.3) < effort) a = m; else b = m; } return (a + b) / 2; };
const stay = (phase: number) => { const t = phase - Math.floor(phase); return t < 0.5 ? ease(t, 0.03, 0.3) : 1 - ease(t, 0.72, 0.97); };
const shifted = (p: Point, d: Point): Point => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
/** Brings a lifted knee higher or lower about the hip. The shin keeps hanging as it was. */
function turnedKnee(l: Limb, degrees: number): Limb {
  const a = degrees * Math.PI / 180, x = l.knee[0] - l.hip[0], y = l.knee[1] - l.hip[1], knee: Point = [l.hip[0] + x * Math.cos(a) - y * Math.sin(a), l.hip[1] + x * Math.sin(a) + y * Math.cos(a), l.knee[2]], by: Point = [knee[0] - l.knee[0], knee[1] - l.knee[1], 0];
  return { ...l, knee, ankle: shifted(l.ankle, by), toe: shifted(l.toe, by) };
}
/** The wall comes closer by `d`, and the hands with it. */
function nearerWall(pose: Pose, d: number): Pose {
  const arm = (l: Limb, z: number): Limb => ({ ...l, ...brace(l.shoulder, shifted(l.wrist, [-d, 0, 0]), shifted(l.grip, [-d, 0, 0]), [0, -1, z]) });
  return { ...pose, left: arm(pose.left, -0.65), right: arm(pose.right, 0.65), support: pose.support && { ...pose.support, center: shifted(pose.support.center, [-d, 0, 0]) } };
}
const ARM: Record<string, number> = { touch: 1, near: 0.84, far: 0.68 }, KNEE: Record<string, number> = { above: 24, level: 0, below: -36 }, WALL: Record<string, number> = { fist: 0, fingers: 0.05, close: 0.1 };


/** One side of one check, ending where `answer` says. `beside` is the answer of the other side, when both move at once. */
function clipOf(base: string, id: CheckId, side: Side, answer: Answer, beside: Answer): Clip {
  const clip = clips[base], at = (effort: number) => clip.pose(moment(effort)), pose = (make: (phase: number) => Pose, more: Partial<Clip> = {}): Clip => ({ ...clip, ...more, pose: make });
  if (id === 'shoulders') {
    const a = ARM[answer] ?? 1, b = ARM[beside] ?? a, both = (phase: number): Pose => { const e = stay(phase), mine = at(e * a), theirs = at(e * b); return side === 'right' ? { ...mine, left: theirs.left } : { ...mine, right: theirs.right }; };
    // Each picture looks at someone from the side it is about.
    return side === 'right' ? pose(both) : pose(both, { azimuth: 180 - clip.azimuth });
  }
  if (id === 'hips') { const by = KNEE[answer] ?? 0; return pose((phase) => { const e = stay(phase), p = at(e); return { ...p, [side]: turnedKnee(p[side], by * e) }; }); }
  if (id === 'ankles') {
    // Straight from the side, so the room between the toes and the wall can be seen.
    const d = WALL[answer] ?? 0, azimuth = side === 'right' ? -3 : 183; if (!d) return { ...clip, azimuth };
    // The knee still meets the wall. It only has less far to go.
    const knee = (e: number) => at(e)[side].knee[0], goal = knee(1) - d; let a = 0, b = 1; for (let i = 0; i < 18; i += 1) { const m = (a + b) / 2; if (knee(m) < goal) a = m; else b = m; }
    return pose((phase) => nearerWall(at(stay(phase) * a), d), { azimuth });
  }
  if (id === 'balance') { const down = Number(answer) + 1; return pose((phase) => { const s = phase * CLIP.balance; return at(s >= CLIP.balance - 0.05 ? 0 : ease(s, 0.3, 1) * (1 - ease(s, down, down + 0.5))); }, { durationMs: CLIP.balance * 1000 }); }
  return clip;
}
/** Getting up from a chair is filmed from the front, the only way the count has been tried. */
const FRONT = 72;

const made = new Map<string, string>();
/** The name of that person, for `Person`. Made the first time it is asked for. */
export function seen(f: Pick<Facts, 'areas' | 'profile'>, who: Who, id: CheckId, side: Side = 'left', given?: Answer, other?: Answer): string {
  // Measured with a tape shows as the nearest of the three.
  const answer = pickOf(id, given), beside = pickOf(id, other);
  const base = figureOf(f, id, side);
  // The shared person already ends here, and their picture is ready at once.
  if (who === 'guide' && (answer === 'level' || (typeof answer === 'number' && id !== 'shoulders') || (!checkById[id].choices && answer === undefined) || (side === 'right' && answer === 'touch' && (beside === undefined || beside === 'touch')))) return base;
  const a = answer === undefined || answer === 'unsure' ? best(id) : answer, b = beside === undefined || beside === 'unsure' ? a : beside, key = [who, base, side, a, b].join('|'), was = made.get(key); if (was) return was;
  const name = `see-${who}-${base}-${side}-${a}-${b}`;
  clips[name] = { ...clipOf(base, id, side, a, b), ...(who === 'you' && id === 'chair' ? { azimuth: FRONT } : null), like: base, shownBy: who === 'you' ? STAND_IN : base }; movementById[name] = { ...movementById[base], id: name };
  // A phone build shows kept pictures, and only has the shared ones.
  if (Platform.OS !== 'web' || !clips[name]) stills[name] = stills[base];
  made.set(key, name); return name;
}
/** The stand-in just standing there, facing the phone with arms wide, or turned to the side. */
export function stood(how: 'ahead' | 'aside'): string {
  const base = how === 'ahead' ? 'side-raise' : 'calf-raise', name = `see-stood-${how}`; if (clips[name]) return name;
  const clip = clips[base]; clips[name] = { ...clip, azimuth: how === 'ahead' ? 84 : 16, like: 'calf-raise', shownBy: STAND_IN, pose: (phase) => ({ ...clip.pose(phase), weights: [] }) }; movementById[name] = { ...movementById[base], id: name };
  if (Platform.OS !== 'web') stills[name] = stills['calf-raise'];
  return name;
}
const best = (id: CheckId): Answer => ({ shoulders: 'touch', hips: 'level', ankles: 'fist', balance: 10, side: 20 } as Partial<Record<CheckId, Answer>>)[id] ?? 1;
/** What the made-up video shows. Someone may see it differently, and what they say counts. */
export const filmed = (id: CheckId, side: Side): Answer | undefined => sampleSaid[id]?.[side];

/* ---------------- moments to look at ---------------- */

/** The clearest moment of a check, from 0 to 1 of its loop. */
export const PEAK: Record<CheckId, number> = { shoulders: 0.5, hips: 0.5, ankles: 0.5, balance: 0.5, chair: 0.5, pushup: 0.5, side: 0.5 };
/** From a slider, 0 to 1, to the loop. A balance or a hold runs through its seconds; the others go from the start to the furthest point and back. */
export const phaseAt = (id: CheckId, t: number) => (id === 'balance' ? t * 0.995 : Math.max(0.001, t * 0.985));
