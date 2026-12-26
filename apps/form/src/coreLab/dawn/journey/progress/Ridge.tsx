import { useEffect, useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { formatNumber, displayLoad } from '../../../../features/training/model';
import { useStudioFontScale } from '../../../typeScale';
import { countOf, loadText } from '../model';
import { useFirstSight } from '../motion';
import { d, light, theme, Txt, useGutter, useLarge } from '../ui';
import { shortDay, steps, type Mover, type Saved, type Step, type Unit } from './data';
import { MoverFigure } from './Figures';

const size = d.progress;
type Point = { x: number; y: number };
const monthDay = (at: number) => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** A curve that never dips below or climbs above the workouts it joins. */
function trail(points: readonly Point[]) {
  return points.map((point, i) => {
    if (!i) return `M${point.x} ${point.y}`;
    const from = points[i - 1], half = (point.x - from.x) / 2;
    return `C${from.x + half} ${from.y} ${point.x - half} ${point.y} ${point.x} ${point.y}`;
  }).join('');
}

/** A small sun that pops onto the ridge as the line reaches it. The newest one has its rays out. */
function Dawnlet({ point, share, drawn, last }: { point: Point; share: number; drawn: SharedValue<number>; last: boolean }) {
  const wide = last ? size.crest : size.dot;
  const motion = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (drawn.value - share * 0.86) / 0.14));
    return { transform: [{ translateY: (1 - p) * 12 }, { scale: p + Math.sin(p * Math.PI) * 0.35 }] };
  });
  return (
    <Animated.View style={[s.dot, { left: point.x - wide / 2, top: point.y - wide / 2, width: wide, height: wide }, motion]}>
      <Svg width="100%" height="100%" viewBox={last ? '0 0 30 30' : '0 0 15 15'}>
        {last ? (
          <G>
            {Array.from({ length: 8 }, (_, i) => <Path key={i} transform={`rotate(${i * 45} 15 15)`} d="M13.6 3.6L14.1 0H15.9L16.4 3.6Z" fill={light.goldDeep} />)}
            <Circle cx={15} cy={15} r={10} fill={light.rim} /><Circle cx={15} cy={15} r={8} fill={light.sun} />
            <Path d="M7.2 16Q15 19 22.4 12.6A8 8 0 0 1 7.2 16Z" fill={light.sunDeep} />
          </G>
        ) : <G><Circle cx={7.5} cy={7.5} r={7} fill={light.foam} /><Circle cx={7.5} cy={7.5} r={5} fill={light.gold} /></G>}
      </Svg>
    </Animated.View>
  );
}

function told(line: readonly Step[], mover: Mover, unit: Unit): readonly [string, string] {
  const text = (step: Step) => mover.weighted ? loadText(step.kg, unit) : countOf(step.reps, 'rep');
  const first = line[0], last = line[line.length - 1];
  if (line.length === 1) return [text(last), 'Your first marker. The line begins with your next workout.'];
  const since = monthDay(first.at);
  if (last.value > first.value) {
    const gain = mover.weighted ? `${formatNumber(displayLoad(last.kg, unit) - displayLoad(first.kg, unit))} ${unit}` : countOf(last.reps - first.reps, 'rep');
    return [text(last), `Up ${gain} since ${since}.`];
  }
  if (last.value === first.value) {
    return [text(last), mover.weighted && last.reps > first.reps ? `Same weight, ${countOf(last.reps - first.reps, 'more rep')} since ${since}.` : `Strong and steady since ${since}.`];
  }
  const best = line.reduce((top, step) => step.value > top.value ? step : top);
  return [text(last), `Your best here is ${text(best)}. It will be there when you want it.`];
}

