// The ring: the design's one instrument. Every set is an arc, every movement starts with a larger bead that shows it, and
// the light goes round when a set is logged. It stays mounted through work, rest and pause, so they read as one thing.
import { memo, useEffect, useMemo } from 'react';
import { Pressable, View } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { movement, type PlanItem } from '../lab/data';
import { Figure } from './figure';
import { spring } from './kit';
import { beadFill, ring, ringStyles as s } from './ring.tokens';
import { c } from './tokens';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const NEVER = { reduceMotion: ReduceMotion.Never } as const;
/** How a light goes round: quick away, unhurried home. */
const ROUND = Easing.bezier(0.3, 0.05, 0.35, 1);

/* ---------------- geometry ---------------- */

export type ArcSpan = { item: number; set: number; from: number; to: number };
export type RingPlan = { size: number; radius: number; beads: { item: number; angle: number }[]; arcs: ArcSpan[]; beadStep: number };
/** Degrees clockwise from the top. */
export const onRing = (size: number, radius: number, angle: number): [number, number] => {
  const a = ((angle - 90) * Math.PI) / 180;
  return [size / 2 + Math.cos(a) * radius, size / 2 + Math.sin(a) * radius];
};
export function arcPath(size: number, radius: number, from: number, to: number): string {
  const [x0, y0] = onRing(size, radius, from);
  const [x1, y1] = onRing(size, radius, to);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
/** Beads first take the room a finger needs, then the sets share what is left. */
export function planRing(items: readonly PlanItem[], size: number, short: boolean): RingPlan {
  const radius = size / 2 - ring.target / 2 - 1;
  const degrees = 180 / Math.PI / radius;
  const beadStep = Math.min((ring.target + 2) * degrees, 290 / items.length);
  const sets = items.reduce((n, it) => n + it.sets.length, 0);
  const each = (360 - beadStep * items.length) / sets;
  const inset = Math.min(each * 0.32, (ring.gap / 2 + (short ? ring.arcShort : ring.arc) / 2) * degrees);
  const beads: RingPlan['beads'] = [];
  const arcs: ArcSpan[] = [];
  let at = 0;
  items.forEach((it, item) => {
    beads.push({ item, angle: at });
    let from = at + beadStep / 2;
    it.sets.forEach((_, set) => { arcs.push({ item, set, from: from + inset, to: from + each - inset }); from += each; });
    at = from + beadStep / 2;
  });
  return { size, radius, beads, arcs, beadStep };
}
export const useRingPlan = (items: readonly PlanItem[], size: number, short: boolean): RingPlan => useMemo(() => planRing(items, size, short), [items, size, short]);

/* ---------------- arcs ---------------- */

export type SetLook = 'done' | 'now' | 'todo';
type Arcs = { plan: RingPlan; lookOf: (item: number, set: number) => SetLook; reduceMotion: boolean; width: number };
/** Where the sets are. Always at full strength, so what is left can be counted in every mood. */
export function RingBase({ plan, lookOf, width, looking }: Omit<Arcs, 'reduceMotion'> & { looking?: { item: number; set: number } | null }) {
  const seen = looking ? plan.arcs.find((arc) => arc.item === looking.item && arc.set === looking.set) : undefined;
  return (
    <Svg pointerEvents="none" width={plan.size} height={plan.size} style={s.layer}>
      {plan.arcs.map((arc) => <Path key={`${arc.item}:${arc.set}`} d={arcPath(plan.size, plan.radius, arc.from, arc.to)} stroke={lookOf(arc.item, arc.set) === 'now' ? ring.now : ring.todo} strokeWidth={width} strokeLinecap="round" fill="none" />)}
      {seen ? <Path d={arcPath(plan.size, plan.radius + ring.lookOut, seen.from, seen.to)} stroke={ring.look} strokeWidth={ring.lookWidth} strokeLinecap="round" fill="none" /> : null}
    </Svg>
  );
}
/** The light in them. A set that turns done fills along its own length. */
export function RingArcs({ plan, lookOf, reduceMotion, width }: Arcs) {
  return (
    <Svg pointerEvents="none" width={plan.size} height={plan.size} style={s.layer}>
      {plan.arcs.map((arc) => <SetArc key={`${arc.item}:${arc.set}`} plan={plan} arc={arc} look={lookOf(arc.item, arc.set)} reduceMotion={reduceMotion} width={width} />)}
    </Svg>
  );
}
const FILL_DELAY = 120;
const SetArc = memo(function SetArc({ plan, arc, look, reduceMotion, width }: { plan: RingPlan; arc: ArcSpan; look: SetLook; reduceMotion: boolean; width: number }) {
  const d = arcPath(plan.size, plan.radius, arc.from, arc.to);
  const length = ((arc.to - arc.from) * Math.PI * plan.radius) / 180;
  const p = useSharedValue(look === 'done' ? 1 : 0);
  const done = look === 'done';
  useEffect(() => { p.value = reduceMotion ? (done ? 1 : 0) : withDelay(done ? FILL_DELAY : 0, withTiming(done ? 1 : 0, { duration: 420, easing: Easing.out(Easing.cubic), ...NEVER })); }, [done, reduceMotion, p]);
  const fill = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - p.value), strokeOpacity: p.value > 0.01 ? 1 : 0 }));
  return (
    <>
      {look === 'now' ? <Path d={d} stroke={ring.done} strokeOpacity={ring.glowOpacity} strokeWidth={ring.glow} strokeLinecap="round" fill="none" /> : null}
      <AnimatedPath animatedProps={fill} d={d} stroke={ring.done} strokeWidth={width} strokeLinecap="round" strokeDasharray={[length, length + 60]} fill="none" />
    </>
  );
});

