// One live figure for the page. A single canvas moves to whichever plate is most in view, so a phone never holds two copies
// of the body, and nothing runs while nobody can see it. Web only: imported by MovementPlateStage.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader, type Body } from '../../../shared/figure3d/body';
import { rotate, sub, type Quat } from '../../../shared/figure3d/math';
import { sampleTrack, STRIDE, type Track } from '../../../shared/figure3d/track';
import { hasFigure, movement } from '../movements';
import { readFigure, type FigureHeader } from './asset';
import { stage, type Staged } from './clips';
import { lookOn } from './look';
import { FigureRenderer } from './renderer';
import { buildSurface, type Surface } from './surface';

export type PlateOptions = { move: string; mode: 'play' | 'still'; calm: boolean; background: string };
export type Host = {
  el: HTMLElement; options: PlateOptions;
  /** What is on screen now. It lags behind `options.move` while one movement fades into the next. */ shown: string | null;
  track: Staged | null; row: Float32Array; t: number; yaw: number; spin: number; opacity: number; seen: number; picture: HTMLCanvasElement | null;
  /** The figure cannot be drawn after all. */ onLost: () => void;
};
export const hostOf = (el: HTMLElement, options: PlateOptions, onLost: () => void): Host => ({ el, options, onLost, shown: null, track: null, row: new Float32Array(0), t: 0, yaw: 0, spin: 0, opacity: 0, seen: 0, picture: null });

/** Reps at an easy pace to follow. */
const PACE = 0.72;
const TURN_PER_PIXEL = 0.0105, OUT_MS = 150, /** The body settles in, a little quicker than it can be noticed as a wait. */ IN_MS = 220;
const FILL = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' } as const;

export class PlateEngine {
  readonly renderer: FigureRenderer; private readonly body: Body; private readonly canvas = document.createElement('canvas');
  private readonly tracks = new Map<string, Staged>(); private hosts: Host[] = []; private active: Host | null = null;
  private raf = 0; private last = 0; private dirty = true; private slow = 0; private broken = false; private drag: { id: number; x: number } | null = null;
  private readonly watch: IntersectionObserver; private readonly resize: ResizeObserver;

