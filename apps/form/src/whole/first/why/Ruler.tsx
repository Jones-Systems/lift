// The weight control: a tape you slide from left to right, with a button at each end for one step at a time.
import { useRef, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import Svg, { Line, Text as SvgText } from 'react-native-svg';
import { n, useC, useZ } from './tokens';
import { Icon } from './parts';

const ADJUST = [{ name: 'increment' as const }, { name: 'decrement' as const }];
export function Ruler({ value, range, unit, onChange }: { value: number; range: readonly [number, number]; unit: string; onChange: (value: number) => void }) {
  const z = useZ(), c = useC();
  const [wide, setWide] = useState(0), from = useRef(0), now = useRef({ value, range, onChange }); now.current = { value, range, onChange };
  const put = (v: number) => { const [lo, hi] = now.current.range, next = Math.round(Math.min(hi, Math.max(lo, v))); if (next !== now.current.value) now.current.onChange(next); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { from.current = now.current.value; }, onPanResponderMove: (_, g) => put(from.current - g.dx / n.tick),
  })).current;
  const half = wide / 2, reach = Math.ceil(half / n.tick) + 1, marks = wide ? Array.from({ length: reach * 2 + 1 }, (_, i) => value - reach + i).filter((v) => v >= range[0] && v <= range[1]) : [];
  return (
    <View>
      <View {...pan.panHandlers} testID="on6-ruler" style={z.ruler} onLayout={(e) => setWide(e.nativeEvent.layout.width)} accessible accessibilityRole="adjustable" accessibilityLabel="Your weight" accessibilityValue={{ min: range[0], max: range[1], now: value, text: `${value} ${unit}` }} accessibilityActions={ADJUST} onAccessibilityAction={(e) => put(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
        tabIndex={0} {...{ onKeyDown: (e: { key: string; preventDefault: () => void }) => { const by = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0; if (by) { e.preventDefault(); put(value + by); } } }}>
        <Svg width={wide} height={n.ruler} pointerEvents="none">
          {marks.map((v) => { const x = half + (v - value) * n.tick, ten = v % 10 === 0; return <Line key={v} x1={x} x2={x} y1={0} y2={ten ? n.tickLong : v % 5 === 0 ? 24 : n.tickShort} stroke={ten ? c.ink : c.soft} strokeWidth={ten ? 2 : 1} />; })}
          {marks.filter((v) => v % 10 === 0).map((v) => <SvgText key={v} x={half + (v - value) * n.tick} y={n.ruler - 10} fontSize={16} fontFamily="AtkinsonNext600" fill={c.soft} textAnchor="middle">{String(v)}</SvgText>)}
        </Svg>
        <View pointerEvents="none" style={[z.needle, { left: half - 2 }]} />
      </View>
    </View>
  );
}
export function Nudge({ by, label, onPress }: { by: 'minus' | 'plus'; label: string; onPress: () => void }) {
  const z = useZ(), c = useC();
  return <Pressable testID={`on6-weight-${by}`} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [z.nudge, pressed && z.pressed]}><Icon name={by} size={n.iconBig} color={c.ink} /></Pressable>;
}
