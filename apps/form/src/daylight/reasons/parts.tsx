// The parts this version is made of: pages with a white ground, rows on a hairline, and numbers that slide.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { Animated, PanResponder, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { shortDate } from '../../whole/core/dates';
import { nameOf, sayAmount, sayLoad, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { SetGoal } from '../../whole/core/types';
import { Button, Icon, IconButton, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { chart, lift, wash, type Wash } from '../shared/tokens';
import { at, gutter } from './tokens';
import type { Checked, Reason } from './why';

/** A tone, or plain white when someone asked for stronger contrast. */
export function useTone(r: Reason | null | undefined, deep?: boolean): string { const { c, palette } = useLook(); return !r ? c.panel : palette === 'clear' ? c.stage : wash[deep ? r.deep : r.tone]; }
export const toneOf = (name: Wash) => wash[name];

/* ---------------- a page ---------------- */

/** Where a page grew from, and how far it has come. The reason page moves its own title and person with it. */
export type Grow = { t: Animated.Value; from: { y: number; h: number } | null };
export const GrowContext = createContext<Grow | null>(null);
export const useGrow = () => useContext(GrowContext);

/** Two lines. Everything that is not needed every day is behind it. */
export function MenuButton({ plain }: { plain?: boolean }) {
  const { go } = useForm(), styles = useStyles();
  return <Tap testID="menu" label="Menu" onPress={() => go('more')} style={[styles.menu, !plain && styles.menuOn]}><View style={styles.menuBar} /><View style={styles.menuBar} /></Tap>;
}
export function Leaf({ title, over, trailing, children, testID, scroller, foot }: { title?: string; /** A short line above the title. */ over?: string; trailing?: ReactNode; children?: ReactNode; testID?: string; scroller?: Ref<ScrollView>; /** Stays above the dock. */ foot?: ReactNode }) {
  const styles = useStyles(), spot = useSpot(), { back } = useForm(), [under, setUnder] = useState(false);
  return <View testID={testID} style={styles.page}>
    <ScrollView ref={scroller} testID={testID ? `${testID}-scroll` : undefined} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} onScroll={(e) => { const now = e.nativeEvent.contentOffset.y > space.s8; if (now !== under) setUnder(now); }} contentContainerStyle={{ paddingTop: spot.top + size.target + space.s16, paddingBottom: spot.bottom + (foot ? size.button : 0) }}>
      {title || over ? <View style={styles.head}>{over ? <Txt role="meta" tone="soft">{over}</Txt> : null}{title ? <Txt role="pageTitle" accessibilityRole="header">{title}</Txt> : null}</View> : null}
      <View style={styles.body}>{children}</View>
    </ScrollView>
    <View pointerEvents="box-none" style={[styles.top, { paddingTop: spot.top }, under && styles.topOn]}><IconButton bare icon="chevron-left" label="Back" testID="back" onPress={back} /><View style={styles.topEnd}>{trailing}<MenuButton /></View></View>
    {foot ? <View pointerEvents="box-none" style={[styles.foot, { bottom: spot.bottom - space.s16 }]}>{foot}</View> : null}
  </View>;
}
export function Part({ title, side, children, testID }: { title?: string; side?: ReactNode; children?: ReactNode; testID?: string }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View testID={testID} style={styles.part}>{title ? <View style={styles.partHead}><Txt role="sectionTitle" accessibilityRole="header" style={roomy ? undefined : styles.grow}>{title}</Txt>{side}</View> : null}{children}</View>;
}
/** A small pill. Quiet, so it never competes with Start. */
export function Pill({ label, onPress, icon, testID, on, ground, spoken, role }: { label: string; onPress: () => void; icon?: IconName; testID?: string; on?: boolean; /** White, for on top of a tone. */ ground?: boolean; spoken?: string; role?: 'radio' | 'button' }) {
  const styles = useStyles();
  return <Tap testID={testID} role={role} label={spoken ?? label} chosen={on} onPress={onPress} style={[styles.pill, ground && styles.pillWhite, on && styles.pillOn]}>{icon ? <Icon name={icon} tone={on ? 'onAction' : 'action'} box={size.iconSmall} /> : null}<Txt role="bodyStrong" tone={on ? 'onAction' : 'action'} style={styles.pillWords}>{label}</Txt></Tap>;
}
export const Pills = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[useStyles().pills, style]}>{children}</View>;

/** The page fades out under something that stays in view, so words never run behind it. */
export function Fade({ color, id = 'dock-fade', by = 0.28 }: { color: string; id?: string; /** How far down it is solid. */ by?: number }) { return <Svg width="100%" height="100%" preserveAspectRatio="none"><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity={0} /><Stop offset={`${by}`} stopColor={color} stopOpacity={0.96} /><Stop offset="1" stopColor={color} stopOpacity={1} /></LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg>; }

