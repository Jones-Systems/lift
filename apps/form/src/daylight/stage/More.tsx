// Everything you need now and then. Five small people stand for the five places to look around in; the rest is words.
import { View } from 'react-native';
import { keepOf } from '../../whole/areas/snacks/keep';
import { sayClock } from '../../whole/areas/snacks/pings';
import { picks, sayPlus, useAccount, wayName } from '../../whole/areas/account/facts';
import { textName } from '../../whole/areas/account/Settings';
import { soreNames } from '../../whole/core/care';
import { nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Tap } from '../../whole/kit';
import { Txt } from './Txt';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { movements } from '../../movements';
import { Doors } from './bits';
import { Board } from './Board';
import { k } from './tokens';

export function More(_: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), [a] = useAccount(), r = keepOf(s), sore = soreNames(s), { profile, prefs } = s, [lead = 'calf-raise', ...rest] = picks(s, [...s.favorites, 'goblet-squat', 'sit-to-stand', 'wall-push-up', 'bicep-curl', 'calf-raise'], 5), sign = (i: number) => rest[i] ?? lead;
  const places = [{ id: 'library', word: 'Moves', pic: sign(0), sub: `${movements.length} to look through` }, { id: 'snacks', word: 'Short', pic: sign(1), sub: 'Short sessions, 2 to 5 minutes' }, { id: 'body', word: 'Body', pic: 'calf-raise', sub: 'Sore, unwell, health numbers' }, { id: 'goals', word: 'Goals', pic: sign(2), sub: 'What you want to do well' }, { id: 'learn', word: 'Learn', pic: sign(3), sub: 'Short reads' }];
  const text = prefs.text === 'standard' ? 'Text size, colors, rest, units' : `${textName(prefs.text)} text, ${profile.units === 'kg' ? 'kilograms' : 'pounds'}`;
  return <Board testID="more" title={profile.name || 'More'} line={s.sessions.length ? `${plural(s.sessions.length, 'workout')} ${a.way ? 'kept in your account' : 'kept on this phone only'}` : undefined} scene={{ id: lead, title: nameOf(lead), line: s.favorites[0] === lead ? 'Your favorite' : 'One to try' }} acts={{ tap: () => go('movement', { id: lead }), tapLabel: `Open ${nameOf(lead)}` }}
    under={<View style={styles.crowd}>{places.map((x) => <Tap key={x.id} testID={`more-${x.id}`} label={`${x.word}. ${x.sub}`} onPress={() => go(x.id)} style={styles.one}><Pic id={x.pic} box={narrow || roomy ? k.figureSmall : k.figure} plain playing={false} /><Txt role={narrow ? 'caption' : 'bodyStrong'} numberOfLines={1} maxFontSizeMultiplier={narrow ? 1.1 : 1.2}>{x.word}</Txt></Tap>)}</View>}>
    <Doors list={[
      (profile.onHold || sore.length > 0) && { id: 'more-care', title: profile.onHold ? 'Workouts are on hold' : `Going easy: ${sore.join(', ')}`, sub: profile.onHold ? 'What to do' : 'How is it now?', care: true, onPress: () => go(profile.onHold ? 'safety' : 'body') },
      { id: 'more-settings', title: 'Settings', sub: text, onPress: () => go('settings') }, { id: 'more-reminders', title: 'Reminders', sub: r.workout ? `Workouts, ${sayClock(r.workoutAt)}` : r.snack ? `Short sessions, ${sayClock(r.snackAt)}` : 'Off', onPress: () => go('reminders') },
      { id: 'more-account', title: 'Your account', sub: a.way ? `Signed in with ${wayName[a.way]}` : 'Not signed in', care: !a.way, onPress: () => go('account') }, { id: 'more-membership', title: 'Membership', sub: sayPlus(a.plus), care: a.plus.kind === 'unpaid', onPress: () => go('membership') },
      { id: 'more-about', title: 'What Coach knows', sub: 'Read it, change it', onPress: () => go('about-you') }, { id: 'more-week', title: 'Your body this week', sub: 'Sets for each part', onPress: () => go('week-body') },
      { id: 'more-help', title: 'Help', sub: 'Answers, or write to us', onPress: () => go('help') }, a.old === 'soon' && { id: 'more-update', title: 'A newer Form is ready', sub: 'Update when it suits you', onPress: () => go('old-version') },
    ]} />
  </Board>;
}
const useStyles = makeStyles(() => ({ crowd: { flexDirection: 'row', marginHorizontal: size.gutter }, one: { flex: 1, minWidth: 0, alignItems: 'center', gap: space.s4, minHeight: size.target } }));
