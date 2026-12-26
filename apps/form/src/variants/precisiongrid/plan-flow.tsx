// Lets the page rearrange itself: when something above opens, closes or changes place, this glides to where it now
// belongs and stops exactly there.
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Reanimated, { Easing, LinearTransition } from 'react-native-reanimated';
import { useStage } from '../session/stage';
import { M } from './tokens';

const glide = LinearTransition.duration(M.glide).easing(Easing.bezier(...M.out));

/** Its own size should not change while the page moves, or its contents would stretch. */
export function Flow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useStage();
  return <Reanimated.View layout={reduceMotion ? undefined : glide} style={style}>{children}</Reanimated.View>;
}
