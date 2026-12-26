// Progress: the total and its paper chart first, then minutes and snacks as a still life, then the way to History.
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { AREA_LABEL, AREAS, DAYS, exerciseOf, grouped, plural, pointsFor, RANGES, setKg, shortDate, totalsOf, type AreaFilter, type Entry, type Metric, type Point, type Range, type Workout } from '../t3t4-core/model';
import { Picture } from './HistoryArt';
import { Button, Choice, Icon, Lay, Paper, Press, RoundButton, Txt } from './kit';
import { ProgressChart, type Paint, type Strip } from './ProgressChart';
import { StillLife } from './ProgressStill';
import { Page } from './stage';
import { dayStory } from './TodayDay';
import { c, size, sp } from './tokens';

const PAINT: Record<AreaFilter, Paint> = {
  all: { strong: c.terracotta, soft: c.coral }, legs: { strong: c.leaf, soft: c.olive }, push: { strong: c.blue, soft: c.blueSoft }, pull: { strong: c.plum, soft: c.plumSoft }, core: { strong: c.ochre, soft: c.butter },
};
const SINCE: Record<Range, string> = { week: 'this week', month: 'in the last five weeks', life: 'since August 2025' };
/** Core work here uses no weight, so its filter counts sets instead of kilos. */
type Unit = 'kg' | 'minutes' | 'sets';
const TOTAL: Record<AreaFilter, string> = { all: 'kg lifted', legs: 'kg lifted with your legs', push: 'kg lifted in pushes', pull: 'kg lifted in pulls', core: 'sets of core work' };
const NONE: Record<AreaFilter, string> = { all: 'No weights this time', legs: 'No leg weights', push: 'No pushing weights', pull: 'No pulling weights', core: 'No core work' };
const isCore = (id: string) => exerciseOf(id).area === 'core';
/** History with core sets in the core column, so the same chart can count them. */
const countingCore = (history: readonly Entry[]): Entry[] => history.map((entry) => ({ ...entry, byArea: { ...entry.byArea,
  core: entry.did ? entry.did.reduce((sum, row) => sum + (isCore(row.exerciseId) ? row.sets.length : 0), 0) : entry.exerciseIds.filter(isCore).length } }));

/** What a planned workout would add in the unit on show. */
function plannedFor(workout: Workout | undefined, unit: Unit, area: AreaFilter): number {
  if (!workout) return 0;
  if (unit === 'minutes') return workout.minutes;
  const rows = workout.items.filter((row) => area === 'all' || exerciseOf(row.exerciseId).area === area);
  return rows.reduce((sum, row) => sum + (unit === 'sets' ? row.sets.length : row.sets.reduce((n, set) => n + setKg(exerciseOf(row.exerciseId), set), 0)), 0);
}
const amount = (unit: Unit, value: number) => (unit === 'kg' ? `${grouped(value)} kg` : unit === 'sets' ? plural(value, 'set') : `${grouped(value)} ${value === 1 ? 'minute' : 'minutes'}`);

