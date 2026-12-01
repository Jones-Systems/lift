// The tab bar: a floating paper capsule with four tabs, or five when Coach is enabled. The selected tab sits on a
// flat mint "slip" that slides to the new tab on the snappy spring (it jumps under Reduce Motion) and never
// stretches. Pressing a tab changes colour only (class A). An `accessory` slot above the capsule holds the
// active-workout strip. The capsule is paper at 90% and goes opaque under Reduce Transparency. It is a custom
// bar kept behind this one component so a system bar can replace it later; it is not a native tab bar.
//
// At Large, a long press on a tab shows its icon and label enlarged above the bar. That view is built by hand
// because a custom bar gets no system large-content viewer.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { Icon, iconSize, type IconName } from '../../icons';
import { PressSurface } from '../press';
import { useSlide } from '../slide';
import { useFormTheme } from '../theme';
import { chrome, elevation, highlight, stroke } from '../tokens';
import { AccessoryTuckContext } from './accessory';
import { SystemText } from './Text';

export type TabItem = Readonly<{ key: string; label: string; icon: IconName }>;

export const tabCatalog = {
  today: { key: 'today', label: 'Today', icon: 'house' },
  plan: { key: 'plan', label: 'Plan', icon: 'calendar-days' },
  workout: { key: 'workout', label: 'Workout', icon: 'dumbbell' },
  coach: { key: 'coach', label: 'Coach', icon: 'message-circle' },
  progress: { key: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
} as const satisfies Record<string, TabItem>;

/** Four tabs by default; Coach joins between Workout and Progress when it is enabled. */
export function tabsFor(coachEnabled: boolean): readonly TabItem[] {
  const { today, plan, workout, coach, progress } = tabCatalog;
  return coachEnabled ? [today, plan, workout, coach, progress] : [today, plan, workout, progress];
}

export type TabBarProps = {
  /** Replaces the default tab set. Use `coachEnabled` for the normal four or five. */
  tabs?: readonly TabItem[];
  coachEnabled?: boolean;
  selected: string;
  onSelect: (key: string) => void;
  /** Content tucked above the capsule, normally the active-workout strip. */
  accessory?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** Space between the capsule edge and the slip. */
const INSET = 4;
/** Width of the enlarged-label view. */
const PREVIEW_WIDTH = 132;

export function TabBar({ tabs, coachEnabled = false, selected, onSelect, accessory, style, testID = 'system-tab-bar' }: TabBarProps) {
  const { color, density, radius, large, reduceTransparency, increaseContrast } = useFormTheme();
  const items = tabs ?? tabsFor(coachEnabled);
  const index = Math.max(0, items.findIndex((tab) => tab.key === selected));
  const [width, setWidth] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const height = density.tabBarHeight;
  const slot = width > 0 && items.length > 0 ? (width - INSET * 2) / items.length : 0;
  const slipStyle = useSlide(index, slot).style;
  const cellHeight = height - INSET * 2;
  const tuck = density.targetGap;
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  const capsule: ViewStyle = {
    height,
    padding: INSET,
    borderRadius: height / 2,
    flexDirection: 'row',
    backgroundColor: reduceTransparency ? color.surfaceRaised : chrome.tabBarTranslucent,
    boxShadow: `${highlight.surface}, ${chrome.tabBarShadow}`,
    ...(increaseContrast ? { borderWidth: stroke.control, borderColor: color.controlBorder } : null),
  };

  const shown = preview === null ? null : items.find((tab) => tab.key === preview) ?? null;
  const shownIndex = shown ? items.indexOf(shown) : 0;
  const previewLeft = Math.min(Math.max(INSET + shownIndex * slot + slot / 2 - PREVIEW_WIDTH / 2, 0), Math.max(0, width - PREVIEW_WIDTH));

  return (
    <View testID={testID} style={[styles.root, style]}>
      {shown ? (
        <View
          testID="system-tab-large-label"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={[styles.preview, {
            bottom: height + density.targetGap, left: previewLeft, width: PREVIEW_WIDTH, padding: density.stackGap, gap: density.targetGap / 2,
            borderRadius: radius.card, backgroundColor: color.surface, boxShadow: `${highlight.surface}, ${elevation.e3}`,
          }]}
        >
          <Icon name={shown.icon} size={iconSize.hero} color={color.action} />
          <SystemText role="sectionTitle" style={styles.previewLabel}>{shown.label}</SystemText>
        </View>
      ) : null}
      {accessory ? (
        <AccessoryTuckContext.Provider value={tuck}>
          <View testID="system-tab-accessory" style={{ marginBottom: -tuck, marginHorizontal: density.targetGap }}>{accessory}</View>
        </AccessoryTuckContext.Provider>
      ) : null}
      <View testID={`${testID}-capsule`} accessibilityRole="tablist" onLayout={onLayout} style={capsule}>
        {slot > 0 ? (
          <Reanimated.View
            pointerEvents="none"
            testID="system-tab-slip"
            style={[
              styles.slip,
              {
                top: INSET, left: INSET, width: slot, height: cellHeight, borderRadius: cellHeight / 2, backgroundColor: color.selection,
                boxShadow: chrome.slipEdge,
                ...(increaseContrast ? { borderWidth: stroke.selected, borderColor: color.ink } : null),
              },
              slipStyle,
            ]}
          />
        ) : null}
        {items.map((tab) => {
          const on = tab.key === selected;
          return (
            <PressSurface
              key={tab.key}
              kind="row"
              tint={color.surfaceSunken}
              radius={cellHeight / 2}
              style={[styles.cell, { height: cellHeight, borderRadius: cellHeight / 2 }]}
              haptic={on ? undefined : 'selection'}
              onPress={() => onSelect(tab.key)}
              onLongPress={large ? () => setPreview(tab.key) : undefined}
              delayLongPress={350}
              onPressOut={() => setPreview(null)}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: on }}
              testID={`system-tab-${tab.key}`}
            >
              <Icon name={tab.icon} size={density.icon} color={on ? color.action : color.inkSoft} />
              <SystemText role="tab" tone={on ? 'action' : 'inkSoft'} numberOfLines={1}>{tab.label}</SystemText>
            </PressSurface>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch' },
  slip: { position: 'absolute' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  preview: { position: 'absolute', alignItems: 'center', zIndex: 5 },
  previewLabel: { textAlign: 'center' },
});
