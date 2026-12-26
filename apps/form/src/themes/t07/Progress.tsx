// Progress: one big chart on a field of colour. Choosing a movement floods the field with that movement's hue; minutes
// have their own. The balls under it are filter, legend and make-up in one. History is one tap from the top.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { chartTotal, dateOf, liftedExercises, metricText, RANGE_LABEL, RANGES, relativeDate, weightLike, type ChartPoint, type HistoryEntry, type Metric, type Range } from '../core/history';
import { EXERCISES, numberText, type ExerciseId } from '../core/library';
import { plannedOn } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Flood, Glyph, Mover, Page, Pill, Roll, Squash, Swing, Txt, useCalm, useShell, useShellLook } from './kit';
import { Chart } from './ProgressChart';
import { Filters, type FilterItem } from './ProgressFilters';
import { earlier, partsOf, pointsFor, type Pick } from './ProgressMath';
import { Days } from './ProgressDays';
import { Growth } from './ProgressGrowth';
import { Minutes } from './ProgressMinutes';
import { Switch } from './ProgressSwitch';
import { c, fade, hue, hueOf, radius, sp } from './tokens';

/** When the flood has reached each part, so words and bars take the new field's ink as it passes under them. */
const REACH_MS = { near: 150, middle: 200, far: 290 } as const;
const METRICS = [{ key: 'weight', name: 'Weight' }, { key: 'minutes', name: 'Minutes' }] as const;
const RANGE_OPTIONS = RANGES.map((key) => ({ key, name: RANGE_LABEL[key] }));
/** The view the person left, so coming back from History shows the same chart. */
const left: { metric: Metric; range: Range; pick: Pick; from: 'above' | 'below' } = { metric: 'weight', range: 'month', pick: 'all', from: 'below' };

type Ground = { base: string; on: string };
const NIGHT: Ground = { base: c.ink, on: c.white };

export function Progress({ app }: { app: FormApp }) {
  const { history } = app.state;
  const { top } = useShell();
  const { large } = useThemeText();
  const calm = useCalm();
  const { width: screen, height } = useWindowDimensions();
  const width = Math.min(screen, 402);
  const [view, setView] = useState(left);
  const [chosen, setChosen] = useState<string | null>(null);
  const [field, setField] = useState<number>(sp[440]);
  const { metric, range, pick } = view;
  const show = (next: Partial<typeof left>) => { Object.assign(left, next); setView({ ...left }); if (next.range || next.metric) setChosen(null); };

  const order = useMemo(() => liftedExercises(history), [history]);
  const points = useMemo(() => pointsFor(history, metric, range, pick), [history, metric, range, pick]);
  const everything = useMemo(() => pointsFor(history, metric, range, 'all'), [history, metric, range]);
  const point = points.find((candidate) => candidate.id === chosen) ?? null;
  const move = metric === 'weight' && pick !== 'all' ? (pick as ExerciseId) : null;
  const ground: Ground = metric === 'minutes' ? hue.sun : move ? hueOf(move) : NIGHT;
  // The balls are below the field and the measure is at its top, so the flood runs up or down.
  const rising = view.from === 'below';
  const tone = useTurned(ground, calm ? 0 : rising ? REACH_MS.far : REACH_MS.near);
  const chart = useTurned(ground, calm ? 0 : REACH_MS.middle);
  const foot = useTurned(ground, calm ? 0 : rising ? REACH_MS.near : REACH_MS.far);
  useShellLook({ status: tone.on, blob: metric === 'minutes' ? hue.sun : move ? hueOf(move) : hue.tangerine });

  const total = point ? point.value : chartTotal(points);
  const quiet = (p: ChartPoint) => empty(app, p, range, nameOf(metric, pick), (everything.find((candidate) => candidate.id === p.id)?.value ?? 0) > 0);
  const words = tell({ history, metric, range, pick, points, point, total, quiet });
  const inBar = point && point.value > 0 ? point.id : null;
  const make = partsOf(inBar ? everything.filter((candidate) => candidate.id === inBar) : everything);
  const say = (p: ChartPoint) => {
    if (p.value === 0) return `${p.longLabel}. ${quiet(p).line}`;
    const parts = p.parts.map((part) => `${partName(part.key)} ${metricText(metric, part.value)}`).join(', ');
    return `${p.longLabel}, ${metricText(metric, p.value)}. ${parts}.`;
  };
  return (
    <Page name="progress" field={field} ground={tone.base}>
      <Flood color={ground.base} style={[s.field, { paddingTop: top + sp[4] }]}>
        <View onLayout={(e) => setField(e.nativeEvent.layout.height + top)}>
          <View style={s.bar}>
            <Switch label="What to count" options={METRICS} value={metric} ink={tone.on} ground={tone.base} style={large ? null : s.metric}
              onChange={(next) => show({ metric: next, pick: 'all', from: 'above' })} />
            <Pill small tone="white" icon="history" label="History" hint="Every workout and snack so far" onPress={() => app.act({ type: 'view', launch: 'history' })} style={s.middle} />
          </View>
          <View style={s.words}>
            <Txt role="strong" color={tone.on} header>{words.title}</Txt>
            {total > 0 ? (
              <View style={s.total}>
                <Roll role={large || width < 380 ? 'number' : 'giant'} color={tone.on} text={numberText(total)} label={metricText(metric, total)} start />
                <Txt role="heading" color={tone.on} hidden>{metric === 'weight' ? ' kg' : ' min'}</Txt>
              </View>
            ) : <Txt role="title" color={tone.on} style={s.none}>{words.none}</Txt>}
            <View style={s.lines}>
              <Txt role="body" color={tone.on} live>{words.lines.filter(Boolean).join(' ')}</Txt>
            </View>
            {point ? <Clear ink={tone.on} onPress={() => setChosen(null)} style={large ? s.clearLarge : s.clear} /> : null}
            {move && !large && !point ? <Mover id={move} hue={hueOf(move)} size={sp[104]} playing style={s.mover} /> : null}
          </View>
          <View style={s.chart}>
            <Chart points={points} order={order} metric={metric} range={range} width={width - sp[24]} tall={height < 740 ? sp[104] : sp[180]} ink={chart.on} ground={chart.base}
              colours={chart.base === c.ink} chosen={chosen} say={say} onChoose={(p) => setChosen(p.id === chosen ? null : p.id)}
              empty={(p) => (range === 'week' && planFor(app, p) ? 'planned' : 'rest')} />
          </View>
          <Switch label="How far back" options={RANGE_OPTIONS} value={range} ink={foot.on} ground={foot.base} style={s.range} onChange={(next) => show({ range: next })} />
        </View>
      </Flood>
      <View style={s.filters}>
        <Filters items={filterItems(metric, order, make, inBar ? 'None' : 'Not yet')} picked={pick} onPick={(next) => show({ pick: next === pick ? 'all' : next, from: 'below' })} />
      </View>
      <Days history={history} />
      <Minutes history={history} />
      <Growth history={history} order={order} />
      <Swing from="below" style={s.end}>
        <Pill wide icon="history" label="Open my history" onPress={() => app.act({ type: 'view', launch: 'history' })} />
      </Swing>
    </Page>
  );
}

