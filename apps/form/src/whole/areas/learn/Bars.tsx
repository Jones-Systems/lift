import { useState } from 'react';
import { View } from 'react-native';
import { Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { sizes } from './tokens';

export type Bar = { key: string; label: string; /** The label spoken and shown when picked. */ long: string; value: number };
/** Bars that say their number when tapped. The newest starts picked. */
export function Bars({ bars, say }: { bars: readonly Bar[]; say: (value: number) => string }) {
  const styles = useStyles(), { roomy } = useLook(), [picked, setPicked] = useState<string | null>(null), on = bars.find((b) => b.key === picked) ?? bars[bars.length - 1], top = Math.max(1, ...bars.map((b) => b.value)), every = Math.ceil(bars.length / (roomy ? 3 : 6));
  return <View style={styles.chart}><View accessibilityLiveRegion="polite"><Txt role="stat" digits>{say(on?.value ?? 0)}</Txt><Txt tone="soft">{on?.long ?? ''}</Txt></View>
    <View style={styles.bars}>{bars.map((b, i) => <Tap key={b.key} label={`${b.long}, ${say(b.value)}`} chosen={b.key === on?.key} onPress={() => setPicked(b.key)} style={styles.slot}><View style={styles.well}><View style={[styles.bar, { height: `${Math.max(b.value ? 4 : 1.5, (b.value / top) * 100)}%` }, b.key === on?.key && styles.on]} /></View><Txt role="caption" tone="soft" numberOfLines={1} style={styles.label}>{(bars.length - 1 - i) % every === 0 ? b.label : ' '}</Txt></Tap>)}</View></View>;
}
const useStyles = makeStyles(({ c }) => ({ chart: { gap: space.s16 }, bars: { flexDirection: 'row', gap: space.s4 }, slot: { flex: 1, gap: space.s4, minWidth: 0 }, well: { ...sizes.well, justifyContent: 'flex-end' }, bar: { borderRadius: size.small / 2, backgroundColor: c.stageDeep }, on: { backgroundColor: c.action }, label: { textAlign: 'center' as const, overflow: 'visible' as const, marginHorizontal: -space.s8 } }));
