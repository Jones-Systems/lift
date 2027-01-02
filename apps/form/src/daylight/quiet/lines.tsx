// Charts drawn with the same thin line as everything else: needles with a round head along an ink line, steps that rise, and one plain line.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { chart } from '../shared/tokens';
import { Steady } from './parts';
import { k, line, rail } from './tokens';

/** Draws itself once from left to right. */
function useDraw(key: string, ms: number) { const { calm } = useLook(), [at] = useState(() => new Animated.Value(calm ? 1 : 0)); useEffect(() => { if (calm) { at.setValue(1); return undefined; } at.setValue(0); const run = Animated.timing(at, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, key, ms]); return at; }

export type Needle = { key: string; label: string; long: string; value: number };
/** One needle for each day, week or month. Tap one, or slide along them. */
export function Needles({ list, picked, onPick, say, label, id, edge }: { list: readonly Needle[]; picked: string | null; onPick: (key: string) => void; say: (n: number) => string; label: string; /** Draws again when this changes. */ id: string; edge: number }) {
  const styles = useStyles(), { c, short } = useLook(), high = short ? k.chartShort : k.chart, top = Math.max(1, ...list.map((x) => x.value)), [wide, setWide] = useState(0), at = useDraw(id, 620), now = useRef({ list, onPick, wide, picked }); now.current = { list, onPick, wide, picked }; const from = useRef(0), each = Math.max(1, Math.ceil(list.length / (wide && wide < 340 ? 5 : 7)));
  const pan = useMemo(() => PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > k.slack && Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { from.current = Math.max(0, now.current.list.findIndex((x) => x.key === now.current.picked)); },
    onPanResponderMove: (_, g) => { const { list: all, onPick: pick, wide: w, picked: on } = now.current; if (!w) return; const to = all[Math.max(0, Math.min(all.length - 1, from.current + Math.round(g.dx / (w / all.length))))]; if (to && to.key !== on) pick(to.key); } }), []);
  const index = list.findIndex((x) => x.key === picked);
  return <View {...pan.panHandlers} accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: index > -1 ? `${list[index].long}, ${say(list[index].value)}` : '' }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => { const to = list[index + (e.nativeEvent.actionName === 'increment' ? 1 : -1)]; if (to) onPick(to.key); }} onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={{ paddingHorizontal: edge - space.s8 }}>
    <View style={[styles.field, { height: high }]}>{list.map((x, i) => { const on = x.key === picked, tall = x.value ? Math.max(k.head1 * 1.5, (x.value / top) * (high - k.headOn)) : 0, head = on ? k.headOn : list.length > 16 ? k.mark - space.s2 : k.head1, start = (i / list.length) * 0.6, color = on ? c.ink : chart.bar;
      return <Pressable key={x.key} testID={`bar-${i}`} accessibilityRole="button" accessibilityLabel={`${x.long}, ${say(x.value)}`} accessibilityState={{ selected: on }} onPress={() => onPick(x.key)} style={styles.slot}>
        {x.value ? <Animated.View style={[styles.stem, { width: on ? k.needleOn : k.needle, backgroundColor: color, height: at.interpolate({ inputRange: [0, start, Math.min(1, start + 0.4), 1], outputRange: [0, 0, tall, tall] }) }]}><View style={[styles.head, { width: head, height: head, borderRadius: head, backgroundColor: on ? c.action : color, left: ((on ? k.needleOn : k.needle) - head) / 2 }]} /></Animated.View> : <View style={[styles.zero, on && styles.zeroOn]} />}</Pressable>; })}</View>
    <View style={styles.floor} /><View style={styles.labels}>{list.map((x, i) => <View key={x.key} style={styles.slot}>{i % each === (list.length - 1) % each || (x.key === picked && each === 1) ? <View style={[styles.labelBox, i === list.length - 1 && styles.labelEnd]}><Steady to={1.15}><Txt role="caption" tone={x.key === picked ? 'ink' : 'soft'} numberOfLines={1} style={styles.label}>{x.label}</Txt></Steady></View> : null}</View>)}</View></View>;
}

