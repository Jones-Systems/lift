// Progress: the total and its paper chart first, then minutes and snacks as a still life, then the way to History.
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { AREA_LABEL, AREAS, DAYS, exerciseOf, grouped, isSaved, plural, pointsFor, RANGES, setKg, shortDate, TODAY_ID, totalsOf, workoutOn, type AreaFilter, type Metric, type Point, type Range, type State } from '../t3t4-core/model';
import { Posy, seedOf } from './HistoryArt';
import { Button, Choice, Icon, Lay, Paper, Press, RoundButton, Txt } from './kit';
import { ProgressChart, type Paint, type Strip } from './ProgressChart';
import { StillLife } from './ProgressStill';
import { Page } from './stage';
import { c, size, sp } from './tokens';

const PAINT: Record<AreaFilter, Paint> = {
  all: { strong: c.terracotta, soft: c.coral }, legs: { strong: c.leaf, soft: c.olive }, push: { strong: c.blue, soft: c.blueSoft }, pull: { strong: c.plum, soft: c.plumSoft }, core: { strong: c.ochre, soft: c.butter },
};
const SINCE: Record<Range, string> = { week: 'this week', month: 'in the last five weeks', life: 'since September 2025' };
const AREA_WORD: Record<AreaFilter, string> = { all: '', legs: ' with your legs', push: ' pushing', pull: ' pulling', core: ' with your core' };

/** What this week's remaining workouts would add, for the dotted strips. */
function plannedFor(state: State, index: number, metric: Metric, area: AreaFilter): number {
  const day = DAYS[index];
  const workout = workoutOn(state, day.id);
  if (!workout || day.past || (day.id === TODAY_ID && isSaved(state))) return 0;
  if (metric === 'minutes') return workout.minutes;
  return workout.items.reduce((sum, row) => { const exercise = exerciseOf(row.exerciseId); return area === 'all' || exercise.area === area ? sum + row.sets.reduce((n, set) => n + setKg(exercise, set), 0) : sum; }, 0);
}
const amount = (metric: Metric, value: number) => (metric === 'kg' ? `${grouped(value)} kg` : plural(value, 'minute'));

