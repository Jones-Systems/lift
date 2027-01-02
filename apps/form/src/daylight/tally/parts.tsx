// The parts At a glance is made of: round marks for sets, words to choose between, rows that unfold, and numbers that slide.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Pressable, ScrollView, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { TextScaleOverride } from '../../variants/a/theme';
import { lastTime, nameOf, perSide, sayLoad, saySet } from '../../whole/core/facts';
import { longDay, shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { SetGoal } from '../../whole/core/types';
import { Icon, Tap, Txt, type TxtProps } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { wash } from '../shared/tokens';
import { gutter, marks, SAFE, sizes } from './tokens';

/* ---------------- words ---------------- */

/** Display type in one of this version's own sizes. It grows with the text size, up to half again. */
export function Big({ as, style, cap = 1.5, ...rest }: Omit<TxtProps, 'role'> & { as: { fontSize: number; lineHeight: number }; cap?: number }) {
  const { scale } = useLook(), by = Math.min(scale, cap), own: TextStyle = { fontSize: as.fontSize * by, lineHeight: as.lineHeight * by };
  return <TextScaleOverride fontScale={1}><Txt role="sectionTitle" {...rest} style={[own, style]} /></TextScaleOverride>;
}
/** Keeps what it holds from growing past a point, for numbers inside round shapes. */
export function Steady({ to = 1.5, children }: { to?: number; children: ReactNode }) { const { scale } = useLook(); return <TextScaleOverride fontScale={Math.min(scale, to)}>{children}</TextScaleOverride>; }

/** A few words side by side, one of them on. */
export function Words<T extends string>({ options, value, onChange, label, testID, style }: { options: readonly { id: T; label: string }[]; value: T | null; onChange: (id: T) => void; label: string; testID?: string; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.words, style]}>{options.map((o) => { const on = o.id === value; return <Tap key={o.id} role="radio" chosen={on} label={o.label} testID={testID ? `${testID}-${o.id}` : undefined} onPress={() => onChange(o.id)} style={styles.word}>
    <Txt role={on ? 'bodyStrong' : 'body'} tone={on ? 'ink' : 'soft'}>{o.label}</Txt><View style={[styles.under, on && styles.underOn]} /></Tap>; })}</View>;
}

/* ---------------- marks ---------------- */

export type Kind = 'plan' | 'now' | 'done' | 'last' | 'picked';
export type Box = 'small' | 'mid' | 'large' | /** On a small phone with large text. */ 'tight';
function useBox(box: Box) { const { narrow, scale } = useLook(); if (box === 'tight') return marks.mid; return Math.round(marks[box === 'small' ? 'small' : box === 'large' ? (narrow ? 'largeNarrow' : 'large') : narrow ? 'narrow' : 'mid'] * Math.min(scale, 1.5)); }
/** One set: its reps or seconds in a round mark. It fills and gives a small bounce when the set is done. */
export function Mark({ n, kind, box = 'mid', label, onPress, testID, after = 0 }: { n: number; kind: Kind; box?: Box; label: string; onPress?: () => void; testID?: string; /** Waits before it fills, so a row of them fills one by one. */ after?: number }) {
  const styles = useStyles(), { calm } = useLook(), side = useBox(box), [at] = useState(() => new Animated.Value(after ? 0 : 1)), was = useRef(kind);
  useEffect(() => {
    const filled = kind === 'done' && was.current !== 'done'; was.current = kind; if (!filled && !after) return undefined; if (calm) { at.setValue(1); return undefined; }
    at.setValue(0); const run = Animated.sequence([Animated.delay(after), Animated.spring(at, { toValue: 1, friction: 4.5, tension: 120, useNativeDriver: false })]); run.start(); return () => run.stop();
  }, [kind, after, at, calm]);
  const look = [styles.mark, { width: side, height: side, borderRadius: side / 2 }, styles[kind]];
  const inside = <Animated.View style={[look, { transform: [{ scale: at.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }] }]}><Steady to={box === 'tight' ? 1.2 : 1.5}><Txt role={box === 'small' ? 'caption' : box === 'large' ? 'button' : 'bodyStrong'} digits tone={kind === 'done' ? 'onAction' : 'ink'}>{`${n}`}</Txt></Steady></Animated.View>;
  return onPress ? <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} hitSlop={space.s4} onPress={onPress} style={({ pressed }) => (pressed ? styles.pressed : null)}>{inside}</Pressable> : inside;
}

