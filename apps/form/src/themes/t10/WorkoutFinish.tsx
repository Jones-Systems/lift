// The celebration. Every set you did is a light: they rise, spiral together, burst, and settle as a constellation around you
// while your arms go up and an aurora opens behind. It plays once and is then still; touch the sky to see it again.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop, Svg } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { number, picture } from '../t09t10core/charts';
import type { Point } from '../t09t10core/curve';
import { EXERCISES, GROUP, recordKg, recordSets, WEEK, type HistoryRecord } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { plural, useDemo } from '../t09t10core/store';
import { Btn, Halo, Txt, useScale10, useSvgId } from './kit';
import { areaLight, g, k } from './kit.tokens';
import { live } from './Workout.tokens';
import { beat, cheer, curtains, f, ft } from './WorkoutFinish.tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const ACircle = Reanimated.createAnimatedComponent(Circle);
const AG = Reanimated.createAnimatedComponent(G);

export function FinishBody({ record }: { record: HistoryRecord }) {
  const { state, act } = useDemo();
  const { height, top, bottom, compact } = useStage();
  const { large } = useScale10();
  const stage = large ? ft.stageLarge : Math.round(height * (compact ? ft.stageCompact : ft.stage));
  const sets = recordSets(record);
  const kg = recordKg(record);
  const week = state.history.filter((item) => !item.snack && item.date >= WEEK[0].id).length;
  const goal = GROUP.people[0].goal;
  const warm = record.snack ? 'Small and mighty. It all counts.'
    : week >= goal ? `That’s ${week} of ${goal} this week. Your week is complete.` : `That’s ${plural(week, 'workout')} this week. Lovely going.`;
  const reps = record.items.reduce((sum, item) => sum + item.sets.reduce((total, set) => total + set.reps, 0), 0);
  const body = (
    <>
      <View style={f.words}>
        <Txt role={compact ? 'title' : 'hero'} heading live>You lit up the sky</Txt>
        <Txt>{record.title}, done. {warm}</Txt>
      </View>
      <View style={large ? f.statsLarge : f.stats}>
        <Stat to={record.minutes} unit={record.minutes === 1 ? 'minute' : 'minutes'} color={g.mint} />
        <Stat to={sets} unit={sets === 1 ? 'set' : 'sets'} color={g.violet} />
        {kg ? <Stat to={kg} unit="kg lifted" color={g.gold} /> : <Stat to={reps} unit="reps" color={g.gold} />}
      </View>
      {kg ? <Txt color={g.gold}>{picture(kg)}!</Txt> : null}
    </>
  );
  const foot = (
    <View style={[k.gutter, f.foot, { paddingBottom: bottom + (compact ? 2 : 6) }]}>
      <Btn label="See it in your history" iconEnd="arrow-right" onPress={() => act({ type: 'leave-finish', to: 'record' })} testID="t10-see-history" style={{ minHeight: compact ? live.logCompact : live.log }} />
      <Btn small tone="clear" label="Back to today" onPress={() => act({ type: 'leave-finish', to: 'today' })} testID="t10-back-today" />
    </View>
  );
  if (large) return <View style={k.fill}><ScrollView style={k.fill} showsVerticalScrollIndicator={false}><Sky record={record} height={stage} top={top} /><View style={[k.gutter, f.bodyLarge]}>{body}</View></ScrollView>{foot}</View>;
  return <View style={k.fill}><Sky record={record} height={stage} top={top} /><View style={[k.fill, k.gutter, f.body]}>{body}</View>{foot}</View>;
}

/** Counts up in a few calm steps. The full number is what assistive tech hears. */
function Stat({ to, unit, color }: { to: number; unit: string; color: string }) {
  const { reduce, compact } = useStage();
  const { of } = useScale10();
  const [step, setStep] = useState(reduce ? ft.count : 0);
  useEffect(() => {
    if (reduce) return undefined;
    let at = 0;
    const timer = setInterval(() => { at += 1; setStep(at); if (at >= ft.count) clearInterval(timer); }, ft.countEvery);
    return () => clearInterval(timer);
  }, [reduce]);
  const share = 1 - (1 - step / ft.count) ** 3;
  const size = (compact ? ft.statNumberCompact : ft.statNumber) * of('number');
  return (
    <View style={f.stat} accessible accessibilityLabel={`${number(to)} ${unit}`}>
      <Txt role="number" color={color} style={{ fontSize: size, lineHeight: size * 1.1 }}>{number(to * share)}</Txt>
      <Txt role="label" color={g.ink}>{unit}</Txt>
    </View>
  );
}

