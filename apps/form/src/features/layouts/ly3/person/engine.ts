// Draws every 3D person on a screen with one hidden WebGL canvas and copies each picture into its own place, so three people
// can stand side by side while the figure loads once. A person moves only while something changes, then stands still.
// Web only: imported by Person.web.tsx alone.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import type { Vec } from '../../../shared/figure3d/math';
import type { PlayerFrame } from '../../../shared/figure3d/player';
import { blendRows, phaseAt } from '../../../shared/figure3d/track';
import { readFigure, type FigureHeader } from '../../../../variants/d/body/asset';
import { SHOWS } from '../../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../../variants/d/body/renderer';
import { isSplit, lookFor, type LookId } from './looks';
import { calmShader, SHAPE } from './face';
import { Poses, type Scene } from './poses';
import type { Camera, Guide, Points } from './props';

const FOV = 0.27, TURN = 0.011, REPS = 2;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const soft = (k: number) => k * k * (3 - 2 * k);
/** The figure as it is drawn now, on its way to where it should be. */
export type Host = {
  canvas: HTMLCanvasElement; scene: Scene; key: string; look: LookId; camera: Camera; guide: Guide; line: string; calm: boolean; marks: boolean; onPoints?: (p: Points) => void; onStopped?: () => void;
  row: Float32Array | null; from: Float32Array | null; blend: number; t: number; reps: number; cam: Required<Camera>; last: number; dirty: boolean; dragging: boolean; told: string;
};
const full = (c: Camera): Required<Camera> => ({ yaw: c.yaw, pitch: c.pitch ?? 0.03, y: c.y, tall: c.tall, x: c.x ?? 0 });

