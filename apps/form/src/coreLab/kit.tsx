import { tokens as v3 } from '../features/shared/editions.tokens';
import { useId, useRef, useState, type ReactNode } from 'react';
import {
  Pressable, StyleSheet, Text, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent,
  type StyleProp, type TextStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from '../features/shared/icons';
import type { Theme } from './contract';

const sizes = {
  display: { fontSize: v3.typeSize.pt36, lineHeight: v3.leading.pt40, letterSpacing: v3.tracking.tight125 },
  title: { fontSize: v3.typeSize.pt24, lineHeight: v3.leading.pt29, letterSpacing: v3.tracking.tight55 },
  body: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt23 },
  strong: { fontSize: v3.typeSize.pt18, lineHeight: v3.leading.pt24 },
  caption: { fontSize: v3.typeSize.pt15, lineHeight: v3.leading.pt20 },
} as const;

export function Type({ theme, children, role = 'body', color, style }: {
  theme: Theme; children: ReactNode; role?: keyof typeof sizes; color?: string; style?: StyleProp<TextStyle>;
}) {
  const heading = role === 'display' || role === 'title';
  const fontFamily = heading ? theme.display : role === 'strong' ? theme.bold : theme.body;
  return (
    <Text accessibilityRole={heading ? 'header' : undefined}
      style={[sizes[role], { color: color ?? theme.ink, fontFamily }, style]}>
      {children}
    </Text>
  );
}

/**
 * Keeps each hyphenated word, such as check-ins, on one line. A word joiner after the hyphen
 * stops a wrap there without a visible mark; the edition fonts have no non-breaking hyphen.
 * Use it for visible text only and give the control its plain wording as the spoken label.
 */
export const unbroken = (text: string) => text.replace(/([A-Za-z])-(?=[A-Za-z])/g, '$1-\u2060');

type ActionKind = 'primary' | 'quiet' | 'outline' | 'tonal';

/** `text` is the visible wording when it must be shorter than the spoken `label`. */
export function Action({ theme, label, text, icon, onPress, kind = 'primary', disabled = false, testID, hint, fill = false }: {
  theme: Theme; label: string; text?: string; icon?: IconName; onPress(): void; kind?: ActionKind;
  disabled?: boolean; testID?: string; hint?: string; fill?: boolean;
}) {
  const primary = kind === 'primary';
  const tonal = kind === 'tonal';
  // A disabled primary keeps its color at half strength, so it still reads as the main action
  // and never as a twin of the tonal Cancel beside it.
  const faded = disabled && primary;
  const color = faded ? theme.onAction : disabled ? theme.muted : primary ? theme.onAction : tonal ? theme.ink : theme.action;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} testID={testID}
      accessibilityState={{ disabled }} onPress={onPress}
      style={({ pressed }) => [s.button, fill && s.fill, {
        minHeight: kind === 'quiet' ? v3.size.pt46 : tonal ? v3.size.pt50 : v3.size.pt55,
        backgroundColor: primary ? theme.action : tonal ? theme.soft : v3.color.transparent,
        borderWidth: kind === 'outline' ? v3.stroke.outline : 0,
        borderColor: theme.action,
        borderRadius: theme.id === 'pace' ? theme.radius : v3.radius.r36,
        opacity: faded ? v3.alpha.a50 : pressed ? v3.alpha.a75 : 1,
      }]}>
      {icon && <Icon name={icon} size={20} color={color} />}
      <Type theme={theme} role="strong" color={color} style={s.label}>{text ?? label}</Type>
    </Pressable>
  );
}

/**
 * Two secondary actions that carry the same visual weight. They share a row
 * while both labels fit and stack at full width when they do not.
 */
export function Pair({ children, stacked = false }: { children: ReactNode; stacked?: boolean }) {
  return <View style={stacked ? s.pairStacked : s.pair}>{children}</View>;
}

/**
 * Reports whether a scroll view has content hidden below its bottom edge. Spread `scrollProps`
 * onto the scroll view and pass `beneath` to the DockEdge of the dock under it. Pass the scroll
 * view's key when it has one, so a remounted view is measured afresh.
 */
export function useScrollEdge(scrollKey?: string) {
  const metrics = useRef({ height: 0, content: 0, offset: 0, scrollKey });
  // A new scroll view, such as one keyed to another screen, starts at the top.
  if (metrics.current.scrollKey !== scrollKey) metrics.current = { height: 0, content: 0, offset: 0, scrollKey };
  const [beneath, setBeneath] = useState(false);
  const update = (change: Partial<typeof metrics.current>) => {
    const { height, content, offset } = Object.assign(metrics.current, change);
    setBeneath(height > 0 && content - offset - height > 1);
  };
  return {
    beneath,
    scrollProps: {
      scrollEventThrottle: 16,
      onLayout: (event: LayoutChangeEvent) => update({ height: event.nativeEvent.layout.height }),
      onContentSizeChange: (_width: number, height: number) => update({ content: height }),
      onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => update({ offset: event.nativeEvent.contentOffset.y }),
    },
  };
}

