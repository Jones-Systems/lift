// The one live 3D person. A single canvas moves to whichever place asked for it last, so a phone never draws two, and
// its clock stops whenever nobody can see it. Web only: imported by Live.web.tsx alone.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../../features/shared/figure3d/body';
import { sampleTrack } from '../../../features/shared/figure3d/track';
import type { Movement } from '../../athlete/contract';
import { readFigure, type Figure, type FigureHeader } from './asset';
import { people, type Person } from './looks.tokens';
import { createScenes, type Scene } from './moves';
import { PersonRenderer } from './renderer';

export type LiveOptions = {
  movement: Movement; /** Who shows it, if not the usual person. */ person?: Person; playing: boolean; /** Holds this moment, 0 standing, 0.5 the far end, instead of playing. */ phase?: number;
  /** Stands at ease and breathes. */ breathe: boolean; turnable: boolean; /** Turns into place on arrival. */ enter: boolean; calm: boolean;
};
type Camera = { yaw: number; pitch: number; spin: number };
export type Host = { el: HTMLElement; options: LiveOptions; camera: Camera | null; goal: number | null; t: number; picture: HTMLCanvasElement | null; onLive?: () => void };

const PACE = 0.72, BREATH_MS = 7600, BREATH = 0.011, TURN = 0.011, STEP = Math.PI / 6, FADE_MS = 240;
const FILL = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' } as const;
const far = ({ track }: Scene) => { const { start, out, end } = track.exercise.tempo; return (start + out + end / 2) / track.seconds; };
/** The far end of every rep is phase 0.5, however long the way there takes. */
const timeOf = (scene: Scene, phase: number) => { const f = far(scene); return phase < 0.5 ? phase * 2 * f : f + (phase - 0.5) * 2 * (1 - f); };

export class PersonEngine {
  /** Frame times, for checks. */ readonly stats = { frames: 0, worst: 0, slow: 0 };
  private readonly canvas = document.createElement('canvas'); private readonly renderer: PersonRenderer; private readonly scenes: ReturnType<typeof createScenes>;
  private hosts: Host[] = []; private raf = 0; private last = 0; private seen = true; private dirty = true; private slow = 0; private air = 0;
  private row = new Float32Array(0); private finger: { id: number; x: number } | null = null;

