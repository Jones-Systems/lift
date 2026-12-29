// The one live 3D person of the app. There is a single canvas, which moves to whichever figure is on top, so a phone never
// holds two copies of the body, and its clock stops whenever nobody can see it. Everything heavy was worked out ahead of time
// (see make/), so here files are only fetched and handed on. Web only: imported by Figure.web.tsx alone.
import figureHeader from '../../../../assets/figure/figure.json';
import { readClip, type Clip } from './clip';
import { clipFile, personFile } from './files';
import { MOVES, moveInfo, paceOf, supportOf, type MoveId } from './moves';
import { readPerson } from './person';
import { Player } from './player';
import { FormRenderer, type Pose } from './renderer';
import { canvasCss, type Age, type Ground } from './tokens';

export type HostOptions = { move: MoveId; playing: boolean; ground: Ground; age: Age; /** Reduced motion: hold a pose. */ calm: boolean };
type Camera = { yaw: number; pitch: number; zoom: number; spin: number };
export type Host = { el: HTMLElement; options: HostOptions; camera: Camera | null; /** What stays behind while the live person is elsewhere. */ picture: HTMLCanvasElement | null; onLive?: () => void; onFail?: () => void };

const TURN_PER_PIXEL = 0.0095;

/** Runs `make` once for each key. A failure is not kept, so it may be tried again. */
function once<K, V>(make: (key: K) => Promise<V>): (key: K) => Promise<V> {
  const kept = new Map<K, Promise<V>>();
  return (key) => { let hit = kept.get(key); if (!hit) { hit = make(key); kept.set(key, hit); hit.catch(() => kept.delete(key)); } return hit; };
}

export class BodyEngine {
  readonly player = new Player(); readonly renderer: FormRenderer;
  /** Frame times, for checks. */ readonly stats = { frames: 0, worst: 0, slow: 0 };
  private readonly canvas: HTMLCanvasElement;
  private hosts: Host[] = []; /** Where the canvas is now. */ private owner: Host | null = null;
  private raf = 0; private seen = true; private dirty = true; private last = 0; private slow = 0;
  private finger: { id: number; x: number } | null = null;
  private readonly clips = new Map<MoveId, Clip>(); private shown: MoveId | null = null;
  readonly clip = once(async (move: MoveId) => { this.clips.set(move, readClip(await clipFile(move))); });
  readonly person = once(async (age: Age) => {
    const [file, clip] = await Promise.all([personFile(age), this.clip(MOVES[0].id).then(() => this.clips.get(MOVES[0].id)), this.renderer.prepare(age)]);
    this.renderer.add(age, readPerson(file)); if (clip) await this.renderer.warm(age, { clip, row: clip.data.slice(0, clip.row), support: supportOf(MOVES[0].id) }); this.ready.add(age);
  });
  /** Who is on the graphics chip and has been drawn once. */ private readonly ready = new Set<Age>();

