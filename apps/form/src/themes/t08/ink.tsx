// Marks made on the page: ink that traces itself, pencil rings and underlines, arrows, stamps and washes of paint.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { useInView } from '../core/inview';
import { useBox, useMotion } from './base';
import { landing as DECIDED } from './ease';
import { blot, jitter, noise, pathLength, smooth, wobbleCircle, wobbleLine } from './paths';
import { c, paint, sp, time, type PaintName } from './tokens';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const OUT = Easing.out(Easing.cubic);
/** How a hand moves when it knows where it is going: quick away, soft to rest. */
export { DECIDED };

export type InkDrawProps = {
  /** Absolute M, L, C, Q and Z commands only. */
  d: string;
  color?: string;
  width?: number;
  opacity?: number;
  delay?: number;
  duration?: number;
  /** False leaves the stroke undrawn; turning true draws it. */
  on?: boolean;
  /** Shows the finished stroke at once. */
  still?: boolean;
};
/** One stroke that traces itself. Put it inside an Svg. */
export function InkDraw({ d, color = c.ink, width = 2, opacity = 1, delay = 0, duration = time.draw, on = true, still = false }: InkDrawProps) {
  const { reduceMotion } = useMotion();
  const calm = reduceMotion || still;
  const length = useMemo(() => Math.ceil(pathLength(d)) + 2, [d]);
  const drawn = useSharedValue(on && calm ? 1 : 0);
  useEffect(() => {
    if (calm || !on) { drawn.value = on ? 1 : 0; return; }
    drawn.value = 0;
    drawn.value = withDelay(delay, withTiming(1, { duration, easing: Easing.inOut(Easing.quad) }));
  }, [calm, delay, drawn, duration, on, d]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.value), strokeOpacity: drawn.value > 0.002 ? opacity : 0 }));
  return (
    <AnimatedPath d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"
      strokeDasharray={[length, length]} strokeDashoffset={on && calm ? 0 : length} strokeOpacity={on && calm ? opacity : 0} animatedProps={props} />
  );
}

/** Children with a pencil or ink line scribbled under them. */
export function Underline({ children, color = c.pencil, seed = 3, width = 2.2, double = false, on = true, delay = 0, style }: {
  children?: ReactNode; color?: string; seed?: number; width?: number; double?: boolean; on?: boolean; delay?: number; style?: StyleProp<ViewStyle>;
}) {
  const [box, onLayout] = useBox();
  const { ref, onLayout: look, seen } = useInView();
  return (
    <View ref={ref} onLayout={(event) => { onLayout(event); look(); }} style={[styles.hug, style]}>
      {children}
      {box.w > 0 ? (
        <View pointerEvents="none" style={styles.under}>
          <Svg width={box.w} height={10}>
            <InkDraw d={wobbleLine(box.w, seed, 1.5, 4)} color={color} width={width} on={on && seen} delay={delay} duration={360} />
            {double ? <InkDraw d={wobbleLine(box.w * 0.7, seed + 5, 1.2, 8)} color={color} width={width * 0.7} on={on && seen} delay={delay + 220} duration={260} opacity={0.7} /> : null}
          </Svg>
        </View>
      ) : null}
    </View>
  );
}

