// The menu: short lines in large type, each with what is true about it right now. Opening it is never a detour, because the facts answer most questions.
import { View } from 'react-native';
import { movements } from '../../movements/data/movements';
import { soreNames, suitable } from '../../whole/core/care';
import { longDay, shortDate, TODAY, weekOf } from '../../whole/core/dates';
import { nameOf, nextWorkout, plural, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Arrive, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { keptOf } from '../../whole/areas/learn/data';
import { groups, peopleStart } from '../../whole/areas/people/groups';
import { wash } from '../shared/tokens';
import { onDay } from './facts';
import { Page } from './page';
import { capital, sayList } from './say';
import { k } from './tokens';

export function Menu() {
  const { s, go, mine } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), stack = roomy || narrow, [people] = mine('people', peopleStart), w = todays(s), next = nextWorkout(s), week = weekOf(TODAY), done = s.sessions.filter((x) => week.includes(x.date) && !x.snack).length, planned = s.workouts.filter((x) => week.includes(x.date)).length, sore = soreNames(s);
  const friends = groups.filter((g) => !people.left.includes(g.id)).flatMap((g) => g.friends), started = friends.filter((f) => f.today === 'doing'), fine = suitable(s).length, short = s.sessions.filter((x) => week.includes(x.date) && x.snack).length, aims = keptOf(s).goals, m = s.live?.moves[s.live.at];
  const lines: [name: string, words: string, fact: string][] = [
    ...(s.live ? [['workout', 'My workout', m ? `${nameOf(m.id)}, set ${s.live.set + 1} of ${m.sets.length}` : 'Every set is done'] as [string, string, string]] : []),
    ['today', 'Today', w ? (w.done ? `${w.name}, done` : `${w.name}, ${w.minutes} minutes`) : 'A rest day'],
    ['plan', 'My plan', next ? `${next.name}, ${onDay(next.date, shortDate)}` : 'Nothing planned yet'],
    ['progress', 'How I’m doing', planned ? `${done} of ${planned} ${planned === 1 ? 'workout' : 'workouts'} this week` : s.sessions.length ? `Last one on ${shortDate(s.sessions[0].date)}` : 'Starts with your first workout'],
    ['people', 'My people', started.length ? `${sayList(started.map((f) => f.name))} ${started.length > 1 ? 'have' : 'has'} started` : friends.length ? plural(friends.length, 'person', 'people') : 'Invite someone'],
    ['library', 'Movements', fine < movements.length ? `${fine} that suit you` : `${movements.length} to look through`],
    ['body', 'My body', sore.length ? `Going easy on your ${sayList(sore)}` : s.profile.onHold ? 'See someone first' : 'Nothing sore'],
    ['snacks', 'A few minutes', short ? `This week: ${plural(short, 'short one')}` : 'For a chair, a wall or the floor'],
    ['goals', 'My goals', aims.length ? plural(aims.length, 'everyday thing') : 'Everyday things, made easier'],
    ['learn', 'Learn', 'A movement in two minutes'],
    ['settings', 'Settings', `${capital(s.prefs.text)} text, ${s.profile.units === 'kg' ? 'kilograms' : 'pounds'}`],
  ];
  return <Page testID="menu-page" title={s.profile.name} still root><View style={styles.list}>{lines.map(([name, words, fact], i) => <Arrive key={name} rise={10 + i * 5} fast><Tap testID={`go-${name}`} label={`${words}. ${fact}`} onPress={() => go(name)} style={[styles.line, i > 0 && styles.hair]} down={styles.down}>
    <Txt role={stack ? 'sectionTitle' : 'exerciseTitle'} style={styles.words}>{words}</Txt><View style={styles.fact}><Txt role="meta" tone={name === 'workout' ? 'action' : 'soft'} style={stack ? undefined : styles.right}>{fact}</Txt></View>{stack ? null : <Icon name="chevron-right" tone="soft" box={space.s16} />}
  </Tap></Arrive>)}</View></Page>;
}
const useStyles = makeStyles(({ c, short, roomy, narrow }) => ({
  list: { marginTop: short ? 0 : space.s8 }, line: { flexDirection: roomy || narrow ? 'column' : 'row', alignItems: roomy || narrow ? 'flex-start' : 'center', justifyContent: 'center', gap: roomy || narrow ? 0 : space.s12, minHeight: short ? k.rowTight : k.row + space.s8, paddingVertical: space.s8 }, hair: { borderTopWidth: k.hair, borderTopColor: wash.leaf }, down: { backgroundColor: wash.leafPale },
  words: { flexShrink: 0, color: c.ink }, fact: { flex: roomy || narrow ? undefined : 1, minWidth: 0 }, right: { textAlign: 'right' as const },
}));
