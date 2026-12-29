// The one live body of this design. It has a single canvas that moves to whichever screen is on top, so a phone never holds
// two copies of the figure, and its clock stops whenever nobody can see it or nothing moves. Web only.
import figureHeader from '../../../../../assets/figure/figure.json';
import { moveRows, theBody, type Row } from './poses';
import { readFigure, type FigureHeader } from './asset';
import { FormRenderer, type Shot } from './renderer';
import { EVERYDAY, readShape } from './surface';
import type { Band, FigureView, LiveSource, Solid } from './types';

export type Want = { pose: Row | null; live: LiveSource | null; bar: boolean; view: FigureView; band: Band | null; solids: readonly Solid[]; breathe: boolean; glideMs: number; calm: boolean };
export type Host = { el: HTMLElement; want: Want; onLive?: () => void };

type Held = { row: Row; bar: boolean; view: FigureView; band: Band | null; shown: number; solids: readonly Solid[] };
const BREATH_MS = 7600, BREATH = 0.0085, FADE_MS = 460, GONE = 0.35;
const ease = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const mixView = (a: FigureView, b: FigureView, k: number): FigureView => ({
  yaw: lerp(a.yaw, b.yaw, k), pitch: lerp(a.pitch, b.pitch, k), perMetre: a.perMetre * (b.perMetre / a.perMetre) ** k, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k),
  focus: [lerp(a.focus[0], b.focus[0], k), lerp(a.focus[1], b.focus[1], k), lerp(a.focus[2], b.focus[2], k)],
});
const sameBand = (a: Band | null, b: Band | null) => a?.on === b?.on && a?.at === b?.at;

export class FigureEngine {
  readonly renderer: FormRenderer;
  private readonly canvas = document.createElement('canvas');
  private hosts: Host[] = []; private raf = 0; private last = 0; private slow = 0; private seen = true;
  /** What is on screen, and where a glide set off from. */
  private now: Held | null = null; private from: Held | null = null; private at = 0; private unlisten: (() => void) | null = null; private due = false;

  constructor(figure: ReturnType<typeof readFigure>, shape: Float32Array | null) {
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' });
    this.renderer = new FormRenderer(this.canvas, figure, theBody(), EVERYDAY, shape);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.onRestored = () => this.wake();
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; if (this.seen) this.wake(); }).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
  }
  private get host(): Host | undefined { return this.hosts[this.hosts.length - 1]; }

  attach(host: Host): void { this.hosts.push(host); this.settle(); }
  detach(host: Host): void { const top = this.host === host; this.hosts = this.hosts.filter((h) => h !== host); if (top) { this.canvas.remove(); this.settle(); } }
  update(host: Host, want: Want): void { const was = host.want; host.want = want; if (host !== this.host) return; if (want.live !== was.live) this.listen(); this.glide(was.live !== want.live || was.pose !== want.pose || JSON.stringify(was.view) !== JSON.stringify(want.view) || !sameBand(was.band, want.band)); }

  private listen(): void { this.unlisten?.(); this.unlisten = this.host?.want.live?.subscribe(() => this.now ? this.soon() : this.wake()) ?? null; }
  /** A playing rep is drawn in the same frame as the lines laid over it, so the two never part. */
  private soon(): void { if (this.due) return; this.due = true; queueMicrotask(() => { this.due = false; if (!this.host || this.from) { this.wake(); return; } cancelAnimationFrame(this.raf); this.tick(performance.now()); }); }
  private settle(): void {
    const h = this.host; this.listen(); if (!h) return; h.el.append(this.canvas);
    // On a new screen the body is simply there, drawn before the screen is first seen. It glides only within a screen.
    this.now = null; this.from = null; this.canvas.style.opacity = '1';
    if (h.el.clientWidth > 1) { cancelAnimationFrame(this.raf); this.tick(performance.now()); } else this.wake();
  }
  private glide(moved: boolean): void { const h = this.host; if (h && moved && this.now && !h.want.calm) { this.from = { ...this.now, row: this.now.row.slice() }; this.at = 0; } else if (moved) this.from = null; this.wake(); }
  private wake(): void { if (!this.raf && this.host) this.raf = requestAnimationFrame(this.tick); }

  private readonly tick = (time: number): void => {
    this.raf = 0; const h = this.host; if (!h || document.hidden || !this.renderer.ready) return;
    const o = h.want, dt = Math.min(100, this.last && time - this.last < 400 ? time - this.last : 16), live = o.live?.get() ?? null, row = live?.row ?? o.pose; this.last = time; if (!row) return;
    let more = false;
    if (this.from) { this.at += dt; if (this.at >= (this.from.bar === o.bar ? o.glideMs : FADE_MS) || o.calm) this.from = null; else more = true; }
    // Picking a barbell up is not a glide. The body leaves, and stands there with the bar on its back (or without it) as it returns.
    const swap = this.from && this.from.bar !== o.bar ? this.at / FADE_MS : 0; this.canvas.style.opacity = swap ? String(swap < GONE ? 1 - swap / GONE : (swap - GONE) / (1 - GONE)) : '1';
    if (swap && swap < GONE && this.from) { this.renderer.render({ ...this.from.view, row: this.from.row, bar: this.from.bar, band: this.from.band, bandShown: this.from.shown, solids: this.from.solids }); this.now = this.from; if (this.seen) this.wake(); return; }
    const f = swap ? null : this.from, k = f ? ease(this.at / o.glideMs) : 1, goal = o.band;
    // The tape slips off, then lies down in its new place.
    const band = f && !sameBand(f.band, goal) ? (k < 0.4 ? f.band : goal) : goal, shown = f && !sameBand(f.band, goal) ? (k < 0.4 ? f.shown * (1 - k / 0.4) : (k - 0.4) / 0.6) : 1;
    this.now = { row: f ? moveRows(f.row, row, k, this.now?.row === f.row ? undefined : this.now?.row) : row, view: f ? mixView(f.view, o.view, k) : o.view, band, shown, bar: o.bar, solids: o.solids };
    if (!f && this.now.row === row) this.now = { ...this.now, row: row.slice() };
    const breathing = o.breathe && !o.calm; if (breathing) more = true;
    const shot: Shot = { row: this.now.row, bar: o.bar, ghost: live?.ghost, ghostStrength: live?.ghostStrength, ...this.now.view, band, bandShown: shown, solids: o.solids, breath: breathing ? BREATH * (0.5 - 0.5 * Math.cos(2 * Math.PI * time / BREATH_MS)) : 0 };
    this.renderer.render(shot);
    // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
    if (dt > 26) this.slow += 1; else this.slow = Math.max(0, this.slow - 0.25);
    if (this.slow > 14 && this.renderer.scale > 1) { this.renderer.scale = Math.max(1, this.renderer.scale - 0.25); this.slow = 0; }
    if (h.onLive) { h.onLive(); h.onLive = undefined; }
    if (more && this.seen) this.wake();
  };
}

let made: Promise<FigureEngine> | null = null, awake: FigureEngine | null = null;
/** The body, if it has been made already: a screen can then show it from its first frame. */
export const figureNow = (): FigureEngine | null => awake;
/** The shared body, made on first use. A failure is not kept, so the next screen may try again. */
export function figureEngine(url: string, shapeUrl: string): Promise<FigureEngine> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const [res, dressed] = await Promise.all([fetch(url), fetch(shapeUrl).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)]); if (!res.ok) throw new Error('The figure did not download');
    const figure = readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer());
    return (awake = new FigureEngine(figure, dressed && readShape(dressed, figure)));
  })();
  made.catch(() => { made = null; });
  return made;
}
