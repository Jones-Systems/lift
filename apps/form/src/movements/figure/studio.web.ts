import type { Clip } from './athlete/contract';
import { camera, lens } from './athlete/space';
import type { Muscle } from '../contract';
import { equipment, personFor, wardrobe } from './body/cast';
import { loadBody, type Loaded } from './body/load.web';
import { middleOf, pickVertex } from './body/pick';
import { createSolver } from './body/pose';
import { createStage, type Scene } from './body/stage.web';
import { compile, fit } from './body/track';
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
};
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
  let scene = scenes.get(seat.id);
  if (!scene) {
    const person = personFor(seat.clip.shownBy ?? seat.id), like = seat.clip.like ?? seat.id;
    scene = { id: like, person, clip: seat.clip, track: compile(body, seat.clip, createSolver(body, like)), heat: null, props: wardrobe.things ?? equipment };
    scenes.set(seat.id, scene);
  }
  if (Math.max(seat.warm, seat.warmNow) > 0) scene.heat = seat.focus ? warmth(figure, [seat.focus], []) : warmth(figure, seat.main, seat.also, seat.steady);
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

function paint(seat: Seat): boolean {
  const s = open();
  const { width: w, height: h } = seat.canvas;
  if (!s || !w || !h) return false;
  const scene = sceneFor(seat);
  if (!scene || !s.stage) return false;
  if (s.canvas.width < w) s.canvas.width = w;
  if (s.canvas.height < h) s.canvas.height = h;
  const angle = seat.turn?.value ?? 0, view = viewOf(seat, scene, w / h);
  scene.mat = seat.hero && !seat.plain;
  s.stage.draw(scene, seat.phase, view, (seat.clip.azimuth + angle) * Math.PI / 180, lens.pitch, w, h, seat.warmNow, seat.heat, !seat.hero, !seat.hero || gap > GAP);
  seat.pen.clearRect(0, 0, w, h);
  seat.pen.drawImage(s.canvas, 0, s.canvas.height - h, w, h, 0, 0, w, h);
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
    const warming = Math.abs(seat.warm - seat.warmNow) > 0.01, live = seat.playing || warming;
    if (live) busy = true;
    if (!live && !seat.stale) continue;
    if (!seat.hero && live && !seat.stale && now - seat.last < gap) continue;
    if (performance.now() - started > 9 && (seat.hero || small > 0)) { busy = true; continue; }
    if (!seat.hero) small++;
    const passed = seat.last ? Math.min(300, now - seat.last) : 0;
    seat.last = live ? now : 0;
    if (seat.playing) seat.phase = (seat.phase + passed / seat.clip.durationMs) % 1;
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
