// The app's one 3D person, standing still so you can point at them. It borrows the app's body and renderer; only the calm
// clothes, the plain tone and the marks are this set's. Where 3D cannot be drawn it says so and the list of parts remains.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type Figure, type FigureHeader } from '../../../variants/d/body/asset';
import { HEAD_SCALE, type Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Camera } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { MUSCLES } from '../../shared/figure3d/exercise';
import { MotionPlayer } from '../../shared/figure3d/player';
import type { Body3dProps } from './body3dProps';
import { PARTS, type Part } from './core';
import { armsOut, canvasCss, person, stance } from './tokens';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** Standing at ease with empty hands. Every muscle may be marked, so any of them can be pointed at. */
const STANDING = {
  id: 'standing', version: 2, name: 'Standing', group: 'Body', root: { mode: 'stand', over: 'balance' }, hands: { mode: 'free', elevation: armsOut, plane: 80, rotation: 0, bend: 14, pronation: 30 }, load: { kind: 'none', share: 0 },
  tempo: { first: 'lift', start: 1, out: 1, end: 1, back: 1 }, feet: { width: stance, toeOut: 8 }, pose: { knee: 3, pelvis: 3, lumbar: 0, neck: -3, retract: 4 }, muscles: { primary: [...MUSCLES], secondary: [], stabilizer: [] }, cues: ['Stand at ease'], targets: {}, sources: [],
};
const partOf = (group: string): Part | null => PARTS.find((p) => p.groups.includes(group))?.id ?? null;
const query = (name: string) => { try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };

