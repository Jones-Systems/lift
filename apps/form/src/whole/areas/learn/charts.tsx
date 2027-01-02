// Bars, a line, and a very small line. One green, no boxes. Tap or slide along a chart to read one part of it.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, View } from 'react-native';
import Svg, { Circle, Line as Rule, Path } from 'react-native-svg';
import { Tap, Txt } from '../../kit';
import { makeStyles, motion, size, space, useLook, wordsWide } from '../../look';
import { sizes } from './tokens';

export type Point = { key: string; label: string; /** Said when it is read. */ long: string; value: number; /** Short words for the value, above a bar. */ figure?: string };
type ChartProps = { points: readonly Point[]; picked: string | null; onPick: (key: string | null) => void; say: (value: number) => string; label: string };

/** Grows in once whenever it shows something new. With less motion it is simply there. */
function useGrow() {
  const { calm } = useLook(), [at] = useState(() => new Animated.Value(calm ? 1 : 0));
  useEffect(() => { if (calm) { at.setValue(1); return undefined; } const run = Animated.timing(at, { toValue: 1, duration: motion.move, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm]);
  return at;
}
/** Even places side by side: each can be tapped, and a finger can slide across them all. */
function Slots({ points, picked, onPick, say, label, gap, children }: ChartProps & { gap: number; children?: (point: Point, index: number) => ReactNode }) {
  const styles = useStyles(), wide = useRef(1), left = useRef(0), now = useRef({ points, onPick }); now.current = { points, onPick };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => { const all = now.current.points, i = Math.floor(((g.moveX - left.current) / wide.current) * all.length), hit = all[Math.min(all.length - 1, Math.max(0, i))]; if (hit) now.current.onPick(hit.key); },
  })).current, box = useRef<View>(null);
  return <View ref={box} accessibilityLabel={label} onLayout={(e) => { wide.current = Math.max(1, e.nativeEvent.layout.width); box.current?.measureInWindow?.((x) => { left.current = x; }); }} {...pan.panHandlers} style={[styles.slots, { gap }]}>
    {points.map((p, i) => <Tap key={p.key} testID={`point-${i}`} label={`${p.long}, ${say(p.value)}`} chosen={p.key === picked} onPress={() => onPick(p.key === picked ? null : p.key)} down={null} style={styles.slot}>{children?.(p, i) ?? <View />}</Tap>)}
  </View>;
}
/** Words under a chart. Long rows keep only some of them, and always the last. */
function Under({ points, picked, gap }: { points: readonly Point[]; picked: string | null; gap: number }) {
  const styles = useStyles(), { scale, width } = useLook(), at = points.findIndex((p) => p.key === picked);
  // Only as many words as fit side by side.
  const room = Math.floor((width - size.gutter * 2 - sizes.scaleWords.width) / (Math.max(...points.map((p) => wordsWide(p.label, Math.min(scale, 1.4), 7))) + space.s12)), every = Math.ceil(points.length / Math.max(2, Math.min(7, room)));
  return <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.under, { gap }]}>{points.map((p, i) => {
    const shown = at < 0 ? (points.length - 1 - i) % every === 0 : i === at || ((points.length - 1 - i) % every === 0 && Math.abs(i - at) >= every);
    return <View key={p.key} style={[styles.word, every > 1 && (i === 0 ? styles.wordFirst : i === points.length - 1 ? styles.wordLast : null)]}><Txt role="caption" tone={i === at ? 'ink' : 'soft'} numberOfLines={1} style={styles.free} maxFontSizeMultiplier={1.4}>{shown ? p.label : ' '}</Txt></View>;
  })}</View>;
}

