// Shared blocks for the feature-flow screens: the flow environment (text size and column width), scaled
// text, luminous and quiet actions, cards, notes, toggles, fields, the scrolling screen and its fixed dock.
// Text goes through `T`, which is the Open Mat `Txt` plus a web text-size emulation: with no emulation it
// renders exactly what `Txt` renders, so native Dynamic Type is untouched.
import { createContext, useContext, useId, useMemo, useState, type ReactNode, type RefObject } from 'react';
import {
  Pressable, ScrollView, StyleSheet, Switch, TextInput, useWindowDimensions, View,
  type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Txt, type TxtProps } from '../../variants/a/primitives';
import { maxMultiplier, typeStyles, type TypeRole } from '../../variants/a/theme';
import { Icon, iconSize, type IconName, type IconSize } from '../shared/icons';
import { BusyIndicator } from '../shared/inline';
import { LightBackdrop, LightSurface, type Elevation } from '../shared/light';
import { haptic } from '../shared/motion';
import { flow, light, t, type GradientStops } from './tokens';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

/* ---------------- environment ---------------- */

export type FlowEnv = Readonly<{
  /** Effective text scale: the emulated one on web, the system one otherwise. */
  fontScale: number;
  /** True when text is scaled here instead of by the platform. */
  emulated: boolean;
  /** Width of the phone column in points. */
  width: number;
  height: number;
  /** A column narrower than `flow.compactWidth` (iPhone SE class). */
  compact: boolean;
  /** Side-by-side pairs should stack: large text or a compact column. */
  stacked: boolean;
  /** Large text (`flow.stackAtScale` and up), whatever the column width: compact docks and collapsed details. */
  large: boolean;
  gutter: number;
}>;

const EnvContext = createContext<FlowEnv>({
  fontScale: 1, emulated: false, width: flow.columnMaxWidth, height: flow.columnHeight, compact: false, stacked: false, large: false,
  gutter: flow.frame.gutter,
});

export const useFlowEnv = () => useContext(EnvContext);

/**
 * The phone column. It measures itself, so layouts respond to the column and not to a wide browser window,
 * and it carries the text scale. Pass `textScale` only to emulate a size (web gallery); leave it undefined
 * to follow the system.
 */
export function FlowColumn({ textScale, children, testID }: { textScale?: number; children: ReactNode; testID?: string }) {
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: Math.min(window.width, flow.columnMaxWidth), height: window.height });
  const fontScale = textScale ?? window.fontScale;
  const env = useMemo<FlowEnv>(() => {
    const compact = size.width < flow.compactWidth;
    const large = fontScale >= flow.stackAtScale;
    return {
      fontScale, emulated: textScale !== undefined, width: size.width, height: size.height, compact, large,
      stacked: compact || large,
      gutter: compact ? flow.frame.gutterCompact : flow.frame.gutter,
    };
  }, [fontScale, textScale, size]);
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && (width !== size.width || height !== size.height)) setSize({ width, height });
  };
  return (
    <View testID={testID} style={s.column} onLayout={onLayout}>
      <EnvContext.Provider value={env}>{children}</EnvContext.Provider>
    </View>
  );
}

/* ---------------- text ---------------- */

/**
 * The most a band of fixed chrome lets its text grow (see `flow.dock.textMaxScale`). Undefined on the page,
 * where text follows the full size.
 */
export const TextCap = createContext<number | undefined>(undefined);

/** The tighter of the role's own cap and the band's cap. */
function capFor(role: TypeRole, band: number | undefined): number | undefined {
  const own = maxMultiplier(role);
  if (band === undefined) return own;
  return own === undefined ? band : Math.min(own, band);
}

function scaledType(role: TypeRole, fontScale: number, cap: number | undefined): TextStyle {
  const factor = cap ? Math.min(fontScale, cap) : fontScale;
  const base = typeStyles[role];
  return { fontSize: (base.fontSize ?? 0) * factor, lineHeight: (base.lineHeight ?? 0) * factor };
}

/** The text scale a role actually reaches here: the system or emulated size, under its role and band caps. */
export function useEffectiveScale(role: TypeRole = 'body') {
  const { fontScale } = useFlowEnv();
  const cap = capFor(role, useContext(TextCap));
  return cap ? Math.min(fontScale, cap) : fontScale;
}

/** The band cap in force (inside a dock), for controls such as a text field that set their own multiplier. */
export const useTextCap = () => useContext(TextCap);

export type TProps = TxtProps & {
  /** The reporter's own words: a true italic face. */
  voice?: boolean;
  /** Never follows the text size, native or emulated: for a glyph-like label that must stay inside a fixed shape. */
  fixed?: boolean;
};

