// The one place that draws moving figures. It holds a single 3D canvas that is never on the page itself; every figure on
// screen has a plain canvas of its own that the finished picture is copied to. So however many figures a page shows, the
// device keeps one figure in memory, and a figure can come and go with its page. Web only.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader, type Body } from '../../shared/figure3d/body';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type FigureHeader } from './asset';
import type { FigureMove } from './contract';
import { LOOKS } from './looks';
import { clamp } from './matrix';
import { MOVES } from './moves';
import { FigureRenderer } from './renderer';
import { dress } from './wardrobe';

export type Options = { move: FigureMove; playing: boolean; tone: 'light' | 'deep'; calm: boolean };
export type Host = { /** Shows new options. */ set: (o: Options) => void; /** Turns the person by an angle, for a keyboard. */ turn: (by: number) => void; leave: () => void };
type Figure = { box: HTMLElement; canvas: HTMLCanvasElement; ink: CanvasRenderingContext2D; options: Options; player: MotionPlayer; yaw: number; spin: number; goal: number | null; /** Way to the still: from, to, and when it set out. */ rest: { from: number; to: number; at: number } | null; settled: boolean; seen: boolean; dirty: boolean; drawn: boolean; finger: { id: number; x: number; y: number; far: boolean } | null; onShown?: () => void; clean: () => void };

const TURN_PER_PIXEL = 0.0105, TAP_SLOP = 7, SETTLE_MS = 620, BREATH_MS = 7600, BREATH = 0.006, LINGER_MS = 9000;
const wrap = (t: number): number => ((t % 1) + 1) % 1;

class Studio {
  private readonly figures: Figure[] = []; private readonly spare: MotionPlayer[] = []; private raf = 0; private last = 0; private slow = 0; private sharp = Math.min(2, window.devicePixelRatio || 1); private closing = 0; closed = false;
  constructor(private readonly body: Body, readonly renderer: FigureRenderer) {
    renderer.onRestored = () => this.wakeAll(); document.addEventListener('visibilitychange', this.onVisible);
  }
  private readonly onVisible = () => { if (document.hidden) this.figures.forEach((f) => f.player.suspend()); else this.wakeAll(); };
  private wakeAll(): void { this.figures.forEach((f) => { f.dirty = true; }); this.wake(); }
  private wake(): void { if (!this.raf && !this.closed && !document.hidden) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }

  join(box: HTMLElement, options: Options, act: { tap: () => void; shown: () => void }): Host {
    window.clearTimeout(this.closing);
    const canvas = document.createElement('canvas'), ink = canvas.getContext('2d'); if (!ink) throw new Error('This browser cannot draw');
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab', opacity: '0', transition: options.calm ? 'none' : 'opacity 320ms ease-out' }); box.append(canvas);
    const f: Figure = { box, canvas, ink, options, player: this.spare.pop() ?? new MotionPlayer(this.body, { cache: 6, changeMs: 460 }), yaw: MOVES[options.move].view[0], spin: 0, goal: null, rest: null, settled: false, seen: true, dirty: true, drawn: false, finger: null, onShown: act.shown, clean: () => undefined };
    const watch = new IntersectionObserver((e) => { f.seen = e[e.length - 1].isIntersecting; if (f.seen) { f.dirty = true; this.wake(); } else f.player.suspend(); }), size = new ResizeObserver(() => { f.dirty = true; this.wake(); }); watch.observe(canvas); size.observe(canvas);
    const hands = this.hands(f, act.tap); f.clean = () => { watch.disconnect(); size.disconnect(); hands(); canvas.remove(); };
    this.figures.push(f); this.show(f, options, true);
    return { set: (o) => this.show(f, o, false), turn: (by) => { f.goal = (f.goal ?? f.yaw) + by; this.wake(); }, leave: () => this.leave(f) };
  }
  private leave(f: Figure): void {
    const i = this.figures.indexOf(f); if (i < 0) return; this.figures.splice(i, 1); f.clean(); f.player.suspend(); if (this.spare.length < 2) this.spare.push(f.player);
    // The next page often shows the person again, so the studio stays open for a moment before it gives its memory back.
    if (!this.figures.length) this.closing = window.setTimeout(() => this.close(), LINGER_MS);
  }
  private close(): void { this.closed = true; cancelAnimationFrame(this.raf); document.removeEventListener('visibilitychange', this.onVisible); this.renderer.dispose(); if (opened?.studio === this) opened = null; }

  private show(f: Figure, o: Options, first: boolean): void {
    const was = f.options, m = MOVES[o.move], changed = first || was.move !== o.move, still = !o.playing || o.calm; f.options = o; f.player.setSpeed(m.pace);
    if (changed) {
      f.player.load(m.file); f.player.pause(); f.player.seek(still ? m.still : 0); f.rest = null; f.settled = still; f.spin = 0;
      if (!first) f.goal = m.view[0];
      if (!still) f.player.play();
    } else if (still !== (!was.playing || was.calm)) {
      if (still) { f.player.pause(); const t = f.player.frame.t, d = wrap(m.still - t + 0.5) - 0.5; if (o.calm) { f.player.seek(m.still); f.settled = true; } else f.rest = { from: t, to: t + d, at: 0 }; } else { f.rest = null; f.settled = false; f.player.play(); }
    }
    f.dirty = true; this.wake();
  }

