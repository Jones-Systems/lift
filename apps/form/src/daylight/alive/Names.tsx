// The muscles at work, named in the clear space beside the large number: red for the main one, blue for one that helps. Each name
// keeps its place while its line follows the muscle on the person.
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { muscles } from '../../movements/data/muscles';
import { movementById } from '../../movements/data/movements';
import type { Muscle } from '../../movements/contract';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import type { Spots } from '../shared/person/MuscleNames';
import { lift, working } from '../shared/tokens';
import { k, sizes } from './tokens';

export const namedFor = (id: string): Muscle[] => { const m = movementById[id]; return m ? [m.main[0], m.also[0] ?? m.main[1]].filter(Boolean) as Muscle[] : []; };
type Point = [number, number];
/** `across` puts them side by side along the foot, for someone lying down. Otherwise they stand under each other. */
export function Names({ id, spots, map, w, h, top, across, onWhite }: { /** Draws the lines in green, where white ones would not show. */ onWhite?: boolean; id: string; spots: Spots; /** From the person's own box to this one. */ map: (p: Point) => Point; w: number; h: number; top: number; across: boolean }) {
  const styles = useStyles(), { calm, c, short, roomy } = useLook(), showing = useShowing(), list = namedFor(id), helps = movementById[id]?.also ?? [], [at, setAt] = useState<Point[]>([]), [wide, setWide] = useState<number[]>([]), turned = useRef(false), [seen] = useState(() => new Animated.Value(calm ? 1 : 0)), high = short ? sizes.nameTight.height : sizes.nameTag.height;
  useEffect(() => { const run = Animated.timing(seen, { toValue: 1, duration: calm ? 1 : k.quick, delay: calm ? 0 : k.cross, useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, seen]);
  useEffect(() => {
    if (!showing) return undefined;
    const look = () => { const now = spots.current?.(list); if (now?.length === list.length && now.every(Boolean)) setAt((was) => (was.length && now.every((p, i) => Math.hypot(p![0] - was[i][0], p![1] - was[i][1]) < 0.4) ? was : (now as Point[]))); };
    look(); const timer = setInterval(look, k.look); return () => clearInterval(timer);
  }, [id, showing, spots]); // eslint-disable-line react-hooks/exhaustive-deps
  const points = at.length === list.length ? at.map(map) : [], swapped = points.length === 2 && (across ? points[0][0] > points[1][0] : points[0][1] > points[1][1] + (turned.current ? -k.nameTurn : k.nameTurn)), order = swapped ? [1, 0] : [0, 1], width = (i: number) => wide[i] ?? k.nameWide;
  // The higher muscle takes the higher name, so the lines never cross. A small move up or down does not swap them.
  useEffect(() => { turned.current = swapped; }, [swapped]);
  const spotOf = (i: number) => { const n = order.indexOf(i); return across ? { left: n ? w - k.nameEdge - width(i) : k.nameEdge, top: h - high - space.s4 } : { left: k.nameEdge, top: top + n * (high + space.s8) }; };
  return <Animated.View pointerEvents="none" testID="names" style={[StyleSheet.absoluteFill, { opacity: seen }]}>
    {points.length ? <Svg width={w} height={h} style={StyleSheet.absoluteFill}>{points.map(([x, y], i) => { const t = spotOf(i), from: Point = across ? [Math.min(t.left + width(i) - high / 2, Math.max(t.left + high / 2, x)), t.top] : [t.left + width(i), t.top + high / 2], d = across ? `M${from[0]} ${from[1]}C${from[0]} ${(from[1] + y) / 2} ${x} ${(from[1] + y) / 2} ${x} ${y}` : `M${from[0]} ${from[1]}C${(from[0] + x) / 2} ${from[1]} ${(from[0] + x) / 2} ${y} ${x} ${y}`; return <Path key={list[i]} d={d} stroke={onWhite ? c.action : c.panel} strokeWidth={k.nameLine} fill="none" />; })}
      {points.map(([x, y], i) => <Circle key={list[i]} cx={x} cy={y} r={k.nameDot} fill={helps.includes(list[i]) ? working.help[1] : working.main[1]} stroke={c.panel} strokeWidth={k.nameLine} />)}</Svg> : null}
    {list.map((m, i) => { const help = helps.includes(m); return <View key={m} accessible accessibilityLabel={`${muscles[m].name}, ${help ? 'helps' : 'does most of the work'}`} onLayout={(e) => { const long = e.nativeEvent.layout.width; setWide((was) => { if (was[i] === long) return was; const next = [...was]; next[i] = long; return next; }); }} style={[styles.tag, short ? sizes.nameTight : sizes.nameTag, lift.low, spotOf(i)]}><View style={[sizes.muscle, { backgroundColor: help ? working.help[1] : working.main[1] }]} /><Txt role={short ? 'caption' : 'meta'} maxFontSizeMultiplier={roomy ? 1.2 : 1} style={styles.word}>{muscles[m].short}</Txt>{help ? <Txt role="caption" tone="soft" maxFontSizeMultiplier={1}>helping</Txt> : null}</View>; })}
  </Animated.View>;
}
const useStyles = makeStyles(({ c, short }) => ({ tag: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: short ? space.s8 : space.s12, backgroundColor: c.panel }, word: { fontWeight: '600' as const } }));
