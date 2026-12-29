// The live body of the onboarding: one canvas, one clock and one camera that stay while the screens change round them. Nothing is
// ever cut. The camera travels round the body, muscles light up one after another, and the body itself goes from pose to pose.
// When nothing changes the clock stops. Web only: imported by BodyStage.web.tsx alone.
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { STRIDE, type Track } from '../../shared/figure3d/track';
import { readFigure, type Figure, type FigureHeader } from './asset';
import { GROUPS, JOINT_IDS, JOINT_SLOTS, JOINTS } from './groups';
import { BUILD, LOOKS, WALLS, type Look, type Wall } from './looks';
import type { Fitted } from './gear';
import { Mover } from './mover';
import { poseFile } from './moves';
import { Overlay, type Ring } from './overlay';
import { FormRenderer, makeCast, rgb, SEAT, type Bounds, type Cast, type Lights, type View } from './renderer';
import type { BodyStageProps, Group, JointId, PoseId, Shot } from './stageProps';

export type StageOptions = Omit<BodyStageProps, 'label' | 'testID' | 'onPick' | 'onTurn' | 'onLive'>;
export type StageEvents = { onPick?: BodyStageProps['onPick']; onTurn?: () => void; onLive?: () => void };

const RAD = Math.PI / 180;
/** Height of the free part of the screen at one metre, in metres. A long lens: proportions stay true and the near side does not loom. */
const LENS = 0.27;
const TRAVEL_MS = 900, FRAME_MS = 700, LIGHT_MS = 500, NEXT_LIGHT_MS = 90, LOOK_MS = 700, WALL_MS = 1200;
/** How long a turn runs on after the finger lets go, and the fastest it may, in radians each millisecond. */
const GLIDE_MS = 150, MAX_SPIN = 0.0032;
const TURN_PER_POINT = 0.0115, BREATH_MS = 5600, BREATH = 0.0065, /** A body left alone stands quite still after this long, and the clock stops. */ REST_MS = 60000;
/** Movements worth solving while nothing else happens. */
const LIKELY: readonly PoseId[] = ['sit-to-stand', 'bodyweight-hinge', 'step-back-lunge', 'bodyweight-calf-raise', 'reach-up'];
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const ease = (k: number): number => k * k * (3 - 2 * k);

/** A number that travels: soft at both ends, and free to change its mind half way without a jolt. */
class Glide {
  private a: number; private b: number; private v = 0; private t = 1; private ms = 1;
  constructor(x: number) { this.a = this.b = x; }
  private read(d: 0 | 1): number {
    const s = this.t, s2 = s * s, T = this.ms;
    return d ? (this.a * -30 * s2 * (1 - s) ** 2 + this.v * T * (1 - 18 * s2 + 32 * s2 * s - 15 * s2 * s2) + this.b * 30 * s2 * (1 - s) ** 2) / T
      : this.a * (1 - s2 * s * (10 - 15 * s + 6 * s2)) + this.v * T * (s - s2 * s * (6 - 8 * s + 3 * s2)) + this.b * s2 * s * (10 - 15 * s + 6 * s2);
  }
  get now(): number { return this.t >= 1 ? this.b : this.read(0); }
  get goal(): number { return this.b; }
  get moving(): boolean { return this.t < 1; }
  /** Whether it still has a good part of its way to go. */
  get hurried(): boolean { return this.t < 0.72 && Math.abs(this.a - this.b) > 0.12; }
  to(x: number, ms: number): void { if (Math.abs(x - this.b) < 1e-5) return; const now = this.now, v = this.t >= 1 ? 0 : this.read(1); this.a = now; this.v = v; this.b = x; this.ms = Math.max(1, ms); this.t = ms <= 0 ? 1 : 0; }
  jump(x: number): void { this.a = this.b = x; this.v = 0; this.t = 1; }
  step(ms: number): boolean { if (this.t >= 1) return false; this.t = Math.min(1, this.t + ms / this.ms); return true; }
}
/** A light with a dimmer. It may wait its turn before it comes up. */
class Dimmer {
  now = 0; private a = 0; goal = 0; private t = 1; private ms = 1;
  to(x: number, ms: number, wait: number): void { if (Math.abs(x - this.goal) < 1e-4) return; this.a = this.now; this.goal = x; this.ms = Math.max(1, ms); this.t = -wait / this.ms; }
  step(ms: number): boolean { if (this.t >= 1) return false; this.t = Math.min(1, this.t + ms / this.ms); this.now = mix(this.a, this.goal, ease(Math.max(0, this.t))); return true; }
}

