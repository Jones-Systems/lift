// The one live 3D body. It has a single canvas that moves to whichever Figure was mounted last, so a phone never holds two
// copies, and its clock stops whenever nobody can see it. Web only: imported by Figure.web.tsx alone.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader, type Body } from '../../shared/figure3d/body';
import type { Track } from '../../shared/figure3d/track';
import { readFigure, type Figure, type FigureHeader } from './asset';
import { trackSoon } from './clips';
import { fileOf, moveInfo, type FigureMoveId } from './moves';
import { Player } from './player';
import { FormRenderer } from './renderer';
import { dress, type Dressed, type Rest } from './surface';
import { look, stage as G } from './tokens';

export type Options = { move: FigureMoveId; mode: 'play' | 'still'; at: number | null; calm: boolean; focus: boolean };
type Camera = { yaw: number; pitch: number; spin: number };
/** `onLive` is told when the body is on screen, and again if a phone takes the drawing away and later gives it back. */
export type Host = { el: HTMLElement; options: Options; camera: Camera; live: boolean; onLive: (live: boolean) => void };
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const home = (id: FigureMoveId): Camera => { const [yaw, pitch] = moveInfo(id).view; return { yaw, pitch, spin: 0 }; };
export const newHost = (el: HTMLElement, options: Options, onLive: (live: boolean) => void): Host => ({ el, options, onLive, live: false, camera: home(options.move) });

/** This Figure no longer has the live body, so it shows its picture again. */
const left = (h: Host): void => { if (h.live) { h.live = false; h.onLive(false); } };
/** Lets the page breathe between two pieces of work. A timer would add its own few milliseconds each time. */
const rest: Rest = () => new Promise((done) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); done(); }; port2.postMessage(null); });

async function download(url: string): Promise<Figure> {
  const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
  return readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer());
}

export class BodyEngine {
  readonly player = new Player(G.changeMs); readonly renderer: FormRenderer; /** Frame times, for checks. */ readonly stats = { frames: 0, worst: 0, slow: 0 };
  private readonly canvas = document.createElement('canvas'); private readonly body: Body; private readonly tracks = new Map<FigureMoveId, Track>(); private readonly making = new Set<FigureMoveId>();
  /** A Figure has just taken the canvas and nothing has been drawn for it yet. */ private arrived = false;
  private hosts: Host[] = []; private raf = 0; private seen = true; private dirty = true; private last = 0; private slow = 0; private shown: FigureMoveId | null = null;
  private readonly touch = new Map<number, [number, number]>();

