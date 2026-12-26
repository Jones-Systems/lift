// The handwritten cue of a movement, and the arrow from its last word to the part of the body it is about.
import { useCallback, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg from 'react-native-svg';
import { keyPoints, P, type PointName } from '../core/figure';
import type { ExerciseId } from '../core/library';
import { c, InkDraw, type Point } from './kit';
import { sketchCrop } from './sketchArt';

/** What each cue talks about. A plank's cue is about breathing, so it points nowhere. */
const ABOUT: Readonly<Record<ExerciseId, PointName | null>> = {
  'goblet-squat': 'hip', 'split-squat': 'kneeF', 'floor-press': 'elbowN', 'push-up': 'hip', 'wall-push-up': 'heelN', 'overhead-press': 'handN',
  'one-arm-row': 'hip', 'bicep-curl': 'elbowN', 'romanian-deadlift': 'hip', 'glute-bridge': 'hip', 'calf-raise': 'heelN', 'dead-bug': 'hip', plank: null,
};
export const cuePoint = (id: ExerciseId) => ABOUT[id];

/** How far outside a joint the arrow stops, in rig units: about the thickness of the body there. */
const SKIN = 15;

/** Where a joint is in a `Sketch` of this size, in the pose that tells the movement, and how far off it an arrow should stop. */
export function jointIn(id: ExerciseId, width: number, maxHeight: number, joint: PointName): { at: Point; skin: number; height: number } {
  const crop = sketchCrop(id);
  const height = Math.min((width * crop.h) / crop.w, maxHeight);
  const scale = Math.min(width / crop.w, height / crop.h);
  const points = keyPoints(id);
  const [x, y] = [points[P[joint] * 2], points[P[joint] * 2 + 1]];
  return { at: [width / 2 + (x - crop.x - crop.w / 2) * scale, height - (crop.y + crop.h - y) * scale], skin: SKIN * scale + 5, height };
}

/** Breaks a cue into even lines, so its last word is near the edge an arrow leaves from. */
export function evenLines(text: string, longest: number): string {
  const words = text.split(' ');
  const count = Math.ceil(text.length / longest);
  if (count < 2 || words.length < 2) return text;
  const split = (from: number, lines: number): string[] => {
    if (lines === 1) return [words.slice(from).join(' ')];
    const ways = Array.from({ length: Math.max(1, words.length - from - lines + 1) }, (_, i) => [words.slice(from, from + i + 1).join(' '), ...split(from + i + 1, lines - 1)]);
    const width = (way: string[]) => Math.max(...way.map((line) => line.length));
    return ways.reduce((best, way) => (width(way) < width(best) ? way : best));
  };
  return split(0, Math.min(count, words.length)).join('\n');
}

export type Laid = { x: number; y: number; w: number; h: number };
/** Where a view sits in its parent. */
export function useLaid(): [Laid | null, (event: LayoutChangeEvent) => void] {
  const [laid, setLaid] = useState<Laid | null>(null);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { x, y, width: w, height: h } = event.nativeEvent.layout;
    setLaid((old) => (old && Math.abs(old.x - x) + Math.abs(old.y - y) + Math.abs(old.w - w) + Math.abs(old.h - h) < 1 ? old : { x, y, w, h }));
  }, []);
  return [laid, onLayout];
}

/** A pencil arrow laid over its parent, from one point to just short of another. */
export function CueArrow({ from, to, short, w, h, bow = 0.16 }: { from: Point; to: Point; /** Stops this far before `to`. */ short: number; w: number; h: number; /** Sideways bend, as a share of its length. */ bow?: number }) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const bend: Point = [from[0] + dx * 0.5 + dy * bow, from[1] + dy * 0.5 - dx * bow];
  const last = Math.atan2(to[1] - bend[1], to[0] - bend[0]);
  const tip: Point = [to[0] - Math.cos(last) * short, to[1] - Math.sin(last) * short];
  const barb = (turn: number, size: number) => `${(tip[0] - Math.cos(last + turn) * size).toFixed(1)} ${(tip[1] - Math.sin(last + turn) * size).toFixed(1)}`;
  const line = `M${from[0].toFixed(1)} ${from[1].toFixed(1)}Q${bend[0].toFixed(1)} ${bend[1].toFixed(1)} ${tip[0].toFixed(1)} ${tip[1].toFixed(1)}`;
  const head = `M${barb(0.6, 11)}L${tip[0].toFixed(1)} ${tip[1].toFixed(1)}L${barb(-0.52, 10)}`;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Svg width={w} height={h}>
        <InkDraw d={line} color={c.pencil} width={2.2} delay={300} duration={380} />
        <InkDraw d={head} color={c.pencil} width={2.2} delay={640} duration={160} />
      </Svg>
    </View>
  );
}