export class Studio {
  private readonly gl = document.createElement('canvas'); private readonly renderer: FormRenderer; private readonly poses: Poses; private readonly figure: ReturnType<typeof readFigure>;
  private readonly hosts = new Set<Host>(); private raf = 0; private version = 0; private w = 1; private h = 1;
  constructor(figure: ReturnType<typeof readFigure>) {
    const body = createBody(anatomy as unknown as AnatomyHeader); this.figure = figure; this.poses = new Poses(body);
    // The canvas is never on the page, so it says its own size.
    Object.defineProperty(this.gl, 'clientWidth', { get: () => this.w }); Object.defineProperty(this.gl, 'clientHeight', { get: () => this.h });
    const r = this.renderer = new FormRenderer(this.gl, figure, body, lookFor('mist'), SHAPE);
    r.show = SHOWS.find((s) => s.flat)!; r.disc = [0, 0, -1]; r['matAt'] = () => undefined; r['matSize'] = () => [20, 20];
    const program = r['program'].bind(r); r['program'] = (id, vs, fs) => program(id, calmShader(vs), calmShader(fs).replace('mix(uBot,uTop,smoothstep(0.,1.,vP.y))', '(uDisc.z<-1.5?(vP.x<.5?uTop:uBot):mix(uBot,uTop,smoothstep(0.,1.,vP.y)))'));
    r.onRestored = () => { for (const h of this.hosts) h.dirty = true; this.wake(); };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { for (const h of this.hosts) h.last = 0; this.wake(); } });
  }
  add(h: Host): void { this.hosts.add(h); h.dirty = true; this.wake(); }
  remove(h: Host): void { this.hosts.delete(h); }
  wake(h?: Host): void { if (h) h.dirty = true; if (!this.raf) this.raf = requestAnimationFrame(this.tick); }
  /** The pose glides to a new scene. Without motion it is simply there. */
  change(h: Host, scene: Scene, key: string): void {
    if (key === h.key) return;
    h.from = h.row && !h.calm ? h.row.slice() : null; h.blend = h.from ? 0 : 1; h.scene = scene; h.key = key; h.t = 0; h.reps = 0; this.wake(h);
  }
  /** Shows a movement twice, then stands still. */
  play(h: Host): void { h.t = 0; h.reps = REPS; h.from = h.row?.slice() ?? null; h.blend = h.calm ? 1 : 0; this.wake(h); }

  private readonly tick = (now: number): void => {
    this.raf = 0; if (document.hidden || !this.renderer.ready) return; let more = false;
    for (const h of this.hosts) {
      const dt = Math.min(100, h.last ? now - h.last : 16); let busy = false; h.last = now;
      const track = this.poses.trackOf(h.scene), hold = 'move' in h.scene ? h.scene.at ?? 0 : 0; h.row ??= new Float32Array(track.row);
      if (h.blend < 1) { h.blend = Math.min(1, h.blend + dt / 420); busy = true; } else if (h.reps > 0) {
        h.t += dt / 1000 / track.seconds; busy = true;
        if (h.t >= 1) { h.t -= 1; h.reps -= 1; if (h.reps <= 0) { h.reps = 0; h.t = 0; h.from = h.row.slice(); h.blend = h.calm ? 1 : 0; h.onStopped?.(); } }
      }
      const goal = full(h.camera), k = h.calm || h.dragging ? 1 : 1 - Math.exp(-dt / 130);
      for (const part of ['yaw', 'pitch', 'y', 'tall', 'x'] as const) { const d = goal[part] - h.cam[part]; if (Math.abs(d) > 0.0006) { h.cam[part] += Math.abs(d) < 0.002 ? d : d * k; busy = true; } else h.cam[part] = goal[part]; }
      if (busy || h.dirty) {
        h.dirty = false; const aim = new Float32Array(track.row); this.poses.write(h.scene, h.reps > 0 ? h.t : this.momentOf(track, hold), aim);
        if (h.blend < 1 && h.from) blendRows(h.from, 0, aim, 0, soft(h.blend), track.bones, track.row, h.row); else h.row.set(aim);
        this.paint(h, track);
      }
      if (busy) more = true; else { h.last = 0; this.tell(h); }
    }
    if (more) this.wake();
  };
  /** The moment of the rep when the movement has gone this far. */
  private momentOf(track: ReturnType<Poses['trackOf']>, depth: number): number {
    if (depth <= 0) return 0; for (let t = 0; t < 1; t += 0.01) if (phaseAt(track.exercise, t).depth >= Math.min(depth, 0.995)) return t; return 0;
  }
  private viewOf(h: Host, w: number, tall: number): View {
    const c = h.cam; return { x: 0, y: 0, w, h: tall, yaw: c.yaw, pitch: c.pitch, zoom: 1, focus: [0, c.y, 0], distance: c.tall / (2 * Math.tan(FOV / 2)), shift: c.x };
  }
  private paint(h: Host, track: ReturnType<Poses['trackOf']>): void {
    const el = h.canvas, W = el.clientWidth, H = el.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1); if (W < 2 || H < 2 || !h.row) return;
    // The hidden canvas only ever grows, so pictures of different sizes do not make it start again.
    this.w = Math.max(this.w, W); this.h = Math.max(this.h, H); const r = this.renderer; r.scale = dpr;
    const depth = 'move' in h.scene ? phaseAt(track.exercise, h.t).depth : 0, frame: PlayerFrame = { version: this.version += 1, row: h.row, t: h.t, rep: 0, phase: 'start', depth, track, opacity: 1 };
    r.look = lookFor(h.look); r.disc = [0, 0, isSplit(h.look) ? -2 : -1]; r.follow(frame);
    const posture = 'posture' in h.scene ? h.scene.posture : null, marked = h.marks && (posture ? !!posture.marks?.length : true), side = posture ? posture.markSide ?? null : 'side' in h.scene && (h.scene.move === 'side-leg' || h.scene.move === 'one-leg') ? h.scene.side ?? null : null;
    this.figure.labels.forEach((l, i) => { r.level[i] = marked && (!side || l.side === side) ? 1 : -1; });
    const view = this.viewOf(h, W, H); r.render(frame, [view]);
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr); if (el.width !== pw || el.height !== ph) { el.width = pw; el.height = ph; }
    const g = el.getContext('2d'); if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.gl, 0, 0, pw, ph, 0, 0, pw, ph); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (h.guide !== 'none') this.lines(h, g, this.project(h, view));
  }
  private project(h: Host, view: View): Points {
    const { vp } = this.renderer.camera(view), out: Points = {};
    for (const [name, p] of Object.entries(this.poses.points(h.row!))) { const at = (r: number) => vp[r] * (p as Vec)[0] + vp[r + 4] * (p as Vec)[1] + vp[r + 8] * (p as Vec)[2] + vp[r + 12], w = at(3); out[name] = { x: (at(0) / w * 0.5 + 0.5) * view.w, y: (0.5 - at(1) / w * 0.5) * view.h }; }
    return out;
  }
  /** Thin lines through the joints: how level the shoulders and hips are, and how the body stacks up from the ankle. */
  private lines(h: Host, g: CanvasRenderingContext2D, p: Points): void {
    g.strokeStyle = g.fillStyle = h.line; g.lineCap = 'round'; g.lineWidth = 2;
    const dot = (a: { x: number; y: number }, r = 4) => { g.beginPath(); g.arc(a.x, a.y, r, 0, 7); g.fill(); };
    if (h.guide === 'level') for (const joint of ['shoulder', 'hip', 'knee']) {
      const a = p[`${joint}L`], b = p[`${joint}R`], dx = (b.x - a.x) * 0.22, dy = (b.y - a.y) * 0.22; g.beginPath(); g.moveTo(a.x - dx, a.y - dy); g.lineTo(b.x + dx, b.y + dy); g.stroke(); dot(a); dot(b);
    } else {
      const S = Math.sin(h.cam.yaw) >= 0 ? 'L' : 'R', chain = [p[`ankle${S}`], p[`knee${S}`], p[`hip${S}`], p[`shoulder${S}`], p.ear], foot = chain[0];
      g.globalAlpha = 0.4; g.beginPath(); g.moveTo(foot.x, foot.y); g.lineTo(foot.x, p.crown.y - 14); g.stroke(); g.globalAlpha = 1;
      g.beginPath(); chain.forEach((a, i) => (i ? g.lineTo(a.x, a.y) : g.moveTo(a.x, a.y))); g.stroke(); chain.forEach((a) => dot(a));
    }
  }
  /** Says where the joints are on the page once the person stands still. */
  private tell(h: Host): void {
    if (!h.onPoints || h.canvas.clientWidth < 2 || !h.row) return;
    const p = this.project(h, this.viewOf(h, h.canvas.clientWidth, h.canvas.clientHeight)), key = Object.values(p).map((a) => `${Math.round(a.x)},${Math.round(a.y)}`).join(); if (key !== h.told) { h.told = key; h.onPoints(p); }
  }
  /** One finger turns the body; letting go settles on the nearest view. */
  drag(h: Host, stops: readonly number[], onStop: (i: number) => void): () => void {
    const el = h.canvas; let from: { x: number; yaw: number; id: number } | null = null; el.style.touchAction = 'pan-y'; el.style.cursor = 'grab';
    const down = (e: PointerEvent) => { from = { x: e.clientX, yaw: h.cam.yaw, id: e.pointerId }; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (!from || Math.abs(e.clientX - from.x) < 4) return; h.dragging = true; h.camera = { ...h.camera, yaw: clamp(from.yaw - (e.clientX - from.x) * TURN, stops[0] - 0.5, stops[stops.length - 1] + 0.5) }; this.wake(h); };
    const up = (e: PointerEvent) => {
      if (!from) return; const moved = e.clientX - from.x, yaw = h.camera.yaw, was = from.yaw; from = null; if (!h.dragging) return; h.dragging = false;
      let i = 0; stops.forEach((s, j) => { if (Math.abs(s - yaw) < Math.abs(stops[i] - yaw)) i = j; });
      // A short flick still goes one view on.
      const at = stops.findIndex((s) => Math.abs(s - was) < 0.3); if (i === at && Math.abs(moved) > 36) i = clamp(at + (moved < 0 ? 1 : -1), 0, stops.length - 1);
      h.camera = { ...h.camera, yaw: stops[i] }; onStop(i); this.wake(h);
    };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
  }
}

let made: Promise<Studio> | null = null;
export function studio(url: string): Promise<Studio> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    return new Studio(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; });
  return made;
}