export function Progress() {
  const { state, go } = useDemo();
  const { compact, width, fontScale } = useRoom();
  const big = fontScale > 1.4;
  const [range, setRange] = useState<Range>('month');
  const [metric, setMetric] = useState<Metric>('kg');
  const [area, setArea] = useState<AreaFilter>('all');
  const [picked, setPicked] = useState<number | null>(null);
  const filter = metric === 'kg' ? area : 'all';
  const unit: Unit = metric === 'minutes' ? 'minutes' : filter === 'core' ? 'sets' : 'kg';
  const points = useMemo(() => pointsFor(unit === 'sets' ? countingCore(state.history) : state.history, range, filter), [state.history, range, filter, unit]);
  const totals = useMemo(() => totalsOf(points), [points]);
  const valueOf = useCallback((point: Point) => (metric === 'kg' ? point.kg : point.minutes), [metric]);
  const values = points.map(valueOf);
  // Today is worth opening on: it shows what is planned before there is anything to count.
  const latest = Math.max(0, points.findIndex((point) => point.current));
  const selected = Math.min(points.length - 1, picked ?? latest);
  const choose = (next: Range) => { setRange(next); setPicked(null); };
  const waiting = range === 'week' ? DAYS.slice(0, 7).map((day) => dayStory(state, day).open) : [];
  const strips = points.map((point, i): Strip => {
    const value = valueOf(point);
    return {
      key: point.long, label: point.label, value, extra: metric === 'minutes' ? point.snackMinutes : undefined, planned: plannedFor(waiting[i], unit, filter), current: point.current, future: point.future,
      snack: range === 'week' ? state.history.find((entry) => entry.ms === DAYS[i].ms && entry.kind === 'snack') : undefined,
      shown: range === 'life' && value >= 1000 ? `${(value / 1000).toFixed(value < 10_000 ? 1 : 0)}k` : grouped(value),
      spoken: `${point.long}. ${value ? `${amount(unit, value)}. ` : ''}${madeOf(point) || (waiting[i] ? `${waiting[i].title}, planned` : 'Rest')}`,
    };
  });
  const total = metric === 'kg' ? totals.kg : totals.minutes;
  const other = metric === 'kg' ? totals.minutes : totals.kg;
  const snacks = useMemo(() => { const from = { week: 7, month: 35, life: 460 }[range]; return state.history.filter((entry) => entry.kind === 'snack' && DAYS[6].ms - entry.ms < from * 86_400_000); }, [range, state.history]);
  const pictures = state.history.filter((entry) => entry.kind === 'workout').slice(0, 3);
  const what = metric === 'kg' ? TOTAL[filter] : 'minutes moved';
  const summary = `${grouped(total)} ${what} ${SINCE[range]}, by ${{ week: 'day', month: 'week', life: 'month' }[range]}`;

  return (
    <Page id="progress">
      <View style={s.head}>
        <Txt role="heading" accessibilityRole="header" style={s.grow}>Look what adds up</Txt>
        <Button small label="History" icon="rotate-ccw-clock" tone="paper" onPress={() => go('history')} testID="t3-progress-history" />
      </View>
      <View accessibilityRole="tablist" accessibilityLabel="How far back" style={s.ranges}>
        {RANGES.map((one, i) => <Choice key={one.id} label={one.label} seed={i + 3} selected={range === one.id} color={c.terracotta} onPress={() => choose(one.id)} />)}
      </View>
      <View style={[s.totals, big && s.stacked]}>
        <View style={big ? undefined : s.grow} accessibilityLiveRegion="polite">
          <Txt role="figure" style={compact && s.tight}>{grouped(total)}</Txt>
          <Txt role="body">{what}{big ? ' ' : '\n'}{SINCE[range]}</Txt>
        </View>
        <Press label={`Show ${metric === 'kg' ? 'minutes' : 'weight'} instead. ${amount(metric === 'kg' ? 'minutes' : 'kg', other)}`} onPress={() => { setMetric(metric === 'kg' ? 'minutes' : 'kg'); setArea('all'); setPicked(null); }}>
          <Paper color={metric === 'kg' ? c.bluePale : c.blush} seed={metric === 'kg' ? 44 : 45} r={26} style={s.other}>
            <Txt role="number">{grouped(other)}</Txt>
            <View style={s.flip}><Txt role="noteStrong">{metric === 'kg' ? 'minutes' : 'kg lifted'}</Txt><Icon name="arrow-right" size={18} color={c.ink} /></View>
          </Paper>
        </Press>
      </View>
      <ProgressChart key={range} strips={strips} color={PAINT[filter]} extraColor={PAINT.push} selected={selected} onSelect={setPicked} summary={summary} />
      <Story point={points[selected]} unit={unit} area={filter} best={valueOf(points[selected]) > 0 && valueOf(points[selected]) === Math.max(...values)} range={range} workout={waiting[selected]}
        onStep={(by) => setPicked(Math.max(0, Math.min(points.length - 1, selected + by)))} first={selected === 0} last={selected === points.length - 1 || (!!points[selected + 1]?.future && range !== 'week')} />
      {metric === 'kg' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.areas} contentContainerStyle={s.areaRow} accessibilityRole="tablist" accessibilityLabel="Show one kind of exercise">
          {(['all', ...AREAS] as const).map((one, i) => <Choice key={one} label={one === 'all' ? 'Everything' : AREA_LABEL[one]} seed={i + 5} selected={area === one} color={PAINT[one].strong} onPress={() => setArea(one)} />)}
        </ScrollView>
      ) : (
        <View style={s.legend}>
          <Key color={c.terracotta} label={`Workouts, ${grouped(totals.minutes - totals.snackMinutes)} min`} /><Key color={c.blue} label={`Exercise snacks, ${grouped(totals.snackMinutes)} min`} />
        </View>
      )}
      <StillLife key={`${range}-still`} range={range} totals={totals} snacks={snacks} planned={waiting.filter(Boolean).length} width={width - sp[2]} />
      <View style={s.gallery}>
        <Txt role="title" accessibilityRole="header">Your gallery</Txt>
        <Txt role="body">Every workout you finish becomes a small picture.</Txt>
        <View style={s.wall}>
          {pictures.map((entry, i) => (
            <Lay key={entry.id} order={i} style={i ? s.beside : undefined}>
              <Press label={`Open ${entry.title}, ${shortDate(entry.ms)}, in History`} onPress={() => go('history', entry.id)}>
                <Picture entry={entry} width={i ? width * 0.25 : width * 0.36} />
                <Txt role="noteStrong" center>{shortDate(entry.ms).slice(5)}</Txt>
              </Press>
            </Lay>
          ))}
        </View>
        <Button label="Open your history" tone="leaf" onPress={() => go('history')} />
      </View>
    </Page>
  );
}

