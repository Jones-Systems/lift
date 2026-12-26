// Progress: the chart is the grid itself. Every dot is a round amount, columns fill from the ground up in a wave, and the
// red dot glides along underneath to whichever column you ask about.
import { memo, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { addDays, daysBetween, grouped, monthName, TODAY_DATE, type Entry } from '../session/catalog';
import { AREA_FILTERS, likeness, MINUTES_FILTERS, RANGES, series, totals, type ChartPoint, type Series } from '../session/progress';
import { RevealScroll, useSeen } from '../session/reveal';
import { useStage } from '../session/stage';
import { Dot } from './dots';
import { HistoryScreen } from './history';
import type { ScreenProps } from './index';
import { Align, Glide, Swell, useCount } from './motion';
import { DOT_VALUES, PROGRESS as P } from './progress.tokens';
import { C, G, SIZE } from './tokens';
import { Button, Choice, Tap, Txt } from './ui';

export function ProgressScreen({ state, act }: ScreenProps) {
  if (state.history.open) return <HistoryScreen state={state} act={act} />;
  return <Charts state={state} act={act} />;
}

function Charts({ state, act }: ScreenProps) {
  const { width } = useStage();
  const { chart } = state;
  const data = series(state.entries, chart);
  const weight = chart.measure === 'weight';
  const counted = useCount(data.total);
  const picked = data.points.find((point) => point.id === chart.picked) ?? null;
  const filters = weight ? AREA_FILTERS : MINUTES_FILTERS;
  const filter = weight ? chart.area : chart.minutes;
  const unit = weight ? 'kg' : 'minutes';
  return (
    <RevealScroll contentContainerStyle={{ paddingBottom: P.tabRoom }}>
      <View style={s.top}>
        <Txt as="lead" accessibilityRole="header" style={s.fill}>Progress</Txt>
        <Choice role="tab" label="Weight" selected={weight} onPress={() => act({ type: 'chart', change: { measure: 'weight' } })} />
        <Choice role="tab" label="Minutes" selected={!weight} onPress={() => act({ type: 'chart', change: { measure: 'minutes' } })} />
      </View>
      <View accessible accessibilityLabel={`${grouped(data.total)} ${weight ? 'kilograms lifted' : 'minutes moving'} ${data.caption}`} style={s.total}>
        <Txt as="numeral" numberOfLines={1} adjustsFontSizeToFit style={s.numeral}>{grouped(counted)}</Txt>
        <Txt as="lead" color={C.quiet}>{weight ? 'kg lifted' : 'minutes moving'} {data.caption}</Txt>
      </View>
      <DotChart data={data} picked={picked} wave={`${chart.range}-${chart.measure}`} onPick={(id) => act({ type: 'chart', change: { picked: id === chart.picked ? null : id } })} />
      <Txt as="strong" accessibilityLiveRegion="polite" style={s.answer}>
        {picked ? `${picked.long}: ${grouped(picked.value)} ${unit}${picked.snacks && picked.snacks !== picked.value ? `, ${picked.snacks} from snacks` : ''}` : data.note}
      </Txt>
      <View accessibilityRole="tablist" style={s.choices}>
        {RANGES.map((range) => <Choice key={range.id} role="tab" label={range.label} selected={range.id === chart.range} onPress={() => act({ type: 'chart', change: { range: range.id } })} />)}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters} accessibilityRole="radiogroup" accessibilityLabel="Show">
        {filters.map((item) => (
          <Choice key={item.id} label={item.label} selected={item.id === filter}
            onPress={() => act({ type: 'chart', change: weight ? { area: item.id as typeof chart.area } : { minutes: item.id as typeof chart.minutes } })} />
        ))}
      </ScrollView>
      <Button label="See your history" icon="arrow-right" tone="quiet" onPress={() => act({ type: 'history', change: { open: true, entry: null } })} style={s.history} />
      <EveryDay entries={state.entries} width={width} />
    </RevealScroll>
  );
}

/** The smallest round amount that lets the tallest column fit. */
const perDot = (data: Series, room: number) => DOT_VALUES[data.unit].find((value) => data.peak / value <= room) ?? Math.ceil(data.peak / room);