/** Lets go of the chosen bar. Quieter than the white buttons above it. */
function Clear({ ink, onPress, style }: { ink: string; onPress: () => void; style: ViewStyle }) {
  return (
    <View style={style}>
      <Squash label="Show all" hint="Back to the whole chart" onPress={onPress} style={s.clearIn}>
        <View style={[s.clearFill, { backgroundColor: ink }]} />
        <Glyph name="close" size={20} color={ink} /><Txt role="strong" color={ink}>Show all</Txt>
      </Squash>
    </View>
  );
}

/** The field's colours, a moment late: the flood has to arrive before the ink on it changes. */
function useTurned(ground: Ground, after: number): Ground {
  const [tone, setTone] = useState(ground);
  useEffect(() => {
    const timer = setTimeout(() => setTone(ground), after);
    return () => clearTimeout(timer);
  }, [ground, after]);
  return after ? tone : ground;
}

/* ---------------- words ---------------- */

const planFor = (app: FormApp, point: ChartPoint) => plannedOn(app.state, Number(point.id.slice(1)));
const partName = (key: string) => (key === 'workouts' ? 'Workouts' : key === 'snacks' ? 'Exercise snacks' : EXERCISES[key as ExerciseId].short);
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** With one kind showing, its name is the title; the range is already lit up under the chart. */
const nameOf = (metric: Metric, pick: Pick) => (pick === 'all' ? '' : metric === 'weight' ? EXERCISES[pick as ExerciseId].name : pick === 'snacks' ? 'Exercise snacks' : 'Workouts');

const SPAN: Record<Range, string> = { week: 'day', month: 'week', lifetime: 'month' };
/** A place with nothing in it, said kindly. `busy`: other things did happen then. */
function empty(app: FormApp, point: ChartPoint, range: Range, what: string, busy: boolean): { none: string; line: string } {
  const plan = range === 'week' ? planFor(app, point) : null;
  if (plan && !busy) return { none: point.current ? 'Ready' : 'Still to come', line: point.current ? `${plan.title} is ready when you are.` : `${plan.title} is planned.` };
  if (point.future) return { none: 'Still to come', line: 'Nothing planned. Rest or play, up to you.' };
  if (what && (busy || range !== 'week')) {
    return point.current ? { none: 'Not yet', line: `Still time for ${what.toLowerCase()} ${range === 'week' ? 'today' : `this ${SPAN[range]}`}.` } : { none: 'Time off', line: `${what} had this ${SPAN[range]} off.` };
  }
  if (point.current) return { none: 'Open', line: 'Anything you do lands here.' };
  if (point.snacks) return { none: 'Light day', line: `${count(point.snacks, 'exercise snack')}, no weight needed.` };
  return range === 'week' ? { none: 'Rest day', line: 'That’s when you get stronger.' } : { none: 'Time off', line: `You took this ${SPAN[range]} off. Rest counts too.` };
}

