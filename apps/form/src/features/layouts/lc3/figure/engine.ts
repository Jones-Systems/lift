// Copied from variants/d/body/engine.ts for the same reason as renderer.ts. It differs only in its imports and movements.
// The one live 3D body of the app. It has a single canvas that moves to whichever stage is on top, so a phone never holds
// two copies of the figure, and its clock stops whenever nobody can see it. Web only: imported by Stage.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { exerciseOf, MOVE_LIST, moveInfo, type MoveId } from './moves';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { muscleName } from '../../../../variants/d/moves';
import { stage as G, sunset } from '../../../../variants/d/tokens';
import { readFigure, type Figure, type FigureHeader } from '../../../../variants/d/body/asset';
import { lookOf, showOf, type Look, type WorldId } from './looks';
import { FormRenderer, type View } from './renderer';
import { FRIENDLY } from '../../../../variants/d/body/surface';
import { Tags } from '../../../../variants/d/body/tags';
import { levelsOf, readAt, TIMINGS, type Levels } from '../../../../variants/d/body/timing';

export type StageOptions = {
  move: MoveId; world: WorldId;
  /** `play` repeats the movement; `rest` finishes the rep, stands and breathes; `still` holds `at`, or where it is when `at` is null. */ mode: 'play' | 'rest' | 'still';
  at: number | null; speed: number; show: string | null; /** Names and muscle colours. Off for a figure that only keeps you company. */ marks: boolean;
  /** Parts of the stage that words or a panel cover, in points. The figure is framed between them. */ top: number; bottom: number;
  /** How much of a rest is left, 1 to 0: the disc turns into a sun and sets. Null outside a rest. */ sun: number | null;
  /** Hills, trees and a sun behind the figure. A rest always has them. */ scene: boolean; calm: boolean;
};
type Camera = { yaw: number; pitch: number; zoom: number; spin: number };
export type Host = { el: HTMLElement; options: StageOptions; camera: Camera | null; goal: Camera['yaw'] | null; picture: HTMLCanvasElement | null; onLive?: () => void; onPhase?: (phase: string) => void; /** The first time a finger turns the body. */ onTurn?: () => void };

/** Lifts done lying down or on the hands, where the space for names is above. */
const LOW = ['push-up', 'bench-press'];
const BREATH_MS = 8000, BREATH = 0.013;
const TURN_PER_PIXEL = 0.011, TILT_PER_PIXEL = 0.007, MAX_ZOOM = 2.2;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const hex = (a: string, b: string, k: number) => `#${[1, 3, 5].map((i) => { const x = parseInt(a.slice(i, i + 2), 16), y = parseInt(b.slice(i, i + 2), 16); return Math.round(x + (y - x) * k).toString(16).padStart(2, '0'); }).join('')}`;
/** The colours round the figure part way from one world to the next. */
function between(a: Look, b: Look, k: number): Look {
  return { ...b, sky: [hex(a.sky[0], b.sky[0], k), hex(a.sky[1], b.sky[1], k)], disc: hex(a.disc, b.disc, k), mat: hex(a.mat, b.mat, k), matEdge: hex(a.matEdge, b.matEdge, k) };
}

async function download(url: string): Promise<Figure> {
  const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
  return readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer());
}

export class BodyEngine {
  readonly player: MotionPlayer; readonly renderer: FormRenderer;
  /** Frame times, for checks. */ readonly stats = { frames: 0, worst: 0, slow: 0 };
  private readonly layer: HTMLDivElement; private readonly canvas: HTMLCanvasElement; private readonly tags: Tags; private readonly figure: Figure;
  private hosts: Host[] = []; private raf = 0; private seen = true; private dirty = true; private last = 0; private slow = 0; private readonly sharpest: number;
  private levels: Levels | null = null; private slots: [number, number][] = []; private timed: unknown = null; private from: Look; private to: Look; private blend = 1; private world: WorldId = 'mist'; private sun = 0; private sunAt = 1; private land = 0; private phase = ''; private air = 0; private fresh = true;
  private readonly touch = new Map<number, [number, number]>(); private pinch = 0; private readonly watch: IntersectionObserver; private readonly resize: ResizeObserver;

