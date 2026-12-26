import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { Journey } from '../model';
import type { Session } from '../port';
import { count, weightText, workout } from '../progress/records';
import { targetText } from '../shared/Workout';
import { Icon } from './Icon';
import { Arrive, Squeeze, useCount } from './motion';
import { Picture } from './Rest';
import { planText, targetsFor, useExtras } from './store';
import { color, s } from './tokens';
import { setLine, setsOf, shortLine, WorkoutClock } from './Track';
import { Action, CircleButton, Page, T, useLayout } from './ui';
import { w } from './workout.tokens';

const totalOf = (session: Session) => session.routine.moves.reduce((n, move) => n + move.sets, 0);

function Top({ j, title }: { j: Journey; title: string }) {
  return <View style={s.header}>
    <CircleButton icon="back" label="Back" onPress={j.back} />
    <T kind="label" style={[s.muted, s.shrink]}>{title}</T>
    <View style={w.headerSpace} />
  </View>;
}

/** Sets, time and weight in one breath, with the slanted marks between them. */
export function Tally({ j, session, light }: { j: Journey; session: Session; light?: boolean }) {
  const { unit } = j.data.prefs;
  const { large } = useLayout();
  const { lifted } = workout(session, unit, j.data.schedule?.value?.zone);
  const sets = useCount(session.sets.length), weight = useCount(lifted);
  const soft = light ? undefined : s.muted;
  // The marks only sit between things on one line.
  const slash = !large && <View style={[w.tallySlash, light && w.tallySlashDark]} />;
  return <View style={[w.tally, large && s.wrap]}>
    <View style={w.tallyItem} accessible accessibilityLabel={`${session.sets.length} of ${count(totalOf(session), 'set')} logged`}>
      <T kind="value" style={s.tabular}>{Math.round(sets)}<T kind="label" style={soft}> of {totalOf(session)}</T></T>
      <T kind="small" style={soft}>Sets logged</T>
    </View>
    {slash}
    <View style={w.tallyItem}><WorkoutClock session={session} kind="value" /><T kind="small" style={soft}>So far</T></View>
    {lifted > 0 && <>
      {slash}
      <View style={w.tallyItem} accessible accessibilityLabel={`${weightText(lifted)} ${unit} lifted`}>
        <T kind="value" style={s.tabular} numberOfLines={1}>{weightText(Math.round(weight))}</T>
        <T kind="small" style={soft}>{unit} lifted</T>
      </View>
    </>}
  </View>;
}

/** Look over the workout, then finish it, leave it for later or go back to it. */
export function FinishReview({ j }: { j: Journey }) {
  const [discard, ask] = useState(false);
  const { run, data } = j;
  if (!run) return null;
  const { sets, routine } = run.session;
  const short = sets.length < totalOf(run.session);
  const reason = data.locked && !data.busy ? 'Resolve the pending change before continuing.' : undefined;
  const wait = data.locked ? reason ?? 'Waiting for confirmation.' : undefined;
  return <Page id="tempo-finish" footer={<View style={s.gap8}>
    {sets.length > 0 && <Action icon="check" testID="primary" label={data.busy ? 'Saving…' : 'Finish workout'} reason={reason}
      onPress={() => { if (!data.locked) data.finish(); }} />}
    <Action kind={sets.length ? 'link' : 'primary'} label="Leave and resume later" reason={wait} onPress={j.leave} />
  </View>}>
    <Top j={j} title={routine.name} />
    <T kind="page" testID="heading" accessibilityRole="header" style={s.top8}>
      {!sets.length ? 'Take a break?' : short ? 'Finish here?' : 'Ready to finish?'}</T>
    <T style={[s.muted, s.top8]}>{!sets.length ? 'Your workout can wait right here. Log a set before marking it complete.'
      : short ? 'Every set you did counts. We’ll save those and call it a good day.' : 'You did every set. Take a last look, then celebrate.'}</T>
    <Tally j={j} session={run.session} />
    <View style={w.review}>
      {routine.moves.map((move, i) => {
        const done = setsOf(run.session, move).length;
        return <Arrive key={move.key} index={i} style={w.reviewRow}>
          <Picture move={move} />
          <View style={s.fill} accessible accessibilityLabel={`${move.name}, ${done ? done + ' of ' + count(move.sets, 'set') : 'no sets logged'}`}>
            <T kind="label">{move.name}</T>
            <View style={w.marks}>
              {Array.from({ length: move.sets }, (_, n) => <View key={n} style={[w.mark, n < done && w.markDone]}>
                {n < done && <View style={w.upright}><Icon name="check" size={14} /></View>}
              </View>)}
              <T kind="small" style={s.muted}>{done >= move.sets ? 'All done' : done ? `${done} of ${move.sets} sets` : 'Saved for next time'}</T>
            </View>
          </View>
        </Arrive>;
      })}
    </View>
    {!sets.length && data.sample?.discardEmpty && (discard ? <View style={w.ask}>
      <T kind="label">Discard this empty workout?</T>
      <T>Your plan and past workouts will stay as they are.</T>
      <Action kind="secondary" label="Discard workout" reason={wait} onPress={data.sample.discardEmpty} />
      <Action kind="link" label="Keep workout" onPress={() => ask(false)} />
    </View> : <Action kind="link" label="Discard empty workout" reason={wait} onPress={() => ask(true)} />)}
    {!sets.length && data.account && <T style={[s.muted, s.top12]}>To start a different plan, leave this workout and open Plan. You can return to this one later.</T>}
    <Action kind="chip" icon="edit" label="Review or edit sets" style={w.centre} reason={wait} onPress={() => j.go('sets')} />
  </Page>;
}