/** Open Mat text. Under an emulated text size it scales here and turns platform scaling off. */
export function T({ role = 'body', voice, fixed, style, ...rest }: TProps) {
  const { fontScale, emulated } = useFlowEnv();
  const band = useContext(TextCap);
  const cap = capFor(role, band);
  const scaling = emulated || fixed ? { allowFontScaling: false } : band !== undefined ? { maxFontSizeMultiplier: cap } : null;
  return (
    <Txt role={role} {...scaling} {...rest}
      style={[emulated && !fixed ? scaledType(role, fontScale, cap) : null, voice ? s.voice : null, style]} />
  );
}

/** Scales a points value that must track body text (for example a text field's line box). */
export function useTextPoints(role: TypeRole = 'body') {
  const { fontScale, emulated } = useFlowEnv();
  const cap = capFor(role, useContext(TextCap));
  return emulated ? scaledType(role, fontScale, cap) : null;
}

/** An icon size in points that grows with the text up to `flow.glyph.maxScale`, so a glyph keeps pace with its label. */
export function useGlyph(size: IconSize): number {
  const { fontScale } = useFlowEnv();
  return Math.round(iconSize[size] * Math.min(Math.max(fontScale, 1), flow.glyph.maxScale));
}

/** A `useGlyph` icon beside `role` text, and the top inset that centres it on the text's first line at any size. */
export function useLineGlyph(size: IconSize, role: TypeRole = 'body') {
  const glyph = useGlyph(size);
  const line = (typeStyles[role].lineHeight ?? 0) * useEffectiveScale(role);
  return { size: glyph, top: Math.max(0, (line - glyph) / 2) };
}

/* ---------------- gradients and backdrops ---------------- */

function stopsOf(stops: GradientStops) {
  return stops.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />);
}

/** A token gradient behind its parent's content. Decorative; never takes touches. */
export function GradientFill({ stops, radius, horizontal }: { stops: GradientStops; radius?: number; horizontal?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <View style={[s.fillLayer, radius === undefined ? null : { borderRadius: radius }]} {...hidden}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`${id}-fill`} x1="0" y1="0" x2={horizontal ? '1' : '0'} y2={horizontal ? '0' : '1'}>{stopsOf(stops)}</LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}-fill)`} />
      </Svg>
    </View>
  );
}

/**
 * Content that sits over a `GradientFill`. On web a bare <svg> (every `Icon`) is not positioned, so it would
 * paint below the fill's positioned layer; a View is positioned and keeps its place above the fill.
 */
export function OverFill({ children }: { children: ReactNode }) {
  return <View style={s.overFill}>{children}</View>;
}

/** Community page light: the cool Open Mat canvas with one mat-light from above. No warm wash. */
function MatBackdrop() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const glow = flow.matLight;
  return (
    <View style={[s.fillLayer, s.matPage]} {...hidden}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={`${id}-mat`} cx={glow.cx} cy={glow.cy} rx={glow.rx} ry={glow.ry} fx={glow.cx} fy={glow.cy} gradientUnits="objectBoundingBox">
            {stopsOf(glow.stops)}
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}-mat)`} />
      </Svg>
    </View>
  );
}

/* ---------------- screen and dock ---------------- */

export type Backdrop = 'light' | 'mat' | 'sheet';

/**
 * A full-height flow screen: backdrop, one scrolling column and an optional dock that stays fixed at the
 * bottom. `overlay` renders above everything (confirmation panels).
 */
export function FlowScreen({ backdrop = 'light', children, dock, overlay, testID, flush, scrollRef }: {
  backdrop?: Backdrop; children: ReactNode; dock?: ReactNode; overlay?: ReactNode; testID: string;
  /** The content draws its own gutters (Margin Note's ruled sheet). */
  flush?: boolean;
  /** Lets a screen that opens part-way down (a deep-linked state) scroll its content. */
  scrollRef?: RefObject<ScrollView | null>;
}) {
  const { gutter } = useFlowEnv();
  const insets = useSafeAreaInsets();
  return (
    <View testID={testID} style={[s.screen, backdrop === 'sheet' ? s.sheetPage : backdrop === 'mat' ? s.matPage : s.lightPage]}>
      {backdrop === 'light' ? <LightBackdrop /> : backdrop === 'mat' ? <MatBackdrop /> : null}
      <ScrollView ref={scrollRef} testID={`${testID}-scroll`} style={s.fill} keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.content, flush ? null : { paddingHorizontal: gutter },
          { paddingBottom: flow.frame.bottom + (dock ? 0 : insets.bottom) }]}>
        {children}
      </ScrollView>
      {dock ? <Dock testID={`${testID}-dock`} tone={backdrop}>{dock}</Dock> : null}
      {overlay ?? null}
    </View>
  );
}

