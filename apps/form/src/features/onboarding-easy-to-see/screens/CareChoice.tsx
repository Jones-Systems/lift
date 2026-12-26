// The plain, even answers on the care pages. A sore spot carries a small swatch of its own cushion: tapped, the swatch
// goes to the stack as that cushion and leaves a tick in its place.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { type Cover, Swatch } from '../art/pillow';
import { Say, useLook } from '../look';
import { Settle, Tick } from '../parts';
import { measure as M } from '../tokens';
import { Hub } from './answer';
import { pick as P } from './choicetokens';

type Choice = Readonly<{ label: string; on: boolean; onPress: () => void; testID: string }>;

/** `cover` is missing for "Nothing right now": no cushion needed, so it has a plain ring. */
export function CareChip({ label, on, onPress, testID, cover, onLayout }: Choice & { cover?: Cover; onLayout?: (e: LayoutChangeEvent) => void }) {
  const { c } = useLook();
  let mark: ReactNode = <Hub on={on} size={P.swatch} hole="transparent" />;
  if (cover) mark = on ? <Settle from={1.4}><Tick size={P.swatch} color={c.onTick} back={c.tick} /></Settle> : <Swatch cover={cover} size={P.swatch} />;
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onPress} onLayout={onLayout}
      style={({ pressed }) => [s.chip, { backgroundColor: on ? c.chosen : c.tile, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
      <View style={s.mark}>{mark}</View>
      <Say role="strong" color={on ? c.onChosen : c.tileInk} style={s.shrink}>{label}</Say>
    </Pressable>
  );
}

export function CheckAnswer({ label, on, onPress, testID }: Choice) {
  const { c } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onPress}
      style={({ pressed }) => [s.answer, { backgroundColor: on ? c.chosen : c.tile, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      <Hub on={on} size={P.hub} hole="transparent" />
      <Say role="strong" color={on ? c.onChosen : c.tileInk} style={s.shrink}>{label}</Say>
    </Pressable>
  );
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  chip: { minHeight: M.target, borderRadius: M.target / 2, paddingLeft: P.chipLeft, paddingRight: P.chipRight, paddingVertical: M.tight, flexDirection: 'row', alignItems: 'center', gap: M.tight, maxWidth: '100%' },
  mark: { width: P.swatch, height: P.swatch },
  answer: { minHeight: P.answerTall, borderRadius: P.answerRadius, paddingLeft: M.gap, paddingRight: M.gap - 4, paddingVertical: M.gap - 4, flexDirection: 'row', alignItems: 'center', gap: M.gap - 4 },
});