export function Bars(props: ChartProps) {
  const { points, picked } = props, styles = useStyles(), { roomy, short } = useLook(), grow = useGrow(), top = Math.max(1, ...points.map((p) => p.value)), gap = points.length > 7 ? sizes.barGapTight.gap : sizes.barGap.gap, figures = !roomy && points.length <= 7;
  return <View style={styles.chart}><View style={[styles.plot, short && styles.plotShort]}>
    <View pointerEvents="none" style={styles.floor} />
    <Slots {...props} gap={gap}>{(p) => <View style={styles.well}>
      {figures && p.value ? <Txt role="caption" digits tone={p.key === picked ? 'ink' : 'soft'} numberOfLines={1} style={styles.free}>{p.figure}</Txt> : null}
      <Animated.View style={[styles.bar, picked !== null && p.key !== picked && styles.barQuiet, !p.value && styles.barNone, { height: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', p.value ? `${Math.max(3, (p.value / top) * (figures ? 84 : 100))}%` : '0%'] }) }]} />
    </View>}</Slots></View><Under points={points} picked={picked} gap={gap} /></View>;
}

/** A line with a dot for each time. `from` is the lowest value shown; without it the line fills the height. */
export function Line({ from, ends, ...props }: ChartProps & { from?: number; /** Words for the top and bottom guide. */ ends?: [high: string, low: string] }) {
  const { points, picked } = props, styles = useStyles(), { c, short } = useLook(), grow = useGrow(), [wide, setWide] = useState(0), high = short ? sizes.plotShort.height : sizes.plot.height, { pad, dot, picked: big, stroke, ring, guide } = sizes.line;
  const most = Math.max(...points.map((p) => p.value)), least = from ?? Math.min(...points.map((p) => p.value)), span = most - least || 1, each = wide / points.length;
  const at = useMemo(() => points.map((p, i) => [each * (i + 0.5), pad + (1 - (p.value - least) / span) * (high - pad * 2)] as const), [points, each, least, span, high, pad]);
  const path = at.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' '), on = points.findIndex((p) => p.key === picked), few = points.length <= 16;
  return <View style={styles.chart}><View style={styles.lineRow}><View style={[styles.plot, styles.grow, short && styles.plotShort]} onLayout={(e) => setWide(e.nativeEvent.layout.width)}>
    {wide ? <Animated.View pointerEvents="none" aria-hidden style={[styles.ink, { width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}><Svg width={wide} height={high}>
      {[pad, high - pad].map((y) => <Rule key={y} x1={0} x2={wide} y1={y} y2={y} stroke={c.line} strokeWidth={guide} />)}
      {at.length > 1 ? <><Path d={`${path} L${at.at(-1)![0]} ${high - pad} L${at[0][0]} ${high - pad} Z`} fill={c.stage} opacity={0.7} /><Path d={path} stroke={c.action} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" fill="none" /></> : null}
      {on >= 0 ? <Rule x1={at[on][0]} x2={at[on][0]} y1={pad} y2={high - pad} stroke={c.soft} strokeWidth={guide} /> : null}
      {at.map(([x, y], i) => (i === on ? <Circle key={i} cx={x} cy={y} r={big} fill={c.action} stroke={c.page} strokeWidth={ring} /> : few || i === at.length - 1 ? <Circle key={i} cx={x} cy={y} r={dot} fill={c.action} /> : null))}
    </Svg></Animated.View> : null}
    <Slots {...props} gap={0} />
  </View>{ends ? <View aria-hidden style={styles.ends}><Txt role="caption" tone="soft" digits numberOfLines={1} style={styles.free}>{ends[0]}</Txt><Txt role="caption" tone="soft" digits numberOfLines={1} style={styles.free}>{ends[1]}</Txt></View> : null}</View><View style={ends && styles.underEnds}><Under points={points} picked={picked} gap={0} /></View></View>;
}

/** The shape of a few numbers, beside words that say them. */
export function Spark({ values }: { values: readonly number[] }) {
  const { c } = useLook(), { width, height, stroke, dot } = sizes.spark; if (values.length < 2) return null;
  const low = Math.min(...values), span = Math.max(...values) - low, at = values.map((v, i) => [dot + (i / (values.length - 1)) * (width - dot * 2), span ? dot + (1 - (v - low) / span) * (height - dot * 2) : height / 2] as const);
  return <View aria-hidden pointerEvents="none"><Svg width={width} height={height}><Path d={at.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')} stroke={c.action} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" fill="none" /><Circle cx={at.at(-1)![0]} cy={at.at(-1)![1]} r={dot} fill={c.action} /></Svg></View>;
}

const useStyles = makeStyles(({ c }) => ({
  chart: { gap: space.s8 }, plot: { ...sizes.plot }, plotShort: { ...sizes.plotShort }, grow: { flex: 1, minWidth: 0 }, lineRow: { flexDirection: 'row', gap: space.s8 }, ink: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: size.line, backgroundColor: c.line }, slots: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' }, slot: { flex: 1, minWidth: 0 },
  well: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', gap: space.s4 }, bar: { width: '100%', ...sizes.barWide, ...sizes.bar, backgroundColor: c.action }, barQuiet: { backgroundColor: c.stageDeep }, barNone: { height: 0 },
  under: { flexDirection: 'row' }, word: { flex: 1, minWidth: 0, alignItems: 'center', overflow: 'visible' }, wordFirst: { alignItems: 'flex-start' }, wordLast: { alignItems: 'flex-end' }, free: { overflow: 'visible', whiteSpace: 'nowrap' } as object, ends: { ...sizes.scaleWords, justifyContent: 'space-between' }, underEnds: { paddingRight: sizes.scaleWords.width + space.s8 },
}));
