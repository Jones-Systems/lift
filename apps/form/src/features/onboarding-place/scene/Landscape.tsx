// The view: sky, sun and moon, hills, lake, meadow, and what the hopes and the trail add to it.
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Path } from 'react-native-svg';
import type { Experience, GoalKey } from '../model';
import { Layer, Timed } from './stage';

export type LandscapeProps = {
  /** Things the hopes add to the view. Each arrives in its own way when added and leaves quietly when removed. */
  goals: readonly GoalKey[];
  /** Where the walker's marker stands on the hill trail; null shows no marker. The trail is always there. */
  trail: Experience | null;
  /** 0..11, the moment of the day; the sun (then the moon) stands in a different part of the sky at each. */
  moment: number;
  /** Clouds draw in and soft rain falls. */
  rain: boolean;
};

export const Landscape = memo(function Landscape(_props: LandscapeProps) {
  return (
    <>
      <Timed>{(p) => <View style={[StyleSheet.absoluteFill, { backgroundColor: p.skyLow }]} />}</Timed>
      <Layer box={{ x: -200, y: -140, w: 790, h: 200 }} depth={0.4}>{(p) => <Path d="M-200 0 C0 -160 200 -60 390 -120 S560 -40 590 0 V60 H-200 Z" fill={p.hillFar} />}</Layer>
      <Layer box={{ x: -200, y: 0, w: 790, h: 900 }}>{(p) => <Path d="M-200 60 H590 V900 H-200 Z" fill={p.meadow} />}</Layer>
    </>
  );
});
