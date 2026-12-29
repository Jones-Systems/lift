// The 3D person, filling the screen behind the words. It uses the shared movements and the same renderer as Open Mat 3D, dressed
// plainly, without scenery or muscle colours. It loads while the nudge is on screen, so a tap on the nudge finds it ready.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { type Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Shot } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { moveInfo, type MoveId } from '../../../variants/d/moves';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import type { PersonProps } from './Person';
import { canvasCss, person, place, s, show, tones, views } from './tokens';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const lookOf = (tone: number): Look => { const t = tones[tone % tones.length]; return { ...person, sky: [t.top, t.foot], disc: t.top, mat: t.mat, matEdge: t.edge } as unknown as Look; };
/** The movement as filed, with or without dumbbells in the hands. */
function fileOf(move: string, loaded: boolean): unknown {
  const file = EXERCISE_FILES[move] as { load: { kind: string; share: number } };
  return loaded || file.load.kind === 'none' ? file : { ...file, load: { kind: 'none', share: 0 } };
}
const mix = (a: string, b: string, k: number) => `#${[1, 3, 5].map((i) => { const x = parseInt(a.slice(i, i + 2), 16), y = parseInt(b.slice(i, i + 2), 16); return Math.round(x + (y - x) * k).toString(16).padStart(2, '0'); }).join('')}`;
const between = (a: Look, b: Look, k: number): Look => ({ ...b, sky: [mix(a.sky[0], b.sky[0], k), mix(a.sky[1], b.sky[1], k)], disc: mix(a.disc, b.disc, k), mat: mix(a.mat, b.mat, k), matEdge: mix(a.matEdge, b.matEdge, k) });

/** Lines of the shared body shader and what this flow puts in their place. A line that is no longer there is simply left alone. */
const MENDS: readonly (readonly [string, string])[] = [
  // No stray thread across the upper arms where the top ends.
  ['dTop=trunk?tankAt(p):1., top=into(dTop)', 'dTop=tankAt(p), top=into(dTop)*(trunk?1.:0.)'],
  // Short hair at the temples instead of a shaved line, clear of the ears.
  ['1.5+.126*smoothstep(-.045,.07,p.z)', '1.5+.126*(smoothstep(-.045,.07,p.z)-.34*smoothstep(.028,.046,p.z)*(1.-smoothstep(.056,.09,p.z)))'],
  // The rounded toe of the shoe has small folds; it is lit as one even cap.
  ['vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor)', 'vec3 p=vRest, V=normalize(uEye-vPos); float cap=smoothstep(.07,.12,p.z)*(1.-smoothstep(.06,.085,p.y)); vec3 N=normalize(mix(normalize(vNor),vec3(0.,1.,0.),cap*.9))'],
  ['sh=mix(1.,shade(),smoothstep(0.,.3,dot(N,uL)));', 'sh=mix(mix(1.,shade(),smoothstep(0.,.3,dot(N,uL))),1.,cap);'],
  ['ao=smoothstep(-.25,.75,vAo)', 'ao=max(cap,smoothstep(-.25,.75,vAo))'],
];
/** Small repairs to the shared picture for this flow only. The mat is also drawn beneath everything, so it never cuts into the shoes. */
function mend(renderer: FormRenderer, gl: WebGL2RenderingContext): void {
  const inner = renderer as unknown as { program: (name: string, vertex: string, fragment: string) => unknown; matAt: (...a: unknown[]) => void }, make = inner.program.bind(renderer), mat = inner.matAt.bind(renderer);
  inner.program = (name, vertex, fragment) => make(name, vertex, name === 'body' ? MENDS.reduce((text, [from, to]) => text.replace(from, to), fragment) : fragment);
  inner.matAt = (...a) => { gl.depthMask(false); mat(...a); gl.depthMask(true); };
}

