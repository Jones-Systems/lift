import { BlockReminder } from '../shared/BlockReminder';
import React from 'react';
import { Pressable, View } from 'react-native';
import { clockText } from '../dates';
import type { Journey, Rest, Training } from '../model';
import type { Draft, Move, Unit } from '../port';
import { count } from '../progress/records';
import { SourceFields } from '../shared/SourceFields';
import { entryText } from '../shared/Workout';
import { displayNumber } from '../wheel/model';
import { Icon } from './Icon';
import { shownLoad } from '../weight';
import { Fields, Stage } from './Movement';
import { Reveal } from './Reveal';
import { color, s, workoutStyle as w } from './tokens';
import { Action, Brand, CircleButton, Page, pending, T, useLayout } from './ui';

function performance(entry: Draft, move: Move, unit: Unit) {
  if (move.kind.startsWith('source-')) {
    return entryText(entry, unit);
  }
  const reps = entry.reps === null ? 'Reps not set' : count(entry.reps, 'rep');
  if (move.kind === 'unloaded') return reps;
  if (entry.kg === null) return 'Weight not set · ' + reps;
  const load = shownLoad(entry.kg, unit);
  return `${displayNumber(load)} ${unit} × ${reps}`;
}

function Previous({ j, run }: { j: Journey; run: Training }) {
  const { move, previous } = run;
  const { data } = j;
  const prior = previous && data.history.find(session => session.sets.some(e => e.id === previous.id && e.key === previous.key))
    ?.routine.moves.find(m => m.key === previous.key && m.id === move.id);
  const comparable = prior && prior.kind === move.kind && prior.loadLabel === move.loadLabel;
  return <View style={[s.spread, s.line, w.compare]}>
    <View style={[s.shrink, s.gap4]}>
      <T kind="small" style={s.muted}>Last time</T>
      <T kind="label">{previous && comparable ? performance(previous, move, data.prefs.unit)
        : data.historyLoading ? 'Loading history…' : data.moreHistory || data.problem ? 'No matching set loaded' : 'No matching set yet'}</T>
    </View>
    <View style={s.inline}>
      <Icon name="timer" size={18} tint={color.muted} />
      <T kind="small" style={s.muted}>{move.restSeconds ? `Rest ${move.restSeconds}s` : 'No timed rest'}</T>
    </View>
  </View>;
}

function SetNumber({ run, j }: { run: Training; j: Journey }) {
  const { move, editing, session, number } = run;
  const total = move.sets;
  const entries = session.sets.filter(set => set.key === move.key).sort((a, b) => a.number - b.number);
  const position = editing ? entries.findIndex(e => e.id === editing.id) + 1 : number;
  return <Pressable accessibilityRole="button" testID="set" accessibilityHint="View and edit all sets."
    onPress={() => j.go('sets')} style={({ pressed }) => [s.gap8, s.button, pressed && s.pressed]}>
    <View style={s.gap8}>
      <T kind="label">{editing ? 'Edit set ' : 'Set '}{position} of {total}</T>
      {total <= 4 && <View style={s.track}>
        {Array.from({ length: total }, (_, i) => <View key={i} style={[s.tick, total <= 2 && w.setTick,
          i < entries.length && s.done, i + 1 === position && s.active]} />)}
      </View>}
    </View>
  </Pressable>;
}

function RestTimer({ j, run, rest }: { j: Journey; run: Training; rest: Rest }) {
  const reason = pending(j.data);
  const unit = j.data.prefs.unit;
  const last = performance(rest.entry, rest.move, unit);
  const changed = rest.move.key !== run.move.key;
  const [minutes, seconds] = clockText(rest.seconds).split(':');
  return <View style={w.rest}>
    <Reveal quiet={j.quiet} key={rest.entry.id}>
      <View style={s.status}>
        <Icon name="check" />
        <T kind="small" style={[s.fill, s.centered]} accessibilityLiveRegion="polite">
          {changed ? rest.move.name + ' · ' : ''}Logged {last}
        </T>
        <Action kind="link" label="Undo" onPress={rest.undo} reason={reason} />
      </View>
    </Reveal>
    <T kind="small" style={[s.muted, s.centered]}>{rest.paused ? 'Rest paused' : 'Rest before set ' + run.number}</T>
    <View style={w.clock}>
      <CircleButton icon={rest.paused ? 'play' : 'pause'} label={rest.paused ? 'Resume rest' : 'Pause rest'}
        onPress={rest.toggle} reason={reason} />
      <T kind="display" style={s.tabular} testID="clock">{minutes}<T kind="display" style={s.colon}>:</T>{seconds}</T>
      <Action label="+15s" kind="chip" onPress={rest.extend} reason={reason} />
    </View>
    <T style={s.centered}>Next · {performance(run.draft, run.move, unit)}</T>
    <Action label="Skip rest" style={s.top8} testID="primary" onPress={rest.skip} reason={reason} />
  </View>;
}

