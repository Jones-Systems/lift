import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useContext, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { PaperFigure } from '../../features/shared/illustration';
import { Entrance } from '../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Theme } from '../contract';
import { Action, Type } from '../kit';
import { Plain } from '../plain';
import { Page, type Navigation } from './Page';

type Reading = { label: string; from?: number; to: number };

// Single lengths start at zero. Capped ranges share a labelled portion of
// the ruler so differences in width are legible even on smaller phones.
export function Comparison({ theme, readings }: { theme: Theme; readings: Reading[] }) {
  const reduced = useReduceMotion();
  const interval = readings.every(value => value.from !== undefined);
  const min = interval ? Math.floor(Math.min(...readings.map(value => value.from ?? 0)) / 5) * 5 : 0;
  const high = Math.max(...readings.map(value => value.to));
  const max = interval ? Math.ceil(high / 5) * 5 : high;
  const point = (value: number) => 5 + (value - min) / (max - min) * 278;
  return (
    <Entrance play={!reduced} from="fade" style={[s.graph, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
      {readings.map(({ label, from, to }) => {
        const start = point(from ?? 0);
        const end = point(to);
        const value = from === undefined ? `${to} cm` : `${from}–${to} cm`;
        return (
          <View key={label} accessible accessibilityLabel={from === undefined
            ? `${label}, ${to} centimeters` : `${label}, ${from} to ${to} centimeters`}>
            <View style={s.label}>
              <Type theme={theme}>{label}</Type>
              <Type theme={theme} role="strong" style={s.number}>{value}</Type>
            </View>
            <Svg height={32} width="100%" viewBox="0 0 288 32" preserveAspectRatio="none">
              <Path d="M5 17H283" stroke={theme.muted} strokeWidth={1} />
              <Path d="M5 17H283" stroke={theme.muted} strokeWidth={7}
                strokeDasharray={[1.2, 278 / (interval ? max - min : 30) - 1.2]} />
              <Rect x={start} y={11} width={end - start} height={12} rx={theme.id === 'pace' ? 1 : 6} fill={theme.ink} />
              {from !== undefined && (
                <Path d={`M${start} 6V28M${end} 6V28`} stroke={theme.ink} strokeLinecap="round" strokeWidth={4} />
              )}
            </Svg>
          </View>
        );
      })}
      {interval && (
        <View style={s.label}>
          <Type theme={theme} role="caption">{min} cm</Type>
          <Type theme={theme} role="caption">{max} cm</Type>
        </View>
      )}
    </Entrance>
  );
}

export function Exercise({ theme, back, done }: Navigation) {
  const plain = useContext(Plain);
  const reduced = useReduceMotion();
  const [wall, setWall] = useState(true);
  const name = wall ? 'Wall push-up' : 'Floor push-up';
  return (
    <Page theme={theme} id="exercise-preview" context="Sample only" title={name} back={back} done={done} exitLabel="Done"
      detail={wall ? 'In this example, the hands rest against a wall.' : 'Here the same movement starts with hands on the floor.'}
      art={
        <View style={plain ? s.scene : s.figure}>
          {plain ? <plain.Scene kind="practice" movement={wall ? 'wallpush' : 'push'} height={240} reduced={reduced} />
            : <PaperFigure movement={wall ? 'wallpush' : 'push'} size={240} label={name} />}
        </View>
      }
      actions={
        <>
          <Action theme={theme} label="Back to measurements" onPress={back} />
          <Action theme={theme} label="Clear and finish" onPress={done} kind="quiet" />
        </>
      }>
      <Action theme={theme} kind="outline" label={wall ? 'See floor push-up' : 'See wall push-up'}
        onPress={() => setWall(value => !value)} />
      <Type theme={theme} color={theme.muted}>
        Both options are examples. The measurements don’t pick an exercise or change your plan.
      </Type>
    </Page>
  );
}

const s = StyleSheet.create({
  graph: { padding: v3.space.s16, gap: v3.space.s12 },
  label: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: v3.space.s8, alignItems: 'baseline' },
  number: { fontVariant: ['tabular-nums'] },
  figure: { alignItems: 'center' },
  scene: { alignSelf: 'stretch' },
});
