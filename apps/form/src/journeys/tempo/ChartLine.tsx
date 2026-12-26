import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { chart, p, type Inks } from './progress.tokens';
import { chosenState } from './todayBand';
import { color, spring } from './tokens';
import { T } from './ui';

type Spot = { x: number; y: number };
/** A smooth line that never rises above or dips below its own points. */
function curve(spots: Spot[]) {
  return spots.map(({ x, y }, i) => {
    if (!i) return `M${x} ${y}`;
    const before = spots[i - 1], middle = (before.x + x) / 2;
    return `C${middle} ${before.y} ${middle} ${y} ${x} ${y}`;
  }).join(' ');
}

export type Point = { key: string; label: string; spoken: string };
/**
 * A line pulled up from the floor like a band, one tappable column per point.
 * `layers` are drawn back to front and each keeps its own colour.
 */
export function ChartLine({ points, layers, dots, low, high, inks, seen, picked, onPick, height, floor }: {
  points: Point[]; layers: { values: number[]; tint: string; wash?: boolean }[];
  /** Loose readings behind a trend line. */
  dots?: number[]; low: number; high: number; inks: Inks; seen: boolean; height: number; floor?: boolean;
  picked?: string; onPick(key: string | undefined): void;
}) {
  const quiet = useReduceMotion();
  const [width, setWidth] = useState(0);
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => {
    if (quiet) at.value = 1;
    else if (seen) at.value = withDelay(chart.step, withSpring(1, spring.stretch));
  }, [at, quiet, seen]);
  const rise = useAnimatedStyle(() => ({ transform: [{ scaleY: at.value }, { skewX: `${(1 - at.value) * chart.recoil}deg` }] }));
  const last = points.length - 1, inset = chart.halo;
  const spot = (value: number, i: number): Spot => ({
    x: last ? inset + (width - inset * 2) * i / last : width / 2,
    y: inset + (height - inset * 2) * (1 - (value - low) / Math.max(0.001, high - low)),
  });
  const chosen = points.findIndex(point => point.key === picked);
  const head = chosen < 0 ? last : chosen;
  const top = layers[layers.length - 1];
  const tip = width > 0 ? spot((dots ?? top.values)[head], head) : null;
  return <View>
    <View style={{ height }} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && <Animated.View aria-hidden pointerEvents="none" style={[p.lineBox, !quiet && rise]}>
        <Svg width={width} height={height}>
          {floor && <Path d={`M0 ${height - 0.5}H${width}`} stroke={inks.base} strokeWidth={chart.rule} />}
          {dots?.map((value, i) => {
            const { x, y } = spot(value, i);
            return <Circle key={i} cx={x} cy={y} r={chart.rawDot} fill={inks.wash} />;
          })}
          {[...layers].reverse().map(({ values, tint, wash }, i) => {
            const spots = values.map(spot), path = curve(spots);
            return <React.Fragment key={i}>
              {wash && last > 0 && <Path d={`${path}V${height}H${spots[0].x}Z`} fill={inks.wash} opacity={chart.wash} />}
              {last > 0 && <Path d={path} fill="none" stroke={tint} strokeWidth={chart.line} strokeLinecap="round" strokeLinejoin="round" />}
            </React.Fragment>;
          })}
          {tip && <>
            {chosen >= 0 && <Path d={`M${tip.x} ${tip.y}V${height}`} stroke={inks.text} strokeWidth={chart.rule} />}
            <Circle cx={tip.x} cy={tip.y} r={chart.halo} fill={inks.main} opacity={chart.faint} />
            <Circle cx={tip.x} cy={tip.y} r={chart.dot} fill={color.surface} stroke={dots ? inks.main : top.tint} strokeWidth={chart.ring} />
          </>}
        </Svg>
      </Animated.View>}
      <View style={p.lineColumns}>
        {points.map(point => <Pressable key={point.key} accessibilityRole="button" accessibilityLabel={point.spoken}
          {...chosenState(point.key === picked)} style={p.lineColumn}
          onPress={() => onPick(point.key === picked ? undefined : point.key)} />)}
      </View>
    </View>
    <View style={p.lineFeet} aria-hidden>
      {points.map(point => <View key={point.key} style={p.lineFoot}>
        {!!point.label && <T kind="small" style={[p.lineName, { color: inks.quiet }]}>{point.label}</T>}
      </View>)}
    </View>
  </View>;
}