/**
 * Fixed bottom band for a screen's primary actions. It takes the page's material: lit glass on the light
 * page, plain white on the community mat, and flat paper with a hairline on the margin-note sheet. Its text
 * stops growing at the display cap, so at the largest sizes it stays a band and never becomes the screen.
 */
export function Dock({ children, testID, tone = 'light' }: { children: ReactNode; testID?: string; tone?: Backdrop }) {
  const { compact } = useFlowEnv();
  const insets = useSafeAreaInsets();
  return (
    <View testID={testID} style={[s.dock, tone === 'mat' ? s.dockMat : tone === 'sheet' ? s.dockSheet : null, compact && s.dockCompact,
      { paddingBottom: flow.dock.paddingBottom + insets.bottom }]}>
      <TextCap.Provider value={flow.dock.textMaxScale}>{children}</TextCap.Provider>
    </View>
  );
}

export function Stack({ gap = 'block', children, style, testID, onLayout }: {
  gap?: 'hair' | 'tight' | 'block' | 'section'; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string; onLayout?: (event: LayoutChangeEvent) => void;
}) {
  return <View testID={testID} style={[gaps[gap], style]} onLayout={onLayout}>{children}</View>;
}

/**
 * Actions that sit beside each other and wrap when they run out of room. At large text they stack, each the
 * full width, so no label is squeezed inside a button too narrow for it. A child that flexes in the row must
 * drop its flex when `large` is true (a column has no width to share).
 */
export function ActionRow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { large } = useFlowEnv();
  return <View style={[s.actionRow, large && s.actionRowStacked, style]}>{children}</View>;
}

/* ---------------- header ---------------- */

export function ScreenHeader({ eyebrow, title, subtitle, trailing, testID }: {
  eyebrow?: string; title: string; subtitle?: string; trailing?: ReactNode; testID?: string;
}) {
  const { stacked } = useFlowEnv();
  return (
    <View style={s.header}>
      <View style={s.headerText}>
        {eyebrow ? <T role="caption" tone="secondary">{eyebrow}</T> : null}
        <T role={stacked ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" testID={testID}>{title}</T>
        {subtitle ? <T role="meta" tone="secondary" style={s.headerSubtitle}>{subtitle}</T> : null}
      </View>
      {trailing ?? null}
    </View>
  );
}

export function SectionTitle({ text, detail }: { text: string; detail?: string }) {
  return (
    <View style={s.sectionTitle}>
      <T role="bodyStrong" accessibilityRole="header">{text}</T>
      {detail ? <T role="meta" tone="secondary">{detail}</T> : null}
    </View>
  );
}

/* ---------------- actions ---------------- */

type ButtonSize = 'regular' | 'compact';

/**
 * The primary action: the luminous Open Mat gradient with its glow. `tone="danger"` is a flat error fill
 * with a different shape of meaning: no glow, so a destructive confirm never looks like the usual next step.
 * A disabled button stays visible and says why underneath.
 */
export function ActionButton({ label, onPress, icon, tone = 'action', size = 'regular', disabled, reason, loading, testID, accessibilityLabel, style }: {
  label: string; onPress?: () => void; icon?: IconName; tone?: 'action' | 'danger'; size?: ButtonSize;
  disabled?: boolean; reason?: string; loading?: boolean; testID?: string; accessibilityLabel?: string; style?: StyleProp<ViewStyle>;
}) {
  const inactive = !!disabled || !!loading;
  const fg = disabled ? t.color.secondary : t.color.onAction;
  const glyph = useGlyph('standard');
  const small = useGlyph('inline');
  return (
    <View style={[s.buttonHost, style]}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={disabled ? reason : undefined} accessibilityState={{ disabled: inactive, busy: !!loading }}
        disabled={inactive} onPress={() => { haptic(tone === 'danger' ? 'warning' : 'light'); onPress?.(); }}
        style={({ pressed }) => [s.button, size === 'compact' && s.buttonCompact,
          disabled ? s.buttonDisabled : tone === 'danger' ? s.buttonDanger : pressed ? s.buttonActionPressed : s.buttonAction,
          pressed && tone === 'danger' && s.dim]}>
        {({ pressed }) => (
          <>
            {!disabled && tone === 'action'
              ? <GradientFill stops={pressed ? flow.gradient.actionPressed : flow.gradient.action} radius={flow.button.radius} /> : null}
            {loading ? <BusyIndicator color={fg} decorative /> : icon ? <OverFill><Icon name={icon} size={glyph} color={fg} /></OverFill> : null}
            <T role="button" style={[s.buttonLabel, { color: fg }]}>{label}</T>
          </>
        )}
      </Pressable>
      {disabled && reason ? (
        // Aligned to the button's leading edge, like the copy around it; the glyph ties it to the button above.
        <View style={s.reason}>
          <View style={s.reasonIcon}><Icon name="info" size={small} color={t.color.secondary} /></View>
          <T role="meta" tone="secondary" style={s.flex} testID={testID ? `${testID}-reason` : undefined}>{reason}</T>
        </View>
      ) : null}
    </View>
  );
}

/** Outline action for the second choice beside a primary one. */
export function QuietButton({ label, onPress, icon, tone = 'ink', size = 'regular', disabled, loading, testID, accessibilityLabel, style }: {
  label: string; onPress?: () => void; icon?: IconName; tone?: 'ink' | 'action' | 'danger'; size?: ButtonSize;
  disabled?: boolean; loading?: boolean; testID?: string; accessibilityLabel?: string; style?: StyleProp<ViewStyle>;
}) {
  const inactive = !!disabled || !!loading;
  const fg = disabled ? t.color.secondary : tone === 'danger' ? t.color.error : tone === 'action' ? t.color.action : t.color.ink;
  const glyph = useGlyph('standard');
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: !!loading }} disabled={inactive}
      onPress={() => { haptic('selection'); onPress?.(); }}
      style={({ pressed }) => [s.button, s.buttonQuiet, size === 'compact' && s.buttonCompact, tone === 'danger' && s.buttonQuietDanger,
        disabled && s.buttonQuietDisabled, pressed && s.buttonQuietPressed, style]}>
      {loading ? <BusyIndicator color={fg} decorative /> : icon ? <View style={s.glyph}><Icon name={icon} size={glyph} color={fg} /></View> : null}
      <T role="button" style={[s.buttonLabel, { color: fg }]}>{label}</T>
    </Pressable>
  );
}

