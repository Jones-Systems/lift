// The one 3D person of this flow. Its canvas covers the whole upper screen and never changes size; making the movement small
// only moves the picture inside it and clips the rest away. So the shrink is one smooth change, and taps beside the small
// picture reach the words underneath. Web only: imported by PersonStage.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { readFigure, type Figure, type FigureHeader } from '../../../../variants/d/body/asset';
import { PLAN, type MoveId } from '../plan';
import { lookAtShare } from '../tokens';
import { between, type Box, type Frames } from './frames';
import { FormRenderer, type View } from './renderer';
import { EVERYDAY } from './surface';

/** A pace that is easy to follow. */
const SPEED = 0.85, GLIDE_MS = 420, SIDE = Math.PI / 2;
const TURN_PER_PIXEL = 0.011, TILT_PER_PIXEL = 0.007, TAP = 6;
const CANVAS = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', pointerEvents: 'auto' } as const;
export type Showing = Readonly<{ move: MoveId; /** Play the movement, or hold the moment `at`. A null `at` holds wherever it is. */ playing: boolean; at: number | null; /** Seen square from the side. */ side: boolean; calm: boolean }>;
export type Host = { el: HTMLElement; onLive?: () => void; /** Full reps shown since `restart`. */ onReps?: (reps: number) => void; onTurn?: () => void; onTap?: () => void };
/** Whole screen pixels, so the picture and its clipped edge never leave a hairline between them. */
const snapped = (b: Box, scale: number): Box => { const at = (n: number) => Math.round(n * scale) / scale, x = at(b.x), y = at(b.y); return { ...b, x, y, w: at(b.x + b.w) - x, h: at(b.y + b.h) - y }; };
const moveOf = (id: string | undefined) => PLAN.find((m) => m.id === id) ?? PLAN[0];

export class Person {
  readonly player: MotionPlayer; private readonly renderer: FormRenderer; private readonly canvas: HTMLCanvasElement;
  private host: Host | null = null; private frames: Frames | null = null; private share = 0; private showing: Showing | null = null;
  private raf = 0; private last = 0; private dirty = true; private slow = 0; private since = 0; private told = -1;
  private yaw = 0; private pitch = 0; private goal: [number, number] | null = null; private glide: { from: number; to: number; k: number } | null = null;
  private touch: { id: number; x: number; y: number; far: number } | null = null;

