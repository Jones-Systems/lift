// The live 3D person on web: the app's own body, drawn by the app's own renderer, in calm clothes on a plain floor. There is
// one canvas. It moves to whichever figure mounted last, and its clock stops while nothing on it changes.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import anatomy from '../../../../../assets/figure/anatomy.json';
import header from '../../../../../assets/figure/figure.json';
import { readFigure, type Figure as Mesh, type FigureHeader } from '../../../../variants/d/body/asset';
import type { Look } from '../../../../variants/d/body/looks';
import { FormRenderer, type View as Camera } from '../../../../variants/d/body/renderer';
import { levelsOf, readAt, TIMINGS, type Levels } from '../../../../variants/d/body/timing';
import { moveInfo } from '../../../../variants/d/moves';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import { MotionPlayer } from '../../../shared/figure3d/player';
import { figureCloth } from '../look';
import type { Group, MoveId } from '../data';
import type { FigureProps } from './props';
import { stillArt } from './stills';

const FILE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
/** An easy pace to follow. */
const PACE = 0.6, TURN = 0.008;
const MUSCLES: Record<Group, readonly string[]> = { Chest: ['pecs'], Back: ['lats', 'trapMid', 'rhomboids'], Shoulders: ['deltFront', 'deltSide', 'deltRear'], Quads: ['quads'], Glutes: ['gluteMax'], Hamstrings: ['hams'], Calves: ['calves'] };
const groupOf = new Map(Object.entries(MUSCLES).flatMap(([g, list]) => list.map((m) => [m, g as Group] as const)));
type File = { load: { kind: string; share: number }; muscles: { primary: string[]; secondary: string[]; stabilizer: string[] } };
const calf = EXERCISE_FILES['calf-raise'] as unknown as File;
/** Standing at ease with every mapped muscle marked. */
const STANDING = { ...calf, id: 'standing', load: { kind: 'none', share: 0 }, muscles: { primary: [...groupOf.keys()], secondary: [], stabilizer: [] } };
const fileFor = (p: FigureProps): unknown => (p.load ? STANDING : p.bare ? { ...(EXERCISE_FILES[p.move] as object), load: { kind: 'none', share: 0 } } : EXERCISE_FILES[p.move]);
const lookFor = (ground: string, cloth?: FigureProps['cloth']): Look => ({ ...figureCloth, ...(cloth as object), sky: [ground, ground], disc: ground, mat: ground, matEdge: ground });

