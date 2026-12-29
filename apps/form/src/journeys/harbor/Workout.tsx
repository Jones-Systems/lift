import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { clockText } from '../dates';
import type { Journey, Rest, Training } from '../model';
import { Ask } from '../shared/Ask';
import { BlockReminder } from '../shared/BlockReminder';
import { useDemo } from '../shared/demo';
import { SourceFields } from '../shared/SourceFields';
import { entryText } from '../shared/Workout';
import { Brand, Button, Copy, Footer, Round, Row, Scroll, Symbol, Top, useHarbor, useSettled, waitReason } from './controls';
import { Course } from './Course';
import { Constraints, Fields, target } from './Fields';
import { figureMove } from './figure/moves';
import { Movement } from './Movement';
import { useTone } from './tone';
import { s, size } from './tokens';
import { s as w, stage } from './workout.tokens';

type Live = { j: Journey; run: Training };
const planned = (run: Training) => run.session.routine.moves.reduce((sum, move) => sum + move.sets, 0);

function Heading({ j, run }: Live) {
  const { routine } = run.session;
  return <View style={w.head}>
    <View style={s.topBar}>
      <Round icon="down" label="Leave and resume later" onPress={j.leave} reason={waitReason(j)} />
      <Copy face="detail" quiet numberOfLines={1} style={[s.fill, s.center]}>{routine.name}</Copy>
      <Round icon="list" label="View sets" onPress={() => j.go('sets')} />
    </View>
    <BlockReminder j={j} />
    <Course session={run.session} index={run.index} onPress={() => j.go('sets')} />
  </View>;
}

