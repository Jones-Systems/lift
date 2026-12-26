import { StyleSheet, View } from 'react-native';
import type { Profile, Session } from '../../../contract';
import { countOf, setLabel } from '../model';
import { Rise } from '../motion';
import { Sun, theme, Txt } from '../ui';
import { skippedOf } from './change';
import { brief } from './Tiles';
import { d, light, w } from './tokens';

/** Every logged set, by exercise. A sun is full and ticked only when all of an exercise is in. */
export function SetList({ session, unit }: { session: Session; unit: Profile['unit'] }) {
  return session.plan.moves.map((move, index) => {
    const sets = session.entries.filter(entry => entry.moveId === move.id);
    if (!sets.length) return null;
    const planned = move.sets + skippedOf(session.plan, move.id);
    const whole = sets.length === planned;
    return (
      <Rise key={move.id} index={index} tilt={index % 2 ? -1 : 1}>
        <View style={[s.move, d.cut[index % 2 ? 'b' : 'a']]}>
          <Sun size={38} level={sets.length / planned} check={whole} />
          <View style={s.words}>
            <View style={s.name}>
              <Txt role="strong">{move.name}</Txt>
              {!whole && <Txt role="small" tone="muted">{`${sets.length} of ${countOf(planned, 'set')}`}</Txt>}
              {sets.every(entry => !entry.kg) && <Txt role="small" tone="muted">bodyweight</Txt>}
            </View>
            <View style={s.sets}>
              {sets.map((entry, i) => (
                <View key={i} style={s.set} accessible accessibilityLabel={`Set ${i + 1}, ${setLabel(entry, unit)}`}><Txt role="small">{brief(entry, unit)}</Txt></View>
              ))}
            </View>
          </View>
        </View>
      </Rise>
    );
  });
}

const s = StyleSheet.create({
  move: { flexDirection: 'row', gap: d.gap.md, padding: d.gap.md, backgroundColor: theme.card,
    shadowColor: light.shadow, shadowOpacity: d.solid, shadowRadius: d.gap.md, shadowOffset: { width: 0, height: d.gap.xs } as const, elevation: d.gap.hair },
  words: { flex: 1, gap: d.gap.xs },
  name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: d.gap.sm },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.xs },
  set: { ...w.round.tile, backgroundColor: light.butter, paddingHorizontal: d.gap.md, paddingVertical: d.gap.xs },
});
