// Rest: a warm orb to breathe with, a ring of light that empties with the time, ripples when you touch it and a heartbeat that
// settles as you do. When time is up it says so and waits; nothing starts by itself.
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Circle, Defs, Path, RadialGradient, Stop, Svg } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { EXERCISES } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { mmss, restLeft, setText, useDemo, type Session } from '../t09t10core/store';
import { Ball, Clock, Room, Spoken } from './WorkoutParts';
import { ease, Figure, Halo, Icon, Press, Txt, useLight, useScale10, useSvgId } from './kit';
import { areaLight, g, k, size10 } from './kit.tokens';
import { tint } from './Workout.tokens';
import { r, rt, warm } from './WorkoutRest.tokens';

const ACircle = Reanimated.createAnimatedComponent(Circle);
const APath = Reanimated.createAnimatedComponent(Path);

export function RestBody({ session }: { session: Session }) {
  const { act } = useDemo();
  const { compact, width, height } = useStage();
  const { large } = useScale10();
  const left = useRestLeft(session);
  const ready = left === 0;
  const { last } = session;
  const entry = session.items[session.ex];
  const exercise = EXERCISES[entry.exerciseId];
  const same = last?.ex === session.ex;
  const toLast = () => { if (last) act({ type: 'goto', ex: last.ex, set: last.set }); };
  const tight = compact && !large;
  const [room, setRoom] = useState<{ width: number; height: number }>({ width, height: compact ? rt.guessCompact : rt.guess });
  // As big as the sky allows, with the ring and its glow kept clear of the words around it.
  const size = large ? Math.min(rt.large, Math.max(rt.small, height * 0.3)) : Math.min(rt.orb, (Math.min(room.height, room.width - (tight ? rt.sides : size10.gutter)) - rt.air) / rt.ring);
  const did = last ? EXERCISES[session.items[last.ex].exerciseId] : null;
  const more = (seconds: number) => act({ type: 'rest-more', seconds, now: Date.now() });

  const line = (
    <View style={tight ? r.lineCompact : r.line} pointerEvents="box-none">
      <Press onPress={() => more(-15)} label="Fifteen seconds less" disabled={ready} style={[r.more, { opacity: ready ? 0.4 : 1 }]} testID="t10-rest-less"><Txt role="strong">−15 s</Txt></Press>
      {tight ? null : <View style={r.heart}>{large ? null : <Heartbeat width={width - size10.gutter * 2 - 160} calm={ready ? 0 : Math.min(1, left / session.restTotal)} />}</View>}
      <Press onPress={() => more(15)} label="Fifteen seconds more" style={r.more} testID="t10-rest-more"><Txt role="strong">+15 s</Txt></Press>
    </View>
  );
  // With the largest text the breathing light comes first, whole, and the words follow it.
  const logged = last && did ? (
    <Press onPress={toLast} label={`Set ${last.set + 1} logged: ${setText(did, last)}. Change it`} style={[large ? r.didLarge : r.did]} radius={26} testID="t10-change-last">
      {large ? null : <Ball size={rt.tick} color={areaLight[did.area]}><Icon name="check" size={size10.iconSmall} color={tint.onMint} /></Ball>}
      <View style={large ? null : k.fill}>
        <Txt role="strong">Set {last.set + 1} logged</Txt>
        <Txt role="label" color={g.soft}>{compact || large ? '' : `${did.short} · `}{setText(did, last)}</Txt>
      </View>
      <Txt role="strong" color={g.mint}>Change</Txt>
    </Press>
  ) : null;
  return (
    <>
      <Room scroll={large}>
        {large ? null : logged}
        <View style={large ? r.orb : r.scene} onLayout={large ? undefined : (event) => setRoom(event.nativeEvent.layout)}>
          <BreathingOrb session={session} left={left} size={size} />
          {tight ? line : null}
        </View>
        {tight ? null : line}
        {large ? logged : null}
        <View style={r.next}>
          <Figure exerciseId={exercise.id} size={compact ? rt.nextCompact : rt.next} turnable={false} />
          <View style={k.fill} accessibilityLiveRegion="polite">
            <Txt role="label" color={g.soft}>{same ? 'Next' : 'Next move'} · set {session.set + 1} of {entry.sets.length}</Txt>
            <Txt role={tight ? 'strong' : 'heading'} heading>{exercise.name}</Txt>
            <Txt role={tight ? 'label' : 'body'} color={areaLight[exercise.area]}>{setText(exercise, session.draft)}</Txt>
          </View>
        </View>
      </Room>
      <Spoken>{ready ? 'Rest is over. Ready when you are.' : last ? `Set ${last.set + 1} logged. Time to rest.` : ''}</Spoken>
    </>
  );
}

