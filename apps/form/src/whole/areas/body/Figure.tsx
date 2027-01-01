// The person, standing still, to point at. Front and back turn into each other, and a ring marks each place.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, View, type GestureResponderEvent } from 'react-native';
import { makeTurn, movementById, Mover } from '../../../movements';
import type { Point } from '../../../movements/figure/athlete/contract';
import { camera, project } from '../../../movements/figure/athlete/space';
import { clipFor } from '../../../movements/figure/clips';
import { sided, titlePlace, type Place, type Side } from '../../core/care';
import { Chip } from '../../kit';
import { makeStyles, motion, size, space, useLook } from '../../look';
import { sizes } from './tokens';

/** Standing tall with the arms down, seen straight on. */
const STANDING = 'calf-raise', item = movementById[STANDING], clip = clipFor(STANDING), pose = clip.pose(0);
const FRONT = 90 - clip.azimuth, BACK = FRONT + 180;
export type Facing = 'front' | 'back';
export type Where = { place: Place; side?: Side };
type Mark = Where & { at: Point; faces: Facing | 'both' };
const mid = (a: Point, b: Point, k = 0.5): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], up = ([x, y, z]: Point, dy: number, dz = 0): Point => [x, y + dy, z + dz];
const marks: readonly Mark[] = (() => {
  const shoulders = mid(pose.left.shoulder, pose.right.shoulder), { pelvis } = pose, one = (place: Place, at: Point, faces: Mark['faces']): Mark => ({ place, at, faces });
  const pair = (place: Place, at: (limb: typeof pose.left, out: 1 | -1) => Point, faces: Mark['faces']): Mark[] => [{ place, side: 'left', at: at(pose.left, -1), faces }, { place, side: 'right', at: at(pose.right, 1), faces }];
  return [
    one('head', up(pose.head, 0.05), 'both'), one('neck', up(pose.neck, -0.01), 'both'), one('chest', up(shoulders, -0.1), 'front'), one('upper-back', up(shoulders, -0.12), 'back'), one('middle', up(pelvis, 0.2), 'front'), one('lower-back', up(pelvis, 0.15), 'back'),
    ...pair('shoulders', (l) => up(l.shoulder, 0.01), 'both'), ...pair('front-arms', (l) => mid(l.shoulder, l.elbow, 0.55), 'front'), ...pair('back-arms', (l) => mid(l.shoulder, l.elbow, 0.55), 'back'), ...pair('elbow', (l) => l.elbow, 'both'), ...pair('forearms', (l) => mid(l.elbow, l.wrist), 'both'), ...pair('wrist', (l) => mid(l.wrist, l.grip, 0.3), 'both'),
    ...pair('hip', (l, o) => up(l.hip, 0.03, o * 0.035), 'front'), ...pair('glutes', (l) => up(l.hip, -0.02), 'back'), ...pair('front-thighs', (l) => mid(l.hip, l.knee, 0.5), 'front'), ...pair('back-thighs', (l) => mid(l.hip, l.knee, 0.55), 'back'), ...pair('knee', (l) => l.knee, 'both'),
    ...pair('shin', (l) => mid(l.knee, l.ankle, 0.5), 'front'), ...pair('calves', (l) => mid(l.knee, l.ankle, 0.35), 'back'), ...pair('ankle', (l) => l.ankle, 'both'),
  ];
})();
const same = (a: Where, b: Where) => a.place === b.place && (!sided(a.place) || !a.side || !b.side || a.side === b.side);
const shows = (m: Mark, facing: Facing) => m.faces === 'both' || m.faces === facing;
/** The side of the body that shows a place. Front when both do. */
export const facingOf = (x?: Where | null): Facing => (x && marks.find((m) => same(m, x))?.faces === 'back' ? 'back' : 'front');
/** Only the web draws the person live. Elsewhere the names stand in for pointing. */
const LIVE = Platform.OS === 'web';

