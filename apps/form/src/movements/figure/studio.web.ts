import type { Clip } from './athlete/contract';
import { camera, lens } from './athlete/space';
import type { Muscle } from '../contract';
import { equipment, personFor, wardrobe } from './body/cast';
import { loadBody, type Loaded } from './body/load.web';
import { middleOf, pickVertex } from './body/pick';
import { createSolver } from './body/pose';
import { createStage, type Scene } from './body/stage.web';
import { compile, fit, STRIDE } from './body/track';
import { covers, muscleOf, warmth } from './body/warmth';
import { clipFor } from './clips';
import type { Turn } from './figure';

/**
 * One hidden WebGL canvas draws every person on the page and copies each into its own small 2D canvas.
 * Browsers allow only a handful of WebGL contexts, so one per tile would fail partway down the library.
 */
export type Seat = {
  id: string; main: Muscle[]; also: Muscle[]; steady: Muscle[]; /** One muscle to show alone. */ focus?: Muscle | null;
  effort: (phase: number) => number; canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D; clip: Clip;
  phase: number; playing: boolean; warm: number; warmNow: number; heat: [number, number, number]; turn?: Turn; hero: boolean; /** Large, but without the mat. */ plain?: boolean;
  onBeat?: (amount: number) => void;
  /** Called once, after the first picture is in the canvas. */
  shown?: () => void;
  visible: boolean; stale: boolean; last: number;
  /** What the last picture was of, for the movement that takes over from it. */ shot?: Shot; /** The person moves over from here, instead of jumping. */ from?: Shot; /** How far along that is, 0 to 1. */ over?: number; /** The last picture, where one fades into the next: nobody is shown falling to the floor or jumping up from it. */ still?: HTMLCanvasElement | null;
};
/** One picture: where every bone was, and how the camera stood. */
export type Shot = { row: Float32Array; scene: Scene; yaw: number; across: number; down: number; target: readonly [number, number, number]; warm: number };
/** Milliseconds from one movement to the next. */
const OVER = 900;
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const seats = new Set<Seat>();
let request = 0;
/** Milliseconds between two pictures of a small person: 30 a second, fewer on a device that is falling behind. */
const GAP = 31, SLOW = 62;
let gap = GAP, pace = 16, before = 0;
let studio: { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; stage: ReturnType<typeof createStage> | null } | null = null;
let loaded: Loaded | null = null;
let loading = false;
let broken = false;

function open() {
  if (studio || broken) return studio;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: 'low-power' });
  if (!gl) { broken = true; return null; }
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); studio = null; });
  canvas.addEventListener('webglcontextrestored', () => { studio = null; seats.forEach(seat => { seat.stale = true; }); wake(); });
  return studio = { canvas, gl, stage: null };
}
export const canDraw = () => !!open();

/** The body arrives after the page. Until then a seat stays empty, and its picture fades in once it is there. */
function fetchBody() {
  if (loaded || loading) return;
  loading = true;
  loadBody().then(body => { loaded = body; }, () => { if (seats.size) setTimeout(fetchBody, 4000); }).finally(() => { loading = false; wake(); });
}

const scenes = new Map<string, Scene>();
/** Everything one movement needs, made the first time it is shown. Returns nothing while the body is still on its way. */
function sceneFor(seat: Seat): Scene | null {
  const s = open();
  if (!s || !loaded) return null;
  const { figure, body } = loaded;
  try { s.stage ??= createStage(s.gl, figure, body); } catch (error) { broken = true; throw error; }
  const apart = !!wardrobe.drawn;
  let scene = scenes.get(seat.id);
  if (!scene) {
    const person = personFor(seat.clip.shownBy ?? seat.id), like = seat.clip.like ?? seat.id;
    scene = { id: like, person, clip: seat.clip, track: compile(body, seat.clip, createSolver(body, like)), heat: null, props: wardrobe.things ?? equipment };
    scenes.set(seat.id, scene);
  }
  if (Math.max(seat.warm, seat.warmNow) > 0) scene.heat = seat.focus ? warmth(figure, apart && !seat.main.includes(seat.focus) ? [] : [seat.focus], apart && !seat.main.includes(seat.focus) ? [seat.focus] : [], [], apart) : warmth(figure, seat.main, seat.also, seat.steady, apart);
  return scene;
}