class PointAt {
  readonly canvas = document.createElement('canvas');
  private readonly player: MotionPlayer; private readonly draw: FormRenderer; private host: HTMLElement | null = null; private raf = 0; private yaw = 0; private goal = 0; private last = 0; private grip: { x: number; y: number; far: boolean } | null = null;
  private marks: Body3dProps['marks'] = {}; calm = false; onPart: ((p: Part) => void) | null = null;
  constructor(private readonly figure: Figure) {
    const body = createBody(anatomy as unknown as AnatomyHeader); Object.assign(this.canvas.style, canvasCss);
    // The renderer draws a slightly enlarged head for a livelier page. Here the head keeps the size the body was measured with.
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    // The page itself is the floor: no mat, and only a short soft shadow under the feet.
    if (gl) { const source = gl.shaderSource.bind(gl); gl.shaderSource = (shader, text) => source(shader, text.replaceAll(`*${HEAD_SCALE.toFixed(3)}`, '*1.000').replace('vec3 n=normalize(vNor), V=normalize(uEye-vPos); vec3 q=', 'if(uFlat>0.) discard; vec3 n=normalize(vNor), V=normalize(uEye-vPos); vec3 q=').replace('*step(0.,past)*.5*uShade', '*0.').replace('smoothstep(1.1,2.6,r)', 'smoothstep(.1,.62,r)')); }
    this.draw = new FormRenderer(this.canvas, figure, body, person as unknown as Look, FRIENDLY); this.draw.scale = Math.min(2, window.devicePixelRatio || 1); this.draw.disc = [0, 0, 0];
    this.draw.show = { id: 'marks', name: 'Marks', solid: 0.62 }; this.draw.onRestored = () => this.wake();
    this.player = new MotionPlayer(body, { cache: 1, changeMs: 0 }); this.player.load(STANDING); this.player.pause(); this.player.seek(0);
    new ResizeObserver(() => this.wake()).observe(this.canvas);
    this.canvas.addEventListener('pointerdown', (e) => { this.grip = { x: e.clientX, y: e.clientY, far: false }; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => { const g = this.grip; if (!g) return; if (!g.far && Math.abs(e.clientX - g.x) < 7) return; g.far = true; this.yaw -= (e.clientX - g.x) * 0.012; this.goal = this.yaw; g.x = e.clientX; this.wake(); });
    this.canvas.addEventListener('pointerup', (e) => { const g = this.grip; this.grip = null; if (g && !g.far && Math.abs(e.clientY - g.y) < 9) { const r = this.canvas.getBoundingClientRect(), p = this.partAt(e.clientX - r.left, e.clientY - r.top); if (p) this.onPart?.(p); } });
    this.canvas.addEventListener('pointercancel', () => { this.grip = null; });
  }
  private view(): Camera { return { x: 0, y: 0, w: this.canvas.clientWidth, h: this.canvas.clientHeight, yaw: this.yaw, pitch: 0.03, zoom: 1.08 }; }
  /** The part under a finger. Skin without a named muscle belongs to the nearest one, except the head. */
  private partAt(x: number, y: number): Part | null {
    const v = this.draw.pick(x, y, this.view(), 3); if (v < 0) return null;
    const { labels, label, other, base } = this.figure, [px, py] = [Math.abs(base[v * 3]), base[v * 3 + 1]];
    const named = partOf(labels[label[v]].group) ?? partOf(labels[other[v]].group);
    if (named && !(named === 'shoulders' && py > 1.46)) return named;
    return py > 1.44 ? null : px > 0.3 && py < 1.1 ? 'hands' : py < 0.42 ? 'calves' : py < 0.78 ? 'legs' : py < 0.95 ? 'hips' : py < 1.18 ? 'core' : 'chest';
  }
  show(host: HTMLElement, marks: Body3dProps['marks'], side: Body3dProps['side'], calm: boolean): void {
    if (host !== this.host) { this.host = host; host.append(this.canvas); this.last = 0; }
    const goal = side === 'front' ? 0 : Math.PI; if (goal !== this.wanted) { this.wanted = goal; this.goal = goal; } this.calm = calm; this.marks = marks;
    this.figure.labels.forEach((l, i) => { const p = partOf(l.group) ?? partOf(l.over ?? ''), m = p ? this.marks[p] : undefined; this.draw.level[i] = m ? (m > 1 ? 1 : 0.4) : -1; }); this.wake();
  }
  private wanted = 0;
  hide(host: HTMLElement): void { if (host === this.host) { this.canvas.remove(); this.host = null; } }
  private wake(): void { if (!this.raf && this.host) this.raf = requestAnimationFrame(this.tick); }
  private readonly tick = (now: number): void => {
    this.raf = 0; if (!this.host || !this.draw.ready) return; const dt = Math.min(60, this.last ? now - this.last : 16); this.last = now;
    this.player.advance(now); const d = this.goal - this.yaw; this.yaw = this.calm || Math.abs(d) < 0.004 ? this.goal : this.yaw + d * (1 - Math.exp(-dt / 90));
    if (this.canvas.clientWidth > 1 && this.player.frame.track) this.draw.render(this.player.frame, [this.view()]);
    if (this.yaw !== this.goal || !this.player.frame.track) this.wake(); else this.last = 0;
  };
}
let made: Promise<PointAt> | null = null;
function body(): Promise<PointAt> {
  made ??= (async () => {
    if (query('3d') === '0' || !document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FIGURE); if (!res.ok) throw new Error('The figure did not download');
    return new PointAt(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; });
  return made;
}

export function Body3d({ marks, side, calm, onPart, onLive, label }: Body3dProps) {
  const el = useRef<View | null>(null), [live, setLive] = useState(false), latest = useRef({ marks, side, calm }), point = useRef(onPart), tell = useRef(onLive);
  latest.current = { marks, side, calm }; point.current = onPart; tell.current = onLive;
  useEffect(() => {
    const host = el.current as unknown as HTMLElement; let gone = false;
    body().then((b) => { if (gone) return; const l = latest.current; b.onPart = (p) => point.current?.(p); b.show(host, l.marks, l.side, l.calm); setLive(true); tell.current?.(true); }).catch(() => { if (!gone) tell.current?.(false); });
    return () => { gone = true; void made?.then((b) => b.hide(host)).catch(() => undefined); };
  }, []);
  useEffect(() => { if (live) void body().then((b) => b.show(el.current as unknown as HTMLElement, marks, side, calm)); }, [live, marks, side, calm]);
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={StyleSheet.absoluteFill}><View ref={el} style={StyleSheet.absoluteFill} /></View>;
}
