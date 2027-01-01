// What is coming, and the way to change it.
import { View } from 'react-native';
import { addDays, longDay, monday, sayDay, shortDate, TODAY } from '../../core/dates';
import { countSets, nameOf, plural } from '../../core/facts';
import { useForm } from '../../core/store';
import { Icon, Page, Row, Rows, Section, Stack } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { Pic } from '../../person';
import { Week } from './Week';

export function Plan() {
  const { s, go } = useForm(), styles = useStyles(), first = monday(TODAY);
  const open = (date: string) => { const w = s.workouts.find((x) => x.date === date); if (w?.done) go('session', { id: w.done }); else if (w) go('day', { id: w.id }); };
  return <Page testID="plan" title="Plan">
    {[0, 7].map((by) => { const from = addDays(first, by), list = s.workouts.filter((w) => w.date >= from && w.date < addDays(from, 7)).sort((a, b) => a.date.localeCompare(b.date)); return <Section key={by} title={by ? 'Next week' : 'This week'}>
      <Stack gap="s12"><View style={styles.week}><Week of={from} onDay={open} /></View>
      <Rows>{list.map((w) => <Row key={w.id} testID={`plan-${w.id}`} left={<Pic id={w.moves[0]?.id ?? ''} playing={w.date === TODAY} />} title={w.name}
        sub={`${[sayDay(w.date).startsWith('T') || sayDay(w.date) === 'Yesterday' ? sayDay(w.date) : longDay(w.date), w.time].filter(Boolean).join(', ')}\n${w.minutes} min, ${plural(countSets(w.moves), 'set')}`}
        spoken={`${w.name}, ${longDay(w.date)}, ${shortDate(w.date)}, ${w.done ? 'done' : `${w.minutes} minutes`}. ${w.moves.map((m) => nameOf(m.id)).join(', ')}`}
        right={w.done ? <Icon name="circle-check" tone="action" /> : undefined} onPress={() => open(w.date)} />)}</Rows></Stack>
    </Section>; })}
  </Page>;
}
const useStyles = makeStyles(({ c }) => ({ week: { backgroundColor: c.stage, borderRadius: size.card, paddingVertical: space.s8, paddingHorizontal: space.s4 } }));
