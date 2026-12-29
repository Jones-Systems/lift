// The shared 3D person, in muted clothes and holding nothing. One canvas, drawn only while it moves.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type Figure, type FigureHeader } from '../../../variants/d/body/asset';
import { SHOWS, type Look } from '../../../variants/d/body/looks';
import { FormRenderer } from '../../../variants/d/body/renderer';
import type { BodyProps } from './Body';
import { useKit } from './kit';
import { DESCRIBE, MOTIONS, VIEWS } from './motions';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
let loading: Promise<Figure> | null = null;
const figure = (): Promise<Figure> => (loading ??= fetch(FIGURE).then(async (r) => { if (!r.ok) throw new Error('The figure did not download'); return readFigure(figureHeader as unknown as FigureHeader, await r.arrayBuffer()); }).catch((e) => { loading = null; throw e; }));
/** Quiet everyday training clothes, on whatever background the screen has. */
const dressed = (back: string, mat: string): Look => ({
  sky: [back, back], disc: back, mat, matEdge: mat, main: ['#c98a78', '#c98a78', '#c98a78'], help: ['#c98a78', '#c98a78', '#c98a78'], halo: [back, back],
  skin: '#cf9a7c', blush: '#cf8d74', hair: '#4a4240', face: '#352c2a', top: '#7f9a9b', trim: '#8ea6a6', shorts: '#3f5560', sock: '#e6e6e0', shoe: '#5e6d73', sole: '#dfe2df', shadeTint: '#a08d8a', shadow: '#33474a', shade: 0.22,
  steel: '#b8c2c6', plate: '#5e6d73', plateInner: '#8a979c', bench: '#5e6d73',
});
const lower = (rep: number, seconds: number): number => Math.min(2.5, Math.max(0.25, seconds / rep));

export function Body({ motion, playing = true, rep, back, style, turn = 0 }: BodyProps) {
  const { calm, skin } = useKit(), box = useRef<View | null>(null), live = useRef<{ player: MotionPlayer; wake: () => void } | null>(null), [state, setState] = useState<'loading' | 'live' | 'none'>('loading');
  const want = useRef({ motion, playing, rep, turn, back }); want.current = { motion, playing: playing && !calm, rep, turn, back };
  useEffect(() => {
    let gone = false, raf = 0, off = () => {};
    figure().then((fig) => {
      const el = box.current as unknown as HTMLElement | null; if (gone || !el) return;
      const canvas = document.createElement('canvas'); Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
      const body = createBody(anatomy as unknown as AnatomyHeader), r = new FormRenderer(canvas, fig, body, dressed(want.current.back, skin.wash3), { definition: 0.35, mass: -0.1 }), player = new MotionPlayer(body, { cache: 6 });
      r.show = { ...SHOWS[3], solid: 0 }; r.level.fill(-1); r.scale = Math.min(2, window.devicePixelRatio || 1); el.append(canvas);
      let shown = '';
      const tick = (now: number) => {
        raf = 0; if (gone) return;
        const w = want.current;
        if (shown !== w.motion) { player.load(MOTIONS[w.motion]); shown = w.motion; if (!w.playing) player.seek(0.42); }
        const track = player.frame.track; if (track && w.rep) player.setSpeed(lower(w.rep, track.seconds)); else player.setSpeed(0.7);
        if (w.playing) player.play(); else player.pause();
        const more = player.advance(now), W = canvas.clientWidth, H = canvas.clientHeight, [yaw, pitch, zoom] = VIEWS[w.motion];
        r.look = dressed(w.back, skin.wash3); r.disc = [0.5, -2, 0.01]; r.render(player.frame, [{ x: 0, y: 0, w: W, h: H, yaw: yaw + w.turn, pitch, zoom }]);
        if (more || w.playing) raf = requestAnimationFrame(tick);
      };
      const wake = () => { if (!raf && !gone) raf = requestAnimationFrame(tick); };
      const size = new ResizeObserver(wake); size.observe(canvas); live.current = { player, wake }; wake(); setState('live');
      off = () => { size.disconnect(); canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); };
    }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; cancelAnimationFrame(raf); off(); live.current = null; };
    // The canvas lives as long as the screen; later changes are read from `want`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { live.current?.wake(); }, [motion, playing, rep, turn, back, calm]);
  return <View style={[style, { backgroundColor: back }]} accessible={state !== 'none'} accessibilityRole="image" accessibilityLabel={DESCRIBE[motion]}><View ref={box} style={StyleSheet.absoluteFill} /></View>;
}