/** Whole seconds left. Checked often, but it only redraws when the number changes. */
function useRestLeft(session: Session): number {
  const [left, setLeft] = useState(() => restLeft(session, Date.now()));
  useEffect(() => {
    const tick = () => setLeft(restLeft(session, Date.now()));
    tick();
    const timer = setInterval(tick, 200);
    return () => clearInterval(timer);
  }, [session]);
  return left;
}

/** Four seconds in, four seconds out. The word and the light always agree because one clock drives both. */
function useBreathing(): { inhale: boolean; breath: SharedValue<number> } {
  const { reduce } = useStage();
  const [inhale, setInhale] = useState(true);
  const breath = useSharedValue(reduce ? 0.6 : 0);
  useEffect(() => {
    if (reduce) return undefined;
    const timer = setInterval(() => setInhale((old) => !old), rt.breathe);
    return () => clearInterval(timer);
  }, [reduce]);
  useEffect(() => { if (!reduce) breath.value = withTiming(inhale ? 1 : 0, { duration: rt.breathe, easing: Easing.inOut(Easing.sin) }); }, [inhale, reduce, breath]);
  return { inhale, breath };
}

function BreathingOrb({ session, left, size }: { session: Session; left: number; size: number }) {
  const { reduce, compact } = useStage();
  const { large } = useScale10();
  const { inhale, breath } = useBreathing();
  const id = useSvgId();
  const ready = left === 0;
  const box = size * rt.ring + rt.air;
  const radius = (size * rt.ring) / 2;
  const length = radius * 2 * Math.PI;
  const share = useSharedValue(0);
  const { restEndsAt, restTotal } = session;
  // The ring fills as you arrive, then empties smoothly; each step is retimed from the clock.
  useEffect(() => {
    const seconds = restEndsAt === null ? 0 : Math.max(0, (restEndsAt - Date.now()) / 1000);
    if (reduce) { share.value = seconds / restTotal; return undefined; }
    share.value = withTiming(Math.max(0, seconds - 0.7) / restTotal, { duration: 700, easing: ease }, (done) => {
      if (done) share.value = withTiming(0, { duration: Math.max(1, (seconds - 0.7) * 1000), easing: Easing.linear });
    });
    return () => cancelAnimation(share);
  }, [restEndsAt, restTotal, reduce, share]);
  useEffect(() => { if (reduce) share.value = Math.min(1, left / restTotal); }, [reduce, left, restTotal, share]);
  const dawn = useLight(ready, 1400);
  const ring = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - share.value) }));
  const head = useAnimatedProps(() => { const angle = share.value * 2 * Math.PI - Math.PI / 2; return { cx: box / 2 + radius * Math.cos(angle), cy: box / 2 + radius * Math.sin(angle), opacity: share.value > 0.004 ? 1 : 0 }; });
  const whole = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - dawn.value) }));
  const arrive = useLight(true, 800);
  const sun = useAnimatedStyle(() => ({ transform: [{ scale: (0.82 + arrive.value * 0.18) * (rt.out + (rt.in - rt.out) * breath.value) }] }));
  const air = useAnimatedStyle(() => ({ opacity: 0.55 + breath.value * 0.45, transform: [{ scale: 0.8 + breath.value * 0.28 }] }));
  const mint = useAnimatedStyle(() => ({ opacity: dawn.value }));

  const waves = [useSharedValue(1), useSharedValue(1), useSharedValue(1)];
  const turn = useRef(0);
  const ripple = () => {
    if (reduce) return;
    const wave = waves[turn.current % waves.length];
    turn.current += 1;
    wave.value = 0;
    wave.value = withTiming(1, { duration: 1900, easing: Easing.out(Easing.quad) });
  };
  const first = useRef(ripple);
  // One ripple of its own when the pulse has landed: a hint that this light answers to touch.
  useEffect(() => { const timer = setTimeout(() => first.current(), 700); return () => clearTimeout(timer); }, []);
  const dark = ready ? warm.readyDark : warm.dark;
  return (
    <Pressable onPressIn={ripple} accessibilityRole="button" accessibilityLabel={ready ? 'Rest is over. Ready when you are.' : `${mmss(left)} of rest left. Breathe slowly.`} accessibilityHint="Touch to send out a ripple of light"
      style={[r.orb, { width: box, height: box }]} testID="t10-orb">
      <Reanimated.View pointerEvents="none" style={[r.layer, air]}><Halo size={size * 2.1} color={ready ? warm.ready : warm.mid} opacity={0.62} /></Reanimated.View>
      {waves.map((wave, index) => <Ripple key={index} wave={wave} size={size} />)}
      <Reanimated.View pointerEvents="none" style={[r.layer, sun]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs><RadialGradient id={id} cx="50" cy="42" r="58" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={warm.core} /><Stop offset="0.52" stopColor={warm.mid} /><Stop offset="0.86" stopColor={warm.rim} /><Stop offset="1" stopColor={warm.rim} stopOpacity={0.7} /></RadialGradient></Defs>
          <Circle cx={50} cy={50} r={50} fill={`url(#${id})`} />
        </Svg>
        <Reanimated.View style={[k.cover, mint]}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Defs><RadialGradient id={`${id}m`} cx="50" cy="42" r="58" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={g.white} /><Stop offset="0.55" stopColor={g.mint} /><Stop offset="1" stopColor="#7FD8E8" /></RadialGradient></Defs>
            <Circle cx={50} cy={50} r={50} fill={`url(#${id}m)`} />
          </Svg>
        </Reanimated.View>
      </Reanimated.View>
      <View pointerEvents="none" style={r.layer}>
        <Svg width={box} height={box}>
          <Circle cx={box / 2} cy={box / 2} r={radius} stroke={warm.track} strokeWidth={rt.ringWidth} fill="none" />
          <ACircle cx={box / 2} cy={box / 2} r={radius} stroke={warm.ring} strokeOpacity={0.22} strokeWidth={rt.ringWidth * 3.4} strokeLinecap="round" fill="none" strokeDasharray={`${length} ${length}`} transform={`rotate(-90 ${box / 2} ${box / 2})`} animatedProps={ring} />
          <ACircle cx={box / 2} cy={box / 2} r={radius} stroke={warm.ring} strokeWidth={rt.ringWidth} strokeLinecap="round" fill="none" strokeDasharray={`${length} ${length}`} transform={`rotate(-90 ${box / 2} ${box / 2})`} animatedProps={ring} />
          <ACircle cx={box / 2} cy={box / 2} r={radius} stroke={warm.ready} strokeWidth={rt.ringWidth} strokeLinecap="round" fill="none" strokeDasharray={`${length} ${length}`} transform={`rotate(-90 ${box / 2} ${box / 2})`} animatedProps={whole} />
          <ACircle r={rt.head * 2.1} fill={g.white} fillOpacity={0.24} animatedProps={head} />
          <ACircle r={rt.head} fill={g.white} animatedProps={head} />
        </Svg>
      </View>
      <View pointerEvents="none" style={[r.words, { width: size * 0.9 }]}>
        {ready ? <><Txt role={compact ? 'heading' : 'title'} color={dark} align="center">Ready when you are</Txt><Txt role="label" color={dark} align="center">No rush at all</Txt></>
          : <><Clock seconds={left} size={size * rt.digits} color={dark} /><Txt role={compact ? 'label' : 'strong'} color={dark} align="center" style={large ? r.breatheLarge : null}>{reduce ? 'Breathe slowly' : inhale ? 'Breathe in' : 'Breathe out'}</Txt></>}
      </View>
    </Pressable>
  );
}
function Ripple({ wave, size }: { wave: SharedValue<number>; size: number }) {
  const style = useAnimatedStyle(() => ({ opacity: wave.value < 1 ? (1 - wave.value) * 0.8 : 0, transform: [{ scale: 0.55 + wave.value * 1.25 }] }));
  return <Reanimated.View pointerEvents="none" style={[r.ripple, { width: size, height: size, borderRadius: size / 2 }, style]} />;
}

