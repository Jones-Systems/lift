// Rest: the light on the floor swells into a pool, right where the figure stood. It beats quickly at first and slows as
// you recover, breathes slowly underneath, and ripples wherever it is touched.
import { useEffect, useRef, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, ReduceMotion, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { useApp } from '../lab/app';
import { movement } from '../lab/data';
import { useDevice } from '../lab/device';
import { clock, isLogged, lookingAhead, REST_STEP, restLeft, setText, type Session } from '../lab/model';
import { useNow, type Act } from '../lab/useLab';
import { Figure, raisedBy } from './figure';
import { Give, Primary, Roll, spring, Swing, Txt } from './kit';
import { arcPath, FloorLight, onRing, type RingPlan } from './ring';
import { ring, ringStyles } from './ring.tokens';
import { pool, rest } from './rest.tokens';
import { c } from './tokens';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const NEVER = { reduceMotion: ReduceMotion.Never } as const;
const TAU = Math.PI * 2;

/** A closed, softly uneven outline. Whole-number wave counts keep the loop seamless. */
function shore(radius: number, center: number, t: number, wobble: number, turn: number): string {
  'worklet';
  const n = pool.points;
  const x: number[] = [];
  const y: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    const r = radius * (1 + wobble * (Math.sin(a * 2 + t * TAU + turn) * 0.55 + Math.sin(a * 3 - t * TAU * 2 + turn * 2) * 0.45));
    x.push(center + Math.cos(a) * r);
    y.push(center + Math.sin(a) * r);
  }
  const f = (v: number) => Math.round(v * 10) / 10;
  let d = `M${f(x[0])} ${f(y[0])}`;
  for (let i = 0; i < n; i += 1) {
    const p0 = (i + n - 1) % n, p2 = (i + 1) % n, p3 = (i + 2) % n;
    d += `C${f(x[i] + (x[p2] - x[p0]) / 6)} ${f(y[i] + (y[p2] - y[p0]) / 6)} ${f(x[p2] - (x[p3] - x[i]) / 6)} ${f(y[p2] - (y[p3] - y[i]) / 6)} ${f(x[p2])} ${f(y[p2])}`;
  }
  return `${d}Z`;
}

