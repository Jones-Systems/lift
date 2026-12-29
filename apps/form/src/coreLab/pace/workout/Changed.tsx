import { StyleSheet, View } from 'react-native';
import { p } from '../deep';
import { Button, Txt } from '../kit';
import { setWords } from '../model';
import { Stride } from '../motion';
import { slotsOf, type Live } from './useSession';

/** What was just changed in the workout or in a logged set, with the way back beside it. It stays until the next set is logged. */
export function Changed({ live, brief = false }: { live: Live; /** Larger words on a small phone, so only the change itself is named. */ brief?: boolean }) {
  if (!live.changed) return null;
  const { changedSet: at, plan, entries, unit } = live;
  return (
    <Stride from="right" far={18}>
      <View style={s.line} testID="workout-changed">
        <View style={s.words}>
          <Txt role="lead" header={false} live>{live.changed}</Txt>
          {at !== undefined && !brief && <Txt role="detail">{`${slotsOf(plan)[at].move.name} · ${setWords(entries[at], unit)}`}</Txt>}
        </View>
        <Button compact kind="soft" label="Undo" hint={at === undefined ? 'Puts the workout back as it was' : 'Puts the set back as it was'} onPress={live.undoChange} testID="changed-undo" style={s.undo} />
      </View>
    </Stride>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: p.size.touch },
  words: { flexGrow: 1, flexBasis: 0 },
  undo: { flexShrink: 0, paddingHorizontal: p.space.m },
});
