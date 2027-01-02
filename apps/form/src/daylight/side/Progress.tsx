// Progress. Three numbers down one side; the one you pick draws its chart on the other, bar by bar from the seam. Then every movement,
// then and now side by side.
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, ScrollView, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { doneMovements, look, measures, sayTop, storyOf, within, type MeasureId, type Span } from '../../whole/areas/learn/numbers';
import { addDays, daysBetween, longDay, monthName, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, plural, sayMove, todays, totalLifted } from '../../whole/core/facts';
import { dueGoals, keptOf, nextCheckIn, placeName, places, thingOf } from '../../whole/areas/learn/data';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params, Session, SetGoal } from '../../whole/core/types';
import { inUnits, keepsWeight, sayBody, weightsOf } from '../../whole/core/weights';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { chart } from '../shared/tokens';
import { Big, Flow, Line, Log, Part, sayParts, sayPounds, SideRow, Steady, Top, Word, Words } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

const spans: readonly { id: Span; label: string }[] = [{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'year', label: 'Year' }, { id: 'all', label: 'All time' }], THEN = 3;
type Kept = { span: Span; what: MeasureId; only: string | null }; const begin: Kept = { span: 'month', what: 'weight', only: null };
/** "30 lb x 8" */
const best = (x: SetGoal, kind: 'load' | 'reps' | 'secs', id: string, units: 'lb' | 'kg') => (kind === 'load' ? `${sayTop('load', x.load ?? 0, id, units).replace(' each', '')} x ${x.reps ?? x.secs ?? 0}` : kind === 'secs' ? `${x.secs ?? 0} sec` : plural(x.reps ?? 0, 'rep'));

