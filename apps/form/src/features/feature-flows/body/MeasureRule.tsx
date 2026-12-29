// The measuring rule. It lies level under a fixed brass mark and slides sideways under the finger, one tick to 0.1 of the
// unit. It follows the finger exactly, carries a flick a little way and always comes to rest on a tick, so the number can
// only be a real step. Minus and plus (hold to repeat) do the same one tick at a time, and assistive tech gets one
// adjustable control. The last saved number is marked on it.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useDialReady, useDialValue, type Dial } from './measureDial';
import { formatDay, formatValue, stepBy, unitName, UNIT_RANGE, type LengthUnit } from './measureModel';
import { measure } from './measure.tokens';
import { Num } from './MeasureNumber';
import { tone } from './tone.tokens';
import { W } from './ui';

const R = measure.rule, C = measure.color, S = measure.steps, M = measure.motion;
const PER_UNIT = 10;
const tenths = (value: number) => Math.round(value * PER_UNIT);
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
/** On web the page still scrolls up and down under a sideways slide, and the ends of the rule fade away. */
const web = Platform.OS === 'web' ? {
  touch: { touchAction: 'pan-y', cursor: 'grab', userSelect: 'none', outlineOffset: 2 } as unknown as ViewStyle, slide: { willChange: 'transform' } as unknown as ViewStyle,
  fade: { maskImage: `linear-gradient(90deg, transparent 0, #000 ${R.fade}%, #000 ${100 - R.fade}%, transparent 100%)` } as unknown as ViewStyle,
} : { touch: null, slide: null, fade: null };

