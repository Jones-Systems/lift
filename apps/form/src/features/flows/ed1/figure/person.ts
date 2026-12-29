// The one live person behind this flow. It shows a movement twice, then holds still. Web only.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import type { Look, Show } from '../../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../../variants/d/body/renderer';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { MotionPlayer, type PlayerFrame } from '../../../shared/figure3d/player';
import { STRIDE } from '../../../shared/figure3d/track';
import { person as clothes, SHARED, shadows, size, tones, type Tone } from '../look';
import { figureFile, type Move } from '../moves';
import type { StageProps } from './stageProps';

type Options = Omit<StageProps, 'label'>;
const REPS = 2, SPEED = 0.8, TURN = 0.011;
const lookFor = (tone: Tone): Look => {
  const g = tones[tone].ground;
  return { ...clothes, sky: [g, g], disc: g, mat: g, matEdge: g, main: [SHARED, SHARED, SHARED], help: [SHARED, SHARED, SHARED], halo: [SHARED, SHARED], shadow: shadows[tone], shade: 0.34 };
};
const mix = (a: string, b: string, k: number) => `#${[1, 3, 5].map((i) => { const x = parseInt(a.slice(i, i + 2), 16), y = parseInt(b.slice(i, i + 2), 16); return Math.round(x + (y - x) * k).toString(16).padStart(2, '0'); }).join('')}`;
const between = (a: Look, b: Look, k: number): Look => { const g = mix(a.disc, b.disc, k); return { ...b, sky: [g, g], disc: g, shadow: mix(a.shadow, b.shadow, k) }; };
const ease = (k: number) => k * k * (3 - 2 * k);