export function Progress(_: { p: Params }) {
  const { s, go, mine } = useForm(), styles = useStyles(), { narrow, roomy, short } = useLook(), { seam, gap, edge } = useSeam(), [kept, keep] = mine('side', begin), asked = (s.areas.learn as { only?: string } | undefined)?.only ?? null, only = kept.only ?? asked, { units } = s.profile, [picked, setPicked] = useState<string | null>(null), list = useMemo(() => doneMovements(s), [s]), loaded = !only || storyOf(s, only).kind === 'load';
  const all = useMemo(() => measures(only ?? undefined, loaded), [loaded, only]), what = all.find((m) => m.id === kept.what) ?? all[0], seen = useMemo(() => look(s.sessions, kept.span, what, units), [kept.span, s.sessions, units, what]), slot = seen.slots.find((x) => x.key === picked), most = Math.max(1, ...seen.slots.map((x) => x.value)), many = seen.slots.length, row = many > 7 ? k.barRow : k.barRowTall, high = Math.max(many * row, roomy ? 300 : 232) + space.s16;
  const sessions = slot ? within(s.sessions, kept.span === 'all' ? addDays(slot.to, -daysBetween(seen.slots[0].from, seen.slots[0].to)) : slot.from, slot.to).filter((x) => !only || x.moves.some((m) => m.id === only)) : [];
  if (!s.sessions.length) return <Blank />;
  const filters = [{ id: '', label: 'Everything' }, ...[...list.stars, ...list.rest].map((id) => ({ id, label: nameOf(id) }))];
  return <View testID="progress" style={styles.page}><Top title="Progress" /><Flow testID="progress-scroll">
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: edge }}><Words testID="only" label="Which movement" options={filters} value={only ?? ''} onChange={(id) => { setPicked(null); keep({ only: id || null }); if (asked && !id) keep({ only: null }); }} style={styles.one} /></ScrollView>
    <View style={[styles.chart, { height: high }]}>
      <View style={[styles.numbers, { width: seam }]}>{all.map((m) => { const on = m.id === what.id, v = on ? seen : look(s.sessions, kept.span, m, units), value = on && slot ? slot.value : v.total, words = m.figure(value, units); return <Tap key={m.id} testID={`what-${m.id}`} role="radio" chosen={on} label={`${m.name}, ${m.say(value, units)}`} onPress={() => { setPicked(null); keep({ what: m.id }); }} style={[styles.number, { paddingLeft: edge }]}>
        <Big as={on ? (narrow && roomy ? sizes.lesser : narrow || roomy || words.length > 7 ? sizes.totalNarrow : sizes.total) : sizes.lesser} cap={1.15} tone={on ? 'ink' : 'soft'} numberOfLines={1}>{words}</Big><Steady to={k.chrome}><Txt role={on ? 'bodyStrong' : 'meta'} tone={on ? 'ink' : 'soft'}>{m.id === 'weight' ? `${units} lifted` : m.short}</Txt></Steady>{on ? <View style={styles.pin} /> : null}</Tap>; })}</View>
      <View accessibilityRole="radiogroup" accessibilityLabel={`${what.name}, ${seen.when}`} style={[styles.bars, { left: seam + gap, right: edge }]}>{seen.slots.map((x, i) => <Tap key={x.key} role="radio" chosen={x.key === picked} testID={`bar-${i}`} label={`${x.long}, ${what.say(x.value, units)}`} onPress={() => setPicked(x.key === picked ? null : x.key)} style={styles.barRow}><Steady to={1.05}><Txt role="caption" tone={x.key === picked ? 'ink' : 'soft'} numberOfLines={1} style={sizes.barLabel}>{x.label.replace('Today', 'Now')}</Txt></Steady><View style={styles.rail}><Bar key={`${what.id}-${kept.span}-${only}`} share={x.value / most} i={i} now={i === many - 1} faint={!!picked && x.key !== picked} /></View></Tap>)}</View>
    </View>
    <View style={[styles.under, { paddingHorizontal: edge }]}>
      <Words testID="span" label="How far back" options={spans} value={kept.span} onChange={(span) => { setPicked(null); keep({ span }); }} style={styles.spans} />
      <View accessibilityLiveRegion="polite" testID="said" style={styles.said}><Txt role="bodyStrong">{slot ? slot.long : seen.when}</Txt>{slot ? null : seen.against ? <Txt tone="soft">{seen.against}</Txt> : null}{slot ? sessions.length ? sessions.slice(0, 4).map((x, i) => <Past key={x.id} x={x} only={only ?? undefined} first={!i} />) : <Txt tone="soft">Nothing logged then.</Txt> : null}</View>
      {only ? <Word testID="to-trend" icon="trending-up" label={`${nameOf(only)} over time`} onPress={() => go('trend', { id: only })} /> : null}
      <Part title="Then and now" testID="then-now">{[...list.stars, ...list.rest].filter((id) => !only || id === only).slice(0, THEN).map((id, i) => <ThenNow key={id} id={id} star={list.stars.includes(id)} first={!i} />)}{only ? null : <Word testID="all-movements" label="Every movement" onPress={() => go('movements-done')} />}</Part>
      {only ? null : <Goals />}
      {keepsWeight(s) ? <Body /> : null}
      <Part title="Past workouts" end={<Word testID="all-past" label="All of them" onPress={() => go('history')} />}>{s.sessions.filter((x) => !only || x.moves.some((m) => m.id === only)).slice(0, short ? 2 : THEN).map((x, i) => <Past key={x.id} x={x} only={only ?? undefined} first={!i} />)}</Part>
      <View><Line first testID="to-align" icon="person-standing" title="Form check" onPress={() => go('alignment')} /></View>
    </View>
  </Flow></View>;
}
/** One bar, drawn out from the seam. */
function Bar({ share, i, now, faint }: { share: number; i: number; now: boolean; faint: boolean }) {
  const styles = useStyles(), { calm } = useLook(), [at] = useState(() => new Animated.Value(calm ? 1 : 0));
  useEffect(() => { const run = Animated.timing(at, { toValue: 1, duration: calm ? 1 : 420, delay: calm ? 0 : i * 22, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, i]);
  return <Animated.View style={[styles.bar, now && styles.barNow, !share && styles.barNone, faint && styles.barFaint, { width: at.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${Math.max(2, share * 100)}%`] }) }]} />;
}
/** A page with no history yet: the same page waiting for its first number, and the way to begin. */
function Blank() {
  const { s, go } = useForm(), { start } = useWorkout(), { seam, gap, edge } = useSeam(), { roomy } = useLook(), styles = useStyles(), w = todays(s), { units, onHold } = s.profile;
  return <View testID="progress" style={styles.page}><Top title="Progress" /><Flow><View style={[styles.chart, { height: roomy ? 340 : 300 }]}><View style={[styles.numbers, { width: seam }]}>{[`${units} lifted`, 'minutes', 'workouts'].map((x, i) => <View key={x} style={[styles.number, { paddingLeft: edge }]}><Big as={i ? sizes.lesser : sizes.total} cap={1.15} tone={i ? 'soft' : 'ink'}>0</Big><Steady to={k.chrome}><Txt role={i ? 'meta' : 'bodyStrong'} tone={i ? 'soft' : 'ink'}>{x}</Txt></Steady></View>)}</View>
    <View pointerEvents="none" style={[styles.bars, { left: seam, right: edge }]}>{[0.3, 0.42, 0.5, 0.64, 0.78, 0.94].map((x) => <View key={x} style={styles.barRow}><View style={[styles.bar, styles.barNone, { width: `${x * 100}%` }]} /></View>)}</View></View>
    <View style={[styles.under, { paddingHorizontal: edge, paddingLeft: roomy ? edge : seam + gap }]}><Steady to={k.words}><View style={styles.trendHead}><Txt role="exerciseTitle">Your first workout fills this in</Txt></View>{w && !onHold ? <Button small testID="first-start" label={`Start ${w.name.toLowerCase()}`} onPress={() => start(w)} style={styles.start} /> : onHold ? null : <Button small testID="plan-one" label="Plan a workout" onPress={() => go('add-workout', { date: TODAY })} style={styles.start} />}</Steady></View></Flow></View>;
}
/** The first time on one side of the seam, the latest on the other. */
function ThenNow({ id, star, first }: { id: string; star: boolean; first: boolean }) {
  const { s, go } = useForm(), styles = useStyles(), { seam, gap, edge } = useSeam(), { roomy, narrow } = useLook(), { kind, times } = storyOf(s, id), a = times[0], b = times.at(-1), { units } = s.profile; if (!a || !b) return null;
  const more = b.top - a.top, up = more > 0 ? `+${kind === 'load' ? sayTop('load', more, id, units).replace(' each', '') : kind === 'secs' ? `${more} sec` : plural(more, 'rep')}` : plural(times.length, 'time'), then = <View style={roomy ? undefined : { width: seam + gap - edge }}><Txt role={narrow ? 'bodyStrong' : 'sectionTitle'} tone="soft">{best(a.best, kind, id, units)}</Txt><Txt role="meta" tone="soft">{shortDate(a.date)}</Txt></View>;
  return <Tap testID={`then-${id}`} label={`${nameOf(id)}. ${shortDate(a.date)}: ${best(a.best, kind, id, units)}. ${shortDate(b.date)}: ${best(b.best, kind, id, units)}`} onPress={() => go('trend', { id })} style={[styles.then, !first && styles.hair]}><View style={styles.thenName}><Txt role="bodyStrong">{nameOf(id)}</Txt>{star ? <Icon name="star" tone="action" box={space.s14} /> : null}</View><SideRow style={roomy ? styles.stack : undefined}>{then}<View style={styles.grow}><Txt role={narrow ? 'bodyStrong' : 'sectionTitle'}>{best(b.best, kind, id, units)}</Txt><Txt role="meta" tone={more > 0 ? 'action' : 'soft'} style={more > 0 ? sizes.half : undefined}>{`${shortDate(b.date)}, ${up}`}</Txt></View></SideRow></Tap>;
}
/** What someone wants to be able to do, and how it feels now. When it is time to look again, the way to do that is right here. */
function Goals() {
  const { s, go } = useForm(), styles = useStyles(), { seam, gap, edge } = useSeam(), { roomy } = useLook(), kept = keptOf(s), list = kept.goals.flatMap((id) => thingOf(kept, id) ?? []), due = dueGoals(s), next = nextCheckIn(s, kept), won = kept.reached.length;
  return <Part title="Your goals" testID="goals-part" end={list.length ? <Word testID="to-goals" label="Change" spoken="Change your goals" onPress={() => go('goals')} /> : undefined}>
    {list.length ? list.slice(0, THEN).map((t, i) => { const at = kept.where[t.id] ?? 'effort', n = places.findIndex((x) => x.id === at); return <Tap key={t.id} testID={`goal-${t.id}`} label={`${t.name}. Now: ${placeName(at)}`} onPress={() => go('goal', { id: t.id })} style={[styles.goal, roomy && styles.stack, i > 0 && styles.hair]}><View style={roomy ? undefined : { width: seam + gap - edge, paddingRight: space.s12 }}><Txt role="bodyStrong">{t.name}</Txt></View><View style={roomy ? styles.full : styles.grow}><View style={styles.goalSteps}>{places.map((x, j) => <View key={x.id} style={[styles.goalStep, j <= n && styles.goalOn]} />)}</View><Txt role="meta" tone="soft">{placeName(at)}</Txt></View></Tap>; }) : <Line first testID="to-goals" icon="target" title="Pick something you want to do" sub="Stairs, a heavy box, a high shelf" onPress={() => go('goals')} />}
    {due.length ? <Button small testID="check-in" label="Check in on your goals" onPress={() => go('check-in')} style={styles.start} /> : next && list.length ? <Txt tone="soft">{`Next check-in: ${longDay(next)}, ${shortDate(next)}${won ? `. ${won} reached so far` : ''}`}</Txt> : null}</Part>;
}
/** A past workout: its day on one side, what was done on the other. */
function Past({ x, only, first }: { x: Session; only?: string; first?: boolean }) {
  const { s, go } = useForm(), styles = useStyles(), { seam, gap, edge } = useSeam(), { roomy } = useLook(), { units } = s.profile, lb = totalLifted(x.moves), m = only ? x.moves.find((y) => y.id === only) : undefined, words = m ? sayMove(m, units) : [`${x.minutes} min`, plural(countSets(x.moves), 'set'), lb ? `${sayPounds(lb, units)} ${units}` : ''].filter(Boolean).join(', ');
  return <Tap testID={`past-${x.id}`} label={`${sayDay(x.date)}, ${x.name}, ${words}`} onPress={() => go('session', { id: x.id })} style={[styles.past, roomy && styles.stack, !first && styles.hair]}><View style={roomy ? undefined : { width: seam + gap - edge }}><Txt role="bodyStrong">{x.date === TODAY ? 'Today' : longDay(x.date)}</Txt><Txt role="meta" tone="soft">{shortDate(x.date)}</Txt></View><View style={styles.grow}><Txt role="bodyStrong">{x.name}</Txt><Txt role="meta" tone="soft">{words}</Txt></View></Tap>;
}
function Body() {
  const { s, go } = useForm(), styles = useStyles(), { seam, gap, edge, width } = useSeam(), { units } = s.profile, { roomy, narrow } = useLook(), list = weightsOf(s), last = list[0], first = list.at(-1), wide = roomy ? width - edge * 2 : width - seam - gap - edge, high = k.line * 0.6;
  if (!last || !first) return <Part title="Body weight"><Word testID="add-weight" icon="plus" label="Add today’s" onPress={() => go('weigh')} /></Part>;
  const line = [...list].reverse(), top = Math.max(...line.map((x) => x.lb)), low = Math.min(top - 8, ...line.map((x) => x.lb)), at = line.map((x, i) => [6 + (i / Math.max(1, line.length - 1)) * (wide - 12), 6 + ((top - x.lb) / (top - low)) * (high - 12)] as const), diff = inUnits(Math.abs(last.lb - first.lb), units), end = at.at(-1)!;
  return <Part title="Body weight" end={<Word testID="add-weight" icon="plus" label="Add" onPress={() => go('weigh')} />}><Tap testID="body-weight" label={`Body weight, ${sayBody(last.lb, units)}`} onPress={() => go('body-weight')} style={[styles.body, roomy && styles.stack]}><View style={roomy ? undefined : { width: seam + gap - edge }}><Big as={narrow || roomy ? sizes.totalNarrow : sizes.total} cap={1.15}>{`${inUnits(last.lb, units)}`}</Big><Txt role="meta" tone="soft">{diff >= 1 ? `${units}, ${diff} ${last.lb < first.lb ? 'lower' : 'higher'} than ${shortDate(first.date)}` : `${units}, steady`}</Txt></View>
    <Svg width={wide} height={high}><Path d={at.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')} stroke={chart.bar} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" /><Circle cx={end[0]} cy={end[1]} r={5} fill={chart.now} /></Svg></Tap></Part>;
}

/** One movement over time, as stairs: each step is a better set than the one before, and the person stands on the last. */
export function Trend({ p }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), { edge, width } = useSeam(), { narrow, roomy } = useLook(), { units } = s.profile, { kind, times } = storyOf(s, p.id), worth = (x: { top: number; best: SetGoal }) => x.top * 100 + (kind === 'load' ? x.best.reps ?? 0 : 0), steps = times.filter((x, i) => times.slice(0, i).every((y) => worth(y) < worth(x))).slice(roomy || narrow ? -4 : -5), a = times[0], b = times.at(-1), low = Math.min(...steps.map(worth)), span = Math.max(1, Math.max(...steps.map(worth)) - low), room = k.stairs - k.stairPerson - k.stairLow - k.stairWords * (roomy ? 1.5 : 1), each = (width - edge * 2) / Math.max(1, steps.length);
  const more = a && b ? b.top - a.top : 0, weeks = a && b ? Math.max(1, Math.round(daysBetween(a.date, b.date) / 7)) : 0;
  return <View testID="trend" style={styles.page}><Top /><Flow><View style={{ paddingHorizontal: edge }}><View style={styles.trendHead}><Txt role="pageTitle" accessibilityRole="header">{nameOf(p.id)}</Txt><Txt tone="soft">{times.length < 2 ? sayParts(p.id) : more > 0 ? `${kind === 'load' ? sayTop('load', more, p.id, units) : kind === 'secs' ? `${more} seconds` : plural(more, 'rep')} more in ${plural(weeks, 'week')}` : `${plural(times.length, 'time')} in ${plural(weeks, 'week')}`}</Txt></View>
    {steps.length ? <View testID="stairs" style={[styles.stairs, { height: k.stairs + k.stairDates }]}>{steps.map((x, i) => { const last = i === steps.length - 1, high = k.stairLow + (steps.length > 1 ? ((worth(x) - low) / span) * 0.6 + (i / (steps.length - 1)) * 0.4 : 1) * room, [one, two] = best(x.best, kind, p.id, units).split(' x '); const words = <Steady to={roomy ? 1.35 : k.chrome}><Txt role={last ? 'sectionTitle' : 'bodyStrong'} tone={last ? 'onAction' : 'soft'} style={styles.stairWord}>{one}</Txt>{two ? <Txt role="meta" tone={last ? 'onAction' : 'soft'} style={styles.stairWord}>{`x ${two}`}</Txt> : null}</Steady>; return <View key={x.key} accessible accessibilityLabel={`${shortDate(x.date)}, ${best(x.best, kind, p.id, units)}`} style={{ width: each }}>{last ? <View style={styles.onTop}><Pic id={p.id} box={Math.min(k.stairPerson, each * 1.5)} plain /></View> : null}{last ? null : words}<View style={[styles.stair, last && styles.stairNow, { height: last ? high + k.stairWords * (roomy ? 1.5 : 1) * 0.6 : high }]}>{last ? words : null}</View><Steady to={1.05}><Txt role="caption" tone="soft" style={styles.stairDate}>{shortDate(x.date)}</Txt></Steady></View>; })}</View> : <Txt>Do it once and your first step starts here.</Txt>}</View>
    <View style={[styles.under, { paddingHorizontal: edge }]}><View><Line first testID="to-movement" title="How to do it" onPress={() => go('movement', { id: p.id })} /></View>
      {times.length ? <Part title="Every time">{[...times].reverse().slice(0, 12).map((x, i) => <View key={x.key} style={[styles.time, i > 0 && styles.hair, roomy && styles.stack]}><Tap testID={`time-${x.session}`} label={`${sayDay(x.date)}. Open that workout`} onPress={() => go('session', { id: x.session })} style={[styles.timeTap, roomy ? undefined : { width: each * 1.4 }]}><Txt role="bodyStrong">{shortDate(x.date)}</Txt></Tap><View style={roomy ? undefined : styles.grow}><Log tight id={p.id} sets={x.sets} units={units} /></View></View>)}</Part> : null}</View></Flow></View>;
}
/** One past workout: each movement stands beside the sets that were done. */
export function SessionPage({ p }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), { edge } = useSeam(), { roomy, narrow } = useLook(), { units } = s.profile, x = s.sessions.find((y) => y.id === p.id);
  if (!x || !x.moves.length) return <View testID="session" style={styles.page}><Top /><View style={{ paddingHorizontal: edge }}><Txt role="exerciseTitle">This workout isn’t here any more</Txt></View></View>;
  const lb = totalLifted(x.moves), facts = [[`${x.minutes}`, x.minutes === 1 ? 'minute' : 'minutes'], [`${countSets(x.moves)}`, 'sets'], ...(lb ? [[sayPounds(lb, units), units]] : [])];
  return <View testID="session" style={styles.page}><Top /><Flow inside={{ paddingHorizontal: edge }}><View style={styles.trendHead}><Txt tone="soft">{x.date === TODAY ? `Today, ${shortDate(x.date)}` : `${longDay(x.date)}, ${shortDate(x.date)}`}</Txt><Txt role="pageTitle" accessibilityRole="header">{x.name}</Txt></View>
    <View style={styles.facts}>{facts.map(([n, word]) => <View key={word} accessible accessibilityLabel={`${n} ${word}`}><Big as={narrow || roomy ? sizes.lesser : sizes.totalNarrow} cap={1.2}>{n}</Big><Txt role="meta" tone="soft">{word}</Txt></View>)}</View>
    {x.moves.map((m, i) => <Tap key={`${m.id}-${i}`} testID={`did-${i}`} label={`${nameOf(m.id)}, ${sayMove(m, units)}. See it over time`} onPress={() => go('trend', { id: m.id })} style={[styles.did, styles.hair]}><View style={{ width: narrow ? sizes.pic : sizes.picTall }}><Pic id={m.id} box={narrow ? sizes.pic : sizes.picTall} plain /></View><View style={styles.grow}><Txt role="sectionTitle">{nameOf(m.id)}</Txt><Log tight id={m.id} sets={m.sets} units={units} /></View></Tap>)}
    <Line testID="share" icon="share" title="Share it" onPress={() => go('share', { id: x.id })} /></Flow></View>;
}
/** Every workout so far, by month. */
export function History() {
  const { s } = useForm(), styles = useStyles(), { edge } = useSeam(), months = useMemo(() => { const out: { key: string; title: string; list: Session[] }[] = []; for (const x of s.sessions) { const key = x.date.slice(0, 7), last = out.at(-1); if (last?.key === key) last.list.push(x); else out.push({ key, title: `${monthName(x.date)} ${x.date.slice(0, 4)}`, list: [x] }); } return out; }, [s.sessions]);
  return <View testID="history" style={styles.page}><Top /><Flow inside={{ paddingHorizontal: edge, gap: space.s20 }}><Txt role="pageTitle" accessibilityRole="header">Past workouts</Txt>{months.length ? months.map((m) => <Part key={m.key} title={m.title} end={<Txt tone="soft">{plural(m.list.length, 'time')}</Txt>}>{m.list.map((x, i) => <Past key={x.id} x={x} first={!i} />)}</Part>) : <Txt tone="soft">Nothing logged yet.</Txt>}</Flow></View>;
}
/** Every movement someone has done, then and now. */
export function MovementsDone() {
  const { s } = useForm(), styles = useStyles(), { edge } = useSeam(), { stars, rest } = doneMovements(s), list = [...stars, ...rest];
  return <View testID="movements-done" style={styles.page}><Top /><Flow inside={{ paddingHorizontal: edge, gap: space.s12 }}><Txt role="pageTitle" accessibilityRole="header">Then and now</Txt><View>{list.length ? list.map((id, i) => <ThenNow key={id} id={id} star={stars.includes(id)} first={!i} />) : <Txt tone="soft">Nothing logged yet.</Txt>}</View></Flow></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, stack: { flexDirection: 'column', gap: space.s4, alignItems: 'flex-start' }, one: { flexWrap: 'nowrap' }, hair: { ...sizes.hairline, borderTopColor: tone.hair }, start: { alignSelf: 'flex-start', marginTop: space.s12 },
  chart: { marginTop: space.s8 }, numbers: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: tone.numbers, ...sizes.fieldEnd, paddingVertical: space.s12 }, number: { flex: 1, justifyContent: 'center' }, pin: { position: 'absolute', right: 0, ...sizes.pin, backgroundColor: c.action }, bars: { position: 'absolute', top: space.s8, bottom: space.s8 }, barRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s4 }, rail: { flex: 1 }, bar: { height: k.barThick, ...sizes.barEnd, backgroundColor: chart.bar }, barNow: { backgroundColor: chart.now }, barFaint: { backgroundColor: tone.steps }, barNone: { backgroundColor: tone.todo },
  under: { paddingTop: space.s8, gap: space.s20 }, spans: { justifyContent: roomy ? 'flex-start' : 'space-between' }, said: { gap: space.s2 }, then: { paddingVertical: space.s12, gap: space.s4 }, thenName: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, past: { flexDirection: 'row', paddingVertical: space.s12, minHeight: size.button }, body: { flexDirection: 'row', alignItems: 'center' },
  goal: { flexDirection: 'row', alignItems: 'center', minHeight: size.button, paddingVertical: space.s8 }, full: { alignSelf: 'stretch' }, goalSteps: { flexDirection: 'row', ...sizes.markGap, marginBottom: space.s4 }, goalStep: { flex: 1, ...sizes.goalStep, backgroundColor: tone.todo }, goalOn: { backgroundColor: chart.now },
  trendHead: { paddingTop: space.s4, paddingBottom: space.s12, gap: space.s2 }, stairs: { flexDirection: 'row', alignItems: 'flex-end' }, stair: { ...sizes.stair, backgroundColor: tone.steps, marginTop: space.s4 }, stairNow: { backgroundColor: c.action, paddingTop: space.s8, paddingHorizontal: space.s4, marginTop: 0 }, stairWord: { paddingLeft: space.s2 }, stairDate: { height: k.stairDates, paddingTop: space.s4, paddingLeft: space.s2 }, onTop: { alignItems: 'center', marginBottom: -space.s8 }, time: { flexDirection: 'row', paddingVertical: space.s4 }, timeTap: { minHeight: size.target, paddingTop: space.s8 }, facts: { flexDirection: 'row', gap: space.s32, paddingBottom: space.s16 }, did: { flexDirection: 'row', alignItems: 'center', gap: space.s16, paddingVertical: space.s12 },
}));
