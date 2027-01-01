// The app's person, as this first launch uses it: large and able to turn round, or small and moving.
import { useEffect, useRef, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { makeTurn, movementById } from '../../../movements';
import { Txt } from '../../kit';
import { useLook } from '../../look';
import { bodyCredit, figureCredit, Person as AppPerson, Pic } from '../../person';
import { useZ } from './tokens';

/** Who made the body. Every page with the person shows this, or leads to it under “Aa”. */
export const Credits = () => { const z = useZ(); return <Txt role="caption" tone="soft" style={z.centre}>{`${bodyCredit}. ${figureCredit}`}</Txt>; };
/**
 * Plays by itself, gently. With less motion asked for, it holds the clearest moment of the movement.
 * `big` is the one live person on a page; anywhere else a small moving picture of `size` does the same for far less work.
 */
export function Person({ move, playing = true, phase, big = false, turn = 0, size = 84, label, style, testID }: { move: string; playing?: boolean; /** Holds the start of the movement. */ phase?: 0; big?: boolean; /** Degrees away from its usual view. */ turn?: number; size?: number; label?: string; style?: StyleProp<ViewStyle>; testID?: string }) {
  const z = useZ(), { calm } = useLook(), [angle] = useState(() => makeTurn(turn)), at = useRef(turn);
  // A new angle is turned to, not jumped to, unless less motion is asked for.
  useEffect(() => {
    if (at.current === turn) return undefined;
    const from = angle.value, start = Date.now(); at.current = turn;
    if (calm) { angle.set(turn); return undefined; }
    const id = setInterval(() => { const t = Math.min(1, (Date.now() - start) / 700), eased = t * t * (3 - 2 * t); angle.set(from + (turn - from) * eased); if (t === 1) clearInterval(id); }, 33);
    return () => { clearInterval(id); angle.set(turn); };
  }, [turn, calm, angle]);
  if (!movementById[move]) return null;
  if (big) return <View testID={testID} style={style} pointerEvents="none"><AppPerson key={move} id={move} playing={playing && phase === undefined} phase={phase} turn={angle} label={label} /></View>;
  return <View testID={testID} style={[z.pic, style]} pointerEvents="none"><Pic key={move} id={move} box={size} plain start={phase === 0} playing={playing && phase === undefined} /></View>;
}
