// One WebGL context for every figure on the page. It draws each visible figure in turn on a hidden canvas and copies the
// picture to that figure's own canvas, so several can be open at once and none of them can run the phone out of contexts.
// Web only: imported by MovementFigure.web.tsx alone.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader, type Body } from '../../shared/figure3d/body';
import { sampleTrack } from '../../shared/figure3d/track';
import { readFigure, type FigureHeader } from './asset';
import type { FigureLook, FigureTone } from './looks';
import { compileMove, type Move } from './moves';
import { PersonRenderer } from './renderer';

export type Options = { move: string; /** The same movement without the dumbbells. */ bodyweight: boolean; look: FigureLook; tone: FigureTone; playing: boolean; still: boolean };
type Stage = { /** Who is dressed and on screen, or null at first. */ look: FigureLook | null; canvas: HTMLCanvasElement; ink: CanvasRenderingContext2D; options: Options; /** The movement still has to be worked out, which waits until the figure is in view. */ due: boolean; move: Move | null; row: Float32Array; t: number; yaw: number; spin: number; held: boolean; seen: boolean; fresh: boolean; shown: number; onReady?: () => void; onFail?: () => void };
export type Handle = { update: (o: Options) => void; turn: (by: number) => void; remove: () => void };

const TURN_PER_PIXEL = 0.0095, FADE_MS = 260;
/** How long the figure takes to come to a stop after a turn, in milliseconds. */
const GLIDE = 240;

