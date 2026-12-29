import { useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { formatNumber } from '../../../../features/training/model';
import { countOf } from '../model';
import { DawnScroll, Fill, Rise } from '../motion';
import { BestSets } from '../progress/BestSets';
import { Chart, type Bar } from '../progress/Chart';
import { Compare } from '../progress/Compare';
import {
  amountOf, bestSets, compact, countFor, minutesText, movers, peakOf, savedWorkouts, spanOf, spokenUnit, sumUp, tally, unitOf, weightText, type Bucket, type Measure, type Period,
} from '../progress/data';
import { Legend, Measures, Movers } from '../progress/Measures';
import { g } from '../progress/tokens';
import { Waiting } from '../progress/Waiting';
import { useDawn } from '../state';
import { BodyCredit } from '../Turnable';
import { Button, d, IconButton, Leaf, Segments, Txt, useGround, useGutter, useLarge } from '../ui';

const periods = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'life', label: 'Lifetime' }] as const;
const nouns = { week: 'week', month: 'month', life: 'month' } as const;
const still = { week: 'Rest day', month: 'A quiet week', life: 'A quiet month' };

export function Progress() {
  const { history, snacks, profile: { unit }, now, go } = useDawn();
  const { height, width: page } = useWindowDimensions();
  const [width, setWidth] = useState(page);
  const gutter = useGutter();
  const large = useLarge();
  const today = new Date(now).toDateString();
  const workouts = useMemo(() => savedWorkouts(history), [history]);
  const all = useMemo(() => movers(workouts), [workouts]);
  const best = useMemo(() => bestSets(all, workouts), [all, workouts]);
  // A week that has only just begun has little to show, so the page opens on the month until its first workout is in.
  const [period, setPeriod] = useState<Period>(() =>
    !workouts.length || spanOf('week', 0, now, workouts, snacks).buckets.some(bucket => bucket.workouts.length) ? 'week' : 'month');
  const [measure, setMeasure] = useState<Measure>('weight');
  const [back, setBack] = useState(0);
  const [only, setOnly] = useState<string | null>(null);
  const [picked, choose] = useState<number | null>(null);
  const count = countFor(measure, only, workouts);
  const peak = useMemo(() => peakOf(period, count, only, workouts, snacks, unit), [period, count, only, workouts, snacks, unit]);
  const span = useMemo(() => workouts.length || snacks.length ? spanOf(period, back, now, workouts, snacks) : null, [period, back, today, workouts, snacks]);
  const before = useMemo(() => span?.earlier ? spanOf(period, back + 1, now, workouts, snacks) : null, [span]);

  const inset = { paddingHorizontal: gutter };
  const title = (
    <View style={[s.head, inset]}>
      <Txt role="title" header style={s.fill}>Progress</Txt>
      {!!span && <Button kind="plain" icon={large ? undefined : 'rotate-ccw-clock'} label="History" onPress={() => go.history()} style={s.edge} />}
    </View>
  );
  if (!span) {
    return (
      <DawnScroll contentContainerStyle={s.page}>
        {title}
        <Waiting start={go.ready} title="Your progress starts here" words="Finish a workout or a short exercise snack and it shows up on this page." />
      </DawnScroll>
    );
  }

  const step = (by: number) => { choose(null); setBack(back + by); };
  // With one exercise picked, only the workouts that held it are counted and named.
  const held = (bucket: Bucket) => only ? bucket.workouts.filter(item => item.entries.some(entry => entry.moveId === only)) : bucket.workouts;
  const bites = (bucket: Bucket) => only ? [] : bucket.snacks;
  const bars = span.buckets.map((bucket): Bar => {
    const amount = amountOf(count, only, bucket.workouts, bucket.snacks, unit), value = amount.main + amount.extra;
    const busy = held(bucket).length + bites(bucket).length > 0;
    const said = value ? `${formatNumber(value)} ${spokenUnit(count, value, unit)}` : bucket.ahead ? 'still to come' : busy ? 'no added weight' : still[period].toLowerCase();
    return {
      value, main: amount.main, tick: bucket.tick, ahead: bucket.ahead, busy,
      name: `${bucket.name}, ${said}${busy ? `, ${tally(held(bucket).length, bites(bucket).length)}` : ''}`,
    };
  });
  const lastFull = bars.map(bar => bar.value > 0).lastIndexOf(true);
  const chosen = picked ?? (lastFull < 0 ? null : lastFull);
  const lit = chosen === null ? undefined : span.buckets[chosen];
  const weightCount = countFor('weight', only, workouts);
  const inside = { workouts: span.buckets.flatMap(item => item.workouts), snacks: span.buckets.flatMap(item => item.snacks) };
  const weight = amountOf(weightCount, only, inside.workouts, [], unit).main;
  const time = amountOf('minutes', null, inside.workouts, inside.snacks, unit), minutes = time.main + time.extra;
  const mover = all.find(item => item.id === only);
  const weightLabel = weightCount === 'reps' ? 'Reps, bodyweight' : 'Weight lifted';
  const nowAt = span.buckets.findIndex(bucket => bucket.now);
  const caption = lit ? `${lit.short}: ${tally(held(lit).length, bites(lit).length) || (lit.ahead ? 'still to come' : still[period].toLowerCase())}${mover ? ` with ${mover.name}` : ''}` : `${inside.snacks.length && !only ? `${tally(0, inside.snacks.length)}, no weight lifted` : 'Nothing saved'} ${back ? 'here' : 'yet'}${mover ? ` with ${mover.name}` : ''}.`;
  const said = bars.map((bar, i) => `${period === 'week' ? bar.tick[0] : span.buckets[i].short} ${bar.value ? `${compact(bar.value)} ${unitOf(count, bar.value, unit)}` : '0'}`).join(', ');
  const plot = Math.round(Math.max(g.chart.least, Math.min(g.chart.most, height - g.chart.others)));
  const sum = sumUp(span.buckets, unit);
  const covers = period === 'life' ? span.range : back ? `${span.title}, ${span.range}` : `${span.title} so far`;

  return (
    <DawnScroll contentContainerStyle={s.page} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {title}
      <View style={[s.top, inset]}>
        <Segments label="Time shown" options={periods} value={period} onChange={next => { choose(null); setBack(0); setPeriod(next); }} />
        <View style={s.step}>
          <View style={s.fill} accessibilityLiveRegion="polite">
            <Txt role="strong">{span.title}</Txt>
            {!!span.range && <Txt role="small" tone="muted">{span.range}</Txt>}
          </View>
          {period !== 'life' && <>
            <IconButton label={`Earlier ${nouns[period]}`} icon="chevron-left" onPress={() => step(1)} disabled={!span.earlier} />
            <IconButton label={`Later ${nouns[period]}`} icon="chevron-right" onPress={() => step(-1)} disabled={!span.later} />
          </>}
        </View>
        <Measures measure={measure} choose={next => { setOnly(null); choose(null); setMeasure(next); }} figures={[
          { measure: 'weight', label: weightLabel, value: weight, unit: unitOf(weightCount, weight, unit), spoken: `${weightLabel}, ${formatNumber(weight)} ${unitOf(weightCount, weight, unit)}${mover ? `, ${mover.name}` : ''}` },
          { measure: 'minutes', label: only ? 'All minutes' : 'Minutes', value: minutes, unit: 'min', spoken: `${only ? 'All minutes' : 'Minutes'}, ${formatNumber(minutes)} min` },
        ]} />
        <Chart bars={bars} most={peak} chosen={chosen} focus={nowAt} choose={choose} plot={plot} width={width - gutter * 2}
          label={`${count === 'minutes' ? 'Minutes' : weightLabel}${mover ? `, ${mover.name}` : ''}, ${span.spoken}. ${said}.`} />
        <Txt role="small" style={s.caption}>{caption}</Txt>
        {measure === 'weight'
          ? <Movers movers={all} only={only} choose={id => { choose(null); setOnly(id); }} />
          : <Legend workouts={minutesText(time.main)} snacks={minutesText(time.extra)} />}
      </View>

      <Leaf rise style={inset}>
        {before && period !== 'life' && (
          <Compare now={sum} before={sumUp(before.buckets, unit)} noun={nouns[period]} back={back} names={[span.title, before.title]} unit={unit} />
        )}
        <View style={!!before && s.section}>
          <Rise>
            <Txt role="title" header>{sum.active + sum.extra ? `Where your ${minutesText(sum.active + sum.extra).replace('min', 'minutes')} went` : 'No minutes here yet'}</Txt>
            <Txt tone="muted">{covers}</Txt>
            <TimeSplit active={sum.active} extra={sum.extra} workouts={sum.workouts} snacks={sum.snacks} />
            {period === 'life' && !!sum.weight && <Txt style={s.total}>{`You have lifted ${weightText(sum.weight, unit)} altogether.`}</Txt>}
          </Rise>
        </View>
        {best.length > 0 && (
          <View style={s.section}>
            <Txt role="title" header>Your best sets</Txt>
            <Txt role="small" tone="muted">Of everything you have saved. The line follows your last workouts.</Txt>
            <BestSets best={best} unit={unit} />
          </View>
        )}
        <Button kind="soft" label="See every workout and snack" onPress={() => go.history()} style={s.history} />
        <BodyCredit />
      </Leaf>
    </DawnScroll>
  );
}

