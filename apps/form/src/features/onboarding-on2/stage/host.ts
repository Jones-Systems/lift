// The host: one body that flows from one movement to the next. The shared engine changes exercise by fading, because half
// way between a squat and a bench press is no position at all. Between two standing movements there is a way through, so
// here the skeleton itself is blended, joint by joint, with the feet kept where they are. Lying, hanging and floor
// movements still fade.
import type { Body } from '../../shared/figure3d/body';
import { phaseAt, sampleTrack, STRIDE, type Track } from '../../shared/figure3d/track';
import type { Move, MoveId } from '../moves';

const BLEND = 0.52, OUT = 0.2, IN = 0.3;
/** How often a gesture is made before the host stands easy again. */
const TIMES: Partial<Record<MoveId, number>> = { wave: 4, offer: 1, think: 1, heart: 1, stretch: 1, cheer: 2 };
type Q = [number, number, number, number];
const ease = (x: number): number => x * x * x * (x * (x * 6 - 15) + 10);
const turnBy = (a: ArrayLike<number>, i: number, v: number[], out: number[]): void => { const x = a[i], y = a[i + 1], z = a[i + 2], w = a[i + 3], tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); out[0] = v[0] + w * tx + y * tz - z * ty; out[1] = v[1] + w * ty + z * tx - x * tz; out[2] = v[2] + w * tz + x * ty - y * tx; };
const times = (a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number, out: Float32Array | number[], o: number): void => { const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3]; out[o] = aw * bx + ax * bw + ay * bz - az * by; out[o + 1] = aw * by - ax * bz + ay * bw + az * bx; out[o + 2] = aw * bz + ax * by - ay * bx + az * bw; out[o + 3] = aw * bw - ax * bx - ay * by - az * bz; };
const about = (axis: 0 | 1 | 2, angle: number): Q => { const q: Q = [0, 0, 0, Math.cos(angle / 2)]; q[axis] = Math.sin(angle / 2); return q; };

export type Playing = { move: Move; track: Track };
export class Host {
  readonly row: Float32Array;
  now: Playing; t = 0; rep = 0; opacity = 1; gear = 1; settled = false;
  /** Repeats finished since the start, and the number of the last one. A gesture hands over to standing easy as it ends, so these outlive `rep`. */
  finished = 0; last = 0;
  /** Where the host looks, in radians to its own left and up. */ gaze = [0, 0]; private look = [0, 0];
  /** 0 to 1 while it breathes; a held bar would drift, so then it is 0. */ clock = 0;
  private readonly rest: Playing; private readonly body: Body; private readonly n: number; private readonly right: boolean[];
  private readonly here: Float32Array; private readonly from: Float32Array; private readonly temp: Float32Array; private readonly easy: Float32Array; private readonly local: Float32Array;
  private w = 1; private next: Playing | null = null; private phase: 'play' | 'out' | 'in' = 'play'; private easyT = 0; private limit = Infinity;

