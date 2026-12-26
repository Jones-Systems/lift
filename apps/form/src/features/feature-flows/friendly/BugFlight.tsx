// One ladybug that travels between places on a screen. Mount it once, last, as an absolute layer over the screen, and change
// `place`; it finds its own way there. It never takes touches.
//
// It flies as a beetle does: the shell opens, it lifts off steeply, crosses in one quick shallow curve and sets down on its legs.
// A flight is one clock (`progress`) along a curve worked out when the place changes. The curve starts from wherever the
// ladybug is and keeps its speed, so a new place given in mid-air bends the path instead of restarting it.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { fadeTiming, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { bug } from './bug-tokens';
import { Ladybug, LADYBUG_RATIO, type BugMood } from './Ladybug';

/** Where its feet land, in the coordinates of the layer's parent. `size` is the ladybug's width there. */
export type BugPlace = Readonly<{ x: number; y: number; size: number; facing?: 'left' | 'right' }>;
export type BugFlightProps = {
  /** Null hides it (it flies off, up and to the right). */
  place: BugPlace | null;
  /** How it travels to a new place: an arc through the air, or along the ground. Default fly. */
  travel?: 'fly' | 'walk';
  /** Mood while it stays put. */
  resting?: BugMood;
  carrying?: boolean;
  /** Vertical scroll offset of the content the place belongs to, when that content scrolls. */
  scrollY?: SharedValue<number>;
  /** Called once each time it lands. */
  onLand?: () => void;
  /** The ground under a walk: the feet's y at a given x. Without it a walk is a straight line. */
  ground?: (x: number) => number;
  /**
   * How high it may fly: no part of it rises above this y in the layer (for example the bottom of a heading), however far
   * it has to go. A lower ceiling makes a flatter arc. Only a place that is itself higher takes it above.
   */
  ceiling?: number;
  testID?: string;
};

type Spot = { x: number; y: number; size: number };
type Going = 'rest' | 'fly' | 'walk' | 'gone';
/** A cubic curve, plus the sizes at its ends. */
type Route = { from: Spot; to: Spot; c1: Point; c2: Point; ground?: readonly number[] };
type Point = { x: number; y: number };

/** A place that moves less than this is the layout settling, not somewhere new to go. */
const NUDGE = 3;
/** While a screen is still finding its measurements, the same goes for the ground under it. */
const SETTLE_MS = 400;
/** It opens its shell before its feet leave the ground. */
const OPEN_MS = 90;
/** The legs come down over the last moment of a flight and are ready when it touches. */
const LEGS_MS = 170;
/** From its feet to the tip of its open shell, in ladybug widths. */
const FLYING_HEIGHT = 0.92;
const ARC_SAMPLES = 16;
const GROUND_SAMPLES = 24;

const curve = (a: number, b: number, c: number, d: number, p: number) => {
  'worklet';
  const q = 1 - p;
  return q * q * q * a + 3 * q * q * p * b + 3 * q * p * p * c + p * p * p * d;
};
const slope = (a: number, b: number, c: number, d: number, p: number) => {
  'worklet';
  const q = 1 - p;
  return 3 * q * q * (b - a) + 6 * q * p * (c - b) + 3 * p * p * (d - c);
};

/** The ground's height part way along a walk, read between the samples taken when it set off. */
function groundAt(samples: readonly number[], p: number): number {
  'worklet';
  const at = Math.max(0, Math.min(1, p)) * (samples.length - 1);
  const i = Math.min(samples.length - 2, Math.floor(at));
  return samples[i] + (samples[i + 1] - samples[i]) * (at - i);
}

