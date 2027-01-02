// Two equal ways, as two tall pictures with the same words and the same button under each. Under each other when the text is large.
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { at } from './tokens';

export type Door = { testID: string; title: string; sub: string; button: string; picture: ReactNode; onPress: () => void };
export const Arriving = ({ children }: { children: ReactNode }) => <Arrive style={{ flex: 1 }}>{children}</Arrive>;
export function Doors({ title, line, items, foot, top, bottom, high, back }: { /** Shows the way back. */ back?: boolean; title: string; line?: string; items: readonly [Door, Door]; foot?: string; top: number; bottom: number; high: number;}) {
  const styles = useStyles(), { roomy } = useLook(), { back: goBack } = useForm();
  return <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: top + space.s8, paddingBottom: bottom + space.s12 }]}>
    {back ? <View style={styles.back}><IconButton icon="chevron-left" label="Back" testID="back" onPress={goBack} /></View> : null}
    <View style={styles.head}><Txt role="display" accessibilityRole="header">{title}</Txt>{line ? <Txt tone="soft">{line}</Txt> : null}</View>
    <View style={styles.doors}>{items.map((d) => <View key={d.testID} style={styles.door}>
      <Tap testID={`${d.testID}-picture`} label={`${d.title}. ${d.sub}`} onPress={d.onPress} style={{ height: roomy ? Math.round(high * 0.8) : high }}>{d.picture}</Tap>
      <View style={styles.words}><Txt role="sectionTitle">{d.title}</Txt><Txt role="meta" tone="soft">{d.sub}</Txt></View>
      <View style={styles.press}><Button testID={d.testID} label={d.button} onPress={d.onPress} style={at.doorButton} /></View>
    </View>)}</View>
    {foot ? <Txt role="meta" tone="soft" style={styles.foot}>{foot}</Txt> : null}
  </ScrollView>;
}
const useStyles = makeStyles(({ roomy }) => ({
  scroll: { flexGrow: 1 }, back: { paddingHorizontal: size.gutter, paddingBottom: space.s12 }, head: { paddingHorizontal: size.gutter, gap: space.s8, paddingBottom: space.s16 }, doors: { flexDirection: roomy ? 'column' : 'row', ...at.pair, flexGrow: 1 }, door: roomy ? { paddingBottom: space.s24 } : at.halfWide,
  words: { ...at.door, flexGrow: 1 }, press: { paddingHorizontal: space.s12, paddingTop: space.s16 }, foot: { textAlign: 'center' as const, paddingHorizontal: size.gutter, paddingTop: space.s16 },
}));
