// Is it working? First by reason, from someone's own check-ins. One tap away: all the numbers, every movement and every workout.
import { type ReactNode, useMemo, useState } from 'react';
import { View } from 'react-native';
import { addDays, longDay, monday, monthName, sayDay, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { countSets, lifted, nameOf, plural, timesDone, totalLifted } from '../../whole/core/facts';
import { feltOf, useLearn } from '../../whole/areas/learn/data';
import { useForm } from '../../whole/core/store';
import type { Params, Session } from '../../whole/core/types';
import { Button, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { chart } from '../shared/tokens';
import { Climb, ClimbDates, For, Leaf, Line, MoveLine, Part, Pill, Pills, Sets } from './parts';
import { Band, Pile } from './Pile';
import { sayGain } from './Reason';
import { heading } from './Ready';
import { at } from './tokens';
import { behind, chaptersOf, checkFor, feelName, line, mainFor, reasonsOf, sayLine, served, type Reason } from './why';

/** Two pages, one tap apart, in the same place on both. */
function Which({ now, onNow }: { now: 'reasons' | 'numbers'; onNow: (x: 'reasons' | 'numbers') => void }) { return <Pills><Pill role="radio" testID="see-reasons" label="By reason" on={now === 'reasons'} onPress={() => onNow('reasons')} /><Pill role="radio" testID="see-numbers" label="All the numbers" on={now === 'numbers'} onPress={() => onNow('numbers')} /></Pills>; }
export function Progress({ p }: { p: Params }) {
  const { s, home } = useForm(), [see, setSee] = useState<'reasons' | 'numbers'>(p.see === 'numbers' ? 'numbers' : 'reasons'), reasons = reasonsOf(s);
  if (!s.sessions.length) return <Leaf testID="progress" title="Progress"><Txt>Your first workout starts this page. Every set you log shows up here, under the reason it serves and by movement.</Txt><Button label="Go home" onPress={() => home('today')} /></Leaf>;
  const which = <Which now={see} onNow={setSee} />;
  if (see === 'numbers' || !reasons.length) return <Numbers which={which} />;
  return <Pile testID="progress" title="Progress"><Band>{which}</Band>{reasons.map((r) => <ByReason key={r.id} r={r} />)}<Band><Txt role="meta" tone="soft">Check-ins are your own measure, counted at home. They are not a medical test, and they go up and down.</Txt></Band></Pile>;
}
/** A reason as a line of its own check-ins, and the movements behind it from first to now. */
function ByReason({ r }: { r: Reason }) {
  const { s, go } = useForm(), styles = useStyles(), points = line(s, r), list = behind(s, r), units = s.profile.units, [all, setAll] = useState(false), said = sayLine(s, r);
  return <Band testID={`progress-${r.id}`} tone={r.tone}>
    <Tap label={`${r.title}. Open it`} testID={`progress-open-${r.id}`} onPress={() => go('reason', { id: r.id })}><Txt role="exerciseTitle" accessibilityRole="header">{r.title}</Txt></Tap>
    {said ? <><Txt>{`${checkFor(s, r).name}:`}</Txt><Txt role="sectionTitle" digits>{said}</Txt><Climb points={points} tone={r} /><ClimbDates points={points} /></> : <><Txt>{`Nothing counted yet. ${checkFor(s, r).name} would be a start.`}</Txt><Pills><Pill ground label="Count it for the first time" onPress={() => go('check-in', { reason: r.id })} /></Pills></>}
    {list.length ? <View style={styles.behind}><Txt role="bodyStrong">Behind it</Txt>{(all ? list : list.slice(0, 2)).map((x, i, shown) => <Line key={x.id} testID={`behind-${x.id}`} title={nameOf(x.id)} sub={`${sayGain(x, units)}, ${plural(x.times, 'day')}`} last={i === shown.length - 1} onPress={() => go('trend', { id: x.id })} />)}{list.length > 2 ? <Pills><Pill ground label={all ? 'Show fewer' : `All ${list.length} movements`} testID={`behind-all-${r.id}`} onPress={() => setAll(!all)} /></Pills> : null}</View> : null}
  </Band>;
}

/* ---------------- all the numbers ---------------- */

type Span = 'week' | 'month' | 'all'; type What = 'weight' | 'sets' | 'minutes' | 'workouts';
const spans: [Span, string][] = [['week', 'This week'], ['month', 'This month'], ['all', 'All time']], whats: [What, string, (s: Session) => number][] = [['weight', 'Weight lifted', (s) => totalLifted(s.moves)], ['sets', 'Sets', (s) => countSets(s.moves)], ['minutes', 'Minutes', (s) => s.minutes], ['workouts', 'Workouts', (s) => (s.snack ? 0 : 1)]];
export type Bar = { key: string; label: string; long: string; n: number };
function barsFor(span: Span, sessions: readonly Session[], of: (s: Session) => number): Bar[] {
  const sum = (from: string, to: string) => sessions.filter((s) => s.date >= from && s.date < to).reduce((n, s) => n + of(s), 0), week = monday(TODAY);
  if (span === 'week') return Array.from({ length: 7 }, (_, i) => { const d = addDays(week, i); return { key: d, label: shortDay(d), long: sayDay(d), n: sum(d, addDays(d, 1)) }; });
  if (span === 'month') return Array.from({ length: 5 }, (_, i) => { const d = addDays(week, (i - 4) * 7); return { key: d, label: shortDate(d), long: i === 4 ? 'This week' : `Week of ${shortDate(d)}`, n: sum(d, addDays(d, 7)) }; });
  const year = Number(TODAY.slice(0, 4)), month = Number(TODAY.slice(5, 7)) - 1, first = sessions.reduce((a, s) => (s.date < a ? s.date : a), TODAY), many = Math.max(4, (year - Number(first.slice(0, 4))) * 12 + month - Number(first.slice(5, 7)) + 2);
  return Array.from({ length: many }, (_, i) => { const d = (k: number) => new Date(Date.UTC(year, month - many + 1 + k, 1)).toISOString().slice(0, 10); return { key: d(i), label: monthName(d(i)), long: `${monthName(d(i))} ${d(i).slice(0, 4)}`, n: sum(d(i), d(i + 1)) }; });
}
function Numbers({ which }: { which: ReactNode }) {
  const { s, go } = useForm(), styles = useStyles(), [span, setSpan] = useState<Span>('month'), any = s.sessions.some((x) => totalLifted(x.moves)), [what, setWhat] = useState<What>(any ? 'weight' : 'sets'), [all, setAll] = useState(false), units = s.profile.units, kg = (n: number) => (units === 'kg' ? Math.round(n / 2.205) : n);
  const since = span === 'week' ? monday(TODAY) : span === 'month' ? `${TODAY.slice(0, 8)}01` : '', within = s.sessions.filter((x) => x.date >= since), say = (id: What, n: number) => (id === 'weight' ? `${kg(n).toLocaleString('en-US')} ${units}` : id === 'minutes' ? `${n.toLocaleString('en-US')} min` : `${n.toLocaleString('en-US')}`);
  const bars = useMemo(() => barsFor(span, s.sessions, whats.find((w) => w[0] === what)![2]), [span, what, s.sessions]);
  const ids = [...new Set(s.sessions.flatMap((x) => x.moves.map((m) => m.id)))].map((id) => ({ id, n: timesDone(s, id).length, star: s.favorites.indexOf(id) })).sort((a, b) => (a.star < 0 ? 99 : a.star) - (b.star < 0 ? 99 : b.star) || b.n - a.n);
  return <Pile testID="progress" title="Progress"><Band testID="numbers">{which}<View style={styles.totals}><Pills>{spans.map(([id, label]) => <Pill key={id} role="radio" testID={`span-${id}`} label={label} on={span === id} onPress={() => setSpan(id)} />)}</Pills>
      {/* Nobody who lifts only themselves is shown a zero. */}<View>{whats.filter((w) => any || w[0] !== 'weight').map(([id, label, of]) => { const on = id === what; return <Tap key={id} testID={`what-${id}`} role="radio" chosen={on} label={`${label}, ${say(id, within.reduce((n, x) => n + of(x), 0))}`} onPress={() => setWhat(id)} style={styles.total}><Txt role={on ? 'bodyStrong' : 'body'} tone={on ? 'ink' : 'soft'} style={styles.grow}>{label}</Txt><Txt role={on ? 'exerciseTitle' : 'button'} tone={on ? 'ink' : 'soft'} digits>{say(id, within.reduce((n, x) => n + of(x), 0))}</Txt></Tap>; })}</View>
      <Bars key={`${span}-${what}`} bars={bars} say={(n) => say(what, n)} /></View></Band>
    <Band tone="aqua" title="Every movement"><View>{(all ? ids : ids.slice(0, 5)).map(({ id, n, star }, i, shown) => { const r = mainFor(s, id); return <MoveLine bare key={id} id={id} testID={`trend-${id}`} sub={[star >= 0 ? 'Favorite' : '', plural(n, 'day'), r ? `for ${r.about}` : ''].filter(Boolean).join(', ')} last={i === shown.length - 1} onPress={() => go('trend', { id })} />; })}</View><Pills>{ids.length > 5 ? <Pill ground testID="all-moves" label={all ? 'Show fewer' : `All ${ids.length} movements`} onPress={() => setAll(!all)} /> : null}<Pill ground testID="order-moves" label="Choose favorites" onPress={() => go('movements-done')} /></Pills></Band>
    <Band tone="sun" title="Past workouts"><View>{s.sessions.slice(0, 6).map((x, i) => <Line key={x.id} testID={`past-${x.id}`} title={x.name} sub={`${sayDay(x.date)}, ${x.minutes} min`} right={plural(countSets(x.moves), 'set')} last={i === Math.min(6, s.sessions.length) - 1} onPress={() => go('session', { id: x.id })} />)}</View><Pills><Pill ground testID="past-all" label={s.sessions.length > 1 ? `All ${s.sessions.length}, set by set` : 'See every set'} onPress={() => go('history')} /></Pills></Band>
    <Band tone="leaf" title="You"><Line title="Body weight and health" sub="Body weight, sleep and heart rate" testID="open-health" last onPress={() => go('health')} /></Band>
  </Pile>;
}
/** Bars that say their number when tapped. The newest one with something in it starts picked. */
export function Bars({ bars, say }: { bars: readonly Bar[]; say: (n: number) => string }) {
  const styles = useStyles(), { c, roomy } = useLook(), [pick, setPick] = useState<string | null>(null), on = bars.find((b) => b.key === pick) ?? [...bars].reverse().find((b) => b.n) ?? bars[bars.length - 1], top = Math.max(1, ...bars.map((b) => b.n)), few = bars.length <= 7 && !roomy;
  return <View style={styles.chart}><Txt accessibilityLiveRegion="polite" digits>{on ? `${on.long}: ${say(on.n)}` : ''}</Txt><View style={styles.bars}>{bars.map((b) => <Tap key={b.key} label={`${b.long}, ${say(b.n)}`} chosen={b.key === on?.key} onPress={() => setPick(b.key)} style={styles.slot}><View style={styles.well}><View style={[styles.bar, { height: b.n ? `${Math.max(at.barLeast, (b.n / top) * 100)}%` : at.barLeast, backgroundColor: b.key === on?.key ? chart.now : b.n ? chart.bar : c.line }]} /></View>{few ? <Txt role="caption" tone="soft" numberOfLines={1}>{b.label}</Txt> : null}</Tap>)}</View>{few || bars.length < 2 ? null : <View style={styles.ends}><Txt role="caption" tone="soft">{bars[0].label}</Txt><Txt role="caption" tone="soft">{bars[bars.length - 1].label}</Txt></View>}</View>;
}

/* ---------------- one workout, one movement ---------------- */

export function SessionPage({ p }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), x = s.sessions.find((y) => y.id === p.id); if (!x) return <Leaf title="Not here any more" />;
  const total = totalLifted(x.moves), units = s.profile.units, chapters = chaptersOf(s, x.moves);
  return <Leaf testID="session" over={`${longDay(x.date)}, ${shortDate(x.date)}`} title={x.name} trailing={<IconButton bare icon="share" label="Share this workout" testID="session-share" onPress={() => go('share', { id: x.id })} />}>
    <Txt tone="soft" digits>{[`${x.minutes} min`, plural(countSets(x.moves), 'set'), total ? `${(units === 'kg' ? Math.round(total / 2.205) : total).toLocaleString('en-US')} ${units} lifted` : ''].filter(Boolean).join(', ')}</Txt>
    {chapters.map((c) => <Part key={c.key} title={heading(c.reason)}><View style={styles.sets}>{c.moves.map((m, i) => <View key={`${m.id}-${i}`}><MoveLine id={m.id} last onPress={() => go('trend', { id: m.id })} /><Sets id={m.id} sets={m.sets} /></View>)}</View></Part>)}
  </Leaf>;
}
/** One movement over time: its heaviest set or most reps each day, then every set. */
export function Trend({ p }: { p: Params }) {
  const { s, set, go } = useForm(), styles = useStyles(), times = timesDone(s, p.id), star = s.favorites.includes(p.id), loaded = times.some((x) => x.sets.some((y) => y.load)), timed = times[0]?.sets[0]?.secs !== undefined, units = s.profile.units, kg = (n: number) => (units === 'kg' ? Math.round(n / 2.205) : n), [all, setAll] = useState(false);
  const value = (x: (typeof times)[number]) => (loaded ? Math.max(...x.sets.map((y) => y.load ?? 0)) : x.sets.reduce((n, y) => n + (y.reps ?? y.secs ?? 0), 0)), bars = times.slice(0, 10).reverse().map((x, i) => ({ key: `${x.session}-${i}`, label: shortDate(x.date), long: sayDay(x.date), n: value(x) }));
  return <Leaf testID="trend" title={nameOf(p.id)} trailing={<IconButton bare icon="star" on={star} tone={star ? 'action' : 'ink'} label={star ? 'Take out of favorites' : 'Add to favorites'} testID="favorite" onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== p.id) : [...f.favorites, p.id] }))} />}>
    <View style={styles.trendTop}><For reasons={served(s, p.id)} />{star ? <Txt role="meta" tone="soft">A favorite. It shows first in your numbers.</Txt> : null}</View>
    {times.length ? <><Part title={loaded ? 'Heaviest set each day' : timed ? 'Seconds each day' : 'Reps each day'}><Bars bars={bars} say={(n) => (loaded ? `${kg(n)} ${units}` : `${n} ${timed ? 'sec' : 'reps'}`)} /></Part>
      <Part title="Every set"><View style={styles.sets}>{(all ? times : times.slice(0, 3)).map((x) => { const sum = x.sets.reduce((n, y) => n + lifted(y, p.id), 0); return <View key={x.session}><Txt role="bodyStrong">{sayDay(x.date)}</Txt><Sets id={p.id} sets={x.sets} />{sum ? <Txt role="meta" tone="soft" digits>{`${kg(sum).toLocaleString('en-US')} ${units} in all`}</Txt> : null}</View>; })}</View>{times.length > 3 ? <Pills><Pill testID="trend-all" label={all ? 'Show less' : `All ${times.length} days`} onPress={() => setAll(!all)} /></Pills> : null}</Part></> : <Txt>Nothing logged yet. Your sets show up here once you’ve done it.</Txt>}
    {times.length ? <Felt id={p.id} /> : null}
    <Line title="How to do it" testID="trend-how" last onPress={() => go('movement', { id: p.id })} />
  </Leaf>;
}
/** How it felt, in their own words, beside what they lifted. */
function Felt({ id }: { id: string }) {
  const { go } = useForm(), [kept] = useLearn(), list = feltOf(kept, id).slice(0, 3);
  return <Part title="How it felt">{list.length ? <View>{list.map((x, i) => <Line key={x.id} title={[x.feel && feelName(x.feel), shortDate(x.date)].filter(Boolean).join(', ')} sub={x.words ? `“${x.words}”` : null} last={i === list.length - 1} right={x.clip ? <Pill testID={`clip-${x.id}`} icon="play" label="Clip" onPress={() => go('clip', { id: x.id })} /> : undefined} />)}</View> : null}<Pills><Pill testID="trend-felt" label="Say how it felt" onPress={() => go('felt', { id })} /><Pill testID="trend-align" label="See how I line up" onPress={() => go('alignment', { id })} /></Pills></Part>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, behind: { paddingTop: space.s12 },
  totals: { gap: space.s16 }, total: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s12, borderBottomWidth: at.line, borderBottomColor: c.line }, chart: { gap: space.s12 }, ends: { flexDirection: 'row', justifyContent: 'space-between' }, bars: { flexDirection: 'row', ...at.barGap }, slot: { flex: 1, gap: space.s4, alignItems: 'center', minWidth: 0 }, well: { ...at.bars, alignSelf: 'stretch', justifyContent: 'flex-end' }, bar: at.bar,
  sets: { gap: space.s20 }, trendTop: { gap: space.s8 },
}));
