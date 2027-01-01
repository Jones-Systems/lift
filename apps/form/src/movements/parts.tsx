// The small pieces the library is made of. Each reads its colors from the Look, so a change of look reaches all of them.
import React, { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { Txt } from '../features/shared/ui';
import type { Family, Level } from './contract';
import { levelName } from './data/levels';
import { familyName } from './find';
import { Icon, type IconName } from './icons';
import { box, k, shapes, space } from './library.tokens';
import { useLook } from './look';

export function Tap({ label, onPress, children, style, testID, role = 'button', selected, checked, expanded, hint }: {
  label: string; onPress(): void; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string; role?: 'button' | 'radio' | 'switch';
  selected?: boolean; checked?: boolean; expanded?: boolean; hint?: string;
}) {
  return <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ selected, checked, expanded }} onPress={onPress}
    style={({ pressed }) => [style, pressed && s.pressed]}>{children}</Pressable>;
}

/** The shape of a body part, large behind a person or small beside words. It never stands without the part's name near it. */
export function AreaShape({ area, size, style }: { area: Family; size: number; style?: StyleProp<ViewStyle> }) {
  const { areas } = useLook();
  return <Svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} style={style} accessible={false}><Path d={shapes[area]} fill={areas[area]} /></Svg>;
}

/** Four rising bars, filled up to the level. */
export function LevelBars({ level }: { level: Level }) {
  const { ink, line } = useLook(), wide = k.barWide * 4 + k.barGap * 3, high = k.barLow + k.barStep * 3;
  return <Svg width={wide} height={high} accessible={false}>
    {[0, 1, 2, 3].map(i => { const h = k.barLow + k.barStep * i; return <Rect key={i} x={i * (k.barWide + k.barGap)} y={high - h} width={k.barWide} height={h} rx={1} fill={i < level ? ink : line} />; })}
  </Svg>;
}
export function LevelTag({ level, strong }: { level: Level; strong?: boolean }) {
  const { ink } = useLook();
  return <View style={s.tag}><LevelBars level={level} /><Txt role={strong ? 'bodyStrong' : 'caption'} style={{ color: ink }}>{levelName[level]}</Txt></View>;
}
export function AreaTag({ area }: { area: Family }) {
  const { ink } = useLook();
  return <View style={s.tag}><AreaShape area={area} size={k.mark} /><Txt role="bodyStrong" style={{ color: ink }}>{familyName[area]}</Txt></View>;
}

export function Button({ label, onPress, quiet, icon, testID }: { label: string; onPress(): void; quiet?: boolean; icon?: IconName; testID?: string }) {
  const look = useLook(), color = quiet ? look.ink : look.onAction;
  return <Tap label={label} onPress={onPress} testID={testID} style={[s.button, { backgroundColor: quiet ? look.quiet : look.action }]}>
    {icon && <Icon name={icon} color={color} />}<Txt role="button" style={[s.center, { color }]}>{label}</Txt>
  </Tap>;
}
/** Words that do something, for the quieter choices. */
export function TextButton({ label, spoken, onPress, testID, icon }: { label: string; spoken?: string; onPress(): void; testID?: string; icon?: IconName }) {
  const { action } = useLook();
  return <Tap label={spoken ?? label} onPress={onPress} testID={testID} style={s.textButton}><Txt role="bodyStrong" style={[s.shrink, { color: action }]}>{label}</Txt>{icon && <Icon name={icon} size={k.iconSmall} color={action} />}</Tap>;
}
export function IconButton({ icon, label, onPress, on, bare, testID, filled }: { icon: IconName; label: string; onPress(): void; on?: boolean; filled?: boolean; /** No ground behind it. */ bare?: boolean; testID?: string }) {
  const look = useLook();
  return <Tap label={label} onPress={onPress} testID={testID} selected={on} style={[s.round, { backgroundColor: bare ? undefined : on ? look.ink : look.quiet }]}>
    <Icon name={icon} filled={filled} color={on && !bare ? look.page : filled ? look.heat : look.ink} />
  </Tap>;
}
/** One choice among a few. Dark with a check when it is the chosen one. */
export function Pill({ label, on, onPress, testID, role = 'radio', menu, spoken }: { label: string; spoken?: string; on: boolean; onPress(): void; testID?: string; role?: 'radio' | 'button'; /** Opens more choices. */ menu?: boolean }) {
  const look = useLook(), color = on ? look.page : look.ink;
  return <Tap role={role} label={spoken ?? label} checked={role === 'radio' ? on : undefined} selected={role === 'button' ? on : undefined} onPress={onPress} testID={testID} style={[s.pill, { backgroundColor: on ? look.ink : look.quiet }]}>
    {on && !menu && <Icon name="check" size={k.iconSmall} color={color} />}<Txt role="bodyStrong" style={{ color }}>{label}</Txt>{menu && <Icon name="down" size={k.iconSmall} color={color} />}
  </Tap>;
}

