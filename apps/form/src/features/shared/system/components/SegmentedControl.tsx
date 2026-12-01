// A segmented control: a sunken track with a flat paper thumb that slides to the chosen segment on the snappy
// spring (it jumps under Reduce Motion). Each segment is the full track height, so every touch target is at
// least the hit minimum (44 pt, 56 at Large). At Large, three or more choices become a stack of radio rows,
// because three segments do not fit a Large label. A segment press is class A: colour only.
//
// Accessibility: the group is a `radiogroup` and each segment a `radio`. iOS has no radio-group trait, so the group
// name would never be spoken; on iOS each segment folds it in ("Text size, Large, 2 of 2") and carries `selected`
// (the iOS trait). Elsewhere a segment says "Large, 2 of 2" and carries `checked`. Never both states.
import { useState } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { Icon } from '../../icons';
import { PressSurface } from '../press';
import { useSlide } from '../slide';
import { useFormTheme } from '../theme';
import { chrome, elevation, highlight, pressedTint, stroke } from '../tokens';
import { SystemText } from './Text';

export type SegmentItem<T extends string> = { value: T; label: string; testID?: string };

export type SegmentedControlProps<T extends string> = {
  items: readonly SegmentItem<T>[];
  selected: T;
  onSelect: (value: T) => void;
  /** Names the group for assistive tech: "Text size". Each segment then reads "Large, 2 of 2". */
  label?: string;
  testID?: string;
};

const PAD = 4;

/** The spoken name and state of one segment: see the file header for why they differ on iOS. */
function segmentSemantics(group: string | undefined, label: string, index: number, count: number, on: boolean) {
  const ios = Platform.OS === 'ios';
  return {
    accessibilityLabel: `${ios && group ? `${group}, ` : ''}${label}, ${index + 1} of ${count}`,
    accessibilityState: ios ? { selected: on } : { checked: on },
  };
}

export function SegmentedControl<T extends string>(props: SegmentedControlProps<T>) {
  const { large } = useFormTheme();
  return large && props.items.length >= 3 ? <RadioRows {...props} /> : <Track {...props} />;
}

function Track<T extends string>({ items, selected, onSelect, label, testID }: SegmentedControlProps<T>) {
  const { color, density, radius } = useFormTheme();
  const index = Math.max(0, items.findIndex((item) => item.value === selected));
  const [width, setWidth] = useState(0);
  const segment = items.length > 0 && width > 0 ? (width - PAD * 2) / items.length : 0;
  const thumbStyle = useSlide(index, segment).style;
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const trackRadius = radius.control + 2;

  return (
    <View
      testID={testID}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={onLayout}
      style={[styles.track, { minHeight: density.controlHeight, borderRadius: trackRadius, backgroundColor: chrome.badgeNeutral, paddingHorizontal: PAD }]}
    >
      {segment > 0 ? (
        <Reanimated.View
          pointerEvents="none"
          testID={testID ? `${testID}-thumb` : undefined}
          style={[
            styles.thumb,
            { top: PAD, bottom: PAD, left: PAD, width: segment, borderRadius: radius.control - 2, backgroundColor: color.surface, boxShadow: `${highlight.surface}, ${elevation.e1}` },
            thumbStyle,
          ]}
        />
      ) : null}
      {items.map((item, i) => {
        const on = item.value === selected;
        return (
          <PressSurface
            key={item.value}
            kind="row"
            tint={color.selection}
            radius={radius.control - 2}
            style={styles.segment}
            haptic="selection"
            onPress={() => { if (!on) onSelect(item.value); }}
            accessibilityRole="radio"
            {...segmentSemantics(label, item.label, i, items.length, on)}
            testID={item.testID ?? (testID ? `${testID}-${item.value}` : undefined)}
          >
            <SystemText role={on ? 'bodyStrong' : 'meta'} tone={on ? 'ink' : 'secondary'} style={styles.text}>{item.label}</SystemText>
          </PressSurface>
        );
      })}
    </View>
  );
}

function RadioRows<T extends string>({ items, selected, onSelect, label, testID }: SegmentedControlProps<T>) {
  const { color, density, radius, increaseContrast } = useFormTheme();
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: density.targetGap }}>
      {items.map((item, i) => {
        const on = item.value === selected;
        const row: ViewStyle = {
          minHeight: density.hitMin + density.targetGap,
          paddingHorizontal: density.stackGap,
          borderRadius: radius.control,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: density.stackGap,
          backgroundColor: on ? color.selection : color.surface,
          borderWidth: on || increaseContrast ? stroke.selected : stroke.control,
          borderColor: on ? color.action : increaseContrast ? color.ink : color.controlBorder,
        };
        return (
          <PressSurface
            key={item.value}
            kind="row"
            tint={pressedTint(on ? color.selection : color.surface)}
            radius={radius.control}
            style={row}
            haptic="selection"
            onPress={() => { if (!on) onSelect(item.value); }}
            accessibilityRole="radio"
            {...segmentSemantics(label, item.label, i, items.length, on)}
            testID={item.testID ?? (testID ? `${testID}-${item.value}` : undefined)}
          >
            <SystemText role={on ? 'bodyStrong' : 'body'} style={styles.rowText}>{item.label}</SystemText>
            {on ? <Icon name="check" size={density.icon} color={color.action} /> : null}
          </PressSurface>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', alignItems: 'stretch', alignSelf: 'stretch' },
  thumb: { position: 'absolute' },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  text: { textAlign: 'center' },
  rowText: { flex: 1 },
});
