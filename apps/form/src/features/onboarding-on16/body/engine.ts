// One 3D body for every person on screen. It draws on a single hidden canvas and copies each picture to the place that
// asked for it, so a phone holds one WebGL context however many people are shown, and an old page keeps its last picture.
// The clock stops when nobody can see a person or nothing moves. Web only: imported by Person.web.tsx alone.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { STRIDE } from '../../shared/figure3d/track';
import { readFigure, type Figure, type FigureHeader } from './asset';
import type { PersonProps } from './contract';
import { loaded } from './load';
import { ADULTS, ROOMS, type AdultId } from './looks';
import { boundsOf, moveOf, placeAt, Rig, secondsOf, timeOf, writeRow, type Move } from './moves';
import { PersonRenderer, type Bounds } from './renderer';
import { narrowAnatomy } from './surface';

export type Wanted = Pick<PersonProps, 'move' | 'mode' | 'at' | 'tone' | 'easier' | 'person' | 'turnable' | 'zoom' | 'focusY' | 'shift' | 'reduceMotion' | 'load' | 'scene'>;
type Shown = { key: string; move: Move; adult: AdultId; bounds: Bounds };
/** A person on a page. */
export type Host = {
  el: HTMLElement; canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D; want: Wanted; shown: Shown | null;
  /** How far along the movement, its speed, and seconds into the repetition while it plays. */ d: number; speed: number; clock: number;
  yaw: number; spin: number; frame: { zoom: number; focus: number; shift: number } | null; /** How alive the body is: 0 holds still, 1 breathes and sways. */ life: number;
  /** Share of the picture that shows, for a change of movement. */ show: number; seen: boolean; dirty: boolean; drag: { id: number; x: number } | null; watch: IntersectionObserver; size: ResizeObserver; stop: () => void; /** Not shown to anyone yet. */ fresh: boolean;
};
const LEAVE_MS = 150, ARRIVE_MS = 260, TURN = 0.0105;
/** A critically damped glide that is home in about half a second. */
const GLIDE = 11;
const BREATH = 0.0045;

/** Moves `x` toward `to` without ever swinging past it. */
function glide(x: number, v: number, to: number, dt: number, w = GLIDE): [number, number] { const o = x - to, k = (v + w * o) * dt, e = Math.exp(-w * dt); return [to + (o + k) * e, (v - w * k) * e]; }

/** Everything that makes it another picture and not the same one further along. */
const keyOf = (w: Wanted): string => `${w.move}${w.easier ? '+' : ''}${loaded(w.move, w.load) ? '*' : ''}/${w.person ?? 'one'}/${w.scene?.seat ?? ''}/${w.scene?.support ?? ''}/${w.scene?.low ? 'low' : ''}`;

export class Studio {
  readonly renderer: PersonRenderer; /** Frame times, for checks. */ readonly stats = { frames: 0, worst: 0, slow: 0 };
  private readonly canvas = document.createElement('canvas'); private readonly rigs = new Map<AdultId, Rig>(); private readonly bounds = new Map<string, Bounds>(); private readonly row: Float32Array;
  private hosts: Host[] = []; private raf = 0; private last = 0; private slow = 0; private sharp = Math.min(2, window.devicePixelRatio || 1);

  constructor(figure: Figure) {
    this.renderer = new PersonRenderer(this.canvas, figure, createBody(anatomy as unknown as AnatomyHeader)); this.row = new Float32Array(figure.joints.length * STRIDE);
    this.renderer.onRestored = () => { this.hosts.forEach((h) => { h.dirty = true; }); this.wake(); };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
  }
  private rig(id: AdultId): Rig { let r = this.rigs.get(id); if (!r) { r = new Rig(createBody(narrowAnatomy(anatomy as unknown as AnatomyHeader, ADULTS[id].build.narrow))); this.rigs.set(id, r); } return r; }

