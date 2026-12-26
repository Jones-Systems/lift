// The table the pages end on, like the breakfast table of the first page: a softly curved edge the full width of the
// page, with everyday things standing on it.
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Thing, type ThingName } from '../art/Thing';
import { useLook } from '../look';
import { clearDisc, measure as M } from '../tokens';
import { ready as R } from './plantokens';

/** `low` keeps the table to its own height and leaves the rest of the page to the picture above it. */
export function Table({ children, things = [], low }: { children?: ReactNode; things?: readonly ThingName[]; low?: boolean }) {
  const { c, light, width, height, small, roomy } = useLook();
  const size = Math.min(width, height * (small || roomy ? R.stillShort : R.stillTall)) * R.still;
  const top = light === 'clear' ? clearDisc.sky : c.page.sky;
  const line = c.outlineWidth;
  return (
    <View style={[s.table, !low && s.deep]}>
      <Svg width={width} height={R.tableCurve} viewBox={`0 0 ${width} ${R.tableCurve}`} style={s.edge}>
        <Path d={`M-8 ${R.tableCurve + 8}V${R.tableCurve * 0.62}Q${width / 2} ${-R.tableCurve * 0.36} ${width + 8} ${R.tableCurve * 0.62}V${R.tableCurve + 8}Z`} fill={top} stroke={line ? c.outline : 'none'} strokeWidth={line} />
      </Svg>
      <View style={[s.top, { backgroundColor: top }]}>
        {things.length ? <View style={[s.things, { marginTop: size * R.stillUp }]}>{things.map((name) => <Standing key={name} name={name} size={size} />)}</View> : null}
        {children}
      </View>
    </View>
  );
}

/** Low light behind the table: a half circle that settles down to its edge. */
export function Low({ night }: { night: boolean }) {
  const { c, light, width, height, small, roomy, still } = useLook();
  const size = Math.min(width * R.low, height * (small || roomy ? R.lowShort : R.lowTall));
  const line = c.outlineWidth;
  const low = useSharedValue(still ? 0 : 1);
  useEffect(() => { low.value = still ? 0 : withTiming(0, { duration: R.finishMs, easing: Easing.out(Easing.cubic) }); }, [low, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: R.rise * low.value }] }));
  return (
    <View style={s.low} aria-hidden testID="ets-low">
      <Reanimated.View style={motion}>
        <Svg width={size} height={size / 2} viewBox={`0 0 ${size} ${size / 2}`} style={s.edge}>
          <Path d={`M${line} ${size / 2 + R.tableCurve}V${size / 2}A${size / 2 - line} ${size / 2 - line} 0 0 1 ${size - line} ${size / 2}V${size / 2 + R.tableCurve}Z`} fill={night ? c.art.sky : light === 'evening' ? c.art.sunDeep : c.art.sun} stroke={line ? c.outline : 'none'} strokeWidth={line} />
        </Svg>
      </Reanimated.View>
    </View>
  );
}

/** One thing standing on the table, with its shadow. */
function Standing({ name, size }: { name: ThingName; size: number }) {
  const { c } = useLook();
  return (
    <View style={[s.place, { width: size, height: size }]}>
      <View style={[s.mark, { width: size * R.markWide, height: size * R.markTall, borderRadius: size, backgroundColor: c.ink }]} />
      <Thing name={name} size={size} />
    </View>
  );
}

const s = StyleSheet.create({
  deep: { flexGrow: 1 },
  table: { marginHorizontal: -M.gutter, marginBottom: -M.gap },
  edge: { overflow: 'visible' },
  top: { flexGrow: 1, marginTop: R.tableJoin, paddingHorizontal: M.gutter, paddingBottom: M.gap },
  low: { flexGrow: 1, alignItems: 'center', justifyContent: 'flex-end', marginBottom: -M.gutter },
  things: { flexDirection: 'row', justifyContent: 'center' },
  place: { alignItems: 'center', justifyContent: 'center' },
  mark: { position: 'absolute', bottom: 0, opacity: R.markShade },
});
