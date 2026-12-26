// The celebration. Every set you did is a light: they rise, spiral together, burst, and settle as a constellation around you
// while your arms go up and an aurora opens behind. It plays once and is then still; touch the sky to see it again.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop, Svg } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { number, picture } from '../t09t10core/charts';
import { smooth, type Point } from '../t09t10core/curve';
import { EXERCISES, GROUP, recordKg, recordSets, WEEK, type HistoryRecord } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { plural, useDemo } from '../t09t10core/store';
import { Btn, Halo, Txt, useScale10, useSvgId } from './kit';
import { areaLight, dissolve, g, k } from './kit.tokens';
import { live } from './Workout.tokens';
import { beat, cheer, curtains, f, ft, night, silk } from './WorkoutFinish.tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const ACircle = Reanimated.createAnimatedComponent(Circle);
const AG = Reanimated.createAnimatedComponent(G);

export function FinishBody({ record }: { record: HistoryRecord }) {
  const { state, act } = useDemo();
  const { height, top, bottom, compact } = useStage();
  const { large } = useScale10();
  const stage = Math.round(height * (large ? ft.stageLarge : compact ? ft.stageCompact : ft.stage));
  const sets = recordSets(record);
  const kg = recordKg(record);
  const week = state.history.filter((item) => item.date >= WEEK[0].id).length;
  const goal = GROUP.people[0].goal;
  const warm = record.snack ? 'Small and mighty. It all counts.'
    : week >= goal ? `${week} of ${goal} this week. Your week is complete.` : `${week} of ${goal} this week. Lovely going.`;
  const reps = record.items.reduce((sum, item) => sum + item.sets.reduce((total, set) => total + set.reps, 0), 0);
  const body = (
    <>
      <View style={f.words}>
        <Txt role="strong" color={g.mint}>{record.title}, done</Txt>
        <Txt role={compact ? 'title' : 'hero'} heading live>You lit up the sky</Txt>
        <Txt>{warm}</Txt>
      </View>
      <View style={large ? f.statsLarge : f.stats}>
        <Stat to={record.minutes} unit={record.minutes === 1 ? 'minute' : 'minutes'} color={g.mint} />
        <Stat to={sets} unit={sets === 1 ? 'set' : 'sets'} color={g.violet} />
        {kg ? <Stat to={kg} unit="kg lifted" color={g.gold} /> : <Stat to={reps} unit="reps" color={g.gold} />}
      </View>
      {kg ? <Txt color={g.gold}>{picture(kg)}!</Txt> : null}
    </>
  );
  const home = <Btn small tone="clear" label="Back to today" onPress={() => act({ type: 'leave-finish', to: 'today' })} testID="t10-back-today" />;
  const foot = (
    <View style={[k.gutter, f.foot, { paddingBottom: bottom + (compact ? 2 : 6) }]}>
      <Btn label="See it in your history" iconEnd="arrow-right" onPress={() => act({ type: 'leave-finish', to: 'record' })} testID="t10-see-history" style={{ minHeight: compact ? live.logCompact : live.log }} />
      {large ? null : home}
    </View>
  );
  if (large) return <View style={k.fill}><Night /><ScrollView style={[k.fill, dissolve(0, 0)]} showsVerticalScrollIndicator={false}><Sky record={record} height={stage} top={top} /><View style={[k.gutter, f.bodyLarge]}>{body}{home}</View></ScrollView>{foot}</View>;
  return <View style={k.fill}><Night /><Sky record={record} height={stage} top={top} /><View style={[k.fill, k.gutter, f.body]}>{body}</View>{foot}</View>;
}

