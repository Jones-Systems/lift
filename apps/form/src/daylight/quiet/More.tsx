// Everything that is not needed every day. No list: each page shows the one thing it knows, large, with its name under it, like the numbers
// page of a magazine.
import { View } from 'react-native';
import { movements } from '../../movements/data/movements';
import { keepOf } from '../../whole/areas/snacks/keep';
import { sayClock } from '../../whole/areas/snacks/pings';
import { movedToday, myGroups, peopleStart, friendsOf } from '../../whole/areas/people/groups';
import { accountOf } from '../../whole/areas/account/facts';
import { keptOf } from '../../whole/areas/learn/data';
import { reads } from '../../whole/areas/learn/Learn';
import { aboutStart } from '../../whole/areas/people/about';
import { soreSpots, suitable, titlePlace } from '../../whole/core/care';
import { shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Leaf, Row, Rule, Serif, Steady } from './parts';
import { hair, k, line, type TypeId } from './tokens';

type Fact = { id: string; /** What is large. */ big: string; name: string; /** Says it in full. */ say: string };
export function More() {
  const { s, go, mine } = useForm(), styles = useStyles(), { roomy, narrow, short } = useLook(), [people] = mine('people', peopleStart), [about] = mine('coach', aboutStart), group = myGroups(people)[0], active = group ? friendsOf(people, group).filter(movedToday).length : 0, sore = soreSpots(s), keep = keepOf(s), fits = suitable(s).length, learn = keptOf(s), goals = learn.goals.length, toRead = Object.keys(reads).filter((x) => !learn.read.includes(x)).length, { plus } = accountOf(s), at = keep.workout ? sayClock(keep.workoutAt) : keep.snack ? sayClock(keep.snackAt) : 'Off', [time, half] = at.split(' ');
  const facts: Fact[] = [
    { id: 'goals', big: goals ? `${goals}` : 'None', name: goals === 1 ? 'goal' : goals ? 'goals' : 'yet, of your goals', say: goals ? `Goals, ${goals}` : 'Goals, none yet' }, { id: 'snacks', big: `${keep.minutes}`, name: 'minute sessions', say: 'Short sessions' },
    { id: 'people', big: group ? `${active}` : 'You', name: group ? 'active in your group today' : 'No group yet', say: group ? `Your group, ${active} active today` : 'Your group, none yet' }, { id: 'learn', big: toRead ? `${toRead}` : 'All', name: toRead ? 'short reads for you' : 'short reads done', say: 'Learn' },
    { id: 'body', big: sore.length ? titlePlace(sore[0]).replace(/^The /, '') : 'Well', name: sore.length ? 'sore. Body and health' : 'Body and health', say: sore.length ? `Body and health. ${titlePlace(sore[0])} is sore` : 'Body and health. Nothing sore' }, { id: 'reminders', big: time, name: half ? `${half}, your reminder` : 'Reminders', say: `Reminders, ${at}` },
    { id: 'about-you', big: about.notes.length ? `${about.notes.length}` : 'You', name: about.notes.length === 1 ? 'note Coach keeps' : about.notes.length ? 'notes Coach keeps' : 'What Coach knows', say: 'What Coach knows about you' }, { id: 'membership', big: plus.kind === 'unpaid' ? 'Unpaid' : plus.kind === 'ended' ? 'Ended' : 'Plus', name: plus.kind === 'on' ? `renews ${shortDate(plus.date)}` : 'Membership', say: 'Membership' },
  ];
  const size = (big: string): TypeId => (big.length < 3 ? short || narrow ? 'count' : 'huge' : big.length < 6 ? short || narrow ? 'titleShort' : 'count' : 'leadShort');
  return <Leaf testID="more" flush head={<Tap testID="more-library" label={`Every movement, ${fits} of ${movements.length} suit you`} onPress={() => go('library')} style={styles.lead}><Serif as={short || narrow ? 'clockShort' : 'clock'} cap={1} digits>{`${fits}`}</Serif><View style={styles.leadWords}><Serif as={short || narrow ? 'cue' : 'leadShort'} cap={1.2} accessibilityRole="header">movements</Serif><Txt tone="soft">{fits === movements.length ? 'All of them suit you' : `of ${movements.length} suit you`}</Txt></View></Tap>}>
    <Rule ink /><View style={roomy ? undefined : styles.grid}>{facts.map((f, i) => <Tap key={f.id} testID={`more-${f.id}`} label={f.say} onPress={() => go(f.id)} style={[roomy ? styles.wide : styles.cell, !roomy && i % 2 === 0 && styles.left]}><View style={roomy ? undefined : styles.box}><Serif as={roomy ? 'lead' : size(f.big)} cap={1} digits numberOfLines={roomy ? undefined : 2}>{f.big}</Serif></View><Steady to={1.5}><Txt style={roomy ? styles.grow : undefined}>{f.name}</Txt></Steady></Tap>)}</View>
    <View style={styles.rest}>{([['settings', 'Settings'], ['account', `Account, ${s.profile.name || 'you'}`], ['trainer', 'A trainer or therapist'], ['share', 'Share a workout'], ['help', 'Help, or report a problem']] as const).map(([id, name]) => <Row key={id} serif={false} testID={`more-${id}`} title={name} onPress={() => go(id)} />)}</View></Leaf>;
}
const useStyles = makeStyles(({ short }) => ({
  grow: { flex: 1, minWidth: 0 }, lead: { flexDirection: 'row', alignItems: 'flex-end', flexWrap: 'wrap', columnGap: space.s12, paddingBottom: space.s8 }, leadWords: { paddingBottom: short ? space.s8 : space.s16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' }, cell: { width: k.half, borderBottomWidth: line.thin, borderBottomColor: hair, paddingVertical: space.s12, paddingLeft: space.s16 }, left: { borderRightWidth: line.thin, borderRightColor: hair, paddingLeft: 0, paddingRight: space.s12 }, box: { minHeight: short ? k.corner / 2 : k.picBig - space.s8, justifyContent: 'flex-end' },
  wide: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' as const, columnGap: space.s12, borderBottomWidth: line.thin, borderBottomColor: hair, paddingVertical: space.s8 }, rest: { paddingTop: space.s16 },
}));
