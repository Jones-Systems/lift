// The teacher: the app's 3D person doing a lesson's movement, with marks that stay on the ankle, the heel or the knee as the body
// moves and turns. It fills the box it is given and draws no background, so each version can set its own stage.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import type { Muscle } from '../../movements/contract';
import type { Limb, Point } from '../../movements/figure/athlete/contract';
import { camera, project } from '../../movements/figure/athlete/space';
import type { Turn } from '../../movements/figure/figure';
import { Mover } from '../../movements/figure/Mover';
import { useTurn } from '../../movements/useTurn';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useShowing } from '../../whole/place';
import { clipOf, itemOf, keepTeachClips, phaseAt, sayShow, showsBoth, type Show } from './clips';
import { useSize } from './size';
import { mark } from './tokens';

keepTeachClips();
export type Side = 'left' | 'right';
export type Joint = keyof Limb | 'heel' | 'head' | 'pelvis';
/** Something drawn on the person. `good` is green, otherwise it is amber: worth noticing, never an alarm. */
export type Mark =
  /** How far the shin has tipped over the foot, or the thigh from upright. */ | { kind: 'bend'; at: 'ankle' | 'hip'; side?: Side; good?: boolean; word?: string }
  /** A ring on one place. */ | { kind: 'spot'; at: Joint; side?: Side; good?: boolean; word?: string }
  /** A line through places on one side, such as hip, knee and toe. */ | { kind: 'line'; through: readonly Joint[]; side?: Side; good?: boolean; word?: string }
  /** How high a place gets on the right and on the left, side by side. Only for movements that do one side, then the other. */ | { kind: 'heights'; at: Joint };

const placeOf = (limb: Limb, pose: { head: Point; pelvis: Point }, at: Joint): Point => {
  if (at === 'head' || at === 'pelvis') return pose[at]; if (at !== 'heel') return limb[at];
  const [ax, ay, az] = limb.ankle, [tx, , tz] = limb.toe, d = Math.hypot(tx - ax, tz - az) || 1; return [ax - ((tx - ax) / d) * mark.heel, ay - 0.07, az - ((tz - az) / d) * mark.heel];
};
/** Where a place on the body is in a picture of `w` by `h`. */
export function spotIn(show: Show, phase: number, at: Joint, side: Side, w: number, h: number, turned = 0, /** From `useSize`. */ size = 1): { x: number; y: number } {
  const clip = clipOf(show), pose = clip.pose(phase), [x, y] = project(camera(clip, w / h, turned), placeOf(pose[side], pose, at)); return { x: ((x * size + 1) / 2) * w, y: ((1 - y * size) / 2) * h };
}

/** The teacher's own clock. `done` counts full times through, so a lesson can move on or ask something after two. */
export function useTeachClock(show: Show, playing: boolean, from = 0): { phase: number; done: number } {
  const [now, setNow] = useState({ show, phase: from, done: 0 }), fresh = now.show === show ? now : { show, phase: from, done: 0 };
  useEffect(() => { setNow({ show, phase: from, done: 0 }); }, [show, from]);
  useEffect(() => {
    if (!playing) return undefined; const { durationMs } = clipOf(show); let frame = 0, last = 0;
    const step = (t: number) => { if (!last) last = t; if (t - last >= mark.frame) { const by = Math.min(200, t - last) / durationMs; last = t; setNow((was) => { const next = was.phase + by; return { show, phase: next % 1, done: was.done + Math.floor(next) }; }); } frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step); return () => cancelAnimationFrame(frame);
  }, [show, playing]);
  return fresh;
}

