// One small way to change a number: minus and plus by one step, tap the number to type it, hold it for a wheel.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useLook } from '../whole/look';
import { Icon, Tap, Txt } from '../whole/kit';
import { amount, wheelRow } from './tokens';

type Props = { value: number; min?: number; max: number; step?: number; /** "reps" */ unit: string; /** What it is, for a screen reader. */ label: string; onChange: (value: number) => void; testID?: string };
export function Amount({ value, min = 0, max, step = 1, unit, label, onChange, testID = 'amount' }: Props) {
  const { c } = useLook(), [how, setHow] = useState<'step' | 'type' | 'wheel'>('step'), [typed, setTyped] = useState('');
  const fit = (n: number) => Math.min(max, Math.max(min, n)), by = (n: number) => onChange(fit(value + n));
  const close = () => { if (how === 'type' && /^\d+$/.test(typed)) onChange(fit(Number(typed))); setHow('step'); };
  return <View style={amount.box}>
    <View style={amount.row} accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: `${value} ${unit}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => by(e.nativeEvent.actionName === 'increment' ? step : -step)}>
      <Tap testID={`${testID}-down`} label={`Less, ${label}`} disabled={value <= min} onPress={() => by(-step)} style={[amount.step, { backgroundColor: c.chosen }, value <= min && amount.off]}><Icon name="minus" /></Tap>
      {how === 'type' ? <TextInput autoFocus testID={`${testID}-type`} accessibilityLabel={label} keyboardType="number-pad" value={typed} onChangeText={(x) => setTyped(x.replace(/\D/g, '').slice(0, 3))} onBlur={close} onSubmitEditing={close} style={[amount.type, { color: c.ink, borderColor: c.action }]} />
        : <Tap testID={testID} label={`${value} ${unit}, ${label}`} hint="Tap to type it. Hold for a wheel." onPress={() => { setTyped(String(value)); setHow('type'); }} onLongPress={() => setHow('wheel')} style={amount.middle}><Txt role="value" digits>{String(value)}</Txt><Txt role="caption" tone="soft">{unit}</Txt></Tap>}
      <Tap testID={`${testID}-up`} label={`More, ${label}`} disabled={value >= max} onPress={() => by(step)} style={[amount.step, { backgroundColor: c.chosen }, value >= max && amount.off]}><Icon name="plus" /></Tap>
    </View>
    {how === 'wheel' ? <Wheel {...{ value, min, max, step, onChange, testID }} done={() => setHow('step')} /> : null}
  </View>;
}
function Wheel({ value, min, max, step, onChange, done, testID }: { value: number; min: number; max: number; step: number; onChange: (n: number) => void; done: () => void; testID: string }) {
  const { c } = useLook(), list = Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, i) => min + i * step), ref = useRef<ScrollView>(null), at = Math.round((value - min) / step);
  // Opens on the number it has. After that the wheel leads.
  useEffect(() => { const t = setTimeout(() => ref.current?.scrollTo({ y: at * wheelRow, animated: false }), 0); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <View style={[amount.wheel, { backgroundColor: c.page, borderColor: c.action }]} testID={`${testID}-wheel`}>
    <View pointerEvents="none" style={[amount.band, { backgroundColor: c.chosen }]} />
    <ScrollView ref={ref} showsVerticalScrollIndicator={false} snapToInterval={wheelRow} decelerationRate="fast" scrollEventThrottle={32} contentContainerStyle={amount.ends} onScroll={(e) => { const n = list[Math.round(e.nativeEvent.contentOffset.y / wheelRow)]; if (n !== undefined && n !== value) onChange(n); }}>
      {list.map((n) => <Tap key={n} label={String(n)} testID={`${testID}-wheel-${n}`} onPress={() => { onChange(n); done(); }} style={amount.wheelRow}><Txt role={n === value ? 'sectionTitle' : 'body'} tone={n === value ? 'ink' : 'soft'} digits>{String(n)}</Txt></Tap>)}
    </ScrollView>
  </View>;
}
