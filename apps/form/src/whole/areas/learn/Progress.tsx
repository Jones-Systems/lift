// Is it working? Numbers over time, every movement, and every workout as it was logged.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { addDays, dateNumber, longDay, monday, monthName, sayDay, shortDate, shortDay, TODAY } from '../../core/dates';
import { countSets, lifted, nameOf, plural, sayLoad, timesDone, totalLifted } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params, Session } from '../../core/types';
import { Button, Chip, Chips, Empty, IconButton, Note, Page, Row, Rows, Section, Segments, SetLines, Stack, Txt } from '../../kit';
import { makeStyles, space } from '../../look';
import { Pic } from '../../person';
import { Bars, type Bar } from './Bars';

type Span = 'week' | 'month' | 'year'; type Measure = 'weight' | 'workouts' | 'minutes';
const spans = [{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'year', label: 'Year' }] as const;
const measure: Record<Measure, { label: string; of: (s: Session) => number; say: (n: number) => string }> = {
  weight: { label: 'Weight lifted', of: (s) => totalLifted(s.moves), say: (n) => `${n.toLocaleString('en-US')} lb` }, workouts: { label: 'Workouts', of: (s) => (s.snack ? 0 : 1), say: (n) => plural(n, 'workout') }, minutes: { label: 'Minutes', of: (s) => s.minutes, say: (n) => `${n} min` },
};
function barsFor(span: Span, sessions: readonly Session[], of: (s: Session) => number): Bar[] {
  const sum = (from: string, to: string) => sessions.filter((s) => s.date >= from && s.date < to).reduce((n, s) => n + of(s), 0), week = monday(TODAY);
  if (span === 'week') return Array.from({ length: 7 }, (_, i) => { const d = addDays(TODAY, i - 6); return { key: d, label: shortDay(d)[0], long: sayDay(d), value: sum(d, addDays(d, 1)) }; });
  if (span === 'month') return Array.from({ length: 6 }, (_, i) => { const d = addDays(week, (i - 5) * 7); return { key: d, label: shortDate(d), long: i === 5 ? 'This week' : `Week of ${shortDate(d)}`, value: sum(d, addDays(d, 7)) }; });
  const year = Number(TODAY.slice(0, 4)), month = Number(TODAY.slice(5, 7)) - 1;
  return Array.from({ length: 12 }, (_, i) => { const at = (k: number) => new Date(Date.UTC(year, month - 11 + k, 1)).toISOString().slice(0, 10), d = at(i); return { key: d, label: monthName(d), long: `${monthName(d)} ${d.slice(0, 4)}`, value: sum(d, at(i + 1)) }; });
}

