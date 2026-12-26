import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { PaperFigure } from '../../features/shared/illustration';
import { Counter, run, useSeen, useStill } from './motion';
import { p, Txt, useLarge } from './kit';
import { totalWeight } from './model';
import { g } from './progress.tokens';

const h = g.hill;
const Drawn = Animated.createAnimatedComponent(Path);

/** A smooth climb through the points that never dips between them, as many short steps. */
function ridge(points: [number, number][]) {
  const walk: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i]; const [bx, by] = points[i + 1];
    const slope = (a: number) => a <= 0 || a >= points.length - 1 ? 0
      : (points[a + 1][1] - points[a - 1][1]) / (points[a + 1][0] - points[a - 1][0]);
    const [ma, mb] = [slope(i) * (bx - ax), slope(i + 1) * (bx - ax)];
    for (let n = 0; n < 14; n++) {
      const q = n / 14;
      const y = (2 * q ** 3 - 3 * q ** 2 + 1) * ay + (q ** 3 - 2 * q ** 2 + q) * ma + (-2 * q ** 3 + 3 * q ** 2) * by + (q ** 3 - q ** 2) * mb;
      walk.push([ax + (bx - ax) * q, y]);
    }
  }
  walk.push(points[points.length - 1]);
  let length = 0;
  const gone = walk.map(([x, y], i) => { if (i) length += Math.hypot(x - walk[i - 1][0], y - walk[i - 1][1]); return length; });
  return { length, xs: walk.map(([x]) => x), ys: walk.map(([, y]) => y), steps: gone.map(at => at / (length || 1)), d: 'M' + walk.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') };
}

/** Everything lifted so far, as a lane that climbs a hill month by month with the athlete running up it. */
export function ChartHill({ months, kg, unit, since }: { months: readonly { label: string; name: string; kg: number }[]; kg: number; unit: 'lb' | 'kg'; since: string }) {
  const still = useStill();
  const large = useLarge();
  const { ref, seen } = useSeen();
  const { width: screen } = useWindowDimensions();
  const [width, setWidth] = useState(Math.min(screen, 440));
  const track = useMemo(() => {
    const from = 24; const to = width - 58;
    const floor = h.high - 40;
    const list = months.length > 1 ? months : [{ kg: 0 }, ...months];
    return ridge(list.map((month, i) => [i ? from + (to - from) * i / (list.length - 1) : from, floor - (month.kg / (kg || 1)) * (floor - h.top)]));
  }, [kg, months, width]);
  const gone = useSharedValue(still ? 1 : 0);
  useEffect(() => { if (still) gone.value = 1; else if (seen) gone.value = withDelay(150, withTiming(1, run(1900, Easing.inOut(Easing.cubic)))); }, [gone, seen, still]);
  // The cheer waits for the top.
  const [arrived, setArrived] = useState(still);
  useEffect(() => {
    if (!seen || arrived) return;
    const timer = setTimeout(() => setArrived(true), 1950);
    return () => clearTimeout(timer);
  }, [arrived, seen]);
  const { length, xs, ys, steps, d } = track;
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - gone.value), strokeOpacity: gone.value < 0.004 ? 0 : 1 }));
  const runner = useAnimatedStyle(() => {
    // Footfalls all the way up, easing off as the athlete reaches the top.
    const bounce = gone.value > 0.99 ? 0 : Math.abs(Math.sin(gone.value * Math.PI * 9)) * 9;
    return { transform: [{ translateX: interpolate(gone.value, steps, xs) - h.runner / 2 }, { translateY: interpolate(gone.value, steps, ys) - h.lane / 2 - bounce - h.runner * 226 / 240 }] };
  });
  const end = xs.length - 1;
  return (
    <View style={s.hill} onLayout={event => setWidth(Math.round(event.nativeEvent.layout.width))}>
      <View style={[s.words, !large && s.over]}>
        <Txt role="title">The climb so far</Txt>
        <Counter value={totalWeight(kg, unit)} size={h.value} color={p.color.mintDeep} label={`${totalWeight(kg, unit)} lifted since ${since}`} />
        <Txt role="detail" color={p.theme.muted}>lifted since {since}</Txt>
      </View>
      <View accessible accessibilityRole="image" accessibilityLabel={`Running total by month. ${months.map(month => `${month.name}, ${totalWeight(month.kg, unit)}`).join('. ')}`}>
        {/* The lane waits until the middle of the picture is on screen. */}
        <View ref={ref} collapsable={false} pointerEvents="none" style={s.middle} />
        <Svg width={width} height={h.high}>
          <Path d={`M0 ${h.high - 66}C${width * 0.2} ${h.high - 104} ${width * 0.42} ${h.high - 118} ${width * 0.62} ${h.high - 70}S${width * 0.9} ${h.high - 30} ${width} ${h.high - 60}V${h.high}H0Z`} fill={p.color.skyBed} />
          <Path d={`${d}C${xs[end] + 26} ${ys[end]} ${width - 14} ${ys[end] + 16} ${width + 10} ${ys[end] + 46}V${h.high}H0V${ys[0]}Z`} fill={p.color.mintBed} />
          <Path d={d} fill="none" stroke={p.theme.card} strokeWidth={h.lane} strokeLinecap="round" strokeLinejoin="round" />
          <Drawn d={d} fill="none" stroke={p.color.mint} strokeWidth={h.lane} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[length, length + h.lane * 2]} animatedProps={drawn} />
          {months.length > 1 && months.map((month, i) => <Circle key={month.name} cx={xs[i * 14]} cy={ys[i * 14]} r={3} fill={p.color.mintDeep} />)}
        </Svg>
        <Animated.View pointerEvents="none" style={[s.runner, runner]}>
          <PaperFigure decorative movement="stand" size={h.runner} state={arrived ? 'celebrate' : 'still'} />
        </Animated.View>
        {months.length > 1 && <View style={s.marks} pointerEvents="none">
          <Txt role="small" color={p.color.mintDeep}>{months[0].label}</Txt>
          <Txt role="small" color={p.color.mintDeep}>{months[months.length - 1].label}</Txt>
        </View>}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  middle: { position: 'absolute', top: g.seenAt, width: '100%', height: p.size.hair },
  hill: { marginHorizontal: -p.space.l, overflow: 'hidden' },
  words: { paddingHorizontal: p.space.l },
  over: { marginBottom: -h.top + p.space.l, zIndex: 1 },
  runner: { position: 'absolute', left: 0, top: 0 },
  marks: { position: 'absolute', left: p.space.l, right: p.space.l, bottom: p.space.s, flexDirection: 'row', justifyContent: 'space-between' },
});
