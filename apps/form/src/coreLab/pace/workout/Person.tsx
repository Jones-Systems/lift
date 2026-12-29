import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { FIGURE_FLOOR, FIGURE_METRE } from '../../athlete3d/stage';
import { Turntable } from '../../athlete3d/Turntable';
import { useStill } from '../motion';
import { pictureOf } from '../Still';

/** Standing on the right of a page, they look back across it: as far round as the picture, on the other side. */
const facing = 26;

/**
 * Someone standing easy and breathing, looking toward the words beside them. A finger turns them. A picture stands in the
 * same place first. It holds the pose the live figure starts from, and goes in the same moment that one appears.
 */
export function Person({ size, label }: { size: number; label: string }) {
  const still = useStill();
  const [turns, setTurns] = useState(false);
  return (
    <View style={{ width: size, height: size }}>
      <View style={[StyleSheet.absoluteFill, turns && s.gone]} pointerEvents="none" aria-hidden={turns}>
        {/* The picture faces the other way, so it is turned round. That moves the middle of the body a hair to the left. */}
        <Image source={pictureOf('stand', 'start')} style={{ width: size, height: size, transform: [{ translateX: size * 0.004 }, { scaleX: -1 }] }} accessibilityLabel={label} />
      </View>
      <Turntable move="breathe" facing={facing} playing={!still} calm={still} metre={size * FIGURE_METRE} lift={size * FIGURE_FLOOR} turnable onLive={setTurns} label={label} />
    </View>
  );
}

const s = StyleSheet.create({ gone: { opacity: 0 } });