export type TeacherProps = {
  show: Show; w: number; h: number; /** Where in the movement, 0 to 1 and back. From `useTeachClock`, or `phaseAt(share)` while a finger leads. */ phase: number;
  marks?: readonly Mark[]; /** Degrees away from the movement's own view. */ face?: number; /** Goes closer to one place. */ near?: { at: Joint; side?: Side; by: number } | null;
  /** Colors the muscles at work. */ warm?: boolean; focus?: Muscle | null; /** People can turn the person by dragging sideways. */ turns?: boolean; label?: string; testID?: string; /** Laid over the person, in the person's own box. */ children?: (at: { spot: (at: Joint, side?: Side) => { x: number; y: number } }) => ReactNode;
};
export function Teacher({ show, w, h, phase, marks, face = 0, near, warm, focus = null, turns = true, label, testID = 'teacher', children }: TeacherProps) {
  const { calm } = useLook(), item = useMemo(() => itemOf(show), [show]), { turn, handlers, face: go } = useTurn(calm), angle = useAngle(turn), fits = useSize(show, w / h, !!marks?.length || !!near || !!children), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; turn.set(face); } else go(face); }, [face, show, turn, go]);
  const still = showsBoth(show) ? 0.25 : 0.47, aim = near ? spotIn(show, still, near.at, near.side ?? 'right', w, h, face, fits) : null, by = near?.by ?? 1, [view] = useState(() => new Animated.Value(near ? 1 : 0)), held = useRef({ x: w / 2, y: h / 2, by: 1 }); if (aim) held.current = { ...aim, by };
  useEffect(() => { const run = Animated.timing(view, { toValue: near ? 1 : 0, duration: calm ? 1 : mark.zoom, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, near, view]);
  const to = held.current, move = { transform: [{ translateX: view.interpolate({ inputRange: [0, 1], outputRange: [0, (w / 2 - to.x) * to.by] }) }, { translateY: view.interpolate({ inputRange: [0, 1], outputRange: [0, (h * 0.56 - to.y) * to.by] }) }, { scale: view.interpolate({ inputRange: [0, 1], outputRange: [1, to.by] }) }] };
  // The shared figure puts its waiting picture back at exactly the start and half way. Once the person has moved, both are stepped past.
  const gone = useRef<Show | null>(null); if (phase) gone.current = show;
  const at = Math.abs(phase - 0.5) < 1e-4 ? 0.5001 : !phase && gone.current === show ? 1e-4 : phase, spot = (joint: Joint, side: Side = 'right') => spotIn(show, at, joint, side, w, h, angle, fits);
  return <View testID={testID} style={{ width: w, height: h }} {...(turns ? handlers : null)}>
    <Animated.View style={[StyleSheet.absoluteFill, move]}>
      <Mover hero item={item} playing={false} glide={!calm} phase={at} turn={turn} warm={warm || focus ? 1 : 0} focus={focus} label={label ?? `${sayShow(show)}, shown by a person`} />
      {marks?.length ? <Arrives of={show} calm={calm}><Marks show={show} marks={marks} phase={at} w={w} h={h} angle={angle} fits={fits} shrink={near ? 1 / by : 1} /></Arrives> : null}
      {children?.({ spot })}
    </Animated.View>
  </View>;
}
/** Marks wait while the person moves over to the next movement, then come in where the body is. */
function Arrives({ of, calm, children }: { of: Show; calm: boolean; children: ReactNode }) {
  const [seen] = useState(() => new Animated.Value(1)), last = useRef(of);
  useLayoutEffect(() => {
    if (last.current === of) return undefined;
    last.current = of; if (calm) return undefined;
    seen.setValue(0); const run = Animated.timing(seen, { toValue: 1, duration: mark.comes, delay: mark.waits, useNativeDriver: false }); run.start(); return () => { run.stop(); seen.setValue(1); };
  }, [calm, of, seen]);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: seen }]}>{children}</Animated.View>;
}
function useAngle(turn: Turn) { const [angle, setAngle] = useState(turn.value); useEffect(() => { const moved = () => setAngle(turn.value); turn.watch.add(moved); return () => { turn.watch.delete(moved); }; }, [turn]); return angle; }

