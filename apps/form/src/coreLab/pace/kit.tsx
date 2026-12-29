import { useEffect, useRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { PaceScroll, run, settle, Tap, useStill } from './motion';
import { toneOf } from './model';
import { p } from './pace.tokens';
import { useSkin } from './skin';
import { previewText, useTextScale } from './textSize';
import { useSheetKeys } from './web';

export { p } from './pace.tokens';
export { useDeep, useSkin } from './skin';
export { useTextScale } from './textSize';
export type LaneTone = 'ochre' | 'clay' | 'teal' | 'moss' | 'slate';
const tones: LaneTone[] = ['ochre', 'clay', 'teal', 'moss', 'slate'];

/** Each exercise keeps one colour everywhere: the plan, the workout, the finish and the charts. */
export function laneOf(index: number, color: Record<string, string> = p.color) {
  const tone = tones[((index % tones.length) + tones.length) % tones.length];
  return { tone, fill: color[tone], bed: color[`${tone}Bed`], deep: color[`${tone}Deep`] };
}

/** The colours of one exercise, the same on every screen. */
export const laneFor = (move: { id: string; tone?: number }, color?: Record<string, string>) => laneOf(toneOf(move), color);

/** Text is larger than standard. Side-by-side pieces should stack. */
export const useLarge = () => useTextScale() > 1.2;

type Role = keyof typeof p.type;
export function Txt({ children, role = 'body', color, center, style, lines, header, live }: {
  children: ReactNode; role?: Role; color?: string; center?: boolean; style?: StyleProp<TextStyle>; lines?: number; header?: boolean; live?: boolean;
}) {
  const { theme } = useSkin();
  const heading = role === 'hero' || role === 'display' || role === 'title' || role === 'lead';
  const [fontSize, lineHeight, letterSpacing] = p.type[role].map(size => size * previewText);
  return (
    <Text accessibilityRole={header ?? (role === 'display' || role === 'title') ? 'header' : undefined} numberOfLines={lines}
      accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[{ fontSize, lineHeight, letterSpacing, color: color ?? theme.ink, fontFamily: heading ? p.theme.display : role === 'button' ? p.font.strong : role === 'strong' ? p.theme.bold : p.theme.body },
        center && s.centerText, s.shrink, style]}>
      {children}
    </Text>
  );
}

type ButtonKind = 'primary' | 'soft' | 'plain';
/** A rounded button. `label` is what is read aloud; `text` can be shorter. */
export function Button({ label, text, onPress, kind = 'primary', icon, trail, disabled, grow, compact, testID, hint, style }: {
  label: string; text?: string; onPress(): void; kind?: ButtonKind; icon?: IconName; trail?: IconName; disabled?: boolean;
  grow?: boolean; compact?: boolean; testID?: string; hint?: string; style?: StyleProp<ViewStyle>;
}) {
  const { theme, color } = useSkin();
  const [fill, ink] = { primary: [theme.action, theme.onAction], soft: [theme.soft, theme.ink], plain: [color.clear, theme.accent] }[kind];
  return (
    <Tap label={label} hint={hint} onPress={onPress} disabled={disabled} testID={testID}
      style={[s.button, (compact || kind === 'plain') && s.compact, { backgroundColor: fill }, disabled && s.off, grow && s.grow, style]}>
      {icon && <View style={s.icon}><Icon name={icon} size={p.size.iconS + 2} color={ink} /></View>}
      <Txt role={compact ? 'strong' : 'button'} color={ink} center>{text ?? label}</Txt>
      {trail && <View style={s.icon}><Icon name={trail} size={p.size.iconS + 2} color={ink} /></View>}
    </Tap>
  );
}

/** A round control with only an icon. `label` is required because nothing is printed. */
export function Round({ icon, label, onPress, fill, ink, size = p.size.touch, disabled, testID, hint }: {
  icon: IconName; label: string; onPress(): void; fill?: string; ink?: string; size?: number; disabled?: boolean; testID?: string; hint?: string;
}) {
  const { theme } = useSkin();
  return (
    <Tap label={label} hint={hint} onPress={onPress} disabled={disabled} testID={testID} give={0.9}
      style={[s.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: fill ?? theme.soft }, disabled && s.off]}>
      <Icon name={icon} size={Math.round(size * 0.46)} color={ink ?? theme.ink} />
    </Tap>
  );
}

