// The live 3D person of these layouts. It shows the movement once, comes to rest where the cue applies, and stops.
// One hidden WebGL canvas draws for every picture on screen, and each picture keeps its own copy, so a page may hold several.
// Web only: imported by Figure.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import { createBody, type AnatomyHeader, type Body } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { STRIDE } from '../../../shared/figure3d/track';
import type { MoveId, Place } from '../model';
import type { FigureProps } from './figureProps';
import { DAYLIGHT, PLAIN } from './person';
import { FormRenderer, type View } from './renderer';

const VIEW: Record<MoveId, readonly [yaw: number, pitch: number, zoom: number]> = {
  'back-squat': [0.95, 0.1, 1.08], 'bent-over-row': [1.05, 0.12, 1.08], 'push-up': [1.15, 0.16, 1.1], 'calf-raise': [0.7, 0.08, 1.08], 'reverse-lunge': [1.0, 0.1, 1.06], 'lateral-raise': [0.45, 0.08, 1.06],
};
const PART: Record<Place, readonly string[]> = { shoulders: ['humL', 'humR'], hips: ['pelvis'], knees: ['tibL', 'tibR'], elbows: ['ulnaL', 'ulnaR'], hands: ['handL', 'handR'], feet: ['footL', 'footR'] };
/** A calm pace to follow with the eyes. */
const PACE = 0.85;
type Host = { canvas: HTMLCanvasElement; props: FigureProps; began: number; from: number; to: number; ms: number; t: number };

export class FigureEngine {
  private readonly gl = document.createElement('canvas');
  private readonly body: Body; private readonly player: MotionPlayer; private readonly renderer: FormRenderer;
  private readonly hosts = new Set<Host>(); private raf = 0; private loaded = ''; private lastView: View | null = null;

  constructor(bin: ArrayBuffer) {
    this.body = createBody(anatomy as unknown as AnatomyHeader);
    this.renderer = new FormRenderer(this.gl, readFigure(figureHeader as unknown as FigureHeader, bin), this.body, DAYLIGHT, PLAIN);
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.onRestored = () => { for (const h of this.hosts) this.paint(h); };
    this.player = new MotionPlayer(this.body, { cache: 8, changeMs: 0 }); this.player.pause();
  }
  attach(canvas: HTMLCanvasElement, props: FigureProps): Host {
    const host: Host = { canvas, props, began: 0, from: 0, to: 0, ms: 0, t: 0 }; this.hosts.add(host); this.start(host, !props.quiet); return host;
  }
  detach(host: Host): void { this.hosts.delete(host); }
  update(host: Host, props: FigureProps): void {
    const was = host.props; host.props = props;
    const moved = was.move !== props.move || was.at !== props.at || was.again !== props.again;
    if (moved) this.start(host, was.move !== props.move || was.again !== props.again); else this.wake();
  }
  /** `whole` shows one entire rep that starts and ends at the cue's moment. Otherwise the person only goes from where they are to the new moment. */
  private start(host: Host, whole: boolean): void {
    const { props } = host; this.use(props.move); const seconds = this.player.frame.track?.seconds ?? 4;
    host.from = whole ? props.at : host.t; host.to = whole ? 1 + props.at : props.at;
    host.ms = props.still || props.plate ? 0 : whole ? seconds / PACE * 1000 : Math.min(900, Math.abs(host.to - host.from) * seconds * 1400);
    host.began = performance.now() + (whole && host.ms ? 420 : 0); this.wake();
  }
  resized(host: Host): void { this.paint(host); if (!host.ms) this.tellPlaces(host); }
  private wake(): void { if (!this.raf) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; let more = false;
    for (const h of this.hosts) {
      const k = h.ms ? Math.min(1, Math.max(0, (now - h.began) / h.ms)) : 1, whole = h.to >= 1, e = whole ? k : k * k * (3 - 2 * k);
      h.t = h.from + (h.to - h.from) * e; if (k >= 1 && whole) { h.t = h.props.at; h.from = h.to = h.props.at; h.ms = 0; }
      if (h.ms || !h.canvas.dataset.still || h.canvas.dataset.still !== this.key(h)) this.paint(h);
      if (k < 1) more = true; else { h.canvas.dataset.still = this.key(h); this.tellPlaces(h); }
    }
    if (more) this.wake();
  };
  private key(h: Host): string { const { move, at, camera, person, plate } = h.props; return JSON.stringify([move, at, camera, person.shirt, plate, h.canvas.clientWidth, h.canvas.clientHeight]); }
  private use(move: MoveId): void { if (this.loaded !== move) { this.player.load(EXERCISE_FILES[move]); this.loaded = move; } }

