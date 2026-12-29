// One live figure for these pages. It uses the app's own body, movements and renderer, and changes only how the figure is
// dressed: grown-up proportions, a natural face, plain clothes, and nothing behind it, so any page colour shows through.
import anatomy from '../../../../../assets/figure/anatomy.json';
import header from '../../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import { lookOf, type Look } from '../../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../../variants/d/body/renderer';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import type { PersonProps } from './props';
import { SHIRT } from '../tokens';

type Options = Required<Omit<PersonProps, 'label'>>;
export type Host = { el: HTMLElement; options: Options; onLive: () => void };

/** Calf raises are done without weights here, so the hands stay empty. */
const FILES: Record<PersonProps['move'], unknown> = {
  'reverse-lunge': EXERCISE_FILES['reverse-lunge'],
  'calf-raise': { ...(EXERCISE_FILES['calf-raise'] as object), load: { kind: 'none', share: 0 } },
};
const base = { ...lookOf('aqua'), skin: '#c69678', blush: '#a5684f', face: '#33261f', hair: '#8b857d', shadeTint: '#8c8a94', sole: '#f1ece1', shade: 0.42 };
const DRESS: Look = { ...base, top: SHIRT, trim: '#4c6b6f', shorts: '#39474c', sock: '#39474c', shoe: '#8e989a', shadow: '#1d2f2c', disc: '#fffaf0', steel: '#8b9799', plate: '#46545a', plateInner: '#6b7a7e' };

/** Rewrites the shared shaders on this canvas alone. Each line names what it changes; an unknown shader passes untouched. */
function dressed(source: string): string {
  return source
    // Nothing behind the figure: the page's own colour shows through.
    .replace('col=vec4(c,uCover); }', 'col=vec4(0.); }')
    // No mat, and no shadow round the edge of one.
    .replace('void main(){ vec3 n=normalize(vNor), V', 'void main(){ if(uFlat>.7) discard; vec3 n=normalize(vNor), V')
    .replace('*step(0.,past)*.5*uShade;', '*0.;')
    // A head in proportion.
    .replace('*1.120,aExtra.w', '*1.020,aExtra.w')
    // A long-sleeved top with a round neck, and trousers to the ankle.
    .replace('dTop=trunk?tankAt(p):1.', 'dTop=vArm>.5&&abs(p.x)>.2&&p.y<.93?1.:max(p.y-((p.z>0.?1.405:1.43)+.085*pow(abs(p.x)/.075,4.)),(vArm>.5?.93:.93)-p.y)')
    .replace('top*band(dTop,-.0095,0.)*step(0.95+.02,p.y)', 'top*band(dTop,-.0095,0.)*step(1.3,p.y)')
    .replaceAll('0.6720', '0.1150')
    // A natural face: eyes with a lid and a white, a thinner brow, lips a shade darker than the skin.
    .replace(/float cheek=[\s\S]*?into\(smile\)\); \}/, `
      float lid=length(vec2(q.x,q.y+22.*q.x*q.x)/vec2(.0142,.0058))-1.; base=mix(base,uSkin*.8,(1.-smoothstep(0.,1.1,lid))*.5);
      base=mix(base,vec3(.9,.87,.83),into(lid*.0058)); base=mix(base,uFace*1.25,into((length(q/vec2(.0056,.0056))-1.)*.0056)*into(lid*.0058));
      base=mix(base,uFace,band(lid*.0058,-.0006,.0011)*step(0.,q.y+.001)*.8);
      float brow=max(abs(q.y-.0215+9.*(q.x-.002)*(q.x-.002))-.0017,abs(q.x-.001)-.0145); base=mix(base,mix(uHair,uFace,.45),into(brow)*.75);
      float lips=length(vec2(p.x,(p.y-1.5035)*3.4)/.0225)-1.; base=mix(base,uBlush,(1.-smoothstep(-.35,.1,lips))*.5); base=mix(base,mix(uBlush,uFace,.5),into(max(abs(p.y-1.5035)-.0007,abs(p.x)-.0195))*.8); }`);
}
function plainCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), open = canvas.getContext.bind(canvas) as (kind: string, options?: object) => RenderingContext | null;
  let gl: WebGL2RenderingContext | null = null;
  canvas.getContext = ((kind: string, options?: object) => {
    const made = open(kind, { ...options, alpha: true, premultipliedAlpha: true }) as WebGL2RenderingContext | null;
    if (made && made !== gl) { gl = made; const send = made.shaderSource.bind(made); made.shaderSource = (shader, source) => send(shader, dressed(source)); }
    return made;
  }) as typeof canvas.getContext;
  return canvas;
}