  constructor(body: Body, rest: Playing) {
    this.body = body; this.rest = this.now = rest; this.n = body.names.length; const row = rest.track.row;
    this.row = new Float32Array(row); this.temp = new Float32Array(row); this.easy = new Float32Array(row);
    this.here = new Float32Array(this.n * STRIDE); this.from = new Float32Array(this.n * STRIDE); this.local = new Float32Array(this.n * STRIDE);
    const start = body.names.indexOf('clavR'); this.right = body.names.map((_, i) => { for (let j = i; j >= 0; j = body.parent[j]) if (j === start) return true; return false; });
    this.step(0, false);
  }
  private stands(p: Playing): boolean { return p.track.exercise.root.mode === 'stand'; }
  /** Starts a movement. `now` skips the way there, for reduced motion. */
  play(p: Playing, cut = false, reps?: number): void {
    this.limit = reps ?? TIMES[p.move.id] ?? Infinity; this.settled = false;
    if (cut) { this.now = p; this.w = 1; this.phase = 'play'; this.opacity = 1; this.t = 0; this.rep = 0; this.next = null; return; }
    if (this.stands(p) && this.stands(this.now) && this.phase === 'play') {
      this.from.set(this.here); this.w = 0; this.now = p; this.t = 0; this.rep = 0; return;
    }
    this.next = p; this.phase = 'out';
  }
  private toLocal(row: Float32Array, out: Float32Array): void {
    const inv = [0, 0, 0, 1], v = [0, 0, 0], r = [0, 0, 0];
    for (let i = 0; i < this.n; i += 1) { const o = i * STRIDE, p = this.body.parent[i]; if (p < 0) { for (let k = 0; k < STRIDE; k += 1) out[o + k] = row[o + k]; continue; }
      const q = p * STRIDE; inv[0] = -row[q]; inv[1] = -row[q + 1]; inv[2] = -row[q + 2]; inv[3] = row[q + 3]; times(inv, 0, row, o, out, o); for (let k = 0; k < 3; k += 1) v[k] = row[o + 4 + k] - row[q + 4 + k]; turnBy(inv, 0, v, r); for (let k = 0; k < 3; k += 1) out[o + 4 + k] = r[k]; }
  }
  private toWorld(local: Float32Array, row: Float32Array, extra: Partial<Record<string, Q>>): void {
    const v = [0, 0, 0], r = [0, 0, 0], q = [0, 0, 0, 1];
    for (let i = 0; i < this.n; i += 1) { const o = i * STRIDE, p = this.body.parent[i] * STRIDE, add = extra[this.body.names[i]];
      if (add) times(local, o, add, 0, q, 0); else for (let k = 0; k < 4; k += 1) q[k] = local[o + k];
      if (p < 0) { for (let k = 0; k < 4; k += 1) row[o + k] = q[k]; for (let k = 4; k < 7; k += 1) row[o + k] = local[o + k]; continue; }
      times(row, p, q, 0, row, o); for (let k = 0; k < 3; k += 1) v[k] = local[o + 4 + k]; turnBy(row, p, v, r); for (let k = 0; k < 3; k += 1) row[o + 4 + k] = row[p + 4 + k] + r[k]; }
  }
  private feet(row: Float32Array, out: number[]): void { const a = this.body.names.indexOf('footL') * STRIDE + 4, b = this.body.names.indexOf('footR') * STRIDE + 4; for (let k = 0; k < 3; k += 1) out[k] = (row[a + k] + row[b + k]) / 2; }