type Star = { from: Point; to: Point; color: string; delay: number };
/** Stars spread over an arch above the person, each exercise its own little group, joined in the order you did them. */
function constellation(record: HistoryRecord, width: number, height: number, top: number, center: Point): { stars: Star[]; links: { d: string; length: number; color: string }[] } {
  const total = recordSets(record);
  const gaps = record.items.length - 1;
  const spread = Math.min(212, 60 + total * 14);
  const slot = spread / Math.max(1, total - 1 + gaps * ft.gap);
  const wave = [0.8, 1, 0.72, 0.94, 0.84];
  const wide = width / 2 - 24;
  const tall = center[1] - top - 16;
  let turn = 270 - spread / 2;
  let order = 0;
  const stars: Star[] = [];
  const links = record.items.map((item) => {
    const color = areaLight[EXERCISES[item.exerciseId].area];
    const points = item.sets.map((): Point => {
      const angle = (turn * Math.PI) / 180;
      const reach = wave[order % wave.length];
      const to: Point = [center[0] + Math.cos(angle) * wide * reach, center[1] + Math.sin(angle) * tall * reach];
      stars.push({ to, color, from: [(width * (order + 0.5)) / total, height * 1.12], delay: total > 1 ? (order / (total - 1)) * 0.1 : 0 });
      turn += slot;
      order += 1;
      return to;
    });
    turn += slot * ft.gap;
    const length = points.reduce((sum, [x, y], index) => (index ? sum + Math.hypot(x - points[index - 1][0], y - points[index - 1][1]) : 0), 0);
    return { d: points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' '), length, color };
  });
  return { stars, links };
}

