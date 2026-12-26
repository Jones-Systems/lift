import { useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { formatNumber } from '../../../../features/training/model';
import {
  amountOf, brightest, compact, countFor, firstMoment, goodNews, kindWords, mondayOf, movers, peakOf, savedWorkouts, shown, spanOf, spokenUnit, steps, tally, unitOf, weekTotal,
  type Bucket, type Measure, type Period,
} from '../progress/data';
import { Figures, Legend, MoverStrip } from '../progress/Figures';
import { GoodNews } from '../progress/GoodNews';
import { Ridge } from '../progress/Ridge';
import { SunChart, type Ray } from '../progress/SunChart';
import { Waiting } from '../progress/Waiting';
import { Weeks } from '../progress/Weeks';
import { weekday } from '../model';
import { DawnScroll, Rise } from '../motion';
import { useDawn } from '../state';
import { Button, d, IconButton, Segments, Txt, useGutter, useLarge } from '../ui';

const periods = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'life', label: 'Lifetime' }] as const;
const nouns = { week: 'week', month: 'month', life: 'month' };

export function Progress() {
  const { history, snacks, profile: { unit }, now, go } = useDawn();
  const { height, width: page } = useWindowDimensions();
  const [width, setWidth] = useState(page);
  const gutter = useGutter();
  const large = useLarge();
  const [period, setPeriod] = useState<Period>('week');
  const [measure, setMeasure] = useState<Measure>('weight');
  const [back, setBack] = useState(0);
  const [only, setOnly] = useState<string | null>(null);
  const [chosen, choose] = useState<number | null>(null);
  const today = new Date(now).toDateString();
  const workouts = useMemo(() => savedWorkouts(history), [history]);
  const all = useMemo(() => movers(workouts), [workouts]);
  const news = useMemo(() => goodNews(workouts, snacks, all, unit, now), [workouts, snacks, all, unit, today]);
  const count = countFor(measure, only, workouts);
  const peak = useMemo(() => peakOf(period, count, count === 'seconds' ? null : only, workouts, snacks), [period, count, only, workouts, snacks]);
  const span = useMemo(() => workouts.length || snacks.length ? spanOf(period, back, now, workouts, snacks) : null, [period, back, today, workouts, snacks]);

  const title = (
    <View style={[s.head, { paddingHorizontal: gutter }]}>
      <Txt role={large ? 'title' : 'big'} header style={s.title}>Progress</Txt>
      {!!span && <Button kind="soft" icon={large ? undefined : 'rotate-ccw-clock'} label="History" onPress={() => go.history()} style={s.history} />}
    </View>
  );
  if (!span) {
    return (
      <DawnScroll contentContainerStyle={s.page}>
        {title}
        <Waiting start={go.ready} title="Your progress starts here" words="Finish a workout or a short snack and it shows up here." />
      </DawnScroll>
    );
  }

  const weightCount = countFor('weight', only, workouts);
  const move = (steps: number) => { choose(null); setBack(back + steps); };
  // With one movement picked, only the workouts that held it are counted and named.
  const narrowed = measure === 'weight' ? only : null;
  const held = (bucket: Bucket) => narrowed ? bucket.workouts.filter(item => item.entries.some(entry => entry.moveId === narrowed)) : bucket.workouts;
  const bites = (bucket: Bucket) => narrowed ? [] : bucket.snacks;
  const rays = span.buckets.map((bucket): Ray => {
    const amount = amountOf(count, only, bucket.workouts, bucket.snacks);
    const whole = amount.main + amount.extra, value = shown(count, whole, unit);
    const busy = held(bucket).length + bites(bucket).length > 0;
    const said = value ? `${formatNumber(value)} ${spokenUnit(count, value, unit)}` : bucket.ahead ? 'still to come' : busy ? 'no added weight' : 'a rest';
    return {
      whole: peak ? whole / peak : 0, part: peak ? amount.main / peak : 0, value, tick: bucket.tick, ahead: bucket.ahead, busy,
      name: `${bucket.name}, ${said}${busy ? `, ${tally(held(bucket).length, bites(bucket).length)}` : ''}`,
    };
  });
  const lit = chosen === null ? undefined : span.buckets[chosen];
  const scope: Bucket[] = lit ? [lit] : span.buckets;
  const inside = { workouts: scope.flatMap(item => item.workouts), snacks: scope.flatMap(item => item.snacks) };
  const weight = shown(weightCount, amountOf(weightCount, only, inside.workouts, []).main, unit);
  const time = amountOf('seconds', null, inside.workouts, inside.snacks), minutes = shown('seconds', time.main + time.extra, unit);
  const mover = all.find(item => item.id === only);
  const weightLabel = weightCount === 'reps' ? 'Reps, bodyweight' : 'Weight lifted';
  const nowAt = span.buckets.findIndex(bucket => bucket.now);
  const counted = tally(scope.flatMap(held).length, scope.flatMap(bites).length) || (lit?.ahead ? 'Still to come' : lit ? 'A rest' : 'A quiet stretch');
  const line = mover ?? brightest(all, workouts);
  const said = rays.map((ray, i) => `${period === 'week' ? ray.tick[0] : span.buckets[i].short} ${ray.value ? `${compact(ray.value)} ${unitOf(count, ray.value, unit)}` : '0'}`).join(', ');
  const plot = Math.max(d.progress.plotLeast, Math.min(d.progress.plotMost, height * d.progress.plotShare - d.progress.plotBase));
  const week = weekTotal(mondayOf(now), workouts, snacks), last = weekTotal(mondayOf(now, 1), workouts, snacks);

  return (
    <DawnScroll contentContainerStyle={s.page} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {title}
      <View style={[s.controls, { paddingHorizontal: gutter }]}>
        <Segments label="Time shown" options={periods} value={period} onChange={next => { choose(null); setBack(0); setPeriod(next); }} />
        <View style={s.step}>
          {period !== 'life' && <IconButton label={`Earlier ${nouns[period]}`} icon="chevron-left" onPress={() => move(1)} disabled={!span.earlier} />}
          <View style={s.span} accessibilityLiveRegion="polite">
            <Txt role="strong" center>{span.title}</Txt>
            <Txt role="small" tone="muted" center>{span.range}</Txt>
          </View>
          {period !== 'life' && <IconButton label={`Later ${nouns[period]}`} icon="chevron-right" onPress={() => move(-1)} disabled={!span.later} />}
        </View>
        <Figures measure={measure} choose={setMeasure} figures={[
          { measure: 'weight', icon: weightCount === 'kg' ? 'dumbbell' : 'repeat', label: weightLabel, value: weight, unit: unitOf(weightCount, weight, unit), spoken: `${weightLabel}, ${formatNumber(weight)} ${unitOf(weightCount, weight, unit)}${mover ? `, ${mover.name}` : ''}` },
          { measure: 'minutes', icon: 'clock-3', label: 'Minutes', value: minutes, unit: 'min', spoken: `Minutes, ${formatNumber(minutes)} min` },
        ]} />
        <Txt tone="muted" lines={large ? undefined : 1}>{lit ? <><Txt role="strong">{lit.short}</Txt>{`: ${counted}`}</> : `${counted}${narrowed && mover ? ` with ${mover.name}` : ''}`}</Txt>
      </View>
      <SunChart rays={rays} chosen={chosen} focus={nowAt} choose={choose} plot={plot} width={width}
        label={`${count === 'seconds' ? 'Minutes' : weightLabel}${mover && count !== 'seconds' ? `, ${mover.name}` : ''}, ${span.spoken}. ${said}.`} />
      {measure === 'weight'
        ? <MoverStrip movers={all} only={only} choose={setOnly} />
        : <Legend workouts={`${formatNumber(shown('seconds', time.main, unit))} min`} snacks={`${formatNumber(shown('seconds', time.extra, unit))} min`} />}

      <View style={[s.section, { paddingHorizontal: gutter }]}>
        <Weeks week={week} last={last} words={kindWords(week, last, 6 - weekday(new Date(now)), firstMoment(workouts, snacks) >= week.start)} today={weekday(new Date(now))} />
      </View>
      {!!line && steps(line, workouts).length > 0 && (
        <Rise tilt={0} style={s.section}><Ridge mover={line} workouts={workouts} unit={unit} /></Rise>
      )}
      {news.length > 0 && (
        <View style={s.section}>
          <Txt role="title" header style={{ paddingHorizontal: gutter }}>Highlights</Txt>
          <GoodNews news={news} />
        </View>
      )}
    </DawnScroll>
  );
}

const s = StyleSheet.create({
  page: { flexGrow: 1, paddingTop: d.gap.sm, paddingBottom: d.gap.xxl },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: d.gap.md, minHeight: d.touch + d.gap.sm },
  title: { flexGrow: 1, flexShrink: 0 },
  history: { minHeight: d.touch },
  controls: { gap: d.gap.xs },
  step: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, minHeight: d.touch },
  span: { flexGrow: 1, flexShrink: 1 },
  section: { marginTop: d.gap.xxl },
});
