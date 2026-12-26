// Small pieces shared by the entry and trend views: the row of parts, the unit choice and the saved-entries button.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv, useGlyph } from '../kit';
import { t } from '../tokens';
import { MEASURE_KINDS, UNITS, type LengthUnit, type MeasureKind, type SavedEntry } from './measureModel';
import { measure } from './measure.tokens';
import { Thread, threadLength, threadPath, usePen, type Pt } from './motion';
import { body } from './tokens';

type Spot = { x: number; width: number };

/** Which part: one sideways row. A strip of tape is stuck behind the chosen word and slides to the next one. */
export const PartRow = memo(function PartRow({ kind, onChange, testID }: { kind: MeasureKind; onChange: (kind: MeasureKind) => void; testID: string }) {
  const { compact, large, gutter, width } = useFlowEnv();
  const reduce = useReduceMotion();
  const spots = useRef<Partial<Record<MeasureKind, Spot>>>({});
  const scroller = useRef<ScrollView>(null);
  const [ready, setReady] = useState(false);
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  const place = (animate: boolean) => {
    const spot = spots.current[kind];
    if (!spot) return;
    x.value = animate && !reduce ? withSpring(spot.x, body.motion.notch) : spot.x;
    w.value = animate && !reduce ? withSpring(spot.width, body.motion.notch) : spot.width;
    if (large) scroller.current?.scrollTo({ x: Math.max(0, spot.x - (width - spot.width) / 2), animated: animate && !reduce });
  };
  useEffect(() => { place(ready); }, [kind, reduce]);
  const mark = useAnimatedStyle(() => ({ width: w.value, transform: [{ translateX: x.value }] }));
  const short = compact || large;
  return (
    <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.scroller}
      contentContainerStyle={[s.parts, { paddingHorizontal: gutter - (short ? measure.part.padXCompact : measure.part.padX) }]}>
      <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel="What did you measure?" style={s.partsRow}>
        <Reanimated.View style={[s.mark, large && s.markLarge, mark]} />
        {MEASURE_KINDS.map((item) => {
          const on = item.value === kind;
          return (
            <Pressable key={item.value} testID={`measure-kind-${item.value}`} accessibilityRole="radio" accessibilityLabel={item.label} accessibilityState={{ checked: on }}
              onLayout={(event) => {
                const { x: left, width: wide } = event.nativeEvent.layout;
                spots.current[item.value] = { x: left, width: wide };
                if (on) { place(false); setReady(true); }
              }}
              onPress={() => { haptic('selection'); onChange(item.value); }}
              style={({ pressed }) => [s.part, short && s.partCompact, pressed && !on && s.pressed]}>
              <T role="bodyStrong" tone={on ? 'ink' : 'secondary'} numberOfLines={1}>{short && item.value === 'upper_arm' ? 'Arm' : item.label}</T>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
});

/** Centimetres or inches, stacked beside the number so that the chosen one reads as its unit. */
export const UnitChoice = memo(function UnitChoice({ unit, onChange, testID }: { unit: LengthUnit; onChange: (unit: LengthUnit) => void; testID: string }) {
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel="Unit" style={s.units}>
      {UNITS.map((item) => {
        const on = item.value === unit;
        return (
          <Pressable key={item.value} testID={`${testID}-${item.value}`} accessibilityRole="radio" accessibilityLabel={item.name} accessibilityState={{ checked: on }}
            onPress={() => { haptic('selection'); onChange(item.value); }} style={({ pressed }) => [s.unit, on && s.unitOn, pressed && !on && s.pressed]}>
            <T role="bodyStrong" tone={on ? 'ink' : 'secondary'} maxFontSizeMultiplier={1.3} fixed>{item.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
});

/** The way to what is already saved: the trend's own shape in small, and how many entries there are. */
export const SavedChip = memo(function SavedChip({ entries, onPress, testID }: { entries: readonly SavedEntry[]; onPress: () => void; testID: string }) {
  const { large } = useFlowEnv();
  const glyph = useGlyph('inline');
  const K = measure.chip;
  const points = useMemo<Pt[]>(() => {
    const values = entries.map((entry) => entry.cm);
    const low = Math.min(...values);
    const span = Math.max(0.6, Math.max(...values) - low);
    const pad = K.dot + 1;
    return values.map((value, index) => [
      values.length === 1 ? K.width / 2 : pad + (index / (values.length - 1)) * (K.width - pad * 2),
      pad + (1 - (value - low) / span) * (K.height - pad * 2),
    ]);
  }, [entries, K]);
  const drawn = usePen({ playKey: entries.map((entry) => entry.id).join('·'), durationMs: body.motion.penMs });
  const last = points[points.length - 1];
  const length = threadLength(points);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={entries.length ? `See saved entries, ${entries.length}` : 'See saved entries'} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.chip, pressed && s.chipPressed]}>
      {last ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Svg width={K.width} height={K.height}>
            <Thread key={Math.round(length)} drawn={drawn} length={length} d={threadPath(points)} stroke={measure.color.thread} strokeWidth={K.line} />
            <Circle cx={last[0]} cy={last[1]} r={K.dot} fill={measure.color.bead} />
          </Svg>
        </View>
      ) : null}
      <T role="bodyStrong" maxFontSizeMultiplier={1.3} fixed={large}>{entries.length ? `${entries.length} saved` : 'Trend'}</T>
      <Icon name="chevron-right" size={glyph} color={t.color.ink} />
    </Pressable>
  );
});

const P = measure.part;
const s = StyleSheet.create({
  pressed: { opacity: measure.pressed },
  scroller: { flexGrow: 0 },
  parts: { flexGrow: 1 },
  partsRow: { flexGrow: 1, flexDirection: 'row', justifyContent: 'space-between', gap: P.gap },
  part: { minHeight: measure.screen.parts, minWidth: measure.strip.minHeight, paddingHorizontal: P.padX, alignItems: 'center', justifyContent: 'center' },
  partCompact: { paddingHorizontal: P.padXCompact },
  mark: { position: 'absolute', left: 0, bottom: P.markDrop, height: P.markHeight, borderRadius: P.radius, backgroundColor: measure.color.highlight },
  markLarge: { height: P.markHeight * 1.5 },
  units: { width: measure.unit.width, borderRadius: measure.unit.radius, backgroundColor: t.color.selection },
  unit: { height: measure.unit.height, borderRadius: measure.unit.radius, alignItems: 'center', justifyContent: 'center' },
  unitOn: { backgroundColor: t.color.surface, boxShadow: measure.shadow.knob },
  chip: {
    minHeight: measure.strip.minHeight, flexDirection: 'row', alignItems: 'center', gap: measure.chip.gap, paddingHorizontal: measure.chip.padX,
    borderRadius: measure.radius.pill, backgroundColor: t.color.surface, boxShadow: measure.shadow.knob,
  },
  chipPressed: { backgroundColor: t.color.selection },
});