type Extent = { y1: number; u0: number; u1: number; z0: number; z1: number };
/** The wall as nine numbers, so that one colour can turn into another. */
const numbers = (w: Wall): number[] => [w.edge, w.core, w.quiet].flatMap(rgb);
const hexOf = (c: readonly number[]): string => `#${c.map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')}`;
const same = (a: readonly unknown[] | undefined, b: readonly unknown[] | undefined): boolean => (a ?? []).join() === (b ?? []).join();

export class BodyEngine {
  readonly renderer: FormRenderer; readonly mover: Mover;
  /** Frame times, for checks. */ readonly stats = { frames: 0, worst: 0, slow: 0 };
  /** Set to keep one sharpness however slow the device is, for pictures. */ fixedScale: number | null = null;
  private readonly canvas = document.createElement('canvas'); private readonly overlay: Overlay; private readonly bones: readonly string[];
  private options: StageOptions; private first = true;
  private readonly cam = { yaw: new Glide(0), pitch: new Glide(4 * RAD), size: new Glide(2), x: new Glide(0), y: new Glide(0.88), z: new Glide(0) };
  private readonly frame = { top: new Glide(0), bottom: new Glide(0), left: new Glide(0), right: new Glide(0) };
  private readonly mains = GROUPS.map(() => new Dimmer()); private readonly helps = GROUPS.map(() => new Dimmer()); private readonly marks = new Map<JointId, Dimmer>(JOINT_IDS.map((j) => [j, new Dimmer()])); private readonly seat = new Dimmer();
  private readonly lights: Lights = { main: new Float32Array(GROUPS.length), help: new Float32Array(GROUPS.length), joints: new Float32Array(JOINT_SLOTS * 4), jointOn: new Float32Array(JOINT_SLOTS), halo: 1 };
  private wallFrom: number[]; private wallTo: number[]; private wall: Wall; private readonly wallTurn = new Glide(1); private from: Look; private to: Look; private readonly room = new Glide(1); private dip = 1; private pending: (() => void) | null = null;
  private box: Bounds = { y0: 0, y1: 1.8, z0: -0.4, z1: 0.4, r: 0.6 }; private boxOf: Fitted | null = null;
  private raf = 0; private last = 0; private dirty = true; private seen = true; private alone = 0; private breath = 0; private slow = 0; private heavy = 0; private sharp: number; private readonly sharpest = Math.min(2, window.devicePixelRatio || 1); private gone = false; private live = false; private idle = 0;
  /** The first look round had to wait, because the screen had no size yet. */ private owed = false;
  private spin = 0; private readonly watch: IntersectionObserver; private readonly resize: ResizeObserver; private readonly shown = (): void => { if (!document.hidden) this.wake(); };

  constructor(private readonly host: HTMLElement, private readonly figure: Figure, cast: Cast, options: StageOptions, readonly events: StageEvents) {
    const body = createBody(anatomy as unknown as AnatomyHeader); this.bones = body.names; this.options = options;
    Object.assign(this.canvas.style, { opacity: '0', transition: 'opacity 320ms ease', position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab', userSelect: 'none', webkitUserSelect: 'none', webkitTapHighlightColor: 'transparent' });
    this.renderer = new FormRenderer(this.canvas, figure, body, cast); this.sharp = this.sharpest; this.mover = new Mover(body, figure.bind); this.overlay = new Overlay(this.renderer, figure);
    host.append(this.canvas, this.overlay.svg); this.from = this.to = LOOKS[options.look]; this.wall = WALLS[options.look][options.wall ?? 'green']; this.wallFrom = this.wallTo = numbers(this.wall); this.renderer.onRestored = () => this.wake();
    // The next pose must not come up outside the picture: the camera has gone most of the way to it by then, and settles as it appears.
    this.mover.onSwap = () => { const c = this.cam; for (const g of [c.size, c.x, c.y, c.z]) { const goal = g.goal; g.jump(mix(g.now, goal, 0.9)); g.to(goal, this.options.reduceMotion ? 0 : 600); } };
    this.watch = new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; if (this.seen) this.wake(); }); this.watch.observe(this.canvas);
    this.resize = new ResizeObserver(() => { const owed = this.owed; this.owed = false; this.aim(owed, owed); this.wake(); }); this.resize.observe(this.canvas); document.addEventListener('visibilitychange', this.shown); this.gestures(); this.set(options);
  }
  dispose(): void { this.gone = true; cancelAnimationFrame(this.raf); window.clearTimeout(this.idle); this.watch.disconnect(); this.resize.disconnect(); document.removeEventListener('visibilitychange', this.shown); this.canvas.remove(); this.overlay.svg.remove(); this.renderer.dispose(); }

