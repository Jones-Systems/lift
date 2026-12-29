// The two charts of Progress. Weeks and months are bars that stand on one line, lifetime is a line that only ever rises.
// A finger on the chart, tapping or dragging, chooses the nearest one, and the screen above follows at once.
import React, { useEffect, useRef, useState } from 'react';
import { Platform, View, type GestureResponderEvent, type ViewProps } from 'react-native';
import Animated, { type CSSAnimationKeyframes } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { commas } from '../../data';
import { useCalm, useSeen } from '../../motion';
import { useForm } from '../../store';
import { useLight } from '../../theme';
import { round, size, space } from '../../tokens';
import { T } from '../../ui';
import { useTravel } from './bits';
import { chart, veil } from './tokens';

export type Mark = { key: string; /** Workouts, or all of it when there is one part. */ main: number; /** Exercise snacks, on top. */ extra: number; tick: string; said: string };
type Props = { label: string; marks: Mark[]; chosen: number; onChoose: (n: number) => void; width: number; height: number; /** A finer reading: lines to read against. */ fine?: boolean };
export const short = (n: number, room = true) => n >= 1000 ? `${room && n < 10000 ? (n / 1000).toFixed(1).replace('.0', '') : Math.round(n / 1000)}k` : String(Math.round(n));
/** Round steps to read against, three at most. */
export function steps(top: number): number[] { const raw = top / 3.6, ten = 10 ** Math.floor(Math.log10(raw || 1)), by = [1, 1.5, 2, 2.5, 5, 10].map(n => n * ten).find(n => n >= raw)!; return [1, 2, 3].map(n => n * by).filter(n => n <= top); }

/** Everything a finger, the arrow keys and a screen reader need to move along a chart. Keys may step past the edge, to the weeks before or after. */
function reachOf(count: number, chosen: number, choose: (n: number) => void, at: (x: number) => number, label: string, said: string): ViewProps {
  const point = (e: GestureResponderEvent) => { const n = Math.min(count - 1, Math.max(0, at(e.nativeEvent.locationX))); if (n !== chosen) choose(n); }, by = (d: number) => choose(chosen + d);
  return {
    accessible: true, accessibilityRole: 'adjustable', accessibilityLabel: label, 'aria-valuemin': 0, 'aria-valuemax': count - 1, 'aria-valuenow': chosen, 'aria-valuetext': said, accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }], onAccessibilityAction: e => by(e.nativeEvent.actionName === 'increment' ? 1 : -1),
    onStartShouldSetResponder: () => true, onMoveShouldSetResponder: () => true, onResponderGrant: point, onResponderMove: point, onResponderTerminationRequest: () => true,
    ...(Platform.OS === 'web' ? { tabIndex: 0, onKeyDown: (e: { key: string; preventDefault: () => void }) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); by(d); } } } : {}),
  } as ViewProps;
}
const hand = Platform.OS === 'web' ? { touchAction: 'pan-y', cursor: 'pointer', userSelect: 'none' } as never : undefined;

/** Lines to read against, with their amounts at the left. */
function Ground({ top, width, height }: { top: number; width: number; height: number }) {
  const l = useLight();
  return <>{steps(top).map(n => <View key={n} style={{ position: 'absolute', left: 0, width, bottom: n / top * height, height: chart.grid, backgroundColor: l.track }}><T kind="tab" soft style={{ position: 'absolute', left: 0, bottom: space.hair }}>{short(n)}</T></View>)}</>;
}

