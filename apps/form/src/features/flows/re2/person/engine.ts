// One live 3D person for this flow, kept between screens so the two-megabyte figure loads once. It shows a movement twice
// when asked and then stands still. Web only: imported by Person.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import { FormRenderer } from '../../../../variants/d/body/renderer';
import { SHOWS } from '../../../../variants/d/body/looks';
import { moveInfo } from '../../../../variants/d/moves';
import type { Move } from '../model';
import { LOOK } from '../tokens';
import { calmShader, SHAPE } from './calm';

const REPS = 2, SPEED = 0.8;

export class PersonEngine {
  readonly canvas = document.createElement('canvas');
  private readonly player: MotionPlayer; private readonly renderer: FormRenderer;
  private raf = 0; private move: Move | null = null; private left = 0; private rep = 0; private stopped?: () => void;

  constructor(figure: ReturnType<typeof readFigure>) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', visibility: 'hidden' });
    const r = this.renderer = new FormRenderer(this.canvas, figure, body, LOOK, SHAPE);
    // No muscle colours, no disc and no mat: a person on a plain floor.
    r.level.fill(-1); r.show = SHOWS.find((s) => s.flat)!; r.disc = [0.5, 0.5, 0]; r.scale = Math.min(2, window.devicePixelRatio || 1);
    r['matAt'] = () => undefined; r['matSize'] = () => [20, 20];
    const program = r['program'].bind(r); r['program'] = (id, vs, fs) => program(id, calmShader(vs), calmShader(fs));
    r.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 6 }); this.player.pause();
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
  }
  /** Draws at once, so moving to another screen never shows an empty frame. */
  attach(el: HTMLElement, move: Move): void { el.append(this.canvas); this.set(move); this.player.advance(performance.now()); this.paint(); }
  detach(el: HTMLElement): void { if (this.canvas.parentElement === el) { this.canvas.remove(); this.move = null; this.player.pause(); } }
  set(move: Move): void {
    if (this.move !== move) { this.player.pause(); this.left = 0; this.player.load(EXERCISE_FILES[move]); }
    this.move = move; this.wake();
  }
  show(done: () => void): void { this.left = REPS; this.rep = this.player.frame.rep; this.stopped = done; this.player.play(); this.wake(); }
  /** Holds one moment of the movement, for someone who has asked for less motion. */
  hold(t: number): void { this.left = 0; this.player.pause(); this.player.seek(t); this.wake(); }

  private wake(): void { if (!this.raf && this.move) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; const { move } = this, p = this.player; if (!move || document.hidden) return;
    p.advance(now);
    if (this.left && p.frame.track?.id === move && p.frame.rep !== this.rep) {
      this.rep = p.frame.rep; this.left -= 1;
      if (!this.left) { p.pause(); p.seek(0); this.stopped?.(); this.stopped = undefined; }
    }
    this.paint();
    if (this.left || p.frame.opacity < 1 || p.frame.track?.id !== move) this.raf = requestAnimationFrame(this.tick); else p.suspend();
  };
  private paint(): void {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight, f = this.player.frame; if (!f.track || W < 2 || H < 2) return;
    const [yaw, pitch, zoom] = moveInfo(f.track.id as Move).view, r = this.renderer; r.follow(f);
    r.render(f, [{ x: 0, y: 0, w: W, h: H, yaw, pitch, zoom }]);
    this.canvas.style.visibility = 'visible';
  }
}

let made: Promise<PersonEngine> | null = null;
export function person(url: string): Promise<PersonEngine> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    return new PersonEngine(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; });
  return made;
}