/** A shallow curve: a little higher the longer the way, and it always comes down onto the place from above. */
function flightRoute(from: Spot, to: Spot, speed: Point | null, leaving: boolean, ceiling: number): Route {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  const rise = Math.min(84, 16 + distance * 0.19);
  const top = Math.min(from.y, to.y) - rise;
  // Already in the air: carry on the way it was going. Otherwise rise off the ground, leaning the way it will go.
  const c1 = speed ? { x: from.x + speed.x, y: from.y + speed.y }
    : leaving ? { x: from.x + dx * 0.16, y: from.y + dy * 0.34 }
      : { x: from.x + dx * 0.12, y: from.y + (top - from.y) * (dy < 0 ? 0.72 : 1.25) };
  // A long way down is a glide, not a drop, so it starts to come over the place well before it is above it.
  const c2 = leaving ? { x: from.x + dx * 0.6, y: from.y + dy * 0.52 } : { x: to.x - dx * 0.16, y: to.y - Math.max(rise * 1.15, dy * 0.52) };
  // Under a low ceiling the whole arc is pressed flatter, by as much as it needs: never cut off, and never below a straight glide.
  const higher = Math.min(from.y, to.y);
  const pressed = (y: number, bow: number) => (y < higher ? higher - (higher - y) * bow : y);
  const clears = (bow: number) => {
    for (let i = 1; i < ARC_SAMPLES; i += 1) {
      const p = i / ARC_SAMPLES;
      const y = curve(from.y, pressed(c1.y, bow), pressed(c2.y, bow), to.y, p);
      if (y < higher && y - (from.size + (to.size - from.size) * p) * FLYING_HEIGHT < ceiling) return false;
    }
    return true;
  };
  let bow = 1;
  while (bow > 0 && !clears(bow)) bow = Math.max(0, bow - 0.04);
  // The flatter it comes in, the longer its run-up, or it would hang in the air over its place.
  const runUp = leaving ? 0 : dx * 0.26 * (1 - bow);
  return { from, to, c1: { x: c1.x, y: pressed(c1.y, bow) }, c2: { x: c2.x - runUp, y: pressed(c2.y, bow) } };
}

function flightMs(distance: number): number {
  return Math.round(Math.min(900, Math.max(450, 390 + distance * 0.72)));
}

