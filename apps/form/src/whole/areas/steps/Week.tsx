// My week as a plain list: the day, what it holds, and whether it is done.
import { View } from 'react-native';
import { addDays, longDay, monday, TODAY } from '../../core/dates';
import { plural, workoutOn } from '../../core/facts';
import { useForm } from '../../core/store';
import { Icon, Row, Rows, Section, Txt } from '../../kit';
import { Pic } from '../../person';
import { dayIs, loggedOn } from '../today/changes';
import { StepPage } from './parts';

export function MyWeek() {
  const { s, go, home } = useForm(), from = monday(TODAY), days = (at: number) => Array.from({ length: 7 }, (_, i) => addDays(from, at + i)).filter((d) => workoutOn(s, d) || loggedOn(s, d));
  const line = (d: string) => {
    const w = workoutOn(s, d), log = loggedOn(s, d), is = dayIs(s, d), name = w?.name ?? log?.name ?? '', id = w?.moves[0]?.id ?? log?.moves[0]?.id ?? '', day = d === TODAY ? 'Today' : longDay(d), open = is === 'done' ? log && (() => go('session', { id: log.id })) : d === TODAY ? () => home('today') : w && !s.profile.onHold ? () => go('steps-later', { id: w.id }) : undefined;
    return <Row key={d} testID={`week-${d}`} left={<Pic id={id} playing={false} />} title={day} sub={is === 'done' ? `${name}. Done` : is === 'missed' ? `${name}. Not done yet` : `${name}. ${w?.minutes ?? 0} minutes`} right={is === 'done' ? <Icon name="check" tone="action" /> : undefined} plain={is === 'done'} onPress={open || undefined} />;
  };
  const now = days(0), next = days(7), left = now.filter((d) => dayIs(s, d) === 'planned').length;
  return <StepPage title="My week" testID="steps-week" lines={[left ? `You have ${plural(left, 'workout')} left this week.` : 'Nothing is left this week.', ...now.filter((d) => dayIs(s, d) === 'planned').map((d) => `${d === TODAY ? 'Today' : longDay(d)} is ${workoutOn(s, d)!.name.toLowerCase()}.`)]}>
    {now.length ? <Section title="This week"><Rows>{now.map(line)}</Rows></Section> : <Txt tone="soft">Nothing is planned this week.</Txt>}
    {next.length ? <Section title="Next week"><Rows>{next.map(line)}</Rows></Section> : null}
    <View><Txt tone="soft">Days that aren’t listed are for rest.</Txt></View>
  </StepPage>;
}
