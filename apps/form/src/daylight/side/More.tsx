// Everything else. The movements stand in a row at the top, the places you go now and then are words in two columns, and the account is last.
import { View } from 'react-native';
import { picks, sayPlus, useAccount, wayName } from '../../whole/areas/account/facts';
import { soreNames } from '../../whole/core/care';
import { useForm } from '../../whole/core/store';
import { Icon, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { movements } from '../../movements/data/movements';
import { Flow, Line, Top } from './parts';
import { useSeam } from './Stand';
import { sizes, tone } from './tokens';

export function More() {
  const { s, go, home } = useForm(), styles = useStyles(), { edge, width } = useSeam(), { roomy } = useLook(), [a] = useAccount(), sore = soreNames(s), { profile } = s, faces = picks(s, ['overhead-press', 'goblet-squat', 'one-arm-row', 'split-squat', 'bicep-curl'], roomy ? 3 : 5), each = Math.min(80, (width - edge * 2) / faces.length);
  const places: { id: string; word: string; sub: string; icon: IconName; run: () => void }[] = [{ id: 'snacks', word: 'Short sessions', sub: '3 to 5 minutes', icon: 'timer', run: () => go('snacks') }, { id: 'people', word: 'Your people', sub: 'Groups and cheers', icon: 'users-round', run: () => home('people') }, { id: 'body', word: 'Body and health', sub: profile.onHold ? 'Workouts are on hold' : sore.length ? `Going easy: ${sore.join(', ')}` : 'Sore or unwell', icon: 'heart', run: () => go('body') }, { id: 'goals', word: 'Goals', sub: 'What you want to do', icon: 'target', run: () => go('goals') }, { id: 'learn', word: 'Learn', sub: 'Short reads', icon: 'book-open', run: () => go('learn') }, { id: 'reminders', word: 'Reminders', sub: 'When and how', icon: 'bell', run: () => go('reminders') }];
  return <View testID="more" style={styles.page}><Top title="More" /><Flow>
    <Tap testID="more-library" label={`Movements, ${movements.length} to look through`} onPress={() => go('library')} style={[styles.hero, { paddingHorizontal: edge }]}><View style={styles.heroHead}><Txt role="exerciseTitle" style={styles.grow}>{`${movements.length} movements`}</Txt><Icon name="chevron-right" /></View><View style={styles.faces}>{faces.map((id) => <Pic key={id} id={id} box={each} plain />)}</View></Tap>
    <View style={[styles.places, { paddingHorizontal: edge }]}>{places.map((x) => <Tap key={x.id} testID={`more-${x.id}`} label={`${x.word}. ${x.sub}`} onPress={x.run} style={[styles.place, roomy ? styles.wide : sizes.half2]}><Icon name={x.icon} tone="action" /><View style={styles.grow}><Txt role="bodyStrong">{x.word}</Txt><Txt role="meta" tone={x.id === 'body' && (profile.onHold || sore.length) ? 'care' : 'soft'}>{x.sub}</Txt></View></Tap>)}</View>
    <View style={{ paddingHorizontal: edge }}><Line testID="more-account" icon="user-round" title={profile.name || 'Add your name'} sub={a.way ? `Signed in with ${wayName[a.way]}` : 'Not signed in. Workouts are only on this phone.'} onPress={() => go('account')} /><Line testID="more-settings" icon="settings" title="Settings" sub="Text size, rest, pounds or kilograms" onPress={() => go('settings')} /><Line testID="more-membership" icon="star" title="Membership" sub={sayPlus(a.plus)} onPress={() => go('membership')} /><Line testID="more-help" icon="circle-question-mark" title="Help" onPress={() => go('help')} /></View></Flow></View>;
}
const useStyles = makeStyles(({ c }) => ({ page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, hero: { backgroundColor: tone.more, ...sizes.block, paddingTop: space.s16, paddingBottom: space.s12, gap: space.s8 }, heroHead: { flexDirection: 'row', alignItems: 'center' }, faces: { flexDirection: 'row', justifyContent: 'space-between' }, places: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: space.s20, paddingBottom: space.s16, rowGap: space.s8 }, place: { flexDirection: 'row', gap: space.s12, paddingRight: space.s12, minHeight: size.button, paddingVertical: space.s8 }, wide: { width: '100%' } }));
