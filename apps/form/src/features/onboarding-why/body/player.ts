// The one clock of the live body. It plays tracks that are already solved, so a frame costs the same for every movement.
// Smaller than the shared MotionPlayer because it also plays movements that this folder solves itself (clips.ts).
import { sampleTrack, type Track } from '../../shared/figure3d/track';

export type Frame = { track: Track | null; row: Float32Array; t: number; /** 1 in normal play, 0 as one movement gives way to the next. */ opacity: number };
/** A longer gap between frames is a pause, not motion to catch up on. */
const MAX_STEP = 100, LEAVING = 0.4;

export class Player {
  readonly frame: Frame = { track: null, row: new Float32Array(0), t: 0, opacity: 1 };
  playing = false; speed = 1;
  private next: Track | null = null; private start = 0; private dirty = true;
  /** A moment to glide to and how fast, in shares of a repetition per second. */ private goal: { t: number; rate: number } | null = null;
  constructor(private readonly changeMs: number) {}

  /** `start` is the moment the movement opens on. `cut` changes at once. */
  load(track: Track, start = 0, cut = false): void {
    if (track === (this.next ?? this.frame.track)) return;
    this.start = start; this.next = track === this.frame.track ? null : track;
    if (this.next && (cut || !this.frame.track)) { this.enter(); this.frame.opacity = 1; }
  }
  private enter(): void { const f = this.frame; f.track = this.next!; this.next = null; f.row = new Float32Array(f.track.row); f.t = this.start; f.opacity = 0; this.goal = null; this.write(); }
  private write(): void { if (this.frame.track) sampleTrack(this.frame.track, this.frame.t, this.frame.row); this.dirty = false; }

  seek(t: number): void { if (this.next) { this.start = t; return; } this.goal = null; if (this.frame.t !== t) { this.frame.t = t; this.dirty = true; } }
  /** Moves to a moment along the movement itself, never through a pose it does not pass. */
  glide(t: number, ms: number): void { if (this.next) { this.start = t; return; } const d = Math.abs(t - this.frame.t); if (d < 1e-4) return; this.goal = { t, rate: d / ms }; }
  /** Moves time forward. Returns whether there is something new to draw, and more to come. */
  advance(ms: number): boolean {
    const f = this.frame, step = Math.min(MAX_STEP, Math.max(0, ms)); let more = false; if (!f.track) return false;
    if (this.next) { f.opacity = Math.max(0, f.opacity - step / (this.changeMs * LEAVING)); if (f.opacity === 0) this.enter(); more = true; } else if (f.opacity < 1) { f.opacity = Math.min(1, f.opacity + step / (this.changeMs * (1 - LEAVING))); more = true; }
    if (this.goal) { const d = this.goal.t - f.t, by = this.goal.rate * step; if (Math.abs(d) <= by) { f.t = this.goal.t; this.goal = null; } else f.t += Math.sign(d) * by; this.dirty = true; more = true; }
    else if (this.playing && (this.next || f.opacity === 1)) { f.t = (f.t + step / 1000 * this.speed / f.track.seconds) % 1; this.dirty = true; more = true; }
    if (this.dirty) { this.write(); more = true; }
    return more;
  }
}