/** What is left of the rest, as a plain line that shortens. */
function Remaining({ rest }: { rest: Rest }) {
  const { quiet } = useHarbor();
  const tone = useTone();
  const share = Math.min(1, rest.seconds / Math.max(1, rest.total));
  const width = useRef(new Animated.Value(share)).current;
  useEffect(() => {
    if (quiet) { width.setValue(share); return; }
    const change = Animated.timing(width, { toValue: share, duration: stage.bar, easing: Easing.linear, useNativeDriver: false, isInteraction: false });
    change.start();
    return () => change.stop();
  }, [share, quiet, width]);
  return <View style={[w.restBar, { backgroundColor: tone.line }]}>
    <Animated.View style={[w.restFill, { backgroundColor: tone.action, width: width.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
  </View>;
}

function Resting({ j, run, rest }: Live & { rest: Rest }) {
  const { short, large } = useHarbor();
  const tone = useTone();
  const unit = j.data.prefs.unit;
  const reason = waitReason(j);
  const left = rest.seconds + (rest.seconds === 1 ? ' second left' : ' seconds left');
  return <>
    <Scroll tight testID="harbor-rest">
      <Top />
      <Heading j={j} run={run} />
      <View style={w.timer}>
        <View style={s.line}>
          <Copy face="label">{rest.paused ? 'Rest paused' : 'Rest'}</Copy>
          <Ask about="rest" />
        </View>
        <Copy face={short || large ? 'timer' : 'clock'} accessibilityLiveRegion="none" accessibilityLabel={left}>{clockText(rest.seconds)}</Copy>
        <Remaining rest={rest} />
      </View>
      <View style={[s.inset, s.stack]}>
        <View style={s.between}>
          <View style={s.shrink}>
            <Copy accessibilityLiveRegion="polite" face="label">
              {rest.move.name} · Set {rest.entry.number} logged
            </Copy>
            <Copy face="small" quiet>{entryText(rest.entry, unit, true)}</Copy>
          </View>
          <Button kind="link" icon="undo" label="Undo set" onPress={rest.undo} reason={reason} />
        </View>
        <View style={[w.card, { backgroundColor: tone.surface }]}>
          <Copy face="small" quiet>Up next · Set {run.number} of {run.move.sets}</Copy>
          <Copy face="large" accessibilityRole="header">{run.move.name}</Copy>
          <Copy face="small">{run.move.kind.startsWith('source-') ? target(run.move, unit)
            : target({ ...run.move, kg: run.draft.kg, reps: run.draft.reps, repMax: undefined }, unit)}</Copy>
        </View>
        <View style={[s.line, s.wrap]}>
          <Button kind="secondary" style={s.choice} icon={rest.paused ? 'play' : 'pause'}
            label={rest.paused ? 'Resume rest' : 'Pause rest'} onPress={rest.toggle} />
          <Button kind="secondary" style={s.choice} label="+15 sec" hint="Add 15 seconds to rest" onPress={rest.extend} />
        </View>
        <Button kind="link" label="Review & finish" onPress={() => j.go('finish')} reason={reason} />
      </View>
    </Scroll>
    <Footer><Button label="Skip rest" onPress={rest.skip} reason={reason} /></Footer>
  </>;
}

/** Every planned set is in, or was skipped. One page: what was logged, a way back, and the finish. */
function Review({ j, run }: Live) {
  const tone = useTone();
  const { sets, routine } = run.session;
  const total = planned(run);
  const partial = sets.length < total;
  const last = sets[sets.length - 1];
  const reason = waitReason(j);
  return <>
    <Scroll testID="harbor-review">
      <Top />
      <Heading j={j} run={run} />
      <View style={[s.inset, s.group, s.block]}>
        <View style={s.stack}>
          <Copy face="title" accessibilityRole="header">{partial ? 'Finish here?' : 'Every set is logged.'}</Copy>
          <Copy quiet>{partial ? sets.length + ' of ' + total + ' sets logged. ' + (sets.length
            ? 'Finishing saves just those sets.' : 'Choose a movement to log a set, or return to Today.')
            : 'Check the sets below, then finish to save your workout.'}</Copy>
        </View>
        {last && <View style={s.between}>
          <View style={s.fill}>
            <Copy face="label" accessibilityLiveRegion="polite">{routine.moves.find(move => move.key === last.key)?.name} · Set {last.number} logged</Copy>
            <Copy face="small" quiet>{entryText(last, j.data.prefs.unit, true)}</Copy>
          </View>
          <Button kind="link" icon="undo" label="Undo set" onPress={() => run.remove(last)} reason={reason} />
        </View>}
        <View>{routine.moves.map(move => {
          const done = sets.filter(set => set.key === move.key).length;
          return <Pressable key={move.key} accessibilityRole="button" accessibilityLabel={move.name} accessibilityHint="Review or edit its sets."
            accessibilityValue={{ text: done + ' of ' + move.sets + ' sets' }}
            onPress={() => j.go('sets')} style={({ pressed }) => [w.moveRow, { borderTopColor: tone.line }, pressed && s.press]}>
            <Copy face="label" style={s.fill}>{move.name}</Copy>
            {done >= move.sets && <Symbol name="check" width={size.small} tint={tone.action} />}
            <Copy face="detail" quiet>{done} of {move.sets}</Copy>
          </Pressable>;
        })}</View>
        <Button kind="link" icon="list" label="Review or edit sets" onPress={() => j.go('sets')} />
      </View>
    </Scroll>
    <Footer><Button label={sets.length ? 'Finish workout' : 'Choose a movement'} icon={sets.length ? 'check' : 'list'}
      onPress={sets.length ? j.data.finish : () => j.go('sets')} reason={reason} /></Footer>
  </>;
}

/** A movement without a demonstration still shows its cue and steps in the same place. */
function Written({ j, run }: Live) {
  const { move, cue } = run;
  return <View testID="workout-stage" style={w.steps}>
    <Copy testID="workout-movement" accessibilityRole="header" face="move">{move.name}</Copy>
    {cue ? <Copy testID="workout-lead-cue" face="cue">{cue}</Copy> : null}
    <Copy face="small" quiet>No demonstration available for this movement.</Copy>
    {move.steps.filter(step => step !== cue).map((step, n) => <Copy key={n}>{step}</Copy>)}
    <Row label="Cue preferences" icon="cues" onPress={() => j.go('cues', { guide: move })} />
    <Row label="Movement guide" icon="info" onPress={() => j.go('guide', { guide: move })} />
  </View>;
}

function Working({ j, run }: Live) {
  const { move, number, editing, session } = run;
  const { short } = useHarbor();
  const demo = useDemo(j.quiet);
  const reason = waitReason(j);
  const fieldReason = useSettled(reason);
  const unit = j.data.prefs.unit;
  const source = move.kind.startsWith('source-');
  const saveReason = reason ?? (run.canSave ? undefined
    : run.draft.number > 100 ? 'This movement has reached its set limit. Review your sets.'
    : 'Check the set details before saving.');
  return <>
    <Scroll key={move.key + '-' + number + (editing?.id ?? '')} tight testID="harbor-workout">
      <Top />
      <Heading j={j} run={run} />
      {figureMove(move.movement) ? <Movement j={j} run={run} demo={demo} /> : <Written j={j} run={run} />}
      <View testID="workout-panel" style={[w.panel, short && w.panelShort]}>
        <View style={w.panelHead}>
          <View style={s.shrink}>
            <Copy face="large">{editing ? 'Edit set ' + number : 'Set ' + number + ' of ' + move.sets}</Copy>
            <View style={s.line}>
              <Copy face="small" quiet>Target · {target(move, unit)}</Copy>
              <Ask about="target" />
            </View>
          </View>
          {!editing && session.sets.length > 0 && <Button kind="link" label="Review & finish"
            onPress={() => j.go('finish')} reason={reason} />}
        </View>
        {source ? <View style={s.block}><SourceFields j={j} /></View> :
          <Fields move={move} unit={unit} load={run.load} reps={run.reps} reason={fieldReason}
            changeLoad={run.changeLoad} changeReps={run.changeReps} />}
        <Constraints move={move} />
        {j.data.prefs.advanced && run.previous &&
          <Copy quiet style={s.after} face="small">Last time · {entryText(run.previous, unit, true)}</Copy>}
      </View>
    </Scroll>
    <Footer>
      {editing && <Button kind="link" label="Cancel edit" onPress={run.cancelEdit} reason={reason} />}
      <Button testID="workout-confirm" icon="check" label={editing ? 'Save changes' : 'Confirm set'}
        onPress={run.save} reason={saveReason} />
    </Footer>
  </>;
}

export function Workout({ j }: { j: Journey }) {
  const { run } = j;
  if (!run) return <Scroll safe>
    <View style={[s.inset, s.group]}>
      <Brand />
      <Copy face="title" accessibilityRole="header">{j.data.busy || j.data.active && !j.data.problem?.retry ? 'Opening your workout…' : 'Check your exercise details'}</Copy>
      <Button label="Back to Today" onPress={j.data.active ? j.leave : j.home} reason={waitReason(j)} />
    </View>
  </Scroll>;
  if (run.rest) return <Resting key={run.rest.entry.id} j={j} run={run} rest={run.rest} />;
  if (!run.needsSet && !run.editing) return <Review j={j} run={run} />;
  return <Working j={j} run={run} />;
}
