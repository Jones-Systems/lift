// The one live person of Harbor. A single clear canvas moves to whichever screen shows it, so a phone never holds two
// copies of the body, and its clock stops when nobody can see it. Web only: imported by Figure.web.tsx alone.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import type { Movement } from '../../athlete/contract';
import { createBody, type AnatomyHeader } from '../../../features/shared/figure3d/body';
import { MotionPlayer } from '../../../features/shared/figure3d/player';
import { readFigure, type Figure, type FigureHeader } from './asset';
import { look } from './looks.tokens';
import { figureMove, fileOf } from './moves';
import { between, MOVE_MS, type Place } from './place';
import { FormRenderer, type View } from './renderer';
import { EVERYDAY } from './surface';

export type Options = { movement: Movement; playing: boolean; at?: number; place: Place; calm: boolean; turnable: boolean };
export type Host = { el: HTMLElement; options: Options; onRep?: (count: number) => void; onLive?: () => void; onTurn?: () => void };
type Camera = { yaw: number; pitch: number; spin: number };

/** An easy pace to follow. */
const SPEED = 0.9;
const TURN = 0.011;
const css = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' };

export class PersonEngine {
  readonly player: MotionPlayer; readonly renderer: FormRenderer;
  private readonly canvas = document.createElement('canvas');
  private host?: Host; private raf = 0; private last = 0; private dirty = true; private seen = true; private slow = 0;
  private camera: Camera = { yaw: 0, pitch: 0, spin: 0 }; private from?: Place; private moved = 1; private reps = 0; private rep = 0;
  private touch?: { id: number; x: number };

  constructor(figure: Figure) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, css);
    this.renderer = new FormRenderer(this.canvas, figure, body, look, EVERYDAY);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 6, changeMs: 0 });
    this.player.setSpeed(SPEED);
    new IntersectionObserver(entries => {
      this.seen = entries[entries.length - 1].isIntersecting;
      if (this.seen) this.wake(); else this.player.suspend();
    }).observe(this.canvas);
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    this.gestures();
  }

  attach(host: Host) {
    this.host = host; this.from = undefined; this.moved = 1; this.reps = 0;
    host.el.append(this.canvas);
    this.apply(true);
  }
  detach(host: Host) {
    if (this.host !== host) return;
    this.host = undefined; this.canvas.remove(); this.player.suspend();
    cancelAnimationFrame(this.raf); this.raf = 0;
  }
  update(host: Host, options: Options) {
    const old = host.options; host.options = options;
    if (host !== this.host) return;
    const { place, calm } = options;
    if (place.x !== old.place.x || place.y !== old.place.y || place.w !== old.place.w || place.h !== old.place.h) {
      this.from = calm ? undefined : this.now(old.place); this.moved = calm ? 1 : 0;
    }
    this.apply(old.movement !== options.movement);
  }
  turn(host: Host, radians: number) { if (host === this.host) { this.camera.yaw += radians; this.wake(); } }

  private now(to: Place): Place { return this.from && this.moved < 1 ? between(this.from, to, this.moved) : to; }
  private apply(fresh: boolean) {
    const o = this.host!.options, move = figureMove(o.movement); if (!move) return;
    this.canvas.style.touchAction = 'pan-y';
    this.canvas.style.cursor = o.turnable ? 'grab' : '';
    this.canvas.style.pointerEvents = o.turnable ? 'auto' : 'none';
    if (fresh) {
      this.player.load(fileOf(move)); this.player.seek(o.at ?? 0);
      this.camera = { yaw: move.view.yaw, pitch: move.view.pitch, spin: 0 }; this.reps = 0;
      this.rep = this.player.frame.rep;
    }
    if (o.playing) this.player.play(); else { this.player.pause(); if (o.at !== undefined) this.player.seek(o.at); }
    this.wake();
  }
  private wake() { this.dirty = true; if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }

  private readonly tick = (now: number) => {
    this.raf = 0;
    const h = this.host; if (!h || !this.seen || document.hidden || !this.renderer.ready) return;
    const o = h.options, dt = Math.min(100, this.last ? now - this.last : 16); this.last = now;
    let more = this.player.advance(now);
    const { rep } = this.player.frame;
    if (rep !== this.rep) { this.reps += Math.max(0, rep - this.rep); this.rep = rep; h.onRep?.(this.reps); }
    const c = this.camera;
    if (!this.touch && Math.abs(c.spin) > 0.0006 && !o.calm) { c.yaw += c.spin; c.spin *= Math.exp(-dt / 260); more = true; }
    if (this.moved < 1) { this.moved = Math.min(1, this.moved + dt / MOVE_MS); more = true; }
    if (more || this.dirty) {
      this.dirty = false; this.paint(o);
      // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
      this.slow = dt > 24 ? this.slow + 1 : Math.max(0, this.slow - 0.25);
      if (this.slow > 14 && this.renderer.scale > 1) { this.renderer.scale = Math.max(1, this.renderer.scale - 0.25); this.slow = 0; }
    }
    if (h.onLive) { h.onLive(); h.onLive = undefined; }
    if (more || this.player.playing) this.raf ||= requestAnimationFrame(this.tick); else this.player.suspend();
  };

  private paint(o: Options) {
    const { renderer: r, player: { frame } } = this, W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    const move = figureMove(o.movement); if (!frame.track || !move || W < 2 || H < 2) return;
    r.follow(frame);
    const p = this.now(o.place), { yaw, pitch } = this.camera;
    const space: View = { x: 0, y: 0, w: p.w, h: p.h, yaw, pitch, zoom: move.view.zoom };
    r.render(frame, [{ ...space, w: W, h: H, distance: r.fit(space) * H / p.h, rise: 0.5 - p.y / H, shift: p.x / W - 0.5 }]);
  }

  /** One finger turns the person sideways and still scrolls the page up and down. */
  private gestures() {
    const el = this.canvas, done = () => { this.touch = undefined; };
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); this.touch = { id: e.pointerId, x: e.clientX }; this.camera.spin = 0; });
    el.addEventListener('pointermove', e => {
      if (this.touch?.id !== e.pointerId) return;
      const dx = e.clientX - this.touch.x; this.touch.x = e.clientX;
      if (Math.abs(dx) > 1) this.host?.onTurn?.();
      this.camera.yaw -= dx * TURN; this.camera.spin = -dx * TURN; this.wake();
    });
    el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
  }
}

let made: Promise<PersonEngine> | null = null;
/** The shared person, made on first use. A failure is not kept, so the next screen may try again. */
export function personEngine(url: string): Promise<PersonEngine> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const response = await fetch(url);
    if (!response.ok) throw new Error('The figure did not download');
    const engine = new PersonEngine(readFigure(figureHeader as unknown as FigureHeader, await response.arrayBuffer()));
    (window as unknown as { harborPerson?: PersonEngine }).harborPerson = engine;
    return engine;
  })();
  made.catch(() => { made = null; });
  return made;
}