/* ---------------- beads ---------------- */

/** One movement's mark: its own figure, small. A real 48-point target sits round it whatever its drawn size. */
export function Beads({ plan, items, current, looking = -1, isDone, short, weightOf, onPick, label }: {
  plan: RingPlan; items: readonly PlanItem[]; current: number; looking?: number; isDone: (item: number) => boolean; short: boolean; weightOf: (item: number) => boolean; onPick?: (item: number) => void; label: (item: number) => string;
}) {
  return (
    <>
      {plan.beads.map(({ item, angle }) => {
        const [x, y] = onRing(plan.size, plan.radius, angle);
        const now = item === current;
        const done = isDone(item);
        const full = now ? (short ? ring.beadNowShort : ring.beadNow) : short ? ring.beadShort : ring.bead;
        const size = Math.min(full, plan.beadStep * plan.radius * (Math.PI / 180) - 4);
        const key = `${items[item].key}:${item}`;
        const place = [s.target, { width: ring.target, height: ring.target, left: x - ring.target / 2, top: y - ring.target / 2 }];
        const art = (
          <>
            <Bead size={size} fill={now ? beadFill.now : item === looking ? beadFill.look : done ? beadFill.done : beadFill.todo} now={now}>
              <View aria-hidden><Figure move={items[item].move} size={size} fit="close" mode="still" weight={weightOf(item)} /></View>
            </Bead>
            {done ? <View style={s.tick}><Icon name="check" size={12} color={c.onLime} /></View> : null}
          </>
        );
        if (!onPick) return <View key={key} aria-hidden pointerEvents="none" style={place}>{art}</View>;
        return <Pressable key={key} testID={`t2-mark-${item + 1}`} accessibilityRole="button" accessibilityLabel={label(item)} aria-selected={looking < 0 ? now : item === looking} onPress={() => onPick(item)} style={place}>{art}</Pressable>;
      })}
    </>
  );
}
function Bead({ size, fill, now, children }: { size: number; fill: string; now: boolean; children: React.ReactNode }) {
  return <View style={[s.bead, { width: size, height: size, borderRadius: size / 2, backgroundColor: fill }, now && s.beadNow]}>{children}</View>;
}

/* ---------------- light ---------------- */

