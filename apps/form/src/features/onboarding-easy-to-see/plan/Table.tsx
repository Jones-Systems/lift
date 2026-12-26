// The table the pages end on, like the breakfast table of the first page: a softly curved edge the full width of the
// page, with everyday things standing on it.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Thing, type ThingName } from '../art/Thing';
import { useLook } from '../look';
import { clearDisc, measure as M } from '../tokens';
import { ready as R } from './plantokens';

/** `low` keeps the table to its own height and leaves the rest of the page to the picture above it. */
export function Table({ children, things, low }: { children?: ReactNode; things?: ReactNode; low?: boolean }) {
  const { c, light, width } = useLook();
  const top = light === 'clear' ? clearDisc.sky : c.page.sky;
  const line = c.outlineWidth;
  return (
    <View style={[s.table, !low && s.deep]}>
      <Svg width={width} height={R.tableCurve} viewBox={`0 0 ${width} ${R.tableCurve}`} style={s.edge}>
        <Path d={`M-8 ${R.tableCurve + 8}V${R.tableCurve * 0.62}Q${width / 2} ${-R.tableCurve * 0.36} ${width + 8} ${R.tableCurve * 0.62}V${R.tableCurve + 8}Z`} fill={top} stroke={line ? c.outline : 'none'} strokeWidth={line} />
      </Svg>
      <View style={[s.top, { backgroundColor: top }]}>
        {things ? <View style={s.things}>{things}</View> : null}
        {children}
      </View>
    </View>
  );
}

/** One thing standing on the table, with its shadow. */
export function Standing({ name, size }: { name: ThingName; size: number }) {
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
  things: { flexDirection: 'row', justifyContent: 'space-evenly', marginTop: R.thingsUp },
  place: { alignItems: 'center', justifyContent: 'center' },
  mark: { position: 'absolute', bottom: 0, opacity: R.markShade },
});
