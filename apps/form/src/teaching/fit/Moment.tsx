// The lesson inside a workout, in the room the app already has above the numbers: one thing to look for before the first set, one short
// line during it, one question in the rest, then the reason. Every part can be passed, and the set, the numbers and the button never move.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import type { Training } from '../../daylight/shared/useTraining';
import { sayAmount } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { HURT, HURT_SHORT } from '../base/parts';
import { isDone, isHurt, keptIn, useLessons } from '../core/keep';
import { lessonOf, type Lesson } from '../core/lessons';
import { lineOf, lookOf, type Line } from './looks';
import { before as lastSaid, lookIn, useFit, type Run } from './match';
import { closeUp, lookOn, Person, stepOn, type Shown } from './person';
import { k, sizes } from './tokens';

/** Leaves the lesson at once. */
export function Hurt({ onPress }: { onPress: () => void }) { const { roomy, short } = useLook(); return <Button small kind="plain" testID="hurt" label={roomy || short ? HURT_SHORT : HURT} spoken={HURT} onPress={onPress} />; }
export type Moment = { part: 'before' | 'during' | 'ask' | 'why' | 'hurt'; lesson: Lesson; run: Omit<Run, 'date'>; /** From 1 down to 0 while the thing to look for leads. */ left: number; /** The one short reason. */ line: Line; shown: Shown; words?: string; /** Seen before: how it went last time, while someone thinks of it first. */ recall: string | null; tell: () => void; /** The person waits while the stop line is read. */ stands: boolean; pass: () => void; again: () => void; skip: () => void; answer: (id: string) => void; hurt: () => void; read: () => void; whole: () => void };
/** What the lesson of this workout asks for right now, or nothing. */
export function useMoment(t: Training, quiet: boolean): Moment | null {
  const { s, go } = useForm(), fit = useFit(), { open, hurts } = useLessons(), live = t.live!, run = useMemo(() => lookIn(s), [s.areas, s.live]), [back, setBack] = useState(false), [ms, setMs] = useState(0); // eslint-disable-line react-hooks/exhaustive-deps
  const lesson = run ? lessonOf(run.lesson) : null, left = !!run && isHurt(keptIn(s), run.lesson), here = !!run && t.move?.key === run.key, before = !!run && !isHurt(keptIn(s), run.lesson) && here && !run.over && !t.resting && !quiet && (back || (live.set === 0 && !run.looked)), last = live.set === 0 ? live.moves[live.at - 1]?.key : t.move?.key, just = !!run && t.resting && last === run.key && live.done[run.key]?.length === 1 && !quiet;
  const part = !run || run.over || (left && !just) ? null : left ? 'hurt' : before ? 'before' : just ? (run.answer ? (run.read ? null : 'why') : 'ask') : here && !t.resting ? 'during' : null, going = before && !t.held && !t.paused;
  const pass = () => { setBack(false); setMs(0); fit.run({ looked: true }); };
  useEffect(() => { if (!going) return undefined; const timer = setInterval(() => setMs((n) => n + k.tick), k.tick); return () => clearInterval(timer); }, [going]);
  useEffect(() => { if (going && ms >= k.look) pass(); }, [going, ms]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!part || !run || !lesson) return null;
  const known = isDone(keptIn(s), lesson.id), said = lookOf(lesson).answers.find((a) => a.id === run.answer), line: Line = known ? 'remember' : said?.why ?? 'point', step = typeof line === 'number' ? line : undefined, asked = part === 'before' && ms < k.think ? lastSaid(s, lesson.id, run.move) : null, all = lookOn(lesson, run.move), look = asked ? { ...all, marks: undefined } : all;
  return { part, lesson, run, left: Math.max(0, 1 - ms / k.look), line, shown: part === 'why' && step !== undefined ? { ...stepOn(lesson, step, run.move), /* Whole, so nobody reaches into the clock. */ near: undefined } : look, words: look.pair ? sayAmount(t.draft) : undefined, recall: asked, tell: () => setMs(k.think), stands: part === 'before' && !!lesson.stopFirst && ms < k.think, pass, again: () => { setMs(k.think); setBack(true); }, skip: () => { setBack(false); fit.run({ over: true }); }, answer: fit.answer, hurt: () => { /* The workout waits too, so no set starts by itself. */ t.pause(); hurts(lesson.id); go('lesson-help', { lesson: lesson.id, hurt: '1' }); }, read: () => fit.run({ read: true }), whole: () => open(lesson.id, { move: run.move, from: 'set' }) };
}