export function BugFlight({ place, travel = 'fly', resting = 'idle', carrying, scrollY, onLand, ground, ceiling = bug.ceiling, testID }: BugFlightProps) {
  const reduceMotion = useReduceMotion();
  const env = useFlowEnv();
  const layer = useRef({ width: env.width, height: env.height });
  const [going, setGoing] = useState<Going>(place ? 'rest' : 'gone');
  const [facing, setFacing] = useState<'left' | 'right'>(place?.facing ?? 'right');
  /** Where it is heading or standing, kept outside state so a new place can be compared with it at once. */
  const target = useRef<BugPlace | null>(place);
  /** How it is moving right now, if it is. */
  const moving = useRef<'fly' | 'walk' | null>(null);
  const flight = useRef(0);
  const [opened] = useState(() => ({ current: Date.now() }));
  const landed = useRef(onLand);
  useEffect(() => { landed.current = onLand; }, [onLand]);

  const [drawn] = useState(() => Math.max(bug.drawSize, place?.size ?? 0));
  /** Its lines keep the weight that suits the first place it is seen at. */
  const [seenAt] = useState(() => place?.size);
  const start: Spot = place ? { x: place.x, y: place.y, size: place.size } : { x: 0, y: 0, size: drawn };
  const route = useSharedValue<Route>({ from: start, to: start, c1: start, c2: start });
  const progress = useSharedValue(1);
  /** 1 while it is in the air: how far the nose follows the path. */
  const air = useSharedValue(0);
  const side = useSharedValue(facing === 'left' ? -1 : 1);
  const legsDown = useSharedValue(0);
  const shown = useSharedValue(place ? 1 : 0);

  const arrive = (id: number, face: 'left' | 'right' | undefined, gone: boolean) => {
    if (flight.current !== id) return;
    moving.current = null;
    if (gone) { setGoing('gone'); return; }
    setGoing('rest');
    if (face) { setFacing(face); side.value = face === 'left' ? -1 : 1; }
    landed.current?.();
  };

  const placed = place !== null;
  const px = place?.x ?? 0;
  const py = place?.y ?? 0;
  const psize = place?.size ?? 0;
  const pfacing = place?.facing;
  useEffect(() => {
    const before = target.current;
    const next: BugPlace | null = placed ? { x: px, y: py, size: psize, facing: pfacing } : null;
    target.current = next;
    if (!next && !before) return;
    if (next && before && next.x === before.x && next.y === before.y && next.size === before.size) {
      if (pfacing && !moving.current) { setFacing(pfacing); side.value = pfacing === 'left' ? -1 : 1; }
      return;
    }
    if (next && before && Math.abs(next.x - before.x) < NUDGE && Math.abs(next.size - before.size) < NUDGE) {
      const shift = next.y - before.y;
      const onFoot = moving.current !== 'fly' && (travel === 'walk' || Date.now() - opened.current < SETTLE_MS);
      if (Math.abs(shift) < NUDGE || onFoot) {
        // The layout settled, or the ground it stands on moved: it goes along, path and all, without setting off.
        const now = route.value;
        const lift = <P extends Point>(at: P): P => ({ ...at, x: at.x, y: at.y + shift });
        route.value = {
          from: onFoot ? lift(now.from) : now.from, c1: onFoot ? lift(now.c1) : now.c1,
          c2: lift(now.c2), to: { x: next.x, y: next.y, size: next.size }, ground: now.ground?.map((y) => y + shift),
        };
        return;
      }
    }

    const id = flight.current += 1;
    const { width } = layer.current;
    const p = progress.value;
    const r = route.value;
    // The highest its feet may go for a given width, in the path's own coordinates.
    const top = ceiling + (scrollY ? scrollY.value : 0);
    const under = (y: number, size: number) => Math.max(y, top + size * FLYING_HEIGHT);
    const now: Spot = before || moving.current ? {
      x: curve(r.from.x, r.c1.x, r.c2.x, r.to.x, p),
      y: r.ground ? groundAt(r.ground, p) : curve(r.from.y, r.c1.y, r.c2.y, r.to.y, p),
      size: r.from.size + (r.to.size - r.from.size) * p,
    } : { x: width + (next?.size ?? 0), y: under((next?.y ?? 0) - width * 0.42, next?.size ?? 0), size: next?.size ?? 0 };
    const to: Spot = next ?? { x: Math.max(width + now.size, now.x + width * 0.5), y: Math.min(now.y, under(now.y - width * 0.72, now.size)), size: now.size * 0.7 };
    const distance = Math.hypot(to.x - now.x, to.y - now.y);

    if (reduceMotion) {
      // Calm version: it fades out here and in there.
      cancelAnimation(progress);
      const move = () => {
        if (flight.current !== id) return;
        route.value = { from: to, to, c1: to, c2: to };
        progress.value = 1;
        air.value = 0;
        if (next) shown.value = withTiming(1, fadeTiming(true));
        setGoing(next ? 'rest' : 'gone');
        arrive(id, next?.facing, !next);
      };
      shown.value = before ? withTiming(0, fadeTiming(true), () => { scheduleOnRN(move); }) : withTiming(0, { duration: 0 }, () => { scheduleOnRN(move); });
      return;
    }

    const wasFlying = moving.current === 'fly';
    const walking = travel === 'walk' && !!next && !!before && !wasFlying;
    moving.current = walking ? 'walk' : 'fly';
    const right = to.x - now.x > 1 ? true : to.x - now.x < -1 ? false : facing === 'right';
    shown.value = 1;
    setFacing(right ? 'right' : 'left');
    side.value = right ? 1 : -1;

    if (walking) {
      const middle = (t: number) => ({ x: now.x + (to.x - now.x) * t, y: now.y + (to.y - now.y) * t });
      // The ground's shape, held to where the feet are now and where they will stop.
      const lead = ground ? now.y - ground(now.x) : 0;
      const trail = ground ? to.y - ground(to.x) : 0;
      const samples = ground ? Array.from({ length: GROUND_SAMPLES + 1 }, (_, i) => {
        const part = i / GROUND_SAMPLES;
        return ground(now.x + (to.x - now.x) * part) + lead + (trail - lead) * part;
      }) : undefined;
      route.value = { from: now, to, c1: middle(1 / 3), c2: middle(2 / 3), ground: samples };
      progress.value = 0;
      air.value = 0;
      setGoing('walk');
      progress.value = withTiming(1, timingConfig(Math.min(1300, Math.max(450, distance * 7.5)), false, Easing.bezier(0.35, 0.15, 0.65, 0.92)), (finished) => {
        if (finished) scheduleOnRN(arrive, id, next?.facing, false);
      });
      return;
    }

    const duration = flightMs(distance);
    let speed: Point | null = null;
    if (wasFlying && p < 1) {
      speed = { x: slope(r.from.x, r.c1.x, r.c2.x, r.to.x, p) / 3 * 0.6, y: slope(r.from.y, r.c1.y, r.c2.y, r.to.y, p) / 3 * 0.6 };
    }
    const airborne = wasFlying || !before;
    cancelAnimation(progress);
    route.value = flightRoute(now, to, speed, !next, top);
    progress.value = 0;
    setGoing('fly');
    const wait = airborne ? 0 : OPEN_MS;
    const ease = !next ? Easing.bezier(0.45, 0.05, 0.85, 0.7) : airborne ? Easing.bezier(0.25, 0.4, 0.45, 0.9) : Easing.bezier(0.42, 0.05, 0.45, 0.9);
    air.value = withDelay(wait, withTiming(1, timingConfig(160, false)));
    const tucked = withTiming(0, timingConfig(90, false));
    legsDown.value = next ? withSequence(tucked, withDelay(duration - 90 - LEGS_MS, withTiming(1, timingConfig(LEGS_MS - 20, false)))) : tucked;
    progress.value = withDelay(wait, withTiming(1, timingConfig(duration - wait, false, ease), (finished) => {
      if (!finished) return;
      scheduleOnRN(arrive, id, next?.facing, !next);
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a flight starts only when the place itself changes
  }, [placed, px, py, psize, pfacing, reduceMotion]);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0) layer.current = { width, height };
  };

  const height = drawn * LADYBUG_RATIO;
  const travelStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const { from, to, c1, c2, ground: samples } = route.value;
    const x = curve(from.x, c1.x, c2.x, to.x, p);
    const y = samples ? groundAt(samples, p) : curve(from.y, c1.y, c2.y, to.y, p);
    const vx = Math.abs(slope(from.x, c1.x, c2.x, to.x, p));
    const vy = slope(from.y, c1.y, c2.y, to.y, p);
    // The nose follows the path, softly: up as it climbs, down as it comes in, level again at the very end.
    const level = Math.min(1, (1 - p) * 5);
    const inAir = Math.max(-20, Math.min(9, Math.atan2(vy, vx + 80) * 24 - 5)) * air.value;
    const step = 1 / GROUND_SAMPLES;
    // On foot it leans with the slope instead.
    const underfoot = samples && vx > 1 ? Math.atan2(groundAt(samples, p + step) - groundAt(samples, p - step), vx * step * 2) * 57.3 : 0;
    const tilt = (samples ? underfoot : inAir) * level;
    return {
      opacity: shown.value,
      transform: [
        { translateX: x - drawn / 2 },
        { translateY: y - height - (scrollY ? scrollY.value : 0) },
        // Sizes from the feet, so it always stands on its place.
        { translateY: height / 2 },
        { scale: (from.size + (to.size - from.size) * p) / drawn },
        { translateY: -height / 2 },
        { rotate: `${tilt * side.value}deg` },
      ],
    };
  });

  return (
    <View testID={testID} pointerEvents="none" onLayout={onLayout} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {going === 'gone' ? null : (
        <Reanimated.View style={[{ position: 'absolute', left: 0, top: 0, width: drawn, height }, travelStyle]}>
          <Ladybug size={drawn} mood={going === 'rest' ? resting : going} carrying={carrying} facing={facing} legsDown={legsDown} seenAt={seenAt} />
        </Reanimated.View>
      )}
    </View>
  );
}