class Engine {
  private readonly player: MotionPlayer; private readonly renderer: FormRenderer; private readonly canvas = plainCanvas();
  private hosts: Host[] = []; private raf = 0; private last = 0; private shown = -1; private yaw = 0; private pitch = 0; private zoom = 1; private set = false;
  constructor(figure: Awaited<ReturnType<typeof readFigure>>) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', transition: 'opacity 300ms' });
    this.renderer = new FormRenderer(this.canvas, figure, body, DRESS, { definition: 0.35, mass: 0.35 });
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.level.fill(-1); this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 2, changeMs: 700 });
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
  }
  private get host(): Host | undefined { return this.hosts[this.hosts.length - 1]; }
  attach(h: Host): void { this.hosts.push(h); this.set = false; this.settle(); }
  detach(h: Host): void { this.hosts = this.hosts.filter((x) => x !== h); if (this.host) this.settle(); else this.canvas.remove(); }
  private settle(): void { const h = this.host; if (!h) return; h.el.append(this.canvas); this.shown = -1; this.apply(h); }
  update(h: Host, options: Options): void { h.options = options; if (h === this.host) this.apply(h); }
  private apply(h: Host): void {
    const o = h.options; this.player.load(FILES[o.move]); this.player.setSpeed(0.62);
    if (typeof o.mode === 'number') { this.player.pause(); this.player.seek(o.mode); this.shown = -1; }
    else if (o.mode === 'stand') { if (!this.player.playing || this.player.frame.t < 0.02) { this.player.pause(); this.player.seek(0); } this.shown = -1; }
    else if (this.shown !== o.again) {
      // Reduced motion: the lowest point as a still, unless someone asks to see it move.
      if (o.calm && o.again === 0) { this.player.pause(); this.player.seek(0.5); } else { this.player.seek(0); this.player.frame.rep = 0; this.player.play(); }
      this.shown = o.again;
    }
    this.wake();
  }
  private wake(): void { if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || document.hidden || !this.renderer.ready) return;
    const o = h.options, dt = Math.min(100, this.last ? now - this.last : 16), before = this.player.frame.t; this.last = now;
    this.player.advance(now); const f = this.player.frame; let more = this.player.playing || f.opacity < 1;
    const twice = o.mode === 'show' && f.rep >= 2, home = o.mode === 'stand' && f.t < before;
    if (this.player.playing && (twice || home)) { this.player.pause(); this.player.seek(0); more = true; }
    // The view glides to where a page asks for it, then stops.
    const k = !this.set || o.calm ? 1 : 1 - Math.exp(-dt / 420); this.set = true;
    for (const key of ['yaw', 'pitch', 'zoom'] as const) { const d = o[key] - this[key]; if (Math.abs(d) > 0.002) { this[key] += d * k; more = true; } else this[key] = o[key]; }
    // Between movements the figure is truly still, so a waiting screen is quiet and spends no battery.
    this.renderer.breath = 0; if (!f.track || this.player.chosen !== f.track) more = true;
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    if (W > 2 && H > 2 && f.track) {
      const room = Math.max(80, H - o.top - o.bottom), middle = o.top + room / 2, box: View = { x: 0, y: 0, w: W, h: room, yaw: this.yaw, pitch: this.pitch, zoom: this.zoom };
      this.canvas.style.opacity = this.player.chosen === f.track ? '1' : '0'; this.renderer.follow(f);
      this.renderer.render(f.opacity < 1 ? { ...f, opacity: 1 } : f, [{ ...box, h: H, distance: this.renderer.fit(box) * H / room, rise: 0.5 - middle / H }]); h.onLive();
    }
    if (more) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };
}

let made: Promise<Engine> | null = null;
export function engine(url: string): Promise<Engine> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    return new Engine(readFigure(header as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; });
  return made;
}
export type { Engine };
