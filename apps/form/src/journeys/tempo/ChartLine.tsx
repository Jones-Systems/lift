import React, { useEffect, useRef, useState } from 'react';
import { Platform, View, type GestureResponderEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { chart, p, type Inks } from './progress.tokens';
import { color, spring } from './tokens';
import { T, useLayout } from './ui';

type Spot = { x: number; y: number };
/** A smooth line that never rises above or dips below its own points. */
function curve(spots: Spot[]) {
  return spots.map(({ x, y }, i) => {
    if (!i) return `M${x} ${y}`;
    const before = spots[i - 1], middle = (before.x + x) / 2;
    return `C${middle} ${before.y} ${middle} ${y} ${x} ${y}`;
  }).join(' ');
}

/** The web build reads aria values, and needs the chart to take keyboard focus. */
const webValue = (now: number, max: number, text?: string) => Platform.OS !== 'web' ? {}
  : { tabIndex: 0 as const, 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': now, 'aria-valuetext': text };

export type Point = { key: string; label: string; spoken: string };
/**
 * A line pulled up from the floor like a band. The whole chart is one target: touch it or slide along it
 * and the nearest point reads itself out. `layers` are drawn back to front and each keeps its own colour.
 */
export function ChartLine({ label, points, layers, dots, low, high, inks, seen, picked, onPick, height, floor, ends }: {
  label: string; points: Point[]; layers: { values: number[]; tint: string; edge?: string; wash?: boolean }[];
  /** Loose readings behind a trend line. */
  dots?: number[]; low: number; high: number; inks: Inks; seen: boolean; height: number; floor?: boolean;
  /** The first and last value, written beside their points. */ ends?: [string, string];
  picked?: string; onPick(key: string | undefined): void;
}) {
  const quiet = useReduceMotion();
  const { scale } = useLayout();
  const [width, setWidth] = useState(0);
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => {
    if (quiet) at.value = 1;
    else if (seen) at.value = withDelay(chart.step, withSpring(1, spring.stretch));
  }, [at, quiet, seen]);
  const rise = useAnimatedStyle(() => ({ transform: [{ scaleY: at.value }] }));
  const last = points.length - 1, inset = chart.halo, sky = ends ? inset + chart.cap * scale : inset;
  const spot = (value: number, i: number): Spot => ({
    x: last ? inset + (width - inset * 2) * i / last : width / 2,
    y: sky + (height - sky - inset) * (1 - (value - low) / Math.max(0.001, high - low)),
  });
  const chosen = points.findIndex(point => point.key === picked);
  const head = chosen < 0 ? last : chosen;
  const top = layers[layers.length - 1];
  // Sliding needs a clearly sideways move, so the page still scrolls under a finger that starts on the chart.
  const touch = useRef({ x: 0, y: 0, sliding: false });
  const nearest = (event: GestureResponderEvent) => Math.max(0, Math.min(last, Math.round((event.nativeEvent.locationX - inset) / Math.max(1, width - inset * 2) * last)));
  const choose = (index: number) => { const { key } = points[index]; if (key !== picked) onPick(key); };
  const slide = (event: GestureResponderEvent) => {
    const { pageX, pageY } = event.nativeEvent, now = touch.current;
    if (!now.sliding && Math.abs(pageX - now.x) > chart.slide && Math.abs(pageX - now.x) > Math.abs(pageY - now.y)) now.sliding = true;
    if (now.sliding) choose(nearest(event));
  };
  const release = (event: GestureResponderEvent) => {
    const { sliding, x, y } = touch.current, { pageX, pageY } = event.nativeEvent;
    if (sliding || Math.hypot(pageX - x, pageY - y) > chart.slide) return;
    const index = nearest(event);
    if (points[index].key === picked) onPick(undefined); else choose(index);
  };
  const step = (by: number) => choose(Math.max(0, Math.min(last, head + by)));
  const key = (event: { key: string; preventDefault(): void }) => {
    const by = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 0;
    if (by) { event.preventDefault(); step(by); }
  };
  const ending = (i: number, text: string) => <T key={i} kind="small" aria-hidden style={[p.end, i ? { right: 0 } : { left: 0 }, { color: inks.text,
    top: Math.max(0, Math.min(spot(top.values[i], i).y, spot((dots ?? top.values)[i], i).y) - chart.halo - chart.cap * scale) }]}>{text}</T>;
  // A name that would run into the next one steps aside.
  const fits = (index: number) => {
    const { label: text } = points[index], next = points.findIndex((point, i) => i > index && point.label);
    return !!text && (index === last || next < 0 || next === last && (next - index) * width / points.length > (text.length + points[next].label.length) * chart.digit * scale || next !== last && (next - index) * width / points.length > (text.length + 1) * chart.digit * scale);
  };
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
          {[...layers].reverse().map(({ values, tint, edge, wash }, i) => {
            const spots = values.map(spot), path = curve(spots);
            return <React.Fragment key={i}>
              {wash && last > 0 && <Path d={`${path}V${height}H${spots[0].x}Z`} fill={inks.wash} opacity={chart.wash} />}
              {last > 0 && edge && <Path d={path} fill="none" stroke={edge} strokeWidth={chart.line + chart.casing} strokeLinecap="round" strokeLinejoin="round" />}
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
      {ends && width > 0 && chosen < 0 && last > 0 && [ending(0, ends[0]), ending(last, ends[1])]}
      <View accessible accessibilityRole="adjustable" accessibilityLabel={label} aria-label={label} style={p.lineTouch}
        accessibilityValue={{ min: 0, max: last, now: head, text: points[head]?.spoken }} {...webValue(head, last, points[head]?.spoken)}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === 'increment' ? 1 : -1)}
        {...(Platform.OS === 'web' ? { onKeyDown: key } : {})}
        onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => !touch.current.sliding}
        onResponderGrant={event => { touch.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, sliding: false }; }}
        onResponderMove={slide} onResponderRelease={release} />
    </View>
    <View style={p.lineFeet} aria-hidden>
      {points.map((point, i) => <View key={point.key} style={p.lineFoot}>
        {fits(i) && <T kind="small" style={[p.lineName, i === last && last > 0 && p.lineEnd, { color: inks.quiet }]}>{point.label}</T>}
      </View>)}
    </View>
  </View>;
}