/** One option in a row of choices. */
export function Choice({ label, text, selected, onPress, tone, role = 'radio', grow, testID }: {
  label: string; text?: string; selected: boolean; onPress(): void; tone?: string; role?: 'radio' | 'button' | 'tab'; grow?: boolean; testID?: string;
}) {
  const { theme } = useSkin();
  return (
    <Tap label={label} role={role} state={role === 'radio' ? { checked: selected } : { selected }} feel="selection" onPress={onPress} testID={testID}
      style={[s.choice, grow && s.grow, { backgroundColor: selected ? tone ?? theme.ink : theme.card }]}>
      <Txt role="strong" color={selected && !tone ? theme.paper : theme.ink} center>{text ?? label}</Txt>
    </Tap>
  );
}

/** Top of a page: a title or a way back, with room for one or two controls. */
export function Head({ title, back, backLabel = 'Back', children }: { title?: string; back?(): void; backLabel?: string; children?: ReactNode }) {
  return (
    <View style={s.head}>
      <View style={s.lead}>
        {back && <Round icon="chevron-left" label={backLabel} onPress={back} />}
        {!!title && <Txt role="display">{title}</Txt>}
      </View>
      {children && <View style={s.tools}>{children}</View>}
    </View>
  );
}

/** A scrolling page with Pace's side margins. Marks inside wake up as they are reached. */
export function Page({ children, testID, foot, style }: { children: ReactNode; testID?: string; foot?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={s.page}>
      <PaceScroll testID={testID} style={s.page} contentContainerStyle={[s.content, style]}>{children}</PaceScroll>
      {foot && <View style={s.foot}>{foot}</View>}
    </View>
  );
}

/** A sheet that rises from the bottom of the phone. Tapping outside closes it, and so does its close button. */
export function Sheet({ title, detail, children, footer, onClose, testID }: {
  title: string; detail?: string; children: ReactNode; footer?: ReactNode; onClose(): void; testID?: string;
}) {
  const still = useStill();
  const { theme, color } = useSkin();
  const layer = useRef<View>(null);
  useSheetKeys(layer, onClose);
  const up = useSharedValue(still ? 1 : 0);
  useEffect(() => { up.value = still ? withTiming(1, run(120)) : withSpring(1, settle); }, [still, up]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 220 }] }));
  const dim = useAnimatedStyle(() => ({ opacity: Math.min(1, up.value) }));
  return (
    <View ref={layer} style={[StyleSheet.absoluteFill, s.layer]} testID={testID} accessibilityViewIsModal onAccessibilityEscape={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, dim]}>
        <Tap role="none" give={1} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: color.scrim }]}><View /></Tap>
      </Animated.View>
      <Animated.View style={[s.sheet, { backgroundColor: theme.paper }, rise]}>
        <View style={s.sheetHead}>
          <View style={s.titles}>
            <Txt role="title">{title}</Txt>
            {!!detail && <Txt role="detail" color={theme.muted}>{detail}</Txt>}
          </View>
          <Round icon="x" label="Close" onPress={onClose} />
        </View>
        <ScrollView style={s.sheetBody} contentContainerStyle={s.sheetContent} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        {footer && <View style={s.sheetFoot}>{footer}</View>}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  centerText: { textAlign: 'center' },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  off: { opacity: p.alpha.rest },
  button: {
    minHeight: p.size.button, borderRadius: p.radius.xl, paddingHorizontal: p.space.xl, paddingVertical: p.space.sm,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: p.space.s,
  },
  compact: { minHeight: p.size.touch, paddingHorizontal: p.space.ml, paddingVertical: p.space.s },
  round: { alignItems: 'center', justifyContent: 'center' },
  choice: { minHeight: p.size.touch, minWidth: p.size.touch, paddingHorizontal: p.space.ml, paddingVertical: p.space.s, borderRadius: p.radius.xl, alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: p.space.s, minHeight: p.size.touch },
  lead: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, flexShrink: 1 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  page: { flex: 1, minHeight: 0 },
  content: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.xl, gap: p.space.ml },
  foot: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.m },
  layer: { justifyContent: 'flex-end', zIndex: p.layer.sheet },
  sheet: {
    maxHeight: `${p.percent.sheet}%` as const, borderTopLeftRadius: p.radius.xl, borderTopRightRadius: p.radius.xl,
    paddingTop: p.space.l, paddingHorizontal: p.space.l, gap: p.space.s,
    // The spring can carry the sheet a little past its rest. Paper continues below it.
    marginBottom: -p.space.xxl, paddingBottom: p.space.xxl,
  },
  icon: { flexShrink: 0 },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', gap: p.space.s, minHeight: p.size.touch },
  titles: { flex: 1 },
  sheetBody: { flexGrow: 0, flexShrink: 1 },
  sheetContent: { gap: p.space.m, paddingVertical: p.space.s },
  sheetFoot: { paddingTop: p.space.s, paddingBottom: p.space.ml, gap: p.space.s },
});
