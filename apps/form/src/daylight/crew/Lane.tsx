// The lane: one thin line for a whole workout. A group of marks for each movement, one mark for each set, and a face riding at the set someone is on.
// It reads the same on Today, in the workout, at the finish and on a person's page.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, View } from 'react-native';
import { makeStyles, motion, useLook } from '../../whole/look';
import { box, chart, face, lane } from './tokens';

/** Where the middle of a set's mark is, from the left. */
export function markAt(groups: readonly number[], n: number, wide: number): number {
  const all = groups.reduce((a, b) => a + b, 0), share = (wide - (groups.length - 1) * lane.move) / Math.max(1, all); let x = 0, seen = 0;
  for (const size of groups) {
    const each = share - ((size - 1) * lane.set) / size;
    if (n < seen + size) return x + (n - seen) * (each + lane.set) + each / 2;
    x += size * share + lane.move; seen += size;
  }
  return wide;
}
export function Lane({ groups, done, rider, mine, label, slow }: { groups: readonly number[]; done: number; /** The face at the end of the done part. */ rider?: ReactNode; mine?: boolean; label: string; /** Fills from nothing, for a finish. */ slow?: boolean }) {
  const styles = useStyles(), { c, calm } = useLook(), [wide, setWide] = useState(0), all = groups.reduce((a, b) => a + b, 0), [at] = useState(() => new Animated.Value(slow && !calm ? 0 : done)), from = useRef(true), half = face.lane / 2, room = Math.max(0, wide - (rider ? face.lane : 0));
  useEffect(() => {
    if (from.current && !slow) { from.current = false; at.setValue(done); return undefined; }
    const run = Animated.timing(at, { toValue: done, duration: calm ? 1 : slow ? 1600 : motion.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop();
  }, [at, calm, done, slow]);
  const steps = Array.from({ length: all + 1 }, (_, i) => i); let before = 0;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: all, now: done }} onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={[styles.lane, !rider && styles.bare]}>
    <View style={[styles.marks, rider ? { marginHorizontal: half } : null]}>{groups.map((n, g) => { const start = before; before += n; return <View key={g} style={[styles.group, { flex: n }]}>{Array.from({ length: n }, (_, i) => <View key={i} style={styles.mark}><Animated.View style={[styles.fill, { backgroundColor: mine ? c.action : chart.rail, opacity: at.interpolate({ inputRange: [start + i, start + i + 1], outputRange: [0, 1], extrapolate: 'clamp' }) }]} /></View>)}</View>; })}</View>
    {rider && room ? <Animated.View style={[styles.rider, { transform: [{ translateX: at.interpolate({ inputRange: steps, outputRange: steps.map((i) => markAt(groups, i, room)) }) }] }]}>{rider}</Animated.View> : null}
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  lane: { height: lane.tall, justifyContent: 'center' }, bare: { height: lane.mark }, marks: { flexDirection: 'row', gap: lane.move }, group: { flexDirection: 'row', gap: lane.set }, mark: { flex: 1, height: lane.mark, borderRadius: lane.mark / 2, backgroundColor: c.line, overflow: 'hidden' }, fill: { flex: 1 },
  rider: { position: 'absolute', left: 0, borderRadius: face.lane, borderWidth: box.thin, borderColor: c.panel, marginLeft: box.out },
}));
