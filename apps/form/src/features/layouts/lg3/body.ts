// One live 3D body for these ten versions, on one canvas that moves to whichever screen shows it. It uses the shared
// movement engine and the renderer of Open Mat 3D, in calmer clothes and with nothing behind it but the page's own color.
// Web only: imported by figure.web.tsx alone.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import type { Look } from '../../../variants/d/body/looks';
import { SHOWS } from '../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../variants/d/body/renderer';
import { moveInfo, type MoveId } from '../../../variants/d/moves';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import type { PersonProps } from './figure.types';
import { clothes, mix } from './tokens';

/** Done on the floor, so wider than it is high. */
export const lying = (move: MoveId): boolean => move === 'push-up';
const SPEED = 0.72, /** Share of a rep a second, on the way to a cue's moment. */ SEEK = 0.42;
const css = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' } as const;
/** The canvas reads its ground from the page: "rgb(11, 90, 75)" to hex. */
const hexOf = (rgb: string): string => { const n = rgb.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [252, 251, 247]; return `#${n.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`; };

export class StageBody {
  private readonly renderer: FormRenderer; private readonly player: MotionPlayer; private readonly canvas = document.createElement('canvas');
  private el: HTMLElement | null = null; private o: PersonProps | null = null; private raf = 0; private last = 0; private live: (() => void) | null = null; private ground = ''; private until = 0; private yaw = 0; private spin = 0; private drag: number | null = null; private mark = -1;
  /** Where the camera is now. It eases to where the page asks for it. */ private cam: { zoom: number; shift: number; turn: number; top: number; bottom: number } | null = null;