/** Counts up in a few calm steps. The full number is what assistive tech hears. */
function Stat({ to, unit, color }: { to: number; unit: string; color: string }) {
  const { reduce, compact } = useStage();
  const { of } = useScale10();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (reduce) return undefined;
    let at = 0;
    const timer = setInterval(() => { at += 1; setStep(at); if (at >= ft.count) clearInterval(timer); }, ft.countEvery);
    return () => clearInterval(timer);
  }, [reduce]);
  const share = reduce ? 1 : 1 - (1 - step / ft.count) ** 3;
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
      stars.push({ to, color, from: [(width * (order + 0.5)) / total, height - 12], delay: total > 1 ? (order / (total - 1)) * 0.1 : 0 });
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
  const t = useSharedValue(0);
  const person = Math.round(height * ft.person);
  const center = useMemo((): Point => [width / 2, height - person * 0.68], [width, height, person]);
  const { stars, links } = useMemo(() => constellation(record, width, height, compact ? 6 : top - 14, center), [record, width, height, top, compact, center]);
  const again = () => {
    if (reduce) return;
    t.value = 0;
    t.value = withTiming(1, { duration: beat.ms, easing: Easing.linear });
  };
  useEffect(() => {
    t.value = 0;
    t.value = reduce ? 1 : withTiming(1, { duration: beat.ms, easing: Easing.linear });
  }, [reduce, t]);
  const flash = useAnimatedStyle(() => {
    const u = Math.min(1, Math.max(0, (t.value - beat.gather + 0.05) / 0.32));
    return { opacity: u > 0 && u < 1 ? Math.sin(Math.min(1, u * 1.25) * Math.PI) : 0, transform: [{ scale: 0.25 + u * 1.3 }] };
  });
  const big = width * 1.3;
  return (
    <Pressable onPress={again} accessibilityRole="button" accessibilityLabel={`Your workout as ${plural(stars.length, 'star')}, one for every set`} accessibilityHint="Touch to watch it again" style={[f.stage, { height }]} testID="t10-sky">
      {curtains.map((curtain, index) => <Curtain key={curtain.color} index={index} t={t} width={width} height={height} />)}
      <View pointerEvents="none" style={k.cover}>
        <Svg width={width} height={height}>
          {links.map((link, index) => <Link key={index} {...link} t={t} start={beat.links + (index / links.length) * 0.2} />)}
        </Svg>
      </View>
      <Reanimated.View pointerEvents="none" style={[k.absolute, { left: center[0] - big / 2, top: center[1] - big / 2 }, flash]}><Halo size={big} color={g.white} opacity={0.95} /></Reanimated.View>
      <View pointerEvents="none" style={[f.person, { left: width / 2 - person / 2, top: height - person * ft.tall }]}><Cheer size={person} t={t} /></View>
      {stars.map((star, index) => <StarLight key={index} star={star} index={index} center={center} width={width} floor={height - 10} t={t} />)}
    </Pressable>
  );
}

type Route = { to: Point; center: Point; reach: number; start: number; delay: number; settled: number };
/** Where a light is at time `t`, and how big: up and round into the middle, out with the burst, then one glint on landing. */
function lightAt(t: number, path: Route): [x: number, y: number, scale: number] {
  'worklet';
  const { to, center, reach, start, delay, settled } = path;
  if (t < beat.burst) {
    const raw = Math.min(1, Math.max(0, (t - delay) / (beat.gather - 0.09)));
    const u = raw * raw * (3 - 2 * raw);
    const far = reach * (1 - u) + 6 * u;
    const angle = start + u * ft.turns * 2 * Math.PI;
    return [center[0] + Math.cos(angle) * far * (1 - 0.2 * u), center[1] + Math.sin(angle) * far * (1 - 0.35 * Math.sin(u * Math.PI)), 0.7 + u * 0.4];
  }
  const land = beat.land + delay;
  if (t < land) {
    const out = 1 - (1 - Math.min(1, (t - beat.burst) / (land - beat.burst))) ** 3;
    return [center[0] + (to[0] - center[0]) * out, center[1] + (to[1] - center[1]) * out - Math.sin(out * Math.PI) * 26, 1.1 + (settled - 1.1) * out];
  }
  return [to[0], to[1], settled + Math.sin(Math.min(1, (t - land) / 0.14) * Math.PI) * 0.7];
}

function StarLight({ star, index, center, width, floor, t }: { star: Star; index: number; center: Point; width: number; floor: number; t: SharedValue<number> }) {
  const { from, to, color, delay } = star;
  const path = useMemo((): Route => ({
    to, center, delay, settled: 0.72 + (index % 3) * 0.2,
    reach: Math.hypot(from[0] - center[0], from[1] - center[1]), start: Math.atan2(from[1] - center[1], from[0] - center[0]),
  }), [from, to, center, delay, index]);
  const edge = width + 20;
  const style = useAnimatedStyle(() => {
    const [x, y, scale] = lightAt(t.value, path);
    return { transform: [{ translateX: Math.max(-20, Math.min(edge, x)) - ft.star / 2 }, { translateY: Math.min(floor, y) - ft.star / 2 }, { scale }] };
  });
  return (
    <>
      <Spark path={path} color={color} lag={0.012} edge={edge} floor={floor} t={t} />
      <Spark path={path} color={color} lag={0.024} edge={edge} floor={floor} t={t} />
      <Reanimated.View pointerEvents="none" style={[f.star, { width: ft.star, height: ft.star }, style]}>
        <Svg width={ft.star} height={ft.star} viewBox="0 0 34 34">
          <Circle cx={17} cy={17} r={16} fill={color} fillOpacity={0.12} />
          <Circle cx={17} cy={17} r={10} fill={color} fillOpacity={0.28} />
          <Path d="M17 4 Q18 16 30 17 Q18 18 17 30 Q16 18 4 17 Q16 16 17 4 Z" fill={color} />
          <Circle cx={17} cy={17} r={3.6} fill={g.white} />
        </Svg>
      </Reanimated.View>
    </>
  );
}
/** A bead of light left behind a moving star, gone once it lands. */
function Spark({ path, color, lag, edge, floor, t }: { path: Route; color: string; lag: number; edge: number; floor: number; t: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const [x, y] = lightAt(Math.max(0, t.value - lag), path);
    const moving = t.value > 0.02 && t.value < beat.land + path.delay ? 1 : 0;
    return { opacity: moving * (0.75 - lag * 18), transform: [{ translateX: Math.max(-20, Math.min(edge, x)) - ft.spark / 2 }, { translateY: Math.min(floor, y) - ft.spark / 2 }, { scale: 1.1 - lag * 22 }] };
  });
  return <Reanimated.View pointerEvents="none" style={[f.spark, { backgroundColor: color }, style]} />;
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

