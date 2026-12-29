import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { civil, dayText, shift } from '../dates';
import { toneOf } from '../harbor/tone';
import type { Journey } from '../model';
import type { Session } from '../port';
import { harborWeb } from '../shared/tokens';
import { CircleButton } from '../shared/ui';
import { BodyWeight } from './Body';
import { completed, count, dateText, duration, periods, sessionDate, startOf, summarize, weightText, workout,
  type Period, type Workout } from './records';
import { Overview, Strength, VolumeNote } from './Summary';
import { Chevron, Signature } from './Trend';
import { stylesFor, type Styles } from './tokens';

type Props = { j: Journey };

function useStyles(j: Journey) {
  const { width, fontScale } = useWindowDimensions();
  return stylesFor(j.variant, j.large || j.data.prefs.largeText, width, fontScale, toneOf(j));
}

const web = Platform.OS === 'web';
/** Harbor starts every page on the same line and lets lists fade out before a pinned bar. */
function usePage(s: Styles) {
  const { height } = useWindowDimensions();
  return { page: [s.page, s.harbor && { paddingTop: web && height >= harborWeb.tall ? harborWeb.top : s.head.paddingTop }],
    list: s.harbor && web && harborWeb.dissolve };
}

function Facts({ s, items }: { s: Styles; items: [string, string | number][] }) {
  return <View style={s.facts}>
    {items.map(([label, value]) => <View key={label} accessible accessibilityLabel={`${label}, ${value}`}
      style={s.large ? s.split : s.fact}>
      <Text style={s.digit}>{value}</Text><Text style={s.meta}>{label}</Text>
    </View>)}
  </View>;
}

