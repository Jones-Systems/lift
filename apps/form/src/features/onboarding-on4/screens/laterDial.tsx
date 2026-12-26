// A number you slide rather than type: drag the ruler, tap a button for one step, or keep a button pressed to run.
// The change happens on the first touch; the ruler's movement only follows it.
import { useEffect, useMemo, useRef } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from '../../shared/icons';
import { easy, round, shadow, sp, white } from '../tokens';
import { useUi } from '../ui';
import { late } from './later.tokens';

const MAJOR = 5, TICKS = 61;
export type DialProps = { id: string; name: string; spoken: string; value: number | null; start: number; min: number; max: number; jump?: number; onChange: (value: number) => void };

export function Dial({ id, name, spoken, value, start, min, max, jump = 1, onChange }: DialProps) {
  const ui = useUi();
  const now = value ?? start;
  const latest = useRef({ now, unset: value === null, onChange });
  latest.current = { now, unset: value === null, onChange };
  const at = useSharedValue(now);
  const dragging = useRef(false);
  const from = useRef(now);

  useEffect(() => { if (!dragging.current) at.value = ui.reduce ? now : withSpring(now, { stiffness: 260, damping: 26, mass: 1, reduceMotion: ReduceMotion.Never }); }, [now, ui.reduce, at]);
  // The first touch on an empty dial only shows where it starts.
  const move = (by: number) => { const l = latest.current; const to = l.unset ? l.now : Math.min(max, Math.max(min, l.now + by)); if (l.unset || to !== l.now) l.onChange(to); latest.current = { ...l, now: to, unset: false }; };
  const slide = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { dragging.current = true; from.current = latest.current.now; },
    onPanResponderMove: (_, g) => {
      const raw = Math.min(max, Math.max(min, from.current - g.dx / late.tick));
      at.value = raw;
      const to = Math.round(raw);
      if (to !== latest.current.now || latest.current.unset) { latest.current.onChange(to); latest.current = { ...latest.current, now: to, unset: false }; }
    },
    onPanResponderRelease: () => { dragging.current = false; at.value = withSpring(latest.current.now, { stiffness: 300, damping: 27, mass: 1, reduceMotion: ReduceMotion.Never }); },
    onPanResponderTerminate: () => { dragging.current = false; at.value = latest.current.now; },
  }), [at, max, min]);

  // The marks repeat every five, so a short strip is enough for any number.
  const strip = useAnimatedStyle(() => ({ transform: [{ translateX: -(at.value - Math.floor(at.value / MAJOR) * MAJOR) * late.tick }] }));
  const half = Math.floor(TICKS / 2);
  const span = (TICKS - 1) * late.tick;
  const marks = Array.from({ length: TICKS }, (_, i) => { const big = (i - half) % MAJOR === 0; const x = i * late.tick + 2; return `M${x} ${big ? 4 : 11}V${late.ruler - (big ? 4 : 11)}`; }).join('');
  return (
    <View style={[s.dial, { borderColor: ui.ink, borderWidth: ui.easier ? easy.edge : 0 }]}>
      <Hold label={`Lower ${name}`} icon="minus" onStep={() => move(-jump)} testID={`on4-${id}-less`} />
      <View {...slide.panHandlers} style={s.window} testID={`on4-${id}-ruler`} accessible accessibilityRole="adjustable" accessibilityLabel={name} accessibilityValue={{ min, max, now: value ?? undefined, text: spoken }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => move(e.nativeEvent.actionName === 'increment' ? jump : -jump)}>
        <Reanimated.View pointerEvents="none" style={[s.strip, { width: span + 4, marginLeft: -(span + 4) / 2, opacity: value === null ? late.quietOpacity : 1 }, strip]}>
          <Svg width={span + 4} height={late.ruler}><Path d={marks} stroke={ui.ink} strokeWidth={ui.easier ? 3 : 2} strokeLinecap="round" /></Svg>
        </Reanimated.View>
        <View pointerEvents="none" style={[s.needle, { backgroundColor: ui.action }]} />
      </View>
      <Hold label={`Raise ${name}`} icon="plus" onStep={() => move(jump)} testID={`on4-${id}-more`} />
    </View>
  );
}

/** One step on a tap; after a moment's hold it runs, faster the longer it is held. */
function Hold({ label, icon, onStep, testID }: { label: string; icon: 'minus' | 'plus'; onStep: () => void; testID: string }) {
  const ui = useUi();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const step = useRef(onStep);
  step.current = onStep;
  const press = useSharedValue(0);
  const stop = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; if (!ui.reduce) press.value = withSpring(0, { stiffness: 420, damping: 32, mass: 1, reduceMotion: ReduceMotion.Never }); };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const run = (gap: number) => { step.current(); timer.current = setTimeout(() => run(Math.max(36, gap * 0.93)), gap); };
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: 1 - press.value * 0.1 }] }));
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Keep pressing to go faster" onPress={() => step.current()} onLongPress={() => run(120)} delayLongPress={320}
      onPressIn={() => { if (!ui.reduce) press.value = withTiming(1, { duration: 70, reduceMotion: ReduceMotion.Never }); }} onPressOut={stop}>
      <Reanimated.View style={[s.knob, { backgroundColor: ui.action }, motion]}><Icon name={icon} color={white} /></Reanimated.View>
    </Pressable>
  );
}
const s = StyleSheet.create({
  dial: { flexDirection: 'row', alignItems: 'center', backgroundColor: white, borderRadius: round.pill, padding: sp.s4, boxShadow: shadow.low },
  knob: { width: late.dial - sp.s8, height: late.dial - sp.s8, borderRadius: late.dial / 2, alignItems: 'center', justifyContent: 'center' },
  window: { flex: 1, marginHorizontal: sp.s8, height: late.dial - sp.s8, overflow: 'hidden', justifyContent: 'center', cursor: 'pointer' },
  strip: { position: 'absolute', left: late.half }, needle: { alignSelf: 'center', width: late.needle, height: late.ruler + sp.s8, borderRadius: late.needle },
});
