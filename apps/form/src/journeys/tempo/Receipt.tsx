import React from 'react';
import { View } from 'react-native';
import { civil, dayText, makeWeek, monday, shift, weekday } from '../dates';
import type { Journey } from '../model';
import type { JourneyPort } from '../port';
import { completed, count, duration, recap, setText, weightText } from '../progress/records';
import { Bands } from './Bands';
import { Reveal } from './Reveal';
import { measures, motion, receiptStyle as t, s } from './tokens';
import { Action, Brand, CircleButton, Page, T, useLayout } from './ui';

function weeks(data: JourneyPort, day: string) {
  const rows = completed(data, data.prefs.unit, data.schedule?.value?.zone);
  const mondayOfReceipt = monday(day);
  return Array.from({ length: 6 }, (_, i) => {
    const start = shift(mondayOfReceipt, (i - 5) * 7);
    const cutoff = shift(start, weekday(day) - 1);
    const finished = rows.filter(row => row.day >= start && row.day <= cutoff);
    const seconds = finished.length && finished.every(row => row.seconds !== null)
      ? finished.reduce((total, row) => total + (row.seconds ?? 0), 0) : null;
    return {
      start, seconds, current: i === 5,
      label: dayText(start, { day: 'numeric', month: 'numeric' }),
    };
  });
}

function caption(seconds: number | null) {
  if (seconds === null) return '—';
  if (seconds && seconds < 60) return '<1';
  return String(Math.round(seconds / 60));
}

function comparison(current: number | null, prior: number | null) {
  if (current === null) return 'Elapsed time is unavailable for this week.';
  if (prior === null) return `You’ve logged ${duration(current)} this week. There’s no matching time from last week.`;
  const diff = current - prior;
  if (!diff) return 'The same elapsed time as this point last week.';
  return `${duration(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than this time last week.`;
}

function TrainingMinutes({ j, day }: { j: Journey; day: string }) {
  const { large, width } = useLayout();
  const series = weeks(j.data, day);
  const max = Math.max(...series.map(value => value.seconds ?? 0));
  const peak = Math.min(measures.chartHeight, Math.max(measures.minPeak, max * measures.perMinute / 60));
  const scale = peak / Math.max(1, max);
  const prior = series[4].seconds;
  const now = series[5].seconds;
  const partial = j.data.historyLoading || !!j.data.moreHistory || !!j.data.problem;
  const message = j.data.historyLoading ? 'Updating your training history…'
    : partial ? 'Showing available sessions. Weekly totals may be incomplete.' : comparison(now, prior);
  const end = dayText(day, { weekday: 'long' });
  const compact = large || width < 360;
  return <View style={t.history}>
    <T kind="value" accessibilityRole="header">Elapsed minutes</T>
    <T kind="detail" style={s.muted}>Through {end} each week, including breaks</T>
    <View testID="graph" style={compact ? t.split : t.chart}>
      {series.map(({ label, start, current, seconds }, i) => {
        const name = current ? 'Now' : label;
        const text = seconds === null ? 'Time unavailable' : duration(seconds);
        const description = 'Week of ' + dayText(start, { month: 'long', day: 'numeric' }) + ', ' + text;
        const height = (seconds ?? 0) * scale;
        return compact ? (
          <View key={start} style={[s.line, t.split]} accessible accessibilityLabel={description}>
            <View style={s.spread}>
              <T kind="label" style={current && s.accent}>{name}</T>
              <T kind="label" style={s.shrink}>{text}</T>
            </View>
            {height > 0 && <View style={[t.bar, current && t.currentBar, { width: height, height: measures.barThickness }]} />}
          </View>
        ) : (
          <View key={start} style={t.column} accessible accessibilityLabel={description}>
            <T kind="small" style={s.tabular}>{caption(seconds)}</T>
            {height > 0 && <Reveal quiet={j.quiet} delay={i * motion.stagger}
              style={[t.bar, current && t.currentBar, { height }]} />}
            <T kind="caption" style={s.tabular}>{name}</T>
          </View>
        );
      })}
    </View>
    <T accessibilityLiveRegion="polite">{message}</T>
    {j.data.moreHistory && <Action label="Load earlier workouts" kind="link" onPress={j.data.moreHistory} />}
  </View>;
}