/** One curtain of the aurora. With the burst a thread of light runs along its hem and the curtain rises from it, then hangs still. */
function Curtain({ index, t, width, height }: { index: number; t: SharedValue<number>; width: number; height: number }) {
  const { color, left, width: share, top, tall, sway, phase, folds, strength } = curtains[index];
  const id = useSvgId();
  const wide = share * width;
  const high = tall * height;
  const hem = useMemo(() => (u: number) => height * (top + Math.sin(u * Math.PI * 2 * folds + phase) * sway + Math.sin(u * 13 + phase * 3) * sway * 0.14), [height, top, sway, folds, phase]);
  const thread = useMemo(() => smooth(Array.from({ length: silk.points }, (_, point): Point => { const u = point / (silk.points - 1); return [u * wide, hem(u)]; }), 1), [wide, hem]);
  const start = beat.burst + index * 0.05;
  const rise = useAnimatedStyle(() => {
    const u = Math.min(1, Math.max(0, (t.value - start) / 0.45));
    const open = 1 - (1 - u) ** 3;
    return { opacity: open, transform: [{ translateY: (1 - open) * high * 0.4 }] };
  });
  const run = useAnimatedProps(() => { const u = Math.min(1, Math.max(0, (t.value - start) / 0.36)); return { strokeDashoffset: thread.length * (1 - u * (2 - u)), opacity: u > 0 ? 1 : 0 }; });
  const box = [k.absolute, { left: left * width, top: 0, width: wide, height }];
  return (
    <>
      <Reanimated.View pointerEvents="none" style={[box, rise]}>
        <Svg width={wide} height={height}>
          <Defs><RadialGradient id={id} cx="0.5" cy="0.5" r="0.5" fx="0.5" fy="0.8"><Stop offset="0" stopColor={color} stopOpacity={1} /><Stop offset="0.35" stopColor={color} stopOpacity={0.5} /><Stop offset="0.7" stopColor={color} stopOpacity={0.14} /><Stop offset="1" stopColor={color} stopOpacity={0} /></RadialGradient></Defs>
          {Array.from({ length: silk.lights }, (_, light) => {
            const u = silk.wide + ((1 - silk.wide * 2) * light) / (silk.lights - 1);
            // Folds nearer to you are taller and brighter.
            const near = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * folds * 1.7 + phase * 2) ** 2;
            const ry = (high * (0.7 + near * 0.3)) / 2;
            return <Ellipse key={light} cx={u * wide} cy={hem(u) - ry * 0.62} rx={wide * silk.wide} ry={ry} fill={`url(#${id})`} opacity={strength * near} />;
          })}
        </Svg>
      </Reanimated.View>
      <View pointerEvents="none" style={box}>
        <Svg width={wide} height={height}>
          <Defs><LinearGradient id={`${id}h`} x1={0} x2={wide} y1={0} y2={0} gradientUnits="userSpaceOnUse">{[0, 0.2, 0.38, 0.55, 0.75, 1].map((offset, stop) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={stop === 0 || offset === 1 ? 0 : 0.35 + 0.65 * Math.sin(stop * 2 + phase) ** 2} />)}</LinearGradient></Defs>
          {[silk.hemGlow, silk.hem].map((thick) => <APath key={thick} d={thread.d} fill="none" stroke={`url(#${id}h)`} strokeOpacity={thick === silk.hem ? 0.7 : 0.12} strokeWidth={thick} strokeLinecap="round" strokeDasharray={`${thread.length} ${thread.length + 20}`} animatedProps={run} />)}
        </Svg>
      </View>
    </>
  );
}

/** The night the celebration is drawn on. */
function Night() {
  const id = useSvgId();
  return (
    <View pointerEvents="none" style={k.cover}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 10 10">
        <Defs><LinearGradient id={id} x1="0" x2="0" y1="0" y2="1"><Stop offset="0" stopColor={night.top} /><Stop offset="0.5" stopColor={night.middle} /><Stop offset="1" stopColor={night.low} /></LinearGradient></Defs>
        <Rect width={10} height={10} fill={`url(#${id})`} />
      </Svg>
    </View>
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
    <Svg width={size} height={size * ft.tall} viewBox={`0 0 200 ${200 * ft.tall}`}>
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
