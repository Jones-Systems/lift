// The 3D person for these versions. One WebGL canvas draws every pose and copies it into the pictures on screen, so several
// can show at once. It uses the app's own body, movements and renderer; only the clothes and light are quieter, and the
// head keeps its natural size. Web only: imported by Figure.web.tsx alone.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import type { Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../variants/d/body/renderer';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import type { FigureProps } from './Figure';
import { moveOf, withBar } from './data';
import { figureLook } from './tokens';

export type Host = { canvas: HTMLCanvasElement; props: FigureProps; yaw: number; from: number; /** Repetitions still to show before the figure stands still again. */ left: number; onStop?: () => void };
const SPEED = 0.55, BAR_ROOM = 0.84, HEAD_IN_SHADER = '1.120', NATURAL = '1.000';
type Programs = { program: (id: string, vs: string, fs: string) => unknown; matAt: () => void };
/** The edge shade of the mat, which these versions leave out: the person stands on the page itself. */
const MAT_EDGE = ['step(0.,past)*.5*uShade', 'step(0.,past)*0.*uShade'] as const;

class Studio {
  private readonly gl = document.createElement('canvas'); private readonly renderer: FormRenderer; private readonly live: MotionPlayer; private readonly still: MotionPlayer;
  private hosts: Host[] = []; private raf = 0; private last = 0; private playing: Host | null = null; private rep = 0;
  constructor(bin: ArrayBuffer) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.gl.style, { position: 'fixed', left: '0', top: '0', visibility: 'hidden', pointerEvents: 'none', zIndex: '-1' }); document.body.append(this.gl);
    this.renderer = new FormRenderer(this.gl, readFigure(figureHeader as unknown as FigureHeader, bin), body, this.look('#ffffff'), { definition: 0.5, mass: 0.1 });
    // The shared shader draws a slightly large head. These versions keep the measured one.
    const own = this.renderer as unknown as Programs, make = own.program.bind(this.renderer); own.program = (id, vs, fs) => make(id, vs.replaceAll(HEAD_IN_SHADER, NATURAL), fs.replace(...MAT_EDGE)); own.matAt = () => undefined;
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.show = { id: 'plain', name: 'Plain', solid: 0 }; this.renderer.level.fill(-1); this.renderer.onRestored = () => this.drawAll();
    this.live = new MotionPlayer(body, { cache: 9, changeMs: 0 }); this.still = new MotionPlayer(body, { cache: 9, changeMs: 0 });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.live.suspend(); else this.wake(); });
  }
  private look(ground: string, above = ground): Look { return { ...figureLook, sky: [above, ground], mat: ground, matEdge: ground } as unknown as Look; }
  add(h: Host): void { this.hosts.push(h); this.update(h); }
  remove(h: Host): void { this.hosts = this.hosts.filter((x) => x !== h); if (this.playing === h) this.playing = null; }
  update(h: Host): void { if (this.playing === h) this.stop(h); this.draw(h); }
  /** Shows the movement a few times, then stands still. */
  play(h: Host, reps: number): void { if (this.playing) this.stop(this.playing); h.left = reps; this.playing = h; this.live.load(EXERCISE_FILES[h.props.move]); this.live.setSpeed(SPEED); this.live.seek(h.props.at ?? 0); this.live.play(); this.rep = this.live.frame.rep; this.wake(); }
  stop(h: Host): void { if (this.playing !== h) return; this.playing = null; this.live.pause(); this.live.suspend(); h.onStop?.(); this.draw(h); }
  turn(h: Host, by: number): void { h.yaw += by; if (this.playing !== h) this.draw(h); }
  private drawAll(): void { this.hosts.forEach((h) => this.draw(h)); }
  private wake(): void { if (!this.raf && this.playing) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.playing; if (!h || document.hidden) return; this.last = now;
    const moved = this.live.advance(now), f = this.live.frame, begin = h.props.at ?? 0;
    if (f.rep - this.rep >= h.left && f.t >= begin) { this.stop(h); return; }
    if (moved) this.paint(h, this.live);
    this.raf = requestAnimationFrame(this.tick);
  };
  private draw(h: Host): void { this.still.load(EXERCISE_FILES[h.props.move]); this.still.pause(); this.still.seek(h.props.at ?? 0); this.paint(h, this.still); }
  private paint(h: Host, player: MotionPlayer): void {
    const { canvas, props } = h, w = canvas.clientWidth, high = canvas.clientHeight, r = this.renderer; if (w < 8 || high < 8 || !r.ready) return;
    if (this.gl.clientWidth !== w || this.gl.clientHeight !== high) Object.assign(this.gl.style, { width: `${w}px`, height: `${high}px` });
    const [yaw, pitch, zoom] = moveOf(props.move).view; r.look = this.look(props.ground, props.groundTop); r.level.fill(-1); r.scene = 0; r.disc = [-1, -1, 0.001];
    const view: View = { x: 0, y: 0, w, h: high, yaw: yaw + h.yaw + (props.yaw ?? 0), pitch, zoom: zoom * (props.zoom ?? 1) * (withBar(props.move) ? BAR_ROOM : 1), rise: props.rise ?? 0, shift: props.shift ?? 0 };
    r.render(player.frame, [view]);
    if (canvas.width !== this.gl.width || canvas.height !== this.gl.height) { canvas.width = this.gl.width; canvas.height = this.gl.height; }
    canvas.getContext('2d')?.drawImage(this.gl, 0, 0);
  }
}

let made: Promise<Studio> | null = null;
export function studio(url: string): Promise<Studio> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    return new Studio(await res.arrayBuffer());
  })();
  made.catch(() => { made = null; });
  return made;
}
export type { Studio };
