// Status filter with a sliding selection capsule: the capsule glides to the chosen filter on the `snappy` spring and
// retargets mid-flight. Each option is a radio (role, checked state and label), so the selection never depends on the
// motion. Reduce Motion: the capsule moves at once. A row a little too wide for the screen tightens the room around
// each label until it fits inside the gutters; one that still cannot fit (large text) scrolls horizontally.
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

/** Room each side of a label, roomiest first. The row takes the first at which it fits between the gutters. */
const OPTION_PADS = [t.space.s16, t.space.s12, t.space.s8] as const;
const ROOMY = OPTION_PADS[0];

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
  // The scroller's own width, and the track's width together with the padding it was measured at: from those the
  // track's width at any other padding is known without laying it out again, so the choice settles in one step.
  const [viewport, setViewport] = useState<number | null>(null);
  const [track, setTrack] = useState<{ width: number; pad: number } | null>(null);
  const roomyWidth = track ? track.width + 2 * items.length * (ROOMY - track.pad) : null;
  const pad = roomyWidth === null || viewport === null ? ROOMY
    : OPTION_PADS.find((option) => roomyWidth - 2 * items.length * (ROOMY - option) <= viewport - 2 * L.frame.gutter) ?? ROOMY;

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
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.scroll} testID={testID}
      onLayout={(event) => setViewport(event.nativeEvent.layout.width)}>
      <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={s.track}
        testID={testID ? `${testID}-track` : undefined}
        onLayout={(event) => { const { width: size } = event.nativeEvent.layout; setTrack((was) => (was && was.width === size && was.pad === pad ? was : { width: size, pad })); }}>
        <Reanimated.View pointerEvents="none" style={[s.capsule, !placed && s.hidden, capsule]}
          accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        {items.map((item) => {
          const on = item.value === selected;
          return (
            <PressFeedback key={item.value} testID={testID ? `${testID}-${item.value}` : undefined} onLayout={measure(item.value)}
              accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={item.label}
              onPress={() => { if (on) return; selectionHaptic(); onSelect(item.value); }} style={[s.option, { paddingHorizontal: pad }]}>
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
    minHeight: L.frame.minimumTarget, justifyContent: 'center', borderRadius: t.radius.capsule,
  },
});
