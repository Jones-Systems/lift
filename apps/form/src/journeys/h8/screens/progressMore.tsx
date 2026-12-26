import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useApp, useTheme } from '../app';
import { buckets, dayMonth, loadText, moves, number, type Bucket, type Entry, type Span } from '../data/sample';
import { useCount, useGrow, useSeen } from '../parts/motion';
import { mix } from '../parts/paint';
import { Paper, T, Tap } from '../parts/ui';
import { Columns, PenLine, type Column } from './progressParts';
import { axisOf, minutesFinding, minutesSummary, monthYear, named, plural, setsByMuscle, strength, workoutsIn } from './progressWords';
import { plot, s } from './progress.tokens';

/* ---------- Every workout, one leaf each ---------- */
const LEAF = 'M0 0C-6.2 -5.4 -6 -13.2 0 -18.5C6 -13.2 6.2 -5.4 0 0Z';
const STEP = 7.4, FOOT = 12;
const stemHeight = (n: number) => FOOT + Math.max(0, n - 1) * STEP + 20;

/** The richer passage: a stem for each month and a leaf for each workout. Friendly plants rounder seeds. */
export function Garden({ entries, page }: { entries: readonly Entry[]; page: number }) {
  const { c, space, shape, composed, scale } = useTheme(), { go } = useApp();
  const [ref, seen] = useSeen();
  const months = useMemo(() => buckets(entries, 'lifetime'), [entries]);
  const done = months.map(b => workoutsIn(entries, b, 'lifetime')), all = done.reduce((a, b) => a + b, 0);
  const minutes = months.reduce((n, b) => n + b.workoutMinutes + b.snackMinutes, 0);
  const count = useCount(all, seen, 1300), hours = useCount(Math.floor(minutes / 60), seen, 1300);
  const side = composed ? space.gutter : 18, across = page / scale < 350 ? 4 : 5, wide = Math.floor((composed ? page - side * 2 : page - space.gutter * 2 - side * 2) / across);
  return <View ref={ref} style={[s.deep, composed ? [shape.panel, { marginHorizontal: -space.gutter, paddingHorizontal: side, borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }] : [shape.panel, { paddingHorizontal: side }]]}>
    <Paper tone="deep" />
    <T role="heading" tone="onDeep" accessibilityRole="header">{composed ? 'Every workout is a leaf.' : 'Every workout so far'}</T>
    <View style={s.deepFigures}>
      <View accessible aria-label={plural(all, 'workout')}><T role="figureLarge" tone="onDeepAccent">{number(count)}</T><T role="note" tone="onDeepSoft">{all === 1 ? 'workout' : 'workouts'}</T></View>
      <View accessible aria-label={plural(Math.floor(minutes / 60), 'hour') + ' of moving'}><T role="figureLarge" tone="onDeepAccent">{number(hours)}</T><T role="note" tone="onDeepSoft">hours of moving</T></View>
    </View>
    <View style={s.garden}>
      {months.map((b, i) => <Tap key={b.key} label={monthYear(b.key + '-01') + ', ' + plural(done[i], 'workout') + '. Open in history'} onPress={() => go('history', { date: b.key + '-01' })}
        style={[s.stem, { width: wide }]}>
        <Stem n={done[i]} on={seen} delay={i * 70} seed={i} current={b.current} />
        <T role="note" tone="onDeep">{done[i]}</T>
        <T role="note" tone="onDeepSoft" numberOfLines={1}>{b.label}</T>
      </Tap>)}
    </View>
  </View>;
}
function Stem({ n, on, delay, seed, current }: { n: number; on: boolean; delay: number; seed: number; current: boolean }) {
  const { c, composed } = useTheme();
  const grow = useGrow(on, delay);
  const tall = stemHeight(n), lean = seed % 2 ? 1 : -1, shade = mix(c.onDeepAccent, c.deep, 0.3);
  const shown = useAnimatedStyle(() => ({ height: tall * Math.min(1, Math.max(0.06, grow.value)), transform: [{ rotate: (composed ? lean * 7 * (1 - grow.value) : 0) + 'deg' }] }));
  return <Reanimated.View style={[s.stemClip, { transformOrigin: 'bottom center' }, shown]}>
    <Svg width={44} height={tall} viewBox={`-22 ${-tall} 44 ${tall}`}>
      {composed ? <>
        <Path d={`M0 0C${lean * 3} ${-tall * 0.3} ${-lean * 3} ${-tall * 0.6} 0 ${-tall + 14}`} stroke={c.onDeepSoft} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        {Array.from({ length: n }, (_, i) => { const top = i === n - 1, side = (i % 2 ? 1 : -1) * lean;
          return <G key={i} y={-FOOT - i * STEP} rotation={top ? 0 : side * 56} ><Path d={LEAF} fill={current ? c.onDeep : side > 0 ? c.onDeepAccent : shade} /></G>; })}
      </> : Array.from({ length: n }, (_, i) => <Circle key={i} cx={(i % 2 ? 1 : -1) * 7.6} cy={-9 - Math.floor(i / 2) * 15.4} r={6.6} fill={current ? c.chart2 : c.action} />)}
    </Svg>
  </Reanimated.View>;
}

