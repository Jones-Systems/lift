// The pieces of this version: the stage with the person who tries it with you, answers you tap on the body or beside it, what your two
// sides did next to each other, and the page that stands under the stage.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { Curve, Glass, Ground } from '../../daylight/open/Mat';
import { lift } from '../../daylight/shared/tokens';
import { Arrive, Icon, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook, wordsWide } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import type { Beat, Lesson } from '../core/lessons';
import { clipOf } from '../figure/clips';
import { useSize } from '../figure/size';
import { spotIn, Teacher, type Joint, type Side } from '../figure/Teacher';
import { phaseFor } from './moves';
import { k, sizes } from './tokens';
import { bySide, reached, reachOf, secondsOf, shareAt, tryFor, type Got, type Turn } from './tries';

/** How tall the person's stage is: a share of the screen, less when words are large. */
export function useHigh(share: number, least: number = k.least) { const { height } = useWindowDimensions(), { roomy } = useLook(); return Math.round(Math.max(least, height * (roomy ? Math.min(share, k.roomy) : share))); }

/* ---------------- the person ---------------- */

export type Mode =
  /** Goes round, for good or a few times and then waits. */ | { is: 'plays'; times?: number }
  /** Goes to one place and stays there. */ | { is: 'holds'; share: number; side?: Turn }
  /** Does the try together with someone, at an even pace. `round` starts it over. */ | { is: 'tries'; lesson: Lesson; turn: Turn; easy: boolean; running: boolean; round: number };
export type Told = { /** Seconds left, or null while getting in place. */ left: number | null; done: number; share: number };
/** One clock for the person, whatever they are doing. With less motion they go from place to place without the way between. */
function usePhase(beat: Beat, mode: Mode, tell?: (now: Told) => void): { phase: number; ring: number } {
  const { calm } = useLook(), showing = useShowing(), { show } = beat, key = mode.is === 'tries' ? `tries|${mode.turn}|${mode.round}` : `${mode.is}|${show}`, t = useRef({ key: '', ms: 0, share: 0, said: '' }), told = useRef(tell), [now, setNow] = useState({ key: '', phase: 0, ring: 0 }); told.current = tell;
  const rest = mode.is === 'holds' ? phaseFor(show, calm ? mode.share : 0, mode.side ?? null) : mode.is === 'plays' && calm && !mode.times ? phaseFor(show, 1, null) : phaseFor(show, 0, mode.is === 'tries' ? mode.turn : null);
  const goal = mode.is === 'holds' ? mode.share : 0, side = mode.is === 'plays' ? null : mode.is === 'holds' ? mode.side ?? null : mode.turn, running = mode.is === 'tries' ? mode.running : true, lesson = mode.is === 'tries' ? mode.lesson : null, easy = mode.is === 'tries' && mode.easy, times = mode.is === 'plays' ? mode.times : undefined;
  useEffect(() => {
    const at = t.current; if (at.key !== key) t.current = { key, ms: lesson ? -k.lead * 1000 : 0, share: 0, said: '' };
    if (!showing || !running || (calm && !lesson)) return undefined; const kind = key.split('|')[0], lasts = clipOf(show).durationMs; let before = Date.now();
    const timer = setInterval(() => {
      const a = t.current, was = Date.now(), by = Math.min(k.slip, was - before); before = was; a.ms += by;
      if (kind === 'plays') { const p = a.ms / lasts; if (times && p >= times) { clearInterval(timer); setNow({ key, phase: phaseFor(show, 0, null), ring: 0 }); return; } setNow({ key, phase: p % 1, ring: 0 }); return; }
      if (kind === 'holds') { const left = goal - a.share; a.share = Math.abs(left) < 0.004 ? goal : a.share + left * Math.min(1, by / 190); setNow({ key, phase: phaseFor(show, a.share, side), ring: 0 }); if (a.share === goal) clearInterval(timer); return; }
      if (!lesson) return; const all = secondsOf(lesson), secs = a.ms / 1000, { share, done } = shareAt(lesson, secs, k.out, easy), much = (calm ? Math.round(share) : share) * reachOf(lesson, easy), left = secs < 0 ? null : Math.max(0, Math.ceil(all - secs)), said = `${left}|${done}|${Math.round(share)}`, over = secs >= all;
      const next = { key, phase: phaseFor(show, much, side), ring: Math.min(1, Math.max(0, secs / all)) }; setNow((x) => (x.key === key && x.phase === next.phase && calm && a.said === said ? x : next));
      if (said !== a.said) { a.said = said; told.current?.({ left, done, share }); } if (over) clearInterval(timer);
    }, k.tick);
    return () => clearInterval(timer);
  }, [calm, easy, goal, key, lesson, running, show, showing, side, times]);
  return now.key === key && !(calm && !lesson) ? now : { phase: rest, ring: 0 };
}

