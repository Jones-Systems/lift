import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { Icon, type IconName } from '../../../../features/shared/icons';
import { PaperFigure } from '../../../../features/shared/illustration';
import { haptic } from '../../../../features/shared/motion';
import { MotionProvider, useReduceMotion } from '../../../../features/shared/motionProvider';
import { webChoice } from '../../../../features/shared/webChoice';
import { formatNumber } from '../../../../features/training/model';
import { workoutGrip, AthleteGrip } from '../../../athlete/grip';
import { settle, Tap, useCount } from '../motion';
import { d, light, theme, Txt, useGutter, useLarge } from '../ui';
import type { Measure, Mover } from './data';
import { papers } from './SunChart';

type Figure = { measure: Measure; icon: IconName; label: string; value: number; unit: string; spoken: string };

function Value({ figure, chosen, large }: { figure: Figure; chosen: boolean; large: boolean }) {
  const reduced = useReduceMotion();
  const count = useCount(figure.value, true, 520);
  const text = formatNumber(count === figure.value ? count : Math.round(count));
  const size = useSharedValue(1);
  const was = useRef(chosen);
  useEffect(() => {
    if (was.current === chosen) return;
    was.current = chosen;
    if (reduced) return;
    size.value = chosen ? 0.62 : 1.3;
    size.value = withSpring(1, settle);
    return () => cancelAnimation(size);
  }, [chosen, reduced, size]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  // The final wording decides the size, so the number never changes size while it counts.
  const room = useWindowDimensions().width < 360 && figure.measure === 'minutes' ? 6 : 8;
  const long = `${formatNumber(figure.value)} ${figure.unit}`.length > room;
  return (
    <>
      <View style={s.label}>
        <Icon name={figure.icon} size={17} color={chosen ? theme.muted : theme.action} />
        <Txt role="small" tone={chosen ? 'muted' : 'action'} lines={large ? undefined : 1}>{figure.label}</Txt>
      </View>
      <Animated.View style={[s.value, motion]}>
        <Txt role={!chosen ? 'title' : long || large ? 'big' : 'huge'} lines={large ? undefined : 1}>{`${text} ${figure.unit}`}</Txt>
      </Animated.View>
    </>
  );
}

/** Both measures with their numbers. The chosen one is the headline and the other waits beside it, one tap away. */
export function Figures({ figures, measure, choose }: { figures: readonly Figure[]; measure: Measure; choose(measure: Measure): void }) {
  const large = useLarge();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="What the chart shows" style={[s.figures, large && s.wrapping]}>
      {figures.map(figure => {
        const checked = figure.measure === measure;
        return (
          <Tap key={figure.measure} accessibilityRole="radio" accessibilityLabel={figure.spoken} accessibilityState={{ checked }} {...webChoice('radio', { checked })}
            onPress={() => { if (!checked) { haptic('selection'); choose(figure.measure); } }}
            style={[s.figure, checked ? s.headline : s.other, checked && s.wide]}>
            <Value figure={figure} chosen={checked} large={large} />
          </Tap>
        );
      })}
    </View>
  );
}

/** Movements side by side. Picking one shows only that movement in the chart above and the line below. */
export function MoverStrip({ movers, only, choose }: { movers: readonly Mover[]; only: string | null; choose(id: string | null): void }) {
  const gutter = useGutter();
  const pick = (id: string | null) => { if (id !== only) { haptic('selection'); choose(id); } };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Exercises to show"
      contentContainerStyle={[s.strip, { paddingHorizontal: gutter }]}>
      <Tap accessibilityRole="radio" accessibilityLabel="All exercises" accessibilityState={{ checked: !only }} {...webChoice('radio', { checked: !only })}
        onPress={() => pick(null)} style={[s.pill, s.all, !only && s.on]}>
        <Txt role={only ? 'body' : 'strong'}>All</Txt>
      </Tap>
      {movers.map(mover => {
        const checked = mover.id === only;
        return (
          <Tap key={mover.id} accessibilityRole="radio" accessibilityLabel={mover.name} accessibilityState={{ checked }} {...webChoice('radio', { checked })}
            onPress={() => pick(mover.id)} style={[s.pill, checked && s.on]}>
            <MoverFigure mover={mover} size={d.progress.figure} />
            <Txt role={checked ? 'strong' : 'body'}>{mover.name}</Txt>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

/** A small still figure caught mid-movement, the pose that says which exercise it is. */
export function MoverFigure({ mover, size }: { mover: Pick<Mover, 'id' | 'name' | 'movement' | 'kg'>; size: number }) {
  return (
    <MotionProvider reduceMotion>
      <AthleteGrip.Provider value={workoutGrip(mover.movement, mover.id, mover.name, mover.kg)}>
        <PaperFigure movement={mover.movement} size={size} decorative />
      </AthleteGrip.Provider>
    </MotionProvider>
  );
}

/** Names the two parts of each bar while the chart shows minutes. */
export function Legend({ workouts, snacks }: { workouts: string; snacks: string }) {
  const gutter = useGutter();
  return (
    <View style={[s.strip, s.legend, { paddingHorizontal: gutter }]}>
      {([['Workouts', workouts, papers.sun], ['Snacks', snacks, papers.water]] as const).map(([name, text, paper]) => (
        <View key={name} accessible accessibilityLabel={`${name}, ${text}`} style={s.key}>
          <View style={[s.swatch, { backgroundColor: paper.lit, borderColor: paper.edge }]}><View style={[s.fold, { backgroundColor: paper.fold }]} /></View>
          <Txt><Txt role="strong">{name}</Txt>{`  ${text}`}</Txt>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  figures: { flexDirection: 'row', alignItems: 'flex-end', gap: d.gap.md, minHeight: d.progress.values },
  wrapping: { flexWrap: 'wrap' },
  figure: { minHeight: d.touch },
  headline: { justifyContent: 'flex-end' },
  wide: { flexGrow: 1 },
  other: { backgroundColor: theme.card, ...d.cut.b, paddingHorizontal: d.gap.lg, paddingVertical: d.gap.sm, shadowColor: light.shadow, shadowOpacity: d.solid, shadowRadius: d.gap.md, shadowOffset: { width: 0, height: d.gap.hair }, elevation: d.gap.hair },
  label: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
  value: { alignSelf: 'flex-start', transformOrigin: 'left bottom' },
  strip: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, minHeight: d.progress.pill + d.gap.sm, paddingVertical: d.gap.xs },
  pill: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs, minHeight: d.progress.pill, paddingLeft: d.gap.sm, paddingRight: d.gap.lg, backgroundColor: theme.card, borderRadius: d.round.lg, borderWidth: v3.stroke.outline, borderColor: light.butter },
  all: { minWidth: d.progress.pill, justifyContent: 'center', paddingLeft: d.gap.lg },
  on: { backgroundColor: light.sun, borderColor: light.sun },
  legend: { flexWrap: 'wrap', columnGap: d.gap.xxl, rowGap: d.gap.xs },
  key: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
  swatch: { width: d.progress.swatch, height: d.progress.swatch + d.gap.xs, borderTopLeftRadius: d.gap.sm, borderTopRightRadius: d.gap.xs, borderWidth: v3.stroke.outline, overflow: 'hidden' },
  fold: { position: 'absolute', right: 0, top: 0, bottom: 0, width: d.progress.swatch / 2 },
});