/** "each side" or "each hand", said once beside the name. */
export const each = (id: string) => [/each/i.test(movementById[id]?.loadLabel ?? '') ? 'each hand' : '', perSide(id) ? 'each side' : ''].filter(Boolean).join(', ');
const amount = (s: SetGoal) => s.secs ?? s.reps ?? 0;
/** Every set as a mark, with the weight said once after the marks it belongs to: (10) 25 lb (8)(8) 30 lb. */
export function Sets({ id, sets, kinds, box = 'mid', onPick, find, more, testID, after, style }: {
  id: string; sets: readonly SetGoal[]; kinds: Kind | ((i: number) => Kind); box?: Box; onPick?: (i: number) => void; /** The weight is still to be found. */ find?: boolean; /** One more set. */ more?: () => void; testID?: string; after?: number; style?: StyleProp<ViewStyle>;
}) {
  const { s } = useForm(), styles = useStyles(), { scale } = useLook(), side = useBox(box), units = s.profile.units, runs: { load: number | null; timed: boolean; at: number[] }[] = [];
  sets.forEach((x, i) => { const last = runs.at(-1), timed = x.secs !== undefined; if (last && last.load === (x.load || null) && last.timed === timed) last.at.push(i); else runs.push({ load: x.load || null, timed, at: [i] }); });
  const kind = (i: number) => (typeof kinds === 'string' ? kinds : kinds(i)), word = { done: ', done', now: ', now', last: ', last time', plan: '', picked: ', being changed' } as const;
  return <View accessible={!onPick} accessibilityLabel={onPick ? undefined : sets.map((x, i) => `Set ${i + 1}, ${saySet(x, id, units)}${word[kind(i)]}`).join('. ')} testID={testID} style={[styles.sets, style]}>
    {runs.map((run, r) => { const words = run.load ? sayLoad({ load: run.load }, id, units).replace(' each', '') : run.timed ? 'sec' : find && run.at.some((i) => kind(i) !== 'done') ? 'Find your weight' : ''; return <View key={r} style={styles.run}>
      {run.at.map((i) => <Mark key={i} n={amount(sets[i])} kind={kind(i)} box={box} after={after === undefined ? undefined : after + i * 70} testID={onPick && testID ? `${testID}-${i}` : undefined} onPress={onPick ? () => onPick(i) : undefined} label={`Set ${i + 1}, ${saySet(sets[i], id, units)}${word[kind(i)]}. Change it`} />)}
      {words ? <Steady to={box === 'tight' ? 1.2 : 3}><Txt role={box === 'small' ? 'meta' : 'bodyStrong'} digits style={styles.load}>{words}</Txt></Steady> : null}</View>; })}
    {more ? <Tap testID={testID ? `${testID}-more` : undefined} label="One more set" onPress={more} style={[styles.mark, styles.more, { width: side, height: side, borderRadius: side / 2 }]}><Icon name="plus" tone="action" box={scale > 1.4 ? size.iconSmall : size.icon} /></Tap> : null}
  </View>;
}
/** What someone did, as a log: the movement when asked, the day, then every set. */
export function Log({ id, date, sets, named, box = 'small', last }: { id: string; date: string; sets: readonly SetGoal[]; named?: boolean; box?: Box; /** Says that this is the last time. */ last?: boolean }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View style={[styles.log, roomy && styles.logTall]}><View>{named ? <Txt role="bodyStrong">{nameOf(id)}</Txt> : null}{last ? <Txt role="bodyStrong">Last time</Txt> : null}<Txt role="meta" tone="soft" digits>{`${longDay(date).slice(0, 3)}, ${shortDate(date)}`}</Txt></View><Sets id={id} sets={sets} kinds="last" box={box} /></View>;
}
export function Last({ id }: { id: string }) { const { s } = useForm(), last = lastTime(s, id); return last ? <Log last id={id} date={last.date} sets={last.sets} /> : <Txt role="meta" tone="soft">First time. Nothing to compare with yet.</Txt>; }

