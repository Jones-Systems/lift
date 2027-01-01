// The calm place for everything someone needs now and then. Pictures for the big thing, tiles that say how things stand, then the person.
import { View } from 'react-native';
import { movements } from '../../../movements';
import { soreNames } from '../../core/care';
import { plural } from '../../core/facts';
import { useForm } from '../../core/store';
import { Icon, Page, Row, Rows, Tap, Txt, type IconName } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { keepOf } from '../snacks/keep';
import { sayClock } from '../snacks/pings';
import { picks, sayPlus, useAccount, wayName } from './facts';
import { sizes } from './tokens';


export function More() {
  const { s, go } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), [a] = useAccount(), r = keepOf(s), sore = soreNames(s), { profile, prefs } = s;
  const faces = picks(s, [...s.favorites, 'overhead-press', 'sit-to-stand', 'bicep-curl'], narrow ? 2 : 3);
  const body = profile.onHold ? 'Workouts are on hold' : sore.length ? `Going easy: ${sore.join(', ')}` : 'Sore or unwell';
  const sizeWord = prefs.text === 'standard' ? 'Text size, rest, pounds or kilograms' : `${prefs.text === 'large' ? 'Large' : 'Largest'} text, rest, ${profile.units === 'kg' ? 'kilograms' : 'pounds'}`;
  return <Page testID="more" title="More">
    <View style={styles.group}>
      <Tap testID="more-library" label={`Movements. ${movements.length} to look through`} onPress={() => go('library')} style={styles.wide}>
        <View style={styles.grow}><Txt role="sectionTitle">Movements</Txt><Txt tone="soft">{`${movements.length} to learn or add`}</Txt></View>
        {roomy ? null : <View style={styles.pics}>{faces.map((id) => <View key={id} style={styles.pic}><Pic id={id} box={narrow ? 52 : 64} plain /></View>)}</View>}
      </Tap>
      <View style={styles.tiles}>
        <Tile icon="zap" testID="more-snacks" title="Short sessions" sub="3 to 5 minutes" onPress={() => go('snacks')} />
        <Tile icon="heart" testID="more-body" title="Body and health" sub={body} care={profile.onHold || sore.length > 0} onPress={() => go('body')} />
        <Tile icon="book-open" testID="more-learn" title="Learn" sub="Short reads" onPress={() => go('learn')} />
        <Tile icon="bell" testID="more-reminders" title="Reminders" sub={r.workout ? `Workouts, ${sayClock(r.workoutAt)}` : r.snack ? `Short sessions, ${sayClock(r.snackAt)}` : 'Off'} onPress={() => go('reminders')} />
      </View>
    </View>
    <Rows>
      <Row testID="more-account" left={<Face name={profile.name} />} title={profile.name || 'Add your name'} sub={a.way ? `Signed in with ${wayName[a.way]}` : 'Not signed in. Workouts are only on this phone.'} onPress={() => go('account')} />
      <Row icon="message-circle" testID="more-about" title="About you" sub="What you’ve told Coach" onPress={() => go('about-you')} />
      <Row icon="star" testID="more-membership" title="Membership" sub={sayPlus(a.plus)} tone={a.plus.kind === 'unpaid' ? 'care' : undefined} onPress={() => go('membership')} />
      <Row icon="settings" testID="more-settings" title="Settings" sub={sizeWord} onPress={() => go('settings')} />
      <Row icon="circle-question-mark" testID="more-help" title="Help" onPress={() => go('help')} />
      {a.old === 'soon' ? <Row icon="refresh-cw" testID="more-update" title="A newer Form is ready" sub="Update when it suits you" onPress={() => go('old-version')} /> : null}
    </Rows>
    {s.sessions.length ? <Txt role="meta" tone="soft" style={styles.end}>{`${plural(s.sessions.length, 'workout')} ${a.way ? 'kept in your account' : 'kept on this phone'}`}</Txt> : null}
  </Page>;
}
/** First letter of a name. Just a mark while there is no name. */
export function Face({ name }: { name: string }) {
  const styles = useStyles(), letter = [...name.trim()][0];
  return <View aria-hidden style={styles.face}>{letter ? <Txt role="button" tone="action">{letter.toUpperCase()}</Txt> : <Icon name="user-round" tone="action" />}</View>;
}
function Tile({ icon, title, sub, care, onPress, testID }: { icon: IconName; title: string; sub: string; care?: boolean; onPress: () => void; testID: string }) {
  const styles = useStyles();
  return <Tap testID={testID} label={`${title}, ${sub}`} onPress={onPress} down={styles.down} style={styles.tile}><Icon name={icon} tone="action" box={26} /><View style={styles.words}><Txt role="bodyStrong">{title}</Txt><Txt role="meta" tone={care ? 'care' : 'soft'}>{sub}</Txt></View></Tap>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, group: { gap: space.s12 }, wide: { backgroundColor: c.stage, borderRadius: size.radius, paddingVertical: space.s20, paddingLeft: space.s20, paddingRight: space.s12, gap: space.s8, flexDirection: 'row', alignItems: 'center' }, pics: { flexDirection: 'row' }, pic: sizes.pics,
  tiles: { flexDirection: roomy ? 'column' : 'row', flexWrap: roomy ? 'nowrap' : 'wrap', gap: space.s12 },
  tile: { flexGrow: 1, flexBasis: roomy ? 'auto' : '40%', ...(roomy ? { flexDirection: 'row', alignItems: 'center' } : sizes.tile), justifyContent: roomy ? 'flex-start' : 'space-between', backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line, padding: space.s14, gap: space.s8 }, words: roomy ? { flex: 1, minWidth: 0 } : {}, down: { backgroundColor: c.quiet },
  face: { ...sizes.avatar, backgroundColor: c.chosen, alignItems: 'center', justifyContent: 'center' }, end: { textAlign: 'center' },
}));
