// The names of the muscles at work, beside a large person, each with a line that follows its muscle. Lay it over the person's own box.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Muscle } from '../../../movements/contract';
import { muscles } from '../../../movements/data/muscles';
import { Tap, Txt } from '../../../whole/kit';
import { makeStyles, space, useLook } from '../../../whole/look';
import { useShowing } from '../../../whole/place';
import { lift, names as n, working } from '../tokens';

/** Filled in by `Mover`: where each muscle is on the screen right now. */
export type Spots = RefObject<((list: readonly Muscle[]) => ([x: number, y: number] | null)[] | null) | null>;
type Held = { left: boolean; y: number };
/** Each name stands still at the side while its line follows the muscle. A tap shows that muscle alone. */
export function MuscleNames({ spots, list, w, h, foot, head = 0, up = 0, focus, onFocus, aside = 0, helping = [] }: { /** With `up`: the room a button takes in the top right corner. The name over a bent head then stands beside it. */ aside?: number; /** The ones that only help, in blue. */ helping?: readonly Muscle[]; /** Lifts the names, where a bent body would have its face behind one. */ up?: number; /** Keeps the names below something at the top. */ head?: number; spots: Spots; list: readonly Muscle[]; w: number; h: number; foot: number; focus: Muscle | null; onFocus: (m: Muscle | null) => void }) {
  const styles = useStyles(), { c } = useLook(), showing = useShowing(), [at, setAt] = useState<([number, number] | null)[]>([]), held = useRef<Held[]>([]), [wide, setWide] = useState<number[]>([]);
  useEffect(() => { held.current = []; setAt([]); }, [list]);
  useEffect(() => {
    if (!showing) return undefined;
    const look = () => { const next = spots.current?.(list); if (next?.length === list.length) setAt((was) => (was.length && next.every((p, i) => p && was[i] && Math.hypot(p[0] - was[i]![0], p[1] - was[i]![1]) < 0.4) ? was : next)); };
    look(); const timer = setInterval(look, n.tick); return () => clearInterval(timer);
  }, [list, showing, spots]);
  // They come in once the person has moved over to the new movement.
  const { calm } = useLook(), [seen] = useState(() => new Animated.Value(calm ? 1 : 0)); useEffect(() => { const run = Animated.timing(seen, { toValue: 1, duration: calm ? 1 : n.comes, delay: calm ? 0 : n.waits, useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, seen]);
  if (!at.length || at.some((p) => !p)) return null;
  const tint = (m: Muscle) => (helping.includes(m) ? working.help[1] : working.main[1]);
  const corner = aside > 0 && up > 0, edge = (left: boolean) => n.tagRoom + (corner && !left ? aside : 0);
  const points = at as [number, number][], low = h - n.tagFoot - foot, fitted = (y: number) => Math.max(head + space.s8 + n.tagHigh / 2, Math.min(low, y));
  // Whoever is further left gets the left side. A name moves only when its muscle has gone far.
  const firstLeft = points.length < 2 ? points[0][0] < w / 2 : points[0][0] <= points[1][0];
  points.forEach((p, i) => { const left = i ? !firstLeft : firstLeft, y = corner && !left ? n.tagHigh / 2 + space.s4 : fitted(p[1] - (left ? n.tagRise * 0.4 : n.tagRise) - up), was = held.current[i]; if (!was || Math.abs(was.y - y) > n.tagJump || (was.left !== left && Math.abs(points[0][0] - (points[1]?.[0] ?? w / 2)) > n.swipe)) held.current[i] = { left, y }; });
  if (points.length === 2 && held.current[0].left === held.current[1].left) held.current[1] = { ...held.current[1], left: !held.current[0].left };
  return <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { opacity: seen }]} testID="muscle-names">
    <Svg pointerEvents="none" width={w} height={h} style={StyleSheet.absoluteFill}>{points.map(([x, y], i) => { const t = held.current[i], from = t.left ? n.tagRoom + (wide[i] ?? 90) : w - edge(false) - (wide[i] ?? 90), bend = (x - from) * 0.5, faint = focus && focus !== list[i]; return <Path key={`l${list[i]}`} d={`M${from} ${t.y}C${from + bend} ${t.y} ${x - bend} ${y} ${x} ${y}`} stroke={c.panel} strokeWidth={n.lead} strokeOpacity={faint ? 0.4 : 1} fill="none" />; })}
      {points.map(([x, y], i) => <Circle key={`d${list[i]}`} cx={x} cy={y} r={n.dot} fill={tint(list[i])} stroke={c.panel} strokeWidth={n.lead} />)}</Svg>
    {list.map((m, i) => { const helps = helping.includes(m), t = held.current[i], on = focus === m; return <View key={m} onLayout={(e) => { const long = e.nativeEvent.layout.width; setWide((was) => { if (was[i] === long) return was; const next = [...was]; next[i] = long; return next; }); }} style={[styles.tagSpot, t.left ? { left: n.tagRoom } : { right: edge(false) }, { top: t.y - n.tagHigh / 2 }]}>
      <Tap testID={`muscle-${m}`} label={`${muscles[m].name}, ${helps ? 'helps' : 'does most of the work'}. Show this muscle alone`} chosen={on} onPress={() => onFocus(on ? null : m)} style={[styles.tag, lift.low, on && styles.tagOn]}><View style={[styles.tagMark, { backgroundColor: tint(m) }]} /><Txt role="meta" tone={on ? 'onAction' : 'ink'} maxFontSizeMultiplier={1} style={styles.tagWords}>{muscles[m].short}</Txt>{helps ? <Txt role="caption" tone={on ? 'onAction' : 'soft'} maxFontSizeMultiplier={1}>helping</Txt> : null}</Tap></View>; })}
  </Animated.View>;
}
const useStyles = makeStyles(({ c }) => ({
  tagSpot: { position: 'absolute' }, tag: { ...n.tag, backgroundColor: c.panel, paddingHorizontal: space.s12, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, tagMark: n.mark, tagOn: { backgroundColor: c.ink }, tagWords: { fontWeight: '600' as const },
}));
