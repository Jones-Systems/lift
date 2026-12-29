// One 3D body for the set, on one canvas that moves to the screen that shows it. It does one rep when asked and then stands
// still, or keeps going while a part is under way. Its clock stops with it. Web only: imported by Person.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import { showOf } from '../../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../../variants/d/body/renderer';
import armReach from '../moves/arm-reach.json';
import chairStand from '../moves/chair-stand.json';
import heelRaise from '../moves/heel-raise.json';
import hipHinge from '../moves/hip-hinge.json';
import stepBack from '../moves/step-back.json';
import { canvasCss, lookOn, REP_SPEED } from '../tokens';
import type { MoveFile, PersonProps } from './props';
import { calmCanvas } from './toneDown';

const FILES: Record<MoveFile, unknown> = {
  'arm-reach': armReach, 'calf-raise': EXERCISE_FILES['calf-raise'], 'chair-stand': chairStand, 'heel-raise': heelRaise, 'hip-hinge': hipHinge, 'step-back': stepBack, 'back-squat': EXERCISE_FILES['back-squat'],
  'bench-press': EXERCISE_FILES['bench-press'], 'romanian-deadlift': EXERCISE_FILES['romanian-deadlift'], 'bent-over-row': EXERCISE_FILES['bent-over-row'],
};
/** Where the camera stands: turn, height, closeness. */
const VIEW: Record<MoveFile, readonly [number, number, number]> = {
  'arm-reach': [0.7, 0.1, 0.94], 'calf-raise': [2.4, 0.1, 1], 'chair-stand': [0.95, 0.1, 1], 'heel-raise': [2.4, 0.1, 1], 'hip-hinge': [1.15, 0.1, 1], 'step-back': [1, 0.12, 1], 'back-squat': [0.62, 0.16, 1.02],
  'bench-press': [2.55, 0.55, 1.06], 'romanian-deadlift': [2.3, 0.18, 1], 'bent-over-row': [2.3, 0.3, 1],
};
const SHAPE = { definition: 0.5, mass: -0.05 };
/** Metres: a floor with no edge in sight. */
const FLOOR = 40;
type Wanted = Pick<PersonProps, 'move' | 'back' | 'at' | 'loop' | 'empty'>;
/** The shared renderer draws a bar in 13 pieces, then a bench in 3, and the 8 pieces of its plates last. */
const BAR_PIECES = 13, BENCH_PIECES = 3;
type Pieces = { props: (track: { hasBar: boolean; bench?: unknown }, ...rest: unknown[]) => void };

export class PersonEngine {
  private readonly canvas = document.createElement('canvas');
  private readonly player: MotionPlayer; private readonly renderer: FormRenderer;
  private host: HTMLElement | null = null; private want: Wanted = { move: 'chair-stand', back: '#ffffff' }; private raf = 0; private rep = 0;
  constructor(bytes: ArrayBuffer) {
    Object.assign(this.canvas.style, canvasCss); calmCanvas(this.canvas);
    const figure = readFigure(figureHeader as unknown as FigureHeader, bytes), body = createBody(anatomy as unknown as AnatomyHeader);
    this.renderer = new FormRenderer(this.canvas, figure, body, lookOn('#ffffff'), SHAPE);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.show = showOf('flat'); this.renderer.disc = [0, 0, -1];
    // No mat: neither the slab nor its outline in the shadow on the floor.
    Object.assign(this.renderer, { matAt: () => {}, matSize: () => [FLOOR, FLOOR] });
    this.hidePlates();
    this.renderer.onRestored = () => this.draw();
    this.player = new MotionPlayer(body, { changeMs: 0 }); this.player.pause(); this.player.setSpeed(REP_SPEED);
    new ResizeObserver(() => this.draw()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
  }
  /** An empty bar is the same bar with its last pieces, the plates, not drawn. The shared renderer has no switch for it. */
  private hidePlates(): void {
    const gl = this.canvas.getContext('webgl2'), pieces = this.renderer as unknown as Pieces, all = pieces.props.bind(this.renderer); if (!gl) return;
    pieces.props = (track, ...rest) => {
      if (!this.want.empty || !track.hasBar) { all(track, ...rest); return; }
      const keep = BAR_PIECES + (track.bench ? BENCH_PIECES : 0), draw = gl.drawElements.bind(gl); let n = 0;
      gl.drawElements = (...piece) => { n += 1; if (n <= keep) draw(...piece); };
      try { all(track, ...rest); } finally { gl.drawElements = draw; }
    };
  }
  attach(host: HTMLElement, want: Wanted): void {
    this.host = host; this.want = want; this.renderer.look = lookOn(want.back);
    this.player.pause(); this.player.load(FILES[want.move]); this.player.seek(want.at ?? 0);
    host.append(this.canvas); this.draw(); if (want.loop) this.play();
  }
  detach(host: HTMLElement): void { if (this.host !== host) return; this.host = null; this.player.pause(); this.canvas.remove(); }
  /** One rep from the start, then still. */
  play(): void { if (this.player.playing) return; this.player.seek(0); this.rep = this.player.frame.rep; this.player.play(); this.player.suspend(); this.wake(); }
  private wake(): void { if (!this.raf && this.host && this.player.playing) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; if (!this.host || document.hidden) return;
    this.player.advance(now);
    if (this.player.frame.rep > this.rep && !this.want.loop) { this.player.pause(); this.player.seek(this.want.at ?? 0); }
    this.draw(); this.wake();
  };
  private draw(): void {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!this.host || w < 2 || h < 2 || !this.renderer.ready) return;
    const [yaw, pitch, zoom] = VIEW[this.want.move], view: View = { x: 0, y: 0, w, h, yaw, pitch, zoom };
    this.renderer.follow(this.player.frame); this.renderer.level.fill(-1); this.renderer.render(this.player.frame, [view]);
  }
}

let made: Promise<PersonEngine> | null = null;
/** Made on first use. A failure is not kept, so a later screen may try again. */
export function personEngine(url: string): Promise<PersonEngine> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const response = await fetch(url); if (!response.ok) throw new Error('The figure did not download');
    return new PersonEngine(await response.arrayBuffer());
  })();
  made.catch(() => { made = null; });
  return made;
}
