// The person, large on the white page. Nothing stands behind them: the mat and its soft shadow are enough.
import { useEffect, type ReactNode } from 'react';
import { Animated, View, type StyleProp, type ViewStyle } from 'react-native';
import { Mover } from '../../movements/figure/Mover';
import type { Muscle } from '../../movements/contract';
import { movementById } from '../../movements/data/movements';
import { useTurn } from '../../movements/useTurn';
import { nameOf } from '../../whole/core/facts';
import { makeStyles, useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import { working } from '../shared/tokens';
import { Link } from './parts';
import { gutter, k } from './tokens';

/** Fills its box. `turns` lets a sideways drag turn them; elsewhere a drag slides the page. */
export function Figure({ id, h, w, beat, playing = true, warm = 1, phase, focus, turns, style, children, testID }: { id: string; h: number; w?: number; beat?: Animated.Value; playing?: boolean; warm?: number; phase?: number; focus?: Muscle | null; turns?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode; testID?: string }) {
  const { calm } = useLook(), styles = useStyles(), showing = useShowing(), item = movementById[id] ?? movementById['calf-raise'], { turn, handlers, stop, nudge } = useTurn(calm);
  useEffect(() => { stop(); turn.set(0); }, [id, stop, turn]);
  return <View testID={testID} style={[styles.box, { height: h, width: w }, style]} {...(turns ? handlers : null)}><Mover item={item} hero playing={playing && !calm && showing} phase={phase} turn={turn} warm={warm} heat={working} focus={focus} beat={beat} label={`${nameOf(item.id)}, shown by a person`} />{children}{turns ? <View style={styles.turn}><Link testID="turn" label="Turn" spoken="Turn the person" onPress={() => nudge()} /></View> : null}</View>;
}
/** The side of the square the person shrinks into. */
export const cornerSide = (short: boolean) => (short ? k.cornerShort : k.corner);
const useStyles = makeStyles(() => ({ box: { overflow: 'visible' }, turn: { position: 'absolute', right: gutter, bottom: 0 } }));
