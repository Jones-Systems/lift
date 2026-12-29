// The shared 3D person in plain clothes on one even tone. It borrows the renderer of the Open Mat 3D figure and leaves out
// its mat, its backdrop and its painted toy face. It moves only when something changed or one rep was asked for, and it
// always moves the way the lift does. Web only.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type Figure, type FigureHeader } from '../../../variants/d/body/asset';
import { SHOWS, type Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../variants/d/body/renderer';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import type { FigureProps } from './figureProps';
import { MOVES, type MoveId } from './moves';
import { canvasCss, ms, person as P } from './tokens';

const ramp = [P.skin, P.skin, P.skin] as const;
const LOOK: Look = { sky: [P.light, P.light], disc: P.rim, mat: P.light, matEdge: P.light, main: ramp, help: ramp, halo: [P.skin, P.skin], skin: P.skin, blush: P.blush, hair: P.hair, face: P.face, top: P.top, trim: P.trim, shorts: P.shorts, sock: P.sock, shoe: P.shoe, sole: P.sole, shadeTint: P.shadeTint, shadow: P.shadow, shade: P.shade, steel: P.steel, plate: P.plate, plateInner: P.plateInner, bench: P.bench };
const PLAIN_FACE = `if(vHead>.5&&p.z>.06){ vec2 q=vec2(abs(p.x),p.y)-vec2(EYE_AT); float eye=length(q/vec2(.0098,.0042))-1.; base=mix(base,uFace,into(eye*.005)*.75);
    float brow=max(abs(q.y-.0205+10.*(q.x-.002)*(q.x-.002))-.0017,abs(q.x-.001)-.0125); base=mix(base,uHair,into(brow)*.6); float lips=length(vec2(p.x/.021,(p.y-1.5035)/.0046))-1.; base=mix(base,uBlush,into(lips*.004)*.45); }`;

type Inner = { program: (id: string, vs: string, fs: string) => unknown; matAt: () => void };
/** Takes the toy parts out of the borrowed renderer: painted face, enlarged head, floor mat and its shadow. */
function plain(renderer: FormRenderer): FormRenderer {
  const inner = renderer as unknown as Inner, program = inner.program.bind(renderer);
  inner.matAt = () => undefined;
  inner.program = (id, vs, fs) => program(id, vs.replace(')*1.120,aExtra.w', ')*1.000,aExtra.w'), fs.replace('p.y>1.2;', 'p.y>1.28;').replace('a=(1.-smoothstep(0.,.16,past))*step(0.,past)*.5*uShade;', 'a=past*0.;').replace(/if\(vHead>\.5&&p\.z>\.06\)\{[\s\S]*?into\(smile\)\); \}/, () => PLAIN_FACE.replace('EYE_AT', '.0329,1.5780')));
  return renderer;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const tone = (k: number) => `#${[1, 3, 5].map((i) => Math.round(mix(parseInt(P.light.slice(i, i + 2), 16), parseInt(P.deep.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0')).join('')}`;
/** Camera turn and height, the middle and size of the person's room, and how deep the tone is. */
type Pose = [yaw: number, pitch: number, x: number, y: number, w: number, h: number, deep: number];
const MOVE_SPEED = 0.85;

export class Person {
  private readonly canvas = document.createElement('canvas'); private readonly renderer: FormRenderer; private readonly player: MotionPlayer;
  private props: FigureProps | null = null; private from: Pose | null = null; private now: Pose | null = null; private to: Pose | null = null; private began = 0;
  private raf = 0; private last = 0; private laps = 0; private readonly watch = new ResizeObserver(() => this.wake());

  constructor(figure: Figure) {
    const body = createBody(anatomy as unknown as AnatomyHeader); Object.assign(this.canvas.style, canvasCss);
    this.renderer = plain(new FormRenderer(this.canvas, figure, body, LOOK, { definition: 0.7, mass: 0 }));
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.level.fill(-1); this.renderer.show = SHOWS[3]; this.renderer.disc = [0.5, 0.5, -1];
    this.renderer.onRestored = () => this.wake(); this.player = new MotionPlayer(body, { cache: 4 }); this.player.pause();
    document.addEventListener('visibilitychange', this.seen);
  }
  private readonly seen = () => { if (!document.hidden) this.wake(); };
  mount(el: HTMLElement, props: FigureProps): void { el.append(this.canvas); this.watch.observe(this.canvas); this.update(props); }
  dispose(): void { cancelAnimationFrame(this.raf); this.watch.disconnect(); document.removeEventListener('visibilitychange', this.seen); this.canvas.remove(); this.renderer.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); }

  update(p: FigureProps): void {
    const was = this.props, before = this.to; this.props = p;
    const [yaw, pitch] = MOVES[p.move][p.mode], r = p.room, to: Pose = [yaw, pitch, r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, p.mode === 'front' ? 1 : 0];
    if (!was || was.move !== p.move) { this.player.load(EXERCISE_FILES[p.move]); this.preload(p.move); this.laps = 0; if (!was || p.calm) this.player.seek(p.at); }
    if (!this.to || this.to.some((x, i) => Math.abs(x - to[i]) > 0.01)) { this.from = this.now ?? to; this.to = to; this.began = performance.now(); if (p.calm || !was || was.move !== p.move) this.from = [...to.slice(0, 6), this.from[6]] as Pose; if (p.calm) this.from = to; }
    // The clock redraws the words four times a second. The person is only drawn again when something about them changed.
    if (was && this.to === before && (['move', 'at', 'mode', 'rep', 'visible', 'calm'] as const).every((key) => was[key] === p[key])) return;
    if (was && p.rep !== was.rep) this.laps = 1;
    if (p.calm && !this.laps && was && was.at !== p.at) this.player.seek(p.at);
    this.wake();
  }
  /** The next movement is worked out while nothing else happens. */
  private preload(move: MoveId): void { const ids = Object.keys(MOVES) as MoveId[]; window.setTimeout(() => this.player.preload(EXERCISE_FILES[ids[(ids.indexOf(move) + 1) % ids.length]]), 700); }
  private wake(): void { if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }

  private readonly tick = (at: number): void => {
    this.raf = 0; const p = this.props, f = this.player.frame; if (!p || !this.from || !this.to || document.hidden || !this.renderer.ready) return;
    const dt = this.last ? Math.min(60, at - this.last) : 0; this.last = at;
    const k = p.calm ? 1 : Math.min(1, Math.max(0, (performance.now() - this.began) / ms.light)), ease = 1 - (1 - k) ** 3, from = this.from;
    this.now = this.to.map((x, i) => mix(from[i], x, ease)) as Pose;
    let more = k < 1; const changing = f.track?.id !== p.move || f.opacity < 1;
    this.player.advance(at);
    if (changing) more = true;
    else if (f.track) {
      // Forward through the rep until the asked moment, after a whole rep first when one was asked for.
      const need = (((p.at - f.t) % 1) + 1) % 1, close = need < 0.004 || need > 0.996;
      if (this.laps || !close) { const step = dt / 1000 / f.track.seconds * MOVE_SPEED; if (this.laps) { this.laps = Math.max(0, this.laps - step); this.player.seek(f.t + step); } else this.player.seek(step >= need ? p.at : f.t + step); more = true; }
    }
    this.paint(this.now); if (more) this.raf = requestAnimationFrame(this.tick);
  };
  private paint([yaw, pitch, x, y, w, h, deep]: Pose): void {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight, r = this.renderer; if (W < 2 || H < 2 || !this.player.frame.track) return;
    const color = tone(deep); r.look = { ...LOOK, sky: [color, color] }; r.follow(this.player.frame);
    const base: View = { x: 0, y: 0, w: Math.max(40, w), h: Math.max(40, h), yaw, pitch, zoom: 1 };
    r.render(this.player.frame, [{ ...base, w: W, h: H, distance: r.fit(base) * H / base.h, shift: x / W - 0.5, rise: 0.5 - y / H }]);
    this.canvas.style.opacity = this.props?.visible === false ? '0' : '1';
  }
}

let file: Promise<Figure> | null = null;
export async function makePerson(url: string): Promise<Person> {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
  file ??= fetch(url).then(async (res) => { if (!res.ok) throw new Error('The figure did not download'); return readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()); });
  file.catch(() => { file = null; });
  return new Person(await file);
}
