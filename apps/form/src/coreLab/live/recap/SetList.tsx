import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useId, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Exercise, PerformedSet } from '../../../api/domain';
import { Icon } from '../../../features/shared/icons';
import { loadLabel, plural } from '../../../features/training/model';
import { movementName } from '../../../features/training/workoutView';
import type { Theme } from '../../contract';
import { Type } from '../../kit';
import { laneColor } from '../../pace/SetTrack';

type Movement = {
  id: string; exerciseId: string; sets: PerformedSet[];
};

function Marker({ theme, index, last }: { theme: Theme; index: number; last: boolean }) {
  if (theme.id === 'dawn') return null;
  if (theme.id === 'pace') return <View style={[s.stripe, { backgroundColor: laneColor(index) }]} />;
  return (
    <View style={s.stem}>
      {!last && <View style={[s.line, { backgroundColor: theme.line }]} />}
      <View style={[s.leaf, { backgroundColor: theme.action }]} />
    </View>
  );
}

export function SetList({ theme, movements, exercises, loadUnit, rays }: {
  theme: Theme; movements: Movement[]; exercises: Record<string, Exercise>; loadUnit: 'kg' | 'lb';
  rays: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const panel = useId();
  const label = theme.id === 'grove' ? 'View logged sets' : 'Sets by exercise';
  return (
    <View style={[s.list, { borderColor: theme.line }]}>
      <Pressable testID="a-recap-breakdown" accessibilityRole="button" accessibilityLabel={label}
        accessibilityState={{ expanded }} aria-expanded={expanded} aria-controls={panel} onPress={() => setExpanded(value => !value)}
        style={({ pressed }) => [s.toggle, pressed && s.pressed]}>
        {theme.id === 'dawn' && <Icon name="list-checks" color={theme.action} />}
        <Text style={[s.toggleText, { color: theme.action, fontFamily: theme.bold },
          theme.id !== 'grove' && s.grow]}>{label}</Text>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} color={theme.action} size={20} />
      </Pressable>
      <View nativeID={panel}>
        {expanded && rays && (
          <Type theme={theme} color={theme.muted} style={s.legend}>
            Each colored ray is a confirmed set. Longer rays mean more reps.
          </Type>
        )}
        {expanded && movements.map(({ id, exerciseId, sets }, index) => (
          <View key={id} style={s.row}>
            <Marker theme={theme} index={index} last={index === movements.length - 1} />
            <View style={s.details}>
              <Type theme={theme} role="strong">{movementName(exercises, exerciseId)}</Type>
              {sets.map(set => (
                <Type theme={theme} color={theme.muted} key={set.id}>
                  {`Set ${set.setNumber}   ${plural(set.reps, 'rep', 'reps')}${set.weightKg > 0 ? ` at ${loadLabel(set.weightKg, loadUnit)}` : ''}`}
                </Type>
              ))}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  list: { borderTopWidth: v3.stroke.line },
  toggle: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: v3.space.s10, minHeight: v3.size.pt54, paddingVertical: v3.space.s10 },
  toggleText: { flexShrink: 1, fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt23 },
  pressed: { opacity: v3.alpha.a65 },
  grow: { flex: 1 },
  legend: { marginBottom: v3.space.s12 },
  row: { flexDirection: 'row', gap: v3.space.s12 },
  details: { flex: 1, gap: v3.space.s4, paddingBottom: v3.space.s16 },
  stripe: { width: v3.size.pt12, height: v3.size.pt26, marginHorizontal: v3.space.s4, transform: [{ skewX: '-12deg' }] },
  stem: { width: v3.size.pt20, alignItems: 'center' },
  line: { position: 'absolute', top: v3.offset.pt12, bottom: -v3.offset.pt12, width: v3.size.pt2 },
  leaf: { width: v3.size.pt16, height: v3.size.pt13, marginTop: v3.space.s6, borderTopLeftRadius: v3.radius.r13, borderBottomRightRadius: v3.radius.r13 },
});
