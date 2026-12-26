// Rest: a warm orb to breathe with, a ring of light that empties with the time, ripples when you touch it and a slow swell of
// light that lifts and settles with each breath. When time is up it says so and waits; nothing starts by itself.
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Circle, Defs, LinearGradient, Path, RadialGradient, Stop, Svg } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue,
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
  const breathing = useBreathing();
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
      {tight ? null : <View style={r.swell}>{large ? null : <Swell width={width - size10.gutter * 2 - rt.swellBeside} breath={breathing.breath} resting={!ready} />}</View>}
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
          <BreathingOrb session={session} left={left} size={size} breathing={breathing} />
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

type Breathing = { inhale: boolean; breath: SharedValue<number> };
/** Four seconds in, four seconds out. The word, the orb and the swell always agree because one clock drives them all. */
function useBreathing(): Breathing {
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

function BreathingOrb({ session, left, size, breathing }: { session: Session; left: number; size: number; breathing: Breathing }) {
  const { reduce, compact } = useStage();
  const { large } = useScale10();
  const { inhale, breath } = breathing;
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

/** A slow swell of light between the two time buttons. It lifts as you breathe in and settles as you breathe out. */
function Swell({ width, breath, resting }: { width: number; breath: SharedValue<number>; resting: boolean }) {
  const id = useSvgId();
  const span = Math.max(60, width);
  const easy = useLight(resting, 1600);
  const low = rt.swell - 10;
  // One long hill. The strands behind it lift a little less and lean a little to the side, like water.
  const strand = (share: number, lean: number) => () => {
    'worklet';
    const y = low - (low - 11) * share * (0.1 + 0.9 * breath.value) * (0.3 + 0.7 * easy.value);
    const x = span * (0.5 + lean);
    return { d: `M0 ${low} C${x * 0.42} ${low} ${x * 0.5} ${y} ${x} ${y} S${x + (span - x) * 0.58} ${low} ${span} ${low}` };
  };
  const front = useAnimatedProps(strand(1, 0));
  const second = useAnimatedProps(strand(0.66, -0.13));
  const third = useAnimatedProps(strand(0.42, 0.15));
  const crest = useAnimatedProps(() => ({ cy: low - (low - 11) * (0.1 + 0.9 * breath.value) * (0.3 + 0.7 * easy.value) }));
  const line = { fill: 'none', stroke: `url(#${id})`, strokeLinecap: 'round' } as const;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={span} height={rt.swell}>
        <Defs>
          <LinearGradient id={id} x1={0} x2={span} y1={0} y2={0} gradientUnits="userSpaceOnUse">
            {[0, 0.22, 0.5, 0.78, 1].map((offset) => <Stop key={offset} offset={offset} stopColor={offset === 0.5 ? warm.ring : warm.mid} stopOpacity={offset === 0 || offset === 1 ? 0 : 1} />)}
          </LinearGradient>
        </Defs>
        <APath {...line} strokeWidth={2} strokeOpacity={0.3} animatedProps={third} />
        <APath {...line} strokeWidth={2} strokeOpacity={0.45} animatedProps={second} />
        <APath {...line} strokeWidth={10} strokeOpacity={0.16} animatedProps={front} />
        <APath {...line} strokeWidth={3} animatedProps={front} />
        <ACircle cx={span / 2} r={rt.head * 1.4} fill={warm.ring} fillOpacity={0.24} animatedProps={crest} />
        <ACircle cx={span / 2} r={rt.head * 0.62} fill={g.white} animatedProps={crest} />
      </Svg>
    </View>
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
        <Txt color={g.soft} align="center">Take a breath before you finish.</Txt>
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