/** More choices, over the lower part of the screen. */
export function Sheet({ title, close, calm, bottom, inside, footer, children }: { /** The host already drew the sheet around this. */ inside?: boolean; title: string; close(): void; calm: boolean; bottom: number; /** Stays in reach while the rest scrolls. */ footer?: ReactNode; children: ReactNode }) {
  const look = useLook(), up = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (!calm) Animated.timing(up, { toValue: 1, duration: k.sheetMs, useNativeDriver: false }).start(); }, [calm, up]);
  useEffect(() => {
    if (inside || typeof document === 'undefined') return undefined;
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
  }, [close, inside]);
  const body = <>
    <ScrollView style={s.scroll} contentContainerStyle={[s.sheetBody, { paddingBottom: footer ? space.s16 : bottom + space.s16 }]}>{children}</ScrollView>
    {footer ? <View style={[s.footer, { borderTopColor: look.line, paddingBottom: bottom + space.s12 }]}>{footer}</View> : null}
  </>;
  if (inside) return body;
  return <View style={s.cover} accessibilityViewIsModal testID="sheet">
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: look.scrim, opacity: up }]}><Pressable accessibilityLabel="Close" accessibilityRole="button" style={s.fill} onPress={close} /></Animated.View>
    <Animated.View style={[s.sheet, { backgroundColor: look.page, opacity: up, transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [k.button, 0] }) }] }]}>
      <View style={s.sheetHead}><Txt role="sectionTitle" accessibilityRole="header" style={[s.fill, { color: look.ink }]}>{title}</Txt><IconButton icon="close" label="Close" onPress={close} testID="sheet-close" /></View>
      {body}
    </Animated.View>
  </View>;
}

const s = StyleSheet.create({
  pressed: { opacity: k.faded + (1 - k.faded) / 2, transform: [{ scale: k.pressed }] }, fill: { flex: 1 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center', flexShrink: 1 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  button: { minHeight: k.button, borderRadius: k.sheetTop, paddingHorizontal: space.s20, paddingVertical: space.s12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8 },
  textButton: { minHeight: k.target, flexDirection: 'row', alignItems: 'center', gap: space.s4, alignSelf: 'flex-start' },
  round: { width: k.target, height: k.target, borderRadius: k.radius, alignItems: 'center', justifyContent: 'center' },
  pill: { minHeight: k.target, borderRadius: k.radius, paddingHorizontal: space.s16, flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  cover: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  sheet: { maxHeight: `${k.sheet * 100}%`, borderTopLeftRadius: k.sheetTop, borderTopRightRadius: k.sheetTop, paddingTop: space.s16 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: k.gutter, paddingBottom: space.s8 }, scroll: { flexShrink: 1 }, footer: { paddingHorizontal: k.gutter, paddingTop: space.s12, borderTopWidth: k.hair }, sheetBody: { paddingHorizontal: k.gutter, gap: space.s8 },
});
