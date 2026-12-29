// A picture of the person, in the same place as the live one: while it loads, where a browser has no 3D, and on iPhone until
// a native 3D view exists.
import { Animated, Image, StyleSheet, View } from 'react-native';
import { looks } from '../tokens';
import { stills } from './stills';
import type { StageProps } from './stageProps';

/** Side by side, the two overlap a little so that both stay large. */
const LEAN = 22;
/** `pair` shows the start and the lowest point side by side, for a screen that never gets a moving person. */
export function Still({ move, frames: { large, small }, share, pair }: Pick<StageProps, 'move' | 'frames' | 'share'> & { pair: boolean }) {
  const to = (a: number, b: number) => share.interpolate({ inputRange: [0, 1], outputRange: [a, b], extrapolate: 'clamp' });
  return (
    <Animated.View pointerEvents="none" style={[s.box, {
      left: to(large.x, small.x), top: to(large.y, small.y), width: to(large.w, small.w), height: to(large.h, small.h), borderRadius: to(large.radius, small.radius), paddingTop: to(large.top, small.top), paddingBottom: to(large.bottom, small.bottom),
      backgroundColor: share.interpolate({ inputRange: [0, 1], outputRange: [looks.large.tone, looks.small.tone], extrapolate: 'clamp' }),
    }]}>
      <View style={s.row}>{(pair ? stills[move] : stills[move].slice(0, 1)).map((art, i) => <Animated.View key={i} style={{ height: '100%', minWidth: 0, flex: i ? to(1, 0.001) : 1, opacity: i ? to(1, 0) : 1, marginHorizontal: pair ? to(-LEAN, 0) : 0 }}><Image source={art} resizeMode="contain" style={s.art} accessible={false} /></Animated.View>)}</View>
    </Animated.View>
  );
}
const s = StyleSheet.create({ box: { position: 'absolute', overflow: 'hidden' }, row: { flex: 1, flexDirection: 'row' }, art: { width: '100%', height: '100%' }, });
