import React, { useId, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { Journey } from '../model';
import { dayText } from '../dates';
import { count, dateText, numberText, sessionDate, type Point } from './records';
import { art, chart, type Styles } from './tokens';

export function Chevron({ s, direction = 'right' }: { s: Styles; direction?: 'right' | 'back' | 'down' | 'up' }) {
  const icon = art.chevron;
  return <Svg accessible={false} width={icon.size} height={icon.size} viewBox={icon.box}>
    <Path d={icon[direction]} stroke={s.c.action} fill="none" strokeWidth={icon.stroke} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}

/** Tempo's mark. Harbor has none. */
export function Signature({ s }: { s: Styles }) {
  const mark = art.tempo;
  return <Svg accessible={false} width={mark.width} height={mark.height} viewBox={mark.box}>
    <Path d={mark.blue} fill={s.c.line} /><Path d={mark.lime} fill={s.c.accent} />
  </Svg>;
}

type Props = {
  j: Journey; s: Styles; points: Point[]; label: string; unit: string; compact?: boolean;
};

type SliderProps = {
  label: string; index: number; last: number; valueText: string; width: number;
  select: (index: number) => void; selectAt: (x: number) => void;
  open: () => void; children: React.ReactNode;
};

// Browser pointer positions are viewport pixels. Measure the displayed chart
// so a scaled preview and a full-size phone select the same SVG point.
function WebSlider({ label, index, last, valueText, width, select, selectAt, open, children }: SliderProps) {
  const point = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width > 0) selectAt((event.clientX - rect.left) * width / rect.width);
  };
  return <div role="slider" tabIndex={0} aria-label={label} aria-orientation="horizontal"
    aria-valuemin={1} aria-valuemax={last + 1} aria-valuenow={index + 1} aria-valuetext={valueText}
    style={{ cursor: 'crosshair', touchAction: 'pan-y', userSelect: 'none' }}
    onPointerDown={event => {
      if (event.button !== 0 || !event.isPrimary) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      point(event);
    }}
    onPointerMove={event => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) point(event);
    }}
    onKeyDown={event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      switch (event.key) {
        case 'ArrowLeft': case 'ArrowDown': select(index - 1); break;
        case 'ArrowRight': case 'ArrowUp': select(index + 1); break;
        case 'PageDown': select(Math.max(0, index - 5)); break;
        case 'PageUp': select(Math.min(last, index + 5)); break;
        case 'Home': select(0); break;
        case 'End': select(last); break;
        case 'Enter': case ' ': if (!event.repeat) open(); break;
        default: return;
      }
      event.preventDefault();
    }}>{children}</div>;
}

