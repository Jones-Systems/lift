// What Quiet pages is made of: large serif words, thin lines with one heavier piece on them, words that act, and pages that slide.
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Animated, Easing, PanResponder, ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { Muscle } from '../../movements/contract';
import { muscles } from '../../movements/data/muscles';
import { movementById } from '../../movements/data/movements';
import { TextScaleOverride } from '../../variants/a/theme';
import { perSide, plural, sayAmount, sayLoad, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { SetGoal } from '../../whole/core/types';
import { Icon, Tap, Txt, type IconName, type TxtProps } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { working } from '../shared/tokens';
import { clear, clears, fade, gutter, gutterNarrow, hair, k, line, paper, rail, shape, type, type TypeId, tintOf } from './tokens';

/** The color at the top of this part of the app. */
export const PaperContext = createContext<string>(paper.today);
export const usePaper = () => ({ backgroundColor: useContext(PaperContext) });
/** That color over a whole page, clearing to white. Goes first in the page. */
export function Ground({ tone }: { tone?: string }) {
  const { c } = useLook(), here = useContext(PaperContext), on = tone ?? here, id = `ground-${useId().replace(/\W/g, '')}`;
  return <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}><Svg width="100%" height="100%"><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset={clears.from} stopColor={on} /><Stop offset={clears.to} stopColor={c.panel} /></LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg></View>;
}
export const useGutter = () => (useLook().narrow ? gutterNarrow : gutter);

/* ---------------- words ---------------- */

