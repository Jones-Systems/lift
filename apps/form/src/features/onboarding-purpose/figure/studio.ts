// The one place that draws moving figures. It holds a single 3D canvas. A figure that is alone on screen shows that canvas
// itself, so nothing is ever copied and the page stays quick; when two are on screen, each shows a copy of its own. So a
// device keeps one figure in memory however many a page shows, and a figure can come and go with its page. Web only.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader, type Body } from '../../shared/figure3d/body';
import { readFigure, type Figure, type FigureHeader } from './asset';
import type { FigureMove } from './contract';
import { LOOKS } from './looks';
import { clamp, smooth } from './matrix';
import { ALL_MOVES, MOVES } from './moves';
import { FigureRenderer } from './renderer';
import { hurry, inSlices } from './slices';
import { moveTo, solving, startOf, trackOf, type Frame } from './tracks';
import { dressing, type Dressed } from './wardrobe';

export type Options = { move: FigureMove; playing: boolean; tone: 'light' | 'deep'; calm: boolean };
export type Calls = { tap: () => void; /** Which movement the live figure now shows, or null while it shows none. */ live: (move: FigureMove | null) => void; /** The figure cannot be shown after all. */ fail: () => void };
export type Host = { /** Shows new options. */ set: (o: Options) => void; /** Turns the person by an angle, for a keyboard. */ turn: (by: number) => void; leave: () => void };
type Shown = {
  calls: Calls; /** Nothing moves before this moment, so a slow device can finish its page first. */ after: number;
  /** Lies over the whole figure and feels the finger. */ pad: HTMLDivElement; /** A plain picture: a copy of the 3D canvas, or the movement before this one while it fades out. */ picture: HTMLCanvasElement; ink: CanvasRenderingContext2D; options: Options; /** Null until the first movement is worked out. */ frame: Frame | null; /** The movement on screen. It lags behind `options` while the next one is worked out. */ move: FigureMove;
  yaw: number; spin: number; goal: number | null; /** On the way to the still: from, to, and when it set out. */ rest: { from: number; to: number; at: number } | null;
  /** How far a change of movement has come, and the movement before it while two figures share the canvas. */ fade: number; before: HTMLCanvasElement | null;
  seen: boolean; dirty: boolean; /** It moved in the last picture. */ went: boolean; drawn: boolean; gone: boolean; finger: { id: number; x: number; far: boolean } | null; clean: () => void;
};

const TURN_PER_PIXEL = 0.0105, TAP_SLOP = 7, SETTLE_MS = 620, BREATH_MS = 7600, BREATH = 0.006, LINGER_MS = 9000, CHANGE_MS = 460, IDLE_MS = 50, WEAK_WAIT_MS = 500;
/** As many device pixels as the eye can tell apart. Whatever stands still is always this sharp. */
const FULL = typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1);
const FILL = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' } as const;
const wrap = (t: number): number => ((t % 1) + 1) % 1;
const isStill = (o: Options): boolean => !o.playing || o.calm;

class Studio {
  private readonly shown: Shown[] = []; private raf = 0; private nap = 0; private last = 0; private slow = 0; private sharp = FULL; private closing = 0; private rehearsed = false; private reading = false; private primed = false; private heavy = 0; private weak = false; closed = false;
  constructor(private readonly body: Body, readonly renderer: FigureRenderer) {
    if (renderer.bySoftware) this.weaken();
    renderer.onRestored = () => this.wakeAll(); document.addEventListener('visibilitychange', this.onVisible);
  }
  private readonly onVisible = () => { if (!document.hidden) this.wakeAll(); };
  private wakeAll(): void { this.shown.forEach((f) => { f.dirty = true; }); this.wake(); }
  private wake(): void { window.clearTimeout(this.nap); if (!this.raf && !this.closed && !document.hidden) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }

