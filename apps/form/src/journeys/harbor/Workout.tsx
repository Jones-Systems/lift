import React, { useRef, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { clockText } from '../dates';
import type { Journey, Rest, Training } from '../model';
import type { Move } from '../port';
import { Ask } from '../shared/Ask';
import { BlockReminder } from '../shared/BlockReminder';
import { useDemo } from '../shared/demo';
import { SourceFields } from '../shared/SourceFields';
import { entryText } from '../shared/Workout';
import { Brand, Button, Copy, Footer, Round, Row, Scroll, Symbol, Top, useHarbor, waitReason } from './controls';
import { Course } from './Course';
import { Crossing } from './Crossing';
import { Constraints, Fields, target } from './Fields';
import { Sails, type Sail } from './Sails';
import { Stage, stageShore, useStage } from './Scenery';
import { color, s, size } from './tokens';
import { Scene } from './Vista';

type Place = { current: number | null };
type Live = { j: Journey; run: Training; place: Place };

const planned = (run: Training) => run.session.routine.moves.reduce((sum, move) => sum + move.sets, 0);
/** The morning brightens as sets are logged. Finishing brings the full day. */
const daylight = (run: Training) => Math.min(1, run.session.sets.length / Math.max(1, planned(run))) * 0.6;

/** One boat for each set of a movement: the ones you have done, then the ones still to come. */
export function fleet(run: Training, move: Move, fresh?: string): Sail[] {
  const done = run.session.sets.filter(set => set.key === move.key).sort((a, b) => a.number - b.number);
  return [...done.map((set): Sail => ({ id: set.id, reps: set.reps, state: set.id === fresh ? 'fresh' : 'done' })),
    ...Array.from({ length: Math.max(0, move.sets - done.length) }, (_, i): Sail => ({ id: 'next' + i, reps: move.reps, state: 'next' }))];
}

function Heading({ j, run, place, right }: Live & { right?: ReactNode }) {
  const { routine } = run.session;
  return <View style={s.inset}>
    <View style={s.topBar}>
      <Round icon="down" label="Leave and resume later" onPress={j.leave} reason={waitReason(j)} />
      <View style={[s.fill, s.centered]}>
        <Brand><Copy face="label" style={s.center}>{routine.name}</Copy></Brand>
      </View>
      {right ?? <Round icon="list" label="View sets" onPress={() => j.go('sets')} />}
    </View>
    <BlockReminder j={j} />
    <Course session={run.session} index={run.index} place={place} onPress={() => j.go('sets')} />
  </View>;
}

function Resting({ j, run, rest, place }: Live & { rest: Rest }) {
  const { short, large } = useHarbor();
  const unit = j.data.prefs.unit;
  const reason = waitReason(j);
  const left = rest.seconds + (rest.seconds === 1 ? ' second left' : ' seconds left');
  return <>
    <Scroll testID="harbor-rest">
      <Crossing rest={rest} light={daylight(run)} logged={run.session.sets.length}>
        <Top />
        <Heading j={j} run={run} place={place} />
        <View style={[s.clock, (short || large) && s.clockShort]}>
          <View style={s.line}>
            <Copy face="label">{rest.paused ? 'Rest paused' : 'Rest'}</Copy>
            <Ask about="rest" />
          </View>
          <Copy face="timer" accessibilityLiveRegion="none" accessibilityLabel={left}>{clockText(rest.seconds)}</Copy>
        </View>
      </Crossing>
      <View style={[s.inset, s.stack]}>
        <View style={s.between}>
          <View style={s.shrink}>
            <Copy accessibilityLiveRegion="polite" face="label" style={s.actionText}>
              {rest.move.name} · Set {rest.entry.number} logged
            </Copy>
            <Copy face="small" style={s.muted}>{entryText(rest.entry, unit)}</Copy>
          </View>
          <Button kind="link" icon="undo" label="Undo set" onPress={rest.undo} reason={reason} />
        </View>
        <View style={[s.line, s.wrap]}>
          <Button kind="secondary" style={s.choice} icon={rest.paused ? 'play' : 'pause'}
            label={rest.paused ? 'Resume rest' : 'Pause rest'} onPress={rest.toggle} />
          <Button kind="secondary" style={s.choice} label="+15 sec" hint="Add 15 seconds to rest" onPress={rest.extend} />
        </View>
        <View style={s.between}>
          <View style={s.shrink}>
            <Copy face="small" style={s.muted}>Up next · Set {run.number} of {run.move.sets}</Copy>
            <Copy face="label" accessibilityRole="header">{run.move.name}</Copy>
            <Copy face="small">{run.move.kind.startsWith('source-') ? target(run.move, unit)
              : target({ ...run.move, kg: run.draft.kg, reps: run.draft.reps, repMax: undefined }, unit)}</Copy>
          </View>
          <Button kind="link" label="Review & finish" onPress={() => j.go('finish')} reason={reason} />
        </View>
      </View>
    </Scroll>
    <Footer><Button label="Skip rest" onPress={rest.skip} reason={reason} /></Footer>
  </>;
}

function Review({ j, run, place }: Live) {
  const { sets, routine } = run.session;
  const total = planned(run);
  const partial = sets.length < total;
  const guess = 300;
  return <>
    <Scroll testID="harbor-review">
      <Scene guess={guess} shore={70} light={daylight(run)} alive>
        <Top />
        <Heading j={j} run={run} place={place} />
        <View style={[s.inset, s.stack, s.reviewSky]}>
          <Copy face="greeting" accessibilityRole="header">{partial ? 'Ready to wrap up?' : 'Last set logged.'}</Copy>
          <Copy face="body">{sets.length} of {total} sets logged. {sets.length
            ? 'Review your workout before finishing.' : 'Choose a movement to log a set, or return to Today.'}</Copy>
        </View>
      </Scene>
      <View style={[s.inset, s.stack]}>
        {routine.moves.map(move => <Pressable key={move.key} accessibilityRole="button" accessibilityLabel={move.name}
          accessibilityValue={{ text: sets.filter(set => set.key === move.key).length + ' of ' + move.sets + ' sets' }}
          onPress={() => j.go('sets')} style={({ pressed }) => [s.fleetRow, pressed && s.press]}>
          <Copy face="label" style={s.fill}>{move.name}</Copy>
          <Sails small sails={fleet(run, move)} />
        </Pressable>)}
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

function Working({ j, run, place }: Live) {
  const { move, cue, number, editing, session } = run;
  const demo = useDemo(j.quiet);
  const stage = useStage(!!j.block);
  const reason = waitReason(j);
  const unit = j.data.prefs.unit;
  const source = move.kind.startsWith('source-');
  const onGuide = () => j.go('guide', { guide: move });
  const onCues = () => j.go('cues', { guide: move });
  const saveReason = reason ?? (run.canSave ? undefined
    : run.draft.number > 100 ? 'This movement has reached its set limit. Review your sets.'
    : 'Check the set details before saving.');
  const boats = fleet(run, move, editing?.id);
  const top = <>
    <Top />
    <Heading j={j} run={run} place={place} right={move.movement ? undefined :
      <Round label="Movement guide" icon="info" onPress={onGuide} />} />
    <View style={s.inset}>
      <Copy testID="workout-movement" accessibilityRole="header" face="work">{move.name}</Copy>
      {cue ? <Cue j={j} move={move} cue={cue} /> : null}
    </View>
  </>;
  return <>
    <Scroll key={move.key + '-' + number + (editing?.id ?? '')} testID="harbor-workout">
      {move.movement
        ? <Scene guess={stage + 270} shore={stageShore(stage)} zoom={1.12} look={0.3} light={daylight(run)} alive={!demo.held} moored={false} haze={0.06}>
          {top}
          <Stage move={move} compact={!!j.block} demo={demo} onGuide={onGuide} />
        </Scene>
        : <>
          {top}
          <View style={[s.inset, s.group, s.block]}>
            <Copy face="small" style={s.muted}>No demonstration available for this movement.</Copy>
            {move.steps.filter(step => step !== cue).map((step, n) => <Copy key={n}>{step}</Copy>)}
            <Row label="Cue preferences" icon="cues" onPress={onCues} />
          </View>
        </>}
      <View style={s.inset}>
        <View style={[s.between, s.setHeader]}>
          <View style={s.shrink}>
            <Copy face="large">{editing ? 'Edit set ' + number : 'Set ' + number + ' of ' + move.sets}</Copy>
            <View style={s.line}>
              <Copy face="small" style={s.muted}>Target · {target(move, unit)}</Copy>
              <Ask about="target" />
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="View sets" accessibilityHint="Choose a movement or edit a logged set."
            onPress={() => j.go('sets')} style={({ pressed }) => [s.link, pressed && s.press]}>
            {boats.length > 5
              ? <Copy face="detail" style={s.actionText}>Move {run.index + 1} of {session.routine.moves.length}</Copy>
              : <Sails small sails={boats} />}
            <Symbol name="next" tint={color.action} width={size.small} />
          </Pressable>
        </View>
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
  // The boat on the course keeps its place while the screen changes between a set and its rest.
  const place = useRef<number | null>(null);
  if (!run) return <Scroll safe>
    <View style={[s.inset, s.group]}>
      <Brand />
      <Copy face="title" accessibilityRole="header">{j.data.busy || j.data.active && !j.data.problem?.retry ? 'Opening your workout…' : 'Check your exercise details'}</Copy>
      <Button label="Back to Today" onPress={j.data.active ? j.leave : j.home} reason={waitReason(j)} />
    </View>
  </Scroll>;
  if (run.rest) return <Resting key={run.rest.entry.id} j={j} run={run} rest={run.rest} place={place} />;
  if (!run.needsSet && !run.editing) return <Review j={j} run={run} place={place} />;
  return <Working j={j} run={run} place={place} />;
}