/**
 * The top edge of a bottom dock while content scrolls beneath it. The content fades into the
 * page over a short distance and meets a hairline, so a card is never cut flush against the
 * dock's buttons. Place it first inside the dock. Decorative: it takes no touches.
 */
export function DockEdge({ theme, beneath }: { theme: Theme; beneath: boolean }) {
  const fade = `dock-fade${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  if (!beneath) return null;
  return (
    <View testID="dock-edge" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={s.edge}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={theme.paper} stopOpacity={0} />
            <Stop offset="1" stopColor={theme.paper} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${fade})`} />
      </Svg>
      <View style={[s.edgeLine, { backgroundColor: theme.line }]} />
    </View>
  );
}

/**
 * Feedback that takes its own row in the page. It never floats over a
 * primary action, a dock or an inline Retry.
 */
export function Notice({ theme, tone = 'saved', title, detail, children, onClose, testID }: {
  theme: Theme; tone?: 'saved' | 'failed' | 'info'; title: string; detail?: string; children?: ReactNode;
  onClose?(): void; testID?: string;
}) {
  const failed = tone === 'failed';
  const ink = failed ? theme.accent : theme.action;
  return (
    <View testID={testID} accessibilityRole={failed ? 'alert' : undefined} accessibilityLiveRegion={failed ? 'assertive' : 'polite'}
      style={[s.notice, { backgroundColor: theme.card, borderColor: failed ? theme.accent : theme.line, borderRadius: theme.id === 'pace' ? v3.radius.r12 : v3.radius.r16 }]}>
      <View style={s.noticeRow}>
        <Icon name={failed ? 'octagon-alert' : tone === 'info' ? 'calendar-clock' : 'circle-check'} size={20} color={ink} />
        <View style={s.noticeText}>
          <Type theme={theme} role="strong" style={s.noticeTitle}>{title}</Type>
          {!!detail && <Type theme={theme} role="caption" color={theme.muted}>{detail}</Type>}
        </View>
        {onClose && (
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onClose}
            style={({ pressed }) => [s.dismiss, pressed && { opacity: v3.alpha.a60 }]}>
            <Icon name="x" size={18} color={theme.muted} />
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

export function Back({ theme, onPress, label = 'Back' }: {
  theme: Theme; onPress(): void; label?: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [s.back, { opacity: pressed ? v3.alpha.a60 : 1 }]}>
      <Icon name="chevron-left" size={22} color={theme.ink} />
      <Type theme={theme} role="strong" style={s.backText}>{label}</Type>
    </Pressable>
  );
}

export function Tick({ theme, checked }: { theme: Theme; checked: boolean }) {
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
      style={[s.tick, { backgroundColor: checked ? theme.action : 'transparent', borderColor: checked ? theme.action : theme.muted }]}>
      {checked ? <Icon name="check" color={theme.onAction} size={16} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: v3.space.s8, paddingHorizontal: v3.space.s16, paddingVertical: v3.space.s11 },
  fill: { flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingHorizontal: v3.space.s10 },
  label: { textAlign: 'center', flexShrink: 1 },
  pair: { flexDirection: 'row', alignItems: 'stretch', gap: v3.space.s8 },
  pairStacked: { gap: v3.space.s8 },
  notice: { borderWidth: v3.stroke.line, paddingHorizontal: v3.space.s14, paddingVertical: v3.space.s10, gap: v3.space.s10 },
  noticeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: v3.space.s10 },
  noticeText: { flex: 1, gap: v3.space.s2 },
  noticeTitle: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt23 },
  // The full touch target overlaps the padding on three sides, so a one-line notice stays balanced.
  dismiss: { width: v3.size.touchMinimum, height: v3.size.touchMinimum, alignItems: 'center', justifyContent: 'center', marginVertical: -v3.space.s10, marginRight: -v3.space.s10 },
  back: { alignSelf: 'flex-start', alignItems: 'center', flexDirection: 'row', minHeight: v3.size.pt46, minWidth: v3.size.pt46, paddingRight: v3.space.s8 },
  backText: { fontSize: v3.typeSize.pt17, flexShrink: 1 },
  tick: { width: v3.size.pt24, height: v3.size.pt24, borderRadius: v3.radius.r12, borderWidth: v3.stroke.outline, alignItems: 'center', justifyContent: 'center' },
  // Sits on top of the dock and reaches up over the last of the scrolling content.
  edge: { position: 'absolute', left: 0, right: 0, bottom: '100%', height: v3.size.pt24 },
  edgeLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: v3.stroke.line },
});