  join(box: HTMLElement, options: Options, calls: Calls): Host {
    this.stay();
    const pad = document.createElement('div'), picture = document.createElement('canvas'), ink = picture.getContext('2d'); if (!ink) throw new Error('This browser cannot draw');
    Object.assign(pad.style, { ...FILL, touchAction: 'pan-y', cursor: 'grab', opacity: '0', userSelect: 'none', webkitUserSelect: 'none', webkitTapHighlightColor: 'transparent' }); Object.assign(picture.style, FILL); pad.append(picture); box.append(pad);
    const f: Shown = { calls, after: performance.now() + (this.weak ? WEAK_WAIT_MS : 0), pad, picture, ink, options, frame: null, move: options.move, yaw: 0, spin: 0, goal: null, rest: null, before: null, fade: 1, seen: true, dirty: true, went: false, drawn: false, gone: false, finger: null, clean: () => undefined };
    const watch = new IntersectionObserver((e) => { f.seen = e[e.length - 1].isIntersecting; if (f.seen) { f.dirty = true; this.wake(); } }), size = new ResizeObserver(() => { f.dirty = true; this.wake(); }); watch.observe(pad); size.observe(pad);
    const hands = this.hands(f, calls.tap); f.clean = () => { watch.disconnect(); size.disconnect(); hands(); pad.remove(); };
    this.shown.push(f); void this.change(f);
    return { set: (o) => this.set(f, o), turn: (by) => { f.goal = (f.goal ?? f.yaw) + by; this.wake(); }, leave: () => this.leave(f) };
  }
  private leave(f: Shown): void { const i = this.shown.indexOf(f); if (i < 0) return; this.shown.splice(i, 1); f.gone = true; f.clean(); this.stay(); }
  /** With nobody on screen the studio stays open for a moment, because the next page often shows the person again. Then it gives its memory back. */
  stay(ms = LINGER_MS): void { window.clearTimeout(this.closing); this.closing = window.setTimeout(() => { if (!this.shown.length) this.close(); }, ms); }
  private close(): void { this.closed = true; cancelAnimationFrame(this.raf); window.clearTimeout(this.nap); document.removeEventListener('visibilitychange', this.onVisible); this.renderer.dispose(); if (opened?.studio === this) opened = null; }

  private set(f: Shown, o: Options): void {
    const was = f.options; f.options = o;
    if (o.move !== was.move) void this.change(f);
    else if (f.frame && f.move === o.move && isStill(o) !== isStill(was)) {
      const { still } = MOVES[f.move];
      if (!isStill(o)) f.rest = null; else if (o.calm) { f.rest = null; moveTo(f.frame, still); } else { const t = f.frame.t; f.rest = { from: t, to: t + wrap(still - t + 0.5) - 0.5, at: 0 }; }
    }
    f.dirty = true; this.wake();
  }
  /** Lets the page's own still stand in for the live figure. */
  private hide(f: Shown): void { if (!f.drawn) return; f.drawn = false; f.pad.style.opacity = '0'; f.before = null; f.fade = 1; f.calls.live(null); }
  /** A device without the strength draws with fewer pixels and a coarser shadow, and leaves holding still to the page's own picture. */
  private weaken(): void { if (this.weak) return; this.weak = true; this.sharp = 1; this.renderer.light(); }
  private idle(f: Shown): boolean { return this.weak && !f.drawn && isStill(f.options) && !f.rest && !f.finger?.far && f.goal === null; }
  /** Brings on the movement that is asked for, as soon as it is worked out. */
  private async change(f: Shown): Promise<void> {
    const { move } = f.options; let track = trackOf(move);
    // The page already names the new movement, so the old one must not stay beside that name.
    if (!track || (this.weak && isStill(f.options))) this.hide(f);
    if (!track) {
      const done = hurry(); try { track = await inSlices(solving(this.body, move)); } catch { if (!f.gone) f.calls.fail(); return; } finally { done(); }
      if (f.gone || this.closed || f.options.move !== move || (f.drawn && f.move === move)) return;
    }
    const m = MOVES[move];
    // Poses of two movements are never blended: half way between a squat and a push-up is a position no body can take.
    // The picture of the one fades out while the other, already in place, fades in.
    if (f.drawn && f.frame && !f.options.calm && !this.weak) { this.draw(f, f.frame); this.copy(f, 1, true); const c = document.createElement('canvas'); c.width = f.picture.width; c.height = f.picture.height; c.getContext('2d')?.drawImage(f.picture, 0, 0); f.before = c; f.fade = 0; }
    // It sets out from the moment the still shows, so the movement can be told from the first frame and nothing jumps.
    f.frame = startOf(track, m.still); f.move = move; f.rest = null; f.spin = 0; f.goal = null; f.yaw = m.view[0]; f.dirty = true; if (f.drawn) f.calls.live(move); this.wake(); void this.ahead();
  }
  /** Works out the other movements in idle moments, so changing to one is instant. */
  async ahead(): Promise<void> { if (this.reading) return; this.reading = true; for (const move of ALL_MOVES) if (!this.closed) { await inSlices(solving(this.body, move)); this.rehearse(); } }

