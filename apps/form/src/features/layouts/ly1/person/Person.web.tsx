// The live 3D person on web. It stands still unless a movement was asked for, plays that twice, then stands again.
// It also says where the ears, shoulders, hips, knees and ankles are on screen, so lines and labels sit on the body.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { readFigure, type Figure, type FigureHeader } from '../../../../variants/d/body/asset';
import { FormRenderer, type View as Camera } from '../../../../variants/d/body/renderer';
import { createBody, type AnatomyHeader, type Body } from '../../../shared/figure3d/body';
import { MotionPlayer, type PlayerFrame } from '../../../shared/figure3d/player';
import { sampleTrack, STRIDE, type Track } from '../../../shared/figure3d/track';
import { MUSCLES, SIDES } from '../model';
import { clearCanvas, lookFor, SHAPE, SHOW } from './dress';
import { HELD, POSES } from './poses';
import type { Joint, Lean, PersonProps, Points } from './types';

const FILE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
/** One time through: into the position, hold it, come back, stand. In milliseconds. */
const IN = 1300, HOLD = 1500, OUT = 1500, REST = 500, CYCLE = IN + HOLD + OUT + REST, REPS = 2;
const smooth = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
let file: Promise<Figure> | null = null;
const figure = () => (file ??= fetch(FILE).then(async (res) => { if (!res.ok) throw new Error('The figure did not download'); return readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()); }).catch((e) => { file = null; throw e; }));

const JOINTS: Record<Joint, readonly [bone: string, up: number]> = { ear: ['head', 0.055], shoulder: ['hum', 0.02], hip: ['fem', 0.03], knee: ['pat', 0], ankle: ['foot', 0] };
const ARM = /^(clav|scap|hum|ulna|rad|hand|th[ABC]|[imrl][123]|shoH|elbH)/;
type Soft = { shoulders: number; hips: number; knees: number; forward: number; yaw: number[]; lit: number };
const toSide = (s: string | null | undefined) => (s === 'L' ? 1 : s === 'R' ? -1 : 0);

