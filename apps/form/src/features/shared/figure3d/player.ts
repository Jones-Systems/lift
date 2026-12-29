// One clock, one pose, any number of views. advance() is called once per display frame and fills `frame`;
// every view on screen draws that same buffer, so a front view and a side view cannot drift apart.
// Changing exercise fades the figure and its equipment out, and the next one in, already in position. Every pose ever
// shown belongs to one exercise. Blending two poses is never done: half way from a squat to a bench press is a
// position no body can take, and the bar would have to fly there.
import type { Body } from './body';
import { parseExercise, type Exercise } from './exercise';
import { compileTrack, EXTRA, phaseAt, sampleTrack, STRIDE, type Phase, type Track } from './track';

export type PlayerFrame = { /** Goes up once per new pose. Views compare it to know whether to redraw. */ version: number; row: Float32Array; t: number; rep: number; phase: Phase; depth: number; track: Track | null; /** How much of the figure to show: 1 in normal play, 0 at the moment one exercise gives way to the next. */ opacity: number };
export type PlayerOptions = { cache?: number; /** Whole change of exercise, out and in. 0 cuts straight across. */ changeMs?: number; onError?: (id: string, errors: string[]) => void };
/** Share of a change spent leaving. Going is quicker than arriving. */
const LEAVING = 0.38;
/** A frame gap longer than this is a pause (app in background, debugger, slow load), not motion to catch up on. */
const MAX_STEP_MS = 100;

export class MotionPlayer {
  readonly frame: PlayerFrame;
  private readonly body: Body;
  private readonly options: Required<Omit<PlayerOptions, 'onError'>> & Pick<PlayerOptions, 'onError'>;
  private readonly cache = new Map<string, Track>();
  /** Waiting to come on once the current exercise has faded out. */
  private next: Track | null = null;
  private last: number | null = null;
  private speed = 1;
  private running = true;
  private dirty = true;

  constructor(body: Body, options: PlayerOptions = {}) {
    this.body = body;
    this.options = { cache: Math.max(1, options.cache ?? 4), changeMs: Math.max(0, options.changeMs ?? 420), onError: options.onError };
    const row = body.names.length * STRIDE + EXTRA;
    this.frame = { version: 0, row: new Float32Array(row), t: 0, rep: 0, phase: 'start', depth: 0, track: null, opacity: 1 };
  }

  /** Loads an exercise. A bad file is reported and refused, and whatever was playing keeps playing. */
  load(raw: unknown): boolean {
    const parsed = parseExercise(raw);
    const id = raw && typeof raw === 'object' && typeof (raw as Exercise).id === 'string' ? (raw as Exercise).id : 'unknown';
    if (!parsed.ok) { this.options.onError?.(id, parsed.errors); return false; }
    let track: Track;
    try { track = this.compile(parsed.exercise); } catch (error) { this.options.onError?.(id, [error instanceof Error ? error.message : String(error)]); return false; }
    // Choosing again part way through only changes who comes on next, so tapping quickly never flashes or restarts.
    this.next = track === this.frame.track ? null : track;
    if (this.next && (!this.frame.track || this.options.changeMs === 0)) this.enter();
    return true;
  }
  /** What will be playing once any change has finished. */
  get chosen(): Track | null { return this.next ?? this.frame.track; }

  private enter(): void {
    const f = this.frame;
    f.opacity = f.track && this.options.changeMs > 0 ? 0 : 1;
    f.track = this.next; this.next = null;
    f.t = 0; f.rep = 0;
    this.write();
  }

  private compile(e: Exercise): Track {
    // Keyed by content, so an edited exercise with the same id never plays a stale track.
    const key = JSON.stringify(e);
    const hit = this.cache.get(key);
    if (hit) { this.cache.delete(key); this.cache.set(key, hit); return hit; }
    const track = compileTrack(this.body, e);
    this.cache.set(key, track);
    while (this.cache.size > this.options.cache) this.cache.delete(this.cache.keys().next().value as string);
    return track;
  }

  /** Compiles ahead of time, for the next exercise in a workout. */
  preload(raw: unknown): boolean { const p = parseExercise(raw); if (!p.ok) return false; try { this.compile(p.exercise); return true; } catch { return false; } }

  /** Moves time forward to `now` (milliseconds, any steady clock). Returns true if there is a new pose to draw. */
  advance(now: number): boolean {
    const step = this.last === null || !Number.isFinite(now) ? 0 : Math.min(MAX_STEP_MS, Math.max(0, now - this.last));
    if (Number.isFinite(now)) this.last = now;
    const track = this.frame.track;
    if (!track) return false;
    const f = this.frame;
    if (this.next) {
      f.opacity = Math.max(0, f.opacity - step / (this.options.changeMs * LEAVING));
      if (f.opacity === 0) { this.enter(); return true; }
      this.dirty = true;
    } else if (f.opacity < 1) { f.opacity = Math.min(1, f.opacity + step / (this.options.changeMs * (1 - LEAVING))); this.dirty = true; }
    // The one leaving keeps moving. The one arriving waits in its start position until it is fully there.
    if ((this.next || f.opacity === 1) && this.running && step > 0 && this.speed > 0) {
      const next = this.frame.t + (step / 1000) * this.speed / track.seconds;
      this.frame.rep += Math.floor(next);
      this.frame.t = next % 1;
      this.dirty = true;
    }
    if (!this.dirty) return false;
    this.write();
    return true;
  }

  private write(): void {
    const track = this.frame.track as Track;
    const f = this.frame;
    sampleTrack(track, f.t, f.row);
    const p = phaseAt(track.exercise, f.t);
    f.phase = p.phase; f.depth = p.depth;
    f.version += 1;
    this.dirty = false;
  }

  play(): void { this.running = true; }
  pause(): void { this.running = false; }
  get playing(): boolean { return this.running; }
  /** Rate changes keep the current position in the rep. */
  setSpeed(x: number): void { this.speed = Number.isFinite(x) ? Math.min(4, Math.max(0, x)) : this.speed; }
  get rate(): number { return this.speed; }
  seek(t: number): void {
    if (!Number.isFinite(t)) return;
    // Someone who asks for a moment wants to see it now, in the exercise they chose.
    if (this.next) this.enter();
    this.frame.t = ((t % 1) + 1) % 1; this.frame.opacity = 1; this.dirty = true;
    if (this.frame.track) this.write();
  }
  /** Call when the app leaves the screen; time away is not played back on return. */
  suspend(): void { this.last = null; }
  get cached(): number { return this.cache.size; }
}
