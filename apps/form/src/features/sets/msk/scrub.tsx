// A line you slide along, with marks on it. It also moves with a screen reader's up and down.
import { useRef } from 'react';
import { PanResponder, View } from 'react-native';
import { useEnv } from './kit';

export function Scrub({ value, onChange, marks = [], label, words }: { value: number; onChange: (v: number) => void; marks?: readonly number[]; label: string; words: string }) {
  const { look } = useEnv(), wide = useRef(300), from = useRef(0), change = useRef(onChange);
  change.current = onChange;
  const put = (x: number) => change.current(Math.max(0, Math.min(1, x)));
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { from.current = e.nativeEvent.locationX / wide.current; put(from.current); },
    onPanResponderMove: (_, g) => put(from.current + g.dx / wide.current),
  })).current;
  return (
    <View {...pan.panHandlers} testID="scrub" accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: words }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => put(value + (e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1))}
      onLayout={(e) => { wide.current = e.nativeEvent.layout.width; }} style={{ height: 56, justifyContent: 'center' }}>
      <View pointerEvents="none" style={{ height: 8, borderRadius: 4, backgroundColor: look.deep }}><View style={{ height: 8, borderRadius: 4, width: `${value * 100}%`, backgroundColor: look.accent }} /></View>
      {marks.map((at) => <View key={at} pointerEvents="none" style={{ position: 'absolute', left: `${at * 100}%`, width: 14, marginLeft: -7, height: 14, borderRadius: 7, borderWidth: 3, borderColor: look.accent, backgroundColor: look.paper }} />)}
      <View pointerEvents="none" style={{ position: 'absolute', left: `${value * 100}%`, marginLeft: -17, width: 34, height: 34, borderRadius: 17, backgroundColor: look.raised, borderWidth: 3, borderColor: look.accent }} />
    </View>
  );
}
