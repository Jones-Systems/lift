// Draws the 3D person for the movement-check set: as the sample "clip" the phone filmed, or on the page as a guide.
// Web only. One hidden WebGL canvas draws every picture; each <Person> keeps its own flat copy, so two clips can play side
// by side in step. The figure, skeleton and renderer are the app's own (variants/d/body and features/shared/figure3d);
// only the clothes, the room and the camera are chosen here.
import { Asset } from 'expo-asset';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import type { Look } from '../../../variants/d/body/looks';
import { FormRenderer, type Bounds, type View } from '../../../variants/d/body/renderer';
import { createBody, type AnatomyHeader, type Body } from '../../shared/figure3d/body';
import { parseExercise } from '../../shared/figure3d/exercise';

import { compileTrack, EXTRA, phaseAt, sampleTrack, STRIDE, type Track } from '../../shared/figure3d/track';
import type { PlayerFrame } from '../../shared/figure3d/player';
import { LIFT_FILES, peakOf, type Clip, type LiftId } from './data';
import { room, type RoomId } from './tokens';

export type Joint = 'hip' | 'knee' | 'ankle' | 'shoulder' | 'elbow' | 'wrist' | 'head' | 'toe' | 'bar';
const BONE: Record<Joint, string> = { hip: 'femL', knee: 'tibL', ankle: 'footL', shoulder: 'humL', elbow: 'ulnaL', wrist: 'handL', head: 'head', toe: 'toeL', bar: 'handL' };
/** Something drawn on the picture, always from where the joints really are in that frame. */
export type Mark =
  | { kind: 'level'; at: Joint; color: string; dash?: boolean; /** Edge to edge, so it runs on into the next picture. */ through?: boolean }
  | { kind: 'height'; metres: number; color: string }
  | { kind: 'dot'; at: Joint; color: string }
  | { kind: 'limb'; joints: readonly Joint[]; color: string };
/** Where the phone stands. `side` and `up` move the picture in metres; `zoom` above 1 comes closer. */
export type Framing = { yaw?: number; pitch?: number; zoom?: number; side?: number; up?: number };
export type Shot = {
  clip: Clip; /** Which moment: whole number is the rep, the rest is how far through it. */ at: number;
  room: RoomId; framing?: Framing; /** 0 is well lit, 1 is too dark to see. */ dim?: number;
  /** Somebody else stands in the picture. */ other?: 'seen' | 'blurred'; hideFace?: boolean; marks?: readonly Mark[];
  /** Another clip laid over this one. */ over?: { clip: Clip; at: number; strength: number; framing?: Framing };
  /** An empty room, before anyone steps in. With `over`, a faint figure shows where to stand. */ empty?: boolean;
};

const HALF = Math.PI / 2;
/** From the side, at hip height: the view Form reads. */
export const SIDE: Required<Framing> = { yaw: HALF, pitch: 0.035, zoom: 1, side: 0, up: 0 };
/** Every lift is shown at one scale, so clips can be laid side by side: metres of height in the picture. */
const TALL = 2.12, TALL_PRESS = 2.5, FOV = 0.27;

/** Knee height of the person in the sample clips, in centimetres from the floor. */
export const KNEE = 41;
/** Where a height above the floor falls in a side-view picture `w` by `h`, in points from its top, and back again. */
export function pictureHeight(lift: LiftId, w: number, h: number): { y: (metres: number) => number; metres: (y: number) => number } {
  const tall = lift === 'overhead-press' ? TALL_PRESS : TALL, scale = h / Math.max(tall, 1.72 * h / Math.max(1, w)), mid = tall / 2 - 0.12;
  return { y: (m) => h / 2 - (m - mid) * scale, metres: (y) => mid + (h / 2 - y) / scale };
}

type Inner = { bounds: Bounds; shown: Track | null; matSize: () => [number, number]; program: (id: string, vs: string, fs: string) => unknown };

/** The app's figure with natural proportions and a T-shirt: only paint and head size change, never a pose. */
function refine(id: string, vs: string, fs: string): [string, string] {
  const v = vs.replaceAll('*1.120,', '*1.000,').replaceAll('*1.120', '*1.000');
  if (id !== 'body') return [v, fs];
  const f = fs
    .replace('hole=ax-(.215-.1*smoothstep(1.22,1.37,p.y))', 'hole=(p.y<1.235?ax-.215:1.235-p.y)')
    .replace('(p.z>0.?1.335:1.4)', '(p.z>0.?1.392:1.425)')
    .replace('vec2(.0078,.0115)', 'vec2(.0092,.0044)')
    .replace('p.y-1.5035-9.*p.x*p.x', 'p.y-1.5035-1.5*p.x*p.x')
    .replace('.0014,abs(p.x)-.0215', '.0009,abs(p.x)-.0185');
  return [v, f];
}

class Studio {
  readonly body: Body; private readonly r: FormRenderer; private readonly inner: Inner; private readonly canvas: HTMLCanvasElement;
  private readonly tracks = new Map<LiftId, { track: Track; bounds: Bounds }>(); private readonly row: Float32Array; private version = 0; private size: [number, number] = [2, 2];