  private readonly tick = (now: number): void => {
    this.raf = 0; if (this.closed || document.hidden || !this.renderer.ready) return;
    // A long gap is a pause, not movement to catch up on.
    const dt = Math.min(100, this.last ? now - this.last : 16); this.last = now; let moves = false, breathes = false, drew = false, late = false;
    const seen = this.shown.filter((f) => f.seen && f.frame && !this.idle(f)), alone = seen.length === 1;
    for (const f of seen) {
      const frame = f.frame as Frame; if (now < f.after) { late = true; continue; }
      const go = this.step(f, frame, now, dt), breathing = isStill(f.options) && !f.options.calm && !this.weak, lift = breathing ? (0.5 - 0.5 * Math.cos(2 * Math.PI * (now % BREATH_MS) / BREATH_MS)) * BREATH : 0;
      // The last of a movement is drawn once more, as sharp as it can be. A slow device shows the page's own still of it, unless the person has been turned.
      if (!go && f.went) { f.dirty = true; if (this.weak && isStill(f.options) && Math.abs(f.yaw - MOVES[f.move].view[0]) < 0.01) { f.went = false; f.dirty = false; this.hide(f); continue; } } f.went = go;
      // Someone who holds still goes on breathing.
      if (go || breathing || f.dirty) { f.dirty = false; this.renderer.breath = lift; if (this.draw(f, frame, go ? this.sharp : FULL)) { drew = true; this.present(f, alone); } } moves ||= go; breathes ||= breathing;
    }
    if (drew && this.primed) this.pace(moves ? dt : dt - IDLE_MS); this.primed = drew;
    // A breath is slow, so it needs few pictures. A device that struggles gets time for the page between frames.
    const wait = moves ? (this.weak ? dt * 0.6 : 0) : late || breathes ? IDLE_MS : -1;
    if (wait === 0) this.raf = requestAnimationFrame(this.tick); else if (wait > 0) { window.clearTimeout(this.nap); this.nap = window.setTimeout(() => { if (!this.raf && !this.closed) this.raf = requestAnimationFrame(this.tick); }, wait); }
  };
  /** Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames. */
  private pace(dt: number): void {
    if (dt > 70) { this.heavy += 1; if (this.heavy === 3) this.weaken(); return; }
    this.slow = dt > 24 ? this.slow + 1 : Math.max(0, this.slow - 0.25); if (this.slow > 14 && this.sharp > 1) { this.sharp = Math.max(1, this.sharp - 0.25); this.slow = 0; }
  }
  /** Moves one figure on by a frame. Says whether anything about it still moves. */
  private step(f: Shown, frame: Frame, now: number, dt: number): boolean {
    const o = f.options; let more = false;
    if (f.rest) {
      // Stopping a repetition half way would freeze an odd pose, so the body goes on, briskly, to the moment that says the most.
      const { rest } = f; rest.at ||= now; const x = clamp((now - rest.at) / (SETTLE_MS * (0.45 + 1.1 * Math.abs(rest.to - rest.from))), 0, 1); moveTo(frame, rest.from + (rest.to - rest.from) * smooth(0, 1, x)); if (x >= 1) f.rest = null; more = true;
    } else if (!isStill(o)) { moveTo(frame, frame.t + dt / 1000 * MOVES[f.move].pace / frame.track.seconds); more = true; }
    if (f.fade < 1) { f.fade = Math.min(1, f.fade + dt / CHANGE_MS); if (f.fade === 1) f.before = null; more = true; }
    if (!f.finger && Math.abs(f.spin) > 0.0006 && !o.calm) { f.yaw += f.spin * dt / 16; f.spin *= Math.exp(-dt / 240); more = true; }
    if (f.goal !== null) { const d = Math.atan2(Math.sin(f.goal - f.yaw), Math.cos(f.goal - f.yaw)); f.yaw += d * (o.calm ? 1 : 1 - Math.exp(-dt / 150)); if (Math.abs(d) < 0.003) f.goal = null; more = true; }
    return more;
  }
  private draw(f: Shown, frame: Frame, scale = this.sharp): boolean {
    const w = f.pad.clientWidth, h = f.pad.clientHeight, m = MOVES[f.move];
    return w > 1 && h > 1 && this.renderer.render(frame, { w, h, yaw: f.yaw, pitch: m.view[1], zoom: 1, scale }, LOOKS[f.options.tone], m.seat ?? null) !== null;
  }
  /** Copies what the 3D canvas has just drawn into the figure's own picture. */
  private copy(f: Shown, alpha: number, clear: boolean): void {
    const { width: w, height: h } = this.renderer.canvas; if (f.picture.width !== w || f.picture.height !== h) { f.picture.width = w; f.picture.height = h; } else if (clear) f.ink.clearRect(0, 0, w, h);
    f.ink.globalAlpha = alpha; f.ink.drawImage(this.renderer.canvas, 0, 0); f.ink.globalAlpha = 1;
  }
  /** Shows what was drawn: the 3D canvas itself, or a copy of it when another figure needs that canvas too. */
  private present(f: Shown, alone: boolean): void {
    const live = this.renderer.canvas, out = f.before ? 1 - smooth(0, 0.55, f.fade) : 0, on = f.before ? smooth(0.35, 1, f.fade) : 1;
    if (alone) { if (live.parentNode !== f.pad) { Object.assign(live.style, FILL); f.pad.append(live); } live.style.opacity = String(on); f.picture.style.opacity = String(out); } else {
      if (live.parentNode) live.remove(); f.picture.style.opacity = '1'; const { width: w, height: h } = live;
      if (f.before) { if (f.picture.width !== w || f.picture.height !== h) { f.picture.width = w; f.picture.height = h; } else f.ink.clearRect(0, 0, w, h); f.ink.globalAlpha = out; f.ink.drawImage(f.before, 0, 0, w, h); this.copy(f, on, false); } else this.copy(f, 1, true);
    }
    if (!f.drawn) { f.drawn = true; f.pad.style.opacity = '1'; f.calls.live(f.move); }
  }
  /** Draws once where nobody sees it, so the graphics driver has done its first-time work before a figure is wanted. */
  rehearse(): void { if (this.rehearsed || this.weak) return; const t = trackOf('squat'); if (t && !this.shown.length) { this.rehearsed = true; this.renderer.render(startOf(t, 0), { w: 120, h: 160, yaw: 0.6, pitch: 0.1, zoom: 1, scale: 1 }, LOOKS.light, null); } }

