// Columns from one side of the phone to the other. They rise when they are reached, and move to their new height when what they
// show changes. A tap on one says what was in it.
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { chart, wash } from '../shared/tokens';
import { useBand } from './alive';
import { k, sizes } from './tokens';

export type Point = { key: string; label: string; long: string; value: number; say: string; figure: string };
export function Columns({ points, picked, onPick, high, label }: { points: readonly Point[]; picked: string | null; onPick: (key: string | null) => void; high: number; label: string }) {
  const styles = useStyles(), { roomy, narrow } = useLook(), most = Math.max(...points.map((p) => p.value), 1), top = points.findIndex((p) => p.value === most && p.value > 0), every = roomy ? Math.ceil(points.length / 3) : narrow && points.length > 7 ? 2 : 1;
  return <View accessibilityLabel={label} testID="columns"><View style={[styles.row, { height: high }]}>{points.map((p, i) => { const on = picked === p.key; return <Tap key={i} testID={`column-${i}`} label={`${p.long}. ${p.say}`} chosen={on} onPress={() => onPick(on ? null : p.key)} style={styles.slot}>
    <Column share={p.value / most} i={i} high={high - space.s24} tone={on || (!picked && i === points.length - 1) ? wash.glow : picked ? chart.rail : wash.leafDeep} say={i === top && !picked && !roomy ? p.figure : undefined} /></Tap>; })}</View>
    <View style={styles.names}>{points.map((p, i) => <View key={i} style={styles.slot}>{i % every === 0 || i === points.length - 1 ? <Txt role="caption" tone="onAction" maxFontSizeMultiplier={1.3} numberOfLines={1} style={[styles.name, roomy ? sizes.columnNameWide : sizes.columnName]}>{p.label}</Txt> : null}</View>)}</View></View>;
}
function Column({ share, i, high, tone, say }: { share: number; i: number; high: number; tone: string; say?: string }) {
  const styles = useStyles(), { woken } = useBand(), { calm } = useLook(), [at] = useState(() => new Animated.Value(calm || woken === 'unknown' ? share : 0));
  useEffect(() => { if (calm || woken === 'unknown') { at.setValue(share); return undefined; } if (woken === 'waiting') { at.setValue(0); return undefined; } const run = Animated.timing(at, { toValue: share, delay: i * 40, duration: k.draw, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, i, share, woken]);
  return <Animated.View style={[styles.column, { backgroundColor: tone, height: at.interpolate({ inputRange: [0, 1], outputRange: [share ? 4 : 2, high] }) }]}>{say ? <Txt role="caption" digits tone="onAction" maxFontSizeMultiplier={1} style={styles.say}>{say}</Txt> : null}</Animated.View>;
}
const useStyles = makeStyles(() => ({ row: { flexDirection: 'row', alignItems: 'stretch', gap: space.s2 }, slot: { flex: 1, minWidth: 0, justifyContent: 'flex-end', alignItems: 'center' }, column: { alignSelf: 'stretch', ...sizes.column, alignItems: 'center' }, say: { position: 'absolute', top: -space.s20, ...sizes.columnSay, textAlign: 'center' }, names: { flexDirection: 'row', gap: space.s2, paddingTop: space.s8 }, name: { textAlign: 'center' } }));
