// The refined 3D person standing still, so a finger can point at a place. One finger turns the body; a tap points. Web only.
// It borrows the app's own renderer and pose engine and changes neither.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import anatomy from '../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../assets/figure/figure.json';
import { readFigure, type Figure, type FigureHeader } from '../../../variants/d/body/asset';
import type { Look } from '../../../variants/d/body/looks';
import { FormRenderer, type View as Eye } from '../../../variants/d/body/renderer';
import { FRIENDLY } from '../../../variants/d/body/surface';
import { createBody, type AnatomyHeader } from '../../shared/figure3d/body';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import { MotionPlayer } from '../../shared/figure3d/player';
import { PartList, type BodyPointProps } from './BodyParts';
import { personLook } from './tokens';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** Standing with empty hands. */
const STANDING = { ...(EXERCISE_FILES['calf-raise'] as object), id: 'standing', load: { kind: 'none', share: 0 } } as unknown as (typeof EXERCISE_FILES)[string];
/** The movement with nothing in the hands, so the body is all there is to look at. */
const emptyHands = (file: string) => ({ ...(EXERCISE_FILES[file] as object), id: `${file}-guide`, load: { kind: 'none', share: 0 } }) as unknown as (typeof EXERCISE_FILES)[string];
const lookOn = (sky?: string) => (sky ? { ...personLook, sky: [sky, sky], disc: sky } : personLook) as unknown as Look;
const CANVAS = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'pointer' } as const;
const TURN = 0.011, TAP = 7, GLIDE = 150;
const wanted = () => { try { return new URLSearchParams(window.location.search).get('3d') !== '0'; } catch { return true; } };
let loading: Promise<Figure> | null = null;
const figureOnce = () => { loading ??= fetch(FIGURE).then((r) => { if (!r.ok) throw new Error('The figure did not download'); return r.arrayBuffer(); }).then((bin) => readFigure(figureHeader as unknown as FigureHeader, bin)); loading.catch(() => { loading = null; }); return loading; };

