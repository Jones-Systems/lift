// What floats over the real app: the report button while someone looks for the page, and the way in over a sheet.
// It finds a place where it covers no control that stays put, steps aside when one comes, and goes wherever it is dragged.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Platform, View, useWindowDimensions } from 'react-native';
import { L } from '../../../variants/a/theme';
import { Icon, Tap, Txt, type IconName } from '../../kit';
import { makeStyles, motion, size, space, useLook } from '../../look';
import { carry, roomLeft, thingsNow } from './around';
import { blocks, freePlace, type At } from './model';
import { MOST, sizes } from './tokens';

/** More words than this under the button, and it gives up its own. */
const EDGE = space.s12, TOP = 50, CROWDED = 500;
function Floating({ screen, home, high, worded, children }: { /** Never gives up its words. */ worded?: boolean; /** Changes when another screen shows. */ screen: string; home: 'low' | 'top'; high: number; /** Drawn with its words, or round when there is no room for them. */ children: (round: boolean, onWords: (w: number) => void) => ReactNode }) {
  const styles = useStyles(), { calm } = useLook(), { width: W, height: H } = useWindowDimensions(), [wide, setWide] = useState(0), [words, setWords] = useState(0), [round, setRound] = useState(false), full = useRef(0);
  const first = { x: EDGE, y: H - size.tabs - L.viewport.safeBottom - space.s12 - high }, [spot] = useState(() => new Animated.ValueXY(first)), at = useRef<At>(first), own = useRef<At | null>(null), held = useRef(false), stays = useRef(false), [set, setSet] = useState(false);
  if (!round && wide) full.current = wide;
  const room = useCallback(() => ({ x: EDGE, y: TOP, w: W - EDGE * 2, h: roomLeft(H) - TOP - space.s20 }), [W, H]);
  const go = useCallback((to: At, quick = false) => { at.current = to; if (quick || calm) spot.setValue(to); else Animated.timing(spot, { toValue: to, duration: motion.quick, useNativeDriver: false }).start(); }, [calm, spot]);
  const settle = useCallback((fresh: boolean) => {
    const big = full.current; if (!big || held.current) return; const things = thingsNow(/^(get-help|unwell|safety|workout)/.test(screen)), space0 = room(), small = big - words - space.s12; if (!things) { setSet(true); return; }
    if (!fresh) { if (stays.current) return; const w = round ? small : big, low = at.current.y + high > space0.y + space0.h; if (!low && !blocks(at.current, w, high, things)) return; }
    const place = (w: number) => freePlace(w, high, space0, own.current ?? (home === 'top' ? { x: W - EDGE - w, y: sizes.top } : { x: EDGE, y: Math.min(first.y, space0.y + space0.h - high) }), things), one = place(big), two = !worded && (one.blocked || one.firm > CROWDED) ? place(small) : null, use = two && (two.blocked < one.blocked || (two.blocked === one.blocked && two.firm < one.firm / 3)) ? two : one;
    setRound(use === two); go({ x: use.x, y: use.y }, !set); setSet(true);
  }, [W, first.y, go, high, home, room, round, screen, set, worded, words]);
  const now = useRef(settle); now.current = settle;
  // A screen takes a moment to come in. After that, something new, such as Undo, can still turn up under it.
  useEffect(() => { stays.current = false; const soon = setTimeout(() => now.current(true), 30), late = setTimeout(() => now.current(true), 420), watch = setInterval(() => now.current(false), 350); return () => { clearTimeout(soon); clearTimeout(late); clearInterval(watch); }; }, [screen, W, H]);
  const ready = wide > 0; useEffect(() => { if (ready) now.current(true); }, [ready]);
  const drop = (to: At) => { const r = room(), w = round ? full.current - words - space.s12 : full.current, kept = { x: Math.min(Math.max(r.x, to.x), r.x + r.w - w), y: Math.min(Math.max(r.y, to.y), r.y + r.h - high) }; own.current = kept; stays.current = true; go(kept); }, let_go = useRef(drop); let_go.current = drop;
  const lift = useRef((dx: number, dy: number) => { held.current = true; spot.setValue({ x: at.current.x + dx, y: at.current.y + dy }); }), put = useRef((dx: number, dy: number) => { held.current = false; let_go.current({ x: at.current.x + dx, y: at.current.y + dy }); });
  const far = (g: { dx: number; dy: number }) => Platform.OS !== 'web' && Math.abs(g.dx) + Math.abs(g.dy) > 8;
  const [pan] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => far(g), onMoveShouldSetPanResponderCapture: (_, g) => far(g), onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => lift.current(g.dx, g.dy), onPanResponderRelease: (_, g) => put.current(g.dx, g.dy), onPanResponderTerminate: (_, g) => put.current(g.dx, g.dy),
  }));
  const node = useRef<View>(null); useEffect(() => carry(node.current, lift.current, put.current), []);
  const keys = Platform.OS === 'web' ? { onKeyDown: (e: { key: string; preventDefault: () => void }) => { const by = { ArrowUp: [0, -24], ArrowDown: [0, 24], ArrowLeft: [-24, 0], ArrowRight: [24, 0] }[e.key]; if (by) { e.preventDefault(); drop({ x: at.current.x + by[0], y: at.current.y + by[1] }); } } } : {};
  const move = (dy: number) => drop({ x: at.current.x, y: at.current.y + dy });
  return <Animated.View ref={node} {...(Platform.OS === 'web' ? {} : pan.panHandlers)} {...keys} testID="report-float" accessibilityActions={[{ name: 'up', label: 'Move up' }, { name: 'down', label: 'Move down' }]} onAccessibilityAction={(e) => move(e.nativeEvent.actionName === 'up' ? -80 : 80)} onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={[styles.floating, !set && styles.unseen, { transform: spot.getTranslateTransform() }]}>{children(round, setWords)}</Animated.View>;
}

