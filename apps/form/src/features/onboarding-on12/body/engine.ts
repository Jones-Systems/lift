// The one live 3D person of the app. There is a single canvas, which moves to whichever figure is on top, so a phone never
// holds two copies of the body, and its clock stops whenever nobody can see it. Web only: imported by Figure.web.tsx alone.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader, type Body } from '../../shared/figure3d/body';
import { MotionPlayer } from '../../shared/figure3d/player';
import { openHands } from '../moves3d';
import { readFigure, type Figure, type FigureHeader } from './asset';
import { exerciseFile, MOVES, moveInfo, paceOf, type MoveId } from './moves';
import { FormRenderer } from './renderer';
import { canvasCss, type Age, type Ground } from './tokens';

export type HostOptions = { move: MoveId; playing: boolean; ground: Ground; age: Age; /** Reduced motion: hold a pose. */ calm: boolean };
type Camera = { yaw: number; pitch: number; zoom: number; spin: number };
export type Host = { el: HTMLElement; options: HostOptions; camera: Camera | null; /** What stays behind while the live person is elsewhere. */ picture: HTMLCanvasElement | null; onLive?: () => void };

const TURN_PER_PIXEL = 0.0095;

async function download(url: string): Promise<Figure> {
  const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
  return readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer());
}

export class BodyEngine {
  readonly player: MotionPlayer; readonly renderer: FormRenderer;
  /** Frame times, for checks. */ readonly stats = { frames: 0, worst: 0, slow: 0 };
  private readonly canvas: HTMLCanvasElement; private readonly body: Body;
  private hosts: Host[] = []; private raf = 0; private seen = true; private dirty = true; private last = 0; private slow = 0;
  private finger: { id: number; x: number } | null = null;

  constructor(figure: Figure) {
    const body = this.body = createBody(anatomy as unknown as AnatomyHeader);
    this.canvas = document.createElement('canvas'); Object.assign(this.canvas.style, canvasCss);
    this.renderer = new FormRenderer(this.canvas, figure, body); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.player = new MotionPlayer(body, { cache: MOVES.length });
    this.renderer.onRestored = () => this.wake();
    new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; if (this.seen) this.wake(); else this.player.suspend(); }).observe(this.canvas);
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    this.gestures();
  }
  private get host(): Host | undefined { return this.hosts[this.hosts.length - 1]; }

  attach(host: Host): void { this.keepPicture(); this.hosts.push(host); this.settle(); }
  detach(host: Host): void { const top = this.host === host; this.hosts = this.hosts.filter((h) => h !== host); if (top) { this.canvas.remove(); this.settle(); } }
  /** Leaves a picture where the live person was, since only one figure can have it. */
  private keepPicture(): void {
    const h = this.host; if (!h || !this.canvas.width) return; this.paint(h);
    const c = document.createElement('canvas'); c.width = this.canvas.width; c.height = this.canvas.height; Object.assign(c.style, canvasCss); c.getContext('2d')?.drawImage(this.canvas, 0, 0); h.picture?.remove(); h.picture = c; h.el.append(c);
  }
  private settle(): void { const h = this.host; if (!h) return; h.el.append(this.canvas); this.apply(h); }
  update(host: Host, options: HostOptions): void { host.options = options; if (host === this.host) this.apply(host); }

  private apply(h: Host): void {
    const o = h.options, moving = o.playing && !o.calm; this.renderer.dress(o.age, o.ground); this.show(o.move); this.player.setSpeed(paceOf(o.move));
    // A pause holds the pose where it is. Reduced motion holds the moment that explains the movement best.
    if (moving) this.player.play(); else this.player.pause();
    if (o.calm) this.player.seek(moveInfo(o.move).stills[o.playing ? 1 : 0]);
    this.wake();
    // The next movement is worked out while nothing else happens, so changing to it is instant.
    const i = MOVES.findIndex((m) => m.id === o.move); window.setTimeout(() => this.player.preload(exerciseFile(MOVES[(i + 1) % MOVES.length].id)), 700);
  }
  /** Chooses a movement and opens hands that hold nothing. The very first pose was drawn up before that, so it is read again. */
  private show(move: MoveId): void {
    const first = !this.player.frame.track; this.player.load(exerciseFile(move));
    const track = this.player.chosen; if (track) openHands(this.body, track);
    if (first && track) this.player.seek(this.player.frame.t);
  }
  private home(h: Host): Camera { const [yaw, pitch, zoom] = moveInfo((this.player.frame.track?.id as MoveId | undefined) ?? h.options.move).view; return { yaw, pitch, zoom, spin: 0 }; }

  private wake(): void { this.dirty = true; if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || !this.seen || document.hidden || !this.renderer.ready) return;
    const dt = Math.min(100, this.last ? now - this.last : 16), track = this.player.frame.track; this.last = now;
    let more = this.player.advance(now);
    if (!h.camera || this.player.frame.track !== track) h.camera = this.home(h);
    const c = h.camera;
    // A turn runs out softly after the finger lets go.
    if (!this.finger && Math.abs(c.spin) > 0.0006 && !h.options.calm) { c.yaw += c.spin; c.spin *= Math.exp(-dt / 220); more = true; }
    if (more || this.dirty) {
      this.dirty = false; this.paint(h);
      // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
      this.stats.frames += 1; this.stats.worst = Math.max(this.stats.worst, dt); if (dt > 24) { this.slow += 1; this.stats.slow += 1; } else this.slow = Math.max(0, this.slow - 0.25);
      if (this.slow > 14 && this.renderer.scale > 1) { this.renderer.scale = Math.max(1, this.renderer.scale - 0.25); this.slow = 0; }
    }
    if (h.picture) { h.picture.remove(); h.picture = null; }
    if (h.onLive) { h.onLive(); h.onLive = undefined; }
    // A person who stands still costs nothing: the clock runs again when something changes.
    if (more || this.dirty || this.player.playing || this.player.frame.opacity < 1) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };
  private paint(h: Host): void {
    const f = this.player.frame, w = this.canvas.clientWidth, height = this.canvas.clientHeight; if (!f.track || w < 2 || height < 2) return;
    const { yaw, pitch, zoom } = h.camera ?? this.home(h);
    this.renderer.render(f, { w, h: height, yaw, pitch, zoom });
    this.canvas.style.opacity = String(f.opacity);
  }

  /** One finger turns the person sideways. The browser keeps vertical swipes for the page (`touch-action` in tokens.ts). */
  private gestures(): void {
    const el = this.canvas, done = (e: PointerEvent) => { if (this.finger?.id === e.pointerId) this.finger = null; };
    el.addEventListener('pointerdown', (e) => { const c = this.host?.camera; if (!c || this.finger) return; el.setPointerCapture(e.pointerId); this.finger = { id: e.pointerId, x: e.clientX }; c.spin = 0; });
    el.addEventListener('pointermove', (e) => {
      const c = this.host?.camera; if (!c || this.finger?.id !== e.pointerId) return; const turn = (this.finger.x - e.clientX) * TURN_PER_PIXEL; this.finger.x = e.clientX;
      c.yaw += turn; c.spin = turn; this.wake();
    });
    el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
  }
}

let made: Promise<BodyEngine> | null = null;
/** The shared body, made on first use. A failure is not kept, so the next figure may try again. */
export function bodyEngine(url: string): Promise<BodyEngine> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const engine = new BodyEngine(await download(url)); (window as unknown as { on12Body?: BodyEngine }).on12Body = engine; return engine;
  })();
  made.catch(() => { made = null; });
  return made;
}
