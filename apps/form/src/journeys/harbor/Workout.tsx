import { BlockReminder } from '../shared/BlockReminder';
import React, { useEffect, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { clockText } from '../dates';
import type { Journey, Rest, Training } from '../model';
import type { Move } from '../port';
import { useDemo } from '../shared/demo';
import { SourceFields } from '../shared/SourceFields';
import { entryText } from '../shared/Workout';
import { Brand, Button, Copy, Footer, Round, Row, Scroll, Symbol, waitReason } from './controls';
import { Constraints, Fields, target } from './Fields';
import { Stage } from './Scenery';
import { color, motion, s, size } from './tokens';

type Live = { j: Journey; run: Training };

function Heading({ j, run, right }: Live & { right?: ReactNode }) {
  const { routine, sets } = run.session;
  return <View style={s.inset}>
    <View style={s.topBar}>
      <Round icon="down" label="Leave and resume later" onPress={j.leave} reason={waitReason(j)} />
      <View style={[s.fill, s.centered]}>
        <Brand><Copy face="label" style={s.center}>{routine.name}</Copy></Brand>
      </View>
      {right ?? <Round icon="list" label="View sets" onPress={() => j.go('sets')} />}
    </View>
    <BlockReminder j={j} />
    <View style={[s.rail, !!j.block && s.timedRail]} accessible accessibilityLabel={'Movement ' + (run.index + 1) + ' of ' + routine.moves.length}>
      {routine.moves.map((move, i) => <View key={move.key} style={[s.segment,
        (i === run.index || sets.filter(set => set.key === move.key).length >= move.sets) && s.passed]} />)}
    </View>
  </View>;
}

function Resting({ j, run, rest }: Live & { rest: Rest }) {
  const fade = useSharedValue(j.quiet ? 1 : 0);
  useEffect(() => {
    fade.value = j.quiet ? 1 : withTiming(1, { duration: motion.response, easing: Easing.bezier(...motion.out) });
  }, [fade, j.quiet]);
  const appeared = useAnimatedStyle(() => ({ opacity: fade.value }));
  const unit = j.data.prefs.unit;
  const reason = waitReason(j);
  return <>
    <Scroll safe testID="harbor-rest">
      <Heading j={j} run={run} />
      <Animated.View style={[s.inset, s.group, appeared]}>
        <View style={s.compactStack}>
          <View style={s.line}>
            <Symbol name="check" tint={color.action} />
            <Copy accessibilityLiveRegion="polite" face="label" style={s.actionText}>
              {rest.move.name} · Set {rest.entry.number} logged
            </Copy>
          </View>
          <Copy style={s.muted}>{entryText(rest.entry, unit)}</Copy>
        </View>
        <View style={s.rest}>
          <Copy face="label">{rest.paused ? 'Rest paused' : 'Rest'}</Copy>
          <Copy face="timer" accessibilityLiveRegion="none" accessibilityLabel={rest.seconds + ' seconds left'}>
            {clockText(rest.seconds)}
          </Copy>
          <View style={s.track}>
            <View style={[s.timeLeft, { width: `${Math.min(1, rest.seconds / rest.total) * 100}%` }]} />
          </View>
        </View>
        <View style={[s.line, s.wrap]}>
          <Button kind="secondary" style={s.choice} icon={rest.paused ? 'play' : 'pause'}
            label={rest.paused ? 'Resume rest' : 'Pause rest'} onPress={rest.toggle} />
          <Button kind="secondary" style={s.choice} label="+15 sec" hint="Add 15 seconds to rest" onPress={rest.extend} />
        </View>
        <Button kind="link" icon="undo" label="Undo set" onPress={rest.undo} reason={reason} />
        <View style={[s.divider, s.stack]}>
          <Copy face="detail" style={[s.muted, s.block]}>Up next · Set {run.number} of {run.move.sets}</Copy>
          <Copy face="work" accessibilityRole="header">{run.move.name}</Copy>
          <Copy>{run.move.kind.startsWith('source-') ? target(run.move, unit)
            : target({ ...run.move, kg: run.draft.kg, reps: run.draft.reps, repMax: undefined }, unit)}</Copy>
        </View>
        <Button kind="link" label="Review & finish" onPress={() => j.go('finish')} reason={reason} />
      </Animated.View>
    </Scroll>
    <Footer><Button label="Skip rest" onPress={rest.skip} reason={reason} /></Footer>
  </>;
}

function Review({ j, run }: Live) {
  const { sets, routine } = run.session;
  const total = routine.moves.reduce((sum, move) => sum + move.sets, 0);
  const partial = sets.length < total;
  return <>
    <Scroll testID="harbor-review" safe>
      <Heading j={j} run={run} />
      <View style={[s.inset, s.group]}>
        <Copy face="greeting" accessibilityRole="header">{partial ? 'Ready to wrap up?' : 'Last set logged.'}</Copy>
        <Copy face="body" style={s.muted}>{sets.length} of {total} sets logged. {sets.length
          ? 'Review your workout before finishing.' : 'Choose a movement to log a set, or return to Today.'}</Copy>
        <View>
          {routine.moves.map(move => <Row key={move.key} label={move.name}
            value={sets.filter(set => set.key === move.key).length + ' of ' + move.sets + ' sets'}
            onPress={() => j.go('sets')} />)}
        </View>
        <Button kind="link" icon="list" label="Review or edit sets" onPress={() => j.go('sets')} />
      </View>
    </Scroll>
    <Footer><Button label={sets.length ? 'Review & finish' : 'Choose a movement'} icon={sets.length ? 'check' : 'list'}
      onPress={() => j.go(sets.length ? 'finish' : 'sets')} reason={waitReason(j)} /></Footer>
  </>;
}

/** The cue shown during the set, with which of the movement's cues is active and a way to choose another. */
function Cue({ j, move, cue }: { j: Journey; move: Move; cue: string }) {
  const options = move.cues.includes(cue) ? move.cues : [cue];
  const index = options.indexOf(cue);
  const chosen = !!j.data.primary[move.id];
  const place = options.length > 1 ? ' · ' + (index + 1) + ' of ' + options.length : '';
  return <Pressable testID="workout-cue" accessibilityRole="button"
    accessibilityLabel={(chosen ? 'Your cue' : 'Cue') + place + '. ' + cue}
    accessibilityHint="Choose which cue shows first." onPress={() => j.go('cues', { guide: move })}
    style={({ pressed }) => [s.cue, !!j.block && s.timedShortcut, pressed && s.press]}>
    <View style={[s.fill, s.compactStack]}>
      <View style={s.line}>
        <Symbol name="pin" tint={color.action} width={size.small} />
        <Copy face="detail" style={s.actionText}>{(chosen ? 'Your cue' : 'Cue') + place}</Copy>
      </View>
      <Copy face="label">{cue}</Copy>
    </View>
    {options.length > 1 && <View style={s.dots}>
      {options.map((option, i) => <View key={option} style={[s.dot, i === index && s.dotOn]} />)}
    </View>}
    <Symbol name="next" tint={color.muted} width={size.small} />
  </Pressable>;
}

function Working({ j, run }: Live) {
  const { move, cue, number, editing, session } = run;
  const demo = useDemo(j.quiet);
  const reason = waitReason(j);
  const unit = j.data.prefs.unit;
  const source = move.kind.startsWith('source-');
  const onGuide = () => j.go('guide', { guide: move });
  const onCues = () => j.go('cues', { guide: move });
  const saveReason = reason ?? (run.canSave ? undefined
    : run.draft.number > 100 ? 'This movement has reached its set limit. Review your sets.'
    : 'Check the set details before saving.');
  return <>
    <Scroll safe key={move.key + '-' + number + (editing?.id ?? '')} testID="harbor-workout">
      <Heading j={j} run={run} right={move.movement ? undefined :
        <Round label="Movement guide" icon="info" onPress={onGuide} />} />
      <View style={s.inset}>
        <Copy testID="workout-movement" accessibilityRole="header" face="work">{move.name}</Copy>
        {cue ? <Cue j={j} move={move} cue={cue} /> : null}
      </View>
      {move.movement
        ? <Stage move={move} compact={!!j.block} demo={demo} onGuide={onGuide} />
        : <View style={[s.inset, s.group, s.block]}>
          <Copy face="small" style={s.muted}>No demonstration available for this movement.</Copy>
          {move.steps.filter(step => step !== cue).map((step, n) => <Copy key={n}>{step}</Copy>)}
          <Row label="Cue preferences" icon="cues" onPress={onCues} />
        </View>}
      <View style={s.inset}>
        <View style={[s.between, s.setHeader, !!j.block && s.timedSetHeader]}>
          <Copy face="large">{editing ? 'Edit set ' + number : 'Set ' + number + ' of ' + move.sets}</Copy>
          <Pressable accessibilityRole="button" accessibilityLabel="View sets" accessibilityHint="Choose a movement or edit a logged set."
            onPress={() => j.go('sets')} style={({ pressed }) => [s.link, pressed && s.press]}>
            <Copy face="detail" style={s.actionText}>Move {run.index + 1} of {session.routine.moves.length}</Copy>
            <Symbol name="next" tint={color.action} width={size.small} />
          </Pressable>
        </View>
        <Copy style={s.muted}>Target · {target(move, unit)}</Copy>
        {source ? <View style={s.block}><SourceFields j={j} /></View> :
          <Fields move={move} unit={unit} load={run.load} reps={run.reps} reason={reason}
            changeLoad={run.changeLoad} changeReps={run.changeReps} />}
        <Constraints move={move} />
        {j.data.prefs.advanced && run.previous &&
          <Copy style={[s.muted, s.after]} face="small">Last time · {entryText(run.previous, unit)}</Copy>}
        {!editing && session.sets.length > 0 && <Button kind="link" label="Review & finish"
          onPress={() => j.go('finish')} reason={reason} />}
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