function Sky({ record, height, top }: { record: HistoryRecord; height: number; top: number }) {
  const { width, reduce, compact } = useStage();
  const t = useSharedValue(reduce ? 1 : 0);
  const person = Math.round(height * ft.person);
  const center = useMemo((): Point => [width / 2, height - person * 0.62], [width, height, person]);
  const { stars, links } = useMemo(() => constellation(record, width, height, compact ? 6 : top - 14, center), [record, width, height, top, compact, center]);
  const play = (from: number) => {
    if (reduce) return;
    t.value = from;
    t.value = withTiming(1, { duration: beat.ms * (1 - from), easing: Easing.linear });
  };
  useEffect(() => { play(0); /* once, on arrival */ }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const flash = useAnimatedStyle(() => {
    const u = Math.min(1, Math.max(0, (t.value - beat.gather + 0.05) / 0.32));
    return { opacity: u > 0 && u < 1 ? Math.sin(Math.min(1, u * 1.25) * Math.PI) : 0, transform: [{ scale: 0.25 + u * 1.3 }] };
  });
  const big = width * 1.3;
  return (
    <Pressable onPress={() => play(0)} accessibilityRole="button" accessibilityLabel={`Your workout as ${plural(stars.length, 'star')}, one for every set`} accessibilityHint="Touch to watch it again" style={[f.stage, k.clip, { height }]} testID="t10-sky">
      {curtains.map((curtain, index) => <Curtain key={curtain.color} index={index} t={t} width={width} height={height} />)}
      <View pointerEvents="none" style={k.cover}>
        <Svg width={width} height={height}>
          {links.map((link, index) => <Link key={index} {...link} t={t} start={beat.links + (index / links.length) * 0.2} />)}
        </Svg>
      </View>
      <Reanimated.View pointerEvents="none" style={[k.absolute, { left: center[0] - big / 2, top: center[1] - big / 2 }, flash]}><Halo size={big} color={g.white} opacity={0.95} /></Reanimated.View>
      <View pointerEvents="none" style={[f.person, { left: width / 2 - person / 2, top: height - person }]}><Cheer size={person} t={t} /></View>
      {stars.map((star, index) => <StarLight key={index} star={star} index={index} center={center} width={width} t={t} />)}
    </Pressable>
  );
}

function StarLight({ star, index, center, width, t }: { star: Star; index: number; center: Point; width: number; t: SharedValue<number> }) {
  const { from, to, color, delay } = star;
  const reach = Math.hypot(from[0] - center[0], from[1] - center[1]);
  const start = Math.atan2(from[1] - center[1], from[0] - center[0]);
  const settled = 0.72 + (index % 3) * 0.2;
  const style = useAnimatedStyle(() => {
    let x = to[0];
    let y = to[1];
    let scale = settled;
    if (t.value < beat.burst) {
      // Up from below and round into the middle, faster as they close in.
      const raw = Math.min(1, Math.max(0, (t.value - delay) / (beat.gather - 0.1)));
      const u = raw * raw * (3 - 2 * raw);
      const far = reach * (1 - u) + 6 * u;
      const angle = start + u * ft.turns * 2 * Math.PI;
      x = center[0] + Math.cos(angle) * far * (1 - 0.2 * u);
      y = center[1] + Math.sin(angle) * far * (1 - 0.35 * Math.sin(u * Math.PI));
      scale = 0.7 + u * 0.4;
    } else if (t.value < beat.land + delay) {
      const u = Math.min(1, (t.value - beat.burst) / (beat.land + delay - beat.burst));
      const out = 1 - (1 - u) ** 3;
      x = center[0] + (to[0] - center[0]) * out;
      y = center[1] + (to[1] - center[1]) * out - Math.sin(out * Math.PI) * 26;
      scale = 1.1 + (settled - 1.1) * out;
    } else {
      // One soft glint on landing.
      const u = Math.min(1, (t.value - beat.land - delay) / 0.14);
      scale = settled + Math.sin(u * Math.PI) * 0.7;
    }
    return { transform: [{ translateX: Math.max(-20, Math.min(width + 20, x)) - ft.star / 2 }, { translateY: y - ft.star / 2 }, { scale }] };
  });
  return (
    <Reanimated.View pointerEvents="none" style={[f.star, { width: ft.star, height: ft.star }, style]}>
      <Svg width={ft.star} height={ft.star} viewBox="0 0 34 34">
        <Circle cx={17} cy={17} r={16} fill={color} fillOpacity={0.12} />
        <Circle cx={17} cy={17} r={10} fill={color} fillOpacity={0.28} />
        <Path d="M17 4 Q18 16 30 17 Q18 18 17 30 Q16 18 4 17 Q16 16 17 4 Z" fill={color} />
        <Circle cx={17} cy={17} r={3.6} fill={g.white} />
      </Svg>
    </Reanimated.View>
  );
}
function Link({ d, length, color, t, start }: { d: string; length: number; color: string; t: SharedValue<number>; start: number }) {
  const line = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - Math.min(1, Math.max(0, (t.value - start) / 0.2))) }));
  if (!length) return null;
  return (
    <>
      <APath d={d} stroke={color} strokeOpacity={0.18} strokeWidth={ft.link * 4} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${length} ${length + 20}`} animatedProps={line} />
      <APath d={d} stroke={color} strokeOpacity={0.8} strokeWidth={ft.link} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${length} ${length + 20}`} animatedProps={line} />
    </>
  );
}