class Scene {
  props: PersonProps; private readonly player: MotionPlayer; private readonly renderer: FormRenderer; private raf = 0; private last = 0; private shown = 0; private dirty = true; private seen = 0;
  private look: Look; private camera: { yaw: number; pitch: number; zoom: number } | null = null; private track: unknown = null; private id = ''; private inset: [number, number]; private readonly watch: ResizeObserver;
  constructor(private readonly canvas: HTMLCanvasElement, data: ArrayBuffer, props: PersonProps) {
    const body = createBody(anatomy as unknown as AnatomyHeader), figure = readFigure(figureHeader as unknown as FigureHeader, data);
    this.props = props; this.look = lookOf(props.tone); this.inset = [props.top, props.bottom];
    this.renderer = new FormRenderer(canvas, figure, body, this.look, FRIENDLY); this.renderer.scale = Math.min(2, window.devicePixelRatio || 1); mend(this.renderer, canvas.getContext('webgl2')!); this.renderer.disc = show.gone; this.renderer.level.fill(-1);
    this.renderer.show = { ...this.renderer.show, glow: false, tags: false, flat: true }; this.renderer.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 8 }); this.player.setSpeed(show.speed);
    this.watch = new ResizeObserver(() => this.wake()); this.watch.observe(canvas); document.addEventListener('visibilitychange', this.wake); this.drag(); this.update(props, true);
  }
  end(): void { cancelAnimationFrame(this.raf); this.watch.disconnect(); document.removeEventListener('visibilitychange', this.wake); }
  update(props: PersonProps, first = false): void {
    const was = this.props; this.props = props; const fresh = first || was.move !== props.move || (props.visible && !was.visible) || (!props.hidden && was.hidden), started = props.playing && !was.playing;
    if (first || was.move !== props.move || was.loaded !== props.loaded) this.player.load(fileOf(props.move, props.loaded));
    if (fresh || started) { this.shown = 0; this.player.frame.rep = 0; }
    if (fresh && was.move === props.move) this.player.seek(0);
    if (props.playing) this.player.play(); else { this.player.pause(); if (props.calm && fresh) this.player.seek(moveInfo(props.move as MoveId).stills[1]); }
    this.wake();
  }
  private readonly wake = (): void => { this.dirty = true; if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } };
  private readonly tick = (now: number): void => {
    this.raf = 0; const { props, player } = this; if (!props.visible || document.hidden || !this.renderer.ready) { player.suspend(); return; }
    const dt = Math.min(100, this.last ? now - this.last : 16); this.last = now; let more = player.advance(now);
    if (player.frame.track !== this.track) { this.track = player.frame.track; const id = player.frame.track!.id as MoveId, [yaw, pitch, zoom] = views[id]; if (id !== this.id) { this.id = id; this.camera = { yaw, pitch, zoom }; } player.frame.rep = 0; if (props.calm && !props.playing) player.seek(moveInfo(id).stills[1]); more = true; }
    // After a few repetitions the person comes to rest at the start of the movement.
    if (props.playing && player.frame.rep >= show.reps && player.chosen === player.frame.track) { player.pause(); player.seek(0); player.frame.rep = 0; more = true; props.onShown(); }
    const k = props.calm ? 1 : 1 - Math.exp(-dt / show.glideMs), goal = lookOf(props.tone);
    [props.top, props.bottom].forEach((to, i) => { const d = to - this.inset[i]; if (Math.abs(d) > 0.4) { this.inset[i] += d * k; more = true; } else this.inset[i] = to; });
    const seen = props.hidden ? 0 : 1; if (Math.abs(seen - this.seen) > 0.01) { this.seen += (seen - this.seen) * k; more = true; } else if (this.seen !== seen) { this.seen = seen; more = true; }
    if (goal.sky[0] !== this.look.sky[0] || goal.sky[1] !== this.look.sky[1]) { const next = between(this.look, goal, k), still = next.sky[0] === this.look.sky[0] && next.sky[1] === this.look.sky[1]; this.look = still ? goal : next; more = true; }
    if (more || this.dirty) { this.dirty = false; this.paint(); }
    if (more || (player.playing && !props.hidden) || player.frame.opacity < 1) this.raf = requestAnimationFrame(this.tick); else player.suspend();
  };
  private paint(): void {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight, [top, bottom] = this.inset, { frame } = this.player, cam = this.camera; if (!cam || W < 2 || H < 2) return;
    const room = Math.max(show.least, H - top - bottom), r = this.renderer; r.look = this.look; r.follow(frame);
    const base: Shot = { x: 0, y: 0, w: W, h: room, ...cam }; r.render(this.seen < 1 ? { ...frame, opacity: Math.min(frame.opacity, this.seen) } : frame, [{ ...base, h: H, distance: r.fit(base) * H / room, rise: 0.5 - (top + room / 2) / H }]);
  }
  /** A finger turns the person round. */
  private drag(): void {
    let at: [number, number] | null = null; const el = this.canvas, end = () => { at = null; };
    el.addEventListener('pointerdown', (e) => { at = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); }); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('pointermove', (e) => { if (!at || !this.camera) return; this.camera.yaw -= (e.clientX - at[0]) * show.turnPerPixel; this.camera.pitch = Math.min(1, Math.max(0.03, this.camera.pitch + (e.clientY - at[1]) * show.tiltPerPixel)); at = [e.clientX, e.clientY]; this.wake(); });
  }
}

export function Person(props: PersonProps) {
  const box = useRef<View | null>(null), scene = useRef<Scene | null>(null), latest = useRef(props); latest.current = props;
  useEffect(() => {
    let gone = false; const canvas = document.createElement('canvas'); Object.assign(canvas.style, canvasCss);
    if (!canvas.getContext('webgl2')) return undefined;
    void fetch(FIGURE).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('The figure did not download')))).then((data) => {
      if (gone || !box.current) return; (box.current as unknown as HTMLElement).append(canvas); scene.current = new Scene(canvas, data, latest.current); latest.current.onLive();
    }).catch(() => { canvas.remove(); /* Without the figure the name and the cue still say what to do. */ });
    return () => { gone = true; scene.current?.end(); scene.current = null; canvas.remove(); };
  }, []);
  useEffect(() => { scene.current?.update(props); });
  // Out of sight while there is no room for it. The tone behind it stays.
  return <View style={[s.cover, place.tint(tones[props.tone % tones.length].foot)]}><View ref={box} accessible accessibilityRole="image" accessibilityLabel={props.label} testID="sn1-person" style={[s.cover, !props.visible && place.fade(0)]} /></View>;
}
