// The one live 3D person of these screens. They go to the moment a cue is about and stand still, or show one whole rep and
// stop. Web only: imported by Figure.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { STRIDE } from '../../../shared/figure3d/track';
import { MOVES, type MoveId, type Spot } from '../model';
import type { FigureProps, Places } from './figureProps';
import { CLINIC_LOOK, PLAIN } from './look';
import { FormRenderer, type View } from './renderer';

/** Where the camera stands: turn, height, closeness. */
const VIEW: Record<MoveId, readonly [number, number, number]> = {
  'back-squat': [0.72, 0.12, 1.08], 'bench-press': [2.2, 0.34, 1.06], 'bent-over-row': [1.05, 0.14, 1.06], 'reverse-lunge': [1.05, 0.12, 1.06], 'push-up': [1.2, 0.18, 1.12],
};
/** The joint that marks a part of the body, on the side nearest the camera. */
const JOINT: Record<Exclude<Spot, 'bar'>, string> = { feet: 'footL', knees: 'tibL', hips: 'pelvis', back: 'thorax', elbows: 'ulnaL', shoulders: 'humL' };
const LONGEST = 1500, SHORTEST = 260;
/** How much closer the camera comes to one part of the body, and how quickly. */
const NEAR = 1.55, GLIDE_MS = 150;
/** In a lineup everyone is drawn to one scale: metres to each side, metres up and down, and the height looked at. */
const LINED = { wide: 1.12, tall: 0.82, middle: 0.64 } as const;

export class FigureEngine {
  readonly canvas = document.createElement('canvas'); readonly bones: readonly string[];
  private readonly player: MotionPlayer; private readonly renderer: FormRenderer; private readonly watch: ResizeObserver;
  private host: HTMLElement | null = null; private shown: FigureProps | null = null; private raf = 0;
  private from = 0; private to = 0; private ms = 0; private began = 0; private whole = false; private turned = 0; private lined = 0; private asked = '';
  /** Where the camera looks and how close it is, on its way to where it should. */ private aim: number[] | null = null; private last = 0;