/** The whole person is always in the picture. Going closer would cut off the head and put an arm behind the buttons. */
export type StageProps = { h: number; beat: Beat; mode: Mode; tell?: (now: Told) => void; /** Room above the person. */ top?: number; ringed?: boolean; label?: string; children?: (box: { w: number; h: number; top: number; phase: number }) => ReactNode; testID?: string };
export function Stage({ h, beat, mode, tell, top = k.head, ringed, label, children, testID = 'stage' }: StageProps) {
  const { width: w } = useLook(), styles = useStyles(), { phase, ring } = usePhase(beat, mode, tell), high = h - top - k.under;
  return <View testID={testID} style={[styles.stage, { height: h }]}>
    <Ground w={w} h={h} disc={{ x: w / 2, y: top + high / 2, r: Math.min(w * k.discWide, high * k.disc) }} ring={ringed ? ring : undefined} />
    <View style={{ top }}><Teacher show={beat.show} marks={beat.marks} face={beat.face} warm={beat.warm} phase={phase} w={w} h={high} label={label} /></View>
    {children ? <View pointerEvents="box-none" style={[StyleSheet.absoluteFill]}>{children({ w, h: high, top, phase })}</View> : null}
    <Curve />
  </View>;
}
/** Both sides next to each other, each one as far as it went. The same picture, the same size and the same color for both. */
export function PairStage({ h, lesson, got, top = k.pairTop, children }: { h: number; lesson: Lesson; got: Got; top?: number; children?: ReactNode }) {
  const { width: w } = useLook(), styles = useStyles(), list = bySide(lesson, got) ?? [], high = h - top - k.under;
  return <View testID="both-sides" style={[styles.stage, { height: h }]}><Ground w={w} h={h} />
    <View style={[styles.pair, { top }]}>{list.map((x) => <Half key={`${x.side}-${x.id}`} lesson={lesson} side={x.side} id={x.id} w={w / 2} h={high} say={`${x.side === 'left' ? 'Left' : 'Right'}. ${x.word}`} />)}</View>{children}<Curve /></View>;
}
function Half({ lesson, side, id, w, h, say }: { lesson: Lesson; side: Side; id?: string; w: number; h: number; say: string }) {
  const beat = tryFor(lesson, side, false), { phase } = usePhase(beat, { is: 'holds', share: id ? reached[id] ?? 0 : 0, side });
  return <Teacher testID={`half-${side}`} show={beat.show} marks={[{ kind: 'spot', at: 'knee', side, good: true }]} phase={phase} w={w} h={h} turns={false} label={say} />;
}
/** The words under the two pictures, or on their own. */
export function Sides({ lesson, got }: { lesson: Lesson; got: Got }) {
  const styles = useStyles(), list = bySide(lesson, got); if (!list) return null;
  return <View style={styles.sides}>{list.map((x) => <View key={x.side} accessible accessibilityLabel={`${x.side}, ${x.word}`} style={styles.side}><Txt role="meta" tone="soft">{x.side === 'left' ? 'Left' : 'Right'}</Txt><Txt role="bodyStrong" style={styles.center}>{x.word}</Txt></View>)}</View>;
}

/* ---------------- answering ---------------- */