export function Figure({ kept = [], picked, onPick, near, tall, testID }: {
  /** Places already being looked after. */ kept?: readonly Where[]; picked?: Where | null; /** Makes the body something to point at. */ onPick?: (where: Where) => void;
  /** Comes close to the picked place, in a frame this high. */ near?: number; tall: number; testID?: string;
}) {
  const styles = useStyles(), { calm } = useLook(), [facing, setFacing] = useState<Facing>(() => facingOf(picked ?? kept[0])), [wide, setWide] = useState(0), [still, setStill] = useState(true);
  const [turn] = useState(() => makeTurn(facing === 'front' ? FRONT : BACK)), [spin] = useState(() => new Animated.Value(turn.value)), [zoom] = useState(() => new Animated.Value(near ? 1 : 0)), first = useRef(true);
  useEffect(() => { const id = spin.addListener(({ value }) => turn.set(value)); return () => spin.removeListener(id); }, [spin, turn]);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; } const to = facing === 'front' ? FRONT : BACK; if (calm) { spin.setValue(to); return undefined; }
    setStill(false); const run = Animated.timing(spin, { toValue: to, duration: motion.move * 1.6, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(({ finished }) => { if (finished) setStill(true); }); return () => run.stop();
  }, [facing, calm, spin]);
  // A place picked by name may be on the other side.
  useEffect(() => { if (!picked) return; const m = marks.find((x) => same(x, picked)); if (m && !shows(m, facing)) setFacing(facingOf(picked)); }, [picked]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const run = Animated.timing(zoom, { toValue: near ? 1 : 0, duration: calm ? 0 : motion.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [near, calm, zoom]);
  // The drawing keeps its full height and the frame closes round it, so coming near never redraws the person.
  const full = tall, close = useRef(near ?? tall); if (near) close.current = near;
  const spots = useMemo(() => {
    if (!wide) return []; const view = camera(clip, wide / full, facing === 'front' ? FRONT : BACK);
    return marks.filter((m) => shows(m, facing)).map((m) => { const [x, y] = project(view, m.at); return { ...m, x: (x + 1) / 2 * wide, y: (1 - y) / 2 * full }; });
  }, [wide, full, facing]);
  const on = picked ? spots.filter((m) => same(m, picked)) : [], here = spots.filter((m) => !on.includes(m) && kept.some((k) => same(m, k)));
  const tap = (e: GestureResponderEvent) => {
    const n = e.nativeEvent as unknown as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number }, x = n.offsetX ?? n.locationX, y = n.offsetY ?? n.locationY; if (x === undefined || y === undefined || !still) return;
    const [best] = spots.map((m) => ({ m, off: Math.hypot(m.x - x, m.y - y) })).sort((a, b) => a.off - b.off); if (best && best.off < sizes.reach.width) onPick?.({ place: best.m.place, side: best.m.side });
  };
  const scale = sizes.near.scale, aims = on.length ? on : here.slice(0, 1), aim = aims.length ? { x: aims.reduce((n, m) => n + m.x, 0) / aims.length, y: aims.reduce((n, m) => n + m.y, 0) / aims.length } : undefined, from = (full - close.current) / 2;
  const move = { transform: [{ translateX: zoom.interpolate({ inputRange: [0, 1], outputRange: [0, aim ? (wide / 2 - aim.x) * scale : 0] }) }, { translateY: zoom.interpolate({ inputRange: [0, 1], outputRange: [0, aim ? (full / 2 - aim.y) * scale - from : 0] }) }, { scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, aim ? scale : 1] }) }] };
  const words = picked && on.length ? titlePlace(picked) : '';
  return <Animated.View testID={testID} style={[styles.frame, LIVE && { height: zoom.interpolate({ inputRange: [0, 1], outputRange: [full, close.current] }) }]} onLayout={(e) => setWide(e.nativeEvent.layout.width)}>
    {LIVE ? <Animated.View style={[styles.full, { height: full }, move]}>
      {wide ? <Mover item={item} hero playing={false} phase={0} turn={turn} label={`A person standing, seen from the ${facing}${words ? `. ${words} marked` : ''}`} /> : null}
      {still ? here.map((m) => <View key={`${m.place}-${m.side}`} pointerEvents="none" style={[styles.ring, { left: m.x, top: m.y }]}><View style={styles.core} /></View>) : null}
      {still ? on.map((m) => <Animated.View key={`on-${m.place}-${m.side}`} pointerEvents="none" style={[styles.ring, styles.on, { left: m.x, top: m.y, transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, sizes.near.mark] }) }] }]}><View style={styles.core} /></Animated.View>) : null}
      {onPick ? <Pressable testID="figure-touch" accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" onPress={tap} style={styles.touch} /> : null}
    </Animated.View> : null}
    {LIVE && !near ? <View accessibilityRole="radiogroup" accessibilityLabel="Side of the body" style={styles.turn}><Chip role="radio" testID="front" label="Front" on={facing === 'front'} onPress={() => setFacing('front')} /><Chip role="radio" testID="back-side" label="Back" on={facing === 'back'} onPress={() => setFacing('back')} /></View> : null}
  </Animated.View>;
}
const useStyles = makeStyles(({ c }) => ({
  frame: { backgroundColor: c.stage, borderRadius: size.radius, overflow: 'hidden' }, full: { position: 'absolute', left: 0, right: 0, top: 0 }, touch: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, ...sizes.pointer } as object,
  ring: { position: 'absolute', ...sizes.ring, alignItems: 'center', justifyContent: 'center' }, on: { borderColor: c.panel }, core: { ...sizes.core, backgroundColor: c.care, borderColor: c.panel },
  turn: { position: 'absolute', left: space.s12, bottom: space.s12, gap: space.s8, alignItems: 'flex-start' },
}));