  constructor(surface: Surface) {
    this.body = createBody(anatomy as unknown as AnatomyHeader); Object.assign(this.canvas.style, FILL, { touchAction: 'pan-y', cursor: 'grab' });
    this.renderer = new FigureRenderer(this.canvas, surface, this.body); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.onRestored = () => this.wake();
    this.watch = new IntersectionObserver((entries) => { for (const e of entries) { const h = this.hosts.find((x) => x.el === e.target); if (h) h.seen = e.isIntersecting ? Math.max(0.01, e.intersectionRatio) : 0; } this.settle(); }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
    this.resize = new ResizeObserver(() => this.wake()); this.resize.observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
    this.gestures();
  }

  attach(h: Host): void { this.hosts.push(h); if (this.broken) { h.onLost(); return; } const r = h.el.getBoundingClientRect(); h.seen = r.bottom > 0 && r.top < window.innerHeight ? 0.01 : 0; this.watch.observe(h.el); this.settle(); }
  detach(h: Host): void { this.watch.unobserve(h.el); this.hosts = this.hosts.filter((x) => x !== h); h.picture?.remove(); if (this.active === h) { this.canvas.remove(); this.active = null; this.settle(); } }
  update(h: Host, options: PlateOptions): void { h.options = options; if (h === this.active) this.wake(); else if (h.picture && !this.broken) try { this.still(h); } catch { this.fail(); } }

  /** Gives the canvas to the plate most in view. The one it leaves keeps a picture of the figure. */
  private settle(): void {
    if (this.broken) return;
    try { this.place(); } catch { this.fail(); }
  }
  private place(): void {
    const best = this.hosts.reduce<Host | null>((a, h) => (h.seen > 0 && (!a || h.seen >= a.seen + (a === this.active ? 0.2 : 0)) ? h : a), null);
    if (best && best !== this.active) {
      if (this.active) { this.active.spin = 0; this.keep(this.active); }
      // Hidden until the next frame draws this plate's own movement; its picture, if it has one, stays in sight.
      this.active = best; this.canvas.style.opacity = '0'; best.el.append(this.canvas);
    }
    for (const h of this.hosts) if (h !== this.active && h.seen > 0 && !h.picture) this.still(h);
    this.wake();
  }
  private keep(h: Host): void {
    if (!h.track || !this.paint(h)) return;
    const c = document.createElement('canvas'); c.width = this.canvas.width; c.height = this.canvas.height; Object.assign(c.style, FILL, { pointerEvents: 'none' }); c.getContext('2d')?.drawImage(this.canvas, 0, 0); h.picture?.remove(); h.picture = c; h.el.append(c);
  }
  /** Draws a plate that does not have the live canvas once, at the clearest moment of its movement. */
  private still(h: Host): void {
    const parent = this.canvas.parentElement; h.el.append(this.canvas); this.enter(h, true); h.opacity = 1; this.keep(h); if (parent) parent.append(this.canvas); else this.canvas.remove(); this.dirty = true;
  }

  private trackOf(id: string): Staged | null {
    const hit = this.tracks.get(id); if (hit) return hit;
    try { const made = stage(this.body, movement(id)?.exercise); if (!made) return null; const { track } = made; if (track.exercise.hands.mode === 'free' && !track.bells) this.openHands(track); this.tracks.set(id, made); return made; } catch { return null; }
  }
  /** With nothing to hold the hands stay open and relaxed, as they were sculpted. Only the fingers change; the arms stay as solved. */
  private openHands(track: Track): void {
    const { names, rest } = this.body, { data, row } = track, W = STRIDE;
    names.forEach((name, n) => {
      if (!/^(th[ABC]|[imrl]\d)[LR]$/.test(name)) return;
      const wrist = `hand${name.slice(-1)}`, h = names.indexOf(wrist) * W, d = sub(rest[name], rest[wrist]);
      for (let o = 0; o < data.length; o += row) { const r = [0, 1, 2, 3].map((k) => data[o + h + k]) as unknown as Quat, p = rotate(r, d); for (let k = 0; k < 4; k += 1) data[o + n * W + k] = r[k]; for (let k = 0; k < 3; k += 1) data[o + n * W + 4 + k] = data[o + h + 4 + k] + p[k]; }
    });
  }
  /** Works movements out ahead of time, one in each quiet moment, so opening one is quick. */
  prepare(ids: readonly string[]): void {
    const left = ids.filter((id) => hasFigure(id) && !this.tracks.has(id)); if (!left.length) return;
    const go = () => { this.trackOf(left[0]); this.prepare(left.slice(1)); };
    if ('requestIdleCallback' in window) window.requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 60);
  }
  private enter(h: Host, still = false): void {
    const { move, mode, calm } = h.options, track = this.trackOf(move), info = movement(move); h.shown = move; h.track = track; h.spin = 0;
    if (!track || !info) return; h.row = new Float32Array(track.track.row); h.yaw = info.view[0]; h.t = still || calm || mode === 'still' ? info.still : 0;
  }

