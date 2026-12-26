// The big tape. It hangs in a shallow arc under a fixed needle and slides under your finger, one tick to 0.1 of the
// unit. It follows the finger exactly, carries a flick a little way, and always comes to rest on a tick, so the number
// can only be a real step. Minus and plus (hold to repeat) do the same one tick at a time, and assistive tech gets one
// adjustable control. The last saved value is marked on the tape itself.
// Only the tape's own turn is animated: ticks are drawn once per whole number and carried round, so sliding stays light.
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T } from '../kit';
import { useDialValue, type Dial } from './measureDial';
import { formatValue, stepBy, unitName, UNIT_RANGE, type LengthUnit } from './measureModel';
import { measure } from './measure.tokens';
import type { Pt } from './motion';

const P = measure.tape;
const C = measure.color;
const ANGLE = P.step / P.radius;
const DEGREES = (ANGLE * 180) / Math.PI;
const PER_UNIT = 10;
const tenths = (value: number) => Math.round(value * PER_UNIT);
const n = (value: number) => Math.round(value * 100) / 100;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
/** Lets the page scroll up and down under a sideways slide on a touch browser; compositing keeps the turn smooth. */
const web = { touch: { touchAction: 'pan-y' } as ViewStyle, turn: { willChange: 'transform' } as unknown as ViewStyle };

/** The arc's shape at a given width: how far the ends rise, how tall the control is, and its left end for the loose tape. */
export function tapeShape(width: number, compact: boolean) {
  const thickness = compact ? P.thicknessCompact : P.thickness;
  const rise = P.radius - Math.sqrt(P.radius ** 2 - (width / 2) ** 2);
  const top = P.needleTop + rise * 0.35;
  const height = Math.ceil(top + thickness);
  const middle = top - P.radius;
  const mid = P.radius + thickness / 2;
  // The part that slides stops where the tape bends up into its loose end.
  const join = compact ? P.joinCompact : P.join;
  const angle = Math.asin((width / 2 - join) / mid);
  return {
    thickness, rise, height,
    /** The tick edge under the needle. */
    top,
    /** Centre of the circle the tape hangs on. */
    centre: [width / 2, middle] as Pt,
    /** The angle of that bend, how far it cuts in from the left, and the tape's middle and direction there. */
    angle, cut: join + Math.sin(angle) * thickness * 0.5,
    left: { at: [width / 2 - Math.sin(angle) * mid, middle + Math.cos(angle) * mid] as Pt, way: [Math.cos(angle), Math.sin(angle)] as Pt, width: thickness },
  };
}

export type TapeHandle = { nudge: (steps: number, quiet?: boolean) => void };