export function Bars({ label, marks, chosen, onChoose, width, height, fine }: Props) {
  const l = useLight(), { s } = useForm(), warm = l.id === 'friendly', travel = useTravel(), slide = useTravel(0.6), [ref, seen] = useSeen(), [grown, setGrown] = useState(false), n = marks.length;
  useEffect(() => { if (!seen) return; const id = setTimeout(() => setGrown(true), 900); return () => clearTimeout(id); }, [seen]);
  const left = fine ? size.badge : 0, slot = (width - left) / n, wide = slot > size.badge - space.tight, bar = Math.min(chart.bar, slot - (wide ? chart.gap : chart.lean)), corner = warm ? bar / 2 : Math.min(round.track, bar / 3), every = wide ? 1 : s.large ? 4 : 3;
  const sum = (m: Mark) => m.main + m.extra, top = Math.max(1, ...marks.map(sum)) * 1.02, best = marks.reduce((b, m, i) => sum(m) > sum(marks[b]) ? i : b, 0);
  return <View ref={ref}><View {...reachOf(n, chosen, onChoose, x => Math.floor((x - left) / slot), label, marks[chosen]?.said ?? '')} style={[{ width, height: chart.head + height + chart.foot }, hand]}>
    <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: slot, transform: [{ translateX: left + chosen * slot }], backgroundColor: l.actionSoft, borderRadius: warm ? round.medium : round.small, transitionProperty: 'transform', ...slide }} />
    {fine && <View pointerEvents="none" style={{ position: 'absolute', top: chart.head, left: 0, width, height }}><Ground top={top} width={width} height={height} /></View>}
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left, height: chart.head + height, flexDirection: 'row', alignItems: 'flex-end' }}>
      {marks.map((m, i) => { const on = i === chosen, all = sum(m), wait = grown ? 0 : i * (warm ? 55 : 32), h = (v: number) => seen ? Math.max(v ? space.hair : 0, v / top * height) : 0;
        return <View key={m.key} style={{ width: slot, alignItems: 'center' }}>
          {(wide || on || i === best) && all > 0 && <Animated.View style={{ width: slot + space.wide, marginBottom: space.hair, opacity: seen ? 1 : 0, transitionProperty: 'opacity', transitionDuration: 160, transitionDelay: wait }}><T kind={on ? 'label' : 'small'} color={on ? l.ink : l.soft} numberOfLines={1} center>{short(all, wide)}</T></Animated.View>}
          <View>
            {m.extra > 0 && <Animated.View style={{ width: bar, height: h(m.extra), marginBottom: chart.seam, backgroundColor: l.second, borderTopLeftRadius: corner, borderTopRightRadius: corner, borderBottomLeftRadius: space.hair, borderBottomRightRadius: space.hair, transitionProperty: ['height', 'backgroundColor'], transitionDelay: wait + (grown ? 0 : 120), ...travel }} />}
            <Animated.View style={{ width: bar, height: all ? h(m.main) : space.tight, backgroundColor: !all ? l.track : on ? l.mark : l.markSoft, borderTopLeftRadius: m.extra ? space.hair : corner, borderTopRightRadius: m.extra ? space.hair : corner, borderBottomLeftRadius: space.tight, borderBottomRightRadius: space.tight, transitionProperty: ['height', 'backgroundColor'], transitionDelay: wait, ...travel }} />
          </View></View>; })}
    </View>
    <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left, width: width - left, height: chart.foot }}>{marks.map((m, i) => { const mid = (i + 0.5) * slot, late = mid + size.field / 2 > n * slot; return (n - 1 - i) % every === 0 && <T key={m.key} kind="tab" color={i === chosen ? l.ink : l.soft} numberOfLines={1} style={{ position: 'absolute', bottom: space.tight, width: wide ? slot : size.field, left: wide ? i * slot : late ? n * slot - size.field : mid - size.field / 2, textAlign: late && !wide ? 'right' : 'center' }}>{m.tick}</T>; })}</View>
  </View></View>;
}

