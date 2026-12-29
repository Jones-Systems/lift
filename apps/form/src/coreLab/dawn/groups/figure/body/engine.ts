// The one live 3D body. It has a single canvas that moves to whichever place on screen has it, so a phone never holds two
// copies of the figure, and its clock stops whenever nobody can see it. Web only: imported by Live.web.tsx alone.
import anatomy from '../../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../../../../features/shared/figure3d/body';
import { EXERCISE_FILES } from '../../../../../features/shared/figure3d/exercises';
import { MotionPlayer } from '../../../../../features/shared/figure3d/player';
import { MOVE_VIEW, type BodyMove } from '../moves';
import { readFigure, type Figure, type FigureHeader } from './asset';
import { BodyRenderer, type Tone } from './renderer';

export type Place = {
  el: HTMLElement; move: BodyMove; playing: boolean; calm: boolean; tone: Tone;
  /** Told whenever the live body arrives in this place or leaves it for another. */ onLive: (live: boolean) => void;
};
type Held = { place: Place; seen: number; live: boolean };

/** Reps at an easy pace to follow. */
const SPEED = 0.7;
const TURN_PER_POINT = 0.011, GLIDE_MS = 240, QUARTER_MS = 130, SETTLE_MS = 260, /** A finger may tremble this far, in points, and still be a tap. */ SLOP = 6;
/** The sides and the foot melt into the page, so neither a turned bar nor the shadow is ever cut off. */
const EDGES = 'linear-gradient(90deg, transparent, #000 16px, #000 calc(100% - 16px), transparent), linear-gradient(0deg, transparent, #000 14px)';
const LAYER: Partial<CSSStyleDeclaration> = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y pinch-zoom', userSelect: 'none', cursor: 'grab', maskImage: EDGES, webkitMaskImage: EDGES, maskComposite: 'intersect' };
/** The short way round from one moment of a rep to another. */
const between = (from: number, to: number) => { const d = to - from; return d - Math.round(d); };
const idle = () => new Promise<void>((go) => { if ('requestIdleCallback' in window) window.requestIdleCallback(() => go(), { timeout: 400 }); else setTimeout(go, 40); });

export class BodyEngine {
  readonly player: MotionPlayer; readonly renderer: BodyRenderer; readonly canvas = document.createElement('canvas');
  private readonly held = new Map<Place, Held>(); private now: Held | null = null; private seen = 0; private frame = 0; private last = 0; private slow = 0; private dirty = true;
  private yaw = 0; private goal: number | null = null; private spin = 0; private shownMove: string | null = null; private finger: { id: number; x: number; moved: number; at: number } | null = null;
  private readonly watch: IntersectionObserver;

