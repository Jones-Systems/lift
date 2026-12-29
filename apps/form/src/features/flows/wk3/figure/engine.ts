// The one live 3D person of this flow. It plays the part of the rep that belongs to the cue on screen, once, and stops.
// Web only: imported by Reference.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { MOVES, type MoveId, type Step } from '../model';
import { CALM, PLAIN } from './look';
import { partOf, VIEW } from './poses';
import { FormRenderer } from './renderer';
import { z } from '../tokens';

export type Shown = { move: MoveId; step: Step; /** Goes up when the same step should play again. */ turn: number; still: boolean };

export class ReferenceEngine {
  readonly canvas = document.createElement('canvas');
  private readonly player: MotionPlayer; private readonly renderer: FormRenderer; private readonly watch: ResizeObserver;
  private host: HTMLElement | null = null; private shown: Shown | null = null;
  private from = 0; private to = 0; private ms = 0; private began = 0; private raf = 0;

  constructor(bin: ArrayBuffer) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' });
    this.renderer = new FormRenderer(this.canvas, readFigure(figureHeader as unknown as FigureHeader, bin), body, CALM, PLAIN);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: MOVES.length, changeMs: 0 }); this.player.pause();
    this.watch = new ResizeObserver(() => this.wake()); this.watch.observe(this.canvas);
  }

  attach(host: HTMLElement): void { this.host = host; host.append(this.canvas); this.wake(); }
  detach(host: HTMLElement): void { if (this.host !== host) return; this.host = null; this.shown = null; this.canvas.remove(); cancelAnimationFrame(this.raf); this.raf = 0; }

  show(next: Shown): void {
    const was = this.shown, part = partOf(next.move, next.step); this.shown = next;
    if (was?.move !== next.move) {
      this.player.load(EXERCISE_FILES[next.move]);
      const after = MOVES[MOVES.findIndex((m) => m.id === next.move) + 1]; if (after) window.setTimeout(() => this.player.preload(EXERCISE_FILES[after.id]), 900);
    }
    // Going on from the step before, the rep carries on from where the person is. Anything else starts its part afresh.
    const now = this.player.frame.t, carries = was?.move === next.move && was.turn === next.turn && now >= part.from - 0.35 && now <= part.to;
    this.from = next.still ? part.to : carries && now > 0 ? now : part.from; this.to = part.to;
    this.ms = next.still ? 0 : part.seconds * 1000; this.began = performance.now(); this.wake();
  }

  private wake(): void { if (!this.raf && this.host) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; if (!this.host || !this.shown || !this.renderer.ready) return;
    const k = this.ms ? Math.min(1, Math.max(0, (now - this.began) / this.ms)) : 1, t = this.from + (this.to - this.from) * k;
    // The end of a rep is its beginning, so 1 is drawn as the last moment before it.
    this.player.seek(Math.min(t, 0.9999)); this.player.advance(now); this.draw();
    if (k < 1) this.wake();
  };
  private draw(): void {
    const { player, renderer: r } = this, w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (w < 2 || h < 2) return;
    const [yaw, pitch, zoom] = VIEW[this.shown!.move];
    r.follow(player.frame); r.render(player.frame, [{ x: 0, y: 0, w, h, yaw, pitch, zoom, shift: z.side, rise: z.rise }]);
  }
}

let made: Promise<ReferenceEngine> | null = null;
/** The shared person, made on first use. A failure is not kept, so the next screen may try again. */
export function referenceEngine(url: string): Promise<ReferenceEngine> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    return new ReferenceEngine(await res.arrayBuffer());
  })();
  made.catch(() => { made = null; });
  return made;
}