/** A pencil ring that closes around its children when `on`. `spread` is how far outside them it runs. */
export function PencilCircle({ children, on, color = c.ink, seed = 1, spread = 6, width = 2.2, still = false, style }: {
  children: ReactNode; on: boolean; color?: string; seed?: number; spread?: number; width?: number; still?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const [box, onLayout] = useBox();
  const w = box.w + spread * 2;
  const h = box.h + spread * 2;
  const pad = 5;
  return (
    <View onLayout={onLayout} style={[styles.center, style]}>
      {children}
      {on && box.w > 0 ? (
        <View pointerEvents="none" style={[styles.free, { left: -spread - pad, top: -spread - pad }]}>
          <Svg width={w + pad * 2} height={h + pad * 2}>
            <G transform={`translate(${pad} ${pad})`}><InkDraw d={wobbleCircle(w, h, seed)} color={color} width={width} still={still} duration={420} /></G>
          </Svg>
        </View>
      ) : null}
    </View>
  );
}

/** A quick hand-drawn arrow from one corner of its box to another. `bend` curves it: positive bows upward. */
export function Arrow({ w = 48, h = 32, from = 'left', drop = true, color = c.pencil, seed = 1, bend = 1, width = 2.2, delay = 300, style }: {
  w?: number; h?: number; from?: 'left' | 'right'; /** Points down to the far corner; false points up. */ drop?: boolean;
  color?: string; seed?: number; bend?: number; width?: number; delay?: number; style?: StyleProp<ViewStyle>;
}) {
  const { ref, onLayout, seen } = useInView();
  const { line, head } = useMemo(() => {
    const flip = (p: readonly [number, number]) => [from === 'left' ? p[0] : w - p[0], drop ? p[1] : h - p[1]] as const;
    const tip = [w - 6, h - 6] as const;
    const curve = [[5, 6], [w * 0.36 + jitter(seed, 1) * 2, h * (0.2 - 0.1 * bend) + 4], [w * 0.76, h * (0.5 - 0.12 * bend)], tip] as const;
    const angle = Math.atan2(tip[1] - curve[2][1], tip[0] - curve[2][0]);
    const barb = (turn: number, long: number) => [tip[0] - Math.cos(angle + turn) * long, tip[1] - Math.sin(angle + turn) * long] as const;
    const [a, b, e] = [barb(0.62, 11), tip, barb(-0.5, 10)].map(flip);
    return { line: smooth(curve.map(flip)), head: `M${a[0]} ${a[1]}L${b[0]} ${b[1]}L${e[0]} ${e[1]}` };
  }, [w, h, from, drop, seed, bend]);
  return (
    <View ref={ref} onLayout={onLayout} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={style}>
      <Svg width={w} height={h}>
        <InkDraw d={line} color={color} width={width} on={seen} delay={delay} duration={380} />
        <InkDraw d={head} color={color} width={width} on={seen} delay={delay + 340} duration={160} />
      </Svg>
    </View>
  );
}

/** Something pressed onto the page. It thumps when `on` turns true (or on arrival, when `fresh`). */
export function Stamp({ on, fresh = false, tilt = -6, ring = c.brush, delay = 0, children, style }: {
  on: boolean; fresh?: boolean; tilt?: number; /** Colour of the ink that bleeds out. */ ring?: string; delay?: number; children: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const { reduceMotion } = useMotion();
  const press = useSharedValue(1);
  const bleed = useSharedValue(1);
  const was = useRef(fresh ? false : on);
  useEffect(() => {
    const thump = on && !was.current && !reduceMotion;
    was.current = on;
    if (!thump) { press.value = 1; bleed.value = 1; return; }
    press.value = 0;
    bleed.value = 0;
    press.value = withDelay(delay, withSequence(withTiming(1.12, { duration: time.stamp * 0.55, easing: Easing.in(Easing.quad) }), withTiming(1, { duration: time.stamp * 0.45, easing: OUT })));
    bleed.value = withDelay(delay + time.stamp * 0.5, withTiming(1, { duration: 520, easing: OUT }));
  }, [on, reduceMotion, delay, press, bleed]);
  // Falls from 1.3 to a hair under its size as it lands, then settles.
  const body = useAnimatedStyle(() => ({ transform: [{ rotate: `${tilt + (1 - press.value) * 7}deg` }, { scale: 1 + (1 - press.value) * (press.value > 1 ? 0.5 : 0.3) }] }));
  const ink = useAnimatedStyle(() => ({ opacity: bleed.value >= 1 ? 0 : 0.42 * (1 - bleed.value), transform: [{ scale: 0.86 + bleed.value * 0.42 }] }));
  if (!on) return <View style={style} />;
  return (
    <View style={style}>
      <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.ring, { borderColor: ring }, ink]} />
      <Reanimated.View style={body}>{children}</Reanimated.View>
    </View>
  );
}

