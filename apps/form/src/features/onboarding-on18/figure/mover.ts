// The one clock of the body. It plays or holds a movement and takes the body from one pose to the next.
// Two poses that nearly agree, such as standing and the start of a squat, melt into each other, so it stays one person who moves.
// Any others give way to one another in the dark: half way from a squat to a push-up is a position no body can take.
import type { Body } from '../../shared/figure3d/body';
import { parseExercise } from '../../shared/figure3d/exercise';
import { fit, gearOf, withGear, type Fitted } from './gear';
import type { PoseId, StageGear } from './stageProps';
import { blendRows, compileTrack, EXTRA, phaseAt, sampleTrack, STRIDE, type Track } from '../../shared/figure3d/track';

export type Moment = { track: Fitted | null; row: Float32Array; /** 0 to 1 of the repetition. */ t: number; depth: number; /** 0 while one pose gives way to another. */ opacity: number; /** Goes up with each new pose of the body. */ version: number };
/** Seconds of the movement for each second on the clock: easy to follow. */
const PACE = 0.72;
const MELT_MS = 340, LEAVE_MS = 110, ARRIVE_MS = 210;
/** Two poses melt when no joint has further to go than this, in metres. */
const NEAR = 0.24;
const mul = (a: readonly number[], b: readonly number[]): number[] => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const turned = (q: readonly number[], v: readonly number[]): number[] => mul(mul(q, [...v, 0]), [-q[0], -q[1], -q[2], q[3]]).slice(0, 3);
const smooth = (x: number): number => x * x * (3 - 2 * x);

export class Mover {
  readonly now: Moment;
  /** Called in the dark, when one pose has gone and the next has not come up yet. */ onSwap?: () => void;
  private readonly tracks = new Map<string, Fitted>(); private readonly from: Float32Array; private readonly to: Float32Array; private melt = 1; private next: Fitted | null = null;
  private playing = false; private goal = 0; private calm = false; private travel: { from: number; to: number; k: number; ms: number } | null = null;
  /** `bind` says where each joint sits in the sculpted body, and how it is turned there. */
  constructor(private readonly body: Body, private readonly bind: readonly number[][]) {
    const size = body.names.length * STRIDE + EXTRA; this.from = new Float32Array(size); this.to = new Float32Array(size);
    this.now = { track: null, row: new Float32Array(size), t: 0, depth: 0, opacity: 1, version: 0 };
  }
  /** Solves a movement, or finds it solved. A file that does not pass its check is an error. */
  track(id: PoseId, file: unknown, asked: StageGear | null = null): Fitted {
    const gear = gearOf(id, asked), key = gear ? `${id}+${gear}` : id, hit = this.tracks.get(key); if (hit) return hit;
    const parsed = parseExercise(withGear(id, file, gear)); if (!parsed.ok) throw new Error(`${id}: ${parsed.errors.join('; ')}`);
    const made: Fitted = compileTrack(this.body, parsed.exercise); if (parsed.exercise.hands.mode === 'free' && !made.bells && id !== 'standing-row') this.open(made); this.tracks.set(key, fit(made, this.body.names, id, gear)); return made;
  }
  /** An empty hand is not a fist. The engine closes every hand round a handle, so here the fingers open nearly all the way back to how they were sculpted, at ease. */
  private open(track: Track): void {
    const { names } = this.body, { data, row, samples } = track, q4 = (o: number) => [data[o], data[o + 1], data[o + 2], data[o + 3]], back = (h: readonly number[]) => [-h[3], -h[4], -h[5], h[6]];
    for (const S of ['L', 'R']) for (const chain of [['thA', 'thB', 'thC'], ...['i', 'm', 'r', 'l'].map((f) => [1, 2, 3].map((k) => f + k))]) for (let s = 0; s < samples; s += 1) {
      const hand = names.indexOf('hand' + S), o = s * row + hand * STRIDE, palm = mul(q4(o), back(this.bind[hand])); let bone = hand, was = palm, from = [data[o + 4], data[o + 5], data[o + 6]];
      for (const n of chain) {
        const f = names.indexOf(n + S), b = this.bind[f], q = s * row + f * STRIDE, p = this.bind[bone], at = turned(was, [b[0] - p[0], b[1] - p[1], b[2] - p[2]]), shut = mul(q4(q), back(b));
        const k = n.startsWith('th') ? 0.1 : 0.2, side = palm.reduce((sum, x, i) => sum + x * shut[i], 0) < 0 ? -1 : 1, bent = palm.map((x, i) => x + (shut[i] * side - x) * k), l = Math.hypot(...bent); was = bent.map((x) => x / l);
        from = [from[0] + at[0], from[1] + at[1], from[2] + at[2]]; data.set(mul(was, [b[3], b[4], b[5], b[6]]), q); data.set(from, q + 4); bone = f;
      }
    }
  }
  knows(id: string): boolean { return this.tracks.has(id); }
  /** The movement on screen, or the one about to be. */
  get chosen(): Fitted | null { return this.next ?? this.now.track; }