export type Choice = { id: string; label: string };
const fits = (list: readonly Choice[], width: number, scale: number) => { const each = (width - size.gutter * 2 - space.s8 * (list.length - 1)) / list.length; return list.every((x) => wordsWide(x.label, scale, k.letter) + space.s12 * 2 <= each); };
/** A few large plain answers, side by side when the words fit. None of them looks like the right one. */
export function Choices({ list, value, onPick, label, testID }: { list: readonly Choice[]; value?: string; onPick: (id: string) => void; label: string; testID: string }) {
  const styles = useStyles(), { width, scale } = useLook(), row = fits(list, width, scale);
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={row ? styles.across : styles.down}>{list.map((x, i) => { const on = x.id === value; return <Tap key={x.id} role="radio" chosen={on} testID={`${testID}-${i}`} label={x.label} onPress={() => onPick(x.id)} down={styles.answerDown} style={[styles.answer, row && styles.fill, on && styles.answerOn]}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'} style={styles.center}>{x.label}</Txt></Tap>; })}</View>;
}
/** An answer that is a place on the body. `up` moves it from there toward the shoulder. */
export type Place = { id: string; label: string; at: Joint; side: Side; up?: number };
/** True when that many answers have room beside the body, clear of the back button and the curve. Otherwise they go under the question. */
export const tagsFit = (n: number, h: number) => n <= 2 || lastTag(n, h) >= k.head + k.tagsFrom;
const lastTag = (n: number, h: number) => h - k.curve - sizes.tag.minHeight / 2 - (n - 1) * (sizes.tag.minHeight + space.s8);
/** Answers tied to the body itself: one on each side, or one under the other beside it. */
export function BodyTags({ beat, places, value, onPick, box, label }: { beat: Beat; places: readonly Place[]; value?: string; onPick: (id: string) => void; box: { w: number; h: number; top: number; phase: number }; label: string }) {
  const styles = useStyles(), { c } = useLook(), { w, h, top, phase } = box, size1 = useSize(beat.show, w / h), spot = (at: Joint, side: Side) => spotIn(beat.show, phase, at, side, w, h, beat.face ?? 0, size1), edge = k.tagEdge + sizes.tag.minWidth, pair = places.length === 2;
  const dots = places.map((p) => { const a = spot(p.at, p.side), b = p.up ? spot('shoulder', p.side) : a, t = p.up ?? 0; return { ...p, x: a.x + (b.x - a.x) * t, y: top + a.y + (b.y - a.y) * t }; }), firstY = Math.min(...dots.map((p) => p.y)), pairY = top + Math.min(h * k.hangs, Math.max(k.tagHigh, dots.reduce((n, p) => n + p.y, 0) / dots.length - top - k.tagHigh));
  const tags = (pair ? [...dots].sort((a, b) => a.x - b.x) : dots).map((p, i) => ({ ...p, left: !pair || i === 0, tagY: pair ? pairY : Math.max(top + k.tagsFrom, Math.min(firstY, lastTag(dots.length, top + h + k.under))) + i * (sizes.tag.minHeight + space.s8) }));
  return <><Svg pointerEvents="none" width={w} height={top + h} style={StyleSheet.absoluteFill}>{tags.map((p) => { const on = value === p.id || value === 'same'; return [<Line key={`${p.id}-l`} x1={p.left ? edge : w - edge} y1={p.tagY} x2={p.x} y2={p.y} stroke={on ? c.action : c.ink} strokeWidth={k.lead2} />, <Circle key={`${p.id}-c`} cx={p.x} cy={p.y} r={k.dot + (on ? k.lead2 : 0)} fill={on ? c.action : c.panel} stroke={on ? c.panel : c.ink} strokeWidth={k.lead2} />]; })}</Svg>
    <View pointerEvents="box-none" accessibilityRole="radiogroup" accessibilityLabel={label} style={StyleSheet.absoluteFill}>{tags.map((p) => { const on = value === p.id; return <Tap key={p.id} role="radio" testID={`answer-${p.id}`} chosen={on} label={p.label} onPress={() => onPick(p.id)} style={[styles.tag, lift.low, { top: p.tagY - sizes.tag.minHeight / 2 }, p.left ? styles.tagLeft : styles.tagRight, on && styles.answerOn]}><Txt role="bodyStrong" maxFontSizeMultiplier={1.5} tone={on ? 'onAction' : 'ink'}>{p.label}</Txt></Tap>; })}</View></>;
}

/* ---------------- the page ---------------- */

/** The stage, the words under it, and the buttons that stay in reach. `turnOf` starts the page at its top again. */
export function Under({ stage, children, foot, onBack, onClose, turnOf, testID, backLabel = 'Back' }: { stage: ReactNode; children: ReactNode; foot?: ReactNode; onBack?: () => void; onClose?: () => void; turnOf: string; testID: string; backLabel?: string }) {
  const styles = useStyles(), { top, bottom, place } = useSpot(), ref = useRef<ScrollView>(null), [under, setUnder] = useState(false), words = useRef<number>(k.least), clock = top || size.target, cover = onBack || onClose ? clock + sizes.glass.height + space.s4 : clock - space.s8;
  useEffect(() => { ref.current?.scrollTo?.({ y: 0, animated: false }); setUnder(false); }, [turnOf]);
  return <View testID={testID} style={styles.page}>
    <ScrollView ref={ref} testID={`${testID}-scroll`} showsVerticalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => { const on = e.nativeEvent.contentOffset.y > words.current - cover; if (on !== under) setUnder(on); }} contentContainerStyle={{ paddingBottom: foot ? space.s16 : bottom }}>{stage}<View onLayout={(e) => { words.current = e.nativeEvent.layout.y; }} style={styles.body}>{children}</View></ScrollView>
    {under ? <View pointerEvents="none" style={[styles.clock, { height: cover }]} /> : null}
    {onBack ? <View style={[styles.corner, { top: clock, left: space.s12 }]}><Glass icon="chevron-left" label={backLabel} testID="back" onPress={onBack} /></View> : null}
    {onClose ? <View style={[styles.corner, { top: clock, right: space.s12 }]}><Glass icon="x" label="Close" testID="lesson-close" onPress={onClose} /></View> : null}
    {foot ? <View style={[styles.foot, { paddingBottom: place === 'cover' ? bottom : bottom - space.s12 }]}>{foot}</View> : null}
  </View>;
}
/** A quiet word to tap. */
export function Word({ label, onPress, testID, tone = 'soft', icon, on }: { label: string; onPress: () => void; testID: string; tone?: 'soft' | 'action' | 'care'; icon?: IconName; on?: boolean }) {
  const styles = useStyles(); return <Tap testID={testID} label={label} chosen={on} onPress={onPress} style={styles.word}>{icon ? <Icon name={icon} tone={tone} box={size.iconSmall} /> : null}<Txt role="bodyStrong" tone={tone} style={styles.shrink}>{label}</Txt></Tap>;
}
export function Words({ children }: { children: ReactNode }) { return <View style={useStyles().words}>{children}</View>; }
/** What was said so far, tied together from the answer down. The newest is large, and a tap on an older one shows it on the person again. */
export function Thread({ said, lines, on, onShow, only }: { /** What they noticed, where it all starts. */ said: string | null; lines: readonly { key: string; text: string }[]; on: string; onShow: (key: string) => void; /** Small screens keep to one line at a time. */ only?: boolean }) {
  const styles = useStyles(), all = [...(said ? [{ key: 'said', text: said }] : []), ...lines], list = only ? all.slice(-1) : all;
  return <View style={styles.thread} accessibilityLiveRegion="polite">{list.map((x, i) => { const last = i === list.length - 1, lit = x.key === on, own = x.key === 'said';
    return <Arrive key={x.key} fast rise={last && i ? 14 : 0}><Tap testID={`line-${x.key}`} label={x.text} hint={last ? undefined : 'Shows it again'} onPress={() => onShow(x.key)} style={styles.threadRow}>
      {only ? null : <View style={styles.rail}><View style={[styles.railLine, !i && styles.railTop, last && styles.railEnd]} /><View style={[styles.knot, last ? styles.knotLast : styles.knotOld, own && styles.knotOwn, lit && styles.knotLit]} /></View>}
      <Txt role={last ? 'sectionTitle' : own ? 'bodyStrong' : 'body'} tone={last || own ? 'ink' : lit ? 'action' : 'soft'} style={styles.threadWords}>{x.text}</Txt></Tap></Arrive>; })}</View>;
}

export const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  stage: { overflow: 'hidden', backgroundColor: c.stage }, fill: { flex: 1 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' as const }, pair: { flexDirection: 'row' },
  sides: { flexDirection: 'row' }, side: { flex: 1, alignItems: 'center' },
  across: { flexDirection: 'row', gap: space.s8 }, down: { gap: space.s8 }, answer: { ...sizes.answer, backgroundColor: c.chosen, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s12, paddingVertical: space.s8 }, answerDown: { backgroundColor: c.quietDown }, answerOn: { backgroundColor: c.action },
  tagLeft: { left: k.tagEdge }, tagRight: { right: k.tagEdge }, tag: { position: 'absolute', ...sizes.tag, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s16 },
  page: { flex: 1, backgroundColor: c.page }, body: { paddingHorizontal: size.gutter, paddingTop: space.s4, gap: space.s16 }, clock: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: c.page }, corner: { position: 'absolute' }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s8, backgroundColor: c.page },
  word: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s4, paddingHorizontal: space.s8 }, words: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: narrow ? space.s2 : space.s16 },
  thread: {}, threadRow: { flexDirection: 'row', gap: space.s12, minHeight: size.buttonSmall }, threadWords: { flex: 1, paddingBottom: roomy ? space.s12 : space.s16 }, rail: { ...sizes.rail, alignItems: 'center' }, railLine: { position: 'absolute', top: 0, bottom: 0, ...sizes.thread, backgroundColor: c.line }, railTop: { top: space.s12 }, railEnd: { bottom: undefined, height: space.s12 },
  knot: { ...sizes.knot, marginTop: space.s8 - space.s2, backgroundColor: c.line }, knotOld: {}, knotLast: { marginTop: space.s8 }, knotOwn: { backgroundColor: c.action }, knotLit: { backgroundColor: c.action },
}));