/** The camera for a seat as it is now: the clip's own, zoomed out a touch where its framing would cut off a hand or a head. */
function viewOf(seat: Seat, scene: Scene, aspect: number) {
  const angle = seat.turn?.value ?? 0, view = camera(seat.clip, aspect, angle);
  const size = fit(scene.track, loaded!.body.names, angle ? camera(seat.clip, aspect) : view, aspect);
  for (let c = 0; c < 4; c++) { view[c * 4] *= size; view[c * 4 + 1] *= size; }
  return view;
}
/** The muscle under a tap on a seat's picture, `x` and `y` from its top left corner in the canvas's own size on the page. */
export function muscleAt(seat: Seat, x: number, y: number): Muscle | null {
  const { clientWidth: w, clientHeight: h } = seat.canvas, scene = loaded && w && h ? sceneFor(seat) : null;
  if (!scene || !loaded) return null;
  const vertex = pickVertex(loaded.figure, scene.track, seat.phase, viewOf(seat, scene, w / h), x, y, w, h);
  return vertex < 0 ? null : muscleOf(loaded.figure.labels[loaded.figure.label[vertex]].group);
}

/** Where each muscle is in a seat's picture right now, from its top left corner. Null while the body is still on its way. */
export function spotsOf(seat: Seat, muscles: readonly Muscle[]): ([x: number, y: number] | null)[] | null {
  const { clientWidth: w, clientHeight: h } = seat.canvas, scene = loaded && w && h ? sceneFor(seat) : null;
  if (!scene || !loaded) return null;
  return middleOf(loaded.figure, scene.track, seat.phase, viewOf(seat, scene, w / h), w, h, muscles.map(m => ({ key: m, has: (group: string) => covers(m, group) })));
}

/** Whether the trunk tips over so far that moving there would look like a fall. */
function tips(from: Shot, scene: Scene): boolean {
  const { names } = loaded!.body, [a, b] = ['pelvis', 'thorax'].map(n => names.indexOf(n) * STRIDE + 4), lean = (row: ArrayLike<number>) => { const d = [0, 1, 2].map(k => row[b + k] - row[a + k]), l = Math.hypot(...d) || 1; return d.map(v => v / l); };
  const was = lean(from.row), now = lean(scene.track.data); return was[0] * now[0] + was[1] * now[1] + was[2] * now[2] < 0.35;
}
function paint(seat: Seat): boolean {
  const s = open();
  const { width: w, height: h } = seat.canvas;
  if (!s || !w || !h) return false;
  const scene = sceneFor(seat);
  if (!scene || !s.stage) return false;
  if (s.canvas.width < w) s.canvas.width = w;
  if (s.canvas.height < h) s.canvas.height = h;
  const angle = seat.turn?.value ?? 0, before = seat.from, fades = !!before && (seat.still !== undefined ? !!seat.still : tips(before, scene)), from = fades ? undefined : before, t = from ? ease(seat.over ?? 0) : 1;
  if (fades && !seat.still) { const copy = document.createElement('canvas'); copy.width = w; copy.height = h; copy.getContext('2d')?.drawImage(seat.canvas, 0, 0); seat.still = copy; } else if (before && seat.still === undefined) seat.still = null;
  let view = viewOf(seat, scene, w / h), yaw = seat.clip.azimuth + angle, warm = seat.warmNow;
  const tall = (k: number) => Math.hypot(view[k], view[4 + k], view[8 + k]), size = [tall(0) * w / h, tall(1)], target = seat.clip.target;
  scene.mat = seat.hero && !seat.plain;
  if (from) {
    // The camera goes round the short way while the person moves over, and the old colors leave before the new ones come.
    const mix = (a: number, b: number) => a + (b - a) * t, round = ((yaw - from.yaw) % 360 + 540) % 360 - 180, at = [0, 1, 2].map(k => mix(from.target[k], target[k])) as [number, number, number];
    yaw = from.yaw + round * t; view = camera({ ...seat.clip, azimuth: yaw, target: at }, w / h);
    const now = [tall(0) * w / h, tall(1)], want = [mix(from.across, size[0]), mix(from.down, size[1])];
    for (let c = 0; c < 4; c++) { view[c * 4] *= want[0] / now[0]; view[c * 4 + 1] *= want[1] / now[1]; }
    warm = t < 0.5 ? from.warm * (1 - t * 2) : seat.warmNow * (t * 2 - 1);
  }
  const row = s.stage.draw(scene, seat.phase, view, yaw * Math.PI / 180, lens.pitch, w, h, warm, seat.heat, !seat.hero, !seat.hero || gap > GAP, from && { row: from.row, scene: from.scene, t }, seat.effort(seat.phase));
  if (seat.hero) seat.shot = { row: row.slice(), scene, yaw, across: Math.hypot(view[0], view[4], view[8]) * w / h, down: Math.hypot(view[1], view[5], view[9]), target: from ? [0, 1, 2].map(k => from.target[k] + (target[k] - from.target[k]) * t) as [number, number, number] : target, warm: seat.warmNow };
  seat.pen.clearRect(0, 0, w, h);
  const part = seat.over ?? 1, come = fades ? ease(Math.max(0, Math.min(1, (part - 0.3) / 0.7))) : 1;
  if (fades && seat.still) { seat.pen.globalAlpha = 1 - ease(Math.min(1, part / 0.7)); seat.pen.drawImage(seat.still, 0, 0, w, h); seat.pen.globalAlpha = come; }
  seat.pen.drawImage(s.canvas, 0, s.canvas.height - h, w, h, 0, 0, w, h); seat.pen.globalAlpha = 1;
  seat.stale = false;
  if (seat.shown) { seat.shown(); seat.shown = undefined; }
  return true;
}

