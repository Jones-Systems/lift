import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Journey } from '../model';
import { count, ledger, sessionDate, weightText, type summarize, type MovementHistory, type Workout } from './records';
import type { Styles } from './tokens';
import { Chevron, Trend } from './Trend';

type Props = { j: Journey; s: Styles };
type Summary = ReturnType<typeof summarize>;

export function VolumeNote({ s, counted, sets, reported }: {
  s: Styles; counted: number; sets: number; reported: boolean;
}) {
  const coverage = counted ? `Recorded load × reps for ${counted} of ${count(sets, 'set')}. We count each load once, even for pairs or sides.`
    : 'No volume calculated. Volume needs both a weight and reps on the same set.';
  return <Text style={s.meta}>{reported
    ? `${counted ? coverage : 'No volume calculated.'} Separately reported loads appear in history and stay out of volume totals.`
    : coverage}</Text>;
}

export function Overview({ j, s, rows, all, today, summary }: Props & {
  rows: Workout[]; all: Workout[]; today: string; summary: Summary;
}) {
  const unit = j.data.prefs.unit;
  const reported = rows.some(row => row.session.sets.some(set => set.reported?.state === 'knownValue'));
  const note = <VolumeNote s={s} counted={summary.counted} sets={summary.sets} reported={reported} />;
  if (!summary.lifted) {
    const points = rows.map(row => ({ row, value: row.session.sets.length }));
    return <View style={s.block}>
      <View style={s.plot}>
        <View style={s.stacked}>
          <Text accessibilityRole="header" style={s.label}>Confirmed sets</Text>
          <View style={s.flow}>
            <Text style={s.figure}>{String(summary.sets)}</Text>
            <Text style={s.label}>{summary.sets === 1 ? 'set' : 'sets'}</Text>
          </View>
        </View>
        <Trend j={j} s={s} points={points} label="Confirmed sets by workout" unit="sets" />
      </View>
      {note}
    </View>;
  }
  const points = summary.liftedPoints;
  const totals = ledger(all, today);
  const volumes = [...summary.volumes];
  return <View style={s.block}>
    <View style={s.plot}>
      <View style={s.stacked}>
        <Text accessibilityRole="header" style={s.label}>Total lifted</Text>
        <View style={s.flow}>
          <Text style={s.figure}>{weightText(summary.lifted)}</Text>
          <Text style={s.label}>{unit}</Text>
        </View>
        <Text style={s.meta}>{`${weightText(summary.lifted / points.length)} ${unit} per workout · ${count(points.length, 'workout')}`}</Text>
      </View>
      <Trend j={j} s={s} points={points} label="Total lifted by workout" unit={unit} />
    </View>
    <View style={s.ledger}>
      {([['This month', totals.month], ['This year', totals.year], ['All time', totals.all]] as const).map(([name, value]) =>
        <View key={name} accessible accessibilityLabel={`${name}, ${weightText(value)} ${unit} lifted`} style={s.ledgerItem}>
          <Text style={s.meta}>{name}</Text>
          <Text style={s.digit}>{`${weightText(value)} ${unit}`}</Text>
        </View>)}
    </View>
    {volumes.length > 1 && <View style={s.nearby}>
      <Text style={s.label}>By load type</Text>
      {volumes.map(([name, data]) => <View key={name} style={s.large ? s.stacked : s.split}>
        <Text style={s.small}>{name}</Text>
        <Text style={s.small}>{`${weightText(data.total)} ${unit}`}</Text>
      </View>)}
    </View>}
    {note}
  </View>;
}

type Choice = { id: string; title: string; detail?: string };