/** A wash of watercolour: thin layers over one another, darker where the water dried at the rim. Blooms when seen. */
export function Blot({ w, h, tone = 'sky', seed = 1, rough = 0.11, splash = true, strength = 1, still = false, delay = 0, style }: {
  w: number; h: number; tone?: PaintName; seed?: number; rough?: number; splash?: boolean; /** Lighter below 1. */ strength?: number; still?: boolean; delay?: number; style?: StyleProp<ViewStyle>;
}) {
  const { reduceMotion } = useMotion();
  const { ref, onLayout, seen } = useInView();
  const calm = reduceMotion || still;
  const spread = useSharedValue(calm ? 1 : 0);
  const [bloomed, setBloomed] = useState(calm);
  useEffect(() => {
    if (!seen || bloomed) return;
    setBloomed(true);
    spread.value = withDelay(delay, withTiming(1, { duration: time.bloom, easing: DECIDED }));
  }, [seen, bloomed, delay, spread]);
  useEffect(() => { if (calm) spread.value = 1; }, [calm, spread]);
  const under = useAnimatedStyle(() => ({ transform: [{ scale: 0.72 + spread.value * 0.28 }, { rotate: `${(1 - spread.value) * -7}deg` }] }));
  const over = useAnimatedStyle(() => ({ transform: [{ scale: 0.4 + spread.value * 0.6 }, { rotate: `${(1 - spread.value) * 12}deg` }] }));
  const { wash, mid } = paint[tone];
  const art = useMemo(() => {
    const inset = (k: number, s: number, r = rough) => ({ d: blot(w * k, h * k, seed + s, r), at: `translate(${(w * (1 - k)) / 2 + jitter(seed, s) * w * 0.025} ${(h * (1 - k)) / 2 + jitter(seed, s + 9) * h * 0.025})` });
    const drops = Array.from({ length: 4 }, (_, i) => {
      const angle = noise(seed, i + 200) * Math.PI * 2;
      const r = 1.4 + noise(seed, i + 220) * Math.min(w, h) * 0.018;
      const near = (span: number, along: number) => Math.min(span - r - 1, Math.max(r + 1, span * (0.5 + along * 0.5)));
      return { x: near(w, Math.cos(angle) * 1.08), y: near(h, Math.sin(angle) * 1.08), r };
    });
    return { base: inset(0.95, 0), second: inset(0.84, 3, rough * 1.4), pool: inset(0.5, 6, 0.2), drops };
  }, [w, h, seed, rough]);
  const thin = Math.min(w, h) > 90 ? 1 : 0.6;
  return (
    <View ref={ref} onLayout={onLayout} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ width: w, height: h }, style]}>
      <Reanimated.View style={[StyleSheet.absoluteFill, under]}>
        <Svg width={w} height={h}>
          <G transform={art.base.at}>
            <Path d={art.base.d} fill={wash} fillOpacity={0.85 * strength} />
            <Path d={art.base.d} fill="none" stroke={mid} strokeWidth={7 * thin} strokeOpacity={0.09 * strength} />
            <Path d={art.base.d} fill="none" stroke={mid} strokeWidth={3 * thin} strokeOpacity={0.16 * strength} />
            <Path d={art.base.d} fill="none" stroke={mid} strokeWidth={1.1} strokeOpacity={0.5 * strength} />
          </G>
          {splash ? art.drops.map((drop, i) => <Circle key={i} cx={drop.x} cy={drop.y} r={drop.r} fill={mid} fillOpacity={0.4 * strength} />) : null}
        </Svg>
      </Reanimated.View>
      <Reanimated.View style={[StyleSheet.absoluteFill, over]}>
        <Svg width={w} height={h}>
          <G transform={art.second.at}>
            <Path d={art.second.d} fill={mid} fillOpacity={0.2 * strength} />
            <Path d={art.second.d} fill="none" stroke={mid} strokeWidth={2.4 * thin} strokeOpacity={0.14 * strength} />
          </G>
          <G transform={art.pool.at}>
            <Path d={art.pool.d} fill={c.paper} fillOpacity={0.26} />
            <Path d={art.pool.d} fill="none" stroke={mid} strokeWidth={1.4} strokeOpacity={0.18 * strength} />
          </G>
        </Svg>
      </Reanimated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  hug: { alignSelf: 'flex-start' },
  center: { alignItems: 'center', justifyContent: 'center' },
  free: { position: 'absolute' },
  under: { position: 'absolute', left: 0, top: '100%', marginTop: 0 },
  ring: { borderRadius: sp[360], borderWidth: sp[2] },
});