class Scene {
  private readonly canvas = clearCanvas(); private readonly renderer: FormRenderer; private readonly player: MotionPlayer; private readonly size: ResizeObserver; private readonly body: Body; private readonly data: Figure;
  private raf = 0; private gone = false; private props: PersonProps; private now: Soft; private last = 0; private playing = false; private seenAgain: number | undefined; private clock = 0; private readonly shade: HTMLDivElement[] = [];
  constructor(box: HTMLElement, data: Figure, props: PersonProps) {
    this.body = createBody(anatomy as unknown as AnatomyHeader); this.data = data; this.props = props; this.seenAgain = props.again;
    this.renderer = new FormRenderer(this.canvas, data, this.body, lookFor(props.dress ?? 'steel', props.tint), SHAPE); this.renderer.show = SHOW; this.renderer.level.fill(-1); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    const bare = this.renderer as unknown as { matAt: () => void; floor: () => void }; bare.matAt = () => undefined; bare.floor = () => undefined;
    this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(this.body, { cache: 5, changeMs: props.calm ? 0 : 260 }); this.player.pause();
    this.now = this.goal();
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' }); box.append(this.canvas);
    this.size = new ResizeObserver(() => this.wake()); this.size.observe(this.canvas);
    document.addEventListener('visibilitychange', this.seen);
    this.player.load(POSES[props.pose]); this.begin(!!props.play && !props.calm);
  }
  private readonly seen = () => { if (document.hidden) this.player.suspend(); else this.wake(); };
  private goal(): Soft { const l: Lean = this.props.lean ?? {}; return { shoulders: toSide(l.shoulders), hips: toSide(l.hips), knees: toSide(l.knees), forward: l.forward ? 1 : 0, yaw: this.props.shots.map((s) => s.yaw), lit: this.props.lit?.length ? 1 : 0 }; }
  private begin(play: boolean): void {
    this.playing = play; this.clock = 0;
    if (this.player.chosen === this.player.frame.track) this.player.seek(this.rest());
    this.props.onPlaying?.(play); this.wake();
  }
  /** Standing runs from lined up to leaning forward, so its place in the file is how far forward someone is. */
  private rest(): number {
    const held = HELD[this.props.pose]; if (this.props.pose === 'stand') return 0.1 + this.now.forward * 0.2;
    if (!this.playing) return held;
    const x = this.clock % CYCLE; return held * (x < IN ? smooth(x / IN) : x < IN + HOLD ? 1 : 1 - smooth((x - IN - HOLD) / OUT));
  }
  update(props: PersonProps): void {
    const was = this.props; this.props = props; this.renderer.look = lookFor(props.dress ?? 'steel', props.tint);
    const again = props.again !== this.seenAgain; this.seenAgain = props.again;
    if (props.pose !== was.pose) { this.player.load(POSES[props.pose]); this.begin(!!props.play && !props.calm); }
    else if (again) this.begin(true); else if (!!props.play !== !!was.play) this.begin(!!props.play && !props.calm);
    if (props.shots.length !== this.now.yaw.length || props.calm) this.now = this.goal();
    this.wake();
  }
  private wake(): void { if (!this.raf && !this.gone) { this.player.suspend(); this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  /** Moves what is shown toward what was answered. Returns whether it is still on its way. */
  private ease(dt: number): boolean {
    const g = this.goal(), n = this.now, k = this.props.calm ? 1 : 1 - Math.exp(-dt / 110); let more = false;
    for (const key of ['shoulders', 'hips', 'knees', 'forward', 'lit'] as const) { const d = g[key] - n[key]; n[key] = Math.abs(d) < 0.004 ? g[key] : n[key] + d * k; if (n[key] !== g[key]) more = true; }
    g.yaw.forEach((y, i) => { const d = y - n.yaw[i]; n.yaw[i] = Math.abs(d) < 0.004 ? y : n.yaw[i] + d * k; if (n.yaw[i] !== y) more = true; });
    return more;
  }
  /** What someone noticed, put on the pose: a raised arm and shoulder, a tilted pelvis or a knee that turns in. */
  private leaned(row: Float32Array, swap: boolean): Float32Array {
    const turn = swap ? -1 : 1, shoulders = this.now.shoulders * turn, hips = this.now.hips * turn, knees = this.now.knees * turn; if (!shoulders && !hips && !knees) return row;
    const out = Float32Array.from(row), { names } = this.body, at = (i: number) => i * STRIDE + 4;
    const spot = (n: string) => { const o = at(names.indexOf(n)); return [row[o], row[o + 1], row[o + 2]]; };
    names.forEach((n, i) => {
      const o = at(i), x = row[o], y = row[o + 1];
      if (shoulders && ARM.test(n)) { const s = n.endsWith('L') || /L$/.test(n) ? 1 : -1; out[o + 1] += 0.013 * shoulders * s; }
      if (hips && y > 0.8 && y < 1.2) out[o + 1] += 0.013 * hips * Math.max(-1, Math.min(1, x / 0.09)) * (1 - Math.abs(y - 0.95) / 0.3);
      if (knees) { const s = knees > 0 ? 'L' : 'R', sign = knees > 0 ? 1 : -1; if (n === `pat${s}` || n === `tib${s}` || n === `kneeH${s}`) { const top = spot(`fem${s}`)[1], k = Math.max(0, Math.min(1, (top - y) / 0.4)); out[o] -= sign * 0.02 * Math.abs(knees) * k; } }
    });
    return out;
  }
  private moment(track: Track, at: number): Float32Array { const row = new Float32Array(track.row); sampleTrack(track, HELD[this.props.pose] * at, row); return row; }
  private light(swap: boolean): void {
    const { lit = [], side = 'both' } = this.props, on = lit.map((m) => MUSCLES[m].group), want = side === 'both' || !swap ? side : side === 'L' ? 'R' : 'L';
    this.data.labels.forEach((l, i) => { this.renderer.level[i] = this.now.lit > 0.02 && on.includes(l.group) && (want === 'both' || l.side === want) ? 1 : -1; });
  }
  private readonly tick = (now: number): void => {
    this.raf = 0; if (this.gone || document.hidden || !this.renderer.ready) return;
    const dt = Math.min(100, this.last ? now - this.last : 16); this.last = now;
    const eased = this.ease(dt), before = this.player.frame.track, more = this.player.advance(now), f = this.player.frame, W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    if (f.track !== before) this.player.seek(this.rest());
    // The one arriving waits until it is fully there. The last time through ends in the held position, where it shows best.
    if (this.playing && this.player.chosen === f.track && f.opacity === 1) { this.clock += dt; if (this.clock > CYCLE * (REPS - 1) + IN) { this.playing = false; this.props.onPlaying?.(false); } }
    if (this.player.chosen === f.track && f.opacity === 1 && Math.abs(f.t - this.rest()) > 1e-4) this.player.seek(this.rest());
    if (f.track && W > 1 && H > 1) {
      const mirror = !!this.props.mirror;
      const cams = this.props.shots.map((s, i): Camera => {
        const w = (s.w ?? 1) * W, h = (s.h ?? 1) * H, x = (s.x ?? 0) * W, y = (s.y ?? 0) * H;
        return { x: mirror ? W - x - w : x, y, w, h, yaw: this.now.yaw[i], pitch: s.pitch ?? 0.03, zoom: s.zoom ?? 1, rise: s.rise, focus: s.at === undefined ? undefined : [s.aside ?? 0, s.at, 0] };
      });
      // Several whole-body pictures in one row show the body at one size.
      const whole = cams.filter((c, i) => c.h === cams[0].h && this.props.shots[i].at === undefined);
      if (whole.length > 1) { this.renderer.follow(f); const far = Math.max(...whole.map((c) => this.renderer.fit(c))); whole.forEach((c) => { c.distance = far; }); }
      this.canvas.style.transform = mirror ? 'scaleX(-1)' : 'none'; this.canvas.style.maskImage = this.props.fade ? 'linear-gradient(to bottom, #000 80%, transparent)' : 'none'; this.canvas.style.opacity = String(f.opacity);
      const all = cams.map((c, i) => {
        // A mirror shows your left on the left, and so does someone who stands behind you. The body is the same on both
        // sides, so a picture from behind in a mirrored box only has to swap which side is which. From the side, the side that matters is the near one.
        const from = Math.cos(c.yaw), swap = from < -0.3 ? mirror : Math.abs(from) <= 0.3 && this.props.side === 'R' && this.props.pose !== 'hipstand', moment = this.props.shots[i].moment, row = this.leaned(moment === undefined ? f.row : this.moment(f.track!, moment), swap); this.light(swap);
        this.renderer.render({ ...f, row } as PlayerFrame, [c]);
        const p = this.points(row, c, mirror ? W : 0); return swap ? (Object.fromEntries(Object.entries(p).map(([j, v]) => [j, { L: v.R, R: v.L }])) as unknown as Points) : p;
      });
      this.ground(all, cams); this.props.onPoints?.(all);
    }
    if (more || eased || this.playing || f.opacity < 1 || this.player.chosen !== f.track) this.raf ||= requestAnimationFrame(this.tick);
  };
  /** A soft patch under the feet, so the body stands on something in any box. */
  private ground(all: readonly Points[], cams: readonly Camera[]): void {
    all.forEach(({ ankle, knee }, i) => {
      const d = (this.shade[i] ??= (() => { const e = document.createElement('div'); Object.assign(e.style, { position: 'absolute', borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(10,26,42,.34), rgba(10,26,42,.12) 55%, rgba(10,26,42,0))' }); this.canvas.before(e); return e; })());
      const x = (ankle.L[0] + ankle.R[0]) / 2, y = Math.max(ankle.L[1], ankle.R[1]), leg = Math.abs(ankle.L[1] - knee.L[1]), w = leg * 1.7, c = cams[i], shown = y < c.y + c.h - 2;
      Object.assign(d.style, { left: `${x - w / 2}px`, top: `${y + leg * 0.1}px`, width: `${w}px`, height: `${leg * 0.24}px`, opacity: shown ? this.canvas.style.opacity : '0' });
    });
  }
  private points(row: Float32Array, c: Camera, flip: number): Points {
    const { vp } = this.renderer.camera(c), { names } = this.body;
    const place = (joint: Joint, s: 'L' | 'R'): [number, number] => {
      const [bone, up] = JOINTS[joint], i = names.indexOf(bone === 'head' ? bone : bone + s) * STRIDE + 4, p = [row[i] + (bone === 'head' ? (s === 'L' ? 0.075 : -0.075) : 0), row[i + 1] + up, row[i + 2]];
      const [a, b, w] = [0, 1, 3].map((r) => vp[r] * p[0] + vp[r + 4] * p[1] + vp[r + 8] * p[2] + vp[r + 12]), x = c.x + (a / w * 0.5 + 0.5) * c.w, y = c.y + (0.5 - b / w * 0.5) * c.h;
      return [flip ? flip - x : x, y];
    };
    return Object.fromEntries((Object.keys(JOINTS) as Joint[]).map((j) => [j, Object.fromEntries(SIDES.map((s) => [s, place(j, s)]))])) as unknown as Points;
  }
  end(): void { this.gone = true; cancelAnimationFrame(this.raf); this.size.disconnect(); document.removeEventListener('visibilitychange', this.seen); this.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); this.canvas.remove(); this.shade.forEach((d) => d.remove()); }
}

export function Person(props: PersonProps) {
  const box = useRef<View | null>(null), scene = useRef<Scene | null>(null), latest = useRef(props); latest.current = props;
  useEffect(() => {
    let gone = false;
    if (!document.createElement('canvas').getContext('webgl2')) return undefined;
    figure().then((data) => { if (!gone && box.current) scene.current = new Scene(box.current as unknown as HTMLElement, data, latest.current); }).catch((e) => console.warn('The 3D person could not be shown', e));
    return () => { gone = true; scene.current?.end(); scene.current = null; };
  }, []);
  const key = JSON.stringify([props.pose, props.shots, props.play, props.again, props.lean, props.lit, props.side, props.mirror, props.fade, props.dress, props.tint, props.calm]);
  useEffect(() => { scene.current?.update(latest.current); }, [key]);
  return <View ref={box} accessible accessibilityRole="image" accessibilityLabel={props.label} style={[StyleSheet.absoluteFill, { pointerEvents: 'none', overflow: 'hidden' }]} />;
}
