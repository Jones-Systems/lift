import { StyleSheet, View } from 'react-native';
import { Rise, Tap } from '../motion';
import { Txt, useGround } from '../ui';
import { d, w } from './tokens';

export type Note = { text: string; undo(): void };

/** What help has just changed, with the way back beside it. */
export function Changed({ text, undo }: Note) {
  const ground = useGround();
  return (
    <Rise distance={14}>
      <View accessibilityLiveRegion="polite" style={[s.row, { backgroundColor: ground.panelOn }]}>
        <Txt style={s.words}>{text}</Txt>
        <Tap accessibilityLabel="Change back" onPress={undo} style={s.back}><Txt role="strong" tone="action">Change back</Txt></Tap>
      </View>
    </Rise>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: d.gap.sm, paddingLeft: d.gap.md, paddingVertical: d.gap.xs, borderRadius: d.round.md },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: w.noteWords },
  back: { minHeight: d.touch, justifyContent: 'center', paddingHorizontal: d.gap.md },
});
