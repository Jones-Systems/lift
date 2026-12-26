import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useApp, useTheme } from '../app';
import { buckets, dayMonth, number, weekday, workouts, type Bucket, type Entry, type Span } from '../data/sample';
import { ornamentFor } from '../data/state';
import { Icon } from '../parts/Icon';
import { useSeen } from '../parts/motion';
import { Ornament } from '../parts/Ornament';
import { shadow } from '../parts/paint';
import { Button, Page, Sheet, T, Tap } from '../parts/ui';
import { base } from '../theme.tokens';
import { Garden, Minutes, Muscles, StrengthLines } from './progressMore';
import { Choice, Columns, PenLine, useKept, useWidth, type Column } from './progressParts';
import { axisOf, caption, finding, milestones, named, plural, thousands, weightSummary, workoutsIn } from './progressWords';
import { plot, s } from './progress.tokens';

const spans: Span[] = ['week', 'month', 'lifetime'];
const filters = [undefined, ...Object.keys(workouts)];

export function Progress() {
  const { state, go } = useApp();
  const { composed, space, c, shape } = useTheme();
  const { page, inner, height } = useWidth();
  const [spanAt, setSpan] = useKept('span'), [filterAt, setFilter] = useKept('filter');
  const [chosen, choose] = useState<number | null>(null);
  const [open, setOpen] = useState<'filter' | 'table' | null>(null);
  const span = spans[spanAt], workout = filters[filterAt], what = workout ? workouts[workout].name : 'All workouts';
  const list = buckets(state.history, span, workout), found = finding(list, span, state.history, workout);
  const advanced = state.settings.detail === 'advanced';
  const pickSpan = (n: number) => { choose(null); setSpan(n); };
  const wide = composed ? inner : inner - s.panel.paddingHorizontal * 2;
  const short = height < 700;
  const tall = Math.max(plot.least, Math.min(composed ? 286 : 214, height - (composed ? 566 : 610)));
  const last = state.history.find(e => e.kind === 'workout');

  const headline = <T role="title" accessibilityRole="header">{found.headline}</T>;
  const lead = <T role="lead" tone="soft">{found.lead}</T>;
  const filter = <Tap label={'Showing ' + what + '. Choose a workout'} onPress={() => setOpen('filter')} style={s.filter} testID="progress-filter">
    <T role="label" tone="accentInk">{what}</T><Icon name="down" color={c.accentInk} size={19} />
  </Tap>;
  const chart = <Weight list={list} span={span} width={wide} height={tall} chosen={chosen} onChoose={choose} best={found.best} what={what} entries={state.history} workout={workout} />;
  const words = <T role="note" tone="soft" style={s.caption}>{caption[span]}{found.best !== null && !list[found.best].current ? (composed ? ' The gilt one is your strongest.' : ' The gold one is your strongest.') : ''}</T>;
  const links = <View style={s.links}>
    <Button kind="quiet" icon="today" label="History" onPress={() => go('history')} style={s.linkLeft} testID="open-history" />
    <Button kind="quiet" icon="info" label="Every number" onPress={() => setOpen('table')} style={s.linkLeft} />
  </View>;

  return <View style={base.fill}>
    <Page>
      <View style={s.head}>{headline}{!(short && composed) && lead}</View>
      <Choice options={['Week', 'Month', 'Lifetime']} value={spanAt} onChange={pickSpan} label="Show progress by" style={s.spans} />
      {composed ? <>
        <View style={s.filterRow}>{filter}<T role="note" tone="soft" style={s.unit}>{span === 'lifetime' ? 'pounds, added together' : 'thousands of pounds'}</T></View>
        {chart}{words}
      </> : <View style={[s.panel, shape.panel, { backgroundColor: c.raised }, shadow('0 0 0 1px #193D380D, 0 10px 28px #193D3817')]}>
        <View style={s.filterRow}>{filter}<T role="note" tone="soft" style={s.unit}>{span === 'lifetime' ? 'pounds in all' : 'thousands of pounds'}</T></View>
        {chart}{words}
      </View>}
      {links}
      <Garden entries={state.history} page={page} />
      <Minutes list={list} span={span} width={inner} what={what} />
      {advanced && <StrengthLines entries={state.history} workout={workout} width={inner} />}
      {advanced && <Muscles entries={state.history} workout={workout} />}
      {last && <Latest entry={last} />}
    </Page>
    {open === 'filter' && <Sheet title="Which workout?" onClose={() => setOpen(null)}>
      {filters.map((id, i) => <Tap key={i} role="radio" checked={i === filterAt} label={id ? workouts[id].name : 'All workouts'} onPress={() => { choose(null); setFilter(i); setOpen(null); }}
        style={[s.option, shape.small, i === filterAt && { backgroundColor: c.sunk }]}>
        {id ? <Ornament of={ornamentFor(workouts[id], true)} size={40} tones={{ ink: c.chart, vein: c.raised, outline: c.edge, accent: c.accent }} /> : <View style={s.optionSpace} />}
        <T role="label" style={base.grow}>{id ? workouts[id].name : 'All workouts'}</T>
        {i === filterAt && <Icon name="check" color={c.accentInk} />}
      </Tap>)}
    </Sheet>}
    {open === 'table' && <Sheet title={what + ', every number'} onClose={() => setOpen(null)}>
      <View style={s.table}>{[...list].reverse().map((b, i) => <View key={b.key} style={[s.tableRow, shape.small, i % 2 === 0 && { backgroundColor: c.page }]}>
        <T role="label">{named(b, span)}</T>
        <T tone="soft">{number(b.weight)} lb, {b.workoutMinutes + b.snackMinutes} min</T>
      </View>)}</View>
    </Sheet>}
  </View>;
}