  /** Takes over what the screen asks for now. Only what differs from before sets off. */
  set(o: StageOptions): void {
    const was = this.options, first = this.first, calm = o.reduceMotion; this.options = o; this.first = false; this.alone = 0;
    if (first || o.pose !== was.pose || o.mode !== was.mode || o.at !== was.at || o.gear !== was.gear || calm !== was.reduceMotion) this.mover.set(this.mover.track(o.pose, poseFile(o.pose), o.gear), o.mode, clamp(o.at ?? 0, 0, 1), calm);
    if (o.look !== this.to.id) { this.from = this.room.now < 0.5 ? this.from : this.to; this.to = LOOKS[o.look]; this.room.jump(0); this.room.to(1, calm ? 1 : LOOK_MS); }
    const wall = WALLS[o.look][o.wall ?? 'green']; if (wall !== this.wall) { this.wallFrom = this.wallNow(); this.wallTo = numbers(wall); this.wall = wall; this.wallTurn.jump(0); this.wallTurn.to(1, calm ? 0 : o.look !== was.look ? LOOK_MS : WALL_MS); }
    // New lights come up one after another, the main ones first. The old ones go out together.
    let wait = 0; const power = o.strength ?? 1, late = (d: Dimmer) => { if (first || calm || d.goal > 0) return 0; wait += NEXT_LIGHT_MS; return wait - NEXT_LIGHT_MS; };
    const light = (all: Dimmer[], lit: readonly Group[]) => { for (const g of lit) { const d = all[GROUPS.indexOf(g)]; if (d) d.to(power, calm ? 200 : LIGHT_MS, late(d)); } GROUPS.forEach((g, i) => { if (!lit.includes(g)) all[i].to(0, calm ? 200 : LIGHT_MS * 0.8, 0); }); };
    light(this.mains, o.main); light(this.helps, o.help.filter((g) => !o.main.includes(g)));
    for (const [id, d] of this.marks) d.to(o.joints?.includes(id) ? 1 : 0, calm ? 200 : 420, late(d));
    this.seat.to(o.pose === 'sit-to-stand' ? 1 : 0, calm ? 1 : 320, 0);
    if (first || o.names !== was.names || o.textScale !== was.textScale || !same(o.main, was.main) || !same(o.help, was.help)) this.overlay.set(o.names ? o.main : [], o.names ? o.help : [], clamp(o.textScale ?? 1, 1, 1.4));
    const s = o.shot, w = was.shot, moved = first || s.turn !== w.turn || s.tilt !== w.tilt || s.close !== w.close || s.on !== w.on;
    if (first) this.aim(true, true); else if (moved && calm) this.pending = () => this.aim(true, true); else this.aim(moved);
    window.clearTimeout(this.idle); this.idle = window.setTimeout(() => this.prepare(), 700); this.wake();
  }
  /** Solves one likely movement while the page has nothing else to do, so that changing to it is instant. */
  private prepare(): void {
    const next = LIKELY.find((p) => !this.mover.knows(p)); if (this.gone || !next) return;
    if (!this.mover.busy && !this.travelling && !this.finger) this.mover.track(next, poseFile(next)); this.idle = window.setTimeout(() => this.prepare(), 260);
  }

