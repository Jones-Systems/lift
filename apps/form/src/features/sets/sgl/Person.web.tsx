// The 3D person on web. One hidden WebGL canvas draws every moment and copies it to the small canvas that asked for it, so a
// strip of still moments and one moving figure cost one body. A figure that stands still is drawn once.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { SHOWS } from '../../../variants/d/body/looks';
import { FormRenderer } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { parseExercise } from '../../shared/figure3d/exercise';
import type { PlayerFrame } from '../../shared/figure3d/player';
import { compileTrack, EXTRA, sampleTrack, STRIDE, type Track } from '../../shared/figure3d/track';
import { MOTIONS, VIEW, type MotionId } from './motions';
import type { PersonProps } from './personProps';
import { canvasCss, k, outfit, wear, type LookId } from './tokens';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
type Shot = { motion: MotionId; t: number; look: LookId; behind: string; zoom: number; turn: number; marks: boolean };

/** The floor under the figure takes light, so it starts a shade darker to end up as the surface behind it. */
const darker = (hex: string) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k.matShade).toString(16).padStart(2, '0')).join('')}`;

class Painter {
  private readonly tracks = new Map<MotionId, Track>(); private readonly size = { w: 2, h: 2 };
  private readonly body; private readonly renderer: FormRenderer; private readonly canvas = document.createElement('canvas'); private version = 0;
  private readonly row: Float32Array;
  constructor(bin: ArrayBuffer) {
    const { size } = this; Object.defineProperty(this.canvas, 'clientWidth', { get: () => size.w }); Object.defineProperty(this.canvas, 'clientHeight', { get: () => size.h });
    this.body = createBody(anatomy as unknown as AnatomyHeader); this.row = new Float32Array(this.body.names.length * STRIDE + EXTRA);
    this.renderer = new FormRenderer(this.canvas, readFigure(figureHeader as unknown as FigureHeader, bin), this.body, this.dress('standard', '#ffffff'), FRIENDLY);
    this.renderer.show = SHOWS[3];
  }
  private dress(look: LookId, behind: string) { return { sky: [behind, behind], disc: behind, mat: darker(behind), matEdge: darker(behind), ...wear, ...outfit[look] } as const; }
  track(id: MotionId): Track {
    const had = this.tracks.get(id); if (had) return had;
    const parsed = parseExercise(MOTIONS[id]); if (!parsed.ok) throw new Error(`${id}: ${parsed.errors.join('; ')}`);
    const made = compileTrack(this.body, parsed.exercise); this.tracks.set(id, made); return made;
  }
  draw(to: HTMLCanvasElement, shot: Shot): void {
    const w = to.clientWidth, h = to.clientHeight; if (w < 2 || h < 2 || !this.renderer.ready) return;
    const scale = Math.min(2, window.devicePixelRatio || 1), track = this.track(shot.motion), [yaw, pitch, zoom] = VIEW[shot.motion];
    this.size.w = w; this.size.h = h; this.renderer.scale = scale; this.renderer.look = this.dress(shot.look, shot.behind); this.renderer.level.fill(shot.marks ? 1 : -1);
    sampleTrack(track, shot.t, this.row); this.version += 1;
    const frame: PlayerFrame = { version: this.version, row: this.row, t: shot.t, rep: 0, phase: 'start', depth: 0, track, opacity: 1 };
    this.renderer.render(frame, [{ x: 0, y: 0, w, h, yaw: yaw + shot.turn, pitch, zoom: zoom * shot.zoom }]);
    if (to.width !== this.canvas.width || to.height !== this.canvas.height) { to.width = this.canvas.width; to.height = this.canvas.height; }
    to.getContext('2d')?.drawImage(this.canvas, 0, 0);
  }
}
let made: Promise<Painter> | null = null;
function painter(): Promise<Painter> {
  made ??= fetch(FIGURE).then((r) => { if (!r.ok) throw new Error('The figure did not download'); return r.arrayBuffer(); }).then((bin) => new Painter(bin));
  made.catch(() => { made = null; });
  return made;
}

/** Seconds are stretched a little: an easy pace to follow. */
const EASY = 0.75;
export function Person({ motion, at, plays = 0, playKey = 0, high, wide = '100%', look, behind, label, zoom = 1, turn = 0, marks = false, onDone }: PersonProps) {
  const box = useRef<View | null>(null), canvas = useRef<HTMLCanvasElement | null>(null), shown = useRef<number>(at), done = useRef(onDone); done.current = onDone;
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = box.current as unknown as HTMLElement | null; if (!el) return undefined;
    const c = document.createElement('canvas'); Object.assign(c.style, canvasCss); el.append(c); canvas.current = c; setReady(true);
    return () => { c.remove(); canvas.current = null; };
  }, []);
  useEffect(() => {
    const c = canvas.current; if (!ready || !c) return undefined;
    let live = true, raf = 0; const shot = (t: number) => { shown.current = t; return { motion, t, look, behind, zoom, turn, marks }; };
    painter().then((p) => {
      if (!live) return;
      if (!plays) {
        // A new moment of the same movement is reached by moving there, once.
        const from = shown.current, calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || Math.abs(from - at) < 0.01; let start = 0;
        const step = (now: number) => { start ||= now; const x = calm ? 1 : Math.min(1, (now - start) / 700), e = 1 - (1 - x) ** 3; p.draw(c, shot(from + (at - from) * e)); if (x < 1 && live) raf = requestAnimationFrame(step); };
        raf = requestAnimationFrame(step); return;
      }
      const seconds = p.track(motion).seconds / EASY; let start = 0;
      const step = (now: number) => {
        start ||= now; const t = (now - start) / 1000 / seconds;
        if (t >= plays) { p.draw(c, shot(at)); done.current?.(); return; }
        p.draw(c, shot(t % 1)); if (live) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }).catch(() => undefined);
    const again = new ResizeObserver(() => { painter().then((p) => { if (live && !plays) p.draw(c, shot(shown.current)); }).catch(() => undefined); }); again.observe(c);
    return () => { live = false; cancelAnimationFrame(raf); again.disconnect(); };
  }, [ready, motion, at, plays, playKey, look, behind, zoom, turn, marks]);
  return <View ref={box} accessible accessibilityRole="image" accessibilityLabel={label} style={{ height: high, width: wide }} />;
}