/** Every set in the workout: jump to an exercise, correct a logged set or take one out. */
export function SetsPage({ j }: { j: Journey }) {
  const [removing, setRemoving] = useState<string>();
  const extras = useExtras();
  const { run, data } = j;
  if (!run) return null;
  const { routine, sets } = run.session;
  const { unit } = data.prefs;
  const close = () => j.back();
  const act = (then: () => void) => { if (!data.locked) then(); };
  return <Page id="tempo-sets" footer={<Action testID="primary" label={sets.length ? 'Review & finish' : 'Return to workout'}
    reason={data.locked ? 'Waiting for confirmation.' : undefined} onPress={sets.length ? () => j.go('finish') : close} />}>
    <Top j={j} title={routine.name} />
    <T kind="page" testID="heading" accessibilityRole="header" style={s.top8}>Your sets</T>
    <T style={[s.muted, s.top8]}>{sets.length} of {totalOf(run.session)} sets logged. Tap an exercise to work on it, or a set to change it.</T>
    <View style={w.review}>
      {routine.moves.map((move, i) => {
        const rows = setsOf(run.session, move), ready = rows.length < move.sets;
        const asked = rows.find(row => row.id === removing);
        const plan = move.kind.startsWith('source-') ? targetText(move, unit) : planText(move, targetsFor(move, extras), unit);
        const head = <>
          <Picture move={move} />
          <View style={s.fill}><T kind="label">{move.name}</T><T kind="detail" style={s.muted}>{plan}</T></View>
          {ready ? <View style={w.goMark}><T kind="small" style={s.accent}>{i === run.index ? 'Now' : 'Go'}</T><Icon name="next" size={16} tint={color.action} /></View>
            : <View style={[w.mark, w.markDone, w.markBig]}><View style={w.upright}><Icon name="check" size={18} /></View></View>}
        </>;
        return <Arrive key={move.key} index={i} style={s.gap8}>
          {ready ? <Squeeze accessibilityRole="button" accessibilityLabel={`${move.name}, ${rows.length} of ${count(move.sets, 'set')} done`}
            accessibilityState={{ disabled: data.locked }} aria-disabled={data.locked} onPress={() => act(() => { run.choose(i); close(); })} style={w.reviewRow}>{head}</Squeeze>
            : <View style={w.reviewRow}>{head}</View>}
          {rows.length > 0 && <View style={w.loggedSets}>
            {rows.map((entry, n) => <View key={entry.id} style={w.loggedSet}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Set ${n + 1}, ${setLine(entry, move, unit)}`} accessibilityHint="Change this set."
                accessibilityState={{ disabled: data.locked }} aria-disabled={data.locked} onPress={() => act(() => { run.edit(entry); close(); })}
                style={({ pressed }) => [w.loggedText, pressed && s.pressed]}>
                <T kind="small">Set {n + 1}</T><T kind="label" style={s.tabular}>{shortLine(entry, move, unit)}</T>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={'Remove ' + move.name + ' set ' + (n + 1)} accessibilityState={{ disabled: data.locked }} aria-disabled={data.locked}
                onPress={() => act(() => setRemoving(removing === entry.id ? undefined : entry.id))}
                style={({ pressed }) => [s.button, pressed && s.pressed]}><Icon name="trash" size={18} /></Pressable>
            </View>)}
          </View>}
          {asked && <Arrive from="below" style={w.ask}>
            <T kind="label">Remove this set from the workout?</T>
            <View style={s.pair}>
              <Action kind="chip" label="Keep set" onPress={() => setRemoving(undefined)} />
              <Action kind="chip" icon="trash" label="Remove" onPress={() => act(() => { setRemoving(undefined); run.remove(asked); })} />
            </View>
          </Arrive>}
        </Arrive>;
      })}
    </View>
    {run.needsSet && !run.editing && <Action kind="link" label={'Skip ' + run.move.name} onPress={() => act(() => { run.skipMove(); close(); })} />}
    <Action kind="link" label="Leave and resume later" onPress={() => act(j.leave)} />
  </Page>;
}