/** `mood` is 0 while working and 1 at rest; between the two, the floor light becomes the pool. */
export function Pool({ size, plan, session, mood, breath, still }: { size: number; plan: RingPlan; session: Session; mood: SharedValue<number>; breath: SharedValue<number>; still: boolean }) {
  const { reduceMotion } = useApp();
  const resting = session.phase === 'rest';
  const alive = resting && !still && !reduceMotion;
  const radius = plan.radius - ring.target / 2 - 6;
  const box = (radius + pool.spill) * 2;
  const sway = useSharedValue(0);
  const kick = useSharedValue(0);
  const thump = useSharedValue(0);
  const beatAt = useRef(0);
  const [touches, setTouches] = useState<readonly { id: number; x: number; y: number }[]>([]);
  const lastTouch = useRef({ id: 0, x: -99, y: -99 });

  useEffect(() => {
    if (!alive) { cancelAnimation(sway); return undefined; }
    sway.value = 0;
    sway.value = withRepeat(withTiming(1, { duration: pool.swayMs, easing: Easing.linear, ...NEVER }), -1, false);
    return () => cancelAnimation(sway);
  }, [alive, sway]);

  // The heart: each beat is a little further from the last one.
  const slots = [useSharedValue(1), useSharedValue(1), useSharedValue(1), useSharedValue(1)];
  const session_ = useRef(session);
  session_.current = session;
  useEffect(() => {
    if (!alive) return undefined;
    let timer: ReturnType<typeof setTimeout>;
    const beat = () => {
      const now = session_.current;
      const calm = now.rest ? 1 - restLeft(now, Date.now()) / Math.max(1, now.rest.total) : 1;
      thump.value = withSequence(withTiming(1, { duration: 130, ...NEVER }), withTiming(0, { duration: 420, easing: Easing.out(Easing.quad), ...NEVER }));
      const slot = slots[beatAt.current % pool.slots];
      beatAt.current += 1;
      slot.value = 0;
      slot.value = withTiming(1, { duration: pool.rippleMs, easing: Easing.out(Easing.quad), ...NEVER });
      timer = setTimeout(beat, pool.beatFrom + (pool.beatTo - pool.beatFrom) * Math.sqrt(calm));
    };
    timer = setTimeout(beat, 500);
    return () => clearTimeout(timer);
    // The slots are stable shared values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alive, thump]);

  const frame = useAnimatedStyle(() => {
    const m = mood.value;
    return {
      opacity: Math.min(1, Math.max(0, m * 2.4)),
      transform: [{ translateY: (1 - m) * size * 0.275 }, { scaleX: 0.5 + m * 0.5 }, { scaleY: 0.08 + m * 0.92 }, { scale: 0.955 + breath.value * 0.045 + thump.value * 0.022 }],
    };
  });
  const outer = useAnimatedProps(() => ({ d: shore(radius, box / 2, sway.value, pool.wobble + kick.value, 0) }));
  const inner = useAnimatedProps(() => ({ d: shore(radius * 0.74, box / 2, sway.value, (pool.wobble + kick.value) * 1.5, 1.7) }));

  const touch = (event: GestureResponderEvent) => {
    if (reduceMotion) return;
    const { locationX: x, locationY: y } = event.nativeEvent;
    const last = lastTouch.current;
    if (Math.hypot(x - last.x, y - last.y) < 26) return;
    lastTouch.current = { id: last.id + 1, x, y };
    setTouches((list) => [...list, { id: last.id + 1, x, y }].slice(-pool.touchSlots));
    kick.value = withSequence(withTiming(pool.kick, { duration: 110, ...NEVER }), withSpring(0, { stiffness: 60, damping: 5, mass: 0.7, ...NEVER }));
  };
  const at = (size - box) / 2;
  return (
    <Reanimated.View pointerEvents={resting ? 'auto' : 'none'} aria-hidden testID="t2-pool" style={[rest.pool, { width: box, height: box, left: at, top: at }, frame]}
      onStartShouldSetResponder={() => resting} onResponderGrant={(event) => { lastTouch.current = { ...lastTouch.current, x: -99, y: -99 }; touch(event); }} onResponderMove={touch}>
      <View pointerEvents="none">
        <Svg width={box} height={box}>
          <Defs>
            <RadialGradient id="t2poolA" cx="50%" cy="44%" r="56%"><Stop offset={0} stopColor={pool.inner} /><Stop offset={1} stopColor={pool.outer} /></RadialGradient>
            <RadialGradient id="t2poolB" cx="50%" cy="42%" r="58%"><Stop offset={0} stopColor={pool.core} stopOpacity={0.4} /><Stop offset={1} stopColor={pool.core} stopOpacity={0.08} /></RadialGradient>
          </Defs>
          <AnimatedPath animatedProps={outer} fill="url(#t2poolA)" />
          <AnimatedPath animatedProps={inner} fill="url(#t2poolB)" />
        </Svg>
      </View>
      {slots.map((slot, i) => <Ripple key={i} at={slot} size={box} />)}
      {touches.map((t) => <Touch key={t.id} x={t.x} y={t.y} />)}
    </Reanimated.View>
  );
}
/** Ripples start outside the time, so no line ever runs through the words. */
function Ripple({ at, size }: { at: SharedValue<number>; size: number }) {
  const style = useAnimatedStyle(() => ({ opacity: at.value >= 1 ? 0 : (1 - at.value) * 0.55, transform: [{ scale: pool.rippleFrom + at.value * (1.02 - pool.rippleFrom) }] }));
  return <Reanimated.View pointerEvents="none" style={[rest.ripple, { width: size, height: size, borderRadius: size / 2 }, style]} />;
}
function Touch({ x, y }: { x: number; y: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withTiming(1, { duration: pool.touchMs, easing: Easing.out(Easing.cubic), ...NEVER }); }, [p]);
  const style = useAnimatedStyle(() => ({ opacity: (1 - p.value) * 0.9, transform: [{ scale: 0.2 + p.value * 2.4 }] }));
  return <Reanimated.View pointerEvents="none" style={[rest.touch, { left: x - 30, top: y - 30 }, style]} />;
}

/** The time left, drawn as light running down round the inside of the ring. */
export function CountArc({ plan, session, mood }: { plan: RingPlan; session: Session; mood: SharedValue<number> }) {
  const { reduceMotion } = useApp();
  const radius = plan.radius - ring.target / 2 + 1;
  const length = TAU * radius;
  const p = useSharedValue(0);
  const { rest: timer, pausedAt } = session;
  useEffect(() => {
    if (!timer) { p.value = reduceMotion ? 0 : withTiming(0, { duration: 200, ...NEVER }); return; }
    const ms = Math.max(0, timer.endsAt - (pausedAt ?? Date.now()));
    const now = Math.min(1, ms / (timer.total * 1000));
    if (pausedAt !== null) { cancelAnimation(p); p.value = now; return; }
    p.value = withSequence(withTiming(now, { duration: reduceMotion ? 0 : 380, easing: Easing.out(Easing.cubic), ...NEVER }), withTiming(0, { duration: Math.max(0, ms - 380), easing: Easing.linear, ...NEVER }));
  }, [timer, pausedAt, reduceMotion, p]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - p.value) }));
  const tip = useAnimatedStyle(() => ({ transform: [{ rotate: `${p.value * 360}deg` }] }));
  const layer = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, mood.value * 1.6 - 0.4)) }));
  const [x, y] = onRing(plan.size, radius, 0);
  return (
    <Reanimated.View pointerEvents="none" aria-hidden style={[ringStyles.layer, { width: plan.size, height: plan.size }, layer]}>
      <Svg width={plan.size} height={plan.size} style={ringStyles.layer}>
        <AnimatedPath animatedProps={arc} d={arcPath(plan.size, radius, 0, 359.98)} stroke={ring.count} strokeWidth={ring.countArc} strokeLinecap="round" strokeDasharray={[length, length + 40]} fill="none" />
      </Svg>
      <Reanimated.View style={[ringStyles.layer, { width: plan.size, height: plan.size }, tip]}>
        <Svg width={plan.size} height={plan.size}><Circle cx={x} cy={y} r={11} fill={ring.count} fillOpacity={0.3} /><Circle cx={x} cy={y} r={6} fill={c.ink} /></Svg>
      </Reanimated.View>
    </Reanimated.View>
  );
}