  constructor(bin: ArrayBuffer) {
    const body = createBody(anatomy as unknown as AnatomyHeader), figure = readFigure(figureHeader as unknown as FigureHeader, bin); Object.assign(this.canvas.style, css);
    this.renderer = new FormRenderer(this.canvas, figure, body, this.look('#fcfbf7'), { definition: 0.75, mass: -0.1 }); this.renderer.show = SHOWS[2]; this.renderer.level.fill(-1); this.renderer.disc = [0.5, 0.4, 0];
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.player = new MotionPlayer(body, { cache: 5, changeMs: 360 }); this.player.setSpeed(SPEED); this.renderer.onRestored = () => this.wake();
    new ResizeObserver(() => this.wake()).observe(this.canvas); document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    this.canvas.addEventListener('pointerdown', (e) => { this.drag = e.clientX; this.canvas.setPointerCapture(e.pointerId); }); const done = () => { this.drag = null; };
    this.canvas.addEventListener('pointermove', (e) => { if (this.drag === null) return; this.spin -= (e.clientX - this.drag) * 0.011; this.drag = e.clientX; this.wake(); }); this.canvas.addEventListener('pointerup', done); this.canvas.addEventListener('pointercancel', done);
  }
  /** The person's clothes stay the same. Floor and sky are shades of the screen's color. */
  private look(bg: string): Look { return { ...clothes, sky: [bg, bg], disc: mix(bg, '#ffffff', 0.6), mat: mix(bg, '#193d38', 0.045), matEdge: mix(bg, '#193d38', 0.1) }; }
  attach(el: HTMLElement, o: PersonProps, live: () => void): void { this.el = el; this.live = live; el.append(this.canvas); this.spin = 0; this.cam = null; this.apply(o, true); }
  detach(el: HTMLElement): void { if (this.el !== el) return; this.canvas.remove(); this.el = null; }
  update(el: HTMLElement, o: PersonProps): void { if (this.el === el) this.apply(o, false); }
  private apply(o: PersonProps, arrived: boolean): void {
    const was = this.o; this.o = o; this.until = performance.now() + 1000; this.player.load(EXERCISE_FILES[o.move]);
    if (was?.move !== o.move) this.spin = 0;
    if (o.run === 'once') { if (arrived || !was || was.move !== o.move || was.run !== 'once' || was.again !== o.again) this.start(o); } else { this.player.pause(); if (arrived || o.calm) this.player.seek(o.at ?? 0); }
    this.wake();
  }
  private start(o: PersonProps): void { if (o.calm && !o.again) { this.player.pause(); this.player.seek(moveInfo(o.move).stills[1]); return; } if (this.player.chosen?.id === this.player.frame.track?.id) this.player.seek(0); this.player.play(); }
  private wake(): void { if (!this.raf && this.el) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const o = this.o, el = this.el, p = this.player; if (!o || !el || document.hidden) return;
    const dt = Math.min(100, this.last ? now - this.last : 16) / 1000; this.last = now; const rep = p.frame.rep; p.advance(now); let more = p.frame.opacity < 1 || now < this.until || p.chosen?.id !== p.frame.track?.id;
    if (o.run === 'once' && p.playing && p.frame.track?.id === o.move && p.frame.rep > rep) { p.pause(); p.seek(0); more = true; }
    if (o.run === 'hold' && p.frame.opacity === 1 && p.frame.track?.id === o.move) { const gap = (o.at ?? 0) - p.frame.t; if (Math.abs(gap) > 0.002) { p.seek(p.frame.t + Math.sign(gap) * Math.min(Math.abs(gap), SEEK * dt)); more = true; } }
    const goal = { zoom: o.zoom ?? 1, shift: o.shift ?? 0, turn: o.turn ?? 0, top: o.top ?? 0, bottom: o.bottom ?? 0 }, cam = (this.cam ??= { ...goal }), k = o.calm ? 1 : 1 - Math.exp(-dt / 0.2);
    for (const key of Object.keys(goal) as (keyof typeof goal)[]) { const gap = goal[key] - cam[key]; cam[key] = Math.abs(gap) < 0.002 ? goal[key] : cam[key] + gap * k; if (cam[key] !== goal[key]) more = true; }
    if (o.marks && o.onMark && o.run === 'once' && p.playing) { const passed = o.marks.reduce((n, at, i) => (p.frame.t >= at - 0.08 ? i : n), 0); if (passed !== this.mark) { this.mark = passed; o.onMark(passed); } } else this.mark = -1;
    this.paint(o, el); if (this.live) { this.live(); this.live = null; }
    if (more || p.playing || this.drag !== null) this.raf = requestAnimationFrame(this.tick); else p.suspend();
  };
  private paint(o: PersonProps, el: HTMLElement): void {
    const r = this.renderer, f = this.player.frame, W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (!f.track || W < 2 || H < 2) return;
    const ground = hexOf(getComputedStyle(el).backgroundColor); if (ground !== this.ground) { this.ground = ground; r.look = this.look(ground); }
    r.follow(f); const [yaw, pitch, zoom] = moveInfo(f.track.id as MoveId).view, c = this.cam ?? { zoom: 1, shift: 0, turn: 0, top: 0, bottom: 0 }, room = Math.max(80, H - c.top - c.bottom), middle = c.top + room / 2; this.yaw = yaw + c.turn + this.spin;
    if (o.run === 'pair' && f.track.id === o.move) return this.pair(o, W, H, pitch, zoom);
    const flat: View = { x: 0, y: 0, w: W, h: room, yaw: this.yaw, pitch, zoom: zoom * c.zoom }; r.render(f, [{ ...flat, h: H, distance: r.fit(flat) * H / room, rise: 0.5 - middle / H, shift: c.shift }]);
  }
  /** Two still moments next to each other, or one above the other for a movement on the floor. */
  private pair(o: PersonProps, W: number, H: number, pitch: number, zoom: number): void {
    const low = lying(o.move), w = low ? W : W / 2, h = low ? H / 2 : H, p = this.player;
    moveInfo(o.move).stills.forEach((at, i) => { p.seek(at); this.renderer.render(p.frame, [{ x: low ? 0 : i * w, y: low ? i * h : 0, w, h, yaw: this.yaw, pitch, zoom: zoom * (o.zoom ?? 1) }]); });
  }
}

let made: Promise<StageBody> | null = null;
export function stageBody(url: string): Promise<StageBody> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const file = await fetch(url); if (!file.ok) throw new Error('The figure did not download'); return new StageBody(await file.arrayBuffer());
  })();
  made.catch(() => { made = null; });
  return made;
}