/** A light that runs once round the ring from `from`, each time `beat` goes up. */
export function Comet({ plan, beat, from, reduceMotion, ms = 860 }: { plan: RingPlan; beat: number; from: number; reduceMotion: boolean; ms?: number }) {
  const turn = useSharedValue(0);
  const lit = useSharedValue(0);
  const start = useSharedValue(from);
  const first = useSharedValue(beat);
  useEffect(() => {
    if (reduceMotion || beat === first.value) return undefined;
    first.value = beat;
    start.value = from;
    turn.value = 0;
    turn.value = withTiming(1, { duration: ms, easing: ROUND, ...NEVER });
    lit.value = withSequence(withTiming(1, { duration: 90, ...NEVER }), withDelay(ms * 0.72, withTiming(0, { duration: ms * 0.36, ...NEVER })));
    return undefined;
    // One race per recorded set; `from` is read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat, reduceMotion]);
  const style = useAnimatedStyle(() => ({ opacity: lit.value, transform: [{ rotate: `${start.value + turn.value * 360}deg` }] }));
  if (reduceMotion) return null;
  return <Reanimated.View pointerEvents="none" aria-hidden style={[s.layer, { width: plan.size, height: plan.size }, style]}><CometArt plan={plan} /></Reanimated.View>;
}
/** The same light at the finish, where everything else keeps time with it: `turn` is how far round it is, 0 to 1. */
export function Round({ plan, turn }: { plan: RingPlan; turn: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, turn.value * 14, Math.max(0, (1 - turn.value) * 14)), transform: [{ rotate: `${turn.value * 360}deg` }] }));
  return <Reanimated.View pointerEvents="none" aria-hidden style={[s.layer, { width: plan.size, height: plan.size }, style]}><CometArt plan={plan} /></Reanimated.View>;
}
/** The whole ring, answering softly when the light comes back to where it began. */
export function Halo({ plan, lit }: { plan: RingPlan; lit: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: lit.value }));
  return (
    <Reanimated.View pointerEvents="none" aria-hidden style={[s.layer, { width: plan.size, height: plan.size }, style]}>
      <Svg width={plan.size} height={plan.size}><Circle cx={plan.size / 2} cy={plan.size / 2} r={plan.radius} stroke={ring.done} strokeOpacity={ring.haloOpacity} strokeWidth={ring.halo} fill="none" /></Svg>
    </Reanimated.View>
  );
}
const CometArt = memo(function CometArt({ plan }: { plan: RingPlan }) {
  const step = ring.cometArc / ring.cometSteps;
  const [hx, hy] = onRing(plan.size, plan.radius, 0);
  return (
    <Svg width={plan.size} height={plan.size}>
      {Array.from({ length: ring.cometSteps }, (_, i) => {
        const near = 1 - i / ring.cometSteps;
        return <Path key={i} d={arcPath(plan.size, plan.radius, -(i + 1) * step, -i * step + 0.6)} stroke={ring.comet} strokeOpacity={near * near} strokeWidth={ring.cometWidth * (0.35 + near * 0.65)} fill="none" />;
      })}
      <Circle cx={hx} cy={hy} r={ring.cometWidth * 1.7} fill={ring.comet} fillOpacity={0.22} />
      <Circle cx={hx} cy={hy} r={ring.cometWidth * 0.62} fill={c.ink} />
    </Svg>
  );
});

/** A small light that drifts round the inside of the ring. The only thing that moves when nothing else does. */
export function Drifter({ size, radius, reduceMotion, color = ring.done, seconds = 16 }: { size: number; radius: number; reduceMotion: boolean; color?: string; seconds?: number }) {
  const turn = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return undefined;
    turn.value = withRepeat(withTiming(360, { duration: seconds * 1000, easing: Easing.linear, ...NEVER }), -1, false);
    return () => cancelAnimation(turn);
  }, [reduceMotion, seconds, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value + 40}deg` }] }));
  const [x, y] = onRing(size, radius, 0);
  return (
    <Reanimated.View pointerEvents="none" aria-hidden style={[s.layer, { width: size, height: size }, style]}>
      <Svg width={size} height={size}><Circle cx={x} cy={y} r={8} fill={color} fillOpacity={0.18} /><Circle cx={x} cy={y} r={3} fill={color} /></Svg>
    </Reanimated.View>
  );
}

/** The pool of light the figure stands in, and a softer one behind it. During a rest it is what swells into the breathing pool. */
export const FloorLight = memo(function FloorLight({ size, color = ring.floor, id, raised = 0 }: { size: number; color?: string; id: string; raised?: number }) {
  return (
    <Svg pointerEvents="none" aria-hidden width={size} height={size} style={s.layer}>
      <Defs>
        <RadialGradient id={`${id}a`} cx="50%" cy="50%" r="50%"><Stop offset={0} stopColor={color} stopOpacity={0.2} /><Stop offset={0.6} stopColor={color} stopOpacity={0.07} /><Stop offset={1} stopColor={color} stopOpacity={0} /></RadialGradient>
        <RadialGradient id={`${id}b`} cx="50%" cy="50%" r="50%"><Stop offset={0} stopColor={color} stopOpacity={0.55} /><Stop offset={0.55} stopColor={color} stopOpacity={0.18} /><Stop offset={1} stopColor={color} stopOpacity={0} /></RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size * 0.36} fill={`url(#${id}a)`} />
      <Ellipse cx={size / 2} cy={size * 0.805 - raised} rx={size * 0.29} ry={size * 0.055} fill={`url(#${id}b)`} />
    </Svg>
  );
});

/** How far a layer is into its other mood: 0 is work, 1 is rest. */
export function useMood(on: boolean, reduceMotion: boolean, delayOn: number): SharedValue<number> {
  const mood = useSharedValue(on ? 1 : 0);
  useEffect(() => { mood.value = reduceMotion ? (on ? 1 : 0) : on ? withDelay(delayOn, withSpring(1, spring('float'))) : withSpring(0, spring('swing')); }, [on, reduceMotion, delayOn, mood]);
  return mood;
}
