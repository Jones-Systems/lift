// Is it working? What someone lifted over time, their goals, each movement, and the way to everything else they have logged.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { addDays, shortDate, TODAY } from '../../core/dates';
import { nameOf, plural, timesDone } from '../../core/facts';
import { useForm } from '../../core/store';
import { Button, Empty, Icon, Page, Row, Rows, Section, Segments, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { Bars, Line, Spark } from './charts';
import { useKept as useFilms } from '../form/keep';
import { useLearn } from './data';
import { GoalsPart } from './Goals';
import { keepsWeight, sayBody, weightsOf } from '../../core/weights';
import { doneMovements, inUnits, look, measures, sayStory, storyOf, type MeasureId, type Span } from './numbers';

const spans = [{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'year', label: 'Year' }, { id: 'all', label: 'All' }] as const;

export function Progress() {
  const { s, go } = useForm(), { stars, rest } = doneMovements(s), ids = [...stars, ...rest];
  if (!s.sessions.length) return <Page testID="progress" title="Progress"><Empty title="Your first workout starts this page" action="Go to Today" onAction={() => go('today')}>Every set you log shows up here, by movement and by day.</Empty><GoalsPart /><Rows><WeightRow /></Rows></Page>;
  return <Page testID="progress" title="Progress">
    <Chart />
    <GoalsPart />
    <Section title="Your movements" action={ids.length > 4 ? `All ${ids.length}` : undefined} onAction={() => go('movements-done')}><Rows>{ids.slice(0, 4).map((id) => <MovementRow key={id} id={id} star={stars.includes(id)} />)}</Rows></Section>
    <Rows><Row icon="calendar-check" testID="open-history" title="Past workouts" sub={`${plural(s.sessions.length, 'workout')}, every set you logged`} onPress={() => go('history')} />
      <FormRow />
      <WeightRow /><Row icon="ruler" testID="open-measurements" title="Measurements" sub="Waist, hips, chest, thigh and arm" onPress={() => go('measurements')} /></Rows>
  </Page>;
}
/** The home of form review: films waiting for a look, and what was said before. */
function FormRow() {
  const { go } = useForm(), [k] = useFilms(), waiting = k.films.filter((x) => x.is === 'new').length, seen = k.films.filter((x) => x.is === 'ready').length;
  return <Row icon="camera" testID="open-form" title="Form review" sub={waiting ? `${plural(waiting, 'film')} waiting for a look` : seen ? `${plural(seen, 'review')}` : 'Film a set and see your own form'} onPress={() => go('form-reviews')} />;
}
function WeightRow() {
  const { s, go } = useForm(), { narrow, roomy } = useLook(), list = weightsOf(s), last = keepsWeight(s) ? list[0] : undefined;
  return <Row icon="weight" testID="open-weight" title="Body weight" sub={!keepsWeight(s) ? 'Off' : last ? `${sayBody(last.lb, s.profile.units)}, ${shortDate(last.date)}` : 'Add it when you like'} right={narrow || roomy || !last ? undefined : <Spark values={list.slice(0, 10).map((x) => x.lb).reverse()} />} onPress={() => go('body-weight')} />;
}
/** "168 lb", or "169.5 lb" when it was written that way. */
export function MovementRow({ id, star }: { id: string; star?: boolean }) {
  const { s, go } = useForm(), { narrow, roomy } = useLook(), styles = useStyles(), sub = sayStory(s, id), tops = storyOf(s, id).times.map((x) => x.top), rose = tops.length > 1 && tops.at(-1)! > tops[0];
  return <Row testID={`trend-${id}`} left={<Pic id={id} />} title={nameOf(id)} sub={sub} spoken={`${nameOf(id)}${star ? ', favorite' : ''}, ${sub}`} onPress={() => go('trend', { id })}
    right={<View style={styles.end}>{star ? <Icon name="star" tone="action" box={size.iconSmall} /> : null}{narrow || roomy || !rose ? null : <Spark values={tops.slice(-10)} />}</View>} />;
}

/** One chart that answers for everything, or for one movement. The three numbers under it choose what it shows. */
function Chart() {
  const { s, go } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), [kept] = useLearn(), [span, setSpan] = useState<Span>('month'), [what, setWhat] = useState<MeasureId>('weight'), [picked, setPicked] = useState<string | null>(null), units = s.profile.units;
  const only = kept.only && timesDone(s, kept.only).length ? kept.only : undefined, loaded = !only || storyOf(s, only).kind === 'load', all = useMemo(() => measures(only, loaded), [only, loaded]), at = Math.max(0, all.findIndex((x) => x.id === what)), m = all[at];
  const wins = useMemo(() => all.map((x) => look(s.sessions, span, x, units)), [all, s.sessions, span, units]), win = wins[at], on = win.slots.find((x) => x.key === picked), days = on && s.sessions.filter((x) => x.date >= on.from && x.date <= on.to && (!only || x.moves.some((y) => y.id === only)));
  const points = win.slots.map((x) => ({ key: x.key, label: x.label, long: x.long, value: x.value, figure: m.figure(x.value, units) })), shared = { points, picked, onPick: setPicked, say: (n: number) => m.say(n, units), label: `${m.name}, ${win.when}` };
  const [number, unit] = m.say(on ? on.value : win.total, units).split(/ (?=\D+$)/), open = () => (days?.length === 1 ? go('session', { id: days[0].id }) : go('history', { from: span === 'all' ? win.slots[0].from : on!.from, to: on!.to, ...(only ? { move: only } : null) }));
  return <View testID="chart" style={styles.chart}>
    <View style={styles.head}><Txt role="bodyStrong" style={styles.grow}>{m.name}</Txt><Tap testID="chart-filter" label={`${only ? nameOf(only) : 'All movements'}. Choose what the chart shows`} onPress={() => { setPicked(null); go('choose-movement', { for: 'chart' }); }} style={styles.filter}><Txt role="meta" numberOfLines={1} style={styles.shrink}>{only ? nameOf(only) : 'All movements'}</Txt><Icon name="chevron-down" box={size.iconSmall} /></Tap></View>
    <View accessibilityLiveRegion="polite"><View style={styles.number}><Txt role={narrow && !roomy ? 'display' : 'stat'} digits testID="chart-total">{number}</Txt><Txt role="sectionTitle" style={styles.unit}>{unit}</Txt></View>
      <Txt tone="soft">{on ? on.long : win.when}</Txt></View>
    <View style={styles.more}>{on ? days?.length ? <Button small kind="plain" testID="chart-open" label={days.length === 1 && span !== 'all' ? `Open ${days[0].name}` : `See ${plural(days.length, 'workout')}`} onPress={open} style={styles.flush} /> : <Txt tone="soft">Nothing logged then.</Txt> : <Txt>{win.against || `Every set you have logged adds up here.`}</Txt>}</View>
    {span === 'all' ? <Line key={`${span}${m.id}${only}`} {...shared} from={0} /> : <Bars key={`${span}${m.id}${only}`} {...shared} />}
    <Segments label="How far back" testID="span" options={spans} value={span} onChange={(x) => { setPicked(null); setSpan(x); }} />
    <View accessibilityRole="radiogroup" accessibilityLabel="What to show" style={styles.facts}>{all.map((x, i) => <Tap key={x.id} role="radio" testID={`measure-${x.id}`} label={`${x.name}, ${x.say(wins[i].total, units)}`} chosen={i === at} onPress={() => { setPicked(null); setWhat(x.id); }} style={[styles.fact, i === at && styles.factOn]}><Txt role={roomy ? 'bodyStrong' : 'button'} digits tone={i === at ? 'action' : 'ink'} numberOfLines={1}>{x.figure(wins[i].total, units)}</Txt><Txt role="caption" tone={i === at ? 'action' : 'soft'} numberOfLines={1}>{x.id === 'weight' ? `${units} lifted` : x.short}</Txt></Tap>)}</View>
  </View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, chart: { gap: space.s12 }, head: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12 },
  filter: { minHeight: size.buttonSmall, flexShrink: 1, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: space.s4, backgroundColor: c.quiet, borderRadius: size.chip, paddingLeft: space.s16, paddingRight: space.s12 },
  number: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8, flexWrap: 'wrap' }, unit: { flexShrink: 1 }, more: { minHeight: size.buttonSmall, justifyContent: 'center', marginTop: -space.s12 }, flush: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  facts: { flexDirection: roomy ? 'column' : 'row', gap: space.s8 }, fact: { flex: roomy ? undefined : 1, minHeight: size.target + space.s12, alignItems: 'center', justifyContent: 'center', borderRadius: size.card, paddingVertical: space.s8, paddingHorizontal: space.s8 }, factOn: { backgroundColor: c.chosen }, end: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
}));
