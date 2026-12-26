// The mountain range that is the chart. Every summit is a real value measured from the ground at zero; the land between
// summits falls away, a day with nothing is a valley, and what is only planned stands back in the mist.
import { useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { rng } from '../t3t4-core/draw';
import { breeze, pinePath, Press, Txt } from './kit';
import { Hiker } from './TodayHiker';
import { c, motion, size, sp } from './tokens';

const MotionPath = Reanimated.createAnimatedComponent(Path);
/** Samples from one summit to the next. A flank always meets the ground before the neighbouring summit, so none is hidden. */
const STEPS = 10;
const REACH = 9.4;
/** Room at both ends, so the first and last mountains keep both their flanks. */
const SIDE = 24;

/** Height of a mountain `at` samples from its summit: steep near the top, sweeping out at the foot, a little rocky. */
function flank(height: number, at: number, rock: number): number {
  'worklet';
  if (height <= 0 || at >= REACH) return 0;
  const d = at / REACH;
  return height * Math.pow(1 - d, 1.32) * (1 + rock * d * (1 - d) * 1.2);
}
/** How far mountain `i` of `n` has come up when the whole range is `time` of the way through. */
function risen(time: number, i: number, n: number): number {
  'worklet';
  const own = Math.min(1, Math.max(0, time * 1.7 - (0.7 * i) / Math.max(1, n - 1)));
  return 1 - Math.pow(1 - own, 3);
}
type Land = 'range' | 'shade' | 'snow' | 'mist';
/** One path for the whole range at the given heights: its outline, its shaded sides or its snowy tops. `mist` is the outline
 * of separate mountains, with nothing along the ground between them. */
function landPath(heights: readonly number[], cell: number, side: number, ground: number, rocks: readonly number[], what: Land, open: boolean): string {
  'worklet';
  const n = heights.length;
  const r = (v: number) => Math.round(v * 10) / 10;
  const rock = (i: number, k: number) => rocks[Math.floor(i * 23 + k * 7) % rocks.length];
  const left = (i: number, k: number) => flank(heights[i] ?? 0, k, rock(i, k));
  const right = (i: number, k: number) => flank(heights[i] ?? 0, k, rock(i, k + 11));
  let d = '';
  if (what === 'range' || what === 'mist') {
    let low = true;
    for (let i = -1; i < n; i += 1) for (let k = 0; k < STEPS; k += 1) {
      const y = Math.max(i >= 0 ? right(i, k) : 0, i + 1 < n ? left(i + 1, STEPS - k) : 0);
      const flat = what === 'mist' && low && y <= 0;
      low = y <= 0;
      d += `${d && !flat ? 'L' : 'M'}${r(side + cell * (i + 0.5 + k / STEPS))} ${r(ground - y)}`;
    }
    if (what === 'mist') return d;
    d += `L${r(side * 2 + cell * (n + 0.5))} ${ground}`;
    return open ? d : `${d} Z`;
  }
  for (let i = 0; i < n; i += 1) {
    const h = heights[i];
    if (h < 4) continue;
    const x = side + cell * (i + 0.5);
    if (what === 'snow') {
      if (h < 46) continue;
      d += `M${r(x)} ${r(ground - h)} L${r(x + cell * 0.13)} ${r(ground - right(i, 1.3))} L${r(x + cell * 0.06)} ${r(ground - h * 0.8)} L${r(x)} ${r(ground - h * 0.73)} L${r(x - cell * 0.05)} ${r(ground - h * 0.81)} L${r(x - cell * 0.12)} ${r(ground - left(i, 1.2))} Z `;
      continue;
    }
    // The side away from the sun: under this summit's right flank, down to where the next mountain covers it.
    let over = ''; let under = '';
    for (let k = 0; k <= STEPS; k += 1) {
      const top = right(i, k); const next = left(i + 1, STEPS - k);
      if (top <= next && k > 0) break;
      over += `${k ? 'L' : 'M'}${r(x + (cell * k) / STEPS)} ${r(ground - top)} `;
      if (k > 1) under = `L${r(x + (cell * k) / STEPS)} ${r(ground - next)} ${under}`;
    }
    d += `${over}${under}L${r(x + cell * 0.2)} ${ground} L${r(x + cell * 0.02)} ${r(ground - h * 0.34)} L${r(x + cell * 0.09)} ${r(ground - h * 0.62)} Z `;
  }
  return d || 'M0 0';
}

function Range({ heights, cell, side, ground, rocks, what, fill, line }: { heights: SharedValue<number[]>; cell: number; side: number; ground: number; rocks: readonly number[]; what: Land; fill?: string; line?: { draw: SharedValue<number>; length: number } }) {
  const props = useAnimatedProps(() => ({ d: landPath(heights.value, cell, side, ground, rocks, what, !!line), ...(line ? { strokeDashoffset: line.length * (1 - line.draw.value) } : null) }), [cell, side, ground, rocks, what, line]);
  if (line) return <MotionPath animatedProps={props} stroke={c.pine} strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" fill="none" strokeDasharray={`${line.length} ${line.length}`} />;
  return <MotionPath animatedProps={props} fill={fill} />;
}

export type RidgePoint = { key: string; label: string; long: string; value: number; front: number; planned: number; future: boolean; current: boolean };
type Props = {
  points: readonly RidgePoint[]; height: number; chosen: number; onChoose: (index: number) => void; format: (value: number) => string;
  /** What a screen reader hears for the value, with its unit. */ speak: (point: RidgePoint) => string;
  /** Colours of the main range and of the lower one in front of it. */ colors: { back: string; shade: string; front: string };
};

export function ProgressRidge({ points, height, chosen, onChoose, format, speak, colors }: Props) {
  const { reduceMotion } = useDemo();
  const { width, fontScale } = useRoom();
  const n = points.length;
  const cell = Math.max((width - SIDE * 2) / n, (n > 7 ? 56 : 44) * Math.min(fontScale, 2));
  const side = SIDE;
  const total = cell * n + side * 2;
  const foot = size.touch * Math.min(fontScale, 1.6) - sp[8];
  const ground = height;
  const most = Math.max(1, ...points.map((p) => Math.max(p.value, p.planned)));
  // A lone peak stays a mountain, not a needle.
  const tall = Math.min(height - 62 * Math.min(fontScale, 1.6), cell * 3.3);
  const values = points.map((p) => p.value);
  const fronts = points.map((p) => p.front);
  const wanted = [...values, ...fronts].map((v) => (v / most) * tall);
  const signature = wanted.map((v) => v.toFixed(1)).join();
  const rocks = useMemo(() => { const next = rng(n * 7 + 3); return Array.from({ length: 41 }, () => next() - 0.5); }, [n]);

  const from = useSharedValue<number[]>(wanted);
  const to = useSharedValue<number[]>(wanted);
  const mix = useSharedValue(1);
  const grow = useSharedValue(reduceMotion ? 1 : 0);
  const draw = useSharedValue(reduceMotion ? 1 : 0);
  const now = useDerivedValue(() => to.value.map((v, i) => (from.value[i] ?? 0) + (v - (from.value[i] ?? 0)) * mix.value));
  const back = useDerivedValue(() => now.value.slice(0, n).map((v, i) => v * risen(grow.value, i, n)), [n]);
  const front = useDerivedValue(() => now.value.slice(n).map((v, i) => v * risen(grow.value, i, n)), [n]);
  // The skyline draws itself from left to right while the land comes up under it, one mountain after the next.
  useEffect(() => {
    if (reduceMotion) { grow.value = 1; draw.value = 1; return undefined; }
    draw.value = withTiming(1, { duration: motion.trail, easing: Easing.linear });
    grow.value = withTiming(1, { duration: motion.trail * 1.3, easing: Easing.linear });
    return () => { cancelAnimation(draw); cancelAnimation(grow); };
  }, [draw, grow, reduceMotion]);
  // A new filter moves the same mountains to their new heights.
  const shown = useRef(signature);
  useEffect(() => {
    if (shown.current === signature) return;
    shown.current = signature;
    from.value = now.value; to.value = wanted; mix.value = 0;
    mix.value = reduceMotion ? 1 : withTiming(1, { duration: motion.drift, easing: breeze });
    // `wanted` is rebuilt on each render; its signature says when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, reduceMotion]);
  const line = useMemo(() => ({ draw, length: Math.ceil(total + tall * n * 2.4) }), [draw, total, tall, n]);
  const mist = useMemo(() => landPath(points.map((p) => (p.planned / most) * tall), cell, side, ground, rocks, 'mist', true), [points, most, tall, cell, side, ground, rocks]);
  const scroll = useRef<ScrollView | null>(null);
  const wide = total > width + 1;
  return (
    <ScrollView ref={scroll} horizontal scrollEnabled={wide} showsHorizontalScrollIndicator={false} style={s.scroll} onContentSizeChange={() => { if (wide) scroll.current?.scrollTo({ x: Math.max(0, side + cell * (chosen + 0.5) - width * 0.62), animated: false }); }}>
      <View style={{ width: total, height: height + foot }}>
        <Svg pointerEvents="none" width={total} height={height + 2}>
          <Path d={mist} fill={c.day} opacity={0.8} stroke={c.fern} strokeWidth={2.2} strokeDasharray="6 6" strokeLinejoin="round" />
          {points.map((p, i) => (p.value || p.planned || p.future ? null : <Path key={p.key} d={`${pinePath(side + cell * (i + 0.36), ground + 1, 20)} ${pinePath(side + cell * (i + 0.62), ground + 1, 28)}`} fill={c.moss} />))}
          <Range heights={back} cell={cell} side={side} ground={ground} rocks={rocks} what="range" fill={colors.back} />
          <Range heights={back} cell={cell} side={side} ground={ground} rocks={rocks} what="shade" fill={colors.shade} />
          <Range heights={back} cell={cell} side={side} ground={ground} rocks={rocks} what="snow" fill={c.day} />
          <Range heights={back} cell={cell} side={side} ground={ground} rocks={rocks} what="range" line={line} />
          <Range heights={front} cell={cell} side={side} ground={ground} rocks={rocks} what="range" fill={colors.front} />
        </Svg>
        {points.map((p, i) => (p.planned > 0 && !p.value ? <View key={p.key} pointerEvents="none" style={[s.over, { left: side + cell * i - sp[18], width: cell + sp[18] * 2, top: ground - (p.planned / most) * tall - 20 }]}><Txt role="tab" color={c.soft} center numberOfLines={1}>planned</Txt></View> : null))}
        {points.map((p, i) => <Summit key={p.key} index={i} heights={back} left={side + cell * i} width={cell} ground={ground} text={p.value > 0 ? format(p.value) : ''} chosen={i === chosen} />)}
        {points.map((p, i) => (p.current && !p.value ? <View key={p.key} pointerEvents="none" style={[s.over, { left: side + cell * (i + 0.5) - 15, top: ground - 44 }]}><Hiker height={46} /></View> : null))}
        <View style={[s.columns, { left: side }]}>
          {points.map((p, i) => (
            <Press key={p.key} label={`${p.long}: ${speak(p)}`} selected={i === chosen} onPress={() => onChoose(i)} style={{ width: cell }}>
              <View style={{ paddingTop: height }}><View style={[s.label, { height: foot }]}><Txt role={i === chosen ? 'noteStrong' : 'note'} color={i === chosen ? c.sun : c.onForest} center numberOfLines={1}>{p.label}</Txt></View></View>
            </Press>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

/** The number on a summit. Choosing it puts the number on a signboard with a flag. */
function Summit({ index, heights, left, width, ground, text, chosen }: { index: number; heights: SharedValue<number[]>; left: number; width: number; ground: number; text: string; chosen: boolean }) {
  const { reduceMotion } = useDemo();
  const plant = useSharedValue(chosen ? 1 : 0);
  useEffect(() => { plant.value = reduceMotion ? (chosen ? 1 : 0) : withTiming(chosen ? 1 : 0, { duration: chosen ? 420 : 160, easing: breeze }); }, [chosen, plant, reduceMotion]);
  const ride = useAnimatedStyle(() => ({ transform: [{ translateY: -(heights.value[index] ?? 0) }] }), [index]);
  const flag = useAnimatedStyle(() => ({ opacity: plant.value, transform: [{ translateY: (1 - plant.value) * 16 }] }));
  return (
    <Reanimated.View pointerEvents="none" style={[s.summit, { left: left - sp[10], width: width + sp[20], top: ground - sp[72] - sp[14] }, ride]}>
      {chosen ? <Reanimated.View style={[s.sign, !text && s.beside, flag]}><Svg width={26} height={text ? 24 : 48}><Path d={`M5 ${text ? 24 : 48} L5 3`} stroke={c.pine} strokeWidth={3} strokeLinecap="round" /><Path d="M5 3 L24 9 L5 16 Z" fill={c.clay} /></Svg></Reanimated.View> : null}
      {text ? <View style={[s.number, chosen && s.numberOn]}><Txt role="noteStrong" center numberOfLines={1}>{text}</Txt></View> : null}
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  scroll: { flexGrow: 0 }, over: { position: 'absolute' },
  summit: { position: 'absolute', height: sp[72] + sp[14], alignItems: 'center', justifyContent: 'flex-end', paddingBottom: sp[4] },
  beside: { marginLeft: sp[56] }, sign: { marginBottom: -size.hair, marginLeft: sp[20] }, number: { paddingHorizontal: sp[6], borderRadius: sp[6] }, numberOn: { backgroundColor: c.ochre },
  columns: { position: 'absolute', top: 0, flexDirection: 'row' }, label: { justifyContent: 'center' },
});