function Weight({ list, span, width, height, chosen, onChoose, best, what, entries, workout }: {
  list: Bucket[]; span: Span; width: number; height: number; chosen: number | null; onChoose: (n: number | null) => void; best: number | null; what: string; entries: readonly Entry[]; workout?: string;
}) {
  const { scale, composed, c } = useTheme();
  const [ref, seen] = useSeen();
  const life = span === 'lifetime', slot = width / list.length;
  const total = list.reduce((n, b) => n + b.weight, 0), max = life ? total : Math.max(...list.map(b => b.weight));
  const roomy = slot > 34 * scale;
  const columns: Column[] = list.map((b, i) => ({ key: b.key, parts: [b.weight], open: b.current, best: i === best && !b.current, ...axisOf(list, span, i),
    value: life ? undefined : thousands(b.weight), soft: b.current && !life ? 'so far' : undefined }));
  const done = chosen === null ? 0 : workoutsIn(entries, list[chosen], span, workout);
  const upTo = chosen === null ? 0 : list.slice(0, chosen + 1).reduce((n, b) => n + b.weight, 0);
  const tag = chosen === null ? null : life ? { title: number(upTo) + ' lb', note: 'by ' + (list[chosen].current ? 'today' : 'the end of ' + axisMonth(list[chosen])) + ', with ' + number(list[chosen].weight) + ' added' }
    : { title: number(list[chosen].weight) + ' lb', note: named(list[chosen], span) + ', ' + plural(done, 'workout') };
  const edge = width - plot.dot;
  let sum = 0;
  const points: [number, number][] = [[0, height], ...list.map((b, i): [number, number] => { sum += b.weight; return [Math.min(edge, slot * (i + 1)), height * (1 - (total ? sum / total : 0))]; })];
  return <View ref={ref}>
    <Columns list={columns} width={width} height={height} max={max} on={seen} chosen={chosen} onChoose={onChoose} label="Chart. Swipe across it to read each mark." summary={weightSummary(list, span, what.toLowerCase())}
      tones={[c.chart]} valueRole={roomy ? 'subheading' : 'note'} axisHeight={span === 'month' ? plot.axisSmall * scale : plot.axis * scale} headroom={plot.headroom} tag={tag}>
      {life && total > 0 && <View style={[s.over, { top: plot.headroom, width, height }]}>
        <PenLine points={points} width={width} height={height} on={seen} tone={c.chart} wash={composed ? c.chart2 : c.chart} delay={260} />
        {chosen === null && <T role="subheading" style={[s.total, { bottom: height + 10 }]} aria-hidden>{number(total)}</T>}
        {milestones(list).filter(m => m.value < total * 0.93).map(m => { const x = slot * m.at, y = height * (1 - m.value / total);
          return <View key={m.value} style={base.cover}>
            <View style={[s.mileDot, { left: x - 4.5, top: y - 4.5, backgroundColor: c.page, borderColor: c.chart }]} />
            {chosen === null && <View style={[s.milestone, { right: width - x + 9, bottom: height - y - 1 }]}>
              <T role="note" numberOfLines={1}>{number(m.value)}</T>{height > 200 && <T role="note" tone="soft" numberOfLines={1}>{m.month}</T>}
            </View>}
          </View>; })}
      </View>}
    </Columns>
  </View>;
}
const axisMonth = (b: Bucket) => new Intl.DateTimeFormat('en-US', { month: 'long' }).format(new Date(b.key + '-01T12:00:00'));

/** The way on: the most recent page, and the whole history behind it. */
function Latest({ entry }: { entry: Entry }) {
  const { go, state } = useApp(), { c } = useTheme();
  const plan = state.plan[entry.workout ?? ''];
  return <>
    <Tap label={'Open ' + entry.name + ', ' + weekday(entry.date) + ', ' + dayMonth(entry.date)} onPress={() => go('entry', { entry: entry.id })} style={s.last}>
      {plan && <Ornament of={ornamentFor(plan, true)} size={96} tones={{ ink: c.chart, vein: c.page, outline: c.edge, accent: c.accent }} />}
      <View style={s.lastText}>
        <T role="note" tone="soft">Your latest page</T>
        <T role="heading">{entry.name}</T>
        <T tone="soft">{weekday(entry.date)}, {dayMonth(entry.date)}</T>
      </View>
      <Icon name="next" color={c.accentInk} />
    </Tap>
    <View style={s.closing}><Button label="Turn to your history" trailing="next" onPress={() => go('history')} /></View>
  </>;
}
