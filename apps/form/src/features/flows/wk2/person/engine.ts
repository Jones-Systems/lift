// The one live person of this flow: the shared 3D body and its movements, drawn by the existing renderer in plain clothes
// and even light, with nothing round it. It shows a couple of reps when asked, then stands still and costs nothing. Web only.
import anatomy from '../../../../../assets/figure/anatomy.json';
import header from '../../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import type { Look } from '../../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../../variants/d/body/renderer';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import type { Exercise } from '../model';
import { c, canvasCss, person as p } from '../tokens';

export type Host = { el: HTMLElement; exercise: Exercise; resting: boolean; onPlaying?: (playing: boolean) => void; onLive?: () => void };
/** Reps shown each time, at a pace that is easy to follow. */
const REPS = 2, SPEED = 0.7, TONE_MS = 600;

const lookOn = (tone: string): Look => ({
  sky: [tone, tone], disc: tone, mat: tone, matEdge: tone, main: [p.muscle, p.muscle, p.muscle], help: [p.muscle, p.muscle, p.muscle], halo: [tone, tone],
  skin: p.skin, blush: p.skin, hair: p.hair, face: p.face, top: p.top, trim: p.seam, shorts: p.shorts, sock: p.sock, shoe: p.shoe, sole: p.sole,
  shadeTint: p.shade, shadow: p.shadow, shade: p.depth, steel: p.steel, plate: p.plate, plateInner: p.plateInner, bench: p.bench,
});
const mix = (a: string, b: string, k: number) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;

/** The shared renderer paints a toy's head and face and lays out a mat. This person keeps a natural head, quiet eyes and a bare floor. */
const PLAIN: readonly (readonly [string, string])[] = [
  ['*1.120,aExtra.w)', '*1.0,aExtra.w)'], ['vec2(.0078,.0115)', 'vec2(.0066,.0050)'], ['base=mix(base,vec3(1.),into((length', 'base=mix(base,base,into((length'],
  // The shirt ends on the arm without a seam: a jump in distance there drew a hairline round it.
  ['dTop=trunk?tankAt(p):1.', 'dTop=max(tankAt(p),vArm>.5?1.2-p.y:-1.)'],
  ['into(smile)', '0.'], ['step(.5,fract(p.z*46.+.2))', '0.'], ['*step(0.,past)*.5*uShade', '*0.'],
];
const plain = (source: string) => PLAIN.reduce((text, [from, to]) => text.replace(from, to), source);
type Inside = { program: (id: string, vs: string, fs: string) => unknown };

export class PersonEngine {
  readonly player: MotionPlayer;
  private readonly renderer: FormRenderer;
  private readonly canvas = document.createElement('canvas');
  private host: Host | null = null;
  private raf = 0; private last = 0; private yaw = 0; private goal = 0; private tone = 0; private playing = false; private dirty = true;

  constructor(bin: ArrayBuffer) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, canvasCss);
    this.renderer = new FormRenderer(this.canvas, readFigure(header as unknown as FigureHeader, bin), body, lookOn(c.move), { definition: 0.55, mass: 0 });
    const { program } = this.renderer as unknown as Inside;
    Object.assign(this.renderer, { matAt: () => {}, program: (id: string, vs: string, fs: string) => program.call(this.renderer, id, plain(vs), plain(fs)) });
    this.renderer.show = { id: 'none', name: 'None', solid: 0 }; this.renderer.disc = [0, 0, 0]; this.renderer.level.fill(-1);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 4, changeMs: 0 }); this.player.setSpeed(SPEED); this.player.pause();
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { this.player.suspend(); if (!document.hidden) this.wake(); });
  }
  attach(host: Host): void {
    this.host = host; host.el.append(this.canvas); this.player.load(EXERCISE_FILES[host.exercise.id]); this.playing = false; this.stop(0);
    this.yaw = this.goal = host.exercise.view[0]; this.tone = host.resting ? 1 : 0;
  }
  detach(host: Host): void { if (this.host !== host) return; this.host = null; this.canvas.remove(); cancelAnimationFrame(this.raf); this.raf = 0; }
  /** Shows the movement from its start. */
  play(): void { this.player.seek(0); this.player.frame.rep = 0; this.player.suspend(); this.player.play(); this.say(true); this.wake(); }
  /** Stands still, at a moment of the rep. */
  stop(at: number): void { this.player.pause(); this.player.seek(at); this.say(false); this.wake(); }
  quarter(jump: boolean): void { this.goal += Math.PI / 2; if (jump) this.yaw = this.goal; this.wake(); }
  rest(on: boolean): void { if (this.host) this.host.resting = on; this.wake(); }
  private say(on: boolean): void { if (this.playing !== on) { this.playing = on; this.host?.onPlaying?.(on); } }
  private wake(): void { this.dirty = true; if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host;
    if (!h || document.hidden) return;
    const dt = this.last ? Math.min(60, now - this.last) : 16; this.last = now;
    let more = this.player.advance(now);
    if (this.player.playing && this.player.frame.rep >= REPS) { this.stop(0); more = true; }
    const turn = this.goal - this.yaw;
    if (Math.abs(turn) > 0.002) { this.yaw += turn * (1 - Math.exp(-dt / 120)); more = true; }
    const tone = h.resting ? 1 : 0;
    if (this.tone !== tone) { this.tone = tone > this.tone ? Math.min(1, this.tone + dt / TONE_MS) : Math.max(0, this.tone - dt / TONE_MS); more = true; }
    if (more || this.dirty) { this.dirty = false; if (this.paint(h) && h.onLive) { h.onLive(); h.onLive = undefined; } }
    if (this.raf) return;
    if (more || this.player.playing) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };
  private paint(h: Host): boolean {
    const w = this.canvas.clientWidth, high = this.canvas.clientHeight;
    if (w < 2 || high < 2) return false;
    const [, pitch, zoom] = h.exercise.view, view: View = { x: 0, y: 0, w, h: high, yaw: this.yaw, pitch, zoom };
    this.renderer.look = lookOn(mix(c.move, c.moveRest, this.tone)); this.renderer.render(this.player.frame, [view]);
    return true;
  }
}

let made: Promise<PersonEngine> | null = null;
/** The shared person, made on first use. A failure is not kept, so the next panel may try again. */
export function personEngine(url: string): Promise<PersonEngine> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url);
    if (!res.ok) throw new Error('The figure did not download');
    return new PersonEngine(await res.arrayBuffer());
  })();
  made.catch(() => { made = null; });
  return made;
}
