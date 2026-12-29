// Plain things a person has at hand, and the poses that go with them: a dumbbell in each hand where a gym has a bar, a kitchen
// counter to push up from, a stair under the front foot, a band on a post. Each is made once from the pose it belongs to, after that is solved.
import { add, IDENTITY, len, mul, rotate, scale, slerp, sub, turn, unit, type Quat, type Vec } from '../../shared/figure3d/math';
import { STRIDE, type Track } from '../../shared/figure3d/track';
import type { PoseId, StageGear } from './stageProps';

/** A block in the room, in metres. */
export type Block = { mid: Vec; half: Vec };
export type Fitted = Track & { /** Everything that stands in the room with the body. */ blocks?: readonly Block[]; /** Where a band is fixed. It runs from there to both hands. */ strap?: Vec };

const COUNTER = 0.9, STAIR = 0.17, TREAD = 0.3;
/** Barbell movements that hold a dumbbell in each hand just as well. On a bench and overhead the hands stay where they were. */
const HANGING: readonly PoseId[] = ['romanian-deadlift', 'deadlift', 'back-squat', 'sit-to-stand'], IN_HAND: readonly PoseId[] = ['bent-over-row', 'overhead-press', 'bench-press'];

/** The gear a pose has a use for. */
export function gearOf(pose: PoseId, gear: StageGear | null | undefined): StageGear | null {
  if (gear === 'dumbbells') return HANGING.includes(pose) || IN_HAND.includes(pose) ? gear : null;
  return (gear === 'counter' && pose === 'push-up') || (gear === 'step' && pose === 'step-back-lunge') || (gear === 'band' && pose === 'standing-row') ? gear : null;
}
/** The pose file with the hands it needs for its gear. */
export function withGear(pose: PoseId, file: unknown, gear: StageGear | null): unknown {
  if (gear !== 'dumbbells' || !HANGING.includes(pose)) return file; const was = file as { load: { share: number }; pose: Record<string, unknown> }, rest = Object.fromEntries(Object.entries(was.pose).filter(([k]) => k !== 'wrist'));
  return { ...was, root: { mode: 'stand', over: 'balance' }, hands: { mode: 'sides' }, load: { kind: 'dumbbells', share: Math.min(0.3, was.load.share || 0.15) }, pose: { ...rest, ...(pose === 'back-squat' ? { retract: 4, elevate: 0 } : {}) } };
}

