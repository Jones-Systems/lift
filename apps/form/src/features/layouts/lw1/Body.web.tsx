// The app's own 3D body in calm training clothes, on a plain ground. It uses the shared figure engine and renderer as they
// are; only colours, the light on working muscles and when it moves are decided here. Web only.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { showOf, type Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Shot } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { levelsOf, readAt, TIMINGS, type Levels } from '../../../variants/d/body/timing';
import { moveInfo, type MoveId } from '../../../variants/d/moves';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { steel, type BodyLook } from './theme';
import type { BodyProps } from './bodyProps';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** Reps shown before the body holds still. */
const REPS = 2, PACE = 0.6;
const PERSON = { skin: '#c08a6c', blush: '#b98066', hair: '#3a3230', face: '#3a3230', sock: '#e3e9ee', sole: '#e8edf1', shadeTint: '#8d8f9f', shadow: '#22384a', shade: 0.24, steel: '#c3ced6', bench: '#5a6f80' };
const dress = (l: BodyLook): Look => ({ ...PERSON, ...l, disc: l.sky[1], halo: [l.main[2], l.help[2]] });

/** The renderer writes a slightly large head and a toy's painted face into its shader. Here the head keeps its natural size and the eyes and mouth their natural, quieter shape. */
function natural(source: string): string {
  return source.replaceAll('1.120', '1.000').replace('vec2(.0078,.0115)', 'vec2(.0092,.0036)').replace(')*.55);', ')*.25);')
    .replace('-.0024,abs(q.x-.001)-.0115', '-.0014,abs(q.x-.001)-.0115').replace('9.*p.x*p.x)-.0014', '1.5*p.x*p.x)-.0009');
}
function canvasFor(): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), open = canvas.getContext.bind(canvas) as (kind: string, options?: unknown) => unknown;
  (canvas as unknown as { getContext: (kind: string, options?: unknown) => unknown }).getContext = (kind, options) => {
    const gl = open(kind, options) as WebGL2RenderingContext | null;
    if (gl) { const send = gl.shaderSource.bind(gl); gl.shaderSource = (shader, source) => send(shader, natural(source)); }
    return gl;
  };
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab' });
  return canvas;
}

