// One 3D body for the whole flow, on one canvas that moves to the screen that shows it. It does one rep when asked and then
// stands still, and its clock stops with it. Web only: imported by Person.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { moveInfo, type MoveId } from '../../../../variants/d/moves';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import { showOf } from '../../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../../variants/d/body/renderer';
import { canvasCss, lookOn, personView, REP_SPEED, type Tone } from '../tokens';
import { calmCanvas } from './toneDown';

const SHAPE = { definition: 0.5, mass: -0.05 };
const PLAIN = showOf('flat');
/** Metres: a floor with no edge in sight. */
const FLOOR = 40;

export class PersonEngine {
  private readonly canvas = document.createElement('canvas');
  private readonly player: MotionPlayer; private readonly renderer: FormRenderer;
  private host: HTMLElement | null = null; private move: MoveId = 'back-squat'; private raf = 0; private rep = 0;
  constructor(bytes: ArrayBuffer) {
    Object.assign(this.canvas.style, canvasCss); calmCanvas(this.canvas);
    const figure = readFigure(figureHeader as unknown as FigureHeader, bytes), body = createBody(anatomy as unknown as AnatomyHeader);
    this.renderer = new FormRenderer(this.canvas, figure, body, lookOn('mist'), SHAPE);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.show = PLAIN; this.renderer.disc = [0, 0, -1];
    // No mat: neither the slab nor its outline in the shadow on the floor.
    Object.assign(this.renderer, { matAt: () => {}, matSize: () => [FLOOR, FLOOR] });
    this.renderer.onRestored = () => this.draw();
    this.player = new MotionPlayer(body, { changeMs: 0 }); this.player.pause(); this.player.setSpeed(REP_SPEED);
    new ResizeObserver(() => this.draw()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
  }
  attach(host: HTMLElement, move: MoveId, tone: Tone): void {
    this.host = host; this.move = move; this.renderer.look = lookOn(tone); this.player.pause(); this.player.load(EXERCISE_FILES[move]); this.player.seek(0);
    host.append(this.canvas); this.draw();
  }
  detach(host: HTMLElement): void { if (this.host !== host) return; this.host = null; this.player.pause(); this.canvas.remove(); }
  /** One rep from the start, then still. */
  play(): void { if (this.player.playing) return; this.player.seek(0); this.rep = this.player.frame.rep; this.player.play(); this.player.suspend(); this.wake(); }
  private wake(): void { if (!this.raf && this.host && this.player.playing) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; if (!this.host || document.hidden) return;
    this.player.advance(now);
    if (this.player.frame.rep > this.rep) { this.player.pause(); this.player.seek(0); }
    this.draw(); this.wake();
  };
  private draw(): void {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!this.host || w < 2 || h < 2 || !this.renderer.ready) return;
    const [yaw, pitch] = moveInfo(this.move).view, view: View = { x: 0, y: 0, w, h, yaw, pitch, zoom: personView.zoom };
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