export function TapeScrubber({ at, dial, label, unit, prior, width, compact, handle, rollKey, testID }: {
  /** The tape's position in steps. Whole numbers are ticks. The loose end on the figure slides with it. */
  at: SharedValue<number>;
  dial: Dial; label: string; unit: LengthUnit; prior: number | null; width: number; compact: boolean;
  /** Filled with the control's own stepper, for the minus and plus buttons beside it. */
  handle: { current: TapeHandle | null };
  /** Changes when the dial was aimed at another number (another part or unit): the tape rolls over to it. */
  rollKey: string; testID: string;
}) {
  const reduce = useReduceMotion();
  const value = useDialValue(dial);
  const [low, high] = UNIT_RANGE[unit];
  const [near, setNear] = useState(() => Math.round(dial.value()));
  const place = useRef(tenths(dial.value()));
  const frame = useRef(0);
  const live = useRef({ low: low * PER_UNIT, high: high * PER_UNIT, reduce });
  live.current = { low: low * PER_UNIT, high: high * PER_UNIT, reduce };

  const show = useCallback((steps: number) => {
    place.current = steps;
    setNear(Math.round(steps / PER_UNIT));
  }, []);
  const stop = useCallback(() => { cancelAnimationFrame(frame.current); cancelAnimation(at); }, [at]);

  /** Moves the tape with the finger or a flick: the number follows on every whole step, with one tick each. */
  const slide = useCallback((steps: number) => {
    const kept = Math.min(live.current.high, Math.max(live.current.low, steps));
    at.value = kept;
    show(kept);
    const next = Math.round(kept) / PER_UNIT;
    if (next !== dial.value() || next !== dial.shown()) { haptic('selection'); dial.set(next); }
  }, [at, dial, show]);

  /** Settles on a tick, carrying `speed` (steps a millisecond) a little further first. */
  const release = useCallback((speed: number) => {
    const from = place.current;
    const { low: least, high: most, reduce: still } = live.current;
    const carry = still || Math.abs(speed) < measure.roll.flickFrom ? 0 : speed * measure.roll.decayMs;
    const target = Math.min(most, Math.max(least, Math.round(from + carry)));
    if (still || Math.abs(target - from) < 1) {
      at.value = still ? target : withSpring(target, measure.settle);
      show(target);
      return;
    }
    let startedAt: number | null = null;
    frame.current = requestAnimationFrame(function tick(now: number) {
      startedAt ??= now;
      const left = (from - target) * Math.exp(-(now - startedAt) / measure.roll.decayMs);
      if (Math.abs(left) < measure.roll.restSteps * 10) {
        slide(target);
        return;
      }
      slide(target + left);
      frame.current = requestAnimationFrame(tick);
    });
  }, [at, show, slide]);

  // Another part or unit: roll to its number. The value to save is already set; only the tape and the big number travel.
  const lastRoll = useRef(rollKey);
  useEffect(() => {
    if (lastRoll.current === rollKey) return undefined;
    lastRoll.current = rollKey;
    stop();
    const to = tenths(dial.value());
    const from = place.current;
    if (reduce) { at.value = to; show(to); dial.show(dial.value()); return undefined; }
    let startedAt: number | null = null;
    frame.current = requestAnimationFrame(function tick(now: number) {
      startedAt ??= now;
      const u = Math.min(1, (now - startedAt) / measure.roll.glideMs);
      const eased = 1 - (1 - u) ** 4;
      const steps = u >= 1 ? to : from + (to - from) * eased;
      at.value = steps;
      show(steps);
      dial.show(Math.round(steps) / PER_UNIT);
      if (u < 1) frame.current = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame.current);
  }, [rollKey, reduce, at, dial, show, stop]);
  useEffect(() => () => stop(), [stop]);

  const nudge = useCallback((steps: number, quiet?: boolean) => {
    stop();
    const next = stepBy(dial.value(), steps, unit);
    if (next === dial.value() && next === dial.shown()) return;
    if (!quiet) haptic('selection');
    dial.set(next);
    const to = tenths(next);
    at.value = live.current.reduce ? to : withSpring(to, measure.settle);
    show(to);
  }, [at, dial, show, stop, unit]);
  handle.current = { nudge };

  const origin = useRef(0);
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderGrant: () => { stop(); origin.current = at.value; place.current = at.value; dial.set(Math.round(at.value) / PER_UNIT); },
    // Sliding the tape left brings larger numbers under the needle.
    onPanResponderMove: (_event, gesture) => slide(origin.current - gesture.dx / P.step),
    onPanResponderRelease: (_event, gesture) => release(-gesture.vx / P.step),
    onPanResponderTerminate: () => release(0),
    onPanResponderTerminationRequest: () => false,
  }), [at, dial, release, slide, stop]);

  const shape = tapeShape(width, compact);
  const keys = {
    tabIndex: 0 as const,
    onKeyDown: (event: { key?: string; nativeEvent?: { key?: string }; preventDefault?: () => void }) => {
      const steps = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 } as Record<string, number>)[event.key ?? event.nativeEvent?.key ?? ''];
      if (!steps) return;
      event.preventDefault?.();
      nudge(steps);
    },
  };
  return (
    <View testID={testID} style={[s.tape, web.touch, { width, height: shape.height }]} {...responder.panHandlers} {...keys}
      accessible accessibilityRole="adjustable" accessibilityLabel={label}
      accessibilityValue={{ min: low, max: high, now: value, text: `${formatValue(value)} ${unitName(unit)}` }}
      accessibilityHint="Swipe up or down to change by 0.1"
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => nudge(event.nativeEvent.actionName === 'increment' ? 1 : -1)}>
      <Strip width={width} compact={compact} />
      <Wheel at={at} near={near} low={low} high={high} prior={prior} width={width} compact={compact} testID={testID} />
      <Needle width={width} compact={compact} />
    </View>
  );
}

