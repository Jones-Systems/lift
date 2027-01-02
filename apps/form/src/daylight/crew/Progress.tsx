// Your own record, for you alone until you share a piece of it: what you did as entries to read back, then the totals, then every movement.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { addDays, dateNumber, longDay, monday, monthName, sayDay, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { countSets, heaviest, lifted, nameOf, plural, sayLoad, saySet, timesDone, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Session } from '../../whole/core/types';
import { Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Blocks, Spark, TrendLine, type Column } from './Chart';
import { GoalsPart } from './Goals';
import { bigTitle, Did, Line, Link, Links, Own, Paper, Part, Sets, Words } from './parts';
import { useCrew } from './people';
import { grew } from './then';
import { box } from './tokens';

type Span = 'week' | 'month' | 'all'; type What = 'weight' | 'sets' | 'minutes' | 'workouts';
const spans = [{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'all', label: 'All time' }] as const;
const whats: Record<What, { label: string; of: (x: Session) => number; say: (n: number) => string }> = {
  weight: { label: 'Weight', of: (x) => totalLifted(x.moves), say: (n) => `${n.toLocaleString('en-US')} lb` }, sets: { label: 'Sets', of: (x) => countSets(x.moves), say: (n) => plural(n, 'set') },
  minutes: { label: 'Minutes', of: (x) => x.minutes, say: (n) => `${n.toLocaleString('en-US')} min` }, workouts: { label: 'Workouts', of: () => 1, say: (n) => plural(n, 'workout') },
};
/** One column for each day or week, with a block for every workout in it. Long histories go by month. */
function columns(span: Span, sessions: readonly Session[], of: (x: Session) => number): Column[] {
  const make = (from: string, to: string, label: string, long: string): Column => ({ key: from, label, long, parts: sessions.filter((x) => x.date >= from && x.date < to).reverse().map((x) => ({ key: x.id, value: of(x) })) }), week = monday(TODAY);
  if (span === 'week') return Array.from({ length: 7 }, (_, i) => { const d = addDays(week, i); return make(d, addDays(d, 1), shortDay(d), sayDay(d)); });
  const first = sessions.at(-1)?.date ?? TODAY, back = span === 'month' ? 4 : Math.max(4, Math.ceil((Date.parse(week) - Date.parse(monday(first))) / (7 * 86_400_000)));
  if (back > 17) { const y = Number(TODAY.slice(0, 4)), m = Number(TODAY.slice(5, 7)) - 1, at = (k: number) => new Date(Date.UTC(y, m - 11 + k, 1)).toISOString().slice(0, 10); return Array.from({ length: 12 }, (_, i) => make(at(i), at(i + 1), monthName(at(i)), `${monthName(at(i))} ${at(i).slice(0, 4)}`)); }
  return Array.from({ length: back + 1 }, (_, i) => { const d = addDays(week, (i - back) * 7); return make(d, addDays(d, 7), shortDate(d), i === back ? 'This week' : `Week of ${shortDate(d)}`); });
}
const facts = (x: Session) => { const total = totalLifted(x.moves); return [`${x.minutes} min`, plural(countSets(x.moves), 'set'), total ? `${total.toLocaleString('en-US')} lb` : ''].filter(Boolean).join(', '); };

