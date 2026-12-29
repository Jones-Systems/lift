// The live person on web. It shows a movement twice when it opens, then stands still until someone asks again.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { readFigure, type Figure, type FigureHeader } from '../../../../variants/d/body/asset';
import { FormRenderer, type View as Camera } from '../../../../variants/d/body/renderer';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import type { MoveId } from '../model';
import { LOOK, plainCanvas, SHAPE, SHOW } from './look';
import type { PersonProps } from './types';
import { VIEW } from './views';

const FILE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
const REPS = 2, PACE = 0.6;
let file: Promise<Figure> | null = null;
const figure = () => (file ??= fetch(FILE).then(async (res) => { if (!res.ok) throw new Error('The figure did not download'); return readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()); }).catch((e) => { file = null; throw e; }));

class Scene {
  private readonly canvas = plainCanvas(); private readonly renderer: FormRenderer; private readonly player: MotionPlayer; private readonly size: ResizeObserver;
  private raf = 0; private move: MoveId | null = null; private readonly onPlaying: (playing: boolean) => void; private gone = false;
  constructor(box: HTMLElement, data: Figure, calm: boolean, onPlaying: (playing: boolean) => void) {
    const body = createBody(anatomy as unknown as AnatomyHeader); this.onPlaying = onPlaying;
    this.renderer = new FormRenderer(this.canvas, data, body, LOOK, SHAPE); this.renderer.show = SHOW; this.renderer.level.fill(-1); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1);
    (this.renderer as unknown as { matAt: () => void }).matAt = () => undefined;
    this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: Object.keys(VIEW).length, changeMs: calm ? 0 : 320 }); this.player.setSpeed(PACE); this.player.pause();
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' }); box.append(this.canvas);
    this.size = new ResizeObserver(() => this.wake()); this.size.observe(this.canvas);
    document.addEventListener('visibilitychange', this.seen);
  }
  private readonly seen = () => { if (document.hidden) this.player.suspend(); else this.wake(); };
  show(move: MoveId, play: boolean): void {
    if (move !== this.move) { this.move = move; this.player.load(EXERCISE_FILES[move]); }
    if (play) { this.player.frame.rep = 0; this.player.play(); this.onPlaying(true); }
    this.wake();
  }
  stop(): void { this.player.pause(); this.player.seek(0); this.onPlaying(false); this.wake(); }
  preload(moves: readonly MoveId[]): void { moves.forEach((m, i) => window.setTimeout(() => { if (!this.gone) this.player.preload(EXERCISE_FILES[m]); }, 700 + i * 250)); }
  private wake(): void { if (!this.raf && !this.gone) { this.player.suspend(); this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; if (this.gone || document.hidden || !this.renderer.ready) return;
    const more = this.player.advance(now), f = this.player.frame, w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (this.player.playing && f.rep >= REPS && this.player.chosen === f.track) this.stop();
    if (f.track && w > 1 && h > 1) {
      const [yaw, pitch, zoom] = VIEW[f.track.id as MoveId], view: Camera = { x: 0, y: 0, w, h, yaw, pitch, zoom };
      this.renderer.render(f, [view]); this.canvas.style.opacity = String(f.opacity);
    }
    if (more || this.player.playing || f.opacity < 1) this.raf ||= requestAnimationFrame(this.tick);
  };
  end(): void { this.gone = true; cancelAnimationFrame(this.raf); this.size.disconnect(); document.removeEventListener('visibilitychange', this.seen); this.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); this.canvas.remove(); }
}

export function Person({ move, ask, calm, onPlaying, onMissing }: PersonProps) {
  const box = useRef<View | null>(null), scene = useRef<Scene | null>(null), latest = useRef({ move, onPlaying, seen: ask.n });
  latest.current.move = move; latest.current.onPlaying = onPlaying;
  useEffect(() => {
    let gone = false;
    if (!document.createElement('canvas').getContext('webgl2')) { onMissing(); return undefined; }
    figure().then((data) => {
      if (gone || !box.current) return;
      scene.current = new Scene(box.current as unknown as HTMLElement, data, calm, (p) => latest.current.onPlaying(p));
      scene.current.show(latest.current.move, !calm); scene.current.preload(Object.keys(VIEW) as MoveId[]);
    }).catch(() => { if (!gone) onMissing(); });
    return () => { gone = true; scene.current?.end(); scene.current = null; };
    // One scene for as long as the page is up. The movement and the replay below reach it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const asked = ask.n !== latest.current.seen; latest.current.seen = ask.n;
    if (asked && !ask.play) scene.current?.stop(); else scene.current?.show(move, asked || !calm);
  }, [move, ask, calm]);
  return <View ref={box} style={StyleSheet.absoluteFill} pointerEvents="none" />;
}