/* ---------------- opening in place ---------------- */

/** Grows open where it stands and folds away again. `to` fixes the height, so one closes exactly as fast as another opens. */
export function Unfold({ open, to, children, style }: { open: boolean; to?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useLook(), [at] = useState(() => new Animated.Value(open && to === undefined ? 1 : 0)), [here, setHere] = useState(open), [still, setStill] = useState(open && to === undefined), [tall, setTall] = useState(0), styles = useStyles(), first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; if (!open || to === undefined) return undefined; }
    if (open) setHere(true); setStill(false);
    const run = Animated.timing(at, { toValue: open ? 1 : 0, duration: calm ? motion.quick : motion.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false });
    run.start(({ finished }) => { if (!finished) return; if (open) setStill(true); else setHere(false); }); return () => run.stop();
  }, [open, at, calm]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!here && !open) return null;
  const high = to ?? tall, settled = still && open;
  return <Animated.View aria-hidden={!open} pointerEvents={open ? 'auto' : 'none'} style={[styles.clip, { opacity: at }, settled ? (to === undefined ? null : { height: to }) : { height: at.interpolate({ inputRange: [0, 1], outputRange: [0, high] }) }]}>
    <View onLayout={to === undefined ? (e) => setTall(e.nativeEvent.layout.height) : undefined} style={[to !== undefined && { height: to }, style]}>{children}</View></Animated.View>;
}

/* ---------------- a number to change ---------------- */