export function Progress() {
  const { s, go } = useForm(), [span, setSpan] = useState<Span>('month'), [what, setWhat] = useState<Measure>('weight'), [all, setAll] = useState(false), bars = useMemo(() => barsFor(span, s.sessions, measure[what].of), [span, what, s.sessions]);
  const ids = [...new Set([...s.favorites, ...s.sessions.flatMap((x) => x.moves.map((m) => m.id))])].filter((id) => timesDone(s, id).length);
  if (!s.sessions.length) return <Page testID="progress" title="Progress"><Empty title="Your first workout starts this page" action="Go to Today" onAction={() => go('today')}>Every set you log shows up here, by movement and by day.</Empty></Page>;
  return <Page testID="progress" title="Progress">
    <Stack gap="s20"><Chips label="What to show">{(Object.keys(measure) as Measure[]).map((id) => <Chip key={id} testID={`measure-${id}`} label={measure[id].label} on={what === id} onPress={() => setWhat(id)} />)}</Chips><Bars key={`${span}-${what}`} bars={bars} say={measure[what].say} /><Segments label="How far back" testID="span" options={spans} value={span} onChange={setSpan} /></Stack>
    <Section title="Each movement"><Rows>{(all ? ids : ids.slice(0, 4)).map((id) => { const last = timesDone(s, id)[0]; return <Row key={id} testID={`trend-${id}`} left={<Pic id={id} />} title={nameOf(id)} sub={`${sayDay(last.date)}, ${plural(last.sets.length, 'set')}${s.favorites.includes(id) ? '. Favorite' : ''}`} onPress={() => go('trend', { id })} />; })}</Rows>{ids.length > 4 ? <Button kind="quiet" label={all ? 'Show fewer' : `All ${ids.length} movements`} onPress={() => setAll(!all)} /> : null}</Section>
    <Section title="More than weight"><Rows><Row icon="activity" title="Alignment" sub="How each movement lines up, over time" onPress={() => go('alignment', { id: ids[0] ?? 'goblet-squat' })} /><Row icon="heart" title="Health numbers" sub="Body weight, sleep, heart rate" onPress={() => go('health')} /></Rows></Section>
    <Section title="Past workouts"><Rows>{s.sessions.slice(0, 8).map((x) => <Row key={x.id} testID={`past-${x.id}`} title={x.name} sub={`${sayDay(x.date)}, ${x.minutes} min`} right={plural(countSets(x.moves), 'set')} onPress={() => go('session', { id: x.id })} />)}</Rows></Section>
  </Page>;
}
export function SessionPage({ p }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), x = s.sessions.find((y) => y.id === p.id); if (!x) return <Page title="Past workout"><Empty title="This workout isn't here any more" /></Page>;
  const total = totalLifted(x.moves);
  return <Page testID="session" title={x.name} kicker={`${longDay(x.date)}, ${shortDate(x.date)}`} trailing={<IconButton icon="share" label="Share this workout" onPress={() => go('share', { id: x.id })} />}>
    <Txt tone="soft">{[`${x.minutes} minutes`, plural(countSets(x.moves), 'set'), total ? `${total.toLocaleString('en-US')} lb lifted` : ''].filter(Boolean).join(', ')}</Txt>
    <Rows>{x.moves.map((m, i) => <View key={`${m.id}-${i}`} style={styles.move}><View style={styles.head}><Pic id={m.id} box={48} /><Txt role="bodyStrong" style={styles.grow}>{nameOf(m.id)}</Txt></View><SetLines id={m.id} sets={m.sets} /></View>)}</Rows>
  </Page>;
}
export function Trend({ p }: { p: Params }) {
  const { s, set, go } = useForm(), styles = useStyles(), times = timesDone(s, p.id), star = s.favorites.includes(p.id), loaded = times.some((x) => x.sets.some((y) => y.load)), shown = times.slice(0, 8).reverse();
  const value = (x: (typeof times)[number]) => (loaded ? Math.max(...x.sets.map((y) => y.load ?? 0)) : x.sets.reduce((n, y) => n + (y.reps ?? y.secs ?? 0), 0)), timed = times[0]?.sets[0].secs !== undefined;
  return <Page testID="trend" title={nameOf(p.id)} trailing={<IconButton icon="star" on={star} tone={star ? 'action' : 'ink'} label={star ? 'Take out of favorites' : 'Add to favorites'} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== p.id) : [p.id, ...f.favorites] }))} />}>
    {times.length ? <><Bars bars={shown.map((x, i) => ({ key: `${x.date}-${i}`, label: `${dateNumber(x.date)}`, long: `${loaded ? 'Heaviest set' : timed ? 'Seconds in all' : 'Reps in all'}, ${sayDay(x.date)}`, value: value(x) }))} say={(n) => (loaded ? sayLoad({ load: n }, p.id) : `${n} ${timed ? 'sec' : 'reps'}`)} />
      <Section title="Every time" action="The movement" onAction={() => go('movement', { id: p.id })}><Stack gap="s20">{times.slice(0, 6).map((x) => { const sum = x.sets.reduce((n, y) => n + lifted(y, p.id), 0); return <Stack key={`${x.session}`} gap="s4"><Txt role="bodyStrong">{sayDay(x.date)}</Txt><SetLines id={p.id} sets={x.sets} />{sum ? <Txt role="meta" tone="soft">{`${sum.toLocaleString('en-US')} lb in all`}</Txt> : null}</Stack>; })}</Stack></Section></>
      : <Empty title="Nothing logged yet" action="See the movement" onAction={() => go('movement', { id: p.id })}>Your sets show up here once you've done it.</Empty>}
    <Note icon="info">Going down is fine too. A lighter day still counts.</Note>
  </Page>;
}
const useStyles = makeStyles(() => ({ move: { padding: space.s16, gap: space.s12 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, grow: { flex: 1 } }));
