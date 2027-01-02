// The lesson movements as clips the shared 3D person can play. Each lesson keeps one person from start to end.
import type { MovementItem, Muscle } from '../../movements/contract';
import { movementById } from '../../movements/data/movements';
import type { Clip, Pose } from '../../movements/figure/athlete/contract';
import { clipFor, clips, stillPhase, swaps, turnLimits } from '../../movements/figure/clips';
import { chairs, counters, handsOn, walls } from '../../movements/figure/body/setup';
import { ease, hipHinge, mix, type Side } from '../../movements/figure/poses';
import { armsUp, calfStretch, footLift, growTall, heelRaise, hingeHeld, hipTurn, kneeLift, kneeToWall, sideWall, squatHeld, squatting, standShifted, wallSlide, weightOver } from './poses';

/** One of the six people of the library. The shared cast picks by the length of a name it doesn't know, so a name is made to fit. */
export type Who = 'a' | 'b' | 'c' | 'd' | 'e' | 'f';
const idOf = (name: string, who: Who) => { let id = `teach-${name}`; while (id.length % 6 !== 'abcdef'.indexOf(who)) id += '_'; return id; };

/** Out and back at an even pace, with a short stop at each end. */
const OUT = 0.44;
const amount = (phase: number) => { const t = phase - Math.floor(phase); return t < 0.5 ? ease(t, 0.03, 0.03 + OUT) : 1 - ease(t, 0.53, 0.53 + OUT); };
/** The moment in the first half of the loop when this much of the movement is done. */
export function phaseAt(share: number): number { const want = Math.min(1, Math.max(0, share)); let lo = 0.03, hi = 0.03 + OUT; for (let i = 0; i < 24; i += 1) { const mid = (lo + hi) / 2; if (amount(mid) < want) lo = mid; else hi = mid; } return (lo + hi) / 2; }

type Made = Clip & { /** Right side first, then the left. */ both?: boolean; who: Who; name: string; main: Muscle[]; also: Muscle[] };
const one = (who: Who, name: string, ms: number, azimuth: number, span: number, target: Clip['target'], main: Muscle[], sample: (t: number) => Pose): Made => ({ who, name, main, also: [], durationMs: ms, azimuth, span, target, pose: (phase) => sample(amount(phase)) });
const both = (who: Who, name: string, ms: number, azimuth: number, span: number, target: Clip['target'], main: Muscle[], sample: (t: number, side: Side) => Pose): Made => ({ who, name, main, also: [], durationMs: ms, azimuth, span, target, both: true, pose: (phase) => { const t = (phase - Math.floor(phase)) * 2; return sample(amount(t), t < 1 ? 1 : -1); } });

