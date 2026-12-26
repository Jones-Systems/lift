// The sprig: one stem for one workout. Every exercise is a flower, every set a bud that opens into a leaf when it is logged.
// The same nodes are laid along a gentle wave at the top of the workout and along an arch on the finishing page.
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useApp } from '../lab/app';
import { movement } from '../lab/data';
import { useDevice } from '../lab/device';
import { isLogged, type Session } from '../lab/model';
import { drawEase, glide } from './kit';
import { bloom, sprig as s, sprigSize, type Species } from './sprig.tokens';
import { move as motion } from './tokens';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const hidden = { pointerEvents: 'none', 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;
const FOOT = { transformOrigin: '50% 100%' } as const;

/** What a stem carries, oldest first: a flag per set for each exercise. `kind` is its flower, when that is not its place on the stem. */
export type SprigItem = { key: string; sets: readonly boolean[]; kind?: number };
export const sprigOf = (session: Session): SprigItem[] => session.items.map((it, item) => ({ key: it.key, sets: it.sets.map((_, set) => isLogged(session, { item, set })) }));
export const speciesOf = (index: number): Species => bloom.species[index % bloom.species.length];

/* ---------------- a flower ---------------- */

const PETAL = {
  round: { w: 0.46, d: 'M12 32 C4 26 -1 13 4.500 4.500 C7 0.500 10 1.800 12.500 1 C15.500 0 18.500 1.500 20.500 5 C25 13 20 26 12 32 Z', veins: 'M12 30 C12 21 12.200 13 12.500 5 M11.700 28 C9 21 7.600 14 7.800 8 M12.300 28 C15.500 21 17 14 17 8' },
  long: { w: 0.2, d: 'M12 32 C5 24 2 11 8 2.500 C10 0 14 -0.300 16 2.500 C22 11 19 24 12 32 Z', veins: 'M10.500 27 C8.500 19 8.500 11 10 5 M13.500 27 C15.500 19 15.500 11 14 5' },
  notch: { w: 0.54, d: 'M12 32 C2 26 -2 11 4 3.500 C7 0.300 10.500 1.500 12 5 C14 1 17.500 0 20.500 3.500 C26 11 22 26 12 32 Z', veins: 'M12 30 C12 23 12 16 12 9 M11.600 28 C8 22 6 15 6 8 M12.400 28 C16 22 18.300 15 18.300 8' },
  strap: { w: 0.26, d: 'M12 32 C6 25 3 13 4.500 3 L7.500 0.800 L10 3 L12.500 0.300 L15 3 L17.500 1 L19.700 3.400 C21 13 18 25 12 32 Z', veins: 'M11.300 28 C9.300 20 8.500 12 8.700 6 M12.700 28 C14.700 20 15.500 12 15.500 6' },
} as const;

/**
 * `open` runs from 0 (a closed bud) to 1 (in full flower). It moves there by itself, so a finished exercise opens on its
 * own; petals stay gathered at the top while closed and fan round to their places.
 */
export function Bloom({ index, size, open, delay = 0, from }: { index: number; size: number; open: number; delay?: number; /** Where to begin on arrival; by default it is already there. */ from?: number }) {
  const { reduceMotion } = useApp();
  const kind = speciesOf(index);
  // Below 0 the flower is still on its way out of the stem.
  const t = useSharedValue(reduceMotion ? open : from ?? open);
  const p = useDerivedValue(() => Math.max(0, t.value));
  const budding = useAnimatedStyle(() => ({ transform: [{ scale: t.value < 0 ? 1 + t.value / BUDDING : 1 }] }));
  useEffect(() => {
    t.value = reduceMotion ? open : withDelay(delay, withTiming(open, glide(motion.grow * (from === undefined ? 1 : 1.3))));
    return () => cancelAnimation(t);
    // `from` only matters on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, delay, reduceMotion, t]);
  const heart = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0, p.value * 1.15 - 0.15) }] }));
  const sepal = useAnimatedStyle(() => ({ transform: [{ translateY: size * 0.16 * (1 - p.value) }, { scale: Math.max(0, 1 - p.value) }] }));
  const heartSize = size * 0.3;
  return (
    <Reanimated.View {...hidden} style={[{ width: size, height: size }, budding]}>
      {Array.from({ length: kind.petals }, (_, i) => <Petal key={i} p={p} i={i} kind={kind} size={size} />)}
      <Reanimated.View style={[s.free, { left: size * 0.36, top: size * 0.44, width: size * 0.28, height: size * 0.28 }, sepal]}>
        <Svg width={size * 0.28} height={size * 0.28} viewBox="0 0 20 20"><Path d="M10 20 C1 18 -1 8 1 0 C5 3 7 5 8 8 C8.500 4 9 2 10 0 C11 2 11.500 4 12 8 C13 5 15 3 19 0 C21 8 19 18 10 20 Z" fill={bloom.sepal} /></Svg>
      </Reanimated.View>
      <Reanimated.View style={[s.free, { left: (size - heartSize) / 2, top: (size - heartSize) / 2 }, heart]}>
        <Svg width={heartSize} height={heartSize} viewBox="0 0 20 20"><Path d="M10 4.500 C13.500 4.200 15.800 7 15.500 10.300 C15.200 13.800 13 15.700 9.700 15.500 C6.300 15.300 4.300 13 4.500 9.700 C4.700 6.500 7 4.700 10 4.500 Z" fill={kind.heart} />{STAMENS.map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={i % 3 ? 1 : 1.25} fill={kind.dust} />)}</Svg>
      </Reanimated.View>
    </Reanimated.View>
  );
}
const BUDDING = 0.3;
/** Anthers: an outer ring and a few at the middle. */
const STAMENS = [[10, 2], [14.600, 3.600], [17.900, 8], [17.600, 12.700], [14, 17], [9, 18], [4.200, 15.700], [2, 11], [2.800, 6], [6, 3], [8.500, 8.700], [11.800, 8.300], [10.300, 11.600]] as const;
function Petal({ p, i, kind, size }: { p: Readonly<SharedValue<number>>; i: number; kind: Species; size: number }) {
  const { w, d, veins } = PETAL[kind.shape];
  const width = size * w;
  const height = size * 0.5;
  // Middle petals sit upright in the bud; the outer ones fan furthest, so the flower opens from its heart.
  const full = ((i + 0.5) / kind.petals) * 360 - 180;
  const at = useAnimatedStyle(() => ({ transform: [{ translateY: size * 0.16 * (1 - p.value) }, { rotate: `${full * (0.09 + 0.91 * p.value)}deg` }, { scaleX: 0.55 + 0.45 * p.value }, { scaleY: 0.86 + 0.14 * p.value }] }));
  return (
    <Reanimated.View style={[s.free, FOOT, { left: (size - width) / 2, top: 0, width, height }, at]}>
      <Svg width={width} height={height} viewBox="0 0 24 32" preserveAspectRatio="none"><Path d={d} fill={i % 2 ? kind.deep : kind.tone} stroke={kind.vein} strokeWidth={bloom.edgeWidth} strokeLinejoin="round" /><Path d={veins} fill="none" stroke={kind.vein} strokeWidth={bloom.petalVein} strokeLinecap="round" /></Svg>
    </Reanimated.View>
  );
}

