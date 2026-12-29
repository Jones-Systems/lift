import React from 'react';
import { Pressable, View } from 'react-native';
import type { Session } from '../port';
import { useTone } from './tone';
import { s as page } from './tokens';
import { s } from './workout.tokens';

/** How far through the workout you are: one bar for each movement, as long as its sets. Tap it for the list of sets. */
export function Course({ session, index, onPress }: { session: Session; index: number; onPress(): void }) {
  const tone = useTone();
  const { moves } = session.routine;
  const total = moves.reduce((sum, move) => sum + move.sets, 0);
  return <Pressable testID="workout-course" onPress={onPress} accessibilityRole="button"
    accessibilityLabel={'Movement ' + (index + 1) + ' of ' + moves.length}
    accessibilityValue={{ text: session.sets.length + ' of ' + total + ' sets logged' }}
    accessibilityHint="View sets" style={({ pressed }) => [s.course, pressed && page.press]}>
    <View style={s.legs}>{moves.map((move, i) => {
      const done = Math.min(1, session.sets.filter(set => set.key === move.key).length / Math.max(1, move.sets));
      return <View key={move.key} style={[s.leg, { flex: move.sets, backgroundColor: i === index ? tone.border : tone.line }]}>
        <View style={[s.legFill, { width: `${done * 100}%`, backgroundColor: tone.action }]} />
      </View>;
    })}</View>
  </Pressable>;
}
