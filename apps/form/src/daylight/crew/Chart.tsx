// Charts with one color: a block for every workout stacked into its day or week, and a line for one movement over time. Tap to read a number.
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Line as Rule, Path } from 'react-native-svg';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { box, chart } from './tokens';

export type Column = { key: string; label: string; long: string; parts: { key: string; value: number }[] };
const sum = (c: Column) => c.parts.reduce((n, p) => n + p.value, 0);
export function Blocks({ columns, say, total, span }: { columns: readonly Column[]; say: (n: number) => string; /** Everything in view, added up. */ total: string; span: string }) {
  const styles = useStyles(), { c, calm, roomy } = useLook(), [pick, setPick] = useState<string | null>(null), [at] = useState(() => new Animated.Value(calm ? 1 : 0)), on = columns.find((x) => x.key === pick), most = Math.max(1, ...columns.map(sum)), every = Math.ceil(columns.length / (roomy ? 3 : 7)), last = columns.length - 1;
  useEffect(() => { const run = Animated.timing(at, { toValue: 1, duration: calm ? 1 : 520, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm]);
  return <View style={styles.chart}><View accessibilityLiveRegion="polite"><Txt role="stat" digits testID="total" numberOfLines={1} adjustsFontSizeToFit>{on ? say(sum(on)) : total}</Txt><Txt tone="soft">{on ? on.long : span}</Txt></View>
    <View style={styles.cols}>{columns.map((x, i) => <Tap key={x.key} testID={`col-${i}`} chosen={x.key === pick} label={`${x.long}, ${say(sum(x))}`} onPress={() => setPick(x.key === pick ? null : x.key)} style={styles.col}>
      <View style={styles.well}><Animated.View style={[styles.stack, { height: at.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${(sum(x) / most) * 100}%`] }) }]}>{x.parts.filter((p) => p.value).map(({ key, value: tall }, n) => <View key={key} style={[styles.block, { flex: tall, backgroundColor: x.key === pick || (!pick && i === last && columns.length !== 7) ? c.ink : chart.bar, opacity: pick && pick !== x.key ? 0.45 : 1 }, n === 0 && styles.low]} />).reverse()}</Animated.View>{sum(x) ? null : <View style={styles.zero} />}</View>
      <Txt role="caption" tone={x.key === pick ? 'ink' : 'soft'} numberOfLines={1} style={styles.label}>{(last - i) % every === 0 ? x.label : ' '}</Txt></Tap>)}</View></View>;
}
/** A small line beside a movement. It has no numbers, so it carries no meaning on its own. */
export function Spark({ values }: { values: readonly number[] }) {
  const { c } = useLook(), low = Math.min(...values), high = Math.max(...values), w = box.spark, h = box.sparkTall, at = values.map((v, i) => [box.dot + (i / Math.max(1, values.length - 1)) * (w - box.dot * 2), high === low ? h / 2 : h - box.dot - ((v - low) / (high - low)) * (h - box.dot * 2)] as const), end = at[at.length - 1]; if (!end) return null;
  return <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Svg width={w} height={h}>{at.length > 1 ? <Path d={`M${at.map((p) => p.join(' ')).join('L')}`} stroke={chart.bar} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}<Circle cx={end[0]} cy={end[1]} r={box.dot} fill={c.action} /></Svg></View>;
}
export function TrendLine({ points, say, about, least = 0 }: { points: readonly { key: string; label: string; value: number }[]; say: (n: number) => string; about: string; /** The chart covers at least this much, so a small change looks small. */ least?: number }) {
  const styles = useStyles(), { c } = useLook(), [wide, setWide] = useState(0), [pick, setPick] = useState(points.length - 1), i = Math.min(pick, points.length - 1), high = Math.max(...points.map((p) => p.value)), low = Math.min(high - least, ...points.map((p) => p.value)), pad = box.dotOn + 3, h = box.chart, at = points.map((p, n) => ({ x: pad + (n / Math.max(1, points.length - 1)) * (wide - pad * 2), y: high === low ? h / 2 : h - pad - ((p.value - low) / (high - low)) * (h - pad * 2) }));
  return <View style={styles.chart}><View accessibilityLiveRegion="polite"><Txt role="stat" digits>{say(points[i].value)}</Txt><Txt tone="soft">{`${about}, ${points[i].label}`}</Txt></View>
    <View onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={styles.line}>{wide ? <Svg width={wide} height={h} style={styles.svg}><Rule x1={at[i].x} x2={at[i].x} y1={0} y2={h} stroke={c.line} strokeWidth={2} /><Path d={`M${at.map((p) => `${p.x} ${p.y}`).join('L')}`} stroke={chart.bar} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />{at.map((p, n) => <Circle key={points[n].key} cx={p.x} cy={p.y} r={n === i ? box.dotOn : box.dot} fill={n === i ? c.ink : chart.bar} stroke={c.panel} strokeWidth={2} />)}</Svg> : null}
      <View style={styles.hits}>{points.map((p, n) => <Tap key={p.key} testID={`point-${n}`} chosen={n === i} label={`${p.label}, ${say(p.value)}`} onPress={() => setPick(n)} style={styles.hit} down={null}><View /></Tap>)}</View></View>
    <View style={styles.ends}><Txt role="caption" tone="soft">{points[0].label}</Txt><Txt role="caption" tone="soft">{points[points.length - 1].label}</Txt></View></View>;
}
const useStyles = makeStyles(({ c }) => ({
  chart: { gap: space.s12 }, cols: { flexDirection: 'row', gap: space.s4 }, col: { flex: 1, minWidth: 0, gap: space.s4, alignItems: 'center' }, well: { height: box.chart, width: '100%', maxWidth: box.labelRoom / 2, justifyContent: 'flex-end' }, stack: { gap: box.block, justifyContent: 'flex-end' }, block: { borderRadius: box.barRound, minHeight: box.still }, low: {}, zero: { height: box.still, borderRadius: box.thin, backgroundColor: c.line },
  label: { textAlign: 'center' as const, overflow: 'visible' as const, marginHorizontal: -space.s12 },
  line: { height: box.chart }, svg: { position: 'absolute' }, hits: { flex: 1, flexDirection: 'row' }, hit: { flex: 1 }, ends: { flexDirection: 'row', justifyContent: 'space-between' },
}));
