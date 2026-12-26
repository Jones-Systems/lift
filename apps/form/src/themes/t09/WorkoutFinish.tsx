// The finish: the sun bursts open, cut paper flies, a friend jumps for you, and today's numbers roll up. It plays once,
// then the paper lies on the hill and everything rests. Reduce Motion starts from that last, settled picture.
import { useEffect, useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { celebrateTargetFor, standingClip } from '../../features/shared/figure/exercises';
import { RIG_PAINT_ORDER, RIG_PARTS, solveRig } from '../../features/shared/figure/rig';
import { number, picture } from '../t09t10core/charts';
import { recordKg, recordSets, type HistoryRecord } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { useDemo } from '../t09t10core/store';
import { Btn, Closer, Txt, useCloser, useScale09 } from './kit';
import { c, k, sp, spring09, type09, type Role09 } from './kit.tokens';
import { figureTone, HAIR } from './Swap.tokens';
import { MainBtn } from './WorkoutParts';
import { Rays } from './WorkoutSky';
import { confettiInk, w, ws } from './Workout.tokens';

export function FinishScreen({ record }: { record: HistoryRecord }) {
  const { act } = useDemo();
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
        <Party width={width} height={sky} />
        <View style={[k.gutter, ws.finishWords]}>
          <Closer from={0.7} lift={0}><Txt role="hero" heading align="center" live>You did it!</Txt></Closer>
          {large ? null : saved}
          <View style={[ws.statRow, large && ws.statWrap]}>
            <Stat value={String(record.minutes)} unit={record.minutes === 1 ? 'minute' : 'minutes'} order={1} size={compact ? 84 : 92} tone={c.blueWash} role="title" />
            <Stat value={big.value} unit={big.unit} order={3} size={compact ? 112 : 156} tone={c.sun} role={compact || kg > 9999 ? 'hero' : 'number'} />
            <Stat value={String(sets)} unit={sets === 1 ? 'set' : 'sets'} order={2} size={compact ? 84 : 92} tone={c.leafWash} role="title" />
          </View>
          {large ? saved : null}
          <Txt align="center">{kg > 0 ? `${picture(kg)}!` : 'Little boosts add up. Nicely done.'}</Txt>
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

/* ---------------- the party ---------------- */

type Scrap = { shape: number; ink: string; size: number; x: number; y: number; up: number; turn: number; delay: number };
/** Where each scrap of paper ends up: some hang around the sun, the rest settle along the hill. Fixed, so it always looks composed. */
function scrapsFor(width: number, height: number): Scrap[] {
  return Array.from({ length: 26 }, (_, index) => {
    const spread = ((index * 0.618) % 1);
    const landed = index % 5 < 3;
    const x = width * (0.04 + spread * 0.92);
    const away = Math.abs(x - width / 2) / (width / 2);
    return {
      shape: index % 5, ink: confettiInk[index % confettiInk.length], size: 13 + ((index * 7) % 11), x,
      y: landed ? height - 26 + away * away * 34 + ((index * 13) % 9) : height * (0.2 + ((index * 0.37) % 1) * 0.42) * (away < 0.5 ? 0.5 : 1),
      up: height * (0.5 + ((index * 0.29) % 1) * 0.5), turn: ((index * 97) % 360) + 360, delay: (index % 6) * 0.025,
    };
  });
}
const SHAPES = ['M10 1 A9 9 0 1 1 9.9 1 Z', 'M1 6 A9 9 0 0 1 19 6 Z', 'M3 1 L17 3 L15 18 L1 16 Z', 'M10 1 L19 17 L1 17 Z', 'M2 18 C1 7 8 1 18 2 C19 13 13 19 2 18 Z'] as const;
function Paper({ scrap, fly, startX, startY }: { scrap: Scrap; fly: SharedValue<number>; startX: number; startY: number }) {
  const move = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (fly.value - scrap.delay) / (1 - scrap.delay)));
    const out = 1 - (1 - t) * (1 - t) * (1 - t);
    return { transform: [
      { translateX: startX + (scrap.x - startX) * out + Math.sin(t * 9 + scrap.turn) * 10 * (1 - t) },
      { translateY: startY + (scrap.y - startY) * t * t * (3 - 2 * t) - scrap.up * 4 * t * (1 - t) * (1 - t) },
      { rotate: `${scrap.turn * out}deg` }, { rotateX: `${(1 - t) * 540}deg` }, { scale: Math.min(1, t * 6) },
    ] };
  });
  return <Reanimated.View style={[ws.paper, { width: scrap.size, height: scrap.size }, move]}><Svg width={scrap.size} height={scrap.size} viewBox="0 0 20 20"><Path d={SHAPES[scrap.shape]} fill={scrap.ink} /></Svg></Reanimated.View>;
}