function Action({ s, label, onPress, disabled }: {
  s: Styles; label: string; onPress: () => void; disabled?: string;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityHint={disabled} disabled={!!disabled} accessibilityState={{ disabled: !!disabled }}
    onPress={() => { if (!disabled) onPress(); }}
    style={({ pressed }) => [s.button, s.cta, (pressed || !!disabled) && s.feedback]}>
    <Text style={[s.label, s.link, s.centered]}>{label}</Text>
  </Pressable>;
}

function Volumes({ j, s, row }: Props & { s: Styles; row: Workout }) {
  return <>{[...row.volumes].map(([basis, value]) =>
    <Text key={basis} style={s.meta}>{`${weightText(value)} ${j.data.prefs.unit} · ${basis}`}</Text>)}</>;
}

function Workouts({ j, s, rows }: Props & { s: Styles; rows: Workout[] }) {
  const [limit, setLimit] = useState(8);
  return <View style={s.rule}>
    <Text accessibilityRole="header" style={s.section}>Workouts</Text>
    <View>
      {rows.slice(-limit).reverse().map(row => <Pressable key={row.session.id} accessibilityRole="button"
        accessibilityHint="Open workout details" onPress={() => j.go('detail', { session: row.session })}
        style={({ pressed }) => [s.line, pressed && s.feedback]}>
        <View style={s.split}>
          <View style={s.column}>
            <Text style={s.meta}>{sessionDate(row, j.data.schedule?.value?.zone)}</Text>
            <Text style={s.label}>{row.session.routine.name}</Text>
            <Text style={s.meta}>{[count(row.session.sets.length, 'set'),
              row.seconds !== null && `${duration(row.seconds)} elapsed`].filter(Boolean).join(' · ')}</Text>
          </View>
          <Chevron s={s} />
        </View>
        {row.lifted > 0 && <Text style={s.small}>{`Total lifted · ${weightText(row.lifted)} ${j.data.prefs.unit}`}</Text>}
      </Pressable>)}
    </View>
    {rows.length > limit && <Action s={s} label="Show more workouts" onPress={() => setLimit(limit + 8)} />}
  </View>;
}

function Unfinished({ j, s, session }: Props & { s: Styles; session: Session }) {
  const label = session.id === j.data.active?.id ? 'In progress' : 'Paused';
  return <Pressable accessibilityRole="button" accessibilityHint="Open confirmed sets"
    onPress={() => j.go('detail', { session })} style={({ pressed }) => [s.note, pressed && s.feedback]}>
    <View style={s.split}>
      <View style={s.column}>
        <Text style={s.label}>{`${label} · ${session.routine.name}`}</Text>
        <Text style={s.meta}>{`${count(session.sets.length, 'confirmed set')} · separate from finished workouts`}</Text>
      </View>
      <Chevron s={s} />
    </View>
  </Pressable>;
}

function Header({ s, start, today, period, select }: {
  s: Styles; start: string; today: string; period: Period; select(period: Period): void;
}) {
  const from = start && (start.slice(0, 4) === today.slice(0, 4) ? dayText(start, { month: 'short', day: 'numeric' }) : dateText(start));
  const range = !start ? 'All workouts' : start === today ? dateText(today) : `${from} – ${dateText(today)}`;
  return <View style={s.block}>
    <View style={s.header}>
      <View style={s.column}>
        <Text accessibilityRole="header" dynamicTypeRamp="largeTitle" style={s.title}>Progress</Text>
        <Text style={s.meta}>{range}</Text>
      </View>
      {!s.large && !s.harbor && <Signature s={s} />}
    </View>
    <View style={s.periods}>
      {periods.map(item => <Pressable key={item} accessibilityRole="button" accessibilityLabel={item}
        accessibilityState={{ selected: item === period }} onPress={() => select(item)}
        style={({ pressed }) => [s.period, item === period && s.selected, pressed && s.feedback]}>
        <Text style={[s.label, s.centered, period === item ? s.activeText : s.muted]}>{item}</Text>
      </Pressable>)}
    </View>
  </View>;
}

export function Progress({ j }: Props) {
  const s = useStyles(j);
  const { page, list } = usePage(s);
  const [period, select] = useState<Period>('4 weeks');
  const { data } = j;
  const { history, receipt, prefs, historyLoading, moreHistory, active, paused } = data;
  const { zone, today = civil() } = data.schedule?.value ?? {};
  const start = startOf(period, today);
  const all = useMemo(() => completed({ history, receipt }, prefs.unit, zone), [history, receipt, prefs.unit, zone]);
  const rows = useMemo(() => all.filter(row => row.day >= start && row.day <= today), [all, start, today]);
  const summary = useMemo(() => summarize(rows), [rows]);
  const problem = data.problem?.label === 'Retry history' ? data.problem : undefined;
  const available = rows.length > 0;
  const latest = all[all.length - 1];
  const previous = all[all.length - 2];
  const returning = available && previous && latest.day >= shift(today, -6) && previous.day <= shift(latest.day, -7);
  const facts = <Facts s={s} items={[[rows.length === 1 ? 'Workout' : 'Workouts', rows.length],
    [summary.sets === 1 ? 'Set' : 'Sets', summary.sets], ['Elapsed', summary.seconds === null ? 'Unavailable' : duration(summary.seconds)]]} />;

  return <SafeAreaView edges={['top', 'left', 'right']} style={page}>
    <ScrollView style={list} contentContainerStyle={s.content} contentInsetAdjustmentBehavior="never" testID="journey-progress">
      <Header s={s} start={start} today={today} period={period} select={select} />
      {historyLoading && <Text accessibilityLiveRegion="polite" style={s.meta}>Loading workouts…</Text>}
      {problem && <View style={s.nearby}>
        <Text accessibilityRole="alert" style={[s.body, s.issue]}>{problem.message}</Text>
        {problem.retry && <Action s={s} label="Retry history" onPress={problem.retry}
          disabled={historyLoading ? 'Loading workouts…' : undefined} />}
      </View>}
      {(moreHistory || (available && (historyLoading || problem))) &&
        <View style={s.note}><Text style={s.meta}>Partial history · Totals and charts use loaded workouts only.</Text></View>}
      {returning && <Text style={s.body}>Welcome back. Your latest workout is here.</Text>}
      {available && <>
        {s.harbor && facts}
        <Overview key={period} j={j} s={s} rows={rows} all={all} today={today} summary={summary} />
        {!s.harbor && facts}
      </>}
      {active && !active.completedAt && <Unfinished j={j} s={s} session={active} />}
      {paused && !paused.completedAt && paused.id !== active?.id && <Unfinished j={j} s={s} session={paused} />}
      {!available && !historyLoading && !problem && <View style={s.empty}>
        <Text style={s.section} accessibilityRole="header">{moreHistory
          ? 'No matching workouts in the loaded history.'
          : all.length ? 'No finished workouts here yet.' : 'Your first workout will appear here.'}</Text>
        {all.length > 0 && period !== 'All time'
          ? <Action s={s} label="See all workouts" onPress={() => select('All time')} />
          : !moreHistory && <Action s={s} label="Go to Today" onPress={() => j.select('today')} />}
      </View>}
      {available && <>
        <Strength key={period} j={j} s={s} movements={summary.movements} />
      </>}
      <BodyWeight key={period + '-body'} j={j} s={s} start={start} today={today} />
      {available && <Workouts key={period + '-sessions'} j={j} s={s} rows={rows} />}
      {(moreHistory || (historyLoading && all.length > 0)) && <Action s={s} label="Load older workouts"
        disabled={historyLoading ? 'Loading workouts…' : undefined} onPress={() => moreHistory?.()} />}
    </ScrollView>
  </SafeAreaView>;
}

function Details({ j, s, session }: Props & { s: Styles; session: Session }) {
  const row = workout(session, j.data.prefs.unit, j.data.schedule?.value?.zone);
  const { groups, seconds, counted } = row;
  const { sets, routine } = session;
  return <>
    <View style={s.nearby}>
      <View style={s.header}>
        <View style={s.column}>
          <Text style={s.meta}>{`${session.completedAt ? 'Finished' : 'Started'} · ${sessionDate(row, j.data.schedule?.value?.zone)}`}</Text>
          <Text accessibilityRole="header" dynamicTypeRamp="title1" style={s.detailTitle}>{routine.name}</Text>
        </View>
        {!s.large && !s.harbor && <Signature s={s} />}
      </View>
      {!session.completedAt && <Text style={s.body}>Unfinished workout · Confirmed sets only</Text>}
    </View>
    <Facts s={s} items={[[sets.length === 1 ? 'Confirmed set' : 'Confirmed sets', sets.length],
      [groups.length === 1 ? 'Movement' : 'Movements', groups.length],
      ...(seconds === null ? [] : [['Elapsed', duration(seconds)] as [string, string]])]} />
    {seconds !== null && <Text style={s.meta}>Elapsed time includes rests and pauses. Active time is unavailable.</Text>}
    {!!sets.length && <View style={s.nearby}>
      <Text accessibilityRole="header" style={s.section}>Total lifted</Text>
      {row.lifted > 0 && <View style={s.flow}>
        <Text style={s.figure}>{weightText(row.lifted)}</Text><Text style={s.label}>{j.data.prefs.unit}</Text>
      </View>}
      {row.volumes.size > 1 && <Volumes j={j} s={s} row={row} />}
      <VolumeNote s={s} counted={counted} sets={sets.length}
        reported={sets.some(set => set.reported?.state === 'knownValue')} />
    </View>}
    {j.data.account && !!session.completedAt && sets.length > 0 &&
      <Action s={s} label="Workout effort" onPress={() => j.go('reflection', { session })} />}
    {!!routine.note && <View style={s.note}><Text style={s.label}>Plan note</Text><Text style={s.body}>{routine.note}</Text></View>}
    {groups.map(({ move, key, results }) => <View key={key} style={s.nearby}>
      <Text style={s.section} accessibilityRole="header">{move?.name ?? 'Movement unavailable'}</Text>
      {results.map(({ set, text }) => <View key={set.id} accessible style={s.set}>
        <Text style={[s.meta, s.setName]}>{`Set ${set.number}`}</Text>
        <Text style={s.label}>{text}</Text>
      </View>)}
    </View>)}
  </>;
}

export function SessionDetail({ j }: Props) {
  const s = useStyles(j);
  const { page, list } = usePage(s);
  return <SafeAreaView style={page}>
    {s.harbor ? <View style={[s.back, s.button]}><CircleButton label="Back" icon="back" onPress={() => j.back()} /></View> : <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => j.back()}
      style={({ pressed }) => [s.back, s.button, pressed && s.feedback]}>
      <View style={s.inline}><Chevron direction="back" s={s} /><Text style={[s.label, s.link]}>Back</Text></View>
    </Pressable>}
    <ScrollView style={list} contentContainerStyle={s.content} contentInsetAdjustmentBehavior="never" testID="journey-session-detail">
      {j.route.session ? <Details j={j} s={s} session={j.route.session} /> :
        <Text style={s.body}>This workout is unavailable.</Text>}
    </ScrollView>
  </SafeAreaView>;
}
