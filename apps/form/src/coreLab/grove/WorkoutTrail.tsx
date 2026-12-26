import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { loadLabel } from '../../features/training/model';
import type { Plan, Profile, Session } from '../contract';
import { Type } from '../kit';
import { SetStrip } from '../pieces/SetStrip';
import { useStudioFontScale } from '../typeScale';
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
  const scale = useStudioFontScale();
  const stacked = scale > 1.3;
  const moves = session ? plan.moves.filter(move => session.entries.some(entry => entry.moveId === move.id)) : plan.moves;
  if (!moves.length) return <Type theme={theme} style={styles.center}>{label}</Type>;
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} aria-expanded={expanded}
        accessibilityLabel={session ? label : `${label}. Planned exercises`}
        style={({ pressed }) => [s.toggle, pressed && styles.pressed]} onPress={() => setExpanded(value => !value)}>
        {/* On one line the chevron follows the summary and centers on it. At large sizes the
            summary wraps, so the chevron grows with the text and sits centered beneath it,
            on the same axis, instead of floating at the edge between two lines. */}
        <View style={[s.summary, stacked && s.stacked]}>
          <Type theme={theme} style={s.label} color={theme.action}>{label}</Type>
          <View style={[s.chevron, !stacked && { height: v3.leading.pt23 * scale }]}>
            <Icon name={expanded ? 'chevron-up' : 'chevron-down'} color={theme.action} size={Math.round(19 * Math.min(scale, 1.6))} />
          </View>
        </View>
      </Pressable>
      {expanded && session && (
        <View style={s.trail}>
          {moves.map((move, index) => (
            <SetStrip key={move.id} theme={theme} name={move.name} order={index * 2} grown
              sets={session.entries.filter(entry => entry.moveId === move.id)}
              weight={kg => kg ? loadLabel(kg, unit) : move.weighted ? 'No added weight' : 'Body weight'} />
          ))}
        </View>
      )}
      {expanded && !session && (
        <View style={s.trail}>
          {moves.map((move, index) => {
            const target = `${quantity(move.sets, 'set')} of ${quantity(move.reps, 'rep')}`;
            return (
              <View key={move.id} style={s.row}>
                <View style={s.stem}>
                  {index < moves.length - 1 && <View style={s.line} />}
                  <View style={s.leaf} />
                </View>
                <View style={s.description}>
                  <Type theme={theme} role="strong">{move.name}</Type>
                  <Type theme={theme} color={theme.muted}>
                    {target}{move.weighted && move.kg > 0 ? ` at ${loadLabel(move.kg, unit)}` : move.weighted ? ', No added weight' : ', Body weight'}
                  </Type>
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
  toggle: { minHeight: v3.size.pt48, justifyContent: 'center', paddingVertical: v3.space.s6 },
  summary: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: v3.space.s6 },
  stacked: { flexDirection: 'column', alignItems: 'center', gap: 0 },
  chevron: { justifyContent: 'center' },
  label: { fontFamily: v3.font.textSemibold, textAlign: 'center', flexShrink: 1 },
  trail: { marginHorizontal: v3.space.s8, paddingTop: v3.space.s8 },
  row: { flexDirection: 'row', gap: v3.space.s12 },
  stem: { width: v3.size.pt20, alignItems: 'center' },
  line: { position: 'absolute', top: v3.offset.pt12, bottom: -v3.offset.pt12, width: v3.size.pt2, backgroundColor: theme.line },
  leaf: { marginTop: v3.space.s6, width: v3.size.pt16, height: v3.size.pt13, borderTopLeftRadius: v3.radius.r13, borderBottomRightRadius: v3.radius.r13, backgroundColor: theme.action },
  description: { flex: 1, gap: v3.space.s2, paddingBottom: v3.space.s16 },
});