  constructor(figure: Figure) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    this.scenes = createScenes(body); this.renderer = new PersonRenderer(this.canvas, figure, body);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.onRestored = () => this.wake();
    Object.assign(this.canvas.style, FILL); this.canvas.setAttribute('aria-hidden', 'true');
    new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; if (this.seen) this.wake(); }).observe(this.canvas);
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
    this.gestures();
  }
  private get host(): Host | undefined { return this.hosts[this.hosts.length - 1]; }

  attach(host: Host): void { this.leavePicture(); this.hosts.push(host); this.settle(); }
  detach(host: Host): void {
    const top = this.host === host; this.hosts = this.hosts.filter((h) => h !== host);
    host.picture?.remove(); if (top) { this.canvas.remove(); this.settle(); }
  }
  update(host: Host, options: LiveOptions): void {
    const changed = host.options.movement !== options.movement;
    if (changed && host === this.host && !options.calm) { this.leavePicture(); this.fadePicture(host); }
    host.options = options; if (changed) { host.camera = null; host.goal = null; host.t = 0; }
    if (host === this.host) { this.canvas.style.touchAction = options.turnable ? 'pan-y' : 'auto'; this.canvas.style.pointerEvents = options.turnable ? 'auto' : 'none'; this.wake(); }
  }
  turn(host: Host, steps: number): void { host.goal = (host.goal ?? host.camera?.yaw ?? 0) + steps * STEP; this.wake(); }
  private settle(): void { const h = this.host; if (!h) return; h.el.prepend(this.canvas); this.update(h, h.options); }
  /** Leaves a picture where the live person was: only one place can have the canvas. */
  private leavePicture(): void {
    const h = this.host; if (!h?.camera || !this.canvas.width || !this.renderer.ready) return; this.paint(h);
    const c = document.createElement('canvas'); c.width = this.canvas.width; c.height = this.canvas.height; Object.assign(c.style, FILL, { pointerEvents: 'none' });
    c.getContext('2d')?.drawImage(this.canvas, 0, 0); h.picture?.remove(); h.picture = c; h.el.append(c);
  }
  private fadePicture(h: Host): void {
    const p = h.picture; if (!p) return; h.picture = null;
    const gone = p.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: 'ease-out' }); gone.onfinish = gone.oncancel = () => p.remove();
  }

  /** Works out movements before anyone asks, and lets the browser build its drawing programs, one small step at a time. */
  async warm(ids: Movement[]): Promise<void> {
    for (const id of ids) {
      const scene = await this.scenes.make(id);
      if (this.host || !this.renderer.ready || this.warmed) continue;
      this.warmed = true; const row = new Float32Array(scene.track.row); sampleTrack(scene.track, 0, row);
      this.renderer.render(scene, row, { w: 32, h: 32, yaw: 0, pitch: 0 }, people[scene.person], 0);
      this.canvas.width = 1; // Nothing of this drawing may show when the canvas is first placed.
    }
  }
  private warmed = false;

  private wake(): void { this.dirty = true; if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || !this.seen || document.hidden || !this.renderer.ready) return;
    const o = h.options, dt = Math.min(100, this.last ? now - this.last : 16), scene = this.scenes.ready(o.movement);
    // Still being worked out: the picture underneath stays until the person can move.
    if (!scene) { void this.scenes.make(o.movement).then(() => this.wake()); return; }
    this.last = now;
    if (!h.camera) { const [yaw, pitch] = scene.view, from = o.enter && !o.calm ? 0.85 : 0; h.camera = { yaw: yaw - from, pitch, spin: 0 }; if (from) h.goal = yaw; }
    const c = h.camera, plays = o.playing && !o.calm && o.phase === undefined && !o.breathe; let more = plays;
    if (plays) h.t = (h.t + dt / 1000 * PACE / scene.track.seconds) % 1;
    else if (o.phase !== undefined) h.t = timeOf(scene, o.phase);
    else if (o.breathe && h.t > 0) { h.t = h.t + dt / 1000 * PACE / scene.track.seconds; if (h.t >= 1 || o.calm) h.t = 0; more = true; }
    if (!this.finger && Math.abs(c.spin) > 0.0006 && !o.calm) { c.yaw += c.spin; c.spin *= Math.exp(-dt / 260); more = true; }
    if (h.goal !== null) { const d = h.goal - c.yaw; c.yaw += d * (o.calm ? 1 : 1 - Math.exp(-dt / 190)); if (Math.abs(d) < 0.003) h.goal = null; more = true; }
    const air = o.breathe && !o.calm && !h.t ? 0.5 - 0.5 * Math.cos(2 * Math.PI * (now % BREATH_MS) / BREATH_MS) : 0;
    this.air += (air - this.air) * Math.min(1, dt / 220); if (o.breathe && !o.calm) more = true;
    if (more || this.dirty) {
      this.dirty = false; this.paint(h);
      // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
      this.stats.frames += 1; this.stats.worst = Math.max(this.stats.worst, dt); if (dt > 24) { this.slow += 1; this.stats.slow += 1; } else this.slow = Math.max(0, this.slow - 0.25);
      if (this.slow > 14 && this.renderer.scale > 1) { this.renderer.scale = Math.max(1, this.renderer.scale - 0.25); this.slow = 0; }
    }
    h.picture?.remove(); h.picture = null;
    if (h.onLive) { h.onLive(); h.onLive = undefined; }
    if (more || this.dirty) this.raf = requestAnimationFrame(this.tick);
  };
  private paint(h: Host): void {
    const w = this.canvas.clientWidth, height = this.canvas.clientHeight, scene = this.scenes.ready(h.options.movement), c = h.camera; if (!scene || !c || w < 2 || height < 2) return;
    if (this.row.length !== scene.track.row) this.row = new Float32Array(scene.track.row);
    sampleTrack(scene.track, h.t, this.row);
    this.renderer.render(scene, this.row, { w, h: height, yaw: c.yaw, pitch: c.pitch }, people[h.options.person ?? scene.person], this.air > 0.002 ? this.air * BREATH : 0);
  }
  /** A finger turns the person sideways; moving it up or down still scrolls the page. */
  private gestures(): void {
    const el = this.canvas, done = () => { this.finger = null; this.wake(); };
    el.addEventListener('pointerdown', (e) => { const c = this.host?.camera; if (!c || !this.host!.options.turnable) return; el.setPointerCapture(e.pointerId); this.finger = { id: e.pointerId, x: e.clientX }; c.spin = 0; this.host!.goal = null; });
    el.addEventListener('pointermove', (e) => { const c = this.host?.camera, f = this.finger; if (!c || !f || f.id !== e.pointerId) return; const by = -(e.clientX - f.x) * TURN; f.x = e.clientX; c.yaw += by; c.spin = by; this.wake(); });
    el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
  }
}

let made: Promise<PersonEngine> | null = null;
/** Made on first use. A failure is not kept, so the next place may try again. */
export function personEngine(url: string): Promise<PersonEngine> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    return new PersonEngine(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; });
  return made;
}
