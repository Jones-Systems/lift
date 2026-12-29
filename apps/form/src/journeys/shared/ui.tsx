import React, { createContext, useContext, type ReactNode } from 'react';
import {
  Platform, Pressable, ScrollView, Text, useWindowDimensions, View, type TextStyle, type StyleProp, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Direction, Problem } from '../port';
import { Icon, type Glyph } from './Icon';
import { harborWeb, palettes, moods, d, type, s, type Mood } from './tokens';

const Skin = createContext<{ variant: Direction; large: boolean; mood?: Mood }>({ variant: 'tempo', large: false });
export const Appearance = Skin.Provider;
export const useVariant = () => useContext(Skin).variant;
export function useColors() {
  const { variant, mood = 'day' } = useContext(Skin);
  return variant === 'harbor' ? moods[mood] : palettes[variant];
}

export function Copy({ variant = 'body', children, color, style, live, muted, center }: {
  variant?: keyof typeof type; children: ReactNode; color?: string; style?: StyleProp<TextStyle>;
  live?: boolean; muted?: boolean; center?: boolean;
}) {
  const p = useColors();
  const scale = useContext(Skin).large ? d.large : 1;
  const t = type[variant];
  const title = variant === 'hero' || variant === 'title';
  return <Text accessibilityRole={title || variant === 'heading' ? 'header' : undefined}
    accessibilityLiveRegion={live ? 'polite' : undefined}
    style={[s.shrink, {
      color: color ?? (muted ? p.muted : p.ink), fontSize: t.size * scale, lineHeight: t.line * scale,
      letterSpacing: variant === 'hero' ? p.titleSpacing : variant === 'title' ? p.subtitleSpacing : t.space,
      fontFamily: variant === 'hero' ? p.headline : variant === 'title' ? p.title : t.face,
    }, center && s.centerText, style]}>{children}</Text>;
}

type ActionProps = {
  label: string; onPress(): void; icon?: Glyph; disabled?: boolean; testID?: string; hint?: string;
  stretch?: boolean; destructive?: boolean;
};

export function Action({ label, onPress, icon, tint, slim, disabled, testID, hint, stretch, destructive }: ActionProps & {
  tint?: boolean; slim?: boolean;
}) {
  const p = useColors();
  const ink = tint ? destructive ? p.alert : p.action : p.white;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint}
    accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} testID={testID}
    style={({ pressed }) => [s.action, slim && s.slim, stretch && s.fill,
      { backgroundColor: tint ? destructive ? p.errorBg : p.tint : destructive ? p.alert : pressed ? p.down : p.action, borderRadius: p.buttonRadius },
      disabled && s.dim, tint && pressed && s.pressed]}>
    {icon && <Icon name={icon} color={ink} />}
    <Copy center color={ink} variant={slim ? 'label' : 'action'}>{label}</Copy>
  </Pressable>;
}

export function Link({ label, onPress, icon, disabled, hint, destructive, testID }: ActionProps) {
  const p = useColors();
  const color = destructive ? p.alert : p.action;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} disabled={disabled}
    accessibilityState={{ disabled: !!disabled }} onPress={onPress} testID={testID}
    style={({ pressed }) => [s.link, disabled && s.dim, pressed && s.pressed]}>
    {icon && <Icon name={icon} color={color} size={17} />}
    <Copy color={color} variant="label">{label}</Copy>
  </Pressable>;
}

export function CircleButton({ label, icon, onPress, disabled, active, plain, destructive }: ActionProps & {
  icon: Glyph; active?: boolean; plain?: boolean;
}) {
  const p = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, selected: active }}
    disabled={disabled} onPress={onPress} style={({ pressed }) => [s.round, { backgroundColor: active ? p.action : plain ? p.transparent : p.light },
      pressed && s.pressed, disabled && s.dim]}>
    <Icon name={icon} color={active ? p.white : destructive ? p.alert : p.ink} size={21} />
  </Pressable>;
}

export function Choice({ label, icon, selected, onPress, disabled, hint }: ActionProps & { selected: boolean }) {
  const p = useColors();
  const ink = selected ? p.white : p.ink;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} disabled={disabled}
    accessibilityState={{ selected, disabled: !!disabled }} style={({ pressed }) => [
      s.chip, { backgroundColor: selected ? p.ink : p.light }, pressed && s.pressed, disabled && s.dim,
    ]}>
    {(icon || selected) && <Icon name={selected ? 'check' : icon!} color={ink} size={16} />}
    <Copy variant="label" color={ink}>{label}</Copy>
  </Pressable>;
}

