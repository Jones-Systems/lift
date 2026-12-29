// The one moving person, on a plain deep tone. It borrows the app's body, movements and renderer; only clothes, light and
// colour are this flow's. One canvas is kept and moved to the screen that shows it, and it stops when nobody can see it.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { HEAD_SCALE, SHOWS, type Look } from '../../../variants/d/body/looks';
import { FormRenderer } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { deepArt } from './art';
import { MOVES, type MoveId } from './data';
import type { PersonProps } from './personProps';
import { figure, person, room } from './tokens';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const PACE = 0.6, TURN = 0.011;
const query = (name: string) => { try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };
const PLAIN = SHOWS.find((show) => show.flat)!;

class Body {
  readonly canvas = document.createElement('canvas');
  private readonly player: MotionPlayer; private readonly draw: FormRenderer;
  private host: HTMLElement | null = null; private raf = 0; private yaw = 0; private grip: number | null = null; private move: MoveId = 'back-squat'; private track: unknown = null;
  constructor(figureData: ReturnType<typeof readFigure>) {
    const body = createBody(anatomy as unknown as AnatomyHeader), tone = query('stills') === 'quiet' ? room.quiet : room.deep;
    Object.assign(this.canvas.style, figure.canvasCss);
    // The renderer draws a slightly enlarged, friendlier head and an exercise mat with a soft edge. This flow keeps the head
    // the body was measured with, and lets the floor be one tone.
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (gl) { const source = gl.shaderSource.bind(gl); gl.shaderSource = (shader, text) => source(shader, text.replaceAll(`*${HEAD_SCALE.toFixed(3)}`, '*1.000').replace('*step(0.,past)*.5*uShade', '*0.*uShade')); }
    this.draw = new FormRenderer(this.canvas, figureData, body, { ...person, ...tone } as Look, FRIENDLY);
    this.draw.scale = Math.min(2, window.devicePixelRatio || 1); this.draw.show = PLAIN; this.draw.level.fill(-1); this.draw.disc = [0, 0, 0];
    this.draw.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 4 }); this.player.setSpeed(PACE);
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    this.canvas.addEventListener('pointerdown', (e) => { this.grip = e.clientX; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => { if (this.grip === null) return; this.yaw -= (e.clientX - this.grip) * TURN; this.grip = e.clientX; this.wake(); });
    for (const end of ['pointerup', 'pointercancel']) this.canvas.addEventListener(end, () => { this.grip = null; });
  }
  show(host: HTMLElement, move: MoveId, playing: boolean): void {
    if (host !== this.host) { this.host = host; host.append(this.canvas); this.yaw = 0; }
    if (move !== this.move || !this.track) { this.move = move; this.yaw = 0; this.player.load(EXERCISE_FILES[move]); }
    if (playing) this.player.play(); else { this.player.pause(); this.player.seek(MOVES[move].still); }
    this.wake();
  }
  hide(host: HTMLElement): void { if (host === this.host) { this.canvas.remove(); this.host = null; this.player.suspend(); } }
  private wake(): void { if (!this.raf && this.host) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; if (!this.host || document.hidden || !this.draw.ready) return;
    const more = this.player.advance(now), f = this.player.frame, w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (f.track && w > 1 && h > 1) {
      this.track = f.track; this.draw.follow(f);
      const [yaw, pitch, zoom] = MOVES[(f.track as { id: MoveId }).id].view;
      this.draw.render(f, [{ x: 0, y: 0, w, h, yaw: yaw + this.yaw, pitch, zoom }]);
    }
    if (more || this.player.playing || f.opacity < 1 || !f.track) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };
}
let made: Promise<Body> | null = null;
function body(): Promise<Body> {
  made ??= (async () => {
    if (query('3d') === '0' || !document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FIGURE); if (!res.ok) throw new Error('The figure did not download');
    return new Body(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; });
  return made;
}

export function Person({ move, playing, label, onLive }: PersonProps) {
  const box = useRef<View | null>(null), [live, setLive] = useState(false), latest = useRef({ move, playing }), tell = useRef(onLive);
  latest.current = { move, playing }; tell.current = onLive;
  useEffect(() => {
    const el = box.current as unknown as HTMLElement; let gone = false;
    body().then((b) => { if (gone) return; b.show(el, latest.current.move, latest.current.playing); setLive(true); tell.current?.(true); }).catch(() => { if (!gone) tell.current?.(false); });
    return () => { gone = true; void made?.then((b) => b.hide(el)).catch(() => undefined); };
  }, []);
  useEffect(() => { if (live) void body().then((b) => b.show(box.current as unknown as HTMLElement, move, playing)); }, [live, move, playing]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={StyleSheet.absoluteFill}>
      {live ? null : <Image source={deepArt[move]} resizeMode="contain" style={StyleSheet.absoluteFill} accessible={false} />}
      <View ref={box} style={StyleSheet.absoluteFill} />
    </View>
  );
}
