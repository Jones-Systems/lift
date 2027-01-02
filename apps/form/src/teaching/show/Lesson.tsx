// A lesson. You move the person, and the words come because of what you did. Then the steps, two ways under one finger, your own turn,
// and the line to remember. One person goes through all of it, and each part has its own place for them (`Stage.tsx`).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View, type TextStyle } from 'react-native';
import { addDays, longDay, sayDay, TODAY, weekday } from '../../whole/core/dates';
import { lifeFor, reasonTitle } from '../../daylight/shared/training/life';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import { MuscleKey, OFTEN } from '../base/parts';
import { isDone, nextLesson, notesOf, useLessons, type NoteOf } from '../core/keep';
import { lessonOf, type Beat, type Lesson as Taught } from '../core/lessons';
import { Beside, Live } from './Body';
import { facesOf, useMove, type Move } from './hold';
import { gentlerOf, isBoth, pullOf, sayNote, seenIn, stopLines, type Seen } from './say';
import { Behind, Person, useStageSize, type Zone } from './Stage';
import { k, sizes, tone } from './tokens';

type Part = 'move' | number | 'pair' | 'now' | 'end';
/** Your own turn: when to stop, what to keep in mind, doing it, and what you noticed. */
type Turn = 'ready' | 'focus' | 'doing' | 'noticed' | 'hurt';
type Said = Omit<NoteOf, 'date' | 'lesson'>;
const TURNS: Record<string, Turn> = { now: 'ready', focus: 'focus', do: 'doing', noticed: 'noticed' };
const parts = (l: Taught): Part[] => ['move', ...l.steps.map((_, n) => n), ...(l.pair ? ['pair' as const] : []), 'now', 'end'];
/** `part` in an address opens one part of a lesson: stop, move, 1, 2, 3, 4, pair, now, focus, do, noticed or end. */
const opensAt = (l: Taught, name: string | undefined): number | null => { if (!name || name === 'stop') return null; const at = parts(l).indexOf(TURNS[name] ? 'now' : /^\d$/.test(name) ? Number(name) - 1 : name as Part); return at < 0 ? null : at; };
const where = (share: number, p: { low: string; mid: string; high: string }) => (share < k.low ? p.low : share < k.high ? p.mid : p.high);
const howFar = (share: number) => where(share, { low: 'The start', mid: 'On the way', high: 'All the way' });
/** What this is for, in the life someone told us about: "For long days out: stairs all day long". */
const sayLife = (s: Facts, l: Taught) => { for (const id of l.moves) { const life = lifeFor(s, id); if (life.from === 'reason') return `${reasonTitle(life.reason!)}: ${life.words.charAt(0).toLowerCase()}${life.words.slice(1)}`; } return null; };