/** Passing it, and the signs that need help. */
function Acts({ m }: { m: Moment }) {
  const { go } = useForm(), styles = useStyles(), { short } = useLook();
  return <View style={styles.acts}>{m.recall ? <Button small testID="tell" kind="quiet" label="Show me" onPress={m.tell} /> : <Button small testID="next" kind="quiet" label="Got it" onPress={m.pass} />}<Button small testID="skip" kind="plain" label="Skip this" onPress={m.skip} /><Tap testID="lesson-help" label="When to get help" onPress={() => go('lesson-help', { lesson: m.lesson.id })} style={styles.help}><Txt role="meta" tone="care">{short ? 'Get help' : 'When to get help'}</Txt></Tap></View>;
}
/** The thing to look for, or the question that lets someone think of it first. */
const leads = (m: Moment) => (m.recall ? { over: `Last time: ${m.recall[0].toLowerCase()}${m.recall.slice(1)}`, say: 'What will you focus on?' } : { over: 'Look for', say: m.lesson.cue! });
/** Before the first set. It leads for ten seconds, then becomes a line among the cues. */
export function LookFor({ m }: { m: Moment }) {
  const { calm } = useLook(), styles = useStyles(), { lesson } = m, { over, say } = leads(m), stop = <Txt role="meta" tone="care">{lesson.stop}</Txt>;
  return <View style={[styles.card, styles.cardIn]}>{lesson.stopFirst ? stop : null}<View accessibilityLiveRegion="polite"><Txt role="bodyStrong" tone="action">{over}</Txt><Arrive key={say} fast rise={6}><Txt role="sectionTitle" accessibilityRole="header">{say}</Txt></Arrive></View>
    {lesson.stopFirst ? null : stop}{calm ? null : <View style={styles.bar}><View style={[styles.barOn, { width: `${m.left * 100}%` }]} /></View>}<Acts m={m} /></View>;
}
/** On a small phone or with large words: the person small beside the thing to look for, when to stop under them, and the buttons always in view. */
export function LookBeside({ m, top, h }: { m: Moment; top: number; h: number }) {
  const styles = useStyles(), { roomy, short } = useLook(), pair = !!m.shown.pair, w = roomy ? (pair ? k.boxPair : k.box) : pair ? k.boxPairSmall : k.boxSmall, high = roomy ? k.box : k.boxSmall, acts = <Acts m={m} />, { over, say } = leads(m);
  return <View testID="look-beside" style={[styles.beside, { top, height: h - top - k.edge }]}><ScrollView style={styles.shrink} contentContainerStyle={styles.besideIn} showsVerticalScrollIndicator={false}>
    <View style={styles.besideTop}>{/* With both, the room goes to the words: when to stop matters more than the picture. */ roomy && short ? null : <View style={[styles.square, { width: w, height: high }]}><Person shown={roomy ? m.shown : closeUp(m.shown)} w={w} h={high - space.s4} near={!roomy} turns={false} tags={false} stands={m.stands} /></View>}<View accessibilityLiveRegion="polite" style={styles.grow}>{roomy && !m.recall ? <Txt role="bodyStrong" tone="action">{over}</Txt> : null}<Txt role="sectionTitle" maxFontSizeMultiplier={k.cueMost} accessibilityRole="header">{say}</Txt>{m.recall && roomy ? <Txt role="meta" tone="action">{over}</Txt> : null}</View></View>
    <Txt role="meta" tone="care">{m.lesson.stop}</Txt>{roomy ? acts : null}</ScrollView>{roomy ? null : acts}</View>;
}
/** During the set: one line above the cues. */
export function LookRow({ m }: { m: Moment }) { const styles = useStyles(); return <Tap testID="look-line" label={`Look for: ${m.lesson.cue}. Show me again`} onPress={m.again} style={styles.row}><View style={styles.mark}><Icon name="eye" tone="onAction" box={size.iconSmall} /></View><Txt role="bodyStrong" style={styles.grow}>{m.lesson.cue}</Txt></Tap>; }
export function LookPill({ m }: { m: Moment }) { const styles = useStyles(); return <View pointerEvents="none" style={styles.pill}><Icon name="eye" tone="action" box={size.iconSmall} /><Txt role="bodyStrong" maxFontSizeMultiplier={k.tagMost}>{m.lesson.cue}</Txt></View>; }
/** When to stop, always there with the movement but never in front of it. */
export function LookStop({ m }: { m: Moment }) { const { go } = useForm(), styles = useStyles(); return <View style={styles.stop}><Txt role="meta" tone="care">{m.lesson.stop}</Txt><Tap testID="lesson-help" label="When to get help" onPress={() => go('lesson-help', { lesson: m.lesson.id })} style={styles.helpHere}><Txt role="meta" tone="care">When to get help</Txt><Icon name="chevron-right" tone="care" box={size.iconSmall} /></Tap></View>; }

