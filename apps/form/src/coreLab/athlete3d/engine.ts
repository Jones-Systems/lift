// The one live 3D person. A single canvas moves to whichever stage is on top, so a phone never holds two copies of the
// figure, and its clock stops whenever nobody can see it. Web only: imported by Turntable.web.tsx alone.
import anatomy from '../../../assets/figure/anatomy.json';
import header from '../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader, type Body } from '../../features/shared/figure3d/body';
import { sampleTrack } from '../../features/shared/figure3d/track';
import { readFigure, type Figure, type FigureHeader } from './figure';
import { fit, FRAMES, PITCH } from './frames';
import { createMovement, FACING, KEY, type MoveId, type Movement } from './moves';
import { personFor } from './people';
import { AthleteRenderer } from './renderer';
import type { StageProps } from './stage';

export type Host = { el: HTMLElement; options: StageProps; onLive?: () => void };

/** How long the person keeps the pose of the still picture while that fades, in milliseconds. */
const HOLD = 260;
const TURN_PER_PIXEL = 0.0125, DEG = Math.PI / 180;

export class AthleteEngine {
  /** Frame times, for checks. */ readonly stats = { frames: 0, slow: 0, worst: 0 };
  private readonly canvas = document.createElement('canvas'); private readonly renderer: AthleteRenderer; private readonly body: Body;
  private readonly moves = new Map<MoveId, Movement>(); private hosts: Host[] = []; private row = new Float32Array(0);
  private raf = 0; private last = 0; private seen = true; private slow = 0; private dirty = true; private told = 0; private hold = 0;
  private t = 0; private round = 0; private now: MoveId | null = null; private yaw = 0; private spin = 0; private goal: number | null = null; private preparing = false;
  private finger: { id: number; x: number; at: number } | null = null;

  constructor(figure: Figure) {
    this.body = createBody(anatomy as unknown as AnatomyHeader); this.renderer = new AthleteRenderer(this.canvas, figure, this.body);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.onRestored = () => this.wake();
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' }); this.canvas.setAttribute('aria-hidden', 'true');
    new IntersectionObserver(e => { this.seen = e[e.length - 1].isIntersecting; if (this.seen) this.wake(); }).observe(this.canvas);
    new ResizeObserver(() => this.wake()).observe(this.canvas); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
    this.gestures();
  }
  private get host(): Host | undefined { return this.hosts[this.hosts.length - 1]; }
  private movement(id: MoveId): Movement {
    const hit = this.moves.get(id); if (hit) return hit;
    const made = createMovement(this.body, id); this.moves.set(id, made); return made;
  }
  /** Whether this exercise can be drawn. If not, it does the next part of the work, so a tap or a fade never waits for all of it. */
  private getReady(id: MoveId): boolean {
    const person = personFor(id), solved = this.moves.has(id); if (solved && this.renderer.dressed(person)) return true;
    if (!this.preparing) { this.preparing = true; window.setTimeout(() => { this.preparing = false; if (solved) this.renderer.dress(person); else this.movement(id); this.wake(); }, 0); }
    return false;
  }

  attach(host: Host): void { this.hosts.push(host); this.settle(true); }
  detach(host: Host): void { const top = this.host === host; this.hosts = this.hosts.filter(h => h !== host); if (top) { this.canvas.remove(); this.settle(true); } }
  update(host: Host, options: StageProps): void { const was = host.options; host.options = options; if (host === this.host) { if (was.playing !== options.playing && options.playing && this.round >= (options.rounds || Infinity)) { this.round = 0; this.t = 0; } this.settle(false); } }
  turn(host: Host): void { if (host !== this.host) return; this.goal = (this.goal ?? this.yaw) + Math.PI / 2; this.spin = 0; this.wake(); }

