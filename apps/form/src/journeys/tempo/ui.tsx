import React, { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { Platform, Pressable, ScrollView, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Journey, Tab } from '../model';
import type { JourneyPort } from '../port';
import { Fade } from '../shared/Fade';
import { Icon, type SymbolName } from './Icon';
import { ScrollTicks, spaceBar, Squeeze, useScrollTicks } from './motion';
import { color, kit, measures, ramp, s, spring, type } from './tokens';

export const Layout = createContext({ width: measures.phone, large: false, scale: 1 });
export const useLayout = () => useContext(Layout);

export function T({ kind = 'body', style, ...props }: TextProps & { kind?: keyof typeof type }) {
  const { scale } = useLayout();
  const face = type[kind];
  const larger = scale > 1 ? { fontSize: face.fontSize * scale, lineHeight: face.lineHeight * scale } : null;
  return <Text dynamicTypeRamp={ramp[kind]} style={[face, larger, style]} {...props} />;
}

export function Brand() {
  return <View style={s.brand}>
    <T kind="sub">form</T>
    <Icon name="mark" size={18} tint={color.action} />
  </View>;
}

/** Form's three slanted marks, used wherever Tempo wants a beat. */
export function Slashes({ tints = [color.blue, color.blue, color.done], size = 20 }: { tints?: string[]; size?: number }) {
  return <View style={kit.slashes} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {tints.map((tint, i) => <View key={i} style={[kit.slash, { backgroundColor: tint, height: size, width: size * 0.45 }]} />)}
  </View>;
}

/** A scrolling page. `footer` stays pinned under it; `flush` lets art reach the screen edges. */
export function Page({ children, tab, id, footer, flush, scrollRef }: {
  children: ReactNode; tab?: boolean; id: string; footer?: ReactNode; flush?: boolean; scrollRef?: React.Ref<ScrollView>;
}) {
  const insets = useSafeAreaInsets();
  const ticks = useScrollTicks();
  return <ScrollTicks.Provider value={ticks}>
    <ScrollView testID={id} ref={scrollRef} style={[s.scroll, { marginTop: insets.top }]} showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled" scrollEventThrottle={64} onScroll={ticks.emit}
      contentContainerStyle={[s.page, flush && s.flush, { paddingBottom: tab ? measures.fade : footer ? 16 : Math.max(12, insets.bottom) }]}>
      {children}
    </ScrollView>
    {footer && <View style={[s.pinned, { paddingBottom: tab ? measures.fade : Math.max(12, insets.bottom) }]}>
      <Fade tint={color.surface} height={measures.fade} />{footer}
    </View>}
  </ScrollTicks.Provider>;
}

export function pending(data: JourneyPort) {
  if (data.locked && data.problem) return 'Resolve the pending change before continuing.';
  if (data.busy || data.locked) return 'Waiting for confirmation.';
}

type ActionProps = {
  label: string; onPress: () => void; icon?: SymbolName;
  kind?: 'primary' | 'secondary' | 'lime' | 'link' | 'chip';
  reason?: string; testID?: string; hint?: string; style?: StyleProp<ViewStyle>;
};

export function Action({ label, onPress, icon, kind = 'primary', reason, hint, testID, style }: ActionProps) {
  const reasonId = useId();
  const primary = kind === 'primary';
  const tint = reason ? color.muted : primary ? color.surface : kind === 'lime' ? color.ink : color.action;
  return <View style={style}>
    <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityHint={reason || hint}
      accessibilityState={{ disabled: !!reason }} aria-disabled={!!reason} disabled={Platform.OS !== 'web' && !!reason} testID={testID}
      {...(Platform.OS === 'web' && reason ? { 'aria-describedby': reasonId, tabIndex: 0 as const } : {})}
      onPress={() => { if (!reason) onPress(); }}
      style={[s.button, kind === 'lime' ? kit.lime : s[kind], !!reason && s.disabled]}>
      {icon && <Icon name={icon} size={primary ? 20 : 18} tint={tint} />}
      <T kind={primary || kind === 'lime' ? 'action' : kind === 'chip' ? 'small' : 'label'} style={[s.shrink, s.centered, { color: tint }]}>{label}</T>
    </Squeeze>
    {!!reason && <T kind="caption" nativeID={reasonId} style={s.why}>{reason}</T>}
  </View>;
}

export function CircleButton({ label, onPress, icon, reason }: Pick<ActionProps, 'label' | 'onPress' | 'reason'> & { icon: SymbolName }) {
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!reason }} aria-disabled={!!reason}
    accessibilityHint={reason} disabled={Platform.OS !== 'web' && !!reason} onPress={() => { if (!reason) onPress(); }}
    style={[s.circle, !!reason && s.disabled]}>
    <Icon name={icon} tint={reason ? color.muted : color.ink} />
  </Squeeze>;
}

const tabs = [
  ['today', 'Today'], ['plan', 'Plan'], ['progress', 'Progress'], ['coach', 'Coach'],
] as const satisfies ReadonlyArray<readonly [Tab, string]>;

/** The marker is a band: it stretches toward the tab you choose, then lets go. */
function TabMarker({ index, width }: { index: number; width: number }) {
  const quiet = useReduceMotion();
  const head = useSharedValue(index), tail = useSharedValue(index);
  useEffect(() => {
    head.value = quiet ? index : withSpring(index, spring.press);
    tail.value = quiet ? index : withSpring(index, spring.settle);
  }, [head, index, quiet, tail]);
  const moving = useAnimatedStyle(() => ({
    width: width * (1 + Math.abs(head.value - tail.value)),
    transform: [{ translateX: Math.min(head.value, tail.value) * width }],
  }));
  return <Animated.View pointerEvents="none" style={[kit.tabPill, moving]} />;
}

export function Tabs({ j }: { j: Journey }) {
  const insets = useSafeAreaInsets();
  const [bar, setBar] = useState(0);
  return <View>
    <Fade tint={color.surface} height={measures.fade} />
    <View testID="tabs" accessibilityRole="tablist" style={[s.nav, { marginBottom: Math.max(12, insets.bottom) }]}
      onLayout={event => setBar(event.nativeEvent.layout.width)}>
      {bar > 0 && <TabMarker index={tabs.findIndex(([tab]) => tab === j.tab)} width={(bar - 12) / tabs.length} />}
      {tabs.map(([tab, label]) => {
        const active = j.tab === tab;
        return <Pressable key={tab} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }} aria-selected={active}
          onPress={() => j.select(tab)} {...spaceBar({ accessibilityRole: 'tab', onPress: () => j.select(tab) })} style={({ pressed }) => [s.navTab, active && !bar && s.tint, pressed && s.pressed]}>
          <Icon name={tab} size={24} tint={active ? color.action : color.muted} />
          <T kind="tab" numberOfLines={1} maxFontSizeMultiplier={1.3} style={[s.centered, active ? s.accent : s.muted]}>{label}</T>
        </Pressable>;
      })}
    </View>
  </View>;
}
