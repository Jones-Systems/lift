import { useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { formatNumber } from '../../../../features/training/model';
import {
  amountOf, brightest, compact, countFor, firstMoment, goodNews, kindWords, minutesText, mondayOf, movers, peakOf, savedWorkouts, spanOf, spokenUnit, steps, tally, unitOf, weekTotal,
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
const still = { week: 'Rest day', month: 'A quiet week', life: 'A quiet month' };

export function Progress() {
  const { history, snacks, profile: { unit }, now, go } = useDawn();
  const { height, width: page } = useWindowDimensions();
  const [width, setWidth] = useState(page);
  const gutter = useGutter();
  const large = useLarge();
  const tight = large && page < 360;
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
  const peak = useMemo(() => peakOf(period, count, only, workouts, snacks, unit), [period, count, only, workouts, snacks, unit]);
  const span = useMemo(() => workouts.length || snacks.length ? spanOf(period, back, now, workouts, snacks) : null, [period, back, today, workouts, snacks]);

  const title = (
    <View style={[s.head, { paddingHorizontal: gutter }]}>
      <Txt role={large ? 'title' : 'big'} header style={s.title}>Progress</Txt>
      {!!span && (tight
        ? <IconButton label="History" icon="rotate-ccw-clock" onPress={() => go.history()} />
        : <Button kind="soft" icon={large ? undefined : 'rotate-ccw-clock'} label="History" onPress={() => go.history()} style={s.history} />)}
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
  const held = (bucket: Bucket) => only ? bucket.workouts.filter(item => item.entries.some(entry => entry.moveId === only)) : bucket.workouts;
  const bites = (bucket: Bucket) => only ? [] : bucket.snacks;
  const rays = span.buckets.map((bucket): Ray => {
    const amount = amountOf(count, only, bucket.workouts, bucket.snacks, unit), value = amount.main + amount.extra;
    const busy = held(bucket).length + bites(bucket).length > 0;
    const said = value ? `${formatNumber(value)} ${spokenUnit(count, value, unit)}` : bucket.ahead ? 'still to come' : busy ? 'no added weight' : still[period].toLowerCase();
    return {
      whole: peak ? value / peak : 0, part: peak ? amount.main / peak : 0, value, tick: bucket.tick, ahead: bucket.ahead, busy,
      name: `${bucket.name}, ${said}${busy ? `, ${tally(held(bucket).length, bites(bucket).length)}` : ''}`,
    };
  });
  const lit = chosen === null ? undefined : span.buckets[chosen];
  const scope: Bucket[] = lit ? [lit] : span.buckets;
  const inside = { workouts: scope.flatMap(item => item.workouts), snacks: scope.flatMap(item => item.snacks) };
  const weight = amountOf(weightCount, only, inside.workouts, [], unit).main;
  const time = amountOf('minutes', null, inside.workouts, inside.snacks, unit), minutes = time.main + time.extra;
  const mover = all.find(item => item.id === only);
  const weightLabel = weightCount === 'reps' ? 'Reps, bodyweight' : 'Weight lifted';
  const nowAt = span.buckets.findIndex(bucket => bucket.now);
  const counted = tally(scope.flatMap(held).length, scope.flatMap(bites).length) || (lit?.ahead ? 'Still to come' : lit || period === 'life' ? still[period] : `A quiet ${nouns[period]}`);
  const line = mover ?? brightest(all, workouts);
  const said = rays.map((ray, i) => `${period === 'week' ? ray.tick[0] : span.buckets[i].short} ${ray.value ? `${compact(ray.value)} ${unitOf(count, ray.value, unit)}` : '0'}`).join(', ');
  const plot = Math.max(tight ? d.progress.plotTight : d.progress.plotLeast, Math.min(d.progress.plotMost, height * d.progress.plotShare - d.progress.plotBase));
  const week = weekTotal(mondayOf(now, back), workouts, snacks), last = weekTotal(mondayOf(now, back + 1), workouts, snacks);
  const dayAt = weekday(new Date(now));

  // Larger text puts the chart first, so it stays on the first screen of a small phone.
  const chart = (
    <SunChart rays={rays} chosen={chosen} focus={nowAt} choose={choose} plot={plot} width={width}
      label={`${count === 'minutes' ? 'Minutes' : weightLabel}${mover ? `, ${mover.name}` : ''}, ${span.spoken}. ${said}.`} />
  );
  const range = large && span.range ? `${span.range}: ` : '';
  const figures = (
    <View style={[s.controls, { paddingHorizontal: gutter }]}>
      <Figures measure={measure} choose={next => { setOnly(null); setMeasure(next); }} figures={[
        { measure: 'weight', icon: weightCount === 'weight' ? 'dumbbell' : 'repeat', label: weightLabel, value: weight, unit: unitOf(weightCount, weight, unit), spoken: `${weightLabel}, ${formatNumber(weight)} ${unitOf(weightCount, weight, unit)}${mover ? `, ${mover.name}` : ''}` },
        { measure: 'minutes', icon: 'clock-3', label: only ? 'All minutes' : 'Minutes', value: minutes, unit: 'min', spoken: `${only ? 'All minutes' : 'Minutes'}, ${formatNumber(minutes)} min` },
      ]} />
      <Txt tone="muted" lines={large ? undefined : 1}>{lit ? <><Txt role="strong">{lit.short}</Txt>{`: ${counted}`}</> : `${range}${counted}${mover ? ` with ${mover.name}` : ''}`}</Txt>
    </View>
  );

  return (
    <DawnScroll contentContainerStyle={s.page} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {title}
      <View style={[s.controls, { paddingHorizontal: gutter }]}>
        <Segments label="Time shown" options={periods} value={period} onChange={next => { choose(null); setBack(0); setPeriod(next); }} />
        <View style={[s.step, tight && s.close]}>
          {period !== 'life' && <IconButton label={`Earlier ${nouns[period]}`} icon="chevron-left" onPress={() => move(1)} disabled={!span.earlier} />}
          <View style={s.span} accessibilityLiveRegion="polite">
            <Txt role="strong" center>{span.title}</Txt>
            {!!span.range && !large && <Txt role="small" tone="muted" center>{span.range}</Txt>}
          </View>
          {period !== 'life' && <IconButton label={`Later ${nouns[period]}`} icon="chevron-right" onPress={() => move(-1)} disabled={!span.later} />}
        </View>
      </View>
      {large ? <>{chart}{figures}</> : <>{figures}{chart}</>}
      {measure === 'weight'
        ? <MoverStrip movers={all} only={only} choose={setOnly} />
        : <Legend workouts={minutesText(time.main)} snacks={minutesText(time.extra)} />}

      {period === 'week' && (
        <View style={[s.section, { paddingHorizontal: gutter }]}>
          <Weeks week={week} last={last} names={[span.title, back ? 'Week before' : 'Last week']} today={back ? -1 : dayAt}
            words={kindWords(week, last, back, 6 - dayAt, firstMoment(workouts, snacks) >= week.start)} />
        </View>
      )}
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
  close: { gap: d.gap.xs },
  span: { flexGrow: 1, flexShrink: 1 },
  section: { marginTop: d.gap.xxl },
});
