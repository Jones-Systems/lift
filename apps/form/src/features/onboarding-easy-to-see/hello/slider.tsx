// The word-size control: a fine scale that thickens the way the words grow, a button at each end and a marker to drag
// between four stops. Dragging changes the words while the thumb is still moving; the words are the example.
import { useCallback, useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { selectionHaptic } from '../../shared/ui';
import { Say, useLook } from '../look';
import type { Answers } from '../model';
import { Glyph } from '../parts';
import { SIZE_STEPS, type SizeStep } from '../tokens';
import { slide as S, slideColors } from './scenetokens';

const LAST: SizeStep = 3;
const NAMES = ['Big', 'Bigger', 'Very big', 'As big as they go'] as const;
const clampStep = (n: number) => Math.min(LAST, Math.max(0, n)) as SizeStep;

export function SizeSlider({ a, set, width }: { a: Answers; set: (patch: Partial<Answers>) => void; width: number }) {
  const { c, still, light } = useLook();
  const size = a.size;
  // On narrow phones the marker slims down so the four stops stay apart.
  const track = width - S.button * 2 - S.reach * 2 - S.side * 2;
  const slim = (track - S.thumb[LAST]) / LAST < S.narrow ? S.narrowThumb : 1;
  const half = (S.thumb[LAST] / 2) * slim;
  const gap = (track - half * 2) / LAST;
  const pos = useSharedValue(size * gap);
  const press = useSharedValue(0);
  const held = useSharedValue(false);
  const chosen = useSharedValue<number>(size);
  useEffect(() => {
    chosen.value = size;
    if (held.value) return;
    pos.value = still ? size * gap : withSpring(size * gap, S.spring);
  }, [chosen, gap, held, pos, size, still]);

  const choose = useCallback((n: number) => { selectionHaptic(); set({ size: clampStep(n) }); }, [set]);
  const gesture = useMemo(() => {
    const stopAt = (x: number) => { 'worklet'; return Math.min(LAST, Math.max(0, Math.round((x - half) / gap))); };
    const pan = Gesture.Pan().activeOffsetX([-3, 3])
      .onBegin(() => { press.value = withSpring(1, S.spring); })
      .onStart(() => { held.value = true; })
      .onUpdate((e) => {
        pos.value = Math.min(LAST * gap, Math.max(0, e.x - half));
        const now = stopAt(e.x);
        if (now !== chosen.value) { chosen.value = now; runOnJS(choose)(now); }
      })
      .onEnd((e) => { pos.value = withSpring(stopAt(e.x) * gap, S.spring); })
      .onFinalize(() => { held.value = false; press.value = withSpring(0, S.spring); });
    const tap = Gesture.Tap().onEnd((e) => { runOnJS(choose)(stopAt(e.x)); });
    return Gesture.Exclusive(pan, tap);
  }, [choose, chosen, gap, half, held, pos, press]);

  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: pos.value }, { scale: 1 + press.value * S.press }] }));
  const filled = useAnimatedStyle(() => ({ width: half + pos.value }));
  const mid = S.height / 2;
  const box = S.thumb[size] * slim;
  const letter = S.letter[size] * slim;
  const colors = slideColors[light];
  // The scale runs a little past the first and last stop. It is drawn twice; the filled copy shows up to the marker.
  const from = half - S.scaleEnd;
  const end = half + LAST * gap + S.scaleEnd;
  const wedge = `M${from} ${mid - S.thin / 2} L${end} ${mid - S.thick / 2} A${S.thick / 2} ${S.thick / 2} 0 0 1 ${end} ${mid + S.thick / 2} L${from} ${mid + S.thin / 2} A${S.thin / 2} ${S.thin / 2} 0 0 1 ${from} ${mid - S.thin / 2} Z`;
  const scale = (color: string, rule: string) => (
    <Svg width={track} height={S.height}>
      <Path d={wedge} fill={color} />
      {SIZE_STEPS.map((n) => <Path key={n} d={`M${half + n * gap} ${mid - S.rule[n] / 2} V${mid + S.rule[n] / 2}`} stroke={rule} strokeWidth={S.ruleWidth} strokeLinecap="round" />)}
    </Svg>
  );
  return (
    <View style={[s.row, { width, height: S.height, borderRadius: S.height / 2, backgroundColor: colors.track, borderColor: c.edge, borderWidth: c.edgeWidth ? S.ruleWidth : 0 }]}>
      <End glyph="minus" label="Smaller words" testID="ets-smaller" onPress={() => choose(size - 1)} off={size === 0} />
      <GestureDetector gesture={gesture}>
        <View testID="ets-size" accessible accessibilityRole="adjustable" accessibilityLabel="Word size" style={[s.track, { width: track }]}
          aria-valuemin={0} aria-valuemax={LAST} aria-valuenow={size} aria-valuetext={NAMES[size]}
          accessibilityActions={[{ name: 'increment', label: 'Bigger words' }, { name: 'decrement', label: 'Smaller words' }]}
          onAccessibilityAction={(e) => choose(size + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}>
          {scale(colors.scale, colors.rule)}
          <Reanimated.View style={[s.filled, filled]}>{scale(c.action, c.action)}</Reanimated.View>
          <Reanimated.View style={[s.thumb, { left: half - box / 2, top: mid - box / 2, width: box, height: box, borderRadius: box / 2, backgroundColor: c.action }, thumb]}>
            <Say role="title" color={c.onAction} style={{ fontSize: letter, lineHeight: letter * S.leading }}>A</Say>
          </Reanimated.View>
        </View>
      </GestureDetector>
      <End glyph="plus" label="Bigger words" testID="ets-bigger" onPress={() => choose(size + 1)} off={size === LAST} />
    </View>
  );
}

function End({ glyph, label, testID, onPress, off }: { glyph: 'minus' | 'plus'; label: string; testID: string; onPress: () => void; off: boolean }) {
  const { c, light } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} onPress={onPress} style={s.end}>
      {({ pressed }) => (
        <View style={[s.ring, { borderColor: off ? 'transparent' : slideColors[light].end, backgroundColor: pressed ? slideColors[light].scale : 'transparent' }]}>
          <Glyph name={glyph} size={S.glyph} color={off ? slideColors[light].rule : c.ink} weight={2.2} />
        </View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: S.side },
  track: { height: S.height },
  end: { width: S.button, height: S.button, alignItems: 'center', justifyContent: 'center' },
  ring: { width: S.ring, height: S.ring, borderRadius: S.ring / 2, borderWidth: S.stroke, alignItems: 'center', justifyContent: 'center' },
  filled: { position: 'absolute', left: 0, top: 0, height: S.height, overflow: 'hidden' },
  thumb: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
