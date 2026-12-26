// The heading, the "so" line that says what an answer just changed, and round-ended chips, shared by the question pages.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Say, useLook } from '../look';
import { Glyph, Settle, Tick } from '../parts';
import { measure as M } from '../tokens';
import { page as P } from './screentokens';

export function Heading({ title, lead, children }: { title: string; lead?: string; children?: ReactNode }) {
  return (
    <View style={s.head}>
      <Say role="title" accessibilityRole="header">{title}</Say>
      {lead ? <Say role="lead">{lead}</Say> : null}
      {children}
    </View>
  );
}

export function Sub({ children }: { children: string }) {
  const look = useLook();
  const size = look.px('title') * 0.68;
  return <Say role="title" accessibilityRole="header" style={{ fontSize: size, lineHeight: size * 1.16 }}>{children}</Say>;
}

/** What the last answer did to the plan, in one line. It settles into focus each time it changes. */
export function So({ text, testID }: { text: string; testID?: string }) {
  const { c } = useLook();
  return (
    <View style={s.so} accessibilityLiveRegion="polite" testID={testID}>
      <View style={[s.soDot, { backgroundColor: c.ink }]}><Glyph name="next" size={M.bead * 2} color={c.onInk} /></View>
      <Settle key={text} from={1.07} style={s.fill}><Say role="strong">{text}</Say></Settle>
    </View>
  );
}

export function Chip({ label, on, onPress, testID, role = 'checkbox' }: { label: string; on: boolean; onPress: () => void; testID?: string; role?: 'checkbox' | 'radio' }) {
  const { c } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress}
      style={({ pressed }) => [s.chip, { backgroundColor: on ? c.chosen : c.tile, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
      {on ? <Settle from={1.12}><Tick size={M.bead * 2.4} color={c.onTick} back={c.tick} /></Settle> : null}
      <Say role="strong" color={on ? c.onChosen : c.tileInk} style={s.shrink}>{label}</Say>
    </Pressable>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  head: { gap: P.headGap, paddingTop: P.headTop, paddingBottom: M.gap },
  so: { flexDirection: 'row', alignItems: 'center', gap: M.tight + 2, minHeight: P.soMin, paddingVertical: M.tight },
  soDot: { width: M.check, height: M.check, borderRadius: M.check / 2, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: P.chipHeight, borderRadius: P.chipRadius, paddingHorizontal: P.chipPadX, paddingVertical: M.tight, flexDirection: 'row', alignItems: 'center', gap: M.tight, maxWidth: '100%' },
});