  /** Moves time on by `dt` seconds and works out the pose. */
  step(dt: number, still: boolean): void {
    this.clock += dt; this.easyT = (this.easyT + dt / this.rest.track.seconds) % 1;
    if (this.phase === 'out') { this.opacity = Math.max(0, this.opacity - dt / OUT); if (this.opacity === 0 && this.next) { this.now = this.next; this.next = null; this.t = 0; this.rep = 0; this.w = 1; this.phase = 'in'; } }
    else if (this.phase === 'in') { this.opacity = Math.min(1, this.opacity + dt / IN); if (this.opacity === 1) this.phase = 'play'; }
    if (this.w < 1) this.w = Math.min(1, this.w + dt / BLEND);
    const { move, track } = this.now;
    if (still) this.t = move.still;
    else if (this.phase === 'play' && this.w > 0.72 && this.rep < this.limit) {
      this.t += dt / track.seconds;
      if (this.t >= 1) { this.t -= 1; this.rep += 1; this.finished += 1; this.last = this.rep; if (this.rep >= this.limit) { this.t = 0; if (move.kind === 'gesture' && move.id !== 'rest') this.play(this.rest); this.settled = true; } }
    }
    this.pose(still);
  }
  private pose(still: boolean): void {
    const { move, track } = this.now, { temp, here, easy, local, n } = this;
    sampleTrack(track, this.t, temp); this.toLocal(temp, here);
    if (move.arm === 'right') { sampleTrack(this.rest.track, still ? 0 : this.easyT, easy); this.toLocal(easy, local); for (let i = 0; i < n; i += 1) if (!this.right[i]) for (let k = 0; k < STRIDE; k += 1) here[i * STRIDE + k] = local[i * STRIDE + k]; }
    const free = track.exercise.hands.mode === 'free' || track.exercise.hands.mode === 'sides', stands = this.stands(this.now);
    const e = ease(this.w), target = [0, 0, 0], got = [0, 0, 0], was = [0, 0, 0];
    this.gear = this.w >= 1 ? 1 : Math.min(1, Math.max(0, (this.w - 0.62) / 0.38));
    if (this.w < 1) {
      this.toWorld(here, temp, {}); this.feet(temp, target); this.toWorld(this.from, temp, {}); this.feet(temp, was);
      for (let i = 0; i < n; i += 1) { const o = i * STRIDE, s = here[o] * this.from[o] + here[o + 1] * this.from[o + 1] + here[o + 2] * this.from[o + 2] + here[o + 3] * this.from[o + 3] < 0 ? -1 : 1; let l = 0;
        for (let k = 0; k < 4; k += 1) { here[o + k] = this.from[o + k] * s * (1 - e) + here[o + k] * e; l += here[o + k] ** 2; } l = Math.sqrt(l) || 1; for (let k = 0; k < 4; k += 1) here[o + k] /= l; for (let k = 4; k < 7; k += 1) here[o + k] = this.from[o + k] * (1 - e) + here[o + k] * e; }
      this.toWorld(here, temp, {}); this.feet(temp, got); for (let k = 0; k < 3; k += 1) here[4 + k] += was[k] * (1 - e) + target[k] * e - got[k];
    }
    // Small signs of life, laid over any movement that leaves the hands free: a breath, and eyes that follow what happens.
    const live = still ? 0 : 1, breath = free && stands ? Math.sin(this.clock * 1.5) * 0.010 * live : 0;
    for (const k of [0, 1]) this.look[k] += (this.gaze[k] - this.look[k]) * (still ? 1 : 0.075);
    const lookOn = stands ? 1 : 0, [yaw, pitch] = [this.look[0] * lookOn, this.look[1] * lookOn];
    this.toWorld(here, this.row, { thorax: about(0, -breath), neckA: about(1, yaw * 0.3), neckB: about(1, yaw * 0.3), head: this.nod(yaw * 0.4, -pitch) });
    // Bars, benches and bells come from the movement; bells stay in the hand they belong to.
    const x = n * STRIDE; for (let k = x; k < this.row.length; k += 1) this.row[k] = temp[k];
    sampleTrack(track, this.t, easy); for (let k = x; k < this.row.length; k += 1) this.row[k] = easy[k];
    if (track.bells) ['handL', 'handR'].forEach((name, i) => { const o = this.body.names.indexOf(name) * STRIDE, inv = [-easy[o], -easy[o + 1], -easy[o + 2], easy[o + 3]], v = [0, 0, 0], r = [0, 0, 0], at = x + 3 + i * 3, dir = x + 9 + i * 3;
      for (let k = 0; k < 3; k += 1) v[k] = easy[at + k] - easy[o + 4 + k]; turnBy(inv, 0, v, r); turnBy(this.row, o, r, v); for (let k = 0; k < 3; k += 1) this.row[at + k] = this.row[o + 4 + k] + v[k];
      for (let k = 0; k < 3; k += 1) v[k] = easy[dir + k]; turnBy(inv, 0, v, r); turnBy(this.row, o, r, v); for (let k = 0; k < 3; k += 1) this.row[dir + k] = v[k]; });
  }
  private nod(yaw: number, pitch: number): Q { const out: number[] = [0, 0, 0, 1]; times(about(1, yaw), 0, about(0, pitch), 0, out, 0); return out as Q; }
  get depth(): number { return phaseAt(this.now.track.exercise, this.t).depth; }
}
