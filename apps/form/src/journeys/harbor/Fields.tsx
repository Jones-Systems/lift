import React from 'react';
import { View } from 'react-native';
import { shownLoad } from '../weight';
import type { Move, Unit } from '../port';
import { Quantity } from '../wheel';
import { displayNumber } from '../wheel/model';
import { Copy, useHarbor } from './controls';
import { color, s, size } from './tokens';

export function target(move: Move, unit: Unit) {
  if (move.reps === null) return 'Controlled practice';
  const range = move.repMax && move.repMax !== move.reps ? '–' + move.repMax : '';
  const reps = move.reps + range + (move.reps === 1 && !range ? ' rep' : ' reps');
  const side = /reps per side/i.test(move.loadLabel) ? ' per side' : '';
  if (move.kind !== 'weighted' || move.kg === null) return reps + side;
  return reps + side + ' with ' + displayNumber(shownLoad(move.kg, unit)) + ' ' + unit;
}

export function Constraints({ move }: { move: Move }) {
  if (!move.constraints.length) return null;
  return <View style={s.hint}>
    {move.constraints.map((value, index) => <Copy key={index} face="small" style={s.muted}>{value}</Copy>)}
  </View>;
}

type Values = {
  move: Move; load: number; reps: number; unit: Unit; reason?: string;
  changeLoad(value: number): void; changeReps(value: number): void;
};
export function Fields({ move, load, reps, unit, reason, changeLoad, changeReps }: Values) {
  const { large, contentWidth, fontScale } = useHarbor();
  const weight = move.kind === 'weighted';
  const perSide = /reps per side/i.test(move.loadLabel);
  const basis = move.loadLabel.replace(/\s*·\s*reps per side$/i, '') || 'Weight';
  const stack = large || contentWidth < size.fieldWidth || fontScale > size.scaleUp ||
    (weight && displayNumber(load).length > 3);
  const alongside = large && contentWidth >= size.fieldWidth && fontScale < size.largeScale;

  function field(kind: 'load' | 'reps', label: string, value: number, onChange: (v: number) => void) {
    return <View style={[s.stack, !stack && (kind === 'load' ? s.weight : s.reps), alongside && s.sideBySide]}>
      <Copy face="detail" style={[s.muted, !stack && s.center]}>{label}</Copy>
      <View style={[s.quantity, alongside && s.axQuantity]}>
        <Quantity variant="harbor" kind={kind} label={label} value={value} unit={unit} onChange={onChange}
          disabled={!!reason} disabledReason={reason} accent={color.ink} ink={color.ink} surface={color.mist} />
      </View>
    </View>;
  }
  return <View style={[s.editors, stack && s.editorsStack]}>
    {weight && field('load', basis, load, changeLoad)}
    {field('reps', perSide ? 'Reps per side' : 'Reps', reps, changeReps)}
  </View>;
}