function Marks({ show, marks, phase, w, h, angle, fits, shrink }: { show: Show; marks: readonly Mark[]; phase: number; w: number; h: number; angle: number; fits: number; shrink: number }) {
  const { c } = useLook(), styles = useStyles(), clip = clipOf(show), view = camera(clip, w / h, angle), pose = clip.pose(phase), tags: { x: number; y: number; word: string; good: boolean; /** Which way the word goes from its place. */ to?: Side }[] = [];
  const dot = (p: Point) => { const [x, y] = project(view, p); return { x: ((x * fits + 1) / 2) * w, y: ((1 - y * fits) / 2) * h }; }, tone = (good?: boolean) => (good ? c.action : c.care), line = mark.line * shrink;
  const drawn = marks.map((m, i) => {
    if (m.kind === 'heights') {
      const ends = ([['right', 0.25], ['left', 0.75]] as const).map(([side, when]) => { const then = clip.pose(when); return { side, ...dot(placeOf(then[side], then, m.at)) }; });
      // The same color for both, the right one drawn to the right and the left one to the left.
      const mid = (ends[0].x + ends[1].x) / 2; return ends.map((e) => { const way = e.side === 'right' ? 1 : -1, x = mid + way * mark.level * 0.3; tags.push({ x: mid + way * mark.level * 1.3 - way * mark.ring, y: e.y, word: e.side === 'right' ? 'Right' : 'Left', good: true, to: e.side }); return <Line key={`${i}-${e.side}`} x1={x} x2={x + way * mark.level} y1={e.y} y2={e.y} stroke={c.action} strokeWidth={line} strokeLinecap="round" />; });
    }
    const side = m.side ?? 'right', limb = pose[side];
    if (m.kind === 'spot') { const p = dot(placeOf(limb, pose, m.at)); if (m.word) tags.push({ ...p, word: m.word, good: !!m.good }); return <Circle key={i} cx={p.x} cy={p.y} r={mark.ring * shrink} fill="none" stroke={tone(m.good)} strokeWidth={line} />; }
    if (m.kind === 'line') { const list = m.through.map((j) => dot(placeOf(limb, pose, j))); if (m.word) tags.push({ ...list[Math.floor(list.length / 2)], word: m.word, good: !!m.good }); return [<Path key={`${i}-p`} d={`M${list.map((p) => `${p.x} ${p.y}`).join('L')}`} fill="none" stroke={tone(m.good)} strokeWidth={line} strokeLinejoin="round" strokeLinecap="round" />, ...list.map((p, n) => <Circle key={`${i}-${n}`} cx={p.x} cy={p.y} r={mark.dot * shrink} fill={c.panel} stroke={tone(m.good)} strokeWidth={mark.thin * shrink} />)]; }
    // The angle is real in the picture: one line stands straight up, the other follows the shin or the thigh.
    const from = dot(m.at === 'ankle' ? limb.ankle : limb.hip), end = dot(m.at === 'ankle' ? limb.knee : limb.shoulder), long = Math.hypot(end.x - from.x, end.y - from.y) || 1, ux = (end.x - from.x) / long, uy = (end.y - from.y) / long, r = mark.arc * shrink, reach = long * 0.92;
    if (m.word) tags.push({ x: from.x + (ux / 2) * reach, y: from.y - reach * 0.6, word: m.word, good: !!m.good });
    return [<Line key={`${i}-up`} x1={from.x} y1={from.y} x2={from.x} y2={from.y - reach} stroke={c.ink} strokeWidth={mark.thin * shrink} strokeDasharray={mark.dash} strokeLinecap="round" />, <Line key={`${i}-limb`} x1={from.x} y1={from.y} x2={from.x + ux * reach} y2={from.y + uy * reach} stroke={tone(m.good)} strokeWidth={line} strokeLinecap="round" />,
      <Path key={`${i}-arc`} d={`M${from.x} ${from.y - r}A${r} ${r} 0 0 ${ux >= 0 ? 1 : 0} ${from.x + ux * r} ${from.y + uy * r}`} fill="none" stroke={tone(m.good)} strokeWidth={line} strokeLinecap="round" />, <Circle key={`${i}-dot`} cx={from.x} cy={from.y} r={mark.dot * shrink} fill={c.panel} stroke={tone(m.good)} strokeWidth={mark.thin * shrink} />];
  });
  return <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Svg width={w} height={h}>{drawn}</Svg>
    {tags.map((t, i) => { const right = t.to ? t.to === 'right' : t.x < w * 0.62; return <View key={i} style={[styles.tag, { top: t.y - mark.tagHalf, transform: [{ scale: shrink }] }, right ? { left: t.x + (mark.tagGap + mark.ring) * shrink } : { right: w - t.x + (mark.tagGap + mark.ring) * shrink }]}><Txt role="caption" maxFontSizeMultiplier={1.2} style={{ color: t.good ? c.action : c.care }}>{t.word}</Txt></View>; })}
  </View>;
}

/**
 * Lets a finger move the body: the handle sits on a joint and the movement follows it. Put `handle` inside `Teacher`'s children, and
 * give `phase` to the `Teacher`. `say` is what a screen reader hears; its up and down actions do the same as a drag.
 */
export function usePull({ show, at, side = 'right', w, h, start = 0, label, say, face = 0 }: { show: Show; at: Joint; side?: Side; w: number; h: number; start?: number; label: string; say: (share: number) => string; face?: number }) {
  const styles = useStyles(), fits = useSize(show, w / h), [share, setShare] = useState(start), now = useRef(start), from = useRef(0), way = useRef({ x: 1, y: 0, long: 1 }); now.current = share;
  const a = spotIn(show, phaseAt(0), at, side, w, h, face, fits), b = spotIn(show, phaseAt(1), at, side, w, h, face, fits), long = Math.max(40, Math.hypot(b.x - a.x, b.y - a.y)); way.current = { x: (b.x - a.x) / long, y: (b.y - a.y) / long, long };
  const put = (next: number) => setShare(Math.min(1, Math.max(0, next)));
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onStartShouldSetPanResponderCapture: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { from.current = now.current; }, onPanResponderMove: (_, g) => { const { x, y, long: l } = way.current; put(from.current + (g.dx * x + g.dy * y) / l); },
  })).current;
  const handle = (p: { x: number; y: number }) => <View testID="pull" accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: say(share) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => put(now.current + (e.nativeEvent.actionName === 'increment' ? 0.2 : -0.2))} {...pan.panHandlers} style={[styles.hold, { left: p.x - mark.half, top: p.y - mark.half }]}><View pointerEvents="none" style={styles.core} /></View>;
  return { share, put, phase: phaseAt(share), handle };
}
const useStyles = makeStyles(({ c }) => ({
  tag: { position: 'absolute', ...mark.tag, backgroundColor: c.panel, paddingHorizontal: space.s12, justifyContent: 'center' },
  hold: { position: 'absolute', ...mark.hold, alignItems: 'center', justifyContent: 'center' }, core: { ...mark.core, backgroundColor: c.action, borderColor: c.panel },
}));
