// The celebration. Every set you did is a light: they rise one after another, a single thread joins them in the order you did
// them, and the sky opens slowly behind while your arms go up. It plays once and is then still; touch the sky to see it again.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop, Svg } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { number, picture } from '../t09t10core/charts';
import { smooth, type Curve, type Point } from '../t09t10core/curve';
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
  const warm = record.snack ? 'A few minutes well spent. It all counts.'
    : week >= goal ? `${week} of ${goal} this week. Your week is complete.` : `${week} of ${goal} this week. Good going.`;
  const reps = record.items.reduce((sum, item) => sum + item.sets.reduce((total, set) => total + set.reps, 0), 0);
  const body = (
    <>
      <View style={f.words}>
        <Txt role="strong" color={g.mint}>{record.title} complete</Txt>
        <Txt role={compact ? 'title' : 'hero'} heading live>Well done</Txt>
        <Txt>{warm}</Txt>
      </View>
      <View style={large ? f.statsLarge : f.stats}>
        <Stat to={record.minutes} unit={record.minutes === 1 ? 'minute' : 'minutes'} color={g.mint} />
        <Stat to={sets} unit={sets === 1 ? 'set' : 'sets'} color={g.violet} />
        {kg ? <Stat to={kg} unit="kg lifted" color={g.gold} /> : <Stat to={reps} unit="reps" color={g.gold} />}
      </View>
      {kg ? <Txt color={g.gold}>{picture(kg)}</Txt> : null}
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

type Light = { from: Point; to: Point; color: string; delay: number; wake: number };
/** The lights hang evenly in one clean arch above the person, left to right in the order the sets were done, all on one thread. */
function archOf(record: HistoryRecord, width: number, height: number, top: number, center: Point): { lights: Light[]; thread: Curve } {
  const colors = record.items.flatMap((item) => item.sets.map(() => areaLight[EXERCISES[item.exerciseId].area]));
  const total = colors.length;
  const spread = Math.min(196, 60 + total * 14);
  const wide = width / 2 - 28;
  const tall = center[1] - top - 16;
  const arch = smooth(Array.from({ length: 25 }, (_, step): Point => {
    const angle = ((270 + (step / 24 - 0.5) * spread) * Math.PI) / 180;
    return [center[0] + Math.cos(angle) * wide, center[1] + Math.sin(angle) * tall];
  }), 1);
  const places = colors.map((_, order): Point => arch.at(total > 1 ? order / (total - 1) : 0.5));
  const thread = smooth(places, 1);
  const lights = places.map((to, order): Light => {
    const share = total > 1 ? order / (total - 1) : 0;
    return { to, color: colors[order], from: [(width * (order + 0.5)) / total, height - 12], delay: share * beat.stagger, wake: beat.thread + share * beat.threadFor };
  });
  return { lights, thread };
}

function Sky({ record, height, top }: { record: HistoryRecord; height: number; top: number }) {
  const { width, reduce, compact } = useStage();
  const id = useSvgId();
  const t = useSharedValue(0);
  const person = Math.round(height * ft.person);
  const center = useMemo((): Point => [width / 2, height - person * 0.68], [width, height, person]);
  const { lights, thread } = useMemo(() => archOf(record, width, height, compact ? 6 : top - 14, center), [record, width, height, top, compact, center]);
  const again = () => {
    if (reduce) return;
    t.value = 0;
    t.value = withTiming(1, { duration: beat.ms, easing: Easing.linear });
  };
  useEffect(() => {
    t.value = 0;
    t.value = reduce ? 1 : withTiming(1, { duration: beat.ms, easing: Easing.linear });
  }, [reduce, t]);
  const warmth = useAnimatedStyle(() => {
    const u = Math.min(1, Math.max(0, (t.value - beat.arms) / 0.5));
    return { opacity: u, transform: [{ scale: 0.7 + 0.3 * u * (2 - u) }] };
  });
  const run = useAnimatedProps(() => ({ strokeDashoffset: thread.length * (1 - Math.min(1, Math.max(0, (t.value - beat.thread) / beat.threadFor))) }));
  const glow = width * 0.9;
  return (
    <Pressable onPress={again} accessibilityRole="button" accessibilityLabel={`Your workout as ${plural(lights.length, 'light')} on one thread, one for every set`} accessibilityHint="Touch to watch it again" style={[f.stage, { height }]} testID="t10-sky">
      {curtains.map((curtain, index) => <Curtain key={curtain.color} index={index} t={t} width={width} height={height} />)}
      <Reanimated.View pointerEvents="none" style={[k.absolute, { left: center[0] - glow / 2, top: center[1] - glow / 2 }, warmth]}><Halo size={glow} color={g.mint} opacity={0.26} /></Reanimated.View>
      {thread.length ? (
        <View pointerEvents="none" style={k.cover}>
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id={id} x1={0} x2={width} y1={0} y2={0} gradientUnits="userSpaceOnUse">
                {[...lights].sort((a, b) => a.to[0] - b.to[0]).map((light, index) => <Stop key={index} offset={light.to[0] / width} stopColor={light.color} />)}
              </LinearGradient>
            </Defs>
            {[ft.threadGlow, ft.thread].map((thick) => (
              <APath key={thick} d={thread.d} fill="none" stroke={`url(#${id})`} strokeOpacity={thick === ft.thread ? 0.9 : 0.2} strokeWidth={thick} strokeLinecap="round" strokeDasharray={`${thread.length} ${thread.length + 20}`} animatedProps={run} />
            ))}
          </Svg>
        </View>
      ) : null}
      <View pointerEvents="none" style={[f.person, { left: width / 2 - person / 2, top: height - person * ft.tall }]}><Cheer size={person} t={t} /></View>
      {lights.map((light, index) => <SetLight key={index} light={light} width={width} t={t} />)}
    </Pressable>
  );
}

/** One set's light. It rises in a slow bow to its place, and swells once as the thread reaches it. */
function SetLight({ light, width, t }: { light: Light; width: number; t: SharedValue<number> }) {
  const { from, to, color, delay, wake } = light;
  // Each one bows outward on its own side, clear of the person in the middle.
  const bow = (from[0] + to[0]) / 2 + (from[0] < width / 2 ? -1 : 1) * width * ft.bow;
  const middle = (from[1] + to[1]) / 2;
  const style = useAnimatedStyle(() => {
    const raw = Math.min(1, Math.max(0, (t.value - delay) / beat.rise));
    const u = raw * raw * (3 - 2 * raw);
    const v = 1 - u;
    const x = v * v * from[0] + 2 * v * u * bow + u * u * to[0];
    const y = v * v * from[1] + 2 * v * u * middle + u * u * to[1];
    const awake = Math.min(1, Math.max(0, (t.value - wake) / beat.wake));
    return { transform: [{ translateX: Math.max(4, Math.min(width - 4, x)) - ft.light / 2 }, { translateY: y - ft.light / 2 }, { scale: 0.62 + u * 0.12 + awake * 0.2 + Math.sin(awake * Math.PI) * 0.32 }] };
  });
  return (
    <Reanimated.View pointerEvents="none" style={[f.light, { width: ft.light, height: ft.light }, style]}>
      <Svg width={ft.light} height={ft.light} viewBox="0 0 34 34">
        <Circle cx={17} cy={17} r={16} fill={color} fillOpacity={0.12} />
        <Circle cx={17} cy={17} r={11.5} fill={color} fillOpacity={0.24} />
        <Circle cx={17} cy={17} r={7.4} fill={color} />
        <Circle cx={17} cy={17} r={3.6} fill={g.white} />
      </Svg>
    </Reanimated.View>
  );
}

/** One curtain of the aurora. A thread of light runs along its hem and the curtain opens slowly above it, then hangs still. */
function Curtain({ index, t, width, height }: { index: number; t: SharedValue<number>; width: number; height: number }) {
  const { color, left, width: share, top, tall, sway, phase, folds, strength } = curtains[index];
  const id = useSvgId();
  const wide = share * width;
  const high = tall * height;
  const hem = (u: number) => height * (top + Math.sin(u * Math.PI * 2 * folds + phase) * sway);
  const thread = useMemo(() => smooth(Array.from({ length: silk.points }, (_, point): Point => { const u = point / (silk.points - 1); return [u * wide, hem(u)]; }), 1), [wide, hem]);
  const start = beat.aurora + index * beat.auroraNext;
  const rise = useAnimatedStyle(() => {
    const u = Math.min(1, Math.max(0, (t.value - start) / beat.auroraFor));
    const open = u * u * (3 - 2 * u);
    return { opacity: open, transform: [{ translateY: (1 - open) * high * 0.3 }] };
  });
  const run = useAnimatedProps(() => { const u = Math.min(1, Math.max(0, (t.value - start) / beat.auroraFor)); return { strokeDashoffset: thread.length * (1 - u * u * (3 - 2 * u)), opacity: u > 0 ? 1 : 0 }; });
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

/** You, facing us, arms going up as the lights take their places. The same body of light as the exercise figure. */
function Cheer({ size, t }: { size: number; t: SharedValue<number> }) {
  const id = useSvgId();
  const limb = (side: 1 | -1) => () => {
    'worklet';
    const u = Math.min(1, Math.max(0, (t.value - beat.arms) / beat.armsFor));
    const up = u * u * (3 - 2 * u);
    // From resting at the sides to wide open overhead, once, and held there.
    const upper = 1.28 - up * 2.1;
    const lower = 1.42 - up * 2.5;
    const sx = 100 + side * 18;
    const ex = sx + side * Math.cos(upper) * 27;
    const ey = 78 + Math.sin(upper) * 27;
    return { d: `M${sx} 78 L${ex} ${ey} L${ex + side * Math.cos(lower) * 28} ${ey + Math.sin(lower) * 28}` };
  };
  const left = useAnimatedProps(limb(-1));
  const right = useAnimatedProps(limb(1));
  // A small lift on the light, held.
  const rise = useAnimatedProps(() => { const u = Math.min(1, Math.max(0, (t.value - beat.arms) / beat.armsFor)); return { y: -5 * u * u * (3 - 2 * u) }; });
  const ground = useAnimatedProps(() => { const u = Math.min(1, Math.max(0, (t.value - beat.arms) / 0.5)); return { r: 58 + u * 34, opacity: 0.4 + u * 0.6 }; });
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