/** The finish in numbers: total lifted, personal records and pace, all from saved sets. */
function Kinetic({ j, receipt }: { j: Journey; receipt: NonNullable<JourneyPort['receipt']> }) {
  const { row, unit, records, top, first, pace, lastPace } = recap(j.data, receipt);
  const per = (seconds: number) => duration(Math.max(1, Math.round(seconds))) + ' per set';
  return <Reveal quiet={j.quiet} style={t.kinetic}>
    <View testID="recap-lifted" accessible style={t.liftedRow}>
      <T kind="display" style={s.accent}>{row.lifted > 0 ? weightText(row.lifted) : String(receipt.sets.length)}</T>
      <T kind="label">{row.lifted > 0 ? unit + ' lifted' : receipt.sets.length === 1 ? 'set saved' : 'sets saved'}</T>
    </View>
    <View style={t.underline} />
    {records.slice(0, 2).map(mark => <View key={mark.name + mark.basis} style={s.inline} accessible
      accessibilityLabel={`Personal record, ${mark.name}, ${setText(mark)}`}>
      <View style={t.pr}><T kind="caption">PR</T></View>
      <T kind="label" style={s.shrink}>{mark.name} · {setText(mark)}</T>
    </View>)}
    {!records.length && top && <T kind="detail" style={s.muted}>{first ? 'First saved workout · ' : 'Heaviest set · '}{top.name} · {setText(top)}</T>}
    {pace !== null && <T kind="detail" style={s.muted}>{'Pace · ' + per(pace) + ', rests included'}</T>}
    {pace !== null && lastPace !== null && <T kind="detail" style={s.muted}>{'Last time · ' + per(lastPace)}</T>}
  </Reveal>;
}

export function Receipt({ j }: { j: Journey }) {
  const { width, large } = useLayout();
  const { receipt, schedule } = j.data;
  const calendar = schedule?.value;
  if (!receipt?.completedAt) return <Page id="tempo-receipt">
    <T kind="page" accessibilityRole="header" style={s.top24}>No workout to display</T>
    <Action style={s.top24} label="Return to Today" onPress={j.home} />
  </Page>;
  const { row } = recap(j.data, receipt);
  const today = calendar?.today ?? civil();
  const week = makeWeek(j.data, row.day);
  const next = calendar?.days.filter(d => d.status === 'planned' && d.date > today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const full = receipt.routine.moves.every(move => receipt.sets.filter(set => set.key === move.key).length >= move.sets);
  const stats = [row.seconds === null ? 'Time unavailable' : duration(row.seconds), count(receipt.sets.length, 'set'),
    week.target && week.completed <= week.target ? `${week.completed} of ${count(week.target, 'day')} complete` : count(week.completed, 'training day')];
  const stack = large || width < 375;
  return <Page id="tempo-receipt">
    <View style={s.header}>
      <T kind="label" style={s.shrink}>{dayText(row.day)}</T>
      <CircleButton label="Return to Today" icon="close" onPress={j.home} />
    </View>
    <View style={t.content}>
      <T kind="page" testID="heading" accessibilityRole="header">{receipt.routine.name}, {full ? 'done.' : 'logged.'}</T>
      <T style={s.muted}>{stats.join(' · ')}</T>
    </View>
    <Kinetic j={j} receipt={receipt} />
    {week.target > 0 ? <View style={t.art} testID="bands"><Bands days={week.target} quiet={j.quiet} /></View> : <Brand />}
    <TrainingMinutes j={j} day={row.day} />
    {j.data.account && receipt.sets.length > 0 &&
      <Action label="How did it feel?" kind="link" onPress={() => j.go('reflection', { session: receipt })} />}
    {next && <T kind="label" style={s.top20}>Up next · {dayText(next.date, { weekday: 'short', month: 'short', day: 'numeric' })} · {next.planName}</T>}
    <View style={[t.footer, stack ? s.stack : s.pair]}>
      <Action label="View workout" kind="secondary" style={!stack && s.expand} onPress={() => j.go('detail', { session: receipt })} />
      <Action label="This week" testID="primary" style={!stack && s.expand} onPress={() => j.go('week')} />
    </View>
  </Page>;
}
