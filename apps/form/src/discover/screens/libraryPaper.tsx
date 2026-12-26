import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { native } from '../paper/motion';
import { useCalm, useSkin } from '../theme';
import { l, size } from './library.tokens';

const f = (v: number) => v.toFixed(1);
/** A neatly cut piece `w` by `h`: near-straight edges and four soft corners, no two quite alike. */
function cutPiece(w: number, h: number, flip?: boolean) {
  const round = Math.min(h * 0.4, w * 0.4, 22), give = Math.min(3, 1 + h / 70);
  const corner = [round, round * 0.82, round * 1.06, round * 0.9];
  const x = (v: number) => f(flip ? w - v : v), y = f;
  const [a, b, c, d] = corner;
  return `M${x(a)} ${y(give * 0.7)}Q${x(w * 0.4)} ${y(0)} ${x(w - b)} ${y(give)}Q${x(w)} ${y(give)} ${x(w - 0.4)} ${y(give + b)}`
    + `L${x(w - give * 0.8)} ${y(h - c)}Q${x(w - give)} ${y(h - 0.5)} ${x(w - c)} ${y(h - 0.3)}Q${x(w * 0.55)} ${y(h - give)} ${x(d)} ${y(h - give * 0.6)}`
    + `Q${x(give * 0.6)} ${y(h - give)} ${x(give * 0.5)} ${y(h - d)}L${x(0.3)} ${y(a + give)}Q${x(0)} ${y(give * 0.6)} ${x(a)} ${y(give * 0.7)}Z`;
}
/** A strip of paper that fills whatever it sits behind. Cut to its measured size, so a taller one is no wavier. */
export function Strip({ color, shadow, flip, edge, style }: { color: string; shadow?: boolean; flip?: boolean; /** Draws the edge too, to show where the keyboard is. */ edge?: string; style?: StyleProp<ViewStyle> }) {
  const { shade } = useSkin();
  const [box, setBox] = useState<{ w: number; h: number }>(size.strip);
  const piece = useMemo(() => cutPiece(box.w, box.h - (shadow ? size.under : 0), flip), [box, shadow, flip]);
  return <View pointerEvents="none" style={[l.cover, style]}
    onLayout={({ nativeEvent: { layout: { width: w, height: h } } }) => setBox(now => !w || !h || (Math.abs(now.w - w) < 1 && Math.abs(now.h - h) < 1) ? now : { w, h })}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${box.w} ${box.h}`} preserveAspectRatio="none">
      {shadow && <Path d={piece} fill={shade} transform={`translate(0 ${size.under})`} />}
      <Path d={piece} fill={color} />
      {!!edge && <Path d={piece} fill="none" stroke={edge} strokeWidth={4} />}
    </Svg>
  </View>;
}

type Point = [number, number];
/** Joins points with soft curves, the way scissors turn. */
function snip(points: Point[]) {
  let path = '';
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i], [nx, ny] = points[i + 1];
    path += `Q${f(x)} ${f(y)} ${f((x + nx) / 2)} ${f((y + ny) / 2)}`;
  }
  return path;
}
/** A sheet of paper `w` by `h` with an uneven bottom edge. With `side`, both sides are cut by hand too. */
export function cutSheet(w: number, h: number, side = 0) {
  const low = (x: number) => h - 7 + 4.2 * Math.sin(x / 41) + 2.2 * Math.sin(x / 16 + 1);
  const count = Math.max(4, Math.round(w / 22));
  const bottom = Array.from({ length: count + 1 }, (_, i): Point => { const x = w * (1 - i / count); return [x, low(x)]; });
  if (!side) return `M0 0H${f(w)}V${f(low(w))}${snip(bottom)}L0 ${f(low(0))}Z`;
  const wander = (y: number) => side * (0.5 * Math.sin(y / 23) + 0.3 * Math.sin(y / 9 + 2));
  const down = Math.max(5, Math.round(h / 12));
  const right = Array.from({ length: down + 1 }, (_, i): Point => { const y = i / down * h; return [w + side + wander(y), y]; });
  const left = right.map(([, y]): Point => [-side + wander(y + 40), y]).reverse();
  return `M${f(right[0][0])} 0${snip(right)}L${f(w)} ${f(low(w))}${snip(bottom)}L0 ${f(low(0))}L${f(left[0][0])} ${f(left[0][1])}${snip(left)}L${f(-side)} 0Z`;
}

/**
 * Colour behind the top of the page. A new colour is a new sheet of paper: it slides across, cut edge first,
 * from the side the person picked it from.
 */
export function Flood({ color, w, h, from }: { color: string; w: number; h: number; /** 1 from the right, -1 from the left. */ from: number }) {
  const calm = useCalm();
  const { shade } = useSkin();
  const slide = useRef(new Animated.Value(0)).current;
  const [sheets, setSheets] = useState({ under: color, over: color });
  useLayoutEffect(() => {
    if (color === sheets.over) return;
    setSheets(now => ({ under: now.over, over: color }));
    if (calm) { slide.setValue(0); return; }
    slide.setValue(from);
    const move = Animated.spring(slide, { toValue: 0, stiffness: 190, damping: 27, mass: 0.9, overshootClamping: true, useNativeDriver: native, isInteraction: false });
    move.start(({ finished }) => { if (finished) setSheets(now => ({ ...now, under: now.over })); });
    return undefined;
  }, [color]);
  const still = useMemo(() => cutSheet(w, h), [w, h]);
  const moving = useMemo(() => cutSheet(w, h, 14), [w, h]);
  const reach = w + size.edge * 3;
  if (!w || !h) return null;
  return <>
    <Svg pointerEvents="none" style={l.flood} width={w} height={h + 5}>
      <Path d={still} fill={shade} transform="translate(0 3.5)" />
      <Path d={still} fill={sheets.under} />
    </Svg>
    <Animated.View pointerEvents="none" style={[l.flood, { transform: [{ translateX: slide.interpolate({ inputRange: [-1, 1], outputRange: [-reach, reach] }) }] }]}>
      <Svg width={w + 40} height={h} viewBox={`-20 0 ${w + 40} ${h}`} style={l.sliding}><Path d={moving} fill={sheets.over} /></Svg>
    </Animated.View>
  </>;
}