/* ---------- Minutes ---------- */
export function Minutes({ list, span, width, what }: { list: Bucket[]; span: Span; width: number; what: string }) {
  const { c, scale, composed, shape } = useTheme();
  const [ref, seen] = useSeen();
  const [chosen, choose] = useState<number | null>(null);
  const said = minutesFinding(list, span), all = list.map(b => b.workoutMinutes + b.snackMinutes), max = Math.max(...all, 1);
  const snacks = list.some(b => b.snackMinutes > 0), gutter = plot.gutter * scale, wide = width - gutter, slot = wide / list.length, height = plot.minutes;
  const fits = slot > 31 * scale, hrs = span !== 'week';
  const top = all.indexOf(max);
  const columns: Column[] = list.map((b, i) => ({ key: b.key, parts: [b.workoutMinutes, b.snackMinutes], open: b.current, ...axisOf(list, span, i),
    value: fits || i === top || i === list.length - 1 ? (hrs ? (all[i] / 60).toFixed(1) : number(all[i])) : undefined }));
  const now = list[list.length - 1], at = chosen ?? -1, picked = chosen === null ? null : list[at];
  const axisHeight = (span === 'month' ? plot.axisSmall : plot.axis) * scale;
  const line = 24 * scale, a = height * (1 - now.workoutMinutes / max / 2), b = height * (1 - (now.workoutMinutes + now.snackMinutes / 2) / max);
  const ya = Math.min(height - line / 2, Math.max(a, b + line)), yb = snacks ? Math.min(b, ya - line) : b;
  const right = wide - (slot - Math.min(plot.most, slot * plot.share)) / 2;
  return <View style={s.section} ref={ref}>
    <T role="heading" accessibilityRole="header">{said.headline}</T>
    <T tone="soft">{said.lead}</T>
    <View style={s.chartTop}>
      <Columns list={columns} width={wide} height={height} max={max} on={seen} chosen={chosen} onChoose={choose} label={'Minutes chart, ' + what.toLowerCase() + '.'} summary={minutesSummary(list, span)}
        tones={[c.chart, c.chart2]} valueRole="note" axisHeight={axisHeight} headroom={plot.headroom} tag={picked && { title: plural(all[at], 'minute'),
          note: named(picked, span) + (picked.snackMinutes ? ', ' + picked.snackMinutes + ' in snacks' : '') }} />
      <View pointerEvents="none" style={[s.sideLabel, { top: plot.headroom, width: gutter + slot, height }]} aria-hidden>
        <Svg width={gutter + slot} height={height}>
          <Path d={`M${right - wide + slot + 4} ${a}h6L${slot + 6} ${ya}h4`} stroke={c.soft} strokeWidth={1.3} fill="none" strokeLinecap="round" />
          {snacks && <Path d={`M${right - wide + slot + 4} ${b}h6L${slot + 6} ${yb}h4`} stroke={c.soft} strokeWidth={1.3} fill="none" strokeLinecap="round" />}
        </Svg>
        <T role="note" style={[s.sideLabel, { top: ya - line / 2, left: slot + 14 }]} numberOfLines={1}>Workouts</T>
        {snacks && <T role="note" style={[s.sideLabel, { top: yb - line / 2, left: slot + 14 }]} numberOfLines={1}>Snacks</T>}
      </View>
    </View>
    <T role="note" tone="soft" style={s.caption}>{hrs ? 'Hours' : 'Minutes'} each {span === 'week' ? 'week' : 'month'}, with short exercise snacks resting on top of workouts.</T>
  </View>;
}