  /** One finger turns the person sideways and still scrolls the page up and down. A tap that does not travel is a tap. */
  private hands(f: Shown, tap: () => void): () => void {
    const el = f.pad; let dragged = false;
    const down = (e: PointerEvent) => { if (e.button) return; f.finger = { id: e.pointerId, x: e.clientX, far: false }; f.spin = 0; dragged = false; };
    const drag = (e: PointerEvent) => {
      const g = f.finger; if (!g || g.id !== e.pointerId) return; const dx = e.clientX - g.x;
      if (!g.far) { if (Math.abs(dx) < TAP_SLOP) return; g.far = true; g.x = e.clientX; f.goal = null; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; return; }
      f.yaw -= dx * TURN_PER_PIXEL; f.spin = -dx * TURN_PER_PIXEL; g.x = e.clientX; f.dirty = true; this.wake();
    };
    const up = (e: PointerEvent) => { const g = f.finger; if (!g || g.id !== e.pointerId) return; dragged = g.far; f.finger = null; el.style.cursor = 'grab'; if (g.far) { f.dirty = true; this.wake(); } }, lost = (e: PointerEvent) => { up(e); f.spin = 0; dragged = false; };
    // A click also comes from a screen reader or a switch, without any finger before it.
    const click = () => { if (dragged) dragged = false; else tap(); };
    const on = [['pointerdown', down], ['pointermove', drag], ['pointerup', up], ['pointercancel', lost], ['click', click]] as [string, EventListener][]; on.forEach(([n, x]) => el.addEventListener(n, x));
    return () => on.forEach(([n, x]) => el.removeEventListener(n, x));
  }
}

type Parts = { figure: Figure; body: Body; dressed: Dressed };
type Opened = { made: Promise<Studio>; studio: Studio | null };
let opened: Opened | null = null, parts: Promise<Parts> | null = null;
async function prepare(url: string): Promise<Parts> {
  const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
  const bin = await res.arrayBuffer(), figure = await inSlices((function* () { yield; return readFigure(figureHeader as unknown as FigureHeader, bin); })());
  return { figure, body: createBody(anatomy as unknown as AnatomyHeader), dressed: await inSlices(dressing(figure)) };
}
async function open(url: string): Promise<Studio> {
  // Ask before downloading two megabytes for a browser that cannot draw them.
  if (!('WebGL2RenderingContext' in window)) throw new Error('This browser cannot draw 3D');
  parts ??= prepare(url); parts.catch(() => { parts = null; });
  const { figure, body, dressed } = await parts, renderer = new FigureRenderer(document.createElement('canvas'), figure, body, dressed);
  await inSlices((function* () { while (!renderer.built()) yield; })());
  return new Studio(body, renderer);
}
/** The studio, opened on first use. A failure is not kept, so the next figure may try again. */
export function studio(url: string): Promise<Studio> {
  if (opened) return opened.made;
  const mine: Opened = { made: open(url), studio: null }; opened = mine;
  mine.made.then((s) => { mine.studio = s; }, () => { if (opened === mine) opened = null; });
  return mine.made;
}
/** Gets everything ready in idle moments: the model, the clothes, the shaders, then the movements one by one. */
export async function warm(url: string): Promise<void> {
  const s = await studio(url); s.stay(60000); await s.ahead();
}
