// The clock of the live person. One movement plays round and round; a change of movement fades the person out and in again,
// already in position. Two movements are never blended, since half way between them is a position no body can take.
import { blendRows } from '../../shared/figure3d/track';
import type { Clip } from './clip';

/** Milliseconds for a whole change, and the share of it spent leaving. */
const CHANGE = 420, LEAVING = 0.38;
/** A longer gap than this is a pause of the app, not movement to catch up on. */
const LONGEST = 100;

export class Player {
  /** What to draw now. */ clip: Clip | null = null; row = new Float32Array(0); t = 0; opacity = 1;
  playing = true; speed = 1;
  private next: Clip | null = null; private last: number | null = null;

  /** Choosing again part way through only changes who comes on next, so tapping quickly never flashes or restarts. */
  show(clip: Clip): void { this.next = clip === this.clip ? null : clip; if (this.next && !this.clip) this.enter(1); }
  seek(t: number): void { if (this.next) this.enter(1); this.t = t; this.opacity = 1; this.write(); }
  /** Time away is not played back on return. */
  suspend(): void { this.last = null; }

  /** Moves time on. Returns true if there is something new to draw. */
  advance(now: number): boolean {
    const step = this.last === null ? 0 : Math.min(LONGEST, Math.max(0, now - this.last)); this.last = now; if (!this.clip) return false;
    let fresh = false;
    if (this.next) { this.opacity = Math.max(0, this.opacity - step / (CHANGE * LEAVING)); if (this.opacity === 0) this.enter(0); fresh = true; }
    else if (this.opacity < 1) { this.opacity = Math.min(1, this.opacity + step / (CHANGE * (1 - LEAVING))); fresh = true; }
    // The one leaving keeps moving. The one arriving waits in its start position until it is fully there.
    if ((this.next || this.opacity === 1) && this.playing && step > 0) { this.t = (this.t + step / 1000 * this.speed / this.clip.seconds) % 1; this.write(); fresh = true; }
    return fresh;
  }
  private enter(opacity: number): void { this.clip = this.next; this.next = null; this.t = 0; this.opacity = opacity; this.write(); }
  private write(): void {
    const c = this.clip; if (!c) return; if (this.row.length !== c.row) this.row = new Float32Array(c.row);
    const at = this.t * c.samples, i = Math.min(c.samples - 1, Math.floor(at)), j = (i + 1) % c.samples; blendRows(c.data, i * c.row, c.data, j * c.row, at - i, c.bones, c.row, this.row);
  }
}