  private wake(): void { this.dirty = true; if (!this.raf && this.active) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  /** A figure that cannot be drawn leaves the page with its words; it never breaks it. */
  private readonly tick = (now: number): void => { this.raf = 0; try { this.step(now); } catch { this.fail(); } };
  private fail(): void { cancelAnimationFrame(this.raf); this.raf = 0; this.broken = true; this.canvas.remove(); this.active = null; this.hosts.forEach((h) => { h.picture?.remove(); h.picture = null; h.onLost(); }); }
  private step(now: number): void {
    const h = this.active; if (!h || !h.seen || document.hidden || !this.renderer.ready) return;
    const o = h.options, dt = Math.min(100, this.last ? now - this.last : 16); this.last = now; let more = false;
    if (h.shown !== o.move) {
      // One movement gives way to the next. Two poses are never blended: half way between them is a position no body can take.
      h.opacity = o.calm || !h.track ? 0 : Math.max(0, h.opacity - dt / OUT_MS); more = true; if (h.opacity === 0) { this.enter(h); if (o.calm) h.opacity = 1; }
    } else if (h.opacity < 1) { h.opacity = o.calm ? 1 : Math.min(1, h.opacity + dt / IN_MS); more = true; }
    const track = h.track?.track, still = movement(h.shown ?? '')?.still ?? 0;
    if (track && h.shown === o.move) {
      if (o.mode === 'play' && !o.calm) { if (h.opacity === 1) h.t = (h.t + dt / 1000 * PACE / track.seconds) % 1; more = true; }
      else if (h.t !== still) {
        // Asked to hold still, the figure finishes its way to the clearest moment and stays there.
        const left = ((still - h.t) % 1 + 1) % 1, step = dt / 1000 * PACE * 1.6 / track.seconds; h.t = o.calm || step >= left ? still : (h.t + step) % 1; more = true;
      }
    }
    if (!this.drag && Math.abs(h.spin) > 0.0006 && !o.calm) { h.yaw += h.spin; h.spin *= Math.exp(-dt / 240); more = true; } else if (!this.drag) h.spin = 0;
    if (more || this.dirty) {
      this.dirty = false; this.canvas.style.opacity = String(h.opacity * h.opacity * (3 - 2 * h.opacity)); this.paint(h); h.picture?.remove(); h.picture = null;
      // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
      if (dt > 26) this.slow += 1; else this.slow = Math.max(0, this.slow - 0.25); if (this.slow > 16 && this.renderer.scale > 1) { this.renderer.scale = Math.max(1, this.renderer.scale - 0.25); this.slow = 0; }
    }
    // A body that stands still costs nothing: the clock runs again when something changes.
    if (more || this.dirty) this.raf = requestAnimationFrame(this.tick);
  }
  private paint(h: Host): boolean {
    const info = movement(h.shown ?? ''); if (!h.track || !info || !this.renderer.ready) return false;
    sampleTrack(h.track.track, h.t, h.row); this.renderer.render({ ...h.track, row: h.row }, { yaw: h.yaw, pitch: info.view[1], zoom: info.view[2] }, lookOn(h.options.background), h.options.background); return true;
  }

  /** A sideways drag turns the body. An upright one is left to the page, so it still scrolls. */
  private gestures(): void {
    const el = this.canvas, done = (e: PointerEvent) => { if (this.drag?.id === e.pointerId) { this.drag = null; el.style.cursor = 'grab'; this.wake(); } };
    el.addEventListener('pointerdown', (e) => { if (!this.active || this.drag) return; this.drag = { id: e.pointerId, x: e.clientX }; this.active.spin = 0; try { el.setPointerCapture(e.pointerId); } catch { /* A pointer that has already gone. */ } el.style.cursor = 'grabbing'; });
    el.addEventListener('pointermove', (e) => { const h = this.active; if (!h || this.drag?.id !== e.pointerId) return; const dx = e.clientX - this.drag.x; this.drag.x = e.clientX; h.yaw -= dx * TURN_PER_PIXEL; h.spin = -dx * TURN_PER_PIXEL; this.wake(); });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(name, done);
  }
}

let made: Promise<PlateEngine> | null = null;
/** The shared figure, made on first use. A failure is not kept, so the next plate may try again. */
export function plateEngine(url: string): Promise<PlateEngine> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    const figure = readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer());
    return new PlateEngine(await buildSurface(figure, figure.joints));
  })();
  made.catch(() => { made = null; });
  return made;
}