/* ---------------- rows ---------------- */

/** One line of something, over a hairline. No box around it. */
export function Line({ title, sub, left, right, onPress, testID, spoken, last, tone, plain, big }: { title: string; sub?: string | null; left?: ReactNode; right?: ReactNode; onPress?: () => void; testID?: string; spoken?: string; /** No hairline under it. */ last?: boolean; tone?: 'stop' | 'ink'; plain?: boolean; big?: boolean }) {
  const styles = useStyles(), { roomy } = useLook(), words = typeof right === 'string', inside = <>{left}
    <View style={styles.grow}><Txt role={big ? 'button' : 'bodyStrong'} tone={tone}>{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}{words && roomy ? <Txt role="meta" tone="soft" digits>{right}</Txt> : null}</View>
    {words ? roomy ? null : <Txt role="meta" tone="soft" digits style={styles.rightWords}>{right}</Txt> : right}{onPress && !plain ? <Icon name="chevron-right" tone="soft" box={size.iconSmall} /> : null}</>;
  const style = [styles.line, !last && styles.lineUnder];
  return onPress ? <Tap testID={testID} label={spoken ?? [title, sub, words ? right : ''].filter(Boolean).join(', ')} onPress={onPress} style={style}>{inside}</Tap> : <View testID={testID} style={style}>{inside}</View>;
}
/** A movement with what it is for, or what is planned. */
export const MoveLine = ({ id, sub, bare, ...rest }: { id: string; sub?: string | null; /** On a tone already, so no tint behind the person. */ bare?: boolean } & Omit<Parameters<typeof Line>[0], 'title'> & { title?: string }) => <Line title={nameOf(id)} sub={sub} left={<Pic id={id} box={at.dockRound} plain={bare} />} {...rest} />;
/** A soft dot in a reason's tone with its name. The words carry the meaning, never the color alone. */
export function For({ reasons, lead = 'For' }: { reasons: readonly Reason[]; lead?: string }) {
  const styles = useStyles(); if (!reasons.length) return null;
  return <View accessible accessibilityLabel={`${lead} ${reasons.map((r) => r.about).join(', ')}`} style={styles.fors}>{reasons.map((r, i) => <Tag key={r.id} r={r} words={`${i ? 'Also ' : lead ? `${lead} ` : ''}${r.about}`} />)}</View>;
}
function Tag({ r, words }: { r: Reason; words: string }) { const styles = useStyles(), tone = useTone(r, true); return <View style={[styles.tag, { backgroundColor: tone }]}><Txt role="caption">{words}</Txt></View>; }

/* ---------------- a log ---------------- */

/** "Set 1   10 reps   25 lb", one line for each set. */
export function Sets({ id, sets, now, onPick, small }: { id: string; sets: readonly SetGoal[]; /** Beside a person. */ small?: boolean; /** The one someone is on. */ now?: number; onPick?: (i: number) => void }) {
  const styles = useStyles(), { s } = useForm(), { roomy } = useLook();
  return <View>{sets.map((set, i) => {
    const words = saySet(set, id, s.profile.units), on = i === now, inside = roomy ? <Txt role={on ? 'bodyStrong' : 'body'} digits style={styles.grow}>{`Set ${i + 1}: ${words}`}</Txt> : <><Txt role="meta" tone="soft" digits style={at.setNo}>{`Set ${i + 1}`}</Txt><Txt role={on ? 'bodyStrong' : 'body'} digits style={at.setAmount}>{sayAmount(set)}</Txt><Txt role={on ? 'bodyStrong' : 'body'} digits style={styles.grow}>{sayLoad(set, id, s.profile.units)}</Txt></>;
    if (small && !roomy) return <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${words}`} style={styles.setSmall}><Txt role="meta" tone="soft" digits style={at.setNoSmall}>{`Set ${i + 1}`}</Txt><Txt role={on ? 'bodyStrong' : 'meta'} digits style={styles.grow}>{words}</Txt></View>;
    return onPick ? <Tap key={i} testID={`set-${i + 1}`} label={`Change set ${i + 1}, ${words}`} open={on} onPress={() => onPick(i)} style={[styles.setTap, on && styles.setOn]}>{inside}<Icon name={on ? 'chevron-up' : 'pencil'} tone="soft" box={size.iconSmall} /></Tap> : <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${words}`} style={styles.set}>{inside}</View>;
  })}</View>;
}

/* ---------------- a number that slides ---------------- */