/** One quiet line between the two time buttons. Its beats soften as `calm` falls from 1 to 0. */
function Heartbeat({ width, calm }: { width: number; calm: number }) {
  const { reduce } = useStage();
  const mid = rt.heart / 2;
  const span = Math.max(60, width);
  const beats = span > 150 ? 2 : 1;
  const each = span / beats;
  let d = `M0 ${mid}`;
  for (let beat = 0; beat < beats; beat += 1) {
    const x = beat * each + each * 0.34;
    d += ` L${x} ${mid} l5 -5 l5 5 l4 0 l5 -20 l7 34 l5 -14 l5 0 l6 -6 l6 6`;
  }
  d += ` L${span} ${mid}`;
  const length = span + beats * 62;
  const tall = useSharedValue(calm);
  const flow = useSharedValue(0);
  useEffect(() => { tall.value = withTiming(calm, { duration: 900 }); }, [calm, tall]);
  useEffect(() => {
    if (reduce) return undefined;
    flow.value = 0;
    flow.value = withRepeat(withTiming(1, { duration: rt.beat * beats, easing: Easing.linear }), -1);
    return () => cancelAnimation(flow);
  }, [reduce, flow, beats]);
  const soft = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.12 + tall.value * 0.88 }] }));
  const run = useAnimatedProps(() => ({ strokeDashoffset: 46 - flow.value * (length + 46) }));
  const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Reanimated.View style={soft} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={span} height={rt.heart}>
        <Path d={d} {...line} stroke={warm.mid} strokeOpacity={0.34} strokeWidth={2.5} />
        {reduce ? null : <APath d={d} {...line} stroke={warm.ring} strokeWidth={3.5} strokeDasharray={`46 ${length + 60}`} animatedProps={run} />}
      </Svg>
    </Reanimated.View>
  );
}