export function Lesson({ p }: { p: Params }) {
  const l = lessonOf(p.lesson), chair = p.from === 'check' && !!l.gentler, { kept, keep, due, leaveAt, finish, close } = useLessons(), { say, go: open } = useForm(), list = useMemo(() => parts(l), [l]), { calm } = useLook(), on = useShowing(), [again] = useState(() => isDone(kept, l.id) && !!l.cue);
  const [i, setI] = useState(() => opensAt(l, p.part) ?? (p.part !== 'stop' && kept.at?.id === l.id ? Math.min(Math.max(0, kept.at.step), list.length - 2) : 0)), [turn, setTurn] = useState<Turn>(TURNS[p.part] ?? 'ready'), [easy, setEasy] = useState(chair), [said, setSaid] = useState<Said>({}), [zone, setZone] = useState<Zone | null>(null), part = list[i];
  // Some lessons aren't for everyone. Those say so, in full, before the person shows anything.
  const [told, setTold] = useState(!l.stopFirst || opensAt(l, p.part) !== null);
  const go = (to: number) => { setTurn('ready'); setI(to); };
  const leave = () => {
    const ours = due?.lesson.id === l.id;
    if (part === 'end') close(); else if (told && i > 0 && !isDone(kept, l.id) && turn !== 'hurt') { leaveAt(l.id, i); say('Your place is kept.'); close(); } else { if (ours || turn === 'hurt') keep({ putOff: TODAY, at: kept.at?.id === l.id && turn === 'hurt' ? null : kept.at }); close(); }
  };
  const done = (note: Said) => { setSaid(note); finish(l.id, note); setI(list.length - 1); }, next = () => go(i + 1), back = i ? () => go(i - 1) : undefined;

  // What the person does here, and where they stand.
  const pull = pullOf(l, chair), pair = part === 'pair' ? l.pair : undefined, step = typeof part === 'number' ? part : null, beat: Beat = pair ? pair.a : step !== null ? l.beats[step] : part === 'now' ? (easy ? gentlerOf(l) : l.tryIt) : { show: pull.show, marks: pull.marks, face: pull.face, warm: l.main.warm };
  const seen: Seen = !told ? { is: 'none' } : pair ? { is: 'pair' } : step !== null ? seenIn(l, step) : part === 'now' ? { is: turn === 'doing' ? 'corner' : 'none' } : { is: part === 'end' ? 'end' : 'full' };
  const move = useMove({ key: `${l.id}-${String(part)}-${turn === 'doing'}`, show: beat.show, calm, plays: part !== 'move' && seen.is !== 'none', nudges: part === 'move' && told, pace: part === 'now' ? k.slower : k.slow, on: on && seen.is !== 'none', first: pair && isBoth(beat.show) ? 'left' : 'right' }), { face, turn: look } = useFaces(beat), led = part === 'move' || (step !== null && l.pull?.show === beat.show);
  const { rounds, stop } = move; useEffect(() => { if (part === 'end' && rounds >= k.ends) stop(); }, [part, rounds, stop]);
  const spoken = part === 'move' ? (x: number) => where(x, pull) : howFar, shared: Shared = { l, next, back, move, zone: setZone, beat, look }, hurt = () => { setTurn('hurt'); open('lesson-help', { lesson: l.id, hurt: '1' }); }, skip = () => done({ answer: 'skip' });
  const reading = !told || (part === 'now' && turn === 'ready');
  return <View testID={part === 'end' ? 'lesson-end' : 'lesson'} style={{ flex: 1 }}><Behind seen={seen} stop={reading} zone={zone} />
    <Person seen={seen} zone={zone} move={move} beat={beat} at={led ? pull.at : undefined} word={led ? pull.word : undefined} say={spoken} face={pair ? undefined : face} second={pair?.b} />
    {!told ? <Stop l={l} first again={false} onStart={() => setTold(true)} onSkip={() => { finish(l.id, { answer: 'skip' }); close(); }} />
      : part === 'move' ? <First {...shared} chair={chair} /> : pair ? <Pair {...shared} /> : part === 'end' ? <End {...shared} said={said} onDone={close} />
      : step !== null ? <Step key={step} {...shared} n={step} seen={seen} />
      : turn === 'ready' ? <Stop l={l} back={back} again={again} onStart={() => setTurn(again ? 'focus' : 'doing')} onSkip={skip} /> : turn === 'focus' ? <Focus l={l} back={() => setTurn('ready')} onStart={() => setTurn('doing')} /> : turn === 'doing' ? <Doing {...shared} easy={easy} setEasy={setEasy} back={() => setTurn('ready')} next={() => setTurn('noticed')} onHurt={hurt} onSkip={skip} />
      : turn === 'noticed' ? <Noticed l={l} back={() => setTurn('doing')} onDone={done} onHurt={hurt} onSkip={skip} /> : <Hurt l={l} onLeave={leave} />}
    <Top at={i} of={list.length} bars={told && part !== 'end' && turn !== 'hurt'} onClose={leave} />
  </View>;
}
/** What every part is given. */
type Shared = { l: Taught; next: () => void; back?: () => void; move: Move; beat: Beat; /** Says how much room is left for the person. */ zone: (z: Zone) => void; look?: () => void };

/* ---------------- what every part is made of ---------------- */