/** In the rest: one question, then the reason. The clock and the button for the next set stay where they are. */
export function InRest({ m, t, tight, onHigh }: { m: Moment; t: Training; tight: boolean; onHigh: (h: number) => void }) {
  const styles = useStyles(), { roomy, short } = useLook(), { ask, answers } = lookOf(m.lesson), said = answers.find((a) => a.id === m.run.answer);
  const rest = tight && m.part !== 'hurt' ? <Txt role="caption" tone="soft" digits>{`Rest, ${t.rest.words} left`}</Txt> : null; let inside: ReactNode;
  if (m.part === 'ask') inside = <><Txt role="bodyStrong" accessibilityRole="header">{ask}</Txt><View accessibilityLabel={ask} style={styles.answers}>{answers.map((a) => <Tap key={a.id} testID={`answer-${a.id}`} label={a.label} onPress={() => m.answer(a.id)} style={styles.answer}><Txt role="bodyStrong" style={styles.mid}>{a.label}</Txt></Tap>)}</View>
    <View style={styles.acts}><Hurt onPress={m.hurt} /><Button small kind="plain" testID="skip" label="Skip this" onPress={m.skip} /></View></>;
  else if (m.part === 'hurt') inside = <><Txt role="sectionTitle" accessibilityRole="header">Leave it there for today.</Txt>{roomy && short ? null : <Txt>Your workout waits, and your sets are kept.</Txt>}</>;
  else inside = <><View accessibilityLiveRegion="polite" style={styles.why}>{said ? <Txt role="bodyStrong" tone="action">{said.say}</Txt> : null}<Txt>{lineOf(m.lesson, m.line)}</Txt></View><View style={styles.acts}><Button small kind={tight && !roomy ? 'plain' : 'quiet'} testID="whole-lesson" label={roomy ? 'Whole lesson' : 'See the whole lesson'} spoken="See the whole lesson" onPress={m.whole} /><Button small kind="plain" testID="next" label="Got it" onPress={m.read} /></View></>;
  return <ScrollView testID="in-rest" style={styles.scroll} contentContainerStyle={[styles.cardIn, tight && !roomy && styles.cardTight]} onContentSizeChange={(_, h) => onHigh(Math.round(h))} showsVerticalScrollIndicator={false}>{rest}<Arrive key={m.part} fast rise={6} style={tight && !roomy ? styles.insideTight : styles.inside}>{inside}</Arrive></ScrollView>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, mid: { textAlign: 'center' as const }, scroll: { flexGrow: 0, flexShrink: 1 }, inside: { gap: space.s8 },
  card: { backgroundColor: c.panel, ...sizes.card, overflow: 'hidden' }, cardTight: { paddingHorizontal: space.s14, paddingTop: space.s8, paddingBottom: space.s2, gap: space.s2 }, insideTight: { gap: space.s4 }, shrink: { flexShrink: 1, flexGrow: 0 }, cardIn: { paddingHorizontal: space.s20, paddingTop: space.s12, paddingBottom: space.s8, gap: space.s8 }, bar: { ...sizes.bar, backgroundColor: c.quiet }, barOn: { ...sizes.bar, backgroundColor: c.action },
  acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 }, help: { ...sizes.link, justifyContent: 'center', marginLeft: 'auto' },
  beside: { position: 'absolute', left: space.s16, right: space.s12 }, besideIn: { gap: space.s4, paddingBottom: roomy ? space.s16 : 0 }, besideTop: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, square: { ...sizes.square, backgroundColor: c.panel, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.panel, ...sizes.look, paddingHorizontal: space.s12, paddingVertical: space.s8, minHeight: size.target }, mark: { ...sizes.number, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: space.s8, ...sizes.pill, minHeight: size.buttonSmall, ...sizes.close, width: undefined, backgroundColor: c.panel, paddingHorizontal: space.s16 }, stop: { paddingTop: space.s12 }, helpHere: { ...sizes.link, flexDirection: 'row', alignItems: 'center', gap: space.s2 },
  answers: { flexDirection: roomy ? 'column' : 'row', flexWrap: 'wrap', gap: space.s8 }, answer: { ...sizes.answer, flexGrow: 1, backgroundColor: c.chosen, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s16, paddingVertical: space.s8 }, why: { gap: space.s4 },
}));
