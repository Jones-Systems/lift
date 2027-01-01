// The word-size control: an A to slide between four stops. The words on the page change while the finger is still moving.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { selectionHaptic } from '../../shared/ui';
import { Say, useLook } from '../look';
import { RoundButton } from '../parts';
import { M, SIZE_NAMES, SIZE_STEPS, sizer as S, type SizeStep } from '../tokens';

const LAST: SizeStep = 3;
const clampStep = (n: number) => Math.min(LAST, Math.max(0, n)) as SizeStep;

export function Sizer({ size, onChange }: { size: SizeStep; onChange: (size: SizeStep) => void }) {
  const { c, still } = useLook();
  const [track, setTrack] = useState(0);
  const half = S.thumb[LAST] / 2;
  const gap = Math.max(1, (track - half * 2) / LAST);
  const pos = useSharedValue(size * gap), held = useSharedValue(false), chosen = useSharedValue<number>(size);
  useEffect(() => { chosen.value = size; if (!held.value) pos.value = still ? size * gap : withSpring(size * gap, S.spring); }, [chosen, gap, held, pos, size, still]);
  const choose = useCallback((n: number) => { selectionHaptic(); onChange(clampStep(n)); }, [onChange]);
  const gesture = useMemo(() => {
    const stopAt = (x: number) => { 'worklet'; return Math.min(LAST, Math.max(0, Math.round((x - half) / gap))); };
    const pan = Gesture.Pan().activeOffsetX([-3, 3]).onStart(() => { held.value = true; })
      .onUpdate((e) => { pos.value = Math.min(LAST * gap, Math.max(0, e.x - half)); const now = stopAt(e.x); if (now !== chosen.value) { chosen.value = now; runOnJS(choose)(now); } })
      .onEnd((e) => { pos.value = withSpring(stopAt(e.x) * gap, S.spring); }).onFinalize(() => { held.value = false; });
    return Gesture.Exclusive(pan, Gesture.Tap().onEnd((e) => { runOnJS(choose)(stopAt(e.x)); }));
  }, [choose, chosen, gap, half, held, pos]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: pos.value }] }));
  const mid = S.height / 2, box = S.thumb[size];
  return (
    <View style={s.row}>
      <RoundButton glyph="minus" label="Smaller words" testID="ets-smaller" onPress={() => choose(size - 1)} off={size === 0} />
      <GestureDetector gesture={gesture}>
        <View testID="ets-size" accessible accessibilityRole="adjustable" accessibilityLabel="Word size" aria-valuemin={0} aria-valuemax={LAST} aria-valuenow={size} aria-valuetext={SIZE_NAMES[size]} style={s.track} onLayout={(e) => setTrack(e.nativeEvent.layout.width)}
          accessibilityActions={[{ name: 'increment', label: 'Bigger words' }, { name: 'decrement', label: 'Smaller words' }]} onAccessibilityAction={(e) => choose(size + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}>
          {track ? (
            <Svg width={track} height={S.height}>
              <Path d={`M${half} ${mid - S.thin / 2}L${track - half} ${mid - S.thick / 2}V${mid + S.thick / 2}L${half} ${mid + S.thin / 2}Z`} fill={c.quietDown} stroke={c.quietDown} strokeWidth={S.thin} strokeLinejoin="round" />
              {SIZE_STEPS.map((n) => <Path key={n} d={`M${half + n * gap} ${mid - S.thick}v${S.thick * 2}`} stroke={c.soft} strokeWidth={M.ring} strokeLinecap="round" />)}
            </Svg>
          ) : null}
          <Reanimated.View style={[s.thumb, { left: half - box / 2, top: mid - box / 2, width: box, height: box, borderRadius: box / 2, backgroundColor: c.action }, moved]}>
            <Say role="title" color={c.onAction} style={{ fontSize: S.letter[size], lineHeight: S.letter[size] * 1.15 }}>A</Say>
          </Reanimated.View>
        </View>
      </GestureDetector>
      <RoundButton glyph="plus" label="Bigger words" testID="ets-bigger" onPress={() => choose(size + 1)} off={size === LAST} />
    </View>
  );
}

const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: M.tight }, track: { flex: 1, height: S.height }, thumb: { position: 'absolute', alignItems: 'center', justifyContent: 'center' } });
