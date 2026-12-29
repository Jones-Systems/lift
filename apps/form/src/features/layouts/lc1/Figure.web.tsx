// The app's 3D person in calm clothes and with empty hands. It eases to the depth of the chosen week, then stops.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type Figure as Mesh, type FigureHeader } from '../../../variants/d/body/asset';
import type { Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Shot } from '../../../variants/d/body/renderer';
import { showOf } from '../../../variants/d/body/looks';
import type { FigureProps } from './figureProps';
import { cloth } from './kit';

const FILE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
let mesh: Promise<Mesh> | null = null;
const load = () => (mesh ??= fetch(FILE).then((r) => { if (!r.ok) throw new Error('The figure did not download'); return r.arrayBuffer(); }).then((b) => readFigure(figureHeader as unknown as FigureHeader, b)).catch((e) => { mesh = null; throw e; }));
type AnyExercise = Parameters<MotionPlayer['load']>[0];
const empty = (id: FigureProps['move']) => ({ ...(EXERCISE_FILES[id] as object), load: { kind: 'none', share: 0 } }) as AnyExercise;
const FILES = { 'reverse-lunge': empty('reverse-lunge'), 'calf-raise': empty('calf-raise'), 'push-up': empty('push-up') };
const lookOf = (sky: readonly [string, string], floor: string): Look => ({ ...cloth, sky, disc: sky[0], mat: floor, matEdge: floor });

export function Figure(props: FigureProps) {
  const box = useRef<View | null>(null), latest = useRef(props), wake = useRef<() => void>(() => undefined);
  latest.current = props;
  useEffect(() => {
    let gone = false, raf = 0, stop = () => undefined as void;
    const canvas = document.createElement('canvas'); Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
    if (!canvas.getContext('webgl2')) return undefined;
    load().then((figure) => {
      const el = box.current as unknown as HTMLElement | null; if (gone || !el) return;
      const body = createBody(anatomy as unknown as AnatomyHeader), p = latest.current, renderer = new FormRenderer(canvas, figure, body, lookOf(p.sky, p.floor), { definition: 0.6, mass: 0 }), player = new MotionPlayer(body);
      renderer.scale = Math.min(2, window.devicePixelRatio || 1); renderer.show = showOf('flat'); renderer.level.fill(-1); el.append(canvas);
      let t = latest.current.at, from = 0, was = 0, move: string | null = null;
      const tick = (now: number) => {
        raf = 0; if (gone || !renderer.ready) return; const o = latest.current, dt = Math.min(60, was ? now - was : 16); was = now;
        if (move !== o.move) { move = o.move; player.load(FILES[o.move]); player.pause(); t = o.at; }
        let more = false;
        if (o.play && !o.calm) { from += dt / 3400; t = o.at * (0.5 - 0.5 * Math.cos(2 * Math.PI * from)); more = true; }
        else { from = 0; const d = o.at - t; if (Math.abs(d) > 0.002 && !o.calm) { t += d * (1 - Math.exp(-dt / 160)); more = true; } else t = o.at; }
        player.seek(t); if (player.advance(now)) more = true;
        const W = canvas.clientWidth, H = canvas.clientHeight, f = player.frame;
        if (f.track && W > 2 && H > 2) {
          renderer.look = lookOf(o.sky, o.floor); renderer.disc = [0.5, 0.5, 0]; renderer.scene = 0; renderer.follow(f); renderer.level.fill(-1);
          const top = o.top ?? 0, bottom = o.bottom ?? 0, room = Math.max(80, H - top - bottom), [yaw, pitch, zoom] = o.view ?? [1, 0.12, 1];
          const base: Shot = { x: 0, y: 0, w: W + 2 * (o.shift ?? 0), h: room, yaw, pitch, zoom };
          renderer.render(f, [{ ...base, h: H, distance: renderer.fit(base) * H / room, rise: 0.5 - (top + room / 2) / H }]);
        }
        if (more || f.opacity < 1 || !f.track) raf = requestAnimationFrame(tick); else was = 0;
      };
      wake.current = () => { if (!raf && !gone) raf = requestAnimationFrame(tick); };
      const resize = new ResizeObserver(() => wake.current()); resize.observe(canvas); renderer.onRestored = () => wake.current(); stop = () => resize.disconnect(); wake.current();
    }).catch(() => undefined);
    return () => { gone = true; if (raf) cancelAnimationFrame(raf); stop(); canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); };
  }, []);
  useEffect(() => { wake.current(); }, [props.at, props.play, props.move, props.calm, props.bottom, props.top, props.sky, props.floor]);
  return <View ref={box} accessible accessibilityRole="image" accessibilityLabel={props.label} style={{ flex: 1, backgroundColor: props.sky[1], overflow: 'hidden' }} />;
}