/* ---------------- a set ---------------- */

const LEAF = 'M12 32 C1 26 -2 13 12 0 C26 12 23 26 12 32 Z';
const HALF = 'M12 32 C23 26 26 12 12 0 C12.600 11 12.500 22 12 32 Z';
const VEIN = 'M12 31 C12.500 22 12.300 13 12 5 M12.200 25 C9.500 23.500 7 21 5.500 18.500 M12.300 18.500 C10 17 7.700 14.500 6.700 12 M12.300 24 C15 22.500 17.500 20 19 17.500 M12.200 17.500 C14.500 16 16.700 13.500 17.700 11';
const BUD = 'M12 32 C4 27 3 14 12 4 C21 14 20 27 12 32 Z';
/** One pressed leaf: the half in shade, then its veins. */
export function PressedLeaf({ width, height, tone }: { width: number; height: number; tone: string }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 24 32" preserveAspectRatio="none">
      <Path d={LEAF} fill={tone} /><Path d={HALF} fill={bloom.leafShade} fillOpacity={bloom.leafShadeFaint} /><Path d={VEIN} fill="none" stroke={bloom.leafLine} strokeWidth={bloom.veinWidth} strokeLinecap="round" />
    </Svg>
  );
}
/** A bud that becomes a leaf. It is anchored at the middle of its foot, so it always turns about the stem. */
export function SetLeaf({ x, y, turn, size, bud, tone, open, now = false, delay = 0, from }: {
  x: number; y: number; turn: number; size: number; bud: number; tone: string; open: boolean; now?: boolean; delay?: number; from?: number;
}) {
  const { reduceMotion } = useApp();
  const goal = open ? 1 : 0;
  const p = useSharedValue(reduceMotion ? goal : from ?? goal);
  const near = useSharedValue(now ? 1 : 0);
  const sway = useSharedValue(0);
  useEffect(() => { p.value = reduceMotion ? goal : withDelay(delay, withTiming(goal, glide(motion.grow))); return () => cancelAnimation(p); }, [goal, delay, reduceMotion, p]);
  useEffect(() => { near.value = reduceMotion ? (now ? 1 : 0) : withTiming(now ? 1 : 0, glide(motion.rise)); }, [now, reduceMotion, near]);
  // The only idle life on the sprig: the bud in front of you stirs.
  useEffect(() => {
    if (now && !reduceMotion) sway.value = withRepeat(withTiming(1, { duration: motion.sway / 3, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.Never }), -1, true);
    else sway.value = 0;
    return () => cancelAnimation(sway);
  }, [now, reduceMotion, sway]);
  // Unfurling: a rolled leaf lies close to the stem, then swings out and widens.
  const leaf = useAnimatedStyle(() => {
    const t = p.value;
    return { transform: [{ rotate: `${turn * (0.25 + 0.75 * t)}deg` }, { scaleX: 0.12 + 0.88 * Math.max(0, t * 1.4 - 0.4) }, { scaleY: Math.min(1, t * 1.6) }] };
  });
  const closed = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn + (sway.value - 0.5) * 2 * sprigSize.sway * near.value}deg` }, { scale: (1 - p.value) * (1 + near.value * 0.45) }] }));
  // Pollen light, once, when this set is logged in front of you.
  const was = useRef(open);
  const glow = useSharedValue(1);
  useEffect(() => {
    if (open && !was.current && !reduceMotion) { glow.value = 0; glow.value = withTiming(1, glide(bloom.glowMs)); }
    was.current = open;
  }, [open, reduceMotion, glow]);
  const lit = useAnimatedStyle(() => ({ opacity: glow.value === 1 ? 0 : 1 - glow.value * glow.value, transform: [{ scale: 0.4 + glow.value * 1.9 }] }));
  const lw = size * 0.72;
  const bw = bud * 0.72;
  return (
    <>
      <Reanimated.View style={[s.free, { left: x - size / 2, top: y - size / 2 + (Math.abs(turn) > 90 ? size * 0.4 : -size * 0.4), width: size, height: size }, lit]}><Svg width={size} height={size} viewBox="0 0 20 20"><Circle cx={10} cy={10} r={10} fill={bloom.halo} /></Svg></Reanimated.View>
      <Reanimated.View style={[s.free, FOOT, { left: x - bw / 2, top: y - bud, width: bw, height: bud }, closed]}>
        <Svg width={bw} height={bud} viewBox="0 0 24 32" preserveAspectRatio="none"><Path d={BUD} fill={now ? bloom.budNow : bloom.bud} /></Svg>
      </Reanimated.View>
      <Reanimated.View style={[s.free, FOOT, { left: x - lw / 2, top: y - size, width: lw, height: size }, leaf]}>
        <PressedLeaf width={lw} height={size} tone={tone} />
      </Reanimated.View>
    </>
  );
}
export const leafTone = (n: number) => bloom.leafTones[n % bloom.leafTones.length];

/* ---------------- stems ---------------- */

type Point = readonly [number, number];
const pathOf = (points: readonly Point[]): string => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
const lengthOf = (points: readonly Point[]): number => points.reduce((sum, [x, y], i) => (i ? sum + Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0), 0);

/** The stem, grown as far as `upTo` (0–1). */
function Stem({ points, width, height, upTo, from, duration = motion.grow, quiet = true, weight = bloom.stemWidth }: { points: readonly Point[]; width: number; height: number; upTo: number; from?: number; duration?: number; quiet?: boolean; weight?: number }) {
  const { reduceMotion } = useApp();
  const length = useMemo(() => lengthOf(points) + 1, [points]);
  const d = useMemo(() => pathOf(points), [points]);
  const p = useSharedValue(reduceMotion ? upTo : from ?? upTo);
  useEffect(() => { p.value = reduceMotion ? upTo : withTiming(upTo, glide(duration, drawEase)); return () => cancelAnimation(p); }, [upTo, duration, reduceMotion, p]);
  const grown = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - p.value) }));
  return (
    <Svg width={width} height={height} style={s.free}>
      {quiet ? <Path d={d} stroke={bloom.stemQuiet} strokeWidth={weight} strokeLinecap="round" fill="none" /> : null}
      <AnimatedPath d={d} animatedProps={grown} strokeDasharray={[length, length]} stroke={bloom.stem} strokeWidth={weight} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/* ---------------- along the top of the workout ---------------- */

/** The stem starts off the page's edge. */
const LEAD = 30;

/** Tap a flower to go to that exercise. `onPick` gets the exercise's index. */
export function SprigBar({ session, onPick }: { session: Session; onPick: (item: number) => void }) {
  const { width, short } = useDevice();
  const size = short ? sprigSize.short : sprigSize.tall;
  const items = sprigOf(session);
  const count = items.reduce((n, it) => n + it.sets.length, 0);
  const room = width - sprigSize.gutter * 2;
  // A long workout keeps full-size targets and scrolls sideways instead of shrinking.
  const inner = Math.max(room, items.length * sprigSize.cell);
  const extra = (inner - items.length * sprigSize.cell) / Math.max(1, count - items.length);
  const stemY = (x: number) => size.stem + Math.sin((x / inner) * Math.PI * 2.4 + 0.6) * size.wave;
  const points = useMemo<Point[]>(() => Array.from({ length: 61 }, (_, i) => { const x = -LEAD + (i / 60) * (inner + 14); return [x + LEAD, stemY(x)]; }),
    // stemY depends only on these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inner, size]);
  let x = 0;
  const cells = items.map((it) => { const w = sprigSize.cell + extra * (it.sets.length - 1); const cell = { left: x, width: w }; x += w; return cell; });
  const scroller = useRef<ScrollView | null>(null);
  const { at } = session;
  const here = cells[at.item];
  useEffect(() => { if (inner > room) scroller.current?.scrollTo({ x: Math.max(0, here.left - room / 2 + here.width / 2), animated: true }); }, [inner, room, here.left, here.width]);
  const setX = (item: number, set: number) => cells[item].left + ((set + 0.5) / items[item].sets.length) * (cells[item].width - size.bloom * 0.34);
  const done = session.phase === 'done';
  const nowX = done ? inner : setX(at.item, at.set);
  let n = -1;
  return (
    <ScrollView ref={scroller} horizontal scrollEnabled={inner > room} showsHorizontalScrollIndicator={false} style={[s.bar, { height: size.height, flexGrow: 0 }]} contentContainerStyle={{ paddingHorizontal: sprigSize.gutter }}>
      <View style={{ width: inner, height: size.height }} testID="t1-sprig">
        <View {...hidden} style={[s.free, { left: -LEAD, top: 0 }]}>
          <Stem points={points} width={inner + LEAD * 2} height={size.height} upTo={Math.min(1, (nowX + LEAD) / (inner + 14))} />
        </View>
        {items.map((it, i) => {
          const cx = cells[i].left + cells[i].width - size.bloom / 2 + 2;
          const cy = size.stem - size.lift;
          const got = it.sets.filter(Boolean).length;
          const here_ = i === at.item && !done;
          return (
            <View key={it.key} {...hidden} style={s.free}>
              <Svg width={30} height={size.height} style={[s.free, { left: cx - 15 }]}><Path d={`M4 ${stemY(cx - 11)} C10 ${size.stem - 6} 15 ${cy + 20} 15 ${cy + 6}`} stroke={got ? bloom.stem : bloom.stemQuiet} strokeWidth={bloom.stemWidth * 0.85} strokeLinecap="round" fill="none" /></Svg>
              <Halo on={here_} x={cx} y={cy} size={size.bloom} />
              <View style={[s.free, { left: cx - size.bloom / 2, top: cy - size.bloom / 2 }]}><Bloom index={i} size={size.bloom} open={got === it.sets.length ? 1 : (got / it.sets.length) * 0.28} delay={got === it.sets.length ? 260 : 0} /></View>
              {it.sets.map((logged, j) => {
                n += 1;
                const sx = setX(i, j);
                const up = n % 2 === 0 && Math.abs(sx - cx) > size.bloom * 0.5;
                return <SetLeaf key={j} x={sx} y={stemY(sx)} turn={up ? 34 : 146} size={size.leaf} bud={size.bud} tone={leafTone(n)} open={logged} now={here_ && j === at.set} />;
              })}
            </View>
          );
        })}
        {items.map((it, i) => {
          const got = it.sets.filter(Boolean).length;
          return (
            <Pressable key={it.key} testID={`t1-sprig-${i}`} accessibilityRole="button" aria-selected={i === at.item} onPress={() => onPick(i)}
              accessibilityLabel={`${movement(session.items[i].move).name}, ${got} of ${it.sets.length} sets logged`} style={({ pressed }) => [s.touch, { left: cells[i].left, width: cells[i].width }, pressed && s.pressed]} />
          );
        })}
      </View>
    </ScrollView>
  );
}
/** The patch of sun behind the exercise you are on. */
function Halo({ on, x, y, size }: { on: boolean; x: number; y: number; size: number }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? (on ? 1 : 0) : withTiming(on ? 1 : 0, glide(motion.rise)); }, [on, reduceMotion, p]);
  const wide = size * 1.16;
  const style = useAnimatedStyle(() => ({ transform: [{ scale: p.value }] }));
  return <Reanimated.View style={[s.free, { left: x - wide / 2, top: y - wide / 2 }, style]}><Svg width={wide} height={wide} viewBox="0 0 100 100"><Path d="M50 1 C77 0 98 20 98.500 49 C99.500 78 79 98 51 98.500 C22 99.500 2 79 1.500 51 C0.500 23 22 2.500 50 1 Z" fill={bloom.halo} /></Svg></Reanimated.View>;
}

/* ---------------- the finishing arch ---------------- */

/** The whole sprig in flower, bent into an arch over whoever stands beneath it. It grows, leafs and blooms once. */
export function SprigArch({ items, width, height, big, delay = 0 }: { items: readonly SprigItem[]; width: number; height: number; /** Flower size. */ big: number; delay?: number }) {
  const margin = big * 0.6;
  const radius = width / 2 - margin;
  const top = big * 0.55;
  const { points, along } = useMemo(() => {
    const leg = Math.max(0, height - top - radius);
    const round = Math.PI * radius;
    const total = leg + round + leg * 0.72;
    const at = (d: number): { x: number; y: number; angle: number } => {
      const wobble = Math.sin((d / total) * Math.PI * 5) * 2.5;
      if (d <= leg) return { x: margin + wobble, y: height - d, angle: -90 };
      if (d <= leg + round) { const a = Math.PI - (d - leg) / radius; return { x: width / 2 + Math.cos(a) * (radius - wobble), y: top + radius - Math.sin(a) * (radius - wobble), angle: 90 - (a * 180) / Math.PI }; }
      return { x: width - margin - wobble, y: top + radius + (d - leg - round), angle: 90 };
    };
    return { points: Array.from({ length: 91 }, (_, i) => { const q = at((i / 90) * total); return [q.x, q.y] as const; }), along: (t: number) => at(t * total) };
  }, [width, height, margin, radius, top]);
  // Each exercise takes room for its flower and a little for each set.
  const weight = (it: SprigItem) => 1.5 + it.sets.length;
  const whole = items.reduce((k, it) => k + weight(it), 0);
  const leafSize = Math.min(big * 0.62, 34);
  let start = 0.03;
  let n = -1;
  const sets = items.reduce((k, it) => k + it.sets.length, 0);
  // One or two flowers stand in the middle of their stretch, and a short workout still gets a leafy arch: the spare leaves
  // are smaller and paler than the ones you grew.
  const few = items.length < 3;
  const spare = Math.max(0, 12 - sets - items.length);
  return (
    <View {...hidden} style={{ width, height }}>
      <Stem points={points} width={width} height={height} upTo={1} from={0} duration={motion.grow * 1.35} quiet={false} weight={bloom.stemWidth * 1.15} />
      {Array.from({ length: spare }, (_, i) => {
        const t = 0.06 + (i / Math.max(1, spare - 1)) * 0.9;
        const q = along(t);
        return <SetLeaf key={i} x={q.x} y={q.y} turn={q.angle + 90 + (i % 2 ? 46 : -46)} size={leafSize * 0.66} bud={0} tone={bloom.stemQuiet} open from={0} delay={delay + t * motion.grow * 1.1 + 120} />;
      })}
      {items.map((it, i) => {
        const span = (weight(it) / whole) * 0.95;
        const begin = start;
        start += span;
        const share = begin + span * (few ? 0.5 : 0.86);
        const flower = along(share);
        return (
          <View key={it.key} style={s.free}>
            {it.sets.map((_, j) => {
              n += 1;
              const step = (j + 0.6) / it.sets.length;
              const t = begin + span * (few ? (step < 0.5 ? step * 0.7 : 0.34 + step * 0.6) : 0.66 * step);
              const q = along(t);
              return <SetLeaf key={j} x={q.x} y={q.y} turn={q.angle + 90 + (n % 2 ? 52 : -52)} size={leafSize} bud={0} tone={leafTone(n)} open from={0} delay={delay + t * motion.grow * 1.1 + 120} />;
            })}
            <View style={[s.free, { left: flower.x - big / 2, top: flower.y - big / 2, transform: [{ rotate: `${flower.angle}deg` }] }]}>
              <Bloom index={it.kind ?? i} size={big} open={1} from={-BUDDING} delay={delay + share * motion.grow * 1.1 + 200} />
            </View>
          </View>
        );
      })}
    </View>
  );
}
