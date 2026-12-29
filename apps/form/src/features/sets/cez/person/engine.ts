// The one live 3D person of these versions. It shows a movement twice, then stands still until asked again. Web only:
// imported by Live.web.tsx alone. The renderer and the body's surface come from the workout flows.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { readFigure, type Figure, type FigureHeader } from '../../../../variants/d/body/asset';
import type { MoveId } from '../model';
import { FormRenderer, type View } from './renderer';
import { EVERYDAY } from './surface';
import { lookOn } from './tokens';

/** Where the camera stands for each movement: turn, height, closeness. */
const VIEW: Record<MoveId, readonly [number, number, number]> = { 'back-squat': [0.62, 0.14, 1.02], 'bench-press': [2.55, 0.5, 1.04], 'push-up': [0.86, 0.18, 1.04] };
const SPEED = 0.85, REPS = 2;
const CANVAS = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' } as const;

export class Person {
  readonly player: MotionPlayer; private readonly renderer: FormRenderer; private readonly canvas: HTMLCanvasElement;
  private host: HTMLElement | null = null; private onLive: (() => void) | null = null; private move: MoveId = 'back-squat';
  private raf = 0; private dirty = true; private since = 0; private last = 0; private slow = 0;
  constructor(figure: Figure) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    this.canvas = document.createElement('canvas'); Object.assign(this.canvas.style, CANVAS); this.canvas.setAttribute('aria-hidden', 'true');
    this.renderer = new FormRenderer(this.canvas, figure, body, lookOn('#fcfbf7'), EVERYDAY); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: Object.keys(VIEW).length }); this.player.setSpeed(SPEED);
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
  }
  attach(host: HTMLElement, move: MoveId, paper: string, onLive: () => void): void { this.host = host; this.onLive = onLive; host.append(this.canvas); this.show(move, paper); this.again(); }
  detach(host: HTMLElement): void { if (this.host !== host) return; this.host = null; this.canvas.remove(); this.player.pause(); this.player.suspend(); }
  show(move: MoveId, paper: string): void { const changed = move !== this.move; this.move = move; this.renderer.look = lookOn(paper); this.player.load(EXERCISE_FILES[move]); if (changed) this.again(); this.wake(); }
  /** Two more reps from the first moment. */
  again(): void { this.player.seek(0); this.since = this.player.frame.rep; this.player.play(); this.wake(); }
  private wake(): void { this.dirty = true; if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const { player, renderer: r } = this; if (!this.host || document.hidden) return;
    if (!r.ready) { this.raf = requestAnimationFrame(this.tick); return; }
    const dt = this.last ? now - this.last : 16, track = player.frame.track; this.last = now;
    const more = player.advance(now); if (player.frame.track !== track) this.since = player.frame.rep;
    if (player.playing && player.frame.rep - this.since >= REPS) { player.pause(); player.seek(0); this.dirty = true; }
    if (more || this.dirty) {
      this.dirty = false; this.paint();
      // Sharpness gives way before smoothness.
      this.slow = dt > 26 ? this.slow + 1 : Math.max(0, this.slow - 0.25); if (this.slow > 14 && r.scale > 1) { r.scale = Math.max(1, r.scale - 0.25); this.slow = 0; }
    }
    if (player.frame.track && this.onLive) { this.onLive(); this.onLive = null; }
    // A person who stands still costs nothing.
    if (this.dirty || player.playing || player.frame.opacity < 1 || player.chosen !== player.frame.track) this.raf = requestAnimationFrame(this.tick); else player.suspend();
  };
  private paint(): void {
    const { renderer: r, player: { frame: f } } = this, w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!f.track || w < 2 || h < 2) return;
    const [yaw, pitch, zoom] = VIEW[f.track.id as MoveId] ?? VIEW[this.move], base: View = { x: 0, y: 0, w, h, yaw, pitch, zoom };
    r.follow(f); r.render(f, [{ ...base, distance: r.fit(base), rise: 0 }]);
  }
}

let made: Promise<Person> | null = null;
/** Made on first use. A failure is not kept, so the next screen may try again. */
export function person(url: string): Promise<Person> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    return new Person(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; });
  return made;
}
