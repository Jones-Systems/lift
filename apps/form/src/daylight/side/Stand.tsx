// The person beside the words. One soft field holds them: a tall one when they stand, a low wide one when they lie down, a small
// square in the corner when the words need the width. A fine line runs from the muscle at work to the words that name it.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Muscle } from '../../movements/contract';
import { movementById } from '../../movements/data/movements';
import { Mover } from '../../movements/figure/Mover';
import { useTurn } from '../../movements/useTurn';
import { nameOf } from '../../whole/core/facts';
import { Icon, Tap } from '../../whole/kit';
import { makeStyles, size, useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import type { Spots } from '../shared/person/MuscleNames';
import { working } from '../shared/tokens';
import { boundsOf, centerIn, fitIn, turnOver, type Fit, type Rect } from './fit';
import { k, sizes, tone } from './tokens';

/** Where the words begin on this phone. */
export function useSeam() { const { width, narrow, roomy } = useLook(); return { seam: Math.round(width * (roomy ? k.seamRoomy : narrow ? k.seamNarrow : k.seam)), edge: narrow ? k.edgeNarrow : k.edge, gap: narrow ? k.gap - 4 : k.gap, width }; }

type Nine = [number, number, number, number, number, number, number, number, number];
const nine = (f: Rect, s: Fit['spot']): Nine => [f.x, f.y, f.w, f.h, f.r, s.x, s.y, s.scale, 0];
/** Moves everything to its new place together. */
function useGlide(to: Nine, calm: boolean, ms: number) {
  const [at] = useState(() => to.map((n) => new Animated.Value(n))), key = to.map((n) => Math.round(n * 100)).join();
  useEffect(() => { const run = Animated.parallel(at.map((v, i) => Animated.timing(v, { toValue: to[i], duration: calm ? 1 : ms, easing: Easing.bezier(0.3, 0, 0.1, 1), useNativeDriver: false }))); run.start(); return () => run.stop(); }, [key, calm]); // eslint-disable-line react-hooks/exhaustive-deps
  return at;
}

export type StandProps = {
  id: string; w: number; h: number; /** Stands on the right, with the words on the left. */ mirror?: boolean; /** The color behind them, and what fills it during a rest. */ tint?: string; fill?: string; /** Keeps them on their side even when lying down. */ upright?: boolean; /** How high the low field may be. */ band?: number;
  /** The lit words: the line ends here, before them or, mirrored, after them. */ to?: { x: number; y: number } | null; muscle?: Muscle;
  /** The person waits in a small square here. */ small?: Rect | null; onSmall?: () => void; onTap?: () => void; tapLabel?: string;
  playing?: boolean; beat?: Animated.Value; warm?: boolean; phase?: number; /** How full the field is, from 1 down to 0, for a rest. */ full?: number;
  /** A small button to hold them still. */ hold?: boolean; label?: string; /** Called once the person for a movement is really there. */ onShown?: (id: string) => void; children?: ReactNode;
};
export function Stand({ id, w, h, mirror = false, tint = tone.today, fill = tone.restFull, upright, band, to, muscle, small, onSmall, onTap, tapLabel, playing = true, beat, warm = true, phase, full, hold, label, onShown, children }: StandProps) {
  const { calm, c } = useLook(), styles = useStyles(), showing = useShowing(), { seam } = useSeam(), [shown, setShown] = useState(id), [still, setStill] = useState(false), [fade] = useState(() => new Animated.Value(1)), item = movementById[shown] ?? movementById['calf-raise'];
  const { turn, handlers, onPressIn, wasDrag, stop } = useTurn(calm), spots: Spots = useRef(null), goal = useMemo(() => turnOver(fitIn(id, w, h, seam, { only: upright ? 'stand' : undefined, band }), w, mirror), [band, h, id, mirror, seam, upright, w]), held = useMemo(() => turnOver(fitIn(shown, w, h, seam, { only: upright ? 'stand' : undefined, band }), w, mirror), [band, h, mirror, seam, shown, upright, w]), isSmall = !!small;
  // One movement leaves before the next one comes, so nobody ever jumps from standing to lying.
  useEffect(() => { if (id === shown) { const run = Animated.timing(fade, { toValue: 1, duration: calm ? 1 : k.arrive, delay: calm ? 0 : 90, useNativeDriver: false }); run.start(); return () => run.stop(); } const run = Animated.timing(fade, { toValue: 0, duration: calm ? 1 : k.swap, useNativeDriver: false }); run.start(({ finished }) => { if (finished) setShown(id); }); return () => run.stop(); }, [calm, fade, id, shown]);
  useEffect(() => { onShown?.(shown); }, [onShown, shown]);
  useEffect(() => { stop(); turn.set(held.angle); setStill(false); }, [held.angle, shown, stop, turn]);
  useEffect(() => { if (isSmall) { stop(); turn.set(held.angle); } }, [held.angle, isSmall, stop, turn]);
  // The field is already on its way while they change places.
  const field = small ?? goal.field, spot = small ? centerIn(boundsOf(shown, w, h, held.angle), w, h, small) : held.spot, at = useGlide(nine(field, spot), calm, k.glide), [left, top, wide, high, r, x, y, scale] = at, change = shown !== id, near = useMemo(() => Animated.multiply(left.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }), r), [left, r]), far = useMemo(() => Animated.multiply(Animated.add(left, wide).interpolate({ inputRange: [w - 1, w], outputRange: [1, 0], extrapolate: 'clamp' }), r), [left, r, w, wide]), runs = playing && showing && !calm && !still;
  return <View pointerEvents="box-none" style={{ width: w, height: h }}>
    <Animated.View testID="field" pointerEvents="none" style={[styles.field, { left, top, width: wide, height: high, backgroundColor: tint, borderTopRightRadius: far, borderBottomRightRadius: far, borderTopLeftRadius: near, borderBottomLeftRadius: near }]}>{full === undefined ? null : <Drain full={full} high={field.h} color={fill} />}</Animated.View>
    <Animated.View pointerEvents={isSmall ? 'none' : 'box-none'} style={[styles.fill, { opacity: fade, transform: [{ translateX: x }, { translateY: y }, { scale }] }]} >
      <Mover item={item} hero playing={runs} phase={phase} turn={turn} warm={warm ? 1 : 0} heat={working} spots={spots} beat={beat} label={label ?? `${nameOf(item.id)}, shown by a person`} />
    </Animated.View>
    {isSmall ? null : <View style={[styles.touch, { left: field.x, top: field.y, width: field.w, height: field.h }]} {...handlers}>{onTap ? <Pressable testID="person-large" accessibilityRole="button" accessibilityLabel={tapLabel} style={StyleSheet.absoluteFill} onPressIn={onPressIn} onPress={(e) => { if (!wasDrag(e)) onTap(); }} /> : null}</View>}
    {to && muscle && !isSmall ? <Lead spots={spots} muscle={muscle} to={to} spot={held.spot} roof={held.field.y} rail={mirror ? w - seam - k.gut : to.x - k.leadGap - k.elbow} w={w} h={h} on={!change} key={shown} /> : null}
    {hold && !calm && !isSmall ? <Tap testID="hold-still" label={still ? 'Play the movement' : 'Hold the person still'} onPress={() => setStill(!still)} style={[styles.hold, { left: field.x }, goal.way === 'lie' && { bottom: field.h - size.target }]}><Icon name={still ? 'play' : 'pause'} tone="soft" box={size.iconSmall} color={c.soft} /></Tap> : null}
    {isSmall ? <Tap testID="person" label={`Show ${nameOf(item.id)} large`} onPress={onSmall} style={[styles.touch, { left: small!.x, top: small!.y, width: small!.w, height: small!.h }]}><View /></Tap> : null}
    {children}
  </View>;
}
/** The field empties as a rest runs out. */
function Drain({ full, high, color }: { full: number; high: number; color: string }) {
  const styles = useStyles(), { calm } = useLook(), [at] = useState(() => new Animated.Value(full));
  useEffect(() => { const run = Animated.timing(at, { toValue: full, duration: calm ? 1 : k.drain, easing: Easing.linear, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, full]);
  return <Animated.View style={[styles.drain, { backgroundColor: color, height: at.interpolate({ inputRange: [0, 1], outputRange: [0, high] }) }]} />;
}
/** A path of straight runs with small round corners. */
function bent(points: readonly (readonly [number, number])[]) {
  const at = (n: number) => n.toFixed(1); return points.map(([x, y], i) => {
    const was = points[i - 1], next = points[i + 1]; if (!was) return `M${at(x)} ${at(y)}`; if (!next) return `L${at(x)} ${at(y)}`;
    const a = Math.hypot(x - was[0], y - was[1]), b = Math.hypot(next[0] - x, next[1] - y), r = Math.min(k.bend, a / 2, b / 2), near = (to: readonly [number, number], far: number) => `${at(x + ((to[0] - x) / (far || 1)) * r)} ${at(y + ((to[1] - y) / (far || 1)) * r)}`;
    return `L${near(was, a)}Q${at(x)} ${at(y)} ${near(next, b)}`; }).join('');
}
/** From the muscle to its words: a dot that stays on the muscle, and one line that ends level with the words. */
function Lead({ spots, muscle, to, spot, roof, rail, w, h, on }: { /** Where the line runs up or down, between the person and the words. */ rail: number; /** The top of the field. */ roof: number; spots: Spots; muscle: Muscle; to: { x: number; y: number }; spot: Fit['spot']; w: number; h: number; on: boolean }) {
  const { c, calm } = useLook(), styles = useStyles(), showing = useShowing(), [at, setAt] = useState<[number, number] | null>(null), [seen] = useState(() => new Animated.Value(0)), list = useMemo(() => [muscle], [muscle]), there = !!at && on;
  useEffect(() => { if (!showing) return undefined; const look = () => { const p = spots.current?.(list)?.[0]; if (p) setAt((was) => (was && Math.hypot(was[0] - p[0], was[1] - p[1]) < 0.4 ? was : p)); }; look(); const timer = setInterval(look, k.tick); return () => clearInterval(timer); }, [list, showing, spots]);
  useEffect(() => { const run = Animated.timing(seen, { toValue: there ? 1 : 0, duration: calm ? 1 : 200, delay: there && !calm ? k.glide * 0.6 : 0, useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, seen, there]);
  if (!at) return null; const x = w / 2 + (at[0] - w / 2) * spot.scale + spot.x, y = h / 2 + (at[1] - h / 2) * spot.scale + spot.y, right = rail > to.x, end = right ? Math.min(rail - k.elbow / 2, to.x + k.leadGap) : to.x - k.leadGap, over = roof - k.over;
  // Straight to the seam, along it, and in to the words. Someone right of the seam goes over the top of the field first, so no words are crossed.
  const path = bent((right ? x > rail : x < rail) ? [[x, y], [rail, y], [rail, to.y], [end, to.y]] : [[x, y], [x, over], [rail, over], [rail, to.y], [end, to.y]]);
  return <Animated.View pointerEvents="none" style={[styles.fill, { opacity: seen }]}><Svg width={w} height={h}><Path d={path} stroke={c.ink} strokeWidth={k.lead} strokeLinejoin="round" strokeLinecap="round" fill="none" /><Circle cx={x} cy={y} r={k.dot} fill={c.ink} stroke={c.page} strokeWidth={k.lead} /></Svg></Animated.View>;
}
const useStyles = makeStyles(() => ({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, field: { position: 'absolute', overflow: 'hidden' }, drain: { position: 'absolute', left: 0, right: 0, bottom: 0 }, touch: { position: 'absolute' },
  hold: { position: 'absolute', left: 0, bottom: 0, width: size.target, height: size.target, alignItems: 'center', justifyContent: 'center' },
  spare: sizes.dim,
}));
