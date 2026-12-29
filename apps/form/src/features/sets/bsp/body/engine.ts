// The person to point at: one calm standing body on a clear canvas, drawn only when something changes. It turns front to
// back, comes closer to a place, says which place a finger touched and keeps the marks on the skin as it turns.
// Web only. Drawing comes from the shared figure; its toy face and backdrop are swapped out as the shader text is sent.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { readFigure, type Figure, type FigureHeader } from '../../../../variants/d/body/asset';
import type { Look } from '../../../../variants/d/body/looks';
import { FormRenderer, type View } from '../../../../variants/d/body/renderer';
import { createBody, type AnatomyHeader, type Body } from '../../../shared/figure3d/body';
import { parseExercise, type Exercise } from '../../../shared/figure3d/exercise';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import type { PlayerFrame } from '../../../shared/figure3d/player';
import { compileTrack, sampleTrack, STRIDE, type Track } from '../../../shared/figure3d/track';
import { markStyle as M, person, skins } from '../tokens';
import type { Mark, PointBodyProps, PoseMove } from './types';

const STANCE = { width: 6 / 5, toeOut: 7 };
const STAND: Exercise = {
  id: 'bsp-stand', version: 2, name: 'Standing', group: 'Standing', root: { mode: 'stand', over: 'balance' }, load: { kind: 'none', share: 0 },
  hands: { mode: 'free', elevation: [13, 13], plane: 3, bend: 10, rotation: 0, pronation: 70 }, tempo: { first: 'lift', start: 1, out: 1, end: 1, back: 1 }, feet: STANCE,
  pose: { knee: 4, pelvis: 2, lumbar: 0, neck: 0, retract: 4 }, muscles: { primary: ['neck'], secondary: [], stabilizer: [] }, cues: ['Stand easy'], targets: {}, sources: [],
};
const SWAPS: readonly (readonly [string, string])[] = [
  ['*1.120,aExtra.w)', '*1.015,aExtra.w)'], ['base=mix(base,mix(uBlush,uFace,.45),into(smile));', 'base=mix(base,uBlush,into(smile)*.4);'], ['vec2(.0078,.0115)', 'vec2(.0058,.0052)'],
  ['col=vec4(c,uCover); }', 'col=vec4(0.); }'], ['*step(0.,past)*.5*uShade', '*0.'],
  // No mat and no equipment, and the shadow stays close to the feet.
  ['float rim=pow(1.-abs(dot(n,V)),3.); col=', 'discard; float rim=0.; col='], ['smoothstep(1.1,2.6,r)', 'smoothstep(.12,.62,r)'],
];
function clearCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), real = canvas.getContext.bind(canvas) as (kind: string, options?: object) => unknown; let ready: WebGL2RenderingContext | null = null;
  canvas.getContext = ((kind: string, options?: object) => {
    if (ready) return ready;
    const gl = real(kind, { ...options, alpha: true, premultipliedAlpha: true }) as WebGL2RenderingContext | null; if (!gl) return null;
    const send = gl.shaderSource.bind(gl); gl.shaderSource = (shader, source) => { let text = source; for (const [a, b] of SWAPS) text = text.replaceAll(a, b); send(shader, text); };
    ready = gl; return gl;
  }) as typeof canvas.getContext;
  return canvas;
}
function dress(id: PointBodyProps['skin']): Look {
  const l = person[id], white = '#ffffff', flat: Look['main'] = [l.skin, l.skin, l.skin];
  return { sky: [white, white], disc: l.rim, mat: white, matEdge: white, main: flat, help: flat, halo: [white, white], skin: l.skin, blush: l.skin, hair: l.hair, face: l.hair, top: l.top, trim: l.top, shorts: l.shorts, sock: l.shoe, shoe: l.shoe, sole: l.shoe, shadeTint: l.shade, shadow: l.shadow, shade: 0.22, steel: white, plate: white, plateInner: white, bench: white };
}

