// The one live 3D athlete. A single canvas moves to whichever stage is on top, so a phone never holds two copies of the
// figure, and its clock stops whenever nobody can see it. Web only: imported by Turntable.web.tsx alone.
import anatomy from '../../../assets/figure/anatomy.json';
import header from '../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader, type Body } from '../../features/shared/figure3d/body';
import { sampleTrack, STRIDE } from '../../features/shared/figure3d/track';
import { readFigure, type Figure, type FigureHeader } from './figure';
import { createMovement, type MoveId, type Movement } from './moves';
import { outfitFor, personFor } from './outfit';
import { AthleteRenderer } from './renderer';
import type { StageProps } from './stage';

export type Host = { el: HTMLElement; options: StageProps; onLive?: () => void };
type Ready = Movement & { middle: number; wide: number };

/** With Reduce Motion the athlete holds the heart of the movement instead of its start. */
const HELD = 0.6;
const TURN_PER_PIXEL = 0.0125, PITCH = 0.12, ARRIVE = 0.55, DEG = Math.PI / 180;
/** The side of the athlete each movement shows first, in degrees: -90 is the flat figure's own side view. */
const FACING: Partial<Record<MoveId, number>> = { squat: -68, wallpush: -104, press: -72, bridge: -74, deadbug: -74, hinge: -66, push: -72, calf: -52, breathe: -26, cheer: -18, overhead: -30, split: -68, plank: -74, curl: -42 };
const facing = (id: MoveId) => (FACING[id] ?? -60) * DEG;

export class AthleteEngine {
  /** Frame times, for checks. */ readonly stats = { frames: 0, slow: 0, worst: 0 };
  private readonly canvas = document.createElement('canvas'); private readonly renderer: AthleteRenderer; private readonly body: Body;
  private readonly moves = new Map<MoveId, Ready>(); private hosts: Host[] = []; private row = new Float32Array(0);
  private raf = 0; private last = 0; private seen = true; private slow = 0; private dirty = true;
  private t = 0; private round = 0; private now: MoveId | null = null; private yaw = 0; private spin = 0; private goal: number | null = null; private arrive = 0;
  private finger: { id: number; x: number } | null = null;

  constructor(figure: Figure) {
    this.body = createBody(anatomy as unknown as AnatomyHeader); this.renderer = new AthleteRenderer(this.canvas, figure, this.body);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.onRestored = () => this.wake();
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' }); this.canvas.setAttribute('aria-hidden', 'true');
    new IntersectionObserver(e => { this.seen = e[e.length - 1].isIntersecting; if (this.seen) this.wake(); }).observe(this.canvas);
    new ResizeObserver(() => this.wake()).observe(this.canvas); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
    this.gestures();
  }
  private get host(): Host | undefined { return this.hosts[this.hosts.length - 1]; }
  private movement(id: MoveId): Ready {
    const hit = this.moves.get(id); if (hit) return hit;
    const made = createMovement(this.body, id), { track } = made; let a = 9, b = -9;
    for (let s = 0; s < track.samples; s += 4) for (let n = 0; n < track.bones; n += 1) { const z = track.data[s * track.row + n * STRIDE + 6]; a = Math.min(a, z); b = Math.max(b, z); }
    const ready = { ...made, middle: (a + b) / 2, wide: b - a + 0.34 }; this.moves.set(id, ready); return ready;
  }
  /** Works a movement out ahead of time, so changing to it is instant. */
  prepare(id: MoveId): void { this.movement(id); }

  attach(host: Host): void { this.hosts.push(host); this.settle(true); }
  detach(host: Host): void { const top = this.host === host; this.hosts = this.hosts.filter(h => h !== host); if (top) { this.canvas.remove(); this.settle(true); } }
  update(host: Host, options: StageProps): void { const was = host.options; host.options = options; if (host === this.host) { if (was.playing !== options.playing && options.playing && this.round >= (options.rounds || Infinity)) { this.round = 0; this.t = 0; } this.settle(false); } }
  turn(host: Host): void { if (host !== this.host) return; this.goal = (this.goal ?? this.yaw) + Math.PI / 2; this.spin = 0; this.wake(); }

