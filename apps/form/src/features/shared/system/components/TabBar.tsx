// The tab bar: a floating paper capsule with four tabs, or five when Coach is enabled. The selected tab sits on a
// flat mint "slip" that slides to the new tab on the snappy spring (it jumps under Reduce Motion) and never
// stretches. Pressing a tab changes colour only (class A). An `accessory` slot above the capsule holds the
// active-workout strip. The capsule is paper at 90% and goes opaque under Reduce Transparency. It is a custom
// bar kept behind this one component so a system bar can replace it later; it is not a native tab bar.
//
// Bottom inset: the bar owns it. The root pads its bottom edge by `max(bottomInset, targetGap)`, so the capsule
// floats clear of the home indicator (and a target gap above the edge where there is none). The shell passes
// `useSafeAreaInsets().bottom` and nothing else; `tabBarFootprint` adds up what the bar and strip occupy for the
// content above them.
//
// At Large (or a large system text scale), holding a tab for 350 ms shows its icon and label enlarged above the
// bar, and letting go selects it, like the iOS large-content viewer. That view is built by hand because a custom
// bar gets no system large-content viewer. It is a timer on press-in, not `onLongPress`: RN skips `onPress` after
// a long press whenever `onLongPress` is set.
//
// Accessibility: the capsule is `tabbar` and each tab a `button` with its selected state on iOS, where RN maps
// `tablist` and `tab` to no trait; elsewhere they are `tablist` and `tab`.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type AccessibilityRole, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { Icon, iconSize, type IconName } from '../../icons';
import { PressSurface } from '../press';
import { useSlide } from '../slide';
import { useFormTheme } from '../theme';
import { chrome, elevation, highlight, pressedTint, stroke, textSizeThreshold, type Density } from '../tokens';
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
  /** The safe-area bottom inset (`useSafeAreaInsets().bottom`). The bar floats clear of it. Defaults to 0. */
  bottomInset?: number;
  style?: StyleProp<ViewStyle>;
  /** Names every part: `${testID}-capsule`, `-slip`, `-accessory`, `-large-label` and `-${tab.key}` for each tab. */
  testID?: string;
};

/** Space between the capsule edge and the slip. */
const INSET = 4;
/** Hold time before the enlarged label shows. */
const HOLD_MS = 350;
/** The enlarged label is at least this wide, whatever the label, and never wider than the bar. */
const PREVIEW_MIN_WIDTH = 96;

/** The gap between the capsule and the bottom edge of the screen: the inset, and never less than a target gap. */
function bottomGap(density: Density, bottomInset: number): number {
  return Math.max(bottomInset, density.targetGap);
}

/**
 * The height the bar occupies above the bottom edge of the screen, for padding the content that scrolls behind
 * it: the capsule, the gap below it, and with `accessory` the workout strip above it. The strip tucks a target gap
 * behind the capsule, so it adds its own height and no more. The strip's height is a minimum; text that wraps makes it
 * taller, so pass what you measure if you need it exactly.
 */
export function tabBarFootprint(density: Density, bottomInset: number, { accessory = false }: { accessory?: boolean } = {}): number {
  return density.tabBarHeight + bottomGap(density, bottomInset) + (accessory ? density.workoutStripHeight : 0);
}