const madeOf = (point: Point) => [point.workouts ? plural(point.workouts, 'workout') : '', point.snacks ? plural(point.snacks, 'exercise snack') : ''].filter(Boolean).join(', ');
/** What the chosen strip is made of. The arrows reach every strip, however slim. */
function Story({ point, unit, area, best, range, workout, first, last, onStep }: { point: Point; unit: Unit; area: AreaFilter; best: boolean; range: Range; workout?: Workout; first: boolean; last: boolean; onStep: (by: number) => void }) {
  const { fontScale } = useRoom();
  const value = unit === 'minutes' ? point.minutes : point.kg;
  const planned = plannedFor(workout, unit, area);
  const inTime = unit === 'minutes' || area !== 'all' ? '' : ` in ${amount('minutes', point.minutes)}`;
  const line = value > 0 ? `${amount(unit, value)}${best && range !== 'week' ? ', your most yet' : inTime}\n${madeOf(point)}`
    : point.minutes > 0 ? `${madeOf(point)}${inTime}\n${NONE[area]}`
      : workout ? `Planned: ${workout.title}\n${planned ? amount(unit, planned) : NONE[area]}`
        : point.future ? 'Rest day\nNothing planned' : 'Rest day\nPart of getting stronger';
  const words = <View style={fontScale > 1.4 ? s.wide : s.grow} accessibilityLiveRegion="polite"><Txt role="strong">{point.long}</Txt><Txt role="note" color={c.ink}>{line}</Txt></View>;
  return (
    <Paper color={c.paper} seed={27} r={24} style={s.story}>
      {fontScale > 1.4 ? words : null}
      <RoundButton icon="chevron-left" label="Earlier" color={c.cream} disabled={first} onPress={() => onStep(-1)} />
      {fontScale > 1.4 ? null : words}
      <RoundButton icon="chevron-right" label="Later" color={c.cream} disabled={last} onPress={() => onStep(1)} />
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
  /** Pictures stand on one line, the newest largest. */
  wall: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', marginVertical: sp[14] },
  beside: { marginLeft: sp[8] },
});