export function MeasureRule({ dial, label, unit, prior, saved, rollKey, onTouch, testID }: {
  dial: Dial; label: string; unit: LengthUnit;
  /** The last number from an earlier day, and today's own if it is saved: both are marked on the rule. */
  prior: Readonly<{ value: number; day: string }> | null; saved: number | null;
  /** Changes when the dial was put on another number (another part or unit, or one that was typed): the rule glides to it. */ rollKey: string;
  /** The rule or one of its buttons was touched. */ onTouch: () => void; testID: string;
}) {
  const reduce = useReduceMotion(), value = useDialValue(dial), ready = useDialReady(dial), [low, high] = UNIT_RANGE[unit];
  const at = useSharedValue(dial.value() * PER_UNIT), room = useSharedValue(0);
  const [near, setNear] = useState(() => Math.round(dial.value()));
  const place = useRef(tenths(dial.value())), frame = useRef(0);
  const live = useRef({ low: 0, high: 0, reduce, onTouch }); live.current = { low: low * PER_UNIT, high: high * PER_UNIT, reduce, onTouch };

  const show = useCallback((steps: number) => { place.current = steps; setNear(Math.round(steps / PER_UNIT)); }, []);
  const stop = useCallback(() => { cancelAnimationFrame(frame.current); cancelAnimation(at); }, [at]);

  /** Moves the rule with the finger or a flick: the number follows on every whole step, with one tick each. */
  const slide = useCallback((steps: number) => {
    const kept = Math.min(live.current.high, Math.max(live.current.low, steps)), next = Math.round(kept) / PER_UNIT;
    at.value = kept; show(kept);
    if (next !== dial.value() || !dial.ready()) { haptic('selection'); dial.set(next); }
  }, [at, dial, show]);
  const settle = useCallback((steps: number) => { at.value = live.current.reduce ? steps : withSpring(steps, measure.spring.settle); show(steps); }, [at, show]);

  /** Settles on a tick, carrying `speed` (steps a millisecond) further first: a slow flick a little way, a fast one far. */
  const release = useCallback((speed: number) => {
    const from = place.current, { low: least, high: most, reduce: still } = live.current, fast = Math.min(1, Math.abs(speed) / M.fastFrom), carry = M.slowMs + (M.fastMs - M.slowMs) * fast;
    const target = Math.min(most, Math.max(least, Math.round(from + (still || Math.abs(speed) < M.flickFrom ? 0 : speed * carry))));
    if (still || Math.abs(target - from) < 1) { settle(target); return; }
    let began: number | null = null;
    frame.current = requestAnimationFrame(function tick(now: number) {
      began ??= now;
      const left = (from - target) * Math.exp(-(now - began) / carry);
      if (Math.abs(left) < M.rest) { slide(target); return; }
      slide(target + left); frame.current = requestAnimationFrame(tick);
    });
  }, [settle, slide]);

  /** Glides to where the dial already stands. */
  const glide = useCallback((from: number, ms: number) => {
    const to = tenths(dial.value());
    let began: number | null = null;
    frame.current = requestAnimationFrame(function tick(now: number) {
      began ??= now;
      const u = Math.min(1, (now - began) / ms), steps = u >= 1 ? to : from + (to - from) * (1 - (1 - u) ** 4);
      at.value = steps; show(steps);
      if (u < 1) frame.current = requestAnimationFrame(tick);
    });
  }, [at, dial, show]);
  // It comes to rest under the mark when the screen opens, which shows that it slides.
  useEffect(() => { if (!live.current.reduce) glide(tenths(dial.value()) - measure.openSteps, M.settleInMs); }, [dial, glide]);

  const lastRoll = useRef(rollKey);
  useEffect(() => {
    if (lastRoll.current === rollKey) return undefined;
    lastRoll.current = rollKey; stop();
    // From far away it only comes in over the last stretch.
    const to = tenths(dial.value()), from = Math.min(to + measure.rollFrom, Math.max(to - measure.rollFrom, place.current));
    if (reduce) { at.value = to; show(to); return undefined; }
    glide(from, M.rollMs);
    return () => cancelAnimationFrame(frame.current);
  }, [rollKey, reduce, at, dial, glide, show, stop]);
  useEffect(() => () => stop(), [stop]);

  const nudge = useCallback((steps: number, quiet?: boolean) => {
    stop(); live.current.onTouch();
    const next = stepBy(dial.value(), steps, unit);
    if (next === dial.value() && dial.ready()) return;
    if (!quiet) haptic('selection');
    dial.set(next); settle(tenths(next));
  }, [dial, settle, stop, unit]);

  const hold = useRef<{ from: number; moved: boolean; trail: { ms: number; x: number }[] }>({ from: 0, moved: false, trail: [] });
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderGrant: () => { stop(); live.current.onTouch(); place.current = at.value; hold.current = { from: at.value, moved: false, trail: [] }; },
    // Sliding the rule left brings larger numbers under the mark. Resting a finger on it sets nothing.
    onPanResponderMove: (event, gesture) => {
      const now = hold.current; now.trail.push({ ms: event.nativeEvent.timestamp, x: gesture.dx });
      if (!now.moved && Math.abs(gesture.dx) < R.step / 2) return;
      now.moved = true; slide(now.from - gesture.dx / R.step);
    },
    onPanResponderRelease: (event) => {
      const { moved, trail } = hold.current, end = event.nativeEvent.timestamp; if (!moved) { settle(tenths(dial.value())); return; }
      // The speed over the last moments. A finger that stopped before it let go did not flick.
      const recent = trail.filter((spot) => end - spot.ms <= M.flickOverMs), first = recent[0], last = recent.at(-1);
      release(first && last && last.ms > first.ms ? (first.x - last.x) / R.step / (last.ms - first.ms) : 0);
    },
    onPanResponderTerminate: () => { if (hold.current.moved) release(0); else settle(tenths(dial.value())); },
    onPanResponderTerminationRequest: () => false,
  }), [at, dial, release, settle, slide, stop]);
  const keys = {
    tabIndex: 0 as const,
    onKeyDown: (event: { key?: string; nativeEvent?: { key?: string }; preventDefault?: () => void }) => {
      const steps = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 } as Record<string, number>)[event.key ?? event.nativeEvent?.key ?? ''];
      if (steps) { event.preventDefault?.(); nudge(steps); }
    },
  };
  const slides = useAnimatedStyle(() => ({ transform: [{ translateX: -at.value * R.step }] }));
  const units: number[] = [];
  for (let whole = near - R.ahead; whole <= near + R.ahead; whole += 1) if (whole >= low && whole <= high) units.push(whole);
  return (
    <View style={s.row}>
      <StepButton icon="minus" sign={-1} label={`Decrease ${label} by 0.1`} testID={`${testID}-minus`} onStep={nudge} />
      <View testID={testID} onLayout={(event) => { room.value = event.nativeEvent.layout.width / 2; }} style={[s.rule, web.touch]} {...responder.panHandlers} {...keys}
        accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityHint="Swipe up or down to change by 0.1"
        accessibilityValue={{ min: low, max: high, now: value, text: ready || prior ? `${formatValue(value)} ${unitName(unit)}${ready ? '' : ', from last time'}` : 'No number yet' }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(event) => nudge(event.nativeEvent.actionName === 'increment' ? 1 : -1)}>
        <View style={[s.window, web.fade]} {...hidden}>
          <Reanimated.View style={[s.strip, web.slide, slides]}>
            {units.map((whole) => <Printed key={whole} whole={whole} first={whole === low} last={whole === high} />)}
          </Reanimated.View>
        </View>
        <View style={s.window} {...hidden}>
          <Reanimated.View style={[s.strip, web.slide, slides]}>
            {units.map((whole) => <Whole key={whole} whole={whole} at={at} room={room} />)}
            {prior && Math.abs(prior.value - near) <= R.ahead ? <Mark key={`p${prior.day}`} step={tenths(prior.value)} text={formatDay(prior.day)} testID={`${testID}-prior`} /> : null}
            {saved !== null && Math.abs(saved - near) <= R.ahead ? <Mark key={`s${saved}`} step={tenths(saved)} /> : null}
          </Reanimated.View>
        </View>
        <View style={s.needle} {...hidden} />
      </View>
      <StepButton icon="plus" sign={1} label={`Increase ${label} by 0.1`} testID={`${testID}-plus`} onStep={nudge} />
    </View>
  );
}