function Top({ at, of, bars, onClose }: { at: number; of: number; bars: boolean; onClose: () => void }) {
  const styles = useStyles(), { top } = useSpot();
  return <View pointerEvents="box-none" style={[styles.top, { top }]}><View style={styles.topGlass}><IconButton bare icon="x" label="Close the lesson" testID="lesson-close" onPress={onClose} /></View>
    {bars ? <View accessible accessibilityRole="progressbar" accessibilityLabel="Lesson" accessibilityValue={{ text: `Part ${at + 1} of ${of}` }} style={styles.bars}>{Array.from({ length: of }, (_, n) => <View key={n} style={[styles.bar, n <= at && styles.barOn]} />)}</View> : null}<View style={styles.topEnd} /></View>;
}
/** The room for the person. It tells the stage where it is. */
const Room = ({ zone, style, children }: { zone: (z: Zone) => void; style?: object; children?: ReactNode }) => { const styles = useStyles(); return <View pointerEvents="box-none" onLayout={(e) => zone({ y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height })} style={[styles.fill, style]}>{children}</View>; };
function Foot({ back, white, children, under }: { back?: () => void; /** On white. */ white?: boolean; children: ReactNode; under?: ReactNode }) {
  const styles = useStyles(), { bottom } = useSpot();
  return <View style={[styles.foot, white && styles.white, { paddingBottom: bottom }]}><View style={styles.footRow}>{back ? <Tap testID="back" label="Back" onPress={back} style={[styles.back, white && styles.mint]}><Icon name="chevron-left" /></Tap> : null}{children}</View>{under}</View>;
}
/** Stopping is always here while someone moves. It leaves the lesson at once. */
function Leave({ onHurt, onSkip }: { onHurt?: () => void; onSkip?: () => void }) { const styles = useStyles(), { roomy } = useLook(); return <View style={styles.links}>{onHurt ? <Button small kind="plain" testID="hurt" label={roomy ? 'Hurt or unwell' : 'It hurt, or I feel unwell'} spoken="It hurt, or I feel unwell" onPress={onHurt} /> : null}{onSkip ? <Button small kind="plain" testID="skip" label="Skip this" onPress={onSkip} /> : null}</View>; }
/** The person here, and from another side with each tap. */
function useFaces(beat: Beat) { const list = facesOf(beat.show, beat.face), key = `${beat.show}|${beat.face ?? 0}`, [at, setAt] = useState({ key, n: 0 }), n = at.key === key ? at.n : 0; return { face: list[n % list.length], turn: list.length > 1 ? () => setAt({ key, n: n + 1 }) : undefined }; }

/* ---------------- move the person first ---------------- */

function First({ l, next, chair, move, zone, beat, look }: Shared & { chair: boolean }) {
  const { s } = useForm(), pull = pullOf(l, chair), { h, above, full } = useStageSize(), styles = useStyles(), got = move.touched && move.best >= k.tried, now = where(move.share, pull);
  return <><View pointerEvents="none" style={{ height: above }} /><Room zone={zone} style={[styles.still, { height: h }]}><Beside move={move} show={pull.show} plays={false} onTurn={look} style={styles.low} /></Room>
    <ScrollView style={styles.fill} contentContainerStyle={styles.words}>{full ? null : <Live><Txt role="bodyStrong" tone="action">{got ? now : sayLife(s, l) ?? l.title}</Txt></Live>}{got ? <Arrive key="point" rise={8}><Live><Txt role={full ? 'bodyStrong' : 'exerciseTitle'} accessibilityRole="header" testID="point">{l.point}</Txt></Live></Arrive> : <Live><Txt role="pageTitle" accessibilityRole="header" testID="live">{move.touched ? now : pull.word}</Txt></Live>}</ScrollView>
    {beat.warm ? <View style={styles.colors}><MuscleKey /></View> : null}
    <Foot>{got ? <Button testID="next" label="Next" onPress={next} style={styles.fill} /> : <Button testID="next" kind="quiet" label="Show me" spoken={`Show me: ${pull.word}`} onPress={() => move.to(1)} style={[styles.fill, styles.white]} />}</Foot></>;
}

/* ---------------- the steps ---------------- */

