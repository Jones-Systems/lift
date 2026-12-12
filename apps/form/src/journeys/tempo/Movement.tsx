import React, { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Athlete } from '../athlete/Athlete';
import type { Journey } from '../model';
import type { Move, Unit } from '../port';
import { setFieldLabels } from '../weight';
import { Quantity } from '../wheel';
import { displayNumber } from '../wheel/model';
import { Icon } from './Icon';
import { color, s, workoutStyle as w } from './tokens';
import { Action, CircleButton, T, useLayout } from './ui';

type StageProps = { j: Journey; move: Move; cue: string; set?: ReactNode };
const widePoses = ['floor-press', 'dead-bug', 'glute-bridge', 'push-up', 'supported-row', 'forearm-plank', 'wall-push-up'];

export function Stage({ j, move, cue, set }: StageProps) {
  const { width, large } = useLayout();
  const [paused, pause] = useState(false);
  const [pose, showPose] = useState(1);
  const { movement } = move;
  const inline = !movement || large || width < 370 || widePoses.includes(movement) || move.sets > 2 || !!j.run?.editing;
  const controls = <View style={inline ? s.spread : w.shoulders}>
    {set ?? <View />}
    <View style={inline ? s.inline : s.gap8}>
      <CircleButton icon="info" label={`Full guide for ${move.name}`} onPress={() => j.go('guide', { guide: move })} />
      {movement && (j.quiet
        ? <CircleButton icon="next" label="Next pose" onPress={() => showPose(n => (n + 1) % 4)} />
        : <CircleButton icon={paused ? 'play' : 'pause'} label={paused ? 'Play movement' : 'Pause movement'}
            onPress={() => pause(!paused)} />)}
    </View>
  </View>;
  return <>
    {inline && controls}
    {movement ? <View testID="stage" style={[w.stage, width >= 430 && w.wideStage, !set && w.practice]}>
      <View style={inline ? StyleSheet.absoluteFill : w.athlete}>
        <Athlete movement={movement} variant="tempo" playing={!paused && !j.quiet}
          phase={j.quiet ? pose / 4 : undefined} label={move.name + ' demonstration'} />
      </View>
      {!inline && controls}
    </View> : <View style={w.steps}>
      {move.steps.map((step, index) => <T key={index}>{step}</T>)}
    </View>}
    {!!cue && (set
      ? <Pressable testID="cue" accessibilityRole="button" accessibilityLabel={`Cues for ${move.name}. ${cue}`}
          onPress={() => j.go('cues', { guide: move })} style={({ pressed }) => [w.cue, pressed && s.pressed]}>
          <Icon name="cue" tint={color.action} />
          <T kind="label" style={[s.centered, s.shrink]}>{cue}</T>
        </Pressable>
      : <T kind="label" style={[s.centered, s.top8]}>{cue}</T>)}
    <View style={w.constraints}>
      {move.constraints.map((line, index) => <T key={index} kind="caption" style={[s.centered, s.muted]}>{line}</T>)}
    </View>
  </>;
}

type FieldsProps = {
  move: Move; unit: Unit; weight: number | null; reps: number;
  changeLoad: (n: number) => void; changeReps: (n: number) => void;
  reason?: string;
};

export function Fields({ move, unit, weight, reps, changeLoad, changeReps, reason }: FieldsProps) {
  const { large, width } = useLayout();
  const loaded = move.kind === 'weighted';
  const { weightLabel, repLabel } = setFieldLabels(move.loadLabel);
  const stack = large || width < 385 || weightLabel.length > 18 || (loaded && displayNumber(weight ?? 0).length > 3);
  const common = {
    variant: 'tempo', unit, disabled: !!reason, disabledReason: reason,
    surface: color.field, accent: color.action, ink: color.ink,
  } as const;
  return <View style={[w.fields, stack ? s.stack : s.pair]}>
    {loaded && <View style={[!stack && s.expand, s.gap8]}>
      <T kind="small" style={[s.centered, s.muted]}>{weightLabel} ({unit})</T>
      <View testID="load" style={w.well}>
        <Quantity {...common} kind="load" label={`Weight · ${weightLabel}`} value={weight ?? 0} onChange={changeLoad} />
      </View>
      {weight == null && <Action label={`Use 0 ${unit}`} kind="link" reason={reason} onPress={() => changeLoad(0)} />}
    </View>}
    <View style={[!stack && s.expand, s.gap8]}>
      <T kind="small" style={[s.centered, s.muted]}>{loaded ? repLabel : repLabel + ' · ' + weightLabel}</T>
      <View testID="reps" style={w.well}>
        <Quantity {...common} kind="reps" label={repLabel} value={reps} onChange={changeReps} />
      </View>
    </View>
  </View>;
}