export class FigureEngine {
  private readonly body: Body; private readonly renderer: PersonRenderer; private readonly moves = new Map<string, Move | null>();
  private stages: Stage[] = []; private raf = 0; private last = 0; private sharp: number; private slow = 0;
  private readonly watch: IntersectionObserver; private readonly sizes: ResizeObserver;
  constructor(bin: ArrayBuffer) {
    this.body = createBody(anatomy as unknown as AnatomyHeader);
    this.renderer = new PersonRenderer(document.createElement('canvas'), readFigure(figureHeader as unknown as FigureHeader, bin), this.body);
    this.renderer.onRestored = () => this.wake(true); this.sharp = Math.min(2, window.devicePixelRatio || 1);
    this.watch = new IntersectionObserver((list) => { for (const e of list) { const s = this.stages.find((x) => x.canvas === e.target); if (s) { s.seen = e.isIntersecting; s.fresh = true; } } this.wake(); }, { rootMargin: '40px' });
    this.sizes = new ResizeObserver(() => this.wake(true));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(true); });
  }
  private move(id: string, bare: boolean): Move | null { const key = bare ? id + ' bare' : id; let m = this.moves.get(key); if (m === undefined) { m = compileMove(this.body, id, bare); this.moves.set(key, m); } return m; }

  add(canvas: HTMLCanvasElement, options: Options, onReady?: () => void, onFail?: () => void): Handle {
    const ink = canvas.getContext('2d'); if (!ink) throw new Error('This browser cannot draw here');
    const s: Stage = { look: null, canvas, ink, options, due: true, move: null, row: new Float32Array(0), t: 0, yaw: 0, spin: 0, held: false, seen: false, fresh: true, shown: 0, onReady, onFail };
    this.stages.push(s); this.dress(s); this.watch.observe(canvas); this.sizes.observe(canvas); const release = this.gestures(s); this.wake();
    return {
      update: (o) => { const was = s.options; s.options = o; if (o.move !== was.move || o.bodyweight !== was.bodyweight) s.due = true; else if (o.still && !was.still && s.move) s.t = s.move.still; if (o.look !== was.look) this.dress(s); s.fresh = true; this.wake(); },
      turn: (by) => { s.yaw += by; s.fresh = true; this.wake(); },
      remove: () => { release(); this.watch.unobserve(canvas); this.sizes.unobserve(canvas); this.stages = this.stages.filter((x) => x !== s); },
    };
  }
  /** The last person stays on until the next one is dressed. */
  private dress(s: Stage): void { const { look } = s.options; void this.renderer.prepare(look).then(() => { if (s.options.look === look) { s.look = look; s.fresh = true; this.wake(); } }).catch(() => this.fail(s)); }
  /** Something this device cannot do. The screen is told once and that figure is left alone; the page goes on. */
  private fail(s: Stage): void { s.move = null; s.due = false; const tell = s.onFail; s.onFail = undefined; tell?.(); }
  private choose(s: Stage): void { s.due = false; const m = this.move(s.options.move, s.options.bodyweight); s.move = m; if (!m) return; s.row = new Float32Array(m.track.row); s.t = s.options.still ? m.still : 0; s.yaw = m.view.yaw; s.spin = 0; s.shown = s.options.still ? 1 : 0; s.fresh = true; }
  private wake(all = false): void { if (all) for (const s of this.stages) s.fresh = true; if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }

  private readonly tick = (now: number): void => {
    this.raf = 0; if (document.hidden || !this.renderer.ready) return;
    // A long gap is a pause, not motion to catch up on.
    const dt = this.last ? Math.min(100, now - this.last) : 16; let more = false, worked = false; this.last = now;
    for (const s of this.stages) {
      // One movement a frame, so a page full of figures still answers a finger.
      if (s.due && s.seen && s.look) { if (worked) { more = true; continue; } worked = true; try { this.choose(s); } catch { this.fail(s); } }
      const m = s.move; if (!m || !s.seen || !s.look) continue; const o = s.options, moving = o.playing && !o.still;
      if (moving) s.t = (s.t + dt / 1000 / m.track.seconds) % 1;
      if (!s.held && Math.abs(s.spin) > 0.0004) { if (o.still) s.spin = 0; else { s.yaw += s.spin * dt; s.spin *= Math.exp(-dt / GLIDE); s.fresh = true; } }
      if (s.shown < 1) { s.shown = Math.min(1, s.shown + dt / FADE_MS); s.fresh = true; }
      if (moving || s.fresh) { try { this.paint(s); } catch { this.fail(s); continue; } }
      if (moving || s.shown < 1 || s.held || Math.abs(s.spin) > 0.0004) more = true;
    }
    // Sharpness gives way before smoothness on a phone that cannot keep up.
    if (dt > 40) this.slow += 1; else this.slow = Math.max(0, this.slow - 0.3);
    if (this.slow > 16 && this.sharp > 1.25) { this.sharp -= 0.25; this.slow = 0; }
    if (more && !this.raf) this.raf = requestAnimationFrame(this.tick);
  };
  private paint(s: Stage): void {
    const { canvas, move: m } = s, gl = this.renderer.canvas, w = Math.round(canvas.clientWidth * this.sharp), h = Math.round(canvas.clientHeight * this.sharp); if (!m || !s.look || w < 2 || h < 2) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    // The hidden canvas only ever grows, since a new size is slow.
    if (gl.width < w) gl.width = w; if (gl.height < h) gl.height = h;
    sampleTrack(m.track, s.t, s.row);
    if (!this.renderer.render({ move: m, row: s.row, look: s.look, tone: s.options.tone, camera: { yaw: s.yaw, pitch: m.view.pitch }, w, h })) return;
    s.ink.clearRect(0, 0, w, h); s.ink.globalAlpha = s.shown * s.shown * (3 - 2 * s.shown); s.ink.drawImage(gl, 0, gl.height - h, w, h, 0, 0, w, h); s.fresh = false;
    if (s.onReady) { s.onReady(); s.onReady = undefined; }
  }
  /** A sideways drag turns the person. The page keeps scrolling up and down (see touchAction on the canvas). */
  private gestures(s: Stage): () => void {
    const el = s.canvas; let x = 0, at = 0;
    const down = (e: PointerEvent) => { if (e.button) return; s.held = true; s.spin = 0; x = e.clientX; at = e.timeStamp; this.wake(); };
    const go = (e: PointerEvent) => { if (!s.held) return; const dx = e.clientX - x, dt = Math.max(8, e.timeStamp - at); if (!dx) return; if (!el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId); s.yaw -= dx * TURN_PER_PIXEL; s.spin = s.spin * 0.6 - dx * TURN_PER_PIXEL / dt * 0.4; x = e.clientX; at = e.timeStamp; s.fresh = true; this.wake(); };
    const up = (e: PointerEvent) => { if (s.held && e.timeStamp - at > 90) s.spin = 0; s.held = false; this.wake(); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', go); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', go); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
  }
}

let made: Promise<FigureEngine> | null = null;
/** The shared engine, made on first use. A failure is not kept, so the next figure may try again. */
export function figureEngine(url: string): Promise<FigureEngine> {
  if (!made) {
    made = (async () => {
      // Ask before downloading two megabytes for a browser that cannot draw them.
      const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) throw new Error('This browser cannot draw 3D'); probe.getExtension('WEBGL_lose_context')?.loseContext();
      const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download'); return new FigureEngine(await res.arrayBuffer());
    })();
    made.catch(() => { made = null; });
  }
  return made;
}
