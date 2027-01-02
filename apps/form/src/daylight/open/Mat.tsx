// The stage at the top of a screen: one large person on a mat, a plain round shape behind them, the names of the muscles at work,
// and two round buttons. Drag to turn. The page below rises into it in one soft curve.
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { camera } from '../../movements/figure/athlete/space';
import { clipFor } from '../../movements/figure/clips';
import { Mover } from '../../movements/figure/Mover';
import type { Muscle } from '../../movements/contract';
import { movementById } from '../../movements/data/movements';
import { Icon as Line } from '../../movements/icons';
import { spotOf, useTurn } from '../../movements/useTurn';
import { nameOf } from '../../whole/core/facts';
import { Icon, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import { MuscleNames, type Spots } from '../shared/person/MuscleNames';
import { lift, wash } from '../shared/tokens';
import { k, sizes } from './tokens';

/** How much smaller a person gets so the whole movement stays inside a square of this side. */
const fitted = (id: string, side: number, w: number, h: number) => { const clip = clipFor(id), high = (wide: number) => { const m = camera(clip, wide); return Math.hypot(m[1], m[5], m[9]); }; return (side * high(1)) / (h * high(w / h)); };
/** Nobody needs to be told twice that the person turns. */
let told = false;

export type MatProps = {
  id: string; h: number; /** Room kept free above the person. */ top?: number;
  /** Names the muscles at work, with a line to each. */ tags?: boolean; /** Colors them. */ warm?: boolean;
  /** Keeps going until someone pauses it; `stands` holds the start. */ pose?: 'plays' | 'stands'; /** Something else has the screen. */ held?: boolean;
  /** Where in the movement to be, for a count that leads. */ phase?: number;
  /** The person waits in a small square here, and the words take their place. */ small?: { x: number; y: number; side: number } | null; onSmall?: () => void;
  /** A quick swipe across the person, to the next one or the one before. A slow drag still turns them. */ onSwipe?: (way: 1 | -1) => void; /** A tap on the large person. */ onTap?: () => void;
  /** Follows each repetition, for `useRounds`. */ beat?: Animated.Value; /** Moves the person aside, as a share of the width, to leave room for words. */ shift?: number;
  /** A ring around the person, from 0 to 1. */ ring?: number; /** The page brings its own curve. */ bare?: boolean; /** Words that stand where the hint would. */ quiet?: boolean; /** Keeps the person above something at the foot. */ low?: number; /** Keeps the muscle names below something at the top. */ head?: number;
  controls?: boolean; /** Keeps the buttons and names clear of something at the foot. */ foot?: number; children?: ReactNode; testID?: string; label?: string;
};
export function Mat({ id, h, top = 0, tags, warm, pose = 'plays', held, phase, small, onSmall, onTap, onSwipe, controls: asked = true, foot = 0, children, testID = 'mat', label, beat, shift = 0, ring, bare, quiet, low = 0, head }: MatProps) {
  const { c, calm, width: w, roomy } = useLook(), styles = useStyles(), showing = useShowing(), item = movementById[id] ?? movementById['calf-raise'];
  const [choice, setChoice] = useState<boolean | null>(null), playing = pose === 'plays' && (choice ?? !calm) && showing && !held, [hint, setHint] = useState(!told), [focus, setFocus] = useState<Muscle | null>(null);
  const turned = useCallback(() => { told = true; setHint(false); }, []), { turn, handlers, onPressIn, wasDrag, nudge, stop } = useTurn(calm, turned, 0, onSwipe), spots: Spots = useRef(null), pick = useRef<((x: number, y: number) => Muscle | null) | null>(null);
  useEffect(() => { stop(); turn.set(0); setFocus(null); setChoice(null); }, [id, stop, turn]);
  useEffect(() => { if (!hint) return undefined; const timer = setTimeout(() => { told = true; setHint(false); }, k.hint); return () => clearTimeout(timer); }, [hint]);
  const list = useMemo(() => [item.main[0], item.also[0] ?? item.main[1]].filter(Boolean) as Muscle[], [item]);

  // The person's own box, and how it goes into the square.
  const high = Math.max(1, h - top - k.curve * 0.55 - low), controls = asked && high > k.controlsNeed, isSmall = !!small, [at] = useState(() => new Animated.Value(isSmall ? 1 : 0)), spot = useRef(small); if (small) spot.current = small;
  useEffect(() => { if (isSmall) turn.set(0); const run = Animated.timing(at, { toValue: isSmall ? 1 : 0, duration: calm ? 1 : k.moves, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, isSmall, turn]);
  const go = (to: number, from = 0) => at.interpolate({ inputRange: [0, 1], outputRange: [from, to] }), box = spot.current, move = box ? { transform: [{ translateX: go(box.x + box.side / 2 - w / 2) }, { translateY: go(box.y + box.side / 2 - top - high / 2) }, { scale: go(fitted(id, box.side, w, high), 1) }] } : null;
  const radius = Math.min(w * k.discWide, high * k.disc), aside = w * shift;
  return <View testID={testID} style={[styles.stage, { height: h }]}>
    <Ground w={w} h={h} disc={{ x: w / 2 + aside, y: top + high * 0.5, r: radius }} at={at} ring={ring} />
    {box ? <Animated.View pointerEvents="none" style={[styles.square, { left: box.x, top: box.y, width: box.side, height: box.side, opacity: at }]} /> : null}
    <Animated.View style={[styles.person, { top, height: high, left: aside, right: -aside }, move]} pointerEvents={isSmall ? 'none' : 'auto'} {...(isSmall ? null : handlers)}>
      <Mover item={item} hero playing={playing} phase={phase ?? (pose === 'stands' ? 0 : undefined)} turn={turn} warm={(warm || tags) && !isSmall ? 1 : 0} focus={focus} spots={spots} pick={pick} beat={beat} label={label ?? `${nameOf(item.id)}, shown by a person`} />
      {isSmall ? null : <Pressable accessible={false} testID="mat-tap" style={StyleSheet.absoluteFill} onPressIn={onPressIn} onPress={(e) => { if (wasDrag(e)) return; const hit = tags ? pick.current?.(...spotOf(e)) ?? null : null; if (hit && list.includes(hit)) setFocus(focus === hit ? null : hit); else if (focus) setFocus(null); else onTap?.(); }} />}
      {tags && !isSmall && !roomy && high > k.tagsNeed ? <MuscleNames key={item.id} spots={spots} list={list} helping={item.also} w={w} h={high} head={head} up={item.family === 'back' ? k.overBack : 0} aside={head ? sizes.glass.width + space.s8 : 0} foot={foot + (controls ? k.tagGap : 0)} focus={focus} onFocus={setFocus} /> : null}
    </Animated.View>
    {box && isSmall && onSmall ? <Tap testID="person" label={`Show ${nameOf(item.id)} large`} onPress={onSmall} style={[styles.squareTap, { left: box.x, top: box.y, width: box.side, height: box.side }]}><View /></Tap> : null}
    {children ? <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>{children}</View> : null}
    {hint && !isSmall && !roomy && controls && !quiet ? <View pointerEvents="none" style={[styles.hint, { bottom: k.curve + space.s12 + foot }]}><Txt role="caption">{onSwipe ? 'Swipe for the next' : 'Drag to turn'}</Txt></View> : null}
    {controls && !isSmall ? <View pointerEvents="box-none" style={[styles.controls, { bottom: k.curve + space.s8 + foot }]}>
      <Glass icon="turn" label="Turn the person" testID="mat-turn" onPress={() => { turned(); nudge(); }} />
      {pose === 'plays' && phase === undefined ? <Glass icon={playing ? 'pause' : 'play'} label={playing ? 'Hold the person still' : 'Play the movement'} testID="mat-play" onPress={() => setChoice(!(choice ?? !calm))} /> : null}
    </View> : null}
    {bare ? null : <Curve />}
  </View>;
}
/** A light round button that stands on the stage. */
export function Glass({ icon, label, onPress, testID, on }: { icon: IconName | 'turn'; label: string; onPress: () => void; testID?: string; on?: boolean }) {
  const styles = useStyles(), { c } = useLook();
  return <Tap testID={testID} label={label} chosen={on} onPress={onPress} down={styles.glassDown} style={styles.glass}>{icon === 'turn' ? <Line name="turn" color={c.ink} /> : <Icon name={icon} box={size.iconSmall + space.s2} tone={on ? 'action' : 'ink'} />}</Tap>;
}
/** The page's edge: one soft curve, the same under every stage. */
export function Curve() {
  const { c } = useLook(), styles = useStyles();
  return <View pointerEvents="none" style={styles.curve}><Svg width="100%" height={k.curve + 1} viewBox="0 0 400 27" preserveAspectRatio="none"><Path d="M0 20C92 3 178 0 262 7C322 12 364 15 400 10V27H0Z" fill={c.page} /></Svg></View>;
}
/** The stage's color, fading into the page: behind the title of every page that no person leads. */
export function Fade() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ''), { c, width } = useLook();
  return <Svg width={width} height={k.pageTop} aria-hidden><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.stage} /><Stop offset="1" stopColor={c.page} /></LinearGradient></Defs><Rect width={width} height={k.pageTop} fill={`url(#${id})`} /></Svg>;
}
/** Aqua into pale green, with a plain round shape behind the person. Nothing in it is a picture of anything. */
export function Ground({ w, h, disc, at, ring }: { w: number; h: number; disc?: { x: number; y: number; r: number }; at?: Animated.Value; ring?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ''), styles = useStyles(), { palette, c } = useLook(), plain = palette !== 'day', round = 2 * Math.PI * (disc?.r ?? 0);
  return <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={plain ? c.stage : wash.aquaDeep} /><Stop offset="1" stopColor={plain ? c.stage : wash.leaf} /></LinearGradient></Defs><Rect width={w} height={h} fill={`url(#${id})`} /></Svg>
    {disc ? <Animated.View style={[styles.disc, at && { opacity: at.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}><Svg width={w} height={h}><Circle cx={disc.x} cy={disc.y} r={disc.r} fill={c.panel} fillOpacity={0.62} />{ring === undefined ? null : <><Circle cx={disc.x} cy={disc.y} r={disc.r} fill="none" stroke={c.panel} strokeWidth={k.ring} /><Circle cx={disc.x} cy={disc.y} r={disc.r} fill="none" stroke={c.action} strokeWidth={k.ring} strokeLinecap="round" strokeDasharray={`${round * Math.max(0.001, ring)} ${round}`} transform={`rotate(-90 ${disc.x} ${disc.y})`} /></>}</Svg></Animated.View> : null}
  </View>;
}

const useStyles = makeStyles(({ c }) => ({
  stage: { overflow: 'hidden', backgroundColor: c.stage }, person: { position: 'absolute', left: 0, right: 0 }, disc: { position: 'absolute', top: 0, left: 0 },
  square: { position: 'absolute', backgroundColor: c.panel, ...sizes.square }, squareTap: { position: 'absolute', ...sizes.square },
  controls: { position: 'absolute', right: space.s12, gap: space.s8 }, glass: { ...sizes.glass, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, glassDown: { backgroundColor: c.quiet },
  hint: { position: 'absolute', left: space.s16, backgroundColor: c.panel, ...sizes.tag, paddingHorizontal: space.s12, justifyContent: 'center' },
  curve: { position: 'absolute', left: 0, right: 0, ...sizes.edge },
}));