/** Text action with a 44 pt target. */
export function LinkAction({ label, onPress, icon, trailing, tone = 'action', disabled, testID, accessibilityLabel, expanded, style }: {
  label: string; onPress?: () => void; icon?: IconName; trailing?: IconName; tone?: 'action' | 'ink' | 'danger' | 'secondary';
  disabled?: boolean; testID?: string; accessibilityLabel?: string; expanded?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const fg = disabled ? t.color.secondary : tone === 'danger' ? t.color.error : tone === 'ink' ? t.color.ink : tone === 'secondary' ? t.color.secondary : t.color.action;
  const glyph = useGlyph('inline');
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled, expanded }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.link, pressed && s.linkPressed, style]}>
      {icon ? <View style={s.glyph}><Icon name={icon} size={glyph} color={fg} /></View> : null}
      <T role="bodyStrong" style={[s.linkLabel, { color: fg }]}>{label}</T>
      {trailing ? <View style={s.glyph}><Icon name={trailing} size={glyph} color={fg} /></View> : null}
    </Pressable>
  );
}

/** Round 44 pt icon control. The label is required: the glyph alone is never the name. */
export function IconButton({ icon, label, onPress, disabled, selected, testID, style }: {
  icon: IconName; label: string; onPress?: () => void; disabled?: boolean; selected?: boolean; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, selected }}
      disabled={disabled} onPress={() => { haptic('selection'); onPress?.(); }}
      style={({ pressed }) => [s.iconButton, pressed && s.iconButtonPressed, style]}>
      <Icon name={icon} color={disabled ? t.color.controlBorder : t.color.ink} />
    </Pressable>
  );
}

/* ---------------- surfaces ---------------- */