/** The report button itself. The message that explains it shows the same one. */
export function ReportButton({ label, icon = 'bug', round, onPress, onStop, onWords }: { label: string; icon?: IconName; round?: boolean; onPress?: () => void; onStop?: () => void; onWords?: (w: number) => void }) {
  const styles = useStyles(), inside = <><View style={styles.round}><Icon name={icon} tone="onAction" /></View>{round ? null : <View onLayout={(e) => onWords?.(e.nativeEvent.layout.width)}><Txt role="button" numberOfLines={1} maxFontSizeMultiplier={MOST}>{label}</Txt></View>}</>;
  return <View style={styles.capsule}>{onPress ? <Tap testID="report-here" label={label} hint="Arrow keys move this button" onPress={onPress} style={styles.main}>{inside}</Tap> : <View style={styles.main}>{inside}</View>}
    {onStop ? <Tap testID="report-stop" label={icon === 'bug' ? 'Stop looking' : 'Close the report'} onPress={onStop} style={styles.stop}><Txt role="bodyStrong" maxFontSizeMultiplier={MOST}>Stop</Txt></Tap> : null}</View>;
}
/** "Report this page", or just "Report" where the words would take too much of a small screen. */
export const useReportWords = () => { const { width, scale } = useLook(); return width >= 375 && scale < MOST ? 'Report this page' : 'Report'; };
export function FindFloat({ screen, onPress, onStop }: { screen: string; onPress: () => void; onStop: () => void }) {
  const label = useReportWords(); return <Floating screen={screen} home="low" high={sizes.floating.height}>{(round, onWords) => <ReportButton label={label} round={round} onPress={onPress} onStop={onStop} onWords={onWords} />}</Floating>;
}
/** After someone left a report to get help for themselves. */
export function BackFloat({ screen, onPress }: { screen: string; onPress: () => void }) {
  return <Floating worded screen={screen} home="low" high={sizes.floating.height}>{(round, onWords) => <ReportButton icon="chevron-left" label="Back to my report" round={round} onPress={onPress} onWords={onWords} />}</Floating>;
}
/** The way in over a sheet, where Coach cannot be reached. */
export function StartFloat({ screen, onPress }: { screen: string; onPress: () => void }) {
  const styles = useStyles();
  return <Floating screen={screen} home="top" high={sizes.pill.height}>{(round, onWords) => <Tap testID="report-start-over" label="Report a problem" onPress={onPress} style={[styles.pill, round && styles.pillRound]}><Icon name="bug" tone="action" box={size.iconSmall} />{round ? null : <View onLayout={(e) => onWords(e.nativeEvent.layout.width)}><Txt role="bodyStrong" tone="action" numberOfLines={1} maxFontSizeMultiplier={MOST}>Report a problem</Txt></View>}</Tap>}</Floating>;
}

const useStyles = makeStyles(({ c }) => ({
  floating: { position: 'absolute', left: 0, top: 0, userSelect: 'none' as const }, unseen: { opacity: 0 },
  capsule: { height: sizes.floating.height, borderRadius: sizes.floating.borderRadius, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s4 + space.s2, backgroundColor: c.panel, borderWidth: size.line, borderColor: c.line, shadowColor: c.ink, ...sizes.shadow },
  main: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target }, round: { ...sizes.floatRound, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
  stop: { ...sizes.floatStop, backgroundColor: c.quiet, paddingHorizontal: space.s16, justifyContent: 'center' },
  pill: { height: sizes.pill.height, borderRadius: sizes.pill.borderRadius, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s16, backgroundColor: c.panel, shadowColor: c.ink, ...sizes.shadow }, pillRound: { paddingHorizontal: space.s12 },
}));