function filterItems(metric: Metric, order: readonly ExerciseId[], make: readonly { key: string; value: number }[], nothing: string): FilterItem[] {
  const of = (key: string) => make.find((part) => part.key === key)?.value ?? 0;
  const text = (key: string) => (of(key) ? metricText(metric, of(key)) : nothing);
  const all = make.reduce((sum, part) => sum + part.value, 0);
  const keys: readonly Pick[] = metric === 'minutes' ? ['workouts', 'snacks'] : [...order].sort((a, b) => of(b) - of(a));
  return [
    { key: 'all', name: 'All', value: all ? metricText(metric, all) : nothing, label: `Show everything, ${metricText(metric, all)}` },
    ...keys.map((key) => ({ key, name: key === 'snacks' ? 'Snacks' : partName(key), value: text(key), label: `Show only ${key === 'snacks' || key === 'workouts' ? partName(key).toLowerCase() : EXERCISES[key as ExerciseId].name.toLowerCase()}, ${text(key).toLowerCase()}` })),
  ];
}

const AGO: Record<Range, { title: string; days: number; before: string }> = {
  week: { title: 'This week so far', days: 7, before: 'this time last week' },
  month: { title: 'Last five weeks', days: 35, before: 'the five weeks before' },
  lifetime: { title: 'Since you started', days: 0, before: '' },
};
const hours = (minutes: number) => (minutes >= 120 ? `That’s about ${Math.round(minutes / 60)} hours of moving.` : '');

/** The title and the two friendly facts beside a total, all worked out from the history. */
function tell({ history, metric, range, pick, points, point, total, quiet }: {
  history: readonly HistoryEntry[]; metric: Metric; range: Range; pick: Pick; points: readonly ChartPoint[]; point: ChartPoint | null; total: number;
  quiet: (point: ChartPoint) => { none: string; line: string };
}): { title: string; none: string; lines: string[] } {
  const what = nameOf(metric, pick);
  const like = metric === 'weight' ? (total >= 60 ? `More than ${weightLike(total)}.` : '') : hours(total);
  const change = (now: number, then: number, before: string, soFar: boolean) => {
    if (then <= 0) return '';
    const gap = now - then;
    if (Math.abs(gap) < Math.max(1, then * 0.02)) return `Right level with ${before}.`;
    if (gap > 0) return `${metricText(metric, gap)} more than ${before}.`;
    return soFar ? `${metricText(metric, -gap)} to go to match ${before}.` : `${metricText(metric, -gap)} less than ${before}. Some weeks are lighter.`;
  };
  if (point) {
    if (!point.value) return { title: point.longLabel, none: quiet(point).none, lines: [quiet(point).line] };
    const i = points.indexOf(point);
    const before = range === 'week' ? null : points[i - 1];
    const did = [point.workouts ? count(point.workouts, 'workout') : '', point.snacks ? count(point.snacks, 'snack') : ''].filter(Boolean).join(' and ');
    const name = range === 'month' ? 'the week before' : 'the month before';
    return { title: point.longLabel, none: '', lines: [`${did}.`, before ? change(point.value, before.value, name, point.current) : like] };
  }
  if (!total) {
    const last = history.find((entry) => (pick === 'snacks' ? entry.kind === 'snack' : entry.items.some((item) => item.exerciseId === pick)));
    return { title: what || AGO[range].title, none: 'Not yet', lines: [last ? `Last time was ${last.day > -7 ? relativeDate(last.day).toLowerCase() : relativeDate(last.day)}.` : 'It will show up here the first time you do it.'] };
  }
  if (range === 'lifetime') {
    const first = dateOf(history.reduce((min, entry) => Math.min(min, entry.day), 0));
    return { title: what || `Since ${first.month} ${first.year}`, none: '', lines: [like] };
  }
  const { title, days, before } = AGO[range];
  const then = chartTotal(pointsFor(earlier(history, days), metric, range, pick));
  return { title: what || title, none: '', lines: [like, change(total, then, before, true)] };
}

const s = StyleSheet.create({
  field: { borderBottomLeftRadius: sp[56], borderBottomRightRadius: sp[56] },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: sp[8], paddingHorizontal: sp[16] },
  metric: { flexGrow: 1, flexBasis: sp[180], maxWidth: sp[200] },
  words: { paddingHorizontal: sp[24], paddingTop: sp[12] },
  total: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' },
  none: { paddingVertical: sp[12] },
  lines: { minHeight: sp[48] },
  middle: { alignSelf: 'center' },
  mover: { position: 'absolute', right: sp[8], top: -sp[6] },
  clear: { position: 'absolute', right: sp[16], top: sp[4] },
  clearLarge: { marginTop: sp[4], alignSelf: 'flex-start' },
  clearIn: { flexDirection: 'row', alignItems: 'center', gap: sp[8], minHeight: sp[48], paddingLeft: sp[14], paddingRight: sp[18] },
  clearFill: { ...StyleSheet.absoluteFill, borderRadius: radius.pill, opacity: fade.faint },
  chart: { paddingHorizontal: sp[12] },
  range: { marginHorizontal: sp[24], marginTop: sp[8], marginBottom: sp[20] },
  filters: { paddingTop: sp[8] },
  end: { paddingHorizontal: sp[24], paddingTop: sp[32] },
});
