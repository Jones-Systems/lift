// The figure is a skin: one 3D person, two finishes, drawn with WebGL. It moves only while it is on screen and being watched.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { MOVES } from '../data';
import { useForm } from '../store';
import { useLight } from '../theme';
import { useCalm } from '../motion';
import { readFigure, type Figure as Mesh, type FigureHeader } from '../muscle/asset';
import { BUILDS, PLAIN, SHOWS } from '../muscle/looks';
import { FormRenderer } from '../muscle/renderer';
import { levelsOf, readAt, TIMINGS } from '../muscle/timing';
import type { FigureProps } from './contract';
import { body, frameAt, rowOf, tellingMoment, trackOf } from './engine';
import { finish } from './finish';
import { Still } from './Still';

let mesh: Promise<Mesh> | null = null;
/** Two files beside the page, fetched once and shared by every figure. */
export const loadMesh = () => mesh ??= (async () => {
  const header = await (await fetch('h1/figure.json')).json() as FigureHeader, res = await fetch(`h1/figure.bin?v=${header.adler}`);
  if (!res.ok) throw new Error('The figure did not load');
  return readFigure(header, await res.arrayBuffer());
})().catch(e => { mesh = null; throw e; });
const EVERYDAY = { definition: 0.3, mass: -0.35 }, GLOW = SHOWS[1];

export function Figure({ move, width, height, skin, turn, still, beat = 0 }: FigureProps) {
  const { skin: chosen } = useForm(), light = useLight(), calm = useCalm(), worn = skin ?? chosen, canvas = useRef<HTMLCanvasElement>(null), [state, setState] = useState<'wait' | 'on' | 'off'>('wait');
  const wish = useRef({ move, worn, light, still: still || calm, beat, width, height }); wish.current = { move, worn, light, still: still || calm, beat, width, height };
  const cam = useRef({ yaw: 0, pitch: 0, spin: 0, held: null as [number, number] | null, dirty: true });
  useEffect(() => { cam.current.dirty = true; }, [worn, light, width, height, calm, still]);
  useEffect(() => { const v = TIMINGS[move]?.view ?? [0.62, 0.1, 1]; Object.assign(cam.current, { yaw: v[0], pitch: v[1], spin: 0, dirty: true }); }, [move]);
  useEffect(() => {
    let id = 0, gone = false, seen = true; const el = canvas.current!, io = new IntersectionObserver(e => { seen = e[0].isIntersecting; }); io.observe(el);
    loadMesh().then(m => {
      if (gone) return;
      const first = wish.current, r = new FormRenderer(el, m, body(), finish(first.light, first.worn), first.worn === 'person' ? EVERYDAY : BUILDS[1].shape); r.scale = Math.min(2, devicePixelRatio || 1);
      let shown = '', version = 0, row = rowOf(trackOf(first.move)), levels: ReturnType<typeof levelsOf> | null = null, slots: [number, number][] = [], last = 0, slow = 0, hit = first.beat, hitAt = -1e9;
      const draw = (now: number) => {
        id = requestAnimationFrame(draw); const w = wish.current, c = cam.current; if (!seen || !r.ready || w.width < 2) return;
        const dt = Math.min(100, last ? now - last : 16); last = now;
        if (dt > 28) { slow += 1; if (slow > 14 && r.scale > 1) { r.scale = Math.max(1, r.scale - 0.25); slow = 0; } } else slow = Math.max(0, slow - 0.25);
        if (!c.held && Math.abs(c.spin) > 0.0006) { c.yaw += c.spin; c.spin *= Math.exp(-dt / 260); c.dirty = true; }
        if (w.still && !c.dirty && shown === w.move) return; c.dirty = false;
        const track = trackOf(w.move);
        if (shown !== w.move) { shown = w.move; const timing = TIMINGS[w.move]; levels = timing ? levelsOf(track.exercise, timing) : null; r.level.fill(1); slots = levels ? m.labels.flatMap((l, i) => { const own = levels!.muscles.indexOf(l.group), k = own < 0 && l.over ? levels!.muscles.indexOf(l.over) : own; return k < 0 ? [] : [[i, k] as [number, number]]; }) : []; }
        if (w.beat !== hit) { hit = w.beat; hitAt = now; }
        const t = w.still ? tellingMoment(track) : (performance.timeOrigin + now) / 1000 / track.seconds % 1, up = Math.max(0, 1 - (now - hitAt) / 900);
        for (const [i, k] of slots) r.level[i] = Math.max(readAt(levels!.level[k], t), up);
        r.look = finish(w.light, w.worn); r.shape = w.worn === 'person' ? EVERYDAY : BUILDS[1].shape; r.show = w.worn === 'person' ? PLAIN : GLOW;
        const v = TIMINGS[w.move]?.view ?? [0, 0, 1, 0];
        r.render(frameAt(track, t, row, version += 1), [{ x: 0, y: 0, w: w.width, h: w.height, yaw: c.yaw, pitch: c.pitch, zoom: Math.min(1.12, v[2]), rise: 0 }]);
        if (version === 1) setState('on');
      };
      id = requestAnimationFrame(draw);
    }).catch(() => { if (!gone) setState('off'); });
    return () => { gone = true; cancelAnimationFrame(id); io.disconnect(); };
  }, []);
  const drag = !turn ? {} : {
    onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); cam.current.held = [e.clientX, e.clientY]; cam.current.spin = 0; },
    onPointerMove: (e: React.PointerEvent) => { const c = cam.current; if (!c.held) return; const dx = e.clientX - c.held[0]; c.held = [e.clientX, e.clientY]; c.yaw -= dx * 0.011; c.spin = -dx * 0.011; c.dirty = true; },
    onPointerUp: () => { cam.current.held = null; }, onPointerCancel: () => { cam.current.held = null; },
    onKeyDown: (e: React.KeyboardEvent) => { const d = e.key === 'ArrowLeft' ? -0.2 : e.key === 'ArrowRight' ? 0.2 : 0; if (d) { cam.current.yaw += d; cam.current.dirty = true; e.preventDefault(); } },
  };
  const name = `${MOVES[move]?.name ?? move}, ${worn === 'muscle' ? 'showing the muscles that work' : 'shown by a person in training clothes'}${turn ? '. Drag to turn' : ''}`;
  return <View style={{ width, height, overflow: 'hidden' }}>
    {state !== 'on' && <View style={{ position: 'absolute' }}><Still move={move} width={width} height={height} skin={worn} /></View>}
    <canvas ref={canvas} role="img" aria-label={name} tabIndex={turn ? 0 : -1} {...drag} style={{ width, height, display: state === 'off' ? 'none' : 'block', opacity: state === 'on' ? 1 : 0, touchAction: turn ? 'pan-y' : 'auto', cursor: turn ? 'grab' : 'default' }} />
  </View>;
}
/** Shown wherever the model is, as its licence asks. */
export const CREDIT = 'Muscle data: BodyParts3D, © The Database Center for Life Science, CC BY 4.0';
