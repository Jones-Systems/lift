// The one live 3D person of the app. It has a single canvas that moves to whichever stage is on top, so a phone never holds
// two copies of the figure, and its clock stops whenever nobody can see it. Web only: imported by Person.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader, type Body } from '../../../shared/figure3d/body';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { readFigure, type Figure, type FigureHeader } from './asset';
import { PERSON_FILES } from './exercises';
import { LOOK } from './looks';
import { MOVE_IDS, MOVE_VIEWS, type PersonMove } from './moves';
import { FormRenderer, type View } from './renderer';
import { buildSurface, type Surface } from './surface';
import { stage as G } from './tokens';

export type StageOptions = {
  move: PersonMove;
  /** `play` repeats the movement; `rest` finishes the rep, puts the weights away, stands and breathes; `still` holds the telling moment. */ mode: 'play' | 'rest' | 'still';
  /** Holds the pose exactly where it is. */ paused: boolean;
  /** Parts of the stage that words or a panel cover, in points. The person is framed between them. */ top: number; bottom: number;
  calm: boolean;
};
type Camera = { yaw: number; pitch: number; zoom: number; spin: number };
export type Host = {
  el: HTMLElement; options: StageOptions; camera: Camera | null; goal: number | null;
  /** Whether the live body is in this stage now. The stage shows its still picture whenever it is not, so there is never a second person. */ shown: boolean; onShow: (live: boolean) => void;
  /** The movement and moment it was at when another stage took the body. */ left: { id: string; t: number } | null;
};

/** Reps at an easy pace to follow. */
const SPEED = 0.7;
const BREATH_MS = 7000, BREATH = 0.011;
/** A resting body moves slowly, so half the pictures are enough. */
const REST_FRAME_MS = 30;
const TURN_PER_PIXEL = 0.011, TILT_PER_PIXEL = 0.004, KEY_TURN = Math.PI / 8;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const idle = (work: () => void) => { if ('requestIdleCallback' in window) window.requestIdleCallback(work, { timeout: 3000 }); else globalThis.setTimeout(work, 400); };

async function download(url: string): Promise<Figure> {
  const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
  return readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer());
}

export class PersonEngine {
  readonly player: MotionPlayer; readonly renderer: FormRenderer;
  /** Frame times, for checks. */ readonly stats = { frames: 0, worst: 0, slow: 0 };
  private readonly layer: HTMLDivElement; private readonly canvas: HTMLCanvasElement;
  private hosts: Host[] = []; private raf = 0; private seen = true; private dirty = true; private last = 0; private drawn = 0; private slow = 0; private air = 0; private resting = false;
  private readonly touch = new Map<number, [number, number]>(); private readonly watch: IntersectionObserver; private readonly resize: ResizeObserver;