/* ---------- Advanced ---------- */
export function StrengthLines({ entries, workout, width }: { entries: readonly Entry[]; workout?: string; width: number }) {
  const found = useMemo(() => strength(entries, workout), [entries, workout]);
  if (!found.length) return null;
  return <View style={s.section}>
    <T role="heading" accessibilityRole="header">Strength, movement by movement</T>
    <T tone="soft">Your best set of each, and the one repetition it suggests you could lift.</T>
    {found.map(f => <StrengthLine key={f.move} of={f} width={width} />)}
    <T role="note" tone="soft" style={s.caption}>An estimate from Epley’s formula: weight × (1 + repetitions ÷ 30). Each line follows the best of every month.</T>
  </View>;
}
function StrengthLine({ of, width }: { of: ReturnType<typeof strength>[number]; width: number }) {
  const { c } = useTheme();
  const [ref, seen] = useSeen();
  const values = of.points.map(p => p.value), low = Math.min(...values), high = Math.max(...values), h = s.strengthChart.height;
  const points = of.points.map((p, i): [number, number] => [7 + (width - 14) * (of.points.length > 1 ? i / (of.points.length - 1) : 1), 10 + (h - 20) * (high > low ? 1 - (p.value - low) / (high - low) : 0.5)]);
  const now = values[values.length - 1], from = values[0];
  return <View ref={ref} style={s.strength} accessible aria-label={moves[of.move].name + '. Best set ' + of.best.reps + ' at ' + loadText(of.move, of.best.load) + ', ' + dayMonth(of.bestOn) + '. Estimated one repetition ' + number(now) + ' pounds, from ' + number(from) + '.'}>
    <View style={s.strengthTop}><T role="subheading">{moves[of.move].name}</T><T role="figure">{number(now)} lb</T></View>
    <T role="note" tone="soft">Best set {of.best.reps} at {loadText(of.move, of.best.load)}, {dayMonth(of.bestOn)}.{number(now) !== number(from) ? (now > from ? ' Up' : ' Down') + ' from ' + number(from) + ' lb.' : ''}</T>
    <View style={s.strengthChart}>{points.length > 1 && <PenLine points={points} width={width} height={h} on={seen} tone={c.chart} />}</View>
  </View>;
}
export function Muscles({ entries, workout }: { entries: readonly Entry[]; workout?: string }) {
  const found = useMemo(() => setsByMuscle(entries, workout), [entries, workout]);
  if (!found.length) return null;
  return <View style={s.section}>
    <T role="heading" accessibilityRole="header">Sets by muscle, last week</T>
    <T tone="soft">One leaf is one set. A set counts for every muscle that works in it.</T>
    {found.map(f => <Muscle key={f.muscle} {...f} />)}
  </View>;
}
function Muscle({ muscle, sets }: { muscle: string; sets: number }) {
  const { c, composed } = useTheme();
  const [ref, seen] = useSeen();
  const grow = useGrow(seen);
  const shown = useAnimatedStyle(() => ({ width: (100 * Math.min(1, Math.max(0, grow.value)) + '%') as `${number}%` }));
  return <View ref={ref} style={s.muscle} accessible aria-label={muscle + ', ' + plural(sets, 'set')}>
    <T role="label">{muscle} <T role="note" tone="soft">{sets}</T></T>
    <Reanimated.View style={[s.stemClip, shown]}><View style={s.leaves}>
      {Array.from({ length: sets }, (_, i) => <Svg key={i} width={13} height={22} viewBox="-7 -20 14 22">{composed ? <Path d={LEAF} fill={c.chart} /> : <Circle cx={0} cy={-9} r={6} fill={c.chart} />}</Svg>)}
    </View></Reanimated.View>
  </View>;
}
