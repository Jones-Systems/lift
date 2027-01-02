// The first line of a page: the way back or the page's name, and a place for one small control.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { gutter, k, sizes } from './tokens';
import { Round } from './words';

export function Top({ name, right, on = 'white' }: { name?: string; right?: ReactNode; on?: 'white' | 'light' }) {
  const { s, back, home } = useForm(), { canBack, top } = useSpot(), styles = useStyles(), who = s.profile.name || 'You';
  return <View style={[styles.top, { paddingTop: top }]}>{canBack ? <Round icon="chevron-left" on={on} label="Back" testID="back" onPress={back} /> : null}{name ? <Txt role="sectionTitle" accessibilityRole={canBack ? undefined : 'header'} numberOfLines={1} style={styles.grow}>{name}</Txt> : <View style={styles.grow} />}
    {right ?? (canBack ? null : <Tap testID="menu" label={`${who}. Settings and more`} onPress={() => home('more')} style={styles.initial}><Txt role="bodyStrong" maxFontSizeMultiplier={1.2}>{[...who][0]}</Txt></Tap>)}</View>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, top: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: gutter, paddingRight: space.s16, minHeight: k.line }, initial: { ...sizes.initial, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' } }));