/** Large serif type. It grows with the text size, up to `cap`. */
export function Serif({ as, style, cap = 1.45, ...rest }: Omit<TxtProps, 'role'> & { as: TypeId; cap?: number }) {
  const { scale } = useLook(), by = Math.min(scale, cap), t = type[as], own: TextStyle = { fontSize: t.fontSize * by, lineHeight: t.lineHeight * by, letterSpacing: t.letterSpacing };
  return <TextScaleOverride fontScale={1}><Txt role="sectionTitle" {...rest} style={[own, rest.digits && lining, style]} /></TextScaleOverride>;
}
const lining: TextStyle = { fontVariant: ['lining-nums', 'tabular-nums'] };
/** Keeps what it holds from growing past a point. */
export function Steady({ to = 1.4, children }: { to?: number; children: ReactNode }) { const { scale } = useLook(); return <TextScaleOverride fontScale={Math.min(scale, to)}>{children}</TextScaleOverride>; }
/** A word that does something, on a soft wash of its own color. */
export function Link({ label, onPress, testID, tone = 'action', spoken, icon, disabled, style }: { label: string; onPress: () => void; testID?: string; tone?: 'action' | 'stop' | 'ink' | 'care'; spoken?: string; icon?: IconName; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles(), { c } = useLook();
  return <Tap testID={testID} label={spoken ?? label} onPress={onPress} disabled={disabled} style={[styles.link, disabled && styles.off, style]}><View style={[styles.linkWords, { backgroundColor: tintOf(c[tone]) }]}>{icon ? <Icon name={icon} tone={tone} box={k.tick} /> : null}<Steady to={1.45}><Txt role="bodyStrong" tone={tone} style={styles.shrink}>{label}</Txt></Steady></View></Tap>;
}
export const Links = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[useStyles().links, style]}>{children}</View>;
/** The one full button of a page. */
export function Act({ label, onPress, testID, kind = 'main', spoken, disabled, fill, style }: { label: string; onPress?: () => void; testID?: string; kind?: 'main' | 'line' | 'stop'; spoken?: string; disabled?: boolean; fill?: boolean; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <Tap testID={testID} label={spoken ?? label} onPress={onPress} disabled={disabled} down={kind === 'main' ? styles.actDown : styles.press} style={[styles.act, kind === 'line' && styles.actLine, kind === 'stop' && styles.actStop, fill && styles.fill, disabled && styles.off, style]}><Steady to={1.5}><Txt role="button" tone={kind === 'main' ? 'onAction' : kind === 'stop' ? 'stop' : 'ink'} style={styles.mid}>{label}</Txt></Steady></Tap>;
}

/* ---------------- the line ---------------- */

export const Rule = ({ ink, style }: { /** Starts or ends a part of the page. */ ink?: boolean; style?: StyleProp<ViewStyle> }) => <View style={[useStyles().rule, ink && useStyles().ruleInk, style]} />;
/** Words on a thin line. The heavier piece sits by the one that is on, and slides there. */
export function Words<T extends string>({ options, value, onChange, label, testID, above, serif, even, ids, most, tight, broad, fits, style }: {
  options: readonly { id: T; label: string }[]; value: T | null; onChange: (id: T) => void; label: string; testID?: string; /** The line runs over the words, at the foot of a page. */ above?: boolean; serif?: boolean; /** Spread over the whole line. */ even?: boolean; /** Test ids of their own. */ ids?: (id: T) => string; /** The most its words grow with the text size. */ most?: number; /** Closer together on a small phone. */ tight?: boolean; /** Room for a finger around very short words. */ broad?: boolean; /** All of them always show: the words get smaller before any is cut off. */ fits?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles(), { calm, narrow } = useLook(), [spots, setSpots] = useState<Record<string, { x: number; w: number }>>({}), at = value === null ? undefined : spots[value], [x] = useState(() => new Animated.Value(0)), [w] = useState(() => new Animated.Value(0)), placed = useRef(false), strip = useRef<ScrollView>(null), wide = useRef(0), names = options.map((o) => o.label).join(), [small, setSmall] = useState({ names, by: 1 }), by = small.names === names ? small.by : 1, size = most ?? (narrow ? 1.25 : 1.4), { scale } = useLook();
  const full = useRef(0), measured = (w: number) => { full.current = w; if (fits && wide.current && w > wide.current + 1 && by > 0.62) setSmall({ names, by: Math.max(0.62, by * (wide.current / w) * 0.985) }); };
  useEffect(() => {
    if (!at) return undefined; const quick = !placed.current || calm; placed.current = true; if (wide.current && at.x + at.w > wide.current) strip.current?.scrollTo({ x: at.x - space.s24, animated: !calm }); else strip.current?.scrollTo({ x: 0, animated: !calm });
    const to = (v: Animated.Value, n: number) => Animated.timing(v, { toValue: n, duration: quick ? 1 : k.settle, easing: Easing.out(Easing.cubic), useNativeDriver: false }), run = Animated.parallel([to(x, at.x), to(w, at.w)]); run.start(); return () => run.stop();
  }, [at?.x, at?.w, calm, x, w]); // eslint-disable-line react-hooks/exhaustive-deps
  return <View style={style}><View style={[styles.wordRule, above ? styles.atTop : styles.atBottom]} />
    <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" onLayout={(e) => { wide.current = e.nativeEvent.layout.width; if (full.current) measured(full.current); }} onContentSizeChange={measured} style={styles.noGrow} contentContainerStyle={[styles.words, tight && styles.tight, even && styles.even]} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map((o) => { const on = o.id === value; return <View key={o.id} onLayout={(e) => { const { x: left, width } = e.nativeEvent.layout; setSpots((was) => (was[o.id]?.x === left && was[o.id]?.w === width ? was : { ...was, [o.id]: { x: left, w: width } })); }}>
        <Tap role="tab" chosen={on} label={o.label} testID={ids ? ids(o.id) : testID ? `${testID}-${o.id}` : undefined} onPress={() => onChange(o.id)} style={[styles.word, broad && styles.broad]}>{serif ? <Serif as="name" cap={Math.min(scale, narrow ? 1.25 : 1.4) * by} tone={on ? 'ink' : 'soft'}>{o.label}</Serif> : <Steady to={Math.min(scale, size) * by}><Txt role="bodyStrong" tone={on ? 'ink' : 'soft'}>{o.label}</Txt></Steady>}</Tap></View>; })}
      <Animated.View pointerEvents="none" style={[styles.piece, above ? styles.atTop : styles.atBottom, { left: x, width: w }]} />
    </ScrollView></View>;
}
/** A thin line with part of it heavy: how far along something is. */
export function Along({ part, tone = 'ink', style }: { part: number; tone?: 'ink' | 'action'; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles(), { c } = useLook();
  return <View aria-hidden style={[styles.along, style]}><View style={styles.alongThin} /><View style={[styles.alongOn, { backgroundColor: c[tone], width: `${Math.max(0, Math.min(1, part)) * 100}%` }]} /></View>;
}

/* ---------------- pages ---------------- */

/** Pages side by side that follow the finger. `x` says where it is, in pages, all the way through. */
export function Slides({ at, onAt, width, pages, x, testID, still }: { at: number; onAt: (i: number) => void; width: number; pages: readonly { id: string; body: ReactNode }[]; x?: Animated.Value; testID?: string; /** Held, while something lies over it. */ still?: boolean }) {
  const styles = useStyles(), { calm } = useLook(), strip = useRef<ScrollView>(null), settle = useRef<ReturnType<typeof setTimeout> | null>(null), going = useRef<{ to: number; until: number } | null>(null), here = useRef(at), first = useRef(true), ids = pages.map((p) => p.id).join(), was = useRef(ids), now = useRef(at); now.current = at;
  useEffect(() => {
    const changed = was.current !== ids; was.current = ids; const jump = first.current || calm || changed; if (Math.abs(here.current - at) > 0.02) going.current = { to: at, until: Date.now() + 1200 }; first.current = false;
    strip.current?.scrollTo({ x: at * width, animated: !jump }); if (jump) { here.current = at; x?.setValue(at); }
  }, [at, width, calm, ids, x]);
  useEffect(() => () => { if (settle.current) clearTimeout(settle.current); }, []);
  const moved = (to: number) => { const near = to / Math.max(1, width), way = going.current; here.current = near; x?.setValue(near); if (settle.current) clearTimeout(settle.current); if (way && Date.now() < way.until) { if (Math.abs(near - way.to) < 0.04) going.current = null; return; } settle.current = setTimeout(() => { const i = Math.round(near); if (Math.abs(near - i) < 0.04 && i !== now.current && i < pages.length) onAt(i); }, 90); };
  return <ScrollView ref={strip} testID={testID} horizontal pagingEnabled scrollEnabled={!still} showsHorizontalScrollIndicator={false} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" onTouchStart={() => { going.current = null; }} onScroll={(e) => moved(e.nativeEvent.contentOffset.x)} style={styles.all} contentContainerStyle={{ width: width * pages.length }}>
    {pages.map((p, i) => <View key={p.id} aria-hidden={i !== at} accessibilityElementsHidden={i !== at} importantForAccessibility={i === at ? 'auto' : 'no-hide-descendants'} style={[styles.page, { width }]}>{p.body}</View>)}</ScrollView>;
}
/** A sideways slide over anything: -1 is back, 1 is on. What it holds follows the finger a little. */
export function Swipe({ onSwipe, children, style, testID }: { onSwipe: (way: -1 | 1) => void; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const act = useRef(onSwipe); act.current = onSwipe; const [x] = useState(() => new Animated.Value(0)), { calm } = useLook(), still = useRef(calm); still.current = calm;
  const pan = useMemo(() => { const rest = () => Animated.timing(x, { toValue: 0, duration: k.settle, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); return PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > k.slack && Math.abs(g.dx) > Math.abs(g.dy) * 1.3, onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => { if (!still.current) x.setValue(g.dx * 0.35); }, onPanResponderTerminate: rest,
    onPanResponderRelease: (_, g) => { rest(); if (Math.abs(g.dx) > k.slide || Math.abs(g.vx) > k.flick) act.current(g.dx < 0 ? 1 : -1); },
  }); }, [x]);
  return <View testID={testID} {...pan.panHandlers} style={style}><Animated.View style={{ transform: [{ translateX: x }] }}>{children}</Animated.View></View>;
}
export type Reveal = { page: RefObject<ScrollView | null>; onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void; /** Brings something into view, and only moves the page when it has to. */ show: (node: View | null) => void };
export function useReveal(): Reveal {
  const page = useRef<ScrollView>(null), y = useRef(0), { height } = useWindowDimensions(), { top, bottom } = useSpot(), { calm } = useLook();
  return { page, onScroll: (e) => { y.current = e.nativeEvent.contentOffset.y; }, show: (node) => { const inner = (page.current as unknown as { getInnerViewRef?: () => unknown } | null)?.getInnerViewRef?.(); if (!node || !inner) return; node.measureLayout?.(inner as never, (_x, at, _w, h) => { if (at + h > y.current + height - bottom || at < y.current + top) page.current?.scrollTo({ /* Right under the clock's cover, so nothing of the line before it shows. */ y: Math.max(0, at - top + space.s4), animated: !calm }); }); } };
}
/** A scrolling page: its title large, the way back as a word, and room for what stays at the foot. */
export function Leaf({ title, kicker, right, children, footer, testID, head, flush, page }: { title?: string; /** A short line under the title. */ kicker?: string; right?: ReactNode; children: ReactNode; /** Stays in reach over the line of words. */ footer?: ReactNode; testID?: string; /** In place of the title. */ head?: ReactNode; /** No space between its parts. */ flush?: boolean; /** The page itself, to scroll it. */ page?: Reveal }) {
  const styles = useStyles(), spot = useSpot(), { back } = useForm(), edge = useGutter(), { short } = useLook(), ground = usePaper();
  return <View testID={testID} style={styles.leaf}><Ground />
    <ScrollView ref={page?.page} onScroll={page?.onScroll} scrollEventThrottle={32} testID={testID ? `${testID}-scroll` : undefined} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: spot.top, paddingBottom: footer ? space.s24 : spot.bottom + space.s24 }}>
      <View style={{ paddingHorizontal: edge }}>{spot.canBack ? <View style={styles.backLine}><BackWord onPress={back} />{title || head ? null : right}</View> : null}
        {head ?? (title ? <View style={styles.titleLine}><Serif as={short ? 'titleShort' : 'title'} accessibilityRole="header" style={styles.grow}>{title}</Serif>{right}</View> : null)}
        {kicker ? <Txt tone="soft" style={styles.kicker}>{kicker}</Txt> : null}</View>
      <View style={[{ paddingHorizontal: edge }, styles.body, flush && styles.flush]}>{children}</View></ScrollView>
    <View pointerEvents="none" style={[styles.clock, ground, { height: spot.top - space.s4 }]} />
    {footer ? <View style={[styles.footer, { paddingHorizontal: edge, paddingBottom: spot.bottom + space.s8 }]}>{footer}</View> : null}</View>;
}
export const BackWord = ({ onPress, label = 'Back' }: { onPress: () => void; label?: string }) => { const styles = useStyles(); return <Tap testID="back" label="Back" onPress={onPress} style={styles.back}><Icon name="chevron-left" box={k.tick} /><Steady><Txt role="bodyStrong">{label}</Txt></Steady></Tap>; };
/** A part of a page: an ink line, its name, and what belongs to it. */
export function Part({ title, right, children, testID }: { title?: string; right?: ReactNode; children: ReactNode; testID?: string }) {
  const styles = useStyles();
  return <View testID={testID} style={styles.part}>{title ? <><Rule ink /><View style={styles.partHead}><Txt role="sectionTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt>{right}</View></> : null}{children}</View>;
}
/** One line of a list, with a thin line under it. */
export function Row({ title, sub, right, left, onPress, testID, open, serif = true, last, tone, chosen, role, spoken, care }: { title: string; sub?: string; right?: ReactNode; left?: ReactNode; onPress?: () => void; testID?: string; open?: boolean; serif?: boolean; last?: boolean; tone?: 'stop' | 'care'; chosen?: boolean; role?: 'radio' | 'checkbox' | 'button'; spoken?: string; /** The line under it asks for care. */ care?: boolean }) {
  const styles = useStyles(), { roomy } = useLook(), end = typeof right === 'string' ? <Txt role="meta" tone="soft" digits style={roomy ? undefined : styles.end}>{right}</Txt> : right;
  const inside = <>{left}<View style={styles.grow}>{serif ? <Serif as="name" tone={tone}>{title}</Serif> : <Txt role="bodyStrong" tone={tone}>{title}</Txt>}{sub ? <Txt role="meta" tone={care ? 'care' : 'soft'}>{sub}</Txt> : null}{roomy && typeof right === 'string' ? end : null}</View>{roomy && typeof right === 'string' ? null : end}{chosen !== undefined ? <View style={[styles.pickMark, chosen && styles.pickOn]}>{chosen ? <Icon name="check" tone="onAction" box={k.tick - space.s4} /> : null}</View> : open !== undefined ? <Icon name={open ? 'chevron-up' : 'chevron-down'} tone="soft" box={k.tick} /> : onPress ? <Icon name="chevron-right" tone="soft" box={k.tick} /> : null}</>;
  return <View style={last ? undefined : styles.under}>{onPress ? <Tap testID={testID} role={role} label={spoken ?? [title, sub, typeof right === 'string' ? right : ''].filter(Boolean).join(', ')} open={open} chosen={chosen} onPress={onPress} style={styles.row}>{inside}</Tap> : <View testID={testID} style={styles.row}>{inside}</View>}</View>;
}

/* ---------------- facts, typeset ---------------- */

/** "Front thighs, glutes" */
export const partsOf = (id: string, most = 2) => { const words = (movementById[id]?.main ?? []).slice(0, most).map((m) => muscles[m].short.toLowerCase()).join(', '); return words.charAt(0).toUpperCase() + words.slice(1); };
export const sides = (id: string) => (perSide(id) ? 'each side' : '');
/** Sets in columns, as a table in a book: Set 1   10 reps   25 lb. */
export function SetTable({ id, sets, done, onPick, picked, testID }: { id: string; sets: readonly SetGoal[]; /** How many carry a check. */ done?: number; onPick?: (i: number) => void; picked?: number; testID?: string }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), units = s.profile.units;
  return <View>{sets.map((x, i) => { const inside = <><Txt role="meta" tone="soft" digits style={roomy ? undefined : styles.setName}>{`Set ${i + 1}`}</Txt><Txt role={i === picked ? 'bodyStrong' : 'body'} digits style={roomy ? styles.loose : styles.grow}>{[sayAmount(x), sides(id)].filter(Boolean).join(' ')}</Txt><Txt role={i === picked ? 'bodyStrong' : 'body'} digits>{sayLoad(x, id, units)}</Txt>{done !== undefined && i < done ? <Icon name="check" tone="action" box={k.tick} /> : null}</>, name = `Set ${i + 1}, ${saySet(x, id, units)}`;
    return onPick ? <Tap key={i} testID={testID ? `${testID}-${i + 1}` : undefined} label={name} chosen={i === picked} onPress={() => onPick(i)} style={[styles.setRow, styles.setTap, i === sets.length - 1 && styles.setLast, i === picked && styles.setOn]}>{inside}</Tap> : <View key={i} accessible accessibilityLabel={name} style={styles.setRow}>{inside}</View>; })}</View>;
}
/** "25 to 30 lb" */
function loadsLine(sets: readonly SetGoal[], id: string, units: 'lb' | 'kg') { const loads = sets.map((x) => x.load ?? 0).filter(Boolean), low = Math.min(...loads), high = Math.max(...loads); return !loads.length ? '' : low === high ? sayLoad({ load: high }, id, units) : `${sayLoad({ load: low }, id, units).split(' ')[0]} to ${sayLoad({ load: high }, id, units)}`; }
/** "3 sets, 25 to 30 lb" */
export const setsShort = (sets: readonly SetGoal[], id: string, units: 'lb' | 'kg') => [plural(sets.length, 'set'), loadsLine(sets, id, units)].filter(Boolean).join(', ');
/** "10, 8, 8 reps at 25 to 30 lb" */
export function setsLine(sets: readonly SetGoal[], id: string, units: 'lb' | 'kg') {
  const timed = sets[0]?.secs !== undefined, amounts = sets.map((x) => x.secs ?? x.reps ?? 0), load = loadsLine(sets, id, units), unit = timed ? 'sec' : 'reps', same = amounts.every((n) => n === amounts[0]);
  const many = `${same ? `${sets.length} x ${amounts[0]}` : amounts.join(', ')} ${unit}`;
  return load ? `${many} at ${load}` : many;
}
/** What a movement works: red for the muscles that do the most, blue for those that help. The same colors are on the person. */
export function Works({ id, most = 2, helps = most }: { id: string; most?: number; /** How many of the ones that help. */ helps?: number }) {
  const styles = useStyles(), item = movementById[id], help = (item?.also ?? []).slice(0, helps); if (!item) return null;
  const line = (words: string, color: string, say: string) => <View key={say} accessible accessibilityLabel={`${words} ${say}`} style={styles.works}><View style={[styles.dot, { backgroundColor: color }]} /><Txt style={styles.shrink}>{words}</Txt></View>, names = (list: readonly Muscle[]) => { const words = list.map((m) => muscles[m].short.toLowerCase()).join(', '); return words.charAt(0).toUpperCase() + words.slice(1); };
  return <View style={styles.worksBoth}>{line(names(item.main.slice(0, most)), working.main[1], 'do most of the work')}{help.length ? line(`${names(help)} help`, working.help[1], '') : null}</View>;
}
/** Words that slide into place from the side. They can be read from the first moment. */
export function Enter({ from, children, style }: { from: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useLook(), [at] = useState(() => new Animated.Value(calm ? 1 : 0)), [start] = useState(from);
  useEffect(() => { if (calm) { at.setValue(1); return undefined; } const run = Animated.timing(at, { toValue: 1, duration: k.settle, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm]);
  return <Animated.View style={[style, { opacity: at.interpolate({ inputRange: [0, 1], outputRange: [fade.enter, 1] }), transform: [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [start, 0] }) }] }]}>{children}</Animated.View>;
}
/** Eases to its own height when what it holds grows or shrinks. */
export function Ease({ children }: { children: ReactNode }) {
  const { calm } = useLook(), [h] = useState(() => new Animated.Value(0)), [known, setKnown] = useState(false), last = useRef(0);
  const sized = (next: number) => { if (Math.abs(next - last.current) < 1) return; const quick = !last.current || calm; last.current = next; if (quick) { h.setValue(next); setKnown(true); } else Animated.timing(h, { toValue: next, duration: k.settle, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); };
  return <Animated.View style={known ? [useStyles().clip, { height: h }] : undefined}><View style={known ? useStyles().inner : undefined} onLayout={(e) => sized(e.nativeEvent.layout.height)}>{children}</View></Animated.View>;
}

const useStyles = makeStyles(({ c, roomy, short, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, fill: { flex: 1 }, mid: { textAlign: 'center' } as TextStyle, loose: { flexGrow: 1 }, off: { opacity: fade.off }, press: { opacity: fade.press }, all: { flex: 1 }, page: { height: '100%' }, noGrow: { flexGrow: 0 }, clip: { overflow: 'hidden' }, inner: { position: 'absolute', left: 0, right: 0, top: 0 },
  broad: { minWidth: k.small, alignItems: 'center' }, link: { minHeight: k.small, justifyContent: 'center', alignSelf: 'flex-start' }, linkWords: { minHeight: k.word, ...shape.word, flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: narrow ? space.s12 : space.s16, paddingVertical: space.s4 }, links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s8, rowGap: 0 },
  act: { minHeight: short ? k.startShort : k.start, ...shape.bar, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: narrow ? space.s16 : space.s24, paddingVertical: space.s8 }, actDown: { backgroundColor: c.actionDown }, actLine: { backgroundColor: clear, borderWidth: k.strokeThin, borderColor: c.ink }, actStop: { backgroundColor: clear, borderWidth: k.strokeThin, borderColor: c.stop },
  rule: { height: line.thin, backgroundColor: hair }, ruleInk: { backgroundColor: c.ink },
  wordRule: { position: 'absolute', left: 0, right: 0, height: line.thin, backgroundColor: rail }, words: { columnGap: narrow || roomy ? space.s12 : space.s20, minWidth: '100%' }, tight: { columnGap: narrow ? space.s8 : roomy ? space.s12 : space.s20 }, even: { justifyContent: 'space-between', columnGap: space.s12 }, word: { minHeight: k.tap, justifyContent: 'center' }, piece: { position: 'absolute', height: line.heavy, backgroundColor: c.action }, atTop: { top: 0 }, atBottom: { bottom: 0 },
  along: { height: line.heavy, justifyContent: 'center', flex: 1 }, alongThin: { height: line.thin, backgroundColor: rail }, alongOn: { position: 'absolute', left: 0, height: line.heavy, borderRadius: line.heavyRound },
  leaf: { flex: 1, backgroundColor: c.panel }, clock: { position: 'absolute', top: 0, left: 0, right: 0 }, titleLine: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s12, flexWrap: roomy ? 'wrap' : 'nowrap' }, kicker: { paddingTop: space.s4 }, body: { paddingTop: space.s16, gap: short ? space.s24 : space.s32 }, flush: { gap: 0 }, footer: { paddingTop: space.s8 },
  backLine: { zIndex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, back: { minHeight: k.head, flexDirection: 'row', alignItems: 'center', gap: space.s4, marginLeft: -space.s4, paddingRight: space.s16, alignSelf: 'flex-start' },
  part: { gap: space.s8 }, partHead: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: roomy ? 0 : space.s12, paddingTop: space.s8, minHeight: k.small },
  under: { borderBottomWidth: line.thin, borderBottomColor: hair }, row: { minHeight: k.tap + space.s8, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, end: { flexShrink: 0, maxWidth: '48%' as const, textAlign: 'right' } as TextStyle, pickMark: { width: k.tick + space.s4, height: k.tick + space.s4, borderRadius: k.tick, borderWidth: k.strokeThin, borderColor: rail, alignItems: 'center', justifyContent: 'center' }, pickOn: { backgroundColor: c.action, borderColor: c.action },
  setRow: { flexDirection: 'row', flexWrap: roomy ? 'wrap' : 'nowrap', alignItems: 'baseline', gap: space.s12, paddingVertical: space.s4 } as ViewStyle, setTap: { minHeight: k.small, alignItems: 'center', borderBottomWidth: line.thin, borderBottomColor: hair }, setLast: { borderBottomWidth: 0 }, setOn: { borderBottomWidth: line.mid, borderBottomColor: c.ink }, setName: { width: k.setName },
  works: { flexDirection: 'row', alignItems: 'center', gap: space.s8, flexShrink: 1 }, worksBoth: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s16 }, dot: { width: k.dot, height: k.dot, borderRadius: k.dot }, shrink: { flexShrink: 1 },
}));