export function Progress() {
  const { s, go } = useForm(), { kept, alone } = useCrew(), styles = useStyles(), [all, setAll] = useState(false), [every, setEvery] = useState(false), x = s.sessions[0];
  const ids = useMemo(() => { const often = new Map<string, number>(); s.sessions.forEach((y) => y.moves.forEach((m) => often.set(m.id, (often.get(m.id) ?? 0) + 1))); const rest = [...often.keys()].filter((id) => !s.favorites.includes(id)).sort((a, b) => often.get(b)! - often.get(a)!); return [...s.favorites.filter((id) => often.has(id)), ...rest]; }, [s.sessions, s.favorites]);
  if (!x) return <Paper testID="progress"><Own on="progress" /><Txt role="pageTitle">Your first workout starts this page</Txt><Txt tone="soft">Every set you log is kept here, for you to read back.</Txt><Links><Link label="See today's workout" onPress={() => go('today')} /></Links></Paper>;
  const list = s.sessions.slice(1, all ? undefined : 4), out = (id: string) => kept.given.some((g) => g.session === id);
  return <Paper testID="progress"><Own on="progress" />
    <View style={styles.private}><Icon name="lock" tone="soft" box={size.iconSmall} /><Txt role="meta" tone="soft" style={styles.grow}>{alone ? 'Only you can see this page.' : 'Only you can see this page. Share a workout when you want to.'}</Txt></View>
    <View style={styles.entry}><Tap testID={`past-${x.id}`} label={`${x.name}, ${sayDay(x.date)}`} onPress={() => go('session', { id: x.id })}><Txt role="exerciseTitle">{x.name}</Txt><Txt tone="soft">{`${sayDay(x.date)}. ${facts(x)}${out(x.id) ? '. Shared' : ''}`}</Txt></Tap>
      {x.moves.slice(0, 2).map((m, i) => <Did key={`${m.id}-${i}`} m={m} onPress={() => go('trend', { id: m.id })} />)}
      <Links><Link label="Read all of it" onPress={() => go('session', { id: x.id })} />{alone || out(x.id) ? null : <Link icon="share" label="Share this one" testID="share-latest" onPress={() => go('share', { id: x.id })} />}</Links></View>
    <View>{list.map((y) => <Line key={y.id} testID={`past-${y.id}`} title={y.name} sub={`${sayDay(y.date)}. ${facts(y)}${out(y.id) ? '. Shared' : ''}`} right={<Icon name="chevron-right" tone="soft" box={size.iconSmall} />} onPress={() => go('session', { id: y.id })} />)}{s.sessions.length > 4 ? <Links><Link testID="all-entries" label={all ? 'Show fewer' : `All ${s.sessions.length} workouts`} onPress={() => setAll(!all)} /></Links> : null}</View>
    <GoalsPart /><Totals />
    <Part title="Each movement"><View>{(every ? ids : ids.slice(0, 6)).map((id) => <Moved key={id} id={id} />)}</View>{ids.length > 6 ? <Links><Link testID="all-moves" label={every ? 'Show fewer' : `All ${ids.length} movements`} onPress={() => setEvery(!every)} /></Links> : null}</Part>
    <Links><Link icon="weight" testID="to-weight" label="Body weight" onPress={() => go('body-weight')} /><Link icon="camera" testID="to-align" label="How you line up" onPress={() => go('alignment')} /></Links>
  </Paper>;
}
function Totals() {
  const { s } = useForm(), styles = useStyles(), [span, setSpan] = useState<Span>('month'), [what, setWhat] = useState<What>('weight'), cols = useMemo(() => columns(span, s.sessions, whats[what].of), [span, what, s.sessions]), from = span === 'all' ? '' : cols[0].key, inside = s.sessions.filter((x) => x.date >= from), sum = inside.reduce((n, x) => n + whats[what].of(x), 0), short = inside.filter((x) => x.snack);
  return <Part title="All of it, added up" testID="totals"><Words testID="measure" label="What to add up" options={(Object.keys(whats) as What[]).map((id) => ({ id, label: whats[id].label }))} value={what} onChange={setWhat} />
    <Blocks key={`${span}-${what}`} columns={cols} say={whats[what].say} total={whats[what].say(sum)} span={span === 'week' ? 'This week' : span === 'month' ? 'The last five weeks' : `Since ${shortDate(s.sessions.at(-1)?.date ?? TODAY)}`} />
    <View style={styles.spans}><Words testID="span" label="How far back" options={spans} value={span} onChange={setSpan} /></View>
    {short.length ? <Txt tone="soft">{`${plural(short.length, 'short session')} in there, ${short.reduce((n, x) => n + x.minutes, 0)} minutes that count like any other.`}</Txt> : null}</Part>;
}
const topOf = (sets: readonly { load: number | null; reps?: number; secs?: number }[], loaded: boolean) => (loaded ? Math.max(...sets.map((y) => y.load ?? 0)) : sets.reduce((n, y) => n + (y.reps ?? y.secs ?? 0), 0));
function Moved({ id }: { id: string }) {
  const { s, go } = useForm(), { roomy } = useLook(), styles = useStyles(), times = timesDone(s, id), last = times[0], best = heaviest([{ id, sets: last.sets }])?.set, loaded = !!best, line = times.slice(0, 12).reverse().map((t) => topOf(t.sets, loaded)), star = s.favorites.includes(id), said = best ?? last.sets[0];
  return <Tap testID={`trend-${id}`} label={`${nameOf(id)}${star ? ', a favorite' : ''}. ${sayDay(last.date)}, ${saySet(said, id, s.profile.units)}. Done ${times.length} times`} onPress={() => go('trend', { id })} style={styles.moved}><Pic id={id} box={box.pic} plain /><View style={styles.grow}><View style={styles.name}><Txt role="bodyStrong" style={styles.shrink}>{nameOf(id)}</Txt>{star ? <Icon name="star" tone="action" box={box.mark} /> : null}</View><Txt role="meta" tone="soft">{`${shortDate(last.date)}, ${saySet(said, id, s.profile.units)}`}</Txt></View>{roomy ? null : <Spark values={line} />}</Tap>;
}
/** One workout to read back, each movement with its sets. */
export function Entry({ p }: { p: Params }) {
  const { s, go } = useForm(), { roomy } = useLook(), { kept, keep, alone } = useCrew(), styles = useStyles(), x = s.sessions.find((y) => y.id === p.id); if (!x) return <Paper testID="session" back><Txt role="pageTitle">This workout isn't here any more</Txt></Paper>;
  const given = kept.given.find((g) => g.session === x.id), up = x.date < TODAY && grew(s, x);
  return <Paper testID="session" back><View><Txt tone="soft">{`${longDay(x.date)}, ${shortDate(x.date)}`}</Txt><Txt role="display" accessibilityRole="header" style={bigTitle(roomy)}>{x.name}</Txt><Txt tone="soft">{facts(x)}</Txt></View>
    {alone ? null : given ? <Links><Link icon="eye-off" tone="soft" label="Shared. Stop sharing it" onPress={() => keep({ given: kept.given.filter((g) => g !== given) }, 'Only you can see it again.')} /></Links> : <Links><Link icon="share" testID="share-this" label="Share this workout" onPress={() => go('share', { id: x.id })} /></Links>}
    <View style={styles.all}>{x.moves.map((m, i) => <Did key={`${m.id}-${i}`} testID={`did-${m.id}`} m={m} onPress={() => go('trend', { id: m.id })} />)}</View>
    {up ? <Txt tone="soft">{`Your plan now has ${nameOf(up.id).toLowerCase()} at ${up.now} lb. It was ${up.was} here.`}</Txt> : null}
  </Paper>;
}
/** One movement over time: its line, then every time as a log. */
export function Trend({ p }: { p: Params }) {
  const { s, set, go } = useForm(), { roomy } = useLook(), styles = useStyles(), times = timesDone(s, p.id), star = s.favorites.includes(p.id), loaded = times.some((t) => t.sets.some((y) => y.load)), timed = times[0]?.sets[0]?.secs !== undefined, [most, setMost] = useState(5);
  const points = times.slice(0, 16).reverse().map((t) => ({ key: t.session, label: shortDate(t.date), value: topOf(t.sets, loaded) })), say = (n: number) => (loaded ? sayLoad({ load: n }, p.id, s.profile.units) : `${n} ${timed ? 'sec' : 'reps'}`), from = points[0]?.value, now = points.at(-1)?.value, sum = times.reduce((n, t) => n + t.sets.reduce((a, y) => a + lifted(y, p.id), 0), 0);
  return <Paper testID="trend" back trailing={<IconButton bare icon="star" testID="favorite" on={star} tone={star ? 'action' : 'ink'} label={star ? 'Take out of favorites' : 'Add to favorites'} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((y) => y !== p.id) : [p.id, ...f.favorites] }))} />}>
    <View style={styles.head}><View style={styles.grow}><Txt role="display" accessibilityRole="header" style={bigTitle(roomy)}>{nameOf(p.id)}</Txt><Txt tone="soft">{times.length ? [`Done ${plural(times.length, 'time')}`, sum ? `${sum.toLocaleString('en-US')} lb in all` : ''].filter(Boolean).join(', ') : 'Not done yet'}</Txt></View></View>
    {points.length > 1 ? <TrendLine points={points} say={say} about={loaded ? 'Heaviest set' : timed ? 'Seconds in all' : 'Reps in all'} /> : null}
    {points.length > 2 && from !== undefined && now !== undefined ? <Txt>{now > from ? `From ${say(from)} to ${say(now)} since ${points[0].label}.` : now < from ? `Lighter than in ${points[0].label}. A lighter day still counts.` : `Steady at ${say(now)} since ${points[0].label}.`}</Txt> : null}
    <View>{times.slice(0, most).map((t) => <View key={t.session} style={styles.time}><Txt role="bodyStrong" style={styles.when}>{t.date === TODAY ? 'Today' : `${monthName(t.date)} ${dateNumber(t.date)}`}</Txt><View style={styles.grow}><Sets plain id={p.id} sets={t.sets} /></View></View>)}</View>
    <Links>{times.length > most ? <Link label="Earlier times" onPress={() => setMost(most + 8)} /> : null}<Link icon="person-standing" label="How to do it" onPress={() => go('movement', { id: p.id })} /></Links>
  </Paper>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, private: { flexDirection: 'row', alignItems: 'center', gap: space.s8, marginTop: -space.s8 }, entry: { gap: space.s12 }, spans: { alignItems: 'center' }, all: { gap: space.s20 }, head: { flexDirection: 'row', alignItems: 'flex-start' },
  moved: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: box.pic + space.s12, borderBottomWidth: box.hair, borderBottomColor: c.line }, name: { flexDirection: 'row', alignItems: 'center', gap: space.s4 },
  time: { flexDirection: roomy ? 'column' : 'row', gap: space.s12, paddingVertical: space.s12, borderTopWidth: box.hair, borderTopColor: c.line }, when: { width: roomy ? undefined : box.dateCol * 1.3 },
}));