  constructor(figure: Figure) {
    const body = createBody(anatomy as unknown as AnatomyHeader); this.figure = figure;
    this.layer = document.createElement('div'); this.canvas = document.createElement('canvas'); Object.assign(this.layer.style, G.layerCss); Object.assign(this.canvas.style, G.canvasCss); this.layer.append(this.canvas);
    this.from = this.to = lookOf(this.world); this.renderer = new FormRenderer(this.canvas, figure, body, this.to, FRIENDLY);
    this.sharpest = Math.min(2, window.devicePixelRatio || 1); this.renderer.scale = this.sharpest;
    this.player = new MotionPlayer(body, { cache: MOVE_LIST.length }); this.tags = new Tags(this.renderer as unknown as ConstructorParameters<typeof Tags>[0], figure); this.layer.append(this.tags.layer);
    this.renderer.onRestored = () => { this.timed = null; this.wake(); };
    this.watch = new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; if (this.seen) this.wake(); else this.player.suspend(); }); this.watch.observe(this.canvas);
    this.resize = new ResizeObserver(() => this.wake()); this.resize.observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    this.gestures();
  }
  private get host(): Host | undefined { return this.hosts[this.hosts.length - 1]; }

  attach(host: Host): void { this.keepPicture(); this.hosts.push(host); this.settle(); }
  detach(host: Host): void { const top = this.host === host; this.hosts = this.hosts.filter((h) => h !== host); if (top) { this.layer.remove(); this.settle(); } }
  /** Leaves a picture where the live body was, since only one stage can have it. */
  private keepPicture(): void {
    const h = this.host; if (!h || !this.canvas.width) return; this.paint(h);
    const c = document.createElement('canvas'); c.width = this.canvas.width; c.height = this.canvas.height; Object.assign(c.style, G.canvasCss); c.getContext('2d')?.drawImage(this.canvas, 0, 0); h.picture?.remove(); h.picture = c; h.el.append(c);
  }
  private settle(): void { const h = this.host; if (!h) return; this.phase = ''; this.fresh = true; h.el.append(this.layer); this.apply(h, true); }
  update(host: Host, options: StageOptions): void { host.options = options; if (host === this.host) this.apply(host, false); }

  private apply(h: Host, arrived: boolean): void {
    const o = h.options; this.player.load(exerciseOf(o.move)); this.player.setSpeed(o.speed);
    if (o.world !== this.world) { this.from = this.blend < 1 ? between(this.from, this.to, this.blend) : this.to; this.to = lookOf(o.world); this.blend = arrived || o.calm ? 1 : 0; this.world = o.world; }
    if (o.mode === 'play') this.player.play(); else if (o.mode === 'still') { this.player.pause(); if (o.at !== null) this.player.seek(o.at); }
    this.renderer.show = showOf(o.show); this.timed = null; this.wake();
    // The next movement is worked out while nothing else happens, so changing to it is instant.
    const i = MOVE_LIST.findIndex((m) => m.id === o.move); window.setTimeout(() => this.player.preload(exerciseOf(MOVE_LIST[(i + 1) % MOVE_LIST.length].id)), 500);
  }
  /** Turns the body a quarter further round, for anyone who cannot drag it. */
  turn(host: Host): void { host.goal = (host.goal ?? host.camera?.yaw ?? 0) + Math.PI / 2; this.wake(); }
  private home(h: Host): Camera { const [yaw, pitch, zoom] = moveInfo(this.player.frame.track?.id as MoveId ?? h.options.move).view; return { yaw, pitch, zoom, spin: 0 }; }

  private wake(): void { this.dirty = true; if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || !this.seen || document.hidden || !this.renderer.ready) return;
    const o = h.options, dt = Math.min(100, this.last ? now - this.last : 16), before = this.player.frame.t, track = this.player.frame.track; this.last = now;
    let more = this.player.advance(now);
    if (o.mode === 'rest' && this.player.playing && this.player.frame.track === track && this.player.frame.t < before) { this.player.pause(); this.player.seek(0); more = true; }
    if (!h.camera || this.player.frame.track !== track) { h.camera = this.home(h); h.goal = null; }
    const c = h.camera;
    if (!this.touch.size && Math.abs(c.spin) > 0.0006 && !o.calm) { c.yaw += c.spin; c.spin *= Math.exp(-dt / 260); more = true; }
    if (h.goal !== null) { const k = o.calm ? 1 : 1 - Math.exp(-dt / 110), d = Math.atan2(Math.sin(h.goal - c.yaw), Math.cos(h.goal - c.yaw)); c.yaw += d * k; if (Math.abs(d) < 0.003) h.goal = null; more = true; }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / G.worldMs); more = true; }
    const sun = o.sun === null ? 0 : 1; if (this.sun !== sun) { this.sun = o.calm ? sun : clamp(this.sun + Math.sign(sun - this.sun) * dt / G.worldMs, 0, 1); more = true; }
    const land = o.scene || sun ? 1 : 0; if (this.land !== land) { this.land = o.calm || this.fresh ? land : clamp(this.land + Math.sign(land - this.land) * dt / G.worldMs, 0, 1); more = true; } this.fresh = false;
    if (o.sun !== null && Math.abs(this.sunAt - o.sun) > 0.001) { this.sunAt += (o.sun - this.sunAt) * (o.calm ? 1 : 0.06); more = true; }
    // Someone who rests still breathes: four seconds in, four seconds out, and the sun behind them goes along.
    const breathing = o.mode === 'rest' && !o.calm && !this.player.playing, x = (now % BREATH_MS) / BREATH_MS, lift = breathing ? 0.5 - 0.5 * Math.cos(2 * Math.PI * x) : 0;
    this.air += (lift - this.air) * Math.min(1, dt / 220); if (breathing || this.air > 0.002) more = true; this.renderer.breath = this.air > 0.002 ? this.air * BREATH : 0;
    if (more || this.dirty) {
      this.dirty = false; if (this.paint(h)) more = true;
      // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
      this.stats.frames += 1; this.stats.worst = Math.max(this.stats.worst, dt); if (dt > 24) { this.slow += 1; this.stats.slow += 1; } else this.slow = Math.max(0, this.slow - 0.25);
      if (this.slow > 14 && this.renderer.scale > 1) { this.renderer.scale = Math.max(1, this.renderer.scale - 0.25); this.slow = 0; }
    }
    if (h.picture) { h.picture.remove(); h.picture = null; }
    if (h.onLive) { h.onLive(); h.onLive = undefined; }
    const phase = breathing ? (x < 0.5 ? 'in' : 'out') : this.player.frame.phase; if (phase !== this.phase) { this.phase = phase; h.onPhase?.(phase); }
    // A body that stands still costs nothing: the clock runs again when something changes.
    if (more || this.dirty || this.player.playing || this.player.frame.opacity < 1) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };

  private paint(h: Host): boolean {
    const { renderer: r, player } = this, f = player.frame, o = h.options, W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (!f.track || W < 2 || H < 2) return false;
    const look = this.blend < 1 ? between(this.from, this.to, this.blend) : this.to, c = h.camera ?? this.home(h), room = Math.max(80, H - o.top - o.bottom), middle = o.top + room / 2;
    const k = this.sun * this.sun * (3 - 2 * this.sun), size = Math.min(G.disc, room / W * G.discTall);
    // In a landscape the disc is the sun, up to one side. A rest makes it set behind the hills.
    const land = this.land * this.land * (3 - 2 * this.land), aside = Math.max(k, land);
    r.look = aside ? { ...look, disc: hex(look.disc, sunset, aside) } : look; r.scene = land; r.ground = (middle + room * G.ground) / W;
    r.disc = [0.5 + aside * G.sunX, (middle - room * 0.04) / W + (land * G.sunTop + k * (1 - this.sunAt) * G.sunFall) * room / W, size * (1 - aside * G.sunShrink) * (1 + this.air * G.breath)];
    r.follow(f);
    if (f.track !== this.timed) {
      this.timed = f.track; const e = f.track.exercise, timing = TIMINGS[e.id]; this.levels = o.marks && timing ? levelsOf(e, timing) : null; r.level.fill(o.marks ? 1 : -1);
      this.slots = this.levels ? this.figure.labels.flatMap((l, i) => { const m = this.levels!.muscles, own = m.indexOf(l.group), at = own < 0 && l.over ? m.indexOf(l.over) : own; return at < 0 ? [] : [[i, at] as [number, number]]; }) : [];
      const info = moveInfo(f.track.id as MoveId); this.tags.set(o.marks && r.show.tags ? { main: info.main, help: info.help } : { main: [], help: [] }, muscleName, { main: this.to.main[2], help: this.to.help[2] });
    }
    // Resting muscles are not working, whatever moment of the movement the body stands in.
    const L = this.levels, resting = o.mode === 'rest', side = TIMINGS[f.track.id]?.side, now = (row: number) => resting && !player.playing ? 0.2 : r.show.flat ? 1 : readAt(L!.level[row], f.t);
    if (L) for (const [i, row] of this.slots) r.level[i] = side && this.figure.labels[i].side !== side ? -1 : now(row);
    const base: View = { x: 0, y: 0, w: W, h: room, yaw: c.yaw, pitch: c.pitch, zoom: c.zoom }, view: View = { ...base, h: H, distance: r.fit(base) * H / room, rise: 0.5 - middle / H };
    r.render(f, [view]);
    return this.tags.draw(view, { top: o.top + G.tagTop, bottom: H - o.bottom - G.tagBottom, buttons: H - G.tagButtons, above: LOW.includes(f.track.id) }, (g) => { const row = L?.muscles.indexOf(g) ?? -1; return row < 0 ? 0 : now(row); }, resting ? 0 : f.opacity);
  }

  /** One finger turns the body sideways and still scrolls the page up and down; two fingers come closer. */
  private gestures(): void {
    const el = this.canvas, done = (e: PointerEvent) => { this.touch.delete(e.pointerId); this.pinch = 0; };
    el.addEventListener('pointerdown', (e) => { const c = this.host?.camera; if (!c) return; el.setPointerCapture(e.pointerId); this.touch.set(e.pointerId, [e.clientX, e.clientY]); this.pinch = 0; c.spin = 0; this.host!.goal = null; });
    el.addEventListener('pointermove', (e) => {
      const p = this.touch.get(e.pointerId), c = this.host?.camera; if (!p || !c) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; this.touch.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.touch.size === 1) { if (dx) { this.host!.onTurn?.(); this.host!.onTurn = undefined; } c.yaw -= dx * TURN_PER_PIXEL; c.spin = -dx * TURN_PER_PIXEL; c.pitch = clamp(c.pitch + dy * TILT_PER_PIXEL, 0.02, 1.1); } else { const [a, b] = [...this.touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (this.pinch) c.zoom = clamp(c.zoom * d / this.pinch, 0.8, MAX_ZOOM); this.pinch = d; }
      this.wake();
    });
    el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
  }
}

let made: Promise<BodyEngine> | null = null;
/** The shared body, made on first use. A failure is not kept, so the next stage may try again. */
export function bodyEngine(url: string): Promise<BodyEngine> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const engine = new BodyEngine(await download(url)); (window as unknown as { lc3Body?: BodyEngine }).lc3Body = engine; return engine;
  })();
  made.catch(() => { made = null; });
  return made;
}
