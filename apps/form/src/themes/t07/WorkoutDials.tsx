// The numbers of the set being done, huge, each with a rocker: up for more, down for less, held to keep going.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { EXERCISES, loadText, numberText, repsText } from '../core/library';
import type { SessionItem, SessionSet } from '../core/model';
import { focusRing, Glyph, keyboardFocus, Roll, springOf, Txt, useCalm } from './kit';
import { c, fade, sp, type Hue } from './tokens';

type Change = (field: 'reps' | 'kg', direction: 1 | -1) => void;

export function Dials({ item, set, tone, large, onChange }: { item: SessionItem; set: SessionSet; tone: Hue; large: boolean; onChange: Change }) {
  const exercise = EXERCISES[item.exerciseId];
  const unit = repsText(item.exerciseId, set.reps).split(' ')[1];
  const load = loadText(item.exerciseId, set.kg);
  return (
    <View style={[s.dials, large && s.stack]}>
      <Dial value={String(set.reps)} unit={unit} spoken={repsText(item.exerciseId, set.reps)} what={exercise.unit} tone={tone} least={set.reps <= 1} onChange={(d) => onChange('reps', d)} />
      <Dial wide value={set.kg > 0 ? numberText(set.kg) : null} unit={set.kg > 0 ? load.slice(load.indexOf(' ') + 1) : load} spoken={load} what="weight" tone={tone} least={set.kg <= 0} onChange={(d) => onChange('kg', d)} />
    </View>
  );
}

/** No number means bodyweight: the word takes its place. */
function Dial({ value, unit, spoken, what, tone, least, wide, onChange }: {
  value: string | null; unit: string; spoken: string; what: string; tone: Hue; least: boolean; wide?: boolean; onChange: (direction: 1 | -1) => void;
}) {
  const { width } = useWindowDimensions();
  const slim = width < 350;
  return (
    <View style={[s.dial, wide && s.dialWide]}>
      <View style={[s.figure, slim && s.slim]} accessible accessibilityLabel={spoken}>
        {value === null ? <Txt role={width < 380 ? 'strong' : 'lead'} color={tone.on} align="center">{unit}</Txt> : (
          <>
            <Roll role={slim || value.length > 2 ? 'number' : 'giant'} text={value} color={tone.on} label={spoken} />
            <Txt role="lead" color={tone.on}>{unit}</Txt>
          </>
        )}
      </View>
      <Rocker what={what} now={spoken} least={least} onChange={onChange} />
    </View>
  );
}

const HOLD_MS = 380;
const REPEAT_MS = 110;

/** One round-ended key that rocks toward the end you press. */
function Rocker({ what, now, least, onChange }: { what: string; now: string; least: boolean; onChange: (direction: 1 | -1) => void }) {
  const calm = useCalm();
  const lean = useSharedValue(0);
  const [focused, setFocused] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  // A held key keeps calling the newest handler, whose value has moved on since the press began.
  const change = useRef(onChange);
  change.current = onChange;
  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; };
  useEffect(() => stop, []);
  const rock = useAnimatedStyle(() => ({ transform: [{ translateY: -lean.value * 5 }, { rotate: `${lean.value * 5}deg` }, { scaleX: 1 + Math.abs(lean.value) * 0.05 }] }));
  const key = (direction: 1 | -1) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${direction > 0 ? 'More' : what === 'weight' ? 'Less' : 'Fewer'} ${what}, now ${now}`} disabled={direction < 0 && least}
      accessibilityState={{ disabled: direction < 0 && least }} delayLongPress={HOLD_MS} onPress={() => onChange(direction)}
      onLongPress={() => { stop(); change.current(direction); timer.current = setInterval(() => change.current(direction), REPEAT_MS); }}
      onPressIn={() => { lean.value = calm ? 0 : withTiming(direction, { duration: 60, reduceMotion: ReduceMotion.Never }); }}
      onPressOut={() => { stop(); lean.value = calm ? 0 : withSpring(0, springOf('bounce')); }}
      onFocus={(e) => setFocused(keyboardFocus(e) ? direction : 0)} onBlur={() => setFocused(0)}
      style={({ pressed }) => [s.key, direction > 0 ? s.keyUp : s.keyLow, pressed && s.keyDown, focused === direction && [focusRing, s.keyFront]]}>
      <View style={direction < 0 && least ? s.keyOff : null}><Glyph name={direction > 0 ? 'plus' : 'minus'} size={28} color={c.ink} weight={3.4} /></View>
    </Pressable>
  );
  return <Reanimated.View style={[s.rocker, rock]}>{key(1)}{key(-1)}</Reanimated.View>;
}

const s = StyleSheet.create({
  dials: { flexDirection: 'row', gap: sp[8] },
  stack: { flexDirection: 'column' },
  dial: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp[4], minHeight: sp[112] },
  dialWide: { flexGrow: 1 },
  figure: { flexGrow: 1, minWidth: sp[88], alignItems: 'center' },
  slim: { minWidth: sp[60] },
  rocker: { width: sp[60] },
  key: { height: sp[56], alignItems: 'center', justifyContent: 'center', backgroundColor: c.white },
  keyUp: { borderTopLeftRadius: sp[30], borderTopRightRadius: sp[30] },
  keyLow: { borderBottomLeftRadius: sp[30], borderBottomRightRadius: sp[30] },
  keyFront: { zIndex: 1 },
  keyDown: { backgroundColor: c.mistDeep },
  keyOff: { opacity: fade.ghost },
});