/** Every set is logged: a quiet full circle of light, and an invitation. */
export function AllSetBody({ session }: { session: Session }) {
  const { compact } = useStage();
  const { large } = useScale10();
  const lights = session.items.flatMap((entry) => entry.sets.map(() => areaLight[EXERCISES[entry.exerciseId].area]));
  const size = compact || large ? rt.orb : rt.circlet;
  return (
    <Room scroll={large}>
      <View style={r.done}>
        <View style={[r.orb, { width: size, height: size }]}>
          <Circlet colors={lights} size={size} />
          <Txt role="number">{lights.length}</Txt>
          <Txt role="strong">{lights.length === 1 ? 'set done' : 'sets done'}</Txt>
        </View>
        <Txt role="title" align="center" heading live>That’s every set.</Txt>
        <Txt color={g.soft} align="center">Take a breath, then finish when you’re ready.</Txt>
      </View>
    </Room>
  );
}
/** One bead for every set, lit round in a ring. */
function Circlet({ colors, size }: { colors: readonly string[]; size: number }) {
  const lit = useLight(true, 1300);
  const radius = size / 2 - 18;
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${(1 - lit.value) * -80}deg` }, { scale: 0.8 + lit.value * 0.2 }] }));
  return (
    <Reanimated.View pointerEvents="none" style={[k.cover, turn]}>
      <View style={r.layer}><Halo size={size} color={g.gold} opacity={0.3} /></View>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={g.white} strokeOpacity={0.16} strokeWidth={2} fill="none" />
        {colors.map((color, index) => {
          const angle = (index / colors.length) * 2 * Math.PI - Math.PI / 2;
          const x = size / 2 + radius * Math.cos(angle);
          const y = size / 2 + radius * Math.sin(angle);
          return [<Circle key={`g${index}`} cx={x} cy={y} r={15} fill={color} fillOpacity={0.22} />, <Circle key={`c${index}`} cx={x} cy={y} r={7} fill={color} />, <Circle key={`w${index}`} cx={x} cy={y} r={3} fill={g.white} />];
        })}
      </Svg>
    </Reanimated.View>
  );
}