export function Progress() {
  const { state, go } = useDemo();
  const { compact, width, fontScale } = useRoom();
  const big = fontScale > 1.4;
  const [range, setRange] = useState<Range>('month');
  const [metric, setMetric] = useState<Metric>('kg');
  const [area, setArea] = useState<AreaFilter>('all');
  const [picked, setPicked] = useState<number | null>(null);
  const filter = metric === 'kg' ? area : 'all';
  const points = useMemo(() => pointsFor(state.history, range, filter), [state.history, range, filter]);
  const totals = useMemo(() => totalsOf(points), [points]);
  const valueOf = useCallback((point: Point) => (metric === 'kg' ? point.kg : point.minutes), [metric]);
  const values = points.map(valueOf);
  // Today is worth opening on: it shows what is planned before there is anything to count.
  const latest = Math.max(0, points.findIndex((point) => point.current));
  const selected = Math.min(points.length - 1, picked ?? latest);
  const choose = (next: Range) => { setRange(next); setPicked(null); };
  const strips = points.map((point, i): Strip => {
    const value = valueOf(point);
    return {
      key: point.long, label: point.label, value, extra: metric === 'minutes' ? point.snackMinutes : undefined, planned: range === 'week' ? plannedFor(state, i, metric, filter) : undefined, current: point.current, future: point.future,
      treat: range === 'week' ? state.history.find((entry) => entry.ms === DAYS[i].ms && entry.kind === 'snack') : undefined,
      shown: range === 'life' && value >= 1000 ? `${(value / 1000).toFixed(value < 10_000 ? 1 : 0)}k` : grouped(value),
      spoken: `${point.long}. ${amount(metric, value)}. ${madeOf(point)}`,
    };
  });
  const total = metric === 'kg' ? totals.kg : totals.minutes;
  const other = metric === 'kg' ? totals.minutes : totals.kg;
  const snacks = useMemo(() => { const from = { week: 7, month: 35, life: 460 }[range]; return state.history.filter((entry) => entry.kind === 'snack' && DAYS[6].ms - entry.ms < from * 86_400_000); }, [range, state.history]);
  const summary = `${metric === 'kg' ? 'Weight lifted' : 'Minutes moved'} by ${{ week: 'day', month: 'week', life: 'month' }[range]}, ${amount(metric, total)} ${SINCE[range]}`;

  return (
    <Page id="progress">
      <View style={s.head}>
        <Txt role="heading" accessibilityRole="header" style={s.grow}>Look what adds up</Txt>
        <Button small label="History" icon="rotate-ccw-clock" tone="paper" onPress={() => go('history')} testID="t3-progress-history" />
      </View>
      <View accessibilityRole="tablist" accessibilityLabel="How far back" style={s.ranges}>
        {RANGES.map((one, i) => <Choice key={one.id} label={one.label} seed={i + 3} selected={range === one.id} color={c.terracotta} onPress={() => choose(one.id)} />)}
      </View>
      <View accessibilityRole="tablist" accessibilityLabel="What to chart" style={[s.totals, big && s.stacked]}>
        <View style={big ? undefined : s.grow} accessibilityLiveRegion="polite">
          <Txt role="figure" style={compact && s.tight}>{grouped(total)}</Txt>
          <Txt role="body">{metric === 'kg' ? `kg lifted${AREA_WORD[filter]}` : 'minutes moved'}{big ? ' ' : '\n'}{SINCE[range]}</Txt>
        </View>
        <Press role="tab" label={`Show ${metric === 'kg' ? 'minutes' : 'weight'} instead. ${amount(metric === 'kg' ? 'minutes' : 'kg', other)}`} onPress={() => { setMetric(metric === 'kg' ? 'minutes' : 'kg'); setPicked(null); }} tip={4}>
          <Paper color={metric === 'kg' ? c.bluePale : c.blush} seed={metric === 'kg' ? 44 : 45} r={26} style={s.other}>
            <Txt role="number">{grouped(other)}</Txt>
            <View style={s.flip}><Txt role="noteStrong">{metric === 'kg' ? 'minutes' : 'kg lifted'}</Txt><Icon name="arrow-right" size={18} color={c.ink} /></View>
          </Paper>
        </Press>
      </View>
      <ProgressChart key={range} strips={strips} color={PAINT[filter]} extraColor={PAINT.push} selected={selected} onSelect={setPicked} summary={summary} />
      <Story point={points[selected]} metric={metric} area={filter} best={valueOf(points[selected]) > 0 && valueOf(points[selected]) === Math.max(...values)} range={range} planned={strips[selected].planned ?? 0}
        onStep={(by) => setPicked(Math.max(0, Math.min(points.length - 1, selected + by)))} first={selected === 0} last={selected === points.length - 1 || !!points[selected + 1]?.future && range !== 'week'} />
      {metric === 'kg' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.areas} contentContainerStyle={s.areaRow} accessibilityRole="tablist" accessibilityLabel="Which part of you">
          {(['all', ...AREAS] as const).map((one, i) => <Choice key={one} label={one === 'all' ? 'Everything' : AREA_LABEL[one]} seed={i + 5} selected={area === one} color={PAINT[one].strong} onPress={() => setArea(one)} />)}
        </ScrollView>
      ) : (
        <View style={s.legend}>
          <Key color={c.terracotta} label={`Workouts, ${grouped(totals.minutes - totals.snackMinutes)} min`} /><Key color={c.blue} label={`Exercise snacks, ${grouped(totals.snackMinutes)} min`} />
        </View>
      )}
      <StillLife key={`${range}-still`} range={range} totals={totals} snacks={snacks} width={width - sp[2]} />
      <View style={s.gallery}>
        <Txt role="title" accessibilityRole="header">Your gallery</Txt>
        <Txt role="body">Every workout becomes a small picture. You’ve made {state.history.filter((entry) => entry.kind === 'workout').length} so far.</Txt>
        <View style={s.fan}>
          {state.history.filter((entry) => entry.kind === 'workout').slice(0, 3).map((entry, i) => (
            <View key={entry.id} style={[i ? s.pile : undefined, { transform: [{ rotate: `${(i - 1) * 6 - 1}deg` }, { translateY: i === 1 ? -sp[8] : sp[4] }] }]}>
              <Lay order={i} turn={12}><Press label={`Open ${entry.title}, ${shortDate(entry.ms)}, in History`} tip={4} onPress={() => go('history', entry.id)}><Posy entry={entry} seed={seedOf(entry.id)} size={width * 0.36} /></Press></Lay>
            </View>
          ))}
        </View>
        <Button label="Open your history" tone="leaf" onPress={() => go('history')} />
      </View>
    </Page>
  );
}