const made = {
  // Ankles
  'ankle-wall': one('f', 'Knee to the wall, heel down', 4600, 8, 2.05, [0.02, 0.86, 0], ['calves'], (t) => kneeToWall(t)),
  'ankle-stiff': one('f', 'Knee to the wall, heel lifting', 4600, 8, 2.05, [0.02, 0.86, 0], ['calves'], (t) => kneeToWall(t, 19)),
  'calf-stretch': one('f', 'Calf stretch at a wall', 6200, 10, 2.05, [0.02, 0.86, 0], ['calves'], (t) => calfStretch(t)),
  'ankle-squat': one('f', 'Squat with heels down', 4400, 12, 2.06, [0.02, 0.86, 0], ['calves', 'front-thighs'], (t) => squatting(t)),
  'ankle-squat-tight': one('f', 'Squat with heels lifting', 4400, 12, 2.06, [0.02, 0.86, 0], ['calves', 'front-thighs'], (t) => squatting(t, { tight: true })),
  'ankle-squat-wide': one('f', 'Squat with feet wider', 4400, 12, 2.06, [0.02, 0.86, 0], ['glutes', 'front-thighs'], (t) => squatting(t, { wide: true })),
  // Hips
  'hip-bend': one('c', 'Hips going back', 4600, 14, 2.06, [0.02, 0.86, 0], ['glutes', 'back-thighs'], hipHinge),
  'hip-turn': both('c', 'Lower leg swinging out while sitting', 7200, 76, 2.0, [-0.05, 0.74, 0], ['glutes'], (t, side) => hipTurn(t, side)),
  'hip-lift': both('c', 'One knee coming up beside a counter', 7000, 58, 2.06, [0.02, 0.87, -0.05], ['glutes'], (t, side) => kneeLift(t, side)),
  'hip-stand': one('c', 'Standing up from a chair', 5000, 22, 2.04, [-0.06, 0.86, 0], ['glutes', 'front-thighs'], (t) => standShifted(t)),
  'hip-held': one('c', 'Hips going back, both hands on a counter', 5000, 20, 2.1, [0.08, 0.86, 0], ['glutes', 'back-thighs'], (t) => hingeHeld(t)),
  // The squat
  'squat-front': one('d', 'Squat seen from the front', 4400, 76, 2.06, [0.02, 0.86, 0], ['front-thighs', 'glutes'], (t) => squatting(t)),
  'squat-in': one('d', 'Squat with knees drifting in', 4400, 76, 2.06, [0.02, 0.86, 0], ['front-thighs', 'glutes'], (t) => squatting(t, { inward: true })),
  'squat-side': one('d', 'Squat seen from the side', 4400, 14, 2.06, [0.02, 0.86, 0], ['front-thighs', 'glutes'], (t) => squatting(t)),
  'squat-half': one('d', 'Squat to a comfortable depth', 3800, 14, 2.06, [0.02, 0.86, 0], ['front-thighs', 'glutes'], (t) => squatting(t * 0.55)),
  'squat-chair': one('d', 'Sitting down to a chair and standing up', 5000, 24, 2.04, [-0.06, 0.86, 0], ['front-thighs', 'glutes'], (t) => standShifted(1 - t)),
  'squat-small': one('d', 'Small knee bends with both hands on a counter', 4200, 22, 2.1, [0.12, 0.88, 0], ['front-thighs', 'glutes'], (t) => squatHeld(t * 0.5)),
  'squat-held': one('d', 'Small squat with both hands on a counter', 4600, 22, 2.1, [0.12, 0.88, 0], ['front-thighs', 'glutes'], (t) => squatHeld(t)),
  // Lining up
  'line-tall': one('b', 'Standing easily, then a little taller', 5200, 18, 2.06, [0.02, 0.9, 0], ['middle'], (t) => growTall(t)),
  'line-held': one('b', 'Growing a little taller, both hands on a counter', 5200, 24, 2.1, [0.14, 0.9, 0], ['middle'], (t) => growTall(t, true)),
  'line-front': one('b', 'Squat seen from the front', 4400, 76, 2.06, [0.02, 0.86, 0], ['front-thighs', 'glutes'], (t) => squatting(t)),
  'line-in': one('b', 'Squat with knees drifting in', 4400, 76, 2.06, [0.02, 0.86, 0], ['front-thighs', 'glutes'], (t) => squatting(t, { inward: true })),
  'line-side': one('b', 'Squat seen from the side', 4400, 14, 2.06, [0.02, 0.86, 0], ['front-thighs', 'glutes'], (t) => squatting(t)),
  // Two sides
  'side-heels': both('e', 'Heel raise on one foot, then the other', 7200, -46, 2.1, [0.16, 0.9, 0], ['calves'], (t, side) => heelRaise(t, side, side === 1 ? 1 : 0.66)),
  'side-heels-even': both('e', 'Heel raise on one foot, then the other', 7200, -46, 2.1, [0.16, 0.9, 0], ['calves'], (t, side) => heelRaise(t, side)),
  'side-shift': one('e', 'Standing up with more weight on one leg', 5200, 82, 2.04, [-0.1, 0.86, 0], ['front-thighs', 'glutes'], (t) => standShifted(t, 0.075)),
  'side-even': one('e', 'Standing up evenly', 5200, 82, 2.04, [-0.1, 0.86, 0], ['front-thighs', 'glutes'], (t) => standShifted(t)),
  'side-foot': both('e', 'One foot a little way up, both hands on a counter', 8600, -46, 2.1, [0.16, 0.9, 0], ['glutes'], (t, side) => footLift(t, side)),
  'side-weight': both('e', 'Weight over one foot, then the other', 7600, -46, 2.1, [0.16, 0.9, 0], ['glutes'], (t, side) => weightOver(t, side)),
  // The shorter ones
  'arms-up': one('a', 'Arms floating up, back to a wall', 5200, 26, 2.5, [0.06, 1.06, 0], ['shoulders'], (t) => armsUp(t)),
  'arms-up-left': one('a', 'One arm stopping sooner', 5200, 62, 2.5, [0.06, 1.06, 0], ['shoulders'], (t) => armsUp(t, 0.82)),
  'arms-slide': one('a', 'Forearms sliding up a wall', 5600, -32, 2.3, [0.06, 1.02, 0], ['shoulders', 'upper-back'], (t) => wallSlide(t)),
  'side-wall': one('b', 'Leaning on one forearm against a wall', 6400, 84, 2.1, [0, 0.88, -0.28], ['middle'], (t) => sideWall(t)),
  'one-leg': both('c', 'Standing on one leg beside a counter', 9000, 58, 2.06, [0.02, 0.87, -0.05], ['glutes', 'calves'], (t, side) => kneeLift(t, side, 40)),
} satisfies Record<string, Made>;
export type TeachClip = keyof typeof made;
/** A lesson movement, or one from the library by its id. */
export type Show = TeachClip | 'push-up' | 'wall-push-up' | 'incline-push-up' | 'knee-push-up' | 'goblet-squat' | 'overhead-press' | 'calf-raise' | 'dumbbell-hinge';

