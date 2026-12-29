import { StyleSheet, View } from 'react-native';
import type { Profile, Session } from '../../../contract';
import { Still } from '../Turnable';
import { countOf, setLabel } from '../model';
import { Rise } from '../motion';
import { Txt, useGround, useLarge } from '../ui';
import { skippedOf } from './change';
import { brief } from './Tiles';
import { d } from './tokens';

/** Everything logged, exercise by exercise. */
export function SetList({ session, unit }: { session: Session; unit: Profile['unit'] }) {
  const ground = useGround();
  const large = useLarge();
  return session.plan.moves.map((move, index) => {
    const sets = session.entries.filter(entry => entry.moveId === move.id);
    if (!sets.length) return null;
    const planned = move.sets + skippedOf(session.plan, move.id);
    return (
      <Rise key={move.id} index={index}>
        <View style={s.move}>
          {!large && <Still move={{ ...move, kg: sets[0].kg }} size={d.touch + d.gap.lg} />}
          <View style={s.words}>
            <View style={s.name}>
              <Txt role="strong">{move.name}</Txt>
              {sets.length < planned && <Txt role="small" tone="muted">{`${sets.length} of ${countOf(planned, 'set')}`}</Txt>}
              {sets.every(entry => !entry.kg) && <Txt role="small" tone="muted">bodyweight</Txt>}
            </View>
            <View style={s.sets}>
              {sets.map((entry, i) => (
                <View key={i} style={[s.set, { backgroundColor: ground.panel }]} accessible accessibilityLabel={`Set ${i + 1}, ${setLabel(entry, unit)}`}>
                  <Txt role="small">{brief(entry, unit)}</Txt>
                </View>
              ))}
            </View>
          </View>
        </View>
      </Rise>
    );
  });
}

const s = StyleSheet.create({
  move: { flexDirection: 'row', alignItems: 'center', gap: d.gap.lg },
  words: { flex: 1, gap: d.gap.sm },
  name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: d.gap.sm },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.xs },
  set: { borderRadius: d.round.sm, paddingHorizontal: d.gap.md, paddingVertical: d.gap.xs },
});