/** One movement's heaviest set, or best reps, workout by workout: a ridge line that draws itself, a sun for each workout. */
export function Ridge({ mover, workouts, unit }: { mover: Mover; workouts: readonly Saved[]; unit: Unit }) {
  const reduced = useReduceMotion();
  const large = useLarge();
  const gutter = useGutter();
  const scale = useStudioFontScale();
  const [width, setWidth] = useState(0);
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const line = steps(mover, workouts);
  const drawn = useSharedValue(reduced ? 1 : 0);
  const [seen, see] = useState(reduced);
  const ref = useFirstSight(() => see(true), !reduced);
  useEffect(() => {
    if (reduced) { drawn.value = 1; return; }
    if (!seen || !width) return;
    drawn.value = 0;
    drawn.value = withDelay(180, withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.quad) }));
    return () => cancelAnimation(drawn);
  }, [seen, width, mover.id, reduced, drawn]);
  // Two frames slide in opposite directions, so the line is uncovered without redrawing it.
  const cover = useAnimatedStyle(() => ({ transform: [{ translateX: (drawn.value - 1) * width }] }));
  const hold = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - drawn.value) * width }] }));

  const [big, words] = told(line, mover, unit);
  // The first label and the dates stand under the line, so larger type needs a deeper foot.
  const under = size.ridgeFoot * Math.max(1, scale * 0.9);
  const top = size.crest, foot = top + (line.length === 1 ? d.gap.xxl : size.ridge - size.ridgeFoot - top), tall = foot + under;
  const values = line.map(step => step.value), low = Math.min(...values), high = Math.max(...values);
  const side = gutter + size.crest / 2;
  const points = line.map((step, i): Point => ({
    x: line.length === 1 ? width / 2 : side + (width - side * 2) * i / (line.length - 1),
    y: high === low ? (top + foot) / 2 : foot - (foot - top) * (step.value - low) / (high - low),
  }));
  const path = trail(points);
  const ends = points.length ? `M0 ${points[0].y + 10}Q${side / 2} ${points[0].y + 4} ${points[0].x} ${points[0].y}` : '';
  const amount = (step: Step) => mover.weighted ? loadText(step.kg, unit) : countOf(step.reps, 'rep');
  const label = `${mover.name}, ${mover.weighted ? 'heaviest set' : 'most reps'} in each workout. ${line.map(step => `${shortDay(step.at)}, ${amount(step)}${mover.weighted ? `, ${countOf(step.reps, 'rep')}` : ''}`).join('. ')}.`;
  const lastPoint = points[points.length - 1];
  return (
    <View>
      <View style={[s.head, { paddingHorizontal: gutter }, large && s.stacked]}>
        <View style={s.words}>
          <Txt role="small" tone="muted">{mover.weighted ? 'Heaviest set' : 'Most reps in a set, bodyweight'}</Txt>
          <Txt role="title" header>{mover.name}</Txt>
          <Txt style={s.told}>{words}</Txt>
        </View>
        <View style={large && s.right}><MoverFigure mover={mover} size={size.ridgeLabel} /></View>
      </View>
      <View ref={ref} collapsable={false} accessible accessibilityRole="image" accessibilityLabel={label} style={{ height: tall }} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        {!!width && (
          <>
            <Animated.View style={[StyleSheet.absoluteFill, s.clip, cover]}>
              <Animated.View style={[StyleSheet.absoluteFill, hold]}>
                <Svg width={width} height={tall}>
                  <Defs>
                    <LinearGradient id={`hill${id}`} x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor={light.leaf} /><Stop offset="0.6" stopColor={light.leaf} /><Stop offset="1" stopColor={theme.paper} />
                    </LinearGradient>
                  </Defs>
                  <Path d={`${ends}${path.replace(/^M[^C]*/, '')}Q${width - side / 2} ${lastPoint.y + 4} ${width} ${lastPoint.y + 12}V${tall}H0Z`} fill={`url(#hill${id})`} />
                  <Path d={path} fill="none" stroke={theme.action} strokeWidth={3} strokeLinecap="round" />
                </Svg>
              </Animated.View>
            </Animated.View>
            {points.map((point, i) => (
              <Dawnlet key={`${mover.id}-${line[i].at}`} point={point} share={width ? point.x / width : 0} drawn={drawn} last={i === points.length - 1} />
            ))}
            {line.length > 1 && (
              <View pointerEvents="none" style={[s.tag, { left: gutter, top: points[0].y + d.gap.md }]}><Txt role="small" lines={1}>{amount(line[0])}</Txt></View>
            )}
            <View pointerEvents="none" style={[s.tag, line.length > 1 ? { right: gutter } : s.middle, { top: lastPoint.y + d.gap.lg }]}><Txt role="strong" lines={1}>{big}</Txt></View>
          </>
        )}
        <View style={[s.dates, { paddingHorizontal: gutter }, line.length === 1 && s.only]}>
          <Txt role="small">{monthDay(line[0].at)}</Txt>
          {line.length > 1 && <Txt role="small">{monthDay(line[line.length - 1].at)}</Txt>}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: d.gap.sm },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  words: { flexGrow: 1, flexShrink: 1 },
  right: { alignSelf: 'flex-end' },
  told: { marginTop: d.gap.xs },
  clip: { overflow: 'hidden' },
  dot: { position: 'absolute' },
  tag: { position: 'absolute' },
  middle: { left: 0, right: 0, alignItems: 'center' },
  dates: { position: 'absolute', left: 0, right: 0, bottom: d.gap.sm, flexDirection: 'row', justifyContent: 'space-between' },
  only: { justifyContent: 'center' },
});
