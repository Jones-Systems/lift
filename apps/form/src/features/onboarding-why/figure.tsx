// The app's own person, doing one movement from the app's own library. The only file here that knows where the person lives.
import { useEffect, useRef, useState } from 'react';
import { Image, View, type StyleProp, type ViewStyle } from 'react-native';
import { bodyCredit, figureCredit, makeTurn, movementById, Mover, Moving, stills } from '../../movements';
import { Txt, useCalm } from '../../variants/d/ui';
import { z } from './look.tokens';

/** Who made the body. Every page with the person shows this, or leads to it under “Aa”. */
export const Credits = () => <Txt role="tab" style={[z.soft, z.centre]}>{`${bodyCredit}. ${figureCredit}`}</Txt>;
/**
 * Plays by itself, gently. With less motion asked for, it holds the clearest moment of the movement.
 * `big` is the one live person on a page; anywhere else a small moving picture of `size` does the same for far less work.
 */
export function Person({ move, playing = true, phase, big = false, turn = 0, size = 84, label, style, testID }: { move: string; playing?: boolean; /** Holds the start of the movement. */ phase?: 0; big?: boolean; /** Degrees away from its usual view. */ turn?: number; size?: number; label?: string; style?: StyleProp<ViewStyle>; testID?: string }) {
  const calm = useCalm(), [angle] = useState(() => makeTurn(turn)), at = useRef(turn), item = movementById[move];
  // A new angle is turned to, not jumped to, unless less motion is asked for.
  useEffect(() => {
    if (at.current === turn) return undefined;
    const from = angle.value, start = Date.now(); at.current = turn;
    if (calm) { angle.set(turn); return undefined; }
    const id = setInterval(() => { const t = Math.min(1, (Date.now() - start) / 700), eased = t * t * (3 - 2 * t); angle.set(from + (turn - from) * eased); if (t === 1) clearInterval(id); }, 33);
    return () => { clearInterval(id); angle.set(turn); };
  }, [turn, calm, angle]);
  if (!item) return null;
  const go = playing && !calm && phase === undefined, name = label ?? `A person doing a ${item.name.toLowerCase()}`;
  if (big) return <View testID={testID} style={style} pointerEvents="none"><Mover key={move} item={item} playing={go} phase={phase} turn={angle} hero label={name} /></View>;
  return (
    <View testID={testID} style={[z.pic, style]} pointerEvents="none" accessible accessibilityRole="image" accessibilityLabel={name}>
      {phase === 0 && stills[move] ? <Image source={stills[move][1]} style={{ width: size, height: size }} accessible={false} /> : <Moving key={move} id={move} size={size} playing={go} />}
    </View>
  );
}
