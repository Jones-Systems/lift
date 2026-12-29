// The 3D person on web: the app's own figure in quiet training clothes, drawn by Open Mat 3D's renderer as it is. The
// figure works on its left leg; the right leg is the same movement seen in a mirror, so both sides look exactly alike.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type FigureHeader } from '../../../variants/d/body/asset';
import type { Look } from '../../../variants/d/body/looks';
import { FormRenderer } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import type { FigureProps } from './figureProps';
import { useStage } from './kit';
import oneLegStand from './one-leg-stand.json';
import { tint } from './tokens';

const FILE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
const clothes = {
  skin: '#c4977a', blush: '#c4977a', hair: '#463c36', face: '#2b2624', top: tint.top, trim: '#638180', shorts: '#3b5054', sock: '#e4e7e4', shoe: '#5a686a', sole: '#d3d9d7',
  shadeTint: '#94908b', shadow: '#36524f', shade: 0.24, steel: '#ccd3d5', plate: '#465c61', plateInner: '#5b7175', bench: '#465c61',
  main: ['#8db3a8', '#4b9383', '#0b6957'], help: ['#afc5c4', '#8fb0b0', '#75a0a1'], halo: ['#4b9383', '#8fb0b0'],
} as const;
const lookFor = (bg: string): Look => ({ ...clothes, mat: '#d3dedd', matEdge: '#c0cecd', sky: [bg, bg], disc: bg } as unknown as Look);
/** Each movement's file, its fullest moment, and where we look from. */
const poses = { lunge: { file: EXERCISE_FILES['reverse-lunge'], at: 0.57, secs: 3.95, yaw: 1.0, pitch: 0.14, near: 1 }, stand: { file: oneLegStand as unknown, at: 0.324, secs: 3.4, yaw: 0.62, pitch: 0.12, near: 0.86 } } as const;
const PACE = 0.55, TIMES = 2;
type Studio = { canvas: HTMLCanvasElement; renderer: FormRenderer; player: MotionPlayer };
let made: Promise<Studio> | null = null;
function studio(bg: string): Promise<Studio> {
  made ??= (async () => {
    const canvas = document.createElement('canvas'); Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' });
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(FILE); if (!res.ok) throw new Error('The figure did not download');
    const body = createBody(anatomy as unknown as AnatomyHeader), renderer = new FormRenderer(canvas, readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()), body, lookFor(bg), FRIENDLY);
    renderer.scale = Math.min(2, window.devicePixelRatio || 1); renderer.disc = [0.5, 0.5, 0]; renderer.level.fill(-1);
    return { canvas, renderer, player: new MotionPlayer(body, { cache: 4 }) };
  })();
  made.catch(() => { made = null; });
  return made;
}

export function Figure({ pose, side, playing = false, bg, label, zoom = 1, style }: FigureProps) {
  const { calm } = useStage(), box = useRef<View | null>(null), latest = useRef({ pose, side, playing, bg, zoom, calm });
  latest.current = { pose, side, playing, bg, zoom, calm };
  useEffect(() => {
    let raf = 0, gone = false, drawn = '', loaded = '', shown = '', until = 0;
    void studio(latest.current.bg).then(({ canvas, renderer, player }) => {
      const el = box.current as unknown as HTMLElement | null; if (gone || !el) return;
      el.append(canvas);
      const tick = (now: number) => {
        if (gone) { if (canvas.parentElement === el) canvas.remove(); return; } raf = requestAnimationFrame(tick);
        if (canvas.parentElement !== el) return;
        const o = latest.current, p = poses[o.pose], turn = `${o.pose}:${o.side}:${o.playing}`;
        if (loaded !== o.pose) { loaded = o.pose; player.load(p.file); player.setSpeed(PACE); drawn = ''; }
        // A new side or movement is shown twice, then stands at its fullest moment.
        if (shown !== turn) { shown = turn; until = o.playing && !o.calm ? now + (TIMES * p.secs * 1000) / PACE : 0; }
        if (now < until) player.play(); else { player.pause(); player.seek(p.at); }
        player.advance(now);
        const w = canvas.clientWidth, h = canvas.clientHeight, key = `${player.frame.version}:${w}x${h}:${o.side}:${o.bg}`;
        if (w < 2 || h < 2 || key === drawn || !player.frame.track) return; drawn = key;
        canvas.style.transform = o.side === 'right' ? 'scaleX(-1)' : 'none'; renderer.look = lookFor(o.bg);
        renderer.follow(player.frame); renderer.render(player.frame, [{ x: 0, y: 0, w, h, yaw: p.yaw, pitch: p.pitch, zoom: o.zoom * p.near }]);
      };
      raf = requestAnimationFrame(tick);
    }).catch(() => undefined);
    return () => { gone = true; cancelAnimationFrame(raf); const canvas = (box.current as unknown as HTMLElement | null)?.querySelector?.('canvas'); canvas?.remove(); };
  }, []);
  return <View ref={box} accessible accessibilityRole="image" accessibilityLabel={label} style={[s.box, { backgroundColor: bg }, style]} />;
}
const s = StyleSheet.create({ box: { overflow: 'hidden' } });
