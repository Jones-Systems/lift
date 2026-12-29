import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { haptic } from '../../../../features/shared/motion';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { webChoice } from '../../../../features/shared/webChoice';
import { formatNumber } from '../../../../features/training/model';
import { lift, Tap, useCount } from '../motion';
import { Chip, d, Txt, useGround, useGutter, useLarge } from '../ui';
import type { Measure, Mover } from './data';
import { g } from './tokens';

export type Figure = { measure: Measure; label: string; value: number; unit: string; spoken: string };

function Value({ figure, on }: { figure: Figure; on: boolean }) {
  const count = useCount(figure.value, true, g.time.grow);
  return (
    <>
      <Txt role="small" tone={on ? 'ink' : 'muted'}>{figure.label}</Txt>
      <Txt role="big" tone={on ? 'ink' : 'muted'}>{formatNumber(count === figure.value ? count : Math.round(count))}<Txt role="strong" tone={on ? 'ink' : 'muted'}>{` ${figure.unit}`}</Txt></Txt>
    </>
  );
}

/** The two things the chart can count, each with its total. The line under them moves to the one the chart shows. */
export function Measures({ figures, measure, choose }: { figures: readonly [Figure, Figure]; measure: Measure; choose(measure: Measure): void }) {
  const ground = useGround();
  const large = useLarge();
  const reduced = useReduceMotion();
  const [width, setWidth] = useState(0);
  const at = figures.findIndex(figure => figure.measure === measure);
  const x = useSharedValue(at);
  useEffect(() => {
    x.value = reduced ? at : withTiming(at, { duration: g.time.move, easing: lift });
    return () => cancelAnimation(x);
  }, [at, reduced, x]);
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * width / 2 }] }));
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="What the chart shows" onLayout={event => setWidth(event.nativeEvent.layout.width)} style={large && s.stack}>
      <View style={[s.figures, large && s.stack]}>
        {figures.map(figure => {
          const checked = figure.measure === measure;
          return (
            <Tap key={figure.measure} accessibilityRole="radio" accessibilityLabel={figure.spoken} accessibilityState={{ checked }} {...webChoice('radio', { checked })}
              onPress={() => { if (!checked) { haptic('selection'); choose(figure.measure); } }}
              style={[s.figure, large ? [s.whole, checked && { backgroundColor: ground.panelOn }] : undefined]}><Value key={figure.measure === 'minutes' ? 'minutes' : figure.label} figure={figure} on={checked} /></Tap>
          );
        })}
      </View>
      {!large && <View style={[s.track, { backgroundColor: ground.line }]}><Animated.View style={[s.on, { width: width / 2, backgroundColor: ground.mark }, line]} /></View>}
    </View>
  );
}

/** Exercises side by side. Picking one shows only that exercise in the chart above. */
export function Movers({ movers, only, choose }: { movers: readonly Mover[]; only: string | null; choose(id: string | null): void }) {
  const gutter = useGutter();
  const pick = (id: string | null) => { if (id !== only) { haptic('selection'); choose(id); } };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Exercises to show"
      style={{ marginHorizontal: -gutter }} contentContainerStyle={[s.strip, { paddingHorizontal: gutter }]}>
      <Chip role="radio" label="All" spoken="All exercises" on={!only} onPress={() => pick(null)} />
      {movers.map(mover => <Chip key={mover.id} role="radio" label={mover.name} on={mover.id === only} onPress={() => pick(mover.id)} />)}
    </ScrollView>
  );
}

/** Names the two parts of each bar while minutes show. */
export function Legend({ workouts, snacks }: { workouts: string; snacks: string }) {
  const ground = useGround();
  return (
    <View style={s.legend}>
      {([['Workouts', workouts, ground.mark], ['Exercise snacks', snacks, ground.name === 'deep' ? g.snack.deep : g.snack.leaf]] as const).map(([name, text, color]) => (
        <View key={name} accessible accessibilityLabel={`${name}, ${text}`} style={s.key}>
          <View style={[s.swatch, { backgroundColor: color }]} />
          <Txt role="small">{`${name}, ${text}`}</Txt>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  figures: { flexDirection: 'row' },
  stack: { flexDirection: 'column', alignItems: 'stretch' },
  figure: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: d.touch, paddingBottom: d.gap.sm },
  whole: { flexBasis: 'auto', borderRadius: d.round.sm, paddingHorizontal: d.gap.md, paddingTop: d.gap.sm },
  track: { height: d.gap.hair },
  on: { height: d.gap.hair },
  strip: { gap: d.gap.sm },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: d.gap.xl, rowGap: d.gap.xs, minHeight: d.touch },
  key: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
  swatch: { width: g.swatch, height: g.swatch, borderRadius: d.round.xs },
});
