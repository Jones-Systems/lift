import type { Clip } from '../../journeys/athlete/contract';
import { camera } from '../../journeys/athlete/render/space';
import type { Turn } from './figure';
import { createStage, type Figure } from './gl';

/**
 * One hidden WebGL canvas draws every figure on the page and copies each into its own small 2D canvas.
 * Browsers allow only a handful of WebGL contexts, so one per tile would fail partway down the library.
 */
export type Seat = {
  effort: (phase: number) => number; canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D; figure: Figure; clip: Clip;
  phase: number; playing: boolean; warm: number; warmNow: number; heat: [number, number, number]; turn?: Turn; hero: boolean;
  onBeat?: (amount: number) => void;
  visible: boolean; stale: boolean; last: number;
};
const seats = new Set<Seat>();
let request = 0;
let tick = 0;
let studio: { canvas: HTMLCanvasElement; gl: WebGLRenderingContext; stage: ReturnType<typeof createStage> } | null = null;
let broken = false;

function open() {
  if (studio || broken) return studio;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: 'low-power' });
  if (!gl) { broken = true; return null; }
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); studio = null; });
  canvas.addEventListener('webglcontextrestored', () => { studio = null; seats.forEach(seat => { seat.stale = true; }); wake(); });
  try { studio = { canvas, gl, stage: createStage(gl) }; } catch { broken = true; }
  return studio;
}
export const canDraw = () => !!open();

function paint(seat: Seat) {
  const s = open();
  const { width: w, height: h } = seat.canvas;
  if (!s || !w || !h) return;
  if (s.canvas.width < w) s.canvas.width = w;
  if (s.canvas.height < h) s.canvas.height = h;
  const view = camera(seat.clip, w / h, seat.turn?.value ?? 0);
  s.stage.draw(seat.figure, seat.clip.pose(seat.phase), view, w, h, seat.warmNow, seat.heat);
  seat.pen.clearRect(0, 0, w, h);
  seat.pen.drawImage(s.canvas, 0, s.canvas.height - h, w, h, 0, 0, w, h);
  seat.stale = false;
}
function frame(now: number) {
  request = 0;
  tick++;
  let busy = false;
  let turn = 0;
  for (const seat of seats) {
    if (!seat.visible) { seat.last = 0; continue; }
    turn++;
    const warming = Math.abs(seat.warm - seat.warmNow) > 0.01;
    const live = seat.playing || warming;
    if (live) busy = true;
    // Small figures draw on alternate frames, so a full screen of them costs half as much.
    if (live && !seat.stale && !seat.hero && (tick + turn) % 2) continue;
    if (!live && !seat.stale) continue;
    const passed = seat.last ? Math.min(80, now - seat.last) : 0;
    seat.last = seat.playing ? now : 0;
    if (seat.playing) seat.phase = (seat.phase + passed / seat.clip.durationMs) % 1;
    seat.warmNow = warming ? seat.warmNow + (seat.warm - seat.warmNow) * 0.16 : seat.warm;
    paint(seat);
    seat.onBeat?.(seat.effort(seat.phase));
  }
  if (busy) wake();
}
export function wake() {
  if (!request && typeof document !== 'undefined' && !document.hidden) request = requestAnimationFrame(frame);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', wake);

export function take(seat: Seat) {
  seats.add(seat);
  wake();
  return () => { seats.delete(seat); };
}
