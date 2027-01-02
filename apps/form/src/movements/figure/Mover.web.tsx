import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Asset } from 'expo-asset';
import { camera } from './athlete/space';
import { wardrobe } from './body/cast';
import { stills } from './body/stills';
import { clipFor, effortOf, momentOf, stillPhase, turnLimits } from './clips';
import './draw.web';
import { rgb } from './figure';
import { HEAT, type MoverProps } from './mover.contract';
import { canDraw, muscleAt, spotsOf, take, wake, type Seat } from './studio.web';

/** How much of a picture's height one metre takes up. */
const scaleOf = (view: Float32Array) => Math.hypot(view[1], view[5], view[9]);

/** The moving person. Fills its parent. A small still of the same person holds the place until the first drawing is ready. */
export function Mover(props: MoverProps) {
  const { item, playing, phase, turn, warm = 0, heat = HEAT, glide = false, focus = null, pick, spots, beat, hero = false, label } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useRef<HTMLImageElement>(null);
  const seat = useRef<Seat | null>(null), before = useRef<Seat | null>(null);
  const clearest = stillPhase[item.id] ?? 0.35;
  const resting = phase === undefined ? clearest : momentOf(item.id, phase);
  // The still nearest to where the drawing begins: the same picture for a pause at the start or at the clearest moment.
  const moves = canDraw(), pair = stills[item.id];
  const fits = pair?.[resting < clearest / 2 ? 1 : 0];
  const picture = fits !== undefined ? Asset.fromModule(fits).uri : null;

  useLayoutEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const clip = clipFor(item.id);
    let next: Seat | null = null;
    const pen = moves ? node.getContext('2d') : null;
    if (pen) {
      next = {
        id: item.id, main: item.main, also: item.also, steady: item.steady, focus, effort: at => effortOf(item.id, at), canvas: node, pen, clip, phase: resting, playing: false, warm, warmNow: warm, heat: rgb(heat), turn, hero,
        visible: false, stale: true, last: 0,
        // The drawing takes the still's place at once. Nobody ever waits for a person to fade in.
        shown: () => {
          const held = still.current;
          node.style.opacity = '1';
          if (held) held.style.visibility = 'hidden';
        },
      };
      // The same person moves over from what they were doing, unless someone holds the picture still.
      const last = before.current; if (hero && (playing || glide) && wardrobe.drawn && last?.shot && last.id !== item.id) { next.from = last.shot; next.over = 0; next.warmNow = warm; next.phase = phase === undefined ? 0 : resting; }
      if (turn) turn.limits = turnLimits[item.id];
    }
    seat.current = next;
    const leave = next ? take(next) : undefined;
    const size = new ResizeObserver(() => {
      const wide = node.clientWidth, high = node.clientHeight, held = still.current;
      if (!wide || !high) return;
      if (held) {
        // The still was drawn on a square. Here it is made to line up with the drawing on a box of any shape.
        const side = high * scaleOf(camera(clip, wide / high)) / scaleOf(camera(clip, 1));
        Object.assign(held.style, { width: `${side}px`, height: `${side}px`, left: `${(wide - side) / 2}px`, top: `${(high - side) / 2}px` });
      }
      if (!next) return;
      const density = Math.min(hero ? 2.5 : 2, window.devicePixelRatio || 1);
      const w = Math.round(wide * density), h = Math.round(high * density);
      if (node.width === w && node.height === h) return;
      // A new size clears the canvas. What was drawn stays, at the new height, until the next drawing takes its place.
      const old = node.style.opacity === '1' && node.width && node.height ? document.createElement('canvas') : null;
      if (old) { old.width = node.width; old.height = node.height; old.getContext('2d')?.drawImage(node, 0, 0); }
      node.width = w; node.height = h;
      if (old) { const across = old.width * h / old.height; next.pen.drawImage(old, (w - across) / 2, 0, across, h); }
      next.stale = true;
      wake();
    });
    size.observe(node);
    const sight = new IntersectionObserver(entries => {
      if (!next) return;
      next.visible = entries[entries.length - 1].isIntersecting;
      if (next.visible) { next.stale = true; wake(); }
    }, { rootMargin: '40px' });
    sight.observe(node);
    const turned = () => { if (next) { next.stale = true; wake(); } };
    turn?.watch.add(turned);
    return () => { leave?.(); size.disconnect(); sight.disconnect(); turn?.watch.delete(turned); before.current = seat.current; seat.current = null; };
    // A new item or color takes a new seat. Everything else updates the seat below.
  }, [item, heat, turn, hero]);

  useEffect(() => {
    const now = seat.current;
    if (!now) return;
    now.playing = playing;
    now.warm = warm;
    now.focus = focus;
    now.onBeat = beat ? amount => beat.setValue(amount) : undefined;
    if (!playing) { now.phase = resting; }
    now.stale = true;
    wake();
  }, [playing, warm, focus, resting, beat, item, heat, turn, hero]);

  // The page decides what a tap means. It asks here which muscle was under it.
  useEffect(() => {
    if (!pick) return;
    pick.current = (x, y) => seat.current ? muscleAt(seat.current, x, y) : null;
    return () => { pick.current = null; };
  }, [pick]);
  useEffect(() => {
    if (!spots) return;
    spots.current = muscles => seat.current ? spotsOf(seat.current, muscles) : null;
    return () => { spots.current = null; };
  }, [spots]);

  return <View accessible accessibilityRole="image" accessibilityLabel={label} pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
    {picture && <img ref={still} src={picture} alt="" aria-hidden draggable={false} loading={hero ? 'eager' : 'lazy'} style={{ position: 'absolute' }} />}
    <canvas ref={canvas} aria-hidden style={{ position: 'relative', display: 'block', width: '100%', height: '100%', opacity: 0 }} />
  </View>;
}
