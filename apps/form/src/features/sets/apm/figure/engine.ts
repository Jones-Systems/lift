// The one live 3D person of this set: what a camera on the floor would see. It squats while it is told to, and says when a
// rep is complete, so the count on screen follows the body. Web only: imported by Person.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { CALM, PLAIN } from './look';
import type { PersonProps } from './props';
import { FormRenderer } from './renderer';

export class PersonEngine {
  readonly canvas = document.createElement('canvas');
  private readonly player: MotionPlayer; private readonly renderer: FormRenderer;
  private host: HTMLElement | null = null; private ask: (() => PersonProps) | null = null; private raf = 0; private rep = 0;

  constructor(bin: ArrayBuffer) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    this.canvas.setAttribute('style', 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none');
    this.renderer = new FormRenderer(this.canvas, readFigure(figureHeader as unknown as FigureHeader, bin), body, CALM, PLAIN);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { changeMs: 0 }); this.player.load(EXERCISE_FILES['back-squat']); this.player.pause();
    new ResizeObserver(() => this.wake()).observe(this.canvas);
  }
  attach(host: HTMLElement, ask: () => PersonProps): void { this.host = host; this.ask = ask; host.append(this.canvas); this.player.seek(0); this.rep = this.player.frame.rep; this.wake(); }
  detach(host: HTMLElement): void { if (this.host !== host) return; this.host = null; this.ask = null; this.canvas.remove(); cancelAnimationFrame(this.raf); this.raf = 0; this.player.pause(); }
  wake(): void { if (!this.raf && this.host) this.raf = requestAnimationFrame(this.tick); }

  private readonly tick = (now: number): void => {
    this.raf = 0; const want = this.ask?.(); if (!this.host || !want || !this.renderer.ready) return;
    if (want.moving) this.player.play(); else { this.player.pause(); this.player.seek(want.at ?? 0); }
    this.player.advance(now); const f = this.player.frame;
    if (f.rep !== this.rep) { this.rep = f.rep; if (want.moving) want.onRep?.(); }
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (w > 1 && h > 1) { this.renderer.follow(f); this.renderer.render(f, [{ x: 0, y: 0, w, h, yaw: want.yaw ?? 0.95, pitch: want.pitch ?? 0.1, zoom: want.zoom ?? 1.04 }]); }
    if (want.moving) this.wake();
  };
}
let made: Promise<PersonEngine> | null = null;
export function personEngine(url: string): Promise<PersonEngine> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    return new PersonEngine(await res.arrayBuffer());
  })();
  made.catch(() => { made = null; });
  return made;
}
