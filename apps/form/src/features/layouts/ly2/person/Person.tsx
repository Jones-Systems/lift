// Off the web there is no live 3D view yet: the space stays quiet and the words carry the movement. Lines that stand beside the body
// still need to know where it would be, so its points are worked out from a person of ordinary height who fills the space.
import { View, type LayoutChangeEvent } from 'react-native';
import type { PersonProps, Points, Spot } from './types';

/** Height above the floor and distance from the middle, in metres. */
const AT = { head: [1.6, 0], ear: [1.58, 0], shoulder: [1.36, 0.17], hip: [0.88, 0.09], knee: [0.45, 0.1], foot: [0.07, 0.11] } as const;

export function Person({ label, style, testID, top = 0, bottom = 0, onPoints }: PersonProps) {
  const place = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout, room = Math.max(40, height - top - bottom), unit = room / Math.max(1.84, 0.74 * room / Math.max(1, width));
    const put = ([high, wide]: readonly [number, number], side = 0): Spot => [width / 2 + wide * side * unit, top + room / 2 - (high - 0.835) * unit];
    const points: Points = {
      head: put(AT.head), ear: put(AT.ear), shoulderL: put(AT.shoulder, -1), shoulderR: put(AT.shoulder, 1), hipL: put(AT.hip, -1), hipR: put(AT.hip, 1),
      kneeL: put(AT.knee, -1), kneeR: put(AT.knee, 1), footL: put(AT.foot, -1), footR: put(AT.foot, 1),
    };
    onPoints?.(points);
  };
  return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={style} onLayout={onPoints ? place : undefined} />;
}
