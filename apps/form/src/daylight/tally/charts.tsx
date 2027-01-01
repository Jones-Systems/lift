// Plain charts in one green. Tapping a part of one says what it is.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { chart } from '../shared/tokens';
import { Steady } from './parts';
import { sizes } from './tokens';
import type { Column } from './sums';

export function Columns({ list, picked, onPick, say }: { list: readonly Column[]; picked: number | null; onPick: (i: number | null) => void; say: (n: number) => string }) {
  const styles = useStyles(), { narrow, roomy } = useLook(), top = Math.max(1, ...list.map((x) => x.value)), every = Math.ceil(list.length / (narrow || roomy ? 5 : 7)), named = (i: number) => (list.length - 1 - i) % every === 0;
  return <View accessibilityRole="radiogroup" accessibilityLabel="Over time" style={styles.columns}>{list.map((x, i) => { const on = picked === i, quiet = picked !== null && !on; return <Tap key={x.key} role="radio" chosen={on} testID={`column-${i}`} label={`${x.long}, ${say(x.value)}`} onPress={() => onPick(on ? null : i)} style={styles.column}>
    <View style={styles.rail}><View style={[styles.fill, { height: Math.max(sizes.barLeast, (x.value / top) * sizes.bars.height) }, !x.value && styles.none, i === list.length - 1 && styles.now, quiet && styles.quiet]} /></View>
    <Steady to={1.1}><Txt role="caption" tone={on ? 'ink' : 'soft'} numberOfLines={1} style={styles.label}>{named(i) ? x.label : ' '}</Txt></Steady></Tap>; })}</View>;
}
const path = (values: readonly number[], w: number, h: number, pad: number) => { const low = Math.min(...values), high = Math.max(...values), flat = high === low; return values.map((v, i) => [pad + (values.length < 2 ? (w - pad * 2) / 2 : (i / (values.length - 1)) * (w - pad * 2)), flat ? h / 2 : h - pad - ((v - low) / (high - low)) * (h - pad * 2)] as const); };
const draw = (at: readonly (readonly [number, number])[]) => at.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
/** A movement's own small line, oldest to newest, with a dot at the latest. */
export function Spark({ values }: { values: readonly number[] }) {
  const { width, height } = sizes.spark, at = path(values, width, height, 4), end = at.at(-1); return <View aria-hidden><Svg width={width} height={height}>{at.length > 1 ? <Path d={draw(at)} stroke={chart.bar} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" /> : null}{end ? <Circle cx={end[0]} cy={end[1]} r={3.5} fill={chart.now} /> : null}</Svg></View>;
}
/** The same line, large. Every time is a dot to tap. */
export function Line({ points, say, label }: { points: readonly { key: string; value: number; when: string }[]; say: (n: number) => string; label: string }) {
  const styles = useStyles(), { c } = useLook(), [wide, setWide] = useState(0), [on, setOn] = useState(points.length - 1), i = Math.min(on, points.length - 1), { height } = sizes.chart, at = path(points.map((p) => p.value), wide || 300, height, 12), now = points[i];
  return <View style={styles.line}>{now ? <View accessibilityLiveRegion="polite" style={styles.said}><Txt role="button" digits>{say(now.value)}</Txt><Txt tone="soft" digits>{now.when}</Txt></View> : null}
    <View accessibilityLabel={label} onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={styles.chart}>{wide ? <Svg width={wide} height={height}><Path d={`M0 ${height - 1}H${wide}`} stroke={c.line} strokeWidth={1} /><Path d={draw(at)} stroke={chart.bar} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />{at.map(([x, y], n) => <Circle key={n} cx={x} cy={y} r={n === i ? 7 : 4} fill={n === i ? chart.now : chart.bar} stroke={c.panel} strokeWidth={2} />)}</Svg> : null}
      <View style={styles.hits}>{points.map((p, n) => <Tap key={p.key} label={`${p.when}, ${say(p.value)}`} chosen={n === i} onPress={() => setOn(n)} style={styles.hit}><View /></Tap>)}</View></View></View>;
}
const useStyles = makeStyles(({ roomy }) => ({
  columns: { flexDirection: 'row', gap: roomy ? space.s4 : sizes.barGap, alignItems: 'flex-end' }, column: { flex: 1, alignItems: 'center', gap: space.s8, minWidth: 0 }, label: { ...sizes.barLabel, textAlign: 'center' as const }, rail: { ...sizes.bars, alignSelf: 'stretch', justifyContent: 'flex-end' }, fill: { ...sizes.barCap, backgroundColor: chart.bar }, now: { backgroundColor: chart.now }, none: sizes.faint, quiet: sizes.faint,
  line: { gap: space.s8 }, said: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 }, chart: { ...sizes.chart }, hits: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' }, hit: { flex: 1, minHeight: size.target },
}));
