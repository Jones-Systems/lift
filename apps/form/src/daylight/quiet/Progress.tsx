// Progress: one number, very large, and one line across the page that says how it came to be. Then each movement as steps that rise,
// body weight, and the past workouts as logs.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { doneMovements, look, measures, sayStory, sayWeight, storyOf, within, type Measure, type MeasureId, type Span } from '../../whole/areas/learn/numbers';
import { fixDone } from '../../whole/areas/workout/results';
import { addDays, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, plural, sayAmount, sayLoad, saySet, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Session, SetGoal } from '../../whole/core/types';
import { inUnits, keepsWeight, sayBody, weightsOf } from '../../whole/core/weights';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { ScrollView } from 'react-native';
import { Needles, Plain, Stair, type Step } from './lines';
import { Act, Leaf, Link, Links, Part, Row, Rule, Serif, SetTable, setsLine, Steady, useGutter, usePaper, Words } from './parts';
import { SetCounts } from './Sheets';
import { hair, k, line } from './tokens';

const spans = [{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'year', label: 'Year' }, { id: 'all', label: 'All time' }] as const;
const names: Record<MeasureId, string> = { weight: 'Weight lifted', minutes: 'Minutes', workouts: 'Workouts', sets: 'Sets', reps: 'Reps' };
/** A month is shown day by day, so every workout has its own needle. */
function windowOf(sessions: readonly Session[], span: Span, m: Measure, units: 'lb' | 'kg') {
  const w = look(sessions, span, m, units); if (span !== 'month') return w;
  return { ...w, slots: Array.from({ length: 28 }, (_, i) => { const d = addDays(TODAY, i - 27); return { key: d, from: d, to: d, label: shortDate(d), long: sayDay(d), value: within(sessions, d, d).reduce((n, x) => n + m.of(x), 0) }; }) };
}
export function Progress() {
  const { s, go, home } = useForm(), styles = useStyles(), spot = useSpot(), edge = useGutter(), ground = usePaper(), { narrow, roomy } = useLook(), units = s.profile.units, [what, setWhat] = useState<MeasureId>('weight'), [span, setSpan] = useState<Span>('month'), [only, setOnly] = useState<string | null>(null), [pick, setPick] = useState<string | null>(null);
  const loaded = totalLifted(s.sessions.flatMap((x) => x.moves)) > 0, done = useMemo(() => doneMovements(s), [s]), ids = [...done.stars, ...done.rest], [move, setMove] = useState(ids[0] ?? ''), story = storyOf(s, only ?? move), list = measures(only ?? undefined, only ? story.kind === 'load' : true).filter((m) => m.id !== 'weight' || loaded).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)), m = list.find((x) => x.id === what) ?? list[0];
  const w = windowOf(s.sessions, span, m, units), lastFull = w.slots.filter((x) => x.value).at(-1)?.key ?? null, on = w.slots.find((x) => x.key === (pick ?? lastFull)) ?? null, inside = on ? within(s.sessions, span === 'all' ? w.slots[0].from : on.from, on.to).filter((x) => !only || x.moves.some((y) => y.id === only)) : [];
  useEffect(() => { setPick(null); }, [span, what, only]);
  if (!s.sessions.length) return <Leaf testID="progress" title="Progress"><Txt>Your first workout puts the first line on this page. From then on you see what you lifted, and how each movement goes up.</Txt>{s.workouts.some((x) => !x.done) ? <Act testID="to-today" label="Go to today" onPress={() => home('today')} /> : null}<Body /></Leaf>;
  const figure = m.figure(w.total, units), unit = m.id === 'weight' ? units : m.id === 'minutes' ? 'min' : '', size = narrow || figure.length > 7 ? 'count' : 'huge';
  return <View testID="progress" style={[styles.page, ground]}><ScrollView testID="progress-scroll" contentContainerStyle={{ paddingTop: spot.top, paddingBottom: spot.bottom + space.s32 }}>
    <View style={{ paddingHorizontal: edge }}><Words serif label="What to show" testID="measure" options={list.map((x) => ({ id: x.id, label: names[x.id] }))} value={m.id} onChange={setWhat} />
      <View style={styles.total}><Serif as={size} cap={1.15} digits testID="total" accessibilityRole="header">{figure}</Serif>{unit ? <Serif as="lead" cap={1.15}>{unit}</Serif> : null}</View>
      <Txt>{[w.when, w.against].filter(Boolean).join('. ').replace(/\.\.$/, '.')}</Txt>
      {only ? <View style={styles.only}><Txt role="bodyStrong">{`Only ${nameOf(only).toLowerCase()}`}</Txt><Link testID="everything" label="Show everything" onPress={() => setOnly(null)} /></View> : null}</View>
    <View style={styles.chart}><Needles id={`${span}-${m.id}-${only}`} edge={edge} list={w.slots} picked={on?.key ?? null} onPick={setPick} say={(n) => m.say(n, units)} label={`${names[m.id]} over time`} /></View>
    <View style={[styles.under, { paddingHorizontal: edge }]}><Words even label="How far back" testID="span" options={spans} value={span} onChange={setSpan} />
      {on ? <View accessibilityLiveRegion="polite" style={styles.inside}><View style={[styles.insideHead, roomy && styles.tall]}><Serif as="name">{on.long}</Serif><Txt role="bodyStrong" digits>{m.say(on.value, units)}</Txt></View>{inside.slice(0, span === 'all' ? 2 : 3).map((x) => <Past key={x.id} x={x} only={only} dated={on.from === on.to} />)}{inside.length > 3 && span !== 'all' ? <Txt tone="soft" style={styles.more}>{`and ${inside.length - 3} more`}</Txt> : inside.length ? null : <Txt tone="soft">No workouts then.</Txt>}</View> : null}
      <Part title="Each movement" right={<Link testID="all-moves" label={`All ${ids.length}`} spoken="Every movement you have done" onPress={() => go('movements-done')} />}><Words label="Your movements" testID="move" options={ids.slice(0, 10).map((id) => ({ id, label: nameOf(id) }))} value={move} onChange={setMove} /><Steps id={move} /><Links><Link testID="only" label="Show only this above" onPress={() => { setOnly(move); }} /><Link testID="trend" label="Every time" spoken={`Every time you did ${nameOf(move)}`} onPress={() => go('trend', { id: move })} /></Links></Part>
      <Body />
      <Part title="Past workouts">{s.sessions.slice(0, 4).map((x) => <Past key={x.id} x={x} />)}{s.sessions.length > 4 ? <Links><Link testID="history" label={`All ${s.sessions.length}`} spoken="All past workouts" onPress={() => go('history')} /></Links> : null}</Part></View></ScrollView>
    <View pointerEvents="none" style={[styles.clock, ground, { height: spot.top - space.s4 }]} /></View>;
}
const order: MeasureId[] = ['weight', 'reps', 'minutes', 'sets', 'workouts'];
function Past({ x, only, dated }: { x: Session; only?: string | null; /** The day stands over it already. */ dated?: boolean }) {
  const { s, go } = useForm(), lb = totalLifted(x.moves), m = only ? x.moves.find((y) => y.id === only) : null;
  return <Row testID={`session-${x.id}`} title={x.name} sub={m ? setsLine(m.sets, m.id, s.profile.units) : `${dated ? '' : `${sayDay(x.date)}. `}${[plural(x.minutes, 'minute'), plural(countSets(x.moves), 'set')].join(', ')}`} right={dated ? undefined : m ? sayDay(x.date) : lb ? sayWeight(lb, s.profile.units) : undefined} onPress={() => go('session', { id: x.id })} />;
}

