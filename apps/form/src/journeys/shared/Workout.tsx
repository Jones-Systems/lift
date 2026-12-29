import React, { useState } from 'react';
import { View } from 'react-native';
import { shownLoad, tidyLoad } from '../weight';
import { displayNumber } from '../wheel/model';
import type { Journey } from '../model';
import type { Entry, Move, Unit } from '../port';
import { clockText, elapsed } from '../dates';
import { Action, CircleButton, Copy, Link, Row, Screen, useColors, Well } from './ui';
import { Icon } from './Icon';
import { s } from './tokens';

export function entryText(set: Pick<Entry, 'reps' | 'kg' | 'reported'>, unit: Unit, tidy?: boolean): string {
  const pieces = [set.reps === null ? 'Practice' : set.reps + (set.reps === 1 ? ' rep' : ' reps')];
  const report = set.reported;
  if (report?.state === 'knownValue') {
    const basis = { perImplement: 'each weight', perSide: 'per side', total: 'total', assistance: 'assistance' };
    pieces.push(report.value + ' ' + report.unit + ' ' + basis[report.basis]);
  } else if (report?.state === 'unknown') pieces.push('Load unknown');
  else if (report?.state === 'notApplicable') pieces.push({ bodyweight: 'Bodyweight', unloaded: 'No load', timedActivity: 'Timed' }[report.reason]);
  else if (set.kg !== null) pieces.push(displayNumber(tidy ? tidyLoad(shownLoad(set.kg, unit), unit) : shownLoad(set.kg, unit)) + ' ' + unit);
  return pieces.join(' · ');
}
export function targetText(m: Move, unit: Unit, tidy?: boolean) {
  const count = m.sets + (m.sets === 1 ? ' set' : ' sets');
  const reps = m.reps === null ? ' · controlled practice' : ' × ' + m.reps + (m.repMax && m.repMax !== m.reps ? '–' + m.repMax : '') + ' reps';
  const load = m.kg !== null && m.kind === 'weighted' ? ' · ' + displayNumber(tidy ? tidyLoad(shownLoad(m.kg, unit), unit) : shownLoad(m.kg, unit)) + ' ' + unit : '';
  return count + reps + load;
}

export function Sets({ j }: { j: Journey }) {
  const p = useColors();
  const [removing, setRemoving] = useState<string>();
  const { run, data } = j;
  if (!run) return null;
  const { routine, sets } = run.session;
  const target = routine.moves.reduce((n, m) => n + m.sets, 0);
  const close = () => j.back();
  return <Screen title="Your sets" kicker={routine.name} onBack={close}
    footer={<Action label={sets.length ? 'Review & finish' : 'Return to workout'} disabled={data.locked}
      onPress={sets.length ? () => j.go('finish') : close} />}>
    <View style={s.close}>
      <Copy variant="heading">{sets.length} of {target} sets logged</Copy>
      <Copy muted>Choose a movement to work on, or tap a logged set to correct it.</Copy>
    </View>
    {routine.moves.map((move, i) => {
      const rows = sets.filter(e => e.key === move.key).sort((a, b) => a.number - b.number);
      const ready = rows.length < move.sets;
      return <View key={move.key}>
        <Row label={move.name} detail={targetText(move, data.prefs.unit, j.variant === 'harbor')}
          start={<View style={[s.icon, { backgroundColor: ready ? i === run.index ? p.pale : p.light : p.tint }]}>
            {ready ? <Copy variant="label">{i + 1}</Copy> : <Icon name="check" color={p.action} />}
          </View>}
          onPress={ready ? () => { run.choose(i); close(); } : undefined} disabled={data.locked} />
        {rows.map((e, n) => <View key={e.id}>
          <View style={s.row}>
            <View style={s.fill}><Row label={'Set ' + (n + 1)} detail={entryText(e, data.prefs.unit, j.variant === 'harbor')}
              onPress={() => { run.edit(e); close(); }} disabled={data.locked}
              trailing={<Icon name="edit" color={p.action} size={18} />} /></View>
            <CircleButton icon="remove" label={'Remove ' + move.name + ' set ' + (n + 1)} disabled={data.locked}
              onPress={() => setRemoving(removing === e.id ? undefined : e.id)} />
          </View>
          {removing === e.id && <Well>
            <Copy variant="label">Remove this set from the workout?</Copy>
            <View style={s.pair}><Link label="Keep set" onPress={() => setRemoving(undefined)} />
              <Action destructive slim label="Remove" disabled={data.locked}
                onPress={() => { setRemoving(undefined); run.remove(e); }} /></View>
          </Well>}
        </View>)}
      </View>;
    })}
    {run.needsSet && !run.editing && <Link label={'Skip ' + run.move.name} disabled={data.locked} onPress={() => { run.skipMove(); close(); }} />}
    <Link icon="leave" label="Leave and resume later" onPress={j.leave} disabled={data.locked} />
  </Screen>;
}

export function Finish({ j }: { j: Journey }) {
  const [discard, ask] = useState(false);
  const { run, data } = j;
  const p = useColors();
  if (!run) return null;
  const { sets, routine } = run.session;
  const total = routine.moves.reduce((n, move) => n + move.sets, 0);
  const short = sets.length < total;
  const logged = routine.moves.map(m => ({ move: m, count: sets.filter(s => s.key === m.key).length }));
  return <Screen title={!sets.length ? 'Take a break?' : short ? 'Finish here?' : 'Ready to finish?'}
    kicker={routine.name} onBack={j.back}
    footer={<>
      {sets.length > 0 && <Action icon="check" label={data.busy ? 'Saving…' : 'Finish workout'} disabled={data.locked} onPress={data.finish} />}
      <Action tint={!!sets.length} label="Leave and resume later" disabled={data.locked} onPress={j.leave} />
    </>}>
    <Copy>{!sets.length ? 'Your workout can wait right here. Log a set before marking it complete.'
      : short ? 'Every set you logged counts. Finishing saves just those sets and closes this workout.'
        : 'You’ve logged every planned set. Take a last look before saving your workout.'}</Copy>
    <Well tint>
      <View style={s.pair}>
        <View><Copy variant="digit">{sets.length} / {total}</Copy><Copy variant="note">Sets logged</Copy></View>
        <View><Copy variant="digit">{clockText(elapsed(run.session))}</Copy><Copy variant="note">Elapsed</Copy></View>
      </View>
    </Well>
    <View>
      {logged.map(({ move, count }) => <Row key={move.key} label={move.name} detail={count ? count + ' of ' + move.sets + ' sets' : 'No sets logged'}
        trailing={count === move.sets ? <Icon name="check" color={p.action} /> : count ? <Copy variant="note" muted>Partial</Copy> : undefined} />)}
    </View>
    {!sets.length && data.sample?.discardEmpty && (discard ? <Well>
      <Copy variant="label">Discard this empty workout?</Copy>
      <Copy>Your plan and past workouts will stay as they are.</Copy>
      <Action destructive label="Discard workout" disabled={data.locked} onPress={data.sample.discardEmpty} />
      <Link label="Keep workout" onPress={() => ask(false)} />
    </Well> : <Link label="Discard empty workout" destructive disabled={data.locked} onPress={() => ask(true)} />)}
    {!sets.length && data.account && <Copy muted>To start a different plan, leave this workout and open Plan. You can return to this one later.</Copy>}
    <Link label="Review or edit sets" icon="list" disabled={data.locked} onPress={() => j.go('sets')} />
  </Screen>;
}