/** The person begins by themselves. The step is said once the movement has shown it, whoever moved it. */
function Step({ l, n, next, back, move, zone, beat, look, seen }: Shared & { n: number; seen: Seen }) {
  const { calm, short, roomy } = useLook(), on = useShowing(), { head } = useStageSize(), styles = useStyles(), late = useLate(on), got = calm || late || move.best >= 0.3, text = l.steps[n], side = !roomy && (seen.is === 'right' || seen.is === 'left') ? seen.is : null, close = seen.is === 'close';
  const words = <>{got ? <Arrive rise={8}><Live><Txt role={short || (side && text.length > k.columnLong) ? 'bodyStrong' : !side && text.length < k.brief ? 'exerciseTitle' : 'sectionTitle'} testID={`step-${n}`}>{text}</Txt></Live></Arrive> : null}</>, foot = <>{beat.warm ? <View style={[styles.colors, close && styles.white]}><MuscleKey /></View> : null}<Foot back={back} white={close}><Button testID="next" label="Next" onPress={next} style={styles.fill} /></Foot></>, gap = <View pointerEvents="none" style={{ height: head }} />;
  // The person is tall at one side, and the words stand next to them, where the other hand is.
  if (side) return <>{gap}<Room zone={zone}><View pointerEvents="none" style={[styles.column, side === 'right' ? styles.columnLeft : styles.columnRight]}>{words}</View><Beside stacked={side === 'right' ? 'left' : 'right'} move={move} show={beat.show} onTurn={look} style={styles.low} /></Room>{foot}</>;
  // Close on one place. The words are on white at the foot of it.
  if (close) return <><Room zone={zone}><Beside move={move} show={beat.show} style={styles.overSheet} /></Room><View style={styles.sheet}><ScrollView style={styles.sheetMost} contentContainerStyle={styles.sheetIn}>{words}</ScrollView></View>{foot}</>;
  return <>{gap}<View style={styles.above}><ScrollView contentContainerStyle={styles.words}>{words}</ScrollView></View><Room zone={zone}><Beside move={move} show={beat.show} onTurn={look} style={styles.low} /></Room>{foot}</>;
}
/** True once someone has had a good look, however fast their phone draws. */
function useLate(on: boolean) { const [late, setLate] = useState(false); useEffect(() => { if (!on) return undefined; const timer = setTimeout(() => setLate(true), k.said); return () => clearTimeout(timer); }, [on]); return late; }

/* ---------------- two ways, under one finger ---------------- */

function Pair({ l, next, back, move, zone }: Shared) {
  const { short } = useLook(), { head } = useStageSize(), styles = useStyles(), pair = l.pair!;
  return <><View pointerEvents="none" style={{ height: head }} /><View pointerEvents="none" style={styles.pair}>{[pair.a, pair.b].map((b) => <View key={b.word} style={styles.pairWord}><Txt role={short ? 'sectionTitle' : 'exerciseTitle'} style={styles.center}>{b.word}</Txt></View>)}</View>
    <Room zone={zone}><Beside move={move} show={pair.a.show} style={styles.low} /></Room><View style={styles.asks}><Txt role="sectionTitle" accessibilityRole="header" style={styles.center}>{pair.ask}</Txt></View><Foot back={back}><Button testID="next" label="Now you" onPress={next} style={styles.fill} /></Foot></>;
}

/* ---------------- your own turn ---------------- */

