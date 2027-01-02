// After a warning sign, or an answer in first launch that means the same: everything here waits. No check, no exercise, nothing easier, and no way round it.
import type { ComponentType } from 'react';
import { ScrollView, View } from 'react-native';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Icon, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Far, Sky, Top } from './parts';
import { sizes } from './tokens';

function Held() {
  const { go, home } = useForm(), styles = useStyles(), { bottom } = useSpot();
  return <Sky testID="check-held" tone="room"><Top coach={false} onClose={() => home('today')} /><ScrollView contentContainerStyle={[styles.all, { paddingBottom: bottom }]}><Arrive style={styles.page}>
    <View style={styles.say}><View style={styles.mark}><Icon name="shield-check" tone="action" /></View><Far>See someone first</Far><Txt role="sectionTitle">Your workouts and these checks wait until a doctor or nurse has seen you.</Txt><Txt>That’s so even if you feel better now. Everything you’ve saved stays here.</Txt></View>
    <View style={styles.end}><Button testID="hold-help" label="When to get help" onPress={() => go('get-help')} /><Button kind="quiet" style={styles.white} testID="hold-today" label="Go to Today" onPress={() => home('today')} /></View>
  </Arrive></ScrollView></Sky>;
}
/** A screen of this version that gives way while workouts are on hold. */
export function unlessHeld(Screen: ComponentType<{ p: Params }>) { return function Shown({ p }: { p: Params }) { const { s } = useForm(); return s.profile.onHold ? <Held /> : <Screen p={p} />; }; }
const useStyles = makeStyles(({ c }) => ({ all: { flexGrow: 1, paddingHorizontal: space.s24, paddingTop: space.s24 }, page: { flexGrow: 1, gap: space.s32 }, say: { gap: space.s16 }, mark: { ...sizes.held, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, end: { marginTop: 'auto', gap: space.s12 }, white: { backgroundColor: c.panel } }));