type Host = { el: HTMLElement; props: FigureProps; calm: boolean; yaw: number; ready: () => void };
class Rig {
  readonly canvas = document.createElement('canvas'); private readonly renderer: FormRenderer; private readonly player: MotionPlayer; private readonly mesh: Mesh;
  private hosts: Host[] = []; private raf = 0; private timed: unknown = null; private levels: Levels | null = null; private drag: number | null = null; private changed = true;
  constructor(mesh: Mesh) {
    const body = createBody(anatomy as unknown as AnatomyHeader); this.mesh = mesh;
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' });
    this.renderer = new FormRenderer(this.canvas, mesh, body, lookFor('#ffffff'), { definition: 0.62, mass: 0 }); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.disc = [0.5, 0.5, 0]; this.renderer.scene = 0;
    this.renderer.show = { id: 'plain', name: 'Plain', solid: 0.3 }; this.renderer.onRestored = () => { this.timed = null; this.wake(); };
    this.player = new MotionPlayer(body, { cache: 12, changeMs: 320 }); new ResizeObserver(() => this.wake()).observe(this.canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    const el = this.canvas; el.addEventListener('pointerdown', (e) => { this.drag = e.clientX; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { const h = this.host; if (this.drag === null || !h) return; h.yaw -= (e.clientX - this.drag) * TURN; this.drag = e.clientX; this.wake(); });
    for (const end of ['pointerup', 'pointercancel']) el.addEventListener(end, () => { this.drag = null; });
  }
  private get host(): Host | undefined { return this.hosts[this.hosts.length - 1]; }
  attach(h: Host): void { this.hosts.push(h); this.show(); }
  detach(h: Host): void { this.hosts = this.hosts.filter((x) => x !== h); this.show(); }
  private show(): void { const h = this.host; if (!h) { this.canvas.remove(); return; } if (this.canvas.parentElement !== h.el) h.el.append(this.canvas); this.apply(h); }
  apply(h: Host): void {
    if (h !== this.host) return; const p = h.props; this.player.load(fileFor(p)); this.player.setSpeed(PACE);
    if (p.play && !p.load) this.player.play(); else { this.player.pause(); this.player.seek(p.load ? 0 : p.at ?? moveInfo(p.move).stills[1]); }
    this.renderer.look = lookFor(p.ground, p.cloth); this.timed = null; this.wake();
  }
  private wake(): void { this.changed = true; if (!this.raf && this.host) { this.player.suspend(); this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || document.hidden || !this.renderer.ready) return;
    const more = this.player.advance(now); if (more || this.changed) { this.changed = false; this.paint(h); h.ready(); }
    if (this.player.playing || this.player.frame.opacity < 1 || more) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };
  private paint(h: Host): void {
    const { renderer: r, player } = this, f = player.frame, p = h.props, w = this.canvas.clientWidth, H = this.canvas.clientHeight; if (!f.track || w < 2 || H < 2) return;
    r.follow(f); const e = f.track.exercise;
    if (this.timed !== f.track) { this.timed = f.track; const t = TIMINGS[e.id]; this.levels = !p.load && t ? levelsOf(e, t) : null; }
    this.mesh.labels.forEach((l, i) => {
      if (p.load) { const g = groupOf.get(l.group) ?? groupOf.get(l.over ?? ''); r.level[i] = g && p.load[g] !== undefined ? 0.4 + 0.6 * Math.min(1, p.load[g]!) : -1; return; }
      const side = TIMINGS[e.id]?.side, own = this.levels?.muscles.indexOf(l.group) ?? -1, row = own < 0 && l.over ? this.levels?.muscles.indexOf(l.over) ?? -1 : own;
      r.level[i] = row < 0 || (side && l.side !== side) ? -1 : p.play ? readAt(this.levels!.level[row], f.t) : 0.8;
    });
    const [, pitch, zoom] = moveInfo(p.move).view, view: Camera = { x: 0, y: 0, w, h: H, yaw: h.yaw, pitch: p.pitch ?? (p.load ? 0.05 : pitch), zoom: p.zoom ?? zoom }; r.render(f, [view]);
  }
  /** One picture of a movement, for the saved stills. Development only. */
  still(move: MoveId, at: number, ground: string, size = 420): string {
    const h: Host = { el: document.body, props: { move, at, ground, label: '', bare: move === 'push-up' || move === 'pull-up' || move === 'reverse-lunge' }, calm: true, yaw: moveInfo(move).view[0], ready: () => {} };
    Object.assign(this.canvas.style, { width: `${size}px`, height: `${size}px`, inset: 'auto' }); this.hosts = [h]; document.body.append(this.canvas); cancelAnimationFrame(this.raf); this.raf = 0;
    this.player.load(fileFor(h.props)); this.player.pause(); this.player.seek(at); this.renderer.look = lookFor(ground); this.timed = null; this.paint(h); return this.canvas.toDataURL('image/png');
  }
}
let made: Promise<Rig> | null = null;
export function rig(): Promise<Rig> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('No WebGL here');
    const res = await fetch(FILE); if (!res.ok) throw new Error('The figure did not download');
    const it = new Rig(readFigure(header as unknown as FigureHeader, await res.arrayBuffer())); (window as unknown as { lt1Rig?: Rig }).lt1Rig = it; return it;
  })();
  made.catch(() => { made = null; });
  return made;
}

export function Figure(props: FigureProps) {
  const { move, play, at, load, bare, ground, label, testID } = props;
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), owner = useRef<Rig | null>(null), latest = useRef(props), [live, setLive] = useState(false); latest.current = props;
  useEffect(() => {
    let gone = false;
    rig().then((r) => {
      if (gone || !box.current) return; owner.current = r; const p = latest.current;
      host.current = { el: box.current as unknown as HTMLElement, props: p, calm: false, yaw: p.yaw ?? moveInfo(p.move).view[0], ready: () => { if (!gone) setLive(true); } }; r.attach(host.current);
    }).catch(() => {});
    return () => { gone = true; if (host.current) owner.current?.detach(host.current); host.current = null; };
  }, []);
  const key = JSON.stringify([move, play, at, load, bare, ground, props.yaw, props.zoom, props.cloth]), was = useRef(move);
  useEffect(() => { const h = host.current; if (!h) return; h.props = latest.current; if (was.current !== move || latest.current.load) h.yaw = latest.current.yaw ?? moveInfo(move).view[0]; was.current = move; owner.current?.apply(h); }, [key, move]);
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: ground }]}>
      {live ? null : <Image source={stillArt[load ? 'calf-raise' : move][load || !play ? 0 : 1]} resizeMode="contain" style={s.art} accessible={false} />}
      <View ref={box} style={StyleSheet.absoluteFill} />
    </View>
  );
}
const s = StyleSheet.create({ art: { width: '100%', height: '100%' } });