function Party({ width, height }: { width: number; height: number }) {
  const { reduce, compact, top } = useStage();
  const near = useSharedValue(reduce ? 1 : 0);
  const spin = useSharedValue(0);
  const fly = useSharedValue(reduce ? 1 : 0);
  const scraps = useMemo(() => scrapsFor(width, height), [width, height]);
  useEffect(() => {
    if (reduce) return;
    near.value = withSpring(1, { ...spring09.closer, damping: 10 });
    spin.value = withTiming(1, { duration: 4200, easing: Easing.out(Easing.cubic) });
    fly.value = withDelay(120, withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }));
  }, [reduce, near, spin, fly]);
  const body = (height - (compact ? 6 : top)) * (compact ? 0.86 : 0.84);
  const sun = body * 0.86;
  const middle = { x: width / 2, y: height - body * 0.58 };
  const disc = useAnimatedStyle(() => ({ transform: [{ scale: 0.3 + near.value * 0.7 }] }));
  const rays = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 75}deg` }, { scale: 0.4 + near.value * 0.6 }] }));
  return (
    <View pointerEvents="none" style={[ws.party, { width, height }]}>
      <Reanimated.View style={[k.absolute, { left: middle.x - sun, top: middle.y - sun, width: sun * 2, height: sun * 2 }, rays]}><Rays long /></Reanimated.View>
      <Reanimated.View style={[k.absolute, { left: middle.x - sun / 2, top: middle.y - sun / 2, width: sun, height: sun, borderRadius: sun, backgroundColor: c.sun }, disc]} />
      <Svg width={width} height={height + w.hill} viewBox={`0 0 ${width} ${height + w.hill}`} style={k.absolute}>
        <Ellipse cx={width / 2} cy={height - sp.s20 + w.hill} rx={width * 0.92} ry={w.hill} fill={c.white} />
      </Svg>
      <View style={[k.absolute, { left: middle.x - body / 2, top: height - body - sp.s4 }]}><Cheerer size={body} /></View>
      {scraps.map((scrap, index) => <Paper key={index} scrap={scrap} fly={fly} startX={middle.x} startY={middle.y} />)}
    </View>
  );
}

/* ---------------- the friend who jumps for you ---------------- */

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
/** Three hops, arms thrown up and waving, then a happy still. */
function Cheerer({ size }: { size: number }) {
  const { reduce } = useStage();
  const hop = useSharedValue(0);
  const arms = useSharedValue(reduce ? 1 : 0);
  const wave = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    arms.value = withDelay(260, withSpring(1, { damping: 9, stiffness: 150, mass: 0.7 }));
    const up = (high: number, ms: number) => [withTiming(high, { duration: ms, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: ms, easing: Easing.in(Easing.quad) })] as const;
    hop.value = withDelay(300, withSequence(...up(1, 220), ...up(0.8, 200), ...up(0.5, 170), ...up(0.14, 90)));
    wave.value = withDelay(640, withSequence(withRepeat(withTiming(1, { duration: 190, easing: Easing.inOut(Easing.sin) }), 6, true), withTiming(0, { duration: 260 })));
  }, [reduce, arms, hop, wave]);
  const jump = useAnimatedStyle(() => ({ transform: [{ translateY: -hop.value * size * 0.13 }] }));
  return (
    <Reanimated.View accessible accessibilityRole="image" accessibilityLabel="A friend jumping with both arms in the air" style={[{ width: size, height: size }, jump]}>
      <Arm parts={ARMS[1]} size={size} arms={arms} wave={wave} way={-1} open={-50} />
      <Svg width={size} height={size} viewBox={viewBox} style={k.absolute}>{REST.map((index) => <JoyPart key={index} index={index} />)}</Svg>
      <Arm parts={ARMS[0]} size={size} arms={arms} wave={wave} way={1} open={6} />
    </Reanimated.View>
  );
}
function Arm({ parts, size, arms, wave, way, open }: { parts: readonly [number, number, number]; size: number; arms: SharedValue<number>; wave: SharedValue<number>; way: 1 | -1; open: number }) {
  const unit = size / JOY_BOX.size;
  // The arm turns about its shoulder, so the picture is moved to put the shoulder in its middle first.
  const x = (JOY[parts[0] * 3] - JOY_BOX.x) * unit - size / 2;
  const y = (JOY[parts[0] * 3 + 1] - JOY_BOX.y) * unit - size / 2;
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x }, { translateY: y }, { rotate: `${(1 - arms.value) * 135 + arms.value * open + wave.value * 12 * way}deg` }, { translateX: -x }, { translateY: -y }] }));
  return <Reanimated.View style={[ws.cover, move]}><Svg width={size} height={size} viewBox={viewBox}>{parts.map((index) => <JoyPart key={index} index={index} />)}</Svg></Reanimated.View>;
}