/** When to stop, in full, on its own. Nobody is there, and nothing moves. */
function Stop({ l, first, again, back, onStart, onSkip }: { l: Taught; /** Before the whole lesson, not just before the try. */ first?: boolean; again: boolean; back?: () => void; onStart: () => void; onSkip: () => void }) {
  const { short, roomy } = useLook(), { go } = useForm(), { top } = useSpot(), styles = useStyles(), read = useRead(), tight = short || roomy;
  return <><View style={{ height: top + size.target + (tight ? space.s8 : space.s48) }} />
    <ScrollView ref={read.scroller} testID="now-scroll" onLayout={(e) => read.measure({ high: e.nativeEvent.layout.height })} onScroll={(e) => read.measure({ y: e.nativeEvent.contentOffset.y })} scrollEventThrottle={32} style={styles.fill} contentContainerStyle={styles.stop}><Txt role={roomy ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header">{first ? 'Is this one for you?' : 'Before you try'}</Txt>
      <View testID="stop-line" onLayout={(e) => { const { y, height } = e.nativeEvent.layout; read.measure({ end: y + height }); }} style={styles.stopLines}>{stopLines(l).map((x) => <View key={x} style={styles.stopRow}><View style={styles.stopEdge} /><Txt role={tight ? 'body' : 'bodyStrong'} style={styles.fill}>{x}</Txt></View>)}</View>
      <Tap testID="lesson-help" label="When to get help" onPress={() => go('lesson-help', { lesson: l.id })} style={styles.help}><Txt role="bodyStrong" tone="action">When to get help</Txt><Icon name="chevron-right" tone="action" box={size.iconSmall} /></Tap></ScrollView>
    <Foot back={back} under={<Leave onSkip={onSkip} />}><Button testID="start" label={!read.all ? 'Read on' : first ? 'Start' : again ? 'Next' : 'I’m ready'} onPress={() => (read.all ? onStart() : read.on())} style={styles.fill} /></Foot></>;
}
/** Whether the whole stop line has been in view. Nobody is sent off to try something before it has. */
function useRead() {
  const scroller = useRef<ScrollView>(null), at = useRef({ end: 0, high: 0, y: 0 }), [all, setAll] = useState(true), seen = useRef(false);
  return { scroller, all, measure: (to: Partial<typeof at.current>) => { Object.assign(at.current, to); const { end, high, y } = at.current; if (!end || !high) return; if (y + high >= end - space.s4) seen.current = true; setAll(seen.current); }, on: () => scroller.current?.scrollTo?.({ y: Math.min(at.current.y + at.current.high * 0.8, at.current.end - at.current.high + space.s8), animated: true }) };
}
/** Someone who has done this lesson before says it to themselves first. Then the short line to hold on to. */
function Focus({ l, back, onStart }: { l: Taught; back: () => void; onStart: () => void }) {
  const [shown, setShown] = useState(false), styles = useStyles(), { head, full } = useStageSize(), large = full ? 'pageTitle' : 'display';
  return <><View style={[styles.middle, { paddingTop: head }]}><Txt role={shown ? 'bodyStrong' : large} tone={shown ? 'action' : 'ink'} accessibilityRole="header">What will you focus on?</Txt>{shown ? <Arrive rise={10}><Live><Txt role={large} testID="cue">{l.cue}</Txt></Live></Arrive> : null}</View>
    <Foot back={back} white>{shown ? <Button testID="start" label="I’m ready" onPress={onStart} style={styles.fill} /> : <Button testID="start" kind="quiet" label="Remind me" onPress={() => setShown(true)} style={styles.fill} />}</Foot></>;
}
/** Your own body now. The person is small, in the corner, and goes slowly with you. */
function Doing({ l, next, back, move, beat, easy, setEasy, onHurt, onSkip }: Omit<Shared, 'zone'> & { easy: boolean; setEasy: (x: boolean) => void; onHurt: () => void; onSkip: () => void }) {
  const { short, roomy } = useLook(), on = useShowing(), { w, h, head, full } = useStageSize(), styles = useStyles(), share = roomy ? k.cornerRoomy : k.corner, words = easy ? l.easier : l.doThis, clock = useClock(on, l.seconds), flip = clock >= 0.5 && clock < 1 && /switch|then the other|each leg/i.test(words), wide = Math.round(w * share), high = Math.round(h * share);
  const other = <Button small kind="quiet" testID="easier" label={easy ? 'The first way' : 'An easier way'} spoken={easy ? 'Back to the first way' : 'An easier way'} onPress={() => setEasy(!easy)} style={[styles.start, styles.white, styles.gap]} />;
  return <><View style={{ height: head + space.s8 }} />
    <View style={[styles.withTile, !full && { minHeight: high + space.s16 }]}><View style={styles.fill}><Txt role={roomy || short ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header">Now you</Txt><Live><Txt role="bodyStrong" tone="action">{clock >= 1 ? 'Take your time' : flip ? 'Other side' : 'Go slowly'}</Txt></Live>{roomy ? null : other}</View>
      {full ? null : <View style={{ width: wide }}><Tap testID="play" label={move.playing ? 'Hold the person still' : 'Play the movement'} onPress={move.playing ? move.stop : move.play} style={[styles.tileTap, { height: high }]}><View style={styles.tilePlay}><Icon name={move.playing ? 'pause' : 'play'} tone="action" box={size.iconSmall} /></View></Tap><View style={styles.clock}><View style={[styles.clockOn, { width: wide * clock }]} /></View></View>}</View>
    <ScrollView style={styles.fill} contentContainerStyle={styles.do}><Arrive key={beat.show + String(easy)} fast rise={4}><Txt role={short || roomy ? 'bodyStrong' : words.length > k.long ? 'sectionTitle' : 'exerciseTitle'} testID="do-this">{words}</Txt></Arrive>
      <View style={styles.notice}><Txt role="bodyStrong" tone="action">Notice</Txt><Txt>{l.notice}</Txt></View>{roomy ? other : null}{full ? <Leave onSkip={onSkip} /> : null}</ScrollView>
    <Foot back={back} under={<Leave onHurt={onHurt} onSkip={full ? undefined : onSkip} />}><Button testID="next" label="I did it" onPress={next} style={styles.fill} /></Foot></>;
}
/** From 0 to 1 over some seconds. It only shows time going by; nothing happens when it's full. */
function useClock(on: boolean, seconds: number) { const [t, setT] = useState(0); useEffect(() => { if (!on) return undefined; const timer = setInterval(() => setT((x) => Math.min(1, x + 0.25 / seconds)), 250); return () => clearInterval(timer); }, [on, seconds]); return t; }
/** What you noticed. Only the question and your answers. */
function Noticed({ l, back, onDone, onHurt, onSkip }: { l: Taught; back: () => void; onDone: (n: Said) => void; onHurt: () => void; onSkip: () => void }) {
  const { short, roomy } = useLook(), { head, full } = useStageSize(), styles = useStyles(), [a, setA] = useState<{ one?: string; right?: string; left?: string }>({}), both = !!l.noticed.sides, answered = both ? !!a.right && !!a.left : !!a.one;
  const rows = (value: string | undefined, onPick: (id: string) => void, name?: string) => <View accessibilityRole="radiogroup" accessibilityLabel={name ?? l.noticed.ask} style={styles.group}>{name ? <Txt role="sectionTitle" tone="action">{name}</Txt> : null}<View style={roomy || !name ? styles.stack : styles.answers}>{l.noticed.answers.map((x) => <Tap key={x.id} role="radio" testID={`noticed-${name ? `${name.toLowerCase()}-` : ''}${x.id}`} label={name ? `${name}: ${x.label}` : x.label} chosen={value === x.id} onPress={() => onPick(x.id)} style={[styles.answer, !short && styles.answerBig, !!name && !roomy && styles.fill, value === x.id && styles.answerOn]}><Txt role={name || short ? 'bodyStrong' : 'sectionTitle'} tone={value === x.id ? 'onAction' : 'ink'} style={styles.center}>{x.label}</Txt></Tap>)}</View></View>;
  return <><View style={{ height: head }} /><ScrollView style={styles.fill} contentContainerStyle={styles.asked}><Txt role={full ? 'sectionTitle' : short || roomy ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header">{l.noticed.ask}</Txt>
    {both ? <>{rows(a.right, (right) => setA({ ...a, right }), 'Right')}{rows(a.left, (left) => setA({ ...a, left }), 'Left')}</> : rows(a.one, (one) => setA({ one }))}{full ? <Leave onSkip={onSkip} /> : null}</ScrollView>
    <Foot white back={back} under={<Leave onHurt={onHurt} onSkip={full ? undefined : onSkip} />}><Button testID="finish" label="Keep this" disabled={!answered} onPress={() => onDone(both ? { onRight: a.right, onLeft: a.left } : { answer: a.one })} style={styles.fill} /></Foot></>;
}
function Hurt({ l, onLeave }: { l: Taught; onLeave: () => void }) {
  const { go } = useForm(), styles = useStyles(), { head, full } = useStageSize();
  return <><View style={[styles.middle, { paddingTop: head }]}><Txt role={full ? 'pageTitle' : 'display'} accessibilityRole="header" testID="stopped">Leave it there for today.</Txt></View><Foot white under={<Button kind="quiet" style={styles.gap} testID="lesson-help" label="When to get help" onPress={() => go('lesson-help', { lesson: l.id, hurt: '1' })} />}><Button testID="leave" label="Close" onPress={onLeave} style={styles.fill} /></Foot></>;
}

/* ---------------- the line to remember ---------------- */

/** The person stands on the line to take with you. What you noticed is next to them. */
function End({ l, said, onDone, zone }: Shared & { said: Said; onDone: () => void }) {
  const { short, roomy } = useLook(), { kept, keep } = useLessons(), { go } = useForm(), { bottom } = useSpot(), { head } = useStageSize(), styles = useStyles(), ink = roomy ? 'onAction' : 'ink', quiet = roomy ? 'onAction' : 'soft';
  const today = notesOf(kept, l.id).find((x) => x.date === TODAY), note = sayNote(l, { lesson: l.id, date: TODAY, ...today, ...said }), before = notesOf(kept, l.id).find((x) => x.date !== TODAY), next = nextLesson(kept), when = kept.often === 'daily' ? 'tomorrow' : kept.often === 'weekly' ? `on ${longDay(addDays('2027-01-04', kept.on))}` : null;
  const notes = note.length ? <View style={roomy ? undefined : styles.notes}><Txt role="bodyStrong" tone={roomy ? 'onAction' : 'action'}>You noticed</Txt>{note.map((x) => <Txt key={x} tone={ink} role={short ? 'bodyStrong' : 'sectionTitle'}>{x}</Txt>)}{before && said.answer !== 'skip' ? <View style={styles.before}><Txt role="meta" tone={quiet}>{sayDay(before.date)}</Txt>{sayNote(l, before).map((x) => <Txt key={x} role="meta" tone={quiet}>{x}</Txt>)}</View> : null}</View> : null;
  return <><View pointerEvents="none" style={{ height: head }} /><Room zone={zone}>{roomy ? null : notes}</Room>
    <View style={[styles.keep, { paddingBottom: bottom }]}><ScrollView style={styles.sheetMost} contentContainerStyle={styles.keepIn}><Txt role={short || roomy || l.remember.length > k.longLine ? 'exerciseTitle' : 'pageTitle'} tone="onAction" accessibilityRole="header" testID="remember">{l.remember}</Txt>{roomy ? notes : null}
      {kept.often === null ? <View style={styles.group}><Txt role="bodyStrong" tone="onAction">How often would you like one?</Txt><Pace onPick={(often) => keep({ often, passed: 0, on: weekday(TODAY) })} /></View> : next ? <Tap testID="end-often" label={`Next: ${next.lesson.title}${when ? `, ${when}` : ''}. Change how often`} onPress={() => go('lesson-often')} style={styles.next}><View style={roomy ? undefined : styles.grow}><Txt role="meta" tone="onAction">{when ? `Next, ${when}` : 'Next, whenever you like'}</Txt><Txt role="bodyStrong" tone="onAction">{next.lesson.title}</Txt></View><Txt role="bodyStrong" tone="onAction" style={styles.line}>Change</Txt></Tap> : null}</ScrollView>
      <Button kind="quiet" testID="lesson-done" label="Done" onPress={onDone} style={styles.white} /></View></>;
}
/** Once a day, once a week or off, with nothing chosen yet. */
export function Pace({ onPick, quiet }: { onPick: (often: 'daily' | 'weekly' | 'off') => void; /** On white. */ quiet?: boolean }) { const styles = useStyles(), { roomy, narrow } = useLook(); return <View style={styles.answers}>{OFTEN.map((o) => <Tap key={o.id} testID={`pace-${o.id}`} label={o.label} hint={o.say} onPress={() => onPick(o.id)} style={[styles.pace, quiet && styles.mint, o.id !== 'off' && !roomy && !narrow && styles.fill]}><Txt role="bodyStrong" maxFontSizeMultiplier={k.chipMost}>{o.label}</Txt></Tap>)}</View>; }

const useStyles = makeStyles(({ c, short, roomy, narrow, palette }) => ({
  fill: { flex: 1 }, still: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' }, grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center', textWrap: 'balance' } as TextStyle, start: { alignSelf: 'flex-start' }, stack: { gap: space.s12 }, gap: { marginTop: space.s8 }, white: { backgroundColor: c.panel }, mint: { backgroundColor: c.quiet },
  words: { paddingHorizontal: size.gutter, paddingTop: short ? space.s4 : space.s12, paddingBottom: space.s12, gap: space.s4 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s8 }, footRow: { flexDirection: 'row', gap: space.s12 }, back: { ...sizes.back, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: roomy || narrow ? 0 : space.s8, paddingTop: space.s4, marginHorizontal: -size.gutter },
  top: { position: 'absolute', left: space.s12, right: space.s12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s12 }, topGlass: { backgroundColor: c.panel, borderRadius: size.target / 2 }, topEnd: { width: size.target }, bars: { flex: 1, maxWidth: k.barMost, flexDirection: 'row', gap: space.s4 }, bar: { flex: 1, ...sizes.bar, backgroundColor: palette === 'day' ? tone.leaf : c.line, borderWidth: size.line, borderColor: c.panel }, barOn: { backgroundColor: c.action, borderColor: c.action },
  colors: { paddingHorizontal: size.gutter, paddingVertical: space.s4 }, low: { bottom: space.s4 }, overSheet: { bottom: space.s16 }, column: { position: 'absolute', top: short ? space.s8 : space.s32, width: `${k.column * 100}%`, gap: space.s12 }, columnLeft: { left: size.gutter }, columnRight: { right: size.gutter }, above: { flexShrink: 1, ...sizes.third },
  sheet: { backgroundColor: c.panel, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, ...sizes.halfHigh }, sheetMost: { flexGrow: 0, flexShrink: 1 }, sheetIn: { paddingHorizontal: size.gutter, paddingTop: short ? space.s16 : space.s24, paddingBottom: short ? space.s8 : space.s16, gap: space.s12, minHeight: sizes.words.minHeight },
  pair: { flexDirection: 'row', paddingTop: short ? 0 : space.s24 }, pairWord: { flex: 1, paddingHorizontal: space.s4 }, asks: { paddingHorizontal: size.gutter, paddingVertical: short ? space.s4 : space.s12 },
  stop: { paddingHorizontal: size.gutter, paddingBottom: space.s16, gap: short ? space.s12 : space.s24 }, stopLines: { gap: short ? space.s12 : space.s16 }, stopRow: { flexDirection: 'row', gap: space.s12 }, stopEdge: { ...sizes.edge, backgroundColor: c.care }, help: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.s4, minHeight: size.target },
  middle: { flex: 1, justifyContent: 'center', paddingHorizontal: size.gutter, gap: space.s16 }, withTile: { flexDirection: 'row', paddingHorizontal: size.gutter, gap: space.s12 }, tileTap: { borderRadius: size.radius, justifyContent: 'flex-start', alignItems: 'flex-start' }, tilePlay: { padding: space.s8 }, clock: { ...sizes.clock, backgroundColor: c.panel, marginTop: space.s8, overflow: 'hidden' }, clockOn: { ...sizes.clock, backgroundColor: c.action },
  do: { paddingHorizontal: size.gutter, paddingTop: short ? space.s8 : space.s20, paddingBottom: space.s8, gap: short ? space.s8 : space.s16 }, notice: { gap: space.s2 },
  asked: { paddingHorizontal: size.gutter, paddingTop: short ? space.s8 : space.s24, paddingBottom: space.s8, gap: short ? space.s16 : space.s32 }, group: { gap: space.s8 }, answers: { flexDirection: 'row', flexWrap: roomy ? 'wrap' : 'nowrap', gap: space.s8 }, answer: { ...sizes.answer, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s8, paddingVertical: space.s8 }, answerBig: sizes.big, answerOn: { backgroundColor: c.action }, pace: { ...sizes.part, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center', paddingHorizontal: narrow ? space.s8 : space.s16 },
  notes: { width: `${k.column * 100}%`, paddingLeft: size.gutter, paddingTop: short ? space.s8 : space.s48, gap: space.s4 }, before: { paddingTop: space.s8 }, keep: { backgroundColor: c.action, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, paddingHorizontal: size.gutter, gap: space.s16, flexShrink: 1, ...(roomy ? sizes.mostRoomy : sizes.most) }, keepIn: { paddingTop: short ? space.s16 : space.s32, gap: short ? space.s12 : space.s20 }, next: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12, minHeight: size.target }, line: { textDecorationLine: 'underline' },
}));
