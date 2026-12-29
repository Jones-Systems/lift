import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { FIGURE_FLOOR, FIGURE_METRE } from '../../athlete3d/stage';
import { Turntable } from '../../athlete3d/Turntable';
import { run, useStill } from '../motion';
import { pictureOf } from '../Still';

/** Standing on the right of a page, they look back across it. */
const facing = 32;

/**
 * Someone standing easy and breathing, looking toward the words beside them. A finger turns them. A picture stands in the
 * same place first, and stays where 3D can't be drawn.
 */
export function Person({ size, label }: { size: number; label: string }) {
  const still = useStill();
  const [turns, setTurns] = useState(false);
  const stand = useSharedValue(1);
  useEffect(() => { stand.value = withTiming(turns ? 0 : 1, run(still ? 0 : 220)); }, [stand, still, turns]);
  const fade = useAnimatedStyle(() => ({ opacity: stand.value }));
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, fade]} pointerEvents="none" aria-hidden={turns}>
        {/* The picture faces the other way, so it is turned round. */}
        <Image source={pictureOf('stand', 'start')} style={[{ width: size, height: size }, s.round]} accessibilityLabel={label} />
      </Animated.View>
      <Turntable move="breathe" facing={facing} playing={!still} calm={still} metre={size * FIGURE_METRE} lift={size * FIGURE_FLOOR} turnable onLive={setTurns} label={label} />
    </View>
  );
}

const s = StyleSheet.create({ round: { transform: [{ scaleX: -1 }] } });