  attach(el: HTMLElement, want: Wanted): Host {
    const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!; Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', opacity: '0' }); el.append(canvas);
    const h: Host = { el, canvas, pen, want, shown: null, d: want.at ?? 0, speed: 0, clock: 0, yaw: 0, spin: 0, frame: null, life: want.mode === 'play' && !want.reduceMotion ? 1 : 0, show: 0, seen: true, dirty: true, drag: null, fresh: true, watch: new IntersectionObserver((e) => { h.seen = e[e.length - 1].isIntersecting; if (h.seen) this.wake(); }), size: new ResizeObserver(() => { h.dirty = true; this.wake(); }), stop: () => undefined };
    h.watch.observe(el); h.size.observe(el); h.stop = this.gestures(h); this.hosts.push(h); this.touchable(h); this.wake(); return h;
  }
  detach(h: Host): void { h.watch.disconnect(); h.size.disconnect(); h.stop(); h.canvas.remove(); this.hosts = this.hosts.filter((x) => x !== h); if (!this.hosts.length && this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; this.last = 0; } }
  update(h: Host, want: Wanted): void {
    const was = h.want; h.want = want; h.dirty = true; this.touchable(h);
    if (want.mode === 'play' && was.mode !== 'play' && h.shown) h.clock = timeOf(h.shown.move, h.d);
    this.wake();
  }
  private touchable(h: Host): void { Object.assign(h.canvas.style, { touchAction: h.want.turnable ? 'pan-y' : 'auto', cursor: h.want.turnable ? 'grab' : 'auto', pointerEvents: h.want.turnable ? 'auto' : 'none' }); }

  private wake(): void { if (!this.raf && this.hosts.length) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; if (document.hidden || !this.renderer.ready) return;
    const gap = this.last ? now - this.last : 16, dt = Math.min(0.1, gap / 1000); this.last = now; let more = false, drawn = false;
    for (const h of this.hosts) if (h.seen) { if (this.step(h, dt, now)) { h.dirty = true; more = true; } if (h.dirty) { h.dirty = false; this.paint(h, now); drawn = true; } }
    if (drawn) {
      // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
      this.stats.frames += 1; this.stats.worst = Math.max(this.stats.worst, gap); if (gap > 24) { this.slow += 1; this.stats.slow += 1; } else this.slow = Math.max(0, this.slow - 0.25);
      if (this.slow > 20 && this.sharp > 1.25) { this.sharp = Math.max(1.25, this.sharp - 0.25); this.slow = 0; }
    }
    if (more) this.raf = requestAnimationFrame(this.tick); else this.last = 0;
  };

