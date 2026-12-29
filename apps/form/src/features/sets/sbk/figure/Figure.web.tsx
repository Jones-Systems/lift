// The app's 3D body in quiet clothes, on the page's own color: no backdrop, no muscle colors. It borrows the
// renderer of the 3D variant and the shared movement engine, and stands still unless someone asks it to move.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import anatomy from '../../../../../assets/figure/anatomy.json';
import header from '../../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../../shared/figure3d/body';
import { MotionPlayer, type PlayerFrame } from '../../../shared/figure3d/player';
import { STRIDE, type Track } from '../../../shared/figure3d/track';
import { readFigure, type Figure as Mesh, type FigureHeader } from '../../../../variants/d/body/asset';
import { HEAD_SCALE, type Look } from '../../../../variants/d/body/looks';
import { FormRenderer } from '../../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../../variants/d/body/surface';
import { boxStyle, Txt } from '../kit';
import { canvas as canvasCss, clothes } from '../tokens';
import { FIGURE_MOVES, VIEW, type FigureProps } from './moves';

const FILE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
let mesh: Promise<Mesh> | null = null;
const load = () => { mesh ??= fetch(FILE).then(async (r) => { if (!r.ok) throw new Error('The figure did not download'); return readFigure(header as unknown as FigureHeader, await r.arrayBuffer()); }); mesh.catch(() => { mesh = null; }); return mesh; };
const lookFor = (ground: string, mat: string): Look => ({ sky: [ground, ground], disc: ground, mat, matEdge: mat, main: [clothes.skin, clothes.skin, clothes.skin], help: [clothes.skin, clothes.skin, clothes.skin], halo: [ground, ground], ...clothes });
/** The 3D variant draws its body with a head a little larger than life. Here the proportions are the model's own. */
function naturalHead(node: HTMLCanvasElement): boolean {
  const gl = node.getContext('webgl2', { antialias: true, alpha: false }); if (!gl) return false;
  const send = gl.shaderSource.bind(gl); gl.shaderSource = (shader, text) => send(shader, text.replaceAll(`*${HEAD_SCALE.toFixed(3)},aExtra.w`, '*1.000,aExtra.w'));
  return true;
}
/** A goblet squat holds one dumbbell between both palms, upright. The engine knows one per hand, so the two become one here. */
const single = new WeakMap<Track, Track>();
function oneBell(f: PlayerFrame): PlayerFrame {
  const t = f.track; if (!t || t.id !== FIGURE_MOVES.squat.id) return f;
  let track = single.get(t); if (!track) { track = { ...t, bells: 1 }; single.set(t, track); }
  const row = new Float32Array(f.row), at = t.bones * STRIDE + 3, way = at + 6, mid = (o: number, k: number) => (f.row[o + k] + f.row[o + 3 + k]) / 2;
  // The two palms point opposite ways along the handle, so the left one alone says how far it leans.
  const y = Math.abs(f.row[way + 1]), z = -Math.abs(f.row[way + 2]), long = Math.hypot(y, z) || 1;
  row.set([0, mid(at, 1), mid(at, 2)], at); row.set([0, y / long, z / long], way);
  return { ...f, track, row };
}
/** An easy pace to follow. */
const SPEED = 0.62;

export function Figure({ move, playing, ground, mat, height, label }: FigureProps) {
  const box = useRef<View | null>(null), live = useRef<{ player: MotionPlayer; renderer: FormRenderer; wake: () => void } | null>(null), [state, setState] = useState<'loading' | 'live' | 'none'>('loading');
  const want = useRef({ move, playing, ground, mat }); want.current = { move, playing, ground, mat };
  useEffect(() => {
    let gone = false, raf = 0, stop = () => { /* nothing yet */ };
    const node = document.createElement('canvas'); Object.assign(node.style, canvasCss);
    if (!naturalHead(node)) { setState('none'); return undefined; }
    load().then((data) => {
      if (gone || !box.current) return;
      const body = createBody(anatomy as unknown as AnatomyHeader), renderer = new FormRenderer(node, data, body, lookFor(want.current.ground, want.current.mat), FRIENDLY), player = new MotionPlayer(body, { cache: 4 });
      renderer.scale = Math.min(2, window.devicePixelRatio || 1); renderer.disc = [0.5, 0.42, 0]; renderer.show = { ...renderer.show, glow: false, tags: false };
      (box.current as unknown as HTMLElement).append(node);
      const tick = (now: number) => {
        raf = 0; if (gone || document.hidden) return;
        const moved = player.advance(now), f = oneBell(player.frame), w = node.clientWidth, h = node.clientHeight;
        if (f.track && w > 2 && h > 2) {
          const [yaw, pitch, zoom] = VIEW[want.current.move], base = { x: 0, y: 0, w, h, yaw, pitch, zoom };
          renderer.look = lookFor(want.current.ground, want.current.mat); renderer.follow(f); renderer.level.fill(-1); renderer.render(f, [{ ...base, distance: renderer.fit(base) }]);
        }
        // A body that stands still costs nothing.
        if (moved || player.playing || f.opacity < 1) wake(); else player.suspend();
      };
      const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
      const seen = new ResizeObserver(wake), shown = () => { player.suspend(); if (!document.hidden) wake(); }; seen.observe(node); document.addEventListener('visibilitychange', shown);
      stop = () => { seen.disconnect(); document.removeEventListener('visibilitychange', shown); node.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); node.remove(); };
      live.current = { player, renderer, wake }; apply(); setState('live');
    }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; cancelAnimationFrame(raf); live.current = null; stop(); };
    // One body per mounted stage; later changes go through `apply`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const apply = () => {
    const l = live.current; if (!l) return; const w = want.current;
    l.player.load(FIGURE_MOVES[w.move]); l.player.setSpeed(SPEED);
    if (w.playing) l.player.play(); else { l.player.pause(); l.player.seek(VIEW[w.move][3]); }
    l.wake();
  };
  useEffect(apply, [move, playing, ground, mat]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={boxStyle({ h: height, bg: ground, middle: true })}>
      <View ref={box} style={boxStyle({ fill: true })} />
      {state === 'none' ? <Txt soft center>{label}</Txt> : null}
    </View>
  );
}