type P3 = readonly [number, number, number];
/** The middle of each place in the resting body, and which way it faces. Left is +x. */
function places(b: Body): Record<string, { at: P3; z: 1 | -1 }> {
  const out: Record<string, { at: P3; z: 1 | -1 }> = {}, r = b.rest, mid = (a: number[], c: number[], k: number, z: number): P3 => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, z];
  for (const s of ['L', 'R'] as const) {
    const fem = r['fem' + s], tib = r['tib' + s], foot = r['foot' + s], hum = r['hum' + s], ulna = r['ulna' + s], hand = r['hand' + s], x = s === 'L' ? 1 : -1;
    Object.assign(out, {
      ['knee' + s]: { at: [tib[0], tib[1], 0.12], z: 1 }, ['backKnee' + s]: { at: [tib[0], tib[1], -0.1], z: -1 }, ['thigh' + s]: { at: mid(fem, tib, 0.5, 0.14), z: 1 }, ['hamstring' + s]: { at: mid(fem, tib, 0.5, -0.12), z: -1 },
      ['hip' + s]: { at: [fem[0] + 0.045 * x, fem[1] + 0.03, 0.12], z: 1 }, ['buttock' + s]: { at: [fem[0], fem[1] + 0.02, -0.14], z: -1 }, ['shin' + s]: { at: mid(tib, foot, 0.45, 0.1), z: 1 }, ['calf' + s]: { at: mid(tib, foot, 0.32, -0.12), z: -1 },
      ['ankle' + s]: { at: [foot[0], foot[1] + 0.02, 0.08], z: 1 }, ['shoulder' + s]: { at: [hum[0] + 0.01 * x, hum[1] + 0.01, 0.1], z: 1 }, ['upperArm' + s]: { at: mid(hum, ulna, 0.55, 0.1), z: 1 },
      ['elbow' + s]: { at: [ulna[0], ulna[1], 0.08], z: 1 }, ['forearm' + s]: { at: mid(ulna, hand, 0.45, 0.08), z: 1 }, ['wrist' + s]: { at: [hand[0], hand[1], 0.08], z: 1 },
    } satisfies Record<string, { at: P3; z: 1 | -1 }>);
  }
  out.chest = { at: [0.02, 1.3, 0.2], z: 1 }; out.belly = { at: [0.01, 1.04, 0.2], z: 1 }; out.head = { at: [0.02, 1.62, 0.2], z: 1 }; out.neck = { at: [0.01, 1.46, -0.12], z: -1 }; out.upperBack = { at: [0.02, 1.3, -0.16], z: -1 }; out.lowBack = { at: [0.02, 1.06, -0.16], z: -1 };
  return out;
}
/** What is followed through each movement, and how it is best seen: the hips going down, the hands going up. */
const MOVES: Record<PoseMove, { bone: string; yaw: number; way: 1 | -1 }> = { 'back-squat': { bone: 'pelvis', yaw: 0.85, way: 1 }, 'reverse-lunge': { bone: 'pelvis', yaw: 1.05, way: 1 }, 'overhead-press': { bone: 'handR', yaw: -0.6, way: -1 } };
type Held = { track: Track; /** Where in the rep each hundredth of the way is. */ when: number[] };
const FOV_ROOM = 1.02, TURN_MS = 420, clampTo = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), ease = (k: number) => k * k * (3 - 2 * k);
type Cam = { yaw: number; zoom: number; x: number; y: number };
export type Host = { el: HTMLElement; props: PointBodyProps };

export class PointEngine {
  private readonly body: Body; private readonly renderer: FormRenderer; private readonly canvas = clearCanvas(); private readonly layer = document.createElement('div'); private readonly frame: PlayerFrame;
  private readonly at: Record<string, { at: P3; z: 1 | -1 }>; private readonly vertex = new Map<string, number>(); private readonly facing: Float32Array;
  private hosts: Host[] = []; private raf = 0; private drawn = false; private cam: Cam = { yaw: 0, zoom: 1, x: 0, y: 0 }; private from: Cam = this.cam; private to: Cam = this.cam; private began = 0; private marks = new Map<string, HTMLButtonElement>();
  private readonly size = new ResizeObserver(() => this.wake()); private down: { x: number; y: number; yaw: number; at: number; moved: false | 'turn' | 'slide' } | null = null;
  private readonly stand: Track; private readonly held = new Map<PoseMove, Held>(); private move: PoseMove | null = null; private way = 0; private turned = 0;

