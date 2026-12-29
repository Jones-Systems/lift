// The app's 3D person, standing still in calm clothes with nothing in hand. The camera moves to the part being asked about.
// It draws only while the camera moves, so a still screen costs nothing.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer, type PlayerFrame } from '../../shared/figure3d/player';
import { STRIDE } from '../../shared/figure3d/track';
import { readFigure, type Figure, type FigureHeader } from '../../../variants/d/body/asset';
import { showOf, type Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Camera } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { Box, T } from './kit';
import type { PersonProps, Region, Spot } from './personProps';
import { personCss, personLook } from './tokens';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** Where the camera looks, how far round it stands and how close it is. */
const SHOTS: Record<Region, { y: number; yaw: number; zoom: number }> = {
  head: { y: 1.55, yaw: 0.42, zoom: 3.1 }, chest: { y: 1.3, yaw: 0.3, zoom: 2.7 }, middle: { y: 1.02, yaw: -0.3, zoom: 2.5 }, joints: { y: 0.92, yaw: 0.55, zoom: 1.04 }, whole: { y: 0.9, yaw: 0.3, zoom: 1 },
};
let loading: Promise<Figure> | null = null;
const figure = () => (loading ??= fetch(FIGURE).then((r) => { if (!r.ok) throw new Error('The figure did not download'); return r.arrayBuffer(); }).then((b) => readFigure(figureHeader as unknown as FigureHeader, b)).catch((e) => { loading = null; throw e; }));

export function personAvailable(): boolean {
  try { if (new URLSearchParams(window.location.search).get('3d') === '0') return false; return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

export function Person({ region, marks = [], calm, label, onReady, onFail }: PersonProps) {
  const box = useRef<View | null>(null), go = useRef<(r: Region) => void>(() => undefined), [spots, setSpots] = useState<Partial<Record<Spot, { x: number; y: number }>>>({}), latest = useRef({ region, calm }); latest.current = { region, calm };
  useEffect(() => {
    const host = box.current as unknown as HTMLElement | null; if (!host) return undefined;
    let gone = false, raf = 0; const canvas = document.createElement('canvas'); Object.assign(canvas.style, personCss.canvas); host.append(canvas); let stop = () => undefined as void;
    figure().then((f) => {
      if (gone) return;
      const body = createBody(anatomy as unknown as AnatomyHeader), r = new FormRenderer(canvas, f, body, personLook as unknown as Look, FRIENDLY), player = new MotionPlayer(body, { changeMs: 0 });
      r.scale = Math.min(2, window.devicePixelRatio || 1); r.show = { ...showOf('flat') }; r.level.fill(-1); r.scene = 0; r.disc = [0.5, 0.5, 0];
      player.load(EXERCISE_FILES['calf-raise']); player.pause(); player.seek(0);
      const track = player.frame.track!, empty = Object.assign(Object.create(Object.getPrototypeOf(track)), track, { bells: 0, hasBar: false }) as typeof track, frame: PlayerFrame = { ...player.frame, track: empty };
      let from = SHOTS[latest.current.region], to = from, k = 1, last = 0;
      const shot = () => { const e = k * k * (3 - 2 * k), mix = (a: number, b: number) => a + (b - a) * e; return { y: mix(from.y, to.y), yaw: mix(from.yaw, to.yaw), zoom: mix(from.zoom, to.zoom) }; };
      const draw = () => {
        const w = canvas.clientWidth, h = canvas.clientHeight; if (w < 2 || h < 2) return; const c = shot();
        r.follow(frame); r.level.fill(-1); const view: Camera = { x: 0, y: 0, w, h, yaw: c.yaw, pitch: 0.06, zoom: c.zoom, focus: [0, c.y, 0] }; r.render(frame, [view]);
        const { vp } = r.camera(view), row = frame.row, at = (n: string, up = 0, out = 0) => { const o = body.names.indexOf(n) * STRIDE + 4, p = [row[o] + out, row[o + 1] + up, row[o + 2]], q = [0, 1, 3].map((i) => vp[i] * p[0] + vp[i + 4] * p[1] + vp[i + 8] * p[2] + vp[i + 12]); return { x: (q[0] / q[2] * 0.5 + 0.5) * w, y: (0.5 - q[1] / q[2] * 0.5) * h }; };
        const hip = 'femL', knee = 'tibL', hand = 'handL', shoulder = 'humL';
        const S = at(shoulder), H = at(hip), centre = (H.x + at(hip.replace(/L$/, 'R')).x) / 2;
        setSpots({ shoulder: S, wrist: at(hand), hip: H, knee: at(knee), chest: { x: centre, y: S.y + (H.y - S.y) * 0.22 }, back: { x: centre, y: S.y + (H.y - S.y) * 0.62 }, middle: { x: centre, y: S.y + (H.y - S.y) * 0.78 }, head: { x: centre, y: S.y - (H.y - S.y) * 0.42 } });
      };
      const tick = (now: number) => { raf = 0; const dt = last ? now - last : 16; last = now; k = Math.min(1, k + dt / 620); draw(); if (k < 1) raf = requestAnimationFrame(tick); else last = 0; };
      go.current = (next) => { from = shot(); to = SHOTS[next]; k = latest.current.calm ? 1 : 0; if (!raf) raf = requestAnimationFrame(tick); };
      const seen = new ResizeObserver(() => { if (!raf) draw(); }); seen.observe(canvas); draw(); onReady?.(); stop = () => { seen.disconnect(); canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); };
      if (latest.current.region !== region) go.current(latest.current.region);
    }).catch(() => { if (!gone) onFail?.(); });
    return () => { gone = true; cancelAnimationFrame(raf); stop(); canvas.remove(); };
    // One canvas for as long as the person is on screen; the region changes through `go`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { go.current(region); }, [region]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={StyleSheet.absoluteFill}>
      <View ref={box} style={StyleSheet.absoluteFill} />
      {marks.map((m) => { const p = spots[m.spot]; return p ? <View key={m.spot + m.name} pointerEvents="none" style={{ position: 'absolute', left: p.x, top: p.y }}><Box row al="center" g={6} style={{ transform: [{ translateY: '-50%' }] }}><Box w={14} h={14} r={999} bg="accent" edge="panel" thick /><Box px={10} py={4} r={14} bg="panel"><T k="smallStrong" most={1.2}>{m.name}</T></Box></Box></View> : null; })}
    </View>
  );
}
