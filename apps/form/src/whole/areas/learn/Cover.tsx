// The full-screen moments of this area: the person on the calm stage, one question or step under them. Built like the workout,
// so a check-in at the start of one feels like part of it.
import { useRef, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { IconButton, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Person } from '../../person';
import { useSpot } from '../../place';
import { CoachButton } from '../../Shell';
import { sizes } from './tokens';
import { useForm } from '../../core/store';

export function Cover({ testID, id, playing = true, where, over, onBack, onClose, children, footer, tall, follow, film }: {
  testID: string; /** The movement shown. */ id?: string; playing?: boolean; /** "1 of 3" */ where?: string; /** Drawn over the person. */ over?: ReactNode; /** One step back inside this moment. */ onBack?: () => void; onClose?: () => void; children: ReactNode; footer?: ReactNode; /** No person: words from the top. */ tall?: boolean; /** The person is their own video, from the camera. */ film?: boolean; /** Keeps the newest words in view, such as a note being added. */ follow?: boolean;
}) {
  // On a small phone with the largest text, words come before the picture and everything scrolls.
  const styles = useStyles(), { back } = useForm(), { top, bottom } = useSpot(), { roomy, short } = useLook(), scroll = useRef<ScrollView>(null), tight = short && roomy, whole = tall || (tight && !over);
  return <View testID={testID} style={[styles.page, { paddingTop: top }]}>
    <View style={styles.bar}><IconButton bare icon={onBack ? 'chevron-left' : 'x'} label={onBack ? 'Back' : 'Close'} testID="cover-close" onPress={onBack ?? onClose ?? back} />{where ? <Txt role="bodyStrong" digits>{where}</Txt> : null}<CoachButton small /></View>
    {whole ? null : <View testID={film ? 'film' : undefined} style={[styles.room, (short || roomy) && styles.roomShort]}>{id ? <Person key={id} id={id} playing={playing} /> : null}{over}</View>}
    <View style={[styles.panel, whole && styles.panelTall]}><ScrollView ref={scroll} onContentSizeChange={() => { if (follow) scroll.current?.scrollToEnd({ animated: true }); }} testID={`${testID}-scroll`} keyboardShouldPersistTaps="handled" style={[styles.scroll, whole && styles.scrollTall]} contentContainerStyle={styles.words}>{children}{tight && footer ? <View style={styles.inside}>{footer}</View> : null}</ScrollView>{footer && !tight ? <View style={[styles.foot, { paddingBottom: bottom }]}>{footer}</View> : <View style={{ height: bottom }} />}</View>
  </View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  page: { flex: 1, backgroundColor: c.stage }, bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: space.s12, paddingRight: size.gutter },
  room: { flexGrow: 1, flexShrink: 1, flexBasis: 0, ...sizes.room }, roomShort: { ...sizes.roomShort }, panel: { flexShrink: 1, backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, overflow: 'hidden' }, panelTall: { flex: 1, marginTop: space.s8 },
  scroll: { flexGrow: 0, flexShrink: 1 }, scrollTall: { flexGrow: 1 }, words: { paddingHorizontal: size.gutter, paddingTop: short ? space.s16 : space.s20, paddingBottom: space.s16, gap: space.s16 }, inside: { gap: space.s4 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s8, gap: space.s4 },
}));