/** Only this re-renders each second. */
function Left({ session, kind, tone }: { session: Session; kind: 'mega' | 'huge'; tone?: string }) {
  const left = restLeft(session, useNow(session.pausedAt === null));
  const minutes = Math.floor(left / 60);
  return <Roll clock value={clock(left)} kind={kind} tone={tone} label={`${minutes ? `${minutes} minute${minutes === 1 ? '' : 's'} ` : ''}${left % 60} seconds of rest left`} />;
}
/** With larger text the time stands at the top of the page, where it can never scroll away behind the button. */
export function RestTime({ session }: { session: Session }) {
  return <View style={rest.time}><Left session={session} kind="huge" tone={c.aqua} /><Txt kind="strong" tone={c.aqua}>of rest left</Txt></View>;
}
/** Time left, large, in the middle of the pool. */
export function RestClock({ session, mood, wide }: { session: Session; mood: SharedValue<number>; wide: boolean }) {
  const style = useAnimatedStyle(() => ({ opacity: Math.max(0, mood.value * 1.8 - 0.8), transform: [{ scale: 0.7 + mood.value * 0.3 }] }));
  return (
    <Reanimated.View pointerEvents="none" style={[ringStyles.fill, style]}>
      <Left session={session} kind={wide ? 'mega' : 'huge'} />
      <Txt kind="strong" tone={c.aqua} style={rest.under}>of rest left</Txt>
    </Reanimated.View>
  );
}

/** Breathing words, and the breath itself: the pool grows on "in" and settles on "out". */
export function RestWords({ session, breath }: { session: Session; breath: SharedValue<number> }) {
  const { reduceMotion } = useApp();
  const paused = session.pausedAt !== null;
  const [inhale, setInhale] = useState(true);
  useEffect(() => {
    if (paused || reduceMotion) return undefined;
    breath.value = withTiming(inhale ? 1 : 0, { duration: inhale ? pool.inMs : pool.outMs, easing: Easing.inOut(Easing.sin), ...NEVER });
    const timer = setTimeout(() => setInhale((v) => !v), inhale ? pool.inMs : pool.outMs);
    return () => clearTimeout(timer);
  }, [inhale, paused, reduceMotion, breath]);
  return (
    <View>
      <Turn words={reduceMotion ? 'Breathe slowly' : inhale ? 'Breathe in' : 'And out'} />
      <RestLine session={session} />
    </View>
  );
}
function Turn({ words }: { words: string }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(1);
  useEffect(() => { if (!reduceMotion) { p.value = 0; p.value = withSpring(1, spring('float')); } }, [words, reduceMotion, p]);
  const style = useAnimatedStyle(() => ({ opacity: 0.35 + Math.min(1, p.value) * 0.65, transform: [{ translateX: (1 - p.value) * -22 }] }));
  return <Reanimated.View style={style}><Txt kind="number" tone={c.aqua} accessibilityRole="header">{words}</Txt></Reanimated.View>;
}
function RestLine({ session }: { session: Session }) {
  const now = useNow(session.pausedAt === null, 1000);
  const part = session.rest ? restLeft(session, now) / Math.max(1, session.rest.total) : 0;
  return <Txt tone={c.soft}>{part > 0.7 ? 'Good set. Relax your shoulders.' : part > 0.2 ? 'Let your breathing slow.' : 'Nearly time.'}</Txt>;
}

