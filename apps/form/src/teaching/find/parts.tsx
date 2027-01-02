// The pieces of this version: the person who tries it with you, answers you tap on the body or beside it, what your two sides did next to
// each other, and a page that every moment lays out in its own way.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { Glass, Ground } from '../../daylight/open/Mat';
import { lift, rich } from '../../daylight/shared/tokens';
import { Icon, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook, wordsWide } from '../../whole/look';
import { useShowing, useSpot } from '../../whole/place';
import type { Beat, Lesson } from '../core/lessons';
import { clipOf } from '../figure/clips';
import { useSize } from '../figure/size';
import { spotIn, Teacher, type Joint, type Side } from '../figure/Teacher';
import { phaseFor } from './moves';
import { k, sizes } from './tokens';
import { bySide, reached, reachOf, secondsOf, shareAt, tryFor, type Got, type Turn } from './tries';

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

export type FigureProps = { w: number; h: number; beat: Beat; mode: Mode; tell?: (now: Told) => void; label?: string; /** Goes close to the place the moment is about. */ close?: boolean; turns?: boolean; /** A ring that fills as the time goes. */ ringed?: boolean; round?: boolean; testID?: string; children?: (box: { w: number; h: number; top: number; phase: number }) => ReactNode };
/** The person in a box of any size, with a plain round shape behind them when there is room for one. */
export function Figure({ w, h, beat, mode, tell, label, close, turns, ringed, round, testID = 'stage', children }: FigureProps) {
  const { c } = useLook(), { phase, ring } = usePhase(beat, mode, tell), r = Math.min(w * k.discWide, h * k.disc), all = 2 * Math.PI * r, mid = { cx: w / 2, cy: h / 2, r, fill: 'none', strokeWidth: k.ring };
  return <View testID={testID} style={{ width: w, height: h }}>
    {round || ringed ? <Svg pointerEvents="none" aria-hidden width={w} height={h} style={StyleSheet.absoluteFill}><Circle {...mid} fill={c.panel} fillOpacity={0.6} strokeWidth={0} />{ringed ? <><Circle {...mid} stroke={c.panel} /><Circle {...mid} stroke={c.action} strokeLinecap="round" strokeDasharray={`${all * ring} ${all}`} transform={`rotate(-90 ${w / 2} ${h / 2})`} /></> : null}</Svg> : null}
    <Teacher show={beat.show} marks={beat.marks} face={beat.face} near={close ? beat.near : null} warm={beat.warm} phase={phase} w={w} h={h} turns={turns} label={label} />
    {children ? <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>{children({ w, h, top: 0, phase })}</View> : null}
  </View>;
}
/** Takes the height that is left on a page, and says how much that is. */
export function Fill({ least = k.least, style, children }: { least?: number; style?: StyleProp<ViewStyle>; children: (h: number) => ReactNode }) {
  const styles = useStyles(), [h, setH] = useState(least);
  return <View onLayout={(e) => { const now = Math.floor(e.nativeEvent.layout.height); if (now >= least && Math.abs(now - h) > 1) setH(now); }} style={[styles.rest, { flexBasis: least, minHeight: least }, style]}><View style={StyleSheet.absoluteFill}>{children(h)}</View></View>;
}
/** Both sides next to each other, each one as far as it went. The same picture, the same size and the same color for both. */
export function Both({ w, h, lesson, got, said }: { w: number; h: number; lesson: Lesson; got: Got; /** Says under each one what it did. */ said?: boolean }) {
  const styles = useStyles(), { short, roomy } = useLook(), list = bySide(lesson, got) ?? [];
  return <View testID="both-sides" style={styles.pair}>{list.map((x) => <View key={`${x.side}-${x.id}`} style={styles.side}><Half lesson={lesson} side={x.side} id={x.id} w={w / 2} h={h} say={`${x.side === 'left' ? 'Left' : 'Right'}. ${x.word}`} />{said ? <View accessible accessibilityLabel={`${x.side}, ${x.word}`} style={styles.side}><Txt tone="soft">{x.side === 'left' ? 'Left' : 'Right'}</Txt><Txt role={short || roomy ? 'bodyStrong' : 'sectionTitle'} style={styles.center}>{x.word}</Txt></View> : null}</View>)}</View>;
}
function Half({ lesson, side, id, w, h, say }: { lesson: Lesson; side: Side; id?: string; w: number; h: number; say: string }) {
  const beat = tryFor(lesson, side, false), { phase } = usePhase(beat, { is: 'holds', share: id ? reached[id] ?? 0 : 0, side });
  return <Teacher testID={`half-${side}`} show={beat.show} marks={[{ kind: 'spot', at: 'knee', side, good: true }]} phase={phase} w={w} h={h} turns={false} label={say} />;
}

