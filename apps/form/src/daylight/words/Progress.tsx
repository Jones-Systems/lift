// Progress is a question with three words. One number and one chart answer it, and the facts behind it are listed as a log.
import { useEffect, useMemo, useState } from 'react';
import { Animated, View } from 'react-native';
import { longDay, sayDay, shortDate } from '../../whole/core/dates';
import { countSets, nameOf, plural, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Empty, Icon, IconButton, SetLines, Tap, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { chart, wash } from '../shared/tokens';
import { DoneLog } from './Around';
import { Cap, Lines, Page, Part } from './page';
import { answerTo, asked, dayMark, questionOf, questions, sayMoveWord, saySpan, sayWhat, type Answer } from './question';
import { Sentence, type Bit } from './say';
import { huge, k } from './tokens';

export function Progress() {
  const { s, go, set } = useForm(), styles = useStyles(), { narrow, short } = useLook(), q = questionOf(s), a = useMemo(() => answerTo(s, q), [s, q.what, q.move, q.span]), [all, setAll] = useState(false), word = (part: string, text: string): Bit => ({ id: part, text, onPress: () => go('word', { kind: 'ask', part }) });
  if (!s.sessions.length) return <Page testID="progress" title="How I’m doing"><Empty title="Your first workout starts this page" action="Go to Today" onAction={() => go('today')}>Every set you log shows up here.</Empty></Page>;
  const shown = all ? a.log : a.log.slice(0, 4), ready = questions(s).filter((x) => x.q.what !== q.what || x.q.span !== q.span || x.q.move !== q.move).slice(0, 3);
  return <Page testID="progress" title="How I’m doing">
    <Sentence testID="question" bits={['Show', word('what', sayWhat[q.what]), 'in', word('move', sayMoveWord(q)), 'over', word('span', saySpan[q.span]), '.']} />
    <View><View style={styles.answer} accessibilityLiveRegion="polite"><Arrive key={`${q.what}-${q.move}-${q.span}`} fast><Txt role="stat" digits testID="answer" style={narrow || short ? huge.numberSmall : huge.number}>{a.value ? a.value.toLocaleString('en-US') : 'None'}</Txt></Arrive>{a.value ? <Cap max={1.2}><Txt role="sectionTitle" style={styles.unit}>{a.value === 1 ? a.unit.replace(/s$/, '') : a.unit}</Txt></Cap> : null}</View><Txt tone="soft">{a.note}</Txt></View>
    <Chart a={a} />
    <Part><View>{ready.map((x) => <Tap key={x.text} testID={`question-${x.q.what}`} label={x.text} onPress={() => set((f) => asked(f, x.q))} style={styles.ready} down={styles.down}><Txt role="bodyStrong" tone="action" style={styles.grow}>{x.text}</Txt><Icon name="arrow-up" tone="action" box={size.iconSmall} /></Tap>)}</View></Part>
    <Part><Sentence role="sectionTitle" bits={[q.move === 'all' ? 'The workouts behind it' : `Every ${nameOf(q.move).toLowerCase()} behind it`]} />
      <Lines>{shown.map((x) => { const d = dayMark(x.date), m = q.move === 'all' ? undefined : x.moves.find((y) => y.id === q.move), sum = totalLifted(x.moves); return <Tap key={x.id} testID={`past-${x.id}`} label={`${sayDay(x.date)}. ${x.name}, ${plural(countSets(x.moves), 'set')}, ${x.minutes} minutes`} onPress={() => go('session', { id: x.id })} style={styles.log} down={styles.down}><View style={styles.day}><Txt role="bodyStrong">{d.day}</Txt><Txt role="caption" tone="soft">{d.date}</Txt></View><View style={styles.grow}>{m ? <SetLines tight id={m.id} sets={m.sets} /> : <><Txt role="bodyStrong">{x.name}</Txt><Txt role="meta" tone="soft" digits>{[plural(countSets(x.moves), 'set'), `${x.minutes} minutes`, sum ? a.unit === 'kg' ? `${Math.round(sum / 2.205).toLocaleString('en-US')} kg` : `${sum.toLocaleString('en-US')} lb` : ''].filter(Boolean).join(', ')}</Txt></>}</View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>; })}</Lines>
      {a.log.length > 4 ? <Button small kind="quiet" testID="all-past" label={all ? 'Show fewer' : `Show all ${a.log.length}`} style={styles.left} onPress={() => setAll(!all)} /> : null}</Part>
  </Page>;
}
/** One series, so no legend: the newest bar is darker, and a tap says any bar's number. Bars grow or shrink into the next answer. */
function Chart({ a }: { a: Answer }) {
  const styles = useStyles(), { short } = useLook(), [at, setAt] = useState<string | null>(null), on = a.bars.find((b) => b.key === at) ?? a.bars.filter((b) => b.value).at(-1) ?? a.bars.at(-1)!, top = Math.max(1, ...a.bars.map((b) => b.value)), tall = short ? k.chartShort : k.chart, every = Math.ceil(a.bars.length / 4);
  return <View style={styles.chart}><View style={styles.said}><Txt role="bodyStrong" digits testID="bar-value">{a.say(on.value)}</Txt><Txt tone="soft">{on.long}</Txt></View>
    <View style={[styles.bars, { height: tall }]}>{a.bars.map((b, i) => <Tap key={i} testID={`bar-${i}`} label={`${b.long}, ${a.say(b.value)}`} chosen={b.key === on.key} onPress={() => setAt(b.key)} style={styles.slot}><Bar to={b.value ? Math.max(k.step.height, (b.value / top) * (tall - space.s4)) : k.barLeast} on={b.key === on.key} empty={!b.value} wait={i * 22} /></Tap>)}</View>
    <Cap max={1.15}><View style={styles.labels}>{a.bars.map((b, i) => <View key={b.key} style={styles.slot}>{a.bars.length <= 7 || (a.bars.length - 1 - i) % every === 0 ? <Txt role="caption" tone="soft" numberOfLines={1} style={styles.label}>{b.label}</Txt> : null}</View>)}</View></Cap></View>;
}
function Bar({ to, on, empty, wait }: { to: number; on: boolean; empty: boolean; wait: number }) {
  const styles = useStyles(), { calm } = useLook(), [tall] = useState(() => new Animated.Value(calm ? to : k.barLeast));
  useEffect(() => { const run = Animated.timing(tall, { toValue: to, duration: calm ? 1 : motion.move + 120, delay: calm ? 0 : wait, useNativeDriver: false }); run.start(); return () => run.stop(); }, [tall, to, calm, wait]);
  return <Animated.View style={[styles.bar, empty && styles.none, on && !empty && styles.on, { height: tall }]} />;
}
export function SessionPage({ p }: { p: Params }) {
  const { s, go } = useForm(), x = s.sessions.find((y) => y.id === p.id); if (!x) return <Page testID="session"><Empty title="This workout isn’t here any more" /></Page>;
  const sum = totalLifted(x.moves), kg = s.profile.units === 'kg';
  return <Page testID="session" title={`${longDay(x.date)}, ${shortDate(x.date)}`} trailing={<IconButton bare icon="share" label="Share this workout" testID="session-share" onPress={() => go('share', { id: x.id })} />}>
    <Sentence bits={[`${x.name}: ${plural(countSets(x.moves), 'set')} in ${plural(x.minutes, 'minute')}${sum ? `, ${(kg ? Math.round(sum / 2.205) : sum).toLocaleString('en-US')} ${kg ? 'kilograms' : 'pounds'} in all` : ''}.`]} /><DoneLog session={x} /></Page>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, left: { alignSelf: 'flex-start' }, down: { backgroundColor: wash.leafPale }, answer: { flexDirection: 'row', alignItems: 'flex-end', flexWrap: 'wrap', columnGap: space.s8 }, unit: { paddingBottom: space.s8 },
  chart: { gap: space.s8 }, said: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s8 }, bars: { flexDirection: 'row', alignItems: 'flex-end', gap: k.barGap, borderBottomWidth: k.hair, borderBottomColor: c.line }, slot: { flex: 1, minWidth: 0, height: '100%', justifyContent: 'flex-end' }, bar: { borderTopLeftRadius: k.cap, borderTopRightRadius: k.cap, backgroundColor: chart.bar }, on: { backgroundColor: chart.now }, none: { backgroundColor: c.line, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  labels: { flexDirection: 'row', gap: k.barGap, minHeight: space.s20 }, label: { textAlign: 'center' as const, overflow: 'visible' as const, marginHorizontal: -space.s20 },
  ready: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target }, log: { flexDirection: 'row', alignItems: 'center', minHeight: k.row, paddingVertical: space.s8, borderBottomWidth: k.hair, borderBottomColor: wash.leaf }, day: { width: k.dayWord + space.s4 },
}));
