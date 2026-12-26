import { tokens as v3 } from '../../features/shared/editions.tokens';
import { Pressable, StyleSheet, View } from 'react-native';
import { haptic } from '../../features/shared/motion';
import type { Move, Profile, Theme } from '../contract';
import { movesFor } from '../demoStore';
import { Action, Type } from '../kit';
import { MoveIcon } from '../MoveIcon';
import { loadOf } from '../moveText';
import { Sheet } from '../Sheet';

/** Every exercise that is not in the workout yet. One tap picks it. `old` is the exercise that makes room for it. */
export function Picker({ theme, profile, moves, old, pick, close }: {
  theme: Theme; profile: Profile; moves: readonly Move[]; old?: Move; pick(move: Move): void; close(): void;
}) {
  const others = movesFor(profile).filter(move => !moves.some(({ id }) => id === move.id));
  return (
    <Sheet theme={theme} title={old ? `Change ${old.name}` : 'Add an exercise'} onClose={close} testID="exercise-picker"
      detail={old ? 'The new one keeps the same sets and reps.' : undefined}
      footer={<Action theme={theme} kind="tonal" label="Cancel" onPress={close} />}>
      <View>
        {others.map(move => (
          <Pressable key={move.id} accessibilityRole="button" accessibilityLabel={`${move.name}, ${loadOf(move, profile.unit)}`}
            onPress={() => { haptic('selection'); pick(move); }}
            style={({ pressed }) => [s.option, { borderColor: theme.line }, pressed && { backgroundColor: theme.soft }]}>
            <MoveIcon move={move} size={54} arrive={false} />
            <View style={s.words}>
              <Type theme={theme} role="strong">{move.name}</Type>
              <Type theme={theme} role="caption" color={theme.muted}>{loadOf(move, profile.unit)}</Type>
            </View>
          </Pressable>
        ))}
        {!others.length && <Type theme={theme}>Every exercise that fits your settings is already in this workout.</Type>}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s14, minHeight: v3.size.pt62, borderBottomWidth: StyleSheet.hairlineWidth },
  words: { flex: 1 },
});
