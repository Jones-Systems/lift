// One clock, one pose, any number of views. advance() is called once per display frame and fills `frame`;
// every view on screen draws that same buffer, so a front view and a side view cannot drift apart.
import type { Body } from './body';
import { parseExercise, type Exercise } from './exercise';
import { blendRows, compileTrack, phaseAt, sampleTrack, type Phase, type Track } from './track';

export type PlayerFrame = { /** Goes up once per new pose. Views compare it to know whether to redraw. */ version: number; row: Float32Array; t: number; rep: number; phase: Phase; depth: number; track: Track | null; /** 1 when settled; below 1 while moving between exercises. */ blend: number };
export type PlayerOptions = { cache?: number; crossfadeMs?: number; onError?: (id: string, errors: string[]) => void };
/** A frame gap longer than this is a pause (app in background, debugger, slow load), not motion to catch up on. */
const MAX_STEP_MS = 100;

export class MotionPlayer {
  readonly frame: PlayerFrame;
  private readonly body: Body;
  private readonly options: Required<Omit<PlayerOptions, 'onError'>> & Pick<PlayerOptions, 'onError'>;
  private readonly cache = new Map<string, Track>();
  private readonly from: Float32Array;
  private readonly live: Float32Array;
  private fade = 1;
  private last: number | null = null;
  private speed = 1;
  private running = true;
  private dirty = true;

  constructor(body: Body, options: PlayerOptions = {}) {
    this.body = body;
    this.options = { cache: Math.max(1, options.cache ?? 4), crossfadeMs: Math.max(0, options.crossfadeMs ?? 380), onError: options.onError };
    const row = body.names.length * 7 + 23;
    this.from = new Float32Array(row);
    this.live = new Float32Array(row);
    this.frame = { version: 0, row: new Float32Array(row), t: 0, rep: 0, phase: 'start', depth: 0, track: null, blend: 1 };
  }

  /** Loads an exercise. A bad file is reported and refused, and whatever was playing keeps playing. */
  load(raw: unknown): boolean {
    const parsed = parseExercise(raw);
    const id = raw && typeof raw === 'object' && typeof (raw as Exercise).id === 'string' ? (raw as Exercise).id : 'unknown';
    if (!parsed.ok) { this.options.onError?.(id, parsed.errors); return false; }
    let track: Track;
    try { track = this.compile(parsed.exercise); } catch (error) { this.options.onError?.(id, [error instanceof Error ? error.message : String(error)]); return false; }
    if (track === this.frame.track) return true;
    if (this.frame.track && this.options.crossfadeMs > 0) { this.from.set(this.frame.row); this.fade = 0; } else this.fade = 1;
    this.frame.track = track;
    this.frame.t = 0;
    this.frame.rep = 0;
    this.dirty = true;
    this.write();
    return true;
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
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + step / this.options.crossfadeMs); this.dirty = true; }
    // The rep waits for the crossfade, so its first moments are never spent mid-blend.
    else if (this.running && step > 0 && this.speed > 0) {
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
    if (this.fade < 1) {
      sampleTrack(track, f.t, this.live);
      const x = this.fade, w = x * x * (3 - 2 * x);
      blendRows(this.from, 0, this.live, 0, w, track.bones, track.row, f.row);
    } else sampleTrack(track, f.t, f.row);
    const p = phaseAt(track.exercise, f.t);
    f.phase = p.phase; f.depth = p.depth; f.blend = this.fade;
    f.version += 1;
    this.dirty = false;
  }

  play(): void { this.running = true; }
  pause(): void { this.running = false; }
  get playing(): boolean { return this.running; }
  /** Rate changes keep the current position in the rep. */
  setSpeed(x: number): void { this.speed = Number.isFinite(x) ? Math.min(4, Math.max(0, x)) : this.speed; }
  get rate(): number { return this.speed; }
  seek(t: number): void { if (!Number.isFinite(t)) return; this.frame.t = ((t % 1) + 1) % 1; this.fade = 1; this.dirty = true; if (this.frame.track) this.write(); }
  /** Call when the app leaves the screen; time away is not played back on return. */
  suspend(): void { this.last = null; }
  get cached(): number { return this.cache.size; }
}
