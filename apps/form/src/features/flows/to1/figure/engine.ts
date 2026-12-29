// The app's 3D person for this flow, in plain clothes and even light. It drives the same renderer and movement files as
// Open Mat 3D, but shows no muscle colours, names or scenery, and stops by itself after the reps it was asked for.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import { SHOWS, type Look } from '../../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../../variants/d/body/renderer';
import { moveInfo, type MoveId } from '../../../../variants/d/moves';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { wear, type Tone } from '../tokens';

export type Wish = { move: MoveId; free: boolean; tone: Tone; reps: number; take: number; turn?: number; top: number; bottom: number; onRest?: () => void };
export type Host = { el: HTMLElement; wish: Wish };

const SPEED = 0.7;
const PLAIN = [['dTop=trunk?tankAt(p):1., top=into(dTop)', 'dTop=tankAt(p), top=trunk?into(dTop):0.'], ['uTrim,shorts*', 'uTrim,0.*shorts*'], ['step(.5,fract(p.z*46.+.2))', '0.']] as const;
const muscle = [wear.muscle, wear.muscle, wear.muscle] as const;
const lookOf = (tone: Tone): Look => ({ ...wear, main: muscle, help: muscle, halo: [wear.muscle, wear.muscle], sky: tone.sky, disc: tone.sky[0], mat: tone.floor, matEdge: tone.floor, shadow: tone.shadow, shade: tone.shade });
const fileOf = (move: MoveId, free: boolean): unknown => (free ? { ...(EXERCISE_FILES[move] as object), load: { kind: 'none', share: 0 } } : EXERCISE_FILES[move]);

/**
 * What the shared renderer always adds is left out here: the larger head, the exercise mat, and the stripes on the shoes
 * and shorts. The top is also cut at the arm without the hairline its edge left there. If the shader's wording changes, a
 * line below stops matching and that one detail comes back; nothing breaks.
 */
function plain(renderer: FormRenderer): void {
  const own = renderer as unknown as { program: (id: string, vs: string, fs: string) => unknown; matAt: () => void; matSize: () => [number, number] }, build = own.program.bind(renderer);
  own.program = (id, vs, fs) => build(id, vs.replace(/\*1\.120,aExtra\.w/g, '*1.000,aExtra.w'), PLAIN.reduce((text, [from, to]) => text.replace(from, to), fs));
  own.matAt = () => undefined; own.matSize = () => [50, 50];
}

export class PersonEngine {
  private readonly canvas = document.createElement('canvas'); private readonly renderer: FormRenderer; private readonly player: MotionPlayer;
  private host: Host | null = null; private raf = 0; private until = 0; private take = ''; private dirty = true;

  constructor(bin: ArrayBuffer) {
    const figure = readFigure(figureHeader as unknown as FigureHeader, bin), body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
    this.renderer = new FormRenderer(this.canvas, figure, body, lookOf({ sky: [wear.top, wear.top], floor: wear.top, shadow: wear.plate, shade: 0.2 }), { definition: 0.75, mass: 0 });
    plain(this.renderer);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.level.fill(-1); this.renderer.show = SHOWS[SHOWS.length - 1]; this.renderer.disc = [0, 0, 0];
    this.player = new MotionPlayer(body, { cache: 8, changeMs: 320 }); this.player.pause();
    this.renderer.onRestored = () => this.wake();
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
  }
  attach(host: Host): void { this.host = host; this.take = ''; host.el.append(this.canvas); this.apply(); }
  detach(host: Host): void { if (this.host !== host) return; this.host = null; this.canvas.remove(); this.player.pause(); }
  update(host: Host, wish: Wish): void { host.wish = wish; if (host === this.host) this.apply(); }

  private apply(): void {
    const { move, free, tone, reps, take } = this.host!.wish, key = `${move}:${free}:${reps}:${take}`; this.renderer.look = lookOf(tone);
    if (key !== this.take) {
      this.take = key; this.player.load(fileOf(move, free)); this.player.setSpeed(SPEED); this.until = reps;
      if (reps) { if (this.player.chosen === this.player.frame.track) { this.player.seek(0); this.player.frame.rep = 0; } this.player.play(); } else { this.player.pause(); if (this.player.chosen === this.player.frame.track) this.player.seek(0); }
    }
    this.wake();
  }
  private wake(): void { this.dirty = true; if (!this.raf && this.host) { this.player.suspend(); this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || document.hidden || !this.renderer.ready) return;
    const f = this.player.frame, more = this.player.advance(now);
    if (this.player.playing && this.player.chosen === f.track && f.rep >= this.until) { this.player.pause(); this.player.seek(0); this.dirty = true; h.wish.onRest?.(); }
    if ((more || this.dirty) && f.track) { this.dirty = false; this.paint(h); }
    if (this.dirty || this.player.playing || f.opacity < 1 || this.player.chosen !== f.track) this.raf = requestAnimationFrame(this.tick);
  };
  private paint(h: Host): void {
    const r = this.renderer, f = this.player.frame, { top, bottom } = h.wish, w = this.canvas.clientWidth, H = this.canvas.clientHeight; if (w < 2 || H < 2) return;
    r.follow(f); const [yaw, pitch, zoom] = moveInfo(f.track!.exercise.id as MoveId).view, room = Math.max(80, H - top - bottom), base: View = { x: 0, y: 0, w, h: room, yaw: h.wish.turn ?? yaw, pitch, zoom };
    r.render(f, [{ ...base, h: H, distance: r.fit(base) * H / room, rise: 0.5 - (top + room / 2) / H }]);
  }
}

let made: Promise<PersonEngine> | null = null;
/** The one body of this flow, made on first use. A failure is not kept, so a later try starts again. */
export function personEngine(url: string): Promise<PersonEngine> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    return new PersonEngine(await res.arrayBuffer());
  })();
  made.catch(() => { made = null; });
  return made;
}