/* ---------------- answering ---------------- */

export type Choice = { id: string; label: string };
const fits = (list: readonly Choice[], width: number, scale: number) => { const each = (width - size.gutter * 2 - space.s8 * (list.length - 1)) / list.length; return list.every((x) => wordsWide(x.label, scale, k.letter) + space.s12 * 2 <= each); };
/** A few large plain answers, side by side when the words fit. None of them looks like the right one. */
export function Choices({ list, value, onPick, label, testID, stacked, onSky, folds }: { /** Two beside each other and the rest below, on a narrow phone. */ folds?: boolean; list: readonly Choice[]; value?: string; onPick: (id: string) => void; label: string; testID: string; /** Always one under the other. */ stacked?: boolean; /** White, for standing on color. */ onSky?: boolean }) {
  const styles = useStyles(), { width, scale } = useLook(), row = !stacked && fits(list, width, scale), fold = !!folds && !row && fits(list.slice(0, 2), width, scale);
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={row || fold ? styles.across : styles.down}>{list.map((x, i) => { const on = x.id === value; return <Tap key={x.id} role="radio" chosen={on} testID={`${testID}-${i}`} label={x.label} onPress={() => onPick(x.id)} down={styles.answerDown} style={[styles.answer, row && styles.fill, fold && styles.half, onSky && styles.onSky, on && styles.answerOn]}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'} style={styles.center}>{x.label}</Txt></Tap>; })}</View>;
}
/** An answer that is a place on the body. `up` moves it from there toward the shoulder. */
export type Place = { id: string; label: string; at: Joint; side: Side; up?: number };
/** Answers tied to the body itself: one on each side, or one under the other beside it. */
export function BodyTags({ beat, places, value, onPick, box, label }: { beat: Beat; places: readonly Place[]; value?: string; onPick: (id: string) => void; box: { w: number; h: number; top: number; phase: number }; label: string }) {
  const styles = useStyles(), { c } = useLook(), { w, h, top, phase } = box, size1 = useSize(beat.show, w / h), spot = (at: Joint, side: Side) => spotIn(beat.show, phase, at, side, w, h, beat.face ?? 0, size1), edge = k.tagEdge + sizes.tag.minWidth, pair = places.length === 2;
  const dots = places.map((p) => { const a = spot(p.at, p.side), b = p.up ? spot('shoulder', p.side) : a, t = p.up ?? 0; return { ...p, x: a.x + (b.x - a.x) * t, y: top + a.y + (b.y - a.y) * t }; }), firstY = Math.min(...dots.map((p) => p.y)), pairY = top + Math.min(h * k.hangs, Math.max(k.tagHigh, dots.reduce((n, p) => n + p.y, 0) / dots.length - top - k.tagHigh));
  const tags = (pair ? [...dots].sort((a, b) => a.x - b.x) : dots).map((p, i) => ({ ...p, left: !pair || i === 0, tagY: pair ? pairY : Math.max(top + k.tagsFrom, Math.min(firstY, top + h - sizes.tag.minHeight / 2 - (dots.length - 1) * (sizes.tag.minHeight + space.s8))) + i * (sizes.tag.minHeight + space.s8) }));
  return <><Svg pointerEvents="none" width={w} height={top + h} style={StyleSheet.absoluteFill}>{tags.map((p) => { const on = value === p.id || value === 'same'; return [<Line key={`${p.id}-l`} x1={p.left ? edge : w - edge} y1={p.tagY} x2={p.x} y2={p.y} stroke={on ? c.action : c.ink} strokeWidth={k.lead2} />, <Circle key={`${p.id}-c`} cx={p.x} cy={p.y} r={k.dot + (on ? k.lead2 : 0)} fill={on ? c.action : c.panel} stroke={on ? c.panel : c.ink} strokeWidth={k.lead2} />]; })}</Svg>
    <View pointerEvents="box-none" accessibilityRole="radiogroup" accessibilityLabel={label} style={StyleSheet.absoluteFill}>{tags.map((p) => { const on = value === p.id; return <Tap key={p.id} role="radio" testID={`answer-${p.id}`} chosen={on} label={p.label} onPress={() => onPick(p.id)} style={[styles.tag, lift.low, { top: p.tagY - sizes.tag.minHeight / 2 }, p.left ? styles.tagLeft : styles.tagRight, on && styles.answerOn]}><Txt role="bodyStrong" maxFontSizeMultiplier={1.5} tone={on ? 'onAction' : 'ink'}>{p.label}</Txt></Tap>; })}</View></>;
}

/* ---------------- the page ---------------- */

/** One screen: the two round buttons, the moment itself, and what stays in reach. The moment fills the height that is left and scrolls only when it has to. */
export function Page({ children, foot, head, onBack, onClose, turnOf, testID, backLabel = 'Back', look = 'paper', behind }: { /** Color behind the top of the page. */ behind?: ReactNode; children: ReactNode; foot?: ReactNode; /** Stands between the two buttons. */ head?: ReactNode; onBack?: () => void; onClose?: () => void; /** Starts at the top again when this changes. */ turnOf: string; testID: string; backLabel?: string; look?: 'paper' | 'sky' | 'leaf' }) {
  const styles = useStyles(), { top, bottom, place } = useSpot(), { width, height } = useWindowDimensions(), ref = useRef<ScrollView>(null);
  useEffect(() => { ref.current?.scrollTo?.({ y: 0, animated: false }); }, [turnOf]);
  return <View testID={testID} style={[styles.page, look === 'leaf' ? styles.leaf : null]}>{look === 'sky' ? <Ground w={width} h={height} /> : null}{behind}
    <View style={[styles.head, { paddingTop: top || size.target }]}>{onBack ? <View style={[sizes.glass, lift.low]}><Glass icon="chevron-left" label={backLabel} testID="back" onPress={onBack} /></View> : <View style={sizes.glass} />}<View style={styles.middle}>{head}</View>{onClose ? <View style={[sizes.glass, lift.low]}><Glass icon="x" label="Close" testID="lesson-close" onPress={onClose} /></View> : <View style={sizes.glass} />}</View>
    <ScrollView ref={ref} testID={`${testID}-scroll`} showsVerticalScrollIndicator={false} style={styles.fill} contentContainerStyle={[styles.body, { paddingBottom: foot ? space.s8 : bottom }]}>{children}</ScrollView>
    {foot ? <View style={[styles.foot, { paddingBottom: place === 'cover' ? bottom : bottom - space.s12 }]}>{foot}</View> : null}
  </View>;
}
/** How far through the explanation someone is. */
export function Along({ at, of }: { at: number; of: number }) {
  const styles = useStyles(); return <View accessible accessibilityLabel={`${at} of ${of}`} style={styles.along}>{Array.from({ length: of }, (_, i) => <View key={i} style={[styles.bit, i < at && styles.bitOn]} />)}</View>;
}
/** A quiet word to tap. */
export function Word({ label, onPress, testID, tone = 'soft', icon, on }: { label: string; onPress: () => void; testID: string; tone?: 'soft' | 'action' | 'care'; icon?: IconName; on?: boolean }) {
  const styles = useStyles(); return <Tap testID={testID} label={label} chosen={on} onPress={onPress} style={styles.word}>{icon ? <Icon name={icon} tone={tone} box={size.iconSmall} /> : null}<Txt role="bodyStrong" tone={tone} style={styles.shrink}>{label}</Txt></Tap>;
}
export function Words({ children }: { children: ReactNode }) { return <View style={useStyles().words}>{children}</View>; }

export const useStyles = makeStyles(({ c, narrow, short }) => ({
  fill: { flex: 1 }, rest: { flexGrow: 1, flexShrink: 0 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' as const }, pair: { flexDirection: 'row' }, side: { flex: 1, alignItems: 'center' },
  across: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, half: { flexGrow: 1, flexBasis: '40%' }, down: { gap: space.s8 }, answer: { ...sizes.answer, backgroundColor: c.chosen, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s12, paddingVertical: space.s8 }, onSky: { backgroundColor: c.panel }, answerDown: { backgroundColor: c.quietDown }, answerOn: { backgroundColor: c.action },
  tagLeft: { left: k.tagEdge }, tagRight: { right: k.tagEdge }, tag: { position: 'absolute', ...sizes.tag, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s16 },
  page: { flex: 1, backgroundColor: c.page, overflow: 'hidden' }, leaf: { backgroundColor: rich.wash.leafDeep }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s12, paddingBottom: space.s8 }, middle: { flex: 1, minWidth: 0, alignItems: 'center' }, body: { flexGrow: 1, paddingHorizontal: size.gutter, gap: short ? space.s12 : space.s16 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s8 },
  along: { flexDirection: 'row', gap: space.s4, width: '100%', maxWidth: k.along }, bit: { ...sizes.bit, flex: 1, backgroundColor: c.line }, bitOn: { backgroundColor: c.action },
  word: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s4, paddingHorizontal: space.s8 }, words: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: narrow ? space.s2 : space.s16 },
}));
