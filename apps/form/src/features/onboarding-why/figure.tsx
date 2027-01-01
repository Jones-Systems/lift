// The app's own person, doing one movement from the app's own library. The only file here that knows where the person lives.
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { movementById } from '../../discover/data/movements';
import { figureCredit } from '../../discover/figure/body/credits';
import { Mover } from '../../discover/figure/Mover';
import { useCalm } from '../../variants/d/ui';

export { figureCredit };
/** Plays by itself, gently. With less motion asked for, it holds the clearest moment of the movement. */
export function Person({ move, playing = true, phase, big = false, label, style, testID }: { move: string; playing?: boolean; /** Holds this moment of the movement: 0 is where it starts. */ phase?: number; /** The one large person on a page. */ big?: boolean; label?: string; style?: StyleProp<ViewStyle>; testID?: string }) {
  const calm = useCalm(), item = movementById[move]; if (!item) return null;
  return <View testID={testID} style={style} pointerEvents="none"><Mover key={move} item={item} playing={playing && !calm && phase === undefined} phase={phase} hero={big} label={label ?? `A person doing a ${item.name.toLowerCase()}`} /></View>;
}
