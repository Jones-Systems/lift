// The finish: the sun rises behind you, its light opens across the sky, and today's totals arrive. It plays once and then
// everything rests. Reduce Motion starts from that last, settled picture.
import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { celebrateTargetFor, standingClip } from '../../features/shared/figure/exercises';
import { RIG_PAINT_ORDER, RIG_PARTS, solveRig } from '../../features/shared/figure/rig';
import { number, sinceLast } from '../t09t10core/charts';
import { recordKg, recordSets, type HistoryRecord } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { useDemo } from '../t09t10core/store';
import { Btn, Closer, Txt, useCloser, useScale09 } from './kit';
import { c, k, sp, type09, type Role09 } from './kit.tokens';
import { figureTone, HAIR } from './Swap.tokens';
import { MainBtn } from './WorkoutParts';
import { Beams, SkyWash } from './WorkoutSky';
import { lipTone, restSky, w, ws } from './Workout.tokens';

export function FinishScreen({ record }: { record: HistoryRecord }) {
  const { state, act } = useDemo();
  const since = sinceLast(record, state.history);
  const { width, height, top, bottom, compact } = useStage();
  const { scale, large } = useScale09();
  const sets = recordSets(record);
  const kg = Math.round(recordKg(record));
  const reps = record.items.reduce((sum, item) => sum + item.sets.reduce((all, set) => all + set.reps, 0), 0);
  const sky = large ? height * (compact ? 0.25 : 0.33) : top + (compact ? 160 : 330) - (scale - 1) * 160;
  const big = kg > 0 ? { value: number(kg), unit: 'kg lifted' } : { value: number(reps), unit: 'reps' };
  const saved = <Txt role="strong" align="center">{`${record.title} is saved.`}</Txt>;
  return (
    <View style={[ws.screen, ws.finish]} testID="t09-finish-screen">
      <ScrollView style={k.fill} showsVerticalScrollIndicator={false} contentContainerStyle={ws.finishScroll}>
        <Sunrise width={width} height={sky} />
        <View style={[k.gutter, ws.finishWords]}>
          <Closer from={0.9} lift={0}><Txt role="hero" heading align="center" live>Well done</Txt></Closer>
          {large ? null : saved}
          <View style={[ws.statRow, large && ws.statWrap]}>
            <Stat value={String(record.minutes)} unit={record.minutes === 1 ? 'minute' : 'minutes'} order={1} size={compact ? 82 : 86} tone={lipTone.cream.face} role="title" />
            <Stat value={big.value} unit={big.unit} order={3} size={compact ? 116 : 164} tone={c.sun} role={compact || kg > 9999 ? 'hero' : 'number'} />
            <Stat value={String(sets)} unit={sets === 1 ? 'set' : 'sets'} order={2} size={compact ? 82 : 86} tone={lipTone.cream.face} role="title" />
          </View>
          {large ? saved : null}
          <Txt align="center">{record.snack ? 'Short sessions count too.' : `${since ?? 'Your first one of these'}.`}</Txt>
        </View>
      </ScrollView>
      <View style={[ws.finishFoot, { paddingBottom: bottom + (compact ? sp.s4 : sp.s8) }]}>
        <View style={ws.row}><MainBtn label="See it in your history" icon="calendar-check" onPress={() => act({ type: 'leave-finish', to: 'record' })} testID="t09-to-history" /></View>
        <Btn small tone="white" label="Back to today" onPress={() => act({ type: 'leave-finish', to: 'today' })} testID="t09-to-today" />
      </View>
    </View>
  );
}

/* ---------------- numbers ---------------- */