export function TabBar({
  tabs, coachEnabled = false, selected, onSelect, accessory, bottomInset = 0, style, testID = 'system-tab-bar',
}: TabBarProps) {
  const { color, density, radius, large, fontScale, reduceTransparency, increaseContrast } = useFormTheme();
  const items = tabs ?? tabsFor(coachEnabled);
  const index = Math.max(0, items.findIndex((tab) => tab.key === selected));
  const [width, setWidth] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [previewWidth, setPreviewWidth] = useState(0);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const height = density.tabBarHeight;
  const slot = width > 0 && items.length > 0 ? (width - INSET * 2) / items.length : 0;
  const slipStyle = useSlide(index, slot).style;
  const cellHeight = height - INSET * 2;
  const tuck = density.targetGap;
  // The tab text never grows with the system, so a large system text scale needs the enlarged label as much as Large does.
  const enlarges = large || fontScale >= textSizeThreshold.large;
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const ios = Platform.OS === 'ios';
  const listRole: AccessibilityRole = ios ? 'tabbar' : 'tablist';
  const tabRole: AccessibilityRole = ios ? 'button' : 'tab';

  const stopHold = () => {
    if (holdTimer.current !== null) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };
  useEffect(() => stopHold, []);
  const startHold = (key: string) => {
    if (!enlarges) return;
    stopHold();
    holdTimer.current = setTimeout(() => { holdTimer.current = null; setPreview(key); }, HOLD_MS);
  };
  const endHold = () => {
    stopHold();
    setPreview(null);
    // The next label is measured afresh, so it is never placed with the last one's width.
    setPreviewWidth(0);
  };

  const capsule: ViewStyle = {
    height,
    padding: INSET,
    borderRadius: height / 2,
    flexDirection: 'row',
    backgroundColor: reduceTransparency ? color.surfaceRaised : chrome.tabBarTranslucent,
    boxShadow: `${highlight.surface}, ${chrome.tabBarShadow}`,
    ...(increaseContrast ? { borderWidth: stroke.control, borderColor: color.controlBorder } : null),
  };

  const shown = enlarges && preview !== null ? items.find((tab) => tab.key === preview) ?? null : null;
  const shownIndex = shown ? items.indexOf(shown) : 0;
  // Centred on its tab, then held inside the bar once its own width is known.
  const labelWidth = Math.min(previewWidth, width);
  const previewLeft = Math.min(Math.max(INSET + shownIndex * slot + slot / 2 - labelWidth / 2, 0), Math.max(0, width - labelWidth));

  return (
    <View testID={testID} style={[styles.root, { paddingBottom: bottomGap(density, bottomInset) }, style]}>
      {shown ? (
        <View
          testID={`${testID}-large-label`}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          onLayout={(event) => setPreviewWidth(event.nativeEvent.layout.width)}
          style={[styles.preview, {
            bottom: height + density.targetGap + bottomGap(density, bottomInset), left: previewLeft,
            minWidth: Math.min(PREVIEW_MIN_WIDTH, width || PREVIEW_MIN_WIDTH), maxWidth: width || undefined,
            padding: density.stackGap, gap: density.targetGap / 2,
            borderRadius: radius.card, backgroundColor: color.surface, boxShadow: `${highlight.surface}, ${elevation.e3}`,
            opacity: previewWidth > 0 ? 1 : 0,
          }]}
        >
          <Icon name={shown.icon} size={iconSize.hero} color={color.action} />
          <SystemText role="sectionTitle" numberOfLines={1} style={styles.previewLabel}>{shown.label}</SystemText>
        </View>
      ) : null}
      {accessory ? (
        <AccessoryTuckContext.Provider value={tuck}>
          <View testID={`${testID}-accessory`} style={{ marginBottom: -tuck, marginHorizontal: density.targetGap }}>{accessory}</View>
        </AccessoryTuckContext.Provider>
      ) : null}
      <View testID={`${testID}-capsule`} accessibilityRole={listRole} onLayout={onLayout} style={capsule}>
        {slot > 0 ? (
          <Reanimated.View
            pointerEvents="none"
            testID={`${testID}-slip`}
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
              // The selected tab sits on the slip, so its press must be darker than the slip, not than the capsule.
              tint={on ? pressedTint(color.selection) : color.surfaceSunken}
              radius={cellHeight / 2}
              style={[styles.cell, { height: cellHeight, borderRadius: cellHeight / 2 }]}
              haptic={on ? undefined : 'selection'}
              onPress={() => onSelect(tab.key)}
              onPressIn={() => startHold(tab.key)}
              onPressOut={endHold}
              accessibilityRole={tabRole}
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: on }}
              testID={`${testID}-${tab.key}`}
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
