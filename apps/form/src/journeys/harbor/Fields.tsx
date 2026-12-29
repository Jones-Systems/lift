import React from 'react';
import { View } from 'react-native';
import { setFieldLabels, shownLoad, tidyLoad, tidyStep } from '../weight';
import type { Move, Unit } from '../port';
import { Quantity } from '../wheel';
import { displayNumber } from '../wheel/model';
import { Copy, useHarbor } from './controls';
import { useTone } from './tone';
import { s, size } from './tokens';

export function target(move: Move, unit: Unit) {
  if (move.reps === null) return 'Controlled practice';
  const range = move.repMax && move.repMax !== move.reps ? '–' + move.repMax : '';
  const reps = move.reps + range + (move.reps === 1 && !range ? ' rep' : ' reps');
  const side = /reps per side/i.test(move.loadLabel) ? ' per side' : '';
  if (move.kind !== 'weighted' || move.kg === null) return reps + side;
  const load = displayNumber(tidyLoad(shownLoad(move.kg, unit), unit)) + ' ' + unit;
  return side ? move.reps + range + side + ' · ' + load : reps + ' with ' + load;
}

export function Constraints({ move }: { move: Move }) {
  if (!move.constraints.length) return null;
  return <View style={s.hint}>
    {move.constraints.map((value, index) => <Copy key={index} face="small" quiet>{value}</Copy>)}
  </View>;
}

type Values = {
  move: Move; load: number; reps: number; unit: Unit; reason?: string;
  changeLoad(value: number): void; changeReps(value: number): void;
};
export function Fields({ move, load, reps, unit, reason, changeLoad, changeReps }: Values) {
  const { large, contentWidth, fontScale } = useHarbor();
  const tone = useTone();
  const weight = move.kind === 'weighted';
  const { weightLabel, repLabel } = setFieldLabels(move.loadLabel);
  const stack = large || contentWidth < size.fieldWidth || fontScale > size.scaleUp;
  const alongside = large && contentWidth >= size.fieldWidth && fontScale < size.largeScale;

  function field(kind: 'load' | 'reps', label: string, value: number, onChange: (v: number) => void) {
    return <View style={[s.compactStack, !stack && (kind === 'load' ? s.weight : s.reps), alongside && s.sideBySide]}>
      <Copy face={alongside ? 'axLabel' : 'detail'} quiet style={!stack && s.center} numberOfLines={stack ? undefined : 1}>{label}</Copy>
      <View style={[s.quantity, { backgroundColor: tone.surface }, alongside && s.axQuantity]}>
        <Quantity variant="harbor" kind={kind} label={label} value={value} unit={unit} onChange={onChange}
          disabled={!!reason} disabledReason={reason} accent={tone.ink} ink={tone.ink} surface="transparent" />
      </View>
    </View>;
  }
  return <View style={[s.editors, stack && s.editorsStack]}>
    {weight && field('load', weightLabel, tidyLoad(load, unit), next => changeLoad(tidyStep(tidyLoad(load, unit), next, unit)))}
    {field('reps', repLabel, reps, changeReps)}
  </View>;
}
