import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { loadLabel } from '../../features/training/model';
import type { Plan, Profile, Session } from '../contract';
import { Type } from '../kit';
import { quantity, styles } from './elements';
import { theme } from './theme';

type TrailProps = {
  plan: Plan;
  unit: Profile['unit'];
  session?: Session | null;
  label: string;
};

export function WorkoutTrail({ plan, session, unit, label }: TrailProps) {
  const [expanded, setExpanded] = useState(false);
  const moves = session ? plan.moves.filter(move => session.entries.some(entry => entry.moveId === move.id)) : plan.moves;
  if (!moves.length) return <Type theme={theme} style={styles.center}>{label}</Type>;
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} aria-expanded={expanded}
        accessibilityLabel={session ? label : `${label}. Planned exercises`}
        style={({ pressed }) => [s.toggle, pressed && styles.pressed]} onPress={() => setExpanded(value => !value)}>
        <Type theme={theme} style={s.label} color={theme.action}>{label}</Type>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} color={theme.action} size={19} />
      </Pressable>
      {expanded && (
        <View style={s.trail}>
          {moves.map((move, index) => {
            const recorded = session?.entries.filter(entry => entry.moveId === move.id);
            const target = `${quantity(move.sets, 'set')} of ${quantity(move.reps, 'rep')}`;
            return (
              <View key={move.id} style={s.row}>
                <View style={s.stem}>
                  {index < moves.length - 1 && <View style={s.line} />}
                  <View style={s.leaf} />
                </View>
                <View style={s.description}>
                  <Type theme={theme} role="strong">{move.name}</Type>
                  {recorded ? recorded.map((entry, i) => (
                    <Type key={i} theme={theme} color={theme.muted}>
                      Set {i + 1}   {quantity(entry.reps, 'rep')}{entry.kg > 0 ? ` at ${loadLabel(entry.kg, unit)}` : move.weighted ? ', No added weight' : ', Body weight'}
                    </Type>
                  )) : (
                    <Type theme={theme} color={theme.muted}>
                      {target}{move.weighted && move.kg > 0 ? ` at ${loadLabel(move.kg, unit)}` : move.weighted ? ', No added weight' : ''}
                    </Type>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  toggle: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6 },
  label: { fontFamily: 'AtkinsonNext600', textAlign: 'center', flexShrink: 1 },
  trail: { marginHorizontal: 8, paddingTop: 8 },
  row: { flexDirection: 'row', gap: 12 },
  stem: { width: 20, alignItems: 'center' },
  line: { position: 'absolute', top: 12, bottom: -12, width: 2, backgroundColor: theme.line },
  leaf: { marginTop: 6, width: 16, height: 13, borderTopLeftRadius: 13, borderBottomRightRadius: 13, backgroundColor: theme.action },
  description: { flex: 1, gap: 2, paddingBottom: 16 },
});