  constructor(private readonly figure: Figure) {
    this.body = createBody(anatomy as unknown as AnatomyHeader); this.at = places(this.body);
    Object.assign(this.canvas.style, M.canvas); Object.assign(this.layer.style, M.layer);
    this.renderer = new FormRenderer(this.canvas, figure, this.body, dress('standard'), { definition: 0.42, mass: -0.05 }); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.show = { id: 'plain', name: 'Plain', solid: 0, flat: true }; this.renderer.level.fill(-1); this.renderer.onRestored = () => this.wake();
    const track = this.stand = compileTrack(this.body, STAND), row = new Float32Array(track.row); sampleTrack(track, 0, row);
    this.frame = { version: 1, row, t: 0, rep: 0, phase: 'start', depth: 0, track, opacity: 1 };
    // Which way each point faces at rest, so a touch on the back is never read as the front.
    this.facing = new Float32Array(figure.count); const { base: p, indices: f } = figure;
    for (let i = 0; i < f.length; i += 3) { const [a, b, c] = [f[i] * 3, f[i + 1] * 3, f[i + 2] * 3], n = (p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[b + 1] - p[a + 1]) * (p[c] - p[a]); this.facing[f[i]] += n; this.facing[f[i + 1]] += n; this.facing[f[i + 2]] += n; }
    this.touch(); this.size.observe(this.canvas);
  }
  private get host(): Host | undefined { return this.hosts[this.hosts.length - 1]; }
  attach(h: Host): void { this.hosts.push(h); h.el.append(this.canvas, this.layer); this.cam = this.to = this.from = this.goal(h.props); this.dressed(h.props); this.wake(); }
  detach(h: Host): void { this.hosts = this.hosts.filter((x) => x !== h); const top = this.host; if (top) this.attachAgain(top); else { this.canvas.remove(); this.layer.remove(); } }
  private attachAgain(h: Host): void { h.el.append(this.canvas, this.layer); this.cam = this.to = this.from = this.goal(h.props); this.dressed(h.props); this.wake(); }
  update(h: Host, props: PointBodyProps): void {
    h.props = props; if (h !== this.host) return; this.dressed(props);
    const g = this.goal(props), t = this.to; if (g.yaw !== t.yaw || g.zoom !== t.zoom || g.x !== t.x || g.y !== t.y) { this.from = this.cam; this.to = g; this.began = props.calm ? -Infinity : performance.now(); }
    this.wake();
  }
  private dressed(p: PointBodyProps): void {
    this.renderer.look = dress(p.skin); const move = p.pose?.move ?? null; this.canvas.style.touchAction = move ? 'none' : 'pan-y'; if (move === this.move) return;
    this.move = move; this.turned = 0; this.way = p.pose?.at ?? 0; this.frame.track = move ? this.hold(move).track : this.stand; this.bend(); this.renderer.follow(this.frame);
  }
  /** Works a movement out once, and finds the moment for every hundredth of the way by height, not by time. */
  private hold(move: PoseMove): Held {
    const known = this.held.get(move); if (known) return known;
    // A squat is shown without its bar, so the arms reach forward instead of holding one that isn't there.
    const file = EXERCISE_FILES[move] as unknown as Exercise, shown = move === 'back-squat' ? { ...file, elbows: undefined, root: { mode: 'stand', over: 'balance' }, load: { kind: 'none', share: 0 }, hands: { mode: 'free', elevation: [14, 74], plane: [30, 84], rotation: 0, bend: [12, 22], pronation: 70 } } : file, read = parseExercise(JSON.parse(JSON.stringify(shown))); if (!read.ok) throw new Error(`${move}: ${read.errors.join('; ')}`);
    const track = compileTrack(this.body, read.exercise), { start, out, end, back } = read.exercise.tempo, all = start + out + end + back, from = start / all, to = (start + out + end / 2) / all, bone = Math.max(0, this.body.names.indexOf(MOVES[move].bone)), row = new Float32Array(track.row), N = 240;
    const high = Array.from({ length: N + 1 }, (_, i) => { sampleTrack(track, from + (to - from) * i / N, row); return row[bone * STRIDE + 5]; }), whole = high[N] - high[0];
    const when = Array.from({ length: 101 }, (_, k) => { const i = high.findIndex((h) => (h - high[0]) / whole >= k / 100); return from + (to - from) * (i < 0 ? N : i) / N; }), held = { track, when }; this.held.set(move, held); return held;
  }
  private bend(): void { const f = this.frame; if (this.move) { const w = this.hold(this.move).when, k = clampTo(this.way, 0, 100), i = Math.floor(k), a = w[i], b = w[Math.min(100, i + 1)]; f.t = a + (b - a) * (k - i); } else f.t = 0; sampleTrack(f.track!, f.t, f.row); f.version += 1; }
  private goal(p: PointBodyProps): Cam {
    if (p.pose) return { yaw: MOVES[p.pose.move].yaw + this.turned, zoom: 1, x: 0, y: 0 };
    const yaw = p.view === 'back' ? Math.PI : 0, near = p.near ? this.at[p.near] : null; if (!near) return { yaw, zoom: 1, x: 0, y: 0 };
    const v = this.pointOf(p.near!), now = [near.at[0], near.at[1], 0]; if (this.drawn && v >= 0) (this.renderer as unknown as { posed: (v: number, out: number[]) => void }).posed(v, now);
    return { yaw: near.z < 0 ? Math.PI : 0, zoom: 2.1, x: now[0], y: now[1] };
  }
  /** The point of the skin that stands for a place. */
  private pointOf(id: string): number {
    const known = this.vertex.get(id); if (known !== undefined) return known; const place = this.at[id]; let best = -1, near = Infinity;
    if (place) for (let v = 0; v < this.figure.count; v += 1) { if (this.facing[v] * place.z <= 0) continue; const b = this.figure.base, d = ((b[v * 3] - place.at[0]) ** 2 + (b[v * 3 + 1] - place.at[1]) ** 2) * 6 + (b[v * 3 + 2] - place.at[2]) ** 2; if (d < near) { near = d; best = v; } }
    this.vertex.set(id, best); return best;
  }
  /** The place that owns a point: the nearest middle on the side of the body it lies on. */
  placeAt(v: number): string {
    const b = this.figure.base, [x, y, z] = [b[v * 3], b[v * 3 + 1], b[v * 3 + 2]], face = this.facing[v] >= 0 ? 1 : -1; let best = 'belly', near = Infinity;
    for (const [id, p] of Object.entries(this.at)) {
      const arm = /^(elbow|forearm|wrist|upperArm|shoulder|ankle)/.test(id); if (!arm && p.z !== face) continue; if (/[LR]$/.test(id) && !/^(chest|belly|head|neck)/.test(id) && Math.sign(p.at[0]) !== Math.sign(x) && Math.abs(x) > 0.02) continue;
      const wide = /^(chest|upperBack|lowBack|belly)$/.test(id) ? 0.35 : 1, d = Math.hypot((x - p.at[0]) * wide, y - p.at[1], arm ? 0 : (z - p.at[2]) * 0.2); if (d < near) { near = d; best = id; }
    }
    return best;
  }
  private view(): View {
    const h = this.host!, W = this.canvas.clientWidth, H = this.canvas.clientHeight, top = h.props.top ?? 0, room = Math.max(120, H - top - (h.props.bottom ?? 0)), middle = top + room / 2, c = this.cam, k = clampTo((c.zoom - 1) / 1.3, 0, 1);
    const base: View = { x: 0, y: 0, w: W, h: room, yaw: c.yaw, pitch: 0.03, zoom: 1 }, focus = [c.x * k, 0.85 + (c.y - 0.85) * k, 0];
    if (this.move) return { ...base, h: H, pitch: 0.08, zoom: FOV_ROOM, distance: this.renderer.fit(base) * H / room * 0.92, rise: 0.5 - middle / H };
    return { ...base, h: H, zoom: c.zoom * FOV_ROOM, distance: this.renderer.fit({ ...base, w: Math.max(W, room * 0.62) }) * H / room * 0.9, rise: 0.5 - middle / H, focus };
  }
  private wake(): void { if (!this.raf && this.host) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || !this.renderer.ready) return; if (this.canvas.clientWidth < 2) return;
    const k = this.began === -Infinity ? 1 : clampTo((now - this.began) / TURN_MS, 0, 1), e = ease(k), a = this.from, b = this.to;
    if (!this.down) this.cam = { yaw: a.yaw + (b.yaw - a.yaw) * e, zoom: a.zoom + (b.zoom - a.zoom) * e, x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
    const goal = h.props.pose?.at ?? 0, gap = goal - this.way; if (this.move && Math.abs(gap) > 0.05) { this.way = h.props.calm || Math.abs(gap) < 0.4 ? goal : this.way + gap * 0.28; this.bend(); this.wake(); }
    const v = this.view(); this.renderer.render(this.frame, [v]); if (!this.drawn) { this.drawn = true; this.from = this.to = this.goal(h.props); this.began = -Infinity; this.wake(); } this.place(h, v); h.el.dataset.live = '1'; if (k < 1 && !this.down) this.wake();
  };
  /** Marks are real buttons that ride on the skin. One on the far side fades until the body turns. */
  private place(h: Host, v: View): void {
    const { marks, skin, onMark } = h.props, s = skins[skin], keep = new Set(marks.map((m) => m.id)), W = this.canvas.clientWidth; for (const [id, el] of this.marks) if (!keep.has(id)) { el.remove(); this.marks.delete(id); }
    for (const m of marks) {
      const p = this.pointOf(m.place); if (p < 0) continue; let el = this.marks.get(m.id); if (!el) { el = document.createElement('button'); Object.assign(el.style, M.button); this.marks.set(m.id, el); this.layer.append(el); }
      const at = this.renderer.project(p, v), seen = at.facing > -0.05, d = M.least + (M.most - M.least) * (m.size ?? 0.45), right = at.x < W / 2, look = m.tone === 'now' ? `background:${s.raised}80;border:3px solid ${s.mark}` : m.tone === 'settled' ? `background:${s.paper}99;border:2.5px dashed ${s.soft}` : `background:${s.ink};border:3px solid ${s.paper}`;
      const html = `<span style="position:absolute;left:0;top:0;width:${d}px;height:${d}px;margin:${-d / 2}px 0 0 ${-d / 2}px;border-radius:50%;box-sizing:border-box;${look}"></span>${m.label ? `<span style="position:absolute;top:-15px;${right ? 'right' : 'left'}:${d / 2 + M.labelGap}px;white-space:nowrap;font:600 16px/22px AtkinsonNext600,sans-serif;color:${s.ink};background:${s.raised};padding:4px 11px;border-radius:15px;box-shadow:0 1px 6px ${s.ink}26">${m.label}</span>` : ''}<span style="position:absolute;left:-24px;top:-24px;width:48px;height:48px"></span>`;
      if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; } el.setAttribute('aria-label', m.label ?? 'Marked place'); el.onclick = (e) => { e.stopPropagation(); onMark?.(m.id); };
      el.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`; el.style.opacity = seen ? '1' : '0'; el.style.pointerEvents = seen ? 'auto' : 'none'; el.tabIndex = seen ? 0 : -1;
    }
  }
  private touch(): void {
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => { this.down = { x: e.clientX, y: e.clientY, yaw: this.cam.yaw, at: this.host?.props.pose?.at ?? 0, moved: false }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { const d = this.down; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.moved && Math.hypot(dx, dy) > 8) d.moved = this.move && Math.abs(dy) > Math.abs(dx) ? 'slide' : Math.abs(dx) > 8 ? 'turn' : false; if (d.moved === 'slide' && this.move) this.host?.props.onSlide?.(clampTo(Math.round(d.at + dy * MOVES[this.move].way / Math.max(1, this.canvas.clientHeight * 0.34) * 100), 0, 100)); if (d.moved === 'turn') { this.cam = { ...this.cam, yaw: d.yaw - dx * 0.012 }; this.wake(); } });
    const up = (e: PointerEvent, cancelled: boolean) => {
      const d = this.down, h = this.host; this.down = null; if (!d || !h) return;
      if (this.move) { if (d.moved === 'turn') { this.turned = this.cam.yaw - MOVES[this.move].yaw; this.from = this.to = this.cam; } return; }
      if (d.moved) { const turns = Math.round(this.cam.yaw / Math.PI), back = Math.abs(turns % 2) === 1; this.from = this.cam; this.to = { ...this.to, yaw: turns * Math.PI }; this.began = h.props.calm ? -Infinity : performance.now(); this.wake(); h.props.onView?.(back ? 'back' : 'front'); this.cam = { ...this.cam, yaw: this.cam.yaw - (turns * Math.PI - (back ? Math.PI : 0)) }; this.from = this.cam; this.to = { ...this.to, yaw: back ? Math.PI : 0 }; return; }
      if (cancelled || !h.props.onPlace) return; const r = el.getBoundingClientRect(), k = r.width ? el.clientWidth / r.width : 1, v = this.renderer.pick((e.clientX - r.left) * k, (e.clientY - r.top) * k, this.view(), 3); if (v >= 0) h.props.onPlace(this.placeAt(v));
    };
    el.addEventListener('pointerup', (e) => up(e, false)); el.addEventListener('pointercancel', (e) => up(e, true));
  }
}
let made: Promise<PointEngine> | null = null;
export function pointEngine(url: string): Promise<PointEngine> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    return new PointEngine(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; }); return made;
}
export type { Mark };
