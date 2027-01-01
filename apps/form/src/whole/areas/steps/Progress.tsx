// Is it working? How often, how much stronger, and the last few workouts. Three answers, each in a sentence.
import { View } from 'react-native';
import { addDays, monday, sayDay, shortDate, TODAY } from '../../core/dates';
import { nameOf, plural, sayLoad, timesDone } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Facts } from '../../core/types';
import { Empty, Row, Rows, Section, Txt } from '../../kit';
import { makeStyles, space, useLook } from '../../look';
import { Pic } from '../../person';
import { doneMovements } from '../learn/numbers';
import { StepPage } from './parts';
import { sizes } from './tokens';

export type Gain = { id: string; from: number; to: number };
const top = (sets: readonly { load: number | null }[]) => Math.max(0, ...sets.map((x) => x.load ?? 0));
/** The weights that have gone up the most since someone began, compared with what they used last. */
export function gains(f: Pick<Facts, 'sessions' | 'favorites'>): Gain[] {
  const { stars, rest } = doneMovements(f);
  return [...stars, ...rest].map((id) => { const all = timesDone(f, id); return { id, from: top(all.at(-1)?.sets ?? []), to: top(all[0]?.sets ?? []) }; }).filter((x) => x.from > 0 && x.to > x.from).sort((a, b) => b.to / b.from - a.to / a.from);
}
export function Progress() {
  const { s, go } = useForm(), { units } = s.profile, full = s.sessions.filter((x) => !x.snack);
  if (!s.sessions.length) return <StepPage testID="progress" title="Progress"><Empty title="Your first workout starts this page" action="Go to Today" onAction={() => go('today')}>Everything you do is saved here for you.</Empty></StepPage>;
  const from = monday(TODAY), weeks = [3, 2, 1, 0].map((back) => { const start = addDays(from, -7 * back), end = addDays(start, 7); return { start, n: full.filter((x) => x.date >= start && x.date < end).length, label: back === 0 ? 'This week' : back === 1 ? 'Last week' : shortDate(start) }; });
  const total = weeks.reduce((n, x) => n + x.n, 0), up = gains(s).slice(0, 2), often = `${plural(total, 'workout')} in 4 weeks`;
  return <StepPage testID="progress" title="Progress" lines={[`You’ve done ${often}.`, ...up.map((x) => `For ${nameOf(x.id).toLowerCase()}, you began with ${x.from} pounds. Now you use ${x.to}.`)].map((x) => (units === 'kg' ? x.replace(/(\d+) pounds\. Now you use (\d+)/, (_, a, b) => `${Math.round(a / 2.205)} kilograms. Now you use ${Math.round(b / 2.205)}`) : x))}>
    <Section title={often}><Weeks weeks={weeks} /></Section>
    {up.length ? <Section title="You’re getting stronger"><Rows>{up.map((x) => <Row key={x.id} testID={`gain-${x.id}`} left={<Pic id={x.id} />} title={nameOf(x.id)} sub={`You began with ${sayLoad({ load: x.from }, x.id, units)}. Now you use ${sayLoad({ load: x.to }, x.id, units)}.`} onPress={() => go('trend', { id: x.id })} />)}</Rows></Section> : null}
    <Section title="Your last workouts"><Rows>{s.sessions.slice(0, 3).map((x) => <Row key={x.id} testID={`past-${x.id}`} title={sayDay(x.date)} sub={`${x.name}. ${plural(x.minutes, 'minute')}`} onPress={() => go('session', { id: x.id })} />)}<Row testID="past-all" title="See all of them" onPress={() => go('history')} /></Rows></Section>
  </StepPage>;
}
function Weeks({ weeks }: { weeks: { start: string; n: number; label: string }[] }) {
  const styles = useStyles(), { roomy } = useLook(), most = Math.max(3, ...weeks.map((x) => x.n));
  return <View style={styles.weeks}>{weeks.map((x) => <View key={x.start} accessible accessibilityLabel={`${x.label}, ${plural(x.n, 'workout')}`} style={styles.week}>
    <View style={styles.pile}><Txt role="button" digits>{`${x.n}`}</Txt><View style={[styles.bar, x.label === 'This week' && styles.barNow, { height: Math.max(sizes.least, (x.n / most) * (sizes.each * 3)) }]} /></View><Txt role={roomy ? 'caption' : 'meta'} tone="soft" style={styles.center}>{x.label}</Txt></View>)}</View>;
}
const useStyles = makeStyles(({ c }) => ({
  weeks: { flexDirection: 'row', gap: space.s8 }, week: { flex: 1, alignItems: 'center', gap: space.s8 }, pile: { ...sizes.bars, alignItems: 'center', justifyContent: 'flex-end', gap: space.s4 }, bar: { ...sizes.bar, backgroundColor: c.stageDeep }, barNow: { backgroundColor: c.action }, center: { textAlign: 'center' },
}));