  private paint(h: Host): void {
    const { canvas, props } = h, r = this.renderer, w = canvas.clientWidth, high = canvas.clientHeight; if (w < 4 || high < 4 || !r.ready) return;
    this.use(props.move); r.look = props.person;
    const c = props.camera ?? {}, [yaw, pitch, zoom] = VIEW[props.move], ctx = canvas.getContext('2d'); if (!ctx) return;
    const W = Math.round(w * r.scale), H = Math.round(high * r.scale); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } else ctx.clearRect(0, 0, W, H);
    const draw = (at: number, wide: number) => {
      this.player.seek(Math.min(Math.max(0, at % 1), 0.9999)); const f = this.player.frame; r.wide = wide; r.high = high; r.follow(f);
      const view: View = { x: 0, y: 0, w: wide, h: high, yaw: c.yaw ?? yaw, pitch: c.pitch ?? pitch, zoom: c.zoom ?? zoom, shift: c.shift ?? 0, rise: c.rise ?? 0 };
      if (c.part) {
        // First the whole movement, then the picture comes close to the part the cue is about.
        const near = h.ms && h.to >= 1 ? Math.min(1, Math.max(0, (h.t - h.from - 0.55) / 0.45)) : 1, k = near * near * (3 - 2 * near), part = this.middleOf(PART[c.part], f.row), all = r.middle;
        view.focus = all.map((x, i) => x + (part[i] - x) * k); view.zoom = zoom * 0.96 + ((c.zoom ?? zoom) - zoom * 0.96) * k; view.rise = (c.rise ?? 0) * k; view.shift = (c.shift ?? 0) * k;
      }
      this.lastView = view; r.render(f, [view]);
    };
    if (props.plate) {
      const wide = props.plate.some((m) => m.x !== 0.5) ? Math.round(w * 0.62) : w;
      for (const m of props.plate) { draw(m.at, wide); ctx.globalAlpha = m.strength; ctx.drawImage(this.gl, Math.round((m.x * w - wide / 2) * r.scale), 0); }
      ctx.globalAlpha = 1;
    } else { draw(h.t, w); ctx.drawImage(this.gl, 0, 0); }
  }
  /** Finds the parts of the body in the picture that was just drawn. */
  private tellPlaces(h: Host): void {
    const { onPlaces, plate } = h.props, view = this.lastView; if (!onPlaces || plate || !view) return;
    const { vp } = this.renderer.camera(view), row = this.player.frame.row, out = {} as Record<Place, readonly [number, number]>;
    for (const place of Object.keys(PART) as Place[]) { const [x, y, z] = this.middleOf(PART[place], row), at = (r: number) => vp[r] * x + vp[4 + r] * y + vp[8 + r] * z + vp[12 + r], w = at(3) || 1; out[place] = [at(0) / w * 0.5 + 0.5, 0.5 - at(1) / w * 0.5]; }
    onPlaces(out);
  }
  private middleOf(bones: readonly string[], row: Float32Array): number[] {
    // With one heel off the floor behind the body, the foot that matters is the one that stands.
    if (bones === PART.feet) { const high = bones.map((b) => row[this.body.names.indexOf(b) * STRIDE + 5]); if (Math.abs(high[0] - high[1]) > 0.04) return this.middleOf([bones[high[0] < high[1] ? 0 : 1]], row); }
    const sum = [0, 0, 0]; let n = 0;
    for (const b of bones) { const i = this.body.names.indexOf(b); if (i < 0) continue; const o = i * STRIDE + 4; sum[0] += row[o]; sum[1] += row[o + 1]; sum[2] += row[o + 2]; n += 1; }
    return n ? sum.map((x) => x / n) : [0, 0.9, 0];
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