/** What comes next, or whichever set is being looked at. Beginning that one instead is offered quietly, beside it. */
export function RestPanel({ session, figureSize }: { session: Session; figureSize: number }) {
  const { act } = useApp();
  const { large, short } = useDevice();
  const { at, items } = session;
  const item = items[at.item];
  const m = movement(item.move);
  const logged = isLogged(session, at);
  const ahead = lookingAhead(session);
  const raised = raisedBy(item.move, figureSize);
  // A small phone has no height to spare, so the button takes the figure's place beside the words.
  const beside = short && ahead && !large;
  const label = logged ? 'Change this set' : 'Start this one instead';
  const here = ahead ? <Give label={`${label}. ${m.name}, set ${at.set + 1}`} testID="t2-start-here" onPress={() => act({ type: 'start-here' })} style={[rest.here, beside && rest.hereBeside]}><Txt kind="strong" center={beside}>{label}</Txt></Give> : null;
  return (
    <Swing key={`${at.item}:${at.set}`} from="right" style={large ? rest.panelLarge : rest.panel}>
      {large || beside ? null : (
        <View style={[rest.lamp, { width: figureSize, height: figureSize }]}>
          <FloorLight size={figureSize} color={c.aqua} id="t2next" raised={raised - figureSize * 0.11} />
          <View style={{ transform: [{ translateY: -raised }] }}><Figure move={item.move} size={figureSize * 0.94} weight={session.draft.kg > 0} trail={false} /></View>
        </View>
      )}
      <View style={rest.words}>
        <Txt kind="small" tone={c.soft}>{!ahead ? 'Next up' : logged ? 'You did' : 'Looking ahead'}</Txt>
        <Txt kind={beside ? 'strong' : 'heading'}>{m.name}</Txt>
        <Txt>{setText(item.move, session.draft)}</Txt>
        {beside ? null : here}
      </View>
      {beside ? here : null}
    </Swing>
  );
}

const add = (act: Act, seconds: number) => act({ type: 'rest-add', seconds, now: Date.now() });
function Less() {
  const { act } = useApp();
  return <Give label={`${REST_STEP} seconds less rest`} testID="t2-rest-less" onPress={() => add(act, -REST_STEP)} style={rest.nudge}><Txt kind="strong" tone={c.aqua}>−{REST_STEP}</Txt></Give>;
}
function More() {
  const { act } = useApp();
  return <Give label={`${REST_STEP} seconds more rest`} testID="t2-rest-more" onPress={() => add(act, REST_STEP)} style={rest.nudge}><Txt kind="strong" tone={c.aqua}>+{REST_STEP}</Txt></Give>;
}
/** With larger text the two nudges move up into the page, so the main button keeps its full width. */
/** The time they change stands at the top of the page, so they need no words of their own. */
export function RestNudges() {
  return <View style={rest.nudges}><Less /><More /></View>;
}
/** Rest always ends with the set that truly comes next, wherever you have been looking. */
export function RestControls({ session }: { session: Session }) {
  const { act } = useApp();
  const next = session.rest?.next;
  const { large } = useDevice();
  return (
    <View style={rest.controls}>
      {large ? null : <Less />}
      <View style={rest.ready}><Primary label="I’m ready" hint={next ? `Goes to ${movement(session.items[next.item].move).name}, set ${next.set + 1}` : undefined} testID="t2-ready" onPress={() => act({ type: 'rest-end' })} /></View>
      {large ? null : <More />}
    </View>
  );
}