  /** What this person should be: the movement, its version and the adult. */
  private choose(w: Wanted): Shown {
    const adult = w.person ?? 'one', key = keyOf(w), move = moveOf(w.move, !!w.easier, loaded(w.move, w.load), w.scene); let bounds = this.bounds.get(key);
    if (!bounds) { bounds = boundsOf(this.rig(adult), move); this.bounds.set(key, bounds); } return { key, move, adult, bounds };
  }
  /** Moves one person on. Returns whether there is more to come. */
  private step(h: Host, dt: number, now: number): boolean {
    const w = h.want, calm = !!w.reduceMotion, key = keyOf(w); let more = false;
    if (h.shown?.key !== key) {
      // Two movements are never blended: the first leaves, the next arrives already in place.
      if (h.shown && !calm && h.show > 0) { h.show = Math.max(0, h.show - dt * 1000 / LEAVE_MS); if (h.show > 0) return true; }
      const was = h.shown?.key.split(/[+*/]/)[0], from = h.shown?.move.view.yaw; h.shown = this.choose(w); if (was === w.move && from !== h.shown.move.view.yaw) { h.yaw = h.shown.move.view.yaw; h.spin = 0; } if (was !== w.move) { h.yaw = h.shown.move.view.yaw; h.spin = 0; h.d = w.mode === 'still' ? w.at ?? 0 : 0; h.speed = 0; h.clock = 0; } more = true;
    }
    if (h.show < 1) { h.show = calm ? 1 : Math.min(1, h.show + dt * 1000 / (h.fresh ? 460 : ARRIVE_MS)); if (h.show < 1) more = true; else h.fresh = false; h.dirty = true; }
    const { move } = h.shown!;
    if (w.mode === 'play' && !calm) { h.clock = (h.clock + dt) % secondsOf(move); h.d = placeAt(move, h.clock); h.speed = 0; more = true; }
    else { const to = w.at ?? (calm && w.mode === 'play' ? move.seated ? 0 : 1 : h.d); if (Math.abs(to - h.d) > 5e-4 || Math.abs(h.speed) > 5e-3) { [h.d, h.speed] = calm ? [to, 0] : glide(h.d, h.speed, to, dt); more = true; } else if (h.d !== to) { h.d = to; h.speed = 0; h.dirty = true; } }
    const alive = w.mode === 'play' && !calm ? 1 : 0; if (h.life !== alive) { h.life = Math.abs(alive - h.life) < 0.01 ? alive : h.life + (alive - h.life) * Math.min(1, dt * 3.5); more = true; }
    if (!h.drag && Math.abs(h.spin) > 0.01) { h.yaw += h.spin * dt; h.spin *= Math.exp(-dt / 0.24); more = true; }
    const b = h.shown!.bounds, goal = { zoom: w.zoom ?? 1, focus: w.focusY ?? (b.y0 + b.y1) / 2, shift: w.shift ?? 0 };
    if (!h.frame || calm) h.frame = goal; else { const f = h.frame, k = 1 - Math.exp(-dt * 7); let far = 0; for (const n of ['zoom', 'focus', 'shift'] as const) { far = Math.max(far, Math.abs(goal[n] - f[n])); f[n] += (goal[n] - f[n]) * k; } if (far > 4e-4) more = true; else h.frame = goal; }
    void now; return more;
  }
  private paint(h: Host, now: number): void {
    const { move, adult, bounds } = h.shown!, W = Math.round(h.el.clientWidth * this.sharp), H = Math.round(h.el.clientHeight * this.sharp); if (W < 2 || H < 2 || !h.frame) return;
    const t = now / 1000, s = h.life * move.sway, rig = this.rig(adult), standing = move.seated ? Math.max(0, h.d * 2 - 1) : 1;
    const { bones, bells } = move.pose(rig, h.d, { x: s * standing * (0.0026 * Math.sin(t * 1.13) + 0.0016 * Math.sin(t * 2.37 + 1)), z: s * standing * (0.0024 * Math.sin(t * 0.87 + 2) + 0.0013 * Math.sin(t * 1.9)) }); writeRow(rig.body, bones, this.row);
    this.renderer.render({ row: this.row, bells, furniture: move.furniture, seated: !!move.seated, bounds, adult: ADULTS[adult], room: ROOMS[h.want.tone], breath: h.life * BREATH * (0.5 - 0.5 * Math.cos(t * 2 * Math.PI / 4.4)) }, { w: W, h: H, yaw: h.yaw, pitch: move.view.pitch, zoom: h.frame.zoom, focusY: h.frame.focus, shift: h.frame.shift });
    if (h.canvas.width !== W || h.canvas.height !== H) { h.canvas.width = W; h.canvas.height = H; } else h.pen.clearRect(0, 0, W, H);
    h.pen.drawImage(this.canvas, 0, this.canvas.height - H, W, H, 0, 0, W, H); const x = h.show; h.canvas.style.opacity = String(x * x * (3 - 2 * x));
  }

  /** A finger that moves sideways turns the person; one that moves up or down scrolls the page as usual. */
  private gestures(h: Host): () => void {
    const el = h.canvas; let at = 0;
    const press = (e: PointerEvent) => { if (!h.want.turnable || h.drag) return; h.drag = { id: e.pointerId, x: e.clientX }; h.spin = 0; at = e.timeStamp; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; };
    const move = (e: PointerEvent) => { if (h.drag?.id !== e.pointerId) return; const dx = e.clientX - h.drag.x, dt = Math.max(1, e.timeStamp - at) / 1000; h.drag.x = e.clientX; at = e.timeStamp; h.yaw -= dx * TURN; h.spin = 0.6 * h.spin + 0.4 * Math.min(8, Math.max(-8, -dx * TURN / dt)); h.dirty = true; this.wake(); };
    const done = (e: PointerEvent) => { if (h.drag?.id !== e.pointerId) return; h.drag = null; if (h.want.reduceMotion || e.timeStamp - at > 90) h.spin = 0; el.style.cursor = 'grab'; this.wake(); };
    el.addEventListener('pointerdown', press); el.addEventListener('pointermove', move); el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
    return () => { el.removeEventListener('pointerdown', press); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', done); el.removeEventListener('pointercancel', done); };
  }
}

let made: Promise<Studio> | null = null;
/** The shared studio, made on first use. A failure is not kept, so the next page may try again. */
export function studio(url: string): Promise<Studio> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them, and give the test context straight back.
    const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) throw new Error('This browser cannot draw 3D'); probe.getExtension('WEBGL_lose_context')?.loseContext();
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    return new Studio(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; });
  return made;
}
