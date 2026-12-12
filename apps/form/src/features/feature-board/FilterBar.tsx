// Status filter with a sliding selection capsule: the capsule glides to the chosen filter on the `snappy` spring and
// retargets mid-flight. Each option is a radio (role, checked state and label), so the selection never depends on the
// motion. Reduce Motion: the capsule moves at once. Scrolls horizontally when large text makes the row too wide.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Txt } from '../../variants/a/primitives';
import { selectionHaptic } from '../shared/ui';
import { springConfig } from '../shared/motion';
import { PressFeedback } from '../shared/motionPrimitives';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t } from '../shared/tokens';

type Box = { x: number; width: number };

export function FilterBar<T extends string>({ items, selected, onSelect, accessibilityLabel, testID }: {
  items: readonly { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
  accessibilityLabel: string;
  testID?: string;
}) {
  const reduce = useReduceMotion();
  const boxes = useRef<Partial<Record<T, Box>>>({});
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const [placed, setPlaced] = useState(false);

  const glide = (value: T, animate: boolean) => {
    const box = boxes.current[value];
    if (!box) return;
    if (animate) {
      x.value = withSpring(box.x, springConfig('snappy', reduce));
      width.value = withSpring(box.width, springConfig('snappy', reduce));
    } else {
      x.value = box.x;
      width.value = box.width;
    }
  };
  useEffect(() => { glide(selected, placed); }, [selected, reduce]);

  const measure = (value: T) => (event: LayoutChangeEvent) => {
    const { x: left, width: size } = event.nativeEvent.layout;
    boxes.current[value] = { x: left, width: size };
    if (value === selected) { glide(value, false); setPlaced(true); }
  };
  const capsule = useAnimatedStyle(() => ({ width: width.value, transform: [{ translateX: x.value }] }));

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.scroll} testID={testID}>
      <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={s.track}>
        <Reanimated.View pointerEvents="none" style={[s.capsule, !placed && s.hidden, capsule]}
          accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        {items.map((item) => {
          const on = item.value === selected;
          return (
            <PressFeedback key={item.value} testID={testID ? `${testID}-${item.value}` : undefined} onLayout={measure(item.value)}
              accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={item.label}
              onPress={() => { if (on) return; selectionHaptic(); onSelect(item.value); }} style={s.option}>
              <Txt role={on ? 'bodyStrong' : 'body'} tone={on ? 'ink' : 'secondary'}>{item.label}</Txt>
            </PressFeedback>
          );
        })}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scroll: { paddingHorizontal: L.frame.gutter },
  track: {
    flexDirection: 'row', alignItems: 'center', padding: L.segmented.padding, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection,
  },
  capsule: {
    position: 'absolute', top: L.segmented.padding, bottom: L.segmented.padding, left: t.space.s0, borderRadius: t.radius.capsule,
    backgroundColor: t.color.surface, borderWidth: t.stroke.selection, borderColor: t.color.ink,
  },
  hidden: { opacity: t.opacity.hidden },
  option: {
    minHeight: L.frame.minimumTarget, justifyContent: 'center', paddingHorizontal: t.space.s16,
    borderRadius: t.radius.capsule,
  },
});
