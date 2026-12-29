// The 3D person in calm clothes on the colour of the page. It uses the same body, movements and renderer as Open Mat 3D and
// brings its own clothes and light. One canvas serves the whole page and stops drawing when nothing moves.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { SHOWS, type Look } from '../../../variants/d/body/looks';
import { FormRenderer } from '../../../variants/d/body/renderer';
import { moveInfo } from '../../../variants/d/moves';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import type { FigureProps } from './figureProps';

const FILE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const REPS = 2, SPEED = 0.55;
const shade = (hex: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;
/** Muted sage, slate and stone. Muscles stay unmarked, so the ramps are never seen. */
const calmLook = (ground: string): Look => ({
  sky: [ground, ground], disc: ground, mat: shade(ground, 0.93), matEdge: shade(ground, 0.86),
  main: ['#8b9a92', '#8b9a92', '#8b9a92'], help: ['#8b9a92', '#8b9a92', '#8b9a92'], halo: [ground, ground],
  skin: '#c79a80', blush: '#bd8a72', hair: '#5d5550', face: '#2f2a28', top: '#7f9189', trim: '#8c9d95', shorts: '#40514d', sock: '#d9d6cd', shoe: '#5b605c', sole: '#cfcdc5',
  shadeTint: '#8d7a74', shadow: '#33433f', shade: 0.2, steel: '#b6bcb8', plate: '#4a5753', plateInner: '#68756f', bench: '#7c8883',
});
const file = (move: FigureProps['move'], bodyweight?: boolean) => { const e = EXERCISE_FILES[move] as Record<string, unknown>; return bodyweight ? { ...e, load: { kind: 'none', share: 0 } } : e; };

type Host = { el: HTMLElement; props: FigureProps; turned: number; onLive: () => void };
class Engine {
  private canvas = document.createElement('canvas'); private renderer: FormRenderer; private player: MotionPlayer; private hosts: Host[] = []; private raf = 0; private reps = 0; private shown = ''; private from: number | null = null;
  constructor(data: ArrayBuffer) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    this.renderer = new FormRenderer(this.canvas, readFigure(figureHeader as unknown as FigureHeader, data), body, calmLook('#fcfbf7'), { definition: 0.35, mass: -0.08 });
    this.renderer.show = SHOWS[SHOWS.length - 1]; this.renderer.scale = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)); this.renderer.level.fill(-1); this.renderer.scene = 0; this.renderer.disc = [0.5, 0.5, 0];
    this.player = new MotionPlayer(body, { cache: 12 });
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' });
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
    let x: number | null = null;
    this.canvas.addEventListener('pointerdown', (e) => { x = e.clientX; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => { const h = this.hosts.at(-1); if (x === null || !h) return; h.turned -= (e.clientX - x) * 0.011; x = e.clientX; this.wake(); });
    for (const end of ['pointerup', 'pointercancel']) this.canvas.addEventListener(end, () => { x = null; });
  }
  attach(h: Host) { this.hosts.push(h); this.shown = ''; this.settle(); }
  detach(h: Host) { this.hosts = this.hosts.filter((o) => o !== h); this.canvas.remove(); this.shown = ''; this.settle(); }
  update(h: Host, props: FigureProps) { h.props = props; if (h === this.hosts.at(-1)) this.settle(); }
  again() { this.reps = REPS; this.player.seek(0); this.player.play(); this.wake(); }
  private settle() {
    const h = this.hosts.at(-1); if (!h) return; if (this.canvas.parentElement !== h.el) h.el.append(this.canvas);
    const { move, bodyweight, mode = 'show', calm, ground } = h.props, key = `${move}${bodyweight}${mode}${calm}`; this.renderer.look = calmLook(ground);
    if (key !== this.shown) {
      this.shown = key; this.player.load(file(move, bodyweight)); this.player.setSpeed(SPEED);
      if (calm || mode === 'still') { this.player.pause(); this.player.seek(moveInfo(move).stills[1]); } else { this.reps = REPS; this.player.seek(0); this.player.play(); }
    }
    this.wake();
  }
  private wake() { this.from = null; if (!this.raf) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number) => {
    this.raf = 0; const h = this.hosts.at(-1), f = this.player.frame; if (!h || document.hidden || !this.renderer.ready) return;
    const before = f.t; if (this.from === null) this.player.suspend(); this.from = now; this.player.advance(now);
    if (this.player.playing && f.t < before && (this.reps -= 1) <= 0) { this.player.pause(); this.player.seek(0); }
    const w = this.canvas.clientWidth, H = this.canvas.clientHeight; if (!f.track || w < 2 || H < 2) return;
    const [yaw, pitch, zoom] = moveInfo(f.track.id as FigureProps['move']).view, p = h.props;
    this.renderer.follow(f); this.renderer.render(f, [{ x: 0, y: 0, w, h: H, yaw: yaw + (p.turn ?? 0) + h.turned, pitch, zoom: zoom * 0.93 * (p.zoom ?? 1), rise: p.rise ?? 0.035, shift: p.shift ?? 0 }]);
    h.onLive(); if (this.player.playing || f.opacity < 1) this.raf = requestAnimationFrame(this.tick);
  };
}
let made: Promise<Engine> | null = null;
const engine = () => {
  made ??= (async () => { if (!document.createElement('canvas').getContext('webgl2')) throw new Error('No 3D here'); const res = await fetch(FILE); if (!res.ok) throw new Error('The figure did not download'); return new Engine(await res.arrayBuffer()); })();
  made.catch(() => { made = null; }); return made;
};

/** Drag to turn the figure; tap to see the movement once more. */
export function Figure(props: FigureProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), body = useRef<Engine | null>(null), latest = useRef(props), [live, setLive] = useState(false); latest.current = props;
  useEffect(() => {
    let gone = false;
    engine().then((e) => { if (gone || !box.current) return; body.current = e; host.current = { el: box.current as unknown as HTMLElement, props: latest.current, turned: 0, onLive: () => { if (!gone) setLive(true); } }; e.attach(host.current); }).catch(() => undefined);
    return () => { gone = true; if (host.current) body.current?.detach(host.current); host.current = null; };
  }, []);
  useEffect(() => { if (host.current) body.current?.update(host.current, latest.current); }, [props.move, props.ground, props.mode, props.calm, props.bodyweight, props.zoom, props.shift, props.rise, props.turn]);
  const { style, ground, label, again = true, calm } = props;
  return (
    <View style={[style, { backgroundColor: ground, overflow: 'hidden' }]}>
      <View ref={box} accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { opacity: live ? 1 : 0, transitionProperty: 'opacity', transitionDuration: calm ? '0ms' : '500ms' } as object]} />
      {live && again ? <Pressable testID="lt2-again" accessibilityRole="button" accessibilityLabel="Show the movement" onPress={() => body.current?.again()} style={{ position: 'absolute', right: 4, bottom: 4, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><View style={{ marginLeft: 4, borderTopWidth: 8, borderBottomWidth: 8, borderLeftWidth: 13, borderColor: 'transparent', borderLeftColor: '#506d65' }} /></Pressable> : null}
    </View>
  );
}