const at = (d: Float32Array, o: number): Vec => [d[o + 4], d[o + 5], d[o + 6]], turnOf = (d: Float32Array, o: number): Quat => [d[o], d[o + 1], d[o + 2], d[o + 3]];
/** The shortest turn from one direction to another. */
const between = (a: Vec, b: Vec): Quat => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0], w = 1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2], l = Math.hypot(x, y, z, w) || 1; return [x / l, y / l, z / l, w / l]; };
const soft = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Changes a solved movement so that it uses its gear. */
export function fit(track: Fitted, names: readonly string[], pose: PoseId, gear: StageGear | null): Fitted {
  const { data, row, samples } = track, index = (n: string) => names.indexOf(n) * STRIDE, set = (o: number, q: Quat, p: Vec) => { data.set(q, o); data.set(p, o + 4); };
  if (gear === 'dumbbells' && IN_HAND.includes(pose) && track.hasBar) {
    const x = track.bones * STRIDE; track.hasBar = false; track.bells = 2;
    for (let s = 0; s < samples; s += 1) { const r = s * row; ['m1L', 'm1R'].forEach((n, i) => { data.set([data[r + index(n) + 4], data[r + x + 1], data[r + x + 2]], r + x + 3 + i * 3); data.set([1, 0, 0], r + x + 9 + i * 3); }); }
  }
  if (gear === 'counter') {
    // The whole body tips up round its toes until the hands are at the height of the counter. Hands and toes stay level.
    const toe = scale(add(at(data, index('toeL')), at(data, index('toeR'))), 0.5), wrist = scale(add(at(data, index('handL')), at(data, index('handR'))), 0.5), arm = sub(wrist, toe), way = Math.sign(arm[2]);
    const rise = (deg: number) => add(toe, rotate(turn([1, 0, 0], -way * deg), arm))[1] - wrist[1]; let a = 0, b = 80; for (let i = 0; i < 24; i += 1) { const m = (a + b) / 2; if (rise(m) < COUNTER) a = m; else b = m; }
    const tip = turn([1, 0, 0], -way * a), hand = names.map((n) => /^(hand|th[ABC]|[imrl]\d)/.exec(n) ? 'hand' + n.slice(-1) : ''), level = names.map((n) => n.startsWith('toe'));
    let face = 0; for (let s = 0; s < samples; s += 1) {
      const r = s * row, was = { handL: at(data, r + index('handL')), handR: at(data, r + index('handR')) } as Record<string, Vec>, to = (p: Vec) => add(toe, rotate(tip, sub(p, toe))); if (!s) face = to(was.handL)[2];
      for (let n = 0; n < names.length; n += 1) { const o = r + n * STRIDE, p = at(data, o), q = turnOf(data, o); if (hand[n]) set(o, q, add(p, sub(to(was[hand[n]]), was[hand[n]]))); else set(o, level[n] ? q : mul(tip, q), to(p)); }
    }
    const near = face - way * 0.05; track.blocks = [{ mid: [0, COUNTER - 0.02, near + way * 0.24], half: [0.45, 0.02, 0.24] }, { mid: [0, (COUNTER - 0.04) / 2, near + way * 0.255], half: [0.43, (COUNTER - 0.04) / 2, 0.225] }];
  }
  if (gear === 'band') { track.strap = [0, 1.22, 1.12]; track.blocks = [{ mid: [0, 0.65, 1.14], half: [0.02, 0.65, 0.02] }, { mid: [0, 0.01, 1.14], half: [0.15, 0.01, 0.15] }]; }
  if (gear === 'step') {
    // The front foot is on the stair. The other one reaches down to the floor behind it, and its knee gives as much as that needs.
    const last = (samples >> 1) * row, S = data[last + index('footL') + 6] < data[last + index('footR') + 6] ? 'L' : 'R', F = S === 'L' ? 'R' : 'L', [hip, knee, ankle] = ['fem', 'tib', 'foot'].map((n) => index(n + S)), home = at(data, ankle), front = at(data, index('foot' + F));
    for (let s = 0; s < samples; s += 1) {
      const r = s * row, H = at(data, r + hip), K = at(data, r + knee), A = at(data, r + ankle), thigh = len(sub(K, H)), shank = len(sub(A, K)), drop = STAIR * soft(0.1, 0.3, home[2] - A[2]);
      const B: Vec = [A[0], A[1] - drop, A[2]], most = (thigh + shank) * 0.996, tall = B[1] - H[1], wide = B[0] - H[0], depth = Math.sqrt(Math.max(0, most * most - tall * tall - wide * wide)); if (Math.abs(B[2] - H[2]) > depth) B[2] = H[2] + Math.sign(B[2] - H[2]) * depth;
      const line = unit(sub(B, H)), far = len(sub(B, H)), along = (thigh * thigh - shank * shank + far * far) / (2 * far), off = Math.sqrt(Math.max(0, thigh * thigh - along * along)), old = sub(K, H), out = unit(sub(old, scale(line, old[0] * line[0] + old[1] * line[1] + old[2] * line[2]))), J = add(add(H, scale(line, along)), scale(out, off));
      const upper = between(unit(old), unit(sub(J, H))), lower = between(unit(sub(A, K)), unit(sub(B, J)));
      names.forEach((n, i) => {
        const o = r + i * STRIDE, p = at(data, o), q = turnOf(data, o); let to = p, by = IDENTITY;
        if (n === 'fem' + S || n === 'pat' + S) { by = upper; to = add(H, rotate(upper, sub(p, H))); } else if (n === 'tib' + S) { by = lower; to = add(J, rotate(lower, sub(p, K))); }
        else if (n === 'foot' + S || n === 'toe' + S) to = add(p, sub(B, A)); else if (n === 'hipH' + S) by = slerp(IDENTITY, upper, 0.5); else if (n === 'kneeH' + S) { by = slerp(upper, lower, 0.5); to = add(J, rotate(by, sub(p, K))); }
        set(o, mul(by, q), [to[0], to[1] + STAIR, to[2]]);
      });
    }
    const heel = front[2] - 0.09; track.blocks = [{ mid: [0, STAIR / 2, heel + TREAD / 2 + 0.02], half: [0.42, STAIR / 2, TREAD / 2 + 0.02] }, { mid: [0, STAIR, heel + 0.04 + TREAD * 1.5], half: [0.42, STAIR, TREAD / 2] }];
  }
  return track;
}
