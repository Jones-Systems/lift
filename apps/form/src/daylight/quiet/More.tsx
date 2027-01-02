// Everything that is not needed every day, set like the contents page of a book: the name of each page, and where it stands now.
import { View } from 'react-native';
import { movements } from '../../movements/data/movements';
import { keepOf } from '../../whole/areas/snacks/keep';
import { NUMBER, places } from '../../whole/areas/snacks/sessions';
import { movedToday, myGroups, peopleStart, friendsOf } from '../../whole/areas/people/groups';
import { accountOf, hasPlus } from '../../whole/areas/account/facts';
import { keptOf } from '../../whole/areas/learn/data';
import { aboutStart } from '../../whole/areas/people/about';
import { plural } from '../../whole/core/facts';
import { soreNames, suitable } from '../../whole/core/care';
import { useForm } from '../../whole/core/store';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { shortDate } from '../../whole/core/dates';
import { Leaf, Part, Serif } from './parts';
import { hair, k, line } from './tokens';

export function More() {
  const { s, go, mine } = useForm(), [kept] = mine('people', peopleStart), group = myGroups(kept)[0], friends = group ? friendsOf(kept, group) : [], sore = soreNames(s), keep = keepOf(s), fits = suitable(s).length, [about] = mine('coach', aboutStart), goals = keptOf(s).goals.length, last = s.sessions[0], styles = useStyles(), account = accountOf(s), units = s.profile.units === 'kg' ? 'Kilograms' : 'Pounds';
  const parts: { title: string; rows: [id: string, name: string, now: string][] }[] = [
    { title: 'Training', rows: [['library', 'Movements', `${fits} of ${movements.length} suit you`], ['snacks', 'Short sessions', `${NUMBER[keep.minutes]} minutes ${places[keep.where].at}`], ['goals', 'Goals', goals ? plural(goals, 'goal') : 'None yet'], ['learn', 'Learn', '']] },
    { title: 'You', rows: [['body', 'Body and health', sore.length ? `Gentle with ${sore.join(', ')}` : 'Nothing sore'], ['about-you', 'What Coach knows', about.notes.length ? plural(about.notes.length, 'note') : 'Your workouts']] },
    { title: 'Others', rows: [['people', 'Your group', group ? `${friends.filter(movedToday).length} active today` : 'None yet'], ['share', 'Share a workout', last ? `Last one ${shortDate(last.date)}` : ''], ['trainer', 'Trainer or therapist', kept.trainer.stage === 'on' ? 'On' : '']] },
    { title: 'The app', rows: [['reminders', 'Reminders', keep.workout || keep.snack ? 'On' : 'Off'], ['membership', 'Membership', hasPlus(account) ? 'Plus' : ''], ['settings', 'Settings', units], ['account', 'Account', s.profile.name], ['help', 'Help, or report a problem', '']] },
  ];
  return <Leaf testID="more" title="More">{parts.map((p) => <Part key={p.title} title={p.title}><View style={styles.list}>{p.rows.map(([id, name, now]) => <Entry key={id} id={id} name={name} now={now} onPress={() => go(id)} />)}</View></Part>)}</Leaf>;
}
/** The name, a fine line across, and where it stands. */
function Entry({ id, name, now, onPress }: { id: string; name: string; now: string; onPress: () => void }) {
  const styles = useStyles(), { roomy, narrow } = useLook(), under = roomy || narrow;
  return <Tap testID={`more-${id}`} label={[name, now].filter(Boolean).join(', ')} onPress={onPress} style={[styles.entry, under && styles.tall]}><Serif as="name">{name}</Serif>{under || !now ? null : <View style={styles.leader} />}{now ? <Txt role="meta" tone="soft">{now}</Txt> : null}</Tap>;
}
const useStyles = makeStyles(({ c }) => ({ list: { marginTop: -space.s4, marginBottom: -space.s12 }, entry: { minHeight: k.tap, flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s12, paddingVertical: space.s8 }, tall: { flexDirection: 'column', gap: 0, alignItems: 'flex-start', borderBottomWidth: line.thin, borderBottomColor: hair }, leader: { flex: 1, height: line.thin, backgroundColor: hair } }));