export type Step = { key: string; /** How high it stands, in any unit. */ n: number; top?: string; under?: string; label: string };
/** Steps that rise, or don't, drawn as one line with a word on each. */
export function Stair({ steps, high, id, draw = 900 }: { steps: readonly Step[]; high: number; id: string; draw?: number }) {
  const styles = useStyles(), { c } = useLook(), [w, setW] = useState(0), at = useDraw(id, draw), words = steps.some((x) => x.top), room = words ? k.small : k.headOn, low = Math.min(...steps.map((x) => x.n)), most = Math.max(...steps.map((x) => x.n)), each = w / Math.max(1, steps.length), y = (n: number) => (most === low ? high * 0.55 : high - space.s8 - ((n - low) / (most - low)) * (high - room - space.s12)) + (words ? 0 : 0);
  let d = ''; steps.forEach((x, i) => { const level = y(x.n); d += `${i ? 'V' : `M0 `}${level}H${(i + 1) * each}`; });
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={steps.map((x) => x.label).join('. ')}><View style={{ height: high }}>{w ? <><Animated.View style={[styles.reveal, { width: at.interpolate({ inputRange: [0, 1], outputRange: [0, w] }) }]}><Svg width={w} height={high}><Path d={d} fill="none" stroke={c.ink} strokeWidth={k.stroke} strokeLinejoin="round" /><Circle cx={w - k.head1 / 2} cy={y(steps.at(-1)?.n ?? 0)} r={k.head1 / 2 - line.thin} fill={c.action} stroke={c.ink} strokeWidth={line.mid} /></Svg></Animated.View>
      {words ? steps.map((x, i) => <View key={x.key} pointerEvents="none" style={[styles.tread, { left: i * each, width: each, bottom: high - y(x.n) + space.s4 }]}><Steady to={1.15}><Txt role={i === steps.length - 1 ? 'bodyStrong' : 'meta'} digits style={styles.label}>{x.top}</Txt></Steady></View>) : null}</> : null}</View>
    {steps.some((x) => x.under) ? <View style={styles.unders}>{steps.map((x) => <View key={x.key} style={styles.slot}><Steady to={1.15}><Txt role="caption" tone="soft" digits style={styles.label}>{x.under}</Txt></Steady></View>)}</View> : null}</View>;
}
/** One plain line, for a number that goes up and down. */
export function Plain({ values, high, label, least }: { values: readonly number[]; high: number; label: string; /** The smallest range it covers, so a little looks like a little. */ least: number }) {
  const styles = useStyles(), { c } = useLook(), [w, setW] = useState(0), at = useDraw(`${values.length}`, 800), mid = (Math.max(...values) + Math.min(...values)) / 2, span = Math.max(least, Math.max(...values) - Math.min(...values)), y = (n: number) => high / 2 - ((n - mid) / span) * (high - k.headOn), x = (i: number) => k.head1 / 2 + (i / Math.max(1, values.length - 1)) * (w - k.head1);
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={label} style={{ height: high }}>{w ? <Animated.View style={[styles.reveal, { width: at.interpolate({ inputRange: [0, 1], outputRange: [0, w] }) }]}><Svg width={w} height={high}><Path d={values.map((n, i) => `${i ? 'L' : 'M'}${x(i)} ${y(n)}`).join('')} fill="none" stroke={chart.bar} strokeWidth={k.stroke} strokeLinejoin="round" strokeLinecap="round" />{values.map((n, i) => <Circle key={i} cx={x(i)} cy={y(n)} r={i === values.length - 1 ? k.head1 / 2 : k.needle} fill={i === values.length - 1 ? c.action : chart.bar} />)}</Svg></Animated.View> : null}</View>;
}
/** The same steps, very small, for a row. */
export function Spark({ values }: { values: readonly number[] }) {
  const { c } = useLook(), { width: w, height: h } = k.spark, low = Math.min(...values), most = Math.max(...values), each = w / values.length, y = (n: number) => (most === low ? h / 2 : h - line.heavy - ((n - low) / (most - low)) * (h - line.heavy * 2)); let d = ''; values.forEach((n, i) => { d += `${i ? 'V' : 'M0 '}${y(n)}H${(i + 1) * each}`; });
  return <View aria-hidden><Svg width={w} height={h}><Path d={d} fill="none" stroke={c.action} strokeWidth={k.stroke} strokeLinejoin="round" /></Svg></View>;
}
const useStyles = makeStyles(({ c }) => ({
  field: { flexDirection: 'row', alignItems: 'flex-end' }, slot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' as const, minWidth: 0 }, stem: { borderRadius: line.heavyRound }, head: { position: 'absolute', top: 0 }, zero: { width: k.needle * 2, height: k.needle, backgroundColor: rail }, zeroOn: { backgroundColor: c.ink, height: k.needle * 2 },
  floor: { height: line.thin, backgroundColor: c.ink }, labels: { flexDirection: 'row', height: k.slide, alignItems: 'flex-start' }, labelBox: { height: '100%' as const, width: k.tap * 1.5, alignItems: 'center', paddingTop: space.s8 }, labelEnd: { left: -space.s8 }, label: { textAlign: 'center' as const }, reveal: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' }, tread: { position: 'absolute' }, unders: { flexDirection: 'row', borderTopWidth: line.thin, borderTopColor: rail, paddingTop: space.s4 },
}));
