import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { pngUri } from '../../journeys/athlete/render/png';
import { camera } from '../../journeys/athlete/render/space';
import { still } from '../../journeys/athlete/render/still';
import { useSkin } from '../theme';
import { clipFor, effortOf, momentOf, stillPhase, turnLimits } from './clips';
import { figureFor, rgb } from './figure';
import type { MoverProps } from './mover.contract';
import { canDraw, take, wake, type Seat } from './studio.web';

/** The moving person. Fills its parent. */
export function Mover(props: MoverProps) {
  const { item, playing, phase, turn, warm = 0, beat, hero = false, label } = props;
  const skin = useSkin();
  const canvas = useRef<HTMLCanvasElement>(null);
  const seat = useRef<Seat | null>(null);
  const [plain, setPlain] = useState<string | null>(null);
  const resting = phase === undefined ? stillPhase[item.id] ?? 0.35 : momentOf(item.id, phase);

  useLayoutEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const clip = clipFor(item.id);
    if (!canDraw()) {
      // No WebGL 2: one still picture, drawn on the processor.
      const figure = figureFor(item, skin);
      setPlain(pngUri(still({ ...figure.mesh, data: figure.data }, clip.pose(resting), camera(clip, 1), 360, 360), 360, 360));
      return;
    }
    const pen = node.getContext('2d');
    if (!pen) return;
    const next: Seat = {
      id: item.id, main: item.main, also: item.also, effort: at => effortOf(item.id, at), canvas: node, pen, clip, phase: resting, playing: false, warm, warmNow: warm, heat: rgb(skin.heat), turn, hero,
      visible: false, stale: true, last: 0,
      // The person fades in once drawn, so nothing jumps while the body loads.
      shown: () => { node.style.opacity = '1'; },
    };
    seat.current = next;
    if (turn) turn.limits = turnLimits[item.id];
    const leave = take(next);
    const size = new ResizeObserver(() => {
      const density = Math.min(hero ? 2.5 : 2, window.devicePixelRatio || 1);
      const w = Math.round(node.clientWidth * density), h = Math.round(node.clientHeight * density);
      if (!w || !h || (node.width === w && node.height === h)) return;
      node.width = w; node.height = h;
      next.stale = true;
      wake();
    });
    size.observe(node);
    const sight = new IntersectionObserver(entries => {
      next.visible = entries[entries.length - 1].isIntersecting;
      if (next.visible) { next.stale = true; wake(); }
    }, { rootMargin: '40px' });
    sight.observe(node);
    const turned = () => { next.stale = true; wake(); };
    turn?.watch.add(turned);
    return () => { leave(); size.disconnect(); sight.disconnect(); turn?.watch.delete(turned); seat.current = null; };
    // A new item or skin takes a new seat. Everything else updates the seat below.
  }, [item, skin, turn, hero]);

  useEffect(() => {
    const now = seat.current;
    if (!now) return;
    now.playing = playing;
    now.warm = warm;
    now.onBeat = beat ? amount => beat.setValue(amount) : undefined;
    if (!playing) { now.phase = resting; }
    now.stale = true;
    wake();
  }, [playing, warm, resting, beat, item, skin, turn, hero]);

  return <View accessible accessibilityRole="image" accessibilityLabel={label} pointerEvents="none" style={StyleSheet.absoluteFill}>
    {plain ? <Image accessible={false} source={{ uri: plain }} resizeMode="contain" style={StyleSheet.absoluteFill} />
      : <canvas ref={canvas} aria-hidden style={{ display: 'block', width: '100%', height: '100%', opacity: 0, transition: 'opacity 260ms ease-out' }} />}
  </View>;
}
