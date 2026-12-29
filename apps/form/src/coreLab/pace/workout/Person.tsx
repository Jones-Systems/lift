import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { personFor } from '../../athlete3d/outfit';
import { FIGURE_FLOOR, FIGURE_METRE } from '../../athlete3d/stage';
import { Turntable } from '../../athlete3d/Turntable';
import type { PaceMove } from '../model';
import { useStill } from '../motion';
import { standingOf } from '../Still';
import { turnsFor } from '../TurnFigure';

/** Standing on the right of a page, they look back across it: as far round as the picture, on the other side. */
const facing = 26;

/**
 * The person who just did `move`, standing easy and breathing, looking toward the words beside them. A finger turns them. A
 * picture stands in the same place first. It holds the pose the live figure starts from, and goes in the same moment that
 * one appears.
 */
export function Person({ size, move, label }: { size: number; move: PaceMove; label: string }) {
  const still = useStill();
  const [turns, setTurns] = useState(false);
  const person = personFor(turnsFor(move) ?? 'breathe');
  return (
    <View style={{ width: size, height: size }}>
      <View style={[StyleSheet.absoluteFill, turns && s.gone]} pointerEvents="none" aria-hidden={turns}>
        {/* The picture faces the other way, so it is turned round. That moves the middle of the body a hair to the left. */}
        <Image source={standingOf(person)} style={{ width: size, height: size, transform: [{ translateX: size * 0.004 }, { scaleX: -1 }] }} accessibilityLabel={label} />
      </View>
      <Turntable move="breathe" person={person} facing={facing} playing={!still} calm={still} metre={size * FIGURE_METRE} lift={size * FIGURE_FLOOR} turnable onLive={setTurns} label={label} />
    </View>
  );
}

const s = StyleSheet.create({ gone: { opacity: 0 } });