const ids = Object.fromEntries(Object.entries(made).map(([name, m]) => [name, idOf(name, m.who)])) as Record<TeachClip, string>;
const at: Record<'wall' | 'chair' | 'counter', readonly TeachClip[]> = { wall: ['ankle-wall', 'ankle-stiff', 'calf-stretch', 'arms-up', 'arms-up-left', 'arms-slide', 'side-wall'], chair: ['hip-turn', 'hip-stand', 'squat-chair', 'side-shift', 'side-even'], counter: ['line-held', 'squat-small', 'hip-held', 'hip-lift', 'one-leg', 'squat-held', 'side-heels', 'side-heels-even', 'side-foot', 'side-weight'] };
let ready = false;
/** Runs once, before the first lesson. The shared person can then play these like any other movement. */
export function keepTeachClips() {
  if (ready) return; ready = true;
  for (const [name, clip] of Object.entries(made)) { const id = ids[name as TeachClip]; clips[id] = clip; stillPhase[id] = (clip as Made).both ? 0.25 : 0.47; if ((clip as Made).both) swaps.add(id); }
  for (const n of at.wall) { walls.add(ids[n]); turnLimits[ids[n]] = n === 'side-wall' ? [-70, 70] : n === 'arms-slide' ? [-120, 50] : n.startsWith('arms') ? [-30, 130] : [-160, 15]; if (!n.startsWith('arms') && n !== 'side-wall') handsOn.set(ids[n], 'wall'); }
  for (const n of at.chair) chairs.add(ids[n]); for (const n of at.counter) { counters.add(ids[n]); if (n !== 'hip-lift' && n !== 'one-leg') handsOn.set(ids[n], 'floor'); }
}
const isTeach = (x: Show): x is TeachClip => x in made;
export const clipIdOf = (x: Show) => (isTeach(x) ? ids[x] : x);
export const clipOf = (x: Show): Clip => (isTeach(x) ? made[x] : clipFor(x));
export const showsBoth = (x: Show) => isTeach(x) && !!(made[x] as Made).both;
export const sayShow = (x: Show, name?: string) => (isTeach(x) ? made[x].name : name ?? x);
/** What the shared person needs to know about a movement. */
export const itemOf = (x: Show): MovementItem => { const known = isTeach(x) ? undefined : movementById[x]; if (known) return known; const m = isTeach(x) ? made[x] : { name: x, main: [] as Muscle[], also: [] as Muscle[] }; return { id: clipIdOf(x), name: m.name, family: 'legs', everyday: '', level: 1, gear: [], main: m.main, also: m.also, steady: [], steps: [], cues: [], care: '', loadLabel: '', start: { sets: 1 }, words: [] }; };
export { mix };
export const madeClips = Object.keys(made) as TeachClip[];