/** Two below, two above, and the one that counts in the middle. Tap one, or drag the row left and right. */
export function Slider({ label, unit, value, step, least, most = 999, onChange, testID, locked, empty, fine }: { /** Ten steps of a small unit fit in one swipe. */ fine?: boolean; label: string; unit: string; value: number | null; step: number; least: number; most?: number; onChange: (n: number) => void; testID: string; /** Shows, and can’t be changed. */ locked?: boolean; /** What stands in the middle before a number is chosen. */ empty?: string }) {
  const styles = useStyles(), { roomy, narrow } = useLook(), now = useRef({ value, onChange, locked }); now.current = { value, onChange, locked };
  const base = value ?? least - step, clamp = (n: number) => Math.max(least, Math.min(most, n)), from = useRef(0), pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => !now.current.locked && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy), onMoveShouldSetPanResponderCapture: (_, g) => !now.current.locked && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: () => { from.current = now.current.value ?? least; }, onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => { const next = Math.max(least, Math.min(most, from.current - Math.round(g.dx / (fine ? at.stripFine : at.stripStep)) * step)); if (next !== now.current.value) now.current.onChange(next); },
  }), [fine, least, most, step]);
  const cell = (by: number) => { const n = base + by * step, ok = !locked && n >= least && n <= most; return <Tap key={by} testID={by === -1 ? `${testID}-down` : by === 1 ? `${testID}-up` : undefined} label={`${n} ${unit}`} disabled={!ok} onPress={() => onChange(clamp(n))} style={styles.cell}><Txt role={Math.abs(by) === 1 ? 'button' : 'body'} tone="soft" digits maxFontSizeMultiplier={1.4}>{ok ? `${n}` : ' '}</Txt></Tap>; };
  const sides = roomy || narrow ? [1] : [1, 2];
  return <View accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: value === null ? empty : `${value} ${unit}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => { if (!locked) onChange(clamp(base + (e.nativeEvent.actionName === 'increment' ? step : -step))); }} {...pan.panHandlers} style={styles.strip}>
    {[...sides].reverse().map((n) => cell(-n))}
    <View style={styles.mid}><View style={styles.midWords}><Txt role={value === null ? 'bodyStrong' : roomy || narrow ? 'sectionTitle' : 'value'} digits testID={testID}>{value === null ? empty : `${value}`}</Txt>{value === null ? null : <Txt role="caption" tone="soft" style={at.stripUnit}>{unit}</Txt>}</View></View>
    {sides.map((n) => cell(n))}
  </View>;
}

/* ---------------- check-ins over time ---------------- */

/** A point for each check-in with its number on it, first to latest. */
export function Climb({ points, tone }: { points: readonly Checked[]; tone?: Reason | null }) {
  const styles = useStyles(), { c, calm, roomy } = useLook(), [wide, setWide] = useState(0), under = useTone(tone, true), [t] = useState(() => new Animated.Value(calm ? 1 : 0));
  useEffect(() => { const run = Animated.timing(t, { toValue: 1, duration: calm ? 1 : 700, useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, t]);
  const { height, top, bottom, side } = at.chart, ns = points.map((p) => p.n), low = Math.min(...ns), high = Math.max(...ns), days = points.map((p) => Date.parse(p.date)), a = days[0], z = days[days.length - 1];
  const spot = (i: number) => ({ x: side + (z === a ? 0.5 : (days[i] - a) / (z - a)) * Math.max(0, wide - side * 2), y: high === low ? height / 2 : height - bottom - ((ns[i] - low) / (high - low)) * (height - top - bottom) });
  const pts = points.map((_, i) => spot(i)), d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
  return <View accessible accessibilityLabel={points.map((p) => `${p.n}, ${shortDate(p.date)}`).join('. ')} onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={styles.climb}>
    {wide ? <><Animated.View style={[StyleSheet.absoluteFill, { opacity: t }]}><Svg width={wide} height={height}>
      {pts.length > 1 ? <><Path d={`${d} L${pts[pts.length - 1].x} ${height - at.chart.under} L${pts[0].x} ${height - at.chart.under} Z`} fill={under} /><Path d={d} stroke={chart.bar} strokeWidth={at.chart.stroke} fill="none" strokeLinecap="round" strokeLinejoin="round" /></> : null}
      {pts.map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={i === pts.length - 1 ? at.chart.dotNow : at.chart.dot} fill={i === pts.length - 1 ? c.action : c.panel} stroke={i === pts.length - 1 ? c.panel : chart.bar} strokeWidth={at.chart.stroke} />)}</Svg></Animated.View>
      {pts.map((p, i) => { const half = at.chart.tagWide / 2, x = Math.max(0, Math.min(wide - half * 2, p.x - half)), end = i === pts.length - 1, show = !roomy || !i || end; return show ? <View key={i} pointerEvents="none">
        <View style={[styles.tagAt, { left: x, top: p.y - at.chart.overDot - at.chart.tagHigh - (roomy ? space.s16 : 0) }, !i && styles.tagStart, end && i > 0 && styles.tagEnd]}><Txt role={end ? 'button' : 'bodyStrong'} tone={end ? 'ink' : 'soft'} digits maxFontSizeMultiplier={1.2}>{`${points[i].n}`}</Txt></View></View> : null; })}</> : null}
  </View>;
}
/** Dates under the line, first and last only, so they never run into each other. */
export const ClimbDates = ({ points }: { points: readonly Checked[] }) => (points.length > 1 ? <View style={useStyles().between}><Txt role="caption" tone="soft">{shortDate(points[0].date)}</Txt><Txt role="caption" tone="soft">{shortDate(points[points.length - 1].date)}</Txt></View> : null);

/* ---------------- sheets ---------------- */

/** What goes inside a sheet. The frame draws the sheet, its title and its way out. */
export function Inside({ children, foot, testID, flush }: { children: ReactNode; foot?: ReactNode; testID?: string; /** Bands run from edge to edge, and the last one to the end. */ flush?: boolean }) {
  const styles = useStyles(), { bottom } = useSpot();
  return <><ScrollView testID={testID} keyboardShouldPersistTaps="handled" style={styles.sheetScroll} contentContainerStyle={flush ? undefined : [styles.sheetBody, { paddingBottom: foot ? space.s16 : bottom + space.s16 }]}>{children}</ScrollView>{foot ? <View style={[styles.sheetFoot, { paddingBottom: bottom + space.s8 }]}>{foot}</View> : null}</>;
}
export const Both = ({ children }: { children: ReactNode }) => { const { roomy } = useLook(), styles = useStyles(); return <View style={roomy ? styles.stack : styles.both}>{children}</View>; };
export { Button };

const useStyles = makeStyles(({ c, roomy, short }) => ({
  grow: { flex: 1, minWidth: 0 }, page: { flex: 1, backgroundColor: c.panel }, head: { paddingHorizontal: gutter, gap: space.s4 }, body: { paddingHorizontal: gutter, paddingTop: space.s20, gap: space.s40 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: gutter - space.s12, paddingBottom: space.s4, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, topOn: { backgroundColor: c.panel, borderBottomWidth: at.line, borderBottomColor: c.line }, topEnd: { flexDirection: 'row', alignItems: 'center', gap: space.s4 },
  foot: { position: 'absolute', left: gutter, right: gutter },
  menu: { ...at.menu, ...at.menuBars, alignItems: 'center', justifyContent: 'center' }, menuOn: {}, menuBar: { ...at.menuBar, backgroundColor: c.ink },
  part: { gap: space.s12 }, partHead: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: roomy ? space.s8 : space.s12 },
  pillWords: { flexShrink: 1 }, pill: { ...at.pill, maxWidth: '100%', paddingHorizontal: space.s16, paddingVertical: space.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8, backgroundColor: c.quiet }, pillWhite: { backgroundColor: c.panel }, pillOn: { backgroundColor: c.action }, pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  line: { ...at.rowPad, minHeight: size.target + space.s8, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, lineUnder: { borderBottomWidth: at.line, borderBottomColor: c.line }, rightWords: { flexShrink: 0 },
  fors: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, tag: { paddingHorizontal: space.s12, paddingVertical: space.s4, borderRadius: size.small },
  setSmall: { ...at.logSmall, flexDirection: 'row', alignItems: 'center' }, set: { ...at.logLine, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, setTap: { minHeight: size.target, paddingHorizontal: space.s12, marginHorizontal: -space.s12, borderRadius: size.small, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, setOn: { backgroundColor: c.quiet },
  strip: { ...(short ? at.stripShort : at.strip), minHeight: short ? at.stripShort.height : at.strip.height, ...(roomy && { height: 'auto' as const }), backgroundColor: c.quiet, flexDirection: 'row', alignItems: 'center' }, cell: { flex: 1, alignSelf: 'stretch', minHeight: size.buttonSmall, alignItems: 'center', justifyContent: 'center' },
  mid: { ...(short ? at.stripMidShort : at.stripMid), ...(roomy && { height: 'auto' as const, flex: 2 }), backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center', ...lift.low }, midWords: { flexDirection: 'row', alignItems: roomy ? 'center' : 'baseline', flexWrap: roomy ? 'wrap' : 'nowrap', justifyContent: 'center' },
  climb: { height: at.chart.height, marginTop: roomy ? space.s24 : 0 }, tagAt: { position: 'absolute', width: at.chart.tagWide, alignItems: 'center' }, tagStart: { alignItems: 'flex-start', paddingLeft: space.s16 }, tagEnd: { alignItems: 'flex-end', paddingRight: space.s12 }, between: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.s8 },
  sheetScroll: { flexGrow: 0, flexShrink: 1 }, sheetBody: { paddingHorizontal: gutter, gap: space.s20 }, sheetFoot: { paddingHorizontal: gutter, paddingTop: space.s12, gap: space.s8 },
  both: { flexDirection: 'row', gap: space.s12 }, stack: { gap: space.s12 },
}));
