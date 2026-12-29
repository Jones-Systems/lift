// The app's 3D person, in plain clothes on a plain floor: no scenery, no muscle colours. It shows a movement twice, then
// stands still. One body and one canvas, borrowed by whichever picture is on screen. Web only: imported by Figure.web.tsx.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { showOf } from '../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { look } from './tokens';

const REPS = 2, SPEED = 0.6;
type File = Record<string, unknown>;
const file = (id: string) => EXERCISE_FILES[id] as File;
/** The same movement with dumbbells held at the sides, or with nothing in the hands. */
const atSides = (id: string, kind: 'dumbbells' | 'none', more: File = {}): File => ({ ...file(id), hands: { mode: 'sides' }, root: { mode: 'stand', over: 'balance' }, load: { kind, share: kind === 'none' ? 0 : 0.25 }, elbows: [[0, 0, -1], [0, 0, -1]], ...more });
const squatPose = file('back-squat').pose as File, hingePose = file('romanian-deadlift').pose as File;
type Shown = { file: File; /** Turn, height and closeness of the camera. */ view: readonly [number, number, number]; /** The moment that explains it best when nothing moves. */ still: number };
const SHOWN: Record<string, Shown> = {
  'back-squat': { file: file('back-squat'), view: [0.62, 0.16, 1.02], still: 0.45 },
  'dumbbell-squat': { file: atSides('back-squat', 'dumbbells', { id: 'dumbbell-squat', pose: { ...squatPose, wrist: 15, retract: 4, elevate: 0 } }), view: [0.75, 0.14, 1.04], still: 0.45 },
  'dumbbell-rdl': { file: atSides('romanian-deadlift', 'dumbbells', { id: 'dumbbell-rdl', pose: hingePose }), view: [1.25, 0.14, 1.02], still: 0.5 },
  'bench-press': { file: file('bench-press'), view: [2.55, 0.5, 1.06], still: 0.5 },
  'barbell-row': { file: file('bent-over-row'), view: [1.1, 0.2, 1], still: 0.45 },
  'push-up': { file: file('push-up'), view: [0.86, 0.2, 1.06], still: 0.5 },
  'reverse-lunge': { file: file('reverse-lunge'), view: [1, 0.14, 1.02], still: 0.5 },
  'body-lunge': { file: atSides('reverse-lunge', 'none', { id: 'body-lunge' }), view: [1, 0.14, 1.02], still: 0.5 },
  'calf-raise': { file: file('calf-raise'), view: [0.9, 0.1, 1.04], still: 0.42 },
  'body-calf-raise': { file: atSides('calf-raise', 'none', { id: 'body-calf-raise' }), view: [0.9, 0.1, 1.04], still: 0.42 },
  'biceps-curl': { file: file('biceps-curl'), view: [0.6, 0.12, 1.06], still: 0.45 },
  'lateral-raise': { file: file('lateral-raise'), view: [0.45, 0.12, 1.06], still: 0.42 },
};
export const canShow = (move: string): boolean => move in SHOWN;

export class Person {
  private readonly canvas = document.createElement('canvas'); private readonly renderer: FormRenderer; private readonly player: MotionPlayer;
  private host: HTMLElement | null = null; private raf = 0; private move = ''; private readonly resize: ResizeObserver;

  constructor(bytes: ArrayBuffer) {
    const body = createBody(anatomy as unknown as AnatomyHeader), figure = readFigure(figureHeader as unknown as FigureHeader, bytes);
    Object.assign(this.canvas.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', display: 'block' });
    this.renderer = new FormRenderer(this.canvas, figure, body, look, FRIENDLY);
    // The exercise mat is left out: here the person stands on a plain floor, all of it at one level.
    const parts = this.renderer as unknown as { matAt: () => void; matSize: () => [number, number] }; parts.matAt = () => {}; parts.matSize = () => [99, 99];
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.show = showOf('flat'); this.renderer.level.fill(-1); this.renderer.disc = [0.5, 0.5, 0]; this.renderer.scene = 0;
    this.player = new MotionPlayer(body, { cache: 6, changeMs: 0 }); this.player.setSpeed(SPEED);
    this.renderer.onRestored = () => this.wake();
    this.resize = new ResizeObserver(() => this.wake()); this.resize.observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
  }
  /** Shows a movement in `host`: two calm reps, or one still moment. */
  show(host: HTMLElement, move: string, play: boolean): void {
    if (this.host !== host) { this.host = host; host.append(this.canvas); }
    if (move !== this.move) { this.player.load(SHOWN[move].file); this.move = move; }
    if (play) { this.player.seek(0); this.stopAt = this.player.frame.rep + REPS; this.player.play(); } else { this.player.pause(); this.player.seek(SHOWN[move].still); }
    this.wake();
  }
  leave(host: HTMLElement): void { if (this.host !== host) return; this.canvas.remove(); this.host = null; this.player.suspend(); cancelAnimationFrame(this.raf); this.raf = 0; }
  private stopAt = REPS;
  private wake(): void { if (!this.raf && this.host) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; if (!this.host || document.hidden || !this.renderer.ready) return;
    this.player.advance(now); const f = this.player.frame, r = this.renderer, w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (this.player.playing && f.rep >= this.stopAt) { this.player.pause(); this.player.seek(0); this.wake(); }
    if (f.track && w > 1 && h > 1) {
      const [yaw, pitch, zoom] = SHOWN[this.move].view, base: View = { x: 0, y: 0, w, h, yaw, pitch, zoom };
      r.follow(f); r.level.fill(-1); r.render(f, [{ ...base, distance: r.fit(base) }]);
    }
    if (this.player.playing) this.wake(); else this.player.suspend();
  };
}

let made: Promise<Person> | null = null;
export function person(url: string): Promise<Person> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download'); return new Person(await res.arrayBuffer());
  })();
  made.catch(() => { made = null; });
  return made;
}
