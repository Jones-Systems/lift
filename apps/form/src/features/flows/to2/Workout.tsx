// The workout, kept short here: enough to log each set, stop half way and come back, so the week can show what was done.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { moveInfo } from '../../../variants/d/moves';
import { Credit } from './Credit';
import { allLogged, itemOf, setsIn } from './model';
import { Button, T, useFlow } from './parts';
import { Person } from './Person';
import { workoutOf } from './plan';
import { C, S, s } from './tokens';

export function Workout() {
  const { state, act, insets, reduceMotion } = useFlow(), session = state.session!, workout = workoutOf(itemOf(state, session.id));
  const line = workout.moves[session.line], logged = setsIn(session, session.line), whole = allLogged(state), full = logged.length >= line.sets;
  // Asking to see one movement again says nothing about the next one.
  const [asked, setAsked] = useState({ line: 0, times: 0 }), times = asked.line === session.line ? asked.times : 0;
  const [live, setLive] = useState(true), last = workout.moves.length - 1;
  const value = (kg: number | null) => (kg === null ? 'Bodyweight' : `${kg} kg`);
  return (
    <View testID="to2-workout" style={[s.workout, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={s.bar}>
        <Pressable testID="to2-pause" accessibilityRole="button" accessibilityHint="Goes back to your week and keeps your place" onPress={() => act({ type: 'pause' })} style={s.barButton}><T role="strong" color={C.onDark}>Back to week</T></Pressable>
        <Pressable testID="to2-end" accessibilityRole="button" onPress={() => act({ type: 'ask-end' })} style={s.barButton}><T role="strong" color={C.onDark}>End</T></Pressable>
      </View>
      <View style={s.workHead}>
        <View style={s.fill}>
          <T testID="to2-title" role="title" accessibilityRole="header" color={C.onDark}>{line.name}</T>
          <T color={C.softOnDark}>{`${workout.name}, ${session.line + 1} of ${workout.moves.length}`}</T>
        </View>
        <Turn label="Previous movement" icon="chevron-left" off={session.line === 0} onPress={() => act({ type: 'go-to-line', line: session.line - 1 })} />
        <Turn label="Next movement" icon="chevron-right" off={session.line === last} onPress={() => act({ type: 'go-to-line', line: session.line + 1 })} />
      </View>
      <View style={s.figure}>
        {live ? <Person move={line.move} next={workout.moves[session.line + 1]?.move} tone="deep" turnsAsked={times} reduceMotion={reduceMotion} onLive={setLive} label={`A person doing a ${line.name.toLowerCase()}`} /> : null}
      </View>
      {live ? <Credit color={C.softOnDark} style={s.credit} /> : null}
      <View style={s.work}>
        <View style={s.underPerson}>
          <T role="lead" color={C.onDark} style={s.fill}>{moveInfo(line.move).cue}</T>
          {live ? <Pressable testID="to2-again" accessibilityRole="button" onPress={() => setAsked({ line: session.line, times: times + 1 })} style={s.barButton}><T role="strong" color={C.softOnDark}>Show again</T></Pressable> : null}
        </View>
        <View style={s.sets}>
          {Array.from({ length: line.sets }, (_, i) => {
            const set = logged[i], now = !set && i === logged.length;
            return (
              <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${set ? `logged, ${set.reps} reps, ${value(set.kg).toLowerCase()}` : now ? 'now' : 'to come'}`} style={[s.set, set && s.setDone, now && s.setNow]}>
                <T role="small" color={set || now ? C.onDark : C.softOnDark} numberOfLines={1}>{set ? `${set.reps} reps` : `Set ${i + 1}`}</T>
              </View>
            );
          })}
          {session.logged.length ? <Pressable testID="to2-undo-set" accessibilityRole="button" accessibilityLabel="Undo the last set" onPress={() => act({ type: 'undo-set' })} style={s.barButton}><T role="strong" color={C.softOnDark}>Undo</T></Pressable> : null}
        </View>
        <View style={s.steppers}>
          <Stepper id="reps" value={String(session.reps)} unit={line.per ? `reps ${line.per}` : 'reps'} onStep={(by) => act({ type: 'step', field: 'reps', by })} />
          {session.kg === null ? <View style={s.stepper}><T role="lead" color={C.onDark} style={[s.fill, s.center]}>Bodyweight</T></View>
            : <Stepper id="kg" value={String(session.kg)} unit="kg" onStep={(by) => act({ type: 'step', field: 'kg', by })} />}
        </View>
        {whole ? <Button testID="to2-finish" tone="bright" label="Finish workout" onPress={() => act({ type: 'finish' })} />
          : full ? <Button testID="to2-next" tone="bright" label="Next movement" onPress={() => act({ type: 'go-to-line', line: workout.moves.findIndex((m, i) => setsIn(session, i).length < m.sets) })} />
            : <Button testID="to2-log" tone="bright" label={`Log set ${logged.length + 1} of ${line.sets}`} onPress={() => act({ type: 'log-set' })} />}
      </View>
      {session.ending ? <EndAsk n={session.logged.length} all={workout.moves.reduce((sum, m) => sum + m.sets, 0)} /> : null}
    </View>
  );
}

function EndAsk({ n, all }: { n: number; all: number }) {
  const { act, insets } = useFlow();
  return (
    <View style={s.scrim} accessibilityViewIsModal>
      <Pressable accessibilityLabel="Keep going" style={s.fill} onPress={() => act({ type: 'keep-going' })} />
      <View style={[s.ask, { paddingBottom: insets.bottom }]}>
        <T role="lead">End the workout here?</T>
        <T color={C.soft} style={s.askWords}>{n ? `You have logged ${n} of ${all} sets. What you did counts.` : 'Nothing is logged yet, so it goes back to your week as planned.'}</T>
        <Button testID="to2-keep-going" tone="main" label="Keep going" onPress={() => act({ type: 'keep-going' })} />
        <Button testID="to2-save-end" label={n ? 'End and save' : 'End'} onPress={() => act({ type: n ? 'finish' : 'discard' })} />
        {n ? <Button testID="to2-discard" tone="plain" label="End without saving" onPress={() => act({ type: 'discard' })} /> : null}
      </View>
    </View>
  );
}

function Turn({ label, icon, off, onPress }: { label: string; icon: 'chevron-left' | 'chevron-right'; off: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={onPress} style={({ pressed }) => [s.round, pressed && s.held, off && s.dim]}><Icon name={icon} color={C.onDark} /></Pressable>;
}

function Stepper({ id, value, unit, onStep }: { id: string; value: string; unit: string; onStep: (by: 1 | -1) => void }) {
  return (
    <View style={s.stepper}>
      <Pressable testID={`to2-${id}-less`} accessibilityRole="button" accessibilityLabel={`Less, ${value} ${unit}`} onPress={() => onStep(-1)} style={({ pressed }) => [s.stepButton, pressed && s.held]}><Icon name="minus" size={S.icon} color={C.onDark} /></Pressable>
      <View style={s.stepValue}><T testID={`to2-${id}`} role="big" color={C.onDark}>{value}</T><T role="small" color={C.softOnDark} style={s.center}>{unit}</T></View>
      <Pressable testID={`to2-${id}-more`} accessibilityRole="button" accessibilityLabel={`More, ${value} ${unit}`} onPress={() => onStep(1)} style={({ pressed }) => [s.stepButton, pressed && s.held]}><Icon name="plus" size={S.icon} color={C.onDark} /></Pressable>
    </View>
  );
}