const madeOf = (point: Point) => {
  const parts = [point.workouts ? plural(point.workouts, 'workout') : '', point.snacks ? plural(point.snacks, 'exercise snack') : ''].filter(Boolean);
  return parts.length ? parts.join(' and ') : 'A rest';
};
/** What the chosen strip is made of. The arrows reach every strip, however slim. */
function Story({ point, metric, area, best, range, planned, first, last, onStep }: { point: Point; metric: Metric; area: AreaFilter; best: boolean; range: Range; planned: number; first: boolean; last: boolean; onStep: (by: number) => void }) {
  const { fontScale } = useRoom();
  const value = metric === 'kg' ? point.kg : point.minutes;
  const time = metric === 'kg' && point.minutes ? `, ${point.minutes} minutes` : '';
  const line = value > 0
    ? `${amount(metric, value)}${AREA_WORD[area]}. ${madeOf(point)}${time}.${best && range !== 'week' ? ' Your biggest yet.' : ''}`
    : point.minutes > 0 ? `${madeOf(point)}${time}${area === 'all' ? ', no weights needed' : ''}.`
    : planned > 0 ? `${amount(metric, planned)} planned. The dotted strip is yours to fill.` : point.future ? 'Nothing planned. Enjoy it.' : 'A rest. It counts too.';
  const words = <View style={fontScale > 1.4 ? s.wide : s.grow} accessibilityLiveRegion="polite"><Txt role="strong">{point.long}</Txt><Txt role="note" color={c.ink}>{line}</Txt></View>;
  return (
    <Paper color={c.paper} seed={27} r={24} style={s.story}>
      {fontScale > 1.4 ? words : null}
      <RoundButton icon="chevron-left" label="Earlier" color={c.cream} disabled={first} onPress={() => onStep(-1)} />
      {fontScale > 1.4 ? null : words}
      <RoundButton icon="chevron-right" label="Later" color={c.cream} seed={6} disabled={last} onPress={() => onStep(1)} />
    </Paper>
  );
}
function Key({ color, label }: { color: string; label: string }) {
  return <View style={s.key}><Paper pebble color={color} seed={8} lift={false} style={s.swatch} /><Txt role="noteStrong">{label}</Txt></View>;
}

const s = StyleSheet.create({
  grow: { flex: 1 },
  wide: { flexBasis: '100%', paddingHorizontal: sp[8] },
  stacked: { flexDirection: 'column' },
  head: { flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingTop: sp[4] },
  totals: { flexDirection: 'row', alignItems: 'flex-start', gap: sp[10], marginTop: sp[12], zIndex: 1 },
  tight: { marginBottom: -sp[4] },
  other: { paddingHorizontal: sp[16], paddingVertical: sp[10], minWidth: size.touch * 2 },
  flip: { flexDirection: 'row', alignItems: 'center', gap: sp[4] },
  ranges: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8], marginTop: sp[10] },
  story: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp[10], paddingHorizontal: sp[8], paddingVertical: sp[10], marginTop: sp[4] },
  areas: { marginHorizontal: -size.gutter, marginTop: sp[10], flexGrow: 0 },
  areaRow: { paddingHorizontal: size.gutter, paddingVertical: sp[4], gap: sp[8] },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: sp[16], rowGap: sp[6], marginTop: sp[16] },
  key: { flexDirection: 'row', alignItems: 'center', gap: sp[8] },
  swatch: { width: sp[24], height: sp[20] },
  gallery: { marginTop: sp[32], gap: sp[6] },
  fan: { flexDirection: 'row', justifyContent: 'center', marginVertical: sp[16] },
  pile: { marginLeft: -sp[20] },
});