  constructor(figure: ReturnType<typeof readFigure>) {
    this.body = createBody(anatomy as unknown as AnatomyHeader);
    this.canvas = document.createElement('canvas');
    // The canvas is never on the page, so it states its own size.
    Object.defineProperty(this.canvas, 'clientWidth', { get: () => this.size[0] }); Object.defineProperty(this.canvas, 'clientHeight', { get: () => this.size[1] });
    this.r = new FormRenderer(this.canvas, figure, this.body, lookFor('home'), { definition: 0.35, mass: -0.05 });
    this.inner = this.r as unknown as Inner; const made = this.inner.program.bind(this.r);
    this.inner.program = (id, vs, fs) => made(id, ...refine(id, vs, fs));
    this.r.show = { id: 'none', name: 'None', solid: 0 }; this.r.level.fill(-1); this.r.disc = [-9, -9, 0.001];
    this.row = new Float32Array(this.body.names.length * STRIDE + EXTRA);
  }
  private lift(id: LiftId): { track: Track; bounds: Bounds } {
    const hit = this.tracks.get(id); if (hit) return hit;
    const parsed = parseExercise(LIFT_FILES[id]); if (!parsed.ok) throw new Error(parsed.errors[0]);
    const track = compileTrack(this.body, parsed.exercise), b: Bounds = { y0: 0, y1: track.hasBar && id === 'overhead-press' ? 2.4 : 1.9, z0: -0.75, z1: 0.75, r: 0.75 }, made = { track, bounds: b };
    this.tracks.set(id, made); return made;
  }
  /** Fills the pose for one moment of a clip. A rep that stops short follows the same path and turns round early. */
  private pose(clip: Clip, at: number): { track: Track; bounds: Bounds } {
    const { track, bounds } = this.lift(clip.lift), n = clip.reach.length, rep = Math.min(n - 1, Math.max(0, Math.floor(at))), s = at >= n ? 0 : at - Math.floor(at), reach = clip.reach[rep] ?? 1;
    const { peakFrom, peakTo } = peakOf(clip.lift), e = track.exercise, want = phaseAt(e, s).depth * reach;
    let t = s;
    if (reach < 0.999) {
      let [lo, hi] = s < (peakFrom + peakTo) / 2 ? [0, peakFrom] : [1, peakTo];
      for (let i = 0; i < 20; i += 1) { const mid = (lo + hi) / 2; if (phaseAt(e, mid === 1 ? 0 : mid).depth < want) lo = mid; else hi = mid; }
      t = (lo + hi) / 2;
    }
    sampleTrack(track, t, this.row); return { track, bounds };
  }
  private joint(name: Joint): number[] { const o = name === 'bar' && this.row[this.body.names.length * STRIDE + 1] ? this.body.names.length * STRIDE : this.body.names.indexOf(BONE[name]) * STRIDE + 4; return [this.row[o], this.row[o + 1], this.row[o + 2]]; }
  /** Where the joints are, in metres from the floor, for the words that describe a clip. */
  joints(clip: Clip, at: number): Record<Joint, number[]> { this.pose(clip, at); return Object.fromEntries((Object.keys(BONE) as Joint[]).map((j) => [j, this.joint(j)])) as Record<Joint, number[]>; }

