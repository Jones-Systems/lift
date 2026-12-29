// The 3D figure from shared/figure3d, in calm clothes and natural proportions, without weights. It does one repetition when
// asked and then stands still. It uses the renderer of Open Mat 3D with its own colours and never changes it.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { readFigure, type Figure as Mesh, type FigureHeader } from '../../../variants/d/body/asset';
import { HEAD_SCALE, SHOWS } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Camera } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import type { FigureProps } from './figureProps';
import { clothes, size } from './tokens';
import { Box, useFrame, W } from './ui';

const URL_OF_MESH = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri, PACE = 0.55;
let mesh: Promise<Mesh> | null = null;
const loadMesh = () => (mesh ??= fetch(URL_OF_MESH).then(async (r) => { if (!r.ok) throw new Error('The figure did not download'); return readFigure(figureHeader as unknown as FigureHeader, await r.arrayBuffer()); }).catch((e: unknown) => { mesh = null; throw e; }));
/** The same movement with empty hands. */
const bodyweight = (id: string) => ({ ...(EXERCISE_FILES[id] as object), load: { kind: 'none', share: 0 } });
/** Open Mat 3D draws the head a little large. Here it has its natural size: only this canvas compiles the changed line. */
function natural(canvas: HTMLCanvasElement): void {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false }); if (!gl) throw new Error('This browser cannot draw 3D');
  const send = gl.shaderSource.bind(gl); gl.shaderSource = (shader, text) => send(shader, text.replaceAll(HEAD_SCALE.toFixed(3), '1.000'));
}

export function Figure({ move, plays, label, yaw, under = 0, over = 0, onDone }: FigureProps) {
  const { look, calm } = useFrame(), box = useRef<View | null>(null), [failed, setFailed] = useState(false), live = useRef<{ play: () => void; load: (id: string) => void; aim: () => void } | null>(null);
  const now = useRef({ move, yaw, under, over, onDone, calm, sky: look.figure.sky, mat: look.figure.mat }); now.current = { move, yaw, under, over, onDone, calm, sky: look.figure.sky, mat: look.figure.mat };
  useEffect(() => {
    let gone = false, stop = () => {};
    loadMesh().then((figure) => {
      const el = box.current as unknown as HTMLElement | null; if (gone || !el) return;
      const canvas = document.createElement('canvas'); Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' }); el.append(canvas); natural(canvas);
      const dress = () => ({ ...clothes, sky: [now.current.sky, now.current.sky] as const, disc: now.current.sky, mat: now.current.mat, matEdge: now.current.mat });
      const body = createBody(anatomy as unknown as AnatomyHeader), r = new FormRenderer(canvas, figure, body, dress(), FRIENDLY), player = new MotionPlayer(body, { cache: 2, changeMs: 320 });
      r.scale = Math.min(2, window.devicePixelRatio || 1); r.show = SHOWS[3]; r.level.fill(-1); r.disc = [0.5, 0.5, 0.01];
      let raf = 0, last = 0, moving = false;
      const paint = () => {
        const w = canvas.clientWidth, h = canvas.clientHeight, o = now.current; if (!player.frame.track || w < 2 || h < 2) return;
        const room = Math.max(80, h - o.under - o.over), low = player.frame.track.id === 'push-up', base: Camera = { x: 0, y: 0, w, h: room, yaw: o.yaw ?? (low ? 0.95 : 1.05), pitch: 0.14, zoom: low ? 1.02 : 1 };
        r.look = dress(); r.follow(player.frame); r.render(player.frame, [{ ...base, h, distance: r.fit(base) * h / room, rise: 0.5 - (o.over + room / 2) / h }]);
      };
      const tick = (time: number) => {
        raf = 0; if (gone) return; const before = player.frame.t, gap = last ? time - last : 16; last = time; player.advance(time); void gap;
        if (moving && player.frame.t < before - 0.2) { moving = false; player.pause(); player.seek(0); now.current.onDone?.(); }
        paint(); if (moving || player.frame.opacity < 1) raf = requestAnimationFrame(tick); else last = 0;
      };
      const wake = () => { if (!raf && !gone) raf = requestAnimationFrame(tick); };
      player.setSpeed(PACE); player.load(bodyweight(now.current.move)); player.pause(); player.seek(0); wake();
      const watch = new ResizeObserver(() => paint()); watch.observe(canvas);
      live.current = { play: () => { moving = true; player.seek(0); player.play(); wake(); }, load: (id) => { moving = false; player.load(bodyweight(id)); player.pause(); player.seek(0); wake(); }, aim: paint };
      stop = () => { cancelAnimationFrame(raf); watch.disconnect(); canvas.remove(); canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); };
    }).catch(() => { if (!gone) setFailed(true); });
    return () => { gone = true; live.current = null; stop(); };
  }, []);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } live.current?.load(move); }, [move]);
  useEffect(() => { if (plays > 0) live.current?.play(); }, [plays]);
  useEffect(() => { live.current?.aim(); }, [yaw, under, over, look]);
  if (failed) return <Box f={1} center middle p={24}><W soft mid>{label}</W></Box>;
  return <View ref={box} accessible accessibilityRole="image" accessibilityLabel={label} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: look.figure.sky ?? size.clear }} />;
}
