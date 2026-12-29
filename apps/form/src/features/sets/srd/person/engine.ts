// One live 3D person for this set, kept between screens so the two-megabyte figure loads once. It moves to a moment of the
// hinge and stands still there, or does five slow hinges when asked. Web only: imported by Person.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import { SHOWS } from '../../../../variants/d/body/looks';
import { FormRenderer } from '../../../../variants/d/body/renderer';
import { ms, PERSON } from '../tokens';
import { calmShader, SHAPE } from './calm';

const REPS = 5, SPEED = 0.7, SIDE = Math.PI / 2 + 0.12, PITCH = 0.08, ZOOM = 1.02;
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

export class PersonEngine {
  readonly canvas = document.createElement('canvas');
  private readonly player: MotionPlayer; private readonly renderer: FormRenderer;
  private raf = 0; private here = false; private t = 0; private yaw = SIDE;
  private move: { from: number; to: number; start: number } | null = null; private spin: { from: number; to: number; start: number } | null = null;
  private bar = true; private left = 0; private rep = 0; private counted?: (n: number) => void;

  constructor(figure: ReturnType<typeof readFigure>) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', visibility: 'hidden' });
    const r = this.renderer = new FormRenderer(this.canvas, figure, body, PERSON, SHAPE);
    // No muscle colours, no disc and no mat: a person on a plain floor.
    r.level.fill(-1); r.show = SHOWS.find((s) => s.flat)!; r.disc = [0.5, 0.5, 0]; r.scale = Math.min(2, window.devicePixelRatio || 1);
    r['matAt'] = () => undefined; r['matSize'] = () => [20, 20];
    const program = r['program'].bind(r); r['program'] = (id, vs, fs) => program(id, calmShader(vs), calmShader(fs));
    // Practice reps are done without weight, so the person puts the bar away too.
    const props = r['props'].bind(r); r['props'] = (...a) => { if (this.bar) props(...a); };
    r.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 2 }); this.player.setSpeed(SPEED); this.player.load(EXERCISE_FILES['romanian-deadlift']); this.player.pause();
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
  }
  attach(el: HTMLElement, at: number, turn: number): void { el.append(this.canvas); this.here = true; this.t = at; this.yaw = SIDE + turn * Math.PI / 2; this.move = this.spin = null; this.player.pause(); this.player.seek(at); this.wake(); }
  detach(el: HTMLElement): void { if (this.canvas.parentElement !== el) return; this.canvas.remove(); this.here = false; this.left = 0; this.player.pause(); }
  hold(bar: boolean): void { if (this.bar !== bar) { this.bar = bar; this.wake(); } }
  to(at: number, still: boolean): void {
    this.left = 0; this.player.pause(); const from = this.t > 0.9 && at < 0.5 ? 0 : this.t;
    this.move = still ? null : { from, to: at, start: 0 }; if (still) this.t = at; this.wake();
  }
  turn(quarters: number, still: boolean): void { const to = SIDE + quarters * Math.PI / 2; this.spin = still ? null : { from: this.yaw, to, start: 0 }; if (still) this.yaw = to; this.wake(); }
  reps(counted: (n: number) => void): void { this.move = null; this.player.seek(0); this.left = REPS; this.rep = this.player.frame.rep; this.counted = counted; this.player.play(); this.wake(); }

  private wake(): void { if (!this.raf && this.here) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; const p = this.player; if (!this.here || document.hidden) return;
    let more = false;
    if (this.spin) { this.spin.start ||= now; const x = Math.min(1, (now - this.spin.start) / ms.pose); this.yaw = this.spin.from + (this.spin.to - this.spin.from) * ease(x); if (x < 1) more = true; else this.spin = null; }
    if (this.left) {
      p.advance(now); this.t = p.frame.t; more = true;
      if (p.frame.rep !== this.rep) { this.rep = p.frame.rep; this.left -= 1; this.counted?.(REPS - this.left); if (!this.left) { p.pause(); p.seek(0); this.t = 0; } }
    } else {
      if (this.move) { this.move.start ||= now; const x = Math.min(1, (now - this.move.start) / ms.pose); this.t = this.move.from + (this.move.to - this.move.from) * ease(x); if (x < 1) more = true; else this.move = null; }
      p.seek(this.t); if (p.advance(now)) more = true;
    }
    this.paint();
    if (more || p.frame.opacity < 1 || !p.frame.track) this.raf = requestAnimationFrame(this.tick); else p.suspend();
  };
  private paint(): void {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight, f = this.player.frame; if (!f.track || W < 2 || H < 2) return;
    const r = this.renderer; r.follow(f); r.render(f, [{ x: 0, y: 0, w: W, h: H, yaw: this.yaw, pitch: PITCH, zoom: ZOOM }]);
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