const STEP = 13;
/** Minus, the number, plus. The number also slides left and right. */
export function Num({ label, value, unit, onStep, off, testID }: { label: string; value: string; unit: string; onStep: (by: 1 | -1) => void; off?: boolean; testID?: string }) {
  const styles = useStyles(), { narrow, roomy } = useLook(), tight = narrow || roomy, [slid] = useState(() => new Animated.Value(0)), now = useRef({ onStep, off, sent: 0 }); now.current.onStep = onStep; now.current.off = off;
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => !now.current.off && Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => { now.current.sent = 0; },
    onPanResponderMove: (_, g) => { slid.setValue(g.dx % STEP); const want = Math.trunc(g.dx / STEP); while (now.current.sent !== want) { const by = want > now.current.sent ? 1 : -1; now.current.sent += by; now.current.onStep(by); } },
    onPanResponderRelease: () => slid.setValue(0), onPanResponderTerminate: () => slid.setValue(0),
  }), [slid]);
  const step = (by: 1 | -1) => <Tap testID={testID ? `${testID}-${by > 0 ? 'up' : 'down'}` : undefined} label={`${by > 0 ? 'More' : 'Less'}, ${label}`} disabled={off} onPress={() => onStep(by)} style={[styles.step, off && styles.off]}><Icon name={by > 0 ? 'plus' : 'minus'} box={size.iconSmall} /></Tap>;
  return <View accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: `${value} ${unit}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onStep(e.nativeEvent.actionName === 'increment' ? 1 : -1)} style={styles.num}>
    {step(-1)}
    <View {...pan.panHandlers} style={styles.numMid}><Steady to={narrow ? 1 : 1.25}><View style={tight ? styles.numStack : styles.numRow}><Txt role={tight && /^[A-Z]/.test(value) ? 'button' : tight && value.length > 2 ? 'sectionTitle' : 'value'} digits testID={testID} selectable={false}>{value}</Txt><Txt role={tight ? 'caption' : 'meta'} tone="soft" selectable={false}>{unit}</Txt></View></Steady>
      {tight ? null : <Animated.View aria-hidden style={[styles.ticks, { transform: [{ translateX: slid }] }]}>{[0, 1, 2, 3, 4, 5, 6].map((i) => <View key={i} style={[styles.tick, (i === 0 || i === 6) && styles.faint]} />)}</Animated.View>}</View>
    {step(1)}
  </View>;
}

/* ---------------- pages ---------------- */

const KeepContext = createContext<(row: View | null) => void>(() => {}), LandContext = createContext<(row: View | null) => void>(() => {});
/** Brings what an address or a link names to the top of its page, again once it has opened. */
export function useLand(on: boolean) { const row = useRef<View>(null), land = useContext(LandContext); useEffect(() => { if (!on) return undefined; const go = () => land(row.current), timers = [0, 120, motion.move + 80, motion.move * 2 + 120].map((ms) => setTimeout(go, ms)); return () => timers.forEach(clearTimeout); }, [on, land]); return row; }
/** Scrolls a row out from under the bar while one of its sets is being changed. */
export function useKeepInView(on: boolean, floor: number) { const row = useRef<View>(null), keep = useContext(KeepContext); useEffect(() => { if (on && floor) keep(row.current); }, [on, floor, keep]); return row; }
/** A page under the titles. White, and it scrolls. `foot` stays at the bottom. */
export function Flat({ testID, children, foot, floor = 0, white = true }: { testID: string; children: ReactNode; foot?: ReactNode; /** Height of what stands at the bottom. */ floor?: number; white?: boolean }) {
  const styles = useStyles(), { top } = useSpot(), { s } = useForm(), [under, setUnder] = useState(false), page = useRef<View>(null), list = useRef<ScrollView>(null), y = useRef(0), bottom = Math.max(floor, SAFE.bottom) + space.s24 + (s.nav.coach ? sizes.room.height : 0);
  const keep = useCallback((row: View | null) => { page.current?.measureInWindow((_x, from, _w, high) => row?.measureInWindow((_a, at, _b, tall) => { const low = at + tall - (from + high - floor - space.s8), lost = from + top + space.s8 - at; if (low > 0) list.current?.scrollTo({ y: y.current + low, animated: true }); else if (lost > 0) list.current?.scrollTo({ y: Math.max(0, y.current - lost), animated: true }); })); }, [floor, top]);
  const land = useCallback((row: View | null) => { page.current?.measureInWindow((_x, from) => row?.measureInWindow((_a, at) => { const off = at - (from + top + space.s8); if (Math.abs(off) > 1) list.current?.scrollTo({ y: Math.max(0, y.current + off), animated: false }); })); }, [top]);
  return <LandContext.Provider value={land}><KeepContext.Provider value={keep}><View ref={page} testID={testID} style={[styles.page, white && styles.white]}><ScrollView ref={list} testID={`${testID}-scroll`} scrollEventThrottle={32} onScroll={(e) => { y.current = e.nativeEvent.contentOffset.y; setUnder(y.current > 4); }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ marginTop: top }} contentContainerStyle={{ paddingBottom: bottom, flexGrow: 1 }}>{children}</ScrollView>{under ? <View aria-hidden pointerEvents="none" style={[styles.edge, { top }]} /> : null}{foot}</View></KeepContext.Provider></LandContext.Provider>;
}
/** The lower part of a page, on warm paper from edge to edge. */
export const Band = ({ children }: { children: ReactNode }) => <View style={useStyles().band}>{children}</View>;
export function Part({ title, children, end, testID }: { title: string; children: ReactNode; end?: ReactNode; testID?: string }) { const styles = useStyles(); return <View testID={testID} style={styles.part}><View style={styles.partHead}><Big as={sizes.name} accessibilityRole="header" style={styles.partTitle}>{title}</Big>{end}</View>{children}</View>; }
/** A small action in words. */
export function Act({ label, icon, onPress, testID, tone = 'ink', on, disabled, spoken, white, bare }: { label: string; /** Only the picture shows; the words are still said. */ bare?: boolean; white?: boolean; icon?: Parameters<typeof Icon>[0]['name']; onPress: () => void; testID?: string; tone?: 'ink' | 'stop'; on?: boolean; disabled?: boolean; spoken?: string }) {
  const styles = useStyles(); return <Tap testID={testID} label={spoken ?? label} disabled={disabled} open={on} onPress={onPress} style={[styles.act, white && styles.white, on && styles.actOn, disabled && styles.off]}>{icon ? <Icon name={icon} tone={tone} box={size.iconSmall} /> : null}{bare ? null : <Txt role="bodyStrong" tone={tone} style={styles.shrink}>{label}</Txt>}</Tap>;
}
/** A link in green words. */
export function Link({ label, onPress, testID, spoken }: { label: string; onPress: () => void; testID?: string; spoken?: string }) { const styles = useStyles(); return <Tap testID={testID} label={spoken ?? label} onPress={onPress} style={styles.link}><Txt role="bodyStrong" tone="action">{label}</Txt></Tap>; }

const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, off: sizes.faint, pressed: { transform: [{ scale: 0.94 }] }, clip: { overflow: 'hidden' },
  words: { flexDirection: 'row', flexWrap: 'wrap', columnGap: sizes.wordGap }, word: { maxWidth: '100%', minHeight: size.buttonSmall, justifyContent: 'center' }, under: { ...sizes.under, marginTop: space.s2 }, underOn: { backgroundColor: c.action },
  mark: { alignItems: 'center', justifyContent: 'center' }, plan: { backgroundColor: c.quietDown }, now: { backgroundColor: c.panel, borderWidth: sizes.stroke, borderColor: c.action }, done: { backgroundColor: c.action }, last: { backgroundColor: wash.sun }, picked: { backgroundColor: c.chosen, borderWidth: sizes.stroke, borderColor: c.ink }, more: { borderWidth: size.line, borderColor: c.line },
  sets: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: sizes.runGap, rowGap: space.s8 }, run: { flexDirection: 'row', alignItems: 'center', gap: sizes.markGap, flexShrink: 0 }, load: { marginLeft: space.s2 },
  log: { flexDirection: 'row', alignItems: 'center', gap: space.s14, flexWrap: 'wrap', rowGap: space.s4 }, logTall: { flexDirection: 'column', alignItems: 'flex-start' },
  num: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: sizes.num.height }, step: { ...sizes.step, backgroundColor: wash.leaf, alignItems: 'center', justifyContent: 'center' }, numMid: { flex: 1, alignItems: 'center', userSelect: 'none' } as ViewStyle, numStack: { alignItems: 'center' }, numRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.s4 },
  ticks: { flexDirection: 'row', gap: sizes.tick.gap }, tick: { width: sizes.tick.width, height: sizes.tick.height, backgroundColor: c.soft }, faint: sizes.faint,
  edge: { position: 'absolute', left: 0, right: 0, height: size.line, backgroundColor: c.line }, page: { flex: 1, backgroundColor: c.page }, white: { backgroundColor: c.panel }, band: { marginTop: space.s24, paddingTop: space.s24, paddingHorizontal: gutter, paddingBottom: space.s48, gap: space.s32, flexGrow: 1, backgroundColor: wash.sand, ...sizes.band, marginBottom: -(SAFE.bottom + space.s24), ...(roomy && { gap: space.s40 }) },
  part: { gap: space.s8 }, partHead: roomy ? {} : { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.s8 }, partTitle: roomy ? {} : { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 }, act: { maxWidth: '100%', minHeight: size.buttonSmall, ...sizes.chip, paddingHorizontal: space.s16, paddingVertical: space.s8, flexDirection: 'row', alignItems: 'center', gap: space.s8, backgroundColor: wash.leaf }, actOn: { backgroundColor: c.chosen }, link: { minHeight: size.buttonSmall, justifyContent: 'center', alignSelf: 'flex-start' },
}));
