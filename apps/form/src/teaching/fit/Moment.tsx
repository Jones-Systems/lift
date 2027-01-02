// The lesson inside a workout, in the room the app already has above the numbers: one thing to look for before the first set, one short
// line during it, one question in the rest, then the reason. Every part can be passed, and the set, the numbers and the button never move.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import type { Training } from '../../daylight/shared/useTraining';
import { sayAmount } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Arrive, Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { StopLine } from '../base/parts';
import { isDone, keptIn, useLessons } from '../core/keep';
import { lessonOf, type Lesson } from '../core/lessons';
import { lineOf, lookOf, type Line } from './looks';
import { lookIn, useFit, type Run } from './match';
import { lookOn, Person, stepOn, type Shown } from './person';
import { k, sizes } from './tokens';

export type Moment = { part: 'before' | 'during' | 'ask' | 'why' | 'hurt'; lesson: Lesson; run: Omit<Run, 'date'>; /** From 1 down to 0 while the thing to look for leads. */ left: number; lines: readonly Line[]; shown: Shown; words?: string; pass: () => void; again: () => void; skip: () => void; answer: (id: string) => void; hurt: () => void; read: () => void; whole: () => void };
/** What the lesson of this workout asks for right now, or nothing. */
export function useMoment(t: Training, quiet: boolean): Moment | null {
  const { s, go } = useForm(), fit = useFit(), { open } = useLessons(), live = t.live!, run = useMemo(() => lookIn(s), [s.areas, s.live]), [back, setBack] = useState(false), [ms, setMs] = useState(0); // eslint-disable-line react-hooks/exhaustive-deps
  const lesson = run ? lessonOf(run.lesson) : null, here = !!run && t.move?.key === run.key, before = !!run && here && !run.over && !t.resting && !quiet && (back || (live.set === 0 && !run.looked)), last = live.set === 0 ? live.moves[live.at - 1]?.key : t.move?.key, just = !!run && t.resting && last === run.key && live.done[run.key]?.length === 1 && !quiet;
  const part = !run || run.over ? null : before ? 'before' : just ? (run.hurt ? 'hurt' : run.answer ? (run.read ? null : 'why') : 'ask') : here && !t.resting ? 'during' : null, going = before && !t.held && !t.paused;
  const pass = () => { setBack(false); setMs(0); fit.run({ looked: true }); };
  useEffect(() => { if (!going) return undefined; const timer = setInterval(() => setMs((n) => n + k.tick), k.tick); return () => clearInterval(timer); }, [going]);
  useEffect(() => { if (going && ms >= k.look) pass(); }, [going, ms]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!part || !run || !lesson) return null;
  const known = isDone(keptIn(s), lesson.id), said = lookOf(lesson).answers.find((a) => a.id === run.answer), lines: readonly Line[] = known ? ['remember'] : said?.why ?? ['point'], step = lines.find((x): x is 0 | 1 | 2 => typeof x === 'number'), look = lookOn(lesson, run.move);
  return { part, lesson, run, left: Math.max(0, 1 - ms / k.look), lines, shown: part === 'why' && step !== undefined ? stepOn(lesson, step, run.move) : look, words: look.pair ? sayAmount(t.draft) : undefined, pass, again: () => { setMs(0); setBack(true); }, skip: () => { setBack(false); fit.run({ over: true }); }, answer: fit.answer, hurt: () => { fit.run({ hurt: true }); go('lesson-help', { lesson: lesson.id, hurt: '1' }); }, read: () => fit.run({ read: true }), whole: () => open(lesson.id, { move: run.move, from: 'set' }) };
}

/** Before the first set. It leads for ten seconds, then becomes a line among the cues. */
export function LookFor({ m, tight }: { m: Moment; tight: boolean }) {
  const { go } = useForm(), { calm } = useLook(), styles = useStyles(), { lesson } = m;
  return <View style={tight ? styles.tight : styles.card}>
    <View style={styles.cardIn}><View accessibilityLiveRegion="polite"><Txt role="bodyStrong" tone="action">Look for</Txt><Txt role="sectionTitle" accessibilityRole="header">{lesson.cue}</Txt></View>
      <Txt role="meta" tone="care">{lesson.stop}</Txt>
      {calm ? null : <View style={styles.bar}><View style={[styles.barOn, { width: `${m.left * 100}%` }]} /></View>}
      <View style={styles.acts}><Button small testID="next" kind="quiet" label="Got it" onPress={m.pass} /><Button small testID="skip" kind="plain" label="Skip this" onPress={m.skip} /><Tap testID="lesson-help" label="When to get help" onPress={() => go('lesson-help', { lesson: lesson.id })} style={styles.help}><Txt role="meta" tone="care">When to get help</Txt></Tap></View></View>
  </View>;
}
/** On a small phone or with large words: the person small, and the words beside and under them. */
export function LookBeside({ m, top, h, side }: { m: Moment; top: number; h: number; side: number }) {
  const styles = useStyles(), { roomy } = useLook();
  return <ScrollView testID="look-beside" style={[styles.beside, { top, height: h - top }]} contentContainerStyle={styles.besideIn} showsVerticalScrollIndicator={false}>{roomy ? null : <View style={[styles.square, m.shown.pair && styles.squareWide, { height: side + space.s24 }]}><Person shown={m.shown} w={m.shown.pair ? side * 2 : side} h={side + space.s24} near={false} turns={false} /></View>}<LookFor m={m} tight /></ScrollView>;
}
/** During the set: one line above the cues. */
export function LookRow({ m }: { m: Moment }) { const styles = useStyles(); return <Tap testID="look-line" label={`Look for: ${m.lesson.cue}. Show me again`} onPress={m.again} style={styles.row}><View style={styles.mark}><Icon name="eye" tone="onAction" box={size.iconSmall} /></View><Txt role="bodyStrong" style={styles.grow}>{m.lesson.cue}</Txt></Tap>; }
export function LookPill({ m }: { m: Moment }) { const styles = useStyles(); return <View pointerEvents="none" style={styles.pill}><Icon name="eye" tone="action" box={size.iconSmall} /><Txt role="bodyStrong" maxFontSizeMultiplier={k.tagMost}>{m.lesson.cue}</Txt></View>; }
export const LookStop = ({ m }: { m: Moment }) => <View style={useStyles().stop}><StopLine lesson={m.lesson} /></View>;