  private readonly tick = (now: number): void => {
    this.raf = 0; if (this.closed || document.hidden || !this.renderer.ready) return;
    const dt = Math.min(100, this.last ? now - this.last : 16); this.last = now; let more = false, drew = false;
    for (const f of this.figures) if (f.seen) { const [go, did] = this.step(f, now, dt); more ||= go; drew ||= did; }
    // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
    if (drew && more) { this.slow = dt > 24 ? this.slow + 1 : Math.max(0, this.slow - 0.25); if (this.slow > 14 && this.sharp > 1) { this.sharp = Math.max(1, this.sharp - 0.25); this.slow = 0; } }
    if (more) this.raf = requestAnimationFrame(this.tick);
  };
  /** Moves one figure on by a frame. Says whether it wants another, and whether it drew. */
  private step(f: Figure, now: number, dt: number): [boolean, boolean] {
    const o = f.options, m = MOVES[o.move], p = f.player; let more = false;
    if (f.rest && p.frame.opacity === 1) {
      // Letting go of a repetition half way would freeze an odd pose, so the body goes on, briskly, to the moment that says the most.
      f.rest.at ||= now; const x = clamp((now - f.rest.at) / (SETTLE_MS * (0.45 + 1.1 * Math.min(0.5, Math.abs(f.rest.to - f.rest.from)))), 0, 1), k = x * x * (3 - 2 * x); p.seek(wrap(f.rest.from + (f.rest.to - f.rest.from) * k)); if (x >= 1) { f.rest = null; f.settled = true; } more = true;
    }
    if (p.advance(now)) more = true; if (p.playing || p.frame.opacity < 1) more = true;
    if (!f.finger && Math.abs(f.spin) > 0.0006 && !o.calm) { f.yaw += f.spin * dt / 16; f.spin *= Math.exp(-dt / 240); more = true; }
    if (f.goal !== null) { const d = Math.atan2(Math.sin(f.goal - f.yaw), Math.cos(f.goal - f.yaw)); f.yaw += d * (o.calm ? 1 : 1 - Math.exp(-dt / 150)); if (Math.abs(d) < 0.003) f.goal = null; more = true; }
    // Someone who holds still goes on breathing.
    const breathing = f.settled && !o.calm; this.renderer.breath = breathing ? (0.5 - 0.5 * Math.cos(2 * Math.PI * (now % BREATH_MS) / BREATH_MS)) * BREATH : 0; if (breathing) more = true;
    if (!more && !f.dirty) return [false, false];
    f.dirty = false; return [more, this.paint(f)];
  }
  private paint(f: Figure): boolean {
    const w = f.canvas.clientWidth, h = f.canvas.clientHeight, m = MOVES[f.options.move], frame = f.player.frame; if (w < 2 || h < 2) return false;
    const drew = this.renderer.render(frame, { w, h, yaw: f.yaw, pitch: m.view[1], zoom: 1, scale: this.sharp }, LOOKS[f.options.tone], m.seat ?? null); if (!drew) return false;
    if (f.canvas.width !== drew.w || f.canvas.height !== drew.h) { f.canvas.width = drew.w; f.canvas.height = drew.h; } else f.ink.clearRect(0, 0, drew.w, drew.h);
    // Between two movements the whole picture goes out and the next one comes in.
    f.ink.globalAlpha = frame.opacity; f.ink.drawImage(this.renderer.canvas, 0, 0);
    if (!f.drawn) { f.drawn = true; f.canvas.style.opacity = '1'; f.onShown?.(); }
    return true;
  }

  /** One finger turns the person sideways and still scrolls the page up and down. A tap that does not travel is a tap. */
  private hands(f: Figure, tap: () => void): () => void {
    const el = f.canvas;
    const down = (e: PointerEvent) => { if (e.button) return; f.finger = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; f.spin = 0; };
    const drag = (e: PointerEvent) => {
      const g = f.finger; if (!g || g.id !== e.pointerId) return; const dx = e.clientX - g.x;
      if (!g.far) { if (Math.abs(dx) < TAP_SLOP) return; g.far = true; g.x = e.clientX; f.goal = null; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; return; }
      f.yaw -= dx * TURN_PER_PIXEL; f.spin = -dx * TURN_PER_PIXEL; g.x = e.clientX; f.dirty = true; this.wake();
    };
    let dragged = false; const up = (e: PointerEvent) => { const g = f.finger; if (!g || g.id !== e.pointerId) return; dragged = g.far; f.finger = null; el.style.cursor = 'grab'; if (g.far) { f.dirty = true; this.wake(); } }, lost = (e: PointerEvent) => { up(e); f.spin = 0; dragged = false; };
    // A click also comes from a screen reader or a switch, without any finger before it.
    const click = () => { if (dragged) { dragged = false; return; } tap(); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', drag); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', lost); el.addEventListener('click', click);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', drag); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', lost); el.removeEventListener('click', click); };
  }
}

let opened: { made: Promise<Studio>; studio: Studio | null } | null = null;
let parts: Promise<{ body: Body; dressed: ReturnType<typeof dress>; figure: ReturnType<typeof readFigure> }> | null = null;
async function open(url: string): Promise<Studio> {
  // Ask before downloading two megabytes for a browser that cannot draw them.
  const canvas = document.createElement('canvas'); if (!('WebGL2RenderingContext' in window)) throw new Error('This browser cannot draw 3D');
  parts ??= (async () => { const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download'); const figure = readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()); return { figure, body: createBody(anatomy as unknown as AnatomyHeader), dressed: dress(figure) }; })();
  parts.catch(() => { parts = null; });
  const { figure, body, dressed } = await parts; return new Studio(body, new FigureRenderer(canvas, figure, body, dressed));
}
/** The studio, opened on first use. A failure is not kept, so the next figure may try again. */
export function studio(url: string): Promise<Studio> {
  if (opened) return opened.made;
  const mine: NonNullable<typeof opened> = { made: open(url), studio: null }; opened = mine;
  mine.made.then((s) => { mine.studio = s; }, () => { if (opened === mine) opened = null; });
  return mine.made;
}
