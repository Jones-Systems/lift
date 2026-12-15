import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { displayLoad, formatNumber, kgFromDisplay } from '../../features/training/model';
import type { Theme } from '../contract';
import { Action, Pair, Type } from '../kit';
import { Sheet } from '../Sheet';
import { useStudioFontScale } from '../typeScale';
import { LinkButton } from './Breaks';
import type { Unit } from './useSession';

const MAX_KG = 500;
// Plate and dumbbell jumps. Fine adjustments stay on the plus and minus buttons.
const rowStep = (unit: Unit) => unit === 'lb' ? 2.5 : 1;
const jumps = (unit: Unit) => unit === 'lb' ? [-10, -5, 5, 10] : [-5, -2.5, 2.5, 5];

function wheelValues(shown: number, unit: Unit) {
  const step = rowStep(unit);
  const ceiling = displayLoad(MAX_KG, unit);
  const reach = unit === 'lb' ? 150 : 70;
  const top = Math.min(Math.floor(ceiling / step) * step, Math.ceil((Math.max(shown, 0) + reach) / step) * step);
  const values = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  // A weight between two rows keeps its own row, so opening the wheel never changes it.
  if (!values.includes(shown)) values.push(shown);
  return values.sort((a, b) => a - b);
}

const snap = Platform.OS === 'web' ? {
  list: { scrollSnapType: 'y mandatory' } as unknown as ViewStyle,
  row: { scrollSnapAlign: 'center' } as unknown as ViewStyle,
} : null;

export function WeightWheel({ theme, unit, kg, onDone, onCancel, onType }: {
  theme: Theme; unit: Unit; kg: number; onDone(kg: number): void; onCancel(): void; onType(): void;
}) {
  const scale = useStudioFontScale();
  const still = useReduceMotion();
  const large = scale > 1.25;
  const start = displayLoad(kg, unit);
  const values = useMemo(() => wheelValues(start, unit), [start, unit]);
  const [index, setIndex] = useState(() => Math.max(0, values.indexOf(start)));
  const list = useRef<ScrollView>(null);
  const settled = useRef(index);
  const row = Math.round(v3.size.touchMinimum * Math.max(1, scale * 0.76));
  const visible = large ? 3 : 5;
  const pad = row * (visible - 1) / 2;
  const figure = theme.id === 'pace' ? v3.font.figure : theme.bold;
  const value = values[index];

  const moveTo = (next: number, animated = !still) => {
    const target = Math.max(0, Math.min(values.length - 1, next));
    settled.current = target;
    setIndex(target);
    list.current?.scrollTo({ y: target * row, animated });
  };
  const jump = (delta: number) => {
    const wanted = Math.max(0, value + delta);
    let nearest = 0;
    values.forEach((item, i) => { if (Math.abs(item - wanted) < Math.abs(values[nearest] - wanted)) nearest = i; });
    moveTo(nearest);
    haptic('selection');
  };
  const label = (item: number) => `${formatNumber(item)} ${unit}`;

  return (
    <Sheet theme={theme} title="Weight" detail={`Scroll to set the weight in ${unit}`} onClose={onCancel} scroll={false} testID="weight-wheel"
      trailing={<LinkButton theme={theme} icon="type" label="Type a number" onPress={onType} />}
      footer={(
        <Pair>
          <Action theme={theme} kind="tonal" label="Cancel" onPress={onCancel} fill />
          <Action theme={theme} label={`Use ${label(value)}`} text={large ? 'Use' : undefined} onPress={() => onDone(kgFromDisplay(value, unit))} fill
            testID="weight-wheel-done" />
        </Pair>
      )}>
      <View style={[s.wheel, { height: row * visible }]}>
        <View pointerEvents="none" style={[s.band, { top: pad, height: row, backgroundColor: theme.soft, borderRadius: theme.id === 'pace' ? v3.radius.r12 : v3.radius.r24 }]} />
        <ScrollView ref={list} testID="weight-wheel-list" style={[s.list, snap?.list]} showsVerticalScrollIndicator={false}
          snapToInterval={row} decelerationRate="fast" scrollEventThrottle={16}
          contentContainerStyle={{ paddingVertical: pad }}
          onLayout={() => list.current?.scrollTo({ y: settled.current * row, animated: false })}
          onScroll={({ nativeEvent }) => {
            const next = Math.max(0, Math.min(values.length - 1, Math.round(nativeEvent.contentOffset.y / row)));
            if (next === settled.current) return;
            settled.current = next;
            setIndex(next);
            haptic('selection');
          }}
          accessible accessibilityRole="adjustable" accessibilityLabel={`Weight in ${unit}`} accessibilityValue={{ text: label(value) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) => moveTo(index + (nativeEvent.actionName === 'increment' ? 1 : -1))}>
          {values.map((item, i) => {
            const selected = i === index;
            return (
              <Pressable key={item} onPress={() => moveTo(i)} accessible={false} importantForAccessibility="no"
                style={[s.row, snap?.row, { height: row }]}>
                <Text style={[s.value, { fontFamily: figure, color: selected ? theme.ink : theme.muted, opacity: selected ? 1 : v3.alpha.a62 }]}>
                  {formatNumber(item)}
                </Text>
                {selected && <Text style={[s.unit, { fontFamily: theme.bold, color: theme.action }]}>{unit}</Text>}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <View style={s.jumps}>
        {jumps(unit).map(delta => (
          <Pressable key={delta} accessibilityRole="button" onPress={() => jump(delta)}
            accessibilityLabel={`${delta > 0 ? 'Add' : 'Subtract'} ${formatNumber(Math.abs(delta))} ${unit}`}
            disabled={delta < 0 && value <= 0} accessibilityState={{ disabled: delta < 0 && value <= 0 }}
            style={({ pressed }) => [s.jump, { borderColor: theme.line, borderRadius: theme.id === 'pace' ? v3.radius.r12 : v3.radius.r24,
              backgroundColor: pressed ? theme.soft : theme.card, opacity: delta < 0 && value <= 0 ? v3.alpha.a50 : 1 }]}>
            <Type theme={theme} role="strong" style={{ fontFamily: figure }}>{`${delta > 0 ? '+' : '−'}${formatNumber(Math.abs(delta))}`}</Type>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  wheel: { overflow: 'hidden' },
  band: { position: 'absolute', left: 0, right: 0 },
  list: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: v3.space.s6 },
  value: { fontSize: v3.typeSize.pt28, lineHeight: v3.leading.pt34, fontVariant: ['tabular-nums'], textAlign: 'center' },
  unit: { fontSize: v3.typeSize.pt16, lineHeight: v3.leading.pt20 },
  jumps: { flexDirection: 'row', gap: v3.space.s8 },
  jump: { flex: 1, minHeight: v3.size.touchMinimum, alignItems: 'center', justifyContent: 'center', borderWidth: v3.stroke.line },
});
