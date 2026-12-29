// The measuring rule. It lies level under a fixed brass mark and slides sideways under the finger, one tick to 0.1 of the
// unit. It follows the finger exactly, carries a flick a little way and always comes to rest on a tick, so the number can
// only be a real step. Minus and plus (hold to repeat) do the same one tick at a time, and assistive tech gets one
// adjustable control. The last saved number is marked on it.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useDialValue, type Dial } from './measureDial';
import { formatDay, formatValue, stepBy, unitName, UNIT_RANGE, type LengthUnit } from './measureModel';
import { measure } from './measure.tokens';
import { Num } from './MeasureNumber';
import { W } from './ui';

const R = measure.rule, C = measure.color, S = measure.steps, M = measure.motion;
const PER_UNIT = 10;
const tenths = (value: number) => Math.round(value * PER_UNIT);
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
/** On web the page still scrolls up and down under a sideways slide, and the ends of the rule fade away. */
const web = Platform.OS === 'web' ? {
  touch: { touchAction: 'pan-y', cursor: 'grab', userSelect: 'none', outlineOffset: 2 } as unknown as ViewStyle, slide: { willChange: 'transform' } as unknown as ViewStyle,
  fade: { maskImage: `linear-gradient(90deg, transparent 3%, #000 ${R.fade}%, #000 ${100 - R.fade}%, transparent 97%)` } as unknown as ViewStyle,
} : { touch: null, slide: null, fade: null };