  private settle(arrived: boolean): void {
    const h = this.host; if (!h) return; const o = h.options;
    if (this.canvas.parentElement !== h.el) h.el.append(this.canvas);
    this.canvas.style.touchAction = o.turnable ? 'pan-y' : 'auto'; this.canvas.style.cursor = o.turnable ? 'grab' : ''; this.canvas.style.pointerEvents = o.turnable ? 'auto' : 'none';
    if (arrived || o.move !== this.now) {
      const home = o.facing === undefined ? facing(o.move) : o.facing * DEG;
      // A new movement turns the last part of the way round, which also shows that it can be turned. The first one takes
      // over from a picture taken from the same side, so it starts exactly there.
      this.now = o.move; this.t = o.calm ? HELD : 0; this.round = 0; this.spin = 0; this.goal = null; this.yaw = home; this.arrive = arrived || o.calm || !o.turnable ? 0 : ARRIVE;
    }
    this.wake();
  }
  private wake(): void { this.dirty = true; if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || !this.seen || document.hidden || !this.renderer.ready) return;
    const o = h.options, dt = Math.min(100, this.last ? now - this.last : 16), m = this.movement(o.move); this.last = now; let more = false;
    if (o.playing) {
      const next = this.t + dt / 1000 / m.track.seconds; this.round += Math.floor(next); this.t = next % 1; more = true;
      if (o.rounds && this.round >= o.rounds) { this.t = 0; more = false; h.options = { ...o, playing: false }; o.onDone?.(); }
    }
    if (this.arrive > 0.002) { this.arrive *= Math.exp(-dt / 210); more = true; } else this.arrive = 0;
    if (!this.finger && Math.abs(this.spin) > 0.0006 && !o.calm) { this.yaw += this.spin * dt / 16; this.spin *= Math.exp(-dt / 260); more = true; }
    if (this.goal !== null) { const d = this.goal - this.yaw; this.yaw += o.calm ? d : d * (1 - Math.exp(-dt / 110)); if (Math.abs(d) < 0.003) this.goal = null; more = true; }
    if (more || this.dirty) {
      this.dirty = false; this.paint(h, m);
      // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
      this.stats.frames += 1; this.stats.worst = Math.max(this.stats.worst, dt); if (dt > 24) { this.slow += 1; this.stats.slow += 1; } else this.slow = Math.max(0, this.slow - 0.25);
      if (this.slow > 14 && this.renderer.scale > 1) { this.renderer.scale = Math.max(1, this.renderer.scale - 0.25); this.slow = 0; }
    }
    if (h.onLive) { h.onLive(); h.onLive = undefined; }
    if (more || this.dirty) this.raf = requestAnimationFrame(this.tick);
  };
  private paint(h: Host, m: Ready): void {
    const o = h.options, H = this.canvas.clientHeight, W = this.canvas.clientWidth; if (W < 2 || H < 2) return;
    if (this.row.length !== m.track.row) this.row = new Float32Array(m.track.row);
    sampleTrack(m.track, this.t, this.row);
    this.renderer.render(this.row, o.empty && m.track.bells ? { ...m, track: { ...m.track, bells: 0 } } : m, outfitFor(o.person ?? personFor(o.move)), { yaw: this.yaw - this.arrive, pitch: PITCH, floor: H - o.lift, metre: Math.min(o.metre * (o.move === 'overhead' ? 0.82 : 1), W * 0.97 / m.wide), middle: m.middle });
  }

  /** One finger turns the figure sideways; up and down still scrolls the page. */
  private gestures(): void {
    const el = this.canvas, done = (e: PointerEvent) => { if (this.finger?.id === e.pointerId) { this.finger = null; this.wake(); } };
    el.addEventListener('pointerdown', e => { if (!this.host?.options.turnable || this.finger) return; el.setPointerCapture(e.pointerId); this.finger = { id: e.pointerId, x: e.clientX }; this.spin = 0; this.goal = null; this.yaw -= this.arrive; this.arrive = 0; });
    el.addEventListener('pointermove', e => {
      const f = this.finger; if (!f || f.id !== e.pointerId) return; const dx = e.clientX - f.x; f.x = e.clientX; if (!dx) return;
      this.yaw -= dx * TURN_PER_PIXEL; this.spin = -dx * TURN_PER_PIXEL; this.host?.options.onTurn?.(); this.wake();
    });
    el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
  }
}

let made: Promise<AthleteEngine> | null = null, loaded = false;
/** True once the figure has loaded: the next stage draws it at once, so no flat athlete needs to stand in first. */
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