export function Trend({ j, s, points, label, unit, compact }: Props) {
  const gradient = 'trend' + useId().replace(/[^a-z0-9]/gi, '');
  const [width, setWidth] = useState(chart.width);
  const [picked, pick] = useState<string>();
  const motion = useSharedValue(chart.full);
  const feedback = useAnimatedStyle(() => ({
    opacity: motion.value, transform: [{ translateY: (1 - motion.value) * chart.rise }],
  }));
  if (!points.length) return null;

  const last = points.length - 1;
  const match = points.findIndex(p => p.row.session.id === picked);
  const index = match < 0 ? last : match;
  const { row, value } = points[index];
  const quiet = j.quiet || j.data.prefs.reducedMotion;
  const select = (next: number) => {
    if (!Number.isInteger(next) || next < 0 || next > last || next === index) return;
    pick(points[next].row.session.id);
    if (!quiet) {
      motion.value = chart.fade;
      motion.value = withTiming(chart.full, { duration: s.duration });
    }
  };
  const open = () => j.go('detail', { session: row.session });
  const height = !last ? chart.single : compact ? chart.short : chart.height;
  const { inset } = chart;
  const span = width - inset * 2;
  const peak = points.reduce((high, p) => Math.max(high, p.value), 0);
  const baseline = height - inset;
  const positions = points.map((point, i) => ({
    x: inset + (last ? span * i / last : span / 2),
    y: last ? baseline - (peak ? point.value / peak : 0) * (height - inset * 2) : height / 2,
  }));
  const path = positions.map(({ x, y }, i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ');
  const cursor = positions[index];
  const sameDay = points[index - 1]?.row.day === row.day || points[index + 1]?.row.day === row.day;
  const date = sameDay ? sessionDate(row, j.data.schedule?.value?.zone) : dateText(row.day);
  const formatted = (n: number) => unit === 'sets' || unit === 'reps'
    ? count(n, unit.slice(0, -1)) : `${numberText(n)} ${unit}`;
  const reading = formatted(value);
  const previous = points[index - 1];
  const axis = (p: Point) => dayText(p.row.day, { day: 'numeric', month: 'short',
    ...(points[0].row.day.slice(0, 4) !== points[last].row.day.slice(0, 4) && { year: '2-digit' }) });

  const valueText = `${date}, ${reading}, workout ${index + 1} of ${points.length}`;
  const selectAt = (x: number) => {
    if (Number.isFinite(x)) select(Math.round(Math.min(1, Math.max(0, (x - inset) / span)) * last));
  };
  // Totals start from zero, so they are bars. One movement over time is a line.
  const bars = !compact && points.length <= chart.maxDots;
  const wide = Math.min(chart.bar, span / points.length * chart.share);
  const calm = <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {last > 0 && <Text style={[s.meta, s.peak]}>{'Highest · ' + formatted(peak)}</Text>}
    <Svg width={chart.stretch} height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      {last > 0 && <Path d={`M0 ${inset}H${width}`} stroke={s.c.rule} strokeWidth={chart.grid} />}
      <Path d={`M0 ${baseline}H${width}`} stroke={s.c.rule} strokeWidth={chart.grid} />
      {bars || !last ? positions.map(({ x, y }, i) => {
        const top = last ? y : inset, corner = Math.min(chart.corner, wide / 2, Math.max(0, baseline - top));
        return <Path key={i} fill={s.c.line} opacity={i === index ? chart.full : chart.rest}
          d={`M${x - wide / 2} ${baseline}V${top + corner}q0 ${-corner} ${corner} ${-corner}H${x + wide / 2 - corner}q${corner} 0 ${corner} ${corner}V${baseline}Z`} />;
      }) : <>
        <Path d={`M${cursor.x} ${inset}V${baseline}`} stroke={s.c.rule} strokeWidth={chart.grid} />
        <Path d={path} fill="none" stroke={s.c.line} strokeWidth={s.stroke} strokeLinecap="round" strokeLinejoin="round" />
        {points.length <= chart.maxDots && positions.map(({ x, y }, i) => <Circle key={i} cx={x} cy={y} r={chart.point} fill={s.c.line} />)}
        <Circle cx={cursor.x} cy={cursor.y} r={chart.picked} fill={s.c.line} />
      </>}
    </Svg>
  </View>;
  const plot = s.harbor ? calm : <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width={chart.stretch} height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={gradient} x1={chart.none} y1={chart.none} x2={chart.none} y2={chart.full}>
          <Stop offset={chart.none} stopColor={s.c.area} stopOpacity={chart.fade} />
          <Stop offset={chart.full} stopColor={s.c.area} stopOpacity={chart.none} />
        </LinearGradient>
      </Defs>
      {(last ? [inset, height / 2, baseline] : [height / 2]).map(y =>
        <Path key={y} d={`M${inset} ${y}H${width - inset}`} stroke={s.c.area}
          strokeDasharray={y === baseline ? undefined : chart.dash} strokeWidth={chart.grid} />)}
      {last > 0 && <>
        <Path d={`${path}V${baseline}H${inset}Z`} fill={`url(#${gradient})`} />
        <Path d={path} fill="none" stroke={s.c.line} strokeWidth={s.stroke} strokeLinecap="round" strokeLinejoin="round" />
      </>}
      {points.length <= chart.maxDots && positions.map(({ x, y }, i) =>
        <Circle key={i} cx={x} cy={y} r={chart.dot} fill={s.c.canvas} stroke={s.c.line} strokeWidth={s.stroke} />)}
      {last > 0 && <Path d={`M${cursor.x} ${cursor.y}V${baseline}`} stroke={s.c.line} strokeWidth={chart.grid} />}
      <Circle cx={cursor.x} cy={cursor.y} r={chart.halo} fill={s.c.line} opacity={chart.haloOpacity} />
      <Circle cx={cursor.x} cy={cursor.y} r={chart.cursor} fill={s.c.accent} stroke={s.c.line} strokeWidth={s.stroke} />
    </Svg>
  </View>;

  return <View style={s.nearby}>
    <View onLayout={({ nativeEvent: { layout } }) => { if (layout.width > inset * 2) setWidth(layout.width); }}>
      {Platform.OS === 'web' && last > 0
        ? <WebSlider {...{ label, index, last, valueText, width, select, selectAt, open }}>{plot}</WebSlider>
        : <Pressable accessible accessibilityRole={last ? 'adjustable' : 'button'} accessibilityLabel={label}
          accessibilityValue={{ min: 1, max: points.length, now: index + 1,
            text: valueText }}
          accessibilityHint={last ? 'Adjust to choose a workout. Activate to open it.' : 'Open this workout.'}
          accessibilityActions={last ? [{ name: 'increment' }, { name: 'decrement' }, { name: 'activate', label: 'Open workout' }] : undefined}
          onAccessibilityAction={({ nativeEvent: { actionName } }) => {
            if (actionName === 'increment') select(index + 1);
            if (actionName === 'decrement') select(index - 1);
            if (actionName === 'activate') open();
          }}
          onPress={event => last ? selectAt(event?.nativeEvent?.locationX) : open()}
          style={({ pressed }) => [pressed && s.feedback]}>{plot}</Pressable>}
    </View>
    {last > 0 && <View style={s.split}>
      <Text style={s.meta}>{axis(points[0])}</Text>
      {!s.large && <Text style={s.meta}>{s.harbor ? 'Tap a workout to read it' : 'Tap to explore'}</Text>}
      <Text style={s.meta}>{axis(points[last])}</Text>
    </View>}
    <Animated.View style={quiet ? undefined : feedback}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${row.session.routine.name}, ${date}, ${reading}`}
        onPress={open} style={({ pressed }) => [s.inline, s.pick, pressed && s.feedback]}>
        {!s.harbor && <View style={s.mark} />}
        <View style={s.column}>
          <Text style={s.small}>{`${date} · ${reading}`}</Text>
          <Text style={s.meta}>{row.session.routine.name}</Text>
        </View>
        <Chevron s={s} />
      </Pressable>
    </Animated.View>
    {compact && previous && <Text style={s.meta}>
      {`Previous · ${dateText(previous.row.day)} · ${formatted(previous.value)}`}
    </Text>}
  </View>;
}