function SetEditor({ j, run }: { j: Journey; run: Training }) {
  const { move, editing, draft } = run;
  const reason = pending(j.data);
  const invalid = move.kind === 'weighted' && draft.kg == null ? 'Choose a weight before logging this set.'
    : 'Check the set details before saving.';
  return <>
    <Previous j={j} run={run} />
    {move.kind.startsWith('source-') ? <View style={s.endSpace}><SourceFields j={j} /></View>
      : <Fields key={move.key} move={move} unit={j.data.prefs.unit} reason={reason}
          weight={draft.kg == null ? null : run.load} reps={run.reps}
          changeLoad={run.changeLoad} changeReps={run.changeReps} />}
    <Action testID="primary" icon="check" label={editing ? 'Save changes' : `Log set ${run.number}`}
      onPress={run.save} reason={reason ?? (!run.canSave ? invalid : undefined)} />
    {editing && <Action label="Cancel edit" kind="link" onPress={run.cancelEdit} reason={reason} />}
  </>;
}

function Summary({ j, run }: { j: Journey; run: Training }) {
  const done = run.session.sets.length;
  const total = run.session.routine.moves.reduce((n, m) => n + m.sets, 0);
  const all = run.session.routine.moves.every(move => run.session.sets.filter(set => set.key === move.key).length >= move.sets);
  return <>
    <View style={[s.grow, w.receipt]}>
      {!!done && <Reveal quiet={j.quiet} style={w.complete}><Icon name="check" size={32} /></Reveal>}
      <T accessibilityRole="header" kind="page" style={s.centered}>{all ? 'Every set logged.' : 'Take a moment.'}</T>
      <T style={[s.muted, s.centered]}>{done} of {count(total, 'set')} logged</T>
      <View style={s.top16}>
        {run.session.routine.moves.map(move => {
          const logged = run.session.sets.filter(set => set.key === move.key).length;
          return <View key={move.key} style={[s.line, s.spread, w.compare]}>
            <T kind="label" style={s.shrink}>{move.name}</T><T style={s.muted}>{logged} / {move.sets}</T>
          </View>;
        })}
      </View>
    </View>
    <Action label="Review & finish" testID="primary" onPress={() => j.go('finish')} reason={pending(j.data)} />
    <Action kind="link" label="Review or edit sets" onPress={() => j.go('sets')} />
  </>;
}

export function Workout({ j }: { j: Journey }) {
  const { run } = j;
  const { large, width } = useLayout();
  if (!run) return <Page id="tempo-opening">
    <View style={s.header}>
      <Brand />
      <Action kind="link" label="Return to Today" onPress={j.leave} reason={pending(j.data)} />
    </View>
    <T kind="title">{j.data.busy || j.data.active && !j.data.problem?.retry ? 'Opening workout…' : 'Check your exercise details'}</T>
  </Page>;
  const { session, index, move, needsSet, rest, editing } = run;
  const { moves } = session.routine;
  const review = !needsSet && !editing;
  const reason = pending(j.data);
  return <Page id="tempo-workout">
    <View style={s.header}>
      <CircleButton icon="down" label="Return to Today and keep workout" onPress={j.leave} reason={reason} />
      <View style={[s.fill, s.middle]}>
        <T kind="label" style={s.centered}>Form · {session.routine.name}</T>
        {!review && <T kind="caption" style={[s.muted, s.centered]}>Movement {index + 1} of {moves.length}</T>}
      </View>
      <Action kind="chip" label="Sets" onPress={() => j.go('sets')} />
    </View>
    {!review && <BlockReminder j={j} />}
    {review ? <Summary j={j} run={run} /> : <>
      <View style={w.track}>
        {moves.map((item, i) => {
          const done = session.sets.filter(set => set.key === item.key).length >= item.sets;
          return <View key={item.key} style={[w.segment, done && s.done, i === index && s.active]} />;
        })}
      </View>
      <View style={[w.exercise, large || width < 360 ? s.stack : s.spread]}>
        <T testID="heading" accessibilityRole="header" kind="title" style={s.shrink}>{move.name}</T>
        {!editing && <Action label="Finish" kind="link" onPress={() => j.go('finish')} reason={reason} style={s.start} />}
      </View>
      <Stage key={move.key} j={j} move={move} cue={run.cue} set={<SetNumber run={run} j={j} />} />
      {rest ? <RestTimer j={j} run={run} rest={rest} /> : <SetEditor j={j} run={run} />}
    </>}
  </Page>;
}