/** How steep a rounded line is at each point, so that it passes through all of them and never dips between two. */
const slopes = (p: [number, number][]) => { const d = p.slice(1).map(([x, y], i) => (y - p[i][1]) / (x - p[i][0])); return p.map((_, i) => i === 0 ? d[0] ?? 0 : i === p.length - 1 ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); };
/** Rounded for the friendly light, straight from week to week for the clinical one. */
const through = (p: [number, number][], warm: boolean) => { const m = slopes(p); return p.map(([x, y], i) => { if (!i) return `M${x} ${y}`; if (!warm) return `L${x} ${y}`; const [a, b] = p[i - 1], h = (x - a) / 3; return `C${a + h} ${b + m[i - 1] * h} ${x - h} ${y - m[i] * h} ${x} ${y}`; }).join(''); };
export function Rise({ label, marks, chosen, onChoose, width, height, fine }: Props) {
  const l = useLight(), warm = l.id === 'friendly', still = useCalm(), [ref, seen] = useSeen(), [drawn, setDrawn] = useState(false), n = marks.length, end = marks[n - 1], top = Math.max(1, end.main + end.extra) * 1.02, wide = width - chart.dot;
  const x = (i: number) => chart.dot / 2 + (n < 2 ? 0 : i / (n - 1) * wide), y = (v: number) => height - v / top * height, all = marks.map((m, i): [number, number] => [x(i), y(m.main + m.extra)]), main = marks.map((m, i): [number, number] => [x(i), y(m.main)]);
  const line = through(all, warm), under = through(main, warm), two = end.extra > 0, [px, py] = all[chosen] ?? all[n - 1], ms = warm ? 1300 : 900, go = seen && !still;
  useEffect(() => { if (!seen) return; const id = setTimeout(() => setDrawn(true), still ? 0 : ms); return () => clearTimeout(id); }, [seen, still, ms]);
  // The line is uncovered from the left at the pace of its leading point, so the point draws it.
  const stops = Array.from({ length: 21 }, (_, i) => { const t = i / 20, f = (warm ? 1 - (1 - t) ** 1.7 : 1 - (1 - t) ** 2.4) * (n - 1), a = Math.min(n - 1, Math.floor(f)), b = Math.min(n - 1, a + 1), k = f - a; return { at: `${i * 5}%`, x: x(f), y: all[a][1] + (all[b][1] - all[a][1]) * k }; });
  const uncover = Object.fromEntries(stops.map((s, i) => [s.at, { width: i === 20 ? width : s.x }])) as CSSAnimationKeyframes, lead = Object.fromEntries(stops.map(s => [s.at, { transform: [{ translateX: s.x - chart.dot / 2 }, { translateY: s.y - chart.dot / 2 }] }])) as CSSAnimationKeyframes, pace = { animationDuration: ms, animationTimingFunction: 'linear' as const, animationFillMode: 'both' as const };
  const months = marks.flatMap((m, i) => i === 0 || m.tick !== marks[i - 1].tick ? [{ m, i }] : []), sparse = width / Math.max(1, months.length) < size.badge;
  return <View ref={ref}><View {...reachOf(n, chosen, onChoose, at => Math.round((at - chart.dot / 2) / wide * (n - 1)), label, marks[chosen]?.said ?? '')} style={[{ width, height: chart.head + height + chart.foot }, hand]}>
    <View pointerEvents="none" style={{ position: 'absolute', top: chart.head, left: 0, width, height }}>
      {fine && <Ground top={top} width={width} height={height} />}
      <Animated.View style={[{ width: seen ? width : 0, height, overflow: 'hidden' }, go && { animationName: uncover, ...pace }]}><Svg width={width} height={height}>
        <Path d={`${under}L${x(n - 1)} ${height}L${x(0)} ${height}Z`} fill={l.mark} fillOpacity={veil.area} />
        {two && <Path d={`${line}${through([...main].reverse(), warm).replace('M', 'L')}Z`} fill={l.ink} fillOpacity={veil.rest} />}
        <Path d={under} stroke={l.mark} strokeWidth={chart.stroke} strokeLinejoin="round" strokeLinecap="round" fill="none" />{two && <Path d={line} stroke={l.ink} strokeWidth={chart.stroke} strokeLinejoin="round" strokeLinecap="round" fill="none" />}
      </Svg></Animated.View>
      {drawn && <View style={{ position: 'absolute', top: py, left: px, width: chart.grid, height: height - py, backgroundColor: l.soft }} />}
      {seen && <Animated.View style={[{ position: 'absolute', top: 0, left: 0, width: chart.dot, height: chart.dot, borderRadius: round.pill, backgroundColor: two ? l.ink : l.mark, borderWidth: chart.ring, borderColor: l.plate, transform: [{ translateX: px - chart.dot / 2 }, { translateY: py - chart.dot / 2 }] }, go && !drawn && { animationName: lead, ...pace }]} />}
    </View>
    {drawn && <View pointerEvents="none" style={{ position: 'absolute', top: Math.max(0, py - space.hair), width: size.picture, left: Math.min(width - size.picture, Math.max(0, px - size.picture / 2)) }}><T kind="label" numberOfLines={1} style={{ textAlign: px + size.picture / 2 > width ? 'right' : px < size.picture / 2 ? 'left' : 'center' }}>{commas(marks[chosen].main + marks[chosen].extra)}</T></View>}
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0, width, height: chart.foot }}>{months.map(({ m, i }, k) => (!sparse || k % 2 === 0) && <T key={m.key} kind="tab" soft numberOfLines={1} style={{ position: 'absolute', bottom: space.tight, left: Math.min(width - size.mark, Math.max(0, x(i) - space.tight)) }}>{m.tick}</T>)}</View>
  </View></View>;
}