  constructor(bin: ArrayBuffer) {
    const body = createBody(anatomy as unknown as AnatomyHeader); this.bones = body.names;
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' });
    this.renderer = new FormRenderer(this.canvas, readFigure(figureHeader as unknown as FigureHeader, bin), body, CLINIC_LOOK, PLAIN);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: MOVES.length, changeMs: 0 }); this.player.pause();
    this.watch = new ResizeObserver(() => this.wake()); this.watch.observe(this.canvas);
    let x: number | null = null;
    this.canvas.addEventListener('pointerdown', (e) => { if (!this.shown?.turns) return; x = e.clientX; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => { if (x === null) return; this.turned -= (e.clientX - x) * 0.011; x = e.clientX; this.wake(); });
    for (const end of ['pointerup', 'pointercancel']) this.canvas.addEventListener(end, () => { x = null; });
  }

  attach(host: HTMLElement): void { this.host = host; this.shown = null; this.turned = 0; this.lined = 0; host.append(this.canvas); this.wake(); }
  detach(host: HTMLElement): void { if (this.host !== host) return; this.host = null; this.shown = null; this.canvas.remove(); cancelAnimationFrame(this.raf); this.raf = 0; }

  show(next: FigureProps): void {
    // The clock of a rest renders the page four times a second. A person who has not been asked for anything new is not drawn again.
    const { onPlaces: _p, onMoment: _m, onEnd: _e, label: _l, look, ...rest } = next, asked = JSON.stringify(rest); if (this.shown && this.asked === asked && this.shown.look === look) { this.shown = next; return; } this.asked = asked;
    const was = this.shown, fresh = was?.move !== next.move, now = performance.now(); this.shown = next; if (next.look) this.renderer.look = next.look;
    if (fresh) {
      this.player.load(EXERCISE_FILES[next.move]); this.turned = 0; this.whole = false; this.aim = null;
      const after = MOVES[MOVES.findIndex((m) => m.id === next.move) + 1]; if (after) window.setTimeout(() => this.player.preload(EXERCISE_FILES[after.id]), 900);
    }
    if (was?.lineup?.join() !== next.lineup?.join()) this.lined = 0;
    const seconds = this.player.frame.track?.seconds ?? 4;
    if ((next.run ?? 0) > (was?.run ?? 0)) { this.whole = true; this.from = 0; this.to = 1; this.ms = seconds * 1000; this.began = now; }
    else if (fresh || next.direct) { this.whole = false; this.from = this.to = next.at; this.ms = 0; }
    // While a whole rep plays, the cues change with it and must not send the person elsewhere.
    else if (was && was.at !== next.at && !this.whole) {
      this.from = this.player.frame.t; this.to = next.at; this.began = now;
      this.ms = next.calm ? 0 : Math.min(LONGEST, Math.max(SHORTEST, Math.abs(this.to - this.from) * seconds * 800));
    }
    this.wake();
  }

  private wake(): void { if (!this.raf && this.host) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; if (!this.host || !this.shown || !this.renderer.ready) return;
    const k = this.ms ? Math.min(1, Math.max(0, (now - this.began) / this.ms)) : 1, t = this.from + (this.to - this.from) * (this.whole ? k : k * k * (3 - 2 * k));
    // The end of a rep is its beginning, so 1 is drawn as the last moment before it.
    this.player.seek(Math.min(t, 0.9999)); this.player.advance(now); const travels = this.follow(now); this.draw(now);
    if (this.whole) this.shown.onMoment?.(t);
    if (k < 1 || travels) this.wake();
    if (k < 1) return;
    // A rep that has been shown goes back to the moment of the cue.
    if (this.whole) { this.whole = false; this.from = 0; this.to = this.shown.at; this.ms = this.shown.calm ? 0 : 600; this.began = now; this.shown.onEnd?.(); this.wake(); }
  };
  /** Moves the camera on. True while it still travels. */
  private follow(now: number): boolean {
    const o = this.shown!, r = this.renderer, dt = Math.min(60, Math.max(0, now - this.last)); this.last = now; r.follow(this.player.frame);
    const p = o.near ? this.spot(o.near) : null, middle = r.middle, goal = p ? [...p.map((x, i) => x + (middle[i] - x) * 0.25), NEAR] : [...middle, 1];
    if (!this.aim || o.calm) { this.aim = goal; return false; }
    const k = 1 - Math.exp(-dt / GLIDE_MS); this.aim = this.aim.map((x, i) => x + (goal[i] - x) * k);
    if (this.aim.every((x, i) => Math.abs(x - goal[i]) < 0.002)) { this.aim = goal; return false; } return true;
  }
  private draw(now: number): void {
    const { player, renderer: r } = this, o = this.shown!, w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (w < 2 || h < 2) return;
    const [yaw, pitch, zoom] = o.view ?? VIEW[o.move], aim = this.aim ?? [...r.middle, 1], view: View = { x: 0, y: 0, w, h, yaw: yaw + this.turned, pitch, zoom: zoom * aim[3], focus: aim.slice(0, 3), shift: o.shift ?? 0, rise: o.rise ?? 0 };
    if (o.lineup) { this.drawLineup(o.lineup, view, now); return; }
    if (o.moments) { this.drawMoments(o.moments, view, now); return; }
    r.render(player.frame, [view]); o.onPlaces?.(this.places(view));
  }
  /** Each moment has its own share of the width. The one the cue is about is drawn last, so the clock stays with it. */
  private drawMoments(moments: readonly number[], v: View, now: number): void {
    const { player, renderer: r } = this, t = player.frame.t, live = moments.reduce((best, m, i) => (Math.abs(m - this.shown!.at) < Math.abs(moments[best] - this.shown!.at) ? i : best), 0), w = v.w / moments.length;
    const one = (i: number, when: number) => { player.seek(when); player.advance(now); r.render(player.frame, [{ ...v, x: i * w, w }]); };
    moments.forEach((m, i) => { if (i !== live) one(i, m); }); one(live, t);
  }
  /** One more movement is worked out in each frame, so the first is there at once and nothing waits for the last. */
  private drawLineup(moves: readonly MoveId[], v: View, now: number): void {
    const { player, renderer: r } = this, h = v.h / moves.length; this.lined = Math.min(moves.length, this.lined + 1);
    moves.slice(0, this.lined).forEach((id, i) => {
      const cues = MOVES.find((m) => m.id === id)?.cues; player.load(EXERCISE_FILES[id]); player.seek(cues?.[1].at ?? 0); player.advance(now); r.follow(player.frame);
      const [yaw, pitch] = VIEW[id], one: View = { ...v, y: i * h, h, yaw, pitch, zoom: 1 }; r.render(player.frame, [{ ...one, distance: r.reach(one, LINED.wide, LINED.tall), focus: [0, Math.min(LINED.middle, r.middle[1] + 0.06), r.middle[2]] }]);
    });
    if (this.lined < moves.length) this.wake();
  }
  private spot(spot: Spot): readonly number[] | null {
    const { row, track } = this.player.frame; if (!track) return null; const joint = (name: string) => { const o = this.bones.indexOf(name) * STRIDE + 4; return o < 4 ? null : [row[o], row[o + 1], row[o + 2]]; };
    if (spot !== 'bar') return joint(JOINT[spot]); const x = track.bones * STRIDE, hand = joint('handL') ?? [0, 0, 0]; return track.hasBar ? [hand[0], row[x + 1], row[x + 2]] : hand;
  }
  private places(v: View): Places {
    const { vp } = this.renderer.camera(v), out: Places = {};
    const put = (p: readonly number[]): readonly [number, number] => {
      const q = [0, 1, 3].map((i) => vp[i] * p[0] + vp[4 + i] * p[1] + vp[8 + i] * p[2] + vp[12 + i]); return [Math.round((q[0] / q[2] + 1) / 2 * v.w), Math.round((1 - q[1] / q[2]) / 2 * v.h)];
    };
    for (const spot of ['bar', ...Object.keys(JOINT)] as Spot[]) { const p = this.spot(spot); if (p) out[spot] = put(p); }
    return out;
  }
}

let made: Promise<FigureEngine> | null = null;
/** The shared person, made on first use. A failure is not kept, so the next screen may try again. */
export function figureEngine(url: string): Promise<FigureEngine> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    return new FigureEngine(await res.arrayBuffer());
  })();
  made.catch(() => { made = null; });
  return made;
}
