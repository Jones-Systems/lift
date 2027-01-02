// Progress: one big total and its chart, then each movement's rising steps, then body weight, and every past workout lower down.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useLearn } from '../../whole/areas/learn/data';
import { doneMovements, look, measures, sayStory, storyOf, type MeasureId, type Span } from '../../whole/areas/learn/numbers';
import { shortDate, shortDay, TODAY, daysBetween } from '../../whole/core/dates';
import { countSets, nameOf, plural, timesDone } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Session } from '../../whole/core/types';
import { inUnits, keepsWeight, weightsOf } from '../../whole/core/weights';
import { Icon, SheetBody, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { chart, wash } from '../shared/tokens';
import { Band, Scroll, useGrow } from './alive';
import { useEffect } from 'react';
import { Columns } from './Chart';
import { Line } from './Lines';
import { comma, weightOf } from './say';
import { Blank, MiniSteps, Steps } from './Steps';
import { big, gutter, sizes } from './tokens';
import { Top } from './Top';
import { Act, Choose, Count, Head, Pad, Title, Word } from './words';

const spans = [{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'year', label: 'Year' }, { id: 'all', label: 'All time' }] as const;
const names: Record<MeasureId, string> = { weight: 'Weight', minutes: 'Minutes', workouts: 'Workouts', sets: 'Sets', reps: 'Reps' }, ORDER: MeasureId[] = ['weight', 'reps', 'minutes', 'sets', 'workouts'];
export function Progress(_: { p: Params }) {
  const { s, go } = useForm(), { stars, rest } = doneMovements(s), ids = [...stars, ...rest];
  if (!s.sessions.length) return <Empty />;
  return <Scroll testID="progress"><Total />{ids.length ? <Stronger ids={ids} stars={stars} /> : null}<Weight /><Band id="past" testID="past-band"><Pad><Head right={<Word testID="open-history" label="See all" spoken="See every past workout" onPress={() => go('history')} />}>Past workouts</Head><View>{s.sessions.slice(0, 5).map((x) => <PastLine key={x.id} x={x} />)}</View></Pad></Band>
    <Band id="more" tone="pale"><Pad tight><View><Line testID="open-goals" icon="target" title="Your goals" onPress={() => go('goals')} /><Line testID="open-alignment" icon="person-standing" title="Form review" sub="See how a movement lines up" onPress={() => go('alignment')} /></View></Pad></Band></Scroll>;
}
function Empty() {
  const { home } = useForm(), { short } = useLook(), styles = useStyles();
  return <Scroll testID="progress"><Band id="empty" tone="sun" first><Top name="Progress" /><View style={styles.empty}><Title>Your first set starts this page</Title><Txt tone="soft">What you lift, how often you train, and each movement going up, step by step.</Txt><Act testID="to-today" label="Go to Today" onPress={() => home('today')} /></View><Blank high={short ? 150 : 260} /></Band><Weight /></Scroll>;
}

/* ---------------- the total ---------------- */

function Total() {
  const { s, go } = useForm(), [kept] = useLearn(), styles = useStyles(), { width: w, short } = useLook(), [span, setSpan] = useState<Span>('month'), [what, setWhat] = useState<MeasureId>('weight'), [picked, setPicked] = useState<string | null>(null), { units } = s.profile;
  const only = kept.only && timesDone(s, kept.only).length ? kept.only : undefined, loaded = !only || storyOf(s, only).kind === 'load', all = useMemo(() => [...measures(only, loaded)].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)), [only, loaded]), m = all.find((x) => x.id === what) ?? all[0], win = useMemo(() => look(s.sessions, span, m, units), [s.sessions, span, m, units]);
  const on = win.slots.find((x) => x.key === picked), days = on ? s.sessions.filter((x) => x.date >= on.from && x.date <= on.to && (!only || x.moves.some((y) => y.id === only))) : [], lb = (n: number) => Math.round(m.id === 'weight' && units === 'kg' ? n / 2.205 : n), total = lb(on ? on.value : win.total), unit = m.id === 'weight' ? `${units} lifted` : m.say(on ? on.value : win.total, units).replace(/^[\d,]+ /, '');
  const as = Math.min(short ? big.large : big.hero, (w - gutter * 2) / (comma(total).length * 0.5));
  return <><Band id="what" tone="sun" first><Top name="Progress" /><View style={styles.what}><Choose testID="measure" label="What to show" options={all.map((x) => ({ id: x.id, label: names[x.id] }))} value={m.id} onChange={(x) => { setPicked(null); setWhat(x); }} /></View></Band>
    <Band id="total" tone="green" first testID="chart"><View style={styles.number}><Count to={total} as={as} cap={1} tone="onAction" testID="chart-total" /><View style={styles.unit}><Txt role="sectionTitle" tone="onAction" style={styles.shrink}>{unit}</Txt><Txt role="bodyStrong" tone="onAction" style={styles.shrink}>{on ? on.long : win.when.split(', ')[0]}</Txt></View>
      <Txt tone="onAction" numberOfLines={2}>{on ? (days.length ? plural(days.length, 'workout') : 'Nothing logged then.') : win.against || 'Everything you have logged, added up.'}</Txt></View>
    <Columns points={win.slots.map((x) => ({ key: x.key, label: x.label, long: x.long, value: x.value, say: m.say(x.value, units), figure: comma(lb(x.value)) }))} picked={picked} onPick={setPicked} high={short ? 160 : 250} label={`${m.name}, ${win.when}`} />
    <View style={styles.span}><Choose testID="span" tone="green" label="How far back" options={spans} value={span} onChange={(x) => { setPicked(null); setSpan(x); }} /></View></Band>
    <Band id="in" first><View style={styles.under}>{on && days.length && span !== 'all' ? <View testID="in-it">{days.slice(0, 4).map((x) => <PastLine key={x.id} x={x} />)}{days.length > 4 ? <Word label={`See all ${days.length}`} onPress={() => go('history', { from: on.from, to: on.to })} /> : null}</View> : null}
      <Word testID="chart-filter" icon="chevron-down" label={only ? `Only ${nameOf(only).toLowerCase()}` : 'All movements'} spoken={`${only ? nameOf(only) : 'All movements'}. Choose what the chart shows`} onPress={() => { setPicked(null); go('choose-movement', { for: 'chart' }); }} /></View></Band></>;
}
/** One workout as a line in a log. */
export function PastLine({ x }: { x: Session }) {
  const { s, go } = useForm(), { units } = s.profile, lbs = weightOf(x.moves, units), far = daysBetween(x.date, TODAY);
  return <Line testID={`past-${x.id}`} title={x.name} sub={[far === 0 ? 'Today' : `${shortDay(x.date)}, ${shortDate(x.date)}`, `${x.minutes} min`, plural(countSets(x.moves), 'set')].join(', ')} right={lbs ? `${comma(lbs)} ${units}` : undefined} onPress={() => go('session', { id: x.id })} />;
}

