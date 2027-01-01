import React, { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { Platform, Pressable, ScrollView, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Journey, Tab } from '../model';
import type { JourneyPort } from '../port';
import { Fade } from '../shared/Fade';
import { useTone } from './Ground';
import { Icon, type SymbolName } from './Icon';
import { ScrollTicks, spaceBar, Squeeze, useScrollTicks } from './motion';
import { color, mist, kit, measures, ramp, s, spring, type } from './tokens';

export const Layout = createContext({ width: measures.phone, large: false, scale: 1 });
export const useLayout = () => useContext(Layout);

export function T({ kind = 'body', style, ...props }: TextProps & { kind?: keyof typeof type }) {
  const { scale } = useLayout();
  const face = type[kind];
  const larger = scale > 1 ? { fontSize: face.fontSize * scale, lineHeight: face.lineHeight * scale } : null;
  // The page's own name is the first heading; everything under it is one level down.
  const level = props.accessibilityRole === 'header' && kind !== 'page' ? { 'aria-level': 2 } : null;
  return <Text dynamicTypeRamp={ramp[kind]} {...level} style={[face, larger, style]} {...props} />;
}

export function Brand() {
  return <View style={s.brand}>
    <T kind="sub">form</T>
    <Icon name="mark" size={18} tint={color.action} />
  </View>;
}

/** A scrolling page. `footer` stays pinned under it; `flush` lets art reach the screen edges. */
export function Page({ children, tab, id, footer, flush, scrollRef }: {
  children: ReactNode; tab?: boolean; id: string; footer?: ReactNode; flush?: boolean; scrollRef?: React.Ref<ScrollView>;
}) {
  const insets = useSafeAreaInsets();
  const ticks = useScrollTicks();
  const edge = useTone() === 'mist' ? mist.low : color.ground;
  return <ScrollTicks.Provider value={ticks}>
    <ScrollView testID={id} ref={scrollRef} style={[s.scroll, { marginTop: insets.top }]} showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled" scrollEventThrottle={64} onScroll={ticks.emit}
      contentContainerStyle={[s.page, flush && s.flush, { paddingBottom: tab ? measures.fade : footer ? 16 : Math.max(12, insets.bottom) }]}>
      {children}
    </ScrollView>
    {footer && <View style={[s.pinned, { backgroundColor: edge, paddingBottom: tab ? measures.fade : Math.max(12, insets.bottom) }]}>
      <Fade tint={edge} height={measures.fade} />{footer}
    </View>}
  </ScrollTicks.Provider>;
}

export function pending(data: JourneyPort) {
  if (data.locked && data.problem) return 'Resolve the pending change before continuing.';
  if (data.busy || data.locked) return 'Waiting for confirmation.';
}

type ActionProps = {
  label: string; onPress: () => void; icon?: SymbolName;
  kind?: 'primary' | 'secondary' | 'link' | 'chip';
  reason?: string; testID?: string; hint?: string; style?: StyleProp<ViewStyle>;
};

export function Action({ label, onPress, icon, kind = 'primary', reason, hint, testID, style }: ActionProps) {
  const reasonId = useId();
  const primary = kind === 'primary';
  const onMist = useTone() === 'mist';
  const tint = reason ? (onMist ? mist.soft : color.muted) : primary ? color.surface : onMist ? mist.ink : color.action;
  return <View style={style}>
    <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityHint={reason || hint}
      accessibilityState={{ disabled: !!reason }} aria-disabled={!!reason} disabled={Platform.OS !== 'web' && !!reason} testID={testID}
      {...(Platform.OS === 'web' && reason ? { 'aria-describedby': reasonId, tabIndex: 0 as const } : {})}
      onPress={() => { if (!reason) onPress(); }}
      style={[s.button, s[kind], onMist && (kind === 'secondary' || kind === 'chip') && kit.mistSecond, !!reason && (onMist ? kit.mistSecond : s.disabled)]}>
      {icon && <Icon name={icon} size={primary ? 20 : 18} tint={tint} />}
      <T kind={primary ? 'action' : kind === 'chip' ? 'small' : 'label'} style={[s.shrink, s.centered, { color: tint }]}>{label}</T>
    </Squeeze>
    {!!reason && <T kind="caption" nativeID={reasonId} style={[s.why, onMist && { color: mist.soft }]}>{reason}</T>}
  </View>;
}

export function CircleButton({ label, onPress, icon, reason }: Pick<ActionProps, 'label' | 'onPress' | 'reason'> & { icon: SymbolName }) {
  const onMist = useTone() === 'mist';
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!reason }} aria-disabled={!!reason}
    accessibilityHint={reason} disabled={Platform.OS !== 'web' && !!reason} onPress={() => { if (!reason) onPress(); }}
    style={[s.circle, onMist && kit.mistSecond, !!reason && !onMist && s.disabled]}>
    <Icon name={icon} tint={onMist ? mist.ink : reason ? color.muted : color.ink} />
  </Squeeze>;
}

const tabs = [
  ['today', 'Today'], ['plan', 'Plan'], ['progress', 'Progress'], ['coach', 'Coach'],
] as const satisfies ReadonlyArray<readonly [Tab, string]>;

/** The marker travels to the tab you choose and arrives without a bounce. */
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
  const edge = useTone() === 'mist' ? mist.low : color.ground;
  const { scale } = useLayout();
  // Larger text grows the names only as far as the longest still fits its place, so none is ever cut.
  const word = bar && scale > 1 ? { fontSize: Math.min(type.tab.fontSize * scale, (bar - 12) / tabs.length / measures.tabWord) } : null;
  return <View>
    <Fade tint={edge} height={measures.fade} />
    <View testID="tabs" accessibilityRole="tablist" style={[s.nav, { marginBottom: Math.max(12, insets.bottom) }]}
      onLayout={event => setBar(event.nativeEvent.layout.width)}>
      {bar > 0 && <TabMarker index={tabs.findIndex(([tab]) => tab === j.tab)} width={(bar - 12) / tabs.length} />}
      {tabs.map(([tab, label]) => {
        const active = j.tab === tab;
        return <Pressable key={tab} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }} aria-selected={active}
          onPress={() => j.select(tab)} {...spaceBar({ accessibilityRole: 'tab', onPress: () => j.select(tab) })} style={({ pressed }) => [s.navTab, active && !bar && s.tint, pressed && s.pressed]}>
          <Icon name={tab} size={24} tint={active ? color.action : color.muted} />
          <T kind="tab" numberOfLines={1} maxFontSizeMultiplier={1.3} style={[s.centered, word, active ? s.accent : s.muted]}>{label}</T>
        </Pressable>;
      })}
    </View>
  </View>;
}