  constructor(figure: Figure) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    this.canvas = document.createElement('canvas'); Object.assign(this.canvas.style, CANVAS); this.canvas.setAttribute('aria-hidden', 'true');
    this.renderer = new FormRenderer(this.canvas, figure, body, lookAtShare(0), EVERYDAY); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: PLAN.length });
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    this.gestures();
  }
  attach(host: Host): void { this.host = host; host.el.append(this.canvas); this.wake(); }
  detach(host: Host): void { if (this.host !== host) return; this.host = null; this.canvas.remove(); this.player.suspend(); }

  /** Where the picture is: 0 fills the upper screen, 1 is the small view. */
  place(frames: Frames, share: number): void { this.frames = frames; this.share = share; this.wake(); }
  show(next: Showing): void {
    const was = this.showing, changed = was?.move !== next.move; this.showing = next; this.player.setSpeed(SPEED); this.player.load(EXERCISE_FILES[next.move]);
    if (changed) {
      this.aim(next, !was || next.calm);
      // The next movement is worked out while nothing else happens, so changing to it is instant.
      const after = PLAN[(PLAN.findIndex((m) => m.id === next.move) + 1) % PLAN.length].id; window.setTimeout(() => this.player.preload(EXERCISE_FILES[after]), 600);
    } else if (was?.side !== next.side) this.aim(next, next.calm);
    if (next.playing) { this.glide = null; this.player.play(); } else {
      this.player.pause();
      // A new movement fades in on its first moment; within one movement the body moves to the moment asked for.
      if (next.at !== null && !changed && (was?.at !== next.at || was.playing)) { if (next.calm) this.player.seek(next.at); else this.glide = { from: this.player.frame.t, to: next.at, k: 0 }; }
      else if (next.at !== null && changed && !was) this.player.seek(next.at);
    }
    this.wake();
  }
  /** Starts the movement from its first moment and counts from there. */
  restart(): void { this.glide = null; this.player.seek(0); this.since = this.player.frame.rep; this.told = -1; this.wake(); }
  private aim(s: Showing, now: boolean): void {
    const [yaw, pitch] = moveOf(s.move).view, to: [number, number] = s.side ? [SIDE, 0.08] : [yaw, pitch];
    if (now) { [this.yaw, this.pitch] = to; this.goal = null; } else this.goal = to;
  }

  private wake(): void { this.dirty = true; if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host, { player } = this; if (!h || !this.showing || !this.frames || document.hidden || !this.renderer.ready) return;
    const dt = Math.min(100, this.last ? now - this.last : 16), track = player.frame.track; this.last = now;
    let more = player.advance(now);
    if (player.frame.track !== track) { this.since = player.frame.rep; this.told = -1; const { playing, at } = this.showing; if (!playing && at) player.seek(at); }
    const reps = player.frame.rep - this.since; if (reps !== this.told) { this.told = reps; h.onReps?.(reps); }
    if (this.glide) { const g = this.glide; g.k = Math.min(1, g.k + dt / GLIDE_MS); player.seek(g.from + (g.to - g.from) * (1 - (1 - g.k) ** 3)); if (g.k === 1) this.glide = null; more = true; }
    if (this.goal) {
      const [yaw, pitch] = this.goal, step = 1 - Math.exp(-dt / 120), dy = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)), dp = pitch - this.pitch;
      this.yaw += dy * step; this.pitch += dp * step; if (Math.abs(dy) + Math.abs(dp) < 0.004) this.goal = null; more = true;
    }
    if (more || this.dirty) {
      this.dirty = false; this.paint();
      // Sharpness gives way before smoothness.
      this.slow = dt > 26 ? this.slow + 1 : Math.max(0, this.slow - 0.25);
      if (this.slow > 14 && this.renderer.scale > 1) { this.renderer.scale = Math.max(1, this.renderer.scale - 0.25); this.slow = 0; }
    }
    if (h.onLive) { h.onLive(); h.onLive = undefined; }
    // A person who stands still costs nothing: the clock runs again when something changes.
    if (this.dirty || this.goal || this.glide || player.playing || player.frame.opacity < 1 || player.chosen !== player.frame.track) this.raf = requestAnimationFrame(this.tick); else player.suspend();
  };
  private paint(): void {
    const { renderer: r, player: { frame: f }, frames } = this; if (!frames || !f.track) return;
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight, b = snapped(between(frames, this.share), r.scale), room = Math.max(40, b.h - b.top - b.bottom);
    this.canvas.style.clipPath = `inset(${b.y}px ${W - b.x - b.w}px ${H - b.y - b.h}px ${b.x}px round ${b.radius}px)`;
    r.look = lookAtShare(this.share); r.follow(f);
    const base: View = { x: b.x, y: b.y, w: b.w, h: room, yaw: this.yaw, pitch: this.pitch, zoom: moveOf(f.track.id).view[2] };
    r.render(f, [{ ...base, h: b.h, distance: r.fit(base) * b.h / room, rise: 0.5 - (b.top + room / 2) / b.h }]);
  }
  /** One finger turns the person; a tap holds or plays. Only while the movement is large: the small view is a button. */
  private gestures(): void {
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => { if (this.share > 0.5) return; el.setPointerCapture(e.pointerId); this.touch = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; });
    el.addEventListener('pointermove', (e) => {
      const p = this.touch; if (p?.id !== e.pointerId) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.far += Math.abs(dx) + Math.abs(dy); if (p.far < TAP) return;
      this.host?.onTurn?.(); this.goal = null; this.yaw -= dx * TURN_PER_PIXEL; this.pitch = Math.min(0.9, Math.max(0.02, this.pitch + dy * TILT_PER_PIXEL)); this.wake();
    });
    el.addEventListener('pointerup', (e) => { const p = this.touch; if (p?.id !== e.pointerId) return; this.touch = null; if (p.far < TAP) this.host?.onTap?.(); });
    el.addEventListener('pointercancel', () => { this.touch = null; });
  }
}

let made: Promise<Person> | null = null;
/** Made on first use. A failure is not kept, so the next screen may try again. */
export function person(url: string): Promise<Person> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    const it = new Person(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer())); (window as unknown as { formPerson?: Person }).formPerson = it; return it;
  })();
  made.catch(() => { made = null; });
  return made;
}