/** Raised luminous card (the shared `LightSurface`) with this feature's padding. */
export function Card({ children, level = 'e1', glow, style, testID }: {
  children: ReactNode; level?: Exclude<Elevation, 'sheenInset' | 'sheet'>; glow?: keyof typeof light.glow; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const { compact } = useFlowEnv();
  return <LightSurface level={level} glow={glow} testID={testID} style={[s.card, compact && s.cardCompact, style]}>{children}</LightSurface>;
}

export type NoteTone = 'info' | 'success' | 'warning' | 'error';
const NOTE: Record<NoteTone, { icon: IconName; surface: string; ink: string; text: 'ink' | 'success' | 'warning' | 'error' }> = {
  info: { icon: 'info', surface: t.color.selection, ink: t.color.ink, text: 'ink' },
  success: { icon: 'circle-check', surface: t.color.successSurface, ink: t.color.success, text: 'success' },
  warning: { icon: 'triangle-alert', surface: t.color.warningSurface, ink: t.color.warning, text: 'warning' },
  error: { icon: 'octagon-alert', surface: t.color.errorSurface, ink: t.color.error, text: 'error' },
};

/**
 * A message on the element it is about, with its recovery actions beside each other in one row (the row
 * wraps at large text). Errors and warnings are alerts; the rest are polite.
 */
export function Note({ tone, title, text, icon, children, testID, plain }: {
  tone: NoteTone; title?: string; text: string; icon?: IconName; children?: ReactNode; testID?: string;
  /** No tinted box: for a flat sheet where the message sits directly on the paper. */
  plain?: boolean;
}) {
  const spec = NOTE[tone];
  const urgent = tone === 'error' || tone === 'warning';
  const glyph = useGlyph('notice');
  return (
    <View testID={testID} style={[s.note, plain ? s.notePlain : { backgroundColor: spec.surface }]}>
      <View accessible accessibilityRole={urgent ? 'alert' : 'text'} accessibilityLiveRegion={urgent ? 'assertive' : 'polite'}
        accessibilityLabel={title ? `${title}. ${text}` : text} style={s.noteMessage}>
        <View style={s.noteIcon}><Icon name={icon ?? spec.icon} size={glyph} color={spec.ink} /></View>
        <View style={s.noteText}>
          {title ? <T role="bodyStrong" tone={spec.text}>{title}</T> : null}
          <T role="meta" tone={spec.text}>{text}</T>
        </View>
      </View>
      {children ? <ActionRow>{children}</ActionRow> : null}
    </View>
  );
}

export type TagTone = 'neutral' | 'saved' | 'proposed' | 'preview' | 'danger' | 'success';

/** Small labelled state. Meaning is in the words and the glyph, never the colour alone. */
export function Tag({ label, tone = 'neutral', icon, testID }: { label: string; tone?: TagTone; icon?: IconName; testID?: string }) {
  const ink = tone === 'proposed' ? t.color.action : tone === 'danger' ? t.color.error : tone === 'success' ? t.color.success : tone === 'neutral' || tone === 'saved' ? t.color.secondary : t.color.ink;
  const glyph = useGlyph('status');
  return (
    <View testID={testID} style={[s.tag, tags[tone]]}>
      {icon ? <Icon name={icon} size={glyph} color={ink} /> : null}
      <T role="caption" style={[s.tagLabel, { color: ink }]}>{label}</T>
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[s.divider, style]} {...hidden} />;
}

/* ---------------- choices ---------------- */

export function Chip({ label, selected, onPress, icon, testID, accessibilityLabel }: {
  label: string; selected: boolean; onPress: () => void; icon?: IconName; testID?: string; accessibilityLabel?: string;
}) {
  const glyph = useGlyph('inline');
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ checked: selected }}
      onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.chip, selected && s.chipSelected, pressed && !selected && s.chipPressed]}>
      {icon ? <View style={s.glyph}><Icon name={icon} size={glyph} color={t.color.ink} /></View> : null}
      <T role="bodyStrong">{label}</T>
    </Pressable>
  );
}

export function ChipRow({ label, children, testID }: { label: string; children: ReactNode; testID?: string }) {
  return <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} style={s.chipRow}>{children}</View>;
}