  constructor() {
    this.canvas = document.createElement('canvas'); Object.assign(this.canvas.style, canvasCss);
    this.renderer = new FormRenderer(this.canvas, figureHeader.bones, figureHeader.bind); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.onRestored = () => this.wake();
    new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; if (this.seen) this.wake(); else this.player.suspend(); }).observe(this.canvas);
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    this.gestures();
  }

  attach(host: Host): void { this.hosts.push(host); this.settle(); }
  detach(host: Host): void { this.hosts = this.hosts.filter((h) => h !== host); if (this.owner === host) { this.canvas.remove(); this.owner = null; this.settle(); } }
  update(host: Host, options: HostOptions): void { host.options = options; if (host === this.hosts[this.hosts.length - 1]) this.settle(); }

  /** Gives the canvas to the figure on top as soon as what it shows has loaded. Until then everything stays as it is. */
  private settle(): void {
    const h = this.hosts[this.hosts.length - 1]; if (!h) return; const { age, move } = h.options, clip = this.clips.get(move);
    if (!clip || !this.ready.has(age)) { Promise.all([this.person(age), this.clip(move)]).then(() => { if (h === this.hosts[this.hosts.length - 1]) this.settle(); }, () => h.onFail?.()); return; }
    if (this.owner !== h) { this.keepPicture(); this.owner = h; h.el.append(this.canvas); }
    this.apply(h, clip);
  }
  /** Leaves a picture where the live person was, since only one figure can have it. */
  private keepPicture(): void {
    const h = this.owner; if (!h || !this.canvas.width) return; this.paint(h);
    const c = document.createElement('canvas'); c.width = this.canvas.width; c.height = this.canvas.height; Object.assign(c.style, canvasCss); c.getContext('2d')?.drawImage(this.canvas, 0, 0); h.picture?.remove(); h.picture = c; h.el.append(c);
  }

  private apply(h: Host, clip: Clip): void {
    const o = h.options; this.renderer.dress(o.age, o.ground); this.player.show(clip); this.player.speed = paceOf(o.move);
    // A pause holds the pose where it is. Reduced motion holds the moment that explains the movement best.
    this.player.playing = o.playing && !o.calm; if (o.calm) this.player.seek(moveInfo(o.move).stills[o.playing ? 1 : 0]);
    this.wake();
    // The next movement is fetched while nothing else happens, so changing to it is instant.
    const i = MOVES.findIndex((m) => m.id === o.move); window.setTimeout(() => { this.clip(MOVES[(i + 1) % MOVES.length].id).catch(() => undefined); }, 700);
  }
  /** Which movement is on screen, which during a change is still the one leaving. */
  private get move(): MoveId | null { for (const [id, clip] of this.clips) if (clip === this.player.clip) return id; return null; }
  private home(): Camera { const [yaw, pitch, zoom] = moveInfo(this.move ?? MOVES[0].id).view; return { yaw, pitch, zoom, spin: 0 }; }
  /** What is on screen now, for the renderer. */
  get pose(): Pose | null { const { clip, row } = this.player, move = this.move; return clip && move ? { clip, row, support: supportOf(move) } : null; }

  private wake(): void { this.dirty = true; if (!this.raf && this.owner) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.owner; if (!h || !this.seen || document.hidden || !this.renderer.ready) return;
    const dt = Math.min(100, this.last ? now - this.last : 16); this.last = now;
    let more = this.player.advance(now); const move = this.move;
    if (!h.camera || move !== this.shown) h.camera = this.home(); this.shown = move;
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
    if (more || this.dirty || this.player.playing || this.player.opacity < 1) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };
  private paint(h: Host): void {
    const pose = this.pose, w = this.canvas.clientWidth, height = this.canvas.clientHeight; if (!pose || w < 2 || height < 2) return;
    const { yaw, pitch, zoom } = h.camera ?? this.home();
    this.renderer.render(pose, { w, h: height, yaw, pitch, zoom });
    this.canvas.style.opacity = String(this.player.opacity);
  }

  /** One finger turns the person sideways. The browser keeps vertical swipes for the page (`touch-action` in tokens.ts). */
  private gestures(): void {
    const el = this.canvas, done = (e: PointerEvent) => { if (this.finger?.id === e.pointerId) this.finger = null; };
    el.addEventListener('pointerdown', (e) => { const c = this.owner?.camera; if (!c || this.finger) return; el.setPointerCapture(e.pointerId); this.finger = { id: e.pointerId, x: e.clientX }; c.spin = 0; });
    el.addEventListener('pointermove', (e) => {
      const c = this.owner?.camera; if (!c || this.finger?.id !== e.pointerId) return; const turn = (this.finger.x - e.clientX) * TURN_PER_PIXEL; this.finger.x = e.clientX;
      c.yaw += turn; c.spin = turn; this.wake();
    });
    el.addEventListener('pointerup', done); el.addEventListener('pointercancel', done);
  }
}

let made: BodyEngine | null = null;
/** The shared body, made on first use, so every later figure starts from what is already loaded. */
export function bodyEngine(): BodyEngine {
  if (!made) { made = new BodyEngine(); (window as unknown as { on12Body?: BodyEngine }).on12Body = made; }
  return made;
}
