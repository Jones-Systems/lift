// What you lifted, shown by someone lifting it. Slide along a movement's own line and each day comes back as a log. The totals
// are one swipe away.
import { useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Circle, Line as Rule, Polyline } from 'react-native-svg';
import { addDays, dayIds, longDay, monday, monthName, sayDay, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { countSets, lifted, nameOf, plural, sayLoad, timesDone, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Session, SetGoal } from '../../whole/core/types';
import { Button, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { chart } from '../shared/tokens';
import { Board, Part } from './Board';
import { useWalk } from './Now';
import { Line, Lines, Lineup, SetTable, Words } from './parts';
import { k, sizes } from './tokens';

type Time = { date: string; sets: SetGoal[]; session: string };
/** Favorites first, then what you do most. */
const order = (s: { favorites: string[]; sessions: Session[] }) => { const many = new Map<string, number>(); for (const x of s.sessions) for (const m of x.moves) many.set(m.id, (many.get(m.id) ?? 0) + 1); return [...s.favorites.filter((id) => many.has(id)), ...[...many.keys()].filter((id) => !s.favorites.includes(id)).sort((a, b) => many.get(b)! - many.get(a)!)]; };
const best = (x: Time, loaded: boolean) => (loaded ? Math.max(...x.sets.map((y) => y.load ?? 0)) : x.sets.reduce((n, y) => n + (y.reps ?? y.secs ?? 0), 0));

export function Progress(_: { p: Params }) {
  const { s, mine, go } = useForm(), [{ totals }, keep] = mine('stage', { totals: false }), ids = useMemo(() => order(s), [s]);
  if (!ids.length) return <Board testID="progress" title="Nothing here yet" line="Every set you log shows up here." scene={{ id: 'goblet-squat', title: 'Your first workout', line: 'starts this page', pose: 'settles' }} foot={<Button label="Go to Now" onPress={() => go('today')} />} />;
  return totals ? <Totals onBack={() => keep({ totals: false })} /> : <One ids={ids} onTotals={() => keep({ totals: true })} />;
}
export function Trend({ p }: { p: Params }) { const { s } = useForm(), ids = order(s), at = ids.indexOf(p.id); return at < 0 ? <Board testID="trend" title={nameOf(p.id)} line="Nothing logged yet." scene={{ id: p.id, title: nameOf(p.id) }} /> : <One ids={ids} first={at} testID="trend" />; }

/** One movement: its line, and the day under the finger. */
function One({ ids, first = 0, onTotals, testID = 'progress' }: { ids: string[]; first?: number; onTotals?: () => void; testID?: string }) {
  const { s, go, set } = useForm(), styles = useStyles(), { at, pick, walk } = useWalk(ids.length, first), id = ids[at], times = useMemo(() => [...timesDone(s, id)].reverse(), [id, s]), [day, setDay] = useState<number | null>(null), i = Math.min(day ?? times.length - 1, times.length - 1), x = times[i], loaded = times.some((t) => t.sets.some((y) => y.load)), timed = times[0].sets[0].secs !== undefined, star = s.favorites.includes(id), units = s.profile.units;
  const say = (n: number) => (loaded ? sayLoad({ load: n }, id, units) : `${n} ${timed ? 'seconds' : 'reps'}`), choose = (n: number) => { setDay(null); pick(n); }, start = times[0], value = best(x, loaded), sum = x.sets.reduce((n, y) => n + lifted(y, id), 0), from = best(start, loaded), now = best(times[times.length - 1], loaded);
  return <Board testID={testID} title={nameOf(id)} line={times.length < 2 || from === now ? `${say(now)} ${loaded ? 'at most' : 'in all'}, ${plural(times.length, 'time')}` : `Was ${say(from)} on ${shortDate(start.date)}`}
    aside={onTotals ? <Button small kind="plain" testID="totals" label="Totals" onPress={onTotals} /> : undefined}
    scene={{ id, title: say(value), line: `${i === times.length - 1 ? 'Last time, ' : ''}${shortDate(x.date)}` }} acts={{ walk: walk && ((by) => { setDay(null); walk(by); }), swipe: onTotals ? (by) => { if (by === 1) onTotals(); return by === 1; } : undefined }}
    shelf={<Lineup label="Your movements, favorites first" ids={ids} at={at} onPick={choose} />}
    under={<Trace times={times} loaded={loaded} at={i} onAt={setDay} say={(t) => `${sayDay(t.date)}, ${say(best(t, loaded))}`} />}>
    <Part><View style={styles.dayHead}><IconButton icon="chevron-left" label="The time before" testID="earlier-day" disabled={i === 0} onPress={() => setDay(i - 1)} /><Txt role="bodyStrong" style={styles.middle}>{`${longDay(x.date)}, ${shortDate(x.date)}`}</Txt><IconButton icon="chevron-right" label="The time after" testID="later-day" disabled={i === times.length - 1} onPress={() => setDay(i + 1)} /></View>
      <SetTable id={id} sets={x.sets} title="That day" then={i > 0 ? { title: `First time, ${shortDate(start.date)}`, sets: start.sets } : null} />{sum ? <Txt tone="soft">{`${sum.toLocaleString('en-US')} lb in all that day.`}</Txt> : null}</Part>
    <Lines><Line testID="star" title={star ? 'One of your favorites' : 'Make it a favorite'} sub={star ? 'Tap to take it out' : 'Favorites come first'} onPress={() => { const next = star ? s.favorites.filter((y) => y !== id) : [id, ...s.favorites]; set((f) => ({ ...f, favorites: next })); choose(order({ ...s, favorites: next }).indexOf(id)); }} /><Line testID="how" title="How to do it" onPress={() => go('movement', { id })} /><Line title="Your alignment" sub="How this one lines up over time" onPress={() => go('alignment', { id })} /></Lines>
    <Past />
  </Board>;
}
/** The line of one movement. Slide along it, or step with the arrows below. */
function Trace({ times, loaded, at, onAt, say }: { times: Time[]; loaded: boolean; at: number; onAt: (i: number) => void; say: (t: Time) => string }) {
  const { c, short } = useLook(), styles = useStyles(), [w, setW] = useState(0), h = short ? k.chartShort : k.chart, pad = 16, values = times.map((t) => best(t, loaded)), low = Math.min(...values), high = Math.max(...values), x = (i: number) => (times.length < 2 ? w / 2 : pad + (i / (times.length - 1)) * (w - pad * 2)), y = (v: number) => (high === low ? h / 2 : h - pad - ((v - low) / (high - low)) * (h - pad * 2));
  const now = useRef({ w, n: times.length, at, onAt }); now.current = { w, n: times.length, at, onAt };
  const pan = useRef(PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: (e) => { left.current = e.nativeEvent.locationX; to(left.current); }, onPanResponderMove: (_, g) => to(left.current + g.dx) })).current, left = useRef(0);
  function to(px: number) { const q = now.current, i = Math.max(0, Math.min(q.n - 1, Math.round(((px - 16) / Math.max(1, q.w - 32)) * (q.n - 1)))); if (i !== q.at) q.onAt(i); }
  return <View style={styles.trace}><View testID="trace" accessible accessibilityRole="adjustable" accessibilityLabel="Slide through the days" accessibilityValue={{ text: say(times[at]) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onAt(Math.max(0, Math.min(times.length - 1, at + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))} onLayout={(e) => setW(e.nativeEvent.layout.width)} {...pan.panHandlers} style={{ height: h }}>
    {w ? <View pointerEvents="none"><Svg width={w} height={h}><Rule x1={x(at)} x2={x(at)} y1={0} y2={h} stroke={c.line} strokeWidth={2} /><Polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={chart.bar} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />{values.map((v, i) => (i === at ? null : <Circle key={i} cx={x(i)} cy={y(v)} r={4} fill={c.panel} stroke={chart.bar} strokeWidth={2} />))}<Circle cx={x(at)} cy={y(values[at])} r={11} fill={c.action} stroke={c.panel} strokeWidth={4} /></Svg></View> : null}
  </View><View style={styles.ends}><Txt role="caption" tone="soft">{shortDate(times[0].date)}</Txt><Txt role="caption" tone="soft">{times.length > 1 ? shortDate(times[times.length - 1].date) : ''}</Txt></View></View>;
}

type What = 'weight' | 'sets' | 'minutes' | 'workouts'; type Span = 'week' | 'month' | 'all';
const whats: readonly { id: What; label: string }[] = [{ id: 'weight', label: 'Weight' }, { id: 'sets', label: 'Sets' }, { id: 'minutes', label: 'Minutes' }, { id: 'workouts', label: 'Workouts' }], spans: readonly { id: Span; label: string }[] = [{ id: 'week', label: 'This week' }, { id: 'month', label: 'Month' }, { id: 'all', label: 'All time' }];
const count: Record<What, (x: Session) => number> = { weight: (x) => totalLifted(x.moves), sets: (x) => countSets(x.moves), minutes: (x) => x.minutes, workouts: (x) => (x.snack ? 0 : 1) };
const sayAs: Record<What, (n: number) => string> = { weight: (n) => `${n.toLocaleString('en-US')} lb`, sets: (n) => plural(n, 'set'), minutes: (n) => `${n.toLocaleString('en-US')} min`, workouts: (n) => plural(n, 'workout') };
type Bar = { key: string; label: string; long: string; from: string; to: string };
function barsOf(span: Span, sessions: readonly Session[]): Bar[] {
  const week = monday(TODAY);
  if (span === 'week') return dayIds.map((_, i) => { const d = addDays(week, i); return { key: d, label: shortDay(d), long: sayDay(d), from: d, to: addDays(d, 1) }; });
  if (span === 'month') return Array.from({ length: 5 }, (_, i) => { const d = addDays(week, (i - 4) * 7); return { key: d, label: shortDate(d), long: i === 4 ? 'This week' : `Week of ${shortDate(d)}`, from: d, to: addDays(d, 7) }; });
  const first = sessions.at(-1)?.date ?? TODAY, out: Bar[] = []; for (let y = Number(first.slice(0, 4)), m = Number(first.slice(5, 7)); ;) { const iso = (a: number, b: number) => `${b > 12 ? a + 1 : a}-${String(b > 12 ? 1 : b).padStart(2, '0')}-01`, d = iso(y, m); if (d > TODAY) break; out.push({ key: d, label: monthName(d), long: `${monthName(d)} ${y}`, from: d, to: iso(y, m + 1) }); m += 1; if (m > 12) { m = 1; y += 1; } } return out;
}
function Totals({ onBack }: { onBack: () => void }) {
  const { s } = useForm(), styles = useStyles(), { short, roomy } = useLook(), [what, setWhat] = useState<What>('weight'), [span, setSpan] = useState<Span>('month'), [bar, setBar] = useState<string | null>(null), bars = useMemo(() => barsOf(span, s.sessions), [span, s.sessions]), high = short ? k.barsShort : k.bars;
  const inside = (b: { from: string; to: string }) => s.sessions.filter((x) => x.date >= b.from && x.date < b.to), sum = (list: Session[]) => list.reduce((n, x) => n + count[what](x), 0), values = bars.map((b) => sum(inside(b))), most = Math.max(1, ...values), chosen = bars.find((b) => b.key === bar), whole = { from: bars[0].from, to: bars[bars.length - 1].to }, list = inside(chosen ?? whole), total = sum(list);
  // The person does what gave most of it.
  const give = new Map<string, number>(); for (const x of list) for (const m of x.moves) give.set(m.id, (give.get(m.id) ?? 0) + (what === 'weight' ? m.sets.reduce((n, y) => n + lifted(y, m.id), 0) : m.sets.length)); const lead = [...give].sort((a, b) => b[1] - a[1])[0]?.[0], shorts = list.filter((x) => x.snack).reduce((n, x) => n + x.minutes, 0);
  const far = <Words label="How far back" testID="span" options={spans} value={span} onChange={(x) => { setBar(null); setSpan(x); }} />;
  return <Board testID="totals" title="Totals" line={chosen ? chosen.long : span === 'week' ? 'This week' : span === 'month' ? 'The last five weeks' : `Since ${shortDate(s.sessions.at(-1)?.date ?? TODAY)}`} aside={<Button small kind="plain" testID="by-movement" label="By movement" onPress={onBack} />} acts={{ swipe: (by) => { if (by === -1) onBack(); return by === -1; } }}
    scene={{ id: lead ?? 'goblet-squat', number: true, title: sayAs[what](total), line: lead && total ? `Most of it from ${nameOf(lead)}` : 'Nothing logged here', pose: lead ? 'plays' : 'settles' }}
    under={<View style={styles.totals}><Words label="What to count" testID="measure" options={whats} value={what} onChange={setWhat} />
      <View style={[styles.bars, { height: high + (roomy ? 0 : space.s24) }]}>{bars.map((b, i) => { const on = bar === b.key, last = i === bars.length - 1 && !chosen && span !== 'week'; return <Tap key={b.key} testID={`bar-${i}`} chosen={on} label={`${b.long}, ${sayAs[what](values[i])}`} onPress={() => setBar(on ? null : b.key)} style={styles.barBox}><View style={styles.barRoom}><View style={[styles.bar, { height: Math.max(sizes.barLeast, (values[i] / most) * high), backgroundColor: !values[i] ? chart.rail : on || last ? chart.now : chart.bar }, !values[i] && styles.none]} /></View>{roomy ? null : <Txt role="caption" tone={on ? 'ink' : 'soft'} maxFontSizeMultiplier={1.2} numberOfLines={1}>{b.label}</Txt>}</Tap>; })}</View>
      {roomy ? <View style={styles.ends}><Txt role="caption" tone="soft">{bars[0].label}</Txt><Txt role="caption" tone="soft">{bars[bars.length - 1].label}</Txt></View> : null}
      {short && roomy ? null : far}</View>}>
    {short && roomy ? far : null}
    {what === 'minutes' && shorts ? <Txt tone="soft">{`${shorts} of those minutes came from short sessions.`}</Txt> : null}
    <Past list={list} />
  </Board>;
}
/** Past workouts, newest first. */
function Past({ list }: { list?: Session[] }) {
  const { s, go } = useForm(), [all, setAll] = useState(false), from = list ?? s.sessions; if (!from.length) return null;
  return <Part title="Past workouts"><Lines>{from.slice(0, all ? 40 : 4).map((x) => { const total = totalLifted(x.moves); return <Line key={x.id} testID={`past-${x.id}`} title={x.name} sub={[sayDay(x.date), plural(countSets(x.moves), 'set'), total ? `${total.toLocaleString('en-US')} lb` : ''].filter(Boolean).join(', ')} onPress={() => go('session', { id: x.id })} />; })}</Lines>{from.length > 4 ? <Button kind="quiet" testID="all-past" label={all ? 'Show fewer' : `All ${Math.min(40, from.length)}`} onPress={() => setAll(!all)} /> : null}</Part>;
}
/** One past workout, done again on the stage and listed set by set. */
export function SessionPage({ p }: { p: Params }) {
  const { s, go } = useForm(), x = s.sessions.find((y) => y.id === p.id), { at, pick, walk } = useWalk(x?.moves.length ?? 0), styles = useStyles(), m = x?.moves[at]; if (!x || !m) return <Board testID="session" title="Not here any more" />;
  const total = totalLifted(x.moves);
  return <Board testID="session" start="half" title={x.name} line={[sayDay(x.date), plural(x.minutes, 'minute'), total ? `${total.toLocaleString('en-US')} lb` : ''].filter(Boolean).join(', ')} scene={{ id: m.id, title: nameOf(m.id), line: `${at + 1} of ${x.moves.length}` }} acts={{ walk }} shelf={<Lineup label={`What you did on ${shortDate(x.date)}`} ids={x.moves.map((y) => y.id)} at={at} onPick={pick} />}
    foot={<Button kind="quiet" icon="share" testID="share" label="Share this workout" onPress={() => go('share', { id: x.id })} />}>
    {x.moves.map((y, i) => <Tap key={`${y.id}-${i}`} testID={`did-${i}`} label={`Show ${nameOf(y.id)}`} chosen={i === at} onPress={() => pick(i)} style={styles.did}><Txt role="sectionTitle" tone={i === at ? 'action' : 'ink'}>{nameOf(y.id)}</Txt><SetTable id={y.id} sets={y.sets} title={plural(y.sets.length, 'set')} /></Tap>)}
  </Board>;
}
const useStyles = makeStyles(({ c }) => ({
  trace: { marginHorizontal: size.gutter }, ends: { flexDirection: 'row', justifyContent: 'space-between' }, dayHead: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, middle: { flex: 1, textAlign: 'center' as const },
  totals: { marginHorizontal: size.gutter, gap: space.s4 }, bars: { flexDirection: 'row', gap: space.s8 }, barBox: { flex: 1, alignItems: 'stretch', gap: space.s4 }, barRoom: { flex: 1, justifyContent: 'flex-end' }, bar: { ...sizes.bar }, none: sizes.off, did: { gap: space.s8 },
}));
