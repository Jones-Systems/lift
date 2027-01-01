// The one person of the app, large and small. Nothing else draws people.
import { StyleSheet, View, type Animated } from 'react-native';
import { movementById } from '../movements/data/movements';
import type { Turn } from '../movements/figure/figure';
import { Mover } from '../movements/figure/Mover';
import { Moving } from '../movements/figure/Moving';
import { nameOf } from './core/facts';
import { size, useLook } from './look';
import { useShowing } from './place';

export { bodyCredit, figureCredit } from '../movements/figure/body/credits';

/** The large person doing a movement. Fills its parent. Still when less motion is asked for, unless `always`. */
export function Person({ id, playing = true, phase, turn, beat }: { id: string; playing?: boolean; phase?: number; /** Lets a drag turn the person. */ turn?: Turn; /** Follows the movement from 0 to 1 and back, once the person is really moving. */ beat?: Animated.Value }) {
  const { calm } = useLook(), showing = useShowing(), item = movementById[id];
  return item ? <Mover item={item} hero playing={playing && showing && !calm} phase={phase} turn={turn} beat={beat} label={`${item.name}, shown by a person`} /> : null;
}

/** A small moving picture of a movement, for rows and corners. */
export function Pic({ id, box = size.thumb, playing = true, plain }: { id: string; box?: number; playing?: boolean; /** No tint behind it. */ plain?: boolean }) {
  const { c, calm } = useLook(), showing = useShowing();
  return <View accessible={false} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.pic, { width: box, height: box, borderRadius: box / 4, backgroundColor: plain ? undefined : c.stage }]}>
    {movementById[id] ? <Moving id={id} size={box} playing={playing && showing && !calm} /> : null}
  </View>;
}
export const picLabel = (id: string) => `${nameOf(id)}, small picture`;
const s = StyleSheet.create({ pic: { overflow: 'hidden', flexShrink: 0 } });