  private view(clip: Clip, w: number, h: number, f: Required<Framing>, z: number): View {
    const tall = clip.lift === 'overhead-press' ? TALL_PRESS : TALL, need = Math.max(tall, 1.72 * h / w), mid = tall / 2 - 0.12;
    const cos = Math.cos(f.yaw), sin = Math.sin(f.yaw);
    return { x: 0, y: 0, w, h, yaw: f.yaw, pitch: f.pitch, zoom: f.zoom, distance: need / 2 / Math.tan(FOV / 2), focus: [cos * -f.side, mid + f.up, z + sin * f.side] };
  }
  private paint(clip: Clip, at: number, view: View): void {
    const { track, bounds } = this.pose(clip, at); this.inner.bounds = bounds; this.inner.shown = track;
    const frame: PlayerFrame = { version: (this.version += 1), row: this.row, t: 0, rep: 0, phase: 'start', depth: 0, track, opacity: 1 };
    this.r.render(frame, [view]);
  }
  draw(out: HTMLCanvasElement, w: number, h: number, dpr: number, shot: Shot): void {
    const W = Math.round(w * dpr), H = Math.round(h * dpr), g = out.getContext('2d'); if (!g || W < 2 || H < 2) return;
    if (out.width !== W || out.height !== H) { out.width = W; out.height = H; }
    // Only ever grows, so clips of different sizes do not make the graphics memory churn.
    const need: [number, number] = [Math.max(this.size[0], W), Math.max(this.size[1], H)]; this.size = need; this.r.scale = 1;
    const page = room[shot.room].page; this.inner.matSize = page ? () => [0.001, 0.001] : () => [7, 7];
    this.r.look = lookFor(shot.room);
    const f = { ...SIDE, ...shot.framing }, view = this.view(shot.clip, W, H, f, 0.02);
    const put = (alpha = 1) => { g.globalAlpha = alpha; g.drawImage(this.canvas, 0, 0, W, H, 0, 0, W, H); g.globalAlpha = 1; };
    if (shot.empty) { this.paint(shot.clip, 0, { ...view, focus: [view.focus![0], view.focus![1], view.focus![2] + 5] }); put(); if (shot.over) { this.paint(shot.over.clip, shot.over.at, view); put(shot.over.strength); } this.light(g, W, H, shot); return; }
    this.paint(shot.clip, shot.at, view);
    const px = this.projector(view), pts = Object.fromEntries((Object.keys(BONE) as Joint[]).map((j) => [j, px(this.joint(j))])) as Record<Joint, [number, number]>;
    const metre = Math.abs(px([0, 1, 0])[1] - px([0, 0, 0])[1]); put();
    if (shot.over) { this.paint(shot.over.clip, shot.over.at, shot.over.framing ? this.view(shot.over.clip, W, H, { ...SIDE, ...shot.over.framing }, 0.02) : view); put(shot.over.strength); }
    if (shot.other) {
      const wide = Math.round(W * 0.24), cut = document.createElement('canvas'); cut.width = wide; cut.height = H;
      this.paint({ ...shot.clip, lift: 'biceps-curl', reach: [1] }, 0.1, { ...view, w: wide, focus: [0, view.focus![1], 0.02] });
      const c = cut.getContext('2d')!; c.drawImage(this.canvas, 0, 0, wide, H, 0, 0, wide, H);
      if (shot.other === 'blurred') soften(c, 0, 0, wide, H, 14);
      g.drawImage(cut, 0, 0);
    }
    if (shot.hideFace) { const [x, y] = pts.head, r = metre * 0.17, top = y - metre * 0.09; g.save(); g.beginPath(); g.arc(x, top, r, 0, Math.PI * 2); g.clip(); soften(g, x - r, top - r, r * 2, r * 2, 7); g.restore(); }
    this.light(g, W, H, shot);
    for (const m of shot.marks ?? []) this.mark(g, m, pts, px, W, dpr);
  }
  private light(g: CanvasRenderingContext2D, W: number, H: number, shot: Shot): void {
    if (!shot.dim) return; g.fillStyle = `rgba(20,26,28,${(shot.dim * 0.86).toFixed(3)})`; g.fillRect(0, 0, W, H);
  }
  private projector(view: View): (p: number[]) => [number, number] {
    const { vp } = this.r.camera(view);
    return (p) => { const c = [0, 1, 3].map((r) => vp[r] * p[0] + vp[r + 4] * p[1] + vp[r + 8] * p[2] + vp[r + 12]); return [(c[0] / c[2] * 0.5 + 0.5) * view.w, (0.5 - c[1] / c[2] * 0.5) * view.h]; };
  }
  private mark(g: CanvasRenderingContext2D, m: Mark, pts: Record<Joint, [number, number]>, px: (p: number[]) => [number, number], W: number, dpr: number): void {
    g.lineWidth = 2.5 * dpr; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = m.color; g.fillStyle = m.color; g.setLineDash([]);
    const across = (y: number, dash?: boolean, edge = 14) => { if (dash) g.setLineDash([2 * dpr, 7 * dpr]); g.beginPath(); g.moveTo(edge * dpr, y); g.lineTo(W - edge * dpr, y); g.stroke(); g.setLineDash([]); };
    if (m.kind === 'level') across(pts[m.at][1], m.dash, m.through ? 0 : 14);
    else if (m.kind === 'height') across(px([0, m.metres, 0])[1]);
    else if (m.kind === 'dot') { const [x, y] = pts[m.at]; g.beginPath(); g.arc(x, y, 7 * dpr, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#ffffff'; g.stroke(); }
    else { g.beginPath(); m.joints.forEach((j, i) => { const [x, y] = pts[j]; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); }
  }
}
/** Hides detail for good: the picture is made tiny and stretched back. */
function soften(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cells: number): void {
  const small = document.createElement('canvas'), k = cells / Math.min(w, h); small.width = Math.max(2, Math.round(w * k)); small.height = Math.max(2, Math.round(h * k));
  const s = small.getContext('2d')!; s.imageSmoothingEnabled = true; s.drawImage(g.canvas, x, y, w, h, 0, 0, small.width, small.height); g.imageSmoothingEnabled = true; g.drawImage(small, 0, 0, small.width, small.height, x, y, w, h);
}
const looks = new Map<RoomId, Look>();
function lookFor(id: RoomId): Look { const hit = looks.get(id); if (hit) return hit; const made = room[id].look as unknown as Look; looks.set(id, made); return made; }

let made: Promise<Studio> | null = null;
export function studio(): Promise<Studio> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri); if (!res.ok) throw new Error('The figure did not download');
    return new Studio(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; });
  return made;
}
export type { Studio };