  constructor(figure: Figure, body: Body, surface: Surface) {
    this.layer = document.createElement('div'); this.canvas = document.createElement('canvas'); Object.assign(this.layer.style, G.layerCss); Object.assign(this.canvas.style, G.canvasCss); this.layer.append(this.canvas);
    this.renderer = new FormRenderer(this.canvas, figure, body, LOOK, surface); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.player = new MotionPlayer(body, { cache: MOVE_IDS.length + 1, changeMs: G.changeMs }); this.player.setSpeed(SPEED);
    this.renderer.onRestored = () => this.wake();
    this.watch = new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; if (this.seen) this.wake(); else this.player.suspend(); }); this.watch.observe(this.canvas);
    this.resize = new ResizeObserver(() => this.wake()); this.resize.observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    this.gestures();
    // The other movements are worked out one by one while nothing else happens, so changing to them is instant.
    const files = [PERSON_FILES.standing, ...MOVE_IDS.map((id) => PERSON_FILES[id])], next = () => { const file = files.shift(); if (file) { this.player.preload(file); idle(next); } }; idle(next);
  }
  private get host(): Host | undefined { return this.hosts[this.hosts.length - 1]; }

  attach(host: Host): void { this.release(); this.hosts.push(host); this.settle(); }
  detach(host: Host): void { const top = this.host === host; this.hosts = this.hosts.filter((h) => h !== host); if (top) { this.layer.remove(); this.settle(); } }
  /** Takes the body out of the stage that has it. That stage goes back to its still picture. */
  private release(): void {
    const h = this.host; if (!h) return; const { track, t } = this.player.frame; h.left = track ? { id: track.id, t } : null;
    if (h.shown) { this.ghost(h); h.shown = false; h.onShow(false); }
  }
  /** A held pose has no motion to hide a change behind, so the old picture fades out over the new one. */
  private ghost(h: Host): void {
    if (!this.canvas.width || !this.player.frame.track) return; this.paint(h);
    const c = document.createElement('canvas'); c.width = this.canvas.width; c.height = this.canvas.height; Object.assign(c.style, G.canvasCss, G.ghostCss); c.getContext('2d')?.drawImage(this.canvas, 0, 0); h.el.append(c);
    requestAnimationFrame(() => { c.style.opacity = '0'; }); window.setTimeout(() => c.remove(), G.changeMs);
  }
  /** Moves the body into the stage on top and draws it there at once, so the pose of the stage it came from never shows here. */
  private settle(): void { const h = this.host; if (!h) return; h.el.append(this.layer); this.apply(h, true); if (this.renderer.ready) this.paint(h); }
  update(host: Host, options: StageOptions): void { host.options = options; if (host === this.host) this.apply(host, false); }

  private apply(h: Host, arrived: boolean): void {
    const o = h.options, { player } = this, { telling } = MOVE_VIEWS[o.move], held = o.mode === 'still' || (o.calm && o.mode === 'play'), was = player.frame.track;
    if (held && !arrived && was && was.id !== o.move) this.ghost(h);
    if (o.mode === 'rest') {
      // The rep that is under way is finished first; `tick` then changes to the standing body.
      this.resting = arrived || !player.frame.track || player.frame.track.id !== o.move || player.chosen !== player.frame.track || !player.playing || o.calm;
      if (this.resting) player.load(PERSON_FILES.standing);
    } else { this.resting = false; player.load(PERSON_FILES[o.move]); }
    if (arrived) { const on = player.chosen?.id; if (h.left?.id !== on) h.camera = null; player.seek(h.left && h.left.id === on ? h.left.t : 0); }
    if (o.paused) player.pause(); else if (held) { player.pause(); player.seek(telling); if (!arrived && player.frame.track !== was) player.frame.opacity = 0; } else if (o.calm) player.pause(); else player.play();
    this.wake();
  }
  /** Turns the body an eighth of a circle or so, for the arrow keys. */
  turn(host: Host, way: 1 | -1): void { host.goal = (host.goal ?? host.camera?.yaw ?? 0) + way * KEY_TURN; if (host === this.host) this.wake(); }
  private home(): Camera { const id = this.player.frame.track?.id as PersonMove | 'standing' | undefined, [yaw, pitch, zoom] = (MOVE_VIEWS[id ?? 'standing'] ?? MOVE_VIEWS.standing).view; return { yaw, pitch, zoom, spin: 0 }; }

  private wake(): void { this.dirty = true; if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || !this.seen || document.hidden || !this.renderer.ready) return;
    const o = h.options, { player } = this, still = player.frame.track?.id === 'standing' && player.frame.opacity === 1 && !this.dirty && h.goal === null && !this.touch.size;
    if (still && now - this.drawn < REST_FRAME_MS) { this.raf = requestAnimationFrame(this.tick); return; }
    const dt = Math.min(100, this.last ? now - this.last : 16), before = player.frame.t, track = player.frame.track; this.last = now; this.drawn = now;
    let more = player.advance(now);
    if (o.mode === 'rest' && !this.resting && !o.paused && player.frame.track === track && player.frame.t < before) { this.resting = true; player.load(PERSON_FILES.standing); more = true; }
    if (!h.camera || player.frame.track !== track) { h.camera = this.home(); h.goal = null; }
    const c = h.camera;
    if (!this.touch.size && Math.abs(c.spin) > 0.0006 && !o.calm) { c.yaw += c.spin; c.spin *= Math.exp(-dt / 260); more = true; }
    if (h.goal !== null) { const k = o.calm ? 1 : 1 - Math.exp(-dt / 110), d = h.goal - c.yaw; c.yaw += d * k; if (Math.abs(d) < 0.003) h.goal = null; more = true; }
    // Someone who rests still breathes: three and a half seconds in, the same out.
    const breathing = o.mode === 'rest' && this.resting && !o.calm && !o.paused, lift = breathing ? 0.5 - 0.5 * Math.cos(2 * Math.PI * (now % BREATH_MS) / BREATH_MS) : 0;
    if (!o.paused) { this.air += (lift - this.air) * Math.min(1, dt / 220); if (breathing || this.air > 0.002) more = true; this.renderer.breath = this.air > 0.002 ? this.air * BREATH : 0; }
    if (more || this.dirty) {
      this.dirty = false; this.paint(h);
      // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
      this.stats.frames += 1; this.stats.worst = Math.max(this.stats.worst, dt); if (dt > (still ? 60 : 24)) { this.slow += 1; this.stats.slow += 1; } else this.slow = Math.max(0, this.slow - 0.25);
      if (this.slow > 14 && this.renderer.scale > 1) { this.renderer.scale = Math.max(1, this.renderer.scale - 0.25); this.slow = 0; }
    }
    if (!h.shown) { h.shown = true; h.onShow(true); }
    // A body that stands still costs nothing: the clock runs again when something changes.
    if (more || this.dirty || player.playing || player.frame.opacity < 1) this.raf = requestAnimationFrame(this.tick); else player.suspend();
  };

  private paint(h: Host): void {
    const { renderer: r, player } = this, f = player.frame, o = h.options, W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (!f.track || W < 2 || H < 2) return;
    const c = h.camera ?? this.home(), room = Math.max(G.minRoom, H - o.top - o.bottom), middle = o.top + room / 2;
    r.follow(f); this.canvas.style.opacity = String(f.opacity);
    const base: View = { x: 0, y: 0, w: W, h: room, yaw: c.yaw, pitch: c.pitch, zoom: c.zoom };
    r.render(f, [{ ...base, h: H, distance: r.fit(base) * H / room, rise: 0.5 - middle / H }]);
  }

  /** A finger turns the body sideways and still scrolls the page up and down. */
  private gestures(): void {
    const el = this.canvas, done = (e: PointerEvent) => { this.touch.delete(e.pointerId); };
    el.addEventListener('pointerdown', (e) => { const h = this.host, c = h?.camera; if (!c) return; el.setPointerCapture(e.pointerId); this.touch.set(e.pointerId, [e.clientX, e.clientY]); c.spin = 0; h.goal = null; });
    el.addEventListener('pointermove', (e) => {
      const p = this.touch.get(e.pointerId), c = this.host?.camera; if (!p || !c || this.touch.size !== 1) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; this.touch.set(e.pointerId, [e.clientX, e.clientY]);
      c.yaw -= dx * TURN_PER_PIXEL; c.spin = -dx * TURN_PER_PIXEL; c.pitch = clamp(c.pitch + dy * TILT_PER_PIXEL, 0.02, 0.7); this.wake();
    });
    el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
  }
}

let made: Promise<PersonEngine> | null = null;
/** The shared body, made on first use. A failure is not kept, so the next stage may try again. */
export function personEngine(url: string): Promise<PersonEngine> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const figure = await download(url), body = createBody(anatomy as unknown as AnatomyHeader), engine = new PersonEngine(figure, body, await buildSurface(figure, body.names)); (window as unknown as { formPerson?: PersonEngine }).formPerson = engine; return engine;
  })();
  made.catch(() => { made = null; });
  return made;
}