/** Minutes as one bar, workouts first and snacks after them, each written out below. */
function TimeSplit({ active, extra, workouts, snacks }: { active: number; extra: number; workouts: number; snacks: number }) {
  const ground = useGround();
  const all = active + extra;
  if (!all) return null;
  return (
    <View style={s.split} accessible accessibilityLabel={`${minutesText(all)} in total. Workouts, ${minutesText(active)}. Exercise snacks, ${minutesText(extra)}.`}>
      <View style={s.whole}>
        {!!active && <Fill share={1} color={ground.mark} back={ground.track} height={g.bar} style={[s.part, { flexGrow: active }]} />}
        {!!extra && <Fill share={1} color={g.snack.leaf} back={ground.track} height={g.bar} wait={g.time.move} style={[s.part, { flexGrow: extra }]} />}
      </View>
      {!!workouts && <Key color={ground.mark} name={countOf(workouts, 'workout')} text={minutesText(active)} />}
      {!!snacks && <Key color={g.snack.leaf} name={countOf(snacks, 'exercise snack')} text={minutesText(extra)} />}
    </View>
  );
}

function Key({ color, name, text }: { color: string; name: string; text: string }) {
  return (
    <View style={s.key}>
      <View style={[s.swatch, { backgroundColor: color }]} />
      <Txt style={s.fill}>{name}</Txt>
      <Txt role="strong">{text}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1 },
  edge: { paddingRight: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, minHeight: d.touch + d.gap.md, paddingTop: d.gap.sm },
  top: { gap: d.gap.sm, paddingBottom: d.gap.xl },
  step: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, minHeight: d.touch },
  caption: { paddingBottom: d.gap.xs },
  section: { marginTop: d.gap.wide },
  split: { gap: d.gap.sm, paddingTop: d.gap.sm },
  whole: { flexDirection: 'row', gap: g.chart.gap, marginBottom: d.gap.xs },
  part: { flexBasis: 0, borderRadius: d.round.xs, minWidth: g.bar },
  key: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md },
  swatch: { width: g.swatch, height: g.swatch, borderRadius: d.round.xs },
  total: { paddingTop: d.gap.md },
  history: { marginTop: d.gap.wide, marginBottom: d.gap.md },
});