const HALF = R.step * (PER_UNIT / 2);
/** One whole number and the ticks around it, drawn once at its own place on the rule. */
const Printed = memo(function Printed({ whole, first, last }: { whole: number; first: boolean; last: boolean }) {
  const { minor, major } = useMemo(() => {
    let small = '', big = '';
    for (let step = -4; step <= 5; step += 1) {
      if ((first && step < 0) || (last && step > 0)) continue;
      const line = `M ${HALF + step * R.step} ${R.tickTop} v ${step === 0 ? R.major : step === 5 ? R.half : R.minor} `;
      if (step === 0) big += line; else small += line;
    }
    return { minor: small, major: big };
  }, [first, last]);
  return (
    <View style={[s.printed, { left: whole * PER_UNIT * R.step - HALF }]}>
      <Svg width={HALF * 2 + 2} height={R.tickTop + R.major + 2}>
        <Path d={minor} stroke={C.soft} strokeWidth={R.tickWidth} strokeLinecap="round" />
        <Path d={major} stroke={C.cream} strokeWidth={R.majorWidth} strokeLinecap="round" />
      </Svg>
    </View>
  );
});
/** The number under a whole tick. It is there while it fits whole beside the buttons, and never half faded. */
const Whole = memo(function Whole({ whole, at, room }: { whole: number; at: SharedValue<number>; room: SharedValue<number> }) {
  const inside = useDerivedValue(() => (room.value - R.numberIn >= Math.abs(whole * PER_UNIT - at.value) * R.step ? 1 : 0)), reduce = useReduceMotion();
  const fits = useAnimatedStyle(() => ({ opacity: reduce ? inside.value : withTiming(inside.value, { duration: tone.motion.quickMs }) }));
  return <Reanimated.View style={[s.whole, { left: whole * PER_UNIT * R.step - R.numberBox / 2 }, fits]}><Num kind="label" ink="cream" cap={R.numberCap} center value={String(whole)} /></Reanimated.View>;
});

