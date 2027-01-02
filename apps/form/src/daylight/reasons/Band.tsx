// A reason, large: its words, and the person doing the movement closest to it. The same head stands on home and at the top of its page,
// so the one can grow into the other.
import type { ReactNode } from 'react';
import { Animated, View } from 'react-native';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { useForm } from '../../whole/core/store';
import { at, gutter } from './tokens';
import { leadOf, type Reason } from './why';

/** `t` runs from 0, as it lies on home, to 1, open. */
export function BandHead({ reason, live, t, rise = 0, children }: { reason: Reason; /** Moves. Only one person on a page does. */ live: boolean; t?: Animated.Value; /** How far the head comes down to clear the clock and the way back. */ rise?: number; children?: ReactNode }) {
  const styles = useStyles(), { s } = useForm(), { narrow, roomy, short } = useLook(), id = leadOf(s, reason), small = short || narrow;
  const a = small ? at.personShort : at.person, b = small ? at.personOpenShort : at.personOpen, low = small ? at.headLeastShort : at.headLeast, high = small ? at.openLeastShort : at.openLeast;
  const to = (x: number, y: number) => (t ? t.interpolate({ inputRange: [0, 1], outputRange: [x, y] }) : x);
  const who = live ? <Person id={id} /> : <Pic id={id} box={small ? at.personShort : at.person} start plain />;
  // In large text the words need the whole width, so the person stands at the end of the lines under the title, never below them.
  if (roomy) return <Animated.View style={[styles.head, { paddingTop: to(at.band.paddingTop, at.band.paddingTop + rise) }]}><Txt role={small ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{reason.title}</Txt>
    {children ? <View style={styles.beside}><View style={styles.words}>{children}</View><View pointerEvents="none" style={{ width: small ? at.bandPersonShort : at.bandPerson, height: small ? at.bandPersonShort : at.bandPerson }}>{live ? who : <Pic id={id} box={small ? at.bandPersonShort : at.bandPerson} start plain />}</View></View> : null}</Animated.View>;
  return <Animated.View style={[styles.head, { paddingTop: to(at.band.paddingTop, at.band.paddingTop + rise), minHeight: to(low + at.band.paddingTop, high + rise) }]}>
    <Animated.View pointerEvents="none" style={[styles.person, t ? { width: b, height: b, transform: [{ scale: to(a / b, 1) }], transformOrigin: 'bottom right' } : { width: a, height: a }]}>{who}</Animated.View>
    <View style={small ? at.titleRoomShort : at.titleRoom}><Txt role={small ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{reason.title}</Txt>{children}</View>
  </Animated.View>;
}
const useStyles = makeStyles(() => ({
  head: { paddingHorizontal: gutter, paddingBottom: space.s8 }, person: { position: 'absolute', ...at.personOut }, beside: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s8 }, words: { flex: 1, minWidth: 0 },
}));