/** Each time it changed is a step. What is the same as before adds none. */
function stepsOf(times: ReturnType<typeof storyOf>['times'], id: string, units: 'lb' | 'kg', most: number): Step[] {
  const same = (a: SetGoal, b: SetGoal) => a.load === b.load && a.reps === b.reps && a.secs === b.secs, kept = times.filter((t, i) => !i || !same(t.best, times[i - 1].best)), worth = (x: SetGoal) => (x.load ? x.load * (1 + (x.reps ?? 0) / 30) : x.secs ?? x.reps ?? 0);
  return kept.slice(-most).map((t) => ({ key: t.key, n: worth(t.best), top: t.best.load ? `${sayLoad(t.best, id, units).replace(' each', '')}\nx ${t.best.reps ?? `${t.best.secs} sec`}` : sayAmount(t.best), under: shortDate(t.date), label: `${shortDate(t.date)}, ${saySet(t.best, id, units)}` }));
}
export function Steps({ id }: { id: string }) {
  const { s } = useForm(), { narrow, roomy, short } = useLook(), story = storyOf(s, id), steps = stepsOf(story.times, id, s.profile.units, narrow || roomy ? 3 : 5), styles = useStyles(); if (!story.times.length) return <Txt tone="soft">Not done yet.</Txt>;
  return <View style={styles.steps}><Txt>{steps.length > 1 ? `${sayStory(s, id)}.` : `The same each time so far, ${plural(story.times.length, 'time')}.`}</Txt><Stair id={id} steps={steps} high={short ? k.stairShort + space.s16 : k.stair + space.s16} /></View>;
}
function Body() {
  const { s, go } = useForm(), styles = useStyles(), { units } = s.profile; if (!keepsWeight(s)) return null; const list = weightsOf(s), last = list[0], line = [...list].slice(0, 12).reverse();
  return <Part title="Body weight" right={<Link testID="weigh" label={last?.date === TODAY ? 'Change' : 'Add today'} spoken="Add your body weight" onPress={() => go('weigh')} />}>{last ? <View style={styles.body}><View><Serif as="lead" cap={1.3} digits>{sayBody(last.lb, units)}</Serif><Txt tone="soft">{sayDay(last.date)}</Txt></View>{line.length > 2 ? <View style={styles.grow}><Plain values={line.map((x) => inUnits(x.lb, units))} high={k.corner / 2} least={10} label={`Body weight since ${shortDate(line[0].date)}`} /></View> : null}</View> : <Txt tone="soft">Add it when you like, and a line starts here.</Txt>}{line.length > 2 ? <Links><Link testID="body-weight" label="Every entry" onPress={() => go('body-weight')} /></Links> : null}</Part>;
}