export function BodyPoint({ marks, onPoint, back, calm, top = 0, bottom = 0, pose, sky }: BodyPointProps) {
  const box = useRef<View | null>(null), [state, setState] = useState<'loading' | 'live' | 'none'>(() => (wanted() ? 'loading' : 'none')), latest = useRef({ marks, onPoint, back, calm, top, bottom, pose, sky }), wake = useRef<() => void>(() => undefined);
  latest.current = { marks, onPoint, back, calm, top, bottom, pose, sky };
  useEffect(() => { wake.current(); });
  useEffect(() => {
    if (state === 'none' || !box.current) return undefined;
    const el = box.current as unknown as HTMLElement, canvas = document.createElement('canvas'), dots = document.createElement('div'); let gone = false, raf = 0, stop = () => undefined as void;
    Object.assign(canvas.style, CANVAS); Object.assign(dots.style, { position: 'absolute', inset: '0', pointerEvents: 'none' }); canvas.setAttribute('aria-hidden', 'true');
    if (!document.createElement('canvas').getContext('webgl2')) { setState('none'); return undefined; }
    figureOnce().then((figure) => {
      if (gone) return;
      el.append(canvas, dots);
      const body = createBody(anatomy as unknown as AnatomyHeader), player = new MotionPlayer(body, { cache: 1, changeMs: 0 }), look = lookOn(latest.current.sky), draw = new FormRenderer(canvas, figure, body, look, FRIENDLY);
      draw.scale = Math.min(2, window.devicePixelRatio || 1); draw.disc = [0.5, 0.5, 0]; draw.level.fill(-1); player.load(latest.current.pose ? emptyHands(latest.current.pose.file) : STANDING); player.pause(); if (latest.current.pose) player.seek(latest.current.pose.t);
      let yaw = latest.current.pose?.yaw ?? (latest.current.back ? Math.PI - 0.45 : 0.4), skyWas = latest.current.sky, goal: number | null = null, was = latest.current.back, last = 0, touch: { id: number; x: number; y: number; far: number } | null = null;
      const eye = (): Eye => { const W = canvas.clientWidth, H = canvas.clientHeight, { top: t, bottom: u } = latest.current, room = Math.max(120, H - t - u), base: Eye = { x: 0, y: 0, w: W, h: room, yaw, pitch: 0.05, zoom: 1.12 }; return { ...base, h: H, distance: draw.fit(base) * H / room, rise: 0.5 - (t + room / 2) / H }; };
      const place = () => {
        const v = eye(); dots.replaceChildren(...latest.current.marks.map((m) => {
          const at = draw.project(m.vertex, v), d = document.createElement('div'), on = at.facing > 0.02;
          Object.assign(d.style, { position: 'absolute', left: `${at.x - 13}px`, top: `${at.y - 13}px`, width: '26px', height: '26px', boxSizing: 'border-box', borderRadius: '50%', background: m.live ? '#0b6957' : '#0b695799', border: '3px solid #ffffff', opacity: on ? '1' : '0.25' }); return d;
        }));
      };
      const tick = (now: number) => {
        raf = 0; if (gone || document.hidden) return; const dt = Math.min(64, last ? now - last : 16); last = now; let more = player.advance(now); const to = latest.current.pose, seconds = player.frame.track?.seconds;
        if (to && seconds) { const from = player.frame.t, d = to.t - from, step = latest.current.calm ? 1 : dt / 1000 / seconds; if (Math.abs(d) > 0.0005) { player.seek(from + Math.sign(d) * Math.min(Math.abs(d), step)); more = true; } }
        if (latest.current.sky !== skyWas) { skyWas = latest.current.sky; draw.look = lookOn(skyWas); }
        if (goal !== null) { const k = latest.current.calm ? 1 : 1 - Math.exp(-dt / GLIDE), d = Math.atan2(Math.sin(goal - yaw), Math.cos(goal - yaw)); yaw += d * k; if (Math.abs(d) < 0.004) goal = null; more = true; }
        const f = player.frame; if (f.track) { draw.follow(f); draw.render(f, [eye()]); place(); if (!gone) setState('live'); } else more = true;
        if (more || f.opacity < 1) raf = requestAnimationFrame(tick);
      };
      wake.current = () => { if (latest.current.back !== was) { was = latest.current.back; goal = was ? Math.PI - 0.45 : 0.4; } if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };
      const seen = new ResizeObserver(() => wake.current()); seen.observe(canvas);
      canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); touch = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; });
      canvas.addEventListener('pointermove', (e) => { if (touch?.id !== e.pointerId) return; const dx = e.clientX - touch.x; touch.far += Math.abs(dx) + Math.abs(e.clientY - touch.y); touch.x = e.clientX; touch.y = e.clientY; if (touch.far > TAP) { goal = null; yaw -= dx * TURN; wake.current(); } });
      canvas.addEventListener('pointerup', (e) => {
        const p = touch; touch = null; if (!p || p.far > TAP || latest.current.pose) return;
        const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * canvas.clientWidth / r.width, y = (e.clientY - r.top) * canvas.clientHeight / r.height, v = draw.pick(x, y, eye(), 1); if (v < 0) return;
        const label = figure.labels[figure.label[v]]; latest.current.onPoint({ vertex: v, group: label?.over && !label.group ? label.over : label?.group ?? '', side: label?.side ?? '', metres: figure.base[v * 3 + 1], back: figure.base[v * 3 + 2] < 0.02 });
      });
      draw.onRestored = () => wake.current(); wake.current(); stop = () => { seen.disconnect(); if (raf) cancelAnimationFrame(raf); canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); dots.remove(); };
    }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; wake.current = () => undefined; stop(); };
    // The body is made once; later changes reach it through `latest`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (state === 'none') return pose ? null : <PartList onPoint={onPoint} top={top} />;
  return <View ref={box} testID="tlc-body" accessible accessibilityRole="image" accessibilityLabel={pose ? pose.label : `A standing person seen from the ${back ? 'back' : 'front'}. Touch a place, or choose one from the list below.`} style={StyleSheet.absoluteFill} />;
}