function frame(now: number) {
  request = 0;
  if (before && now - before < 400) {
    pace += (now - before - pace) * 0.05;
    if (pace > 27) gap = SLOW; else if (pace < 18) gap = GAP;
  }
  before = now;
  let busy = false;
  // Whoever has no picture yet comes first, then the big person, then whoever has waited longest. A frame goes on for as long
  // as it has time left, and always fits one small person beside the big one, so nobody is left out on a slow device.
  const rank = (seat: Seat) => seat.shown ? 0 : seat.hero ? 1 : 2, order = [...seats].sort((a, b) => rank(a) - rank(b) || a.last - b.last);
  const started = performance.now(); let small = 0;
  for (const seat of order) {
    if (!seat.visible) { seat.last = 0; continue; }
    if (!loaded) { fetchBody(); continue; }
    const warming = Math.abs(seat.warm - seat.warmNow) > 0.01, live = seat.playing || warming || !!seat.from;
    if (live) busy = true;
    if (!live && !seat.stale) continue;
    if (!seat.hero && live && !seat.stale && now - seat.last < gap) continue;
    if (performance.now() - started > 9 && (seat.hero || small > 0)) { busy = true; continue; }
    if (!seat.hero) small++;
    const passed = seat.last ? Math.min(300, now - seat.last) : 0;
    seat.last = live ? now : 0;
    if (seat.from) { seat.over = Math.min(1, (seat.over ?? 0) + Math.min(60, passed) / OVER); if (seat.over >= 1) { seat.from = undefined; seat.still = undefined; } }
    else if (seat.playing) seat.phase = (seat.phase + passed / seat.clip.durationMs) % 1;
    seat.warmNow = warming ? seat.warm + (seat.warmNow - seat.warm) * Math.exp(-Math.max(16, passed) / 95) : seat.warm;
    if (paint(seat)) seat.onBeat?.(seat.effort(seat.phase));
  }
  if (busy) wake(); else before = 0;
}
export function wake() {
  if (!request && typeof document !== 'undefined' && !document.hidden) request = requestAnimationFrame(frame);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { before = 0; seats.forEach(seat => { seat.last = 0; }); wake(); });

export function take(seat: Seat) {
  seats.add(seat);
  wake();
  return () => { seats.delete(seat); };
}

/** Draws one movement at one moment on a square canvas, for the pictures kept with the app. Null until the body has loaded. */
export function portrait(item: Pick<Seat, 'id' | 'main' | 'also' | 'steady'>, phase: number, side: number, { plain = false, warm = 0, heat = [0, 0, 0] }: Partial<Pick<Seat, 'plain' | 'warm' | 'heat'>> = {}): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
  canvas.width = canvas.height = side;
  if (!pen || !loaded) { fetchBody(); return null; }
  const seat: Seat = { ...item, canvas, pen, clip: clipFor(item.id), phase, effort: () => 0, playing: false, warm, warmNow: warm, heat, hero: true, plain, visible: true, stale: true, last: 0 };
  return paint(seat) ? canvas : null;
}