function Stat({ value, unit, order, size, tone, role }: { value: string; unit: string; order: number; size: number; tone: string; role: Role09 }) {
  const { narrow } = useStage();
  const { of, large } = useScale09();
  const near = useCloser(true, order * 110);
  const move = useAnimatedStyle(() => ({ transform: [{ scale: near.value }] }));
  const box = size * Math.max(1, of(role));
  const start = order * 60;
  if (large) {
    return (
      <View accessible accessibilityLabel={`${value} ${unit}`} style={[ws.stat, ws.statPill]}>
        <Reanimated.View style={[ws.cover, ws.statPillBack, { backgroundColor: tone }, move]} />
        <Rolling value={value} role={narrow ? 'title' : 'hero'} delay={start} /><Txt role="strong" style={ws.shrink}>{unit}</Txt>
      </View>
    );
  }
  return (
    <View accessible accessibilityLabel={`${value} ${unit}`} style={[ws.stat, { width: box, height: box }]}>
      <Reanimated.View style={[ws.cover, { borderRadius: box / 2, backgroundColor: tone }, move]} />
      <Rolling value={value} role={role} delay={start} />
      <Txt role="label" align="center">{unit}</Txt>
    </View>
  );
}
/** A number that rolls up like a counter, digit by digit. The real value is spoken at once. */
function Rolling({ value, role, delay }: { value: string; role: Role09; delay: number }) {
  const { of } = useScale09();
  const line = type09[role].lineHeight * of(role);
  return (
    <View style={[ws.rolling, { height: line }]} aria-hidden>
      {[...value].map((sign, index) => (/\d/.test(sign)
        ? <Digit key={index} to={Number(sign)} line={line} role={role} delay={delay + (value.length - index) * 24} turns={index === 0 ? 0 : 1} />
        : <Txt key={index} role={role}>{sign}</Txt>))}
    </View>
  );
}
const REEL = Array.from({ length: 20 }, (_, index) => index % 10);
function Digit({ to, line, role, delay, turns }: { to: number; line: number; role: Role09; delay: number; turns: number }) {
  const { reduce } = useStage();
  const stop = to + turns * 10;
  const at = useSharedValue(reduce ? stop : 0);
  useEffect(() => { at.value = reduce ? stop : withDelay(delay, withTiming(stop, { duration: 520, easing: Easing.out(Easing.cubic) })); }, [stop, delay, reduce, at]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: -at.value * line }] }));
  return <Reanimated.View style={move}>{REEL.map((digit, index) => <Txt key={index} role={role} style={ws.tabular}>{digit}</Txt>)}</Reanimated.View>;
}

/* ---------------- the sunrise ---------------- */

const RISE_MS = 1300;
const WAVES = [700, 1200, 1700] as const;
/** The sun comes up behind you, its light opens like a fan, and three rings of light widen toward you once. */
function Sunrise({ width, height }: { width: number; height: number }) {
  const { reduce, compact, top } = useStage();
  const rise = useSharedValue(reduce ? 1 : 0);
  const open = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    rise.value = withTiming(1, { duration: RISE_MS, easing: Easing.out(Easing.cubic) });
    open.value = withDelay(RISE_MS * 0.35, withTiming(1, { duration: 2200, easing: Easing.out(Easing.cubic) }));
  }, [reduce, rise, open]);
  const body = (height - (compact ? 6 : top)) * (compact ? 0.88 : 0.84);
  const sun = body * 0.8;
  const middle = { x: width / 2, y: height - body * 0.55 };
  const reach = sun * w.beamReach;
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - rise.value) * sun * 0.75 }] }));
  const near = useAnimatedStyle(() => ({ transform: [{ scale: 1 + open.value * (w.ringNear - 1) }] }));
  const far = useAnimatedStyle(() => ({ transform: [{ scale: 1 + open.value * (w.ringFar - 1) }] }));
  const round = { width: sun, height: sun, borderRadius: sun / 2 };
  return (
    <View pointerEvents="none" style={[ws.party, { width, height }]}>
      <View style={ws.cover}><SkyWash {...restSky.sunrise} /></View>
      <Reanimated.View style={[k.absolute, { left: middle.x - sun / 2, top: middle.y - sun / 2 }, round, lift]}>
        <View style={[k.absolute, { left: (sun - reach) / 2, top: (sun - reach) / 2, width: reach, height: reach }]}><Beams open={open} /></View>
        <Reanimated.View style={[ws.cover, ws.sunLight, round, far]} /><Reanimated.View style={[ws.cover, ws.sunLight, round, near]} />
        {reduce ? null : WAVES.map((delay) => <Wave key={delay} size={sun} delay={delay} />)}
        <View style={[ws.cover, ws.sunPlain, round]} />
      </Reanimated.View>
      <Svg width={width} height={height + w.hill} viewBox={`0 0 ${width} ${height + w.hill}`} style={k.absolute}>
        <Ellipse cx={width / 2} cy={height - sp.s20 + w.hill} rx={width * 0.92} ry={w.hill} fill={c.white} />
      </Svg>
      <View style={[k.absolute, { left: middle.x - body / 2, top: height - body - sp.s4 }]}><Champion size={body} /></View>
    </View>
  );
}