/* ---------------- each movement ---------------- */

function Stronger({ ids, stars }: { ids: readonly string[]; stars: readonly string[] }) {
  const { s, go } = useForm(), styles = useStyles(), [id, setId] = useState(ids[0]), others = ids.filter((x) => x !== id).slice(0, 4);
  useEffect(() => { if (!ids.includes(id)) setId(ids[0]); }, [id, ids]);
  return <><Band id="steps" tone="leaf" testID="steps-band"><View style={styles.stronger}><View style={styles.pad}><Head>Getting stronger</Head></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.names}>{ids.map((x) => { const on = x === id; return <Tap key={x} role="radio" testID={`show-${x}`} chosen={on} label={`${nameOf(x)}${stars.includes(x) ? ', favorite' : ''}`} onPress={() => setId(x)} style={styles.name}><View style={styles.nameIn}>{stars.includes(x) ? <Icon name="star" tone={on ? 'action' : 'soft'} box={14} /> : null}<Txt role={on ? 'bodyStrong' : 'body'} tone={on ? 'ink' : 'soft'}>{nameOf(x)}</Txt></View><View style={[styles.line, on && styles.lineOn]} /></Tap>; })}</ScrollView>
    <Steps id={id} /></View></Band>
    {others.length ? <Band id="others" testID="others-band"><Pad><View>{others.map((x, i) => <Line key={x} testID={`trend-${x}`} title={nameOf(x)} sub={sayStory(s, x)} right={<View style={styles.end}><MiniSteps id={x} i={i} /><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></View>} onPress={() => go('trend', { id: x })} />)}</View>{ids.length > 5 ? <Word testID="all-movements" label={`All ${ids.length} movements`} onPress={() => go('movements-done')} /> : null}</Pad></Band> : null}</>;
}

/* ---------------- body weight ---------------- */

