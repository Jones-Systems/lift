// The 3D person, live. It shows a movement twice and then stands still; a tap shows it again and a sideways drag turns it.
import { Asset } from 'expo-asset';
import { createElement, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import type { FigureProps } from './Figure';
import { moveOf } from './data';
import { studio, type Host, type Studio } from './engine';
import { Icon, T, useCalm } from './text';
import { c, z } from './tokens';

export type { FigureProps } from './Figure';
const FILE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri, TURN = 0.011, DRAG = 6, REPS = 2;
const box = { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' } as const;

export function Figure(props: FigureProps) {
  const { move, ground, at = 0, auto, tap = true, zoom, yaw, rise, shift, style, testID, onTap, hint } = props, calm = useCalm();
  const canvas = useRef<HTMLCanvasElement | null>(null), host = useRef<Host | null>(null), room = useRef<Studio | null>(null), [state, setState] = useState<'wait' | 'ready' | 'none'>('wait'), [moving, setMoving] = useState(false);
  const latest = useRef(props); latest.current = props;
  useEffect(() => {
    let gone = false; const el = canvas.current; if (!el) return undefined; let watch: ResizeObserver | null = null;
    studio(FILE).then((s) => {
      if (gone) return; const h: Host = { canvas: el, props: latest.current, yaw: 0, from: 0, left: 0, onStop: () => { if (!gone) setMoving(false); } };
      room.current = s; host.current = h; s.add(h); setState('ready'); watch = new ResizeObserver(() => { if (!h.left) s.update(h); }); watch.observe(el);
    }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; watch?.disconnect(); if (host.current) room.current?.remove(host.current); host.current = null; };
  }, []);
  const show = () => { const h = host.current, s = room.current; if (!h || !s) return; if (moving) { s.stop(h); h.left = 0; return; } setMoving(true); s.play(h, REPS); };
  useEffect(() => { const h = host.current; if (!h || state !== 'ready') return; h.props = latest.current; h.yaw = 0; h.left = 0; room.current?.update(h); }, [state, move, ground, at, zoom, yaw, rise, shift]);
  useEffect(() => { if (state !== 'ready' || !auto || calm) return undefined; const id = setTimeout(show, 500); return () => clearTimeout(id); /* Runs once per movement. */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, auto, calm, move]);
  const press = useRef<{ x: number; last: number; turned: boolean } | null>(null), can = tap || !!onTap, act = onTap ?? show, name = moveOf(move).name.toLowerCase();
  const surface = createElement('canvas', {
    ref: canvas, role: can ? 'button' : 'img', tabIndex: can ? 0 : undefined, 'aria-label': props.label ?? (can ? `3D figure doing a ${name}. ${moving ? 'Stop' : 'Show the movement'}` : `3D figure doing a ${name}`), 'data-testid': testID, style: { ...box, cursor: can ? 'pointer' : 'default' },
    onKeyDown: (e: KeyboardEvent) => { if (can && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(); } },
    onPointerDown: (e: PointerEvent) => { press.current = { x: e.clientX, last: e.clientX, turned: false }; canvas.current?.setPointerCapture(e.pointerId); },
    onPointerMove: (e: PointerEvent) => { const p = press.current, h = host.current; if (!p || !h || !can) return; if (Math.abs(e.clientX - p.x) > DRAG) p.turned = true; if (p.turned) room.current?.turn(h, -(e.clientX - p.last) * TURN); p.last = e.clientX; },
    onPointerUp: () => { const p = press.current; press.current = null; if (p && !p.turned && can) act(); }, onPointerCancel: () => { press.current = null; },
  });
  return (
    <View style={[{ backgroundColor: ground, overflow: 'hidden' }, style]}>
      {state === 'none' ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: z.n12 }}><T k="note" quiet center>The written cues tell you everything you need.</T></View> : surface}
      {hint && state === 'ready' ? <View pointerEvents="none" style={{ position: 'absolute', right: z.n12, bottom: z.n10, flexDirection: 'row', alignItems: 'center', gap: z.n6, backgroundColor: c.glass, borderRadius: z.n22, paddingHorizontal: z.n14, paddingVertical: z.n8 }}><Icon name={moving ? 'pause' : 'play'} size={16} color={c.accent} /><T k="note" color={c.accent}>{moving ? 'Stop' : 'Show me'}</T></View> : null}
    </View>
  );
}