/** Two or three views of one screen. Segments share the row and stack when they would crowd. */
export function Segmented<V extends string>({ label, items, value, onChange, testID }: {
  label: string; items: readonly { value: V; label: string }[]; value: V; onChange: (value: V) => void; testID?: string;
}) {
  const { stacked } = useFlowEnv();
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} style={[s.segmented, stacked && s.segmentedStacked]}>
      {items.map((item) => {
        const on = item.value === value;
        return (
          <Pressable key={item.value} testID={testID ? `${testID}-${item.value}` : undefined} accessibilityRole="radio"
            accessibilityState={{ checked: on }} onPress={() => { haptic('selection'); onChange(item.value); }}
            style={({ pressed }) => [s.segment, stacked ? s.segmentStacked : s.segmentShared, on && s.segmentOn, pressed && !on && s.segmentPressed]}>
            <T role="bodyStrong" tone={on ? 'ink' : 'secondary'} style={s.segmentLabel}>{item.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * A switch with its state in words beside it. The row stacks at large text so a long label never squeezes
 * the control. `children` renders under the label (saved and proposed tags).
 */
export function ToggleRow({ label, detail, value, onChange, disabled, testID, children }: {
  label: string; detail?: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean; testID?: string; children?: ReactNode;
}) {
  const { stacked } = useFlowEnv();
  return (
    <View testID={testID} style={[s.toggleRow, stacked && s.toggleRowStacked]}>
      <View style={s.toggleText}>
        <T role="bodyStrong">{label}</T>
        {detail ? <T role="meta" tone="secondary">{detail}</T> : null}
        {children ?? null}
      </View>
      <View style={s.toggleControl}>
        <T role="meta" tone={value ? 'ink' : 'secondary'} testID={testID ? `${testID}-state` : undefined}>{value ? 'On' : 'Off'}</T>
        <Switch testID={testID ? `${testID}-switch` : undefined} accessibilityLabel={label} value={value} disabled={disabled}
          onValueChange={(next) => { haptic('selection'); onChange(next); }}
          trackColor={{ true: t.color.action, false: t.color.controlBorder }} thumbColor={t.color.surface} />
      </View>
    </View>
  );
}

/* ---------------- fields ---------------- */

export function Field({ label, value, onChangeText, placeholder, multiline, voice, editable = true, testID, minHeight, errorMessage, autoCapitalize }: {
  label: string; value: string; onChangeText: (text: string) => void; placeholder?: string; multiline?: boolean;
  /** Typeset the entry in the reporter's italic voice. */
  voice?: boolean; editable?: boolean; testID?: string; minHeight?: number; errorMessage?: string | null;
  autoCapitalize?: 'none' | 'sentences' | 'characters';
}) {
  const [focused, setFocused] = useState(false);
  const points = useTextPoints('body');
  const { emulated, fontScale } = useFlowEnv();
  const grown = multiline && emulated ? flow.field.multilineMinHeight * fontScale : null;
  return (
    <View style={s.fieldBlock}>
      <T role="meta" tone="secondary">{label}</T>
      <View style={[s.field, multiline && s.fieldMultiline, grown ? { minHeight: grown } : null, minHeight ? { minHeight } : null, focused && s.fieldFocused, !!errorMessage && s.fieldError, !editable && s.fieldLocked]}>
        <TextInput testID={testID} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={t.color.secondary}
          accessibilityLabel={label} accessibilityHint={errorMessage ?? undefined} multiline={multiline} editable={editable}
          autoCapitalize={autoCapitalize} allowFontScaling={!emulated} selectionColor={t.color.action}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={[typeStyles.body, s.fieldInput, multiline && s.fieldInputMultiline, points, voice ? s.voice : null]} />
      </View>
      {errorMessage ? (
        <View accessible accessibilityRole="alert" accessibilityLabel={errorMessage} style={s.fieldErrorRow}>
          <Icon name="circle-x" size="inline" color={t.color.error} />
          <T role="meta" tone="error" style={s.flex}>{errorMessage}</T>
        </View>
      ) : null}
    </View>
  );
}

/* ---------------- destructive confirmation ---------------- */

/**
 * Confirmation for an action that cannot be undone. It is a different object from every other step: a
 * scrim over the screen, an error-toned glyph, the exact thing that will be removed, and a flat error
 * button with no glow. The safe choice sits below it at the same size.
 */
export function ConfirmSheet({ title, summary, text, confirmLabel, cancelLabel, onConfirm, onCancel, icon = 'trash-2', busy, testID }: {
  title: string; summary: ReactNode; text: string; confirmLabel: string; cancelLabel: string;
  onConfirm: () => void; onCancel: () => void; icon?: IconName; busy?: boolean; testID: string;
}) {
  const { compact } = useFlowEnv();
  const insets = useSafeAreaInsets();
  return (
    <View testID={testID} style={s.scrim}>
      <Pressable accessibilityRole="button" accessibilityLabel={cancelLabel} onPress={onCancel} style={s.scrimTouch} />
      <View accessibilityViewIsModal accessibilityRole="alert" accessibilityLabel={title}
        style={[s.sheet, compact && s.sheetCompact, { paddingBottom: flow.confirm.padding + insets.bottom }]}>
        <View style={s.sheetHandle} {...hidden} />
        <ScrollView style={s.sheetScroll} contentContainerStyle={s.sheetBody}>
          <View style={s.sheetIcon}><Icon name={icon} color={t.color.error} /></View>
          <T role="sectionTitle" accessibilityRole="header">{title}</T>
          <View style={s.sheetSummary}>{summary}</View>
          <T tone="secondary">{text}</T>
          <ActionButton tone="danger" label={confirmLabel} icon={icon} loading={busy} onPress={onConfirm} testID={`${testID}-confirm`} />
          <QuietButton label={cancelLabel} onPress={onCancel} disabled={busy} testID={`${testID}-cancel`} />
        </ScrollView>
      </View>
    </View>
  );
}

/* ---------------- styles ---------------- */

const gaps = StyleSheet.create({
  hair: { gap: flow.frame.hairGap },
  tight: { gap: flow.frame.tightGap },
  block: { gap: flow.frame.blockGap },
  section: { gap: flow.frame.sectionGap },
});

const tags = StyleSheet.create({
  neutral: { backgroundColor: t.color.selection, borderColor: t.color.selection },
  saved: { backgroundColor: flow.color.savedSurface, borderColor: flow.color.hairline },
  proposed: { backgroundColor: flow.color.proposedSurface, borderColor: flow.color.proposed },
  preview: { backgroundColor: t.color.atmosphere, borderColor: flow.color.control, borderStyle: 'dashed' },
  danger: { backgroundColor: flow.color.dangerSurface, borderColor: flow.color.dangerSurface },
  success: { backgroundColor: t.color.successSurface, borderColor: t.color.successSurface },
});

const s = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  column: { flex: 1, alignSelf: 'stretch', overflow: 'hidden' },
  fillLayer: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  overFill: { alignItems: 'center', justifyContent: 'center' },
  voice: { fontFamily: flow.font.note },
  dim: { opacity: flow.opacity.pressed },

  screen: { flex: 1 },
  lightPage: { backgroundColor: flow.color.page },
  matPage: { backgroundColor: flow.color.matPage },
  sheetPage: { backgroundColor: flow.color.sheet },
  content: { flexGrow: 1, paddingTop: flow.frame.top, gap: flow.frame.sectionGap },
  dock: {
    paddingTop: flow.dock.paddingTop, paddingHorizontal: flow.dock.paddingX, gap: flow.dock.gap,
    backgroundColor: flow.color.dock, borderTopWidth: flow.dock.borderWidth, borderTopColor: flow.color.dockEdge, boxShadow: flow.shadow.dock,
  },
  dockMat: { backgroundColor: t.color.surface, borderTopColor: t.color.line },
  dockSheet: { backgroundColor: flow.color.sheet, borderTopColor: flow.color.sheetLine, boxShadow: 'none' },
  dockCompact: { paddingHorizontal: flow.dock.paddingXCompact },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: flow.note.actionGap },
  actionRowStacked: { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'stretch' },

  header: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.frame.blockGap },
  headerText: { flex: 1, minWidth: 0, gap: flow.frame.hairGap },
  headerSubtitle: { marginTop: flow.frame.hairGap },
  sectionTitle: { gap: flow.frame.hairGap },

  buttonHost: { alignSelf: 'stretch', maxWidth: '100%' },
  button: {
    minHeight: flow.button.minHeight, paddingHorizontal: flow.button.paddingX, paddingVertical: flow.button.paddingY,
    borderRadius: flow.button.radius, borderCurve: 'continuous', borderWidth: flow.button.borderWidth,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: flow.button.gap, maxWidth: '100%',
  },
  buttonCompact: { minHeight: flow.button.compactMinHeight, paddingHorizontal: flow.button.compactPaddingX, paddingVertical: flow.button.compactPaddingY },
  buttonAction: { backgroundColor: t.color.action, borderColor: light.color.actionDeep, boxShadow: flow.shadow.disc },
  buttonActionPressed: { backgroundColor: t.color.actionPressed, borderColor: light.color.actionDeep, boxShadow: flow.shadow.discPressed },
  buttonDanger: { backgroundColor: flow.color.danger, borderColor: flow.color.danger },
  buttonDisabled: { backgroundColor: t.color.disabledSurface, borderColor: t.color.controlBorder },
  buttonQuiet: { backgroundColor: t.color.surface, borderColor: t.color.controlBorder },
  buttonQuietDanger: { borderColor: t.color.error },
  buttonQuietDisabled: { backgroundColor: t.color.disabledSurface, borderColor: t.color.line },
  buttonQuietPressed: { backgroundColor: t.color.selection },
  buttonLabel: { textAlign: 'center', flexShrink: 1 },
  // A glyph keeps its size when a long label wraps beside it; only the words give way.
  glyph: { flexShrink: 0 },
  reason: { marginTop: flow.button.reasonGap, flexDirection: 'row', alignItems: 'flex-start', gap: flow.button.reasonIconGap },
  reasonIcon: { marginTop: flow.button.reasonIconTop },

  link: {
    minHeight: flow.frame.target, flexDirection: 'row', alignItems: 'center', gap: flow.chip.gap, alignSelf: 'flex-start',
    paddingVertical: flow.frame.tightGap, paddingRight: flow.frame.tightGap, borderRadius: t.radius.small, borderCurve: 'continuous', maxWidth: '100%',
  },
  linkPressed: { backgroundColor: t.color.selection },
  linkLabel: { flexShrink: 1 },
  iconButton: {
    width: flow.frame.target, height: flow.frame.target, borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.color.selection,
  },
  iconButtonPressed: { backgroundColor: t.color.line },

  card: { padding: flow.card.padding, gap: flow.card.gap },
  cardCompact: { padding: flow.card.paddingCompact },
  note: { borderRadius: flow.note.radius, borderCurve: 'continuous', padding: flow.note.padding, gap: flow.note.gap },
  notePlain: { paddingHorizontal: t.space.s0, paddingVertical: t.space.s0, backgroundColor: t.color.transparent },
  noteMessage: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.note.gap },
  noteIcon: { marginTop: flow.note.iconTop },
  noteText: { flex: 1, minWidth: 0, gap: flow.note.textGap },
  tag: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: flow.tag.gap, borderWidth: flow.tag.borderWidth,
    paddingHorizontal: flow.tag.paddingX, paddingVertical: flow.tag.paddingY, borderRadius: flow.tag.radius, borderCurve: 'continuous', maxWidth: '100%',
  },
  tagLabel: { flexShrink: 1 },
  divider: { height: flow.row.divider, backgroundColor: flow.color.hairline, alignSelf: 'stretch' },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: flow.chip.rowGap },
  chip: {
    minHeight: flow.chip.minHeight, paddingHorizontal: flow.chip.paddingX, paddingVertical: flow.chip.paddingY,
    borderRadius: flow.chip.radius, borderCurve: 'continuous', borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
    backgroundColor: t.color.surface, flexDirection: 'row', alignItems: 'center', gap: flow.chip.gap, maxWidth: '100%',
  },
  chipSelected: { borderColor: t.color.ink, backgroundColor: t.color.selection, boxShadow: `inset 0 0 0 ${t.stroke.control}px ${t.color.ink}` },
  chipPressed: { backgroundColor: t.color.selection },

  segmented: {
    flexDirection: 'row', padding: flow.segmented.padding, gap: flow.segmented.gap, borderRadius: flow.segmented.radius,
    borderCurve: 'continuous', backgroundColor: t.color.selection,
  },
  segmentedStacked: { flexDirection: 'column' },
  segment: {
    minHeight: flow.segmented.minHeight, paddingHorizontal: flow.segmented.paddingX, paddingVertical: flow.segmented.paddingY,
    borderRadius: flow.segmented.innerRadius, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center',
  },
  segmentShared: { flex: 1, minWidth: 0 },
  segmentStacked: { alignSelf: 'stretch' },
  segmentOn: { backgroundColor: t.color.surface, boxShadow: flow.shadow.card },
  segmentPressed: { backgroundColor: t.color.line },
  segmentLabel: { textAlign: 'center' },

  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: flow.row.gap, minHeight: flow.row.minHeight, paddingVertical: flow.row.paddingY },
  toggleRowStacked: { flexDirection: 'column', alignItems: 'stretch' },
  toggleText: { flex: 1, minWidth: 0, gap: flow.row.textGap },
  toggleControl: { flexDirection: 'row', alignItems: 'center', gap: flow.frame.tightGap, minHeight: flow.frame.target },

  fieldBlock: { gap: flow.field.labelGap },
  field: {
    minHeight: flow.field.minHeight, borderRadius: flow.field.radius, borderCurve: 'continuous', borderWidth: flow.field.borderWidth,
    borderColor: t.color.controlBorder, backgroundColor: t.color.surface, paddingHorizontal: flow.field.paddingX, paddingVertical: flow.field.paddingY,
    justifyContent: 'center',
  },
  fieldMultiline: { minHeight: flow.field.multilineMinHeight, justifyContent: 'flex-start' },
  fieldFocused: { borderColor: t.color.ink, boxShadow: `inset 0 0 0 ${t.stroke.control}px ${t.color.ink}` },
  fieldError: { borderColor: t.color.error, boxShadow: `inset 0 0 0 ${t.stroke.control}px ${t.color.error}` },
  fieldLocked: { backgroundColor: t.color.disabledSurface },
  fieldInput: { color: t.color.ink, paddingVertical: t.space.s0, minWidth: 0 },
  fieldInputMultiline: { flex: 1, textAlignVertical: 'top' },
  fieldErrorRow: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.frame.tightGap },

  scrim: { ...StyleSheet.absoluteFill, backgroundColor: flow.color.scrim, justifyContent: 'flex-end' },
  scrimTouch: { ...StyleSheet.absoluteFill },
  sheet: {
    maxHeight: flow.confirm.maxHeight, paddingTop: flow.frame.blockGap, paddingHorizontal: flow.confirm.padding, backgroundColor: t.color.surface,
    borderTopLeftRadius: flow.confirm.radius, borderTopRightRadius: flow.confirm.radius, borderCurve: 'continuous', boxShadow: flow.shadow.dock,
  },
  sheetCompact: { paddingHorizontal: flow.frame.gutterCompact },
  sheetHandle: {
    width: flow.confirm.handleWidth, height: flow.confirm.handleHeight, borderRadius: t.radius.capsule, backgroundColor: t.color.line, alignSelf: 'center',
  },
  sheetScroll: { flexGrow: 0 },
  sheetBody: { gap: flow.confirm.gap, paddingTop: flow.confirm.gap },
  sheetIcon: {
    width: flow.confirm.icon, height: flow.confirm.icon, borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center',
    backgroundColor: flow.color.dangerSurface,
  },
  sheetSummary: {
    padding: flow.confirm.summaryPadding, borderRadius: flow.confirm.summaryRadius, borderCurve: 'continuous', gap: flow.frame.hairGap,
    backgroundColor: flow.color.savedSurface,
  },
});
