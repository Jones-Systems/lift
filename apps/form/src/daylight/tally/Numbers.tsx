// Numbers: one large figure to switch, every movement with its own small line, body weight, and past workouts as logs.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { daysBetween, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, plural, sayLoad, saySet, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Session } from '../../whole/core/types';
import { Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { inUnits, keepsWeight, putWeights, sayBody, toPounds, weightsOf } from '../../whole/core/weights';
import { Columns, Line, Spark } from './charts';
import { useGlance, useOpen } from './glance';
import { GoalsPart } from './Goals';
import { Act, Band, Big, each, Flat, Link, Log, Num, Part, Sets, Steady, Unfold, useLand, Words } from './parts';
import { byMovement, changed, columns, follows, since, whats, within, type Span, type Times, type What } from './sums';
import { gutter, sizes } from './tokens';

const spans = [{ id: 'week', label: 'This week' }, { id: 'month', label: '5 weeks' }, { id: 'all', label: 'All time' }] as const;
export function Numbers() {
  const { s, home } = useForm(), { ask, send } = useGlance(), styles = useStyles(), lifts = useMemo(() => s.sessions.some((x) => whats.weight.of(x) > 0), [s.sessions]), [wanted, setWhat] = useState<What>('weight'), /* With no weight logged yet there is none to add up. */ what: What = wanted === 'weight' && !lifts ? 'sets' : wanted, [span, setSpan] = useState<Span>('month'), [picked, setPicked] = useState<number | null>(null), [move, setMove] = useState<string | null>(null), [past, setPast] = useState<string | null>(null), [land, setLand] = useState<string | null>(null);
  useEffect(() => { if (ask?.kind === 'trend') { setSpan('all'); setMove(ask.id); } else if (ask?.kind === 'session') setPast(ask.id); else if (ask?.kind !== 'weight' && ask?.kind !== 'list') return; setLand(ask.kind === 'list' ? ask.of : ask.kind === 'weight' ? (ask.add ? 'weigh' : 'weight') : ask.id); send(null); }, [ask, send]);
  const units = s.profile.units, list = useMemo(() => columns(span, what, s.sessions, units), [span, what, s.sessions, units]), one = picked === null ? null : list[picked], total = one ? one.value : list.reduce((n, x) => n + x.value, 0);
  if (!s.sessions.length) return <Flat testID="progress"><View style={styles.main}><Big as={sizes.menu}>Your first workout starts this page</Big><Txt tone="soft">Every set you log shows up here, by movement and by day.</Txt><Button kind="quiet" label="Go to Today" onPress={() => home('today')} style={styles.left} /></View></Flat>;
  return <Flat testID="progress">
    <View style={styles.main}>
      <View><Words label="What to add up" testID="what" options={(Object.keys(whats) as What[]).filter((id) => id !== 'weight' || lifts).map((id) => ({ id, label: whats[id].label }))} value={what} onChange={setWhat} />
        <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${total.toLocaleString('en-US')} ${whats[what].unit(total, units)}`} style={styles.total}><Big as={sizes.figure} cap={1.3} digits testID="total">{total.toLocaleString('en-US')}</Big><Txt role="button">{whats[what].unit(total, units)}</Txt></View>
        <Txt tone="soft">{one ? one.long : span === 'week' ? 'So far this week' : span === 'month' ? 'This week and the four before' : `Since ${shortDate(since('all', s.sessions))}`}</Txt></View>
      <Columns list={list} picked={picked} onPick={setPicked} say={(n) => `${n.toLocaleString('en-US')} ${whats[what].unit(n, units)}`} />
      <Words label="How far back" testID="span" options={spans} value={span} onChange={(x) => { setSpan(x); setPicked(null); }} />
    </View>
    <Movements span={span} open={move} onOpen={setMove} land={land} />
    <Band><GoalsPart /><BodyWeight land={land === 'weight' || land === 'weigh'} add={land === 'weigh'} /><PastWorkouts open={past} onOpen={setPast} land={land} /></Band>
  </Flat>;
}

/* ---------------- every movement ---------------- */

const SOME = 6;
function Movements({ span, open, onOpen, land }: { span: Span; open: string | null; onOpen: (id: string | null) => void; land: string | null }) {
  const { s, set } = useForm(), styles = useStyles(), [every, setEvery] = useState(false), [sort, setSort] = useState<'often' | 'name'>('often'), [order, setOrder] = useState(false), list = useMemo(() => byMovement(within(span, s.sessions)), [span, s.sessions]);
  const rank = (id: string) => { const at = s.favorites.indexOf(id); return at < 0 ? 99 : at; }, rows = [...list].sort((a, b) => rank(a.id) - rank(b.id) || (sort === 'name' ? nameOf(a.id).localeCompare(nameOf(b.id)) : 0)), stars = rows.filter((x) => s.favorites.includes(x.id)), shown = every || (open && rows.findIndex((x) => x.id === open) >= SOME) ? rows : rows.slice(0, SOME);
  const up = (id: string) => set((f) => { const at = f.favorites.indexOf(id), next = [...f.favorites]; if (at > 0) [next[at - 1], next[at]] = [next[at], next[at - 1]]; return { ...f, favorites: next }; });
  const top = useLand(land === 'moves');
  return <View ref={top} collapsable={false} style={styles.moves}>
    <View style={styles.head}><Big as={sizes.menu} accessibilityRole="header" style={styles.headTitle}>Every movement</Big>{stars.length > 1 ? <Link testID="order" label={order ? 'Done' : 'Order stars'} onPress={() => setOrder(!order)} /> : null}</View>
    <Words label="Sort by" testID="sort" options={[{ id: 'often', label: 'Most often' }, { id: 'name', label: 'A to Z' }]} value={sort} onChange={setSort} />
    {shown.map((x) => <Movement key={x.id} id={x.id} times={x.times} star={s.favorites.includes(x.id)} land={land === x.id} open={open === x.id} onOpen={() => onOpen(open === x.id ? null : x.id)} onUp={order && rank(x.id) > 0 && rank(x.id) < 99 ? () => up(x.id) : undefined} />)}
    {rows.length ? null : <Txt tone="soft">Nothing logged this week yet.</Txt>}
    {rows.length > SOME ? <Link testID="every-move" label={every ? 'Show fewer' : `All ${rows.length} movements`} onPress={() => setEvery(!every)} /> : null}
  </View>;
}
function Movement({ id, times, star, land, open, onOpen, onUp }: { id: string; land: boolean; times: Times; star: boolean; open: boolean; onOpen: () => void; onUp?: () => void }) {
  const { s, set } = useForm(), go = useOpen(), styles = useStyles(), { narrow, roomy } = useLook(), [all, setAll] = useState(false), units = s.profile.units, of = follows(times), diff = changed(id, times, units), loaded = times.some((t) => t.best.load), timed = times[0].best.secs !== undefined, name = nameOf(id), best = saySet(times[0].best, id, units);
  const say = (n: number) => (loaded ? sayLoad({ load: n }, id, units) || 'Body weight' : `${n} ${timed ? 'sec' : 'reps'}`), flip = () => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== id) : [...f.favorites, id] }));
  const row = useLand(land && open);
  return <View ref={row} collapsable={false} testID={`trend-${id}`}>
    <View style={styles.rowWrap}><Tap testID={`trend-open-${id}`} open={open} label={`${name}${star ? ', starred' : ''}. Best set last time, ${best}. ${diff ? `${diff.text} since the first time` : ''}`} onPress={onOpen} style={[styles.row, roomy && styles.rowTall]}>
      <View style={[styles.who, roomy && styles.whoTall]}>{narrow ? null : <Pic id={id} box={sizes.picSmall} plain start={!open} />}<View style={styles.grow}><View style={styles.named}><Txt role="bodyStrong">{name}</Txt>{star ? <Icon name="star" tone="action" box={14} /> : null}</View><Txt role="meta" tone="soft" digits>{best}</Txt></View></View>
      <View style={styles.end}><Spark values={times.slice(0, 12).map(of).reverse()} /><View style={[styles.change, roomy && styles.changeTall]}><Steady to={1.4}><Txt role="bodyStrong" digits tone={diff?.up ? 'action' : 'soft'} style={styles.right}>{diff ? diff.text : times.length < 2 ? 'First' : 'Same'}</Txt></Steady></View></View></Tap>
      {onUp ? <IconButton bare icon="arrow-up" label={`Put ${name} higher`} testID={`up-${id}`} onPress={onUp} /> : null}</View>
    <Unfold open={open}><View style={styles.inside}>
      <Line label={`${name}, ${loaded ? 'heaviest set' : timed ? 'longest hold' : 'most reps'} each time`} say={say} points={times.slice(0, 14).map((t) => ({ key: t.session, value: of(t), when: shortDate(t.date) })).reverse()} />
      <View style={styles.acts}><Act testID={`star-${id}`} icon="star" label={star ? 'Starred' : 'Star it'} on={star} onPress={flip} /><Act testID={`about-${id}`} icon="person-standing" label="How to do it" onPress={() => go('movement', { id })} /></View>
      <View style={styles.logs}>{each(id) ? <Txt role="meta" tone="soft">{`Every set, ${each(id)}`}</Txt> : null}{times.slice(0, all ? 30 : 5).map((t) => <Log key={t.session} id={id} date={t.date} sets={t.sets} />)}{times.length > 5 ? <Link label={all ? 'Show fewer' : `All ${times.length} times`} onPress={() => setAll(!all)} /> : null}</View>
    </View></Unfold>
  </View>;
}

/* ---------------- body weight and past workouts ---------------- */

function BodyWeight({ land, add }: { land: boolean; add: boolean }) {
  const { s, change } = useForm(), styles = useStyles(), row = useLand(land), list = weightsOf(s), units = s.profile.units, now = list[0], [open, setOpen] = useState(add), [draft, setDraft] = useState(now?.lb ?? 165), say = (lb: number) => sayBody(lb, units), diff = now ? Math.round((inUnits(now.lb, units) - inUnits(list.at(-1)!.lb, units)) * 10) / 10 : 0, step = units === 'kg' ? 0.2 : 0.5;
  useEffect(() => { if (add) setOpen(true); }, [add]);
  const save = () => { setOpen(false); change(`Body weight today: ${say(draft)}.`, (f) => putWeights(f, { weights: [{ date: TODAY, lb: draft }, ...weightsOf(f).filter((x) => x.date !== TODAY)] })); }, move = (by: number) => setDraft((x) => Math.min(700, Math.max(60, toPounds(Math.round((inUnits(x, units) + by * step) * 10) / 10, units))));
  if (!keepsWeight(s)) return <View ref={row} collapsable={false}><Part testID="weight" title="Body weight" end={<Link testID="weight-on" label="Turn it on" onPress={() => change('Body weight is on again.', (f) => putWeights(f, { weightOff: false }))} />}><Txt tone="soft">Off. Nothing was deleted, and it shows nowhere.</Txt></Part></View>;
  return <View ref={row} collapsable={false}><Part testID="weight" title="Body weight" end={<Link testID="weigh" label={open ? 'Close' : 'Add today'} onPress={() => { setDraft(now?.lb ?? 165); setOpen(!open); }} />}>
    <Unfold open={open}><View style={styles.inside}><View style={styles.weigh}><View style={styles.weighNum}><Num testID="lb" label="body weight" unit={units} value={`${inUnits(draft, units)}`} onStep={move} /></View><Button small testID="weigh-save" label="Save" onPress={save} /></View>
      {now?.date === TODAY ? <Act white testID="delete-weight" icon="trash-2" label="Delete today’s" onPress={() => { setOpen(false); change('Weight deleted.', (f) => putWeights(f, { weights: weightsOf(f).filter((x) => x.date !== TODAY) })); }} /> : null}<Link testID="weight-off" label="I’d rather not keep my weight" onPress={() => { setOpen(false); change('Body weight is off. Nothing was deleted.', (f) => putWeights(f, { weightOff: true })); }} /></View></Unfold>
    {list.length > 1 ? <Line label="Body weight over time" say={say} points={[...list].reverse().map((x) => ({ key: x.date, value: x.lb, when: x.date === TODAY ? 'Today' : shortDate(x.date) }))} /> : now ? <Txt digits>{`${say(now.lb)} on ${shortDate(now.date)}`}</Txt> : <Txt tone="soft">Add it if you’d like to. Nobody else sees it.</Txt>}
    {list.length > 1 ? <Txt tone="soft" digits>{diff ? `${Math.abs(diff)} ${units} ${diff < 0 ? 'less' : 'more'} than ${shortDate(list.at(-1)!.date)}` : `The same as ${shortDate(list.at(-1)!.date)}`}</Txt> : null}
  </Part></View>;
}
function PastWorkouts({ open, onOpen, land }: { land: string | null; open: string | null; onOpen: (id: string | null) => void }) {
  const { s } = useForm(), styles = useStyles(), [many, setMany] = useState(6), at = s.sessions.findIndex((x) => x.id === open), list = s.sessions.slice(0, Math.max(many, at + 1));
  const top = useLand(land === 'past');
  return <View ref={top} collapsable={false}><Part testID="past" title="Past workouts">{list.map((x) => <Past key={x.id} x={x} land={land === x.id} open={open === x.id} onOpen={() => onOpen(open === x.id ? null : x.id)} />)}{list.length < s.sessions.length ? <Link label="Show more" onPress={() => setMany(many + 10)} /> : null}<View style={styles.tail} /></Part></View>;
}
function Past({ x, open, onOpen, land }: { land: boolean; x: Session; open: boolean; onOpen: () => void }) {
  const row = useLand(land && open), go = useOpen(), styles = useStyles(), lb = totalLifted(x.moves), ago = daysBetween(x.date, TODAY);
  return <View ref={row} collapsable={false} testID={`past-${x.id}`}><Tap testID={`past-open-${x.id}`} open={open} label={`${x.name}, ${shortDate(x.date)}, ${x.minutes} minutes`} onPress={onOpen} style={styles.past}><View style={styles.grow}><Txt role="bodyStrong">{x.name}</Txt><Txt role="meta" tone="soft" digits>{[ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : shortDate(x.date), `${x.minutes} min`, plural(countSets(x.moves), 'set'), lb ? `${lb.toLocaleString('en-US')} lb` : ''].filter(Boolean).join(', ')}</Txt></View><Icon name={open ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>
    <Unfold open={open}><View style={styles.inside}>{x.moves.map((m, i) => <View key={`${m.id}-${i}`} style={styles.logs}><Txt role="bodyStrong">{`${nameOf(m.id)}${each(m.id) ? `, ${each(m.id)}` : ''}`}</Txt><Sets id={m.id} sets={m.sets} kinds="done" /></View>)}<Link testID="share" label="Share this workout" onPress={() => go('share', { id: x.id })} /></View></Unfold></View>;
}
const useStyles = makeStyles(({ narrow, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, left: { alignSelf: 'flex-start' }, main: { paddingHorizontal: gutter, gap: space.s16 }, total: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.s8, paddingTop: space.s8 },
  moves: { paddingHorizontal: gutter, paddingTop: space.s32, gap: space.s4 }, head: roomy ? {} : { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.s8 }, headTitle: roomy ? {} : { flex: 1, minWidth: 0 }, rowWrap: { flexDirection: 'row', alignItems: 'center' },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: sizes.day1.minHeight, paddingVertical: space.s8 }, rowTall: { flexDirection: 'column', alignItems: 'stretch' }, who: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, whoTall: { flexGrow: 0, flexBasis: 'auto' }, named: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, end: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, change: { ...sizes.change }, changeTall: { width: 'auto', paddingLeft: space.s12 }, right: { textAlign: 'right' as const },
  inside: { paddingTop: space.s8, paddingBottom: space.s20, gap: space.s16 }, acts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, logs: { gap: space.s8 }, weigh: { flexDirection: 'row', alignItems: 'center', gap: space.s16, paddingBottom: space.s12, flexWrap: 'wrap' }, weighNum: narrow ? { flexBasis: '100%', flexDirection: 'row' } : { ...sizes.weigh, flexDirection: 'row' }, past: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: sizes.day1.minHeight }, tail: { height: space.s24 },
}));