/** The shared renderer paints a toy's face, a large head and a mat. This flow wants a plain adult on a plain floor. */
function plain(renderer: FormRenderer): void {
  type Inside = { matAt: () => void; program: (id: string, vs: string, fs: string) => unknown };
  const r = renderer as unknown as Inside, make = r.program.bind(renderer);
  r.matAt = () => undefined;
  r.program = (id, vs, fs) => make(id,
    vs.replace(/vec3 at=mix\(aPos,.*?,aExtra\.w\);/, 'vec3 at=aPos;'),
    fs.replace('dTop=trunk?tankAt(p):1., top=into(dTop)', 'dTop=tankAt(p), top=trunk?into(dTop):0.').replace(/base=mix\(base,uBlush,\(1\.-smoothstep\(\.3,1\.,cheek\)\)\*\.55\);/, '')
      .replace('q/vec2(.0078,.0115)', 'q/vec2(.0062,.0046)').replace(/base=mix\(base,vec3\(1\.\),into\(\(length\(\(vec2\(p\.x.*?\.003\)\);/, '')
      .replace('-.0024,abs(q.x-.001)-.0115)', '-.0013,abs(q.x-.001)-.0115)').replace('into(brow)', 'into(brow)*.7')
      .replace('-.0014,abs(p.x)-.0215', '-.0009,abs(p.x)-.0195').replace('9.*p.x*p.x', '2.*p.x*p.x')
      .replace('*step(0.,past)*.5*uShade', '*0.'));
}

/** Holds dumbbells where the bar would be. */
function withDumbbells(f: PlayerFrame, names: readonly string[], row: Float32Array): PlayerFrame {
  const t = f.track!; if (!t.hasBar) return f;
  const x = t.bones * STRIDE; row.set(f.row);
  ['handL', 'handR'].forEach((n, i) => { row.set([f.row[names.indexOf(n) * STRIDE + 4], f.row[x + 1], f.row[x + 2]], x + 3 + i * 3); row.set([1, 0, 0], x + 9 + i * 3); });
  return { ...f, row, track: held(t) };
}
const heldTracks = new WeakMap<object, NonNullable<PlayerFrame['track']>>();
function held(t: NonNullable<PlayerFrame['track']>) { let h = heldTracks.get(t); if (!h) { h = { ...t, hasBar: false, bells: 2 }; heldTracks.set(t, h); } return h; }

export class Person {
  private readonly canvas = document.createElement('canvas');
  private readonly renderer: FormRenderer; private readonly player: MotionPlayer; private readonly names: readonly string[]; private readonly row: Float32Array;
  private o: Options | null = null; private key = ''; private plays = -1; private raf = 0; private last = 0; private dirty = true; private slow = 0;
  private moveNow: Move | null = null; private moveNext: Move | null = null; private stopAt = 0; private began = 0; private moving = false;
  private from = lookFor('in'); private to = lookFor('in'); private tone: Tone = 'in'; private blend = 1;
  private top = 0; private bottom = 0; private yaw = 0; private mark = 0; private touch: [number, number] | null = null; private fresh = true; private ahead = '';

  constructor(bin: ArrayBuffer) {
    const body = createBody(anatomy as unknown as AnatomyHeader), figure = readFigure(figureHeader as unknown as FigureHeader, bin);
    this.names = body.names;
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' });
    this.renderer = new FormRenderer(this.canvas, figure, body, this.to, { definition: 0.75, mass: 0 }); plain(this.renderer);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 12, changeMs: 300 }); this.row = new Float32Array(this.player.frame.row.length);
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { this.player.suspend(); this.last = 0; if (!document.hidden) this.wake(); });
    const done = () => { this.touch = null; };
    this.canvas.addEventListener('pointerdown', (e) => { this.canvas.setPointerCapture(e.pointerId); this.touch = [e.clientX, e.clientY]; });
    this.canvas.addEventListener('pointermove', (e) => { if (!this.touch) return; this.yaw -= (e.clientX - this.touch[0]) * TURN; this.touch = [e.clientX, e.clientY]; this.wake(); });
    this.canvas.addEventListener('pointerup', done); this.canvas.addEventListener('pointercancel', done);
  }
  attach(el: HTMLElement): void { el.append(this.canvas); this.fresh = true; this.key = ''; }
  detach(): void { this.canvas.remove(); this.o = null; }

  show(o: Options): void {
    const first = this.fresh, key = `${o.move.id}|${o.against?.id ?? ''}`, far = this.o?.endFar; this.o = o;
    if (key !== this.key) { this.key = key; this.moveNext = o.move; this.player.load(figureFile(o.move, o.against)); this.plays = o.plays; this.play(); if (this.player.chosen === this.player.frame.track) this.arrive(); }
    else if (o.plays !== this.plays) { this.plays = o.plays; this.play(true); }
    // Put into the workout: the person finishes the rep and stands ready.
    else if (far && !o.endFar && !this.moving) { if (o.reduceMotion) this.player.seek(this.rest()); else { this.play(); this.began = this.player.frame.rep - REPS + 1; } }
    this.prepare(o);
    if (o.tone !== this.tone) { this.from = this.blend < 1 ? between(this.from, this.to, ease(this.blend)) : this.to; this.to = lookFor(o.tone); this.tone = o.tone; this.blend = o.reduceMotion || first ? 1 : 0; }
    if (first) { this.top = o.top; this.bottom = o.bottom; this.fresh = false; }
    this.wake();
  }
  private prepare(o: Options): void {
    const key = o.soon.map((m) => m.id).join(); if (key === this.ahead) return; this.ahead = key;
    const files = o.soon.filter((m) => m !== o.move).map((m) => figureFile(m, o.against)), next = () => { const f = files.shift(); if (!f || this.ahead !== key) return; this.player.preload(f); window.setTimeout(next, 120); };
    window.setTimeout(next, 250);
  }
  /** Two reps, or a still picture for someone who asked for less motion. */
  private play(asked = false): void { this.began = this.player.frame.rep; this.set(asked || !this.o?.reduceMotion); if (!this.moving) this.player.pause(); else this.player.play(); }
  private set(moving: boolean): void { if (moving === this.moving) return; this.moving = moving; const tell = this.o?.onMoving; queueMicrotask(() => tell?.(moving)); }
  private rest(): number { const m = this.moveNow!; return this.o?.endFar || this.o?.reduceMotion ? m.far : m.id === 'deadlift' ? 0.45 : 0; }
  private arrive(): void { this.moveNow = this.moveNext; this.yaw = this.moveNow!.view[0]; this.began = 0; if (!this.moving) this.player.seek(this.rest()); }

  private wake(): void { this.dirty = true; if (!this.raf && this.o) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; const o = this.o; if (!o || document.hidden || !this.renderer.ready) return;
    const dt = Math.min(100, this.last ? now - this.last : 16), track = this.player.frame.track; this.last = now; this.player.setSpeed(SPEED);
    let more = this.player.advance(now); const f = this.player.frame;
    if (f.track !== track) this.arrive();
    this.stopAt = this.rest();
    if (this.moving && this.player.chosen === f.track && f.rep - this.began >= REPS - (this.stopAt > 0 ? 1 : 0) && f.t >= this.stopAt) { this.player.pause(); this.player.seek(this.stopAt); this.set(false); more = true; }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / size.changeMs); more = true; }
    const k = o.reduceMotion ? 1 : 1 - Math.exp(-dt / 90), near = (a: number, b: number) => { const d = b - a; if (Math.abs(d) < 0.4) return b; more = true; return a + d * k; };
    this.top = near(this.top, o.top); this.bottom = near(this.bottom, o.bottom);
    const mark = o.marked ? 1 : 0; if (this.mark !== mark) { this.mark = o.reduceMotion ? mark : Math.abs(mark - this.mark) < 0.02 ? mark : this.mark + (mark - this.mark) * k; more = true; }
    if (more || this.dirty) { this.dirty = false; this.paint(); if (dt > 26) this.slow += 1; else this.slow = Math.max(0, this.slow - 0.25); if (this.slow > 14 && this.renderer.scale > 1) { this.renderer.scale = Math.max(1, this.renderer.scale - 0.5); this.slow = 0; } }
    if (more || this.dirty || this.moving || f.opacity < 1) this.raf = requestAnimationFrame(this.tick); else { this.player.suspend(); this.last = 0; }
  };
  private paint(): void {
    const r = this.renderer, W = this.canvas.clientWidth, H = this.canvas.clientHeight, m = this.moveNow; if (!this.player.frame.track || !m || W < 2 || H < 2) return;
    const f = m.hold === 'dumbbells' ? withDumbbells(this.player.frame, this.names, this.row) : this.player.frame, room = Math.max(80, H - this.top - this.bottom);
    r.look = this.blend < 1 ? between(this.from, this.to, ease(this.blend)) : this.to;
    r.show = { id: 'plain', name: 'Plain', flat: true, solid: this.mark * 0.85 } satisfies Show; r.level.fill(this.mark > 0.01 ? 0.3 : -1);
    r.follow(f); const base: View = { x: 0, y: 0, w: W, h: room, yaw: this.yaw, pitch: m.view[1], zoom: m.view[2] };
    r.render(f, [{ ...base, h: H, distance: r.fit(base) * H / room, rise: 0.5 - (this.top + room / 2) / H }]);
  }
}

let made: Promise<Person> | null = null;
export function openPerson(url: string): Promise<Person> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    const p = new Person(await res.arrayBuffer()); (window as unknown as { ed1Person?: Person }).ed1Person = p; return p;
  })();
  made.catch(() => { made = null; });
  return made;
}
