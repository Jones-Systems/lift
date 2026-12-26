// The note's journey: one paper landscape for sending, sent, not sure and offline. The person's phone stands on the near hill, a path
// winds over the land to a small studio where two people work, and the note goes there in its envelope with the ladybug on it. The
// scene stays mounted while the state changes, so they always go on from where they are. It never shows how far a send has got,
// because the app cannot know: they fly over, wait near the studio until there is an answer, and only then is the envelope handed over.
//
// Drawing (journeyArt.tsx): still land is two drawings. Everything that moves is a small view moved by transform and opacity.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSpring, withTiming,
  type SharedValue, type WithTimingConfig,
} from 'react-native-reanimated';
import type { BugMood } from '../friendly/Ladybug';
import { GradientFill } from '../kit';
import { fadeTiming, haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { Adult, Cloud, COLLEAGUE, Courier, courierHeight, FrontHill, Hills, InHand, Land, Phone, placed, READER, Sky, WindowRoom, type Frame } from './journeyArt';
import { journey, sendOff } from './outcome-tokens';
import { report } from './report-tokens';

export type JourneyState = 'sending' | 'sent' | 'failed' | 'offline';

const c = journey.color;
const { box, ms, spot, courier: K } = journey;
const still = { accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
const NEVER = ReduceMotion.Never;
const tween = (duration: number, easing: WithTimingConfig['easing'] = Easing.inOut(Easing.quad)) => ({ duration, easing, reduceMotion: NEVER });

type Spot = Readonly<{ x: number; y: number; size: number; lift: number }>;

/** The scene keeps its foot on the words below it; what does not fit comes off the empty sky. */
function frameFor(width: number, height: number): Frame & { top: number } {
  const scale = Math.min(width / box.width, height / (box.height - journey.skyCrop));
  const top = box.height - height / scale;
  return { scale, top, ox: (width - box.width * scale) / 2, oy: -top * scale };
}
/** Where the envelope waits near the studio, in points from the scene's corner: the middle of its foot, and its width. */
export function nearStudio(width: number, height: number): { x: number; y: number; w: number } {
  const f = frameFor(width, height);
  return { x: f.ox + spot.near.x * f.scale, y: f.oy + spot.near.y * f.scale, w: spot.near.size * K.width * f.scale };
}
/** The height of the front hill's crest above the foot of the scene, in points. */
export const crestAbove = (width: number, height: number) => (box.height - sendOff.top.front) * frameFor(width, height).scale;

/** The light in the studio window. */
function LitWindow({ f, lit }: { f: Frame; lit: SharedValue<number> }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const W = journey.window;
  const glow = useAnimatedStyle(() => ({ opacity: lit.value * journey.opacity.glow }));
  const pane = useAnimatedStyle(() => ({ opacity: lit.value }));
  return (
    <>
      <Reanimated.View style={[placed(f, W.x - 26, W.y - 30, W.width + 52, W.height + 60), glow]}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={c.glow} stopOpacity="0.9" /><Stop offset="0.5" stopColor={c.glow} stopOpacity="0.4" /><Stop offset="1" stopColor={c.glow} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="50%" cy="50%" rx="50%" ry="50%" fill={`url(#${id}-glow)`} />
        </Svg>
      </Reanimated.View>
      <View style={placed(f, W.x, W.y, W.width, W.height)}>
        <Reanimated.View style={[StyleSheet.absoluteFill, s.lit, pane]} />
        <View style={StyleSheet.absoluteFill}><WindowRoom /></View>
      </View>
    </>
  );
}

/** Coming straight from Send: the envelope is on its way over from the step before, with the ladybug on it. */
export type Arrival = Readonly<{
  /** The envelope, drawn over the land and behind the front hill until this scene's own takes its place. */
  mail: ReactNode;
  /** 1 as Send is pressed, 0 once the front hill and the words are in place; they start `drop` points lower. */
  up: SharedValue<number>; drop: number;
  /** This scene's own envelope and ladybug stand where the others landed. */
  onLanded: () => void;
}>;

export function JourneyScene({ state, width, height, ground, arrival, testID }: {
  state: JourneyState; width: number; height: number;
  /** The colour of the page under the scene. */
  ground: string; arrival?: Arrival; testID?: string;
}) {
  const reduce = useReduceMotion();
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const arrived = state === 'sent';
  const f = useMemo(() => frameFor(width, height), [height, width]);

  // Set once: a scene that is already standing never builds itself again.
  const [builds] = useState(!!arrival && state === 'sending');
  const [mail, setMail] = useState(builds && !reduce);
  const hills = useSharedValue(builds ? 0 : 1);
  const land = useSharedValue(builds ? 0 : 1);
  const up0 = useSharedValue(0);
  const up = arrival?.up ?? up0;
  const drop = arrival?.drop ?? 0;

  // The envelope and the ladybug are one piece, somewhere on the way from `from` to `to`.
  const home: Spot = state === 'sent' ? (reduce ? spot.studio : spot.near) : state === 'failed' ? spot.signpost : state === 'offline' ? spot.phone : builds || reduce ? spot.near : spot.phone;
  const from = useSharedValue<Spot>(home);
  const to = useSharedValue<Spot>(home);
  const way = useSharedValue(1);
  const arc = useSharedValue(0);
  const shown = useSharedValue(builds ? 0 : 1);
  const [mood, setMood] = useState<BugMood>(builds && !reduce ? 'fly' : 'idle');
  const [facing, setFacing] = useState<'left' | 'right'>('right');

  // The hand-over: a hand is out for the envelope as it comes, takes it, and the note is opened and read.
  const stand = useSharedValue(arrived && reduce ? 1 : 0);
  const held = useSharedValue(arrived && reduce ? 1 : 0);
  const take = useSharedValue(arrived && reduce ? 1 : 0);
  const read = useSharedValue(arrived && reduce ? 1 : 0);
  const look = useSharedValue(arrived && reduce ? -1 : 1);
  const lit = useSharedValue(arrived && reduce ? 1 : 0);
  const early = useSharedValue(state === 'offline' ? 1 : 0);
  const drift = useSharedValue(reduce ? 1 : 0);

  const before = useRef<JourneyState | null>(null);
  /** While the envelope from the step before is in the air, an answer waits for it to land. */
  const landing = useRef<{ waits: boolean; then: (() => void) | null }>({ waits: builds && !reduce, then: null });
  const onLanded = useRef(arrival?.onLanded);

  const at = useDerivedValue(() => {
    const u = way.value;
    const [a, b] = [from.value, to.value];
    const high = Math.sin(Math.PI * u) * arc.value;
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - high, size: a.size + (b.size - a.size) * u, high, lift: a.lift + (b.lift - a.lift) * u };
  });

  useEffect(() => {
    // The land comes up under the envelope as it crosses, and then the envelope is part of the land.
    if (!builds) return undefined;
    if (reduce) {
      const fade = fadeTiming(true);
      for (const value of [hills, land, shown]) value.value = withTiming(1, fade);
      return undefined;
    }
    hills.value = withSpring(1, { ...sendOff.hills, reduceMotion: NEVER });
    land.value = withDelay(sendOff.landAt, withSpring(1, { ...sendOff.land, reduceMotion: NEVER }));
    // This scene's own pieces show first, and a moment later the others go, so there is never a frame with neither.
    const ready = setTimeout(() => { shown.value = 1; }, sendOff.ms.goAt + sendOff.ms.go);
    const swap = setTimeout(() => {
      setMail(false);
      setMood('idle');
      onLanded.current?.();
      landing.current.waits = false;
      const { then } = landing.current;
      landing.current.then = null;
      then?.();
    }, sendOff.ms.goAt + sendOff.ms.go + sendOff.ms.swap);
    return () => { clearTimeout(ready); clearTimeout(swap); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the scene is first shown
  }, []);

  useEffect(() => {
    const last = before.current;
    before.current = state;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (wait: number, run: () => void) => { timers.push(setTimeout(run, wait)); };
    const stop = () => { landing.current.then = null; for (const timer of timers) clearTimeout(timer); };
    const fade = fadeTiming(reduce, ms.early);
    early.value = withTiming(state === 'offline' ? 1 : 0, fade);

    if (reduce) {
      // Calm version: they are simply in the new place, after one short fade.
      if (last !== null && last !== state) { shown.value = 0; shown.value = withTiming(1, fade); }
      cancelAnimation(way);
      from.value = home; to.value = home; way.value = 1;
      for (const value of [stand, held, take, read]) value.value = arrived ? 1 : 0;
      look.value = arrived ? -1 : 1;
      lit.value = withTiming(arrived ? 1 : 0, fade);
      setMood('idle');
      return stop;
    }

    /** Through the air as one piece, from wherever they are this moment. */
    const fly = (next: Spot, then: () => void, hurry?: number) => {
      const { x, y, size, high, lift } = at.value;
      const distance = Math.hypot(next.x - x, next.y - y);
      const time = hurry ?? ms.flightBase + ms.flightPer * Math.min(1, distance / 200);
      from.value = { x, y, size, lift };
      to.value = next;
      arc.value = (journey.arc.base + distance * journey.arc.per) * (high > 1 ? 0.4 : 1);
      way.value = 0;
      way.value = withTiming(1, tween(time, high > 1 ? Easing.out(Easing.quad) : Easing.bezier(0.42, 0.02, 0.4, 1)));
      if (Math.abs(next.x - x) > 24) setFacing(next.x > x ? 'right' : 'left');
      setMood('fly');
      later(time, () => { setMood('idle'); then(); });
    };
    /** Waiting is mostly still. Now and then it turns to look the other way. */
    const wait = (way2: 'left' | 'right') => later(ms.look, () => { setFacing(way2); wait(way2 === 'left' ? 'right' : 'left'); });
    const after = (run: () => void) => { if (landing.current.waits) landing.current.then = run; else run(); };
    const handOver = () => {
      haptic('success');
      held.value = 1;
      setMood('fly');
      stand.value = withTiming(1, tween(ms.down));
      later(ms.down, () => setMood('idle'));
      read.value = withDelay(ms.hold, withTiming(1, tween(ms.read)));
      look.value = withDelay(ms.hold, withTiming(-1, tween(ms.turn)));
      lit.value = withDelay(ms.hold, withTiming(1, tween(ms.light, Easing.out(Easing.quad))));
    };
    const deliver = () => {
      take.value = withTiming(1, tween(ms.hurry));
      fly(spot.studio, handOver, ms.hurry);
    };

    if (last === null) drift.value = withTiming(1, tween(ms.drift, Easing.out(Easing.quad)));
    if (last === 'sent') for (const [value, rest] of [[stand, 0], [held, 0], [take, 0], [read, 0], [lit, 0], [look, 1]] as const) value.value = withTiming(rest, tween(ms.turn));

    if (state === 'sending') {
      if (builds && last === null) after(() => wait('left'));
      else later(last === null ? ms.start : 0, () => fly(spot.near, () => wait('left')));
    } else if (state === 'sent') {
      // The answer is here, so they are too, almost at once.
      if (last === null) later(ms.start, deliver);
      else after(deliver);
    } else if (last !== null) {
      after(() => fly(home, () => setFacing('right')));
    }
    return stop;
    // Every shared value here is stable; only a new state or motion setting moves them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, reduce]);

  useEffect(() => () => { for (const value of [way, stand, drift, early, hills, land, read, lit]) cancelAnimation(value); }, [drift, early, hills, land, lit, read, stand, way]);

  /* ---- styles that follow the shared values ---- */

  const wide = K.width * f.scale;
  const tall = courierHeight(wide);
  const pieceStyle = useAnimatedStyle(() => {
    const { x, y, size } = at.value;
    return {
      opacity: shown.value,
      // Sized from its foot, which stands on the path.
      transform: [{ translateX: f.ox + x * f.scale - wide / 2 }, { translateY: f.oy + y * f.scale - tall + (tall * (1 - size)) / 2 }, { scale: size }],
    };
  });
  const shadowStyle = useAnimatedStyle(() => {
    const { x, y, size, high, lift } = at.value;
    const alone = stand.value;
    const far = Math.min(1, ((high + lift) * (1 - alone)) / 60);
    return {
      opacity: shown.value * (1 - far * 0.7),
      transform: [
        { translateX: f.ox + (x + journey.aside * alone) * f.scale - wide / 2 }, { translateY: f.oy + (y + high + lift) * f.scale - wide * K.shadow * 0.5 },
        { scale: size * (1 - far * 0.4) * (1 - alone * (1 - K.bug)) },
      ],
    };
  });
  const { top } = f;
  const sunRest = top + (100 - top) * 0.42;
  /** Behind the front hill, wherever that hill is as the scene begins: how far down the hills and the land start. */
  const low = (highest: number) => (sendOff.top.front - highest) * f.scale + drop;
  const [hillsLow, landLow] = [low(sendOff.top.hills), low(sendOff.top.land)];
  const sunFrom = { x: width - sendOff.sun.right - (f.ox + 202 * f.scale), y: sendOff.sun.top - (f.oy + sunRest * f.scale) };
  const sunStyle = useAnimatedStyle(() => {
    const far = reduce ? 0 : 1 - hills.value;
    return {
      opacity: reduce ? hills.value : Math.min(1, sendOff.sun.opacity + hills.value),
      transform: [
        { translateX: far * sunFrom.x }, { translateY: early.value * (112 - sunRest) * f.scale + far * sunFrom.y },
        { scale: (1 + early.value * 0.15) * (1 + far * (sendOff.sun.scale - 1)) },
      ],
    };
  });
  const dayStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, hills.value) }));
  const hillsStyle = useAnimatedStyle(() => ({ opacity: reduce ? hills.value : 1, transform: [{ translateY: reduce ? 0 : (1 - hills.value) * hillsLow }] }));
  const landStyle = useAnimatedStyle(() => ({ opacity: reduce ? land.value : 1, transform: [{ translateY: reduce ? 0 : (1 - land.value) * landLow }] }));
  const frontStyle = useAnimatedStyle(() => ({ transform: [{ translateY: up.value * drop }] }));
  const earlyStyle = useAnimatedStyle(() => ({ opacity: early.value }));
  const tintStyle = useAnimatedStyle(() => ({ opacity: early.value * journey.opacity.early }));
  const cloudOverPhone = useAnimatedStyle(() => ({ opacity: Math.min(1, early.value * 1.6), transform: [{ translateX: (early.value - 1) * 70 * f.scale }] }));
  const cloudOne = useAnimatedStyle(() => ({ opacity: Math.min(1, hills.value), transform: [{ translateX: (drift.value - 1) * 26 * f.scale }] }));
  const cloudTwo = useAnimatedStyle(() => ({ opacity: (1 - early.value) * Math.min(1, hills.value), transform: [{ translateX: (1 - drift.value) * 18 * f.scale }] }));

  const zero = useSharedValue(0);
  const toPath = useSharedValue(-1);
  const readerRaise = useDerivedValue(() => -(5 + take.value * 47 - read.value * 24));
  const readerBend = useDerivedValue(() => -(8 + take.value * 6 + read.value * 86));
  const readerBow = useDerivedValue(() => read.value * 11);
  const restRaise = useSharedValue(-6);
  const restBend = useSharedValue(-10);
  const size = { width, height };

  return (
    // The stage runs on below the scene while the words under it are still on their way up; after that they cover it.
    <View testID={testID} style={[s.noTouch, size]} {...still}>
      <View style={[s.stage, { width, height: height + drop }]}>
        {builds ? <View style={size}><GradientFill stops={report.sky.light} /></View> : null}
        <Reanimated.View style={[s.layer, size, dayStyle]}><Sky id={`${id}-day`} stops={[c.skyTop, c.skyMid, c.skyLow]} /></Reanimated.View>
        <Reanimated.View style={[s.layer, size, earlyStyle]}><Sky id={`${id}-early`} stops={[c.dawnTop, c.dawnMid, c.dawnLow]} /></Reanimated.View>
        <Reanimated.View style={[placed(f, 156, sunRest - 46, 92, 92), sunStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 92 92">
            <Circle cx={46} cy={46} r={42} fill={c.sunHalo} /><Circle cx={46} cy={46} r={25} fill={c.sun} stroke={c.cut} strokeWidth={1.6} />
          </Svg>
        </Reanimated.View>
        <Reanimated.View style={[placed(f, 266, sunRest - 20, 84, 44), cloudOne]}><Cloud /></Reanimated.View>
        <Reanimated.View style={[placed(f, 26, sunRest + 14, 66, 34), cloudTwo]}><Cloud /></Reanimated.View>

        <Reanimated.View style={[s.layer, size, hillsStyle]}><Hills f={f} width={width} height={height} /></Reanimated.View>
        <Reanimated.View style={[s.layer, size, landStyle]}>
          <Land f={f} width={width} height={height} />
          <LitWindow f={f} lit={lit} />
          <Adult f={f} x={journey.people.colleague.x} y={journey.people.colleague.y} look={COLLEAGUE} facing={look} raise={restRaise} bend={restBend} bow={zero} />
          <Adult f={f} x={journey.people.reader.x} y={journey.people.reader.y} look={READER} facing={toPath} raise={readerRaise} bend={readerBend} bow={readerBow}
            holds={<InHand f={f} held={held} read={read} />} />
          <Phone f={f} />
        </Reanimated.View>

        <Reanimated.View style={[s.layer, s.tint, size, tintStyle]} />
        <Reanimated.View style={[placed(f, 14, 96, 104, 54), cloudOverPhone]}><Cloud over /></Reanimated.View>

        <Reanimated.View style={[s.layer, { width: wide, height: wide * K.shadow }, shadowStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 100 16"><Ellipse cx={50} cy={8} rx={50} ry={7} fill={c.shade} opacity={journey.opacity.bugShadow} /></Svg>
        </Reanimated.View>
        {mail ? arrival?.mail : null}
        <Reanimated.View testID={testID ? `${testID}-ladybug` : undefined} style={[s.layer, { width: wide, height: tall }, pieceStyle]}>
          <Courier width={wide} mood={mood} facing={facing} gone={held} stand={stand} fall={(spot.studio.lift / spot.studio.size) * f.scale} aside={(journey.aside / spot.studio.size) * f.scale} />
        </Reanimated.View>

        <Reanimated.View style={[s.layer, size, frontStyle]}><FrontHill f={f} width={width} height={height} color={ground} /></Reanimated.View>
      </View>
    </View>
  );
}

/** The studio end of the same land, for the top of the list of notes: the light is on. */
export function StudioCorner({ width, height, ground }: { width: number; height: number; ground: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  // Kept to the right edge, and small enough to show the whole roof and leave the title its room.
  const f = useMemo<Frame>(() => {
    const scale = Math.min(1, height / 176);
    return { scale, ox: width - (box.width + 4) * scale, oy: height - 190 * scale };
  }, [height, width]);
  // The front hill belongs lower down the land; here it comes up to meet the list.
  const front = useMemo<Frame>(() => ({ ...f, oy: height - (box.height - 2) * f.scale }), [f, height]);
  const on = useSharedValue(1);
  return (
    <View style={[s.corner, { width, height }]} {...still}>
      <View style={StyleSheet.absoluteFill}><Sky id={`${id}-day`} stops={[c.skyTop, c.skyMid, c.skyLow]} /></View>
      <Hills f={f} width={width} height={height} />
      <Land f={f} width={width} height={height} />
      <LitWindow f={f} lit={on} />
      <FrontHill f={front} width={width} height={height} color={ground} />
    </View>
  );
}

const s = StyleSheet.create({
  stage: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  corner: { overflow: 'hidden', pointerEvents: 'none' },
  noTouch: { pointerEvents: 'none' },
  layer: { position: 'absolute', left: 0, top: 0 },
  tint: { backgroundColor: c.dawnTint },
  lit: { backgroundColor: c.glassLit },
});
