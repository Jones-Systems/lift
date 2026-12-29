import { StyleSheet, View } from 'react-native';
import { p } from '../deep';
import { Button, Txt } from '../kit';
import { Stride } from '../motion';
import type { Live } from './useSession';

/** What was just changed in the workout, with the way back beside it. It stays until the next set is logged. */
export function Changed({ live }: { live: Live }) {
  if (!live.changed) return null;
  return (
    <Stride from="right" far={18}>
      <View style={s.line} testID="workout-changed">
        <Txt role="lead" header={false} live style={s.words}>{live.changed}</Txt>
        <Button compact kind="soft" label="Undo" hint="Puts the workout back as it was" onPress={live.undoChange} testID="changed-undo" style={s.undo} />
      </View>
    </Stride>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: p.size.touch },
  words: { flexGrow: 1, flexBasis: 0 },
  undo: { flexShrink: 0, paddingHorizontal: p.space.m },
});
