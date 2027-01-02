// The one large person. They stay mounted for the life of the app and only move: large on the stage, smaller as the panel comes
// up, and into the small square at its top left.
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Animated, View } from 'react-native';
import type { Muscle } from '../../movements/contract';
import { movementById } from '../../movements/data/movements';
import type { Turn } from '../../movements/figure/figure';
import { Mover } from '../../movements/figure/Mover';
import { makeStyles, useLook } from '../../whole/look';
import { STANDS, seenAt, sameSpot } from './joints';
import type { Scene } from './scene';
import { k, sizes } from './tokens';

/** Just past the very start. Once someone has settled, the web must not go back to its still picture: it would stay behind them. */
const START = 0.03;
export type Pick = RefObject<((x: number, y: number) => Muscle | null) | null>;
/** A slow, shallow dip at the start of a movement: someone getting ready, not a picture. */
function useBreath(on: boolean) {
  const [at, setAt] = useState(0);
  useEffect(() => { if (!on) { setAt(0); return undefined; } const from = Date.now(), timer = setInterval(() => setAt(0.03 + 0.055 * (0.5 - 0.5 * Math.cos((Date.now() - from) / 900))), 66); return () => clearInterval(timer); }, [on]);
  return at;
}
export function Actor({ scene, w, h, turn, pick, playing }: { scene: Scene; w: number; h: number; turn: Turn; pick: Pick; playing: boolean }) {
  const { c, calm } = useLook(), pose = scene.pose ?? 'plays', base = movementById[pose === 'stands' ? STANDS : scene.id] ?? movementById[STANDS], breath = useBreath(pose === 'settles' && playing && !calm), painted = JSON.stringify(scene.paint ?? null);
  const paint = useMemo(() => JSON.parse(painted) as Scene['paint'] | null, [painted]), item = useMemo(() => (paint ? { ...base, main: paint.main, also: paint.also, steady: paint.steady } : base), [base, paint]);
  const rested = useRef<string | null>(null); if (pose === 'settles') rested.current = base.id; else if (rested.current !== base.id) rested.current = null;
  const any = !!paint && (!!paint.focus || paint.main.length + paint.also.length + paint.steady.length > 0);
  return <View style={{ width: w, height: h }} testID="person"><Mover hero item={item} playing={pose === 'plays' && playing && !calm} phase={pose === 'stands' ? 0 : calm ? (pose === 'plays' ? undefined : 0) : pose === 'plays' && !rested.current ? undefined : Math.max(START, breath)} turn={turn} warm={any ? 1 : 0} heat={c.action} focus={paint?.focus ?? null} pick={pick} label={pose === 'stands' ? 'A person standing' : `A person doing ${base.name}`} /></View>;
}
/** Light that turns from aqua to full sun as a rest runs out or a workout ends. */
export function useWarm(to: number, calm: boolean) {
  const [at] = useState(() => new Animated.Value(to));
  useEffect(() => { const run = Animated.timing(at, { toValue: to, duration: calm ? 1 : 900, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, to]);
  return at;
}
/** Rings on the person, drawn in the person's own picture so they move, grow and turn with them. */
export function Rings({ marks, w, h, turn, scale }: { marks: NonNullable<Scene['marks']>; w: number; h: number; turn: Turn; /** How large the person stands, so a ring keeps its size. */ scale: number }) {
  const styles = useStyles(), { short } = useLook(), [angle, setAngle] = useState(turn.value);
  useEffect(() => { const moved = () => setAngle(turn.value); moved(); turn.watch.add(moved); return () => { turn.watch.delete(moved); }; }, [turn]);
  return <>{seenAt(w, h, angle, marks).map((x) => { const on = marks.some((m) => m.on && sameSpot(m, x)); return <View key={`${x.place}-${x.side}`} testID={`ring-${x.side ? `${x.side}-` : ''}${x.place}`} style={[styles.ring, on && styles.on, { left: x.x, top: x.y, transform: [{ scale: (short ? k.ringShort : 1) / scale }] }]}><View style={styles.core} /></View>; })}</>;
}
const useStyles = makeStyles(({ c }) => ({ ring: { position: 'absolute', ...sizes.ring, alignItems: 'center', justifyContent: 'center', borderColor: c.care }, on: { ...sizes.ringOn }, core: { ...sizes.ringCore, backgroundColor: c.care, borderColor: c.panel } }));