function DotChart({ data, picked, wave, onPick }: { data: Series; picked: ChartPoint | null; wave: string; onPick: (id: string) => void }) {
  const { width, compact, fontScale } = useStage();
  const scroller = useRef<ScrollView | null>(null);
  const rows = compact ? P.rowsCompact : P.rows;
  const count = data.points.length;
  const across = count <= 5 ? 3 : 2;
  const room = width - G.m4 * 2;
  // Bigger text needs wider columns, and then the chart goes sideways instead of squeezing its numbers.
  const step = Math.max(room / count, fontScale > 1.2 ? (SIZE.target * Math.min(fontScale, 2)) : 0);
  const size = Math.min(P.dotMax, (Math.min(step, room / count) - P.columnGap - P.gap * (across - 1)) / across);
  const each = perDot(data, across * rows);
  const at = data.points.findIndex((point) => (picked ? point.id === picked.id : point.now));
  return (
    <View>
      <ScrollView horizontal ref={scroller} showsHorizontalScrollIndicator={false} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ paddingHorizontal: G.m4 }}>
        <View style={{ width: step * count }}>
          <View style={s.columns}>
            {data.points.map((point, index) => (
              <Column key={`${wave}-${point.id}`} point={point} index={index} rows={rows} across={across} size={size} each={each} width={step} chosen={index === at} dim={picked !== null && index !== at} onPick={onPick} />
            ))}
          </View>
          <View style={{ height: P.markerRow }}><Glide x={step * at + step / 2 - P.marker / 2} y={(P.markerRow - P.marker) / 2} style={s.marker}><Dot size={P.marker} color={C.red} /></Glide></View>
          <View style={s.labels}>
            {data.points.map((point, index) => <Txt key={point.id} as={index === at ? 'smallStrong' : 'small'} color={index === at ? C.ink : C.quiet} center style={{ width: step }}>{point.label}</Txt>)}
          </View>
        </View>
      </ScrollView>
      <View style={s.key}>
        <Dot size={P.entryDotSmall} /><Txt as="small" color={C.quiet}>{`is ${grouped(each)} ${data.unit === 'kg' ? 'kg' : each === 1 ? 'minute' : 'minutes'}`}</Txt>
        {data.points.some((point) => point.snacks) ? <><Dot size={P.entryDotSmall} color={C.white} ring={C.ink} /><Txt as="small" color={C.quiet}>from snacks</Txt></> : null}
      </View>
    </View>
  );
}

const Column = memo(function Column({ point, index, rows, across, size, each, width, chosen, dim, onPick }: {
  point: ChartPoint; index: number; rows: number; across: number; size: number; each: number; width: number; chosen: boolean; dim: boolean; onPick: (id: string) => void;
}) {
  const full = point.value / each;
  const dots = Math.ceil(full);
  const snackDots = point.snacks ? Math.max(1, Math.round(point.snacks / each)) : 0;
  const used = Math.max(1, Math.ceil(dots / across));
  const color = dim ? C.planned : C.ink;
  return (
    <Tap onPress={() => onPick(point.id)} disabled={point.value === 0} accessibilityLabel={`${point.long}, ${point.value ? grouped(point.value) : point.future ? 'still to come' : 'rest'}`} accessibilityState={{ selected: chosen }}
      hold={{ width, minHeight: rows * (size + P.gap) + G.m6, justifyContent: 'flex-end' }} style={s.column}>
      {point.value ? <Align y={G.m3} delay={index * P.columnWave + used * P.rowWave}><Txt as="smallStrong" center>{grouped(point.value)}</Txt></Align> : null}
      <View style={{ gap: P.gap }}>
        {Array.from({ length: used }, (_, fromTop) => {
          const level = used - 1 - fromTop;
          return (
            <View key={level} style={{ flexDirection: 'row', gap: P.gap }}>
              {Array.from({ length: across }, (__, place) => {
                const nth = level * across + place;
                // The last dot is as big as the part of it that was reached.
                const part = nth < dots - 1 ? 1 : nth === dots - 1 ? Math.max(P.edge, Math.sqrt(full - (dots - 1))) : 0;
                const snack = nth >= dots - snackDots;
                return <Dot key={place} enter size={size} scale={part || (dots === 0 && place === 0 ? P.faint : 0)} color={part === 0 ? C.planned : snack ? C.white : color} ring={snack && part ? color : undefined} delay={index * P.columnWave + level * P.rowWave} />;
              })}
            </View>
          );
        })}
      </View>
    </Tap>
  );
});

