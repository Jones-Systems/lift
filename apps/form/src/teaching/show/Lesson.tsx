// A lesson. You move the person, and the words come because of what you did. Then the steps, two ways under one finger, your own turn,
// and the line to remember.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View, useWindowDimensions, type TextStyle } from 'react-native';
import { Ground } from '../../daylight/open/Mat';
import { addDays, longDay, sayDay, TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import { OFTEN, StopLine } from '../base/parts';
import { isDone, nextLesson, notesOf, useLessons, type NoteOf } from '../core/keep';
import { lessonOf, type Beat, type Lesson as Taught } from '../core/lessons';
import { Beside, Body, Live } from './Body';
import { facesOf, useMove } from './hold';
import { gentlerOf, isBoth, jointOf, poseOf, pullOf, sayNote, wordOf } from './say';
import { k, sizes } from './tokens';

type Part = 'move' | 0 | 1 | 2 | 'pair' | 'now' | 'end';
type Turn = 'ready' | 'doing' | 'noticed' | 'hurt';
const parts = (l: Taught): Part[] => ['move', 0, 1, 2, ...(l.pair ? ['pair' as const] : []), 'now', 'end'];
/** `part` in an address opens one part of a lesson: move, 1, 2, 3, pair, now, do, noticed or end. */
const opensAt = (l: Taught, name: string | undefined): number | null => { if (!name) return null; const at = parts(l).indexOf(name === 'do' || name === 'noticed' ? 'now' : /^[123]$/.test(name) ? (Number(name) - 1) as Part : name as Part); return at < 0 ? null : at; };
const where = (share: number, p: { low: string; mid: string; high: string }) => (share < k.low ? p.low : share < k.high ? p.mid : p.high);
const howFar = (share: number) => where(share, { low: 'The start', mid: 'On the way', high: 'All the way' });

export function Lesson({ p }: { p: Params }) {
  const l = lessonOf(p.lesson), chair = p.from === 'check' && !!l.gentler, { kept, keep, due, leaveAt, finish, close } = useLessons(), { say } = useForm(), list = useMemo(() => parts(l), [l]);
  const [i, setI] = useState(() => opensAt(l, p.part) ?? (kept.at?.id === l.id ? Math.min(Math.max(0, kept.at.step), list.length - 2) : 0)), [turn, setTurn] = useState<Turn>(p.part === 'do' ? 'doing' : p.part === 'noticed' ? 'noticed' : 'ready'), [easy, setEasy] = useState(chair), [said, setSaid] = useState<Omit<NoteOf, 'date' | 'lesson'>>({}), part = list[i];
  const go = (to: number) => { setTurn('ready'); setI(to); };
  const leave = () => {
    const ours = due?.lesson.id === l.id;
    if (part === 'end') close(); else if (i > 0 && !isDone(kept, l.id) && turn !== 'hurt') { leaveAt(l.id, i); say('Your place is kept.'); close(); } else { if (ours || turn === 'hurt') keep({ putOff: TODAY, at: kept.at?.id === l.id ? null : kept.at }); close(); }
  };
  const done = (note: Omit<NoteOf, 'date' | 'lesson'>) => { setSaid(note); finish(l.id, note); setI(list.length - 1); }, top = <Top at={i} of={list.length} onClose={leave} />, next = () => go(i + 1), back = i ? () => go(i - 1) : undefined, shared = { l, top, next, back };
  if (part === 'move') return <First {...shared} chair={chair} />;
  if (part === 'pair') return <Pair {...shared} />;
  if (part === 'now') return <Now {...shared} turn={turn} setTurn={setTurn} easy={easy} setEasy={setEasy} onDone={done} onLeave={leave} />;
  if (part === 'end') return <End l={l} top={top} said={said} onDone={close} />;
  return <Step key={part} {...shared} n={part} />;
}

/* ---------------- the frame of every part ---------------- */

function Top({ at, of, onClose }: { at: number; of: number; onClose: () => void }) {
  const styles = useStyles(), { top } = useSpot();
  return <View pointerEvents="box-none" style={[styles.top, { top }]}><View style={styles.topGlass}><IconButton bare icon="x" label="Close the lesson" testID="lesson-close" onPress={onClose} /></View>
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Lesson" accessibilityValue={{ text: `Part ${at + 1} of ${of}` }} style={styles.bars}>{Array.from({ length: of }, (_, n) => <View key={n} style={[styles.bar, n <= at && styles.barOn]} />)}</View><View style={styles.topEnd} /></View>;
}
/** How tall the person is here, and the room above them. */
function useRoom(share: number, short: number, roomy: number) { const { height } = useWindowDimensions(), look = useLook(), { top } = useSpot(); return { w: look.width, h: Math.round(height * (look.roomy ? roomy : look.short ? short : share)), above: top + (look.short ? k.top / 2 : k.top), high: height }; }
/** The person fills the screen, the words sit at its edge, and the button never moves. */
function Scene({ top, body, above, h, words, foot, ring, testID = 'lesson', tight }: { top: ReactNode; body: ReactNode; above: number; h: number; words: ReactNode; foot: ReactNode; ring?: number; testID?: string; tight?: boolean }) {
  const styles = useStyles(), { width } = useLook(), { height } = useWindowDimensions(), { bottom } = useSpot();
  return <View testID={testID} style={styles.scene}><Ground w={width} h={height} disc={{ x: width / 2, y: above + h * 0.52, r: Math.min(width * k.disc, h * k.disc) }} ring={ring} />
    <View style={{ height: above }} /><View style={{ height: h }}>{body}</View>
    <ScrollView style={styles.fill} contentContainerStyle={[styles.words, tight && styles.tight]}>{words}</ScrollView>
    <View style={[styles.foot, { paddingBottom: bottom }]}>{foot}</View>{top}
  </View>;
}
const Foot = ({ back, quiet, children }: { back?: () => void; /** On white. */ quiet?: boolean; children: ReactNode }) => { const styles = useStyles(); return <View style={styles.footRow}>{back ? <Tap testID="back" label="Back" onPress={back} style={[styles.back, quiet && styles.paceQuiet]}><Icon name="chevron-left" /></Tap> : null}{children}</View>; };
/** The person here, and from another side with each tap. */
function useFaces(beat: Beat) { const list = facesOf(beat.show, beat.face), key = `${beat.show}|${beat.face ?? 0}`, [at, setAt] = useState({ key, n: 0 }), n = at.key === key ? at.n : 0; return { face: list[n % list.length], turn: list.length > 1 ? () => setAt({ key, n: n + 1 }) : undefined }; }

type Shared = { l: Taught; top: ReactNode; next: () => void; back?: () => void };

/* ---------------- move the person first ---------------- */

function First({ l, top, next, chair }: Shared & { chair: boolean }) {
  const { calm, short, roomy } = useLook(), on = useShowing(), pull = pullOf(l, chair), room = useRoom(k.body, k.bodyShort, k.bodyRoomy), beat: Beat = { show: pull.show, marks: pull.marks, face: pull.face }, { face, turn } = useFaces(beat), styles = useStyles();
  const move = useMove({ key: `${l.id}-${pull.show}`, show: pull.show, calm, nudges: true, on }), got = move.touched && move.best >= k.tried, now = where(move.share, pull);
  return <Scene top={top} above={room.above} h={room.h} body={<><Body move={move} beat={beat} at={pull.at} w={room.w} h={room.h} face={face} word={pull.word} say={(x) => where(x, pull)} /><Beside move={move} show={pull.show} plays={false} onTurn={turn} style={styles.besideLow} /></>}
    words={<>{roomy && short && !got ? null : <Live><Txt role="bodyStrong" tone="action">{got ? now : l.title}</Txt></Live>}{got ? <Arrive key="point" rise={8}><Live><Txt role="exerciseTitle" accessibilityRole="header" testID="point">{l.point}</Txt></Live></Arrive> : <Live><Txt role="pageTitle" accessibilityRole="header" testID="live">{move.touched ? now : pull.word}</Txt></Live>}</>}
    foot={<Foot>{got ? <Button testID="next" label="Next" onPress={next} style={styles.fill} /> : <Button testID="next" kind="quiet" label="Show me" spoken={`Show me: ${pull.word}`} onPress={() => move.to(1)} style={[styles.fill, styles.white]} />}</Foot>} />;
}

/* ---------------- the steps ---------------- */

function Step({ l, n, top, next, back }: Shared & { n: 0 | 1 | 2 }) {
  const { calm, short } = useLook(), on = useShowing(), beat = l.beats[n], at = l.pull?.show === beat.show ? l.pull.at : jointOf(beat.show), room = useRoom(k.body, k.bodyShort, k.bodyRoomy), { face, turn } = useFaces(beat), styles = useStyles();
  // The person begins by themselves. The step is said once the movement has shown it, whoever moved it.
  const move = useMove({ key: `${l.id}-${n}`, show: beat.show, calm, plays: true, on }), late = useLate(`${l.id}-${n}`, on), got = calm || late || move.best >= 0.3, word = wordOf(beat.show);
  return <Scene top={top} above={room.above} h={room.h} body={<><Body move={move} beat={beat} at={at} w={room.w} h={room.h} face={face} word={word} say={howFar} /><Beside move={move} show={beat.show} onTurn={turn} style={styles.besideLow} /></>}
    words={<><Txt role="bodyStrong" tone="action">{word}</Txt>{got ? <Arrive rise={8}><Live><Txt role={short ? 'bodyStrong' : 'sectionTitle'} testID={`step-${n}`}>{l.steps[n]}</Txt></Live></Arrive> : null}</>}
    foot={<Foot back={back}><Button testID="next" label="Next" onPress={next} style={styles.fill} /></Foot>} />;
}

/** True once someone has had a good look, however fast their phone draws. */
function useLate(key: string, on: boolean) { const [at, setAt] = useState(''); useEffect(() => { if (!on) return undefined; const timer = setTimeout(() => setAt(key), k.said); return () => clearTimeout(timer); }, [key, on]); return at === key; }

/* ---------------- two ways, under one finger ---------------- */

function Pair({ l, top, next, back }: Shared) {
  const { calm } = useLook(), on = useShowing(), pair = l.pair!, room = useRoom(k.pair, k.pairShort, k.pairRoomy), styles = useStyles(), w = room.w * k.pairWide, high = room.h - (isBoth(pair.a.show) ? k.pairFoot : 0), move = useMove({ key: `${l.id}-pair`, show: pair.a.show, calm, plays: true, on, first: isBoth(pair.a.show) ? 'left' : 'right' });
  // Both are fine bodies, so both are marked in the same color. Heights need more room than there is here, so the heel gets a ring.
  const one = (b: Beat & { word: string }, id: 'a' | 'b') => <View pointerEvents="box-none" style={[styles.one, { left: room.w * k.pairAt[id === 'a' ? 0 : 1] - w / 2 }]}><Body testID={`pair-${id}`} move={move} beat={{ ...b, marks: b.marks?.map((m) => (m.kind === 'heights' ? { kind: 'spot' as const, at: m.at, good: true } : { ...m, good: true })) }} at={jointOf(b.show)} w={w} h={high} word={`${b.word}. ${wordOf(b.show)}`} say={howFar} /></View>;
  return <Scene top={top} above={room.above} h={room.h} body={<View style={styles.two}>{one(pair.a, 'a')}{one(pair.b, 'b')}<Beside move={move} show={pair.a.show} style={styles.besideLow} /></View>}
    words={<><View style={styles.pair}>{[pair.a, pair.b].map((b) => <View key={b.word} style={styles.pairWord}><Txt role="sectionTitle" tone="action" style={styles.center}>{b.word}</Txt></View>)}</View><Txt role="exerciseTitle" accessibilityRole="header" style={styles.center}>{pair.ask}</Txt></>}
    foot={<Foot back={back}><Button testID="next" label="Now you" onPress={next} style={styles.fill} /></Foot>} />;
}

/* ---------------- your own turn ---------------- */

function Now({ l, top, back, turn, setTurn, easy, setEasy, onDone, onLeave }: Shared & { turn: Turn; setTurn: (t: Turn) => void; easy: boolean; setEasy: (x: boolean) => void; onDone: (n: Omit<NoteOf, 'date' | 'lesson'>) => void; onLeave: () => void }) {
  const { go } = useForm(), { calm, short, roomy, width } = useLook(), on = useShowing(), { bottom } = useSpot(), styles = useStyles(), beat = easy ? gentlerOf(l) : l.tryIt, tight = short || roomy, doing = turn === 'doing', [a, setA] = useState<{ one?: string; right?: string; left?: string }>({}), both = !!l.noticed.sides, answered = both ? !!a.right && !!a.left : !!a.one;
  const move = useMove({ key: `${l.id}-now-${beat.show}-${turn === 'noticed' ? 'noticed' : 'do'}`, show: beat.show, calm, plays: turn !== 'noticed', pace: k.slower, on }), clock = useClock(doing && on, l.seconds), { face, turn: look } = useFaces(beat), ready = useRoom(k.near, k.nearShort, k.nearRoomy), asks = useRoom(k.noticed, k.noticedShort, k.noticedRoomy), large = useRoom(k.end, k.endShort, k.bodyRoomy), words = easy ? l.easier : l.doThis, read = useRead(), flip = doing && clock >= 0.5 && /switch|then the other/i.test(words);
  const hurt = () => { setTurn('hurt'); go('lesson-help', { lesson: l.id, hurt: '1' }); }, skip = () => onDone({ answer: 'skip' });
  const quiet = <View style={styles.links}><Button small kind="plain" testID="hurt" label="It hurt" onPress={hurt} /><Button small kind="plain" testID="skip" label="Skip this" onPress={skip} /></View>;
  /** Beside a small person there is no room for a word. */ const small = { ...beat, marks: beat.marks?.map((m) => ('word' in m ? { ...m, word: undefined } : m)) };
  const body = (h: number, w: number, still = false) => <Body move={move} beat={h < k.wordsNeed ? small : beat} at={jointOf(beat.show)} w={w} h={h} face={face} word={wordOf(beat.show)} say={howFar} still={still} />;
  const pick = (to: typeof a, id: string, side?: 'right' | 'left') => { setA(to); const pose = poseOf(id); if (pose) move.to(pose.share, side ?? pose.side); };
  const notice = <Txt><Txt role="bodyStrong">Notice: </Txt>{`${l.notice.charAt(0).toLowerCase()}${l.notice.slice(1)}`}</Txt>;
  if (turn === 'hurt') return <Scene top={top} above={large.above} h={large.h} body={body(large.h, large.w, true)} words={<Txt role="exerciseTitle" accessibilityRole="header" testID="stopped">Leave it there for today.</Txt>} foot={<View style={styles.stack}><Button testID="leave" label="Close" onPress={onLeave} /><Button kind="quiet" style={styles.white} testID="lesson-help" label="When to get help" onPress={() => go('lesson-help', { lesson: l.id, hurt: '1' })} /></View>} />;
  if (doing) return <Scene top={top} above={large.above} h={large.h} ring={clock} body={<>{body(large.h, large.w)}<Beside move={move} show={beat.show} onTurn={look} style={styles.besideLow} /></>}
    words={<><Live><Txt role="bodyStrong" tone="action">{clock >= 1 ? 'Take your time' : flip ? 'Other side' : 'Go slowly'}</Txt></Live><Txt role={tight || words.length > k.long ? 'bodyStrong' : 'sectionTitle'}>{words}</Txt>{notice}</>} foot={<><Foot back={() => setTurn('ready')}><Button testID="next" label="I did it" onPress={() => setTurn('noticed')} style={styles.fill} /></Foot>{quiet}</>} />;
  if (turn === 'noticed') {
    const rows = (value: string | undefined, onPick: (id: string) => void, name?: string) => <View accessibilityRole="radiogroup" accessibilityLabel={name ?? l.noticed.ask} style={styles.group}>{name ? <Txt role="bodyStrong">{name}</Txt> : null}<View style={roomy || !name ? styles.stack : styles.answers}>{l.noticed.answers.map((x) => <Tap key={x.id} role="radio" testID={`noticed-${name ? `${name.toLowerCase()}-` : ''}${x.id}`} label={name ? `${name}: ${x.label}` : x.label} chosen={value === x.id} onPress={() => onPick(x.id)} style={[styles.answer, !!name && !roomy && styles.fill, value === x.id && styles.answerOn]}><Txt role="bodyStrong" tone={value === x.id ? 'onAction' : 'ink'} style={styles.center}>{x.label}</Txt></Tap>)}</View></View>;
    return <Scene tight top={top} above={ready.above} h={asks.h} body={body(asks.h, width, true)} words={<View style={styles.rest}><Txt role={tight ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{l.noticed.ask}</Txt>
      {both ? <>{rows(a.right, (id) => pick({ ...a, right: id }, id, 'right'), 'Right')}{rows(a.left, (id) => pick({ ...a, left: id }, id, 'left'), 'Left')}</> : rows(a.one, (id) => pick({ one: id }, id))}</View>}
      foot={<><Foot back={() => setTurn('doing')}><Button testID="finish" label="Keep this" disabled={!answered} onPress={() => onDone(both ? { onRight: a.right, onLeft: a.left } : { answer: a.one })} style={styles.fill} /></Foot>{quiet}</>} />;
  }
  // On a small screen or with large words the stop line comes first, so it is always seen before anyone begins.
  const todo = <Arrive key={easy ? 'easy' : 'first'} fast rise={4}><Txt role={tight ? 'body' : 'bodyStrong'} testID="do-this">{words}</Txt></Arrive>, stop = <View onLayout={(e) => { const { y, height } = e.nativeEvent.layout; read.measure({ end: y + height }); }}><StopLine lesson={l} /></View>;
  return <View testID="lesson" style={styles.scene}><Ground w={width} h={ready.above + ready.h + space.s32} disc={{ x: width / 2, y: ready.above + ready.h * 0.52, r: ready.h * 0.5 }} />
    <View style={{ height: ready.above - (tight ? 0 : space.s16) }} /><View style={{ height: ready.h }}>{ready.h ? body(ready.h, width, tight) : null}</View>
    <ScrollView ref={read.scroller} onLayout={(e) => read.measure({ high: e.nativeEvent.layout.height })} onScroll={(e) => read.measure({ y: e.nativeEvent.contentOffset.y })} scrollEventThrottle={32} testID="now-scroll" style={styles.sheet} contentContainerStyle={styles.sheetIn}><Txt role={tight ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">Now you</Txt>{tight ? <>{stop}{todo}{notice}</> : <>{todo}{notice}{stop}</>}
      <Button small kind="quiet" testID="easier" label={easy ? 'Back to the first way' : 'An easier way'} onPress={() => setEasy(!easy)} style={styles.start} /></ScrollView>
    <View style={[styles.foot, styles.footPage, { paddingBottom: bottom }]}><Foot quiet back={back}><Button testID="start" label={read.all ? 'Do it together' : 'Read on'} onPress={() => (read.all ? setTurn('doing') : read.on())} style={styles.fill} /></Foot>{quiet}</View>{top}
  </View>;
}
/** Whether the whole stop line has been in view. Nobody is sent off to try something before it has. */
function useRead() {
  const scroller = useRef<ScrollView>(null), at = useRef({ end: 0, high: 0, y: 0 }), [all, setAll] = useState(true), seen = useRef(false);
  return { scroller, all, measure: (to: Partial<typeof at.current>) => { Object.assign(at.current, to); const { end, high, y } = at.current; if (!end || !high) return; if (y + high >= end - space.s4) seen.current = true; setAll(seen.current); }, on: () => scroller.current?.scrollTo?.({ y: Math.min(at.current.y + at.current.high * 0.8, at.current.end - at.current.high + space.s8), animated: true }) };
}
/** From 0 to 1 over some seconds. It only shows time going by; nothing happens when it's full. */
function useClock(on: boolean, seconds: number) { const [t, setT] = useState(0), was = useRef(on); useEffect(() => { if (!on) return undefined; if (!was.current) setT(0); was.current = true; const timer = setInterval(() => setT((x) => Math.min(1, x + 0.25 / seconds)), 250); return () => { clearInterval(timer); was.current = false; }; }, [on, seconds]); return t; }

/* ---------------- the line to remember ---------------- */

function End({ l, top, said, onDone }: { l: Taught; top: ReactNode; said: Omit<NoteOf, 'date' | 'lesson'>; onDone: () => void }) {
  const { calm, short, roomy } = useLook(), on = useShowing(), { kept, keep } = useLessons(), { go } = useForm(), styles = useStyles(), room = useRoom(k.end, k.endShort, k.bodyRoomy), pull = pullOf(l, false), beat: Beat = { ...l.main, show: pull.show, marks: undefined, face: pull.face }, move = useMove({ key: `${l.id}-end`, show: beat.show, calm, plays: true, on });
  const today = notesOf(kept, l.id).find((x) => x.date === TODAY), note = sayNote(l, { lesson: l.id, date: TODAY, ...today, ...said }), before = notesOf(kept, l.id).find((x) => x.date !== TODAY), next = nextLesson(kept), when = kept.often === 'daily' ? 'tomorrow' : kept.often === 'weekly' ? `on ${longDay(addDays('2027-01-04', kept.on))}` : null;
  return <Scene testID="lesson-end" top={top} above={room.above} h={room.h} body={<Body move={move} beat={beat} at={pull.at} w={room.w} h={room.h} word={pull.word} say={(x) => where(x, pull)} />}
    words={<View style={styles.rest}><Txt role={short || roomy || l.remember.length > k.longLine ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header" testID="remember">{l.remember}</Txt>
      {note.length ? <View><Txt role="meta" tone="soft">You noticed</Txt>{note.map((x) => <Txt key={x} role="bodyStrong">{x}</Txt>)}{before && said.answer !== 'skip' ? <Txt role="meta" tone="soft">{`${sayDay(before.date)}: ${sayNote(l, before).join(', ')}`}</Txt> : null}</View> : null}
      {kept.often === null ? <View style={styles.group}><Txt role="bodyStrong">How often would you like one?</Txt><Pace onPick={(often) => keep({ often, passed: 0 })} /></View> : next ? <Tap testID="end-often" label={`Next: ${next.lesson.title}${when ? `, ${when}` : ''}. Change how often`} onPress={() => go('lesson-often')} style={styles.next}><View style={styles.grow}><Txt role="meta" tone="soft">{when ? `Next, ${when}` : 'Next, whenever you like'}</Txt><Txt role="bodyStrong">{next.lesson.title}</Txt></View><Txt role="bodyStrong" tone="action">Change</Txt></Tap> : null}</View>}
    foot={<Foot><Button testID="lesson-done" label="Done" onPress={onDone} style={styles.fill} /></Foot>} />;
}
/** Once a day, once a week or off, with nothing chosen yet. */
export function Pace({ onPick, quiet }: { onPick: (often: 'daily' | 'weekly' | 'off') => void; /** On white. */ quiet?: boolean }) { const styles = useStyles(), { roomy, narrow } = useLook(); return <View style={styles.answers}>{OFTEN.map((o) => <Tap key={o.id} testID={`pace-${o.id}`} label={o.label} hint={o.say} onPress={() => onPick(o.id)} style={[styles.pace, quiet && styles.paceQuiet, o.id !== 'off' && !roomy && !narrow && styles.fill]}><Txt role="bodyStrong" maxFontSizeMultiplier={k.chipMost}>{o.label}</Txt></Tap>)}</View>; }

const useStyles = makeStyles(({ c, short, roomy, narrow }) => ({
  fill: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center', textWrap: 'balance' } as TextStyle, start: { alignSelf: 'flex-start' }, stack: { gap: space.s8 }, white: { backgroundColor: c.panel },
  scene: { flex: 1, backgroundColor: c.stage }, words: { paddingHorizontal: size.gutter, paddingTop: short ? space.s4 : space.s12, paddingBottom: space.s12, gap: space.s4 }, tight: { paddingTop: space.s4 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s8 }, footPage: { backgroundColor: c.page }, footRow: { flexDirection: 'row', gap: space.s12 }, back: { ...sizes.back, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', left: space.s12, right: space.s12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s12 }, topGlass: { backgroundColor: c.panel, borderRadius: size.target / 2 }, topEnd: { width: size.target }, bars: { flex: 1, maxWidth: k.barMost, flexDirection: 'row', gap: space.s4 }, bar: { flex: 1, ...sizes.bar, backgroundColor: c.panel }, barOn: { backgroundColor: c.action }, besideLow: { bottom: space.s4 },
  one: { position: 'absolute', top: 0 }, two: { flex: 1, overflow: 'hidden' }, pair: { flexDirection: 'row' }, pairWord: { flex: 1, paddingHorizontal: space.s4, paddingBottom: space.s8 },
  sheet: { flex: 1, backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius }, sheetIn: { paddingHorizontal: size.gutter, paddingTop: space.s16, paddingBottom: space.s8, gap: short ? space.s8 : space.s12 }, links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: roomy ? 0 : space.s16, paddingTop: space.s4 },
  rest: { gap: short ? space.s8 : space.s16 }, group: { gap: space.s8 }, answers: { flexDirection: 'row', flexWrap: roomy ? 'wrap' : 'nowrap', gap: space.s8 }, answer: { ...sizes.answer, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s8, paddingVertical: space.s8 }, answerOn: { backgroundColor: c.action }, paceQuiet: { backgroundColor: c.quiet }, pace: { ...sizes.part, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center', paddingHorizontal: narrow ? space.s8 : space.s16 }, next: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12, minHeight: size.target },
}));
