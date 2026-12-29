// The app's one 3D person, in plain muted clothes on one flat light tone. Body, movements and renderer are the app's own.
// It repeats the movement only after a tap, and holds a still moment until then.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import { HEAD_SCALE, SHOWS, type Look } from '../../../variants/d/body/looks';
import { FormRenderer } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import type { LiftId } from './model';
import type { PersonProps } from './Person';
import { Ico, T, Tap } from './ui';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const PLAIN = SHOWS.find((show) => show.flat)!;
const VIEW: Record<LiftId, { camera: readonly [number, number, number]; still: number }> = {
  'back-squat': { camera: [0.72, 0.1, 1], still: 0.42 }, 'bent-over-row': { camera: [0.9, 0.1, 1], still: 0.5 }, 'overhead-press': { camera: [0.55, 0.12, 1], still: 0.5 },
};
const CLOTHES = {
  main: ['#2f6f62', '#2f6f62', '#2f6f62'], help: ['#2f6f62', '#2f6f62', '#2f6f62'], halo: ['#2f6f62', '#2f6f62'],
  skin: '#c2937a', blush: '#b98772', hair: '#4a4543', face: '#3a3432', top: '#6d8d92', trim: '#6d8d92', shorts: '#38535a', sock: '#dfe4e2', shoe: '#e9ebe7', sole: '#c9d0cd',
  shadeTint: '#9a9490', shadow: '#1f3b3d', shade: 0.24, steel: '#cfd6d8', plate: '#4d666b', plateInner: '#62797e', bench: '#4d666b',
} as const;
type Drawn = { canvas: HTMLCanvasElement; player: MotionPlayer; draw: FormRenderer };
let figure: Promise<ReturnType<typeof readFigure>> | null = null;
const load = () => (figure ??= fetch(FIGURE).then(async (res) => { if (!res.ok) throw new Error('The figure did not load'); return readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()); }));

function make(data: ReturnType<typeof readFigure>, tone: string): Drawn {
  const canvas = document.createElement('canvas'), body = createBody(anatomy as unknown as AnatomyHeader);
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) throw new Error('No 3D here');
  // The renderer enlarges the head a little and draws a mat. Here the head keeps its measured size and the floor is one tone.
  const source = gl.shaderSource.bind(gl); gl.shaderSource = (shader, text) => source(shader, text.replaceAll(`*${HEAD_SCALE.toFixed(3)}`, '*1.000').replace('*step(0.,past)*.5*uShade', '*0.*uShade'));
  const draw = new FormRenderer(canvas, data, body, { ...CLOTHES, sky: [tone, tone], disc: tone, mat: tone, matEdge: tone } as unknown as Look, FRIENDLY);
  draw.scale = Math.min(2, window.devicePixelRatio || 1); draw.show = PLAIN; draw.level.fill(-1); draw.disc = [0, 0, 0];
  const player = new MotionPlayer(body, { cache: 3 }); player.setSpeed(0.6);
  return { canvas, player, draw };
}

export function Person({ move, label, tone }: PersonProps) {
  const box = useRef<View | null>(null), drawn = useRef<Drawn | null>(null), wake = useRef<() => void>(() => undefined);
  const [live, setLive] = useState(false), [playing, setPlaying] = useState(false);
  useEffect(() => {
    const el = box.current as unknown as HTMLElement; let gone = false, raf = 0;
    const tick = (now: number) => {
      raf = 0; const d = drawn.current; if (gone || !d) return;
      if (document.hidden || !d.draw.ready) { raf = requestAnimationFrame(tick); return; }
      const more = d.player.advance(now), f = d.player.frame, w = d.canvas.clientWidth, h = d.canvas.clientHeight;
      if (f.track && w > 1 && h > 1) { d.draw.follow(f); const [yaw, pitch, zoom] = VIEW[move].camera; d.draw.render(f, [{ x: 0, y: 0, w, h, yaw, pitch, zoom }]); }
      if (more || d.player.playing || f.opacity < 1 || !f.track) raf = requestAnimationFrame(tick);
    };
    wake.current = () => { if (!raf && !gone) raf = requestAnimationFrame(tick); };
    const size = new ResizeObserver(() => wake.current());
    load().then((data) => {
      if (gone) return; const d = make(data, tone); drawn.current = d; el.append(d.canvas); size.observe(d.canvas); d.draw.onRestored = () => wake.current();
      d.player.load(EXERCISE_FILES[move]); d.player.pause(); d.player.seek(VIEW[move].still); setLive(true); wake.current();
    }).catch(() => undefined);
    return () => { gone = true; cancelAnimationFrame(raf); size.disconnect(); const d = drawn.current; drawn.current = null; d?.canvas.remove(); d?.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); };
  }, [move, tone]);
  const toggle = () => { const d = drawn.current; if (!d) return; if (playing) d.player.pause(); else d.player.play(); setPlaying(!playing); wake.current(); };
  return (
    <View style={StyleSheet.absoluteFill}>
      <View ref={box} accessible accessibilityRole="image" accessibilityLabel={label} style={StyleSheet.absoluteFill} />
      {live ? <Tap label={playing ? 'Pause the movement' : 'Watch the movement'} onPress={toggle} style={st.play}><Ico name={playing ? 'pause' : 'play'} size={18} /><T v="smallStrong">{playing ? 'Pause' : 'Watch'}</T></Tap> : null}
    </View>
  );
}
const st = StyleSheet.create({ play: { position: 'absolute', right: 10, bottom: 10, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 22, backgroundColor: '#ffffffd9' } });
