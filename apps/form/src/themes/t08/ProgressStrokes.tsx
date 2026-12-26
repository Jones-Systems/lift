// What the total is made of: every movement pulls its own stroke of paint, as long as its share, and stands at the end of it.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { metricText, type Metric } from '../core/history';
import { useInView } from '../core/inview';
import { EXERCISES, type ExerciseId } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { areaPaint, brushStroke, c, DECIDED, jitter, paint, PencilCircle, Sketch, smooth, sp, Tap, Txt, useBox, useMotion, type PaintName } from './kit';
import type { Movement } from './ProgressMath';

const TALL = 34;
const FIGURE = 58;
const ROOM_FOR_NAME = 150;
const ROOM_FOR_NUMBER = 120;
const PAST_NUMBER = 104;

export function MovementStrokes({ list, metric, chosen, onChoose }: { list: readonly Movement[]; metric: Metric; chosen: string; onChoose: (id: ExerciseId) => void }) {
  const [box, measure] = useBox();
  const { large } = useThemeText();
  const most = list[0]?.value ?? 1;
  return (
    <View onLayout={measure} style={[styles.list, large ? styles.apart : null]}>
      {box.w ? list.map((one, i) => <Pulled key={one.id} one={one} index={i} metric={metric} here={chosen === one.id} length={Math.max(sp[52], (box.w - FIGURE - sp[6]) * (one.value / most))} onPress={() => onChoose(one.id)} />) : null}
    </View>
  );
}

function Pulled({ one, index, metric, here, length, onPress }: { one: Movement; index: number; metric: Metric; here: boolean; length: number; onPress: () => void }) {
  const { reduceMotion } = useMotion();
  const { ref, onLayout, seen } = useInView();
  const tone = areaPaint(one.id);
  const { large } = useThemeText();
  const w = Math.round(length);
  // The paint is already past the number when it comes into view, so the figure never walks over what it says.
  const along = useSharedValue(reduceMotion ? w : w >= ROOM_FOR_NUMBER ? PAST_NUMBER : 0);
  useEffect(() => {
    if (reduceMotion) along.value = w;
    else if (seen) along.value = withDelay(Math.min(index, 5) * 60, withTiming(w, { duration: 760, easing: DECIDED }));
  }, [reduceMotion, seen, along, index, w]);
  const pull = useAnimatedStyle(() => ({ transform: [{ translateX: along.value - w }] }));
  const walk = useAnimatedStyle(() => ({ transform: [{ translateX: along.value }] }));
  const name = <PencilCircle on={here} seed={index + 2} spread={5} width={2} style={styles.name}><Txt role="label">{EXERCISES[one.id].name}</Txt></PencilCircle>;
  const amount = metricText(metric, one.value);
  // A long stroke carries its name above and its number in the paint; a short one says both beside the figure.
  const roomy = large || w >= ROOM_FOR_NAME;
  const written = w >= ROOM_FOR_NUMBER;
  return (
    <View ref={ref} onLayout={onLayout}>
      <Tap accessibilityLabel={`${EXERCISES[one.id].name}: ${amount}`} accessibilityHint={here ? 'Goes back to every movement' : 'Paints only this movement in the chart above'} accessibilityState={{ selected: here }} onPress={onPress}
        style={[styles.row, { transform: [{ rotate: `${jitter(9, index) * 0.7}deg` }] }]}>
        {roomy ? <View style={styles.above}>{name}{written ? null : <Txt role="handSmall">{amount}</Txt>}</View> : null}
        <View pointerEvents="none" style={[styles.track, { minHeight: large ? FIGURE : sp[36] }]}>
          <View style={[styles.clip, { width: w, height: TALL }]}><Reanimated.View style={pull}><Pull w={w} seed={index + 4} tone={tone} /></Reanimated.View></View>
          {written ? <View style={[styles.inPaint, { minHeight: TALL }]}><Txt role="handSmall">{amount}</Txt></View> : null}
          <Reanimated.View style={[styles.figure, walk]}><Sketch exerciseId={one.id} size={FIGURE} square floor={false} /></Reanimated.View>
          {roomy ? null : <View style={[styles.beside, { marginLeft: w + FIGURE }]}>{name}<Txt role="handSmall">{amount}</Txt></View>}
        </View>
      </Tap>
    </View>
  );
}

function Pull({ w, seed, tone }: { w: number; seed: number; tone: PaintName }) {
  const { mid, deep } = paint[tone];
  const d = useMemo(() => brushStroke(w, TALL, seed), [w, seed]);
  const line = (from: number, to: number, y: number) => smooth([0, 0.4, 0.7, 1].map((t) => [w * (from + (to - from) * t), TALL * y + jitter(seed, t * 10 + y * 7)] as const));
  return (
    <Svg width={w} height={TALL}>
      <Path d={d} fill={mid} fillOpacity={0.78} />
      <Path d={line(0.04, 0.9, 0.82)} fill="none" stroke={deep} strokeWidth={TALL * 0.16} strokeOpacity={0.16} strokeLinecap="round" />
      <Path d={line(0.3, 0.92, 0.3)} fill="none" stroke={c.paper} strokeWidth={2.4} strokeOpacity={0.4} strokeLinecap="round" />
      <Path d={line(0.55, 0.96, 0.55)} fill="none" stroke={c.paper} strokeWidth={1.5} strokeOpacity={0.42} strokeLinecap="round" />
      <Path d={d} fill="none" stroke={deep} strokeWidth={1.1} strokeOpacity={0.5} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  list: { gap: sp[6] },
  /** Wrapped names need more air, so each one clearly belongs to the stroke below it. */
  apart: { gap: sp[24] },
  row: { justifyContent: 'flex-end', minHeight: sp[64] },
  above: { zIndex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[10], paddingLeft: sp[2] },
  name: { alignSelf: 'flex-start', flexShrink: 1 },
  track: { justifyContent: 'flex-end' },
  clip: { overflow: 'hidden', position: 'absolute', left: 0, bottom: 0 },
  inPaint: { justifyContent: 'center', paddingLeft: sp[14] },
  figure: { position: 'absolute', left: 0, bottom: sp[1] },
  beside: { paddingLeft: sp[2], minHeight: sp[48], justifyContent: 'center' },
});