/** One curtain of the aurora: it opens upward with the burst and then hangs still. */
function Curtain({ index, t, width, height }: { index: number; t: SharedValue<number>; width: number; height: number }) {
  const { color, left, width: wide, top, tilt, strength } = curtains[index];
  const id = useSvgId();
  const style = useAnimatedStyle(() => {
    const u = Math.min(1, Math.max(0, (t.value - beat.burst - index * 0.05) / 0.42));
    const open = 1 - (1 - u) ** 3;
    return { opacity: 0.2 + open * 0.8, transform: [{ translateX: (1 - open) * (index % 2 ? 60 : -60) }, { rotate: `${tilt}deg` }, { scaleY: 0.45 + open * 0.55 }] };
  });
  return (
    <Reanimated.View pointerEvents="none" style={[k.absolute, { left: left * width, top: top * height, width: wide * width, height: height * 0.92 }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs><LinearGradient id={id} x1="0" x2="0" y1="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity={0} /><Stop offset="0.62" stopColor={color} stopOpacity={strength} /><Stop offset="0.8" stopColor={color} stopOpacity={strength * 0.5} /><Stop offset="1" stopColor={color} stopOpacity={0} /></LinearGradient></Defs>
        <Path d="M0 30 C12 6 22 20 34 12 C48 2 60 26 74 14 C84 6 92 16 100 4 L100 74 C90 92 80 70 68 84 C56 98 44 74 32 88 C20 100 10 80 0 94 Z" fill={`url(#${id})`} />
        <Path d="M10 40 C22 22 30 34 44 24 C58 16 66 36 86 22 L84 66 C70 82 58 62 46 76 C34 88 22 66 12 80 Z" fill={`url(#${id})`} />
      </Svg>
    </Reanimated.View>
  );
}

/** You, facing us, arms going up as the lights burst. The same body of light as the exercise figure. */
function Cheer({ size, t }: { size: number; t: SharedValue<number> }) {
  const id = useSvgId();
  const limb = (side: 1 | -1) => () => {
    'worklet';
    const u = Math.min(1, Math.max(0, (t.value - beat.gather) / 0.2));
    const up = u * u * (3 - 2 * u);
    const sway = t.value > beat.land && t.value < 1 ? Math.sin((t.value - beat.land) * 32) * (1 - t.value) * 0.28 : 0;
    // From resting at the sides to wide open overhead.
    const upper = 1.28 - up * 2.25 + sway * side;
    const lower = 1.42 - up * 2.72 + sway * side * 1.6;
    const sx = 100 + side * 18;
    const ex = sx + side * Math.cos(upper) * 27;
    const ey = 78 + Math.sin(upper) * 27;
    return { d: `M${sx} 78 L${ex} ${ey} L${ex + side * Math.cos(lower) * 28} ${ey + Math.sin(lower) * 28}` };
  };
  const left = useAnimatedProps(limb(-1));
  const right = useAnimatedProps(limb(1));
  // A small lift on the light, held.
  const rise = useAnimatedProps(() => { const u = Math.min(1, Math.max(0, (t.value - beat.gather) / 0.3)); return { y: -8 * (1 - (1 - u) ** 3) }; });
  const ground = useAnimatedProps(() => { const u = Math.min(1, Math.max(0, (t.value - beat.gather) / 0.3)); return { r: 58 + u * 34, opacity: 0.4 + u * 0.6 }; });
  const line = { strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  const legs = 'M92 124 L87 154 L84 186 L76 190 M108 124 L113 154 L116 186 L124 190';
  const torso = 'M83 78 L117 78 L109 120 L91 120 Z';
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Defs><RadialGradient id={id} cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor={g.gold} stopOpacity={0.75} /><Stop offset="1" stopColor={g.gold} stopOpacity={0} /></RadialGradient></Defs>
      <G transform="translate(0 144) scale(1 0.24)"><ACircle cx={100} cy={192} fill={`url(#${id})`} animatedProps={ground} /></G>
      <Ellipse cx={100} cy={190} rx={62} ry={11} fill="none" stroke={g.gold} strokeOpacity={0.4} strokeWidth={1.4} />
      <AG animatedProps={rise}>
        {[46, 36, 27, 20].map((wide) => (
          <G key={wide} opacity={0.07}>
            <Path d={`${legs} ${torso}`} {...line} stroke={g.mint} strokeWidth={wide} />
            <APath animatedProps={left} {...line} stroke={g.mint} strokeWidth={wide * 0.9} />
            <APath animatedProps={right} {...line} stroke={g.mint} strokeWidth={wide * 0.9} />
          </G>
        ))}
        <Path d={legs} {...line} stroke={g.violet} strokeWidth={13.5} />
        <Path d={torso} fill={g.mint} stroke={g.mint} strokeWidth={13} strokeLinejoin="round" />
        <APath animatedProps={left} {...line} stroke={cheer.skin} strokeWidth={10} />
        <APath animatedProps={right} {...line} stroke={cheer.skin} strokeWidth={10} />
        <Circle cx={100} cy={52} r={13.5} fill={cheer.head} />
      </AG>
    </Svg>
  );
}