export function MeasureRule({ dial, label, unit, prior, saved, rollKey, testID }: {
  dial: Dial; label: string; unit: LengthUnit;
  /** The last number from an earlier day, and today's own if it is saved: both are marked on the rule. */
  prior: Readonly<{ value: number; day: string }> | null; saved: number | null;
  /** Changes when the dial was aimed at another number (another part or unit): the rule glides to it. */ rollKey: string; testID: string;
}) {
  const reduce = useReduceMotion(), value = useDialValue(dial), [low, high] = UNIT_RANGE[unit];
  const at = useSharedValue(dial.value() * PER_UNIT);
  const [near, setNear] = useState(() => Math.round(dial.value()));
  const place = useRef(tenths(dial.value())), frame = useRef(0);
  const live = useRef({ low: 0, high: 0, reduce }); live.current = { low: low * PER_UNIT, high: high * PER_UNIT, reduce };

  const show = useCallback((steps: number) => { place.current = steps; setNear(Math.round(steps / PER_UNIT)); }, []);
  const stop = useCallback(() => { cancelAnimationFrame(frame.current); cancelAnimation(at); }, [at]);

  /** Moves the rule with the finger or a flick: the number follows on every whole step, with one tick each. */
  const slide = useCallback((steps: number) => {
    const kept = Math.min(live.current.high, Math.max(live.current.low, steps)), next = Math.round(kept) / PER_UNIT;
    at.value = kept; show(kept);
    if (next !== dial.value() || next !== dial.shown()) { haptic('selection'); dial.set(next); }
  }, [at, dial, show]);

  /** Settles on a tick, carrying `speed` (steps a millisecond) a little further first. */
  const release = useCallback((speed: number) => {
    const from = place.current, { low: least, high: most, reduce: still } = live.current;
    const target = Math.min(most, Math.max(least, Math.round(from + (still || Math.abs(speed) < M.flickFrom ? 0 : speed * M.decayMs))));
    if (still || Math.abs(target - from) < 1) { at.value = still ? target : withSpring(target, measure.spring.settle); show(target); return; }
    let began: number | null = null;
    frame.current = requestAnimationFrame(function tick(now: number) {
      began ??= now;
      const left = (from - target) * Math.exp(-(now - began) / M.decayMs);
      if (Math.abs(left) < M.rest) { slide(target); return; }
      slide(target + left); frame.current = requestAnimationFrame(tick);
    });
  }, [at, show, slide]);

  /** Glides to the number that is already set as the one to save; only the rule and the big number travel. */
  const glide = useCallback((from: number, ms: number) => {
    const to = tenths(dial.value());
    let began: number | null = null;
    frame.current = requestAnimationFrame(function tick(now: number) {
      began ??= now;
      const u = Math.min(1, (now - began) / ms), steps = u >= 1 ? to : from + (to - from) * (1 - (1 - u) ** 4);
      at.value = steps; show(steps); dial.show(Math.round(steps) / PER_UNIT);
      if (u < 1) frame.current = requestAnimationFrame(tick);
    });
  }, [at, dial, show]);
  // It comes to rest under the mark when the screen opens, which shows that it slides.
  useEffect(() => { if (!live.current.reduce) glide(tenths(dial.value()) - measure.openSteps, M.settleInMs); }, [dial, glide]);

  // Another part or unit: glide to its number. The value to save is already set; only the rule and the big number travel.
  const lastRoll = useRef(rollKey);
  useEffect(() => {
    if (lastRoll.current === rollKey) return undefined;
    lastRoll.current = rollKey; stop();
    const to = tenths(dial.value()), from = place.current;
    if (reduce) { at.value = to; show(to); dial.show(dial.value()); return undefined; }
    glide(from, M.rollMs);
    return () => cancelAnimationFrame(frame.current);
  }, [rollKey, reduce, at, dial, glide, show, stop]);
  useEffect(() => () => stop(), [stop]);

  const nudge = useCallback((steps: number, quiet?: boolean) => {
    stop();
    const next = stepBy(dial.value(), steps, unit), to = tenths(next);
    if (next === dial.value() && next === dial.shown()) return;
    if (!quiet) haptic('selection');
    dial.set(next);
    at.value = live.current.reduce ? to : withSpring(to, measure.spring.settle); show(to);
  }, [at, dial, show, stop, unit]);

  const origin = useRef(0);
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderGrant: () => { stop(); origin.current = at.value; place.current = at.value; dial.set(Math.round(at.value) / PER_UNIT); },
    // Sliding the rule left brings larger numbers under the mark.
    onPanResponderMove: (_event, gesture) => slide(origin.current - gesture.dx / R.step),
    onPanResponderRelease: (_event, gesture) => release(-gesture.vx / R.step),
    onPanResponderTerminate: () => release(0),
    onPanResponderTerminationRequest: () => false,
  }), [at, dial, release, slide, stop]);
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
      <StepButton icon="minus" label={`Decrease ${label} by 0.1`} testID={`${testID}-minus`} onStep={(quiet) => nudge(-1, quiet)} />
      <View testID={testID} style={[s.rule, web.touch]} {...responder.panHandlers} {...keys}
        accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityHint="Swipe up or down to change by 0.1"
        accessibilityValue={{ min: low, max: high, now: value, text: `${formatValue(value)} ${unitName(unit)}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(event) => nudge(event.nativeEvent.actionName === 'increment' ? 1 : -1)}>
        <View style={[s.window, web.fade]} {...hidden}>
          <Reanimated.View style={[s.strip, web.slide, slides]}>
            {units.map((whole) => <Printed key={whole} whole={whole} first={whole === low} last={whole === high} />)}
            {prior && Math.abs(prior.value - near) <= R.ahead ? <Mark key={`p${prior.day}`} step={tenths(prior.value)} text={formatDay(prior.day)} testID={`${testID}-prior`} /> : null}
            {saved !== null && Math.abs(saved - near) <= R.ahead ? <Mark key={`s${saved}`} step={tenths(saved)} /> : null}
          </Reanimated.View>
        </View>
        <View style={s.needle} {...hidden} />
      </View>
      <StepButton icon="plus" label={`Increase ${label} by 0.1`} testID={`${testID}-plus`} onStep={(quiet) => nudge(1, quiet)} />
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
        <Path d={minor} stroke={C.soft} strokeWidth={R.tickWidth} strokeLinecap="round" opacity={R.tickOpacity} />
        <Path d={major} stroke={C.cream} strokeWidth={R.majorWidth} strokeLinecap="round" />
      </Svg>
      <Num kind="label" ink="cream" cap={R.numberCap} center value={String(whole)} style={s.number} />
    </View>
  );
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

/** One 0.1 step a press; holding it down keeps stepping until you let go. */
function StepButton({ icon, label, onStep, testID }: { icon: 'minus' | 'plus'; label: string; onStep: (quiet?: boolean) => void; testID: string }) {
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null), step = useRef(onStep); step.current = onStep;
  const stop = () => { if (repeat.current) clearInterval(repeat.current); repeat.current = null; };
  useEffect(() => stop, []);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={() => step.current()} delayLongPress={S.repeatDelay} onPressOut={stop}
      onLongPress={() => { let count = 0; stop(); repeat.current = setInterval(() => { count += 1; step.current(count > S.hapticRepeats); }, S.repeatEvery); }}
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
  number: { position: 'absolute', left: HALF - R.numberBox / 2, width: R.numberBox, top: R.numberTop },
  mark: { position: 'absolute', top: 0, width: R.markBox, height: R.tickTop + R.markLength, alignItems: 'center' },
  tick: { position: 'absolute', left: (R.markBox - R.mark) / 2, top: R.tickTop, width: R.mark, height: R.markLength, borderRadius: R.mark, backgroundColor: C.sage, transformOrigin: 'top' },
  tickToday: { backgroundColor: C.brass },
  needle: { position: 'absolute', left: R.middle, marginLeft: -R.needle / 2, top: R.needleTop, width: R.needle, height: R.needleLength, borderRadius: R.needle, backgroundColor: C.brass, pointerEvents: 'none' },
  step: { width: S.size, height: S.size, borderRadius: measure.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: C.raised, borderWidth: measure.hair, borderColor: C.faint },
  stepPressed: { backgroundColor: C.raisedPressed },
});
