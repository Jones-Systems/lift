// Other movements to pick from, each sketched on its own puddle of paint.
import { StyleSheet, View } from 'react-native';
import { EXERCISES, type Area, type ExerciseId } from '../core/library';
import { areaPaint, AREA_PAINT, Blot, c, paint, Sketch, sp, Tap, Txt, Underline } from './kit';

const AREAS: readonly { area: Area; name: string }[] = [
  { area: 'legs', name: 'Legs and hips' }, { area: 'push', name: 'Pushing' }, { area: 'pull', name: 'Pulling' }, { area: 'core', name: 'Your middle' },
];
/** Few enough to all be moving at once. */
const LIVELY = 4;

export function Choices({ ids, onPick }: { ids: readonly ExerciseId[]; onPick: (id: ExerciseId) => void }) {
  if (ids.length <= LIVELY) return <Spread ids={ids} onPick={onPick} playing />;
  return (
    <View style={styles.areas}>
      {AREAS.map(({ area, name }, i) => {
        const some = ids.filter((id) => EXERCISES[id].area === area);
        if (!some.length) return null;
        return (
          <View key={area}>
            <Underline color={paint[AREA_PAINT[area]].mid} seed={i + 3}><Txt role="hand" heading color={paint[AREA_PAINT[area]].deep}>{name}</Txt></Underline>
            <Spread ids={some} onPick={onPick} />
          </View>
        );
      })}
    </View>
  );
}

function Spread({ ids, onPick, playing = false }: { ids: readonly ExerciseId[]; onPick: (id: ExerciseId) => void; playing?: boolean }) {
  return (
    <View style={styles.spread}>
      {ids.map((id, i) => (
        <Tap key={id} accessibilityLabel={`${EXERCISES[id].name}. ${EXERCISES[id].why}`} onPress={() => onPick(id)} style={[styles.choice, i % 2 ? styles.lower : null]}>
          <View style={styles.art}>
            <Blot w={sp[140]} h={sp[112]} tone={areaPaint(id)} seed={i * 3 + id.length} delay={i * 70} style={styles.wash} />
            <Sketch exerciseId={id} size={sp[112]} square playing={playing} />
          </View>
          <Txt role="bodyStrong" align="center">{EXERCISES[id].name}</Txt>
          <Txt role="small" color={c.inkSoft} align="center">{EXERCISES[id].why}</Txt>
        </Tap>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  areas: { gap: sp[24] },
  spread: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: sp[14] },
  choice: { flexGrow: 1, flexShrink: 1, flexBasis: sp[140], maxWidth: sp[220], alignItems: 'center', paddingHorizontal: sp[6], paddingVertical: sp[8] },
  lower: { marginTop: sp[22] },
  art: { minHeight: sp[120], justifyContent: 'flex-end', alignItems: 'center', marginBottom: sp[4] },
  wash: { position: 'absolute', top: sp[8] },
});
