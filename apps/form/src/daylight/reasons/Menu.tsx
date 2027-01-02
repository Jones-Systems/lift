// Everything that is not needed every day. The first three say what is in them.
import { View } from 'react-native';
import { longDay, monday, TODAY } from '../../whole/core/dates';
import { countSets, nextWorkout, plural, todays } from '../../whole/core/facts';
import { soreNames } from '../../whole/core/care';
import { useForm } from '../../whole/core/store';
import { Txt } from '../../whole/kit';
import { useSpot } from '../../whole/place';
import { Inside, Leaf, Line, Pill, Pills } from './parts';
import { reasonsOf } from './why';

export function Menu() {
  const { s, go } = useForm(), place = useSpot().place, w = todays(s), next = w && !w.done ? w : nextWorkout(s), week = s.sessions.filter((x) => x.date >= monday(TODAY)), sore = soreNames(s);
  const body = <><View>
    <Line big testID="menu-plan" title="Your plan" sub={next ? `${next.name}, ${next.date === TODAY ? 'today' : longDay(next.date)}` : 'Nothing planned'} onPress={() => go('plan')} />
    <Line big testID="menu-progress" title="Progress" sub={week.length ? `${plural(week.reduce((n, x) => n + countSets(x.moves), 0), 'set')} this week` : 'Your first set starts it'} onPress={() => go('progress')} />
    <Line big testID="menu-reasons" title="Your reasons" sub={reasonsOf(s).map((r) => r.title).join('. ') || 'None chosen yet'} onPress={() => go('reasons')} />
    <Line big testID="menu-people" title="People" sub="Your group, and sharing a workout" onPress={() => go('people')} />
    <Line big testID="menu-library" title="All movements" onPress={() => go('library')} />
    <Line big testID="menu-body" title="Body and health" sub={sore.length ? `Going easy on your ${sore.join(' and ')}` : 'Sore spots, and what to leave out'} onPress={() => go('body')} last /></View>
    <View><Txt role="meta" tone="soft">Now and then</Txt><Pills>{([['snacks', 'Short sessions'], ['learn', 'Learn'], ['reminders', 'Reminders'], ['membership', 'Membership'], ['settings', 'Settings'], ['help', 'Help']] as const).map(([id, label]) => <Pill key={id} testID={`menu-${id}`} label={label} onPress={() => go(id)} />)}</Pills></View></>;
  return place === 'sheet' ? <Inside testID="menu-sheet">{body}</Inside> : <Leaf testID="more" title="Everything else">{body}</Leaf>;
}