/** Every single day since the first workout, as one field. A bigger dot is a longer day. */
function EveryDay({ entries, width }: { entries: readonly Entry[]; width: number }) {
  const [ref, seen] = useSeen();
  const all = useMemo(() => totals(entries), [entries]);
  const months = useMemo(() => calendar(entries), [entries]);
  const weeks = months.reduce((sum, month) => sum + month.weeks, 0);
  const pitch = (width - G.gutter * 2) / weeks;
  const kg = useCount(all.kg, seen);
  return (
    <View ref={ref} style={s.everyDay}>
      <Txt as="title" accessibilityRole="header">Every day since March</Txt>
      <View accessible accessibilityRole="image" accessibilityLabel={`${all.workouts} workouts and ${all.snacks} snacks, one dot for each day`} style={s.calendar}>
        {months.map((month, index) => (
          <Swell key={month.name} when={seen} delay={index * P.monthWave}>
            <Svg width={pitch * month.weeks} height={pitch * P.calendarRows} viewBox={`0 0 ${month.weeks} ${P.calendarRows}`}>
              {month.days.map((day) => <Circle key={day.date} cx={day.week + 0.5} cy={day.row + 0.5} r={day.today ? 0.5 : day.minutes ? 0.2 + Math.min(1, day.minutes / P.entryMinutes) * 0.26 : 0.09} fill={day.today ? C.red : day.minutes ? C.ink : C.planned} />)}
            </Svg>
          </Swell>
        ))}
      </View>
      <View style={s.lifetime}>
        <Txt as="figure" accessibilityLabel={`${grouped(all.kg)} kilograms`}>{grouped(kg)} kg</Txt>
        <Txt as="lead">All together, that is {likeness(all.kg)}.</Txt>
        <Txt color={C.quiet}>{`${all.workouts} workouts, ${all.snacks} snacks and ${grouped(all.minutes)} minutes of looking after yourself.`}</Txt>
      </View>
    </View>
  );
}

type DayDot = { date: string; week: number; row: number; minutes: number; today: boolean };
/** Days laid out in Monday-first weeks, split into groups of whole weeks by month so each month can arrive together. */
function calendar(entries: readonly Entry[]): { name: string; weeks: number; days: DayDot[] }[] {
  const first = entries[entries.length - 1]?.date ?? TODAY_DATE;
  const minutes = new Map<string, number>();
  for (const entry of entries) minutes.set(entry.date, (minutes.get(entry.date) ?? 0) + entry.minutes);
  const groups: { name: string; weeks: number; days: DayDot[] }[] = [];
  const weeks = Math.floor(daysBetween(first, TODAY_DATE) / P.calendarRows) + 1;
  for (let week = 0; week < weeks; week += 1) {
    const monday = addDays(first, week * P.calendarRows);
    const name = monthName(monday);
    if (groups[groups.length - 1]?.name !== name) groups.push({ name, weeks: 0, days: [] });
    const group = groups[groups.length - 1];
    for (let row = 0; row < P.calendarRows; row += 1) {
      const date = addDays(monday, row);
      if (date <= TODAY_DATE) group.days.push({ date, week: group.weeks, row, minutes: minutes.get(date) ?? 0, today: date === TODAY_DATE });
    }
    group.weeks += 1;
  }
  return groups;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: G.m2, paddingLeft: G.gutter, paddingRight: G.m4 },
  total: { paddingHorizontal: G.gutter, paddingBottom: G.m2 },
  numeral: { marginLeft: P.numeralLift },
  columns: { flexDirection: 'row', alignItems: 'flex-end' },
  column: { alignItems: 'center', gap: P.labelGap },
  marker: { width: P.marker, height: P.marker },
  labels: { flexDirection: 'row' },
  key: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: G.m2, paddingHorizontal: G.gutter, paddingTop: G.m3 },
  answer: { paddingHorizontal: G.gutter, paddingTop: G.m4 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: G.m3, paddingHorizontal: G.m5, paddingTop: G.m2 },
  filters: { gap: G.m3, paddingHorizontal: G.m5 },
  history: { alignSelf: 'flex-start', marginLeft: G.gutter, marginTop: G.m3 },
  everyDay: { paddingTop: G.m16, paddingHorizontal: G.gutter, gap: G.m5 },
  calendar: { flexDirection: 'row' },
  lifetime: { paddingLeft: G.m16, paddingTop: G.m4, gap: G.m2 },
});