  /**
   * How much room the body takes seen from one side, at one moment or over a whole repetition: how high it reaches, how far it
   * goes to either side of its middle, and how deep it is. Words beside the body leave it little room, so there the arms may
   * reach over their edge: a picture should not shrink because someone lifts an arm.
   */
  private extent(track: Fitted, row: Float32Array | null, yaw: number, beside: boolean): Extent {
    const e: Extent = { y1: 0, u0: 9, u1: -9, z0: 9, z1: -9 }, arms = { u0: 9, u1: -9 }, data = row ?? track.data, c = Math.cos(yaw), s = Math.sin(yaw), arm = this.bones.map((n) => /^(ulna|rad|hand|th[ABC]|[imrl]\d|elbH)/.test(n));
    for (let f = 0; f < (row ? 1 : track.samples); f += 6) for (let b = 0; b < track.bones; b += 1) {
      const o = f * track.row + b * STRIDE + 4, x = data[o], y = data[o + 1], z = data[o + 2], u = x * c - z * s, w = arm[b] ? arms : e, skin = arm[b] ? 0.05 : 0.085;
      e.y1 = Math.max(e.y1, y + (arm[b] ? 0.06 : 0.12)); w.u0 = Math.min(w.u0, u - skin); w.u1 = Math.max(w.u1, u + skin); e.z0 = Math.min(e.z0, z); e.z1 = Math.max(e.z1, z);
      // The skull goes on past its joint, along the neck.
      if (this.bones[b] === 'head') { const n = f * track.row + this.bones.indexOf('neckB') * STRIDE + 4, d = [0, 1, 2].map((k) => data[o + k] - data[n + k]), l = 0.2 / (Math.hypot(...d) || 1), top = u + (d[0] * c - d[2] * s) * l; e.y1 = Math.max(e.y1, y + d[1] * l + 0.02, y + 0.12); e.u0 = Math.min(e.u0, top - 0.03); e.u1 = Math.max(e.u1, top + 0.03); }
    }
    const reach = beside ? 0.2 : 1; e.u0 = Math.min(e.u0, mix(e.u0, arms.u0, reach)); e.u1 = Math.max(e.u1, mix(e.u1, arms.u1, reach));
    const add = (x: number, z: number) => { const u = x * c - z * s; e.u0 = Math.min(e.u0, u); e.u1 = Math.max(e.u1, u); };
    for (const b of track.blocks ?? []) { e.y1 = Math.max(e.y1, b.mid[1] + b.half[1]); for (const x of [-1, 1]) for (const z of [-1, 1]) add(b.mid[0] + x * b.half[0], b.mid[2] + z * b.half[2]); }
    if (track.id === 'sit-to-stand') for (const x of [-1, 1]) for (const z of [-1, beside ? 0 : 1]) add(x * SEAT.half[0], SEAT.back - z * SEAT.half[1]);
    if (track.hasBar) { for (const x of [-0.5, 0.5]) add(x, (e.z0 + e.z1) / 2); for (let f = 0; f < (row ? 1 : track.samples); f += 6) e.y1 = Math.max(e.y1, data[f * track.row + track.bones * STRIDE + 1] + 0.24); }
    return e;
  }
  /** Points the camera at what the screen wants to show. `turn` also takes it round to the asked side; without it the camera stays on the side where the person left it. */
  private aim(turn: boolean, cut = false): void {
    const o = this.options, track = this.mover.chosen, W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (!track) return; if (W < 2 || H < 2) { this.owed ||= turn; return; }
    const calm = o.reduceMotion, ms = cut ? 0 : TRAVEL_MS, { cam, frame } = this, s = o.shot; let go = ms;
    if (turn) { const now = cam.yaw.now, far = Math.atan2(Math.sin(s.turn * RAD - now), Math.cos(s.turn * RAD - now)); go = cut ? 0 : mix(TRAVEL_MS, TRAVEL_MS * 1.3, Math.abs(far) / Math.PI); cam.yaw.to(now + far, go); cam.pitch.to((s.tilt ?? 4) * RAD, go); this.spin = 0; }
    const edges = [o.top, o.bottom, o.left ?? 0, o.right ?? 0]; [frame.top, frame.bottom, frame.left, frame.right].forEach((g, i) => g.to(edges[i], cut || calm ? 0 : FRAME_MS));
    const roomH = Math.max(120, H - o.top - o.bottom), roomW = Math.max(110, W - edges[2] - edges[3]), held = o.mode === 'hold' || calm, depth = o.mode === 'hold' ? clamp(o.at ?? 0, 0, 1) : 1;
    const row = held ? this.mover.pose(track, depth) : null, yaw = cam.yaw.goal, beside = edges[2] + edges[3] > 0, e = this.extent(track, row, yaw, beside), deep = (e.z1 - e.z0) / 2, tall = e.y1 * 1.05, wide = (e.u1 - e.u0) * (beside ? 0.9 : 1.12);
    // A held moment may fill the picture a little more than a whole repetition does, but a body that sits must not look like a giant.
    const whole = Math.max(tall, wide * roomH / roomW, held ? 1.45 : 0) + Math.abs(Math.cos(yaw)) * deep * LENS, close = Math.max(0.4, s.close ?? 1), near = s.on && s.on !== 'whole' ? ease(clamp((close - 1) / 0.35, 0, 1)) : 0;
    // A standing body has its feet near the lower edge of the free part. One that lies or bends low has its middle in the middle.
    const mid = (e.z0 + e.z1) / 2, aside = (e.u0 + e.u1) / 2 + mid * Math.sin(yaw), upright = clamp((tall / whole - 0.62) / 0.2, 0, 1), middle = [aside * Math.cos(yaw), mix(e.y1 * 1.02, whole, 0.45 * upright) / 2 - 0.02 * upright, mid - aside * Math.sin(yaw)], part = near ? this.part(s.on!, track, row) : middle;
    const put: [Glide, number][] = [[cam.size, Math.log(whole / close)], [cam.x, mix(middle[0], part[0], near)], [cam.y, mix(middle[1], part[1], near)], [cam.z, mix(middle[2], part[2], near)]]; for (const [g, x] of put) g.to(x, calm ? 0 : go);
  }
  /** The middle of a part of the body, at a held moment or half way through a repetition. */
  private part(on: NonNullable<Shot['on']>, track: Track, row: Float32Array | null): number[] {
    const at = (r: Float32Array, n: string) => { const o = this.bones.indexOf(n) * STRIDE + 4; return [r[o], r[o + 1], r[o + 2]]; }, rows = row ? [row] : [this.mover.pose(track, 0), this.mover.pose(track, 1)];
    const names: Record<string, [string[], number]> = { head: [['head'], 0.06], chest: [['humL', 'humR', 'thorax'], 0.02], hips: [['femL', 'femR'], 0.02], knees: [['tibL', 'tibR'], 0], feet: [['footL', 'footR'], 0.05] }, [list, up] = names[on] ?? names.hips;
    const all = rows.flatMap((r) => list.map((n) => at(r, n))); return [0, 1, 2].map((k) => all.reduce((sum, p) => sum + p[k], 0) / all.length + (k === 1 ? up : 0));
  }