  constructor(figure: Figure) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, LAYER);
    this.renderer = new BodyRenderer(this.canvas, figure, body); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.onLost = () => { if (this.now) this.leave(this.now); }; this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 6 }); this.player.setSpeed(SPEED);
    this.watch = new IntersectionObserver((entries) => {
      for (const e of entries) for (const h of this.held.values()) if (h.place.el === e.target) h.seen = e.isIntersecting ? h.seen || (this.seen += 1) : 0;
      this.choose();
    });
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => this.wake());
    this.gestures();
  }

  add(place: Place): void { this.held.set(place, { place, seen: 0, live: false }); this.watch.observe(place.el); }
  remove(place: Place): void { this.watch.unobserve(place.el); const h = this.held.get(place); this.held.delete(place); if (h && h === this.now) { this.canvas.remove(); this.now = null; } this.choose(); }
  /** Call after changing a place's fields. */
  update(place: Place): void { const h = this.held.get(place); if (!h) return; this.choose(); if (h === this.now) this.apply(); }
  /** Turns the body a quarter further round, for anyone who cannot drag it. */
  turn(place: Place): void { if (this.now?.place !== place) return; this.spin = 0; this.goal = (this.goal ?? this.yaw) + Math.PI / 2; this.wake(); }

  /** The live body goes to a place that plays before one that stands still, and then to the one that came into view last. */
  private choose(): void {
    const { now } = this, first = [...this.held.values()].filter((h) => h.seen).sort((a, b) => Number(b.place.playing) - Number(a.place.playing) || b.seen - a.seen)[0];
    if (!first || first === now) { this.wake(); return; }
    this.now = first; this.finger = null; this.shownMove = null; this.canvas.style.opacity = '0'; this.renderer.pool = 0; first.place.el.append(this.canvas); if (now) this.leave(now);
    this.apply(); this.player.seek(MOVE_VIEW[first.place.move].at);
  }
  private leave(h: Held): void { if (h.live) { h.live = false; h.place.onLive(false); } }
  private apply(): void {
    const { place } = this.now!; this.player.load(EXERCISE_FILES[place.move]); this.renderer.tone = place.tone;
    if (place.playing && !place.calm) this.player.play(); else this.player.pause();
    this.wake();
  }

  private wake(): void { this.dirty = true; if (!this.frame && this.now) { this.last = 0; this.frame = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.frame = 0; const h = this.now; if (!h?.seen || document.hidden || !this.renderer.ready) { this.player.suspend(); return; }
    const { place } = h, { player } = this, dt = Math.min(100, this.last ? now - this.last : 16); this.last = now;
    let more = player.advance(now);
    const id = player.frame.track?.id ?? null, view = MOVE_VIEW[(id ?? place.move) as BodyMove];
    if (id !== this.shownMove) { this.shownMove = id; this.yaw = view.yaw; this.spin = 0; this.goal = null; if (!player.playing) { const o = player.frame.opacity; player.seek(view.at); player.frame.opacity = o; } more = true; }
    // Standing still means the clearest moment of the movement, reached without a jump.
    const left = between(player.frame.t, view.at);
    if (!player.playing && player.chosen === player.frame.track && Math.abs(left) > 0.0008) { const most = dt / 2400, step = left * (1 - Math.exp(-dt / SETTLE_MS)), o = player.frame.opacity; player.seek(place.calm ? view.at : player.frame.t + Math.max(-most, Math.min(most, step))); player.frame.opacity = o; more = true; }
    if (!this.finger && Math.abs(this.spin) > 0.0006) { this.yaw += this.spin * dt / 16; this.spin *= Math.exp(-dt / GLIDE_MS); more = true; }
    if (this.goal !== null) { const rest = this.goal - this.yaw; this.yaw += rest * (place.calm ? 1 : 1 - Math.exp(-dt / QUARTER_MS)); if (Math.abs(rest) < 0.003) this.goal = null; more = true; }
    // The still picture has no pool under it, so here it rises softly.
    if (this.renderer.pool < 1) { this.renderer.pool = place.calm ? 1 : Math.min(1, this.renderer.pool + dt / 500); more = true; }
    if (more || this.dirty) {
      this.dirty = false; this.renderer.render(player.frame, { yaw: this.yaw, pitch: view.pitch }); this.canvas.style.opacity = String(player.frame.opacity);
      // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
      this.slow = dt > 24 ? this.slow + 1 : Math.max(0, this.slow - 0.25); if (this.slow > 14 && this.renderer.scale > 1) { this.renderer.scale = Math.max(1, this.renderer.scale - 0.25); this.slow = 0; }
    }
    if (!h.live && id) { h.live = true; place.onLive(true); }
    // A body that stands still costs nothing: the clock runs again when something changes.
    if (more || player.playing || player.frame.opacity < 1) this.frame = requestAnimationFrame(this.tick); else player.suspend();
  };

  /** A finger that moves sideways turns the body; one that moves up or down still scrolls the page. */
  private gestures(): void {
    const el = this.canvas; let dragged = false;
    const done = (e: PointerEvent) => {
      const f = this.finger; if (f?.id !== e.pointerId) return;
      dragged = f.moved > SLOP; this.finger = null; el.style.cursor = 'grab'; if (e.type === 'pointercancel' || this.now?.place.calm || e.timeStamp - f.at > 80) this.spin = 0; this.wake();
    };
    el.addEventListener('pointerdown', (e) => { if (this.finger || e.button) return; this.finger = { id: e.pointerId, x: e.clientX, moved: 0, at: e.timeStamp }; dragged = false; this.spin = 0; this.goal = null; });
    el.addEventListener('pointermove', (e) => {
      const f = this.finger; if (f?.id !== e.pointerId) return;
      const by = e.clientX - f.x; f.x = e.clientX; f.at = e.timeStamp; f.moved += Math.abs(by); this.yaw -= by * TURN_PER_POINT; this.spin = Math.max(-0.12, Math.min(0.12, -by * TURN_PER_POINT));
      if (f.moved > SLOP && !el.hasPointerCapture(e.pointerId)) { el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; }
      this.wake();
    });
    el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
    // Turning the body is not a tap on whatever it stands in.
    el.addEventListener('click', (e) => { if (dragged) { e.stopPropagation(); dragged = false; } });
  }
}

let made: Promise<BodyEngine> | null = null;
/** The shared body, made on first use. A failure is not kept, so the next place may try again. */
export function bodyEngine(url: string): Promise<BodyEngine> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    const bytes = await res.arrayBuffer(); await idle(); // Dressing the body takes a moment, so it waits until nothing else is going on.
    return new BodyEngine(readFigure(figureHeader as unknown as FigureHeader, bytes));
  })();
  made.catch(() => { made = null; });
  return made;
}
