// The one live 3D body of these ten versions. It is the app's own figure, drawn on a see-through canvas so the screen's
// colour, and even a number, can stand behind it. Web only: imported by Body.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import type { Look, Show } from '../../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../../variants/d/body/surface';
import { moveInfo } from '../../../../variants/d/moves';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import type { MoveId } from '../model';
import { bodyLook, ms } from '../tokens';
import type { BodyProps } from './props';

export type Host = { el: HTMLElement; props: BodyProps; onLive?: () => void };
/** An easy pace to follow. */
const SPEED = 0.62, REPS = 2;
/** A rep that answers a tap is quicker, about as long as a real one. */
const QUICK = 1.15;
const TURN = 0.011, TILT = 0.006;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const hexes = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a: string, b: string, k: number) => { const x = hexes(a), y = hexes(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };

/**
 * The renderer paints a backdrop first. Here the screen itself is the backdrop, so that one layer is made see-through:
 * the context is created with transparency, and the backdrop's cover is always 0.
 */
function seeThrough(canvas: HTMLCanvasElement): void {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This browser cannot draw 3D');
  const covers = new Set<WebGLUniformLocation>(), find = gl.getUniformLocation.bind(gl), one = gl.uniform1f.bind(gl);
  gl.getUniformLocation = (program, name) => { const at = find(program, name); if (at && name === 'uCover') covers.add(at); return at; };
  gl.uniform1f = (at, x) => one(at, at && covers.has(at) ? 0 : x);
  gl.blendFunc = (from, to) => (from === gl.SRC_ALPHA ? gl.blendFuncSeparate(from, to, gl.ONE, to) : gl.blendFuncSeparate(from, to, from, to));
}

function lookFor(p: BodyProps): Look {
  const main = p.muscles ?? bodyLook.top, { rim = '#e6eff5', ...tint } = p.tint ?? {};
  return { ...bodyLook, ...tint, sky: ['#000000', '#000000'], disc: rim, mat: p.mat, matEdge: mix(p.mat, bodyLook.shadow, 0.16), main: [main, main, main], help: [main, main, main], halo: [main, main], shade: p.shade };
}

export class BodyEngine {
  private readonly canvas = document.createElement('canvas');
  private readonly renderer: FormRenderer; private readonly player: MotionPlayer;
  private hosts: Host[] = []; private raf = 0; private last = 0; private dirty = true; private shown = ''; private stopAt = 0; private until = 0;
  private from: Look | null = null; private to: Look | null = null; private blend = 1;
  private yaw = 0; private pitch = 0; private view = ''; private touch: [number, number] | null = null;

  constructor(bin: ArrayBuffer) {
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab' });
    seeThrough(this.canvas);
    const body = createBody(anatomy as unknown as AnatomyHeader), blank = lookFor({ move: 'back-squat', mode: 'hold', mat: '#ffffff', shade: 0, calm: true });
    this.renderer = new FormRenderer(this.canvas, readFigure(figureHeader as unknown as FigureHeader, bin), body, blank, FRIENDLY);
    this.renderer.disc = [0, 0, -1]; this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 4 });
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    this.canvas.addEventListener('pointerdown', (e) => { this.touch = [e.clientX, e.clientY]; });
    this.canvas.addEventListener('pointermove', (e) => { if (!this.touch || !e.buttons) return; this.yaw -= (e.clientX - this.touch[0]) * TURN; this.pitch = clamp(this.pitch + (e.clientY - this.touch[1]) * TILT, 0.02, 0.9); this.touch = [e.clientX, e.clientY]; this.wake(); });
    for (const end of ['pointerup', 'pointercancel', 'pointerleave']) this.canvas.addEventListener(end, () => { this.touch = null; });
  }
  attach(host: Host): void { this.hosts.push(host); host.el.append(this.canvas); this.apply(true); }
  detach(host: Host): void { this.hosts = this.hosts.filter((h) => h !== host); const top = this.hosts[this.hosts.length - 1]; if (top) { top.el.append(this.canvas); this.apply(true); } else this.canvas.remove(); }
  update(host: Host, props: BodyProps): void { host.props = props; if (this.hosts[this.hosts.length - 1] === host) this.apply(false); }

  private apply(arrived: boolean): void {
    const h = this.hosts[this.hosts.length - 1]; if (!h) return; const p = h.props, info = moveInfo(p.move);
    const next = lookFor(p); if (!this.to || arrived || p.calm) { this.from = this.to = next; this.blend = 1; } else if (JSON.stringify(next) !== JSON.stringify(this.to)) { this.from = this.now(); this.to = next; this.blend = 0; }
    const view = (p.view ?? info.view).join(); if (view !== this.view || arrived) { [this.yaw, this.pitch] = p.view ?? info.view; this.view = view; }
    const key = `${p.move}:${p.mode}:${p.again ?? 0}:${p.calm}`;
    if (key !== this.shown) {
      this.shown = key; const same = this.player.frame.track?.id === p.move; this.player.load(EXERCISE_FILES[p.move]); this.player.setSpeed(p.mode === 'once' ? QUICK : SPEED);
      this.stopAt = info.stills[1]; if (p.mode !== 'once') this.until = (same ? this.player.frame.rep : 0) + REPS - 1;
      if (p.mode === 'show' && !p.calm) { if (same) { this.player.seek(0); this.until = this.player.frame.rep + REPS - 1; } this.player.play(); }
      else if (p.mode === 'once' && !p.calm && p.again && same) { this.until = Math.max(this.until, this.player.frame.rep) + 1; if (!this.player.playing) { this.player.seek(0); this.until = this.player.frame.rep + 1; } this.player.play(); }
      else { this.player.pause(); this.player.seek(p.mode === 'stand' || p.mode === 'once' ? 0 : info.stills[1]); }
    }
    const show: Show = { id: 'plain', name: 'Plain', flat: true, solid: p.muscles ? 0.62 : 0 }; this.renderer.show = show; this.renderer.level.fill(p.muscles ? 1 : -1);
    this.wake();
  }
  private now(): Look {
    const a = this.from!, b = this.to!, k = this.blend; if (k >= 1) return b;
    return { ...b, mat: mix(a.mat, b.mat, k), matEdge: mix(a.matEdge, b.matEdge, k), top: mix(a.top, b.top, k), shorts: mix(a.shorts, b.shorts, k), shade: a.shade + (b.shade - a.shade) * k };
  }
  private wake(): void { this.dirty = true; if (!this.raf && this.hosts.length) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (time: number): void => {
    this.raf = 0; const h = this.hosts[this.hosts.length - 1]; if (!h || document.hidden || !this.renderer.ready) return;
    const p = h.props, dt = Math.min(100, this.last ? time - this.last : 16), f = this.player.frame; this.last = time;
    let more = this.player.advance(time);
    if (this.player.playing && p.mode === 'show' && f.rep >= this.until && f.t >= this.stopAt) { this.player.pause(); this.player.seek(this.stopAt); more = true; }
    if (this.player.playing && p.mode === 'once' && f.rep >= this.until) { this.player.pause(); this.player.seek(0); more = true; }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / ms.wash); more = true; }
    if (more || this.dirty) { this.dirty = false; this.paint(p); }
    if (h.onLive) { h.onLive(); h.onLive = undefined; }
    if (more || this.player.playing || f.opacity < 1) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };
  private paint(p: BodyProps): void {
    const f = this.player.frame, W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (!f.track || W < 2 || H < 2) return;
    const { top = 0, bottom = 0, left = 0, right = 0 } = p, room = Math.max(60, H - top - bottom), wide = Math.max(60, W - left - right), zoom = (p.view ?? moveInfo(f.track.id as MoveId).view)[2];
    this.renderer.look = this.now(); this.renderer.follow(f);
    const base: View = { x: 0, y: 0, w: wide, h: room, yaw: this.yaw, pitch: this.pitch, zoom }, view: View = { ...base, w: W, h: H, distance: this.renderer.fit(base) * H / room, rise: 0.5 - (top + room / 2) / H, shift: (left + wide / 2) / W - 0.5 };
    this.renderer.render(f.opacity < 1 ? { ...f, opacity: 1 } : f, [view]); this.canvas.style.opacity = String(f.opacity);
  }
}

let made: Promise<BodyEngine> | null = null;
/** The shared body, made on first use. A failure is not kept, so the next screen may try again. */
export function bodyEngine(url: string): Promise<BodyEngine> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download'); return new BodyEngine(await res.arrayBuffer());
  })();
  made.catch(() => { made = null; });
  return made;
}
