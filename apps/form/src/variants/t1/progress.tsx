// Progress reads as a sentence you can change: what you lifted, or how long you moved, over the weeks, months or years.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Reanimated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useApp } from '../lab/app';
import { useDevice } from '../lab/device';
import { FILTERS, hoursText, RANGES, series, totalsOf, usual, whole, type Metric } from '../lab/progress';
import { RevealScroll, useReveal } from '../lab/reveal';
import { Figure } from './figure';
import { InkChart } from './inkChart';
import { drawEase, glide, Lay, Primary, Quiet, SetLine, Txt } from './kit';
import { chart, progress } from './progress.tokens';
import { c } from './tokens';

const METRICS: readonly { id: Metric; label: string }[] = [{ id: 'kg', label: 'Weight' }, { id: 'min', label: 'Time' }];
const OVER = { week: 'last 8 weeks', month: 'last 12 months', life: 'since you began' } as const;

export function Progress() {
  const { state, act, reduceMotion } = useApp();
  const { large, short } = useDevice();
  const { history, range, metric, filter } = state;
  const shownFilter = metric === 'kg' ? filter : 'All';
  const points = useMemo(() => series(history, range, metric, shownFilter), [history, range, metric, shownFilter]);
  const [selected, setSelected] = useState(points.length - 1);
  useEffect(() => setSelected(points.length - 1), [points]);
  if (history.length === 0) return <Empty />;
  const total = range === 'life' ? points.at(-1)?.value ?? 0 : points.reduce((n, p) => n + p.value, 0);
  const snack = range === 'life' ? points.at(-1)?.snack ?? 0 : points.reduce((n, p) => n + p.snack, 0);
  const week = totalsOf(history.filter((e) => e.ago <= 2));
  const point = points[Math.min(selected, points.length - 1)];
  return (
    <RevealScroll reduceMotion={reduceMotion} contentContainerStyle={progress.page}>
      <View style={progress.top}>
        <View style={progress.metrics} accessibilityRole="radiogroup" accessibilityLabel="What to look at">
          {METRICS.map((m) => <Word key={m.id} label={m.label} on={metric === m.id} onPress={() => act({ type: 'metric', metric: m.id })} testID={`t1-metric-${m.id}`} />)}
        </View>
        <Quiet testID="t1-open-history" icon="rotate-ccw-clock" label="History" onPress={() => act({ type: 'go', to: 'history' })} />
      </View>
      <View style={progress.lead} accessible accessibilityRole="header" accessibilityLabel={`${metric === 'kg' ? `${whole(total)} kilograms` : hoursText(total)} ${OVER[range]}`}>
        <SetLine key={`${metric}${range}${shownFilter}`}><Txt kind="figure">{metric === 'kg' ? `${whole(total)} kg` : hoursText(total)}</Txt></SetLine>
        <Txt kind="aside" tone={c.clayInk}>{range === 'life' ? OVER.life : `${OVER[range]}, about ${metric === 'kg' ? `${whole(usual(points))} kg` : hoursText(usual(points))} each`}</Txt>
      </View>
      <InkChart points={points} range={range} metric={metric} selected={selected} onSelect={setSelected} />
      <View style={[progress.caption, large && progress.captionLarge]} accessibilityLiveRegion="polite">
        <Txt kind="lead" center>{point.long}: <Txt kind="lead" tone={c.green}>{metric === 'kg' ? `${whole(point.value)} kg` : hoursText(point.value)}</Txt></Txt>
      </View>
      <View style={progress.words} accessibilityRole="radiogroup" accessibilityLabel="How far back">
        {RANGES.map((r) => <Word key={r.id} label={r.label} on={range === r.id} onPress={() => act({ type: 'range', range: r.id })} testID={`t1-range-${r.id}`} />)}
      </View>
      {metric === 'kg' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={progress.filters} accessibilityRole="radiogroup" accessibilityLabel="Which part of the body">
          {FILTERS.filter((f) => f !== 'Core').map((f) => (
            <Pressable key={f} testID={`t1-filter-${f}`} accessibilityRole="radio" aria-checked={f === filter} accessibilityLabel={f === 'All' ? 'Everything' : f} onPress={() => act({ type: 'filter', filter: f })} style={[progress.filter, f === filter && progress.filterOn]}>
              <Txt kind="strong" tone={f === filter ? c.onGreen : c.ink}>{f === 'All' ? 'Everything' : f}</Txt>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <View style={progress.legend}>
          <View style={progress.legendItem}><Svg width={12} height={22}><Path d="M6 18V5" stroke={chart.bar} strokeWidth={9} strokeLinecap="round" /></Svg><Txt kind="small">Workouts, {hoursText(total - snack)}</Txt></View>
          <View style={progress.legendItem}><Svg width={12} height={22}><Path d="M6 14V9" stroke={chart.berry} strokeWidth={9} strokeLinecap="round" /></Svg><Txt kind="small">Snacks, {hoursText(snack)}</Txt></View>
        </View>
      )}
      <Lay tilt={-1.4} style={[progress.garden, short && progress.gardenPad]}>
        <View style={progress.gardenRow}>
          <View style={progress.gardenWords}>
            <Txt kind="heading" accessibilityRole="header">This week, so far</Txt>
            <Txt>{`${count(week.workouts, 'workout')}, ${count(week.snacks, 'snack')} and ${hoursText(week.minutes)} of moving. Every bit of it counts.`}</Txt>
          </View>
          {large ? null : <Figure move="wallpush" size={112} mode="still" />}
        </View>
      </Lay>
    </RevealScroll>
  );
}
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const STROKE = 130;
/** A choice set as a word. The chosen one is underlined by hand. */
export function Word({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID: string }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => { p.value = reduceMotion || !on ? Number(on) : withTiming(1, glide(420, drawEase)); }, [on, reduceMotion, p]);
  const line = useAnimatedProps(() => ({ strokeDashoffset: STROKE * (1 - p.value) }));
  return (
    <Pressable testID={testID} accessibilityRole="radio" aria-checked={on} accessibilityLabel={label} onPress={onPress} style={progress.word}>
      <Txt kind="heading" tone={on ? c.ink : c.soft}>{label}</Txt>
      {on ? <View pointerEvents="none" style={progress.underline}><Svg width="100%" height="8" viewBox="0 0 120 8" preserveAspectRatio="none"><AnimatedPath animatedProps={line} d="M2 5C30 1 62 7 118 3" stroke={c.clay} strokeWidth={3} strokeLinecap="round" fill="none" strokeDasharray={[STROKE, STROKE]} /></Svg></View> : null}
    </Pressable>
  );
}

function Empty() {
  const { act, reduceMotion } = useApp();
  const { ref } = useReveal();
  return (
    <RevealScroll reduceMotion={reduceMotion} contentContainerStyle={progress.empty}>
      <View ref={ref}><Figure move="squat" size={220} /></View>
      <Txt kind="title" center accessibilityRole="header">Your first line will be drawn here</Txt>
      <Txt center>Finish one workout, however small, and this page starts to fill.</Txt>
      <Primary label="Look at today’s workout" onPress={() => act({ type: 'go', to: 'workout' })} />
    </RevealScroll>
  );
}