  /** The moment of a repetition, on the way out, at which the body is this deep. */
  private when(track: Track, depth: number): number {
    const { start, out, end } = track.exercise.tempo, all = track.seconds, scale = all / (start + out + end + track.exercise.tempo.back);
    let a = start * scale / all, b = (start + out) * scale / all; if (depth <= 0.001) return a * 0.5; if (depth >= 0.999) return b;
    for (let i = 0; i < 18; i += 1) { const m = (a + b) / 2; if (phaseAt(track.exercise, m).depth < depth) a = m; else b = m; } return (a + b) / 2;
  }
  /** The body at one depth of a movement, without going there. */
  pose(track: Track, depth: number): Float32Array { const row = new Float32Array(track.row); sampleTrack(track, this.when(track, depth), row); return row; }
  /** What to show from now on. A held moment is travelled to, never jumped to, unless the person asked for less motion. */
  set(track: Fitted, mode: 'play' | 'hold', at: number, calm: boolean): void {
    this.calm = calm; const n = this.now, still = calm || mode === 'hold', goal = mode === 'hold' ? at : calm ? 1 : 0, same = this.chosen === track;
    if (same && !this.next && still && Math.abs(this.goal - goal) < 1e-4 && !this.playing) return;
    this.playing = !still; this.goal = goal;
    if (!n.track) { n.track = track; this.arrive(track, goal); return; }
    if (this.next === track || same) { if (same && !this.next) this.go(track); return; }
    const plain = (x: Fitted) => !x.hasBar && !x.hasFixedBar && !x.bells && !x.bench && !x.blocks; this.next = null;
    if (track === n.track) { this.go(track); return; }
    if (!calm && n.opacity === 1 && plain(n.track) && plain(track) && this.close(track)) { this.from.set(n.row); this.melt = 0; n.track = track; n.t = 0; n.depth = 0; this.go(track); } else this.next = track;
  }
  private close(track: Track): boolean {
    const row = new Float32Array(track.row); sampleTrack(track, 0, row); const n = this.now.row;
    for (let b = 0; b < track.bones; b += 1) { const o = b * STRIDE + 4; if (Math.hypot(row[o] - n[o], row[o + 1] - n[o + 1], row[o + 2] - n[o + 2]) > NEAR) return false; }
    return true;
  }
  private arrive(track: Track, depth: number): void { const n = this.now; n.depth = depth; n.t = this.when(track, depth); this.travel = null; this.write(); }
  /** Sets off for the held moment from wherever the body is. */
  private go(track: Track): void {
    if (this.playing) { if (this.travel) this.travel = null; return; }
    const from = this.now.depth, far = Math.abs(this.goal - from); if (this.calm) { this.arrive(track, this.goal); return; }
    this.travel = far < 1e-3 ? null : { from, to: this.goal, k: 0, ms: 420 + 620 * far };
  }
  private write(): void {
    const n = this.now, track = n.track!, melting = this.melt < 1; sampleTrack(track, n.t, melting ? this.to : n.row); n.depth = phaseAt(track.exercise, n.t).depth;
    if (melting) blendRows(this.from, 0, this.to, 0, smooth(this.melt), track.bones, track.row, n.row);
    n.version += 1;
  }
  /** Moves time on. Returns whether there is something new to draw. */
  advance(ms: number): boolean {
    const n = this.now; if (!n.track) return false; let moved = false;
    if (this.next) {
      n.opacity = Math.max(0, n.opacity - ms / LEAVE_MS); if (n.opacity > 0) return true;
      const track = this.next; this.next = null; n.track = track; this.melt = 1;
      // It comes in a little before its held moment and settles into it.
      this.arrive(track, this.calm || this.playing ? this.goal : this.goal * 0.7); this.go(track); this.onSwap?.(); return true;
    }
    if (n.opacity < 1) { n.opacity = Math.min(1, n.opacity + ms / ARRIVE_MS); moved = true; }
    if (this.melt < 1) { this.melt = Math.min(1, this.melt + ms / MELT_MS); moved = true; }
    if (this.travel) {
      const v = this.travel; v.k = Math.min(1, v.k + ms / v.ms); const depth = v.from + (v.to - v.from) * (v.k * v.k * v.k * (v.k * (v.k * 6 - 15) + 10));
      n.t = this.when(n.track, depth); if (v.k === 1) this.travel = null; moved = true;
    } else if (this.playing && n.track.id !== 'stand' && this.melt > 0.5) { n.t = (n.t + ms / 1000 * PACE / n.track.seconds) % 1; moved = true; }
    if (moved) this.write(); return moved;
  }
  /** Whether time still changes anything. */
  get busy(): boolean { return !!this.next || this.now.opacity < 1 || this.melt < 1 || !!this.travel || (this.playing && this.now.track?.id !== 'stand'); }
}