function Weight() {
  const { s, go } = useForm(), { units } = s.profile, list = weightsOf(s), last = list[0];
  if (!keepsWeight(s)) return <Band id="weight" tone="pale"><Pad tight><Line testID="open-weight" icon="weight" title="Body weight" sub="Off" onPress={() => go('body-weight')} /></Pad></Band>;
  return <Band id="weight" tone="sun" testID="weight-band"><Pad><Head right={<Word testID="weigh" icon="plus" label="Add" spoken="Add your weight" onPress={() => go('weigh')} />}>Body weight</Head>{last ? <WeightLine values={list.slice(0, 11).map((x) => inUnits(x.lb, units)).reverse()} from={list[Math.min(list.length, 11) - 1].date} to={last.date} unit={units} /> : <Txt tone="soft">Add it when you like. It stays with you.</Txt>}{last ? <Word testID="open-weight" label="See every one" onPress={() => go('body-weight')} /> : null}</Pad></Band>;
}
/** The line draws from the first to the newest, and the newest carries the number. */
function WeightLine({ values, from, to, unit }: { values: readonly number[]; from: string; to: string; unit: string }) {
  const styles = useStyles(), { width, short } = useLook(), at = useGrow(), [share, setShare] = useState(() => (at as unknown as { __getValue: () => number }).__getValue()), w = width - gutter * 2, h = short ? 90 : 120, low = Math.min(...values), high = Math.max(...values), now = values.at(-1)!, by = Math.round((now - values[0]) * 10) / 10;
  useEffect(() => { const ear = at.addListener(({ value }) => setShare(value)); return () => at.removeListener(ear); }, [at]);
  const points = values.map((v, i) => [values.length > 1 ? 6 + (i / (values.length - 1)) * (w - 12) : w - 6, 10 + (1 - (v - low) / Math.max(1, high - low)) * (h - 20)] as const), long = points.slice(1).reduce((n, [x, y], i) => n + Math.hypot(x - points[i][0], y - points[i][1]), 0), end = points.at(-1)!;
  return <View><View style={styles.base}><Count to={Math.round(now * 10)} say={(n) => (n / 10).toFixed(1).replace(/\.0$/, '')} as={big.large} /><Txt role="sectionTitle">{unit}</Txt></View>{values.length > 1 ? <><Txt tone="soft">{by === 0 ? `The same as ${shortDate(from)}` : `${Math.abs(by)} ${unit} ${by > 0 ? 'more' : 'less'} than ${shortDate(from)}`}</Txt>
    <Svg width={w} height={h} accessibilityLabel={`From ${values[0]} to ${now} ${unit}`}><Path d={`M${points.map(([x, y]) => `${x} ${y}`).join('L')}`} stroke={chart.bar} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" fill="none" strokeDasharray={`${long} ${long}`} strokeDashoffset={long * (1 - share)} />{share > 0.96 ? <Circle cx={end[0] - 1} cy={end[1]} r={6} fill={chart.now} stroke={wash.sun} strokeWidth={2} /> : null}</Svg><View style={styles.ends}><Txt role="caption" tone="soft">{shortDate(from)}</Txt><Txt role="caption" tone="soft">{shortDate(to)}</Txt></View></> : null}</View>;
}
/** Favorites first. Shows one movement on the chart, or all of them. */
export function ChooseMovement() {
  const { s, back } = useForm(), [kept, keep] = useLearn(), { stars, rest } = doneMovements(s), pick = (id?: string) => { keep({ only: id }); back(); };
  return <SheetBody testID="choose-movement"><View><Line testID="only-all" title="All movements" chosen={!kept.only} onPress={() => pick()} />{[...stars, ...rest].map((id) => <Line key={id} testID={`only-${id}`} left={<Pic id={id} box={48} plain playing={false} />} title={nameOf(id)} sub={sayStory(s, id)} chosen={kept.only === id} right={stars.includes(id) ? <Icon name="star" tone="action" box={size.iconSmall} /> : undefined} onPress={() => pick(id)} />)}</View></SheetBody>;
}
const useStyles = makeStyles(({ c }) => ({
  pad: { paddingHorizontal: gutter }, shrink: { flexShrink: 1 }, unit: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.s8 }, what: { paddingHorizontal: gutter, paddingBottom: space.s4 }, number: { paddingHorizontal: gutter, paddingTop: space.s20 }, span: { paddingHorizontal: gutter, paddingVertical: space.s8 }, under: { paddingHorizontal: gutter, paddingVertical: space.s8, gap: space.s4 }, base: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 }, ends: { flexDirection: 'row', justifyContent: 'space-between' }, end: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  stronger: { paddingTop: space.s24, gap: space.s8 }, names: { paddingHorizontal: gutter, gap: space.s20 }, name: { minHeight: size.target, justifyContent: 'center', gap: space.s2 }, nameIn: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, line: { ...sizes.under, ...sizes.clear }, lineOn: { backgroundColor: c.action }, empty: { paddingHorizontal: gutter, paddingTop: space.s16, gap: space.s8, paddingBottom: space.s24 },
}));
