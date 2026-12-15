import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Athlete } from '../athlete/Athlete';
import type { Journey } from '../model';
import type { Move, Unit } from '../port';
import { useDemo, type Demo } from '../shared/demo';
import { setFieldLabels } from '../weight';
import { Quantity } from '../wheel';
import { displayNumber } from '../wheel/model';
import { Icon, type SymbolName } from './Icon';
import { color, s, workoutStyle as w } from './tokens';
import { Action, CircleButton, T, useLayout } from './ui';

type StageProps = { j: Journey; move: Move; cue: string; set?: ReactNode };
const widePoses = ['floor-press', 'dead-bug', 'glute-bridge', 'push-up', 'supported-row', 'forearm-plank', 'wall-push-up'];

function Key({ icon, text, label, selected, onPress }: {
  icon?: SymbolName; text?: string; label: string; selected?: boolean; onPress(): void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    accessibilityState={selected === undefined ? undefined : { selected }}
    style={({ pressed }) => [w.key, selected && w.keyOn, pressed && s.pressed]}>
    {icon ? <Icon name={icon} size={20} tint={selected ? color.surface : color.ink} />
      : <T kind="small" style={selected && s.white}>{text}</T>}
  </Pressable>;
}

/** One capsule of transport keys under the demonstration; reduced motion keeps a stepped still. */
function Transport({ demo }: { demo: Demo }) {
  return <View style={w.transport}>
    {!demo.quiet && <>
      <Key icon={demo.held ? 'play' : 'pause'} label={demo.held ? 'Play movement' : 'Pause movement'} onPress={demo.toggle} />
      <Key icon="replay" label="Replay movement" onPress={demo.replay} />
      <Key text="½×" label="Half speed" selected={demo.slow} onPress={demo.slower} />
    </>}
    <Pressable accessibilityRole="button" accessibilityLabel="Next key pose"
      accessibilityValue={demo.poseText ? { text: demo.poseText } : undefined}
      onPress={demo.step} style={({ pressed }) => [w.key, w.poseKey, pressed && s.pressed]}>
      <T kind="small" numberOfLines={1} style={s.shrink}>{demo.pose ?? 'Key poses'}</T>
      <Icon name="next" size={18} />
    </Pressable>
  </View>;
}

/** The active cue, which of the movement's cues it is, and the way to choose another. */
function Cue({ j, move, cue }: { j: Journey; move: Move; cue: string }) {
  const options = move.cues.includes(cue) ? move.cues : [cue];
  const index = options.indexOf(cue);
  const chosen = !!j.data.primary[move.id];
  const place = options.length > 1 ? ' · ' + (index + 1) + ' of ' + options.length : '';
  return <Pressable testID="cue" accessibilityRole="button" accessibilityLabel={(chosen ? 'Your cue' : 'Cue') + place + '. ' + cue}
    accessibilityHint="Choose which cue shows first." onPress={() => j.go('cues', { guide: move })}
    style={({ pressed }) => [w.cue, pressed && s.pressed]}>
    <View style={w.cueHead}>
      <Icon name="cue" size={18} tint={color.action} />
      <T kind="caption" style={s.accent}>{(chosen ? 'Your cue' : 'Cue') + place}</T>
      {options.length > 1 && <View style={w.dots}>
        {options.map((option, i) => <View key={option} style={[w.dot, i === index && w.dotOn]} />)}
      </View>}
    </View>
    <T kind="label" style={s.centered}>{cue}</T>
  </Pressable>;
}

export function Stage({ j, move, cue, set }: StageProps) {
  const { width, large } = useLayout();
  const demo = useDemo(j.quiet);
  const { movement } = move;
  const inline = !movement || large || width < 370 || widePoses.includes(movement) || move.sets > 2 || !!j.run?.editing;
  const controls = <View style={inline ? s.spread : w.shoulders}>
    {set ?? <View />}
    <CircleButton icon="info" label={'Full guide for ' + move.name} onPress={() => j.go('guide', { guide: move })} />
  </View>;
  return <>
    {inline && controls}
    {movement ? <View testID="stage" style={[w.stage, width >= 430 && w.wideStage, !set && w.practice]}>
      <View style={inline ? StyleSheet.absoluteFill : w.athlete}>
        <Athlete key={demo.take} movement={movement} variant="tempo" playing={demo.playing} phase={demo.phase}
          speed={demo.speed} label={move.name + ' demonstration' + (demo.pose ? ', ' + demo.pose.toLowerCase() + ' pose' : '')} />
      </View>
      {!inline && controls}
    </View> : <View style={w.steps}>
      {move.steps.map((step, index) => <T key={index}>{step}</T>)}
    </View>}
    {movement && <Transport demo={demo} />}
    {!!cue && (set ? <Cue j={j} move={move} cue={cue} />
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
