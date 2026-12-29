// One live 3D person for this flow, on one canvas that moves to whichever figure is on screen. It draws only while
// something moves. Web only: imported by Figure.web.tsx alone. Body, clock and drawing are the shared ones.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { SHOWS, type Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../variants/d/body/renderer';
import { MOVE_FILES, VIEWS, type MoveId } from './moves';

export type Options = { move: MoveId; bg: string; bgTo?: string; side?: number; mat: string; light: 'day' | 'night'; cue: number; hold: 'start' | 'far'; yaw?: number; zoom?: number; top: number; bottom: number };
export type Host = { el: HTMLElement; options: Options; onLive?: () => void };

const PLAYS = 2, PACE = 0.75;
const look = (o: Options): Look => {
  const night = o.light === 'night';
  return {
    sky: [o.bg, o.bgTo ?? o.bg], disc: night ? '#9fc4ba' : '#ffffff', mat: o.mat, matEdge: o.mat,
    main: ['#0b6957', '#0b6957', '#0b6957'], help: ['#0b6957', '#0b6957', '#0b6957'], halo: ['#0b6957', '#0b6957'],
    skin: '#c08c6e', blush: '#bb8468', hair: '#77716b', face: '#4a3830', top: night ? '#dfe6df' : '#2f6f63', trim: night ? '#dfe6df' : '#2f6f63', shorts: night ? '#7d9aa3' : '#33474d',
    sock: '#e9e6dd', shoe: night ? '#c9d2cf' : '#56666a', sole: '#f1eee6', shadeTint: night ? '#5f7a78' : '#7f8890', shadow: night ? '#04201c' : '#28434a', shade: night ? 0.5 : 0.24,
    steel: '#cccccc', plate: '#555555', plateInner: '#555555', bench: '#555555',
  };
};

class Engine {
  readonly canvas = document.createElement('canvas');
  private readonly player: MotionPlayer; private readonly renderer: FormRenderer;
  private hosts: Host[] = []; private raf = 0; private left = 0; private shown = -1; private turn = 0; private drag: number | null = null; private at = 0;

  constructor(figure: ReturnType<typeof readFigure>) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' });
    this.renderer = new FormRenderer(this.canvas, figure, body, look({ move: 'squat', bg: '#ffffff', mat: '#ffffff', light: 'day', cue: 0, hold: 'far', top: 0, bottom: 0 }), { definition: 0.32, mass: -0.04 });
    this.renderer.level.fill(-1); this.renderer.show = SHOWS[3]; this.renderer.disc = [0.5, 0.5, 0];
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 4 }); this.player.setSpeed(PACE);
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    this.canvas.addEventListener('pointerdown', (e) => { this.drag = e.clientX; });
    this.canvas.addEventListener('pointermove', (e) => { if (this.drag === null) return; this.turn -= (e.clientX - this.drag) * 0.011; this.drag = e.clientX; this.wake(); });
    for (const end of ['pointerup', 'pointercancel', 'pointerleave']) this.canvas.addEventListener(end, () => { this.drag = null; });
  }
  attach(h: Host): void { this.hosts.push(h); this.shown = h.options.cue; this.turn = 0; h.el.append(this.canvas); this.load(h.options); if (h.options.cue > 0) this.start(); this.wake(); }
  detach(h: Host): void {
    const top = this.hosts[this.hosts.length - 1] === h; this.hosts = this.hosts.filter((x) => x !== h); if (!top) return;
    this.canvas.remove(); const next = this.hosts[this.hosts.length - 1]; if (next) { next.el.append(this.canvas); this.shown = next.options.cue; this.load(next.options); this.wake(); }
  }
  update(h: Host, o: Options): void {
    const was = h.options; h.options = o; if (this.hosts[this.hosts.length - 1] !== h) return;
    if (was.move !== o.move) { this.turn = 0; this.load(o); } else if (was.hold !== o.hold && this.left === 0) this.player.seek(this.stillAt(o));
    if (o.cue !== this.shown) { this.shown = o.cue; if (o.cue > 0) this.start(); }
    this.wake();
  }
  private stillAt(o: Options): number { return o.hold === 'far' ? VIEWS[o.move].far : 0; }
  private load(o: Options): void { this.player.load(MOVE_FILES[o.move]); this.player.pause(); this.left = 0; this.player.seek(this.stillAt(o)); }
  private start(): void { this.player.seek(0); this.at = 0; this.left = PLAYS; this.player.play(); }
  private wake(): void { if (!this.raf) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.hosts[this.hosts.length - 1]; if (!h || document.hidden) return;
    const moving = this.player.advance(now), t = this.player.frame.t;
    if (this.left > 0) {
      if (t < this.at - 0.2) { this.left -= 1; if (this.left === 0) { this.player.pause(); this.player.seek(0); } }
      this.at = this.player.frame.t;
    }
    this.paint(h.options);
    if (h.onLive) { h.onLive(); h.onLive = undefined; }
    if (moving || this.left > 0 || this.player.frame.opacity < 1) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };
  private paint(o: Options): void {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (W < 2 || H < 2 || !this.player.frame.track) return;
    const v = VIEWS[o.move], room = Math.max(60, H - o.top - o.bottom), side = o.side ?? 1, base: View = { x: 0, y: 0, w: W * side, h: room, yaw: (o.yaw ?? v.yaw) + this.turn, pitch: v.pitch, zoom: o.zoom ?? v.zoom };
    this.renderer.look = look(o); this.renderer.follow(this.player.frame);
    this.renderer.render(this.player.frame, [{ ...base, w: W, shift: (1 - side) / 2, h: H, distance: this.renderer.fit(base) * H / room, rise: 0.5 - (o.top + room / 2) / H }]);
  }
}

let made: Promise<Engine> | null = null;
export function figureEngine(url: string): Promise<Engine> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('No 3D here');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    const engine = new Engine(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
    // Reachable for the saved pictures, which this same engine draws.
    (window as unknown as { ls3Body?: Engine }).ls3Body = engine; return engine;
  })();
  made.catch(() => { made = null; });
  return made;
}
export type { Engine };
