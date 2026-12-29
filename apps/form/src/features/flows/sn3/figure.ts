// The 3D person of this flow: the shared body and movements, in plain clothes, on one tone that fills the screen. It shows
// a movement twice and then stands still. Web only (WebGL2): imported by Person.web.tsx alone.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { SHOWS, type Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { MOVES, type MoveKey } from './plan';
import { clothes, ms, outOfSight } from './tokens';

export type Pose = { move: MoveKey; tone: string; /** Goes up by one for each time the movement should be shown. */ plays: number; calm: boolean; top: number; bottom: number };
/** Camera turn, height and closeness. */
const VIEW: Record<MoveKey, readonly [number, number, number]> = {
  'reverse-lunge': [1.0, 0.12, 1.0], 'calf-raise': [2.45, 0.12, 1.02], 'push-up': [0.95, 0.2, 1.04], 'lateral-raise': [0.4, 0.1, 1.04], 'bent-over-row': [1.05, 0.16, 1], 'biceps-curl': [0.6, 0.1, 1.04],
};
const REPS = 2, SPEED = 0.7, TURN_PER_PIXEL = 0.011;
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, k: number) => `#${rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * k).toString(16).padStart(2, '0')).join('')}`;
/** The mat and the backdrop take the tone of the screen, so only the person and what they hold is drawn. */
const lookOn = (tone: string): Look => ({ ...clothes, sky: [tone, tone], disc: tone, mat: tone, matEdge: tone });

export class Person {
  private readonly canvas = document.createElement('canvas'); private readonly renderer: FormRenderer; private readonly player: MotionPlayer;
  private host: HTMLElement | null = null; private pose: Pose | null = null; private yaw = 0; private raf = 0; private last = 0; private repsLeft = 0; private shown = ''; private dirty = true;
  private from: string = clothes.shadow; private to: string = clothes.shadow; private blend = 1; private drag: number | null = null; private live: (() => void) | null = null; private warm = false;

  constructor(figure: ReturnType<typeof readFigure>) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' });
    this.renderer = new FormRenderer(this.canvas, figure, body, lookOn(clothes.shadow), FRIENDLY); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.show = SHOWS.find((x) => x.id === 'tags')!; this.renderer.level.fill(-1); this.renderer.scene = 0; this.renderer.disc = [0.5, 0.5, 0];
    // No mat: the person stands on the tone itself, with only their own shadow under them.
    Object.assign(this.renderer, { matAt: () => undefined, matSize: () => [50, 50] });
    this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: MOVES.length, changeMs: 320 }); this.player.pause(); this.player.setSpeed(SPEED);
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => { this.drag = e.clientX; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (this.drag === null) return; this.yaw -= (e.clientX - this.drag) * TURN_PER_PIXEL; this.drag = e.clientX; this.wake(); });
    for (const name of ['pointerup', 'pointercancel'] as const) el.addEventListener(name, () => { this.drag = null; });
  }
  attach(host: HTMLElement, live: () => void): void { this.host = host; this.live = live; this.pose = null; host.append(this.canvas); }
  /** Works out a movement and draws it once out of sight, so the screen that shows it does not have to wait. */
  prepare(move: MoveKey): void {
    if (this.host) return;
    if (this.warm) { this.player.preload(EXERCISE_FILES[move]); return; }
    this.warm = true; const aside = document.createElement('div');
    Object.assign(aside.style, outOfSight);
    this.player.load(EXERCISE_FILES[move]);
    window.setTimeout(() => { if (this.host) return; document.body.append(aside); aside.append(this.canvas); this.paint({ move, tone: this.to, plays: 0, calm: true, top: 0, bottom: 0 }); if (!this.host) this.canvas.remove(); aside.remove(); }, 60);
  }
  detach(host: HTMLElement): void { if (this.host !== host) return; this.host = null; this.canvas.remove(); this.player.suspend(); }
  set(pose: Pose): void {
    const was = this.pose; this.pose = pose; this.player.load(EXERCISE_FILES[pose.move]);
    if (pose.tone !== this.to) { this.from = mix(this.from, this.to, this.blend); this.to = pose.tone; this.blend = was && !pose.calm ? 0 : 1; }
    if (was ? was.plays !== pose.plays : pose.plays > 0) { this.repsLeft = REPS; this.player.play(); }
    else if (was && was.move !== pose.move) { this.repsLeft = 0; this.player.pause(); this.player.seek(0); }
    const next = MOVES[(MOVES.findIndex((m) => m.id === pose.move) + 1) % MOVES.length]; window.setTimeout(() => this.player.preload(EXERCISE_FILES[next.id]), 600);
    this.wake();
  }
  private wake(): void { this.dirty = true; if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const p = this.pose; if (!this.host || !p || document.hidden || !this.renderer.ready) return;
    const dt = Math.min(100, this.last ? now - this.last : 16), f = this.player.frame, before = f.t, track = f.track; this.last = now;
    let more = this.player.advance(now);
    if (f.track && f.track.id !== this.shown) { this.shown = f.track.id; this.yaw = VIEW[f.track.id as MoveKey]?.[0] ?? 0.6; more = true; }
    if (this.player.playing && f.track === track && f.t < before) { this.repsLeft -= 1; if (this.repsLeft <= 0) { this.player.pause(); this.player.seek(0); } }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / ms.tone); more = true; }
    if (more || this.dirty) { this.dirty = false; this.paint(p); }
    if (this.live) { this.live(); this.live = null; }
    if (more || this.player.playing || f.opacity < 1 || this.player.chosen !== f.track) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };
  private paint(p: Pose): void {
    const r = this.renderer, f = this.player.frame, w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!f.track || w < 2 || h < 2) return;
    const [, pitch, zoom] = VIEW[f.track.id as MoveKey], room = Math.max(80, h - p.top - p.bottom), middle = p.top + room / 2;
    r.look = lookOn(mix(this.from, this.to, this.blend)); r.follow(f);
    const base: View = { x: 0, y: 0, w, h: room, yaw: this.yaw, pitch, zoom };
    r.render(f, [{ ...base, h, distance: r.fit(base) * h / room, rise: 0.5 - middle / h }]);
  }
}

let made: Promise<Person> | null = null;
/** The one person of the flow, made on first use. A failure is not kept, so the next screen may try again. */
export function person(url: string): Promise<Person> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    return new Person(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; });
  return made;
}
