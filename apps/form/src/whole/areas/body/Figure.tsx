// The person, standing still, to point at. Drag to turn, or tap Front and Back, as in the movement library. A ring marks each place.
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, View, type GestureResponderEvent } from 'react-native';
import { movementById, Mover } from '../../../movements';
import type { Muscle } from '../../../movements/contract';
import { muscles } from '../../../movements/data/muscles';
import type { Point } from '../../../movements/figure/athlete/contract';
import { camera, project } from '../../../movements/figure/athlete/space';
import { clipFor } from '../../../movements/figure/clips';
import { spotOf, useTurn } from '../../../movements/useTurn';
import { sided, titlePlace, type Place, type Side } from '../../core/care';
import { Chip, OpenLists } from '../../kit';
import { makeStyles, motion, size, space, useLook } from '../../look';
import { sizes } from './tokens';

/** Standing tall with the arms down, seen straight on. */
const STANDING = 'calf-raise', item = movementById[STANDING], clip = clipFor(STANDING), pose = clip.pose(0);
/** The same front and back as the week by body part. */
const VIEW = { front: 62, back: -118 } as const;
const isMuscle = (x: Place): x is Muscle => x in muscles;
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
  const styles = useStyles(), open = useContext(OpenLists), { calm } = useLook(), [facing, setFacing] = useState<Facing>(() => facingOf(picked ?? kept[0])), [wide, setWide] = useState(0), [square, setSquare] = useState(true);
  const turning = useTurn(calm, undefined, VIEW[facing]), { turn, face } = turning, pick = useRef<((x: number, y: number) => Muscle | null) | null>(null), [zoom] = useState(() => new Animated.Value(near ? 1 : 0));
  useEffect(() => { face(VIEW[facing]); }, [facing, face]);
  // Turned by hand, the nearer side comes round once the finger rests. The rings wait until the person faces front or back.
  useEffect(() => {
    let rest: ReturnType<typeof setTimeout> | undefined;
    const moved = () => {
      const off = (((turn.value - VIEW.front) % 360) + 360) % 360, side: Facing = off < 90 || off > 270 ? 'front' : 'back', gap = side === 'front' ? Math.min(off, 360 - off) : Math.abs(off - 180);
      setSquare(gap < 1); clearTimeout(rest); rest = setTimeout(() => { setFacing(side); if (gap >= 1) face(VIEW[side]); }, sizes.settle.wait);
    };
    turn.watch.add(moved); return () => { clearTimeout(rest); turn.watch.delete(moved); };
  }, [turn, face]);
  // A place picked by name may be on the other side.
  useEffect(() => { if (!picked) return; const m = marks.find((x) => same(x, picked)); if (m && !shows(m, facing)) setFacing(facingOf(picked)); }, [picked]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const run = Animated.timing(zoom, { toValue: near ? 1 : 0, duration: calm ? 0 : motion.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [near, calm, zoom]);
  // The drawing keeps its full height and the frame closes round it, so coming near never redraws the person.
  const full = tall, close = useRef(near ?? tall); if (near) close.current = near;
  const spots = useMemo(() => {
    if (!wide) return []; const view = camera(clip, wide / full, VIEW[facing]);
    return marks.filter((m) => shows(m, facing)).map((m) => { const [x, y] = project(view, m.at); return { ...m, x: (x + 1) / 2 * wide, y: (1 - y) / 2 * full }; });
  }, [wide, full, facing]);
  const on = picked ? spots.filter((m) => same(m, picked)) : [], here = spots.filter((m) => !on.includes(m) && kept.some((k) => same(m, k)));
  // A joint right under the finger comes first, then the muscle the library finds there, then whatever is nearest.
  const tap = (e: GestureResponderEvent) => {
    if (turning.wasDrag(e) || !square) return; const [x, y] = spotOf(e), list = spots.map((m) => ({ m, off: Math.hypot(m.x - x, m.y - y) })).sort((a, b) => a.off - b.off), joint = list.find((a) => !isMuscle(a.m.place) && a.off < full * sizes.reach.joint), muscle = joint ? null : pick.current?.(x, y);
    const best = joint ?? list.find((a) => a.m.place === muscle) ?? list.find((a) => a.off < sizes.reach.width); if (best) onPick?.({ place: best.m.place, side: best.m.side });
  };
  const scale = sizes.near.scale, aims = on.length ? on : here.slice(0, 1), aim = aims.length ? { x: aims.reduce((n, m) => n + m.x, 0) / aims.length, y: aims.reduce((n, m) => n + m.y, 0) / aims.length } : undefined, from = (full - close.current) / 2;
  const move = { transform: [{ translateX: zoom.interpolate({ inputRange: [0, 1], outputRange: [0, aim ? (wide / 2 - aim.x) * scale : 0] }) }, { translateY: zoom.interpolate({ inputRange: [0, 1], outputRange: [0, aim ? (full / 2 - aim.y) * scale - from : 0] }) }, { scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, aim ? scale : 1] }) }] };
  // The library paints both sides, so one side alone keeps to its ring.
  const words = picked && on.length ? titlePlace(picked) : '', paint = picked && isMuscle(picked.place) && !picked.side ? picked.place : null;
  return <Animated.View testID={testID} style={[styles.frame, open && styles.frameOpen, LIVE && { height: zoom.interpolate({ inputRange: [0, 1], outputRange: [full, close.current] }) }]} onLayout={(e) => setWide(e.nativeEvent.layout.width)}>
    {LIVE ? <Animated.View style={[styles.full, { height: full }, move]} {...(onPick ? turning.handlers : null)}>
      {wide ? <Mover item={item} hero playing={false} phase={0} turn={turn} pick={pick} warm={paint ? sizes.paint.warm : 0} focus={paint} label={`A person standing, seen from the ${facing}${words ? `. ${words} marked` : ''}`} /> : null}
      {square ? here.map((m) => <View key={`${m.place}-${m.side}`} pointerEvents="none" style={[styles.ring, { left: m.x, top: m.y }]}><View style={styles.core} /></View>) : null}
      {square && !paint ? on.map((m) => <Animated.View key={`on-${m.place}-${m.side}`} pointerEvents="none" style={[styles.ring, styles.on, { left: m.x, top: m.y, transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, sizes.near.mark] }) }] }]}><View style={styles.core} /></Animated.View>) : null}
      {onPick ? <Pressable testID="figure-touch" accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" onPressIn={turning.onPressIn} onPress={tap} style={styles.touch} /> : null}
    </Animated.View> : null}
    {LIVE && !near ? <View accessibilityRole="radiogroup" accessibilityLabel="Side of the body" style={styles.turn}><Chip role="radio" testID="front" label="Front" on={facing === 'front'} onPress={() => setFacing('front')} /><Chip role="radio" testID="back-side" label="Back" on={facing === 'back'} onPress={() => setFacing('back')} /></View> : null}
  </Animated.View>;
}
const useStyles = makeStyles(({ c }) => ({
  frame: { backgroundColor: c.stage, borderRadius: size.radius, overflow: 'hidden' }, frameOpen: { backgroundColor: undefined, borderRadius: 0, marginHorizontal: -size.gutter }, full: { position: 'absolute', left: 0, right: 0, top: 0 }, touch: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, ...sizes.pointer } as object,
  ring: { position: 'absolute', ...sizes.ring, alignItems: 'center', justifyContent: 'center' }, on: { borderColor: c.panel }, core: { ...sizes.core, backgroundColor: c.care, borderColor: c.panel },
  turn: { position: 'absolute', left: space.s12, bottom: space.s12, gap: space.s8, alignItems: 'flex-start' },
}));
