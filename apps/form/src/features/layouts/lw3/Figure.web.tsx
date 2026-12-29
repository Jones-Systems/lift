// The app's 3D body in calm, muted clothes. It uses the shared engine and renderer as they are, with its own colours. It
// moves for two reps, then stops where the movement explains itself. One canvas serves the page and stops when unseen.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type Figure as Mesh, type FigureHeader } from '../../../variants/d/body/asset';
import type { Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Camera } from '../../../variants/d/body/renderer';
import { moveInfo, type MoveId } from '../../../variants/d/moves';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import type { FigureProps } from './figureProps';
import { figureColors } from './look';
import { Still } from './Still';

const MESH = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const SPEED = 0.6, REPS = 2, SMALL_MOVE = 6;
const lookOn = (tone: string): Look => ({ ...figureColors, sky: [tone, tone], disc: tone, mat: tone, matEdge: tone });
type Host = { el: HTMLElement; props: FigureProps; yaw: number; live: () => void };

class Studio {
  readonly player: MotionPlayer; readonly renderer: FormRenderer; readonly canvas = document.createElement('canvas');
  private host: Host | null = null; private raf = 0; private dirty = true; private rep = 0; private ending = false; private drawn: unknown = null;
  constructor(mesh: Mesh) {
    const body = createBody(anatomy as unknown as AnatomyHeader);
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab' });
    // Natural head size, a resting mouth, and a soft shadow on the page itself instead of a mat.
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false }); if (!gl) throw new Error('This browser cannot draw 3D');
    const source = gl.shaderSource.bind(gl); gl.shaderSource = (shader, text) => source(shader, text.replaceAll('*1.120', '*1.000').replace('mix(uBlush,uFace,.45)', 'mix(uSkin,uFace,.3)').replace('9.*p.x*p.x', '2.*p.x*p.x')
      .replace('*step(0.,past)*.5*uShade', '*0.').replace('smoothstep(1.1,2.6,r)', 'smoothstep(.45,1.15,r)'));
    this.renderer = new FormRenderer(this.canvas, mesh, body, lookOn('#ffffff'), { definition: 0.62, mass: 0 });
    this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); this.renderer.show = { id: 'calm', name: 'Calm', solid: 1 }; this.renderer.level.fill(-1); this.renderer.disc = [0, 0, 0]; (this.renderer as unknown as { matAt: () => void }).matAt = () => undefined; this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 12 });
    new ResizeObserver(() => this.wake()).observe(this.canvas); document.addEventListener('visibilitychange', () => { if (document.hidden) this.player.suspend(); else this.wake(); });
    this.gestures();
  }
  attach(h: Host): void { this.host = h; h.el.append(this.canvas); this.apply(h, true); }
  detach(h: Host): void { if (this.host === h) { this.host = null; this.canvas.remove(); } }
  update(h: Host, fresh: boolean): void { if (h === this.host) this.apply(h, fresh); }
  private apply(h: Host, fresh: boolean): void {
    const { move, playing } = h.props; this.player.load(EXERCISE_FILES[move]); this.player.setSpeed(SPEED);
    if (fresh || playing) this.ending = false;
    if (playing) { this.rep = this.player.frame.rep; this.player.play(); } else if (!this.ending) { this.player.pause(); this.player.seek(moveInfo(move).stills[1]); }
    this.wake();
  }
  private wake(): void { this.dirty = true; if (!this.raf && this.host) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; const h = this.host; if (!h || document.hidden || !this.renderer.ready) return;
    const f = this.player.frame, more = this.player.advance(now);
    // A seek can bring the next movement on by itself, so the last one drawn is remembered here.
    if (f.track !== this.drawn) { this.drawn = f.track; h.yaw = moveInfo(h.props.move).view[0]; this.rep = f.rep; }
    if (h.props.playing && f.rep - this.rep >= REPS - 1 && f.t >= moveInfo(h.props.move).stills[1] && !this.ending) { this.ending = true; this.player.pause(); h.props.onDone?.(); }
    if (more || this.dirty) { this.dirty = false; this.paint(h); h.live(); }
    if (more || this.dirty || this.player.playing || f.opacity < 1) this.raf = requestAnimationFrame(this.tick); else this.player.suspend();
  };
  private paint(h: Host): void {
    const w = this.canvas.clientWidth, height = this.canvas.clientHeight, f = this.player.frame; if (w < 2 || height < 2 || !f.track) return;
    const [, pitch, zoom] = moveInfo(f.track.id as MoveId).view, view: Camera = { x: 0, y: 0, w, h: height, yaw: h.yaw, pitch, zoom: zoom * (h.props.zoom ?? 1) };
    this.renderer.look = lookOn(h.props.tone); this.renderer.follow(f); this.renderer.render(f, [view]);
  }
  /** A finger turns the body; a tap plays it again. */
  private gestures(): void {
    let from: number | null = null, moved = 0; const el = this.canvas;
    el.addEventListener('pointerdown', (e) => { from = e.clientX; moved = 0; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (from === null || !this.host) return; const d = e.clientX - from; from = e.clientX; moved += Math.abs(d); this.host.yaw -= d * 0.011; this.wake(); });
    el.addEventListener('pointerup', () => { if (from !== null && moved < SMALL_MOVE) this.host?.props.onTap?.(); from = null; }); el.addEventListener('pointercancel', () => { from = null; });
  }
}
let made: Promise<Studio> | null = null;
function studio(): Promise<Studio> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(MESH); if (!res.ok) throw new Error('The figure did not download');
    const s = new Studio(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer())); (window as unknown as { lw3Studio?: Studio }).lw3Studio = s; return s;
  })();
  made.catch(() => { made = null; }); return made;
}

export function Figure(props: FigureProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<Studio | null>(null), [live, setLive] = useState(false), latest = useRef(props); latest.current = props;
  useEffect(() => {
    let gone = false; const off = new URLSearchParams(window.location.search).get('3d') === '0'; if (off) return undefined;
    studio().then((s) => { if (gone || !box.current) return; engine.current = s; host.current = { el: box.current as unknown as HTMLElement, props: latest.current, yaw: moveInfo(latest.current.move).view[0], live: () => { if (!gone) setLive(true); } }; s.attach(host.current); }).catch(() => undefined);
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
  }, []);
  const { move, tone, playing, zoom } = props, was = useRef(move);
  useEffect(() => { if (host.current) { host.current.props = latest.current; engine.current?.update(host.current, was.current !== move); } was.current = move; }, [move, tone, playing, zoom]);
  useEffect(() => { if (host.current) host.current.props = latest.current; });
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={props.label} style={[StyleSheet.absoluteFill, { backgroundColor: tone, overflow: 'hidden' }]}>
      {live ? null : <Still move={move} moment="far" tone={tone} label="" fill />}
      <View ref={box} style={StyleSheet.absoluteFill} />
    </View>
  );
}