  constructor(figure: Figure, dressed: Dressed) {
    this.body = createBody(anatomy as unknown as AnatomyHeader); Object.assign(this.canvas.style, G.canvasCss); this.canvas.setAttribute('aria-hidden', 'true');
    this.renderer = new FormRenderer(this.canvas, figure, dressed, this.body, look); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.onRestored = () => { this.shown = null; this.wake(); };
    this.renderer.onLost = () => { this.canvas.style.opacity = '0'; this.hosts.forEach(left); };
    new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; this.wake(); }).observe(this.canvas); new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => this.wake()); this.gestures();
  }
  private get host(): Host | undefined { return this.hosts[this.hosts.length - 1]; }
  /** Works a movement out, a little at a time, and shows it once it is ready if it is still the one asked for. */
  prepare(id: FigureMoveId): Track | null {
    const t = this.tracks.get(id); if (t || this.making.has(id)) return t ?? null; this.making.add(id);
    trackSoon(this.body, fileOf(id), rest).then((track) => { this.tracks.set(id, track); this.making.delete(id); const h = this.host; if (h?.options.move === id) this.apply(h); }).catch(() => { this.making.delete(id); });
    return null;
  }

  attach(host: Host): void { if (this.host && this.host !== host) left(this.host); this.hosts = [...this.hosts.filter((h) => h !== host), host]; this.settle(); }
  detach(host: Host): void { const top = this.host === host; this.hosts = this.hosts.filter((h) => h !== host); if (!top) return; this.canvas.remove(); this.touch.clear(); if (this.host) this.settle(); else { cancelAnimationFrame(this.raf); this.raf = 0; } }
  private settle(): void { const h = this.host!; this.canvas.style.opacity = '0'; h.el.append(this.canvas); this.seen = true; this.arrived = true; this.apply(h); }
  update(host: Host, options: Options): void { const moved = host.options.move !== options.move; host.options = options; if (moved) host.camera = home(options.move); if (host !== this.host) return;
    // Until the next movement is worked out its picture stands there, never the last movement.
    if (moved && !this.prepare(options.move)) { this.arrived = true; this.canvas.style.opacity = '0'; left(host); } else this.apply(host);
  }

  private apply(h: Host): void {
    const o = h.options, { player: p } = this, track = this.prepare(o.move); if (!track) return; const { arrived } = this; this.arrived = false;
    const held = o.calm && o.at === null ? moveInfo(o.move).far : o.at, still = o.calm || o.mode === 'still', fresh = arrived || p.frame.track !== track;
    p.load(track, still && held !== null ? held : 0, arrived || o.calm); p.speed = G.speed; p.playing = !still;
    // A position asked for is reached along the movement itself. The first picture and the calm version are there at once.
    if (still && held !== null) { if (fresh || o.calm) p.seek(held); else p.glide(held, G.settleMs); } else if (arrived) p.seek(0);
    this.wake();
  }

  private wake(): void { this.dirty = true; if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host, r = this.renderer; if (!h || this.arrived || !this.seen || document.hidden || !r.ready) return;
    const o = h.options, dt = this.last ? now - this.last : 16, f = this.player.frame; this.last = now; let more = this.player.advance(dt);
    if (this.touch.size === 0 && Math.abs(h.camera.spin) > 0.0006 && !o.calm) { h.camera.yaw += h.camera.spin; h.camera.spin *= Math.exp(-dt / 240); more = true; }
    const focus = o.focus ? 1 : 0; if (r.focus !== focus) { r.focus = o.calm ? focus : clamp(r.focus + Math.sign(focus - r.focus) * dt / G.settleMs, 0, 1); more = true; }
    if (more || this.dirty) {
      this.dirty = false; this.paint(h); this.canvas.style.opacity = String(f.opacity);
      // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
      this.stats.frames += 1; this.stats.worst = Math.max(this.stats.worst, dt); if (dt > G.lateMs) { this.slow += 1; this.stats.slow += 1; } else this.slow = Math.max(0, this.slow - 0.25);
      if (this.slow > 14 && r.scale > 1) { r.scale = Math.max(1, r.scale - 0.25); this.slow = 0; }
    }
    if (!h.live) { h.live = true; h.onLive(true); }
    // A body that stands still costs nothing: the clock runs again when something changes.
    if (more || this.dirty) this.raf = requestAnimationFrame(this.tick);
  };
  private paint(h: Host): void {
    const f = this.player.frame; if (!f.track) return; const id = f.track.id as FigureMoveId, info = moveInfo(id), W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (W < 2 || H < 2) return;
    if (this.shown !== id) { this.shown = id; this.renderer.follow(f.track, info.around ?? {}, info.main); }
    // While one movement gives way to the next, the one leaving keeps its own angle.
    const c = id === h.options.move ? h.camera : home(id); this.renderer.render(f.track, f.row, { w: W, h: H, yaw: c.yaw, pitch: c.pitch, zoom: info.view[2] });
  }

  /** One finger turns the body sideways and still scrolls the page up and down. */
  private gestures(): void {
    const el = this.canvas, done = (e: PointerEvent) => { this.touch.delete(e.pointerId); el.style.cursor = 'grab'; };
    el.addEventListener('pointerdown', (e) => { if (!this.host || this.touch.size) return; try { el.setPointerCapture(e.pointerId); } catch { /* A pointer that is already gone. */ } this.touch.set(e.pointerId, [e.clientX, e.clientY]); this.host.camera.spin = 0; el.style.cursor = 'grabbing'; });
    el.addEventListener('pointermove', (e) => {
      const p = this.touch.get(e.pointerId), c = this.host?.camera; if (!p || !c) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; this.touch.set(e.pointerId, [e.clientX, e.clientY]);
      c.yaw -= dx * G.turnPerPixel; c.spin = -dx * G.turnPerPixel; if (e.pointerType === 'mouse') c.pitch = clamp(c.pitch + dy * G.tiltPerPixel, G.tilt[0], G.tilt[1]); this.wake();
    });
    el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
  }
}

let made: Promise<BodyEngine> | null = null;
/** The shared body, made on first use. A failure is not kept, so the next Figure may try again. */
export function bodyEngine(url: string): Promise<BodyEngine> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const figure = await download(url), engine = new BodyEngine(figure, await dress(figure, rest)); (window as unknown as { formFigure?: BodyEngine }).formFigure = engine; return engine;
  })();
  made.catch(() => { made = null; });
  return made;
}