/** One ring of light that leaves the sun and widens past the edges of the sky. */
function Wave({ size, delay }: { size: number; delay: number }) {
  const out = useSharedValue(0);
  useEffect(() => { out.value = withDelay(delay, withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) })); }, [out, delay]);
  const move = useAnimatedStyle(() => ({ opacity: out.value > 0 ? 1 - out.value : 0, transform: [{ scale: 1 + out.value * 2.4 }] }));
  return <Reanimated.View style={[ws.cover, ws.wave, { borderRadius: size / 2 }, move]} />;
}

/* ---------------- the figure ---------------- */

const JOY = solveRig(celebrateTargetFor(standingClip.keys[0]), standingClip.anchor, standingClip.at);
const ARMS = [[3, 4, 5], [6, 7, 8]] as const;
const REST = RIG_PAINT_ORDER.filter((index) => index < 3 || index > 8);
const JOY_BOX = { x: -8, y: -22, size: 256 } as const;
function JoyPart({ index }: { index: number }) {
  const part = RIG_PARTS[index];
  const [px, py] = part.pivot;
  return (
    <>
      <Path d={part.path} fill={figureTone[part.tone]} stroke={figureTone.edge} strokeWidth={1.8} strokeLinejoin="round" transform={`translate(${JOY[index * 3] - px}, ${JOY[index * 3 + 1] - py}) rotate(${JOY[index * 3 + 2]}, ${px}, ${py})`} />
      {part.id === 'head' ? <Path d={HAIR} fill={figureTone.hair} transform={`translate(${JOY[index * 3] - px}, ${JOY[index * 3 + 1] - py}) rotate(${JOY[index * 3 + 2]}, ${px}, ${py})`} /> : null}
    </>
  );
}
const viewBox = `${JOY_BOX.x} ${JOY_BOX.y} ${JOY_BOX.size} ${JOY_BOX.size}`;
/** Stands on the hill and raises both arms once as the sun comes up. */
function Champion({ size }: { size: number }) {
  const { reduce } = useStage();
  const arms = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (!reduce) arms.value = withDelay(RISE_MS * 0.4, withSpring(1, { damping: 15, stiffness: 60, mass: 1 })); }, [reduce, arms]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="A person raising both arms as the sun comes up" style={{ width: size, height: size }}>
      <Arm parts={ARMS[1]} size={size} arms={arms} open={-50} />
      <Svg width={size} height={size} viewBox={viewBox} style={k.absolute}>{REST.map((index) => <JoyPart key={index} index={index} />)}</Svg>
      <Arm parts={ARMS[0]} size={size} arms={arms} open={6} />
    </View>
  );
}
function Arm({ parts, size, arms, open }: { parts: readonly [number, number, number]; size: number; arms: SharedValue<number>; open: number }) {
  const unit = size / JOY_BOX.size;
  // The arm turns about its shoulder, so the picture is moved to put the shoulder in its middle first.
  const x = (JOY[parts[0] * 3] - JOY_BOX.x) * unit - size / 2;
  const y = (JOY[parts[0] * 3 + 1] - JOY_BOX.y) * unit - size / 2;
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x }, { translateY: y }, { rotate: `${(1 - arms.value) * 135 + arms.value * open}deg` }, { translateX: -x }, { translateY: -y }] }));
  return <Reanimated.View style={[ws.cover, move]}><Svg width={size} height={size} viewBox={viewBox}>{parts.map((index) => <JoyPart key={index} index={index} />)}</Svg></Reanimated.View>;
}