type Host = { el: HTMLElement; props: BodyProps };
class Rig {
  readonly canvas = canvasFor(); private readonly player: MotionPlayer; private readonly renderer: FormRenderer;
  private host: Host | null = null; private raf = 0; private dirty = true; private reps = 0; private levels: Levels | null = null; private timed: unknown = null;
  private yaw = 0; private goal: number | null = null; private home: MoveId | null = null; private last = 0; private drag: number | null = null;
  constructor(bin: ArrayBuffer) {
    const figure = readFigure(figureHeader as unknown as FigureHeader, bin), body = createBody(anatomy as unknown as AnatomyHeader);
    this.renderer = new FormRenderer(this.canvas, figure, body, dress(steel.look), FRIENDLY); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.show = showOf('tags'); this.player = new MotionPlayer(body, { cache: 6, changeMs: 260 }); this.labels = figure.labels;
    new ResizeObserver(() => this.wake()).observe(this.canvas); document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    this.canvas.addEventListener('pointerdown', (e) => { this.drag = e.clientX; this.goal = null; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => { if (this.drag === null) return; this.yaw -= (e.clientX - this.drag) * 0.011; this.drag = e.clientX; this.wake(); });
    for (const end of ['pointerup', 'pointercancel']) this.canvas.addEventListener(end, () => { this.drag = null; });
  }
  private readonly labels: readonly { group: string; side: string; over?: string }[];
  attach(host: Host): void { this.host = host; host.el.append(this.canvas); this.home = null; this.apply(); }
  detach(host: Host): void { if (this.host !== host) return; this.canvas.remove(); this.host = null; this.player.suspend(); }
  turn(): void { this.goal = (this.goal ?? this.yaw) + Math.PI / 2; this.wake(); }
  apply(): void {
    const h = this.host; if (!h) return; const { move, playing } = h.props, still = moveInfo(move).stills[1];
    if (this.home !== move) { this.home = move; this.yaw = moveInfo(move).view[0]; this.goal = null; this.player.load(EXERCISE_FILES[move]); this.reps = 0; this.player.setSpeed(PACE); if (!playing) { this.player.pause(); this.player.seek(still); } }
    if (playing && !this.player.playing) { this.reps = 0; this.player.play(); } else if (!playing) this.player.pause();
    this.wake();
  }
  private wake(): void { this.dirty = true; if (!this.raf && this.host) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || document.hidden || !this.renderer.ready) return;
    const f = this.player.frame, before = f.t, dt = Math.min(100, this.last ? now - this.last : 16); this.last = now; let more = this.player.advance(now);
    if (this.player.playing) {
      if (f.t < before) this.reps += 1;
      const still = moveInfo(h.props.move).stills[1];
      if (this.reps >= REPS && f.t >= still && f.t < still + 0.2) { this.player.pause(); h.props.onStopped(); }
    }
    if (this.goal !== null) { const d = this.goal - this.yaw; this.yaw += d * (1 - Math.exp(-dt / 110)); if (Math.abs(d) < 0.004) this.goal = null; more = true; }
    // A move that had to wait for the fade arrives at its start; hold it in the working position unless it is playing.
    if (f.track !== this.timed && !this.player.playing) { this.player.seek(moveInfo(h.props.move).stills[1]); more = true; }
    if (more || this.dirty) { this.dirty = false; this.paint(h); }
    if (more || this.player.playing || f.opacity < 1 || this.goal !== null) this.raf = requestAnimationFrame(this.tick);
  };
  private paint(h: Host): void {
    const r = this.renderer, f = this.player.frame, W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (!f.track || W < 2 || H < 2) return;
    const { top = 0, bottom = 0, near = 1, look, marks } = h.props, room = Math.max(60, H - top - bottom), middle = top + room / 2, [, pitch, zoom] = moveInfo(f.track.id as MoveId).view;
    r.look = dress(look); r.scene = 0; r.disc = [0.5, 0, 0]; r.ground = 1; r.follow(f);
    const timing = TIMINGS[f.track.id];
    if (f.track !== this.timed) { this.timed = f.track; this.levels = timing ? levelsOf(f.track.exercise, timing) : null; }
    const L = this.levels; r.level.fill(-1);
    if (L && marks) this.labels.forEach((l, i) => { const own = L.muscles.indexOf(l.group), row = own < 0 && l.over ? L.muscles.indexOf(l.over) : own; if (row >= 0 && !(timing?.side && l.side !== timing.side)) r.level[i] = readAt(L.level[row], f.t); });
    const base: Shot = { x: 0, y: 0, w: W, h: room, yaw: this.yaw, pitch, zoom: zoom * near };
    r.render(f, [{ ...base, h: H, distance: r.fit(base) * H / room, rise: 0.5 - middle / H }]);
  }
}
let made: Promise<Rig> | null = null;
function rig(): Promise<Rig> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FIGURE); if (!res.ok) throw new Error('The figure did not download'); return new Rig(await res.arrayBuffer());
  })();
  made.catch(() => { made = null; }); return made;
}

export function Body(props: BodyProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<Rig | null>(null), latest = useRef(props), [failed, setFailed] = useState(false); latest.current = props;
  useEffect(() => {
    let gone = false;
    rig().then((r) => { if (gone || !box.current) return; engine.current = r; host.current = { el: box.current as unknown as HTMLElement, props: latest.current }; r.attach(host.current); latest.current.onLive(true); })
      .catch(() => { if (!gone) { setFailed(true); latest.current.onLive(false); } });
    const handle = latest.current.handle; handle.current = { turn: () => engine.current?.turn() };
    return () => { gone = true; handle.current = null; if (host.current) engine.current?.detach(host.current); host.current = null; };
  }, []);
  useEffect(() => { if (host.current && engine.current) { host.current.props = props; engine.current.apply(); } });
  return <View accessible accessibilityRole="image" accessibilityLabel={failed ? `${props.label} The 3D view isn’t available in this browser.` : props.label} style={[StyleSheet.absoluteFill, { backgroundColor: props.look.sky[1] }]}><View ref={box} style={StyleSheet.absoluteFill} /></View>;
}
