import React from 'react';
import { View } from 'react-native';
import type { Journey } from '../model';
import { Quantity } from '../wheel';
import { Choice, Copy } from './ui';
import { s } from './tokens';

const bases = {
  total: 'Total', perImplement: 'Each weight', perSide: 'Each side', assistance: 'Assistance',
} as const;
const kinds = { bodyweight: 'Bodyweight', unloaded: 'No load', timedActivity: 'Timed' } as const;

export function SourceFields({ j }: { j: Journey }) {
  const { run, data } = j;
  if (!run) return null;
  const report = run.draft.reported;
  const value = report?.state === 'knownValue' ? report : null;
  const unit = value?.unit ?? data.prefs.unit;
  const disabled = data.locked || !!run.rest;
  return <View style={s.stack}>
    {run.move.kind === 'source-practice'
      ? <Copy variant="action">Controlled practice · no rep count</Copy>
      : <Quantity kind="reps" value={run.reps} onChange={run.changeReps} variant={j.variant} unit={unit} disabled={disabled} />}
    <Copy variant="label">Load{report ? '' : ' · unspecified'}</Copy>
    <View style={s.wrap}>
      {(!run.editing?.reported) && <Choice label="Leave blank" selected={!report}
        disabled={disabled} onPress={() => run.changeReported(undefined)} />}
      <Choice label="Add weight" selected={!!value} disabled={disabled}
        onPress={() => run.changeReported(value ?? { state: 'knownValue', unit, basis: 'total', value: 0 })} />
      <Choice label="Unknown" selected={report?.state === 'unknown'} disabled={disabled}
        onPress={() => run.changeReported({ state: 'unknown', confirmed: true })} />
      {(Object.keys(kinds) as (keyof typeof kinds)[]).map(reason =>
        <Choice key={reason} label={kinds[reason]} disabled={disabled}
          selected={report?.state === 'notApplicable' && report.reason === reason}
          onPress={() => run.changeReported({ state: 'notApplicable', reason })} />)}
    </View>
    {value && <>
      <Quantity kind="load" label={bases[value.basis]} unit={unit} value={value.value} variant={j.variant}
        onChange={n => run.changeReported({ ...value, value: n })} disabled={disabled} />
      <View style={s.wrap}>
        {(Object.keys(bases) as (keyof typeof bases)[]).map(basis => <Choice key={basis} label={bases[basis]}
          selected={value.basis === basis} disabled={disabled} onPress={() => run.changeReported({ ...value, basis })} />)}
      </View>
    </>}
  </View>;
}