type RowProps = {
  label: string; detail?: string; icon?: Glyph; onPress?: () => void; disabled?: boolean;
  trailing?: ReactNode; start?: ReactNode; selected?: boolean; hint?: string; external?: boolean;
};

export function Row({ label, detail, icon, onPress, disabled, trailing, start, selected, hint, external }: RowProps) {
  const p = useColors();
  const content = <>
    {start ?? (icon && <View style={[s.icon, { backgroundColor: p.tint }]}><Icon name={icon} color={p.action} /></View>)}
    <View style={[s.fill, s.tiny]}>
      <Copy variant="action">{label}</Copy>
      {!!detail && <Copy variant="note" muted>{detail}</Copy>}
    </View>
    {trailing ?? (onPress && <Icon name={selected ? 'check' : external ? 'link' : 'next'} size={19} color={selected ? p.action : p.muted} />)}
  </>;
  const edge = { borderBottomColor: p.rule };
  if (!onPress) return <View style={[s.list, edge]}>{content}</View>;
  return <Pressable accessibilityRole="button" accessibilityHint={hint}
    accessibilityState={{ disabled: !!disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.list, edge, pressed && s.pressed, disabled && s.dim]}>{content}</Pressable>;
}

export function Well({ children, tint, style }: { children: ReactNode; tint?: boolean; style?: StyleProp<ViewStyle> }) {
  const p = useColors();
  return <View style={[s.tile, { borderRadius: p.radius, backgroundColor: tint ? p.tint : p.light }, style]}>{children}</View>;
}

export function Notice({ issue }: { issue: Problem }) {
  const p = useColors();
  return <View accessibilityRole="alert" style={[s.notice, s.close, { backgroundColor: p.errorBg, shadowColor: p.shadow }]}>
    <Copy variant="label" color={p.alert} live>{issue.message}</Copy>
    {/* Retry sits inside the alert, directly under the action that failed; entered values stay put. */}
    {(issue.dismiss || issue.retry) && <View style={s.noticeActions}>
      {issue.retry && <Action slim icon="replay" label={issue.label ?? 'Try again'} onPress={issue.retry} />}
      {issue.dismiss && <Link label="Dismiss" onPress={issue.dismiss} />}
    </View>}
  </View>;
}

export function Screen({ title, kicker, onBack, children, right, footer, root, scrollKey, onScroll, initialY = 0 }: {
  title: string; kicker?: string; onBack?: () => void; children: ReactNode; right?: ReactNode; footer?: ReactNode;
  root?: boolean; scrollKey?: string; onScroll?: (position: number) => void; initialY?: number;
}) {
  const p = useColors();
  const { top, bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // Harbor's pages share one color and one header line, and their lists dissolve above a pinned bar.
  const harbor = useContext(Skin).variant === 'harbor', web = Platform.OS === 'web';
  const head = Math.max(harbor && web && height >= harborWeb.tall ? harborWeb.top : d.top, top);
  const large = useContext(Skin).large;
  const paddingHorizontal = p.inset;
  const extra = root ? d.compact : Math.max(d.top, bottom);
  const action = onBack && <CircleButton label="Back" icon="back" onPress={onBack} />;
  const heading = <Copy variant="hero" style={s.sectionTitle}>{title}</Copy>;
  const tail = footer && <View style={[s.bottom, { paddingHorizontal, paddingBottom: extra, borderTopColor: harbor && web ? p.transparent : p.rule }]}>{footer}</View>;
  return <View style={[s.fill, { backgroundColor: p.page, paddingTop: head }]}>
    {(action || right || kicker) && <View style={[s.bar, { paddingHorizontal }]}>
      {action}
      {kicker && <Copy variant="label" muted>{kicker}</Copy>}
      <View style={s.fill} />
      {right}
    </View>}
    <ScrollView key={scrollKey} style={[s.fill, harbor && web && harborWeb.dissolve]} showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      contentOffset={initialY > 0 ? { x: 0, y: initialY } : undefined}
      scrollEventThrottle={60} onScroll={onScroll ? e => onScroll(e.nativeEvent.contentOffset.y) : undefined}
      contentContainerStyle={[s.scroll, { paddingHorizontal, paddingBottom: footer && !large ? d.space : extra + d.space }]}>
      {heading}
      {children}
      {large && footer}
    </ScrollView>
    {!large && tail}
  </View>;
}
