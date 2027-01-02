// How much: each part fills a bar toward the sets this week's workouts ask for. Full color is done, the thin line is still planned,
// and white is what was missed. The same bar stands on Today, on the part's own page, on Progress and on a past workout.
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { muscles } from '../movements/data/muscles';
import { longDay, shortDate, TODAY } from '../whole/core/dates';
import { nameOf, plural } from '../whole/core/facts';
import { useForm } from '../whole/core/store';
import type { Params, Session } from '../whole/core/types';
import { Button, Icon, Note, Tap, Txt } from '../whole/kit';
import { makeStyles, size, space, useLook } from '../whole/look';
import { Leads, Part as Block } from '../daylight/open/Leads';
import { Round, useStage } from '../daylight/open/parts';
import { k as stage, SAFE } from '../daylight/open/tokens';
import { answerFor, lately, be, count, linesOf, moveFor, musclesIn, nameOfPart, parts, partsOf, say, sayDone, sayPart, shortBy, trained, weeksOf, type Part } from './parts';
import { Answer, Quick, Views } from './pieces';
import { k, part, sizes, spot, type PartId } from './tokens';

const share = (n: number, of: number) => Math.max(0, Math.min(1, n / Math.max(1, of)));
/** One bar: done, then planned, then whatever is missing. */
export function Bar({ id, done, planned = 0, of, tall, bare }: { /** Nothing was asked for, so no white track: white always means missed. */ bare?: boolean; id: PartId | 'spot'; done: number; planned?: number; of: number; tall?: boolean }) {
  const styles = useStyles(), { calm } = useLook(), [at] = useState(() => new Animated.Value(calm ? 1 : 0)), a = share(done, of), b = Math.min(1 - a, share(planned, of)), color = id === 'spot' ? spot : part[id];
  useEffect(() => { if (calm) { at.setValue(1); return undefined; } const run = Animated.timing(at, { toValue: 1, duration: k.grow, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm]);
  const wide = (x: number) => at.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${x * 100}%`] });
  return <View aria-hidden style={[styles.rail, tall && sizes.barTall, { borderColor: color.full }, bare && styles.bare]}><Animated.View style={[styles.fill, { backgroundColor: color.full, width: wide(a) }, bare && styles.round]} /><Animated.View style={[styles.coming, tall && sizes.comingTall, { backgroundColor: color.soft, borderColor: color.full, width: wide(b) }]} /></View>;
}
/** A part in a line: its name, its bar, its number. */
function Line({ bare, id, done, planned, of, right, said, onPress, chosen, testID }: { bare?: boolean; id: PartId; done: number; planned?: number; of: number; right: string; said: string; onPress?: () => void; chosen?: boolean; testID?: string }) {
  const styles = useStyles(), { roomy } = useLook(), name = <Txt role="bodyStrong" style={roomy ? undefined : styles.name}>{nameOfPart[id]}</Txt>, number = <Txt role="meta" digits style={roomy ? undefined : styles.count}>{right}</Txt>, bar = <View style={roomy ? undefined : styles.grow}><Bar id={id} done={done} planned={planned} of={of} bare={bare} /></View>;
  const inner = roomy ? <><View style={styles.ends}>{name}{number}</View>{bar}</> : <>{name}{bar}{number}</>, look = [styles.line, roomy && styles.lineTall, chosen && styles.lineOn];
  return onPress ? <Tap testID={testID} label={said} chosen={chosen} onPress={onPress} style={look}>{inner}</Tap> : <View testID={testID} accessible accessibilityLabel={said} style={look}>{inner}</View>;
}

/** On Today, under the workout. */
export function WeekBars() {
  const { s, go } = useForm(), styles = useStyles(), list = useMemo(() => partsOf(s), [s]), top = Math.max(1, ...list.map((p) => p.done));
  return <Block testID="body-week" title="Sets this week" end={list.length ? <Button small kind="plain" label="Open" spoken="Open your week by body part" testID="open-body" onPress={() => go('week-body')} /> : undefined}>
    <Views draw={(x) => <Bar id="spot" done={x.done} planned={x.planned} of={x.aim || x.done} />}><Answer {...answerFor(list)} />
    {list.length ? <View style={styles.lines}>{list.map((p) => <Line key={p.id} testID={`part-${p.id}`} id={p.id} done={p.done} planned={p.planned} of={p.aim || top} bare={!p.aim && p.done > 0} right={sayDone(p)} said={sayPart(p)} onPress={() => go('week-body', { part: p.id })} />)}</View> : null}</Views>
  </Block>;
}

const nextLine = (date: string) => (date === TODAY ? 'Today' : longDay(date));
/** One part: the person doing what is next for it, its bar, the muscles inside, and two sets to do right now. */
export function PartPage({ p: asked }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), h = useStage(stage.progress), list = useMemo(() => partsOf(s), [s]), [id, setId] = useState<PartId>(parts.find((x) => x === asked.part) ?? (list.find((x) => !x.done) ?? list[0])?.id ?? 'legs');
  const it: Part = list.find((x) => x.id === id) ?? { id, done: 0, planned: 0, aim: 0, on: [] }, move = moveFor(s, id), did = linesOf(s, id, 'done'), next = linesOf(s, id, 'plan'), inside = musclesIn(s, id), missing = shortBy(it);
  return <Leads testID="week-body" mat={{ id: move, h, top: SAFE.top - space.s16, warm: true, onTap: () => go('movement', { id: move }) }}>
    <View style={styles.first}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Part of the body" style={styles.tabs}>{(list.length ? list : [it]).map((x) => { const on = x.id === id; return <Tap key={x.id} role="radio" testID={`tab-${x.id}`} chosen={on} label={sayPart(x)} onPress={() => setId(x.id)} style={[styles.tab, roomy && styles.tabWide]}><Txt role={on ? 'bodyStrong' : 'body'} tone={on ? 'ink' : 'soft'} maxFontSizeMultiplier={1.6}>{nameOfPart[x.id]}</Txt><View style={[styles.tabBar, { backgroundColor: on ? part[x.id].full : part[x.id].soft }]} /></Tap>; })}</View>
      <View style={styles.big}><Txt role="pageTitle" digits accessibilityRole="header">{it.aim && it.done <= it.aim ? `${it.done} of ${it.aim} sets` : plural(it.done, 'set')}</Txt><Bar key={id} id={id} tall done={it.done} planned={it.planned} of={it.aim || it.done} />
        <Txt tone="soft">{missing ? `${plural(missing, 'set')} from this week’s plan ${missing === 1 ? 'was' : 'were'} missed.` : it.planned ? `${plural(it.planned, 'set')} still planned, starting ${it.next === TODAY || !it.next ? 'today' : `on ${longDay(it.next)}`}.` : it.done ? 'That’s all your plan asks for this week.' : 'Nothing is planned for this week.'}</Txt></View>
    </View>
    {s.profile.onHold ? <Note kind="care" icon="shield-check" title="Check with a doctor first">Your week will wait for you.</Note> : missing || !it.planned ? <Block title="Two sets, right now"><Quick id={id} /></Block> : null}
    {next.length ? <Block testID="coming" title="Still to come">{next.map((m, i) => <Move key={i} id={m.id} right={plural(m.sets, 'set')} sub={nextLine(m.date)} />)}</Block> : null}
    {inside.length > 1 ? <Block testID="inside" title={`Inside ${nameOfPart[id].toLowerCase()}`}><View style={styles.lines}>{inside.map((m) => <View key={m.id} accessible accessibilityLabel={`${muscles[m.id].short}, ${sayDone(m)}`} style={styles.muscle}><Txt style={styles.grow}>{muscles[m.id].short}</Txt><Txt role="bodyStrong" digits>{sayDone(m)}</Txt></View>)}</View><Txt role="meta" tone="soft">One set can count for two muscles.</Txt></Block> : null}
    {did.length ? <Block testID="counted" title="Done this week">{did.map((m, i) => <Move key={i} id={m.id} right={plural(m.sets, 'set')} sub={nextLine(m.date)} />)}</Block> : null}
  </Leads>;
}
function Move({ id, sub, right }: { id: string; sub: string; right: string }) {
  const { go } = useForm(), styles = useStyles();
  return <Tap label={`${nameOf(id)}, ${right}, ${sub}`} onPress={() => go('movement', { id })} style={styles.move}><Round id={id} small /><View style={styles.grow}><Txt role="bodyStrong">{nameOf(id)}</Txt><Txt role="meta" tone="soft">{sub}</Txt></View><Txt role="meta" digits>{right}</Txt><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>;
}

/** On Progress: what each part usually gets in a week next to what the plan asks for, and one part's weeks. */
export function ProgressBars() {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), weeks = useMemo(() => weeksOf(s), [s]), list = useMemo(() => partsOf(s), [s]), rows = trained(s).map((id) => ({ id, n: lately(weeks, id), aim: list.find((p) => p.id === id)?.aim ?? 0 })), low = rows.filter((r) => r.aim && r.n < r.aim * k.average * 0.9).map((r) => r.id), [id, setId] = useState<PartId>(low[0] ?? rows[0]?.id ?? 'legs');
  const aim = rows.find((r) => r.id === id)?.aim ?? 0, most = Math.max(1, aim, ...weeks.map((w) => w.done[id])), high = (n: number) => (n / most) * (k.chart - space.s24), top = Math.max(1, ...rows.map((r) => r.n)); if (!rows.length) return null;
  return <Block testID="parts-progress" title="Sets by body part">
    <Answer main={low.length ? `${be(low, 'got', 'got')} fewer sets than your plan asks for.` : 'Every part got what your plan asks for.'} more="The past 4 full weeks, next to 4 weeks of your plan." />
    <View accessibilityRole="radiogroup" style={styles.lines}>{rows.map((r) => <Line key={r.id} testID={`usual-${r.id}`} id={r.id} done={r.n} of={r.aim * k.average || top} bare={!r.aim} chosen={r.id === id} right={r.aim && r.n <= r.aim * k.average ? `${r.n} of ${r.aim * k.average}` : plural(r.n, 'set')} said={`${nameOfPart[r.id]}, ${plural(r.n, 'set')} in 4 weeks${r.aim ? `, and your plan asks for ${r.aim * k.average}` : ''}. Show its weeks`} onPress={() => setId(r.id)} />)}</View>
    <View testID="part-weeks" accessible accessibilityLabel={`${nameOfPart[id]}, week by week: ${weeks.map((w) => `${shortDate(w.from)}, ${w.done[id]}`).join('. ')}`} style={styles.chart}>
      <View style={styles.columns}>{aim ? <View style={[styles.goal, { bottom: high(aim) }]} /> : null}{weeks.map((w) => <View key={w.from} style={styles.column}><Txt role="caption" digits maxFontSizeMultiplier={1.15}>{w.done[id]}</Txt><View style={[styles.stick, { height: high(w.done[id]), backgroundColor: part[id].full }, w.now && { backgroundColor: part[id].soft }]} /></View>)}</View>
      <View style={styles.under}>{weeks.map((w, i) => <View key={w.from} style={styles.word}>{roomy ? (i % 4 ? null : <Txt role="caption" tone="soft" maxFontSizeMultiplier={1.3}>{shortDate(w.from)}</Txt>) : <Txt role="caption" tone="soft" maxFontSizeMultiplier={1.1} style={styles.center}>{shortDate(w.from).replace(' ', '\n')}</Txt>}</View>)}</View>
      {aim ? <Txt role="meta" tone="soft">{`The line is your plan now: ${plural(aim, 'set')} a week for ${nameOfPart[id].toLowerCase()}. The pale one is this week so far.`}</Txt> : null}
    </View>
  </Block>;
}

/** On a past workout: how much of each part's sets it gave. */
export function GaveBars({ x }: { x: Session }) {
  const styles = useStyles(), n = count(x.moves), list = parts.filter((p) => n[p]), none = parts.filter((p) => !n[p]), top = Math.max(1, ...list.map((p) => n[p]));
  return <View testID="gave" style={styles.gave}><View style={styles.lines}>{list.map((p) => <Line key={p} id={p} bare done={n[p]} of={top} right={plural(n[p], 'set')} said={`${nameOfPart[p]}, ${plural(n[p], 'set')}`} />)}</View>{none.length ? <Txt tone="soft">{`Nothing for ${say(none, true).replace(' and ', ' or ')} this time.`}</Txt> : null}</View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const }, first: { gap: space.s16 }, gave: { gap: space.s8 },
  rail: { ...sizes.bar, ...sizes.edge, backgroundColor: c.panel, flexDirection: 'row', overflow: 'hidden' }, bare: sizes.bare, round: { borderRadius: sizes.bar.borderRadius }, fill: { height: '100%' }, coming: { ...sizes.coming, alignSelf: 'center' },
  lines: { gap: roomy ? space.s8 : 0, marginHorizontal: -space.s8 }, line: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.buttonSmall, paddingHorizontal: space.s8, ...sizes.pick }, lineTall: { flexDirection: 'column', alignItems: 'stretch', gap: space.s4, paddingVertical: space.s8 }, lineOn: { backgroundColor: c.quiet }, name: sizes.name, count: { ...sizes.count, textAlign: 'right' as const }, ends: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.s12 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, tab: { flexGrow: 1, minHeight: size.buttonSmall, justifyContent: 'flex-end', alignItems: 'center', gap: space.s4 }, tabWide: { paddingHorizontal: space.s8 }, tabBar: { ...sizes.tab, alignSelf: 'stretch' }, big: { gap: space.s8 },
  move: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button }, muscle: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s8, minHeight: size.iconSmall * 2 },
  chart: { gap: space.s8, paddingTop: space.s8 }, columns: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s8, height: k.chart }, column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: space.s2, height: '100%' }, stick: { alignSelf: 'stretch', ...sizes.column, ...sizes.least }, goal: { position: 'absolute', left: 0, right: 0, ...sizes.goal, backgroundColor: c.ink, zIndex: 1 }, under: { flexDirection: 'row', gap: space.s8 }, word: { flex: 1, alignItems: 'center' },
}));