  private settle(arrived: boolean): void {
    const h = this.host; if (!h) return; const o = h.options;
    if (this.canvas.parentElement !== h.el) h.el.append(this.canvas);
    this.canvas.style.touchAction = o.turnable ? 'pan-y' : 'auto'; this.canvas.style.cursor = o.turnable ? 'grab' : ''; this.canvas.style.pointerEvents = o.turnable ? 'auto' : 'none';
    if (arrived || o.move !== this.now) {
      // A still picture always stands in first, so the person begins in its pose, seen from the same side: the start of a
      // repeat, or the pose that explains the exercise for someone who wants no movement.
      this.now = o.move; this.t = o.calm ? KEY[o.move] : 0; this.round = 0; this.spin = 0; this.goal = null; this.yaw = FACING[o.move] * DEG;
    }
    this.wake();
  }
  private wake(): void { this.dirty = true; if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || !this.seen || document.hidden || !this.renderer.ready || !this.getReady(h.options.move)) return;
    const o = h.options, dt = Math.min(100, this.last ? now - this.last : 16), m = this.movement(o.move); this.last = now; let more = false;
    if (o.playing && (h.onLive || now < this.hold)) more = true;
    else if (o.playing) {
      const next = this.t + dt / 1000 / m.track.seconds; this.round += Math.floor(next); this.t = next % 1; more = true;
      if (o.onPhase && now - this.told > 240) { this.told = now; o.onPhase(this.t); }
      if (o.rounds && this.round >= o.rounds) { this.t = 0; more = false; h.options = { ...o, playing: false }; o.onDone?.(); }
    }
    if (!this.finger && Math.abs(this.spin) > 0.0006 && !o.calm) { this.yaw += this.spin * dt / 16; this.spin *= Math.exp(-dt / 260); more = true; }
    if (this.goal !== null) { const d = this.goal - this.yaw; this.yaw += o.calm ? d : d * (1 - Math.exp(-dt / 110)); if (Math.abs(d) < 0.003) this.goal = null; more = true; }
    if (more || this.dirty) {
      this.dirty = false; this.paint(h, m);
      // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
      this.stats.frames += 1; this.stats.worst = Math.max(this.stats.worst, dt); if (dt > 24) { this.slow += 1; this.stats.slow += 1; } else this.slow = Math.max(0, this.slow - 0.25);
      if (this.slow > 14 && this.renderer.scale > 1) { this.renderer.scale = Math.max(1, this.renderer.scale - 0.25); this.slow = 0; }
    }
    if (h.onLive) { h.onLive(); h.onLive = undefined; this.hold = performance.now() + HOLD; }
    if (more || this.dirty) this.raf = requestAnimationFrame(this.tick);
  };
  private paint(h: Host, m: Movement): void {
    const o = h.options, H = this.canvas.clientHeight, W = this.canvas.clientWidth; if (W < 2 || H < 2) return;
    if (this.row.length !== m.track.row) this.row = new Float32Array(m.track.row);
    sampleTrack(m.track, this.t, this.row);
    const frame = FRAMES[o.move]; this.renderer.render(this.row, m, personFor(o.move), { yaw: this.yaw, pitch: PITCH, ...fit(frame, W, H), middle: frame.middle, reach: Math.max(frame.half, frame.up / 2) + 0.06 });
  }

  /** One finger turns the figure sideways; up and down still scrolls the page. */
  private gestures(): void {
    const el = this.canvas, done = (e: PointerEvent) => {
      if (this.finger?.id !== e.pointerId) return;
      // A finger that had come to rest leaves the person exactly there. Only a flick lets them glide on.
      if (e.timeStamp - this.finger.at > 70) this.spin = 0; this.finger = null; this.wake();
    };
    el.addEventListener('pointerdown', e => { if (!this.host?.options.turnable || this.finger) return; el.setPointerCapture(e.pointerId); this.finger = { id: e.pointerId, x: e.clientX, at: e.timeStamp }; this.spin = 0; this.goal = null; });
    el.addEventListener('pointermove', e => {
      const f = this.finger; if (!f || f.id !== e.pointerId) return; const dx = e.clientX - f.x; f.x = e.clientX; if (!dx) return; f.at = e.timeStamp;
      this.yaw -= dx * TURN_PER_PIXEL; this.spin = -dx * TURN_PER_PIXEL; this.host?.options.onTurn?.(); this.wake();
    });
    el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
  }
}

let made: Promise<AthleteEngine> | null = null, loaded = false;
/** True once the figure has loaded. */
export const athleteLoaded = () => loaded;
/** The shared athlete, made on first use. A failure is not kept, so the next stage may try again. */
export function athleteEngine(url: string): Promise<AthleteEngine> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    const engine = new AthleteEngine(readFigure(header as unknown as FigureHeader, await res.arrayBuffer())); (window as unknown as { formAthlete?: AthleteEngine }).formAthlete = engine; loaded = true; return engine;
  })();
  made.catch(() => { made = null; });
  return made;
}