/** The tape itself: one curved length of yellow, with a fine line along its plain edge. It never moves; what is printed on it does. */
const Strip = memo(function Strip({ width, compact }: { width: number; compact: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const { centre: [cx, cy], thickness, height, angle } = tapeShape(width, compact);
  const edge = P.edgeWidth;
  const arc = (r: number, sweep: 0 | 1) => {
    const x = width / 2 + thickness;
    const y = cy + Math.sqrt(r * r - x * x);
    return { from: sweep ? cx - x : cx + x, to: sweep ? cx + x : cx - x, y, r };
  };
  const top = arc(P.radius, 1);
  const bottom = arc(P.radius + thickness, 0);
  // It starts square across the tape at the bend, a hair under the loose end that is drawn up to the same line.
  const start = angle + P.overlap / P.radius;
  const from = (r: number) => `${n(cx - Math.sin(start) * r)} ${n(cy + Math.cos(start) * r)}`;
  const upper = `M ${from(top.r)} A ${top.r} ${top.r} 0 0 0 ${n(top.to)} ${n(top.y)}`;
  const lower = `A ${bottom.r} ${bottom.r} 0 0 1 ${from(bottom.r)}`;
  const sector = `${upper} L ${n(bottom.from)} ${n(bottom.y)} ${lower} Z`;
  const edges = `${upper} M ${n(bottom.from)} ${n(bottom.y)} ${lower}`;
  const plain = arc(P.radius + thickness * (1 - P.ruleInset), 0);
  const rule = `M ${n(plain.from)} ${n(plain.y)} A ${plain.r} ${plain.r} 0 0 1 ${from(plain.r)}`;
  return (
    <View style={s.layer} {...hidden}>
      <Svg width={width} height={height + edge}>
        <Defs>
          <LinearGradient id={`${id}-shade`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset={0.74} stopColor={C.shade} stopOpacity={0} />
            <Stop offset={1} stopColor={C.shade} stopOpacity={P.shadeEdge} />
          </LinearGradient>
          <RadialGradient id={`${id}-lens`} cx={cx} cy={cy + P.radius + thickness * 0.45} r={P.lens * 1.5} fx={cx} fy={cy + P.radius + thickness * 0.45} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor={C.lens} stopOpacity={P.lensOpacity} />
            <Stop offset={1} stopColor={C.lens} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Path d={sector} fill={C.tape} />
        <Path d={rule} fill="none" stroke={C.tapeInk} strokeWidth={P.ruleWidth} opacity={P.ruleOpacity} />
        <Path d={edges} fill="none" stroke={C.cutEdge} strokeWidth={edge} />
        <Path d={sector} fill={`url(#${id}-shade)`} />
        <Rect x={0} y={0} width={width} height={height} fill={`url(#${id}-lens)`} />
      </Svg>
    </View>
  );
});

/** Everything printed on the tape. One turn about the arc's centre carries the lot. */
const Wheel = memo(function Wheel({ at, near, low, high, prior, width, compact, testID }: {
  at: SharedValue<number>; near: number; low: number; high: number; prior: number | null; width: number; compact: boolean; testID: string;
}) {
  const { centre: [cx, cy], cut, height } = tapeShape(width, compact);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${at.value * DEGREES}deg` }] }));
  const units: number[] = [];
  for (let unit = near - P.ahead; unit <= near + P.ahead; unit += 1) if (unit >= low && unit <= high) units.push(unit);
  const priorNear = prior !== null && Math.abs(prior - near) <= P.ahead;
  return (
    <View style={[s.window, { left: cut, width: width - cut, height }]} {...hidden}>
      <Reanimated.View style={[s.hub, web.turn, { left: cx - cut, top: cy }, turn]}>
        {units.map((unit) => <Printed key={unit} unit={unit} first={unit === low} last={unit === high} at={at} compact={compact} bend={(cx - cut) / P.step} />)}
        {priorNear && prior !== null ? <LastMark step={tenths(prior)} testID={`${testID}-prior`} /> : null}
      </Reanimated.View>
    </View>
  );
});

const HALF_WIDTH = P.step * (PER_UNIT / 2 + 1);

/** One whole number and the ticks around it, drawn once at its own place on the circle. */
const Printed = memo(function Printed({ unit, first, last, at, compact, bend }: {
  unit: number; first: boolean; last: boolean; at: SharedValue<number>; compact: boolean;
  /** How many steps left of the needle the tape bends away. */
  bend: number;
}) {
  const paths = useMemo(() => {
    let minor = '';
    let major = '';
    for (let step = -5; step < 5; step += 1) {
      if ((first && step < 0) || (last && step > 0)) continue;
      const angle = step * ANGLE;
      const reach = step === 0 ? P.major : step === -5 ? P.half : P.minor;
      const line = `M ${n(HALF_WIDTH + Math.sin(angle) * P.radius)} ${n(Math.cos(angle) * P.radius - P.radius + 4)} `
        + `L ${n(HALF_WIDTH + Math.sin(angle) * (P.radius + reach))} ${n(Math.cos(angle) * (P.radius + reach) - P.radius + 4)} `;
      if (step === 0) major += line; else minor += line;
    }
    return { minor, major };
  }, [first, last]);
  const step = unit * PER_UNIT;
  const grow = useAnimatedStyle(() => {
    const u = Math.max(0, 1 - Math.abs(at.value - step) / P.numberReach);
    // A number fades out just before the bend instead of being cut in half by it.
    const room = (step - at.value + bend - 1.5) / P.numberFade;
    return { opacity: Math.min(1, Math.max(0, room)), transform: [{ scale: 1 + (P.numberNear - 1) * u * u * (3 - 2 * u) }] };
  });
  return (
    <View style={[s.hub, { transform: [{ rotate: `${-step * DEGREES}deg` }] }]}>
      <View style={s.ticks}>
        <Svg width={HALF_WIDTH * 2} height={P.major + 8}>
          <Path d={paths.minor} stroke={C.tapeInk} strokeWidth={P.tickWidth} strokeLinecap="butt" fill="none" />
          <Path d={paths.major} stroke={C.tapeInk} strokeWidth={P.majorWidth} strokeLinecap="butt" fill="none" />
        </Svg>
      </View>
      <Reanimated.View style={[s.number, compact && s.numberCompact, grow]}>
        <T role="bodyStrong" fixed style={s.numberText}>{unit}</T>
      </Reanimated.View>
    </View>
  );
});

/** The last saved value: a small paper tag standing on its tick, clear of the numbers. */
function LastMark({ step, testID }: { step: number; testID: string }) {
  return (
    <View testID={testID} style={[s.hub, { transform: [{ rotate: `${-step * DEGREES}deg` }] }]}>
      <View style={s.last}>
        <T role="caption" fixed style={s.lastText}>last</T>
      </View>
      <View style={s.lastPin} />
    </View>
  );
}

const Needle = memo(function Needle({ width, compact }: { width: number; compact: boolean }) {
  const { top } = tapeShape(width, compact);
  const head = P.needleHead;
  const x = head + P.needleEdge;
  const boxTop = top - P.needleTop;
  const tip = P.needleTop + P.needleLength;
  // A slim index pin with its point on the tick being read.
  const pin = `M ${x} ${tip} C ${x - head * 0.34} ${tip * 0.62} ${x - head} ${tip * 0.42} ${x - head} ${head + P.needleEdge} `
    + `A ${head} ${head} 0 1 1 ${x + head} ${head + P.needleEdge} C ${x + head} ${tip * 0.42} ${x + head * 0.34} ${tip * 0.62} ${x} ${tip} Z`;
  return (
    <View style={[s.needle, { left: width / 2 - x, top: boxTop }]} {...hidden}>
      <Svg width={x * 2} height={tip + P.needleEdge * 2}>
        <Path d={pin} fill={C.needle} stroke={C.needleEdge} strokeWidth={P.needleEdge} strokeLinejoin="round" />
      </Svg>
    </View>
  );
});

const s = StyleSheet.create({
  tape: { overflow: 'hidden', cursor: 'pointer', userSelect: 'none' },
  layer: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
  window: { position: 'absolute', top: 0, overflow: 'hidden', pointerEvents: 'none' },
  hub: { position: 'absolute', width: 0, height: 0, pointerEvents: 'none' },
  ticks: { position: 'absolute', left: -HALF_WIDTH, top: P.radius - 4 },
  number: { position: 'absolute', left: -P.numberBox / 2, width: P.numberBox, top: P.radius + P.numberTop, alignItems: 'center' },
  numberCompact: { top: P.radius + P.numberTopCompact },
  numberText: { color: C.tapeInk, fontVariant: ['tabular-nums'] },
  last: {
    position: 'absolute', left: -P.lastBox / 2, width: P.lastBox, top: P.radius - P.lastHeight - P.lastLift, height: P.lastHeight, borderRadius: P.lastHeight / 2,
    alignItems: 'center', justifyContent: 'center', backgroundColor: C.cutEdge, boxShadow: measure.shadow.knob,
  },
  lastText: { color: C.tapeInk, fontSize: P.lastText, lineHeight: P.lastHeight },
  lastPin: { position: 'absolute', left: -P.majorWidth / 2, width: P.majorWidth, top: P.radius - P.lastLift, height: P.lastLift + P.major, backgroundColor: C.needle },
  needle: { position: 'absolute', pointerEvents: 'none' },
});