  private wallNow(): number[] { const k = this.wallTurn.now; return this.wallFrom.map((x, i) => mix(x, this.wallTo[i], k)); }
  private get travelling(): boolean { return Object.values(this.cam).some((g) => g.moving); }
  /** Whether the picture has come to rest. For checks and pictures. */
  get settled(): boolean { return this.live && !this.travelling && !Object.values(this.frame).some((g) => g.moving) && !this.wallTurn.moving && !this.room.moving && !this.mover.busy && !this.pending && this.dip === 1 && [...this.mains, ...this.helps, ...this.marks.values(), this.seat].every((d) => d.now === d.goal) && Math.abs(this.spin) <= 0.00004; }
  /** Whether the body only stands or holds still. */
  private get quiet(): boolean { return this.options.mode === 'hold' || this.options.pose === 'stand' || this.options.reduceMotion; }
  /** Where the camera stands, for checks. */
  get camera(): { yaw: number; pitch: number; size: number; y: number } { const c = this.cam; return { yaw: c.yaw.now / RAD, pitch: c.pitch.now / RAD, size: Math.exp(c.size.now), y: c.y.now }; }
  private wake(): void { this.dirty = true; if (!this.raf && !this.gone) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; if (this.gone || !this.seen || document.hidden || !this.renderer.ready) return;
    const o = this.options, calm = o.reduceMotion, gap = this.last ? now - this.last : 16, breathing = o.pose === 'stand' && !calm && this.alone < REST_MS;
    // A body that only breathes is drawn half as often.
    if (breathing && !this.dirty && this.last && gap < 30 && this.settled) { this.raf = requestAnimationFrame(this.tick); return; }
    const ms = Math.min(gap, 220); this.last = now; this.alone += ms; let more = this.mover.advance(Math.min(ms, 100));
    for (const g of [...Object.values(this.cam), ...Object.values(this.frame), this.room, this.wallTurn]) if (g.step(ms)) more = true;
    for (const d of [...this.mains, ...this.helps, ...this.marks.values(), this.seat]) if (d.step(ms)) more = true;
    if (!this.finger && Math.abs(this.spin) > 0.00004) { this.cam.yaw.jump(this.cam.yaw.now + this.spin * GLIDE_MS * (1 - Math.exp(-ms / GLIDE_MS))); this.spin *= Math.exp(-ms / GLIDE_MS); more = true; }
    // For less motion the camera does not travel: the light goes down, the view changes, the light comes up.
    if (this.pending) { this.dip = Math.max(0, this.dip - ms / 120); more = true; if (this.dip === 0) { this.pending(); this.pending = null; } } else if (this.dip < 1) { this.dip = Math.min(1, this.dip + ms / 200); more = true; }
    const wave = breathing ? 0.5 - 0.5 * Math.cos(this.alone / BREATH_MS * 2 * Math.PI) : 0; this.breath += (wave - this.breath) * Math.min(1, ms / 260); if (breathing || this.breath > 0.004) more = true; else this.breath = 0;
    if (more || this.dirty) {
      this.dirty = false; if (this.paint(ms)) more = true; const s = this.stats; s.frames += 1; s.worst = Math.max(s.worst, gap);
      // Sharpness gives way before smoothness: a phone that cannot keep up draws fewer pixels, not fewer frames.
      if (gap > 24 && gap < 400 && !this.settled) { this.slow += 1; s.slow += 1; } else this.slow = Math.max(0, this.slow - 0.25);
      // Where even breathing is too much, the body stands still.
      if (breathing && gap > 60 && this.settled && (this.heavy += 1) > 12) this.alone = REST_MS;
      if (this.slow > 14) { this.slow = 0; if (this.sharp > 1.25) this.sharp = Math.max(1.25, this.sharp - 0.25); else if (this.lights.halo) this.lights.halo = 0; else this.sharp = 1; }
    }
    if (!this.live) { this.live = true; this.canvas.style.opacity = '1'; this.events.onLive?.(); }
    if (more || this.dirty) this.raf = requestAnimationFrame(this.tick); else if (this.renderer.scale < this.sharpest && this.fixedScale === null && this.settled && this.quiet) this.paint(0);
  };

