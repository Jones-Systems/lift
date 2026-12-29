// The live person on web. One canvas moves to whichever picture is on screen. It shows two reps when asked, stands still
// after that, and then costs nothing.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../../assets/figure/anatomy.json';
import header from '../../../../../assets/figure/figure.json';
import { readFigure, type Figure, type FigureHeader } from '../../../../variants/d/body/asset';
import { FormRenderer, type View as Camera } from '../../../../variants/d/body/renderer';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import type { Part } from '../plan';
import { FADE, LOOK, NEAR, plainCanvas, SHAPE, SHOW, SPOT, VIEW } from './look';
import type { PersonProps, Points, Pose } from './types';

const FILE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
const REPS = 2, PACE = 0.65;
/** Standing borrows the first moment of a lift that starts with the arms at the sides. */
const fileOf = (pose: Pose) => EXERCISE_FILES[pose === 'stand' ? 'lateral-raise' : pose];
type Inside = { matAt: () => void; props: (...a: unknown[]) => void; posed: (v: number, out: number[]) => void };
type Host = { el: HTMLElement; props: PersonProps };

class Studio {
  private readonly canvas = plainCanvas(); private readonly renderer: FormRenderer; private readonly player: MotionPlayer; private readonly spots: Record<Part, number[]>;
  private host: Host | null = null; private raf = 0; private camera: number[] | null = null; private at: [number, number, number] | null = null; private last = 0;
  constructor(figure: Figure) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    this.renderer = new FormRenderer(this.canvas, figure, body, LOOK, SHAPE); this.renderer.show = SHOW; this.renderer.level.fill(-1); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    const inside = this.renderer as unknown as Inside, props = inside.props.bind(this.renderer); inside.matAt = () => undefined; const { gl } = this.renderer as unknown as { gl: WebGL2RenderingContext };
    // Standing has nothing in the hands. A plate or bar that thins out as the camera comes round blends with what is behind it.
    inside.props = (...a) => { if (this.host?.props.move === 'stand') return; if (a[6]) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } props(...a); gl.disable(gl.BLEND); }; this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 5, changeMs: 0 }); this.player.setSpeed(PACE); this.player.pause();
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' });
    new ResizeObserver(() => this.wake()).observe(this.canvas); document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    const nearest = (x: number, y: number, z: number) => { let best = 0, near = Infinity; for (let v = 0; v < figure.count; v += 1) { const d = (figure.base[v * 3] - x) ** 2 + (figure.base[v * 3 + 1] - y) ** 2 + (figure.base[v * 3 + 2] - z) ** 2; if (d < near) { near = d; best = v; } } return best; };
    this.spots = Object.fromEntries(Object.entries(SPOT).map(([part, [joint, dx, dy, dz]]) => [part, [1, -1].map((side) => { const at = figure.joints.indexOf(joint), i = at >= 0 ? at : figure.joints.indexOf(joint + (side > 0 ? 'L' : 'R')), [x, y, z] = figure.bind[i]; return nearest(x + dx * side, y + dy, z + dz); })])) as Record<Part, number[]>;
  }
  attach(host: Host): void { this.host = host; const soft = host.props.fade ? FADE[host.props.fade] : ''; this.canvas.style.maskImage = soft; this.canvas.style.webkitMaskImage = soft; host.el.append(this.canvas); this.camera = null; this.at = null; this.show(host.props, !!host.props.greet && !host.props.calm); }
  detach(host: Host): void { if (this.host !== host) return; this.host = null; this.canvas.remove(); cancelAnimationFrame(this.raf); this.raf = 0; }
  show(p: PersonProps, play: boolean): void {
    const file = fileOf(p.move), same = this.player.frame.track?.id === (file as { id: string }).id; this.player.load(file);
    if (play) { if (!same) this.player.seek(0); this.player.frame.rep = 0; this.player.play(); } else if (!same || !this.player.playing) { this.player.pause(); this.player.seek(p.rest ?? 0); }
    this.wake();
  }
  /** Where a point of the skin is in the room, in the last pose drawn. */
  private world(v: number): [number, number, number] { const out = [0, 0, 0]; (this.renderer as unknown as Inside).posed(v, out); return out as [number, number, number]; }
  private wake(): void { if (!this.raf && this.host) { this.player.suspend(); this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || document.hidden || !this.renderer.ready) return;
    const p = h.props, f = this.player.frame, dt = this.last ? Math.min(80, now - this.last) : 16; this.last = now; this.player.advance(now);
    if (this.player.playing && f.rep >= REPS && f.t >= (p.rest ?? 0)) { this.player.pause(); this.player.seek(p.rest ?? 0); }
    const near = this.player.playing ? null : p.focus ?? null, [yaw, pitch, zoom] = p.view ?? VIEW[p.move], to = [yaw, pitch, zoom * (near ? NEAR[near][0] : 1)], c = (this.camera ??= [...to]); let gliding = false;
    for (let i = 0; i < 3; i += 1) { const d = to[i] - c[i]; if (p.calm || Math.abs(d) < 0.002) c[i] = to[i]; else { c[i] += d * (1 - Math.exp(-dt / 140)); gliding = true; } }
    const w = this.canvas.clientWidth, high = this.canvas.clientHeight;
    if (f.track && w > 1 && high > 1) {
      // The renderer takes on the new movement first, so the middle below is this movement's and not the last one's.
      this.renderer.follow(f); const { bounds: b } = this.renderer as unknown as { bounds: { y0: number; y1: number; z0: number; z1: number } };
      const middle: [number, number, number] = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], part = near ? this.world(this.spots[near][0]) : middle, goal = near ? [part[0] * 0.4, part[1] + NEAR[near][1], middle[2] + (part[2] - middle[2]) * 0.4] as const : part, a = (this.at ??= [...goal]);
      for (let i = 0; i < 3; i += 1) { const d = goal[i] - a[i]; if (p.calm || Math.abs(d) < 0.002) a[i] = goal[i]; else { a[i] += d * (1 - Math.exp(-dt / 170)); gliding = true; } }
      const view: Camera = { x: 0, y: 0, w, h: high, yaw: c[0], pitch: c[1], zoom: c[2], focus: a }; this.renderer.render(f, [view]);
      if (p.onPoints) p.onPoints(Object.fromEntries(Object.entries(this.spots).map(([part, both]) => { const [a, b] = both.map((v) => this.renderer.project(v, view)), at = b.facing > a.facing + 0.15 ? b : a; return [part, { x: at.x, y: at.y }]; })) as Points);
    }
    if (gliding || this.player.playing) this.raf ||= requestAnimationFrame(this.tick);
  };
}

let made: Promise<Studio> | null = null;
const studio = (): Promise<Studio> => {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FILE); if (!res.ok) throw new Error('The figure did not download');
    return new Studio(readFigure(header as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; });
  return made;
};

export function Person(props: PersonProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), room = useRef<Studio | null>(null), latest = useRef(props), asked = useRef(props.ask ?? 0), shown = useRef(props.move);
  latest.current = props; if (host.current) host.current.props = props;
  useEffect(() => {
    let gone = false;
    studio().then((s) => { if (gone || !box.current) return; room.current = s; host.current = { el: box.current as unknown as HTMLElement, props: latest.current }; s.attach(host.current); }).catch(() => { if (!gone) latest.current.onMissing?.(); });
    return () => { gone = true; if (host.current) room.current?.detach(host.current); host.current = null; };
  }, []);
  const { move, rest, ask = 0, view } = props;
  useEffect(() => { const p = latest.current, play = ask !== asked.current || (move !== shown.current && !!p.greet && !p.calm); asked.current = ask; shown.current = move; if (host.current) room.current?.show(p, play); }, [move, rest, ask, view, props.focus]);
  return <View ref={box} style={StyleSheet.absoluteFill} pointerEvents="none" />;
}