/* ---------------- one movement over time, one workout, all of them ---------------- */

export function Trend({ p }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), { times } = storyOf(s, p.id);
  return <Leaf testID="trend" title={nameOf(p.id)}><Steps id={p.id} /><View><Rule ink />{[...times].reverse().map((t) => <View key={t.key} style={styles.time}><View style={styles.insideHead}><Serif as="name">{sayDay(t.date)}</Serif><Link label="Open" spoken={`Open ${sayDay(t.date)}`} onPress={() => go('session', { id: t.session })} /></View><SetTable id={p.id} sets={t.sets} /></View>)}</View><Links><Link testID="trend-how" label="How to do it" onPress={() => go('movement', { id: p.id })} /></Links></Leaf>;
}
/** A past workout, set by set. Tap a set to correct it. */
export function SessionPage({ p }: { p: Params }) {
  const { s, go, change } = useForm(), styles = useStyles(), { narrow } = useLook(), x = s.sessions.find((y) => y.id === p.id) ?? s.sessions[0], [fix, setFix] = useState<string | null>(null), units = s.profile.units; if (!x) return <Leaf testID="session" title="Nothing here yet"><Txt>Workouts you finish are kept here.</Txt></Leaf>;
  const lb = totalLifted(x.moves);
  return <Leaf testID="session" title={x.name} kicker={`${longDay(x.date)}, ${shortDate(x.date)}`}><View style={styles.figures}>{[lb ? { n: sayWeight(lb, units).split(' ')[0], of: units } : null, { n: `${x.minutes}`, of: 'min' }, { n: `${countSets(x.moves)}`, of: 'sets' }].map((f) => (f ? <View key={f.of} style={styles.figure}><Steady to={1}><Serif as={narrow ? 'lead' : 'title'} cap={1.1} digits>{f.n}</Serif></Steady><Txt tone="soft">{f.of}</Txt></View> : null))}</View>
    <View><Rule ink />{x.moves.map((m, i) => { const at = m.sets.findIndex((_, n) => fix === `${i}-${n}`), set = m.sets[at]; return <View key={`${m.id}-${i}`} style={styles.time}><View style={styles.insideHead}><Serif as="name" style={styles.grow}>{nameOf(m.id)}</Serif><Link label="Steps" spoken={`How ${nameOf(m.id)} goes over time`} onPress={() => go('trend', { id: m.id })} /></View>
      <SetTable id={m.id} sets={m.sets} picked={at} testID={`fix-${m.id}`} onPick={(n) => setFix(fix === `${i}-${n}` ? null : `${i}-${n}`)} />{set ? <SetCounts id={m.id} set={set} name="fix" onChange={(y) => change(`${nameOf(m.id)}, set ${at + 1}: ${saySet(y, m.id, units)}.`, (f) => fixDone(f, x.id, i, at, y))} /> : null}</View>; })}</View>
    <Links><Link testID="share" label="Show your group" onPress={() => go('share', { id: x.id })} /></Links></Leaf>;
}
export function History() {
  const { s } = useForm(), styles = useStyles(), months = [...new Set(s.sessions.map((x) => x.date.slice(0, 7)))];
  return <Leaf testID="history" title="Past workouts" kicker={plural(s.sessions.length, 'workout')}>{months.map((m) => { const list = s.sessions.filter((x) => x.date.startsWith(m)); return <Part key={m} title={new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}><Txt tone="soft">{[plural(list.length, 'workout'), sayWeight(list.reduce((n, x) => n + totalLifted(x.moves), 0), s.profile.units)].join(', ')}</Txt>{list.map((x) => <Past key={x.id} x={x} />)}</Part>; })}{months.length ? null : <Txt style={styles.grow}>Workouts you finish are kept here.</Txt>}</Leaf>;
}
/** Every movement done so far, favorites first. */
export function MovementsDone() {
  const { s, go } = useForm(), { stars, rest } = doneMovements(s), row = (id: string) => <Row key={id} testID={`done-${id}`} title={nameOf(id)} sub={sayStory(s, id)} onPress={() => go('trend', { id })} />;
  return <Leaf testID="movements-done" title="Your movements">{stars.length ? <Part title="Favorites">{stars.map(row)}</Part> : null}<Part title={stars.length ? 'The others' : 'Most often first'}>{rest.map(row)}</Part></Leaf>;
}
const useStyles = makeStyles(({ c, roomy, short }) => ({
  page: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, clock: { position: 'absolute', top: 0, left: 0, right: 0 }, tall: { flexDirection: 'column', alignItems: 'flex-start' },
  total: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s8, paddingTop: short ? space.s8 : space.s20 }, only: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.s12 }, chart: { paddingTop: short ? space.s8 : space.s20 }, under: { gap: short ? space.s24 : space.s32, paddingTop: space.s4 },
  inside: { marginTop: -space.s12 }, insideHead: { flexDirection: 'row', flexWrap: roomy ? 'wrap' : 'nowrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.s12 }, more: { paddingTop: space.s8 }, steps: { paddingTop: space.s8, gap: space.s4 }, body: { flexDirection: 'row', alignItems: 'center', gap: space.s24 },
  time: { paddingVertical: space.s12, borderBottomWidth: line.thin, borderBottomColor: hair }, figures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24 }, figure: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s4 },
}));