/** In the rest: one question, then the reason. The clock and the button for the next set stay where they are. */
export function InRest({ m, t, tight, onHigh }: { m: Moment; t: Training; tight: boolean; onHigh: (h: number) => void }) {
  const styles = useStyles(), { go } = useForm(), { ask, answers } = lookOf(m.lesson), said = answers.find((a) => a.id === m.run.answer);
  const rest = tight ? <Txt role="meta" tone="soft" digits>{`Rest, ${t.rest.words} left`}</Txt> : null; let inside: ReactNode;
  if (m.part === 'ask') inside = <><Txt role="bodyStrong" accessibilityRole="header">{ask}</Txt><View accessibilityLabel={ask} style={styles.answers}>{answers.map((a) => <Tap key={a.id} testID={`answer-${a.id}`} label={a.label} onPress={() => m.answer(a.id)} style={styles.answer}><Txt role="bodyStrong" style={styles.mid}>{a.label}</Txt></Tap>)}</View>
    <View style={styles.acts}><Button small kind="plain" testID="hurt" label="It hurt" onPress={m.hurt} /><Button small kind="plain" testID="skip" label="Skip this" onPress={m.skip} /></View></>;
  else if (m.part === 'hurt') inside = <><Txt role="bodyStrong">Leave it there for today.</Txt><View style={styles.acts}><Button small kind="quiet" testID="hurt-swap" icon="repeat" label="Swap this movement" onPress={() => go('change', { part: 'swap' })} /><Button small kind="plain" testID="skip" label="Close" onPress={m.skip} /></View></>;
  else inside = <><View accessibilityLiveRegion="polite" style={styles.why}>{said ? <Txt role="bodyStrong" tone="action">{said.say}</Txt> : null}{m.lines.map((x) => <Txt key={x}>{lineOf(m.lesson, x)}</Txt>)}</View><View style={styles.acts}><Button small kind="quiet" testID="whole-lesson" label="See the whole lesson" onPress={m.whole} /><Button small kind="plain" testID="next" label="Got it" onPress={m.read} /></View></>;
  return <ScrollView testID="in-rest" style={styles.scroll} contentContainerStyle={styles.cardIn} onContentSizeChange={(_, h) => onHigh(Math.round(h))} showsVerticalScrollIndicator={false}>{rest}<Arrive key={m.part} fast rise={6} style={styles.inside}>{inside}</Arrive></ScrollView>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, mid: { textAlign: 'center' as const }, scroll: { flexGrow: 0, flexShrink: 1 }, inside: { gap: space.s8 },
  card: { backgroundColor: c.panel, ...sizes.card, overflow: 'hidden' }, tight: { flex: roomy ? undefined : 1, minWidth: 0 }, cardIn: { paddingHorizontal: space.s20, paddingTop: space.s12, paddingBottom: space.s8, gap: space.s8 }, bar: { ...sizes.bar, backgroundColor: c.quiet }, barOn: { ...sizes.bar, backgroundColor: c.action },
  acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 }, help: { ...sizes.link, justifyContent: 'center', marginLeft: 'auto' },
  beside: { position: 'absolute', left: 0, right: 0 }, besideIn: { flexDirection: 'row', paddingLeft: roomy ? 0 : space.s12, paddingBottom: space.s32 }, square: { width: k.square, ...sizes.square, backgroundColor: c.panel, overflow: 'hidden', alignItems: 'center' }, squareWide: { width: k.square },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.panel, ...sizes.look, paddingHorizontal: space.s12, paddingVertical: space.s8, minHeight: size.target }, mark: { ...sizes.number, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: space.s8, ...sizes.pill, minHeight: size.buttonSmall, ...sizes.close, width: undefined, backgroundColor: c.panel, paddingHorizontal: space.s16 }, stop: { paddingTop: space.s12 },
  answers: { flexDirection: roomy ? 'column' : 'row', flexWrap: 'wrap', gap: space.s8 }, answer: { ...sizes.answer, flexGrow: 1, backgroundColor: c.chosen, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s16, paddingVertical: space.s8 }, why: { gap: space.s4 },
}));