  private view(): View {
    const { cam, frame } = this, w = this.canvas.clientWidth, h = this.canvas.clientHeight, room = Math.max(120, h - frame.top.now - frame.bottom.now), size = Math.exp(cam.size.now);
    return { w, h, yaw: cam.yaw.now, pitch: cam.pitch.now, focus: [cam.x.now, cam.y.now, cam.z.now], distance: size / LENS, lens: LENS * h / room, rise: 0.5 - (frame.top.now + room / 2) / h, shift: (frame.left.now + w - frame.right.now) / 2 / w - 0.5 };
  }
  private paint(ms: number): boolean {
    const now = this.mover.now, view = this.view(), { frame, lights } = this; if (!now.track || view.w < 2 || view.h < 2) return false;
    // At rest there is time for the sharpest picture, whatever the movement before it had to give up.
    this.renderer.scale = this.fixedScale ?? (this.settled && this.quiet ? this.sharpest : this.sharp); GROUPS.forEach((_, i) => { lights.main[i] = this.mains[i].now; lights.help[i] = this.helps[i].now * (1 - this.mains[i].now); });
    if (this.boxOf !== now.track) { this.boxOf = now.track; this.box = this.bounds(now.track); }
    const rings: Ring[] = []; let n = 0; lights.jointOn.fill(0);
    for (const [id, d] of this.marks) if (d.now > 0) for (const bones of JOINTS[id].at) {
      const p = [0, 1, 2].map((k) => bones.reduce((sum, b) => sum + now.row[this.bones.indexOf(b) * STRIDE + 4 + k], 0) / bones.length), R = JOINTS[id].radius; if (n >= JOINT_SLOTS) break; lights.joints.set([...p, R], n * 4); lights.jointOn[n] = d.now; n += 1;
      const at = this.renderer.place(p, view); rings.push({ x: at.x, y: at.y, r: R / at.depth / view.lens * view.h, on: d.now });
    }
    // Of two marks that lie behind one another only the nearer one keeps its ring.
    for (const a of rings) for (const b of rings) if (a !== b && a.on && b.on && Math.hypot(a.x - b.x, a.y - b.y) < Math.min(a.r, b.r) * 0.9 && a.r < b.r) a.on = 0;
    const k = this.room.now, look = k < 0.5 ? this.from : this.to, visible = Math.min(now.opacity, this.dip), room = view.h - frame.top.now - frame.bottom.now;
    // Where the head or a raised hand stands higher than the free part, the body fades into the wall before the words begin.
    const wall = this.wallNow(), peak = Math.min(...['head', 'handL', 'handR'].map((n) => { const o = this.bones.indexOf(n) * STRIDE + 4; return this.renderer.place([now.row[o], now.row[o + 1] + 0.16, now.row[o + 2]], view).y; })), cut = ease(clamp((frame.top.now - 4 - peak) / 36, 0, 1));
    const middle = [(frame.left.now + view.w - frame.right.now) / 2, frame.top.now + room * 0.42] as const, soft = (x: number) => x > 1 ? x : -60;
    this.renderer.render(visible < 1 ? { ...now, opacity: visible } : now, view, lights, { from: this.from, to: this.to, mix: k, edge: wall.slice(0, 3), core: wall.slice(3, 6), pool: [middle[0], middle[1], Math.max(view.w * 0.72, room * 0.8)], veil: [soft(frame.top.now) + cut * 62, soft(frame.bottom.now), soft(frame.left.now), soft(frame.right.now)], breath: this.breath * BREATH, seat: this.seat.now * visible }, this.box);
    return this.overlay.draw(view, now.version, { top: frame.top.now + cut * 44, bottom: frame.bottom.now, left: frame.left.now, right: frame.right.now }, ms, visible, look.ink, look.line, hexOf(wall.slice(6)), look.ring, rings, this.options.reduceMotion, !this.cam.yaw.hurried && !this.cam.size.hurried, now.track.bench?.height ?? 0, this.things(now.track, now.row));
  }
  /** Points spread over the chair, the counter and the weights. */
  private things(t: Fitted, row: Float32Array): number[][] {
    const out: number[][] = [], x = t.bones * STRIDE; if (this.seat.goal > 0) for (const s of [-1, 1]) for (let k = 0; k <= 12; k += 1) { const y = k / 12 * SEAT.tall; out.push([s * SEAT.half[0], y, SEAT.back - SEAT.half[1] - 0.03 * k / 12]); out.push([s * k / 12 * SEAT.half[0], SEAT.tall, SEAT.back - SEAT.half[1] - 0.03]); if (y < SEAT.rise + 0.02) out.push([s * SEAT.half[0], y, SEAT.back + SEAT.half[1]]); }
    for (const b of t.blocks ?? []) for (const s of [-1, 1]) for (const z of [-1, 1]) for (let k = 0; k <= 14; k += 1) out.push([b.mid[0] + s * b.half[0], b.mid[1] + (k / 7 - 1) * b.half[1], b.mid[2] + z * b.half[2]]);
    for (let i = 0; i < t.bells; i += 1) for (const s of [-1, 1]) for (const y of [-0.055, -0.02, 0.02, 0.055]) out.push([0, 1, 2].map((k) => row[x + 3 + i * 3 + k] + row[x + 9 + i * 3 + k] * s * 0.13 + (k === 1 ? y : 0)));
    return out;
  }
  /** Everything that can throw a shadow during a repetition, soft tissue included. */
  private bounds(t: Fitted): Bounds {
    const b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
    for (let s = 0; s < t.samples; s += 6) for (let n = 0; n < t.bones; n += 1) { const o = s * t.row + n * STRIDE + 4, [x, y, z] = [t.data[o], t.data[o + 1], t.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
    b.y1 += 0.2; b.z0 -= 0.14; b.z1 += 0.16; b.r += 0.14;
    for (const k of t.blocks ?? []) { b.y1 = Math.max(b.y1, k.mid[1] + k.half[1]); b.z0 = Math.min(b.z0, k.mid[2] - k.half[2]); b.z1 = Math.max(b.z1, k.mid[2] + k.half[2]); b.r = Math.max(b.r, k.half[0]); }
    if (t.hasBar) { for (let s = 0; s < t.samples; s += 6) { const o = s * t.row + t.bones * STRIDE; b.y1 = Math.max(b.y1, t.data[o + 1] + 0.24); b.z0 = Math.min(b.z0, t.data[o + 2] - 0.24); b.z1 = Math.max(b.z1, t.data[o + 2] + 0.24); } b.r = Math.max(b.r, 0.46); }
    return b;
  }

  private finger: { id: number; x: number; y: number; x0: number; y0: number; at: number; last: number; turning: boolean } | null = null;
  /** One finger turns the body sideways and still scrolls the page up and down. A tap points at a muscle. */
  private gestures(): void {
    const el = this.canvas, place = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
    el.addEventListener('pointerdown', (e) => { if (this.finger || e.button > 0) return; const [x, y] = place(e); this.finger = { id: e.pointerId, x, y, x0: x, y0: y, at: e.timeStamp, last: e.timeStamp, turning: false }; this.spin = 0; });
    el.addEventListener('pointermove', (e) => {
      const f = this.finger; if (!f || f.id !== e.pointerId) return; const [x, y] = place(e);
      if (!f.turning) { if (Math.abs(x - f.x0) < 7 || Math.abs(x - f.x0) < Math.abs(y - f.y0)) return; f.turning = true; f.x = x; try { el.setPointerCapture(e.pointerId); } catch { /* The pointer has already gone. */ } el.style.cursor = 'grabbing'; this.cam.yaw.jump(this.cam.yaw.now); this.events.onTurn?.(); this.events.onTurn = undefined; }
      const d = -(x - f.x) * TURN_PER_POINT, ms = Math.max(4, e.timeStamp - f.last); f.x = x; f.y = y; f.last = e.timeStamp; this.cam.yaw.jump(this.cam.yaw.now + d); this.spin = clamp(this.spin * 0.5 + d / ms * 0.5, -MAX_SPIN, MAX_SPIN); this.alone = 0; this.wake();
    });
    const up = (e: PointerEvent, lost: boolean) => {
      const f = this.finger; if (!f || f.id !== e.pointerId) return; this.finger = null; el.style.cursor = 'grab'; if (this.options.reduceMotion || e.timeStamp - f.last > 90) this.spin = 0;
      const [x, y] = place(e); if (!lost && !f.turning && Math.hypot(x - f.x0, y - f.y0) < 9 && e.timeStamp - f.at < 600) this.tap(x, y); this.wake();
    };
    el.addEventListener('pointerup', (e) => up(e, false)); el.addEventListener('pointercancel', (e) => up(e, true));
  }
  private tap(x: number, y: number): void {
    if (!this.events.onPick) return; const v = this.renderer.pick(x, y, this.view()); if (v < 0) { this.events.onPick({ group: null, joint: null }); return; }
    const group = this.figure.labels[this.figure.label[v]].group as Group | '', p = this.renderer.where(v), row = this.mover.now.row; let joint: JointId | null = null, near = 0.24;
    for (const id of JOINT_IDS) for (const bones of JOINTS[id].at) { const d = Math.hypot(...[0, 1, 2].map((k) => bones.reduce((sum, b) => sum + row[this.bones.indexOf(b) * STRIDE + 4 + k], 0) / bones.length - p[k])); if (d < near) { near = d; joint = id; } }
    this.events.onPick({ group: group || null, joint });
  }
}

let made: Promise<{ figure: Figure; cast: Cast }> | null = null;
/** Downloads the figure and works out its skin, once. A failure is not kept, so the next stage may try again. */
export function loadFigure(url: string): Promise<{ figure: Figure; cast: Cast }> {
  made ??= (async () => {
    // Ask before downloading two megabytes for a browser that cannot draw them.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url); if (!res.ok) throw new Error('The figure did not download');
    const figure = readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()); return { figure, cast: makeCast(figure, createBody(anatomy as unknown as AnatomyHeader), BUILD) };
  })();
  made.catch(() => { made = null; });
  return made;
}
