// Bars that grow in and open with a tap, and steps that climb whenever a weight went up.
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import type { Story } from '../../whole/areas/learn/numbers';
import { shortDate } from '../../whole/core/dates';
import { sayAmount, sayLoad } from '../../whole/core/facts';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { chart, rich } from '../shared/tokens';
import { k, sizes } from './tokens';

/** Grows from 0 to 1 whenever `key` changes. */
function useGrow(key: string) {
  const { calm } = useLook(), [at] = useState(() => new Animated.Value(calm ? 1 : 0));
  useEffect(() => { if (calm) { at.setValue(1); return undefined; } at.setValue(0); const run = Animated.timing(at, { toValue: 1, duration: k.moves, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, key]);
  return at;
}
export type Bar = { key: string; label: string; long: string; value: number; figure: string };
export function Bars({ bars, at, onPick, say, name, deep }: { /** On full green. */ deep?: boolean; bars: readonly Bar[]; at: string | null; onPick: (key: string | null) => void; say: (n: number) => string; /** Changes with what is charted. */ name: string }) {
  const styles = useStyles(), { roomy, short, width } = useLook(), grow = useGrow(name), most = Math.max(1, ...bars.map((b) => b.value)), high = short ? k.chartShort : k.chart, many = bars.length > 7, room = (width - size.gutter * 2) / bars.length, every = roomy ? bars.length - 1 : room < 34 ? 3 : 1;
  return <View accessibilityLabel={name}><View style={[styles.bars, { height: high }]}><View pointerEvents="none" style={[styles.floor, deep && styles.floorDeep]} />{bars.map((b, i) => { const on = at === b.key, dim = at !== null && !on; return <Tap key={b.key} testID={`bar-${i}`} chosen={on} label={`${b.long}, ${say(b.value)}`} onPress={() => onPick(on ? null : b.key)} down={null} style={styles.slot}>
      {b.value && (on || (!many && !roomy)) ? <Txt role="caption" digits tone={deep ? 'onAction' : on ? 'ink' : 'soft'} numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.figure}>{b.figure}</Txt> : null}
      <Animated.View style={[styles.bar, deep && styles.barDeep, !b.value && styles.none, dim && styles.dim, on && (deep ? styles.onDeep : styles.on), { height: grow.interpolate({ inputRange: [0, 1], outputRange: [0, b.value ? Math.max(6, (b.value / most) * (high - space.s24)) : 0] }) }]} /></Tap>; })}</View>
    <View aria-hidden style={styles.under}>{bars.map((b, i) => <View key={b.key} style={styles.word}>{(bars.length - 1 - i) % every === 0 ? <Txt role="caption" tone={deep ? 'onAction' : at === b.key ? 'ink' : 'soft'} numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.figure, roomy && (i ? styles.last : styles.firstWord)]}>{b.label}</Txt> : null}</View>)}</View></View>;
}
/** Every time a movement's best set went up, as a stair: what it was, how many, and when. */
export function stepsOf({ kind, times }: Story) {
  const out: Story['times'] = []; for (const t of times) if (!out.length || t.top > out[out.length - 1].top) out.push(t);
  return { kind, steps: out };
}
export function Rise({ id, story, units }: { id: string; story: Story; units: 'lb' | 'kg' }) {
  const styles = useStyles(), { roomy, narrow } = useLook(), { kind, steps } = stepsOf(story), list = steps.slice(-(narrow ? 4 : k.stepMost)), grow = useGrow(id); if (!list.length) return null;
  const tall = (i: number) => (list.length < 2 ? 0.6 : 0.25 + (i / (list.length - 1)) * 0.75), top = (x: (typeof list)[number]) => (kind === 'load' ? sayLoad({ load: x.top }, id, units).replace(' each', '') : sayAmount(x.best)), sub = (x: (typeof list)[number]) => (kind === 'load' ? `× ${x.best.reps ?? 0}` : '');
  if (roomy) return <View style={styles.list}>{list.map((x) => <View key={x.key} style={styles.line}><Txt role="bodyStrong" digits>{`${top(x)} ${sub(x)}`}</Txt><Txt tone="soft">{shortDate(x.date)}</Txt></View>)}</View>;
  return <View accessible accessibilityLabel={list.map((x) => `${shortDate(x.date)}, ${top(x)} ${sub(x).replace('×', 'for')}`).join('. ')} style={styles.stairs}>{list.map((x, i) => <View key={x.key} style={styles.stair}><Txt role="bodyStrong" digits numberOfLines={1} maxFontSizeMultiplier={1.15}>{top(x)}</Txt>{sub(x) ? <Txt role="caption" digits tone="soft">{sub(x)}</Txt> : null}<Animated.View style={[styles.step, i === list.length - 1 && styles.stepNow, { height: grow.interpolate({ inputRange: [0, 1], outputRange: [0, tall(i) * k.stepHigh] }) }]} /><Txt role="caption" tone="soft" numberOfLines={1} maxFontSizeMultiplier={1.15}>{shortDate(x.date)}</Txt></View>)}</View>;
}
const useStyles = makeStyles(({ c }) => ({
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s4 }, floor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: size.line, backgroundColor: c.line }, slot: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center', gap: space.s4 }, bar: { ...sizes.chartBar, backgroundColor: chart.bar }, barDeep: { backgroundColor: rich.wash.aquaDeep }, onDeep: { backgroundColor: c.onAction }, floorDeep: { backgroundColor: rich.palette.stageDeep }, none: { height: 0 }, dim: sizes.dim, on: { backgroundColor: c.action }, figure: { overflow: 'visible', whiteSpace: 'nowrap' } as object,
  under: { flexDirection: 'row', gap: space.s4, paddingTop: space.s8 }, word: { flex: 1, alignItems: 'center' }, last: { alignSelf: 'flex-end' }, firstWord: { alignSelf: 'flex-start' },
  stairs: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s4 }, stair: { flex: 1, alignItems: 'center', gap: space.s2 }, step: { alignSelf: 'stretch', ...sizes.step, backgroundColor: c.chosen, marginTop: space.s4 }, stepNow: { backgroundColor: c.action }, list: { gap: space.s8 }, line: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.s8 },
}));
