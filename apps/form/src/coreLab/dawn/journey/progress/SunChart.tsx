import { memo, useEffect, useId, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { haptic } from '../../../../features/shared/motion';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { webChoice } from '../../../../features/shared/webChoice';
import { useStudioFontScale } from '../../../typeScale';
import { hop, lift, Tap, useCount, useFirstSight } from '../motion';
import { d, light, theme, Txt } from '../ui';
import { compact } from './data';

const size = d.progress;
const grow = { stiffness: 120, damping: 14, mass: 0.9 };
const slide = { stiffness: 170, damping: 26 };
/** Paper settles a touch past its height, so every ray carries spare length below the horizon. */
const SPARE = 60;
/** An empty bar waits this far under the horizon, so a leaning corner never shows. */
const UNDER = -4;
const LEAN = 8;
const INSET = 1.5;
const EDGE = 2;
/** The outermost rays lean this far, in radians. */
const FAN = 0.06;

export type Ray = {
  /** Share of the plot, 0 to 1: the whole bar, and the part of it that is workouts. */
  whole: number; part: number; value: number; tick: readonly [string, string]; name: string; ahead: boolean; busy: boolean;
};

/** The edge is dark enough to give each bar a clear shape against the pale sky, at least 3 to 1. */
export const papers = {
  sun: { lit: light.gold, fold: light.ember, edge: light.emberDeep },
  water: { lit: light.mat, fold: light.matDeep, edge: light.matDeep },
};

/** One hand-cut strip of light: a lit side, a folded side and a deeper edge. Its top is the value; its foot stays under the horizon. */
const PaperRay = memo(function PaperRay({ width, height, lean, paper }: { width: number; height: number; lean: number; paper: keyof typeof papers }) {
  const { lit, fold, edge } = papers[paper];
  const foot = width * 0.13, curl = Math.min(11, width * 0.3), right = width - EDGE / 2, left = EDGE / 2;
  const outline = `M${foot} ${height}L${left} ${curl + 4}Q${curl * 0.3} ${LEAN - 2} ${curl + 2} ${LEAN - 3}L${right - 3} ${left}Q${right} ${left} ${right} 4L${width - foot} ${height}Z`;
  return (
    <Svg width={width + 6} height={height}>
      <G transform={lean > 0 ? undefined : `translate(${width} 0) scale(-1 1)`}>
        <G transform={`translate(${lean * 3} 5)`}><Path d={outline} fill={light.shade} opacity={0.7} /></G>
        <Path d={outline} fill={lit} />
        <Path d={`M${width * 0.5} ${height}L${width * 0.6} ${LEAN * 0.42}L${right - 3} ${left}Q${right} ${left} ${right} 4L${width - foot} ${height}Z`} fill={fold} />
        <Path d={outline} fill="none" stroke={edge} strokeWidth={EDGE} strokeLinejoin="round" />
        <Path d={`M${foot * 0.7 + 3.6} ${height * 0.72}L4 ${curl + 7}`} stroke={light.rim} strokeWidth={1.8} strokeLinecap="round" opacity={0.85} />
      </G>
    </Svg>
  );
});

type ColumnProps = { ray?: Ray; index: number; order: number; x: number; turn: number; step: number; bar: number; plot: number; head: number; lit: boolean; quiet: boolean; begun: boolean; press(): void };

function Column({ ray, index, order, x, turn, step, bar, plot, head, lit, quiet, begun, press }: ColumnProps) {
  const reduced = useReduceMotion();
  const tall = (share = 0) => begun && share > 0 ? Math.max(size.barLeast, share * plot) : UNDER;
  const whole = tall(ray?.whole), part = Math.min(whole, tall(ray?.part));
  const back = useSharedValue(reduced ? whole : UNDER);
  const front = useSharedValue(reduced ? part : UNDER);
  const place = useSharedValue(x);
  const angle = useSharedValue(turn);
  const wide = useSharedValue(1);
  const first = useRef(true);
  const lastBar = useRef(bar);
  useEffect(() => {
    if (reduced) { back.value = whole; front.value = part; return; }
    // The first time, light comes up one ray after another. Later changes travel quickly from the old height to the new.
    const wait = first.current ? 90 + order * 85 : order * 24;
    if (begun) first.current = false;
    back.value = withDelay(wait, withSpring(whole, grow));
    front.value = withDelay(wait, withSpring(part, grow));
  }, [whole, part, begun, order, reduced, back, front]);
  useEffect(() => {
    if (lastBar.current !== bar) { wide.value = lastBar.current / bar; lastBar.current = bar; }
    wide.value = reduced ? 1 : withSpring(1, hop);
    place.value = reduced ? x : withSpring(x, slide);
    angle.value = reduced ? turn : withSpring(turn, slide);
  }, [bar, x, turn, reduced, wide, place, angle]);
  useEffect(() => () => { [back, front, place, angle, wide].forEach(cancelAnimation); }, [back, front, place, angle, wide]);
  // Each ray slides out along its own slight angle, as light does from a low sun.
  const under = useAnimatedStyle(() => ({ transform: [{ translateX: place.value }, { rotate: `${angle.value}rad` }, { translateY: -back.value }, { scaleX: wide.value }] }));
  const over = useAnimatedStyle(() => ({ transform: [{ translateX: place.value }, { rotate: `${angle.value}rad` }, { translateY: -front.value }, { scaleX: wide.value }] }));
  const ride = useAnimatedStyle(() => {
    const top = Math.max(back.value, front.value);
    return { transform: [{ translateX: place.value + Math.sin(angle.value) * top }, { translateY: -Math.cos(angle.value) * top }] };
  });
  const stand = useAnimatedStyle(() => ({ transform: [{ translateX: place.value }] }));
  const count = useCount(ray?.value ?? 0, begun);
  const lean = index % 2 ? -1 : 1;
  const strip = { left: -bar / 2, top: head + plot, transformOrigin: [bar / 2, 0, 0] };
  return (
    <>
      {!!ray && !ray.value && ray.busy && (
        <Animated.View pointerEvents="none" style={[s.pebble, { top: head + plot - size.pebble / 2, left: -size.pebble / 2 }, stand]} />
      )}
      <View pointerEvents="none" style={[s.clip, { height: head + plot }, quiet && s.quiet]}>
        <Animated.View style={[s.ray, strip, under]}>
          {/* The back strip is a hair narrower, and lower when there is no second part, so its edge never shows. */}
          <View style={{ top: ray && ray.whole > ray.part ? 0 : LEAN, left: INSET }}><PaperRay width={bar - INSET * 2} height={plot + SPARE} lean={lean} paper="water" /></View>
        </Animated.View>
        <Animated.View style={[s.ray, strip, over]}><PaperRay width={bar} height={plot + SPARE} lean={lean} paper="sun" /></Animated.View>
      </View>
      {!!ray?.value && (
        <Animated.View pointerEvents="none" aria-hidden style={[s.number, { top: plot, height: head, width: step * 1.4, left: -step * 0.7 }, ride]}>
          <Txt role="strong" center lines={1} tone={quiet ? 'muted' : 'ink'}>{compact(count === ray.value ? count : Math.round(count))}</Txt>
        </Animated.View>
      )}
      {!!ray && (
        <Animated.View style={[s.stand, { width: step, left: -step / 2 }, stand]}>
          <Tap depth={0.97} accessibilityLabel={ray.name} accessibilityState={{ selected: lit, disabled: ray.ahead }} {...webChoice('button', { selected: lit })}
            disabled={ray.ahead} onPress={press} style={[s.press, { paddingTop: head + plot + d.gap.md }]}>
            <Txt role={lit ? 'strong' : 'small'} center lines={1} tone={ray.ahead ? 'muted' : 'ink'} style={d.type.small}>{ray.tick[0]}</Txt>
            <Txt role={lit ? 'strong' : 'small'} center lines={1} tone={lit ? 'ink' : 'muted'} style={d.type.small}>{ray.tick[1] || ' '}</Txt>
          </Tap>
        </Animated.View>
      )}
    </>
  );
}

/** The sun sets where it was and comes up at the foot of the bar in focus. */
function Finder({ x, plot, up }: { x: number; plot: number; up: boolean }) {
  const reduced = useReduceMotion();
  const deep = size.sun;
  const place = useSharedValue(x);
  const y = useSharedValue(reduced && up ? 0 : deep);
  const ripple = useSharedValue(reduced && up ? 1 : 0);
  const first = useRef(true);
  useEffect(() => {
    if (reduced) { place.value = x; y.value = up ? 0 : deep; ripple.value = up ? 1 : 0; return; }
    const wait = first.current ? 500 : 0;
    first.current = false;
    ripple.value = withSequence(withTiming(0, { duration: 110 }), withDelay(wait + 90, withSpring(up ? 1 : 0, hop)));
    y.value = withSequence(withTiming(deep, { duration: 130 }), withDelay(wait, withSpring(up ? 0 : deep, hop)));
    place.value = withDelay(130, withTiming(x, { duration: 0 }));
  }, [x, up, reduced, deep, place, y, ripple]);
  useEffect(() => () => { [place, y, ripple].forEach(cancelAnimation); }, [place, y, ripple]);
  const sun = useAnimatedStyle(() => ({ transform: [{ translateX: place.value - deep / 2 }, { translateY: y.value }] }));
  const water = useAnimatedStyle(() => ({ transform: [{ translateX: place.value - deep / 2 }, { scaleX: ripple.value }] }));
  return (
    <>
      <View style={[s.clip, { height: plot }]}>
        <Animated.View style={[s.sun, { top: plot - deep / 2 }, sun]}>
          <Svg width="100%" height="100%" viewBox="0 0 58 58">
            <Circle cx={29} cy={29} r={28} fill={light.rim} />
            <Circle cx={29} cy={29} r={23} fill={light.sun} />
            <Path d="M6 29Q28 34 51 22A23 23 0 0 1 52 29Z" fill={light.sunDeep} />
          </Svg>
        </Animated.View>
      </View>
      <Animated.View style={[s.ripple, { top: plot }, water]}>
        <Svg width="100%" height="100%" viewBox="0 0 58 10">
          <Path d="M8 2.5H50M16 6.5H42" stroke={light.sunDeep} strokeWidth={2.2} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </>
  );
}

/** The picture behind the bars: a pale paper sun coming up out of still water. */
const Horizon = memo(function Horizon({ width, plot, water, begun }: { width: number; plot: number; water: number; begun: boolean }) {
  const reduced = useReduceMotion();
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? 1 : withTiming(begun ? 1 : 0, { duration: 1500, easing: lift });
    return () => cancelAnimation(up);
  }, [begun, reduced, up]);
  const radius = Math.min(width * 0.43, plot * 0.92);
  const disc = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * radius * 0.7 }] }));
  return (
    <>
      <View style={[s.clip, { height: plot }]}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <LinearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={theme.paper} /><Stop offset="0.55" stopColor={light.cream} /><Stop offset="1" stopColor={light.butter} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#sky${id})`} />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, disc]}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${plot}`}>
            <Defs>
              <RadialGradient id={`disc${id}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={light.glow} /><Stop offset="1" stopColor={light.halo} />
              </RadialGradient>
            </Defs>
            <Circle cx={width / 2} cy={plot} r={radius} fill={light.halo} />
            <Circle cx={width / 2} cy={plot} r={radius * 0.8} fill={`url(#disc${id})`} />
          </Svg>
        </Animated.View>
      </View>
      <View style={[s.water, { top: plot - 3, height: water + 3 }]}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${water + 3}`} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={`water${id}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={light.water} /><Stop offset="0.45" stopColor={light.sky} /><Stop offset="1" stopColor={theme.paper} />
            </LinearGradient>
          </Defs>
          <Path d={`M0 3Q${width * 0.2} 0 ${width * 0.45} 2.4T${width} 2V${water + 3}H0Z`} fill={`url(#water${id})`} />
          <Path d={`M0 3Q${width * 0.2} 0 ${width * 0.45} 2.4T${width} 2`} fill="none" stroke={light.rim} strokeWidth={2} />
          <G fill={light.rim} opacity={0.8}>
            <Ellipse cx={width * 0.12} cy={water * 0.86} rx={26} ry={1.4} /><Ellipse cx={width * 0.55} cy={water * 0.94} rx={34} ry={1.4} />
            <Ellipse cx={width * 0.88} cy={water * 0.82} rx={20} ry={1.4} />
          </G>
        </Svg>
      </View>
    </>
  );
});

