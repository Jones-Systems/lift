// Filters that are also the legend: a coloured ball for each movement with what it adds to the total or to the chosen bar,
// largest first. When the order changes the balls roll to their new places.
import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { ExerciseId } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { Glyph, MoveBall, springOf, Squash, Txt, useCalm } from './kit';
import type { Pick } from './ProgressMath';
import { c, hue, radius, sp } from './tokens';

export type FilterItem = { key: Pick; name: string; value?: string; label: string };
const SIZE = sp[52];
const CELL = sp[80];

export function Filters({ items, picked, onPick }: { items: readonly FilterItem[]; picked: Pick; onPick: (key: Pick) => void }) {
  const { large } = useThemeText();
  const cell = large ? sp[180] : items.length < 4 ? sp[112] : CELL;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.scroll}>
      <View accessibilityRole="tablist" style={[s.row, { width: cell * items.length }]}>
        {/* Holds the row's height for any names and text size, since the balls themselves are placed. */}
        {items.map((item) => (
          <View key={item.key} style={[s.item, { width: cell }]} aria-hidden pointerEvents="none">
            <View style={s.ballBox} />
            <Txt role="smallStrong" color={c.clear} align="center">{item.name}</Txt>
            {item.value ? <Txt role="small" color={c.clear} align="center">{item.value}</Txt> : null}
          </View>
        ))}
        {items.map((item, i) => <Ball key={item.key} item={item} at={i} cell={cell} on={item.key === picked} onPress={() => onPick(item.key)} />)}
      </View>
    </ScrollView>
  );
}

function Ball({ item, at, cell, on, onPress }: { item: FilterItem; at: number; cell: number; on: boolean; onPress: () => void }) {
  const calm = useCalm();
  const x = useSharedValue(at * cell);
  const lift = useSharedValue(on ? 1 : 0);
  useEffect(() => { x.value = calm ? at * cell : withSpring(at * cell, springOf('heavy')); }, [at, cell, calm, x]);
  useEffect(() => { lift.value = calm ? Number(on) : withSpring(on ? 1 : 0, springOf('bounce')); }, [on, calm, lift]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  // A ball turns once around for each time its edge passes the floor, and lands upright.
  const roll = useAnimatedStyle(() => ({ transform: [{ rotate: `${((x.value - at * cell) / (SIZE / 2))}rad` }, { scale: 0.86 + 0.14 * lift.value }] }));
  const ring = useAnimatedStyle(() => ({ borderColor: interpolateColor(Math.min(1, Math.max(0, lift.value)), [0, 1], [c.clear, c.ink]), transform: [{ scale: 0.8 + 0.2 * lift.value }] }));
  return (
    <Reanimated.View style={[s.place, slide]}>
      <Squash role="tab" give={0.12} label={item.label} state={{ selected: on }} onPress={onPress} style={[s.item, { width: cell }]}>
        <View style={s.ballBox}>
          <Reanimated.View style={[s.ring, ring]} />
          <Reanimated.View style={roll}><Mark kind={item.key} /></Reanimated.View>
        </View>
        <Txt role="smallStrong" align="center">{item.name}</Txt>
        {item.value ? <Txt role="small" color={c.soft} align="center">{item.value}</Txt> : null}
      </Squash>
    </Reanimated.View>
  );
}

const PIE = [hue.green, hue.cobalt, hue.pink, hue.tangerine] as const;
function Mark({ kind }: { kind: Pick }) {
  if (kind === 'workouts') return <View style={[s.mark, { backgroundColor: c.ink }]}><Glyph name="move" size={28} color={c.white} weight={3.2} /></View>;
  // Open, like the snacks' share of a bar.
  if (kind === 'snacks') return <View style={[s.mark, s.snack]}><Glyph name="history" size={28} color={c.ink} weight={3.2} /></View>;
  if (kind !== 'all') return <MoveBall id={kind as ExerciseId} size={SIZE} />;
  return (
    <Svg width={SIZE} height={SIZE} viewBox="0 0 52 52">
      {PIE.map((part, i) => <Path key={part.name} d="M26 26V0A26 26 0 0 1 52 26Z" fill={part.base} transform={`rotate(${i * 90} 26 26)`} />)}
    </Svg>
  );
}

const s = StyleSheet.create({
  scroll: { paddingHorizontal: sp[12] },
  row: { flexDirection: 'row' },
  place: { position: 'absolute', left: 0, top: 0 },
  item: { alignItems: 'center', paddingBottom: sp[6] },
  ballBox: { width: SIZE + sp[14], height: SIZE + sp[14], alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: radius.pill, borderWidth: sp[4] },
  mark: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  snack: { backgroundColor: c.white, borderWidth: sp[3], borderColor: c.ink },
});