/** A saved number: a stronger tick with its day above it. Today's grows into place when it is saved. */
function Mark({ step, text, testID }: { step: number; text?: string; testID?: string }) {
  const reduce = useReduceMotion(), today = !text, grown = useSharedValue(reduce || !today ? 1 : 0);
  useEffect(() => { if (!reduce && today) grown.value = withDelay(120, withTiming(1, { duration: M.markMs })); }, [grown, reduce, today]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleY: grown.value }] }));
  return (
    <View testID={testID} style={[s.mark, { left: step * R.step - R.markBox / 2 }]}>
      {text ? <W kind="label" ink="soft" cap={R.numberCap} center numberOfLines={1}>{text}</W> : null}
      <Reanimated.View style={[s.tick, today ? s.tickToday : null, grow]} />
    </View>
  );
}

/** One 0.1 step a press. Held down it keeps stepping, faster the longer it is held, until you let go. */
function StepButton({ icon, sign, label, onStep, testID }: { icon: 'minus' | 'plus'; sign: 1 | -1; label: string; onStep: (steps: number, quiet?: boolean) => void; testID: string }) {
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null), step = useRef(onStep); step.current = onStep;
  const stop = () => { if (repeat.current) clearInterval(repeat.current); repeat.current = null; };
  useEffect(() => stop, []);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={() => step.current(sign)} delayLongPress={S.repeatDelay} onPressOut={stop}
      onLongPress={() => {
        const began = Date.now(); let gone = 0, count = 0; stop();
        // How far it should be by now, so that a slow phone keeps the same pace.
        repeat.current = setInterval(() => {
          const held = (Date.now() - began) / 1000, gathers = Math.min(held, (S.most - S.rate) / S.faster), due = Math.floor(S.rate * gathers + (S.faster * gathers * gathers) / 2 + S.most * (held - gathers));
          if (due > gone) { count += 1; step.current(sign * (due - gone), count > S.hapticRepeats); gone = due; }
        }, S.repeatEvery);
      }}
      style={({ pressed }) => [s.step, pressed && s.stepPressed]}>
      <Icon name={icon} size={measure.space.s24} color={C.cream} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: measure.space.s8 },
  rule: { flex: 1, minWidth: 0, height: R.height, borderRadius: measure.space.s12 },
  window: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' } as ViewStyle,
  strip: { position: 'absolute', left: R.middle, top: 0, width: 0, height: R.height },
  printed: { position: 'absolute', top: 0, width: HALF * 2 + 2, alignItems: 'center' },
  whole: { position: 'absolute', width: R.numberBox, top: R.numberTop },
  mark: { position: 'absolute', top: 0, width: R.markBox, height: R.tickTop + R.markLength, alignItems: 'center' },
  tick: { position: 'absolute', left: (R.markBox - R.mark) / 2, top: R.tickTop, width: R.mark, height: R.markLength, borderRadius: R.mark, backgroundColor: C.sage, transformOrigin: 'top' },
  tickToday: { backgroundColor: C.brass },
  needle: { position: 'absolute', left: R.middle, marginLeft: -R.needle / 2, top: R.needleTop, width: R.needle, height: R.needleLength, borderRadius: R.needle, backgroundColor: C.brass, pointerEvents: 'none' },
  step: { width: S.size, height: S.size, borderRadius: measure.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: C.raised, borderWidth: measure.hair, borderColor: C.faint },
  stepPressed: { backgroundColor: C.raisedPressed },
});