/**
 * Bars of morning light. They come up from the horizon, morph between weeks, months, measures and movements,
 * and each one is a button that lights it.
 */
export function SunChart({ rays, chosen, focus, choose, label, plot, width }: {
  rays: readonly Ray[]; chosen: number | null; focus: number; choose(index: number | null): void; label: string; plot: number; width: number;
}) {
  const reduced = useReduceMotion();
  const [begun, begin] = useState(reduced);
  const ref = useFirstSight(() => begin(true), !reduced);
  const scroll = useRef<ScrollView>(null);
  const scale = useStudioFontScale();
  const side = width < 360 ? d.gap.xs : d.gap.lg;
  const inner = width - side * 2;
  // Bars share the width while each keeps a comfortable target. Past that the row scrolls sideways.
  const even = inner / rays.length;
  const step = even >= size.column * Math.max(1, scale) ? even : (size.column + d.gap.sm) * Math.max(1, scale);
  const total = step * rays.length;
  const bar = Math.round(Math.min(size.barMost, step * size.barShare));
  const water = size.ticks * scale + d.gap.sm + size.shore;
  const head = size.number * scale + d.gap.sm;
  const slots = Math.max(7, rays.length);
  const spill = total > inner + 1;
  useEffect(() => {
    if (spill) scroll.current?.scrollTo({ x: Math.max(0, (focus < 0 ? 0 : focus + 1.5) * step - inner), animated: false });
  }, [spill, step, inner, focus, rays.length]);
  // A single ray, or a long row that scrolls, stands straight.
  const fan = spill || rays.length < 3 ? 0 : FAN;
  const sunAt = chosen ?? focus;
  return (
    <View ref={ref} collapsable={false} style={{ height: head + plot + water }}>
      <View accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { top: head }]}>
        <Horizon width={width} plot={plot} water={water} begun={begun} />
      </View>
      <ScrollView ref={scroll} horizontal scrollEnabled={spill} showsHorizontalScrollIndicator={false} contentContainerStyle={{ width: Math.max(total, inner) + side * 2, height: head + plot + water }}>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: head }]}>
          <Finder x={side + step * (Math.max(0, sunAt) + 0.5)} plot={plot} up={begun && sunAt >= 0} />
        </View>
        {Array.from({ length: slots }, (_, i) => (
          <Column key={i} ray={rays[i]} index={i} order={Math.max(0, i - Math.max(0, rays.length - 9))} x={side + step * (Math.min(i, rays.length) + 0.5)} turn={fan * (Math.min(i, rays.length) / Math.max(1, rays.length - 1) * 2 - 1)}
            step={step} bar={bar} plot={plot} head={head} begun={begun}
            lit={chosen === i} quiet={chosen !== null && chosen !== i}
            press={() => { haptic('selection'); choose(chosen === i ? null : i); }} />
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  quiet: { opacity: v3.alpha.a50 },
  ray: { position: 'absolute' },
  number: { position: 'absolute', justifyContent: 'flex-end' },
  stand: { position: 'absolute', top: 0, bottom: 0 },
  press: { flexGrow: 1 },
  pebble: { position: 'absolute', width: size.pebble, height: size.pebble / 2, borderTopLeftRadius: size.pebble, borderTopRightRadius: size.pebble, backgroundColor: light.goldDeep },
  clip: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  sun: { position: 'absolute', left: 0, width: size.sun, height: size.sun },
  ripple: { position: 'absolute', left: 0, width: size.sun, height: d.gap.md },
  water: { position: 'absolute', left: 0, right: 0 },
});
