// The word-size control: one fat wedge that thickens the way the words grow, a round button at each end and a thumb to
// drag between four stops. Dragging changes the words while the thumb is still moving; the words are the example.
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Say, useLook } from '../look';
import type { Answers } from '../model';
import { Glyph } from '../parts';
import { SIZE_STEPS, type SizeStep } from '../tokens';
import { slide as S } from './scenetokens';

const LAST: SizeStep = 3;
const NAMES = ['Big', 'Bigger', 'Very big', 'As big as they go'] as const;
const clampStep = (n: number) => Math.min(LAST, Math.max(0, n)) as SizeStep;

export function SizeSlider({ a, set, width }: { a: Answers; set: (patch: Partial<Answers>) => void; width: number }) {
  const { c, still, light } = useLook();
  const size = a.size;
  const half = S.thumb[LAST] / 2;
  const gap = (width - S.button - S.small - S.big - S.reach * 2 - half * 2) / LAST;
  const pos = useSharedValue(size * gap);
  const press = useSharedValue(0);
  useEffect(() => { pos.value = still ? size * gap : withSpring(size * gap, S.spring); }, [gap, pos, size, still]);

  const gesture = useMemo(() => {
    const choose = (n: number) => set({ size: clampStep(n) });
    const stopAt = (x: number) => { 'worklet'; return Math.min(LAST, Math.max(0, Math.round((x - half) / gap))); };
    const pan = Gesture.Pan().activeOffsetX([-3, 3])
      .onBegin(() => { press.value = withSpring(1, S.spring); })
      .onUpdate((e) => {
        const before = Math.round(pos.value / gap);
        pos.value = Math.min(LAST * gap, Math.max(0, e.x - half));
        const now = stopAt(e.x);
        if (now !== before) runOnJS(choose)(now);
      })
      .onEnd((e) => { const now = stopAt(e.x); pos.value = withSpring(now * gap, S.spring); runOnJS(choose)(now); })
      .onFinalize(() => { press.value = withSpring(0, S.spring); });
    const tap = Gesture.Tap().onEnd((e) => { runOnJS(choose)(stopAt(e.x)); });
    return Gesture.Exclusive(pan, tap);
  }, [gap, half, pos, press, set]);

  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: pos.value }, { scale: 1 + press.value * S.press }] }));
  const mid = S.height / 2;
  const line = c.edgeWidth || (light === 'evening' ? S.stroke : 0);
  const thin = S.small - line / 2;
  const thick = S.big - line / 2;
  const wedge = `M${S.small} ${mid - thin} L${width - S.big} ${mid - thick} A${thick} ${thick} 0 0 1 ${width - S.big} ${mid + thick} L${S.small} ${mid + thin} A${thin} ${thin} 0 0 1 ${S.small} ${mid - thin} Z`;
  const box = S.thumb[size];
  return (
    <View style={[s.row, { width, height: S.height }]}>
      <View style={s.under}>
        <Svg width={width} height={S.height}><Path d={wedge} fill={light === 'evening' ? c.page.cream : c.tile} stroke={line ? c.edge : 'none'} strokeWidth={line} /></Svg>
      </View>
      <End glyph="minus" label="Smaller words" testID="ets-smaller" onPress={() => set({ size: clampStep(size - 1) })} off={size === 0} />
      <GestureDetector gesture={gesture}>
        <View testID="ets-size" accessible accessibilityRole="adjustable" accessibilityLabel="Word size" style={s.track}
          accessibilityValue={{ min: 0, max: LAST, now: size, text: NAMES[size] }}
          accessibilityActions={[{ name: 'increment', label: 'Bigger words' }, { name: 'decrement', label: 'Smaller words' }]}
          onAccessibilityAction={(e) => set({ size: clampStep(size + (e.nativeEvent.actionName === 'increment' ? 1 : -1)) })}>
          {SIZE_STEPS.map((n) => (
            <View key={n} style={[s.dot, { left: half + n * gap - S.dot[n] / 2, top: mid - S.dot[n] / 2, width: S.dot[n], height: S.dot[n], borderRadius: S.dot[n] / 2, borderColor: c.soft, backgroundColor: n < size ? c.soft : 'transparent' }]} />
          ))}
          <Reanimated.View style={[s.thumb, { left: half - box / 2, top: mid - box / 2, width: box, height: box, borderRadius: box / 2, backgroundColor: c.action }, thumb]}>
            <Say role="title" color={c.onAction} style={{ fontSize: S.letter[size], lineHeight: S.letter[size] * S.leading }}>A</Say>
          </Reanimated.View>
        </View>
      </GestureDetector>
      <End glyph="plus" label="Bigger words" testID="ets-bigger" onPress={() => set({ size: clampStep(size + 1) })} off={size === LAST} />
    </View>
  );
}

function End({ glyph, label, testID, onPress, off }: { glyph: 'minus' | 'plus'; label: string; testID: string; onPress: () => void; off: boolean }) {
  const { c, light } = useLook();
  const back = light === 'evening' ? c.page.mint : light === 'clear' ? c.chosen : c.page.sun;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} onPress={onPress}
      style={({ pressed }) => [s.end, { backgroundColor: off ? 'transparent' : back, borderColor: c.edge, borderWidth: off ? 0 : c.edgeWidth, transform: [{ scale: pressed ? 0.9 : 1 }] }]}>
      <Glyph name={glyph} size={S.glyph} color={off ? c.soft : c.ink} weight={off ? 2 : 3.2} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: S.small - S.button / 2, paddingRight: S.big - S.button / 2 },
  under: { position: 'absolute', left: 0, top: 0 },
  track: { flex: 1, height: S.height, marginHorizontal: S.reach },
  end: { width: S.button, height: S.button, borderRadius: S.button / 2, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', borderWidth: S.stroke },
  thumb: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