function Picker({ s, name, choices, current, choose }: {
  s: Styles; name: string; choices: Choice[]; current: string; choose(id: string): void;
}) {
  const [open, setOpen] = useState(false);
  const active = choices.find(item => item.id === current)!;
  if (choices.length === 1) return <Text style={s.label}>{active.title}</Text>;
  return <View style={s.nearby}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Choose ${name}, ${active.title}`}
      accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}
      style={({ pressed }) => [s.option, pressed && s.feedback]}>
      <View style={s.split}>
        <Text style={[s.label, s.link]}>{active.title}</Text>
        <Chevron s={s} direction={open ? 'up' : 'down'} />
      </View>
    </Pressable>
    {open && choices.map(choice => <Pressable key={choice.id} accessibilityRole="button"
      accessibilityLabel={choice.title} accessibilityState={{ selected: current === choice.id }}
      onPress={() => { choose(choice.id); setOpen(false); }}
      style={({ pressed }) => [s.option, current === choice.id && s.chosen, pressed && s.feedback]}>
      <Text style={s.label}>{choice.title}</Text>
      {choice.detail && <Text style={s.meta}>{choice.detail}</Text>}
    </Pressable>)}
  </View>;
}

function History({ j, s, movement }: Props & { movement: MovementHistory }) {
  const [picked, pick] = useState<string>();
  const [expanded, expand] = useState(false);
  const { history, move } = movement;
  const series = [...movement.series.values()].sort((a, b) => b.points.length - a.points.length);
  const selected = series.find(item => item.metric.key === picked) ?? series[0];
  const visible = expanded ? history : history.slice(-2);
  return <>
    {selected ? <>
      <Picker name="comparison" s={s} current={selected.metric.key} choose={pick}
        choices={series.map(({ metric, points }) => ({
          id: metric.key, title: metric.label, detail: `${count(points.length, 'workout')} · ${metric.unit}`,
        }))} />
      <View style={s.plot}>
        <Trend j={j} s={s} key={selected.metric.key} label={`${move.name} strength history`}
          unit={selected.metric.unit} points={selected.points} compact />
      </View>
      <Text style={s.meta}>{selected.points.length === 1
        ? 'One matching workout so far. A second will start a trend.'
        : `One point per matching workout · ${count(selected.points.length, 'workout')}`}</Text>
    </> : <Text style={s.meta}>These sets have no comparable load or bodyweight rep count yet.</Text>}
    <View>
      <Text style={s.label}>{`${move.name} history`}</Text>
      {visible.slice().reverse().map(({ row, sets }) => <Pressable key={row.session.id} accessibilityRole="button"
        accessibilityHint="Open workout details" onPress={() => j.go('detail', { session: row.session })}
        style={({ pressed }) => [s.line, pressed && s.feedback]}>
        <View style={s.split}>
          <Text style={s.small}>{sessionDate(row, j.data.schedule?.value?.zone)}</Text><Chevron s={s} />
        </View>
        {sets.map(result => <Text style={s.body} key={result.set.id}>{result.text}</Text>)}
        {!!row.session.routine.note && <Text style={s.meta}>{`Plan note · ${row.session.routine.note}`}</Text>}
      </Pressable>)}
      {history.length > 2 && <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
        onPress={() => expand(!expanded)} style={({ pressed }) => [s.button, pressed && s.feedback]}>
        <Text style={[s.label, s.link]}>{expanded ? 'Show fewer workouts' : `Show all ${history.length} workouts`}</Text>
      </Pressable>}
    </View>
  </>;
}

export function Strength({ j, s, movements }: Props & { movements: Summary['movements'] }) {
  const [picked, pick] = useState<string>();
  const choices = [...movements.values()].sort((a, b) => b.history.length - a.history.length);
  const movement = choices.find(item => item.move.id === picked) ?? choices[0];
  if (!movement) return null;
  return <View style={s.rule}>
    <Text style={s.section} accessibilityRole="header">{s.harbor ? 'Movement journal' : 'Strength by movement'}</Text>
    <Picker name="movement" s={s} current={movement.move.id} choose={pick}
      choices={choices.map(item => ({ id: item.move.id, title: item.move.name, detail: count(item.history.length, 'workout') }))} />
    <History j={j} s={s} key={movement.move.id} movement={movement} />
  </View>;
}
